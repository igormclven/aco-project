import type {
  ArtifactManifest,
  Case,
  CaseDetail,
  CaseSummary,
  Editorial,
  EntitySummary,
  GraphArtifact,
  Organization,
  OrganizationDetail,
  Person,
  PersonCaseInvolvement,
  PersonDetail,
  PersonProfile,
  PersonRelationshipItem,
  ProfilesArtifact,
  SearchEntry,
  Signal,
  Source,
  SourcesArtifact,
} from "@aco/schema";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { DatasetProvider, type DatasetRepository } from "../../data";

export const ENTITY_TEST_IDS = {
  personAna: "per_ana",
  personBruno: "per_bruno",
  personContext: "per_contexto",
  personSignals: "per_senales",
  organization: "org_constructora",
  case: "ACO-XX-2026-0001",
  caseExonerating: "ACO-XX-2026-0002",
  relationshipAnaBruno: "rel_ana_bruno",
  relationshipAnaOrg: "rel_ana_org",
  relationshipBrunoOrg: "rel_bruno_org",
  relationshipContextAna: "rel_contexto_ana",
  sourceA: "src_a",
  sourceB: "src_b",
  sourceC: "src_c",
  signalAna: "sig_ana",
  signalContext: "sig_contexto",
  signalOrganization: "sig_org",
} as const;

export const ENTITY_TEST_AS_OF = "2026-01-15";
export const ENTITY_TEST_METHODOLOGY = "1.0.0";
export const ENTITY_TEST_BUILD_ID = "0123456789abcdef".repeat(4);

export interface EntityTestArtifacts {
  manifest: ArtifactManifest;
  graph: GraphArtifact;
  profiles: ProfilesArtifact;
  searchIndex: SearchEntry[];
  sources: SourcesArtifact;
  personDetails: Record<string, PersonDetail>;
  organizationDetails: Record<string, OrganizationDetail>;
  caseDetails: Record<string, CaseDetail>;
}

/** Datos sintéticos locales a los tests de fichas; no son datos del producto. */
export function createEntityTestArtifacts(): EntityTestArtifacts {
  const editorial: Editorial = {
    reviewedBy: "test-suite",
    reviewedAt: ENTITY_TEST_AS_OF,
    method: "synthetic",
    adultsOnlyConfirmed: true,
  };

  const sourceA: Source = {
    id: ENTITY_TEST_IDS.sourceA,
    type: "court",
    tier: "A",
    title: "Sentencia judicial de prueba",
    publisher: "Tribunal de prueba",
    url: "https://example.invalid/src_a",
    publishedAt: "2026-01-10",
    retrievedAt: "2026-01-12",
    jurisdiction: "XX",
    notes: "Nota de la fuente judicial de prueba.",
    editorial,
  };
  const sourceB: Source = {
    id: ENTITY_TEST_IDS.sourceB,
    type: "media_investigation",
    tier: "B",
    title: "Investigación periodística de prueba",
    publisher: "Medio de prueba",
    url: "https://example.invalid/src_b",
    publishedAt: "2026-01-11",
    editorial,
  };
  const sourceC: Source = {
    id: ENTITY_TEST_IDS.sourceC,
    type: "social_media",
    tier: "C",
    title: "Comentario en red social de prueba",
    publisher: "Red social de prueba",
    url: "https://example.invalid/src_c",
    publishedAt: "2026-01-12",
    editorial,
  };
  const sources: SourcesArtifact = {
    [sourceA.id]: sourceA,
    [sourceB.id]: sourceB,
    [sourceC.id]: sourceC,
  };

  const personAna: Person = {
    id: ENTITY_TEST_IDS.personAna,
    fullName: "Ana Pérez",
    aliases: ["La Constructora"],
    jurisdiction: "XX-C",
    publicRoles: [
      {
        title: "Directora de obra",
        organizationId: ENTITY_TEST_IDS.organization,
        organizationName: "Constructora Andina S.A.",
        startYear: 2020,
        endYear: 2024,
      },
    ],
    summary: "Persona sintética de prueba con un caso firme y otro eximente.",
    sourceIds: [sourceA.id],
    editorial,
  };
  const personBruno: Person = {
    id: ENTITY_TEST_IDS.personBruno,
    fullName: "Bruno Salas",
    aliases: [],
    jurisdiction: "XX",
    publicRoles: [
      {
        title: "Gerente de contratos",
        organizationId: ENTITY_TEST_IDS.organization,
        organizationName: "Constructora Andina S.A.",
      },
    ],
    summary: "Persona sintética de prueba vinculada a la organización ficticia.",
    sourceIds: [sourceB.id],
    editorial,
  };
  const personContext: Person = {
    id: ENTITY_TEST_IDS.personContext,
    fullName: "Catalina Contexto",
    aliases: [],
    jurisdiction: "XX-N",
    publicRoles: [],
    summary: "Persona sintética sin caso propio, solo contexto documentado.",
    sourceIds: [sourceB.id],
    editorial,
  };
  const personSignals: Person = {
    id: ENTITY_TEST_IDS.personSignals,
    fullName: "Iván Señales",
    aliases: [],
    jurisdiction: "XX",
    publicRoles: [],
    summary: "Persona sintética solo con señalamientos no verificados.",
    sourceIds: [sourceC.id],
    editorial,
  };

  const organization: Organization = {
    id: ENTITY_TEST_IDS.organization,
    name: "Constructora Andina S.A.",
    kind: "company",
    jurisdiction: "XX",
    summary: "Organización sintética de prueba usada en las fichas de entidad.",
    sourceIds: [sourceA.id],
    editorial,
  };

  const relationshipAnaBruno = {
    id: ENTITY_TEST_IDS.relationshipAnaBruno,
    fromId: personAna.id,
    toId: personBruno.id,
    type: "spouse" as const,
    status: "active" as const,
    startDate: "2010-05-01",
    sourceIds: [sourceA.id],
    editorial,
  };
  const relationshipAnaOrg = {
    id: ENTITY_TEST_IDS.relationshipAnaOrg,
    fromId: personAna.id,
    toId: organization.id,
    type: "director" as const,
    status: "active" as const,
    caseId: ENTITY_TEST_IDS.case,
    summary: "Vínculo sintético con la organización de prueba.",
    sourceIds: [sourceB.id],
    editorial,
  };
  const relationshipBrunoOrg = {
    id: ENTITY_TEST_IDS.relationshipBrunoOrg,
    fromId: personBruno.id,
    toId: organization.id,
    type: "employee" as const,
    status: "ended" as const,
    startDate: "2015-01-01",
    endDate: "2019-12-31",
    sourceIds: [sourceB.id],
    editorial,
  };
  const relationshipContextAna = {
    id: ENTITY_TEST_IDS.relationshipContextAna,
    fromId: personContext.id,
    toId: personAna.id,
    type: "sibling" as const,
    status: "active" as const,
    sourceIds: [sourceA.id],
    editorial,
  };

  const signalAna: Signal = {
    id: ENTITY_TEST_IDS.signalAna,
    targetId: personAna.id,
    title: "Señalamiento sintético de prueba",
    description: "Señalamiento no verificado y sintético usado solo en tests.",
    sourceIds: [sourceC.id],
    editorial: { ...editorial, notes: "Nota editorial de prueba." },
  };
  const signalContext: Signal = {
    id: ENTITY_TEST_IDS.signalContext,
    targetId: personSignals.id,
    title: "Comentario viral sintético de prueba",
    description: "Señalamiento no verificado sin caso asociado.",
    sourceIds: [sourceC.id],
    editorial,
  };
  const signalOrganization: Signal = {
    id: ENTITY_TEST_IDS.signalOrganization,
    targetId: organization.id,
    title: "Señalamiento sintético sobre la organización",
    description: "Señalamiento no verificado de la organización de prueba.",
    sourceIds: [sourceC.id],
    editorial,
  };

  const profileAna: PersonProfile = {
    personId: personAna.id,
    methodologyVersion: ENTITY_TEST_METHODOLOGY,
    ownConduct: {
      score: 85,
      band: "critical",
      dominantStatus: "final_conviction",
      contributions: [
        {
          caseId: ENTITY_TEST_IDS.case,
          role: "organizer",
          status: "final_conviction",
          statusDate: "2026-01-10",
          severity: 5,
          sourceTier: "A",
          ageYears: 0.0137,
          factors: {
            status: 1,
            role: 1,
            severity: 1,
            source: 1,
            recency: 0.999,
          },
          weight: 0.85,
        },
      ],
      excludedCount: 1,
    },
    networkExposure: {
      score: 40,
      band: "medium",
      contributions: [
        {
          relationshipId: ENTITY_TEST_IDS.relationshipAnaBruno,
          otherPersonId: personBruno.id,
          relationshipType: "spouse",
          relationshipStatus: "active",
          sourceTier: "A",
          otherScore: 60,
          factors: {
            relationshipType: 0.8,
            otherConduct: 0.6,
            source: 1,
            relationshipStatus: 1,
          },
          weight: 0.4,
        },
      ],
    },
  };
  const profileBruno: PersonProfile = {
    personId: personBruno.id,
    methodologyVersion: ENTITY_TEST_METHODOLOGY,
    ownConduct: {
      score: 35,
      band: "medium",
      dominantStatus: "investigation",
      contributions: [],
      excludedCount: 0,
    },
    networkExposure: {
      score: 0,
      band: "none",
      contributions: [],
    },
  };
  const profileContext: PersonProfile = {
    personId: personContext.id,
    methodologyVersion: ENTITY_TEST_METHODOLOGY,
    ownConduct: {
      score: 0,
      band: "none",
      dominantStatus: "none",
      contributions: [],
      excludedCount: 0,
    },
    networkExposure: {
      score: 25,
      band: "medium",
      contributions: [
        {
          relationshipId: ENTITY_TEST_IDS.relationshipContextAna,
          otherPersonId: personAna.id,
          relationshipType: "sibling",
          relationshipStatus: "active",
          sourceTier: "A",
          otherScore: 85,
          factors: {
            relationshipType: 0.4,
            otherConduct: 0.85,
            source: 1,
            relationshipStatus: 1,
          },
          weight: 0.25,
        },
      ],
    },
  };
  const profileSignals: PersonProfile = {
    personId: personSignals.id,
    methodologyVersion: ENTITY_TEST_METHODOLOGY,
    ownConduct: {
      score: 0,
      band: "none",
      dominantStatus: "none",
      contributions: [],
      excludedCount: 0,
    },
    networkExposure: {
      score: 0,
      band: "none",
      contributions: [],
    },
  };

  const profiles: ProfilesArtifact = {
    methodologyVersion: ENTITY_TEST_METHODOLOGY,
    referenceDate: ENTITY_TEST_AS_OF,
    profiles: {
      [personAna.id]: profileAna,
      [personBruno.id]: profileBruno,
      [personContext.id]: profileContext,
      [personSignals.id]: profileSignals,
    },
  };

  const manifest: ArtifactManifest = {
    schemaVersion: 1,
    dataset: {
      schemaVersion: 1,
      slug: "test-entities",
      title: "Dataset sintético de prueba de fichas",
      description: "Dataset mínimo sintético para pruebas de las fichas de entidad.",
      synthetic: true,
      jurisdiction: "XX",
      asOf: ENTITY_TEST_AS_OF,
    },
    methodologyVersion: ENTITY_TEST_METHODOLOGY,
    buildId: ENTITY_TEST_BUILD_ID,
    counts: {
      persons: 4,
      organizations: 1,
      cases: 2,
      relationships: 4,
      sources: 3,
      signals: 3,
      profiles: 4,
    },
  };

  const graph: GraphArtifact = {
    nodes: [],
    edges: [],
    layout: { algorithm: "forceatlas2", iterations: 300, seed: 42 },
  };

  const caseSummary: CaseSummary = {
    caseId: ENTITY_TEST_IDS.case,
    title: "Caso sintético de contratación",
    caseType: "administrative",
    jurisdiction: "XX",
    status: "final_conviction",
    statusDate: "2026-01-10",
    actType: "public_procurement_fraud",
    severity: 4,
    summary: "Caso sintético de prueba sobre una contratación pública ficticia.",
  };
  const exoneratingSummary: CaseSummary = {
    caseId: ENTITY_TEST_IDS.caseExonerating,
    title: "Caso eximente sintético",
    caseType: "criminal",
    jurisdiction: "XX-C",
    status: "final_acquittal",
    statusDate: "2025-12-20",
    actType: "bribery",
    severity: 3,
    summary: "Caso sintético de prueba con absolución firme.",
  };

  const caseRecord: Case = {
    id: ENTITY_TEST_IDS.case,
    title: caseSummary.title,
    caseType: caseSummary.caseType,
    jurisdiction: caseSummary.jurisdiction,
    status: caseSummary.status,
    statusDate: caseSummary.statusDate,
    openedAt: "2025-11-02",
    actType: caseSummary.actType,
    severity: caseSummary.severity,
    summary: caseSummary.summary,
    sourceIds: [sourceA.id, sourceB.id],
    involvements: [
      {
        personId: personAna.id,
        role: "organizer",
        status: "final_conviction",
        statusDate: "2026-01-10",
        sourceIds: [sourceA.id],
        notes: "Participación firme de prueba.",
      },
      {
        personId: personBruno.id,
        role: "collaborator",
        status: "investigation",
        statusDate: "2026-01-09",
        sourceIds: [sourceB.id],
      },
    ],
    editorial,
  };
  const exoneratingRecord: Case = {
    id: ENTITY_TEST_IDS.caseExonerating,
    title: exoneratingSummary.title,
    caseType: exoneratingSummary.caseType,
    jurisdiction: exoneratingSummary.jurisdiction,
    status: exoneratingSummary.status,
    statusDate: exoneratingSummary.statusDate,
    openedAt: "2025-10-01",
    actType: exoneratingSummary.actType,
    severity: exoneratingSummary.severity,
    summary: exoneratingSummary.summary,
    sourceIds: [sourceB.id],
    involvements: [
      {
        personId: personAna.id,
        role: "perpetrator",
        status: "final_acquittal",
        statusDate: "2025-12-20",
        sourceIds: [sourceB.id],
      },
    ],
    editorial,
  };

  const summaryAna: EntitySummary = {
    id: personAna.id,
    kind: "person",
    label: personAna.fullName,
    jurisdiction: personAna.jurisdiction,
    ownScore: profileAna.ownConduct.score,
    ownBand: profileAna.ownConduct.band,
  };
  const summaryBruno: EntitySummary = {
    id: personBruno.id,
    kind: "person",
    label: personBruno.fullName,
    jurisdiction: personBruno.jurisdiction,
    ownScore: profileBruno.ownConduct.score,
    ownBand: profileBruno.ownConduct.band,
  };
  const summaryOrganization: EntitySummary = {
    id: organization.id,
    kind: "organization",
    label: organization.name,
    jurisdiction: organization.jurisdiction,
  };

  const anaCase: PersonCaseInvolvement = {
    ...caseSummary,
    involvement: {
      role: "organizer",
      status: "final_conviction",
      statusDate: "2026-01-10",
      sourceIds: [sourceA.id],
      notes: "Participación firme de prueba.",
    },
  };
  const anaExoneratingCase: PersonCaseInvolvement = {
    ...exoneratingSummary,
    involvement: {
      role: "perpetrator",
      status: "final_acquittal",
      statusDate: "2025-12-20",
      sourceIds: [sourceB.id],
    },
  };
  const brunoCase: PersonCaseInvolvement = {
    ...caseSummary,
    involvement: {
      role: "collaborator",
      status: "investigation",
      statusDate: "2026-01-09",
      sourceIds: [sourceB.id],
    },
  };

  const anaRelationships: PersonRelationshipItem[] = [
    { relationship: relationshipAnaBruno, other: summaryBruno },
    { relationship: relationshipAnaOrg, other: summaryOrganization },
  ];

  const personDetailAna: PersonDetail = {
    person: personAna,
    profile: profileAna,
    cases: [anaCase, anaExoneratingCase],
    relationships: anaRelationships,
    signals: [signalAna],
    sourceIds: [sourceA.id, sourceB.id, sourceC.id],
  };
  const personDetailBruno: PersonDetail = {
    person: personBruno,
    profile: profileBruno,
    cases: [brunoCase],
    relationships: [
      { relationship: relationshipAnaBruno, other: summaryAna },
      { relationship: relationshipBrunoOrg, other: summaryOrganization },
    ],
    signals: [],
    sourceIds: [sourceA.id, sourceB.id],
  };
  const personDetailContext: PersonDetail = {
    person: personContext,
    profile: profileContext,
    cases: [],
    relationships: [{ relationship: relationshipContextAna, other: summaryAna }],
    signals: [],
    sourceIds: [sourceA.id, sourceB.id],
  };
  const personDetailSignals: PersonDetail = {
    person: personSignals,
    profile: profileSignals,
    cases: [],
    relationships: [],
    signals: [signalContext],
    sourceIds: [sourceC.id],
  };

  const organizationDetail: OrganizationDetail = {
    organization,
    cases: [caseSummary],
    relationships: [
      { relationship: relationshipAnaOrg, other: summaryAna },
      { relationship: relationshipBrunoOrg, other: summaryBruno },
    ],
    signals: [signalOrganization],
    sourceIds: [sourceA.id, sourceB.id, sourceC.id],
  };

  const caseDetail: CaseDetail = {
    case: caseRecord,
    involvements: [
      {
        personId: personAna.id,
        personName: personAna.fullName,
        personJurisdiction: personAna.jurisdiction,
        role: "organizer",
        status: "final_conviction",
        statusDate: "2026-01-10",
        sourceIds: [sourceA.id],
        notes: "Participación firme de prueba.",
        ownScore: profileAna.ownConduct.score,
        ownBand: profileAna.ownConduct.band,
      },
      {
        personId: personBruno.id,
        personName: personBruno.fullName,
        personJurisdiction: personBruno.jurisdiction,
        role: "collaborator",
        status: "investigation",
        statusDate: "2026-01-09",
        sourceIds: [sourceB.id],
        ownScore: profileBruno.ownConduct.score,
        ownBand: profileBruno.ownConduct.band,
      },
    ],
    sourceIds: [sourceA.id, sourceB.id],
  };

  const exoneratingDetail: CaseDetail = {
    case: exoneratingRecord,
    involvements: [
      {
        personId: personAna.id,
        personName: personAna.fullName,
        personJurisdiction: personAna.jurisdiction,
        role: "perpetrator",
        status: "final_acquittal",
        statusDate: "2025-12-20",
        sourceIds: [sourceB.id],
        ownScore: profileAna.ownConduct.score,
        ownBand: profileAna.ownConduct.band,
      },
    ],
    sourceIds: [sourceB.id],
  };

  return {
    manifest,
    graph,
    profiles,
    searchIndex: [],
    sources,
    personDetails: {
      [personAna.id]: personDetailAna,
      [personBruno.id]: personDetailBruno,
      [personContext.id]: personDetailContext,
      [personSignals.id]: personDetailSignals,
    },
    organizationDetails: {
      [organization.id]: organizationDetail,
    },
    caseDetails: {
      [caseRecord.id]: caseDetail,
      [exoneratingRecord.id]: exoneratingDetail,
    },
  };
}

export interface FakeRepositoryOverrides {
  loadBootstrap?: DatasetRepository["loadBootstrap"];
  loadSources?: DatasetRepository["loadSources"];
  loadPersonDetail?: DatasetRepository["loadPersonDetail"];
  loadOrganizationDetail?: DatasetRepository["loadOrganizationDetail"];
  loadCaseDetail?: DatasetRepository["loadCaseDetail"];
}

/** Repositorio falso tipado que sirve los artefactos de prueba desde memoria. */
export function createFakeRepository(
  artifacts: EntityTestArtifacts = createEntityTestArtifacts(),
  overrides: FakeRepositoryOverrides = {},
): DatasetRepository {
  return {
    loadBootstrap:
      overrides.loadBootstrap ??
      (async () => ({
        manifest: artifacts.manifest,
        graph: artifacts.graph,
        profiles: artifacts.profiles,
        searchIndex: artifacts.searchIndex,
      })),
    loadSources: overrides.loadSources ?? (async () => artifacts.sources),
    loadPersonDetail:
      overrides.loadPersonDetail ??
      (async (id: string) => {
        const detail = artifacts.personDetails[id];
        if (detail === undefined) throw new Error(`No existe la persona de prueba ${id}`);
        return detail;
      }),
    loadOrganizationDetail:
      overrides.loadOrganizationDetail ??
      (async (id: string) => {
        const detail = artifacts.organizationDetails[id];
        if (detail === undefined) throw new Error(`No existe la organización de prueba ${id}`);
        return detail;
      }),
    loadCaseDetail:
      overrides.loadCaseDetail ??
      (async (id: string) => {
        const detail = artifacts.caseDetails[id];
        if (detail === undefined) throw new Error(`No existe el caso de prueba ${id}`);
        return detail;
      }),
  };
}

export interface RenderEntityRouteOptions {
  repository: DatasetRepository;
  path: string;
  route: string;
  element: ReactElement;
}

/** Monta una página de entidad con MemoryRouter, DatasetProvider y su parámetro de ruta. */
export function renderEntityRoute({ repository, path, route, element }: RenderEntityRouteOptions) {
  return render(
    <DatasetProvider repository={repository}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={element} />
          <Route path="*" element={<p>Ruta de prueba no encontrada</p>} />
        </Routes>
      </MemoryRouter>
    </DatasetProvider>,
  );
}

export interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

/** Promesa controlable para probar estados de carga y reintentos. */
export function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
