import type { SearchEntry } from "@aco/schema";
import {
  ChevronDown,
  FileText,
  FilterX,
  Focus,
  Maximize2,
  Network,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import {
  lazy,
  type KeyboardEvent as ReactKeyboardEvent,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { paths } from "../../app/paths";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import type { BootstrapData, SearchEngine } from "../../data";
import { cn } from "../../lib/cn";
import { explorerCopy } from "./copy";
import { DirectoryView } from "./DirectoryView";
import { FilterPanel } from "./FilterPanel";
import { GraphLegend } from "./GraphLegend";
import {
  countIsolatedNodes,
  createDefaultFilters,
  type ExplorerFilters,
  filterGraphData,
  getEgoNetwork,
  type OwnBandFilter,
  setOwnBandFilter,
  toggleFamily,
  toggleHideIsolated,
  toggleKind,
} from "./model";
import { NodeDetailPanel } from "./NodeDetailPanel";
import { SearchPanel } from "./SearchPanel";

export interface ExplorerWorkspaceProps {
  bootstrap: BootstrapData;
  engine: SearchEngine;
}

// Carga diferida: Sigma/WebGL solo se descarga al mostrar el grafo y no rompe
// el render en entornos sin WebGL2 (tests jsdom, SSR o navegadores antiguos).
const GraphCanvas = lazy(async () => {
  const module = await import("../graph/GraphCanvas");
  return { default: module.GraphCanvas };
});

const PANEL_POSITION_CLASS =
  "mt-4 scroll-mt-24 xl:absolute xl:right-3 xl:top-[4.75rem] xl:z-20 xl:mt-0 xl:w-[22rem] xl:max-h-[calc(min(68vh,680px)-5.5rem)]";

type ExplorerView = "graph" | "directory";

/** `?vista=directorio` activa la lista; cualquier otro valor (o ausente) usa el grafo. */
function getExplorerView(params: URLSearchParams): ExplorerView {
  return params.get("vista") === "directorio" ? "directory" : "graph";
}

function tabButtonClass(active: boolean): string {
  return cn(
    "inline-flex min-h-11 items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors duration-150",
    active
      ? "bg-paper-raised text-accent-strong shadow-card ring-1 ring-rule-strong/40"
      : "text-ink-muted hover:bg-paper-raised/70 hover:text-ink",
  );
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Espacio de trabajo del explorador: búsqueda, filtros, grafo y panel de nodo. */
export function ExplorerWorkspace({ bootstrap, engine }: ExplorerWorkspaceProps) {
  const { manifest, graph } = bootstrap;
  const profilesById = bootstrap.profiles.profiles;
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const sidebarId = useId();
  const panelId = useId();
  const graphTabId = useId();
  const directoryTabId = useId();
  const detailAnchorRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<ExplorerView, HTMLButtonElement | null>>({
    graph: null,
    directory: null,
  });
  const view = getExplorerView(searchParams);

  const [filters, setFilters] = useState<ExplorerFilters>(createDefaultFilters);
  const [focusMode, setFocusMode] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [cameraFocusRequest, setCameraFocusRequest] = useState<{
    nodeId: string;
    nonce: number;
  } | null>(null);
  const [recenterNonce, setRecenterNonce] = useState(0);

  const nodeById = useMemo(
    () => new Map(graph.nodes.map((node) => [node.id, node])),
    [graph.nodes],
  );
  const isolatedCount = useMemo(() => countIsolatedNodes(graph), [graph]);

  const filtered = useMemo(
    () => filterGraphData(graph, profilesById, filters),
    [graph, profilesById, filters],
  );

  const rawSelectedId = searchParams.get("nodo");
  const selectedNode = useMemo(() => {
    if (rawSelectedId === null) return null;
    if (!filtered.nodeIds.has(rawSelectedId)) return null;
    return nodeById.get(rawSelectedId) ?? null;
  }, [rawSelectedId, filtered, nodeById]);

  const selectedProfile =
    selectedNode?.kind === "person" ? profilesById[selectedNode.id] : undefined;

  const setSelectedParam = useCallback(
    (id: string | null, options?: { replace?: boolean }) => {
      setSearchParams((previous) => {
        const next = new URLSearchParams(previous);
        if (id === null) next.delete("nodo");
        else next.set("nodo", id);
        return next;
      }, options);
    },
    [setSearchParams],
  );

  // Cambia de vista preservando el resto de parámetros (`nodo`, etc.) y deja
  // `vista` al inicio para URLs canónicas (`?vista=directorio&nodo=...`).
  const selectView = useCallback(
    (nextView: ExplorerView) => {
      if (nextView === view) return;
      setSearchParams((previous) => {
        const next = new URLSearchParams();
        if (nextView === "directory") next.set("vista", "directorio");
        previous.forEach((value, key) => {
          if (key === "vista") return;
          next.append(key, value);
        });
        return next;
      });
      if (nextView === "directory") setFocusMode(false);
    },
    [setSearchParams, view],
  );

  const handleTabKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        const nextView: ExplorerView = view === "graph" ? "directory" : "graph";
        selectView(nextView);
        tabRefs.current[nextView]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        selectView("graph");
        tabRefs.current.graph?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        selectView("directory");
        tabRefs.current.directory?.focus();
      }
    },
    [selectView, view],
  );

  // La lista no usa foco de red: si la vista cambia por historial/URL, se desactiva.
  useEffect(() => {
    if (view === "directory") setFocusMode(false);
  }, [view]);

  // Si el nodo seleccionado deja de estar visible (filtros o URL inválida), se limpia la selección.
  useEffect(() => {
    if (rawSelectedId !== null && !filtered.nodeIds.has(rawSelectedId)) {
      setSelectedParam(null, { replace: true });
      setFocusMode(false);
    }
  }, [rawSelectedId, filtered, setSelectedParam]);

  const focusActive = view === "graph" && focusMode && selectedNode !== null;
  const egoGraph = useMemo(
    () => (focusActive && selectedNode !== null ? getEgoNetwork(filtered, selectedNode.id) : null),
    [focusActive, selectedNode, filtered],
  );
  const displayedGraph = egoGraph ?? filtered;
  const isEmpty = filtered.nodes.length === 0;

  // Escape limpia la selección activa o cierra los controles móviles.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.key !== "Escape") return;
      if (selectedNode !== null) {
        setSelectedParam(null);
        setFocusMode(false);
        setMobileControlsOpen(false);
      } else if (mobileControlsOpen) {
        setMobileControlsOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedNode, mobileControlsOpen, setSelectedParam]);

  // En móvil, al seleccionar un nodo se desplaza el panel de detalle a la vista.
  const previousSelectedIdRef = useRef<string | null>(null);
  useEffect(() => {
    const previousId = previousSelectedIdRef.current;
    previousSelectedIdRef.current = selectedNode?.id ?? null;
    if (selectedNode === null || previousId === selectedNode.id) return;
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(max-width: 1279px)").matches) return;
    const anchor = detailAnchorRef.current;
    if (anchor !== null && typeof anchor.scrollIntoView === "function") {
      anchor.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
    }
  }, [selectedNode]);

  const handleSelectNodeFromGraph = useCallback(
    (nodeId: string | null) => {
      if (nodeId === null) {
        setSelectedParam(null);
        setFocusMode(false);
        return;
      }
      if (!nodeById.has(nodeId)) return;
      if (!filtered.nodeIds.has(nodeId)) {
        setFilters(createDefaultFilters());
      }
      setSelectedParam(nodeId);
    },
    [filtered, nodeById, setSelectedParam],
  );

  const handleSelectSearchEntry = useCallback(
    (entry: SearchEntry) => {
      setMobileControlsOpen(false);
      if (entry.kind === "case") {
        navigate(paths.case(entry.id));
        return;
      }
      const target = nodeById.get(entry.id);
      if (target === undefined) {
        navigate(entry.kind === "person" ? paths.person(entry.id) : paths.organization(entry.id));
        return;
      }
      if (!filtered.nodeIds.has(entry.id)) {
        setFilters(createDefaultFilters());
      }
      setFocusMode(false);
      setSelectedParam(entry.id);
      setCameraFocusRequest((previous) => ({
        nodeId: entry.id,
        nonce: (previous?.nonce ?? 0) + 1,
      }));
    },
    [filtered, navigate, nodeById, setSelectedParam],
  );

  const handleToggleFocus = useCallback(() => {
    if (selectedNode === null) return;
    setFocusMode((value) => !value);
  }, [selectedNode]);

  const handleSelectNodeFromDirectory = useCallback(
    (nodeId: string | null) => {
      if (nodeId === null) {
        setSelectedParam(null);
        setFocusMode(false);
        return;
      }
      if (!nodeById.has(nodeId) || !filtered.nodeIds.has(nodeId)) return;
      setSelectedParam(nodeId);
    },
    [filtered, nodeById, setSelectedParam],
  );

  // En el directorio, "Enfocar red" cambia a la vista Grafo con el foco ya activo.
  const handleDirectoryFocus = useCallback(() => {
    if (selectedNode === null) return;
    selectView("graph");
    setFocusMode(true);
  }, [selectedNode, selectView]);

  const handleClosePanel = useCallback(() => {
    setSelectedParam(null);
    setFocusMode(false);
  }, [setSelectedParam]);

  const handleClearFilters = useCallback(() => {
    setFilters(createDefaultFilters());
  }, []);

  const handleToggleKind = useCallback((kind: Parameters<typeof toggleKind>[1]) => {
    setFilters((previous) => toggleKind(previous, kind));
  }, []);
  const handleToggleFamily = useCallback((family: Parameters<typeof toggleFamily>[1]) => {
    setFilters((previous) => toggleFamily(previous, family));
  }, []);
  const handleBandChange = useCallback((band: OwnBandFilter) => {
    setFilters((previous) => setOwnBandFilter(previous, band));
  }, []);
  const handleToggleHideIsolated = useCallback(() => {
    setFilters((previous) => toggleHideIsolated(previous));
  }, []);

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-2 border-y border-rule py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <p className="shrink-0 font-display text-xl font-medium tracking-tight text-ink sm:text-2xl">
          {explorerCopy.counts.summary(manifest.counts)}
        </p>
        <p className="flex max-w-xl items-start gap-2 text-xs leading-relaxed text-ink-muted sm:text-sm">
          <FileText
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-highlight"
            strokeWidth={1.75}
          />
          <span>{explorerCopy.counts.casesNote(manifest.counts.cases)}</span>
        </p>
      </div>

      <div className="mt-5 lg:hidden">
        <Button
          type="button"
          variant="secondary"
          className="w-full justify-between"
          aria-expanded={mobileControlsOpen}
          aria-controls={sidebarId}
          onClick={() => setMobileControlsOpen((value) => !value)}
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {mobileControlsOpen ? explorerCopy.controls.hide : explorerCopy.controls.show}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-4 transition-transform duration-150",
              mobileControlsOpen && "rotate-180",
            )}
            strokeWidth={1.75}
          />
        </Button>
      </div>

      <div className="mt-4 grid gap-5 lg:mt-6 lg:grid-cols-[19.5rem_minmax(0,1fr)] lg:items-start">
        <aside
          id={sidebarId}
          aria-label={explorerCopy.controls.label}
          className={cn(
            "rounded-panel border border-rule bg-paper-raised p-4 shadow-card sm:p-5",
            "lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto",
            mobileControlsOpen ? "block" : "hidden",
          )}
        >
          <SearchPanel engine={engine} onSelectEntry={handleSelectSearchEntry} />
          <div className="my-4 border-t border-rule" />
          <FilterPanel
            filters={filters}
            onToggleKind={handleToggleKind}
            onToggleFamily={handleToggleFamily}
            onBandChange={handleBandChange}
            onToggleHideIsolated={handleToggleHideIsolated}
            onClear={handleClearFilters}
            totalNodes={graph.nodes.length}
            totalEdges={graph.edges.length}
            isolatedCount={isolatedCount}
            displayedNodeCount={displayedGraph.nodes.length}
            displayedEdgeCount={displayedGraph.edges.length}
            filteredNodeCount={filtered.nodes.length}
            filteredEdgeCount={filtered.edges.length}
            focusActive={focusActive}
          />
        </aside>

        <div className="min-w-0">
          <div
            role="tablist"
            aria-label={explorerCopy.view.label}
            className="inline-flex rounded-md border border-rule bg-paper-sunk/80 p-1"
          >
            <button
              ref={(element) => {
                tabRefs.current.graph = element;
              }}
              id={graphTabId}
              type="button"
              role="tab"
              aria-selected={view === "graph"}
              aria-controls={panelId}
              tabIndex={view === "graph" ? 0 : -1}
              onClick={() => selectView("graph")}
              onKeyDown={handleTabKeyDown}
              className={tabButtonClass(view === "graph")}
            >
              <Network aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {explorerCopy.view.graph}
            </button>
            <button
              ref={(element) => {
                tabRefs.current.directory = element;
              }}
              id={directoryTabId}
              type="button"
              role="tab"
              aria-selected={view === "directory"}
              aria-controls={panelId}
              tabIndex={view === "directory" ? 0 : -1}
              onClick={() => selectView("directory")}
              onKeyDown={handleTabKeyDown}
              className={tabButtonClass(view === "directory")}
            >
              <Table2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {explorerCopy.view.directory}
            </button>
          </div>

          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={view === "directory" ? directoryTabId : graphTabId}
            className="relative mt-3 min-w-0"
          >
            {view === "directory" ? (
              <>
                <DirectoryView
                  nodes={filtered.nodes}
                  profilesById={profilesById}
                  selectedNodeId={selectedNode?.id ?? null}
                  onSelectNode={handleSelectNodeFromDirectory}
                  onClearFilters={handleClearFilters}
                />

                <div ref={detailAnchorRef} className="scroll-mt-24">
                  <NodeDetailPanel
                    node={selectedNode}
                    profile={selectedProfile}
                    focusMode={false}
                    onClose={handleClosePanel}
                    onToggleFocus={handleDirectoryFocus}
                    view="directory"
                    className="mt-4"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="overflow-hidden rounded-panel border border-rule bg-paper-raised shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper-raised px-3 py-2 sm:px-4">
                    <p className="flex min-w-0 items-center gap-2 text-xs font-medium text-ink-muted">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          focusActive
                            ? "bg-accent"
                            : selectedNode !== null
                              ? "bg-highlight"
                              : "bg-rule-strong/70",
                        )}
                      />
                      <span className="truncate">
                        {focusActive
                          ? explorerCopy.graph.toolbarFocus
                          : selectedNode !== null
                            ? explorerCopy.graph.toolbarSelected
                            : explorerCopy.graph.toolbarIdle}
                      </span>
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        variant={focusActive ? "primary" : "secondary"}
                        size="md"
                        className="px-3"
                        onClick={handleToggleFocus}
                        disabled={selectedNode === null}
                        aria-pressed={focusActive}
                      >
                        <Focus aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        {focusActive ? explorerCopy.graph.exitFocus : explorerCopy.graph.focus}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        className="px-3"
                        aria-label={explorerCopy.graph.recenter}
                        onClick={() => setRecenterNonce((value) => value + 1)}
                      >
                        <Maximize2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        <span className="hidden sm:inline">{explorerCopy.graph.recenterShort}</span>
                      </Button>
                    </div>
                  </div>

                  <div className="relative h-[60vh] min-h-[380px] max-h-[560px] bg-paper-raised lg:h-[min(68vh,680px)] lg:min-h-[580px] lg:max-h-[680px]">
                    <div className="absolute inset-0">
                      <Suspense
                        fallback={
                          <div className="flex h-full w-full items-center justify-center bg-paper-raised">
                            <p className="text-sm text-ink-muted" aria-live="polite">
                              {explorerCopy.graph.loading}
                            </p>
                          </div>
                        }
                      >
                        <GraphCanvas
                          graph={graph}
                          profiles={profilesById}
                          visibleNodes={displayedGraph.nodes}
                          visibleEdges={displayedGraph.edges}
                          selectedNodeId={selectedNode?.id ?? null}
                          focusMode={focusActive}
                          cameraFocusRequest={cameraFocusRequest}
                          recenterNonce={recenterNonce}
                          onSelectNode={handleSelectNodeFromGraph}
                        />
                      </Suspense>
                    </div>

                    {isEmpty ? (
                      <div className="absolute inset-0 z-30 flex items-center justify-center bg-paper-raised/95 p-4 sm:p-6">
                        <EmptyState
                          icon={<FilterX className="size-5" strokeWidth={1.75} />}
                          title={explorerCopy.empty.title}
                          description={explorerCopy.empty.description}
                          headingLevel={2}
                          action={
                            <Button type="button" variant="primary" onClick={handleClearFilters}>
                              {explorerCopy.filters.clear}
                            </Button>
                          }
                          className="w-full max-w-xl"
                        />
                      </div>
                    ) : null}
                  </div>

                  <p className="border-t border-rule bg-paper px-3 py-2 text-xs leading-relaxed text-ink-faint sm:px-4">
                    {explorerCopy.graph.hint}
                  </p>
                </div>

                <div ref={detailAnchorRef} className="scroll-mt-24 xl:contents">
                  <NodeDetailPanel
                    node={selectedNode}
                    profile={selectedProfile}
                    focusMode={focusActive}
                    onClose={handleClosePanel}
                    onToggleFocus={handleToggleFocus}
                    view="graph"
                    className={selectedNode !== null ? PANEL_POSITION_CLASS : "mt-4"}
                  />
                </div>

                <GraphLegend className="mt-4" />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
