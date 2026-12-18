import type {
  ActType,
  CaseStatus,
  CaseType,
  ExposureBand,
  InvolvementRole,
  OrganizationKind,
  OwnBand,
  RelationshipFamily,
  RelationshipStatus,
  RelationshipType,
  SourceTier,
  SourceType,
} from "@aco/schema";

/**
 * Etiquetas de dominio en español para todo el visor.
 * Los textos de interfaz general (cabecera, navegación, banners) viven en `src/i18n.ts`.
 * Este módulo es la fuente única para traducir enums del contrato de datos.
 */

export const OWN_BAND_LABELS = {
  none: "Sin indicios propios",
  low: "Nivel bajo",
  medium: "Nivel medio",
  high: "Nivel alto",
  critical: "Nivel crítico",
} as const satisfies Record<OwnBand, string>;

export const OWN_BAND_SHORT_LABELS = {
  none: "Sin indicios",
  low: "Bajo",
  medium: "Medio",
  high: "Alto",
  critical: "Crítico",
} as const satisfies Record<OwnBand, string>;

export const OWN_BAND_DESCRIPTIONS = {
  none: "No hay participaciones propias que computen en el índice.",
  low: "Hay indicios en investigación o aportes de bajo peso; no equivale a una condena.",
  medium: "Hay aportes moderados, como acusaciones en curso o casos graves aún no firmes.",
  high: "Hay aportes altos, normalmente decisiones firmes o procesos avanzados de especial gravedad.",
  critical: "Hay aportes muy altos, normalmente condenas o sanciones firmes de especial gravedad.",
} as const satisfies Record<OwnBand, string>;

export const EXPOSURE_BAND_LABELS = {
  none: "Sin exposición",
  low: "Contexto leve",
  medium: "Contexto moderado",
  high: "Contexto alto",
} as const satisfies Record<ExposureBand, string>;

export const EXPOSURE_BAND_DESCRIPTIONS = {
  none: "No hay vínculos documentados que aporten al índice de entorno.",
  low: "Existe cercanía documentada con personas de bajo índice propio.",
  medium: "Existe cercanía documentada con personas con conducta propia computable.",
  high: "Varios vínculos documentados o alguno muy estrecho conectan con personas con conducta propia relevante.",
} as const satisfies Record<ExposureBand, string>;

export const CASE_STATUS_LABELS = {
  investigation: "Investigación abierta",
  charges: "Acusación / imputación",
  trial: "Juicio en curso",
  final_conviction: "Condena firme",
  final_sanction: "Sanción firme",
  final_acquittal: "Absolución firme",
  dismissed: "Archivo / sobreseimiento",
  revoked: "Revocatoria / anulada",
} as const satisfies Record<CaseStatus, string>;

export const CASE_STATUS_SHORT_DESCRIPTIONS = {
  investigation: "Pesquisa o investigación en curso; aporta poco y se etiqueta como en curso.",
  charges: "Formulación de cargos o imputación; aún no hay decisión firme.",
  trial: "Proceso en etapa de juicio; la decisión no está firme.",
  final_conviction: "Condena firme: aporta como hecho confirmado.",
  final_sanction: "Sanción administrativa o disciplinaria firme: aporta como hecho confirmado.",
  final_acquittal: "Absolución firme: no suma al índice de conducta propia.",
  dismissed: "Archivo o sobreseimiento: no suma al índice de conducta propia.",
  revoked: "Decisión revocada o anulada: no suma al índice de conducta propia.",
} as const satisfies Record<CaseStatus, string>;

export const INVOLVEMENT_ROLE_LABELS = {
  organizer: "Organizador/a",
  perpetrator: "Autor/a material",
  collaborator: "Colaborador/a",
  beneficiary: "Beneficiario/a",
} as const satisfies Record<InvolvementRole, string>;

export const RELATIONSHIP_FAMILY_LABELS = {
  family: "Familia",
  business: "Negocios",
  political: "Política",
  legal: "Legal",
} as const satisfies Record<RelationshipFamily, string>;

export const RELATIONSHIP_TYPE_LABELS = {
  spouse: "Cónyuge",
  parent: "Progenitor/a",
  child: "Hijo/a",
  sibling: "Hermano/a",
  relative: "Familiar",
  business_partner: "Socio/a comercial",
  shareholder: "Accionista",
  director: "Director/a",
  employee: "Empleado/a",
  contractor: "Contratista",
  political_party: "Militancia de partido",
  campaign: "Campaña",
  appointee: "Designado/a",
  co_defendant: "Coprocesado/a",
  other: "Otro vínculo",
} as const satisfies Record<RelationshipType, string>;

export const RELATIONSHIP_STATUS_LABELS = {
  active: "Activa",
  ended: "Finalizada",
  disputed: "Disputada",
} as const satisfies Record<RelationshipStatus, string>;

export const ACT_TYPE_LABELS = {
  bribery: "Soborno",
  embezzlement: "Malversación",
  public_procurement_fraud: "Fraude en contratación pública",
  influence_peddling: "Tráfico de influencias",
  money_laundering: "Lavado de activos",
  nepotism: "Nepotismo",
  conflict_of_interest: "Conflicto de intereses",
  asset_concealment: "Ocultamiento de activos",
  abuse_of_function: "Abuso de funciones",
  other: "Otro",
} as const satisfies Record<ActType, string>;

export const CASE_TYPE_LABELS = {
  criminal: "Penal",
  administrative: "Administrativo",
  audit: "Auditoría",
  disciplinary: "Disciplinario",
  other: "Otro",
} as const satisfies Record<CaseType, string>;

export const ORGANIZATION_KIND_LABELS = {
  company: "Empresa",
  public_body: "Entidad pública",
  political_party: "Partido político",
  ngo: "Organización social",
  other: "Otra organización",
} as const satisfies Record<OrganizationKind, string>;

export const SOURCE_TIER_LABELS = {
  A: "Nivel A · fuente oficial o primaria",
  B: "Nivel B · investigación contrastada",
  C: "Nivel C · no verificada",
} as const satisfies Record<SourceTier, string>;

export const SOURCE_TIER_SHORT_LABELS = {
  A: "Oficial (A)",
  B: "Contrastada (B)",
  C: "No verificada (C)",
} as const satisfies Record<SourceTier, string>;

export const SOURCE_TYPE_LABELS = {
  court: "Decisión judicial",
  prosecution: "Actuación fiscal",
  audit: "Auditoría",
  sanction_registry: "Registro de sanciones",
  official_gazette: "Gaceta oficial",
  legislature: "Registro legislativo",
  media_investigation: "Investigación periodística",
  media: "Medio de comunicación",
  social_media: "Publicación en red social",
  other: "Otra fuente",
} as const satisfies Record<SourceType, string>;

export const SOURCE_TIER_EXPLANATIONS = {
  A: "Decisiones judiciales, actuaciones fiscales, auditorías, registros oficiales, gacetas o registros legislativos. Puede sumar al índice de conducta propia y al de entorno.",
  B: "Investigaciones periodísticas contrastadas o reportes de medios. Suma con un peso menor (0,65) y también puede sostener vínculos de entorno.",
  C: "Publicaciones en redes sociales u otras fuentes no verificadas. Se muestra como señalamiento no verificado: no suma, no crea aristas y no altera ningún eje.",
} as const satisfies Record<SourceTier, string>;
