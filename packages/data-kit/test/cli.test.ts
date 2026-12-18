import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CliError, findRepoRoot, parseCliArgs, resolveCliPath } from "../src/index";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRootExpected = path.resolve(testDir, "../../..");

describe("CLI de data-kit", () => {
  it("parsea comandos y opciones válidas", () => {
    expect(parseCliArgs(["validate", "--dataset", "fixtures/demo"])).toEqual({
      command: "validate",
      dataset: "fixtures/demo",
      out: undefined,
    });
    expect(parseCliArgs(["generate", "--out=fixtures/demo"])).toEqual({
      command: "generate",
      dataset: undefined,
      out: "fixtures/demo",
    });
    expect(
      parseCliArgs(["build", "--dataset", "fixtures/demo", "--out", "apps/web/public/artifacts"]),
    ).toEqual({
      command: "build",
      dataset: "fixtures/demo",
      out: "apps/web/public/artifacts",
    });
  });

  it("rechaza comandos, opciones o valores faltantes con mensajes claros", () => {
    expect(() => parseCliArgs([])).toThrow(CliError);
    expect(() => parseCliArgs(["desconocido"])).toThrow(/Comando desconocido/);
    expect(() => parseCliArgs(["validate"])).toThrow(/--dataset/);
    expect(() => parseCliArgs(["validate", "--dataset"])).toThrow(/Falta el valor/);
    expect(() => parseCliArgs(["validate", "--out", "x"])).toThrow(/no es válida/);
    expect(() => parseCliArgs(["generate", "--dataset", "x", "--out", "y"])).toThrow(
      /no es válida/,
    );
    expect(() => parseCliArgs(["build", "--dataset", "x"])).toThrow(/--out/);
    expect(() => parseCliArgs(["validate", "--dataset", "x", "--raro"])).toThrow(
      /Argumento desconocido/,
    );
  });

  it("localiza la raíz del repo caminando hacia arriba y resuelve rutas relativas", () => {
    const cliDir = path.resolve(testDir, "../src");
    const repoRoot = findRepoRoot(cliDir);
    expect(repoRoot).toBe(repoRootExpected);
    expect(resolveCliPath("fixtures/demo", repoRoot)).toBe(
      path.join(repoRootExpected, "fixtures/demo"),
    );
    const absolute = path.resolve(testDir, "../package.json");
    expect(resolveCliPath(absolute, repoRoot)).toBe(absolute);
  });
});
