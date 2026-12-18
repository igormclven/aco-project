import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  CaseDetail,
  DatasetBundle,
  OrganizationDetail,
  PersonDetail,
  ProfilesArtifact,
  SearchEntry,
  SourcesArtifact,
} from "@aco/schema";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type BuildResult, buildArtifacts, loadDataset } from "../src/index";
import { cleanupTempDirs, DEMO_FIXTURE_DIR, listFilesRecursive, makeTempDir } from "./helpers";

let outA = "";
let outB = "";
let builtA: BuildResult;
let builtB: BuildResult;
let elapsedA = 0;
let bundle: DatasetBundle;

beforeAll(async () => {
  outA = await makeTempDir("aco-demo-build-a-");
  outB = await makeTempDir("aco-demo-build-b-");
  bundle = await loadDataset(DEMO_FIXTURE_DIR);
  const started = performance.now();
  builtA = await buildArtifacts({ datasetDir: DEMO_FIXTURE_DIR, outDir: outA });
  elapsedA = performance.now() - started;
  builtB = await buildArtifacts({ datasetDir: DEMO_FIXTURE_DIR, outDir: outB });
}, 180_000);

afterAll(cleanupTempDirs);

function isSortedUnique(values: readonly string[]): boolean {
  for (let index = 0; index < values.length; index += 1) {
    const current = values[index] as string;
    if (index > 0) {
      const previous = values[index - 1] as string;
      if (!(previous < current)) return false;
    }
  }
  return true;
}

describe("build del fixture demo", () => {
  it("produce todos los artefactos esperados con presupuesto de tiempo razonable", async () => {
    expect(elapsedA).toBeLessThan(30_000);
    expect(builtA.filesWritten).toBe(
      5 + bundle.persons.length + bundle.organizations.length + bundle.cases.length,
    );
    expect(builtA.counts).toEqual({
      persons: bundle.persons.length,
      organizations: bundle.organizations.length,
      cases: bundle.cases.length,
      relationships: bundle.relationships.length,
      sources: bundle.sources.length,
      signals: bundle.signals.length,
      profiles: bundle.persons.length,
    });

    const expectedFiles = [
      "graph.json",
      "manifest.json",
      "profiles.json",
      "search-index.json",
      "sources.json",
      ...bundle.persons.map((person) => `details/persons/${person.id}.json`),
      ...bundle.organizations.map((org) => `details/organizations/${org.id}.json`),
      ...bundle.cases.map((caseRecord) => `details/cases/${caseRecord.id}.json`),
    ].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const files = await listFilesRecursive(outA);
    expect(files).toEqual(expectedFiles);
    expect(files).toHaveLength(builtA.filesWritten);

    const manifest = JSON.parse(
      await fs.readFile(path.join(outA, "manifest.json"), "utf8"),
    ) as Record<string, unknown>;
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.methodologyVersion).toBe("1.0.0");
    expect(manifest.buildId).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.counts).toEqual(builtA.counts);
    expect(manifest.dataset).toEqual(bundle.meta);

    const graph = JSON.parse(await fs.readFile(path.join(outA, "graph.json"), "utf8")) as {
      nodes: Array<{ id: string; degree: number; x: number; y: number }>;
      edges: Array<{ id: string; source: string; target: string }>;
      layout: Record<string, unknown>;
    };
    expect(graph.layout).toEqual({ algorithm: "forceatlas2", iterations: 300, seed: 42 });
    expect(graph.nodes).toHaveLength(bundle.persons.length + bundle.organizations.length);
    expect(graph.edges).toHaveLength(bundle.relationships.length);
    expect(graph.edges.map((edge) => edge.id)).toEqual(bundle.relationships.map((rel) => rel.id));
    const nodeIds = graph.nodes.map((node) => node.id);
    expect([...nodeIds].sort()).toEqual(nodeIds);
    expect(new Set(nodeIds).size).toBe(nodeIds.length);
    const degree = new Map<string, number>();
    for (const edge of graph.edges) {
      expect(nodeIds.includes(edge.source)).toBe(true);
      expect(nodeIds.includes(edge.target)).toBe(true);
      degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
      degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
    }
    for (const node of graph.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(Math.abs(node.x)).toBeLessThanOrEqual(500);
      expect(Math.abs(node.y)).toBeLessThanOrEqual(500);
      expect(node.degree).toBe(degree.get(node.id) ?? 0);
    }
    expect(graph.nodes.some((node) => node.degree === 0)).toBe(true);
    expect(graph.nodes.some((node) => node.degree > 20)).toBe(true);

    const profiles = JSON.parse(
      await fs.readFile(path.join(outA, "profiles.json"), "utf8"),
    ) as ProfilesArtifact;
    expect(profiles.methodologyVersion).toBe("1.0.0");
    expect(profiles.referenceDate).toBe(bundle.meta.asOf);
    const profileIds = Object.keys(profiles.profiles);
    expect(profileIds).toEqual(bundle.persons.map((person) => person.id));
    expect(profiles.profiles.per_000001?.methodologyVersion).toBe("1.0.0");

    const sources = JSON.parse(
      await fs.readFile(path.join(outA, "sources.json"), "utf8"),
    ) as SourcesArtifact;
    const sourceKeys = Object.keys(sources);
    expect(sourceKeys).toEqual(bundle.sources.map((source) => source.id));
    expect(sourceKeys).toEqual([...sourceKeys].sort());
    const sourceIdSet = new Set(sourceKeys);

    const searchIndex = JSON.parse(
      await fs.readFile(path.join(outA, "search-index.json"), "utf8"),
    ) as SearchEntry[];
    expect(searchIndex).toHaveLength(
      bundle.persons.length + bundle.organizations.length + bundle.cases.length,
    );
    const kindRank: Record<string, number> = { person: 0, organization: 1, case: 2 };
    for (let index = 1; index < searchIndex.length; index += 1) {
      const previous = searchIndex[index - 1] as SearchEntry;
      const current = searchIndex[index] as SearchEntry;
      const byRank = (kindRank[previous.kind] ?? 0) - (kindRank[current.kind] ?? 0);
      expect(byRank < 0 || (byRank === 0 && previous.id < current.id)).toBe(true);
    }
    const searchKinds = new Set(searchIndex.map((entry) => entry.kind));
    expect(searchKinds).toEqual(new Set(["person", "organization", "case"]));
    for (const entry of searchIndex) {
      expect(entry.searchText).toBe(entry.searchText.toLowerCase());
      expect(entry.searchText).not.toMatch(/[áéíóúüñ]/);
      expect(entry.searchText).not.toMatch(/\s{2,}/);
    }
    expect(searchIndex.find((entry) => entry.kind === "person")?.subtitle).toMatch(/^Persona · /);
    expect(searchIndex.find((entry) => entry.kind === "organization")?.subtitle).toMatch(
      /^Organización · /,
    );
    expect(searchIndex.find((entry) => entry.kind === "case")?.subtitle).toMatch(
      /^Caso ACO-XX-2026-\d{4} · /,
    );

    // Verificación de fichas: formas, órdenes y uniones de sourceIds.
    for (const person of bundle.persons) {
      const detail = JSON.parse(
        await fs.readFile(path.join(outA, "details/persons", `${person.id}.json`), "utf8"),
      ) as PersonDetail;
      expect(detail.person).toEqual(person);
      expect(detail.profile).toEqual(profiles.profiles[person.id]);
      expect(isSortedUnique(detail.sourceIds)).toBe(true);
      for (const sourceId of detail.sourceIds) expect(sourceIdSet.has(sourceId)).toBe(true);
      const relIds = detail.relationships.map((item) => item.relationship.id);
      expect([...relIds].sort()).toEqual(relIds);
      const signalIds = detail.signals.map((signal) => signal.id);
      expect([...signalIds].sort()).toEqual(signalIds);
      for (let index = 1; index < detail.cases.length; index += 1) {
        const previous = detail.cases[index - 1];
        const current = detail.cases[index];
        if (previous === undefined || current === undefined) continue;
        const byDate =
          previous.statusDate > current.statusDate ||
          (previous.statusDate === current.statusDate && previous.caseId < current.caseId);
        expect(byDate).toBe(true);
      }
    }
    for (const organization of bundle.organizations) {
      const detail = JSON.parse(
        await fs.readFile(
          path.join(outA, "details/organizations", `${organization.id}.json`),
          "utf8",
        ),
      ) as OrganizationDetail;
      expect(detail.organization).toEqual(organization);
      expect(isSortedUnique(detail.sourceIds)).toBe(true);
      for (const sourceId of detail.sourceIds) expect(sourceIdSet.has(sourceId)).toBe(true);
      const relIds = detail.relationships.map((item) => item.relationship.id);
      expect([...relIds].sort()).toEqual(relIds);
      const signalIds = detail.signals.map((signal) => signal.id);
      expect([...signalIds].sort()).toEqual(signalIds);
    }
    for (const caseRecord of bundle.cases) {
      const detail = JSON.parse(
        await fs.readFile(path.join(outA, "details/cases", `${caseRecord.id}.json`), "utf8"),
      ) as CaseDetail;
      expect(detail.case).toEqual(caseRecord);
      expect(detail.involvements.map((item) => item.personId)).toEqual(
        caseRecord.involvements.map((involvement) => involvement.personId),
      );
      expect(isSortedUnique(detail.sourceIds)).toBe(true);
      for (const sourceId of detail.sourceIds) expect(sourceIdSet.has(sourceId)).toBe(true);
      for (const involvement of detail.involvements) {
        expect(typeof involvement.ownScore).toBe("number");
        expect(involvement.ownBand).toBeDefined();
        expect(isSortedUnique(involvement.sourceIds)).toBe(true);
      }
    }
  });

  it("es determinista: mismo buildId y mismos bytes que otro build", async () => {
    expect(builtB.buildId).toBe(builtA.buildId);
    expect(builtB.filesWritten).toBe(builtA.filesWritten);
    const manifestA = await fs.readFile(path.join(outA, "manifest.json"));
    const manifestB = await fs.readFile(path.join(outB, "manifest.json"));
    expect(manifestA.equals(manifestB)).toBe(true);
    const graphA = await fs.readFile(path.join(outA, "graph.json"));
    const graphB = await fs.readFile(path.join(outB, "graph.json"));
    expect(graphA.equals(graphB)).toBe(true);
    for (const name of ["profiles.json", "search-index.json", "sources.json"]) {
      const a = await fs.readFile(path.join(outA, name));
      const b = await fs.readFile(path.join(outB, name));
      expect(a.equals(b), `diferencia en ${name}`).toBe(true);
    }
  });
});
