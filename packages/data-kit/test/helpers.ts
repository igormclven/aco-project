import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  Case,
  DatasetBundle,
  DatasetMeta,
  Editorial,
  Organization,
  Person,
  Relationship,
  Signal,
  Source,
} from "@aco/schema";
import { serializeJson } from "../src/index";

export const DEMO_FIXTURE_DIR = fileURLToPath(new URL("../../../fixtures/demo", import.meta.url));

export const SYNTHETIC_EDITORIAL: Editorial = {
  reviewedBy: "synthetic-generator",
  reviewedAt: "2026-12-18",
  method: "synthetic",
  adultsOnlyConfirmed: true,
};

export const MINIMAL_META: DatasetMeta = {
  schemaVersion: 1,
  slug: "demo-minimo",
  title: "Dataset mínimo de prueba",
  description: "Dataset sintético mínimo para las pruebas de validación del pipeline.",
  synthetic: true,
  jurisdiction: "XX",
  asOf: "2026-12-18",
};

export function makeMinimalBundle(): DatasetBundle {
  const court: Source = {
    id: "src_000001",
    type: "court",
    tier: "A",
    title: "Resolución judicial de prueba",
    publisher: "Juzgado Ficticio",
    url: "https://example.invalid/sources/src_000001",
    publishedAt: "2026-01-15",
    editorial: { ...SYNTHETIC_EDITORIAL },
  };
  const media: Source = {
    id: "src_000002",
    type: "media",
    tier: "B",
    title: "Nota de prensa de prueba",
    publisher: "Diario Ficticio",
    url: "https://example.invalid/sources/src_000002",
    publishedAt: "2026-02-01",
    editorial: { ...SYNTHETIC_EDITORIAL },
  };
  const social: Source = {
    id: "src_000003",
    type: "social_media",
    tier: "C",
    title: "Publicación en red social de prueba",
    publisher: "Red Ficticia",
    url: "https://example.invalid/sources/src_000003",
    publishedAt: "2026-02-10",
    editorial: { ...SYNTHETIC_EDITORIAL },
  };

  const organization: Organization = {
    id: "org_001",
    name: "Constructora Valle Ficticia S.A.",
    kind: "company",
    jurisdiction: "XX",
    summary: "Organización sintética mínima para pruebas del pipeline.",
    sourceIds: ["src_000001"],
    editorial: { ...SYNTHETIC_EDITORIAL },
  };

  const personOne: Person = {
    id: "per_000001",
    fullName: "José Núñez",
    aliases: ["El Norteño"],
    jurisdiction: "XX-N",
    publicRoles: [
      {
        title: "Director de Compras",
        organizationId: "org_001",
        organizationName: "Constructora Valle Ficticia S.A.",
      },
    ],
    summary: "Persona sintética con un caso firme para pruebas del pipeline.",
    sourceIds: ["src_000001"],
    editorial: { ...SYNTHETIC_EDITORIAL },
  };

  const personTwo: Person = {
    id: "per_000002",
    fullName: "Ana Vega",
    aliases: [],
    jurisdiction: "XX",
    publicRoles: [],
    summary: "Persona sintética absuelta para pruebas del pipeline.",
    sourceIds: ["src_000002"],
    editorial: { ...SYNTHETIC_EDITORIAL },
  };

  const caseRecord: Case = {
    id: "ACO-XX-2026-0001",
    title: "Caso sintético de cohecho en licitación",
    caseType: "criminal",
    jurisdiction: "XX",
    status: "final_conviction",
    statusDate: "2026-01-15",
    openedAt: "2025-01-10",
    actType: "bribery",
    severity: 5,
    summary: "Caso sintético mínimo de cohecho para pruebas del pipeline.",
    sourceIds: ["src_000001", "src_000003"],
    involvements: [
      {
        personId: "per_000001",
        role: "organizer",
        status: "final_conviction",
        statusDate: "2026-01-15",
        sourceIds: ["src_000001"],
        notes: "Participación principal sintética.",
      },
    ],
    editorial: { ...SYNTHETIC_EDITORIAL },
  };

  const relationship: Relationship = {
    id: "rel_000001",
    fromId: "per_000001",
    toId: "per_000002",
    type: "spouse",
    status: "active",
    startDate: "2020-01-01",
    sourceIds: ["src_000002"],
    editorial: { ...SYNTHETIC_EDITORIAL },
  };

  const signal: Signal = {
    id: "sig_001",
    targetId: "per_000002",
    title: "Señalamiento sintético no verificado",
    description: "Señalamiento sintético no verificado para pruebas del pipeline.",
    sourceIds: ["src_000003"],
    editorial: { ...SYNTHETIC_EDITORIAL },
  };

  return {
    meta: { ...MINIMAL_META },
    sources: [court, media, social],
    persons: [personOne, personTwo],
    organizations: [organization],
    cases: [caseRecord],
    relationships: [relationship],
    signals: [signal],
  };
}

/** Variante de producción válida: todos los registros humanos y adultos confirmados. */
export function makeProductionBundle(): DatasetBundle {
  const bundle = makeMinimalBundle();
  const human: Editorial = {
    reviewedBy: "editor-humano",
    reviewedAt: "2026-12-17",
    method: "human",
    adultsOnlyConfirmed: true,
  };
  bundle.meta = { ...bundle.meta, synthetic: false, slug: "produccion-minima" };
  bundle.sources = bundle.sources.map((source) => ({ ...source, editorial: { ...human } }));
  bundle.persons = bundle.persons.map((person) => ({ ...person, editorial: { ...human } }));
  bundle.organizations = bundle.organizations.map((organization) => ({
    ...organization,
    editorial: { ...human },
  }));
  bundle.cases = bundle.cases.map((caseRecord) => ({ ...caseRecord, editorial: { ...human } }));
  bundle.relationships = bundle.relationships.map((relationship) => ({
    ...relationship,
    editorial: { ...human },
  }));
  bundle.signals = bundle.signals.map((signal) => ({ ...signal, editorial: { ...human } }));
  return bundle;
}

export interface WriteBundleOptions {
  /** Si es true, no crea directorios vacíos de colecciones sin registros. */
  omitEmptyDirs?: boolean;
}

export async function writeBundleDir(
  dir: string,
  bundle: DatasetBundle,
  options: WriteBundleOptions = {},
): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
  for (const subdir of [
    "persons",
    "organizations",
    "cases",
    "relationships",
    "sources",
    "signals",
  ]) {
    if (!options.omitEmptyDirs) {
      await fs.mkdir(path.join(dir, subdir), { recursive: true });
    }
  }
  await fs.writeFile(path.join(dir, "dataset.json"), serializeJson(bundle.meta), "utf8");
  const collections: Array<[string, ReadonlyArray<{ id: string }>]> = [
    ["sources", bundle.sources],
    ["persons", bundle.persons],
    ["organizations", bundle.organizations],
    ["cases", bundle.cases],
    ["relationships", bundle.relationships],
    ["signals", bundle.signals],
  ];
  for (const [subdir, items] of collections) {
    if (items.length === 0 && options.omitEmptyDirs) continue;
    await fs.mkdir(path.join(dir, subdir), { recursive: true });
    for (const item of items) {
      await fs.writeFile(path.join(dir, subdir, `${item.id}.json`), serializeJson(item), "utf8");
    }
  }
}

export async function writeJsonFile(dir: string, relativePath: string, value: unknown) {
  const target = path.join(dir, relativePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, serializeJson(value), "utf8");
}

export async function readJsonFile<T = unknown>(dir: string, relativePath: string): Promise<T> {
  const text = await fs.readFile(path.join(dir, relativePath), "utf8");
  return JSON.parse(text) as T;
}

export async function updateJsonFile(
  dir: string,
  relativePath: string,
  mutate: (value: Record<string, unknown>) => void,
): Promise<void> {
  const target = path.join(dir, relativePath);
  const parsed = JSON.parse(await fs.readFile(target, "utf8")) as Record<string, unknown>;
  mutate(parsed);
  await fs.writeFile(target, serializeJson(parsed), "utf8");
}

const tempDirs: string[] = [];

export async function makeTempDir(prefix = "aco-data-kit-"): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

export async function cleanupTempDirs(): Promise<void> {
  const dirs = tempDirs.splice(0);
  await Promise.all(dirs.map((dir) => fs.rm(dir, { recursive: true, force: true })));
}

export async function listFilesRecursive(dir: string, prefix = ""): Promise<string[]> {
  const entries = await fs.readdir(path.join(dir, prefix), { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const relative = prefix.length === 0 ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      results.push(...(await listFilesRecursive(dir, relative)));
    } else if (entry.isFile()) {
      results.push(relative);
    }
  }
  return results.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export async function writeSyntheticSmallDataset(
  options: Parameters<typeof import("../src/index").generateSyntheticDataset>[0],
): Promise<{ dir: string; bundle: DatasetBundle; writeTo: (target: string) => Promise<void> }> {
  const { generateSyntheticDataset, writeSyntheticDataset } = await import("../src/index");
  const bundle = generateSyntheticDataset(options);
  const dir = await makeTempDir();
  await writeSyntheticDataset(bundle, dir);
  return {
    dir,
    bundle,
    writeTo: async (target: string) => {
      await writeSyntheticDataset(bundle, target);
    },
  };
}
