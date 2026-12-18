import { CircleAlert, RefreshCw, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { paths } from "../../../app/paths";
import { Button, LinkButton } from "../../../components/ui/Button";
import { Container } from "../../../components/ui/Container";
import { copy as shellCopy } from "../../../i18n";
import { cn } from "../../../lib/cn";
import { entitiesCopy } from "../copy";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

/** Migas de pan accesibles para las fichas. */
export function Breadcrumbs({
  items,
  className,
}: {
  items: readonly BreadcrumbItem[];
  className?: string;
}) {
  return (
    <nav
      aria-label={entitiesCopy.common.breadcrumbLabel}
      className={cn("text-xs text-ink-muted", className)}
    >
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, index) => (
          <li key={item.label} className="inline-flex items-center gap-2">
            {index > 0 ? (
              <span aria-hidden="true" className="text-rule-strong">
                /
              </span>
            ) : null}
            {item.to ? (
              <Link
                to={item.to}
                className="rounded-sm underline decoration-rule-strong underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-ink">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export interface EntityLoadingStateProps {
  eyebrow: string;
  label: string;
}

/** Estado de carga con estructura editorial sobria y anuncio `role="status"`. */
export function EntityLoadingState({ eyebrow, label }: EntityLoadingStateProps) {
  return (
    <Container className="py-10 sm:py-14">
      <div role="status" aria-live="polite" className="space-y-8">
        <div>
          <p className="text-eyebrow font-semibold uppercase text-ink-muted">{eyebrow}</p>
          <p className="mt-2 text-sm font-medium text-ink-muted">{label}</p>
        </div>
        <div aria-hidden="true" className="space-y-6">
          <div className="flex items-center gap-2">
            <div className="h-3 w-14 rounded bg-paper-sunk" />
            <div className="h-3 w-16 rounded bg-paper-sunk" />
            <div className="h-3 w-14 rounded bg-paper-sunk" />
          </div>
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-8">
              <div className="h-3 w-32 rounded bg-paper-sunk" />
              <div className="h-12 w-2/3 max-w-xl rounded bg-paper-sunk" />
              <div className="h-4 w-full max-w-2xl rounded bg-paper-sunk" />
              <div className="h-4 w-5/6 max-w-xl rounded bg-paper-sunk" />
              <div className="h-4 w-3/5 max-w-md rounded bg-paper-sunk" />
            </div>
            <div className="rounded-panel border border-rule bg-paper-raised p-5 shadow-card lg:col-span-4">
              <div className="h-3 w-28 rounded bg-paper-sunk" />
              <div className="mt-4 space-y-4">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex items-center justify-between gap-4">
                    <div className="h-3 w-20 rounded bg-paper-sunk" />
                    <div className="h-3 w-24 rounded bg-paper-sunk" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {[0, 1].map((item) => (
              <div
                key={item}
                className="rounded-card border border-rule bg-paper-raised p-5 shadow-card sm:p-6"
              >
                <div className="h-3 w-24 rounded bg-paper-sunk" />
                <div className="mt-4 h-5 w-44 rounded bg-paper-sunk" />
                <div className="mt-5 h-12 w-32 rounded bg-paper-sunk" />
                <div className="mt-5 h-2 w-full rounded-pill bg-paper-sunk" />
                <div className="mt-4 h-3 w-full rounded bg-paper-sunk" />
                <div className="mt-2 h-3 w-4/5 rounded bg-paper-sunk" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Container>
  );
}

export interface EntityErrorStateProps {
  eyebrow: string;
  title?: string;
  description?: string;
  detail?: string;
  onRetry: () => void;
  retryLabel?: string;
}

/** Estado de error con mensaje claro, `role="alert"`, reintento y salidas de navegación. */
export function EntityErrorState({
  eyebrow,
  title = entitiesCopy.errors.title,
  description = entitiesCopy.errors.description,
  detail,
  onRetry,
  retryLabel = entitiesCopy.common.retry,
}: EntityErrorStateProps) {
  return (
    <Container size="narrow" className="py-12 sm:py-16">
      <div className="relative overflow-hidden rounded-panel border border-rule bg-paper-raised p-6 shadow-card sm:p-10">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
        <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
          {eyebrow}
        </p>
        <div role="alert" className="mt-4">
          <span
            aria-hidden="true"
            className="inline-flex size-11 items-center justify-center rounded-full border border-rule bg-paper text-accent"
          >
            <CircleAlert className="size-5" strokeWidth={1.75} />
          </span>
          <h1 className="mt-4 font-display text-title font-medium text-ink">{title}</h1>
          <p className="mt-4 max-w-prose text-base leading-relaxed text-ink-muted">{description}</p>
          {detail ? (
            <p className="mt-3 max-w-prose break-words text-xs leading-relaxed text-ink-faint">
              <span className="font-medium text-ink-muted">
                {entitiesCopy.errors.technicalDetailLabel}:
              </span>{" "}
              {detail}
            </p>
          ) : null}
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={onRetry} className="min-h-11">
            <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {retryLabel}
          </Button>
          <LinkButton to={paths.explorer} variant="secondary">
            {shellCopy.common.explore}
          </LinkButton>
          <LinkButton to={paths.home} variant="ghost">
            {shellCopy.common.backHome}
          </LinkButton>
        </div>
      </div>
    </Container>
  );
}

export interface EntityNotFoundStateProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

/** Estado para identificadores ausentes o registros inexistentes (sin alerta de error). */
export function EntityNotFoundState({
  eyebrow,
  title,
  description,
  actions,
}: EntityNotFoundStateProps) {
  return (
    <Container size="narrow" className="py-12 sm:py-16">
      <div className="relative overflow-hidden rounded-panel border border-rule bg-paper-raised p-6 shadow-card sm:p-10">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-accent" />
        <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
          {eyebrow}
        </p>
        <span
          aria-hidden="true"
          className="mt-4 inline-flex size-11 items-center justify-center rounded-full border border-rule bg-paper text-accent"
        >
          <SearchX className="size-5" strokeWidth={1.75} />
        </span>
        <h1 className="mt-4 font-display text-title font-medium text-ink">{title}</h1>
        <p className="mt-4 max-w-prose text-base leading-relaxed text-ink-muted">{description}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          {actions}
          <LinkButton to={paths.explorer} variant="secondary">
            {shellCopy.common.explore}
          </LinkButton>
          <LinkButton to={paths.home} variant="ghost">
            {shellCopy.common.backHome}
          </LinkButton>
        </div>
      </div>
    </Container>
  );
}
