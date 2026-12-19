import { expect, gotoHash, test, waitForExplorerCanvas } from "./helpers";

const CORE_LEGEND_LABELS = [
  "Persona",
  "Organización",
  "Vínculo activo",
  "Vínculo finalizado o disputado",
] as const;

const FAMILY_LEGEND_LABELS = ["Familia", "Negocios", "Política", "Legal"] as const;

function normalizeTexts(values: string[]): string[] {
  return values.map((value) => value.replace(/\s+/g, " ").trim());
}

test.describe("Coherencia visual entre portada y explorador", () => {
  test("las etiquetas clave de la leyenda de portada y de la del explorador son idénticas", async ({
    page,
  }) => {
    await gotoHash(page, "/");
    const figure = page.getByRole("figure");
    const homeLists = figure.getByRole("list");
    await expect(homeLists).toHaveCount(2);

    const homeCore = normalizeTexts(await homeLists.nth(0).getByRole("listitem").allTextContents());
    const homeFamilies = normalizeTexts(
      await homeLists.nth(1).getByRole("listitem").allTextContents(),
    );
    expect(homeCore).toEqual([...CORE_LEGEND_LABELS]);
    expect(homeFamilies).toEqual([...FAMILY_LEGEND_LABELS]);

    await gotoHash(page, "/explorar");
    await waitForExplorerCanvas(page);
    const legend = page.getByRole("region", { name: "Leyenda" });
    await expect(legend).toBeVisible();
    const allLegendItems = normalizeTexts(await legend.getByRole("listitem").allTextContents());
    const explorerCore = allLegendItems.slice(0, CORE_LEGEND_LABELS.length);
    const explorerFamilies = allLegendItems.slice(-FAMILY_LEGEND_LABELS.length);

    expect(explorerCore).toEqual(homeCore);
    expect(explorerFamilies).toEqual(homeFamilies);
    for (const notANodeType of ["Caso", "Fuente"]) {
      expect(allLegendItems).not.toContain(notANodeType);
    }
    await expect(legend.getByRole("heading", { level: 3, name: "Conducta propia" })).toBeVisible();
  });
});
