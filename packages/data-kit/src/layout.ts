import {
  bestSourceTier,
  type DatasetBundle,
  type GraphArtifact,
  type GraphEdge,
  type GraphNode,
  type GraphNodeKind,
  RELATIONSHIP_FAMILY_BY_TYPE,
  type SourceTier,
} from "@aco/schema";
import Graph from "graphology";
import forceAtlas2 from "graphology-layout-forceatlas2";
import { compareStrings } from "./io";
import { createRng } from "./prng";

export const LAYOUT_ALGORITHM = "forceatlas2" as const;
export const LAYOUT_ITERATIONS = 300;
export const LAYOUT_SEED = 42;

/**
 * Radio máximo del layout normalizado. Los ejes quedan en [-500, 500].
 */
const LAYOUT_HALF_EXTENT = 500;
/** Radio del anillo determinista para nodos aislados (dentro del rango). */
const ISOLATED_RING_RADIUS = 470;

interface BaseNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  jurisdiction: string;
}

function roundCoord(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Calcula el layout ForceAtlas2 determinista del grafo completo.
 *
 * Notas de estabilidad y reproducibilidad:
 * - Las posiciones iniciales se generan con un PRNG semilla 42 sobre un espiral
 *   con jitter, en orden de `id`; ForceAtlas2 no introduce aleatoriedad propia.
 * - Los nodos y aristas se insertan ordenados por `id` para fijar el orden de
 *   iteración interno de graphology.
 * - Usamos grafo no dirigido multiarista para el layout (las relaciones
 *   conservan su dirección original en `edges[]`), con gravedad para que los
 *   componentes no escapen y Barnes-Hut para acotar el coste O(n log n).
 * - Tras las 300 iteraciones se normaliza el bounding box a [-500, 500] y se
 *   redondea a 4 decimales. Cualquier coordenada no finita (defensa) cae al
 *   valor inicial determinista.
 * - Los nodos aislados no reciben fuerza de aristas; se reubican en un anillo
 *   exterior determinista para que sean visibles y tengan siempre coordenadas
 *   finitas estables.
 */
export function computeGraphLayout(bundle: DatasetBundle): GraphArtifact {
  const nodes: BaseNode[] = [
    ...bundle.persons.map((person) => ({
      id: person.id,
      kind: "person" as const,
      label: person.fullName,
      jurisdiction: person.jurisdiction,
    })),
    ...bundle.organizations.map((organization) => ({
      id: organization.id,
      kind: "organization" as const,
      label: organization.name,
      jurisdiction: organization.jurisdiction,
    })),
  ].sort((a, b) => compareStrings(a.id, b.id));

  const relationships = [...bundle.relationships].sort((a, b) => compareStrings(a.id, b.id));
  const tierById = new Map<string, SourceTier>(
    bundle.sources.map((source) => [source.id, source.tier] as const),
  );

  const graph = new Graph({ multi: true, type: "undirected" });
  const initialPositions = new Map<string, { x: number; y: number }>();
  const rng = createRng(LAYOUT_SEED);
  const nodeCount = Math.max(1, nodes.length);

  nodes.forEach((node, index) => {
    const angle = (2 * Math.PI * index) / nodeCount + (rng.next() - 0.5) * 0.06;
    const radius = 60 + 180 * Math.sqrt((index + 1) / nodeCount) + (rng.next() - 0.5) * 12;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    initialPositions.set(node.id, { x, y });
    graph.addNode(node.id, { x, y });
  });

  for (const relationship of relationships) {
    graph.addEdgeWithKey(relationship.id, relationship.fromId, relationship.toId);
  }

  if (nodes.length > 0 && relationships.length > 0) {
    forceAtlas2.assign(graph, {
      iterations: LAYOUT_ITERATIONS,
      settings: {
        linLogMode: false,
        outboundAttractionDistribution: false,
        adjustSizes: false,
        edgeWeightInfluence: 1,
        scalingRatio: 10,
        strongGravityMode: false,
        gravity: 1,
        slowDown: 1,
        barnesHutOptimize: nodes.length > 150,
        barnesHutTheta: 0.5,
      },
    });
  }

  const rawPositions = new Map<string, { x: number; y: number }>();
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const node of nodes) {
    const attrs = graph.getNodeAttributes(node.id) as { x?: number; y?: number };
    const fallback = initialPositions.get(node.id) ?? { x: 0, y: 0 };
    const x = typeof attrs.x === "number" && Number.isFinite(attrs.x) ? attrs.x : fallback.x;
    const y = typeof attrs.y === "number" && Number.isFinite(attrs.y) ? attrs.y : fallback.y;
    rawPositions.set(node.id, { x, y });
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const maxSpan = Math.max(spanX, spanY);
  const degenerate = nodes.length > 0 && (!Number.isFinite(maxSpan) || maxSpan < 1e-9);

  const graphNodes: GraphNode[] = nodes.map((node, index) => {
    const degree = graph.degree(node.id);
    let x: number;
    let y: number;

    if (degenerate) {
      const angle = (2 * Math.PI * index) / nodeCount;
      const radius = (LAYOUT_HALF_EXTENT * 0.85 * (index + 1)) / nodeCount;
      x = Math.cos(angle) * radius;
      y = Math.sin(angle) * radius;
    } else {
      const raw = rawPositions.get(node.id) ?? { x: 0, y: 0 };
      const scale = (2 * LAYOUT_HALF_EXTENT) / maxSpan;
      x = (raw.x - centerX) * scale;
      y = (raw.y - centerY) * scale;
    }

    if (degree === 0) {
      // Anillo exterior determinista (ángulo áureo) para nodos sin aristas.
      const angle = index * 2.399963229728653;
      x = Math.cos(angle) * ISOLATED_RING_RADIUS;
      y = Math.sin(angle) * ISOLATED_RING_RADIUS;
    }

    return {
      id: node.id,
      kind: node.kind,
      label: node.label,
      x: roundCoord(x),
      y: roundCoord(y),
      degree,
      jurisdiction: node.jurisdiction,
    };
  });

  const graphEdges: GraphEdge[] = relationships.map((relationship) => {
    const tiers: SourceTier[] = [];
    for (const sourceId of relationship.sourceIds) {
      const tier = tierById.get(sourceId);
      if (tier !== undefined) tiers.push(tier);
    }
    const sourceTier = bestSourceTier(tiers) ?? "C";
    const edge: GraphEdge = {
      id: relationship.id,
      source: relationship.fromId,
      target: relationship.toId,
      type: relationship.type,
      family: RELATIONSHIP_FAMILY_BY_TYPE[relationship.type],
      status: relationship.status,
      sourceTier,
      ...(relationship.caseId === undefined ? {} : { caseId: relationship.caseId }),
    };
    return edge;
  });

  return {
    nodes: graphNodes,
    edges: graphEdges,
    layout: {
      algorithm: LAYOUT_ALGORITHM,
      iterations: LAYOUT_ITERATIONS,
      seed: LAYOUT_SEED,
    },
  };
}
