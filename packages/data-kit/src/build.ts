import path from "node:path";
import {
  ARTIFACT_FILES,
  type ArtifactCounts,
  type ArtifactManifest,
  type Case,
  type CaseDetail,
  type CaseInvolvement,
  type CaseInvolvementItem,
  type CaseSummary,
  type DatasetBundle,
  type EntitySummary,
  type GraphArtifact,
  type Organization,
  type OrganizationDetail,
  type PersonCaseInvolvement,
  type PersonDetail,
  type PersonProfile,
  type PersonRelationshipItem,
  type ProfilesArtifact,
  type Relationship,
  type SearchEntry,
  type Signal,
  type SourcesArtifact,
} from "@aco/schema";
import { METHODOLOGY_VERSION, scoreDataset } from "@aco/scoring";
import type { PendingJsonFile } from "./io";
import { canonicalJson, cleanDirectory, compareStrings, sha256Hex, writeJsonFiles } from "./io";
import { computeGraphLayout } from "./layout";
import { loadDataset } from "./validate";

/** Normaliza texto de búsqueda: minúsculas, sin acentos y espacios colapsados. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueSorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort(compareStrings);
}

function sortById<T extends { id: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => compareStrings(a.id, b.id));
}

function compareCasesByStatusDateDesc(a: CaseSummary, b: CaseSummary): number {
  if (a.statusDate !== b.statusDate) {
    return compareStrings(b.statusDate, a.statusDate);
  }
  return compareStrings(a.caseId, b.caseId);
}

function caseSummary(caseRecord: Case): CaseSummary {
  return {
    caseId: caseRecord.id,
    title: caseRecord.title,
    caseType: caseRecord.caseType,
    jurisdiction: caseRecord.jurisdiction,
    status: caseRecord.status,
    statusDate: caseRecord.statusDate,
    actType: caseRecord.actType,
    severity: caseRecord.severity,
    summary: caseRecord.summary,
  };
}

export interface ArtifactSet {
  manifest: ArtifactManifest;
  graph: GraphArtifact;
  profiles: ProfilesArtifact;
  searchIndex: SearchEntry[];
  sources: SourcesArtifact;
  personDetails: Map<string, PersonDetail>;
  organizationDetails: Map<string, OrganizationDetail>;
  caseDetails: Map<string, CaseDetail>;
}

interface PersonCaseEntry {
  caseRecord: Case;
  involvement: CaseInvolvement;
}

function buildSearchIndex(
  bundle: DatasetBundle,
  organizationsById: ReadonlyMap<string, Organization>,
): SearchEntry[] {
  const entries: SearchEntry[] = [];

  for (const person of sortById(bundle.persons)) {
    const roleParts: string[] = [];
    for (const role of person.publicRoles) {
      roleParts.push(role.title);
      if (role.organizationName !== undefined) roleParts.push(role.organizationName);
      if (role.organizationId !== undefined) {
        const organization = organizationsById.get(role.organizationId);
        if (organization !== undefined && organization.name !== role.organizationName) {
          roleParts.push(organization.name);
        }
      }
    }
    const searchText = normalizeSearchText(
      [
        person.id,
        person.fullName,
        ...person.aliases,
        ...roleParts,
        person.jurisdiction,
        person.summary,
      ].join(" "),
    );
    entries.push({
      id: person.id,
      kind: "person",
      title: person.fullName,
      subtitle: `Persona · ${person.jurisdiction}`,
      searchText,
    });
  }

  for (const organization of sortById(bundle.organizations)) {
    const searchText = normalizeSearchText(
      [organization.id, organization.name, organization.jurisdiction, organization.summary].join(
        " ",
      ),
    );
    entries.push({
      id: organization.id,
      kind: "organization",
      title: organization.name,
      subtitle: `Organización · ${organization.jurisdiction}`,
      searchText,
    });
  }

  for (const caseRecord of sortById(bundle.cases)) {
    const searchText = normalizeSearchText(
      [
        caseRecord.id,
        caseRecord.title,
        caseRecord.caseType,
        caseRecord.actType,
        caseRecord.jurisdiction,
        caseRecord.summary,
      ].join(" "),
    );
    entries.push({
      id: caseRecord.id,
      kind: "case",
      title: caseRecord.title,
      subtitle: `Caso ${caseRecord.id} · ${caseRecord.jurisdiction}`,
      searchText,
    });
  }

  const kindRank: Record<SearchEntry["kind"], number> = {
    person: 0,
    organization: 1,
    case: 2,
  };
  entries.sort((a, b) => {
    const byKind = kindRank[a.kind] - kindRank[b.kind];
    if (byKind !== 0) return byKind;
    return compareStrings(a.id, b.id);
  });
  return entries;
}

/**
 * Construye todos los artefactos en memoria a partir de un bundle ya validado.
 * Función pura y determinista (sin reloj ni aleatoriedad no sembrada).
 */
export function createArtifacts(bundle: DatasetBundle): ArtifactSet {
  const persons = sortById(bundle.persons);
  const organizations = sortById(bundle.organizations);
  const cases = sortById(bundle.cases);
  const relationships = sortById(bundle.relationships);
  const sources = sortById(bundle.sources);
  const signals = sortById(bundle.signals);

  const scoring = scoreDataset({
    ...bundle,
    persons,
    organizations,
    cases,
    relationships,
    sources,
    signals,
  });

  const graph = computeGraphLayout({
    ...bundle,
    persons,
    organizations,
    cases,
    relationships,
    sources,
    signals,
  });

  const personsById = new Map(persons.map((person) => [person.id, person] as const));
  const organizationsById = new Map(
    organizations.map((organization) => [organization.id, organization] as const),
  );
  const casesById = new Map(cases.map((caseRecord) => [caseRecord.id, caseRecord] as const));
  const profilesById = scoring.profiles;

  const profiles: ProfilesArtifact = {
    methodologyVersion: scoring.methodologyVersion,
    referenceDate: scoring.referenceDate,
    profiles: {},
  };
  for (const person of persons) {
    const profile = profilesById[person.id];
    if (profile === undefined) {
      throw new Error(`Falta el perfil de scoring para la persona "${person.id}"`);
    }
    profiles.profiles[person.id] = profile;
  }

  const sourcesArtifact: SourcesArtifact = {};
  for (const source of sources) {
    sourcesArtifact[source.id] = source;
  }

  const searchIndex = buildSearchIndex(
    { ...bundle, persons, organizations, cases, relationships, sources, signals },
    organizationsById,
  );

  const involvementEntriesByPerson = new Map<string, PersonCaseEntry[]>();
  for (const caseRecord of cases) {
    for (const involvement of caseRecord.involvements) {
      const entries = involvementEntriesByPerson.get(involvement.personId);
      const entry: PersonCaseEntry = { caseRecord, involvement };
      if (entries === undefined) {
        involvementEntriesByPerson.set(involvement.personId, [entry]);
      } else {
        entries.push(entry);
      }
    }
  }

  const relationshipsByEntity = new Map<string, Relationship[]>();
  for (const relationship of relationships) {
    for (const entityId of [relationship.fromId, relationship.toId]) {
      const entries = relationshipsByEntity.get(entityId);
      if (entries === undefined) {
        relationshipsByEntity.set(entityId, [relationship]);
      } else {
        entries.push(relationship);
      }
    }
  }

  const signalsByTarget = new Map<string, Signal[]>();
  for (const signal of signals) {
    const entries = signalsByTarget.get(signal.targetId);
    if (entries === undefined) {
      signalsByTarget.set(signal.targetId, [signal]);
    } else {
      entries.push(signal);
    }
  }

  const entitySummaryCache = new Map<string, EntitySummary>();
  const entitySummary = (entityId: string): EntitySummary => {
    const cached = entitySummaryCache.get(entityId);
    if (cached !== undefined) return cached;

    const person = personsById.get(entityId);
    if (person !== undefined) {
      const profile = profilesById[person.id];
      if (profile === undefined) {
        throw new Error(`Falta el perfil de scoring para la persona "${person.id}"`);
      }
      const summary: EntitySummary = {
        id: person.id,
        kind: "person",
        label: person.fullName,
        jurisdiction: person.jurisdiction,
        ownScore: profile.ownConduct.score,
        ownBand: profile.ownConduct.band,
      };
      entitySummaryCache.set(person.id, summary);
      return summary;
    }

    const organization = organizationsById.get(entityId);
    if (organization !== undefined) {
      const summary: EntitySummary = {
        id: organization.id,
        kind: "organization",
        label: organization.name,
        jurisdiction: organization.jurisdiction,
      };
      entitySummaryCache.set(organization.id, summary);
      return summary;
    }

    throw new Error(`Entidad inexistente "${entityId}"`);
  };

  const personDetails = new Map<string, PersonDetail>();
  for (const person of persons) {
    const profile: PersonProfile | undefined = profilesById[person.id];
    if (profile === undefined) {
      throw new Error(`Falta el perfil de scoring para la persona "${person.id}"`);
    }

    const caseEntries = involvementEntriesByPerson.get(person.id) ?? [];
    const personCases: PersonCaseInvolvement[] = caseEntries
      .map(({ caseRecord, involvement }) => ({
        ...caseSummary(caseRecord),
        involvement: {
          role: involvement.role,
          status: involvement.status,
          statusDate: involvement.statusDate,
          sourceIds: uniqueSorted(involvement.sourceIds),
          ...(involvement.notes === undefined ? {} : { notes: involvement.notes }),
        },
      }))
      .sort(compareCasesByStatusDateDesc);

    const personRelationshipItems: PersonRelationshipItem[] = (
      relationshipsByEntity.get(person.id) ?? []
    ).map((relationship) => {
      const otherId = relationship.fromId === person.id ? relationship.toId : relationship.fromId;
      return { relationship, other: entitySummary(otherId) };
    });

    const personSignals = [...(signalsByTarget.get(person.id) ?? [])];

    const sourceIdSet = new Set<string>(person.sourceIds);
    for (const { caseRecord, involvement } of caseEntries) {
      for (const sourceId of caseRecord.sourceIds) sourceIdSet.add(sourceId);
      for (const sourceId of involvement.sourceIds) sourceIdSet.add(sourceId);
    }
    for (const { relationship } of personRelationshipItems) {
      for (const sourceId of relationship.sourceIds) sourceIdSet.add(sourceId);
    }
    for (const signal of personSignals) {
      for (const sourceId of signal.sourceIds) sourceIdSet.add(sourceId);
    }

    personDetails.set(person.id, {
      person,
      profile,
      cases: personCases,
      relationships: personRelationshipItems,
      signals: personSignals,
      sourceIds: uniqueSorted(sourceIdSet),
    });
  }

  const organizationDetails = new Map<string, OrganizationDetail>();
  for (const organization of organizations) {
    const orgRelationships = relationshipsByEntity.get(organization.id) ?? [];
    const relationshipItems = orgRelationships.map((relationship) => {
      const otherId =
        relationship.fromId === organization.id ? relationship.toId : relationship.fromId;
      return { relationship, other: entitySummary(otherId) };
    });

    const referencedCaseIds = new Set<string>();
    for (const relationship of orgRelationships) {
      if (relationship.caseId !== undefined) referencedCaseIds.add(relationship.caseId);
    }
    const orgCases = [...referencedCaseIds]
      .map((caseId) => {
        const caseRecord = casesById.get(caseId);
        if (caseRecord === undefined) {
          throw new Error(`Caso inexistente "${caseId}" referenciado por organización`);
        }
        return caseSummary(caseRecord);
      })
      .sort(compareCasesByStatusDateDesc);

    const orgSignals = [...(signalsByTarget.get(organization.id) ?? [])];

    const sourceIdSet = new Set<string>(organization.sourceIds);
    for (const caseId of referencedCaseIds) {
      const caseRecord = casesById.get(caseId);
      if (caseRecord !== undefined) {
        for (const sourceId of caseRecord.sourceIds) sourceIdSet.add(sourceId);
      }
    }
    for (const { relationship } of relationshipItems) {
      for (const sourceId of relationship.sourceIds) sourceIdSet.add(sourceId);
    }
    for (const signal of orgSignals) {
      for (const sourceId of signal.sourceIds) sourceIdSet.add(sourceId);
    }

    organizationDetails.set(organization.id, {
      organization,
      cases: orgCases,
      relationships: relationshipItems,
      signals: orgSignals,
      sourceIds: uniqueSorted(sourceIdSet),
    });
  }

  const caseDetails = new Map<string, CaseDetail>();
  for (const caseRecord of cases) {
    const involvementItems: CaseInvolvementItem[] = caseRecord.involvements.map((involvement) => {
      const person = personsById.get(involvement.personId);
      if (person === undefined) {
        throw new Error(`Persona inexistente "${involvement.personId}" en caso "${caseRecord.id}"`);
      }
      const profile = profilesById[person.id];
      if (profile === undefined) {
        throw new Error(`Falta el perfil de scoring para la persona "${person.id}"`);
      }
      return {
        personId: person.id,
        personName: person.fullName,
        personJurisdiction: person.jurisdiction,
        role: involvement.role,
        status: involvement.status,
        statusDate: involvement.statusDate,
        sourceIds: uniqueSorted(involvement.sourceIds),
        ...(involvement.notes === undefined ? {} : { notes: involvement.notes }),
        ownScore: profile.ownConduct.score,
        ownBand: profile.ownConduct.band,
      };
    });

    const sourceIdSet = new Set<string>(caseRecord.sourceIds);
    for (const involvement of caseRecord.involvements) {
      for (const sourceId of involvement.sourceIds) sourceIdSet.add(sourceId);
    }

    caseDetails.set(caseRecord.id, {
      case: caseRecord,
      involvements: involvementItems,
      sourceIds: uniqueSorted(sourceIdSet),
    });
  }

  const recordsForHash = {
    schemaVersion: bundle.meta.schemaVersion,
    meta: bundle.meta,
    methodologyVersion: METHODOLOGY_VERSION,
    records: {
      sources,
      persons,
      organizations,
      cases,
      relationships,
      signals,
    },
  };
  const buildId = sha256Hex(canonicalJson(recordsForHash));

  const counts: ArtifactCounts = {
    persons: persons.length,
    organizations: organizations.length,
    cases: cases.length,
    relationships: relationships.length,
    sources: sources.length,
    signals: signals.length,
    profiles: Object.keys(profiles.profiles).length,
  };

  const manifest: ArtifactManifest = {
    schemaVersion: 1,
    dataset: bundle.meta,
    methodologyVersion: METHODOLOGY_VERSION,
    buildId,
    counts,
  };

  return {
    manifest,
    graph,
    profiles,
    searchIndex,
    sources: sourcesArtifact,
    personDetails,
    organizationDetails,
    caseDetails,
  };
}

export interface BuildArtifactsOptions {
  datasetDir: string;
  outDir: string;
}

export interface BuildResult {
  manifest: ArtifactManifest;
  counts: ArtifactCounts;
  buildId: string;
  methodologyVersion: string;
  outDir: string;
  filesWritten: number;
}

/**
 * Valida el dataset, calcula scoring + layout y escribe todos los artefactos.
 * Si la validación falla lanza `DatasetValidationError` sin escribir nada.
 * Limpia `outDir` antes de escribir para eliminar fichas obsoletas.
 */
export async function buildArtifacts(options: BuildArtifactsOptions): Promise<BuildResult> {
  const bundle = await loadDataset(options.datasetDir);
  const artifacts = createArtifacts(bundle);

  await cleanDirectory(options.outDir);

  const files: PendingJsonFile[] = [
    { relativePath: ARTIFACT_FILES.manifest, value: artifacts.manifest },
    { relativePath: ARTIFACT_FILES.graph, value: artifacts.graph },
    { relativePath: ARTIFACT_FILES.profiles, value: artifacts.profiles },
    { relativePath: ARTIFACT_FILES.searchIndex, value: artifacts.searchIndex },
    { relativePath: ARTIFACT_FILES.sources, value: artifacts.sources },
  ];
  for (const [id, detail] of artifacts.personDetails) {
    files.push({ relativePath: ARTIFACT_FILES.personDetail(id), value: detail });
  }
  for (const [id, detail] of artifacts.organizationDetails) {
    files.push({ relativePath: ARTIFACT_FILES.organizationDetail(id), value: detail });
  }
  for (const [id, detail] of artifacts.caseDetails) {
    files.push({ relativePath: ARTIFACT_FILES.caseDetail(id), value: detail });
  }

  const filesWritten = await writeJsonFiles(options.outDir, files);

  return {
    manifest: artifacts.manifest,
    counts: artifacts.manifest.counts,
    buildId: artifacts.manifest.buildId,
    methodologyVersion: artifacts.manifest.methodologyVersion,
    outDir: path.resolve(options.outDir),
    filesWritten,
  };
}
