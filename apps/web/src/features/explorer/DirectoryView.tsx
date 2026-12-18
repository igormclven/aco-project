import type { GraphNode } from "@aco/schema";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, FilterX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { explorerCopy } from "./copy";
import { DirectoryCards, DirectoryTable } from "./DirectoryTable";
import {
  buildDirectoryRow,
  createDefaultDirectorySort,
  DIRECTORY_PAGE_SIZE,
  DIRECTORY_SORT_KEYS,
  type DirectorySort,
  type DirectorySortKey,
  getNextDirectorySort,
  getPageForNode,
  paginateDirectoryRows,
  sortDirectoryNodes,
} from "./directoryModel";
import type { ProfilesIndex } from "./model";
import { useMediaQuery } from "./useMediaQuery";

export interface DirectoryViewProps {
  nodes: readonly GraphNode[];
  profilesById: ProfilesIndex;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onClearFilters: () => void;
}

/**
 * Vista de directorio/lista accesible: filtra por los mismos nodos que el grafo,
 * ordena (nombre A–Z por defecto), pagina de 25 en 25 y adapta tabla a tarjetas
 * en pantallas estrechas sin duplicar el DOM.
 */
export function DirectoryView({
  nodes,
  profilesById,
  selectedNodeId,
  onSelectNode,
  onClearFilters,
}: DirectoryViewProps) {
  const [sort, setSort] = useState<DirectorySort>(createDefaultDirectorySort);
  const [page, setPage] = useState(1);
  const isTableLayout = useMediaQuery("(min-width: 768px)", true);

  const sortedNodes = useMemo(
    () => sortDirectoryNodes(nodes, profilesById, sort),
    [nodes, profilesById, sort],
  );
  const rows = useMemo(
    () =>
      sortedNodes.map((node) =>
        buildDirectoryRow(node, node.kind === "person" ? profilesById[node.id] : undefined),
      ),
    [sortedNodes, profilesById],
  );

  // Al cambiar el resultado de filtros (nueva referencia de `nodes`), vuelve a la página 1.
  const previousNodesRef = useRef(nodes);
  useEffect(() => {
    if (previousNodesRef.current === nodes) return;
    previousNodesRef.current = nodes;
    setPage(1);
  }, [nodes]);

  // Si cambia el nodo seleccionado (deep link, búsqueda o clic), muestra su página.
  // No reacciona a cambios de orden para respetar el reinicio a página 1 al ordenar.
  const previousSelectedIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const previousId = previousSelectedIdRef.current;
    previousSelectedIdRef.current = selectedNodeId;
    if (selectedNodeId === null || previousId === selectedNodeId) return;
    const targetPage = getPageForNode(rows, selectedNodeId, DIRECTORY_PAGE_SIZE);
    if (targetPage !== null) setPage(targetPage);
  }, [selectedNodeId, rows]);

  const pageData = useMemo(
    () => paginateDirectoryRows(rows, page, DIRECTORY_PAGE_SIZE),
    [rows, page],
  );

  const handleSort = useCallback((key: DirectorySortKey) => {
    setSort((previous) => getNextDirectorySort(previous, key));
    setPage(1);
  }, []);

  const handleSortOptionChange = useCallback(
    (key: DirectorySortKey) => {
      if (key === sort.key) return;
      setSort((previous) => getNextDirectorySort(previous, key));
      setPage(1);
    },
    [sort.key],
  );

  const handleToggleDirection = useCallback(() => {
    setSort((previous) => ({
      key: previous.key,
      direction: previous.direction === "asc" ? "desc" : "asc",
    }));
    setPage(1);
  }, []);

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<FilterX className="size-5" strokeWidth={1.75} />}
        title={explorerCopy.empty.title}
        description={explorerCopy.empty.description}
        headingLevel={2}
        action={
          <Button type="button" variant="primary" onClick={onClearFilters}>
            {explorerCopy.filters.clear}
          </Button>
        }
        className="w-full"
      />
    );
  }

  const pagination = explorerCopy.directory.pagination;

  return (
    <section
      aria-label={explorerCopy.directory.regionLabel}
      className="overflow-hidden rounded-panel border border-rule bg-paper-raised shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper-raised px-3 py-2.5 sm:px-4">
        <p className="flex min-w-0 items-center gap-2 text-xs font-medium text-ink-muted">
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent/80" />
          {explorerCopy.directory.summary(
            rows.length,
            explorerCopy.directory.sortLabels[sort.key],
            sort.direction,
          )}
        </p>
      </div>

      {isTableLayout ? (
        <DirectoryTable
          rows={pageData.items}
          sort={sort}
          selectedNodeId={selectedNodeId}
          onSort={handleSort}
          onSelectNode={onSelectNode}
        />
      ) : (
        <>
          <div className="flex items-end gap-2 border-b border-rule bg-paper px-3 py-3">
            <label className="min-w-0 flex-1">
              <span className="mb-1 block text-xs font-medium text-ink-muted">
                {explorerCopy.directory.sortLabel}
              </span>
              <select
                value={sort.key}
                onChange={(event) => handleSortOptionChange(event.target.value as DirectorySortKey)}
                className="min-h-11 w-full rounded-md border border-rule-strong bg-paper-raised px-2.5 text-sm text-ink"
              >
                {DIRECTORY_SORT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {explorerCopy.directory.sortOptionLabels[key]}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="shrink-0 px-3"
              aria-label={explorerCopy.directory.toggleDirectionLabel(sort.direction)}
              onClick={handleToggleDirection}
            >
              {sort.direction === "asc" ? (
                <ArrowUp aria-hidden="true" className="size-4" strokeWidth={1.75} />
              ) : (
                <ArrowDown aria-hidden="true" className="size-4" strokeWidth={1.75} />
              )}
              {explorerCopy.directory.sortDirection[sort.direction]}
            </Button>
          </div>
          <DirectoryCards
            rows={pageData.items}
            selectedNodeId={selectedNodeId}
            onSelectNode={onSelectNode}
          />
        </>
      )}

      <div className="border-t border-rule bg-paper px-3 py-3 sm:px-4">
        <nav
          aria-label={pagination.label}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-xs text-ink-muted" aria-live="polite">
            {pagination.range(pageData.startIndex, pageData.endIndex, pageData.total)}
          </p>
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="px-3"
              onClick={() => setPage(pageData.page - 1)}
              disabled={pageData.page <= 1}
            >
              <ChevronLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {pagination.previous}
            </Button>
            <p className="text-xs font-medium text-ink">
              {pagination.page(pageData.page, pageData.pageCount)}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="px-3"
              onClick={() => setPage(pageData.page + 1)}
              disabled={pageData.page >= pageData.pageCount}
            >
              {pagination.next}
              <ChevronRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </Button>
          </div>
        </nav>
      </div>

      <p className="border-t border-rule bg-paper-sunk/60 px-3 py-2.5 text-xs leading-relaxed text-ink-faint sm:px-4">
        {explorerCopy.directory.note}
      </p>
    </section>
  );
}
