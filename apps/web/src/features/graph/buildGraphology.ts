import type {
  GraphArtifact,
  GraphNodeKind,
  OwnBand,
  PersonProfile,
  RelationshipFamily,
  RelationshipStatus,
  RelationshipType,
  SourceTier,
} from "@aco/schema";
import { MultiUndirectedGraph } from "graphology";
import {
  FAMILY_COLORS,
  getEdgeDashPattern,
  getNodeSize,
  getOwnBandColor,
  isDashedRelationship,
  ORGANIZATION_COLOR,
} from "./palette";

/** Código numérico de tipo de nodo que leen las capas GLSL. */
export const NODE_KIND_CODE = {
  person: 0,
  organization: 1,
} as const;

export interface GraphNodeAttributes {
  x: number;
  y: number;
  label: string;
  kind: GraphNodeKind;
  kindCode: number;
  degree: number;
  jurisdiction: string;
  color: string;
  size: number;
  shape: "circle" | "square";
  ownBand: OwnBand | null;
}

export interface GraphEdgeAttributes {
  color: string;
  family: RelationshipFamily;
  status: RelationshipStatus;
  type: RelationshipType;
  sourceTier: SourceTier;
  /** Discontinuidad derivada del estado (ended/disputed). */
  dashed: boolean;
  /** Patrón en píxeles de pantalla; 0/0 = línea continua. */
  dashSize: number;
  gapSize: number;
  caseId?: string;
}

export type ExplorerGraphology = MultiUndirectedGraph<GraphNodeAttributes, GraphEdgeAttributes>;

/**
 * Construye una única instancia de graphology con todo el dataset. Los filtros,
 * el foco y la selección se aplican después con reducers de Sigma, de modo que
 * el renderer WebGL no se recrea al interactuar.
 */
export function buildGraphologyGraph(
  graph: GraphArtifact,
  profiles: Readonly<Record<string, PersonProfile>>,
): ExplorerGraphology {
  const instance = new MultiUndirectedGraph<GraphNodeAttributes, GraphEdgeAttributes>();
  let maxDegree = 0;
  for (const node of graph.nodes) {
    if (node.degree > maxDegree) maxDegree = node.degree;
  }

  // El layout ForceAtlas2 deja el componente conectado compacto y dispersa los
  // nodos aislados por todo el rango [-500, 500]. Si se encuadra el rango
  // completo, la red principal queda diminuta. Normalizamos en el adaptador:
  // el componente conectado conserva sus posiciones y los aislados se disponen
  // en un anillo perimetral alrededor de la red, de forma determinista.
  const connected = graph.nodes.filter((node) => node.degree > 0);
  const extentOf = (nodes: readonly (typeof graph.nodes)[number][]) => {
    if (nodes.length === 0) {
      return { minX: -1, maxX: 1, minY: -1, maxY: 1 };
    }
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const node of nodes) {
      if (node.x < minX) minX = node.x;
      if (node.x > maxX) maxX = node.x;
      if (node.y < minY) minY = node.y;
      if (node.y > maxY) maxY = node.y;
    }
    return { minX, maxX, minY, maxY };
  };
  const coreExtent = extentOf(connected.length > 0 ? connected : graph.nodes);
  const fullExtent = extentOf(graph.nodes);
  const coreW = Math.max(coreExtent.maxX - coreExtent.minX, 1);
  const coreH = Math.max(coreExtent.maxY - coreExtent.minY, 1);
  const coreCenterX = (coreExtent.minX + coreExtent.maxX) / 2;
  const coreCenterY = (coreExtent.minY + coreExtent.maxY) / 2;
  const fullW = Math.max(fullExtent.maxX - fullExtent.minX, 1);
  const fullH = Math.max(fullExtent.maxY - fullExtent.minY, 1);
  const fullCenterX = (fullExtent.minX + fullExtent.maxX) / 2;
  const fullCenterY = (fullExtent.minY + fullExtent.maxY) / 2;
  const RING_FACTOR = 1.22;

  const positionOf = (x: number, y: number, isolated: boolean) => {
    if (!isolated || connected.length === 0) return { x, y };
    const nx = (x - fullCenterX) / fullW;
    const ny = (y - fullCenterY) / fullH;
    const angle = Math.atan2(ny, nx);
    return {
      x: coreCenterX + Math.cos(angle) * (coreW / 2) * RING_FACTOR,
      y: coreCenterY + Math.sin(angle) * (coreH / 2) * RING_FACTOR,
    };
  };

  for (const node of graph.nodes) {
    if (instance.hasNode(node.id)) continue;
    const ownBand = node.kind === "person" ? (profiles[node.id]?.ownConduct.band ?? "none") : null;
    const position = positionOf(node.x, node.y, node.degree === 0);
    instance.addNode(node.id, {
      x: position.x,
      y: position.y,
      label: node.label,
      kind: node.kind,
      kindCode: NODE_KIND_CODE[node.kind],
      degree: node.degree,
      jurisdiction: node.jurisdiction,
      color: node.kind === "person" ? getOwnBandColor(ownBand) : ORGANIZATION_COLOR,
      size: getNodeSize(node.degree, maxDegree),
      shape: node.kind === "person" ? "circle" : "square",
      ownBand,
    });
  }

  for (const edge of graph.edges) {
    if (instance.hasEdge(edge.id)) continue;
    if (!instance.hasNode(edge.source) || !instance.hasNode(edge.target)) continue;
    const dash = getEdgeDashPattern(edge.status);
    const attributes: GraphEdgeAttributes = {
      color: FAMILY_COLORS[edge.family],
      family: edge.family,
      status: edge.status,
      type: edge.type,
      sourceTier: edge.sourceTier,
      dashed: isDashedRelationship(edge.status),
      dashSize: dash.dashSize,
      gapSize: dash.gapSize,
    };
    if (edge.caseId !== undefined) attributes.caseId = edge.caseId;
    instance.addEdgeWithKey(edge.id, edge.source, edge.target, attributes);
  }

  return instance;
}
