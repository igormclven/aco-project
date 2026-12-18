import type { ReactNode } from "react";
import { cn } from "../../../lib/cn";

export interface IdentityFact {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

export interface IdentityCardProps {
  eyebrow: string;
  glyph?: ReactNode;
  facts: readonly IdentityFact[];
  children?: ReactNode;
  className?: string;
  tone?: "accent" | "highlight";
}

/**
 * Ficha de identidad editorial compartida por las cuatro fichas: marco fino,
 * filete superior del eje, sello glifo y metadatos en filas con reglas.
 */
export function IdentityCard({
  eyebrow,
  glyph,
  facts,
  children,
  className,
  tone = "accent",
}: IdentityCardProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-panel border border-rule bg-paper-raised shadow-card",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 top-0 h-1",
          tone === "accent" ? "bg-accent" : "bg-highlight",
        )}
      />
      <div className="p-5 pt-6">
        <div className="flex items-center justify-between gap-3 border-b border-rule pb-3">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint">
            {eyebrow}
          </p>
          {glyph ? (
            <span
              aria-hidden="true"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-rule bg-paper"
            >
              {glyph}
            </span>
          ) : null}
        </div>
        {facts.length > 0 ? (
          <dl className="divide-y divide-rule/70">
            {facts.map((fact) => (
              <div
                key={fact.label}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2.5"
              >
                <dt className="shrink-0 text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                  {fact.label}
                </dt>
                <dd
                  className={cn(
                    "min-w-0 break-words text-right text-sm leading-snug text-ink",
                    fact.mono && "font-mono text-xs",
                  )}
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {children}
      </div>
    </div>
  );
}
