import type { GraphArtifact, GraphEdge, GraphNode, PersonProfile } from "@aco/schema";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Camera } from "sigma";
import Sigma, { easings } from "sigma";
import { sdfCircle, sdfSquare } from "sigma/rendering";
import type {
  CameraState,
  CoordinateConversionOverride,
  Coordinates,
  Dimensions,
} from "sigma/types";
import { Button } from "../../components/ui/Button";
import { cn } from "../../lib/cn";
import {
  OWN_BAND_LABELS,
  RELATIONSHIP_FAMILY_LABELS,
  RELATIONSHIP_STATUS_LABELS,
  RELATIONSHIP_TYPE_LABELS,
} from "../../lib/labels";
import { explorerCopy } from "../explorer/copy";
import { buildGraphologyGraph, type ExplorerGraphology } from "./buildGraphology";
import { GRAPH_CANVAS_COLORS, getEdgeOpacity } from "./palette";

const MIN_CAMERA_RATIO = 0.07;
const MAX_CAMERA_RATIO = 3.5;
const CAMERA_ANIMATION_MS = 450;
const FOCUS_NODE_RATIO = 0.42;
const HUB_LABEL_COUNT = 4;
const HUB_LABEL_MIN_SPACING_RATIO = 0.42;
const NEIGHBOR_LABEL_COUNT = 5;
const NEIGHBOR_LABEL_MIN_SPACING_RATIO = 0.28;
const FORCED_NEIGHBOR_LABEL_LIMIT = 8;
const TOOLTIP_WIDTH = 248;
const TOOLTIP_HEIGHT = 74;
/** Ancho reservado por el panel flotante derecho en escritorio (22rem + margen y etiquetas). */
const DESKTOP_PANEL_RESERVED_PX = 420;
const LABEL_MAX_LENGTH = 26;

export interface GraphCanvasProps {
  graph: GraphArtifact;
  profiles: Readonly<Record<string, PersonProfile>>;
  visibleNodes: readonly GraphNode[];
  visibleEdges: readonly GraphEdge[];
  selectedNodeId: string | null;
  focusMode: boolean;
  /** Pedido explícito de cámara para enfocar un nodo (búsqueda). */
  cameraFocusRequest: { nodeId: string; nonce: number } | null;
  /** Incrementar para pedir que la cámara vuelva a encuadrar la vista. */
  recenterNonce: number;
  onSelectNode: (nodeId: string | null) => void;
  className?: string;
}

interface GraphViewState {
  visibleNodeIds: ReadonlySet<string>;
  visibleEdgeIds: ReadonlySet<string>;
  selectedId: string | null;
  neighborIds: ReadonlySet<string>;
  incidentEdgeIds: ReadonlySet<string>;
  labelNodeIds: ReadonlySet<string>;
  focusMode: boolean;
}

interface TooltipState {
  x: number;
  y: number;
  title: string;
  meta: string;
  color: string;
  shape: "circle" | "square" | "line";
}

type FailureKind = "unsupported" | "error";

interface RendererHandle {
  kill(): void;
  refresh(): unknown;
  resize(force?: boolean): unknown;
  getCamera(): Camera;
  graphToFramedGraph(coords: Coordinates): Coordinates;
  viewportToFramedGraph(coords: Coordinates, override?: CoordinateConversionOverride): Coordinates;
  getDimensions(): Dimensions;
}

interface LatestProps {
  selectedNodeId: string | null;
  focusMode: boolean;
  visibleNodes: readonly GraphNode[];
}

function pickSpreadNodes(
  candidatesInput: readonly GraphNode[],
  nodesForExtent: readonly GraphNode[],
  count: number,
  spacingRatio: number,
): Set<string> {
  const candidates = [...candidatesInput].sort((a, b) => {
    if (b.degree !== a.degree) return b.degree - a.degree;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  const picked: GraphNode[] = [];
  const result = new Set<string>();
  if (candidates.length === 0 || nodesForExtent.length === 0) return result;

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const node of nodesForExtent) {
    if (node.x < minX) minX = node.x;
    if (node.x > maxX) maxX = node.x;
    if (node.y < minY) minY = node.y;
    if (node.y > maxY) maxY = node.y;
  }
  const minDistance = Math.max(maxX - minX, maxY - minY) * spacingRatio;

  for (const candidate of candidates) {
    const tooClose = picked.some((other) => {
      const dx = other.x - candidate.x;
      const dy = other.y - candidate.y;
      return Math.hypot(dx, dy) < minDistance;
    });
    if (tooClose) continue;
    picked.push(candidate);
    result.add(candidate.id);
    if (picked.length >= count) break;
  }

  return result;
}

function computeViewState(
  visibleNodes: readonly GraphNode[],
  visibleEdges: readonly GraphEdge[],
  selectedNodeId: string | null,
  focusMode: boolean,
  compactLabels: boolean,
): GraphViewState {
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
    labelNodeIds = new Set<string>([selectedId]);
    const neighborNodes: GraphNode[] = [];
    for (const id of neighborIds) {
      const node = nodeById.get(id);
      if (node !== undefined) neighborNodes.push(node);
    }
    if (neighborNodes.length <= FORCED_NEIGHBOR_LABEL_LIMIT) {
      for (const node of neighborNodes) labelNodeIds.add(node.id);
    } else {
      const spread = pickSpreadNodes(
        neighborNodes,
        neighborNodes,
        compactLabels ? 3 : NEIGHBOR_LABEL_COUNT,
        NEIGHBOR_LABEL_MIN_SPACING_RATIO,
      );
      for (const id of spread) labelNodeIds.add(id);
    }
  } else {
    const connectedVisible = visibleNodes.filter((node) => node.degree > 0);
    labelNodeIds = pickSpreadNodes(
      connectedVisible,
      connectedVisible,
      compactLabels ? 2 : HUB_LABEL_COUNT,
      HUB_LABEL_MIN_SPACING_RATIO,
    );
  }

  return {
    visibleNodeIds,
    visibleEdgeIds,
    selectedId,
    neighborIds,
    incidentEdgeIds,
    labelNodeIds,
    focusMode,
  };
}

function truncateLabel(label: string): string {
  if (label.length <= LABEL_MAX_LENGTH) return label;
  return `${label.slice(0, LABEL_MAX_LENGTH - 1).trimEnd()}…`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clampRatio(ratio: number): number {
  return Math.min(MAX_CAMERA_RATIO, Math.max(MIN_CAMERA_RATIO, ratio));
}

function desktopPanelOffset(): number {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return 0;
  return window.matchMedia("(min-width: 1280px)").matches ? DESKTOP_PANEL_RESERVED_PX : 0;
}

/**
 * Calcula el estado de cámara para colocar un punto framed en el centro del
 * área visible del lienzo. En escritorio con panel abierto, el centro se
 * desplaza a la izquierda para no ocultar el nodo o ego-network bajo el panel.
 */
function cameraStateForTarget(
  handle: RendererHandle,
  target: Coordinates,
  ratio: number,
  reservePanel: boolean,
): Partial<CameraState> {
  const boundedRatio = clampRatio(ratio);
  const dimensions = handle.getDimensions();
  const offset = reservePanel ? desktopPanelOffset() : 0;
  if (offset <= 0 || dimensions.width <= offset) {
    return { x: target.x, y: target.y, ratio: boundedRatio };
  }
  const candidate: CameraState = { x: 0.5, y: 0.5, angle: 0, ratio: boundedRatio };
  const visibleCenterX = (dimensions.width - offset) / 2;
  const framedAtTarget = handle.viewportToFramedGraph(
    { x: visibleCenterX, y: dimensions.height / 2 },
    { cameraState: candidate },
  );
  return {
    x: 0.5 + target.x - framedAtTarget.x,
    y: 0.5 + target.y - framedAtTarget.y,
    ratio: boundedRatio,
  };
}

function moveCamera(camera: Camera, state: Partial<CameraState>, duration = CAMERA_ANIMATION_MS) {
  const nextState: Partial<CameraState> = {
    ...state,
    ...(state.ratio !== undefined ? { ratio: clampRatio(state.ratio) } : {}),
  };
  if (prefersReducedMotion() || duration <= 0) {
    camera.cancelAnimation();
    camera.setState(nextState);
    return;
  }
  void camera.animate(nextState, { duration, easing: easings.cubicInOut });
}

function focusNodeCamera(
  handle: RendererHandle,
  graphology: ExplorerGraphology,
  nodeId: string,
  reservePanel: boolean,
  ratio = FOCUS_NODE_RATIO,
) {
  if (!graphology.hasNode(nodeId)) return;
  const attrs = graphology.getNodeAttributes(nodeId);
  const framed = handle.graphToFramedGraph({ x: attrs.x, y: attrs.y });
  moveCamera(handle.getCamera(), cameraStateForTarget(handle, framed, ratio, reservePanel));
}

function frameNodesCamera(
  handle: RendererHandle,
  graphology: ExplorerGraphology,
  nodes: readonly GraphNode[],
  reservePanel: boolean,
) {
  if (nodes.length === 0) return;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const node of nodes) {
    if (!graphology.hasNode(node.id)) continue;
    const attrs = graphology.getNodeAttributes(node.id);
    const framed = handle.graphToFramedGraph({ x: attrs.x, y: attrs.y });
    if (framed.x < minX) minX = framed.x;
    if (framed.x > maxX) maxX = framed.x;
    if (framed.y < minY) minY = framed.y;
    if (framed.y > maxY) maxY = framed.y;
  }
  if (!Number.isFinite(minX)) return;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const span = Math.max(spanX, spanY);
  const ratio = clampRatio(Math.max(0.22, span * 1.5 + 0.12));
  const center = {
    x: spanX === 0 && spanY === 0 ? minX : (minX + maxX) / 2,
    y: spanX === 0 && spanY === 0 ? minY : (minY + maxY) / 2,
  };
  moveCamera(handle.getCamera(), cameraStateForTarget(handle, center, ratio, reservePanel));
}

function resetCamera(handle: RendererHandle, reservePanel: boolean) {
  moveCamera(handle.getCamera(), cameraStateForTarget(handle, { x: 0.5, y: 0.5 }, 1, reservePanel));
}

function isUnsupportedWebGLError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /webgl/i.test(error.message) && /not supported|unsupported/i.test(error.message);
}

function clampTooltipPosition(
  x: number,
  y: number,
  dimensions: Dimensions,
): { x: number; y: number } {
  const maxX = Math.max(8, dimensions.width - TOOLTIP_WIDTH - 8);
  const maxY = Math.max(8, dimensions.height - TOOLTIP_HEIGHT - 8);
  return {
    x: Math.min(Math.max(8, x + 14), maxX),
    y: Math.min(Math.max(8, y + 14), maxY),
  };
}

/**
 * Renderer WebGL (Sigma 4 + graphology) del explorador. Mantiene una única
 * instancia de Sigma y aplica filtros, foco, selección y atenuación mediante
 * reducers, sin recrear el contexto al interactuar.
 */
export function GraphCanvas({
  graph,
  profiles,
  visibleNodes,
  visibleEdges,
  selectedNodeId,
  focusMode,
  cameraFocusRequest,
  recenterNonce,
  onSelectNode,
  className,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<RendererHandle | null>(null);
  const descriptionId = useId();

  const [ready, setReady] = useState(false);
  const [compactLabels, setCompactLabels] = useState(false);
  const [failure, setFailure] = useState<FailureKind | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const graphologyGraph = useMemo(() => buildGraphologyGraph(graph, profiles), [graph, profiles]);

  const viewState = useMemo(
    () => computeViewState(visibleNodes, visibleEdges, selectedNodeId, focusMode, compactLabels),
    [visibleNodes, visibleEdges, selectedNodeId, focusMode, compactLabels],
  );

  const viewRef = useRef<GraphViewState>(viewState);
  viewRef.current = viewState;

  const callbacksRef = useRef({ onSelectNode });
  callbacksRef.current = { onSelectNode };

  const latestRef = useRef<LatestProps>({ selectedNodeId, focusMode, visibleNodes });
  latestRef.current = { selectedNodeId, focusMode, visibleNodes };

  const lastFocusRequestRef = useRef(cameraFocusRequest?.nonce ?? null);
  const lastRecenterNonceRef = useRef(recenterNonce);
  const previousFocusModeRef = useRef(focusMode);

  // Sincroniza el estado visual de los reducers y repinta sin recrear Sigma.
  useEffect(() => {
    viewRef.current = viewState;
    rendererRef.current?.refresh();
  }, [viewState]);

  // Crea (y destruye) el renderer WebGL una sola vez por grafo base.
  // biome-ignore lint/correctness/useExhaustiveDependencies: retryNonce fuerza la recreación del renderer tras un fallo
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.replaceChildren();
    setTooltip(null);

    let handle: RendererHandle | null = null;
    let resizeObserver: ResizeObserver | null = null;
    try {
      const activeRenderer = new Sigma(graphologyGraph, container, {
        primitives: {
          nodes: {
            shapes: [sdfCircle(), sdfSquare({ cornerRadius: 0.16 })],
          },
        },
        styles: {
          stage: { background: GRAPH_CANVAS_COLORS.background },
        },
        settings: {
          labelDensity: 0.6,
          labelGridCellSize: 120,
          labelRenderedSizeThreshold: 9,
          itemSizesReference: "screen",
          minCameraRatio: MIN_CAMERA_RATIO,
          maxCameraRatio: MAX_CAMERA_RATIO,
          enableEdgeEvents: true,
          enableCameraRotation: false,
          enableCameraMouseRotation: false,
          stagePadding: 44,
          autoRescale: true,
          allowInvalidContainer: true,
          hideEdgesOnMove: true,
          hideLabelsOnMove: true,
          inertiaDuration: 180,
          zoomDuration: 220,
        },
        nodeReducer: (node, _data, attrs, state) => {
          const view = viewRef.current;
          if (!view.visibleNodeIds.has(node)) {
            return { visibility: "hidden", labelVisibility: "hidden" };
          }

          const baseShape = attrs.shape;
          const hovered = state.isHovered;

          if (view.selectedId !== null) {
            if (node === view.selectedId) {
              return {
                shape: baseShape,
                color: attrs.color,
                size: attrs.size * 1.35,
                opacity: 1,
                visibility: "visible",
                labelVisibility: "visible",
                labelColor: GRAPH_CANVAS_COLORS.ink,
                labelSize: 14,
                zIndex: 30,
                backdropVisibility: "visible",
                backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
                backdropShadowColor: "transparent",
                backdropShadowBlur: 0,
                backdropPadding: 3,
                backdropCornerRadius: 3,
                backdropArea: "label",
              };
            }
            if (view.neighborIds.has(node)) {
              const showLabel = view.labelNodeIds.has(node) || hovered;
              return {
                shape: baseShape,
                color: attrs.color,
                size: hovered ? attrs.size * 1.25 : attrs.size,
                opacity: 1,
                visibility: "visible",
                labelVisibility: showLabel ? "visible" : "hidden",
                label: hovered ? attrs.label : truncateLabel(attrs.label),
                labelColor: GRAPH_CANVAS_COLORS.ink,
                labelSize: 11.5,
                zIndex: 10,
                ...(showLabel
                  ? {
                      backdropVisibility: "visible" as const,
                      backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
                      backdropShadowColor: "transparent",
                      backdropShadowBlur: 0,
                      backdropPadding: hovered ? 3 : 2,
                      backdropCornerRadius: 3,
                      backdropArea: "label" as const,
                    }
                  : {}),
              };
            }
            return {
              shape: baseShape,
              color: attrs.color,
              size: hovered ? attrs.size * 1.2 : attrs.size,
              opacity: hovered ? 0.9 : 0.2,
              visibility: "visible",
              labelVisibility: hovered ? "visible" : "hidden",
              labelColor: GRAPH_CANVAS_COLORS.inkMuted,
              labelSize: 11,
              ...(hovered
                ? {
                    backdropVisibility: "visible" as const,
                    backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
                    backdropShadowColor: "transparent",
                    backdropShadowBlur: 0,
                    backdropPadding: 3,
                    backdropCornerRadius: 3,
                    backdropArea: "label" as const,
                  }
                : {}),
            };
          }

          if (hovered) {
            return {
              shape: baseShape,
              color: attrs.color,
              opacity: 1,
              visibility: "visible",
              labelVisibility: "visible",
              label: attrs.label,
              labelColor: GRAPH_CANVAS_COLORS.ink,
              labelSize: 12.5,
              zIndex: 20,
              depth: "topNodes",
              backdropVisibility: "visible",
              backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
              backdropShadowColor: "transparent",
              backdropShadowBlur: 0,
              backdropPadding: 4,
              backdropCornerRadius: 4,
              backdropArea: "label",
            };
          }

          if (view.labelNodeIds.has(node)) {
            return {
              shape: baseShape,
              color: attrs.color,
              opacity: 1,
              visibility: "visible",
              labelVisibility: "visible",
              label: truncateLabel(attrs.label),
              labelColor: GRAPH_CANVAS_COLORS.ink,
              labelSize: 12,
              zIndex: 5,
              backdropVisibility: "visible",
              backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
              backdropShadowColor: "transparent",
              backdropShadowBlur: 0,
              backdropPadding: 2,
              backdropCornerRadius: 3,
              backdropArea: "label",
            };
          }

          return {
            shape: baseShape,
            color: attrs.color,
            opacity: 1,
            visibility: "visible",
            labelVisibility: "hidden",
          };
        },
        edgeReducer: (edge, _data, attrs, state, _graphState, edgeGraph) => {
          const view = viewRef.current;
          const source = edgeGraph.source(edge);
          const target = edgeGraph.target(edge);
          if (
            !view.visibleEdgeIds.has(edge) ||
            !view.visibleNodeIds.has(source) ||
            !view.visibleNodeIds.has(target)
          ) {
            return { visibility: "hidden" };
          }

          const hovered = state.isHovered;
          if (view.selectedId !== null) {
            if (view.incidentEdgeIds.has(edge)) {
              return {
                visibility: "visible",
                color: attrs.color,
                opacity: hovered ? 0.95 : 0.85,
                size: hovered ? 2.2 : 1.8,
                zIndex: 10,
                depth: "topEdges",
              };
            }
            if (view.focusMode) {
              return {
                visibility: "visible",
                color: attrs.color,
                opacity: hovered ? 0.8 : 0.45,
                size: hovered ? 1.8 : 1.2,
              };
            }
            return {
              visibility: "visible",
              color: attrs.color,
              opacity: hovered ? 0.35 : 0.05,
              size: 1,
            };
          }

          return {
            visibility: "visible",
            color: attrs.color,
            opacity: hovered ? 0.85 : getEdgeOpacity(attrs.status),
            size: hovered ? 2 : 1.1,
            ...(hovered ? { zIndex: 20, depth: "topEdges" as const } : {}),
          };
        },
      });

      const activeHandle: RendererHandle = {
        kill: () => activeRenderer.kill(),
        refresh: () => activeRenderer.refresh(),
        resize: (force?: boolean) => activeRenderer.resize(force),
        getCamera: () => activeRenderer.getCamera(),
        graphToFramedGraph: (coords) => activeRenderer.graphToFramedGraph(coords),
        viewportToFramedGraph: (coords, override) =>
          activeRenderer.viewportToFramedGraph(coords, override),
        getDimensions: () => activeRenderer.getDimensions(),
      };
      handle = activeHandle;

      activeRenderer.on("clickNode", ({ node }) => {
        callbacksRef.current.onSelectNode(node);
      });
      activeRenderer.on("clickStage", () => {
        callbacksRef.current.onSelectNode(null);
      });

      activeRenderer.on("enterNode", ({ node, event }) => {
        const attrs = graphologyGraph.getNodeAttributes(node);
        const position = clampTooltipPosition(event.x, event.y, activeRenderer.getDimensions());
        const degreeLabel = explorerCopy.panel.degreeValue(attrs.degree);
        setTooltip({
          ...position,
          title: attrs.label,
          meta:
            attrs.kind === "person"
              ? explorerCopy.tooltip.personMeta(
                  OWN_BAND_LABELS[attrs.ownBand ?? "none"],
                  degreeLabel,
                )
              : explorerCopy.tooltip.organizationMeta(degreeLabel),
          color: attrs.color,
          shape: attrs.shape,
        });
      });
      activeRenderer.on("leaveNode", () => {
        setTooltip(null);
      });

      activeRenderer.on("enterEdge", ({ edge, event }) => {
        if (!graphologyGraph.hasEdge(edge)) return;
        const attrs = graphologyGraph.getEdgeAttributes(edge);
        const position = clampTooltipPosition(event.x, event.y, activeRenderer.getDimensions());
        setTooltip({
          ...position,
          title: RELATIONSHIP_TYPE_LABELS[attrs.type],
          meta: explorerCopy.tooltip.edgeMeta(
            RELATIONSHIP_FAMILY_LABELS[attrs.family],
            RELATIONSHIP_STATUS_LABELS[attrs.status],
          ),
          color: attrs.color,
          shape: "line",
        });
      });
      activeRenderer.on("leaveEdge", () => {
        setTooltip(null);
      });

      activeRenderer.on("webglContextLost", () => {
        setReady(false);
        setFailure("error");
      });

      const updateCompactLabels = () => {
        setCompactLabels(activeRenderer.getDimensions().width < 520);
      };
      updateCompactLabels();

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          activeRenderer.resize();
          updateCompactLabels();
        });
        resizeObserver.observe(container);
      }

      rendererRef.current = activeHandle;
      setFailure(null);
      setReady(true);

      // Enfoque inicial (deep link ?nodo=...).
      const initialNodeId = latestRef.current.selectedNodeId;
      if (initialNodeId !== null && viewRef.current.visibleNodeIds.has(initialNodeId)) {
        focusNodeCamera(activeHandle, graphologyGraph, initialNodeId, true);
      }
    } catch (error) {
      container.replaceChildren();
      resizeObserver?.disconnect();
      setReady(false);
      setFailure(isUnsupportedWebGLError(error) ? "unsupported" : "error");
      return;
    }

    if (handle === null) return;
    const mountedHandle: RendererHandle = handle;

    return () => {
      resizeObserver?.disconnect();
      if (rendererRef.current === mountedHandle) rendererRef.current = null;
      mountedHandle.kill();
    };
  }, [graphologyGraph, retryNonce]);

  // Pedidos explícitos de cámara desde la búsqueda.
  useEffect(() => {
    if (cameraFocusRequest === null) return;
    if (cameraFocusRequest.nonce === lastFocusRequestRef.current) return;
    lastFocusRequestRef.current = cameraFocusRequest.nonce;
    const handle = rendererRef.current;
    if (handle === null) return;
    const nodeId = cameraFocusRequest.nodeId;
    if (!viewRef.current.visibleNodeIds.has(nodeId)) return;
    focusNodeCamera(handle, graphologyGraph, nodeId, true);
  }, [cameraFocusRequest, graphologyGraph]);

  // Reencuadre manual: respeta el modo foco.
  useEffect(() => {
    if (recenterNonce === lastRecenterNonceRef.current) return;
    lastRecenterNonceRef.current = recenterNonce;
    const handle = rendererRef.current;
    if (handle === null) return;
    const latest = latestRef.current;
    const reservePanel = latest.selectedNodeId !== null;
    if (latest.focusMode && latest.visibleNodes.length > 0) {
      frameNodesCamera(handle, graphologyGraph, latest.visibleNodes, reservePanel);
    } else {
      resetCamera(handle, reservePanel);
    }
  }, [recenterNonce, graphologyGraph]);

  // Al entrar o salir del foco, encuadra el ego-network o vuelve a la vista completa.
  useEffect(() => {
    const wasFocus = previousFocusModeRef.current;
    previousFocusModeRef.current = focusMode;
    const handle = rendererRef.current;
    if (handle === null) return;
    const reservePanel = latestRef.current.selectedNodeId !== null;
    if (focusMode) {
      if (visibleNodes.length > 0) {
        frameNodesCamera(handle, graphologyGraph, visibleNodes, reservePanel);
      }
    } else if (wasFocus) {
      resetCamera(handle, reservePanel);
    }
  }, [focusMode, visibleNodes, graphologyGraph]);

  const failureCopy =
    failure === "unsupported"
      ? explorerCopy.graph.failureUnsupported
      : explorerCopy.graph.failureError;

  return (
    <section
      aria-label={explorerCopy.graph.regionLabel}
      aria-describedby={descriptionId}
      className={cn("relative h-full w-full overflow-hidden bg-paper-raised", className)}
    >
      <p id={descriptionId} className="sr-only">
        {explorerCopy.graph.regionDescription}
      </p>
      <div
        ref={containerRef}
        aria-hidden="true"
        className={cn("absolute inset-0", (failure !== null || !ready) && "invisible")}
      />
      {!ready && failure === null ? (
        <div
          className="absolute inset-0 flex items-center justify-center bg-paper-raised/85"
          aria-live="polite"
        >
          <p className="text-sm text-ink-muted">{explorerCopy.graph.loading}</p>
        </div>
      ) : null}
      {failure !== null ? (
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center p-4 sm:p-6",
            selectedNodeId !== null && "xl:pr-[23rem]",
          )}
        >
          <div className="max-w-md rounded-panel border border-dashed border-rule-strong bg-paper-raised px-5 py-6 text-center">
            <span
              aria-hidden="true"
              className="mx-auto flex size-11 items-center justify-center rounded-full border border-rule bg-paper text-highlight"
            >
              <AlertTriangle className="size-5" strokeWidth={1.75} />
            </span>
            <h2 className="mt-3 font-display text-xl font-medium text-ink">{failureCopy.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{failureCopy.description}</p>
            {failure === "error" ? (
              <Button
                type="button"
                variant="secondary"
                className="mt-4"
                onClick={() => {
                  setFailure(null);
                  setReady(false);
                  setRetryNonce((value) => value + 1);
                }}
              >
                <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {explorerCopy.graph.retry}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {tooltip !== null && failure === null ? (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 max-w-64 rounded-md border border-rule bg-paper-raised px-3 py-2 shadow-panel"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="flex items-center gap-2">
            {tooltip.shape === "line" ? (
              <span
                aria-hidden="true"
                className="h-0.5 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: tooltip.color }}
              />
            ) : (
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 shrink-0",
                  tooltip.shape === "circle" ? "rounded-full" : "rounded-[2px]",
                )}
                style={{ backgroundColor: tooltip.color }}
              />
            )}
            <p className="text-sm font-medium leading-snug text-ink">{tooltip.title}</p>
          </div>
          <p className="mt-1 text-xs leading-snug text-ink-muted">{tooltip.meta}</p>
        </div>
      ) : null}
    </section>
  );
}
