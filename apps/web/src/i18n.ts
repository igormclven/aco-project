import { APP_NAME, APP_TAGLINE } from "./config";

/**
 * Convención de textos: todos los textos visibles de la interfaz viven aquí.
 * Los componentes importan `copy` y nunca escriben literales de UI en JSX.
 * Para añadir un idioma, duplica el objeto bajo `messages` y exporta el locale activo.
 */
export const messages = {
  es: {
    meta: {
      title: `${APP_NAME} — ${APP_TAGLINE}`,
      description:
        "Observatorio ciudadano anticorrupción con datos abiertos: evidencia trazable, dos ejes separados de conducta y entorno, y un grafo estático y offline.",
    },
    app: {
      name: APP_NAME,
      tagline: APP_TAGLINE,
    },
    skipLink: "Saltar al contenido",
    nav: {
      label: "Navegación principal",
      openMenu: "Abrir menú",
      closeMenu: "Cerrar menú",
      items: {
        home: "Inicio",
        explorer: "Explorador",
        methodology: "Metodología",
        data: "Datos",
      },
    },
    demoBanner: {
      label: "Aviso sobre los datos",
      title: "Datos sintéticos",
      message: "Esta demo no contiene información sobre personas reales",
    },
    footer: {
      tagline:
        "Datos abiertos para entender el poder, seguir la evidencia y exigir rendición de cuentas.",
      licensesLabel: "Licencias",
      codeLicense: "Código: AGPL-3.0-only",
      dataLicense: "Datos: CC BY-SA 4.0",
      repository: "Repositorio en GitHub",
      guarantees: "Sin login · Sin rastreo · Estático y offline",
      note: "Sitio estático y replicable",
      projectLabel: "Proyecto",
    },
    common: {
      backHome: "Volver al inicio",
      explore: "Ir al explorador",
      readMethodology: "Leer metodología",
    },
    home: {
      hero: {
        eyebrow: "Observatorio anticorrupción · Investigación cívica",
        titleLead: "Corrupción, evidencia",
        titleAccent: "y conexiones.",
        lead: "Un observatorio cívico que ordena datos abiertos para mostrar qué casos están documentados, cómo se conectan personas y organizaciones, y qué fuentes respaldan cada afirmación. Sin atajos, sin probabilidades y sin señalamientos sin prueba.",
        primaryCta: "Explorar el grafo",
        secondaryCta: "Leer la metodología",
        figureLabel: "Esquema del grafo",
        figurePlate: "Lámina 01 · Lenguaje del grafo",
        figureCaption:
          "Personas y organizaciones conectadas por vínculos documentados. Los casos, las fuentes y los dos ejes de análisis viven en cada ficha.",
        motifLabel: "Ficha",
        legend: {
          person: "Persona",
          organization: "Organización",
          linkActive: "Vínculo activo",
          linkEnded: "Vínculo finalizado o disputado",
          familiesLabel: "Familias de vínculo",
          note: "El color indica la familia del vínculo; la línea discontinua, un vínculo finalizado o disputado.",
        },
      },
      axes: {
        eyebrow: "Cómo leer el observatorio",
        title: "Dos ejes separados. Nunca una probabilidad.",
        description:
          "La conducta propia de una persona y su exposición de entorno son dimensiones distintas. Se calculan por separado y se leen siempre junto a sus fuentes.",
        items: [
          {
            index: "01",
            title: "Conducta propia",
            description:
              "Casos, investigaciones y sanciones que involucran directamente a una persona. Cada registro enlaza a su fuente y distingue entre hechos verificados, procesos en curso y resoluciones favorables.",
            note: "Hechos y procesos que involucran directamente a la persona.",
          },
          {
            index: "02",
            title: "Exposición de entorno",
            description:
              "Vínculos documentados con personas, organizaciones y casos: cargos, sociedades, contratos o relaciones familiares cuando existe evidencia. Describe cercanía documentada, no sospecha ni culpabilidad.",
            note: "Vínculos documentados con el entorno de la persona.",
          },
        ],
        disclaimer:
          "Ningún eje es una probabilidad de corrupción. Una investigación o acusación no equivale a una condena; una absolución, archivo o revocatoria no suma.",
      },
      principles: {
        eyebrow: "Principios",
        title: "Reglas claras antes de mirar el grafo.",
        items: [
          {
            title: "Evidencia trazable",
            description:
              "Cada caso, vínculo y afirmación debe poder rastrearse hasta una fuente verificable. Lo no verificado se muestra aparte y no puntúa.",
          },
          {
            title: "Presunción de inocencia",
            description:
              "Las investigaciones y acusaciones en curso pesan poco y se etiquetan como tales. Las absoluciones, archivos y revocatorias suman cero.",
          },
          {
            title: "Estático y offline",
            description:
              "Sin login, sin rastreo y sin backend. El sitio y los datos se distribuyen como archivos replicables que se pueden revisar y archivar.",
          },
        ],
      },
      closing: {
        eyebrow: "Empieza a investigar",
        title: "El poder se entiende mejor cuando se conecta.",
        description:
          "Explora el grafo de personas, organizaciones y vínculos documentados; abre cada ficha para ver los dos ejes, los casos y las fuentes que sostienen cada dato. Sin login, sin rastreo y también sin conexión.",
        primaryCta: "Abrir el explorador",
        secondaryCta: "Entender la metodología",
      },
    },
    explorer: {
      eyebrow: "Explorador",
      title: "Grafo de personas, organizaciones, casos y fuentes",
      description:
        "Aquí vivirá el explorador del observatorio: un grafo navegable con filtros y búsqueda para seguir vínculos y evidencia. La conexión con el dataset se incorporará en una ola posterior.",
      placeholderTitle: "Explorador en preparación",
      placeholderDescription:
        "El área de visualización y sus controles se añadirán cuando el dataset y el motor de scoring estén conectados. Esta vista todavía no muestra datos.",
      methodologyCta: "Leer la metodología",
    },
    methodology: {
      eyebrow: "Metodología",
      title: "Cómo leer la evidencia",
      description:
        "Esta sección reunirá la explicación completa del modelo: los dos ejes de análisis, las reglas de scoring, el tratamiento de las fuentes y los límites del observatorio.",
      placeholderTitle: "Metodología en preparación",
      placeholderDescription:
        "La explicación metodológica completa se publicará en una próxima actualización. Esta demo no incluye todavía métricas ni resultados calculados.",
      plannedTitle: "Contenidos previstos",
      plannedItems: [
        "Diferencia entre conducta propia y exposición de entorno",
        "Reglas de puntuación, pesos y presunción de inocencia",
        "Criterios de fuentes, verificación y señalamientos no verificados",
        "Licencias, reproducibilidad y límites del dataset",
      ],
    },
    data: {
      eyebrow: "Datos abiertos",
      title: "Dataset y releases offline",
      description:
        "Aquí se publicarán los archivos JSON versionados, sus esquemas, licencias y descargas para usar el observatorio sin conexión. El acceso a los datos se habilitará cuando el pipeline esté conectado.",
      placeholderTitle: "Datos en preparación",
      placeholderDescription:
        "Todavía no hay descargas ni dataset público conectado a esta vista. El código del observatorio y sus licencias ya están disponibles en el repositorio.",
      repositoryCta: "Ver repositorio",
      methodologyCta: "Leer la metodología",
    },
    entities: {
      person: {
        eyebrow: "Persona",
        title: "Ficha de persona",
        description:
          "Aquí se mostrará la ficha de una persona del dataset: su conducta propia documentada, sus vínculos de entorno y las fuentes que respaldan cada registro.",
        identifierLabel: "Identificador solicitado",
        placeholderTitle: "Ficha en preparación",
        placeholderDescription:
          "El modelo de datos y las fichas individuales se conectarán en una ola posterior. Esta ruta es un marcador de posición y no contiene información sobre personas reales.",
      },
      organization: {
        eyebrow: "Organización",
        title: "Ficha de organización",
        description:
          "Aquí se mostrará la ficha de una organización: su relación con casos documentados, personas vinculadas y fuentes que respaldan cada conexión.",
        identifierLabel: "Identificador solicitado",
        placeholderTitle: "Ficha en preparación",
        placeholderDescription:
          "El modelo de datos y las fichas de organizaciones se conectarán en una ola posterior. Esta ruta es un marcador de posición y no contiene información sobre entidades reales.",
      },
      case: {
        eyebrow: "Caso",
        title: "Ficha de caso",
        description:
          "Aquí se reunirá un caso documentado: hechos, estado del proceso, personas y organizaciones vinculadas y fuentes citadas.",
        identifierLabel: "Código solicitado",
        placeholderTitle: "Ficha en preparación",
        placeholderDescription:
          "El modelo de datos y las fichas de caso se conectarán en una ola posterior. Esta ruta es un marcador de posición y no contiene información sobre casos reales.",
      },
      source: {
        eyebrow: "Fuente",
        title: "Ficha de fuente",
        description:
          "Aquí se mostrará el registro de una fuente: tipo, enlace original, fecha de consulta y los casos o vínculos que respalda.",
        identifierLabel: "Identificador solicitado",
        placeholderTitle: "Ficha en preparación",
        placeholderDescription:
          "El modelo de datos y las fichas de fuente se conectarán en una ola posterior. Esta ruta es un marcador de posición y todavía no carga fuentes reales.",
      },
    },
    notFound: {
      eyebrow: "Error 404",
      title: "Esta página no existe",
      description:
        "Puede que el enlace esté mal escrito o que la ruta todavía no esté disponible. Vuelve al inicio para seguir explorando el observatorio.",
      homeCta: "Volver al inicio",
      explorerCta: "Ir al explorador",
    },
  },
} as const;

export type Messages = (typeof messages)["es"];
export type Locale = keyof typeof messages;

/** Locale activo. Cambiar aquí cuando existan más traducciones. */
export const copy: Messages = messages.es;
