import type { OwnBand } from "@aco/schema";
import { cn } from "../../lib/cn";
import { GRAPH_CANVAS_COLORS, getOwnBandColor, ORGANIZATION_COLORS } from "./palette";

export interface GlyphProps {
  size?: number;
  className?: string;
}

export interface PersonGlyphProps extends GlyphProps {
  /** Color de la banda de conducta propia (anillo + punto). */
  color: string;
}

/** Glifo de persona v2: círculo de papel con anillo y punto interior. */
export function PersonGlyph({ color, size = 18, className }: PersonGlyphProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-glyph="person"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      className={cn("shrink-0", className)}
    >
      <circle
        cx="10"
        cy="10"
        r="7.6"
        fill={GRAPH_CANVAS_COLORS.labelBackdrop}
        stroke={color}
        strokeWidth="2.1"
      />
      <circle cx="10" cy="10" r="2.35" fill={color} />
    </svg>
  );
}

export interface BandGlyphProps extends GlyphProps {
  band: OwnBand | "all";
}

/** Glifo de persona para una banda de conducta propia (o "all" neutro). */
export function BandGlyph({ band, ...props }: BandGlyphProps) {
  const color = band === "all" ? GRAPH_CANVAS_COLORS.ruleStrong : getOwnBandColor(band);
  return <PersonGlyph color={color} {...props} />;
}

/** Glifo de organización v2: ficha ocre redondeada con regla interior. */
export function OrganizationGlyph({ size = 18, className }: GlyphProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-glyph="organization"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      className={cn("shrink-0", className)}
    >
      <rect
        x="2.6"
        y="2.6"
        width="14.8"
        height="14.8"
        rx="3.2"
        fill={ORGANIZATION_COLORS.fill}
        stroke={ORGANIZATION_COLORS.stroke}
        strokeWidth="1.9"
      />
      <line
        x1="6.6"
        y1="10"
        x2="13.4"
        y2="10"
        stroke={ORGANIZATION_COLORS.tick}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export interface EdgeLineGlyphProps {
  color: string;
  dashed?: boolean;
  /** Longitud total en px (ancho del viewBox). */
  length?: number;
  height?: number;
  strokeWidth?: number;
  className?: string;
}

/** Muestra de vínculo: línea continua (activo) o discontinua (finalizado/disputado). */
export function EdgeLineGlyph({
  color,
  dashed = false,
  length = 28,
  height = 10,
  strokeWidth = 1.7,
  className,
}: EdgeLineGlyphProps) {
  const midY = height / 2;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-glyph={dashed ? "edge-dashed" : "edge-active"}
      width={length}
      height={height}
      viewBox={`0 0 ${length} ${height}`}
      className={cn("shrink-0 overflow-visible", className)}
    >
      <line
        x1="1.5"
        y1={midY}
        x2={length - 1.5}
        y2={midY}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={dashed ? "3.6 3.2" : undefined}
      />
    </svg>
  );
}
