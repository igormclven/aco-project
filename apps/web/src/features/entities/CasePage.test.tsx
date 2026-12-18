import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { entitiesCopy } from "./copy";
import { CasePage } from "./pages/CasePage";
import {
  createEntityTestArtifacts,
  createFakeRepository,
  ENTITY_TEST_IDS,
  renderEntityRoute,
} from "./test-utils";

function renderCase(code: string, repository = createFakeRepository()) {
  return renderEntityRoute({
    repository,
    path: "/caso/:codigo",
    route: `/caso/${code}`,
    element: <CasePage />,
  });
}

describe("CasePage", () => {
  it("muestra estado, participaciones con rol y estado distintos, personas y fuentes enlazadas", async () => {
    const repository = createFakeRepository();

    renderCase(ENTITY_TEST_IDS.case, repository);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Caso sintético de contratación" }),
    ).toBeInTheDocument();
    expect(document.title).toBe("Caso sintético de contratación · ACO");
    expect(screen.getByText(ENTITY_TEST_IDS.case)).toBeInTheDocument();
    expect(screen.getAllByText("Condena firme").length).toBeGreaterThan(0);
    expect(screen.getAllByText(entitiesCopy.case.globalStatusLabel).length).toBeGreaterThan(0);
    expect(screen.getByText("Gravedad 4 de 5")).toBeInTheDocument();

    // Participaciones y enlaces a personas
    expect(
      screen.getAllByRole("link", { name: "Ana Pérez" }).map((link) => link.getAttribute("href")),
    ).toContain(`/persona/${ENTITY_TEST_IDS.personAna}`);
    expect(
      screen.getAllByRole("link", { name: "Bruno Salas" }).map((link) => link.getAttribute("href")),
    ).toContain(`/persona/${ENTITY_TEST_IDS.personBruno}`);
    expect(screen.getAllByText("Organizador/a").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Colaborador/a").length).toBeGreaterThan(0);

    // Estado distinto del global para la participación de Bruno
    expect(screen.getByText(entitiesCopy.case.participations.differsNotice)).toBeInTheDocument();
    expect(screen.getAllByText("Investigación abierta").length).toBeGreaterThan(0);
    expect(screen.getByText("Participación firme de prueba.")).toBeInTheDocument();
    expect(
      screen.getAllByText(entitiesCopy.case.participations.ownScoreLabel(85, "Nivel crítico"))
        .length,
    ).toBeGreaterThan(0);

    // Fuentes de participación y del caso enlazadas
    expect(
      screen.getAllByRole("link", { name: "Sentencia judicial de prueba" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: "Investigación periodística de prueba" }).length,
    ).toBeGreaterThan(0);
    expect(document.querySelector(`a[href="/fuente/${ENTITY_TEST_IDS.sourceA}"]`)).not.toBeNull();
    expect(document.querySelector(`a[href="/fuente/${ENTITY_TEST_IDS.sourceB}"]`)).not.toBeNull();

    // Bloque de metodología
    expect(
      screen.getByRole("heading", { level: 2, name: entitiesCopy.case.contributionTitle }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: entitiesCopy.case.contributionLink })).toHaveAttribute(
      "href",
      "/metodologia",
    );
  });

  it("muestra error recuperable con reintento", async () => {
    const artifacts = createEntityTestArtifacts();
    const detail = artifacts.caseDetails[ENTITY_TEST_IDS.case];
    if (detail === undefined) throw new Error("Falta el caso de prueba");
    let attempts = 0;
    const repository = createFakeRepository(artifacts, {
      loadCaseDetail: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("Fallo simulado");
        return detail;
      },
    });

    renderCase(ENTITY_TEST_IDS.case, repository);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(entitiesCopy.errors.title);

    fireEvent.click(screen.getByRole("button", { name: entitiesCopy.common.retry }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Caso sintético de contratación" }),
    ).toBeInTheDocument();
    expect(attempts).toBe(2);
  });
});
