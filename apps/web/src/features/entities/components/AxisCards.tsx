import type { PersonDetail } from "@aco/schema";
import { NETWORK_WEIGHT_CAP, OWN_WEIGHT_CAP, ownBandForScore } from "@aco/scoring";
import { useId } from "react";
import { Link } from "react-router-dom";
import { paths } from "../../../app/paths";
import { Badge } from "../../../components/ui/Badge";
import { Card } from "../../../components/ui/Card";
import { Panel } from "../../../components/ui/Panel";
import { cn } from "../../../lib/cn";
import {
  CASE_STATUS_LABELS,
  EXPOSURE_BAND_DESCRIPTIONS,
  EXPOSURE_BAND_LABELS,
  INVOLVEMENT_ROLE_LABELS,
  OWN_BAND_DESCRIPTIONS,
  OWN_BAND_LABELS,
  RELATIONSHIP_STATUS_LABELS,
  RELATIONSHIP_TYPE_LABELS,
  SOURCE_TIER_SHORT_LABELS,
} from "../../../lib/labels";
import { entitiesCopy } from "../copy";
import { formatDecimal, formatIsoDate, formatWeight } from "../formatters";
import { CaseStatusPill } from "./Indicators";
import { inlineLinkClass, strongLinkClass } from "./styles";

interface BreakdownRow {
  label: string;
  value: string;
}

function BreakdownList({ rows }: { rows: readonly BreakdownRow[] }) {
  return (
    <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="rounded-md bg-paper-raised px-2.5 py-2">
          <dt className="font-medium text-ink-muted">{row.label}</dt>
          <dd className="mt-0.5 text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ContributionDetails({ rows }: { rows: readonly BreakdownRow[] }) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer rounded-sm text-sm font-medium text-accent-strong underline decoration-accent/40 underline-offset-2 transition-colors hover:text-ink hover:decoration-ink">
        {entitiesCopy.axes.own.breakdownSummary}
      </summary>
      <BreakdownList rows={rows} />
    </details>
  );
}

function ScoreDisplay({
  score,
  bandBadge,
  bandDescription,
  tone,
}: {
  score: number;
  bandBadge: string;
  bandDescription: string;
  tone: "accent" | "highlight";
}) {
  const numberClass = tone === "accent" ? "text-accent-strong" : "text-highlight-strong";
  const barClass = tone === "accent" ? "bg-accent" : "bg-highlight";
  return (
    <>
      <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-2">
        <p
          className={cn(
            "flex items-baseline gap-1.5 font-display text-5xl font-medium leading-none sm:text-6xl",
            numberClass,
          )}
        >
          <span>{score}</span>
          <span className="font-sans text-sm font-medium text-ink-muted">
            {entitiesCopy.axes.own.scoreSuffix}
          </span>
        </p>
        <Badge tone={tone}>{bandBadge}</Badge>
      </div>
      <div
        aria-hidden="true"
        className="mt-4 h-1.5 w-full overflow-hidden rounded-pill bg-paper-sunk"
      >
        <div className={cn("h-full rounded-pill", barClass)} style={{ width: `${score}%` }} />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{bandDescription}</p>
    </>
  );
}

export function OwnConductCard({ detail }: { detail: PersonDetail }) {
  const headingId = useId();
  const { profile, cases } = detail;
  const { ownConduct } = profile;
  const copy = entitiesCopy.axes.own;
  const caseById = new Map(cases.map((item) => [item.caseId, item]));

  return (
    <Card
      as="article"
      padding="lg"
      aria-labelledby={headingId}
      className="relative flex flex-col overflow-hidden"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
      <p className="text-eyebrow font-semibold uppercase text-accent">{copy.eyebrow}</p>
      <h2 id={headingId} className="mt-2 font-display text-2xl font-medium text-ink">
        {copy.title}
      </h2>

      <ScoreDisplay
        score={ownConduct.score}
        bandBadge={OWN_BAND_LABELS[ownConduct.band]}
        bandDescription={OWN_BAND_DESCRIPTIONS[ownConduct.band]}
        tone="accent"
      />

      {ownConduct.dominantStatus !== "none" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <span>{copy.dominantStatusLabel}:</span>
          <CaseStatusPill status={ownConduct.dominantStatus} />
        </div>
      ) : null}

      <div className="mt-6 flex-1">
        {ownConduct.contributions.length > 0 ? (
          <>
            <h3 className="font-display text-lg font-medium text-ink">
              {copy.contributionsTitle(ownConduct.contributions.length)}
            </h3>
            <ul className="mt-3 space-y-3">
              {ownConduct.contributions.map((contribution) => {
                const caseTitle = caseById.get(contribution.caseId)?.title ?? contribution.caseId;
                const rows: BreakdownRow[] = [
                  {
                    label: copy.factorStatus,
                    value: `${CASE_STATUS_LABELS[contribution.status]} · factor ${formatDecimal(contribution.factors.status, 2)}`,
                  },
                  {
                    label: copy.factorRole,
                    value: `${INVOLVEMENT_ROLE_LABELS[contribution.role]} · factor ${formatDecimal(contribution.factors.role, 2)}`,
                  },
                  {
                    label: copy.factorSeverity,
                    value: `${entitiesCopy.common.severity(contribution.severity)} · factor ${formatDecimal(contribution.factors.severity, 2)}`,
                  },
                  {
                    label: copy.factorSource,
                    value: `${SOURCE_TIER_SHORT_LABELS[contribution.sourceTier]} · factor ${formatDecimal(contribution.factors.source, 2)}`,
                  },
                  {
                    label: copy.factorRecency,
                    value: copy.recencyDetail(
                      formatDecimal(contribution.ageYears, 1),
                      formatDecimal(contribution.factors.recency, 3),
                    ),
                  },
                  {
                    label: copy.factorCap,
                    value: formatDecimal(OWN_WEIGHT_CAP, 2),
                  },
                  {
                    label: copy.factorWeight,
                    value: copy.weightDetail(formatWeight(contribution.weight)),
                  },
                  {
                    label: copy.factorDate,
                    value: formatIsoDate(contribution.statusDate),
                  },
                ];
                return (
                  <li
                    key={`${contribution.caseId}-${contribution.status}`}
                    className="rounded-card border border-rule bg-paper p-4"
                  >
                    <p className="font-mono text-xs text-ink-faint">{contribution.caseId}</p>
                    <h4 className="mt-1 font-display text-lg font-medium leading-snug text-ink">
                      <Link to={paths.case(contribution.caseId)} className={strongLinkClass}>
                        {caseTitle}
                      </Link>
                    </h4>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <CaseStatusPill status={contribution.status} />
                      <Badge tone="neutral">{INVOLVEMENT_ROLE_LABELS[contribution.role]}</Badge>
                      <Badge tone="neutral">
                        {entitiesCopy.common.severity(contribution.severity)}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs font-medium text-ink-muted">
                      {copy.weight(formatWeight(contribution.weight))}
                    </p>
                    <ContributionDetails rows={rows} />
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="rounded-card border border-dashed border-rule-strong bg-paper px-4 py-5 text-sm leading-relaxed text-ink-muted">
            <p className="font-medium text-ink">{copy.emptyTitle}</p>
            {ownConduct.excludedCount > 0 ? (
              <p className="mt-2">{copy.excludedNote(ownConduct.excludedCount)}</p>
            ) : null}
          </div>
        )}

        {ownConduct.contributions.length > 0 && ownConduct.excludedCount > 0 ? (
          <p className="mt-4 text-xs leading-relaxed text-ink-muted">
            {copy.excludedNote(ownConduct.excludedCount)}
          </p>
        ) : null}

        <p className="mt-4 border-t border-rule pt-3 text-xs leading-relaxed text-ink-muted">
          {copy.saturationNote}{" "}
          <Link to={paths.methodology} className={cn(inlineLinkClass, "text-xs")}>
            {copy.methodologyLink}
          </Link>
        </p>
      </div>
    </Card>
  );
}

export function NetworkExposureCard({ detail }: { detail: PersonDetail }) {
  const headingId = useId();
  const { profile, relationships } = detail;
  const { networkExposure } = profile;
  const copy = entitiesCopy.axes.exposure;
  const otherByPersonId = new Map(relationships.map((item) => [item.other.id, item.other]));

  return (
    <Card
      as="article"
      padding="lg"
      aria-labelledby={headingId}
      className="relative flex flex-col overflow-hidden"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-highlight" />
      <p className="text-eyebrow font-semibold uppercase text-highlight">{copy.eyebrow}</p>
      <h2 id={headingId} className="mt-2 font-display text-2xl font-medium text-ink">
        {copy.title}
      </h2>

      <ScoreDisplay
        score={networkExposure.score}
        bandBadge={EXPOSURE_BAND_LABELS[networkExposure.band]}
        bandDescription={EXPOSURE_BAND_DESCRIPTIONS[networkExposure.band]}
        tone="highlight"
      />

      <Panel tone="highlight" padding="sm" className="mt-4 text-xs leading-relaxed">
        {copy.disclaimer}
      </Panel>

      <div className="mt-6 flex-1">
        {networkExposure.contributions.length > 0 ? (
          <>
            <h3 className="font-display text-lg font-medium text-ink">
              {copy.contributionsTitle(networkExposure.contributions.length)}
            </h3>
            <ul className="mt-3 space-y-3">
              {networkExposure.contributions.map((contribution) => {
                const other = otherByPersonId.get(contribution.otherPersonId);
                const otherLabel = other?.label ?? contribution.otherPersonId;
                const otherBand = other?.ownBand ?? ownBandForScore(contribution.otherScore);
                const rows: BreakdownRow[] = [
                  {
                    label: copy.factorRelationshipType,
                    value: `${RELATIONSHIP_TYPE_LABELS[contribution.relationshipType]} · factor ${formatDecimal(contribution.factors.relationshipType, 2)}`,
                  },
                  {
                    label: copy.factorOtherConduct,
                    value: copy.factorOtherConductDetail(
                      contribution.otherScore,
                      formatDecimal(contribution.factors.otherConduct, 2),
                    ),
                  },
                  {
                    label: copy.factorSource,
                    value: `${SOURCE_TIER_SHORT_LABELS[contribution.sourceTier]} · factor ${formatDecimal(contribution.factors.source, 2)}`,
                  },
                  {
                    label: copy.factorRelationshipStatus,
                    value: `${RELATIONSHIP_STATUS_LABELS[contribution.relationshipStatus]} · factor ${formatDecimal(contribution.factors.relationshipStatus, 2)}`,
                  },
                  {
                    label: copy.factorCap,
                    value: formatDecimal(NETWORK_WEIGHT_CAP, 2),
                  },
                  {
                    label: copy.factorWeight,
                    value: formatWeight(contribution.weight),
                  },
                ];
                return (
                  <li
                    key={`${contribution.relationshipId}-${contribution.otherPersonId}`}
                    className="rounded-card border border-rule bg-paper p-4"
                  >
                    <h4 className="font-display text-lg font-medium leading-snug text-ink">
                      <Link
                        to={paths.person(contribution.otherPersonId)}
                        className={strongLinkClass}
                      >
                        {otherLabel}
                      </Link>
                    </h4>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Badge tone="neutral">
                        {RELATIONSHIP_TYPE_LABELS[contribution.relationshipType]}
                      </Badge>
                      <Badge tone="neutral">
                        {RELATIONSHIP_STATUS_LABELS[contribution.relationshipStatus]}
                      </Badge>
                      <Badge tone="accent">{OWN_BAND_LABELS[otherBand]}</Badge>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                      {entitiesCopy.relationships.otherPersonBand(
                        contribution.otherScore,
                        OWN_BAND_LABELS[otherBand],
                      )}
                    </p>
                    <p className="mt-1 text-xs font-medium text-ink-muted">
                      {copy.weight(formatWeight(contribution.weight))}
                    </p>
                    <ContributionDetails rows={rows} />
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="rounded-card border border-dashed border-rule-strong bg-paper px-4 py-5 text-sm leading-relaxed text-ink-muted">
            <p className="font-medium text-ink">{copy.emptyTitle}</p>
            <p className="mt-2">{copy.emptyDescription}</p>
          </div>
        )}

        <p className="mt-4 border-t border-rule pt-3 text-xs leading-relaxed text-ink-muted">
          <Link to={paths.methodology} className={cn(inlineLinkClass, "text-xs")}>
            {copy.methodologyLink}
          </Link>
        </p>
      </div>
    </Card>
  );
}
