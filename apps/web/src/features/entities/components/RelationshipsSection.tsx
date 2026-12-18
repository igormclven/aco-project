import type { EntitySummary, Relationship, SourcesArtifact } from "@aco/schema";
import { ownBandForScore } from "@aco/scoring";
import { Info } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router-dom";
import { paths } from "../../../app/paths";
import { Badge } from "../../../components/ui/Badge";
import { Panel } from "../../../components/ui/Panel";
import { SectionHeading } from "../../../components/ui/SectionHeading";
import { StatusPill } from "../../../components/ui/StatusPill";
import type { AsyncResource } from "../../../data";
import {
  OWN_BAND_LABELS,
  RELATIONSHIP_STATUS_LABELS,
  RELATIONSHIP_TYPE_LABELS,
  SOURCE_TIER_LABELS,
  SOURCE_TIER_SHORT_LABELS,
} from "../../../lib/labels";
import { OWN_BAND_COLORS } from "../../graph/palette";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";
import { bestTierForSourceIds, sourceTierBadgeTone } from "../sources";
import { EntityGlyph } from "./EntityGlyphs";
import { SourceReferences } from "./SourceReferences";
import { inlineLinkClass, strongLinkClass } from "./styles";

export interface RelationshipListItem {
  relationship: Relationship;
  other: EntitySummary;
}

export interface RelationshipsSectionProps {
  items: readonly RelationshipListItem[];
  sourcesResource: AsyncResource<SourcesArtifact>;
  showFootnote?: boolean;
  className?: string;
}

function relationshipDates(relationship: Relationship): string | null {
  const start = relationship.startDate ? formatIsoDate(relationship.startDate) : undefined;
  const end = relationship.endDate ? formatIsoDate(relationship.endDate) : undefined;
  if (start && end) return entitiesCopy.common.dateRange(start, end);
  if (start) return entitiesCopy.common.dateSince(start);
  if (end) return entitiesCopy.common.dateUntil(end);
  return null;
}

/** Sección de vínculos documentados compartida por personas y organizaciones. */
export function RelationshipsSection({
  items,
  sourcesResource,
  showFootnote = false,
  className,
}: RelationshipsSectionProps) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={className}>
      <SectionHeading
        id={headingId}
        as="h2"
        size="sm"
        eyebrow={entitiesCopy.relationships.sectionEyebrow}
        title={entitiesCopy.relationships.title}
        description={entitiesCopy.relationships.description}
      />

      {items.length === 0 ? (
        <p className="mt-5 text-sm text-ink-muted">{entitiesCopy.relationships.empty}</p>
      ) : (
        <ul className="mt-5 grid gap-3 md:grid-cols-2">
          {items.map(({ relationship, other }) => {
            const otherHref =
              other.kind === "person" ? paths.person(other.id) : paths.organization(other.id);
            const dates = relationshipDates(relationship);
            const bestTier =
              sourcesResource.status === "ready"
                ? bestTierForSourceIds(relationship.sourceIds, sourcesResource.data)
                : null;
            const otherIsPerson = other.kind === "person";
            const otherBandLabel =
              other.ownBand !== undefined ? OWN_BAND_LABELS[other.ownBand] : null;
            const otherBand =
              other.ownBand ??
              (other.ownScore !== undefined ? ownBandForScore(other.ownScore) : undefined);

            return (
              <li
                key={relationship.id}
                className="h-full min-w-0 rounded-card border border-rule bg-paper-raised p-3.5 transition-colors hover:border-rule-strong"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-rule bg-paper"
                  >
                    <EntityGlyph kind={other.kind} band={other.ownBand} className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-medium leading-snug text-ink">
                      <Link to={otherHref} className={strongLinkClass}>
                        {other.label}
                      </Link>
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral" className="px-2 py-0.5 text-[0.6875rem]">
                        {RELATIONSHIP_TYPE_LABELS[relationship.type]}
                      </Badge>
                      <StatusPill
                        tone={relationship.status === "active" ? "info" : "neutral"}
                        className="gap-1.5 px-2 py-0.5 text-[0.6875rem]"
                      >
                        {RELATIONSHIP_STATUS_LABELS[relationship.status]}
                      </StatusPill>
                      {bestTier ? (
                        <Badge
                          tone={sourceTierBadgeTone(bestTier)}
                          title={SOURCE_TIER_LABELS[bestTier]}
                          className="px-2 py-0.5 text-[0.6875rem]"
                        >
                          {SOURCE_TIER_SHORT_LABELS[bestTier]}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-ink-muted">
                  {otherIsPerson ? (
                    other.ownScore !== undefined && otherBandLabel !== null ? (
                      <span className="inline-flex items-center gap-1.5 rounded-pill border border-accent/20 bg-accent-soft px-2 py-0.5 text-[0.6875rem] font-medium text-accent-strong">
                        {otherBand ? (
                          <span
                            aria-hidden="true"
                            className="size-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: OWN_BAND_COLORS[otherBand] }}
                          />
                        ) : null}
                        {entitiesCopy.relationships.otherPersonBand(other.ownScore, otherBandLabel)}
                      </span>
                    ) : (
                      <Badge tone="neutral" className="px-2 py-0.5 text-[0.6875rem]">
                        {entitiesCopy.relationships.otherPersonNoBand}
                      </Badge>
                    )
                  ) : (
                    <span className="text-[0.6875rem] leading-relaxed text-ink-muted">
                      {entitiesCopy.relationships.organizationNote}
                    </span>
                  )}
                  {dates ? <span className="text-[0.6875rem] text-ink-muted">{dates}</span> : null}
                </div>

                {relationship.caseId ? (
                  <p className="mt-2 text-xs">
                    <Link to={paths.case(relationship.caseId)} className={inlineLinkClass}>
                      {entitiesCopy.relationships.relatedCase(relationship.caseId)}
                    </Link>
                  </p>
                ) : null}

                {relationship.summary ? (
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                    {relationship.summary}
                  </p>
                ) : null}

                <SourceReferences
                  sourceIds={relationship.sourceIds}
                  sourcesResource={sourcesResource}
                  label={entitiesCopy.relationships.sourcesLabel}
                  className="mt-2.5"
                />
              </li>
            );
          })}
        </ul>
      )}

      {showFootnote ? (
        <Panel
          tone="accent"
          padding="sm"
          className="mt-5 flex items-start gap-3 text-sm leading-relaxed"
        >
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          <div>
            <p className="font-medium">{entitiesCopy.relationships.footnoteTitle}</p>
            <p className="mt-1">{entitiesCopy.relationships.footnote}</p>
          </div>
        </Panel>
      ) : null}
    </section>
  );
}
