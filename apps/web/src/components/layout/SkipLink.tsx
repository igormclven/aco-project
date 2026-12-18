import type { MouseEvent } from "react";
import { copy } from "../../i18n";

/**
 * Con HashRouter el hash forma parte de la ruta, así que interceptamos el clic
 * para mover el foco al contenido sin cambiar de ruta ni provocar un 404.
 */
export function SkipLink() {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    document.getElementById("main-content")?.focus();
  }

  return (
    // biome-ignore lint/a11y/useValidAnchor: el skip link debe ser un enlace para entrar en el orden de tabulación sin cambiar la ruta hash
    <a
      href="#main-content"
      onClick={handleClick}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-3 focus:text-sm focus:font-medium focus:text-paper focus:shadow-panel focus:outline-highlight-soft"
    >
      {copy.skipLink}
    </a>
  );
}
