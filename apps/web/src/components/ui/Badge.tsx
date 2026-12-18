import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type BadgeTone = "neutral" | "accent" | "highlight" | "ok" | "danger";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "border-rule bg-paper-sunk text-ink-muted",
  accent: "border-accent/20 bg-accent-soft text-accent-strong",
  highlight: "border-highlight/25 bg-highlight-soft text-highlight-strong",
  ok: "border-ok/25 bg-ok-soft text-ok-strong",
  danger: "border-danger/25 bg-danger-soft text-danger-strong",
};

/** Etiqueta breve para categorías, ejes o metadatos. */
export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-medium leading-5",
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}
