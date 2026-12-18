import { useEffect } from "react";
import { APP_NAME } from "../config";
import { copy } from "../i18n";

/** Actualiza el título del documento; sin argumento usa el título completo de la app. */
export function usePageTitle(title?: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : copy.meta.title;
  }, [title]);
}
