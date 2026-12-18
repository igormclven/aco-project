import { expect, gotoHash, test } from "./helpers";

test.describe("Portada y shell", () => {
  test("carga la portada con título, banner sintético, hero y navegación activa", async ({
    page,
  }) => {
    await gotoHash(page, "/");

    await expect(page).toHaveTitle("ACO — Observatorio Anticorrupción");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");
    await expect(page.getByText("Datos sintéticos")).toBeVisible();
    await expect(
      page.getByText("Esta demo no contiene información sobre personas reales"),
    ).toBeVisible();

    const banner = page.getByRole("complementary", { name: "Aviso sobre los datos" });
    await expect(banner).toBeVisible();

    const mainNav = page.getByRole("navigation", { name: "Navegación principal" });
    const homeLink = mainNav.getByRole("link", { name: "Inicio", exact: true });
    await expect(homeLink).toHaveAttribute("aria-current", "page");
    await expect(
      mainNav.getByRole("link", { name: "Explorador", exact: true }),
    ).not.toHaveAttribute("aria-current", "page");
  });

  test('el CTA "Explorar el grafo" navega al explorador y activa su enlace de navegación', async ({
    page,
  }) => {
    await gotoHash(page, "/");
    await page.getByRole("link", { name: "Explorar el grafo" }).click();

    await expect(page).toHaveURL(/#\/explorar$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Grafo de personas, organizaciones, casos y fuentes",
    );
    await expect(
      page.getByText("1.000 personas · 150 organizaciones · 5.000 vínculos"),
    ).toBeVisible();

    const mainNav = page.getByRole("navigation", { name: "Navegación principal" });
    await expect(mainNav.getByRole("link", { name: "Explorador", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(mainNav.getByRole("link", { name: "Inicio", exact: true })).not.toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test('el CTA "Leer la metodología" navega a metodología', async ({ page }) => {
    await gotoHash(page, "/");
    await page.getByRole("link", { name: "Leer la metodología" }).click();

    await expect(page).toHaveURL(/#\/metodologia$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    await expect(page).toHaveTitle("Cómo leer la evidencia · ACO");
  });

  test("la navegación principal lleva a Datos y la página muestra el manifest", async ({
    page,
  }) => {
    await gotoHash(page, "/");
    const mainNav = page.getByRole("navigation", { name: "Navegación principal" });
    await mainNav.getByRole("link", { name: "Datos", exact: true }).click();

    await expect(page).toHaveURL(/#\/datos$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Dataset, metodología y releases offline",
    );
    await expect(page.getByText("Conteos del dataset")).toBeVisible();
    await expect(mainNav.getByRole("link", { name: "Datos", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
