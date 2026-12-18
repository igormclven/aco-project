import type { PersonDetail } from "@aco/schema";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { type ReactNode, StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createTestArtifacts, createTestBootstrap, TEST_IDS } from "../test/fixtures";
import {
  DatasetProvider,
  useBootstrap,
  useCaseDetail,
  useDatasetRepository,
  useOrganizationDetail,
  usePersonDetail,
  useSearchEngine,
  useSources,
} from "./DatasetProvider";
import type { BootstrapData, DatasetRepository } from "./repository";

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createFakeRepository() {
  const artifacts = createTestArtifacts();
  const bootstrap = createTestBootstrap(artifacts);

  const repository = {
    loadBootstrap: vi.fn(async () => bootstrap),
    loadSources: vi.fn(async () => artifacts.sources),
    loadPersonDetail: vi.fn(async (id: string) => {
      const detail = artifacts.personDetails[id];
      if (detail === undefined) throw new Error(`Persona de prueba inexistente: ${id}`);
      return detail;
    }),
    loadOrganizationDetail: vi.fn(async (id: string) => {
      const detail = artifacts.organizationDetails[id];
      if (detail === undefined) throw new Error(`Organización de prueba inexistente: ${id}`);
      return detail;
    }),
    loadCaseDetail: vi.fn(async (id: string) => {
      const detail = artifacts.caseDetails[id];
      if (detail === undefined) throw new Error(`Caso de prueba inexistente: ${id}`);
      return detail;
    }),
  } satisfies DatasetRepository;

  return { artifacts, bootstrap, repository };
}

function createWrapper(repository: DatasetRepository) {
  return ({ children }: { children: ReactNode }) => (
    <DatasetProvider repository={repository}>{children}</DatasetProvider>
  );
}

function BootstrapStatusConsumer({ label }: { label: string }) {
  const resource = useBootstrap();
  return <output data-testid={label}>{resource.status}</output>;
}

function BuildIdProbe() {
  const resource = useBootstrap();
  return (
    <div data-testid="probe">
      {resource.status === "ready" ? resource.data.manifest.buildId : resource.status}
    </div>
  );
}

function BootstrapStatusProbe() {
  const resource = useBootstrap();
  return <div data-testid="strict-probe">{resource.status}</div>;
}

describe("DatasetProvider y hooks de datos", () => {
  it("useBootstrap pasa de loading a ready y expone los datos", async () => {
    const { bootstrap, repository } = createFakeRepository();
    const { result } = renderHook(() => useBootstrap(), {
      wrapper: createWrapper(repository),
    });

    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBeUndefined();
    expect(result.current.error).toBeUndefined();
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
    if (result.current.status === "ready") {
      expect(result.current.data).toEqual(bootstrap);
      expect(result.current.error).toBeUndefined();
    }
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);
  });

  it("dos consumidores simultáneos comparten una sola llamada a loadBootstrap", async () => {
    const { bootstrap, repository } = createFakeRepository();
    const pending = deferred<BootstrapData>();
    repository.loadBootstrap.mockImplementationOnce(() => pending.promise);

    render(
      <DatasetProvider repository={repository}>
        <BootstrapStatusConsumer label="consumidor-a" />
        <BootstrapStatusConsumer label="consumidor-b" />
      </DatasetProvider>,
    );

    expect(screen.getByTestId("consumidor-a")).toHaveTextContent("loading");
    expect(screen.getByTestId("consumidor-b")).toHaveTextContent("loading");
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(bootstrap);
      await pending.promise;
    });

    await waitFor(() => {
      expect(screen.getByTestId("consumidor-a")).toHaveTextContent("ready");
      expect(screen.getByTestId("consumidor-b")).toHaveTextContent("ready");
    });
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);
  });

  it("useBootstrap pasa a error y retry() vuelve a intentar hasta ready", async () => {
    const { bootstrap, repository } = createFakeRepository();
    const retryPending = deferred<BootstrapData>();
    repository.loadBootstrap
      .mockRejectedValueOnce(new Error("fallo de red"))
      .mockImplementationOnce(() => retryPending.promise);

    const { result } = renderHook(() => useBootstrap(), {
      wrapper: createWrapper(repository),
    });

    expect(result.current.status).toBe("loading");
    await waitFor(() => {
      expect(result.current.status).toBe("error");
    });
    if (result.current.status === "error") {
      expect(result.current.error).toBeInstanceOf(Error);
      expect(result.current.error.message).toBe("fallo de red");
      expect(result.current.data).toBeUndefined();
    }
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);

    const retry = result.current.retry;
    act(() => {
      retry();
    });
    expect(result.current.status).toBe("loading");
    expect(result.current.error).toBeUndefined();
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(2);

    await act(async () => {
      retryPending.resolve(bootstrap);
      await retryPending.promise;
    });

    await waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
    if (result.current.status === "ready") {
      expect(result.current.data).toEqual(bootstrap);
    }
  });

  it("usePersonDetail carga, resetea a loading al cambiar de id y reutiliza la caché al volver", async () => {
    const { artifacts, repository } = createFakeRepository();
    const pendingAna = deferred<PersonDetail>();
    const pendingBruno = deferred<PersonDetail>();
    repository.loadPersonDetail.mockImplementation((id: string) => {
      if (id === TEST_IDS.personAna) return pendingAna.promise;
      if (id === TEST_IDS.personBruno) return pendingBruno.promise;
      return Promise.reject(new Error(`ID inesperado: ${id}`));
    });

    const { result, rerender } = renderHook(({ id }: { id: string }) => usePersonDetail(id), {
      initialProps: { id: TEST_IDS.personAna as string },
      wrapper: createWrapper(repository),
    });

    expect(result.current.status).toBe("loading");
    expect(repository.loadPersonDetail).toHaveBeenCalledTimes(1);
    expect(repository.loadPersonDetail).toHaveBeenLastCalledWith(TEST_IDS.personAna);

    await act(async () => {
      pendingAna.resolve(artifacts.personDetails[TEST_IDS.personAna]);
      await pendingAna.promise;
    });
    await waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
    if (result.current.status === "ready") {
      expect(result.current.data.person.id).toBe(TEST_IDS.personAna);
    }

    rerender({ id: TEST_IDS.personBruno });
    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBeUndefined();
    expect(repository.loadPersonDetail).toHaveBeenCalledTimes(2);
    expect(repository.loadPersonDetail).toHaveBeenLastCalledWith(TEST_IDS.personBruno);

    await act(async () => {
      pendingBruno.resolve(artifacts.personDetails[TEST_IDS.personBruno]);
      await pendingBruno.promise;
    });
    await waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
    if (result.current.status === "ready") {
      expect(result.current.data.person.id).toBe(TEST_IDS.personBruno);
    }

    rerender({ id: TEST_IDS.personAna });
    expect(result.current.status).toBe("ready");
    if (result.current.status === "ready") {
      expect(result.current.data.person.id).toBe(TEST_IDS.personAna);
    }
    expect(repository.loadPersonDetail).toHaveBeenCalledTimes(2);
  });

  it("usePersonDetail permite reintentar tras un error", async () => {
    const { artifacts, repository } = createFakeRepository();
    const first = deferred<PersonDetail>();
    const second = deferred<PersonDetail>();
    repository.loadPersonDetail
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);

    const { result } = renderHook(() => usePersonDetail(TEST_IDS.personAna), {
      wrapper: createWrapper(repository),
    });

    await act(async () => {
      first.reject(new Error("ficha caída"));
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(result.current.status).toBe("error");
    });
    if (result.current.status === "error") {
      expect(result.current.error.message).toBe("ficha caída");
    }

    const retry = result.current.retry;
    act(() => {
      retry();
    });
    expect(result.current.status).toBe("loading");
    expect(repository.loadPersonDetail).toHaveBeenCalledTimes(2);

    await act(async () => {
      second.resolve(artifacts.personDetails[TEST_IDS.personAna]);
      await second.promise;
    });
    await waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
    if (result.current.status === "ready") {
      expect(result.current.data.person.id).toBe(TEST_IDS.personAna);
    }
  });

  it("useSources carga las fuentes una sola vez", async () => {
    const { artifacts, repository } = createFakeRepository();
    const { result } = renderHook(() => useSources(), {
      wrapper: createWrapper(repository),
    });

    expect(result.current.status).toBe("loading");
    await waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
    if (result.current.status === "ready") {
      expect(result.current.data).toEqual(artifacts.sources);
    }
    expect(repository.loadSources).toHaveBeenCalledTimes(1);
  });

  it("useOrganizationDetail y useCaseDetail cargan sus fichas", async () => {
    const { artifacts, repository } = createFakeRepository();
    const { result } = renderHook(
      () => ({
        organization: useOrganizationDetail(TEST_IDS.organization),
        caseDetail: useCaseDetail(TEST_IDS.case),
      }),
      { wrapper: createWrapper(repository) },
    );

    expect(result.current.organization.status).toBe("loading");
    expect(result.current.caseDetail.status).toBe("loading");

    await waitFor(() => {
      expect(result.current.organization.status).toBe("ready");
      expect(result.current.caseDetail.status).toBe("ready");
    });

    if (result.current.organization.status === "ready") {
      expect(result.current.organization.data).toEqual(
        artifacts.organizationDetails[TEST_IDS.organization],
      );
    }
    if (result.current.caseDetail.status === "ready") {
      expect(result.current.caseDetail.data).toEqual(artifacts.caseDetails[TEST_IDS.case]);
    }
    expect(repository.loadOrganizationDetail).toHaveBeenCalledWith(TEST_IDS.organization);
    expect(repository.loadCaseDetail).toHaveBeenCalledWith(TEST_IDS.case);
  });

  it("DatasetProvider sin consumidores no llama al repositorio", () => {
    const { repository } = createFakeRepository();

    render(
      <DatasetProvider repository={repository}>
        <div>contenido sin hooks</div>
      </DatasetProvider>,
    );

    expect(screen.getByText("contenido sin hooks")).toBeInTheDocument();
    expect(repository.loadBootstrap).not.toHaveBeenCalled();
    expect(repository.loadSources).not.toHaveBeenCalled();
    expect(repository.loadPersonDetail).not.toHaveBeenCalled();
    expect(repository.loadOrganizationDetail).not.toHaveBeenCalled();
    expect(repository.loadCaseDetail).not.toHaveBeenCalled();
  });

  it("useSearchEngine devuelve el engine memoizado cuando el bootstrap está listo", async () => {
    const { artifacts, repository } = createFakeRepository();
    const { result, rerender } = renderHook(() => useSearchEngine(), {
      wrapper: createWrapper(repository),
    });

    expect(result.current.status).toBe("loading");
    expect(result.current.engine).toBeNull();

    await waitFor(() => {
      expect(result.current.status).toBe("ready");
    });
    if (result.current.status !== "ready") {
      throw new Error("El recurso de búsqueda debería estar listo");
    }

    const engine = result.current.engine;
    expect(result.current.data.searchIndex).toEqual(artifacts.searchIndex);
    expect(engine.search("ana")[0]?.id).toBe(TEST_IDS.personAna);

    rerender();
    expect(result.current.engine).toBe(engine);
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);
  });

  it("useDatasetRepository expone el repositorio inyectado", () => {
    const { repository } = createFakeRepository();
    const { result } = renderHook(() => useDatasetRepository(), {
      wrapper: createWrapper(repository),
    });
    expect(result.current).toBe(repository);
  });

  it("al cambiar el repositorio se resetean las cachés y se recarga con el nuevo", async () => {
    const first = createFakeRepository();
    const second = createFakeRepository();
    const secondBuildId = "f".repeat(64);
    second.bootstrap.manifest.buildId = secondBuildId;

    const { rerender } = render(
      <DatasetProvider repository={first.repository}>
        <BuildIdProbe />
      </DatasetProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("probe")).toHaveTextContent(first.bootstrap.manifest.buildId);
    });
    expect(first.repository.loadBootstrap).toHaveBeenCalledTimes(1);

    rerender(
      <DatasetProvider repository={second.repository}>
        <BuildIdProbe />
      </DatasetProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("probe")).toHaveTextContent(secondBuildId);
    });
    expect(second.repository.loadBootstrap).toHaveBeenCalledTimes(1);
  });

  it("es compatible con StrictMode sin duplicar cargas", async () => {
    const { bootstrap, repository } = createFakeRepository();
    const pending = deferred<BootstrapData>();
    repository.loadBootstrap.mockImplementationOnce(() => pending.promise);

    render(
      <StrictMode>
        <DatasetProvider repository={repository}>
          <BootstrapStatusProbe />
        </DatasetProvider>
      </StrictMode>,
    );

    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(bootstrap);
      await pending.promise;
    });

    await waitFor(() => {
      expect(screen.getByTestId("strict-probe")).toHaveTextContent("ready");
    });
    expect(repository.loadBootstrap).toHaveBeenCalledTimes(1);
  });
});
