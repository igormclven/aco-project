import { mkdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  type Browser,
  type BrowserContext,
  type ConsoleMessage,
  chromium,
  type Page,
  type Request,
} from "@playwright/test";
import {
  DEFAULT_RELEASE_DIR,
  OFFLINE_HTML_NAME,
  parseArgs,
  pathExists,
  resolveFromRepo,
} from "./lib";

const ALLOWED_PROTOCOLS = new Set(["file:", "data:", "blob:", "about:"]);
const DEFAULT_SCREENSHOT_PATH = "/tmp/opencode/observatorio-offline-smoke.png";

interface Diagnostics {
  requests: string[];
  requestFailures: string[];
  consoleErrors: string[];
  pageErrors: string[];
}

interface GraphInspection {
  hasRegion: boolean;
  hasCanvas: boolean;
  width: number;
  height: number;
  pixelWidth: number;
  pixelHeight: number;
  hasWebGL: boolean;
  contextLost: boolean;
  failureText: string | null;
  text: string;
}

function check(condition: boolean, label: string, detail?: string): void {
  if (!condition) {
    throw new Error(detail === undefined ? label : `${label}: ${detail}`);
  }
  console.log(`  ✓ ${label}`);
}

function protocolOf(url: string): string {
  try {
    return new URL(url).protocol;
  } catch {
    return "invalid:";
  }
}

function attachPageDiagnostics(page: Page, diagnostics: Diagnostics): void {
  page.on("console", (message: ConsoleMessage) => {
    const type = message.type();
    const text = message.text();
    if (type === "error" || /content security policy/i.test(text)) {
      diagnostics.consoleErrors.push(`[${type}] ${text}`);
    }
  });
  page.on("pageerror", (error: Error) => {
    diagnostics.pageErrors.push(error.message);
  });
}

function attachContextDiagnostics(context: BrowserContext, diagnostics: Diagnostics): void {
  context.on("request", (request: Request) => {
    diagnostics.requests.push(request.url());
  });
  context.on("requestfailed", (request: Request) => {
    const failure = request.failure();
    diagnostics.requestFailures.push(`${request.url()} (${failure?.errorText ?? "desconocido"})`);
  });
}

async function openPage(context: BrowserContext, diagnostics: Diagnostics): Promise<Page> {
  const page = await context.newPage();
  attachPageDiagnostics(page, diagnostics);
  return page;
}

function assertNoErrors(diagnostics: Diagnostics): void {
  const httpRequests = diagnostics.requests.filter((url) => /^https?:/i.test(url));
  check(
    httpRequests.length === 0,
    "Sin peticiones http(s)",
    httpRequests.length === 0 ? undefined : httpRequests.slice(0, 5).join(", "),
  );
  const unexpectedProtocols = diagnostics.requests.filter(
    (url) => !ALLOWED_PROTOCOLS.has(protocolOf(url)),
  );
  check(
    unexpectedProtocols.length === 0,
    "Solo peticiones locales (file:/data:/blob:)",
    unexpectedProtocols.length === 0 ? undefined : unexpectedProtocols.slice(0, 5).join(", "),
  );
  check(
    diagnostics.requestFailures.length === 0,
    "Sin peticiones fallidas",
    diagnostics.requestFailures.length === 0
      ? undefined
      : diagnostics.requestFailures.slice(0, 5).join("; "),
  );
  check(
    diagnostics.consoleErrors.length === 0,
    "Sin errores de consola",
    diagnostics.consoleErrors.length === 0
      ? undefined
      : diagnostics.consoleErrors.slice(0, 5).join(" | "),
  );
  check(
    diagnostics.pageErrors.length === 0,
    "Sin errores de página",
    diagnostics.pageErrors.length === 0
      ? undefined
      : diagnostics.pageErrors.slice(0, 5).join(" | "),
  );
}

async function waitForMainHeading(page: Page, name: string, timeout = 15000): Promise<void> {
  await page.getByRole("heading", { level: 1, name }).waitFor({ state: "visible", timeout });
}

async function setHash(page: Page, hash: string): Promise<void> {
  await page.evaluate((targetHash) => {
    window.location.hash = targetHash;
  }, hash);
}

async function inspectGraph(page: Page): Promise<GraphInspection> {
  return page.evaluate(() => {
    const region = document.querySelector('section[aria-label="Grafo interactivo de vínculos"]');
    if (region === null) {
      return {
        hasRegion: false,
        hasCanvas: false,
        width: 0,
        height: 0,
        pixelWidth: 0,
        pixelHeight: 0,
        hasWebGL: false,
        contextLost: false,
        failureText: null,
        text: "",
      };
    }
    const text = region.textContent ?? "";
    const canvas = region.querySelector("canvas");
    const failureMarkers = [
      "El grafo interactivo no está disponible en este navegador",
      "No se pudo iniciar el grafo interactivo",
    ];
    const failureText = failureMarkers.find((marker) => text.includes(marker)) ?? null;
    if (canvas === null) {
      return {
        hasRegion: true,
        hasCanvas: false,
        width: 0,
        height: 0,
        pixelWidth: 0,
        pixelHeight: 0,
        hasWebGL: false,
        contextLost: false,
        failureText,
        text,
      };
    }
    const rect = canvas.getBoundingClientRect();
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    return {
      hasRegion: true,
      hasCanvas: true,
      width: rect.width,
      height: rect.height,
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
      hasWebGL: gl !== null,
      contextLost:
        gl !== null && typeof gl.isContextLost === "function" ? gl.isContextLost() : false,
      failureText,
      text,
    };
  });
}

async function runSmoke(filePath: string, screenshotPath: string): Promise<void> {
  if (!(await pathExists(filePath))) {
    throw new Error(
      `No existe ${filePath}. Ejecuta \`pnpm release:prepare\` o \`pnpm build:offline\` primero.`,
    );
  }

  const fileUrl = pathToFileURL(filePath).href;
  const diagnostics: Diagnostics = {
    requests: [],
    requestFailures: [],
    consoleErrors: [],
    pageErrors: [],
  };

  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({
      headless: true,
      args: ["--enable-unsafe-swiftshader"],
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
    });
    attachContextDiagnostics(context, diagnostics);

    // 1. Inicio (carga inicial en file://, sin red).
    console.log("1. Inicio");
    const homePage = await openPage(context, diagnostics);
    await homePage.goto(fileUrl, { waitUntil: "load" });
    const banner = homePage.getByTestId("demo-banner");
    await banner.waitFor({ state: "visible", timeout: 15000 });
    const bannerText = (await banner.innerText()).replace(/\s+/g, " ").trim();
    check(bannerText.includes("Datos sintéticos"), "Banner sintético visible");
    check(
      bannerText.includes("Esta demo no contiene información sobre personas reales"),
      "Mensaje del banner sintético",
    );
    const homeTitle = await homePage.title();
    check(
      homeTitle.includes("ACO — Observatorio Anticorrupción"),
      "Título de la página",
      homeTitle,
    );
    const homeHeading = await homePage.getByRole("heading", { level: 1 }).first().innerText();
    check(
      homeHeading.includes("Corrupción, evidencia") && homeHeading.includes("y conexiones."),
      "Titular de inicio",
      homeHeading,
    );
    const fontsInfo = await homePage.evaluate(async () => {
      await document.fonts.ready;
      const loadedFamilies = new Set<string>();
      for (const face of document.fonts) {
        if (face.status === "loaded") loadedFamilies.add(face.family);
      }
      return {
        status: document.fonts.status,
        families: [...loadedFamilies],
      };
    });
    check(
      fontsInfo.status === "loaded" &&
        fontsInfo.families.includes("Inter Variable") &&
        fontsInfo.families.includes("Newsreader Variable"),
      "Fuentes autoalojadas cargadas",
      JSON.stringify(fontsInfo),
    );
    await homePage.close();

    // A partir de aquí, red simulada cerrada: todo debe seguir funcionando desde file://.
    await context.setOffline(true);

    // 2. Explorador con deep link, grafo WebGL y panel de nodo.
    console.log("2. Explorador + grafo WebGL + panel");
    const explorerPage = await openPage(context, diagnostics);
    await explorerPage.goto(`${fileUrl}#/explorar?nodo=per_000004`, { waitUntil: "load" });
    const panel = explorerPage.locator('aside[aria-label="Detalle del nodo"]');
    await panel.waitFor({ state: "visible", timeout: 15000 });
    await panel
      .getByRole("heading", { name: "Inés Rivas Gómez" })
      .waitFor({ state: "visible", timeout: 10000 });
    const panelText = (await panel.textContent()) ?? "";
    check(panelText.includes("Conducta propia"), "Panel muestra eje Conducta propia");
    check(panelText.includes("Exposición de entorno"), "Panel muestra eje Exposición de entorno");

    const region = explorerPage.locator('section[aria-label="Grafo interactivo de vínculos"]');
    await region.waitFor({ state: "visible", timeout: 15000 });
    await explorerPage.waitForFunction(
      () => {
        const section = document.querySelector(
          'section[aria-label="Grafo interactivo de vínculos"]',
        );
        if (section === null) return false;
        const text = section.textContent ?? "";
        if (
          text.includes("El grafo interactivo no está disponible") ||
          text.includes("No se pudo iniciar el grafo interactivo")
        ) {
          return true;
        }
        return section.querySelector("canvas") !== null && !text.includes("Iniciando el grafo…");
      },
      undefined,
      { timeout: 20000 },
    );
    const graph = await inspectGraph(explorerPage);
    check(graph.failureText === null, "Grafo sin mensaje de fallo", graph.failureText ?? undefined);
    check(
      graph.hasCanvas && graph.width > 100 && graph.height > 100 && graph.pixelWidth > 0,
      "Canvas del grafo renderizado con tamaño > 0",
      `CSS ${graph.width}x${graph.height}, buffer ${graph.pixelWidth}x${graph.pixelHeight}`,
    );
    check(graph.hasWebGL && !graph.contextLost, "Contexto WebGL activo (sin pérdida)");

    try {
      await mkdir(path.dirname(screenshotPath), { recursive: true });
      await region.scrollIntoViewIfNeeded();
      await explorerPage.screenshot({ path: screenshotPath });
    } catch (error) {
      console.warn(
        `  ! No se pudo guardar la captura en ${screenshotPath}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // 3. Búsqueda e interacción básica.
    console.log("3. Búsqueda e interacción");
    const searchInput = explorerPage.getByPlaceholder("Buscar persona, organización o caso…");
    await searchInput.waitFor({ state: "visible", timeout: 10000 });
    await searchInput.fill("Daniel Rivas");
    const results = explorerPage.locator('ul[aria-label="Resultados de búsqueda"]');
    await results.waitFor({ state: "visible", timeout: 5000 });
    const danielResult = results.getByRole("button", { name: /Daniel Rivas Esparza/ });
    await danielResult.waitFor({ state: "visible", timeout: 5000 });
    check(true, "Búsqueda devuelve resultados");
    await danielResult.click();
    await panel
      .getByRole("heading", { name: "Daniel Rivas Esparza" })
      .waitFor({ state: "visible", timeout: 5000 });
    check(
      explorerPage.url().includes("nodo=per_000069"),
      "Seleccionar resultado actualiza el panel y el deep link",
      explorerPage.url(),
    );

    // 4. Fichas y secciones adicionales mediante rutas hash.
    console.log("4. Fichas y secciones (organización, caso, fuente, metodología, datos)");
    await setHash(explorerPage, "#/organizacion/org_001");
    await waitForMainHeading(explorerPage, "Holding Saltos Ltda.");
    check(true, "Ficha de organización carga");

    await setHash(explorerPage, "#/caso/ACO-XX-2026-0001");
    await waitForMainHeading(
      explorerPage,
      "Pago de contraprestaciones por adjudicaciones en la región norte",
    );
    check(true, "Ficha de caso carga");

    await setHash(explorerPage, "#/fuente/src_000001");
    await waitForMainHeading(explorerPage, "Sentencia interlocutoria — src_000001");
    check(true, "Ficha de fuente carga");

    await setHash(explorerPage, "#/metodologia");
    await waitForMainHeading(explorerPage, "Cómo leer la evidencia");
    const methodologyText = (await explorerPage.locator("main").textContent()) ?? "";
    check(
      methodologyText.includes("Dos ejes, nunca una probabilidad"),
      "Metodología carga con sus secciones",
    );

    await setHash(explorerPage, "#/datos");
    await waitForMainHeading(explorerPage, "Dataset, metodología y releases offline");
    const dataText = (await explorerPage.locator("main").textContent()) ?? "";
    check(
      dataText.includes("Dataset sintético de demostración") &&
        dataText.includes("Personas") &&
        dataText.includes("1.000"),
      "Página de datos muestra el manifest embebido",
    );
    await explorerPage.close();

    // 5. Ficha de persona como deep link en carga en frío.
    console.log("5. Ficha de persona (deep link en frío)");
    const personPage = await openPage(context, diagnostics);
    await personPage.goto(`${fileUrl}#/persona/per_000004`, { waitUntil: "load" });
    await waitForMainHeading(personPage, "Inés Rivas Gómez");
    await personPage.waitForFunction(
      () => {
        const text = document.body.textContent ?? "";
        return text.includes("Fuentes citadas") && !text.includes("Cargando fuentes…");
      },
      undefined,
      { timeout: 15000 },
    );
    const personText = (await personPage.locator("main").textContent()) ?? "";
    check(
      personText.includes("Conducta propia") && personText.includes("Exposición de entorno"),
      "Ficha de persona muestra ambos ejes",
    );
    check(
      personText.includes("Fuentes citadas") &&
        !personText.includes("No se pudo cargar la ficha") &&
        !personText.includes("No se pudieron cargar los metadatos de las fuentes"),
      "Fuentes citadas cargadas desde el mapa embebido",
    );
    await personPage.close();

    // 6. Comprobación final de red cerrada y errores.
    console.log("6. Diagnóstico de red y consola");
    await context.close();

    const protocolCounts = new Map<string, number>();
    for (const url of diagnostics.requests) {
      const protocol = protocolOf(url);
      protocolCounts.set(protocol, (protocolCounts.get(protocol) ?? 0) + 1);
    }
    const summary = [...protocolCounts.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([protocol, count]) => `${protocol} ${count}`)
      .join(", ");
    check(true, "Red cerrada y navegación completada", `peticiones: ${summary || "ninguna"}`);
    assertNoErrors(diagnostics);

    console.log("");
    console.log("Export offline verificado correctamente.");
    console.log(`  Archivo: ${filePath}`);
    console.log(
      `  Peticiones observadas: ${diagnostics.requests.length} (${summary || "ninguna"})`,
    );
    console.log(`  Peticiones http(s): 0 · errores de consola: 0 · errores de página: 0`);
    console.log(`  Captura: ${screenshotPath}`);
  } finally {
    if (browser !== null) {
      await browser.close();
    }
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2), ["file", "screenshot"]);
  const filePath = resolveFromRepo(
    args.values.get("file") ?? path.join(DEFAULT_RELEASE_DIR, OFFLINE_HTML_NAME),
  );
  const screenshotPath = resolveFromRepo(args.values.get("screenshot") ?? DEFAULT_SCREENSHOT_PATH);
  await runSmoke(filePath, screenshotPath);
}

main().catch((error: unknown) => {
  console.error("");
  console.error(
    `Fallo del smoke test offline: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
