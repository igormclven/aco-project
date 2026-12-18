import type { CaseDetail, CaseInvolvementItem, SourcesArtifact } from "@aco/schema";
import { ShieldCheck } from "lucide-react";
import { useId } from "react";
import { Link, useParams } from "react-router-dom";
import { paths } from "../../../app/paths";
import { usePageTitle } from "../../../app/usePageTitle";
import { Badge } from "../../../components/ui/Badge";
import { LinkButton } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Container } from "../../../components/ui/Container";
import { Panel } from "../../../components/ui/Panel";
import { SectionHeading } from "../../../components/ui/SectionHeading";
import type { AsyncResource } from "../../../data";
import { useBootstrap, useCaseDetail, useSources } from "../../../data";
import {
  ACT_TYPE_LABELS,
  CASE_STATUS_SHORT_DESCRIPTIONS,
  CASE_TYPE_LABELS,
  INVOLVEMENT_ROLE_LABELS,
  OWN_BAND_LABELS,
} from "../../../lib/labels";
import {
  CaseStatusPill,
  FactList,
  FormatDate,
  MetaRow,
  SeverityMeter,
} from "../components/Indicators";
import {
  Breadcrumbs,
  EntityErrorState,
  EntityLoadingState,
  EntityNotFoundState,
} from "../components/PageChrome";
import { SourceReferences, SourcesSection } from "../components/SourceReferences";
import { strongLinkClass } from "../components/styles";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";
import { isExoneratingStatus } from "../sources";

export function CasePage() {
  const { codigo } = useParams<"codigo">();

  if (!codigo) {
    return (
      <EntityNotFoundState
        eyebrow={entitiesCopy.case.eyebrow}
        title={entitiesCopy.missingId.title}
        description={entitiesCopy.missingId.description}
      />
    );
  }

  return <CaseView code={codigo} />;
}

function CaseView({ code }: { code: string }) {
  const detailResource = useCaseDetail(code);
  const sourcesResource = useSources();
  const bootstrapResource = useBootstrap();
  const pageTitle =
    detailResource.status === "ready"
      ? detailResource.data.case.title
      : entitiesCopy.case.fallbackTitle;
  usePageTitle(pageTitle);

  if (detailResource.status === "loading") {
    return (
      <EntityLoadingState
        eyebrow={entitiesCopy.case.eyebrow}
        label={entitiesCopy.loading.caseLabel}
      />
    );
  }

  if (detailResource.status === "error") {
    return (
      <EntityErrorState
        eyebrow={entitiesCopy.case.eyebrow}
        description={entitiesCopy.errors.caseDescription}
        detail={detailResource.error.message}
        onRetry={detailResource.retry}
      />
    );
  }

  const detail = detailResource.data;
  const caseItem = detail.case;
  const copy = entitiesCopy.case;
  const methodologyVersion =
    bootstrapResource.status === "ready"
      ? bootstrapResource.data.manifest.methodologyVersion
      : undefined;
  const asOf =
    bootstrapResource.status === "ready" ? bootstrapResource.data.manifest.dataset.asOf : undefined;

  return (
    <>
      <section className="border-b border-rule">
        <Container className="py-8 sm:py-10 lg:py-12">
          <Breadcrumbs
            items={[
              { label: entitiesCopy.common.home, to: paths.home },
              { label: entitiesCopy.common.explorer, to: paths.explorer },
              { label: entitiesCopy.common.case },
            ]}
          />
          <header className="mt-6 max-w-4xl">
            <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
              <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
              {copy.eyebrow}
            </p>
            <p className="mt-4">
              <Badge tone="neutral" className="font-mono text-xs tracking-wide">
                {caseItem.id}
              </Badge>
            </p>
            <h1 className="mt-3 font-display text-title font-medium text-ink">{caseItem.title}</h1>

            <div className="mt-5 flex flex-wrap items-start gap-3">
              <div className="flex shrink-0 flex-col items-start gap-1">
                <span className="text-xs text-ink-faint">{copy.globalStatusLabel}</span>
                <CaseStatusPill status={caseItem.status} />
              </div>
              <p className="min-w-0 flex-1 basis-64 text-sm leading-relaxed text-ink-muted">
                {CASE_STATUS_SHORT_DESCRIPTIONS[caseItem.status]}
              </p>
            </div>

            <p className="mt-5 max-w-prose text-base leading-relaxed text-ink-muted sm:text-lg">
              {caseItem.summary}
            </p>

            <Card padding="md" className="mt-6">
              <FactList
                items={[
                  {
                    label: copy.actTypeLabel,
                    value: ACT_TYPE_LABELS[caseItem.actType],
                  },
                  {
                    label: copy.caseTypeLabel,
                    value: CASE_TYPE_LABELS[caseItem.caseType],
                  },
                  {
                    label: copy.jurisdictionLabel,
                    value: caseItem.jurisdiction,
                  },
                  {
                    label: copy.openedAtLabel,
                    value: caseItem.openedAt ? (
                      <FormatDate value={caseItem.openedAt} />
                    ) : (
                      copy.openedAtMissing
                    ),
                  },
                  {
                    label: copy.statusDateLabel,
                    value: <FormatDate value={caseItem.statusDate} />,
                  },
                  {
                    label: copy.severityLabel,
                    value: <SeverityMeter severity={caseItem.severity} />,
                  },
                  ...(asOf
                    ? [
                        {
                          label: entitiesCopy.person.dataAsOfLabel,
                          value: <time dateTime={asOf}>{formatIsoDate(asOf)}</time>,
                        },
                      ]
                    : []),
                  ...(methodologyVersion
                    ? [
                        {
                          label: entitiesCopy.person.methodologyLabel,
                          value: `v${methodologyVersion}`,
                        },
                      ]
                    : []),
                ]}
              />
            </Card>
          </header>
        </Container>
      </section>

      <Container className="py-10 sm:py-12">
        <div className="max-w-4xl space-y-10">
          <ParticipationsSection detail={detail} sourcesResource={sourcesResource} />

          <ContributionPanel />

          <SourcesSection sourceIds={detail.sourceIds} sourcesResource={sourcesResource} />
        </div>
      </Container>
    </>
  );
}

function ParticipationsSection({
  detail,
  sourcesResource,
}: {
  detail: CaseDetail;
  sourcesResource: AsyncResource<SourcesArtifact>;
}) {
  const headingId = useId();
  const copy = entitiesCopy.case.participations;
  const globalStatus = detail.case.status;

  return (
    <section aria-labelledby={headingId}>
      <SectionHeading
        id={headingId}
        as="h2"
        size="sm"
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
      />

      {detail.involvements.length === 0 ? (
        <p className="mt-5 text-sm text-ink-muted">{copy.empty}</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {detail.involvements.map((involvement) => (
            <ParticipationCard
              key={involvement.personId}
              involvement={involvement}
              globalStatus={globalStatus}
              sourcesResource={sourcesResource}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ParticipationCard({
  involvement,
  globalStatus,
  sourcesResource,
}: {
  involvement: CaseInvolvementItem;
  globalStatus: CaseDetail["case"]["status"];
  sourcesResource: AsyncResource<SourcesArtifact>;
}) {
  const copy = entitiesCopy.case.participations;
  const exonerating = isExoneratingStatus(involvement.status);
  const differs = involvement.status !== globalStatus;

  return (
    <Card as="li" padding="md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-medium leading-snug text-ink">
            <Link to={paths.person(involvement.personId)} className={strongLinkClass}>
              {involvement.personName}
            </Link>
          </h3>
          <p className="mt-1 text-xs text-ink-muted">{involvement.personJurisdiction}</p>
        </div>
        <div className="shrink-0">
          {involvement.ownScore !== undefined && involvement.ownBand !== undefined ? (
            <Badge tone="accent">
              {copy.ownScoreLabel(involvement.ownScore, OWN_BAND_LABELS[involvement.ownBand])}
            </Badge>
          ) : (
            <Badge tone="neutral">{copy.ownScoreNone}</Badge>
          )}
        </div>
      </div>

      <MetaRow
        className="mt-3"
        items={[
          { label: copy.roleLabel, value: INVOLVEMENT_ROLE_LABELS[involvement.role] },
          {
            label: copy.statusLabel,
            value: <CaseStatusPill status={involvement.status} />,
          },
          {
            label: copy.statusDateLabel,
            value: <FormatDate value={involvement.statusDate} />,
          },
        ]}
      />

      {differs ? (
        <p className="mt-3 rounded-md border border-highlight/30 bg-highlight-soft px-3 py-2 text-xs leading-relaxed text-highlight-strong">
          {copy.differsNotice}
        </p>
      ) : null}

      {exonerating ? (
        <p className="mt-3 flex items-start gap-2 rounded-md border border-ok/25 bg-ok-soft px-3 py-2 text-sm font-medium leading-relaxed text-ok-strong">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          <span>{copy.exoneratingNotice}</span>
        </p>
      ) : null}

      {involvement.notes ? (
        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          <span className="font-medium text-ink">{copy.notesLabel}:</span> {involvement.notes}
        </p>
      ) : null}

      <SourceReferences
        sourceIds={involvement.sourceIds}
        sourcesResource={sourcesResource}
        label={copy.sourcesLabel}
        className="mt-3"
      />
    </Card>
  );
}

function ContributionPanel() {
  const headingId = useId();
  const copy = entitiesCopy.case;

  return (
    <Panel as="section" tone="accent" padding="lg" aria-labelledby={headingId}>
      <p className="text-eyebrow font-semibold uppercase">{copy.contributionEyebrow}</p>
      <h2 id={headingId} className="mt-2 font-display text-2xl font-medium">
        {copy.contributionTitle}
      </h2>
      <p className="mt-3 max-w-prose text-sm leading-relaxed">{copy.contributionText}</p>
      <LinkButton to={paths.methodology} variant="secondary" size="sm" className="mt-5">
        {copy.contributionLink}
      </LinkButton>
    </Panel>
  );
}
