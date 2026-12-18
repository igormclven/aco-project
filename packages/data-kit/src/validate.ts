import { promises as fs } from "node:fs";
import path from "node:path";
import {
  type Case,
  CaseSchema,
  type DatasetBundle,
  type DatasetMeta,
  DatasetMetaSchema,
  isSourceTierAllowed,
  type Organization,
  OrganizationSchema,
  type Person,
  PersonSchema,
  type Relationship,
  RelationshipSchema,
  type Signal,
  SignalSchema,
  type Source,
  SourceSchema,
} from "@aco/schema";
import { compareStrings } from "./io";

export type ValidationIssueCode =
  | "dataset_missing"
  | "dataset_invalid_json"
  | "dataset_schema"
  | "collection_unreadable"
  | "file_invalid_json"
  | "invalid_filename"
  | "schema"
  | "duplicate_id"
  | "missing_reference"
  | "case_missing_ab_source"
  | "involvement_missing_ab_source"
  | "source_tier_not_allowed"
  | "relationship_self_loop"
  | "relationship_duplicate"
  | "relationship_date_range"
  | "duplicate_involvement_person"
  | "synthetic_editorial_mismatch"
  | "production_editorial_mismatch"
  | "production_adults_not_confirmed";

export interface ValidationIssue {
  code: ValidationIssueCode;
  /** Ruta del archivo relativa al directorio del dataset (p. ej. `persons/per_000001.json`). */
  file: string;
  /** ID del registro afectado, si se conoce. */
  id?: string;
  /** Descripción legible del problema. */
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  /** Bundle normalizado (colecciones ordenadas por id) solo si no hay issues. */
  bundle: DatasetBundle | null;
}

export class DatasetValidationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    const first = issues[0];
    const summary = first
      ? `${issues.length} problema(s) de validación; primero: ${first.file}: ${first.message}`
      : "Dataset inválido";
    super(summary);
    this.name = "DatasetValidationError";
    this.issues = issues;
  }
}

interface ZodIssueLike {
  path: ReadonlyArray<PropertyKey>;
  message: string;
}

interface SchemaLike<T> {
  safeParse(
    input: unknown,
  ):
    | { success: true; data: T }
    | { success: false; error: { issues: ReadonlyArray<ZodIssueLike> } };
}

interface LoadedCollection<T extends { id: string }> {
  items: T[];
  byId: Map<string, T>;
}

function issue(
  issues: ValidationIssue[],
  code: ValidationIssueCode,
  file: string,
  message: string,
  id?: string,
): void {
  issues.push(id === undefined ? { code, file, message } : { code, file, id, message });
}

async function readJsonFile(
  filePath: string,
): Promise<{ ok: true; value: unknown } | { ok: false; error: string }> {
  let text: string;
  try {
    text = await fs.readFile(filePath, "utf8");
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function formatPath(pathParts: ReadonlyArray<PropertyKey>): string {
  if (pathParts.length === 0) return "(raíz)";
  return pathParts.map((part) => String(part)).join(".");
}

async function loadCollection<T extends { id: string }>(
  datasetDir: string,
  dirName: string,
  schema: SchemaLike<T>,
  issues: ValidationIssue[],
): Promise<LoadedCollection<T>> {
  const items: T[] = [];
  const byId = new Map<string, T>();
  const dirPath = path.join(datasetDir, dirName);

  let entries: string[];
  try {
    const dirents = await fs.readdir(dirPath, { withFileTypes: true });
    entries = dirents
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => entry.name)
      .sort(compareStrings);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      return { items, byId };
    }
    issue(
      issues,
      "collection_unreadable",
      dirName,
      `No se pudo leer el directorio "${dirName}": ${error instanceof Error ? error.message : String(error)}`,
    );
    return { items, byId };
  }

  for (const fileName of entries) {
    const relativeFile = `${dirName}/${fileName}`;
    const parsedFile = await readJsonFile(path.join(dirPath, fileName));
    if (!parsedFile.ok) {
      issue(issues, "file_invalid_json", relativeFile, `JSON inválido: ${parsedFile.error}`);
      continue;
    }

    const raw = parsedFile.value;
    let filenameReported = false;
    if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
      const rawId = (raw as Record<string, unknown>).id;
      if (typeof rawId === "string" && `${rawId}.json` !== fileName) {
        issue(
          issues,
          "invalid_filename",
          relativeFile,
          `El nombre del archivo debe ser "${rawId}.json" (contiene id "${rawId}")`,
          rawId,
        );
        filenameReported = true;
      }
    }

    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      for (const zodIssue of parsed.error.issues) {
        const location = formatPath(zodIssue.path);
        issue(
          issues,
          "schema",
          relativeFile,
          `Esquema inválido en ${location}: ${zodIssue.message}`,
        );
      }
      continue;
    }

    const record = parsed.data;
    if (!filenameReported && `${record.id}.json` !== fileName) {
      issue(
        issues,
        "invalid_filename",
        relativeFile,
        `El nombre del archivo debe ser "${record.id}.json"`,
        record.id,
      );
    }

    if (byId.has(record.id)) {
      issue(issues, "duplicate_id", relativeFile, `ID duplicado "${record.id}"`, record.id);
      continue;
    }

    items.push(record);
    byId.set(record.id, record);
  }

  items.sort((a, b) => compareStrings(a.id, b.id));
  return { items, byId };
}

type EditorialRecord = { id: string; editorial: { method: string; adultsOnlyConfirmed: boolean } };

function checkEditorialMode(
  meta: DatasetMeta,
  collection: string,
  records: ReadonlyArray<EditorialRecord>,
  issues: ValidationIssue[],
): void {
  for (const record of records) {
    const file = `${collection}/${record.id}.json`;
    if (meta.synthetic) {
      if (record.editorial.method !== "synthetic") {
        issue(
          issues,
          "synthetic_editorial_mismatch",
          file,
          `En un dataset sintético todos los registros deben tener editorial.method = "synthetic" (encontrado "${record.editorial.method}")`,
          record.id,
        );
      }
    } else {
      if (record.editorial.method !== "human") {
        issue(
          issues,
          "production_editorial_mismatch",
          file,
          `En un dataset de producción todos los registros deben tener editorial.method = "human" (encontrado "${record.editorial.method}")`,
          record.id,
        );
      }
      if (record.editorial.adultsOnlyConfirmed !== true) {
        issue(
          issues,
          "production_adults_not_confirmed",
          file,
          "En un dataset de producción todos los registros deben tener editorial.adultsOnlyConfirmed = true",
          record.id,
        );
      }
    }
  }
}

function checkSourceRefs(
  sourceIds: readonly string[],
  sourcesById: ReadonlyMap<string, Source>,
  issues: ValidationIssue[],
  file: string,
  ownerId: string,
  context?: string,
): void {
  for (const sourceId of sourceIds) {
    if (!sourcesById.has(sourceId)) {
      const where = context === undefined ? "" : ` (${context})`;
      issue(
        issues,
        "missing_reference",
        file,
        `Fuente referenciada inexistente "${sourceId}"${where}`,
        ownerId,
      );
    }
  }
}

function hasTrustedSource(
  sourceIds: readonly string[],
  sourcesById: ReadonlyMap<string, Source>,
): boolean {
  return sourceIds.some((sourceId) => {
    const source = sourcesById.get(sourceId);
    return source !== undefined && (source.tier === "A" || source.tier === "B");
  });
}

function entityExists(
  id: string,
  personsById: ReadonlyMap<string, Person>,
  organizationsById: ReadonlyMap<string, Organization>,
): boolean {
  return personsById.has(id) || organizationsById.has(id);
}

function recordFile(collection: string, id: string): string {
  return `${collection}/${id}.json`;
}

/**
 * Carga y valida un dataset canónico completo, recogiendo todos los issues
 * posibles (esquema + reglas de integridad de `docs/contracts/data-model.md` §4).
 */
export async function validateDataset(datasetDir: string): Promise<ValidationResult> {
  const issues: ValidationIssue[] = [];

  let meta: DatasetMeta | null = null;
  const metaFile = path.join(datasetDir, "dataset.json");
  let metaText: string | null = null;
  try {
    metaText = await fs.readFile(metaFile, "utf8");
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      issue(issues, "dataset_missing", "dataset.json", "Falta el archivo obligatorio dataset.json");
    } else {
      issue(
        issues,
        "dataset_invalid_json",
        "dataset.json",
        `No se pudo leer dataset.json: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  if (metaText !== null) {
    let metaValue: unknown;
    let parsedOk = true;
    try {
      metaValue = JSON.parse(metaText) as unknown;
    } catch (error) {
      parsedOk = false;
      issue(
        issues,
        "dataset_invalid_json",
        "dataset.json",
        `JSON inválido: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (parsedOk) {
      const parsedMeta = DatasetMetaSchema.safeParse(metaValue);
      if (!parsedMeta.success) {
        for (const zodIssue of parsedMeta.error.issues) {
          issue(
            issues,
            "dataset_schema",
            "dataset.json",
            `Esquema inválido en ${formatPath(zodIssue.path)}: ${zodIssue.message}`,
          );
        }
      } else {
        meta = parsedMeta.data;
      }
    }
  }

  const sources = await loadCollection<Source>(datasetDir, "sources", SourceSchema, issues);
  const persons = await loadCollection<Person>(datasetDir, "persons", PersonSchema, issues);
  const organizations = await loadCollection<Organization>(
    datasetDir,
    "organizations",
    OrganizationSchema,
    issues,
  );
  const cases = await loadCollection<Case>(datasetDir, "cases", CaseSchema, issues);
  const relationships = await loadCollection<Relationship>(
    datasetDir,
    "relationships",
    RelationshipSchema,
    issues,
  );
  const signals = await loadCollection<Signal>(datasetDir, "signals", SignalSchema, issues);

  // 4. Tiers permitidos por tipo de fuente.
  for (const source of sources.items) {
    if (!isSourceTierAllowed(source.type, source.tier)) {
      issue(
        issues,
        "source_tier_not_allowed",
        recordFile("sources", source.id),
        `La fuente de tipo "${source.type}" no puede declarar tier "${source.tier}" (máximo permitido más confiable superado)`,
        source.id,
      );
    }
  }

  // 8. Modo sintético / producción.
  if (meta !== null) {
    checkEditorialMode(meta, "sources", sources.items, issues);
    checkEditorialMode(meta, "persons", persons.items, issues);
    checkEditorialMode(meta, "organizations", organizations.items, issues);
    checkEditorialMode(meta, "cases", cases.items, issues);
    checkEditorialMode(meta, "relationships", relationships.items, issues);
    checkEditorialMode(meta, "signals", signals.items, issues);
  }

  // Personas: fuentes y organizationId de publicRoles.
  for (const person of persons.items) {
    const file = recordFile("persons", person.id);
    checkSourceRefs(person.sourceIds, sources.byId, issues, file, person.id);
    person.publicRoles.forEach((role, index) => {
      if (role.organizationId !== undefined && !organizations.byId.has(role.organizationId)) {
        issue(
          issues,
          "missing_reference",
          file,
          `Organización referenciada inexistente "${role.organizationId}" en publicRoles.${index}.organizationId`,
          person.id,
        );
      }
    });
  }

  // Organizaciones: fuentes.
  for (const organization of organizations.items) {
    checkSourceRefs(
      organization.sourceIds,
      sources.byId,
      issues,
      recordFile("organizations", organization.id),
      organization.id,
    );
  }

  // Casos: fuentes, referencias, fuentes A/B y participaciones.
  for (const caseRecord of cases.items) {
    const file = recordFile("cases", caseRecord.id);
    checkSourceRefs(caseRecord.sourceIds, sources.byId, issues, file, caseRecord.id);
    if (!hasTrustedSource(caseRecord.sourceIds, sources.byId)) {
      issue(
        issues,
        "case_missing_ab_source",
        file,
        "El caso debe incluir al menos una fuente de tier A o B en sourceIds",
        caseRecord.id,
      );
    }

    const seenPersons = new Map<string, number>();
    caseRecord.involvements.forEach((involvement, index) => {
      const context = `involvements[${index}]`;
      if (!persons.byId.has(involvement.personId)) {
        issue(
          issues,
          "missing_reference",
          file,
          `Persona referenciada inexistente "${involvement.personId}" en ${context}.personId`,
          caseRecord.id,
        );
      }
      checkSourceRefs(
        involvement.sourceIds,
        sources.byId,
        issues,
        file,
        caseRecord.id,
        `${context}.sourceIds`,
      );
      if (!hasTrustedSource(involvement.sourceIds, sources.byId)) {
        issue(
          issues,
          "involvement_missing_ab_source",
          file,
          `La participación ${context} (${involvement.personId}) debe incluir al menos una fuente de tier A o B`,
          caseRecord.id,
        );
      }
      const previous = seenPersons.get(involvement.personId);
      if (previous !== undefined) {
        issue(
          issues,
          "duplicate_involvement_person",
          file,
          `La persona "${involvement.personId}" aparece más de una vez en involvements (${previous} y ${index})`,
          caseRecord.id,
        );
      } else {
        seenPersons.set(involvement.personId, index);
      }
    });
  }

  // Relaciones: referencias, fechas, bucles y unicidad no ordenada.
  const seenRelationshipKeys = new Map<string, Relationship>();
  for (const relationship of relationships.items) {
    const file = recordFile("relationships", relationship.id);
    if (!entityExists(relationship.fromId, persons.byId, organizations.byId)) {
      issue(
        issues,
        "missing_reference",
        file,
        `Entidad origen inexistente "${relationship.fromId}" en fromId`,
        relationship.id,
      );
    }
    if (!entityExists(relationship.toId, persons.byId, organizations.byId)) {
      issue(
        issues,
        "missing_reference",
        file,
        `Entidad destino inexistente "${relationship.toId}" en toId`,
        relationship.id,
      );
    }
    checkSourceRefs(relationship.sourceIds, sources.byId, issues, file, relationship.id);
    if (relationship.caseId !== undefined && !cases.byId.has(relationship.caseId)) {
      issue(
        issues,
        "missing_reference",
        file,
        `Caso referenciado inexistente "${relationship.caseId}" en caseId`,
        relationship.id,
      );
    }
    if (relationship.fromId === relationship.toId) {
      issue(
        issues,
        "relationship_self_loop",
        file,
        `Relación con fromId y toId iguales ("${relationship.fromId}")`,
        relationship.id,
      );
    }
    if (
      relationship.startDate !== undefined &&
      relationship.endDate !== undefined &&
      relationship.endDate < relationship.startDate
    ) {
      issue(
        issues,
        "relationship_date_range",
        file,
        `endDate (${relationship.endDate}) es anterior a startDate (${relationship.startDate})`,
        relationship.id,
      );
    }
    const orderedPair = [relationship.fromId, relationship.toId].sort(compareStrings);
    const key = `${orderedPair[0]}|${orderedPair[1]}|${relationship.type}`;
    const previous = seenRelationshipKeys.get(key);
    if (previous !== undefined) {
      issue(
        issues,
        "relationship_duplicate",
        file,
        `Relación duplicada para el trío no ordenado (${orderedPair[0]}, ${orderedPair[1]}, ${relationship.type}); ya existe "${previous.id}"`,
        relationship.id,
      );
    } else {
      seenRelationshipKeys.set(key, relationship);
    }
  }

  // Señalamientos: referencias.
  for (const signal of signals.items) {
    const file = recordFile("signals", signal.id);
    if (!entityExists(signal.targetId, persons.byId, organizations.byId)) {
      issue(
        issues,
        "missing_reference",
        file,
        `Entidad referenciada inexistente "${signal.targetId}" en targetId`,
        signal.id,
      );
    }
    checkSourceRefs(signal.sourceIds, sources.byId, issues, file, signal.id);
  }

  const ok = issues.length === 0 && meta !== null;
  let bundle: DatasetBundle | null = null;
  if (issues.length === 0 && meta !== null) {
    bundle = {
      meta,
      sources: sources.items,
      persons: persons.items,
      organizations: organizations.items,
      cases: cases.items,
      relationships: relationships.items,
      signals: signals.items,
    };
  }

  return { ok, issues, bundle };
}

/** Carga el dataset y lanza `DatasetValidationError` si existe cualquier issue. */
export async function loadDataset(datasetDir: string): Promise<DatasetBundle> {
  const result = await validateDataset(datasetDir);
  if (!result.ok || result.bundle === null) {
    throw new DatasetValidationError(result.issues);
  }
  return result.bundle;
}
