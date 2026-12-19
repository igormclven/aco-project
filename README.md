# ACO — Observatorio Anticorrupción

Observatorio ciudadano de corrupción con enfoque de datos abiertos: un grafo navegable de personas, organizaciones, casos y vínculos, construido a partir de archivos JSON versionados en Git. Todo el sitio es estático, no requiere login ni backend y puede distribuirse como release offline.

**Demo:** <https://igormclven.github.io/aco-project/> · **Metodología:** [docs/methodology.md](docs/methodology.md) · **Datos y contratos:** [docs/contracts/data-model.md](docs/contracts/data-model.md)

> **Aviso:** la demo pública del MVP usa **datos 100 % sintéticos** (personas, organizaciones, casos, relaciones, fuentes y señalamientos ficticios, con jurisdicción ficticia `XX`). No contiene información sobre personas reales; cualquier parecido con la realidad es coincidencia. El dataset real en `data/` permanece vacío.

## Qué incluye

- **Explorador:** grafo WebGL (Sigma.js/Graphology) con lenguaje visual v2 (personas como círculo con anillo y punto, organizaciones como ficha ocre, vínculos continuos o discontinuos según su estado), búsqueda de personas, organizaciones y casos, filtros, foco de red, panel de nodo, deep links (`#/explorar?nodo=…`) y vista de directorio/lista accesible.
- **Fichas:** personas con dos ejes separados (`conducta propia` y `exposición de entorno`), casos, vínculos, señalamientos no verificados y fuentes; fichas de organización, caso y fuente.
- **Contenido editorial:** portada, páginas de Metodología y Datos, y banner persistente de datos sintéticos.
- **Distribución offline (Ola 3):** HTML único con todos los artefactos embebidos, ZIP estático de la web, `SHA256SUMS`, `release-manifest.json` y LEEME; publicación en GitHub Pages y GitHub Releases.
- **Calidad y seguridad:** CI con lint, tipos, tests, build, E2E (Playwright), accesibilidad (axe) y presupuestos de rendimiento; CodeQL, Dependabot, CODEOWNERS y política de reporte de vulnerabilidades.
- **Gobernanza:** política editorial, modelo de amenazas, guía de contribución de datos y contratos versionados.

## Principios

- **Dos ejes, nunca una probabilidad.** `conducta propia` (participaciones propias en casos) y `exposición de entorno` (vínculos documentados a un salto) son índices acotados y explicables. Nunca se suman ni se presentan como probabilidad de corrupción; la exposición de entorno no es una sospecha.
- **Evidencia trazable.** Cada persona, organización, caso, relación y señalamiento exige fuentes verificables. Los casos y cada participación requieren al menos una fuente A/B. Los señalamientos no verificados (fuentes C) se muestran aparte, no crean aristas y no puntúan.
- **Presunción de inocencia.** Una investigación, acusación o juicio en curso pesa poco y se etiqueta como en curso; una absolución firme, archivo o revocatoria suma cero. Las personas sin caso propio existen solo como contexto (eje propio 0, “Sin indicios propios / solo contexto”, fuera de rankings de conducta).
- **Estático y offline.** JSON canónicos, scoring determinista y versionado, build reproducible, sin backend, login, analytics, cookies, CDNs ni servicios externos en runtime; fuentes autoalojadas.
- **Demo sintética separada.** `fixtures/demo/` es 100 % sintético y generado de forma determinista; `data/` está reservado a datos reales fuera del MVP y nunca se mezclan. En producción todos los registros exigen revisión humana (`editorial.method: "human"`) y confirmación de personas adultas.

## Inicio rápido

Requiere **Node 24** y **pnpm 12**.

```bash
pnpm install --frozen-lockfile

pnpm dev             # construye artefactos demo y levanta el visor (Vite)
pnpm data:validate   # valida fixtures/demo (schema + integridad)
pnpm build           # datos + visor de producción en apps/web/dist
pnpm lint            # Biome: lint y formato
pnpm typecheck       # TypeScript en todo el monorepo
pnpm test            # Vitest: schema, scoring, data-kit y web
pnpm test:e2e        # Playwright: flujos E2E, axe, responsive y rendimiento (56 tests)
```

Empaquetado y publicación (Ola 3):

```bash
pnpm build:offline   # HTML único offline con artefactos embebidos
pnpm release:prepare # empaqueta HTML offline, ZIP estático, SHA256SUMS, manifest y LEEME en release/
pnpm test:offline    # pruebas del export offline
pnpm test:csp        # verifica la CSP estricta sobre el build de producción
```

La guía operativa de despliegue, releases y verificación de artefactos está en [docs/deployment.md](docs/deployment.md). Los resultados de QA, accesibilidad y rendimiento están en [docs/qa.md](docs/qa.md).

## Estructura del monorepo

```text
apps/web/              Visor estático (Vite 8, React 19, Sigma.js/Graphology, Tailwind 4, HashRouter)
packages/schema/       Esquemas Zod estrictos, tipos, JSON Schema y constantes de dominio
packages/scoring/      Motor de scoring determinista v1.0.0 (dos ejes)
packages/data-kit/     Validación, generador sintético, layout ForceAtlas2, build de artefactos y CLI
fixtures/demo/         Dataset sintético de demostración (generado, no editar a mano)
data/                  Reservado para el dataset público real (vacío en el MVP)
docs/                  ADRs, contratos, metodología, gobernanza, diseño y despliegue
.github/               CI, CodeQL, Dependabot y CODEOWNERS
```

**Flujo de datos:** JSON canónicos en el dataset (`dataset.json` + `persons/`, `organizations/`, `cases/`, `relationships/`, `sources/`, `signals/`) → validación estricta e integridad (`validateDataset`) → scoring determinista (`@aco/scoring`) → layout y artefactos estáticos (`manifest`, `graph`, `profiles`, `search-index`, `sources`, fichas) → visor estático que consume solo esos artefactos (o el mapa embebido en el HTML offline). El visor no importa datos canónicos ni ejecuta scoring en runtime.

El fixture demo actual contiene 1.000 personas, 150 organizaciones, 250 casos, 5.000 relaciones, 750 fuentes y 80 señalamientos, con `asOf: 2026-12-18`, `synthetic: true` y fuentes `https://example.invalid/...`.

## Documentación

- [Metodología de scoring v1.0.0](docs/methodology.md)
- Contratos: [datos canónicos](docs/contracts/data-model.md) y [artefactos](docs/contracts/artifacts.md)
- [Política editorial y de datos](docs/editorial-policy.md)
- [Modelo de amenazas y seguridad](docs/threat-model.md)
- [Guía para contribuir datos](docs/contributing-data.md)
- [Cómo contribuir al proyecto](CONTRIBUTING.md)
- [Política de seguridad](SECURITY.md)
- [Despliegue y releases](docs/deployment.md)
- [Sistema de diseño](docs/design-system.md)
- [QA, accesibilidad y rendimiento](docs/qa.md)
- ADRs: [estático primero](docs/adr/0001-static-first.md), [scoring de dos ejes](docs/adr/0002-two-axis-scoring.md), [separación demo sintética](docs/adr/0003-synthetic-demo-separation.md)

## Estado del proyecto y alcance del MVP

El MVP (Olas 1–3) cierra con la demo pública sintética, el pipeline de datos reproducible, el visor estático y offline, y la gobernanza editorial y de seguridad documentada. **Fuera de alcance del MVP:**

- publicación de datos reales en `data/` (requiere antes piloto, canal de rectificación/derecho de respuesta, doble revisión y política editorial operativa);
- portal de aportes, cuentas, formularios o edición en vivo (las propuestas van por issues/PR de GitHub);
- flujo formal de respuesta, rectificación y retirada (documentado como requisito de entrada, no implementado);
- pre-renderizado SEO por ficha y vistas previas sociales, PWA, notificaciones o comentarios;
- scoring de organizaciones, modelo probabilístico o rankings por exposición de entorno;
- verificación automática de fuentes, pentest externo o certificaciones de seguridad.

Las limitaciones y riesgos residuales conocidos (protección de rama pendiente de configurar en GitHub, maintainer único, dependencia de GitHub, HTML offline sin CSP, entre otros) están detallados con honestidad en [docs/threat-model.md](docs/threat-model.md).

## Licencias

- **Código:** [AGPL-3.0-only](LICENSE).
- **Datos originales del observatorio:** [CC BY-SA 4.0](DATA-LICENSE.md).
- Las fuentes externas enlazadas conservan sus propios derechos; no se copian íntegramente sin licencia compatible.

Las contribuciones de código se aceptan bajo AGPL-3.0-only y las de datos originales bajo CC BY-SA 4.0; consulta [CONTRIBUTING.md](CONTRIBUTING.md) y [docs/contributing-data.md](docs/contributing-data.md).
