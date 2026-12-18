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
import { ExposureAxisGlyph, OwnAxisGlyph } from "./EntityGlyphs";
import { CaseStatusPill } from "./Indicators";
import { inlineLinkClass, strongLinkClass } from "./styles";

interface BreakdownRow {
  label: string;
  value: string;
}

const OWN_THRESHOLDS = [0, 19, 44, 69, 100] as const;
const EXPOSURE_THRESHOLDS = [0, 19, 44, 100] as const;

function BreakdownList({ rows }: { rows: readonly BreakdownRow[] }) {
  return (
    <dl className="mt-3 grid gap-x-4 gap-y-2.5 rounded-md border border-rule/80 bg-paper p-3 text-xs sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="min-w-0">
          <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
            {row.label}
          </dt>
          <dd className="mt-0.5 break-words text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ContributionDetails({ rows }: { rows: readonly BreakdownRow[] }) {
  return (
    <details className="mt-2.5">
      <summary className="cursor-pointer rounded-sm text-xs font-medium text-accent-strong underline decoration-accent/40 underline-offset-4 marker:text-accent transition-colors hover:text-ink hover:decoration-ink">
        {entitiesCopy.axes.own.breakdownSummary}
      </summary>
      <BreakdownList rows={rows} />
    </details>
  );
}

function ScoreScale({
  score,
  tone,
  thresholds,
}: {
  score: number;
  tone: "accent" | "highlight";
  thresholds: readonly number[];
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const markerTranslate =
    clamped <= 0 ? "translate-x-0" : clamped >= 100 ? "-translate-x-full" : "-translate-x-1/2";
  return (
    <div aria-hidden="true" className="mt-4">
      <div className="relative h-2 rounded-pill bg-paper-sunk">
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-pill",
            tone === "accent" ? "bg-accent" : "bg-highlight",
          )}
          style={{ width: `${clamped}%` }}
        />
        {thresholds
          .filter((threshold) => threshold > 0 && threshold < 100)
          .map((threshold) => (
            <span
              key={threshold}
              className="absolute inset-y-0 w-px bg-paper-raised/80"
              style={{ left: `${threshold}%` }}
            />
          ))}
        <span
          className={cn(
            "absolute top-1/2 size-3 rounded-full border-2 border-paper-raised bg-ink",
            markerTranslate,
          )}
          style={{ left: `${clamped}%` }}
        />
      </div>
      <div className="relative mt-1.5 h-3.5 text-[0.625rem] font-medium tabular-nums text-ink-faint">
        {thresholds.map((threshold, index) => (
          <span
            key={threshold}
            className={cn(
              "absolute top-0",
              index === 0
                ? "translate-x-0"
                : index === thresholds.length - 1
                  ? "-translate-x-full"
                  : "-translate-x-1/2",
            )}
            style={{ left: `${threshold}%` }}
          >
            {threshold}
          </span>
        ))}
      </div>
    </div>
  );
}

function AxisHeader({
  headingId,
  tone,
  axisTag,
  title,
  glyph,
}: {
  headingId: string;
  tone: "accent" | "highlight";
  axisTag: string;
  title: string;
  glyph: "own" | "exposure";
}) {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-label",
            tone === "accent"
              ? "border-accent/20 bg-accent-soft text-accent-strong"
              : "border-highlight/25 bg-highlight-soft text-highlight-strong",
          )}
        >
          {glyph === "own" ? (
            <OwnAxisGlyph className="size-3.5" />
          ) : (
            <ExposureAxisGlyph className="size-3.5" />
          )}
          {axisTag}
        </span>
        <span aria-hidden="true" className="h-px min-w-4 flex-1 bg-rule" />
      </div>
      <h2 id={headingId} className="mt-3 font-display text-2xl font-medium text-ink">
        {title}
      </h2>
    </>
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
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <p
          className={cn(
            "flex items-baseline gap-2 font-display text-6xl font-normal leading-none tracking-tight sm:text-7xl",
            numberClass,
          )}
        >
          <span>{score}</span>
          <span className="font-sans text-xs font-medium tracking-wide text-ink-muted">
            {entitiesCopy.axes.own.scoreSuffix}
          </span>
        </p>
        <div className="flex flex-col items-start gap-1.5 pb-1">
          <Badge tone={tone}>{bandBadge}</Badge>
        </div>
      </div>
      <ScoreScale
        score={score}
        tone={tone}
        thresholds={tone === "accent" ? OWN_THRESHOLDS : EXPOSURE_THRESHOLDS}
      />
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{bandDescription}</p>
    </div>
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
      <AxisHeader
        headingId={headingId}
        tone="accent"
        axisTag={copy.axisTag}
        title={copy.title}
        glyph="own"
      />

      <ScoreDisplay
        score={ownConduct.score}
        bandBadge={OWN_BAND_LABELS[ownConduct.band]}
        bandDescription={OWN_BAND_DESCRIPTIONS[ownConduct.band]}
        tone="accent"
      />

      {ownConduct.dominantStatus !== "none" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule pt-3 text-xs text-ink-muted">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-faint">
            {copy.dominantStatusLabel}
          </span>
          <CaseStatusPill
            status={ownConduct.dominantStatus}
            className="px-2.5 py-0.5 text-[0.6875rem]"
          />
        </div>
      ) : null}

      <div className="mt-6 flex-1">
        {ownConduct.contributions.length > 0 ? (
          <>
            <h3 className="font-display text-lg font-medium text-ink">
              {copy.contributionsTitle(ownConduct.contributions.length)}
            </h3>
            <ul className="mt-1 divide-y divide-rule border-t border-rule">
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
                  <li key={`${contribution.caseId}-${contribution.status}`} className="py-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 font-mono text-[0.6875rem] text-ink-faint">
                        {contribution.caseId}
                      </p>
                      <span className="shrink-0 rounded-pill border border-accent/20 bg-accent-soft px-2.5 py-1 text-[0.6875rem] font-semibold tabular-nums text-accent-strong">
                        {copy.weight(formatWeight(contribution.weight))}
                      </span>
                    </div>
                    <h4 className="mt-1.5 font-display text-base font-medium leading-snug text-ink">
                      <Link to={paths.case(contribution.caseId)} className={strongLinkClass}>
                        {caseTitle}
                      </Link>
                    </h4>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <CaseStatusPill
                        status={contribution.status}
                        className="px-2.5 py-0.5 text-[0.6875rem]"
                      />
                      <Badge tone="neutral" className="px-2 py-0.5 text-[0.6875rem]">
                        {INVOLVEMENT_ROLE_LABELS[contribution.role]}
                      </Badge>
                      <Badge tone="neutral" className="px-2 py-0.5 text-[0.6875rem]">
                        {entitiesCopy.common.severity(contribution.severity)}
                      </Badge>
                    </div>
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
      <AxisHeader
        headingId={headingId}
        tone="highlight"
        axisTag={copy.axisTag}
        title={copy.title}
        glyph="exposure"
      />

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
            <ul className="mt-1 divide-y divide-rule border-t border-rule">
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
                    className="py-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="min-w-0 font-display text-base font-medium leading-snug text-ink">
                        <Link
                          to={paths.person(contribution.otherPersonId)}
                          className={strongLinkClass}
                        >
                          {otherLabel}
                        </Link>
                      </h4>
                      <span className="shrink-0 rounded-pill border border-highlight/25 bg-highlight-soft px-2.5 py-1 text-[0.6875rem] font-semibold tabular-nums text-highlight-strong">
                        {copy.weight(formatWeight(contribution.weight))}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="neutral" className="px-2 py-0.5 text-[0.6875rem]">
                        {RELATIONSHIP_TYPE_LABELS[contribution.relationshipType]}
                      </Badge>
                      <Badge tone="neutral" className="px-2 py-0.5 text-[0.6875rem]">
                        {RELATIONSHIP_STATUS_LABELS[contribution.relationshipStatus]}
                      </Badge>
                      <Badge tone="accent" className="px-2 py-0.5 text-[0.6875rem]">
                        {OWN_BAND_LABELS[otherBand]}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                      {entitiesCopy.relationships.otherPersonBand(
                        contribution.otherScore,
                        OWN_BAND_LABELS[otherBand],
                      )}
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
