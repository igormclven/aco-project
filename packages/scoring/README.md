# @aco/scoring

Motor puro y determinista de scoring de dos ejes para ACO (metodología **v1.0.0**,
congelada en [`docs/methodology.md`](../../docs/methodology.md)). No usa reloj del
sistema, red, aleatoriedad ni estado global, y no muta el bundle de entrada.

## API pública

```ts
import { METHODOLOGY_VERSION, scoreDataset } from "@aco/scoring";
import type { DatasetBundle, ScoringResult } from "@aco/schema";

const result: ScoringResult = scoreDataset(bundle);
// result.methodologyVersion === "1.0.0"
// result.referenceDate === bundle.meta.asOf
// result.profiles[personId] -> { personId, methodologyVersion, ownConduct, networkExposure }
```

- `METHODOLOGY_VERSION = "1.0.0"` (constante literal).
- `scoreDataset(bundle: DatasetBundle): ScoringResult` — calcula un `PersonProfile`
  por cada persona del bundle; `profiles` tiene las claves en orden ascendente de
  `personId`.
- Tablas y constantes exportadas:
  - `OWN_STATUS_FACTORS`, `OWN_ROLE_FACTORS`, `SEVERITY_FACTORS`, `SOURCE_TIER_FACTORS`
  - `RELATIONSHIP_TYPE_FACTORS`, `RELATIONSHIP_STATUS_FACTORS`
  - `RECENCY_FLOOR`, `RECENCY_RANGE`, `RECENCY_HALF_LIFE_YEARS`, `DAYS_PER_YEAR`
  - `OWN_WEIGHT_CAP` (`0.85`), `NETWORK_WEIGHT_CAP` (`0.40`)
  - `OWN_BAND_RANGES`, `EXPOSURE_BAND_RANGES`
- Helpers exportados:
  - `ownBandForScore(score)`, `exposureBandForScore(score)`
  - `aggregateWeights(weights)` — agregación saturante
    `Math.round(100 × (1 − Π(1 − wᵢ)))`, o `0` sin pesos
  - `round4(x)`, `computeAgeYears(statusDate, asOf)`, `recencyForAgeYears(ageYears)`
  - `compareIds(a, b)` — comparación lexicográfica determinista por unidades UTF-16

## Resumen de la metodología

- **`ownConduct` (conducta propia):** solo participaciones propias en casos
  (`Case.involvements`). Factores: estado de la participación, rol, gravedad del caso,
  mejor nivel de fuente entre `involvement.sourceIds` y vigencia respecto a
  `meta.asOf`. Peso individual `round4(min(rawWeight, 0.85))`; las participaciones con
  estado eximente o fuente C se excluyen y suman a `excludedCount`. Contribuciones
  ordenadas por `weight` descendente y `caseId` ascendente. `dominantStatus` es el
  estado de la primera contribución o `"none"`.
- **`networkExposure` (exposición de entorno):** solo relaciones persona–persona
  directas (un salto, no recursivo). El otro extremo aporta con su
  `ownConduct.score / 100`; las relaciones con organizaciones se ignoran. Mejor fuente
  A/B (C no aporta), factor por tipo y estado de relación, tope `0.40` y `round4`.
  Contribuciones ordenadas por `weight` descendente, `relationshipId` ascendente y
  `otherPersonId` ascendente.
- **`signals`:** nunca se usan para puntuar.
- **Bandas:** `none` 0; `low` 1–19; `medium` 20–44; `high` 45–69 (propia) o 45–100
  (entorno); `critical` 70–100 (solo propia).

## Invariantes garantizadas

1. Persona sin casos ni vínculos computables: ambos ejes en 0, bandas `none`,
   contribuciones vacías.
2. Absolución, archivo o revocatoria: aporte 0 y `excludedCount` incrementado.
3. Fuente C en participación o relación: nunca produce aporte.
4. Fuente C en caso/participación (inválida por contrato): tratada como aporte 0.
5. Los señalamientos (`Signal`) no cambian ningún eje.
6. La exposición de terceros no se propaga: solo cuenta su `ownConduct.score`.
7. Relaciones con organizaciones no generan exposición para personas.
8. Relación con fuente C no genera exposición.
9. Relaciones `ended`/`disputed` usan factor `0.50`.
10. Scores enteros en `0..100` con bandas según los umbrales documentados.
11. Determinismo total, orden estable de contribuciones y claves, sin mutar el bundle.
12. Topes por aporte: `0.85` en `ownConduct` y `0.40` en `networkExposure`.

## Tests

```bash
pnpm --filter @aco/scoring test
pnpm --filter @aco/scoring typecheck
```
