import type { ArtifactCounts, SearchEntryKind } from "@aco/schema";
import { copy as appCopy } from "../../i18n";
import type { DirectorySortDirection, DirectorySortKey } from "./directoryModel";
import { formatCount, formatNumber } from "./format";

/**
 * Textos visibles del explorador. La página conserva el h1 de `src/i18n.ts`
 * para no romper el contrato de navegación existente; el resto de la feature
 * centraliza aquí sus literales.
 */
export const explorerCopy = {
  header: {
    eyebrow: appCopy.explorer.eyebrow,
    title: appCopy.explorer.title,
    description:
      "Sigue los vínculos documentados entre personas y organizaciones. Cada persona es un círculo con anillo y punto según su banda de conducta propia; las organizaciones, fichas ocres. Los vínculos activos son continuos y los finalizados o disputados, discontinuos; la exposición de entorno solo se detalla en el panel.",
  },
  counts: {
    summary: (counts: ArtifactCounts) =>
      `${formatCount(counts.persons, "persona", "personas")} · ${formatCount(
        counts.organizations,
        "organización",
        "organizaciones",
      )} · ${formatCount(counts.relationships, "vínculo", "vínculos")}`,
    casesNote: (cases: number) =>
      cases === 1
        ? "El caso no es un nodo del grafo: se abre desde su ficha o el buscador."
        : `Los ${formatNumber(cases)} casos no son nodos del grafo: se abren desde sus fichas o el buscador.`,
  },
  loading: {
    status: "Cargando el explorador…",
    detail: "Preparando el grafo, los perfiles y el buscador.",
  },
  error: {
    title: "No se pudieron cargar los datos del explorador",
    description:
      "No fue posible leer los artefactos del dataset. Vuelve a intentarlo; si el problema continúa, revisa que la build de datos esté disponible.",
    detailLabel: "Detalle técnico",
    retry: "Reintentar",
  },
  controls: {
    show: "Filtros y búsqueda",
    hide: "Ocultar filtros y búsqueda",
    label: "Búsqueda y filtros",
  },
  view: {
    label: "Vista del explorador",
    graph: "Grafo",
    directory: "Directorio",
  },
  search: {
    heading: "Búsqueda",
    label: "Buscar persona, organización o caso",
    placeholder: "Buscar nombre, alias o caso…",
    clear: "Limpiar búsqueda",
    help: "Busca por nombre, alias, cargo o código de caso.",
    resultsLabel: "Resultados de búsqueda",
    searching: "Buscando…",
    empty: (query: string) =>
      `Sin resultados para «${query}». Prueba con otro nombre, alias o cargo.`,
    keyboardHint: "Usa ↑ y ↓ para recorrer los resultados, Enter para abrir y Escape para limpiar.",
    kindLabel: {
      person: "Persona",
      organization: "Organización",
      case: "Caso",
    } satisfies Record<SearchEntryKind, string>,
  },
  filters: {
    heading: "Filtros",
    clear: "Limpiar filtros",
    kindsLegend: "Tipo de entidad",
    persons: "Personas",
    organizations: "Organizaciones",
    familiesLegend: "Familias de relación",
    familyNote: "Al desactivar familias se ocultan los nodos que quedan sin vínculos visibles.",
    bandLegend: "Banda de conducta propia",
    bandAll: "Todas",
    bandNote:
      "Con una banda activa solo se muestran personas; las organizaciones no tienen banda propia.",
    hideIsolated: "Ocultar nodos sin vínculos",
    hideIsolatedHelp: (count: number) =>
      count === 0
        ? "El dataset no tiene nodos sin vínculos."
        : `Excluye ${formatCount(count, "nodo", "nodos")} sin ningún vínculo en el dataset.`,
    counterLabel: "Nodos y aristas visibles",
    counts: (nodes: number, edges: number) =>
      `${formatCount(nodes, "nodo", "nodos")} · ${formatCount(edges, "arista", "aristas")}`,
    countsDetailFiltered: (totalNodes: number, totalEdges: number) =>
      `de ${formatCount(totalNodes, "nodo", "nodos")} y ${formatCount(
        totalEdges,
        "vínculo",
        "vínculos",
      )} en el dataset`,
    countsDetailFocus: (filteredNodes: number, filteredEdges: number) =>
      `Foco de 1 salto · ${formatCount(filteredNodes, "nodo", "nodos")} y ${formatCount(
        filteredEdges,
        "vínculo",
        "vínculos",
      )} filtrados`,
  },
  empty: {
    title: "Sin resultados con estos filtros",
    description:
      "Ningún nodo cumple la combinación de filtros seleccionada. Amplía los tipos de entidad, las familias de relación o la banda de conducta propia.",
  },
  directory: {
    regionLabel: "Directorio de personas y organizaciones",
    tableCaption: "Directorio de personas y organizaciones visibles",
    cardsLabel: "Directorio de personas y organizaciones visibles",
    summary: (count: number, sortLabel: string, direction: DirectorySortDirection) =>
      `${formatCount(count, "nodo visible", "nodos visibles")} · ${
        count === 1 ? "ordenado" : "ordenados"
      } por ${sortLabel} (${direction === "asc" ? "ascendente" : "descendente"})`,
    sortLabels: {
      name: "nombre",
      own: "conducta propia",
      degree: "vínculos",
      jurisdiction: "jurisdicción",
    } satisfies Record<DirectorySortKey, string>,
    columns: {
      name: "Nombre",
      kind: "Tipo",
      jurisdiction: "Jurisdicción",
      own: "Conducta propia",
      exposure: "Exposición de entorno",
      degree: "Vínculos",
      action: "Ficha",
    },
    ownMissingOrganization: "Sin índice propio",
    ownMissingPerson: "Sin perfil",
    exposureNotApplicable: "No aplica",
    selected: "Seleccionado",
    viewSheet: "Ver ficha",
    viewSheetLabel: (name: string) => `Ver ficha de ${name}`,
    sortLabel: "Ordenar por",
    sortOptionLabels: {
      name: "Nombre",
      own: "Conducta propia",
      degree: "Vínculos",
      jurisdiction: "Jurisdicción",
    } satisfies Record<DirectorySortKey, string>,
    sortDirection: {
      asc: "Ascendente",
      desc: "Descendente",
    } satisfies Record<DirectorySortDirection, string>,
    toggleDirectionLabel: (current: DirectorySortDirection) =>
      current === "asc"
        ? "Orden ascendente. Cambiar a descendente"
        : "Orden descendente. Cambiar a ascendente",
    pagination: {
      label: "Paginación del directorio",
      previous: "Anterior",
      next: "Siguiente",
      range: (from: number, to: number, total: number) =>
        `Mostrando ${formatNumber(from)}–${formatNumber(to)} de ${formatNumber(total)}`,
      page: (page: number, pageCount: number) =>
        `Página ${formatNumber(page)} de ${formatNumber(pageCount)}`,
    },
    note: "La conducta propia y la exposición de entorno van de 0 a 100 y no son una probabilidad de corrupción. Las organizaciones no tienen índice propio en esta versión.",
  },
  graph: {
    regionLabel: "Grafo interactivo de vínculos",
    regionDescription:
      "Grafo de personas y organizaciones conectadas por vínculos documentados. Cada persona es un círculo con anillo y punto según su banda de conducta propia; las organizaciones son fichas ocres; los vínculos activos son líneas continuas y los finalizados o disputados, discontinuos. El buscador y la lista de resultados permiten seleccionar cualquier nodo sin usar el ratón.",
    canvasCaption: "Plano de vínculos",
    canvasNorth: "N",
    toolbarIdle: "Arrastra, acerca y selecciona un nodo",
    toolbarSelected: "Nodo seleccionado",
    toolbarFocus: "Foco de 1 salto activo",
    focus: "Enfocar red",
    exitFocus: "Salir del foco",
    recenter: "Reencuadrar vista",
    recenterShort: "Reencuadrar",
    hint: "Arrastra para mover · Rueda o pinza para acercar · Clic en un nodo para abrir su detalle",
    loading: "Iniciando el grafo…",
    failureUnsupported: {
      title: "El grafo interactivo no está disponible en este navegador",
      description:
        "No se pudo iniciar WebGL 2. Puedes seguir explorando con el buscador: selecciona una persona u organización para ver su información y abrir su ficha.",
    },
    failureError: {
      title: "No se pudo iniciar el grafo interactivo",
      description:
        "Ocurrió un problema al dibujar el grafo. Puedes usar el buscador para explorar o intentar iniciar el visor de nuevo.",
    },
    retry: "Reintentar grafo",
  },
  tooltip: {
    personMeta: (bandLabel: string, degree: string) => `Persona · ${bandLabel} · ${degree}`,
    organizationMeta: (degree: string) => `Organización · ${degree}`,
    edgeActive: "Línea continua",
    edgeDashed: "Línea discontinua",
    edgeMeta: (lineLabel: string, familyLabel: string, statusLabel: string, tierLabel: string) =>
      `${lineLabel} · ${familyLabel} · ${statusLabel} · ${tierLabel}`,
  },
  panel: {
    label: "Detalle del nodo",
    close: "Cerrar detalle",
    emptyTitle: "Selecciona un nodo o busca una persona…",
    emptyDescription:
      "Haz clic en un nodo del grafo o usa el buscador para ver su grado, sus vínculos y el enlace a su ficha completa.",
    emptyTips: [
      "El anillo y el punto de cada persona indican su banda de conducta propia; la exposición de entorno no cambia color ni tamaño.",
      "Las organizaciones son fichas ocres y no tienen índice propio en esta versión.",
      "Los vínculos continuos están activos; los discontinuos, finalizados o disputados. «Enfocar red» aísla el nodo y sus vecinos.",
    ],
    emptyDirectoryDescription:
      "Selecciona una fila del directorio o usa el buscador para ver su grado, sus vínculos y el enlace a su ficha completa.",
    emptyDirectoryTips: [
      "Ordena por nombre, conducta propia o vínculos; las organizaciones no tienen índice propio.",
      "La exposición de entorno no se ordena ni se usa como ranking.",
      "«Enfocar red» cambia a la vista Grafo y muestra solo el nodo seleccionado y sus vecinos.",
    ],
    typePerson: "Persona",
    typeOrganization: "Organización",
    jurisdiction: "Jurisdicción",
    degree: "Grado",
    identifier: "Identificador",
    organizationKind: "Tipo",
    organizationKindLoading: "Cargando…",
    organizationKindUnavailable: "No disponible",
    organizationNote:
      "Las organizaciones no tienen índice de conducta propia ni de exposición en esta versión. Su ficha reúne los casos, vínculos y fuentes documentados.",
    profileUnavailable:
      "No hay un perfil de conducta disponible para esta persona en el bootstrap.",
    ownAxis: "Conducta propia",
    exposureAxis: "Exposición de entorno",
    scoreSuffix: "/ 100",
    contributions: (count: number) =>
      formatCount(count, "aporte computable", "aportes computables"),
    excluded: (count: number) =>
      formatCount(count, "participación excluida", "participaciones excluidas"),
    dominantStatus: "Estado dominante",
    contextOnlyBadge: "Sin indicios propios / solo contexto",
    contextOnlyNote:
      "Su exposición de entorno proviene de vínculos documentados; no tiene participaciones propias que computen.",
    exposureNote:
      "La exposición de entorno no se codifica con color ni tamaño en el grafo; solo se muestra en este panel.",
    axesDisclaimer: "Los índices van de 0 a 100 y no son una probabilidad de corrupción.",
    viewFull: "Ver ficha completa",
    degreeValue: (degree: number) => formatCount(degree, "vínculo", "vínculos"),
  },
  legend: {
    heading: "Leyenda",
    show: "Mostrar leyenda",
    hide: "Ocultar leyenda",
    nodesGroup: "Nodos",
    person: "Persona",
    organization: "Organización",
    sizeNote: "El tamaño del nodo crece con su grado (nº de vínculos).",
    linksGroup: "Vínculos",
    activeLink: "Vínculo activo",
    inactiveLink: "Vínculo finalizado o disputado",
    bandsGroup: "Conducta propia",
    familiesGroup: "Familias de vínculos",
    statusNote:
      "Los vínculos finalizados o disputados se dibujan discontinuos; los activos, continuos.",
    exposureNote: "La exposición de entorno no cambia color ni tamaño de los nodos.",
  },
} as const;
