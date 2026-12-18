import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { REPO_URL } from "../../config";
import { EXPOSURE_BAND_LABELS, OWN_BAND_LABELS } from "../../lib/labels";
import { contentCopy } from "./copy";
import { MethodologyPage } from "./MethodologyPage";

function renderMethodology() {
  return render(
    <MemoryRouter>
      <MethodologyPage />
    </MemoryRouter>,
  );
}

describe("MethodologyPage", () => {
  it("renderiza sin DatasetProvider y muestra el h1 de forma síncrona", () => {
    renderMethodology();

    expect(
      screen.getByRole("heading", { level: 1, name: contentCopy.methodology.title }),
    ).toBeInTheDocument();
    expect(document.title).toBe(`${contentCopy.methodology.pageTitle} · ACO`);
    expect(screen.getAllByText(/1\.0\.0/).length).toBeGreaterThan(0);
  });

  it("muestra tablas y valores clave de la metodología v1.0.0", () => {
    renderMethodology();

    const statusTable = screen
      .getByText("Pesos por estado legal de la participación")
      .closest("table");
    expect(statusTable).not.toBeNull();
    expect(within(statusTable as HTMLTableElement).getByText("Condena firme")).toBeInTheDocument();
    expect(within(statusTable as HTMLTableElement).getByText("1,00")).toBeInTheDocument();
    expect(within(statusTable as HTMLTableElement).getByText("0,85")).toBeInTheDocument();

    const relationshipTable = screen
      .getByText("Peso por tipo de relación persona–persona")
      .closest("table");
    expect(relationshipTable).not.toBeNull();
    expect(within(relationshipTable as HTMLTableElement).getByText("Cónyuge")).toBeInTheDocument();
    expect(within(relationshipTable as HTMLTableElement).getByText("0,80")).toBeInTheDocument();

    expect(screen.getByText(/limitado a 0,85/)).toBeInTheDocument();
    expect(screen.getByText(/tope por vínculo es 0,40/)).toBeInTheDocument();
    expect(screen.getByText(/min\(rawWeight, 0,85\)/)).toBeInTheDocument();
    expect(screen.getByText(/min\(rawWeight, 0,40\)/)).toBeInTheDocument();

    for (const label of [
      OWN_BAND_LABELS.none,
      OWN_BAND_LABELS.low,
      OWN_BAND_LABELS.medium,
      OWN_BAND_LABELS.high,
      OWN_BAND_LABELS.critical,
      EXPOSURE_BAND_LABELS.none,
      EXPOSURE_BAND_LABELS.low,
      EXPOSURE_BAND_LABELS.medium,
      EXPOSURE_BAND_LABELS.high,
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }

    expect(screen.getByText(/rawWeight = 0,80 × 0,85 × 1,00 × 1,00 = 0,68/)).toBeInTheDocument();
    expect(screen.getAllByText(/85/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/10/).length).toBeGreaterThan(0);
  });

  it("el índice resalta la sección activa y desplaza al pulsar un botón", () => {
    const scrollIntoView = vi.fn();
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      renderMethodology();
      const limitsButtons = screen.getAllByRole("button", { name: "Límites" });
      expect(limitsButtons.length).toBeGreaterThan(0);
      const limitsButton = limitsButtons[0];
      if (limitsButton === undefined) throw new Error("Falta el botón Límites en el índice");
      fireEvent.click(limitsButton);
      expect(scrollIntoView).toHaveBeenCalled();
      expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById("limites"));
      expect(limitsButton).toHaveAttribute("aria-current", "location");
    } finally {
      Element.prototype.scrollIntoView = originalScrollIntoView;
    }
  });

  it("incluye enlaces a datos, explorador y el documento fuente en GitHub", () => {
    renderMethodology();

    expect(screen.getByRole("link", { name: /Explorar el grafo/i })).toHaveAttribute(
      "href",
      "/explorar",
    );
    expect(screen.getByRole("link", { name: "Datos abiertos" })).toHaveAttribute("href", "/datos");

    const repoLink = screen.getByRole("link", { name: /Ver metodología en GitHub/i });
    expect(repoLink).toHaveAttribute("href", `${REPO_URL}/blob/main/docs/methodology.md`);
    expect(repoLink).toHaveAttribute("target", "_blank");
    const rel = repoLink.getAttribute("rel") ?? "";
    expect(rel.split(/\s+/)).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
  });
});
