import { expect, gotoHash, nodePanel, test, waitForExplorerCanvas } from "./helpers";

test.describe("Explorador: vista de directorio", () => {
  test("cambia a Directorio, oculta el grafo y muestra tabla, resumen y paginación", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);

    await page.getByRole("tab", { name: "Directorio" }).click();
    await expect(page).toHaveURL(/#\/explorar\?vista=directorio$/);
    await expect(page.locator("canvas")).toHaveCount(0);

    const table = page.getByRole("table");
    await expect(table).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Nombre" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: /Conducta propia/ })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: /Exposición de entorno/ })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Vínculos" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Ficha" })).toBeVisible();

    await expect(page.getByText("Mostrando 1–25 de 1.150")).toBeVisible();
    await expect(page.getByText("Página 1 de 46")).toBeVisible();
    await expect(
      page.getByText("1.150 nodos visibles · ordenados por nombre (ascendente)"),
    ).toBeVisible();
    await expect(table.getByRole("row")).toHaveCount(26);
    await expect(page.getByRole("button", { name: "Anterior" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Siguiente" })).toBeEnabled();
  });

  test("ordenar por Conducta propia deja primera a Inés Rivas Gómez con aria-sort descending", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar?vista=directorio");
    const table = page.getByRole("table");
    await expect(table).toBeVisible();

    const ownHeader = table.getByRole("columnheader", { name: /Conducta propia/ });
    await expect(ownHeader).toHaveAttribute("aria-sort", "none");

    await table.getByRole("button", { name: "Conducta propia" }).click();
    await expect(ownHeader).toHaveAttribute("aria-sort", "descending");
    await expect(
      page.getByText("1.150 nodos visibles · ordenados por conducta propia (descendente)"),
    ).toBeVisible();

    const firstRow = table.locator("tbody tr").first();
    await expect(firstRow.getByRole("button")).toHaveText("Inés Rivas Gómez");
    await expect(firstRow.getByRole("button")).toHaveAttribute("aria-pressed", "false");

    const nameHeader = table.getByRole("columnheader", { name: "Nombre" });
    await expect(nameHeader).toHaveAttribute("aria-sort", "none");
  });

  test("Siguiente avanza el rango y la página", async ({ page }) => {
    await gotoHash(page, "/explorar?vista=directorio");
    await expect(page.getByRole("table")).toBeVisible();

    await page.getByRole("button", { name: "Siguiente" }).click();
    await expect(page.getByText("Mostrando 26–50 de 1.150")).toBeVisible();
    await expect(page.getByText("Página 2 de 46")).toBeVisible();
    await expect(page.getByRole("button", { name: "Anterior" })).toBeEnabled();
  });

  test("el deep link con nodo muestra la fila seleccionada y el panel debajo de la tabla", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar?vista=directorio&nodo=per_000004");
    const table = page.getByRole("table");
    await expect(table).toBeVisible();

    const selectedRow = table.getByRole("row", { name: /Inés Rivas Gómez/ });
    await expect(selectedRow).toBeVisible();
    await expect(
      selectedRow.getByRole("button", { name: "Inés Rivas Gómez", pressed: true }),
    ).toBeVisible();
    await expect(selectedRow.getByText("Seleccionado")).toBeVisible();
    await expect(page.getByText("Página 21 de 46")).toBeVisible();

    const panel = nodePanel(page);
    await expect(panel.getByRole("heading", { level: 2, name: "Inés Rivas Gómez" })).toBeVisible();
    const position = await panel.evaluate((element) => getComputedStyle(element).position);
    expect(position).not.toBe("absolute");
    expect(position).not.toBe("fixed");

    const tableBox = await page.getByRole("table").boundingBox();
    const panelBox = await panel.boundingBox();
    expect(tableBox).not.toBeNull();
    expect(panelBox).not.toBeNull();
    expect(panelBox?.y ?? 0).toBeGreaterThan((tableBox?.y ?? 0) + (tableBox?.height ?? 0));
  });

  test("Ver ficha navega a la ficha de la persona seleccionada", async ({ page }) => {
    await gotoHash(page, "/explorar?vista=directorio&nodo=per_000004");
    const selectedRow = page.getByRole("row", { name: /Inés Rivas Gómez/ });
    await expect(selectedRow).toBeVisible();

    await selectedRow.getByRole("link", { name: "Ver ficha de Inés Rivas Gómez" }).click();
    await expect(page).toHaveURL(/#\/persona\/per_000004$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inés Rivas Gómez");
  });

  test('volver a "Grafo" quita vista y mantiene el nodo y su panel', async ({ page }) => {
    await gotoHash(page, "/explorar?vista=directorio&nodo=per_000004");
    await expect(page.getByRole("table")).toBeVisible();

    await page.getByRole("tab", { name: "Grafo" }).click();
    await expect(page).toHaveURL(/#\/explorar\?nodo=per_000004$/);
    await waitForExplorerCanvas(page);
    await expect(
      nodePanel(page).getByRole("heading", { level: 2, name: "Inés Rivas Gómez" }),
    ).toBeVisible();
    await expect(page.locator("table")).toHaveCount(0);
  });

  test("filtros que dejan vacío el directorio muestran EmptyState y Limpiar filtros lo restaura", async ({
    page,
  }) => {
    await gotoHash(page, "/explorar?vista=directorio");
    await expect(page.getByRole("table")).toBeVisible();

    await page.getByRole("checkbox", { name: "Personas" }).uncheck();
    await page.getByRole("checkbox", { name: "Organizaciones" }).uncheck();

    await expect(
      page.getByRole("heading", { level: 2, name: "Sin resultados con estos filtros" }),
    ).toBeVisible();
    await expect(page.locator("table")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Limpiar filtros" }).last()).toBeVisible();

    await page.getByRole("button", { name: "Limpiar filtros" }).last().click();
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByText("Mostrando 1–25 de 1.150")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Personas" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Organizaciones" })).toBeChecked();
  });
});
