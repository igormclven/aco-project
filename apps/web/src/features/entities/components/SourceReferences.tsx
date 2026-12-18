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
import {
  SOURCE_TIER_SURFACE_CLASSES,
  sortSourcesByTier,
  sourceTierBadgeTone,
  uniqueIds,
} from "../sources";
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
    <div className={cn("text-xs leading-relaxed", className)}>
      {label ? (
        <span className="mr-1.5 text-[0.6875rem] font-medium text-ink-faint">{label}:</span>
      ) : null}
      {sourcesResource.status === "loading" ? (
        <span className="text-[0.6875rem] text-ink-muted">{entitiesCopy.sources.loading}</span>
      ) : sourcesResource.status === "error" ? (
        <ul className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 align-middle">
          {ids.map((id) => (
            <li key={id} className="inline-flex items-center gap-1">
              <Link to={paths.source(id)} className={cn(inlineLinkClass, "text-xs")}>
                {id}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 align-middle">
          {ids.map((id) => {
            const source = sourcesResource.data[id];
            return (
              <li key={id} className="inline-flex flex-wrap items-center gap-1 align-middle">
                <Link to={paths.source(id)} className={cn(inlineLinkClass, "text-xs")}>
                  {source?.title ?? id}
                </Link>
                {source ? (
                  <Badge
                    tone={sourceTierBadgeTone(source.tier)}
                    title={SOURCE_TIER_LABELS[source.tier]}
                    className="px-1.5 py-0 text-[0.625rem] font-semibold leading-4"
                  >
                    {SOURCE_TIER_SHORT_LABELS[source.tier]}
                  </Badge>
                ) : (
                  <Badge
                    tone="neutral"
                    className="px-1.5 py-0 text-[0.625rem] font-semibold leading-4"
                  >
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
              className="grid gap-x-6 rounded-card border border-rule bg-paper-raised p-4 shadow-card sm:grid-cols-2"
            >
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <div key={row} className="space-y-2 border-b border-rule/70 py-3">
                  <div className="h-3.5 w-4/5 rounded bg-paper-sunk" />
                  <div className="h-2.5 w-3/5 rounded bg-paper-sunk" />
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
        <p className="text-[0.6875rem] font-medium tracking-wide text-ink-muted">
          {entitiesCopy.sources.countByTier(tierCounts.A, tierCounts.B, tierCounts.C)}
        </p>
      ) : null}
      <ol className="mt-2 grid gap-x-6 border-t border-rule sm:grid-cols-2">
        {sorted.map((source) => (
          <li
            key={source.id}
            className="flex min-w-0 items-start gap-2.5 border-b border-rule/80 py-2.5"
          >
            <span
              title={SOURCE_TIER_LABELS[source.tier]}
              className={cn(
                "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border font-mono text-[0.625rem] font-semibold leading-none",
                SOURCE_TIER_SURFACE_CLASSES[source.tier].seal,
              )}
            >
              <span aria-hidden="true">{source.tier}</span>
              <span className="sr-only">{SOURCE_TIER_SHORT_LABELS[source.tier]}</span>
            </span>
            <div className="min-w-0">
              <Link to={paths.source(source.id)} className={cn(strongLinkClass, "text-sm")}>
                {source.title}
              </Link>
              <p className="mt-0.5 text-[0.6875rem] leading-relaxed text-ink-muted">
                {source.publisher} · {SOURCE_TYPE_LABELS[source.type]} ·{" "}
                <time dateTime={source.publishedAt}>{formatIsoDate(source.publishedAt)}</time>
              </p>
            </div>
          </li>
        ))}
        {missingIds.map((id) => (
          <li key={id} className="flex min-w-0 items-start gap-2.5 border-b border-rule/80 py-2.5">
            <span
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 rounded-md border border-rule bg-paper-sunk"
            />
            <div className="min-w-0">
              <Link
                to={paths.source(id)}
                className={cn(strongLinkClass, "break-all font-mono text-sm")}
              >
                {id}
              </Link>
              <p className="mt-0.5">
                <Badge tone="neutral" className="px-2 py-0 text-[0.6875rem]">
                  {entitiesCopy.sources.missing}
                </Badge>
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
