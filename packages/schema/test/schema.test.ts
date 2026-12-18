import { describe, expect, it } from "vitest";
import {
  bestSourceTier,
  CaseSchema,
  DatasetMetaSchema,
  EditorialSchema,
  isHttpUrl,
  isSourceTierAllowed,
  PersonSchema,
  RelationshipSchema,
  SignalSchema,
  SourceSchema,
  sourceTierRank,
} from "../src/index";

const editorial = {
  reviewedBy: "synthetic-generator",
  reviewedAt: "2026-12-18",
  method: "synthetic" as const,
  adultsOnlyConfirmed: true,
};

const source = {
  id: "src_000001",
  type: "court" as const,
  tier: "A" as const,
  title: "Sentencia de prueba",
  publisher: "Juzgado ficticio",
  url: "https://example.invalid/src-1",
  publishedAt: "2026-01-15",
  editorial,
};

const person = {
  id: "per_000001",
  fullName: "Persona Sintética Uno",
  aliases: [],
  jurisdiction: "XX",
  publicRoles: [],
  summary: "Resumen de prueba.",
  sourceIds: ["src_000001"],
  editorial,
};

const caseRecord = {
  id: "ACO-XX-2026-0001",
  title: "Caso sintético de prueba",
  caseType: "criminal" as const,
  jurisdiction: "XX",
  status: "final_conviction" as const,
  statusDate: "2026-01-15",
  actType: "bribery" as const,
  severity: 4,
  summary: "Resumen suficiente del caso sintético.",
  sourceIds: ["src_000001"],
  involvements: [
    {
      personId: "per_000001",
      role: "organizer" as const,
      status: "final_conviction" as const,
      statusDate: "2026-01-15",
      sourceIds: ["src_000001"],
    },
  ],
  editorial,
};

describe("contratos de datos", () => {
  it("acepta metadatos, fuente, persona y caso válidos", () => {
    expect(
      DatasetMetaSchema.safeParse({
        schemaVersion: 1,
        slug: "demo-xx",
        title: "Demo",
        description: "Dataset sintético de demostración.",
        synthetic: true,
        jurisdiction: "XX",
        asOf: "2026-12-18",
      }).success,
    ).toBe(true);
    expect(SourceSchema.safeParse(source).success).toBe(true);
    expect(PersonSchema.safeParse(person).success).toBe(true);
    expect(CaseSchema.safeParse(caseRecord).success).toBe(true);
  });

  it("rechaza campos desconocidos y URLs no http(s)", () => {
    expect(PersonSchema.safeParse({ ...person, extra: true }).success).toBe(false);
    expect(SourceSchema.safeParse({ ...source, url: "javascript:alert(1)" }).success).toBe(false);
    expect(isHttpUrl("https://example.invalid/a")).toBe(true);
    expect(isHttpUrl("ftp://example.invalid/a")).toBe(false);
  });

  it("rechaza fechas de calendario inválidas", () => {
    expect(SourceSchema.safeParse({ ...source, publishedAt: "2026-02-30" }).success).toBe(false);
    expect(EditorialSchema.safeParse({ ...editorial, reviewedAt: "2026-13-01" }).success).toBe(
      false,
    );
  });

  it("no permite personas repetidas en un caso", () => {
    const duplicated = {
      ...caseRecord,
      involvements: [caseRecord.involvements[0], caseRecord.involvements[0]],
    };
    expect(CaseSchema.safeParse(duplicated).success).toBe(false);
  });

  it("valida relaciones y señalamientos", () => {
    expect(
      RelationshipSchema.safeParse({
        id: "rel_000001",
        fromId: "per_000001",
        toId: "org_0001",
        type: "director",
        status: "active",
        sourceIds: ["src_000001"],
        editorial,
      }).success,
    ).toBe(true);
    expect(
      SignalSchema.safeParse({
        id: "sig_000001",
        targetId: "per_000001",
        title: "Señalamiento sintético",
        description: "Descripción de un señalamiento no verificado.",
        sourceIds: ["src_000001"],
        editorial,
      }).success,
    ).toBe(true);
  });

  it("ordena tiers y aplica el máximo por tipo de fuente", () => {
    expect(sourceTierRank("A")).toBeLessThan(sourceTierRank("B"));
    expect(bestSourceTier(["C", "B", "A"])).toBe("A");
    expect(bestSourceTier([])).toBeNull();
    expect(isSourceTierAllowed("court", "A")).toBe(true);
    expect(isSourceTierAllowed("court", "B")).toBe(true);
    expect(isSourceTierAllowed("social_media", "A")).toBe(false);
    expect(isSourceTierAllowed("media", "A")).toBe(false);
    expect(isSourceTierAllowed("media_investigation", "B")).toBe(true);
  });
});
