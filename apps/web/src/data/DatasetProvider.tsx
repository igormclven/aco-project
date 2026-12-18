import type { CaseDetail, OrganizationDetail, PersonDetail, SourcesArtifact } from "@aco/schema";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { type BootstrapData, createArtifactRepository, type DatasetRepository } from "./repository";
import { createSearchEngine, type SearchEngine } from "./search";

export type AsyncStatus = "loading" | "ready" | "error";

/**
 * Recurso asíncrono que devuelven todos los hooks de datos.
 * Unión discriminada por `status`:
 * - `loading`: `data` y `error` son `undefined`.
 * - `ready`: `data` tiene el valor cargado y `error` es `undefined`.
 * - `error`: `error` contiene el fallo y `data` es `undefined`.
 * `retry()` reinicia la carga (limpia la caché de esa promesa en el provider) y vuelve a intentarlo.
 */
export type AsyncResource<T> =
  | { status: "loading"; data: undefined; error: undefined; retry: () => void }
  | { status: "ready"; data: T; error: undefined; retry: () => void }
  | { status: "error"; data: undefined; error: Error; retry: () => void };

/**
 * Bootstrap más el motor de búsqueda derivado de `searchIndex`.
 * `engine` es `null` mientras el bootstrap no está listo y se memoiza por `searchIndex`.
 */
export type SearchEngineResource =
  | { status: "loading"; data: undefined; engine: null; error: undefined; retry: () => void }
  | {
      status: "ready";
      data: BootstrapData;
      engine: SearchEngine;
      error: undefined;
      retry: () => void;
    }
  | { status: "error"; data: undefined; engine: null; error: Error; retry: () => void };

interface ResourceState<T> {
  status: AsyncStatus;
  data: T | undefined;
  error: Error | undefined;
}

interface ResourceSlot<T> {
  getSnapshot: () => ResourceState<T>;
  subscribe: (listener: () => void) => () => void;
  ensureLoaded: () => void;
  retry: () => void;
}

function loadingState<T>(): ResourceState<T> {
  return { status: "loading", data: undefined, error: undefined };
}

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === "string") return new Error(error);
  return new Error("Error desconocido al cargar los datos");
}

function createSlot<T>(loader: () => Promise<T>): ResourceSlot<T> {
  let state: ResourceState<T> = loadingState<T>();
  let promise: Promise<T> | null = null;
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const listener of Array.from(listeners)) listener();
  };

  const setState = (next: ResourceState<T>) => {
    state = next;
    emit();
  };

  const start = () => {
    if (promise !== null || state.status === "ready") return;

    let current: Promise<T>;
    try {
      current = loader();
    } catch (error) {
      current = Promise.reject(error);
    }

    promise = current;
    void current.then(
      (data) => {
        if (promise !== current) return;
        // Se conserva la promesa resuelta como caché: volver a pedir el recurso no refetchea.
        setState({ status: "ready", data, error: undefined });
      },
      (error: unknown) => {
        if (promise !== current) return;
        promise = null;
        setState({ status: "error", data: undefined, error: toError(error) });
      },
    );
  };

  const ensureLoaded = () => {
    if (state.status === "ready") return;
    if (state.status === "error") return;
    if (promise !== null) return;
    start();
  };

  const retry = () => {
    promise = null;
    setState(loadingState<T>());
    start();
  };

  return {
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    ensureLoaded,
    retry,
  };
}

interface DatasetStore {
  repository: DatasetRepository;
  bootstrap: ResourceSlot<BootstrapData>;
  sources: ResourceSlot<SourcesArtifact>;
  getPersonDetail: (id: string) => ResourceSlot<PersonDetail>;
  getOrganizationDetail: (id: string) => ResourceSlot<OrganizationDetail>;
  getCaseDetail: (id: string) => ResourceSlot<CaseDetail>;
}

function createDatasetStore(repository: DatasetRepository): DatasetStore {
  const bootstrap = createSlot<BootstrapData>(() => repository.loadBootstrap());
  const sources = createSlot<SourcesArtifact>(() => repository.loadSources());
  const personDetails = new Map<string, ResourceSlot<PersonDetail>>();
  const organizationDetails = new Map<string, ResourceSlot<OrganizationDetail>>();
  const caseDetails = new Map<string, ResourceSlot<CaseDetail>>();

  return {
    repository,
    bootstrap,
    sources,
    getPersonDetail: (id) => {
      let slot = personDetails.get(id);
      if (slot === undefined) {
        slot = createSlot<PersonDetail>(() => repository.loadPersonDetail(id));
        personDetails.set(id, slot);
      }
      return slot;
    },
    getOrganizationDetail: (id) => {
      let slot = organizationDetails.get(id);
      if (slot === undefined) {
        slot = createSlot<OrganizationDetail>(() => repository.loadOrganizationDetail(id));
        organizationDetails.set(id, slot);
      }
      return slot;
    },
    getCaseDetail: (id) => {
      let slot = caseDetails.get(id);
      if (slot === undefined) {
        slot = createSlot<CaseDetail>(() => repository.loadCaseDetail(id));
        caseDetails.set(id, slot);
      }
      return slot;
    },
  };
}

interface DatasetContextValue {
  repository: DatasetRepository;
  store: DatasetStore;
}

const DatasetContext = createContext<DatasetContextValue | null>(null);

function useDatasetContext(): DatasetContextValue {
  const context = useContext(DatasetContext);
  if (context === null) {
    throw new Error("Los hooks de datos deben usarse dentro de <DatasetProvider>.");
  }
  return context;
}

function toResource<T>(state: ResourceState<T>, retry: () => void): AsyncResource<T> {
  if (state.status === "ready") {
    return { status: "ready", data: state.data as T, error: undefined, retry };
  }
  if (state.status === "error") {
    return {
      status: "error",
      data: undefined,
      error: state.error ?? new Error("Error desconocido al cargar los datos"),
      retry,
    };
  }
  return { status: "loading", data: undefined, error: undefined, retry };
}

function useResource<T>(slot: ResourceSlot<T>): AsyncResource<T> {
  const snapshot = useSyncExternalStore(slot.subscribe, slot.getSnapshot, slot.getSnapshot);
  useEffect(() => {
    slot.ensureLoaded();
  }, [slot]);
  const retry = useCallback(() => {
    slot.retry();
  }, [slot]);
  return useMemo(() => toResource(snapshot, retry), [snapshot, retry]);
}

export interface DatasetProviderProps {
  children: ReactNode;
  /** Repositorio inyectable (tests o features). Debe ser estable; si cambia, se resetean las cachés. */
  repository?: DatasetRepository;
}

/**
 * Provee el repositorio y las cachés compartidas de datos. No inicia ninguna carga
 * al montar: solo los hooks consumidores disparan peticiones al montarse.
 */
export function DatasetProvider({ children, repository }: DatasetProviderProps) {
  const activeRepository = useMemo(() => repository ?? createArtifactRepository(), [repository]);
  const store = useMemo(() => createDatasetStore(activeRepository), [activeRepository]);
  const value = useMemo(() => ({ repository: activeRepository, store }), [activeRepository, store]);

  return <DatasetContext.Provider value={value}>{children}</DatasetContext.Provider>;
}

/** Acceso al repositorio activo del provider. */
export function useDatasetRepository(): DatasetRepository {
  return useDatasetContext().repository;
}

export function useBootstrap(): AsyncResource<BootstrapData> {
  const { store } = useDatasetContext();
  return useResource(store.bootstrap);
}

export function useSources(): AsyncResource<SourcesArtifact> {
  const { store } = useDatasetContext();
  return useResource(store.sources);
}

export function usePersonDetail(id: string): AsyncResource<PersonDetail> {
  const { store } = useDatasetContext();
  return useResource(store.getPersonDetail(id));
}

export function useOrganizationDetail(id: string): AsyncResource<OrganizationDetail> {
  const { store } = useDatasetContext();
  return useResource(store.getOrganizationDetail(id));
}

export function useCaseDetail(id: string): AsyncResource<CaseDetail> {
  const { store } = useDatasetContext();
  return useResource(store.getCaseDetail(id));
}

export function useSearchEngine(): SearchEngineResource {
  const bootstrap = useBootstrap();
  const engine = useMemo(
    () => (bootstrap.status === "ready" ? createSearchEngine(bootstrap.data.searchIndex) : null),
    [bootstrap.status, bootstrap.data],
  );

  return useMemo<SearchEngineResource>(() => {
    if (bootstrap.status === "ready" && engine !== null) {
      return {
        status: "ready",
        data: bootstrap.data,
        engine,
        error: undefined,
        retry: bootstrap.retry,
      };
    }
    if (bootstrap.status === "error") {
      return {
        status: "error",
        data: undefined,
        engine: null,
        error: bootstrap.error,
        retry: bootstrap.retry,
      };
    }
    return {
      status: "loading",
      data: undefined,
      engine: null,
      error: undefined,
      retry: bootstrap.retry,
    };
  }, [bootstrap, engine]);
}
