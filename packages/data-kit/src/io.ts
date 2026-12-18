import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

/** Serialización JSON estable usada en dataset canónico y artefactos. */
export function serializeJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** Comparación lexicográfica determinista e independiente de locale. */
export function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function sortCanonical(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortCanonical(item));
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort(compareStrings)) {
      const item = record[key];
      if (item !== undefined) {
        sorted[key] = sortCanonical(item);
      }
    }
    return sorted;
  }
  return value;
}

/** JSON canónico con claves de objeto ordenadas recursivamente (sin espacios). */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortCanonical(value));
}

export function sha256Hex(input: string | Uint8Array): string {
  return createHash("sha256").update(input).digest("hex");
}

export async function writeJsonFile(filePath: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, serializeJson(value), "utf8");
}

export interface PendingJsonFile {
  relativePath: string;
  value: unknown;
}

/**
 * Escribe un conjunto de archivos JSON relativos a `outDir` en lotes acotados
 * para no saturar descriptores con miles de fichas.
 */
export async function writeJsonFiles(
  outDir: string,
  files: readonly PendingJsonFile[],
  batchSize = 64,
): Promise<number> {
  await fs.mkdir(outDir, { recursive: true });
  let written = 0;
  for (let start = 0; start < files.length; start += batchSize) {
    const batch = files.slice(start, start + batchSize);
    await Promise.all(
      batch.map(async ({ relativePath, value }) => {
        const target = path.join(outDir, relativePath);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, serializeJson(value), "utf8");
        written += 1;
      }),
    );
  }
  return written;
}

/** Borra y recrea un directorio de salida para no dejar artefactos obsoletos. */
export async function cleanDirectory(dir: string): Promise<void> {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
}

export async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}
