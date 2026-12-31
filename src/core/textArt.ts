/* TextArt vectorial de Enramada — rótulos y títulos como SVG puro.
 *
 * Módulo PURO y determinista (sin React, sin DOM, seguro en Node). Reutiliza
 * la biblioteca de estilos de Tropikal Studio: 18 presets con pilas de fuentes
 * seguras del sistema (sin fuentes externas ni red), relleno sólido o
 * degradado, contorno, bisel 2D, sombra, halo y extrusión falsa. El resultado
 * es un SVG con `<text>` real (editable y buscable), con escape XML estricto,
 * listo para `<img src>` vía data URL sin base64.
 *
 * `fontSize` se expresa en px del sistema de diseño de 1200 px de ancho; el
 * tamaño efectivo se escala con `width / 1200` para conservar la composición
 * al cambiar el ancho lógico del lienzo.
 */

import { cxPick, normLang, withCjkFonts, type Lang } from "./i18nLocal";
import { cxT } from "../i18n/cx";

export const TEXT_ART_VERSION = 1;
export const TEXT_ART_DESIGN_WIDTH = 1200;
export const TEXT_ART_MAX_CHARS = 160;
export const TEXT_ART_MAX_LINES = 4;
export const TEXT_ART_FONT_SIZE_MIN = 48;
export const TEXT_ART_FONT_SIZE_MAX = 220;
export const TEXT_ART_WIDTH_MIN = 600;
export const TEXT_ART_WIDTH_MAX = 1600;
export const TEXT_ART_WIDTH_DEFAULT = 1200;

/** Los 18 estilos vectoriales disponibles (mismos ids que Tropikal Studio). */
export const ENRAMADA_TEXT_ART_PRESET_IDS = [
  "hero",
  "neon",
  "aventura",
  "arcade",
  "claro",
  "oscuro",
  "comic",
  "elegante",
  "retro",
  "cuento",
  "bloque",
  "tropical",
  "infantil",
  "explorador",
  "marquesina",
  "menu",
  "creditos",
  "aviso",
] as const;

export type TextArtPresetId = (typeof ENRAMADA_TEXT_ART_PRESET_IDS)[number];
export type TextArtLocale = Lang;
export type TextArtAlign = "left" | "center" | "right";
export type TextArtSurface = "light" | "dark" | "any";
export type TextArtFontKey = "display" | "sans" | "serif" | "mono" | "rounded";

/** Overrides de color: el principal sustituye el relleno (o primera parada) y
 *  el secundario es la segunda parada del degradado o el acento del preset. */
export interface TextArtColors {
  primary?: string;
  secondary?: string;
}

/** Rótulo TextArt editable: lo justo para regenerar el SVG en cualquier sitio. */
export interface EnramadaTextArt {
  presetId: TextArtPresetId;
  /** Texto real (puede tener \n; tope 160 caracteres y 4 líneas). */
  text: string;
  locale: TextArtLocale;
  /** px en el sistema de diseño de 1200 de ancho (48..220). */
  fontSize: number;
  /** Ancho lógico del lienzo (600..1600, por defecto 1200). */
  width: number;
  /** Colores #rrggbb opcionales; los inválidos se ignoran. */
  colors: TextArtColors;
  align?: TextArtAlign;
}

/** Texto por defecto del rótulo según idioma. */
export const TEXT_ART_DEFAULT_TEXT: Record<string, string> = {
  es: "Mi gran aventura",
  en: "My great adventure",
  pt: "Minha grande aventura",
  fr: "Ma grande aventure",
  de: "Mein großes Abenteuer",
};

export function textArtDefaultText(locale: TextArtLocale | string = "es"): string {
  return cxT(normLang(locale), "Mi gran aventura", "My great adventure", "Minha grande aventura", "Ma grande aventure", "Mein großes Abenteuer");
}

export interface TextArtFill {
  from: string;
  to: string;
  /** Grados: 90 = arriba→abajo, 0 = izquierda→derecha. */
  angle?: number;
}

export interface TextArtShadow {
  color: string;
  dxEm: number;
  dyEm: number;
  opacity: number;
}

export interface TextArtExtrude {
  color: string;
  offsetEm: number;
  steps: number;
}

export interface TextArtGlow {
  color: string;
  widthEm: number;
  layers?: number;
}

export interface TextArtBevel {
  color: string;
  offsetEm: number;
  opacity?: number;
}

export interface TextArtPlate {
  fill: string;
  radiusEm: number;
  border?: string;
}

/** Definición completa de un preset (estilo + metadatos de galería). */
export interface TextArtPresetDef {
  id: TextArtPresetId;
  name: { es: string; en: string; pt: string; fr: string; de: string };
  description: { es: string; en: string; pt: string; fr: string; de: string };
  font: TextArtFontKey;
  weight: number;
  italic?: boolean;
  uppercase: boolean;
  letterSpacingEm: number;
  lineHeight: number;
  align: TextArtAlign;
  fill: string | TextArtFill;
  stroke?: string;
  strokeEm?: number;
  bevel?: TextArtBevel;
  shadow?: TextArtShadow;
  extrude?: TextArtExtrude;
  glow?: TextArtGlow;
  /** Placa opcional; claro, oscuro, etc. la traen para leerse en cualquier hub. */
  plate?: TextArtPlate;
  surface: TextArtSurface;
  /** Fondo recomendado para previsualizar y elegir contraste. */
  previewBg: string;
  baseFontSize: number;
  paddingEm: number;
}

export interface TextArtFontDef {
  /** Familias nombradas, de la preferida a la última (todas del sistema). */
  stack: readonly string[];
  generic: string;
  /** Ajuste de ancho medio respecto a la tabla de glifos. */
  widthFactor: number;
}

/** Pilas de fuentes seguras del sistema: sin webfonts ni peticiones de red. */
export const TEXT_ART_FONTS: Record<TextArtFontKey, TextArtFontDef> = {
  display: {
    stack: ['"Arial Black"', '"Segoe UI Black"', '"Segoe UI"', "Helvetica", "Arial"],
    generic: "sans-serif",
    widthFactor: 1.06,
  },
  sans: {
    stack: ['"Segoe UI"', '"Helvetica Neue"', "Arial", "Verdana"],
    generic: "sans-serif",
    widthFactor: 1,
  },
  serif: {
    stack: ["Georgia", '"Times New Roman"', "Times"],
    generic: "serif",
    widthFactor: 0.98,
  },
  mono: {
    stack: ["Consolas", '"Courier New"', "Courier"],
    generic: "monospace",
    widthFactor: 1,
  },
  rounded: {
    stack: ['"Trebuchet MS"', "Verdana", '"Segoe UI"'],
    generic: "sans-serif",
    widthFactor: 1.02,
  },
};

const L = (es: string, en: string, pt: string, fr: string, de: string): { es: string; en: string; pt: string; fr: string; de: string } => ({ es, en, pt, fr, de });

/* Definiciones internas: misma estética y parámetros que los presets de
 * Tropikal Studio, con descripciones bilingües para la galería. */
const PRESET_DEFS: readonly TextArtPresetDef[] = [
  {
    id: "hero",
    name: L("Héroe", "Hero", "Herói", "Héros", "Held"),
    description: L(
      "Titular dorado con bisel, contorno profundo y sombra 2D para portadas.",
      "Golden headline with bevel, deep outline and 2D shadow for covers.",
      "Título dourado com bisel, contorno profundo e sombra 2D para capas.",
      "Titre doré avec biseau, contour profond et ombre 2D pour couvertures.",
      "Goldene Überschrift mit Prägekante, tiefer Kontur und 2D-Schatten für Cover.",
    ),
    font: "display",
    weight: 900,
    uppercase: true,
    letterSpacingEm: 0.02,
    lineHeight: 1.14,
    align: "center",
    fill: { from: "#ffe08a", to: "#ff8a3d", angle: 100 },
    stroke: "#2a1402",
    strokeEm: 0.055,
    bevel: { color: "#fff6cf", offsetEm: 0.035, opacity: 0.9 },
    shadow: { color: "#000000", dxEm: 0.06, dyEm: 0.075, opacity: 0.35 },
    surface: "dark",
    previewBg: "#0b1020",
    baseFontSize: 104,
    paddingEm: 0.46,
  },
  {
    id: "neon",
    name: L("Neón", "Neon", "Neon", "Néon", "Neon"),
    description: L(
      "Tubo cian y magenta con halo por capas y contorno oscuro.",
      "Cyan and magenta tube with layered halo and dark outline.",
      "Tubo ciano e magenta com halo em camadas e contorno escuro.",
      "Tube cyan et magenta avec halo en couches et contour sombre.",
      "Cyan-magenta Leuchtrohr mit geschichtetem Halo und dunkler Kontur.",
    ),
    font: "display",
    weight: 800,
    uppercase: true,
    letterSpacingEm: 0.04,
    lineHeight: 1.14,
    align: "center",
    fill: { from: "#22d3ee", to: "#f472b6", angle: 90 },
    stroke: "#071a2b",
    strokeEm: 0.04,
    glow: { color: "#22d3ee", widthEm: 0.05, layers: 4 },
    surface: "dark",
    previewBg: "#050a14",
    baseFontSize: 104,
    paddingEm: 0.48,
  },
  {
    id: "aventura",
    name: L("Aventura", "Adventure", "Aventura", "Aventure", "Abenteuer"),
    description: L(
      "Serif cálida con perfil pergamino, contorno marrón y sombra seca.",
      "Warm serif with parchment profile, brown outline and dry shadow.",
      "Serifa quente com perfil pergaminho, contorno marrom e sombra seca.",
      "Serif chaleureuse au profil parchemin, contour brun et ombre sèche.",
      "Warme Serifenschrift mit Pergamentprofil, brauner Kontur und trockenem Schatten.",
    ),
    font: "serif",
    weight: 700,
    uppercase: false,
    letterSpacingEm: 0.015,
    lineHeight: 1.2,
    align: "center",
    fill: { from: "#f7e7b0", to: "#d9a441", angle: 95 },
    stroke: "#3b2412",
    strokeEm: 0.05,
    bevel: { color: "#fff6d8", offsetEm: 0.025, opacity: 0.8 },
    shadow: { color: "#1b120a", dxEm: 0.05, dyEm: 0.07, opacity: 0.4 },
    surface: "dark",
    previewBg: "#2a1c10",
    baseFontSize: 92,
    paddingEm: 0.46,
  },
  {
    id: "arcade",
    name: L("Arcade", "Arcade", "Arcade", "Arcade", "Arcade"),
    description: L(
      "Monoespaciada amarilla con contorno violeta y extrusión de fichas.",
      "Yellow monospace with violet outline and token-like extrusion.",
      "Monoespaçada amarela com contorno violeta e extrusão de fichas.",
      "Monospace jaune avec contour violet et extrusion façon jetons.",
      "Gelbe Monospace mit violetter Kontur und Extrusion wie Spielmarken.",
    ),
    font: "mono",
    weight: 700,
    uppercase: true,
    letterSpacingEm: 0.08,
    lineHeight: 1.12,
    align: "center",
    fill: "#ffe14d",
    stroke: "#21135c",
    strokeEm: 0.07,
    extrude: { color: "#7c3aed", offsetEm: 0.045, steps: 5 },
    glow: { color: "#38bdf8", widthEm: 0.025, layers: 2 },
    surface: "dark",
    previewBg: "#120a2a",
    baseFontSize: 86,
    paddingEm: 0.5,
  },
  {
    id: "claro",
    name: L("Claro", "Light", "Claro", "Clair", "Hell"),
    description: L(
      "Tinta oscura sobre placa crema, para hubs y fichas luminosas.",
      "Dark ink on a cream plate for bright hubs and cards.",
      "Tinta escura sobre placa creme, para hubs e fichas luminosas.",
      "Encre sombre sur plaque crème, pour hubs et fiches lumineuses.",
      "Dunkle Tinte auf cremefarbener Platte für helle Hubs und Karten.",
    ),
    font: "sans",
    weight: 700,
    uppercase: false,
    letterSpacingEm: 0.01,
    lineHeight: 1.18,
    align: "left",
    fill: "#1f2937",
    shadow: { color: "#0f172a", dxEm: 0.02, dyEm: 0.03, opacity: 0.16 },
    plate: { fill: "#fff8ec", radiusEm: 0.32, border: "#e8dcc3" },
    surface: "light",
    previewBg: "#fff8ec",
    baseFontSize: 84,
    paddingEm: 0.55,
  },
  {
    id: "oscuro",
    name: L("Oscuro", "Dark", "Escuro", "Sombre", "Dunkel"),
    description: L(
      "Texto marfil con halo azul sobre placa noche, sobrio y legible.",
      "Ivory text with a blue halo on a night plate, quiet and readable.",
      "Texto marfim com halo azul sobre placa noite, sóbrio e legível.",
      "Texte ivoire avec halo bleu sur plaque nuit, sobre et lisible.",
      "Elfenbeinfarbener Text mit blauem Halo auf Nachtplatte, schlicht und lesbar.",
    ),
    font: "sans",
    weight: 700,
    uppercase: false,
    letterSpacingEm: 0.015,
    lineHeight: 1.18,
    align: "left",
    fill: "#f8fafc",
    glow: { color: "#93c5fd", widthEm: 0.028, layers: 3 },
    plate: { fill: "#0b1220", radiusEm: 0.32, border: "#1e293b" },
    surface: "dark",
    previewBg: "#0b1220",
    baseFontSize: 84,
    paddingEm: 0.55,
  },
  {
    id: "comic",
    name: L("Cómic", "Comic", "Quadrinhos", "BD", "Comic"),
    description: L(
      "Amarillo a naranja con contorno grueso, bisel y sombra de viñeta.",
      "Yellow to orange with a thick outline, bevel and panel shadow.",
      "Amarelo a laranja com contorno grosso, bisel e sombra de vinheta.",
      "Jaune à orange avec contour épais, biseau et ombre de vignette.",
      "Gelb bis Orange mit dicker Kontur, Prägekante und Panel-Schatten.",
    ),
    font: "display",
    weight: 900,
    uppercase: true,
    letterSpacingEm: 0.015,
    lineHeight: 1.16,
    align: "center",
    fill: { from: "#ffd166", to: "#ff5a3c", angle: 90 },
    stroke: "#1a1033",
    strokeEm: 0.06,
    bevel: { color: "#ffe9a8", offsetEm: 0.03, opacity: 0.85 },
    shadow: { color: "#1a1033", dxEm: 0.05, dyEm: 0.07, opacity: 0.35 },
    surface: "dark",
    previewBg: "#1a1033",
    baseFontSize: 96,
    paddingEm: 0.46,
  },
  {
    id: "elegante",
    name: L("Elegante", "Elegant", "Elegante", "Élégant", "Elegant"),
    description: L(
      "Serif de trazo fino, oro antiguo y mucho espaciado para portadas.",
      "Thin serif, antique gold and wide tracking for covers.",
      "Serifa de traço fino, ouro antigo e muito espaçamento para capas.",
      "Serif fine, or antique et large interlignage pour couvertures.",
      "Feine Serifenschrift, Altgold und weite Laufweite für Cover.",
    ),
    font: "serif",
    weight: 600,
    uppercase: false,
    letterSpacingEm: 0.14,
    lineHeight: 1.22,
    align: "center",
    fill: { from: "#f7e7b0", to: "#c49a2c", angle: 95 },
    stroke: "#4a3405",
    strokeEm: 0.025,
    bevel: { color: "#fff8dc", offsetEm: 0.02, opacity: 0.7 },
    shadow: { color: "#000000", dxEm: 0.03, dyEm: 0.04, opacity: 0.3 },
    surface: "dark",
    previewBg: "#101418",
    baseFontSize: 82,
    paddingEm: 0.56,
  },
  {
    id: "retro",
    name: L("Retro", "Retro", "Retro", "Rétro", "Retro"),
    description: L(
      "Atardecer ochentero: degradado cálido, contorno ciruela y extrusión.",
      "Eighties sunset: warm gradient, plum outline and extrusion.",
      "Pôr do sol dos anos 80: degradê quente, contorno ameixa e extrusão.",
      "Coucher de soleil années 80 : dégradé chaud, contour prune et extrusion.",
      "Achtziger-Jahre-Sonnenuntergang: warmer Verlauf, Pflaumenkontur und Extrusion.",
    ),
    font: "display",
    weight: 800,
    uppercase: true,
    letterSpacingEm: 0.05,
    lineHeight: 1.14,
    align: "center",
    fill: { from: "#fde68a", to: "#f97316", angle: 90 },
    stroke: "#3b0764",
    strokeEm: 0.05,
    extrude: { color: "#7e22ce", offsetEm: 0.05, steps: 4 },
    shadow: { color: "#12061f", dxEm: 0.05, dyEm: 0.07, opacity: 0.3 },
    surface: "dark",
    previewBg: "#140b2e",
    baseFontSize: 96,
    paddingEm: 0.48,
  },
  {
    id: "cuento",
    name: L("Cuento", "Story", "Conto", "Conte", "Geschichte"),
    description: L(
      "Redondeada amable, crema y verde bosque con bisel suave.",
      "Friendly rounded letters, cream and forest green with a soft bevel.",
      "Arredondada amigável, creme e verde floresta com bisel suave.",
      "Arrondie chaleureuse, crème et vert forêt avec biseau doux.",
      "Freundlich rund, Creme und Waldgrün mit sanfter Prägekante.",
    ),
    font: "rounded",
    weight: 700,
    uppercase: false,
    letterSpacingEm: 0.01,
    lineHeight: 1.2,
    align: "center",
    fill: { from: "#fff7d6", to: "#fde68a", angle: 90 },
    stroke: "#3f6212",
    strokeEm: 0.055,
    bevel: { color: "#ffffff", offsetEm: 0.025, opacity: 0.8 },
    shadow: { color: "#14532d", dxEm: 0.045, dyEm: 0.06, opacity: 0.35 },
    surface: "dark",
    previewBg: "#1f3a14",
    baseFontSize: 90,
    paddingEm: 0.5,
  },
  {
    id: "bloque",
    name: L("Bloque", "Block", "Bloco", "Bloc", "Block"),
    description: L(
      "Impacto blanco con contorno noche y extrusión gris de cinco pasos.",
      "White impact with night outline and five-step grey extrusion.",
      "Impacto branco com contorno noite e extrusão cinza de cinco passos.",
      "Impact blanc avec contour nuit et extrusion grise en cinq étapes.",
      "Weißer Impact mit Nachtkontur und grauer Extrusion in fünf Schritten.",
    ),
    font: "display",
    weight: 900,
    uppercase: true,
    letterSpacingEm: 0.03,
    lineHeight: 1.1,
    align: "center",
    fill: "#f8fafc",
    stroke: "#0f172a",
    strokeEm: 0.05,
    extrude: { color: "#64748b", offsetEm: 0.05, steps: 5 },
    surface: "dark",
    previewBg: "#0f172a",
    baseFontSize: 100,
    paddingEm: 0.46,
  },
  {
    id: "tropical",
    name: L("Tropical", "Tropical", "Tropical", "Tropical", "Tropisch"),
    description: L(
      "Verde a turquesa con bisel de rocío, la voz de la marca.",
      "Green to turquoise with a dew bevel, the brand voice.",
      "Verde a turquesa com bisel de orvalho, a voz da marca.",
      "Vert à turquoise avec biseau de rosée, la voix de la marque.",
      "Grün bis Türkis mit Tau-Prägekante, die Stimme der Marke.",
    ),
    font: "display",
    weight: 800,
    uppercase: true,
    letterSpacingEm: 0.03,
    lineHeight: 1.15,
    align: "center",
    fill: { from: "#34d399", to: "#06b6d4", angle: 90 },
    stroke: "#052e2b",
    strokeEm: 0.05,
    bevel: { color: "#d1fae5", offsetEm: 0.03, opacity: 0.8 },
    shadow: { color: "#022c22", dxEm: 0.04, dyEm: 0.06, opacity: 0.4 },
    surface: "dark",
    previewBg: "#04211f",
    baseFontSize: 96,
    paddingEm: 0.47,
  },
  {
    id: "infantil",
    name: L("Infantil", "Kids", "Infantil", "Enfants", "Kinder"),
    description: L(
      "Letras redondeadas, rosa y sol sobre tarjeta ciruela para peques.",
      "Rounded letters, pink and sun on a plum card for little ones.",
      "Letras arredondadas, rosa e sol sobre cartão ameixa para crianças.",
      "Lettres arrondies, rose et soleil sur carte prune pour enfants.",
      "Runde Buchstaben, Rosé und Sonne auf Pflaumenkarte für Kinder.",
    ),
    font: "rounded",
    weight: 800,
    uppercase: false,
    letterSpacingEm: 0.008,
    lineHeight: 1.2,
    align: "center",
    fill: { from: "#ff8fab", to: "#ffd166", angle: 90 },
    stroke: "#4a1d3f",
    strokeEm: 0.065,
    bevel: { color: "#fff1f2", offsetEm: 0.03, opacity: 0.9 },
    shadow: { color: "#2e1065", dxEm: 0.04, dyEm: 0.06, opacity: 0.35 },
    plate: { fill: "#2e1065", radiusEm: 0.4, border: "#f472b6" },
    surface: "dark",
    previewBg: "#2e1065",
    baseFontSize: 92,
    paddingEm: 0.52,
  },
  {
    id: "explorador",
    name: L("Explorador", "Explorer", "Explorador", "Explorateur", "Entdecker"),
    description: L(
      "Tarjeta de expedición verde bosque con letras lima y contorno musgo.",
      "Forest-green expedition card with lime letters and moss outline.",
      "Cartão de expedição verde floresta com letras lima e contorno musgo.",
      "Carte d'expédition vert forêt avec lettres lime et contour mousse.",
      "Expeditionskarte in Waldgrün mit Limettenschrift und Mooskontur.",
    ),
    font: "display",
    weight: 800,
    uppercase: true,
    letterSpacingEm: 0.055,
    lineHeight: 1.16,
    align: "center",
    fill: { from: "#f7fee7", to: "#bef264", angle: 95 },
    stroke: "#14532d",
    strokeEm: 0.04,
    bevel: { color: "#ecfccb", offsetEm: 0.02, opacity: 0.7 },
    shadow: { color: "#052e16", dxEm: 0.04, dyEm: 0.055, opacity: 0.35 },
    plate: { fill: "#132a13", radiusEm: 0.3, border: "#84cc16" },
    surface: "dark",
    previewBg: "#132a13",
    baseFontSize: 92,
    paddingEm: 0.5,
  },
  {
    id: "marquesina",
    name: L("Marquesina", "Marquee", "Marquise", "Enseigne", "Leuchtschrift"),
    description: L(
      "Cartel de feria: amarillo y rojo con extrusión y halo de bombillas.",
      "Fairground sign: yellow and red with extrusion and a bulb-like halo.",
      "Letreiro de feira: amarelo e vermelho com extrusão e halo de lâmpadas.",
      "Enseigne de foire : jaune et rouge avec extrusion et halo d'ampoules.",
      "Jahrmarkt-Schild: Gelb und Rot mit Extrusion und Glühlampen-Halo.",
    ),
    font: "mono",
    weight: 700,
    uppercase: true,
    letterSpacingEm: 0.07,
    lineHeight: 1.12,
    align: "center",
    fill: "#fef08a",
    stroke: "#dc2626",
    strokeEm: 0.05,
    extrude: { color: "#7f1d1d", offsetEm: 0.04, steps: 4 },
    glow: { color: "#fbbf24", widthEm: 0.02, layers: 2 },
    plate: { fill: "#1c0a0a", radiusEm: 0.28, border: "#ef4444" },
    surface: "dark",
    previewBg: "#1c0a0a",
    baseFontSize: 86,
    paddingEm: 0.52,
  },
  {
    id: "menu",
    name: L("Menú", "Menu", "Menu", "Menu", "Menü"),
    description: L(
      "Placa clara y tinta verde azulada para menús y hubs de inicio.",
      "Light plate and teal ink for menus and hub screens.",
      "Placa clara e tinta verde azulada para menus e hubs de início.",
      "Plaque claire et encre bleu-vert pour menus et hubs d'accueil.",
      "Helle Platte und blaugrüne Tinte für Menüs und Start-Hubs.",
    ),
    font: "sans",
    weight: 700,
    uppercase: false,
    letterSpacingEm: 0.02,
    lineHeight: 1.18,
    align: "left",
    fill: "#0f766e",
    shadow: { color: "#134e4a", dxEm: 0.02, dyEm: 0.03, opacity: 0.18 },
    plate: { fill: "#f0fdfa", radiusEm: 0.32, border: "#14b8a6" },
    surface: "light",
    previewBg: "#f0fdfa",
    baseFontSize: 88,
    paddingEm: 0.56,
  },
  {
    id: "creditos",
    name: L("Créditos", "Credits", "Créditos", "Générique", "Abspann"),
    description: L(
      "Serif espaciada marfil sobre tarjeta noche para créditos y cierres.",
      "Spaced ivory serif on a night card for credits and endings.",
      "Serifa espaçada marfim sobre cartão noite para créditos e encerramentos.",
      "Serif espacée ivoire sur carte nuit pour génériques et finales.",
      "Weite elfenbeinfarbene Serifenschrift auf Nachtkarte für Abspänne und Schlüsse.",
    ),
    font: "serif",
    weight: 500,
    uppercase: false,
    letterSpacingEm: 0.09,
    lineHeight: 1.22,
    align: "center",
    fill: "#e2e8f0",
    shadow: { color: "#000000", dxEm: 0.015, dyEm: 0.025, opacity: 0.4 },
    plate: { fill: "#0b1220", radiusEm: 0.24, border: "#334155" },
    surface: "dark",
    previewBg: "#0b1220",
    baseFontSize: 82,
    paddingEm: 0.58,
  },
  {
    id: "aviso",
    name: L("Aviso", "Notice", "Aviso", "Avis", "Hinweis"),
    description: L(
      "Placa ámbar con tinta marrón y mayúsculas firmes para avisos.",
      "Amber plate with brown ink and firm uppercase for notices.",
      "Placa âmbar com tinta marrom e maiúsculas firmes para avisos.",
      "Plaque ambre avec encre brune et majuscules fermes pour avis.",
      "Bernsteinplatte mit brauner Tinte und kräftigen Versalien für Hinweise.",
    ),
    font: "sans",
    weight: 800,
    uppercase: true,
    letterSpacingEm: 0.045,
    lineHeight: 1.16,
    align: "center",
    fill: "#7c2d12",
    bevel: { color: "#ffffff", offsetEm: 0.015, opacity: 0.5 },
    shadow: { color: "#78350f", dxEm: 0.02, dyEm: 0.03, opacity: 0.2 },
    plate: { fill: "#fef3c7", radiusEm: 0.24, border: "#f59e0b" },
    surface: "light",
    previewBg: "#fef3c7",
    baseFontSize: 86,
    paddingEm: 0.52,
  },
];

/* ------------------------------------------------------------------ */
/* Catálogo público y utilidades de preset                             */
/* ------------------------------------------------------------------ */

/** Catálogo plano para la galería: id, nombre bilingüe y superficie. */
export const TEXT_ART_PRESETS: readonly {
  id: TextArtPresetId;
  name: { es: string; en: string; pt: string; fr: string; de: string };
  surface: TextArtSurface;
}[] = PRESET_DEFS.map((def) => ({
  id: def.id,
  name: { es: def.name.es, en: def.name.en, pt: def.name.pt, fr: def.name.fr, de: def.name.de },
  surface: def.surface,
}));

export function isTextArtPresetId(value: unknown): value is TextArtPresetId {
  return typeof value === "string" && (ENRAMADA_TEXT_ART_PRESET_IDS as readonly string[]).includes(value);
}

/** Definición completa del preset; cualquier id inválido cae a «hero». */
export function textArtPreset(id?: string | null): TextArtPresetDef {
  return PRESET_DEFS.find((def) => def.id === id) ?? PRESET_DEFS[0];
}

/** Etiqueta del preset en el idioma pedido (nunca vacía ni undefined). */
export function textArtPresetLabel(id: TextArtPresetId, lang: Lang | string = "es"): string {
  const def = textArtPreset(id);
  return cxPick<string>(def.name, normLang(lang));
}

/** Descripción multilingüe del preset (para tooltips y galería). */
export function textArtPresetDescription(id: TextArtPresetId | string, lang: Lang | string = "es"): string {
  const def = textArtPreset(id);
  return cxPick<string>(def.description, normLang(lang));
}

export function normalizeTextArtColor(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return undefined;
  let hex = match[1].toLowerCase();
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((part) => part + part)
      .join("");
  }
  return `#${hex}`;
}

/** Sanea overrides de color: sólo #rgb/#rrggbb (normalizados a #rrggbb). */
export function cleanTextArtColors(value: unknown): TextArtColors {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  const colors: TextArtColors = {};
  const primary = normalizeTextArtColor(record.primary);
  const secondary = normalizeTextArtColor(record.secondary);
  if (primary) colors.primary = primary;
  if (secondary) colors.secondary = secondary;
  return colors;
}

/** Colores que representan al preset en los selectores de tema. */
export function textArtPresetColors(id?: string | null): { primary: string; secondary: string } {
  const preset = textArtPreset(id);
  const primary = typeof preset.fill === "string" ? preset.fill : preset.fill.from;
  let secondary: string;
  if (typeof preset.fill !== "string") secondary = preset.fill.to;
  else if (preset.plate) secondary = preset.plate.fill;
  else if (preset.extrude) secondary = preset.extrude.color;
  else if (preset.glow) secondary = preset.glow.color;
  else if (preset.stroke) secondary = preset.stroke;
  else if (preset.shadow) secondary = preset.shadow.color;
  else if (preset.bevel) secondary = preset.bevel.color;
  else secondary = primary;
  return { primary, secondary };
}

/**
 * Copia el preset con los overrides de tema aplicados. El principal sustituye
 * el relleno (o la primera parada del degradado); el secundario es la segunda
 * parada y, en presets sólidos, el acento: placa, extrusión, halo, contorno,
 * sombra o bisel, por ese orden. Colores inválidos se ignoran sin romper.
 */
export function resolveTextArtPreset(
  preset: TextArtPresetDef,
  colors?: TextArtColors | null,
): TextArtPresetDef {
  const primary = normalizeTextArtColor(colors?.primary);
  const secondary = normalizeTextArtColor(colors?.secondary);
  if (!primary && !secondary) return preset;

  if (typeof preset.fill !== "string") {
    return {
      ...preset,
      fill: {
        ...preset.fill,
        from: primary ?? normalizeTextArtColor(preset.fill.from) ?? preset.fill.from,
        to: secondary ?? normalizeTextArtColor(preset.fill.to) ?? preset.fill.to,
      },
    };
  }

  const next: TextArtPresetDef = { ...preset };
  if (primary) next.fill = primary;
  if (secondary) {
    if (next.plate) next.plate = { ...next.plate, fill: secondary };
    else if (next.extrude) next.extrude = { ...next.extrude, color: secondary };
    else if (next.glow) next.glow = { ...next.glow, color: secondary };
    else if (next.stroke) next.stroke = secondary;
    else if (next.shadow) next.shadow = { ...next.shadow, color: secondary };
    else if (next.bevel) next.bevel = { ...next.bevel, color: secondary };
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* Utilidades numéricas, XML y hash determinista                       */
/* ------------------------------------------------------------------ */

function numberOr(value: unknown, fallback: number): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : fallback;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return Math.min(max, Math.max(min, numberOr(value, fallback)));
}

function round(value: number, digits = 2): number {
  const safe = Number.isFinite(value) ? value : 0;
  const factor = 10 ** digits;
  return Math.round(safe * factor) / factor;
}

function fmt(value: number, digits = 2): string {
  const rounded = round(value, digits);
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

/** XML estricto: ni el texto ni las familias pueden cerrar una etiqueta. */
function escXml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Hash FNV-1a corto y estable: ids de degradado deterministas. */
function shortHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function normalizeAlign(value: unknown, fallback: TextArtAlign): TextArtAlign {
  return value === "left" || value === "center" || value === "right" ? value : fallback;
}

/** Quita sustitutos sueltos (XML inválido) sin tocar emojis bien formados. */
function stripLoneSurrogates(value: string): string {
  return value.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
}

/* ------------------------------------------------------------------ */
/* Texto: normalización, medida estimada y plegado determinista       */
/* ------------------------------------------------------------------ */

export interface TextArtTextNormalization {
  text: string;
  chars: number;
  truncated: boolean;
  lineBreaks: number;
}

/**
 * Normaliza saltos y espacios: acepta `\n`, `<br>` y el literal `\\n`, quita
 * controles/NBSP e invisibles, conserva acentos y signos, recorta a maxChars
 * (con «…») y a maxLines líneas. No pasa a mayúsculas (eso depende del preset).
 * Nunca lanza ni devuelve null.
 */
export function normalizeTextArtText(
  value: unknown,
  maxChars: number = TEXT_ART_MAX_CHARS,
  maxLines: number = TEXT_ART_MAX_LINES,
): TextArtTextNormalization {
  if (typeof value !== "string") return { text: "", chars: 0, truncated: false, lineBreaks: 0 };
  const limitChars = Math.round(clampNumber(maxChars, 8, 400, TEXT_ART_MAX_CHARS));
  const limitLines = Math.round(clampNumber(maxLines, 1, 8, TEXT_ART_MAX_LINES));
  const source = stripLoneSurrogates(value)
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/\u00ad/g, "")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/[ \t]+/g, " ");
  let lines = source
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  let truncated = false;

  if (lines.length > limitLines) {
    lines = lines.slice(0, limitLines);
    truncated = true;
  }

  let text = lines.join("\n");
  const chars = Array.from(text);
  if (chars.length > limitChars) {
    truncated = true;
    const cut = chars
      .slice(0, limitChars - 1)
      .join("")
      .trimEnd()
      .replace(/\n+$/g, "");
    text = `${cut}…`;
  } else if (truncated && !text.endsWith("…")) {
    /* Recorte de líneas: marcar con «…» si cabe; si no, recortar y marcar. */
    const withDots = `${text}…`;
    if (Array.from(withDots).length <= limitChars) {
      text = withDots;
    } else {
      const cut = Array.from(text)
        .slice(0, limitChars - 1)
        .join("")
        .trimEnd()
        .replace(/\n+$/g, "");
      text = `${cut}…`;
    }
  }

  return {
    text,
    chars: Array.from(text).length,
    truncated,
    lineBreaks: text ? text.split("\n").length - 1 : 0,
  };
}

/** Ancho de glifo aproximado (em) por familia: estable entre Node y navegador. */
function glyphWidthEm(ch: string, font: TextArtFontKey): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code === 0x20) return 0.3;
  if (code >= 0x0300 && code <= 0x036f) return 0;
  if (font === "mono") return 0.62;
  if ("iljI.,:;!|'`’".includes(ch)) return 0.27;
  if ("ftr()[]{}-".includes(ch)) return 0.36;
  if ("MWmw@%&".includes(ch)) return 0.9;
  if (ch >= "A" && ch <= "Z") return 0.68;
  if (ch >= "0" && ch <= "9") return 0.57;
  if (code > 0x2e80) return 1;
  if ("ÁÉÍÓÚÜÑáéíóúüñ".includes(ch)) return 0.62;
  return 0.53;
}

/** Ancho estimado de una línea en px (misma estimación en Node y navegador). */
export function measureTextArtLine(
  line: string,
  fontSize: number,
  font: TextArtFontKey = "sans",
  letterSpacingPx = 0,
): number {
  if (!line) return 0;
  const def = TEXT_ART_FONTS[font] ?? TEXT_ART_FONTS.sans;
  const chars = Array.from(line);
  let em = 0;
  for (const ch of chars) em += glyphWidthEm(ch, font);
  const size = numberOr(fontSize, 16);
  const spacing = numberOr(letterSpacingPx, 0);
  return round(em * size * def.widthFactor + spacing * Math.max(0, chars.length - 1), 2);
}

function ellipsizeLine(
  line: string,
  maxWidth: number,
  fontSize: number,
  font: TextArtFontKey,
  letterSpacingPx: number,
): string {
  const chars = Array.from(line.trimEnd());
  if (chars.length === 0) return "…";
  if (chars[chars.length - 1] === "…") return chars.join("");
  while (chars.length > 0) {
    const candidate = `${chars.join("").trimEnd()}…`;
    if (measureTextArtLine(candidate, fontSize, font, letterSpacingPx) <= maxWidth) return candidate;
    chars.pop();
  }
  return "…";
}

function breakWord(
  word: string,
  maxWidth: number,
  fontSize: number,
  font: TextArtFontKey,
  letterSpacingPx: number,
): string[] {
  if (measureTextArtLine(word, fontSize, font, letterSpacingPx) <= maxWidth) return [word];
  const chars = Array.from(word);
  const chunks: string[] = [];
  let start = 0;
  while (start < chars.length) {
    let best = 1;
    let end = start + 1;
    while (end <= chars.length) {
      const candidate = chars.slice(start, end).join("");
      if (measureTextArtLine(candidate, fontSize, font, letterSpacingPx) > maxWidth) break;
      best = end - start;
      end += 1;
    }
    chunks.push(chars.slice(start, start + best).join(""));
    start += best;
  }
  return chunks;
}

function wrapText(
  text: string,
  maxWidth: number,
  fontSize: number,
  font: TextArtFontKey,
  letterSpacingPx: number,
  maxLines: number,
): { lines: string[]; truncated: boolean } {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph.trim()) continue;
    let current = "";
    for (const word of paragraph.split(" ").filter(Boolean)) {
      const chunks = breakWord(word, maxWidth, fontSize, font, letterSpacingPx);
      if (chunks.length > 1) {
        if (current) {
          out.push(current);
          current = "";
        }
        for (let index = 0; index < chunks.length; index += 1) {
          if (index === chunks.length - 1) current = chunks[index];
          else out.push(chunks[index]);
        }
        continue;
      }
      const candidate = current ? `${current} ${chunks[0]}` : chunks[0];
      if (measureTextArtLine(candidate, fontSize, font, letterSpacingPx) <= maxWidth) {
        current = candidate;
      } else {
        if (current) out.push(current);
        current = chunks[0];
      }
    }
    if (current) out.push(current);
  }

  const limit = Math.max(1, Math.round(numberOr(maxLines, TEXT_ART_MAX_LINES)));
  let truncated = false;
  let lines = out.length ? out : [""];
  if (lines.length > limit) {
    lines = lines.slice(0, limit);
    truncated = true;
  }
  if (truncated) {
    const last = lines.length - 1;
    lines[last] = ellipsizeLine(lines[last], maxWidth, fontSize, font, letterSpacingPx);
  }
  return { lines, truncated };
}

/* ------------------------------------------------------------------ */
/* Layout, limpieza y API pública                                      */
/* ------------------------------------------------------------------ */

interface TextArtLayout {
  preset: TextArtPresetDef;
  locale: TextArtLocale;
  rawText: string;
  text: string;
  designFontSize: number;
  fontPx: number;
  width: number;
  height: number;
  align: TextArtAlign;
  lines: string[];
  truncated: boolean;
  letterSpacingPx: number;
  lineHeightPx: number;
  paddingX: number;
  paddingY: number;
  contentWidth: number;
  fontStack: string;
  fill: string;
  gradientSvg: string;
  plateFill: TextArtPlate | null;
  previewBg: string;
}

function gradientVector(angle: number): { x1: string; y1: string; x2: string; y2: string } {
  const radians = (((numberOr(angle, 90) % 360) + 360) % 360) * (Math.PI / 180);
  const dx = Math.cos(radians);
  const dy = Math.sin(radians);
  const pct = (value: number): string => `${fmt(round(value, 1), 1)}%`;
  return {
    x1: pct(50 - dx * 50),
    y1: pct(50 - dy * 50),
    x2: pct(50 + dx * 50),
    y2: pct(50 + dy * 50),
  };
}

/** Fuente interna de referencia para SVG «tight» (alta resolución intrínseca). */
export const TEXT_ART_TIGHT_FONT_PX = 240;

/** Opciones de render/medida: `tight` recorta el lienzo al contenido de una línea. */
export interface TextArtSvgOptions {
  /** Lienzo ajustado a una línea (placas de nexo): mismo aspecto a cualquier escala. */
  tight?: boolean;
}

/** Resuelve un ejemplar (aunque llegue sucio) a un layout finito y seguro. */
function layoutTextArt(input: EnramadaTextArt, opts?: TextArtSvgOptions): TextArtLayout {
  const tight = opts?.tight === true;
  const raw = (input && typeof input === "object" ? input : {}) as Partial<EnramadaTextArt>;
  const preset = resolveTextArtPreset(textArtPreset(raw.presetId), raw.colors);
  const locale: TextArtLocale = normLang(typeof raw.locale === "string" ? raw.locale : "es");
  let width = Math.round(
    clampNumber(raw.width, TEXT_ART_WIDTH_MIN, TEXT_ART_WIDTH_MAX, TEXT_ART_WIDTH_DEFAULT),
  );
  const designFontSize = round(
    clampNumber(raw.fontSize, TEXT_ART_FONT_SIZE_MIN, TEXT_ART_FONT_SIZE_MAX, preset.baseFontSize),
    2,
  );
  /* fontSize vive en el diseño de 1200 px: se escala con el ancho lógico. */
  const fontPx = tight ? TEXT_ART_TIGHT_FONT_PX : round(designFontSize * (width / TEXT_ART_DESIGN_WIDTH), 2);
  const normalized = normalizeTextArtText(raw.text, TEXT_ART_MAX_CHARS, TEXT_ART_MAX_LINES);
  const text = preset.uppercase ? normalized.text.toUpperCase() : normalized.text;
  const align = tight ? "center" : normalizeAlign(raw.align, preset.align);
  const letterSpacingPx = round(preset.letterSpacingEm * fontPx, 2);
  const lineHeightPx = round(fontPx * preset.lineHeight, 2);
  const paddingX = round(fontPx * preset.paddingEm, 2);
  const paddingY = round(fontPx * preset.paddingEm, 2);
  if (tight) {
    const lineW = Math.max(
      0,
      ...text.split("\n").map((line) => measureTextArtLine(line, fontPx, preset.font, letterSpacingPx)),
    );
    /* +2 px de margen anti-redondeo: wrapText nunca parte la línea. */
    width = Math.max(24, Math.ceil(lineW + paddingX * 2 + 2));
  }
  const maxWidth = round(Math.max(fontPx * 2, width - paddingX * 2), 2);
  const wrapped = wrapText(text, maxWidth, fontPx, preset.font, letterSpacingPx, TEXT_ART_MAX_LINES);
  const contentWidth = wrapped.lines.reduce(
    (widest, line) => Math.max(widest, measureTextArtLine(line, fontPx, preset.font, letterSpacingPx)),
    0,
  );
  const height = Math.round(
    Math.max(fontPx * 1.6, wrapped.lines.length * lineHeightPx + paddingY * 2),
  );

  let gradientSvg = "";
  let fill: string;
  if (typeof preset.fill === "string") {
    fill = normalizeTextArtColor(preset.fill) ?? "#ffffff";
  } else {
    const from = normalizeTextArtColor(preset.fill.from) ?? "#ffffff";
    const to = normalizeTextArtColor(preset.fill.to) ?? from;
    const angle = numberOr(preset.fill.angle, 90);
    const gradientId = `ta-${preset.id}-${shortHash(`${from}|${to}|${angle}`)}`;
    const vector = gradientVector(angle);
    gradientSvg =
      `<defs><linearGradient id="${gradientId}" x1="${vector.x1}" y1="${vector.y1}" x2="${vector.x2}" y2="${vector.y2}">` +
      `<stop offset="0%" stop-color="${from}"/>` +
      `<stop offset="100%" stop-color="${to}"/>` +
      `</linearGradient></defs>`;
    fill = `url(#${gradientId})`;
  }

  const fontDef = TEXT_ART_FONTS[preset.font] ?? TEXT_ART_FONTS.sans;
  const plateFill: TextArtPlate | null = preset.plate ? { ...preset.plate } : null;

  return {
    preset,
    locale,
    rawText: normalized.text,
    text,
    designFontSize,
    fontPx,
    width,
    height,
    align,
    lines: wrapped.lines,
    truncated: normalized.truncated || wrapped.truncated,
    letterSpacingPx,
    lineHeightPx,
    paddingX,
    paddingY,
    contentWidth: round(contentWidth, 2),
    fontStack: withCjkFonts([...fontDef.stack, fontDef.generic].join(", ")),
    fill,
    gradientSvg,
    plateFill,
    previewBg: plateFill?.fill ?? preset.previewBg,
  };
}

/**
 * Sanea una especificación guardada o recibida de fuera. Devuelve `undefined`
 * sólo si `raw` no es un objeto; dentro de un objeto tolera basura: preset
 * inválido → «hero», colores no hex ignorados, números acotados y texto
 * normalizado (160 caracteres / 4 líneas; si queda vacío usa el texto por
 * defecto del idioma). Nunca lanza.
 */
export function cleanEnramadaTextArt(raw: unknown): EnramadaTextArt | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const def = textArtPreset(typeof record.presetId === "string" ? record.presetId : undefined);
  const locale: TextArtLocale = normLang(typeof record.locale === "string" ? record.locale : "es");
  const normalized = normalizeTextArtText(record.text, TEXT_ART_MAX_CHARS, TEXT_ART_MAX_LINES);
  return {
    presetId: def.id,
    text: normalized.text || textArtDefaultText(locale),
    locale,
    fontSize: Math.round(
      clampNumber(record.fontSize, TEXT_ART_FONT_SIZE_MIN, TEXT_ART_FONT_SIZE_MAX, def.baseFontSize),
    ),
    width: Math.round(
      clampNumber(record.width, TEXT_ART_WIDTH_MIN, TEXT_ART_WIDTH_MAX, TEXT_ART_WIDTH_DEFAULT),
    ),
    colors: cleanTextArtColors(record.colors),
    align: normalizeAlign(record.align, def.align),
  };
}

/** Forma serializable estable de un TextArt (orden de claves fijo, sin basura). */
export function serializeEnramadaTextArt(art: EnramadaTextArt): Record<string, unknown> {
  return {
    presetId: art.presetId,
    text: art.text,
    locale: art.locale,
    fontSize: art.fontSize,
    width: art.width,
    colors: { ...art.colors },
    ...(art.align ? { align: art.align } : {}),
  };
}

/** Ejemplar por defecto (preset «hero», ancho 1200, tamaño base del preset). */
export function defaultEnramadaTextArt(text?: string, locale: TextArtLocale | Lang | string = "es"): EnramadaTextArt {
  const n = normLang(locale);
  const loc: TextArtLocale = n;
  const defText = textArtDefaultText(n);
  const def = textArtPreset("hero");
  const normalized = normalizeTextArtText(text ?? defText);
  return {
    presetId: "hero",
    text: normalized.text || defText,
    locale: loc,
    fontSize: def.baseFontSize,
    width: TEXT_ART_WIDTH_DEFAULT,
    colors: {},
    align: def.align,
  };
}

/**
 * SVG puro y determinista con el rótulo. Las capas van de atrás a delante:
 * placa opcional, sombra, extrusión, halo, contorno, bisel y relleno (sólido o
 * degradado). El texto sigue siendo `<text>` real (editable y buscable) y todo
 * valor dinámico pasa por escape XML; nunca devuelve NaN/undefined.
 */
export function textArtSvg(spec: EnramadaTextArt, opts?: TextArtSvgOptions): string {
  const layout = layoutTextArt(spec, opts);
  const preset = layout.preset;
  const width = layout.width;
  const height = layout.height;
  const anchor = layout.align === "left" ? "start" : layout.align === "right" ? "end" : "middle";
  const x =
    layout.align === "left"
      ? layout.paddingX
      : layout.align === "right"
        ? width - layout.paddingX
        : round(width / 2, 2);

  const fontAttrs =
    `font-family="${escXml(layout.fontStack)}" font-size="${fmt(layout.fontPx)}" ` +
    `font-weight="${fmt(preset.weight, 0)}"${preset.italic ? ' font-style="italic"' : ""} ` +
    `letter-spacing="${fmt(layout.letterSpacingPx)}" text-anchor="${anchor}"`;
  const layer = (y: number, dx: number, dy: number, attrs: string, content: string): string => {
    if (!content) return "";
    return `<text x="${fmt(x + dx)}" y="${fmt(y + dy)}" ${fontAttrs} ${attrs} aria-hidden="true">${escXml(
      content,
    )}</text>`;
  };

  const body: string[] = [];
  if (layout.plateFill) {
    const border = layout.plateFill.border
      ? ` stroke="${escXml(layout.plateFill.border)}" stroke-width="${fmt(layout.fontPx * 0.015)}"`
      : "";
    body.push(
      `<rect x="0.5" y="0.5" width="${fmt(width - 1)}" height="${fmt(height - 1)}" ` +
        `rx="${fmt(layout.fontPx * layout.plateFill.radiusEm)}" ` +
        `fill="${escXml(layout.plateFill.fill)}"${border}/>`,
    );
  }

  layout.lines.forEach((line, index) => {
    const baseline = round(layout.paddingY + layout.fontPx * 0.82 + index * layout.lineHeightPx, 2);
    if (preset.shadow) {
      const shadow = preset.shadow;
      body.push(
        layer(
          baseline,
          shadow.dxEm * layout.fontPx,
          shadow.dyEm * layout.fontPx,
          `fill="${escXml(shadow.color)}" fill-opacity="${fmt(shadow.opacity)}"`,
          line,
        ),
      );
    }
    if (preset.extrude) {
      const extrude = preset.extrude;
      const step = extrude.offsetEm * layout.fontPx;
      const steps = Math.min(12, Math.max(1, Math.round(numberOr(extrude.steps, 1))));
      for (let copy = steps; copy >= 1; copy -= 1) {
        body.push(
          layer(baseline, step * copy, step * copy, `fill="${escXml(extrude.color)}"`, line),
        );
      }
    }
    if (preset.glow) {
      const glow = preset.glow;
      const layers = Math.min(8, Math.max(1, Math.round(numberOr(glow.layers, 3))));
      for (let indexGlow = layers; indexGlow >= 1; indexGlow -= 1) {
        const widthGlow = (glow.widthEm * layout.fontPx * indexGlow) / layers;
        const opacity = round(0.45 * ((layers - indexGlow + 1) / layers), 2);
        body.push(
          layer(
            baseline,
            0,
            0,
            `fill="none" stroke="${escXml(glow.color)}" stroke-width="${fmt(widthGlow)}" ` +
              `stroke-opacity="${fmt(opacity)}" stroke-linejoin="round" stroke-linecap="round"`,
            line,
          ),
        );
      }
    }
    if (preset.stroke && preset.strokeEm) {
      body.push(
        layer(
          baseline,
          0,
          0,
          `fill="none" stroke="${escXml(preset.stroke)}" ` +
            `stroke-width="${fmt(preset.strokeEm * layout.fontPx * 2)}" ` +
            `stroke-linejoin="round" stroke-linecap="round"`,
          line,
        ),
      );
    }
    if (preset.bevel) {
      const bevel = preset.bevel;
      body.push(
        layer(
          baseline,
          -bevel.offsetEm * layout.fontPx,
          -bevel.offsetEm * layout.fontPx,
          `fill="${escXml(bevel.color)}" fill-opacity="${fmt(bevel.opacity ?? 0.8)}"`,
          line,
        ),
      );
    }
    body.push(layer(baseline, 0, 0, `fill="${escXml(layout.fill)}"`, line));
  });

  const label = layout.text ? layout.text.replace(/\n/g, " · ") : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(label)}" ` +
    `data-textart="${preset.id}" data-textart-version="${TEXT_ART_VERSION}">` +
    `<title>${escXml(label)}</title>${layout.gradientSvg}${body.join("")}</svg>`
  );
}

/** Data URL sin base64 lista para `<img src>` (decodifica al mismo SVG). */
export function textArtDataUrl(spec: EnramadaTextArt, opts?: TextArtSvgOptions): string {
  const encoded = encodeURIComponent(textArtSvg(spec, opts))
    .replace(/'/g, "%27")
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

export interface TextArtMeasure {
  presetId: TextArtPresetId;
  /** Ancho y alto finales del SVG en px. */
  width: number;
  height: number;
  /** Tamaño efectivo de fuente en el lienzo (diseño escalado a width). */
  fontSize: number;
  /** Tamaño de fuente en el sistema de diseño (48..220). */
  designFontSize: number;
  lines: string[];
  lineCount: number;
  chars: number;
  truncated: boolean;
  align: TextArtAlign;
  previewBg: string;
}

/** Medidas y líneas finales sin construir el SVG (útil para UI y colocación). */
export function textArtMeasure(spec: EnramadaTextArt, opts?: TextArtSvgOptions): TextArtMeasure {
  const layout = layoutTextArt(spec, opts);
  return {
    presetId: layout.preset.id,
    width: layout.width,
    height: layout.height,
    fontSize: layout.fontPx,
    designFontSize: layout.designFontSize,
    lines: [...layout.lines],
    lineCount: layout.lines.length,
    chars: Array.from(layout.text).length,
    truncated: layout.truncated,
    align: layout.align,
    previewBg: layout.previewBg,
  };
}

/** Fondo recomendado para previsualizar el rótulo (placa del preset o su bg). */
export function textArtPreviewBackground(spec: EnramadaTextArt): string {
  const raw = (spec && typeof spec === "object" ? spec : {}) as Partial<EnramadaTextArt>;
  const preset = resolveTextArtPreset(textArtPreset(raw.presetId), raw.colors);
  return preset.plate?.fill ?? preset.previewBg;
}
