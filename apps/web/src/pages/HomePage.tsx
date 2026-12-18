import { RELATIONSHIP_FAMILIES } from "@aco/schema";
import { ArrowRight, FileText, Info, Scale, WifiOff } from "lucide-react";
import { Link } from "react-router-dom";
import { paths } from "../app/paths";
import { usePageTitle } from "../app/usePageTitle";
import { LinkButton } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Container } from "../components/ui/Container";
import { Panel } from "../components/ui/Panel";
import { SectionHeading } from "../components/ui/SectionHeading";
import {
  FAMILY_COLORS,
  GRAPH_CANVAS_COLORS,
  ORGANIZATION_COLORS,
  OWN_BAND_COLORS,
} from "../features/graph/palette";
import { copy } from "../i18n";
import { cn } from "../lib/cn";
import { RELATIONSHIP_FAMILY_LABELS } from "../lib/labels";
import { HeroGraphMotif } from "./HeroGraphMotif";

const principleIcons = [FileText, Scale, WifiOff] as const;

/** Muestra de persona: círculo de papel con anillo y punto de banda propia. */
function PersonLegendSample() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 22 22" className="size-5 shrink-0">
      <circle
        cx="11"
        cy="11"
        r="7.5"
        fill={GRAPH_CANVAS_COLORS.background}
        stroke={OWN_BAND_COLORS.medium}
        strokeWidth="1.8"
      />
      <circle cx="11" cy="11" r="2.1" fill={OWN_BAND_COLORS.medium} />
    </svg>
  );
}

/** Muestra de organización: ficha cuadrada redondeada ocre con regla interior. */
function OrganizationLegendSample() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 22 22" className="size-5 shrink-0">
      <rect
        x="3.5"
        y="5"
        width="15"
        height="12"
        rx="2.6"
        fill={ORGANIZATION_COLORS.fill}
        stroke={ORGANIZATION_COLORS.stroke}
        strokeWidth="1.5"
      />
      <path
        d="M8 11h6"
        fill="none"
        stroke={ORGANIZATION_COLORS.tick}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Muestra de vínculo: misma familia para ambos estados; cambia el patrón. */
function LinkLegendSample({ dashed = false }: { dashed?: boolean }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 28 10" className="h-2.5 w-7 shrink-0">
      <path
        d="M 2 5 H 26"
        fill="none"
        stroke={FAMILY_COLORS.business}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeDasharray={dashed ? "4.5 4" : undefined}
      />
    </svg>
  );
}

export function HomePage() {
  usePageTitle();

  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div
          aria-hidden="true"
          className="bg-paper-grid pointer-events-none absolute inset-0 opacity-25"
        />
        <Container className="relative grid gap-12 pb-16 pt-14 sm:pb-20 sm:pt-16 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pb-24 lg:pt-22">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-3 text-eyebrow font-semibold uppercase text-accent">
              <span aria-hidden="true" className="h-px w-8 shrink-0 bg-accent" />
              {copy.home.hero.eyebrow}
            </p>
            <h1 className="mt-6 font-display text-display font-medium text-ink">
              {copy.home.hero.titleLead}{" "}
              <em className="font-normal italic text-accent">{copy.home.hero.titleAccent}</em>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-relaxed text-ink-muted sm:text-xl">
              {copy.home.hero.lead}
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <LinkButton to={paths.explorer} size="lg">
                {copy.home.hero.primaryCta}
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
              <LinkButton to={paths.methodology} variant="secondary" size="lg">
                {copy.home.hero.secondaryCta}
              </LinkButton>
            </div>
          </div>

          <div className="lg:col-span-5">
            <figure className="relative overflow-hidden rounded-panel border border-rule bg-paper-raised shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-rule px-4 py-3 sm:px-5">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-label text-ink-muted">
                  {copy.home.hero.figureLabel}
                </p>
                <p className="flex items-center gap-2 text-[0.625rem] font-medium uppercase tracking-label text-ink-faint">
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-highlight"
                  />
                  {copy.home.hero.figurePlate}
                </p>
              </div>
              <div className="p-3 sm:p-4">
                <div className="overflow-hidden rounded-card border border-rule/80 bg-paper-raised">
                  <HeroGraphMotif />
                </div>
              </div>
              <figcaption className="border-t border-rule px-4 pb-4 pt-3.5 sm:px-5 sm:pb-5">
                <p className="text-xs leading-relaxed text-ink-muted sm:text-[0.8125rem]">
                  {copy.home.hero.figureCaption}
                </p>
                <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-rule pt-3.5 text-xs font-medium text-ink-muted">
                  <li className="flex items-center gap-2.5">
                    <PersonLegendSample />
                    <span className="leading-snug">{copy.home.hero.legend.person}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <OrganizationLegendSample />
                    <span className="leading-snug">{copy.home.hero.legend.organization}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <LinkLegendSample />
                    <span className="leading-snug">{copy.home.hero.legend.linkActive}</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <LinkLegendSample dashed />
                    <span className="leading-snug">{copy.home.hero.legend.linkEnded}</span>
                  </li>
                </ul>
                <div className="mt-4 border-t border-rule pt-3">
                  <p className="text-[0.625rem] font-semibold uppercase tracking-label text-ink-muted">
                    {copy.home.hero.legend.familiesLabel}
                  </p>
                  <ul className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[0.6875rem] font-medium text-ink-muted">
                    {RELATIONSHIP_FAMILIES.map((family) => (
                      <li key={family} className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className="h-[3px] w-4 shrink-0 rounded-full"
                          style={{ backgroundColor: FAMILY_COLORS[family] }}
                        />
                        {RELATIONSHIP_FAMILY_LABELS[family]}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2.5 text-[0.6875rem] leading-relaxed text-ink-muted">
                    {copy.home.hero.legend.note}
                  </p>
                </div>
              </figcaption>
            </figure>
          </div>
        </Container>
      </section>

      <section className="border-b border-rule py-section" aria-labelledby="axes-heading">
        <Container>
          <SectionHeading
            id="axes-heading"
            eyebrow={copy.home.axes.eyebrow}
            title={copy.home.axes.title}
            description={copy.home.axes.description}
          />
          <div className="mt-10 grid gap-5 sm:mt-12 md:grid-cols-2 md:gap-6">
            {copy.home.axes.items.map((axis, index) => (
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
                <div className="flex items-center justify-between gap-4">
                  <span className="text-eyebrow font-semibold uppercase text-ink-muted">
                    {axis.index}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-1.5 w-8 rounded-full",
                      index === 0 ? "bg-accent" : "bg-highlight",
                    )}
                  />
                </div>
                <h3 className="mt-5 font-display text-3xl font-medium tracking-tight text-ink">
                  {axis.title}
                </h3>
                <p className="mt-4 flex-1 text-base leading-relaxed text-ink-muted">
                  {axis.description}
                </p>
                <p className="mt-6 border-t border-rule pt-4 text-sm font-medium leading-snug text-ink">
                  {axis.note}
                </p>
              </Card>
            ))}
          </div>
          <Panel
            tone="accent"
            padding="sm"
            className="mt-8 flex items-start gap-3 text-sm leading-relaxed"
          >
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            <p>{copy.home.axes.disclaimer}</p>
          </Panel>
        </Container>
      </section>

      <section
        className="border-b border-rule bg-paper-raised py-section"
        aria-labelledby="principles-heading"
      >
        <Container>
          <SectionHeading
            id="principles-heading"
            eyebrow={copy.home.principles.eyebrow}
            title={copy.home.principles.title}
          />
          <div className="mt-10 grid gap-8 sm:mt-12 md:grid-cols-3 md:gap-10">
            {copy.home.principles.items.map((principle, index) => {
              const Icon = principleIcons[index] ?? FileText;
              return (
                <article key={principle.title} className="border-t border-rule pt-5 sm:pt-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-sans text-xs font-semibold tabular-nums tracking-label text-accent">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="flex size-9 items-center justify-center rounded-full border border-rule bg-paper text-accent">
                      <Icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-2xl font-medium text-ink">
                    {principle.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                    {principle.description}
                  </p>
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      <section
        className="surface-dark relative overflow-hidden bg-ink py-section text-paper"
        aria-labelledby="closing-heading"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-28 -top-32 size-[26rem] rounded-full border border-paper/10" />
          <div className="absolute -right-10 top-8 size-[17rem] rounded-full border border-paper/5" />
          <div className="absolute bottom-10 left-0 h-px w-32 bg-highlight-soft/25 sm:w-48" />
        </div>
        <Container className="relative grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-10">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-3 text-eyebrow font-semibold uppercase text-highlight-soft">
              <span aria-hidden="true" className="h-px w-8 shrink-0 bg-highlight-soft" />
              {copy.home.closing.eyebrow}
            </p>
            <h2
              id="closing-heading"
              className="mt-4 font-display text-title font-medium text-paper"
            >
              {copy.home.closing.title}
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-base leading-relaxed text-paper/80 sm:text-lg">
              {copy.home.closing.description}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <LinkButton to={paths.explorer} variant="inverse">
                {copy.home.closing.primaryCta}
                <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </LinkButton>
              <Link
                to={paths.methodology}
                className="inline-flex min-h-11 items-center justify-center rounded-sm px-3 py-2 text-sm font-medium text-paper underline decoration-rule-strong underline-offset-4 transition-colors hover:text-highlight-soft hover:decoration-highlight-soft"
              >
                {copy.home.closing.secondaryCta}
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
