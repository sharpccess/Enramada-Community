


























import { inheritedLink, type EnramadaMap, type EnramadaNode } from "./model";
import { cxPick, type Lang } from "./i18nLocal";

const clampNum = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const finiteOr = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/* ------------------------------------------------------------------ */
/* A) Biomas de rama                                                   */
/* ------------------------------------------------------------------ */

export interface BranchBiome {
  key: "bosque" | "liana" | "luz" | "cristal" | "general";
  labelEs: string;
  labelEn: string;
  labelPt: string;
  labelFr: string;
  labelDe: string;
  tint: string;
  glow: string;
  emoji?: string;
}

/**
 * Catálogo de biomas de rama (congelado). `tint` y `glow` son hex `#rrggbb`
 * para poder mezclarse con el acento del tema sin ambigüedad; `general` es el
 * bioma neutro de los nexos sin familia propia (tronco, cable, cinta…).
 */
export const BRANCH_BIOMES: Readonly<Record<BranchBiome["key"], BranchBiome>> = Object.freeze({
  bosque: Object.freeze({
    key: "bosque",
    labelEs: "Bosque",
    labelEn: "Forest",
    labelPt: "Bosque",
    labelFr: "Forêt",
    labelDe: "Wald",
    tint: "#b98a52",
    glow: "#ffd27a",
    emoji: "🌳",
  }),
  liana: Object.freeze({
    key: "liana",
    labelEs: "Liana",
    labelEn: "Liana",
    labelPt: "Liana",
    labelFr: "Liane",
    labelDe: "Liane",
    tint: "#3fae6a",
    glow: "#9cffb0",
    emoji: "🌿",
  }),
  luz: Object.freeze({
    key: "luz",
    labelEs: "Luz viva",
    labelEn: "Living light",
    labelPt: "Luz viva",
    labelFr: "Lumière vive",
    labelDe: "Lebendiges Licht",
    tint: "#38c8ff",
    glow: "#aef6ff",
    emoji: "✨",
  }),
  cristal: Object.freeze({
    key: "cristal",
    labelEs: "Cristal",
    labelEn: "Crystal",
    labelPt: "Cristal",
    labelFr: "Cristal",
    labelDe: "Kristall",
    tint: "#9a7bff",
    glow: "#e0d0ff",
    emoji: "💎",
  }),
  general: Object.freeze({
    key: "general",
    labelEs: "General",
    labelEn: "General",
    labelPt: "Geral",
    labelFr: "Général",
    labelDe: "Allgemein",
    tint: "#8a94a6",
    glow: "#dfe6f2",
  }),
});

const BIOME_BOSQUE_LINKS: ReadonlySet<string> = new Set(["bark", "bosque"]);
const BIOME_LIANA_LINKS: ReadonlySet<string> = new Set(["vine", "liana", "tentacle", "coral"]);
const BIOME_LUZ_LINKS: ReadonlySet<string> = new Set(["neon", "energy", "bolt"]);
const BIOME_CRISTAL_LINKS: ReadonlySet<string> = new Set(["crystal"]);

function normalizeLinkKey(link: unknown): string {
  return typeof link === "string" ? link.trim().toLowerCase() : "";
}

/**
 * Bioma de un nexo por su nombre (`link` del nodo o cadena heredada):
 *   bark/bosque → bosque · vine/liana/tentacle/coral → liana ·
 *   neon/energy/bolt → luz viva · crystal → cristal · resto → general.
 * Tolera mayúsculas, espacios, null, undefined y cualquier texto raro.
 */
export function biomeOfLink(link: string | null | undefined): BranchBiome {
  const k = normalizeLinkKey(link);
  if (BIOME_BOSQUE_LINKS.has(k)) return BRANCH_BIOMES.bosque;
  if (BIOME_LIANA_LINKS.has(k)) return BRANCH_BIOMES.liana;
  if (BIOME_LUZ_LINKS.has(k)) return BRANCH_BIOMES.luz;
  if (BIOME_CRISTAL_LINKS.has(k)) return BRANCH_BIOMES.cristal;
  return BRANCH_BIOMES.general;
}

type Rgb = readonly [number, number, number];

/** Hex `#rgb` o `#rrggbb` (tolera espacios/mayúsculas) → RGB; resto → null. */
function parseHexColor(raw: unknown): Rgb | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase();
  const m3 = /^#([0-9a-f]{3})$/.exec(s);
  if (m3) {
    const h = m3[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  const m6 = /^#([0-9a-f]{6})$/.exec(s);
  if (!m6) return null;
  const n = parseInt(m6[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(rgb: Rgb): string {
  const ch = (v: number): string =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${ch(rgb[0])}${ch(rgb[1])}${ch(rgb[2])}`;
}

/** Peso del tinte del bioma en la mezcla con el acento del tema (0.62 tinte / 0.38 acento). */
const BIOME_TINT_WEIGHT = 0.62;

/**
 * Acento de rama para un nexo: mezcla determinista del tinte de su bioma con
 * el acento del tema (`themeAccent`, hex `#rgb`/`#rrggbb`).
 *  - Biomas con familia: 62 % tinte + 38 % acento.
 *  - Bioma `general`: el acento del tema tal cual (normalizado a `#rrggbb`).
 *  - Acento ilegible: el tinte del bioma (nunca NaN ni basura).
 */
export function biomeAccentFor(link: string | null | undefined, themeAccent: string): string {
  const biome = biomeOfLink(link);
  const accent = parseHexColor(themeAccent);
  const tint = parseHexColor(biome.tint) ?? [138, 148, 166];
  if (biome.key === "general") return rgbToHex(accent ?? tint);
  if (!accent) return rgbToHex(tint);
  const k = BIOME_TINT_WEIGHT;
  return rgbToHex([
    tint[0] * k + accent[0] * (1 - k),
    tint[1] * k + accent[1] * (1 - k),
    tint[2] * k + accent[2] * (1 - k),
  ]);
}

type EdgeNodeLike = Pick<EnramadaNode, "id" | "parentId" | "link">;

/**
 * Bioma de la arista que entra en `node` (hacia su padre): usa su `link`
 * explícito o, si falta, el heredado con `inheritedLink(node, map)` (la del
 * padre/ancestro más cercano con enlace; `trunk` si ninguno). Sin mapa, acepta
 * `parent` como pista directa. Raíz sin enlace, nodos nulos o datos raros →
 * bioma `general`. Determinista y tolerante a ciclos.
 */
export function biomeForEdge(
  node: EdgeNodeLike | null | undefined,
  parent?: EdgeNodeLike | null,
  map?: EnramadaMap | readonly EnramadaNode[] | null,
): BranchBiome {
  if (!node || typeof node !== "object") return BRANCH_BIOMES.general;
  if (typeof node.link === "string" && node.link.trim() !== "") return biomeOfLink(node.link);
  if (map) {
    const link = inheritedLink(node, map);
    if (link !== "trunk") return biomeOfLink(link);
  }
  if (parent && typeof parent === "object" && typeof parent.link === "string" && parent.link.trim() !== "") {
    return biomeOfLink(parent.link);
  }
  return BRANCH_BIOMES.general;
}

/* ------------------------------------------------------------------ */
/* B) Cámara con dirección (shots)                                     */
/* ------------------------------------------------------------------ */

export type DirectorShot = "establish" | "pair-reveal" | "land-closeup" | "travel" | "celebrate";

export interface DirectorShotSpec {
  kind: DirectorShot;
  holdBiasMs: number;
  zoomBias: number;
  panBias: number;
  ease: "smootherstep" | "cubic" | "back";
}

/**
 * Sesgos sutiles por tipo de plano (congelados): pausa extra 0–250 ms, zoom
 * 0.92–1.08 y desplazamiento lateral de pocos px. Nada de saltos ni zooms
 * agresivos: el «director» sólo inclina la cámara, no la sacude.
 */
export const DIRECTOR_SHOTS: Readonly<Record<DirectorShot, DirectorShotSpec>> = Object.freeze({
  /** Apertura: plano algo más abierto, pausa generosa y curva muy suave. */
  establish: Object.freeze({
    kind: "establish",
    holdBiasMs: 240,
    zoomBias: 0.94,
    panBias: -4,
    ease: "smootherstep",
  }),
  /** Revelado en pareja padre→hijo (o hermanos): pausa media, sin zoom ni pan. */
  "pair-reveal": Object.freeze({
    kind: "pair-reveal",
    holdBiasMs: 160,
    zoomBias: 0.98,
    panBias: 0,
    ease: "cubic",
  }),
  /** Aterrizaje en primer plano: leve acercamiento y pausa corta. */
  "land-closeup": Object.freeze({
    kind: "land-closeup",
    holdBiasMs: 90,
    zoomBias: 1.04,
    panBias: 2,
    ease: "cubic",
  }),
  /** Viaje a otra rama: plano un poco más abierto, pan mínimo y curva larga. */
  travel: Object.freeze({
    kind: "travel",
    holdBiasMs: 60,
    zoomBias: 0.96,
    panBias: 6,
    ease: "smootherstep",
  }),
  /** Celebración (fin de acto / clímax / cierre): pausa máxima, asentamiento con `back`. */
  celebrate: Object.freeze({
    kind: "celebrate",
    holdBiasMs: 250,
    zoomBias: 1.02,
    panBias: -3,
    ease: "back",
  }),
});

/** Especificación de plano por tipo (copia); tipo desconocido o basura → `travel`. */
export function directorShotSpec(kind: DirectorShot | string | null | undefined): DirectorShotSpec {
  const k = typeof kind === "string" ? kind.trim().toLowerCase() : "";
  if (
    k === "establish" ||
    k === "pair-reveal" ||
    k === "land-closeup" ||
    k === "travel" ||
    k === "celebrate"
  ) {
    return { ...DIRECTOR_SHOTS[k] };
  }
  return { ...DIRECTOR_SHOTS.travel };
}

/** Nodo mínimo que necesita el director (compatible con `EnramadaNode`). */
export interface DirectorNodeLike {
  id?: string | null;
  parentId?: string | null;
  /** El nodo acaba de revelarse en escena (nuevo). */
  isNew?: boolean;
  /** Alias tolerantes de `isNew`. */
  fresh?: boolean;
  justAdded?: boolean;
  revealed?: boolean;
}

/** Contexto opcional del salto: además de `first/sameParent/contentShown`, admite el paso del guion. */
export interface DirectorShotOptions {
  /** Primer paso del espectáculo ⇒ `establish`. */
  first?: boolean;
  /** Fuerza si el nuevo nodo comparte padre con el anterior; si falta se deduce de `parentId`. */
  sameParent?: boolean;
  /** Hay panel de contenido abierto: un viaje a otra rama se cambia por `land-closeup`. */
  contentShown?: boolean;
  /** Último paso del acto (`ShowStep.lastOfAct`). */
  lastOfAct?: boolean;
  /** Último paso del espectáculo (`ShowStep.lastOfShow`). */
  lastOfShow?: boolean;
  /** Tipo de acto en curso (`ShowStep.actKind`): `climax` y `closing` celebran. */
  actKind?: string | null;
  /** Paso del guion (`ShowStep`): alternativa directa a `lastOfAct/lastOfShow/actKind`. */
  step?: { lastOfAct?: boolean; lastOfShow?: boolean; actKind?: string | null } | null;
  /** Fuerza la celebración. */
  celebrate?: boolean;
}

interface DirectorNodeInfo {
  id: string;
  parentId: string | null;
  isNew: boolean;
}

function cleanDirectorNode(node: unknown): DirectorNodeInfo | null {
  if (!node || typeof node !== "object") return null;
  const r = node as DirectorNodeLike;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  const rawParent = typeof r.parentId === "string" ? r.parentId.trim() : "";
  const parentId = rawParent && rawParent !== id ? rawParent : null;
  const isNew = r.isNew === true || r.fresh === true || r.justAdded === true || r.revealed === true;
  return { id, parentId, isNew };
}

function cleanActKind(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim().toLowerCase();
  return s === "opening" || s === "act" || s === "climax" || s === "closing" ? s : "";
}

/**
 * Elige el plano del director para la transición `prevNode → nextNode`:
 *  1. `first` (o sin nodo previo) ⇒ `establish` (apertura).
 *  2. Sin nodo siguiente ⇒ `land-closeup` (asentarse donde estamos).
 *  3. Momento de celebración: `celebrate`, `lastOfShow`, `lastOfAct` (salvo
 *     que el acto sea `opening`), `actKind === "climax" | "closing"` o su
 *     equivalente en `opts.step` ⇒ `celebrate`.
 *  4. `next` es nuevo (`isNew`/`fresh`/`justAdded`/`revealed`):
 *       · mismo padre que `prev` (`sameParent` o mismo `parentId`) ⇒ `pair-reveal`;
 *       · otro padre ⇒ `travel` (o `land-closeup` si `contentShown`).
 *  5. `next` no es nuevo ⇒ `land-closeup` (cambio de foco / aterrizaje).
 * Puro, determinista y tolerante a nodos y opciones basura.
 */
export function directorShotFor(
  prevNode: DirectorNodeLike | null | undefined,
  nextNode: DirectorNodeLike | null | undefined,
  opts: DirectorShotOptions = {},
): DirectorShot {
  const o: DirectorShotOptions = opts && typeof opts === "object" ? opts : {};
  const prev = cleanDirectorNode(prevNode);
  const next = cleanDirectorNode(nextNode);
  if (o.first === true || !prev) return "establish";
  if (!next) return "land-closeup";
  const step = o.step && typeof o.step === "object" ? o.step : null;
  const actKind = cleanActKind(o.actKind ?? step?.actKind);
  const wantsCelebrate =
    o.celebrate === true ||
    o.lastOfShow === true ||
    step?.lastOfShow === true ||
    actKind === "climax" ||
    actKind === "closing" ||
    ((o.lastOfAct === true || step?.lastOfAct === true) && actKind !== "opening");
  if (wantsCelebrate) return "celebrate";
  if (next.isNew) {
    const sameParent =
      o.sameParent === true ||
      (prev.parentId !== null && next.parentId !== null && prev.parentId === next.parentId);
    if (sameParent) return "pair-reveal";
    return o.contentShown === true ? "land-closeup" : "travel";
  }
  return "land-closeup";
}

/** Pista de movimiento derivada de un plano (la consume la cámara/animación). */
export interface DirectorMotionHint {
  extraHoldMs: number;
  zoomFactor: number;
  anticipationMs: number;
}

const NEUTRAL_MOTION_HINT: DirectorMotionHint = { extraHoldMs: 0, zoomFactor: 1, anticipationMs: 0 };

/**
 * Traduce los sesgos de un plano a pistas concretas y contenidas:
 *  - `extraHoldMs` = `holdBiasMs` acotado a 0–250 ms;
 *  - `zoomFactor` = `zoomBias` acotado a 0.92–1.08;
 *  - `anticipationMs` = pequeña anticipación según easing (back 140 ms,
 *    cubic 90 ms, smootherstep 50 ms).
 * Con `reduced` (movimiento reducido) o spec inválido ⇒ `{ 0, 1, 0 }`.
 */
export function directorMotionHint(
  spec: DirectorShotSpec | null | undefined,
  reduced = false,
): DirectorMotionHint {
  if (reduced === true) return { ...NEUTRAL_MOTION_HINT };
  if (!spec || typeof spec !== "object") return { ...NEUTRAL_MOTION_HINT };
  const extraHoldMs = Math.round(clampNum(finiteOr(spec.holdBiasMs, 0), 0, 250));
  const zoomFactor = clampNum(finiteOr(spec.zoomBias, 1), 0.92, 1.08);
  const ease = spec.ease === "back" || spec.ease === "cubic" || spec.ease === "smootherstep" ? spec.ease : "cubic";
  const anticipationMs =
    ease === "back" ? 140 : ease === "cubic" ? GAME_FEEL.anticipationMs : Math.round(GAME_FEEL.anticipationMs * 0.55);
  return { extraHoldMs, zoomFactor, anticipationMs };
}

/* ------------------------------------------------------------------ */
/* C) Hitos cinemáticos («boss moments»)                               */
/* ------------------------------------------------------------------ */

export interface MilestoneCue {
  key: "act-complete" | "branch-complete" | "climax" | "closing";
  labelEs: string;
  labelEn: string;
  labelPt: string;
  labelFr: string;
  labelDe: string;
  intensity: "sutil" | "notable" | "gran";
  effectHint: string;
}

/** Catálogo de hitos (congelado): etiquetas, intensidad y pista de efecto. */
export const MILESTONE_CUES: Readonly<Record<MilestoneCue["key"], MilestoneCue>> = Object.freeze({
  "act-complete": Object.freeze({
    key: "act-complete",
    labelEs: "Acto completado",
    labelEn: "Act completed",
    labelPt: "Ato concluído",
    labelFr: "Acte terminé",
    labelDe: "Akt abgeschlossen",
    intensity: "sutil",
    effectHint: "onda breve en el borde, brillo tenue y pausa corta",
  }),
  "branch-complete": Object.freeze({
    key: "branch-complete",
    labelEs: "Rama completada",
    labelEn: "Branch completed",
    labelPt: "Ramo concluído",
    labelFr: "Branche terminée",
    labelDe: "Zweig abgeschlossen",
    intensity: "notable",
    effectHint: "pulso de savia por la rama, destello verde-dorado y chispas suaves",
  }),
  climax: Object.freeze({
    key: "climax",
    labelEs: "Clímax",
    labelEn: "Climax",
    labelPt: "Clímax",
    labelFr: "Climax",
    labelDe: "Höhepunkt",
    intensity: "gran",
    effectHint: "destello cálido, chispas doradas y pausa extra antes de avanzar",
  }),
  closing: Object.freeze({
    key: "closing",
    labelEs: "Cierre del espectáculo",
    labelEn: "Show closing",
    labelPt: "Encerramento do espetáculo",
    labelFr: "Clôture du spectacle",
    labelDe: "Abschluss der Show",
    intensity: "notable",
    effectHint: "luz que baja con suavidad, pétalos lentos y pausa larga",
  }),
});

/** Documento o mapa mínimo que entiende `detectMilestones` (compatible con `EnramadaDoc`/`EnramadaMap`). */
export interface MilestoneDocLike {
  nodes?: unknown;
  show?: unknown;
}

export interface MilestoneOptions {
  /** El recorrido está en su último paso ⇒ hito `closing`. */
  lastStep?: boolean;
  /**
   * Tipos de acto mostrados hasta ahora, en orden, con una entrada por paso
   * (el último elemento = acto en curso). Sirve para detectar la entrada al
   * clímax/cierre y el paso de un acto a otro.
   */
  shownActKinds?: string[];
}

interface MilestoneNodeInfo {
  id: string;
  parentId: string | null;
  done: boolean;
}

/** Extrae nodos tolerantes del documento: id, padre y «tarea hecha» (`task.status === "done"`). */
function milestoneNodesOf(doc: unknown): MilestoneNodeInfo[] | null {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return null;
  const raw = (doc as MilestoneDocLike).nodes;
  if (!Array.isArray(raw)) return null;
  const out: MilestoneNodeInfo[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const rawParent = typeof rec.parentId === "string" ? rec.parentId.trim() : "";
    const parentId = rawParent && rawParent !== id ? rawParent : null;
    const task = rec.task;
    const done =
      !!task && typeof task === "object" && !Array.isArray(task) && (task as Record<string, unknown>).status === "done";
    out.push({ id, parentId, done });
  }
  return out;
}

/** Tipos de acto válidos de `doc.show.acts` (null si no hay guion legible). */
function showActKindsOf(doc: unknown): string[] | null {
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return null;
  const show = (doc as MilestoneDocLike).show;
  if (!show || typeof show !== "object" || Array.isArray(show)) return null;
  const acts = (show as { acts?: unknown }).acts;
  if (!Array.isArray(acts)) return null;
  const out: string[] = [];
  for (const act of acts) {
    if (!act || typeof act !== "object" || Array.isArray(act)) continue;
    const kind = cleanActKind((act as Record<string, unknown>).kind);
    if (kind) out.push(kind);
  }
  return out;
}

function cleanShownKinds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) {
    const k = cleanActKind(v);
    if (k) out.push(k);
    if (out.length >= 4096) break;
  }
  return out;
}

/** Hijos directos por id de padre (sólo padres presentes en la lista; orden del array). */
function childrenOfMilestoneNodes(nodes: readonly MilestoneNodeInfo[]): Map<string, MilestoneNodeInfo[]> {
  const ids = new Set<string>();
  for (const n of nodes) ids.add(n.id);
  const map = new Map<string, MilestoneNodeInfo[]>();
  for (const n of nodes) {
    if (n.parentId === null || !ids.has(n.parentId)) continue;
    const arr = map.get(n.parentId);
    if (arr) arr.push(n);
    else map.set(n.parentId, [n]);
  }
  return map;
}

function depthInMilestoneNodes(
  total: number,
  byId: Map<string, MilestoneNodeInfo>,
  id: string,
): number {
  let depth = 0;
  let cur = byId.get(id);
  const seen = new Set<string>();
  while (cur && cur.parentId !== null && depth <= total) {
    if (seen.has(cur.id)) break;
    seen.add(cur.id);
    cur = byId.get(cur.parentId);
    depth++;
  }
  return depth;
}

/**
 * Hito `branch-complete`: algún padre que ya existía en `prevDoc` (con ≥ 1
 * hijo) pasa de NO tener todos los hijos hechos a tenerlos TODOS hechos
 * (`task.status === "done"`). Hijos sin tarea cuentan como no hechos, así que
 * un documento sin tareas nunca dispara. Si varios padres cumplen a la vez
 * (p. ej. en cascada), gana el más profundo (empate: el primero en el doc).
 */
function branchCompleteCue(prevDoc: unknown, nextNodes: readonly MilestoneNodeInfo[]): MilestoneCue | null {
  const prevNodes = milestoneNodesOf(prevDoc);
  if (!prevNodes) return null;
  const prevById = new Map<string, MilestoneNodeInfo>();
  for (const n of prevNodes) if (!prevById.has(n.id)) prevById.set(n.id, n);
  const nextById = new Map<string, MilestoneNodeInfo>();
  for (const n of nextNodes) if (!nextById.has(n.id)) nextById.set(n.id, n);
  const prevKids = childrenOfMilestoneNodes(prevNodes);
  const nextKids = childrenOfMilestoneNodes(nextNodes);
  let bestDepth = -1;
  let found = false;
  const visited = new Set<string>();
  for (const n of nextNodes) {
    if (visited.has(n.id)) continue;
    visited.add(n.id);
    const kids = nextKids.get(n.id);
    if (!kids || kids.length === 0) continue;
    if (!prevById.has(n.id)) continue;
    const before = prevKids.get(n.id);
    if (!before || before.length === 0) continue;
    const wasComplete = before.every((k) => k.done);
    const isComplete = kids.every((k) => k.done);
    if (wasComplete || !isComplete) continue;
    const depth = depthInMilestoneNodes(nextNodes.length, nextById, n.id);
    if (depth > bestDepth) {
      bestDepth = depth;
      found = true;
    }
  }
  return found ? { ...MILESTONE_CUES["branch-complete"] } : null;
}

const MILESTONE_RANK: Record<MilestoneCue["key"], number> = {
  climax: 0,
  closing: 1,
  "branch-complete": 2,
  "act-complete": 3,
};

/** Tope de avisos por llamada (anti-ruido): 1–2 hitos como máximo. */
const MILESTONES_MAX_PER_CALL = 2;

/**
 * Detecta hitos cinemáticos entre dos documentos (o mapas) consecutivos, sin
 * estado global y sin lanzar nunca (basura/undefined ⇒ `[]`). Como máximo
 * devuelve 2 avisos, ordenados por importancia (clímax › cierre › rama › acto):
 *
 *  · `branch-complete`: un padre existente en ambos pasa a tener todos sus
 *    hijos con `task.status === "done"` (antes no lo estaban todos).
 *  · `climax` / `closing`: se entra en un acto `climax`/`closing` de
 *    `nextDoc.show.acts`. Con `opts.shownActKinds` (una entrada por paso, la
 *    última = acto en curso) se detecta la primera vez que aparece el tipo.
 *    Sin `shownActKinds`, se detecta que el guion gana un acto `climax` o
 *    `closing` que el guion anterior (existente) no tenía.
 *  · `closing` también con `opts.lastStep === true` (último paso del recorrido).
 *  · `act-complete`: con `shownActKinds`, al cambiar de un acto `act`/`climax`
 *    a otro tipo distinto que no sea `closing` (el acto anterior terminó).
 */
export function detectMilestones(
  prevDoc: MilestoneDocLike | null | undefined,
  nextDoc: MilestoneDocLike | null | undefined,
  opts: MilestoneOptions | null = {},
): MilestoneCue[] {
  try {
    const o: MilestoneOptions = opts && typeof opts === "object" ? opts : {};
    const nextNodes = milestoneNodesOf(nextDoc);
    if (!nextNodes) return [];
    const cues: MilestoneCue[] = [];

    /* 1) Rama recién completada. */
    const branch = branchCompleteCue(prevDoc, nextNodes);
    if (branch) cues.push(branch);

    /* 2) Actos del espectáculo (clímax, cierre, acto completado). */
    const nextKinds = showActKindsOf(nextDoc) ?? [];
    const shown = cleanShownKinds(o.shownActKinds);
    if (nextKinds.length > 0 && shown.length > 0) {
      const last = shown[shown.length - 1];
      const prevKind = shown.length >= 2 ? shown[shown.length - 2] : "";
      const firstTime = shown.filter((k) => k === last).length === 1;
      if (last === "climax" && firstTime && nextKinds.includes("climax")) {
        cues.push({ ...MILESTONE_CUES.climax });
      }
      if (last === "closing" && firstTime && nextKinds.includes("closing")) {
        cues.push({ ...MILESTONE_CUES.closing });
      }
      if (last !== "closing" && prevKind !== "" && prevKind !== last && (prevKind === "act" || prevKind === "climax")) {
        cues.push({ ...MILESTONE_CUES["act-complete"] });
      }
    } else {
      const prevKinds = showActKindsOf(prevDoc);
      if (prevKinds && prevKinds.length > 0) {
        if (nextKinds.includes("climax") && !prevKinds.includes("climax")) {
          cues.push({ ...MILESTONE_CUES.climax });
        }
        if (nextKinds.includes("closing") && !prevKinds.includes("closing")) {
          cues.push({ ...MILESTONE_CUES.closing });
        }
      }
    }
    if (o.lastStep === true) cues.push({ ...MILESTONE_CUES.closing });

    /* 3) Deduplicar por clave, ordenar por importancia y limitar a 2. */
    const seen = new Set<MilestoneCue["key"]>();
    const unique: MilestoneCue[] = [];
    for (const c of cues) {
      if (seen.has(c.key)) continue;
      seen.add(c.key);
      unique.push(c);
    }
    unique.sort((a, b) => MILESTONE_RANK[a.key] - MILESTONE_RANK[b.key]);
    return unique.slice(0, MILESTONES_MAX_PER_CALL);
  } catch {
    return [];
  }
}

const MILESTONE_MESSAGES: Readonly<
  Record<MilestoneCue["key"], { es: string; en: string; pt: string; fr: string; de: string }>
> = {
  "act-complete": {
    es: "Acto completado. Buen ritmo: el siguiente ya está en camino.",
    en: "Act complete. Nice pacing—the next one is on its way.",
    pt: "Ato concluído. Bom ritmo: o próximo já está a caminho.",
    fr: "Acte terminé. Bon rythme : le suivant est déjà en route.",
    de: "Akt abgeschlossen. Gutes Tempo – der nächste ist schon unterwegs.",
  },
  "branch-complete": {
    es: "Rama completada. Todo lo que colgaba de ella está hecho.",
    en: "Branch complete. Everything on this branch is done.",
    pt: "Ramo concluído. Tudo o que dependia dele está feito.",
    fr: "Branche terminée. Tout ce qui en dépendait est fait.",
    de: "Zweig abgeschlossen. Alles, was daran hing, ist erledigt.",
  },
  climax: {
    es: "Llegamos al clímax. Es el momento de mayor energía de la presentación.",
    en: "We've reached the climax. This is the highest-energy moment of the show.",
    pt: "Chegamos ao clímax. É o momento de maior energia da apresentação.",
    fr: "Nous voici au climax. C'est le moment le plus intense de la présentation.",
    de: "Wir haben den Höhepunkt erreicht. Das ist der energiegeladenste Moment der Präsentation.",
  },
  closing: {
    es: "Cierre del espectáculo. Un recorrido completo, de principio a fin.",
    en: "Show closing. A complete journey from start to finish.",
    pt: "Encerramento do espetáculo. Um percurso completo, do início ao fim.",
    fr: "Clôture du spectacle. Un parcours complet, du début à la fin.",
    de: "Abschluss der Show. Eine vollständige Reise von Anfang bis Ende.",
  },
};

const MILESTONE_FALLBACK_MESSAGE = {
  es: "Hito alcanzado. Buen trabajo.",
  en: "Milestone reached. Well done.",
  pt: "Marco alcançado. Bom trabalho.",
  fr: "Étape franchie. Beau travail.",
  de: "Meilenstein erreicht. Gut gemacht.",
} as const;

/**
 * Frase breve y profesional de celebración para un hito, en `es` | `en` | `pt` | `fr` | `de`.
 * Hito desconocido/nulo ⇒ frase genérica; nunca lanza.
 */
export function milestoneMessage(
  cue: MilestoneCue | null | undefined,
  lang: Lang = "es",
): string {
  const key = cue && typeof cue === "object" ? (cue as MilestoneCue).key : undefined;
  const known =
    key === "act-complete" || key === "branch-complete" || key === "climax" || key === "closing" ? key : null;
  const msg = known ? MILESTONE_MESSAGES[known] : MILESTONE_FALLBACK_MESSAGE;
  return cxPick<string>(msg, lang);
}

/* ------------------------------------------------------------------ */
/* D) Constantes de «game feel»                                        */
/* ------------------------------------------------------------------ */

/**
 * Constantes globales de «game feel», todas contenidas para no cansar:
 *  - `squashMax`: estiramiento máximo al asentarse (1.035 = +3.5 %).
 *  - `swayAmpDeg`: vaivén máximo de ramas (1.2°).
 *  - `parallaxMaxPx`: desplazamiento máximo de paralaje (6 px).
 *  - `breathMs`: ciclo de respiración en reposo (4.2 s).
 *  - `pluckMs`: tirón/resorte al pulsar (260 ms).
 *  - `gustMs`: ráfaga de viento (620 ms).
 *  - `anticipationMs`: anticipación base antes de un gesto (90 ms).
 */
export const GAME_FEEL = {
  squashMax: 1.035,
  swayAmpDeg: 1.2,
  parallaxMaxPx: 6,
  breathMs: 4200,
  pluckMs: 260,
  gustMs: 620,
  anticipationMs: 90,
} as const;

export interface GameFeelOptions {
  reduced?: boolean;
  lowPower?: boolean;
}

/**
 * ¿Se permite el «game feel»? No con movimiento reducido ni en modo de bajo
 * consumo (`lowPower`); en cualquier otro caso sí (también con opciones nulas
 * o basura: sólo `true` desactiva).
 */
export function gameFeelEnabled(opts: GameFeelOptions | null | undefined = {}): boolean {
  if (!opts || typeof opts !== "object") return true;
  return opts.reduced !== true && opts.lowPower !== true;
}
