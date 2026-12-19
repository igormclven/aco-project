import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, gotoHash, nodePanel, test, waitForExplorerCanvas } from "./helpers";

interface RouteAudit {
  name: string;
  path: string;
  waitReady: (page: Page) => Promise<void>;
}

const auditRoutes: RouteAudit[] = [
  {
    name: "portada",
    path: "/",
    waitReady: async (page) => {
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");
    },
  },
  {
    name: "explorador (grafo)",
    path: "/explorar",
    waitReady: waitForExplorerCanvas,
  },
  {
    name: "explorador con nodo",
    path: "/explorar?nodo=per_000004",
    waitReady: async (page) => {
      await waitForExplorerCanvas(page);
      await expect(
        nodePanel(page).getByRole("heading", { level: 2, name: "Inés Rivas Gómez" }),
      ).toBeVisible();
    },
  },
  {
    name: "explorador (directorio)",
    path: "/explorar?vista=directorio",
    waitReady: async (page) => {
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByText("Mostrando 1–25 de 1.150")).toBeVisible();
    },
  },
  {
    name: "ficha de persona",
    path: "/persona/per_000004",
    waitReady: async (page) => {
      await expect(page.getByRole("heading", { level: 1, name: "Inés Rivas Gómez" })).toBeVisible();
      await expect(page.getByText("Nivel A:")).toBeVisible();
    },
  },
  {
    name: "ficha de persona con señalamientos",
    path: "/persona/per_000941",
    waitReady: async (page) => {
      await expect(
        page.getByRole("heading", { level: 1, name: "Iván Jaramillo Cano" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { level: 2, name: "Señalamientos no verificados" }),
      ).toBeVisible();
    },
  },
  {
    name: "ficha de organización",
    path: "/organizacion/org_001",
    waitReady: async (page) => {
      await expect(
        page.getByRole("heading", { level: 1, name: "Holding Saltos Ltda." }),
      ).toBeVisible();
    },
  },
  {
    name: "ficha de caso",
    path: "/caso/ACO-XX-2026-0001",
    waitReady: async (page) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Pago de contraprestaciones por adjudicaciones en la región norte",
      );
    },
  },
  {
    name: "ficha de fuente",
    path: "/fuente/src_000002",
    waitReady: async (page) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Reporte regional — src_000002",
      );
    },
  },
  {
    name: "metodología",
    path: "/metodologia",
    waitReady: async (page) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    },
  },
  {
    name: "datos",
    path: "/datos",
    waitReady: async (page) => {
      await expect(page.getByText("Conteos del dataset")).toBeVisible();
      await expect(page.getByText("1.000", { exact: true })).toBeVisible();
    },
  },
  {
    name: "404",
    path: "/ruta-inexistente",
    waitReady: async (page) => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta página no existe");
    },
  },
];

function describeViolations(violations: Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"]) {
  return violations
    .map(
      (violation) =>
        `- [${violation.impact ?? "unknown"}] ${violation.id}: ${violation.help} (${violation.nodes.length} nodos)\n${violation.nodes
          .slice(0, 5)
          .map((node) => `    ${node.target.join(" ")}`)
          .join("\n")}`,
    )
    .join("\n");
}

test.describe("Accesibilidad automatizada (axe-core)", () => {
  for (const route of auditRoutes) {
    test(`${route.name}: sin violaciones de axe`, async ({ page }) => {
      await gotoHash(page, route.path);
      await route.waitReady(page);

      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations,
        `Violaciones de axe en ${route.path}:\n${describeViolations(results.violations)}`,
      ).toEqual([]);
    });
  }
});

test.describe("Accesibilidad manual", () => {
  test("el skip link recibe foco, lleva el foco a <main> y no rompe la ruta hash", async ({
    page,
  }) => {
    await gotoHash(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");

    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => ({
      tag: document.activeElement?.tagName ?? "",
      text: document.activeElement?.textContent?.trim() ?? "",
      outlineStyle: getComputedStyle(document.activeElement as Element).outlineStyle,
      outlineWidth: getComputedStyle(document.activeElement as Element).outlineWidth,
    }));
    expect(focused.tag).toBe("A");
    expect(focused.text).toBe("Saltar al contenido");
    expect(focused.outlineStyle).toBe("solid");
    expect(focused.outlineWidth).toBe("2px");
    await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeVisible();

    await page.keyboard.press("Enter");
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.id ?? ""))
      .toBe("main-content");
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");
    await expect(
      page.getByRole("heading", { level: 1, name: "Esta página no existe" }),
    ).toHaveCount(0);
  });

  test("los controles clave muestran foco visible con teclado", async ({ page }) => {
    await gotoHash(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");

    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (element === null) return null;
      const style = getComputedStyle(element);
      return {
        tag: element.tagName,
        href: element.getAttribute("href"),
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    expect(focus).not.toBeNull();
    expect(focus?.href).toBe("#/");
    expect(focus?.outlineStyle).toBe("solid");
    expect(focus?.outlineWidth).toBe("2px");
  });

  test("cada ruta tiene exactamente un h1", async ({ page }) => {
    for (const route of auditRoutes) {
      await gotoHash(page, route.path);
      await route.waitReady(page);
      await expect(page.locator("h1"), `h1 único en ${route.path}`).toHaveCount(1);
    }
  });

  test("los índices internos de persona y metodología se usan con teclado sin romper la ruta hash", async ({
    page,
  }) => {
    await gotoHash(page, "/persona/per_000004");
    await expect(page.getByRole("heading", { level: 1, name: "Inés Rivas Gómez" })).toBeVisible();

    const personNav = page.getByRole("navigation", { name: "Índice de la ficha" });
    await expect(personNav).toBeVisible();
    await personNav.getByRole("button", { name: "Resumen", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(personNav.getByRole("button", { name: "Casos", exact: true })).toBeFocused();

    await personNav.getByRole("button", { name: "Fuentes", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#ficha-fuentes")).toBeInViewport();
    await expect(page.locator("#ficha-fuentes")).toBeFocused();
    await expect(page).toHaveURL(/#\/persona\/per_000004$/);

    await gotoHash(page, "/metodologia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    const toc = page.getByRole("navigation", { name: "Índice de la metodología" });
    await expect(toc).toBeVisible();
    await toc.getByRole("button", { name: "Límites", exact: true }).focus();
    await page.keyboard.press("Space");
    await expect(page.locator("#limites")).toBeInViewport();
    await expect(page).toHaveURL(/#\/metodologia$/);
  });
});

test.describe("Accesibilidad móvil", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("el menú móvil abre, cierra con Escape y devuelve el foco al botón", async ({ page }) => {
    await gotoHash(page, "/");
    const menuButton = page.getByRole("button", { name: "Abrir menú" });
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await menuButton.click();
    await expect(page.getByRole("button", { name: "Cerrar menú" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    const mobileMenu = page.locator("header nav div[id]");
    await expect(mobileMenu).toBeVisible();
    await expect(mobileMenu.getByRole("link", { name: "Explorador", exact: true })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Abrir menú" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(page.getByRole("button", { name: "Abrir menú" })).toBeFocused();
    await expect(mobileMenu).toBeHidden();
  });
});

test.describe("Movimiento reducido", () => {
  test.use({ reducedMotion: "reduce" });

  test("la app sigue siendo navegable con prefers-reduced-motion", async ({ page }) => {
    await gotoHash(page, "/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Corrupción, evidencia");

    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);
    await expect(page.getByText("1.150 nodos · 5.000 aristas")).toBeVisible();

    await gotoHash(page, "/metodologia");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cómo leer la evidencia");
    await page.getByRole("button", { name: "Límites", exact: true }).click();
    await expect(page.locator("#limites")).toBeInViewport();
  });
});
