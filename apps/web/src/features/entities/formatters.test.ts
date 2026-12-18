import { describe, expect, it } from "vitest";
import {
  formatBandRange,
  formatDecimal,
  formatInteger,
  formatIsoDate,
  formatWeight,
  shortenHash,
} from "./formatters";

describe("formatters de fichas", () => {
  it("formatea fechas ISO sin depender de la zona horaria", () => {
    expect(formatIsoDate("2026-12-18")).toBe("18 dic 2026");
    expect(formatIsoDate("2026-01-01")).toBe("1 ene 2026");
    expect(formatIsoDate("texto-invalido")).toBe("texto-invalido");
  });

  it("formatea decimales, pesos y enteros en español", () => {
    expect(formatDecimal(0.85, 2)).toBe("0,85");
    expect(formatWeight(0.4)).toBe("0,40");
    expect(formatWeight(0.0995)).toBe("0,0995");
    expect(formatWeight(1)).toBe("1,00");
    expect(formatInteger(5000)).toBe("5.000");
    expect(formatBandRange(0, 0)).toBe("0");
    expect(formatBandRange(1, 19)).toBe("1–19");
    expect(shortenHash("0123456789abcdef", 4)).toBe("0123…");
  });
});
