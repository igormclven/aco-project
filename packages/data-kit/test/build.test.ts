import { promises as fs } from "node:fs";
import path from "node:path";
import {
  CASE_TYPES,
  type Case,
  type DatasetBundle,
  type Editorial,
  isSourceTierAllowed,
  type Organization,
  type Person,
  RELATIONSHIP_FAMILY_BY_TYPE,
  type Relationship,
  type Signal,
  type Source,
} from "@aco/schema";
import { METHODOLOGY_VERSION, scoreDataset } from "@aco/scoring";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildArtifacts,
  createArtifacts,
  DatasetValidationError,
  loadDataset,
  normalizeSearchText,
  validateDataset,
} from "../src/index";
import {
  cleanupTempDirs,
  listFilesRecursive,
  makeTempDir,
  readJsonFile,
  updateJsonFile,
  writeBundleDir,
  writeJsonFile,
} from "./helpers";

afterEach(cleanupTempDirs);

const EDITORIAL: Editorial = {
  reviewedBy: "synthetic-generator",
  reviewedAt: "2026-12-18",
  method: "synthetic",
  adultsOnlyConfirmed: true,
};

const AS_OF = "2026-12-18";

function makeSource(id: string, type: Source["type"], tier: Source["tier"]): Source {
  return {
    id,
    type,
    tier,
    title: `Fuente sintética ${id}`,
    publisher: "Entidad ficticia de prueba",
    url: `https://example.invalid/fuentes/${id}`,
    publishedAt: "2026-01-10",
    editorial: { ...EDITORIAL },
  };
}

function makeControlledBundle(): DatasetBundle {
  const sources: Source[] = [
    makeSource("src_000001", "court", "A"),
    makeSource("src_000002", "media", "B"),
    makeSource("src_000003", "social_media", "C"),
    makeSource("src_000004", "audit", "A"),
  ];

  const persons: Person[] = [
    {
      id: "per_000001",
      fullName: "José Núñez",
      aliases: ["El Norteño"],
      jurisdiction: "XX-N",
      publicRoles: [
        {
          title: "Director de Compras",
          organizationId: "org_001",
          organizationName: "Constructora Valle S.A.",
        },
      ],
      summary: "Resumen con acentos y   espacios.",
      sourceIds: ["src_000001"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "per_000002",
      fullName: "Ana Vega",
      aliases: [],
      jurisdiction: "XX",
      publicRoles: [],
      summary: "Persona absuelta en el caso sintético.",
      sourceIds: ["src_000002"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "per_000003",
      fullName: "Luis Pardo",
      aliases: [],
      jurisdiction: "XX-C",
      publicRoles: [],
      summary: "Persona de contexto sin casos propios.",
      sourceIds: ["src_000003"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "per_000004",
      fullName: "Marta Sol",
      aliases: [],
      jurisdiction: "XX",
      publicRoles: [],
      summary: "Persona señalada sin caso verificado.",
      sourceIds: ["src_000001"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "per_000005",
      fullName: "Elena Ruiz",
      aliases: [],
      jurisdiction: "XX-E",
      publicRoles: [],
      summary: "Persona coimputada en juicio oral.",
      sourceIds: ["src_000004"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "per_000006",
      fullName: "Isabel Mora",
      aliases: [],
      jurisdiction: "XX",
      publicRoles: [],
      summary: "Persona aislada sin casos ni vínculos.",
      sourceIds: ["src_000001"],
      editorial: { ...EDITORIAL },
    },
  ];

  const organizations: Organization[] = [
    {
      id: "org_001",
      name: "Constructora Valle S.A.",
      kind: "company",
      jurisdiction: "XX",
      summary: "Empresa sintética de prueba.",
      sourceIds: ["src_000001"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "org_002",
      name: "Fondo Público XX",
      kind: "public_body",
      jurisdiction: "XX",
      summary: "Organismo público sintético de prueba.",
      sourceIds: ["src_000004"],
      editorial: { ...EDITORIAL },
    },
  ];

  const cases: Case[] = [
    {
      id: "ACO-XX-2026-0001",
      title: "Caso firme de cohecho",
      caseType: "criminal",
      jurisdiction: "XX",
      status: "final_conviction",
      statusDate: "2026-06-01",
      openedAt: "2025-01-01",
      actType: "bribery",
      severity: 5,
      summary: "Caso sintético firme con participación principal.",
      sourceIds: ["src_000001", "src_000003"],
      involvements: [
        {
          personId: "per_000001",
          role: "organizer",
          status: "final_conviction",
          statusDate: "2026-06-01",
          sourceIds: ["src_000001"],
          notes: "Participación principal sintética.",
        },
      ],
      editorial: { ...EDITORIAL },
    },
    {
      id: "ACO-XX-2026-0002",
      title: "Caso absuelto de malversación",
      caseType: "audit",
      jurisdiction: "XX-N",
      status: "final_acquittal",
      statusDate: "2026-09-15",
      openedAt: "2024-01-01",
      actType: "embezzlement",
      severity: 4,
      summary: "Caso sintético con absolución firme.",
      sourceIds: ["src_000002"],
      involvements: [
        {
          personId: "per_000002",
          role: "collaborator",
          status: "final_acquittal",
          statusDate: "2026-09-15",
          sourceIds: ["src_000002"],
        },
      ],
      editorial: { ...EDITORIAL },
    },
    {
      id: "ACO-XX-2026-0003",
      title: "Caso en juicio por cohecho",
      caseType: "criminal",
      jurisdiction: "XX-S",
      status: "trial",
      statusDate: "2026-12-01",
      openedAt: "2026-01-15",
      actType: "bribery",
      severity: 3,
      summary: "Caso sintético en juicio oral.",
      sourceIds: ["src_000004"],
      involvements: [
        {
          personId: "per_000001",
          role: "beneficiary",
          status: "trial",
          statusDate: "2026-12-01",
          sourceIds: ["src_000004", "src_000003"],
          notes: "Participación secundaria sintética.",
        },
        {
          personId: "per_000005",
          role: "organizer",
          status: "trial",
          statusDate: "2026-12-01",
          sourceIds: ["src_000004"],
        },
      ],
      editorial: { ...EDITORIAL },
    },
  ];

  const relationships: Relationship[] = [
    {
      id: "rel_000001",
      fromId: "per_000001",
      toId: "per_000003",
      type: "spouse",
      status: "active",
      startDate: "2018-01-01",
      sourceIds: ["src_000001"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "rel_000002",
      fromId: "per_000003",
      toId: "org_001",
      type: "employee",
      status: "ended",
      startDate: "2020-01-01",
      endDate: "2024-12-31",
      caseId: "ACO-XX-2026-0001",
      sourceIds: ["src_000002", "src_000003"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "rel_000003",
      fromId: "per_000002",
      toId: "per_000004",
      type: "parent",
      status: "active",
      sourceIds: ["src_000002"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "rel_000004",
      fromId: "per_000001",
      toId: "org_001",
      type: "director",
      status: "disputed",
      caseId: "ACO-XX-2026-0001",
      sourceIds: ["src_000001"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "rel_000005",
      fromId: "org_001",
      toId: "org_002",
      type: "business_partner",
      status: "active",
      caseId: "ACO-XX-2026-0002",
      sourceIds: ["src_000004"],
      editorial: { ...EDITORIAL },
    },
  ];

  const signals: Signal[] = [
    {
      id: "sig_001",
      targetId: "per_000004",
      title: "Señalamiento no verificado de prueba",
      description: "Señalamiento sintético no verificado para pruebas.",
      sourceIds: ["src_000003"],
      editorial: { ...EDITORIAL },
    },
    {
      id: "sig_002",
      targetId: "per_000003",
      title: "Señalamiento no verificado de contexto",
      description: "Señalamiento sintético no verificado para pruebas.",
      sourceIds: ["src_000003"],
      editorial: { ...EDITORIAL },
    },
  ];

  return {
    meta: {
      schemaVersion: 1,
      slug: "demo-prueba-build",
      title: "Dataset de prueba de build",
      description: "Dataset sintético de prueba para verificar artefactos del build.",
      synthetic: true,
      jurisdiction: "XX",
      asOf: AS_OF,
    },
    sources,
    persons,
    organizations,
    cases,
    relationships,
    signals,
  };
}

async function controlledDataset(): Promise<string> {
  const dir = await makeTempDir("aco-build-src-");
  await writeBundleDir(dir, makeControlledBundle());
  return dir;
}

describe("build de artefactos", () => {
  it("genera todos los artefactos con formas, órdenes y uniones de sourceIds correctas", async () => {
    const datasetDir = await controlledDataset();
    const outDir = await makeTempDir("aco-build-out-");
    // Archivo obsoleto que debe desaparecer tras el build.
    await writeJsonFile(outDir, "obsoleto/viejo.json", { stale: true });
    await writeJsonFile(outDir, "details/persons/per_999999.json", { stale: true });

    const result = await buildArtifacts({ datasetDir, outDir });
    const bundle = await loadDataset(datasetDir);
    const scoring = scoreDataset(bundle);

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
    const files = await listFilesRecursive(outDir);
    expect(files).toEqual(expectedFiles);
    expect(result.filesWritten).toBe(expectedFiles.length);
    expect(await fs.readdir(path.join(outDir, "obsoleto")).catch(() => null)).toBeNull();

    // Manifest
    const manifest = await readJsonFile<Record<string, unknown>>(outDir, "manifest.json");
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.dataset).toEqual(bundle.meta);
    expect(manifest.methodologyVersion).toBe(METHODOLOGY_VERSION);
    expect(manifest.buildId).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.counts).toEqual({
      persons: 6,
      organizations: 2,
      cases: 3,
      relationships: 5,
      sources: 4,
      signals: 2,
      profiles: 6,
    });
    expect(result.manifest.buildId).toBe(manifest.buildId);

    // Profiles
    const profilesRaw = await fs.readFile(path.join(outDir, "profiles.json"), "utf8");
    const profiles = JSON.parse(profilesRaw) as {
      methodologyVersion: string;
      referenceDate: string;
      profiles: Record<string, ReturnType<typeof scoreDataset>["profiles"][string]>;
    };
    expect(profiles.methodologyVersion).toBe(METHODOLOGY_VERSION);
    expect(profiles.referenceDate).toBe(AS_OF);
    expect(Object.keys(profiles.profiles)).toEqual(bundle.persons.map((person) => person.id));
    expect(profiles.profiles).toEqual(scoring.profiles);

    // Scoring real: condena + juicio computan; absolución y señalamiento no.
    const convicted = profiles.profiles.per_000001;
    const acquitted = profiles.profiles.per_000002;
    const context = profiles.profiles.per_000003;
    const signalled = profiles.profiles.per_000004;
    const isolated = profiles.profiles.per_000006;
    if (
      convicted === undefined ||
      acquitted === undefined ||
      context === undefined ||
      signalled === undefined ||
      isolated === undefined
    ) {
      throw new Error("faltan perfiles");
    }
    expect(convicted.ownConduct.score).toBeGreaterThan(0);
    expect(convicted.ownConduct.band).not.toBe("none");
    expect(convicted.ownConduct.contributions[0]).toMatchObject({
      caseId: "ACO-XX-2026-0001",
      weight: 0.85,
    });
    expect(convicted.networkExposure.score).toBe(0);
    expect(acquitted.ownConduct.score).toBe(0);
    expect(acquitted.ownConduct.band).toBe("none");
    expect(acquitted.ownConduct.excludedCount).toBe(1);
    expect(context.ownConduct.score).toBe(0);
    expect(context.networkExposure.score).toBeGreaterThan(0);
    expect(context.networkExposure.contributions[0]?.relationshipId).toBe("rel_000001");
    expect(signalled.ownConduct.score).toBe(0);
    expect(signalled.networkExposure.score).toBe(0);
    expect(signalled.networkExposure.contributions).toEqual([]);
    expect(isolated.ownConduct.score).toBe(0);
    expect(isolated.networkExposure.score).toBe(0);

    // Sources
    const sourcesRaw = await fs.readFile(path.join(outDir, "sources.json"), "utf8");
    const sourcesArtifact = JSON.parse(sourcesRaw) as Record<string, Source>;
    expect(Object.keys(sourcesArtifact)).toEqual(bundle.sources.map((source) => source.id));
    expect(sourcesArtifact).toEqual(
      Object.fromEntries(bundle.sources.map((source) => [source.id, source])),
    );

    // Graph
    const graph = await readJsonFile<{
      nodes: Array<Record<string, unknown>>;
      edges: Array<Record<string, unknown>>;
      layout: Record<string, unknown>;
    }>(outDir, "graph.json");
    expect(graph.layout).toEqual({ algorithm: "forceatlas2", iterations: 300, seed: 42 });
    const nodeIds = graph.nodes.map((node) => node.id as string);
    expect(nodeIds).toEqual(
      [
        ...bundle.persons.map((person) => person.id),
        ...bundle.organizations.map((org) => org.id),
      ].sort(),
    );
    expect(graph.edges.map((edge) => edge.id)).toEqual(bundle.relationships.map((rel) => rel.id));
    expect(graph.edges).toHaveLength(bundle.relationships.length);

    const degree = new Map<string, number>();
    for (const edge of graph.edges) {
      const source = edge.source as string;
      const target = edge.target as string;
      degree.set(source, (degree.get(source) ?? 0) + 1);
      degree.set(target, (degree.get(target) ?? 0) + 1);
      const relationship = bundle.relationships.find((rel) => rel.id === edge.id);
      if (relationship === undefined) throw new Error("arista sin relación");
      expect(edge).toMatchObject({
        id: relationship.id,
        source: relationship.fromId,
        target: relationship.toId,
        type: relationship.type,
        family: RELATIONSHIP_FAMILY_BY_TYPE[relationship.type],
        status: relationship.status,
      });
      expect(Object.hasOwn(edge, "caseId")).toBe(relationship.caseId !== undefined);
      if (relationship.caseId !== undefined) expect(edge.caseId).toBe(relationship.caseId);
    }
    expect(graph.edges.find((edge) => edge.id === "rel_000002")?.sourceTier).toBe("B");
    expect(graph.edges.find((edge) => edge.id === "rel_000001")?.sourceTier).toBe("A");

    for (const node of graph.nodes) {
      const id = node.id as string;
      const person = bundle.persons.find((item) => item.id === id);
      const organization = bundle.organizations.find((item) => item.id === id);
      expect(node).toMatchObject({
        id,
        kind: person !== undefined ? "person" : "organization",
        label: person?.fullName ?? organization?.name,
        jurisdiction: person?.jurisdiction ?? organization?.jurisdiction,
        degree: degree.get(id) ?? 0,
      });
      expect(typeof node.x).toBe("number");
      expect(typeof node.y).toBe("number");
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
      expect(Math.abs(node.x as number)).toBeLessThanOrEqual(500);
      expect(Math.abs(node.y as number)).toBeLessThanOrEqual(500);
    }
    const isolatedNode = graph.nodes.find((node) => node.id === "per_000006");
    expect(isolatedNode?.degree).toBe(0);
    expect(Number.isFinite(isolatedNode?.x)).toBe(true);
    expect(Number.isFinite(isolatedNode?.y)).toBe(true);

    // Search index
    const searchIndex = await readJsonFile<
      Array<{ id: string; kind: string; title: string; subtitle: string; searchText: string }>
    >(outDir, "search-index.json");
    expect(searchIndex).toHaveLength(
      bundle.persons.length + bundle.organizations.length + bundle.cases.length,
    );
    const rank: Record<string, number> = { person: 0, organization: 1, case: 2 };
    for (let index = 1; index < searchIndex.length; index += 1) {
      const prev = searchIndex[index - 1];
      const current = searchIndex[index];
      if (prev === undefined || current === undefined) continue;
      const byRank = (rank[prev.kind] ?? 0) - (rank[current.kind] ?? 0);
      expect(byRank < 0 || (byRank === 0 && prev.id < current.id)).toBe(true);
    }
    const personEntry = searchIndex.find((entry) => entry.id === "per_000001");
    expect(personEntry).toEqual({
      id: "per_000001",
      kind: "person",
      title: "José Núñez",
      subtitle: "Persona · XX-N",
      searchText: normalizeSearchText(
        [
          "per_000001",
          "José Núñez",
          "El Norteño",
          "Director de Compras",
          "Constructora Valle S.A.",
          "XX-N",
          "Resumen con acentos y   espacios.",
        ].join(" "),
      ),
    });
    expect(personEntry?.searchText).toBe(
      "per_000001 jose nunez el norteno director de compras constructora valle s.a. xx-n resumen con acentos y espacios.",
    );
    const orgEntry = searchIndex.find((entry) => entry.id === "org_001");
    expect(orgEntry?.subtitle).toBe("Organización · XX");
    expect(orgEntry?.title).toBe("Constructora Valle S.A.");
    const caseEntry = searchIndex.find((entry) => entry.id === "ACO-XX-2026-0001");
    expect(caseEntry?.subtitle).toBe("Caso ACO-XX-2026-0001 · XX");
    expect(caseEntry?.title).toBe("Caso firme de cohecho");
    expect(caseEntry?.searchText).toContain("criminal");
    expect(caseEntry?.searchText).toContain("bribery");
    expect(caseEntry?.searchText).not.toContain("bogota");
    for (const entry of searchIndex) {
      expect(entry.searchText).toBe(normalizeSearchText(entry.searchText));
      expect(entry.searchText).not.toMatch(/[A-ZÁÉÍÓÚÜÑ]/);
      expect(entry.searchText).not.toMatch(/\s{2,}/);
      expect(entry.searchText.trim()).toBe(entry.searchText);
    }

    // Person detail
    const personDetail = await readJsonFile<{
      person: Person;
      profile: unknown;
      cases: Array<{
        caseId: string;
        involvement: { role: string; sourceIds: string[]; notes?: string };
      }>;
      relationships: Array<{ relationship: Relationship; other: Record<string, unknown> }>;
      signals: Signal[];
      sourceIds: string[];
    }>(outDir, "details/persons/per_000001.json");
    expect(personDetail.person).toEqual(bundle.persons[0]);
    expect(personDetail.profile).toEqual(scoring.profiles.per_000001);
    expect(personDetail.cases.map((item) => item.caseId)).toEqual([
      "ACO-XX-2026-0003",
      "ACO-XX-2026-0001",
    ]);
    expect(personDetail.cases[0]?.involvement).toMatchObject({
      role: "beneficiary",
      status: "trial",
      statusDate: "2026-12-01",
      sourceIds: ["src_000003", "src_000004"],
      notes: "Participación secundaria sintética.",
    });
    expect(Array.isArray(personDetail.cases[0]?.involvement.sourceIds)).toBe(true);
    expect(personDetail.relationships.map((item) => item.relationship.id)).toEqual([
      "rel_000001",
      "rel_000004",
    ]);
    expect(personDetail.relationships[0]?.other).toEqual({
      id: "per_000003",
      kind: "person",
      label: "Luis Pardo",
      jurisdiction: "XX-C",
      ownScore: 0,
      ownBand: "none",
    });
    expect(personDetail.relationships[1]?.other).toEqual({
      id: "org_001",
      kind: "organization",
      label: "Constructora Valle S.A.",
      jurisdiction: "XX",
    });
    expect(Object.hasOwn(personDetail.relationships[1]?.other ?? {}, "ownScore")).toBe(false);
    expect(personDetail.signals).toEqual([]);
    expect(personDetail.sourceIds).toEqual(["src_000001", "src_000003", "src_000004"]);

    const personSignalled = await readJsonFile<{
      relationships: Array<{ relationship: Relationship; other: Record<string, unknown> }>;
      signals: Signal[];
      sourceIds: string[];
    }>(outDir, "details/persons/per_000004.json");
    expect(personSignalled.signals.map((signal) => signal.id)).toEqual(["sig_001"]);
    expect(personSignalled.relationships.map((item) => item.relationship.id)).toEqual([
      "rel_000003",
    ]);
    expect(personSignalled.sourceIds).toEqual(["src_000001", "src_000002", "src_000003"]);

    // Organization detail
    const orgDetail = await readJsonFile<{
      organization: Organization;
      cases: Array<{ caseId: string }>;
      relationships: Array<{ relationship: Relationship; other: Record<string, unknown> }>;
      signals: Signal[];
      sourceIds: string[];
    }>(outDir, "details/organizations/org_001.json");
    expect(orgDetail.organization).toEqual(bundle.organizations[0]);
    expect(orgDetail.cases.map((item) => item.caseId)).toEqual([
      "ACO-XX-2026-0002",
      "ACO-XX-2026-0001",
    ]);
    expect(orgDetail.relationships.map((item) => item.relationship.id)).toEqual([
      "rel_000002",
      "rel_000004",
      "rel_000005",
    ]);
    expect(orgDetail.relationships[2]?.other).toEqual({
      id: "org_002",
      kind: "organization",
      label: "Fondo Público XX",
      jurisdiction: "XX",
    });
    expect(orgDetail.signals).toEqual([]);
    expect(orgDetail.sourceIds).toEqual(["src_000001", "src_000002", "src_000003", "src_000004"]);

    // Case details
    const caseDetail = await readJsonFile<{
      case: Case;
      involvements: Array<Record<string, unknown>>;
      sourceIds: string[];
    }>(outDir, "details/cases/ACO-XX-2026-0003.json");
    expect(caseDetail.case).toEqual(bundle.cases[2]);
    expect(caseDetail.involvements.map((item) => item.personId)).toEqual([
      "per_000001",
      "per_000005",
    ]);
    expect(caseDetail.involvements[0]).toEqual({
      personId: "per_000001",
      personName: "José Núñez",
      personJurisdiction: "XX-N",
      role: "beneficiary",
      status: "trial",
      statusDate: "2026-12-01",
      sourceIds: ["src_000003", "src_000004"],
      notes: "Participación secundaria sintética.",
      ownScore: scoring.profiles.per_000001?.ownConduct.score,
      ownBand: scoring.profiles.per_000001?.ownConduct.band,
    });
    expect(caseDetail.involvements[1]?.ownScore).toBe(
      scoring.profiles.per_000005?.ownConduct.score,
    );
    expect(caseDetail.involvements[1]?.ownBand).toBe(scoring.profiles.per_000005?.ownConduct.band);
    expect(caseDetail.sourceIds).toEqual(["src_000003", "src_000004"]);

    const caseDetailOne = await readJsonFile<{ sourceIds: string[] }>(
      outDir,
      "details/cases/ACO-XX-2026-0001.json",
    );
    expect(caseDetailOne.sourceIds).toEqual(["src_000001", "src_000003"]);
  });

  it("es determinista y el buildId cambia si cambia un registro o el dataset", async () => {
    const datasetDir = await controlledDataset();
    const outA = await makeTempDir("aco-build-a-");
    const outB = await makeTempDir("aco-build-b-");
    const builtA = await buildArtifacts({ datasetDir, outDir: outA });
    const builtB = await buildArtifacts({ datasetDir, outDir: outB });

    expect(builtA.buildId).toBe(builtB.buildId);
    const filesA = await listFilesRecursive(outA);
    const filesB = await listFilesRecursive(outB);
    expect(filesA).toEqual(filesB);
    for (const relative of filesA) {
      const bytesA = await fs.readFile(path.join(outA, relative));
      const bytesB = await fs.readFile(path.join(outB, relative));
      expect(bytesA.equals(bytesB), `diferencia en ${relative}`).toBe(true);
    }

    const outC = await makeTempDir("aco-build-c-");
    await updateJsonFile(datasetDir, "cases/ACO-XX-2026-0001.json", (caseValue) => {
      caseValue.title = "Caso firme de cohecho (título modificado)";
    });
    const builtC = await buildArtifacts({ datasetDir, outDir: outC });
    expect(builtC.buildId).not.toBe(builtA.buildId);

    const outD = await makeTempDir("aco-build-d-");
    await updateJsonFile(datasetDir, "dataset.json", (meta) => {
      meta.title = "Dataset de prueba de build modificado";
    });
    const builtD = await buildArtifacts({ datasetDir, outDir: outD });
    expect(builtD.buildId).not.toBe(builtC.buildId);
    expect(builtD.buildId).not.toBe(builtA.buildId);
  });

  it("no escribe nada y lanza DatasetValidationError si el dataset es inválido", async () => {
    const datasetDir = await controlledDataset();
    await updateJsonFile(datasetDir, "cases/ACO-XX-2026-0001.json", (caseValue) => {
      caseValue.sourceIds = ["src_000003"];
      const involvements = caseValue.involvements as Array<Record<string, unknown>>;
      if (involvements[0] !== undefined) involvements[0].sourceIds = ["src_000003"];
    });
    const outDir = await makeTempDir("aco-build-invalid-");
    await fs.writeFile(path.join(outDir, "centinela.txt"), "no borrar", "utf8");

    let caught: unknown;
    try {
      await buildArtifacts({ datasetDir, outDir });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DatasetValidationError);
    const thrown = caught as DatasetValidationError;
    expect(thrown.issues.some((issue) => issue.code === "case_missing_ab_source")).toBe(true);
    expect(thrown.issues.some((issue) => issue.code === "involvement_missing_ab_source")).toBe(
      true,
    );

    const files = await listFilesRecursive(outDir);
    expect(files).toEqual(["centinela.txt"]);
    expect(await fs.readFile(path.join(outDir, "centinela.txt"), "utf8")).toBe("no borrar");

    // Un dataset válido con el caso corregido sí es válido.
    await updateJsonFile(datasetDir, "cases/ACO-XX-2026-0001.json", (caseValue) => {
      caseValue.sourceIds = ["src_000001"];
      const involvements = caseValue.involvements as Array<Record<string, unknown>>;
      if (involvements[0] !== undefined) involvements[0].sourceIds = ["src_000001"];
    });
    const validation = await validateDataset(datasetDir);
    expect(validation.ok).toBe(true);
  });

  it("createArtifacts reutiliza el scoring y los tipos de artefacto del contrato", () => {
    const bundle = makeControlledBundle();
    const artifacts = createArtifacts(bundle);
    expect(artifacts.manifest.counts.profiles).toBe(bundle.persons.length);
    expect(artifacts.graph.nodes).toHaveLength(bundle.persons.length + bundle.organizations.length);
    expect(artifacts.profiles.profiles.per_000001?.methodologyVersion).toBe(METHODOLOGY_VERSION);
    expect(CASE_TYPES.length).toBe(5);
    for (const source of bundle.sources) {
      expect(isSourceTierAllowed(source.type, source.tier)).toBe(true);
    }
  });
});
