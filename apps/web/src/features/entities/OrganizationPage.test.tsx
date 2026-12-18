import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { entitiesCopy } from "./copy";
import { OrganizationPage } from "./pages/OrganizationPage";
import {
  createEntityTestArtifacts,
  createFakeRepository,
  ENTITY_TEST_IDS,
  renderEntityRoute,
} from "./test-utils";

function renderOrganization(id: string, repository = createFakeRepository()) {
  return renderEntityRoute({
    repository,
    path: "/organizacion/:id",
    route: `/organizacion/${id}`,
    element: <OrganizationPage />,
  });
}

describe("OrganizationPage", () => {
  it("muestra cabecera, nota sin índice propio, casos, vínculos, señalamientos y fuentes", async () => {
    const repository = createFakeRepository();

    renderOrganization(ENTITY_TEST_IDS.organization, repository);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Constructora Andina S.A." }),
    ).toBeInTheDocument();
    expect(document.title).toBe("Constructora Andina S.A. · ACO");
    expect(screen.getByText(entitiesCopy.organization.noIndexNote)).toBeInTheDocument();
    expect(screen.getAllByText("Empresa").length).toBeGreaterThan(0);

    // Caso enlazado
    const caseLinks = screen
      .getAllByRole("link", { name: "Caso sintético de contratación" })
      .map((link) => link.getAttribute("href"));
    expect(caseLinks).toContain(`/caso/${ENTITY_TEST_IDS.case}`);
    expect(
      screen.getByText("Caso sintético de prueba sobre una contratación pública ficticia."),
    ).toBeInTheDocument();

    // Vínculos con personas enlazadas
    expect(
      screen.getAllByRole("link", { name: "Ana Pérez" }).map((link) => link.getAttribute("href")),
    ).toContain(`/persona/${ENTITY_TEST_IDS.personAna}`);
    expect(
      screen.getAllByRole("link", { name: "Bruno Salas" }).map((link) => link.getAttribute("href")),
    ).toContain(`/persona/${ENTITY_TEST_IDS.personBruno}`);
    expect(
      screen
        .getAllByRole("link", { name: /Caso relacionado: ACO-XX-2026-0001/ })
        .map((link) => link.getAttribute("href")),
    ).toContain(`/caso/${ENTITY_TEST_IDS.case}`);

    // Bloque de señalamientos separado
    expect(
      screen.getByRole("heading", { level: 2, name: entitiesCopy.signals.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "Señalamiento sintético sobre la organización",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(entitiesCopy.signals.warning)).toBeInTheDocument();

    // Fuentes enlazadas
    expect(
      screen.getAllByRole("link", { name: "Sentencia judicial de prueba" }).length,
    ).toBeGreaterThan(0);
    expect(document.querySelector(`a[href="/fuente/${ENTITY_TEST_IDS.sourceA}"]`)).not.toBeNull();
  });

  it("muestra error y se recupera al reintentar", async () => {
    const artifacts = createEntityTestArtifacts();
    const detail = artifacts.organizationDetails[ENTITY_TEST_IDS.organization];
    if (detail === undefined) throw new Error("Falta la organización de prueba");
    let attempts = 0;
    const repository = createFakeRepository(artifacts, {
      loadOrganizationDetail: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("Fallo simulado");
        return detail;
      },
    });

    renderOrganization(ENTITY_TEST_IDS.organization, repository);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(entitiesCopy.errors.title);
    expect(screen.getByRole("button", { name: entitiesCopy.common.retry })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: entitiesCopy.common.retry }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Constructora Andina S.A." }),
    ).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
