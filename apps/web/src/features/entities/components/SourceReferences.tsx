import type { Source, SourcesArtifact } from "@aco/schema";
import { useId } from "react";
import { Link } from "react-router-dom";
import { paths } from "../../../app/paths";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import { Panel } from "../../../components/ui/Panel";
import { SectionHeading } from "../../../components/ui/SectionHeading";
import type { AsyncResource } from "../../../data";
import { cn } from "../../../lib/cn";
import {
  SOURCE_TIER_LABELS,
  SOURCE_TIER_SHORT_LABELS,
  SOURCE_TYPE_LABELS,
} from "../../../lib/labels";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";
import { sortSourcesByTier, sourceTierBadgeTone, uniqueIds } from "../sources";
import { inlineLinkClass, strongLinkClass } from "./styles";

export interface SourceReferencesProps {
  sourceIds: readonly string[];
  sourcesResource: AsyncResource<SourcesArtifact>;
  label?: string;
  className?: string;
}

/**
 * Lista compacta de fuentes enlazadas a la ficha de cada fuente (`#/fuente/:id`).
 * Mientras carga muestra un placeholder; si falla degrada a enlaces por ID sin
 * tumbar la ficha.
 */
export function SourceReferences({
  sourceIds,
  sourcesResource,
  label,
  className,
}: SourceReferencesProps) {
  const ids = uniqueIds(sourceIds);
  if (ids.length === 0) return null;

  return (
    <div className={cn("text-sm leading-relaxed", className)}>
      {label ? <span className="mr-2 text-xs text-ink-muted">{label}:</span> : null}
      {sourcesResource.status === "loading" ? (
        <span className="text-xs text-ink-muted">{entitiesCopy.sources.loading}</span>
      ) : sourcesResource.status === "error" ? (
        <ul className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 align-middle">
          {ids.map((id) => (
            <li key={id} className="inline-flex items-center gap-1">
              <Link to={paths.source(id)} className={cn(inlineLinkClass, "text-xs")}>
                {id}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 align-middle">
          {ids.map((id) => {
            const source = sourcesResource.data[id];
            return (
              <li key={id} className="inline-flex flex-wrap items-center gap-1.5">
                <Link to={paths.source(id)} className={cn(inlineLinkClass, "text-sm")}>
                  {source?.title ?? id}
                </Link>
                {source ? (
                  <Badge
                    tone={sourceTierBadgeTone(source.tier)}
                    className="px-2 py-0 text-[0.6875rem] leading-4"
                  >
                    {SOURCE_TIER_SHORT_LABELS[source.tier]}
                  </Badge>
                ) : (
                  <Badge tone="neutral" className="px-2 py-0 text-[0.6875rem] leading-4">
                    {entitiesCopy.sources.missing}
                  </Badge>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export interface SourcesSectionProps {
  sourceIds: readonly string[];
  sourcesResource: AsyncResource<SourcesArtifact>;
  className?: string;
}

/** Lista única de fuentes de una ficha, ordenada por nivel A/B/C y título. */
export function SourcesSection({ sourceIds, sourcesResource, className }: SourcesSectionProps) {
  const headingId = useId();
  const ids = uniqueIds(sourceIds);

  return (
    <section aria-labelledby={headingId} className={className}>
      <SectionHeading
        id={headingId}
        as="h2"
        size="sm"
        eyebrow={entitiesCopy.sources.sectionEyebrow}
        title={entitiesCopy.sources.sectionTitle}
        description={entitiesCopy.sources.sectionDescription}
      />

      <div className="mt-5">
        {sourcesResource.status === "loading" ? (
          <div role="status" aria-live="polite" className="space-y-3">
            <p className="text-sm font-medium text-ink-muted">{entitiesCopy.sources.loading}</p>
            <div
              aria-hidden="true"
              className="overflow-hidden rounded-card border border-rule bg-paper-raised"
            >
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="space-y-2 border-b border-rule p-4 last:border-b-0 sm:p-5"
                >
                  <div className="h-4 w-2/3 max-w-sm rounded bg-paper-sunk" />
                  <div className="h-3 w-1/2 max-w-xs rounded bg-paper-sunk" />
                </div>
              ))}
            </div>
          </div>
        ) : sourcesResource.status === "error" ? (
          <Panel tone="sunk" padding="md" className="text-ink">
            <p role="alert" className="text-sm leading-relaxed text-ink">
              {entitiesCopy.sources.unavailable}
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
              {ids.map((id) => (
                <li key={id}>
                  <Link to={paths.source(id)} className={cn(inlineLinkClass, "text-sm")}>
                    {id}
                  </Link>
                </li>
              ))}
            </ul>
            <Button variant="secondary" size="sm" onClick={sourcesResource.retry} className="mt-4">
              {entitiesCopy.sources.retry}
            </Button>
          </Panel>
        ) : (
          <ResolvedSourceList sourceIds={ids} sources={sourcesResource.data} />
        )}
      </div>
    </section>
  );
}

function ResolvedSourceList({
  sourceIds,
  sources,
}: {
  sourceIds: readonly string[];
  sources: SourcesArtifact;
}) {
  const resolved: Source[] = [];
  const missingIds: string[] = [];
  for (const id of sourceIds) {
    const source = sources[id];
    if (source === undefined) {
      missingIds.push(id);
    } else {
      resolved.push(source);
    }
  }
  const sorted = sortSourcesByTier(resolved);
  const tierCounts = { A: 0, B: 0, C: 0 };
  for (const source of sorted) {
    tierCounts[source.tier] += 1;
  }

  if (sorted.length === 0 && missingIds.length === 0) {
    return <p className="text-sm text-ink-muted">{entitiesCopy.sources.empty}</p>;
  }

  return (
    <div>
      {sorted.length > 0 ? (
        <p className="text-xs text-ink-faint">
          {entitiesCopy.sources.countByTier(tierCounts.A, tierCounts.B, tierCounts.C)}
        </p>
      ) : null}
      <ol className="mt-3 divide-y divide-rule overflow-hidden rounded-card border border-rule bg-paper-raised shadow-card">
        {sorted.map((source) => (
          <li
            key={source.id}
            className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-5"
          >
            <div className="min-w-0">
              <Link to={paths.source(source.id)} className={cn(strongLinkClass, "text-base")}>
                {source.title}
              </Link>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                {source.publisher} · {SOURCE_TYPE_LABELS[source.type]} ·{" "}
                <time dateTime={source.publishedAt}>{formatIsoDate(source.publishedAt)}</time>
              </p>
            </div>
            <Badge
              tone={sourceTierBadgeTone(source.tier)}
              title={SOURCE_TIER_LABELS[source.tier]}
              className="shrink-0 self-start"
            >
              {SOURCE_TIER_SHORT_LABELS[source.tier]}
            </Badge>
          </li>
        ))}
        {missingIds.map((id) => (
          <li
            key={id}
            className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-5"
          >
            <Link
              to={paths.source(id)}
              className={cn(strongLinkClass, "break-all font-mono text-sm")}
            >
              {id}
            </Link>
            <Badge tone="neutral" className="shrink-0 self-start">
              {entitiesCopy.sources.missing}
            </Badge>
          </li>
        ))}
      </ol>
    </div>
  );
}
