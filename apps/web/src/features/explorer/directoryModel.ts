import type { ExposureBand, GraphNode, GraphNodeKind, OwnBand, PersonProfile } from "@aco/schema";
import type { ProfilesIndex } from "./model";

/** Tamaño de página del directorio (25 filas evita renderizar 1.150 de golpe). */
export const DIRECTORY_PAGE_SIZE = 25;

export const DIRECTORY_SORT_KEYS = ["name", "own", "degree", "jurisdiction"] as const;

export type DirectorySortKey = (typeof DIRECTORY_SORT_KEYS)[number];

export type DirectorySortDirection = "asc" | "desc";

export interface DirectorySort {
  key: DirectorySortKey;
  direction: DirectorySortDirection;
}

export interface DirectoryOwnAxis {
  score: number;
  band: OwnBand;
}

export interface DirectoryExposureAxis {
  score: number;
  band: ExposureBand;
}

/** Fila normalizada del directorio: nodo + ejes disponibles (solo personas con perfil). */
export interface DirectoryRow {
  id: string;
  node: GraphNode;
  kind: GraphNodeKind;
  label: string;
  jurisdiction: string;
  degree: number;
  /** `null` en organizaciones y en personas sin perfil en el bootstrap. */
  own: DirectoryOwnAxis | null;
  /** `null` en organizaciones y en personas sin perfil en el bootstrap. */
  exposure: DirectoryExposureAxis | null;
}

export interface DirectoryPage<T> {
  items: T[];
  /** Página efectiva ya normalizada dentro de `[1, pageCount]`. */
  page: number;
  pageCount: number;
  /** Posición 1-based del primer elemento mostrado; 0 si no hay elementos. */
  startIndex: number;
  /** Posición 1-based del último elemento mostrado; 0 si no hay elementos. */
  endIndex: number;
  total: number;
}

/** Orden inicial del directorio: nombre A–Z, nunca un ranking por índice. */
export function createDefaultDirectorySort(): DirectorySort {
  return { key: "name", direction: "asc" };
}

function normalizePageSize(pageSize: number): number {
  if (!Number.isFinite(pageSize) || pageSize < 1) return 1;
  return Math.floor(pageSize);
}

function compareIds(a: GraphNode, b: GraphNode): number {
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

function compareLabels(a: GraphNode, b: GraphNode): number {
  return a.label.localeCompare(b.label, "es", { sensitivity: "base", numeric: true });
}

/** Desempate determinista por nombre y, si coincide, por id. */
function compareNames(a: GraphNode, b: GraphNode): number {
  const byName = compareLabels(a, b);
  return byName !== 0 ? byName : compareIds(a, b);
}

function getOwnScore(node: GraphNode, profilesById: ProfilesIndex): number | null {
  if (node.kind !== "person") return null;
  const profile = profilesById[node.id];
  return profile === undefined ? null : profile.ownConduct.score;
}

/**
 * Devuelve una nueva lista ordenada de nodos sin mutar la entrada.
 *
 * - `name`: `localeCompare("es", { sensitivity: "base", numeric: true })`; empates por id.
 * - `own`: score de conducta propia solo para personas con perfil. Las organizaciones
 *   (y personas sin perfil) quedan siempre al final en ambas direcciones, ordenadas
 *   entre sí por nombre/id ascendente; empates de score por nombre/id.
 * - `degree`: grado numérico; empates por nombre/id.
 * - `jurisdiction`: jurisdicción alfabética; empates por nombre/id.
 */
export function sortDirectoryNodes(
  nodes: readonly GraphNode[],
  profilesById: ProfilesIndex,
  sort: DirectorySort,
): GraphNode[] {
  const compare = (a: GraphNode, b: GraphNode): number => {
    switch (sort.key) {
      case "name": {
        const byName = compareLabels(a, b);
        if (byName !== 0) return sort.direction === "asc" ? byName : -byName;
        return compareIds(a, b);
      }
      case "own": {
        const scoreA = getOwnScore(a, profilesById);
        const scoreB = getOwnScore(b, profilesById);
        if (scoreA === null && scoreB === null) return compareNames(a, b);
        if (scoreA === null) return 1;
        if (scoreB === null) return -1;
        if (scoreA !== scoreB) {
          return sort.direction === "asc" ? scoreA - scoreB : scoreB - scoreA;
        }
        return compareNames(a, b);
      }
      case "degree": {
        if (a.degree !== b.degree) {
          return sort.direction === "asc" ? a.degree - b.degree : b.degree - a.degree;
        }
        return compareNames(a, b);
      }
      case "jurisdiction": {
        const byJurisdiction = a.jurisdiction.localeCompare(b.jurisdiction, "es", {
          sensitivity: "base",
          numeric: true,
        });
        if (byJurisdiction !== 0) {
          return sort.direction === "asc" ? byJurisdiction : -byJurisdiction;
        }
        return compareNames(a, b);
      }
      default:
        return compareNames(a, b);
    }
  };

  return [...nodes].sort(compare);
}

/**
 * Calcula el siguiente estado de ordenación al pulsar una cabecera:
 * la misma columna alterna asc/desc; una columna nueva usa nombre/jurisdicción
 * ascendente y conducta/vínculos descendente.
 */
export function getNextDirectorySort(current: DirectorySort, key: DirectorySortKey): DirectorySort {
  if (current.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  }
  return { key, direction: key === "own" || key === "degree" ? "desc" : "asc" };
}

/** Construye la fila de directorio; las organizaciones nunca reciben ejes de perfil. */
export function buildDirectoryRow(node: GraphNode, profile?: PersonProfile): DirectoryRow {
  const personProfile = node.kind === "person" ? profile : undefined;
  return {
    id: node.id,
    node,
    kind: node.kind,
    label: node.label,
    jurisdiction: node.jurisdiction,
    degree: node.degree,
    own:
      personProfile === undefined
        ? null
        : { score: personProfile.ownConduct.score, band: personProfile.ownConduct.band },
    exposure:
      personProfile === undefined
        ? null
        : {
            score: personProfile.networkExposure.score,
            band: personProfile.networkExposure.band,
          },
  };
}

/** Número de páginas; un directorio vacío conserva una página lógica (1). */
export function getDirectoryPageCount(total: number, pageSize: number): number {
  const size = normalizePageSize(pageSize);
  if (total <= 0) return 1;
  return Math.max(1, Math.ceil(total / size));
}

/** Normaliza una página fuera de rango a la última página válida (o 1 si está vacío). */
export function normalizeDirectoryPage(page: number, total: number, pageSize: number): number {
  const pageCount = getDirectoryPageCount(total, pageSize);
  if (Number.isNaN(page)) return 1;
  if (page === Number.POSITIVE_INFINITY) return pageCount;
  if (page <= 1) return 1;
  return Math.min(Math.trunc(page), pageCount);
}

/** Recorta las filas de la página solicitada y devuelve índices 1-based para la UI. */
export function paginateDirectoryRows<T>(
  rows: readonly T[],
  page: number,
  pageSize: number,
): DirectoryPage<T> {
  const size = normalizePageSize(pageSize);
  const total = rows.length;
  const pageCount = getDirectoryPageCount(total, size);
  const normalizedPage = normalizeDirectoryPage(page, total, size);
  if (total === 0) {
    return { items: [], page: 1, pageCount, startIndex: 0, endIndex: 0, total: 0 };
  }
  const start = (normalizedPage - 1) * size;
  const items = rows.slice(start, start + size);
  return {
    items,
    page: normalizedPage,
    pageCount,
    startIndex: start + 1,
    endIndex: start + items.length,
    total,
  };
}

/** Página 1-based que contiene el nodo, o `null` si no está en las filas. */
export function getPageForNode(
  rows: readonly Pick<DirectoryRow, "id">[],
  nodeId: string,
  pageSize: number,
): number | null {
  const size = normalizePageSize(pageSize);
  const index = rows.findIndex((row) => row.id === nodeId);
  if (index < 0) return null;
  return Math.floor(index / size) + 1;
}
