import { ARTIFACT_FILES } from "@aco/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestArtifacts, TEST_IDS } from "../test/fixtures";
import { getEmbeddedArtifacts } from "./embedded";
import { type ArtifactDatasetRepositoryOptions, createArtifactRepository } from "./repository";

type FetchInput = string | URL | Request;

const BASE_URL = "https://example.test/app/";

function jsonResponse(
  data: unknown,
  init: { ok?: boolean; status?: number; statusText?: string } = {},
): Response {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    statusText: init.statusText ?? "OK",
    json: async () => data,
  } as Response;
}

function invalidJsonResponse(): Response {
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => {
      throw new SyntaxError("Unexpected token");
    },
  } as unknown as Response;
}

function urlOf(input: FetchInput): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function pathFromUrl(url: string): string {
  const { pathname } = new URL(url);
  const marker = "/artifacts/";
  const index = pathname.indexOf(marker);
  return index >= 0 ? pathname.slice(index + marker.length) : pathname;
}

function fixtureMap(): Record<string, unknown> {
  const artifacts = createTestArtifacts();
  return {
    [ARTIFACT_FILES.manifest]: artifacts.manifest,
    [ARTIFACT_FILES.graph]: artifacts.graph,
    [ARTIFACT_FILES.profiles]: artifacts.profiles,
    [ARTIFACT_FILES.searchIndex]: artifacts.searchIndex,
    [ARTIFACT_FILES.sources]: artifacts.sources,
    [ARTIFACT_FILES.personDetail(TEST_IDS.personAna)]: artifacts.personDetails[TEST_IDS.personAna],
    [ARTIFACT_FILES.personDetail(TEST_IDS.personBruno)]:
      artifacts.personDetails[TEST_IDS.personBruno],
    [ARTIFACT_FILES.organizationDetail(TEST_IDS.organization)]:
      artifacts.organizationDetails[TEST_IDS.organization],
    [ARTIFACT_FILES.caseDetail(TEST_IDS.case)]: artifacts.caseDetails[TEST_IDS.case],
  };
}

function createFetchSpy(resolver: (url: string) => Response | Promise<Response>) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (input: FetchInput) => {
    const url = urlOf(input);
    calls.push(url);
    return resolver(url);
  });

  const fetcher = fetchMock as unknown as typeof fetch;

  return { calls, fetcher, fetchMock };
}

function createRepo(options: ArtifactDatasetRepositoryOptions) {
  return createArtifactRepository({ baseUrl: BASE_URL, ...options });
}

beforeEach(() => {
  Reflect.deleteProperty(globalThis, "__ACO_EMBEDDED_ARTIFACTS__");
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, "__ACO_EMBEDDED_ARTIFACTS__");
});

describe("ArtifactDatasetRepository", () => {
  it("loadBootstrap pide en paralelo las 4 rutas bajo artifacts/ y ensambla el resultado", async () => {
    const artifacts = createTestArtifacts();
    const map = fixtureMap();
    const { calls, fetcher } = createFetchSpy((url) => {
      return jsonResponse(map[pathFromUrl(url)]);
    });
    const repo = createRepo({ fetcher });

    const promise = repo.loadBootstrap();

    // Las cuatro peticiones se inician de forma síncrona antes de esperar.
    expect(calls).toHaveLength(4);
    const expectedUrls = [
      ARTIFACT_FILES.manifest,
      ARTIFACT_FILES.graph,
      ARTIFACT_FILES.profiles,
      ARTIFACT_FILES.searchIndex,
    ].map((path) => new URL(`artifacts/${path}`, BASE_URL).href);
    expect(new Set(calls)).toEqual(new Set(expectedUrls));

    const bootstrap = await promise;
    expect(bootstrap).toEqual({
      manifest: artifacts.manifest,
      graph: artifacts.graph,
      profiles: artifacts.profiles,
      searchIndex: artifacts.searchIndex,
    });
  });

  it("loadSources y las fichas usan las rutas de ARTIFACT_FILES", async () => {
    const artifacts = createTestArtifacts();
    const map = fixtureMap();
    const { calls, fetcher } = createFetchSpy((url) => jsonResponse(map[pathFromUrl(url)]));
    const repo = createRepo({ fetcher });

    await expect(repo.loadSources()).resolves.toEqual(artifacts.sources);
    expect(calls.at(-1)).toBe(new URL("artifacts/sources.json", BASE_URL).href);

    await expect(repo.loadPersonDetail(TEST_IDS.personAna)).resolves.toEqual(
      artifacts.personDetails[TEST_IDS.personAna],
    );
    expect(calls.at(-1)).toBe(new URL("artifacts/details/persons/per_ana.json", BASE_URL).href);

    await expect(repo.loadOrganizationDetail(TEST_IDS.organization)).resolves.toEqual(
      artifacts.organizationDetails[TEST_IDS.organization],
    );
    expect(calls.at(-1)).toBe(
      new URL("artifacts/details/organizations/org_constructora.json", BASE_URL).href,
    );

    await expect(repo.loadCaseDetail(TEST_IDS.case)).resolves.toEqual(
      artifacts.caseDetails[TEST_IDS.case],
    );
    expect(calls.at(-1)).toBe(
      new URL("artifacts/details/cases/ACO-XX-2026-0001.json", BASE_URL).href,
    );
  });

  it("cachea por promesa bootstrap, sources y cada ficha", async () => {
    const map = fixtureMap();
    const { calls, fetcher } = createFetchSpy((url) => jsonResponse(map[pathFromUrl(url)]));
    const repo = createRepo({ fetcher });

    const bootstrap1 = repo.loadBootstrap();
    const bootstrap2 = repo.loadBootstrap();
    expect(bootstrap2).toBe(bootstrap1);
    await bootstrap1;
    await repo.loadBootstrap();
    expect(calls).toHaveLength(4);

    const sources1 = repo.loadSources();
    const sources2 = repo.loadSources();
    expect(sources2).toBe(sources1);
    await sources1;
    await repo.loadSources();
    expect(calls).toHaveLength(5);

    const ana1 = repo.loadPersonDetail(TEST_IDS.personAna);
    const ana2 = repo.loadPersonDetail(TEST_IDS.personAna);
    expect(ana2).toBe(ana1);
    await ana1;
    await repo.loadPersonDetail(TEST_IDS.personAna);
    expect(calls).toHaveLength(6);

    await repo.loadPersonDetail(TEST_IDS.personBruno);
    expect(calls).toHaveLength(7);
    await repo.loadPersonDetail(TEST_IDS.personBruno);
    expect(calls).toHaveLength(7);
  });

  it("en modo embebido no llama a fetch, resuelve claves y tiene prioridad sobre la red", async () => {
    const artifacts = createTestArtifacts();
    const map = fixtureMap();
    const fetcher = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch;
    const repo = createRepo({ embedded: map, fetcher });

    await expect(repo.loadBootstrap()).resolves.toEqual({
      manifest: artifacts.manifest,
      graph: artifacts.graph,
      profiles: artifacts.profiles,
      searchIndex: artifacts.searchIndex,
    });
    await expect(repo.loadSources()).resolves.toEqual(artifacts.sources);
    await expect(repo.loadPersonDetail(TEST_IDS.personAna)).resolves.toEqual(
      artifacts.personDetails[TEST_IDS.personAna],
    );
    await expect(repo.loadOrganizationDetail(TEST_IDS.organization)).resolves.toEqual(
      artifacts.organizationDetails[TEST_IDS.organization],
    );
    await expect(repo.loadCaseDetail(TEST_IDS.case)).resolves.toEqual(
      artifacts.caseDetails[TEST_IDS.case],
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("en modo embebido lanza un error claro con la ruta si falta una clave", async () => {
    const map = fixtureMap();
    const partial = { ...map };
    delete partial[ARTIFACT_FILES.graph];
    const fetcher = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch;
    const repo = createRepo({ embedded: partial, fetcher });

    await expect(repo.loadBootstrap()).rejects.toThrow(/graph\.json/);
    expect(fetcher).not.toHaveBeenCalled();

    const withoutDetail = { ...map };
    delete withoutDetail[ARTIFACT_FILES.personDetail(TEST_IDS.personAna)];
    const repoWithoutDetail = createRepo({ embedded: withoutDetail, fetcher });
    await expect(repoWithoutDetail.loadPersonDetail(TEST_IDS.personAna)).rejects.toThrow(
      /details\/persons\/per_ana\.json/,
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("un mapa embebido vacío activa modo embebido y no cae a fetch", async () => {
    const fetcher = vi.fn(async () => jsonResponse({})) as unknown as typeof fetch;
    const repo = createRepo({ embedded: {}, fetcher });

    await expect(repo.loadSources()).rejects.toThrow(/sources\.json/);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("por defecto lee el global embebido en cada carga y embedded: null lo desactiva", async () => {
    const artifacts = createTestArtifacts();
    const map = fixtureMap();
    const { fetcher, calls } = createFetchSpy((url) => jsonResponse(map[pathFromUrl(url)]));

    const repo = createRepo({ fetcher });
    // El global se define después de crear el repositorio: debe leerse en la carga.
    globalThis.__ACO_EMBEDDED_ARTIFACTS__ = map;
    expect(getEmbeddedArtifacts()).toBe(map);

    await expect(repo.loadSources()).resolves.toEqual(artifacts.sources);
    expect(calls).toHaveLength(0);

    const fetchRepo = createRepo({ embedded: null, fetcher });
    await expect(fetchRepo.loadSources()).resolves.toEqual(artifacts.sources);
    expect(calls).toHaveLength(1);
  });

  it("propaga error con ruta y status cuando la respuesta no es OK", async () => {
    const { fetcher } = createFetchSpy(() =>
      jsonResponse({}, { ok: false, status: 404, statusText: "Not Found" }),
    );
    const repo = createRepo({ fetcher });

    await expect(repo.loadSources()).rejects.toThrow(/sources\.json/);
    await expect(repo.loadSources()).rejects.toThrow(/404/);
  });

  it("propaga error con ruta cuando el JSON es inválido", async () => {
    const { fetcher } = createFetchSpy(() => invalidJsonResponse());
    const repo = createRepo({ fetcher });

    await expect(repo.loadPersonDetail(TEST_IDS.personAna)).rejects.toThrow(
      /JSON inválido.*details\/persons\/per_ana\.json|details\/persons\/per_ana\.json.*JSON inválido/,
    );
  });

  it("tras un fallo elimina la promesa cacheada y un segundo intento vuelve a pedir", async () => {
    const artifacts = createTestArtifacts();
    const map = fixtureMap();
    let manifestAttempts = 0;
    const { calls, fetcher } = createFetchSpy((url) => {
      const path = pathFromUrl(url);
      if (path === ARTIFACT_FILES.manifest) {
        manifestAttempts += 1;
        if (manifestAttempts === 1) {
          return jsonResponse({}, { ok: false, status: 503, statusText: "Service Unavailable" });
        }
      }
      return jsonResponse(map[path]);
    });
    const repo = createRepo({ fetcher });

    await expect(repo.loadBootstrap()).rejects.toThrow(/manifest\.json/);
    expect(calls).toHaveLength(4);

    const bootstrap = await repo.loadBootstrap();
    expect(bootstrap.manifest).toEqual(artifacts.manifest);
    expect(calls).toHaveLength(8);

    let detailAttempts = 0;
    const detailCalls: string[] = [];
    const detailFetcher = (async (input: string | URL | Request) => {
      const url = urlOf(input);
      detailCalls.push(url);
      const path = pathFromUrl(url);
      if (path === ARTIFACT_FILES.personDetail(TEST_IDS.personAna)) {
        detailAttempts += 1;
        if (detailAttempts === 1) {
          return jsonResponse({}, { ok: false, status: 500, statusText: "Internal Server Error" });
        }
      }
      return jsonResponse(map[path]);
    }) as unknown as typeof fetch;
    const detailRepo = createRepo({ fetcher: detailFetcher });

    await expect(detailRepo.loadPersonDetail(TEST_IDS.personAna)).rejects.toThrow(/per_ana\.json/);
    await expect(detailRepo.loadPersonDetail(TEST_IDS.personAna)).resolves.toEqual(
      artifacts.personDetails[TEST_IDS.personAna],
    );
    expect(detailCalls.filter((url) => pathFromUrl(url).endsWith("per_ana.json"))).toHaveLength(2);
  });

  it("resuelve baseUrl absoluta (string o URL) y relativa contra document.baseURI", async () => {
    const map = fixtureMap();
    const absolute = createFetchSpy((url) => jsonResponse(map[pathFromUrl(url)]));
    const absoluteRepo = createRepo({
      baseUrl: "https://cdn.example.test/apps/aco/",
      fetcher: absolute.fetcher,
    });
    await absoluteRepo.loadSources();
    expect(absolute.calls[0]).toBe(
      new URL("artifacts/sources.json", "https://cdn.example.test/apps/aco/").href,
    );

    const urlBase = new URL("https://cdn.example.test/url/");
    const urlCalls = createFetchSpy((url) => jsonResponse(map[pathFromUrl(url)]));
    const urlRepo = createRepo({ baseUrl: urlBase, fetcher: urlCalls.fetcher });
    await urlRepo.loadSources();
    expect(urlCalls.calls[0]).toBe(new URL("artifacts/sources.json", urlBase).href);

    const relative = createFetchSpy((url) => jsonResponse(map[pathFromUrl(url)]));
    const relativeRepo = createRepo({ baseUrl: "/sub/ruta/", fetcher: relative.fetcher });
    await relativeRepo.loadSources();
    expect(relative.calls[0]).toBe(
      new URL("artifacts/sources.json", new URL("/sub/ruta/", document.baseURI)).href,
    );

    const defaulted = createFetchSpy((url) => jsonResponse(map[pathFromUrl(url)]));
    const defaultRepo = createArtifactRepository({ fetcher: defaulted.fetcher });
    await defaultRepo.loadSources();
    expect(defaulted.calls[0]).toBe(new URL("artifacts/sources.json", document.baseURI).href);
  });

  it("rechaza IDs inválidos antes de construir rutas de artefactos", async () => {
    let calls = 0;
    const repo = createArtifactRepository({
      baseUrl: "https://example.test/",
      fetcher: (async () => {
        calls += 1;
        return jsonResponse({});
      }) as unknown as typeof fetch,
    });

    for (const id of ["../manifest", "per_ana/../../manifest", "per_ana?x=1", "", "per_ana.json"]) {
      await expect(repo.loadPersonDetail(id)).rejects.toThrow(/ID de persona inválido/);
    }
    for (const id of ["../x", "org_001/../x", "org_001?x=1", ""]) {
      await expect(repo.loadOrganizationDetail(id)).rejects.toThrow(/ID de organización inválido/);
    }
    for (const id of ["aco-xx-2026-0001", "ACO-XX-2026-0001/../x", "ACO-XX-2026-0001?x=1"]) {
      await expect(repo.loadCaseDetail(id)).rejects.toThrow(/ID de caso inválido/);
    }
    expect(calls).toBe(0);
  });
});
