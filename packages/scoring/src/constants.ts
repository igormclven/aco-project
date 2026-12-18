import type {
  CaseStatus,
  ExposureBand,
  InvolvementRole,
  OwnBand,
  RelationshipStatus,
  RelationshipType,
  SourceTier,
} from "@aco/schema";

/** Versión congelada de la metodología de scoring implementada por este paquete. */
export const METHODOLOGY_VERSION = "1.0.0" as const;

export type SeverityLevel = 1 | 2 | 3 | 4 | 5;

export interface ScoreBandRange {
  min: number;
  max: number;
}

/** Factor por estado de la participación (`docs/methodology.md` §2.1). */
export const OWN_STATUS_FACTORS: Readonly<Record<CaseStatus, number>> = {
  final_conviction: 1,
  final_sanction: 0.85,
  trial: 0.4,
  charges: 0.3,
  investigation: 0.18,
  final_acquittal: 0,
  dismissed: 0,
  revoked: 0,
};

/** Factor por rol atribuido en la participación (`docs/methodology.md` §2.1). */
export const OWN_ROLE_FACTORS: Readonly<Record<InvolvementRole, number>> = {
  organizer: 1,
  perpetrator: 0.95,
  collaborator: 0.75,
  beneficiary: 0.7,
};

/** Factor por gravedad del caso (`docs/methodology.md` §2.1). */
export const SEVERITY_FACTORS: Readonly<Record<SeverityLevel, number>> = {
  1: 0.35,
  2: 0.5,
  3: 0.68,
  4: 0.84,
  5: 1,
};

/** Factor por mejor nivel de fuente A/B/C (`docs/methodology.md` §2.1 y §3). */
export const SOURCE_TIER_FACTORS: Readonly<Record<SourceTier, number>> = {
  A: 1,
  B: 0.65,
  C: 0,
};

/** Vigencia: piso asintótico, amplitud y semivida en años (`docs/methodology.md` §2.1). */
export const RECENCY_FLOOR = 0.6;
export const RECENCY_RANGE = 0.4;
export const RECENCY_HALF_LIFE_YEARS = 10;

/** Días por año usados para calcular `ageYears` (año juliano). */
export const DAYS_PER_YEAR = 365.25;

/** Topes individuales por aporte (`docs/methodology.md` §2.1, §3 e invariante 12). */
export const OWN_WEIGHT_CAP = 0.85;
export const NETWORK_WEIGHT_CAP = 0.4;

/** Factor por tipo de relación persona–persona (`docs/methodology.md` §3). */
export const RELATIONSHIP_TYPE_FACTORS: Readonly<Record<RelationshipType, number>> = {
  spouse: 0.8,
  business_partner: 0.7,
  parent: 0.55,
  child: 0.55,
  shareholder: 0.55,
  director: 0.45,
  campaign: 0.45,
  appointee: 0.45,
  co_defendant: 0.45,
  sibling: 0.4,
  political_party: 0.35,
  contractor: 0.35,
  relative: 0.3,
  employee: 0.25,
  other: 0.15,
};

/** Factor por estado de la relación (`docs/methodology.md` §3). */
export const RELATIONSHIP_STATUS_FACTORS: Readonly<Record<RelationshipStatus, number>> = {
  active: 1,
  ended: 0.5,
  disputed: 0.5,
};

/** Rangos de banda de `conducta propia` (`docs/methodology.md` §2.2). */
export const OWN_BAND_RANGES: Readonly<Record<OwnBand, ScoreBandRange>> = {
  none: { min: 0, max: 0 },
  low: { min: 1, max: 19 },
  medium: { min: 20, max: 44 },
  high: { min: 45, max: 69 },
  critical: { min: 70, max: 100 },
};

/** Rangos de banda de `exposición de entorno` (`docs/methodology.md` §3). */
export const EXPOSURE_BAND_RANGES: Readonly<Record<ExposureBand, ScoreBandRange>> = {
  none: { min: 0, max: 0 },
  low: { min: 1, max: 19 },
  medium: { min: 20, max: 44 },
  high: { min: 45, max: 100 },
};
