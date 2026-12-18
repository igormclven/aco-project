import type { GraphEdge, GraphNode, RelationshipFamily } from "@aco/schema";
import { describe, expect, it } from "vitest";
import {
  computeViewState,
  estimateLabelRect,
  type GraphBounds,
  LABEL_LIMITS,
  LABEL_MAX_LENGTH,
  pickRestingLabels,
  pickSelectionLabels,
  projectNodeToViewport,
  rectsOverlap,
  truncateLabel,
  type ViewportSize,
} from "./viewState";

const VIEWPORT: ViewportSize = { width: 880, height: 560 };
const BOUNDS: GraphBounds = { minX: -450, maxX: 450, minY: -450, maxY: 450 };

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

describe("etiquetas del grafo v2", () => {
  it("trunca etiquetas largas con elipsis y respeta el máximo", () => {
    expect(truncateLabel("Inés Rivas Gómez", 24)).toBe("Inés Rivas Gómez");
    const truncated = truncateLabel("Movimiento Vecinal Unido de la Región Norte", 24);
    expect(truncated.endsWith("…")).toBe(true);
    expect(truncated.length).toBeLessThanOrEqual(24);
    expect(truncateLabel("abcdefghij", 5)).toBe("abcd…");
  });

  it("en reposo elige como máximo 3 etiquetas (2 en compacto) sin solaparse", () => {
    const nodes = [
      node("hub_a", {
        label: "Movimiento Vecinal Unido",
        x: -420,
        y: 0,
        degree: 40,
      }),
      node("hub_b", {
        label: "Inversora Valle Norte",
        x: -380,
        y: 0,
        degree: 39,
      }),
      node("hub_c", {
        label: "Coalición Horizonte",
        x: 300,
        y: 200,
        degree: 35,
      }),
      node("hub_d", {
        label: "Partido Federal Nuevo",
        x: 350,
        y: -250,
        degree: 30,
      }),
      node("hub_e", {
        label: "Unión Democrática Local",
        x: -250,
        y: 280,
        degree: 28,
      }),
    ];

    const picked = pickRestingLabels(nodes, BOUNDS, VIEWPORT, false, 40);
    expect(picked.size).toBeGreaterThanOrEqual(2);
    expect(picked.size).toBeLessThanOrEqual(LABEL_LIMITS.resting);
    // hub_a y hub_b están casi en la misma posición: solo cabe uno.
    expect(picked.has("hub_a") !== picked.has("hub_b")).toBe(true);

    const rects = [...picked].map((id) => {
      const item = nodes.find((candidate) => candidate.id === id);
      if (!item) throw new Error("nodo no encontrado");
      return estimateLabelRect(item, projectNodeToViewport(item, BOUNDS, VIEWPORT), {
        fontSize: 11.5,
        maxLength: LABEL_MAX_LENGTH.resting,
        maxDegree: 40,
      });
    });
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        expect(rectsOverlap(rects[i], rects[j])).toBe(false);
      }
      const rect = rects[i];
      expect(rect.left).toBeGreaterThanOrEqual(10);
      expect(rect.right).toBeLessThanOrEqual(VIEWPORT.width - 10);
      expect(rect.top).toBeGreaterThanOrEqual(10);
      expect(rect.bottom).toBeLessThanOrEqual(VIEWPORT.height - 10);
    }

    const compact = pickRestingLabels(nodes, BOUNDS, VIEWPORT, true, 40);
    expect(compact.size).toBeLessThanOrEqual(LABEL_LIMITS.restingCompact);
  });

  it("al seleccionar incluye el nodo y vecinos relevantes sin invadir el panel", () => {
    const selected = node("center", { label: "Inés Rivas Gómez", x: 0, y: 0, degree: 20 });
    const neighbors = Array.from({ length: 12 }, (_, index) =>
      node(`n_${index}`, {
        label: `Persona Vecina ${index}`,
        x: Math.cos((index / 12) * Math.PI * 2) * 40 + (index % 2 === 0 ? 0 : 15),
        y: Math.sin((index / 12) * Math.PI * 2) * 40,
        degree: 12 - index,
      }),
    );
    const reserve = 420;
    const picked = pickSelectionLabels(selected, neighbors, BOUNDS, VIEWPORT, false, reserve, 40);
    expect(picked.has("center")).toBe(true);
    expect(picked.size).toBeLessThanOrEqual(1 + LABEL_LIMITS.neighbors);
    for (const id of picked) {
      if (id === "center") continue;
      expect(id.startsWith("n_")).toBe(true);
    }

    const centerPosition = { x: (VIEWPORT.width - reserve) / 2, y: VIEWPORT.height / 2 };
    const centerRect = estimateLabelRect(selected, centerPosition, {
      fontSize: 13,
      maxLength: LABEL_MAX_LENGTH.selected,
      maxDegree: 40,
    });
    // El panel flotante empieza en width - reserve; la ficha seleccionada no lo invade.
    expect(centerRect.right).toBeLessThanOrEqual(VIEWPORT.width - reserve + 8);

    const compact = pickSelectionLabels(selected, neighbors, BOUNDS, VIEWPORT, true, 0, 40);
    expect(compact.has("center")).toBe(true);
    expect(compact.size).toBeLessThanOrEqual(1 + LABEL_LIMITS.neighborsCompact);

    const focused = pickSelectionLabels(selected, neighbors, BOUNDS, VIEWPORT, false, reserve, 40, {
      focusMode: false,
      visibleNodes: [selected, ...neighbors],
      cameraFocused: true,
    });
    expect(focused.has("center")).toBe(true);
    expect(focused.size).toBeGreaterThan(1);
  });

  it("computeViewState calcula visibilidad, vecinos, aristas incidentes y foco", () => {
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
  });
});
