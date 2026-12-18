import { createElement, type HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type CardElement = "div" | "article" | "section" | "aside" | "li";
export type CardPadding = "none" | "sm" | "md" | "lg";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: CardElement;
  padding?: CardPadding;
}

export const cardPaddingClasses: Record<CardPadding, string> = {
  none: "",
  sm: "p-4 sm:p-5",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
};

export function cardStyles({
  padding = "md",
  className,
}: {
  padding?: CardPadding;
  className?: string;
} = {}): string {
  return cn(
    "rounded-card border border-rule bg-paper-raised shadow-card",
    cardPaddingClasses[padding],
    className,
  );
}

/** Superficie elevada para agrupar contenido relacionado. */
export function Card({ as = "div", padding = "md", className, ...props }: CardProps) {
  return createElement(as, { className: cardStyles({ padding, className }), ...props });
}
