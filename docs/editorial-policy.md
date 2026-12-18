# Política editorial y de datos de ACO

- **Versión:** 1.0
- **Fecha:** 2026-12-18
- **Estado:** vigente para el MVP (demo 100 % sintética). Es un requisito de entrada revisar y completar esta política antes de publicar datos reales.
- **Alcance:** criterios editoriales, de fuentes, lenguaje, flujo de revisión, rectificación y gobernanza de los datasets canónicos de ACO (`data/` y `fixtures/demo/`), así como del contenido publicado en el visor.

Este documento es operativo: describe qué se puede publicar, con qué evidencia, quién lo revisa y cómo se corrige. Los detalles técnicos del formato están en el [contrato de datos canónicos](contracts/data-model.md), los artefactos derivados en el [contrato de artefactos](contracts/artifacts.md) y las fórmulas en la [metodología de scoring](methodology.md).

## 1. Propósito, alcance y principios

ACO — Observatorio Anticorrupción es un observatorio cívico que organiza información pública sobre corrupción en forma de datos abiertos y un grafo navegable. Su objetivo es facilitar el escrutinio ciudadano con evidencia trazable, no sustituir a tribunales, fiscalías, órganos de control ni medios de investigación.

Principios rectores:

1. **Interés público.** Solo se incluyen personas, organizaciones, casos y vínculos con relevancia pública demostrable (cargo público, uso de fondos públicos, contratación, ejercicio de poder económico o político, o investigación oficial en curso). La curiosidad, el morbo o la vida privada no son interés público.
2. **Presunción de inocencia.** Una investigación, acusación o juicio en curso no equivale a culpabilidad. Una absolución, archivo o revocatoria se refleja como tal y suma cero.
3. **Evidencia trazable.** Cada afirmación relevante debe poder rastrearse hasta una fuente identificable, verificable y registrada en el dataset. Sin fuente no hay registro.
4. **Dos ejes, nunca una probabilidad.** `conducta propia` y `exposición de entorno` son índices acotados y explicables; nunca se suman, nunca se presentan como probabilidad de corrupción y la exposición de entorno no es una sospecha.
5. **Estático y offline.** El sitio no tiene backend, login, analytics ni servicios externos en runtime. Los datos se versionan en Git y se publican como artefactos estáticos reproducibles.
6. **Demo sintética separada de datos reales.** El MVP público usa exclusivamente `fixtures/demo/`, generado de forma determinista y 100 % ficticio. `data/` permanece vacío hasta que se cumplan los requisitos de entrada del piloto real.
7. **Minimización de datos.** Se publica solo la información necesaria para el interés público. Los nombres no se anonimizan (decisión del proyecto), lo que exige un estándar de justificación y verificación más estricto.

## 2. Criterios de inclusión de personas

Una persona solo puede figurar en un dataset si cumple **todos** estos criterios:

- **Es adulta.** El dataset declara `adultsOnlyConfirmed: true` en el bloque `editorial` de cada registro en producción. Los menores de edad quedan excluidos sin excepción en el MVP; no se incluyen ni como nodos de contexto. Si una persona era menor al ocurrir los hechos, se excluye igualmente.
- **Tiene un justificante propio o un vínculo documentado relevante.** Basta una de estas situaciones:
  - participa en un caso, investigación, acusación, juicio, condena, sanción o exoneración registrada;
  - es objeto de un señalamiento no verificado registrado en `signals/` (con las limitaciones de la sección 5);
  - es un nodo de contexto conectado por un vínculo documentado con una persona u organización del entramado, y ese vínculo es relevante para el interés público.
- **Existe interés público.** La inclusión se justifica por el rol público, el manejo de recursos o poder públicos, o la conexión directa y documentada con un caso de interés público. El resumen debe explicar el rol y el contexto.
- **Hay al menos una fuente válida.** Cada persona exige `sourceIds` no vacío; las fuentes deben respaldar los datos biográficos y el justificante de inclusión.

**Datos prohibidos.** No se almacenan datos sensibles innecesarios ni información de vida privada no pertinente. En particular, quedan excluidos:

- direcciones de residencia o domicilios, números de teléfono o correos personales;
- documentos de identidad, números de pasaporte, identificadores fiscales o cuentas bancarias;
- datos de salud, vida sexual, religión, opiniones políticas privadas, origen étnico u otras categorías sensibles salvo que sean estrictamente indispensables y estén respaldados por una fuente oficial (en el MVP no se admite ninguna);
- datos de familiares no públicos o de terceros no implicados;
- fotografías, grabaciones o material íntimo;
- información obtenida mediante acceso ilícito o filtraciones no verificables.

Los cargos públicos y roles profesionales se documentan solo en la medida en que sean públicos y pertinentes (`publicRoles`). Los alias se incluyen únicamente si son de uso público y ayudan a identificar a la persona.

**Personas de contexto sin caso propio.** Una persona sin participación en casos puede existir como nodo de contexto si un vínculo documentado la conecta al entramado. En ese caso:

- su eje `conducta propia` es 0;
- la interfaz la etiqueta como **“Sin indicios propios / solo contexto”**;
- queda fuera de los rankings de conducta propia;
- la relación que justifica su presencia debe tener fuente propia y cumplir las reglas de la sección 3;
- si el vínculo desaparece o pierde su fuente, la persona debe retirarse del dataset.

**Personas con señalamientos únicamente.** Una persona que solo aparece en `signals/` (por ejemplo, por fuentes C) tiene eje propio 0 y ninguno de entorno por esos señalamientos, no se muestra como caso ni crea aristas en el grafo, y su señalamiento aparece en el bloque separado de “no verificado” (sección 5).

## 3. Justificantes y fuentes

### 3.1 Regla general

- Cada **persona, organización, caso, relación y señalamiento** exige `sourceIds` con al menos una fuente existente en `sources/`.
- Cada **fuente** exige a su vez `title`, `publisher`, `url` http(s) con hostname, `publishedAt`, `type`, `tier` y bloque `editorial`; se recomienda registrar `retrievedAt` cuando la fuente sea una página web.
- Cada **caso** y **cada participación** (`involvements[]`) exigen al menos una fuente de nivel **A o B** en sus propios `sourceIds`. Un caso no puede sostenerse solo en fuentes C.
- Las **relaciones** pueden apoyarse en fuentes A, B o C, pero solo las fuentes A/B computan para `exposición de entorno`. Una relación solo-C es válida como registro, pero no genera aporte de scoring.
- Los **señalamientos** nunca puntúan ni crean aristas, independientemente del tier de sus fuentes.

### 3.2 Niveles de fuente

| Nivel | Definición                                                                                                                                                                         | Tipos de fuente permitidos (`type`)                                                     | Uso                                                                                      |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **A** | Fuente oficial, primaria o institucional: resoluciones judiciales, actuaciones de fiscalía, informes de auditoría, registros sancionadores, gacetas oficiales, actas legislativas. | `court`, `prosecution`, `audit`, `sanction_registry`, `official_gazette`, `legislature` | Evidencia principal para casos, estados legales y participaciones.                       |
| **B** | Investigación periodística contrastada o medio con contralor editorial.                                                                                                            | `media_investigation`, `media`                                                          | Evidencia complementaria o principal cuando no hay fuente A disponible; exige contraste. |
| **C** | Redes sociales, sospechas, rumores, fuentes no verificadas u “otros”.                                                                                                              | `social_media`, `other`                                                                 | Solo señalamientos no verificados o contexto; nunca sostiene un caso por sí sola.        |

Reglas de tier:

- Una fuente **no puede declarar un nivel mejor que el máximo permitido para su tipo**. Sí puede degradarlo (por ejemplo, una gaceta oficial mal conservada o una nota de prensa que solo reproduce un rumor pueden registrarse como B o C según corresponda). El validador comprueba esta restricción.
- El nivel debe reflejar la calidad real de la fuente para el hecho concreto, no solo su tipo.
- Para un caso grave (condena firme, sanción firme, gravedad 4–5 o acusación contra una figura pública) se recomienda al menos una fuente A directa y, cuando exista, una segunda fuente independiente.

### 3.3 Qué se considera investigación contrastada (nivel B)

Para asignar nivel B a `media` o `media_investigation`:

- el medio tiene identidad editorial verificable y responde por lo publicado;
- el contenido se basa en documentos, registros oficiales o al menos dos fuentes independientes identificables (aunque sean reservadas ante el medio);
- el artículo distingue hechos comprobados de acusaciones o hipótesis;
- la URL es accesible o está archivada de forma verificable, y la fecha de publicación es correcta;
- no es una simple agregación de publicaciones en redes sociales ni una reproducción de un comunicado sin verificación.

Si no se puede acreditar el contraste, la fuente se registra como C (`other` o `social_media`) y el contenido solo puede ir a `signals/`.

### 3.4 Verificación de URLs, fechas y derechos

- Solo se admiten URLs `http:` o `https:` con hostname. El validador rechaza `javascript:`, `data:`, rutas relativas y otros esquemas.
- Antes de aprobar una fuente se comprueba que la URL responde y corresponde al título, editor y fecha declarados. Se recomienda usar enlaces primarios estables (no acortadores) y registrar `retrievedAt` si la página puede cambiar.
- Las fechas son fechas de calendario ISO válidas (`YYYY-MM-DD`). `publishedAt` es la fecha de publicación o de la resolución; `statusDate` es la fecha del hito legal que corresponde al estado declarado.
- Las fuentes externas conservan sus propios derechos. ACO enlaza y cita metadatos (título, medio, fecha); no copia íntegramente artículos, resoluciones ni documentos sin licencia compatible. Los resúmenes se redactan con palabras propias y no sustituyen a la fuente.

## 4. Estados legales y lenguaje

### 4.1 Estados y comunicación

Los estados del contrato son los de `CASE_STATUSES` en `packages/schema/src/constants.ts`. El estado global del caso y el estado de cada participación pueden diferir: se debe reflejar la situación procesal de **cada persona** en `involvements[].status` con su propia fecha (`statusDate`).

| `status`           | Lectura editorial recomendada                    | Tratamiento en scoring                               |
| ------------------ | ------------------------------------------------ | ---------------------------------------------------- |
| `investigation`    | “Investigación abierta” (en curso)               | Peso bajo; no es culpabilidad.                       |
| `charges`          | “Acusación” / “formulación de cargos” (en curso) | Peso bajo; no es condena.                            |
| `trial`            | “Juicio en curso”                                | Peso moderado; sigue siendo en curso.                |
| `final_conviction` | “Condena firme”                                  | Hecho confirmado por resolución firme.               |
| `final_sanction`   | “Sanción firme”                                  | Sanción confirmada por resolución firme.             |
| `final_acquittal`  | “Absolución firme”                               | Suma 0; debe mostrarse como exoneración.             |
| `dismissed`        | “Archivo” / “desestimación”                      | Suma 0; debe mostrarse como cierre favorable.        |
| `revoked`          | “Revocatoria”                                    | Suma 0; debe mostrarse como revocación de la medida. |

El estado debe actualizarse cuando cambie la situación procesal (por ejemplo, de `charges` a `final_acquittal` o a `final_conviction`), mediante un PR con la fuente que lo acredite. No se deja un estado desactualizado para “no perder” un puntaje.

### 4.2 Reglas de redacción

- **No** se escribe “corrupto”, “ladrón”, “malversador” ni equivalentes como hecho, salvo que exista una condena firme y se describa estrictamente lo resuelto (`final_conviction` / `final_sanction`).
- Para situaciones en curso se usan fórmulas descriptivas y atribuidas: “investigación abierta”, “acusación”, “juicio en curso”, “figura como investigado en el caso…”, “según la fuente…”. Debe quedar claro qué es alegación y quién la sostiene.
- Para hechos cerrados favorables se usa “absolución firme”, “archivo” o “revocatoria”, sin matices que sigan sugiriendo culpabilidad.
- **No** se usa “probabilidad de corrupción”, “riesgo de corrupción” ni porcentajes de probabilidad. Los índices son `conducta propia` y `exposición de entorno`, con sus bandas cualitativas explicadas en la metodología.
- **No** se presenta la `exposición de entorno` como sospecha ni se usa para rankings de sospechosos. Es un cálculo de contexto de un salto, no una imputación.
- **No** se usan rankings por `exposición de entorno`. Cualquier lista destacada debe basarse en `conducta propia` y explicar sus criterios; las personas de contexto y las personas solo-C nunca aparecen en rankings de conducta.
- Los señalamientos no verificados se etiquetan siempre como tales y se mantienen en su bloque separado; no se insertan en el resumen de la persona como si fueran hechos del caso.
- El tono es sobrio, descriptivo y sin adjetivos valorativos gratuitos. Los resúmenes no insinúan hechos que no constan en las fuentes.

## 5. Señalamientos no verificados (fuentes C)

Los señalamientos (`signals/<id>.json`) son indicios **no verificados** —por ejemplo, sospechas difundidas en redes sociales o fuentes C— y se rigen por estas reglas:

- se muestran en un **bloque separado** con etiqueta visible de “señalamiento no verificado” y explicación de que no puntúa;
- **no** crean aristas del grafo, **no** alteran `conducta propia` ni `exposición de entorno` y no se convierten en casos;
- exigen al menos una fuente en `sourceIds`; cuando la fuente es C, el propio señalamiento debe explicar su carácter no verificado;
- no se usan para justificar una acusación ni para pedir consecuencias;
- una persona cuyas únicas menciones sean señalamientos tiene eje propio 0, no tiene exposición derivada de esos señalamientos y no entra en rankings de conducta;
- si un señalamiento se verifica y da lugar a un caso, se crea el registro de caso con fuentes A/B y se revisa si el señalamiento debe retirarse o mantenerse como contexto histórico.

## 6. Flujo editorial

### 6.1 Propuesta

En el MVP no existe portal de aportes ni formulario web. Las propuestas se hacen mediante **issue o pull request** en el repositorio público de GitHub:

1. Abrir un issue describiendo la propuesta (registro nuevo, corrección, fuente) con enlaces y justificación de interés público.
2. Hacer un fork y una rama, y proponer los cambios en un PR pequeño y revisable.
3. Para cambios en la demo sintética, no se editan archivos de `fixtures/demo/` a mano: se modifica el generador en `packages/data-kit/src/synthetic/` y se regenera con `pnpm --filter @aco/data-kit generate:demo`. El PR incluye el generador y el fixture regenerado.
4. Para datos reales en `data/`, el flujo solo se activa tras cumplir los requisitos de entrada del piloto (sección 7 y [guía de contribución de datos](contributing-data.md)). Hasta entonces `data/` permanece vacío.

### 6.2 Validación automática

Todo PR pasa por CI y por validación local (`pnpm data:validate`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`). El validador de `@aco/data-kit` comprueba esquema estricto, referencias, fuentes A/B en casos y participaciones, tiers permitidos, fechas, unicidad de relaciones, modo sintético/producción y URLs http(s). La validación automática es condición necesaria, **no suficiente**: no verifica la verdad editorial ni la calidad de la fuente.

### 6.3 Revisión humana

- La aprobación final corresponde a una persona revisora (el maintainer o un revisor designado) y queda registrada en Git y en `editorial.reviewedBy` / `editorial.reviewedAt`.
- **La IA puede asistir** (borradores, resúmenes, detección de errores, comprobaciones de formato), pero **nunca puede aprobar** ni figurar como responsable de la revisión.
- En producción (`synthetic: false`) **todos** los registros deben tener `editorial.method: "human"` y `editorial.adultsOnlyConfirmed: true`. El validador bloquea el build si falta alguno.
- En demo (`synthetic: true`) **todos** los registros deben tener `editorial.method: "synthetic"`. Nunca se mezclan registros humanos en la demo ni registros sintéticos en producción.
- Para casos graves (condena o sanción firme, gravedad 4–5, acusaciones contra cargos públicos de alto nivel) se recomienda **doble verificación humana** independiente: una persona redacta y otra comprueba fuentes primarias, fechas y estado procesal. Antes del piloto real, la doble revisión será obligatoria.
- **Conflicto de intereses y recusación:** quien revise debe declarar cualquier vínculo personal, profesional, económico o político con las personas, organizaciones o fuentes implicadas. Si existe conflicto, se abstiene y el PR lo hace constar; con un único maintainer, un caso con conflicto no se publica hasta contar con una segunda revisión independiente.
- **Prohibición de editar artefactos derivados:** `apps/web/public/artifacts/` (ignorado por Git), los perfiles de scoring, el grafo, el índice de búsqueda y las fichas son productos del build. No se editan a mano ni se commitean; cualquier cambio se hace en los JSON canónicos o en el código del pipeline y se regenera.
- **Registro de cambios:** todo cambio queda en el historial de Git mediante PR y commits revisables. No se reescribe el historial de `main` ni se borran silenciosamente registros; las correcciones y retiradas se documentan (sección 7).

### 6.4 Publicación

Solo se considera publicado lo que está en la rama `main` y ha pasado CI y revisión humana. El build de producción y la publicación de GitHub Pages/Releases se realizan desde el pipeline definido en [docs/deployment.md](deployment.md) (Ola 3). Un PR no fusionado no es una publicación.

## 7. Respuesta, rectificación y retirada

> **Estado en el MVP:** este flujo está **fuera del MVP** y **no existe todavía un canal formal** de contacto, correo ni formulario. Como el MVP solo publica datos sintéticos sobre personas ficticias, no hay sujetos reales afectados. Antes de publicar cualquier dato real debe existir un canal y un procedimiento aprobados; es un requisito de entrada del piloto.

Procedimiento propuesto (a concretar y aprobar antes del piloto real):

1. **Canal dedicado y privado.** Habilitar un medio de contacto específico para solicitudes de rectificación, derecho de respuesta y retirada (por ejemplo, un formulario o buzón dedicado, distinto de las issues públicas para evitar exponer datos personales del solicitante). Debe indicarse en el sitio y en esta política.
2. **Acuse de recibo y plazos orientativos.** Acusar recibo en un plazo orientativo de 5 días hábiles y resolver solicitudes ordinarias en 30 días naturales (hasta 60 días si requieren verificación compleja). Estos plazos no son un SLA vinculante hasta que se apruebe la política definitiva.
3. **Identificación y evidencia.** El solicitante indica el registro o URL afectado, el motivo (error factual, cambio de estado, derecho de respuesta, datos prohibidos, riesgo para la seguridad) y aporta evidencia verificable (resolución, enlace oficial, documento). La identidad del solicitante se usa solo para tramitar la solicitud y no se publica sin consentimiento.
4. **Evaluación editorial.** Una persona revisora sin conflicto de interés analiza la solicitud y consulta la fuente original. Posibles resultados:
   - **Sin cambios**, con respuesta motivada;
   - **Corrección** de datos, resumen, estado o fecha, actualizando `statusDate`, `editorial.reviewedBy`, `editorial.reviewedAt` y `editorial.notes`;
   - **Derecho de respuesta:** añadir la posición del afectado en el resumen o en una nota editorial claramente atribuida, sin borrar el registro;
   - **Actualización de estado** cuando cambie la situación procesal;
   - **Retirada** de un registro cuando no cumpla esta política (por ejemplo, dato prohibido, menor, fuente insuficiente o falta de interés público), con registro público de la retirada.
5. **Medida provisional urgente.** Si hay riesgo grave para una persona o un error manifiesto, se puede retirar o despublicar temporalmente el contenido mientras se verifica, dejando constancia en el registro de cambios.
6. **No borrado silencioso.** Las correcciones y retiradas se hacen mediante PR trazable en Git y se anotan en un registro de cambios/rectificaciones público (por ejemplo, un `RECTIFICATIONS.md` que se creará antes del piloto). El historial de Git conserva la versión anterior; retirar no significa reescribir el pasado. Las fuentes que justificaron un registro se preservan mientras exista el registro o su anotación histórica; si una fuente desaparece, se documenta en `notes` sin borrar el historial.
7. **Solicitudes abusivas frente a legítimas.** Todas las solicitudes se acusan y evalúan. Las solicitudes manifiestamente abusivas, duplicadas o sin evidencia pueden rechazarse motivadamente, pero nunca se ignora una alegación creíble de seguridad, error factual o afectación de derechos. Las órdenes legales se atienden con asesoramiento competente y se documenta su cumplimiento en la medida legalmente posible.

Hasta que este procedimiento y su canal estén operativos, **no se publicarán datos reales**.

## 8. Uso aceptable y prohibido del observatorio

**Usos aceptables:** investigación periodística y académica, contraloría cívica, docencia, desarrollo de herramientas cívicas, réplica y redistribución bajo las licencias del proyecto.

**Usos prohibidos o desaconsejados:**

- acoso, amenazas, intimidación, discriminación o incitación al odio contra las personas incluidas;
- doxxing o difusión de datos personales, direcciones, contactos o información sensible que no esté en el dataset;
- usar el observatorio como si fuera una certificación judicial de culpabilidad o una base de antecedentes penales;
- presentar los índices como probabilidad de corrupción o usar la exposición de entorno para señalar sospechosos;
- uso comercial descontextualizado que sugiera respaldo oficial o exactitud certificada;
- extraer o reutilizar contenidos de fuentes externas más allá de lo permitido por sus titulares;
- cualquier uso que incumpla la licencia AGPL-3.0-only del código o la CC BY-SA 4.0 de los datos originales.

## 9. Licencias y gobernanza

- **Código:** AGPL-3.0-only, ver [LICENSE](../LICENSE).
- **Datos originales del observatorio:** CC BY-SA 4.0, ver [DATA-LICENSE.md](../DATA-LICENSE.md). Las contribuciones de datos originales se aceptan bajo esa licencia; las fuentes externas enlazadas conservan sus propios derechos.
- **Fuentes externas:** no se relicencian ni se copian íntegramente sin permiso o licencia compatible; se enlazan y citan.
- **Mantenedor actual:** [`@igormclven`](https://github.com/igormclven), responsable de la revisión final y de aprobar cambios en esta política.
- **Cómo añadir revisores:** el maintainer invita a personas colaboradoras de confianza mediante PR que actualice `.github/CODEOWNERS` y, si procede, esta política. Un revisor debe aceptar esta política, declarar conflictos de interés y contar con trayectoria verificable en verificación de fuentes o datos. Antes del piloto real se requiere al menos un segundo revisor independiente para los casos graves y para las decisiones de rectificación.
- **Versionado de la política:** los cambios se proponen mediante PR con justificación y se registran aquí con nueva versión y fecha. Los cambios sustantivos (criterios de inclusión, niveles de fuente, rectificación o licencias) requieren revisión humana explícita y se anuncian en el historial del repositorio; los cambios de metodología de scoring se rigen además por [docs/methodology.md](methodology.md) y su propio versionado semver.
