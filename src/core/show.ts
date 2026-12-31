/**
 * Tropikal Enramada — ESPECTÁCULO v1 (guion puro de la función).
 *
 * Convierte un mapa en un guion de espectáculo: obertura → actos (uno por rama
 * de la raíz) → clímax → cierre. Módulo PURO y DETERMINISTA (sin azar, sin
 * fechas, sin DOM, sin imports de render): sólo depende del modelo.
 *
 * Exporta:
 *  - Catálogo: `SHOW_TEMPLATES`, `SHOW_TEMPLATE_LABELS`, `SHOW_TEMPLATE_HINTS`,
 *    `SHOW_ACT_KIND_LABELS`, `SHOW_SCRIPT_LIMITS`, `SHOW_ACT_PALETTE`,
 *    `SHOW_ACT_EFFECTS`, `SHOW_DEFAULT_STEP_MS`.
 *  - Guion: `emptyShowScript`, `showTemplateScript`, `suggestShowScript`,
 *    `cleanShowScript`, `sameShowScript`.
 *  - Presentación: `buildShowSteps`, `showTotalDurationMs`, `showActColor`.
 */
import type { EnramadaEmphasis, EnramadaMap, EnramadaNode } from "./model";

/* Validadores locales (sin importar runtime de model para evitar ciclos). */
const SHOW_EMPHASES: readonly EnramadaEmphasis[] = ["pulse", "glow", "strobe", "float", "bounce", "orbit"];
function isEnramadaEmphasis(v: unknown): v is EnramadaEmphasis {
  return typeof v === "string" && (SHOW_EMPHASES as readonly string[]).includes(v);
}
function cleanEnramadaColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  const m3 = /^#([0-9a-f]{3})$/.exec(s);
  if (m3) {
    const h = m3[1];
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  return /^#[0-9a-f]{6}$/.test(s) ? s : undefined;
}

/* ------------------------------------------------------------------ */
/* Catálogo de plantillas                                              */
/* ------------------------------------------------------------------ */

export type ShowTemplate = "pitch" | "class" | "launch" | "story";

export const SHOW_TEMPLATES: readonly ShowTemplate[] = ["pitch", "class", "launch", "story"] as const;

export const SHOW_TEMPLATE_LABELS: Record<ShowTemplate, { es: string; en: string; pt: string; fr: string; de: string }> = {
  pitch: { es: "Pitch", en: "Pitch", pt: "Pitch", fr: "Pitch", de: "Pitch" },
  class: { es: "Clase", en: "Class", pt: "Aula", fr: "Cours", de: "Unterricht" },
  launch: { es: "Lanzamiento", en: "Launch", pt: "Lançamento", fr: "Lancement", de: "Launch" },
  story: { es: "Historia", en: "Story", pt: "História", fr: "Histoire", de: "Geschichte" },
};

export const SHOW_TEMPLATE_HINTS: Record<ShowTemplate, { es: string; en: string; pt: string; fr: string; de: string }> = {
  pitch: {
    es: "Directo al grano: pocos actos, ritmo vivo y un clímax que brilla.",
    en: "Straight to the point: few acts, brisk pace and a climax that glows.",
    pt: "Direto ao ponto: poucos atos, ritmo vivo e um clímax que brilha.",
    fr: "Droit au but : peu d'actes, rythme vif et un climax qui brille.",
    de: "Kurz und direkt: wenige Akte, zügiges Tempo und ein glänzender Höhepunkt.",
  },
  class: {
    es: "Explicativo y pausado: más nodos por acto y tiempo para cada idea.",
    en: "Explanatory and calm: more nodes per act and time for every idea.",
    pt: "Explicativo e pausado: mais nós por ato e tempo para cada ideia.",
    fr: "Explicatif et posé : plus de nœuds par acte et du temps pour chaque idée.",
    de: "Erklärend und ruhig: mehr Knoten pro Akt und Zeit für jede Idee.",
  },
  launch: {
    es: "Lanzamiento espectacular: rápido, intenso y con un clímax eléctrico.",
    en: "Spectacular launch: fast, intense and with an electric climax.",
    pt: "Lançamento espetacular: rápido, intenso e com um clímax elétrico.",
    fr: "Lancement spectaculaire : rapide, intense et avec un climax électrique.",
    de: "Spektakulärer Launch: schnell, intensiv und mit elektrischem Höhepunkt.",
  },
  story: {
    es: "Narrativa con alma: recorrido fluido que flota y orbita hasta el final.",
    en: "Soulful narrative: a flowing journey that floats and orbits to the end.",
    pt: "Narrativa com alma: percurso fluido que flutua e orbita até o final.",
    fr: "Récit avec âme : parcours fluide qui flotte et orbite jusqu'à la fin.",
    de: "Erzählung mit Seele: fließender Weg, der bis zum Ende schwebt und kreist.",
  },
};

export function isShowTemplate(v: unknown): v is ShowTemplate {
  return v === "pitch" || v === "class" || v === "launch" || v === "story";
}

/* ------------------------------------------------------------------ */
/* Actos y guion                                                       */
/* ------------------------------------------------------------------ */

export type ShowActKind = "opening" | "act" | "climax" | "closing";

export const SHOW_ACT_KINDS: readonly ShowActKind[] = ["opening", "act", "climax", "closing"] as const;

export const SHOW_ACT_KIND_LABELS: Record<ShowActKind, { es: string; en: string; pt: string; fr: string; de: string }> = {
  opening: { es: "Obertura", en: "Opening", pt: "Abertura", fr: "Ouverture", de: "Eröffnung" },
  act: { es: "Acto", en: "Act", pt: "Ato", fr: "Acte", de: "Akt" },
  climax: { es: "Clímax", en: "Climax", pt: "Clímax", fr: "Climax", de: "Höhepunkt" },
  closing: { es: "Cierre", en: "Closing", pt: "Encerramento", fr: "Clôture", de: "Schluss" },
};

export interface ShowAct {
  id: string;
  kind: ShowActKind;
  title: string;
  nodeIds: string[];
  /** Duración TOTAL del acto en ms (1–20 s); ausente = automático por pasos. */
  durationMs?: number;
  effect?: EnramadaEmphasis;
  color?: string;
}

export interface ShowScript {
  template: ShowTemplate;
  acts: ShowAct[];
}

export const SHOW_SCRIPT_LIMITS = {
  maxActs: 8,
  maxNodesPerAct: 12,
  minDurationMs: 1000,
  maxDurationMs: 20000,
} as const;

/** Paleta de luz por acto (el primero abre y el último cierra). */
export const SHOW_ACT_PALETTE: readonly string[] = [
  "#f4b942",
  "#12a594",
  "#0090ff",
  "#3e63dd",
  "#8e4ec6",
  "#d6409f",
  "#e5484d",
  "#f76b15",
] as const;

export const SHOW_ACT_EFFECTS: readonly EnramadaEmphasis[] = SHOW_EMPHASES;

export const SHOW_DEFAULT_STEP_MS = 5200;

/** Color de luz del acto `index` (cicla la paleta; índices negativos seguros). */
export function showActColor(index: number): string {
  const len = SHOW_ACT_PALETTE.length;
  const i = Number.isFinite(index) ? Math.trunc(index) : 0;
  return SHOW_ACT_PALETTE[((i % len) + len) % len];
}

/* ------------------------------------------------------------------ */
/* Utilidades internas                                                 */
/* ------------------------------------------------------------------ */

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function clampNum(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function clip(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, max).trimEnd();
}

function cleanTitleText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, max).trim();
}

function isActKind(v: unknown): v is ShowActKind {
  return v === "opening" || v === "act" || v === "climax" || v === "closing";
}

/** Duración total de un acto: nº de pasos × paso, acotada a los límites. */
function actDurationMs(steps: number, paceMs: number): number {
  const n = Math.max(1, Math.trunc(steps));
  const raw = Math.round(n * paceMs);
  return clampNum(raw, SHOW_SCRIPT_LIMITS.minDurationMs, SHOW_SCRIPT_LIMITS.maxDurationMs);
}

const ACT_TITLE_MAX = 36;

interface ShowTemplateConfig {
  maxBranchActs: number;
  paceMs: number;
  climaxTail: number;
  openingEffect?: EnramadaEmphasis;
  climaxEffect: EnramadaEmphasis;
  closingEffect?: EnramadaEmphasis;
}

const TEMPLATE_CONFIG: Record<ShowTemplate, ShowTemplateConfig> = {
  pitch: {
    maxBranchActs: 3,
    paceMs: 6500,
    climaxTail: 2,
    openingEffect: "pulse",
    climaxEffect: "glow",
  },
  class: {
    maxBranchActs: 5,
    paceMs: 9000,
    climaxTail: 3,
    climaxEffect: "pulse",
  },
  launch: {
    maxBranchActs: 4,
    paceMs: 3600,
    climaxTail: 2,
    openingEffect: "pulse",
    climaxEffect: "strobe",
    closingEffect: "glow",
  },
  story: {
    maxBranchActs: 5,
    paceMs: 7000,
    climaxTail: 3,
    openingEffect: "float",
    climaxEffect: "orbit",
  },
};

/** Color de un acto intermedio (nunca toca los extremos de la paleta). */
function middleColor(midIndex: number): string {
  const len = SHOW_ACT_PALETTE.length;
  const span = Math.max(1, len - 2);
  return SHOW_ACT_PALETTE[1 + (((midIndex % span) + span) % span)];
}

/* ------------------------------------------------------------------ */
/* Guion vacío / sugerido                                              */
/* ------------------------------------------------------------------ */

/** Guion mínimo: obertura y cierre vacíos (sin nodos). */
export function emptyShowScript(template: ShowTemplate = "pitch"): ShowScript {
  const tpl: ShowTemplate = isShowTemplate(template) ? template : "pitch";
  const last = SHOW_ACT_PALETTE.length - 1;
  return {
    template: tpl,
    acts: [
      {
        id: "opening",
        kind: "opening",
        title: "Apertura",
        nodeIds: [],
        color: SHOW_ACT_PALETTE[0],
      },
      {
        id: "closing",
        kind: "closing",
        title: "Cierre",
        nodeIds: [],
        color: SHOW_ACT_PALETTE[last],
      },
    ],
  };
}

/**
 * Guion sugerido DETERMINISTA para un mapa y una plantilla:
 *  - Obertura: la raíz.
 *  - Un acto por rama directa de la raíz (BFS: ancestro antes que
 *    descendiente; empate por orden en `map.nodes`). Si hay más ramas que
 *    `maxBranchActs`, las sobrantes se fusionan en el último acto.
 *  - Clímax: la cola («cima») de la rama más grande; su acto conserva el
 *    resto, sin duplicar nodos cuando la rama tiene ≥ 2 nodos.
 *  - Cierre: la raíz como resumen final.
 * Ningún nodo no-raíz se pierde si cada grupo cabe en `maxNodesPerAct`.
 */
export function showTemplateScript(map: EnramadaMap, template: ShowTemplate): ShowScript {
  const tpl: ShowTemplate = isShowTemplate(template) ? template : "pitch";
  const cfg = TEMPLATE_CONFIG[tpl];
  const rawNodes: EnramadaNode[] = map && Array.isArray(map.nodes) ? map.nodes : [];
  const byId = new Map<string, EnramadaNode>();
  const list: EnramadaNode[] = [];
  for (const n of rawNodes) {
    if (!n || typeof n.id !== "string" || n.id === "" || byId.has(n.id)) continue;
    byId.set(n.id, n);
    list.push(n);
  }
  if (list.length === 0) return emptyShowScript(tpl);

  const root = list.find((n) => n.parentId === null) ?? list[0];
  const children = new Map<string, EnramadaNode[]>();
  for (const n of list) {
    if (n === root || !n.parentId || n.parentId === n.id || !byId.has(n.parentId)) continue;
    const arr = children.get(n.parentId);
    if (arr) arr.push(n);
    else children.set(n.parentId, [n]);
  }

  const visited = new Set<string>([root.id]);
  const collect = (start: EnramadaNode): string[] => {
    const out: string[] = [];
    const local = new Set<string>([start.id]);
    const queue: EnramadaNode[] = [start];
    while (queue.length > 0) {
      const cur = queue.shift() as EnramadaNode;
      visited.add(cur.id);
      out.push(cur.id);
      for (const kid of children.get(cur.id) ?? []) {
        if (local.has(kid.id)) continue;
        local.add(kid.id);
        queue.push(kid);
      }
    }
    return out;
  };

  /* Ramas = hijos directos de la raíz (orden del mapa); luego huérfanos. */
  const branches: Array<{ root: EnramadaNode; ids: string[] }> = [];
  for (const kid of children.get(root.id) ?? []) {
    if (visited.has(kid.id)) continue;
    branches.push({ root: kid, ids: collect(kid) });
  }
  for (const n of list) {
    if (visited.has(n.id)) continue;
    branches.push({ root: n, ids: collect(n) });
  }

  const rootIds = [root.id];
  const palette = SHOW_ACT_PALETTE;
  const lastColor = palette[palette.length - 1];

  const opening: ShowAct = {
    id: "opening",
    kind: "opening",
    title: "Apertura",
    nodeIds: rootIds.slice(),
    durationMs: actDurationMs(rootIds.length, cfg.paceMs),
  };
  if (cfg.openingEffect) opening.effect = cfg.openingEffect;
  opening.color = palette[0];

  const closing: ShowAct = {
    id: "closing",
    kind: "closing",
    title: "Cierre",
    nodeIds: rootIds.slice(),
    durationMs: actDurationMs(rootIds.length, cfg.paceMs),
  };
  if (cfg.closingEffect) closing.effect = cfg.closingEffect;
  closing.color = lastColor;

  if (branches.length === 0) {
    return { template: tpl, acts: [opening, closing] };
  }

  /* Rama protagonista = la de más nodos (empate: la primera en orden). */
  let primeIdx = 0;
  for (let i = 1; i < branches.length; i++) {
    if (branches[i].ids.length > branches[primeIdx].ids.length) primeIdx = i;
  }
  const prime = branches[primeIdx];
  const branchHeads: string[][] = branches.map((b) => b.ids.slice());
  let climaxIds: string[];
  const primeSize = prime.ids.length;
  if (primeSize >= 2) {
    const tail = Math.max(1, Math.min(cfg.climaxTail, Math.round(primeSize / 3), primeSize - 1));
    climaxIds = prime.ids.slice(primeSize - tail);
    branchHeads[primeIdx] = prime.ids.slice(0, primeSize - tail);
  } else {
    climaxIds = [prime.ids[0]];
  }

  /* Agrupa ramas: las primeras `maxBranchActs` en su acto; el resto al último. */
  const maxNodes = SHOW_SCRIPT_LIMITS.maxNodesPerAct;
  const keepCount = Math.min(branches.length, cfg.maxBranchActs);
  const groups: Array<{ root: EnramadaNode; ids: string[] }> = [];
  for (let i = 0; i < keepCount; i++) {
    groups.push({ root: branches[i].root, ids: branchHeads[i].slice(0, maxNodes) });
  }
  if (branches.length > keepCount && groups.length > 0) {
    /* Reparte las ramas sobrantes entre los actos existentes (mejor encaje
       determinista: el acto más ligero donde quepa entera; si no, el que más
       hueco tenga) para no perder nodos mientras haya capacidad. */
    for (let i = keepCount; i < branches.length; i++) {
      const ids = branches[i].ids;
      let target: { root: EnramadaNode; ids: string[] } | null = null;
      for (const g of groups) {
        if (g.ids.length + ids.length <= maxNodes && (!target || g.ids.length < target.ids.length)) {
          target = g;
        }
      }
      if (!target) {
        for (const g of groups) {
          if (!target || g.ids.length < target.ids.length) target = g;
        }
      }
      if (!target) continue;
      const seen = new Set<string>(target.ids);
      for (const id of ids) {
        if (target.ids.length >= maxNodes) break;
        if (seen.has(id)) continue;
        seen.add(id);
        target.ids.push(id);
      }
    }
  }

  const middle: ShowAct[] = [];
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const n = i + 1;
    const title = cleanTitleText(g.root.title, 80) || `Rama ${n}`;
    middle.push({
      id: `act-${n}`,
      kind: "act",
      title: clip(`Acto ${n} · ${title}`, ACT_TITLE_MAX),
      nodeIds: g.ids.slice(),
      durationMs: actDurationMs(g.ids.length, cfg.paceMs),
      color: middleColor(middle.length),
    });
  }

  const primeTitle = cleanTitleText(prime.root.title, 80) || "Clímax";
  middle.push({
    id: "climax",
    kind: "climax",
    title: clip(`Clímax · ${primeTitle}`, ACT_TITLE_MAX),
    nodeIds: climaxIds.slice(),
    durationMs: actDurationMs(climaxIds.length, cfg.paceMs),
    effect: cfg.climaxEffect,
    color: middleColor(middle.length),
  });

  return { template: tpl, acts: [opening, ...middle, closing] };
}

/** Alias de `showTemplateScript` (plantilla por defecto: "pitch"). */
export function suggestShowScript(map: EnramadaMap, template: ShowTemplate = "pitch"): ShowScript {
  return showTemplateScript(map, template);
}

/* ------------------------------------------------------------------ */
/* Saneado / comparación                                               */
/* ------------------------------------------------------------------ */

const SHOW_TITLE_MAX = 64;
const SHOW_ID_MAX = 64;

/**
 * Sanea un guion crudo (persistencia/carga). Devuelve `undefined` si no hay
 * actos válidos. Garantiza obertura primera y cierre última (sintetiza anclas
 * si faltan), ids únicos, títulos ≤ 64, nodeIds únicos ≤ 12, duración
 * 1000..20000 (o ausente), efecto de `ENRAMADA_EMPHASES` y color hex válido.
 * Idempotente: `cleanShowScript(cleanShowScript(x))` equivale a `clean(x)`.
 */
export function cleanShowScript(raw: unknown): ShowScript | undefined {
  if (!isRec(raw)) return undefined;
  if (!Array.isArray(raw.acts)) return undefined;
  const template: ShowTemplate = isShowTemplate(raw.template) ? raw.template : "pitch";

  const used = new Set<string>();
  const freshId = (): string => {
    let k = 1;
    while (used.has(`act-${k}`)) k++;
    const id = `act-${k}`;
    used.add(id);
    return id;
  };

  const cleaned: ShowAct[] = [];
  for (const item of raw.acts) {
    if (!isRec(item)) continue;
    /* Un objeto sin ninguna señal de acto (ni kind, ni id, ni título, ni
       nodeIds) es basura y se descarta. */
    const hasSignal =
      isActKind(item.kind) ||
      (typeof item.id === "string" && item.id.trim() !== "") ||
      (typeof item.title === "string" && item.title.trim() !== "") ||
      (Array.isArray(item.nodeIds) && item.nodeIds.length > 0);
    if (!hasSignal) continue;
    const kind: ShowActKind = isActKind(item.kind) ? item.kind : "act";
    const rawId = typeof item.id === "string" ? item.id.trim().slice(0, SHOW_ID_MAX) : "";
    let id: string;
    if (rawId && !used.has(rawId)) {
      id = rawId;
      used.add(id);
    } else {
      id = freshId();
    }
    const title = cleanTitleText(item.title, SHOW_TITLE_MAX) || SHOW_ACT_KIND_LABELS[kind].es;

    const nodeIds: string[] = [];
    if (Array.isArray(item.nodeIds)) {
      const seenNodes = new Set<string>();
      for (const v of item.nodeIds) {
        if (typeof v !== "string") continue;
        const s = v.trim();
        if (!s || seenNodes.has(s)) continue;
        seenNodes.add(s);
        nodeIds.push(s);
        if (nodeIds.length >= SHOW_SCRIPT_LIMITS.maxNodesPerAct) break;
      }
    }

    const act: ShowAct = { id, kind, title, nodeIds };
    if (
      typeof item.durationMs === "number" &&
      Number.isFinite(item.durationMs) &&
      item.durationMs > 0
    ) {
      act.durationMs = clampNum(
        Math.round(item.durationMs),
        SHOW_SCRIPT_LIMITS.minDurationMs,
        SHOW_SCRIPT_LIMITS.maxDurationMs,
      );
    }
    if (isEnramadaEmphasis(item.effect)) act.effect = item.effect;
    const color = cleanEnramadaColor(item.color);
    if (color) act.color = color;
    cleaned.push(act);
  }

  if (cleaned.length === 0) return undefined;

  let openingIdx = -1;
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i].kind === "opening") {
      openingIdx = i;
      break;
    }
  }
  let closingIdx = -1;
  for (let i = cleaned.length - 1; i >= 0; i--) {
    if (cleaned[i].kind === "closing") {
      closingIdx = i;
      break;
    }
  }

  const palette = SHOW_ACT_PALETTE;
  const opening: ShowAct =
    openingIdx >= 0
      ? cleaned[openingIdx]
      : {
          id: freshId(),
          kind: "opening",
          title: SHOW_ACT_KIND_LABELS.opening.es,
          nodeIds: [],
          color: palette[0],
        };
  const closing: ShowAct =
    closingIdx >= 0 && closingIdx !== openingIdx
      ? cleaned[closingIdx]
      : {
          id: freshId(),
          kind: "closing",
          title: SHOW_ACT_KIND_LABELS.closing.es,
          nodeIds: [],
          color: palette[palette.length - 1],
        };

  const middle: ShowAct[] = [];
  const middleCap = Math.max(0, SHOW_SCRIPT_LIMITS.maxActs - 2);
  for (let i = 0; i < cleaned.length; i++) {
    if (i === openingIdx || i === closingIdx) continue;
    const act = cleaned[i];
    /* Oberturas/cierres sobrantes se degradan a acto normal. */
    const kind: ShowActKind = act.kind === "opening" || act.kind === "closing" ? "act" : act.kind;
    middle.push(kind === act.kind ? act : { ...act, kind });
    if (middle.length >= middleCap) break;
  }

  return { template, acts: [opening, ...middle, closing] };
}

/** ¿Dos guiones son equivalentes campo a campo? */
export function sameShowScript(a: ShowScript | null | undefined, b: ShowScript | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  if (a.template !== b.template) return false;
  const aa = Array.isArray(a.acts) ? a.acts : [];
  const bb = Array.isArray(b.acts) ? b.acts : [];
  if (aa.length !== bb.length) return false;
  for (let i = 0; i < aa.length; i++) {
    const x = aa[i];
    const y = bb[i];
    if (x.id !== y.id || x.kind !== y.kind || x.title !== y.title) return false;
    if ((x.durationMs ?? undefined) !== (y.durationMs ?? undefined)) return false;
    if ((x.effect ?? undefined) !== (y.effect ?? undefined)) return false;
    if ((x.color ?? undefined) !== (y.color ?? undefined)) return false;
    const xn = Array.isArray(x.nodeIds) ? x.nodeIds : [];
    const yn = Array.isArray(y.nodeIds) ? y.nodeIds : [];
    if (xn.length !== yn.length) return false;
    for (let j = 0; j < xn.length; j++) if (xn[j] !== yn[j]) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Pasos de presentación y duración total                              */
/* ------------------------------------------------------------------ */

export interface ShowStep {
  key: string;
  actId: string;
  actIndex: number;
  actKind: ShowActKind;
  actTitle: string;
  actNodeIds: string[];
  /** Id del nodo del paso; `""` = tarjeta del acto (acto sin nodos). */
  nodeId: string;
  nodeIndex: number;
  nodeCount: number;
  firstOfAct: boolean;
  lastOfAct: boolean;
  firstOfShow: boolean;
  lastOfShow: boolean;
  durationMs: number;
  effect?: EnramadaEmphasis;
  color: string;
  stepIndex: number;
  stepCount: number;
}

const STEP_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.,%\s/]+\)|hsla?\(\s*[\d.,%degs/\s]+\))$/;

function stepColor(raw: unknown, actIndex: number): string {
  if (typeof raw === "string") {
    const v = raw.trim();
    if (STEP_COLOR_RE.test(v)) return v;
  }
  return showActColor(actIndex);
}

function validStepMs(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : SHOW_DEFAULT_STEP_MS;
}

/**
 * Aplana el guion en pasos ordenados: un paso por nodo de cada acto; un acto
 * sin nodos produce UN paso de tarjeta (`nodeId: ""`, key `<actId>:card`).
 * Duración por paso: `max(300, round(act.durationMs / pasos))` si el acto fija
 * `durationMs`; si no, `defaultStepMs`. Guion vacío o basura → `[]`.
 */
export function buildShowSteps(script: ShowScript, defaultStepMs: number = SHOW_DEFAULT_STEP_MS): ShowStep[] {
  const acts = isRec(script) && Array.isArray((script as ShowScript).acts) ? (script as ShowScript).acts : [];
  if (acts.length === 0) return [];
  const fallback = validStepMs(defaultStepMs);

  const prepared: Array<{
    raw: ShowAct;
    actIndex: number;
    ids: string[];
    steps: number;
    perStep: number;
  }> = [];
  let stepCount = 0;
  for (let i = 0; i < acts.length; i++) {
    const raw = acts[i] as ShowAct;
    if (!isRec(raw)) continue;
    const ids: string[] = [];
    if (Array.isArray(raw.nodeIds)) {
      for (const v of raw.nodeIds) {
        if (typeof v === "string" && v !== "") ids.push(v);
      }
    }
    const steps = Math.max(1, ids.length);
    const explicit =
      typeof raw.durationMs === "number" && Number.isFinite(raw.durationMs) && raw.durationMs > 0
        ? raw.durationMs
        : undefined;
    const perStep = explicit !== undefined ? Math.max(300, Math.round(explicit / steps)) : fallback;
    prepared.push({ raw, actIndex: i, ids, steps, perStep });
    stepCount += steps;
  }
  if (prepared.length === 0) return [];

  const out: ShowStep[] = [];
  let stepIndex = 0;
  for (const p of prepared) {
    const raw = p.raw;
    const actId = typeof raw.id === "string" && raw.id !== "" ? raw.id : `act-${p.actIndex}`;
    const actKind: ShowActKind = isActKind(raw.kind) ? raw.kind : "act";
    const actTitle = typeof raw.title === "string" ? raw.title : "";
    const color = stepColor(raw.color, p.actIndex);
    const effect = isEnramadaEmphasis(raw.effect) ? raw.effect : undefined;
    const n = p.steps;
    for (let j = 0; j < n; j++) {
      const isCard = p.ids.length === 0;
      const step: ShowStep = {
        key: isCard ? `${actId}:card` : `${actId}:${j}`,
        actId,
        actIndex: p.actIndex,
        actKind,
        actTitle,
        actNodeIds: p.ids.slice(),
        nodeId: isCard ? "" : p.ids[j],
        nodeIndex: j,
        nodeCount: n,
        firstOfAct: j === 0,
        lastOfAct: j === n - 1,
        firstOfShow: stepIndex === 0,
        lastOfShow: stepIndex === stepCount - 1,
        durationMs: p.perStep,
        color,
        stepIndex,
        stepCount,
      };
      if (effect) step.effect = effect;
      out.push(step);
      stepIndex++;
    }
  }
  return out;
}

/**
 * Duración total estimada del guion (ms): por acto, `durationMs` si es finito
 * y > 0; si no, pasos del acto (mínimo 1) × `defaultStepMs`. Vacío/basura → 0;
 * siempre finito y ≥ 0.
 */
export function showTotalDurationMs(script: ShowScript, defaultStepMs: number = SHOW_DEFAULT_STEP_MS): number {
  const acts = isRec(script) && Array.isArray((script as ShowScript).acts) ? (script as ShowScript).acts : [];
  const fallback = validStepMs(defaultStepMs);
  let sum = 0;
  for (const raw of acts) {
    if (!isRec(raw)) continue;
    const act = raw as unknown as ShowAct;
    let d: number;
    if (typeof act.durationMs === "number" && Number.isFinite(act.durationMs) && act.durationMs > 0) {
      d = act.durationMs;
    } else {
      const ids = Array.isArray(act.nodeIds) ? act.nodeIds.filter((v) => typeof v === "string" && v !== "") : [];
      d = Math.max(1, ids.length) * fallback;
    }
    sum += d;
    if (!Number.isFinite(sum)) return Number.MAX_SAFE_INTEGER;
  }
  return sum > 0 ? sum : 0;
}
