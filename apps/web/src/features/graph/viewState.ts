import type { GraphEdge, GraphNode } from "@aco/schema";
import { getNodeSize } from "./palette";

/** Radio de cámara al enfocar un nodo (debe coincidir con GraphCanvas). */
export const FOCUS_NODE_RATIO = 0.42;
/** Padding de escena usado por Sigma para encuadrar el grafo. */
export const STAGE_PADDING = 44;

export const LABEL_LIMITS = {
  resting: 3,
  restingCompact: 2,
  neighbors: 5,
  neighborsCompact: 3,
} as const;

export const LABEL_FONT_SIZE = {
  resting: 11.5,
  neighbor: 11.5,
  selected: 13,
} as const;

export const LABEL_MAX_LENGTH = {
  resting: 24,
  neighbor: 22,
  selected: 24,
} as const;

export interface ViewportSize {
  width: number;
  height: number;
}

export interface GraphBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface GraphViewState {
  visibleNodeIds: ReadonlySet<string>;
  visibleEdgeIds: ReadonlySet<string>;
  selectedId: string | null;
  neighborIds: ReadonlySet<string>;
  incidentEdgeIds: ReadonlySet<string>;
  labelNodeIds: ReadonlySet<string>;
  focusMode: boolean;
  /** Escala de tamaño de nodo (algo menor en lienzos compactos). */
  nodeScale: number;
}

export interface LabelLayoutOptions {
  visibleNodes: readonly GraphNode[];
  visibleEdges: readonly GraphEdge[];
  selectedNodeId: string | null;
  focusMode: boolean;
  compactLabels: boolean;
  viewport: ViewportSize;
  bounds: GraphBounds;
  /** Ancho reservado al panel flotante derecho en escritorio (0 si no aplica). */
  reserveRightPx?: number;
  /** Grado máximo del grafo completo (para estimar el tamaño de los nodos). */
  maxDegree: number;
  /** La cámara está enfocada en el nodo seleccionado (deep link, búsqueda o foco). */
  cameraFocused?: boolean;
}

export interface LabelRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export function truncateLabel(label: string, maxLength: number = LABEL_MAX_LENGTH.resting): string {
  if (label.length <= maxLength) return label;
  return `${label.slice(0, maxLength - 1).trimEnd()}…`;
}

/** Normaliza coordenadas de grafo al cuadrado framed [0,1] que usa Sigma. */
export function normalizeNodeCoordinates(
  x: number,
  y: number,
  bounds: GraphBounds,
): { x: number; y: number } {
  const width = Math.max(bounds.maxX - bounds.minX, 1);
  const height = Math.max(bounds.maxY - bounds.minY, 1);
  const ratio = Math.max(width, height) || 1;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  return {
    x: 0.5 + (x - centerX) / ratio,
    y: 0.5 + (y - centerY) / ratio,
  };
}

/** Proyecta un nodo al viewport con la cámara inicial (ratio 1, centrada). */
export function projectNodeToViewport(
  node: Pick<GraphNode, "x" | "y">,
  bounds: GraphBounds,
  viewport: ViewportSize,
  cameraRatio = 1,
): { x: number; y: number } {
  const framed = normalizeNodeCoordinates(node.x, node.y, bounds);
  const span = Math.max(1, Math.min(viewport.width, viewport.height) - 2 * STAGE_PADDING);
  return {
    x: viewport.width / 2 + ((framed.x - 0.5) * span) / cameraRatio,
    y: viewport.height / 2 - ((framed.y - 0.5) * span) / cameraRatio,
  };
}

/**
 * Radio aproximado del nodo en pantalla (px CSS) para la cámara inicial.
 * Sigma dibuja el radio como `2 * size / sqrt(cameraRatio)` con
 * `itemSizesReference: "screen"`.
 */
export function estimateNodeRadiusPx(size: number, cameraRatio = 1): number {
  return (2 * size) / Math.sqrt(cameraRatio);
}

function estimateLabelTextWidth(label: string, fontSize: number): number {
  return Math.min(label.length * fontSize * 0.6, 280);
}

/** Caja aproximada de la etiqueta-ficha (colocada a la derecha del nodo). */
export function estimateLabelRect(
  node: Pick<GraphNode, "label" | "degree">,
  position: { x: number; y: number },
  options: { fontSize: number; maxLength: number; maxDegree: number; cameraRatio?: number },
): LabelRect {
  const text = truncateLabel(node.label, options.maxLength);
  const fontSize = options.fontSize;
  const textWidth = estimateLabelTextWidth(text, fontSize);
  const height = fontSize * 1.3 + 10;
  const radius = estimateNodeRadiusPx(
    getNodeSize(node.degree, options.maxDegree),
    options.cameraRatio ?? 1,
  );
  const left = position.x + radius + 6;
  const right = left + textWidth + 14;
  const top = position.y - height / 2;
  const bottom = position.y + height / 2;
  return { left, right, top, bottom };
}

export function rectsOverlap(a: LabelRect, b: LabelRect, padding = 0): boolean {
  return !(
    a.right + padding <= b.left ||
    b.right + padding <= a.left ||
    a.bottom + padding <= b.top ||
    b.bottom + padding <= a.top
  );
}

function rectInsideViewport(
  rect: LabelRect,
  viewport: ViewportSize,
  margin = 8,
  maxRight?: number,
): boolean {
  const rightLimit = maxRight === undefined ? viewport.width - margin : maxRight;
  return (
    rect.left >= margin &&
    rect.right <= rightLimit &&
    rect.top >= margin &&
    rect.bottom <= viewport.height - margin
  );
}

function sortCandidates(nodes: readonly GraphNode[]): GraphNode[] {
  return [...nodes].sort((a, b) => {
    if (b.degree !== a.degree) return b.degree - a.degree;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/**
 * Elige 2-3 etiquetas en reposo sin solaparse en la vista inicial: parte de
 * los nodos más conectados y descarta candidatos cuya ficha estimada choque
 * con otra ficha ya elegida o se salga del lienzo.
 */
export function pickRestingLabels(
  visibleNodes: readonly GraphNode[],
  bounds: GraphBounds,
  viewport: ViewportSize,
  compactLabels: boolean,
  maxDegree: number,
): Set<string> {
  const limit = compactLabels ? LABEL_LIMITS.restingCompact : LABEL_LIMITS.resting;
  const pickedRects: LabelRect[] = [];
  const result = new Set<string>();
  const candidates = sortCandidates(visibleNodes.filter((node) => node.degree > 0));

  for (const node of candidates) {
    if (result.size >= limit) break;
    const position = projectNodeToViewport(node, bounds, viewport);
    const rect = estimateLabelRect(node, position, {
      fontSize: LABEL_FONT_SIZE.resting,
      maxLength: LABEL_MAX_LENGTH.resting,
      maxDegree,
    });
    if (!rectInsideViewport(rect, viewport, 16)) continue;
    if (pickedRects.some((other) => rectsOverlap(rect, other, 14))) continue;
    pickedRects.push(rect);
    result.add(node.id);
  }

  return result;
}

interface Scene {
  project: (node: Pick<GraphNode, "x" | "y">) => { x: number; y: number };
}

interface SceneState {
  scene: Scene;
  pickedRects: LabelRect[];
}

function buildSelectionScenes(
  selected: GraphNode,
  visibleNodes: readonly GraphNode[],
  bounds: GraphBounds,
  viewport: ViewportSize,
  reserveRightPx: number,
  focusMode: boolean,
  cameraFocused: boolean,
): Scene[] {
  const spanPx = Math.max(1, Math.min(viewport.width, viewport.height) - 2 * STAGE_PADDING);
  const freeWidth = Math.max(120, viewport.width - reserveRightPx);
  const selectedFramed = normalizeNodeCoordinates(selected.x, selected.y, bounds);

  if (focusMode && visibleNodes.length > 0) {
    // La cámara de foco encuadra el ego-network completo (ver frameNodesCamera).
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const node of visibleNodes) {
      const framed = normalizeNodeCoordinates(node.x, node.y, bounds);
      if (framed.x < minX) minX = framed.x;
      if (framed.x > maxX) maxX = framed.x;
      if (framed.y < minY) minY = framed.y;
      if (framed.y > maxY) maxY = framed.y;
    }
    if (!Number.isFinite(minX)) return [];
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const ratio = Math.max(0.22, Math.max(spanX, spanY) * 1.5 + 0.12);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    return [
      {
        project: (node) => {
          const framed = normalizeNodeCoordinates(node.x, node.y, bounds);
          return {
            x: freeWidth / 2 + ((framed.x - centerX) * spanPx) / ratio,
            y: viewport.height / 2 - ((framed.y - centerY) * spanPx) / ratio,
          };
        },
      },
    ];
  }

  if (cameraFocused) {
    // Vista inicial tras deep link / búsqueda: el nodo seleccionado queda centrado
    // en el área libre con la cámara de enfoque (ratio FOCUS_NODE_RATIO).
    const focusScale = spanPx / FOCUS_NODE_RATIO;
    return [
      {
        project: (node) => {
          const framed = normalizeNodeCoordinates(node.x, node.y, bounds);
          return {
            x: freeWidth / 2 + (framed.x - selectedFramed.x) * focusScale,
            y: viewport.height / 2 - (framed.y - selectedFramed.y) * focusScale,
          };
        },
      },
    ];
  }

  // Selección por clic sin mover cámara: encuadre inicial (ratio 1, centrado).
  return [
    {
      project: (node) => projectNodeToViewport(node, bounds, viewport),
    },
  ];
}

/**
 * Elige las etiquetas de vecinos al seleccionar un nodo. Comprueba colisiones
 * en las proyecciones relevantes (enfoque, encuadre inicial o foco de red) y
 * evita invadir el borde reservado al panel flotante derecho.
 */
export function pickSelectionLabels(
  selected: GraphNode,
  neighbors: readonly GraphNode[],
  bounds: GraphBounds,
  viewport: ViewportSize,
  compactLabels: boolean,
  reserveRightPx: number,
  maxDegree: number,
  options: {
    focusMode: boolean;
    visibleNodes: readonly GraphNode[];
    cameraFocused: boolean;
  } = {
    focusMode: false,
    visibleNodes: [],
    cameraFocused: false,
  },
): Set<string> {
  const result = new Set<string>([selected.id]);
  const limit = compactLabels ? LABEL_LIMITS.neighborsCompact : LABEL_LIMITS.neighbors;
  if (neighbors.length === 0) return result;

  const maxRight = reserveRightPx > 0 ? viewport.width - reserveRightPx + 8 : undefined;
  const scenes = buildSelectionScenes(
    selected,
    options.visibleNodes,
    bounds,
    viewport,
    reserveRightPx,
    options.focusMode,
    options.cameraFocused,
  );
  const selectedRadius =
    estimateNodeRadiusPx(getNodeSize(selected.degree, maxDegree) * 1.32) * 0.75;
  const sceneStates: SceneState[] = scenes.map((scene) => {
    const selectedPosition = scene.project(selected);
    const selectedRect = estimateLabelRect(selected, selectedPosition, {
      fontSize: LABEL_FONT_SIZE.selected,
      maxLength: LABEL_MAX_LENGTH.selected,
      maxDegree,
    });
    // El glifo del nodo seleccionado (y su halo) también es un obstáculo para las fichas vecinas.
    const selectedObstacle: LabelRect = {
      left: selectedPosition.x - selectedRadius - 7,
      right: selectedPosition.x + selectedRadius + 7,
      top: selectedPosition.y - selectedRadius - 7,
      bottom: selectedPosition.y + selectedRadius + 7,
    };
    return { scene, pickedRects: [selectedRect, selectedObstacle] };
  });

  for (const neighbor of sortCandidates(neighbors)) {
    if (result.size > limit) break;
    let accepted = sceneStates.length > 0;
    const neighborRects: LabelRect[] = [];
    for (const state of sceneStates) {
      const rect = estimateLabelRect(neighbor, state.scene.project(neighbor), {
        fontSize: LABEL_FONT_SIZE.neighbor,
        maxLength: LABEL_MAX_LENGTH.neighbor,
        maxDegree,
      });
      if (!rectInsideViewport(rect, viewport, 20, maxRight)) {
        accepted = false;
        break;
      }
      if (state.pickedRects.some((other) => rectsOverlap(rect, other, 8))) {
        accepted = false;
        break;
      }
      neighborRects.push(rect);
    }
    if (!accepted) continue;
    sceneStates.forEach((state, index) => {
      state.pickedRects.push(neighborRects[index]);
    });
    result.add(neighbor.id);
  }

  return result;
}

export function computeViewState({
  visibleNodes,
  visibleEdges,
  selectedNodeId,
  focusMode,
  compactLabels,
  viewport,
  bounds,
  reserveRightPx = 0,
  maxDegree,
  cameraFocused = false,
}: LabelLayoutOptions): GraphViewState {
  const visibleNodeIds = new Set<string>();
  const nodeById = new Map<string, GraphNode>();
  for (const node of visibleNodes) {
    visibleNodeIds.add(node.id);
    nodeById.set(node.id, node);
  }
  const visibleEdgeIds = new Set<string>();
  for (const edge of visibleEdges) visibleEdgeIds.add(edge.id);

  const selectedId =
    selectedNodeId !== null && visibleNodeIds.has(selectedNodeId) ? selectedNodeId : null;
  const neighborIds = new Set<string>();
  const incidentEdgeIds = new Set<string>();

  if (selectedId !== null) {
    for (const edge of visibleEdges) {
      if (edge.source === selectedId) {
        neighborIds.add(edge.target);
        incidentEdgeIds.add(edge.id);
      } else if (edge.target === selectedId) {
        neighborIds.add(edge.source);
        incidentEdgeIds.add(edge.id);
      }
    }
    neighborIds.delete(selectedId);
  }

  let labelNodeIds: Set<string>;
  if (selectedId !== null) {
    const selected = nodeById.get(selectedId);
    const neighbors: GraphNode[] = [];
    for (const id of neighborIds) {
      const node = nodeById.get(id);
      if (node !== undefined) neighbors.push(node);
    }
    if (selected === undefined) {
      labelNodeIds = new Set([selectedId]);
    } else {
      labelNodeIds = pickSelectionLabels(
        selected,
        neighbors,
        bounds,
        viewport,
        compactLabels,
        reserveRightPx,
        maxDegree,
        { focusMode, visibleNodes, cameraFocused },
      );
    }
  } else {
    labelNodeIds = pickRestingLabels(visibleNodes, bounds, viewport, compactLabels, maxDegree);
  }

  return {
    visibleNodeIds,
    visibleEdgeIds,
    selectedId,
    neighborIds,
    incidentEdgeIds,
    labelNodeIds,
    focusMode,
    nodeScale: compactLabels ? 0.82 : 1,
  };
}
