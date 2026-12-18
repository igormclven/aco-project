import { promises as fs } from "node:fs";
import path from "node:path";
import type { DatasetBundle } from "@aco/schema";
import { describe, expect, it } from "vitest";
import {
  canonicalJson,
  generateSyntheticDataset,
  loadDataset,
  serializeJson,
  sha256Hex,
  validateDataset,
} from "../src/index";
import { DEMO_FIXTURE_DIR } from "./helpers";

describe("fixture demo sintético", () => {
  it("valida sin issues y cumple los mínimos de escala y cobertura", async () => {
    const validation = await validateDataset(DEMO_FIXTURE_DIR);
    expect(validation.issues).toEqual([]);
    expect(validation.ok).toBe(true);
    const bundle = await loadDataset(DEMO_FIXTURE_DIR);

    expect(bundle.meta.synthetic).toBe(true);
    expect(bundle.meta.jurisdiction).toBe("XX");
    expect(bundle.meta.asOf).toBe("2026-12-18");
    expect(bundle.persons.length).toBeGreaterThanOrEqual(1000);
    expect(bundle.organizations.length).toBeGreaterThanOrEqual(150);
    expect(bundle.cases.length).toBeGreaterThanOrEqual(250);
    expect(bundle.relationships.length).toBeGreaterThanOrEqual(5000);
    expect(bundle.signals.length).toBeGreaterThanOrEqual(80);
    expect(bundle.sources.length).toBeGreaterThanOrEqual(10);

    const sourceTier = new Map(bundle.sources.map((source) => [source.id, source.tier] as const));
    const sourceType = new Map(bundle.sources.map((source) => [source.id, source.type] as const));
    for (const record of [
      ...bundle.sources,
      ...bundle.persons,
      ...bundle.organizations,
      ...bundle.cases,
      ...bundle.relationships,
      ...bundle.signals,
    ]) {
      expect(record.editorial.method).toBe("synthetic");
      expect(record.editorial.adultsOnlyConfirmed).toBe(true);
    }
    for (const caseRecord of bundle.cases) {
      expect(
        caseRecord.sourceIds.some((id) => {
          const tier = sourceTier.get(id);
          return tier === "A" || tier === "B";
        }),
      ).toBe(true);
      for (const involvement of caseRecord.involvements) {
        expect(
          involvement.sourceIds.some((id) => {
            const tier = sourceTier.get(id);
            return tier === "A" || tier === "B";
          }),
        ).toBe(true);
      }
    }
    for (const signal of bundle.signals) {
      for (const sourceId of signal.sourceIds) {
        const type = sourceType.get(sourceId);
        expect(type === "social_media" || type === "other").toBe(true);
      }
    }

    const hasCase = new Set<string>();
    for (const caseRecord of bundle.cases) {
      for (const involvement of caseRecord.involvements) hasCase.add(involvement.personId);
    }
    expect(bundle.persons.some((person) => !hasCase.has(person.id))).toBe(true);
  });

  it("coincide byte-semánticamente con el generador determinista actual y con archivos por registro", async () => {
    const loaded = await loadDataset(DEMO_FIXTURE_DIR);
    const generated = generateSyntheticDataset();
    expect(sha256Hex(canonicalJson(generated))).toBe(sha256Hex(canonicalJson(loaded)));
    expect(sha256Hex(canonicalJson(generated))).toMatch(/^[0-9a-f]{64}$/);

    const firstPerson = loaded.persons[0];
    if (firstPerson === undefined) throw new Error("fixture demo sin personas");
    const personFile = await fs.readFile(
      path.join(DEMO_FIXTURE_DIR, "persons", `${firstPerson.id}.json`),
      "utf8",
    );
    expect(personFile).toBe(serializeJson(firstPerson));
    expect(personFile.endsWith("\n")).toBe(true);

    const datasetFile = await fs.readFile(path.join(DEMO_FIXTURE_DIR, "dataset.json"), "utf8");
    expect(datasetFile).toBe(serializeJson(loaded.meta));
    const sample = JSON.parse(datasetFile) as DatasetBundle["meta"];
    expect(sample.slug).toBe("demo-xx");
  });
});
