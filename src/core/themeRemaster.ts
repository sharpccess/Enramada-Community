/**
 * Tropikal Enramada — PSICOLOGÍA DEL COLOR, REMASTER DE TEMAS Y TEMAS NUEVOS.
 *
 * Módulo NUEVO y PURO (sin React, DOM, tienda ni efectos secundarios). No
 * modifica `render.ts`, `model.ts` ni `backdrops.ts`: sólo los consume en
 * lectura (`enramadaThemeOf`, `ENRAMADA_THEMES`, tipos) y devuelve datos.
 *
 * Contenido:
 *   1. `ThemePsychology` + `THEME_PSYCHOLOGY`: intención (ES/EN), ánimo,
 *      energía (1..5) y contraste percibido de los 13 temas base + 5 nuevos.
 *   2. `THEME_REMASTERS`: overrides concretos para los 13 temas base que
 *      mejoran contraste/legibilidad (texto principal y nota ≥ 4.5:1, acento
 *      ≥ 3:1 sobre `bgMid`; además texto sobre `cardPlate` y `trunk.podMid`)
 *      y limpian croma (halo, brillos, fondos de pod más profundos) sin
 *      romper la identidad de cada tema.
 *   3. `NEW_THEMES`: 5 temas `EnramadaTheme` COMPLETOS y válidos:
 *      `consejo` (Sala de consejo), `fintech` (Fintech premium),
 *      `editorial` (Editorial, tema CLARO), `rejilla` (Rejilla TRON) y
 *      `mecha` (Taller mecha). `name` es igual a su clave.
 *   4. `NEW_THEME_LABELS` (es/en) y `COLOR_COLLECTIONS` (colecciones curadas).
 *   5. Utilidades WCAG puras: `hexToRgb`, `relativeLuminance`, `contrastRatio`,
 *      `paletteContrastReport`, `applyRemaster`, `remasteredTheme` y
 *      `themeIdsAll`.
 *
 * Nota sobre `EnramadaThemeName`: en `render.ts`/`model.ts` es una unión
 * cerrada; este módulo NO la extiende. Los temas nuevos se tipan como
 * `EnramadaTheme` con `name: "<id>" as unknown as EnramadaThemeName` y el
 * orquestador ampliará la unión, la tabla de temas, `ENRAMADA_THEMES` y las
 * etiquetas al integrar (ver notas de integración al final del archivo).
 */
import { ENRAMADA_THEMES, type EnramadaThemeName } from "./model";
import { enramadaThemeOf, type EnramadaTheme } from "./render";
import type { EnramadaBackdrop } from "./backdrops";

/* ------------------------------------------------------------------ */
/* Utilidades WCAG (puras, deterministas)                              */
/* ------------------------------------------------------------------ */

/** Umbral WCAG 2.x AA para texto normal (y notas): 4.5:1. */
export const WCAG_TEXT_MIN = 4.5;
/** Umbral WCAG 2.x AA para elementos gráficos/acentos y texto grande: 3:1. */
export const WCAG_ACCENT_MIN = 3;

/**
 * Convierte un color hex a `[r, g, b]` (0..255). Acepta `#rgb`, `#rrggbb`,
 * `#rrggbbaa` (ignora alfa) y las mismas formas sin `#`. Cualquier otra cosa
 * (nombres, `rgb()`, `rgba()`, longitudes raras) devuelve `null`.
 */
export function hexToRgb(hex: string): [number, number, number] | null {
  if (typeof hex !== "string") return null;
  let h = hex.trim();
  if (h.startsWith("#")) h = h.slice(1);
  if (/^[0-9a-fA-F]{3}$/.test(h)) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  } else if (/^[0-9a-fA-F]{8}$/.test(h)) {
    h = h.slice(0, 6);
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/**
 * Luminancia relativa WCAG 2.x de un `[r, g, b]` (0..1). Usa el umbral
 * 0.03928 del algoritmo clásico (el mismo que `tool/verify_core.ts`).
 */
export function relativeLuminance(rgb: [number, number, number]): number {
  const lin = [rgb[0], rgb[1], rgb[2]].map((v) => {
    const s = Math.max(0, Math.min(255, Number.isFinite(v) ? v : 0)) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/**
 * Ratio de contraste WCAG entre dos colores hex (1..21). Si alguno no es un
 * hex válido devuelve 1 (el mínimo posible: suspende cualquier umbral).
 */
export function contrastRatio(a: string, b: string): number {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (!ra || !rb) return 1;
  const la = relativeLuminance(ra);
  const lb = relativeLuminance(rb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export interface PaletteContrastReport {
  mainOnBg: number;
  noteOnBg: number;
  accentOnBg: number;
  ok: boolean;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Informe de contraste de un tema usando `bgMid` como fondo representativo:
 * texto principal y nota deben superar 4.5:1 y el acento 3:1. `ok` se calcula
 * sobre los valores redondeados a 2 decimales que se devuelven.
 */
export function paletteContrastReport(theme: EnramadaTheme): PaletteContrastReport {
  const mainOnBg = round2(contrastRatio(theme.textMain, theme.bgMid));
  const noteOnBg = round2(contrastRatio(theme.textNote, theme.bgMid));
  const accentOnBg = round2(contrastRatio(theme.accent, theme.bgMid));
  return {
    mainOnBg,
    noteOnBg,
    accentOnBg,
    ok: mainOnBg >= WCAG_TEXT_MIN && noteOnBg >= WCAG_TEXT_MIN && accentOnBg >= WCAG_ACCENT_MIN,
  };
}

/* ------------------------------------------------------------------ */
/* Catálogo de ids                                                     */
/* ------------------------------------------------------------------ */

/** Los 13 temas base actuales (mismo orden que `ENRAMADA_THEMES`). */
export const BASE_THEME_IDS: readonly string[] = [
  "neon",
  "aurora",
  "plasma",
  "abisal",
  "nebulosa",
  "solaris",
  "espectro",
  "tormenta",
  "prisma",
  "bosque",
  "cobre",
  "tinta",
  "pizarra",
] as const;

/** Los 5 temas nuevos de este módulo. */
export const NEW_THEME_IDS: readonly string[] = ["consejo", "fintech", "editorial", "rejilla", "mecha"] as const;

const BASE_ID_SET: ReadonlySet<string> = new Set(BASE_THEME_IDS);
const NEW_THEME_ID_SET: ReadonlySet<string> = new Set(NEW_THEME_IDS);

/**
 * Todos los ids de tema (13 base + 5 nuevos y, si el orquestador ya amplió
 * `ENRAMADA_THEMES`, los ids extra que no estén repetidos). Devuelve un array
 * nuevo en cada llamada, en orden estable y sin duplicados.
 */
export function themeIdsAll(): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (id: string): void => {
    if (typeof id === "string" && id.length > 0 && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  };
  for (const id of BASE_THEME_IDS) add(id);
  for (const id of NEW_THEME_IDS) add(id);
  for (const id of ENRAMADA_THEMES) add(id);
  return out;
}

/* ------------------------------------------------------------------ */
/* Psicología del color                                                */
/* ------------------------------------------------------------------ */

export interface ThemePsychology {
  /** Intención de uso recomendada (ES). */
  intentEs: string;
  /** Intención de uso recomendada (EN). */
  intentEn: string;
  /** Intención de uso recomendada (PT). */
  intentPt: string;
  /** Intención de uso recomendada (FR). */
  intentFr: string;
  /** Intención de uso recomendada (DE). */
  intentDe: string;
  /** Ánimo / carácter cromático de la paleta. */
  mood: string;
  /** Energía visual percibida: 1 = muy calmada … 5 = máxima. */
  energy: 1 | 2 | 3 | 4 | 5;
  /**
   * Contraste ambiental percibido de la paleta (fondo vs. luces y acentos):
   * `suave` = capas tonales cercanas, poca estimulación; `equilibrado` =
   * separación media; `alto` = luces vivas sobre fondo profundo. No es el
   * ratio WCAG (para eso está `paletteContrastReport`).
   */
  contrast: "suave" | "equilibrado" | "alto";
}

export const THEME_PSYCHOLOGY: Record<string, ThemePsychology> = {
  /* --- 13 temas base ------------------------------------------------- */
  neon: {
    intentEs: "Lanzar ideas tecnológicas y disruptivas con máximo impacto visual; presentaciones nocturnas y producto digital.",
    intentEn: "Pitch tech and disruptive ideas with maximum visual impact; night decks and digital product.",
    intentPt: "Lançar ideias tecnológicas e disruptivas com máximo impacto visual; apresentações noturnas e produto digital.",
    intentFr: "Lancer des idées tech et disruptives avec un impact visuel maximal ; présentations nocturnes et produit numérique.",
    intentDe: "Technische und disruptive Ideen mit maximaler visueller Wirkung präsentieren; Nachtpräsentationen und digitales Produkt.",
    mood: "eléctrico y futurista",
    energy: 5,
    contrast: "alto",
  },
  aurora: {
    intentEs: "Estrategia serena y visión a largo plazo; introspección, planificación creativa y equipos calmados.",
    intentEn: "Calm strategy and long-term vision; reflection, creative planning and composed teams.",
    intentPt: "Estratégia serena e visão de longo prazo; introspecção, planejamento criativo e equipes calmas.",
    intentFr: "Stratégie sereine et vision à long terme ; introspection, planification créative et équipes posées.",
    intentDe: "Ruhige Strategie und langfristige Vision; Reflexion, kreative Planung und gelassene Teams.",
    mood: "sereno y luminoso",
    energy: 3,
    contrast: "equilibrado",
  },
  plasma: {
    intentEs: "Pasión y energía visceral para lanzamientos provocadores, campañas intensas y retos de alto voltaje.",
    intentEn: "Passion and visceral energy for provocative launches, intense campaigns and high-voltage challenges.",
    intentPt: "Paixão e energia visceral para lançamentos provocadores, campanhas intensas e desafios de alta voltagem.",
    intentFr: "Passion et énergie viscérale pour des lancements provocateurs, des campagnes intenses et des défis sous haute tension.",
    intentDe: "Leidenschaft und viszerale Energie für provokante Launches, intensive Kampagnen und Hochspannungsherausforderungen.",
    mood: "incandescente y audaz",
    energy: 5,
    contrast: "alto",
  },
  abisal: {
    intentEs: "Concentración profunda e investigación de lo desconocido; equipos técnicos y científicos.",
    intentEn: "Deep focus and research into the unknown; technical and scientific teams.",
    intentPt: "Foco profundo e pesquisa do desconhecido; equipes técnicas e científicas.",
    intentFr: "Concentration profonde et recherche de l'inconnu ; équipes techniques et scientifiques.",
    intentDe: "Tiefe Konzentration und Erforschung des Unbekannten; technische und wissenschaftliche Teams.",
    mood: "profundo y bioluminiscente",
    energy: 2,
    contrast: "equilibrado",
  },
  nebulosa: {
    intentEs: "Lluvia de ideas sin límites e imaginación cósmica; exploración creativa y ambiciosa.",
    intentEn: "Unbounded brainstorming and cosmic imagination; creative, ambitious exploration.",
    intentPt: "Chuva de ideias sem limites e imaginação cósmica; exploração criativa e ambiciosa.",
    intentFr: "Brainstorming sans limites et imagination cosmique ; exploration créative et ambitieuse.",
    intentDe: "Grenzenloses Brainstorming und kosmische Fantasie; kreative, ehrgeizige Erkundung.",
    mood: "onírico y expansivo",
    energy: 4,
    contrast: "alto",
  },
  solaris: {
    intentEs: "Liderazgo, hitos y reconocimiento; celebrar resultados con brillo dorado y mirada optimista.",
    intentEn: "Leadership, milestones and recognition; celebrate results with golden radiance and optimism.",
    intentPt: "Liderança, marcos e reconhecimento; celebrar resultados com brilho dourado e olhar otimista.",
    intentFr: "Leadership, jalons et reconnaissance ; célébrer les résultats avec un éclat doré et un regard optimiste.",
    intentDe: "Führung, Meilensteine und Anerkennung; Ergebnisse mit goldenem Glanz und optimistischem Blick feiern.",
    mood: "radiante y optimista",
    energy: 4,
    contrast: "alto",
  },
  espectro: {
    intentEs: "Análisis forense y temas que inquietan; revisar lo oculto con curiosidad metódica.",
    intentEn: "Forensic analysis and unsettling topics; examine the hidden with methodical curiosity.",
    intentPt: "Análise forense e temas inquietantes; revisar o oculto com curiosidade metódica.",
    intentFr: "Analyse médico-légale et sujets troublants ; examiner le caché avec une curiosité méthodique.",
    intentDe: "Forensische Analyse und beunruhigende Themen; das Verborgene mit methodischer Neugier untersuchen.",
    mood: "fantasmal y curioso",
    energy: 3,
    contrast: "equilibrado",
  },
  tormenta: {
    intentEs: "Sprints intensos, gestión de crisis y descargas de ideas relámpago bajo presión.",
    intentEn: "Intense sprints, crisis management and lightning brainstorming under pressure.",
    intentPt: "Sprints intensos, gestão de crises e descargas de ideias relâmpago sob pressão.",
    intentFr: "Sprints intenses, gestion de crise et brainstorming éclair sous pression.",
    intentDe: "Intensive Sprints, Krisenmanagement und Blitz-Ideen unter Druck.",
    mood: "tenso y eléctrico",
    energy: 5,
    contrast: "alto",
  },
  prisma: {
    intentEs: "Creatividad multidisciplinar y diseño; una idea que se refracta en muchas perspectivas.",
    intentEn: "Multidisciplinary creativity and design; one idea refracted into many perspectives.",
    intentPt: "Criatividade multidisciplinar e design; uma ideia que se refracta em muitas perspectivas.",
    intentFr: "Créativité multidisciplinaire et design ; une idée qui se réfracte en de multiples perspectives.",
    intentDe: "Interdisziplinäre Kreativität und Design; eine Idee, die sich in viele Perspektiven bricht.",
    mood: "luminoso e iridiscente",
    energy: 4,
    contrast: "alto",
  },
  bosque: {
    intentEs: "Planes orgánicos a largo plazo, raíces y crecimiento humano; lo clásico y lo natural.",
    intentEn: "Organic long-term plans, roots and human growth; the classic and the natural.",
    intentPt: "Planos orgânicos de longo prazo, raízes e crescimento humano; o clássico e o natural.",
    intentFr: "Plans organiques à long terme, racines et croissance humaine ; le classique et le naturel.",
    intentDe: "Organische Langzeitpläne, Wurzeln und menschliches Wachstum; das Klassische und Natürliche.",
    mood: "cálido y natural",
    energy: 2,
    contrast: "equilibrado",
  },
  cobre: {
    intentEs: "Esfuerzo artesano, fragua y oficio; proyectos que se trabajan a fuego lento.",
    intentEn: "Craftsmanship, forge and trade; projects forged slowly over fire.",
    intentPt: "Esforço artesanal, forja e ofício; projetos trabalhados a fogo lento.",
    intentFr: "Effort artisanal, forge et métier ; des projets travaillés à feu doux.",
    intentDe: "Handwerklicher Einsatz, Schmiede und Handwerk; Projekte, die langsam am Feuer entstehen.",
    mood: "cálido y tenaz",
    energy: 3,
    contrast: "equilibrado",
  },
  tinta: {
    intentEs: "Documento, ensayo y memoria; reuniones sobrias de análisis y escritura.",
    intentEn: "Documents, essays and memory; sober analysis and writing sessions.",
    intentPt: "Documento, ensaio e memória; reuniões sóbrias de análise e escrita.",
    intentFr: "Document, essai et mémoire ; réunions sobres d'analyse et d'écriture.",
    intentDe: "Dokument, Essay und Memoiren; nüchterne Analyse- und Schreibbesprechungen.",
    mood: "sobrio y reflexivo",
    energy: 1,
    contrast: "suave",
  },
  pizarra: {
    intentEs: "Aula, pizarra y método; explicar con claridad, orden y tiza blanca.",
    intentEn: "Classroom, chalkboard and method; explain with clarity, order and white chalk.",
    intentPt: "Sala de aula, lousa e método; explicar com clareza, ordem e giz branco.",
    intentFr: "Classe, tableau et méthode ; expliquer avec clarté, ordre et craie blanche.",
    intentDe: "Klassenzimmer, Tafel und Methode; mit Klarheit, Ordnung und weißer Kreide erklären.",
    mood: "didáctico y sereno",
    energy: 2,
    contrast: "suave",
  },
  /* --- 5 temas nuevos ------------------------------------------------ */
  consejo: {
    intentEs: "Sala de consejo: decisiones serias de negocio con filo gaming digital; cian eléctrico y lima ácido sobre azul medianoche.",
    intentEn: "Boardroom: serious business decisions with a digital gaming edge; electric cyan and acid lime on midnight blue.",
    intentPt: "Sala de conselho: decisões sérias de negócio com toque de gaming digital; ciano elétrico e lima ácido sobre azul meia-noite.",
    intentFr: "Salle du conseil : décisions commerciales sérieuses avec une touche gaming numérique ; cyan électrique et lime acide sur bleu nuit.",
    intentDe: "Vorstandssaal: ernste Geschäftsentscheidungen mit digitaler Gaming-Note; elektrisches Cyan und saures Limette auf Mitternachtsblau.",
    mood: "ejecutivo y afilado",
    energy: 4,
    contrast: "alto",
  },
  fintech: {
    intentEs: "Fintech premium: confianza y precisión para dinero, inversión y producto financiero; esmeralda y oro suave sobre grafito.",
    intentEn: "Premium fintech: trust and precision for money, investment and financial product; emerald and soft gold on graphite.",
    intentPt: "Fintech premium: confiança e precisão para dinheiro, investimento e produto financeiro; esmeralda e ouro suave sobre grafite.",
    intentFr: "Fintech premium : confiance et précision pour l'argent, l'investissement et le produit financier ; émeraude et or doux sur graphite.",
    intentDe: "Fintech-Premium: Vertrauen und Präzision für Geld, Investment und Finanzprodukte; Smaragd und sanftes Gold auf Graphit.",
    mood: "confiable y preciso",
    energy: 3,
    contrast: "equilibrado",
  },
  editorial: {
    intentEs: "Editorial: papel crema cálido, tinta y coral para leer, escribir y publicar sin fatiga visual.",
    intentEn: "Editorial: warm cream paper, ink and coral for fatigue-free reading, writing and publishing.",
    intentPt: "Editorial: papel creme quente, tinta e coral para ler, escrever e publicar sem fadiga visual.",
    intentFr: "Éditorial : papier crème chaud, encre et corail pour lire, écrire et publier sans fatigue visuelle.",
    intentDe: "Redaktionell: warmes Cremepapier, Tinte und Korall für ermüdungsfreies Lesen, Schreiben und Publizieren.",
    mood: "sereno y culto",
    energy: 2,
    contrast: "suave",
  },
  rejilla: {
    intentEs: "Rejilla TRON: mundo arcade digital de cian neón y ámbar sobre negro azulado; retro-futuro y alta energía.",
    intentEn: "TRON grid: digital arcade world of neon cyan and amber on blue-black; retro-future and high energy.",
    intentPt: "Grade TRON: mundo arcade digital de ciano neon e âmbar sobre preto azulado; retrô-futuro e alta energia.",
    intentFr: "Grille TRON : monde arcade numérique de cyan néon et d'ambre sur bleu-noir ; rétro-futur et haute énergie.",
    intentDe: "TRON-Raster: digitale Arcade-Welt aus Neon-Cyan und Bernstein auf Blauschwarz; Retrofuture und hohe Energie.",
    mood: "arcade y retro-futurista",
    energy: 5,
    contrast: "alto",
  },
  mecha: {
    intentEs: "Taller mecha: armadura automotriz y robots; acero cromado y grafito con luz ámbar de soldadura.",
    intentEn: "Mecha workshop: automotive armor and robots; chrome steel and graphite with amber welding light.",
    intentPt: "Oficina mecha: armadura automotiva e robôs; aço cromado e grafite com luz âmbar de solda.",
    intentFr: "Atelier mecha : armure automobile et robots ; acier chromé et graphite avec lumière ambrée de soudure.",
    intentDe: "Mecha-Werkstatt: Fahrzeugpanzerung und Roboter; verchromter Stahl und Graphit mit bernsteinfarbenem Schweißlicht.",
    mood: "metálico y potente",
    energy: 4,
    contrast: "alto",
  },
};

/* ------------------------------------------------------------------ */
/* Remaster de los 13 temas base                                       */
/* ------------------------------------------------------------------ */

/**
 * Overrides concretos por id de tema base. Cada entrada pisa sólo lo indicado
 * sobre el tema original (el `trunk` se fusiona campo a campo en
 * `applyRemaster`; aquí se escribe completo por tipado).
 *
 * Criterio del remaster:
 *   - `textMain`/`textNote` se aclaran (o oscurecen en temas claros) para
 *     separarse más del fondo; `textHalo` sube a 0.92 de opacidad para un
 *     contorno más limpio sobre madera y tarjetas.
 *   - `accent` se afina dentro de la misma familia cromática para ganar
 *     contraste sobre `bgMid` (siempre ≥ 3:1, en la práctica ≥ 8:1).
 *   - `trunk.podLight/podMid/podDark/podRing` se reequilibran: pods un punto
 *     más profundos (o más claros donde toca) para que el texto respire, con
 *     brillos (`highlight`, `glow`) algo más limpios.
 *   - `backdropGlowA/B` se normalizan para no ensuciar el fondo.
 * La identidad de cada tema (familia de color, fondo, acentos y madera) se
 * conserva: el contraste de cada métrica mejora o iguala al tema base.
 */
export const THEME_REMASTERS: Record<string, Partial<EnramadaTheme>> = {
  neon: {
    accent: "#35f3ff",
    textMain: "#f6f8ff",
    textNote: "#d2dcff",
    textHalo: "rgba(5,3,18,0.92)",
    backdropGlowA: "rgba(80,44,176,0.40)",
    backdropGlowB: "rgba(30,96,168,0.24)",
    trunk: {
      base: "#3d2c82", mid: "#2a1d5c", light: "#5f48c0", highlight: "#a5f8ff",
      crack: "#140a38", deep: "#080418", moss: "#ff4fd8",
      podLight: "#7059e8", podMid: "#33237f", podDark: "#130b34", podRing: "#0a0520",
      leafLight: "#a5f8ff", leafDark: "#1f7fd8", leafVein: "#f0ffff", glow: "#ff5ce1",
    },
  },
  aurora: {
    accent: "#45ffb6",
    textMain: "#f4fffa",
    textNote: "#cff2e7",
    textHalo: "rgba(2,11,13,0.92)",
    backdropGlowA: "rgba(34,200,148,0.40)",
    backdropGlowB: "rgba(112,74,224,0.26)",
    trunk: {
      base: "#1f5f5e", mid: "#164246", light: "#31a08c", highlight: "#bfffe9",
      crack: "#062420", deep: "#021210", moss: "#8566ff",
      podLight: "#2fae92", podMid: "#175a55", podDark: "#082726", podRing: "#031615",
      leafLight: "#a8ffdc", leafDark: "#1f8f8a", leafVein: "#f2fffb", glow: "#a78bff",
    },
  },
  plasma: {
    accent: "#ff8a5c",
    textMain: "#fff6fb",
    textNote: "#f7d9e8",
    textHalo: "rgba(14,3,11,0.92)",
    backdropGlowA: "rgba(232,44,152,0.38)",
    backdropGlowB: "rgba(255,138,52,0.26)",
    trunk: {
      base: "#7d2c6c", mid: "#5a1c52", light: "#c84190", highlight: "#ffdcb4",
      crack: "#2e0a2a", deep: "#14040f", moss: "#ffa04a",
      podLight: "#c44a9a", podMid: "#6f2464", podDark: "#260b24", podRing: "#140515",
      leafLight: "#ffbe78", leafDark: "#b83a6a", leafVein: "#fff3e0", glow: "#ff8a5c",
    },
  },
  abisal: {
    accent: "#3af5d0",
    textMain: "#f2fffd",
    textNote: "#c4efe6",
    textHalo: "rgba(1,9,13,0.92)",
    backdropGlowA: "rgba(12,146,156,0.40)",
    backdropGlowB: "rgba(74,204,96,0.18)",
    trunk: {
      base: "#0f4f5f", mid: "#0a3542", light: "#1f9292", highlight: "#c4fff6",
      crack: "#02202a", deep: "#010c12", moss: "#aeff57",
      podLight: "#1e9a96", podMid: "#0c4d55", podDark: "#032228", podRing: "#021318",
      leafLight: "#a8ffe4", leafDark: "#147a80", leafVein: "#f0ffff", glow: "#a6ff4a",
    },
  },
  nebulosa: {
    accent: "#ff86dd",
    textMain: "#f8f6ff",
    textNote: "#d8d4ff",
    textHalo: "rgba(5,3,18,0.92)",
    backdropGlowA: "rgba(162,64,222,0.40)",
    backdropGlowB: "rgba(54,114,224,0.28)",
    trunk: {
      base: "#4c2c8e", mid: "#35206a", light: "#7f55d6", highlight: "#dcecff",
      crack: "#1a0c3a", deep: "#080418", moss: "#ff70bc",
      podLight: "#8a5fe0", podMid: "#452b8a", podDark: "#180d3a", podRing: "#0b051f",
      leafLight: "#b0e4ff", leafDark: "#3a6fd8", leafVein: "#ffffff", glow: "#ff86dd",
    },
  },
  solaris: {
    accent: "#ffcd6e",
    textMain: "#fffbf2",
    textNote: "#eee2c4",
    textHalo: "rgba(5,7,22,0.92)",
    backdropGlowA: "rgba(244,176,48,0.34)",
    backdropGlowB: "rgba(34,156,228,0.28)",
    trunk: {
      base: "#3d3d82", mid: "#28285c", light: "#6060c2", highlight: "#ffeeb4",
      crack: "#14143a", deep: "#060818", moss: "#ffb955",
      podLight: "#7270d8", podMid: "#343482", podDark: "#111136", podRing: "#08081f",
      leafLight: "#ffe6ac", leafDark: "#3a78c8", leafVein: "#fffaf0", glow: "#ffcd6e",
    },
  },
  espectro: {
    accent: "#63ffc6",
    textMain: "#f2fff9",
    textNote: "#c9efe1",
    textHalo: "rgba(2,11,9,0.92)",
    backdropGlowA: "rgba(44,204,146,0.36)",
    backdropGlowB: "rgba(124,74,224,0.24)",
    trunk: {
      base: "#1e604e", mid: "#144238", light: "#31a180", highlight: "#d6ffec",
      crack: "#06221c", deep: "#02100c", moss: "#a175ff",
      podLight: "#30b48e", podMid: "#186153", podDark: "#082822", podRing: "#031612",
      leafLight: "#c0ffe6", leafDark: "#1f8a70", leafVein: "#ffffff", glow: "#b388ff",
    },
  },
  tormenta: {
    accent: "#ffe94d",
    textMain: "#f6faff",
    textNote: "#d2e4f6",
    textHalo: "rgba(3,7,16,0.92)",
    backdropGlowA: "rgba(64,136,234,0.40)",
    backdropGlowB: "rgba(242,224,72,0.18)",
    trunk: {
      base: "#264e80", mid: "#1a355a", light: "#3c70c0", highlight: "#eef8ff",
      crack: "#0a1a30", deep: "#030a16", moss: "#ffe94d",
      podLight: "#4f80dc", podMid: "#22447f", podDark: "#0a1a36", podRing: "#051022",
      leafLight: "#eef8ff", leafDark: "#2a6ac8", leafVein: "#ffffff", glow: "#ffe94d",
    },
  },
  prisma: {
    accent: "#ffa2de",
    textMain: "#fafaff",
    textNote: "#dcdcf8",
    textHalo: "rgba(5,4,16,0.92)",
    backdropGlowA: "rgba(124,224,255,0.30)",
    backdropGlowB: "rgba(255,124,204,0.24)",
    trunk: {
      base: "#4c4c8e", mid: "#34346a", light: "#6e6ebe", highlight: "#ffffff",
      crack: "#1c1a44", deep: "#0a081c", moss: "#86ffb8",
      podLight: "#8f8fe0", podMid: "#44448c", podDark: "#1a1840", podRing: "#0c0a20",
      leafLight: "#d8f8ff", leafDark: "#6a5ad8", leafVein: "#ffffff", glow: "#ffa2de",
    },
  },
  bosque: {
    accent: "#ffd98a",
    textMain: "#fff9f1",
    textNote: "#eee1cc",
    textHalo: "rgba(14,9,5,0.92)",
    backdropGlowA: "rgba(98,72,46,0.40)",
    backdropGlowB: "rgba(54,40,28,0.22)",
    trunk: {
      base: "#6f4a29", mid: "#5b3a21", light: "#946236", highlight: "#f7d79c",
      crack: "#2c1b10", deep: "#120a05", moss: "#7a9a48",
      podLight: "#c89454", podMid: "#6b4628", podDark: "#33200f", podRing: "#1d1109",
      leafLight: "#b6e86a", leafDark: "#2f7d32", leafVein: "#e8f8b8", glow: "#ffd98a",
    },
  },
  cobre: {
    accent: "#ffb570",
    textMain: "#fff8ee",
    textNote: "#f4e0c6",
    textHalo: "rgba(16,8,4,0.92)",
    backdropGlowA: "rgba(158,88,42,0.38)",
    backdropGlowB: "rgba(84,46,24,0.22)",
    trunk: {
      base: "#8f4f27", mid: "#6f3a1c", light: "#bd6f38", highlight: "#ffc98a",
      crack: "#38200f", deep: "#160a05", moss: "#4aa694",
      podLight: "#e3a45e", podMid: "#7d461f", podDark: "#38200f", podRing: "#1d1008",
      leafLight: "#9aebdc", leafDark: "#1f7a72", leafVein: "#e0fffa", glow: "#ffb570",
    },
  },
  tinta: {
    accent: "#eecb88",
    textMain: "#faf5ea",
    textNote: "#e6ddcb",
    textHalo: "rgba(5,8,13,0.92)",
    backdropGlowA: "rgba(72,90,116,0.34)",
    backdropGlowB: "rgba(124,102,66,0.20)",
    trunk: {
      base: "#283d60", mid: "#1d2c47", light: "#3c5a88", highlight: "#e2d2ac",
      crack: "#0c1320", deep: "#05080e", moss: "#b8945a",
      podLight: "#44608e", podMid: "#203654", podDark: "#0c1524", podRing: "#060b13",
      leafLight: "#ecdcb6", leafDark: "#8a6a3a", leafVein: "#f5ecd2", glow: "#eecb88",
    },
  },
  pizarra: {
    accent: "#ffd98a",
    textMain: "#fbfcfd",
    textNote: "#e2e9f0",
    textHalo: "rgba(7,12,17,0.92)",
    backdropGlowA: "rgba(90,108,126,0.38)",
    backdropGlowB: "rgba(52,66,78,0.22)",
    trunk: {
      base: "#5c6d7c", mid: "#46545f", light: "#768a9e", highlight: "#f2f6fa",
      crack: "#222d36", deep: "#0c1218", moss: "#d0a962",
      podLight: "#8fa4b8", podMid: "#3f5364", podDark: "#16222c", podRing: "#0c151c",
      leafLight: "#f2f9ff", leafDark: "#4f7ea0", leafVein: "#ffffff", glow: "#ffd98a",
    },
  },
};

/**
 * Aplica el override de `THEME_REMASTERS` a un tema base (inmutable). El
 * `trunk` se fusiona campo a campo; `name` siempre se conserva. Si no hay
 * override para `base.name` (p. ej. un tema de mundo), devuelve `base` tal cual.
 */
export function applyRemaster(base: EnramadaTheme): EnramadaTheme {
  const patch = Object.prototype.hasOwnProperty.call(THEME_REMASTERS, base.name)
    ? THEME_REMASTERS[base.name]
    : undefined;
  if (!patch) return base;
  const { trunk, ...rest } = patch;
  return {
    ...base,
    ...rest,
    name: base.name,
    trunk: trunk ? { ...base.trunk, ...trunk } : { ...base.trunk },
  };
}

/* ------------------------------------------------------------------ */
/* Temas nuevos (EnramadaTheme completos)                              */
/* ------------------------------------------------------------------ */

/*
 * OJO: `EnramadaThemeName` es una unión cerrada en model.ts. Hasta que el
 * orquestador la amplíe, cada `name` nuevo se fuerza con
 * `"<id>" as unknown as EnramadaThemeName`. No asignar estos strings a
 * `EnramadaThemeName` en ningún otro sitio de este módulo.
 */

/** Sala de consejo: azul medianoche, cian eléctrico y lima ácido. */
export const THEME_CONSEJO: EnramadaTheme = {
  name: "consejo" as unknown as EnramadaThemeName,
  particleKind: "neon",
  bgTop: "#0a1630",
  bgMid: "#070f22",
  bgBottom: "#040914",
  backdropGlowA: "rgba(34,211,238,0.22)",
  backdropGlowB: "rgba(163,230,53,0.12)",
  grainLight: "rgba(180,235,255,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#1b3a66", mid: "#122a4d", light: "#28599a", highlight: "#a5f3fc",
    crack: "#081428", deep: "#040914", moss: "#a3e635",
    podLight: "#2a63a8", podMid: "#17406f", podDark: "#0a1e3a", podRing: "#061428",
    leafLight: "#d9f99d", leafDark: "#2f7d4a", leafVein: "#f7fee7", glow: "#a3e635",
  },
  cableDark: "#0b1e3a", cableMid: "#2f7fb8", cableLight: "#a5f3fc", clamp: "#164a7a", clampHi: "#d9f99d",
  energyCore: "#ffffff", energyGlow: "#22d3ee", energyTail: "#a3e635", spark: "#d9f99d",
  vineStem: "#147d8a", vineStemHi: "#67e8f9", leafLight: "#bef264", leafDark: "#2f7d4a", leafVein: "#f7fee7", flower: "#a3e635",
  leafMid: "#5eead4", leafStroke: "rgba(4,14,30,0.62)",
  ribbonLight: "#cffafe", ribbonMid: "#22d3ee", ribbonDark: "#0e6a8a", ribbonShade: "rgba(4,12,28,0.62)",
  chainDark: "#0a1a30", chainMid: "#4b8fc4", chainLight: "#d6ecff", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#a3e635", boltTail: "#22d3ee", boltSpark: "#ecfccb",
  cardFrameLight: "#4fa3e3", cardFrameMid: "#1f4f86", cardFrameDark: "#0a1c38",
  cardPlate: "#081226", cardRim: "rgba(34,211,238,0.28)",
  textMain: "#f2f7ff", textNote: "#c3d3ee", textHalo: "rgba(3,7,18,0.92)",
  pollen: "#22d3ee", firefly: "#a3e635",
  accent: "#22d3ee",
};

/** Fintech premium: grafito, esmeralda y oro suave. */
export const THEME_FINTECH: EnramadaTheme = {
  name: "fintech" as unknown as EnramadaThemeName,
  particleKind: "solaris",
  bgTop: "#15181f",
  bgMid: "#0e1116",
  bgBottom: "#080a0e",
  backdropGlowA: "rgba(16,185,129,0.20)",
  backdropGlowB: "rgba(212,175,106,0.14)",
  grainLight: "rgba(210,235,220,0.025)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#243b36", mid: "#1a2b28", light: "#2f6b5c", highlight: "#a7f3d0",
    crack: "#0a1512", deep: "#050a09", moss: "#d4af6a",
    podLight: "#2f7a66", podMid: "#1b4a40", podDark: "#0a1f1c", podRing: "#07120f",
    leafLight: "#a7f3d0", leafDark: "#1a7a5c", leafVein: "#ecfdf5", glow: "#d4af6a",
  },
  cableDark: "#0d1715", cableMid: "#2a8a6e", cableLight: "#b7f0d8", clamp: "#1a4a3e", clampHi: "#f0dfb4",
  energyCore: "#ffffff", energyGlow: "#10b981", energyTail: "#d4af6a", spark: "#a7f3d0",
  vineStem: "#157a5c", vineStemHi: "#5ee0b0", leafLight: "#a7f3d0", leafDark: "#166f52", leafVein: "#f0fdf7", flower: "#d4af6a",
  leafMid: "#2ecf98", leafStroke: "rgba(6,20,16,0.62)",
  ribbonLight: "#f5e6c4", ribbonMid: "#d4af6a", ribbonDark: "#7a5f2e", ribbonShade: "rgba(16,14,8,0.62)",
  chainDark: "#0c1214", chainMid: "#6b8a80", chainLight: "#d9e6e0", chainHi: "#f7fbf8",
  boltCore: "#ffffff", boltGlow: "#34d399", boltTail: "#d4af6a", boltSpark: "#d1fae5",
  cardFrameLight: "#3f8f78", cardFrameMid: "#1e5a4a", cardFrameDark: "#0a1e1a",
  cardPlate: "#0b1012", cardRim: "rgba(212,175,106,0.26)",
  textMain: "#f4f6f3", textNote: "#c2ccc6", textHalo: "rgba(5,8,10,0.92)",
  pollen: "#10b981", firefly: "#d4af6a",
  accent: "#10b981",
};

/**
 * Editorial: tema CLARO. Fondo crema cálido (#f6efe4/#efe6d8/#e8dccb) con
 * tinta oscura (#1f2328) y acentos coral + azul pizarra.
 *
 * Cómo lo usa el renderer: el texto se pinta con `fill = textMain/textNote` y
 * un contorno `stroke = textHalo`, así que aquí `textMain`/`textNote` son
 * oscuros y `textHalo` es crema claro (contorno de papel). Los nodos-redondos
 * usan `trunk.pod*` como relleno y las tarjetas `cardPlate`, por eso ambos son
 * claros (papel) para que la tinta lea encima. El coral original #e85d4a se
 * conserva en `flower`/`energyGlow`/`ribbonMid`/`boltGlow` (decorativo); el
 * `accent` funcional es un coral algo más profundo (#c9432e) que sí supera
 * 3:1 sobre el crema (el coral vivo se queda en 2.8:1). `particleKind: "tinta"`
 * dibuja motas de papel/sepia sin glow.
 */
export const THEME_EDITORIAL: EnramadaTheme = {
  name: "editorial" as unknown as EnramadaThemeName,
  particleKind: "tinta",
  bgTop: "#f6efe4",
  bgMid: "#efe6d8",
  bgBottom: "#e8dccb",
  backdropGlowA: "rgba(232,93,74,0.10)",
  backdropGlowB: "rgba(70,98,138,0.08)",
  grainLight: "rgba(255,255,255,0.35)",
  grainDark: "rgba(60,42,24,0.04)",
  trunk: {
    base: "#46628a", mid: "#33496b", light: "#6f8cb4", highlight: "#f3e9da",
    crack: "#2a3446", deep: "#141821", moss: "#5b7ba6",
    podLight: "#fffaf3", podMid: "#e7d9c4", podDark: "#c9b596", podRing: "#8c7a62",
    leafLight: "#7d9cc4", leafDark: "#3a5578", leafVein: "#fbf6ee", glow: "#e85d4a",
  },
  cableDark: "#33465f", cableMid: "#5b7ba6", cableLight: "#a9bdd6", clamp: "#6b7c92", clampHi: "#f6efe4",
  energyCore: "#fffaf2", energyGlow: "#e85d4a", energyTail: "#46628a", spark: "#f3b3a4",
  vineStem: "#4a6a8a", vineStemHi: "#7d9cc4", leafLight: "#8fa8c8", leafDark: "#3f5a7c", leafVein: "#fbf6ee", flower: "#e85d4a",
  leafMid: "#5b7ba6", leafStroke: "rgba(31,35,40,0.55)",
  ribbonLight: "#fbf6ee", ribbonMid: "#c9432e", ribbonDark: "#8a2c1f", ribbonShade: "rgba(31,35,40,0.35)",
  chainDark: "#3a4250", chainMid: "#6b7c92", chainLight: "#c9d3df", chainHi: "#fbf6ee",
  boltCore: "#ffffff", boltGlow: "#e85d4a", boltTail: "#46628a", boltSpark: "#f0b4a6",
  cardFrameLight: "#dccbb0", cardFrameMid: "#b9a688", cardFrameDark: "#8f7f68",
  cardPlate: "#fbf6ee", cardRim: "rgba(31,35,40,0.22)",
  textMain: "#1f2328", textNote: "#3f4650", textHalo: "rgba(246,239,228,0.92)",
  pollen: "#b08d62", firefly: "#c9432e",
  accent: "#c9432e",
};

/** Rejilla TRON: negro azulado, cian neón y ámbar; blanco hielo. */
export const THEME_REJILLA: EnramadaTheme = {
  name: "rejilla" as unknown as EnramadaThemeName,
  particleKind: "prisma",
  bgTop: "#02040a",
  bgMid: "#030812",
  bgBottom: "#010206",
  backdropGlowA: "rgba(34,245,255,0.20)",
  backdropGlowB: "rgba(255,158,44,0.12)",
  grainLight: "rgba(180,245,255,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#0a2a44", mid: "#071e33", light: "#145a86", highlight: "#aef9ff",
    crack: "#020a16", deep: "#01050c", moss: "#ff9e2c",
    podLight: "#1a6fa8", podMid: "#0c3f66", podDark: "#03182c", podRing: "#020e1c",
    leafLight: "#aef9ff", leafDark: "#1a7fb8", leafVein: "#f2feff", glow: "#22f5ff",
  },
  cableDark: "#031626", cableMid: "#1aa8d8", cableLight: "#b9f6ff", clamp: "#0a4a70", clampHi: "#ffd9a0",
  energyCore: "#ffffff", energyGlow: "#22f5ff", energyTail: "#ff9e2c", spark: "#ffe0b0",
  vineStem: "#0f6a8a", vineStemHi: "#5ff2ff", leafLight: "#b9f6ff", leafDark: "#1470a8", leafVein: "#ffffff", flower: "#ff9e2c",
  leafMid: "#2fd0f0", leafStroke: "rgba(2,12,24,0.62)",
  ribbonLight: "#ffd9a0", ribbonMid: "#ff9e2c", ribbonDark: "#8a4a0a", ribbonShade: "rgba(24,10,2,0.62)",
  chainDark: "#02121f", chainMid: "#3a9ac0", chainLight: "#c9f2ff", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ffb347", boltTail: "#22f5ff", boltSpark: "#fff0cc",
  cardFrameLight: "#2fa8d8", cardFrameMid: "#0f5a8a", cardFrameDark: "#031a30",
  cardPlate: "#020a16", cardRim: "rgba(34,245,255,0.30)",
  textMain: "#eaf9ff", textNote: "#b9dcec", textHalo: "rgba(1,4,10,0.92)",
  pollen: "#22f5ff", firefly: "#ff9e2c",
  accent: "#22f5ff",
};

/** Taller mecha: acero cromado y grafito con luz ámbar y azul acero. */
export const THEME_MECHA: EnramadaTheme = {
  name: "mecha" as unknown as EnramadaThemeName,
  particleKind: "cobre",
  bgTop: "#1b1f26",
  bgMid: "#12151a",
  bgBottom: "#0a0c10",
  backdropGlowA: "rgba(255,176,32,0.18)",
  backdropGlowB: "rgba(143,184,216,0.14)",
  grainLight: "rgba(220,235,250,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#4a5563", mid: "#343d49", light: "#6b7a8c", highlight: "#ffe2b0",
    crack: "#161b22", deep: "#0a0d12", moss: "#8fb8d8",
    podLight: "#8a97a8", podMid: "#44505f", podDark: "#222a34", podRing: "#12171e",
    leafLight: "#cfe4f4", leafDark: "#4a7aa0", leafVein: "#ffffff", glow: "#ffb020",
  },
  cableDark: "#1a2028", cableMid: "#5a7088", cableLight: "#cfe0ee", clamp: "#3a4a5c", clampHi: "#ffe0b0",
  energyCore: "#ffffff", energyGlow: "#ffb020", energyTail: "#8fb8d8", spark: "#ffe4b8",
  vineStem: "#3f6a8a", vineStemHi: "#9fc8e8", leafLight: "#cfe4f4", leafDark: "#3f6f96", leafVein: "#ffffff", flower: "#ffb020",
  leafMid: "#6ba0c8", leafStroke: "rgba(8,14,22,0.62)",
  ribbonLight: "#ffe6ba", ribbonMid: "#ffb020", ribbonDark: "#8a5a10", ribbonShade: "rgba(24,14,4,0.62)",
  chainDark: "#141a22", chainMid: "#7a8ea4", chainLight: "#d7e3ee", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ffc65a", boltTail: "#8fb8d8", boltSpark: "#fff0cc",
  cardFrameLight: "#a9b8c8", cardFrameMid: "#4a5868", cardFrameDark: "#161c24",
  cardPlate: "#10141a", cardRim: "rgba(255,176,32,0.26)",
  textMain: "#f2f5f8", textNote: "#c3ced9", textHalo: "rgba(6,8,12,0.92)",
  pollen: "#ffb020", firefly: "#8fb8d8",
  accent: "#ffb020",
};

/** Los 5 temas nuevos completos, indexados por su id (= `name`). */
export const NEW_THEMES: Record<string, EnramadaTheme> = {
  consejo: THEME_CONSEJO,
  fintech: THEME_FINTECH,
  editorial: THEME_EDITORIAL,
  rejilla: THEME_REJILLA,
  mecha: THEME_MECHA,
};

/**
 * Tema remasterizado por nombre:
 *   - si `name` es un tema NUEVO → el objeto completo de `NEW_THEMES`;
 *   - si es uno de los 13 temas base → `applyRemaster(enramadaThemeOf(name))`;
 *   - cualquier otro (incluidos mundos como "alien", mayúsculas o basura) → null.
 * Determinista: nunca muta la tabla base de `render.ts`.
 */
export function remasteredTheme(name: string): EnramadaTheme | null {
  if (typeof name !== "string" || name.length === 0) return null;
  if (NEW_THEME_ID_SET.has(name)) return NEW_THEMES[name];
  if (BASE_ID_SET.has(name)) return applyRemaster(enramadaThemeOf(name));
  return null;
}

/* ------------------------------------------------------------------ */
/* Etiquetas de los temas nuevos y colecciones curadas                 */
/* ------------------------------------------------------------------ */

/** Etiquetas es/en de los 5 temas nuevos (para fundir con ENRAMADA_THEME_LABELS). */
export const NEW_THEME_LABELS: Record<string, { es: string; en: string; pt: string; fr: string; de: string }> = {
  consejo: { es: "Sala de consejo", en: "Boardroom", pt: "Sala de conselho", fr: "Salle du conseil", de: "Vorstandssaal" },
  fintech: { es: "Fintech premium", en: "Premium fintech", pt: "Fintech premium", fr: "Fintech premium", de: "Fintech premium" },
  editorial: { es: "Editorial", en: "Editorial", pt: "Editorial", fr: "Éditorial", de: "Redaktionell" },
  rejilla: { es: "Rejilla TRON", en: "TRON grid", pt: "Grade TRON", fr: "Grille TRON", de: "TRON-Raster" },
  mecha: { es: "Taller mecha", en: "Mecha workshop", pt: "Oficina mecha", fr: "Atelier mecha", de: "Mecha-Werkstatt" },
};

export interface ColorCollection {
  id: string;
  name: { es: string; en: string; pt: string; fr: string; de: string };
  description: { es: string; en: string; pt: string; fr: string; de: string };
  /** Ids de tema (base o nuevos) que forman la colección. */
  themeIds: string[];
  /**
   * Fondo vivo sugerido con el catálogo ACTUAL de `backdrops.ts`. Para TRON
   * encaja `grid` (Rejilla); `mecha` aún no tiene fondo vivo propio y usa
   * `none` (el orquestador puede añadir "rejilla"/"mecha" a backdrops.ts).
   */
  backdrop: EnramadaBackdrop;
}

/** Colecciones curadas de temas (nombre ES/EN + descripción + ids). */
export const COLOR_COLLECTIONS: ColorCollection[] = [
  {
    id: "serio-gaming",
    name: { es: "Serio + gaming", en: "Serious + gaming", pt: "Sério + gaming", fr: "Sérieux + gaming", de: "Seriös + Gaming" },
    description: {
      es: "Consejo ejecutivo con filo digital: cian y lima sobre azul medianoche.",
      en: "Executive boardroom with a digital edge: cyan and lime on midnight blue.",
      pt: "Conselho executivo com toque digital: ciano e lima sobre azul meia-noite.",
      fr: "Salle du conseil avec une touche numérique : cyan et lime sur bleu nuit.",
      de: "Vorstandssaal mit digitalem Schliff: Cyan und Limette auf Mitternachtsblau.",
    },
    themeIds: ["consejo", "rejilla", "neon", "tormenta"],
    backdrop: "grid",
  },
  {
    id: "calido-editorial",
    name: { es: "Cálido editorial", en: "Warm editorial", pt: "Editorial quente", fr: "Chaleureux éditorial", de: "Warm redaktionell" },
    description: {
      es: "Papel crema, tinta y sepia para leer y escribir sin fatiga visual.",
      en: "Cream paper, ink and sepia for fatigue-free reading and writing.",
      pt: "Papel creme, tinta e sépia para ler e escrever sem fadiga visual.",
      fr: "Papier crème, encre et sépia pour lire et écrire sans fatigue visuelle.",
      de: "Cremepapier, Tinte und Sepia für ermüdungsfreies Lesen und Schreiben.",
    },
    themeIds: ["editorial", "tinta", "bosque", "cobre"],
    backdrop: "bokeh",
  },
  {
    id: "mundo-tron",
    name: { es: "Mundo TRON", en: "TRON world", pt: "Mundo TRON", fr: "Monde TRON", de: "TRON-Welt" },
    description: {
      es: "Rejilla de neón, cian y ámbar con estética arcade retro-futurista.",
      en: "Neon grid, cyan and amber with retro-future arcade aesthetics.",
      pt: "Grade de neon, ciano e âmbar com estética arcade retrô-futurista.",
      fr: "Grille de néon, cyan et ambre à l'esthétique arcade rétrofuturiste.",
      de: "Neonraster, Cyan und Bernstein mit retrofuturistischer Arcade-Ästhetik.",
    },
    themeIds: ["rejilla", "neon", "prisma", "espectro"],
    backdrop: "grid",
  },
  {
    id: "mecha",
    name: { es: "Mecha", en: "Mecha", pt: "Mecha", fr: "Mecha", de: "Mecha" },
    description: {
      es: "Acero cromado, grafito y luz ámbar de taller; armadura automotriz.",
      en: "Chrome steel, graphite and amber workshop light; automotive armor.",
      pt: "Aço cromado, grafite e luz âmbar de oficina; armadura automotiva.",
      fr: "Acier chromé, graphite et lumière ambrée d'atelier ; armure automobile.",
      de: "Verchromter Stahl, Graphit und bernsteinfarbenes Werkstattlicht; Fahrzeugpanzerung.",
    },
    themeIds: ["mecha", "cobre", "pizarra"],
    backdrop: "none",
  },
  {
    id: "confianza-premium",
    name: { es: "Confianza premium", en: "Premium trust", pt: "Confiança premium", fr: "Confiance premium", de: "Vertrauen Premium" },
    description: {
      es: "Grafito, esmeralda y oro suave para dinero, consejo y estrategia.",
      en: "Graphite, emerald and soft gold for money, board and strategy.",
      pt: "Grafite, esmeralda e ouro suave para dinheiro, conselho e estratégia.",
      fr: "Graphite, émeraude et or doux pour l'argent, le conseil et la stratégie.",
      de: "Graphit, Smaragd und sanftes Gold für Geld, Vorstand und Strategie.",
    },
    themeIds: ["fintech", "consejo", "tinta", "solaris"],
    backdrop: "bokeh",
  },
  {
    id: "nocturnos-vivos",
    name: { es: "Nocturnos vivos", en: "Vivid nights", pt: "Noites vivas", fr: "Nuits vives", de: "Lebendige Nächte" },
    description: {
      es: "Familia neón-espacial para presentaciones de máxima energía.",
      en: "Neon-space family for maximum-energy presentations.",
      pt: "Família neon-espacial para apresentações de máxima energia.",
      fr: "Famille néon-spatiale pour des présentations à très haute énergie.",
      de: "Neon-Weltraumfamilie für Präsentationen mit maximaler Energie.",
    },
    themeIds: ["neon", "aurora", "plasma", "abisal", "nebulosa", "tormenta", "rejilla", "prisma"],
    backdrop: "aurora",
  },
];

/* ------------------------------------------------------------------ */
/* Notas de integración (para el orquestador; NO aplicadas aquí)       */
/* ------------------------------------------------------------------ */




































