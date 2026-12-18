# Contrato de artefactos y capa de datos web

Versión del contrato: **1**. Tipos TypeScript en `packages/schema/src/artifacts.ts` y `packages/schema/src/scoring.ts`.
El producto final es un sitio estático; estos archivos son la única entrada de datos del visor.

## 1. CLI de `@aco/data-kit`

```bash
pnpm --filter @aco/data-kit exec tsx src/cli.ts validate --dataset <dir>
pnpm --filter @aco/data-kit exec tsx src/cli.ts generate --out fixtures/demo
pnpm --filter @aco/data-kit exec tsx src/cli.ts build --dataset <dir> --out <dir>
```

- `validate`: valida esquema + reglas de `docs/contracts/data-model.md`. Código 0 si es válido; distinto de 0 si hay errores, listados con ID/ruta.
- `generate`: regenera `fixtures/demo/` de forma determinista (mismo resultado byte a byte con la misma versión del generador).
- `build`: valida, calcula scoring, precalcula layout, genera **todos** los artefactos de este documento y los escribe en `--out`. Si el dataset es inválido, no escribe nada y sale con error.
- **Resolución de rutas:** las rutas relativas de `--dataset`, `--out` y `--out` de `generate` se resuelven contra la raíz del repositorio (el directorio que contiene `pnpm-workspace.yaml`, localizado caminando hacia arriba desde la ubicación del CLI). Así los scripts existentes de `packages/data-kit/package.json` (`--dataset fixtures/demo --out apps/web/public/artifacts`) funcionan aunque pnpm ejecute con cwd del paquete. Las rutas absolutas se usan tal cual.

## 2. Archivos generados

```text
<out>/
  manifest.json
  graph.json
  profiles.json
  search-index.json
  sources.json
  details/persons/<personId>.json
  details/organizations/<orgId>.json
  details/cases/<caseId>.json
```

Las claves de `ARTIFACT_FILES` en `@aco/schema` definen las rutas. Todos los JSON se escriben con UTF-8, saltos `\n`, de forma determinista (sin timestamps de build).

### `manifest.json` — `ArtifactManifest`

```ts
{
  schemaVersion: 1;
  dataset: DatasetMeta; // copia de dataset.json
  methodologyVersion: string; // p. ej. "1.0.0"
  buildId: string; // SHA-256 hex de 64 caracteres, determinista
  counts: {
    persons;
    organizations;
    cases;
    relationships;
    sources;
    signals;
    profiles;
  }
}
```

`buildId` debe cambiar si cambia cualquier registro canónico, `dataset.json` o la versión de metodología, y permanecer igual en builds repetidos con la misma entrada. Implementación sugerida: SHA-256 sobre el JSON canónico ordenado de `{ schemaVersion, meta, methodologyVersion, records }` con claves ordenadas.

### `profiles.json` — `ProfilesArtifact` (= `ScoringResult`)

`{ methodologyVersion, referenceDate, profiles }`, donde `profiles` está indexado por `personId` (claves insertadas en orden ascendente de ID). Cada `PersonProfile` contiene `ownConduct` y `networkExposure` con el desglose definido en `docs/methodology.md`. No se guardan puntajes escritos a mano en el dataset canónico.

### `graph.json` — `GraphArtifact`

```ts
{
  nodes: [{
    id, kind: "person" | "organization", label, x, y, degree, jurisdiction
  }]; // ordenados por id
  edges: [{
    id, source, target, type, family, status, sourceTier, caseId?
  }]; // ordenados por id
  layout: { algorithm: "forceatlas2", iterations: 300, seed: 42 };
}
```

- `label` = `fullName` (persona) o `name` (organización).
- Los nodos del grafo son personas y organizaciones; los casos se muestran en fichas y páginas propias (no son nodos del grafo).
- `degree` = número de aristas incidentes.
- `x`, `y` son números finitos en el rango aproximado `[-500, 500]`, deterministas. El layout se calcula con ForceAtlas2 sobre el grafo completo (posiciones iniciales deterministas con semilla 42; sin componentes aleatorios dependientes del reloj). Los nodos aislados también reciben coordenadas finitas deterministas. El visor puede normalizar la cámara y no debe asumir una escala fija.
- `edges[].source` / `target` = `fromId` / `toId` del registro `Relationship`.
- `family` = `RELATIONSHIP_FAMILY_BY_TYPE[type]`.
- `sourceTier` = mejor tier entre las fuentes de la relación.
- `caseId` solo si la relación lo declara.

### `search-index.json` — `SearchEntry[]`

Ordenado por rango de `kind` (`person` < `organization` < `case`) y luego `id`. Una entrada por persona, organización y caso (no por fuente ni señalamiento).

| `kind`         | `title`    | `subtitle`                      | `searchText` incluye                                                     |
| -------------- | ---------- | ------------------------------- | ------------------------------------------------------------------------ |
| `person`       | `fullName` | `Persona · <jurisdicción>`      | id, nombre, alias, cargos (título + organización), jurisdicción, resumen |
| `organization` | `name`     | `Organización · <jurisdicción>` | id, nombre, jurisdicción, resumen                                        |
| `case`         | `title`    | `Caso <id> · <jurisdicción>`    | id, título, tipo de caso, tipo de acto, jurisdicción, resumen            |

`searchText` va en minúsculas, sin acentos y con espacios colapsados. El visor normaliza la consulta del usuario con la misma regla antes de buscar.

### `sources.json` — `SourcesArtifact`

Objeto `{ [sourceId]: Source }` con claves en orden ascendente. Se carga una sola vez de forma perezosa al abrir la primera ficha que necesite fuentes.

### Fichas (`details/**`) 

Todas las fichas son autocontenidas salvo por los metadatos de fuentes, que se resuelven con `sources.json`. Los `sourceIds` de una ficha son la unión ordenada y sin duplicados de las fuentes referenciadas por sus registros (incluidas las fuentes de los casos y participaciones listados).

#### `details/persons/<id>.json` — `PersonDetail`

```ts
{
  person: Person;
  profile: PersonProfile;
  cases: Array<CaseSummary & { involvement: { role, status, statusDate, sourceIds, notes? } }>;
  relationships: Array<{ relationship: Relationship; other: EntitySummary }>;
  signals: Signal[];      // señalamientos cuyo targetId es esta persona
  sourceIds: string[];    // incluye person, casos, participaciones, relaciones y señalamientos
}
```

- `cases`: una entrada por cada caso donde la persona participa; ordenadas por `statusDate` descendente y luego `caseId` ascendente.
- `relationships`: todas las relaciones donde `fromId` o `toId` es la persona; ordenadas por `relationship.id` ascendente. `other` es el resumen del otro extremo, e incluye `ownScore`/`ownBand` si es persona.
- `signals`: ordenados por `id` ascendente.

#### `details/organizations/<id>.json` — `OrganizationDetail`

```ts
{
  organization: Organization;
  cases: CaseSummary[];   // casos únicos referenciados por caseId en sus relaciones
  relationships: Array<{ relationship: Relationship; other: EntitySummary }>;
  signals: Signal[];
  sourceIds: string[];
}
```

Orden: `cases` por `statusDate` descendente y `caseId`; `relationships` por `relationship.id`; `signals` por `id`.

#### `details/cases/<id>.json` — `CaseDetail`

```ts
{
  case: Case;
  involvements: Array<{
    personId; personName; personJurisdiction;
    role; status; statusDate; sourceIds; notes?;
    ownScore?; ownBand?;
  }>;
  sourceIds: string[]; // unión de case.sourceIds + involvement.sourceIds
}
```

`involvements` conserva el orden de `case.involvements`. Incluye `ownScore`/`ownBand` de la persona para facilitar el enlace desde el caso.

## 3. Contrato de la capa de datos web (`DatasetRepository`)

La app web **no** importa el dataset canónico ni ejecuta scoring en runtime. Consume exclusivamente los artefactos anteriores a través de una interfaz:

```ts
export interface DatasetRepository {
  loadBootstrap(): Promise<{
    manifest: ArtifactManifest;
    graph: GraphArtifact;
    profiles: ProfilesArtifact;
    searchIndex: SearchEntry[];
  }>;
  loadSources(): Promise<SourcesArtifact>;
  loadPersonDetail(id: string): Promise<PersonDetail>;
  loadOrganizationDetail(id: string): Promise<OrganizationDetail>;
  loadCaseDetail(id: string): Promise<CaseDetail>;
}
```

Reglas de carga:

1. **Modo embebido (offline):** si `globalThis.__ACO_EMBEDDED_ARTIFACTS__` es un objeto, cada ruta relativa `p` (p. ej. `"graph.json"`, `"details/persons/per_000001.json"`) se resuelve como `map[p]`. Si la clave no existe, se lanza un error claro.
2. **Modo estático normal:** se hace `fetch` de `new URL("artifacts/" + p, document.baseURI)`. Funciona con `base: "./"` en cualquier subruta y con rutas hash. Una respuesta no-OK lanza error con la ruta.
3. `loadBootstrap` carga en paralelo `manifest.json`, `graph.json`, `profiles.json` y `search-index.json`; `loadSources` carga `sources.json` una vez y cachea la promesa; las fichas se cargan bajo demanda y se cachean por ruta.
4. El repositorio no conoce React ni el router. No hay peticiones a dominios externos.

El export offline (Ola 3) recorre el directorio de artefactos, construye un objeto `{ [rutaPosixRelativa]: jsonParseado }`, lo inyecta como `globalThis.__ACO_EMBEDDED_ARTIFACTS__` antes del bundle y embebe JS/CSS/fuentes en un único HTML.

## 4. Presupuestos y verificación

- El build de datos debe ser determinista: dos ejecuciones con la misma entrada producen los mismos bytes y el mismo `buildId`.
- Pruebas de integración de `data-kit` deben verificar: conteos del manifest, referencias de cada ficha, orden de arrays, presencia de todos los archivos y que el grafo tiene exactamente una arista por relación.
- El fixture demo tiene como objetivo ~1.000 personas, 150 organizaciones, 250 casos, ~5.000 relaciones, ~700 fuentes y ~80 señalamientos; los tests no deben hardcodear los conteos exactos salvo los mínimos de escala (≥ 1.000 personas, ≥ 5.000 relaciones) acordados con el generador.
