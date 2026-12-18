# ACO — Observatorio Anticorrupción

Observatorio ciudadano de corrupción con enfoque de datos abiertos: un grafo navegable de personas, organizaciones, casos y vínculos, construido a partir de archivos JSON versionados en Git. Todo el sitio es estático, no requiere login ni backend y puede distribuirse como release offline.

> **Versión en desarrollo.** El conjunto de datos público del MVP es completamente sintético. Cualquier parecido con personas o hechos reales es coincidencia.

## Principios

- **Dos ejes separados:** `conducta propia` (casos, investigaciones y sanciones de la persona) y `exposición de entorno` (vínculos documentados). Ningún eje se presenta como probabilidad de corrupción.
- **Todo con justificante:** cada registro y cada relación exige fuentes verificables. Los señalamientos no verificados se muestran aparte y no puntúan.
- **Presunción de inocencia:** una investigación o acusación pesa poco y se etiqueta como en curso; una absolución, archivo o revocatoria suma cero.
- **Estático y replicable:** JSON canónicos, build determinista, sin analytics ni servicios externos en runtime.

## Estructura del monorepo

```text
apps/web/              Visor estático (Vite + React + Sigma.js)
packages/schema/       Esquemas Zod, tipos y JSON Schema
packages/scoring/      Motor de scoring explicable y versionado
packages/data-kit/     Validación, build de artefactos, índice y layout
fixtures/demo/         Dataset sintético de demostración
data/                  Dataset público real (vacío hasta el piloto)
docs/                  ADRs, contratos, metodología y gobernanza
```

## Desarrollo

Requiere Node 24 y pnpm 12.

```bash
pnpm install
pnpm dev
```

Los comandos definitivos de build, validación y pruebas se documentan en `docs/` a medida que avanzan las olas de implementación.

## Licencias

- Código: [AGPL-3.0-only](LICENSE).
- Datos originales del observatorio: [CC BY-SA 4.0](DATA-LICENSE.md). Las fuentes externas enlazadas conservan sus propios derechos.
