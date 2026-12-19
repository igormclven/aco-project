# QA del visor ACO: E2E, accesibilidad, responsive y rendimiento

Documento operativo de la suite de calidad del visor estático, actualizado tras la **Ola de pulido visual** (portada/shell, grafo/explorador, fichas/metodología/datos y cierre PR-QA).
Fecha de referencia de las mediciones: **2026-12-18**.

## 1. Alcance

- Suite E2E con Playwright sobre el build de producción (`pnpm build` + `vite preview`).
- Auditoría automatizada de accesibilidad con `@axe-core/playwright` (axe-core) y comprobaciones manuales de teclado/foco.
- Cobertura E2E de la nueva coherencia visual v2: leyendas de portada y explorador, lienzo editorial, ficha del nodo y estados de foco/filtros.
- Revisión responsive a 390×844 (móvil táctil) además del escritorio 1440×900 (y capturas de fichas a 1440×1000).
- Medición reproducible de tamaños de build/artefactos y de tiempos percibidos de los flujos principales.
- Verificación de CSP de producción (`pnpm test:csp`) y del export offline/empaquetado (`pnpm release:prepare` + `pnpm test:offline`).
- Job `e2e` en CI que ejecuta la suite y publica el reporte HTML solo en fallo.

La demo sigue siendo 100 % sintética (`buildId` `1395466a98f7201e2940835963d33b07ca4fa9b831d66c650a20ded0dbd0c1f5`, 1.000 personas, 150 organizaciones, 250 casos, 5.000 relaciones, 750 fuentes y 80 señalamientos). La suite no depende de tiempos arbitrarios ni de datos no deterministas.

## 2. Comandos

```bash
# Instalar y construir artefactos demo
pnpm install --frozen-lockfile
pnpm data:build

# Verificación completa previa a commit
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm test:csp
pnpm release:prepare
pnpm test:offline
pnpm exec biome check apps/web e2e docs/qa.md docs/design-system.md README.md

# Solo una spec o un proyecto (Playwright levanta el preview en 127.0.0.1:4183)
pnpm exec playwright test e2e/accessibility.spec.ts
pnpm exec playwright test --project=chromium

# Ver el reporte HTML local (no se abre solo)
pnpm exec playwright show-report
```

`playwright.config.ts` usa `baseURL: "http://127.0.0.1:4183"`, un único proyecto Chromium (`Desktop Chrome`, 1440×900), `testDir: "./e2e"`, `trace: "on-first-retry"`, `screenshot: "only-on-failure"`, `video: "retain-on-failure"`, `retries: 1` en CI y 0 en local, `workers: 1` en CI y 2 en local, `timeout: 45 s` y `expect.timeout: 10 s`.

El `webServer` ejecuta:

```bash
pnpm build && pnpm --filter @aco/web exec vite preview --host 127.0.0.1 --port 4183 --strictPort --bypass-lock
```

El puerto **4183** evita el preview local del orquestador en el 4173. `--bypass-lock` es necesario en Vite 8 porque el lock de `vite preview` es por proyecto y no por puerto. Para revisión visual manual se puede levantar otro preview en el 4187 con `--strictPort --bypass-lock` y cerrarlo al terminar.

## 3. Suite E2E (`e2e/`)

Total: **56 tests** (todas las specs en Chromium; los bloques móviles usan `viewport: 390×844`, `hasTouch: true`, `isMobile: true`).

| Spec                    | Tests | Qué cubre                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ----: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home.spec.ts`          |     5 | Portada `#/`: título `ACO — Observatorio Anticorrupción`, banner sintético persistente, hero con `h1`, CTAs «Explorar el grafo», «Leer la metodología» y navegación a Datos, enlace activo `aria-current="page"`. Nuevo: esquema del grafo decorativo (`svg[data-graph-motif][aria-hidden="true"]`), leyenda 2×2 exacta («Persona», «Organización», «Vínculo activo», «Vínculo finalizado o disputado»), fila de familias («Familia», «Negocios», «Política», «Legal»), sin «Caso» ni «Fuente» como tipos de nodo y caption que los menciona como contenido de las fichas.                                                                                                                                                                                                                                                                                                 |
| `explorer.spec.ts`      |     9 | Canvas WebGL visible con dimensiones > 0 y estado de carga resuelto; conteos `1.150 nodos · 5.000 aristas`; **nuevo**: cabecera con descripción v2 (anillo/punto, continuos/discontinuos), placeholder del buscador «Buscar nombre, alias o caso…», rótulos del lienzo editorial (`[data-graph-backdrop]` con «Plano de vínculos» y «N»), leyenda visible con grupos, 13 etiquetas exactas (nodos, vínculos, 5 bandas y 4 familias) y notas de discontinuidad/exposición; deep link `?nodo=per_000004` (95 crítico / 91 contexto alto / condena firme); búsqueda y selección de Catalina Páez (`nodo=per_000940`, sin indicios propios, 0, 82, contexto alto); filtros de tipo/familia/banda y «Limpiar filtros»; «Ocultar nodos sin vínculos» (1.130 nodos); «Enfocar red» / «Salir del foco»; búsqueda y navegación a caso `ACO-XX-2026-0001`; 404 con enlace al inicio. |
| `directory.spec.ts`     |     7 | Sin cambios de comportamiento: tab «Directorio» (`vista=directorio`, canvas ausente), tabla semántica y paginación 25/46 páginas; orden por Conducta propia (`aria-sort="descending"`, primera fila Inés Rivas Gómez); «Siguiente»; deep link `vista=directorio&nodo=per_000004` con fila seleccionada y panel en flujo normal debajo de la tabla (comprobación de `position` y geometría); «Ver ficha»; vuelta a Grafo manteniendo `nodo`; EmptyState con filtros vacíos y «Limpiar filtros».                                                                                                                                                                                                                                                                                                                                                                             |
| `entities.spec.ts`      |    10 | Persona `per_000004` (ficha de identidad, id, dos ejes 95/91, condena firme, 5 casos, 33 vínculos, 70 fuentes, índice interno de secciones, navegación a fuente y `goBack` conservando ficha); `per_000940` contexto sin indicios; `per_000941` señalamientos no verificados que no puntúan; `per_000007` participación eximente que no suma; organización `org_001`; caso `ACO-XX-2026-0001` con participaciones enlazadas y fuentes; fuente sintética con URL simulada no clicable; Metodología (v1.0.0, condena firme 1,00, cónyuge 0,80, índice visible que desplaza a `#limites`); Datos (conteos 1.000/150/250/5.000/750/80, `buildId`, **«Versión del esquema: 1»** visible, `schemaVersion: 1` en el pie técnico, `v1.0.0`); `per_999999` con error recuperable y «Reintentar» sin romper el shell.                                                                |
| `visual.spec.ts`        |     1 | Coherencia entre leyendas: compara el DOM real de la leyenda de portada y la del explorador y exige exactamente las mismas etiquetas clave («Persona», «Organización», «Vínculo activo», «Vínculo finalizado o disputado» y familias), la presencia de «Conducta propia» y la ausencia de «Caso»/«Fuente» como nodos.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `accessibility.spec.ts` |    18 | axe-core en 12 rutas (portada, explorador grafo/nodo/directorio, persona, persona con señalamientos, organización, caso, fuente, metodología, datos, 404); skip link a `<main>` sin romper el hash; foco visible en controles; un solo `h1` por ruta; **nuevo**: índices internos de persona y metodología con teclado (Tab, Enter, Space) sin romper la ruta hash; menú móvil con Escape y retorno de foco; `prefers-reduced-motion`.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `mobile.spec.ts`        |     5 | 390×844 sin overflow horizontal en portada, explorador (grafo + panel), directorio, persona, metodología (incluido el índice móvil desplegable) y **datos**; menú móvil abre/navega/cierra; controles «Filtros y búsqueda» abren/cierran; búsqueda + selección desplaza el panel a viewport; directorio con tarjetas (sin tabla), orden y paginación; **nuevo**: leyenda móvil con botón «Mostrar/Ocultar leyenda», 13 etiquetas v2 visibles y objetivos táctiles ≥ 44 px.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `performance.spec.ts`   |     1 | Medición de referencia con umbrales muy holgados (30 s) y métricas adjuntas al reporte (`perf-metrics.json`); incluye ahora el flujo de foco de red; no hay asserts frágiles de tiempos.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

### Helpers y garantías (`e2e/helpers.ts`)

- `collectPageErrors(page)` registra `pageerror`, `console.error` y avisos graves de React (`console.warn` con `Warning:`, keys, `validateDOMNesting`, etc.).
- `assertNoExternalRequests(page)` registra cualquier petición fuera de `http://127.0.0.1:4183`, `http://localhost:4183`, `data:` y `blob:`.
- El `test` exportado por `helpers.ts` es un fixture automático: **cualquier test falla** si aparece un error de consola/página, un aviso grave de React o una petición externa inesperada.
- Utilidades de espera: `gotoHash`, `waitForExplorerCanvas` (canvas visible con `width/height > 0` y sin textos de carga), `expectNoPageHorizontalOverflow` (espera fuentes y compara `scrollWidth` con `innerWidth`), `nodePanel`, `searchBox` y `explorerCounter`.

No se usan `waitForTimeout` en las specs; las esperas son por estado visible, URL o `expect.poll`.

## 4. Accesibilidad

### axe-core: antes y después

Rutas auditadas (12): `#/`, `#/explorar`, `#/explorar?nodo=per_000004`, `#/explorar?vista=directorio`, `#/persona/per_000004`, `#/persona/per_000941`, `#/organizacion/org_001`, `#/caso/ACO-XX-2026-0001`, `#/fuente/src_000002`, `#/metodologia`, `#/datos`, `#/ruta-inexistente`.

| Estado                                                | Resultado                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Antes de las correcciones previas (Ola 3)             | 1 violación `serious` en `#/metodologia`: `label-content-name-mismatch` en los botones del índice. 0 violaciones en el resto de rutas.                                                                                                                                                                                      |
| Ola de pulido visual (portada, grafo, fichas y PR-QA) | **0 violaciones de axe (cualquier impacto: critical, serious, moderate o minor) en las 12 rutas**, también tras compactar la cabecera del explorador y actualizar la leyenda. La suite falla si aparece cualquier violación. El fixture automático no detectó errores de consola ni avisos graves de React en ninguna ruta. |

### Comprobaciones manuales automatizadas

- Skip link: primer `Tab` enfoca «Saltar al contenido» con outline visible de 2 px; `Enter` mueve el foco a `<main id="main-content">` y mantiene la ruta `#/` (no genera 404).
- Foco visible con teclado en controles clave (outline sólido de 2 px).
- Exactamente un `h1` por ruta (incluidas 404 y fichas); el `h1` del explorador es «Grafo de personas, organizaciones y vínculos».
- Índice interno de persona: tabulación entre chips (`Resumen` → `Casos`), `Enter` en «Fuentes» enfoca `#ficha-fuentes` (`tabIndex={-1}`) y lo lleva al viewport sin cambiar la ruta hash.
- Índice de metodología: `Space` sobre «Límites» lleva `#limites` al viewport sin cambiar la ruta; en móvil el `<details>` «En esta página» se despliega y el mismo salto funciona.
- Menú móvil: abre con `aria-expanded="true"`, cierra con Escape, devuelve foco al botón y oculta el panel.
- `prefers-reduced-motion: reduce`: portada, explorador con canvas y salto del índice de Metodología funcionan sin animaciones bloqueantes.

## 5. Responsive

- Escritorio del proyecto: 1440×900 (capturas de revisión de fichas también a 1440×1000).
- Móvil: 390×844 con `hasTouch: true` e `isMobile: true`.
- Sin overflow horizontal de documento (`documentElement.scrollWidth <= innerWidth + 1`) en portada, explorador (grafo y panel abierto), directorio, ficha `persona/per_000004`, metodología (con índice móvil desplegado) y datos. Las tablas anchas de metodología y el directorio de escritorio tienen contenedor con scroll interno; en móvil el directorio usa tarjetas.
- La leyenda del explorador está visible en escritorio y se despliega en móvil con el botón «Mostrar leyenda»; sus botones y los controles «Filtros y búsqueda» cumplen una altura táctil ≥ 44 px.
- La cabecera compactada del explorador hace que el canvas comience en `y ≈ 503 px` a 1440×900 (antes `y ≈ 706 px`), con ~397 px de lienzo visibles en la primera pantalla en lugar de ~194 px.

## 6. Rendimiento y presupuestos

### Entorno de medición

- Linux local (x86_64), Node 24.18.0, pnpm 12.26.0, Vite 8.4.4, Playwright 1.66.1 con Chromium headless (WebGL por software SwiftShader).
- Las cifras son del entorno local; el job de CI las reproducirá en `ubuntu-latest` (Node 24) al abrir el PR. No se han incluido métricas de CI no observadas.

### Tamaños de build (`apps/web/dist`)

Medido con `gzip -c` (nivel por defecto) y el reporte de Vite; los tamaños en kB son decimales (1 kB = 1.000 B).

| Archivo                          | Mín. (bytes) |   gzip `-c` (bytes) | gzip Vite | Notas                                                                                                                                                                          |
| -------------------------------- | -----------: | ------------------: | --------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `assets/index-*.js` (inicial)    |      626.437 | 176.521 (~176,5 kB) | 178,31 kB | Bundle inicial React/Router/tailwind runtime y páginas. Supera el umbral de aviso de 500 kB **minificado** (aviso esperado de Vite), pero cumple de sobra el presupuesto gzip. |
| `assets/index-*.css` (inicial)   |       66.258 |   11.592 (~11,6 kB) |  11,74 kB | Tokens y utilidades Tailwind; incluye estilos del pulido visual.                                                                                                               |
| `assets/GraphCanvas-*.js` (lazy) |      469.421 | 118.780 (~118,8 kB) | 119,70 kB | Chunk perezoso de Sigma/Graphology + capas GLSL v2; solo se descarga al mostrar el grafo.                                                                                      |
| `index.html`                     |        1.052 |              ~576 B |   0,57 kB | HTML base sin recursos externos.                                                                                                                                               |
| Fuentes `.woff2` (13 archivos)   |      441.384 |                   — |         — | Fuentes autoalojadas Inter/Newsreader; WOFF2 ya está comprimido.                                                                                                               |

- **JS inicial + CSS**: 692.695 B minificados; 188.113 B gzip (~188,1 kB).
- **Presupuesto del plan**: JS inicial ≤ ~350 kB gzip → **cumple** (176,5 kB gzip solo JS; 188,1 kB gzip con CSS, ~53,7 % del presupuesto). No hay desviación que reportar.
- El aviso `Some chunks are larger than 500 kB after minification` es esperado por el chunk inicial (626,4 kB min / ~176,5 kB gzip) y no se ha tocado `vite.config.ts`; queda documentado como observación. El chunk perezoso del grafo (469,4 kB min / ~118,8 kB gzip) se mantiene por debajo de 500 kB.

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
| **Total `artifacts/`**        | **15.758.423 (~15,04 MiB)** |                                          — | 1.405 archivos; `dist` completo ~17,36 MB (`du -sb` 17.363.396 B)                     |

- **Presupuesto de datos iniciales** (bootstrap) ≤ ~1,5 MB gzip → **cumple**: 233.553 B gzip (~228 KiB), ~15 % del presupuesto. Incluso `sources.json` + bootstrap suman ~253,6 kB gzip.
- Los detalles pesan en conjunto ~2,3 MB gzip, pero el visor solo solicita la ficha abierta; el bootstrap nunca incluye `details/**`.

### Export offline y empaquetado

- `pnpm test:csp`: **correcto**; la CSP estricta del build (`default-src 'self'`, sin scripts inline) se mantiene y las 4 rutas verificadas (Inicio, Explorador con grafo WebGL y chunk perezoso, Ficha de persona, Metodología) registran **0 violaciones CSP, 0 errores de consola y 0 peticiones externas**.
- `pnpm release:prepare`: genera `release/observatorio-offline.html` (12.578.827 B ≈ 12,00 MiB; gzip `-c` 1.866.285 B ≈ 1,78 MiB), `observatorio-static.zip` (3.471.473 B), `release-manifest.json`, `LEEME.txt` y `SHA256SUMS`. El intermedio `apps/web/dist-offline/index.html` (app + assets en un solo archivo antes de embeber los JSON) mide 1.755.233 B (gzip 756.955 B). `release/` queda ignorado por Git.
- `pnpm test:offline`: **correcto**; abre el HTML offline en `file://` con la red simulada cerrada, verifica portada, explorador WebGL, búsqueda/selección, fichas, metodología y datos con 3 peticiones `file:`, **0 peticiones http(s), 0 errores de consola y 0 errores de página**.

### Tiempos percibidos (referencia local)

Medidos con `performance.now()` en Node alrededor de acciones de Playwright sobre el preview de producción (`e2e/performance.spec.ts`, 3 repeticiones + pasada de la suite completa):

| Flujo                                                                                  | Rango observado |
| -------------------------------------------------------------------------------------- | --------------: |
| Portada `#/` → `h1` visible + `networkidle`                                            |      609–638 ms |
| Explorador `#/explorar` → canvas WebGL visible y estado de carga resuelto              |  1.150–1.395 ms |
| Búsqueda «Catalina Páez» → resultados visibles (incluye debounce de 160 ms)            |      227–235 ms |
| Selección de resultado → panel con «Catalina Páez Guerra» visible                      |      372–591 ms |
| «Enfocar red» → botón «Salir del foco» y contador «Foco de 1 salto»                    |      552–627 ms |
| Filtro de banda «Nivel crítico» → contador actualizado                                 |      222–309 ms |
| Cambio a pestaña Directorio → tabla visible                                            |      144–173 ms |
| Orden por «Conducta propia» → `aria-sort="descending"` y primera fila Inés Rivas Gómez |       90–107 ms |

Estos valores son orientativos (hardware/entorno local); la spec solo exige un umbral muy holgado de 30 s para detectar cuelgues, no para bloquear el CI por variaciones normales.

## 7. Correcciones de producto y mejoras de UX aplicadas

1. **Cabecera del explorador compactada (`apps/web/src/features/explorer/ExplorerPage.tsx`, `copy.ts`, `i18n.ts`, `ExplorerWorkspace.tsx`)**: se sustituyó la cabecera genérica por una más contenida (eyebrow + `h1` en una línea a 40 px en escritorio + descripción de dos líneas, `py-6/7/8` y menos márgenes en la barra de conteos y el workspace). El `h1` pasa a «Grafo de personas, organizaciones y vínculos» para no contradecir que los casos y las fuentes no son nodos; el título sigue viniendo de `copy.explorer.title` y se actualizó `e2e/home.spec.ts`. En 1440×900 el canvas pasa de empezar en `y ≈ 706 px` a `y ≈ 503 px` (de ~194 px a ~397 px de lienzo visibles en la primera pantalla, el doble). Capturas antes/después: `/tmp/opencode/polish-qa/shots/explorer-1440x900.png` y `v2-explorer-1440x900.png` (no versionadas).
2. **Coherencia de leyendas y gancho de prueba (`apps/web/src/features/explorer/copy.ts`, `Panels.test.tsx`, `apps/web/src/pages/HeroGraphMotif.tsx`)**: el grupo de familias del explorador pasa a «Familias de vínculo» para coincidir con la portada; el SVG decorativo del motivo expone `data-graph-motif` (manteniendo `aria-hidden="true"` y `focusable="false"`) para comprobar de forma robusta su carácter decorativo. Se añadieron E2E de leyenda v2 en portada/explorador y de igualdad exacta entre ambas leyendas.
3. **Smoke offline desactualizado (`tools/offline/smoke.ts`, una línea)**: el smoke buscaba el placeholder antiguo «Buscar persona, organización o caso…», pero el PR-GRAFO acortó el placeholder de la app a «Buscar nombre, alias o caso…» (decisión de diseño conservada). Se actualizó solo el localizador del test al placeholder vigente; el fallo era del test, no del visor. `pnpm test:offline` y `pnpm release:prepare` vuelven a pasar.
4. **Formato de `docs/design-system.md`**: `pnpm lint` fallaba en `main` porque Biome quería alinear la tabla de la sección 7; se formateó el documento y se añadieron notas breves de integración (cabecera compacta, escala overview/DOM de etiquetas y coherencia verificada) sin reescribir la guía.

Cambios de pruebas: se añadieron 5 tests E2E (portada 4→5, explorador 8→9, nueva `visual.spec.ts` 1, accesibilidad 17→18, móvil 4→5; `entities.spec.ts` y `performance.spec.ts` se ampliaron sin cambiar su número) hasta **56 tests E2E**. Los tests unitarios no cambian de número: **132 en `@aco/web`** (225 en el monorepo: 6 schema + 56 scoring + 31 data-kit + 132 web); solo se actualizó una expectativa en `Panels.test.tsx` por el rótulo «Familias de vínculo». No se eliminó ninguna aserción existente.

## 8. Revisión visual manual realizada

Capturas locales revisadas en `/tmp/opencode/polish-qa/shots/` (no versionadas) sobre el build de producción en Chromium (1440×900/1440×1000 y 390×844):

- **Portada:** escritorio 1440×900 y página completa; móvil 390×844, completa y con menú abierto. El esquema y la leyenda 2×2 comparten glifos con el explorador (anillo+punto, ficha ocre, líneas continuas/discontinuas, familias); figcaption clara; sin solapes, cortes ni overflow; el menú móvil abre/cierra con buena jerarquía.
- **Explorador:** inicial 1440×900 (antes/después de compactar cabecera), `?nodo=per_000004`, foco de red, filtro solo Familia (quita Negocios), banda crítica, estado vacío, leyenda en escritorio y móvil desplegada, hover de nodo (tooltip editorial «Persona · Sin indicios propios · 5 vínculos»), móvil inicial/controles/panel. La gramática visual coincide con portada; el grafo inicial se lee sin masa de etiquetas (solo fichas sin colisiones dentro del marco); selección/foco y panel se ven consistentes; el panel móvil se desplaza al viewport.
- **Fichas y contenido:** `per_000004` (viewport y página completa/por secciones), `per_000940`, `per_000941`, `org_001`, caso `ACO-XX-2026-0001`, fuente `src_000002`, Metodología (viewport/secciones) y Datos; 404. Revisión adicional a 1440×1000 y móvil 390×844 en persona/caso/metodología/datos. Tarjetas de identidad, índices sticky, escalas de ejes, carátula de expediente, tablas y manifest mantienen radios, sombras y espaciados coherentes; «Versión del esquema: 1» visible en Datos; sin textos cortados ni desbordes.
- **Accesibilidad visual:** foco de teclado visible en controles, skip link, un único `h1`, menú móvil con retorno de foco e índices de persona/metodología utilizables con teclado.

No se observaron defectos visuales residuales que justifiquen cambios adicionales en `apps/web/src/**`; las únicas correcciones de producto de este cierre fueron la compactación de cabecera, el título/descripción v2 y la alineación del rótulo de familias.

## 9. CI (`.github/workflows/ci.yml`)

El job `e2e` («E2E, accesibilidad y rendimiento»), `timeout-minutes: 30`, depende de `quality` y mantiene `permissions: contents: read` sin secretos:

1. `actions/checkout@v4`
2. `pnpm/action-setup@v4`
3. `actions/setup-node@v4` con Node 24 y caché pnpm
4. `pnpm install --frozen-lockfile`
5. `pnpm exec playwright install --with-deps chromium`
6. `pnpm exec playwright test` (el `webServer` construye datos + web y sirve el preview en 127.0.0.1:4183)
7. En fallo (`if: failure()`): `actions/upload-artifact@v4` con `playwright-report/`, retención de 7 días.

No fue necesario modificar `ci.yml` ni `playwright.config.ts`; el job `quality` existente no se modificó.

## 10. Limitaciones y observaciones

- Solo se ejecuta **Chromium** (un único proyecto de escritorio; los flujos móviles usan emulación de viewport/táctil en Chromium, no Safari iOS ni Firefox).
- El canvas WebGL en headless usa renderizado software (SwiftShader); las interacciones verificadas sobre el canvas son su montaje, dimensiones, rótulos del lienzo, tooltip por hover, y los flujos de búsqueda/filtros/foco que lo rodean. No se simula arrastre/pinch fino sobre nodos ni hover de aristas (la capa WebGL no expone hit-testing DOM); las capturas de hover de nodo se hicieron manualmente con Playwright.
- La auditoría axe-core es automatizada y no sustituye pruebas con lectores de pantalla reales (NVDA/VoiceOver) ni una revisión manual experta; las comprobaciones de teclado/foco cubren skip link, foco visible, índices de persona/metodología, menú móvil y `prefers-reduced-motion`.
- El export offline concentra app y datos en `release/observatorio-offline.html` (12 MB sin comprimir, ~1,87 MB gzip); se verificó en `file://` con red cerrada, pero no se prueba en navegadores móviles reales ni con gestores de descargas externos.
- El aviso de Vite por chunk inicial > 500 kB minificado es esperado y está documentado; no se tocó `vite.config.ts` ni dependencias en este cierre.
- No se han incluido capturas pesadas en el repositorio; los reportes y videos de fallo quedan en `playwright-report/` y `test-results/` (ignorados por Git) y se suben como artefacto de CI solo cuando falla un test.
- Resonancia de datos: todos los conteos, nombres, fechas y valores citados corresponden al dataset sintético demo con `buildId` `1395466a98f7…`; si el fixture demo cambia, las aserciones E2E que fijan valores concretos deben actualizarse junto con los artefactos.
