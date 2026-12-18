import type { EmbeddedArtifacts } from "@aco/schema";

declare global {
  /**
   * Mapa opcional de artefactos inyectado por el export offline antes del bundle.
   * Claves: rutas relativas POSIX dentro del directorio de artefactos.
   */
  var __ACO_EMBEDDED_ARTIFACTS__: EmbeddedArtifacts | undefined;
}

/**
 * Devuelve el mapa de artefactos embebidos si existe y es un objeto; `null` en caso contrario.
 * Es seguro llamarlo en SSR o en tests donde el global no está definido.
 */
export function getEmbeddedArtifacts(): EmbeddedArtifacts | null {
  const embedded = globalThis.__ACO_EMBEDDED_ARTIFACTS__;
  if (embedded === null || typeof embedded !== "object") return null;
  return embedded;
}
