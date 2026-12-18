import { FlaskConical } from "lucide-react";
import { SYNTHETIC_DEMO } from "../../config";
import { copy } from "../../i18n";
import { Container } from "../ui/Container";

/** Aviso persistente de que el dataset del MVP es sintético. */
export function DemoBanner() {
  if (!SYNTHETIC_DEMO) return null;

  return (
    <aside
      aria-label={copy.demoBanner.label}
      data-testid="demo-banner"
      className="border-b border-highlight/25 bg-highlight-soft text-highlight-strong"
    >
      <Container className="flex items-center justify-center gap-2 py-2.5 sm:gap-2.5">
        <FlaskConical aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        <p className="text-center text-xs font-medium leading-snug sm:text-sm">
          <strong className="font-semibold">{copy.demoBanner.title}</strong>
          <span aria-hidden="true"> · </span>
          <span>{copy.demoBanner.message}</span>
        </p>
      </Container>
    </aside>
  );
}
