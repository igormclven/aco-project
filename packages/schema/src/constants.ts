/**
 * Constantes y enumeraciones compartidas por todo el monorepo.
 * Este archivo es la fuente de verdad de los valores permitidos en los JSON canónicos.
 */

export const SCHEMA_VERSION = 1 as const;

export const ID_PATTERNS = {
  person: /^per_[a-z0-9_]+$/,
  organization: /^org_[a-z0-9_]+$/,
  case: /^ACO-[A-Z]{2}-\d{4}-\d{4}$/,
  relationship: /^rel_[a-z0-9_]+$/,
  source: /^src_[a-z0-9_]+$/,
  signal: /^sig_[a-z0-9_]+$/,
  jurisdiction: /^[A-Z]{2,3}(-[A-Z0-9]{1,6})?$/,
} as const;

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const DATASET_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SOURCE_TIERS = ["A", "B", "C"] as const;
export type SourceTier = (typeof SOURCE_TIERS)[number];

export const SOURCE_TYPES = [
  "court",
  "prosecution",
  "audit",
  "sanction_registry",
  "official_gazette",
  "legislature",
  "media_investigation",
  "media",
  "social_media",
  "other",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

/**
 * Mejor nivel de fuente admitido para cada tipo. Una fuente nunca puede declarar
 * un nivel más alto (más confiable) que el permitido por su tipo.
 */
export const SOURCE_TYPE_MAX_TIER: Record<SourceType, SourceTier> = {
  court: "A",
  prosecution: "A",
  audit: "A",
  sanction_registry: "A",
  official_gazette: "A",
  legislature: "A",
  media_investigation: "B",
  media: "B",
  social_media: "C",
  other: "C",
};

export function sourceTierRank(tier: SourceTier): number {
  return tier === "A" ? 0 : tier === "B" ? 1 : 2;
}

/** Devuelve true si `tier` es igual o menos confiable que el máximo permitido para `type`. */
export function isSourceTierAllowed(type: SourceType, tier: SourceTier): boolean {
  return sourceTierRank(tier) >= sourceTierRank(SOURCE_TYPE_MAX_TIER[type]);
}

/** La mejor fuente (mayor confiabilidad) de una lista de tiers; null si está vacía. */
export function bestSourceTier(tiers: readonly SourceTier[]): SourceTier | null {
  if (tiers.length === 0) return null;
  return [...tiers].sort((a, b) => sourceTierRank(a) - sourceTierRank(b))[0] ?? null;
}

export const EDITORIAL_METHODS = ["human", "synthetic"] as const;
export type EditorialMethod = (typeof EDITORIAL_METHODS)[number];

export const ORGANIZATION_KINDS = [
  "company",
  "public_body",
  "political_party",
  "ngo",
  "other",
] as const;
export type OrganizationKind = (typeof ORGANIZATION_KINDS)[number];

export const CASE_TYPES = ["criminal", "administrative", "audit", "disciplinary", "other"] as const;
export type CaseType = (typeof CASE_TYPES)[number];

export const CASE_STATUSES = [
  "investigation",
  "charges",
  "trial",
  "final_conviction",
  "final_sanction",
  "final_acquittal",
  "dismissed",
  "revoked",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const ACT_TYPES = [
  "bribery",
  "embezzlement",
  "public_procurement_fraud",
  "influence_peddling",
  "money_laundering",
  "nepotism",
  "conflict_of_interest",
  "asset_concealment",
  "abuse_of_function",
  "other",
] as const;
export type ActType = (typeof ACT_TYPES)[number];

export const INVOLVEMENT_ROLES = [
  "organizer",
  "perpetrator",
  "collaborator",
  "beneficiary",
] as const;
export type InvolvementRole = (typeof INVOLVEMENT_ROLES)[number];

export const RELATIONSHIP_TYPES = [
  "spouse",
  "parent",
  "child",
  "sibling",
  "relative",
  "business_partner",
  "shareholder",
  "director",
  "employee",
  "contractor",
  "political_party",
  "campaign",
  "appointee",
  "co_defendant",
  "other",
] as const;
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export const RELATIONSHIP_STATUSES = ["active", "ended", "disputed"] as const;
export type RelationshipStatus = (typeof RELATIONSHIP_STATUSES)[number];

export const RELATIONSHIP_FAMILIES = ["family", "business", "political", "legal"] as const;
export type RelationshipFamily = (typeof RELATIONSHIP_FAMILIES)[number];

export const RELATIONSHIP_FAMILY_BY_TYPE: Record<RelationshipType, RelationshipFamily> = {
  spouse: "family",
  parent: "family",
  child: "family",
  sibling: "family",
  relative: "family",
  business_partner: "business",
  shareholder: "business",
  director: "business",
  employee: "business",
  contractor: "business",
  political_party: "political",
  campaign: "political",
  appointee: "political",
  co_defendant: "legal",
  other: "legal",
};

export const OWN_BANDS = ["none", "low", "medium", "high", "critical"] as const;
export type OwnBand = (typeof OWN_BANDS)[number];

export const EXPOSURE_BANDS = ["none", "low", "medium", "high"] as const;
export type ExposureBand = (typeof EXPOSURE_BANDS)[number];

export const GRAPH_NODE_KINDS = ["person", "organization"] as const;
export type GraphNodeKind = (typeof GRAPH_NODE_KINDS)[number];

export const SEARCH_ENTRY_KINDS = ["person", "organization", "case"] as const;
export type SearchEntryKind = (typeof SEARCH_ENTRY_KINDS)[number];

export function isPersonId(id: string): boolean {
  return ID_PATTERNS.person.test(id);
}

export function isOrganizationId(id: string): boolean {
  return ID_PATTERNS.organization.test(id);
}

export function isCaseId(id: string): boolean {
  return ID_PATTERNS.case.test(id);
}
