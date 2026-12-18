import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
}

/** Estado vacío o marcador de posición con jerarquía editorial sobria. */
export function EmptyState({
  title,
  description,
  icon,
  action,
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = headingLevel === 3 ? "h3" : "h2";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-panel border border-dashed border-rule-strong bg-paper-raised/70 px-6 py-12 text-center sm:px-10 sm:py-16",
        className,
      )}
    >
      {icon ? (
        <div
          aria-hidden="true"
          className="mb-5 flex size-12 items-center justify-center rounded-full border border-rule bg-paper text-accent"
        >
          {icon}
        </div>
      ) : null}
      <Heading className="font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
        {title}
      </Heading>
      {description ? (
        <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted sm:text-base">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">{action}</div>
      ) : null}
    </div>
  );
}
