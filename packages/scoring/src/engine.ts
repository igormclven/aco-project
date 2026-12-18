import {
  bestSourceTier,
  type Case,
  type CaseInvolvement,
  type DatasetBundle,
  type NetworkExposureContribution,
  type NetworkExposureScore,
  type OwnConductContribution,
  type OwnConductScore,
  type PersonProfile,
  type Relationship,
  type ScoringResult,
  type SourceTier,
} from "@aco/schema";
import {
  METHODOLOGY_VERSION,
  NETWORK_WEIGHT_CAP,
  OWN_ROLE_FACTORS,
  OWN_STATUS_FACTORS,
  OWN_WEIGHT_CAP,
  RELATIONSHIP_STATUS_FACTORS,
  RELATIONSHIP_TYPE_FACTORS,
  SEVERITY_FACTORS,
  type SeverityLevel,
  SOURCE_TIER_FACTORS,
} from "./constants";
import {
  aggregateWeights,
  compareIds,
  computeAgeYears,
  exposureBandForScore,
  ownBandForScore,
  recencyForAgeYears,
  round4,
} from "./helpers";

type SourceTierMap = ReadonlyMap<string, SourceTier>;

interface PersonCaseEntry {
  caseRecord: Case;
  involvement: CaseInvolvement;
}

interface DirectedRelationship {
  relationship: Relationship;
  otherPersonId: string;
}

function buildSourceTierMap(bundle: DatasetBundle): Map<string, SourceTier> {
  const map = new Map<string, SourceTier>();
  for (const source of bundle.sources) {
    map.set(source.id, source.tier);
  }
  return map;
}

function bestTierForSourceIds(
  sourceIds: readonly string[],
  sourceTiers: SourceTierMap,
): SourceTier | null {
  const tiers: SourceTier[] = [];
  for (const sourceId of sourceIds) {
    const tier = sourceTiers.get(sourceId);
    if (tier !== undefined) tiers.push(tier);
  }
  return bestSourceTier(tiers);
}

function buildPersonCaseIndex(cases: readonly Case[]): Map<string, PersonCaseEntry[]> {
  const index = new Map<string, PersonCaseEntry[]>();
  for (const caseRecord of cases) {
    for (const involvement of caseRecord.involvements) {
      const entries = index.get(involvement.personId);
      const entry: PersonCaseEntry = { caseRecord, involvement };
      if (entries === undefined) {
        index.set(involvement.personId, [entry]);
      } else {
        entries.push(entry);
      }
    }
  }
  return index;
}

function computeOwnConduct(
  entries: readonly PersonCaseEntry[],
  sourceTiers: SourceTierMap,
  asOf: string,
): OwnConductScore {
  const contributions: OwnConductContribution[] = [];
  let excludedCount = 0;

  for (const { caseRecord, involvement } of entries) {
    const statusFactor = OWN_STATUS_FACTORS[involvement.status];
    if (statusFactor === 0) {
      excludedCount += 1;
      continue;
    }

    const sourceTier = bestTierForSourceIds(involvement.sourceIds, sourceTiers);
    if (sourceTier === null) {
      excludedCount += 1;
      continue;
    }
    const sourceFactor = SOURCE_TIER_FACTORS[sourceTier];
    if (sourceFactor === 0) {
      excludedCount += 1;
      continue;
    }

    const roleFactor = OWN_ROLE_FACTORS[involvement.role];
    const severityFactor = SEVERITY_FACTORS[caseRecord.severity as SeverityLevel];
    const ageYears = computeAgeYears(involvement.statusDate, asOf);
    const recencyFactor = recencyForAgeYears(ageYears);
    const rawWeight = statusFactor * roleFactor * severityFactor * sourceFactor * recencyFactor;
    const weight = round4(Math.min(rawWeight, OWN_WEIGHT_CAP));

    contributions.push({
      caseId: caseRecord.id,
      role: involvement.role,
      status: involvement.status,
      statusDate: involvement.statusDate,
      severity: caseRecord.severity,
      sourceTier,
      ageYears,
      factors: {
        status: statusFactor,
        role: roleFactor,
        severity: severityFactor,
        source: sourceFactor,
        recency: recencyFactor,
      },
      weight,
    });
  }

  contributions.sort((a, b) => {
    if (a.weight !== b.weight) return b.weight - a.weight;
    return compareIds(a.caseId, b.caseId);
  });

  const score = aggregateWeights(contributions.map((contribution) => contribution.weight));

  return {
    score,
    band: ownBandForScore(score),
    dominantStatus: contributions[0]?.status ?? "none",
    contributions,
    excludedCount,
  };
}

function buildExposureAdjacency(
  relationships: readonly Relationship[],
  personIds: ReadonlySet<string>,
): Map<string, DirectedRelationship[]> {
  const adjacency = new Map<string, DirectedRelationship[]>();
  for (const relationship of relationships) {
    const { fromId, toId } = relationship;
    if (fromId === toId) continue;
    if (!personIds.has(fromId) || !personIds.has(toId)) continue;

    const fromEntries = adjacency.get(fromId);
    const fromEntry: DirectedRelationship = { relationship, otherPersonId: toId };
    if (fromEntries === undefined) {
      adjacency.set(fromId, [fromEntry]);
    } else {
      fromEntries.push(fromEntry);
    }

    const toEntries = adjacency.get(toId);
    const toEntry: DirectedRelationship = { relationship, otherPersonId: fromId };
    if (toEntries === undefined) {
      adjacency.set(toId, [toEntry]);
    } else {
      toEntries.push(toEntry);
    }
  }
  return adjacency;
}

function computeNetworkExposure(
  entries: readonly DirectedRelationship[],
  ownScoreByPerson: ReadonlyMap<string, number>,
  sourceTiers: SourceTierMap,
): NetworkExposureScore {
  const contributions: NetworkExposureContribution[] = [];

  for (const { relationship, otherPersonId } of entries) {
    const sourceTier = bestTierForSourceIds(relationship.sourceIds, sourceTiers);
    if (sourceTier === null) continue;
    const sourceFactor = SOURCE_TIER_FACTORS[sourceTier];
    if (sourceFactor === 0) continue;

    const otherScore = ownScoreByPerson.get(otherPersonId) ?? 0;
    if (otherScore === 0) continue;
    const otherConduct = otherScore / 100;

    const relationshipTypeFactor = RELATIONSHIP_TYPE_FACTORS[relationship.type];
    const relationshipStatusFactor = RELATIONSHIP_STATUS_FACTORS[relationship.status];
    const rawWeight =
      relationshipTypeFactor * otherConduct * sourceFactor * relationshipStatusFactor;
    const weight = round4(Math.min(rawWeight, NETWORK_WEIGHT_CAP));
    if (weight <= 0) continue;

    contributions.push({
      relationshipId: relationship.id,
      otherPersonId,
      relationshipType: relationship.type,
      relationshipStatus: relationship.status,
      sourceTier,
      otherScore,
      factors: {
        relationshipType: relationshipTypeFactor,
        otherConduct,
        source: sourceFactor,
        relationshipStatus: relationshipStatusFactor,
      },
      weight,
    });
  }

  contributions.sort((a, b) => {
    if (a.weight !== b.weight) return b.weight - a.weight;
    const byRelationship = compareIds(a.relationshipId, b.relationshipId);
    if (byRelationship !== 0) return byRelationship;
    return compareIds(a.otherPersonId, b.otherPersonId);
  });

  const score = aggregateWeights(contributions.map((contribution) => contribution.weight));

  return {
    score,
    band: exposureBandForScore(score),
    contributions,
  };
}

/**
 * Calcula los perfiles de scoring de todas las personas del dataset.
 *
 * Función pura y determinista: no usa reloj del sistema, red, aleatoriedad ni
 * estado global, y no muta `bundle`.
 */
export function scoreDataset(bundle: DatasetBundle): ScoringResult {
  const asOf = bundle.meta.asOf;
  const sourceTiers = buildSourceTierMap(bundle);
  const personIds = new Set<string>();
  for (const person of bundle.persons) {
    personIds.add(person.id);
  }

  const sortedPersons = [...bundle.persons].sort((a, b) => compareIds(a.id, b.id));
  const caseIndex = buildPersonCaseIndex(bundle.cases);

  const computed = sortedPersons.map((person) => ({
    person,
    ownConduct: computeOwnConduct(caseIndex.get(person.id) ?? [], sourceTiers, asOf),
  }));

  const ownScoreByPerson = new Map<string, number>(
    computed.map(({ person, ownConduct }) => [person.id, ownConduct.score] as const),
  );

  const adjacency = buildExposureAdjacency(bundle.relationships, personIds);

  const profiles: Record<string, PersonProfile> = {};
  for (const { person, ownConduct } of computed) {
    profiles[person.id] = {
      personId: person.id,
      methodologyVersion: METHODOLOGY_VERSION,
      ownConduct,
      networkExposure: computeNetworkExposure(
        adjacency.get(person.id) ?? [],
        ownScoreByPerson,
        sourceTiers,
      ),
    };
  }

  return {
    methodologyVersion: METHODOLOGY_VERSION,
    referenceDate: asOf,
    profiles,
  };
}
