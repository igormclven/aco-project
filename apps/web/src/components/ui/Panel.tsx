import { createElement, type HTMLAttributes } from "react";
import { cn } from "../../lib/cn";
import { type CardPadding, cardPaddingClasses } from "./Card";

export type PanelElement = "div" | "section" | "aside" | "article";
export type PanelTone = "paper" | "sunk" | "accent" | "highlight";

export interface PanelProps extends HTMLAttributes<HTMLElement> {
  as?: PanelElement;
  tone?: PanelTone;
  padding?: CardPadding;
}

const toneClasses: Record<PanelTone, string> = {
  paper: "border-rule bg-paper-raised",
  sunk: "border-rule bg-paper-sunk",
  accent: "border-accent/25 bg-accent-soft text-accent-strong",
  highlight: "border-highlight/30 bg-highlight-soft text-highlight-strong",
};

export function panelStyles({
  tone = "paper",
  padding = "md",
  className,
}: {
  tone?: PanelTone;
  padding?: CardPadding;
  className?: string;
} = {}): string {
  return cn("rounded-panel border", toneClasses[tone], cardPaddingClasses[padding], className);
}

/** Superficie plana y semántica para avisos, notas o bloques secundarios. */
export function Panel({
  as = "div",
  tone = "paper",
  padding = "md",
  className,
  ...props
}: PanelProps) {
  return createElement(as, { className: panelStyles({ tone, padding, className }), ...props });
}
