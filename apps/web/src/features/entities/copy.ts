/**
 * Textos visibles de las fichas de entidad (persona, organización, caso y fuente).
 * Se centralizan aquí para no editar `src/i18n.ts` (textos del shell).
 */

export const entitiesCopy = {
  common: {
    breadcrumbLabel: "Ruta de navegación",
    home: "Inicio",
    explorer: "Explorador",
    person: "Persona",
    organization: "Organización",
    case: "Caso",
    source: "Fuente",
    retry: "Reintentar",
    loading: "Cargando ficha…",
    severity: (severity: number) => `Gravedad ${severity} de 5`,
    roleYears: (startYear?: number, endYear?: number) => {
      if (startYear !== undefined && endYear !== undefined) return `${startYear}–${endYear}`;
      if (startYear !== undefined) return `desde ${startYear}`;
      if (endYear !== undefined) return `hasta ${endYear}`;
      return "";
    },
    dateSince: (date: string) => `Desde ${date}`,
    dateUntil: (date: string) => `Hasta ${date}`,
    dateRange: (start: string, end: string) => `${start} – ${end}`,
    methodologyLink: "Leer metodología",
    citation: (version: string, asOf?: string) =>
      asOf
        ? `Perfil calculado con metodología v${version} · datos al ${asOf}`
        : `Perfil calculado con metodología v${version}`,
  },
  errors: {
    title: "No se pudo cargar la ficha",
    description:
      "No se pudo cargar la ficha. Puede ser un problema de conexión o que el registro no esté disponible en este momento. No implica que la persona, organización, caso o fuente no exista: comprueba el identificador o vuelve a intentarlo.",
    sourceDescription:
      "No se pudo cargar la ficha de la fuente. Comprueba el identificador o vuelve a intentarlo.",
    organizationDescription:
      "No se pudo cargar la ficha de la organización. Comprueba el identificador o vuelve a intentarlo.",
    caseDescription:
      "No se pudo cargar la ficha del caso. Comprueba el código del expediente o vuelve a intentarlo.",
    technicalDetailLabel: "Detalle técnico",
  },
  missingId: {
    eyebrow: "Ficha no disponible",
    title: "Falta el identificador",
    description:
      "La ruta no incluye un identificador válido. Vuelve al explorador o al inicio para abrir una ficha desde un enlace.",
  },
  loading: {
    eyebrow: "Ficha ACO",
    label: "Cargando ficha…",
    personLabel: "Cargando ficha de persona…",
    organizationLabel: "Cargando ficha de organización…",
    caseLabel: "Cargando ficha de caso…",
    sourceLabel: "Cargando ficha de fuente…",
  },
  sources: {
    loading: "Cargando fuentes…",
    retry: "Reintentar fuentes",
    unavailable:
      "No se pudieron cargar los metadatos de las fuentes; se muestran enlaces por identificador.",
    empty: "Sin fuentes citadas.",
    missing: "No disponible",
    sectionEyebrow: "Trazabilidad",
    sectionTitle: "Fuentes citadas",
    sectionDescription:
      "Fuentes que respaldan esta ficha, ordenadas por nivel de confiabilidad (A, B, C) y título.",
    countByTier: (a: number, b: number, c: number) =>
      `Nivel A: ${a} · Nivel B: ${b} · Nivel C: ${c}`,
  },
  signals: {
    eyebrow: "No verificados",
    badge: "No verificado",
    title: "Señalamientos no verificados",
    warning:
      "No son casos, no puntúan y no crean vínculos en el grafo. Provienen de fuentes de nivel C o no verificadas.",
    sourcesLabel: "Fuentes del señalamiento",
    editorialNoteLabel: "Nota editorial",
  },
  relationships: {
    sectionEyebrow: "Entorno",
    title: "Vínculos documentados",
    description:
      "Relaciones documentadas con otras personas y organizaciones, con su estado y fuentes.",
    empty: "Sin vínculos documentados.",
    otherPersonBand: (score: number, bandLabel: string) =>
      `Conducta propia ${score} / 100 · ${bandLabel}`,
    otherPersonNoBand: "Persona sin banda calculada",
    organizationNote: "Organización · sin índice de conducta propio",
    relatedCase: (caseId: string) => `Caso relacionado: ${caseId}`,
    sourcesLabel: "Fuentes",
    startDateLabel: "Inicio",
    endDateLabel: "Fin",
    footnoteTitle: "Qué aporta al eje de entorno",
    footnote:
      "Solo las relaciones persona–persona con fuente de nivel A o B hacia personas con conducta propia mayor que 0 aportan al eje de exposición de entorno. Los vínculos con organizaciones y los sostenidos solo por fuentes de nivel C no aportan. La exposición de entorno nunca modifica la conducta propia ni se combina con ella.",
  },
  axes: {
    own: {
      eyebrow: "Eje 01 · Conducta propia",
      axisTag: "Eje 01",
      title: "Conducta propia",
      scoreSuffix: "/ 100",
      dominantStatusLabel: "Estado dominante",
      contributionsTitle: (count: number) =>
        count === 1 ? "Aporte computable (1)" : `Aportes computables (${count})`,
      emptyTitle: "Sin indicios propios computables",
      excludedNote: (count: number) =>
        count === 1
          ? "1 participación eximente (absolución, archivo o revocatoria) no suma al índice de conducta propia."
          : `${count} participaciones eximentes (absolución, archivo o revocatoria) no suman al índice de conducta propia.`,
      saturationNote: "Los aportes se combinan con saturación, no se suman linealmente.",
      methodologyLink: "Cómo se calcula",
      weight: (weight: string) => `Peso ${weight}`,
      breakdownSummary: "Ver desglose del cálculo",
      breakdownTitle: "Desglose del cálculo",
      factorStatus: "Estado legal",
      factorRole: "Rol",
      factorSeverity: "Gravedad",
      factorSource: "Fuente",
      factorRecency: "Vigencia",
      factorWeight: "Peso final",
      factorDate: "Fecha del estado",
      factorCap: "Tope por participación",
      recencyDetail: (ageYears: string, factor: string) =>
        `Antigüedad ${ageYears} años · factor ${factor}`,
      weightDetail: (factor: string) => `Factor combinado ${factor}`,
      contextBadge: "Sin indicios propios · solo contexto",
      contextNotice:
        "La exposición de entorno describe cercanía documentada y no modifica la conducta propia ni es una probabilidad.",
      signalsOnlyBadge: "Señalamientos no verificados",
      signalsOnlyNotice:
        "Esta ficha no tiene casos documentados; solo contiene señalamientos no verificados, que no puntúan ni crean vínculos en el grafo.",
      noIndiciosNotice:
        "No hay participaciones propias que computen en el índice de conducta propia.",
    },
    exposure: {
      eyebrow: "Eje 02 · Exposición de entorno",
      axisTag: "Eje 02",
      title: "Exposición de entorno",
      scoreSuffix: "/ 100",
      disclaimer:
        "No modifica la conducta propia ni es una probabilidad. Mide cercanía documentada a un solo salto de relaciones con fuentes A/B.",
      contributionsTitle: (count: number) =>
        count === 1 ? "Vínculo computable (1)" : `Vínculos computables (${count})`,
      emptyTitle: "Sin vínculos computables",
      emptyDescription:
        "Solo las relaciones persona–persona con fuente de nivel A o B hacia personas con conducta propia mayor que 0 aportan al eje de entorno. Los vínculos con organizaciones o con fuentes de nivel C no aportan.",
      weight: (weight: string) => `Peso ${weight}`,
      breakdownSummary: "Ver desglose del cálculo",
      breakdownTitle: "Desglose del cálculo",
      factorRelationshipType: "Tipo de vínculo",
      factorOtherConduct: "Conducta de la otra persona",
      factorSource: "Fuente",
      factorRelationshipStatus: "Estado del vínculo",
      factorCap: "Tope por vínculo",
      factorWeight: "Peso final",
      factorOtherConductDetail: (score: number, factor: string) =>
        `${score} / 100 · factor ${factor}`,
      otherBandLabel: "Banda de la otra persona",
      methodologyLink: "Cómo se calcula",
    },
  },
  person: {
    fallbackTitle: "Ficha de persona",
    eyebrow: "Persona · ficha ACO",
    aliasesLabel: "También conocida como",
    publicRolesLabel: "Cargos públicos",
    publicRoleYearsLabel: "Años",
    summaryLabel: "Resumen",
    idLabel: "ID",
    jurisdictionLabel: "Jurisdicción",
    methodologyLabel: "Metodología",
    dataAsOfLabel: "Datos al",
    sidebarLabel: "Metadatos y fuentes de la ficha",
    sectionNav: {
      label: "Índice de la ficha",
      title: "En esta ficha",
      summary: "Resumen",
      cases: "Casos",
      relationships: "Vínculos",
      signals: "Señalamientos",
      sources: "Fuentes",
    },
    metadataTitle: "Metadatos de la ficha",
    identityTitle: "Ficha de identidad",
    quickFactsTitle: "En cifras",
    quickCases: "Casos",
    quickRelationships: "Vínculos",
    quickSources: "Fuentes",
    quickSignals: "Señalamientos",
    methodologyVersionLabel: "Versión de metodología",
    sourcesCountLabel: "Fuentes citadas",
    citationTitle: "Cita y actualización",
    cases: {
      eyebrow: "Evidencia",
      title: "Casos documentados",
      description:
        "Todas las participaciones de la persona, incluidas las que no computan en el índice de conducta propia.",
      empty: "Sin casos documentados para esta persona.",
      globalStatusLabel: "Estado global del caso",
      involvementStatusLabel: "Estado de la participación",
      involvementDateLabel: "Fecha de la participación",
      roleLabel: "Rol",
      actTypeLabel: "Tipo de acto",
      caseTypeLabel: "Tipo de caso",
      jurisdictionLabel: "Jurisdicción",
      statusDateLabel: "Fecha de estado",
      differsNotice: "El estado de la participación difiere del estado global del caso.",
      exoneratingNotice: "Participación eximente: no suma al índice de conducta propia.",
      involvementSourcesLabel: "Fuentes de la participación",
    },
    roles: {
      empty: "Sin cargos públicos registrados.",
    },
  },
  organization: {
    fallbackTitle: "Ficha de organización",
    eyebrow: "Organización · ficha ACO",
    kindLabel: "Tipo de organización",
    jurisdictionLabel: "Jurisdicción",
    identityTitle: "Ficha de identidad",
    quickFactsTitle: "En cifras",
    quickCases: "Casos",
    quickRelationships: "Vínculos",
    quickSources: "Fuentes",
    quickSignals: "Señalamientos",
    referenceTitle: "Referencia y metodología",
    sidebarLabel: "Referencia y cifras de la organización",
    referenceText: (version: string, asOf?: string) =>
      asOf ? `Metodología v${version} · datos al ${asOf}` : `Metodología v${version}`,
    noIndexNote:
      "Las organizaciones no tienen índice de conducta propio en esta versión; se muestran los casos y vínculos documentados.",
    cases: {
      eyebrow: "Evidencia",
      title: "Casos documentados",
      description: "Casos referenciados por los vínculos documentados de la organización.",
      empty: "Sin casos documentados para esta organización.",
      emptyDetail: "Los casos aparecen cuando un vínculo de la organización los referencia.",
      statusLabel: "Estado",
      statusDateLabel: "Fecha de estado",
      actTypeLabel: "Tipo de acto",
      caseTypeLabel: "Tipo de caso",
      severityLabel: "Gravedad",
      jurisdictionLabel: "Jurisdicción",
    },
  },
  case: {
    fallbackTitle: "Ficha de caso",
    eyebrow: "Caso · expediente ACO",
    codeLabel: "Código de expediente",
    globalStatusLabel: "Estado global",
    actTypeLabel: "Tipo de acto",
    caseTypeLabel: "Tipo de caso",
    jurisdictionLabel: "Jurisdicción",
    openedAtLabel: "Apertura",
    openedAtMissing: "No consta",
    statusDateLabel: "Fecha de estado",
    severityLabel: "Gravedad",
    summaryLabel: "Resumen",
    dossierTitle: "Carátula del expediente",
    participations: {
      eyebrow: "Personas implicadas",
      title: "Participaciones",
      description:
        "Cada persona tiene su propio rol y estado en el caso, que puede diferir del estado global.",
      empty: "Sin participaciones registradas.",
      roleLabel: "Rol",
      statusLabel: "Estado de la participación",
      statusDateLabel: "Fecha de la participación",
      differsNotice: "Estado distinto del estado global del caso.",
      notesLabel: "Notas",
      sourcesLabel: "Fuentes de la participación",
      exoneratingNotice: "No suma al índice de conducta propia.",
      ownScoreLabel: (score: number, bandLabel: string) =>
        `Conducta propia ${score} / 100 · ${bandLabel}`,
      ownScoreNone: "Sin indicios propios",
    },
    contributionEyebrow: "Scoring explicable",
    contributionTitle: "Cómo aporta este caso",
    contributionText:
      "El peso de cada participación combina el estado legal de la participación, el rol atribuido, la gravedad del caso, la calidad de la fuente y la vigencia de la fecha de estado. Un mismo caso puede aportar de forma distinta a varias personas según su participación. Las participaciones exoneradas, archivadas o revocadas no suman al índice de conducta propia.",
    contributionLink: "Ver la metodología completa",
  },
  source: {
    fallbackTitle: "Ficha de fuente",
    eyebrow: "Fuente · registro ACO",
    notFoundTitle: "Fuente no encontrada",
    notFoundDescription:
      "No hay ninguna fuente con ese identificador en el dataset actual. Puede que el enlace esté mal escrito o que la fuente no forme parte de esta versión.",
    metadataTitle: "Datos de la fuente",
    registryTitle: "Registro de fuente",
    publisherLabel: "Emisor",
    typeLabel: "Tipo de fuente",
    tierLabel: "Nivel de la fuente",
    publishedAtLabel: "Publicada",
    retrievedAtLabel: "Consultada",
    retrievedAtMissing: "No consta fecha de consulta",
    jurisdictionLabel: "Jurisdicción",
    notesLabel: "Notas de la fuente",
    tierExplanationTitle: "Qué significa este nivel",
    urlTitle: "URL de la fuente",
    syntheticUrlNote: "URL simulada de demostración (no se abre fuera del sitio).",
    productionUrlCta: "Abrir fuente original",
    editorialTitle: "Revisión editorial",
    reviewedByLabel: "Revisión a cargo de",
    reviewedAtLabel: "Fecha de revisión",
    methodLabel: "Método",
    methodHuman: "Revisión humana",
    methodSynthetic: "Generada para la demo sintética",
    adultsLabel: "Solo personas adultas",
    adultsConfirmed: "Confirmado: solo personas adultas",
    adultsNotConfirmed: "No confirmado",
    editorialNotesLabel: "Notas editoriales",
    editorialNotesEmpty: "Sin notas adicionales.",
    syntheticDatasetNote:
      "Este registro pertenece al dataset sintético de demostración: su URL es simulada y no se abre fuera del sitio.",
    productionDatasetNote: "Este registro pertenece a un dataset con revisión editorial humana.",
    datasetBadgeSynthetic: "Dataset sintético de demostración",
    datasetBadgeProduction: "Dataset con revisión humana",
    exploreTitle: "Seguir explorando",
    explorerCta: "Ir al explorador",
    dataCta: "Ver datos abiertos",
  },
} as const;
