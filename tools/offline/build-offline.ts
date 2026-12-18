import { spawnSync } from "node:child_process";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DEFAULT_ARTIFACTS_DIR,
  DEFAULT_FAVICON_PATH,
  DEFAULT_OFFLINE_DIST_DIR,
  DEFAULT_RELEASE_DIR,
  formatBytes,
  listFiles,
  OFFLINE_HTML_NAME,
  parseArgs,
  REPO_ROOT,
  resolveFromRepo,
  scanTagBlocks,
  validateOfflineHtml,
} from "./lib";

const REQUIRED_ARTIFACTS = [
  "manifest.json",
  "graph.json",
  "profiles.json",
  "search-index.json",
  "sources.json",
] as const;

interface ManifestShape {
  buildId?: string;
  dataset?: { asOf?: string; synthetic?: boolean };
  counts?: Record<string, number>;
}

function escapeJsonForInlineScript(json: string): string {
  return json
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function runViteOfflineBuild(): void {
  const result = spawnSync(
    "pnpm",
    ["--filter", "@aco/web", "exec", "vite", "build", "--mode", "offline"],
    {
      cwd: REPO_ROOT,
      stdio: "inherit",
      env: process.env,
      shell: process.platform === "win32",
    },
  );
  if (result.error !== undefined) {
    throw new Error("No se pudo ejecutar el build offline de Vite", { cause: result.error });
  }
  if (result.status !== 0) {
    throw new Error(`El build offline de Vite falló con código ${result.status ?? "desconocido"}`);
  }
}

async function buildOfflineHtml(options: {
  artifactsDir: string;
  outputPath: string;
  faviconPath: string;
  skipBuild: boolean;
}): Promise<void> {
  const { artifactsDir, outputPath, faviconPath, skipBuild } = options;

  const manifestPath = path.join(artifactsDir, "manifest.json");
  try {
    await stat(manifestPath);
  } catch {
    throw new Error(
      `No se encontraron artefactos en ${artifactsDir}. Ejecuta primero \`pnpm data:build\`.`,
    );
  }

  if (!skipBuild) {
    runViteOfflineBuild();
  }

  const distDir = DEFAULT_OFFLINE_DIST_DIR;
  const builtFiles = await listFiles(distDir);
  if (!builtFiles.includes("index.html")) {
    throw new Error(`El build offline de Vite no generó ${path.join(distDir, "index.html")}`);
  }
  const extraFiles = builtFiles.filter((file) => file !== "index.html");
  if (extraFiles.length > 0) {
    throw new Error(
      `El build offline dejó archivos sin inlinear (${extraFiles.slice(0, 5).join(", ")}): revisa vite-plugin-singlefile`,
    );
  }

  let html = await readFile(path.join(distDir, "index.html"), "utf8");

  // 1. Recolectar, parsear y minificar todos los artefactos JSON.
  const artifactFiles = await listFiles(artifactsDir, {
    filter: (relativePath) => relativePath.endsWith(".json"),
  });
  for (const required of REQUIRED_ARTIFACTS) {
    if (!artifactFiles.includes(required)) {
      throw new Error(`Falta el artefacto obligatorio "${required}" en ${artifactsDir}`);
    }
  }

  const embedded: Record<string, unknown> = {};
  let rawBytes = 0;
  for (const relativePath of artifactFiles) {
    const raw = await readFile(path.join(artifactsDir, relativePath), "utf8");
    rawBytes += Buffer.byteLength(raw, "utf8");
    try {
      embedded[relativePath] = JSON.parse(raw);
    } catch (error) {
      throw new Error(`JSON inválido en el artefacto "${relativePath}"`, { cause: error });
    }
  }

  const manifest = embedded["manifest.json"] as ManifestShape;
  const serialized = JSON.stringify(embedded);
  const embeddedBytes = Buffer.byteLength(serialized, "utf8");
  const safeJson = escapeJsonForInlineScript(serialized);
  if (safeJson.includes("</script")) {
    throw new Error("La serialización de artefactos conserva una secuencia </script> sin escapar");
  }

  // 2. Favicon como data URL (el modo offline no copia public/).
  const faviconSvg = await readFile(faviconPath, "utf8");
  const faviconDataUri = `data:image/svg+xml;base64,${Buffer.from(faviconSvg, "utf8").toString("base64")}`;
  const iconPattern = /<link\b[^>]*\brel=["']icon["'][^>]*>/i;
  const iconMatch = iconPattern.exec(html);
  if (iconMatch === null) {
    throw new Error('No se encontró el <link rel="icon"> en el HTML generado por Vite');
  }
  const originalIconTag = iconMatch[0];
  const updatedIconTag = originalIconTag.replace(
    /\bhref\s*=\s*(?:"[^"]*"|'[^']*')/i,
    `href="${faviconDataUri}"`,
  );
  if (updatedIconTag === originalIconTag) {
    throw new Error("No se pudo incrustar el favicon en el HTML offline");
  }
  html = html.replace(iconPattern, updatedIconTag);

  // 3. El export offline no debe llevar CSP (bloquearía los scripts inline).
  if (/http-equiv\s*=\s*["']?Content-Security-Policy/i.test(html)) {
    throw new Error("El HTML offline contiene una meta CSP; revisa apps/web/vite.config.ts");
  }

  // 4. Insertar el mapa de artefactos antes del script principal de la app.
  const scriptsBefore = scanTagBlocks(html, "script");
  const mainScript = scriptsBefore[0];
  if (scriptsBefore.length !== 1 || mainScript === undefined) {
    throw new Error(
      `El HTML offline de Vite debe tener un único <script> principal y tiene ${scriptsBefore.length}`,
    );
  }
  if (/\bsrc\s*=/i.test(mainScript.openTag)) {
    throw new Error("El build offline dejó un <script src> externo sin inlinear");
  }

  const dataScript = `<script>globalThis.__ACO_EMBEDDED_ARTIFACTS__ = ${safeJson};</script>`;
  const injection =
    "<!-- Dataset offline embebido por tools/offline/build-offline.ts; no editar a mano. -->\n" +
    `    ${dataScript}\n    `;
  html = html.slice(0, mainScript.start) + injection + html.slice(mainScript.start);

  // 5. Validar que no queden referencias externas ni locales sin embeber.
  validateOfflineHtml(html);

  // 6. Escritura atómica.
  await mkdir(path.dirname(outputPath), { recursive: true });
  const temporaryPath = `${outputPath}.tmp-${process.pid}`;
  await writeFile(temporaryPath, html, "utf8");
  await rename(temporaryPath, outputPath);

  const outputBytes = Buffer.byteLength(html, "utf8");
  const relativeOutput = path.relative(REPO_ROOT, outputPath);
  const buildId = manifest.buildId ?? "desconocido";
  console.log(
    `Offline: ${artifactFiles.length} artefactos JSON (${formatBytes(rawBytes)} → ${formatBytes(embeddedBytes)} minificados)`,
  );
  console.log(
    `Offline: buildId ${buildId}, asOf ${manifest.dataset?.asOf ?? "?"}, sintético ${manifest.dataset?.synthetic === true ? "sí" : "no"}`,
  );
  console.log(`Offline: ${relativeOutput} (${formatBytes(outputBytes)}, ${outputBytes} bytes)`);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2), ["artifacts", "out", "favicon"], ["skip-build"]);
  const artifactsDir = resolveFromRepo(args.values.get("artifacts") ?? DEFAULT_ARTIFACTS_DIR);
  const outputPath = resolveFromRepo(
    args.values.get("out") ?? path.join(DEFAULT_RELEASE_DIR, OFFLINE_HTML_NAME),
  );
  const faviconPath = resolveFromRepo(args.values.get("favicon") ?? DEFAULT_FAVICON_PATH);
  await buildOfflineHtml({
    artifactsDir,
    outputPath,
    faviconPath,
    skipBuild: args.flags.has("skip-build"),
  });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
