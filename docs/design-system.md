# Sistema de diseño de ACO

Guía operativa para el shell, las features de las olas 1-2 y cualquier contribución de UI al Observatorio Anticorrupción.

## 1. Principios visuales

La dirección es **editorial investigativo**: sobrio, claro y con jerarquía tipográfica fuerte. El grafo y la evidencia son el centro; la interfaz no debe parecer una lista de sospechosos ni una consola hacker.

- **Papel y tinta antes que color:** fondo papel cálido, texto tinta de alto contraste y acentos medidos (verde petróleo y ocre). El rojo ladrillo se reserva para estados de error o peligro puntuales, nunca como color dominante.
- **Dos ejes, nunca una probabilidad:** `conducta propia` se asocia al acento petróleo (`accent`) y `exposición de entorno` al ocre (`highlight`). Ningún color, barra o etiqueta debe sugerir probabilidad de corrupción.
- **Jerarquía editorial:** titular serif grande, entradilla legible, antetítulos en mayúsculas pequeñas, reglas finas y retícula amplia. Los números y metadatos van en sans.
- **Contenido honesto:** en esta ola el dataset es sintético. No se inventan métricas, personas, casos ni fuentes en placeholders. El aviso de demo sintética es persistente y está controlado por `SYNTHETIC_DEMO` en `apps/web/src/config.ts`.
- **Estático y offline:** sin CDNs, fuentes remotas, analytics ni recursos externos en runtime. Fuentes y assets se empaquetan en el build; `base: "./"` en `vite.config.ts` permite servir el sitio desde cualquier subruta o release offline.

## 2. Tokens

Los tokens viven en `apps/web/src/styles/tokens.css` como `@theme` de Tailwind CSS 4 y se consumen con utilidades (`bg-paper`, `text-ink`, `font-display`, `py-section`, etc.). No escribas valores hexadecimales sueltos en componentes.

### Color

| Token              | Valor     | Uso principal                                            |
| ------------------ | --------- | -------------------------------------------------------- |
| `paper`            | `#f6f2e8` | Fondo general del sitio                                  |
| `paper-raised`     | `#fffdf8` | Tarjetas, cabecera, footer y superficies elevadas        |
| `paper-sunk`       | `#ece7da` | Bloques hundidos, hover suave, metadatos                 |
| `ink`              | `#1b1916` | Texto principal y bandas oscuras                         |
| `ink-muted`        | `#57514a` | Texto secundario y descripciones                         |
| `ink-faint`        | `#6f685d` | Metadatos discretos (contraste ≥ 4.9:1 sobre paper)      |
| `rule`             | `#d8d0bf` | Separadores decorativos y bordes suaves                  |
| `rule-strong`      | `#8f8571` | Bordes de controles y estados vacíos (≥ 3:1 sobre paper) |
| `accent`           | `#1e4e47` | Eje de conducta, enlaces primarios, foco editorial       |
| `accent-strong`    | `#143b36` | Hover/activo de primario y texto sobre `accent-soft`     |
| `accent-soft`      | `#e1ece7` | Fondo de avisos informativos y estados activos           |
| `accent-contrast`  | `#fffdf8` | Texto sobre `accent` / `accent-strong`                   |
| `highlight`        | `#8a5a12` | Eje de exposición, acentos de evidencia                  |
| `highlight-strong` | `#6c450b` | Texto sobre `highlight-soft`                             |
| `highlight-soft`   | `#f6e9d2` | Banner sintético, foco sobre superficies oscuras         |
| `danger`           | `#8a352a` | Error o alerta puntual (no usar como acento dominante)   |
| `danger-strong`    | `#6f281f` | Texto sobre `danger-soft`                                |
| `danger-soft`      | `#f7e5e0` | Fondo de estados de error                                |
| `ok`               | `#2f5f3a` | Estados confirmados o favorables                         |
| `ok-strong`        | `#244c2e` | Texto sobre `ok-soft`                                    |
| `ok-soft`          | `#e4efe4` | Fondo de estados correctos                               |
| `focus`            | `#0b5c8a` | Anillo de foco global (≥ 6.4:1 sobre paper)              |

Reglas de contraste verificadas: `ink` sobre `paper` 15.7:1; `ink-muted` sobre `paper` 7.0:1; `ink-faint` sobre `paper` 4.9:1; `accent-contrast` sobre `accent` 9.2:1; `accent-strong` sobre `accent-soft` 10.2:1; `highlight-strong` sobre `highlight-soft` 7.0:1; `danger-strong` sobre `danger-soft` 8.6:1; `ok-strong` sobre `ok-soft` 8.3:1. Si añades una combinación nueva, verifica al menos 4.5:1 para texto normal y 3:1 para texto grande, iconos y bordes de controles.

### Tipografía

- **Display serif:** `Newsreader Variable` (`font-display`), pesos 200-800, con cursiva para énfasis editorial. Se usa en titulares, títulos de sección, cifras editoriales y citas.
- **UI sans:** `Inter Variable` (`font-sans`), pesos 100-900. Se usa en cuerpo, navegación, botones, etiquetas y metadatos.
- Ambas se autoalojan con `@fontsource-variable/*` importadas en `apps/web/src/main.tsx`. No cargues fuentes por CDN ni añadas `<link>` externos.

| Utilidad         | Tamaño / interlineado                  | Uso                                              |
| ---------------- | -------------------------------------- | ------------------------------------------------ |
| `text-display`   | `clamp(2.5rem, 6.2vw, 4.75rem)` / 1.02 | Titular principal del hero (un `h1` por página)  |
| `text-title`     | `clamp(2rem, 4vw, 3.25rem)` / 1.08     | Título de página / sección principal             |
| `text-subtitle`  | `clamp(1.75rem, 3vw, 2.5rem)` / 1.12   | Título de sección estándar (`SectionHeading md`) |
| `text-heading`   | `1.5rem` / 1.25                        | Subtítulos y cabeceras compactas                 |
| `text-eyebrow`   | `0.75rem` / 1.4, tracking `0.14em`     | Antetítulos en mayúsculas (`uppercase`)          |
| `tracking-label` | `0.12em`                               | Etiquetas y wordmark en mayúsculas               |

Convenciones: `h1`–`h4` usan `font-display` por defecto; no los sobreescribas con sans salvo etiquetas de footer. Usa `text-pretty`/`text-balance` (ya aplicados globalmente) y evita párrafos a más de ~70 caracteres (`max-w-prose`).

### Espaciado, layout, radios y sombras

- Retícula base de **4 px** (`--spacing: 0.25rem`), con la escala numérica de Tailwind (`p-4`, `gap-6`, `mt-10`, etc.).
- `py-section` (`--spacing-section: clamp(3.5rem, 7vw, 6rem)`) para el ritmo vertical entre secciones.
- `--spacing-gutter: 1.5rem` para separaciones de layout cuando se necesite un token explícito.
- `Container` define los anchos: `default` (`max-w-6xl`), `wide` (`max-w-7xl`), `narrow` (`max-w-4xl`) y `prose` (`max-w-prose`), siempre con padding `px-4 sm:px-6 lg:px-8`.
- Radios: `rounded-card` (`0.75rem`), `rounded-panel` (`1rem`), `rounded-pill` (`9999px`). Los botones usan `rounded-md`.
- Sombras: `shadow-card` (tarjetas) y `shadow-panel` (paneles flotantes/menú móvil). Son sutiles; no añadas sombras fuertes ni neones.
- Foco: `:focus-visible` global con `outline: 2px solid var(--color-focus)` y `outline-offset: 3px`. En superficies oscuras con la clase `surface-dark` el outline cambia a `highlight-soft`.
- Movimiento: transiciones cortas (`duration-150`/`200`) solo en color, borde o transformaciones simples. `prefers-reduced-motion` reduce duraciones y desactiva scroll suave globalmente. No uses animaciones para transmitir información esencial.

## 3. Componentes

Todos los componentes están en `apps/web/src/components/ui/`, tipados en TypeScript y reexportados desde `apps/web/src/components/ui/index.ts` (importa con ruta relativa, p. ej. `import { Button } from "../components/ui"`; no hay alias de rutas configurado).

### `Button` y `LinkButton`

```tsx
import { Button, LinkButton, buttonStyles } from "../components/ui";

<Button variant="primary" size="lg" onClick={...}>Explorar</Button>
<LinkButton to="/explorar" variant="secondary">Explorar</LinkButton>
<LinkButton href="https://github.com/igormclven/aco-project" target="_blank">Repositorio</LinkButton>
<a className={buttonStyles({ variant: "ghost", size: "sm" })} href="...">Enlace</a>
```

- `variant`: `primary` (acción principal), `secondary` (borde y superficie), `ghost` (acción terciaria), `inverse` (botón claro sobre superficie oscura; úsalo dentro de `surface-dark`/`bg-ink`).
- `size`: `sm` (`min-h-9`), `md` (`min-h-11`, por defecto, objetivo táctil de 44 px), `lg` (`min-h-12`).
- `Button` es un `<button>` con `type="button"` por defecto (pasa `type="submit"` si forma parte de un formulario). Acepta props nativas y `ref`.
- `LinkButton` acepta `to` (navegación interna con React Router) **o** `href` (enlace externo). Si `target="_blank"`, añade automáticamente `noopener noreferrer` sin duplicar tokens.
- `buttonStyles({ variant, size, className })` devuelve las clases para casos que necesiten otro elemento (por ejemplo un `NavLink`).
- Estados deshabilitados usan `disabled` o `aria-disabled`; el estado de foco nunca se elimina.

### `Badge` y `StatusPill`

```tsx
<Badge tone="accent">Conducta propia</Badge>
<Badge tone="highlight">Exposición de entorno</Badge>
<StatusPill tone="ok">Verificado</StatusPill>
<StatusPill tone="warning">En curso</StatusPill>
```

- `Badge`: etiqueta compacta no interactiva; `tone`: `neutral` (por defecto), `accent`, `highlight`, `ok`, `danger`.
- `StatusPill`: pill con punto de color; `tone`: `neutral`, `info` (mapea a acento), `ok`, `warning` (mapea a ocre), `danger`. **El texto hijo siempre debe describir el estado**; el color nunca es la única señal. No uses `danger` para sugerir culpabilidad.

### `Card` y `Panel`

```tsx
<Card as="article" padding="lg" className="flex flex-col">...</Card>
<Panel as="section" tone="accent" padding="sm">...</Panel>
```

- `Card`: superficie elevada (`bg-paper-raised`, borde `rule`, `shadow-card`, `rounded-card`). `as`: `div` (por defecto), `article`, `section`, `aside`, `li`. `padding`: `none`, `sm`, `md` (por defecto), `lg`. Exporta `cardStyles()` y `cardPaddingClasses`.
- `Panel`: superficie plana sin sombra para avisos o bloques secundarios (`rounded-panel`, borde). `tone`: `paper` (por defecto), `sunk`, `accent` (aviso informativo, texto `accent-strong`), `highlight` (aviso ocre, texto `highlight-strong`). Mismos valores de `padding`. Exporta `panelStyles()`.

### `Container`

```tsx
<Container as="section" size="default" className="py-section">
  ...
</Container>;
```

`as`: `div`, `section`, `article`, `aside`, `header`, `footer`, `nav`, `main`. `size`: `default`, `wide`, `narrow`, `prose`. Acepta atributos HTML estándar.

### `SectionHeading`

```tsx
<SectionHeading
  id="casos-heading"
  as="h2"
  size="md"
  tone="light"
  align="left"
  eyebrow="Evidencia"
  title="Casos documentados"
  description="Texto breve de apoyo."
  actions={
    <LinkButton to="/metodologia" variant="ghost">
      Metodología
    </LinkButton>
  }
/>;
```

- `as`: `h1` | `h2` (por defecto) | `h3`; `size`: `lg` (`text-title`), `md` (`text-subtitle`, por defecto), `sm` (`text-heading`).
- `align`: `left` (por defecto) o `center`; `tone`: `light` (por defecto) o `dark` para fondos tinta (usa `dark` con `surface-dark`).
- `eyebrow`, `description` y `actions` son opcionales. Acepta `id` para asociar `aria-labelledby`.

### `EmptyState`

```tsx
<EmptyState
  icon={<Network className="size-5" strokeWidth={1.75} />}
  title="Explorador en preparación"
  description="Texto sobrio sin datos inventados."
  action={
    <LinkButton to="/metodologia" variant="secondary" size="sm">
      Metodología
    </LinkButton>
  }
/>;
```

- `headingLevel`: `2` (por defecto) o `3`; mantén la jerarquía de encabezados de la página.
- `icon` se renderiza dentro de un círculo decorativo (`aria-hidden`); `action` acepta cualquier nodo interactivo.
- Úsalo para estados vacíos reales y placeholders de rutas. No rellenes con métricas o nombres ficticios.

### Layout del shell

- `apps/web/src/app/App.tsx`: `HashRouter` con `SiteLayout` como ruta padre y `Outlet`. Rutas actuales: `/`, `/explorar`, `/metodologia`, `/datos`, `/persona/:id`, `/organizacion/:id`, `/caso/:codigo`, `/fuente/:id` y `*` (404).
- `apps/web/src/app/paths.ts`: constructor centralizado de rutas (`paths.home`, `paths.explorer`, `paths.person(id)`, etc.). No escribas rutas hash a mano en componentes.
- `apps/web/src/app/usePageTitle.ts`: actualiza `document.title`; llámalo una vez por página (`usePageTitle(copy.seccion.title)` o `usePageTitle()` en la home).
- `apps/web/src/components/layout/`: `SiteLayout` (skip link, banner, header, `main#main-content`, footer), `SiteHeader` (nav con `NavLink` y estado activo `aria-current`, menú móvil con `aria-expanded`/`aria-controls`, cierre con Escape y retorno de foco), `SiteFooter`, `DemoBanner`, `Wordmark` y `SkipLink`.
- El skip link intercepta el clic porque en `HashRouter` el hash es la ruta: no cambies su `href` ni elimines `preventDefault`, o navegarías a un 404.
- `apps/web/src/pages/`: páginas de ruta. Las rutas de olas posteriores son placeholders sobrios; sustitúyelos por las features reales cuando existan datos.

## 4. Convenciones de código y estilos

- **Tailwind CSS 4 + tokens:** usa utilidades y tokens del tema. Prohibido introducir hex/rgb sueltos en JSX; en SVG usa `var(--color-...)`. Las clases globales permitidas están en `apps/web/src/styles/base.css` (`bg-paper-grid`, `surface-dark`).
- **Sin dependencias nuevas:** el stack ya incluye React 19, React Router 7, Tailwind 4, lucide-react, fuentes y testing. Si necesitas algo, reutiliza o consulta antes de tocar `package.json`.
- **CSS global solo en `src/main.tsx`:** `App` y los componentes no importan CSS, para que los tests de Vitest rendericen sin procesar estilos.
- **Clases condicionales:** usa `cn` (`apps/web/src/lib/cn.ts`). No añadas `clsx`/`tailwind-merge`.
- **Iconos:** `lucide-react`, tamaño `size-4`/`size-5`, `strokeWidth={1.75}`. Si son decorativos, `aria-hidden="true"`; si son la única información, el botón/enlace debe tener nombre accesible (`aria-label` desde `copy`).
- **Textos centralizados:** todos los textos visibles de UI viven en `apps/web/src/i18n.ts`. Importa `copy` y evita literales en JSX. Añade claves nuevas dentro de `messages.es` y, si en el futuro hay otro idioma, duplica el objeto bajo `messages` y cambia el locale activo. `meta.title` y `meta.description` se mantienen sincronizados manualmente con `index.html`.
- **Configuración:** constantes de marca, URL del repo, licencias y `SYNTHETIC_DEMO` en `apps/web/src/config.ts`. No dupliques la URL del repositorio ni las licencias en componentes.
- **Contenido:** no inventes datos, cifras, nombres, fechas ni fuentes. Los placeholders deben explicar qué vivirá ahí y ofrecer un enlace de retorno. Si el dataset sigue siendo sintético, `SYNTHETIC_DEMO` debe permanecer en `true` y el banner visible.
- **Enlaces externos:** `target="_blank" rel="noopener noreferrer"` (o deja que `LinkButton` lo añada). No uses iframes ni recursos remotos.
- **Responsive:** mobile-first. Verifica al menos 360 px, 768 px y 1280 px sin scroll horizontal. Los botones/enlaces táctiles principales deben alcanzar ~44 px.
- **Biome:** `biome.json` tiene activado `css.parser.tailwindDirectives` para `@theme`. Formatea con `pnpm exec biome check --write apps/web docs/design-system.md` antes de commitear.

## 5. Reglas de accesibilidad

Objetivo: **WCAG 2.2 AA** en todo el sitio.

- **Landmarks:** un `header`, un `nav` con `aria-label`, un `main#main-content` (con `tabIndex={-1}`) y un `footer`. `SiteLayout` ya los provee; las páginas no deben repetirlos.
- **Encabezados:** exactamente un `h1` por página; no saltes niveles (`h1` → `h2` → `h3`). Usa `SectionHeading as="h1"` para el título de página y `h2`/`h3` para secciones y tarjetas.
- **Foco visible:** nunca uses `outline: none` salvo el caso documentado `[tabindex="-1"]:focus`; no ocultes el foco con `overflow-hidden` sin comprobar el anillo. Los componentes ya heredan el foco global; en fondos tinta añade `surface-dark` a la sección.
- **Teclado:** todo control debe ser alcanzable con Tab y activarse con Enter/Espacio. El menú móvil usa un `<button>` con `aria-expanded`, `aria-controls`, cierre con Escape y devolución de foco. Cualquier diálogo futuro debe atrapar el foco, cerrarse con Escape y restaurar el foco al elemento que lo abrió.
- **Nombres accesibles:** botones solo-icono requieren `aria-label`; iconos decorativos `aria-hidden="true"`; SVG decorativos `aria-hidden="true"` y `focusable="false"`; figuras con `<figcaption>`. Los enlaces deben ser distinguibles sin depender solo del color (subrayado o cambio de forma/contexto).
- **Estados:** `StatusPill`/`Badge` siempre con texto; no comuniques estados únicamente por color. No uses `danger` para señalar personas: la presunción de inocencia es también una regla de interfaz.
- **Formularios (olas futuras):** `<label>` visible asociado, errores con `aria-describedby`/`aria-invalid`, mensajes de estado con `role="status"` cuando corresponda, y no usar placeholders como única etiqueta.
- **Movimiento:** respeta `prefers-reduced-motion` (ya cubierto globalmente); evita parpadeos, autoplay y animaciones esenciales para entender datos.
- **Idioma:** `index.html` declara `lang="es"`. Los textos de i18n deben estar en español neutro y claro.
- **Pruebas:** cada feature debe añadir tests con Testing Library consultando por rol/nombre accesible, no por clases ni `data-testid` innecesarios. El setup (`src/test/setup.ts`) limpia el DOM, el hash y el título entre tests.

## 6. Estructura y guía para olas 1-2

```text
apps/web/src/
  app/          App (HashRouter), paths, usePageTitle
  components/
    layout/     SiteLayout, SiteHeader, SiteFooter, DemoBanner, SkipLink, Wordmark
    ui/         Button, Badge, StatusPill, Card, Panel, Container, SectionHeading, EmptyState
  lib/          cn
  pages/        HomePage, ExplorerPage, placeholders y NotFoundPage
  styles/       tokens.css, base.css, index.css
  test/         setup.ts
  config.ts     constantes de marca, SYNTHETIC_DEMO, licencias y repo
  i18n.ts       textos centralizados
  main.tsx      fuentes autoalojadas + estilos + montaje
```

- Crea las features nuevas en `apps/web/src/features/<feature>/` y conéctalas sustituyendo el elemento de ruta correspondiente en `apps/web/src/app/App.tsx` (o reemplazando la página de `src/pages/`). Mantén `SiteLayout` como padre para conservar banner, header, footer y skip link.
- Para el explorador real (`/explorar`), conserva la cabecera con `SectionHeading` y sustituye el `EmptyState` por el layout del grafo y sus controles. Recuerda qué significa cada color de eje y no muestres una puntuación como probabilidad.
- Para fichas (`/persona/:id`, `/organizacion/:id`, `/caso/:codigo`, `/fuente/:id`), mantén `usePageTitle` y la estructura de retorno; muestra estados de carga/error/vacío con `EmptyState` en lugar de datos inventados.
- Añade los textos nuevos a `i18n.ts` y los tests correspondientes; ejecuta antes del PR:

```bash
pnpm --filter @aco/web typecheck
pnpm --filter @aco/web test
pnpm --filter @aco/web build
pnpm exec biome check apps/web docs/design-system.md
```

- Revisa que `dist/index.html` use rutas relativas (`./assets/...`) y que no haya URLs externas de fuentes, scripts, estilos ni imágenes.

## 7. Lenguaje visual del grafo (v2)

El esquema de portada y el grafo del explorador deben contar **la misma historia visual**. La fuente de verdad en código es `apps/web/src/features/graph/palette.ts`; el esquema SVG de la portada puede importar esos valores (o duplicar exactamente los mismos hexadecimales si se mantiene la referencia) y la leyenda del explorador debe describir la misma gramática.

### Gramática

| Elemento                           | Forma y tratamiento                                                                                                                                                                                                                                                                |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Persona**                        | Círculo con relleno papel (`#fffdf8`), **anillo** y **punto interior** en el color de su banda de conducta propia. Escala petróleo secuencial: `none #8d998f`, `low #7fa396`, `medium #538d80`, `high #28645a`, `critical #123f39`. El tamaño crece con el grado (escala acotada). |
| **Organización**                   | Cuadrado redondeado tipo ficha editorial: relleno ocre claro (`#f6e9d2`), borde ocre (`#8a5a12`) y una pequeña marca/regla interior ocre. No compite con la escala petróleo de las personas.                                                                                       |
| **Vínculo activo**                 | Línea continua fina y algo translúcida del color de su familia: familia `#9b5b50`, negocios `#3f6b7a`, política `#77608f`, legal `#7c7464`.                                                                                                                                        |
| **Vínculo finalizado o disputado** | Línea **discontinua** del color de su familia. La discontinuidad es la misma señal que aparece en el esquema de portada y en la leyenda.                                                                                                                                           |
| **Selección / foco**               | El nodo seleccionado crece ligeramente y muestra etiqueta tipo ficha; sus aristas incidentes se refuerzan (opacidad y grosor) y el resto se atenúa. Los vecinos directos se mantienen nítidos.                                                                                     |
| **Exposición de entorno**          | Nunca se codifica con color, tamaño ni calor en el grafo. Solo se muestra con su explicación en el panel de nodo y en la ficha.                                                                                                                                                    |

### Lienzo y etiquetas

- Fondo papel elevado (`#fffdf8`) con retícula editorial muy sutil, marcas de registro en las esquinas o elementos equivalentes muy contenidos; nada de estética hacker ni neones.
- Etiquetas con tipografía sans pequeña sobre una ficha de papel (`#fffdf8`) con borde/regla fina y, como máximo, una sombra muy suave. Evita saturar: en reposo solo unos pocos nodos destacados; al seleccionar o pasar el cursor, el nodo y sus vecinos relevantes.
- Los tooltips de nodo y arista siguen el mismo lenguaje: nombre, tipo, banda/estado, grado o familia/estado del vínculo; para aristas, muestra la muestra de línea (continua o discontinua) y su color.
- Todo el texto de leyenda debe ser explícito: "Persona", "Organización", "Vínculo activo", "Vínculo finalizado o disputado" y las cuatro familias. No debe quedar ninguna línea punteada sin explicación.

### Portada (`HeroGraphMotif`)

- El esquema de la portada es una **miniatura editorial del mismo grafo**, no un diagrama con tipos de nodo que el explorador no tiene: solo personas (anillo + punto), organizaciones (ficha ocre) y vínculos (continua = activa; discontinua = finalizada o disputada). Los casos y las fuentes se explican en el texto como contenido de las fichas, no como nodos del grafo.
- La leyenda de la figura debe coincidir con la del explorador. Está prohibido mostrar un rombo de "caso" o un anillo de "fuente" como si fueran nodos del grafo si el explorador no los dibuja.
- Mantén la retícula, las marcas de esquina, la órbita punteada y la jerarquía editorial; el motivo debe verse como un plano preciso y cuidado, coherente con el canvas real.

### Reglas de implementación

- El canvas WebGL puede usar primitivas personalizadas de Sigma 4 (formas SDF y capas de arista, p. ej. `layerDashed` de `sigma/rendering`) o una capa de superposición, siempre que se preserven hover, clic, selección, rendimiento con 1.150 nodos / 5.000 aristas y accesibilidad (la lista/directorio y la búsqueda siguen siendo la vía accesible).
- No cambies el significado de los datos ni los contratos: los filtros, el panel y la leyenda deben seguir usando `@aco/schema` y `src/lib/labels.ts`.
- Respeta `prefers-reduced-motion`; sin animaciones esenciales ni parpadeos.

### Notas de integración (Ola de pulido · PR-QA)

- **Cabecera del explorador:** se compactó en escritorio (`h1` en una línea, descripción de dos líneas y paddings reducidos) para que el canvas gane protagonismo en 1440×900. El `h1` pasa a «Grafo de personas, organizaciones y vínculos» para no sugerir que los casos o las fuentes sean nodos del grafo.
- **Escala y etiquetas:** en reposo los nodos usan escala de overview ×0.72 (×0.82 en móvil) y las etiquetas-ficha solo se aceptan sin colisiones dentro del marco editorial; al seleccionar o enfocar, la ficha del nodo seleccionado se dibuja en DOM (con línea guía si se separa) y los vecinos se etiquetan con la misma lógica sin solape.
- **Coherencia verificada:** la suite E2E comprueba que la leyenda de portada y la del explorador comparten exactamente las etiquetas clave y que el esquema de portada es decorativo (`aria-hidden`), sin presentar «Caso» ni «Fuente» como tipos de nodo.
