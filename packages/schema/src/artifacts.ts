import type {
  ActType,
  CaseStatus,
  CaseType,
  GraphNodeKind,
  InvolvementRole,
  OwnBand,
  RelationshipFamily,
  RelationshipStatus,
  RelationshipType,
  SearchEntryKind,
  SourceTier,
} from "./constants";
import type {
  Case,
  DatasetMeta,
  Organization,
  Person,
  Relationship,
  Signal,
  Source,
} from "./records";
import type { PersonProfile, ScoringResult } from "./scoring";

/** Nombres de archivo relativos dentro del directorio de artefactos. */
export const ARTIFACT_FILES = {
  manifest: "manifest.json",
  graph: "graph.json",
  profiles: "profiles.json",
  searchIndex: "search-index.json",
  sources: "sources.json",
  personDetail: (id: string) => `details/persons/${id}.json`,
  organizationDetail: (id: string) => `details/organizations/${id}.json`,
  caseDetail: (id: string) => `details/cases/${id}.json`,
} as const;

export interface ArtifactCounts {
  persons: number;
  organizations: number;
  cases: number;
  relationships: number;
  sources: number;
  signals: number;
  profiles: number;
}

export interface ArtifactManifest {
  schemaVersion: 1;
  dataset: DatasetMeta;
  methodologyVersion: string;
  /** SHA-256 hex determinista sobre datos canónicos + versión de metodología. */
  buildId: string;
  counts: ArtifactCounts;
}

export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  x: number;
  y: number;
  degree: number;
  jurisdiction: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: RelationshipType;
  family: RelationshipFamily;
  status: RelationshipStatus;
  /** Mejor nivel de fuente de la relación. */
  sourceTier: SourceTier;
  caseId?: string;
}

export interface GraphLayoutInfo {
  algorithm: "forceatlas2";
  iterations: number;
  seed: number;
}

export interface GraphArtifact {
  nodes: GraphNode[];
  edges: GraphEdge[];
  layout: GraphLayoutInfo;
}

export type ProfilesArtifact = ScoringResult;

export interface SearchEntry {
  id: string;
  kind: SearchEntryKind;
  title: string;
  subtitle: string;
  /** Texto plano en minúsculas y sin acentos, con id, alias, roles y resumen. */
  searchText: string;
}

export type SourcesArtifact = Record<string, Source>;

export interface EntitySummary {
  id: string;
  kind: GraphNodeKind;
  label: string;
  jurisdiction: string;
  /** Solo presente para personas. */
  ownScore?: number;
  /** Solo presente para personas. */
  ownBand?: OwnBand;
}

export interface CaseSummary {
  caseId: string;
  title: string;
  caseType: CaseType;
  jurisdiction: string;
  status: CaseStatus;
  statusDate: string;
  actType: ActType;
  severity: number;
  summary: string;
}

export interface PersonCaseInvolvement extends CaseSummary {
  involvement: {
    role: InvolvementRole;
    status: CaseStatus;
    statusDate: string;
    sourceIds: string[];
    notes?: string;
  };
}

export interface PersonRelationshipItem {
  relationship: Relationship;
  other: EntitySummary;
}

export interface PersonDetail {
  person: Person;
  profile: PersonProfile;
  cases: PersonCaseInvolvement[];
  relationships: PersonRelationshipItem[];
  signals: Signal[];
  /** Unión ordenada de todos los sourceIds referenciados por la ficha. */
  sourceIds: string[];
}

export interface OrganizationRelationshipItem {
  relationship: Relationship;
  other: EntitySummary;
}

export interface OrganizationDetail {
  organization: Organization;
  /** Casos referenciados por el campo caseId de sus relaciones. */
  cases: CaseSummary[];
  relationships: OrganizationRelationshipItem[];
  signals: Signal[];
  sourceIds: string[];
}

export interface CaseInvolvementItem {
  personId: string;
  personName: string;
  personJurisdiction: string;
  role: InvolvementRole;
  status: CaseStatus;
  statusDate: string;
  sourceIds: string[];
  notes?: string;
  ownScore?: number;
  ownBand?: OwnBand;
}

export interface CaseDetail {
  case: Case;
  involvements: CaseInvolvementItem[];
  sourceIds: string[];
}

/**
 * Mapa global opcional que el export offline inyecta antes del bundle principal.
 * Claves: rutas relativas POSIX dentro de artefactos (p. ej. "graph.json").
 */
export interface EmbeddedArtifacts {
  [artifactPath: string]: unknown;
}
