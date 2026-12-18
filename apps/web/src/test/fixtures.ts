import type {
  ArtifactManifest,
  Case,
  CaseDetail,
  CaseSummary,
  DatasetMeta,
  Editorial,
  EntitySummary,
  GraphArtifact,
  Organization,
  OrganizationDetail,
  Person,
  PersonCaseInvolvement,
  PersonDetail,
  PersonProfile,
  ProfilesArtifact,
  Relationship,
  SearchEntry,
  Signal,
  Source,
  SourcesArtifact,
} from "@aco/schema";
import type { BootstrapData } from "../data/repository";

/**
 * IDs canónicos de los fixtures de prueba. Son datos sintéticos exclusivos de tests:
 * no forman parte del producto ni se muestran en la aplicación.
 */
export const TEST_IDS = {
  personAna: "per_ana",
  personBruno: "per_bruno",
  organization: "org_constructora",
  case: "ACO-XX-2026-0001",
  relationshipAnaBruno: "rel_ana_bruno",
  relationshipBrunoOrg: "rel_bruno_org",
  signalAna: "sig_ana_demo",
  sourceA: "src_demo_a",
  sourceB: "src_demo_b",
} as const;

export const TEST_METHODOLOGY_VERSION = "test-1.0.0";
export const TEST_AS_OF = "2026-01-15";

export interface TestArtifacts {
  manifest: ArtifactManifest;
  graph: GraphArtifact;
  profiles: ProfilesArtifact;
  searchIndex: SearchEntry[];
  sources: SourcesArtifact;
  personDetails: Record<string, PersonDetail>;
  organizationDetails: Record<string, OrganizationDetail>;
  caseDetails: Record<string, CaseDetail>;
}

function unionSorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort((a, b) => {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  });
}

/**
 * Construye un conjunto pequeño y tipado de artefactos que cumple los contratos:
 * 2 personas, 1 organización, 1 caso, 2 relaciones, 1 señalamiento, 2 fuentes,
 * fichas autocontenidas y un `searchIndex` coherente. Cada llamada devuelve
 * objetos nuevos para que los tests puedan mutarlos sin efectos cruzados.
 */
export function createTestArtifacts(): TestArtifacts {
  const editorial: Editorial = {
    reviewedBy: "test-fixture",
    reviewedAt: TEST_AS_OF,
    method: "synthetic",
    adultsOnlyConfirmed: true,
  };

  const meta: DatasetMeta = {
    schemaVersion: 1,
    slug: "test-fixture",
    title: "Dataset sintético de prueba",
    description: "Dataset mínimo sintético para pruebas de la capa de datos web.",
    synthetic: true,
    jurisdiction: "XX",
    asOf: TEST_AS_OF,
  };

  const sourceA: Source = {
    id: TEST_IDS.sourceA,
    type: "court",
    tier: "A",
    title: "Resolución judicial sintética",
    publisher: "Observatorio ACO (pruebas)",
    url: "https://example.invalid/src_demo_a",
    publishedAt: "2026-01-10",
    jurisdiction: "XX",
    editorial,
  };

  const sourceB: Source = {
    id: TEST_IDS.sourceB,
    type: "media",
    tier: "B",
    title: "Nota de prensa sintética",
    publisher: "Medio de prueba",
    url: "https://example.invalid/src_demo_b",
    publishedAt: "2026-01-11",
    editorial,
  };

  const sources: SourcesArtifact = {
    [TEST_IDS.sourceA]: sourceA,
    [TEST_IDS.sourceB]: sourceB,
  };

  const personAna: Person = {
    id: TEST_IDS.personAna,
    fullName: "Ana Pérez",
    aliases: ["La Constructora"],
    jurisdiction: "XX",
    publicRoles: [
      {
        title: "Directora de obra",
        organizationId: TEST_IDS.organization,
        organizationName: "Constructora Andina S.A.",
        startYear: 2020,
        endYear: 2024,
      },
    ],
    summary: "Persona sintética de prueba con un rol público ficticio.",
    sourceIds: [TEST_IDS.sourceA],
    editorial,
  };

  const personBruno: Person = {
    id: TEST_IDS.personBruno,
    fullName: "Bruno Salas",
    aliases: [],
    jurisdiction: "XX",
    publicRoles: [
      {
        title: "Gerente de contratos",
        organizationId: TEST_IDS.organization,
        organizationName: "Constructora Andina S.A.",
      },
    ],
    summary: "Persona sintética de prueba vinculada a la organización ficticia.",
    sourceIds: [TEST_IDS.sourceB],
    editorial,
  };

  const organization: Organization = {
    id: TEST_IDS.organization,
    name: "Constructora Andina S.A.",
    kind: "company",
    jurisdiction: "XX",
    summary: "Organización sintética de prueba usada en los fixtures de la capa web.",
    sourceIds: [TEST_IDS.sourceA],
    editorial,
  };

  const testCase: Case = {
    id: TEST_IDS.case,
    title: "Caso sintético de contratación",
    caseType: "administrative",
    jurisdiction: "XX",
    status: "investigation",
    statusDate: "2026-01-10",
    openedAt: "2025-11-02",
    actType: "public_procurement_fraud",
    severity: 3,
    summary: "Caso sintético de prueba sobre una contratación pública ficticia.",
    sourceIds: [TEST_IDS.sourceA],
    involvements: [
      {
        personId: TEST_IDS.personAna,
        role: "organizer",
        status: "investigation",
        statusDate: "2026-01-10",
        sourceIds: [TEST_IDS.sourceA],
        notes: "Participación sintética de prueba.",
      },
      {
        personId: TEST_IDS.personBruno,
        role: "collaborator",
        status: "investigation",
        statusDate: "2026-01-09",
        sourceIds: [TEST_IDS.sourceB],
      },
    ],
    editorial,
  };

  const relationshipAnaBruno: Relationship = {
    id: TEST_IDS.relationshipAnaBruno,
    fromId: TEST_IDS.personAna,
    toId: TEST_IDS.personBruno,
    type: "business_partner",
    status: "active",
    summary: "Vínculo comercial sintético de prueba.",
    sourceIds: [TEST_IDS.sourceA],
    editorial,
  };

  const relationshipBrunoOrg: Relationship = {
    id: TEST_IDS.relationshipBrunoOrg,
    fromId: TEST_IDS.personBruno,
    toId: TEST_IDS.organization,
    type: "director",
    status: "active",
    caseId: TEST_IDS.case,
    sourceIds: [TEST_IDS.sourceB],
    editorial,
  };

  const signalAna: Signal = {
    id: TEST_IDS.signalAna,
    targetId: TEST_IDS.personAna,
    title: "Señalamiento sintético de prueba",
    description: "Señalamiento no verificado y sintético usado solo en tests.",
    sourceIds: [TEST_IDS.sourceB],
    editorial,
  };

  const profileAna: PersonProfile = {
    personId: TEST_IDS.personAna,
    methodologyVersion: TEST_METHODOLOGY_VERSION,
    ownConduct: {
      score: 35,
      band: "low",
      dominantStatus: "investigation",
      contributions: [
        {
          caseId: TEST_IDS.case,
          role: "organizer",
          status: "investigation",
          statusDate: "2026-01-10",
          severity: 3,
          sourceTier: "A",
          ageYears: 0,
          factors: { status: 0.2, role: 0.2, severity: 0.2, source: 0.2, recency: 0.2 },
          weight: 0.35,
        },
      ],
      excludedCount: 0,
    },
    networkExposure: {
      score: 10,
      band: "low",
      contributions: [
        {
          relationshipId: TEST_IDS.relationshipAnaBruno,
          otherPersonId: TEST_IDS.personBruno,
          relationshipType: "business_partner",
          relationshipStatus: "active",
          sourceTier: "A",
          otherScore: 0,
          factors: {
            relationshipType: 0.25,
            otherConduct: 0,
            source: 0.1,
            relationshipStatus: 0.1,
          },
          weight: 0.1,
        },
      ],
    },
  };

  const profileBruno: PersonProfile = {
    personId: TEST_IDS.personBruno,
    methodologyVersion: TEST_METHODOLOGY_VERSION,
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
    methodologyVersion: TEST_METHODOLOGY_VERSION,
    referenceDate: TEST_AS_OF,
    profiles: {
      [TEST_IDS.personAna]: profileAna,
      [TEST_IDS.personBruno]: profileBruno,
    },
  };

  const manifest: ArtifactManifest = {
    schemaVersion: 1,
    dataset: meta,
    methodologyVersion: TEST_METHODOLOGY_VERSION,
    buildId: "0123456789abcdef".repeat(4),
    counts: {
      persons: 2,
      organizations: 1,
      cases: 1,
      relationships: 2,
      sources: 2,
      signals: 1,
      profiles: 2,
    },
  };

  const graph: GraphArtifact = {
    nodes: [
      {
        id: TEST_IDS.organization,
        kind: "organization",
        label: organization.name,
        x: -80,
        y: 40,
        degree: 1,
        jurisdiction: organization.jurisdiction,
      },
      {
        id: TEST_IDS.personAna,
        kind: "person",
        label: personAna.fullName,
        x: 10,
        y: -30,
        degree: 1,
        jurisdiction: personAna.jurisdiction,
      },
      {
        id: TEST_IDS.personBruno,
        kind: "person",
        label: personBruno.fullName,
        x: 120,
        y: 60,
        degree: 2,
        jurisdiction: personBruno.jurisdiction,
      },
    ],
    edges: [
      {
        id: relationshipAnaBruno.id,
        source: relationshipAnaBruno.fromId,
        target: relationshipAnaBruno.toId,
        type: relationshipAnaBruno.type,
        family: "business",
        status: relationshipAnaBruno.status,
        sourceTier: "A",
      },
      {
        id: relationshipBrunoOrg.id,
        source: relationshipBrunoOrg.fromId,
        target: relationshipBrunoOrg.toId,
        type: relationshipBrunoOrg.type,
        family: "business",
        status: relationshipBrunoOrg.status,
        sourceTier: "B",
        caseId: relationshipBrunoOrg.caseId,
      },
    ],
    layout: { algorithm: "forceatlas2", iterations: 300, seed: 42 },
  };

  const searchIndex: SearchEntry[] = [
    {
      id: TEST_IDS.personAna,
      kind: "person",
      title: "Ana Pérez",
      subtitle: "Persona · XX",
      searchText:
        "per_ana ana perez la constructora directora de obra constructora andina s.a. xx persona sintetica de prueba con un rol publico ficticio.",
    },
    {
      id: TEST_IDS.personBruno,
      kind: "person",
      title: "Bruno Salas",
      subtitle: "Persona · XX",
      searchText:
        "per_bruno bruno salas gerente de contratos constructora andina s.a. xx persona sintetica de prueba vinculada a la organizacion ficticia.",
    },
    {
      id: TEST_IDS.organization,
      kind: "organization",
      title: "Constructora Andina S.A.",
      subtitle: "Organización · XX",
      searchText:
        "org_constructora constructora andina s.a. xx organizacion sintetica de prueba usada en los fixtures de la capa web.",
    },
    {
      id: TEST_IDS.case,
      kind: "case",
      title: "Caso sintético de contratación",
      subtitle: `Caso ${TEST_IDS.case} · XX`,
      searchText:
        "aco-xx-2026-0001 caso sintetico de contratacion administrative public_procurement_fraud xx caso sintetico de prueba sobre una contratacion publica ficticia.",
    },
  ];

  const caseSummary: CaseSummary = {
    caseId: testCase.id,
    title: testCase.title,
    caseType: testCase.caseType,
    jurisdiction: testCase.jurisdiction,
    status: testCase.status,
    statusDate: testCase.statusDate,
    actType: testCase.actType,
    severity: testCase.severity,
    summary: testCase.summary,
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
      status: "investigation",
      statusDate: "2026-01-10",
      sourceIds: [TEST_IDS.sourceA],
      notes: "Participación sintética de prueba.",
    },
  };

  const brunoCase: PersonCaseInvolvement = {
    ...caseSummary,
    involvement: {
      role: "collaborator",
      status: "investigation",
      statusDate: "2026-01-09",
      sourceIds: [TEST_IDS.sourceB],
    },
  };

  const personDetailAna: PersonDetail = {
    person: personAna,
    profile: profileAna,
    cases: [anaCase],
    relationships: [{ relationship: relationshipAnaBruno, other: summaryBruno }],
    signals: [signalAna],
    sourceIds: unionSorted([
      ...personAna.sourceIds,
      ...anaCase.involvement.sourceIds,
      ...relationshipAnaBruno.sourceIds,
      ...signalAna.sourceIds,
    ]),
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
    sourceIds: unionSorted([
      ...personBruno.sourceIds,
      ...brunoCase.involvement.sourceIds,
      ...relationshipAnaBruno.sourceIds,
      ...relationshipBrunoOrg.sourceIds,
    ]),
  };

  const organizationDetail: OrganizationDetail = {
    organization,
    cases: [caseSummary],
    relationships: [{ relationship: relationshipBrunoOrg, other: summaryBruno }],
    signals: [],
    sourceIds: unionSorted([
      ...organization.sourceIds,
      ...relationshipBrunoOrg.sourceIds,
      ...testCase.sourceIds,
    ]),
  };

  const caseDetail: CaseDetail = {
    case: testCase,
    involvements: [
      {
        personId: personAna.id,
        personName: personAna.fullName,
        personJurisdiction: personAna.jurisdiction,
        role: "organizer",
        status: "investigation",
        statusDate: "2026-01-10",
        sourceIds: [TEST_IDS.sourceA],
        notes: "Participación sintética de prueba.",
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
        sourceIds: [TEST_IDS.sourceB],
        ownScore: profileBruno.ownConduct.score,
        ownBand: profileBruno.ownConduct.band,
      },
    ],
    sourceIds: unionSorted([
      ...testCase.sourceIds,
      ...testCase.involvements.flatMap((involvement) => involvement.sourceIds),
    ]),
  };

  return {
    manifest,
    graph,
    profiles,
    searchIndex,
    sources,
    personDetails: {
      [TEST_IDS.personAna]: personDetailAna,
      [TEST_IDS.personBruno]: personDetailBruno,
    },
    organizationDetails: {
      [TEST_IDS.organization]: organizationDetail,
    },
    caseDetails: {
      [TEST_IDS.case]: caseDetail,
    },
  };
}

/** Devuelve solo los cuatro artefactos que carga `loadBootstrap()`. */
export function createTestBootstrap(
  artifacts: TestArtifacts = createTestArtifacts(),
): BootstrapData {
  return {
    manifest: artifacts.manifest,
    graph: artifacts.graph,
    profiles: artifacts.profiles,
    searchIndex: artifacts.searchIndex,
  };
}

export function createTestPersonDetail(
  id: string = TEST_IDS.personAna,
  artifacts: TestArtifacts = createTestArtifacts(),
): PersonDetail {
  const detail = artifacts.personDetails[id];
  if (detail === undefined) {
    throw new Error(
      `No hay ficha de persona de prueba para "${id}". IDs disponibles: ${Object.keys(artifacts.personDetails).join(", ")}`,
    );
  }
  return detail;
}

export function createTestOrganizationDetail(
  id: string = TEST_IDS.organization,
  artifacts: TestArtifacts = createTestArtifacts(),
): OrganizationDetail {
  const detail = artifacts.organizationDetails[id];
  if (detail === undefined) {
    throw new Error(
      `No hay ficha de organización de prueba para "${id}". IDs disponibles: ${Object.keys(artifacts.organizationDetails).join(", ")}`,
    );
  }
  return detail;
}

export function createTestCaseDetail(
  id: string = TEST_IDS.case,
  artifacts: TestArtifacts = createTestArtifacts(),
): CaseDetail {
  const detail = artifacts.caseDetails[id];
  if (detail === undefined) {
    throw new Error(
      `No hay ficha de caso de prueba para "${id}". IDs disponibles: ${Object.keys(artifacts.caseDetails).join(", ")}`,
    );
  }
  return detail;
}
