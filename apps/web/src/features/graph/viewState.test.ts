import type { GraphEdge, GraphNode, RelationshipFamily } from "@aco/schema";
import { describe, expect, it } from "vitest";
import {
  COMPACT_NODE_SCALE,
  computeViewState,
  estimateLabelRect,
  estimateNodeRadiusPx,
  estimateSelectedLabelRect,
  FOCUS_NODE_RATIO,
  FRAME_SAFE_MARGIN,
  type GraphBounds,
  getNodeScale,
  getPanelSafeRight,
  LABEL_COLLISION_PADDING,
  LABEL_LIMITS,
  LABEL_MAX_LENGTH,
  type LabelRect,
  OVERVIEW_NODE_SCALE,
  pickRestingLabels,
  pickSelectionLabels,
  projectNodeToViewport,
  rectsOverlap,
  STAGE_PADDING,
  truncateLabel,
  type ViewportSize,
} from "./viewState";

const VIEWPORT: ViewportSize = { width: 880, height: 560 };
const BOUNDS: GraphBounds = { minX: -450, maxX: 450, minY: -450, maxY: 450 };
const RESERVE_PANEL = 420;

function node(id: string, overrides: Partial<GraphNode> & { degree?: number } = {}): GraphNode {
  return {
    id,
    kind: "person",
    label: `Nodo ${id}`,
    x: 0,
    y: 0,
    degree: 5,
    jurisdiction: "XX",
    ...overrides,
  };
}

function edge(
  id: string,
  source: string,
  target: string,
  status: GraphEdge["status"] = "active",
  family: RelationshipFamily = "family",
): GraphEdge {
  return {
    id,
    source,
    target,
    type: family === "business" ? "director" : "relative",
    family,
    status,
    sourceTier: "A",
  };
}

/** Inversa aproximada de `projectNodeToViewport` para colocar nodos en píxeles de prueba. */
function graphPointForScreen(sx: number, sy: number): { x: number; y: number } {
  const span = Math.min(VIEWPORT.width, VIEWPORT.height) - 2 * STAGE_PADDING;
  return {
    x: ((sx - VIEWPORT.width / 2) / span) * 900,
    y: ((-(sy - VIEWPORT.height / 2) / span) * 900) / 1,
  };
}

function circleHitsRect(
  obstacle: { x: number; y: number; radius: number },
  rect: LabelRect,
  padding = 0,
): boolean {
  const radius = obstacle.radius + padding;
  if (
    obstacle.x + radius <= rect.left ||
    obstacle.x - radius >= rect.right ||
    obstacle.y + radius <= rect.top ||
    obstacle.y - radius >= rect.bottom
  ) {
    return false;
  }
  const nx = Math.max(rect.left, Math.min(obstacle.x, rect.right));
  const ny = Math.max(rect.top, Math.min(obstacle.y, rect.bottom));
  const dx = obstacle.x - nx;
  const dy = obstacle.y - ny;
  return dx * dx + dy * dy < radius * radius;
}

describe("etiquetas del grafo v2", () => {
  it("trunca etiquetas largas con elipsis y respeta el máximo", () => {
    expect(truncateLabel("Inés Rivas Gómez", 24)).toBe("Inés Rivas Gómez");
    const truncated = truncateLabel("Movimiento Vecinal Unido de la Región Norte", 24);
    expect(truncated.endsWith("…")).toBe(true);
    expect(truncated.length).toBeLessThanOrEqual(24);
    expect(truncateLabel("abcdefghij", 5)).toBe("abcd…");
  });

  it("escala los nodos en overview, selección y móvil, y el radio con la cámara", () => {
    expect(getNodeScale(false, false)).toBeCloseTo(OVERVIEW_NODE_SCALE);
    expect(getNodeScale(false, true)).toBe(1);
    expect(getNodeScale(true, true)).toBeCloseTo(COMPACT_NODE_SCALE);
    expect(getNodeScale(true, false)).toBeCloseTo(COMPACT_NODE_SCALE * OVERVIEW_NODE_SCALE);

    const overviewRadius = estimateNodeRadiusPx(20, 40, { nodeScale: OVERVIEW_NODE_SCALE });
    const detailRadius = estimateNodeRadiusPx(20, 40, { nodeScale: 1 });
    expect(detailRadius).toBeGreaterThan(overviewRadius);
    const focused = estimateNodeRadiusPx(20, 40, {
      nodeScale: 1,
      cameraRatio: FOCUS_NODE_RATIO,
    });
    expect(focused).toBeCloseTo(detailRadius / Math.sqrt(FOCUS_NODE_RATIO));
    const selected = estimateNodeRadiusPx(20, 40, { nodeScale: 1, sizeFactor: 1.32 });
    expect(selected).toBeCloseTo(detailRadius * 1.32);
  });

  it("en reposo elige como máximo 3 etiquetas (2 en compacto) sin solaparse entre sí, con nodos ni con el marco", () => {
    const nodes = [
      node("hub_a", {
        label: "Movimiento Vecinal Unido",
        ...graphPointForScreen(250, 140),
        degree: 40,
      }),
      node("hub_b", {
        label: "Inversora Valle Norte",
        ...graphPointForScreen(620, 140),
        degree: 38,
      }),
      node("hub_c", { label: "Coalición Horizonte", ...graphPointForScreen(620, 420), degree: 34 }),
      node("hub_d", {
        label: "Partido Federal Nuevo",
        ...graphPointForScreen(250, 420),
        degree: 30,
      }),
      node("hub_e", {
        label: "Unión Democrática Local",
        ...graphPointForScreen(440, 490),
        degree: 24,
      }),
    ];

    const layout = pickRestingLabels(nodes, BOUNDS, VIEWPORT, false, 40);
    expect(layout.ids.size).toBeGreaterThanOrEqual(2);
    expect(layout.ids.size).toBeLessThanOrEqual(LABEL_LIMITS.resting);

    const nodeScale = getNodeScale(false, false);
    const obstacles = nodes.map((item) => ({
      ...projectNodeToViewport(item, BOUNDS, VIEWPORT),
      radius: estimateNodeRadiusPx(item.degree, 40, { nodeScale }),
    }));
    const rects: LabelRect[] = [];
    for (const id of layout.ids) {
      const item = nodes.find((candidate) => candidate.id === id);
      const placement = layout.placements.get(id);
      if (!item || !placement) throw new Error("etiqueta sin nodo o sin lado");
      const rect = estimateLabelRect(item, projectNodeToViewport(item, BOUNDS, VIEWPORT), {
        fontSize: 11.5,
        maxLength: LABEL_MAX_LENGTH.resting,
        maxDegree: 40,
        nodeScale,
        placement,
      });
      expect(rect.left).toBeGreaterThanOrEqual(FRAME_SAFE_MARGIN);
      expect(rect.top).toBeGreaterThanOrEqual(FRAME_SAFE_MARGIN);
      expect(rect.right).toBeLessThanOrEqual(VIEWPORT.width - FRAME_SAFE_MARGIN);
      expect(rect.bottom).toBeLessThanOrEqual(VIEWPORT.height - FRAME_SAFE_MARGIN);
      for (const obstacle of obstacles) {
        expect(circleHitsRect(obstacle, rect)).toBe(false);
      }
      for (const other of rects) {
        expect(rectsOverlap(rect, other, LABEL_COLLISION_PADDING)).toBe(false);
      }
      rects.push(rect);
    }

    const compact = pickRestingLabels(nodes, BOUNDS, VIEWPORT, true, 40);
    expect(compact.ids.size).toBeLessThanOrEqual(LABEL_LIMITS.restingCompact);
    expect(compact.placements.size).toBe(compact.ids.size);
  });

  it("descarta un hub si sus cuatro lados chocan con nodos y no ocupa un hueco ya usado", () => {
    const hub = node("hub", {
      label: "Hub Central Muy Conectado",
      ...graphPointForScreen(440, 280),
      degree: 50,
    });
    const blockers = [
      node("b_right", { ...graphPointForScreen(505, 280), degree: 2 }),
      node("b_left", { ...graphPointForScreen(375, 280), degree: 2 }),
      node("b_above", { ...graphPointForScreen(440, 228), degree: 2 }),
      node("b_below", { ...graphPointForScreen(440, 332), degree: 2 }),
      node("b_above2", { ...graphPointForScreen(415, 240), degree: 2 }),
      node("b_below2", { ...graphPointForScreen(465, 320), degree: 2 }),
    ];

    const layout = pickRestingLabels([hub, ...blockers], BOUNDS, VIEWPORT, false, 50);
    expect(layout.ids.has("hub")).toBe(false);
  });

  it("en selección/foco la etiqueta del seleccionado y las de vecinos respetan nodos, fichas, marco y panel", () => {
    const selected = node("center", {
      label: "Inés Rivas Gómez",
      ...graphPointForScreen(440, 280),
      degree: 30,
    });
    const neighbors = [
      node("n1", { label: "Samuel Giménez Amaya", ...graphPointForScreen(540, 220), degree: 18 }),
      node("n2", { label: "Ramón Zamora Díaz", ...graphPointForScreen(330, 360), degree: 14 }),
      node("n3", { label: "Teresa Caballero Calvo", ...graphPointForScreen(520, 350), degree: 10 }),
      node("n4", {
        kind: "organization",
        label: "Grupo Estuario S.A.",
        ...graphPointForScreen(360, 205),
        degree: 8,
      }),
      node("n5", { label: "Persona Vecina Cinco", ...graphPointForScreen(560, 300), degree: 6 }),
    ];

    const layout = pickSelectionLabels(
      selected,
      neighbors,
      BOUNDS,
      VIEWPORT,
      false,
      RESERVE_PANEL,
      50,
      { focusMode: false, visibleNodes: [selected, ...neighbors], cameraFocused: false },
    );
    expect(layout.ids.has("center")).toBe(true);
    expect(layout.placements.has("center")).toBe(true);
    expect(layout.ids.size).toBeLessThanOrEqual(1 + LABEL_LIMITS.neighbors);

    const nodeScale = getNodeScale(false, true);
    const obstacles = [selected, ...neighbors].map((item) => ({
      ...projectNodeToViewport(item, BOUNDS, VIEWPORT),
      radius:
        estimateNodeRadiusPx(item.degree, 50, {
          nodeScale,
          sizeFactor: item.id === selected.id ? 1.32 : 1,
        }) * (item.kind === "organization" ? 1.15 : 1),
      id: item.id,
    }));
    const maxRight = getPanelSafeRight(VIEWPORT, RESERVE_PANEL);
    expect(layout.selectedLabel).toBeDefined();
    expect(layout.selectedLabelRect).toBeDefined();
    const selectedRect = layout.selectedLabelRect as LabelRect;
    expect(selectedRect.left).toBeGreaterThanOrEqual(FRAME_SAFE_MARGIN);
    expect(selectedRect.top).toBeGreaterThanOrEqual(FRAME_SAFE_MARGIN);
    expect(selectedRect.right).toBeLessThanOrEqual(maxRight);
    expect(selectedRect.bottom).toBeLessThanOrEqual(VIEWPORT.height - FRAME_SAFE_MARGIN);
    const selectedObstacleId = selected.id;
    for (const obstacle of obstacles) {
      if (obstacle.id === selectedObstacleId) continue;
      expect(circleHitsRect(obstacle, selectedRect, 4)).toBe(false);
    }
    const rects: { id: string; rect: LabelRect }[] = [{ id: selected.id, rect: selectedRect }];
    for (const id of layout.ids) {
      if (id === selected.id) continue;
      const item = neighbors.find((n) => n.id === id);
      const placement = layout.placements.get(id);
      if (!item || !placement) throw new Error("etiqueta sin nodo o sin lado");
      const rect = estimateLabelRect(item, projectNodeToViewport(item, BOUNDS, VIEWPORT), {
        fontSize: 11.5,
        maxLength: LABEL_MAX_LENGTH.neighbor,
        maxDegree: 50,
        nodeScale,
        placement,
        padding: 3,
      });
      expect(rect.left).toBeGreaterThanOrEqual(FRAME_SAFE_MARGIN);
      expect(rect.top).toBeGreaterThanOrEqual(FRAME_SAFE_MARGIN);
      expect(rect.right).toBeLessThanOrEqual(maxRight);
      expect(rect.bottom).toBeLessThanOrEqual(VIEWPORT.height - FRAME_SAFE_MARGIN);
      for (const obstacle of obstacles) {
        // La etiqueta puede separarse de su propio nodo por el margen, pero nunca pisar otro nodo.
        if (obstacle.id === id) continue;
        expect(circleHitsRect(obstacle, rect, 4)).toBe(false);
      }
      for (const other of rects) {
        expect(rectsOverlap(rect, other.rect, LABEL_COLLISION_PADDING)).toBe(false);
      }
      rects.push({ id, rect });
    }
  });

  it("cambia el lado de la etiqueta seleccionada si un nodo vecino ocupa el hueco derecho", () => {
    const selected = node("center", {
      label: "Inés Rivas Gómez",
      ...graphPointForScreen(440, 280),
      degree: 20,
    });
    // Organización pegada al lado derecho del nodo seleccionado.
    const org = node("org_right", {
      kind: "organization",
      label: "Organización Vecina",
      ...graphPointForScreen(505, 280),
      degree: 15,
    });
    const layout = pickSelectionLabels(selected, [org], BOUNDS, VIEWPORT, false, 0, 20, {
      focusMode: false,
      visibleNodes: [selected, org],
      cameraFocused: false,
    });
    const selectedLayout = layout.selectedLabel;
    const selectedRect = layout.selectedLabelRect;
    expect(selectedLayout).toBeDefined();
    expect(selectedRect).toBeDefined();
    expect(selectedLayout?.side).not.toBe("right");
    if (layout.ids.has("org_right")) {
      // Si la organización vecina recibe etiqueta, se coloca en otro lado sin pisar al seleccionado.
      const orgPlacement = layout.placements.get("org_right");
      expect(orgPlacement).toBeDefined();
      const nodeScale = getNodeScale(false, true);
      const orgRect = estimateLabelRect(org, projectNodeToViewport(org, BOUNDS, VIEWPORT), {
        fontSize: 11.5,
        maxLength: LABEL_MAX_LENGTH.neighbor,
        maxDegree: 20,
        nodeScale,
        placement: orgPlacement,
      });
      expect(rectsOverlap(selectedRect as LabelRect, orgRect, LABEL_COLLISION_PADDING)).toBe(false);
    }
  });

  it("aleja la ficha del seleccionado cuando los cuatro lados inmediatos están ocupados", () => {
    const selected = node("center", {
      label: "Inés Rivas Gómez",
      ...graphPointForScreen(440, 280),
      degree: 10,
    });
    const blockers = [
      node("b_right", { ...graphPointForScreen(500, 280), degree: 14 }),
      node("b_left", { ...graphPointForScreen(380, 280), degree: 13 }),
      node("b_above", { ...graphPointForScreen(440, 234), degree: 12 }),
      node("b_below", { ...graphPointForScreen(440, 326), degree: 11 }),
    ];
    const layout = pickSelectionLabels(
      selected,
      blockers,
      BOUNDS,
      VIEWPORT,
      false,
      RESERVE_PANEL,
      20,
      { focusMode: false, visibleNodes: [selected, ...blockers], cameraFocused: false },
    );
    expect(layout.selectedLabel).toBeDefined();
    const selectedRect = layout.selectedLabelRect as LabelRect;
    const nodeScale = getNodeScale(false, true);
    const obstacles = [selected, ...blockers].map((item) => ({
      id: item.id,
      ...projectNodeToViewport(item, BOUNDS, VIEWPORT),
      radius:
        estimateNodeRadiusPx(item.degree, 20, {
          nodeScale,
          sizeFactor: item.id === selected.id ? 1.32 : 1,
        }) * (item.kind === "organization" ? 1.15 : 1),
    }));
    expect(layout.selectedLabel?.gap).toBeGreaterThan(14);
    expect(selectedRect.right).toBeLessThanOrEqual(getPanelSafeRight(VIEWPORT, RESERVE_PANEL));
    for (const obstacle of obstacles) {
      if (obstacle.id === selected.id) continue;
      expect(circleHitsRect(obstacle, selectedRect, 4)).toBe(false);
    }
    // La caja estimada coincide con la geometría del overlay DOM.
    const recomputed = estimateSelectedLabelRect(
      selected,
      projectNodeToViewport(selected, BOUNDS, VIEWPORT),
      {
        fontSize: 13,
        maxLength: LABEL_MAX_LENGTH.selected,
        maxDegree: 20,
        nodeScale,
        cameraRatio: 1,
        sizeFactor: 1.32,
        side: layout.selectedLabel?.side ?? "right",
        gap: layout.selectedLabel?.gap ?? 14,
      },
    );
    expect(recomputed).toEqual(selectedRect);
  });

  it("computeViewState calcula visibilidad, vecinos, aristas incidentes, lados y escala", () => {
    const nodes = [
      node("a", { x: -100, y: 0 }),
      node("b", { x: 0, y: 0 }),
      node("c", { x: 0, y: 120 }),
      node("hidden", { x: 300, y: 0 }),
    ];
    const edges = [edge("e_ab", "a", "b", "active"), edge("e_ac", "a", "c", "ended", "legal")];
    const state = computeViewState({
      visibleNodes: nodes.slice(0, 3),
      visibleEdges: edges,
      selectedNodeId: "a",
      focusMode: true,
      compactLabels: false,
      viewport: VIEWPORT,
      bounds: BOUNDS,
      reserveRightPx: 0,
      maxDegree: 10,
      cameraFocused: false,
    });

    expect([...state.visibleNodeIds]).toEqual(["a", "b", "c"]);
    expect([...state.visibleEdgeIds]).toEqual(["e_ab", "e_ac"]);
    expect(state.selectedId).toBe("a");
    expect([...state.neighborIds].sort()).toEqual(["b", "c"]);
    expect([...state.incidentEdgeIds].sort()).toEqual(["e_ab", "e_ac"]);
    expect(state.labelNodeIds.has("a")).toBe(true);
    expect(state.labelNodeIds.has("hidden")).toBe(false);
    expect(state.focusMode).toBe(true);
    expect(state.nodeScale).toBe(1);
    for (const id of state.labelNodeIds) {
      expect(state.labelPlacements.has(id)).toBe(true);
    }
    expect(state.selectedLabel).not.toBeNull();

    const withoutSelection = computeViewState({
      visibleNodes: nodes.slice(0, 3),
      visibleEdges: edges,
      selectedNodeId: "hidden",
      focusMode: false,
      compactLabels: false,
      viewport: VIEWPORT,
      bounds: BOUNDS,
      reserveRightPx: 0,
      maxDegree: 10,
      cameraFocused: false,
    });
    expect(withoutSelection.selectedId).toBeNull();
    expect(withoutSelection.labelNodeIds.size).toBeLessThanOrEqual(LABEL_LIMITS.resting);
    expect(withoutSelection.nodeScale).toBeCloseTo(OVERVIEW_NODE_SCALE);
    for (const id of withoutSelection.labelNodeIds) {
      expect(withoutSelection.labelPlacements.has(id)).toBe(true);
    }
    expect(withoutSelection.selectedLabel).toBeNull();
  });
});
