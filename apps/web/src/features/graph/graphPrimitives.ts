import type { EdgeLayer, FragmentLayer, SDFShape } from "sigma/rendering";
import { sdfCircle, sdfSquare } from "sigma/rendering";
import { GRAPH_CANVAS_COLORS, NODE_GLYPH, ORGANIZATION_COLORS } from "./palette";
import { LABEL_MARGIN } from "./viewState";

/** Constantes WebGL usadas al declarar atributos de capa (evitan tocar WebGL en tests). */
const GL_FLOAT = 0x1406;
const GL_UNSIGNED_BYTE = 0x1401;

/** Convierte un color hexadecimal `#rrggbb` a componentes 0-255. */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const value = Number.parseInt(clean, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Genera un literal `vec4(...)` GLSL a partir de un hexadecimal y un alfa. */
export function glslColor(hex: string, alpha = 1): string {
  const [r, g, b] = hexToRgb(hex);
  return `vec4(${(r / 255).toFixed(5)}, ${(g / 255).toFixed(5)}, ${(b / 255).toFixed(5)}, ${alpha.toFixed(3)})`;
}

function num(value: number): string {
  const text = value.toFixed(3).replace(/0+$/, "");
  return text.endsWith(".") ? `${text}0` : text;
}

/**
 * Capa base: papel elevado para personas y ocre claro para organizaciones.
 * Lee `kindCode` (0 persona, 1 organización) inyectado desde graphology.
 */
function buildPaperBaseLayer(): FragmentLayer {
  return {
    name: "paperBase",
    uniforms: [],
    attributes: [
      { name: "kindCode", size: 1, type: GL_FLOAT, source: "kindCode", defaultValue: 0 },
    ],
    glsl: /* glsl */ `
vec4 layer_paperBase(float v_kindCode) {
  vec3 paper = ${glslColor(GRAPH_CANVAS_COLORS.labelBackdrop)}.rgb;
  vec3 card = ${glslColor(ORGANIZATION_COLORS.fill)}.rgb;
  return vec4(mix(paper, card, step(0.5, v_kindCode)), 1.0);
}
`,
  };
}

/**
 * Capa de glifo v2:
 * - Persona: anillo exterior y punto interior en el color de su banda.
 * - Organización: borde ocre y regla interior centrada, tipo ficha editorial.
 * Los grosores se fijan en píxeles de pantalla (vía context.pixelToUV) con
 * mínimos/máximos en UV para que el glifo no desaparezca en nodos pequeños ni
 * engrose en los grandes.
 */
function buildGlyphLayer(): FragmentLayer {
  const g = NODE_GLYPH;
  return {
    name: "glyph",
    uniforms: [],
    attributes: [
      {
        name: "bandColor",
        size: 4,
        type: GL_UNSIGNED_BYTE,
        normalized: true,
        source: "color",
        defaultValue: "#8d998f",
      },
      { name: "kindCode", size: 1, type: GL_FLOAT, source: "kindCode", defaultValue: 0 },
    ],
    glsl: /* glsl */ `
vec4 layer_glyph(vec4 v_bandColor, float v_kindCode) {
  float inside = -context.sdf;
  float aa = context.aaWidth;
  float px = context.pixelToUV;
  bool isOrganization = v_kindCode > 0.5;

  // Persona: anillo + punto interior.
  float ringWidth = clamp(${num(g.ringWidthPx)} * px, ${num(g.ringWidthMinUV)}, ${num(g.ringWidthMaxUV)});
  float ringMask = 1.0 - smoothstep(ringWidth - aa, ringWidth + aa, inside);
  float dotRadius = clamp(${num(g.dotRadiusPx)} * px, ${num(g.dotRadiusMinUV)}, ${num(g.dotRadiusMaxUV)});
  float dotMask = 1.0 - smoothstep(dotRadius - aa, dotRadius + aa, length(context.uv));
  float personMask = max(ringMask, dotMask);

  // Organización: borde + regla horizontal interior (ficha).
  float borderWidth = clamp(${num(g.organizationBorderPx)} * px, ${num(g.organizationBorderMinUV)}, ${num(g.organizationBorderMaxUV)});
  float borderMask = 1.0 - smoothstep(borderWidth - aa, borderWidth + aa, inside);
  float ruleHalfThick = clamp(${num(g.organizationRuleHalfThicknessPx)} * px, ${num(g.organizationRuleMinUV)}, ${num(g.organizationRuleMaxUV)});
  vec2 q = vec2(max(abs(context.uv.x) - ${num(g.organizationRuleHalfLength)}, 0.0), context.uv.y);
  float ruleSdf = length(q) - ruleHalfThick;
  float ruleMask = 1.0 - smoothstep(-aa, aa, ruleSdf);
  float orgMask = max(borderMask, ruleMask);

  float mask = mix(personMask, orgMask, step(0.5, v_kindCode));
  vec3 personColor = v_bandColor.rgb;
  vec3 orgColor = ${glslColor(ORGANIZATION_COLORS.tick)}.rgb;
  vec3 color = mix(personColor, orgColor, isOrganization ? 1.0 : 0.0);
  return vec4(color, mask * v_bandColor.a);
}
`,
  };
}

/**
 * Capa de aristas v2. Usa `v_color` (color de familia; la opacidad se aplica
 * una sola vez al final del shader de Sigma). Con `dashSize`/`gapSize` ≈ 0
 * dibuja línea continua; si no, aplica un patrón discontinuo simétrico
 * anclado al centro de la arista, con extremos suavizados.
 *
 * Se implementa como capa propia (en vez de componer `layerPlain` +
 * `layerDashed`) porque `layerDashed` devuelve alfa 0 en los huecos y, al
 * componerse con `blendOver` sobre la capa plena, dejaría ver la línea sólida
 * inferior en lugar de recortarla.
 */
function buildEdgeLayer(): EdgeLayer {
  return {
    name: "v2",
    uniforms: [],
    attributes: [
      { name: "dashSize", size: 1, type: GL_FLOAT, source: "dashSize", defaultValue: 0 },
      { name: "gapSize", size: 1, type: GL_FLOAT, source: "gapSize", defaultValue: 0 },
    ],
    glsl: /* glsl */ `
vec4 layer_v2(EdgeContext ctx) {
  float pixelToWorld = u_correctionRatio / u_sizeRatio;
  float threshold = 0.1 * pixelToWorld;
  if (v_dashSize < threshold || v_gapSize < threshold) {
    return v_color;
  }
  float dashW = v_dashSize * pixelToWorld;
  float gapW = v_gapSize * pixelToWorld;
  float pattern = dashW + gapW;
  float visibleLength = ctx.distanceFromSource + ctx.distanceToTarget;
  float offset = ctx.distanceFromSource - 0.5 * visibleLength;
  // Centra un trazo en el punto medio de la arista para que el patrón sea simétrico.
  float phase = mod(offset + 0.5 * pattern, pattern);
  float distToDashCenter = abs(phase - 0.5 * pattern);
  float aa = max(ctx.aaWidth, 0.0001);
  float dashAlpha = 1.0 - smoothstep(0.5 * dashW - aa, 0.5 * dashW + aa, distToDashCenter);
  return vec4(v_color.rgb, v_color.a * dashAlpha);
}
`,
  };
}

/** Formas SDF: círculo para personas y cuadrado redondeado para organizaciones. */
export const GRAPH_NODE_SHAPES: readonly SDFShape[] = [
  sdfCircle(),
  sdfSquare({ cornerRadius: NODE_GLYPH.organizationCardRadius }),
];

/** Primitivas Sigma v2 del grafo del explorador. */
export const GRAPH_PRIMITIVES = {
  nodes: {
    shapes: GRAPH_NODE_SHAPES,
    variables: {
      kindCode: { type: "number" as const, default: 0 },
    },
    label: {
      margin: LABEL_MARGIN,
    },
    layers: [buildPaperBaseLayer(), buildGlyphLayer()],
  },
  edges: {
    variables: {
      dashSize: { type: "number" as const, default: 0 },
      gapSize: { type: "number" as const, default: 0 },
    },
    layers: [buildEdgeLayer()],
  },
};
