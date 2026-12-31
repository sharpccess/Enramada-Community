
















import {
  cycleRingFromRects,
  settleSmartArtScene,
  type SmartArtBox,
  type SmartArtScene,
} from "./smartArtPhysics";
import {
  ACTIVITY_MAX_STEPS,
  activityDefaultQuestion,
  activityImageSrc,
  activitySummaryItems,
  cleanSmartArtActivity,
  defaultSmartArtActivity,
  isActivityKind,
  type ActivityStep,
  type SmartArtActivity,
} from "./smartArtActivity";
import { drawNumberChip, measureNumberChip, numberChipColors } from "./numberChip";
import { cxT, normLang } from "../i18n/cx";
import { localizarTextoEjemplo } from "./smartArtEjemplosI18n";

export const SMART_ART_LAYOUTS = [
  "list",
  "process",
  "timeline",
  "cycle",
  "org",
  "radial",
  "pyramid",
  "funnel",
  "matrix",
  "compare",
  "venn",
  "network",
  "activity",
] as const;

export type SmartArtLayout = (typeof SMART_ART_LAYOUTS)[number];
export type SmartArtFinish = "vivo" | "sobrio";

export interface SmartArtItem {
  text: string;
  sub?: string;
}

export interface SmartArt {
  layout: SmartArtLayout;
  finish?: SmartArtFinish;
  items: SmartArtItem[];
  /** Solo layout `"activity"`: retos interactivos y medio de estímulo. */
  activity?: SmartArtActivity;
  /** Tamaño lógico guardado (si falta, se usan los defaults por rol). */
  w?: number;
  h?: number;
}

/** Layout de actividad interactiva (no físico; tarjeta + reproductor). */
export const SMART_ART_ACTIVITY_LAYOUT: SmartArtLayout = "activity";

/** Reexport de tipos de la actividad para consumidores de `smartArt.ts`. */
export type {
  ActivityAnswer,
  ActivityMedia,
  ActivityKind,
  ActivityStep,
  SmartArtActivity,
} from "./smartArtActivity";

/** Rectángulo en coordenadas locales del nodo (origen = centro del nodo). */
export interface SmartArtRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SMART_ART_MAX_ITEMS = 8;
export const SMART_ART_MAX_TEXT = 48;
export const SMART_ART_MAX_SUB = 64;
export const SMART_ART_W = 430;
export const SMART_ART_H = 266;
export const SMART_ART_ROOT_W = 466;
export const SMART_ART_ROOT_H = 286;
export const SMART_ART_MIN_W = 240;
export const SMART_ART_MIN_H = 150;
export const SMART_ART_MAX_W = 1600;
export const SMART_ART_MAX_H = 1000;

export const SMART_ART_LABELS: Record<SmartArtLayout, { es: string; en: string; pt: string; fr: string; de: string }> = {
  list: { es: "Lista escalonada", en: "Staggered list", pt: "Lista escalonada", fr: "Liste décalée", de: "Gestaffelte Liste" },
  process: { es: "Proceso", en: "Process", pt: "Processo", fr: "Processus", de: "Prozess" },
  timeline: { es: "Línea de tiempo", en: "Timeline", pt: "Linha do tempo", fr: "Frise chronologique", de: "Zeitachse" },
  cycle: { es: "Ciclo", en: "Cycle", pt: "Ciclo", fr: "Cycle", de: "Zyklus" },
  org: { es: "Organigrama", en: "Org chart", pt: "Organograma", fr: "Organigramme", de: "Organigramm" },
  radial: { es: "Radial", en: "Radial", pt: "Radial", fr: "Radial", de: "Radial" },
  pyramid: { es: "Pirámide", en: "Pyramid", pt: "Pirâmide", fr: "Pyramide", de: "Pyramide" },
  funnel: { es: "Embudo", en: "Funnel", pt: "Funil", fr: "Entonnoir", de: "Trichter" },
  matrix: { es: "Matriz 2×2", en: "2×2 matrix", pt: "Matriz 2×2", fr: "Matrice 2×2", de: "2×2-Matrix" },
  compare: { es: "Comparación A/B", en: "A/B compare", pt: "Comparação A/B", fr: "Comparaison A/B", de: "A/B-Vergleich" },
  venn: { es: "Venn", en: "Venn", pt: "Venn", fr: "Venn", de: "Venn" },
  network: { es: "Constelación", en: "Network", pt: "Constelação", fr: "Constellation", de: "Netzwerk" },
  activity: { es: "Actividad interactiva", en: "Interactive activity", pt: "Atividade interativa", fr: "Activité interactive", de: "Interaktive Aktivität" },
};

/** Actividad de ejemplo (3 retos válidos) usada por galería, previews y defaults. */
const ACTIVITY_EXAMPLE: SmartArtActivity = defaultSmartArtActivity();

/** Ejemplos reales y breves por plantilla (título ≤26 y ítems significativos). */
export const SMART_ART_EXAMPLES: Record<SmartArtLayout, { title: string; items: SmartArtItem[] }> = {
  list: {
    title: "Ideas clave",
    items: [
      { text: "Visión", sub: "A dónde vamos" },
      { text: "Objetivos", sub: "Metas medibles" },
      { text: "Acciones", sub: "Qué haremos" },
      { text: "Resultados", sub: "Cómo medimos" },
    ],
  },
  process: {
    title: "Proceso de producto",
    items: [
      { text: "Investigar", sub: "Oportunidad" },
      { text: "Diseñar", sub: "Prototipo" },
      { text: "Construir", sub: "Implementar" },
      { text: "Lanzar", sub: "Medir y ajustar" },
    ],
  },
  timeline: {
    title: "Plan por semanas",
    items: [{ text: "Hoy" }, { text: "Semana 1" }, { text: "Semana 2" }, { text: "Cierre" }],
  },
  cycle: {
    title: "Ciclo de mejora",
    items: [{ text: "Planear" }, { text: "Hacer" }, { text: "Revisar" }, { text: "Ajustar" }],
  },
  org: {
    title: "Equipo y áreas",
    items: [{ text: "Dirección" }, { text: "Producto" }, { text: "Marketing" }, { text: "Ventas" }],
  },
  radial: {
    title: "Mapa radial",
    items: [{ text: "Idea central" }, { text: "Clientes" }, { text: "Equipo" }, { text: "Canales" }],
  },
  pyramid: {
    title: "Pirámide estratégica",
    items: [{ text: "Visión" }, { text: "Objetivos" }, { text: "Estrategias" }, { text: "Tareas" }],
  },
  funnel: {
    title: "Embudo de ventas",
    items: [{ text: "Atraer" }, { text: "Interesar" }, { text: "Convertir" }, { text: "Fidelizar" }],
  },
  matrix: {
    title: "Matriz de prioridades",
    items: [{ text: "Prioridad alta" }, { text: "Rápido" }, { text: "Planificar" }, { text: "Descartar" }],
  },
  compare: {
    title: "Comparar opciones",
    items: [
      { text: "Opción A" },
      { text: "Ventajas", sub: "Económica" },
      { text: "Opción B" },
      { text: "Ventajas", sub: "Más rápida" },
    ],
  },
  venn: {
    title: "Áreas que se cruzan",
    items: [{ text: "Diseño" }, { text: "Negocio" }, { text: "Tecnología" }],
  },
  network: {
    title: "Red de aliados",
    items: [{ text: "Núcleo" }, { text: "Aliados" }, { text: "Usuarios" }, { text: "Proveedores" }],
  },
  activity: {
    title: "Actividad interactiva",
    items: activitySummaryItems(ACTIVITY_EXAMPLE),
  },
};

export function isSmartArtLayout(v: unknown): v is SmartArtLayout {
  return typeof v === "string" && (SMART_ART_LAYOUTS as readonly string[]).includes(v);
}

export function isSmartArtFinish(v: unknown): v is SmartArtFinish {
  return v === "vivo" || v === "sobrio";
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

/** Limita y redondea un tamaño lógico de SmartArt a los rangos admitidos. */
export function clampSmartArtSize(w: number, h: number): { w: number; h: number } {
  return {
    w: typeof w === "number" && Number.isFinite(w) ? clampNum(w, SMART_ART_MIN_W, SMART_ART_MAX_W) : SMART_ART_W,
    h: typeof h === "number" && Number.isFinite(h) ? clampNum(h, SMART_ART_MIN_H, SMART_ART_MAX_H) : SMART_ART_H,
  };
}

function cleanItem(raw: unknown): SmartArtItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const text = typeof r.text === "string" ? r.text.replace(/\s+/g, " ").trim().slice(0, SMART_ART_MAX_TEXT) : "";
  const sub = typeof r.sub === "string" ? r.sub.replace(/\s+/g, " ").trim().slice(0, SMART_ART_MAX_SUB) : "";
  if (!text && !sub) return { text: "" };
  return sub ? { text: text || sub, sub } : { text };
}

/**
 * Sanea un SmartArt crudo; null si no hay layout válido o (salvo en
 * `"activity"`) si no queda ningún ítem. En `"activity"` la actividad se
 * conserva aunque esté a medio editar (campos vacíos, 0 pasos); si falta por
 * completo se rellena con la actividad de ejemplo y los ítems son siempre el
 * resumen derivado de los pasos.
 */
export function cleanSmartArt(raw: unknown): SmartArt | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  if (!isSmartArtLayout(r.layout)) return undefined;
  const finish: SmartArtFinish = isSmartArtFinish(r.finish) ? r.finish : "vivo";
  let items: SmartArtItem[];
  let activity: SmartArtActivity | undefined;
  if (r.layout === "activity") {
    const rawAct = r.activity;
    activity =
      (rawAct && typeof rawAct === "object" && !Array.isArray(rawAct) ? cleanSmartArtActivity(rawAct) : undefined) ??
      defaultSmartArtActivity();
    items = activitySummaryItems(activity);
  } else {
    const src = Array.isArray(r.items) ? r.items : [];
    items = [];
    for (const it of src) {
      if (items.length >= SMART_ART_MAX_ITEMS) break;
      const clean = cleanItem(it);
      if (clean) items.push(clean);
    }
    if (items.length === 0) return undefined;
  }
  const out: SmartArt = { layout: r.layout, finish, items };
  if (activity) out.activity = activity;
  if (typeof r.w === "number" && Number.isFinite(r.w)) out.w = clampNum(r.w, SMART_ART_MIN_W, SMART_ART_MAX_W);
  if (typeof r.h === "number" && Number.isFinite(r.h)) out.h = clampNum(r.h, SMART_ART_MIN_H, SMART_ART_MAX_H);
  return out;
}

/**
 * SmartArt por defecto al convertir un nodo: 4 ítems (o los hijos/nota si los
 * hay; si no, el ejemplo del layout). En `"activity"` devuelve la actividad de
 * ejemplo (usando `seeds` como elementos del reto de ordenar si hay 3+) con
 * sus ítems-resumen derivados.
 */
export function smartArtExampleFor(layout: SmartArtLayout, lang?: string): { title: string; items: SmartArtItem[] } {
  const ex = SMART_ART_EXAMPLES[layout] ?? SMART_ART_EXAMPLES.process;
  if (!lang || normLang(lang) === "es") return ex;
  if (layout === "activity") {
    const lab = SMART_ART_LABELS.activity;
    return {
      title: cxT(lang, lab.es, lab.en, lab.pt, lab.fr, lab.de),
      items: activitySummaryItems(defaultSmartArtActivity([], lang), lang),
    };
  }
  return {
    ...ex,
    title: localizarTextoEjemplo(ex.title, lang),
    items: ex.items.map((it) => {
      const text = localizarTextoEjemplo(it.text, lang);
      return it.sub !== undefined ? { ...it, text, sub: localizarTextoEjemplo(it.sub, lang) } : { ...it, text };
    }),
  };
}

export function defaultSmartArt(layout: SmartArtLayout = "process", seeds: string[] = [], finish: SmartArtFinish = "vivo", lang?: string): SmartArt {
  if (layout === "activity") {
    const activity = defaultSmartArtActivity(seeds, lang);
    return { layout, finish, items: activitySummaryItems(activity, lang), activity };
  }
  const items: SmartArtItem[] = [];
  for (const s of Array.isArray(seeds) ? seeds : []) {
    if (items.length >= 4) break;
    const t = typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, SMART_ART_MAX_TEXT) : "";
    if (t) items.push({ text: t });
  }
  if (items.length === 0) {
    const ex = smartArtExampleFor(layout, lang);
    for (const it of ex.items.slice(0, 4)) {
      items.push(it.sub ? { text: it.text, sub: it.sub } : { text: it.text });
    }
  }
  return { layout, finish, items };
}

export function smartArtSize(art: SmartArt | undefined, isRoot = false): { w: number; h: number } {
  if (!art) return { w: 208, h: 86 };
  const dw = isRoot ? SMART_ART_ROOT_W : SMART_ART_W;
  const dh = isRoot ? SMART_ART_ROOT_H : SMART_ART_H;
  const w =
    typeof art.w === "number" && Number.isFinite(art.w)
      ? clampNum(art.w, SMART_ART_MIN_W, SMART_ART_MAX_W)
      : dw;
  const h =
    typeof art.h === "number" && Number.isFinite(art.h)
      ? clampNum(art.h, SMART_ART_MIN_H, SMART_ART_MAX_H)
      : dh;
  return { w, h };
}

export interface SmartArtTheme {
  accent: string;
  textMain: string;
  textNote: string;
  cardPlate: string;
  cardFrameLight: string;
  cardFrameMid: string;
  cardFrameDark: string;
  cardRim: string;
  pollen: string;
  energyGlow: string;
  flower: string;
  firefly: string;
  spark: string;
}

const TAU2 = Math.PI * 2;

/* Caja de contenido dentro del panel (mismo origen local que drawSmartArtBody). */
const ART_CONTENT_TOP = 62;
const ART_CONTENT_SIDE = 16;
const ART_CONTENT_BOTTOM = 16;

function hexA(hex: string, a: number): string {
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!h) return `rgba(255,255,255,${a})`;
  let s = h[1];
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = parseInt(s, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function mix(a: string, b: string, t: number): string {
  const p = (h: string): [number, number, number] | null => {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(h.trim());
    if (!m) return null;
    let s = m[1];
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const A = p(a);
  const B = p(b);
  if (!A || !B) return t < 0.5 ? a : b;
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (ctx.measureText(clean).width <= maxW) return clean;
  let s = clean;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

/** Parte `text` en líneas por palabras que caben en `maxW`; `overflow` sólo si
 *  ni con `maxLines` alcanza (última línea con «…», caso extremo). */
function wrapSmartLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  maxLines: number,
): { lines: string[]; overflow: boolean } {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return { lines: [], overflow: false };
  const words = clean.split(" ");
  const lines: string[] = [];
  let cur = "";
  const flush = (): void => {
    if (cur) {
      lines.push(cur);
      cur = "";
    }
  };
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
      continue;
    }
    flush();
    if (ctx.measureText(word).width <= maxW) {
      cur = word;
      continue;
    }
    /* Palabra larguísima: se parte por caracteres. */
    let chunk = "";
    for (const ch of word) {
      if (chunk && ctx.measureText(chunk + ch).width > maxW) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    cur = chunk;
  }
  flush();
  if (lines.length <= maxLines) return { lines, overflow: false };
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return { lines: kept, overflow: true };
}

interface FittedTextBlock {
  lines: string[];
  fontSize: number;
  lineH: number;
}

/** Planifica texto de panel en varias líneas: baja el tamaño y envuelve por
 *  palabras hasta caber en `maxW`×`maxH`; nunca sustituye texto por «…». */
function planPanelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  maxH: number,
  fontAt: (size: number) => string,
  maxSize: number,
  minSize: number,
  lineHeightRatio = 1.1,
  maxLines = 999,
): FittedTextBlock {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return { lines: [], fontSize: maxSize, lineH: maxSize * lineHeightRatio };
  const limitW = Math.max(8, maxW);
  const limitH = Math.max(4, maxH);
  let last: FittedTextBlock = { lines: [clean], fontSize: minSize, lineH: minSize * lineHeightRatio };
  const trySize = (s: number): FittedTextBlock => {
    ctx.save();
    ctx.font = fontAt(s);
    const { lines } = wrapSmartLines(ctx, clean, limitW, 999);
    ctx.restore();
    return { lines, fontSize: s, lineH: s * lineHeightRatio };
  };
  const floor = Math.min(minSize, maxSize);
  for (let s = maxSize; s >= floor - 0.001; s -= 0.3) {
    const block = trySize(s);
    last = block;
    if (block.lines.length <= maxLines && block.lines.length * block.lineH <= limitH + 0.05) return block;
  }
  for (let s = floor - 0.35; s >= 4.2; s -= 0.35) {
    const block = trySize(s);
    last = block;
    if (block.lines.length * block.lineH <= limitH + 0.05) return block;
  }
  return last;
}

function drawPanelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  centerY: number,
  maxW: number,
  maxH: number,
  opts: {
    fontAt: (size: number) => string;
    maxSize: number;
    minSize: number;
    color: string;
    align?: CanvasTextAlign;
    lineHeightRatio?: number;
    maxLines?: number;
  },
): void {
  const block = planPanelText(
    ctx,
    text,
    maxW,
    maxH,
    opts.fontAt,
    opts.maxSize,
    opts.minSize,
    opts.lineHeightRatio ?? 1.1,
    opts.maxLines ?? 999,
  );
  if (block.lines.length === 0) return;
  ctx.save();
  ctx.font = opts.fontAt(block.fontSize);
  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = "middle";
  const startY = centerY - ((block.lines.length - 1) * block.lineH) / 2;
  for (let i = 0; i < block.lines.length; i++) {
    ctx.fillText(block.lines[i], x, startY + i * block.lineH);
  }
  ctx.restore();
}

function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  font: string,
  color: string,
  align: CanvasTextAlign = "left",
  baseline: CanvasTextBaseline = "middle",
): void {
  if (!text) return;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  ctx.fillText(fit(ctx, text, maxW), x, y);
  ctx.restore();
}

interface ArtPalette {
  accent: string;
  cols: string[];
  text: string;
  sub: string;
  card: string;
  frame: string;
  rim: string;
  vivo: boolean;
  reduced: boolean;
  now: number;
  /** Multiplicador tipográfico: 1 en nodos reales, >1 en miniaturas de galería. */
  fsMul: number;
}

const PREVIEW_FS_MUL = 1.15;

function palOf(
  theme: SmartArtTheme,
  finish: SmartArtFinish,
  opts: { nowMs?: number; reduced?: boolean; preview?: boolean },
): ArtPalette {
  const vivo = finish !== "sobrio";
  const cols = [theme.accent, theme.pollen, theme.energyGlow, theme.flower, theme.spark, theme.firefly];
  return {
    accent: theme.accent,
    cols,
    text: theme.textMain,
    sub: theme.textNote,
    card: vivo ? hexA(theme.cardFrameDark, 0.9) : mix(theme.cardFrameDark, theme.cardRim, 0.14),
    frame: theme.cardFrameMid,
    rim: theme.cardRim,
    vivo,
    reduced: opts.reduced === true,
    now: typeof opts.nowMs === "number" && Number.isFinite(opts.nowMs) ? opts.nowMs : 0,
    fsMul: opts.preview === true ? PREVIEW_FS_MUL : 1,
  };
}

function fontOf(p: ArtPalette, weight: number, size: number): string {
  const s = p.fsMul === 1 ? size : Math.round(size * p.fsMul * 100) / 100;
  return `${weight} ${s}px Segoe UI, system-ui, sans-serif`;
}

function itemCol(p: ArtPalette, i: number): string {
  const c = p.cols[i % p.cols.length];
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : p.accent;
}

function chip(
  ctx: CanvasRenderingContext2D,
  p: ArtPalette,
  x: number,
  y: number,
  w: number,
  h: number,
  i: number,
  item: SmartArtItem,
  o: { round?: number; num?: boolean; align?: CanvasTextAlign; fs?: number; filled?: boolean; pulse?: boolean; compact?: boolean } = {},
): void {
  const col = itemCol(p, i);
  const rad = o.round ?? 9;
  const pulse = p.vivo && !p.reduced && o.pulse
    ? 1 + 0.035 * Math.sin(p.now * 0.0032 + i * 1.7)
    : 1;
  ctx.save();
  if (pulse !== 1) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(pulse, pulse);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }
  if (p.vivo) {
    ctx.shadowColor = hexA(col, 0.45);
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
  }
  rr(ctx, x, y, w, h, rad);
  ctx.fillStyle = o.filled ? hexA(col, 0.24) : p.card;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = hexA(col, p.vivo ? 0.82 : 0.62);
  ctx.lineWidth = p.vivo ? 1.4 : 1.1;
  ctx.stroke();
  /* barra de acento lateral */
  ctx.fillStyle = col;
  rr(ctx, x, y + Math.min(5, h * 0.2), 3, Math.max(4, h - Math.min(10, h * 0.4)), 2);
  ctx.fill();
  const fs = o.fs ?? (o.compact ? 8.8 : 10.5);
  const subFs = Math.max(7, fs - 1.8);
  let tx = x + 9;
  if (o.num !== false) {
    const nr = Math.min(8.5, Math.max(5, h * 0.24));
    const nx = x + 8 + nr;
    const ny = y + h / 2;
    ctx.fillStyle = hexA(col, 0.9);
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, TAU2);
    ctx.fill();
    label(ctx, String(i + 1), nx, ny + 0.5, nr * 2, fontOf(p, 800, nr * 1.05), "#0b0714", "center");
    tx = nx + nr + 5;
  }
  const maxW = Math.max(14, x + w - tx - 6);
  const hasSub = !!item.sub && !o.compact;
  const padY = Math.min(4, Math.max(1.5, h * 0.1));
  if (hasSub) {
    const textTop = y + padY;
    const textBottom = y + h * 0.62;
    drawPanelText(ctx, item.text, tx, (textTop + textBottom) / 2, maxW, Math.max(5, textBottom - textTop), {
      fontAt: (s) => fontOf(p, 700, s),
      maxSize: fs,
      minSize: Math.min(fs, 5.8),
      color: p.text,
      lineHeightRatio: 1.06,
      maxLines: 3,
    });
    const subTop = y + h * 0.62;
    const subBottom = y + h - padY * 0.5;
    drawPanelText(ctx, item.sub ?? "", tx, (subTop + subBottom) / 2, maxW, Math.max(5, subBottom - subTop), {
      fontAt: (s) => fontOf(p, 500, s),
      maxSize: subFs,
      minSize: Math.min(subFs, 5.4),
      color: p.sub,
      lineHeightRatio: 1.04,
      maxLines: 2,
    });
  } else {
    drawPanelText(ctx, item.text, tx, y + h / 2, maxW, Math.max(5, h - padY * 2), {
      fontAt: (s) => fontOf(p, 700, s),
      maxSize: fs,
      minSize: Math.min(fs, 5.6),
      color: p.text,
      lineHeightRatio: 1.06,
      maxLines: 4,
    });
  }
  ctx.restore();
}

function connector(
  ctx: CanvasRenderingContext2D,
  p: ArtPalette,
  pts: [number, number][],
  col = p.accent,
  width = 1.6,
): void {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = hexA(col, p.vivo ? 0.7 : 0.5);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (p.vivo) {
    ctx.shadowColor = col;
    ctx.shadowBlur = 6;
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.restore();
}

function arrow(
  ctx: CanvasRenderingContext2D,
  p: ArtPalette,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  col = p.accent,
  width = 1.6,
  head = 6,
): void {
  connector(ctx, p, [[x1, y1], [x2, y2]], col, width);
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.fillStyle = hexA(col, p.vivo ? 0.85 : 0.65);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.45) * head, y2 - Math.sin(a - 0.45) * head);
  ctx.lineTo(x2 - Math.cos(a + 0.45) * head, y2 - Math.sin(a + 0.45) * head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function glowDots(ctx: CanvasRenderingContext2D, p: ArtPalette, x: number, y: number, w: number, h: number, n = 7): void {
  if (!p.vivo || p.reduced) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const ph = i * 1.91 + 0.6;
    const sp = 0.00018 * (1 + (i % 3) * 0.4);
    const px = x + ((Math.sin(p.now * sp + ph) * 0.5 + 0.5) * w);
    const py = y + ((Math.cos(p.now * sp * 0.8 + ph * 1.3) * 0.5 + 0.5) * h);
    const r = 1.2 + ((i + Math.floor(p.now * 0.001 + i)) % 3) * 0.6;
    const col = itemCol(p, i);
    const g = ctx.createRadialGradient(px, py, 0, px, py, r * 3.2);
    g.addColorStop(0, hexA(col, 0.75));
    g.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r * 3.2, 0, TAU2);
    ctx.fill();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Rectángulos de ítems (escena física)                                */
/* ------------------------------------------------------------------ */

/**
 * Rectángulos (coordenadas LOCALES del nodo, origen = centro) que aproximan
 * la posición de cada uno de los `count` ítems del layout, con la misma
 * geometría que dibuja `drawSmartArtBody`. Sin ctx; apto para hit-testing y
 * overlays de edición. `count` se limita a 0..8.
 * `"activity"` NO es un layout de ítems (es una tarjeta interactiva): devuelve
 * siempre `[]` para que el lienzo no ofrezca edición en línea, arrastre de
 * ítems ni botones «×» sobre la tarjeta; se edita en la Ficha.
 */
export function smartArtItemRects(layout: SmartArtLayout, w: number, h: number, count: number): SmartArtRect[] {
  if (layout === "activity") return [];
  const n = Math.max(0, Math.min(SMART_ART_MAX_ITEMS, Math.floor(Number.isFinite(count) ? count : 0)));
  if (n === 0) return [];
  const W = typeof w === "number" && Number.isFinite(w) ? w : SMART_ART_W;
  const H = typeof h === "number" && Number.isFinite(h) ? h : SMART_ART_H;
  const x = -W / 2 + ART_CONTENT_SIDE;
  const y = -H / 2 + ART_CONTENT_TOP;
  const cw = W - ART_CONTENT_SIDE * 2;
  const ch = H - ART_CONTENT_TOP - ART_CONTENT_BOTTOM;
  return settleSmartArtScene(layout, n, { x, y, w: cw, h: ch }).rects;
}

/** Caja de texto de un ítem SmartArt en coords locales del nodo (mismo origen
 *  que `drawSmartArtBody`): la usa el editor WYSIWYG in-place para colocar su
 *  overlay exactamente sobre la tipografía real de la tarjeta. */
export interface SmartArtTextBox {
  /** Borde izquierdo de la caja de texto (local al nodo). */
  left: number;
  /** Centro vertical de la línea (textBaseline = middle). */
  centerY: number;
  maxW: number;
  fontSize: number;
  weight: number;
  align: "left" | "center";
  colorRole: "text" | "sub" | "dark" | "darkSub";
  /** Prefijo visual ajeno al texto editable (solo pyramid/funnel: "1. "). */
  prefix: string;
  /** ¿La tarjeta dibuja este texto? (en layouts compactos el sub no se pinta). */
  visible: boolean;
}

export interface SmartArtItemTextPlan {
  text: SmartArtTextBox;
  sub: SmartArtTextBox;
}

const SMART_FAMILY = "Segoe UI, system-ui, sans-serif";

function chipTextBoxes(rc: SmartArtRect, _index: number, item: SmartArtItem, o: { fs?: number; compact?: boolean; num?: boolean }): SmartArtItemTextPlan {
  const fs = o.fs ?? (o.compact ? 8.8 : 10.5);
  const subFs = Math.max(7, fs - 1.8);
  let tx = rc.x + 9;
  if (o.num !== false) {
    const nr = Math.min(8.5, Math.max(5, rc.h * 0.24));
    const nx = rc.x + 8 + nr;
    tx = nx + nr + 5;
  }
  const maxW = Math.max(14, rc.x + rc.w - tx - 6);
  const hasSub = !!item.sub && !o.compact;
  const subCy = hasSub ? rc.y + rc.h * 0.68 : rc.y + rc.h * 0.72;
  return {
    text: {
      left: tx,
      centerY: hasSub ? rc.y + rc.h * 0.36 : rc.y + rc.h / 2,
      maxW,
      fontSize: fs,
      weight: 700,
      align: "left",
      colorRole: "text",
      prefix: "",
      visible: true,
    },
    sub: {
      left: tx,
      centerY: subCy,
      maxW,
      fontSize: subFs,
      weight: 500,
      align: "left",
      colorRole: "sub",
      prefix: "",
      visible: hasSub,
    },
  };
}

/**
 * Geometría y tipografía REALES del texto (título y detalle) de un ítem
 * SmartArt, replicando lo que pinta `drawSmartArtBody` para cada layout.
 * Devuelve `null` si el índice no existe o el layout no tiene ítems
 * (p. ej. «activity»). `box` es la caja de contenido (`smartArtContentBox`).
 */
export function smartArtItemTextPlan(
  layout: SmartArtLayout,
  rects: readonly SmartArtRect[],
  box: SmartArtBox,
  count: number,
  index: number,
  item: SmartArtItem,
): SmartArtItemTextPlan | null {
  if (layout === "activity") return null;
  const n = Math.max(0, Math.min(SMART_ART_MAX_ITEMS, Math.floor(Number.isFinite(count) ? count : 0)));
  if (!Number.isInteger(index) || index < 0 || index >= n) return null;
  const rc = rects[index];
  if (!rc || !(rc.w > 0) || !(rc.h > 0)) return null;
  const fsFor = (h: number): number => (h >= 34 ? 9.2 : h >= 24 ? 8.4 : 7.5);
  switch (layout) {
    case "process": {
      const per = n <= 4 ? n : Math.ceil(n / 2);
      const notch = Math.min(12, rc.w * 0.16);
      const tx = rc.x + (index > 0 ? notch : 0) + 10;
      const maxW = Math.max(14, rc.w - notch * 0.8 - (index > 0 ? notch : 0) - 13);
      const fs = per > 4 ? 8.5 : 10;
      const subVisible = !!item.sub && rc.h > 44;
      return {
        text: { left: tx, centerY: rc.y + rc.h * 0.62, maxW, fontSize: fs, weight: 700, align: "left", colorRole: "text", prefix: "", visible: true },
        sub: { left: tx, centerY: rc.y + rc.h * 0.84, maxW, fontSize: 8, weight: 500, align: "left", colorRole: "sub", prefix: "", visible: subVisible },
      };
    }
    case "list":
      return chipTextBoxes(rc, index, item, { fs: n > 5 || rc.h < 28 ? 9 : 10.5, compact: rc.h < 30, num: true });
    case "timeline":
      return chipTextBoxes(rc, index, item, { fs: n > 5 ? 8 : 9.2, compact: true, num: false });
    case "cycle":
      return chipTextBoxes(rc, index, item, { fs: rc.h >= 34 ? 9.2 : rc.h >= 24 ? 8.4 : 7.5, compact: true, num: false });
    case "org":
      return chipTextBoxes(rc, index, item, {
        fs: index === 0 ? Math.min(9.6, Math.max(7.5, fsFor(rc.h) + 0.6)) : fsFor(rc.h),
        compact: true,
        num: false,
      });
    case "radial": {
      if (n <= 1) return chipTextBoxes(rc, index, item, {});
      if (index === 0) {
        const hcx = rc.x + rc.w / 2;
        const hcy = rc.y + rc.h / 2;
        const subVisible = !!item.sub;
        return {
          text: {
            left: hcx - (rc.w * 0.82) / 2,
            centerY: hcy - (subVisible ? 4 : 0),
            maxW: rc.w * 0.82,
            fontSize: 9,
            weight: 700,
            align: "center",
            colorRole: "dark",
            prefix: "",
            visible: true,
          },
          sub: {
            left: hcx - (rc.w * 0.76) / 2,
            centerY: hcy + 9,
            maxW: rc.w * 0.76,
            fontSize: 7.5,
            weight: 600,
            align: "center",
            colorRole: "darkSub",
            prefix: "",
            visible: subVisible,
          },
        };
      }
      return chipTextBoxes(rc, index, item, { fs: 8.4, compact: true, num: false });
    }
    case "pyramid":
    case "funnel": {
      const cx = rc.x + rc.w / 2;
      const maxW = layout === "pyramid" ? Math.max(12, rc.w - (index + 1) * 12) : Math.max(12, rc.w - 28);
      const fs = rc.h < 26 ? 8.3 : 9.5;
      return {
        text: { left: cx - maxW / 2, centerY: rc.y + rc.h / 2, maxW, fontSize: fs, weight: 700, align: "center", colorRole: "text", prefix: `${index + 1}. `, visible: true },
        /* El sub no se dibuja en pirámide/embudo: su campo (editable aunque
         * invisible en la tarjeta) vive en la franja inferior para no tapar el título. */
        sub: { left: cx - maxW / 2, centerY: rc.y + rc.h * 0.8, maxW, fontSize: 8, weight: 500, align: "center", colorRole: "sub", prefix: "", visible: false },
      };
    }
    case "matrix":
      return chipTextBoxes(rc, index, item, { fs: 8.8, compact: rc.h < 38, num: true });
    case "compare":
      return chipTextBoxes(rc, index, item, { fs: rc.h < 28 ? 8.2 : 9.2, compact: rc.h < 30, num: false });
    case "venn": {
      const circles = Math.min(3, n);
      if (index < circles) {
        const bcx = box.x + box.w / 2;
        const bcy = box.y + box.h / 2;
        const px = rc.x + rc.w / 2;
        const py = rc.y + rc.h / 2;
        const r = Math.max(1, rc.w / 2);
        const dx = circles === 1 ? 0 : (px - bcx) * 0.42;
        const dy = circles === 1 ? 0 : (py - bcy) * 0.42;
        const cx = px - dx * (circles === 3 ? 0.2 : 0.25);
        const cy = py - dy * 0.1;
        const maxW = r * 0.95;
        return {
          text: { left: cx - maxW / 2, centerY: cy, maxW, fontSize: 9, weight: 700, align: "center", colorRole: "text", prefix: "", visible: true },
          sub: { left: rc.x + rc.w * 0.08, centerY: rc.y + rc.h * 0.8, maxW: rc.w * 0.84, fontSize: 7.6, weight: 500, align: "center", colorRole: "sub", prefix: "", visible: false },
        };
      }
      return chipTextBoxes(rc, index, item, { fs: 8, compact: true, num: false });
    }
    case "network":
      return chipTextBoxes(rc, index, item, { fs: 8.3, compact: true, num: false });
    default:
      return chipTextBoxes(rc, index, item, {});
  }
}

/** Plan de la cabecera de un nodo SmartArt (título + nota) para el renderer y
 *  el editor in-place del título. `w`/`h` son la caja real del nodo. */
export interface SmartArtHeaderPlan {
  /** Líneas mostradas del título (la 1.ª incluye el prefijo de numeración). */
  lines: string[];
  /** Texto editable del título (sin numeración) y prefijo visual. */
  rawLines: string[];
  prefix: string;
  /** Caja del título (coords locales del nodo). */
  left: number;
  maxW: number;
  fontSize: number;
  lineH: number;
  centersY: number[];
  weight: number;
  family: string;
  color: string;
  sub: string;
  note: { lines: string[]; size: number; lineH: number; left: number; centersY: number[] } | null;
  sepY: number;
  /** Chip numérico separado (a la izquierda del título), si el nodo lleva número. */
  chip: {
    label: string;
    metrics: ReturnType<typeof measureNumberChip>;
    x: number;
    centerY: number;
    colors: ReturnType<typeof numberChipColors>;
  } | null;
}

export function planSmartArtHeader(
  ctx: CanvasRenderingContext2D,
  node: { title: string; note?: string; smartArt?: SmartArt; color?: string },
  theme: SmartArtTheme,
  isRoot: boolean,
  w: number,
  h: number,
  number?: string,
): SmartArtHeaderPlan {
  const art = node.smartArt;
  const finish = art?.finish ?? "vivo";
  const p = palOf(theme, finish, {});
  const accent = node.color && /^#[0-9a-f]{6}$/i.test(node.color) ? node.color : p.accent;
  const pal: ArtPalette = { ...p, accent };
  const x0 = -w / 2;
  const y0 = -h / 2;
  const chipLabel = (number ?? "").trim();
  /* El número va en chip aparte: el título queda limpio y reserva su ancho. */
  const chipMetrics = chipLabel ? measureNumberChip(ctx, chipLabel, SMART_FAMILY, 10, 6, 17, 800) : null;
  const chipAdv = chipMetrics ? chipMetrics.w + 6 : 0;
  const prefix = "";
  const titleMaxW = Math.max(60, w - 110 - chipAdv);
  const rawAll = (node.title ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((ln) => ln.replace(/\s+/g, " ").trim());
  while (rawAll.length > 0 && rawAll[0] === "") rawAll.shift();
  while (rawAll.length > 0 && rawAll[rawAll.length - 1] === "") rawAll.pop();
  const rawLines = (rawAll.length > 0 ? rawAll : [""]).slice(0);
  if (rawLines.length > 3) {
    rawLines.splice(2, rawLines.length - 2, rawLines.slice(2).join(" "));
  }
  const noteClean = (node.note ?? "").replace(/\s+/g, " ").trim();
  const baseSize = isRoot ? 17 : 15.5;
  const minSize = isRoot ? 10.5 : noteClean ? 7.5 : 8.5;
  const sizeCap = rawLines.length >= 3 ? Math.min(baseSize, 13) : baseSize;
  const maxTitleLines = noteClean ? 2 : 5;
  const titleMaxH = noteClean ? 26 : 43;
  let titleSize = sizeCap;
  let fitLines: string[] = [];
  let titleChosen = false;
  for (let s = sizeCap; s >= minSize - 0.001; s -= 0.5) {
    ctx.save();
    ctx.font = fontOf(pal, 800, s);
    const wrapped: string[] = [];
    for (const ln of rawLines) {
      const res = wrapSmartLines(ctx, ln, titleMaxW, 999);
      if (res.lines.length > 0) wrapped.push(...res.lines);
    }
    ctx.restore();
    const lineHt = wrapped.length >= 3 ? s * 1.08 : s * 1.18;
    if (wrapped.length <= maxTitleLines && wrapped.length * lineHt <= titleMaxH + 0.05) {
      titleSize = s;
      fitLines = wrapped;
      titleChosen = true;
      break;
    }
    titleSize = s;
    fitLines = wrapped;
  }
  if (!titleChosen && fitLines.length === 0) {
    ctx.save();
    ctx.font = fontOf(pal, 800, titleSize);
    for (const ln of rawLines) {
      const res = wrapSmartLines(ctx, ln, titleMaxW, 999);
      if (res.lines.length > 0) fitLines.push(...res.lines);
    }
    ctx.restore();
  }

  let notePlan: { lines: string[]; size: number; lineH: number; top: number; titleY: number; sepRel: number } | null = null;
  if (noteClean) {
    const noteBase = isRoot ? 10.5 : 10;
    const noteMaxW = Math.max(70, w - 40);
    const passes: Array<{ maxLines: number; titleY: number; top: number; lineHAdd: number; delta: number }> = [
      { maxLines: 2, titleY: 21.5, top: 32.5, lineHAdd: 1.7, delta: 2.4 },
      { maxLines: 3, titleY: 19, top: 29.5, lineHAdd: 1.15, delta: 3.4 },
    ];
    for (const pass of passes) {
      for (let s = noteBase; s >= noteBase - pass.delta; s -= 0.4) {
        ctx.font = fontOf(pal, 500, s);
        const res = wrapSmartLines(ctx, noteClean, noteMaxW, pass.maxLines);
        if (res.overflow || res.lines.length === 0) continue;
        const lineH = s + pass.lineHAdd;
        const sepRel = Math.min(59.5, pass.top + res.lines.length * lineH + 4.2);
        notePlan = { lines: res.lines, size: s, lineH, top: pass.top, titleY: pass.titleY, sepRel };
        break;
      }
      if (notePlan) break;
    }
    if (!notePlan) {
      const block = planPanelText(ctx, noteClean, noteMaxW, 26, (s) => fontOf(pal, 500, s), noteBase - 2.4, 5.4, 1.1, 3);
      const lineH = block.lineH + 0.7;
      notePlan = {
        lines: block.lines,
        size: block.fontSize,
        lineH,
        top: 32.5,
        titleY: 21.5,
        sepRel: Math.min(59.5, 32.5 + block.lines.length * lineH + 4.2),
      };
    }
  }
  const sepRel = notePlan ? notePlan.sepRel : 51;
  const sepY = y0 + sepRel;
  const count = fitLines.length;
  const lineH = count >= 3 ? titleSize * 1.08 : titleSize * 1.18;
  const baseCenter = notePlan ? notePlan.titleY : count >= 3 ? 26.5 : 24;
  const centerRel = notePlan && count >= 3 ? Math.max(baseCenter, 25) : baseCenter;
  const centersY: number[] = [];
  for (let i = 0; i < count; i++) {
    centersY.push(y0 + centerRel + (i - (count - 1) / 2) * lineH);
  }
  let note: SmartArtHeaderPlan["note"] = null;
  if (notePlan) {
    note = {
      lines: notePlan.lines,
      size: notePlan.size,
      lineH: notePlan.lineH,
      left: x0 + 20,
      centersY: notePlan.lines.map((_, i) => y0 + notePlan!.top + i * notePlan!.lineH + notePlan!.lineH / 2),
    };
  }
  const chip = chipMetrics
    ? {
        label: chipLabel,
        metrics: chipMetrics,
        x: x0 + 20,
        centerY: centersY[0] ?? y0 + 24,
        colors: numberChipColors(accent),
      }
    : null;
  return {
    lines: fitLines,
    rawLines,
    prefix,
    left: x0 + 20 + chipAdv,
    maxW: titleMaxW,
    fontSize: titleSize,
    lineH,
    centersY,
    weight: 800,
    family: SMART_FAMILY,
    color: pal.text,
    sub: pal.sub,
    note,
    sepY,
    chip,
  };
}

/* ------------------------------------------------------------------ */
/* Layouts                                                             */
/* ------------------------------------------------------------------ */

function drawList(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], _box: SmartArtBox, scene: SmartArtScene): void {
  items.forEach((it, i) => {
    const rc = scene.rects[i];
    if (!rc) return;
    const rowH = rc.h;
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, i, it, { fs: items.length > 5 || rowH < 28 ? 9 : 10.5, compact: rowH < 30 });
  });
}

function drawProcess(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], _box: SmartArtBox, scene: SmartArtScene): void {
  const per = items.length <= 4 ? items.length : Math.ceil(items.length / 2);
  items.forEach((it, i) => {
    const rc = scene.rects[i];
    if (!rc) return;
    const cx = rc.x;
    const cy = rc.y;
    const cw = rc.w;
    const ch = rc.h;
    const notch = Math.min(12, cw * 0.16);
    const colR = itemCol(p, i);
    ctx.save();
    if (p.vivo) {
      ctx.shadowColor = hexA(colR, 0.45);
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.moveTo(cx + (i > 0 ? notch : 0), cy);
    ctx.lineTo(cx + cw, cy);
    ctx.lineTo(cx + cw - notch, cy + ch / 2);
    ctx.lineTo(cx + cw, cy + ch);
    ctx.lineTo(cx + (i > 0 ? notch : 0), cy + ch);
    ctx.lineTo(cx, cy + ch / 2);
    ctx.closePath();
    ctx.fillStyle = p.card;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hexA(colR, p.vivo ? 0.8 : 0.6);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
    const tx = cx + (i > 0 ? notch : 0) + 10;
    const maxW = Math.max(14, cw - notch * 0.8 - (i > 0 ? notch : 0) - 13);
    label(ctx, `${i + 1}`, tx, cy + ch * 0.3, 18, fontOf(p, 800, 9), colR);
    const hasSubP = !!it.sub && ch > 44;
    const pTop = cy + ch * (hasSubP ? 0.42 : 0.4);
    const pBottom = hasSubP ? cy + ch * 0.76 : cy + ch - 2;
    drawPanelText(ctx, it.text, tx, (pTop + pBottom) / 2, maxW, Math.max(5, pBottom - pTop), {
      fontAt: (s) => fontOf(p, 700, s),
      maxSize: per > 4 ? 8.5 : 10,
      minSize: 5.4,
      color: p.text,
      lineHeightRatio: 1.06,
      maxLines: 3,
    });
    if (hasSubP) {
      drawPanelText(ctx, it.sub ?? "", tx, cy + ch * 0.87, maxW, Math.max(5, ch * 0.2), {
        fontAt: (s) => fontOf(p, 500, s),
        maxSize: 8,
        minSize: 5.2,
        color: p.sub,
        lineHeightRatio: 1.04,
        maxLines: 2,
      });
    }
  });
}

function drawTimeline(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], box: SmartArtBox, scene: SmartArtScene): void {
  const midY = scene.busY ?? box.y + box.h / 2;
  connector(ctx, p, [[box.x, midY], [box.x + box.w, midY]], p.accent, 2.2);
  const n = items.length;
  items.forEach((it, i) => {
    const rc = scene.rects[i];
    if (!rc) return;
    const cx = rc.x + rc.w / 2;
    const col = itemCol(p, i);
    const edgeY = rc.y + rc.h <= midY ? rc.y + rc.h : rc.y >= midY ? rc.y : null;
    if (edgeY !== null) connector(ctx, p, [[cx, midY], [cx, edgeY]], col, 1.4);
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, i, it, { fs: n > 5 ? 8 : 9.2, compact: true, num: false });
    ctx.save();
    ctx.fillStyle = col;
    if (p.vivo) {
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
    }
    ctx.beginPath();
    ctx.arc(cx, midY, 4.4, 0, TAU2);
    ctx.fill();
    ctx.restore();
  });
}

function strokeCycleRing(ctx: CanvasRenderingContext2D, ring: ReturnType<typeof cycleRingFromRects>): void {
  if (!ring) return;
  ctx.beginPath();
  ctx.moveTo(ring.start[0], ring.start[1]);
  for (const seg of ring.segments) {
    ctx.bezierCurveTo(seg.c1[0], seg.c1[1], seg.c2[0], seg.c2[1], seg.to[0], seg.to[1]);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawCycle(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], box: SmartArtBox, scene: SmartArtScene): void {
  const n = Math.min(items.length, scene.rects.length);
  const ring = cycleRingFromRects(scene.rects.slice(0, n));
  if (ring) {
    ctx.save();
    ctx.strokeStyle = hexA(p.accent, p.vivo ? 0.6 : 0.4);
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    if (p.vivo) {
      ctx.shadowColor = p.accent;
      ctx.shadowBlur = 8;
    }
    strokeCycleRing(ctx, ring);
    ctx.restore();
    for (const seg of ring.segments) {
      const mx = seg.arrowAt[0];
      const my = seg.arrowAt[1];
      const cos = Math.cos(seg.arrowAngle);
      const sin = Math.sin(seg.arrowAngle);
      arrow(ctx, p, mx - cos * 4, my - sin * 4, mx + cos * 4, my + sin * 4, p.accent, 1.4, 5);
    }
    label(ctx, "↻", box.x + box.w / 2, box.y + box.h / 2 + 2, 40, fontOf(p, 800, 26), hexA(p.accent, 0.85), "center");
  }
  items.forEach((it, i) => {
    const rc = scene.rects[i];
    if (!rc) return;
    const fs = rc.h >= 34 ? 9.2 : rc.h >= 24 ? 8.4 : 7.5;
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, i, it, { fs, compact: true, num: false, round: Math.min(12, rc.h * 0.35) });
  });
}

function drawOrg(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], _box: SmartArtBox, scene: SmartArtScene): void {
  const rects = scene.rects;
  const n = Math.min(items.length, rects.length);
  const root = rects[0];
  if (!root || n <= 0 || !items[0]) return;
  if (n > 1) {
    const rootCx = root.x + root.w / 2;
    const rootBottom = root.y + root.h;
    let minTop = Infinity;
    for (let i = 1; i < n; i++) minTop = Math.min(minTop, rects[i].y);
    const busY =
      scene.busY ??
      (Number.isFinite(minTop) && minTop > rootBottom ? rootBottom + Math.max(2, (minTop - rootBottom) * 0.42) : rootBottom + 2);
    connector(ctx, p, [[rootCx, rootBottom], [rootCx, busY]], p.accent, 1.5);
    const childH = Math.min(...rects.slice(1, n).map((r) => r.h));
    const tol = Math.max(5, childH * 0.6);
    const rows: Array<{ y: number; ids: number[] }> = [];
    for (let i = 1; i < n; i++) {
      const cy = rects[i].y + rects[i].h / 2;
      const row = rows.find((rw) => Math.abs(rw.y - cy) <= tol);
      if (row) row.ids.push(i);
      else rows.push({ y: cy, ids: [i] });
    }
    rows.sort((a, b) => a.y - b.y);
    for (const row of rows) {
      let minCx = Infinity;
      let maxCx = -Infinity;
      for (const id of row.ids) {
        const cx = rects[id].x + rects[id].w / 2;
        minCx = Math.min(minCx, cx);
        maxCx = Math.max(maxCx, cx);
      }
      connector(ctx, p, [[minCx, busY], [maxCx, busY]], p.accent, 1.2);
      for (const id of row.ids) {
        const rc = rects[id];
        const cx = rc.x + rc.w / 2;
        connector(ctx, p, [[cx, busY], [cx, rc.y]], itemCol(p, id), 1.2);
      }
    }
  }
  const fsFor = (h: number): number => (h >= 34 ? 9.2 : h >= 24 ? 8.4 : 7.5);
  chip(ctx, p, root.x, root.y, root.w, root.h, 0, items[0], {
    fs: Math.min(9.6, Math.max(7.5, fsFor(root.h) + 0.6)),
    compact: true,
    num: false,
  });
  for (let i = 1; i < n; i++) {
    const rc = rects[i];
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, i, items[i], { fs: fsFor(rc.h), compact: true, num: false });
  }
}

function drawRadial(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], _box: SmartArtBox, scene: SmartArtScene): void {
  const n = Math.min(items.length, scene.rects.length);
  if (n <= 0) return;
  const hub = items[0];
  const rc0 = scene.rects[0];
  if (n <= 1) {
    chip(ctx, p, rc0.x, rc0.y, rc0.w, rc0.h, 0, hub);
    return;
  }
  const hcx = rc0.x + rc0.w / 2;
  const hcy = rc0.y + rc0.h / 2;
  const hr = rc0.w / 2;
  for (let i = 1; i < n; i++) {
    const rc = scene.rects[i];
    connector(ctx, p, [[hcx, hcy], [rc.x + rc.w / 2, rc.y + rc.h / 2]], itemCol(p, i), 1.4);
  }
  ctx.save();
  if (p.vivo) {
    ctx.shadowColor = p.accent;
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = hexA(itemCol(p, 0), 0.9);
  ctx.beginPath();
  ctx.arc(hcx, hcy, hr, 0, TAU2);
  ctx.fill();
  ctx.restore();
  drawPanelText(ctx, hub.text, hcx, hcy - (hub.sub ? 5 : 0), rc0.w * 0.82, rc0.h * (hub.sub ? 0.46 : 0.7), {
    fontAt: (s) => fontOf(p, 700, s),
    maxSize: 9,
    minSize: 5.4,
    color: "#0b0714",
    align: "center",
    lineHeightRatio: 1.08,
    maxLines: 3,
  });
  if (hub.sub) {
    drawPanelText(ctx, hub.sub, hcx, hcy + 9, rc0.w * 0.76, rc0.h * 0.34, {
      fontAt: (s) => fontOf(p, 600, s),
      maxSize: 7.5,
      minSize: 5.2,
      color: "rgba(11,7,20,0.8)",
      align: "center",
      lineHeightRatio: 1.04,
      maxLines: 2,
    });
  }
  for (let i = 1; i < n; i++) {
    const rc = scene.rects[i];
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, i, items[i], { fs: 8.4, compact: true, num: false, round: 12 });
  }
}

function drawPyramid(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], _box: SmartArtBox, scene: SmartArtScene): void {
  const n = Math.min(items.length, scene.rects.length);
  for (let i = 0; i < n; i++) {
    const rc = scene.rects[i];
    const lh = rc.h;
    const col = itemCol(p, i);
    const tx = (i + 1) * 12;
    ctx.save();
    if (p.vivo) {
      ctx.shadowColor = hexA(col, 0.4);
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.moveTo(rc.x + 14, rc.y);
    ctx.lineTo(rc.x + rc.w - 14, rc.y);
    ctx.lineTo(rc.x + rc.w, rc.y + lh);
    ctx.lineTo(rc.x, rc.y + lh);
    ctx.closePath();
    const t = i / Math.max(1, items.length - 1);
    ctx.fillStyle = hexA(col, 0.2 + 0.12 * (1 - t));
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hexA(col, 0.75);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
    drawPanelText(ctx, `${i + 1}. ${items[i].text}`, rc.x + rc.w / 2, rc.y + lh / 2, Math.max(12, rc.w - tx), Math.max(6, lh - 4), {
      fontAt: (s) => fontOf(p, 700, s),
      maxSize: lh < 26 ? 8.3 : 9.5,
      minSize: 5.3,
      color: p.text,
      align: "center",
      lineHeightRatio: 1.06,
      maxLines: 3,
    });
  }
}

function drawFunnel(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], _box: SmartArtBox, scene: SmartArtScene): void {
  const n = Math.min(items.length, scene.rects.length);
  for (let i = 0; i < n; i++) {
    const rc = scene.rects[i];
    const lh = rc.h;
    const col = itemCol(p, i);
    const t = i / Math.max(1, items.length - 1);
    ctx.save();
    if (p.vivo) {
      ctx.shadowColor = hexA(col, 0.4);
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.moveTo(rc.x + 12, rc.y);
    ctx.lineTo(rc.x + rc.w - 12, rc.y);
    ctx.lineTo(rc.x + rc.w, rc.y + lh);
    ctx.lineTo(rc.x, rc.y + lh);
    ctx.closePath();
    ctx.fillStyle = hexA(col, 0.32 - 0.12 * t);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hexA(col, 0.75);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
    drawPanelText(ctx, `${i + 1}. ${items[i].text}`, rc.x + rc.w / 2, rc.y + lh / 2, Math.max(12, rc.w - 28), Math.max(6, lh - 4), {
      fontAt: (s) => fontOf(p, 700, s),
      maxSize: lh < 26 ? 8.3 : 9.5,
      minSize: 5.3,
      color: p.text,
      align: "center",
      lineHeightRatio: 1.06,
      maxLines: 3,
    });
  }
}

function drawMatrix(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], box: SmartArtBox, scene: SmartArtScene): void {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  connector(ctx, p, [[box.x + 6, cy], [box.x + box.w - 6, cy]], p.accent, 1.5);
  connector(ctx, p, [[cx, box.y + 2], [cx, box.y + box.h - 2]], p.accent, 1.5);
  items.slice(0, 4).forEach((it, i) => {
    const q = scene.rects[i];
    if (!q) return;
    chip(ctx, p, q.x, q.y, q.w, q.h, i, it, { fs: 8.8, compact: q.h < 38, num: true, round: 10 });
  });
  label(ctx, "2×2", cx, box.y - 3, 40, fontOf(p, 700, 7.5), hexA(p.accent, 0.75), "center");
}

function drawCompare(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], box: SmartArtBox, scene: SmartArtScene): void {
  const n = Math.min(items.length, scene.rects.length);
  for (let i = 0; i < n; i++) {
    const rc = scene.rects[i];
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, i, items[i], { fs: rc.h < 28 ? 8.2 : 9.2, compact: rc.h < 30, num: false, round: 10 });
  }
  const vx = box.x + box.w / 2;
  const vy = box.y + box.h / 2;
  ctx.save();
  if (p.vivo) {
    ctx.shadowColor = p.accent;
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = hexA(p.accent, 0.92);
  ctx.beginPath();
  ctx.arc(vx, vy, 12, 0, TAU2);
  ctx.fill();
  ctx.restore();
  label(ctx, "VS", vx, vy + 0.5, 24, fontOf(p, 800, 8.5), "#0b0714", "center");
}

function drawVenn(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], box: SmartArtBox, scene: SmartArtScene): void {
  const n = Math.min(3, items.length, scene.rects.length);
  const bcx = box.x + box.w / 2;
  const bcy = box.y + box.h / 2;
  const circles = scene.rects.slice(0, n).map((rc) => ({
    px: rc.x + rc.w / 2,
    py: rc.y + rc.h / 2,
    r: Math.max(1, rc.w / 2),
  }));
  ctx.save();
  ctx.globalCompositeOperation = p.vivo ? "lighter" : "source-over";
  circles.forEach(({ px, py, r }, i) => {
    const col = itemCol(p, i);
    const grad = ctx.createRadialGradient(px, py, 0, px, py, r);
    grad.addColorStop(0, hexA(col, p.vivo ? 0.34 : 0.22));
    grad.addColorStop(1, hexA(col, 0.1));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU2);
    ctx.fill();
    ctx.strokeStyle = hexA(col, 0.8);
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  ctx.restore();
  circles.forEach(({ px, py, r }, i) => {
    const it = items[i];
    if (!it) return;
    const dx = n === 1 ? 0 : (px - bcx) * 0.42;
    const dy = n === 1 ? 0 : (py - bcy) * 0.42;
    drawPanelText(ctx, it.text, px - dx * (n === 3 ? 0.2 : 0.25), py - dy * 0.1, r * 0.95, r * 1.15, {
      fontAt: (s) => fontOf(p, 700, s),
      maxSize: 9,
      minSize: 5.2,
      color: p.text,
      align: "center",
      lineHeightRatio: 1.06,
      maxLines: 4,
    });
  });
  const extras = Math.max(0, items.length - 3);
  for (let j = 0; j < extras; j++) {
    const rc = scene.rects[j + 3];
    if (!rc) break;
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, j + 3, items[j + 3], { fs: 8, compact: true, num: false, round: 8 });
  }
}

function drawNetwork(ctx: CanvasRenderingContext2D, p: ArtPalette, items: SmartArtItem[], _box: SmartArtBox, scene: SmartArtScene): void {
  const n = Math.min(items.length, scene.rects.length);
  if (n <= 0) return;
  const ctr: [number, number][] = scene.rects
    .slice(0, n)
    .map((rc): [number, number] => [rc.x + rc.w / 2, rc.y + rc.h / 2]);
  for (let i = 1; i < n; i++) {
    connector(ctx, p, [ctr[0], ctr[i]], itemCol(p, i), 1.2);
  }
  if (n > 3) {
    for (let i = 1; i < n; i++) {
      const j = i === n - 1 ? 1 : i + 1;
      if (j !== i) connector(ctx, p, [ctr[i], ctr[j]], itemCol(p, i), 1);
    }
  }
  for (let i = 0; i < n; i++) {
    const rc = scene.rects[i];
    chip(ctx, p, rc.x, rc.y, rc.w, rc.h, i, items[i], { fs: 8.3, compact: true, num: false, round: 14 });
  }
}

/* ------------------------------------------------------------------ */
/* Layout «Actividad interactiva» (tarjeta estática)                   */
/* ------------------------------------------------------------------ */

/** Parte `text` en líneas que caben en `maxW` (máx. `maxLines`; la última con «…»). */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean || maxLines < 1) return [];
  const lines: string[] = [];
  let rest = clean;
  let guard = 0;
  while (rest && lines.length < maxLines && guard++ < 8) {
    if (lines.length === maxLines - 1) {
      lines.push(fit(ctx, rest, maxW));
      break;
    }
    if (ctx.measureText(rest).width <= maxW) {
      lines.push(rest);
      break;
    }
    let lo = 1;
    let hi = rest.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (ctx.measureText(rest.slice(0, mid)).width <= maxW) lo = mid;
      else hi = mid - 1;
    }
    let cut = lo;
    const sp = rest.lastIndexOf(" ", cut);
    if (sp > 0 && sp >= Math.floor(cut * 0.5)) cut = sp;
    const line = rest.slice(0, cut).trimEnd();
    if (!line) {
      lines.push(fit(ctx, rest, maxW));
      break;
    }
    lines.push(line);
    rest = rest.slice(cut).trimStart();
  }
  return lines;
}








function drawActivity(ctx: CanvasRenderingContext2D, p: ArtPalette, rawActivity: SmartArtActivity | undefined, box: SmartArtBox): void {
  const act: SmartArtActivity = rawActivity && typeof rawActivity === "object" ? rawActivity : { media: { kind: "none" }, steps: [] };
  const steps: ActivityStep[] = Array.isArray(act.steps) ? (act.steps.slice(0, ACTIVITY_MAX_STEPS) as ActivityStep[]) : [];
  const n = steps.length;
  const acc = p.accent;
  const col2 = itemCol(p, 1);
  const col3 = itemCol(p, 2);
  const x = box.x;
  const y = box.y;
  const W = Math.max(40, box.w);
  const H = Math.max(30, box.h);

  /* Tarjeta */
  ctx.save();
  rr(ctx, x, y, W, H, 12);
  ctx.fillStyle = hexA(acc, p.vivo ? 0.1 : 0.06);
  ctx.fill();
  ctx.strokeStyle = hexA(acc, p.vivo ? 0.42 : 0.3);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const pad = Math.max(4, Math.min(9, W * 0.024));
  const innerX = x + pad;
  const innerY = y + pad;
  const innerW = Math.max(10, W - pad * 2);
  const innerH = Math.max(10, H - pad * 2);
  const tiny = innerH < 74 || innerW < 210;
  const fsBase = Math.max(6.4, Math.min(9.6, innerH * 0.058 + 1.4));
  const headH = Math.max(13, Math.min(19, innerH * 0.14));

  /* Cabecera: badge ACTIVIDAD + contador de retos */
  const fsBadge = Math.max(5.6, Math.min(7.4, headH * 0.42));
  const badgeW = Math.max(46, Math.min(96, innerW * (tiny ? 0.42 : 0.26)));
  ctx.save();
  rr(ctx, innerX, innerY, badgeW, headH, headH / 2);
  ctx.fillStyle = hexA(acc, 0.22);
  ctx.fill();
  ctx.strokeStyle = hexA(acc, 0.68);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  label(ctx, "ACTIVIDAD", innerX + badgeW / 2, innerY + headH / 2 + 0.4, badgeW - 6, fontOf(p, 800, fsBadge), p.text, "center");

  const countText = `${n} ${n === 1 ? "reto" : "retos"}${tiny || innerW < 292 ? "" : " · puntaje"}`;
  const fsCount = Math.max(5.8, Math.min(7.2, headH * 0.4));
  const countW = Math.min(Math.max(24, innerW - badgeW - 6), Math.max(30, countText.length * fsCount * 0.62 + 14));
  if (innerW - badgeW - 6 >= 24) {
    const cx0 = innerX + innerW - countW;
    ctx.save();
    rr(ctx, cx0, innerY, countW, headH, headH / 2);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = hexA(col2, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    label(ctx, countText, cx0 + countW / 2, innerY + headH / 2 + 0.4, countW - 6, fontOf(p, 800, fsCount), hexA(col2, 0.96), "center");
  }

  const bodyTop = innerY + headH + 5;
  const footerH = innerH >= 56 ? 15 : 0;
  const bodyBottom = innerY + innerH - (footerH > 0 ? footerH + 3 : 0);

  /* Miniaturas de medio (pictograma, sin cargar la imagen) */
  const media = act.media && typeof act.media === "object" ? act.media : { kind: "none" as const };
  const mediaKind = media.kind === "image" ? "image" : "none";
  const mediaReady = mediaKind === "image" ? activityImageSrc(media) !== "" : false;
  const showTile = mediaReady && !tiny && innerW >= 300;
  let tileW = 0;
  if (showTile) {
    tileW = Math.max(48, Math.min(86, innerW * 0.19));
    const tileH = Math.max(40, Math.min(56, Math.round(tileW * 0.62)));
    const tx = innerX + innerW - tileW;
    const ty = bodyTop;
    ctx.save();
    rr(ctx, tx, ty, tileW, tileH, 8);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fill();
    ctx.strokeStyle = hexA(acc, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    if (false) {
      const r = Math.min(10, tileH * 0.26);
      const px = tx + tileW / 2;
      const py = ty + tileH * 0.42;
      ctx.save();
      ctx.fillStyle = hexA(col2, 0.95);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU2);
      ctx.fill();
      ctx.fillStyle = "#0b0714";
      ctx.beginPath();
      ctx.moveTo(px - r * 0.34, py - r * 0.48);
      ctx.lineTo(px + r * 0.52, py);
      ctx.lineTo(px - r * 0.34, py + r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      const cxT = tx + tileW / 2;
      const cyT = ty + tileH * 0.42;
      const r = Math.min(10, tileH * 0.24);
      ctx.save();
      ctx.strokeStyle = hexA(col3, 0.95);
      ctx.fillStyle = hexA(col3, 0.22);
      ctx.lineWidth = 1.3;
      ctx.lineJoin = "round";
      rr(ctx, cxT - r * 1.25, cyT - r * 0.95, r * 2.5, r * 1.9, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cxT - r * 0.95, cyT + r * 0.8);
      ctx.lineTo(cxT - r * 0.2, cyT - r * 0.1);
      ctx.lineTo(cxT + r * 0.22, cyT + r * 0.34);
      ctx.lineTo(cxT + r * 0.55, cyT + r * 0.02);
      ctx.lineTo(cxT + r * 1.0, cyT + r * 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cxT + r * 0.62, cyT - r * 0.42, r * 0.24, 0, TAU2);
      ctx.fillStyle = hexA(col2, 0.95);
      ctx.fill();
      ctx.restore();
    }
    label(ctx, "IMAGEN", tx + tileW / 2, ty + tileH - 6, tileW - 6, fontOf(p, 800, 5.8), hexA(p.sub, 0.92), "center");
  }
  const mainX = innerX;
  const mainW = Math.max(40, innerW - (showTile ? tileW + 7 : 0));

  /* Pregunta del primer reto */
  const first: ActivityStep | null = n > 0 && steps[0] && typeof steps[0] === "object" ? steps[0] : null;
  const firstKind = first && isActivityKind(first.kind) ? first.kind : null;
  const firstMulti = !!first && first.kind === "choice" && first.multiple === true;
  const qRaw =
    first && typeof first.question === "string" && first.question.trim()
      ? first.question
      : typeof act.prompt === "string" && act.prompt.trim()
        ? act.prompt
        : firstKind
          ? activityDefaultQuestion(firstKind, "es", firstMulti)
          : "Añade retos a tu actividad";
  const fsQ = Math.max(7, Math.min(12.6, fsBase + 0.8 + Math.max(0, innerH - 130) * 0.02));
  const lhQ = fsQ + 2.6;
  const qLines = wrapLines(ctx, qRaw, mainW, tiny ? 1 : 2);
  let cursorY = bodyTop;
  for (const line of qLines) {
    label(ctx, line, mainX, cursorY + lhQ / 2, mainW, fontOf(p, 800, fsQ), p.text, "left");
    cursorY += lhQ;
  }
  const mockTop = cursorY + 5;
  const avail = Math.max(0, bodyBottom - mockTop);

  /* Simulación visual del primer reto (filas dinámicas según el alto). */
  if (first && firstKind && avail >= 12 && !tiny) {
    if (firstKind === "choice" && first.kind === "choice") {
      const rawOpts = Array.isArray(first.options) ? first.options : [];
      const gap = 4;
      const maxRows = Math.max(1, Math.min(6, Math.floor((avail + gap) / (17 + gap))));
      const rows: Array<{ text?: unknown; correct?: boolean }> =
        rawOpts.length > 0 ? rawOpts.slice(0, maxRows) : [{ text: "" }, { text: "" }, { text: "" }].slice(0, maxRows);
      const rowH = Math.max(11, Math.min(28, (avail - gap * (rows.length - 1)) / rows.length));
      const totalH = rows.length * rowH + gap * (rows.length - 1);
      const startY = mockTop + Math.max(0, (avail - totalH) / 2);
      for (let i = 0; i < rows.length; i++) {
        const ry = startY + i * (rowH + gap);
        if (ry + rowH > bodyBottom + 0.5) break;
        const col = itemCol(p, i);
        const o = rows[i];
        const isRight = !!o && o.correct === true;
        ctx.save();
        rr(ctx, mainX, ry, mainW, rowH, Math.min(8, rowH / 2));
        ctx.fillStyle = p.card;
        ctx.fill();
        ctx.strokeStyle = hexA(isRight ? col3 : col, isRight ? 0.8 : 0.34);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        const br = Math.min(8, rowH * 0.3);
        const bx = mainX + 7 + br;
        const by = ry + rowH / 2;
        ctx.save();
        ctx.fillStyle = hexA(col, 0.24);
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, TAU2);
        ctx.fill();
        ctx.restore();
        label(ctx, String.fromCharCode(65 + i), bx, by + 0.4, br * 2, fontOf(p, 800, Math.max(5.8, br * 1.05)), hexA(col, 0.96), "center");
        const tx = bx + br + 6;
        const tw = Math.max(8, mainX + mainW - tx - (isRight ? 15 : 6));
        const fsO = Math.max(6.4, Math.min(10.6, rowH * 0.42));
        const txt = typeof o?.text === "string" ? o.text : "";
        if (txt.trim()) {
          label(ctx, txt, tx, by + 0.4, tw, fontOf(p, 600, fsO), p.text, "left");
        } else {
          ctx.save();
          rr(ctx, tx, by - Math.max(1.5, rowH * 0.1), Math.min(tw, mainW * 0.5), Math.max(3, rowH * 0.2), 2);
          ctx.fillStyle = hexA(p.sub, 0.32);
          ctx.fill();
          ctx.restore();
        }
        if (isRight) label(ctx, "✓", mainX + mainW - 7, by + 0.6, 13, fontOf(p, 800, Math.min(11, rowH * 0.46)), hexA(col3, 0.96), "right");
      }
    } else if (firstKind === "pairs" && first.kind === "pairs") {
      const rawPairs = Array.isArray(first.pairs) ? first.pairs.filter((pr) => pr && (pr.left || pr.right)) : [];
      const gap = 5;
      const maxRows = Math.max(1, Math.min(3, Math.floor((avail + gap) / (19 + gap))));
      const rows = rawPairs.length > 0 ? rawPairs.slice(0, maxRows) : [{ left: "", right: "" }];
      const rowH = Math.max(12, Math.min(26, (avail - gap * (rows.length - 1)) / rows.length));
      const totalH = rows.length * rowH + gap * (rows.length - 1);
      const startY = mockTop + Math.max(0, (avail - totalH) / 2);
      const chipW = Math.max(30, (mainW - 22) / 2);
      for (let i = 0; i < rows.length; i++) {
        const ry = startY + i * (rowH + gap);
        if (ry + rowH > bodyBottom + 0.5) break;
        const col = itemCol(p, i);
        const colB = itemCol(p, i + 2);
        ctx.save();
        rr(ctx, mainX, ry, chipW, rowH, 7);
        ctx.fillStyle = p.card;
        ctx.fill();
        ctx.strokeStyle = hexA(col, 0.62);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        const rx = mainX + mainW - chipW;
        ctx.save();
        rr(ctx, rx, ry, chipW, rowH, 7);
        ctx.fillStyle = p.card;
        ctx.fill();
        ctx.strokeStyle = hexA(colB, 0.62);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        const fsP = Math.max(6.3, Math.min(10, rowH * 0.44));
        const pr = rows[i];
        const lt = typeof pr?.left === "string" ? pr.left : "";
        const rt = typeof pr?.right === "string" ? pr.right : "";
        label(ctx, lt || "—", mainX + 7, ry + rowH / 2 + 0.4, chipW - 14, fontOf(p, 600, fsP), p.text, "left");
        label(ctx, rt || "—", rx + 7, ry + rowH / 2 + 0.4, chipW - 14, fontOf(p, 600, fsP), p.text, "left");
        arrow(ctx, p, mainX + chipW + 2, ry + rowH / 2, rx - 2, ry + rowH / 2, acc, 1.3, 4.5);
      }
    } else if (firstKind === "order" && first.kind === "order") {
      const rawItems = Array.isArray(first.items) ? first.items.filter((t) => typeof t === "string" && t.trim()) : [];
      const gap = 4;
      const maxRows = Math.max(1, Math.min(4, Math.floor((avail + gap) / (16 + gap))));
      const shown: string[] = rawItems.length > 0 ? rawItems.slice(0, maxRows) : ["", "", ""].slice(0, maxRows);
      const rowH = Math.max(11, Math.min(24, (avail - gap * (shown.length - 1)) / shown.length));
      const totalH = shown.length * rowH + gap * (shown.length - 1);
      const startY = mockTop + Math.max(0, (avail - totalH) / 2);
      for (let i = 0; i < shown.length; i++) {
        const ry = startY + i * (rowH + gap);
        if (ry + rowH > bodyBottom + 0.5) break;
        const col = itemCol(p, i);
        ctx.save();
        rr(ctx, mainX, ry, mainW, rowH, Math.min(8, rowH / 2));
        ctx.fillStyle = p.card;
        ctx.fill();
        ctx.strokeStyle = hexA(col, 0.34);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        const br = Math.min(7.5, rowH * 0.3);
        const bx = mainX + 7 + br;
        const by = ry + rowH / 2;
        ctx.save();
        ctx.fillStyle = hexA(col, 0.9);
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, TAU2);
        ctx.fill();
        ctx.restore();
        label(ctx, String(i + 1), bx, by + 0.4, br * 2, fontOf(p, 800, Math.max(5.8, br * 1.05)), "#0b0714", "center");
        const txt = typeof shown[i] === "string" ? shown[i] : "";
        const fsO = Math.max(6.4, Math.min(10.2, rowH * 0.42));
        if (txt.trim()) label(ctx, txt, bx + br + 6, by + 0.4, Math.max(8, mainX + mainW - (bx + br + 6) - 26), fontOf(p, 600, fsO), p.text, "left");
        const fsM = Math.max(6.4, Math.min(10, rowH * 0.4));
        label(ctx, "↑", mainX + mainW - 16, by + 0.4, 10, fontOf(p, 700, fsM), hexA(p.sub, 0.8), "center");
        label(ctx, "↓", mainX + mainW - 7, by + 0.4, 10, fontOf(p, 700, fsM), hexA(p.sub, 0.8), "center");
      }
    } else if (firstKind === "hotspot" && first.kind === "hotspot") {
      const frameW = Math.min(mainW, Math.max(140, Math.min(280, avail * 1.5)));
      const frameH = Math.min(avail, Math.max(22, frameW * 0.5625));
      if (frameH >= 16) {
        ctx.save();
        rr(ctx, mainX, mockTop, frameW, frameH, 7);
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        ctx.fill();
        ctx.strokeStyle = hexA(acc, 0.55);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        const z = Array.isArray(first.zones) ? first.zones[0] : undefined;
        let zx = mainX + frameW * 0.36;
        let zy = mockTop + frameH * 0.28;
        let zw = frameW * 0.28;
        let zh = frameH * 0.42;
        if (z && Number.isFinite(z.x) && Number.isFinite(z.y) && Number.isFinite(z.w) && Number.isFinite(z.h) && z.w > 0 && z.h > 0) {
          const x1 = Math.max(0, Math.min(1, z.x));
          const y1 = Math.max(0, Math.min(1, z.y));
          const x2 = Math.max(x1, Math.min(1, z.x + z.w));
          const y2 = Math.max(y1, Math.min(1, z.y + z.h));
          zx = mainX + x1 * frameW;
          zy = mockTop + y1 * frameH;
          zw = Math.max(4, (x2 - x1) * frameW);
          zh = Math.max(4, (y2 - y1) * frameH);
        }
        ctx.save();
        ctx.setLineDash([3, 2]);
        rr(ctx, zx, zy, zw, zh, 4);
        ctx.fillStyle = hexA(col3, 0.24);
        ctx.fill();
        ctx.strokeStyle = hexA(col3, 0.9);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
        const px = zx + zw / 2;
        const py = zy + zh / 2;
        ctx.save();
        ctx.fillStyle = hexA(col2, 0.95);
        ctx.beginPath();
        ctx.arc(px, py, Math.min(5, Math.max(2.5, frameH * 0.12)), 0, TAU2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        if (frameW < mainW - 8) {
          label(ctx, "Toca la zona", mainX + frameW + 8, mockTop + frameH / 2, mainW - frameW - 8, fontOf(p, 700, Math.max(7.4, Math.min(10.4, frameH * 0.2))), hexA(p.sub, 0.92), "left");
        }
      }
    }
  } else if (!firstKind && avail >= 12 && !tiny) {
    const gap = 4;
    const rowH = Math.max(10, Math.min(24, (avail - gap) / 2));
    const startY = mockTop + Math.max(0, (avail - (rowH * 2 + gap)) / 2);
    for (let i = 0; i < 2; i++) {
      const ry = startY + i * (rowH + gap);
      if (ry + rowH > bodyBottom + 0.5) break;
      ctx.save();
      rr(ctx, mainX, ry, mainW, rowH, Math.min(8, rowH / 2));
      ctx.fillStyle = p.card;
      ctx.fill();
      ctx.strokeStyle = hexA(itemCol(p, i), 0.3);
      ctx.lineWidth = 1;
      ctx.stroke();
      rr(ctx, mainX + 10, ry + rowH / 2 - Math.max(1.5, rowH * 0.08), Math.min(mainW * 0.4, 90), Math.max(3, rowH * 0.16), 2);
      ctx.fillStyle = hexA(p.sub, 0.32);
      ctx.fill();
      ctx.restore();
    }
  }

  /* Pie: chips numerados de retos + «Puntaje» */
  if (footerH > 0) {
    const fy = innerY + innerH - footerH;
    const chipH = Math.min(13, footerH - 1);
    if (n > 0) {
      const gap = 4;
      const cw = Math.min(24, Math.max(12, chipH + (n <= 5 ? 4 : 0)));
      const showScore = !tiny && innerW >= 250;
      const chipsMaxX = innerX + innerW - (showScore ? 50 : 0);
      let fx = innerX;
      let shown = 0;
      for (let i = 0; i < n; i++) {
        if (fx + cw > chipsMaxX) break;
        const active = i === 0;
        const col = itemCol(p, i);
        ctx.save();
        rr(ctx, fx, fy + 0.5, cw, chipH, chipH / 2);
        ctx.fillStyle = active ? hexA(col, 0.92) : hexA(col, 0.14);
        ctx.fill();
        ctx.strokeStyle = hexA(col, active ? 0.95 : 0.42);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        label(ctx, String(i + 1), fx + cw / 2, fy + 0.5 + chipH / 2 + 0.3, cw - 4, fontOf(p, 800, Math.max(5.8, chipH * 0.52)), active ? "#0b0714" : p.text, "center");
        fx += cw + gap;
        shown++;
      }
      if (shown < n && fx + 16 <= innerX + innerW) {
        label(ctx, `+${n - shown}`, fx, fy + 0.5 + chipH / 2 + 0.3, 18, fontOf(p, 800, 6.4), hexA(p.sub, 0.9), "left");
      }
      if (showScore) {
        label(ctx, "Puntaje", innerX + innerW, fy + 0.5 + chipH / 2 + 0.3, 48, fontOf(p, 800, 6.6), hexA(p.sub, 0.88), "right");
      }
    } else {
      label(ctx, "Sin retos · añade el primero en la Ficha", innerX, fy + footerH / 2, innerW, fontOf(p, 600, 6.8), hexA(p.sub, 0.9), "left");
    }
  }
}

/**
 * Dibuja un nodo SmartArt completo (panel + cabecera + layout) centrado en el
 * origen local del nodo. Llamado por el renderer dentro de su translate/scale.
 */
export function drawSmartArtBody(
  ctx: CanvasRenderingContext2D,
  node: { title: string; note?: string; smartArt?: SmartArt; color?: string },
  theme: SmartArtTheme,
  opts: {
    nowMs?: number;
    reduced?: boolean;
    isRoot?: boolean;
    number?: string;
    preview?: boolean;
    /** Escena física viva provista por el renderer (si falta, se asienta). */
    scene?: SmartArtScene | null;
    /** Caja real del nodo (ancho override → alto derivado por aspecto). Si
     *  faltan, se usan `smartArtSize(art, isRoot)` (tamaño propio/auto). */
    w?: number;
    h?: number;
  } = {},
): void {
  const art = node.smartArt;
  if (!art) return;
  const isRoot = opts.isRoot === true;
  const base = smartArtSize(art, isRoot);
  const w = typeof opts.w === "number" && Number.isFinite(opts.w) && opts.w > 0 ? opts.w : base.w;
  const h = typeof opts.h === "number" && Number.isFinite(opts.h) && opts.h > 0 ? opts.h : base.h;
  const p = palOf(theme, art.finish ?? "vivo", opts);
  const x0 = -w / 2;
  const y0 = -h / 2;
  const accent = node.color && /^#[0-9a-f]{6}$/i.test(node.color) ? node.color : p.accent;
  const pal: ArtPalette = { ...p, accent };

  /* Panel exterior */
  ctx.save();
  if (pal.vivo && !pal.reduced) {
    ctx.shadowColor = hexA(accent, 0.5);
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 6;
  }
  rr(ctx, x0, y0, w, h, 20);
  const bg = ctx.createLinearGradient(x0, y0, x0 + w * 0.4, y0 + h);
  bg.addColorStop(0, mix(theme.cardFrameDark, accent, pal.vivo ? 0.2 : 0.08));
  bg.addColorStop(0.55, theme.cardFrameDark);
  bg.addColorStop(1, mix(theme.cardFrameMid, theme.cardFrameDark, 0.35));
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = hexA(accent, pal.vivo ? 0.8 : 0.55);
  ctx.lineWidth = pal.vivo ? 1.8 : 1.2;
  ctx.stroke();
  if (pal.vivo) {
    rr(ctx, x0 + 4, y0 + 4, w - 8, h - 8, 16);
    ctx.strokeStyle = hexA(theme.cardFrameLight, 0.22);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /* Cabecera: chip numérico aparte + título + nota (auto-ajuste y wrap,
   * respetando saltos de línea) + badge SmartArt. */
  const hdr = planSmartArtHeader(ctx, node, theme, isRoot, w, h, opts.number);
  if (hdr.chip) drawNumberChip(ctx, hdr.chip.metrics, hdr.chip.x, hdr.chip.centerY, hdr.chip.colors);
  const titleSize = hdr.fontSize;
  ctx.save();
  ctx.font = fontOf(pal, 800, titleSize);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = hdr.color;
  for (let i = 0; i < hdr.lines.length; i++) {
    ctx.fillText(hdr.lines[i], hdr.left, hdr.centersY[i] ?? y0 + 24);
  }
  ctx.restore();
  if (hdr.note) {
    ctx.save();
    ctx.font = fontOf(pal, 500, hdr.note.size);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = pal.sub;
    for (let i = 0; i < hdr.note.lines.length; i++) {
      ctx.fillText(hdr.note.lines[i], hdr.note.left, hdr.note.centersY[i] ?? hdr.sepY);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.fillStyle = hexA(accent, 0.16);
  rr(ctx, x0 + w - 86, y0 + 12, 70, 18, 9);
  ctx.fill();
  ctx.strokeStyle = hexA(accent, 0.55);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  label(ctx, "SMARTART", x0 + w - 51, y0 + 21.5, 64, fontOf(pal, 800, 7.2), hexA(accent, 0.95), "center");
  const sepY = hdr.sepY;
  ctx.save();
  ctx.strokeStyle = hexA(accent, 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 + 18, sepY);
  ctx.lineTo(x0 + w - 18, sepY);
  ctx.stroke();
  ctx.restore();

  /* Contenido */
  const cx = x0 + ART_CONTENT_SIDE;
  const cy = y0 + ART_CONTENT_TOP;
  const cw = w - ART_CONTENT_SIDE * 2;
  const ch = h - ART_CONTENT_TOP - ART_CONTENT_BOTTOM;
  const box: SmartArtBox = { x: cx, y: cy, w: cw, h: ch };
  /* «Actividad interactiva»: tarjeta estática propia, sin escena física. */
  if (art.layout === "activity") {
    glowDots(ctx, pal, cx, cy, cw, ch, 6);
    ctx.save();
    drawActivity(ctx, pal, art.activity, box);
    ctx.restore();
    ctx.restore();
    return;
  }
  const items = art.items.slice(0, SMART_ART_MAX_ITEMS);
  const given = opts.scene;
  const physicsScene: SmartArtScene =
    given && given.layout === art.layout && given.rects.length === items.length
      ? given
      : settleSmartArtScene(art.layout, items.length, box);
  glowDots(ctx, pal, cx, cy, cw, ch, Math.min(8, 4 + items.length));
  ctx.save();
  switch (art.layout) {
    case "list": drawList(ctx, pal, items, box, physicsScene); break;
    case "process": drawProcess(ctx, pal, items, box, physicsScene); break;
    case "timeline": drawTimeline(ctx, pal, items, box, physicsScene); break;
    case "cycle": drawCycle(ctx, pal, items, box, physicsScene); break;
    case "org": drawOrg(ctx, pal, items, box, physicsScene); break;
    case "radial": drawRadial(ctx, pal, items, box, physicsScene); break;
    case "pyramid": drawPyramid(ctx, pal, items, box, physicsScene); break;
    case "funnel": drawFunnel(ctx, pal, items, box, physicsScene); break;
    case "matrix": drawMatrix(ctx, pal, items, box, physicsScene); break;
    case "compare": drawCompare(ctx, pal, items, box, physicsScene); break;
    case "venn": drawVenn(ctx, pal, items, box, physicsScene); break;
    case "network": drawNetwork(ctx, pal, items, box, physicsScene); break;
    default: drawList(ctx, pal, items, box, physicsScene); break;
  }
  ctx.restore();
  ctx.restore();
}

/** Dibuja una miniatura real del layout (galería de la Ficha), a `w×h`. */
export function drawSmartArtPreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layout: SmartArtLayout,
  finish: SmartArtFinish,
  theme: SmartArtTheme,
  lang?: string,
): void {
  const W = typeof w === "number" && Number.isFinite(w) && w > 0 ? w : 260;
  const H = typeof h === "number" && Number.isFinite(h) && h > 0 ? h : 160;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const bw = SMART_ART_W;
  const bh = SMART_ART_H;
  const pad = Math.min(W, H) * 0.04;
  const s = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh);
  /* El cuerpo SmartArt se dibuja centrado en (0,0): centrar en el lienzo. */
  ctx.translate(W / 2, H / 2);
  ctx.scale(s, s);
  const ex = smartArtExampleFor(layout, lang);
  const art: SmartArt = {
    layout,
    finish,
    items: ex.items.map((it) => (it.sub ? { text: it.text, sub: it.sub } : { text: it.text })),
  };
  if (layout === "activity") art.activity = defaultSmartArtActivity([], lang);
  drawSmartArtBody(ctx, { title: ex.title, smartArt: art }, theme, { reduced: true, nowMs: 0, preview: true });
  ctx.restore();
}
