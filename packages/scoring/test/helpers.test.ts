import type { ExposureBand, OwnBand } from "@aco/schema";
import { describe, expect, it } from "vitest";
import {
  aggregateWeights,
  computeAgeYears,
  EXPOSURE_BAND_RANGES,
  exposureBandForScore,
  OWN_BAND_RANGES,
  ownBandForScore,
  recencyForAgeYears,
  round4,
} from "../src/index";

describe("round4", () => {
  it("redondea a 4 decimales", () => {
    expect(round4(0.09945)).toBe(0.0995);
    expect(round4(0.714)).toBe(0.714);
    expect(round4(1.23456)).toBe(1.2346);
    expect(round4(0.12344)).toBe(0.1234);
    expect(round4(0)).toBe(0);
  });
});

describe("agregación saturante", () => {
  it("devuelve 0 sin pesos", () => {
    expect(aggregateWeights([])).toBe(0);
  });

  it("coincide con Math.round(100 * (1 - Π(1 - w_i)))", () => {
    const cases: number[][] = [
      [0.85],
      [0.0995],
      [0.4, 0.4],
      [0.4, 0.4, 0.4],
      [0.4, 0.3],
      [0.32, 0.24, 0.16],
      [0.1, 0.2, 0.3, 0.4],
    ];
    for (const weights of cases) {
      const product = weights.reduce((acc, weight) => acc * (1 - weight), 1);
      expect(aggregateWeights(weights)).toBe(Math.round(100 * (1 - product)));
    }
  });

  it("es no lineal y saturante: cada aporte adicional suma menos", () => {
    expect(aggregateWeights([0.4])).toBe(40);
    expect(aggregateWeights([0.4, 0.4])).toBe(64);
    expect(aggregateWeights([0.4, 0.4, 0.4])).toBe(78);
    expect(aggregateWeights([0.5, 0.5])).toBe(75);
  });

  it("siempre produce un entero entre 0 y 100 para pesos en [0, 1]", () => {
    const steps = Array.from({ length: 11 }, (_, index) => index / 10);
    for (const a of steps) {
      for (const b of steps) {
        const score = aggregateWeights([a, b]);
        expect(Number.isInteger(score)).toBe(true);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe("vigencia", () => {
  it("calcula ageYears con fechas UTC y año de 365.25 días", () => {
    expect(computeAgeYears("2026-12-18", "2026-12-18")).toBe(0);
    expect(computeAgeYears("2025-12-18", "2026-12-18")).toBeCloseTo(365 / 365.25, 10);
  });

  it("aplica piso 0 para fechas futuras", () => {
    expect(computeAgeYears("2027-01-01", "2026-12-18")).toBe(0);
    expect(computeAgeYears("2030-12-18", "2026-12-18")).toBe(0);
  });

  it("recency = 0.60 + 0.40 × 2^(-ageYears / 10)", () => {
    expect(recencyForAgeYears(0)).toBe(1);
    expect(recencyForAgeYears(-5)).toBe(1);
    expect(recencyForAgeYears(10)).toBeCloseTo(0.8, 12);
    expect(recencyForAgeYears(20)).toBeCloseTo(0.7, 12);
    expect(recencyForAgeYears(1000)).toBeCloseTo(0.6, 12);
    expect(recencyForAgeYears(1000)).toBeGreaterThanOrEqual(0.6);
  });
});

describe("bandas", () => {
  it("ownBandForScore cubre exactamente los rangos documentados", () => {
    const expectedBands: OwnBand[] = ["none", "low", "medium", "high", "critical"];
    for (let score = 0; score <= 100; score += 1) {
      const matching = expectedBands.filter((band) => {
        const range = OWN_BAND_RANGES[band];
        return score >= range.min && score <= range.max;
      });
      expect(matching).toHaveLength(1);
      expect(ownBandForScore(score)).toBe(matching[0]);
    }
  });

  it("exposureBandForScore cubre exactamente los rangos documentados", () => {
    const expectedBands: ExposureBand[] = ["none", "low", "medium", "high"];
    for (let score = 0; score <= 100; score += 1) {
      const matching = expectedBands.filter((band) => {
        const range = EXPOSURE_BAND_RANGES[band];
        return score >= range.min && score <= range.max;
      });
      expect(matching).toHaveLength(1);
      expect(exposureBandForScore(score)).toBe(matching[0]);
    }
  });

  it("respeta los umbrales exactos", () => {
    expect(ownBandForScore(0)).toBe("none");
    expect(ownBandForScore(1)).toBe("low");
    expect(ownBandForScore(19)).toBe("low");
    expect(ownBandForScore(20)).toBe("medium");
    expect(ownBandForScore(44)).toBe("medium");
    expect(ownBandForScore(45)).toBe("high");
    expect(ownBandForScore(69)).toBe("high");
    expect(ownBandForScore(70)).toBe("critical");
    expect(ownBandForScore(100)).toBe("critical");

    expect(exposureBandForScore(0)).toBe("none");
    expect(exposureBandForScore(1)).toBe("low");
    expect(exposureBandForScore(19)).toBe("low");
    expect(exposureBandForScore(20)).toBe("medium");
    expect(exposureBandForScore(44)).toBe("medium");
    expect(exposureBandForScore(45)).toBe("high");
    expect(exposureBandForScore(100)).toBe("high");
  });
});
