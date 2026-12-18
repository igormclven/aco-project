import type { GraphArtifact, GraphEdge, GraphNode, PersonProfile } from "@aco/schema";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Camera } from "sigma";
import Sigma, { easings } from "sigma";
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
  SOURCE_TIER_SHORT_LABELS,
} from "../../lib/labels";
import { explorerCopy } from "../explorer/copy";
import { buildGraphologyGraph, type ExplorerGraphology } from "./buildGraphology";
import { GraphBackdrop } from "./GraphBackdrop";
import { EdgeLineGlyph, OrganizationGlyph, PersonGlyph } from "./GraphGlyphs";
import { GRAPH_PRIMITIVES } from "./graphPrimitives";
import { EDGE_SIZE, GRAPH_CANVAS_COLORS, getEdgeOpacity } from "./palette";
import {
  computeViewState,
  FOCUS_NODE_RATIO,
  type GraphBounds,
  type GraphViewState,
  LABEL_FONT_SIZE,
  LABEL_MAX_LENGTH,
  STAGE_PADDING,
  truncateLabel,
  type ViewportSize,
} from "./viewState";

const MIN_CAMERA_RATIO = 0.07;
const MAX_CAMERA_RATIO = 3.5;
const CAMERA_ANIMATION_MS = 450;
const TOOLTIP_WIDTH = 276;
const TOOLTIP_HEIGHT = 104;
/** Ancho reservado por el panel flotante derecho en escritorio (22rem + margen y etiquetas). */
const DESKTOP_PANEL_RESERVED_PX = 420;
const DEFAULT_VIEWPORT: ViewportSize = { width: 880, height: 560 };

const LABEL_FONT = '500 "Inter Variable", Inter, sans-serif';
const LABEL_FONT_STRONG = '600 "Inter Variable", Inter, sans-serif';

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

interface TooltipState {
  x: number;
  y: number;
  title: string;
  meta: string;
  kind: "person" | "organization" | "edge";
  color: string;
  dashed?: boolean;
}

type FailureKind = "unsupported" | "error";

interface RendererHandle {
  kill(): void;
  refresh(): unknown;
  resize(force?: boolean): unknown;
  getCamera(): Camera;
  graphToFramedGraph(coords: Coordinates): Coordinates;
  framedGraphToViewport(coords: Coordinates, override?: CoordinateConversionOverride): Coordinates;
  viewportToFramedGraph(coords: Coordinates, override?: CoordinateConversionOverride): Coordinates;
  getDimensions(): Dimensions;
  getNodeDisplayData(key: string): { size?: number } | undefined;
  getRenderParams(): { correctionRatio: number; sizeRatio: number };
}

interface LatestProps {
  selectedNodeId: string | null;
  focusMode: boolean;
  visibleNodes: readonly GraphNode[];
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

function computeGraphBounds(graphology: ExplorerGraphology): GraphBounds {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  graphology.forEachNode((_node, attrs) => {
    if (attrs.x < minX) minX = attrs.x;
    if (attrs.x > maxX) maxX = attrs.x;
    if (attrs.y < minY) minY = attrs.y;
    if (attrs.y > maxY) maxY = attrs.y;
  });
  if (!Number.isFinite(minX)) return { minX: -1, maxX: 1, minY: -1, maxY: 1 };
  return { minX, maxX, minY, maxY };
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
  const haloRef = useRef<HTMLDivElement>(null);
  const selectedLabelRef = useRef<HTMLDivElement>(null);
  const leaderRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<RendererHandle | null>(null);
  const descriptionId = useId();

  const [ready, setReady] = useState(false);
  const [viewport, setViewport] = useState<ViewportSize>(DEFAULT_VIEWPORT);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [failure, setFailure] = useState<FailureKind | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const graphologyGraph = useMemo(() => buildGraphologyGraph(graph, profiles), [graph, profiles]);
  const bounds = useMemo(() => computeGraphBounds(graphologyGraph), [graphologyGraph]);
  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    graphologyGraph.forEachNode((id, attrs) => {
      map.set(id, { x: attrs.x, y: attrs.y });
    });
    return map;
  }, [graphologyGraph]);
  const maxDegree = useMemo(() => {
    let max = 0;
    graphologyGraph.forEachNode((_node, attrs) => {
      if (attrs.degree > max) max = attrs.degree;
    });
    return max;
  }, [graphologyGraph]);
  const compactLabels = viewport.width < 520;
  const reserveRightPx = selectedNodeId !== null ? desktopPanelOffset() : 0;

  const viewState = useMemo(
    () =>
      computeViewState({
        visibleNodes,
        visibleEdges,
        selectedNodeId,
        focusMode,
        compactLabels,
        viewport,
        bounds,
        reserveRightPx,
        maxDegree,
        cameraFocused: focusedNodeId !== null && focusedNodeId === selectedNodeId,
        positions: nodePositions,
      }),
    [
      visibleNodes,
      visibleEdges,
      selectedNodeId,
      focusMode,
      compactLabels,
      viewport,
      bounds,
      reserveRightPx,
      maxDegree,
      focusedNodeId,
      nodePositions,
    ],
  );

  const selectedLabelText =
    viewState.selectedId !== null && graphologyGraph.hasNode(viewState.selectedId)
      ? truncateLabel(
          graphologyGraph.getNodeAttributes(viewState.selectedId).label,
          LABEL_MAX_LENGTH.selected,
        )
      : null;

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

  // Si la selección cambia sin un nuevo enfoque de cámara, deja de considerarse enfocada.
  useEffect(() => {
    if (focusedNodeId !== null && selectedNodeId !== focusedNodeId) {
      setFocusedNodeId(null);
    }
  }, [selectedNodeId, focusedNodeId]);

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
        primitives: GRAPH_PRIMITIVES,
        styles: {
          // El lienzo WebGL es transparente para dejar ver la retícula editorial DOM.
          stage: { background: "transparent" },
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
          stagePadding: STAGE_PADDING,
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
          const baseColor = attrs.color;
          const baseSize = attrs.size * view.nodeScale;
          const labelPosition = view.labelPlacements.get(node) ?? "right";
          const restingFontSize = view.compactLabels
            ? LABEL_FONT_SIZE.restingCompact
            : LABEL_FONT_SIZE.resting;
          const restingMaxLength = view.compactLabels
            ? LABEL_MAX_LENGTH.restingCompact
            : LABEL_MAX_LENGTH.resting;
          const neighborFontSize = view.compactLabels
            ? LABEL_FONT_SIZE.neighborCompact
            : LABEL_FONT_SIZE.neighbor;
          const neighborMaxLength = view.compactLabels
            ? LABEL_MAX_LENGTH.neighborCompact
            : LABEL_MAX_LENGTH.neighbor;
          const hovered = state.isHovered;

          if (view.selectedId !== null) {
            if (node === view.selectedId) {
              // La ficha del nodo seleccionado se dibuja en overlay DOM para
              // poder separarla de sus vecinos sin tapar nodos cercanos.
              return {
                shape: baseShape,
                color: baseColor,
                size: baseSize * 1.32,
                opacity: 1,
                visibility: "visible",
                labelVisibility: "hidden",
                zIndex: 30,
                depth: "topNodes",
                labelDepth: "topNodes",
              };
            }
            if (view.neighborIds.has(node)) {
              const showLabel = view.labelNodeIds.has(node) || hovered;
              return {
                shape: baseShape,
                color: baseColor,
                size: hovered ? baseSize * 1.16 : baseSize,
                opacity: 1,
                visibility: "visible",
                labelVisibility: showLabel ? "visible" : "hidden",
                labelPosition,
                label: hovered
                  ? truncateLabel(attrs.label, LABEL_MAX_LENGTH.selected)
                  : truncateLabel(attrs.label, neighborMaxLength),
                labelFont: hovered ? LABEL_FONT_STRONG : LABEL_FONT,
                labelColor: GRAPH_CANVAS_COLORS.ink,
                labelSize: hovered ? 12.5 : neighborFontSize,
                zIndex: hovered ? 26 : 10,
                ...(hovered ? { depth: "topNodes" as const, labelDepth: "topNodes" as const } : {}),
                ...(showLabel
                  ? {
                      backdropVisibility: "visible" as const,
                      backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
                      backdropBorderColor: hovered
                        ? GRAPH_CANVAS_COLORS.accent
                        : GRAPH_CANVAS_COLORS.labelRule,
                      backdropBorderWidth: 1,
                      backdropShadowColor: GRAPH_CANVAS_COLORS.labelShadow,
                      backdropShadowBlur: hovered ? 7 : 5,
                      backdropPadding: hovered ? 4 : 3,
                      backdropCornerRadius: 3,
                      backdropArea: "label" as const,
                    }
                  : {}),
              };
            }
            return {
              shape: baseShape,
              color: baseColor,
              size: hovered ? baseSize * 1.14 : baseSize,
              opacity: hovered ? 0.94 : 0.24,
              visibility: "visible",
              labelVisibility: hovered ? "visible" : "hidden",
              labelPosition,
              label: hovered ? attrs.label : undefined,
              labelFont: hovered ? LABEL_FONT_STRONG : LABEL_FONT,
              labelColor: GRAPH_CANVAS_COLORS.ink,
              labelSize: 12,
              zIndex: hovered ? 24 : 0,
              ...(hovered ? { depth: "topNodes" as const, labelDepth: "topNodes" as const } : {}),
              ...(hovered
                ? {
                    backdropVisibility: "visible" as const,
                    backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
                    backdropBorderColor: GRAPH_CANVAS_COLORS.accent,
                    backdropBorderWidth: 1,
                    backdropShadowColor: GRAPH_CANVAS_COLORS.labelShadow,
                    backdropShadowBlur: 6,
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
              color: baseColor,
              size: baseSize * 1.2,
              opacity: 1,
              visibility: "visible",
              labelVisibility: "visible",
              labelPosition,
              label: attrs.label,
              labelFont: LABEL_FONT_STRONG,
              labelColor: GRAPH_CANVAS_COLORS.ink,
              labelSize: 12.5,
              zIndex: 25,
              depth: "topNodes",
              labelDepth: "topNodes",
              backdropVisibility: "visible",
              backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
              backdropBorderColor: GRAPH_CANVAS_COLORS.accent,
              backdropBorderWidth: 1,
              backdropShadowColor: GRAPH_CANVAS_COLORS.labelShadow,
              backdropShadowBlur: 7,
              backdropPadding: 4,
              backdropCornerRadius: 4,
              backdropArea: "label",
            };
          }

          if (view.labelNodeIds.has(node)) {
            return {
              shape: baseShape,
              color: baseColor,
              size: baseSize,
              opacity: 1,
              visibility: "visible",
              labelVisibility: "visible",
              labelPosition,
              label: truncateLabel(attrs.label, restingMaxLength),
              labelFont: LABEL_FONT,
              labelColor: GRAPH_CANVAS_COLORS.ink,
              labelSize: restingFontSize,
              zIndex: 5,
              backdropVisibility: "visible",
              backdropColor: GRAPH_CANVAS_COLORS.labelBackdrop,
              backdropBorderColor: GRAPH_CANVAS_COLORS.labelRule,
              backdropBorderWidth: 1,
              backdropShadowColor: GRAPH_CANVAS_COLORS.labelShadow,
              backdropShadowBlur: 4,
              backdropPadding: 3,
              backdropCornerRadius: 3,
              backdropArea: "label",
            };
          }

          return {
            shape: baseShape,
            color: baseColor,
            size: baseSize,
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
          const baseSize = attrs.dashed ? EDGE_SIZE.dashed : EDGE_SIZE.active;
          // Las aristas activas se dibujan por encima de las discontinuas.
          const baseZ = attrs.dashed ? 0 : 1;

          if (view.selectedId !== null) {
            if (view.incidentEdgeIds.has(edge)) {
              return {
                visibility: "visible",
                color: attrs.color,
                opacity: hovered ? 1 : 0.94,
                size: hovered ? EDGE_SIZE.hover : EDGE_SIZE.focus,
                zIndex: hovered ? 22 : 10 + baseZ,
                depth: "topEdges",
              };
            }
            if (view.focusMode) {
              return {
                visibility: "visible",
                color: attrs.color,
                opacity: hovered ? 0.9 : 0.5,
                size: hovered ? EDGE_SIZE.hover : baseSize,
                zIndex: hovered ? 21 : baseZ,
              };
            }
            return {
              visibility: "visible",
              color: attrs.color,
              opacity: hovered ? 0.86 : 0.05,
              size: hovered ? EDGE_SIZE.hover : EDGE_SIZE.attenuated,
              zIndex: hovered ? 21 : 0,
              ...(hovered ? { depth: "topEdges" as const } : {}),
            };
          }

          return {
            visibility: "visible",
            color: attrs.color,
            opacity: hovered ? 0.95 : getEdgeOpacity(attrs.status),
            size: hovered ? EDGE_SIZE.hover : baseSize,
            zIndex: hovered ? 20 : baseZ,
            ...(hovered ? { depth: "topEdges" as const } : {}),
          };
        },
      });

      const activeHandle: RendererHandle = {
        kill: () => activeRenderer.kill(),
        refresh: () => activeRenderer.refresh(),
        resize: (force?: boolean) => activeRenderer.resize(force),
        getCamera: () => activeRenderer.getCamera(),
        graphToFramedGraph: (coords) => activeRenderer.graphToFramedGraph(coords),
        framedGraphToViewport: (coords, override) =>
          activeRenderer.framedGraphToViewport(coords, override),
        viewportToFramedGraph: (coords, override) =>
          activeRenderer.viewportToFramedGraph(coords, override),
        getDimensions: () => activeRenderer.getDimensions(),
        getNodeDisplayData: (key) => activeRenderer.getNodeDisplayData(key),
        getRenderParams: () => activeRenderer.getRenderParams(),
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
          kind: attrs.kind,
          color: attrs.color,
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
            attrs.dashed ? explorerCopy.tooltip.edgeDashed : explorerCopy.tooltip.edgeActive,
            RELATIONSHIP_FAMILY_LABELS[attrs.family],
            RELATIONSHIP_STATUS_LABELS[attrs.status],
            SOURCE_TIER_SHORT_LABELS[attrs.sourceTier],
          ),
          kind: "edge",
          color: attrs.color,
          dashed: attrs.dashed,
        });
      });
      activeRenderer.on("leaveEdge", () => {
        setTooltip(null);
      });

      activeRenderer.on("webglContextLost", () => {
        setReady(false);
        setFailure("error");
      });

      // Overlay DOM de selección: halo fino, ficha del nodo y línea guía.
      const updateOverlay = () => {
        const halo = haloRef.current;
        const labelEl = selectedLabelRef.current;
        const leaderEl = leaderRef.current;
        if (!halo) return;
        const hideOverlays = () => {
          halo.style.opacity = "0";
          if (labelEl) labelEl.style.opacity = "0";
          if (leaderEl) leaderEl.style.opacity = "0";
        };
        const view = viewRef.current;
        const selectedId = view.selectedId;
        if (selectedId === null || !graphologyGraph.hasNode(selectedId)) {
          hideOverlays();
          return;
        }
        const attrs = graphologyGraph.getNodeAttributes(selectedId);
        const framed = activeRenderer.graphToFramedGraph({ x: attrs.x, y: attrs.y });
        const point = activeRenderer.framedGraphToViewport(framed);
        const displayData = activeRenderer.getNodeDisplayData(selectedId);
        const displaySize = displayData?.size ?? attrs.size * 1.32;
        const renderParams = activeRenderer.getRenderParams();
        const nextPoint = activeRenderer.framedGraphToViewport({ x: framed.x + 1, y: framed.y });
        const pixelsPerFramedUnit = Math.hypot(nextPoint.x - point.x, nextPoint.y - point.y);
        const radius =
          displaySize *
          (renderParams.correctionRatio / renderParams.sizeRatio) *
          2 *
          pixelsPerFramedUnit;
        const diameter = (radius + 5) * 2;
        halo.style.width = `${diameter}px`;
        halo.style.height = `${diameter}px`;
        halo.style.transform = `translate(${point.x - diameter / 2}px, ${point.y - diameter / 2}px)`;
        halo.style.borderRadius = attrs.kind === "person" ? "9999px" : "22%";
        halo.style.borderColor = attrs.color;
        halo.style.opacity = "1";

        const labelLayout = view.selectedLabel;
        if (!labelEl || !leaderEl || labelLayout === null) {
          if (labelEl) labelEl.style.opacity = "0";
          if (leaderEl) leaderEl.style.opacity = "0";
          return;
        }
        const width = labelEl.offsetWidth;
        const height = labelEl.offsetHeight;
        if (width <= 0 || height <= 0) {
          labelEl.style.opacity = "0";
          leaderEl.style.opacity = "0";
          return;
        }
        let left = point.x - width / 2;
        let top = point.y - height / 2;
        let anchorX = point.x;
        let anchorY = point.y;
        switch (labelLayout.side) {
          case "right":
            left = point.x + radius + labelLayout.gap;
            top = point.y - height / 2;
            anchorX = left;
            break;
          case "left":
            left = point.x - radius - labelLayout.gap - width;
            top = point.y - height / 2;
            anchorX = left + width;
            break;
          case "above":
            left = point.x - width / 2;
            top = point.y - radius - labelLayout.gap - height;
            anchorY = top + height;
            break;
          case "below":
            left = point.x - width / 2;
            top = point.y + radius + labelLayout.gap;
            anchorY = top;
            break;
        }
        labelEl.style.transform = `translate(${left.toFixed(2)}px, ${top.toFixed(2)}px)`;
        labelEl.style.opacity = "1";

        const dx = anchorX - point.x;
        const dy = anchorY - point.y;
        const distance = Math.hypot(dx, dy);
        const startDistance = radius + 5;
        if (distance > startDistance + 14) {
          const scale = startDistance / distance;
          const sx = point.x + dx * scale;
          const sy = point.y + dy * scale;
          const length = distance - startDistance;
          const angle = Math.atan2(dy, dx);
          leaderEl.style.width = `${length.toFixed(2)}px`;
          leaderEl.style.transform = `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px) rotate(${angle.toFixed(4)}rad)`;
          leaderEl.style.opacity = "1";
        } else {
          leaderEl.style.opacity = "0";
        }
      };
      activeRenderer.on("afterRender", updateOverlay);
      updateOverlay();

      const syncDimensions = () => {
        const dimensions = activeRenderer.getDimensions();
        setViewport((previous) =>
          previous.width === dimensions.width && previous.height === dimensions.height
            ? previous
            : { width: dimensions.width, height: dimensions.height },
        );
      };
      syncDimensions();

      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          activeRenderer.resize();
          syncDimensions();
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
        setFocusedNodeId(initialNodeId);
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
    setFocusedNodeId(nodeId);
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
    setFocusedNodeId(null);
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
    if (wasFocus !== focusMode) setFocusedNodeId(null);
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
      <GraphBackdrop
        caption={explorerCopy.graph.canvasCaption}
        northLabel={explorerCopy.graph.canvasNorth}
      />
      <div
        ref={leaderRef}
        aria-hidden="true"
        data-selected-leader
        className="pointer-events-none absolute left-0 top-0 z-[3] h-px origin-left bg-accent/60 opacity-0 transition-opacity duration-150 motion-reduce:transition-none"
      />
      <div
        ref={haloRef}
        aria-hidden="true"
        data-graph-halo
        className="pointer-events-none absolute left-0 top-0 z-[3] border-[1.5px] border-transparent opacity-0 transition-opacity duration-150 motion-reduce:transition-none"
      />
      <div
        ref={selectedLabelRef}
        aria-hidden="true"
        data-selected-label
        className="pointer-events-none absolute left-0 top-0 z-[4] max-w-[13rem] truncate rounded-[4px] border border-accent bg-paper-raised px-2 py-1 text-[13px] font-semibold leading-[1.25] text-ink opacity-0 shadow-card"
      >
        {selectedLabelText}
      </div>
      <div
        ref={containerRef}
        aria-hidden="true"
        className={cn("absolute inset-0 z-[1]", (failure !== null || !ready) && "invisible")}
      />
      {!ready && failure === null ? (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-paper-raised/85"
          aria-live="polite"
        >
          <p className="text-sm text-ink-muted">{explorerCopy.graph.loading}</p>
        </div>
      ) : null}
      {failure !== null ? (
        <div
          className={cn(
            "absolute inset-0 z-10 flex items-center justify-center p-4 sm:p-6",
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
          data-graph-tooltip
          className="pointer-events-none absolute z-20 w-max max-w-[17.25rem] rounded-card border border-rule bg-paper-raised/95 px-3 py-2.5 shadow-panel backdrop-blur-[2px]"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex shrink-0 items-center justify-center">
              {tooltip.kind === "person" ? (
                <PersonGlyph color={tooltip.color} size={18} />
              ) : tooltip.kind === "organization" ? (
                <OrganizationGlyph size={18} />
              ) : (
                <EdgeLineGlyph
                  color={tooltip.color}
                  dashed={tooltip.dashed}
                  length={26}
                  height={12}
                  strokeWidth={2}
                />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium leading-snug text-ink">{tooltip.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{tooltip.meta}</p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
