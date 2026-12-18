import {
  type GraphNodeKind,
  OWN_BANDS,
  type OwnBand,
  RELATIONSHIP_FAMILIES,
  type RelationshipFamily,
} from "@aco/schema";
import { useId } from "react";
import { Button } from "../../components/ui/Button";
import { cn } from "../../lib/cn";
import { OWN_BAND_LABELS, RELATIONSHIP_FAMILY_LABELS } from "../../lib/labels";
import { BandGlyph, EdgeLineGlyph } from "../graph/GraphGlyphs";
import { FAMILY_COLORS } from "../graph/palette";
import { explorerCopy } from "./copy";
import {
  type ExplorerFilters,
  hasNarrowedFamilies,
  isDefaultFilters,
  type OwnBandFilter,
} from "./model";

export interface FilterPanelProps {
  filters: ExplorerFilters;
  onToggleKind: (kind: GraphNodeKind) => void;
  onToggleFamily: (family: RelationshipFamily) => void;
  onBandChange: (band: OwnBandFilter) => void;
  onToggleHideIsolated: () => void;
  onClear: () => void;
  totalNodes: number;
  totalEdges: number;
  isolatedCount: number;
  displayedNodeCount: number;
  displayedEdgeCount: number;
  filteredNodeCount: number;
  filteredEdgeCount: number;
  focusActive: boolean;
}

const legendClass =
  "mb-1.5 p-0 font-sans text-eyebrow font-semibold uppercase tracking-label text-ink-muted";
const optionRowClass =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1 text-sm text-ink transition-colors hover:bg-paper-sunk/75 focus-within:bg-paper-sunk/75 has-[:checked]:bg-accent-soft/45";
const compactRowClass =
  "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1 text-xs leading-snug text-ink transition-colors hover:bg-paper-sunk/75 focus-within:bg-paper-sunk/75 has-[:checked]:bg-accent-soft/45";
const checkboxClass = "size-4 shrink-0 accent-accent";
const fieldsetClass =
  "m-0 min-w-0 border-0 p-0 border-t border-rule pt-3 first:border-t-0 first:pt-0";

/** Filtros controlados del grafo (tipos, familias, banda de conducta y aislados). */
export function FilterPanel({
  filters,
  onToggleKind,
  onToggleFamily,
  onBandChange,
  onToggleHideIsolated,
  onClear,
  totalNodes,
  totalEdges,
  isolatedCount,
  displayedNodeCount,
  displayedEdgeCount,
  filteredNodeCount,
  filteredEdgeCount,
  focusActive,
}: FilterPanelProps) {
  const isolatedHelpId = useId();
  const bandActive = filters.ownBand !== "all";

  return (
    <section aria-labelledby="explorer-filters-heading">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="explorer-filters-heading"
          className="font-sans text-eyebrow font-semibold uppercase tracking-label text-ink-muted"
        >
          {explorerCopy.filters.heading}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="md"
          className="px-3 text-xs"
          onClick={onClear}
          disabled={isDefaultFilters(filters)}
        >
          {explorerCopy.filters.clear}
        </Button>
      </div>

      <p
        role="status"
        aria-live="polite"
        aria-label={explorerCopy.filters.counterLabel}
        className="mt-2 rounded-card border border-rule bg-paper-sunk/70 px-3 py-2"
      >
        <span className="block text-sm font-medium text-ink">
          {explorerCopy.filters.counts(displayedNodeCount, displayedEdgeCount)}
        </span>
        <span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">
          {focusActive
            ? explorerCopy.filters.countsDetailFocus(filteredNodeCount, filteredEdgeCount)
            : explorerCopy.filters.countsDetailFiltered(totalNodes, totalEdges)}
        </span>
      </p>

      <div className="mt-4 space-y-4">
        <fieldset className={fieldsetClass}>
          <legend className={legendClass}>{explorerCopy.filters.kindsLegend}</legend>
          <div className="-mx-2 grid grid-cols-2 gap-x-2">
            <label className={optionRowClass}>
              <input
                type="checkbox"
                className={checkboxClass}
                checked={filters.kinds.person}
                onChange={() => onToggleKind("person")}
              />
              <span>{explorerCopy.filters.persons}</span>
            </label>
            <label className={optionRowClass}>
              <input
                type="checkbox"
                className={checkboxClass}
                checked={filters.kinds.organization}
                onChange={() => onToggleKind("organization")}
              />
              <span>{explorerCopy.filters.organizations}</span>
            </label>
          </div>
        </fieldset>

        <fieldset className={fieldsetClass}>
          <legend className={legendClass}>{explorerCopy.filters.familiesLegend}</legend>
          <div className="-mx-2 grid grid-cols-2 gap-x-2">
            {RELATIONSHIP_FAMILIES.map((family) => (
              <label key={family} className={optionRowClass}>
                <input
                  type="checkbox"
                  className={checkboxClass}
                  checked={filters.families[family]}
                  onChange={() => onToggleFamily(family)}
                />
                <EdgeLineGlyph
                  color={FAMILY_COLORS[family]}
                  length={18}
                  height={10}
                  strokeWidth={1.8}
                  className="text-ink-muted opacity-90"
                />
                <span>{RELATIONSHIP_FAMILY_LABELS[family]}</span>
              </label>
            ))}
          </div>
          {hasNarrowedFamilies(filters) ? (
            <p className="mt-1.5 mb-1 px-2 text-xs leading-relaxed text-ink-muted">
              {explorerCopy.filters.familyNote}
            </p>
          ) : null}
        </fieldset>

        <fieldset className={fieldsetClass}>
          <legend className={legendClass}>{explorerCopy.filters.bandLegend}</legend>
          <div className="-mx-2 space-y-0.5">
            <label className={compactRowClass}>
              <input
                type="radio"
                name="explorer-own-band"
                className={checkboxClass}
                checked={filters.ownBand === "all"}
                onChange={() => onBandChange("all")}
              />
              <BandGlyph band="all" size={15} />
              <span>{explorerCopy.filters.bandAll}</span>
            </label>
            {OWN_BANDS.map((band: OwnBand) => (
              <label key={band} className={compactRowClass}>
                <input
                  type="radio"
                  name="explorer-own-band"
                  className={checkboxClass}
                  checked={filters.ownBand === band}
                  onChange={() => onBandChange(band)}
                />
                <BandGlyph band={band} size={15} />
                <span>{OWN_BAND_LABELS[band]}</span>
              </label>
            ))}
          </div>
          {bandActive ? (
            <p className="mt-1.5 mb-1 border-l-2 border-accent pl-2.5 text-xs leading-relaxed text-ink-muted">
              {explorerCopy.filters.bandNote}
            </p>
          ) : null}
        </fieldset>

        <div className={cn(fieldsetClass, "-mx-2")}>
          <label htmlFor="explorer-hide-isolated" className={cn(optionRowClass, "mx-2")}>
            <input
              id="explorer-hide-isolated"
              type="checkbox"
              className={checkboxClass}
              checked={filters.hideIsolated}
              aria-describedby={isolatedHelpId}
              onChange={onToggleHideIsolated}
            />
            <span>{explorerCopy.filters.hideIsolated}</span>
          </label>
          <p id={isolatedHelpId} className="mt-0.5 pl-8 text-xs leading-relaxed text-ink-faint">
            {explorerCopy.filters.hideIsolatedHelp(isolatedCount)}
          </p>
        </div>
      </div>
    </section>
  );
}
