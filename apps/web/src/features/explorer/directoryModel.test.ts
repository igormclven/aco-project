import type { ExposureBand, GraphNode, GraphNodeKind, OwnBand, PersonProfile } from "@aco/schema";
import { describe, expect, it } from "vitest";
import {
  buildDirectoryRow,
  createDefaultDirectorySort,
  DIRECTORY_PAGE_SIZE,
  getDirectoryPageCount,
  getNextDirectorySort,
  getPageForNode,
  normalizeDirectoryPage,
  paginateDirectoryRows,
  sortDirectoryNodes,
} from "./directoryModel";
import type { ProfilesIndex } from "./model";

function makeNode(
  id: string,
  label: string,
  overrides: {
    kind?: GraphNodeKind;
    degree?: number;
    jurisdiction?: string;
  } = {},
): GraphNode {
  return {
    id,
    kind: overrides.kind ?? "person",
    label,
    x: 0,
    y: 0,
    degree: overrides.degree ?? 1,
    jurisdiction: overrides.jurisdiction ?? "XX",
  };
}

function makeProfile(
  personId: string,
  ownScore: number,
  ownBand: OwnBand,
  exposureScore = 0,
  exposureBand: ExposureBand = "none",
): PersonProfile {
  return {
    personId,
    methodologyVersion: "test-1.0.0",
    ownConduct: {
      score: ownScore,
      band: ownBand,
      dominantStatus: "none",
      contributions: [],
      excludedCount: 0,
    },
    networkExposure: {
      score: exposureScore,
      band: exposureBand,
      contributions: [],
    },
  };
}

function ids(nodes: readonly GraphNode[]): string[] {
  return nodes.map((node) => node.id);
}

describe("ordenación del directorio", () => {
  it("por defecto ordena por nombre A–Z con acentos, números y desempate por id", () => {
    expect(createDefaultDirectorySort()).toEqual({ key: "name", direction: "asc" });

    const nodes = [
      makeNode("per_5", "Benitez 10"),
      makeNode("per_4", "Benitez 2"),
      makeNode("per_2", "Alvarez, Ana"),
      makeNode("per_3", "Alba, Luis"),
      makeNode("per_0", "Benitez 2"),
      makeNode("per_1", "Álvarez, Ana"),
    ];
    const originalOrder = ids(nodes);
    const originalNodes = [...nodes];
    const profiles: ProfilesIndex = {};

    const asc = sortDirectoryNodes(nodes, profiles, createDefaultDirectorySort());
    expect(ids(asc)).toEqual(["per_3", "per_1", "per_2", "per_0", "per_4", "per_5"]);

    const desc = sortDirectoryNodes(nodes, profiles, { key: "name", direction: "desc" });
    expect(ids(desc)).toEqual(["per_5", "per_0", "per_4", "per_1", "per_2", "per_3"]);

    // No muta la entrada y reutiliza las mismas referencias de nodo.
    expect(ids(nodes)).toEqual(originalOrder);
    expect(nodes).toEqual(originalNodes);
    expect(asc).not.toBe(nodes);
    expect(asc.every((node) => originalNodes.includes(node))).toBe(true);
  });

  it("ordena por conducta propia y deja organizaciones y nodos sin perfil al final en ambas direcciones", () => {
    const nodes = [
      makeNode("org_a", "Org Alfa", { kind: "organization" }),
      makeNode("per_high", "Zoe", { kind: "person" }),
      makeNode("per_low", "Luis", { kind: "person" }),
      makeNode("per_zero", "Cero", { kind: "person" }),
      makeNode("per_high2", "Ana", { kind: "person" }),
      makeNode("org_b", "Org Beta", { kind: "organization" }),
      makeNode("per_missing", "Zzz Sin Perfil", { kind: "person" }),
    ];
    const profiles: ProfilesIndex = {
      per_high: makeProfile("per_high", 80, "critical"),
      per_low: makeProfile("per_low", 10, "low"),
      per_zero: makeProfile("per_zero", 0, "none"),
      per_high2: makeProfile("per_high2", 80, "critical"),
    };

    const asc = sortDirectoryNodes(nodes, profiles, { key: "own", direction: "asc" });
    expect(ids(asc)).toEqual([
      "per_zero",
      "per_low",
      "per_high2",
      "per_high",
      "org_a",
      "org_b",
      "per_missing",
    ]);

    const desc = sortDirectoryNodes(nodes, profiles, { key: "own", direction: "desc" });
    expect(ids(desc)).toEqual([
      "per_high2",
      "per_high",
      "per_low",
      "per_zero",
      "org_a",
      "org_b",
      "per_missing",
    ]);
  });

  it("ordena por vínculos y por jurisdicción con desempate por nombre", () => {
    const nodes = [
      makeNode("per_1", "Beta", { degree: 1 }),
      makeNode("per_2", "Alfa", { degree: 5 }),
      makeNode("per_3", "Zeta", { degree: 5 }),
      makeNode("per_4", "Cero", { degree: 0 }),
      makeNode("per_5", "Delta", { degree: 2, jurisdiction: "XX-N" }),
      makeNode("per_6", "Eco", { degree: 2, jurisdiction: "XX-C" }),
      makeNode("per_7", "Alfa", { degree: 2, jurisdiction: "XX" }),
    ];
    const profiles: ProfilesIndex = {};

    expect(ids(sortDirectoryNodes(nodes, profiles, { key: "degree", direction: "asc" }))).toEqual([
      "per_4",
      "per_1",
      "per_7",
      "per_5",
      "per_6",
      "per_2",
      "per_3",
    ]);
    expect(ids(sortDirectoryNodes(nodes, profiles, { key: "degree", direction: "desc" }))).toEqual([
      "per_2",
      "per_3",
      "per_7",
      "per_5",
      "per_6",
      "per_1",
      "per_4",
    ]);

    expect(
      ids(sortDirectoryNodes(nodes, profiles, { key: "jurisdiction", direction: "asc" })),
    ).toEqual(["per_2", "per_7", "per_1", "per_4", "per_3", "per_6", "per_5"]);
    expect(
      ids(sortDirectoryNodes(nodes, profiles, { key: "jurisdiction", direction: "desc" })),
    ).toEqual(["per_5", "per_6", "per_2", "per_7", "per_1", "per_4", "per_3"]);
  });

  it("alterna dirección en la misma cabecera y elige una dirección inicial coherente en otra", () => {
    const initial = createDefaultDirectorySort();
    expect(getNextDirectorySort(initial, "name")).toEqual({ key: "name", direction: "desc" });
    expect(getNextDirectorySort({ key: "name", direction: "desc" }, "name")).toEqual({
      key: "name",
      direction: "asc",
    });
    expect(getNextDirectorySort(initial, "own")).toEqual({ key: "own", direction: "desc" });
    expect(getNextDirectorySort(initial, "degree")).toEqual({ key: "degree", direction: "desc" });
    expect(getNextDirectorySort(initial, "jurisdiction")).toEqual({
      key: "jurisdiction",
      direction: "asc",
    });
    expect(getNextDirectorySort({ key: "own", direction: "desc" }, "name")).toEqual({
      key: "name",
      direction: "asc",
    });
  });
});

describe("filas del directorio", () => {
  it("extrae ambos ejes para personas con perfil y deja sin ejes a organizaciones o personas sin perfil", () => {
    const person = makeNode("per_ana", "Ana Pérez", { degree: 2, jurisdiction: "XX-C" });
    const profile = makeProfile("per_ana", 35, "low", 10, "low");
    const personRow = buildDirectoryRow(person, profile);
    expect(personRow).toMatchObject({
      id: "per_ana",
      kind: "person",
      label: "Ana Pérez",
      jurisdiction: "XX-C",
      degree: 2,
      own: { score: 35, band: "low" },
      exposure: { score: 10, band: "low" },
    });
    expect(personRow.node).toBe(person);

    const organization = makeNode("org_x", "Organización X", { kind: "organization" });
    const orgRow = buildDirectoryRow(organization, profile);
    expect(orgRow.own).toBeNull();
    expect(orgRow.exposure).toBeNull();

    const missingRow = buildDirectoryRow(makeNode("per_sin", "Sin Perfil"));
    expect(missingRow.own).toBeNull();
    expect(missingRow.exposure).toBeNull();
  });
});

describe("paginación del directorio", () => {
  const rows = Array.from({ length: 30 }, (_, index) => ({ id: `n_${index}` }));

  it("calcula el número de páginas incluso con total vacío", () => {
    expect(DIRECTORY_PAGE_SIZE).toBe(25);
    expect(getDirectoryPageCount(0, 25)).toBe(1);
    expect(getDirectoryPageCount(1, 25)).toBe(1);
    expect(getDirectoryPageCount(25, 25)).toBe(1);
    expect(getDirectoryPageCount(26, 25)).toBe(2);
    expect(getDirectoryPageCount(30, 10)).toBe(3);
    expect(getDirectoryPageCount(0, 10)).toBe(1);
  });

  it("recorta la primera, última y páginas fuera de rango normalizadas", () => {
    const first = paginateDirectoryRows(rows, 1, 10);
    expect(first.items.map((row) => row.id)).toEqual(rows.slice(0, 10).map((row) => row.id));
    expect(first).toMatchObject({
      page: 1,
      pageCount: 3,
      startIndex: 1,
      endIndex: 10,
      total: 30,
    });

    const last = paginateDirectoryRows(rows, 3, 10);
    expect(last.items.map((row) => row.id)).toEqual(rows.slice(20, 30).map((row) => row.id));
    expect(last).toMatchObject({ page: 3, startIndex: 21, endIndex: 30, total: 30 });

    const tooHigh = paginateDirectoryRows(rows, 99, 10);
    expect(tooHigh.page).toBe(3);
    expect(tooHigh.items).toHaveLength(10);
    expect(tooHigh.startIndex).toBe(21);
    expect(tooHigh.endIndex).toBe(30);

    expect(paginateDirectoryRows(rows, 0, 10).page).toBe(1);
    expect(paginateDirectoryRows(rows, -4, 10).page).toBe(1);
    expect(paginateDirectoryRows(rows, Number.NaN, 10).page).toBe(1);
    expect(normalizeDirectoryPage(Number.POSITIVE_INFINITY, 30, 10)).toBe(3);
  });

  it("normaliza un total vacío a página 1 sin indices", () => {
    const empty = paginateDirectoryRows([], 5, 25);
    expect(empty).toEqual({
      items: [],
      page: 1,
      pageCount: 1,
      startIndex: 0,
      endIndex: 0,
      total: 0,
    });
  });

  it("encuentra la página del nodo o null si no existe", () => {
    expect(getPageForNode(rows, "n_0", 10)).toBe(1);
    expect(getPageForNode(rows, "n_9", 10)).toBe(1);
    expect(getPageForNode(rows, "n_10", 10)).toBe(2);
    expect(getPageForNode(rows, "n_29", 10)).toBe(3);
    expect(getPageForNode(rows, "n_24", 25)).toBe(1);
    expect(getPageForNode(rows, "n_25", 25)).toBe(2);
    expect(getPageForNode(rows, "desconocido", 10)).toBeNull();
    expect(getPageForNode([], "n_0", 10)).toBeNull();
  });

  it("no muta las filas al paginar", () => {
    const snapshot = [...rows];
    paginateDirectoryRows(rows, 2, 10);
    expect(rows).toEqual(snapshot);
    expect(rows[0]).toBe(snapshot[0]);
  });
});
