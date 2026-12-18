import { z } from "zod";
import {
  ACT_TYPES,
  CASE_STATUSES,
  CASE_TYPES,
  DATASET_SLUG_PATTERN,
  EDITORIAL_METHODS,
  ID_PATTERNS,
  INVOLVEMENT_ROLES,
  ISO_DATE_PATTERN,
  ORGANIZATION_KINDS,
  RELATIONSHIP_STATUSES,
  RELATIONSHIP_TYPES,
  SCHEMA_VERSION,
  SOURCE_TIERS,
  SOURCE_TYPES,
} from "./constants";

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export const IsoDateSchema = z
  .string()
  .refine(isValidIsoDate, "Debe ser una fecha ISO válida con formato YYYY-MM-DD");

export const HttpUrlSchema = z
  .string()
  .refine(isHttpUrl, "Debe ser una URL http(s) válida con hostname");

export const JurisdictionSchema = z
  .string()
  .regex(ID_PATTERNS.jurisdiction, "Jurisdicción inválida (ej. XX, CO, ES-MD)");

export const PersonIdSchema = z
  .string()
  .regex(ID_PATTERNS.person, "ID de persona inválido (per_…)");
export const OrganizationIdSchema = z
  .string()
  .regex(ID_PATTERNS.organization, "ID de organización inválido (org_…)");
export const CaseIdSchema = z
  .string()
  .regex(ID_PATTERNS.case, "ID de caso inválido (ACO-XX-2026-0001)");
export const RelationshipIdSchema = z
  .string()
  .regex(ID_PATTERNS.relationship, "ID de relación inválido (rel_…)");
export const SourceIdSchema = z.string().regex(ID_PATTERNS.source, "ID de fuente inválido (src_…)");
export const SignalIdSchema = z
  .string()
  .regex(ID_PATTERNS.signal, "ID de señalamiento inválido (sig_…)");

export const EntityIdSchema = z
  .string()
  .regex(/^(per|org)_[a-z0-9_]+$/, "ID de entidad inválido (per_… u org_…)");

/** Bloque de revisión editorial presente en todos los registros. */
export const EditorialSchema = z.strictObject({
  reviewedBy: z.string().min(2).max(120),
  reviewedAt: IsoDateSchema,
  method: z.enum(EDITORIAL_METHODS),
  adultsOnlyConfirmed: z.boolean(),
  notes: z.string().min(1).max(1000).optional(),
});
export type Editorial = z.infer<typeof EditorialSchema>;

/** Metadatos del dataset (`dataset.json`). */
export const DatasetMetaSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  slug: z.string().regex(DATASET_SLUG_PATTERN, "Slug inválido (minúsculas y guiones)"),
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(1000),
  synthetic: z.boolean(),
  jurisdiction: JurisdictionSchema,
  /** Fecha de referencia del dataset: usada para vigencia y como "actualizado al". */
  asOf: IsoDateSchema,
});
export type DatasetMeta = z.infer<typeof DatasetMetaSchema>;

export const SourceSchema = z.strictObject({
  id: SourceIdSchema,
  type: z.enum(SOURCE_TYPES),
  tier: z.enum(SOURCE_TIERS),
  title: z.string().min(2).max(240),
  publisher: z.string().min(1).max(160),
  url: HttpUrlSchema,
  publishedAt: IsoDateSchema,
  retrievedAt: IsoDateSchema.optional(),
  jurisdiction: JurisdictionSchema.optional(),
  notes: z.string().min(1).max(1000).optional(),
  editorial: EditorialSchema,
});
export type Source = z.infer<typeof SourceSchema>;

export const PublicRoleSchema = z.strictObject({
  title: z.string().min(2).max(160),
  organizationId: OrganizationIdSchema.optional(),
  organizationName: z.string().min(1).max(160).optional(),
  startYear: z.number().int().min(1900).max(2100).optional(),
  endYear: z.number().int().min(1900).max(2100).optional(),
});
export type PublicRole = z.infer<typeof PublicRoleSchema>;

export const PersonSchema = z.strictObject({
  id: PersonIdSchema,
  fullName: z.string().min(2).max(160),
  aliases: z.array(z.string().min(1).max(120)).max(20).default([]),
  jurisdiction: JurisdictionSchema,
  publicRoles: z.array(PublicRoleSchema).max(30).default([]),
  summary: z.string().min(1).max(1200),
  sourceIds: z.array(SourceIdSchema).min(1),
  editorial: EditorialSchema,
});
export type Person = z.infer<typeof PersonSchema>;

export const OrganizationSchema = z.strictObject({
  id: OrganizationIdSchema,
  name: z.string().min(2).max(200),
  kind: z.enum(ORGANIZATION_KINDS),
  jurisdiction: JurisdictionSchema,
  summary: z.string().min(1).max(1200),
  sourceIds: z.array(SourceIdSchema).min(1),
  editorial: EditorialSchema,
});
export type Organization = z.infer<typeof OrganizationSchema>;

export const CaseInvolvementSchema = z.strictObject({
  personId: PersonIdSchema,
  role: z.enum(INVOLVEMENT_ROLES),
  status: z.enum(CASE_STATUSES),
  statusDate: IsoDateSchema,
  sourceIds: z.array(SourceIdSchema).min(1),
  notes: z.string().min(1).max(800).optional(),
});
export type CaseInvolvement = z.infer<typeof CaseInvolvementSchema>;

export const CaseSchema = z.strictObject({
  id: CaseIdSchema,
  title: z.string().min(5).max(200),
  caseType: z.enum(CASE_TYPES),
  jurisdiction: JurisdictionSchema,
  status: z.enum(CASE_STATUSES),
  statusDate: IsoDateSchema,
  openedAt: IsoDateSchema.optional(),
  actType: z.enum(ACT_TYPES),
  severity: z.number().int().min(1).max(5),
  summary: z.string().min(10).max(1600),
  sourceIds: z.array(SourceIdSchema).min(1),
  involvements: z
    .array(CaseInvolvementSchema)
    .min(1)
    .refine(
      (items) => new Set(items.map((item) => item.personId)).size === items.length,
      "Una persona no puede aparecer dos veces en el mismo caso",
    ),
  editorial: EditorialSchema,
});
export type Case = z.infer<typeof CaseSchema>;

export const RelationshipSchema = z.strictObject({
  id: RelationshipIdSchema,
  fromId: EntityIdSchema,
  toId: EntityIdSchema,
  type: z.enum(RELATIONSHIP_TYPES),
  status: z.enum(RELATIONSHIP_STATUSES),
  startDate: IsoDateSchema.optional(),
  endDate: IsoDateSchema.optional(),
  caseId: CaseIdSchema.optional(),
  summary: z.string().min(1).max(400).optional(),
  sourceIds: z.array(SourceIdSchema).min(1),
  editorial: EditorialSchema,
});
export type Relationship = z.infer<typeof RelationshipSchema>;

/**
 * Señalamiento NO verificado (por ejemplo, sospecha difundida en redes sociales).
 * Nunca puntúa ni crea aristas del grafo; se muestra en un bloque separado de la ficha.
 */
export const SignalSchema = z.strictObject({
  id: SignalIdSchema,
  targetId: EntityIdSchema,
  title: z.string().min(5).max(200),
  description: z.string().min(10).max(1000),
  sourceIds: z.array(SourceIdSchema).min(1),
  editorial: EditorialSchema,
});
export type Signal = z.infer<typeof SignalSchema>;

/** Colecciones normalizadas y ordenadas por id que circulan por el pipeline. */
export interface DatasetBundle {
  meta: DatasetMeta;
  sources: Source[];
  persons: Person[];
  organizations: Organization[];
  cases: Case[];
  relationships: Relationship[];
  signals: Signal[];
}
