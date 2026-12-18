import { OWN_BANDS, RELATIONSHIP_FAMILIES } from "@aco/schema";
import { ChevronDown, Info } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "../../lib/cn";
import { OWN_BAND_LABELS, RELATIONSHIP_FAMILY_LABELS } from "../../lib/labels";
import { FAMILY_COLORS, ORGANIZATION_COLOR, OWN_BAND_COLORS } from "../graph/palette";
import { explorerCopy } from "./copy";

export interface GraphLegendProps {
  className?: string;
}

/** Leyenda del grafo: tipos de nodo, escala de conducta propia y familias de vínculos. */
export function GraphLegend({ className }: GraphLegendProps) {
  const [open, setOpen] = useState(false);
  const headingId = useId();
  const contentId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={cn("rounded-panel border border-rule bg-paper-raised shadow-card", className)}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        <h2
          id={headingId}
          className="font-sans text-eyebrow font-semibold uppercase tracking-label text-ink-muted"
        >
          {explorerCopy.legend.heading}
        </h2>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-ink transition-colors hover:bg-paper-sunk lg:hidden"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? explorerCopy.legend.hide : explorerCopy.legend.show}
          <ChevronDown
            aria-hidden="true"
            className={cn("size-4 transition-transform duration-150", open && "rotate-180")}
            strokeWidth={1.75}
          />
        </button>
      </div>

      <div
        id={contentId}
        className={cn(
          "border-t border-rule px-4 py-4 sm:px-5",
          open ? "block" : "hidden",
          "lg:block",
        )}
      >
        <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)_minmax(0,1.15fr)]">
          <div>
            <h3 className="font-sans text-eyebrow font-semibold uppercase tracking-label text-ink-muted">
              {explorerCopy.legend.nodesGroup}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-ink">
              <li className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: OWN_BAND_COLORS.medium }}
                />
                {explorerCopy.legend.person}
              </li>
              <li className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: ORGANIZATION_COLOR }}
                />
                {explorerCopy.legend.organization}
              </li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              {explorerCopy.legend.sizeNote}
            </p>
          </div>

          <div>
            <h3 className="font-sans text-eyebrow font-semibold uppercase tracking-label text-ink-muted">
              {explorerCopy.legend.bandsGroup}
            </h3>
            <ul className="mt-3 grid w-fit grid-flow-col grid-rows-3 gap-x-5 gap-y-1.5 text-xs text-ink">
              {OWN_BANDS.map((band) => (
                <li key={band} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full border border-rule-strong/50"
                    style={{ backgroundColor: OWN_BAND_COLORS[band] }}
                  />
                  {OWN_BAND_LABELS[band]}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-sans text-eyebrow font-semibold uppercase tracking-label text-ink-muted">
              {explorerCopy.legend.familiesGroup}
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-ink">
              {RELATIONSHIP_FAMILIES.map((family) => (
                <li key={family} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-0.5 w-4 shrink-0 rounded-full"
                    style={{ backgroundColor: FAMILY_COLORS[family] }}
                  />
                  {RELATIONSHIP_FAMILY_LABELS[family]}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              {explorerCopy.legend.statusNote}
            </p>
          </div>
        </div>

        <p className="mt-4 flex items-start gap-2 border-t border-rule pt-3 text-xs leading-relaxed text-ink-muted">
          <Info
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0 text-highlight"
            strokeWidth={1.75}
          />
          {explorerCopy.legend.exposureNote}
        </p>
      </div>
    </section>
  );
}
