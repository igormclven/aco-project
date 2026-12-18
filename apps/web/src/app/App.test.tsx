import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy } from "../i18n";
import { App } from "./App";

function renderAt(hash: string) {
  window.history.replaceState(null, "", `/${hash}`);
  return render(<App />);
}

function getNav() {
  return screen.getByRole("navigation", { name: copy.nav.label });
}

describe("shell de la aplicación", () => {
  it("renderiza cabecera, navegación, banner sintético, footer y skip link", () => {
    renderAt("#/");

    const header = screen.getByRole("banner");
    expect(within(header).getByText("ACO")).toBeInTheDocument();
    expect(within(header).getByText(copy.app.tagline)).toBeInTheDocument();

    const nav = getNav();
    expect(within(nav).getByRole("link", { name: copy.nav.items.home })).toHaveAttribute(
      "aria-current",
      "page",
    );
    for (const label of [
      copy.nav.items.explorer,
      copy.nav.items.methodology,
      copy.nav.items.data,
    ]) {
      expect(within(nav).getByRole("link", { name: label })).toBeInTheDocument();
    }

    const banner = screen.getByRole("complementary", { name: copy.demoBanner.label });
    expect(banner).toHaveTextContent(copy.demoBanner.title);
    expect(banner).toHaveTextContent(copy.demoBanner.message);
    expect(banner).toHaveTextContent(
      "Datos sintéticos · Esta demo no contiene información sobre personas reales",
    );

    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("link", { name: /AGPL-3\.0-only/ })).toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: /CC BY-SA 4\.0/ })).toBeInTheDocument();
    expect(
      within(footer).getByRole("link", { name: new RegExp(copy.footer.repository) }),
    ).toHaveAttribute("href", "https://github.com/igormclven/aco-project");
    expect(within(footer).getByText(copy.footer.guarantees)).toBeInTheDocument();

    expect(screen.getByRole("link", { name: copy.skipLink })).toBeInTheDocument();
  });

  it("el skip link mueve el foco al contenido sin alterar la ruta hash", () => {
    renderAt("#/");
    const main = screen.getByRole("main");
    const skipLink = screen.getByRole("link", { name: copy.skipLink });

    fireEvent.click(skipLink);

    expect(main).toHaveFocus();
    expect(window.location.hash).toBe("#/");
  });

  it("navega por hash a una ruta placeholder y actualiza el estado activo", async () => {
    renderAt("#/");
    const nav = getNav();
    const methodologyLink = within(nav).getByRole("link", {
      name: copy.nav.items.methodology,
    });

    fireEvent.click(methodologyLink);

    expect(window.location.hash).toBe("#/metodologia");
    expect(
      await screen.findByRole("heading", { level: 1, name: copy.methodology.title }),
    ).toBeInTheDocument();
    expect(methodologyLink).toHaveAttribute("aria-current", "page");
    expect(screen.getByText(copy.methodology.placeholderTitle)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1, name: /Corrupción, evidencia/ })).toBeNull();
  });

  it("muestra el placeholder de rutas dinámicas con su identificador", () => {
    renderAt("#/caso/CASO-DEMO-01");

    expect(
      screen.getByRole("heading", { level: 1, name: copy.entities.case.title }),
    ).toBeInTheDocument();
    expect(screen.getByText("CASO-DEMO-01")).toBeInTheDocument();
    expect(screen.getByText(copy.entities.case.placeholderTitle)).toBeInTheDocument();
  });

  it("abre y cierra el menú móvil de forma accesible", () => {
    renderAt("#/");
    const toggle = screen.getByRole("button", { name: copy.nav.openMenu });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAccessibleName(copy.nav.closeMenu);
    const panelId = toggle.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    const panel = document.getElementById(panelId ?? "");
    expect(panel).toBeInTheDocument();
    expect(panel).not.toHaveAttribute("hidden");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
    expect(panel).toHaveAttribute("hidden");

    fireEvent.click(toggle);
    const openPanel = document.getElementById(panelId ?? "");
    expect(openPanel).toBeInTheDocument();
    if (!openPanel) throw new Error("No se encontró el panel móvil");
    fireEvent.click(within(openPanel).getByRole("link", { name: copy.nav.items.explorer }));

    expect(window.location.hash).toBe("#/explorar");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByRole("heading", { level: 1, name: copy.explorer.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(copy.explorer.placeholderTitle)).toBeInTheDocument();
  });

  it("muestra una página 404 clara para rutas desconocidas", () => {
    renderAt("#/ruta-inexistente");

    expect(
      screen.getByRole("heading", { level: 1, name: copy.notFound.title }),
    ).toBeInTheDocument();
    const homeLink = screen.getByRole("link", { name: copy.notFound.homeCta });
    expect(homeLink).toHaveAttribute("href", "#/");

    fireEvent.click(homeLink);
    expect(window.location.hash).toBe("#/");
    expect(
      screen.getByRole("heading", { level: 1, name: /Corrupción, evidencia/ }),
    ).toBeInTheDocument();
  });
});
