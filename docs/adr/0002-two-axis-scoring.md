# ADR 0002 — Scoring de dos ejes, explicable y sin probabilidad

- **Estado:** aceptada
- **Fecha:** 2026-12-18

## Contexto

Un puntaje único que mezcle casos propios con vínculos familiares o comerciales convertiría una sospecha por asociación en una acusación de facto. Además, no existe una base estadística que permita llamar “probabilidad de corrupción” a un número calculado a partir de registros dispersos.

## Decisión

1. Cada persona tiene dos ejes separados: `conducta propia` y `exposición de entorno`. Nunca se suman ni se presentan como probabilidad.
2. `conducta propia` solo usa participaciones propias en casos, ponderadas por estado legal, rol, gravedad, calidad de fuente y vigencia.
3. Las investigaciones y acusaciones pesan poco y se etiquetan como en curso; absoluciones, archivos y revocatorias suman cero.
4. Solo fuentes A/B computan. Los señalamientos provenientes de redes o sospechas (C) se muestran aparte, no crean aristas y no puntúan.
5. `exposición de entorno` es un cálculo de un salto, no recursivo, con tope por vínculo y explicación vínculo por vínculo. Las organizaciones no reciben índice propio en el MVP.

## Consecuencias

- La metodología es auditable y versionada (`docs/methodology.md`); cada punto se puede rastrear hasta un caso, vínculo y fuente.
- Las bandas y los rankings de la UI deben tratar la exposición de entorno como contexto, no como calor de culpabilidad.
- Cambiar pesos o fórmulas exige nueva versión de metodología y tests dorados.
