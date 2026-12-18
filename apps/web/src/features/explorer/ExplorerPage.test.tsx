import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HashRouter, Route, Routes, useLocation, useParams } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { type BootstrapData, DatasetProvider, type DatasetRepository } from "../../data";
import { copy as appCopy } from "../../i18n";
import {
  createTestArtifacts,
  createTestBootstrap,
  TEST_IDS,
  type TestArtifacts,
} from "../../test/fixtures";
import { ExplorerPage } from "./ExplorerPage";

vi.mock("../graph/GraphCanvas", () => ({
  GraphCanvas: (props: {
    visibleNodes: readonly unknown[];
    visibleEdges: readonly unknown[];
    selectedNodeId: string | null;
    focusMode: boolean;
    onSelectNode: (nodeId: string | null) => void;
  }) => (
    <div data-testid="graph-canvas-mock">
      <p data-testid="mock-visible-counts">
        {props.visibleNodes.length}:{props.visibleEdges.length}
      </p>
      <p data-testid="mock-selected">{props.selectedNodeId ?? "none"}</p>
      <p data-testid="mock-focus">{props.focusMode ? "focus" : "nofocus"}</p>
      <button type="button" onClick={() => props.onSelectNode(TEST_IDS.personBruno)}>
        Seleccionar Bruno en el grafo
      </button>
      <button type="button" onClick={() => props.onSelectNode(null)}>
        Limpiar selección desde el grafo
      </button>
    </div>
  ),
}));

function RouteProbe({ kind }: { kind: string }) {
  const location = useLocation();
  const params = useParams();
  return (
    <div data-testid="route-probe">
      {kind}:{JSON.stringify(params)}:{location.pathname}
      {location.search}
    </div>
  );
}

function createFakeRepository(mutate?: (artifacts: TestArtifacts) => void) {
  const artifacts = createTestArtifacts();
  mutate?.(artifacts);
  const bootstrap = createTestBootstrap(artifacts);
  const loadBootstrap = vi.fn(async () => bootstrap);
  const loadOrganizationDetail = vi.fn(async (id: string) => {
    const detail = artifacts.organizationDetails[id];
    if (detail === undefined) throw new Error(`Organización inexistente: ${id}`);
    return detail;
  });
  const repository = {
    loadBootstrap,
    loadSources: vi.fn(async () => artifacts.sources),
    loadPersonDetail: vi.fn(async (id: string) => {
      const detail = artifacts.personDetails[id];
      if (detail === undefined) throw new Error(`Persona inexistente: ${id}`);
      return detail;
    }),
    loadOrganizationDetail,
    loadCaseDetail: vi.fn(async (id: string) => {
      const detail = artifacts.caseDetails[id];
      if (detail === undefined) throw new Error(`Caso inexistente: ${id}`);
      return detail;
    }),
  } satisfies DatasetRepository;
  return { artifacts, bootstrap, repository, loadBootstrap, loadOrganizationDetail };
}

function renderExplorer(repository: DatasetRepository, initialPath = "/explorar") {
  window.history.replaceState(null, "", `/#${initialPath}`);
  return render(
    <DatasetProvider repository={repository}>
      <HashRouter>
        <Routes>
          <Route path="/explorar" element={<ExplorerPage />} />
          <Route path="/caso/:codigo" element={<RouteProbe kind="caso" />} />
          <Route path="/persona/:id" element={<RouteProbe kind="persona" />} />
          <Route path="/organizacion/:id" element={<RouteProbe kind="organizacion" />} />
          <Route path="*" element={<RouteProbe kind="otro" />} />
        </Routes>
      </HashRouter>
    </DatasetProvider>,
  );
}

async function renderReady(repository: DatasetRepository, initialPath = "/explorar") {
  const view = renderExplorer(repository, initialPath);
  await screen.findByTestId("graph-canvas-mock");
  return view;
}

function getCounter() {
  return screen.getByRole("status", { name: "Nodos y aristas visibles" });
}

function addExtraPersons(artifacts: TestArtifacts, count: number) {
  const baseProfile = artifacts.profiles.profiles[TEST_IDS.personBruno];
  if (baseProfile === undefined) throw new Error("Fixture sin perfil de Bruno");
  for (let index = 1; index <= count; index += 1) {
    const suffix = String(index).padStart(2, "0");
    const id = `per_extra_${suffix}`;
    const label = `Persona Extra ${suffix}`;
    artifacts.graph.nodes.push({
      id,
      kind: "person",
      label,
      x: index * 10,
      y: index * -10,
      degree: index,
      jurisdiction: index % 2 === 0 ? "XX-C" : "XX",
    });
    artifacts.profiles.profiles[id] = {
      ...baseProfile,
      personId: id,
      ownConduct: {
        ...baseProfile.ownConduct,
        score: index,
        band: index >= 20 ? "high" : "low",
      },
      networkExposure: {
        ...baseProfile.networkExposure,
        score: index,
        band: index >= 20 ? "medium" : "low",
      },
    };
    artifacts.searchIndex.push({
      id,
      kind: "person",
      title: label,
      subtitle: "Persona · XX",
      searchText: `${id} persona extra ${suffix} xx`,
    });
  }
  artifacts.manifest.counts.persons += count;
  artifacts.manifest.counts.profiles += count;
}

function stubMatchMedia(matches: boolean) {
  const original = window.matchMedia;
  const media = {
    matches,
    media: "",
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
  window.matchMedia = vi.fn(
    () => media as unknown as MediaQueryList,
  ) as unknown as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

function getPanel() {
  return screen.getByRole("complementary", { name: "Detalle del nodo" });
}

function getRowNames(): string[] {
  const table = screen.getByRole("table");
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getByRole("button").textContent?.trim() ?? "");
}

function getSearchbox() {
  return screen.getByRole("searchbox", { name: "Buscar persona, organización o caso" });
}

describe("ExplorerPage: estados y cabecera", () => {
  it("muestra la cabecera editorial, carga y después el workspace con los conteos del manifest", async () => {
    const { bootstrap, repository, loadBootstrap } = createFakeRepository();
    let resolveBootstrap!: (value: BootstrapData) => void;
    const pending = new Promise<BootstrapData>((resolve) => {
      resolveBootstrap = resolve;
    });
    loadBootstrap.mockImplementationOnce(() => pending);

    renderExplorer(repository);

    expect(
      screen.getByRole("heading", { level: 1, name: appCopy.explorer.title }),
    ).toBeInTheDocument();
    expect(screen.getByText("Explorador")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Cargando el explorador…");
    expect(screen.queryByTestId("graph-canvas-mock")).toBeNull();
    expect(document.title).toBe(`${appCopy.explorer.title} · ACO`);

    resolveBootstrap(bootstrap);
    await screen.findByTestId("graph-canvas-mock");

    expect(screen.getByText("2 personas · 1 organización · 2 vínculos")).toBeInTheDocument();
    expect(
      screen.getByText("El caso no es un nodo del grafo: se abre desde su ficha o el buscador."),
    ).toBeInTheDocument();
    expect(getCounter()).toHaveTextContent("3 nodos · 2 aristas");
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("3:2");
    expect(screen.getByRole("heading", { name: "Leyenda" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpiar filtros" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Filtros y búsqueda" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");
  });

  it("muestra error claro y Reintentar vuelve a cargar", async () => {
    const { bootstrap, repository, loadBootstrap } = createFakeRepository();
    loadBootstrap.mockRejectedValueOnce(new Error("Fallo de lectura simulado"));
    loadBootstrap.mockResolvedValueOnce(bootstrap);

    renderExplorer(repository);

    const alert = await screen.findByRole("alert");
    expect(
      within(alert).getByRole("heading", {
        name: "No se pudieron cargar los datos del explorador",
      }),
    ).toBeInTheDocument();
    expect(within(alert).getByText(/Fallo de lectura simulado/)).toBeInTheDocument();

    fireEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));

    await screen.findByTestId("graph-canvas-mock");
    expect(loadBootstrap).toHaveBeenCalledTimes(2);
    expect(screen.getByText("2 personas · 1 organización · 2 vínculos")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("ExplorerPage: búsqueda y navegación", () => {
  it("busca con debounce, muestra ayuda inicial y selecciona una persona actualizando la URL y el panel", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository);

    const searchbox = getSearchbox();
    expect(searchbox).toHaveAttribute("placeholder", "Buscar persona, organización o caso…");
    expect(
      screen.getByText("Busca por nombre, alias, cargo o código de caso."),
    ).toBeInTheDocument();

    fireEvent.change(searchbox, { target: { value: "Ana" } });
    const result = await screen.findByRole("button", { name: /Ana Pérez/ });
    expect(within(result).getByText("Persona · XX")).toBeInTheDocument();

    fireEvent.click(result);

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=per_ana");
    });
    const panel = getPanel();
    expect(within(panel).getByRole("heading", { level: 2, name: "Ana Pérez" })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Ver ficha completa" })).toHaveAttribute(
      "href",
      "#/persona/per_ana",
    );
    expect(within(panel).getByRole("link", { name: "Ana Pérez" })).toHaveAttribute(
      "href",
      "#/persona/per_ana",
    );
    expect(within(panel).getByText("Conducta propia")).toBeInTheDocument();
    expect(within(panel).getByText("Exposición de entorno")).toBeInTheDocument();
    expect(within(panel).getByText("35")).toBeInTheDocument();
    expect(within(panel).getByText("Nivel bajo")).toBeInTheDocument();
    expect(within(panel).getByText("Investigación abierta")).toBeInTheDocument();
    expect(within(panel).getAllByText("1 aporte computable")).toHaveLength(2);
    expect(within(panel).getByText("Contexto leve")).toBeInTheDocument();
    expect(within(panel).getByText("10")).toBeInTheDocument();
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("per_ana");
    expect(searchbox).toHaveValue("");
  });

  it("un resultado de tipo caso navega a la ficha del caso", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository);
    const searchbox = getSearchbox();

    fireEvent.change(searchbox, { target: { value: "ACO-XX-2026-0001" } });
    const result = await screen.findByRole("button", { name: /Caso sintético de contratación/ });
    fireEvent.click(result);

    await waitFor(() => {
      expect(window.location.hash).toBe("#/caso/ACO-XX-2026-0001");
    });
    expect(screen.getByTestId("route-probe")).toHaveTextContent(
      'caso:{"codigo":"ACO-XX-2026-0001"}:/caso/ACO-XX-2026-0001',
    );
  });

  it("selecciona una organización desde el buscador y muestra su tipo, nota y enlace a ficha", async () => {
    const { repository, loadOrganizationDetail } = createFakeRepository();
    await renderReady(repository);
    const searchbox = getSearchbox();

    fireEvent.change(searchbox, { target: { value: "Constructora" } });
    const result = await screen.findByRole("button", { name: /Constructora Andina S\.A\./ });
    fireEvent.click(result);

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=org_constructora");
    });
    const panel = getPanel();
    expect(
      within(panel).getByRole("heading", { level: 2, name: "Constructora Andina S.A." }),
    ).toBeInTheDocument();
    expect(await within(panel).findByText("Empresa")).toBeInTheDocument();
    expect(loadOrganizationDetail).toHaveBeenCalledWith(TEST_IDS.organization);
    expect(
      within(panel).getByText(/Las organizaciones no tienen índice de conducta propia/),
    ).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Ver ficha completa" })).toHaveAttribute(
      "href",
      "#/organizacion/org_constructora",
    );
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("org_constructora");
  });

  it("muestra vacío del buscador, limpia con Escape y permite bajar a los resultados con el teclado", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository);
    const searchbox = getSearchbox();

    fireEvent.change(searchbox, { target: { value: "zzzzzz" } });
    expect(await screen.findByText(/Sin resultados para «zzzzzz»/)).toBeInTheDocument();

    fireEvent.keyDown(searchbox, { key: "Escape" });
    expect(searchbox).toHaveValue("");
    expect(screen.queryByText(/Sin resultados para «zzzzzz»/)).toBeNull();
    expect(
      screen.getByText("Busca por nombre, alias, cargo o código de caso."),
    ).toBeInTheDocument();

    fireEvent.change(searchbox, { target: { value: "Bruno" } });
    const result = await screen.findByRole("button", { name: /Bruno Salas/ });
    fireEvent.keyDown(searchbox, { key: "ArrowDown" });
    expect(result).toHaveFocus();

    fireEvent.click(result);
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=per_bruno");
    });
    const panel = getPanel();
    expect(
      within(panel).getByRole("heading", { level: 2, name: "Bruno Salas" }),
    ).toBeInTheDocument();
  });
});

describe("ExplorerPage: deep link, selección en grafo y foco", () => {
  it("abre el nodo del deep link, mantiene la URL y Escape limpia la selección", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository, "/explorar?nodo=per_ana");

    const panel = getPanel();
    expect(within(panel).getByRole("heading", { level: 2, name: "Ana Pérez" })).toBeInTheDocument();
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("per_ana");
    expect(window.location.hash).toBe("#/explorar?nodo=per_ana");

    fireEvent.keyDown(window, { key: "Escape" });

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar");
    });
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("none");
  });

  it("selecciona al hacer clic en el grafo y cierra con el botón o al hacer clic en el fondo", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository);

    fireEvent.click(screen.getByRole("button", { name: "Seleccionar Bruno en el grafo" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=per_bruno");
    });
    expect(
      within(getPanel()).getByRole("heading", { level: 2, name: "Bruno Salas" }),
    ).toBeInTheDocument();

    fireEvent.click(within(getPanel()).getByRole("button", { name: "Cerrar detalle" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar");
    });
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");

    fireEvent.click(screen.getByRole("button", { name: "Seleccionar Bruno en el grafo" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=per_bruno");
    });
    fireEvent.click(screen.getByRole("button", { name: "Limpiar selección desde el grafo" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar");
    });
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("none");
  });

  it("Enfocar red reduce al ego-network de 1 salto y Salir del foco lo restaura", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository, "/explorar?nodo=per_ana");

    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("3:2");
    const panel = getPanel();

    fireEvent.click(within(panel).getByRole("button", { name: "Enfocar red" }));

    await waitFor(() => {
      expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("2:1");
    });
    expect(screen.getByTestId("mock-focus")).toHaveTextContent("focus");
    expect(getCounter()).toHaveTextContent("2 nodos · 1 arista");
    expect(getCounter()).toHaveTextContent("Foco de 1 salto · 3 nodos y 2 vínculos filtrados");
    expect(within(panel).getByRole("button", { name: "Salir del foco" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(within(panel).getByRole("button", { name: "Salir del foco" }));

    await waitFor(() => {
      expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("3:2");
    });
    expect(screen.getByTestId("mock-focus")).toHaveTextContent("nofocus");
    expect(getCounter()).toHaveTextContent("3 nodos · 2 aristas");
  });

  it("etiqueta como contexto sin caso propio a una persona sin indicios propios y con exposición", async () => {
    const { repository } = createFakeRepository((artifacts) => {
      const bruno = artifacts.profiles.profiles[TEST_IDS.personBruno];
      if (bruno === undefined) throw new Error("Fixture sin perfil de Bruno");
      bruno.networkExposure = {
        score: 60,
        band: "high",
        contributions: [
          {
            relationshipId: TEST_IDS.relationshipAnaBruno,
            otherPersonId: TEST_IDS.personAna,
            relationshipType: "business_partner",
            relationshipStatus: "active",
            sourceTier: "A",
            otherScore: 35,
            factors: {
              relationshipType: 0.7,
              otherConduct: 0.35,
              source: 1,
              relationshipStatus: 1,
            },
            weight: 0.2,
          },
        ],
      };
    });
    await renderReady(repository, "/explorar?nodo=per_bruno");

    const panel = getPanel();
    expect(within(panel).getByText("Sin indicios propios / solo contexto")).toBeInTheDocument();
    expect(within(panel).getByText("Exposición de entorno")).toBeInTheDocument();
    expect(within(panel).getByText("60")).toBeInTheDocument();
    expect(within(panel).getByText("Contexto alto")).toBeInTheDocument();
    expect(within(panel).getByText("0 aportes computables")).toBeInTheDocument();
  });
});

describe("ExplorerPage: filtros", () => {
  it("desmarca tipos y familias, muestra el estado vacío y Limpiar filtros restaura", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository);

    expect(getCounter()).toHaveTextContent("3 nodos · 2 aristas");

    fireEvent.click(screen.getByRole("checkbox", { name: "Organizaciones" }));
    expect(getCounter()).toHaveTextContent("2 nodos · 1 arista");
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("2:1");

    fireEvent.click(screen.getByRole("checkbox", { name: "Negocios" }));
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("0:0");
    expect(getCounter()).toHaveTextContent("0 nodos · 0 aristas");
    expect(
      screen.getByRole("heading", { name: "Sin resultados con estos filtros" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Al desactivar familias se ocultan los nodos/)).toBeInTheDocument();

    const clearButtons = screen.getAllByRole("button", { name: "Limpiar filtros" });
    expect(clearButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(clearButtons[clearButtons.length - 1] as HTMLElement);

    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("3:2");
    expect(getCounter()).toHaveTextContent("3 nodos · 2 aristas");
    expect(screen.queryByRole("heading", { name: "Sin resultados con estos filtros" })).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Organizaciones" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Negocios" })).toBeChecked();
  });

  it("aplica la banda de conducta propia, explica que oculta organizaciones y limpia la selección oculta", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository, "/explorar?nodo=per_ana");

    expect(getPanel()).toHaveTextContent("Ana Pérez");
    expect(screen.getByRole("radio", { name: "Todas" })).toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: "Nivel medio" }));

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar");
    });
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("none");
    expect(getCounter()).toHaveTextContent("0 nodos · 0 aristas");
    expect(screen.getByText(/Con una banda activa solo se muestran personas/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Organizaciones" })).toBeChecked();
    expect(
      screen.getByRole("heading", { name: "Sin resultados con estos filtros" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: "Nivel bajo" }));
    expect(getCounter()).toHaveTextContent("1 nodo · 0 aristas");
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("1:0");
    expect(screen.queryByRole("heading", { name: "Sin resultados con estos filtros" })).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "Todas" }));
    expect(getCounter()).toHaveTextContent("3 nodos · 2 aristas");
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("3:2");
  });

  it("permite ocultar nodos sin vínculos y restaura con Limpiar filtros", async () => {
    const { repository } = createFakeRepository((artifacts) => {
      artifacts.graph.nodes.push({
        id: "per_aislada",
        kind: "person",
        label: "Persona Aislada",
        x: 500,
        y: 500,
        degree: 0,
        jurisdiction: "XX",
      });
      const baseProfile = artifacts.profiles.profiles[TEST_IDS.personBruno];
      if (baseProfile === undefined) throw new Error("Fixture sin perfil de Bruno");
      artifacts.profiles.profiles.per_aislada = {
        ...baseProfile,
        personId: "per_aislada",
      };
    });
    await renderReady(repository);
    expect(getCounter()).toHaveTextContent("4 nodos · 2 aristas");

    fireEvent.click(screen.getByRole("checkbox", { name: "Ocultar nodos sin vínculos" }));
    expect(getCounter()).toHaveTextContent("3 nodos · 2 aristas");
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("3:2");

    fireEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(getCounter()).toHaveTextContent("4 nodos · 2 aristas");
    expect(screen.getByRole("checkbox", { name: "Ocultar nodos sin vínculos" })).not.toBeChecked();
  });
});

describe("ExplorerPage: vista de directorio", () => {
  it("cambia entre Grafo y Directorio preservando vista y nodo, y navega con flechas", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository, "/explorar?nodo=per_ana");

    const graphTab = screen.getByRole("tab", { name: "Grafo" });
    const directoryTab = screen.getByRole("tab", { name: "Directorio" });
    expect(graphTab).toHaveAttribute("aria-selected", "true");
    expect(directoryTab).toHaveAttribute("aria-selected", "false");

    fireEvent.click(directoryTab);

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=per_ana");
    });
    expect(directoryTab).toHaveAttribute("aria-selected", "true");
    expect(graphTab).toHaveAttribute("aria-selected", "false");
    expect(screen.queryByTestId("graph-canvas-mock")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reencuadrar vista" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Leyenda" })).toBeNull();
    expect(screen.getByRole("tabpanel")).toHaveAttribute(
      "aria-labelledby",
      directoryTab.getAttribute("id"),
    );
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(
      screen.getByText("3 nodos visibles · ordenados por nombre (ascendente)"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ana Pérez", pressed: true })).toBeInTheDocument();
    expect(getPanel()).toHaveTextContent("Ana Pérez");
    expect(getPanel().className).not.toContain("absolute");

    fireEvent.click(graphTab);

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=per_ana");
    });
    await screen.findByTestId("graph-canvas-mock");
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("per_ana");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByRole("heading", { name: "Leyenda" })).toBeInTheDocument();
    expect(getPanel().className).toContain("xl:absolute");

    // Navegación por flechas del tablist: activa y enfoca la pestaña siguiente.
    const backToGraphTab = screen.getByRole("tab", { name: "Grafo" });
    fireEvent.keyDown(backToGraphTab, { key: "ArrowRight" });
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=per_ana");
    });
    const focusedDirectoryTab = screen.getByRole("tab", { name: "Directorio" });
    expect(focusedDirectoryTab).toHaveFocus();
    expect(focusedDirectoryTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: "Ana Pérez", pressed: true })).toBeInTheDocument();
  });

  it("desactiva el foco de red al pasar a directorio y lo mantiene apagado al volver al grafo", async () => {
    const { repository } = createFakeRepository();
    await renderReady(repository, "/explorar?nodo=per_ana");

    expect(getPanel()).toHaveTextContent("Ana Pérez");
    fireEvent.click(within(getPanel()).getByRole("button", { name: "Enfocar red" }));
    await waitFor(() => {
      expect(screen.getByTestId("mock-focus")).toHaveTextContent("focus");
    });
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("2:1");

    fireEvent.click(screen.getByRole("tab", { name: "Directorio" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=per_ana");
    });
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(
      screen.getByText("3 nodos visibles · ordenados por nombre (ascendente)"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Grafo" }));
    await screen.findByTestId("graph-canvas-mock");
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=per_ana");
    });
    expect(screen.getByTestId("mock-selected")).toHaveTextContent("per_ana");
    expect(screen.getByTestId("mock-focus")).toHaveTextContent("nofocus");
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("3:2");
    expect(getPanel().className).toContain("xl:absolute");
  });

  it("abre el deep link de directorio con fila seleccionada y panel en flujo normal", async () => {
    const { repository } = createFakeRepository();
    renderExplorer(repository, "/explorar?vista=directorio&nodo=per_ana");
    const table = await screen.findByRole("table");

    expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=per_ana");
    expect(screen.queryByTestId("graph-canvas-mock")).toBeNull();
    expect(screen.getByRole("tab", { name: "Directorio" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      within(table).getByRole("button", { name: "Ana Pérez", pressed: true }),
    ).toBeInTheDocument();
    expect(within(table).getByText("Seleccionado")).toBeInTheDocument();

    const panel = getPanel();
    expect(within(panel).getByRole("heading", { level: 2, name: "Ana Pérez" })).toBeInTheDocument();
    expect(panel.className).not.toContain("absolute");
    expect(panel.className).toContain("mt-4");
    expect(within(panel).getByRole("link", { name: "Ver ficha completa" })).toHaveAttribute(
      "href",
      "#/persona/per_ana",
    );
  });

  it("trata un valor desconocido de vista como la vista de grafo", async () => {
    const { repository } = createFakeRepository();
    renderExplorer(repository, "/explorar?vista=otro");
    await screen.findByTestId("graph-canvas-mock");

    expect(screen.getByRole("tab", { name: "Grafo" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("table")).toBeNull();
    expect(window.location.hash).toBe("#/explorar?vista=otro");
  });

  it("muestra en cada fila los dos ejes de personas, el estado de organizaciones y los enlaces Ver ficha", async () => {
    const { repository } = createFakeRepository();
    renderExplorer(repository, "/explorar?vista=directorio");
    const table = await screen.findByRole("table");

    expect(getRowNames()).toEqual(["Ana Pérez", "Bruno Salas", "Constructora Andina S.A."]);

    const anaRow = within(table).getByRole("row", { name: /Ana Pérez/ });
    expect(within(anaRow).getByText("Persona")).toBeInTheDocument();
    expect(within(anaRow).getByText("XX")).toBeInTheDocument();
    expect(within(anaRow).getByText("35")).toBeInTheDocument();
    expect(within(anaRow).getAllByText("/ 100")).toHaveLength(2);
    expect(within(anaRow).getByText("Bajo")).toBeInTheDocument();
    expect(within(anaRow).getByText("10")).toBeInTheDocument();
    expect(within(anaRow).getByText("Contexto leve")).toBeInTheDocument();
    expect(within(anaRow).getByRole("link", { name: "Ver ficha de Ana Pérez" })).toHaveAttribute(
      "href",
      "#/persona/per_ana",
    );

    const brunoRow = within(table).getByRole("row", { name: /Bruno Salas/ });
    expect(within(brunoRow).getAllByText("0")).toHaveLength(2);
    expect(within(brunoRow).getByText("Sin indicios")).toBeInTheDocument();
    expect(within(brunoRow).getByText("Sin exposición")).toBeInTheDocument();

    const orgRow = within(table).getByRole("row", { name: /Constructora Andina S\.A\./ });
    expect(within(orgRow).getByText("Organización")).toBeInTheDocument();
    expect(within(orgRow).getByText("Sin índice propio")).toBeInTheDocument();
    expect(within(orgRow).getByText("No aplica")).toBeInTheDocument();
    expect(within(orgRow).queryByText("0")).toBeNull();
    expect(
      within(orgRow).getByRole("link", { name: "Ver ficha de Constructora Andina S.A." }),
    ).toHaveAttribute("href", "#/organizacion/org_constructora");
  });

  it("selecciona y deselecciona desde el nombre, muestra el panel y lo cierra conservando vista", async () => {
    const { repository, loadOrganizationDetail } = createFakeRepository();
    renderExplorer(repository, "/explorar?vista=directorio");
    await screen.findByRole("table");

    const getTable = () => screen.getByRole("table");
    fireEvent.click(within(getTable()).getByRole("button", { name: "Ana Pérez" }));

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=per_ana");
    });
    expect(
      within(getTable()).getByRole("button", { name: "Ana Pérez", pressed: true }),
    ).toBeInTheDocument();
    expect(within(getTable()).getByText("Seleccionado")).toBeInTheDocument();
    expect(
      within(getPanel()).getByRole("heading", { level: 2, name: "Ana Pérez" }),
    ).toBeInTheDocument();

    // Volver a pulsar el nombre limpia la selección.
    fireEvent.click(within(getTable()).getByRole("button", { name: "Ana Pérez" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio");
    });
    expect(
      within(getTable()).getByRole("button", { name: "Ana Pérez", pressed: false }),
    ).toBeInTheDocument();
    expect(within(getTable()).queryByText("Seleccionado")).toBeNull();
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");

    // Organizaciones: mismo panel con carga de tipo y enlace a ficha.
    fireEvent.click(within(getTable()).getByRole("button", { name: "Constructora Andina S.A." }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=org_constructora");
    });
    const panel = getPanel();
    expect(
      within(panel).getByRole("heading", { level: 2, name: "Constructora Andina S.A." }),
    ).toBeInTheDocument();
    expect(await within(panel).findByText("Empresa")).toBeInTheDocument();
    expect(loadOrganizationDetail).toHaveBeenCalledWith(TEST_IDS.organization);
    expect(within(panel).getByRole("link", { name: "Ver ficha completa" })).toHaveAttribute(
      "href",
      "#/organizacion/org_constructora",
    );

    fireEvent.click(within(panel).getByRole("button", { name: "Cerrar detalle" }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio");
    });
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");
  });

  it("ordena por nombre por defecto, alterna Conducta propia y Vínculos y vuelve a Nombre A–Z", async () => {
    const { repository } = createFakeRepository();
    renderExplorer(repository, "/explorar?vista=directorio");
    const table = await screen.findByRole("table");

    const header = (name: RegExp | string) =>
      within(screen.getByRole("table")).getByRole("columnheader", { name });
    expect(header("Nombre")).toHaveAttribute("aria-sort", "ascending");
    expect(header(/Conducta propia/)).toHaveAttribute("aria-sort", "none");
    expect(header(/Exposición de entorno/)).not.toHaveAttribute("aria-sort");
    expect(getRowNames()).toEqual(["Ana Pérez", "Bruno Salas", "Constructora Andina S.A."]);

    fireEvent.click(within(table).getByRole("button", { name: "Conducta propia" }));
    expect(header(/Conducta propia/)).toHaveAttribute("aria-sort", "descending");
    expect(getRowNames()).toEqual(["Ana Pérez", "Bruno Salas", "Constructora Andina S.A."]);

    fireEvent.click(
      within(screen.getByRole("table")).getByRole("button", { name: "Conducta propia" }),
    );
    expect(header(/Conducta propia/)).toHaveAttribute("aria-sort", "ascending");
    expect(getRowNames()).toEqual(["Bruno Salas", "Ana Pérez", "Constructora Andina S.A."]);

    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Vínculos" }));
    expect(header("Vínculos")).toHaveAttribute("aria-sort", "descending");
    expect(getRowNames()).toEqual(["Bruno Salas", "Ana Pérez", "Constructora Andina S.A."]);

    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Nombre" }));
    expect(header("Nombre")).toHaveAttribute("aria-sort", "ascending");
    expect(header(/Conducta propia/)).toHaveAttribute("aria-sort", "none");
    expect(getRowNames()).toEqual(["Ana Pérez", "Bruno Salas", "Constructora Andina S.A."]);
  });

  it("pagina de 25 en 25, reinicia página al ordenar o filtrar y muestra el rango", async () => {
    const { repository } = createFakeRepository((artifacts) => addExtraPersons(artifacts, 30));
    renderExplorer(repository, "/explorar?vista=directorio");
    await screen.findByRole("table");

    expect(
      screen.getByText("33 nodos visibles · ordenados por nombre (ascendente)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Mostrando 1–25 de 33")).toBeInTheDocument();
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(26);
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByText("Mostrando 26–33 de 33")).toBeInTheDocument();
    expect(screen.getByText("Página 2 de 2")).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(9);
    expect(screen.getByRole("button", { name: "Anterior" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();

    // Cambiar el orden reinicia a la página 1.
    fireEvent.click(
      within(screen.getByRole("table")).getByRole("button", { name: "Conducta propia" }),
    );
    expect(screen.getByText("Mostrando 1–25 de 33")).toBeInTheDocument();
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();
    expect(
      within(screen.getByRole("table")).getByRole("columnheader", { name: /Conducta propia/ }),
    ).toHaveAttribute("aria-sort", "descending");

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByText("Página 2 de 2")).toBeInTheDocument();

    // Un filtro que deja solo la organización vuelve a página 1 y a un único resultado.
    fireEvent.click(screen.getByRole("checkbox", { name: "Personas" }));
    await screen.findByText("Mostrando 1–1 de 1");
    expect(screen.getByText("Página 1 de 1")).toBeInTheDocument();
    expect(
      screen.getByText("1 nodo visible · ordenado por conducta propia (descendente)"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
    expect(getRowNames()).toEqual(["Constructora Andina S.A."]);
  });

  it("lleva a la página del nodo seleccionado por deep link y por búsqueda", async () => {
    const { repository } = createFakeRepository((artifacts) => addExtraPersons(artifacts, 30));
    renderExplorer(repository, "/explorar?vista=directorio&nodo=per_extra_30");
    await screen.findByRole("table");

    await waitFor(() => {
      expect(screen.getByText("Página 2 de 2")).toBeInTheDocument();
    });
    expect(screen.getByText("Mostrando 26–33 de 33")).toBeInTheDocument();
    expect(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Persona Extra 30",
        pressed: true,
      }),
    ).toBeInTheDocument();
    expect(
      within(getPanel()).getByRole("heading", { level: 2, name: "Persona Extra 30" }),
    ).toBeInTheDocument();
  });

  it("busca en vista directorio, selecciona la persona en su página y navega casos a su ficha", async () => {
    const { repository } = createFakeRepository((artifacts) => addExtraPersons(artifacts, 30));
    renderExplorer(repository, "/explorar?vista=directorio");
    await screen.findByRole("table");

    fireEvent.change(getSearchbox(), { target: { value: "Extra 30" } });
    const result = await screen.findByRole("button", { name: /Persona Extra 30/ });
    fireEvent.click(result);

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=per_extra_30");
    });
    await waitFor(() => {
      expect(screen.getByText("Página 2 de 2")).toBeInTheDocument();
    });
    expect(
      within(screen.getByRole("table")).getByRole("button", {
        name: "Persona Extra 30",
        pressed: true,
      }),
    ).toBeInTheDocument();
    expect(getPanel()).toHaveTextContent("Persona Extra 30");

    fireEvent.change(getSearchbox(), { target: { value: "ACO-XX-2026-0001" } });
    const caseResult = await screen.findByRole("button", {
      name: /Caso sintético de contratación/,
    });
    fireEvent.click(caseResult);
    await waitFor(() => {
      expect(window.location.hash).toBe("#/caso/ACO-XX-2026-0001");
    });
    expect(screen.getByTestId("route-probe")).toHaveTextContent(
      'caso:{"codigo":"ACO-XX-2026-0001"}:/caso/ACO-XX-2026-0001',
    );
  });

  it("muestra el estado vacío en directorio, limpia filtros y limpia el nodo ocultado", async () => {
    const { repository } = createFakeRepository();
    renderExplorer(repository, "/explorar?vista=directorio&nodo=per_ana");
    await screen.findByRole("table");
    expect(getPanel()).toHaveTextContent("Ana Pérez");

    fireEvent.click(screen.getByRole("radio", { name: "Nivel medio" }));

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?vista=directorio");
    });
    expect(
      screen.getByRole("heading", { name: "Sin resultados con estos filtros" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("button", { name: "Anterior" })).toBeNull();
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");

    const clearButtons = screen.getAllByRole("button", { name: "Limpiar filtros" });
    fireEvent.click(clearButtons[clearButtons.length - 1] as HTMLElement);

    await screen.findByRole("table");
    expect(screen.getByText("Mostrando 1–3 de 3")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Todas" })).toBeChecked();
    expect(getPanel()).toHaveTextContent("Selecciona un nodo o busca una persona…");
  });

  it("Enfocar red desde el panel en directorio cambia a Grafo con el foco activado", async () => {
    const { repository } = createFakeRepository();
    renderExplorer(repository, "/explorar?vista=directorio&nodo=per_ana");
    await screen.findByRole("table");

    const panel = getPanel();
    expect(panel.className).not.toContain("absolute");
    fireEvent.click(within(panel).getByRole("button", { name: "Enfocar red" }));

    await waitFor(() => {
      expect(window.location.hash).toBe("#/explorar?nodo=per_ana");
    });
    await screen.findByTestId("graph-canvas-mock");
    expect(screen.getByRole("tab", { name: "Grafo" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("mock-focus")).toHaveTextContent("focus");
    expect(screen.getByTestId("mock-visible-counts")).toHaveTextContent("2:1");
    expect(screen.queryByRole("table")).toBeNull();
    expect(getPanel().className).toContain("xl:absolute");
  });

  it("en pantalla estrecha renderiza tarjetas con orden adaptado en lugar de la tabla", async () => {
    const restoreMatchMedia = stubMatchMedia(false);
    try {
      const { repository } = createFakeRepository();
      renderExplorer(repository, "/explorar?vista=directorio");
      const list = await screen.findByRole("list", {
        name: "Directorio de personas y organizaciones visibles",
      });

      expect(screen.queryByRole("table")).toBeNull();
      expect(within(list).getAllByRole("listitem")).toHaveLength(3);
      expect(within(list).getByText("Sin índice propio")).toBeInTheDocument();
      expect(within(list).getByText("No aplica")).toBeInTheDocument();

      const select = screen.getByRole("combobox", { name: "Ordenar por" });
      expect(select).toHaveValue("name");
      fireEvent.change(select, { target: { value: "own" } });

      const reordered = screen.getByRole("list", {
        name: "Directorio de personas y organizaciones visibles",
      });
      const cards = within(reordered).getAllByRole("listitem");
      expect(cards[0]).toHaveTextContent("Ana Pérez");
      expect(cards[1]).toHaveTextContent("Bruno Salas");
      expect(cards[2]).toHaveTextContent("Constructora Andina S.A.");
      expect(
        screen.getByText("3 nodos visibles · ordenados por conducta propia (descendente)"),
      ).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole("button", { name: "Orden descendente. Cambiar a ascendente" }),
      );
      const ascendingCards = within(
        screen.getByRole("list", {
          name: "Directorio de personas y organizaciones visibles",
        }),
      ).getAllByRole("listitem");
      expect(ascendingCards[0]).toHaveTextContent("Bruno Salas");
      expect(ascendingCards[1]).toHaveTextContent("Ana Pérez");
      expect(ascendingCards[2]).toHaveTextContent("Constructora Andina S.A.");

      fireEvent.click(within(reordered).getByRole("button", { name: "Ana Pérez" }));
      await waitFor(() => {
        expect(window.location.hash).toBe("#/explorar?vista=directorio&nodo=per_ana");
      });
      expect(
        within(getPanel()).getByRole("heading", { level: 2, name: "Ana Pérez" }),
      ).toBeInTheDocument();
    } finally {
      restoreMatchMedia();
    }
  });
});
