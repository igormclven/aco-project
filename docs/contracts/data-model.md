# Contrato de datos canónicos

Versión del contrato: **1** (`schemaVersion: 1`). Fuente de verdad en código: `packages/schema/src/`.
Los esquemas JSON para editores están en `packages/schema/json-schema/` y se regeneran con `pnpm --filter @aco/schema export:json-schema`.

## 1. Estructura del dataset

Un dataset es un directorio con esta forma:

```text
<dataset>/
  dataset.json
  persons/<id>.json
  organizations/<id>.json
  cases/<id>.json
  relationships/<id>.json
  sources/<id>.json
  signals/<id>.json
```

- `fixtures/demo/` es el dataset sintético de demostración.
- `data/` está reservado para el dataset público real (fuera del MVP).
- Cada archivo contiene **un único objeto JSON** correspondiente a un registro.
- El nombre del archivo debe ser exactamente `<id>.json`.
- Los objetos son estrictos: cualquier campo desconocido invalida el registro.
- El loader ordena cada colección por `id` ascendente antes de exponerla como `DatasetBundle`.
- `dataset.json` se valida con `DatasetMetaSchema`; el resto con su esquema de registro.

## 2. Identificadores

| Registro     | Patrón                          | Ejemplo             |
| ------------ | ------------------------------- | ------------------- |
| Persona      | `^per_[a-z0-9_]+$`              | `per_000123`        |
| Organización | `^org_[a-z0-9_]+$`              | `org_0042`          |
| Caso         | `^ACO-[A-Z]{2}-\d{4}-\d{4}$`    | `ACO-XX-2026-0007`  |
| Relación     | `^rel_[a-z0-9_]+$`              | `rel_000501`        |
| Fuente       | `^src_[a-z0-9_]+$`              | `src_000301`        |
| Señalamiento | `^sig_[a-z0-9_]+$`              | `sig_000012`        |
| Jurisdicción | `^[A-Z]{2,3}(-[A-Z0-9]{1,6})?$` | `XX`, `CO`, `ES-MD` |

Los IDs son opacos y estables: no se reutilizan ni se derivan del nombre visible. El código de caso `ACO-…` es además el identificador público estilo CVE.

## 3. Registros

### `dataset.json` — `DatasetMeta`

| Campo                  | Tipo         | Notas                                                                                                        |
| ---------------------- | ------------ | ------------------------------------------------------------------------------------------------------------ |
| `schemaVersion`        | `1`          | Debe ser exactamente `1`.                                                                                    |
| `slug`                 | string       | `^[a-z0-9]+(?:-[a-z0-9]+)*$`, p. ej. `demo-xx`.                                                              |
| `title`, `description` | string       | Texto editorial.                                                                                             |
| `synthetic`            | boolean      | `true` = demo sintética; `false` = datos reales.                                                             |
| `jurisdiction`         | jurisdicción | Jurisdicción por defecto del dataset (en demo, `XX`).                                                        |
| `asOf`                 | fecha ISO    | Fecha de referencia para vigencia y para “actualizado al”. El scoring es determinista respecto a esta fecha. |

### `sources/<id>.json` — `Source`

Campos: `id`, `type`, `tier` (`A` | `B` | `C`), `title`, `publisher`, `url` (solo `http:`/`https:`), `publishedAt`, `retrievedAt?`, `jurisdiction?`, `notes?`, `editorial`.

Cada tipo tiene un nivel máximo de confiabilidad. Una fuente **no puede declarar un nivel mejor que el máximo de su tipo** (sí puede degradarlo):

| `type`                                                                                  | Nivel máximo |
| --------------------------------------------------------------------------------------- | ------------ |
| `court`, `prosecution`, `audit`, `sanction_registry`, `official_gazette`, `legislature` | `A`          |
| `media_investigation`, `media`                                                          | `B`          |
| `social_media`, `other`                                                                 | `C`          |

La mejor fuente de una lista es la de mayor confiabilidad (`A` > `B` > `C`). El scoring usa la mejor fuente disponible en el registro correspondiente.

### `persons/<id>.json` — `Person`

Campos: `id`, `fullName`, `aliases[]`, `jurisdiction`, `publicRoles[]` (`title`, `organizationId?`, `organizationName?`, `startYear?`, `endYear?`), `summary`, `sourceIds[]` (≥ 1), `editorial`.

Una persona puede no tener ningún caso propio (nodo de contexto); su justificante es la fuente del vínculo que la conecta al entramado. No se almacenan datos sensibles innecesarios (documentos, direcciones, salud, etc.) ni se incluyen menores.

### `organizations/<id>.json` — `Organization`

Campos: `id`, `name`, `kind` (`company` | `public_body` | `political_party` | `ngo` | `other`), `jurisdiction`, `summary`, `sourceIds[]` (≥ 1), `editorial`. Las organizaciones no reciben índice de conducta propio en el MVP.

### `cases/<id>.json` — `Case`

Campos: `id`, `title`, `caseType` (`criminal` | `administrative` | `audit` | `disciplinary` | `other`), `jurisdiction`, `status`, `statusDate`, `openedAt?`, `actType`, `severity` (entero 1–5), `summary`, `sourceIds[]` (≥ 1), `involvements[]` (≥ 1), `editorial`.

`involvements[]` — `CaseInvolvement`:

| Campo         | Tipo                                                            | Notas                                                                                  |
| ------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `personId`    | persona                                                         | Debe existir y no repetirse dentro del mismo caso.                                     |
| `role`        | `organizer` \| `perpetrator` \| `collaborator` \| `beneficiary` | Rol atribuido en el caso.                                                              |
| `status`      | estado de caso                                                  | Estado que corresponde a **esa persona** en el caso (puede diferir del estado global). |
| `statusDate`  | fecha ISO                                                       | Fecha de la decisión o hito que corresponde a `status`.                                |
| `sourceIds[]` | fuentes                                                         | ≥ 1; debe incluir al menos una fuente de nivel A o B.                                  |
| `notes?`      | string                                                          | Contexto breve opcional.                                                               |

Estados de caso (`status`): `investigation`, `charges`, `trial`, `final_conviction`, `final_sanction`, `final_acquittal`, `dismissed`, `revoked`.

Tipos de acto (`actType`): `bribery`, `embezzlement`, `public_procurement_fraud`, `influence_peddling`, `money_laundering`, `nepotism`, `conflict_of_interest`, `asset_concealment`, `abuse_of_function`, `other`.

### `relationships/<id>.json` — `Relationship`

Campos: `id`, `fromId`, `toId` (persona u organización), `type`, `status` (`active` | `ended` | `disputed`), `startDate?`, `endDate?`, `caseId?`, `summary?`, `sourceIds[]` (≥ 1), `editorial`.

Tipos y familia:

| Familia     | Tipos                                                                   |
| ----------- | ----------------------------------------------------------------------- |
| `family`    | `spouse`, `parent`, `child`, `sibling`, `relative`                      |
| `business`  | `business_partner`, `shareholder`, `director`, `employee`, `contractor` |
| `political` | `political_party`, `campaign`, `appointee`                              |
| `legal`     | `co_defendant`, `other`                                                 |

Reglas: `fromId !== toId`; ambos extremos existen; `caseId` existe si está presente; `endDate >= startDate` si ambos existen. No puede haber dos relaciones con el mismo trío `(min(fromId,toId), max(fromId,toId), type)`.

### `signals/<id>.json` — `Signal`

Campos: `id`, `targetId` (persona u organización), `title`, `description`, `sourceIds[]` (≥ 1), `editorial`.

Un señalamiento es un **indicio no verificado** (por ejemplo, una sospecha difundida en redes sociales). No es un caso, no crea aristas del grafo, no altera `conducta propia` ni `exposición de entorno` y la UI lo muestra siempre en un bloque separado con etiqueta visible.

### `editorial` — `Editorial` (presente en todos los registros)

| Campo                 | Tipo                   | Notas                                                      |
| --------------------- | ---------------------- | ---------------------------------------------------------- |
| `reviewedBy`          | string                 | Responsable de la revisión.                                |
| `reviewedAt`          | fecha ISO              | Fecha de revisión.                                         |
| `method`              | `human` \| `synthetic` | `human` en datos reales; `synthetic` en el generador demo. |
| `adultsOnlyConfirmed` | boolean                | Obligatorio en `true` en producción.                       |
| `notes?`              | string                 | Nota opcional.                                             |

## 4. Reglas de validación (schema + integridad)

Además de los esquemas por registro, `validate` debe comprobar:

1. **Referencias:** todo `sourceId`, `personId`, `organizationId`, `caseId`, `fromId`, `toId` y `targetId` existe en su colección. `publicRoles[].organizationId` existe si está presente.
2. **Archivos:** el nombre de cada archivo coincide con `<id>.json`; no hay IDs duplicados. Los directorios ausentes se tratan como colecciones vacías, salvo `dataset.json` que es obligatorio.
3. **Fuentes por caso:** `case.sourceIds` y cada `involvement.sourceIds` contienen al menos una fuente de nivel A o B. Un caso no puede sostenerse solo en fuentes C.
4. **Tiers:** `isSourceTierAllowed(source.type, source.tier)` es verdadero para cada fuente.
5. **Fechas:** todas las fechas son fechas de calendario ISO válidas; si una relación tiene `startDate` y `endDate`, `endDate >= startDate`.
6. **Relaciones:** `fromId !== toId`; unicidad del trío no ordenado `(min(fromId,toId), max(fromId,toId), type)`.
7. **Caso:** `involvements` no repite `personId`; cada persona referenciada existe.
8. **Modo sintético:**
   - Si `dataset.synthetic === true`, **todos** los registros deben tener `editorial.method === "synthetic"`. Mezclar registros humanos en la demo es un error.
   - Si `dataset.synthetic === false`, **todos** los registros deben tener `editorial.method === "human"` y `editorial.adultsOnlyConfirmed === true`. Un registro sin aprobación humana bloquea el build.
9. **URLs:** solo `http` o `https` con hostname; nunca `javascript:`, `data:` ni rutas relativas.

El comando `validate` debe devolver código de salida distinto de cero si hay errores y listar todos los problemas encontrados con ruta/ID legible.

## 5. Qué NO es responsabilidad del contrato

- Los pesos y fórmulas del scoring: ver `docs/methodology.md`.
- Los archivos derivados que produce el build: ver `docs/contracts/artifacts.md`.
- La verdad editorial de una fuente: la revisión humana es un acto del maintainer; el validador solo verifica forma, trazabilidad y reglas declaradas.
