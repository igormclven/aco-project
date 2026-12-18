import { RELATIONSHIP_FAMILIES } from "@aco/schema";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../app/App";
import { copy } from "../i18n";
import { RELATIONSHIP_FAMILY_LABELS } from "../lib/labels";

function renderHome() {
  window.history.replaceState(null, "", "/#/");
  return render(<App />);
}

describe("página de inicio", () => {
  it("presenta el hero editorial con los CTA a explorar y metodología", () => {
    renderHome();

    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(copy.home.hero.titleLead);
    expect(heading).toHaveTextContent(copy.home.hero.titleAccent);

    const primaryCta = screen.getByRole("link", { name: copy.home.hero.primaryCta });
    expect(primaryCta).toHaveAttribute("href", "#/explorar");
    const secondaryCta = screen.getByRole("link", {
      name: copy.home.hero.secondaryCta,
    });
    expect(secondaryCta).toHaveAttribute("href", "#/metodologia");

    fireEvent.click(primaryCta);
    expect(window.location.hash).toBe("#/explorar");
    expect(
      screen.getByRole("heading", { level: 1, name: copy.explorer.title }),
    ).toBeInTheDocument();
  });

  it("explica los dos ejes separados y aclara que no son probabilidades", () => {
    renderHome();

    expect(
      screen.getByRole("heading", { level: 2, name: copy.home.axes.title }),
    ).toBeInTheDocument();
    for (const axis of copy.home.axes.items) {
      expect(screen.getByRole("heading", { level: 3, name: axis.title })).toBeInTheDocument();
    }
    expect(screen.getByText(copy.home.axes.disclaimer)).toBeInTheDocument();
  });

  it("enumera los tres principios y muestra la leyenda v2 del esquema del grafo", () => {
    renderHome();

    for (const principle of copy.home.principles.items) {
      expect(screen.getByRole("heading", { level: 3, name: principle.title })).toBeInTheDocument();
    }
    expect(screen.getByText(copy.home.hero.figureLabel)).toBeInTheDocument();
    expect(screen.getByText(copy.home.hero.figureCaption)).toBeInTheDocument();
    expect(screen.getByText(copy.home.hero.figurePlate)).toBeInTheDocument();
    for (const label of [
      copy.home.hero.legend.person,
      copy.home.hero.legend.organization,
      copy.home.hero.legend.linkActive,
      copy.home.hero.legend.linkEnded,
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText(copy.home.hero.legend.familiesLabel)).toBeInTheDocument();
    for (const family of RELATIONSHIP_FAMILIES) {
      expect(screen.getByText(RELATIONSHIP_FAMILY_LABELS[family])).toBeInTheDocument();
    }
    expect(screen.getByText(copy.home.hero.legend.note)).toBeInTheDocument();

    const figure = screen.getByRole("figure");
    expect(figure).toContainElement(screen.getByText(copy.home.hero.figureCaption));
    expect(figure.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});
