# Modelo de amenazas y seguridad de ACO

- **Versión:** 1.0
- **Fecha:** 2026-12-18
- **Alcance:** repositorio público `igormclven/aco-project`, pipeline de datos, visor web estático, workflows de CI y distribución del MVP (demo 100 % sintética).
- **Estado:** documento vivo. No es una auditoría externa ni una certificación de seguridad. Incluye el resumen de una auditoría interna de solo lectura sobre el código de la Ola 2 (ver sección 7).

Documentos relacionados: [política editorial](editorial-policy.md), [guía de contribución de datos](contributing-data.md), [metodología](methodology.md), [contrato de datos](contracts/data-model.md), [contrato de artefactos](contracts/artifacts.md), [SECURITY.md](../SECURITY.md) y [CONTRIBUTING.md](../CONTRIBUTING.md).

## 1. Activos a proteger

| Activo                                             | Por qué importa                                                                                                                                            | Impacto si se compromete                                                                 |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Integridad de los datos canónicos y artefactos** | El observatorio afirma hechos sobre personas y organizaciones; un registro falso o una fuente inventada daña a personas reales y destruye la credibilidad. | Difamación, falsedad documental, pérdida de confianza pública.                           |
| **Confianza pública y reputación editorial**       | ACO se presenta como observatorio cívico con evidencia trazable y presunción de inocencia.                                                                 | Pérdida de legitimidad, presión legal, abandono de usuarios y colaboradores.             |
| **Privacidad de lectores y colaboradores**         | Los lectores pueden estar investigando temas sensibles; no debe haber rastreo, perfilado ni fuga de datos de visitantes o colaboradores.                   | Vigilancia, exposición de fuentes o de personas vulnerables.                             |
| **Disponibilidad y distribución**                  | El sitio debe poder consultarse, espejarse y verificarse sin depender de un único proveedor en runtime.                                                    | Censura, bloqueo, desaparición del sitio o de sus datos.                                 |
| **Cuentas y cadena de suministro**                 | El repositorio, CI, dependencias y cuenta del maintainer son la vía de entrada para manipular el sitio o los datos.                                        | Publicación de código o datos maliciosos, robo de credenciales, suministro comprometido. |

## 2. Actores

- **Mantenedores y revisores:** personas con permisos de escritura o aprobación; son confiables pero pueden equivocarse, tener conflictos de interés o ser comprometidos.
- **Colaboradores:** proponen datos o código mediante issues/PR; pueden actuar de buena fe o introducir errores o contenido malicioso.
- **Adversarios políticos o económicos:** buscan desacreditar el proyecto, silenciar casos, presionar legalmente o introducir propaganda.
- **Sujetos señalados y terceros interesados:** pueden solicitar rectificaciones legítimas, presionar, acosar o intentar manipular registros.
- **Atacantes oportunistas:** buscan XSS, robo de cuentas, fraude en la cadena de suministro o vandalismo en el repositorio.
- **Proveedores e infraestructura:** GitHub (repositorio, Actions, Pages, Releases), registros npm/pnpm, proveedores de las fuentes externas enlazadas y hosts/espejos del sitio.

## 3. Límites de confianza

```text
[Propuesta por issue/PR] → [Revisión humana + CI] → [main]
                                                   │
                                                   ▼
                               [Build de datos: validate + scoring + layout]
                                                   │
                                                   ▼
                               [Artefactos estáticos / HTML offline / ZIP]
                                                   │
                                                   ▼
                               [GitHub Pages · Releases · espejos]
                                                   │
                                                   ▼
                               [Navegador del lector (sin backend)]
```

- **Repositorio/CI/GitHub:** se confía en la autenticación de GitHub, la revisión humana y los checks de CI. Un PR no revisado o una rama protegida incorrectamente rompen el límite.
- **Build:** transforma datos canónicos validados en artefactos estáticos. Se confía en el código del pipeline (`packages/schema`, `packages/scoring`, `packages/data-kit`) y en el lockfile congelado; un cambio malicioso en el pipeline puede fabricar artefactos "válidos" para el schema.
- **Navegador:** se confía en el aislamiento del navegador y en React para escapar texto. Los artefactos publicados se tratan como datos de confianza (se validan en build, no en runtime).
- **Hosting/espejos:** GitHub Pages y los espejos sirven archivos estáticos. Si el hosting se compromete, puede alterar el contenido mostrado; los checksums de release permiten detectar alteraciones del paquete, no de una página servida en vivo.
- **Datos:** los JSON canónicos son la fuente de verdad; las fuentes externas son no confiables en contenido y disponibilidad (se enlazan, no se ejecutan).

## 4. Amenazas y mitigaciones actuales

### (a) Integridad editorial

**Amenazas:** registros falsos o inventados; fuentes inexistentes, inventadas o mal clasificadas; ediciones sin revisión; mezcla de demo sintética con datos reales; inclusión de menores o datos sensibles; redacción que afirma culpabilidad sin condena firme; señalamientos presentados como casos.

**Mitigaciones actuales:**

- **Esquema estricto y contratos congelados:** `z.strictObject` en `packages/schema/src/records.ts` rechaza campos desconocidos; patrones de IDs, fechas ISO y URLs `http(s)` validadas en `isHttpUrl` (`packages/schema/src/records.ts:25-32`); contratos en [docs/contracts/data-model.md](contracts/data-model.md) y [docs/contracts/artifacts.md](contracts/artifacts.md).
- **Validación de integridad (`packages/data-kit/src/validate.ts`):** referencias existentes, nombre de archivo `<id>.json`, IDs duplicados, tiers permitidos por tipo de fuente, al menos una fuente A/B en cada caso y en cada participación, fechas y rangos, unicidad de relaciones, `adultsOnlyConfirmed`.
- **Separación demo/real forzada por validador:** si `dataset.synthetic === true`, todos los registros deben tener `editorial.method: "synthetic"`; si es `false`, todos deben tener `method: "human"` y `adultsOnlyConfirmed: true`. El build falla y no escribe artefactos si hay errores.
- **Fuentes obligatorias:** `sourceIds` no vacío en personas, organizaciones, casos, relaciones y señalamientos; cada fuente exige URL, editor, fecha y `editorial`.
- **Revisión humana y flujo editorial:** [política editorial](editorial-policy.md) con revisión por maintainer, prohibición de que la IA apruebe, conflicto de interés, doble verificación recomendada para casos graves y prohibición de editar artefactos derivados.
- **Señalamientos aislados:** `signals/` se muestran en bloque separado, no crean aristas ni puntúan (`packages/scoring` los ignora; tests de invariantes).
- **CI:** `.github/workflows/ci.yml` ejecuta `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build` en cada PR y push a `main`.
- **Demo sintética:** `fixtures/demo/` se genera de forma determinista (seed 42, jurisdicción `XX`, URLs `https://example.invalid/...`); no se edita a mano.

**Riesgo residual:** la verificación de que una fuente existe, dice lo que se afirma y es de nivel correcto es humana; el validador solo comprueba forma y trazabilidad. Un revisor comprometido o descuidado puede aprobar un registro falso.

### (b) XSS e inyección en el visor

**Amenazas:** ejecución de scripts a través de campos de texto, URLs de fuentes, enlaces externos, parámetros de ruta o artefactos manipulados; tabnabbing; inyección de HTML/JS en resúmenes o notas.

**Mitigaciones actuales:**

- **React con escapado automático:** no hay `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval`, `new Function` ni `document.write` en `apps/web/src`, `packages` ni `.github` (auditoría de la sección 7).
- **Sin HTML crudo:** todos los campos editoriales (nombres, resúmenes, notas, títulos de fuente) se renderizan como nodos de texto de React.
- **URLs restringidas por schema:** solo `http:` y `https:` con hostname (`isHttpUrl`), nunca `javascript:`, `data:` ni rutas relativas. La URL externa solo se convierte en enlace clicable en la ficha de fuente cuando el dataset es de producción (`synthetic === false`, `apps/web/src/features/entities/pages/SourcePage.tsx:202-228`); en la demo sintética se muestra como texto no clicable.
- **Enlaces externos seguros:** `LinkButton` añade automáticamente `noopener noreferrer` cuando `target="_blank"` (`apps/web/src/components/ui/Button.tsx:87-98`) y la ficha de fuente lo declara explícitamente (`SourcePage.tsx:218-222`). No se usa `window.open` ni se insertan `href` sin pasar por `LinkButton` o constantes del código.
- **Sin privilegios en runtime:** no hay backend, cookies de sesión, login ni `localStorage`/`sessionStorage` que robar.
- **CSP en build de producción (Ola 3):** otra rama de la Ola 3 añade una CSP estricta al build web de producción (no en desarrollo ni en el HTML offline). No está presente en esta rama; se verificará al integrar la ola.

**Riesgo residual:** los artefactos no se revalidan con Zod en runtime; si el hosting o un espejo sirven JSON alterado, el visor lo renderiza como texto escapado (sin XSS) pero podría mostrar datos falsos. El HTML offline no lleva CSP (ver riesgo residual 6 en la sección 5).

### (c) Cadena de suministro

**Amenazas:** dependencias comprometidas o con vulnerabilidades conocidas; lockfile manipulado; actions maliciosas o sin fijar; permisos excesivos del token de Actions; secretos filtrados; PR maliciosos desde forks.

**Mitigaciones actuales:**

- **Lockfile congelado:** `pnpm-lock.yaml` versionado; CI instala con `pnpm install --frozen-lockfile`; `packageManager: pnpm@12.26.0` y `engines.node >=24`. El lockfile no contiene dependencias por URL git/tarball (auditoría).
- **Rangos con lockfile:** `package.json` usa rangos semver, pero la resolución efectiva queda fijada por el lockfile; los cambios de dependencias se revisan en PR.
- **Dependabot:** `.github/dependabot.yml` (versión 2) propone actualizaciones semanales de `npm` y `github-actions`, con límite de PRs y agrupación de parches/menores.
- **CodeQL:** `.github/workflows/codeql.yml` analiza `javascript-typescript` en push a `main`, PR y semanalmente, con permisos mínimos (`contents: read` global y `security-events: write` solo en el job).
- **Permisos mínimos en workflows:** `ci.yml` declara `permissions: contents: read`, no usa secretos, usa `pull_request` (no `pull_request_target`), `actions/checkout@v4`, `pnpm/action-setup@v4` y `actions/setup-node@v4`.
- **Revisión de PR y CODEOWNERS:** `.github/CODEOWNERS` asigna `* @igormclven` y reglas para `data/`, `fixtures/demo/`, `packages/schema`, `packages/scoring`, `docs/` y `.github/`.
- **Auditoría de dependencias:** `pnpm audit --prod --audit-level high` no reportó vulnerabilidades conocidas el 2026-12-18 (ver sección 7).

**Riesgo residual:** las actions están fijadas a etiquetas mayores (`@v4`, `@v3`), no a un SHA completo; se mitiga con Dependabot y usando solo actions oficiales de GitHub. El análisis de vulnerabilidades depende de la base de datos de npm y del momento de la consulta. No hay SBOM ni firma de artefactos.

### (d) Privacidad de los lectores

**Amenazas:** rastreo de lectores, peticiones a terceros que revelen IP o intereses de lectura, fuga de datos de colaboradores, telemetría oculta.

**Mitigaciones actuales:**

- **Arquitectura sin backend:** sitio estático sin login, sin cuentas, sin base de datos, sin cookies ni almacenamiento local (`localStorage`/`sessionStorage` no aparecen en el código).
- **Sin analytics ni telemetría:** no hay scripts de Google Analytics, Plausible, Umami, PostHog ni similares; el despliegue no inyecta ninguno.
- **Sin CDNs ni recursos remotos:** fuentes autoalojadas con `@fontsource-variable/*`; assets empaquetados en el build; `base: "./"`; no hay `<link>` ni `<script>` externos.
- **Datos relativos o embebidos:** el repositorio de artefactos hace `fetch` de `artifacts/<ruta>` contra `document.baseURI` (mismo origen) o lee `globalThis.__ACO_EMBEDDED_ARTIFACTS__` en modo offline (`apps/web/src/data/repository.ts:129-162`); no hay peticiones a dominios externos.
- **Enlaces externos solo bajo acción del usuario:** las URLs de fuentes solo se abren si el lector hace clic (y en producción); el sitio no las precarga ni las consulta.
- **Modo offline:** el HTML único embebido funciona sin red.

**Riesgo residual:** al hacer clic en una fuente externa o en enlaces a GitHub, el lector pasa a un tercero con sus propias políticas de privacidad. El hosting (GitHub Pages) registra metadatos técnicos de acceso según sus términos, fuera del control de ACO.

### (e) Censura, takedown y disponibilidad

**Amenazas:** bloqueo o caída de GitHub/GitHub Pages; eliminación del repositorio o de la cuenta; presión para retirar contenido; DDoS al hosting; pérdida de datos por error humano.

**Mitigaciones actuales:**

- **Sitio estático portable:** cualquier copia de `apps/web/dist/` puede servirse desde cualquier hosting estático o subruta; `HashRouter` y `base: "./"` evitan dependencias de reescritura de servidor.
- **Distribución offline (Ola 3):** `pnpm build:offline` genera un HTML único con todos los artefactos embebidos; `pnpm release:prepare` empaqueta el HTML offline, el ZIP estático, `SHA256SUMS`, `release-manifest.json` y un LEEME en `release/`; los tags `v*` publican una GitHub Release con esos archivos y `deploy.yml` publica GitHub Pages desde `main`. La guía operativa estará en [docs/deployment.md](deployment.md) (Ola 3).
- **Build determinista y auditable:** JSON canónicos en Git, sin timestamps de build, `buildId` SHA-256 determinista; cualquiera puede reconstruir el sitio.
- **Datos abiertos:** los datos originales están en el repo bajo CC BY-SA 4.0, lo que facilita copias y espejos legítimos.
- **Sin proveedor único en runtime:** no hay servicios externos ni APIs de terceros necesarias para ver el sitio.

**Riesgo residual:** GitHub sigue siendo un punto único de dependencia para el repositorio, Issues/PRs, Actions, Pages y Releases; la cuenta del maintainer y el acceso a GitHub son críticos. Los enlaces a fuentes externas pueden romperse o desaparecer (link rot). No hay espejos automáticos ni réplica fuera de GitHub configurada.

### (f) Presión legal y editorial

**Amenazas:** demandas, amenazas, campañas de descrédito o solicitudes de retirada; afirmaciones interpretadas como acusaciones de hecho; represalias contra colaboradores.

**Mitigaciones actuales:**

- **Política editorial:** [docs/editorial-policy.md](editorial-policy.md) con criterios de interés público, presunción de inocencia, fuentes A/B/C, lenguaje tasado, separación de señalamientos y reglas de rectificación propuestas.
- **Evidencia trazable y estados explícitos:** cada caso y participación tiene fuente A/B; los estados legales (`investigation`, `charges`, `trial`, `final_conviction`, `final_sanction`, `final_acquittal`, `dismissed`, `revoked`) se muestran con etiquetas; absolución/archivo/revocatoria suman cero.
- **Dos ejes nunca probabilidad:** la metodología y la UI separan `conducta propia` de `exposición de entorno`; no hay ranking por entorno.
- **Auditoría Git:** cada cambio de datos queda en el historial del repositorio y los PRs; no se editan artefactos derivados.
- **Demo sintética:** el MVP no contiene afirmaciones sobre personas reales, lo que elimina el riesgo legal del contenido publicado actualmente.

**Riesgo residual:** no existe aún un canal ni procedimiento operativo de rectificación/derecho de respuesta (está fuera del MVP y es requisito antes de publicar datos reales). No hay entidad legal, asesoría jurídica ni contacto formal. Un maintainer único tiene capacidad limitada de respuesta ante presión legal o mediática.

### (g) Cuentas de mantenedores

**Amenazas:** robo o toma de control de la cuenta de GitHub del maintainer, fuerza bruta, phishing, token filtrado, PR aprobado por error, acción maliciosa con permisos de escritura.

**Mitigaciones actuales:**

- **Sin secretos en el repositorio:** no hay `.env`, claves ni tokens; `ci.yml` no usa `secrets.`; `.gitignore` excluye `.env` y `.env.*`.
- **Permisos mínimos en CI:** `contents: read`; CodeQL añade `security-events: write` solo en su job; no se usa `pull_request_target`.
- **CODEOWNERS y revisión humana:** cualquier cambio requiere revisión del maintainer; las contribuciones externas entran por PR desde forks.
- **Dependencias y acciones oficiales:** se usan actions oficiales de GitHub y Dependabot para mantenerlas al día.

**Riesgo residual:** no consta que estén configuradas aún la autenticación de dos factores, la protección de rama, la revisión obligatoria de CODEOWNERS, el secret scanning con push protection ni Private Vulnerability Reporting (ver checklist en la sección 6). El proyecto depende de una sola persona; la recuperación de cuenta y la continuidad no están formalizadas.

## 5. Riesgos residuales y brechas actuales

Los siguientes puntos son brechas conocidas y honestas, no afirmaciones de que el hardening esté ya activo:

1. **Protección de rama no configurada aún.** No hay evidencia en el repositorio de que `main` exija PR, revisiones, CODEOWNERS ni checks de CI; se recomienda configurarlo en GitHub (sección 6). Hasta entonces, la disciplina de revisión depende del maintainer.
2. **Maintainer único.** No hay segundo revisor ni plan de continuidad; es un riesgo de disponibilidad, conflicto de interés y cadena de custodia. Antes de datos reales se requiere al menos un segundo revisor independiente.
3. **Sin derecho de respuesta ni canal de rectificación operativo en el MVP.** Está documentado como requisito de entrada del piloto en la política editorial; no existe aún correo, formulario ni registro público de rectificaciones.
4. **Sin entidad legal ni contacto formal.** El proyecto es cívico y personal; no hay persona jurídica, asesoría legal ni canal oficial distinto de GitHub.
5. **Dependencia de GitHub.** Repositorio, Issues/PRs, Actions, Pages y Releases dependen de GitHub; un bloqueo de cuenta o de la plataforma afecta la disponibilidad y la cadena de contribución. El sitio y los datos son portables, pero no hay espejos automáticos.
6. **HTML offline sin CSP.** El export offline (Ola 3) embebe todo en un único HTML; la CSP estricta se aplica al build web de producción, no al HTML offline ni al servidor de desarrollo. El HTML offline es un artefacto local que el usuario descarga y abre bajo su propia confianza; se recomienda abrirlo solo desde la release oficial y verificar `SHA256SUMS`. No se debe abrir HTML offline de origen desconocido.
7. **CSP de producción integrada y verificada (no aplica a dev ni al HTML offline).** La CSP estricta se inyecta en el build web de producción y `pnpm test:csp` verifica 0 violaciones y 0 errores de consola en Inicio, Explorador (grafo WebGL), Ficha y Metodología. El servidor de desarrollo y el HTML offline quedan fuera de la política (el offline necesita scripts inline); ver el punto 6.
8. **Verificación de fuentes humana y no automática.** El validador comprueba forma, referencias, tiers y fechas; no comprueba que una URL responda, que el contenido siga disponible ni que la fuente diga la verdad. Una fuente puede morir o cambiar después de la revisión.
9. **Seguridad de mejor esfuerzo, sin pentest externo.** No se ha realizado auditoría externa, pentest, revisión legal ni certificación; la auditoría de la sección 7 es interna y de solo lectura. No hay bug bounty ni equipo de seguridad dedicado.
10. **Actions fijadas a etiquetas mayores.** `actions/checkout@v4`, `pnpm/action-setup@v4`, `actions/setup-node@v4` y `github/codeql-action/*@v3` no están fijadas a un SHA completo. Se recomienda fijarlas a SHA si se quiere reducir el riesgo de etiqueta mutable; Dependabot puede actualizarlas.
11. **Observación de baja severidad — mitigada (ruta de artefacto construida con el `id` de la URL).** La auditoría inicial detectó que `loadPersonDetail`, `loadOrganizationDetail` y `loadCaseDetail` en `apps/web/src/data/repository.ts` interpolaban el `id` de la ruta en la ruta del artefacto sin validar su patrón. **Mitigación aplicada:** el repositorio valida ahora `id` contra `ID_PATTERNS` (`per_…`, `org_…`, `ACO-…`) antes de construir cualquier ruta y rechaza el resto sin llamar a `fetch`; hay tests que cubren `..`, query strings, mayúsculas inválidas y IDs vacíos. No hubo XSS ni fuga de información en ningún caso (el `fetch` siempre fue del mismo origen y React escapa el texto).
12. **Artefactos sin revalidación en runtime.** El repositorio web confía en los tipos TypeScript y no valida los JSON con Zod al cargarlos; si un hosting o espejo se compromete, los datos mostrados podrían alterarse (sin ejecutar script). Los checksums de release permiten verificar el paquete descargado, pero no una página servida en vivo.
13. **Private Vulnerability Reporting activado; otros ajustes de GitHub pendientes.** GitHub Private Vulnerability Reporting está habilitado en el repositorio (verificado por API el 2026-12-18), por lo que el enlace de `SECURITY.md` está operativo. Siguen pendientes de configurar la protección de rama/etiquetas, Dependabot alerts/security updates y secret scanning/push protection (checklist de la sección 6).
14. **Privacidad frente al hosting y fuentes externas.** GitHub Pages registra accesos según sus términos; al abrir una fuente externa el lector queda sujeto a la política del sitio de destino.

## 6. Checklist de hardening del repositorio (configuración en GitHub)

Estos pasos son **recomendaciones de configuración**; no se afirma que estén ejecutados. Deben realizarse en `github.com/igormclven/aco-project` (Settings / Rules / Security):

### Protección de rama `main` (Settings → Rules → Rulesets o Branches)

- [ ] Exigir pull request antes de fusionar en `main`, sin excepciones para el maintainer.
- [ ] Exigir al menos **1 aprobación** (2 para cambios en `/data/` o casos graves) y descartar aprobaciones obsoletas tras nuevos commits.
- [ ] Exigir revisión de **Code Owners** (el archivo `.github/CODEOWNERS` ya está en el repo).
- [ ] Exigir que pasen los checks de CI: `Lint, tipos, tests y build` y `Análisis estático (JavaScript/TypeScript)` (CodeQL).
- [ ] Exigir conversaciones resueltas y bloquear force-pushes y borrados de la rama.
- [ ] Exigir historial lineal (opcional) y commits firmados (recomendado si el maintainer dispone de clave).
- [ ] Proteger las etiquetas `v*` (Rules → Tags) para que solo el maintainer pueda crear releases.

### Seguridad del repositorio (Settings → Security)

- [ ] Activar **Dependabot alerts** y **Dependabot security updates** (además de `.github/dependabot.yml`).
- [ ] Confirmar que **CodeQL** está activo por el workflow `.github/workflows/codeql.yml` y revisar sus alertas en Security → Code scanning.
- [ ] Activar **Secret scanning** y **Push protection**.
- [x] Activar **Private Vulnerability Reporting** para que funcione el enlace de `SECURITY.md` (activado el 2026-12-18; verificado por API).
- [ ] Revisar periódicamente el **Security overview**, las alertas y las ejecuciones de Actions.

### Actions y cadena de suministro (Settings → Actions)

- [ ] Configurar el `GITHUB_TOKEN` por defecto con permisos de **solo lectura** (`Read repository contents and packages permissions`).
- [ ] Desactivar “Allow GitHub Actions to create and approve pull requests”.
- [ ] Restringir las actions permitidas a las de GitHub y verificadas (o revisar cualquier action nueva en PR).
- [ ] (Opcional) Fijar las actions a un SHA completo en lugar de `@v4`/`@v3`; Dependabot mantiene las referencias.
- [ ] Revisar cada PR de Dependabot y no fusionar automáticamente cambios mayores sin pasar CI y CodeQL.

### Cuenta del maintainer y releases

- [ ] Activar **2FA** (preferiblemente llave de hardware/passkey) en la cuenta `@igormclven` y guardar códigos de recuperación.
- [ ] Revisar periódicamente claves SSH, tokens PAT, OAuth apps y sesiones activas; revocar lo que no se use.
- [ ] No almacenar secretos en el repositorio ni en variables de entorno de Actions salvo necesidad justificada; usar `GITHUB_TOKEN` con permisos mínimos.
- [ ] Antes de publicar una release, verificar el tag, los archivos de `release/` y `SHA256SUMS`; publicar solo desde el workflow de release.
- [ ] Configurar el entorno `github-pages` con revisores obligatorios si se quiere aprobación manual del despliegue (opcional).
- [ ] Definir un segundo revisor y un plan de continuidad antes de publicar datos reales.

## 7. Resumen de la auditoría de solo lectura

**Fecha:** 2026-12-18. **Base:** rama `feat/wave3-governance` desde `main` (`a119b07`), antes de añadir la documentación y los archivos de hardening de este PR. **Carácter:** revisión interna de solo lectura; no se modificó código, no se ejecutó pentest ni análisis externo.

### Qué se revisó

- `apps/web/src` (componentes, páginas, router, capa de datos, búsqueda, estilos, tests).
- `packages/schema`, `packages/scoring`, `packages/data-kit` (validación, build, CLI, generador sintético, layout).
- `.github/workflows/ci.yml`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.gitignore`, `biome.json`.
- `fixtures/demo/` (metadatos y URLs; sin datos reales).
- Ausencia de `tools/` en esta rama.

### Comandos ejecutados

```bash
# 1. Patrones peligrosos en código web, paquetes y workflows
rg -n 'dangerouslySetInnerHTML|innerHTML|outerHTML|eval\(|new Function|document\.write|localStorage|sessionStorage|analytics|gtag|googletagmanager|posthog|plausible|umami|fetch\(|XMLHttpRequest|WebSocket|sendBeacon' apps/web/src packages .github

# 2. URLs externas en código y configuración
rg -n 'https?://' apps/web/src packages .github

# 3. Enlaces que abren pestaña nueva o construyen href
rg -n 'target="_blank"|window\.open|href=\{' apps/web/src

# 4. Workflows: permisos, secretos y pull_request_target
rg -n 'pull_request_target|write-all|secrets\.|permissions:' .github

# 5. Dependencias
pnpm install --frozen-lockfile
pnpm audit --prod --audit-level high
rg -n 'git\+|https?://[^ ]+\.tgz|tarball' pnpm-lock.yaml

# 6. Datos sintéticos
pnpm data:validate
# Comprobación con Python: todos los registros de fixtures/demo tienen
# editorial.method == "synthetic" y los campos url usan https://example.invalid/
```

### Resultado

- **Sin hallazgos críticos, altos ni medios** en el código revisado.
- **Sin coincidencias** de `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, `new Function`, `document.write`, `localStorage`, `sessionStorage`, analytics (`gtag`, `posthog`, `plausible`, `umami`, etc.), `XMLHttpRequest`, `WebSocket` ni `sendBeacon` en `apps/web/src`, `packages` ni `.github`.
- **Única llamada de red en el visor:** `fetch` relativo en `apps/web/src/data/repository.ts:139-146` contra `new URL("artifacts/" + path, document.baseURI)` (mismo origen) o lectura del mapa embebido `globalThis.__ACO_EMBEDDED_ARTIFACTS__`. El fallback `http://localhost/` de `repository.ts:181` solo se usa cuando no hay `document` (tests/SSR), no en el navegador.
- **URLs externas encontradas:** `https://github.com/igormclven/aco-project` y enlaces a `LICENSE`/`DATA-LICENSE.md` en el código; `https://json-schema.org/draft/2020-12/schema` como `$schema` en los JSON Schema; `https://example.invalid/...` en las fuentes sintéticas; ninguna CDN, fuente remota, analytics ni API externa.
- **Enlaces externos:** todos los `target="_blank"` pasan por `LinkButton` (que añade `noopener noreferrer`, `Button.tsx:87-98`) o llevan `rel="noopener noreferrer"` explícito (`SourcePage.tsx:218-222`, `SiteFooter.tsx`). No hay `window.open`. `SourcePage` solo hace clicable la URL en modo producción; en demo sintética muestra la URL como texto (`SourcePage.tsx:202-228`), con tests que lo cubren (`SourcePage.test.tsx`).
- **Workflows:** `ci.yml` usa `permissions: contents: read`, `pull_request` y `push` a `main`, sin `pull_request_target`, sin `secrets.` y con `pnpm install --frozen-lockfile`. No hay `write-all`.
- **Dependencias:** `pnpm install --frozen-lockfile` completó correctamente; `pnpm audit --prod --audit-level high` devolvió **“No known vulnerabilities found”**; el lockfile no referencia dependencias por git ni tarballs HTTP.
- **Fixture sintético:** `fixtures/demo/dataset.json` tiene `synthetic: true` y `asOf: 2026-12-18`; los 1.000 registros de persona, 150 organizaciones, 250 casos, 5.000 relaciones, 750 fuentes y 80 señalamientos validan con `pnpm data:validate`; todos los registros tienen `editorial.method: "synthetic"` y todas las URLs de fuentes usan `example.invalid`. No hay datos reales en el repositorio.
- **Observación de baja severidad — mitigada:** la ruta de artefacto se construía con el `id` de la URL sin validar patrón; ya se valida contra `ID_PATTERNS` en `repository.ts` antes de resolver cualquier ruta, con tests de regresión (ver riesgo residual 11). Nunca fue explotable para XSS ni acceso a datos no públicos.
- **Limitaciones de la auditoría:** la revisión inicial de solo lectura se hizo antes de cerrar la Ola 3 y no inspeccionó el historial completo de commits ni el contenido de `node_modules`. Con posterioridad se verificaron en local y en GitHub Actions: la CSP de producción (`pnpm test:csp`, 0 violaciones), el export offline (`pnpm test:offline`, 0 peticiones HTTP), la suite E2E/axe (51 tests) y el despliegue real en GitHub Pages; el workflow de release publicó `v0.1.0-demo` con checksums. No hubo análisis dinámico exhaustivo, pentest externo ni revisión legal. Las comprobaciones de `pnpm audit` reflejan la fecha de ejecución.
