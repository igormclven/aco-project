# `@aco/data-kit`

Pipeline de datos del Observatorio Anticorrupción: validación de datasets canónicos,
generador sintético determinista, scoring (vía `@aco/scoring`), layout ForceAtlas2 y
construcción de los artefactos estáticos que consume la web.

## Comandos

Desde la raíz del repositorio:

```bash
pnpm --filter @aco/data-kit validate:demo   # valida fixtures/demo
pnpm --filter @aco/data-kit generate:demo   # regenera fixtures/demo de forma determinista
pnpm --filter @aco/data-kit build:demo      # valida, puntúa y escribe apps/web/public/artifacts
pnpm --filter @aco/data-kit typecheck
pnpm --filter @aco/data-kit test
```

CLI equivalente (rutas relativas resueltas contra la raíz del repo, donde está
`pnpm-workspace.yaml`; las absolutas se usan tal cual):

```bash
pnpm --filter @aco/data-kit exec tsx src/cli.ts validate --dataset fixtures/demo
pnpm --filter @aco/data-kit exec tsx src/cli.ts generate --out fixtures/demo
pnpm --filter @aco/data-kit exec tsx src/cli.ts build --dataset fixtures/demo --out apps/web/public/artifacts
```

Códigos de salida: `0` éxito; `1` dataset inválido o error de ejecución; `2` error de
argumentos.

## Arquitectura

```text
src/
  io.ts                 Serialización JSON determinista, escritura por lotes, hashes y limpieza
  validate.ts           loadDataset/validateDataset: esquemas Zod + reglas de data-model.md §4
  synthetic/
    content.ts          Listas curadas ficticias (nombres, organizaciones, textos, jurisdicciones XX)
    generate.ts         PRNG mulberry32 con semilla; generateSyntheticDataset / generateDemoDataset
  layout.ts             ForceAtlas2 determinista (semilla 42, 300 iteraciones) con graphology
  build.ts              createArtifacts / buildArtifacts: manifest, graph, profiles, search, sources, fichas
  cli.ts                validate | generate | build con resolución de rutas contra la raíz del repo
  index.ts              API pública
test/                   Pruebas Vitest de validación, generador, build, CLI y fixture demo
```

Flujo del `build`:

1. `validateDataset` carga `dataset.json` + `persons/`, `organizations/`, `cases/`,
   `relationships/`, `sources/` y `signals/`, valida esquemas estrictos y todas las reglas
   de integridad (referencias, fuentes A/B en casos y participaciones, tiers permitidos,
   fechas, unicidad no ordenada de relaciones, modo sintético/producción, etc.).
2. Ordena las colecciones por `id` y, si no hay issues, devuelve el `DatasetBundle`.
3. `createArtifacts` llama a `scoreDataset(bundle)` de `@aco/scoring`, calcula el layout
   del grafo completo (personas + organizaciones) y arma todos los artefactos del
   contrato `docs/contracts/artifacts.md`.
4. `buildId` es el SHA-256 del JSON canónico (claves ordenadas) de
   `{ schemaVersion, meta, methodologyVersion, records }`; no hay timestamps.
5. Se limpia el directorio de salida y se escriben los JSON con indentación de 2 espacios
   y `\n` final. Si la validación falla no se escribe nada.

## Generador sintético

`generateSyntheticDataset(options)` acepta `seed` (42 por defecto) y conteos opcionales
(`persons`, `organizations`, `cases`, `relationships`, `sources`, `signals`) para pruebas
pequeñas. Por defecto produce 1.000 personas, 150 organizaciones, 250 casos, 5.000
relaciones, 750 fuentes y 80 señalamientos, todos con jurisdicciones ficticias `XX*`,
fuentes `https://example.invalid/...` y `editorial.method: "synthetic"`.

Cobertura del dataset demo: todos los estados de caso, severidades 1–5, roles, tipos y
tiers de fuente permitidos, familias y tipos de relación, personas con múltiples casos
(condena + absolución), personas de contexto sin caso conectadas por vínculos, personas
solo con señalamientos no verificados (fuentes C, algunas aisladas y otras conectadas) y
nodos aislados en el grafo.

## Layout

`computeGraphLayout` construye un grafo no dirigido multiarista con graphology, posiciones
iniciales deterministas (espiral con jitter y PRNG semilla 42) e inserta nodos/aristas
ordenados por `id`. Ejecuta ForceAtlas2 con 300 iteraciones, gravedad y Barnes-Hut para
estabilidad y rendimiento; normaliza el bounding box a `[-500, 500]` y reubica los nodos
sin aristas en un anillo exterior determinista. No usa reloj ni `Math.random`.
