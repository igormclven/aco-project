import type { Signal, SourcesArtifact } from "@aco/schema";
import { TriangleAlert } from "lucide-react";
import { useId } from "react";
import { Panel } from "../../../components/ui/Panel";
import type { AsyncResource } from "../../../data";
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
      className={className}
    >
      <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase">
        <TriangleAlert aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        {entitiesCopy.signals.eyebrow}
      </p>
      <h2 id={headingId} className="mt-2 font-display text-2xl font-medium text-ink">
        {entitiesCopy.signals.title}
      </h2>
      <p className="mt-3 max-w-prose text-sm font-medium leading-relaxed text-highlight-strong">
        {entitiesCopy.signals.warning}
      </p>

      <ul className="mt-5 space-y-4">
        {signals.map((signal) => (
          <li
            key={signal.id}
            className="rounded-card border border-highlight/25 bg-paper-raised p-4 text-ink shadow-card sm:p-5"
          >
            <h3 className="font-display text-lg font-medium text-ink">{signal.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{signal.description}</p>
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
