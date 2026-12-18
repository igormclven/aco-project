import { Menu, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { paths } from "../../app/paths";
import { copy } from "../../i18n";
import { cn } from "../../lib/cn";
import { Container } from "../ui/Container";
import { Wordmark } from "./Wordmark";

const navItems = [
  { to: paths.home, label: copy.nav.items.home, end: true },
  { to: paths.explorer, label: copy.nav.items.explorer, end: false },
  { to: paths.methodology, label: copy.nav.items.methodology, end: false },
  { to: paths.data, label: copy.nav.items.data, end: false },
] as const;

function desktopLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    "relative inline-flex items-center rounded-sm px-0.5 py-2 text-sm font-medium transition-colors duration-150",
    "after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[1.5px] after:origin-center after:rounded-full after:bg-accent after:transition-transform after:duration-200",
    isActive
      ? "text-ink after:scale-x-100"
      : "text-ink-muted after:scale-x-0 hover:text-ink hover:after:scale-x-100 hover:after:bg-rule-strong",
  );
}

function mobileLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    "flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
    isActive ? "bg-accent-soft text-accent-strong" : "text-ink hover:bg-paper-sunk",
  );
}

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const location = useLocation();

  // Cerrar el menú móvil al cambiar de ruta.
  // biome-ignore lint/correctness/useExhaustiveDependencies: el cierre depende solo del cambio de pathname
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Escape cierra el menú y devuelve el foco al botón que lo abrió.
  useEffect(() => {
    if (!menuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper/95 backdrop-blur-sm">
      <Container className="flex h-16 items-center justify-between gap-4 sm:h-[4.5rem]">
        <Wordmark onClick={() => setMenuOpen(false)} />

        <div className="flex items-center gap-2">
          <nav aria-label={copy.nav.label}>
            <ul className="hidden items-center gap-7 md:flex">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end} className={desktopLinkClass}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>

            <div
              id={menuId}
              hidden={!menuOpen}
              className="absolute inset-x-0 top-full border-b border-rule bg-paper shadow-panel md:hidden"
            >
              <Container className="py-3">
                <ul className="flex flex-col gap-1">
                  {navItems.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        className={mobileLinkClass}
                        onClick={() => setMenuOpen(false)}
                      >
                        {({ isActive }) => (
                          <>
                            <span>{item.label}</span>
                            {isActive ? (
                              <span
                                aria-hidden="true"
                                className="size-1.5 shrink-0 rounded-full bg-accent"
                              />
                            ) : null}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </Container>
            </div>
          </nav>

          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-md border border-rule-strong bg-paper-raised text-ink transition duration-150 ease-out hover:border-ink-faint hover:bg-paper-sunk aria-expanded:border-accent/30 aria-expanded:bg-accent-soft aria-expanded:text-accent-strong md:hidden"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? copy.nav.closeMenu : copy.nav.openMenu}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
            ) : (
              <Menu aria-hidden="true" className="size-5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </Container>
    </header>
  );
}
