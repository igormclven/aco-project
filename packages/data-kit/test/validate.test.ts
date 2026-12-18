import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  DatasetValidationError,
  loadDataset,
  type ValidationIssue,
  validateDataset,
} from "../src/index";
import {
  cleanupTempDirs,
  makeMinimalBundle,
  makeProductionBundle,
  makeTempDir,
  readJsonFile,
  writeBundleDir,
  writeJsonFile,
} from "./helpers";

afterEach(cleanupTempDirs);

function codes(issues: readonly ValidationIssue[]): Set<string> {
  return new Set(issues.map((issue) => issue.code));
}

async function minimalDir(): Promise<string> {
  const dir = await makeTempDir("aco-validate-");
  await writeBundleDir(dir, makeMinimalBundle());
  return dir;
}

describe("validación de datasets", () => {
  it("acepta un dataset mínimo válido y devuelve un bundle normalizado", async () => {
    const dir = await makeTempDir("aco-valid-");
    const bundle = makeMinimalBundle();
    // Invertimos el orden de las colecciones en memoria; el loader debe ordenar por id.
    bundle.persons = [...bundle.persons].reverse();
    bundle.sources = [...bundle.sources].reverse();
    await writeBundleDir(dir, bundle);

    const result = await validateDataset(dir);
    expect(result.issues).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.bundle).not.toBeNull();
    const loaded = await loadDataset(dir);
    expect(loaded.persons.map((person) => person.id)).toEqual(["per_000001", "per_000002"]);
    expect(loaded.sources.map((source) => source.id)).toEqual([
      "src_000001",
      "src_000002",
      "src_000003",
    ]);
    expect(result.bundle?.cases[0]?.id).toBe("ACO-XX-2026-0001");
  });

  it("trata directorios de colecciones ausentes como vacíos", async () => {
    const dir = await makeTempDir("aco-empty-");
    await writeJsonFile(dir, "dataset.json", makeMinimalBundle().meta);
    const result = await validateDataset(dir);
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.bundle?.persons).toEqual([]);
    expect(result.bundle?.sources).toEqual([]);
    expect(result.bundle?.relationships).toEqual([]);
  });

  it("exige dataset.json y valida su esquema y JSON", async () => {
    const missingDir = await makeTempDir("aco-missing-");
    const missing = await validateDataset(missingDir);
    expect(missing.ok).toBe(false);
    expect(codes(missing.issues).has("dataset_missing")).toBe(true);
    expect(missing.issues[0]?.file).toBe("dataset.json");

    const malformedDir = await makeTempDir("aco-malformed-");
    await fs.writeFile(path.join(malformedDir, "dataset.json"), "{ no es json", "utf8");
    const malformed = await validateDataset(malformedDir);
    expect(codes(malformed.issues).has("dataset_invalid_json")).toBe(true);

    const schemaDir = await makeTempDir("aco-schema-meta-");
    const { meta } = makeMinimalBundle();
    await writeJsonFile(schemaDir, "dataset.json", {
      ...meta,
      slug: "Slug Invalido",
      schemaVersion: 2,
    });
    const schemaIssues = await validateDataset(schemaDir);
    expect(codes(schemaIssues.issues).has("dataset_schema")).toBe(true);
    expect(schemaIssues.issues.some((issue) => issue.file === "dataset.json")).toBe(true);
  });

  it("reporta JSON inválido y nombre de archivo distinto de <id>.json", async () => {
    const dir = await minimalDir();
    await fs.writeFile(path.join(dir, "persons", "per_999999.json"), "{roto", "utf8");
    await fs.rename(
      path.join(dir, "persons", "per_000002.json"),
      path.join(dir, "persons", "persona_dos.json"),
    );

    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    const byCode = (code: string) => result.issues.filter((issue) => issue.code === code);
    const jsonIssue = byCode("file_invalid_json");
    expect(jsonIssue).toHaveLength(1);
    expect(jsonIssue[0]?.file).toBe("persons/per_999999.json");
    const filenameIssue = byCode("invalid_filename");
    expect(filenameIssue).toHaveLength(1);
    expect(filenameIssue[0]?.file).toBe("persons/persona_dos.json");
    expect(filenameIssue[0]?.message).toContain("per_000002.json");
  });

  it("detecta referencias colgantes en todas las colecciones", async () => {
    const dir = await minimalDir();
    const bundle = makeMinimalBundle();
    await writeJsonFile(dir, "persons/per_000001.json", {
      ...bundle.persons[0],
      sourceIds: ["src_999999"],
      publicRoles: [{ title: "Director", organizationId: "org_999999" }],
    });
    await writeJsonFile(dir, "organizations/org_001.json", {
      ...bundle.organizations[0],
      sourceIds: ["src_777777"],
    });
    await writeJsonFile(dir, "cases/ACO-XX-2026-0001.json", {
      ...bundle.cases[0],
      involvements: [
        {
          ...bundle.cases[0]?.involvements[0],
          personId: "per_999999",
        },
      ],
    });
    await writeJsonFile(dir, "relationships/rel_000001.json", {
      ...bundle.relationships[0],
      toId: "per_888888",
      caseId: "ACO-XX-2026-9999",
      sourceIds: ["src_666666"],
    });
    await writeJsonFile(dir, "signals/sig_001.json", {
      ...bundle.signals[0],
      targetId: "org_555555",
      sourceIds: ["src_444444"],
    });

    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    const missing = result.issues.filter((issue) => issue.code === "missing_reference");
    const joined = missing.map((issue) => issue.message).join("\n");
    for (const id of [
      "src_999999",
      "org_999999",
      "src_777777",
      "per_999999",
      "per_888888",
      "ACO-XX-2026-9999",
      "src_666666",
      "org_555555",
      "src_444444",
    ]) {
      expect(joined).toContain(id);
    }
    expect(missing.length).toBeGreaterThanOrEqual(9);
    expect(missing.some((issue) => issue.file === "relationships/rel_000001.json")).toBe(true);
  });

  it("exige al menos una fuente A/B en el caso y en cada participación", async () => {
    const dir = await minimalDir();
    const bundle = makeMinimalBundle();
    const caseRecord = bundle.cases[0];
    if (caseRecord === undefined) throw new Error("fixture sin caso");
    await writeJsonFile(dir, "cases/ACO-XX-2026-0001.json", {
      ...caseRecord,
      sourceIds: ["src_000003"],
      involvements: [
        {
          ...caseRecord.involvements[0],
          sourceIds: ["src_000003"],
        },
      ],
    });

    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    expect(codes(result.issues)).toContain("case_missing_ab_source");
    expect(codes(result.issues)).toContain("involvement_missing_ab_source");
    expect(result.issues.filter((issue) => issue.code === "case_missing_ab_source")[0]?.file).toBe(
      "cases/ACO-XX-2026-0001.json",
    );
  });

  it("acepta fuentes C adicionales si existe una fuente A/B y rechaza tiers por encima del máximo", async () => {
    const dir = await minimalDir();
    const bundle = makeMinimalBundle();
    const caseRecord = bundle.cases[0];
    if (caseRecord === undefined) throw new Error("fixture sin caso");
    await writeJsonFile(dir, "cases/ACO-XX-2026-0001.json", {
      ...caseRecord,
      sourceIds: ["src_000003", "src_000001"],
      involvements: [
        {
          ...caseRecord.involvements[0],
          sourceIds: ["src_000003", "src_000001"],
        },
      ],
    });
    const validWithC = await validateDataset(dir);
    expect(validWithC.ok).toBe(true);

    const tierDir = await minimalDir();
    const media = await readJsonFile<Record<string, unknown>>(tierDir, "sources/src_000002.json");
    await writeJsonFile(tierDir, "sources/src_000002.json", { ...media, tier: "A" });
    const invalidTier = await validateDataset(tierDir);
    expect(invalidTier.ok).toBe(false);
    const tierIssues = invalidTier.issues.filter(
      (issue) => issue.code === "source_tier_not_allowed",
    );
    expect(tierIssues).toHaveLength(1);
    expect(tierIssues[0]?.id).toBe("src_000002");

    // Degradar una fuente de tipo A a B sí está permitido.
    const degradedDir = await minimalDir();
    const court = await readJsonFile<Record<string, unknown>>(
      degradedDir,
      "sources/src_000001.json",
    );
    await writeJsonFile(degradedDir, "sources/src_000001.json", { ...court, tier: "B" });
    const degraded = await validateDataset(degradedDir);
    expect(degraded.ok).toBe(true);
  });

  it("rechaza relaciones duplicadas en orden invertido y bucles fromId = toId", async () => {
    const duplicateDir = await minimalDir();
    const relationship = makeMinimalBundle().relationships[0];
    if (relationship === undefined) throw new Error("fixture sin relación");
    await writeJsonFile(duplicateDir, "relationships/rel_000002.json", {
      ...relationship,
      id: "rel_000002",
      fromId: relationship.toId,
      toId: relationship.fromId,
    });
    const duplicate = await validateDataset(duplicateDir);
    expect(duplicate.ok).toBe(false);
    const duplicateIssues = duplicate.issues.filter(
      (issue) => issue.code === "relationship_duplicate",
    );
    expect(duplicateIssues).toHaveLength(1);
    expect(duplicateIssues[0]?.id).toBe("rel_000002");
    expect(duplicateIssues[0]?.message).toContain("rel_000001");

    const loopDir = await minimalDir();
    await writeJsonFile(loopDir, "relationships/rel_000001.json", {
      ...relationship,
      fromId: relationship.fromId,
      toId: relationship.fromId,
    });
    const loop = await validateDataset(loopDir);
    expect(loop.ok).toBe(false);
    expect(codes(loop.issues)).toContain("relationship_self_loop");
    expect(codes(loop.issues).has("missing_reference")).toBe(false);
  });

  it("valida fechas: fecha inválida en esquema y endDate < startDate", async () => {
    const rangeDir = await minimalDir();
    const relationship = makeMinimalBundle().relationships[0];
    await writeJsonFile(rangeDir, "relationships/rel_000001.json", {
      ...relationship,
      startDate: "2025-05-10",
      endDate: "2024-01-01",
    });
    const range = await validateDataset(rangeDir);
    expect(range.ok).toBe(false);
    const rangeIssues = range.issues.filter((issue) => issue.code === "relationship_date_range");
    expect(rangeIssues).toHaveLength(1);
    expect(rangeIssues[0]?.message).toContain("endDate");

    const dateDir = await minimalDir();
    const person = makeMinimalBundle().persons[0];
    if (person === undefined) throw new Error("fixture sin persona");
    await writeJsonFile(dateDir, "persons/per_000001.json", {
      ...person,
      editorial: { ...person.editorial, reviewedAt: "2026-02-30" },
    });
    const invalidDate = await validateDataset(dateDir);
    expect(invalidDate.ok).toBe(false);
    const schemaIssues = invalidDate.issues.filter((issue) => issue.code === "schema");
    expect(schemaIssues.some((issue) => issue.message.includes("reviewedAt"))).toBe(true);
    expect(schemaIssues.some((issue) => /fecha/i.test(issue.message))).toBe(true);
  });

  it("rechaza registros humanos mezclados en un dataset sintético", async () => {
    const dir = await minimalDir();
    const person = makeMinimalBundle().persons[0];
    if (person === undefined) throw new Error("fixture sin persona");
    await writeJsonFile(dir, "persons/per_000001.json", {
      ...person,
      editorial: { ...person.editorial, method: "human" },
    });
    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    const issues = result.issues.filter((issue) => issue.code === "synthetic_editorial_mismatch");
    expect(issues).toHaveLength(1);
    expect(issues[0]?.file).toBe("persons/per_000001.json");
    expect(issues[0]?.id).toBe("per_000001");
  });

  it("en modo producción exige method human y adultsOnlyConfirmed true en todos los registros", async () => {
    const validDir = await makeTempDir("aco-production-valid-");
    await writeBundleDir(validDir, makeProductionBundle());
    const valid = await validateDataset(validDir);
    expect(valid.issues).toEqual([]);
    expect(valid.ok).toBe(true);

    const dir = await makeTempDir("aco-production-invalid-");
    const bundle = makeProductionBundle();
    await writeBundleDir(dir, bundle);
    const person = bundle.persons[0];
    const source = bundle.sources[0];
    if (person === undefined || source === undefined) throw new Error("fixture incompleto");
    await writeJsonFile(dir, "persons/per_000001.json", {
      ...person,
      editorial: { ...person.editorial, method: "synthetic" },
    });
    await writeJsonFile(dir, "sources/src_000001.json", {
      ...source,
      editorial: { ...source.editorial, adultsOnlyConfirmed: false },
    });

    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    const methodIssues = result.issues.filter(
      (issue) => issue.code === "production_editorial_mismatch",
    );
    expect(methodIssues).toHaveLength(1);
    expect(methodIssues[0]?.file).toBe("persons/per_000001.json");
    const adultsIssues = result.issues.filter(
      (issue) => issue.code === "production_adults_not_confirmed",
    );
    expect(adultsIssues).toHaveLength(1);
    expect(adultsIssues[0]?.file).toBe("sources/src_000001.json");
  });

  it("rechaza campos desconocidos (esquemas estrictos)", async () => {
    const dir = await minimalDir();
    const person = makeMinimalBundle().persons[1];
    if (person === undefined) throw new Error("fixture sin persona");
    await writeJsonFile(dir, "persons/per_000002.json", {
      ...person,
      numeroDocumento: "ficticio-123",
    });
    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    const schemaIssues = result.issues.filter((issue) => issue.code === "schema");
    expect(schemaIssues.length).toBeGreaterThan(0);
    expect(schemaIssues[0]?.file).toBe("persons/per_000002.json");
    expect(schemaIssues.some((issue) => issue.message.includes("numeroDocumento"))).toBe(true);
  });

  it("rechaza URLs no http(s) o relativas", async () => {
    const dir = await minimalDir();
    const bundle = makeMinimalBundle();
    const court = bundle.sources[0];
    const media = bundle.sources[1];
    if (court === undefined || media === undefined) throw new Error("fixture incompleto");
    await writeJsonFile(dir, "sources/src_000001.json", {
      ...court,
      url: "javascript:alert(1)",
    });
    await writeJsonFile(dir, "sources/src_000002.json", {
      ...media,
      url: "/ruta/relativa",
    });
    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    const schemaIssues = result.issues.filter((issue) => issue.code === "schema");
    expect(schemaIssues.some((issue) => issue.file === "sources/src_000001.json")).toBe(true);
    expect(schemaIssues.some((issue) => issue.file === "sources/src_000002.json")).toBe(true);
    expect(schemaIssues.some((issue) => issue.message.includes("url"))).toBe(true);
  });

  it("rechaza personas repetidas en involvements de un mismo caso", async () => {
    const dir = await minimalDir();
    const caseRecord = makeMinimalBundle().cases[0];
    if (caseRecord === undefined) throw new Error("fixture sin caso");
    const first = caseRecord.involvements[0];
    if (first === undefined) throw new Error("fixture sin participación");
    await writeJsonFile(dir, "cases/ACO-XX-2026-0001.json", {
      ...caseRecord,
      involvements: [
        first,
        { ...first, role: "collaborator", status: "trial", statusDate: "2026-02-01" },
      ],
    });
    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    const schemaIssues = result.issues.filter((issue) => issue.code === "schema");
    expect(schemaIssues.some((issue) => /dos veces/i.test(issue.message))).toBe(true);
  });

  it("acumula todos los errores y loadDataset lanza DatasetValidationError", async () => {
    const dir = await minimalDir();
    const bundle = makeMinimalBundle();
    const personOne = bundle.persons[0];
    const personTwo = bundle.persons[1];
    const media = bundle.sources[1];
    const caseRecord = bundle.cases[0];
    const relationship = bundle.relationships[0];
    if (
      personOne === undefined ||
      personTwo === undefined ||
      media === undefined ||
      caseRecord === undefined ||
      relationship === undefined
    ) {
      throw new Error("fixture incompleto");
    }
    await writeJsonFile(dir, "persons/per_000001.json", {
      ...personOne,
      editorial: { ...personOne.editorial, method: "human" },
    });
    await writeJsonFile(dir, "persons/per_000002.json", {
      ...personTwo,
      sourceIds: ["src_999999"],
    });
    await writeJsonFile(dir, "sources/src_000002.json", { ...media, tier: "A" });
    await writeJsonFile(dir, "cases/ACO-XX-2026-0001.json", {
      ...caseRecord,
      sourceIds: ["src_000003"],
      involvements: [{ ...caseRecord.involvements[0], sourceIds: ["src_000003"] }],
    });
    await writeJsonFile(dir, "relationships/rel_000001.json", {
      ...relationship,
      startDate: "2025-05-10",
      endDate: "2024-01-01",
    });

    const result = await validateDataset(dir);
    expect(result.ok).toBe(false);
    expect(result.bundle).toBeNull();
    const found = codes(result.issues);
    for (const code of [
      "synthetic_editorial_mismatch",
      "missing_reference",
      "source_tier_not_allowed",
      "case_missing_ab_source",
      "involvement_missing_ab_source",
      "relationship_date_range",
    ]) {
      expect(found.has(code)).toBe(true);
    }
    expect(result.issues.length).toBeGreaterThanOrEqual(6);

    let caught: unknown;
    try {
      await loadDataset(dir);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DatasetValidationError);
    const validationError = caught as DatasetValidationError;
    expect(validationError.issues.length).toBe(result.issues.length);
  });
});
