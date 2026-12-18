import type { GraphNode, PersonProfile } from "@aco/schema";
import { ArrowUpRight, Focus, MousePointerClick, X } from "lucide-react";
import { Link } from "react-router-dom";
import { paths } from "../../app/paths";
import { Badge } from "../../components/ui/Badge";
import { Button, LinkButton } from "../../components/ui/Button";
import { Panel } from "../../components/ui/Panel";
import { useOrganizationDetail } from "../../data";
import { cn } from "../../lib/cn";
import {
  CASE_STATUS_LABELS,
  EXPOSURE_BAND_DESCRIPTIONS,
  EXPOSURE_BAND_LABELS,
  ORGANIZATION_KIND_LABELS,
  OWN_BAND_DESCRIPTIONS,
  OWN_BAND_LABELS,
} from "../../lib/labels";
import { explorerCopy } from "./copy";

export interface NodeDetailPanelProps {
  node: GraphNode | null;
  profile: PersonProfile | undefined;
  focusMode: boolean;
  onClose: () => void;
  onToggleFocus: () => void;
  /** Vista activa; adapta las pistas del estado vacío y documenta el botón de foco. */
  view?: "graph" | "directory";
  className?: string;
}

function OrganizationKindValue({ organizationId }: { organizationId: string }) {
  const resource = useOrganizationDetail(organizationId);
  if (resource.status === "ready") {
    return <>{ORGANIZATION_KIND_LABELS[resource.data.organization.kind]}</>;
  }
  if (resource.status === "error") {
    return <>{explorerCopy.panel.organizationKindUnavailable}</>;
  }
  return <span aria-live="polite">{explorerCopy.panel.organizationKindLoading}</span>;
}

function isContextOnly(profile: PersonProfile): boolean {
  return (
    profile.ownConduct.score === 0 &&
    profile.ownConduct.contributions.length === 0 &&
    profile.ownConduct.excludedCount === 0 &&
    profile.networkExposure.contributions.length > 0
  );
}

/** Panel de detalle del nodo seleccionado (o pistas cuando no hay selección). */
export function NodeDetailPanel({
  node,
  profile,
  focusMode,
  onClose,
  onToggleFocus,
  view = "graph",
  className,
}: NodeDetailPanelProps) {
  if (node === null) {
    const emptyDescription =
      view === "directory"
        ? explorerCopy.panel.emptyDirectoryDescription
        : explorerCopy.panel.emptyDescription;
    const emptyTips =
      view === "directory" ? explorerCopy.panel.emptyDirectoryTips : explorerCopy.panel.emptyTips;
    return (
      <aside
        aria-label={explorerCopy.panel.label}
        className={cn("rounded-panel border border-rule bg-paper-raised shadow-card", className)}
      >
        <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:gap-6">
          <div className="flex items-start gap-3 lg:max-w-sm">
            <div
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full border border-rule bg-paper text-accent"
            >
              <MousePointerClick className="size-5" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="font-display text-xl font-medium tracking-tight text-ink">
                {explorerCopy.panel.emptyTitle}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{emptyDescription}</p>
            </div>
          </div>
          <ul className="grid gap-2 border-t border-rule pt-4 text-xs leading-relaxed text-ink-muted sm:grid-cols-3 lg:flex-1 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            {emptyTips.map((tip, index) => (
              <li key={tip} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-px shrink-0 font-display text-xs font-semibold text-accent"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    );
  }

  const isPerson = node.kind === "person";
  const fichaPath = isPerson ? paths.person(node.id) : paths.organization(node.id);
  const contextOnly = isPerson && profile !== undefined && isContextOnly(profile);
  const exposureScore = profile?.networkExposure.score ?? 0;
  const ownScore = profile?.ownConduct.score ?? 0;

  return (
    <aside
      aria-label={explorerCopy.panel.label}
      className={cn(
        "flex flex-col overflow-hidden rounded-panel border border-rule bg-paper-raised shadow-panel",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2">
        <Badge tone={isPerson ? "accent" : "highlight"}>
          {isPerson ? explorerCopy.panel.typePerson : explorerCopy.panel.typeOrganization}
        </Badge>
        <button
          type="button"
          aria-label={explorerCopy.panel.close}
          className="inline-flex size-11 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper-sunk hover:text-ink"
          onClick={onClose}
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
        <h2 className="font-display text-2xl font-medium leading-tight tracking-tight text-ink">
          <Link
            to={fichaPath}
            className="underline decoration-rule-strong underline-offset-4 transition-colors hover:decoration-ink"
          >
            {node.label}
          </Link>
        </h2>

        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-md border border-rule bg-paper px-3 py-3 text-xs">
          <div>
            <dt className="text-ink-faint">{explorerCopy.panel.jurisdiction}</dt>
            <dd className="mt-0.5 font-medium text-ink">{node.jurisdiction}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">{explorerCopy.panel.degree}</dt>
            <dd className="mt-0.5 font-medium text-ink">
              {explorerCopy.panel.degreeValue(node.degree)}
            </dd>
          </div>
          {!isPerson ? (
            <div>
              <dt className="text-ink-faint">{explorerCopy.panel.organizationKind}</dt>
              <dd className="mt-0.5 font-medium text-ink">
                <OrganizationKindValue organizationId={node.id} />
              </dd>
            </div>
          ) : null}
          <div className={isPerson ? "col-span-2" : undefined}>
            <dt className="text-ink-faint">{explorerCopy.panel.identifier}</dt>
            <dd className="mt-0.5 font-mono text-[0.6875rem] text-ink">{node.id}</dd>
          </div>
        </dl>

        {isPerson && profile !== undefined ? (
          <>
            <section
              aria-labelledby={`own-axis-${node.id}`}
              className="mt-4 rounded-card border border-accent/30 border-l-4 border-l-accent bg-accent-soft/60 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id={`own-axis-${node.id}`}
                  className="font-sans text-eyebrow font-semibold uppercase tracking-label text-accent-strong"
                >
                  {explorerCopy.panel.ownAxis}
                </h3>
                <p className="shrink-0 font-display text-3xl font-medium leading-none text-accent-strong">
                  <span>{ownScore}</span>
                  <span className="ml-1 font-sans text-xs font-medium text-ink-muted">
                    {explorerCopy.panel.scoreSuffix}
                  </span>
                </p>
              </div>
              <p className="mt-2 text-sm font-semibold text-accent-strong">
                {OWN_BAND_LABELS[profile.ownConduct.band]}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {OWN_BAND_DESCRIPTIONS[profile.ownConduct.band]}
              </p>

              {contextOnly ? (
                <div className="mt-3 rounded-md border border-rule-strong/60 bg-paper-raised px-2.5 py-2">
                  <p className="text-xs font-semibold text-ink">
                    {explorerCopy.panel.contextOnlyBadge}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                    {explorerCopy.panel.contextOnlyNote}
                  </p>
                </div>
              ) : null}

              <ul className="mt-3 space-y-1 border-t border-accent/20 pt-2.5 text-xs leading-relaxed text-ink-muted">
                {profile.ownConduct.dominantStatus !== "none" ? (
                  <li>
                    {explorerCopy.panel.dominantStatus}:{" "}
                    <span className="font-medium text-ink">
                      {CASE_STATUS_LABELS[profile.ownConduct.dominantStatus]}
                    </span>
                  </li>
                ) : null}
                <li>{explorerCopy.panel.contributions(profile.ownConduct.contributions.length)}</li>
                {profile.ownConduct.excludedCount > 0 ? (
                  <li>{explorerCopy.panel.excluded(profile.ownConduct.excludedCount)}</li>
                ) : null}
              </ul>
            </section>

            <section
              aria-labelledby={`exposure-axis-${node.id}`}
              className="mt-3 rounded-card border border-highlight/35 border-l-4 border-l-highlight bg-highlight-soft/60 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id={`exposure-axis-${node.id}`}
                  className="font-sans text-eyebrow font-semibold uppercase tracking-label text-highlight-strong"
                >
                  {explorerCopy.panel.exposureAxis}
                </h3>
                <p className="shrink-0 font-display text-3xl font-medium leading-none text-highlight-strong">
                  <span>{exposureScore}</span>
                  <span className="ml-1 font-sans text-xs font-medium text-ink-muted">
                    {explorerCopy.panel.scoreSuffix}
                  </span>
                </p>
              </div>
              <p className="mt-2 text-sm font-semibold text-highlight-strong">
                {EXPOSURE_BAND_LABELS[profile.networkExposure.band]}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {EXPOSURE_BAND_DESCRIPTIONS[profile.networkExposure.band]}
              </p>
              <p className="mt-3 border-t border-highlight/25 pt-2.5 text-xs leading-relaxed text-ink-muted">
                {explorerCopy.panel.contributions(profile.networkExposure.contributions.length)}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-ink-faint">
                {explorerCopy.panel.exposureNote}
              </p>
            </section>

            <p className="mt-3 text-xs leading-relaxed text-ink-faint">
              {explorerCopy.panel.axesDisclaimer}
            </p>
          </>
        ) : null}

        {!isPerson ? (
          <Panel tone="sunk" padding="sm" className="mt-4 text-sm leading-relaxed text-ink-muted">
            {explorerCopy.panel.organizationNote}
          </Panel>
        ) : null}

        {isPerson && profile === undefined ? (
          <Panel tone="sunk" padding="sm" className="mt-4 text-sm leading-relaxed text-ink-muted">
            {explorerCopy.panel.profileUnavailable}
          </Panel>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <LinkButton
            to={fichaPath}
            variant="primary"
            size="md"
            className="min-w-0 flex-1 basis-44"
          >
            {explorerCopy.panel.viewFull}
            <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
          </LinkButton>
          <Button
            type="button"
            variant="secondary"
            size="md"
            aria-pressed={focusMode}
            className="min-w-0 flex-1 basis-36"
            onClick={onToggleFocus}
          >
            <Focus aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {focusMode ? explorerCopy.graph.exitFocus : explorerCopy.graph.focus}
          </Button>
        </div>
      </div>
    </aside>
  );
}
