import { defineConfig } from "vitest/config";

// Los tests de integración validan, generan y construyen el fixture demo completo
// (~7.200 archivos). En runners de CI lentos pueden superar el timeout por defecto
// de 5 s, así que damos margen sin ocultar cuelgues reales.
export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
