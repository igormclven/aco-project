import { expect, gotoHash, test } from "./helpers";

test.describe("Fichas de persona", () => {
  test("per_000004 muestra los dos ejes, casos, vínculos, fuentes y navega a una fuente y vuelve", async ({
    page,
  }) => {
    await gotoHash(page, "/persona/per_000004");
    await expect(page.getByRole("heading", { level: 1, name: "Inés Rivas Gómez" })).toBeVisible();
    await expect(page).toHaveTitle("Inés Rivas Gómez · ACO");
    await expect(page.getByText("Ficha de identidad", { exact: true })).toBeVisible();
    await expect(page.getByText("per_000004", { exact: true })).toBeVisible();

    await expect(
      page.getByRole("heading", { level: 2, name: "Conducta propia", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Exposición de entorno", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("95", { exact: true })).toBeVisible();
    await expect(page.getByText("Nivel crítico").first()).toBeVisible();
    await expect(page.getByText("Condena firme").first()).toBeVisible();
    await expect(page.getByText("91", { exact: true })).toBeVisible();
    await expect(page.getByText("Contexto alto").first()).toBeVisible();

    const casesRegion = page.getByRole("region", { name: "Casos documentados" });
    await expect(casesRegion).toBeVisible();
    await expect(casesRegion.getByRole("heading", { level: 3 })).toHaveCount(5);
    await expect(casesRegion.getByText("ACO-XX-2026-0131")).toBeVisible();

    const relationshipsRegion = page.getByRole("region", { name: "Vínculos documentados" });
    await expect(relationshipsRegion).toBeVisible();
    await expect(relationshipsRegion.getByRole("heading", { level: 3 })).toHaveCount(33);

    const sourcesRegion = page.getByRole("region", { name: "Fuentes citadas" });
    await expect(sourcesRegion).toBeVisible();
    await expect(sourcesRegion.getByRole("link")).toHaveCount(70);
    await expect(page.getByText("Nivel A: 43 · Nivel B: 24 · Nivel C: 3")).toBeVisible();

    const sectionNav = page.getByRole("navigation", { name: "Índice de la ficha" });
    await expect(sectionNav).toBeVisible();
    await sectionNav.getByRole("button", { name: "Fuentes" }).click();
    await expect(page.locator("#ficha-fuentes")).toBeInViewport();
    await sectionNav.getByRole("button", { name: "Resumen" }).click();
    await expect(page.locator("#ficha-resumen")).toBeInViewport();
    await expect(page).toHaveURL(/#\/persona\/per_000004$/);

    const firstSource = sourcesRegion.getByRole("link").first();
    const firstSourceHref = await firstSource.getAttribute("href");
    expect(firstSourceHref).toMatch(/^#\/fuente\/src_\d+$/);
    await firstSource.click();

    await expect(page).toHaveURL(/#\/fuente\/src_\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Datos de la fuente" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Revisión editorial" })).toBeVisible();
    await expect(
      page.getByText("URL simulada de demostración (no se abre fuera del sitio)."),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/#\/persona\/per_000004$/);
    await expect(page.getByRole("heading", { level: 1, name: "Inés Rivas Gómez" })).toBeVisible();
  });

  test("per_000940 se etiqueta como contexto sin indicios propios", async ({ page }) => {
    await gotoHash(page, "/persona/per_000940");
    await expect(
      page.getByRole("heading", { level: 1, name: "Catalina Páez Guerra" }),
    ).toBeVisible();

    await expect(page.getByText("Sin indicios propios · solo contexto").first()).toBeVisible();
    await expect(
      page.getByText(
        "La exposición de entorno describe cercanía documentada y no modifica la conducta propia ni es una probabilidad.",
      ),
    ).toBeVisible();
    await expect(page.getByText("Sin indicios propios computables").first()).toBeVisible();
    await expect(page.getByText("0", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("82", { exact: true })).toBeVisible();
    await expect(page.getByText("Contexto alto").first()).toBeVisible();
    await expect(page.getByText("Sin casos documentados para esta persona.")).toBeVisible();
  });

  test("per_000941 muestra el bloque separado de señalamientos no verificados que no puntúan", async ({
    page,
  }) => {
    await gotoHash(page, "/persona/per_000941");
    await expect(
      page.getByRole("heading", { level: 1, name: "Iván Jaramillo Cano" }),
    ).toBeVisible();

    await expect(page.getByText("Señalamientos no verificados").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Señalamientos no verificados" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "No son casos, no puntúan y no crean vínculos en el grafo. Provienen de fuentes de nivel C o no verificadas.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 3,
        name: "Comentario viral no contrastado acerca de Iván Jaramillo Cano",
      }),
    ).toBeVisible();
    await expect(page.getByText("Sin casos documentados para esta persona.")).toBeVisible();
  });

  test("per_000007 indica que la participación exonerada no suma", async ({ page }) => {
    await gotoHash(page, "/persona/per_000007");
    await expect(
      page.getByRole("heading", { level: 1, name: "Nora Parra Carrillo" }),
    ).toBeVisible();

    await expect(page.getByText("Archivo / sobreseimiento").first()).toBeVisible();
    await expect(
      page.getByText("Participación eximente: no suma al índice de conducta propia."),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          "1 participación eximente (absolución, archivo o revocatoria) no suma al índice de conducta propia.",
        )
        .first(),
    ).toBeVisible();
    await expect(
      page.getByText("Autorizaciones fuera de procedimiento en el distrito central").first(),
    ).toBeVisible();
  });
});

test.describe("Fichas de organización, caso y fuente", () => {
  test("org_001 muestra la nota de que no tiene índice propio, casos y vínculos", async ({
    page,
  }) => {
    await gotoHash(page, "/organizacion/org_001");
    await expect(
      page.getByRole("heading", { level: 1, name: "Holding Saltos Ltda." }),
    ).toBeVisible();

    await expect(
      page.getByText(
        "Las organizaciones no tienen índice de conducta propio en esta versión; se muestran los casos y vínculos documentados.",
      ),
    ).toBeVisible();
    const casesRegion = page.getByRole("region", { name: "Casos documentados" });
    await expect(casesRegion).toBeVisible();
    await expect(casesRegion.getByRole("listitem")).not.toHaveCount(0);
    await expect(casesRegion.getByRole("link").first()).toBeVisible();

    const relationshipsRegion = page.getByRole("region", { name: "Vínculos documentados" });
    await expect(relationshipsRegion).toBeVisible();
    await expect(relationshipsRegion.getByRole("heading", { level: 3 })).toHaveCount(22);
  });

  test("el caso ACO-XX-2026-0001 muestra título, estado, participaciones enlazadas y fuentes", async ({
    page,
  }) => {
    await gotoHash(page, "/caso/ACO-XX-2026-0001");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Pago de contraprestaciones por adjudicaciones en la región norte",
    );
    await expect(page.getByText("Condena firme").first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Participaciones" })).toBeVisible();

    await expect(page.getByRole("link", { name: "Ramón Zamora Díaz" })).toHaveAttribute(
      "href",
      "#/persona/per_000001",
    );
    await expect(page.getByRole("link", { name: "Joaquín Andrade Gordillo" })).toHaveAttribute(
      "href",
      "#/persona/per_000002",
    );
    await expect(page.getByRole("link", { name: "Nora Sosa Carrasco" })).toHaveAttribute(
      "href",
      "#/persona/per_000003",
    );

    const sourcesRegion = page.getByRole("region", { name: "Fuentes citadas" });
    await expect(sourcesRegion).toBeVisible();
    await expect(sourcesRegion.getByRole("link")).toHaveCount(8);
    await expect(
      page.getByRole("heading", { level: 2, name: "Cómo aporta este caso" }),
    ).toBeVisible();
  });

  test("la ficha de una fuente sintética muestra URL simulada no clicable y metadatos", async ({
    page,
  }) => {
    await gotoHash(page, "/fuente/src_000002");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Reporte regional — src_000002",
    );
    await expect(page.getByText("Datos de la fuente")).toBeVisible();
    await expect(page.getByText("Diario Vespertino Ficticio")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Revisión editorial" })).toBeVisible();
    await expect(
      page.getByText("URL simulada de demostración (no se abre fuera del sitio)."),
    ).toBeVisible();
    await expect(page.locator("code").filter({ hasText: "example.invalid" })).toBeVisible();
    await expect(page.locator('a[href*="example.invalid"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Abrir fuente original" })).toHaveCount(0);
  });
});

test.describe("Contenido editorial", () => {
  test("metodología muestra h1, versión 1.0.0, tablas clave y el índice desplaza a la sección", async ({
    page,
  }) => {
    await gotoHash(page, "/metodologia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    await expect(page.getByText("Versión 1.0.0").first()).toBeVisible();
    await expect(page.getByText(/Metodología de scoring ACO v1\.0\.0/)).toBeVisible();

    const statusTable = page.getByRole("table", {
      name: "Pesos por estado legal de la participación",
    });
    await expect(statusTable.getByRole("row", { name: /Condena firme/ })).toContainText("1,00");

    const relationTable = page.getByRole("table", {
      name: "Peso por tipo de relación persona–persona",
    });
    await expect(relationTable.getByRole("row", { name: /Cónyuge/ })).toContainText("0,80");

    await expect(
      page.getByRole("table", { name: "Bandas y rangos de conducta propia" }),
    ).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Índice de la metodología" })).toBeVisible();
    await page.getByRole("button", { name: "Límites", exact: true }).click();
    await expect(page.locator("#limites")).toBeInViewport();
  });

  test("datos muestra conteos del manifest, buildId y versión de metodología", async ({ page }) => {
    await gotoHash(page, "/datos");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Dataset, metodología y releases offline",
    );
    await expect(page.getByRole("heading", { name: "Estado del dataset" })).toBeVisible();
    await expect(page.getByText("Conteos del dataset")).toBeVisible();

    await expect(page.getByText("Versión del esquema: 1", { exact: true })).toBeVisible();
    await expect(page.getByText("schemaVersion: 1", { exact: true })).toBeVisible();
    await expect(page.getByText("Metodología: v1.0.0", { exact: true })).toBeVisible();

    const buildIdCode = page.locator("code[title^='buildId completo:']");
    await expect(buildIdCode).toBeVisible();
    await expect(buildIdCode).toContainText("1395466a98f7");
    await expect(buildIdCode).toContainText(
      "1395466a98f7201e2940835963d33b07ca4fa9b831d66c650a20ded0dbd0c1f5",
    );

    const counts = page
      .locator("dl")
      .filter({ has: page.getByText("Señalamientos", { exact: true }) });
    await expect(counts).toContainText("1.000");
    await expect(counts).toContainText("150");
    await expect(counts).toContainText("250");
    await expect(counts).toContainText("5.000");
    await expect(counts).toContainText("750");
    await expect(counts).toContainText("80");
  });

  test("una persona inexistente muestra error recuperable con Reintentar sin romper la app", async ({
    page,
  }) => {
    await gotoHash(page, "/persona/per_999999");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("No se pudo cargar la ficha");
    await expect(
      page.getByText("No se pudo cargar la ficha", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ir al explorador" })).toBeVisible();

    await page.getByRole("button", { name: "Reintentar" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("No se pudo cargar la ficha");
    await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
    await page.getByRole("link", { name: "Volver al inicio" }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");
  });
});
