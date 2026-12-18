import type { SearchEntry, SearchEntryKind } from "@aco/schema";
import { describe, expect, it } from "vitest";
import { createSearchEngine, normalizeSearchText } from "./search";

interface EntryInput {
  id: string;
  kind: SearchEntryKind;
  title: string;
  subtitle?: string;
  searchText?: string;
}

function makeEntry(input: EntryInput): SearchEntry {
  return {
    id: input.id,
    kind: input.kind,
    title: input.title,
    subtitle: input.subtitle ?? "",
    searchText: input.searchText ?? normalizeSearchText(`${input.id} ${input.title}`),
  };
}

function ids(entries: readonly SearchEntry[]): string[] {
  return entries.map((entry) => entry.id);
}

describe("normalizeSearchText", () => {
  it("pasa a minúsculas, quita diacríticos y colapsa espacios", () => {
    expect(normalizeSearchText("  José   Pérez  ")).toBe("jose perez");
    expect(normalizeSearchText("ÑANDÚ\tÁrbol\n")).toBe("nandu arbol");
    expect(normalizeSearchText("   ")).toBe("");
  });
});

describe("createSearchEngine", () => {
  const entries: SearchEntry[] = [
    makeEntry({
      id: "per_maria",
      kind: "person",
      title: "María José Fernández",
      searchText: normalizeSearchText(
        "per_maria Maria Jose Fernandez, jueza, Tribunal Supremo, resumen público",
      ),
    }),
    makeEntry({
      id: "per_carlos",
      kind: "person",
      title: "Carlos Andino",
      searchText: normalizeSearchText(
        "per_carlos Carlos Andino alias El Tuerto, gerente de contratos",
      ),
    }),
    makeEntry({
      id: "org_constructora",
      kind: "organization",
      title: "Constructora Andina S.A.",
      searchText: normalizeSearchText("org_constructora Constructora Andina S.A. empresa"),
    }),
    makeEntry({
      id: "ACO-XX-2026-0001",
      kind: "case",
      title: "Caso de contratación",
      searchText: normalizeSearchText(
        "ACO-XX-2026-0001 Caso de contratación, soborno, licitación pública",
      ),
    }),
  ];

  it("devuelve [] para query vacía o solo espacios", () => {
    const engine = createSearchEngine(entries);
    expect(engine.search("")).toEqual([]);
    expect(engine.search("   \t\n ")).toEqual([]);
  });

  it("encuentra por nombre con y sin acentos", () => {
    const engine = createSearchEngine(entries);
    expect(ids(engine.search("María José"))[0]).toBe("per_maria");
    expect(ids(engine.search("maria jose"))[0]).toBe("per_maria");
    expect(ids(engine.search("JOSÉ FERNÁNDEZ"))[0]).toBe("per_maria");
  });

  it("encuentra por alias, texto de búsqueda e id de caso", () => {
    const engine = createSearchEngine(entries);
    expect(ids(engine.search("El Tuerto"))).toContain("per_carlos");
    expect(ids(engine.search("soborno"))).toContain("ACO-XX-2026-0001");
    expect(ids(engine.search("ACO-XX-2026-0001"))[0]).toBe("ACO-XX-2026-0001");
    expect(ids(engine.search("aco-xx-2026-0001"))[0]).toBe("ACO-XX-2026-0001");
  });

  it("tolera errores tipográficos", () => {
    const engine = createSearchEngine(entries);
    expect(ids(engine.search("constructroa"))).toContain("org_constructora");
    expect(ids(engine.search("fernanzez"))).toContain("per_maria");
  });

  it("prioriza coincidencias exactas de id o título y luego prefijos de título", () => {
    const rankingEntries: SearchEntry[] = [
      makeEntry({ id: "per_ana_maria", kind: "person", title: "Ana María" }),
      makeEntry({ id: "ACO-XX-2026-0002", kind: "case", title: "Caso Ana" }),
      makeEntry({ id: "per_ana", kind: "person", title: "Ana" }),
      makeEntry({ id: "ACO-XX-2026-0001", kind: "case", title: "Otro caso" }),
    ];
    const engine = createSearchEngine(rankingEntries);

    const nameResults = ids(engine.search("ana"));
    expect(nameResults[0]).toBe("per_ana");
    expect(nameResults[1]).toBe("per_ana_maria");
    expect(nameResults).toContain("ACO-XX-2026-0002");

    const idResults = ids(engine.search("ACO-XX-2026-0001"));
    expect(idResults[0]).toBe("ACO-XX-2026-0001");
  });

  it("filtra por kinds después de buscar aunque haya muchos resultados de otro tipo", () => {
    const many: SearchEntry[] = [];
    for (let index = 0; index < 30; index += 1) {
      many.push(
        makeEntry({
          id: `per_${index}`,
          kind: "person",
          title: `Persona ${index}`,
          searchText: `per_${index} persona ${index} comun`,
        }),
      );
    }
    many.push(
      makeEntry({
        id: "ACO-XX-2026-0009",
        kind: "case",
        title: "Caso especial",
        searchText: "aco-xx-2026-0009 caso especial comun",
      }),
    );
    const engine = createSearchEngine(many);

    const onlyCases = engine.search("comun", { kinds: ["case"], limit: 5 });
    expect(ids(onlyCases)).toEqual(["ACO-XX-2026-0009"]);
    expect(engine.search("comun", { kinds: ["organization"] })).toEqual([]);
    expect(engine.search("comun", { kinds: [] })).toEqual([]);
    expect(engine.search("comun", { kinds: ["person"] })).toHaveLength(20);
  });

  it("aplica limit con valor por defecto 20", () => {
    const many: SearchEntry[] = Array.from({ length: 25 }, (_, index) =>
      makeEntry({
        id: `per_${index}`,
        kind: "person",
        title: `Común ${index}`,
      }),
    );
    const engine = createSearchEngine(many);

    expect(engine.search("comun")).toHaveLength(20);
    expect(ids(engine.search("comun", { limit: 3 }))).toEqual(["per_0", "per_1", "per_2"]);
    expect(engine.search("comun", { limit: 0 })).toEqual([]);
  });

  it("es determinista y no muta las entradas", () => {
    const snapshot = JSON.stringify(entries);
    const engine = createSearchEngine(entries);

    const first = ids(engine.search("constructora andina"));
    const second = ids(engine.search("constructora andina"));
    const third = ids(createSearchEngine(entries).search("constructora andina"));

    expect(second).toEqual(first);
    expect(third).toEqual(first);
    expect(JSON.stringify(entries)).toBe(snapshot);
    expect(engine.search("El Tuerto")[0]).toBe(entries[1]);
  });

  it("devuelve [] con índice vacío", () => {
    const engine = createSearchEngine([]);
    expect(engine.search("ana")).toEqual([]);
  });
});
