import {
  expect,
  expectNoPageHorizontalOverflow,
  explorerCounter,
  gotoHash,
  nodePanel,
  searchBox,
  test,
  waitForExplorerCanvas,
} from "./helpers";

test.describe("Experiencia móvil (390×844)", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("la portada no tiene overflow horizontal y el menú móvil navega", async ({ page }) => {
    await gotoHash(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");
    await expectNoPageHorizontalOverflow(page);

    await page.getByRole("button", { name: "Abrir menú" }).click();
    const menu = page.locator("header nav div[id]");
    await expect(menu).toBeVisible();
    await menu.getByRole("link", { name: "Metodología", exact: true }).click();

    await expect(page).toHaveURL(/#\/metodologia$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    await expect(page.getByRole("button", { name: "Abrir menú" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(menu).toBeHidden();
    await expectNoPageHorizontalOverflow(page);
  });

  test("el explorador no desborda, los controles móviles abren/cierran y la búsqueda abre el panel", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);
    await expectNoPageHorizontalOverflow(page);

    await expect(page.getByRole("searchbox")).toBeHidden();
    const controlsButton = page.getByRole("button", { name: "Filtros y búsqueda" });
    await expect(controlsButton).toBeVisible();
    await expect(controlsButton).toHaveAttribute("aria-expanded", "false");

    await controlsButton.click();
    await expect(page.getByRole("button", { name: "Ocultar filtros y búsqueda" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(searchBox(page)).toBeVisible();
    await expectNoPageHorizontalOverflow(page);

    await page.getByRole("button", { name: "Ocultar filtros y búsqueda" }).click();
    await expect(searchBox(page)).toBeHidden();

    await controlsButton.click();
    await searchBox(page).fill("Catalina Páez");
    const result = page.getByRole("button", { name: /Catalina Páez Guerra/ });
    await expect(result).toBeVisible();
    await result.click();

    await expect(page).toHaveURL(/#\/explorar\?nodo=per_000940$/);
    const panel = nodePanel(page);
    const panelHeading = panel.getByRole("heading", { level: 2, name: "Catalina Páez Guerra" });
    await expect(panelHeading).toBeVisible();
    await expect(panelHeading).toBeInViewport();
    await expect(panel.getByText("Sin indicios propios / solo contexto")).toBeVisible();
    await expect(page.getByRole("searchbox")).toBeHidden();
    await expect(page.locator("canvas")).toHaveCount(1);
    await expectNoPageHorizontalOverflow(page);
  });

  test("el directorio móvil usa tarjetas sin overflow, ordena y pagina", async ({ page }) => {
    await gotoHash(page, "/explorar?vista=directorio");
    const list = page.getByRole("list", {
      name: "Directorio de personas y organizaciones visibles",
    });
    await expect(list).toBeVisible();
    await expect(page.locator("table")).toHaveCount(0);
    await expect(page.getByText("Mostrando 1–25 de 1.150")).toBeVisible();
    await expect(page.getByText("Página 1 de 46")).toBeVisible();
    await expectNoPageHorizontalOverflow(page);

    const sortSelect = page.getByRole("combobox", { name: "Ordenar por" });
    await sortSelect.selectOption("own");
    await expect(
      page.getByText("1.150 nodos visibles · ordenados por conducta propia (descendente)"),
    ).toBeVisible();
    await expect(list.getByRole("listitem").first()).toContainText("Inés Rivas Gómez");
    await expectNoPageHorizontalOverflow(page);

    await page.getByRole("button", { name: "Orden descendente. Cambiar a ascendente" }).click();
    await expect(
      page.getByText("1.150 nodos visibles · ordenados por conducta propia (ascendente)"),
    ).toBeVisible();

    await page.getByRole("button", { name: "Siguiente" }).click();
    await expect(page.getByText("Mostrando 26–50 de 1.150")).toBeVisible();
    await expect(page.getByText("Página 2 de 46")).toBeVisible();
    await expectNoPageHorizontalOverflow(page);
  });

  test("la ficha de persona, la metodología y los datos no desbordan horizontalmente", async ({
    page,
  }) => {
    await gotoHash(page, "/persona/per_000004");
    await expect(page.getByRole("heading", { level: 1, name: "Inés Rivas Gómez" })).toBeVisible();
    await expect(explorerCounter(page)).toHaveCount(0);
    await expectNoPageHorizontalOverflow(page);

    await gotoHash(page, "/metodologia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    const tocDetails = page.locator("details summary").filter({ hasText: "En esta página" });
    await expect(tocDetails).toBeVisible();
    await tocDetails.click();
    const toc = page.getByRole("navigation", { name: "Índice de la metodología" });
    await expect(toc).toBeVisible();
    await toc.getByRole("button", { name: "Límites", exact: true }).click();
    await expect(page.locator("#limites")).toBeInViewport();
    await expectNoPageHorizontalOverflow(page);

    await gotoHash(page, "/datos");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Dataset, metodología y releases offline",
    );
    await expect(page.getByText("Versión del esquema: 1", { exact: true })).toBeVisible();
    await expectNoPageHorizontalOverflow(page);
  });

  test("la leyenda móvil se abre con su botón, muestra la gramática v2 y tiene controles táctiles cómodos", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);
    await expectNoPageHorizontalOverflow(page);

    const controls = page.getByRole("button", { name: "Filtros y búsqueda" });
    await expect(controls).toBeVisible();
    expect((await controls.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

    const legend = page.getByRole("region", { name: "Leyenda" });
    const showButton = legend.getByRole("button", { name: "Mostrar leyenda" });
    await expect(showButton).toBeVisible();
    await expect(showButton).toHaveAttribute("aria-expanded", "false");
    expect((await showButton.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

    const items = legend.getByRole("listitem");
    await expect(items.first()).toBeHidden();
    await showButton.click();
    await expect(legend.getByRole("button", { name: "Ocultar leyenda" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(items).toHaveText([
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
    await expect(legend.getByText("Vínculo finalizado o disputado")).toBeVisible();
    await expect(legend.getByText("Conducta propia")).toBeVisible();
    await expectNoPageHorizontalOverflow(page);

    await legend.getByRole("button", { name: "Ocultar leyenda" }).click();
    await expect(items.first()).toBeHidden();
    await expect(showButton).toHaveAttribute("aria-expanded", "false");
  });
});
