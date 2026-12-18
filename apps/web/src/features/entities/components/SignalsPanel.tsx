import type { Signal, SourcesArtifact } from "@aco/schema";
import { TriangleAlert } from "lucide-react";
import { useId } from "react";
import { Badge } from "../../../components/ui/Badge";
import { Panel } from "../../../components/ui/Panel";
import type { AsyncResource } from "../../../data";
import { cn } from "../../../lib/cn";
import { entitiesCopy } from "../copy";
import { SourceReferences } from "./SourceReferences";

export interface SignalsPanelProps {
  signals: readonly Signal[];
  sourcesResource: AsyncResource<SourcesArtifact>;
  className?: string;
}

/**
 * Bloque separado de señalamientos no verificados. Nunca se mezcla con casos ni
 * usa `danger` como color dominante; explica que no puntúan ni crean vínculos.
 */
export function SignalsPanel({ signals, sourcesResource, className }: SignalsPanelProps) {
  const headingId = useId();
  if (signals.length === 0) return null;

  return (
    <Panel
      as="section"
      tone="highlight"
      padding="lg"
      aria-labelledby={headingId}
      className={cn("relative overflow-hidden", className)}
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-highlight" />
      <div className="flex items-start gap-3.5 pl-1 sm:gap-4">
        <span
          aria-hidden="true"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-highlight/30 bg-paper-raised text-highlight-strong"
        >
          <TriangleAlert className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase">
            <span>{entitiesCopy.signals.eyebrow}</span>
            <span aria-hidden="true" className="h-px w-6 shrink-0 bg-highlight/50" />
          </p>
          <h2 id={headingId} className="mt-2 font-display text-2xl font-medium text-ink">
            {entitiesCopy.signals.title}
          </h2>
          <p className="mt-2 max-w-prose text-sm font-medium leading-relaxed text-highlight-strong">
            {entitiesCopy.signals.warning}
          </p>
        </div>
      </div>

      <ul className="mt-5 space-y-3 border-t border-highlight/25 pt-5">
        {signals.map((signal) => (
          <li
            key={signal.id}
            className="rounded-card border border-highlight/25 bg-paper-raised p-4 text-ink shadow-card sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="min-w-0 font-display text-lg font-medium text-ink">{signal.title}</h3>
              <Badge tone="highlight" className="shrink-0 px-2 py-0 text-[0.625rem]">
                {entitiesCopy.signals.badge}
              </Badge>
            </div>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
              {signal.description}
            </p>
            {signal.editorial.notes ? (
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                <span className="font-medium text-ink">
                  {entitiesCopy.signals.editorialNoteLabel}:
                </span>{" "}
                {signal.editorial.notes}
              </p>
            ) : null}
            <SourceReferences
              sourceIds={signal.sourceIds}
              sourcesResource={sourcesResource}
              label={entitiesCopy.signals.sourcesLabel}
              className="mt-3"
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
