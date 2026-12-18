import type { HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type StatusTone = "neutral" | "info" | "ok" | "warning" | "danger";

export interface StatusPillProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: StatusTone;
}

const toneClasses: Record<StatusTone, { pill: string; dot: string }> = {
  neutral: { pill: "border-rule bg-paper-sunk text-ink-muted", dot: "bg-ink-faint" },
  info: { pill: "border-accent/20 bg-accent-soft text-accent-strong", dot: "bg-accent" },
  ok: { pill: "border-ok/25 bg-ok-soft text-ok-strong", dot: "bg-ok" },
  warning: {
    pill: "border-highlight/25 bg-highlight-soft text-highlight-strong",
    dot: "bg-highlight",
  },
  danger: { pill: "border-danger/25 bg-danger-soft text-danger-strong", dot: "bg-danger" },
};

/**
 * Indicador de estado con punto de color y texto. El color nunca es la única
 * señal: el texto hijo siempre debe describir el estado.
 */
export function StatusPill({ tone = "neutral", className, children, ...props }: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-pill border px-3 py-1 text-xs font-medium leading-5",
        toneClasses[tone].pill,
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", toneClasses[tone].dot)}
      />
      {children}
    </span>
  );
}
