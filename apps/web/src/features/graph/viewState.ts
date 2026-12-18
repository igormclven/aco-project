import type { GraphEdge, GraphNode } from "@aco/schema";
import { getNodeSize } from "./palette";

/** Radio de cámara al enfocar un nodo (debe coincidir con GraphCanvas). */
export const FOCUS_NODE_RATIO = 0.42;
/** Padding de escena usado por Sigma para encuadrar el grafo. */
export const STAGE_PADDING = 44;
/** Escala de nodos en la vista general sin selección (evita la masa de círculos). */
export const OVERVIEW_NODE_SCALE = 0.72;
/** Escala compacta en lienzos estrechos (móvil). */
export const COMPACT_NODE_SCALE = 0.82;

export const LABEL_LIMITS = {
  resting: 3,
  restingCompact: 2,
  neighbors: 5,
  neighborsCompact: 3,
} as const;

export const LABEL_FONT_SIZE = {
  resting: 11.5,
  restingCompact: 11,
  neighbor: 11.5,
  neighborCompact: 11,
  selected: 13,
} as const;

export const LABEL_MAX_LENGTH = {
  resting: 24,
  restingCompact: 18,
  neighbor: 22,
  neighborCompact: 20,
  selected: 24,
} as const;

/** Margen de las etiquetas Sigma (coincide con primitives.nodes.label.margin). */
export const LABEL_MARGIN = 14;
/** Margen seguro respecto al borde del canvas (el marco editorial está a 16 px). */
export const FRAME_SAFE_MARGIN = 24;
/** Separación mínima entre fichas de etiqueta. */
export const LABEL_COLLISION_PADDING = 10;
/** Separación mínima entre una ficha y cualquier círculo de nodo ajeno. */
export const NODE_COLLISION_PADDING = 4;
/** Factor conservador de ancho de texto (Inter) para las cajas de colisión Sigma. */
const LABEL_CHAR_WIDTH_FACTOR = 0.62;
/** Factor de ancho para la ficha DOM del nodo seleccionado. */
const DOM_LABEL_CHAR_WIDTH_FACTOR = 0.58;
const DOM_LABEL_PADDING_X = 8;
const DOM_LABEL_PADDING_Y = 4;
const DOM_LABEL_BORDER = 1;
/** Distancias (px) desde el borde del nodo seleccionado hasta su ficha DOM. */
export const SELECTED_LABEL_GAPS = [
  14, 26, 38, 50, 62, 74, 86, 98, 110, 122, 134, 146, 158, 170, 182, 194, 206, 218,
] as const;

export type LabelPlacement = "right" | "left" | "above" | "below";

export const LABEL_PLACEMENT_ORDER: readonly LabelPlacement[] = ["right", "left", "above", "below"];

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

export interface LabelRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SelectedLabelLayout {
  side: LabelPlacement;
  gap: number;
}

export interface LabelLayout {
  ids: Set<string>;
  placements: Map<string, LabelPlacement>;
  /** Solo en selección: lado y distancia de la ficha DOM del nodo seleccionado. */
  selectedLabel?: SelectedLabelLayout;
  /** Caja estimada de la ficha DOM del seleccionado (para tests y depuración). */
  selectedLabelRect?: LabelRect;
}

export interface GraphViewState {
  visibleNodeIds: ReadonlySet<string>;
  visibleEdgeIds: ReadonlySet<string>;
  selectedId: string | null;
  neighborIds: ReadonlySet<string>;
  incidentEdgeIds: ReadonlySet<string>;
  labelNodeIds: ReadonlySet<string>;
  labelPlacements: ReadonlyMap<string, LabelPlacement>;
  selectedLabel: SelectedLabelLayout | null;
  focusMode: boolean;
  compactLabels: boolean;
  /** Escala de tamaño de nodo aplicada en el reducer (incluye overview/compacto). */
  nodeScale: number;
}

export type NodePositionMap = ReadonlyMap<string, { x: number; y: number }>;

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
  /** Posiciones reales de graphology (incluye aislados recolocados en el anillo). */
  positions?: NodePositionMap;
}

interface NodeObstacle {
  id: string;
  x: number;
  y: number;
  radius: number;
}

interface LabelRectOptions {
  fontSize: number;
  maxLength: number;
  maxDegree: number;
  placement?: LabelPlacement;
  padding?: number;
  nodeScale?: number;
  cameraRatio?: number;
  /** Multiplicador del tamaño del propio nodo (p. ej. 1.32 si está seleccionado). */
  sizeFactor?: number;
}

type PositionedNode = Pick<GraphNode, "id" | "x" | "y">;

function sortCandidates(nodes: readonly GraphNode[]): GraphNode[] {
  return [...nodes].sort((a, b) => {
    if (b.degree !== a.degree) return b.degree - a.degree;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Escala base de los nodos según el ancho del lienzo y si hay selección activa. */
export function getNodeScale(compactLabels: boolean, hasSelection: boolean): number {
  const compact = compactLabels ? COMPACT_NODE_SCALE : 1;
  return compact * (hasSelection ? 1 : OVERVIEW_NODE_SCALE);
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

/**
 * Píxeles CSS por unidad framed con la cámara de Sigma: replica
 * `matrixFromCamera` + `getCorrectionRatio` (el factor de corrección depende
 * del aspecto del grafo y del viewport, p. ej. ~1.046 en el explorador).
 */
export function getFramedGraphScale(
  bounds: GraphBounds,
  viewport: ViewportSize,
  cameraRatio = 1,
): number {
  const span = Math.max(1, Math.min(viewport.width, viewport.height) - 2 * STAGE_PADDING);
  const viewportRatio = viewport.height / viewport.width;
  const graphWidth = Math.max(bounds.maxX - bounds.minX, 1e-6);
  const graphHeight = Math.max(bounds.maxY - bounds.minY, 1e-6);
  const graphRatio = graphHeight / graphWidth;
  let correction = 1;
  if (!((viewportRatio < 1 && graphRatio > 1) || (viewportRatio > 1 && graphRatio < 1))) {
    correction = Math.min(
      Math.max(graphRatio, 1 / graphRatio),
      Math.max(1 / viewportRatio, viewportRatio),
    );
  }
  return (span * correction) / Math.max(0.01, cameraRatio);
}

/** Proyecta un nodo al viewport con la cámara inicial (ratio 1, centrada). */
export function projectNodeToViewport(
  node: Pick<GraphNode, "x" | "y">,
  bounds: GraphBounds,
  viewport: ViewportSize,
  cameraRatio = 1,
): { x: number; y: number } {
  const framed = normalizeNodeCoordinates(node.x, node.y, bounds);
  const scale = getFramedGraphScale(bounds, viewport, cameraRatio);
  return {
    x: viewport.width / 2 + (framed.x - 0.5) * scale,
    y: viewport.height / 2 - (framed.y - 0.5) * scale,
  };
}

/**
 * Radio aproximado del nodo en pantalla (px CSS). Con
 * `itemSizesReference: "screen"` Sigma dibuja `displaySize / sqrt(cameraRatio)`.
 */
export function estimateNodeRadiusPx(
  degree: number,
  maxDegree: number,
  options: { nodeScale?: number; cameraRatio?: number; sizeFactor?: number } = {},
): number {
  const displaySize =
    getNodeSize(degree, maxDegree) * (options.nodeScale ?? 1) * (options.sizeFactor ?? 1);
  return displaySize / Math.sqrt(Math.max(0.01, options.cameraRatio ?? 1));
}

function estimateLabelTextWidth(label: string, fontSize: number): number {
  return Math.min(label.length * fontSize * LABEL_CHAR_WIDTH_FACTOR, 300);
}

/**
 * Caja estimada (conservadora) de la etiqueta-ficha Sigma para una posición
 * del nodo y un lado de colocación (`right`/`left`/`above`/`below`).
 * Reproduce la geometría de Sigma: el texto empieza a `radio + margen` y el
 * fondo añade `padding` alrededor de la línea de texto.
 */
export function estimateLabelRect(
  node: Pick<GraphNode, "label" | "degree">,
  position: { x: number; y: number },
  options: LabelRectOptions,
): LabelRect {
  const placement = options.placement ?? "right";
  const fontSize = options.fontSize;
  const text = truncateLabel(node.label, options.maxLength);
  const textWidth = estimateLabelTextWidth(text, fontSize);
  const padding = options.padding ?? 3;
  const nodeRadius = estimateNodeRadiusPx(node.degree, options.maxDegree, {
    nodeScale: options.nodeScale,
    cameraRatio: options.cameraRatio,
    sizeFactor: options.sizeFactor,
  });
  const start = nodeRadius + LABEL_MARGIN;
  const halfWidth = textWidth / 2 + padding;
  const halfHeight = (fontSize * 1.25) / 2 + padding;
  const glyphHalf = fontSize * 0.42;

  let centerX = position.x;
  let centerY = position.y;
  switch (placement) {
    case "right":
      centerX = position.x + start + halfWidth;
      break;
    case "left":
      centerX = position.x - start - halfWidth;
      break;
    case "above":
      centerY = position.y - start - glyphHalf;
      break;
    case "below":
      centerY = position.y + start + glyphHalf;
      break;
  }

  // Margen extra para borde, redondeo y sombra.
  const safety = 2;
  return {
    left: centerX - halfWidth - safety,
    right: centerX + halfWidth + safety,
    top: centerY - halfHeight - safety,
    bottom: centerY + halfHeight + safety,
  };
}

/** Tamaño estimado (conservador) de la ficha DOM del nodo seleccionado. */
export function estimateSelectedLabelSize(
  label: string,
  options: { fontSize: number; maxLength: number },
): { width: number; height: number } {
  const text = truncateLabel(label, options.maxLength);
  const textWidth = text.length * options.fontSize * DOM_LABEL_CHAR_WIDTH_FACTOR;
  return {
    width: textWidth + 2 * DOM_LABEL_PADDING_X + 2 * DOM_LABEL_BORDER + 2,
    height: options.fontSize * 1.25 + 2 * DOM_LABEL_PADDING_Y + 2 * DOM_LABEL_BORDER + 2,
  };
}

/**
 * Caja de la ficha DOM del seleccionado: `gap` es la distancia desde el borde
 * del nodo (incluido su halo visual) hasta la caja.
 */
export function estimateSelectedLabelRect(
  node: Pick<GraphNode, "label" | "degree">,
  position: { x: number; y: number },
  options: {
    fontSize: number;
    maxLength: number;
    maxDegree: number;
    nodeScale: number;
    cameraRatio: number;
    sizeFactor: number;
    side: LabelPlacement;
    gap: number;
  },
): LabelRect {
  const { width, height } = estimateSelectedLabelSize(node.label, options);
  const nodeRadius = estimateNodeRadiusPx(node.degree, options.maxDegree, {
    nodeScale: options.nodeScale,
    cameraRatio: options.cameraRatio,
    sizeFactor: options.sizeFactor,
  });
  let left = position.x - width / 2;
  let top = position.y - height / 2;
  switch (options.side) {
    case "right":
      left = position.x + nodeRadius + options.gap;
      top = position.y - height / 2;
      break;
    case "left":
      left = position.x - nodeRadius - options.gap - width;
      top = position.y - height / 2;
      break;
    case "above":
      left = position.x - width / 2;
      top = position.y - nodeRadius - options.gap - height;
      break;
    case "below":
      left = position.x - width / 2;
      top = position.y + nodeRadius + options.gap;
      break;
  }
  return { left, top, right: left + width, bottom: top + height };
}

/** Límite derecho seguro para etiquetas cuando el panel flotante está abierto. */
export function getPanelSafeRight(viewport: ViewportSize, reserveRightPx: number): number {
  const frameRight = viewport.width - FRAME_SAFE_MARGIN;
  if (reserveRightPx <= 0) return frameRight;
  // La cámara reserva 420 px, pero el panel (22rem + margen) ocupa ~364 px.
  const panelLeft = viewport.width - reserveRightPx + 56;
  return Math.min(frameRight, panelLeft - 8);
}

export function rectsOverlap(a: LabelRect, b: LabelRect, padding = 0): boolean {
  return !(
    a.right + padding <= b.left ||
    b.right + padding <= a.left ||
    a.bottom + padding <= b.top ||
    b.bottom + padding <= a.top
  );
}

function circleHitsRect(obstacle: NodeObstacle, rect: LabelRect, padding = 0): boolean {
  const radius = obstacle.radius + padding;
  if (
    obstacle.x + radius <= rect.left ||
    obstacle.x - radius >= rect.right ||
    obstacle.y + radius <= rect.top ||
    obstacle.y - radius >= rect.bottom
  ) {
    return false;
  }
  const nearestX = Math.max(rect.left, Math.min(obstacle.x, rect.right));
  const nearestY = Math.max(rect.top, Math.min(obstacle.y, rect.bottom));
  const dx = obstacle.x - nearestX;
  const dy = obstacle.y - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

function rectInsideFrame(rect: LabelRect, viewport: ViewportSize, maxRight?: number): boolean {
  const rightLimit = Math.min(viewport.width - FRAME_SAFE_MARGIN, maxRight ?? Infinity);
  return (
    rect.left >= FRAME_SAFE_MARGIN &&
    rect.top >= FRAME_SAFE_MARGIN &&
    rect.right <= rightLimit &&
    rect.bottom <= viewport.height - FRAME_SAFE_MARGIN
  );
}

/** Zonas de los rótulos de esquina del lienzo (solo visibles desde `sm`). */
function captionObstacles(viewport: ViewportSize): LabelRect[] {
  if (viewport.width < 640) return [];
  return [
    { left: 16, top: 16, right: 200, bottom: 42 },
    {
      left: viewport.width - 100,
      top: viewport.height - 44,
      right: viewport.width - 16,
      bottom: viewport.height - 16,
    },
  ];
}

function rectHitsCaption(rect: LabelRect, viewport: ViewportSize): boolean {
  return captionObstacles(viewport).some((caption) => rectsOverlap(rect, caption, 2));
}

function buildNodeObstacles(
  nodes: readonly GraphNode[],
  project: (node: PositionedNode) => { x: number; y: number },
  options: {
    maxDegree: number;
    nodeScale: number;
    cameraRatio: number;
    selectedId: string | null;
  },
): NodeObstacle[] {
  const obstacles: NodeObstacle[] = [];
  for (const node of nodes) {
    const position = project(node);
    const isSelected = node.id === options.selectedId;
    const radius = estimateNodeRadiusPx(node.degree, options.maxDegree, {
      nodeScale: options.nodeScale,
      cameraRatio: options.cameraRatio,
      sizeFactor: isSelected ? 1.32 : 1,
    });
    // Las organizaciones son cuadrados: su círculo envolvente es algo mayor.
    const collisionRadius = node.kind === "organization" ? radius * 1.15 : radius;
    obstacles.push({ id: node.id, x: position.x, y: position.y, radius: collisionRadius });
  }
  return obstacles;
}

function coordinatesResolver(positions: NodePositionMap | undefined) {
  return (node: PositionedNode): { x: number; y: number } => {
    const mapped = positions?.get(node.id);
    return mapped ?? { x: node.x, y: node.y };
  };
}

/**
 * Elige las etiquetas en reposo: parte de los nodos más conectados y solo
 * acepta una ficha si cabe dentro del marco (sin invadir rótulos de esquina),
 * no choca con otra ficha y no pisa ningún círculo de nodo. Si no caben 3,
 * devuelve las que quepan (2 o menos).
 */
export function pickRestingLabels(
  visibleNodes: readonly GraphNode[],
  bounds: GraphBounds,
  viewport: ViewportSize,
  compactLabels: boolean,
  maxDegree: number,
  positions?: NodePositionMap,
): LabelLayout {
  const limit = compactLabels ? LABEL_LIMITS.restingCompact : LABEL_LIMITS.resting;
  const fontSize = compactLabels ? LABEL_FONT_SIZE.restingCompact : LABEL_FONT_SIZE.resting;
  const maxLength = compactLabels ? LABEL_MAX_LENGTH.restingCompact : LABEL_MAX_LENGTH.resting;
  const layout: LabelLayout = { ids: new Set(), placements: new Map() };
  const nodeScale = getNodeScale(compactLabels, false);
  const coords = coordinatesResolver(positions);
  const project = (node: PositionedNode) =>
    projectNodeToViewport(coords(node), bounds, viewport, 1);
  const obstacles = buildNodeObstacles(visibleNodes, project, {
    maxDegree,
    nodeScale,
    cameraRatio: 1,
    selectedId: null,
  });
  const pickedRects: LabelRect[] = [];
  const candidates = sortCandidates(visibleNodes.filter((node) => node.degree > 0));

  for (const node of candidates) {
    if (layout.ids.size >= limit) break;
    const position = project(node);
    for (const placement of LABEL_PLACEMENT_ORDER) {
      const rect = estimateLabelRect(node, position, {
        fontSize,
        maxLength,
        maxDegree,
        nodeScale,
        cameraRatio: 1,
        placement,
        padding: 3,
      });
      if (!rectInsideFrame(rect, viewport)) continue;
      if (rectHitsCaption(rect, viewport)) continue;
      if (pickedRects.some((other) => rectsOverlap(rect, other, LABEL_COLLISION_PADDING))) {
        continue;
      }
      if (
        obstacles.some(
          (obstacle) =>
            obstacle.id !== node.id && circleHitsRect(obstacle, rect, NODE_COLLISION_PADDING),
        )
      ) {
        continue;
      }
      pickedRects.push(rect);
      layout.ids.add(node.id);
      layout.placements.set(node.id, placement);
      break;
    }
  }

  return layout;
}

interface Scene {
  project: (node: PositionedNode) => { x: number; y: number };
  cameraRatio: number;
}

function buildSelectionScene(
  selected: GraphNode,
  visibleNodes: readonly GraphNode[],
  bounds: GraphBounds,
  viewport: ViewportSize,
  reserveRightPx: number,
  focusMode: boolean,
  cameraFocused: boolean,
  coords: (node: PositionedNode) => { x: number; y: number },
): Scene {
  const freeWidth = Math.max(120, viewport.width - reserveRightPx);
  const selectedFramed = normalizeNodeCoordinates(coords(selected).x, coords(selected).y, bounds);

  if (focusMode && visibleNodes.length > 0) {
    // La cámara de foco encuadra el ego-network completo (ver frameNodesCamera).
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const node of visibleNodes) {
      const point = coords(node);
      const framed = normalizeNodeCoordinates(point.x, point.y, bounds);
      if (framed.x < minX) minX = framed.x;
      if (framed.x > maxX) maxX = framed.x;
      if (framed.y < minY) minY = framed.y;
      if (framed.y > maxY) maxY = framed.y;
    }
    if (Number.isFinite(minX)) {
      const spanX = maxX - minX;
      const spanY = maxY - minY;
      const ratio = Math.max(0.22, Math.max(spanX, spanY) * 1.5 + 0.12);
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;
      const scale = getFramedGraphScale(bounds, viewport, ratio);
      return {
        cameraRatio: ratio,
        project: (node) => {
          const point = coords(node);
          const framed = normalizeNodeCoordinates(point.x, point.y, bounds);
          return {
            x: freeWidth / 2 + (framed.x - centerX) * scale,
            y: viewport.height / 2 - (framed.y - centerY) * scale,
          };
        },
      };
    }
  }

  if (cameraFocused) {
    // Vista inicial tras deep link / búsqueda: nodo centrado en el área libre.
    const focusScale = getFramedGraphScale(bounds, viewport, FOCUS_NODE_RATIO);
    return {
      cameraRatio: FOCUS_NODE_RATIO,
      project: (node) => {
        const point = coords(node);
        const framed = normalizeNodeCoordinates(point.x, point.y, bounds);
        return {
          x: freeWidth / 2 + (framed.x - selectedFramed.x) * focusScale,
          y: viewport.height / 2 - (framed.y - selectedFramed.y) * focusScale,
        };
      },
    };
  }

  // Selección por clic sin mover cámara: encuadre inicial (ratio 1, centrado).
  return {
    cameraRatio: 1,
    project: (node) => projectNodeToViewport(coords(node), bounds, viewport, 1),
  };
}

function countNodeCollisions(
  rect: LabelRect,
  obstacles: readonly NodeObstacle[],
  excludedId: string | null,
): number {
  let count = 0;
  for (const obstacle of obstacles) {
    if (obstacle.id === excludedId) continue;
    if (circleHitsRect(obstacle, rect, NODE_COLLISION_PADDING)) count += 1;
  }
  return count;
}

/**
 * Elige las etiquetas de selección/foco. La ficha del nodo seleccionado se
 * dibuja en overlay DOM: busca lado y distancia sin colisiones con los nodos
 * vecinos, el marco y el panel (si no hay hueco cerca, se aleja lo justo con
 * una línea guía). Después coloca las etiquetas Sigma de los vecinos con
 * margen respecto al seleccionado, al resto de nodos nítidos y a las fichas.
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
    positions?: NodePositionMap;
  } = {
    focusMode: false,
    visibleNodes: [],
    cameraFocused: false,
  },
): LabelLayout {
  const layout: LabelLayout = { ids: new Set(), placements: new Map() };
  const limit = compactLabels ? LABEL_LIMITS.neighborsCompact : LABEL_LIMITS.neighbors;
  const neighborFontSize = compactLabels
    ? LABEL_FONT_SIZE.neighborCompact
    : LABEL_FONT_SIZE.neighbor;
  const neighborMaxLength = compactLabels
    ? LABEL_MAX_LENGTH.neighborCompact
    : LABEL_MAX_LENGTH.neighbor;
  const coords = coordinatesResolver(options.positions);
  const scene = buildSelectionScene(
    selected,
    options.visibleNodes,
    bounds,
    viewport,
    reserveRightPx,
    options.focusMode,
    options.cameraFocused,
    coords,
  );
  const nodeScale = getNodeScale(compactLabels, true);
  const obstacleNodes = [selected, ...neighbors];
  const obstacles = buildNodeObstacles(obstacleNodes, scene.project, {
    maxDegree,
    nodeScale,
    cameraRatio: scene.cameraRatio,
    selectedId: selected.id,
  });
  const maxRight = getPanelSafeRight(viewport, reserveRightPx);
  const pickedRects: LabelRect[] = [];

  // 1) Ficha DOM del seleccionado: menor distancia libre; si no hay hueco
  //    totalmente libre, la de menos colisiones.
  const selectedPosition = scene.project(selected);
  let bestSelected: {
    side: LabelPlacement;
    gap: number;
    rect: LabelRect;
    score: number;
  } | null = null;
  for (let sideIndex = 0; sideIndex < LABEL_PLACEMENT_ORDER.length; sideIndex += 1) {
    const side = LABEL_PLACEMENT_ORDER[sideIndex];
    for (const gap of SELECTED_LABEL_GAPS) {
      const rect = estimateSelectedLabelRect(selected, selectedPosition, {
        fontSize: LABEL_FONT_SIZE.selected,
        maxLength: LABEL_MAX_LENGTH.selected,
        maxDegree,
        nodeScale,
        cameraRatio: scene.cameraRatio,
        sizeFactor: 1.32,
        side,
        gap,
      });
      if (!rectInsideFrame(rect, viewport, maxRight)) continue;
      if (rectHitsCaption(rect, viewport)) continue;
      const collisions = countNodeCollisions(rect, obstacles, selected.id);
      const score = collisions * 10000 + gap * 10 + sideIndex;
      if (bestSelected === null || score < bestSelected.score) {
        bestSelected = { side, gap, rect, score };
      }
    }
  }
  if (bestSelected === null) {
    const fallbackGap = SELECTED_LABEL_GAPS[0];
    const rect = estimateSelectedLabelRect(selected, selectedPosition, {
      fontSize: LABEL_FONT_SIZE.selected,
      maxLength: LABEL_MAX_LENGTH.selected,
      maxDegree,
      nodeScale,
      cameraRatio: scene.cameraRatio,
      sizeFactor: 1.32,
      side: "right",
      gap: fallbackGap,
    });
    bestSelected = { side: "right", gap: fallbackGap, rect, score: 0 };
  }
  layout.ids.add(selected.id);
  layout.placements.set(selected.id, bestSelected.side);
  layout.selectedLabel = { side: bestSelected.side, gap: bestSelected.gap };
  layout.selectedLabelRect = bestSelected.rect;
  pickedRects.push(bestSelected.rect);

  // 2) Etiquetas Sigma de vecinos: solo se aceptan si caben sin colisiones.
  for (const neighbor of sortCandidates(neighbors)) {
    if (layout.ids.size - 1 >= limit) break;
    const position = scene.project(neighbor);
    for (const placement of LABEL_PLACEMENT_ORDER) {
      const rect = estimateLabelRect(neighbor, position, {
        fontSize: neighborFontSize,
        maxLength: neighborMaxLength,
        maxDegree,
        nodeScale,
        cameraRatio: scene.cameraRatio,
        placement,
        padding: 3,
      });
      if (!rectInsideFrame(rect, viewport, maxRight)) continue;
      if (rectHitsCaption(rect, viewport)) continue;
      if (pickedRects.some((other) => rectsOverlap(rect, other, LABEL_COLLISION_PADDING))) {
        continue;
      }
      if (
        obstacles.some(
          (obstacle) =>
            obstacle.id !== neighbor.id && circleHitsRect(obstacle, rect, NODE_COLLISION_PADDING),
        )
      ) {
        continue;
      }
      pickedRects.push(rect);
      layout.ids.add(neighbor.id);
      layout.placements.set(neighbor.id, placement);
      break;
    }
  }

  return layout;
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
  positions,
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

  let layout: LabelLayout;
  if (selectedId !== null) {
    const selected = nodeById.get(selectedId);
    const neighbors: GraphNode[] = [];
    for (const id of neighborIds) {
      const node = nodeById.get(id);
      if (node !== undefined) neighbors.push(node);
    }
    if (selected === undefined) {
      layout = {
        ids: new Set([selectedId]),
        placements: new Map([[selectedId, "right"]]),
        selectedLabel: { side: "right", gap: SELECTED_LABEL_GAPS[0] },
      };
    } else {
      layout = pickSelectionLabels(
        selected,
        neighbors,
        bounds,
        viewport,
        compactLabels,
        reserveRightPx,
        maxDegree,
        { focusMode, visibleNodes, cameraFocused, positions },
      );
    }
  } else {
    layout = pickRestingLabels(visibleNodes, bounds, viewport, compactLabels, maxDegree, positions);
  }

  return {
    visibleNodeIds,
    visibleEdgeIds,
    selectedId,
    neighborIds,
    incidentEdgeIds,
    labelNodeIds: layout.ids,
    labelPlacements: layout.placements,
    selectedLabel: selectedId !== null ? (layout.selectedLabel ?? null) : null,
    focusMode,
    compactLabels,
    nodeScale: getNodeScale(compactLabels, selectedId !== null),
  };
}
