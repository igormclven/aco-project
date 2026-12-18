import type { ArtifactManifest } from "@aco/schema";
import { Code2, Database, ExternalLink } from "lucide-react";
import { paths } from "../../app/paths";
import { usePageTitle } from "../../app/usePageTitle";
import { Badge } from "../../components/ui/Badge";
import { Button, LinkButton } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Container } from "../../components/ui/Container";
import { Panel } from "../../components/ui/Panel";
import { SectionHeading } from "../../components/ui/SectionHeading";
import {
  CODE_LICENSE,
  CODE_LICENSE_URL,
  DATA_LICENSE,
  DATA_LICENSE_URL,
  REPO_URL,
  SYNTHETIC_DEMO,
} from "../../config";
import { useBootstrap } from "../../data";
import { formatInteger, formatIsoDate, shortenHash } from "../entities/formatters";
import { contentCopy } from "./copy";
import { CodeBlock, Prose } from "./primitives";

interface DataSummaryCopy {
  eyebrow: string;
  title: string;
  description: string;
  loading: string;
  errorTitle: string;
  errorDescription: string;
  retry: string;
  syntheticBadge: string;
  realBadge: string;
  jurisdiction: (code: string) => string;
  asOfLabel: string;
  methodologyLabel: string;
  buildIdLabel: string;
  buildIdTitle: (full: string) => string;
  schemaLabel: string;
  schemaKeyLabel: string;
  schemaTechnicalLabel: (version: number) => string;
  countsLabel: string;
  descriptionLabel: string;
  counts: readonly { key: string; label: string }[];
}

export function DataPage() {
  const copy = contentCopy.data;
  usePageTitle(copy.pageTitle);
  const bootstrap = useBootstrap();
  const synthetic =
    bootstrap.status === "ready" ? bootstrap.data.manifest.dataset.synthetic : SYNTHETIC_DEMO;
  const datasetRepoUrl = synthetic
    ? `${REPO_URL}/tree/main/fixtures/demo`
    : `${REPO_URL}/tree/main/data`;
  const dataModelUrl = `${REPO_URL}/blob/main/docs/contracts/data-model.md`;
  const artifactsUrl = `${REPO_URL}/blob/main/docs/contracts/artifacts.md`;
  const releasesUrl = `${REPO_URL}/releases`;

  return (
    <>
      <section className="border-b border-rule">
        <Container className="py-10 sm:py-14 lg:py-16">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <SectionHeading
                as="h1"
                size="lg"
                eyebrow={copy.eyebrow}
                title={copy.title}
                description={copy.lede}
              />
            </div>
            <aside aria-label={copy.heroFactsTitle} className="lg:col-span-4">
              <div className="relative overflow-hidden rounded-panel border border-rule bg-paper-raised p-5 shadow-card">
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
                <p className="text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint">
                  {copy.heroFactsTitle}
                </p>
                <dl className="mt-1 divide-y divide-rule/70">
                  {copy.heroFacts.map((fact) => (
                    <div
                      key={fact.label}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2.5"
                    >
                      <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
                        {fact.label}
                      </dt>
                      <dd className="text-right text-sm text-ink">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </aside>
          </div>
        </Container>
      </section>

      <Container className="space-y-12 py-10 sm:py-14">
        <section aria-labelledby="dataset-heading">
          <SectionHeading
            id="dataset-heading"
            as="h2"
            size="sm"
            eyebrow={copy.summary.eyebrow}
            title={copy.summary.title}
            description={copy.summary.description}
          />
          <div className="mt-5">
            {bootstrap.status === "loading" ? (
              <DatasetLoading copy={copy.summary} />
            ) : bootstrap.status === "error" ? (
              <DatasetError
                copy={copy.summary}
                detail={bootstrap.error.message}
                onRetry={bootstrap.retry}
              />
            ) : (
              <DatasetReady manifest={bootstrap.data.manifest} copy={copy.summary} />
            )}
          </div>
        </section>

        <section aria-labelledby="estructura-heading">
          <SectionHeading
            id="estructura-heading"
            as="h2"
            size="sm"
            eyebrow={copy.structure.eyebrow}
            title={copy.structure.title}
          />
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <Card padding="md" className="relative flex flex-col overflow-hidden">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-rule bg-paper text-accent"
                >
                  <Database className="size-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-xl font-medium text-ink">
                  {copy.structure.canonicalTitle}
                </h3>
              </div>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-muted">
                {copy.structure.p1}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5 border-t border-rule pt-4">
                <LinkButton href={datasetRepoUrl} target="_blank" variant="secondary" size="sm">
                  {synthetic ? copy.structure.repoLinkSynthetic : copy.structure.repoLinkReal}
                  <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
                <LinkButton href={dataModelUrl} target="_blank" variant="secondary" size="sm">
                  {copy.structure.dataModelLink}
                  <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
              </div>
            </Card>
            <Card padding="md" className="relative flex flex-col overflow-hidden">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-highlight" />
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-rule bg-paper text-highlight"
                >
                  <Code2 className="size-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-xl font-medium text-ink">
                  {copy.structure.derivedTitle}
                </h3>
              </div>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-muted">
                {copy.structure.p2}
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5 border-t border-rule pt-4">
                <LinkButton href={artifactsUrl} target="_blank" variant="secondary" size="sm">
                  {copy.structure.artifactsLink}
                  <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
              </div>
            </Card>
          </div>
        </section>

        <section aria-labelledby="reconstruir-heading">
          <SectionHeading
            id="reconstruir-heading"
            as="h2"
            size="sm"
            eyebrow={copy.rebuild.eyebrow}
            title={copy.rebuild.title}
            description={copy.rebuild.description}
          />
          <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start">
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <CodeBlock
                label={copy.rebuild.commandBlockLabel}
                code={copy.rebuild.commands}
                variant="terminal"
                wrap
              />
              <Panel tone="accent" padding="sm" className="max-w-prose text-sm leading-relaxed">
                {copy.rebuild.note}
              </Panel>
            </div>
            <ol className="space-y-3 lg:col-span-5">
              {copy.rebuild.steps.map((step, index) => (
                <li
                  key={step.command}
                  className="rounded-card border border-rule bg-paper-raised p-4 shadow-card"
                >
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="pt-0.5 font-mono text-[0.6875rem] font-semibold text-accent"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <code className="inline-block rounded bg-paper-sunk px-1.5 py-0.5 font-mono text-xs text-ink">
                        {step.command}
                      </code>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{step.text}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="releases-heading">
          <SectionHeading
            id="releases-heading"
            as="h2"
            size="sm"
            eyebrow={copy.releases.eyebrow}
            title={copy.releases.title}
          />
          <Card padding="md" className="mt-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <Prose>{copy.releases.description}</Prose>
                <p className="mt-3 max-w-prose text-xs leading-relaxed text-ink-faint">
                  {copy.releases.note}
                </p>
              </div>
              <LinkButton
                href={releasesUrl}
                target="_blank"
                variant="secondary"
                size="sm"
                className="shrink-0 self-start"
              >
                {copy.releases.link}
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
            </div>
          </Card>
        </section>

        <section aria-labelledby="licencias-heading">
          <SectionHeading
            id="licencias-heading"
            as="h2"
            size="sm"
            eyebrow={copy.licenses.eyebrow}
            title={copy.licenses.title}
          />
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <Card padding="md" className="relative flex flex-col overflow-hidden">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-medium text-ink">
                  {copy.licenses.codeTitle}
                </h3>
                <Badge tone="neutral" className="font-mono">
                  {CODE_LICENSE}
                </Badge>
              </div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                {copy.licenses.codeDescription(CODE_LICENSE)}
              </p>
              <div className="mt-4">
                <LinkButton href={CODE_LICENSE_URL} target="_blank" variant="secondary" size="sm">
                  {copy.licenses.codeLink}
                  <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
              </div>
            </Card>
            <Card padding="md" className="relative flex flex-col overflow-hidden">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-highlight" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-medium text-ink">
                  {copy.licenses.dataTitle}
                </h3>
                <Badge tone="neutral" className="font-mono">
                  {DATA_LICENSE}
                </Badge>
              </div>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">
                {copy.licenses.dataDescription(DATA_LICENSE)}
              </p>
              <div className="mt-4">
                <LinkButton href={DATA_LICENSE_URL} target="_blank" variant="secondary" size="sm">
                  {copy.licenses.dataLink}
                  <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
              </div>
            </Card>
          </div>
          <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-muted">
            {copy.licenses.note}
          </p>
        </section>

        <section aria-labelledby="limites-heading">
          <SectionHeading
            id="limites-heading"
            as="h2"
            size="sm"
            eyebrow={copy.limits.eyebrow}
            title={copy.limits.title}
          />
          <Panel
            tone={synthetic ? "highlight" : "accent"}
            padding="md"
            className="relative mt-5 overflow-hidden"
          >
            <span
              aria-hidden="true"
              className={
                synthetic
                  ? "absolute inset-y-0 left-0 w-1 bg-highlight"
                  : "absolute inset-y-0 left-0 w-1 bg-accent"
              }
            />
            <p className="max-w-prose text-sm leading-relaxed">
              {synthetic ? copy.limits.syntheticText : copy.limits.realText}
            </p>
          </Panel>
          <div className="mt-4 flex flex-wrap gap-3">
            <LinkButton to={paths.methodology} variant="secondary" size="sm">
              {copy.limits.methodologyCta}
            </LinkButton>
            <LinkButton to={paths.explorer} variant="secondary" size="sm">
              {copy.limits.explorerCta}
            </LinkButton>
          </div>
        </section>
      </Container>
    </>
  );
}

function DatasetLoading({ copy }: { copy: DataSummaryCopy }) {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <p className="text-sm font-medium text-ink-muted">{copy.loading}</p>
      <div
        aria-hidden="true"
        className="rounded-card border border-rule bg-paper-raised p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="h-6 w-2/3 max-w-md rounded bg-paper-sunk" />
            <div className="h-3 w-full max-w-2xl rounded bg-paper-sunk" />
            <div className="h-3 w-5/6 max-w-xl rounded bg-paper-sunk" />
          </div>
          <div className="h-6 w-44 rounded-pill bg-paper-sunk" />
        </div>
        <div className="mt-5 flex flex-wrap gap-2 border-t border-rule pt-4">
          <div className="h-6 w-28 rounded-pill bg-paper-sunk" />
          <div className="h-6 w-36 rounded-pill bg-paper-sunk" />
          <div className="h-6 w-32 rounded-pill bg-paper-sunk" />
          <div className="h-6 w-28 rounded-pill bg-paper-sunk" />
        </div>
        <div className="mt-5 border-t border-rule pt-4">
          <div className="h-3 w-28 rounded bg-paper-sunk" />
          <div className="mt-2 h-7 w-48 max-w-full rounded bg-paper-sunk" />
        </div>
      </div>
      <div aria-hidden="true" className="space-y-3">
        <div className="h-3 w-36 rounded bg-paper-sunk" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div
              key={item}
              className="rounded-card border border-rule bg-paper-raised p-5 shadow-card"
            >
              <div className="h-3 w-24 rounded bg-paper-sunk" />
              <div className="mt-3 h-9 w-24 rounded bg-paper-sunk" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DatasetError({
  copy,
  detail,
  onRetry,
}: {
  copy: DataSummaryCopy;
  detail: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="relative overflow-hidden rounded-panel border border-rule bg-paper-raised p-6 shadow-card sm:p-8"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
      <h3 className="font-display text-xl font-medium text-ink">{copy.errorTitle}</h3>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
        {copy.errorDescription}
      </p>
      <p className="mt-2 break-words text-xs leading-relaxed text-ink-faint">{detail}</p>
      <Button onClick={onRetry} className="mt-4">
        {copy.retry}
      </Button>
    </div>
  );
}

function DatasetReady({ manifest, copy }: { manifest: ArtifactManifest; copy: DataSummaryCopy }) {
  const dataset = manifest.dataset;
  const fullBuildId = manifest.buildId;
  const shortBuildId = shortenHash(fullBuildId, 12);

  return (
    <div className="space-y-8">
      <Card padding="lg" className="relative overflow-hidden">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-2xl font-medium text-ink">{dataset.title}</h3>
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
              {dataset.description}
            </p>
          </div>
          <Badge tone={dataset.synthetic ? "highlight" : "accent"} className="shrink-0">
            {dataset.synthetic ? copy.syntheticBadge : copy.realBadge}
          </Badge>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-rule pt-4">
          <Badge tone="neutral">{copy.jurisdiction(dataset.jurisdiction)}</Badge>
          <Badge tone="neutral">
            {copy.schemaLabel}: {dataset.schemaVersion}
          </Badge>
          <Badge tone="neutral">
            {copy.methodologyLabel}: v{manifest.methodologyVersion}
          </Badge>
          <span className="text-xs text-ink-muted">
            {copy.asOfLabel}:{" "}
            <time dateTime={dataset.asOf} className="font-medium text-ink">
              {formatIsoDate(dataset.asOf)}
            </time>
          </span>
        </div>

        <dl className="mt-5 grid gap-4 border-t border-rule pt-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="min-w-0">
            <dt className="text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint">
              {copy.buildIdLabel}
            </dt>
            <dd className="mt-1">
              <code
                title={copy.buildIdTitle(fullBuildId)}
                className="inline-block max-w-full break-all rounded-md border border-rule bg-paper px-2 py-1 font-mono text-xs text-ink"
              >
                <span aria-hidden="true">{shortBuildId}</span>
                <span className="sr-only">{fullBuildId}</span>
              </code>
            </dd>
          </div>
          <div className="sm:text-right">
            <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-ink-faint">
              {copy.schemaKeyLabel}
            </dt>
            <dd className="mt-1">
              <code className="font-mono text-[0.6875rem] text-ink-muted">
                {copy.schemaTechnicalLabel(dataset.schemaVersion)}
              </code>
            </dd>
          </div>
        </dl>
      </Card>

      <div>
        <h3 className="text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint">
          {copy.countsLabel}
        </h3>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {copy.counts.map((item) => (
            <Card key={item.key} padding="md">
              <dt className="text-sm font-medium text-ink-muted">{item.label}</dt>
              <dd className="mt-1 font-display text-4xl font-medium leading-none text-ink sm:text-5xl">
                {formatInteger(manifest.counts[item.key as keyof ArtifactManifest["counts"]] ?? 0)}
              </dd>
            </Card>
          ))}
        </dl>
      </div>
    </div>
  );
}
