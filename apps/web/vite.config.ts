import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/**
 * Política CSP del build web de producción (servido por HTTP en Pages o
 * cualquier hosting estático). El export offline en un único HTML no la
 * incluye porque sus scripts y estilos son inline.
 */
export const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

/**
 * Zod v4 comprueba si puede usar `new Function` al construir esquemas; aunque
 * captura la excepción, el navegador registra una violación de `script-src`
 * bajo una CSP sin `'unsafe-eval'`. El banner del bundle activa su modo
 * `jitless` antes de ejecutar cualquier módulo, sin tocar el código fuente.
 */
const ZOD_JITLESS_BANNER = "globalThis.__zod_globalConfig ??= { jitless: true };\n";

/** Inyecta la meta CSP solo en el build de producción normal (no dev, no offline). */
function productionCspPlugin(): Plugin {
  return {
    name: "aco:production-csp",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const meta = `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`;
        return html.replace(
          /([ \t]*)<\/head>/,
          (_match, indent: string) => `${indent}  ${meta}\n${indent}</head>`,
        );
      },
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const isBuild = command === "build";
  const isOffline = mode === "offline";

  return {
    base: "./",
    plugins: [
      react(),
      tailwindcss(),
      ...(isBuild && !isOffline ? [productionCspPlugin()] : []),
      ...(isOffline ? [viteSingleFile()] : []),
    ],
    ...(isOffline
      ? {
          // El export offline embebe los artefactos y el favicon desde el script
          // de empaquetado; no hace falta copiar `public/` (18 MB de JSON).
          publicDir: false,
        }
      : {}),
    build: {
      ...(isOffline ? { outDir: "dist-offline", emptyOutDir: true } : {}),
      rolldownOptions: {
        output: {
          postBanner: ZOD_JITLESS_BANNER,
        },
      },
    },
  };
});
