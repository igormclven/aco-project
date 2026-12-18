import { type ChildProcess, spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  type Browser,
  type BrowserContext,
  type ConsoleMessage,
  chromium,
  type Page,
  type Request,
  type Response,
} from "@playwright/test";
import { DEFAULT_WEB_DIST_DIR, formatBytes, parseArgs, REPO_ROOT, resolveFromRepo } from "./lib";

interface CspViolation {
  violatedDirective?: string;
  effectiveDirective?: string;
  blockedURI?: string;
  sourceFile?: string;
  lineNumber?: number;
  columnNumber?: number;
}

interface Diagnostics {
  consoleErrors: string[];
  pageErrors: string[];
  requestFailures: string[];
  externalRequests: string[];
  httpErrors: string[];
  responses: string[];
}

function check(condition: boolean, label: string, detail?: string): void {
  if (!condition) {
    throw new Error(detail === undefined ? label : `${label}: ${detail}`);
  }
  console.log(`  ✓ ${label}`);
}

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => {
        if (port === 0) reject(new Error("No se pudo reservar un puerto libre"));
        else resolve(port);
      });
    });
  });
}

async function startPreviewServer(port: number): Promise<ChildProcess> {
  const child = spawn(
    "pnpm",
    [
      "--filter",
      "@aco/web",
      "exec",
      "vite",
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
      // Permite convivir con un `vite preview` local ya abierto en otro puerto
      // (el lock de Vite 8 es por proyecto, no por puerto).
      "--bypass-lock",
    ],
    {
      cwd: REPO_ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
      shell: process.platform === "win32",
      // Grupo de procesos propio para poder terminar también al hijo de pnpm
      // (vite preview) y no dejar handles abiertos que cuelguen el script en CI.
      detached: process.platform !== "win32",
    },
  );
  let logs = "";
  child.stdout?.on("data", (chunk: Buffer) => {
    logs += chunk.toString();
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    logs += chunk.toString();
  });

  const url = `http://127.0.0.1:${port}/`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(
        `vite preview terminó antes de estar listo (código ${child.exitCode}):\n${logs}`,
      );
    }
    try {
      const response = await fetch(url);
      if (response.ok) return child;
    } catch {
      // El servidor aún no acepta conexiones.
    }
    await delay(150);
  }
  signalPreviewProcess(child, "SIGTERM");
  throw new Error(`vite preview no respondió en ${url} a tiempo:\n${logs}`);
}

function signalPreviewProcess(child: ChildProcess, signal: NodeJS.Signals): void {
  if (process.platform !== "win32" && child.pid !== undefined) {
    try {
      process.kill(-child.pid, signal);
      return;
    } catch {
      // El grupo ya terminó; se intenta con el proceso directo.
    }
  }
  try {
    child.kill(signal);
  } catch {
    // El proceso ya terminó.
  }
}

async function stopPreviewServer(child: ChildProcess | null): Promise<void> {
  if (child === null) return;
  if (child.exitCode === null) {
    signalPreviewProcess(child, "SIGTERM");
    for (let attempt = 0; attempt < 30 && child.exitCode === null; attempt += 1) {
      await delay(100);
    }
    if (child.exitCode === null) signalPreviewProcess(child, "SIGKILL");
  }
  // Libera los pipes aunque quede algún nieto vivo y no bloquee el event loop.
  child.stdout?.destroy();
  child.stderr?.destroy();
  child.unref();
}

function attachDiagnostics(
  context: BrowserContext,
  baseUrl: string,
  diagnostics: Diagnostics,
): void {
  context.on("request", (request: Request) => {
    const url = request.url();
    if (!url.startsWith(baseUrl) && !url.startsWith("data:") && !url.startsWith("blob:")) {
      diagnostics.externalRequests.push(url);
    }
  });
  context.on("requestfailed", (request: Request) => {
    const failure = request.failure();
    diagnostics.requestFailures.push(`${request.url()} (${failure?.errorText ?? "desconocido"})`);
  });
  context.on("response", (response: Response) => {
    diagnostics.responses.push(response.url());
    if (response.status() >= 400) {
      diagnostics.httpErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  context.on("page", (page: Page) => {
    page.on("console", (message: ConsoleMessage) => {
      const type = message.type();
      const text = message.text();
      if (type === "error" || /content security policy/i.test(text) || /refused to/i.test(text)) {
        diagnostics.consoleErrors.push(`[${type}] ${text}`);
      }
    });
    page.on("pageerror", (error: Error) => {
      diagnostics.pageErrors.push(error.message);
    });
  });
}

async function readViolations(page: Page): Promise<CspViolation[]> {
  return page.evaluate(() => {
    const target = window as unknown as { __cspViolations?: CspViolation[] };
    return target.__cspViolations ?? [];
  });
}

function assertRouteClean(
  routeLabel: string,
  diagnostics: Diagnostics,
  violations: CspViolation[],
): void {
  check(
    violations.length === 0,
    `${routeLabel}: sin violaciones CSP (securitypolicyviolation)`,
    violations
      .map((item) => `${item.violatedDirective ?? "?"} ${item.blockedURI ?? "?"}`)
      .join(" | "),
  );
  check(
    diagnostics.consoleErrors.length === 0,
    `${routeLabel}: sin errores de consola`,
    diagnostics.consoleErrors.slice(0, 5).join(" | "),
  );
  check(
    diagnostics.pageErrors.length === 0,
    `${routeLabel}: sin errores de página`,
    diagnostics.pageErrors.slice(0, 5).join(" | "),
  );
  check(
    diagnostics.requestFailures.length === 0,
    `${routeLabel}: sin peticiones fallidas`,
    diagnostics.requestFailures.slice(0, 5).join("; "),
  );
  check(
    diagnostics.externalRequests.length === 0,
    `${routeLabel}: sin peticiones externas`,
    diagnostics.externalRequests.slice(0, 5).join(", "),
  );
  check(
    diagnostics.httpErrors.length === 0,
    `${routeLabel}: sin respuestas HTTP de error`,
    diagnostics.httpErrors.slice(0, 5).join("; "),
  );
}

async function checkFonts(page: Page, routeLabel: string): Promise<void> {
  const fontsInfo = await page.evaluate(async () => {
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
    `${routeLabel}: fuentes autoalojadas cargadas`,
    JSON.stringify(fontsInfo),
  );
}

async function openRoute(context: BrowserContext, url: string): Promise<Page> {
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "load" });
  return page;
}

async function verifyCsp(distDir: string): Promise<void> {
  const distHtmlPath = path.join(distDir, "index.html");
  let distHtml: string;
  try {
    distHtml = await readFile(distHtmlPath, "utf8");
  } catch {
    throw new Error(`No existe ${distHtmlPath}. Ejecuta \`pnpm build\` primero.`);
  }

  const cspMatch = /<meta\s+http-equiv=["']Content-Security-Policy["']\s+content="([^"]+)"/i.exec(
    distHtml,
  );
  if (cspMatch === null) {
    throw new Error("apps/web/dist/index.html no contiene la meta CSP de producción");
  }
  const policy = cspMatch[1] ?? "";
  for (const directive of [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ]) {
    check(policy.includes(directive), `CSP contiene "${directive}"`);
  }
  check(
    /src="\.\/assets\/[^"]+\.js"/.test(distHtml) && /href="\.\/assets\/[^"]+\.css"/.test(distHtml),
    "dist/index.html referencia JS/CSS con rutas relativas ./assets/",
  );
  check(
    !/(?:src|href)=["']https?:\/\//i.test(distHtml),
    "dist/index.html no tiene URLs externas en src/href",
  );

  const port = await findFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let preview: ChildProcess | null = null;
  let browser: Browser | null = null;

  try {
    preview = await startPreviewServer(port);
    browser = await chromium.launch({
      headless: true,
      args: ["--enable-unsafe-swiftshader"],
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
    });
    await context.addInitScript(() => {
      const target = window as unknown as { __cspViolations: CspViolation[] };
      target.__cspViolations = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        target.__cspViolations.push({
          violatedDirective: event.violatedDirective,
          effectiveDirective: event.effectiveDirective,
          blockedURI: event.blockedURI,
          sourceFile: event.sourceFile,
          lineNumber: event.lineNumber,
          columnNumber: event.columnNumber,
        });
      });
    });

    const diagnostics: Diagnostics = {
      consoleErrors: [],
      pageErrors: [],
      requestFailures: [],
      externalRequests: [],
      httpErrors: [],
      responses: [],
    };
    attachDiagnostics(context, baseUrl, diagnostics);

    // 1. Inicio
    console.log("1. Inicio");
    const home = await openRoute(context, `${baseUrl}/`);
    await home.getByTestId("demo-banner").waitFor({ state: "visible", timeout: 15000 });
    await home.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" });
    const metaPolicy = await home.evaluate(
      () =>
        document
          .querySelector('meta[http-equiv="Content-Security-Policy"]')
          ?.getAttribute("content") ?? null,
    );
    check(metaPolicy === policy, "La meta CSP está activa en el DOM");
    await checkFonts(home, "Inicio");
    assertRouteClean("Inicio", diagnostics, await readViolations(home));
    await home.close();

    // 2. Explorador con grafo WebGL (chunk perezoso + fetch de artefactos)
    console.log("2. Explorador (grafo WebGL)");
    const explorer = await openRoute(context, `${baseUrl}/#/explorar?nodo=per_000004`);
    const panel = explorer.locator('aside[aria-label="Detalle del nodo"]');
    await panel.waitFor({ state: "visible", timeout: 15000 });
    await panel
      .getByRole("heading", { name: "Inés Rivas Gómez" })
      .waitFor({ state: "visible", timeout: 10000 });
    const region = explorer.locator('section[aria-label="Grafo interactivo de vínculos"]');
    await region.waitFor({ state: "visible", timeout: 15000 });
    await explorer.waitForFunction(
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
    const graphInfo = await explorer.evaluate(() => {
      const section = document.querySelector('section[aria-label="Grafo interactivo de vínculos"]');
      const text = section?.textContent ?? "";
      const canvas = section?.querySelector("canvas") ?? null;
      if (canvas === null) return { width: 0, height: 0, hasWebGL: false, failure: text };
      const rect = canvas.getBoundingClientRect();
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      return {
        width: rect.width,
        height: rect.height,
        hasWebGL: gl !== null,
        failure:
          text.includes("El grafo interactivo no está disponible") ||
          text.includes("No se pudo iniciar el grafo interactivo")
            ? text
            : null,
      };
    });
    check(graphInfo.failure === null, "Explorador: grafo sin mensaje de fallo");
    check(
      graphInfo.hasWebGL && graphInfo.width > 100 && graphInfo.height > 100,
      "Explorador: canvas WebGL renderizado bajo CSP",
      `CSS ${graphInfo.width}x${graphInfo.height}`,
    );
    check(
      diagnostics.responses.some((url) => url.endsWith("/artifacts/manifest.json")) &&
        diagnostics.responses.some((url) => url.endsWith("/artifacts/graph.json")),
      "Explorador: fetch de artefactos permitido por connect-src 'self'",
    );
    check(
      diagnostics.responses.some((url) => /\/assets\/GraphCanvas-[^/]+\.js$/.test(url)),
      "Explorador: chunk perezoso GraphCanvas cargado con script-src 'self'",
    );
    await checkFonts(explorer, "Explorador");
    assertRouteClean("Explorador", diagnostics, await readViolations(explorer));
    await explorer.close();

    // 3. Ficha de persona
    console.log("3. Ficha de persona");
    const person = await openRoute(context, `${baseUrl}/#/persona/per_000004`);
    await person
      .getByRole("heading", { level: 1, name: "Inés Rivas Gómez" })
      .waitFor({ state: "visible", timeout: 15000 });
    await person.waitForFunction(
      () => {
        const text = document.body.textContent ?? "";
        return text.includes("Fuentes citadas") && !text.includes("Cargando fuentes…");
      },
      undefined,
      { timeout: 15000 },
    );
    const personText = (await person.locator("main").textContent()) ?? "";
    check(
      personText.includes("Conducta propia") && personText.includes("Exposición de entorno"),
      "Ficha: ejes y fuentes cargados",
    );
    check(
      diagnostics.responses.some((url) =>
        url.endsWith("/artifacts/details/persons/per_000004.json"),
      ) && diagnostics.responses.some((url) => url.endsWith("/artifacts/sources.json")),
      "Ficha: artefactos de detalle y fuentes cargados por fetch",
    );
    await checkFonts(person, "Ficha");
    assertRouteClean("Ficha", diagnostics, await readViolations(person));
    await person.close();

    // 4. Metodología
    console.log("4. Metodología");
    const methodology = await openRoute(context, `${baseUrl}/#/metodologia`);
    await methodology
      .getByRole("heading", { level: 1, name: "Cómo leer la evidencia" })
      .waitFor({ state: "visible", timeout: 15000 });
    const methodologyText = (await methodology.locator("main").textContent()) ?? "";
    check(
      methodologyText.includes("Dos ejes, nunca una probabilidad"),
      "Metodología: contenido cargado",
    );
    await checkFonts(methodology, "Metodología");
    assertRouteClean("Metodología", diagnostics, await readViolations(methodology));
    await methodology.close();

    console.log("");
    console.log("CSP de producción verificada correctamente.");
    console.log(
      `  Build: ${path.relative(REPO_ROOT, distHtmlPath)} (${formatBytes(Buffer.byteLength(distHtml, "utf8"))})`,
    );
    console.log(`  Política: ${policy}`);
    console.log(
      `  Rutas: Inicio, Explorador, Ficha, Metodología · 0 violaciones CSP · 0 errores de consola`,
    );
  } finally {
    if (browser !== null) await browser.close();
    await stopPreviewServer(preview);
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2), ["dist"]);
  const distDir = resolveFromRepo(args.values.get("dist") ?? DEFAULT_WEB_DIST_DIR);
  await verifyCsp(distDir);
}

function flushStream(stream: NodeJS.WriteStream): Promise<void> {
  return new Promise((resolve) => {
    try {
      stream.write("", () => resolve());
    } catch {
      resolve();
    }
  });
}

async function run(): Promise<void> {
  try {
    await main();
    process.exitCode = 0;
  } catch (error: unknown) {
    console.error("");
    console.error(
      `Fallo de la verificación CSP: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
  // En CI, un handle residual de un proceso hijo no debe dejar el step colgado
  // después de haber verificado (o fallado) la CSP. Se vacían los logs y se sale.
  await Promise.all([flushStream(process.stdout), flushStream(process.stderr)]);
  process.exit(process.exitCode ?? 0);
}

void run();
