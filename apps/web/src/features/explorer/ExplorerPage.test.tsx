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

function getPanel() {
  return screen.getByRole("complementary", { name: "Detalle del nodo" });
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
