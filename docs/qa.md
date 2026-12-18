# QA del visor ACO: E2E, accesibilidad, responsive y rendimiento

Documento operativo de la suite de calidad del visor estático (Ola 3 · PR-32).
Fecha de referencia de las mediciones: **2026-12-18**.

## 1. Alcance

- Suite E2E con Playwright sobre el build de producción (`pnpm build` + `vite preview`).
- Auditoría automatizada de accesibilidad con `@axe-core/playwright` (axe-core) y comprobaciones manuales de teclado/foco.
- Revisión responsive a 390×844 (móvil táctil) además del escritorio 1440×900.
- Medición reproducible de tamaños de build/artefactos y de tiempos percibidos de los flujos principales.
- Job `e2e` en CI que ejecuta la suite y publica el reporte HTML solo en fallo.

La demo sigue siendo 100 % sintética (`buildId` `1395466a98f7201e2940835963d33b07ca4fa9b831d66c650a20ded0dbd0c1f5`, 1.000 personas, 150 organizaciones, 250 casos, 5.000 relaciones, 750 fuentes y 80 señalamientos). La suite no depende de tiempos arbitrarios ni de datos no deterministas.

## 2. Comandos

```bash
# Instalar y construir artefactos demo
pnpm install --frozen-lockfile
pnpm data:build

# Ejecutar toda la suite (Playwright levanta el preview en 127.0.0.1:4183)
pnpm exec playwright test

# Solo una spec o un proyecto
pnpm exec playwright test e2e/accessibility.spec.ts
pnpm exec playwright test --project=chromium

# Ver el reporte HTML local (no se abre solo)
pnpm exec playwright show-report

# Verificación completa previa a commit
pnpm --filter @aco/web test
pnpm --filter @aco/web typecheck
pnpm lint
pnpm build
pnpm exec biome check apps/web e2e playwright.config.ts
```

`playwright.config.ts` usa `baseURL: "http://127.0.0.1:4183"`, un único proyecto Chromium (`Desktop Chrome`, 1440×900), `testDir: "./e2e"`, `trace: "on-first-retry"`, `screenshot: "only-on-failure"`, `video: "retain-on-failure"`, `retries: 1` en CI y 0 en local, `workers: 1` en CI y 2 en local, `timeout: 45 s` y `expect.timeout: 10 s`.

El `webServer` ejecuta:

```bash
pnpm build && pnpm --filter @aco/web exec vite preview --host 127.0.0.1 --port 4183 --strictPort --bypass-lock
```

El puerto **4183** evita el preview local del orquestador en el 4173. `--bypass-lock` es necesario en Vite 8 porque el lock de `vite preview` es por proyecto y no por puerto. Para levantar el preview a mano se usa el mismo comando con `--bypass-lock`.

## 3. Suite E2E (`e2e/`)

Total: **51 tests** (todas las specs en Chromium; los bloques móviles usan `viewport: 390×844`, `hasTouch: true`, `isMobile: true`).

| Spec                    | Tests | Qué cubre                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home.spec.ts`          |     4 | Portada `#/`: título `ACO — Observatorio Anticorrupción`, banner sintético persistente, hero con `h1`, CTAs «Explorar el grafo», «Leer la metodología» y navegación a Datos, enlace activo `aria-current="page"`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `explorer.spec.ts`      |     8 | Canvas WebGL visible con dimensiones > 0 y estado de carga resuelto; conteos `1.150 nodos · 5.000 aristas`; deep link `?nodo=per_000004` (95 crítico / 91 contexto alto / condena firme); búsqueda y selección de Catalina Páez (`nodo=per_000940`, sin indicios propios, 0, 82, contexto alto); filtros de tipo/familia/banda y «Limpiar filtros»; «Ocultar nodos sin vínculos» (1.130 nodos); «Enfocar red» / «Salir del foco»; búsqueda y navegación a caso `ACO-XX-2026-0001`; 404 con enlace al inicio.                                                                                                                                                                                                    |
| `directory.spec.ts`     |     7 | Tab «Directorio» (`vista=directorio`, canvas ausente), tabla semántica y paginación 25/46 páginas; orden por Conducta propia (`aria-sort="descending"`, primera fila Inés Rivas Gómez); «Siguiente»; deep link `vista=directorio&nodo=per_000004` con fila seleccionada y panel en flujo normal debajo de la tabla (comprobación de `position` y geometría); «Ver ficha»; vuelta a Grafo manteniendo `nodo`; EmptyState con filtros vacíos y «Limpiar filtros».                                                                                                                                                                                                                                                 |
| `entities.spec.ts`      |    10 | Persona `per_000004` (dos ejes 95/91, condena firme, 5 casos, 33 vínculos, 70 fuentes, índice interno de secciones, navegación a fuente y `goBack` conservando ficha); `per_000940` contexto sin indicios; `per_000941` señalamientos no verificados que no puntúan; `per_000007` participación eximente que no suma; organización `org_001`; caso `ACO-XX-2026-0001` con participaciones enlazadas y fuentes; fuente sintética con URL simulada no clicable; Metodología (v1.0.0, condena firme 1,00, cónyuge 0,80, índice desplaza a `#limites`); Datos (conteos 1.000/150/250/5.000/750/80, `buildId`, `schemaVersion: 1`, `v1.0.0`); `per_999999` con error recuperable y «Reintentar» sin romper el shell. |
| `accessibility.spec.ts` |    17 | axe-core en 12 rutas (portada, explorador grafo/nodo/directorio, persona, persona con señalamientos, organización, caso, fuente, metodología, datos, 404); skip link a `<main>` sin romper el hash; foco visible en controles; un solo `h1` por ruta; menú móvil con Escape y retorno de foco; `prefers-reduced-motion`.                                                                                                                                                                                                                                                                                                                                                                                        |
| `mobile.spec.ts`        |     4 | 390×844 sin overflow horizontal en portada, explorador, directorio, persona y metodología; menú móvil abre/navega/cierra; controles «Filtros y búsqueda» abren/cierran; búsqueda + selección desplaza el panel a viewport; directorio con tarjetas (sin tabla), orden y paginación.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `performance.spec.ts`   |     1 | Medición de referencia con umbrales muy holgados (30 s) y métricas adjuntas al reporte (`perf-metrics.json`); no hay asserts frágiles de tiempos.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### Helpers y garantías (`e2e/helpers.ts`)

- `collectPageErrors(page)` registra `pageerror`, `console.error` y avisos graves de React (`console.warn` con `Warning:`, keys, `validateDOMNesting`, etc.).
- `assertNoExternalRequests(page)` registra cualquier petición fuera de `http://127.0.0.1:4183`, `http://localhost:4183`, `data:` y `blob:`.
- El `test` exportado por `helpers.ts` es un fixture automático: **cualquier test falla** si aparece un error de consola/página, un aviso grave de React o una petición externa inesperada.
- Utilidades de espera: `gotoHash`, `waitForExplorerCanvas` (canvas visible con `width/height > 0` y sin textos de carga), `expectNoPageHorizontalOverflow` (espera fuentes y compara `scrollWidth` con `innerWidth`), `nodePanel`, `searchBox` y `explorerCounter`.

No se usan `waitForTimeout` en las specs; las esperas son por estado visible, URL o `expect.poll`.

## 4. Accesibilidad

### axe-core: antes y después

Rutas auditadas (12): `#/`, `#/explorar`, `#/explorar?nodo=per_000004`, `#/explorar?vista=directorio`, `#/persona/per_000004`, `#/persona/per_000941`, `#/organizacion/org_001`, `#/caso/ACO-XX-2026-0001`, `#/fuente/src_000002`, `#/metodologia`, `#/datos`, `#/ruta-inexistente`.

| Estado                    | Resultado                                                                                                                                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Antes de las correcciones | 1 violación `serious` en `#/metodologia`: `label-content-name-mismatch` en los 6 botones visibles del índice (el `aria-label` «Ir a la sección …» no contenía el texto visible «01 …»). 0 violaciones en el resto de rutas. |
| Después                   | **0 violaciones de axe (cualquier impacto: critical, serious, moderate o minor) en las 12 rutas.** La suite falla si aparece cualquier violación.                                                                           |

### Comprobaciones manuales automatizadas

- Skip link: primer `Tab` enfoca «Saltar al contenido» con outline visible de 2 px; `Enter` mueve el foco a `<main id="main-content">` y mantiene la ruta `#/` (no genera 404).
- Foco visible con teclado en controles clave (outline sólido de 2 px).
- Exactamente un `h1` por ruta (incluidas 404 y fichas).
- Menú móvil: abre con `aria-expanded="true"`, cierra con Escape, devuelve foco al botón y oculta el panel.
- `prefers-reduced-motion: reduce`: portada, explorador con canvas y salto del índice de Metodología funcionan sin animaciones bloqueantes.

## 5. Responsive

- Escritorio del proyecto: 1440×900.
- Móvil: 390×844 con `hasTouch: true` e `isMobile: true`.
- Sin overflow horizontal de documento (`documentElement.scrollWidth <= innerWidth + 1`) en portada, explorador, directorio, ficha `per_000004` y metodología. Las tablas anchas de metodología y el directorio de escritorio tienen contenedor con scroll interno; en móvil el directorio usa tarjetas.

## 6. Rendimiento y presupuestos

### Entorno de medición

- Linux local (x86_64), Node 24.18.0, pnpm 12.26.0, Vite 8.4.4, Playwright 1.66.1 con Chromium headless (WebGL por software SwiftShader).
- Las cifras son del entorno local; el job de CI las reproducirá en `ubuntu-latest` (Node 24) al abrir el PR. No se han incluido métricas de CI no observadas.

### Tamaños de build (`apps/web/dist`)

Medido con `gzip -c` (nivel por defecto) y el reporte de Vite; los tamaños en kB son decimales (1 kB = 1.000 B).

| Archivo                          | Mín. (bytes) |   gzip `-c` (bytes) | gzip Vite | Notas                                                                                                                                                                |
| -------------------------------- | -----------: | ------------------: | --------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assets/index-*.js` (inicial)    |      586.693 | 167.902 (~167,9 kB) | 169,65 kB | Bundle inicial React/Router/tailwind runtime. Supera el umbral de aviso de 500 kB **minificado** (aviso esperado de Vite), pero cumple de sobra el presupuesto gzip. |
| `assets/index-*.css` (inicial)   |       53.216 |     9.727 (~9,7 kB) |   9,88 kB | Tokens y utilidades Tailwind.                                                                                                                                        |
| `assets/GraphCanvas-*.js` (lazy) |      453.139 | 113.511 (~113,5 kB) | 114,40 kB | Chunk perezoso de Sigma/Graphology; solo se descarga al mostrar el grafo.                                                                                            |
| `index.html`                     |          790 |                ~450 |   0,45 kB | HTML base sin recursos externos.                                                                                                                                     |
| Fuentes `.woff2` (13 archivos)   |      441.384 |                   — |         — | Fuentes autoalojadas Inter/Newsreader; WOFF2 ya está comprimido.                                                                                                     |

- **JS inicial + CSS**: 639.909 B minificados; 177.629 B gzip (~177,6 kB).
- **Presupuesto del plan**: JS inicial ≤ ~350 kB gzip → **cumple** (167,9 kB gzip solo JS; 177,6 kB gzip con CSS). No hay desviación que reportar.
- El aviso `Some chunks are larger than 500 kB after minification` es esperado por el chunk inicial (586,7 kB min / ~167,9 kB gzip) y no se ha tocado `vite.config.ts`; queda documentado como observación.

### Artefactos de datos (`apps/web/public/artifacts`)

| Artefacto                     |                Peso (bytes) |                          gzip `-c` (bytes) | Comentario                                                                            |
| ----------------------------- | --------------------------: | -----------------------------------------: | ------------------------------------------------------------------------------------- |
| `manifest.json`               |                         857 |                                        498 | Bootstrap                                                                             |
| `graph.json`                  |                   1.265.597 |                                     95.537 | Bootstrap (1.150 nodos, 5.000 aristas)                                                |
| `profiles.json`               |                   1.528.890 |                                     77.859 | Bootstrap (1.000 perfiles)                                                            |
| `search-index.json`           |                     754.945 |                                     59.659 | Bootstrap (1.400 entradas)                                                            |
| **Bootstrap total**           |   **3.550.289 (~3,39 MiB)** |                   **233.553 (~228,1 KiB)** | `manifest` + `graph` + `profiles` + `search-index`                                    |
| `sources.json`                |                     374.904 |                                     20.004 | Carga perezosa al abrir fichas/fuentes                                                |
| `details/**` (1.400 archivos) |      11.833.230 (~11,3 MiB) | 2.290.516 (~2,18 MiB) suma gzip individual | 1.000 personas + 150 organizaciones + 250 casos; carga bajo demanda y caché por ficha |
| **Total `artifacts/`**        | **15.758.423 (~15,04 MiB)** |                                          — | 1.405 archivos; `dist` completo ~17,3 MB                                              |

- **Presupuesto de datos iniciales** (bootstrap) ≤ ~1,5 MB gzip → **cumple**: 233.553 B gzip (~228 KiB), ~15 % del presupuesto. Incluso `sources.json` + bootstrap suman ~253,6 kB gzip.
- Los detalles pesan en conjunto ~2,3 MB gzip, pero el visor solo solicita la ficha abierta; el bootstrap nunca incluye `details/**`.

### Tiempos percibidos (referencia local)

Medidos con `performance.now()` en Node alrededor de acciones de Playwright sobre el preview de producción (`e2e/performance.spec.ts`, 3 repeticiones limpias):

| Flujo                                                                                  | Rango observado |
| -------------------------------------------------------------------------------------- | --------------: |
| Portada `#/` → `h1` visible + `networkidle`                                            |      609–620 ms |
| Explorador `#/explorar` → canvas WebGL visible y estado de carga resuelto              |  1.018–1.086 ms |
| Búsqueda «Catalina Páez» → resultados visibles (incluye debounce de 160 ms)            |      227–230 ms |
| Selección de resultado → panel con «Catalina Páez Guerra» visible                      |      125–214 ms |
| Filtro de banda «Nivel crítico» → contador actualizado                                 |      533–644 ms |
| Cambio a pestaña Directorio → tabla visible                                            |      132–168 ms |
| Orden por «Conducta propia» → `aria-sort="descending"` y primera fila Inés Rivas Gómez |        75–91 ms |

Estos valores son orientativos (hardware/entorno local); la spec solo exige un umbral muy holgado de 30 s para detectar cuelgues, no para bloquear el CI por variaciones normales.

## 7. Correcciones de producto y mejoras de UX aplicadas

1. **Accesibilidad del índice de Metodología (`apps/web/src/features/content/MethodologyPage.tsx`, `copy.ts`)**: se eliminó el `aria-label` de los botones del índice porque no incluía el texto visible (`label-content-name-mismatch`, WCAG 2.5.3). El nombre accesible ahora es el texto visible («Dos ejes…», «Límites», etc.) y se eliminó la clave `jumpAriaLabel` que quedaba sin uso.
2. **Navegación interna en fichas de persona (`apps/web/src/features/entities/pages/PersonPage.tsx`, `copy.ts`)**: se añadió un índice sticky con chips («Resumen», «Casos», «Vínculos», «Señalamientos» si existen, «Fuentes») que usa botones + `scrollIntoView` (nunca `href="#seccion"`, que rompería el HashRouter), respeta `prefers-reduced-motion` y enfoca el destino (`tabIndex={-1}`) con `scroll-margin` para no quedar bajo la cabecera. En un hub como `per_000004` la ficha ronda los ~21.000 px de alto; el índice permite saltar directamente a fuentes, casos o vínculos sin recorrerla entera. Se añadió test unitario (`PersonPage.test.tsx`) y comprobación E2E en `entities.spec.ts`.
3. **Sin otros bugs de producto detectados** en la revisión: no hubo overflow horizontal móvil, errores de consola ni violaciones axe restantes. `schemaVersion` se muestra correctamente como `schemaVersion: 1` en Datos (la etiqueta `buildId (SHA-256)` sí usa mayúsculas por estilo editorial, pero el valor se muestra intacto).

Cambios de pruebas unitarias: se añadió 1 test en `PersonPage.test.tsx` (110 tests totales, todos en verde); no se eliminó ninguna aserción existente.

## 8. CI (`.github/workflows/ci.yml`)

Se añadió el job `e2e` («E2E, accesibilidad y rendimiento»), `timeout-minutes: 30`, que depende de `quality` y mantiene `permissions: contents: read` sin secretos:

1. `actions/checkout@v4`
2. `pnpm/action-setup@v4`
3. `actions/setup-node@v4` con Node 24 y caché pnpm
4. `pnpm install --frozen-lockfile`
5. `pnpm exec playwright install --with-deps chromium`
6. `pnpm exec playwright test` (el `webServer` construye datos + web y sirve el preview en 127.0.0.1:4183)
7. En fallo (`if: failure()`): `actions/upload-artifact@v4` con `playwright-report/`, retención de 7 días.

El job `quality` existente no se modificó.

## 9. Limitaciones y observaciones

- Solo se ejecuta **Chromium** (un único proyecto de escritorio; los flujos móviles usan emulación de viewport/táctil en Chromium, no Safari iOS ni Firefox).
- El canvas WebGL en headless usa renderizado software (SwiftShader); las interacciones verificadas sobre el canvas son su montaje, dimensiones y los flujos de búsqueda/filtros/foco que lo rodean. No se simula arrastre/pinch fino sobre nodos del grafo.
- La auditoría axe-core es automatizada y no sustituye pruebas con lectores de pantalla reales (NVDA/VoiceOver) ni revisión manual experta; las comprobaciones de teclado/foco cubren skip link, foco visible, menú móvil y `prefers-reduced-motion`.
- El `aria-label` y textos de `docs/design-system.md` siguen siendo la referencia; cualquier componente nuevo debe mantener 0 violaciones axe.
- El export offline/release se verifica en su PR específico; esta rama parte de `main` anterior a la PR-31 (release/CSP) y el orquestador re-ejecutará la suite sobre `main` con CSP. Las pruebas no deberían verse afectadas porque todas las peticiones son del mismo origen y la app no usa recursos externos en runtime.
- No se han incluido capturas pesadas en el repositorio; los reportes y videos de fallo quedan en `playwright-report/` y `test-results/` (ignorados por Git) y se suben como artefacto de CI solo cuando falla un test.
- Resonancia de datos: todos los conteos, nombres, fechas y valores citados corresponden al dataset sintético demo con `buildId` `1395466a98f7…`; si el fixture demo cambia, las aserciones E2E que fijan valores concretos deben actualizarse junto con los artefactos.
