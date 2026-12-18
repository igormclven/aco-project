import { ArrowLeft } from "lucide-react";
import { paths } from "../app/paths";
import { usePageTitle } from "../app/usePageTitle";
import { LinkButton } from "../components/ui/Button";
import { Container } from "../components/ui/Container";
import { SectionHeading } from "../components/ui/SectionHeading";
import { copy } from "../i18n";

export function NotFoundPage() {
  usePageTitle(copy.notFound.title);

  return (
    <Container className="py-16 sm:py-24">
      <div className="relative overflow-hidden rounded-panel border border-rule bg-paper-raised shadow-card">
        <div
          aria-hidden="true"
          className="bg-paper-grid pointer-events-none absolute inset-0 opacity-25"
        />
        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center lg:gap-10 lg:p-14">
          <div className="lg:col-span-4">
            <p
              aria-hidden="true"
              className="font-display text-[clamp(5rem,14vw,9rem)] font-medium leading-none tracking-tight text-rule-strong"
            >
              404
            </p>
            <span aria-hidden="true" className="mt-5 block h-px w-14 bg-rule-strong/70" />
          </div>
          <div className="lg:col-span-8">
            <SectionHeading
              as="h1"
              size="lg"
              eyebrow={copy.notFound.eyebrow}
              title={copy.notFound.title}
              description={copy.notFound.description}
            />
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton to={paths.home}>
                <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {copy.notFound.homeCta}
              </LinkButton>
              <LinkButton to={paths.explorer} variant="secondary">
                {copy.notFound.explorerCta}
              </LinkButton>
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}
