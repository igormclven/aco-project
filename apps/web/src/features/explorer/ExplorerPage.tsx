import { Network, RotateCcw, TriangleAlert } from "lucide-react";
import { usePageTitle } from "../../app/usePageTitle";
import { Button } from "../../components/ui/Button";
import { Container } from "../../components/ui/Container";
import { EmptyState } from "../../components/ui/EmptyState";
import { useSearchEngine } from "../../data";
import { explorerCopy } from "./copy";
import { ExplorerWorkspace } from "./ExplorerWorkspace";

function ExplorerLoading() {
  return (
    <div role="status" aria-live="polite" className="mt-8">
      <p className="text-sm font-medium text-ink">{explorerCopy.loading.status}</p>
      <p className="mt-1 text-xs text-ink-muted">{explorerCopy.loading.detail}</p>
      <div
        aria-hidden="true"
        className="mt-5 grid animate-pulse gap-5 lg:grid-cols-[19.5rem_minmax(0,1fr)]"
      >
        <div className="space-y-4 rounded-panel border border-rule bg-paper-raised p-5 shadow-card">
          <div className="h-4 w-24 rounded bg-paper-sunk" />
          <div className="h-11 w-full rounded-md bg-paper-sunk" />
          <div className="h-14 w-full rounded-md bg-paper-sunk" />
          <div className="h-px w-full bg-rule" />
          <div className="h-4 w-20 rounded bg-paper-sunk" />
          <div className="space-y-2">
            <div className="h-9 w-full rounded bg-paper-sunk" />
            <div className="h-9 w-4/5 rounded bg-paper-sunk" />
            <div className="h-9 w-3/5 rounded bg-paper-sunk" />
          </div>
          <div className="h-16 w-full rounded-md bg-paper-sunk" />
        </div>
        <div className="min-h-[380px] rounded-panel border border-rule bg-paper-raised shadow-card lg:min-h-[580px]">
          <div className="h-12 border-b border-rule bg-paper" />
          <div className="flex h-[calc(100%-3rem)] items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-ink-faint">
              <Network aria-hidden="true" className="size-8" strokeWidth={1.5} />
              <span className="text-xs">{explorerCopy.loading.detail}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Página del explorador: cabecera editorial y estados de carga/error/ready. */
export function ExplorerPage() {
  usePageTitle(explorerCopy.header.title);
  const resource = useSearchEngine();

  return (
    <Container size="wide" className="py-6 sm:py-7 lg:py-8">
      <header>
        <p className="flex items-center gap-2.5 text-eyebrow font-semibold uppercase text-accent">
          <span aria-hidden="true" className="h-px w-6 shrink-0 bg-accent" />
          {explorerCopy.header.eyebrow}
        </p>
        <h1 className="mt-2.5 font-display text-subtitle font-medium text-ink">
          {explorerCopy.header.title}
        </h1>
        <p className="mt-3 max-w-4xl text-sm leading-relaxed text-ink-muted sm:text-base">
          {explorerCopy.header.description}
        </p>
      </header>

      {resource.status === "loading" ? <ExplorerLoading /> : null}

      {resource.status === "error" ? (
        <div role="alert" className="mt-8">
          <EmptyState
            icon={<TriangleAlert className="size-5" strokeWidth={1.75} />}
            title={explorerCopy.error.title}
            description={
              <>
                <span className="block">{explorerCopy.error.description}</span>
                <span className="mt-2 block break-words text-xs text-ink-faint">
                  {explorerCopy.error.detailLabel}: {resource.error.message}
                </span>
              </>
            }
            action={
              <Button type="button" variant="primary" onClick={resource.retry}>
                <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {explorerCopy.error.retry}
              </Button>
            }
            className="min-h-72"
          />
        </div>
      ) : null}

      {resource.status === "ready" ? (
        <ExplorerWorkspace bootstrap={resource.data} engine={resource.engine} />
      ) : null}
    </Container>
  );
}
