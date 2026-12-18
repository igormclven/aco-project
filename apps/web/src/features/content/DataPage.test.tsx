import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { REPO_URL } from "../../config";
import { type BootstrapData, DatasetProvider, type DatasetRepository } from "../../data";
import {
  createDeferred,
  createEntityTestArtifacts,
  createFakeRepository,
  ENTITY_TEST_BUILD_ID,
} from "../entities/test-utils";
import { contentCopy } from "./copy";
import { DataPage } from "./DataPage";

function renderDataPage(repository: DatasetRepository) {
  return render(
    <DatasetProvider repository={repository}>
      <MemoryRouter>
        <DataPage />
      </MemoryRouter>
    </DatasetProvider>,
  );
}

function bootstrapFromArtifacts(): BootstrapData {
  const artifacts = createEntityTestArtifacts();
  return {
    manifest: {
      ...artifacts.manifest,
      counts: {
        persons: 1000,
        organizations: 150,
        cases: 250,
        relationships: 5000,
        sources: 750,
        signals: 80,
        profiles: 1000,
      },
    },
    graph: artifacts.graph,
    profiles: artifacts.profiles,
    searchIndex: artifacts.searchIndex,
  };
}

describe("DataPage", () => {
  it("muestra el resumen del manifest, conteos, buildId, versión y enlaces", async () => {
    const bootstrap = bootstrapFromArtifacts();
    const repository = createFakeRepository(createEntityTestArtifacts(), {
      loadBootstrap: async () => bootstrap,
    });

    renderDataPage(repository);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: contentCopy.data.title,
      }),
    ).toBeInTheDocument();

    expect(await screen.findByText(bootstrap.manifest.dataset.title)).toBeInTheDocument();
    expect(screen.getAllByText(contentCopy.data.summary.syntheticBadge).length).toBeGreaterThan(0);
    expect(screen.getByText(contentCopy.data.summary.jurisdiction("XX"))).toBeInTheDocument();
    expect(screen.getByText("Metodología: v1.0.0")).toBeInTheDocument();
    expect(screen.getByText("Datos actualizados al:")).toBeInTheDocument();
    expect(screen.getAllByText("15 ene 2026").length).toBeGreaterThan(0);

    expect(screen.getByText(ENTITY_TEST_BUILD_ID)).toBeInTheDocument();
    expect(
      screen.getByTitle(contentCopy.data.summary.buildIdTitle(ENTITY_TEST_BUILD_ID)),
    ).toBeInTheDocument();

    for (const label of [
      "Personas",
      "Organizaciones",
      "Casos",
      "Relaciones",
      "Fuentes",
      "Señalamientos",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("1.000")).toBeInTheDocument();
    expect(screen.getByText("5.000")).toBeInTheDocument();
    expect(screen.getByText("150")).toBeInTheDocument();

    const datasetLink = screen.getByRole("link", {
      name: new RegExp(contentCopy.data.structure.repoLinkSynthetic),
    });
    expect(datasetLink).toHaveAttribute("href", `${REPO_URL}/tree/main/fixtures/demo`);
    expect(datasetLink).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: /Contrato del modelo de datos/i })).toHaveAttribute(
      "href",
      `${REPO_URL}/blob/main/docs/contracts/data-model.md`,
    );
    expect(screen.getByRole("link", { name: /Ver releases en GitHub/i })).toHaveAttribute(
      "href",
      `${REPO_URL}/releases`,
    );
    expect(screen.getByRole("link", { name: /Ver LICENSE en GitHub/i })).toHaveAttribute(
      "href",
      `${REPO_URL}/blob/main/LICENSE`,
    );
    expect(screen.getByRole("link", { name: /Ver DATA-LICENSE\.md en GitHub/i })).toHaveAttribute(
      "href",
      `${REPO_URL}/blob/main/DATA-LICENSE.md`,
    );
    expect(screen.getAllByText(/pnpm data:validate/).length).toBeGreaterThan(0);
    const repoLink = screen.getByRole("link", { name: /Ver releases en GitHub/i });
    const rel = repoLink.getAttribute("rel") ?? "";
    expect(rel.split(/\s+/)).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
  });

  it("muestra skeleton con role=status mientras carga y luego los datos", async () => {
    const bootstrap = bootstrapFromArtifacts();
    const deferred = createDeferred<BootstrapData>();
    const repository = createFakeRepository(createEntityTestArtifacts(), {
      loadBootstrap: () => deferred.promise,
    });

    renderDataPage(repository);

    expect(screen.getByRole("status")).toHaveTextContent(contentCopy.data.summary.loading);

    await act(async () => {
      deferred.resolve(bootstrap);
    });

    expect(await screen.findByText(bootstrap.manifest.dataset.title)).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("muestra error y reintenta la carga del bootstrap", async () => {
    const bootstrap = bootstrapFromArtifacts();
    let attempts = 0;
    const repository = createFakeRepository(createEntityTestArtifacts(), {
      loadBootstrap: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("Fallo de bootstrap simulado");
        return bootstrap;
      },
    });

    renderDataPage(repository);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(contentCopy.data.summary.errorTitle);
    fireEvent.click(screen.getByRole("button", { name: contentCopy.data.summary.retry }));

    expect(await screen.findByText(bootstrap.manifest.dataset.title)).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
