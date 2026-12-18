import { OWN_BANDS, RELATIONSHIP_FAMILIES } from "@aco/schema";
import { ChevronDown, Info } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "../../lib/cn";
import { OWN_BAND_LABELS, RELATIONSHIP_FAMILY_LABELS } from "../../lib/labels";
import { BandGlyph, EdgeLineGlyph, OrganizationGlyph, PersonGlyph } from "../graph/GraphGlyphs";
import { FAMILY_COLORS, OWN_BAND_COLORS } from "../graph/palette";
import { explorerCopy } from "./copy";

export interface GraphLegendProps {
  className?: string;
}

const headingClass = "font-sans text-eyebrow font-semibold uppercase tracking-label text-ink-muted";

/** Leyenda del grafo: gramática visual v2 con muestras reales. */
export function GraphLegend({ className }: GraphLegendProps) {
  const [open, setOpen] = useState(false);
  const headingId = useId();
  const contentId = useId();
  const linkSampleColor = FAMILY_COLORS.business;

  return (
    <section
      aria-labelledby={headingId}
      className={cn("rounded-panel border border-rule bg-paper-raised shadow-card", className)}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        <h2 id={headingId} className={headingClass}>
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
        <div className="grid gap-x-7 gap-y-5 md:grid-cols-2 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.05fr)]">
          <div>
            <h3 className={headingClass}>{explorerCopy.legend.nodesGroup}</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <li className="flex items-center gap-2.5">
                <PersonGlyph color={OWN_BAND_COLORS.medium} size={20} />
                <span className="leading-snug">{explorerCopy.legend.person}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <OrganizationGlyph size={20} />
                <span className="leading-snug">{explorerCopy.legend.organization}</span>
              </li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              {explorerCopy.legend.sizeNote}
            </p>
          </div>

          <div>
            <h3 className={headingClass}>{explorerCopy.legend.linksGroup}</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-ink">
              <li className="flex items-center gap-2.5">
                <span className="flex w-8 shrink-0 items-center justify-center">
                  <EdgeLineGlyph
                    color={linkSampleColor}
                    length={28}
                    height={12}
                    strokeWidth={1.8}
                  />
                </span>
                <span className="leading-snug">{explorerCopy.legend.activeLink}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex w-8 shrink-0 items-center justify-center">
                  <EdgeLineGlyph
                    color={linkSampleColor}
                    dashed
                    length={28}
                    height={12}
                    strokeWidth={1.8}
                  />
                </span>
                <span className="leading-snug">{explorerCopy.legend.inactiveLink}</span>
              </li>
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              {explorerCopy.legend.statusNote}
            </p>
          </div>

          <div>
            <h3 className={headingClass}>{explorerCopy.legend.bandsGroup}</h3>
            <ul className="mt-3 space-y-1.5 text-xs text-ink">
              {OWN_BANDS.map((band) => (
                <li key={band} className="flex items-center gap-2">
                  <BandGlyph band={band} size={14} />
                  <span className="leading-snug">{OWN_BAND_LABELS[band]}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className={headingClass}>{explorerCopy.legend.familiesGroup}</h3>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-ink">
              {RELATIONSHIP_FAMILIES.map((family) => (
                <li key={family} className="flex items-center gap-2">
                  <EdgeLineGlyph
                    color={FAMILY_COLORS[family]}
                    length={20}
                    height={10}
                    strokeWidth={1.7}
                  />
                  <span className="leading-snug">{RELATIONSHIP_FAMILY_LABELS[family]}</span>
                </li>
              ))}
            </ul>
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
