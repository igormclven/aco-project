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

  test("la ficha de persona y la metodología no desbordan horizontalmente", async ({ page }) => {
    await gotoHash(page, "/persona/per_000004");
    await expect(page.getByRole("heading", { level: 1, name: "Inés Rivas Gómez" })).toBeVisible();
    await expect(explorerCounter(page)).toHaveCount(0);
    await expectNoPageHorizontalOverflow(page);

    await gotoHash(page, "/metodologia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    await expectNoPageHorizontalOverflow(page);
  });
});
