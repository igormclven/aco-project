# Política de seguridad

ACO — Observatorio Anticorrupción es un proyecto cívico de código abierto y mantenido de forma voluntaria. Agradecemos los informes de seguridad responsables. Este documento explica qué versiones se mantienen, cómo reportar una vulnerabilidad y qué puedes esperar del proyecto.

## Versiones soportadas

| Versión              | Soporte | Notas                                                              |
| -------------------- | ------- | ------------------------------------------------------------------ |
| **0.1.x** (MVP demo) | Sí      | Línea de demo pública del MVP; la rama `main` recibe correcciones. |
| < 0.1                | No      | No hay versiones públicas anteriores ni soporte retroactivo.       |

Hasta la publicación del primer tag `v0.1.0`, el código de la rama `main` es la única línea soportada. El MVP solo publica datos sintéticos; no contiene datos personales reales.

## Cómo reportar una vulnerabilidad

Utiliza **GitHub Private Vulnerability Reporting** en el repositorio:

<https://github.com/igormclven/aco-project/security/advisories/new>

Si esa función todavía no está habilitada en la configuración del repositorio, abre una issue **sin detalles explotables** pidiendo el canal privado y espera instrucciones antes de compartir el detalle.

**No abras issues públicos con detalles explotables**, pruebas de concepto activas, tokens, datos personales ni información que permita atacar a lectores o colaboradores.

### Qué incluir en el reporte

- Descripción clara de la vulnerabilidad y del componente afectado (ruta de archivo, workflow, URL o versión/commit).
- Pasos para reproducirla o prueba de concepto mínima, en un entorno propio o sobre una copia local del sitio.
- Impacto que estimas (confidencialidad, integridad, disponibilidad, privacidad de lectores, cadena de suministro).
- Versión, commit o fecha en que lo observaste y navegador/entorno si aplica.
- Sugerencia de mitigación si la tienes.
- Si lo deseas, cómo quieres que se te acredite y si planeas divulgarlo públicamente.
- No incluyas secretos reales, datos personales de terceros ni contenido que vulnere la privacidad de nadie; usa datos de prueba o el dataset sintético.

## Alcance

**Dentro del alcance:**

- código del visor web (`apps/web/`): XSS, inyección, manejo inseguro de rutas o enlaces, dependencias del cliente, lógica de carga de artefactos;
- pipeline de datos (`packages/schema/`, `packages/scoring/`, `packages/data-kit/`): validación, generación de artefactos, scoring, CLI;
- workflows de CI/publicación (`.github/workflows/`), configuración del repositorio y cadena de suministro del proyecto;
- integridad de los datos de la demo sintética (`fixtures/demo/`) y de los artefactos publicados por el proyecto.

**Fuera del alcance:**

- sitios de terceros, proveedores de fuentes enlazadas, GitHub, GitHub Pages, registros de paquetes o cualquier servicio externo (repórtalo a su proveedor; avísanos si afecta a ACO);
- ingeniería social, phishing, ataques físicos o acceso a dispositivos ajenos;
- denegación de servicio volumétrica o pruebas que degraden servicios de terceros;
- contenido editorial del dataset sintético (es ficción; las correcciones editoriales se tratan como issues normales);
- ausencia de cabeceras o endurecimientos documentados como limitaciones conocidas en [docs/threat-model.md](docs/threat-model.md), salvo que exista una explotación concreta.

Se pide investigar solo sobre copias locales, forks o tu propio entorno y no acceder a datos de otras personas, no modificar datos del proyecto ni interrumpir el servicio.

## Compromiso de respuesta

- La atención es de **mejor esfuerzo**, sin SLA, sin compromiso de plazos garantizados y sin recompensa económica (no hay bug bounty).
- Intentaremos acusar recibo, valorar el impacto y coordinar una corrección en un plazo razonable según disponibilidad del maintainer.
- Si el informe es válido, trabajaremos en una corrección y en su publicación coordinada; podemos acreditar al investigador si lo desea.
- No se garantiza la divulgación en una fecha fija; se pide no publicar detalles explotables antes de que exista una corrección o se acuerde un plazo razonable.

## Safe harbor

El maintainer del proyecto no emprenderá acciones legales ni reclamará por daños derivados de investigaciones de seguridad realizadas de **buena fe** y de forma responsable, siempre que se respete esta política: pruebas limitadas a copias locales/forks propios o al sitio de demo, sin acceso a datos ajenos, sin dañar la integridad o disponibilidad del servicio, sin extorsión ni divulgación irresponsable, y cumpliendo la legislación aplicable. Esta declaración se hace en la medida permitida por la ley y no impide reportar a las autoridades cuando exista riesgo para personas.

## Medidas de seguridad actuales

- Sitio estático sin backend, login, cookies, analytics ni CDNs; fuentes autoalojadas; sin peticiones externas en runtime; export offline con todos los artefactos embebidos.
- Escapado automático de React, sin HTML crudo ni `eval`; URLs de fuentes limitadas a `http(s)` por schema; enlaces externos con `noopener noreferrer`.
- Datos validados en build con esquemas Zod estrictos y reglas de integridad; separación forzada entre demo sintética y producción; sin datos reales en el MVP.
- CI con permisos mínimos, `pnpm install --frozen-lockfile`, lint, typecheck, tests y build; CodeQL y Dependabot configurados; sin secretos en el repositorio.
- CSP estricta prevista en el build web de producción (Ola 3); el HTML offline no lleva CSP y debe obtenerse solo de la release oficial verificada con `SHA256SUMS`.
- Detalles completos, modelos de amenaza, riesgos residuales y checklist de hardening en [docs/threat-model.md](docs/threat-model.md).

## Contacto

Para vulnerabilidades, usa exclusivamente el enlace de GitHub Private Vulnerability Reporting indicado arriba. No hay un correo electrónico de seguridad publicado; no inventes ni uses direcciones supuestas. Para asuntos editoriales o de datos, consulta [CONTRIBUTING.md](CONTRIBUTING.md) y [docs/editorial-policy.md](docs/editorial-policy.md).
