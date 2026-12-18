# Cómo contribuir a ACO

Gracias por tu interés en ACO — Observatorio Anticorrupción. Este documento cubre las contribuciones de **código, documentación y configuración**. Para proponer o corregir **datos**, consulta la [guía para contribuir datos](docs/contributing-data.md) y la [política editorial](docs/editorial-policy.md).

## Antes de empezar

- Lee el [README](README.md), la [metodología](docs/methodology.md), los [contratos de datos y artefactos](docs/contracts/data-model.md) y los [ADRs](docs/adr/0001-static-first.md).
- Respeta los principios del proyecto: dos ejes nunca presentados como probabilidad, presunción de inocencia, evidencia trazable, sitio estático/offline sin backend ni analytics ni CDNs, demo sintética separada de datos reales.
- Para vulnerabilidades de seguridad **no abras una issue pública**: sigue [SECURITY.md](SECURITY.md).
- Para dudas o propuestas grandes, abre primero una issue para acordar el enfoque antes de invertir tiempo en un PR extenso.

## Entorno

Requiere **Node 24** y **pnpm 12** (el repositorio fija `packageManager: pnpm@12.26.0` y `engines.node >=24`).

```bash
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` construye primero los artefactos de datos y levanta el visor con Vite.

## Flujo de trabajo

1. Haz un **fork** del repositorio y crea una rama desde `main` (`feat/...`, `fix/...`, `docs/...`, `ci/...`).
2. Mantén el cambio **pequeño y enfocado**; evita mezclar refactors con cambios funcionales o de datos.
3. Ejecuta las comprobaciones antes de abrir el PR:

```bash
pnpm install --frozen-lockfile
pnpm data:validate
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Si tu cambio afecta al export offline o a releases (Ola 3), ejecuta también `pnpm build:offline`, `pnpm release:prepare` y `pnpm test:offline` cuando estén disponibles en tu rama.

4. Abre un **pull request** contra `main` con:
   - resumen del problema y de la solución;
   - archivos o áreas afectadas y, si aplica, capturas de cambios visuales;
   - comandos ejecutados y resultado;
   - issues relacionadas (`Closes #…`) y notas de accesibilidad si tocas UI.
5. El PR pasa por CI y por revisión humana del maintainer (`@igormclven`) o de un revisor designado según `.github/CODEOWNERS`. Atiende los comentarios en la misma rama; no fuerces el merge.

## Convenciones de código y producto

- **TypeScript estricto** (`tsconfig.base.json`) y formato/lint con **Biome** (`pnpm lint`, `pnpm format`). No añadas reglas de estilo ad hoc.
- **Contratos primero:** `packages/schema` es la fuente de verdad de los registros y artefactos. Si cambias un esquema, actualiza `docs/contracts/data-model.md` o `docs/contracts/artifacts.md`, regenera los JSON Schema con `pnpm --filter @aco/schema export:json-schema` y añade tests. Los contratos de la Ola 1 están congelados salvo cambio justificado y versionado.
- **Scoring versionado:** no cambies pesos, fórmulas, bandas ni agregación sin incrementar `METHODOLOGY_VERSION`, actualizar `docs/methodology.md` y rehacer los tests dorados. Un cambio de metodología es un PR propio.
- **Arquitectura estática:** nada de backend, login, cookies, analytics, telemetría, `localStorage`/`sessionStorage`, CDNs, fuentes remotas ni peticiones a dominios externos en runtime. Los datos del visor se consumen solo mediante `DatasetRepository` y los artefactos estáticos.
- **Seguridad:** React escapa el texto; no uses `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` ni `document.write`. Las URLs de fuentes se validan por schema (`http`/`https`); los enlaces externos con `target="_blank"` deben llevar `noopener noreferrer` (usa `LinkButton`, que lo añade automáticamente). No introduzcas secretos.
- **Accesibilidad:** mantén la semántica, el foco visible, la navegación por teclado, los textos alternativos y los contrastes definidos en `docs/design-system.md`. Los tests de UI y `@axe-core/playwright` forman parte del proyecto; no rompas la experiencia accesible del visor.
- **Tests:** añade o actualiza pruebas para cambios de lógica, contratos y UI. No elimines tests para “hacer pasar” CI.
- **Determinismo:** los builds de datos y el layout deben ser deterministas; no uses reloj, `Math.random` ni orden no estable en el pipeline.
- **Dependencias:** evita añadir dependencias nuevas sin justificarlo en la issue/PR; si se aceptan, que sean mínimas, con licencia compatible y sin CDNs. No actualices el lockfile manualmente.

## Commits y mensajes

- Commits claros y atómicos, en presente o estilo convencional como el historial del repo, por ejemplo `fix(web): corrige el foco del panel de nodo` o `docs: actualiza la guía de contribución`.
- Explica el **por qué** del cambio en el cuerpo cuando no sea obvio.
- No incluyas artefactos generados (`apps/web/public/artifacts/`, `dist/`, `release/`), secretos, `.env` ni ruido de formateo ajeno.

## Revisión y criterios de aceptación

Se valora que el PR:

- pase CI (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`) y, si aplica, CodeQL;
- respete contratos, ADRs y la metodología congelada;
- mantenga el sitio estático, offline y sin servicios externos en runtime;
- no rompa accesibilidad, rendimiento básico ni el modo embebido/offline;
- incluya documentación y tests proporcionales al cambio;
- declare si se usó asistencia de IA y haya sido revisado por una persona (la responsabilidad de la contribución es humana).

El maintainer puede pedir cambios, dividir el PR o rechazarlo si compromete la integridad editorial, la seguridad, la licencia o la accesibilidad. Las decisiones de merge corresponden al maintainer.

## Datos, gobernanza y seguridad

- Propuestas de datos, fuentes y correcciones: [docs/contributing-data.md](docs/contributing-data.md) y [docs/editorial-policy.md](docs/editorial-policy.md).
- El flujo de aportes y rectificación está fuera del MVP; por ahora se usan issues/PR y no se publican datos reales en `data/`.
- Modelo de amenazas y hardening: [docs/threat-model.md](docs/threat-model.md).
- Reporte de vulnerabilidades: [SECURITY.md](SECURITY.md).

## Licencias de las contribuciones

- Las contribuciones de **código** se aceptan bajo **AGPL-3.0-only** ([LICENSE](LICENSE)), en coherencia con la licencia del proyecto (inbound = outbound).
- Las contribuciones de **datos originales** del observatorio se aceptan bajo **CC BY-SA 4.0** ([DATA-LICENSE.md](DATA-LICENSE.md)).
- Las **fuentes externas** enlazadas conservan sus propios derechos; no envíes contenido de terceros sin permiso o licencia compatible.
- Al abrir un PR confirmas que tienes derecho a licenciar tu contribución bajo la licencia correspondiente. No hay CLA ni DCO formal actualmente.

## Convivencia

Participa con respeto y buena fe. No se toleran acoso, amenazas, discriminación, doxxing ni la publicación de datos personales sensibles. La corrección de errores con evidencia es bienvenida; la fabricación de fuentes o datos es motivo de rechazo.
