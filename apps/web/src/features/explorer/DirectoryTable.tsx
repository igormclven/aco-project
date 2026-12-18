import type { GraphNodeKind, OwnBand } from "@aco/schema";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { paths } from "../../app/paths";
import { Badge } from "../../components/ui/Badge";
import { cn } from "../../lib/cn";
import { EXPOSURE_BAND_LABELS, OWN_BAND_LABELS, OWN_BAND_SHORT_LABELS } from "../../lib/labels";
import { BandGlyph, OrganizationGlyph } from "../graph/GraphGlyphs";
import { explorerCopy } from "./copy";
import type { DirectoryRow, DirectorySort, DirectorySortKey } from "./directoryModel";
import { formatNumber } from "./format";

function getKindLabel(kind: GraphNodeKind): string {
  return kind === "person" ? explorerCopy.panel.typePerson : explorerCopy.panel.typeOrganization;
}

function getFichaPath(row: DirectoryRow): string {
  return row.kind === "person" ? paths.person(row.id) : paths.organization(row.id);
}

function KindValue({ kind, band }: { kind: GraphNodeKind; band?: OwnBand | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
      {kind === "person" ? (
        <BandGlyph band={band ?? "all"} size={14} />
      ) : (
        <OrganizationGlyph size={14} />
      )}
      {getKindLabel(kind)}
    </span>
  );
}

function OwnAxisValue({ row, short = false }: { row: DirectoryRow; short?: boolean }) {
  if (row.kind === "organization") {
    return (
      <span className="text-xs leading-snug text-ink-muted">
        {explorerCopy.directory.ownMissingOrganization}
      </span>
    );
  }
  if (row.own === null) {
    return (
      <span className="text-xs leading-snug text-ink-muted">
        {explorerCopy.directory.ownMissingPerson}
      </span>
    );
  }
  const bandLabels = short ? OWN_BAND_SHORT_LABELS : OWN_BAND_LABELS;
  return (
    <span className="flex flex-col gap-0.5">
      <span className="whitespace-nowrap">
        <span className="font-display text-base font-medium leading-none text-accent-strong">
          {formatNumber(row.own.score)}
        </span>
        <span className="ml-1 text-[0.6875rem] text-ink-muted">
          {explorerCopy.panel.scoreSuffix}
        </span>
      </span>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs leading-snug text-ink-muted">
        <BandGlyph band={row.own.band} size={13} />
        {bandLabels[row.own.band]}
      </span>
    </span>
  );
}

function ExposureAxisValue({
  row,
  explainNotApplicable = false,
}: {
  row: DirectoryRow;
  explainNotApplicable?: boolean;
}) {
  if (row.exposure === null) {
    const label =
      row.kind === "organization"
        ? explorerCopy.directory.exposureNotApplicable
        : explorerCopy.directory.ownMissingPerson;
    if (explainNotApplicable) {
      return <span className="text-xs leading-snug text-ink-muted">{label}</span>;
    }
    return (
      <span className="inline-flex items-center text-xs text-ink-muted">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return (
    <span className="flex flex-col gap-0.5">
      <span className="whitespace-nowrap">
        <span className="font-display text-base font-medium leading-none text-highlight-strong">
          {formatNumber(row.exposure.score)}
        </span>
        <span className="ml-1 text-[0.6875rem] text-ink-muted">
          {explorerCopy.panel.scoreSuffix}
        </span>
      </span>
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs leading-snug text-ink-muted">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-highlight" />
        {EXPOSURE_BAND_LABELS[row.exposure.band]}
      </span>
    </span>
  );
}

function SelectedBadge() {
  return (
    <Badge tone="accent" className="px-2 py-0 text-[0.6875rem]">
      {explorerCopy.directory.selected}
    </Badge>
  );
}

interface SortableHeaderProps {
  label: string;
  sortKey: DirectorySortKey;
  sort: DirectorySort;
  onSort: (key: DirectorySortKey) => void;
  align?: "left" | "right";
  className?: string;
}

function SortableHeader({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
  className,
}: SortableHeaderProps) {
  const active = sort.key === sortKey;
  const ariaSort = active ? (sort.direction === "asc" ? "ascending" : "descending") : "none";
  const Icon = !active ? ArrowUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={cn("px-2.5 py-1.5 align-bottom", align === "right" && "text-right", className)}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-sm text-left text-xs font-semibold text-ink-muted transition-colors hover:text-ink",
          active && "text-ink",
          align === "right" && "justify-end",
        )}
      >
        {label}
        <Icon
          aria-hidden="true"
          className={cn("size-3.5 shrink-0", active ? "text-accent" : "text-ink-faint")}
          strokeWidth={1.75}
        />
      </button>
    </th>
  );
}

export interface DirectoryTableProps {
  rows: readonly DirectoryRow[];
  sort: DirectorySort;
  selectedNodeId: string | null;
  onSort: (key: DirectorySortKey) => void;
  onSelectNode: (nodeId: string | null) => void;
}

/** Tabla semántica del directorio para pantallas medianas y grandes. */
export function DirectoryTable({
  rows,
  sort,
  selectedNodeId,
  onSort,
  onSelectNode,
}: DirectoryTableProps) {
  const columns = explorerCopy.directory.columns;

  return (
    <section
      aria-label={explorerCopy.directory.tableCaption}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: la región desplazable debe poder recorrerse con teclado
      tabIndex={0}
      className="overflow-x-auto"
    >
      <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
        <caption className="sr-only">{explorerCopy.directory.tableCaption}</caption>
        <thead>
          <tr className="border-b border-rule bg-paper">
            <SortableHeader
              label={columns.name}
              sortKey="name"
              sort={sort}
              onSort={onSort}
              className="min-w-[11rem] pl-4 pr-2.5"
            />
            <th
              scope="col"
              className="whitespace-nowrap px-2.5 py-3 text-xs font-semibold text-ink-muted align-bottom"
            >
              {columns.kind}
            </th>
            <SortableHeader
              label={columns.jurisdiction}
              sortKey="jurisdiction"
              sort={sort}
              onSort={onSort}
            />
            <SortableHeader label={columns.own} sortKey="own" sort={sort} onSort={onSort} />
            <th
              scope="col"
              className="whitespace-nowrap px-2.5 py-3 text-xs font-semibold text-ink-muted align-bottom"
            >
              {columns.exposure}
            </th>
            <SortableHeader
              label={columns.degree}
              sortKey="degree"
              sort={sort}
              onSort={onSort}
              align="right"
            />
            <th
              scope="col"
              className="whitespace-nowrap py-3 pl-2.5 pr-4 text-right text-xs font-semibold text-ink-muted align-bottom"
            >
              {columns.action}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isSelected = row.id === selectedNodeId;
            return (
              <tr
                key={row.id}
                className={cn(
                  "border-b border-rule transition-colors last:border-b-0",
                  isSelected ? "bg-accent-soft/55" : "hover:bg-paper-sunk/60",
                )}
              >
                <td className="py-1.5 pl-4 pr-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onSelectNode(isSelected ? null : row.id)}
                      className={cn(
                        "min-h-11 rounded-sm text-left text-sm font-medium underline underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent",
                        isSelected
                          ? "text-accent-strong decoration-accent"
                          : "text-ink decoration-rule-strong",
                      )}
                    >
                      {row.label}
                    </button>
                    {isSelected ? <SelectedBadge /> : null}
                  </div>
                </td>
                <td className="px-2.5 py-1.5">
                  <KindValue kind={row.kind} band={row.own?.band ?? null} />
                </td>
                <td className="px-2.5 py-1.5">
                  <span className="font-mono text-xs text-ink">{row.jurisdiction}</span>
                </td>
                <td className="px-2.5 py-1.5">
                  <OwnAxisValue row={row} short />
                </td>
                <td className="px-2.5 py-1.5">
                  <ExposureAxisValue row={row} />
                </td>
                <td className="px-2.5 py-1.5 text-right">
                  <span className="text-sm font-medium tabular-nums text-ink">
                    {formatNumber(row.degree)}
                  </span>
                </td>
                <td className="py-1.5 pl-2.5 pr-4 text-right">
                  <Link
                    to={getFichaPath(row)}
                    aria-label={explorerCopy.directory.viewSheetLabel(row.label)}
                    className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap text-xs font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent"
                  >
                    {explorerCopy.directory.viewSheet}
                    <ArrowUpRight aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

export interface DirectoryCardsProps {
  rows: readonly DirectoryRow[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
}

/** Lista apilada de tarjetas para móvil: misma información que la tabla, sin scroll horizontal. */
export function DirectoryCards({ rows, selectedNodeId, onSelectNode }: DirectoryCardsProps) {
  const columns = explorerCopy.directory.columns;

  return (
    <ul aria-label={explorerCopy.directory.cardsLabel} className="divide-y divide-rule">
      {rows.map((row) => {
        const isSelected = row.id === selectedNodeId;
        return (
          <li
            key={row.id}
            className={cn("p-4 transition-colors", isSelected ? "bg-accent-soft/55" : undefined)}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelectNode(isSelected ? null : row.id)}
                    className={cn(
                      "min-h-11 rounded-sm text-left font-display text-lg font-medium leading-tight tracking-tight underline underline-offset-4 transition-colors hover:text-accent-strong hover:decoration-accent",
                      isSelected
                        ? "text-accent-strong decoration-accent"
                        : "text-ink decoration-rule-strong",
                    )}
                  >
                    {row.label}
                  </button>
                  {isSelected ? <SelectedBadge /> : null}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                  <KindValue kind={row.kind} band={row.own?.band ?? null} />
                  <span aria-hidden="true">·</span>
                  <span>
                    {columns.jurisdiction}:{" "}
                    <span className="font-mono text-ink">{row.jurisdiction}</span>
                  </span>
                </p>
              </div>
              <Link
                to={getFichaPath(row)}
                aria-label={explorerCopy.directory.viewSheetLabel(row.label)}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:bg-paper-sunk hover:decoration-accent"
              >
                {explorerCopy.directory.viewSheet}
                <ArrowUpRight aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
              </Link>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-md border border-accent/25 bg-paper px-2.5 py-2">
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-label text-accent-strong">
                  {columns.own}
                </dt>
                <dd className="mt-1.5">
                  <OwnAxisValue row={row} />
                </dd>
              </div>
              <div className="rounded-md border border-highlight/30 bg-paper px-2.5 py-2">
                <dt className="text-[0.6875rem] font-semibold uppercase tracking-label text-highlight-strong">
                  {columns.exposure}
                </dt>
                <dd className="mt-1.5">
                  <ExposureAxisValue row={row} explainNotApplicable />
                </dd>
              </div>
            </dl>

            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-ink-muted">
              <span>{columns.degree}:</span>
              <span className="font-medium tabular-nums text-ink">{formatNumber(row.degree)}</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
