import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { DatasetProvider, type DatasetRepository } from "../../data";
import { SOURCE_TIER_EXPLANATIONS } from "../../lib/labels";
import { entitiesCopy } from "./copy";
import { SourcePage } from "./pages/SourcePage";
import {
  createEntityTestArtifacts,
  createFakeRepository,
  ENTITY_TEST_IDS,
  type EntityTestArtifacts,
} from "./test-utils";

function renderSource(id: string, repository: DatasetRepository) {
  return render(
    <DatasetProvider repository={repository}>
      <MemoryRouter initialEntries={[`/fuente/${id}`]}>
        <Routes>
          <Route path="/fuente/:id" element={<SourcePage />} />
        </Routes>
      </MemoryRouter>
    </DatasetProvider>,
  );
}

function makeProductionArtifacts(): EntityTestArtifacts {
  const artifacts = createEntityTestArtifacts();
  artifacts.manifest = {
    ...artifacts.manifest,
    dataset: { ...artifacts.manifest.dataset, synthetic: false },
  };
  const source = artifacts.sources[ENTITY_TEST_IDS.sourceA];
  if (source === undefined) throw new Error("Falta la fuente A de prueba");
  artifacts.sources = {
    ...artifacts.sources,
    [ENTITY_TEST_IDS.sourceA]: {
      ...source,
      editorial: { ...source.editorial, method: "human" },
    },
  };
  return artifacts;
}

describe("SourcePage", () => {
  it("en dataset sintético muestra la URL simulada como texto no clicable", async () => {
    const repository = createFakeRepository();

    renderSource(ENTITY_TEST_IDS.sourceA, repository);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Sentencia judicial de prueba" }),
    ).toBeInTheDocument();
    expect(document.title).toBe("Sentencia judicial de prueba · ACO");

    expect(screen.getByText(entitiesCopy.source.syntheticUrlNote)).toBeInTheDocument();
    const urlNode = screen.getByText("https://example.invalid/src_a");
    expect(urlNode.closest("a")).toBeNull();
    expect(document.querySelector('a[href="https://example.invalid/src_a"]')).toBeNull();
    expect(
      screen.queryByRole("link", { name: new RegExp(entitiesCopy.source.productionUrlCta, "i") }),
    ).toBeNull();

    expect(screen.getByText("Tribunal de prueba")).toBeInTheDocument();
    expect(screen.getByText(SOURCE_TIER_EXPLANATIONS.A)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: entitiesCopy.source.editorialTitle }),
    ).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.source.methodSynthetic)).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.source.adultsConfirmed)).toBeInTheDocument();
    expect(screen.getAllByText(entitiesCopy.source.datasetBadgeSynthetic).length).toBeGreaterThan(
      0,
    );
  });

  it("en producción muestra enlace externo seguro a la fuente original", async () => {
    const artifacts = makeProductionArtifacts();
    const repository = createFakeRepository(artifacts);

    renderSource(ENTITY_TEST_IDS.sourceA, repository);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Sentencia judicial de prueba" }),
    ).toBeInTheDocument();

    const externalLink = screen.getByRole("link", {
      name: new RegExp(entitiesCopy.source.productionUrlCta, "i"),
    });
    expect(externalLink).toHaveAttribute("href", "https://example.invalid/src_a");
    expect(externalLink).toHaveAttribute("target", "_blank");
    const rel = externalLink.getAttribute("rel") ?? "";
    expect(rel.split(/\s+/)).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
    expect(screen.queryByText(entitiesCopy.source.syntheticUrlNote)).toBeNull();
    expect(screen.getByText(entitiesCopy.source.methodHuman)).toBeInTheDocument();
    expect(screen.getAllByText(entitiesCopy.source.datasetBadgeProduction).length).toBeGreaterThan(
      0,
    );
  });

  it("muestra 'Fuente no encontrada' para un id inexistente", async () => {
    const repository = createFakeRepository();

    renderSource("src_inexistente", repository);

    expect(
      await screen.findByRole("heading", { level: 1, name: entitiesCopy.source.notFoundTitle }),
    ).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.source.notFoundDescription)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ir al explorador/i })).toHaveAttribute(
      "href",
      "/explorar",
    );
    expect(screen.getByRole("link", { name: /Volver al inicio/i })).toHaveAttribute("href", "/");
  });

  it("muestra error de carga y permite reintentar sin tumbar la app", async () => {
    const artifacts = createEntityTestArtifacts();
    let attempts = 0;
    const repository = createFakeRepository(artifacts, {
      loadSources: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("Fallo de fuentes simulado");
        return artifacts.sources;
      },
    });

    renderSource(ENTITY_TEST_IDS.sourceA, repository);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(entitiesCopy.errors.title);
    fireEvent.click(screen.getByRole("button", { name: entitiesCopy.common.retry }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Sentencia judicial de prueba" }),
    ).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
