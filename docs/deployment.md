# Despliegue, publicación y uso offline de ACO

Guía operativa para construir, empaquetar, verificar y publicar el Observatorio Anticorrupción:
sitio estático en GitHub Pages, release con checksums y export offline en un único HTML.

## 1. Requisitos

- **Node.js 24** y **pnpm 12** (ver `packageManager` y `engines` en `package.json`).
- **`zip`** y **`unzip`** para empaquetar y comprobar el ZIP estático del release.
- **`sha256sum`** (Linux; en macOS `shasum -a 256`) para verificar checksums.
- **Python 3** (opcional) o `pnpm exec serve` para servir el sitio estático en local.
- **Chromium de Playwright** para las verificaciones: `pnpm exec playwright install chromium`
  (en CI se instala con `--with-deps chromium`).

No hay backend, base de datos ni servicios externos en tiempo de ejecución. Todo el sitio se
sirve como archivos estáticos y no requiere secretos.

## 2. Construcción local

```bash
pnpm install --frozen-lockfile
pnpm data:build        # valida fixtures/demo y genera apps/web/public/artifacts/
pnpm build             # datos + build web normal en apps/web/dist/ (con CSP)
pnpm build:offline     # datos + release/observatorio-offline.html (un único HTML)
pnpm release:prepare   # datos + web normal + offline + ZIP + checksums + manifest + LEEME.txt
```

Directorios generados (todos ignorados por Git):

- `apps/web/dist/`: build web normal para publicar por HTTP (incluye `artifacts/`).
- `apps/web/dist-offline/`: salida temporal del build de Vite en modo offline; solo contiene
  `index.html` y se sobrescribe en cada build.
- `release/`: paquete de publicación listo para adjuntar a una release de GitHub.

Verificaciones disponibles:

```bash
pnpm test:csp        # requiere pnpm build; valida CSP en vite preview con Playwright
pnpm test:offline    # requiere release/observatorio-offline.html; smoke test en file:// sin red
```

### Cómo se construye cada artefacto

- **Build web normal (`pnpm build`)**: `pnpm data:build` genera los artefactos JSON en
  `apps/web/public/artifacts/` y Vite compila la app con `base: "./"` (rutas relativas) en
  `apps/web/dist/`. `vite.config.ts` inyecta la meta CSP solo en este build de producción.
- **Export offline (`pnpm build:offline`)**: `tools/offline/build-offline.ts` ejecuta Vite con
  `--mode offline` (`vite-plugin-singlefile` inlinea JS, CSS y fuentes; `codeSplitting: false`
  integra también el chunk perezoso de `GraphCanvas`), lee y minifica los 1.405 JSON de
  artefactos, los incrusta como `globalThis.__ACO_EMBEDDED_ARTIFACTS__` antes del módulo de la
  app y convierte el favicon en data URL. El resultado es `release/observatorio-offline.html`,
  autocontenido y sin peticiones de red.
- **Empaquetado (`tools/offline/package-release.ts`)**: crea el ZIP del build web normal,
  `LEEME.txt`, `release-manifest.json` y `SHA256SUMS`. El script falla si el HTML offline o el
  build normal no existen o si `dist/index.html` no lleva la CSP esperada.

## 3. Estructura y verificación de `release/`

| Archivo                     | Contenido                                                                       |
| --------------------------- | ------------------------------------------------------------------------------- |
| `observatorio-offline.html` | App completa (código, fuentes, estilos, grafo y dataset) en un HTML.            |
| `observatorio-static.zip`   | Contenido de `apps/web/dist/` con `index.html` en la raíz del ZIP.              |
| `SHA256SUMS`                | SHA-256 de `LEEME.txt`, el HTML offline y el ZIP (`sha256sum -c`).              |
| `release-manifest.json`     | Metadatos del dataset, tag/ref/commit y lista de archivos con tamaño y SHA-256. |
| `LEEME.txt`                 | Instrucciones breves de uso offline, servidor local y checksums.                |

```bash
cd release
sha256sum -c SHA256SUMS
unzip -l observatorio-static.zip | head
unzip -tq observatorio-static.zip
```

- `SHA256SUMS` **no** incluye `release-manifest.json` ni a sí mismo para evitar recursión.
- El ZIP se genera con `zip -X` y una lista ordenada de archivos. Los timestamps de los archivos
  se fijan a la fecha `asOf` del dataset (medianoche UTC), de modo que dos builds del mismo
  commit con las mismas herramientas producen los mismos hashes.
- `release-manifest.json` no incluye timestamps de generación. `tag` y `ref` salen de
  `RELEASE_TAG` (o de `GITHUB_REF_NAME` si no se pasa tag) y `commit` del `HEAD` de Git.
  El tag del workflow de release se pasa como `RELEASE_TAG`.
- Tamaño de referencia con el fixture demo (1.000 personas, 150 organizaciones, 250 casos,
  5.000 relaciones, 750 fuentes): HTML offline ≈ 12,5 MB (11,9 MiB) y ZIP ≈ 3,5 MB.

## 4. Uso offline

### HTML único

1. Copia `release/observatorio-offline.html` a cualquier equipo.
2. Ábrelo con doble clic (`file://`) en un navegador moderno con WebGL 2.
3. No necesita red: el dataset (`manifest.json`, `graph.json`, `profiles.json`,
   `search-index.json`, `sources.json` y las 1.400 fichas de `details/`) va incrustado y la
   capa de datos lo resuelve sin `fetch`. Funcionan inicio, explorador con grafo, búsqueda,
   filtros, deep links (`#/explorar?nodo=per_000004`), fichas de persona, organización, caso y
   fuente, metodología y datos.
4. Si el navegador no soporta WebGL 2, el grafo muestra un aviso y el buscador y las fichas
   siguen operativos.

`pnpm test:offline` abre el HTML con Chromium headless sobre `file://`, activa
`context.setOffline(true)` tras la carga inicial, registra peticiones/consola/errores y comprueba
banner sintético, fuentes, grafo WebGL, panel de nodo, búsqueda, fichas, metodología, datos y
que no haya ninguna petición `http(s)`. La captura opcional se guarda en
`/tmp/opencode/observatorio-offline-smoke.png` (fuera del repositorio).

### ZIP estático

El ZIP contiene el sitio normal con `fetch` a `artifacts/`. **No abras `index.html` con
`file://`**: el navegador bloquea las lecturas `fetch` de archivos locales. Sírvelo por HTTP:

```bash
unzip observatorio-static.zip -d observatorio-static
cd observatorio-static
python3 -m http.server 8080
# abre http://localhost:8080/
```

Alternativa con Node.js:

```bash
pnpm exec serve observatorio-static -l 8080
```

La app usa `HashRouter` y `base: "./"`, así que funciona en cualquier subruta sin reglas de
reescritura del servidor.

## 5. GitHub Pages

El workflow `.github/workflows/deploy.yml` se ejecuta en cada push a `main` y también de forma
manual (`workflow_dispatch`). Permisos mínimos: `contents: read`, `pages: write`,
`id-token: write`. La concurrencia usa `group: pages` con `cancel-in-progress: false` para
encolar despliegues y no interrumpir una publicación en curso.

Pasos para activarlo la primera vez:

1. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Haz push a `main` (o lanza **Actions → Deploy a GitHub Pages → Run workflow**).
3. El job `build` instala con lockfile, ejecuta `pnpm build`, configura Pages y sube
   `apps/web/dist` con las actions oficiales (`configure-pages@v5`,
   `upload-pages-artifact@v3`); el job `deploy` publica con `deploy-pages@v4` en el
   environment `github-pages`.
4. URL esperada: <https://igormclven.github.io/aco-project/>.

El workflow no usa secretos: solo el `GITHUB_TOKEN` implícito con los permisos indicados. La URL
de Pages no se escribe en el código de la app; las rutas relativas `./` permiten servirla en
cualquier subruta.

## 6. Releases de GitHub

El workflow `.github/workflows/release.yml` se dispara con tags `v*` o manualmente
(`workflow_dispatch` con input `tag`). Permisos: `contents: write`.

Crear y publicar un tag:

```bash
git tag v0.1.0-demo
git push origin v0.1.0-demo
```

Qué hace el workflow:

1. Checkout con `fetch-depth: 0`; valida que el tag exista en `refs/tags/`, empieza por `v` y
   hace checkout de ese tag exacto. Si se lanza a mano sin input y sin estar sobre un tag, falla
   con un mensaje claro; si el tag indicado no existe, también falla (no crea tags).
2. Instala con `pnpm install --frozen-lockfile` e instala Chromium
   (`pnpm exec playwright install --with-deps chromium`).
3. Ejecuta `pnpm release:prepare` con `RELEASE_TAG=<tag>`, comprueba `sha256sum -c SHA256SUMS`
   y la integridad del ZIP, ejecuta `pnpm test:csp` y `pnpm test:offline`.
4. Publica o actualiza la GitHub Release del tag con `gh release create` / `gh release upload
   --clobber` (sin acciones de terceros) adjuntando: `observatorio-offline.html`,
   `observatorio-static.zip`, `SHA256SUMS`, `release-manifest.json` y `LEEME.txt`.

Reconstruir un release en local desde un tag:

```bash
git checkout v0.1.0-demo
pnpm install --frozen-lockfile
pnpm release:prepare
pnpm test:offline
RELEASE_TAG=v0.1.0-demo pnpm release:prepare
```

Con el mismo commit, lockfile y versión de `zip`, los hashes de `SHA256SUMS` son reproducibles.

## 7. CSP de producción

El build web normal (`pnpm build`) inyecta esta meta en `apps/web/dist/index.html`:

```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
img-src 'self' data:; font-src 'self' data:; connect-src 'self';
object-src 'none'; base-uri 'self'; form-action 'none'
```

- `script-src 'self'`: solo scripts propios (incluido el chunk perezoso `GraphCanvas`). No se usa
  `'unsafe-inline'` ni `'unsafe-eval'`. Zod v4 sondea `new Function` al construir esquemas;
  aunque captura la excepción, el navegador registraría una violación de CSP. El banner de
  Rolldown en `vite.config.ts` activa `globalThis.__zod_globalConfig.jitless = true` al inicio
  del bundle para evitar el sondeo sin tocar el código fuente ni debilitar la política.
- `style-src 'self' 'unsafe-inline'`: React/Tailwind usan atributos `style` inline (posiciones
  de tooltips, colores de nodos, etc.).
- `img-src 'self' data:` y `font-src 'self' data:`: favicon y fuentes autoalojadas; en el build
  normal las fuentes son archivos propios y en offline van como data URLs.
- `connect-src 'self'`: `fetch` de `artifacts/*.json` en el mismo origen.
- `object-src 'none'`, `base-uri 'self'`, `form-action 'none'`: endurecimiento sin uso actual.
- No se aplica en `vite dev` (HMR usa scripts inline) ni en el export offline.

`pnpm test:csp` sirve `apps/web/dist` con `vite preview` y comprueba con Playwright en inicio,
explorador con grafo WebGL, ficha de persona y metodología: meta CSP activa, 0 eventos
`securitypolicyviolation`, 0 errores de consola, fuentes `Inter Variable` y `Newsreader Variable`
cargadas, peticiones solo al mismo origen y respuestas 200 de artefactos y del chunk perezoso.

### Por qué el HTML offline no lleva CSP

`release/observatorio-offline.html` embebe todo el JavaScript, el CSS, el dataset y las fuentes
en el propio documento. Una CSP con `script-src 'self'` bloquearía los scripts inline y haría
inviable el archivo. El export offline es un artefacto local de confianza que se abre con
`file://` sin red; su integridad se verifica con el SHA-256 de `SHA256SUMS`, no con CSP. No se
debe servir el HTML offline como si fuera una página pública con la misma política.

### Cabeceras en otros hostings

La meta CSP del build cubre navegadores modernos en cualquier hosting estático. Si quieres
además cabeceras HTTP (incluida `frame-ancestors`, que no funciona en `<meta>`), puedes añadir
la misma política y cabeceras de endurecimiento en el hosting:

- **Netlify / Cloudflare Pages** (`_headers` en la raíz del sitio publicado, por ejemplo
  copiándolo a `apps/web/public/_headers` antes de construir):
  `Content-Security-Policy: <misma política>; frame-ancestors 'none'`
  `X-Content-Type-Options: nosniff`
  `Referrer-Policy: strict-origin-when-cross-origin`
- **Nginx**:
  `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'" always;`
  `add_header X-Content-Type-Options "nosniff" always;`
- **GitHub Pages** no permite cabeceras personalizadas; aplica la meta CSP incluida en el HTML.

No añadas `'unsafe-eval'` ni scripts inline adicionales: si una dependencia futura rompe la CSP,
corrige la causa y amplía `pnpm test:csp`.

## 8. Mirrors, replicación y limitaciones

- Cualquier hosting estático (Nginx, Apache, Caddy, S3, Netlify, Cloudflare Pages, GitLab
  Pages, un servidor local) o repositorio espejo puede servir el contenido descomprimido de
  `observatorio-static.zip` o el propio ZIP; no hay backend ni dependencias de runtime.
- El build es reproducible con el lockfile (`pnpm install --frozen-lockfile`), el dataset
  versionado en Git y las herramientas del sistema (`zip`). El export offline es el artefacto
  más portable: un único archivo que no depende de ningún servidor.
- Los release assets incluyen `SHA256SUMS`, `release-manifest.json` y `LEEME.txt` para
  archivar, replicar y verificar sin confiar en la disponibilidad de GitHub.
- Los datos del MVP son **sintéticos**; el banner y el `manifest.json` lo indican. Las fuentes
  externas enlazadas conservan sus propios derechos (código AGPL-3.0-only, datos CC BY-SA 4.0).
- **Limitaciones:** GitHub Pages, Actions y Releases dependen del proveedor; si no están
  disponibles, el HTML offline y el ZIP publicado en un espejo siguen funcionando. El grafo del
  explorador requiere WebGL 2 (sin él, el buscador y las fichas siguen disponibles). Abrir el
  `index.html` del ZIP por `file://` no funciona por las restricciones de `fetch` del navegador;
  para uso sin servidor usa el HTML offline.
