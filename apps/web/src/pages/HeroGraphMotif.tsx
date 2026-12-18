import { useId } from "react";
import { cn } from "../lib/cn";

export interface HeroGraphMotifProps {
  className?: string;
}

/**
 * Composición esquemática y decorativa del grafo: persona (círculo),
 * organización (rectángulo redondeado), caso (rombo) y fuente (anillo).
 */
export function HeroGraphMotif({ className }: HeroGraphMotifProps) {
  const rawId = useId();
  const gridId = `hero-grid-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 420 340"
      className={cn("h-auto w-full", className)}
    >
      <defs>
        <pattern id={gridId} width="28" height="28" patternUnits="userSpaceOnUse">
          <path
            d="M 28 0 L 0 0 0 28"
            fill="none"
            stroke="var(--color-rule)"
            strokeOpacity="0.55"
            strokeWidth="0.75"
          />
        </pattern>
      </defs>

      <rect width="420" height="340" fill={`url(#${gridId})`} />

      {/* Órbita y marcas editoriales */}
      <circle
        cx="210"
        cy="168"
        r="118"
        fill="none"
        stroke="var(--color-rule-strong)"
        strokeOpacity="0.45"
        strokeDasharray="2 7"
      />
      <path
        d="M 20 20h8M 20 20v8M 400 20h-8M 400 20v8M 20 320h8M 20 320v-8M 400 320h-8M 400 320v-8"
        fill="none"
        stroke="var(--color-rule-strong)"
        strokeOpacity="0.7"
        strokeWidth="1"
      />

      {/* Vínculos documentados */}
      <g fill="none" strokeLinecap="round">
        <path
          d="M 52 188 L 210 168"
          stroke="var(--color-rule-strong)"
          strokeWidth="1.25"
          strokeDasharray="4 5"
        />
        <path
          d="M 368 282 L 210 168"
          stroke="var(--color-rule-strong)"
          strokeWidth="1.25"
          strokeDasharray="4 5"
        />
        <path d="M 96 92 L 210 168" stroke="var(--color-accent)" strokeWidth="1.5" />
        <path d="M 200 50 L 210 168" stroke="var(--color-accent)" strokeWidth="1.25" />
        <path d="M 336 118 L 210 168" stroke="var(--color-accent)" strokeWidth="1.5" />
        <path d="M 124 268 L 210 168" stroke="var(--color-highlight)" strokeWidth="1.5" />
        <path d="M 290 252 L 210 168" stroke="var(--color-accent)" strokeWidth="1.5" />
        <path d="M 96 92 L 200 50" stroke="var(--color-rule-strong)" strokeWidth="1.25" />
        <path d="M 336 118 L 290 252" stroke="var(--color-rule-strong)" strokeWidth="1.25" />
        <path
          d="M 124 268 L 290 252"
          stroke="var(--color-rule-strong)"
          strokeWidth="1.25"
          strokeDasharray="3 5"
        />
      </g>

      {/* Fuentes */}
      <g fill="var(--color-paper-raised)" stroke="var(--color-rule-strong)" strokeWidth="1.5">
        <circle cx="52" cy="188" r="6" />
        <circle cx="368" cy="282" r="6" />
      </g>
      <g fill="var(--color-rule-strong)">
        <circle cx="52" cy="188" r="1.5" />
        <circle cx="368" cy="282" r="1.5" />
      </g>

      {/* Organizaciones */}
      <g fill="var(--color-accent-soft)" stroke="var(--color-accent)" strokeWidth="1.5">
        <rect x="176" y="36" width="48" height="28" rx="6" />
        <rect x="262" y="236" width="56" height="32" rx="6" />
      </g>
      <g fill="none" stroke="var(--color-accent)" strokeOpacity="0.55" strokeWidth="1.25">
        <path d="M 188 50h24M 274 252h32" />
      </g>

      {/* Personas */}
      <g fill="var(--color-paper-raised)" stroke="var(--color-ink)" strokeWidth="1.5">
        <circle cx="96" cy="92" r="10" />
        <circle cx="336" cy="118" r="9" />
        <circle cx="124" cy="268" r="8" />
      </g>
      <g fill="var(--color-ink)">
        <circle cx="96" cy="92" r="2.5" />
        <circle cx="336" cy="118" r="2.25" />
        <circle cx="124" cy="268" r="2" />
      </g>

      {/* Caso central */}
      <circle
        cx="210"
        cy="168"
        r="28"
        fill="none"
        stroke="var(--color-highlight)"
        strokeOpacity="0.35"
      />
      <rect
        x="194"
        y="152"
        width="32"
        height="32"
        rx="4"
        transform="rotate(45 210 168)"
        fill="var(--color-highlight-soft)"
        stroke="var(--color-highlight)"
        strokeWidth="1.75"
      />
      <circle cx="210" cy="168" r="3" fill="var(--color-highlight)" />
    </svg>
  );
}
