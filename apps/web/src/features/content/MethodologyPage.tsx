import {
  CASE_STATUSES,
  EXPOSURE_BANDS,
  type ExposureBand,
  INVOLVEMENT_ROLES,
  OWN_BANDS,
  type OwnBand,
  RELATIONSHIP_STATUSES,
  RELATIONSHIP_TYPES,
  SOURCE_TIERS,
} from "@aco/schema";
import {
  DAYS_PER_YEAR,
  EXPOSURE_BAND_RANGES,
  exposureBandForScore,
  METHODOLOGY_VERSION,
  NETWORK_WEIGHT_CAP,
  OWN_BAND_RANGES,
  OWN_ROLE_FACTORS,
  OWN_STATUS_FACTORS,
  OWN_WEIGHT_CAP,
  ownBandForScore,
  RECENCY_FLOOR,
  RECENCY_HALF_LIFE_YEARS,
  RECENCY_RANGE,
  RELATIONSHIP_STATUS_FACTORS,
  RELATIONSHIP_TYPE_FACTORS,
  round4,
  SEVERITY_FACTORS,
  SOURCE_TIER_FACTORS,
} from "@aco/scoring";
import { ArrowRight, ExternalLink, Info } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { paths } from "../../app/paths";
import { usePageTitle } from "../../app/usePageTitle";
import { Badge } from "../../components/ui/Badge";
import { LinkButton } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Container } from "../../components/ui/Container";
import { Panel } from "../../components/ui/Panel";
import { SectionHeading } from "../../components/ui/SectionHeading";
import { REPO_URL } from "../../config";
import { cn } from "../../lib/cn";
import {
  CASE_STATUS_LABELS,
  EXPOSURE_BAND_DESCRIPTIONS,
  EXPOSURE_BAND_LABELS,
  INVOLVEMENT_ROLE_LABELS,
  OWN_BAND_DESCRIPTIONS,
  OWN_BAND_LABELS,
  RELATIONSHIP_STATUS_LABELS,
  RELATIONSHIP_TYPE_LABELS,
  SOURCE_TIER_EXPLANATIONS,
  SOURCE_TIER_LABELS,
} from "../../lib/labels";
import { formatBandRange, formatDecimal, formatWeight } from "../entities/formatters";
import { OWN_BAND_COLORS } from "../graph/palette";
import { contentCopy } from "./copy";
import { BulletList, CodeBlock, DataTable, Prose } from "./primitives";

const METHODOLOGY_DOC_URL = `${REPO_URL}/blob/main/docs/methodology.md`;
const METHODOLOGY_TOC = contentCopy.methodology.toc;

const EXPOSURE_BAND_SWATCH: Record<ExposureBand, string> = {
  none: "bg-rule",
  low: "bg-highlight/35",
  medium: "bg-highlight/60",
  high: "bg-highlight",
};

function MethodSection({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-24 border-t border-rule pt-8 first:border-t-0 first:pt-0"
    >
      <div className="flex items-baseline gap-3">
        <span
          aria-hidden="true"
          className="font-mono text-xs font-medium tracking-wide text-accent"
        >
          {number}
        </span>
        <h2 id={`${id}-heading`} className="font-display text-subtitle font-medium text-ink">
          {title}
        </h2>
      </div>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="pt-1 font-display text-xl font-medium text-ink sm:text-2xl">{children}</h3>;
}

function TocList({ onJump, activeId }: { onJump: (id: string) => void; activeId: string }) {
  const copy = contentCopy.methodology;
  return (
    <ol className="space-y-0.5">
      {copy.toc.map((item, index) => {
        const active = item.id === activeId;
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={active ? "location" : undefined}
              onClick={() => onJump(item.id)}
              className={cn(
                "flex w-full items-baseline gap-2.5 rounded-md px-2 py-2 text-left text-sm transition-colors",
                active
                  ? "bg-accent-soft text-accent-strong"
                  : "text-ink-muted hover:bg-paper-sunk hover:text-ink",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "font-mono text-[0.625rem] font-medium",
                  active ? "text-accent" : "text-ink-faint",
                )}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span
                className={cn(
                  active ? "font-medium" : "underline decoration-rule underline-offset-4",
                )}
              >
                {item.label}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function ownBandCell(band: OwnBand) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full border border-ink/10"
        style={{ backgroundColor: OWN_BAND_COLORS[band] }}
      />
      <span className="whitespace-nowrap">{OWN_BAND_LABELS[band]}</span>
    </span>
  );
}

function exposureBandCell(band: ExposureBand) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={cn(
          "size-2.5 shrink-0 rounded-full border border-highlight/20",
          EXPOSURE_BAND_SWATCH[band],
        )}
      />
      <span className="whitespace-nowrap">{EXPOSURE_BAND_LABELS[band]}</span>
    </span>
  );
}

export function MethodologyPage() {
  const copy = contentCopy.methodology;
  const sections = copy.sections;
  const readingGuide = sections.readingGuide;
  const [activeId, setActiveId] = useState<string>(METHODOLOGY_TOC[0]?.id ?? "");
  usePageTitle(copy.pageTitle);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let frame = 0;

    function updateActive() {
      frame = 0;
      const threshold = 180;
      let current: string = METHODOLOGY_TOC[0]?.id ?? "";
      for (const item of METHODOLOGY_TOC) {
        const element = document.getElementById(item.id);
        if (element === null) continue;
        if (element.getBoundingClientRect().top <= threshold) {
          current = item.id;
        }
      }
      if (current !== "") {
        setActiveId((previous) => (previous === current ? previous : current));
      }
    }

    function handleScroll() {
      if (frame !== 0) return;
      if (typeof window.requestAnimationFrame === "function") {
        frame = window.requestAnimationFrame(updateActive);
      } else {
        updateActive();
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame !== 0 && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frame);
      }
    };
  }, []);

  const ownCap = formatDecimal(OWN_WEIGHT_CAP, 2);
  const networkCap = formatDecimal(NETWORK_WEIGHT_CAP, 2);
  const penaltyFloor = formatDecimal(RECENCY_FLOOR, 2);
  const recencyRange = formatDecimal(RECENCY_RANGE, 2);
  const halfLife = String(RECENCY_HALF_LIFE_YEARS);
  const daysPerYear = formatDecimal(DAYS_PER_YEAR, 2);
  const decimal = (value: number) => formatDecimal(value, 2);

  const handleJump = (id: string) => {
    const element = document.getElementById(id);
    if (element && typeof element.scrollIntoView === "function") {
      setActiveId(id);
      element.scrollIntoView();
    }
  };

  const statusRows = CASE_STATUSES.map((status) => [
    CASE_STATUS_LABELS[status],
    decimal(OWN_STATUS_FACTORS[status]),
  ]);
  const roleRows = INVOLVEMENT_ROLES.map((role) => [
    INVOLVEMENT_ROLE_LABELS[role],
    decimal(OWN_ROLE_FACTORS[role]),
  ]);
  const severityRows = ([1, 2, 3, 4, 5] as const).map((level) => [
    String(level),
    decimal(SEVERITY_FACTORS[level]),
  ]);
  const sourceRows = SOURCE_TIERS.map((tier) => [
    SOURCE_TIER_LABELS[tier],
    decimal(SOURCE_TIER_FACTORS[tier]),
  ]);
  const nowrap = (value: string) => <span className="whitespace-nowrap">{value}</span>;
  const ownBandRows = OWN_BANDS.map((band) => [
    ownBandCell(band),
    nowrap(formatBandRange(OWN_BAND_RANGES[band].min, OWN_BAND_RANGES[band].max)),
    OWN_BAND_DESCRIPTIONS[band],
  ]);
  const exposureBandRows = EXPOSURE_BANDS.map((band) => [
    exposureBandCell(band),
    nowrap(formatBandRange(EXPOSURE_BAND_RANGES[band].min, EXPOSURE_BAND_RANGES[band].max)),
    EXPOSURE_BAND_DESCRIPTIONS[band],
  ]);
  const relationshipTypeRows = RELATIONSHIP_TYPES.map((type) => [
    RELATIONSHIP_TYPE_LABELS[type],
    decimal(RELATIONSHIP_TYPE_FACTORS[type]),
  ]);
  const relationshipStatusRows = RELATIONSHIP_STATUSES.map((status) => [
    RELATIONSHIP_STATUS_LABELS[status],
    decimal(RELATIONSHIP_STATUS_FACTORS[status]),
  ]);
  const tierRows = SOURCE_TIERS.map((tier) => [
    SOURCE_TIER_LABELS[tier],
    SOURCE_TIER_EXPLANATIONS[tier],
  ]);

  const exampleCopy = sections.conductaPropia.examples;
  const condenaFactors = {
    status: OWN_STATUS_FACTORS.final_conviction,
    role: OWN_ROLE_FACTORS.organizer,
    severity: SEVERITY_FACTORS[5],
    source: SOURCE_TIER_FACTORS.A,
    recency: 1,
  };
  const condenaWeight = round4(
    Math.min(
      condenaFactors.status *
        condenaFactors.role *
        condenaFactors.severity *
        condenaFactors.source *
        condenaFactors.recency,
      OWN_WEIGHT_CAP,
    ),
  );
  const condenaScore = Math.round(100 * condenaWeight);

  const sancionFactors = {
    status: OWN_STATUS_FACTORS.final_sanction,
    role: OWN_ROLE_FACTORS.organizer,
    severity: SEVERITY_FACTORS[4],
    source: SOURCE_TIER_FACTORS.A,
    recency: 1,
  };
  const sancionWeight = round4(
    Math.min(
      sancionFactors.status *
        sancionFactors.role *
        sancionFactors.severity *
        sancionFactors.source *
        sancionFactors.recency,
      OWN_WEIGHT_CAP,
    ),
  );
  const sancionScore = Math.round(100 * sancionWeight);

  const acusacionFactors = {
    status: OWN_STATUS_FACTORS.charges,
    role: OWN_ROLE_FACTORS.collaborator,
    severity: SEVERITY_FACTORS[3],
    source: SOURCE_TIER_FACTORS.B,
    recency: 1,
  };
  const acusacionWeight = round4(
    Math.min(
      acusacionFactors.status *
        acusacionFactors.role *
        acusacionFactors.severity *
        acusacionFactors.source *
        acusacionFactors.recency,
      OWN_WEIGHT_CAP,
    ),
  );
  const acusacionScore = Math.round(100 * acusacionWeight);

  const calcCell = (text: string) => (
    <code className="whitespace-nowrap font-mono text-xs">{text}</code>
  );
  const exampleRows = [
    [
      exampleCopy.condenaScenario,
      calcCell(
        exampleCopy.condenaCalc(
          ownCap,
          decimal(condenaFactors.status),
          decimal(condenaFactors.role),
          decimal(condenaFactors.severity),
          decimal(condenaFactors.source),
          decimal(condenaFactors.recency),
        ),
      ),
      formatWeight(condenaWeight),
      String(condenaScore),
      nowrap(OWN_BAND_LABELS[ownBandForScore(condenaScore)]),
    ],
    [
      exampleCopy.sancionScenario,
      calcCell(
        exampleCopy.sancionCalc(
          ownCap,
          decimal(sancionFactors.status),
          decimal(sancionFactors.role),
          decimal(sancionFactors.severity),
          decimal(sancionFactors.source),
          decimal(sancionFactors.recency),
        ),
      ),
      formatWeight(sancionWeight),
      String(sancionScore),
      nowrap(OWN_BAND_LABELS[ownBandForScore(sancionScore)]),
    ],
    [
      exampleCopy.acusacionScenario,
      calcCell(
        exampleCopy.acusacionCalc(
          decimal(acusacionFactors.status),
          decimal(acusacionFactors.role),
          decimal(acusacionFactors.severity),
          decimal(acusacionFactors.source),
          decimal(acusacionFactors.recency),
        ),
      ),
      formatWeight(acusacionWeight),
      String(acusacionScore),
      nowrap(OWN_BAND_LABELS[ownBandForScore(acusacionScore)]),
    ],
    [
      exampleCopy.absolucionScenario,
      calcCell(exampleCopy.absolucionCalc),
      exampleCopy.excludedWeight,
      "0",
      nowrap(OWN_BAND_LABELS[ownBandForScore(0)]),
    ],
  ];

  const spouseType = RELATIONSHIP_TYPE_FACTORS.spouse;
  const spouseOtherConduct = 0.85;
  const spouseSource = SOURCE_TIER_FACTORS.A;
  const spouseStatus = RELATIONSHIP_STATUS_FACTORS.active;
  const spouseRaw = spouseType * spouseOtherConduct * spouseSource * spouseStatus;
  const spouseWeight = round4(Math.min(spouseRaw, NETWORK_WEIGHT_CAP));
  const spouseScore = Math.round(100 * spouseWeight);
  const spouseBand = exposureBandForScore(spouseScore);
  const spouseBandLabel = EXPOSURE_BAND_LABELS[spouseBand];

  const statusA = decimal(SOURCE_TIER_FACTORS.A);
  const statusB = decimal(SOURCE_TIER_FACTORS.B);
  const statusC = decimal(SOURCE_TIER_FACTORS.C);
  const relActive = decimal(RELATIONSHIP_STATUS_FACTORS.active);
  const relEnded = decimal(RELATIONSHIP_STATUS_FACTORS.ended);
  const relDisputed = decimal(RELATIONSHIP_STATUS_FACTORS.disputed);

  return (
    <>
      <section className="border-b border-rule">
        <Container className="py-10 sm:py-14 lg:py-16">
          <SectionHeading
            as="h1"
            size="lg"
            eyebrow={`${copy.eyebrow} · v${METHODOLOGY_VERSION}`}
            title={copy.title}
            description={copy.lede(METHODOLOGY_VERSION)}
          />
          <Panel tone="accent" padding="md" className="relative mt-8 max-w-4xl overflow-hidden">
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-accent" />
            <p className="font-display text-lg italic leading-relaxed text-accent-strong sm:text-xl">
              {copy.introQuote}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-accent/20 pt-3 text-xs leading-relaxed text-accent-strong">
              <Badge tone="accent">{copy.versionBadge(METHODOLOGY_VERSION)}</Badge>
              <span>{copy.frozenNote(METHODOLOGY_VERSION)}</span>
            </div>
          </Panel>
        </Container>
      </section>

      <Container className="py-10 sm:py-14">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-3">
            <details className="rounded-card border border-rule bg-paper-raised p-4 shadow-card lg:hidden">
              <summary className="cursor-pointer rounded-sm text-sm font-medium text-ink">
                {copy.tocTitle}
              </summary>
              <nav aria-label={copy.tocLabel} className="mt-3">
                <TocList onJump={handleJump} activeId={activeId} />
              </nav>
            </details>

            <nav aria-label={copy.tocLabel} className="hidden lg:sticky lg:top-24 lg:block">
              <p className="px-2 text-[0.6875rem] font-semibold uppercase tracking-label text-ink-faint">
                {copy.tocTitle}
              </p>
              <div className="mt-2">
                <TocList onJump={handleJump} activeId={activeId} />
              </div>
              <p className="mt-4 border-t border-rule px-2 pt-3 text-xs text-ink-faint">
                {copy.tocFooterVersion(METHODOLOGY_VERSION)}
              </p>
            </nav>
          </div>

          <div className="min-w-0 space-y-12 lg:col-span-9">
            <MethodSection
              id="dos-ejes"
              number={sections.dosEjes.number}
              title={sections.dosEjes.title}
            >
              <Prose>{sections.dosEjes.p1}</Prose>
              <Prose>{sections.dosEjes.p2}</Prose>
              <div className="grid gap-5 md:grid-cols-2">
                {sections.dosEjes.axes.map((axis, index) => (
                  <Card
                    key={axis.title}
                    as="article"
                    padding="lg"
                    className="relative flex flex-col overflow-hidden"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-0 top-0 h-1",
                        index === 0 ? "bg-accent" : "bg-highlight",
                      )}
                    />
                    <p
                      className={cn(
                        "text-eyebrow font-semibold uppercase",
                        index === 0 ? "text-accent" : "text-highlight",
                      )}
                    >
                      {axis.index} · {axis.eyebrow}
                    </p>
                    <h3 className="mt-2 font-display text-2xl font-medium text-ink">
                      {axis.title}
                    </h3>
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-muted">
                      {axis.description}
                    </p>
                    <p className="mt-4 border-t border-rule pt-3 text-sm font-medium text-ink">
                      {axis.note}
                    </p>
                  </Card>
                ))}
              </div>
              <Panel
                tone="accent"
                padding="sm"
                className="flex items-start gap-3 text-sm leading-relaxed"
              >
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
                <div>
                  <p className="font-medium">{sections.dosEjes.warningTitle}</p>
                  <p className="mt-1">{sections.dosEjes.warning}</p>
                </div>
              </Panel>
            </MethodSection>

            <MethodSection
              id="conducta-propia"
              number={sections.conductaPropia.number}
              title={sections.conductaPropia.title}
            >
              <Prose>{sections.conductaPropia.intro}</Prose>
              <SubHeading>{sections.conductaPropia.factorsHeading}</SubHeading>
              <Prose>{sections.conductaPropia.factorsIntro}</Prose>
              <div className="grid items-start gap-6 xl:grid-cols-2">
                <DataTable
                  caption={sections.conductaPropia.statusTableCaption}
                  headers={sections.conductaPropia.statusTableHeaders}
                  rows={statusRows}
                  size="sm"
                  numericColumns={[1]}
                />
                <DataTable
                  caption={sections.conductaPropia.rolesTableCaption}
                  headers={sections.conductaPropia.rolesTableHeaders}
                  rows={roleRows}
                  size="sm"
                  numericColumns={[1]}
                />
                <DataTable
                  caption={sections.conductaPropia.severityTableCaption}
                  headers={sections.conductaPropia.severityTableHeaders}
                  rows={severityRows}
                  size="sm"
                  numericColumns={[1]}
                />
                <DataTable
                  caption={sections.conductaPropia.sourceTableCaption}
                  headers={sections.conductaPropia.sourceTableHeaders}
                  rows={sourceRows}
                  size="sm"
                  numericColumns={[1]}
                />
              </div>
              <Prose className="text-sm">{sections.conductaPropia.sourceNote}</Prose>
              <Prose className="text-sm">{sections.conductaPropia.excludedNote}</Prose>

              <SubHeading>{sections.conductaPropia.recencyHeading}</SubHeading>
              <div className="grid gap-4 xl:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-medium text-ink-muted">
                    {sections.conductaPropia.recencyAgeLabel}
                  </p>
                  <CodeBlock
                    label={sections.conductaPropia.recencyAgeLabel}
                    code={sections.conductaPropia.ageFormula(daysPerYear)}
                    wrap
                  />
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-ink-muted">
                    {sections.conductaPropia.recencyFormulaLabel}
                  </p>
                  <CodeBlock
                    label={sections.conductaPropia.recencyFormulaLabel}
                    code={sections.conductaPropia.recencyFormula(
                      penaltyFloor,
                      recencyRange,
                      halfLife,
                    )}
                    wrap
                  />
                </div>
              </div>
              <Prose className="text-sm">
                {sections.conductaPropia.recencyFloorNote(penaltyFloor)}
              </Prose>

              <SubHeading>{sections.conductaPropia.formulasHeading}</SubHeading>
              <Prose>{sections.conductaPropia.round4Note}</Prose>
              <CodeBlock
                label={sections.conductaPropia.weightFormulaLabel}
                code={sections.conductaPropia.weightFormula(ownCap)}
                wrap
              />
              <Prose className="text-sm">{sections.conductaPropia.weightCapNote(ownCap)}</Prose>
              <Prose>{sections.conductaPropia.aggregationText}</Prose>
              <CodeBlock
                label={sections.conductaPropia.aggregationText}
                code={sections.conductaPropia.aggregationFormula}
                wrap
              />
              <Prose>{sections.conductaPropia.aggregationNote}</Prose>
              <Prose className="text-sm">{sections.conductaPropia.orderingText}</Prose>

              <SubHeading>{sections.conductaPropia.bandsHeading}</SubHeading>
              <DataTable
                caption={sections.conductaPropia.bandsTableCaption}
                headers={sections.conductaPropia.bandsTableHeaders}
                rows={ownBandRows}
                size="md"
              />

              <SubHeading>{sections.conductaPropia.examplesHeading}</SubHeading>
              <DataTable
                caption={sections.conductaPropia.examplesCaption}
                headers={sections.conductaPropia.examplesHeaders}
                rows={exampleRows}
                size="lg"
                numericColumns={[2, 3]}
              />
            </MethodSection>

            <MethodSection
              id="exposicion"
              number={sections.exposicion.number}
              title={sections.exposicion.title}
            >
              <Prose>{sections.exposicion.intro}</Prose>
              <SubHeading>{sections.exposicion.rulesTitle}</SubHeading>
              <BulletList
                ordered
                items={[
                  sections.exposicion.rule1,
                  sections.exposicion.rule2(statusA, statusB, statusC),
                  sections.exposicion.rule3,
                  sections.exposicion.rule4,
                  sections.exposicion.rule5(relActive, relEnded, relDisputed),
                  sections.exposicion.rule6(networkCap),
                ]}
              />
              <div className="grid items-start gap-6 xl:grid-cols-2">
                <DataTable
                  caption={sections.exposicion.typeTableCaption}
                  headers={sections.exposicion.typeTableHeaders}
                  rows={relationshipTypeRows}
                  size="sm"
                  numericColumns={[1]}
                />
                <DataTable
                  caption={sections.exposicion.statusTableCaption}
                  headers={sections.exposicion.statusTableHeaders}
                  rows={relationshipStatusRows}
                  size="sm"
                  numericColumns={[1]}
                />
              </div>

              <SubHeading>{sections.exposicion.resultsHeading}</SubHeading>
              <BulletList items={sections.exposicion.results} />
              <Prose className="text-sm">{sections.exposicion.weightCapNote(networkCap)}</Prose>
              <DataTable
                caption={sections.exposicion.bandsTableCaption}
                headers={sections.exposicion.bandsTableHeaders}
                rows={exposureBandRows}
                size="md"
              />

              <Panel tone="highlight" padding="md" className="relative overflow-hidden">
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-highlight" />
                <h3 className="font-display text-xl font-medium text-ink">
                  {sections.exposicion.exampleTitle}
                </h3>
                <p className="mt-2 max-w-prose text-sm leading-relaxed text-highlight-strong">
                  {sections.exposicion.exampleText({
                    typeFactor: decimal(spouseType),
                    otherScore: String(Math.round(spouseOtherConduct * 100)),
                    otherConduct: decimal(spouseOtherConduct),
                    sourceFactor: decimal(spouseSource),
                    statusFactor: decimal(spouseStatus),
                    raw: decimal(spouseRaw),
                    cap: networkCap,
                    weight: formatWeight(spouseWeight),
                    score: String(spouseScore),
                    bandLabel: spouseBandLabel,
                    bandKey: spouseBand,
                  })}
                </p>
              </Panel>
            </MethodSection>

            <MethodSection
              id="que-no-suma"
              number={sections.queNoSuma.number}
              title={sections.queNoSuma.title}
            >
              <Prose>{sections.queNoSuma.intro}</Prose>
              <BulletList items={sections.queNoSuma.items} />
              <Panel tone="accent" padding="sm" className="text-sm leading-relaxed">
                <p className="font-medium">{sections.queNoSuma.noteTitle}</p>
                <p className="mt-1">{sections.queNoSuma.note}</p>
              </Panel>
            </MethodSection>

            <MethodSection
              id="fuentes"
              number={sections.fuentes.number}
              title={sections.fuentes.title}
            >
              <Prose>{sections.fuentes.intro}</Prose>
              <DataTable
                caption={sections.fuentes.tiersTableCaption}
                headers={sections.fuentes.tiersTableHeaders}
                rows={tierRows}
                size="md"
              />
              <SubHeading>{sections.fuentes.rulesTitle}</SubHeading>
              <BulletList items={sections.fuentes.rules} />
            </MethodSection>

            <MethodSection
              id="limites"
              number={sections.limites.number}
              title={sections.limites.title}
            >
              <Prose>{sections.limites.intro}</Prose>
              <BulletList items={sections.limites.items} />
              <Card as="section" padding="md">
                <h3 className="font-display text-xl font-medium text-ink">
                  {sections.limites.versionTitle}
                </h3>
                <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-muted">
                  {sections.limites.versionText(METHODOLOGY_VERSION)}
                </p>
              </Card>
            </MethodSection>

            <section aria-labelledby="guia-lectura-heading" className="border-t border-rule pt-8">
              <p className="text-eyebrow font-semibold uppercase text-accent">
                {readingGuide.eyebrow}
              </p>
              <h2
                id="guia-lectura-heading"
                className="mt-2 font-display text-subtitle font-medium text-ink"
              >
                {readingGuide.title}
              </h2>
              <p className="mt-4 max-w-prose text-base leading-relaxed text-ink-muted">
                {readingGuide.description}
              </p>
              <ol className="mt-6 grid gap-4 sm:grid-cols-2">
                {readingGuide.steps.map((step, index) => (
                  <li
                    key={step.title}
                    className="rounded-card border border-rule bg-paper-raised p-4 shadow-card"
                  >
                    <span
                      aria-hidden="true"
                      className="font-mono text-[0.6875rem] font-semibold text-accent"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-2 font-display text-lg font-medium text-ink">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">{step.text}</p>
                  </li>
                ))}
              </ol>
            </section>

            <Card as="section" padding="lg" className="relative overflow-hidden">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
              <p className="text-eyebrow font-semibold uppercase text-accent">
                {sections.closing.eyebrow}
              </p>
              <h2 className="mt-2 font-display text-2xl font-medium text-ink">
                {sections.closing.title}
              </h2>
              <p className="mt-3 max-w-prose text-sm leading-relaxed text-ink-muted sm:text-base">
                {sections.closing.description}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <LinkButton to={paths.explorer}>
                  {sections.closing.exploreCta}
                  <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
                <LinkButton to={paths.data} variant="secondary">
                  {sections.closing.dataCta}
                </LinkButton>
                <LinkButton href={METHODOLOGY_DOC_URL} target="_blank" variant="secondary">
                  {sections.closing.githubCta}
                  <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                </LinkButton>
              </div>
            </Card>
          </div>
        </div>
      </Container>
    </>
  );
}
