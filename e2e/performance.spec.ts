import {
  expect,
  explorerCounter,
  gotoHash,
  nodePanel,
  searchBox,
  test,
  waitForExplorerCanvas,
} from "./helpers";

const LENIENT_CEILING_MS = 30_000;

function elapsed(start: number): number {
  return Math.round(performance.now() - start);
}

test.describe("Rendimiento percibido (referencia, umbrales muy holgados)", () => {
  test("mide portada, explorador, búsqueda, filtro, directorio y orden", async ({ page }) => {
    const metrics: Record<string, number> = {};

    let start = performance.now();
    await page.goto("/#/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    metrics.homeNetworkIdleMs = elapsed(start);

    start = performance.now();
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);
    metrics.explorerCanvasReadyMs = elapsed(start);

    start = performance.now();
    await searchBox(page).fill("Catalina Páez");
    await expect(page.getByRole("button", { name: /Catalina Páez Guerra/ })).toBeVisible();
    metrics.searchResultsMs = elapsed(start);

    start = performance.now();
    await page.getByRole("button", { name: /Catalina Páez Guerra/ }).click();
    await expect(
      nodePanel(page).getByRole("heading", { level: 2, name: "Catalina Páez Guerra" }),
    ).toBeVisible();
    metrics.selectNodePanelMs = elapsed(start);

    start = performance.now();
    await page.getByRole("button", { name: "Enfocar red" }).first().click();
    await expect(page.getByRole("button", { name: "Salir del foco" }).first()).toBeVisible();
    await expect(explorerCounter(page)).toContainText("Foco de 1 salto");
    metrics.focusNetworkMs = elapsed(start);

    await page.getByRole("button", { name: "Salir del foco" }).first().click();
    await expect(explorerCounter(page)).toContainText("1.150 nodos · 5.000 aristas");

    start = performance.now();
    await page.getByRole("radio", { name: "Nivel crítico" }).check();
    await expect(explorerCounter(page)).toContainText("21 nodos · 0 aristas");
    metrics.bandFilterMs = elapsed(start);

    await page
      .locator("aside")
      .filter({ has: page.getByRole("searchbox") })
      .getByRole("button", { name: "Limpiar filtros" })
      .click();
    await expect(explorerCounter(page)).toContainText("1.150 nodos · 5.000 aristas");

    start = performance.now();
    await page.getByRole("tab", { name: "Directorio" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    metrics.directorySwitchMs = elapsed(start);

    start = performance.now();
    const table = page.getByRole("table");
    await table.getByRole("button", { name: "Conducta propia" }).click();
    await expect(table.locator("tbody tr").first()).toContainText("Inés Rivas Gómez");
    await expect(table.getByRole("columnheader", { name: /Conducta propia/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    metrics.directorySortMs = elapsed(start);

    console.log(`[perf] ${JSON.stringify(metrics)}`);
    await test.info().attach("perf-metrics.json", {
      contentType: "application/json",
      body: JSON.stringify(metrics, null, 2),
    });

    for (const [name, value] of Object.entries(metrics)) {
      expect(value, `${name} dentro de umbral holgado`).toBeLessThan(LENIENT_CEILING_MS);
    }
  });
});
