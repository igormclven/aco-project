import type { SearchEntry, SearchEntryKind } from "@aco/schema";
import Fuse from "fuse.js";

export interface SearchOptions {
  /** Número máximo de resultados (por defecto 20). */
  limit?: number;
  /** Si se indica, solo se devuelven entradas de estos tipos. */
  kinds?: readonly SearchEntryKind[];
}

export interface SearchEngine {
  search(query: string, options?: SearchOptions): SearchEntry[];
}

interface IndexedEntry {
  entry: SearchEntry;
  index: number;
  normalizedId: string;
  normalizedTitle: string;
  normalizedSearchText: string;
}

const DEFAULT_SEARCH_LIMIT = 20;

/**
 * Minúsculas, sin diacríticos, con espacios colapsados y recortados.
 * Debe coincidir con la normalización con la que se genera `searchText`.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/\s+/gu, " ")
    .trim();
}

function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Crea un motor de búsqueda con índice Fuse memoizado. No muta `entries`.
 * Prioriza coincidencias exactas de `id`/`title` normalizado y prefijos de
 * `title`; después ordena los resultados difusos de Fuse de forma determinista.
 */
export function createSearchEngine(entries: readonly SearchEntry[]): SearchEngine {
  const indexed: IndexedEntry[] = entries.map((entry, index) => ({
    entry,
    index,
    normalizedId: normalizeSearchText(entry.id),
    normalizedTitle: normalizeSearchText(entry.title),
    normalizedSearchText: normalizeSearchText(entry.searchText),
  }));

  const fuse =
    indexed.length === 0
      ? null
      : new Fuse(indexed, {
          keys: [
            { name: "normalizedTitle", weight: 0.7 },
            { name: "normalizedSearchText", weight: 0.3 },
          ],
          includeScore: true,
          threshold: 0.35,
          ignoreLocation: true,
          minMatchCharLength: 2,
          shouldSort: true,
        });

  return {
    search(query: string, options: SearchOptions = {}): SearchEntry[] {
      const normalizedQuery = normalizeSearchText(query);
      if (normalizedQuery.length === 0 || fuse === null) return [];

      const limit = options.limit ?? DEFAULT_SEARCH_LIMIT;
      if (limit <= 0) return [];

      const allowedKinds = options.kinds === undefined ? null : new Set(options.kinds);
      if (allowedKinds !== null && allowedKinds.size === 0) return [];

      const exact: IndexedEntry[] = [];
      const prefixes: IndexedEntry[] = [];

      for (const item of indexed) {
        if (item.normalizedId === normalizedQuery || item.normalizedTitle === normalizedQuery) {
          exact.push(item);
        } else if (item.normalizedTitle.startsWith(normalizedQuery)) {
          prefixes.push(item);
        }
      }

      const ordered: IndexedEntry[] = [];
      const seen = new Set<number>();
      for (const item of exact) {
        if (seen.has(item.index)) continue;
        seen.add(item.index);
        ordered.push(item);
      }
      for (const item of prefixes) {
        if (seen.has(item.index)) continue;
        seen.add(item.index);
        ordered.push(item);
      }

      const fuzzyResults = fuse
        .search(normalizedQuery, { limit: indexed.length })
        .filter((result) => !seen.has(result.item.index))
        .sort((a, b) => {
          const scoreDiff =
            (a.score ?? Number.POSITIVE_INFINITY) - (b.score ?? Number.POSITIVE_INFINITY);
          if (scoreDiff !== 0) return scoreDiff;
          if (a.item.index !== b.item.index) return a.item.index - b.item.index;
          return compareStrings(a.item.entry.id, b.item.entry.id);
        });

      for (const result of fuzzyResults) {
        if (seen.has(result.item.index)) continue;
        seen.add(result.item.index);
        ordered.push(result.item);
      }

      return ordered
        .filter((item) => allowedKinds === null || allowedKinds.has(item.entry.kind))
        .slice(0, limit)
        .map((item) => item.entry);
    },
  };
}
