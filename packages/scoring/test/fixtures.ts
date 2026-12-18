import type {
  Case,
  CaseInvolvement,
  CaseStatus,
  DatasetBundle,
  DatasetMeta,
  Editorial,
  InvolvementRole,
  Organization,
  Person,
  PersonProfile,
  Relationship,
  RelationshipStatus,
  RelationshipType,
  ScoringResult,
  Signal,
  Source,
  SourceTier,
} from "@aco/schema";

export const AS_OF = "2026-12-18";

const EDITORIAL: Editorial = {
  reviewedBy: "synthetic-generator",
  reviewedAt: AS_OF,
  method: "synthetic",
  adultsOnlyConfirmed: true,
};

export function makeSource(id: string, tier: SourceTier, overrides: Partial<Source> = {}): Source {
  const type: Source["type"] = tier === "A" ? "court" : tier === "B" ? "media" : "social_media";
  return {
    id,
    type,
    tier,
    title: `Fuente ${id}`,
    publisher: "ACO",
    url: `https://example.invalid/${id}`,
    publishedAt: "2026-01-15",
    editorial: EDITORIAL,
    ...overrides,
  };
}

export function makePerson(id: string, overrides: Partial<Person> = {}): Person {
  return {
    id,
    fullName: `Persona ${id}`,
    aliases: [],
    jurisdiction: "XX",
    publicRoles: [],
    summary: "Persona sintética para pruebas de scoring.",
    sourceIds: ["src_a"],
    editorial: EDITORIAL,
    ...overrides,
  };
}

export function makeOrganization(id: string, overrides: Partial<Organization> = {}): Organization {
  return {
    id,
    name: `Organización ${id}`,
    kind: "company",
    jurisdiction: "XX",
    summary: "Organización sintética para pruebas de scoring.",
    sourceIds: ["src_a"],
    editorial: EDITORIAL,
    ...overrides,
  };
}

export interface InvolvementOptions {
  personId: string;
  role?: InvolvementRole;
  status?: CaseStatus;
  statusDate?: string;
  sourceIds?: string[];
  notes?: string;
}

export function makeInvolvement({
  personId,
  role = "organizer",
  status = "final_conviction",
  statusDate = AS_OF,
  sourceIds = ["src_a"],
  notes,
}: InvolvementOptions): CaseInvolvement {
  return {
    personId,
    role,
    status,
    statusDate,
    sourceIds,
    ...(notes === undefined ? {} : { notes }),
  };
}

export interface CaseOptions {
  id: string;
  involvements: CaseInvolvement[];
  severity?: number;
  status?: CaseStatus;
  statusDate?: string;
  sourceIds?: string[];
  title?: string;
}

export function makeCase({
  id,
  involvements,
  severity = 5,
  status = "final_conviction",
  statusDate = AS_OF,
  sourceIds = ["src_a"],
  title = `Caso sintético ${id}`,
}: CaseOptions): Case {
  return {
    id,
    title,
    caseType: "criminal",
    jurisdiction: "XX",
    status,
    statusDate,
    actType: "bribery",
    severity,
    summary: "Caso sintético para pruebas de scoring.",
    sourceIds,
    involvements,
    editorial: EDITORIAL,
  };
}

export interface RelationshipOptions {
  id: string;
  fromId: string;
  toId: string;
  type?: RelationshipType;
  status?: RelationshipStatus;
  sourceIds?: string[];
}

export function makeRelationship({
  id,
  fromId,
  toId,
  type = "other",
  status = "active",
  sourceIds = ["src_a"],
}: RelationshipOptions): Relationship {
  return {
    id,
    fromId,
    toId,
    type,
    status,
    sourceIds,
    editorial: EDITORIAL,
  };
}

export function makeSignal(id: string, targetId: string, sourceIds: string[] = ["src_c"]): Signal {
  return {
    id,
    targetId,
    title: `Señalamiento ${id}`,
    description: "Señalamiento sintético no verificado para pruebas.",
    sourceIds,
    editorial: EDITORIAL,
  };
}

export interface BundleParts {
  meta?: Partial<DatasetMeta>;
  sources?: Source[];
  persons?: Person[];
  organizations?: Organization[];
  cases?: Case[];
  relationships?: Relationship[];
  signals?: Signal[];
}

export function makeBundle(parts: BundleParts = {}): DatasetBundle {
  return {
    meta: {
      schemaVersion: 1,
      slug: "test",
      title: "Dataset de prueba",
      description: "Dataset sintético para pruebas de scoring.",
      synthetic: true,
      jurisdiction: "XX",
      asOf: AS_OF,
      ...parts.meta,
    },
    sources: parts.sources ?? [
      makeSource("src_a", "A"),
      makeSource("src_b", "B"),
      makeSource("src_c", "C"),
    ],
    persons: parts.persons ?? [],
    organizations: parts.organizations ?? [],
    cases: parts.cases ?? [],
    relationships: parts.relationships ?? [],
    signals: parts.signals ?? [],
  };
}

export function profileFor(result: ScoringResult, personId: string): PersonProfile {
  const profile = result.profiles[personId];
  if (profile === undefined) {
    throw new Error(`Perfil no encontrado para ${personId}`);
  }
  return profile;
}
