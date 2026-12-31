/**
 * Tropikal Enramada — Arte de revelado «Linterna» y «Hormiguero» (Canvas 2D puro).
 *
 * Se pinta al FINAL del fotograma, encima de la escena del mapa, en espacio de
 * pantalla (el `ctx` recibido ya trae la transformación base dpr y trabajamos en
 * px CSS de `width`×`height`). Todo es determinista (hash/ruido propios con
 * `seed`, sin `Math.random`), sin DOM al importar (los canvas se crean dentro de
 * las funciones de pintura) y con cachés a nivel de módulo:
 *   · `maskCache`     — lienzo offscreen del velo/papel con los agujeros.
 *   · `veilCache`     — velo oscuro de «Linterna» (gradiente + viñeta + grano).
 *   · `paperCache`    — papel oscuro/carbonizado de «Hormiguero».
 *   · sprites de glow (teñidos, cuantizados) y sprite de agujero suave.
 *
 * «Linterna»: velo nocturno casi negro; los nodos y nexos ya revelados quedan
 * iluminados con agujeros de penumbra ancha (destination-out sobre la máscara);
 * el haz cálido viaja por la arista activa (estela + cono + núcleo), vuelve por
 * el árbol (`returnFrac`, prevFocus→origin) y al llegar enciende el nodo con un
 * pulso mientras su agujero se abre con `settle`. Motas de polvo iluminadas.
 *
 * «Hormiguero»: papel marrón-negro rico (fbm + grano + fibras + motas + manchas);
 * el frente abre grutas/galerías de borde irregular (blobs/ribbons con ruido
 * 1D/2D dependiente de seed, posición y tiempo), borde carbonizado, filo de
 * brasa, chamuscado, llamaradas breves, ascuas/chispas y pulso al llegar al nodo.
 *
 * «Pintura»: pinceladas húmedas sin lienzo (ver `revealPaintArt.ts`).
 */
export interface RevealArtPoint {
  x: number;
  y: number;
}
import { paintRevealPaint } from "./revealPaintArt";
export interface RevealArtNode {
  id: string;
  /** Centro del nodo en coordenadas de mundo. */
  x: number;
  y: number;
  /** Caja del nodo en mundo: esquina superior izquierda + tamaño. */
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  parentId: string | null;
  /** Polilínea real de la arista entrante padre→nodo (mundo); null en la raíz. */
  path: RevealArtPoint[] | null;
  /** true para la raíz. */
  root?: boolean;
  /** true si el nodo ya estaba revelado antes de este paso (todos menos el activo). */
  revealed?: boolean;
}
export interface RevealArtTheme {
  accent: string;
  accent2?: string;
  bgTop?: string;
  bgMid?: string;
  bgBottom?: string;
  textMain?: string;
}
export interface RevealArtInput {
  mode: "linterna" | "hormiguero" | "pintura";
  /** Tamaño lógico (CSS px) de la vista; camera usa este mismo espacio. */
  width: number;
  height: number;
  
  dpr?: number;
  camera: { x: number; y: number; zoom: number };
  nodes: RevealArtNode[];
  /** Nodo que se revela ahora (null = sin frente; la luz descansa en focusId). */
  activeId: string | null;
  originId?: string | null;
  prevFocusId?: string | null;
  /** 0..1 frente sobre la arista origen→activo (en raíz: 1). */
  front: number;
  /** 0..1 encendido/asentado del nodo activo (en raíz es la ignición). */
  settle: number;
  /** 0..1 vuelta de la luz desde prevFocus hasta origin (solo linterna). */
  returnFrac?: number;
  timeMs?: number;
  seed?: number;
  theme: RevealArtTheme;
  focusId?: string | null;
}

/* ------------------------------------------------------------------ */
/* Utilidades numéricas, color y ruido determinista                    */
/* ------------------------------------------------------------------ */
type Rgb = [number, number, number];
const TAU = Math.PI * 2;

function clampN(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
}
function clamp01(v: number): number {
  return clampN(v, 0, 1);
}
function finOr(v: unknown, def: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : def;
}
function lerpN(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function smoothstep(e0: number, e1: number, x: number): number {
  if (e1 <= e0) return x >= e1 ? 1 : 0;
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
function easeOutCubic(t: number): number {
  const u = clamp01(t);
  const r = 1 - u;
  return 1 - r * r * r;
}

function parseColor(raw: unknown, fallback: Rgb): Rgb {
  if (typeof raw !== "string") return fallback;
  const s = raw.trim();
  if (!s) return fallback;
  if (s.charAt(0) === "#") {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
    } else if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
    }
    return fallback;
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(s);
  if (m) {
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [clampN(r, 0, 255), clampN(g, 0, 255), clampN(b, 0, 255)];
    }
  }
  return fallback;
}
function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = clamp01(t);
  return [Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u), Math.round(a[2] + (b[2] - a[2]) * u)];
}
function rgba(c: Rgb, a: number): string {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${clamp01(a).toFixed(3)})`;
}

/** Hash entero → [0,1) (xorshift con mezcla multiplicativa; determinista). */
function h32(n: number): number {
  let x = (Math.imul(n | 0, 0x27d4eb2d) ^ 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
function h2(a: number, b: number): number {
  return h32((Math.imul(a | 0, 0x1b873593) + Math.imul(b | 0, 0x5bd1e995)) | 0);
}
function h3(a: number, b: number, c: number): number {
  return h32((Math.imul(a | 0, 0x1b873593) + Math.imul(b | 0, 0x5bd1e995) + Math.imul(c | 0, 0x68e31da4)) | 0);
}
function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
/** Ruido de valor 1D suave (interpolación cúbica). */
function vn1(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return h32(i) * (1 - u) + h32(i + 1) * u;
}
/** Ruido de valor 2D suave. */
function vn2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = h2(xi, yi);
  const b = h2(xi + 1, yi);
  const c = h2(xi, yi + 1);
  const d = h2(xi + 1, yi + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/* ------------------------------------------------------------------ */
/* Polilíneas / geometría                                              */
/* ------------------------------------------------------------------ */
interface PathGeom {
  pts: RevealArtPoint[];
  cum: number[];
  total: number;
}
interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function geomOf(pts: readonly RevealArtPoint[]): PathGeom {
  const cum: number[] = [0];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    acc += Number.isFinite(d) ? d : 0;
    cum.push(acc);
  }
  return { pts: pts as RevealArtPoint[], cum, total: acc };
}

/** Punto + tangente suavizada a distancia de arco `dist` (mundo). */
function pointAtDist(g: PathGeom, dist: number): { x: number; y: number; tx: number; ty: number } {
  const pts = g.pts;
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0, tx: 1, ty: 0 };
  if (n === 1 || g.total <= 1e-6) return { x: pts[0].x, y: pts[0].y, tx: 1, ty: 0 };
  const d = clampN(dist, 0, g.total);
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (g.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[lo + 1];
  const segLen = g.cum[lo + 1] - g.cum[lo];
  const u = segLen > 1e-6 ? (d - g.cum[lo]) / segLen : 0;
  const x = a.x + (b.x - a.x) * u;
  const y = a.y + (b.y - a.y) * u;
  let tx = b.x - a.x;
  let ty = b.y - a.y;
  const p0 = pts[Math.max(0, lo - 1)];
  const p1 = pts[Math.min(n - 1, lo + 2)];
  const ex = p1.x - p0.x;
  const ey = p1.y - p0.y;
  if (Math.hypot(ex, ey) > 1e-6) {
    tx = ex;
    ty = ey;
  }
  const tl = Math.hypot(tx, ty) || 1;
  return { x, y, tx: tx / tl, ty: ty / tl };
}

/** Sub-polilínea entre las fracciones de longitud f0..f1 (0..1). */
function trimGeom(g: PathGeom, f0: number, f1: number): RevealArtPoint[] {
  const a = clamp01(f0);
  const b = clamp01(f1);
  if (g.pts.length < 2 || g.total <= 1e-6 || b <= a + 1e-5) return [];
  const d0 = a * g.total;
  const d1 = b * g.total;
  const out: RevealArtPoint[] = [];
  const p0 = pointAtDist(g, d0);
  out.push({ x: p0.x, y: p0.y });
  for (let i = 1; i < g.pts.length - 1; i++) {
    const d = g.cum[i];
    if (d > d0 + 0.25 && d < d1 - 0.25) out.push(g.pts[i]);
  }
  const p1 = pointAtDist(g, d1);
  out.push({ x: p1.x, y: p1.y });
  return out;
}

function boundsOf(pts: readonly RevealArtPoint[]): Bounds {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1 };
}

function addPolyPath(path: Path2D, pts: readonly RevealArtPoint[], close: boolean): void {
  if (pts.length < 2) return;
  /* Polígonos cerrados con la MISMA orientación: varios agujeros van a un
   * mismo Path2D que se rellena con regla nonzero; si dos se solapan con
   * orientaciones opuestas su intersección no se borraría (quedaría papel). */
  let rev = false;
  const n = pts.length;
  if (close) {
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      area += a.x * b.y - b.x * a.y;
    }
    rev = area < 0;
  }
  if (rev) {
    path.moveTo(pts[n - 1].x, pts[n - 1].y);
    for (let i = n - 2; i >= 0; i--) path.lineTo(pts[i].x, pts[i].y);
  } else {
    path.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) path.lineTo(pts[i].x, pts[i].y);
  }
  if (close) path.closePath();
}
function makePolyPath(pts: readonly RevealArtPoint[], close: boolean): Path2D {
  const p = new Path2D();
  addPolyPath(p, pts, close);
  return p;
}

/** Polígono cerrado con orientación NEGATIVA (al revés que `addPolyPath`). */
function addPolyPathNegative(path: Path2D, pts: readonly RevealArtPoint[]): void {
  const n = pts.length;
  if (n < 3) return;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    area += a.x * b.y - b.x * a.y;
  }
  if (area < 0) {
    path.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) path.lineTo(pts[i].x, pts[i].y);
  } else {
    path.moveTo(pts[n - 1].x, pts[n - 1].y);
    for (let i = n - 2; i >= 0; i--) path.lineTo(pts[i].x, pts[i].y);
  }
  path.closePath();
}

interface RimHole {
  poly: RevealArtPoint[];
  b: Bounds;
  alpha: number;
}

/**
 * Recorta el contexto a «todo menos los otros agujeros que se solapan»: un
 * `clip()` nonzero por agujero solapado con un rectángulo grande (+) y el
 * polígono del otro agujero en orientación negativa (−). Dentro de ese agujero
 * el winding queda en 0 y el clip lo excluye; la intersección sucesiva deja
 * fuera la unión de todos. Así el filo de brasa de cada agujero es el contorno
 * de la UNIÓN: el nexo nunca pinta su contorno dentro del nodo (ni al revés).
 * Debe llamarse con la transformación de mundo ya activa (el rect va en mundo).
 */
function clipOutsideOverlaps(
  ctx: CanvasRenderingContext2D,
  hole: RimHole,
  holes: readonly RimHole[],
  wx: number,
  wy: number,
  ww: number,
  wh: number,
): void {
  const b = hole.b;
  const pad = 8;
  for (let j = 0; j < holes.length; j++) {
    const o = holes[j];
    if (o === hole || o.alpha < 0.02) continue;
    const ob = o.b;
    if (ob.x1 < b.x0 - pad || ob.x0 > b.x1 + pad || ob.y1 < b.y0 - pad || ob.y0 > b.y1 + pad) continue;
    const cp = new Path2D();
    cp.rect(wx, wy, ww, wh);
    addPolyPathNegative(cp, o.poly);
    ctx.clip(cp, "nonzero");
  }
}

/** Caja del nodo → centro (mundo). */
function boxCenter(n: RevealArtNode): RevealArtPoint {
  return { x: n.boxX + n.boxW * 0.5, y: n.boxY + n.boxH * 0.5 };
}

function chainToRoot(id: string, byId: Map<string, RevealArtNode>): string[] {
  const chain: string[] = [];
  const seen = new Set<string>();
  let cur: string | null = id;
  while (cur && !seen.has(cur) && chain.length < 512) {
    const n = byId.get(cur);
    if (!n) break;
    seen.add(cur);
    chain.push(cur);
    cur = n.parentId && byId.has(n.parentId) ? n.parentId : null;
  }
  return chain;
}

function edgePts(child: RevealArtNode, parent: RevealArtNode): RevealArtPoint[] {
  if (child.path && child.path.length >= 2) return child.path;
  return [{ x: parent.x, y: parent.y }, { x: child.x, y: child.y }];
}

/** Polilínea por el árbol (LCA) entre dos nodos usando los `path` reales. */
function treePathBetween(fromId: string, toId: string, byId: Map<string, RevealArtNode>): RevealArtPoint[] | null {
  if (!fromId || !toId || fromId === toId) return null;
  const from = byId.get(fromId);
  const to = byId.get(toId);
  if (!from || !to) return null;
  const cF = chainToRoot(fromId, byId);
  const cT = chainToRoot(toId, byId);
  const indexInF = new Map<string, number>();
  for (let i = 0; i < cF.length; i++) indexInF.set(cF[i], i);
  let jLca = -1;
  for (let j = 0; j < cT.length; j++) {
    if (indexInF.has(cT[j])) {
      jLca = j;
      break;
    }
  }
  const out: RevealArtPoint[] = [];
  const pushPt = (p: RevealArtPoint): void => {
    const last = out.length ? out[out.length - 1] : null;
    if (last && Math.hypot(last.x - p.x, last.y - p.y) < 0.75) return;
    out.push({ x: p.x, y: p.y });
  };
  if (jLca >= 0) {
    const iLca = indexInF.get(cT[jLca]) ?? 0;
    /* from → LCA (subiendo): aristas del hijo invertidas. */
    for (let k = 0; k < iLca; k++) {
      const child = byId.get(cF[k]);
      const parent = byId.get(cF[k + 1]);
      if (!child || !parent) continue;
      const seg = edgePts(child, parent);
      for (let i = seg.length - 1; i >= 0; i--) pushPt(seg[i]);
    }
    /* LCA → to (bajando): aristas directas padre→hijo. */
    for (let k = jLca - 1; k >= 0; k--) {
      const child = byId.get(cT[k]);
      const parent = byId.get(cT[k + 1]);
      if (!child || !parent) continue;
      const seg = edgePts(child, parent);
      for (let i = 0; i < seg.length; i++) pushPt(seg[i]);
    }
  } else {
    pushPt({ x: from.x, y: from.y });
    pushPt({ x: to.x, y: to.y });
  }
  return out.length >= 2 ? out : null;
}

/** Polilínea origen→activo (mundo) para el frente; null en la raíz. */
function resolveActivePath(active: RevealArtNode, originId: string | null, byId: Map<string, RevealArtNode>): PathGeom | null {
  if (active.root === true) return null;
  let pts: RevealArtPoint[] | null = null;
  const hasOrigin = !!originId && byId.has(originId) && originId !== active.id;
  if (hasOrigin && originId !== active.parentId) pts = treePathBetween(originId as string, active.id, byId);
  if (!pts && active.path && active.path.length >= 2) pts = active.path;
  if (!pts && active.parentId) {
    const parent = byId.get(active.parentId);
    if (parent) pts = [{ x: parent.x, y: parent.y }, { x: active.x, y: active.y }];
  }
  if (!pts || pts.length < 2) return null;
  const g = geomOf(pts);
  return g.total > 0.5 ? g : null;
}

/* ------------------------------------------------------------------ */
/* Cachés de canvas offscreen y sprites                                */
/* ------------------------------------------------------------------ */
const SPRITE_SIZE = 128;
/** Fracción del radio del sprite de agujero que queda totalmente limpia. */
const HOLE_FULL = 0.62;

const glowCache = new Map<string, HTMLCanvasElement>();
let holeSpriteCache: HTMLCanvasElement | null = null;
interface MaskSurface {
  key: string;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}
let maskCache: MaskSurface | null = null;
let veilCache: { key: string; canvas: HTMLCanvasElement } | null = null;
let paperCache: { key: string; canvas: HTMLCanvasElement } | null = null;

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  try {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  } catch {
    return null;
  }
}

function ctx2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    return canvas.getContext("2d");
  } catch {
    return null;
  }
}

function ensureMask(w: number, h: number, dpr: number): MaskSurface | null {
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  const key = `${pw}x${ph}`;
  if (maskCache && maskCache.key === key) return maskCache;
  let canvas: HTMLCanvasElement | null;
  if (maskCache) {
    canvas = maskCache.canvas;
    canvas.width = pw;
    canvas.height = ph;
  } else {
    canvas = makeCanvas(pw, ph);
  }
  if (!canvas) return null;
  const ctx = ctx2d(canvas);
  if (!ctx) return null;
  maskCache = { key, canvas, ctx };
  return maskCache;
}

function getGlowSprite(color: Rgb): HTMLCanvasElement | null {
  const key = `${color[0] >> 3},${color[1] >> 3},${color[2] >> 3}`;
  const hit = glowCache.get(key);
  if (hit) return hit;
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  if (!c) return null;
  const g = ctx2d(c);
  if (!g) return null;
  const r = SPRITE_SIZE / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, rgba(color, 1));
  grad.addColorStop(0.22, rgba(color, 0.66));
  grad.addColorStop(0.48, rgba(color, 0.26));
  grad.addColorStop(0.75, rgba(color, 0.07));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  if (glowCache.size > 40) glowCache.clear();
  glowCache.set(key, c);
  return c;
}

function getHoleSprite(): HTMLCanvasElement | null {
  if (holeSpriteCache) return holeSpriteCache;
  const c = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  if (!c) return null;
  const g = ctx2d(c);
  if (!g) return null;
  const r = SPRITE_SIZE / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, "rgba(0,0,0,1)");
  grad.addColorStop(HOLE_FULL, "rgba(0,0,0,1)");
  grad.addColorStop(0.72, "rgba(0,0,0,0.84)");
  grad.addColorStop(0.82, "rgba(0,0,0,0.56)");
  grad.addColorStop(0.91, "rgba(0,0,0,0.26)");
  grad.addColorStop(0.97, "rgba(0,0,0,0.07)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  holeSpriteCache = c;
  return c;
}

/** Blit aditivo de un sprite de glow (asume composición ya configurada). */
function drawGlow(ctx: CanvasRenderingContext2D, color: Rgb, x: number, y: number, r: number, alpha: number): void {
  if (alpha <= 0.004 || r <= 0.4) return;
  const sp = getGlowSprite(color);
  if (!sp) return;
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
}

/** Semiejes de borrado (mundo) para que el agujero cubra la caja con margen y penumbra ancha. */
function holeRadii(halfW: number, halfH: number, pad: number): [number, number] {
  const hw = Math.max(10, halfW);
  const hh = Math.max(10, halfH);
  const cn = Math.hypot(hw / (hw + pad), hh / (hh + pad));
  const m = Math.max(1.06, cn / 0.9165);
  return [((hw + pad) * m) / HOLE_FULL, ((hh + pad) * m) / HOLE_FULL];
}

function screenOf(cam: { x: number; y: number; zoom: number }, w: number, h: number, p: RevealArtPoint): { x: number; y: number } {
  return { x: (p.x - cam.x) * cam.zoom + w * 0.5, y: (p.y - cam.y) * cam.zoom + h * 0.5 };
}

function grainPattern(vctx: CanvasRenderingContext2D, seed: number): CanvasPattern | null {
  const size = 128;
  const c = makeCanvas(size, size);
  if (!c) return null;
  const g = ctx2d(c);
  if (!g) return null;
  const base = hashStr(`grain:${seed | 0}`);
  for (let i = 0; i < 2400; i++) {
    const x = h3(base, i, 1) * size;
    const y = h3(base, i, 2) * size;
    const a = 0.02 + h3(base, i, 3) * 0.055;
    const light = h3(base, i, 4) > 0.45;
    const sz = h3(base, i, 5) > 0.85 ? 1.6 : 1;
    g.fillStyle = light ? `rgba(198,196,214,${a.toFixed(3)})` : `rgba(0,0,0,${(a * 1.5).toFixed(3)})`;
    g.fillRect(x, y, sz, sz);
  }
  try {
    return vctx.createPattern(c, "repeat");
  } catch {
    return null;
  }
}

/** Velo oscuro de «Linterna»: noche azulada/cálida + bruma + viñeta + grano. */
function ensureVeil(w: number, h: number, dpr: number, seed: number, theme: RevealArtTheme): HTMLCanvasElement | null {
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  const bgTop = parseColor(theme.bgTop, [18, 16, 24]);
  const bgMid = parseColor(theme.bgMid, [12, 12, 20]);
  const bgBot = parseColor(theme.bgBottom, [6, 7, 12]);
  const acc = parseColor(theme.accent, [255, 210, 122]);
  const key = `${pw}x${ph}:${seed | 0}:${bgTop.join(",")}|${bgMid.join(",")}|${bgBot.join(",")}|${acc.join(",")}`;
  if (veilCache && veilCache.key === key) return veilCache.canvas;
  let canvas: HTMLCanvasElement | null = veilCache ? veilCache.canvas : null;
  if (!canvas) canvas = makeCanvas(pw, ph);
  if (!canvas) return null;
  canvas.width = pw;
  canvas.height = ph;
  const g = ctx2d(canvas);
  if (!g) return null;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const top = mixRgb([15, 16, 28], bgTop, 0.1);
  const mid = mixRgb([8, 9, 18], bgMid, 0.08);
  const bot = mixRgb([4, 4, 9], bgBot, 0.06);
  const lg = g.createLinearGradient(0, 0, w * 0.18, h);
  lg.addColorStop(0, rgba(mixRgb(top, [22, 17, 13], 0.24), 1));
  lg.addColorStop(0.5, rgba(mid, 1));
  lg.addColorStop(1, rgba(bot, 1));
  g.fillStyle = lg;
  g.fillRect(0, 0, w, h);
  /* Bruma cálida muy tenue en el centro (anticipa la luz). */
  const br = g.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.48, Math.max(w, h) * 0.56);
  br.addColorStop(0, rgba(mixRgb(acc, [46, 38, 30], 0.74), 0.17));
  br.addColorStop(0.55, rgba(mixRgb(acc, [32, 28, 30], 0.84), 0.06));
  br.addColorStop(1, rgba([8, 9, 16], 0));
  g.fillStyle = br;
  g.fillRect(0, 0, w, h);
  /* Viñeta: bordes casi negros. */
  const vg = g.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.26, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.56);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(0.62, "rgba(1,2,5,0.32)");
  vg.addColorStop(1, "rgba(1,2,4,0.84)");
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);
  /* Grano sutil determinista (1px físico). */
  g.setTransform(1, 0, 0, 1, 0, 0);
  const pat = grainPattern(g, seed);
  if (pat) {
    g.globalAlpha = 0.55;
    g.fillStyle = pat;
    g.fillRect(0, 0, pw, ph);
    g.globalAlpha = 1;
  }
  veilCache = { key, canvas };
  return canvas;
}

/** Papel oscuro/carbonizado procedural de «Hormiguero» (cacheado por tamaño+seed). */
function ensurePaper(w: number, h: number, dpr: number, seed: number): HTMLCanvasElement | null {
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  const key = `${pw}x${ph}:${dpr.toFixed(2)}:${seed | 0}`;
  if (paperCache && paperCache.key === key) return paperCache.canvas;
  let canvas: HTMLCanvasElement | null = paperCache ? paperCache.canvas : null;
  if (!canvas) canvas = makeCanvas(pw, ph);
  if (!canvas) return null;
  canvas.width = pw;
  canvas.height = ph;
  const g = ctx2d(canvas);
  if (!g) return null;
  const s = hashStr(`paper:${seed | 0}`);
  /* 1) Base cálida muy oscura (marrón-negro). */
  const lg = g.createLinearGradient(0, 0, pw * 0.3, ph);
  lg.addColorStop(0, "rgb(27,20,14)");
  lg.addColorStop(0.42, "rgb(18,13,10)");
  lg.addColorStop(1, "rgb(9,7,5)");
  g.fillStyle = lg;
  g.fillRect(0, 0, pw, ph);
  /* 2) Moteado fbm de baja frecuencia (1/4 de resolución, escalado suave). */
  const lw = Math.max(2, Math.ceil(pw / 4));
  const lh = Math.max(2, Math.ceil(ph / 4));
  const low = makeCanvas(lw, lh);
  if (low) {
    const lg2 = ctx2d(low);
    if (lg2) {
      const img = lg2.createImageData(lw, lh);
      const d = img.data;
      const ox = h2(s, 1) * 97;
      const oy = h2(s, 2) * 89;
      let p = 0;
      for (let yy = 0; yy < lh; yy++) {
        for (let xx = 0; xx < lw; xx++) {
          const f1 = vn2(xx * 0.028 + ox, yy * 0.028 + oy);
          const f2 = vn2(xx * 0.07 + ox * 2.3, yy * 0.07 + oy * 1.9);
          const f3 = vn2(xx * 0.17 + ox * 0.7, yy * 0.17 + oy * 3.1);
          const v = f1 * 0.52 + f2 * 0.3 + f3 * 0.18;
          const warm = clamp01(0.5 + (v - 0.5) * 1.9);
          d[p++] = Math.round(10 + warm * 38);
          d[p++] = Math.round(7 + warm * 25);
          d[p++] = Math.round(5 + warm * 14);
          d[p++] = 255;
        }
      }
      lg2.putImageData(img, 0, 0);
      g.globalAlpha = 0.86;
      g.drawImage(low, 0, 0, pw, ph);
      g.globalAlpha = 1;
    }
  }
  /* 3) Grano fino por píxel (overlay gris neutro a media resolución). */
  const gw = Math.max(2, Math.ceil(pw / 2));
  const gh = Math.max(2, Math.ceil(ph / 2));
  const grain = makeCanvas(gw, gh);
  if (grain) {
    const gg = ctx2d(grain);
    if (gg) {
      const gimg = gg.createImageData(gw, gh);
      const gd = gimg.data;
      const gs = (s ^ 0x5bf03635) >>> 0;
      let q = 0;
      for (let yy = 0; yy < gh; yy++) {
        for (let xx = 0; xx < gw; xx++) {
          const n = h2(xx + gs, yy + 17) - 0.5;
          const n2 = h2((xx >> 1) + gs, (yy >> 1) + 5) - 0.5;
          const v = Math.round(clampN(128 + n * 74 + n2 * 46, 24, 232));
          gd[q++] = v;
          gd[q++] = v;
          gd[q++] = v;
          gd[q++] = 56;
        }
      }
      gg.putImageData(gimg, 0, 0);
      g.globalCompositeOperation = "overlay";
      g.globalAlpha = 0.6;
      g.imageSmoothingEnabled = true;
      g.drawImage(grain, 0, 0, pw, ph);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    }
  }
  /* 4) Fibras cortas curvas (claras y oscuras). */
  g.lineCap = "round";
  for (let i = 0; i < 280; i++) {
    const fx = h3(s, i, 31) * pw;
    const fy = h3(s, i, 47) * ph;
    const fl = (10 + 34 * h3(s, i, 59)) * dpr;
    const ang = h3(s, i, 67) * TAU;
    const bend = (h3(s, i, 79) - 0.5) * fl * 0.9;
    const light = h3(s, i, 83) > 0.42;
    const fa = light ? 0.05 + 0.085 * h3(s, i, 89) : 0.07 + 0.1 * h3(s, i, 97);
    g.strokeStyle = light ? `rgba(128,100,68,${fa.toFixed(3)})` : `rgba(6,4,3,${fa.toFixed(3)})`;
    g.lineWidth = (0.55 + 0.9 * h3(s, i, 101)) * dpr;
    const ex = fx + Math.cos(ang) * fl;
    const ey = fy + Math.sin(ang) * fl;
    const mx = (fx + ex) * 0.5 + Math.cos(ang + Math.PI * 0.5) * bend;
    const my = (fy + ey) * 0.5 + Math.sin(ang + Math.PI * 0.5) * bend;
    g.beginPath();
    g.moveTo(fx, fy);
    g.quadraticCurveTo(mx, my, ex, ey);
    g.stroke();
  }
  /* 5) Motas / asperezas (claras cálidas y negras). */
  for (let i = 0; i < 640; i++) {
    const sx = h3(s, i, 131) * pw;
    const sy = h3(s, i, 137) * ph;
    const light = h3(s, i, 149) > 0.55;
    const rr = (0.45 + 1.5 * Math.pow(h3(s, i, 151), 2)) * dpr;
    const sa = light ? 0.05 + 0.13 * h3(s, i, 157) : 0.1 + 0.2 * h3(s, i, 163);
    g.fillStyle = light ? `rgba(160,126,86,${sa.toFixed(3)})` : `rgba(4,3,2,${sa.toFixed(3)})`;
    g.beginPath();
    g.arc(sx, sy, rr, 0, TAU);
    g.fill();
  }
  /* 6) Manchas carbonizadas grandes (profundidad). */
  for (let i = 0; i < 14; i++) {
    const bx = h3(s, i, 173) * pw;
    const by = h3(s, i, 179) * ph;
    const br = (90 + 230 * h3(s, i, 181)) * dpr;
    const bg = g.createRadialGradient(bx, by, 0, bx, by, br);
    const dark = h3(s, i, 191) > 0.35;
    bg.addColorStop(0, dark ? "rgba(3,2,1,0.36)" : "rgba(74,52,32,0.17)");
    bg.addColorStop(0.6, dark ? "rgba(4,3,2,0.17)" : "rgba(60,42,25,0.07)");
    bg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = bg;
    g.beginPath();
    g.arc(bx, by, br, 0, TAU);
    g.fill();
  }
  /* 7) Viñeta de papel (esquinas más negras). */
  const vg = g.createRadialGradient(pw * 0.5, ph * 0.48, Math.min(pw, ph) * 0.3, pw * 0.5, ph * 0.5, Math.hypot(pw, ph) * 0.55);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(0.7, "rgba(2,1,1,0.22)");
  vg.addColorStop(1, "rgba(1,1,1,0.6)");
  g.fillStyle = vg;
  g.fillRect(0, 0, pw, ph);
  paperCache = { key, canvas };
  return canvas;
}

/* ------------------------------------------------------------------ */
/* «Linterna»                                                          */
/* ------------------------------------------------------------------ */
interface BeamState {
  x: number;
  y: number;
  tx: number;
  ty: number;
  power: number;
  traveling: boolean;
  trail: RevealArtPoint[] | null;
  radiusPx: number;
}
interface Mote {
  x: number;
  y: number;
  r: number;
  a: number;
}

function paintLinterna(ctx: CanvasRenderingContext2D, input: RevealArtInput): void {
  const w = finOr(input.width, 0);
  const h = finOr(input.height, 0);
  if (w <= 0 || h <= 0) return;
  const dpr = clampN(finOr(input.dpr, 1), 0.5, 4);
  const camIn = input.camera;
  const cam = { x: finOr(camIn?.x, 0), y: finOr(camIn?.y, 0), zoom: clampN(finOr(camIn?.zoom, 1), 0.02, 16) };
  const zoom = cam.zoom;
  const front = clamp01(finOr(input.front, 1));
  const settle = clamp01(finOr(input.settle, 1));
  const returnFrac = clamp01(finOr(input.returnFrac, 1));
  const tMs = finOr(input.timeMs, 0);
  const seed = Math.floor(finOr(input.seed, 1));
  const theme = input.theme ?? { accent: "#ffd27a" };

  /* Paleta del haz: acento del tema mezclado con ámbar/blanco cálido (moderado). */
  const accA = parseColor(theme.accent, [255, 210, 122]);
  const accB = parseColor(theme.accent2, mixRgb(accA, [255, 168, 84], 0.55));
  const haloCol = mixRgb(accA, [255, 190, 112], 0.32);
  const halo2Col = mixRgb(accB, [255, 152, 70], 0.3);
  const coreCol = mixRgb(accB, [255, 250, 236], 0.74);
  const moteHalo = mixRgb(accA, [255, 196, 120], 0.4);
  const moteCore = mixRgb(accB, [255, 250, 232], 0.8);

  const nodes = input.nodes;
  const byId = new Map<string, RevealArtNode>();
  for (let i = 0; i < nodes.length; i++) byId.set(nodes[i].id, nodes[i]);
  const hasNode = (id: string | null | undefined): id is string => !!id && byId.has(id);
  const active = input.activeId ? byId.get(input.activeId) ?? null : null;
  const originId: string | null = active
    ? hasNode(input.originId)
      ? input.originId
      : hasNode(active.parentId)
        ? active.parentId
        : null
    : hasNode(input.originId)
      ? input.originId
      : null;
  const isRootActive = !!active && (active.root === true || !active.parentId);
  const activeGeom = active && !isRootActive ? resolveActivePath(active, originId, byId) : null;
  let returnGeom: PathGeom | null = null;
  if (active && hasNode(input.prevFocusId) && originId && input.prevFocusId !== originId) {
    const tp = treePathBetween(input.prevFocusId, originId, byId);
    if (tp) {
      const tg = geomOf(tp);
      if (tg.total > 0.5) returnGeom = tg;
    }
  }
  /* La vuelta solo está «en vivo» antes de que arranque el frente. */
  const returnLive = !!returnGeom && returnFrac < 0.998 && front <= 0.002;
  const returnTrim = returnLive && returnGeom && returnFrac > 0.002 ? trimGeom(returnGeom, 0, returnFrac) : null;

  /* --- Estado del haz (cabeza, estela, potencia) --- */
  const headR = clampN(44 * zoom, 28, 76);
  const trailWorld = 200;
  let beam: BeamState | null = null;
  if (active) {
    if (returnLive && returnGeom) {
      const p = pointAtDist(returnGeom, returnFrac * returnGeom.total);
      const sp = screenOf(cam, w, h, p);
      const span = Math.min(returnFrac, trailWorld / Math.max(returnGeom.total, 1));
      const trail = returnFrac > 0.002 ? trimGeom(returnGeom, returnFrac - span, returnFrac) : [];
      beam = {
        x: sp.x,
        y: sp.y,
        tx: p.tx,
        ty: p.ty,
        power: 0.95,
        traveling: returnFrac > 0.002,
        trail: trail.length >= 2 ? trail : null,
        radiusPx: headR,
      };
    } else if (isRootActive) {
      if (settle > 0.002) {
        const sp = screenOf(cam, w, h, active);
        beam = {
          x: sp.x,
          y: sp.y,
          tx: 0,
          ty: -1,
          power: lerpN(0.9, 0.46, smoothstep(0.35, 0.95, settle)),
          traveling: false,
          trail: null,
          radiusPx: clampN(Math.hypot(active.boxW, active.boxH) * 0.5 * zoom + 30, 48, 200),
        };
      }
    } else if (activeGeom && front > 0.002) {
      const p = pointAtDist(activeGeom, front * activeGeom.total);
      if (front < 0.998) {
        const sp = screenOf(cam, w, h, p);
        const span = Math.min(front, trailWorld / Math.max(activeGeom.total, 1));
        const trail = trimGeom(activeGeom, front - span, front);
        beam = {
          x: sp.x,
          y: sp.y,
          tx: p.tx,
          ty: p.ty,
          power: 1,
          traveling: true,
          trail: trail.length >= 2 ? trail : null,
          radiusPx: headR,
        };
      } else {
        const sp = screenOf(cam, w, h, active);
        beam = {
          x: sp.x,
          y: sp.y,
          tx: p.tx,
          ty: p.ty,
          power: lerpN(0.62, 0.44, smoothstep(0.3, 0.95, settle)),
          traveling: false,
          trail: null,
          radiusPx: clampN(Math.hypot(active.boxW, active.boxH) * 0.5 * zoom + 28, 46, 200),
        };
      }
    } else if (activeGeom) {
      /* Esperando en el origen (frente aún sin salir): descanso suave. */
      const p = pointAtDist(activeGeom, 0);
      const sp = screenOf(cam, w, h, p);
      beam = { x: sp.x, y: sp.y, tx: p.tx, ty: p.ty, power: 0.42, traveling: false, trail: null, radiusPx: headR * 0.8 };
    } else if (!isRootActive) {
      const sp = screenOf(cam, w, h, active);
      beam = { x: sp.x, y: sp.y, tx: 0, ty: -1, power: 0.44, traveling: false, trail: null, radiusPx: headR };
    }
  } else {
    /* Sin frente: la luz descansa sobre el foco (o el paso anterior / origen). */
    const restId = hasNode(input.focusId) ? input.focusId : hasNode(input.prevFocusId) ? input.prevFocusId : originId;
    const rest = restId ? byId.get(restId) ?? null : null;
    if (rest) {
      const sp = screenOf(cam, w, h, rest);
      beam = {
        x: sp.x,
        y: sp.y,
        tx: 0,
        ty: -1,
        power: 0.42,
        traveling: false,
        trail: null,
        radiusPx: clampN(Math.hypot(rest.boxW, rest.boxH) * 0.5 * zoom + 26, 46, 200),
      };
    }
  }

  /* --- Motas de polvo iluminadas (deterministas, 8–14, sin parpadeo feo) --- */
  const motes: Mote[] = [];
  if (beam) {
    const base = hashStr(`motes:${seed}`);
    const count = 8 + Math.floor(h3(base, 0, 7) * 7);
    const scale = clampN(zoom, 0.62, 1.35);
    const trailG = beam.trail && beam.trail.length >= 2 ? geomOf(beam.trail) : null;
    for (let i = 0; i < count; i++) {
      const a1 = h3(base, i, 1);
      const a2 = h3(base, i, 2);
      const a3 = h3(base, i, 3);
      const a4 = h3(base, i, 4);
      let mx: number;
      let my: number;
      let prox: number;
      if (trailG && a4 < 0.36) {
        const f = 0.12 + a1 * 0.84;
        const p = pointAtDist(trailG, f * trailG.total);
        const sp = screenOf(cam, w, h, p);
        const side = (a2 - 0.5) * 58 * scale;
        mx = sp.x - p.ty * side + Math.cos(tMs * 0.0003 + i) * 4;
        my = sp.y + p.tx * side - 6 * scale + Math.sin(tMs * 0.0007 * (0.6 + a3) + i * 2.1) * 5;
        prox = 0.72 + 0.28 * Math.sin(Math.PI * f);
      } else {
        const ang = a1 * TAU + tMs * 0.00026 * (0.55 + a2);
        const dist = (26 + 96 * a2) * scale * (0.9 + 0.1 * Math.sin(tMs * 0.0006 + i * 1.7));
        mx = beam.x + Math.cos(ang) * dist * 1.22 - beam.tx * 20 * scale * a2;
        my = beam.y + Math.sin(ang) * dist * 0.86 - beam.ty * 20 * scale * a2 + Math.sin(tMs * 0.0009 * (0.6 + a3) + i * 2.1) * 5;
        prox = 1 - smoothstep(74, 152, dist) * 0.82;
      }
      const tw = 0.64 + 0.36 * Math.sin(tMs * 0.0015 * (0.5 + 0.5 * a3) + i * 1.9);
      const al = beam.power * tw * (0.5 + 0.5 * a4) * prox * 0.92;
      if (al < 0.035) continue;
      motes.push({ x: mx, y: my, r: (1.5 + 2.3 * a4) * scale, a: clamp01(al) });
    }
  }

  /* --- Máscara: velo oscuro + agujeros suaves (destination-out) --- */
  const veil = ensureVeil(w, h, dpr, seed, theme);
  const mask = ensureMask(w, h, dpr);
  const holeSpr = getHoleSprite();
  if (!veil || !mask || !holeSpr) return;
  const m = mask.ctx;
  const pw = mask.canvas.width;
  const ph = mask.canvas.height;
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = "source-over";
  m.globalAlpha = 1;
  m.drawImage(veil, 0, 0, pw, ph);
  m.globalCompositeOperation = "destination-out";
  /* Micro-agujeros de las motas (para que se enciendan también sobre el velo). */
  for (let i = 0; i < motes.length; i++) {
    const mo = motes[i];
    const rr = (mo.r * 2.1 + 1.2) * dpr;
    m.globalAlpha = clamp01(mo.a * 0.62);
    m.drawImage(holeSpr, mo.x * dpr - rr, mo.y * dpr - rr, rr * 2, rr * 2);
  }
  /* Mundo → píxel físico de la máscara. */
  m.setTransform(zoom * dpr, 0, 0, zoom * dpr, (w * 0.5 - cam.x * zoom) * dpr, (h * 0.5 - cam.y * zoom) * dpr);
  const cullW = (b: Bounds, pad: number): boolean => {
    const x0 = (b.x0 - pad - cam.x) * zoom + w * 0.5;
    const x1 = (b.x1 + pad - cam.x) * zoom + w * 0.5;
    const y0 = (b.y0 - pad - cam.y) * zoom + h * 0.5;
    const y1 = (b.y1 + pad - cam.y) * zoom + h * 0.5;
    return x1 >= -60 && x0 <= w + 60 && y1 >= -60 && y0 <= h + 60;
  };
  const punchW = (wx: number, wy: number, rx: number, ry: number, alpha: number): void => {
    if (alpha <= 0.004 || rx <= 0.5 || ry <= 0.5) return;
    m.globalAlpha = clamp01(alpha);
    m.drawImage(holeSpr, wx - rx, wy - ry, rx * 2, ry * 2);
  };
  /* Corredor iluminado de un nexo: 2 pasadas acumuladas = núcleo + penumbra. */
  const corridorStroke = (path: Path2D, k: number): void => {
    m.lineJoin = "round";
    m.lineCap = "round";
    m.strokeStyle = "#000";
    m.globalAlpha = 0.42;
    m.lineWidth = 42 * k;
    m.stroke(path);
    m.globalAlpha = 1;
    m.lineWidth = 17 * k;
    m.stroke(path);
  };

  /* Nodos y nexos ya revelados: agujero completo (penumbra ancha, sin cortes). */
  const edgesPath = new Path2D();
  let edgesAny = false;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.revealed === false) continue;
    const bc = boxCenter(n);
    const [rx, ry] = holeRadii(n.boxW * 0.5, n.boxH * 0.5, n.root === true ? 28 : 22);
    if (cullW({ x0: bc.x - rx, y0: bc.y - ry, x1: bc.x + rx, y1: bc.y + ry }, 0)) punchW(bc.x, bc.y, rx, ry, 1);
    if (n.path && n.path.length >= 2 && cullW(boundsOf(n.path), 44)) {
      addPolyPath(edgesPath, n.path, false);
      edgesAny = true;
    }
  }
  if (edgesAny) corridorStroke(edgesPath, 1);
  /* Nodo activo, su frente y la vuelta. */
  if (active) {
    const isRoot = active.root === true || !active.parentId;
    const bc = boxCenter(active);
    const [rx, ry] = holeRadii(active.boxW * 0.5, active.boxH * 0.5, isRoot ? 28 : 22);
    if (activeGeom && front > 0.002) {
      const partial = trimGeom(activeGeom, 0, front);
      if (partial.length >= 2) corridorStroke(makePolyPath(partial, false), 1.04);
      if (front < 0.998) {
        const p = pointAtDist(activeGeom, front * activeGeom.total);
        punchW(p.x, p.y, 48, 48, 0.72);
      }
    }
    if (returnTrim && returnTrim.length >= 2) corridorStroke(makePolyPath(returnTrim, false), 0.92);
    if (isRoot) {
      const aH = smoothstep(0.015, 0.42, settle);
      const sc = lerpN(0.16, 1, easeOutCubic(settle));
      if (aH > 0.004) punchW(bc.x, bc.y, rx * sc, ry * sc, aH);
    } else {
      const aH = smoothstep(0.02, 0.6, settle);
      const sc = lerpN(0.52, 1, easeOutCubic(settle));
      if (aH > 0.004) punchW(bc.x, bc.y, rx * sc, ry * sc, aH);
    }
  }

  /* Componer la máscara sobre la escena. */
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.drawImage(mask.canvas, 0, 0, w, h);
  ctx.restore();

  /* --- Luces aditivas: pulso del nodo, haz (cono+estela+núcleo) y motas --- */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (active && settle > 0.002) {
    const bc = boxCenter(active);
    const c = screenOf(cam, w, h, bc);
    const isRoot = active.root === true || !active.parentId;
    const R = Math.hypot(active.boxW, active.boxH) * 0.5 * zoom + 16;
    const peakAt = isRoot ? 0.34 : 0.24;
    const bump = settle >= 1 ? 0 : settle <= peakAt ? smoothstep(0, peakAt, settle) : 1 - smoothstep(peakAt, 1, settle);
    if (bump > 0.004) {
      drawGlow(ctx, haloCol, c.x, c.y, R * 2.35, 0.4 * bump);
      drawGlow(ctx, coreCol, c.x, c.y, R * 1.05, 0.42 * bump);
    }
    if (settle < 0.995) {
      const ra = Math.pow(1 - settle, 1.7) * 0.74 * smoothstep(0, 0.07, settle);
      if (ra > 0.004) {
        const rt = easeOutCubic(settle);
        const rs = lerpN(0.94, 1.78, rt);
        ctx.globalAlpha = clamp01(ra);
        ctx.strokeStyle = rgba(mixRgb(haloCol, coreCol, 0.35), 1);
        ctx.lineWidth = 2 + 4.2 * (1 - settle);
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, (active.boxW * 0.5 * zoom + 12) * rs, (active.boxH * 0.5 * zoom + 12) * rs, 0, 0, TAU);
        ctx.stroke();
      }
    }
  }
  if (beam) {
    const sp = beam.radiusPx;
    const breathe = 0.92 + 0.08 * Math.sin(tMs * 0.0021 + seed * 0.7);
    if (beam.traveling && beam.trail && beam.trail.length >= 2) {
      const tg = geomOf(beam.trail);
      const K = 9;
      for (let k = K - 1; k >= 0; k--) {
        const f = 1 - k / (K - 1);
        const p = pointAtDist(tg, f * tg.total);
        const s = screenOf(cam, w, h, p);
        const t = k / (K - 1);
        const jit = 0.9 + 0.2 * h2(seed, k);
        const rr = sp * (0.94 - 0.7 * t) * jit;
        const aa = beam.power * 0.46 * Math.pow(1 - t, 1.45);
        drawGlow(ctx, haloCol, s.x, s.y, rr, aa);
        if (k < 3) drawGlow(ctx, halo2Col, s.x, s.y, rr * 0.6, aa * 0.78);
      }
      /* Cono direccional suave tras la cabeza (sprite estirado opuesto al avance). */
      const coneSpr = getGlowSprite(halo2Col);
      if (coneSpr) {
        const coneL = sp * 3.3;
        const coneW = sp * 0.82;
        ctx.save();
        ctx.translate(beam.x, beam.y);
        ctx.rotate(Math.atan2(beam.ty, beam.tx));
        ctx.globalAlpha = clamp01(beam.power * 0.2);
        ctx.drawImage(coneSpr, -coneL * 1.04, -coneW, coneL, coneW * 2);
        ctx.restore();
      }
    }
    drawGlow(ctx, haloCol, beam.x, beam.y, sp * 1.32, (beam.traveling ? 0.44 : 0.3) * beam.power * breathe);
    drawGlow(ctx, halo2Col, beam.x, beam.y, sp * 0.66, (beam.traveling ? 0.46 : 0.2) * beam.power * breathe);
    drawGlow(ctx, coreCol, beam.x, beam.y, sp * (beam.traveling ? 0.34 : 0.3), (beam.traveling ? 0.84 : 0.32) * beam.power * breathe);
    ctx.globalAlpha = clamp01((beam.traveling ? 0.9 : 0.36) * beam.power);
    ctx.fillStyle = rgba(coreCol, 1);
    ctx.beginPath();
    ctx.arc(beam.x, beam.y, Math.max(1.2, sp * (beam.traveling ? 0.1 : 0.085)), 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < motes.length; i++) {
    const mo = motes[i];
    drawGlow(ctx, moteHalo, mo.x, mo.y, mo.r * 4.2, mo.a * 0.5);
    drawGlow(ctx, moteCore, mo.x, mo.y, mo.r * 1.9, mo.a * 0.95);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* «Hormiguero»                                                       */
/* ------------------------------------------------------------------ */
interface BurnHole {
  poly: RevealArtPoint[];
  b: Bounds;
  seed: number;
  /** 0..1 brasa viva del borde (viejo ~0.2–0.3, frente 1, apertura → 0). */
  fresh: number;
  /** Alfa de borrado (apertura parcial). */
  alpha: number;
  kind: 0 | 1 | 2;
}

const SPARK_HOT: Rgb = [255, 244, 214];
const SPARK_MID: Rgb = [255, 178, 72];
const SPARK_RED: Rgb = [204, 58, 16];

/** Anillo de calor blando (gradiente radial elíptico aditivo; sin trazos duros). */
function drawRingGlow(
  ctx: CanvasRenderingContext2D,
  color: Rgb,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha: number,
  peel: number,
): void {
  if (alpha <= 0.004 || rx <= 0.5 || ry <= 0.5) return;
  const inner = clampN(0.48 + 0.36 * peel, 0, 0.9);
  const p1 = Math.min(0.985, inner + 0.05);
  const p2 = Math.min(0.995, inner + 0.17);
  const p3 = Math.min(1, inner + 0.36);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(inner, rgba(color, 0));
  g.addColorStop(p1, rgba(color, 1));
  g.addColorStop(p2, rgba(color, 0.5));
  g.addColorStop(p3, rgba(color, 0));
  if (p3 < 1) g.addColorStop(1, rgba(color, 0));
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

/** Blob irregular alrededor de la caja del nodo (nunca recorta la caja: el ruido solo abomba hacia fuera). */
function nodeBlob(
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  pad: number,
  seedN: number,
  tMs: number,
  openScale: number,
  amp: number,
  samples: number,
): RevealArtPoint[] {
  const out: RevealArtPoint[] = [];
  const ax = (Math.max(8, halfW) + pad) * 1.08 * openScale;
  const ay = (Math.max(8, halfH) + pad) * 1.08 * openScale;
  const tSlow = tMs * 0.00009;
  for (let k = 0; k < samples; k++) {
    const th = (k / samples) * TAU;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const nA = vn2(c * 1.35 + seedN * 0.37 + tSlow, s * 1.35 + seedN * 0.71 - tSlow * 0.8) - 0.5;
    const nB = vn2(c * 3.05 + seedN * 0.13 - tSlow * 1.4, s * 3.05 + seedN * 0.59 + tSlow) - 0.5;
    const nC = vn2(c * 6.2 + seedN * 0.91 + tSlow * 2.1, s * 6.2 + seedN * 0.23 - tSlow * 1.6) - 0.5;
    const bulge = clamp01(0.5 + nA * 0.95 + nB * 0.6 + nC * 0.32);
    const r = 1 + amp * bulge;
    out.push({ x: cx + c * ax * r, y: cy + s * ay * r });
  }
  return out;
}

/** Cinta irregular a lo largo de una polilínea (margen izquierdo/derecho con ruido 1D + tiempo). */
function ribbonBlob(g: PathGeom, halfW: number, seedN: number, tMs: number, rag: number): RevealArtPoint[] {
  const total = g.total;
  if (g.pts.length < 2 || total < 2) return [];
  const steps = Math.max(2, Math.ceil(total / 11));
  const left: RevealArtPoint[] = [];
  const right: RevealArtPoint[] = [];
  const tSlow = tMs * 0.00011;
  for (let k = 0; k <= steps; k++) {
    const s = (k / steps) * total;
    const p = pointAtDist(g, s);
    const nx = -p.ty;
    const ny = p.tx;
    const wl = clampN(
      1 +
        rag *
          ((vn1(s * 0.052 + seedN * 1.731 + tSlow) - 0.5) * 0.64 +
            (vn1(s * 0.173 + seedN * 0.577 - tSlow * 1.7) - 0.5) * 0.34 +
            (vn1(s * 0.41 + seedN * 0.213 + tSlow * 2.3) - 0.5) * 0.16),
      0.34,
      1.9,
    );
    const wr = clampN(
      1 +
        rag *
          ((vn1(s * 0.049 + seedN * 0.919 - tSlow) - 0.5) * 0.64 +
            (vn1(s * 0.181 + seedN * 1.24 + tSlow * 1.3) - 0.5) * 0.34 +
            (vn1(s * 0.37 + seedN * 0.37 - tSlow * 1.9) - 0.5) * 0.16),
      0.34,
      1.9,
    );
    const cw = (vn1(s * 0.06 + seedN * 0.31 + tSlow * 0.6) - 0.5) * halfW * 0.5;
    left.push({ x: p.x + nx * (halfW * wl + cw), y: p.y + ny * (halfW * wl + cw) });
    right.push({ x: p.x - nx * (halfW * wr - cw), y: p.y - ny * (halfW * wr - cw) });
  }
  for (let i = right.length - 1; i >= 0; i--) left.push(right[i]);
  return left;
}

/** Punta roída del frente: blob irregular alargado hacia el avance. */
function tipBlob(x: number, y: number, r0: number, dirX: number, dirY: number, seedN: number, tMs: number): RevealArtPoint[] {
  const out: RevealArtPoint[] = [];
  const n = 20;
  const tSlow = tMs * 0.00016;
  for (let k = 0; k < n; k++) {
    const th = (k / n) * TAU;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const nz = vn2(c * 1.6 + seedN * 0.41 + tSlow, s * 1.6 + seedN * 0.83 - tSlow) - 0.5;
    const fwd = Math.max(0, c * dirX + s * dirY);
    const rad = r0 * clampN(0.82 + nz * 0.75, 0.45, 1.45) * (1 + 0.62 * fwd * fwd);
    out.push({ x: x + c * rad, y: y + s * rad });
  }
  return out;
}

/** Chispas / ascuas deterministas (seed + tiempo): cada una cicla con periodo y fase propios. */
function paintEmbers(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dirX: number,
  dirY: number,
  count: number,
  seedN: number,
  tMs: number,
  intensity: number,
  zoomS: number,
  kind: "tip" | "burst" | "edge",
): void {
  for (let i = 0; i < count; i++) {
    const r1 = h3(seedN, i, 11);
    const r2 = h3(seedN, i, 23);
    const r3 = h3(seedN, i, 37);
    const r4 = h3(seedN, i, 53);
    const r5 = h3(seedN, i, 71);
    const period = kind === "burst" ? 420 + 520 * r1 : 480 + 640 * r1;
    const tt = tMs + r2 * period;
    const cyc = Math.floor(tt / period);
    const age = tt / period - cyc;
    if (age < 0.02) continue;
    const c1 = h3(seedN ^ ((cyc * 7919 + 13) | 0), i, 3);
    const c2 = h3(seedN ^ ((cyc * 104729 + 7) | 0), i, 5);
    let ang: number;
    let speed: number;
    if (kind === "burst") {
      ang = c1 * TAU;
      speed = 52 + 120 * c2;
    } else if (kind === "tip") {
      ang = -Math.PI * 0.5 + (c1 - 0.5) * 2.4;
      speed = 26 + 78 * c2;
    } else {
      ang = -Math.PI * 0.5 + (c1 - 0.5) * 1.9;
      speed = 18 + 46 * c2;
    }
    const dirK = kind === "burst" ? 0.3 : 1;
    const vx = Math.cos(ang) * speed * zoomS + dirX * 44 * zoomS * dirK;
    const vy = Math.sin(ang) * speed * zoomS * (kind === "burst" ? 0.9 : 0.8) + dirY * 44 * zoomS * dirK;
    const life = period / 1000;
    const aT = age * life;
    const jx = (r3 - 0.5) * (kind === "burst" ? 14 : 9) * zoomS;
    const jy = (r4 - 0.5) * 8 * zoomS;
    const x = cx + jx + vx * aT;
    const y = cy + jy + vy * aT + 30 * zoomS * aT * aT;
    const fade = Math.pow(1 - age, 1.4) * smoothstep(0, 0.07, age);
    const tw = 0.72 + 0.28 * Math.sin(tMs * 0.021 + i * 2.7 + r5 * 6);
    const alpha = clamp01(fade * tw * intensity);
    if (alpha < 0.03) continue;
    const size = (1.2 + 1.95 * r5) * (0.72 + 0.46 * zoomS) * (1 - 0.5 * age);
    const col = age < 0.4 ? mixRgb(SPARK_HOT, SPARK_MID, age / 0.4) : mixRgb(SPARK_MID, SPARK_RED, (age - 0.4) / 0.6);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = rgba(col, 1);
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
    if ((i & 3) === 0) drawGlow(ctx, SPARK_MID, x, y, size * 4.6, alpha * 0.42);
  }
}

/** Llamaradas breves (4 lenguas con parpadeo suave determinista) en la punta del frente. */
function paintFlames(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tx: number,
  ty: number,
  zoomS: number,
  tMs: number,
  seedN: number,
  power: number,
  outer: Rgb,
  inner: Rgb,
  deep: Rgb,
  core: Rgb,
): void {
  for (let k = 0; k < 4; k++) {
    const hA = h3(seedN, k, 5);
    const hB = h3(seedN, k, 9);
    const hC = h3(seedN, k, 17);
    const speed = 0.0058 + 0.0026 * hA;
    const ph = tMs * speed + k * 1.83 + (seedN % 97) * 0.13;
    const flick = 0.74 + 0.26 * Math.sin(ph) + 0.1 * Math.sin(ph * 2.63 + 1.1 + k);
    const isInner = k >= 2;
    const baseH = (isInner ? 24 : 44) + (isInner ? 18 : 32) * hB;
    const H = baseH * zoomS * flick * power;
    const W = ((isInner ? 5.8 : 9.6) + 3.8 * hC) * zoomS * (0.82 + 0.22 * flick);
    const bx = x + (hC - 0.5) * 13 * zoomS + (isInner ? 0 : (hA - 0.5) * 7 * zoomS);
    const by = y + (hA - 0.5) * 4 * zoomS;
    const lean = tx * H * 0.32 + (hB - 0.5) * H * 0.22;
    const tipX = bx + lean;
    const tipY = by - H + ty * H * 0.16;
    const grad = ctx.createLinearGradient(bx, by, tipX, tipY);
    if (isInner) {
      grad.addColorStop(0, rgba(core, 0.84 * power));
      grad.addColorStop(0.45, rgba(inner, 0.56 * power));
      grad.addColorStop(1, rgba(outer, 0));
    } else {
      grad.addColorStop(0, rgba(outer, 0.6 * power));
      grad.addColorStop(0.5, rgba(deep, 0.4 * power));
      grad.addColorStop(1, rgba(deep, 0));
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - W, by);
    ctx.quadraticCurveTo(bx - W * 0.95 + lean * 0.3, by - H * 0.58, tipX, tipY);
    ctx.quadraticCurveTo(bx + W * 0.95 + lean * 0.3, by - H * 0.58, bx + W, by);
    ctx.closePath();
    ctx.fill();
  }
}

function paintHormiguero(ctx: CanvasRenderingContext2D, input: RevealArtInput): void {
  const w = finOr(input.width, 0);
  const h = finOr(input.height, 0);
  if (w <= 0 || h <= 0) return;
  const dpr = clampN(finOr(input.dpr, 1), 0.5, 4);
  const camIn = input.camera;
  const cam = { x: finOr(camIn?.x, 0), y: finOr(camIn?.y, 0), zoom: clampN(finOr(camIn?.zoom, 1), 0.02, 16) };
  const zoom = cam.zoom;
  const zoomS = clampN(zoom, 0.55, 1.5);
  const front = clamp01(finOr(input.front, 1));
  const settle = clamp01(finOr(input.settle, 1));
  const tMs = finOr(input.timeMs, 0);
  const seed = Math.floor(finOr(input.seed, 1));
  const theme = input.theme ?? { accent: "#ffbe64" };

  /* Paleta de brasa teñida por el tema (sin volverse chillón). */
  const accA = parseColor(theme.accent, [255, 190, 100]);
  const accB = parseColor(theme.accent2, mixRgb(accA, [255, 214, 130], 0.5));
  const emberOuter = mixRgb(accA, [255, 112, 24], 0.58);
  const emberMid = mixRgb(accB, [255, 172, 60], 0.45);
  const emberCore = mixRgb(accB, [255, 244, 214], 0.78);
  const flameDeep = mixRgb(emberOuter, [255, 70, 14], 0.5);

  const nodes = input.nodes;
  const byId = new Map<string, RevealArtNode>();
  for (let i = 0; i < nodes.length; i++) byId.set(nodes[i].id, nodes[i]);
  const hasNode = (id: string | null | undefined): id is string => !!id && byId.has(id);
  const active = input.activeId ? byId.get(input.activeId) ?? null : null;
  const originId: string | null = active
    ? hasNode(input.originId)
      ? input.originId
      : hasNode(active.parentId)
        ? active.parentId
        : null
    : hasNode(input.originId)
      ? input.originId
      : null;
  const isRootActive = !!active && (active.root === true || !active.parentId);
  const activeGeom = active && !isRootActive ? resolveActivePath(active, originId, byId) : null;

  const paper = ensurePaper(w, h, dpr, seed);
  const mask = ensureMask(w, h, dpr);
  if (!paper || !mask) return;

  const cullW = (b: Bounds, pad: number): boolean => {
    const x0 = (b.x0 - pad - cam.x) * zoom + w * 0.5;
    const x1 = (b.x1 + pad - cam.x) * zoom + w * 0.5;
    const y0 = (b.y0 - pad - cam.y) * zoom + h * 0.5;
    const y1 = (b.y1 + pad - cam.y) * zoom + h * 0.5;
    return x1 >= -60 && x0 <= w + 60 && y1 >= -60 && y0 <= h + 60;
  };

  /* --- Geometría de los agujeros (mundo) --- */
  const holes: BurnHole[] = [];
  const addHole = (poly: RevealArtPoint[], fresh: number, alpha: number, kind: 0 | 1 | 2, sd: number): void => {
    if (poly.length < 3 || alpha <= 0.004) return;
    const b = boundsOf(poly);
    if (!cullW(b, 44)) return;
    holes.push({ poly, b, seed: sd, fresh, alpha, kind });
  };

  /* Revelados: agujero completo en nodos + cinta irregular en sus nexos. */
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.revealed === false) continue;
    const isRoot = n.root === true;
    const sd = h2((seed ^ 0x2f1b) | 0, hashStr(n.id) % 100003) * 40;
    const bc = boxCenter(n);
    addHole(
      nodeBlob(bc.x, bc.y, n.boxW * 0.5, n.boxH * 0.5, isRoot ? 28 : 22, sd, tMs, 1, isRoot ? 0.3 : 0.34, isRoot ? 42 : 36),
      isRoot ? 0.2 : 0.15,
      1,
      isRoot ? 2 : 0,
      sd,
    );
    if (n.path && n.path.length >= 2) {
      const g = geomOf(n.path);
      if (g.total >= 2) addHole(ribbonBlob(g, 15.5, sd + 0.37, tMs, 0.86), 0.26, 1, 1, sd + 11);
    }
  }

  /* Nodo activo: frente por la arista + punta roída; nodo/raíz se abren con settle. */
  if (active) {
    const sdA = h2((seed ^ 0x71c5) | 0, hashStr(active.id) % 100003) * 40;
    if (isRootActive) {
      if (settle > 0.002) {
        const bc = boxCenter(active);
        const sc = lerpN(0.12, 1, easeOutCubic(settle));
        const aH = smoothstep(0.015, 0.42, settle);
        const openFresh = settle >= 0.999 ? 0 : smoothstep(0, 0.1, settle) * (1 - smoothstep(0.45, 0.95, settle));
        addHole(nodeBlob(bc.x, bc.y, active.boxW * 0.5, active.boxH * 0.5, 28, sdA, tMs, sc, 0.34, 42), openFresh, aH, 2, sdA);
      }
    } else {
      if (activeGeom && front > 0.002) {
        const partial = trimGeom(activeGeom, 0, Math.min(1, front));
        /* La cinta recién quemada va perdiendo brasa al llegar el frente; la punta viva manda. */
        const edgeFresh = front < 0.998 ? 0.62 : lerpN(0.5, 0.2, smoothstep(0.02, 0.85, settle));
        if (partial.length >= 2) {
          const pg = geomOf(partial);
          addHole(ribbonBlob(pg, 18, sdA + 0.61, tMs, 0.94), edgeFresh, 1, 1, sdA + 7);
        }
        if (front < 0.998) {
          const p = pointAtDist(activeGeom, front * activeGeom.total);
          addHole(tipBlob(p.x, p.y, 18 * 1.16, p.tx, p.ty, sdA + 0.9, tMs), 1, 1, 1, sdA + 13);
        }
      }
      if (settle > 0.002) {
        const bc = boxCenter(active);
        const sc = lerpN(0.16, 1, easeOutCubic(settle));
        const aH = smoothstep(0.02, 0.45, settle);
        const openFresh = settle >= 0.999 ? 0 : smoothstep(0, 0.12, settle) * (1 - smoothstep(0.4, 0.95, settle));
        addHole(nodeBlob(bc.x, bc.y, active.boxW * 0.5, active.boxH * 0.5, 22, sdA + 0.2, tMs, sc, 0.34, 34), openFresh, aH, 0, sdA + 3);
      }
    }
  }

  /* --- Buckets de estilo: un Path2D por clase (viejo / tibio / caliente) --- */
  const solidFill = new Path2D();
  const clsPaths: [Path2D, Path2D, Path2D] = [new Path2D(), new Path2D(), new Path2D()];
  const clsHas: [boolean, boolean, boolean] = [false, false, false];
  const partials: BurnHole[] = [];
  for (let i = 0; i < holes.length; i++) {
    const hole = holes[i];
    if (hole.alpha < 0.995) {
      partials.push(hole);
      continue;
    }
    const cls = hole.fresh <= 0.3 ? 0 : hole.fresh <= 0.7 ? 1 : 2;
    addPolyPath(clsPaths[cls], hole.poly, true);
    clsHas[cls] = true;
  }
  for (let c = 0; c < 3; c++) if (clsHas[c]) solidFill.addPath(clsPaths[c]);

  /* --- Máscara: papel + agujeros + chamuscado --- */
  const m = mask.ctx;
  const pw = mask.canvas.width;
  const ph = mask.canvas.height;
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = "source-over";
  m.globalAlpha = 1;
  m.drawImage(paper, 0, 0, pw, ph);
  m.setTransform(zoom * dpr, 0, 0, zoom * dpr, (w * 0.5 - cam.x * zoom) * dpr, (h * 0.5 - cam.y * zoom) * dpr);
  m.lineJoin = "round";
  m.lineCap = "round";
  /* 1) Borrado de los agujeros (un fill por clase) + fleco suave alrededor del borde. */
  m.globalCompositeOperation = "destination-out";
  m.fillStyle = "#000";
  m.globalAlpha = 1;
  m.fill(solidFill);
  const FEATHER: ReadonlyArray<readonly [number, number]> = [[6, 0.44], [7, 0.46], [8.5, 0.5]];
  for (let c = 0; c < 3; c++) {
    if (!clsHas[c]) continue;
    m.globalAlpha = FEATHER[c][1];
    m.lineWidth = FEATHER[c][0];
    m.stroke(clsPaths[c]);
  }
  for (let i = 0; i < partials.length; i++) {
    const hole = partials[i];
    const pp = makePolyPath(hole.poly, true);
    m.globalAlpha = clamp01(hole.alpha);
    m.fill(pp);
    m.globalAlpha = clamp01(hole.alpha * 0.42);
    m.lineWidth = 5.2;
    m.stroke(pp);
  }
  /* 2) Chamuscado (solo frente vivo) + banda carbonizada + filo negro sobre
   *    el PAPEL restante (source-atop): nunca pinta dentro de los agujeros ya
   *    borrados, así los solapes nodo↔nexo no dejan costuras sobre el mapa. */
  m.globalCompositeOperation = "source-atop";
  const SCORCH: ReadonlyArray<readonly [number, number]> = [[26, 0.46], [32, 0.52], [38, 0.58]];
  const CHAR: ReadonlyArray<readonly [number, number]> = [[12, 0.85], [16, 0.92], [22, 0.96]];
  m.strokeStyle = "rgb(154,88,38)";
  for (let c = 0; c < 3; c++) {
    if (!clsHas[c]) continue;
    m.globalAlpha = SCORCH[c][1];
    m.lineWidth = SCORCH[c][0];
    m.stroke(clsPaths[c]);
  }
  m.strokeStyle = "rgb(8,4,2)";
  for (let c = 0; c < 3; c++) {
    if (!clsHas[c]) continue;
    m.globalAlpha = CHAR[c][1];
    m.lineWidth = CHAR[c][0];
    m.stroke(clsPaths[c]);
  }
  if (clsHas[2]) {
    m.strokeStyle = "rgb(4,2,1)";
    m.globalAlpha = 0.6;
    m.lineWidth = 5.5;
    m.stroke(clsPaths[2]);
  }
  for (let i = 0; i < partials.length; i++) {
    const hole = partials[i];
    const fr = clamp01(hole.fresh);
    const pp = makePolyPath(hole.poly, true);
    m.strokeStyle = "rgb(30,14,6)";
    m.globalAlpha = clamp01(0.2 + 0.08 * fr);
    m.lineWidth = 20 + 11 * fr;
    m.stroke(pp);
    m.strokeStyle = "rgb(8,4,2)";
    m.globalAlpha = clamp01(0.36 + 0.2 * fr);
    m.lineWidth = 6 + 5.5 * fr;
    m.stroke(pp);
    if (fr > 0.6) {
      m.strokeStyle = "rgb(4,2,1)";
      m.globalAlpha = clamp01(0.5 * fr);
      m.lineWidth = 2.2 + 1.8 * fr;
      m.stroke(pp);
    }
  }
  m.globalAlpha = 1;

  /* Componer la cobertura de papel sobre la escena. */
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.drawImage(mask.canvas, 0, 0, w, h);
  ctx.restore();

  /* --- Filo de brasa de los agujeros (coordenadas mundo sobre el ctx) --- */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);
  const oldPulse = 0.88 + 0.12 * Math.sin(tMs * 0.0012);
  const RIM_OUTER: ReadonlyArray<readonly [number, number]> = [[2.6, 0.3 * oldPulse], [3.6, 0.52], [4.8, 0.74]];
  const wx = cam.x - w * 0.5 / zoom - 120;
  const wy = cam.y - h * 0.5 / zoom - 120;
  const ww = w / zoom + 240;
  const wh = h / zoom + 240;
  /* Un filo por agujero, recortado fuera de los demás: el contorno es el de la
   * UNIÓN de los agujeros (el nexo no pinta su filo dentro del nodo). */
  for (let hi = 0; hi < holes.length; hi++) {
    const hole = holes[hi];
    if (hole.alpha < 0.995) {
      const fr = clamp01(hole.fresh);
      if (fr < 0.045) continue;
      const pulse = 0.86 + 0.14 * Math.sin(tMs * 0.0012 + hole.seed * 1.7);
      ctx.save();
      clipOutsideOverlaps(ctx, hole, holes, wx, wy, ww, wh);
      const pp = makePolyPath(hole.poly, true);
      ctx.strokeStyle = rgba(emberOuter, 1);
      ctx.globalAlpha = clamp01((0.13 + 0.55 * fr) * pulse);
      ctx.lineWidth = 2 + 2.6 * fr;
      ctx.stroke(pp);
      if (fr > 0.62) {
        const innerT = (fr - 0.62) / 0.38;
        ctx.strokeStyle = rgba(fr > 0.85 ? emberCore : emberMid, 1);
        ctx.globalAlpha = clamp01((0.16 + 0.62 * innerT) * pulse);
        ctx.lineWidth = 1 + 1.4 * fr;
        ctx.stroke(pp);
      }
      ctx.restore();
      continue;
    }
    const c = hole.fresh <= 0.3 ? 0 : hole.fresh <= 0.7 ? 1 : 2;
    ctx.save();
    clipOutsideOverlaps(ctx, hole, holes, wx, wy, ww, wh);
    const hp = makePolyPath(hole.poly, true);
    ctx.strokeStyle = rgba(emberOuter, 1);
    ctx.globalAlpha = clamp01(RIM_OUTER[c][1]);
    ctx.lineWidth = RIM_OUTER[c][0];
    ctx.stroke(hp);
    if (c === 2) {
      ctx.strokeStyle = rgba(emberCore, 1);
      ctx.globalAlpha = 0.74;
      ctx.lineWidth = 2.2;
      ctx.stroke(hp);
    }
    ctx.restore();
  }
  ctx.restore();

  /* --- Frente vivo: llamas, chispas y pulso de llegada/ignición (px CSS) --- */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const sdLive = active ? ((hashStr(active.id) ^ (seed * 2654435761)) >>> 0) : 0;
  if (active && !isRootActive && activeGeom && front > 0.002 && front < 0.998) {
    const p = pointAtDist(activeGeom, front * activeGeom.total);
    const sp = screenOf(cam, w, h, p);
    paintFlames(ctx, sp.x, sp.y, p.tx, p.ty, zoomS, tMs, sdLive, 1, emberOuter, emberMid, flameDeep, emberCore);
    drawGlow(ctx, emberOuter, sp.x, sp.y, 68 * zoomS, 0.48);
    drawGlow(ctx, emberMid, sp.x, sp.y, 36 * zoomS, 0.52);
    drawGlow(ctx, emberCore, sp.x, sp.y, 15 * zoomS, 0.78);
    paintEmbers(ctx, sp.x, sp.y, p.tx * 0.6, p.ty * 0.6 - 0.4, 18, sdLive ^ 0x1234, tMs, 0.95, zoomS, "tip");
    /* Chispas saltando también desde el tramo recién quemado. */
    const t0 = Math.max(0, front - 0.34);
    for (let e = 0; e < 3; e++) {
      const f = t0 + (front - t0) * ((e + 0.5) / 3);
      const pe = pointAtDist(activeGeom, f * activeGeom.total);
      const se = screenOf(cam, w, h, pe);
      paintEmbers(ctx, se.x, se.y, 0, -0.3, 4, sdLive ^ (0x7700 + e * 97), tMs, 0.56, zoomS, "edge");
    }
  }
  if (active && settle > 0.002 && settle < 0.998) {
    const bc = boxCenter(active);
    const sp = screenOf(cam, w, h, bc);
    const R = Math.hypot(active.boxW, active.boxH) * 0.5 * zoom + 22;
    const env = Math.pow(1 - settle, 1.35) * smoothstep(0, 0.1, settle);
    if (env > 0.004) {
      if (isRootActive && settle < 0.62) {
        const crown = Math.sin(Math.PI * clamp01(settle / 0.62));
        paintFlames(ctx, sp.x, sp.y, 0, 0, zoomS, tMs, sdLive ^ 0x51, crown, emberOuter, emberMid, flameDeep, emberCore);
      }
      drawGlow(ctx, emberOuter, sp.x, sp.y, R * (1.7 + 0.9 * settle), 0.46 * env);
      drawGlow(ctx, emberMid, sp.x, sp.y, R * (0.95 + 0.45 * settle), 0.5 * env);
    }
    const ra = Math.pow(1 - settle, 1.3) * 0.85 * smoothstep(0, 0.06, settle);
    if (ra > 0.004 && settle < 0.995) {
      const rs = lerpN(0.62, 1.72, easeOutCubic(settle));
      const rx = (active.boxW * 0.5 * zoom + 20) * rs;
      const ry = (active.boxH * 0.5 * zoom + 20) * rs;
      drawRingGlow(ctx, emberOuter, sp.x, sp.y, rx * 1.14, ry * 1.14, ra * 0.5, settle * 0.85);
      drawRingGlow(ctx, emberMid, sp.x, sp.y, rx, ry, ra, settle);
    }
    paintEmbers(ctx, sp.x, sp.y, 0, -0.25, isRootActive ? 26 : 22, sdLive ^ 0x9e37, tMs, 0.95, zoomS, "burst");
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */
/** Pinta el velo/arte de revelado encima de la escena (espacio pantalla; ctx con transform base dpr). */
export function paintRevealArt(ctx: CanvasRenderingContext2D, input: RevealArtInput): void {
  if (!ctx || !input || !Array.isArray(input.nodes)) return;
  if (typeof document === "undefined") return;
  if (finOr(input.width, 0) <= 0 || finOr(input.height, 0) <= 0) return;
  if (input.mode === "pintura") paintRevealPaint(ctx, { ...input, mode: "pintura" });
  else if (input.mode === "hormiguero") paintHormiguero(ctx, input);
  else paintLinterna(ctx, input);
}

/** Libera canvases/cachés internas del módulo. */
export function resetRevealArtCache(): void {
  glowCache.clear();
  holeSpriteCache = null;
  if (maskCache) {
    maskCache.canvas.width = 1;
    maskCache.canvas.height = 1;
  }
  maskCache = null;
  veilCache = null;
  paperCache = null;
}
