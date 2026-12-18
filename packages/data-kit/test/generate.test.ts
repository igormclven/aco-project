import { promises as fs } from "node:fs";
import path from "node:path";
import {
  CASE_STATUSES,
  isSourceTierAllowed,
  ORGANIZATION_KINDS,
  RELATIONSHIP_FAMILIES,
  RELATIONSHIP_FAMILY_BY_TYPE,
  RELATIONSHIP_TYPES,
  SOURCE_TYPES,
} from "@aco/schema";
import { afterEach, describe, expect, it } from "vitest";
import {
  generateSyntheticDataset,
  type SyntheticDatasetOptions,
  validateDataset,
  writeSyntheticDataset,
} from "../src/index";
import { cleanupTempDirs, listFilesRecursive, makeTempDir } from "./helpers";

afterEach(cleanupTempDirs);

const MEDIUM_OPTIONS: SyntheticDatasetOptions = {
  seed: 42,
  persons: 60,
  organizations: 10,
  cases: 16,
  relationships: 120,
  sources: 20,
  signals: 10,
};

function uniqueSorted(ids: readonly string[]): string[] {
  return [...new Set(ids)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

describe("generador sintético determinista", () => {
  it("escribe archivos por registro, deterministas byte a byte, y valida sin issues", async () => {
    const firstDir = await makeTempDir("aco-gen-a-");
    const secondDir = await makeTempDir("aco-gen-b-");
    const first = generateSyntheticDataset(MEDIUM_OPTIONS);
    const second = generateSyntheticDataset(MEDIUM_OPTIONS);
    expect(first).toEqual(second);

    const writtenFirst = await writeSyntheticDataset(first, firstDir);
    const writtenSecond = await writeSyntheticDataset(second, secondDir);
    expect(writtenFirst.filesWritten).toBe(1 + 60 + 10 + 16 + 120 + 20 + 10);
    expect(writtenSecond.filesWritten).toBe(writtenFirst.filesWritten);

    const filesFirst = await listFilesRecursive(firstDir);
    const filesSecond = await listFilesRecursive(secondDir);
    expect(filesFirst).toEqual(filesSecond);
    for (const relative of filesFirst) {
      const a = await fs.readFile(path.join(firstDir, relative));
      const b = await fs.readFile(path.join(secondDir, relative));
      expect(a.equals(b), `diferencia en ${relative}`).toBe(true);
      expect(a.toString("utf8").endsWith("\n"), `sin \\n final en ${relative}`).toBe(true);
    }

    const validation = await validateDataset(firstDir);
    expect(validation.issues).toEqual([]);
    expect(validation.ok).toBe(true);
  });

  it("mantiene IDs únicos, ordenados y con formato estable", () => {
    const bundle = generateSyntheticDataset(MEDIUM_OPTIONS);
    const patterns: Array<[ReadonlyArray<{ id: string }>, RegExp]> = [
      [bundle.persons, /^per_\d{6}$/],
      [bundle.organizations, /^org_\d{3}$/],
      [bundle.cases, /^ACO-XX-2026-\d{4}$/],
      [bundle.relationships, /^rel_\d{6}$/],
      [bundle.sources, /^src_\d{6}$/],
      [bundle.signals, /^sig_\d{3}$/],
    ];
    for (const [items, pattern] of patterns) {
      const ids = items.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect([...ids].sort()).toEqual(ids);
      for (const id of ids) expect(id).toMatch(pattern);
    }
    expect(bundle.meta).toMatchObject({
      schemaVersion: 1,
      slug: "demo-xx",
      synthetic: true,
      jurisdiction: "XX",
      asOf: "2026-12-18",
    });
  });

  it("cubre estados, roles, severidades, fuentes, relaciones y casos límite del producto", () => {
    const bundle = generateSyntheticDataset(MEDIUM_OPTIONS);
    const sourceById = new Map(bundle.sources.map((source) => [source.id, source] as const));
    const personById = new Map(bundle.persons.map((person) => [person.id, person] as const));
    const orgById = new Map(
      bundle.organizations.map((organization) => [organization.id, organization] as const),
    );

    // Editorial sintético y fuentes válidas.
    const allRecords = [
      ...bundle.sources,
      ...bundle.persons,
      ...bundle.organizations,
      ...bundle.cases,
      ...bundle.relationships,
      ...bundle.signals,
    ];
    for (const record of allRecords) {
      expect(record.editorial.method).toBe("synthetic");
      expect(record.editorial.reviewedBy).toBe("synthetic-generator");
      expect(record.editorial.adultsOnlyConfirmed).toBe(true);
      expect(record.editorial.reviewedAt <= bundle.meta.asOf).toBe(true);
    }

    expect(new Set(bundle.sources.map((source) => source.type))).toEqual(new Set(SOURCE_TYPES));
    expect(new Set(bundle.sources.map((source) => source.tier))).toEqual(new Set(["A", "B", "C"]));
    for (const source of bundle.sources) {
      expect(isSourceTierAllowed(source.type, source.tier)).toBe(true);
      expect(source.url.startsWith("https://example.invalid/")).toBe(true);
    }

    expect(new Set(bundle.organizations.map((org) => org.kind))).toEqual(
      new Set(ORGANIZATION_KINDS),
    );

    const caseStatuses = new Set(bundle.cases.map((caseRecord) => caseRecord.status));
    expect(caseStatuses).toEqual(new Set(CASE_STATUSES));
    const severities = new Set(bundle.cases.map((caseRecord) => caseRecord.severity));
    expect(severities).toEqual(new Set([1, 2, 3, 4, 5]));
    const roles = new Set<string>();
    const actTypes = new Set<string>();
    const caseTypes = new Set<string>();
    const involvementPersons = new Map<string, Set<string>>();
    const personCaseIds = new Map<string, Set<string>>();
    const sizes: number[] = [];

    for (const caseRecord of bundle.cases) {
      actTypes.add(caseRecord.actType);
      caseTypes.add(caseRecord.caseType);
      sizes.push(caseRecord.involvements.length);
      expect(caseRecord.statusDate <= bundle.meta.asOf).toBe(true);
      if (caseRecord.openedAt !== undefined) {
        expect(caseRecord.openedAt <= caseRecord.statusDate).toBe(true);
        expect(caseRecord.openedAt <= bundle.meta.asOf).toBe(true);
      }
      const hasTrustedCaseSource = caseRecord.sourceIds.some((id) => {
        const tier = sourceById.get(id)?.tier;
        return tier === "A" || tier === "B";
      });
      expect(hasTrustedCaseSource).toBe(true);
      const seenPersons = new Set<string>();
      for (const involvement of caseRecord.involvements) {
        expect(seenPersons.has(involvement.personId)).toBe(false);
        seenPersons.add(involvement.personId);
        expect(personById.has(involvement.personId)).toBe(true);
        roles.add(involvement.role);
        expect(involvement.statusDate <= bundle.meta.asOf).toBe(true);
        const hasTrustedInvolvementSource = involvement.sourceIds.some((id) => {
          const tier = sourceById.get(id)?.tier;
          return tier === "A" || tier === "B";
        });
        expect(hasTrustedInvolvementSource).toBe(true);
        const statuses = involvementPersons.get(involvement.personId) ?? new Set<string>();
        statuses.add(involvement.status);
        involvementPersons.set(involvement.personId, statuses);
        const caseIds = personCaseIds.get(involvement.personId) ?? new Set<string>();
        caseIds.add(caseRecord.id);
        personCaseIds.set(involvement.personId, caseIds);
      }
    }
    expect(roles).toEqual(new Set(["organizer", "perpetrator", "collaborator", "beneficiary"]));
    expect(actTypes.size).toBe(10);
    expect(caseTypes.size).toBe(5);
    expect(Math.min(...sizes)).toBe(1);
    expect(Math.max(...sizes)).toBe(6);
    expect(sizes.filter((size) => size <= 3).length).toBeGreaterThan(sizes.length / 2);

    // Personas con múltiples casos y condena + absolución.
    expect([...personCaseIds.values()].filter((ids) => ids.size > 1).length).toBeGreaterThan(0);
    const mixed = [...involvementPersons.values()].filter(
      (statuses) => statuses.has("final_conviction") && statuses.has("final_acquittal"),
    );
    expect(mixed.length).toBeGreaterThan(0);

    // Grafo de relaciones: todos los tipos/familias/estados, direccionalidad y unicidad.
    expect(new Set(bundle.relationships.map((rel) => rel.type))).toEqual(
      new Set(RELATIONSHIP_TYPES),
    );
    const families = new Set(
      bundle.relationships.map((rel) => RELATIONSHIP_FAMILY_BY_TYPE[rel.type]),
    );
    expect(families).toEqual(new Set(RELATIONSHIP_FAMILIES));
    expect(new Set(bundle.relationships.map((rel) => rel.status))).toEqual(
      new Set(["active", "ended", "disputed"]),
    );
    expect(bundle.relationships.some((rel) => rel.caseId !== undefined)).toBe(true);
    expect(
      bundle.relationships.some((rel) => rel.startDate !== undefined || rel.endDate !== undefined),
    ).toBe(true);

    const degree = new Map<string, number>();
    const seenKeys = new Set<string>();
    let personPerson = 0;
    let personOrg = 0;
    let orgOrg = 0;
    let directionalToOrg = 0;
    for (const rel of bundle.relationships) {
      expect(rel.fromId).not.toBe(rel.toId);
      const orderedPair = [rel.fromId, rel.toId].sort();
      const key = `${orderedPair[0]}|${orderedPair[1]}|${rel.type}`;
      expect(seenKeys.has(key)).toBe(false);
      seenKeys.add(key);
      degree.set(rel.fromId, (degree.get(rel.fromId) ?? 0) + 1);
      degree.set(rel.toId, (degree.get(rel.toId) ?? 0) + 1);
      const fromPerson = personById.has(rel.fromId);
      const toPerson = personById.has(rel.toId);
      if (fromPerson && toPerson) {
        personPerson += 1;
      } else if (fromPerson && !toPerson) {
        personOrg += 1;
        if (rel.type === "director" || rel.type === "employee") directionalToOrg += 1;
      } else if (!fromPerson && toPerson) {
        personOrg += 1;
      } else {
        orgOrg += 1;
      }
      if (rel.fromId.startsWith("org_") && rel.toId.startsWith("org_")) {
        expect(orgById.has(rel.fromId)).toBe(true);
      }
      if (rel.endDate !== undefined && rel.startDate !== undefined) {
        expect(rel.endDate >= rel.startDate).toBe(true);
      }
    }
    expect(personPerson).toBeGreaterThan(0);
    expect(personOrg).toBeGreaterThan(0);
    expect(orgOrg).toBeGreaterThan(0);
    expect(directionalToOrg).toBeGreaterThan(0);

    // Personas sin caso propio conectadas como contexto.
    const contextConnected = bundle.persons.filter((person) => {
      const hasCase = (personCaseIds.get(person.id)?.size ?? 0) > 0;
      return !hasCase && (degree.get(person.id) ?? 0) > 0;
    });
    expect(contextConnected.length).toBeGreaterThan(0);

    // Señalamientos solo con fuentes C y personas sin caso (algunas aisladas y otras conectadas).
    expect(bundle.signals.length).toBeGreaterThan(0);
    const signalTargetIds = new Set<string>();
    for (const signal of bundle.signals) {
      signalTargetIds.add(signal.targetId);
      expect(personById.has(signal.targetId) || orgById.has(signal.targetId)).toBe(true);
      expect(signal.sourceIds.length).toBeGreaterThan(0);
      for (const sourceId of signal.sourceIds) {
        const source = sourceById.get(sourceId);
        expect(source).toBeDefined();
        expect(source?.type === "social_media" || source?.type === "other").toBe(true);
        expect(source?.tier).toBe("C");
      }
    }
    const signalOnlyPersons = [...signalTargetIds]
      .map((id) => personById.get(id))
      .filter((person): person is NonNullable<typeof person> => person !== undefined)
      .filter((person) => (personCaseIds.get(person.id)?.size ?? 0) === 0);
    expect(signalOnlyPersons.length).toBeGreaterThan(0);
    expect(signalOnlyPersons.some((person) => (degree.get(person.id) ?? 0) === 0)).toBe(true);
    expect(signalOnlyPersons.some((person) => (degree.get(person.id) ?? 0) > 0)).toBe(true);
  });

  it("funciona con conteos pequeños y rechaza opciones inválidas", async () => {
    const smallOptions: SyntheticDatasetOptions = {
      seed: 7,
      persons: 12,
      organizations: 4,
      cases: 6,
      relationships: 30,
      sources: 12,
      signals: 3,
    };
    const bundle = generateSyntheticDataset(smallOptions);
    expect(bundle.persons).toHaveLength(12);
    expect(bundle.organizations).toHaveLength(4);
    expect(bundle.cases).toHaveLength(6);
    expect(bundle.relationships).toHaveLength(30);
    expect(bundle.sources).toHaveLength(12);
    expect(bundle.signals).toHaveLength(3);
    const dir = await makeTempDir("aco-gen-small-");
    await writeSyntheticDataset(bundle, dir);
    const validation = await validateDataset(dir);
    expect(validation.issues).toEqual([]);
    expect(validation.ok).toBe(true);

    const otherSeed = generateSyntheticDataset({ ...smallOptions, seed: 8 });
    expect(JSON.stringify(otherSeed.persons)).not.toBe(JSON.stringify(bundle.persons));

    expect(() => generateSyntheticDataset({ persons: -1 })).toThrow(/Opciones inválidas/);
    expect(() => generateSyntheticDataset({ sources: 0, persons: 2 })).toThrow(
      /al menos una fuente/,
    );
  });

  it("mantiene unicidad y orden de sourceIds en el bundle generado", () => {
    const bundle = generateSyntheticDataset(MEDIUM_OPTIONS);
    for (const person of bundle.persons) {
      expect(person.sourceIds).toEqual(uniqueSorted(person.sourceIds));
    }
    for (const caseRecord of bundle.cases) {
      expect(caseRecord.sourceIds).toEqual(uniqueSorted(caseRecord.sourceIds));
      for (const involvement of caseRecord.involvements) {
        expect(involvement.sourceIds).toEqual(uniqueSorted(involvement.sourceIds));
      }
    }
    for (const relationship of bundle.relationships) {
      expect(relationship.sourceIds).toEqual(uniqueSorted(relationship.sourceIds));
    }
  });
});
