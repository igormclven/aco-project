import type { CaseSummary } from "@aco/schema";
import { Info } from "lucide-react";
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
import { useBootstrap, useOrganizationDetail, useSources } from "../../../data";
import { cn } from "../../../lib/cn";
import { ACT_TYPE_LABELS, CASE_TYPE_LABELS, ORGANIZATION_KIND_LABELS } from "../../../lib/labels";
import { OrganizationGlyph } from "../components/EntityGlyphs";
import { IdentityCard } from "../components/IdentityCard";
import { CaseStatusPill, FormatDate, MetaRow, SeverityMeter } from "../components/Indicators";
import {
  Breadcrumbs,
  EntityErrorState,
  EntityLoadingState,
  EntityNotFoundState,
} from "../components/PageChrome";
import { RelationshipsSection } from "../components/RelationshipsSection";
import { SignalsPanel } from "../components/SignalsPanel";
import { SourcesSection } from "../components/SourceReferences";
import { strongLinkClass } from "../components/styles";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";
import { caseStatusRailClass } from "../sources";

export function OrganizationPage() {
  const { id } = useParams<"id">();

  if (!id) {
    return (
      <EntityNotFoundState
        eyebrow={entitiesCopy.organization.eyebrow}
        title={entitiesCopy.missingId.title}
        description={entitiesCopy.missingId.description}
      />
    );
  }

  return <OrganizationView id={id} />;
}

function OrganizationView({ id }: { id: string }) {
  const detailResource = useOrganizationDetail(id);
  const sourcesResource = useSources();
  const bootstrapResource = useBootstrap();
  const pageTitle =
    detailResource.status === "ready"
      ? detailResource.data.organization.name
      : entitiesCopy.organization.fallbackTitle;
  usePageTitle(pageTitle);

  if (detailResource.status === "loading") {
    return (
      <EntityLoadingState
        eyebrow={entitiesCopy.organization.eyebrow}
        label={entitiesCopy.loading.organizationLabel}
      />
    );
  }

  if (detailResource.status === "error") {
    return (
      <EntityErrorState
        eyebrow={entitiesCopy.organization.eyebrow}
        description={entitiesCopy.errors.organizationDescription}
        detail={detailResource.error.message}
        onRetry={detailResource.retry}
      />
    );
  }

  const detail = detailResource.data;
  const { organization } = detail;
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
              { label: entitiesCopy.common.organization },
            ]}
          />
          <header className="mt-6">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 lg:col-span-8">
                <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-highlight">
                  <span aria-hidden="true" className="h-px w-6 shrink-0 bg-highlight" />
                  {entitiesCopy.organization.eyebrow}
                </p>
                <h1 className="mt-3 font-display text-title font-medium text-ink">
                  {organization.name}
                </h1>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{ORGANIZATION_KIND_LABELS[organization.kind]}</Badge>
                </div>
                <p className="mt-5 max-w-prose text-base leading-relaxed text-ink-muted sm:text-lg">
                  {organization.summary}
                </p>

                <Panel
                  tone="accent"
                  padding="sm"
                  className="mt-6 flex max-w-prose items-start gap-3 text-sm leading-relaxed"
                >
                  <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
                  <p>{entitiesCopy.organization.noIndexNote}</p>
                </Panel>
              </div>

              <div className="min-w-0 lg:col-span-4">
                <IdentityCard
                  eyebrow={entitiesCopy.organization.identityTitle}
                  glyph={<OrganizationGlyph className="size-5" />}
                  tone="highlight"
                  facts={[
                    { label: entitiesCopy.person.idLabel, value: organization.id, mono: true },
                    {
                      label: entitiesCopy.organization.jurisdictionLabel,
                      value: organization.jurisdiction,
                    },
                    ...(methodologyVersion
                      ? [
                          {
                            label: entitiesCopy.person.methodologyLabel,
                            value: `v${methodologyVersion}`,
                          },
                        ]
                      : []),
                    ...(asOf && asOfFormatted
                      ? [
                          {
                            label: entitiesCopy.person.dataAsOfLabel,
                            value: <time dateTime={asOf}>{asOfFormatted}</time>,
                          },
                        ]
                      : []),
                    {
                      label: entitiesCopy.person.sourcesCountLabel,
                      value: detail.sourceIds.length,
                    },
                  ]}
                />
              </div>
            </div>
          </header>
        </Container>
      </section>

      <Container className="py-10 sm:py-12 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 space-y-10 lg:col-span-8">
            <OrganizationCasesSection cases={detail.cases} />
            <RelationshipsSection
              items={detail.relationships}
              sourcesResource={sourcesResource}
              showFootnote
            />
            <SignalsPanel signals={detail.signals} sourcesResource={sourcesResource} />
            <SourcesSection sourceIds={detail.sourceIds} sourcesResource={sourcesResource} />
          </div>

          <aside
            aria-label={entitiesCopy.organization.sidebarLabel}
            className="lg:col-span-4 lg:self-stretch"
          >
            <div className="space-y-4 lg:sticky lg:top-24">
              <Panel tone="accent" padding="md" className="relative overflow-hidden">
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-accent" />
                <h2 className="font-display text-xl font-medium">
                  {entitiesCopy.organization.referenceTitle}
                </h2>
                {methodologyVersion ? (
                  <p className="mt-2 text-sm leading-relaxed">
                    {entitiesCopy.organization.referenceText(methodologyVersion, asOfFormatted)}
                  </p>
                ) : null}
                <LinkButton to={paths.methodology} variant="secondary" size="sm" className="mt-4">
                  {entitiesCopy.common.methodologyLink}
                </LinkButton>
              </Panel>

              <Card padding="md">
                <h2 className="font-display text-xl font-medium text-ink">
                  {entitiesCopy.organization.quickFactsTitle}
                </h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-rule pt-3">
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.organization.quickCases}
                    </dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-ink">
                      {detail.cases.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.organization.quickRelationships}
                    </dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-ink">
                      {detail.relationships.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.organization.quickSources}
                    </dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-ink">
                      {detail.sourceIds.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.organization.quickSignals}
                    </dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-ink">
                      {detail.signals.length}
                    </dd>
                  </div>
                </dl>
              </Card>
            </div>
          </aside>
        </div>
      </Container>
    </>
  );
}

function OrganizationCasesSection({ cases }: { cases: readonly CaseSummary[] }) {
  const headingId = useId();
  const copy = entitiesCopy.organization.cases;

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

      {cases.length === 0 ? (
        <div className="mt-5 text-sm text-ink-muted">
          <p>{copy.empty}</p>
          <p className="mt-1 text-xs">{copy.emptyDetail}</p>
        </div>
      ) : (
        <ul className="mt-5 space-y-4">
          {cases.map((item) => (
            <Card as="li" key={item.caseId} padding="none" className="relative overflow-hidden">
              <span
                aria-hidden="true"
                className={cn("absolute inset-y-0 left-0 w-1", caseStatusRailClass(item.status))}
              />
              <div className="p-4 pl-5 sm:p-5 sm:pl-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <p>
                      <Link
                        to={paths.case(item.caseId)}
                        className="inline-flex items-center rounded-sm border border-rule bg-paper-sunk px-2 py-0.5 font-mono text-[0.6875rem] text-ink-muted transition-colors hover:border-rule-strong hover:text-ink"
                      >
                        {item.caseId}
                      </Link>
                    </p>
                    <h3 className="mt-2 font-display text-xl font-medium leading-snug text-ink">
                      <Link to={paths.case(item.caseId)} className={strongLinkClass}>
                        {item.title}
                      </Link>
                    </h3>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                    <span className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {copy.statusLabel}
                    </span>
                    <CaseStatusPill
                      status={item.status}
                      className="px-2.5 py-0.5 text-[0.6875rem]"
                    />
                  </div>
                </div>

                <MetaRow
                  className="mt-3"
                  items={[
                    { label: copy.actTypeLabel, value: ACT_TYPE_LABELS[item.actType] },
                    { label: copy.caseTypeLabel, value: CASE_TYPE_LABELS[item.caseType] },
                    { label: copy.jurisdictionLabel, value: item.jurisdiction },
                    {
                      label: copy.statusDateLabel,
                      value: <FormatDate value={item.statusDate} />,
                    },
                  ]}
                />
                <div className="mt-2">
                  <SeverityMeter severity={item.severity} />
                </div>
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted">
                  {item.summary}
                </p>
              </div>
            </Card>
          ))}
        </ul>
      )}
    </section>
  );
}
