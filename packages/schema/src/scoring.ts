import type {
  CaseStatus,
  ExposureBand,
  InvolvementRole,
  OwnBand,
  RelationshipStatus,
  RelationshipType,
  SourceTier,
} from "./constants";

/** Desglose de factores de una participación propia que sí computa. */
export interface OwnFactorBreakdown {
  status: number;
  role: number;
  severity: number;
  source: number;
  recency: number;
}

export interface OwnConductContribution {
  caseId: string;
  role: InvolvementRole;
  status: CaseStatus;
  statusDate: string;
  severity: number;
  /** Mejor nivel de fuente entre las fuentes de la participación. */
  sourceTier: SourceTier;
  /** Antigüedad en años desde statusDate hasta meta.asOf. */
  ageYears: number;
  factors: OwnFactorBreakdown;
  /** Aporte individual ya redondeado a 4 decimales y limitado a 0.85. */
  weight: number;
}

export interface OwnConductScore {
  /** Entero 0–100. */
  score: number;
  band: OwnBand;
  /** Estado del caso con mayor aporte; "none" si no hay aportes computables. */
  dominantStatus: CaseStatus | "none";
  contributions: OwnConductContribution[];
  /** Participaciones con estado eximente o fuente C (no computan). */
  excludedCount: number;
}

export interface NetworkFactorBreakdown {
  relationshipType: number;
  otherConduct: number;
  source: number;
  relationshipStatus: number;
}

export interface NetworkExposureContribution {
  relationshipId: string;
  otherPersonId: string;
  relationshipType: RelationshipType;
  relationshipStatus: RelationshipStatus;
  sourceTier: SourceTier;
  /** Conducta propia (0–100) de la persona vinculada. */
  otherScore: number;
  factors: NetworkFactorBreakdown;
  /** Aporte individual redondeado a 4 decimales y limitado a 0.40. */
  weight: number;
}

export interface NetworkExposureScore {
  /** Entero 0–100. */
  score: number;
  band: ExposureBand;
  contributions: NetworkExposureContribution[];
}

export interface PersonProfile {
  personId: string;
  methodologyVersion: string;
  ownConduct: OwnConductScore;
  networkExposure: NetworkExposureScore;
}

/** Resultado completo del motor de scoring para un dataset. */
export interface ScoringResult {
  methodologyVersion: string;
  /** Fecha de referencia usada para vigencia (meta.asOf). */
  referenceDate: string;
  /** indexado por personId */
  profiles: Record<string, PersonProfile>;
}
