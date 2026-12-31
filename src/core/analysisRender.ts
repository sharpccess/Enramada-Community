/**
 * Tropikal Enramada — DIBUJO DE LA CAPA DE ANÁLISIS IA (puentes + lente + pins).
 *
 * Módulo PURO y determinista (sin DOM ni store), reutilizable por exportaciones:
 *   - `visibleAnalysisBridges(map)`: puentes propuestos con nodos existentes,
 *     ordenados por fuerza y recortados a `ENRAMADA_ANALYSIS_VISIBLE_BRIDGES`.
 *   - `resolveAnalysisLens(perspectivas, id)`: lente activa → conjunto de nodos.
 *   - `groupAnalysisPinsByNode(pins)`: pins agrupados por nodo (insignias DOM).
 *   - `buildAnalysisBridgeItems(...)` + `drawAnalysisBridges(g, items, opts)`:
 *     geometría y pintado de los puentes (violeta punteado, etiqueta en
 *     píldora con contraste, atenuación fuera de la lente).
 *   - `drawAnalysisLensRings(g, opts)`: aro/halo de acento en los nodos de la lente.
 *   - `analysisBridgePalette(dark)` / `isDarkAnalysisBackdrop(theme)` /
 *     `analysisVeilColor(hex)`: colores legibles en temas claros y oscuros.
 *
 * NO importa `render.ts` (evita ciclos): replica la geometría mínima de las
 * relaciones (ancla en el borde de la caja con `enramadaNodeBox`, curva
 * cuadrática determinista) y sólo usa `model.ts` / `analysis.ts` /
 * `analysisMetrics.ts` (tipos). Sin animación continua ni estado global.
 */
import {
  ENRAMADA_ANALYSIS_VISIBLE_BRIDGES,
  type EnramadaAnalysisBridge,
  type EnramadaAnalysisPin,
  type EnramadaAnalysisPinKind,
} from "./analysis";
import type { EnramadaPerspective } from "./analysisMetrics";
import { enramadaNodeBox, isPlateStyle, type EnramadaMap, type EnramadaNode } from "./model";
import { withCjkFonts } from "./i18nLocal";

/* ------------------------------------------------------------------ */
/* Tipos públicos                                                      */
/* ------------------------------------------------------------------ */

export interface AnalysisPoint {
  x: number;
  y: number;
}

export interface AnalysisBox {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

/** Rectángulo visible en coordenadas de mundo (compatible con `WorldViewport`). */
export interface AnalysisViewRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Vista de la capa de análisis que el renderer recibe en el fotograma
 * (`EnramadaFrame.analysisView`, opcional). Ausente o `layerOn: false` ⇒ el
 * render no dibuja nada (exportaciones/Presentar/PNG no cambian).
 */
export interface AnalysisRenderView {
  /** Capa de análisis encendida. false/ausente ⇒ sin puentes ni lente. */
  layerOn: boolean;
  /** Nodos de la perspectiva activa ya resueltos (null/ausente/vacío = sin lente). */
  highlightNodes?: ReadonlySet<string> | null;
  /** Puentes visibles ya filtrados/ordenados (opcional; si falta se calculan
   *  con `visibleAnalysisBridges(map)` dentro del renderer). */
  bridges?: readonly EnramadaAnalysisBridge[] | null;
}

export interface AnalysisLens {
  /** Id efectivo de la perspectiva (p. ej. `ai:persp-1` o `metrics:weight`). */
  id: string;
  title: string;
  idea: string;
  source: "ai" | "metrics";
  /** Nodos de la lente (conjunto para consultas O(1) en el renderer/Stage). */
  nodes: ReadonlySet<string>;
  perspective: EnramadaPerspective;
}

export interface AnalysisPinGroup {
  nodeId: string;
  count: number;
  /** Kind dominante (más frecuente; empate → risk > question > insight > comment). */
  kind: EnramadaAnalysisPinKind;
  pins: EnramadaAnalysisPin[];
}

export interface AnalysisBridgePalette {
  /** Trazo principal punteado. */
  stroke: string;
  /** Halo suave bajo el trazo. */
  halo: string;
  /** Punto de origen / relleno de la punta. */
  dot: string;
  /** Píldora de la etiqueta. */
  labelBg: string;
  labelFg: string;
  labelBorder: string;
  /** Aro de la lente sobre los nodos. */
  ring: string;
  ringHalo: string;
}

export interface AnalysisBridgeItem {
  bridge: EnramadaAnalysisBridge;
  from: EnramadaNode;
  to: EnramadaNode;
  fromBox: AnalysisBox;
  toBox: AnalysisBox;
  /** Polilínea de ancla a ancla (mundo). */
  points: AnalysisPoint[];
  /** Fuerza efectiva 0.1..1 (`strength ?? 0.5`, recortada). */
  strength: number;
  /** true si no hay lente o alguno de los extremos pertenece a la lente. */
  inLens: boolean;
}

export interface BuildAnalysisBridgeItemsOptions {
  map: EnramadaMap;
  root?: EnramadaNode | null;
  hidden?: ReadonlySet<string> | null;
  highlightNodes?: ReadonlySet<string> | null;
  /** Puentes ya filtrados por el llamador (por defecto `visibleAnalysisBridges(map)`). */
  bridges?: readonly EnramadaAnalysisBridge[] | null;
}

export interface DrawAnalysisBridgesOptions {
  pal?: AnalysisBridgePalette;
  /** Zoom de cámara (LOD de las etiquetas). */
  zoom?: number;
  /** Alpha base por nodo (filtros existentes); se usa el máx. de ambos extremos. */
  alphaOf?: ((id: string) => number) | null;
  /** Rectángulo visible en mundo para culling. */
  cull?: AnalysisViewRect | null;
  /** Opacidad de los puentes fuera de la lente (0.15–0.2; por defecto 0.16). */
  dimmedAlpha?: number;
  /** false = sólo líneas (sin píldoras de etiqueta). */
  labels?: boolean;
}

export interface DrawAnalysisLensRingsOptions {
  ordered: readonly EnramadaNode[];
  root?: EnramadaNode | null;
  highlightNodes: ReadonlySet<string>;
  hidden?: ReadonlySet<string> | null;
  cull?: AnalysisViewRect | null;
  pal?: AnalysisBridgePalette;
}

/* ------------------------------------------------------------------ */
/* Constantes                                                          */
/* ------------------------------------------------------------------ */

/** Opacidad de los puentes fuera de la lente activa. */
export const ANALYSIS_LENS_DIM_ALPHA = 0.16;
/** Opacidad de los nodos/etiquetas fuera de la lente (como el filtro de foco). */
export const ANALYSIS_LENS_NODE_DIM_ALPHA = 0.26;
/** Alpha del velo de fondo en la ruta sin caché de pantalla con lente. */
export const ANALYSIS_LENS_VEIL_ALPHA = 0.62;
const BRIDGE_LABEL_MAX = 60;
const BRIDGE_LABEL_MIN_ZOOM = 0.35;
const BRIDGE_DASH: [number, number] = [6, 6];
const LABEL_FONT_FAMILY = withCjkFonts('system-ui, -apple-system, "Segoe UI", sans-serif');
const LABEL_FONT_PX = 11;
const PIN_KIND_PRIORITY: Record<EnramadaAnalysisPinKind, number> = {
  risk: 0,
  question: 1,
  insight: 2,
  comment: 3,
};

/* ------------------------------------------------------------------ */
/* Utilidades locales                                                  */
/* ------------------------------------------------------------------ */

function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Fuerza efectiva de un puente: `strength ?? 0.5` finita, recortada 0.1..1. */
export function analysisBridgeStrength(bridge: Pick<EnramadaAnalysisBridge, "strength"> | null | undefined): number {
  const raw = bridge ? bridge.strength : undefined;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0.5;
  return clamp(raw, 0.1, 1);
}

function parseHexRgb(raw: string | null | undefined): [number, number, number] | null {
  if (typeof raw !== "string") return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * ¿El fondo del tema es oscuro? (para elegir píldora oscura/clara y el violeta
 * más legible). Usa `bgMid` (o `bgTop`/`bgBottom`) y asume oscuro si no es hex.
 */
export function isDarkAnalysisBackdrop(
  theme: { bgTop?: string; bgMid?: string; bgBottom?: string } | null | undefined,
): boolean {
  const rgb = parseHexRgb(theme?.bgMid) ?? parseHexRgb(theme?.bgTop) ?? parseHexRgb(theme?.bgBottom);
  if (!rgb) return true;
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  return lum < 0.5;
}

/** Color del velo de atenuación (fondo del tema con alfa, o negro suave si no es hex). */
export function analysisVeilColor(bgHex: string | null | undefined, alpha = ANALYSIS_LENS_VEIL_ALPHA): string {
  const a = clamp(Number.isFinite(alpha) ? alpha : ANALYSIS_LENS_VEIL_ALPHA, 0, 1);
  const rgb = parseHexRgb(bgHex);
  const c = rgb ?? [7, 7, 7];
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

/** Paleta de los puentes/lente: violeta legible en temas oscuros y claros. */
export function analysisBridgePalette(dark: boolean): AnalysisBridgePalette {
  return dark
    ? {
        stroke: "#a78bfa",
        halo: "rgba(167,139,250,0.30)",
        dot: "#ddd6fe",
        labelBg: "rgba(24,18,44,0.94)",
        labelFg: "#f5f3ff",
        labelBorder: "rgba(167,139,250,0.62)",
        ring: "#c4b5fd",
        ringHalo: "rgba(167,139,250,0.22)",
      }
    : {
        stroke: "#7c3aed",
        halo: "rgba(124,58,237,0.22)",
        dot: "#6d28d9",
        labelBg: "rgba(255,255,255,0.96)",
        labelFg: "#2e1065",
        labelBorder: "rgba(124,58,237,0.5)",
        ring: "#7c3aed",
        ringHalo: "rgba(124,58,237,0.18)",
      };
}

/* ------------------------------------------------------------------ */
/* Puentes visibles (puro)                                             */
/* ------------------------------------------------------------------ */

/**
 * Puentes propuestos por la IA que se pueden pintar: ambos extremos existen
 * en `map.nodes`, sin `from === to`; ordenados por fuerza descendente
 * (`strength ?? 0.5`) y luego por `id`; recortados a
 * `ENRAMADA_ANALYSIS_VISIBLE_BRIDGES` (12). Puro y determinista.
 */
export function visibleAnalysisBridges(map: EnramadaMap): EnramadaAnalysisBridge[] {
  const bridges = map && map.analysis && Array.isArray(map.analysis.bridges) ? map.analysis.bridges : null;
  if (!bridges || bridges.length === 0) return [];
  const nodeIds = new Set<string>();
  for (const n of Array.isArray(map.nodes) ? map.nodes : []) {
    if (n && typeof n.id === "string" && n.id) nodeIds.add(n.id);
  }
  const ranked: Array<{ bridge: EnramadaAnalysisBridge; strength: number }> = [];
  for (const b of bridges) {
    if (!b || typeof b.from !== "string" || typeof b.to !== "string") continue;
    if (!b.from || !b.to || b.from === b.to) continue;
    if (!nodeIds.has(b.from) || !nodeIds.has(b.to)) continue;
    ranked.push({ bridge: b, strength: analysisBridgeStrength(b) });
  }
  ranked.sort((a, b) => b.strength - a.strength || cmpStr(a.bridge.id ?? "", b.bridge.id ?? ""));
  return ranked.slice(0, ENRAMADA_ANALYSIS_VISIBLE_BRIDGES).map((r) => r.bridge);
}

/* ------------------------------------------------------------------ */
/* Lente de perspectiva (puro)                                         */
/* ------------------------------------------------------------------ */

/**
 * Resuelve la lente activa a partir de las perspectivas efectivas
 * (`effectiveAnalysisPerspectives(doc, lang)`). Acepta el id efectivo
 * (`ai:persp-1`, `metrics:weight`…), el id crudo de la IA (`persp-1` → `ai:persp-1`)
 * o el prefijado sin `ai:`. Id desconocido/vacío o sin nodos ⇒ null.
 */
export function resolveAnalysisLens(
  perspectives: readonly EnramadaPerspective[] | null | undefined,
  perspectiveId: string | null | undefined,
): AnalysisLens | null {
  const id = typeof perspectiveId === "string" ? perspectiveId.trim() : "";
  if (!id || !Array.isArray(perspectives) || perspectives.length === 0) return null;
  const candidates: string[] = [id];
  if (id.startsWith("ai:")) candidates.push(id.slice(3));
  else candidates.push(`ai:${id}`);
  let hit: EnramadaPerspective | null = null;
  for (const c of candidates) {
    hit = perspectives.find((p) => !!p && p.id === c) ?? null;
    if (hit) break;
  }
  if (!hit || !Array.isArray(hit.nodes) || hit.nodes.length === 0) return null;
  const nodes = new Set<string>();
  for (const n of hit.nodes) if (typeof n === "string" && n) nodes.add(n);
  if (nodes.size === 0) return null;
  return {
    id: hit.id,
    title: hit.title,
    idea: hit.idea,
    source: hit.source,
    nodes,
    perspective: hit,
  };
}

/* ------------------------------------------------------------------ */
/* Pins agrupados por nodo (puro)                                      */
/* ------------------------------------------------------------------ */

/**
 * Agrupa los pins del análisis por `nodeId`: nº de pins, kind dominante
 * (más frecuente; empate → risk > question > insight > comment) y lista de
 * pins. Orden estable por `nodeId`. Entradas inválidas se ignoran.
 */
export function groupAnalysisPinsByNode(
  pins: readonly EnramadaAnalysisPin[] | null | undefined,
): AnalysisPinGroup[] {
  if (!Array.isArray(pins) || pins.length === 0) return [];
  const groups = new Map<string, { pins: EnramadaAnalysisPin[]; kinds: Map<EnramadaAnalysisPinKind, number> }>();
  for (const p of pins) {
    if (!p || typeof p.nodeId !== "string" || !p.nodeId) continue;
    let g = groups.get(p.nodeId);
    if (!g) {
      g = { pins: [], kinds: new Map() };
      groups.set(p.nodeId, g);
    }
    g.pins.push(p);
    const kind: EnramadaAnalysisPinKind =
      p.kind === "risk" || p.kind === "question" || p.kind === "insight" || p.kind === "comment"
        ? p.kind
        : "comment";
    g.kinds.set(kind, (g.kinds.get(kind) ?? 0) + 1);
  }
  const out: AnalysisPinGroup[] = [];
  for (const [nodeId, g] of groups) {
    let best: EnramadaAnalysisPinKind = "comment";
    let bestCount = -1;
    for (const [kind, count] of g.kinds) {
      if (count > bestCount || (count === bestCount && PIN_KIND_PRIORITY[kind] < PIN_KIND_PRIORITY[best])) {
        best = kind;
        bestCount = count;
      }
    }
    out.push({ nodeId, count: g.pins.length, kind: best, pins: g.pins });
  }
  out.sort((a, b) => cmpStr(a.nodeId, b.nodeId));
  return out;
}

/* ------------------------------------------------------------------ */
/* Geometría de los puentes                                            */
/* ------------------------------------------------------------------ */

function rimDistance(box: { w: number; h: number; r: number }, ux: number, uy: number): number {
  if (Math.abs(box.w - box.h) < 0.5) return box.r;
  const tx = Math.abs(ux) > 1e-3 ? box.w / 2 / Math.abs(ux) : 1e9;
  const ty = Math.abs(uy) > 1e-3 ? box.h / 2 / Math.abs(uy) : 1e9;
  return Math.min(tx, ty);
}

/** Hash FNV-1a determinista (semilla + texto) para la comba del puente. */
function bridgeHash(seed: number, text: string): number {
  let h = (2166136261 ^ (Math.round(Number.isFinite(seed) ? seed : 0) | 0)) >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Polilínea de un puente entre las cajas de dos nodos: cuadrática que nace y
 * muere en el borde de cada caja (con hueco para la punta), con comba
 * determinista por `seed` + `bridgeId` sesgada al lado opuesto a la raíz
 * (si la raíz no es uno de los extremos). 26 muestras; sin estado ni azar.
 */
export function analysisBridgeCurvePoints(args: {
  from: EnramadaNode;
  to: EnramadaNode;
  fromBox: AnalysisBox;
  toBox: AnalysisBox;
  root?: EnramadaNode | null;
  seed: number;
  bridgeId: string;
}): AnalysisPoint[] {
  const { from, to, fromBox, toBox, root, seed, bridgeId } = args;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (!(dist > 1)) return [];
  const ux = dx / dist;
  const uy = dy / dist;
  const gap = 4;
  const sa = rimDistance(fromBox, ux, uy) + gap;
  const sb = rimDistance(toBox, -ux, -uy) + gap;
  const p0: AnalysisPoint = { x: from.x + ux * sa, y: from.y + uy * sa };
  const p2: AnalysisPoint = { x: to.x - ux * sb, y: to.y - uy * sb };
  const chord = Math.hypot(p2.x - p0.x, p2.y - p0.y);
  if (chord < 10) return [];
  const nx = -uy;
  const ny = ux;
  const mid: AnalysisPoint = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 };
  const h = bridgeHash(seed, `bridge:${bridgeId}`);
  const unit = (h & 0xffff) / 0xffff;
  const side = (h & 0x10000) !== 0 ? 1 : -1;
  let bow = side * clamp(chord * (0.16 + 0.1 * unit) + 10, 18, 120);
  if (root && root.id !== from.id && root.id !== to.id) {
    const pull = (root.x - mid.x) * nx + (root.y - mid.y) * ny;
    if (pull * bow > 0) bow = -bow;
  }
  const ctrl: AnalysisPoint = { x: mid.x + nx * bow * 2, y: mid.y + ny * bow * 2 };
  const n = 26;
  const pts: AnalysisPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    pts.push({
      x: a * p0.x + b * ctrl.x + c * p2.x,
      y: a * p0.y + b * ctrl.y + c * p2.y,
    });
  }
  return pts;
}

/**
 * Construye los elementos de dibujo de los puentes visibles (nodos existentes,
 * no ocultos, con su polilínea y marca `inLens`). Coste O(puentes × nodos).
 */
export function buildAnalysisBridgeItems(opts: BuildAnalysisBridgeItemsOptions): AnalysisBridgeItem[] {
  const map = opts?.map;
  if (!map || !map.analysis) return [];
  const bridges = Array.isArray(opts.bridges) ? opts.bridges : visibleAnalysisBridges(map);
  if (bridges.length === 0) return [];
  const byId = new Map<string, EnramadaNode>();
  for (const n of Array.isArray(map.nodes) ? map.nodes : []) {
    if (n && typeof n.id === "string" && !byId.has(n.id)) byId.set(n.id, n);
  }
  const root = opts.root ?? null;
  const hidden = opts.hidden ?? null;
  const lens = opts.highlightNodes && opts.highlightNodes.size > 0 ? opts.highlightNodes : null;
  const seed = typeof map.seed === "number" && Number.isFinite(map.seed) ? map.seed : 0;
  const items: AnalysisBridgeItem[] = [];
  const capped = bridges.slice(0, ENRAMADA_ANALYSIS_VISIBLE_BRIDGES);
  for (const bridge of capped) {
    if (!bridge || typeof bridge.from !== "string" || typeof bridge.to !== "string") continue;
    if (!bridge.from || !bridge.to || bridge.from === bridge.to) continue;
    const from = byId.get(bridge.from);
    const to = byId.get(bridge.to);
    if (!from || !to) continue;
    if (hidden && (hidden.has(from.id) || hidden.has(to.id))) continue;
    const fromBox = enramadaNodeBox(from, from === root);
    const toBox = enramadaNodeBox(to, to === root);
    const points = analysisBridgeCurvePoints({
      from,
      to,
      fromBox,
      toBox,
      root,
      seed,
      bridgeId: typeof bridge.id === "string" && bridge.id ? bridge.id : `${bridge.from}>${bridge.to}`,
    });
    if (points.length < 2) continue;
    items.push({
      bridge,
      from,
      to,
      fromBox,
      toBox,
      points,
      strength: analysisBridgeStrength(bridge),
      inLens: !lens || lens.has(from.id) || lens.has(to.id),
    });
  }
  return items;
}

/* ------------------------------------------------------------------ */
/* Dibujo                                                              */
/* ------------------------------------------------------------------ */

function traceSmoothPath(g: CanvasRenderingContext2D, pts: readonly AnalysisPoint[]): void {
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    g.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last.x, last.y);
}

/** Rectángulo redondeado manual (sin `ctx.roundRect`: compatible con canvas falsos). */
function traceRoundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

/** Grosor del trazo según fuerza: 1.25 px (0.1) … 3 px (1.0); 0.5 → ~2 px. */
export function analysisBridgeStrokeWidth(strength: number): number {
  const s = clamp(Number.isFinite(strength) ? strength : 0.5, 0.1, 1);
  return 1.25 + 1.75 * ((s - 0.1) / 0.9);
}

function drawArrowHead(
  g: CanvasRenderingContext2D,
  tip: AnalysisPoint,
  prev: AnalysisPoint,
  size: number,
  fill: string,
  casing: string,
): void {
  let tx = tip.x - prev.x;
  let ty = tip.y - prev.y;
  const m = Math.hypot(tx, ty);
  if (!(m > 1e-6)) return;
  tx /= m;
  ty /= m;
  const nx = -ty;
  const ny = tx;
  const half = size * 0.42;
  const bx = tip.x - tx * size;
  const by = tip.y - ty * size;
  g.beginPath();
  g.moveTo(tip.x, tip.y);
  g.lineTo(bx + nx * half, by + ny * half);
  g.lineTo(bx - nx * half, by - ny * half);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineJoin = "round";
  g.lineWidth = 1.2;
  g.strokeStyle = casing;
  g.stroke();
}

function bridgeLabelText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (s.length <= BRIDGE_LABEL_MAX) return s;
  return `${s.slice(0, BRIDGE_LABEL_MAX - 1).trimEnd()}…`;
}

function polylineBounds(pts: readonly AnalysisPoint[]): { x: number; y: number; w: number; h: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Punto y tangente aproximada a la fracción de longitud de arco `frac` (0..1). */
function pointAtArcFraction(pts: readonly AnalysisPoint[], frac: number): AnalysisPoint | null {
  const n = pts.length;
  if (n === 0) return null;
  if (n === 1) return pts[0];
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    lengths.push(d);
    total += d;
  }
  if (!(total > 1e-6)) return pts[0];
  const target = clamp(frac, 0, 1) * total;
  let acc = 0;
  for (let i = 1; i < n; i++) {
    const seg = lengths[i - 1];
    if (acc + seg >= target || i === n - 1) {
      const u = seg > 1e-6 ? clamp((target - acc) / seg, 0, 1) : 0;
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u,
      };
    }
    acc += seg;
  }
  return pts[n - 1];
}

/**
 * Etiqueta del puente en píldora con contraste, en el punto medio de la curva
 * (se prueba 0.5, 0.4/0.6, 0.32/0.68 para no tapar las cajas de los nodos; si
 * todos tapan, no se dibuja). Texto máx. 60 con elipsis. Hereda el `globalAlpha`
 * del puente (los atenuados también atenúan su etiqueta).
 */
function drawBridgeLabel(
  g: CanvasRenderingContext2D,
  item: AnalysisBridgeItem,
  pal: AnalysisBridgePalette,
  text: string,
  cull: AnalysisViewRect | null,
): void {
  if (!text) return;
  const font = `600 ${LABEL_FONT_PX}px ${LABEL_FONT_FAMILY}`;
  let tw = 0;
  try {
    g.font = font;
    tw = g.measureText(text).width;
  } catch {
    tw = 0;
  }
  if (!(tw > 0)) tw = text.length * LABEL_FONT_PX * 0.6;
  const padX = 7;
  const pillH = 19;
  const pillW = Math.ceil(tw) + padX * 2;
  const obstacles = [
    { x: item.fromBox.x - 5, y: item.fromBox.y - 5, w: item.fromBox.w + 10, h: item.fromBox.h + 10 },
    { x: item.toBox.x - 5, y: item.toBox.y - 5, w: item.toBox.w + 10, h: item.toBox.h + 10 },
  ];
  const fractions: readonly number[] = [0.5, 0.4, 0.6, 0.32, 0.68];
  let cx: number | null = null;
  let cy = 0;
  for (const f of fractions) {
    const at = pointAtArcFraction(item.points, f);
    if (!at) continue;
    const rect = { x: at.x - pillW / 2, y: at.y - pillH / 2, w: pillW, h: pillH };
    if (obstacles.some((o) => rectsOverlap(rect, o))) continue;
    cx = at.x;
    cy = at.y;
    break;
  }
  if (cx === null) return;
  const rect = { x: cx - pillW / 2, y: cy - pillH / 2, w: pillW, h: pillH };
  if (cull && (rect.x + rect.w < cull.x0 || rect.x > cull.x1 || rect.y + rect.h < cull.y0 || rect.y > cull.y1)) return;
  g.save();
  try {
    traceRoundRect(g, rect.x, rect.y, rect.w, rect.h, pillH / 2);
    g.fillStyle = pal.labelBg;
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = pal.labelBorder;
    g.stroke();
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = pal.labelFg;
    g.fillText(text, cx, cy + 0.5);
  } finally {
    g.restore();
  }
}

/**
 * Pinta los puentes de análisis sobre `g` (coordenadas de mundo): halo suave +
 * trazo discontinuo `[6,6]` de grosor según fuerza, punto en el origen y
 * pequeña punta en el destino, y etiqueta en píldora. Con lente activa los
 * puentes con algún extremo en ella van a plena opacidad y el resto a
 * `dimmedAlpha` (~0.16). Estático y determinista (sin animación).
 */
export function drawAnalysisBridges(
  g: CanvasRenderingContext2D,
  items: readonly AnalysisBridgeItem[],
  opts: DrawAnalysisBridgesOptions = {},
): void {
  if (!g || !Array.isArray(items) || items.length === 0) return;
  const pal = opts.pal ?? analysisBridgePalette(true);
  const zoom = typeof opts.zoom === "number" && Number.isFinite(opts.zoom) && opts.zoom > 0 ? opts.zoom : 1;
  const dimmedAlpha =
    typeof opts.dimmedAlpha === "number" && Number.isFinite(opts.dimmedAlpha)
      ? clamp(opts.dimmedAlpha, 0, 1)
      : ANALYSIS_LENS_DIM_ALPHA;
  const showLabels = opts.labels !== false && zoom >= BRIDGE_LABEL_MIN_ZOOM;
  const cull = opts.cull ?? null;
  for (const item of items) {
    if (!item || !Array.isArray(item.points) || item.points.length < 2) continue;
    const base = opts.alphaOf ? Math.max(opts.alphaOf(item.from.id), opts.alphaOf(item.to.id)) : 1;
    const opacity = base * (item.inLens ? 1 : dimmedAlpha);
    if (!(opacity > 0.02)) continue;
    if (cull) {
      const b = polylineBounds(item.points);
      const pad = 30;
      if (b.x + b.w + pad < cull.x0 || b.x - pad > cull.x1 || b.y + b.h + pad < cull.y0 || b.y - pad > cull.y1) continue;
    }
    const s = clamp(Number.isFinite(item.strength) ? item.strength : 0.5, 0.1, 1);
    const width = analysisBridgeStrokeWidth(s);
    const label = showLabels ? bridgeLabelText(item.bridge.label) : "";
    g.save();
    try {
      g.globalAlpha = opacity;
      g.globalCompositeOperation = "source-over";
      g.lineCap = "round";
      g.lineJoin = "round";
      /* Halo suave + trazo principal, ambos discontinuos [6, 6]. */
      traceSmoothPath(g, item.points);
      g.setLineDash([BRIDGE_DASH[0], BRIDGE_DASH[1]]);
      g.lineWidth = width + 3.2;
      g.strokeStyle = pal.halo;
      g.stroke();
      traceSmoothPath(g, item.points);
      g.setLineDash([BRIDGE_DASH[0], BRIDGE_DASH[1]]);
      g.lineWidth = width;
      g.strokeStyle = pal.stroke;
      g.stroke();
      g.setLineDash([]);
      /* Extremos: punto en el origen y pequeña punta en el destino. */
      const p0 = item.points[0];
      g.fillStyle = pal.dot;
      g.beginPath();
      g.arc(p0.x, p0.y, 2.2 + 1.7 * s, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 1.4;
      g.strokeStyle = pal.halo;
      g.stroke();
      const tip = item.points[item.points.length - 1];
      const prev = item.points[item.points.length - 2];
      drawArrowHead(g, tip, prev, 7.5 + 3.5 * s, pal.dot, pal.halo);
      if (label) drawBridgeLabel(g, item, pal, label, cull);
    } finally {
      g.restore();
    }
  }
}







export function drawAnalysisLensRings(g: CanvasRenderingContext2D, opts: DrawAnalysisLensRingsOptions): void {
  if (!g || !opts || !opts.highlightNodes || opts.highlightNodes.size === 0) return;
  const ordered = opts.ordered;
  if (!Array.isArray(ordered) || ordered.length === 0) return;
  const { highlightNodes } = opts;
  const pal = opts.pal ?? analysisBridgePalette(true);
  const root = opts.root ?? null;
  const hidden = opts.hidden ?? null;
  const cull = opts.cull ?? null;
  for (const node of ordered) {
    if (!node || !highlightNodes.has(node.id)) continue;
    if (hidden && hidden.has(node.id)) continue;
    const box = enramadaNodeBox(node, node === root);
    if (cull) {
      const pad = 24;
      if (box.x + box.w + pad < cull.x0 || box.x - pad > cull.x1 || box.y + box.h + pad < cull.y0 || box.y - pad > cull.y1) {
        continue;
      }
    }
    const plate = !!node.picture || !!node.smartArt || !!node.tablero || isPlateStyle(node.style);
    g.save();
    try {
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      g.lineJoin = "round";
      g.lineCap = "round";
      if (plate) {
        const grow = 5;
        const rad = node.smartArt || node.tablero || node.picture ? 24 : 26;
        traceRoundRect(g, box.x - grow, box.y - grow, box.w + grow * 2, box.h + grow * 2, rad);
      } else {
        g.beginPath();
        if (box.h > box.w + 0.5) g.ellipse(node.x, node.y, box.w / 2 + 5, box.h / 2 + 5, 0, 0, Math.PI * 2);
        else g.arc(node.x, node.y, box.w / 2 + 5, 0, Math.PI * 2);
      }
      g.strokeStyle = pal.ringHalo;
      g.lineWidth = 9;
      g.stroke();
      g.strokeStyle = pal.ring;
      g.lineWidth = 2.6;
      g.stroke();
    } finally {
      g.restore();
    }
  }
}
