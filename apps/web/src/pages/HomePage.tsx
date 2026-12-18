import { ArrowRight, FileText, Info, Scale, WifiOff } from "lucide-react";
import { Link } from "react-router-dom";
import { paths } from "../app/paths";
import { usePageTitle } from "../app/usePageTitle";
import { LinkButton } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Container } from "../components/ui/Container";
import { Panel } from "../components/ui/Panel";
import { SectionHeading } from "../components/ui/SectionHeading";
import { copy } from "../i18n";
import { cn } from "../lib/cn";
import { HeroGraphMotif } from "./HeroGraphMotif";

const principleIcons = [FileText, Scale, WifiOff] as const;

export function HomePage() {
  usePageTitle();

  return (
    <>
      <section className="relative overflow-hidden border-b border-rule">
        <div
          aria-hidden="true"
          className="bg-paper-grid pointer-events-none absolute inset-0 opacity-30"
        />
        <Container className="relative grid gap-12 py-16 sm:py-20 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-28">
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
            <figure className="relative rounded-panel border border-rule bg-paper-raised p-5 shadow-card sm:p-6">
              <div className="flex items-center justify-between gap-3 text-[0.625rem] font-semibold uppercase tracking-label text-ink-muted">
                <span>{copy.home.hero.figureLabel}</span>
                <span aria-hidden="true" className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-accent" />
                  <span className="size-1.5 rounded-full bg-highlight" />
                  <span className="size-1.5 rounded-full bg-ink-faint" />
                </span>
              </div>
              <HeroGraphMotif className="mt-4" />
              <figcaption className="mt-4">
                <p className="text-xs leading-relaxed text-ink-muted">
                  {copy.home.hero.figureCaption}
                </p>
                <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-rule pt-3 text-xs font-medium text-ink-muted">
                  <li className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full border border-ink bg-paper"
                    />
                    {copy.home.hero.legend.person}
                  </li>
                  <li className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-[2px] border border-accent bg-accent-soft"
                    />
                    {copy.home.hero.legend.organization}
                  </li>
                  <li className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2 shrink-0 rotate-45 border border-highlight bg-highlight-soft"
                    />
                    {copy.home.hero.legend.case}
                  </li>
                  <li className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full border border-rule-strong bg-paper-raised"
                    />
                    {copy.home.hero.legend.source}
                  </li>
                </ul>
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
          <div className="mt-10 grid gap-5 sm:mt-12 md:grid-cols-2">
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
                      "size-2.5 rounded-full",
                      index === 0 ? "bg-accent" : "bg-highlight",
                    )}
                  />
                </div>
                <h3 className="mt-6 font-display text-3xl font-medium tracking-tight text-ink">
                  {axis.title}
                </h3>
                <p className="mt-4 flex-1 text-base leading-relaxed text-ink-muted">
                  {axis.description}
                </p>
                <p className="mt-6 border-t border-rule pt-4 text-sm font-medium text-ink">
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
          <div className="mt-10 grid gap-8 sm:mt-12 md:grid-cols-3 md:gap-0">
            {copy.home.principles.items.map((principle, index) => {
              const Icon = principleIcons[index] ?? FileText;
              return (
                <article
                  key={principle.title}
                  className={cn(
                    "md:px-8",
                    index === 0 && "md:pl-0",
                    index === 2 && "md:pr-0",
                    index > 0 && "md:border-l md:border-rule",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full border border-rule bg-paper text-accent">
                      <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
                    </span>
                    <span className="text-eyebrow font-semibold uppercase text-ink-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-2xl font-medium text-ink">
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
        className="surface-dark bg-ink py-section text-paper"
        aria-labelledby="closing-heading"
      >
        <Container className="grid gap-8 lg:grid-cols-12 lg:items-end lg:gap-10">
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
                className="inline-flex items-center justify-center rounded-sm px-3 py-2 text-sm font-medium text-paper underline decoration-rule-strong underline-offset-4 transition-colors hover:text-highlight-soft hover:decoration-highlight-soft"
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
