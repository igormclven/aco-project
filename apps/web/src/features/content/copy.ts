/**
 * Textos visibles de Metodología y Datos. Los valores numéricos y las tablas de
 * factores se interpolan desde `@aco/scoring` en los componentes para no
 * desincronizarse del motor.
 */

export const contentCopy = {
  methodology: {
    pageTitle: "Cómo leer la evidencia",
    eyebrow: "Metodología",
    title: "Cómo leer la evidencia",
    versionBadge: (version: string) => `Versión ${version}`,
    lede: (version: string) =>
      `Metodología de scoring ACO v${version}: dos ejes separados, reglas explícitas y trazabilidad hasta la fuente.`,
    introQuote:
      "ACO no calcula una probabilidad de corrupción. Calcula dos índices acotados, transparentes y explicables. Un número alto en exposición de entorno no significa que la persona sea corrupta: significa que su contexto documentado la acerca a casos o personas con conducta propia computable. Los dos ejes nunca se suman ni se presentan como una probabilidad.",
    frozenNote: (version: string) =>
      `Metodología congelada v${version}. Cualquier cambio de pesos, bandas o fórmula exige incrementar la versión.`,
    tocLabel: "Índice de la metodología",
    tocTitle: "En esta página",
    toc: [
      { id: "dos-ejes", label: "Dos ejes, nunca una probabilidad" },
      { id: "conducta-propia", label: "Conducta propia" },
      { id: "exposicion", label: "Exposición de entorno" },
      { id: "que-no-suma", label: "Qué no suma" },
      { id: "fuentes", label: "Fuentes y verificación" },
      { id: "limites", label: "Límites" },
    ],
    tocFooterVersion: (version: string) => `v${version} · congelada`,
    tocFooterDataCta: "Datos abiertos",
    tocFooterExplorerCta: "Explorar el grafo",
    sections: {
      dosEjes: {
        number: "01",
        title: "Dos ejes, nunca una probabilidad",
        p1: "ACO no calcula una probabilidad de corrupción. Calcula dos índices acotados (0–100), transparentes y explicables. Un número alto en exposición de entorno no significa que la persona sea corrupta: significa que su contexto documentado la acerca a casos o personas con conducta propia computable. Los dos ejes nunca se suman ni se presentan como una probabilidad.",
        p2: "Cada eje responde a una pregunta distinta y se calcula por separado:",
        axes: [
          {
            index: "01",
            eyebrow: "Eje de conducta",
            title: "Conducta propia",
            description:
              "Se construye solo con las participaciones propias de la persona en casos. Los vínculos, los señalamientos y los casos de otras personas nunca influyen en este eje.",
            note: "Hechos y procesos que involucran directamente a la persona.",
          },
          {
            index: "02",
            eyebrow: "Eje de entorno",
            title: "Exposición de entorno",
            description:
              "Mide el contexto documentado de una persona a un solo salto de relaciones con fuentes A/B. No es recursivo, no usa el eje de entorno de terceros y no altera la conducta propia.",
            note: "Cercanía documentada con personas con conducta propia computable; nunca una probabilidad.",
          },
        ],
        warningTitle: "Regla de lectura",
        warning:
          "Los dos ejes se calculan por separado, nunca se suman y nunca se presentan como una probabilidad. Una investigación o acusación no equivale a una condena; una absolución, archivo o revocatoria no suma.",
      },
      conductaPropia: {
        number: "02",
        title: "Conducta propia",
        intro:
          "Se construye con las participaciones de la persona en casos (Case.involvements). Los vínculos, los señalamientos y los casos de otras personas nunca influyen en este eje.",
        factorsHeading: "Factores por participación",
        factorsIntro:
          "Para cada participación I de la persona P en el caso C se multiplican cinco factores: estado legal, rol, gravedad, calidad de la fuente y vigencia.",
        statusTableCaption: "Pesos por estado legal de la participación",
        statusTableHeaders: ["Estado legal", "Factor"],
        rolesTableCaption: "Pesos por rol atribuido en la participación",
        rolesTableHeaders: ["Rol", "Factor"],
        severityTableCaption: "Pesos por gravedad del caso",
        severityTableHeaders: ["Gravedad", "Factor"],
        sourceTableCaption: "Peso por calidad de la fuente de la participación",
        sourceTableHeaders: ["Nivel de fuente", "Factor"],
        excludedNote:
          "Si el estado o la fuente tienen factor 0, la participación no computa: se incrementa excludedCount y no aparece en contributions. En datos válidos las participaciones no pueden sostenerse solo con fuentes C, pero el motor trata igualmente ese caso como aporte 0.",
        sourceNote:
          "La fuente de la participación es el mejor tier entre I.sourceIds: A (1,00), B (0,65) o C (0,00). Solo las fuentes A y B pueden computar.",
        recencyHeading: "Vigencia temporal",
        recencyAgeLabel: "Edad de la participación en años",
        recencyFormulaLabel: "Factor de vigencia",
        ageFormula: (days: string) =>
          `ageYears = max(0, (Date.parse(asOf + "T00:00:00Z") − Date.parse(I.statusDate + "T00:00:00Z")) / (1000 × 60 × 60 × 24 × ${days}))`,
        recencyFormula: (floor: string, range: string, halfLife: string) =>
          `recency = ${floor} + ${range} × 2^(−ageYears / ${halfLife})`,
        recencyFloorNote: (floor: string) =>
          `La vigencia tiene un piso asintótico de ${floor}: los hechos antiguos siguen contando, pero pesan menos que los recientes.`,
        formulasHeading: "Peso, tope y agregación saturante",
        round4Note:
          "round4(x) = Math.round(x * 10000) / 10000. Los factores se calculan en coma flotante y el peso individual se redondea con round4 antes de agregar.",
        weightFormulaLabel: "Peso individual de la participación",
        weightFormula: (cap: string) =>
          `rawWeight = status × role × severity × source × recency\nweight = round4(min(rawWeight, ${cap}))`,
        weightCapNote: (cap: string) =>
          `Cada peso individual está limitado a ${cap}: ninguna participación aislada puede aportar más que ese tope.`,
        aggregationText: "La agregación saturante de un conjunto de pesos w_i es:",
        aggregationFormula:
          "score(weights) = weights.length === 0 ? 0 : Math.round(100 × (1 − Π(1 − w_i)))",
        aggregationNote:
          "Cada aporte adicional suma menos que el anterior y el resultado siempre queda en 0..100. No se suman puntos linealmente.",
        orderingText:
          'Las contribuciones se ordenan por peso descendente y, en empate, por caseId ascendente. dominantStatus es el estado de la primera contribución, o "none" si no hay contribuciones computables. excludedCount cuenta las participaciones con estado o fuente de factor 0.',
        bandsHeading: "Bandas y umbrales",
        bandsTableCaption: "Bandas y rangos de conducta propia",
        bandsTableHeaders: ["Banda", "Rango", "Lectura"],
        examplesHeading: "Ejemplos de cálculo",
        examplesCaption: "Ejemplos de conducta propia con statusDate = asOf (vigencia 1,00)",
        examplesHeaders: ["Escenario", "Cálculo", "Peso", "Score", "Banda"],
        examples: {
          condenaScenario: "Condena firme, organizador, gravedad 5, fuente A, statusDate = asOf",
          condenaCalc: (
            cap: string,
            status: string,
            role: string,
            severity: string,
            source: string,
            recency: string,
          ) => `min(${cap}, ${status} × ${role} × ${severity} × ${source} × ${recency})`,
          sancionScenario: "Sanción firme, organizador, gravedad 4, fuente A, statusDate = asOf",
          sancionCalc: (
            cap: string,
            status: string,
            role: string,
            severity: string,
            source: string,
            recency: string,
          ) => `min(${cap}, ${status} × ${role} × ${severity} × ${source} × ${recency})`,
          acusacionScenario:
            "Acusación (charges), colaborador, gravedad 3, fuente B, statusDate = asOf",
          acusacionCalc: (
            status: string,
            role: string,
            severity: string,
            source: string,
            recency: string,
          ) => `${status} × ${role} × ${severity} × ${source} × ${recency}`,
          absolucionScenario: "Absolución firme",
          absolucionCalc: "status = 0 → excluida",
          excludedWeight: "—",
        },
      },
      exposicion: {
        number: "03",
        title: "Exposición de entorno",
        intro:
          "Mide el contexto documentado de una persona a un solo salto de relaciones con fuentes A/B. No es recursivo, no usa el eje de entorno de terceros y no altera conducta propia.",
        rulesTitle: "Reglas de cálculo",
        rule1:
          "P debe ser uno de los extremos de R (fromId o toId). El otro extremo debe ser otra persona (Q). Si el otro extremo es una organización, la relación no genera aporte para nadie. Si ambos extremos son personas, la relación puede generar un aporte para cada una evaluando la conducta propia del otro.",
        rule2: (a: string, b: string, c: string) =>
          `La fuente es el mejor tier entre R.sourceIds: A ${a} · B ${b} · C ${c}. Si es C, no hay aporte.`,
        rule3:
          "otherConduct = Q.ownConduct.score / 100. Si Q.ownConduct.score === 0, no hay aporte.",
        rule4: "El peso del tipo de relación se toma de la tabla siguiente (15 tipos).",
        rule5: (active: string, ended: string, disputed: string) =>
          `relationshipStatus (R.status): activa ${active} · finalizada ${ended} · disputada ${disputed}.`,
        rule6: (cap: string) =>
          `rawWeight = relationshipType × otherConduct × source × relationshipStatus; weight = round4(min(rawWeight, ${cap})).`,
        typeTableCaption: "Peso por tipo de relación persona–persona",
        typeTableHeaders: ["Tipo de vínculo", "Factor"],
        statusTableCaption: "Peso por estado del vínculo",
        statusTableHeaders: ["Estado del vínculo", "Factor"],
        resultsHeading: "Resultado y agregación",
        results: [
          "Cada aporte es una contribución con relationshipId, otherPersonId, relationshipType, relationshipStatus, sourceTier, otherScore, factors y weight. Solo se incluyen aportes con weight > 0.",
          "Las contribuciones se ordenan por weight descendente, luego relationshipId ascendente y luego otherPersonId ascendente.",
          "La puntuación usa la misma agregación saturante que conducta propia y queda en 0..100.",
        ],
        weightCapNote: (cap: string) =>
          `El tope por vínculo es ${cap}: un solo vínculo no puede aportar más que ese valor al eje de entorno.`,
        bandsTableCaption: "Bandas y rangos de exposición de entorno",
        bandsTableHeaders: ["Banda", "Rango", "Lectura"],
        exampleTitle: "Ejemplo: vínculo conyugal",
        exampleText: (values: {
          typeFactor: string;
          otherScore: string;
          otherConduct: string;
          sourceFactor: string;
          statusFactor: string;
          raw: string;
          cap: string;
          weight: string;
          score: string;
          bandLabel: string;
          bandKey: string;
        }) =>
          `P es cónyuge (spouse, activa, fuente A) de Q, cuya conducta propia es ${values.otherScore}. rawWeight = ${values.typeFactor} × ${values.otherConduct} × ${values.sourceFactor} × ${values.statusFactor} = ${values.raw} → tope ${values.cap} → contribución ${values.weight} → score ${values.score} → ${values.bandLabel} (banda ${values.bandKey}).`,
      },
      queNoSuma: {
        number: "04",
        title: "Qué no suma",
        intro: "Ningún atajo puede aumentar un eje sin evidencia computable:",
        items: [
          "Absoluciones firmes, archivos o sobreseimientos y revocatorias o anulaciones: su estado legal tiene factor 0 y la participación queda excluida de conducta propia.",
          "Fuentes de nivel C: no computan en ningún eje. En una participación o en un vínculo nunca producen aporte.",
          "Señalamientos no verificados (Signal): nunca cambian ningún eje, no son casos y no crean vínculos en el grafo. Provienen de fuentes de nivel C o no verificadas y se muestran en un bloque separado.",
          "Vínculos con organizaciones como contraparte: las organizaciones no tienen índice de conducta propio y la relación no genera exposición para la persona en el extremo opuesto.",
          "La exposición de entorno nunca modifica la conducta propia ni se combina con ella: los dos ejes se leen por separado.",
          "Los casos de otras personas y la exposición de terceros no influyen en la conducta propia; el cálculo de entorno es a un salto y no recursivo.",
        ],
        noteTitle: "Invariante de interfaz",
        note: "La UI debe distinguir de forma visible demo sintética, caso en curso, exoneración y señalamiento no verificado. Ningún señalamiento ni fuente C suma, aunque aparezca en la ficha.",
      },
      fuentes: {
        number: "05",
        title: "Fuentes y verificación",
        intro:
          "Todo registro del observatorio exige al menos una fuente (sourceIds no vacío). La calidad de la fuente se declara con un nivel A, B o C sujeto al tipo de fuente.",
        tiersTableCaption: "Niveles de fuente y significado",
        tiersTableHeaders: ["Nivel", "Significado"],
        rulesTitle: "Reglas de verificación",
        rules: [
          "Cada caso y cada participación exigen al menos una fuente de nivel A o B; un caso no puede sostenerse solo con fuentes C.",
          "Cada tipo de fuente tiene un nivel máximo de confiabilidad: una fuente no puede declarar un nivel mejor que el máximo de su tipo (sí puede degradarlo).",
          "Los señalamientos no verificados (fuentes C o sospechas) viven en signals/: se muestran en un bloque separado y nunca crean aristas ni puntúan.",
          "En producción, todos los registros exigen aprobación editorial humana (editorial.method: human) y confirmación de que solo se incluyen personas adultas (adultsOnlyConfirmed: true). El build falla si falta.",
          "La demo actual es sintética (dataset.synthetic: true) y todos sus registros usan editorial.method: synthetic. El modo sintético no permite mezclar registros humanos.",
          "La separación demo sintética / datos reales es estructural: metadato synthetic, banner permanente, validación y artefactos derivados. Los datos reales y la revisión humana quedan fuera de esta demo.",
        ],
      },
      limites: {
        number: "06",
        title: "Límites",
        intro: "Lo que este observatorio no hace es tan importante como lo que documenta.",
        items: [
          "ACO no calcula una probabilidad de corrupción ni un modelo predictivo. La conversación sobre probabilidad estadística queda explícitamente fuera del alcance de la v1.",
          "Los puntajes son índices acotados y explicables: se leen siempre junto a las fuentes y al contexto de cada ficha, nunca como veredictos.",
          "La demo pública actual usa datos sintéticos con jurisdicción ficticia XX; no contiene información sobre personas reales.",
          "Cambiar cualquier peso, umbral, fórmula, banda o regla de agregación exige una nueva versión semver de METHODOLOGY_VERSION, actualizar docs/methodology.md y nuevos tests dorados. manifest.json y profiles.json registran la versión usada en cada build.",
          "El flujo de respuesta, aportes y rectificación de personas y entidades queda fuera del MVP; se recomienda como requisito de entrada antes de publicar datos reales.",
        ],
        versionTitle: "Versión y reproducibilidad",
        versionText: (version: string) =>
          `Versión de metodología ${version} (METHODOLOGY_VERSION en @aco/scoring). La implementación es una función pura y determinista: no usa reloj, red, aleatoriedad ni estado global. La fecha de referencia es dataset.json → asOf y un build repetido con el mismo dataset produce exactamente los mismos puntajes.`,
      },
      readingGuide: {
        eyebrow: "Guía de lectura",
        title: "Cómo leer una ficha",
        description:
          "Cuatro pasos para interpretar cualquier ficha del observatorio sin confundir ejes, estados ni niveles de evidencia.",
        steps: [
          {
            title: "Lee los dos ejes por separado",
            text: "Conducta propia (petróleo) y exposición de entorno (ocre) son índices independientes. Nunca se suman ni se presentan como una probabilidad.",
          },
          {
            title: "Revisa las contribuciones",
            text: "Cada aporte enlaza su caso o vínculo, muestra el peso aplicado y permite abrir el desglose de factores. Los aportes se combinan con saturación, no se suman linealmente.",
          },
          {
            title: "Distingue estado global y participación",
            text: "El estado de un caso puede diferir del estado o rol de cada persona. Absoluciones firmes, archivos y revocatorias no suman al eje de conducta propia.",
          },
          {
            title: "Comprueba las fuentes",
            text: "Solo las fuentes de nivel A y B computan. Las fuentes C y los señalamientos no verificados no puntúan, no crean vínculos en el grafo y se muestran en un bloque separado.",
          },
        ],
      },
      closing: {
        eyebrow: "Seguir leyendo",
        title: "Metodología abierta, código auditable.",
        description:
          "Revisa el documento fuente en el repositorio o explora cómo se aplican estas reglas en los datos y las fichas del observatorio.",
        exploreCta: "Explorar el grafo",
        dataCta: "Datos abiertos",
        githubCta: "Ver metodología en GitHub",
      },
    },
  },
  data: {
    pageTitle: "Datos abiertos",
    eyebrow: "Datos abiertos",
    title: "Dataset, metodología y releases offline",
    lede: "El observatorio publica sus datos como JSON versionados y artefactos estáticos reproducibles. Esta página resume el build publicado, cómo reconstruirlo y bajo qué licencias se distribuye.",
    heroFactsTitle: "Ficha técnica",
    heroFacts: [
      { label: "Formato", value: "JSON versionados" },
      { label: "Distribución", value: "Sitio estático y offline" },
      { label: "Licencia de datos", value: "CC BY-SA 4.0" },
    ],
    summary: {
      eyebrow: "Resumen del build",
      title: "Estado del dataset",
      description: "Metadatos, versión de metodología y conteos del manifest publicado.",
      loading: "Cargando metadatos del dataset…",
      errorTitle: "No se pudo cargar la información del dataset",
      errorDescription:
        "No se pudieron cargar los metadatos del build. Comprueba tu conexión o vuelve a intentarlo.",
      retry: "Reintentar",
      syntheticBadge: "Dataset sintético de demostración",
      realBadge: "Dataset de datos reales",
      jurisdiction: (code: string) => `Jurisdicción ${code}`,
      asOfLabel: "Datos actualizados al",
      methodologyLabel: "Metodología",
      buildIdLabel: "buildId (SHA-256)",
      buildIdTitle: (full: string) => `buildId completo: ${full}`,
      schemaLabel: "Versión del esquema",
      schemaKeyLabel: "Esquema del manifest",
      schemaTechnicalLabel: (version: number) => `schemaVersion: ${version}`,
      countsLabel: "Conteos del dataset",
      descriptionLabel: "Descripción del dataset",
      counts: [
        { key: "persons", label: "Personas" },
        { key: "organizations", label: "Organizaciones" },
        { key: "cases", label: "Casos" },
        { key: "relationships", label: "Relaciones" },
        { key: "sources", label: "Fuentes" },
        { key: "signals", label: "Señalamientos" },
      ],
    },
    structure: {
      eyebrow: "Estructura",
      title: "Datos canónicos y artefactos derivados",
      canonicalTitle: "Dataset canónico",
      derivedTitle: "Artefactos derivados",
      p1: "El dataset se publica como JSON canónicos: un archivo por registro en dataset.json, persons/, organizations/, cases/, relationships/, sources/ y signals/. Cada registro es un objeto estricto validado contra su esquema.",
      p2: "El build de artefactos deriva manifest.json, graph.json, profiles.json, search-index.json, sources.json y las fichas de details/. El visor web consume exclusivamente esos artefactos estáticos: no importa el dataset canónico ni ejecuta scoring en runtime.",
      repoLinkSynthetic: "Ver dataset de demostración en GitHub",
      repoLinkReal: "Ver dataset público en GitHub",
      dataModelLink: "Contrato del modelo de datos",
      artifactsLink: "Contrato de artefactos",
    },
    rebuild: {
      eyebrow: "Reproducibilidad",
      title: "Reconstruir y verificar",
      description:
        "El build es determinista: el mismo dataset con la misma versión de metodología produce exactamente los mismos artefactos y el mismo buildId (SHA-256).",
      commandBlockLabel: "Comandos para reconstruir y verificar el proyecto",
      commands: "pnpm install\npnpm data:validate\npnpm build",
      steps: [
        {
          command: "pnpm install",
          text: "Instala las dependencias del monorepo.",
        },
        {
          command: "pnpm data:validate",
          text: "Valida esquema, referencias e integridad del dataset antes de construir.",
        },
        {
          command: "pnpm build",
          text: "Genera los artefactos de datos y compila el sitio estático.",
        },
      ],
      note: "Dos builds repetidos con la misma entrada producen los mismos bytes y el mismo buildId. Si cambia cualquier registro canónico o la versión de metodología, cambia el buildId.",
    },
    releases: {
      eyebrow: "Distribución",
      title: "Releases offline",
      description:
        "El sitio es estático y no necesita backend, login ni conexión en tiempo de ejecución. Cada release publica un HTML único que funciona offline y un ZIP con checksums para archivar y replicar el observatorio.",
      link: "Ver releases en GitHub",
      note: "Los archivos de cada release se publican como adjuntos de la release en GitHub; esta página no enlaza artefactos que aún no existan.",
    },
    licenses: {
      eyebrow: "Licencias",
      title: "Código abierto y datos abiertos",
      codeTitle: "Código",
      codeDescription: (license: string) =>
        `El código del observatorio se distribuye bajo ${license}.`,
      codeLink: "Ver LICENSE en GitHub",
      dataTitle: "Datos",
      dataDescription: (license: string) =>
        `Los datos originales del observatorio se distribuyen bajo ${license}.`,
      dataLink: "Ver DATA-LICENSE.md en GitHub",
      note: "Las fuentes externas enlazadas conservan sus propios derechos; las licencias del observatorio solo cubren su código y sus datos originales.",
    },
    limits: {
      eyebrow: "Límites y demo",
      title: "Dataset sintético, sin personas reales",
      syntheticText:
        "El dataset publicado en esta demo es sintético (synthetic: true): personas, organizaciones, casos, vínculos, fuentes y señalamientos son ficticios y no contienen información sobre personas reales. Cualquier parecido con personas o entidades reales es coincidencia. Los datos reales requieren revisión editorial humana registro a registro, aprobación de solo personas adultas y quedan fuera de esta demo.",
      realText:
        "Este build declara datos reales (synthetic: false): todos los registros deben contar con revisión editorial humana y confirmación de solo personas adultas. El trabajo editorial con datos reales queda fuera de la demo sintética pública.",
      methodologyCta: "Leer la metodología",
      explorerCta: "Explorar el grafo",
    },
  },
} as const;
