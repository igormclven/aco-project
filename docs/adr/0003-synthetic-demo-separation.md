# ADR 0003 — Demo sintética separada y aprobación humana en producción

- **Estado:** aceptada
- **Fecha:** 2026-12-18

## Contexto

El MVP se desarrolla y publica con datos de ejemplo. Todo lo que entra al observatorio es público y con nombre, por lo que un registro real requiere responsabilidad editorial y trazabilidad de fuentes.

## Decisión

1. `fixtures/demo/` contiene un dataset 100% sintético, generado de forma determinista, con jurisdicción ficticia `XX` y banner permanente de “Datos sintéticos”.
2. `data/` está reservado para datos reales y no se puebla en el MVP.
3. El manifiesto `dataset.json` declara `synthetic`. En modo sintético todos los registros deben tener `editorial.method: "synthetic"`; en modo producción todos deben tener `method: "human"` y `adultsOnlyConfirmed: true`.
4. Cada persona, organización, caso, relación, fuente y señalamiento exige al menos una fuente (`sourceIds` no vacío). Los casos exigen al menos una fuente A/B en el caso y en cada participación.
5. Los señalamientos no verificados (fuentes C o sospechas) viven en `signals/`, se muestran en un bloque separado y nunca crean aristas ni puntúan.
6. Las personas sin caso propio pueden existir como nodos de contexto si un vínculo documentado las conecta al entramado; su eje propio es cero y no entran en rankings de conducta. Los menores quedan excluidos.

## Consecuencias

- El build de producción falla ante registros sin aprobación humana, sin fuentes o con señalamientos usados como si fueran casos.
- La UI debe distinguir de forma visible demo sintética, caso en curso, exoneración y señalamiento no verificado.
- El flujo de aportes, rectificación y derecho de respuesta queda fuera del MVP; se recomienda como requisito de entrada antes de publicar datos reales.
