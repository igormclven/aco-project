import type {
  GraphEdge,
  GraphNode,
  GraphNodeKind,
  OwnBand,
  PersonProfile,
  RelationshipFamily,
  RelationshipType,
} from "@aco/schema";
import { describe, expect, it } from "vitest";
import { formatCount, formatNumber } from "./format";
import {
  buildAdjacencyIndex,
  countIsolatedNodes,
  createDefaultFilters,
  type FilteredGraphData,
  filterGraphData,
  type GraphInput,
  getEgoNetwork,
  getOwnBand,
  hasNarrowedFamilies,
  isDefaultFilters,
  isNodeVisible,
  type ProfilesIndex,
  setOwnBandFilter,
  toggleFamily,
  toggleHideIsolated,
  toggleKind,
} from "./model";

const TYPE_BY_FAMILY: Record<RelationshipFamily, RelationshipType> = {
  family: "spouse",
  business: "director",
  political: "campaign",
  legal: "co_defendant",
};

function makeNode(
  id: string,
  kind: GraphNodeKind,
  degree: number,
  overrides: Partial<GraphNode> = {},
): GraphNode {
  return {
    id,
    kind,
    label: `Nodo ${id}`,
    x: degree * 10,
    y: degree * -5,
    degree,
    jurisdiction: "XX",
    ...overrides,
  };
}

function makeEdge(
  id: string,
  source: string,
  target: string,
  family: RelationshipFamily,
  overrides: Partial<GraphEdge> = {},
): GraphEdge {
  return {
    id,
    source,
    target,
    type: TYPE_BY_FAMILY[family],
    family,
    status: "active",
    sourceTier: "A",
    ...overrides,
  };
}

function makeProfile(personId: string, ownBand: OwnBand, excludedCount = 0): PersonProfile {
  const scores: Record<OwnBand, number> = {
    none: 0,
    low: 10,
    medium: 30,
    high: 55,
    critical: 80,
  };
  return {
    personId,
    methodologyVersion: "test-1.0.0",
    ownConduct: {
      score: scores[ownBand],
      band: ownBand,
      dominantStatus: ownBand === "none" ? "none" : "charges",
      contributions: [],
      excludedCount,
    },
    networkExposure: {
      score: 0,
      band: "none",
      contributions: [],
    },
  };
}

/**
 * Grafo de prueba:
 * A(critical)-B(none) [familia]
 * B-C [negocios, ended]
 * A-org [negocios]
 * A-C [política]
 * iso (persona aislada, low, grado 0)
 */
function makeFixture() {
  const nodes: GraphNode[] = [
    makeNode("per_a", "person", 3, { x: -10, y: 0 }),
    makeNode("per_b", "person", 2, { x: 10, y: 0 }),
    makeNode("per_c", "person", 2, { x: 0, y: 15 }),
    makeNode("org_x", "organization", 1, { x: 20, y: 15 }),
    makeNode("per_iso", "person", 0, { x: 100, y: 100 }),
  ];
  const edges: GraphEdge[] = [
    makeEdge("rel_ab", "per_a", "per_b", "family"),
    makeEdge("rel_bc", "per_b", "per_c", "business", { status: "ended" }),
    makeEdge("rel_aorg", "per_a", "org_x", "business"),
    makeEdge("rel_ac", "per_a", "per_c", "political"),
  ];
  const profiles: Record<string, PersonProfile> = {
    per_a: makeProfile("per_a", "critical", 1),
    per_b: makeProfile("per_b", "none"),
    per_c: makeProfile("per_c", "medium"),
    per_iso: makeProfile("per_iso", "low"),
  };
  const graph: GraphInput = { nodes, edges };
  return { graph, profiles };
}

function ids(items: readonly { id: string }[]): string[] {
  return items.map((item) => item.id);
}

function expectNoOrphanEdges(result: FilteredGraphData) {
  for (const edge of result.edges) {
    expect(result.nodeIds.has(edge.source)).toBe(true);
    expect(result.nodeIds.has(edge.target)).toBe(true);
    expect(result.edgeIds.has(edge.id)).toBe(true);
  }
  expect(result.edgeIds.size).toBe(result.edges.length);
  expect(result.nodeIds.size).toBe(result.nodes.length);
}

describe("filtros del explorador", () => {
  it("crea filtros por defecto inmutables y detecta si son por defecto", () => {
    const defaults = createDefaultFilters();
    expect(isDefaultFilters(defaults)).toBe(true);
    expect(defaults).toEqual({
      kinds: { person: true, organization: true },
      families: { family: true, business: true, political: true, legal: true },
      ownBand: "all",
      hideIsolated: false,
    });

    const modified = toggleKind(defaults, "organization");
    expect(modified).not.toBe(defaults);
    expect(modified.kinds).not.toBe(defaults.kinds);
    expect(defaults.kinds.organization).toBe(true);
    expect(modified.kinds.organization).toBe(false);
    expect(isDefaultFilters(modified)).toBe(false);
    expect(isDefaultFilters(createDefaultFilters())).toBe(true);
  });

  it("aplica filtros por tipo sin mutar las entradas y sin dejar aristas huérfanas", () => {
    const { graph, profiles } = makeFixture();
    const snapshotNodes = structuredClone(graph.nodes);
    const snapshotEdges = structuredClone(graph.edges);
    const snapshotProfiles = structuredClone(profiles);

    const all = filterGraphData(graph, profiles, createDefaultFilters());
    expect(ids(all.nodes)).toEqual(["per_a", "per_b", "per_c", "org_x", "per_iso"]);
    expect(ids(all.edges)).toEqual(["rel_ab", "rel_bc", "rel_aorg", "rel_ac"]);
    expect(all.nodes[0]).toBe(graph.nodes[0]);
    expectNoOrphanEdges(all);

    const noOrgs = filterGraphData(
      graph,
      profiles,
      toggleKind(createDefaultFilters(), "organization"),
    );
    expect(ids(noOrgs.nodes)).toEqual(["per_a", "per_b", "per_c", "per_iso"]);
    expect(ids(noOrgs.edges)).toEqual(["rel_ab", "rel_bc", "rel_ac"]);
    expectNoOrphanEdges(noOrgs);

    const personsOff = toggleKind(createDefaultFilters(), "person");
    const onlyOrgs = filterGraphData(graph, profiles, personsOff);
    expect(ids(onlyOrgs.nodes)).toEqual(["org_x"]);
    expect(onlyOrgs.edges).toEqual([]);
    expectNoOrphanEdges(onlyOrgs);

    const none = filterGraphData(graph, profiles, toggleKind(personsOff, "organization"));
    expect(none.nodes).toEqual([]);
    expect(none.edges).toEqual([]);
    expect(none.nodeIds.size).toBe(0);

    expect(graph.nodes).toEqual(snapshotNodes);
    expect(graph.edges).toEqual(snapshotEdges);
    expect(profiles).toEqual(snapshotProfiles);
  });

  it("aplica familias de relación, poda nodos sin vínculos visibles y elimina aristas huérfanas", () => {
    const { graph, profiles } = makeFixture();

    const noBusiness = filterGraphData(
      graph,
      profiles,
      toggleFamily(createDefaultFilters(), "business"),
    );
    expect(ids(noBusiness.edges)).toEqual(["rel_ab", "rel_ac"]);
    // org_x solo tenía vínculos de negocios y per_iso no tiene ninguno.
    expect(ids(noBusiness.nodes)).toEqual(["per_a", "per_b", "per_c"]);
    expectNoOrphanEdges(noBusiness);

    const onlyFamily = filterGraphData(graph, profiles, {
      ...createDefaultFilters(),
      families: { family: true, business: false, political: false, legal: false },
    });
    expect(ids(onlyFamily.edges)).toEqual(["rel_ab"]);
    expect(ids(onlyFamily.nodes)).toEqual(["per_a", "per_b"]);
    expectNoOrphanEdges(onlyFamily);

    const noFamilies = filterGraphData(graph, profiles, {
      ...createDefaultFilters(),
      families: { family: false, business: false, political: false, legal: false },
    });
    expect(noFamilies.nodes).toEqual([]);
    expect(noFamilies.edges).toEqual([]);

    const filters = toggleFamily(createDefaultFilters(), "legal");
    expect(hasNarrowedFamilies(filters)).toBe(true);
    expect(hasNarrowedFamilies(createDefaultFilters())).toBe(false);
  });

  it("filtra por banda de conducta propia y oculta organizaciones cuando hay banda activa", () => {
    const { graph, profiles } = makeFixture();

    const critical = filterGraphData(
      graph,
      profiles,
      setOwnBandFilter(createDefaultFilters(), "critical"),
    );
    expect(ids(critical.nodes)).toEqual(["per_a"]);
    expect(critical.edges).toEqual([]);
    expect(critical.nodeIds.has("org_x")).toBe(false);
    expect(isNodeVisible(critical, "per_a")).toBe(true);
    expect(isNodeVisible(critical, "per_b")).toBe(false);

    const low = filterGraphData(graph, profiles, setOwnBandFilter(createDefaultFilters(), "low"));
    expect(ids(low.nodes)).toEqual(["per_iso"]);
    expect(low.edges).toEqual([]);

    const none = filterGraphData(graph, profiles, setOwnBandFilter(createDefaultFilters(), "none"));
    expect(ids(none.nodes)).toEqual(["per_b"]);
    expect(none.edges).toEqual([]);
    expectNoOrphanEdges(none);

    // Aunque "Personas" esté desactivado, una banda activa nunca devuelve organizaciones.
    const bandWithPersonsOff = filterGraphData(graph, profiles, {
      ...setOwnBandFilter(createDefaultFilters(), "critical"),
      kinds: { person: false, organization: true },
    });
    expect(bandWithPersonsOff.nodes).toEqual([]);
    expect(bandWithPersonsOff.edges).toEqual([]);
  });

  it("oculta nodos aislados (grado 0) sin afectar al resto", () => {
    const { graph, profiles } = makeFixture();
    const hidden = filterGraphData(graph, profiles, toggleHideIsolated(createDefaultFilters()));
    expect(ids(hidden.nodes)).toEqual(["per_a", "per_b", "per_c", "org_x"]);
    expect(ids(hidden.edges)).toEqual(["rel_ab", "rel_bc", "rel_aorg", "rel_ac"]);
    expect(hidden.nodeIds.has("per_iso")).toBe(false);
    expect(countIsolatedNodes(graph)).toBe(1);

    const hiddenAndBand = filterGraphData(
      graph,
      profiles,
      toggleHideIsolated(setOwnBandFilter(createDefaultFilters(), "low")),
    );
    expect(hiddenAndBand.nodes).toEqual([]);
    expect(hiddenAndBand.edges).toEqual([]);
  });

  it("descarta aristas con extremos inexistentes y nunca devuelve huérfanas", () => {
    const { graph, profiles } = makeFixture();
    const withOrphan: GraphInput = {
      nodes: graph.nodes,
      edges: [...graph.edges, makeEdge("rel_orphan", "per_a", "per_missing", "family")],
    };
    const result = filterGraphData(withOrphan, profiles, createDefaultFilters());
    expect(result.edgeIds.has("rel_orphan")).toBe(false);
    expect(ids(result.edges)).toEqual(["rel_ab", "rel_bc", "rel_aorg", "rel_ac"]);
    expectNoOrphanEdges(result);
  });

  it("calcula la banda propia solo para personas con perfil", () => {
    const { graph, profiles } = makeFixture();
    const byId = new Map(graph.nodes.map((node) => [node.id, node]));
    expect(getOwnBand(byId.get("per_a") as GraphNode, profiles)).toBe("critical");
    expect(getOwnBand(byId.get("org_x") as GraphNode, profiles)).toBeNull();

    const withoutProfile: ProfilesIndex = { ...profiles };
    expect(getOwnBand(byId.get("per_b") as GraphNode, withoutProfile)).toBe("none");
    expect(getOwnBand(byId.get("per_iso") as GraphNode, {})).toBeNull();

    const missingProfile = filterGraphData(
      graph,
      {},
      setOwnBandFilter(createDefaultFilters(), "low"),
    );
    expect(missingProfile.nodes).toEqual([]);
  });
});

describe("índice de adyacencia y ego-network", () => {
  it("construye adyacencia sin mutar las aristas", () => {
    const { graph, profiles } = makeFixture();
    const filtered = filterGraphData(graph, profiles, createDefaultFilters());
    const before = structuredClone(filtered.edges);
    const adjacency = buildAdjacencyIndex(filtered.edges);

    expect([...adjacency.neighborsOf("per_a")].sort()).toEqual(["org_x", "per_b", "per_c"]);
    expect([...adjacency.neighborsOf("per_b")].sort()).toEqual(["per_a", "per_c"]);
    expect([...adjacency.neighborsOf("org_x")]).toEqual(["per_a"]);
    expect(ids(adjacency.incidentEdgesOf("per_a"))).toEqual(["rel_ab", "rel_aorg", "rel_ac"]);
    expect([...adjacency.neighborsOf("desconocido")]).toEqual([]);
    expect(adjacency.incidentEdgesOf("desconocido")).toEqual([]);
    expect(filtered.edges).toEqual(before);
  });

  it("devuelve el ego-network de 1 salto con aristas entre vecinos y sin nodos a 2 saltos", () => {
    const { graph, profiles } = makeFixture();
    const filtered = filterGraphData(graph, profiles, createDefaultFilters());
    const before = structuredClone(filtered.edges);

    const egoA = getEgoNetwork(filtered, "per_a");
    expect(ids(egoA.nodes)).toEqual(["per_a", "per_b", "per_c", "org_x"]);
    // Incluye rel_bc, arista entre dos vecinos de per_a.
    expect(ids(egoA.edges)).toEqual(["rel_ab", "rel_bc", "rel_aorg", "rel_ac"]);
    expect(egoA.nodeIds.has("per_iso")).toBe(false);
    expectNoOrphanEdges(egoA);

    const egoB = getEgoNetwork(filtered, "per_b");
    expect(ids(egoB.nodes)).toEqual(["per_a", "per_b", "per_c"]);
    expect(ids(egoB.edges)).toEqual(["rel_ab", "rel_bc", "rel_ac"]);
    expect(egoB.nodeIds.has("org_x")).toBe(false);

    const egoIso = getEgoNetwork(filtered, "per_iso");
    expect(ids(egoIso.nodes)).toEqual(["per_iso"]);
    expect(egoIso.edges).toEqual([]);

    const missing = getEgoNetwork(filtered, "no_existe");
    expect(missing.nodes).toEqual([]);
    expect(missing.edges).toEqual([]);

    expect(filtered.edges).toEqual(before);
  });

  it("el ego-network respeta los filtros activos y el nodo oculto devuelve vacío", () => {
    const { graph, profiles } = makeFixture();
    const filtered = filterGraphData(
      graph,
      profiles,
      toggleFamily(createDefaultFilters(), "business"),
    );
    const ego = getEgoNetwork(filtered, "per_a");
    expect(ids(ego.nodes)).toEqual(["per_a", "per_b", "per_c"]);
    expect(ids(ego.edges)).toEqual(["rel_ab", "rel_ac"]);

    const hiddenCenter = getEgoNetwork(filtered, "org_x");
    expect(hiddenCenter.nodes).toEqual([]);
    expect(hiddenCenter.edges).toEqual([]);
  });
});

describe("formato de cifras", () => {
  it("formatea miles con punto y pluraliza de forma determinista", () => {
    expect(formatNumber(1000)).toBe("1.000");
    expect(formatNumber(5000)).toBe("5.000");
    expect(formatNumber(1150)).toBe("1.150");
    expect(formatNumber(0)).toBe("0");
    expect(formatCount(1, "persona", "personas")).toBe("1 persona");
    expect(formatCount(21, "persona", "personas")).toBe("21 personas");
  });
});
