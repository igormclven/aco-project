# Guía para contribuir datos

Esta guía explica cómo proponer altas, correcciones o retiradas de datos en ACO. En el MVP **no hay portal de aportes ni formulario web**: las propuestas se hacen mediante **issue o pull request** en GitHub. Antes de empezar, lee la [política editorial](editorial-policy.md), el [contrato de datos canónicos](contracts/data-model.md) y la [metodología de scoring](methodology.md).

> **Importante (estado del MVP):** `fixtures/demo/` es un dataset 100 % sintético generado de forma determinista y `data/` está vacío, reservado para datos reales. Durante el MVP no se aceptan datos reales en `data/`; el flujo descrito para datos reales se activará cuando existan el canal de rectificación, la doble revisión y la política de piloto. Cambios en la demo se hacen en el generador, no editando sus JSON a mano.

## 1. Estructura de un dataset

Tanto `fixtures/demo/` como el futuro `data/` tienen esta forma:

```text
<dataset>/
  dataset.json              Metadatos del dataset (obligatorio)
  persons/<id>.json         Personas
  organizations/<id>.json   Organizaciones
  cases/<id>.json           Casos y participaciones
  relationships/<id>.json   Relaciones entre personas u organizaciones
  sources/<id>.json         Fuentes
  signals/<id>.json         Señalamientos no verificados
```

- Cada archivo contiene **un único objeto JSON** con un registro.
- El nombre del archivo debe ser exactamente `<id>.json`.
- Los objetos son **estrictos**: cualquier campo desconocido invalida el registro. Los campos opcionales deben omitirse si no aplican (no usar `null`).
- Las colecciones ausentes se tratan como vacías, salvo `dataset.json`, que es obligatorio.
- Los IDs son opacos y estables: no se reutilizan ni se derivan del nombre visible.

| Registro     | Patrón de ID                    | Ejemplo             |
| ------------ | ------------------------------- | ------------------- |
| Persona      | `^per_[a-z0-9_]+$`              | `per_000123`        |
| Organización | `^org_[a-z0-9_]+$`              | `org_0042`          |
| Caso         | `^ACO-[A-Z]{2}-\d{4}-\d{4}$`    | `ACO-XX-2026-0007`  |
| Relación     | `^rel_[a-z0-9_]+$`              | `rel_000501`        |
| Fuente       | `^src_[a-z0-9_]+$`              | `src_000301`        |
| Señalamiento | `^sig_[a-z0-9_]+$`              | `sig_000012`        |
| Jurisdicción | `^[A-Z]{2,3}(-[A-Z0-9]{1,6})?$` | `XX`, `CO`, `ES-MD` |

La fuente de verdad del formato está en `packages/schema/src/records.ts` y `packages/schema/src/constants.ts`. Los JSON Schema para editores están en `packages/schema/json-schema/` (`dataset-meta.schema.json`, `source.schema.json`, `person.schema.json`, `organization.schema.json`, `case.schema.json`, `relationship.schema.json`, `signal.schema.json`) y se regeneran con `pnpm --filter @aco/schema export:json-schema` si cambia el esquema.

## 2. `dataset.json`

```json
{
  "schemaVersion": 1,
  "slug": "demo-xx",
  "title": "Título del dataset",
  "description": "Descripción editorial del alcance y la jurisdicción.",
  "synthetic": true,
  "jurisdiction": "XX",
  "asOf": "2026-12-18"
}
```

- `schemaVersion` debe ser `1`.
- `synthetic` distingue demo (`true`) de datos reales (`false`); nunca se mezclan.
- `jurisdiction` es la jurisdicción por defecto (en la demo, `XX`).
- `asOf` es la fecha de referencia para vigencia y para “actualizado al”; el scoring es determinista respecto a esta fecha.

## 3. Cómo añadir cada registro

Todos los registros incluyen un bloque `editorial` (ver sección 5). Los ejemplos siguientes son ilustrativos y deben adaptarse a las fuentes reales o al generador sintético.

### 3.1 Fuente (`sources/src_*.json`)

```json
{
  "id": "src_000301",
  "type": "court",
  "tier": "A",
  "title": "Resolución del caso",
  "publisher": "Tribunal competente",
  "url": "https://ejemplo.org/resolucion",
  "publishedAt": "2026-01-15",
  "retrievedAt": "2026-02-01",
  "jurisdiction": "XX",
  "notes": "Contexto breve opcional.",
  "editorial": {
    "reviewedBy": "nombre-de-la-persona-revisora",
    "reviewedAt": "2026-02-02",
    "method": "human",
    "adultsOnlyConfirmed": true
  }
}
```

- `type` ∈ `court`, `prosecution`, `audit`, `sanction_registry`, `official_gazette`, `legislature`, `media_investigation`, `media`, `social_media`, `other`.
- Tier máximo permitido por tipo:

| Tipo                                                                                    | Tier máximo |
| --------------------------------------------------------------------------------------- | ----------- |
| `court`, `prosecution`, `audit`, `sanction_registry`, `official_gazette`, `legislature` | `A`         |
| `media_investigation`, `media`                                                          | `B`         |
| `social_media`, `other`                                                                 | `C`         |

Una fuente puede declarar un tier **igual o peor** (menos confiable) que el máximo de su tipo, nunca mejor. El nivel debe reflejar la calidad real de la fuente para el hecho concreto.

- `url` solo `http:` o `https:` con hostname; el validador rechaza `javascript:`, `data:`, rutas relativas u otros esquemas.
- `publishedAt` y `retrievedAt` son fechas ISO `YYYY-MM-DD`.
- Registra la fuente **antes** de referenciarla desde otros registros.

### 3.2 Persona (`persons/per_*.json`)

```json
{
  "id": "per_000001",
  "fullName": "Nombre completo",
  "aliases": [],
  "jurisdiction": "XX",
  "publicRoles": [
    {
      "title": "Cargo público",
      "organizationId": "org_0042",
      "organizationName": "Nombre de la organización",
      "startYear": 2020,
      "endYear": 2024
    }
  ],
  "summary": "Resumen sobrio que explica el rol público y el justificante de inclusión.",
  "sourceIds": ["src_000301"],
  "editorial": {
    "reviewedBy": "nombre-de-la-persona-revisora",
    "reviewedAt": "2026-02-02",
    "method": "human",
    "adultsOnlyConfirmed": true
  }
}
```

- `sourceIds` ≥ 1 y todas las fuentes deben existir.
- `publicRoles[].organizationId`, si está, debe existir en `organizations/`.
- Solo personas adultas; sin datos sensibles innecesarios. Si no tiene caso propio, explica en `summary` el vínculo documentado que la convierte en nodo de contexto.
- Una persona puede no tener caso propio; su justificante es la fuente del vínculo que la conecta. No se usa para rankings de conducta.

### 3.3 Organización (`organizations/org_*.json`)

```json
{
  "id": "org_0042",
  "name": "Nombre de la organización",
  "kind": "company",
  "jurisdiction": "XX",
  "summary": "Descripción breve y función pública o privada pertinente.",
  "sourceIds": ["src_000301"],
  "editorial": {
    "reviewedBy": "nombre-de-la-persona-revisora",
    "reviewedAt": "2026-02-02",
    "method": "human",
    "adultsOnlyConfirmed": true
  }
}
```

- `kind` ∈ `company`, `public_body`, `political_party`, `ngo`, `other`.
- `sourceIds` ≥ 1. Las organizaciones no tienen índice de conducta propio en el MVP.

### 3.4 Caso (`cases/ACO-*.json`)

```json
{
  "id": "ACO-XX-2026-0001",
  "title": "Título del caso",
  "caseType": "criminal",
  "jurisdiction": "XX",
  "status": "investigation",
  "statusDate": "2026-01-10",
  "openedAt": "2025-11-20",
  "actType": "bribery",
  "severity": 3,
  "summary": "Resumen de los hechos y del estado procesal, con lenguaje de presunción de inocencia.",
  "sourceIds": ["src_000301"],
  "involvements": [
    {
      "personId": "per_000001",
      "role": "collaborator",
      "status": "investigation",
      "statusDate": "2026-01-10",
      "sourceIds": ["src_000301"],
      "notes": "Contexto opcional de la participación."
    }
  ],
  "editorial": {
    "reviewedBy": "nombre-de-la-persona-revisora",
    "reviewedAt": "2026-02-02",
    "method": "human",
    "adultsOnlyConfirmed": true
  }
}
```

- `caseType` ∈ `criminal`, `administrative`, `audit`, `disciplinary`, `other`.
- `actType` ∈ `bribery`, `embezzlement`, `public_procurement_fraud`, `influence_peddling`, `money_laundering`, `nepotism`, `conflict_of_interest`, `asset_concealment`, `abuse_of_function`, `other`.
- `status` ∈ `investigation`, `charges`, `trial`, `final_conviction`, `final_sanction`, `final_acquittal`, `dismissed`, `revoked`.
- `severity` es entero 1–5.
- `involvements` ≥ 1; `personId` debe existir, no repetirse en el mismo caso, y cada participación tiene su propio `role`, `status`, `statusDate` y `sourceIds`.
- **Regla A/B:** `case.sourceIds` y **cada** `involvements[].sourceIds` deben incluir al menos una fuente de tier A o B. Un caso solo con fuentes C es inválido.
- El `role` ∈ `organizer`, `perpetrator`, `collaborator`, `beneficiary` describe la participación atribuida; no sustituye la presunción de inocencia.
- El estado y la fecha de cada participación deben reflejar la situación de esa persona, que puede diferir del estado global del caso.

### 3.5 Relación (`relationships/rel_*.json`)

```json
{
  "id": "rel_000501",
  "fromId": "per_000001",
  "toId": "org_0042",
  "type": "director",
  "status": "active",
  "startDate": "2020-03-01",
  "endDate": "2024-01-15",
  "caseId": "ACO-XX-2026-0001",
  "summary": "Descripción breve del vínculo.",
  "sourceIds": ["src_000301"],
  "editorial": {
    "reviewedBy": "nombre-de-la-persona-revisora",
    "reviewedAt": "2026-02-02",
    "method": "human",
    "adultsOnlyConfirmed": true
  }
}
```

- `fromId` y `toId` son personas u organizaciones existentes y distintos entre sí (`fromId !== toId`).
- `status` ∈ `active`, `ended`, `disputed`; `type` ∈ `spouse`, `parent`, `child`, `sibling`, `relative`, `business_partner`, `shareholder`, `director`, `employee`, `contractor`, `political_party`, `campaign`, `appointee`, `co_defendant`, `other`.
- `caseId`, si está, debe existir. `endDate >= startDate` si ambos existen.
- No puede haber dos relaciones con el mismo trío no ordenado `(min(fromId,toId), max(fromId,toId), type)`.
- `sourceIds` ≥ 1. Solo fuentes A/B generan exposición de entorno; una relación solo-C es válida pero no puntúa. Las relaciones con organizaciones no generan exposición para personas.

### 3.6 Señalamiento (`signals/sig_*.json`)

```json
{
  "id": "sig_000012",
  "targetId": "per_000001",
  "title": "Título del señalamiento no verificado",
  "description": "Descripción que deja claro que es un indicio no verificado y su origen.",
  "sourceIds": ["src_000301"],
  "editorial": {
    "reviewedBy": "nombre-de-la-persona-revisora",
    "reviewedAt": "2026-02-02",
    "method": "human",
    "adultsOnlyConfirmed": true
  }
}
```

- `targetId` es una persona u organización existente; `sourceIds` ≥ 1.
- Un señalamiento **no es un caso**: no crea aristas, no altera `conducta propia` ni `exposición de entorno`, y se muestra en un bloque separado con etiqueta visible.
- No se usa para justificar consecuencias ni se presenta como hecho. Si se verifica, se crea un caso con fuentes A/B.

## 4. Reglas de oro

1. **Sin fuente no hay registro.** `sourceIds` no vacío en personas, organizaciones, casos, relaciones y señalamientos; cada fuente debe existir, tener URL válida y metadatos verificados.
2. **Casos y participaciones exigen fuente A/B.** Un caso no puede sostenerse solo en redes sociales o sospechas.
3. **Respeta el tier máximo por tipo** y no infles el nivel de una fuente.
4. **Fechas ISO válidas** (`YYYY-MM-DD`) y estado procesal actualizado con su `statusDate`.
5. **Objetos estrictos:** no añadas campos que no estén en el contrato. Omite opcionales vacíos.
6. **IDs y nombres de archivo** según patrón; no reutilices IDs ni los derives del nombre.
7. **Sin menores, sin datos sensibles innecesarios.** `adultsOnlyConfirmed: true` en producción; nada de direcciones, documentos, salud o vida privada no pertinente.
8. **No mezcles demo y real.** `fixtures/demo/` es 100 % sintético; `data/` es para el futuro piloto real. Un registro real nunca va en la demo.
9. **Lenguaje de presunción de inocencia:** no afirmes “corrupto” sin condena firme; usa los estados y etiquetas de la política editorial.
10. **No edites artefactos derivados.** `apps/web/public/artifacts/` (ignorado por Git), perfiles, grafo, búsqueda y fichas se generan con el build. Tampoco edites a mano `fixtures/demo/`: se regenera desde `packages/data-kit/src/synthetic/`.
11. **No cambies el scoring en un PR de datos.** Pesos, fórmulas o bandas requieren PR propio, nueva versión de metodología, actualización de `docs/methodology.md` y tests dorados.

## 5. `editorial` en producción frente a demo

| Campo                           | Demo (`dataset.synthetic: true`)                         | Producción (`dataset.synthetic: false`)           |
| ------------------------------- | -------------------------------------------------------- | ------------------------------------------------- |
| `editorial.method`              | Obligatorio `"synthetic"` en **todos** los registros     | Obligatorio `"human"` en **todos** los registros  |
| `editorial.adultsOnlyConfirmed` | `true` en el generador                                   | Obligatorio `true` en todos los registros         |
| `editorial.reviewedBy`          | Responsable del generador (p. ej. `synthetic-generator`) | Persona humana que revisó; nunca una IA           |
| `editorial.reviewedAt`          | Fecha ISO de la generación/revisión                      | Fecha ISO de la revisión humana                   |
| `editorial.notes`               | Opcional                                                 | Opcional; útil para incidencias o rectificaciones |

El validador comprueba estas reglas. Si en producción falta `method: "human"` o `adultsOnlyConfirmed: true`, o si en demo aparece un registro humano, el build falla y no escribe artefactos.

## 6. Comandos útiles

Requiere Node 24 y pnpm 12. Desde la raíz del repositorio:

```bash
pnpm install --frozen-lockfile

# Validar el fixture demo (personas, organizaciones, casos, relaciones, fuentes, señalamientos)
pnpm data:validate

# Validar otro dataset (por ejemplo, data/ cuando esté activo)
pnpm --filter @aco/data-kit exec tsx src/cli.ts validate --dataset data

# Regenerar fixtures/demo tras cambiar el generador sintético (no editar el fixture a mano)
pnpm --filter @aco/data-kit generate:demo

# Construir datos + visor (valida, puntúa, layout y artefactos en apps/web/public/artifacts)
pnpm build
pnpm data:build

# Construir un dataset concreto y escribir artefactos
pnpm --filter @aco/data-kit exec tsx src/cli.ts build --dataset data --out apps/web/public/artifacts

# Regenerar JSON Schema si cambias los esquemas de packages/schema
pnpm --filter @aco/schema export:json-schema

# Comprobaciones de calidad
pnpm lint
pnpm typecheck
pnpm test
pnpm dev
```

Las rutas relativas de `--dataset` y `--out` se resuelven contra la raíz del repositorio (donde está `pnpm-workspace.yaml`); las absolutas se usan tal cual. Códigos de salida del CLI: `0` éxito, `1` dataset inválido o error de ejecución, `2` error de argumentos. `validate` lista los problemas con archivo/ID legible; el `build` no escribe nada si hay errores.

## 7. Checklist para PRs de datos

- [ ] El PR tiene un alcance claro y cita el issue relacionado.
- [ ] Cada registro nuevo o modificado cumple el esquema estricto y el nombre de archivo `<id>.json`.
- [ ] Todas las referencias (`sourceIds`, `personId`, `organizationId`, `caseId`, `fromId`, `toId`, `targetId`) existen.
- [ ] Cada persona, organización, caso, relación y señalamiento tiene al menos una fuente; cada caso y cada participación incluyen al menos una fuente A/B.
- [ ] Preferí fuente primaria/oficial para hechos graves; verifiqué URL, editor, fecha y tier; registré `retrievedAt` cuando aplica.
- [ ] No hay menores ni datos sensibles innecesarios; `adultsOnlyConfirmed` es `true` en producción.
- [ ] El lenguaje respeta la presunción de inocencia, los estados legales y la separación de señalamientos; nada de “probabilidad de corrupción”.
- [ ] No se mezclan demo y datos reales; `fixtures/demo/` no contiene información real.
- [ ] El bloque `editorial` es correcto (`synthetic` en demo; `human` + `adultsOnlyConfirmed: true` en producción) y `reviewedBy` corresponde a una persona humana.
- [ ] No se editaron artefactos derivados ni `fixtures/demo/` a mano (si es demo, se actualizó el generador y se regeneró).
- [ ] No se cambió el scoring ni la metodología en este PR.
- [ ] Pasan `pnpm data:validate`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build` (o se indica por qué alguno no aplica).

## 8. Revisión, merge y qué queda fuera del MVP

1. El PR entra en revisión del maintainer (`@igormclven`) o de un revisor designado. CI ejecuta validación, lint, tipos, tests y build.
2. La revisión humana comprueba lo que el validador no puede: existencia y contenido real de las fuentes, interés público, redacción, ausencia de menores/datos sensibles, conflicto de interés y, en casos graves, doble verificación.
3. Si hay cambios solicitados, se corrigen en la misma rama. La aprobación final y el merge corresponden al maintainer; no se hace merge directo a `main`. Los registros aprobados quedan con `reviewedBy`/`reviewedAt` del revisor humano.
4. Si un registro debe corregirse o retirarse tras su publicación, se tramita mediante PR con evidencia y según la sección de rectificación de la [política editorial](editorial-policy.md).

**Fuera del MVP:** portal de aportes o formularios, cuentas de usuario, envío directo de datos, edición en vivo, automatización de la verificación de fuentes, flujo formal de rectificación/derecho de respuesta y publicación de datos reales en `data/`. Hasta que existan esos requisitos, las propuestas se canalizan por issues/PR y el sitio público sigue usando solo la demo sintética.

Para dudas de seguridad, no uses issues públicos: consulta [SECURITY.md](../SECURITY.md). Para contribuir código, consulta [CONTRIBUTING.md](../CONTRIBUTING.md).
