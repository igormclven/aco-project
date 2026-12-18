import type { ExposureBand, OwnBand } from "@aco/schema";
import {
  DAYS_PER_YEAR,
  EXPOSURE_BAND_RANGES,
  OWN_BAND_RANGES,
  RECENCY_FLOOR,
  RECENCY_HALF_LIFE_YEARS,
  RECENCY_RANGE,
} from "./constants";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** Redondeo a 4 decimales usado para los pesos individuales (`docs/methodology.md` §1). */
export function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Agregación saturante de un conjunto de pesos:
 * `Math.round(100 * (1 - Π(1 - w_i)))`, o 0 si no hay pesos.
 */
export function aggregateWeights(weights: readonly number[]): number {
  if (weights.length === 0) return 0;
  let complement = 1;
  for (const weight of weights) {
    complement *= 1 - weight;
  }
  return Math.round(100 * (1 - complement));
}

/** Antigüedad en años entre `statusDate` y `asOf`, con piso 0 (`docs/methodology.md` §2.1). */
export function computeAgeYears(statusDate: string, asOf: string): number {
  const asOfMs = Date.parse(`${asOf}T00:00:00Z`);
  const statusDateMs = Date.parse(`${statusDate}T00:00:00Z`);
  return Math.max(0, (asOfMs - statusDateMs) / (MS_PER_DAY * DAYS_PER_YEAR));
}

/** Factor de vigencia `0.60 + 0.40 × 2^(-ageYears / 10)` (`docs/methodology.md` §2.1). */
export function recencyForAgeYears(ageYears: number): number {
  const nonNegativeAge = Math.max(0, ageYears);
  return RECENCY_FLOOR + RECENCY_RANGE * 2 ** (-nonNegativeAge / RECENCY_HALF_LIFE_YEARS);
}

/** Banda de `conducta propia` para un score 0–100 (`docs/methodology.md` §2.2). */
export function ownBandForScore(score: number): OwnBand {
  if (score < OWN_BAND_RANGES.low.min) return "none";
  if (score <= OWN_BAND_RANGES.low.max) return "low";
  if (score <= OWN_BAND_RANGES.medium.max) return "medium";
  if (score <= OWN_BAND_RANGES.high.max) return "high";
  return "critical";
}

/** Banda de `exposición de entorno` para un score 0–100 (`docs/methodology.md` §3). */
export function exposureBandForScore(score: number): ExposureBand {
  if (score < EXPOSURE_BAND_RANGES.low.min) return "none";
  if (score <= EXPOSURE_BAND_RANGES.low.max) return "low";
  if (score <= EXPOSURE_BAND_RANGES.medium.max) return "medium";
  return "high";
}

/** Comparación lexicográfica determinista (unidades UTF-16, independiente de locale). */
export function compareIds(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
