import {
  expect,
  explorerCounter,
  gotoHash,
  nodePanel,
  searchBox,
  test,
  waitForExplorerCanvas,
} from "./helpers";

test.describe("Explorador: grafo, búsqueda, filtros y foco", () => {
  test("carga el canvas WebGL y muestra los conteos del dataset", async ({ page }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);

    await expect(
      page.getByText("1.000 personas · 150 organizaciones · 5.000 vínculos"),
    ).toBeVisible();
    await expect(page.getByText(/Los 250 casos no son nodos del grafo/)).toBeVisible();
    await expect(explorerCounter(page)).toContainText("1.150 nodos · 5.000 aristas");
    await expect(explorerCounter(page)).toContainText(
      "de 1.150 nodos y 5.000 vínculos en el dataset",
    );

    const canvasCount = await page.locator("canvas").count();
    expect(canvasCount).toBeGreaterThan(0);
  });

  test("la cabecera, la leyenda visible y el lienzo editorial describen el lenguaje visual v2", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Grafo de personas, organizaciones y vínculos",
    );
    const description = page.getByText(
      "Cada persona es un círculo con anillo y punto según su banda de conducta propia; las organizaciones, una ficha ocre; los vínculos activos, continuos, y los finalizados o disputados, discontinuos.",
      { exact: true },
    );
    await expect(description).toBeVisible();
    await expect(description).toContainText("continuos");
    await expect(description).toContainText("discontinuos");
    await expect(searchBox(page)).toHaveAttribute("placeholder", "Buscar nombre, alias o caso…");

    const backdrop = page.locator("[data-graph-backdrop]");
    await expect(backdrop).toBeVisible();
    await expect(backdrop.locator("p").filter({ hasText: "Plano de vínculos" })).toBeVisible();
    await expect(backdrop.locator("p").filter({ hasText: /^N\b/ })).toBeVisible();

    const legend = page.getByRole("region", { name: "Leyenda" });
    await expect(legend).toBeVisible();
    await expect(legend.getByRole("heading", { level: 3, name: "Nodos" })).toBeVisible();
    await expect(legend.getByRole("heading", { level: 3, name: "Vínculos" })).toBeVisible();
    await expect(legend.getByRole("heading", { level: 3, name: "Conducta propia" })).toBeVisible();
    await expect(
      legend.getByRole("heading", { level: 3, name: "Familias de vínculo" }),
    ).toBeVisible();
    await expect(legend.getByRole("listitem")).toHaveText([
      "Persona",
      "Organización",
      "Vínculo activo",
      "Vínculo finalizado o disputado",
      "Sin indicios propios",
      "Nivel bajo",
      "Nivel medio",
      "Nivel alto",
      "Nivel crítico",
      "Familia",
      "Negocios",
      "Política",
      "Legal",
    ]);
    await expect(
      legend.getByText(
        "Los vínculos finalizados o disputados se dibujan discontinuos; los activos, continuos.",
      ),
    ).toBeVisible();
    await expect(
      legend.getByText("La exposición de entorno no cambia color ni tamaño de los nodos."),
    ).toBeVisible();
  });

  test("el deep link ?nodo= abre el panel con los dos ejes de la persona", async ({ page }) => {
    await gotoHash(page, "/explorar?nodo=per_000004");
    await waitForExplorerCanvas(page);

    const panel = nodePanel(page);
    await expect(panel.getByRole("heading", { level: 2, name: "Inés Rivas Gómez" })).toBeVisible();
    await expect(panel.getByRole("heading", { level: 3, name: "Conducta propia" })).toBeVisible();
    await expect(
      panel.getByRole("heading", { level: 3, name: "Exposición de entorno" }),
    ).toBeVisible();
    await expect(panel.getByText("95", { exact: true })).toBeVisible();
    await expect(panel.getByText("Nivel crítico")).toBeVisible();
    await expect(panel.getByText("Condena firme")).toBeVisible();
    await expect(panel.getByText("91", { exact: true })).toBeVisible();
    await expect(panel.getByText("Contexto alto")).toBeVisible();
    await expect(panel.getByRole("link", { name: "Ver ficha completa" })).toHaveAttribute(
      "href",
      "#/persona/per_000004",
    );
    await expect(page).toHaveURL(/#\/explorar\?nodo=per_000004$/);
  });

  test("busca a Catalina Páez, la selecciona y muestra el panel de contexto", async ({ page }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);

    await searchBox(page).fill("Catalina Páez");
    const result = page.getByRole("button", { name: /Catalina Páez Guerra/ });
    await expect(result).toBeVisible();
    await result.click();

    await expect(page).toHaveURL(/#\/explorar\?nodo=per_000940$/);
    const panel = nodePanel(page);
    await expect(
      panel.getByRole("heading", { level: 2, name: "Catalina Páez Guerra" }),
    ).toBeVisible();
    await expect(panel.getByText("Sin indicios propios / solo contexto")).toBeVisible();
    await expect(panel.getByText("0", { exact: true })).toBeVisible();
    await expect(panel.getByText("82", { exact: true })).toBeVisible();
    await expect(panel.getByText("Contexto alto")).toBeVisible();
    await expect(searchBox(page)).toHaveValue("");
  });

  test("los filtros modifican el contador y Limpiar filtros restaura el grafo completo", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);

    const counter = explorerCounter(page);
    await expect(counter).toContainText("1.150 nodos · 5.000 aristas");

    await page.getByRole("checkbox", { name: "Personas" }).uncheck();
    await expect(counter).toContainText("150 nodos · 172 aristas");
    await expect(counter).not.toContainText("1.150 nodos · 5.000 aristas");

    await page.getByRole("checkbox", { name: "Personas" }).check();
    await expect(counter).toContainText("1.150 nodos · 5.000 aristas");

    await page.getByRole("checkbox", { name: "Negocios" }).uncheck();
    await expect(page.getByText(/Al desactivar familias se ocultan los nodos/)).toBeVisible();
    await expect(counter).not.toContainText("1.150 nodos · 5.000 aristas");

    const filtersAside = page.locator("aside").filter({ has: page.getByRole("searchbox") });
    await filtersAside.getByRole("button", { name: "Limpiar filtros" }).click();
    await expect(counter).toContainText("1.150 nodos · 5.000 aristas");
    await expect(page.getByRole("checkbox", { name: "Negocios" })).toBeChecked();

    await page.getByRole("radio", { name: "Nivel crítico" }).check();
    await expect(counter).toContainText("21 nodos · 0 aristas");
    await expect(page.getByText(/Con una banda activa solo se muestran personas/)).toBeVisible();

    await filtersAside.getByRole("button", { name: "Limpiar filtros" }).click();
    await expect(counter).toContainText("1.150 nodos · 5.000 aristas");
    await expect(page.getByRole("radio", { name: "Todas" })).toBeChecked();
  });

  test("Ocultar nodos sin vínculos excluye los aislados y se restaura con Limpiar filtros", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);

    const counter = explorerCounter(page);
    await page.getByRole("checkbox", { name: "Ocultar nodos sin vínculos" }).check();
    await expect(counter).toContainText("1.130 nodos · 5.000 aristas");
    await expect(
      page.getByText("Excluye 20 nodos sin ningún vínculo en el dataset."),
    ).toBeVisible();

    const filtersAside = page.locator("aside").filter({ has: page.getByRole("searchbox") });
    await filtersAside.getByRole("button", { name: "Limpiar filtros" }).click();
    await expect(counter).toContainText("1.150 nodos · 5.000 aristas");
  });

  test("Enfocar red reduce al ego-network y Salir del foco restaura el grafo", async ({ page }) => {
    await gotoHash(page, "/explorar?nodo=per_000004");
    await waitForExplorerCanvas(page);

    const counter = explorerCounter(page);
    await expect(counter).toContainText("1.150 nodos · 5.000 aristas");

    await page.getByRole("button", { name: "Enfocar red" }).first().click();
    await expect(page.getByRole("button", { name: "Salir del foco" }).first()).toBeVisible();
    await expect(counter).toContainText("Foco de 1 salto");
    const focusText = await counter.innerText();
    const focusedMatch = /(\d[\d.]*) nodos/.exec(focusText);
    expect(focusedMatch).not.toBeNull();
    const focusedNodes = Number((focusedMatch?.[1] ?? "0").replaceAll(".", ""));
    expect(focusedNodes).toBeGreaterThan(1);
    expect(focusedNodes).toBeLessThan(1150);
    await expect(counter).not.toContainText("1.150 nodos · 5.000 aristas");

    await page.getByRole("button", { name: "Salir del foco" }).first().click();
    await expect(counter).toContainText("1.150 nodos · 5.000 aristas");
    await expect(page.getByRole("button", { name: "Enfocar red" }).first()).toBeVisible();
  });

  test("buscar un caso y seleccionarlo navega a su ficha", async ({ page }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);

    await searchBox(page).fill("ACO-XX-2026-0001");
    const result = page.getByRole("button", {
      name: /Pago de contraprestaciones por adjudicaciones en la región norte/,
    });
    await expect(result).toBeVisible();
    await result.click();

    await expect(page).toHaveURL(/#\/caso\/ACO-XX-2026-0001$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Pago de contraprestaciones por adjudicaciones en la región norte",
    );
  });

  test("una ruta desconocida muestra la página 404 con enlace al inicio", async ({ page }) => {
    await gotoHash(page, "/ruta-inexistente");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta página no existe");
    await expect(page.getByText("Error 404")).toBeVisible();

    await page.getByRole("link", { name: "Volver al inicio" }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");
  });
});
