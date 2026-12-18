import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Raíz del monorepo (dos niveles por encima de `tools/offline`). */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const DEFAULT_ARTIFACTS_DIR = path.join(REPO_ROOT, "apps/web/public/artifacts");
export const DEFAULT_OFFLINE_DIST_DIR = path.join(REPO_ROOT, "apps/web/dist-offline");
export const DEFAULT_WEB_DIST_DIR = path.join(REPO_ROOT, "apps/web/dist");
export const DEFAULT_FAVICON_PATH = path.join(REPO_ROOT, "apps/web/public/favicon.svg");
export const DEFAULT_RELEASE_DIR = path.join(REPO_ROOT, "release");

export const OFFLINE_HTML_NAME = "observatorio-offline.html";
export const STATIC_ZIP_NAME = "observatorio-static.zip";
export const RELEASE_MANIFEST_NAME = "release-manifest.json";
export const CHECKSUMS_NAME = "SHA256SUMS";
export const RELEASE_README_NAME = "LEEME.txt";

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export function resolveFromRepo(value: string): string {
  return path.isAbsolute(value) ? value : path.resolve(REPO_ROOT, value);
}

export async function pathExists(target: string): Promise<boolean> {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

export interface ListFilesOptions {
  filter?: (relativePath: string) => boolean;
}

/**
 * Lista archivos de un directorio de forma recursiva, con rutas relativas POSIX
 * y orden lexicográfico estable (independiente del orden del sistema de archivos).
 */
export async function listFiles(root: string, options: ListFilesOptions = {}): Promise<string[]> {
  const result: string[] = [];

  async function walk(directory: string, prefix: string): Promise<void> {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const relative = prefix.length > 0 ? `${prefix}/${entry.name}` : entry.name;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await walk(absolute, relative);
      } else if (entry.isFile()) {
        if (options.filter === undefined || options.filter(relative)) result.push(relative);
      }
    }
  }

  await walk(root, "");
  return result;
}

export async function sha256File(filePath: string): Promise<string> {
  const data = await readFile(filePath);
  return createHash("sha256").update(data).digest("hex");
}

export interface ParsedArgs {
  values: Map<string, string>;
  flags: Set<string>;
}

export function parseArgs(
  argv: readonly string[],
  valueOptions: readonly string[],
  flagOptions: readonly string[] = [],
): ParsedArgs {
  const values = new Map<string, string>();
  const flags = new Set<string>();

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === undefined || argument === "--") continue;
    if (!argument.startsWith("--")) {
      throw new Error(`Argumento no reconocido: ${argument}`);
    }

    const equalsIndex = argument.indexOf("=");
    const name = equalsIndex === -1 ? argument.slice(2) : argument.slice(2, equalsIndex);

    if (flagOptions.includes(name)) {
      if (equalsIndex !== -1) throw new Error(`La opción --${name} no admite valor`);
      flags.add(name);
      continue;
    }
    if (!valueOptions.includes(name)) {
      throw new Error(`Opción desconocida: --${name}`);
    }

    let value: string | undefined;
    if (equalsIndex === -1) {
      index += 1;
      value = argv[index];
    } else {
      value = argument.slice(equalsIndex + 1);
    }
    if (value === undefined || value.length === 0) {
      throw new Error(`Falta el valor de --${name}`);
    }
    values.set(name, value);
  }

  return { values, flags };
}

export interface TagBlock {
  /** Posición inicial del tag de apertura. */
  start: number;
  /** Posición final (exclusiva) del tag de cierre. */
  end: number;
  openTag: string;
  content: string;
}

/**
 * Escanea bloques `<tag ...>...</tag>` de nivel marcado, saltando su contenido
 * para no confundir apariciones literales dentro de scripts o estilos.
 */
export function scanTagBlocks(html: string, tagName: string): TagBlock[] {
  const blocks: TagBlock[] = [];
  const openPattern = new RegExp(`<${tagName}\\b[^>]*>`, "gi");
  const closePattern = new RegExp(`</${tagName}\\s*>`, "gi");

  let match: RegExpExecArray | null = openPattern.exec(html);
  while (match !== null) {
    const start = match.index;
    const openTag = match[0];
    const contentStart = start + openTag.length;
    closePattern.lastIndex = contentStart;
    const closeMatch = closePattern.exec(html);
    if (closeMatch === null) {
      throw new Error(`Falta </${tagName}> para el bloque abierto en la posición ${start}`);
    }
    const end = closeMatch.index + closeMatch[0].length;
    blocks.push({
      start,
      end,
      openTag,
      content: html.slice(contentStart, closeMatch.index),
    });
    openPattern.lastIndex = end;
    match = openPattern.exec(html);
  }

  return blocks;
}

/** Devuelve el HTML sin los bloques de un tag (por ejemplo, `script` o `style`). */
export function stripTagBlocks(html: string, tagName: string): string {
  const blocks = scanTagBlocks(html, tagName);
  let result = "";
  let cursor = 0;
  for (const block of blocks) {
    result += html.slice(cursor, block.start);
    cursor = block.end;
  }
  result += html.slice(cursor);
  return result;
}

/** Comprueba que un HTML offline sea autocontenido y no tenga recursos externos ni CSP. */
export function validateOfflineHtml(html: string): void {
  const scripts = scanTagBlocks(html, "script");
  if (scripts.length !== 2) {
    throw new Error(`Se esperaban 2 scripts inline (datos + app) y hay ${scripts.length}`);
  }
  const dataScript = scripts[0];
  const appScript = scripts[1];
  if (dataScript === undefined || appScript === undefined) {
    throw new Error("No se encontraron los scripts de datos y aplicación");
  }
  if (!(dataScript.start < appScript.start)) {
    throw new Error("El script de datos debe ir antes del script de la aplicación");
  }
  if (/\bsrc\s*=/i.test(dataScript.openTag) || /\bsrc\s*=/i.test(appScript.openTag)) {
    throw new Error("El HTML offline contiene un <script src> externo");
  }
  if (/\btype\s*=\s*["']module["']/i.test(dataScript.openTag)) {
    throw new Error("El script de datos no debe ser type=module");
  }
  if (!dataScript.content.includes("__ACO_EMBEDDED_ARTIFACTS__")) {
    throw new Error("El script de datos no define __ACO_EMBEDDED_ARTIFACTS__");
  }
  if (!/\btype\s*=\s*["']module["']/i.test(appScript.openTag)) {
    throw new Error("El script principal de la app debe ser type=module");
  }

  const styles = scanTagBlocks(html, "style");
  if (styles.length === 0) {
    throw new Error("El HTML offline no contiene estilos inline");
  }
  for (const style of styles) {
    if (/@import\b/i.test(style.content)) {
      throw new Error("El CSS inline conserva un @import externo");
    }
    const urlPattern = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/gi;
    for (const match of style.content.matchAll(urlPattern)) {
      const value = (match[1] ?? match[2] ?? match[3] ?? "").trim();
      if (!value.startsWith("data:") && !value.startsWith("#")) {
        throw new Error(`El CSS referencia un recurso no embebido: url(${value.slice(0, 120)})`);
      }
    }
  }

  const markup = stripTagBlocks(stripTagBlocks(html, "script"), "style");
  if (/http-equiv\s*=\s*["']?Content-Security-Policy/i.test(markup)) {
    throw new Error("El HTML offline no debe incluir una meta Content-Security-Policy");
  }
  if (/<(?:script|style)\b/i.test(markup)) {
    throw new Error("Quedan etiquetas <script> o <style> fuera de los bloques esperados");
  }
  if (!/<div id="root">\s*<\/div>/i.test(markup)) {
    throw new Error('No se encontró el contenedor <div id="root"></div>');
  }

  const linkPattern = /<link\b[^>]*>/gi;
  for (const match of markup.matchAll(linkPattern)) {
    const tag = match[0];
    const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const value = href?.[1] ?? href?.[2] ?? "";
    if (value.length === 0 || !value.startsWith("data:")) {
      throw new Error(`El HTML offline conserva un <link> sin embeber: ${tag}`);
    }
    if (/\brel\s*=\s*["']?stylesheet/i.test(tag)) {
      throw new Error("El HTML offline conserva un stylesheet externo");
    }
  }

  const srcPattern = /\b(?:src|srcset|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  for (const match of markup.matchAll(srcPattern)) {
    const value = match[1] ?? match[2] ?? "";
    if (!value.startsWith("data:")) {
      throw new Error(`El HTML offline referencia un recurso externo: ${value.slice(0, 120)}`);
    }
  }

  const hrefPattern = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  for (const match of markup.matchAll(hrefPattern)) {
    const value = match[1] ?? match[2] ?? "";
    if (!value.startsWith("data:") && !value.startsWith("#")) {
      throw new Error(`El HTML offline referencia un recurso no embebido: ${value.slice(0, 120)}`);
    }
  }
}
