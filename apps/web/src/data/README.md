# Capa de datos web (`apps/web/src/data`)

Guía corta para las features de la Ola 2. La app consume exclusivamente los artefactos
estáticos descritos en `docs/contracts/artifacts.md`; no importa JSON canónico ni ejecuta
scoring en runtime.

## Repositorio de artefactos

```ts
import type {
  ArtifactManifest,
  CaseDetail,
  GraphArtifact,
  OrganizationDetail,
  PersonDetail,
  ProfilesArtifact,
  SearchEntry,
  SourcesArtifact,
} from "@aco/schema";
import { createArtifactRepository, type DatasetRepository } from "../data";

export interface BootstrapData {
  manifest: ArtifactManifest;
  graph: GraphArtifact;
  profiles: ProfilesArtifact;
  searchIndex: SearchEntry[];
}

export interface DatasetRepository {
  loadBootstrap(): Promise<BootstrapData>;
  loadSources(): Promise<SourcesArtifact>;
  loadPersonDetail(id: string): Promise<PersonDetail>;
  loadOrganizationDetail(id: string): Promise<OrganizationDetail>;
  loadCaseDetail(id: string): Promise<CaseDetail>;
}
```

- `createArtifactRepository(options?)` devuelve un `ArtifactDatasetRepository`.
  Opciones inyectables para tests: `baseUrl?: string | URL`, `embedded?: EmbeddedArtifacts | null`
  y `fetcher?: typeof fetch`.
- Por defecto resuelve `new URL("artifacts/" + ruta, document.baseURI)` para rutas como
  `manifest.json` o `details/persons/per_000001.json` (ver `ARTIFACT_FILES`).
- Si existe `globalThis.__ACO_EMBEDDED_ARTIFACTS__` (export offline), o se pasa `embedded`,
  resuelve cada ruta contra ese mapa sin usar `fetch`. Una clave ausente produce un error
  claro con la ruta.
- `loadBootstrap()` pide en paralelo manifest, grafo, perfiles e índice de búsqueda.
  `loadSources()` y cada ficha se cachean por promesa; una carga fallida limpia su caché
  para permitir reintentos.
- No hay peticiones a dominios externos.

## Provider y hooks

`<DatasetProvider>` (ya envuelve la app en `apps/web/src/app/App.tsx`) no inicia cargas al
montar. Solo los hooks consumidores disparan peticiones. Todos los hooks de datos devuelven
un `AsyncResource<T>` (unión discriminada por `status`):

```ts
export type AsyncResource<T> =
  | { status: "loading"; data: undefined; error: undefined; retry: () => void }
  | { status: "ready"; data: T; error: undefined; retry: () => void }
  | { status: "error"; data: undefined; error: Error; retry: () => void };
```

| Hook                        | `data` cuando está `ready` |
| --------------------------- | -------------------------- |
| `useBootstrap()`            | `BootstrapData`            |
| `useSources()`              | `SourcesArtifact`          |
| `usePersonDetail(id)`       | `PersonDetail`             |
| `useOrganizationDetail(id)` | `OrganizationDetail`       |
| `useCaseDetail(id)`         | `CaseDetail`               |

- Las cargas de bootstrap y sources son compartidas: varios consumidores simultáneos
  generan una sola llamada.
- Las fichas se cargan bajo demanda y se cachean por `id` en el provider. Cambiar de `id`
  pasa por `loading`; volver a un `id` ya cargado reutiliza la caché sin refetch.
- `retry()` limpia el error/caché de esa carga y la reintenta.
- Si cambia la prop `repository` del provider, se resetean las cachés.
- `useSearchEngine()` devuelve un recurso con la unión discriminada
  `{ status, data, engine, error, retry }`: en `ready` `data` es `BootstrapData` y `engine`
  es un `SearchEngine` memoizado; mientras tanto `engine` es `null`.
- `useDatasetRepository()` devuelve el `DatasetRepository` activo.
- Los hooks lanzan un error si se usan fuera de `<DatasetProvider>`.

Ejemplo de uso en una página de ficha:

```tsx
export function PersonPage() {
  const { id } = useParams<"id">();
  const resource = usePersonDetail(id ?? "");

  if (resource.status === "loading") return <p role="status">Cargando ficha…</p>;
  if (resource.status === "error") {
    return (
      <div role="alert">
        <p>{resource.error.message}</p>
        <button type="button" onClick={resource.retry}>
          Reintentar
        </button>
      </div>
    );
  }

  const detail = resource.data;
  return <h1>{detail.person.fullName}</h1>;
}
```

## Búsqueda

```ts
import { createSearchEngine, normalizeSearchText } from "../data";

const engine = createSearchEngine(bootstrap.searchIndex);
const results = engine.search("jose perez", { limit: 10, kinds: ["person"] });
```

- `normalizeSearchText(text)` pasa a minúsculas, quita diacríticos, colapsa espacios y
  recorta. La consulta vacía o solo espacios devuelve `[]`.
- `createSearchEngine(entries)` memoiza el índice Fuse sobre `title` (mayor peso) y
  `searchText`, tolera acentos y errores tipográficos y no muta `entries`.
- Orden: coincidencias exactas de `id` o `title` normalizado, luego prefijos de `title`,
  después resultados difusos con desempate determinista.
- `kinds` filtra después de buscar y `limit` (por defecto 20) se aplica al final.
- Preferible usar `useSearchEngine()` para no reconstruir el índice en cada render.

## Fixtures y tests

`apps/web/src/test/fixtures.ts` ofrece datos sintéticos pequeños y tipados (no son datos
del producto ni se muestran en la app):

```ts
import {
  createTestArtifacts,
  createTestBootstrap,
  createTestCaseDetail,
  createTestOrganizationDetail,
  createTestPersonDetail,
  TEST_IDS,
} from "../test/fixtures";

const artifacts = createTestArtifacts();
// artifacts: manifest, graph, profiles, searchIndex, sources,
//            personDetails, organizationDetails, caseDetails
const bootstrap = createTestBootstrap();
const detail = createTestPersonDetail(TEST_IDS.personAna);
```

Mocking en tests:

1. Inyectar un repositorio falso en el provider (recomendado):

```tsx
const repository: DatasetRepository = {
  loadBootstrap: vi.fn(async () => createTestBootstrap()),
  loadSources: vi.fn(async () => createTestArtifacts().sources),
  loadPersonDetail: vi.fn(async (id) => createTestPersonDetail(id)),
  loadOrganizationDetail: vi.fn(async (id) => createTestOrganizationDetail(id)),
  loadCaseDetail: vi.fn(async (id) => createTestCaseDetail(id)),
};

render(
  <DatasetProvider repository={repository}>
    <PersonPage />
  </DatasetProvider>,
);
```

Mantén la misma referencia de `repository` entre renders para no resetear las cachés.
2. O probar el repositorio real con un `fetch` falso (`createArtifactRepository({ fetcher })`)
o con un mapa `embedded`.
