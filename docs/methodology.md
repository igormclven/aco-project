# Metodología de scoring ACO v1.0.0

- **Versión:** `1.0.0` (`METHODOLOGY_VERSION` en `@aco/scoring`).
- **Estado:** congelada para la Ola 1. Cualquier cambio de pesos, bandas o fórmula exige incrementar la versión, actualizar este documento y rehacer los tests dorados.
- **Implementación:** `@aco/scoring` expone `METHODOLOGY_VERSION` y `scoreDataset(bundle: DatasetBundle): ScoringResult`. Es una función pura y determinista: no usa reloj, red, aleatoriedad ni estado global.

> ACO **no calcula una probabilidad de corrupción**. Calcula dos índices acotados, transparentes y explicables. Un número alto en `exposición de entorno` no significa que la persona sea corrupta: significa que su contexto documentado la acerca a casos o personas con conducta propia computable. Los dos ejes nunca se suman ni se presentan como una probabilidad.

## 1. Fecha de referencia y redondeo

- La fecha de referencia es `dataset.json → asOf` (`ScoringResult.referenceDate`). Un build repetido con el mismo dataset produce exactamente los mismos puntajes.
- `round4(x) = Math.round(x * 10000) / 10000`.
- Los factores se calculan con precisión de coma flotante y el **peso individual** se redondea con `round4` antes de agregar.
- La agregación saturante de un conjunto de pesos `w_i` es:

```text
score(weights) = weights.length === 0 ? 0 : Math.round(100 * (1 - Π(1 - w_i)))
```

Cada aporte adicional suma menos que el anterior y el resultado siempre queda en `0..100`. No se suman puntos linealmente.

## 2. Eje `conducta propia` (`ownConduct`)

Se construye con las participaciones de la persona en casos (`Case.involvements`). Los vínculos, los señalamientos y los casos de otras personas **nunca** influyen en este eje.

### 2.1 Factores por participación

Para cada participación `I` de la persona `P` en el caso `C`:

| Factor                    | Valor                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status` (`I.status`)     | `final_conviction`: 1.00 · `final_sanction`: 0.85 · `trial`: 0.40 · `charges`: 0.30 · `investigation`: 0.18 · `final_acquittal`, `dismissed`, `revoked`: 0.00 |
| `role` (`I.role`)         | `organizer`: 1.00 · `perpetrator`: 0.95 · `collaborator`: 0.75 · `beneficiary`: 0.70                                                                          |
| `severity` (`C.severity`) | 1: 0.35 · 2: 0.50 · 3: 0.68 · 4: 0.84 · 5: 1.00                                                                                                               |
| `source`                  | Mejor tier entre `I.sourceIds`: `A`: 1.00 · `B`: 0.65 · `C`: 0.00                                                                                             |
| `recency`                 | `0.60 + 0.40 × 2^(-ageYears / 10)`, con `ageYears = max(0, (asOf - I.statusDate) / 365.25)`                                                                   |

- `ageYears` se calcula con fechas UTC: `(Date.parse(asOf + "T00:00:00Z") - Date.parse(I.statusDate + "T00:00:00Z")) / (1000 × 60 × 60 × 24 × 365.25)`.
- La vigencia tiene un piso asintótico de 0.60: los hechos antiguos siguen contando, pero pesan menos que los recientes.
- Si `status === 0` o `source === 0`, la participación **no computa**: se incrementa `excludedCount` y no aparece en `contributions`. Los datos válidos no permiten participaciones solo con fuentes C, pero el motor debe manejar el caso igualmente.
- En caso contrario:

```text
rawWeight = status × role × severity × source × recency
weight    = round4(min(rawWeight, 0.85))
```

- Cada participación computable produce una `OwnConductContribution` con `caseId`, `role`, `status`, `statusDate`, `severity`, `sourceTier` (mejor tier de `I.sourceIds`), `ageYears`, `factors` y `weight`.

### 2.2 Agregación y resultado

- `contributions` se ordena por `weight` descendente y, en empate, por `caseId` ascendente.
- `score = score(weights)` (0 si no hay aportes).
- `dominantStatus` = `status` de la primera contribución; `"none"` si no hay contribuciones computables.
- `excludedCount` = número de participaciones de la persona con `status === 0` o `source === 0`.
- `band` según `score`:

| `band`     | Rango  |
| ---------- | ------ |
| `none`     | 0      |
| `low`      | 1–19   |
| `medium`   | 20–44  |
| `high`     | 45–69  |
| `critical` | 70–100 |

### 2.3 Ejemplos (asOf = 2026-12-18)

| Escenario                                                                     | Cálculo                              | Peso   | Score | Banda      |
| ----------------------------------------------------------------------------- | ------------------------------------ | ------ | ----- | ---------- |
| Condena firme, organizador, gravedad 5, fuente A, `statusDate` = asOf         | `min(0.85, 1 × 1 × 1 × 1 × 1)`       | 0.85   | 85    | `critical` |
| Sanción firme, organizador, gravedad 4, fuente A, `statusDate` = asOf         | `min(0.85, 0.85 × 1 × 0.84 × 1 × 1)` | 0.714  | 71    | `critical` |
| Acusación (`charges`), colaborador, gravedad 3, fuente B, `statusDate` = asOf | `0.30 × 0.75 × 0.68 × 0.65 × 1`      | 0.0995 | 10    | `low`      |
| Absolución firme                                                              | `status = 0` → excluida              | —      | 0     | `none`     |

## 3. Eje `exposición de entorno` (`networkExposure`)

Mide el contexto documentado de una persona a **un solo salto** de relaciones con fuentes A/B. No es recursivo, no usa el eje de entorno de terceros y no altera `conducta propia`.

Para cada persona `P` y cada relación `R`:

1. `P` debe ser uno de los extremos de `R` (`fromId` o `toId`). El otro extremo debe ser **otra persona** (`Q`). Si el otro extremo es una organización, la relación no genera aporte para nadie. Si ambos extremos son personas, la relación puede generar un aporte para cada una (evaluando la conducta propia del otro).
2. `source` = mejor tier entre `R.sourceIds`: `A`: 1.00 · `B`: 0.65 · `C`: 0.00. Si es C, no hay aporte.
3. `otherConduct = Q.ownConduct.score / 100`. Si `Q.ownConduct.score === 0`, no hay aporte.
4. `relationshipType` según la tabla siguiente.
5. `relationshipStatus` (`R.status`): `active`: 1.00 · `ended`: 0.50 · `disputed`: 0.50.
6. `rawWeight = relationshipType × otherConduct × source × relationshipStatus`; `weight = round4(min(rawWeight, 0.40))`.

| Tipo de relación   | `relationshipType` |
| ------------------ | ------------------ |
| `spouse`           | 0.80               |
| `business_partner` | 0.70               |
| `parent`           | 0.55               |
| `child`            | 0.55               |
| `shareholder`      | 0.55               |
| `director`         | 0.45               |
| `campaign`         | 0.45               |
| `appointee`        | 0.45               |
| `co_defendant`     | 0.45               |
| `sibling`          | 0.40               |
| `political_party`  | 0.35               |
| `contractor`       | 0.35               |
| `relative`         | 0.30               |
| `employee`         | 0.25               |
| `other`            | 0.15               |

Resultado:

- Cada aporte es una `NetworkExposureContribution` con `relationshipId`, `otherPersonId`, `relationshipType`, `relationshipStatus`, `sourceTier`, `otherScore`, `factors` y `weight`. Solo se incluyen aportes con `weight > 0`.
- `contributions` se ordena por `weight` descendente, luego `relationshipId` ascendente y luego `otherPersonId` ascendente.
- `score = score(weights)`.
- `band`:

| `band`   | Rango  |
| -------- | ------ |
| `none`   | 0      |
| `low`    | 1–19   |
| `medium` | 20–44  |
| `high`   | 45–100 |

Ejemplo (asOf = 2026-12-18): `P` es cónyuge (`spouse`, activa, fuente A) de `Q`, cuya conducta propia es 85. `rawWeight = 0.80 × 0.85 × 1 × 1 = 0.68` → tope 0.40 → contribución 0.40 → `score = 40` → banda `medium`.

## 4. Invariantes obligatorias (tests)

1. Persona sin casos ni vínculos computables: ambos ejes en 0, bandas `none`, contribuciones vacías.
2. Persona absuelta, archivada o revocada en todos sus casos: `ownConduct.score === 0`, `band === "none"`, `excludedCount` igual al número de participaciones excluidas.
3. Fuente C en una participación o en una relación: nunca produce aporte (`weight === 0`, no aparece en `contributions`).
4. Fuente C en un caso no es válida por contrato de datos; el motor igualmente la trata como aporte 0.
5. Un señalamiento (`Signal`) nunca cambia ningún eje.
6. La exposición de entorno de `Q` no afecta la de `P`: solo `Q.ownConduct.score` participa en el cálculo.
7. Relación con organización: no genera exposición para el extremo persona.
8. Relación con fuente C: no genera exposición.
9. Relación `ended` o `disputed`: factor 0.50.
10. `score` siempre es un entero entre 0 y 100; las bandas corresponden exactamente a los umbrales de este documento.
11. Dos ejecuciones con el mismo bundle producen resultados profundamente iguales (incluido el orden de `contributions` y de claves).
12. Los pesos individuales de `ownConduct` nunca superan 0.85 y los de `networkExposure` nunca superan 0.40.

## 5. Cambios de metodología

- Cambiar cualquier peso, umbral, fórmula, banda o regla de agregación requiere nueva versión semver de `METHODOLOGY_VERSION`, actualización de este documento y nuevos tests dorados.
- `manifest.json` y `profiles.json` registran la versión usada en cada build; la UI debe enlazar a esta metodología.
- La conversación sobre probabilidad estadística queda explícitamente fuera del alcance de la v1.
