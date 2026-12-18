import type { CaseSummary } from "@aco/schema";
import { Info } from "lucide-react";
import { useId } from "react";
import { Link, useParams } from "react-router-dom";
import { paths } from "../../../app/paths";
import { usePageTitle } from "../../../app/usePageTitle";
import { Badge } from "../../../components/ui/Badge";
import { Card } from "../../../components/ui/Card";
import { Container } from "../../../components/ui/Container";
import { Panel } from "../../../components/ui/Panel";
import { SectionHeading } from "../../../components/ui/SectionHeading";
import { useBootstrap, useOrganizationDetail, useSources } from "../../../data";
import { cn } from "../../../lib/cn";
import { ACT_TYPE_LABELS, CASE_TYPE_LABELS, ORGANIZATION_KIND_LABELS } from "../../../lib/labels";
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
import { inlineLinkClass, strongLinkClass } from "../components/styles";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";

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
          <header className="mt-6 max-w-4xl">
            <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
              <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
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

            <dl className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-rule pt-4 text-xs text-ink-muted">
              <div className="inline-flex items-baseline gap-1.5">
                <dt className="font-medium text-ink-faint">{entitiesCopy.person.idLabel}:</dt>
                <dd>
                  <code className="font-mono text-ink">{organization.id}</code>
                </dd>
              </div>
              <div className="inline-flex items-baseline gap-1.5">
                <dt className="font-medium text-ink-faint">
                  {entitiesCopy.organization.kindLabel}:
                </dt>
                <dd className="text-ink">{ORGANIZATION_KIND_LABELS[organization.kind]}</dd>
              </div>
              <div className="inline-flex items-baseline gap-1.5">
                <dt className="font-medium text-ink-faint">
                  {entitiesCopy.organization.jurisdictionLabel}:
                </dt>
                <dd className="text-ink">{organization.jurisdiction}</dd>
              </div>
              {asOf ? (
                <div className="inline-flex items-baseline gap-1.5">
                  <dt className="font-medium text-ink-faint">
                    {entitiesCopy.person.dataAsOfLabel}:
                  </dt>
                  <dd className="text-ink">
                    <time dateTime={asOf}>{formatIsoDate(asOf)}</time>
                  </dd>
                </div>
              ) : null}
              {methodologyVersion ? (
                <div className="inline-flex items-baseline gap-1.5">
                  <dt className="font-medium text-ink-faint">
                    {entitiesCopy.person.methodologyLabel}:
                  </dt>
                  <dd className="text-ink">v{methodologyVersion}</dd>
                </div>
              ) : null}
            </dl>

            <Panel
              tone="accent"
              padding="sm"
              className="mt-6 flex items-start gap-3 text-sm leading-relaxed"
            >
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              <p>{entitiesCopy.organization.noIndexNote}</p>
            </Panel>
          </header>
        </Container>
      </section>

      <Container className="py-10 sm:py-12">
        <div className="max-w-4xl space-y-10">
          <OrganizationCasesSection cases={detail.cases} />
          <RelationshipsSection
            items={detail.relationships}
            sourcesResource={sourcesResource}
            showFootnote
          />
          <SignalsPanel signals={detail.signals} sourcesResource={sourcesResource} />
          <SourcesSection sourceIds={detail.sourceIds} sourcesResource={sourcesResource} />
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
            <Card as="li" key={item.caseId} padding="md">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-ink-faint">
                    <Link
                      to={paths.case(item.caseId)}
                      className={cn(inlineLinkClass, "font-mono text-xs")}
                    >
                      {item.caseId}
                    </Link>
                  </p>
                  <h3 className="mt-1 font-display text-xl font-medium leading-snug text-ink">
                    <Link to={paths.case(item.caseId)} className={strongLinkClass}>
                      {item.title}
                    </Link>
                  </h3>
                </div>
                <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                  <span className="text-xs text-ink-faint">{copy.statusLabel}</span>
                  <CaseStatusPill status={item.status} />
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
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{item.summary}</p>
            </Card>
          ))}
        </ul>
      )}
    </section>
  );
}
