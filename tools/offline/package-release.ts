import { spawnSync } from "node:child_process";
import { mkdir, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CHECKSUMS_NAME,
  DEFAULT_ARTIFACTS_DIR,
  DEFAULT_RELEASE_DIR,
  DEFAULT_WEB_DIST_DIR,
  formatBytes,
  listFiles,
  OFFLINE_HTML_NAME,
  parseArgs,
  RELEASE_MANIFEST_NAME,
  RELEASE_README_NAME,
  REPO_ROOT,
  resolveFromRepo,
  STATIC_ZIP_NAME,
  sha256File,
} from "./lib";

interface ManifestShape {
  buildId?: string;
  methodologyVersion?: string;
  dataset?: {
    slug?: string;
    title?: string;
    synthetic?: boolean;
    jurisdiction?: string;
    asOf?: string;
  };
  counts?: Record<string, number>;
}

interface ReleaseFileEntry {
  path: string;
  bytes: number;
  sha256: string;
}

interface ReleaseInfo {
  tag: string | null;
  ref: string | null;
  commit: string | null;
}

function resolveCommit(): string | null {
  const result = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  if (result.status === 0) {
    const sha = result.stdout.trim();
    if (/^[0-9a-f]{40}$/i.test(sha)) return sha;
  }
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: script CLI de release, fuera de las tareas de Turborepo
  return process.env.GITHUB_SHA?.trim() || null;
}

function buildReadme(manifest: ManifestShape, release: ReleaseInfo): string {
  const datasetTitle = manifest.dataset?.title ?? "Dataset ACO";
  const buildId = manifest.buildId ?? "(desconocido)";
  const methodologyVersion = manifest.methodologyVersion ?? "(desconocida)";
  const asOf = manifest.dataset?.asOf ?? "(desconocida)";
  const synthetic = manifest.dataset?.synthetic === true ? "sí" : "no";
  const tagLine =
    release.tag !== null
      ? `Etiqueta de release: ${release.tag}`
      : "Etiqueta de release: (sin etiqueta)";

  return `${[
    "ACO — Observatorio Anticorrupción · Paquete de publicación",
    "=========================================================",
    "",
    `Dataset: ${datasetTitle}`,
    `buildId: ${buildId}`,
    `Metodología: ${methodologyVersion} · fecha de corte: ${asOf}`,
    `Datos sintéticos: ${synthetic}`,
    tagLine,
    "",
    "Contenido",
    "---------",
    "- observatorio-offline.html  Export completo en un único HTML (aplicación + datos).",
    "- observatorio-static.zip    Sitio estático listo para publicar (index.html en la raíz).",
    "- SHA256SUMS                 Checksums SHA-256 de los archivos distribuidos.",
    "- release-manifest.json      Metadatos del release (dataset, versión y checksums).",
    "- LEEME.txt                  Este archivo.",
    "",
    "Uso offline (sin red)",
    "---------------------",
    "1. Copia observatorio-offline.html a tu equipo y ábrelo con doble clic en un navegador",
    "   moderno (Chrome, Edge, Firefox o Safari).",
    "2. La aplicación funciona con file:// y no realiza peticiones de red: el código, las",
    "   fuentes y todos los datos están incrustados en el HTML.",
    "3. El grafo utiliza WebGL 2; si el navegador no lo soporta, el buscador y las fichas",
    "   siguen funcionando.",
    "",
    "Sitio estático (ZIP)",
    "--------------------",
    "El ZIP contiene el mismo sitio que se publica en GitHub Pages. No abras index.html",
    "directamente con file://: el visor carga los artefactos JSON con fetch y el navegador",
    "bloquea esas lecturas en file://. Sirve la carpeta por HTTP local, por ejemplo:",
    "",
    "  unzip observatorio-static.zip -d observatorio-static",
    "  cd observatorio-static",
    "  python3 -m http.server 8080",
    "  # abre http://localhost:8080/",
    "",
    "Alternativa con Node.js si tienes pnpm:",
    "",
    "  pnpm exec serve observatorio-static -l 8080",
    "",
    "Cualquier servidor estático (Nginx, Apache, Caddy, GitHub Pages, Netlify, Cloudflare",
    "Pages, un bucket S3...) puede servir el contenido descomprimido del ZIP tal cual.",
    'La app usa HashRouter y rutas relativas (base "./"), así que funciona en cualquier',
    "subruta sin reglas de reescritura.",
    "",
    "Verificar checksums",
    "-------------------",
    "Desde esta carpeta:",
    "",
    "  sha256sum -c SHA256SUMS",
    "",
    '(En macOS: shasum -a 256 -c SHA256SUMS). Cada archivo listado debe mostrar "OK".',
    "SHA256SUMS no incluye release-manifest.json ni a sí mismo para evitar recursión.",
    "",
    "Licencias",
    "---------",
    "Código: AGPL-3.0-only · Datos originales: CC BY-SA 4.0.",
    "Las fuentes externas enlazadas conservan sus propios derechos.",
  ].join("\n")}\n`;
}

async function prepareRelease(options: {
  releaseDir: string;
  distDir: string;
  artifactsDir: string;
}): Promise<void> {
  const { releaseDir, distDir, artifactsDir } = options;

  const distIndexPath = path.join(distDir, "index.html");
  const offlineHtmlPath = path.join(releaseDir, OFFLINE_HTML_NAME);
  const artifactsManifestPath = path.join(artifactsDir, "manifest.json");

  for (const [label, filePath] of [
    ["el build web normal (apps/web/dist/index.html)", distIndexPath],
    ["el export offline", offlineHtmlPath],
    ["el manifest de artefactos", artifactsManifestPath],
  ] as const) {
    try {
      await stat(filePath);
    } catch {
      throw new Error(`Falta ${label} en ${filePath}. Ejecuta \`pnpm release:prepare\` completo.`);
    }
  }

  const distIndexHtml = await readFile(distIndexPath, "utf8");
  if (!/http-equiv\s*=\s*["']?Content-Security-Policy/i.test(distIndexHtml)) {
    throw new Error("apps/web/dist/index.html no contiene la meta CSP de producción");
  }
  if (!/src=["']\.\/assets\//.test(distIndexHtml)) {
    throw new Error("apps/web/dist/index.html no referencia assets relativos ./assets/");
  }

  const manifest = JSON.parse(await readFile(artifactsManifestPath, "utf8")) as ManifestShape;
  const asOf = manifest.dataset?.asOf;
  if (asOf === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    throw new Error(`manifest.dataset.asOf inválido o ausente: ${String(asOf)}`);
  }

  // biome-ignore lint/suspicious/noUndeclaredEnvVars: script CLI de release, fuera de las tareas de Turborepo
  const tag = process.env.RELEASE_TAG?.trim() || null;
  const release: ReleaseInfo = {
    tag,
    // biome-ignore lint/suspicious/noUndeclaredEnvVars: script CLI de release, fuera de las tareas de Turborepo
    ref: tag ?? (process.env.GITHUB_REF_NAME?.trim() || null),
    commit: resolveCommit(),
  };

  await mkdir(releaseDir, { recursive: true });

  // 1. LEEME.txt (antes de los checksums para incluirlo en SHA256SUMS).
  const readme = buildReadme(manifest, release);
  await writeFile(path.join(releaseDir, RELEASE_README_NAME), readme, "utf8");

  // 2. ZIP estático determinista: archivos ordenados, sin atributos extra y
  //    timestamps fijos derivados de la fecha de corte del dataset.
  const distFiles = await listFiles(distDir);
  if (!distFiles.includes("index.html")) {
    throw new Error("apps/web/dist no contiene index.html en la raíz");
  }
  const fixedDate = new Date(`${asOf}T00:00:00.000Z`);
  for (const relativePath of distFiles) {
    const absolutePath = path.join(distDir, ...relativePath.split("/"));
    await utimes(absolutePath, fixedDate, fixedDate);
  }
  const zipPath = path.join(releaseDir, STATIC_ZIP_NAME);
  await rm(zipPath, { force: true });
  const zipResult = spawnSync("zip", ["-X", "-q", zipPath, "-@"], {
    cwd: distDir,
    input: `${distFiles.join("\n")}\n`,
    encoding: "utf8",
    env: { ...process.env, TZ: "UTC" },
  });
  if (zipResult.error !== undefined) {
    const code = (zipResult.error as NodeJS.ErrnoException).code;
    const hint =
      code === "ENOENT" ? " Instala la herramienta `zip` (por ejemplo: apt-get install zip)." : "";
    throw new Error(`No se pudo ejecutar \`zip\`.${hint}`, { cause: zipResult.error });
  }
  if (zipResult.status !== 0) {
    throw new Error(
      `\`zip\` falló con código ${zipResult.status ?? "desconocido"}: ${(zipResult.stderr ?? zipResult.stdout ?? "").trim()}`,
    );
  }

  // 3. Checksums de los archivos distribuidos (sin manifest ni SHA256SUMS).
  const distributedNames = [RELEASE_README_NAME, OFFLINE_HTML_NAME, STATIC_ZIP_NAME];
  const files: ReleaseFileEntry[] = [];
  for (const name of distributedNames) {
    const absolutePath = path.join(releaseDir, name);
    const info = await stat(absolutePath);
    files.push({
      path: name,
      bytes: info.size,
      sha256: await sha256File(absolutePath),
    });
  }

  // 4. Manifest determinista del release (sin timestamps de generación).
  const releaseManifest = {
    schemaVersion: 1,
    project: "aco-project",
    tag: release.tag,
    ref: release.ref,
    commit: release.commit,
    dataset: {
      slug: manifest.dataset?.slug ?? null,
      title: manifest.dataset?.title ?? null,
      synthetic: manifest.dataset?.synthetic ?? null,
      jurisdiction: manifest.dataset?.jurisdiction ?? null,
      asOf,
      methodologyVersion: manifest.methodologyVersion ?? null,
      buildId: manifest.buildId ?? null,
      counts: manifest.counts ?? null,
    },
    files,
  };
  const manifestJson = `${JSON.stringify(releaseManifest, null, 2)}\n`;
  const releaseManifestPath = path.join(releaseDir, RELEASE_MANIFEST_NAME);
  await writeFile(releaseManifestPath, manifestJson, "utf8");

  // 5. SHA256SUMS en formato `sha256sum -c`.
  const checksums = `${files.map((file) => `${file.sha256}  ${file.path}`).join("\n")}\n`;
  await writeFile(path.join(releaseDir, CHECKSUMS_NAME), checksums, "utf8");

  const relativeRelease = path.relative(REPO_ROOT, releaseDir) || ".";
  console.log(`Release preparado en ${relativeRelease}/ (${distFiles.length} archivos en el ZIP):`);
  for (const file of files) {
    console.log(`  ${file.path}: ${formatBytes(file.bytes)} · sha256 ${file.sha256}`);
  }
  const manifestBytes = Buffer.byteLength(manifestJson, "utf8");
  console.log(`  ${RELEASE_MANIFEST_NAME}: ${formatBytes(manifestBytes)}`);
  console.log(`  ${CHECKSUMS_NAME}: ${files.length} entradas verificables con \`sha256sum -c\``);
  if (release.tag !== null) console.log(`  Etiqueta: ${release.tag}`);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2), ["release-dir", "dist", "artifacts"]);
  await prepareRelease({
    releaseDir: resolveFromRepo(args.values.get("release-dir") ?? DEFAULT_RELEASE_DIR),
    distDir: resolveFromRepo(args.values.get("dist") ?? DEFAULT_WEB_DIST_DIR),
    artifactsDir: resolveFromRepo(args.values.get("artifacts") ?? DEFAULT_ARTIFACTS_DIR),
  });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
