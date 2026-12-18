import { test as base, expect, type Page } from "@playwright/test";

export const APP_PORT = "4183";
export const APP_HOSTS = new Set(["127.0.0.1", "localhost"]);

/**
 * Devuelve true si la URL es un recurso permitido de la app estática:
 * mismo origen en el puerto de preview, datos embebidos (`data:`) o blobs.
 */
export function isAllowedRequestUrl(rawUrl: string): boolean {
  if (rawUrl.startsWith("data:") || rawUrl.startsWith("blob:")) return true;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return APP_HOSTS.has(url.hostname) && url.port === APP_PORT;
  } catch {
    return false;
  }
}

function isReactWarning(text: string): boolean {
  return /Warning:|unique "key"|validateDOMNesting|cannot appear as a descendant|Each child in a list|Received `true` for a non-boolean|React does not recognize/i.test(
    text,
  );
}

/**
 * Registra errores de página (`pageerror`), errores de consola (`console.error`) y
 * avisos graves de React (`console.warn`) en el array devuelto. Debe llamarse
 * antes de navegar para no perder eventos tempranos.
 */
export function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    errors.push(`pageerror: ${error.message}`);
  });
  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error") {
      errors.push(`console.error: ${text}`);
    } else if (message.type() === "warning" && isReactWarning(text)) {
      errors.push(`console.warn: ${text}`);
    }
  });
  return errors;
}

/**
 * Registra cualquier petición HTTP(S) fuera del origen permitido (incluidas
 * fuentes remotas, CDNs o balizas de analítica). El array devuelto se rellena
 * durante la navegación.
 */
export function assertNoExternalRequests(page: Page): string[] {
  const violations: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (!isAllowedRequestUrl(url)) {
      violations.push(`${request.method()} ${url}`);
    }
  });
  return violations;
}

export interface AutoAuditFixtures {
  pageErrors: string[];
  externalRequests: string[];
}

/**
 * `test` extendido: en cada test falla automáticamente si hubo errores de
 * consola/página o peticiones externas inesperadas. Los arrays están
 * disponibles en los tests para inspecciones puntuales.
 */
export const test = base.extend<AutoAuditFixtures>({
  pageErrors: [
    async ({ page }, use) => {
      const errors = collectPageErrors(page);
      await use(errors);
      expect(errors, `Se detectaron errores de consola o de página:\n${errors.join("\n")}`).toEqual(
        [],
      );
    },
    { auto: true },
  ],
  externalRequests: [
    async ({ page }, use) => {
      const violations = assertNoExternalRequests(page);
      await use(violations);
      expect(
        violations,
        `Se detectaron peticiones externas inesperadas:\n${violations.join("\n")}`,
      ).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Espera a que las fuentes autohospedadas estén listas antes de medir layout. */
export async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(async () => {
    if ("fonts" in document) {
      await document.fonts.ready;
    }
  });
}

/** Navega a una ruta lógica del HashRouter, p. ej. `/explorar?nodo=per_000004`. */
export async function gotoHash(page: Page, route: string): Promise<void> {
  const clean = route.startsWith("#") ? route.slice(1) : route;
  const normalized = clean.startsWith("/") ? clean : `/${clean}`;
  await page.goto(`/#${normalized}`);
}

/** Comprueba que la página no tiene scroll horizontal a nivel de documento. */
export async function expectNoPageHorizontalOverflow(page: Page): Promise<void> {
  await waitForFonts(page);
  await expect
    .poll(async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(1);
}

/** Espera a que el explorador muestre el canvas WebGL con dimensiones reales. */
export async function waitForExplorerCanvas(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Cargando el explorador…")).toHaveCount(0);
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();
  await expect(page.getByText("Iniciando el grafo…")).toHaveCount(0);
  await expect
    .poll(async () => {
      const box = await canvas.boundingBox();
      return box !== null && box.width > 0 && box.height > 0;
    })
    .toBe(true);
}

/** Lee el contador accesible de nodos y aristas visibles del explorador. */
export function explorerCounter(page: Page) {
  return page.getByRole("status", { name: "Nodos y aristas visibles" });
}

export function nodePanel(page: Page) {
  return page.getByRole("complementary", { name: "Detalle del nodo" });
}

export function searchBox(page: Page) {
  return page.getByRole("searchbox", { name: "Buscar persona, organización o caso" });
}

export function explorerSidebar(page: Page) {
  return page
    .getByRole("complementary", { name: "Búsqueda y filtros" })
    .or(page.locator("aside").filter({ has: page.getByRole("searchbox") }));
}
