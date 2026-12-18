import type { CaseDetail, CaseInvolvementItem, SourcesArtifact } from "@aco/schema";
import { FileText, ShieldCheck } from "lucide-react";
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
import { cn } from "../../../lib/cn";
import {
  ACT_TYPE_LABELS,
  CASE_STATUS_SHORT_DESCRIPTIONS,
  CASE_TYPE_LABELS,
  INVOLVEMENT_ROLE_LABELS,
  OWN_BAND_LABELS,
} from "../../../lib/labels";
import { OWN_BAND_COLORS } from "../../graph/palette";
import { IdentityCard } from "../components/IdentityCard";
import { CaseStatusPill, FormatDate, MetaRow, SeverityMeter } from "../components/Indicators";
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
import { caseStatusRailClass, isExoneratingStatus } from "../sources";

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
  const asOfFormatted = asOf ? formatIsoDate(asOf) : undefined;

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
          <header className="mt-6">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 lg:col-span-8">
                <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
                  <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
                  {copy.eyebrow}
                </p>
                <p className="mt-4">
                  <Badge
                    tone="neutral"
                    className="border-rule-strong/60 bg-paper-raised px-3 py-1 font-mono text-xs tracking-wide text-ink"
                  >
                    {caseItem.id}
                  </Badge>
                </p>
                <h1 className="mt-3 font-display text-title font-medium text-ink">
                  {caseItem.title}
                </h1>

                <div className="mt-5 flex flex-wrap items-start gap-3">
                  <div className="flex shrink-0 flex-col items-start gap-1">
                    <span className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-faint">
                      {copy.globalStatusLabel}
                    </span>
                    <CaseStatusPill status={caseItem.status} />
                  </div>
                  <p className="min-w-0 flex-1 basis-64 text-sm leading-relaxed text-ink-muted">
                    {CASE_STATUS_SHORT_DESCRIPTIONS[caseItem.status]}
                  </p>
                </div>

                <p className="mt-5 max-w-prose text-base leading-relaxed text-ink-muted sm:text-lg">
                  {caseItem.summary}
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-pill border border-rule bg-paper-raised px-2.5 py-1 text-xs text-ink">
                    <span className="text-[0.625rem] font-medium uppercase tracking-wide text-ink-faint">
                      {copy.actTypeLabel}
                    </span>
                    {ACT_TYPE_LABELS[caseItem.actType]}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-pill border border-rule bg-paper-raised px-2.5 py-1 text-xs text-ink">
                    <span className="text-[0.625rem] font-medium uppercase tracking-wide text-ink-faint">
                      {copy.caseTypeLabel}
                    </span>
                    {CASE_TYPE_LABELS[caseItem.caseType]}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-pill border border-rule bg-paper-raised px-2.5 py-1 text-xs text-ink">
                    <span className="text-[0.625rem] font-medium uppercase tracking-wide text-ink-faint">
                      {copy.jurisdictionLabel}
                    </span>
                    {caseItem.jurisdiction}
                  </span>
                </div>
              </div>

              <div className="min-w-0 lg:col-span-4">
                <IdentityCard
                  eyebrow={copy.dossierTitle}
                  glyph={<FileText aria-hidden="true" className="size-5" strokeWidth={1.75} />}
                  facts={[
                    {
                      label: copy.severityLabel,
                      value: <SeverityMeter severity={caseItem.severity} />,
                    },
                    ...(asOf && asOfFormatted
                      ? [
                          {
                            label: entitiesCopy.person.dataAsOfLabel,
                            value: <time dateTime={asOf}>{asOfFormatted}</time>,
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
                >
                  <div className="mt-4 border-t border-rule pt-3">
                    <ol className="relative space-y-3 border-l border-rule pl-4">
                      <li className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[1.22rem] top-1 size-2 rounded-full border border-accent bg-accent"
                        />
                        <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                          {copy.openedAtLabel}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-ink">
                          {caseItem.openedAt ? (
                            <FormatDate value={caseItem.openedAt} />
                          ) : (
                            copy.openedAtMissing
                          )}
                        </p>
                      </li>
                      <li className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[1.22rem] top-1 size-2 rounded-full border border-ink bg-ink"
                        />
                        <p className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                          {copy.statusDateLabel}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-ink">
                          <FormatDate value={caseItem.statusDate} />
                        </p>
                      </li>
                    </ol>
                  </div>
                </IdentityCard>
              </div>
            </div>
          </header>
        </Container>
      </section>

      <Container className="py-10 sm:py-12 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-1">
            <ParticipationsSection detail={detail} sourcesResource={sourcesResource} />
          </div>

          <aside className="min-w-0 lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1 lg:self-stretch">
            <div className="lg:sticky lg:top-24">
              <ContributionPanel />
            </div>
          </aside>

          <div className="min-w-0 lg:col-span-8 lg:col-start-1 lg:row-start-2">
            <SourcesSection sourceIds={detail.sourceIds} sourcesResource={sourcesResource} />
          </div>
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
    <Card
      as="li"
      padding="none"
      className={cn("relative overflow-hidden", exonerating && "border-ok/30")}
    >
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 w-1", caseStatusRailClass(involvement.status))}
      />
      <div className="p-4 pl-5 sm:p-5 sm:pl-6">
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
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: OWN_BAND_COLORS[involvement.ownBand] }}
                />
                <Badge tone="accent">
                  {copy.ownScoreLabel(involvement.ownScore, OWN_BAND_LABELS[involvement.ownBand])}
                </Badge>
              </span>
            ) : (
              <Badge tone="neutral">{copy.ownScoreNone}</Badge>
            )}
          </div>
        </div>

        <div className="mt-3 rounded-md border border-rule bg-paper p-3.5 sm:p-4">
          <MetaRow
            items={[
              { label: copy.roleLabel, value: INVOLVEMENT_ROLE_LABELS[involvement.role] },
              {
                label: copy.statusLabel,
                value: (
                  <CaseStatusPill
                    status={involvement.status}
                    className="px-2.5 py-0.5 text-[0.6875rem]"
                  />
                ),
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
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
                strokeWidth={1.75}
              />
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
        </div>
      </div>
    </Card>
  );
}

function ContributionPanel() {
  const headingId = useId();
  const copy = entitiesCopy.case;

  return (
    <Panel
      as="section"
      tone="accent"
      padding="lg"
      aria-labelledby={headingId}
      className="relative overflow-hidden"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
      <p className="text-eyebrow font-semibold uppercase">{copy.contributionEyebrow}</p>
      <h2 id={headingId} className="mt-2 font-display text-2xl font-medium">
        {copy.contributionTitle}
      </h2>
      <p className="mt-3 max-w-prose text-sm leading-relaxed">{copy.contributionText}</p>
      <div className="mt-4 border-t border-accent/20 pt-4">
        <LinkButton
          to={paths.methodology}
          variant="secondary"
          size="sm"
          className="w-full justify-center"
        >
          {copy.contributionLink}
        </LinkButton>
      </div>
    </Panel>
  );
}
