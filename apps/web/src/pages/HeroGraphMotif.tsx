import type { OwnBand, RelationshipFamily, RelationshipStatus } from "@aco/schema";
import { useId } from "react";
import {
  FAMILY_COLORS,
  GRAPH_CANVAS_COLORS,
  isDashedRelationship,
  ORGANIZATION_COLORS,
  OWN_BAND_COLORS,
} from "../features/graph/palette";
import { copy } from "../i18n";
import { cn } from "../lib/cn";

export interface HeroGraphMotifProps {
  className?: string;
}

const CANVAS = GRAPH_CANVAS_COLORS;
const VIEW_WIDTH = 440;
const VIEW_HEIGHT = 350;
const FOCUS = { x: 206, y: 172 };

type MotifNode =
  | {
      kind: "person";
      id: string;
      x: number;
      y: number;
      r: number;
      band: OwnBand;
      focal?: boolean;
    }
  | {
      kind: "organization";
      id: string;
      x: number;
      y: number;
      w: number;
      h: number;
    };

type MotifNodeId = "p0" | "p1" | "p2" | "p3" | "p4" | "p5" | "p6" | "p7" | "o1" | "o2" | "o3";

interface MotifEdge {
  from: MotifNodeId;
  to: MotifNodeId;
  family: RelationshipFamily;
  status: RelationshipStatus;
  focal?: boolean;
}

const NODES: readonly MotifNode[] = [
  { kind: "person", id: "p0", x: 206, y: 172, r: 12, band: "high", focal: true },
  { kind: "person", id: "p1", x: 104, y: 82, r: 9.5, band: "medium" },
  { kind: "person", id: "p2", x: 356, y: 84, r: 9, band: "high" },
  { kind: "person", id: "p3", x: 392, y: 218, r: 8, band: "medium" },
  { kind: "person", id: "p4", x: 322, y: 282, r: 8.5, band: "critical" },
  { kind: "person", id: "p5", x: 146, y: 288, r: 7.5, band: "low" },
  { kind: "person", id: "p6", x: 58, y: 152, r: 8.5, band: "none" },
  { kind: "person", id: "p7", x: 224, y: 52, r: 7.5, band: "low" },
  { kind: "organization", id: "o1", x: 300, y: 138, w: 46, h: 34 },
  { kind: "organization", id: "o2", x: 86, y: 228, w: 44, h: 34 },
  { kind: "organization", id: "o3", x: 214, y: 298, w: 46, h: 34 },
];

const NODE_BY_ID = new Map<string, MotifNode>(NODES.map((node) => [node.id, node]));

const EDGES: readonly MotifEdge[] = [
  { from: "p0", to: "p1", family: "family", status: "active", focal: true },
  { from: "p0", to: "p7", family: "political", status: "active", focal: true },
  { from: "p0", to: "o1", family: "business", status: "active", focal: true },
  { from: "p0", to: "o3", family: "legal", status: "active", focal: true },
  { from: "p0", to: "p3", family: "family", status: "disputed", focal: true },
  { from: "p7", to: "o1", family: "political", status: "active" },
  { from: "o1", to: "p2", family: "business", status: "active" },
  { from: "p2", to: "p3", family: "political", status: "active" },
  { from: "p3", to: "p4", family: "business", status: "active" },
  { from: "o3", to: "p4", family: "legal", status: "active" },
  { from: "p5", to: "o3", family: "legal", status: "ended" },
  { from: "o2", to: "p5", family: "family", status: "active" },
  { from: "p6", to: "o2", family: "business", status: "disputed" },
  { from: "p6", to: "p1", family: "legal", status: "active" },
];

const ORBIT_TICKS = [0, 45, 90, 135, 180, 225, 270, 315] as const;
const OUTER_ORBIT_RADIUS = 98;
const INNER_ORBIT_RADIUS = 58;

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function polarPoint(cx: number, cy: number, radius: number, degrees: number) {
  const radians = (degrees * Math.PI) / 180;
  return {
    x: round(cx + radius * Math.cos(radians)),
    y: round(cy + radius * Math.sin(radians)),
  };
}

/** Recorta cada vínculo al borde de sus dos nodos para no atravesar sus formas. */
function trimmedSegment(from: MotifNode, to: MotifNode) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  const gap = 3.5;

  const boundary = (node: MotifNode) => {
    if (node.kind === "person") return node.r + gap;
    return Math.min((node.w / 2 + gap) / Math.abs(ux), (node.h / 2 + gap) / Math.abs(uy));
  };

  const start = boundary(from);
  const end = boundary(to);
  return {
    x1: round(from.x + ux * start),
    y1: round(from.y + uy * start),
    x2: round(to.x - ux * end),
    y2: round(to.y - uy * end),
  };
}

const LABEL_CARD = {
  x: 96,
  y: 162,
  width: 84,
  height: 38,
  fold: 10,
  radius: 4,
} as const;

const LABEL_CARD_PATH = [
  `M ${LABEL_CARD.x + LABEL_CARD.radius} ${LABEL_CARD.y}`,
  `H ${LABEL_CARD.x + LABEL_CARD.width - LABEL_CARD.fold}`,
  `L ${LABEL_CARD.x + LABEL_CARD.width} ${LABEL_CARD.y + LABEL_CARD.fold}`,
  `V ${LABEL_CARD.y + LABEL_CARD.height - LABEL_CARD.radius}`,
  `a ${LABEL_CARD.radius} ${LABEL_CARD.radius} 0 0 1 -${LABEL_CARD.radius} ${LABEL_CARD.radius}`,
  `H ${LABEL_CARD.x + LABEL_CARD.radius}`,
  `a ${LABEL_CARD.radius} ${LABEL_CARD.radius} 0 0 1 -${LABEL_CARD.radius} -${LABEL_CARD.radius}`,
  `V ${LABEL_CARD.y + LABEL_CARD.radius}`,
  `a ${LABEL_CARD.radius} ${LABEL_CARD.radius} 0 0 1 ${LABEL_CARD.radius} -${LABEL_CARD.radius}`,
  "Z",
].join(" ");

const LABEL_CARD_ANCHOR = { x: LABEL_CARD.x + LABEL_CARD.width, y: LABEL_CARD.y + 19 };
const LABEL_LEADER_END = (() => {
  const dx = LABEL_CARD_ANCHOR.x - FOCUS.x;
  const dy = LABEL_CARD_ANCHOR.y - FOCUS.y;
  const length = Math.hypot(dx, dy);
  const haloRadius = 21;
  return {
    x2: round(FOCUS.x + (dx / length) * haloRadius),
    y2: round(FOCUS.y + (dy / length) * haloRadius),
  };
})();

/**
 * Miniatura editorial del grafo v2: personas como círculos de papel con anillo
 * y punto de su banda de conducta propia, organizaciones como fichas ocres con
 * regla interior y vínculos finos del color de su familia (continuos si están
 * activos, discontinuos si están finalizados o disputados). Decorativa.
 */
export function HeroGraphMotif({ className }: HeroGraphMotifProps) {
  const rawId = useId();
  const gridId = `hero-grid-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const caption = copy.home.hero.motifLabel;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-graph-motif=""
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      className={cn("block h-auto w-full select-none", className)}
    >
      <defs>
        <pattern id={gridId} width="22" height="22" patternUnits="userSpaceOnUse">
          <path
            d="M 22 0 L 0 0 0 22"
            fill="none"
            stroke={CANVAS.rule}
            strokeOpacity="0.5"
            strokeWidth="0.6"
          />
        </pattern>
      </defs>

      {/* Papel y retícula editorial */}
      <rect width={VIEW_WIDTH} height={VIEW_HEIGHT} fill={CANVAS.background} />
      <rect width={VIEW_WIDTH} height={VIEW_HEIGHT} fill={`url(#${gridId})`} />

      {/* Órbitas punteadas y marcas de graduación alrededor del nodo focal */}
      <g fill="none" stroke={CANVAS.ruleStrong}>
        <circle
          cx={FOCUS.x}
          cy={FOCUS.y}
          r={INNER_ORBIT_RADIUS}
          strokeOpacity="0.32"
          strokeWidth="0.7"
          strokeDasharray="1.5 6"
        />
        <circle
          cx={FOCUS.x}
          cy={FOCUS.y}
          r={OUTER_ORBIT_RADIUS}
          strokeOpacity="0.38"
          strokeWidth="0.75"
          strokeDasharray="1.5 7"
        />
        {ORBIT_TICKS.map((angle) => {
          const inner = polarPoint(FOCUS.x, FOCUS.y, OUTER_ORBIT_RADIUS - 3, angle);
          const outer = polarPoint(FOCUS.x, FOCUS.y, OUTER_ORBIT_RADIUS + 3, angle);
          return (
            <line
              key={angle}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              strokeOpacity="0.55"
              strokeWidth="0.9"
              strokeLinecap="round"
            />
          );
        })}
      </g>

      {/* Marcas de registro y cruces de esquina */}
      <g
        fill="none"
        stroke={CANVAS.ruleStrong}
        strokeOpacity="0.7"
        strokeWidth="1"
        strokeLinecap="round"
      >
        <path d="M 18 30 V 18 H 30 M 422 18 H 410 V 30 M 18 320 V 332 H 30 M 422 332 H 410 V 320" />
      </g>
      <g
        fill="none"
        stroke={CANVAS.ruleStrong}
        strokeOpacity="0.5"
        strokeWidth="0.9"
        strokeLinecap="round"
      >
        <path d="M 220 16v8M 216 20h8M 220 326v8M 216 330h8" />
        <path d="M 16 175h8M 20 171v8M 416 175h8M 420 171v8" />
      </g>

      {/* Vínculos documentados: color por familia, continuo activo / discontinuo cerrado o disputado */}
      <g fill="none" strokeLinecap="round">
        {EDGES.map((edge) => {
          const from = NODE_BY_ID.get(edge.from);
          const to = NODE_BY_ID.get(edge.to);
          if (!from || !to) return null;
          const segment = trimmedSegment(from, to);
          const dashed = isDashedRelationship(edge.status);
          const focalActive = Boolean(edge.focal) && !dashed;
          const focalDashed = Boolean(edge.focal) && dashed;
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              x1={segment.x1}
              y1={segment.y1}
              x2={segment.x2}
              y2={segment.y2}
              stroke={FAMILY_COLORS[edge.family]}
              strokeWidth={focalActive ? 1.75 : focalDashed ? 1.55 : dashed ? 1.35 : 1.2}
              strokeOpacity={focalActive ? 0.9 : focalDashed ? 0.88 : dashed ? 0.78 : 0.52}
              strokeDasharray={dashed ? (focalDashed ? "4.5 4" : "4 4.5") : undefined}
            />
          );
        })}
      </g>

      {/* Halo del nodo seleccionado */}
      <g>
        <circle
          cx={FOCUS.x}
          cy={FOCUS.y}
          r="21"
          fill={CANVAS.accentSoft}
          fillOpacity="0.55"
          stroke={CANVAS.accent}
          strokeOpacity="0.45"
          strokeWidth="1"
        />
      </g>

      {/* Etiqueta tipo ficha del nodo focal, separada del grafo */}
      <g>
        <path
          d={LABEL_CARD_PATH}
          transform="translate(2 2.5)"
          fill={CANVAS.ink}
          fillOpacity="0.07"
        />
        <path
          d={LABEL_CARD_PATH}
          fill={CANVAS.labelBackdrop}
          stroke={CANVAS.ruleStrong}
          strokeOpacity="0.75"
          strokeWidth="0.9"
        />
        <path
          d={`M ${LABEL_CARD.x + LABEL_CARD.width - LABEL_CARD.fold} ${LABEL_CARD.y} L ${
            LABEL_CARD.x + LABEL_CARD.width
          } ${LABEL_CARD.y + LABEL_CARD.fold} H ${
            LABEL_CARD.x + LABEL_CARD.width - LABEL_CARD.fold
          } Z`}
          fill={CANVAS.paper}
          stroke={CANVAS.ruleStrong}
          strokeOpacity="0.6"
          strokeWidth="0.8"
          strokeLinejoin="round"
        />
        <line
          x1={LABEL_CARD_ANCHOR.x}
          y1={LABEL_CARD_ANCHOR.y}
          x2={LABEL_LEADER_END.x2}
          y2={LABEL_LEADER_END.y2}
          stroke={CANVAS.ruleStrong}
          strokeOpacity="0.7"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <text
          x={LABEL_CARD.x + 8}
          y={LABEL_CARD.y + 15}
          fill={CANVAS.inkMuted}
          fontSize="9.5"
          fontWeight="650"
          letterSpacing="0.09em"
          textRendering="geometricPrecision"
        >
          {caption}
        </text>
        <line
          x1={LABEL_CARD.x + 8}
          y1={LABEL_CARD.y + 22}
          x2={LABEL_CARD.x + 60}
          y2={LABEL_CARD.y + 22}
          stroke={CANVAS.ink}
          strokeOpacity="0.55"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1={LABEL_CARD.x + 8}
          y1={LABEL_CARD.y + 29}
          x2={LABEL_CARD.x + 42}
          y2={LABEL_CARD.y + 29}
          stroke={CANVAS.ink}
          strokeOpacity="0.3"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>

      {/* Organizaciones: ficha cuadrada redondeada ocre con regla interior */}
      <g>
        {NODES.filter((node) => node.kind === "organization").map((node) => (
          <g key={node.id}>
            <rect
              x={round(node.x - node.w / 2)}
              y={round(node.y - node.h / 2)}
              width={node.w}
              height={node.h}
              rx="7"
              fill={ORGANIZATION_COLORS.fill}
              stroke={ORGANIZATION_COLORS.stroke}
              strokeWidth="1.6"
            />
            <line
              x1={round(node.x - 7)}
              y1={node.y}
              x2={round(node.x + 7)}
              y2={node.y}
              stroke={ORGANIZATION_COLORS.tick}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        ))}
      </g>

      {/* Personas: círculo de papel con anillo y punto de su banda de conducta propia */}
      <g>
        {NODES.filter((node) => node.kind === "person").map((node) => {
          const color = OWN_BAND_COLORS[node.band];
          return (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r={node.r}
                fill={CANVAS.labelBackdrop}
                stroke={color}
                strokeWidth={node.focal ? 2 : 1.7}
              />
              <circle cx={node.x} cy={node.y} r={round(node.r * 0.25)} fill={color} />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
