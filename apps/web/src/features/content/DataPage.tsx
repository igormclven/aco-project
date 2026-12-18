import type { ArtifactManifest } from "@aco/schema";
import { ExternalLink } from "lucide-react";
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
          <SectionHeading
            as="h1"
            size="lg"
            eyebrow={copy.eyebrow}
            title={copy.title}
            description={copy.lede}
          />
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
          <div className="mt-5 space-y-4">
            <Prose>{copy.structure.p1}</Prose>
            <Prose>{copy.structure.p2}</Prose>
            <div className="flex flex-wrap gap-3">
              <LinkButton href={datasetRepoUrl} target="_blank" variant="secondary" size="sm">
                {synthetic ? copy.structure.repoLinkSynthetic : copy.structure.repoLinkReal}
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
              <LinkButton href={dataModelUrl} target="_blank" variant="secondary" size="sm">
                {copy.structure.dataModelLink}
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
              <LinkButton href={artifactsUrl} target="_blank" variant="secondary" size="sm">
                {copy.structure.artifactsLink}
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
            </div>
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
          <div className="mt-5 space-y-4">
            <CodeBlock label={copy.rebuild.commandBlockLabel} code={copy.rebuild.commands} wrap />
            <ul className="max-w-prose space-y-2 text-sm leading-relaxed text-ink-muted">
              {copy.rebuild.steps.map((step) => (
                <li key={step.command}>
                  <code className="rounded bg-paper-sunk px-1.5 py-0.5 font-mono text-xs text-ink">
                    {step.command}
                  </code>
                  <span className="ml-2">{step.text}</span>
                </li>
              ))}
            </ul>
            <Panel tone="accent" padding="sm" className="max-w-prose text-sm leading-relaxed">
              {copy.rebuild.note}
            </Panel>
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
          <div className="mt-5 space-y-4">
            <Prose>{copy.releases.description}</Prose>
            <LinkButton href={releasesUrl} target="_blank" variant="secondary" size="sm">
              {copy.releases.link}
              <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </LinkButton>
            <p className="max-w-prose text-xs leading-relaxed text-ink-faint">
              {copy.releases.note}
            </p>
          </div>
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
            <Card padding="md">
              <h3 className="font-display text-xl font-medium text-ink">
                {copy.licenses.codeTitle}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {copy.licenses.codeDescription(CODE_LICENSE)}
              </p>
              <LinkButton
                href={CODE_LICENSE_URL}
                target="_blank"
                variant="secondary"
                size="sm"
                className="mt-4"
              >
                {copy.licenses.codeLink}
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
            </Card>
            <Card padding="md">
              <h3 className="font-display text-xl font-medium text-ink">
                {copy.licenses.dataTitle}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {copy.licenses.dataDescription(DATA_LICENSE)}
              </p>
              <LinkButton
                href={DATA_LICENSE_URL}
                target="_blank"
                variant="secondary"
                size="sm"
                className="mt-4"
              >
                {copy.licenses.dataLink}
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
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
          <Panel tone={synthetic ? "highlight" : "accent"} padding="md" className="mt-5">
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
    <div role="status" aria-live="polite" className="space-y-5">
      <p className="text-sm font-medium text-ink-muted">{copy.loading}</p>
      <div
        aria-hidden="true"
        className="rounded-card border border-rule bg-paper-raised p-5 shadow-card sm:p-6"
      >
        <div className="h-5 w-1/2 max-w-md rounded bg-paper-sunk" />
        <div className="mt-4 h-3 w-full max-w-2xl rounded bg-paper-sunk" />
        <div className="mt-2 h-3 w-5/6 max-w-xl rounded bg-paper-sunk" />
        <div className="mt-5 flex flex-wrap gap-2 border-t border-rule pt-4">
          <div className="h-6 w-36 rounded-pill bg-paper-sunk" />
          <div className="h-6 w-40 rounded-pill bg-paper-sunk" />
          <div className="h-6 w-28 rounded-pill bg-paper-sunk" />
        </div>
      </div>
      <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="rounded-card border border-rule bg-paper-raised p-5 shadow-card"
          >
            <div className="h-3 w-24 rounded bg-paper-sunk" />
            <div className="mt-3 h-8 w-20 rounded bg-paper-sunk" />
          </div>
        ))}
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
      className="rounded-panel border border-rule bg-paper-raised p-6 shadow-card sm:p-8"
    >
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
    <div className="space-y-6">
      <Card padding="md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-xl font-medium text-ink">{dataset.title}</h3>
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

        <dl className="mt-5 border-t border-rule pt-4 text-sm">
          <dt className="text-xs font-medium uppercase tracking-wide text-ink-faint">
            {copy.buildIdLabel}
          </dt>
          <dd className="mt-1">
            <code
              title={copy.buildIdTitle(fullBuildId)}
              className="inline-block max-w-full break-all rounded bg-paper-sunk px-1.5 py-0.5 font-mono text-xs text-ink"
            >
              <span aria-hidden="true">{shortBuildId}</span>
              <span className="sr-only">{fullBuildId}</span>
            </code>
          </dd>
        </dl>
      </Card>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
          {copy.countsLabel}
        </h3>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {copy.counts.map((item) => (
            <Card key={item.key} padding="md">
              <dt className="text-sm font-medium text-ink-muted">{item.label}</dt>
              <dd className="mt-1 font-display text-3xl font-medium text-ink">
                {formatInteger(manifest.counts[item.key as keyof ArtifactManifest["counts"]] ?? 0)}
              </dd>
            </Card>
          ))}
        </dl>
      </div>
    </div>
  );
}
