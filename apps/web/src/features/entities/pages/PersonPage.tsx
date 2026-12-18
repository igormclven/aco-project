import type { PersonCaseInvolvement, PersonDetail, SourcesArtifact } from "@aco/schema";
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
import { useBootstrap, usePersonDetail, useSources } from "../../../data";
import { cn } from "../../../lib/cn";
import { ACT_TYPE_LABELS, CASE_TYPE_LABELS, INVOLVEMENT_ROLE_LABELS } from "../../../lib/labels";
import { NetworkExposureCard, OwnConductCard } from "../components/AxisCards";
import { PersonGlyph } from "../components/EntityGlyphs";
import { IdentityCard } from "../components/IdentityCard";
import { CaseStatusPill, FormatDate, MetaRow, SeverityMeter } from "../components/Indicators";
import {
  Breadcrumbs,
  EntityErrorState,
  EntityLoadingState,
  EntityNotFoundState,
} from "../components/PageChrome";
import { PersonSectionNav } from "../components/PersonSectionNav";
import { RelationshipsSection } from "../components/RelationshipsSection";
import { SignalsPanel } from "../components/SignalsPanel";
import { SourceReferences, SourcesSection } from "../components/SourceReferences";
import { inlineLinkClass, strongLinkClass } from "../components/styles";
import { entitiesCopy } from "../copy";
import { formatIsoDate } from "../formatters";
import { caseStatusRailClass, isExoneratingStatus } from "../sources";

export function PersonPage() {
  const { id } = useParams<"id">();

  if (!id) {
    return (
      <EntityNotFoundState
        eyebrow={entitiesCopy.person.eyebrow}
        title={entitiesCopy.missingId.title}
        description={entitiesCopy.missingId.description}
      />
    );
  }

  return <PersonView id={id} />;
}

function PersonView({ id }: { id: string }) {
  const detailResource = usePersonDetail(id);
  const sourcesResource = useSources();
  const bootstrapResource = useBootstrap();
  const pageTitle =
    detailResource.status === "ready"
      ? detailResource.data.person.fullName
      : entitiesCopy.person.fallbackTitle;
  usePageTitle(pageTitle);

  if (detailResource.status === "loading") {
    return (
      <EntityLoadingState
        eyebrow={entitiesCopy.person.eyebrow}
        label={entitiesCopy.loading.personLabel}
      />
    );
  }

  if (detailResource.status === "error") {
    return (
      <EntityErrorState
        eyebrow={entitiesCopy.person.eyebrow}
        description={entitiesCopy.errors.description}
        detail={detailResource.error.message}
        onRetry={detailResource.retry}
      />
    );
  }

  const detail = detailResource.data;
  const { person, profile } = detail;
  const asOf =
    bootstrapResource.status === "ready" ? bootstrapResource.data.manifest.dataset.asOf : undefined;
  const asOfFormatted = asOf ? formatIsoDate(asOf) : undefined;
  const citation = entitiesCopy.common.citation(profile.methodologyVersion, asOfFormatted);
  const ownScore = profile.ownConduct.score;
  const signalsOnly = detail.cases.length === 0 && detail.signals.length > 0;
  const navCopy = entitiesCopy.person.sectionNav;
  const sectionLinks = [
    { id: "ficha-resumen", label: navCopy.summary },
    { id: "ficha-casos", label: navCopy.cases },
    { id: "ficha-vinculos", label: navCopy.relationships },
    ...(detail.signals.length > 0 ? [{ id: "ficha-senalamientos", label: navCopy.signals }] : []),
    { id: "ficha-fuentes", label: navCopy.sources },
  ];

  return (
    <>
      <section className="border-b border-rule">
        <Container className="py-8 sm:py-10 lg:py-12">
          <Breadcrumbs
            items={[
              { label: entitiesCopy.common.home, to: paths.home },
              { label: entitiesCopy.common.explorer, to: paths.explorer },
              { label: entitiesCopy.common.person },
            ]}
          />
          <header className="mt-6">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 lg:col-span-8">
                <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
                  <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
                  {entitiesCopy.person.eyebrow}
                </p>
                <h1 className="mt-3 font-display text-title font-medium text-ink">
                  {person.fullName}
                </h1>
                {person.aliases.length > 0 ? (
                  <p className="mt-2 text-sm text-ink-muted">
                    <span className="font-medium text-ink">
                      {entitiesCopy.person.aliasesLabel}:
                    </span>{" "}
                    {person.aliases.join(", ")}.
                  </p>
                ) : null}
                <p className="mt-5 max-w-prose text-base leading-relaxed text-ink-muted sm:text-lg">
                  {person.summary}
                </p>

                {person.publicRoles.length > 0 ? (
                  <div className="mt-6 max-w-prose border-t border-rule pt-4">
                    <p className="text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint">
                      {entitiesCopy.person.publicRolesLabel}
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-muted">
                      {person.publicRoles.map((role, index) => {
                        const years = entitiesCopy.common.roleYears(role.startYear, role.endYear);
                        return (
                          <li
                            key={`${role.title}-${role.organizationId ?? role.organizationName ?? index}`}
                          >
                            <span className="font-medium text-ink">{role.title}</span>
                            {role.organizationName ? (
                              <>
                                {" · "}
                                {role.organizationId ? (
                                  <Link
                                    to={paths.organization(role.organizationId)}
                                    className={inlineLinkClass}
                                  >
                                    {role.organizationName}
                                  </Link>
                                ) : (
                                  role.organizationName
                                )}
                              </>
                            ) : null}
                            {years ? <span className="text-ink-muted"> ({years})</span> : null}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="min-w-0 lg:col-span-4">
                <IdentityCard
                  eyebrow={entitiesCopy.person.identityTitle}
                  glyph={<PersonGlyph band={profile.ownConduct.band} className="size-5" />}
                  facts={[
                    { label: entitiesCopy.person.idLabel, value: person.id, mono: true },
                    { label: entitiesCopy.person.jurisdictionLabel, value: person.jurisdiction },
                    {
                      label: entitiesCopy.person.methodologyLabel,
                      value: `v${profile.methodologyVersion}`,
                    },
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
            <PersonSectionNav sections={sectionLinks} />

            <div
              id="ficha-resumen"
              tabIndex={-1}
              className="scroll-mt-40 space-y-6 sm:scroll-mt-36"
            >
              {ownScore === 0 ? (
                <Panel
                  tone={signalsOnly ? "highlight" : "accent"}
                  padding="sm"
                  className="flex flex-col gap-2 text-sm leading-relaxed sm:flex-row sm:items-center sm:gap-x-3"
                >
                  <Badge
                    tone={signalsOnly ? "highlight" : "accent"}
                    className="self-start sm:self-auto"
                  >
                    {signalsOnly
                      ? entitiesCopy.axes.own.signalsOnlyBadge
                      : entitiesCopy.axes.own.contextBadge}
                  </Badge>
                  <p className="min-w-0 flex-1">
                    {signalsOnly
                      ? entitiesCopy.axes.own.signalsOnlyNotice
                      : profile.networkExposure.score > 0
                        ? entitiesCopy.axes.own.contextNotice
                        : entitiesCopy.axes.own.noIndiciosNotice}
                  </p>
                </Panel>
              ) : null}

              <div className="grid items-start gap-5 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <OwnConductCard detail={detail} />
                <NetworkExposureCard detail={detail} />
              </div>
            </div>

            <div id="ficha-casos" tabIndex={-1} className="scroll-mt-40 sm:scroll-mt-36">
              <PersonCasesSection detail={detail} sourcesResource={sourcesResource} />
            </div>

            <div id="ficha-vinculos" tabIndex={-1} className="scroll-mt-40 sm:scroll-mt-36">
              <RelationshipsSection
                items={detail.relationships}
                sourcesResource={sourcesResource}
                showFootnote
              />
            </div>

            {detail.signals.length > 0 ? (
              <div id="ficha-senalamientos" tabIndex={-1} className="scroll-mt-40 sm:scroll-mt-36">
                <SignalsPanel signals={detail.signals} sourcesResource={sourcesResource} />
              </div>
            ) : null}

            <div id="ficha-fuentes" tabIndex={-1} className="scroll-mt-40 sm:scroll-mt-36">
              <SourcesSection sourceIds={detail.sourceIds} sourcesResource={sourcesResource} />
            </div>
          </div>

          <aside
            aria-label={entitiesCopy.person.sidebarLabel}
            className="lg:col-span-4 lg:self-stretch"
          >
            <div className="space-y-4 lg:sticky lg:top-24">
              <Panel tone="accent" padding="md" className="relative overflow-hidden">
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-accent" />
                <h2 className="font-display text-xl font-medium">
                  {entitiesCopy.person.citationTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed">{citation}</p>
                <LinkButton to={paths.methodology} variant="secondary" size="sm" className="mt-4">
                  {entitiesCopy.common.methodologyLink}
                </LinkButton>
              </Panel>

              <Card padding="md">
                <h2 className="font-display text-xl font-medium text-ink">
                  {entitiesCopy.person.quickFactsTitle}
                </h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-rule pt-3">
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.person.quickCases}
                    </dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-ink">
                      {detail.cases.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.person.quickRelationships}
                    </dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-ink">
                      {detail.relationships.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.person.quickSources}
                    </dt>
                    <dd className="mt-0.5 font-display text-2xl font-medium leading-none text-ink">
                      {detail.sourceIds.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                      {entitiesCopy.person.quickSignals}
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

function PersonCasesSection({
  detail,
  sourcesResource,
}: {
  detail: PersonDetail;
  sourcesResource: AsyncResource<SourcesArtifact>;
}) {
  const headingId = useId();
  const copy = entitiesCopy.person.cases;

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

      {detail.cases.length === 0 ? (
        <p className="mt-5 text-sm text-ink-muted">{copy.empty}</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {detail.cases.map((item) => (
            <PersonCaseCard key={item.caseId} item={item} sourcesResource={sourcesResource} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PersonCaseCard({
  item,
  sourcesResource,
}: {
  item: PersonCaseInvolvement;
  sourcesResource: AsyncResource<SourcesArtifact>;
}) {
  const copy = entitiesCopy.person.cases;
  const exonerating = isExoneratingStatus(item.involvement.status);
  const differs = item.involvement.status !== item.status;

  return (
    <Card
      as="li"
      padding="none"
      className={cn("relative overflow-hidden", exonerating && "border-ok/30")}
    >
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
              {copy.globalStatusLabel}
            </span>
            <CaseStatusPill status={item.status} className="px-2.5 py-0.5 text-[0.6875rem]" />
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

        <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted">{item.summary}</p>

        <div className="mt-4 rounded-md border border-rule bg-paper p-3.5 sm:p-4">
          <MetaRow
            items={[
              {
                label: copy.roleLabel,
                value: INVOLVEMENT_ROLE_LABELS[item.involvement.role],
              },
              {
                label: copy.involvementStatusLabel,
                value: (
                  <CaseStatusPill
                    status={item.involvement.status}
                    className="px-2.5 py-0.5 text-[0.6875rem]"
                  />
                ),
              },
              {
                label: copy.involvementDateLabel,
                value: <FormatDate value={item.involvement.statusDate} />,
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

          {item.involvement.notes ? (
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              <span className="font-medium text-ink">
                {entitiesCopy.case.participations.notesLabel}:
              </span>{" "}
              {item.involvement.notes}
            </p>
          ) : null}

          <SourceReferences
            sourceIds={item.involvement.sourceIds}
            sourcesResource={sourcesResource}
            label={copy.involvementSourcesLabel}
            className="mt-3"
          />
        </div>
      </div>
    </Card>
  );
}
