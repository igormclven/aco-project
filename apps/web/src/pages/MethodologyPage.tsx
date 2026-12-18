import { BookOpen } from "lucide-react";
import { paths } from "../app/paths";
import { usePageTitle } from "../app/usePageTitle";
import { LinkButton } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { SectionHeading } from "../components/ui/SectionHeading";
import { copy } from "../i18n";

export function MethodologyPage() {
  usePageTitle(copy.methodology.title);

  return (
    <Container className="py-12 sm:py-16 lg:py-20">
      <SectionHeading
        as="h1"
        size="lg"
        eyebrow={copy.methodology.eyebrow}
        title={copy.methodology.title}
        description={copy.methodology.description}
      />

      <div className="mt-10 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <EmptyState
            icon={<BookOpen className="size-5" strokeWidth={1.75} />}
            title={copy.methodology.placeholderTitle}
            description={copy.methodology.placeholderDescription}
            action={
              <LinkButton to={paths.home} variant="secondary" size="sm">
                {copy.common.backHome}
              </LinkButton>
            }
            className="h-full"
          />
        </div>

        <Card as="section" padding="lg" className="lg:col-span-5">
          <h2 className="font-display text-2xl font-medium text-ink">
            {copy.methodology.plannedTitle}
          </h2>
          <ul className="mt-5 space-y-4">
            {copy.methodology.plannedItems.map((item, index) => (
              <li key={item} className="flex gap-3 text-sm leading-relaxed text-ink-muted">
                <span
                  aria-hidden="true"
                  className="mt-0.5 font-display text-sm font-semibold text-accent"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Container>
  );
}
