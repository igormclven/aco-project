import path from "node:path";
import {
  type ActType,
  CASE_TYPES,
  type Case,
  type CaseInvolvement,
  type CaseStatus,
  type CaseType,
  type DatasetBundle,
  type DatasetMeta,
  type Editorial,
  type InvolvementRole,
  isSourceTierAllowed,
  ORGANIZATION_KINDS,
  type Organization,
  type OrganizationKind,
  type Person,
  type PublicRole,
  RELATIONSHIP_TYPES,
  type Relationship,
  type RelationshipStatus,
  type RelationshipType,
  type Signal,
  SOURCE_TYPE_MAX_TIER,
  type Source,
  type SourceTier,
  type SourceType,
} from "@aco/schema";
import type { PendingJsonFile } from "../io";
import { cleanDirectory, compareStrings, writeJsonFiles } from "../io";
import { createRng, type SeededRng } from "../prng";
import * as C from "./content";

export const DEFAULT_SYNTHETIC_COUNTS = {
  persons: 1000,
  organizations: 150,
  cases: 250,
  relationships: 5000,
  sources: 750,
  signals: 80,
} as const;

export interface SyntheticDatasetOptions {
  seed?: number;
  persons?: number;
  organizations?: number;
  cases?: number;
  relationships?: number;
  sources?: number;
  signals?: number;
}

export interface SyntheticCounts {
  persons: number;
  organizations: number;
  cases: number;
  relationships: number;
  sources: number;
  signals: number;
}

const DAY_MS = 86_400_000;

function dayNumber(isoDate: string): number {
  return Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS);
}

function isoFromDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

const AS_OF_DAY = dayNumber(C.DEMO_AS_OF);
const MIN_SOURCE_DAY = dayNumber("2018-01-01");
const MIN_RELATIONSHIP_DAY = dayNumber("2012-01-01");
const MIN_CASE_OPENED_DAY = dayNumber("2010-01-01");

function clampDay(day: number): number {
  return Math.min(AS_OF_DAY, Math.max(MIN_CASE_OPENED_DAY, day));
}

function randomDay(rng: SeededRng, minDay: number, maxDay: number): number {
  const upper = Math.min(maxDay, AS_OF_DAY);
  const lower = Math.min(minDay, upper);
  return rng.int(lower, upper);
}

function padNumber(value: number, baseWidth: number, count: number): string {
  const width = Math.max(baseWidth, String(Math.max(1, count)).length);
  return String(value).padStart(width, "0");
}

function syntheticEditorial(): Editorial {
  return {
    reviewedBy: "synthetic-generator",
    reviewedAt: C.DEMO_AS_OF,
    method: "synthetic",
    adultsOnlyConfirmed: true,
  };
}

function sortedUnique(values: Iterable<string>): string[] {
  return [...new Set(values)].sort(compareStrings);
}

function readCountOption(
  name: keyof SyntheticCounts,
  value: number | undefined,
  fallback: number,
  issues: string[],
): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 0) {
    issues.push(`La opción "${name}" debe ser un entero >= 0 (recibido ${String(value)})`);
    return fallback;
  }
  return value;
}

function weightedIndex(rng: SeededRng, weights: readonly number[]): number {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = rng.next() * total;
  for (let index = 0; index < weights.length; index += 1) {
    roll -= weights[index] ?? 0;
    if (roll < 0) return index;
  }
  return weights.length - 1;
}

function sourceTierFor(type: SourceType, cycleIndex: number, rng: SeededRng): SourceTier {
  const maxTier = SOURCE_TYPE_MAX_TIER[type];
  // El primer ciclo de tipos mantiene siempre el tier máximo para garantizar
  // cobertura de fuentes A, B y C en datasets pequeños.
  if (cycleIndex >= C.SOURCE_TYPE_ORDER.length) {
    const roll = rng.next();
    if (maxTier === "A") {
      if (roll < 0.07) return "B";
      if (roll < 0.1) return "C";
    } else if (maxTier === "B") {
      if (roll < 0.14) return "C";
    }
  }
  return maxTier;
}

function generateSources(count: number, rng: SeededRng): Source[] {
  const sources: Source[] = [];
  for (let index = 0; index < count; index += 1) {
    const type = C.SOURCE_TYPE_ORDER[index % C.SOURCE_TYPE_ORDER.length] as SourceType;
    const tier = sourceTierFor(type, index, rng);
    if (!isSourceTierAllowed(type, tier)) {
      throw new Error(`Tier generado no permitido para ${type}: ${tier}`);
    }
    const id = `src_${padNumber(index + 1, 6, count)}`;
    const content = C.SOURCE_CONTENT[type];
    const publisher = rng.pick(content.publishers);
    const title = `${rng.pick(content.titles)} — ${id}`;
    const publishedDay = randomDay(rng, MIN_SOURCE_DAY, AS_OF_DAY - 5);
    const publishedAt = isoFromDay(publishedDay);
    const hasRetrievedAt = rng.chance(0.35);
    const retrievedAt = hasRetrievedAt
      ? isoFromDay(Math.min(AS_OF_DAY, publishedDay + rng.int(0, 45)))
      : undefined;
    const hasJurisdiction = rng.chance(0.72);
    const jurisdiction = hasJurisdiction ? rng.pick(C.DEMO_JURISDICTIONS).code : undefined;
    const hasNotes = rng.chance(0.18);
    const notes = hasNotes
      ? "Fuente sintética de demostración; no referencia hechos reales."
      : undefined;

    sources.push({
      id,
      type,
      tier,
      title,
      publisher,
      url: `https://example.invalid/${type}/${id}`,
      publishedAt,
      ...(retrievedAt === undefined ? {} : { retrievedAt }),
      ...(jurisdiction === undefined ? {} : { jurisdiction }),
      ...(notes === undefined ? {} : { notes }),
      editorial: syntheticEditorial(),
    });
  }
  return sources;
}

function generateOrganizations(
  count: number,
  rng: SeededRng,
  sources: readonly Source[],
  tierAPool: readonly string[],
  tierBPool: readonly string[],
  tierCPool: readonly string[],
): Organization[] {
  const organizations: Organization[] = [];
  const usedNames = new Set<string>();
  const allSourceIds = sources.map((source) => source.id);
  let partyCursor = 0;

  const pickOrgSources = (index: number): string[] => {
    const chosen = new Set<string>();
    const preferred = index % 4 === 0 && tierBPool.length > 0 ? tierBPool : tierAPool;
    const fallback = preferred.length > 0 ? preferred : allSourceIds;
    if (fallback.length === 0) {
      throw new Error("Se requiere al menos una fuente para generar organizaciones");
    }
    chosen.add(rng.pick(fallback));
    if (rng.chance(0.35)) {
      const secondary = rng.chance(0.7) ? tierAPool : tierBPool;
      const pool = secondary.length > 0 ? secondary : fallback;
      chosen.add(rng.pick(pool));
    }
    if (tierCPool.length > 0 && rng.chance(0.12)) {
      chosen.add(rng.pick(tierCPool));
    }
    return sortedUnique(chosen);
  };

  for (let index = 0; index < count; index += 1) {
    const id = `org_${padNumber(index + 1, 3, count)}`;
    const kind: OrganizationKind =
      index < ORGANIZATION_KINDS.length
        ? (ORGANIZATION_KINDS[index] as OrganizationKind)
        : (C.ORG_KIND_CYCLE[index % C.ORG_KIND_CYCLE.length] as OrganizationKind);
    const jurisdictionInfo = rng.chance(0.55)
      ? (C.DEMO_JURISDICTIONS[0] as C.JurisdictionInfo)
      : rng.pick(C.DEMO_JURISDICTIONS.slice(1));

    let name = "";
    let attempts = 0;
    do {
      if (kind === "political_party" && partyCursor < C.PARTY_NAMES.length) {
        name = C.PARTY_NAMES[partyCursor] as string;
        partyCursor += 1;
      } else if (kind === "political_party") {
        name = `${rng.pick(C.PARTY_NAMES)} (${id})`;
      } else {
        const prefix = rng.pick(C.ORG_PREFIXES);
        const core = rng.pick(C.ORG_CORES);
        if (kind === "company") {
          name = `${prefix} ${core} ${rng.pick(C.ORG_LEGAL_SUFFIXES)}`;
        } else if (kind === "public_body") {
          name = `${prefix} ${core} de ${jurisdictionInfo.code}`;
        } else if (kind === "ngo") {
          name = `${prefix} ${core} Ciudadana`;
        } else {
          name = `${prefix} ${core} de ${jurisdictionInfo.code}`;
        }
      }
      attempts += 1;
      if (attempts > 200 && usedNames.has(name)) {
        name = `${name} ${id}`;
      }
    } while (usedNames.has(name));
    usedNames.add(name);

    const sector = rng.pick(C.ORG_SECTORS);
    const kindLabel = C.ORG_KIND_LABELS[kind];
    const summary = `Organización sintética ficticia (${kindLabel}) del ámbito de ${sector} con sede en ${jurisdictionInfo.name}. Se incluye en el dataset de demostración para ilustrar vínculos institucionales, societarios y de contratación; no representa a ninguna entidad real.`;
    const sourceIds = pickOrgSources(index);

    organizations.push({
      id,
      name,
      kind,
      jurisdiction: jurisdictionInfo.code,
      summary,
      sourceIds,
      editorial: syntheticEditorial(),
    });
  }
  return organizations;
}

function generatePersons(
  count: number,
  signalOnlyCount: number,
  rng: SeededRng,
  organizations: readonly Organization[],
  sources: readonly Source[],
  tierAPool: readonly string[],
  tierBPool: readonly string[],
  tierCPool: readonly string[],
): Person[] {
  const persons: Person[] = [];
  const usedNames = new Set<string>();
  const allSourceIds = sources.map((source) => source.id);
  const roleTitles = C.PUBLIC_ROLE_TITLES;

  for (let index = 0; index < count; index += 1) {
    const id = `per_${padNumber(index + 1, 6, count)}`;
    const jurisdictionInfo = rng.chance(0.55)
      ? (C.DEMO_JURISDICTIONS[0] as C.JurisdictionInfo)
      : rng.pick(C.DEMO_JURISDICTIONS.slice(1));

    let fullName = "";
    let attempts = 0;
    do {
      const firstName = rng.chance(0.5) ? rng.pick(C.FIRST_NAMES_F) : rng.pick(C.FIRST_NAMES_M);
      const surnameOne = rng.pick(C.SURNAMES);
      const surnameTwo = rng.pick(C.SURNAMES);
      fullName = `${firstName} ${surnameOne} ${surnameTwo}`;
      attempts += 1;
      if (attempts > 500) fullName = `${fullName} ${id.slice(-3)}`;
    } while (usedNames.has(fullName));
    usedNames.add(fullName);

    const aliases = rng.chance(0.12) ? [rng.pick(C.PERSON_ALIASES)] : [];
    const publicRoles: PublicRole[] = [];
    if (rng.chance(0.3)) {
      const roleCount = rng.chance(0.2) ? 2 : 1;
      for (let r = 0; r < roleCount; r += 1) {
        const title = rng.pick(roleTitles);
        const withOrg = organizations.length > 0 && rng.chance(0.78);
        const organization = withOrg ? rng.pick(organizations) : undefined;
        const startYear = rng.chance(0.72) ? rng.int(1998, 2022) : undefined;
        const hasEndYear = startYear !== undefined && rng.chance(0.3);
        const endYear = hasEndYear ? rng.int(startYear, 2026) : undefined;
        publicRoles.push({
          title,
          ...(organization === undefined ? {} : { organizationId: organization.id }),
          ...(organization === undefined ? {} : { organizationName: organization.name }),
          ...(startYear === undefined ? {} : { startYear }),
          ...(endYear === undefined ? {} : { endYear }),
        });
      }
    }

    const sourceIdsSet = new Set<string>();
    const chooseSource = (tierChanceB: number): string => {
      if (rng.chance(tierChanceB) && tierBPool.length > 0) return rng.pick(tierBPool);
      if (tierAPool.length > 0) return rng.pick(tierAPool);
      if (tierBPool.length > 0) return rng.pick(tierBPool);
      if (allSourceIds.length > 0) return rng.pick(allSourceIds);
      throw new Error("Se requiere al menos una fuente para generar personas");
    };
    sourceIdsSet.add(chooseSource(0.28));
    if (rng.chance(0.35)) sourceIdsSet.add(chooseSource(0.35));
    if (tierCPool.length > 0 && rng.chance(0.14)) sourceIdsSet.add(rng.pick(tierCPool));
    const sourceIds = sortedUnique(sourceIdsSet);

    const rolePhrase =
      publicRoles[0] === undefined
        ? " Sin cargo público registrado en este dataset sintético."
        : publicRoles[0].organizationName === undefined
          ? ` Ha ocupado el cargo ficticio de ${publicRoles[0].title}.`
          : ` Ha ocupado el cargo ficticio de ${publicRoles[0].title} en ${publicRoles[0].organizationName}.`;
    const isSignalOnly = index >= count - signalOnlyCount;
    const categoryPhrase = isSignalOnly
      ? " Aparece únicamente como objetivo de señalamientos no verificados."
      : "";
    const summary = `${fullName} es una persona ficticia del ${jurisdictionInfo.name} incluida en el dataset sintético de demostración.${rolePhrase}${categoryPhrase} ${C.PERSON_SUMMARY_CLOSING}`;

    persons.push({
      id,
      fullName,
      aliases,
      jurisdiction: jurisdictionInfo.code,
      publicRoles,
      summary,
      sourceIds,
      editorial: syntheticEditorial(),
    });
  }

  return persons;
}

function computeCategoryCounts(
  personsCount: number,
  casesCount: number,
  signalsCount: number,
): { signalOnlyCount: number; contextCount: number; casePoolCount: number } {
  if (personsCount === 0) {
    return { signalOnlyCount: 0, contextCount: 0, casePoolCount: 0 };
  }
  let signalOnlyCount =
    signalsCount > 0 ? Math.min(personsCount, Math.max(1, Math.floor(personsCount * 0.06))) : 0;
  let remaining = personsCount - signalOnlyCount;
  if (casesCount > 0 && remaining < 1) {
    signalOnlyCount = Math.max(0, personsCount - 1);
    remaining = personsCount - signalOnlyCount;
  }
  let contextCount =
    remaining > 1
      ? Math.min(
          remaining - (casesCount > 0 ? 1 : 0),
          Math.max(remaining >= 10 ? 1 : 0, Math.floor(personsCount * 0.15)),
        )
      : 0;
  if (contextCount < 0) contextCount = 0;
  if (casesCount > 0 && personsCount - signalOnlyCount - contextCount < 1) {
    contextCount = Math.max(0, personsCount - signalOnlyCount - 1);
  }
  return {
    signalOnlyCount,
    contextCount,
    casePoolCount: personsCount - signalOnlyCount - contextCount,
  };
}

function pickStatusFromWeights(rng: SeededRng): CaseStatus {
  const statuses: CaseStatus[] = [
    "final_conviction",
    "final_conviction",
    "final_conviction",
    "final_sanction",
    "final_sanction",
    "trial",
    "trial",
    "charges",
    "charges",
    "investigation",
    "investigation",
    "final_acquittal",
    "final_acquittal",
    "dismissed",
    "revoked",
  ];
  return rng.pick(statuses);
}

function statusDateRange(status: CaseStatus): { min: number; max: number } {
  switch (status) {
    case "investigation":
      return { min: dayNumber("2025-01-01"), max: AS_OF_DAY };
    case "charges":
      return { min: dayNumber("2024-06-01"), max: AS_OF_DAY };
    case "trial":
      return { min: dayNumber("2024-01-01"), max: AS_OF_DAY };
    case "revoked":
      return { min: dayNumber("2020-01-01"), max: dayNumber("2026-06-30") };
    default:
      return { min: dayNumber("2019-01-01"), max: dayNumber("2026-06-30") };
  }
}

function pickCaseStatus(index: number, rng: SeededRng): CaseStatus {
  if (index < C.CASE_STATUS_ORDER.length) {
    return C.CASE_STATUS_ORDER[index] as CaseStatus;
  }
  return pickStatusFromWeights(rng);
}

function pickActType(index: number, rng: SeededRng): ActType {
  if (index < C.ACT_TYPES_FOR_FIRST_CASES.length) {
    return C.ACT_TYPES_FOR_FIRST_CASES[index] as ActType;
  }
  if (index < 5 + C.ACT_TYPE_ORDER.length) {
    return C.ACT_TYPE_ORDER[(index - 5) % C.ACT_TYPE_ORDER.length] as ActType;
  }
  const weighted: ActType[] = [
    "bribery",
    "bribery",
    "embezzlement",
    "embezzlement",
    "public_procurement_fraud",
    "public_procurement_fraud",
    "influence_peddling",
    "money_laundering",
    "nepotism",
    "conflict_of_interest",
    "conflict_of_interest",
    "asset_concealment",
    "abuse_of_function",
    "other",
  ];
  return rng.pick(weighted);
}

function pickCaseType(index: number, actType: ActType, rng: SeededRng): CaseType {
  if (index < C.CASE_TYPES_FOR_FIRST_CASES.length) {
    const candidate = C.CASE_TYPES_FOR_FIRST_CASES[index] as CaseType;
    const allowed = C.CASE_TYPE_ALLOWED_BY_ACT[actType];
    if (allowed.includes(candidate)) return candidate;
    return allowed[0] as CaseType;
  }
  const allowed = C.CASE_TYPE_ALLOWED_BY_ACT[actType];
  if (allowed.length === 0) return CASE_TYPES[0];
  return rng.pick(allowed);
}

function pickSeverity(index: number, rng: SeededRng): number {
  if (index < 5) return index + 1;
  const severities = [1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 1, 2, 3, 4];
  return rng.pick(severities);
}

const ROLE_CYCLE: readonly InvolvementRole[] = [
  "organizer",
  "perpetrator",
  "collaborator",
  "beneficiary",
];

const ROLE_LABELS: Readonly<Record<InvolvementRole, string>> = {
  organizer: "organizador/a",
  perpetrator: "autor/a material",
  collaborator: "colaborador/a",
  beneficiary: "beneficiario/a",
};

interface CaseGenerationResult {
  cases: Case[];
  caseInvolvedPersonIds: string[];
  caseIdsByPerson: Map<string, string[]>;
}

interface SourceSelection {
  trusted: readonly string[];
  tierA: readonly string[];
  tierB: readonly string[];
  tierC: readonly string[];
  all: readonly string[];
}

function chooseTrustedSources(
  rng: SeededRng,
  selection: SourceSelection,
  preferredCount: number,
  forceBFirst: boolean,
  allowExtraC: boolean,
): string[] {
  const chosen = new Set<string>();
  if (selection.trusted.length === 0) {
    if (selection.all.length === 0) {
      throw new Error("Se requiere al menos una fuente para generar registros");
    }
    chosen.add(rng.pick(selection.all));
    return [...chosen].sort(compareStrings);
  }

  const targetCount = Math.max(1, preferredCount);
  for (let slot = 0; slot < targetCount; slot += 1) {
    const chooseB =
      (forceBFirst && slot === 0) ||
      (selection.tierB.length > 0 && selection.tierA.length > 0 && rng.chance(0.25));
    let pool: readonly string[];
    if (chooseB && selection.tierB.length > 0) {
      pool = selection.tierB;
    } else if (selection.tierA.length > 0) {
      pool = selection.tierA;
    } else {
      pool = selection.trusted;
    }
    chosen.add(rng.pick(pool));
  }
  if (allowExtraC && selection.tierC.length > 0 && rng.chance(0.1)) {
    chosen.add(rng.pick(selection.tierC));
  }
  return [...chosen].sort(compareStrings);
}

function generateCases(
  caseCount: number,
  rng: SeededRng,
  persons: readonly Person[],
  casePoolCount: number,
  sourceSelection: SourceSelection,
): CaseGenerationResult {
  const cases: Case[] = [];
  const caseIdsByPerson = new Map<string, string[]>();

  if (caseCount === 0) {
    return { cases, caseInvolvedPersonIds: [], caseIdsByPerson };
  }
  if (casePoolCount < 1) {
    throw new Error("Se requiere al menos una persona en el pool de casos para generar casos");
  }

  const casePersons: number[][] = [];
  const capacities: number[] = [];
  const caseSets: Array<Set<number>> = [];

  // Primeros 6 casos con tamaños 1..6 cuando existan suficientes casos/personas.
  const sizeWeights = [35, 35, 18, 8, 3, 1];
  for (let index = 0; index < caseCount; index += 1) {
    let size: number;
    if (index < 6 && caseCount >= 6) {
      size = (index % 6) + 1;
    } else {
      size = weightedIndex(rng, sizeWeights) + 1;
    }
    size = Math.max(1, Math.min(size, casePoolCount));
    capacities.push(size);
    casePersons.push([]);
    caseSets.push(new Set<number>());
  }

  // Personas 0..m-1 participan en un caso condenado (0) y uno absuelto (1)
  // para garantizar trayectorias mixtas (condena + absolución).
  const mixedCount = Math.min(3, casePoolCount);
  if (caseCount >= 2) {
    capacities[0] = Math.max(capacities[0] ?? 1, mixedCount);
    capacities[1] = Math.max(capacities[1] ?? 1, mixedCount);
    for (let personIndex = 0; personIndex < mixedCount; personIndex += 1) {
      casePersons[0]?.push(personIndex);
      caseSets[0]?.add(personIndex);
      casePersons[1]?.push(personIndex);
      caseSets[1]?.add(personIndex);
    }
  }

  const repeaterCount = Math.max(
    mixedCount,
    Math.min(casePoolCount, Math.floor(casePoolCount * 0.09)),
  );
  let nextFresh = mixedCount;

  const pickFreshOrRepeater = (caseIndex: number): number => {
    const used = caseSets[caseIndex] as Set<number>;
    const wantsRepeater = repeaterCount > 0 && rng.chance(0.14);
    if (wantsRepeater) {
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const candidate = rng.int(0, repeaterCount - 1);
        if (!used.has(candidate)) return candidate;
      }
    }
    if (nextFresh < casePoolCount) {
      const candidate = nextFresh;
      nextFresh += 1;
      if (!used.has(candidate)) return candidate;
    }
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const candidate = rng.int(0, casePoolCount - 1);
      if (!used.has(candidate)) return candidate;
    }
    // Búsqueda exhaustiva determinista.
    for (let candidate = 0; candidate < casePoolCount; candidate += 1) {
      if (!used.has(candidate)) return candidate;
    }
    return 0;
  };

  for (let caseIndex = 0; caseIndex < caseCount; caseIndex += 1) {
    const used = caseSets[caseIndex] as Set<number>;
    const people = casePersons[caseIndex] as number[];
    const capacity = capacities[caseIndex] as number;
    let guard = 0;
    while (people.length < capacity && guard < capacity * 20 + 100) {
      guard += 1;
      if (used.size >= casePoolCount) break;
      const candidate = pickFreshOrRepeater(caseIndex);
      if (!used.has(candidate)) {
        used.add(candidate);
        people.push(candidate);
      }
    }
  }

  let globalSlot = 0;
  for (let caseIndex = 0; caseIndex < caseCount; caseIndex += 1) {
    const caseId = `ACO-XX-2026-${padNumber(caseIndex + 1, 4, caseCount)}`;
    const status = pickCaseStatus(caseIndex, rng);
    const actType = pickActType(caseIndex, rng);
    const caseType = pickCaseType(caseIndex, actType, rng);
    const severity = pickSeverity(caseIndex, rng);
    const jurisdictionInfo = rng.chance(0.55)
      ? (C.DEMO_JURISDICTIONS[0] as C.JurisdictionInfo)
      : rng.pick(C.DEMO_JURISDICTIONS.slice(1));
    const range = statusDateRange(status);
    const statusDay = randomDay(rng, range.min, range.max);
    const statusDate = isoFromDay(statusDay);
    const openedDay = clampDay(statusDay - rng.int(90, 1400));
    const openedAt = isoFromDay(openedDay);
    const actContent = C.ACT_CONTENT[actType];
    const region = rng.pick(C.DEMO_REGIONS);
    const title = `${rng.pick(actContent.titles)} en ${region}`;
    const statusLabel = C.CASE_STATUS_LABELS[status];
    const summary = `Caso sintético de ${C.CASE_TYPE_LABELS[caseType]} sobre ${actContent.label.toLowerCase()}: ${actContent.description} en ${region}. El expediente registra gravedad ${severity} de 5 y se encuentra en estado de ${statusLabel}; las personas y entidades implicadas son ficticias y no corresponden a hechos reales.`;

    const sourceIds = chooseTrustedSources(
      rng,
      sourceSelection,
      rng.int(1, 3),
      caseIndex % 4 === 0,
      true,
    );

    const involvements: CaseInvolvement[] = [];
    const people = casePersons[caseIndex] as number[];
    people.forEach((personIndex, position) => {
      const person = persons[personIndex] as Person;
      const role = ROLE_CYCLE[globalSlot % ROLE_CYCLE.length] as InvolvementRole;
      globalSlot += 1;

      let involvementStatus = status;
      let involvementStatusDay = statusDay;
      if (caseIndex >= 2 && people.length > 1 && position > 0 && rng.chance(0.1)) {
        const alternatives: CaseStatus[] = ["final_acquittal", "dismissed", "trial", "charges"];
        involvementStatus = rng.pick(alternatives);
        involvementStatusDay = rng.int(openedDay, statusDay);
      }
      const involvementSourceIds = chooseTrustedSources(
        rng,
        sourceSelection,
        rng.int(1, 2),
        (caseIndex + position) % 5 === 0,
        true,
      );
      const hasNotes = rng.chance(0.35);
      const notes = hasNotes
        ? `Participación ficticia en calidad de ${ROLE_LABELS[role]} dentro del caso sintético.`
        : undefined;

      involvements.push({
        personId: person.id,
        role,
        status: involvementStatus,
        statusDate: isoFromDay(involvementStatusDay),
        sourceIds: involvementSourceIds,
        ...(notes === undefined ? {} : { notes }),
      });

      const entries = caseIdsByPerson.get(person.id);
      if (entries === undefined) {
        caseIdsByPerson.set(person.id, [caseId]);
      } else {
        entries.push(caseId);
      }
    });

    cases.push({
      id: caseId,
      title,
      caseType,
      jurisdiction: jurisdictionInfo.code,
      status,
      statusDate,
      openedAt,
      actType,
      severity,
      summary,
      sourceIds,
      involvements,
      editorial: syntheticEditorial(),
    });
  }

  const caseInvolvedPersonIds = [...caseIdsByPerson.keys()];
  return { cases, caseInvolvedPersonIds, caseIdsByPerson };
}

const RELATIONSHIP_WEIGHTS: Readonly<Record<RelationshipType, number>> = {
  spouse: 0.036,
  parent: 0.044,
  child: 0.024,
  sibling: 0.036,
  relative: 0.036,
  business_partner: 0.052,
  shareholder: 0.024,
  director: 0.03,
  employee: 0.2,
  contractor: 0.03,
  political_party: 0.04,
  campaign: 0.024,
  appointee: 0.016,
  co_defendant: 0.024,
  other: 0.04,
};

interface PendingRelationship {
  fromId: string;
  toId: string;
  type: RelationshipType;
}

function generateRelationships(
  count: number,
  rng: SeededRng,
  persons: readonly Person[],
  organizations: readonly Organization[],
  sourceSelection: SourceSelection,
  cases: readonly Case[],
  caseInvolvedPersonIds: readonly string[],
  caseIdsByPerson: ReadonlyMap<string, string[]>,
  isolatedPersonIds: ReadonlySet<string>,
  contextPersonIds: readonly string[],
): Relationship[] {
  if (count === 0) return [];
  if (persons.length + organizations.length < 2) {
    throw new Error("Se requieren al menos dos entidades para generar relaciones");
  }

  const selectablePersons = persons.filter((person) => !isolatedPersonIds.has(person.id));
  const communityCount = Math.max(1, Math.min(25, Math.floor(selectablePersons.length / 8) || 1));
  const personsByCommunity: Person[][] = Array.from({ length: communityCount }, () => []);
  const personCommunity = new Map<string, number>();
  selectablePersons.forEach((person, index) => {
    const community = index % communityCount;
    personsByCommunity[community]?.push(person);
    personCommunity.set(person.id, community);
  });
  const orgsByCommunity: Organization[][] = Array.from({ length: communityCount }, () => []);
  organizations.forEach((organization, index) => {
    orgsByCommunity[index % communityCount]?.push(organization);
  });
  const orgsByKind = new Map<OrganizationKind, Organization[]>();
  for (const organization of organizations) {
    const list = orgsByKind.get(organization.kind);
    if (list === undefined) {
      orgsByKind.set(organization.kind, [organization]);
    } else {
      list.push(organization);
    }
  }

  const personById = new Map(persons.map((person) => [person.id, person] as const));
  const orgById = new Map(organizations.map((org) => [org.id, org] as const));
  const labelOf = (entityId: string): string =>
    personById.get(entityId)?.fullName ?? orgById.get(entityId)?.name ?? entityId;

  const hubIds = selectablePersons.slice(0, Math.min(12, selectablePersons.length));
  const hubPersonIds = new Set(hubIds.map((person) => person.id));

  const pending: PendingRelationship[] = [];
  const usedKeys = new Set<string>();

  const tryAdd = (fromId: string, toId: string, type: RelationshipType): boolean => {
    if (pending.length >= count) return false;
    if (fromId === toId) return false;
    const minId = fromId < toId ? fromId : toId;
    const maxId = fromId < toId ? toId : fromId;
    const key = `${minId}|${maxId}|${type}`;
    if (usedKeys.has(key)) return false;
    usedKeys.add(key);
    pending.push({ fromId, toId, type });
    return true;
  };

  const pickSelectablePerson = (): Person => rng.pick(selectablePersons);

  const pickCommunityPerson = (): { person: Person; community: number } => {
    if (communityCount > 1 && rng.chance(0.72)) {
      const community = rng.int(0, communityCount - 1);
      const group = personsByCommunity[community];
      if (group !== undefined && group.length > 0) {
        return { person: rng.pick(group), community };
      }
    }
    const index = rng.int(0, selectablePersons.length - 1);
    const person = selectablePersons[index] as Person;
    return { person, community: personCommunity.get(person.id) ?? 0 };
  };

  const pickOtherPerson = (excludeId: string, preferredCommunity?: number): Person | null => {
    if (selectablePersons.length < 2) return null;
    if (preferredCommunity !== undefined) {
      const group = personsByCommunity[preferredCommunity];
      if (group !== undefined) {
        const candidates = group.filter((person) => person.id !== excludeId);
        if (candidates.length > 0) return rng.pick(candidates);
      }
    }
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const candidate = pickSelectablePerson();
      if (candidate.id !== excludeId) return candidate;
    }
    return selectablePersons.find((person) => person.id !== excludeId) ?? null;
  };

  const pickOrgForCommunity = (community: number): Organization | null => {
    if (organizations.length === 0) return null;
    const group = orgsByCommunity[community % orgsByCommunity.length];
    if (group !== undefined && group.length > 0) return rng.pick(group);
    return rng.pick(organizations);
  };

  const pickOrgOfPreferredKind = (kind: OrganizationKind): Organization | null => {
    const list = orgsByKind.get(kind);
    if (list !== undefined && list.length > 0) return rng.pick(list);
    if (organizations.length === 0) return null;
    return rng.pick(organizations);
  };

  const pickTwoPersons = (): [Person, Person] | null => {
    if (selectablePersons.length < 2) return null;
    if (hubPersonIds.size > 0 && rng.chance(0.12)) {
      const hub = rng.pick(hubIds) as Person;
      const other = pickOtherPerson(hub.id);
      return other === null ? null : [hub, other];
    }
    const { person, community } = pickCommunityPerson();
    const other = pickOtherPerson(person.id, community);
    return other === null ? null : [person, other];
  };

  const pickTwoOrgs = (): [Organization, Organization] | null => {
    if (organizations.length < 2) return null;
    const first = rng.pick(organizations);
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const second = rng.pick(organizations);
      if (second.id !== first.id) return [first, second];
    }
    const second = organizations.find((org) => org.id !== first.id);
    return second === undefined ? null : [first, second];
  };

  const createEdgeForType = (type: RelationshipType): boolean => {
    if (pending.length >= count) return false;
    switch (type) {
      case "spouse":
      case "parent":
      case "child":
      case "sibling":
      case "relative":
      case "co_defendant":
      case "campaign": {
        const pair = pickTwoPersons();
        if (pair === null) return false;
        return tryAdd(pair[0].id, pair[1].id, type);
      }
      case "director":
      case "employee":
      case "appointee":
      case "political_party": {
        if (selectablePersons.length === 0 || organizations.length === 0) return false;
        const { person, community } = pickCommunityPerson();
        const org =
          type === "political_party"
            ? pickOrgOfPreferredKind("political_party")
            : pickOrgForCommunity(community);
        if (org === null) return false;
        return tryAdd(person.id, org.id, type);
      }
      case "shareholder":
      case "contractor": {
        if (organizations.length >= 2 && rng.chance(0.16)) {
          const pair = pickTwoOrgs();
          if (pair !== null) return tryAdd(pair[0].id, pair[1].id, type);
        }
        if (selectablePersons.length === 0 || organizations.length === 0) return false;
        const { person, community } = pickCommunityPerson();
        const org = pickOrgForCommunity(community);
        if (org === null) return false;
        return tryAdd(person.id, org.id, type);
      }
      case "business_partner": {
        if (organizations.length >= 2 && rng.chance(0.14)) {
          const pair = pickTwoOrgs();
          if (pair !== null) return tryAdd(pair[0].id, pair[1].id, type);
        }
        const pair = pickTwoPersons();
        if (pair === null) return false;
        return tryAdd(pair[0].id, pair[1].id, type);
      }
      case "other": {
        const roll = rng.next();
        if (roll < 0.55) {
          const pair = pickTwoPersons();
          if (pair === null) return false;
          return tryAdd(pair[0].id, pair[1].id, type);
        }
        if (roll < 0.85) {
          if (selectablePersons.length === 0 || organizations.length === 0) return false;
          const { person, community } = pickCommunityPerson();
          const org = pickOrgForCommunity(community);
          if (org === null) return false;
          return tryAdd(person.id, org.id, type);
        }
        const orgPair = pickTwoOrgs();
        if (orgPair === null) return false;
        return tryAdd(orgPair[0].id, orgPair[1].id, type);
      }
    }
  };

  // 1. Vínculos de contexto: personas sin caso conectadas a personas con casos.
  // (también se garantiza vínculo a personas signal-only no aisladas)
  const linkedContextCount = Math.min(
    contextPersonIds.length,
    Math.max(0, Math.floor(count * 0.1)),
  );
  const contextLinkTypes: readonly RelationshipType[] = [
    "relative",
    "business_partner",
    "co_defendant",
    "other",
    "sibling",
  ];
  if (caseInvolvedPersonIds.length > 0 && linkedContextCount > 0) {
    const selectableCaseInvolved = caseInvolvedPersonIds.filter((id) =>
      selectablePersons.some((person) => person.id === id),
    );
    for (let index = 0; index < linkedContextCount && pending.length < count; index += 1) {
      const contextId = contextPersonIds[index] as string;
      const targetId =
        selectableCaseInvolved.length > 0
          ? (selectableCaseInvolved[index % selectableCaseInvolved.length] as string)
          : undefined;
      if (targetId === undefined) break;
      let added = false;
      for (let offset = 0; offset < contextLinkTypes.length && !added; offset += 1) {
        const type = contextLinkTypes[
          (index + offset) % contextLinkTypes.length
        ] as RelationshipType;
        if (tryAdd(contextId, targetId, type)) added = true;
      }
    }
  }

  // 2. Cuotas estructuradas por tipo (garantizan cobertura de tipos y familias).
  const types = [...RELATIONSHIP_TYPES];
  const targets = new Map<RelationshipType, number>();
  if (count < types.length) {
    for (const type of types) targets.set(type, 0);
    for (let index = 0; index < count; index += 1) {
      const type = types[index % types.length] as RelationshipType;
      targets.set(type, (targets.get(type) ?? 0) + 1);
    }
  } else {
    let total = 0;
    for (const type of types) {
      const target = Math.max(1, Math.floor(count * (RELATIONSHIP_WEIGHTS[type] ?? 0)));
      targets.set(type, target);
      total += target;
    }
    while (total > count) {
      let bestType: RelationshipType | null = null;
      let bestValue = 1;
      for (const type of types) {
        const value = targets.get(type) ?? 0;
        if (value > bestValue) {
          bestValue = value;
          bestType = type;
        }
      }
      if (bestType === null) break;
      targets.set(bestType, bestValue - 1);
      total -= 1;
    }
  }

  for (const type of types) {
    let remaining = Math.max(0, targets.get(type) ?? 0);
    let attempts = 0;
    while (remaining > 0 && attempts < 600 && pending.length < count) {
      attempts += 1;
      if (createEdgeForType(type)) remaining -= 1;
    }
  }

  // 3. Relleno ponderado hasta alcanzar exactamente `count` aristas únicas.
  const totalWeight = types.reduce((sum, type) => sum + (RELATIONSHIP_WEIGHTS[type] ?? 0), 0);
  const pickWeightedType = (): RelationshipType => {
    let roll = rng.next() * totalWeight;
    for (const type of types) {
      roll -= RELATIONSHIP_WEIGHTS[type] ?? 0;
      if (roll < 0) return type;
    }
    return types[types.length - 1] as RelationshipType;
  };

  let fillAttempts = 0;
  const maxFillAttempts = Math.max(20_000, count * 400);
  while (pending.length < count && fillAttempts < maxFillAttempts) {
    fillAttempts += 1;
    createEdgeForType(pickWeightedType());
  }
  if (pending.length < count) {
    throw new Error(
      `No se pudieron generar ${count} relaciones únicas con ${persons.length} personas y ${organizations.length} organizaciones (generadas ${pending.length})`,
    );
  }

  // Construcción de registros con fechas, estados, fuentes y caseId coherentes.
  const casesById = new Map(cases.map((caseRecord) => [caseRecord.id, caseRecord] as const));
  const statusCycle: readonly RelationshipStatus[] = ["active", "ended", "disputed"];
  const relationships: Relationship[] = [];
  const minDateDay = MIN_RELATIONSHIP_DAY;
  const maxDateDay = dayNumber("2025-12-31");

  pending.forEach((edge, index) => {
    const id = `rel_${padNumber(index + 1, 6, count)}`;
    const status: RelationshipStatus =
      index < statusCycle.length
        ? (statusCycle[index] as RelationshipStatus)
        : rng.chance(0.62)
          ? "active"
          : rng.chance(0.58)
            ? "ended"
            : "disputed";

    let startDay: number | undefined;
    let endDay: number | undefined;
    if (status === "ended") {
      startDay = randomDay(rng, minDateDay, maxDateDay);
      endDay = Math.min(AS_OF_DAY, startDay + rng.int(30, 1600));
      if (endDay < startDay) endDay = startDay;
    } else if (status === "active") {
      if (rng.chance(0.62)) startDay = randomDay(rng, minDateDay, maxDateDay);
    } else {
      if (rng.chance(0.5)) startDay = randomDay(rng, minDateDay, maxDateDay);
      if (rng.chance(0.3)) {
        if (startDay === undefined) startDay = randomDay(rng, minDateDay, maxDateDay - 30);
        endDay = Math.min(AS_OF_DAY, startDay + rng.int(30, 900));
        if (endDay < startDay) endDay = startDay;
      }
    }
    const startDate = startDay === undefined ? undefined : isoFromDay(startDay);
    const endDate = endDay === undefined ? undefined : isoFromDay(endDay);

    let caseId: string | undefined;
    if (cases.length > 0 && rng.chance(0.18)) {
      const candidates: string[] = [];
      const fromCases = caseIdsByPerson.get(edge.fromId);
      if (fromCases !== undefined) candidates.push(...fromCases);
      const toCases = caseIdsByPerson.get(edge.toId);
      if (toCases !== undefined) candidates.push(...toCases);
      if (candidates.length > 0 && rng.chance(0.85)) {
        caseId = rng.pick(candidates);
      } else {
        caseId = rng.pick(cases).id;
      }
      if (caseId !== undefined && !casesById.has(caseId)) caseId = undefined;
    }

    const sourceIds = chooseTrustedSources(
      rng,
      sourceSelection,
      rng.int(1, 2),
      index % 6 === 0,
      true,
    );

    let summary: string | undefined;
    if (rng.chance(0.5)) {
      const raw = `Vínculo sintético (${C.RELATIONSHIP_LABELS[edge.type]}): ${labelOf(edge.fromId)} — ${labelOf(edge.toId)}. Documentado solo para la demostración.`;
      summary = raw.length > 400 ? `${raw.slice(0, 397)}...` : raw;
    }

    relationships.push({
      id,
      fromId: edge.fromId,
      toId: edge.toId,
      type: edge.type,
      status,
      ...(startDate === undefined ? {} : { startDate }),
      ...(endDate === undefined ? {} : { endDate }),
      ...(caseId === undefined ? {} : { caseId }),
      ...(summary === undefined ? {} : { summary }),
      sourceIds,
      editorial: syntheticEditorial(),
    });
  });

  return relationships;
}

function generateSignals(
  count: number,
  rng: SeededRng,
  persons: readonly Person[],
  organizations: readonly Organization[],
  sources: readonly Source[],
  signalOnlyStart: number,
): Signal[] {
  if (count === 0) return [];
  if (persons.length === 0 && organizations.length === 0) {
    throw new Error("Se requiere al menos una persona u organización para generar señalamientos");
  }

  const cSourceIds = sources
    .filter((source) => source.type === "social_media" || source.type === "other")
    .map((source) => source.id);
  const fallbackSources = sources.map((source) => source.id);
  const sourcePool = cSourceIds.length > 0 ? cSourceIds : fallbackSources;
  if (sourcePool.length === 0) {
    throw new Error("Se requiere al menos una fuente para generar señalamientos");
  }

  const signalOnlyPersons = persons.slice(signalOnlyStart);
  const otherPersons = persons.slice(0, signalOnlyStart);
  const targets: Array<{ id: string; label: string }> = [];

  for (let index = 0; index < count; index += 1) {
    if (index < signalOnlyPersons.length) {
      const person = signalOnlyPersons[index] as Person;
      targets.push({ id: person.id, label: person.fullName });
      continue;
    }
    const extraIndex = index - signalOnlyPersons.length;
    if (extraIndex % 3 === 2 && organizations.length > 0) {
      const organization = rng.pick(organizations);
      targets.push({ id: organization.id, label: organization.name });
    } else if (otherPersons.length > 0) {
      const person = rng.pick(otherPersons);
      targets.push({ id: person.id, label: person.fullName });
    } else if (organizations.length > 0) {
      const organization = rng.pick(organizations);
      targets.push({ id: organization.id, label: organization.name });
    } else {
      const person = rng.pick(persons);
      targets.push({ id: person.id, label: person.fullName });
    }
  }

  const signals: Signal[] = [];
  targets.forEach((target, index) => {
    const id = `sig_${padNumber(index + 1, 3, count)}`;
    const prefix = rng.pick(C.SIGNAL_TITLES);
    let title = `${prefix} ${target.label}`;
    if (title.length > 200) title = `${title.slice(0, 197)}...`;
    const description = `${C.SIGNAL_DESCRIPTION} Objetivo del señalamiento: ${target.label}.`;
    const chosen = new Set<string>([rng.pick(sourcePool)]);
    if (sourcePool.length > 1 && rng.chance(0.4)) chosen.add(rng.pick(sourcePool));
    signals.push({
      id,
      targetId: target.id,
      title,
      description,
      sourceIds: sortedUnique(chosen),
      editorial: syntheticEditorial(),
    });
  });

  return signals;
}

function validateOptions(options: SyntheticDatasetOptions): {
  seed: number;
  counts: SyntheticCounts;
} {
  const problems: string[] = [];
  const seed = options.seed ?? C.DEMO_SEED;
  if (!Number.isFinite(seed)) problems.push(`La semilla debe ser un número finito`);
  const counts: SyntheticCounts = {
    persons: readCountOption(
      "persons",
      options.persons,
      DEFAULT_SYNTHETIC_COUNTS.persons,
      problems,
    ),
    organizations: readCountOption(
      "organizations",
      options.organizations,
      DEFAULT_SYNTHETIC_COUNTS.organizations,
      problems,
    ),
    cases: readCountOption("cases", options.cases, DEFAULT_SYNTHETIC_COUNTS.cases, problems),
    relationships: readCountOption(
      "relationships",
      options.relationships,
      DEFAULT_SYNTHETIC_COUNTS.relationships,
      problems,
    ),
    sources: readCountOption(
      "sources",
      options.sources,
      DEFAULT_SYNTHETIC_COUNTS.sources,
      problems,
    ),
    signals: readCountOption(
      "signals",
      options.signals,
      DEFAULT_SYNTHETIC_COUNTS.signals,
      problems,
    ),
  };
  if (
    counts.sources === 0 &&
    counts.persons + counts.organizations + counts.cases + counts.relationships + counts.signals > 0
  ) {
    problems.push("Se requiere al menos una fuente (sources >= 1) para generar registros");
  }
  if (problems.length > 0) {
    throw new Error(`Opciones inválidas del generador sintético: ${problems.join("; ")}`);
  }
  return { seed, counts };
}

/**
 * Genera un dataset sintético determinista en memoria. No usa reloj ni
 * `Math.random`; la misma semilla y conteos producen exactamente los mismos
 * registros.
 */
export function generateSyntheticDataset(options: SyntheticDatasetOptions = {}): DatasetBundle {
  const { seed, counts } = validateOptions(options);
  const rng = createRng(seed);

  const meta: DatasetMeta = {
    schemaVersion: 1,
    slug: C.DEMO_SLUG,
    title: C.DEMO_TITLE,
    description: C.DEMO_DESCRIPTION,
    synthetic: true,
    jurisdiction: "XX",
    asOf: C.DEMO_AS_OF,
  };

  const sources = generateSources(counts.sources, rng);
  const tierAPool = sources.filter((source) => source.tier === "A").map((source) => source.id);
  const tierBPool = sources.filter((source) => source.tier === "B").map((source) => source.id);
  const tierCPool = sources.filter((source) => source.tier === "C").map((source) => source.id);
  const sourceSelection: SourceSelection = {
    trusted: [...tierAPool, ...tierBPool],
    tierA: tierAPool,
    tierB: tierBPool,
    tierC: tierCPool,
    all: sources.map((source) => source.id),
  };

  const organizations = generateOrganizations(
    counts.organizations,
    rng,
    sources,
    tierAPool,
    tierBPool,
    tierCPool,
  );

  const { signalOnlyCount, contextCount, casePoolCount } = computeCategoryCounts(
    counts.persons,
    counts.cases,
    counts.signals,
  );
  const signalOnlyStart = counts.persons - signalOnlyCount;
  const contextStart = casePoolCount;

  const persons = generatePersons(
    counts.persons,
    signalOnlyCount,
    rng,
    organizations,
    sources,
    tierAPool,
    tierBPool,
    tierCPool,
  );

  const caseResult = generateCases(counts.cases, rng, persons, casePoolCount, sourceSelection);

  // Algunas personas signal-only quedan aisladas (sin relaciones) y otras conectadas.
  const isolatedPersonIds = new Set<string>();
  if (signalOnlyCount > 0) {
    const isolatedCount = Math.min(signalOnlyCount, Math.max(1, Math.floor(signalOnlyCount / 3)));
    for (let index = 0; index < isolatedCount; index += 1) {
      const person = persons[signalOnlyStart + index];
      if (person !== undefined) isolatedPersonIds.add(person.id);
    }
  }
  const contextPersonIds = persons
    .slice(contextStart, contextStart + contextCount)
    .map((person) => person.id);

  const documentedLinkPersonIds = [
    ...contextPersonIds,
    ...persons
      .slice(signalOnlyStart)
      .filter((person) => !isolatedPersonIds.has(person.id))
      .map((person) => person.id),
  ];

  const relationships = generateRelationships(
    counts.relationships,
    rng,
    persons,
    organizations,
    sourceSelection,
    caseResult.cases,
    caseResult.caseInvolvedPersonIds,
    caseResult.caseIdsByPerson,
    isolatedPersonIds,
    documentedLinkPersonIds,
  );

  const signals = generateSignals(
    counts.signals,
    rng,
    persons,
    organizations,
    sources,
    signalOnlyStart,
  );

  return {
    meta,
    sources: [...sources].sort((a, b) => compareStrings(a.id, b.id)),
    persons: [...persons].sort((a, b) => compareStrings(a.id, b.id)),
    organizations: [...organizations].sort((a, b) => compareStrings(a.id, b.id)),
    cases: [...caseResult.cases].sort((a, b) => compareStrings(a.id, b.id)),
    relationships: [...relationships].sort((a, b) => compareStrings(a.id, b.id)),
    signals: [...signals].sort((a, b) => compareStrings(a.id, b.id)),
  };
}

export interface WriteSyntheticDatasetResult {
  outDir: string;
  filesWritten: number;
  counts: SyntheticCounts;
}

/** Escribe un bundle como archivos JSON por registro en `<id>.json`. */
export async function writeSyntheticDataset(
  bundle: DatasetBundle,
  outDir: string,
): Promise<WriteSyntheticDatasetResult> {
  await cleanDirectory(outDir);
  const files: PendingJsonFile[] = [{ relativePath: "dataset.json", value: bundle.meta }];
  for (const source of bundle.sources) {
    files.push({ relativePath: `sources/${source.id}.json`, value: source });
  }
  for (const person of bundle.persons) {
    files.push({ relativePath: `persons/${person.id}.json`, value: person });
  }
  for (const organization of bundle.organizations) {
    files.push({
      relativePath: `organizations/${organization.id}.json`,
      value: organization,
    });
  }
  for (const caseRecord of bundle.cases) {
    files.push({ relativePath: `cases/${caseRecord.id}.json`, value: caseRecord });
  }
  for (const relationship of bundle.relationships) {
    files.push({
      relativePath: `relationships/${relationship.id}.json`,
      value: relationship,
    });
  }
  for (const signal of bundle.signals) {
    files.push({ relativePath: `signals/${signal.id}.json`, value: signal });
  }
  const filesWritten = await writeJsonFiles(outDir, files);
  return {
    outDir: path.resolve(outDir),
    filesWritten,
    counts: {
      persons: bundle.persons.length,
      organizations: bundle.organizations.length,
      cases: bundle.cases.length,
      relationships: bundle.relationships.length,
      sources: bundle.sources.length,
      signals: bundle.signals.length,
    },
  };
}

export interface GenerateDemoOptions extends SyntheticDatasetOptions {
  outDir: string;
}

export interface GenerateDemoResult extends WriteSyntheticDatasetResult {
  bundle: DatasetBundle;
}

/** Genera y escribe el dataset sintético en `outDir` (limpia el directorio antes). */
export async function generateDemoDataset(
  options: GenerateDemoOptions,
): Promise<GenerateDemoResult> {
  const { outDir, ...syntheticOptions } = options;
  const bundle = generateSyntheticDataset(syntheticOptions);
  const written = await writeSyntheticDataset(bundle, outDir);
  return { ...written, bundle };
}
