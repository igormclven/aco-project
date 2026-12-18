import type { GraphNodeKind, OwnBand, RelationshipFamily, RelationshipStatus } from "@aco/schema";

/**
 * Lenguaje visual del grafo (v2) — fuente única para el canvas WebGL, la
 * leyenda, los filtros, el panel de nodo, el esquema de portada y la
 * documentación (`docs/design-system.md`, sección 7).
 *
 * Gramática:
 * - Persona: círculo de papel con anillo y punto interior en el color de su
 *   banda de conducta propia (escala petróleo de una sola gama).
 * - Organización: tarjeta cuadrada redondeada en ocre (`highlight`), con
 *   relleno `highlight-soft`, borde `highlight` y una marca interior.
 * - Vínculo activo: línea continua fina del color de su familia.
 * - Vínculo finalizado o disputado: línea discontinua del color de su familia.
 * - La exposición de entorno nunca se codifica como color ni tamaño.
 */

/** Escala secuencial petróleo para la conducta propia (anillo + punto de persona). */
export const OWN_BAND_COLORS: Record<OwnBand, string> = {
  none: "#8d998f",
  low: "#7fa396",
  medium: "#538d80",
  high: "#28645a",
  critical: "#123f39",
};

/** Organizaciones: tarjeta ocre con borde, relleno y marca interior. */
export const ORGANIZATION_COLORS = {
  stroke: "#8a5a12",
  fill: "#f6e9d2",
  tick: "#8a5a12",
} as const;

/** Alias histórico del borde de organización; se mantiene para la leyenda actual. */
export const ORGANIZATION_COLOR = ORGANIZATION_COLORS.stroke;

/** Colores desaturados para familias de relación, distintos de nodos y organización. */
export const FAMILY_COLORS: Record<RelationshipFamily, string> = {
  family: "#9b5b50",
  business: "#3f6b7a",
  political: "#77608f",
  legal: "#7c7464",
};

/** Tinta y papel del lienzo, alineados con los tokens de `styles/tokens.css`. */
export const GRAPH_CANVAS_COLORS = {
  background: "#fffdf8",
  paper: "#f6f2e8",
  ink: "#1b1916",
  inkMuted: "#57514a",
  rule: "#d8d0bf",
  ruleStrong: "#8f8571",
  accent: "#1e4e47",
  accentSoft: "#e1ece7",
  highlight: "#8a5a12",
  highlightSoft: "#f6e9d2",
  labelBackdrop: "#fffdf8",
  /** Borde fino y sombra suave de las etiquetas-ficha. */
  labelRule: "#d8d0bf",
  labelShadow: "rgba(27, 25, 22, 0.16)",
} as const;

/** Los vínculos finalizados o disputados se dibujan discontinuos. */
export const DASHED_RELATIONSHIP_STATUSES: readonly RelationshipStatus[] = ["ended", "disputed"];

export function isDashedRelationship(status: RelationshipStatus): boolean {
  return DASHED_RELATIONSHIP_STATUSES.includes(status);
}

/** Patrón discontinuo de aristas en píxeles de pantalla (dash + gap). */
export const EDGE_DASH_PATTERN = {
  dashPx: 4.5,
  gapPx: 3.5,
} as const;

export interface EdgeDashPattern {
  dashSize: number;
  gapSize: number;
}

/**
 * Atributos `dashSize`/`gapSize` que consume la capa GLSL de aristas. Los
 * vínculos activos llevan 0 (la capa dibuja línea continua); los finalizados
 * o disputados reciben el patrón discontinuo.
 */
export function getEdgeDashPattern(status: RelationshipStatus): EdgeDashPattern {
  return isDashedRelationship(status)
    ? { dashSize: EDGE_DASH_PATTERN.dashPx, gapSize: EDGE_DASH_PATTERN.gapPx }
    : { dashSize: 0, gapSize: 0 };
}

export const NODE_SIZE_RANGE = {
  min: 6.5,
  max: 15,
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
  return kind === "person" ? getOwnBandColor(band) : ORGANIZATION_COLORS.stroke;
}

/** Opacidad base de aristas en el canvas v2. */
export function getEdgeOpacity(status: RelationshipStatus): number {
  return status === "active" ? 0.48 : 0.36;
}

/** Tamaño base de aristas (px de pantalla) y refuerzos de hover/foco. */
export const EDGE_SIZE = {
  active: 1.5,
  dashed: 1.25,
  hover: 2.3,
  focus: 2.1,
  attenuated: 1,
} as const;

/** Grosor y radios del glifo de persona / ficha de organización (GLSL). */
export const NODE_GLYPH = {
  ringWidthPx: 2.6,
  ringWidthMinUV: 0.14,
  ringWidthMaxUV: 0.34,
  dotRadiusPx: 2.1,
  dotRadiusMinUV: 0.19,
  dotRadiusMaxUV: 0.34,
  organizationBorderPx: 2.4,
  organizationBorderMinUV: 0.12,
  organizationBorderMaxUV: 0.3,
  organizationCardRadius: 0.24,
  organizationRuleHalfLength: 0.34,
  organizationRuleHalfThicknessPx: 1.1,
  organizationRuleMinUV: 0.075,
  organizationRuleMaxUV: 0.13,
} as const;
