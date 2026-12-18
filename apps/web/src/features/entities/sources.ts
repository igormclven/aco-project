import type { CaseStatus, OwnBand, Source, SourcesArtifact, SourceTier } from "@aco/schema";
import { bestSourceTier } from "@aco/schema";
import type { BadgeTone, StatusTone } from "../../components/ui";
import { OWN_BAND_LABELS } from "../../lib/labels";

const EXONERATING_STATUSES: ReadonlySet<CaseStatus> = new Set([
  "final_acquittal",
  "dismissed",
  "revoked",
]);

/** Estados cuyo factor legal es 0: la participación no suma a conducta propia. */
export function isExoneratingStatus(status: CaseStatus): boolean {
  return EXONERATING_STATUSES.has(status);
}

/** Tono de `Badge` para el nivel de una fuente (sin usar `danger`). */
export function sourceTierBadgeTone(tier: SourceTier): BadgeTone {
  if (tier === "A") return "ok";
  if (tier === "B") return "accent";
  return "highlight";
}

/** Tono de `StatusPill` para el estado de un caso o participación. */
export function caseStatusTone(status: CaseStatus): StatusTone {
  if (isExoneratingStatus(status)) return "ok";
  if (status === "investigation" || status === "charges" || status === "trial") return "info";
  return "neutral";
}

function tierRank(tier: SourceTier): number {
  return tier === "A" ? 0 : tier === "B" ? 1 : 2;
}

/** Deduplica IDs preservando el orden original. */
export function uniqueIds(ids: readonly string[]): string[] {
  return Array.from(new Set(ids));
}

/** Ordena fuentes por nivel A/B/C y luego por título (determinista, sin mutar). */
export function sortSourcesByTier(sources: readonly Source[]): Source[] {
  return [...sources].sort((a, b) => {
    const byTier = tierRank(a.tier) - tierRank(b.tier);
    if (byTier !== 0) return byTier;
    if (a.title < b.title) return -1;
    if (a.title > b.title) return 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

/** Mejor nivel de fuente (A > B > C) para una lista de IDs, o null si no se resuelve. */
export function bestTierForSourceIds(
  sourceIds: readonly string[],
  sources: SourcesArtifact,
): SourceTier | null {
  const tiers: SourceTier[] = [];
  for (const id of sourceIds) {
    const source = sources[id];
    if (source !== undefined) tiers.push(source.tier);
  }
  return bestSourceTier(tiers);
}

/** Banda de conducta propia legible a partir de un valor opcional. */
export function ownBandLabel(band: OwnBand | undefined): string | null {
  if (band === undefined) return null;
  return OWN_BAND_LABELS[band];
}
