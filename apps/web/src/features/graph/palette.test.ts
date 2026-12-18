import { describe, expect, it } from "vitest";
import {
  DASHED_RELATIONSHIP_STATUSES,
  EDGE_DASH_PATTERN,
  FAMILY_COLORS,
  GRAPH_CANVAS_COLORS,
  getEdgeDashPattern,
  getEdgeOpacity,
  getNodeColor,
  getNodeSize,
  getOwnBandColor,
  isDashedRelationship,
  NODE_SIZE_RANGE,
  ORGANIZATION_COLOR,
  ORGANIZATION_COLORS,
  OWN_BAND_COLORS,
} from "./palette";

describe("paleta v2 del grafo", () => {
  it("mantiene los valores hexadecimales compartidos con portada y leyenda", () => {
    expect(OWN_BAND_COLORS).toEqual({
      none: "#8d998f",
      low: "#7fa396",
      medium: "#538d80",
      high: "#28645a",
      critical: "#123f39",
    });
    expect(ORGANIZATION_COLORS).toEqual({
      stroke: "#8a5a12",
      fill: "#f6e9d2",
      tick: "#8a5a12",
    });
    expect(ORGANIZATION_COLOR).toBe("#8a5a12");
    expect(FAMILY_COLORS).toEqual({
      family: "#9b5b50",
      business: "#3f6b7a",
      political: "#77608f",
      legal: "#7c7464",
    });
    expect(GRAPH_CANVAS_COLORS.background).toBe("#fffdf8");
    expect(GRAPH_CANVAS_COLORS.labelBackdrop).toBe("#fffdf8");
  });

  it("marca como discontinuos solo los vínculos finalizados o disputados", () => {
    expect(DASHED_RELATIONSHIP_STATUSES).toEqual(["ended", "disputed"]);
    expect(isDashedRelationship("active")).toBe(false);
    expect(isDashedRelationship("ended")).toBe(true);
    expect(isDashedRelationship("disputed")).toBe(true);
  });

  it("devuelve un patrón discontinuo para ended/disputed y continuo (0/0) para active", () => {
    expect(getEdgeDashPattern("active")).toEqual({ dashSize: 0, gapSize: 0 });
    expect(getEdgeDashPattern("ended")).toEqual({
      dashSize: EDGE_DASH_PATTERN.dashPx,
      gapSize: EDGE_DASH_PATTERN.gapPx,
    });
    expect(getEdgeDashPattern("disputed")).toEqual(getEdgeDashPattern("ended"));
    expect(getEdgeDashPattern("ended").dashSize).toBeGreaterThan(0);
    expect(getEdgeDashPattern("ended").gapSize).toBeGreaterThan(0);
  });

  it("resuelve color de banda y color de nodo sin codificar exposición", () => {
    expect(getOwnBandColor("critical")).toBe(OWN_BAND_COLORS.critical);
    expect(getOwnBandColor(null)).toBe(OWN_BAND_COLORS.none);
    expect(getOwnBandColor(undefined)).toBe(OWN_BAND_COLORS.none);
    expect(getNodeColor("person", "high")).toBe(OWN_BAND_COLORS.high);
    expect(getNodeColor("person", null)).toBe(OWN_BAND_COLORS.none);
    expect(getNodeColor("organization", "critical")).toBe(ORGANIZATION_COLORS.stroke);
  });

  it("acota el tamaño de nodo al rango y crece con el grado", () => {
    expect(getNodeSize(0, 40)).toBe(NODE_SIZE_RANGE.min);
    expect(getNodeSize(0, 0)).toBe(NODE_SIZE_RANGE.min);
    expect(getNodeSize(40, 40)).toBe(NODE_SIZE_RANGE.max);
    expect(getNodeSize(80, 40)).toBe(NODE_SIZE_RANGE.max);
    const low = getNodeSize(1, 40);
    const mid = getNodeSize(10, 40);
    const high = getNodeSize(30, 40);
    expect(low).toBeGreaterThanOrEqual(NODE_SIZE_RANGE.min);
    expect(low).toBeLessThan(mid);
    expect(mid).toBeLessThan(high);
    expect(high).toBeLessThanOrEqual(NODE_SIZE_RANGE.max);
  });

  it("da más presencia a los vínculos activos que a los discontinuos", () => {
    expect(getEdgeOpacity("active")).toBeGreaterThan(getEdgeOpacity("ended"));
    expect(getEdgeOpacity("ended")).toBeGreaterThan(0);
    expect(getEdgeOpacity("disputed")).toBe(getEdgeOpacity("ended"));
  });
});
