import type { Source } from "@aco/schema";
import { BookOpen, ExternalLink } from "lucide-react";
import { useId } from "react";
import { useParams } from "react-router-dom";
import { paths } from "../../../app/paths";
import { usePageTitle } from "../../../app/usePageTitle";
import { Badge } from "../../../components/ui/Badge";
import { LinkButton } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { Container } from "../../../components/ui/Container";
import { Panel } from "../../../components/ui/Panel";
import { SectionHeading } from "../../../components/ui/SectionHeading";
import { useBootstrap, useSources } from "../../../data";
import { copy as shellCopy } from "../../../i18n";
import { cn } from "../../../lib/cn";
import {
  SOURCE_TIER_EXPLANATIONS,
  SOURCE_TIER_LABELS,
  SOURCE_TIER_SHORT_LABELS,
  SOURCE_TYPE_LABELS,
} from "../../../lib/labels";
import { IdentityCard } from "../components/IdentityCard";
import { FactList, FormatDate } from "../components/Indicators";
import {
  Breadcrumbs,
  EntityErrorState,
  EntityLoadingState,
  EntityNotFoundState,
} from "../components/PageChrome";
import { entitiesCopy } from "../copy";
import { SOURCE_TIER_SURFACE_CLASSES, sourceTierBadgeTone } from "../sources";

export function SourcePage() {
  const { id } = useParams<"id">();
  return <SourceView id={id} />;
}

function SourceView({ id }: { id: string | undefined }) {
  const sourcesResource = useSources();
  const bootstrapResource = useBootstrap();
  const source =
    id !== undefined && sourcesResource.status === "ready" ? sourcesResource.data[id] : undefined;
  const pageTitle =
    source !== undefined
      ? source.title
      : id !== undefined && sourcesResource.status === "ready"
        ? entitiesCopy.source.notFoundTitle
        : entitiesCopy.source.fallbackTitle;
  usePageTitle(pageTitle);

  if (id === undefined) {
    return (
      <EntityNotFoundState
        eyebrow={entitiesCopy.source.eyebrow}
        title={entitiesCopy.source.notFoundTitle}
        description={entitiesCopy.source.notFoundDescription}
      />
    );
  }

  if (sourcesResource.status === "loading") {
    return (
      <EntityLoadingState
        eyebrow={entitiesCopy.source.eyebrow}
        label={entitiesCopy.loading.sourceLabel}
      />
    );
  }

  if (sourcesResource.status === "error") {
    return (
      <EntityErrorState
        eyebrow={entitiesCopy.source.eyebrow}
        description={entitiesCopy.errors.sourceDescription}
        detail={sourcesResource.error.message}
        onRetry={sourcesResource.retry}
      />
    );
  }

  if (source === undefined) {
    return (
      <EntityNotFoundState
        eyebrow={entitiesCopy.source.eyebrow}
        title={entitiesCopy.source.notFoundTitle}
        description={entitiesCopy.source.notFoundDescription}
      />
    );
  }

  if (bootstrapResource.status === "loading") {
    return (
      <EntityLoadingState
        eyebrow={entitiesCopy.source.eyebrow}
        label={entitiesCopy.loading.sourceLabel}
      />
    );
  }

  if (bootstrapResource.status === "error") {
    return (
      <EntityErrorState
        eyebrow={entitiesCopy.source.eyebrow}
        description={entitiesCopy.errors.sourceDescription}
        detail={bootstrapResource.error.message}
        onRetry={bootstrapResource.retry}
      />
    );
  }

  return (
    <SourceContent source={source} synthetic={bootstrapResource.data.manifest.dataset.synthetic} />
  );
}

function SourceContent({ source, synthetic }: { source: Source; synthetic: boolean }) {
  const copy = entitiesCopy.source;
  const tierHeadingId = useId();
  const metadataId = useId();
  const urlHeadingId = useId();
  const editorialId = useId();

  return (
    <>
      <section className="border-b border-rule">
        <Container className="py-8 sm:py-10 lg:py-12">
          <Breadcrumbs
            items={[
              { label: entitiesCopy.common.home, to: paths.home },
              { label: entitiesCopy.common.explorer, to: paths.explorer },
              { label: entitiesCopy.common.source },
            ]}
          />
          <header className="mt-6">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="min-w-0 lg:col-span-8">
                <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
                  <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
                  {copy.eyebrow}
                </p>
                <h1 className="mt-3 max-w-4xl font-display text-title font-medium text-ink">
                  {source.title}
                </h1>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone={sourceTierBadgeTone(source.tier)}>
                    {SOURCE_TIER_LABELS[source.tier]}
                  </Badge>
                  <Badge tone="neutral">{SOURCE_TYPE_LABELS[source.type]}</Badge>
                  <Badge tone={synthetic ? "highlight" : "neutral"}>
                    {synthetic ? copy.datasetBadgeSynthetic : copy.datasetBadgeProduction}
                  </Badge>
                </div>
                <p className="mt-5 max-w-prose text-sm leading-relaxed text-ink-muted sm:text-base">
                  {synthetic ? copy.syntheticDatasetNote : copy.productionDatasetNote}
                </p>
              </div>

              <div className="min-w-0 lg:col-span-4">
                <IdentityCard
                  eyebrow={copy.registryTitle}
                  glyph={<BookOpen aria-hidden="true" className="size-5" strokeWidth={1.75} />}
                  tone={source.tier === "C" ? "highlight" : "accent"}
                  facts={[
                    { label: entitiesCopy.person.idLabel, value: source.id, mono: true },
                    { label: copy.tierLabel, value: SOURCE_TIER_SHORT_LABELS[source.tier] },
                    {
                      label: copy.publishedAtLabel,
                      value: <FormatDate value={source.publishedAt} />,
                    },
                    {
                      label: copy.retrievedAtLabel,
                      value: source.retrievedAt ? (
                        <FormatDate value={source.retrievedAt} />
                      ) : (
                        copy.retrievedAtMissing
                      ),
                    },
                    ...(source.jurisdiction
                      ? [{ label: copy.jurisdictionLabel, value: source.jurisdiction }]
                      : []),
                  ]}
                />
              </div>
            </div>
          </header>
        </Container>
      </section>

      <Container className="py-10 sm:py-12 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 space-y-8 lg:col-span-8">
            <Panel
              as="section"
              tone={source.tier === "C" ? "highlight" : "accent"}
              padding="md"
              aria-labelledby={tierHeadingId}
              className="relative overflow-hidden"
            >
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex size-14 shrink-0 items-center justify-center rounded-panel border font-display text-3xl font-medium leading-none",
                    SOURCE_TIER_SURFACE_CLASSES[source.tier].seal,
                  )}
                >
                  {source.tier}
                </span>
                <div className="min-w-0">
                  <p className="text-eyebrow font-semibold uppercase">
                    {copy.tierExplanationTitle}
                  </p>
                  <h2
                    id={tierHeadingId}
                    className="mt-2 font-display text-2xl font-medium text-ink"
                  >
                    {SOURCE_TIER_LABELS[source.tier]}
                  </h2>
                  <p className="mt-2 max-w-prose text-sm leading-relaxed">
                    {SOURCE_TIER_EXPLANATIONS[source.tier]}
                  </p>
                </div>
              </div>
            </Panel>

            <Card as="section" padding="md" aria-labelledby={metadataId}>
              <h2 id={metadataId} className="font-display text-xl font-medium text-ink">
                {copy.metadataTitle}
              </h2>
              <FactList
                className="mt-4"
                items={[
                  { label: copy.publisherLabel, value: source.publisher },
                  { label: copy.typeLabel, value: SOURCE_TYPE_LABELS[source.type] },
                  { label: copy.tierLabel, value: SOURCE_TIER_LABELS[source.tier] },
                  {
                    label: copy.publishedAtLabel,
                    value: <FormatDate value={source.publishedAt} />,
                  },
                  {
                    label: copy.retrievedAtLabel,
                    value: source.retrievedAt ? (
                      <FormatDate value={source.retrievedAt} />
                    ) : (
                      copy.retrievedAtMissing
                    ),
                  },
                  ...(source.jurisdiction
                    ? [{ label: copy.jurisdictionLabel, value: source.jurisdiction }]
                    : []),
                ]}
              />
              {source.notes ? (
                <p className="mt-4 border-t border-rule pt-4 text-sm leading-relaxed text-ink-muted">
                  <span className="font-medium text-ink">{copy.notesLabel}:</span> {source.notes}
                </p>
              ) : null}
            </Card>

            {synthetic ? (
              <Panel
                as="section"
                tone="highlight"
                padding="md"
                aria-labelledby={urlHeadingId}
                className="relative overflow-hidden"
              >
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-highlight" />
                <h2 id={urlHeadingId} className="font-display text-xl font-medium">
                  {copy.urlTitle}
                </h2>
                <code className="mt-3 block break-all rounded-md border border-highlight/25 bg-paper-raised px-3 py-2.5 font-mono text-xs text-ink">
                  {source.url}
                </code>
                <p className="mt-2 text-sm leading-relaxed">{copy.syntheticUrlNote}</p>
              </Panel>
            ) : (
              <Card as="section" padding="md" aria-labelledby={urlHeadingId}>
                <h2 id={urlHeadingId} className="font-display text-xl font-medium text-ink">
                  {copy.urlTitle}
                </h2>
                <p className="mt-2 break-all font-mono text-xs text-ink-muted">{source.url}</p>
                <LinkButton
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4"
                >
                  {copy.productionUrlCta}
                  <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
              </Card>
            )}

            <section aria-labelledby={editorialId}>
              <SectionHeading
                id={editorialId}
                as="h2"
                size="sm"
                eyebrow={entitiesCopy.sources.sectionEyebrow}
                title={copy.editorialTitle}
              />
              <Card padding="md" className="mt-5">
                <FactList
                  items={[
                    { label: copy.reviewedByLabel, value: source.editorial.reviewedBy },
                    {
                      label: copy.reviewedAtLabel,
                      value: <FormatDate value={source.editorial.reviewedAt} />,
                    },
                    {
                      label: copy.methodLabel,
                      value:
                        source.editorial.method === "human"
                          ? copy.methodHuman
                          : copy.methodSynthetic,
                    },
                    {
                      label: copy.adultsLabel,
                      value: source.editorial.adultsOnlyConfirmed
                        ? copy.adultsConfirmed
                        : copy.adultsNotConfirmed,
                    },
                    {
                      label: copy.editorialNotesLabel,
                      value: source.editorial.notes ?? copy.editorialNotesEmpty,
                    },
                  ]}
                />
              </Card>
            </section>
          </div>

          <aside aria-label={copy.exploreTitle} className="lg:col-span-4 lg:self-stretch">
            <div className="lg:sticky lg:top-24">
              <Card padding="md">
                <h2 className="font-display text-xl font-medium text-ink">{copy.exploreTitle}</h2>
                <div className="mt-4 flex flex-col gap-3">
                  <LinkButton
                    to={paths.explorer}
                    variant="secondary"
                    className="w-full justify-center"
                  >
                    {copy.explorerCta}
                  </LinkButton>
                  <LinkButton to={paths.data} variant="secondary" className="w-full justify-center">
                    {copy.dataCta}
                  </LinkButton>
                  <LinkButton
                    to={paths.methodology}
                    variant="ghost"
                    className="w-full justify-center"
                  >
                    {entitiesCopy.common.methodologyLink}
                  </LinkButton>
                  <LinkButton to={paths.home} variant="ghost" className="w-full justify-center">
                    {shellCopy.common.backHome}
                  </LinkButton>
                </div>
              </Card>
            </div>
          </aside>
        </div>
      </Container>
    </>
  );
}
