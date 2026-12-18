import {
  ARTIFACT_FILES,
  type ArtifactManifest,
  type CaseDetail,
  type EmbeddedArtifacts,
  type GraphArtifact,
  ID_PATTERNS,
  type OrganizationDetail,
  type PersonDetail,
  type ProfilesArtifact,
  type SearchEntry,
  type SourcesArtifact,
} from "@aco/schema";
import { getEmbeddedArtifacts } from "./embedded";

/** Datos que necesita el visor al arrancar (manifest, grafo, perfiles e índice de búsqueda). */
export interface BootstrapData {
  manifest: ArtifactManifest;
  graph: GraphArtifact;
  profiles: ProfilesArtifact;
  searchIndex: SearchEntry[];
}

/**
 * Contrato de acceso a los artefactos estáticos de ACO.
 * La app web nunca importa el dataset canónico ni ejecuta scoring en runtime.
 */
export interface DatasetRepository {
  loadBootstrap(): Promise<BootstrapData>;
  loadSources(): Promise<SourcesArtifact>;
  loadPersonDetail(id: string): Promise<PersonDetail>;
  loadOrganizationDetail(id: string): Promise<OrganizationDetail>;
  loadCaseDetail(id: string): Promise<CaseDetail>;
}

export interface ArtifactDatasetRepositoryOptions {
  /**
   * Base desde la que se resuelven `artifacts/<ruta>`. Si es relativa se resuelve
   * contra `document.baseURI`; por defecto se usa directamente `document.baseURI`.
   */
  baseUrl?: string | URL;
  /**
   * Mapa de artefactos embebidos. Si se omite (`undefined`), se lee el global
   * `globalThis.__ACO_EMBEDDED_ARTIFACTS__` en cada carga. `null` desactiva el modo embebido.
   */
  embedded?: EmbeddedArtifacts | null;
  /** Implementación de `fetch` inyectable para tests. Por defecto `globalThis.fetch`. */
  fetcher?: typeof fetch;
}

type JsonFetcher = (input: string | URL, init?: RequestInit) => Promise<Response>;

/**
 * Repositorio por defecto: modo embebido si hay mapa global/inyectado o `fetch`
 * estático bajo `artifacts/` en caso contrario. Cachea promesas por recurso y
 * elimina la caché de una carga fallida para permitir reintentos.
 */
export class ArtifactDatasetRepository implements DatasetRepository {
  private readonly baseUrlOption: string | URL | undefined;
  private readonly embeddedOption: EmbeddedArtifacts | null | undefined;
  private readonly fetcher: JsonFetcher | undefined;

  private bootstrapPromise: Promise<BootstrapData> | null = null;
  private sourcesPromise: Promise<SourcesArtifact> | null = null;
  private readonly detailPromises = new Map<string, Promise<unknown>>();

  constructor(options: ArtifactDatasetRepositoryOptions = {}) {
    this.baseUrlOption = options.baseUrl;
    this.embeddedOption = options.embedded;
    this.fetcher = options.fetcher;
  }

  loadBootstrap(): Promise<BootstrapData> {
    if (this.bootstrapPromise !== null) return this.bootstrapPromise;

    const promise = Promise.all([
      this.loadJson<ArtifactManifest>(ARTIFACT_FILES.manifest),
      this.loadJson<GraphArtifact>(ARTIFACT_FILES.graph),
      this.loadJson<ProfilesArtifact>(ARTIFACT_FILES.profiles),
      this.loadJson<SearchEntry[]>(ARTIFACT_FILES.searchIndex),
    ]).then(([manifest, graph, profiles, searchIndex]) => ({
      manifest,
      graph,
      profiles,
      searchIndex,
    }));

    this.bootstrapPromise = promise;
    void promise.catch(() => {
      if (this.bootstrapPromise === promise) this.bootstrapPromise = null;
    });
    return promise;
  }

  loadSources(): Promise<SourcesArtifact> {
    if (this.sourcesPromise !== null) return this.sourcesPromise;

    const promise = this.loadJson<SourcesArtifact>(ARTIFACT_FILES.sources);
    this.sourcesPromise = promise;
    void promise.catch(() => {
      if (this.sourcesPromise === promise) this.sourcesPromise = null;
    });
    return promise;
  }

  loadPersonDetail(id: string): Promise<PersonDetail> {
    if (!ID_PATTERNS.person.test(id)) {
      return Promise.reject(new Error(`ID de persona inválido: "${id}"`));
    }
    return this.loadDetail<PersonDetail>(ARTIFACT_FILES.personDetail(id));
  }

  loadOrganizationDetail(id: string): Promise<OrganizationDetail> {
    if (!ID_PATTERNS.organization.test(id)) {
      return Promise.reject(new Error(`ID de organización inválido: "${id}"`));
    }
    return this.loadDetail<OrganizationDetail>(ARTIFACT_FILES.organizationDetail(id));
  }

  loadCaseDetail(id: string): Promise<CaseDetail> {
    if (!ID_PATTERNS.case.test(id)) {
      return Promise.reject(new Error(`ID de caso inválido: "${id}"`));
    }
    return this.loadDetail<CaseDetail>(ARTIFACT_FILES.caseDetail(id));
  }

  private loadDetail<T>(path: string): Promise<T> {
    const cached = this.detailPromises.get(path);
    if (cached !== undefined) return cached as Promise<T>;

    const promise = this.loadJson<T>(path);
    this.detailPromises.set(path, promise);
    void promise.catch(() => {
      if (this.detailPromises.get(path) === promise) this.detailPromises.delete(path);
    });
    return promise;
  }

  private async loadJson<T>(path: string): Promise<T> {
    const embedded = this.resolveEmbedded();
    if (embedded !== null) {
      if (!Object.hasOwn(embedded, path)) {
        throw new Error(`Artefacto embebido no encontrado: "${path}"`);
      }
      return embedded[path] as T;
    }

    const url = new URL(`artifacts/${path}`, this.resolveBaseUrl());
    const fetcher = this.fetcher ?? globalThis.fetch;
    if (typeof fetcher !== "function") {
      throw new Error(`No hay fetch disponible para cargar el artefacto "${path}"`);
    }

    let response: Response;
    try {
      response = await fetcher(url);
    } catch (cause) {
      throw new Error(`No se pudo cargar el artefacto "${path}" desde ${url.href}`, { cause });
    }

    if (!response.ok) {
      throw new Error(
        `Error al cargar el artefacto "${path}": HTTP ${response.status} ${response.statusText}`.trim(),
      );
    }

    try {
      return (await response.json()) as T;
    } catch (cause) {
      throw new Error(`JSON inválido en el artefacto "${path}"`, { cause });
    }
  }

  private resolveEmbedded(): EmbeddedArtifacts | null {
    if (this.embeddedOption !== undefined) return this.embeddedOption;
    return getEmbeddedArtifacts();
  }

  private resolveBaseUrl(): URL {
    if (this.baseUrlOption instanceof URL) return this.baseUrlOption;

    const documentBase =
      typeof document !== "undefined" && document.baseURI.length > 0 ? document.baseURI : undefined;

    if (typeof this.baseUrlOption === "string") {
      return documentBase === undefined
        ? new URL(this.baseUrlOption)
        : new URL(this.baseUrlOption, documentBase);
    }

    return new URL(documentBase ?? "http://localhost/");
  }
}

export function createArtifactRepository(
  options?: ArtifactDatasetRepositoryOptions,
): ArtifactDatasetRepository {
  return new ArtifactDatasetRepository(options);
}
