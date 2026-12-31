/**
 * Tropikal Enramada — AUTO EFECTOS DE REVELADO (núcleo puro, determinista).
 *
 * Asigna efectos de revelado (`node.effect`) con SIGNIFICADO: cuando no hay
 * efecto explícito elige por el texto/rol del nodo (`effectSemantics.ts`:
 * tarea en curso → hammer/gears, idea/objetivo → bulb/flag, riesgo/bloqueo →
 * shield/beacon, decisión → scales/key, inicio → rocket/seed, cierre →
 * gift/cake…) y modera para no saturar:
 *  - nodos triviales (sin nota/contenido/tarea/SmartArt y título < 4 letras)
 *    nunca reciben efecto;
 *  - como máximo 1 efecto por rama principal (hijo directo de la raíz; la raíz
 *    es su propia rama);
 *  - tope global configurable: ≤ `maxEffects` (7 por defecto) y ≤ `maxRatio`
 *    de los nodos del mapa (35 % por defecto, mínimo 1 en mapas no vacíos);
 *  - los efectos «fuertes» sólo se eligen con coincidencia semántica clara
 *    (puntuación ≥ 2) o si el pool no ofrece alternativa;
 *  - los efectos existentes que se conservan consumen presupuesto y rama.
 * Opciones compatibles: alcance (`all` / `levels` / `leaves`), `includeRoot`,
 * `keepExisting`, estilos (`themed` / `varied` / `classic`) y temas. Con
 * `strategy: "rotate"` (y `moderate: false`) se recupera la rotación clásica
 * por pool. Sin DOM, sin React y sin estado: mismas entradas ⇒ mismas salidas.
 */
import {
  ENRAMADA_EFFECTS,
  ENRAMADA_THEMES,
  ENRAMADA_THEME_LABELS,
  isEnramadaEffect,
  orderedNodes,
  rootOf,
  type EnramadaEffectId,
  type EnramadaMap,
  type EnramadaNode,
  type EnramadaThemeName,
} from "./model";
import {
  EFFECT_CATEGORIES,
  EFFECT_CATEGORY,
  EFFECT_WORLD,
  type EffectCategory,
} from "./effects";
import {
  EFFECT_MEANING,
  rankEffectsForText,
  suggestEffectsForText,
} from "./effectSemantics";
import { ENRAMADA_WORLD_LABELS, worldOfTheme } from "./worlds";
import { cxT } from "../i18n/cx";
import { cxStr, isNewSixLang, normLang, type Lang } from "./i18nLocal";


export type AutoEffectScope = "all" | "levels" | "leaves";
export type AutoEffectMode = "themed" | "varied" | "classic";
/** `semantic` (por significado del nodo, por defecto) o `rotate` (baraja del pool). */
export type AutoEffectStrategy = "semantic" | "rotate";

export interface AutoEffectsOptions {
  scope: AutoEffectScope;
  /** Para scope "levels": profundidad máxima (1..8; por defecto 2). */
  maxLevel?: number;
  /** Incluir el nodo central/raíz (por defecto true). */
  includeRoot?: boolean;
  mode: AutoEffectMode;
  /** Conservar nodos que ya tienen efecto (por defecto false = reemplazar en el alcance). */
  keepExisting?: boolean;
  /** Estrategia de asignación (por defecto "semantic"). */
  strategy?: AutoEffectStrategy;
  /** Moderación (por defecto true): sin triviales, 1 por rama y tope global. */
  moderate?: boolean;
  /** Tope global de efectos del mapa (por defecto 7; 0 = ninguno). */
  maxEffects?: number;
  /** Tope proporcional sobre nodos del mapa (por defecto 0.35). */
  maxRatio?: number;
}

export interface AutoEffectsResult {
  map: EnramadaMap;
  /** Nodos cuyo `effect` realmente cambió. */
  assigned: number;
  /** Nodos del alcance que no cambiaron (conservados, ya coincidentes o sin pool). */
  skipped: number;
}

export interface AutoEffectsPreview {
  total: number;
  /** Nodos que `applyAutoEffects` cambiaría (=== assignedPreview.length). */
  targets: number;
  /** Nodos del alcance que se quedan igual (seleccionados - targets). */
  skipped: number;
  pool: EnramadaEffectId[];
  /** Etiqueta del pool en español (para EN usar `autoEffectPoolLabel`). */
  poolLabel: string;
  assignedPreview: Array<{ id: string; effect: EnramadaEffectId }>;
}

/** Tope de profundidad para `scope: "levels"` (el núcleo acepta 1..8; la UI ofrece 1..6). */
export const AUTO_EFFECTS_MAX_LEVEL = 8;
/** Profundidad por defecto de `scope: "levels"`. */
export const AUTO_EFFECTS_DEFAULT_LEVEL = 2;
/** Moderación por defecto: tope global, proporción y efectos por rama principal. */
export const AUTO_EFFECTS_MAX_PER_MAP = 7;
export const AUTO_EFFECTS_MAX_RATIO = 0.35;
export const AUTO_EFFECTS_MAX_PER_BRANCH = 1;
/** Puntuación semántica mínima para aceptar un efecto de intensidad «fuerte». */
export const AUTO_EFFECTS_STRONG_MIN_SCORE = 2;

/** Clave estable para derivar el desplazamiento del reparto a partir de `map.seed`. */
const OFFSET_KEY = "auto-effects:v1";

/**
 * Pools temáticos para los temas CLÁSICOS (sin mundo): cada nombre de
 * `ENRAMADA_THEMES` tiene su baraja propia, no vacía y con efectos válidos.
 */
export const CLASSIC_THEME_EFFECT_POOLS: Record<string, EnramadaEffectId[]> = {
  neon: ["portal", "holo", "rocket", "teleport", "blast"],
  plasma: ["portal", "holo", "rocket", "teleport", "blast"],
  abisal: ["portal", "holo", "teleport", "rocket", "potion"],
  nebulosa: ["portal", "holo", "rocket", "teleport", "blast"],
  espectro: ["portal", "holo", "teleport", "rocket", "crypt"],
  tormenta: ["portal", "blast", "rocket", "teleport", "holo"],
  prisma: ["portal", "holo", "rocket", "teleport", "blast"],
  bosque: ["bloom", "seed", "butterfly", "heart-bloom", "candle"],
  aurora: ["gift", "heart-bloom", "bloom", "candle", "chest"],
  solaris: ["gift", "heart-bloom", "bloom", "candle", "chest"],
  cobre: ["chest", "holo", "relic", "potion", "seed"],
  tinta: ["chest", "holo", "relic", "potion", "seed"],
  pizarra: ["chest", "holo", "relic", "potion", "seed"],
  consejo: ["portal", "holo", "rocket", "teleport", "assembly"],
  fintech: ["chest", "holo", "relic", "assembly", "teleport"],
  editorial: ["gift", "heart-bloom", "bloom", "candle", "chest"],
  rejilla: ["holo", "teleport", "portal", "rocket", "assembly"],
  mecha: ["assembly", "rocket", "blast", "holo", "chest"],
};

/* ------------------------------------------------------------------ */
/* Utilidades tolerantes y hash estable                                */
/* ------------------------------------------------------------------ */

const clampInt = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

function cleanScope(v: unknown): AutoEffectScope {
  return v === "levels" || v === "leaves" ? v : "all";
}

function cleanMode(v: unknown): AutoEffectMode {
  return v === "themed" || v === "classic" ? v : "varied";
}

function cleanStrategy(v: unknown): AutoEffectStrategy {
  return v === "rotate" ? "rotate" : "semantic";
}

function cleanMaxLevel(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return AUTO_EFFECTS_DEFAULT_LEVEL;
  return clampInt(Math.round(v), 1, AUTO_EFFECTS_MAX_LEVEL);
}

function cleanIncludeRoot(v: unknown): boolean {
  return v !== false;
}

function cleanMaxEffects(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return AUTO_EFFECTS_MAX_PER_MAP;
  return clampInt(Math.round(v), 0, 200);
}

function cleanMaxRatio(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return AUTO_EFFECTS_MAX_RATIO;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Presupuesto global de efectos de un mapa (tope fijo y proporción, mínimo 1). */
export function autoEffectBudget(
  totalNodes: number,
  opts: { maxEffects?: number; maxRatio?: number } = {},
): number {
  const total = typeof totalNodes === "number" && Number.isFinite(totalNodes) ? Math.max(0, Math.floor(totalNodes)) : 0;
  if (total <= 0) return 0;
  const o = (opts ?? {}) as { maxEffects?: number; maxRatio?: number };
  return Math.min(cleanMaxEffects(o.maxEffects), Math.max(1, Math.floor(total * cleanMaxRatio(o.maxRatio))));
}

/**
 * Hash estable (FNV-1a + mezcla final, mismo espíritu que `enramadaHash` del
 * renderer) de `seed` + `key` a uint32. `model.ts` no exporta `enramadaHash`,
 * así que el núcleo lleva su propia versión para no depender del renderer.
 */
function stableHash(seed: number, key: string): number {
  const s = typeof seed === "number" && Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 0;
  let h = (s ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/* ------------------------------------------------------------------ */
/* Semántica del nodo                                                  */
/* ------------------------------------------------------------------ */

const SKIP_KEYS = new Set([
  "id", "url", "href", "html", "code", "src", "data", "color", "icon", "image", "attachments", "due",
]);

function collectContentStrings(v: unknown, out: string[], depth = 0): void {
  if (out.length >= 60 || depth > 5) return;
  if (typeof v === "string") {
    const s = v.trim();
    if (s && s.length <= 600) out.push(s);
    return;
  }
  if (Array.isArray(v)) {
    for (const x of v) collectContentStrings(x, out, depth + 1);
    return;
  }
  if (v && typeof v === "object") {
    for (const [key, val] of Object.entries(v as Record<string, unknown>)) {
      if (SKIP_KEYS.has(key)) continue;
      collectContentStrings(val, out, depth + 1);
    }
  }
}

const CONTENT_TYPE_HINTS: Record<string, { text: string; roles: string[] }> = {
  decision: { text: "decisión opciones criterios", roles: ["decisión"] },
  budget: { text: "presupuesto coste beneficio", roles: ["coste-beneficio"] },
  kpi: { text: "meta resultado kpi", roles: ["meta"] },
  event: { text: "evento fecha plazo", roles: ["plazo"] },
  checklist: { text: "tarea checklist", roles: ["tarea"] },
  person: { text: "persona equipo", roles: ["equipo"] },
};






export function isTrivialNode(n: EnramadaNode): boolean {
  if (!n) return true;
  if (n.note && n.note.trim()) return false;
  if (n.presenterNote && n.presenterNote.trim()) return false;
  if (n.task || n.smartArt || n.tablero || n.image || n.commerce || n.act) return false;
  if (Array.isArray(n.content) && n.content.length > 0) return false;
  return (n.title || "").trim().length < 4;
}

/**
 * Texto y roles semánticos de un nodo: título + nota + tarea (estado/urgencia/
 * fecha) + contenido tipado (decisión, presupuesto, KPI, evento, checklist,
 * persona) + SmartArt + rol comercial. Determinista y tolerante a basura.
 */
export function nodeSemanticInfo(n: EnramadaNode): { text: string; roles: string[] } {
  const parts: string[] = [];
  const roles: string[] = [];
  if (!n) return { text: "", roles: [] };
  const addRole = (r: string): void => {
    if (r && !roles.includes(r)) roles.push(r);
  };
  if (n.title) parts.push(n.title);
  if (n.note) parts.push(n.note);
  if (n.presenterNote) parts.push(n.presenterNote);
  if (n.task) {
    addRole("tarea");
    const st = n.task.status;
    if (st === "doing") {
      addRole("ejecución");
      addRole("trabajo");
      parts.push("ejecución trabajo en marcha");
    } else if (st === "blocked") {
      addRole("riesgo");
      addRole("bloqueo");
      parts.push("bloqueo riesgo");
    } else if (st === "done") {
      addRole("logro");
      addRole("meta");
      parts.push("logro meta completado");
    } else {
      parts.push("pendiente planificar");
    }
    if (n.task.priority === "high") parts.push("urgente prioridad");
    if (n.task.due) parts.push("fecha límite plazo");
  }
  if (Array.isArray(n.content)) {
    for (const b of n.content) {
      const t = b && typeof b === "object" ? String((b as { type?: unknown }).type ?? "") : "";
      const hint = CONTENT_TYPE_HINTS[t];
      if (hint) {
        if (hint.text) parts.push(hint.text);
        for (const r of hint.roles) addRole(r);
      }
      if (t !== "code" && t !== "embed") collectContentStrings(b, parts);
    }
  }
  if (n.smartArt) collectContentStrings(n.smartArt, parts);
  if (n.tablero) collectContentStrings(n.tablero, parts);
  if (n.role) parts.push(String(n.role));
  return { text: parts.join(" ").replace(/\s+/g, " ").trim().slice(0, 2400), roles };
}

/** Sugerencia semántica directa para un nodo (usando `suggestEffectsForText`). */
export function suggestEffectsForNode(n: EnramadaNode, limit = 5): EnramadaEffectId[] {
  const info = nodeSemanticInfo(n);
  return suggestEffectsForText(info.text, info.roles, limit);
}

/* ------------------------------------------------------------------ */
/* Planificador semántico compartido (autoEffects + agentJson)         */
/* ------------------------------------------------------------------ */

export interface SemanticEffectCandidate {
  id: string;
  /** Rama principal (hijo directo de la raíz; la raíz es su propia rama). */
  branch: string;
  text: string;
  roles?: readonly string[];
  /** Trivial ⇒ nunca recibe efecto en modo moderado. */
  trivial?: boolean;
}

export interface SemanticEffectPlanOptions {
  /** Pool del estilo (temática/variedad/clásica) o de la receta. */
  pool: readonly EnramadaEffectId[];
  /** Si true (por defecto), la sugerencia semántica se restringe al pool. */
  restrictSemanticToPool?: boolean;
  /** Respaldo sin coincidencia semántica (por defecto: pool). */
  fallbackPool?: readonly EnramadaEffectId[];
  moderate?: boolean;
  maxEffects?: number;
  maxRatio?: number;
  totalNodes?: number;
  /** Efectos existentes que no se reemplazan (consumen presupuesto y rama). */
  existing?: ReadonlyArray<{ branch: string; effect: EnramadaEffectId }>;
  rotateOffset?: number;
  strongMinScore?: number;
}

function cleanEffectPool(list: readonly EnramadaEffectId[] | undefined): EnramadaEffectId[] {
  if (!Array.isArray(list)) return [];
  const out: EnramadaEffectId[] = [];
  for (const e of list) {
    if (e !== "typewriter" && isEnramadaEffect(e) && !out.includes(e)) out.push(e);
  }
  return out;
}

/**
 * Elige efectos para una lista de candidatos con moderación (1 por rama,
 * tope global y proporción) y prioridad semántica. Empates ⇒ orden de entrada.
 * Determinista; nunca devuelve `typewriter`; mismo `pool` vacío ⇒ [].
 */
export function planSemanticEffectPicks(
  cands: readonly SemanticEffectCandidate[],
  opts: SemanticEffectPlanOptions,
): Array<{ id: string; effect: EnramadaEffectId }> {
  const pool = cleanEffectPool(opts?.pool);
  if (pool.length === 0 || !Array.isArray(cands) || cands.length === 0) return [];
  const fbList = cleanEffectPool(opts.fallbackPool);
  const fb = fbList.length > 0 ? fbList : pool;
  const moderate = opts.moderate !== false;
  const restrict = opts.restrictSemanticToPool !== false;
  const maxEff = cleanMaxEffects(opts.maxEffects);
  const maxRatio = cleanMaxRatio(opts.maxRatio);
  const total =
    typeof opts.totalNodes === "number" && Number.isFinite(opts.totalNodes)
      ? Math.max(0, Math.floor(opts.totalNodes))
      : Math.max(cands.length, 1);
  const existing = Array.isArray(opts.existing)
    ? opts.existing.filter((e) => e && typeof e.branch === "string" && isEnramadaEffect(e.effect) && e.effect !== "typewriter")
    : [];
  const rotateOffset =
    typeof opts.rotateOffset === "number" && Number.isFinite(opts.rotateOffset)
      ? Math.abs(Math.floor(opts.rotateOffset)) % pool.length
      : 0;
  const strongMin =
    typeof opts.strongMinScore === "number" && Number.isFinite(opts.strongMinScore)
      ? opts.strongMinScore
      : AUTO_EFFECTS_STRONG_MIN_SCORE;
  const poolSet = new Set<EnramadaEffectId>(pool);
  const fbSet = new Set<EnramadaEffectId>(fb);
  const softFb = fb.filter((e) => EFFECT_MEANING[e]?.intensity !== "fuerte");
  const occupied = new Set<string>();
  for (const e of existing) occupied.add(e.branch);
  const budgetTotal = moderate ? autoEffectBudget(total, { maxEffects: maxEff, maxRatio }) : Number.POSITIVE_INFINITY;
  let remaining = moderate ? Math.max(0, budgetTotal - existing.length) : Number.POSITIVE_INFINITY;
  if (remaining <= 0) return [];

  interface Row {
    c: SemanticEffectCandidate;
    idx: number;
    branch: string;
    score: number;
    semantic: EnramadaEffectId | null;
    ranked: Array<{ id: EnramadaEffectId; score: number }>;
    fbPick: EnramadaEffectId;
  }
  const rows: Row[] = [];
  let fbIdx = 0;
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (!c || typeof c.id !== "string" || !c.id) continue;
    if (moderate && c.trivial) continue;
    const branch = typeof c.branch === "string" && c.branch ? c.branch : c.id;
    if (moderate && occupied.has(branch)) continue;
    const rankedAll = rankEffectsForText(c.text || "", c.roles);
    const ranked = restrict ? rankedAll.filter((r) => poolSet.has(r.id)) : rankedAll;
    const semantic = ranked.length > 0 ? ranked[0].id : null;
    const score = ranked.length > 0 ? ranked[0].score : 0;
    const step = fbIdx++;
    let fbPick = fb[(step + rotateOffset) % fb.length];
    if (moderate && EFFECT_MEANING[fbPick]?.intensity === "fuerte" && softFb.length > 0) {
      fbPick = softFb[(step + rotateOffset) % softFb.length];
    }
    rows.push({ c, idx: i, branch, score, semantic, ranked, fbPick });
  }
  if (rows.length === 0) return [];

  if (!moderate) {
    return rows.map((r) => ({
      id: r.c.id,
      effect: r.score > 0 && r.semantic ? r.semantic : r.fbPick,
    }));
  }

  rows.sort((a, b) => {
    const aHas = a.score > 0 ? 1 : 0;
    const bHas = b.score > 0 ? 1 : 0;
    if (aHas !== bHas) return bHas - aHas;
    if (b.score !== a.score) return b.score - a.score;
    return a.idx - b.idx;
  });
  const picks: Array<{ id: string; effect: EnramadaEffectId }> = [];
  const usedBranches = new Set<string>(occupied);
  for (const r of rows) {
    if (remaining <= 0) break;
    if (usedBranches.has(r.branch)) continue;
    let effect: EnramadaEffectId;
    if (r.score > 0 && r.semantic) {
      const m = EFFECT_MEANING[r.semantic];
      if (m && m.intensity === "fuerte" && r.score < strongMin) {
        const alt = r.ranked.find((x) => {
          if (x.id === r.semantic) return false;
          if (restrict ? !poolSet.has(x.id) : !fbSet.has(x.id) && !poolSet.has(x.id)) return false;
          return EFFECT_MEANING[x.id]?.intensity !== "fuerte";
        });
        effect = alt ? alt.id : r.semantic;
      } else {
        effect = r.semantic;
      }
    } else {
      effect = r.fbPick;
    }
    picks.push({ id: r.c.id, effect });
    usedBranches.add(r.branch);
    remaining--;
  }
  return picks;
}

/* ------------------------------------------------------------------ */
/* Pools                                                               */
/* ------------------------------------------------------------------ */

function classicCategoryPool(): EnramadaEffectId[] {
  return ENRAMADA_EFFECTS.filter((e) => e !== "typewriter" && EFFECT_CATEGORY[e] === "classic");
}

/** Los 31 efectos seleccionables intercalados por familia [classic, fantasy, nature, tech, party]. */
function buildVariedPool(): EnramadaEffectId[] {
  const byCat = new Map<EffectCategory, EnramadaEffectId[]>();
  for (const c of EFFECT_CATEGORIES) byCat.set(c, []);
  for (const e of ENRAMADA_EFFECTS) {
    if (e === "typewriter") continue;
    const list = byCat.get(EFFECT_CATEGORY[e]);
    if (list) list.push(e);
  }
  const out: EnramadaEffectId[] = [];
  let more = true;
  for (let round = 0; more; round++) {
    more = false;
    for (const c of EFFECT_CATEGORIES) {
      const list = byCat.get(c) ?? [];
      if (round < list.length) {
        out.push(list[round]);
        more = true;
      }
    }
  }
  return out;
}

/**
 * Baraja de efectos del estilo pedido para este mapa:
 *  - `classic`: los efectos de la familia estética clásica (orden de `ENRAMADA_EFFECTS`).
 *  - `varied`: los 31 seleccionables en round-robin por las 5 familias.
 *  - `themed`: si el tema es un mundo, los efectos de `EFFECT_WORLD === mundo`;
 *    si es un tema clásico, `CLASSIC_THEME_EFFECT_POOLS[tema]`; si es
 *    desconocido, los clásicos. Siempre devuelve un array nuevo y válido.
 */
export function autoEffectPool(map: EnramadaMap, mode: AutoEffectMode): EnramadaEffectId[] {
  const m = cleanMode(mode);
  if (m === "classic") return classicCategoryPool();
  if (m === "varied") return buildVariedPool();
  const theme = map && typeof map.theme === "string" ? map.theme : "";
  const world = worldOfTheme(theme);
  if (world) {
    const list = ENRAMADA_EFFECTS.filter((e) => e !== "typewriter" && EFFECT_WORLD[e] === world);
    if (list.length > 0) return list;
  }
  const byTheme = CLASSIC_THEME_EFFECT_POOLS[theme];
  if (Array.isArray(byTheme)) {
    const valid = byTheme.filter((e) => e !== "typewriter" && isEnramadaEffect(e));
    if (valid.length > 0) return valid.slice();
  }
  return classicCategoryPool();
}

/** Etiqueta legible del pool/estilo: mundo, tema clásico, «Variados» o «Clásicos». */
const AUTO_WORLD_LABELS_PT: Readonly<Record<string, string>> = {
  alien: "Alien · 8.º passageiro",
  halloween: "Halloween",
  navidad: "Natal",
  amor: "Amor e amizade",
  guerra: "Guerra",
  terror: "Terror / Medo",
  alegria: "Alegria",
  fiesta: "Festa",
  accion: "Ação",
  muertos: "Dia de Muertos",
};

const AUTO_THEME_LABELS_PT: Readonly<Record<string, string>> = {
  neon: "Neon",
  aurora: "Aurora",
  plasma: "Plasma",
  abisal: "Abissal",
  nebulosa: "Nebulosa",
  solaris: "Solaris",
  espectro: "Espectro",
  tormenta: "Tempestade",
  prisma: "Prisma",
  bosque: "Bosque",
  cobre: "Cobre",
  tinta: "Tinta",
  pizarra: "Ardósia",
  consejo: "Sala de conselho",
  fintech: "Fintech premium",
  editorial: "Editorial",
  rejilla: "Grade TRON",
  mecha: "Oficina mecha",
  alien: "Alien · 8.º passageiro",
  halloween: "Halloween",
  navidad: "Natal",
  amor: "Amor e amizade",
  guerra: "Guerra",
  terror: "Terror / Medo",
  alegria: "Alegria",
  fiesta: "Festa",
  accion: "Ação",
  muertos: "Dia de Muertos",
};

const AUTO_WORLD_LABELS_FR: Readonly<Record<string, string>> = {
  alien: "Alien · 8e passager",
  halloween: "Halloween",
  navidad: "Noël",
  amor: "Amour et amitié",
  guerra: "Guerre",
  terror: "Terreur / Peur",
  alegria: "Joie",
  fiesta: "Fête",
  accion: "Action",
  muertos: "Jour des morts",
};

const AUTO_WORLD_LABELS_DE: Readonly<Record<string, string>> = {
  alien: "Alien · 8. Passagier",
  halloween: "Halloween",
  navidad: "Weihnachten",
  amor: "Liebe & Freundschaft",
  guerra: "Krieg",
  terror: "Terror / Angst",
  alegria: "Freude",
  fiesta: "Party",
  accion: "Action",
  muertos: "Tag der Toten",
};

const AUTO_THEME_LABELS_FR: Readonly<Record<string, string>> = {
  neon: "Néon",
  aurora: "Aurore",
  plasma: "Plasma",
  abisal: "Abyssal",
  nebulosa: "Nébuleuse",
  solaris: "Solaris",
  espectro: "Spectre",
  tormenta: "Tempête",
  prisma: "Prisme",
  bosque: "Forêt",
  cobre: "Cuivre",
  tinta: "Encre",
  pizarra: "Ardoise",
  consejo: "Salle du conseil",
  fintech: "Fintech premium",
  editorial: "Éditorial",
  rejilla: "Grille TRON",
  mecha: "Atelier mecha",
  alien: "Alien · 8e passager",
  halloween: "Halloween",
  navidad: "Noël",
  amor: "Amour et amitié",
  guerra: "Guerre",
  terror: "Terreur / Peur",
  alegria: "Joie",
  fiesta: "Fête",
  accion: "Action",
  muertos: "Jour des morts",
};

const AUTO_THEME_LABELS_DE: Readonly<Record<string, string>> = {
  neon: "Neon",
  aurora: "Aurora",
  plasma: "Plasma",
  abisal: "Abyssisch",
  nebulosa: "Nebel",
  solaris: "Solaris",
  espectro: "Gespenst",
  tormenta: "Sturm",
  prisma: "Prisma",
  bosque: "Wald",
  cobre: "Kupfer",
  tinta: "Tinte",
  pizarra: "Schiefer",
  consejo: "Vorstandssaal",
  fintech: "Fintech premium",
  editorial: "Redaktion",
  rejilla: "TRON-Raster",
  mecha: "Mecha-Werkstatt",
  alien: "Alien · 8. Passagier",
  halloween: "Halloween",
  navidad: "Weihnachten",
  amor: "Liebe & Freundschaft",
  guerra: "Krieg",
  terror: "Terror / Angst",
  alegria: "Freude",
  fiesta: "Party",
  accion: "Action",
  muertos: "Tag der Toten",
};

function autoLocalizedLabel(
  rec: { es: string; en: string } | undefined,
  key: string,
  lang: Lang | string,
  maps: {
    pt: Readonly<Record<string, string>>;
    fr: Readonly<Record<string, string>>;
    de: Readonly<Record<string, string>>;
  },
): string {
  if (!rec) return "";
  const n = normLang(lang);
  if (isNewSixLang(n)) return cxStr(n, rec.es, rec.en) ?? rec.en;
  if (n === "fr") return maps.fr[key] ?? rec.en ?? rec.es;
  if (n === "de") return maps.de[key] ?? rec.en ?? rec.es;
  if (n === "pt") return (rec as unknown as Record<string, string | undefined>).pt ?? maps.pt[key] ?? rec.es;
  return n === "en" ? rec.en : rec.es;
}

export function autoEffectPoolLabel(
  map: EnramadaMap,
  mode: AutoEffectMode,
  lang: Lang | string = "es",
): string {
  const m = cleanMode(mode);
  const classic = cxT(lang, "Clásicos", "Classics", "Clássicos", "Classiques", "Klassiker");
  if (m === "classic") return classic;
  if (m === "varied") {
    return cxT(lang, "Variados · 5 familias", "Varied · 5 families", "Variados · 5 famílias", "Variés · 5 familles", "Vielfältig · 5 Familien");
  }
  const theme = map && typeof map.theme === "string" ? map.theme : "";
  const world = worldOfTheme(theme);
  if (world) {
    const wl = ENRAMADA_WORLD_LABELS[world];
    if (wl) return autoLocalizedLabel(wl, world, lang, { pt: AUTO_WORLD_LABELS_PT, fr: AUTO_WORLD_LABELS_FR, de: AUTO_WORLD_LABELS_DE });
  }
  const tl = (ENRAMADA_THEME_LABELS as Record<string, { es: string; en: string } | undefined>)[theme as EnramadaThemeName];
  if (tl) return autoLocalizedLabel(tl, theme, lang, { pt: AUTO_THEME_LABELS_PT, fr: AUTO_THEME_LABELS_FR, de: AUTO_THEME_LABELS_DE });
  return classic;
}

/* ------------------------------------------------------------------ */
/* Selección de nodos por alcance                                      */
/* ------------------------------------------------------------------ */

/**
 * Nodos del alcance con su profundidad (raíz = 0). Orden determinista BFS
 * (`orderedNodes(map)` filtrado). Tolerante a opciones ausentes o basura.
 */
export function selectAutoEffectNodes(
  map: EnramadaMap,
  opts: Pick<AutoEffectsOptions, "scope" | "maxLevel" | "includeRoot">,
): Array<{ node: EnramadaNode; depth: number }> {
  if (!map || !Array.isArray(map.nodes) || map.nodes.length === 0) return [];
  const o = (opts ?? {}) as Partial<Pick<AutoEffectsOptions, "scope" | "maxLevel" | "includeRoot">>;
  const scope = cleanScope(o.scope);
  const includeRoot = cleanIncludeRoot(o.includeRoot);
  const maxLevel = cleanMaxLevel(o.maxLevel);

  const root = rootOf(map);
  const ordered = orderedNodes(map);
  /* Orden BFS: el padre siempre va antes que sus hijos, así la profundidad se
   * resuelve en una pasada; un nodo huérfano (sin padre conocido) cae a 0. */
  const depthById = new Map<string, number>();
  for (const n of ordered) {
    if (n.parentId === null || (root !== null && n.id === root.id)) {
      depthById.set(n.id, 0);
      continue;
    }
    const pd = depthById.get(n.parentId);
    depthById.set(n.id, pd === undefined ? 0 : pd + 1);
  }
  const hasChild = new Set<string>();
  for (const n of map.nodes) {
    if (typeof n.parentId === "string" && n.parentId !== "") hasChild.add(n.parentId);
  }

  const out: Array<{ node: EnramadaNode; depth: number }> = [];
  for (const n of ordered) {
    const depth = depthById.get(n.id) ?? 0;
    const isRoot = root !== null && n.id === root.id;
    if (scope === "levels") {
      if (isRoot) {
        if (includeRoot) out.push({ node: n, depth: 0 });
        continue;
      }
      if (depth >= 1 && depth <= maxLevel) out.push({ node: n, depth });
      continue;
    }
    if (isRoot && !includeRoot) continue;
    if (scope === "leaves") {
      if (hasChild.has(n.id)) continue;
      out.push({ node: n, depth });
      continue;
    }
    /* scope === "all" */
    out.push({ node: n, depth });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Simulación compartida por preview / apply                           */
/* ------------------------------------------------------------------ */

interface AutoPlan {
  selected: Array<{ node: EnramadaNode; depth: number }>;
  pool: EnramadaEffectId[];
  plan: Array<{ id: string; effect: EnramadaEffectId }>;
}

/** Rama principal de cada nodo: hijo directo de la raíz; la raíz es su rama. */
function buildBranchOf(map: EnramadaMap): (id: string) => string {
  const root = rootOf(map);
  const parent = new Map<string, string | null>();
  for (const n of map.nodes) parent.set(n.id, n.parentId ?? null);
  const rootId = root ? root.id : null;
  return (id: string): string => {
    let cur = id;
    let guard = 0;
    while (guard++ <= map.nodes.length + 1) {
      const p = parent.get(cur);
      if (p === null || p === undefined || p === "") return cur;
      if (rootId !== null && (cur === rootId || p === rootId)) return cur;
      cur = p;
    }
    return id;
  };
}

function planAutoEffects(map: EnramadaMap, opts: AutoEffectsOptions): AutoPlan {
  const o = (opts ?? {}) as Partial<AutoEffectsOptions>;
  const selected = selectAutoEffectNodes(map, {
    scope: o.scope as AutoEffectScope,
    maxLevel: o.maxLevel,
    includeRoot: o.includeRoot,
  });
  const pool = autoEffectPool(map, cleanMode(o.mode));
  const strategy = cleanStrategy(o.strategy);
  const moderate = o.moderate !== false;
  const keepExisting = o.keepExisting === true;
  const plan: Array<{ id: string; effect: EnramadaEffectId }> = [];
  if (pool.length === 0 || selected.length === 0 || !map || !Array.isArray(map.nodes)) {
    return { selected, pool, plan };
  }
  const seed = typeof map.seed === "number" ? map.seed : 0;
  const offset = stableHash(seed, OFFSET_KEY) % pool.length;

  /* Estrategia clásica sin moderación: rotación pura del pool en orden BFS. */
  if (strategy === "rotate" && !moderate) {
    for (let i = 0; i < selected.length; i++) {
      const node = selected[i].node;
      if (keepExisting && node.effect) continue;
      const effect = pool[(i + offset) % pool.length];
      if (node.effect === effect) continue;
      plan.push({ id: node.id, effect });
    }
    return { selected, pool, plan };
  }

  const branchOf = buildBranchOf(map);
  const selectedIds = new Set(selected.map((s) => s.node.id));
  const existing: Array<{ branch: string; effect: EnramadaEffectId }> = [];
  for (const n of map.nodes) {
    if (!isEnramadaEffect(n.effect) || n.effect === "typewriter") continue;
    if (selectedIds.has(n.id) && !keepExisting) continue; // se reemplaza en el alcance
    existing.push({ branch: branchOf(n.id), effect: n.effect });
  }

  const cands: SemanticEffectCandidate[] = [];
  const nodeById = new Map<string, EnramadaNode>();
  for (const s of selected) {
    const n = s.node;
    nodeById.set(n.id, n);
    if (keepExisting && n.effect) continue;
    if (strategy === "rotate") {
      cands.push({ id: n.id, branch: branchOf(n.id), text: "", roles: [], trivial: isTrivialNode(n) });
    } else {
      const info = nodeSemanticInfo(n);
      cands.push({ id: n.id, branch: branchOf(n.id), text: info.text, roles: info.roles, trivial: isTrivialNode(n) });
    }
  }
  const picks = planSemanticEffectPicks(cands, {
    pool,
    restrictSemanticToPool: true,
    fallbackPool: pool,
    moderate,
    maxEffects: o.maxEffects,
    maxRatio: o.maxRatio,
    totalNodes: map.nodes.length,
    existing,
    rotateOffset: offset,
    strongMinScore: AUTO_EFFECTS_STRONG_MIN_SCORE,
  });
  for (const p of picks) {
    const node = nodeById.get(p.id);
    if (!node || node.effect === p.effect) continue;
    plan.push(p);
  }
  return { selected, pool, plan };
}

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

/**
 * Simula la asignación sin tocar el mapa: devuelve el pool, la etiqueta y la
 * lista exacta de nodos que cambiarían (misma lógica que `applyAutoEffects`).
 */
export function previewAutoEffects(map: EnramadaMap, opts: AutoEffectsOptions): AutoEffectsPreview {
  const { selected, pool, plan } = planAutoEffects(map, opts);
  const o = (opts ?? {}) as Partial<AutoEffectsOptions>;
  const total = map && Array.isArray(map.nodes) ? map.nodes.length : 0;
  return {
    total,
    targets: plan.length,
    skipped: Math.max(0, selected.length - plan.length),
    pool,
    poolLabel: autoEffectPoolLabel(map, cleanMode(o.mode)),
    assignedPreview: plan,
  };
}

/**
 * Asigna los efectos del alcance en UNA nueva copia inmutable del mapa.
 * `effectMs` se conserva; los nodos que no cambian mantienen su referencia.
 * Si nada cambia devuelve el MISMO mapa (`assigned: 0`).
 */
export function applyAutoEffects(map: EnramadaMap, opts: AutoEffectsOptions): AutoEffectsResult {
  const { selected, plan } = planAutoEffects(map, opts);
  const skippedAll = selected.length;
  if (plan.length === 0 || !map || !Array.isArray(map.nodes)) {
    return { map, assigned: 0, skipped: skippedAll };
  }
  const wanted = new Map<string, EnramadaEffectId>();
  for (const p of plan) wanted.set(p.id, p.effect);
  let changed = 0;
  const nodes = map.nodes.map((n) => {
    const effect = wanted.get(n.id);
    if (effect === undefined || n.effect === effect) return n;
    changed++;
    return { ...n, effect };
  });
  if (changed === 0) return { map, assigned: 0, skipped: skippedAll };
  return {
    map: { ...map, nodes },
    assigned: changed,
    skipped: Math.max(0, skippedAll - changed),
  };
}

/**
 * Quita `effect` y `effectMs` de los nodos del alcance (ignora `keepExisting`).
 * Inmutable: si no había nada que quitar devuelve el MISMO mapa (`cleared: 0`).
 */
export function clearAutoEffects(
  map: EnramadaMap,
  opts: Pick<AutoEffectsOptions, "scope" | "maxLevel" | "includeRoot">,
): { map: EnramadaMap; cleared: number } {
  const selected = selectAutoEffectNodes(map, opts);
  const ids = new Set<string>();
  for (const { node } of selected) {
    if (node.effect !== undefined || node.effectMs !== undefined) ids.add(node.id);
  }
  if (ids.size === 0) return { map, cleared: 0 };
  let cleared = 0;
  const nodes = map.nodes.map((n) => {
    if (!ids.has(n.id)) return n;
    if (n.effect === undefined && n.effectMs === undefined) return n;
    cleared++;
    const copy: EnramadaNode = { ...n };
    delete copy.effect;
    delete copy.effectMs;
    return copy;
  });
  if (cleared === 0) return { map, cleared: 0 };
  return { map: { ...map, nodes }, cleared };
}

/** Nombres de temas clásicos con pool temático propio (para sondas y UI). */
export const CLASSIC_THEME_POOL_NAMES: readonly string[] = ENRAMADA_THEMES.filter(
  (t) => Array.isArray(CLASSIC_THEME_EFFECT_POOLS[t]) && CLASSIC_THEME_EFFECT_POOLS[t].length > 0,
);
