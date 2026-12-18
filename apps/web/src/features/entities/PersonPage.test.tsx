import { act, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { entitiesCopy } from "./copy";
import { PersonPage } from "./pages/PersonPage";
import {
  createDeferred,
  createEntityTestArtifacts,
  createFakeRepository,
  ENTITY_TEST_IDS,
  renderEntityRoute,
} from "./test-utils";

function renderPerson(id: string, repository = createFakeRepository()) {
  return renderEntityRoute({
    repository,
    path: "/persona/:id",
    route: `/persona/${id}`,
    element: <PersonPage />,
  });
}

function linkHrefs(name: string): (string | null)[] {
  return screen.getAllByRole("link", { name }).map((link) => link.getAttribute("href"));
}

describe("PersonPage", () => {
  it("pasa de carga a lista y muestra los dos ejes, contribuciones, casos, señalamientos, vínculos y fuentes", async () => {
    const artifacts = createEntityTestArtifacts();
    const detail = artifacts.personDetails[ENTITY_TEST_IDS.personAna];
    if (detail === undefined) throw new Error("Falta la ficha de Ana en los datos de prueba");
    const deferred = createDeferred<typeof detail>();
    const repository = createFakeRepository(artifacts, {
      loadPersonDetail: () => deferred.promise,
    });

    renderPerson(ENTITY_TEST_IDS.personAna, repository);

    expect(screen.getByRole("status")).toHaveTextContent(/Cargando ficha de persona/i);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();

    await act(async () => {
      deferred.resolve(detail);
    });

    expect(await screen.findByRole("heading", { level: 1, name: "Ana Pérez" })).toBeInTheDocument();
    expect(document.title).toBe("Ana Pérez · ACO");
    expect(screen.getByText(/También conocida como:/).closest("p")).toHaveTextContent(
      "La Constructora",
    );
    expect(screen.getByText(detail.person.summary)).toBeInTheDocument();
    expect(screen.getByText(/metodología v1\.0\.0 · datos al 15 ene 2026/i)).toBeInTheDocument();

    // Dos ejes con puntuaciones, bandas y descripciones
    expect(
      screen.getByRole("heading", { level: 2, name: entitiesCopy.axes.own.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: entitiesCopy.axes.exposure.title }),
    ).toBeInTheDocument();
    expect(screen.getByText("85")).toBeInTheDocument();
    expect(screen.getAllByText("Nivel crítico").length).toBeGreaterThan(0);
    expect(
      screen.getByText(entitiesCopy.axes.own.recencyDetail("0,0", "0,999")),
    ).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    expect(screen.getByText("Contexto moderado")).toBeInTheDocument();
    expect(
      screen.getAllByText(entitiesCopy.axes.own.breakdownSummary).length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(entitiesCopy.axes.own.factorDate)).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.axes.own.factorRecency)).toBeInTheDocument();

    // Contribución propia: enlace al caso, estado, rol, gravedad, peso y desglose
    const caseTitleLinks = linkHrefs("Caso sintético de contratación");
    expect(caseTitleLinks).toContain(`/caso/${ENTITY_TEST_IDS.case}`);
    expect(screen.getAllByText("Organizador/a").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Gravedad 5 de 5").length).toBeGreaterThan(0);
    expect(screen.getByText("Peso 0,85")).toBeInTheDocument();

    // Contribución de entorno: enlace a la persona vinculada y su banda
    expect(linkHrefs("Bruno Salas")).toContain(`/persona/${ENTITY_TEST_IDS.personBruno}`);
    expect(
      screen.getAllByText((content) => content.includes("Conducta propia 60 / 100 · Nivel medio"))
        .length,
    ).toBeGreaterThan(0);

    // Casos: ambos listados y el eximente marcado como que no suma
    expect(
      screen.getByRole("heading", { level: 3, name: "Caso eximente sintético" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Absolución firme").length).toBeGreaterThan(0);
    expect(screen.getByText(entitiesCopy.person.cases.exoneratingNotice)).toBeInTheDocument();
    expect(screen.getAllByText(entitiesCopy.axes.own.excludedNote(1)).length).toBeGreaterThan(0);

    // Señalamientos en bloque separado con aviso explícito
    expect(
      screen.getByRole("heading", { level: 2, name: entitiesCopy.signals.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.signals.warning)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "Señalamiento sintético de prueba" }),
    ).toBeInTheDocument();

    // Vínculos con persona y organización + nota al pie
    expect(linkHrefs("Bruno Salas")).toContain(`/persona/${ENTITY_TEST_IDS.personBruno}`);
    expect(
      screen
        .getAllByRole("link", { name: "Constructora Andina S.A." })
        .map((link) => link.getAttribute("href")),
    ).toContain(`/organizacion/${ENTITY_TEST_IDS.organization}`);
    expect(screen.getByText(entitiesCopy.relationships.footnote)).toBeInTheDocument();

    // Fuentes enlazadas a la ficha de cada fuente
    for (const sourceId of detail.sourceIds) {
      const sourceLinks = Array.from(document.querySelectorAll(`a[href="/fuente/${sourceId}"]`));
      expect(sourceLinks.length).toBeGreaterThan(0);
    }
    expect(
      screen.getAllByRole("link", { name: "Sentencia judicial de prueba" }).length,
    ).toBeGreaterThan(0);
  });

  it("muestra un error recuperable con botón de reintento", async () => {
    const artifacts = createEntityTestArtifacts();
    const detail = artifacts.personDetails[ENTITY_TEST_IDS.personAna];
    if (detail === undefined) throw new Error("Falta la ficha de Ana en los datos de prueba");
    let attempts = 0;
    const repository = createFakeRepository(artifacts, {
      loadPersonDetail: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("Fallo de red simulado");
        return detail;
      },
    });

    renderPerson(ENTITY_TEST_IDS.personAna, repository);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(entitiesCopy.errors.title);
    expect(
      screen.getByRole("heading", { level: 1, name: entitiesCopy.errors.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ir al explorador/i })).toHaveAttribute(
      "href",
      "/explorar",
    );

    fireEvent.click(screen.getByRole("button", { name: entitiesCopy.common.retry }));

    expect(await screen.findByRole("heading", { level: 1, name: "Ana Pérez" })).toBeInTheDocument();
    expect(attempts).toBe(2);
  });

  it("indica 'sin indicios propios · solo contexto' cuando no hay caso propio", async () => {
    const artifacts = createEntityTestArtifacts();
    const repository = createFakeRepository(artifacts);

    renderPerson(ENTITY_TEST_IDS.personContext, repository);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Catalina Contexto" }),
    ).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.axes.own.contextBadge)).toBeInTheDocument();
    expect(screen.getAllByText(entitiesCopy.axes.own.emptyTitle).length).toBeGreaterThan(0);
    expect(screen.getByText(entitiesCopy.axes.own.contextNotice)).toBeInTheDocument();
    expect(linkHrefs("Ana Pérez")).toContain(`/persona/${ENTITY_TEST_IDS.personAna}`);
    expect(screen.getByText(entitiesCopy.person.cases.empty)).toBeInTheDocument();
  });

  it("ofrece un índice interno que desplaza a cada sección sin cambiar la ruta hash", async () => {
    const artifacts = createEntityTestArtifacts();
    const repository = createFakeRepository(artifacts);
    const scrollIntoView = vi.fn();
    const originalScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scrollIntoView;
    try {
      renderPerson(ENTITY_TEST_IDS.personAna, repository);
      await screen.findByRole("heading", { level: 1, name: "Ana Pérez" });

      const nav = screen.getByRole("navigation", { name: entitiesCopy.person.sectionNav.label });
      const sourcesButton = within(nav).getByRole("button", {
        name: entitiesCopy.person.sectionNav.sources,
      });
      expect(sourcesButton).not.toHaveAttribute("aria-current");
      fireEvent.click(sourcesButton);
      expect(scrollIntoView).toHaveBeenCalled();
      expect(document.getElementById("ficha-fuentes")).not.toBeNull();
      expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById("ficha-fuentes"));
      expect(sourcesButton).toHaveAttribute("aria-current", "location");

      const summaryButton = within(nav).getByRole("button", {
        name: entitiesCopy.person.sectionNav.summary,
      });
      fireEvent.click(summaryButton);
      expect(scrollIntoView.mock.contexts[1]).toBe(document.getElementById("ficha-resumen"));
      expect(summaryButton).toHaveAttribute("aria-current", "location");
      expect(sourcesButton).not.toHaveAttribute("aria-current");
    } finally {
      Element.prototype.scrollIntoView = originalScrollIntoView;
    }
  });

  it("muestra la insignia de señalamientos cuando solo hay señalamientos no verificados", async () => {
    const artifacts = createEntityTestArtifacts();
    const repository = createFakeRepository(artifacts);

    renderPerson(ENTITY_TEST_IDS.personSignals, repository);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Iván Señales" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(entitiesCopy.axes.own.signalsOnlyBadge).length).toBeGreaterThan(0);
    expect(screen.getByText(entitiesCopy.axes.own.signalsOnlyNotice)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: entitiesCopy.signals.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.signals.warning)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "Comentario viral sintético de prueba" }),
    ).toBeInTheDocument();
  });
});
