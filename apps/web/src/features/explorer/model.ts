import {
  GRAPH_NODE_KINDS,
  type GraphEdge,
  type GraphNode,
  type GraphNodeKind,
  type OwnBand,
  type PersonProfile,
  type RelationshipFamily,
} from "@aco/schema";

export const RELATIONSHIP_FAMILIES: readonly RelationshipFamily[] = [
  "family",
  "business",
  "political",
  "legal",
];

export type OwnBandFilter = OwnBand | "all";

export interface ExplorerFilters {
  kinds: Record<GraphNodeKind, boolean>;
  families: Record<RelationshipFamily, boolean>;
  ownBand: OwnBandFilter;
  /** Oculta los nodos con grado 0 en el dataset (sin ningún vínculo). */
  hideIsolated: boolean;
}

export interface FilteredGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  nodeIds: ReadonlySet<string>;
  edgeIds: ReadonlySet<string>;
}

export type ProfilesIndex = Readonly<Record<string, PersonProfile>>;

export interface GraphInput {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
}

export function createDefaultFilters(): ExplorerFilters {
  return {
    kinds: { person: true, organization: true },
    families: { family: true, business: true, political: true, legal: true },
    ownBand: "all",
    hideIsolated: false,
  };
}

export function isDefaultFilters(filters: ExplorerFilters): boolean {
  return (
    filters.ownBand === "all" &&
    !filters.hideIsolated &&
    GRAPH_NODE_KINDS.every((kind) => filters.kinds[kind]) &&
    RELATIONSHIP_FAMILIES.every((family) => filters.families[family])
  );
}

export function hasNarrowedFamilies(filters: ExplorerFilters): boolean {
  return RELATIONSHIP_FAMILIES.some((family) => !filters.families[family]);
}

export function toggleKind(filters: ExplorerFilters, kind: GraphNodeKind): ExplorerFilters {
  return {
    ...filters,
    kinds: { ...filters.kinds, [kind]: !filters.kinds[kind] },
  };
}

export function toggleFamily(
  filters: ExplorerFilters,
  family: RelationshipFamily,
): ExplorerFilters {
  return {
    ...filters,
    families: { ...filters.families, [family]: !filters.families[family] },
  };
}

export function setOwnBandFilter(
  filters: ExplorerFilters,
  ownBand: OwnBandFilter,
): ExplorerFilters {
  return { ...filters, ownBand };
}

export function toggleHideIsolated(filters: ExplorerFilters): ExplorerFilters {
  return { ...filters, hideIsolated: !filters.hideIsolated };
}

/**
 * Devuelve la banda de conducta propia de un nodo, o `null` si no aplica
 * (organizaciones o personas sin perfil en el bootstrap).
 */
export function getOwnBand(node: GraphNode, profiles: ProfilesIndex): OwnBand | null {
  if (node.kind !== "person") return null;
  return profiles[node.id]?.ownConduct.band ?? null;
}

/**
 * Calcula el subgrafo visible según los filtros. No muta `graph` ni `profiles`
 * y devuelve siempre arrays e índices nuevos.
 *
 * Reglas:
 * - Una banda de conducta propia activa oculta todas las organizaciones y
 *   deja solo personas con esa banda.
 * - Las aristas visibles exigen que ambos extremos estén visibles y que su
 *   familia esté activa (nunca quedan aristas huérfanas).
 * - `hideIsolated` oculta los nodos con grado 0 del dataset.
 * - Si se desactiva alguna familia, se podan los nodos que se quedan sin
 *   aristas visibles para evitar puntos sueltos sin contexto.
 */
export function filterGraphData(
  graph: GraphInput,
  profiles: ProfilesIndex,
  filters: ExplorerFilters,
): FilteredGraphData {
  const bandActive = filters.ownBand !== "all";
  const narrowedFamilies = hasNarrowedFamilies(filters);

  const keepsNode = (node: GraphNode): boolean => {
    if (filters.hideIsolated && node.degree === 0) return false;
    if (node.kind === "person") {
      if (!filters.kinds.person) return false;
      if (bandActive) return getOwnBand(node, profiles) === filters.ownBand;
      return true;
    }
    if (bandActive) return false;
    return filters.kinds.organization;
  };

  const candidateNodes = graph.nodes.filter(keepsNode);
  const candidateNodeIds = new Set(candidateNodes.map((node) => node.id));

  const edges = graph.edges.filter(
    (edge) =>
      filters.families[edge.family] &&
      candidateNodeIds.has(edge.source) &&
      candidateNodeIds.has(edge.target),
  );
  const edgeIds = new Set(edges.map((edge) => edge.id));

  let nodes: GraphNode[];
  if (narrowedFamilies) {
    const connected = new Set<string>();
    for (const edge of edges) {
      connected.add(edge.source);
      connected.add(edge.target);
    }
    nodes = candidateNodes.filter((node) => connected.has(node.id));
  } else {
    nodes = candidateNodes;
  }
  const nodeIds = new Set(nodes.map((node) => node.id));

  return { nodes, edges, nodeIds, edgeIds };
}

export function isNodeVisible(graph: Pick<FilteredGraphData, "nodeIds">, id: string): boolean {
  return graph.nodeIds.has(id);
}

export interface AdjacencyIndex {
  neighborsOf(id: string): ReadonlySet<string>;
  incidentEdgesOf(id: string): readonly GraphEdge[];
}

/** Índice de adyacencia (sin mutar la entrada) sobre un conjunto de aristas visible. */
export function buildAdjacencyIndex(edges: readonly GraphEdge[]): AdjacencyIndex {
  const neighbors = new Map<string, Set<string>>();
  const incident = new Map<string, GraphEdge[]>();

  const ensure = (id: string) => {
    let set = neighbors.get(id);
    if (set === undefined) {
      set = new Set<string>();
      neighbors.set(id, set);
    }
    let list = incident.get(id);
    if (list === undefined) {
      list = [];
      incident.set(id, list);
    }
    return { set, list };
  };

  for (const edge of edges) {
    const source = ensure(edge.source);
    const target = ensure(edge.target);
    source.set.add(edge.target);
    target.set.add(edge.source);
    source.list.push(edge);
    if (edge.target !== edge.source) target.list.push(edge);
  }

  const emptySet: ReadonlySet<string> = new Set<string>();
  const emptyEdges: readonly GraphEdge[] = [];
  return {
    neighborsOf: (id) => neighbors.get(id) ?? emptySet,
    incidentEdgesOf: (id) => incident.get(id) ?? emptyEdges,
  };
}

/**
 * Ego-network de 1 salto sobre el grafo ya filtrado: el nodo central, sus
 * vecinos directos y todas las aristas visibles entre esos nodos (incluidas
 * las aristas entre vecinos). Si el centro no está en el grafo, devuelve vacío.
 */
export function getEgoNetwork(graph: FilteredGraphData, centerId: string): FilteredGraphData {
  if (!graph.nodeIds.has(centerId)) {
    return {
      nodes: [],
      edges: [],
      nodeIds: new Set<string>(),
      edgeIds: new Set<string>(),
    };
  }

  const egoIds = new Set<string>([centerId]);
  for (const edge of graph.edges) {
    if (edge.source === centerId) egoIds.add(edge.target);
    else if (edge.target === centerId) egoIds.add(edge.source);
  }

  const nodes = graph.nodes.filter((node) => egoIds.has(node.id));
  const edges = graph.edges.filter((edge) => egoIds.has(edge.source) && egoIds.has(edge.target));

  return {
    nodes,
    edges,
    nodeIds: new Set(nodes.map((node) => node.id)),
    edgeIds: new Set(edges.map((edge) => edge.id)),
  };
}

/** Cantidad de nodos con grado 0 (sin ningún vínculo) en el dataset base. */
export function countIsolatedNodes(graph: Pick<GraphInput, "nodes">): number {
  let count = 0;
  for (const node of graph.nodes) {
    if (node.degree === 0) count += 1;
  }
  return count;
}
