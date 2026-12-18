import type { GraphNodeKind, OwnBand, RelationshipFamily, RelationshipStatus } from "@aco/schema";

/**
 * Paleta de codificación visual del grafo (WebGL + leyenda + filtros).
 *
 * No son tokens de interfaz de Tailwind: viven aquí como fuente única para que
 * el canvas, la leyenda y los controles compartan exactamente los mismos
 * valores. El fondo y la tinta replican los tokens `paper-raised` e `ink`.
 */
export const OWN_BAND_COLORS: Record<OwnBand, string> = {
  none: "#b8c2b9",
  low: "#8aaea2",
  medium: "#5a9083",
  high: "#2b685d",
  critical: "#123f39",
};

/** Las organizaciones usan ocre cálido y forma cuadrada; no compiten con la escala de conducta. */
export const ORGANIZATION_COLOR = "#a57626";

/** Colores desaturados para familias de relación, distintos de nodos y organización. */
export const FAMILY_COLORS: Record<RelationshipFamily, string> = {
  family: "#a05a56",
  business: "#55758a",
  political: "#74639a",
  legal: "#7d7462",
};

export const GRAPH_CANVAS_COLORS = {
  /** `--color-paper-raised` */
  background: "#fffdf8",
  /** `--color-ink` */
  ink: "#1b1916",
  /** `--color-ink-muted` */
  inkMuted: "#57514a",
  labelBackdrop: "#fffdf8",
} as const;

export const NODE_SIZE_RANGE = {
  min: 3.2,
  max: 10,
} as const;

/** Escala acotada por raíz cuadrada del grado para que los hubs no tapen el grafo. */
export function getNodeSize(degree: number, maxDegree: number): number {
  if (maxDegree <= 0) return NODE_SIZE_RANGE.min;
  const clamped = Math.max(0, Math.min(degree, maxDegree));
  const t = Math.sqrt(clamped / maxDegree);
  return Number((NODE_SIZE_RANGE.min + (NODE_SIZE_RANGE.max - NODE_SIZE_RANGE.min) * t).toFixed(2));
}

export function getOwnBandColor(band: OwnBand | null | undefined): string {
  return band ? OWN_BAND_COLORS[band] : OWN_BAND_COLORS.none;
}

export function getNodeColor(kind: GraphNodeKind, band: OwnBand | null | undefined): string {
  return kind === "person" ? getOwnBandColor(band) : ORGANIZATION_COLOR;
}

/** Los vínculos finalizados o disputados se dibujan más tenues que los activos. */
export function getEdgeOpacity(status: RelationshipStatus): number {
  if (status === "active") return 0.24;
  return 0.1;
}
