import { describe, expect, it } from "vitest";
import {
  DAYS_PER_YEAR,
  EXPOSURE_BAND_RANGES,
  METHODOLOGY_VERSION,
  NETWORK_WEIGHT_CAP,
  OWN_BAND_RANGES,
  OWN_ROLE_FACTORS,
  OWN_STATUS_FACTORS,
  OWN_WEIGHT_CAP,
  RECENCY_FLOOR,
  RECENCY_HALF_LIFE_YEARS,
  RECENCY_RANGE,
  RELATIONSHIP_STATUS_FACTORS,
  RELATIONSHIP_TYPE_FACTORS,
  SEVERITY_FACTORS,
  SOURCE_TIER_FACTORS,
} from "../src/index";

describe("tablas y constantes exportadas coinciden con docs/methodology.md v1.0.0", () => {
  it("METHODOLOGY_VERSION es la constante literal 1.0.0", () => {
    const version: "1.0.0" = METHODOLOGY_VERSION;
    expect(version).toBe("1.0.0");
  });

  it("factores de estado de participación", () => {
    expect(OWN_STATUS_FACTORS).toStrictEqual({
      final_conviction: 1,
      final_sanction: 0.85,
      trial: 0.4,
      charges: 0.3,
      investigation: 0.18,
      final_acquittal: 0,
      dismissed: 0,
      revoked: 0,
    });
  });

  it("factores de rol", () => {
    expect(OWN_ROLE_FACTORS).toStrictEqual({
      organizer: 1,
      perpetrator: 0.95,
      collaborator: 0.75,
      beneficiary: 0.7,
    });
  });

  it("factores de gravedad 1–5", () => {
    expect(SEVERITY_FACTORS).toStrictEqual({
      1: 0.35,
      2: 0.5,
      3: 0.68,
      4: 0.84,
      5: 1,
    });
  });

  it("factores de nivel de fuente A/B/C", () => {
    expect(SOURCE_TIER_FACTORS).toStrictEqual({ A: 1, B: 0.65, C: 0 });
  });

  it("constantes de vigencia, topes y año juliano", () => {
    expect(RECENCY_FLOOR).toBe(0.6);
    expect(RECENCY_RANGE).toBe(0.4);
    expect(RECENCY_HALF_LIFE_YEARS).toBe(10);
    expect(DAYS_PER_YEAR).toBe(365.25);
    expect(OWN_WEIGHT_CAP).toBe(0.85);
    expect(NETWORK_WEIGHT_CAP).toBe(0.4);
  });

  it("factores por tipo de relación (15 tipos)", () => {
    expect(RELATIONSHIP_TYPE_FACTORS).toStrictEqual({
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
    });
  });

  it("factores por estado de relación", () => {
    expect(RELATIONSHIP_STATUS_FACTORS).toStrictEqual({
      active: 1,
      ended: 0.5,
      disputed: 0.5,
    });
  });

  it("rangos de banda de conducta propia", () => {
    expect(OWN_BAND_RANGES).toStrictEqual({
      none: { min: 0, max: 0 },
      low: { min: 1, max: 19 },
      medium: { min: 20, max: 44 },
      high: { min: 45, max: 69 },
      critical: { min: 70, max: 100 },
    });
  });

  it("rangos de banda de exposición de entorno", () => {
    expect(EXPOSURE_BAND_RANGES).toStrictEqual({
      none: { min: 0, max: 0 },
      low: { min: 1, max: 19 },
      medium: { min: 20, max: 44 },
      high: { min: 45, max: 100 },
    });
  });
});
