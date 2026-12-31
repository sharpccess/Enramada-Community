/**
 * Tropikal Enramada — RECETAS CURADAS DE DISEÑO (núcleo puro).
 *
 * Cada receta (`DesignPreset`) es un conjunto coherente y vistoso de decisiones
 * de estilo para el auto-vestido de mapas creados por agentes: tema, fondo vivo,
 * disposición, separación, numeración, movimiento, bichos, estilos por nivel
 * (raíz / rama / hoja), familia de nexos, paleta de acentos, efecto y énfasis de
 * la raíz, efectos de revelado para hojas, intro, plantilla de Espectáculo y
 * duraciones de Timeline. Todos los valores son enums VÁLIDOS del modelo
 * (`model.ts`, `backdrops.ts`, `layout.ts`, `show.ts`) y colores de
 * `ENRAMADA_NODE_COLORS`.
 */
import { isEnramadaBackdrop, type EnramadaBackdrop } from "./backdrops";
import { cleanEnramadaSpacing, isEnramadaLayout, recolocar, type EnramadaLayout } from "./layout";
import type { ShowTemplate } from "./show";
import { cleanTimelineOverrides } from "./timeline";
import { isTrivialNode } from "./autoEffects";
import {
  cleanEmphasis,
  cleanEnramadaColor,
  cleanEnramadaIntro,
  cleanMotion,
  docToMap,
  isEnramadaEffect,
  isEnramadaLink,
  isEnramadaStyle,
  isEnramadaTheme,
  withDocMap,
  type EnramadaDoc,
  type EnramadaEffectId,
  type EnramadaEmphasis,
  type EnramadaLink,
  type EnramadaMap,
  type EnramadaMotion,
  type EnramadaNode,
  type EnramadaNodeStyle,
  type EnramadaThemeName,
} from "./model";

/** Nicho al que pertenece una receta (agrupa la galería «Nuevo» y elige plantilla base). */
export type DesignPresetNiche = "educativo" | "marketing" | "empresa" | "general";

/** Nichos en orden de presentación. */
export const DESIGN_PRESET_NICHES: readonly DesignPresetNiche[] = ["educativo", "marketing", "empresa", "general"] as const;

/** Receta curada de diseño para auto-vestir mapas de agentes. */
export interface DesignPreset {
  id: string;
  name: { es: string; en: string; pt: string; fr: string; de: string };
  description: { es: string; en: string; pt: string; fr: string; de: string };
  /** Nicho de la receta (etiquetas bilingües en `STRINGS.*.templates.niches`). */
  niche?: DesignPresetNiche;
  theme: EnramadaThemeName;
  backdrop: EnramadaBackdrop;
  layout: EnramadaLayout;
  spacing: number;
  numbering: boolean;
  motion: EnramadaMotion;
  critters: "off" | "vivo";
  styles: { root: EnramadaNodeStyle; branch: EnramadaNodeStyle; leaf: EnramadaNodeStyle };
  links: EnramadaLink[];
  colors: string[];
  rootColor?: string;
  rootEffect: EnramadaEffectId;
  rootEmphasis: EnramadaEmphasis;
  leafEffects: EnramadaEffectId[];
  intro: { ms: number; sound: boolean };
  showTemplate?: ShowTemplate;
  timeline?: { root: number; presenter: number };
}

const INTRO = { ms: 3200, sound: true } as const;
const TIMELINE = { root: 3600, presenter: 5200 } as const;

/** 8 recetas curadas (colores siempre de `ENRAMADA_NODE_COLORS`). */
export const DESIGN_PRESETS: readonly DesignPreset[] = [
  {
    id: "lanzamiento",
    niche: "marketing",
    name: { es: "Lanzamiento", en: "Launch", pt: "Lançamento", fr: "Lancement", de: "Launch" },
    description: {
      es: "Fiesta de producto: tema fiesta con plasma, ramas a la derecha y nexos eléctricos.",
      en: "Product party: fiesta theme with plasma, right branches and electric links.",
      pt: "Festa de produto: tema festa com plasma, ramos à direita e nexos elétricos.",
      fr: "Fête de produit : thème fête avec plasma, branches à droite et liens électriques.",
      de: "Produktparty: Party-Thema mit Plasma, Zweigen rechts und elektrischen Links.",
    },
    theme: "fiesta",
    backdrop: "plasma",
    layout: "right",
    spacing: 1.05,
    numbering: true,
    motion: "float",
    critters: "vivo",
    styles: { root: "medal", branch: "card", leaf: "pod" },
    links: ["bolt", "neon", "energy", "ribbon", "cable"],
    colors: ["#d6409f", "#f76b15", "#0090ff", "#ffb224", "#8e4ec6"],
    rootColor: "#d6409f",
    rootEffect: "confetti",
    rootEmphasis: "glow",
    leafEffects: ["confetti", "rocket", "holo", "dice", "cake"],
    intro: INTRO,
    showTemplate: "launch",
    timeline: TIMELINE,
  },
  {
    id: "clase",
    niche: "educativo",
    name: { es: "Clase", en: "Lesson", pt: "Aula", fr: "Cours", de: "Unterricht" },
    description: {
      es: "Aprendizaje sereno: bosque con aurora, nexos naturales y efectos que florecen.",
      en: "Calm learning: forest with aurora, natural links and blooming effects.",
      pt: "Aprendizagem serena: bosque com aurora, nexos naturais e efeitos que florescem.",
      fr: "Apprentissage serein : forêt avec aurore, liens naturels et effets qui éclosent.",
      de: "Ruhiges Lernen: Wald mit Polarlicht, natürlichen Links und aufblühenden Effekten.",
    },
    theme: "bosque",
    backdrop: "aurora",
    layout: "right",
    spacing: 1.1,
    numbering: true,
    motion: "pop",
    critters: "vivo",
    styles: { root: "medal", branch: "glass", leaf: "card" },
    links: ["trunk", "bark", "vine", "liana"],
    colors: ["#30a46c", "#12a594", "#ffb224", "#0090ff", "#8e4ec6"],
    rootColor: "#30a46c",
    rootEffect: "bloom",
    rootEmphasis: "glow",
    leafEffects: ["bloom", "seed", "butterfly", "relic", "holo"],
    intro: INTRO,
    showTemplate: "class",
    timeline: TIMELINE,
  },
  {
    id: "proyecto",
    niche: "general",
    name: { es: "Proyecto", en: "Project", pt: "Projeto", fr: "Projet", de: "Projekt" },
    description: {
      es: "Tecnología y ejecución: neón con rejilla, ramas a la derecha y nexos de cable y rayo.",
      en: "Tech and delivery: neon with grid, right branches and cable/bolt links.",
      pt: "Tecnologia e execução: neon com grade, ramos à direita e nexos de cabo e raio.",
      fr: "Technologie et exécution : néon quadrillé, branches à droite et liens câble et éclair.",
      de: "Technik und Umsetzung: Neon mit Raster, Zweige rechts und Kabel-/Blitz-Links.",
    },
    theme: "neon",
    backdrop: "grid",
    layout: "right",
    spacing: 1.05,
    numbering: true,
    motion: "float",
    critters: "off",
    styles: { root: "medal", branch: "glass", leaf: "card" },
    links: ["bolt", "neon", "energy", "cable", "chain"],
    colors: ["#0090ff", "#12a594", "#8e4ec6", "#f76b15", "#3e63dd"],
    rootColor: "#0090ff",
    rootEffect: "rocket",
    rootEmphasis: "glow",
    leafEffects: ["holo", "rocket", "teleport", "blast", "dice"],
    intro: INTRO,
    showTemplate: "pitch",
    timeline: TIMELINE,
  },
  {
    id: "ciencia",
    niche: "educativo",
    name: { es: "Ciencia", en: "Science", pt: "Ciência", fr: "Science", de: "Wissenschaft" },
    description: {
      es: "Exploración y descubrimiento: alien con campo de estrellas, ambos lados y nexos orgánicos.",
      en: "Exploration and discovery: alien with starfield, both sides and organic links.",
      pt: "Exploração e descoberta: alien com campo de estrelas, ambos os lados e nexos orgânicos.",
      fr: "Exploration et découverte : alien avec champ d'étoiles, deux côtés et liens organiques.",
      de: "Erkundung und Entdeckung: Alien mit Sternenfeld, beidseitig und organischen Links.",
    },
    theme: "alien",
    backdrop: "starfield",
    layout: "both",
    spacing: 1.1,
    numbering: true,
    motion: "float",
    critters: "vivo",
    styles: { root: "medal", branch: "glass", leaf: "bubble" },
    links: ["nerve", "spine", "coral", "energy", "tentacle"],
    colors: ["#12a594", "#3e63dd", "#8e4ec6", "#0090ff", "#30a46c"],
    rootColor: "#12a594",
    rootEffect: "portal",
    rootEmphasis: "glow",
    leafEffects: ["portal", "potion", "relic", "holo"],
    intro: INTRO,
    showTemplate: "story",
    timeline: TIMELINE,
  },
  {
    id: "negocio",
    niche: "empresa",
    name: { es: "Negocio", en: "Business", pt: "Negócio", fr: "Affaires", de: "Business" },
    description: {
      es: "Plan sobrio y claro: pizarra con rejilla, ramas a la derecha y nexos de estructura.",
      en: "Sober clear plan: slate with grid, right branches and structured links.",
      pt: "Plano sóbrio e claro: lousa com grade, ramos à direita e nexos de estrutura.",
      fr: "Plan sobre et clair : ardoise quadrillée, branches à droite et liens structurés.",
      de: "Klarer, nüchterner Plan: Schiefer mit Raster, Zweige rechts und Struktur-Links.",
    },
    theme: "prisma",
    backdrop: "aurora",
    layout: "right",
    spacing: 1.05,
    numbering: true,
    motion: "float",
    critters: "vivo",
    styles: { root: "medal", branch: "glass", leaf: "card" },
    links: ["neon", "ribbon", "cable", "energy", "bolt"],
    colors: ["#0090ff", "#8e4ec6", "#12a594", "#ffb224", "#f76b15"],
    rootColor: "#0090ff",
    rootEffect: "rocket",
    rootEmphasis: "glow",
    leafEffects: ["holo", "rocket", "gift", "relic", "dice"],
    intro: INTRO,
    showTemplate: "pitch",
    timeline: TIMELINE,
  },
  {
    id: "fiesta",
    niche: "general",
    name: { es: "Fiesta", en: "Party", pt: "Festa", fr: "Fête", de: "Party" },
    description: {
      es: "Celebración viva: fiesta con bokeh, ambos lados y efectos de dado, pastel y confeti.",
      en: "Lively celebration: fiesta with bokeh, both sides and dice/cake/confetti effects.",
      pt: "Celebração viva: festa com bokeh, ambos os lados e efeitos de dado, bolo e confete.",
      fr: "Célébration vive : fête avec bokeh, deux côtés et effets de dé, gâteau et confettis.",
      de: "Lebendige Feier: Party mit Bokeh, beidseitig und Effekten von Würfel, Torte und Konfetti.",
    },
    theme: "fiesta",
    backdrop: "bokeh",
    layout: "both",
    spacing: 1.1,
    numbering: true,
    motion: "float",
    critters: "vivo",
    styles: { root: "medal", branch: "bubble", leaf: "pod" },
    links: ["ribbon", "neon", "bolt", "energy"],
    colors: ["#d6409f", "#ffb224", "#0090ff", "#f76b15", "#8e4ec6", "#30a46c"],
    rootColor: "#d6409f",
    rootEffect: "confetti",
    rootEmphasis: "glow",
    leafEffects: ["dice", "cake", "confetti", "gift", "rocket"],
    intro: INTRO,
    showTemplate: "launch",
    timeline: TIMELINE,
  },
  {
    id: "halloween",
    niche: "general",
    name: { es: "Halloween", en: "Halloween", pt: "Halloween", fr: "Halloween", de: "Halloween" },
    description: {
      es: "Noche embrujada: mundo halloween con nebulosa, radial y efectos de calabaza y cripta.",
      en: "Haunted night: halloween world with nebula, radial layout and pumpkin/crypt effects.",
      pt: "Noite assombrada: mundo halloween com nebulosa, radial e efeitos de abóbora e cripta.",
      fr: "Nuit hantée : monde halloween avec nébuleuse, radial et effets de citrouille et crypte.",
      de: "Spuknacht: Halloween-Welt mit Nebel, radial und Effekten von Kürbis und Gruft.",
    },
    theme: "halloween",
    backdrop: "nebula",
    layout: "radial",
    spacing: 1.1,
    numbering: true,
    motion: "pulse",
    critters: "vivo",
    styles: { root: "medal", branch: "glass", leaf: "bubble" },
    links: ["tentacle", "liana", "bark", "vine", "spine"],
    colors: ["#f76b15", "#8e4ec6", "#ffb224", "#e5484d", "#30a46c"],
    rootColor: "#f76b15",
    rootEffect: "pumpkin",
    rootEmphasis: "glow",
    leafEffects: ["pumpkin", "crypt", "potion", "relic", "candle"],
    intro: INTRO,
    showTemplate: "story",
    timeline: TIMELINE,
  },
  {
    id: "navidad",
    niche: "general",
    name: { es: "Navidad", en: "Christmas", pt: "Natal", fr: "Noël", de: "Weihnachten" },
    description: {
      es: "Magia navideña: mundo navidad con aurora, ambos lados y efectos de regalo y cofre.",
      en: "Christmas magic: navidad world with aurora, both sides and gift/chest effects.",
      pt: "Magia natalina: mundo navidad com aurora, ambos os lados e efeitos de presente e baú.",
      fr: "Magie de Noël : monde Noël avec aurore, deux côtés et effets de cadeau et coffre.",
      de: "Weihnachtszauber: Weihnachtswelt mit Polarlicht, beidseitig und Effekten von Geschenk und Truhe.",
    },
    theme: "navidad",
    backdrop: "aurora",
    layout: "both",
    spacing: 1.05,
    numbering: true,
    motion: "float",
    critters: "vivo",
    styles: { root: "medal", branch: "card", leaf: "pod" },
    links: ["ribbon", "trunk", "liana", "neon"],
    colors: ["#e5484d", "#30a46c", "#ffb224", "#0090ff", "#8d8d86"],
    rootColor: "#e5484d",
    rootEffect: "gift",
    rootEmphasis: "glow",
    leafEffects: ["gift", "chest", "relic", "candle", "potion"],
    intro: INTRO,
    showTemplate: "story",
    timeline: TIMELINE,
  },
];

/** Busca una receta por id (insensible a mayúsculas y espacios); undefined si no existe. */
export function findDesignPreset(id: unknown): DesignPreset | undefined {
  if (typeof id !== "string") return undefined;
  const key = id.trim().toLowerCase();
  if (!key) return undefined;
  return DESIGN_PRESETS.find((p) => p.id === key);
}

/** Receta por defecto del auto-vestido (`proyecto`). */
export const DEFAULT_DESIGN_PRESET_ID = "proyecto";

/** Resuelve una receta a partir de su id O de un objeto `DesignPreset` (tolerante). */
function resolvePresetArg(preset: DesignPreset | string): DesignPreset | undefined {
  if (typeof preset === "string") return findDesignPreset(preset);
  if (preset && typeof preset === "object" && typeof preset.id === "string") return preset;
  return undefined;
}

/**
 * Sortea una receta de diseño para «Sorpréndeme» (puro y determinista dado
 * `rng`). `excludeIds` son los ids de recetas recientes (p. ej. la lista de
 * `enramada.surprise.recent`): se evitan mientras quede al menos una receta
 * disponible; si la lista los excluye todos, se sortea entre las 8 recetas.
 * Ignora entradas que no sean ids de receta (p. ej. claves antiguas
 * `tema|fondo`), sin distinguir mayúsculas ni espacios. `rng` por defecto
 * `Math.random`; inyectable (0 ⇒ primera disponible, ≈1 ⇒ última).
 */
export function pickSurprisePreset(
  excludeIds: readonly string[] = [],
  rng: () => number = Math.random,
): DesignPreset {
  const all = DESIGN_PRESETS;
  const excluded = new Set<string>();
  if (Array.isArray(excludeIds)) {
    for (const raw of excludeIds) {
      if (typeof raw !== "string") continue;
      const key = raw.trim().toLowerCase();
      if (key) excluded.add(key);
    }
  }
  const available = all.filter((p) => !excluded.has(p.id));
  const pool = available.length > 0 ? available : all;
  const rawRng = typeof rng === "function" ? rng() : Math.random();
  const r = typeof rawRng === "number" && Number.isFinite(rawRng) ? Math.min(0.999999999, Math.max(0, rawRng)) : 0;
  return pool[Math.min(pool.length - 1, Math.floor(r * pool.length))];
}

/* ------------------------------------------------------------------ */
/* Aplicar una receta a un documento (puro, determinista)              */
/* ------------------------------------------------------------------ */

/** Profundidad de cada nodo (raíz = 0; huérfanos/ciclos = 1). Tolerante. */
function presetDepths(nodes: readonly EnramadaNode[]): Map<string, number> {
  const byId = new Map<string, EnramadaNode>();
  for (const n of nodes) {
    if (n && typeof n.id === "string" && !byId.has(n.id)) byId.set(n.id, n);
  }
  const out = new Map<string, number>();
  for (const start of nodes) {
    if (!start || typeof start.id !== "string" || out.has(start.id)) continue;
    const chain: string[] = [];
    const seen = new Set<string>();
    let base = 0;
    let cur: EnramadaNode | undefined = start;
    while (cur) {
      if (out.has(cur.id)) {
        base = out.get(cur.id) as number;
        break;
      }
      const pid = cur.parentId;
      if (pid === null || pid === undefined) {
        out.set(cur.id, 0);
        base = 0;
        break;
      }
      const parent = byId.get(pid);
      if (seen.has(cur.id) || !parent || pid === cur.id) {
        out.set(cur.id, 1);
        base = 0;
        chain.pop();
        break;
      }
      seen.add(cur.id);
      chain.push(cur.id);
      cur = parent;
    }
    let d = base;
    for (let i = chain.length - 1; i >= 0; i--) {
      d += 1;
      out.set(chain[i], d);
    }
  }
  return out;
}

/**
 * Aplica una receta de diseño (`DesignPreset` o su id) sobre un documento
 * existente SIN mutarlo: tema, fondo vivo, disposición + separación
 * (`recolocar`), numeración, movimiento, bichos, estilos por nivel
 * (raíz/rama/hoja), nexos por rama, paleta de colores, efecto/énfasis de la
 * raíz, un efecto de hoja por rama, intro, Timeline (raíz + notas de ponente)
 * (sin tocar actos ni `show`: los actos solo los crea el usuario a mano).
 * Determinista; receta desconocida o documento inválido → devuelve el mismo documento.
 */
export function applyDesignPresetToDoc(
  doc: EnramadaDoc,
  preset: DesignPreset | string,
  opts?: { layout?: EnramadaLayout },
): EnramadaDoc {
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.nodes)) return doc;
  const p: DesignPreset | undefined = resolvePresetArg(preset);
  if (!p) return doc;

  const srcNodes = doc.nodes;
  const depths = presetDepths(srcNodes);
  const byId = new Map<string, EnramadaNode>();
  for (const n of srcNodes) if (n && typeof n.id === "string" && !byId.has(n.id)) byId.set(n.id, n);

  /* Rama (índice del ancestro de profundidad 1 en orden del documento). */
  const branchIndex = new Map<string, number>();
  let branchCount = 0;
  for (const n of srcNodes) {
    if (n && (depths.get(n.id) ?? 0) === 1 && !branchIndex.has(n.id)) branchIndex.set(n.id, branchCount++);
  }
  const branchOf = (node: EnramadaNode, depth: number): number => {
    if (depth <= 0) return 0;
    let cur: EnramadaNode | undefined = node;
    let guard = 0;
    while (cur && guard++ <= srcNodes.length) {
      if ((depths.get(cur.id) ?? 0) === 1) return branchIndex.get(cur.id) ?? 0;
      const pid: string | null | undefined = cur.parentId;
      cur = pid !== null && pid !== undefined ? byId.get(pid) : undefined;
    }
    return 0;
  };

  /* Valores saneados de la receta (todos los enums son válidos por contrato). */
  const colors = p.colors.map((c) => cleanEnramadaColor(c)).filter((c): c is string => typeof c === "string");
  const links = p.links.filter(isEnramadaLink);
  const styles: { root: EnramadaNodeStyle; branch: EnramadaNodeStyle; leaf: EnramadaNodeStyle } = {
    root: isEnramadaStyle(p.styles?.root) ? p.styles.root : "card",
    branch: isEnramadaStyle(p.styles?.branch) ? p.styles.branch : "card",
    leaf: isEnramadaStyle(p.styles?.leaf) ? p.styles.leaf : "card",
  };
  const rootColor = (p.rootColor ? cleanEnramadaColor(p.rootColor) : undefined) ?? colors[0];
  const rootEffect = isEnramadaEffect(p.rootEffect) ? p.rootEffect : undefined;
  const rootEmphasis = cleanEmphasis(p.rootEmphasis);
  const leafEffects = p.leafEffects.filter((e) => e !== "typewriter" && isEnramadaEffect(e));
  const layout: EnramadaLayout = opts && isEnramadaLayout(opts.layout)
    ? opts.layout
    : isEnramadaLayout(p.layout)
      ? p.layout
      : "right";
  const spacing = cleanEnramadaSpacing(p.spacing);
  const motion = cleanMotion(p.motion);
  const theme: EnramadaThemeName = isEnramadaTheme(p.theme) ? p.theme : doc.theme;
  const backdrop = isEnramadaBackdrop(p.backdrop) && p.backdrop !== "none" ? p.backdrop : undefined;

  /* Hijos por nodo (para elegir hojas reales al repartir efectos). */
  const childCount = new Map<string, number>();
  for (const n of srcNodes) {
    if (n && n.parentId != null) childCount.set(n.parentId, (childCount.get(n.parentId) ?? 0) + 1);
  }
  const linkCount = new Map<number, number>();
  const effectBranches = new Set<number>();

  const nodes: EnramadaNode[] = srcNodes.map((node) => {
    if (!node || typeof node !== "object") return node;
    const depth = depths.get(node.id) ?? 0;
    const b = branchOf(node, depth);
    const next: EnramadaNode = { ...node };
    next.style = depth === 0 ? styles.root : depth === 1 ? styles.branch : styles.leaf;
    if (depth === 0) {
      delete next.link;
      if (rootColor) next.color = rootColor;
      if (rootEffect) {
        next.effect = rootEffect;
        next.effectMs = 2200;
      }
      if (rootEmphasis) next.emphasis = rootEmphasis;
    } else if (depth === 1) {
      next.link = "trunk";
      if (colors.length > 0) next.color = colors[b % colors.length];
    } else {
      if (links.length > 0) {
        const k = linkCount.get(b) ?? 0;
        linkCount.set(b, k + 1);
        next.link = links[(b + k) % links.length];
      }
      if (!cleanEnramadaColor(node.color) && colors.length > 0) next.color = colors[b % colors.length];
      /* Un efecto de receta por rama, sólo en hojas sin efecto propio. */
      if (
        leafEffects.length > 0 &&
        !next.effect &&
        (childCount.get(node.id) ?? 0) === 0 &&
        !effectBranches.has(b) &&
        !isTrivialNode(node)
      ) {
        next.effect = leafEffects[b % leafEffects.length];
        next.effectMs = 2000;
        effectBranches.add(b);
      }
    }
    return next;
  });

  /* Documento base con tema/fondo/numeración/movimiento/bichos/intro. */
  const baseMap = docToMap(doc);
  const intro =
    p.intro && (typeof p.intro.ms === "number" || typeof p.intro.sound === "boolean")
      ? cleanEnramadaIntro({
          enabled: true,
          title: doc.meta?.title,
          ms: p.intro.ms,
          sound: p.intro.sound,
        })
      : undefined;
  const map: EnramadaMap = {
    ...baseMap,
    theme,
    motion: motion ?? baseMap.motion,
    ...(backdrop ? { backdrop } : {}),
    ...(p.numbering === true ? { numbering: true } : {}),
    critters: p.critters === "vivo" ? "vivo" : "off",
    nodes,
    ...(intro ? { intro } : {}),
  };
  let nextDoc = withDocMap(doc, map);

  /* Timeline de la receta: raíz + nodos con nota de ponente. */
  if (p.timeline) {
    const root = nodes.find((n) => n.parentId === null);
    const t: Record<string, number> = {};
    if (root && Number.isFinite(p.timeline.root)) t[root.id] = p.timeline.root;
    if (Number.isFinite(p.timeline.presenter)) {
      for (const n of nodes) if (n.id !== root?.id && n.presenterNote) t[n.id] = p.timeline.presenter;
    }
    const timeline = cleanTimelineOverrides(t);
    if (Object.keys(timeline).length > 0) nextDoc = { ...nextDoc, timeline };
  }

  /* Colocación determinista con la disposición y separación de la receta. */
  nextDoc = withDocMap(nextDoc, recolocar(docToMap(nextDoc), layout, { spacing }));

  return nextDoc;
}





























export function applyPresetLookToDoc(doc: EnramadaDoc, preset: DesignPreset | string): EnramadaDoc {
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.nodes)) return doc;
  const p: DesignPreset | undefined = resolvePresetArg(preset);
  if (!p) return doc;

  const srcNodes = doc.nodes;
  const depths = presetDepths(srcNodes);
  const byId = new Map<string, EnramadaNode>();
  for (const n of srcNodes) if (n && typeof n.id === "string" && !byId.has(n.id)) byId.set(n.id, n);

  /* Rama (índice del ancestro de profundidad 1 en orden del documento). */
  const branchIndex = new Map<string, number>();
  let branchCount = 0;
  for (const n of srcNodes) {
    if (n && (depths.get(n.id) ?? 0) === 1 && !branchIndex.has(n.id)) branchIndex.set(n.id, branchCount++);
  }
  const branchOf = (node: EnramadaNode, depth: number): number => {
    if (depth <= 0) return 0;
    let cur: EnramadaNode | undefined = node;
    let guard = 0;
    while (cur && guard++ <= srcNodes.length) {
      if ((depths.get(cur.id) ?? 0) === 1) return branchIndex.get(cur.id) ?? 0;
      const pid: string | null | undefined = cur.parentId;
      cur = pid !== null && pid !== undefined ? byId.get(pid) : undefined;
    }
    return 0;
  };

  /* Valores saneados de la receta. */
  const colors = p.colors.map((c) => cleanEnramadaColor(c)).filter((c): c is string => typeof c === "string");
  const links = p.links.filter(isEnramadaLink);
  const styles: { root: EnramadaNodeStyle; branch: EnramadaNodeStyle; leaf: EnramadaNodeStyle } = {
    root: isEnramadaStyle(p.styles?.root) ? p.styles.root : "card",
    branch: isEnramadaStyle(p.styles?.branch) ? p.styles.branch : "card",
    leaf: isEnramadaStyle(p.styles?.leaf) ? p.styles.leaf : "card",
  };
  const rootColor = (p.rootColor ? cleanEnramadaColor(p.rootColor) : undefined) ?? colors[0];
  const rootEffect = isEnramadaEffect(p.rootEffect) ? p.rootEffect : undefined;
  const rootEmphasis = cleanEmphasis(p.rootEmphasis);
  const motion = cleanMotion(p.motion);
  const theme: EnramadaThemeName = isEnramadaTheme(p.theme) ? p.theme : doc.theme;
  const backdrop = isEnramadaBackdrop(p.backdrop) && p.backdrop !== "none" ? p.backdrop : undefined;

  /* Nodos: sólo aspecto. Se clona el nodo únicamente si algún campo cambia. */
  const linkCount = new Map<number, number>();
  let nodesChanged = false;
  const nodes: EnramadaNode[] = srcNodes.map((node) => {
    if (!node || typeof node !== "object") return node;
    const depth = depths.get(node.id) ?? 0;
    const b = branchOf(node, depth);
    let next: EnramadaNode = node;
    const set = (key: keyof EnramadaNode, value: unknown): void => {
      if ((next as unknown as Record<string, unknown>)[key as string] === value) return;
      if (next === node) next = { ...node };
      (next as unknown as Record<string, unknown>)[key as string] = value;
    };
    if (depth === 0) {
      set("style", styles.root);
      if (rootColor) set("color", rootColor);
      if (rootEffect) {
        set("effect", rootEffect);
        set("effectMs", 2200);
      }
      if (rootEmphasis) set("emphasis", rootEmphasis);
    } else if (depth === 1) {
      set("style", styles.branch);
      if (colors.length > 0) set("color", colors[b % colors.length]);
      if (!isEnramadaLink(node.link)) set("link", "trunk");
    } else {
      set("style", styles.leaf);
      if (!isEnramadaLink(node.link) && links.length > 0) {
        const k = linkCount.get(b) ?? 0;
        linkCount.set(b, k + 1);
        set("link", links[(b + k) % links.length]);
      }
      if (!cleanEnramadaColor(node.color) && colors.length > 0) set("color", colors[b % colors.length]);
    }
    if (next !== node) nodesChanged = true;
    return next;
  });

  /* Documento: sólo campos de aspecto; se clona sólo si algo cambia. */
  let out: EnramadaDoc = doc;
  const setDoc = (key: keyof EnramadaDoc, value: unknown): void => {
    if ((out as unknown as Record<string, unknown>)[key as string] === value) return;
    if (out === doc) out = { ...doc };
    (out as unknown as Record<string, unknown>)[key as string] = value;
  };
  if (theme !== doc.theme) setDoc("theme", theme);
  if (backdrop) setDoc("backdrop", backdrop);
  if (motion) setDoc("motion", motion);
  setDoc("critters", p.critters === "vivo" ? "vivo" : "off");
  if (p.numbering === true) setDoc("numbering", true);
  if (nodesChanged) setDoc("nodes", nodes);

  /* Intro de la receta: sólo si el mapa no traía una propia. */
  if (!doc.intro && p.intro && (typeof p.intro.ms === "number" || typeof p.intro.sound === "boolean")) {
    const intro = cleanEnramadaIntro({
      enabled: true,
      title: doc.meta?.title,
      ms: p.intro.ms,
      sound: p.intro.sound,
    });
    if (intro) setDoc("intro", intro);
  }

  return out;
}
