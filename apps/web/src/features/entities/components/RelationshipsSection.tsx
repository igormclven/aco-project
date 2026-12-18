import type { EntitySummary, Relationship, SourcesArtifact } from "@aco/schema";
import { Info } from "lucide-react";
import { useId } from "react";
import { Link } from "react-router-dom";
import { paths } from "../../../app/paths";
import { Badge } from "../../../components/ui/Badge";
import { Card } from "../../../components/ui/Card";
import { Panel } from "../../../components/ui/Panel";
import { SectionHeading } from "../../../components/ui/SectionHeading";
import { StatusPill } from "../../../components/ui/StatusPill";
import type { AsyncResource } from "../../../data";
import {
  OWN_BAND_LABELS,
  RELATIONSHIP_STATUS_LABELS,
  RELATIONSHIP_TYPE_LABELS,
  SOURCE_TIER_SHORT_LABELS,
} from "../../../lib/labels";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";
import { bestTierForSourceIds, sourceTierBadgeTone } from "../sources";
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
        <ul className="mt-5 space-y-4">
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

            return (
              <Card as="li" key={relationship.id} padding="md">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h3 className="min-w-0 font-display text-lg font-medium leading-snug text-ink">
                    <span>{RELATIONSHIP_TYPE_LABELS[relationship.type]}</span>
                    <span aria-hidden="true" className="text-ink-faint">
                      {" · "}
                    </span>
                    <Link to={otherHref} className={strongLinkClass}>
                      {other.label}
                    </Link>
                  </h3>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <StatusPill tone={relationship.status === "active" ? "info" : "neutral"}>
                      {RELATIONSHIP_STATUS_LABELS[relationship.status]}
                    </StatusPill>
                    {bestTier ? (
                      <Badge tone={sourceTierBadgeTone(bestTier)}>
                        {SOURCE_TIER_SHORT_LABELS[bestTier]}
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {otherIsPerson ? (
                    other.ownScore !== undefined && otherBandLabel !== null ? (
                      <Badge tone="accent">
                        {entitiesCopy.relationships.otherPersonBand(other.ownScore, otherBandLabel)}
                      </Badge>
                    ) : (
                      <Badge tone="neutral">{entitiesCopy.relationships.otherPersonNoBand}</Badge>
                    )
                  ) : (
                    <Badge tone="neutral">{entitiesCopy.relationships.organizationNote}</Badge>
                  )}
                  {dates ? <span className="text-xs text-ink-muted">{dates}</span> : null}
                </div>

                {relationship.caseId ? (
                  <p className="mt-3 text-sm">
                    <Link to={paths.case(relationship.caseId)} className={inlineLinkClass}>
                      {entitiesCopy.relationships.relatedCase(relationship.caseId)}
                    </Link>
                  </p>
                ) : null}

                {relationship.summary ? (
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    {relationship.summary}
                  </p>
                ) : null}

                <SourceReferences
                  sourceIds={relationship.sourceIds}
                  sourcesResource={sourcesResource}
                  label={entitiesCopy.relationships.sourcesLabel}
                  className="mt-3"
                />
              </Card>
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
