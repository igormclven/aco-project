# ADR 0001 — Estático primero, datos abiertos en JSON

- **Estado:** aceptada
- **Fecha:** 2026-12-18

## Contexto

El observatorio debe poder distribuirse sin login, sin backend y resistir la dependencia de un proveedor único. El volumen del MVP (≈1.000 personas y ≈5.000 relaciones) es pequeño para un build, pero grande para editar datos a mano dentro del código del visor.

## Decisión

1. Los datos canónicos son archivos JSON por registro, validados en build, separados del código del visor.
2. El build genera artefactos estáticos: grafo con layout precalculado, perfiles, índice de búsqueda, fuentes y fichas. El visor no ejecuta scoring ni consulta bases de datos.
3. La app es una SPA con `HashRouter` y `base: "./"`, de modo que el mismo build funcione en cualquier subruta, hosting estático o archivo local.
4. El repositorio `fixtures/demo/` nunca se mezcla con `data/`; el export offline embebe los artefactos en un HTML único.
5. Sin servicios externos en runtime: fuentes autoalojadas, sin analytics ni CDNs.

## Consecuencias

- El costo de hosting es cero y cualquier espejo puede reconstruir el sitio.
- No hay formularios ni escritura en vivo; los aportes entran por Git.
- SEO por ficha y vistas previas sociales quedan para una etapa posterior (pre-renderizado), sin cambiar el modelo de datos.
