import { fireEvent, render, screen, within } from "@testing-library/react";
import { HashRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { DatasetProvider, type DatasetRepository } from "../../data";
import { createTestArtifacts, TEST_IDS } from "../../test/fixtures";
import { OWN_BAND_COLORS } from "../graph/palette";
import { explorerCopy } from "./copy";
import { FilterPanel } from "./FilterPanel";
import { GraphLegend } from "./GraphLegend";
import { createDefaultFilters, setOwnBandFilter, toggleFamily } from "./model";
import { NodeDetailPanel } from "./NodeDetailPanel";

describe("GraphLegend v2", () => {
  it("muestra la gramática completa con muestras reales y etiquetas exactas", () => {
    const { container } = render(<GraphLegend />);

    expect(screen.getByRole("heading", { name: "Leyenda" })).toBeInTheDocument();
    expect(screen.getByText("Persona")).toBeInTheDocument();
    expect(screen.getByText("Organización")).toBeInTheDocument();
    expect(screen.getByText("Vínculo activo")).toBeInTheDocument();
    expect(screen.getByText("Vínculo finalizado o disputado")).toBeInTheDocument();
    expect(screen.getByText("Conducta propia")).toBeInTheDocument();
    expect(screen.getByText("Familias de vínculos")).toBeInTheDocument();
    expect(
      screen.getByText("La exposición de entorno no cambia color ni tamaño de los nodos."),
    ).toBeInTheDocument();

    // Glifos: muestra de persona + 5 bandas; organización; líneas activas y discontinua.
    expect(container.querySelectorAll('[data-glyph="person"]')).toHaveLength(6);
    expect(container.querySelectorAll('[data-glyph="organization"]')).toHaveLength(1);
    const activeLines = container.querySelectorAll('[data-glyph="edge-active"]');
    expect(activeLines.length).toBe(5);
    expect(container.querySelectorAll('[data-glyph="edge-dashed"]')).toHaveLength(1);
  });

  it("en móvil la leyenda se despliega y colapsa con su botón", () => {
    render(<GraphLegend />);
    const button = screen.getByRole("button", { name: "Mostrar leyenda" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Ocultar leyenda" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});

describe("FilterPanel v2", () => {
  it("usa glifos anillo+punto y líneas de familia manteniendo nombres accesibles", () => {
    const baseProps = {
      filters: createDefaultFilters(),
      onToggleKind: vi.fn(),
      onToggleFamily: vi.fn(),
      onBandChange: vi.fn(),
      onToggleHideIsolated: vi.fn(),
      onClear: vi.fn(),
      totalNodes: 1150,
      totalEdges: 5000,
      isolatedCount: 20,
      displayedNodeCount: 1150,
      displayedEdgeCount: 5000,
      filteredNodeCount: 1150,
      filteredEdgeCount: 5000,
      focusActive: false,
    };
    const { container, rerender } = render(<FilterPanel {...baseProps} />);

    expect(screen.getByRole("checkbox", { name: "Personas" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Organizaciones" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Negocios" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Todas" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Nivel crítico" })).not.toBeChecked();

    // 5 bandas + "Todas" y las 4 familias usan muestras reales.
    expect(container.querySelectorAll('[data-glyph="person"]')).toHaveLength(6);
    expect(container.querySelectorAll('[data-glyph="edge-active"]')).toHaveLength(4);

    fireEvent.click(screen.getByRole("radio", { name: "Nivel crítico" }));
    expect(baseProps.onBandChange).toHaveBeenCalledWith("critical");

    fireEvent.click(screen.getByRole("checkbox", { name: "Negocios" }));
    expect(baseProps.onToggleFamily).toHaveBeenCalledWith("business");

    const activeFilters = toggleFamily(
      setOwnBandFilter(createDefaultFilters(), "critical"),
      "legal",
    );
    rerender(<FilterPanel {...baseProps} filters={activeFilters} />);
    expect(screen.getByRole("radio", { name: "Nivel crítico" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Legal" })).not.toBeChecked();
    expect(screen.getByText(/Con una banda activa solo se muestran personas/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpiar filtros" })).toBeEnabled();
  });
});

describe("NodeDetailPanel v2", () => {
  it("muestra el glifo anillo+punto de la persona y conserva textos y roles", () => {
    const artifacts = createTestArtifacts();
    const personNode = artifacts.graph.nodes.find((node) => node.id === TEST_IDS.personAna);
    if (!personNode) throw new Error("Fixture sin Ana");
    const profile = artifacts.profiles.profiles[TEST_IDS.personAna];
    const onClose = vi.fn();
    const onToggleFocus = vi.fn();

    const { container } = render(
      <HashRouter>
        <NodeDetailPanel
          node={personNode}
          profile={profile}
          focusMode={false}
          onClose={onClose}
          onToggleFocus={onToggleFocus}
        />
      </HashRouter>,
    );

    const panel = screen.getByRole("complementary", { name: "Detalle del nodo" });
    const glyph = container.querySelector('[data-glyph="person"]');
    expect(glyph).not.toBeNull();
    expect(glyph?.querySelector("circle")?.getAttribute("stroke")).toBe(OWN_BAND_COLORS.low);

    expect(within(panel).getByRole("heading", { level: 2, name: "Ana Pérez" })).toBeInTheDocument();
    expect(
      within(panel).getByRole("heading", { level: 3, name: "Conducta propia" }),
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole("heading", { level: 3, name: "Exposición de entorno" }),
    ).toBeInTheDocument();
    expect(within(panel).getByText("Nivel bajo")).toBeInTheDocument();
    expect(within(panel).getByText("Contexto leve")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Ver ficha completa" })).toHaveAttribute(
      "href",
      "#/persona/per_ana",
    );

    fireEvent.click(within(panel).getByRole("button", { name: "Cerrar detalle" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(within(panel).getByRole("button", { name: "Enfocar red" }));
    expect(onToggleFocus).toHaveBeenCalledTimes(1);
  });

  it("muestra el glifo de ficha ocre en organizaciones y carga su tipo", async () => {
    const artifacts = createTestArtifacts();
    const orgNode = artifacts.graph.nodes.find((node) => node.id === TEST_IDS.organization);
    if (!orgNode) throw new Error("Fixture sin organización");
    const repository = {
      loadBootstrap: vi.fn(),
      loadSources: vi.fn(),
      loadPersonDetail: vi.fn(),
      loadOrganizationDetail: vi.fn(async (id: string) => {
        const detail = artifacts.organizationDetails[id];
        if (!detail) throw new Error(`Organización inexistente: ${id}`);
        return detail;
      }),
      loadCaseDetail: vi.fn(),
    } as unknown as DatasetRepository;

    const { container } = render(
      <DatasetProvider repository={repository}>
        <HashRouter>
          <NodeDetailPanel
            node={orgNode}
            profile={undefined}
            focusMode={false}
            onClose={vi.fn()}
            onToggleFocus={vi.fn()}
          />
        </HashRouter>
      </DatasetProvider>,
    );

    expect(container.querySelectorAll('[data-glyph="organization"]')).toHaveLength(1);
    const panel = screen.getByRole("complementary", { name: "Detalle del nodo" });
    expect(
      within(panel).getByRole("heading", { level: 2, name: "Constructora Andina S.A." }),
    ).toBeInTheDocument();
    expect(await within(panel).findByText("Empresa")).toBeInTheDocument();
    expect(within(panel).getByText(explorerCopy.panel.organizationNote)).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Ver ficha completa" })).toHaveAttribute(
      "href",
      "#/organizacion/org_constructora",
    );
  });
});
