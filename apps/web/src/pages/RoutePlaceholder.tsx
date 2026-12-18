import { Compass } from "lucide-react";
import type { ReactNode } from "react";
import { usePageTitle } from "../app/usePageTitle";
import { Container } from "../components/ui/Container";
import { EmptyState } from "../components/ui/EmptyState";
import { SectionHeading } from "../components/ui/SectionHeading";

export interface RoutePlaceholderProps {
  eyebrow: string;
  title: string;
  description: string;
  placeholderTitle: string;
  placeholderDescription: string;
  identifierLabel?: string;
  identifier?: string;
  actions?: ReactNode;
  children?: ReactNode;
}

/** Estructura sobria para rutas que se implementarán en olas posteriores. */
export function RoutePlaceholder({
  eyebrow,
  title,
  description,
  placeholderTitle,
  placeholderDescription,
  identifierLabel,
  identifier,
  actions,
  children,
}: RoutePlaceholderProps) {
  usePageTitle(title);

  return (
    <Container className="py-12 sm:py-16 lg:py-20">
      <SectionHeading as="h1" size="lg" eyebrow={eyebrow} title={title} description={description} />

      {identifierLabel && identifier ? (
        <p className="mt-6 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-rule bg-paper-sunk px-3 py-2 text-sm text-ink-muted">
          <span className="font-medium text-ink">{identifierLabel}:</span>
          <code className="font-mono text-xs text-ink">{identifier}</code>
        </p>
      ) : null}

      <div className="mt-10 grid gap-6 lg:grid-cols-12">
        <div className={children ? "lg:col-span-7" : "lg:col-span-12"}>
          <EmptyState
            icon={<Compass className="size-5" strokeWidth={1.75} />}
            title={placeholderTitle}
            description={placeholderDescription}
            action={actions}
            className="h-full"
          />
        </div>
        {children ? <div className="lg:col-span-5">{children}</div> : null}
      </div>
    </Container>
  );
}
