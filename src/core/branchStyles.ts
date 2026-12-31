/**
 * Tropikal Enramada — arte procedural de ramas (4 familias) para Canvas 2D.
 *
 * Familias:
 *   bark    — rama de árbol realista: corteza con volumen, vetas, nudos, musgo,
 *             raicillas y hojas tiernas en la punta.
 *   liana   — enredadera de selva: tallo trenzado, zarcillos en espiral, hojas
 *             alternas, flores, frutos y polen.
 *   neon    — haz de luz viva: fibras aditivas, pulso viajero A→B, chispas.
 *   crystal — prisma de cristal/agua/cosmos: facetas translúcidas, aristas
 *             luminosas, reflejos, glints y partículas orbitando.
 *
 * Determinismo total por seed (sin Math.random ni fechas). Todo el dibujo usa
 * save()/restore() equilibrados y tolera temas incompletos (campos ausentes).
 * Coste acotado (~30–80 operaciones de contexto por rama).
 */
import { mulberry32 } from "./organicTrunk";
import type { EnramadaTheme } from "./render";
import { growthWidthMul, GROWTH_TAPER_FLOOR, GROWTH_TAPER_MIN_PX, type GrowthTaperSpec } from "./growth";
import { strokePolylineTapered } from "./growthArt";

export type BranchFamily = "bark" | "liana" | "neon" | "crystal";
export const BRANCH_FAMILIES: readonly BranchFamily[] = ["bark", "liana", "neon", "crystal"];

export interface BranchDrawOptions {
  ctx: CanvasRenderingContext2D;
  a: { x: number; y: number }; // padre
  b: { x: number; y: number }; // hijo
  seed: number;
  progress: number; // 0..1 crecimiento
  timeMs: number;
  theme: EnramadaTheme;
  reduced: boolean;
  widthScale?: number; // multiplicador de grosor (default 1)
  windScale?: number; // Savia viento (default 1)
  celebrate?: number; // 0..1 destello de celebración
  emphasize?: boolean; // más magia (presentar/espectáculo)
  /** Polilínea explícita (trazado/morph): si viene, sustituye a la curva propia. */
  path?: ReadonlyArray<{ x: number; y: number }> | null;
  /** Metamorfosis de semilla: adornos y fases se mezclan entre `seedA` (e=0) y `seed` (e=1). */
  morph?: { seedA: number; e: number } | null;
  /** Taper de crecimiento A10 (ausente = dibujo clásico). */
  growthTaper?: GrowthTaperSpec | null;
}

interface Pt {
  x: number;
  y: number;
}

const TAU = Math.PI * 2;
const CURVE_N = 28;

// ---------------------------------------------------------------- utilidades

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const fract = (v: number): number => v - Math.floor(v);
const fin = (v: unknown, fb: number): number => (typeof v === "number" && Number.isFinite(v) ? v : fb);

/** Hash entero → [0,1) determinista. */
function h01(n: number): number {
  let h = (Math.floor(fin(n, 0)) | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Hash derivado de (seed, k) → [0,1). */
function hk(seed: number, k: number): number {
  return h01(((seed | 0) ^ Math.imul(k | 0, 0x9e3779b1)) | 0);
}

/* ---------------------------------------------------------------- morph
 * Metamorfosis de semilla: cada adorno derivado de hash/mulberry32 se calcula
 * para la semilla vieja (A) y la nueva (B) y se mezcla con `e`. Sin morph (o
 * e=1) se devuelve EXACTAMENTE el valor clásico de la semilla destino.
 */

interface Blend {
  seedA: number;
  e: number;
}

/** Contexto de mezcla activo (null si no hay morph o e≥1 ⇒ dibujo clásico). */
function blendOf(o: BranchDrawOptions): Blend | null {
  const m = o.morph;
  if (!m) return null;
  const e = clamp(fin(m.e, 1), 0, 1);
  if (e >= 1) return null;
  return { seedA: Math.floor(fin(m.seedA, 0)) >>> 0, e };
}

/** Mezcla lineal A→B; sin morph → B exacto; e=0 → A exacto. */
function mixAB(m: Blend | null, a: number, b: number): number {
  if (!m) return b;
  if (m.e <= 0) return a;
  return a + (b - a) * m.e;
}

/** Ángulo (rad) por el camino más corto. */
function blendAngle(a: number, b: number, e: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return a + d * e;
}

/** hk(seedA,k) → hk(seed,k) mezclado (posición, radio, brillo…). */
function hmix(m: Blend | null, seed: number, k: number): number {
  const b = hk(seed, k);
  if (!m) return b;
  return mixAB(m, hk(m.seedA, k), b);
}

/** Ángulo derivado de hash, mezclado por el camino más corto. */
function hang(m: Blend | null, seed: number, k: number): number {
  const b = hk(seed, k) * TAU;
  if (!m) return b;
  const a = hk(m.seedA, k) * TAU;
  return m.e <= 0 ? a : blendAngle(a, b, m.e);
}

/** Signo ±1 derivado de hash, mezclado como número (cruza por 0: cambia de lado). */
function hside(m: Blend | null, seed: number, k: number): number {
  const b = hk(seed, k) < 0.5 ? -1 : 1;
  if (!m) return b;
  return mixAB(m, hk(m.seedA, k) < 0.5 ? -1 : 1, b);
}

/** Como `hside` con la polaridad clásica del cristal (+1 si hk < 0.5). */
function hsidePos(m: Blend | null, seed: number, k: number): number {
  const b = hk(seed, k) < 0.5 ? 1 : -1;
  if (!m) return b;
  return mixAB(m, hk(m.seedA, k) < 0.5 ? 1 : -1, b);
}

/** Añade alfa a un color hex/rgb/rgba; si no se reconoce lo devuelve tal cual. */
function withAlpha(color: string, alpha: number): string {
  const c = (color || "").trim();
  const a = clamp(fin(alpha, 1), 0, 1).toFixed(3);
  if (c.startsWith("#")) {
    let h = c.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length >= 6) {
      const v = parseInt(h.slice(0, 6), 16);
      if (Number.isFinite(v)) return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
    }
  } else if (c.startsWith("rgb(")) {
    return c.replace("rgb(", "rgba(").replace(")", `,${a})`);
  } else if (c.startsWith("rgba(")) {
    const i = c.lastIndexOf(",");
    if (i > 0) return `${c.slice(0, i)},${a})`;
  }
  return c;
}

/** Campo de tema con fallback seguro. */
function tcol(theme: EnramadaTheme, key: string, fb: string): string {
  const v = (theme as unknown as Record<string, unknown> | null | undefined)?.[key];
  return typeof v === "string" && v.length > 0 ? v : fb;
}

/** Campo de theme.trunk con fallback seguro. */
function trunkCol(theme: EnramadaTheme, key: string, fb: string): string {
  const tr = (theme as unknown as Record<string, unknown> | null | undefined)?.trunk as
    | Record<string, unknown>
    | undefined;
  const v = tr?.[key];
  return typeof v === "string" && v.length > 0 ? v : fb;
}

// ---------------------------------------------------------------- geometría pura

function buildCurve(a: Pt, b: Pt, seed: number, family: BranchFamily): Pt[] {
  const s = (Math.floor(fin(seed, 1)) >>> 0) || 1;
  const ax = fin(a?.x, 0), ay = fin(a?.y, 0), bx = fin(b?.x, 0), by = fin(b?.y, 0);
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy);
  const ux = len > 1e-6 ? dx / len : 1;
  const uy = len > 1e-6 ? dy / len : 0;
  const nx = -uy, ny = ux;
  const sign = hk(s, 1) < 0.5 ? -1 : 1;
  const p1 = hk(s, 2), p2 = hk(s, 3);
  // Cristal: zigzag facetado con 3 quiebres
  const f1 = (hk(s, 11) - 0.5) * 2, f2 = (hk(s, 12) - 0.5) * 2, f3 = (hk(s, 13) - 0.5) * 2;
  const ks = [0, 0.3 + p1 * 0.08, 0.58 + p2 * 0.1, 0.82 + p1 * 0.06, 1];
  const vs = [0, f1, f2 * 0.8, f3, 0];
  const out: Pt[] = [];
  for (let i = 0; i < CURVE_N; i++) {
    const t = i / (CURVE_N - 1);
    const env = Math.sin(Math.PI * t);
    let off = 0;
    if (family === "bark") {
      off = len * (0.085 * env * sign + 0.03 * Math.sin(TAU * t) * (p1 - 0.5) * 2 + 0.008 * Math.sin(7 * Math.PI * t + p2 * TAU) * env);
    } else if (family === "liana") {
      off = len * (0.115 * env * sign + 0.075 * Math.sin(TAU * t + p1 * TAU) * env * (0.7 + 0.3 * p2) + 0.02 * Math.sin(3 * Math.PI * t + p2 * 6) * env);
    } else if (family === "neon") {
      off = len * (0.055 * env * sign + 0.028 * Math.sin(TAU * t + p1 * 5) * env + 0.006 * Math.sin(11 * Math.PI * t + p2 * 9) * env);
    } else {
      let j = 0;
      while (j < 3 && t > ks[j + 1]) j++;
      const k = clamp((t - ks[j]) / Math.max(1e-6, ks[j + 1] - ks[j]), 0, 1);
      off = len * 0.05 * sign * lerp(vs[j], vs[j + 1], k);
    }
    const m = t * len;
    out.push({
      x: fin(ax + ux * m + nx * off, lerp(ax, bx, t)),
      y: fin(ay + uy * m + ny * off, lerp(ay, by, t)),
    });
  }
  out[0] = { x: ax, y: ay };
  out[CURVE_N - 1] = { x: bx, y: by };
  return out;
}

/** Polilínea determinista de ~28 puntos con la curvatura propia de la familia. */
export function branchCurve(a: { x: number; y: number }, b: { x: number; y: number }, seed: number, family: BranchFamily): { x: number; y: number }[] {
  return buildCurve(a, b, seed, family);
}

/** Variante con viento/oscilación determinista (extremos fijos en a y b). */
export function branchSway(
  a: { x: number; y: number },
  b: { x: number; y: number },
  seed: number,
  timeMs: number,
  windScale = 1,
  reduced = false,
): { x: number; y: number }[] {
  const pts = buildCurve(a, b, seed, "liana");
  const s = (Math.floor(fin(seed, 1)) >>> 0) || 1;
  const ws = clamp(fin(windScale, 1), 0, 5);
  const tm = reduced ? 0 : fin(timeMs, 0);
  const len = Math.hypot(fin(b?.x, 0) - fin(a?.x, 0), fin(b?.y, 0) - fin(a?.y, 0));
  if (len <= 1e-6) return pts;
  const n = pts.length;
  const time = tm * 0.0016;
  const ph = hk(s, 0x77) * TAU;
  const amp = len * 0.032 * ws * (reduced ? 0.35 : 1);
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const env = Math.sin(Math.PI * t);
    const pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
    let tx = pb.x - pa.x, ty = pb.y - pa.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const w = Math.sin(time + ph) * 0.65 + Math.sin(time * 2.13 + ph * 1.7 + t * 2.4) * 0.35;
    const d = amp * env * w * (0.6 + 0.4 * env);
    out.push({ x: fin(pts[i].x - ty * d, pts[i].x), y: fin(pts[i].y + tx * d, pts[i].y) });
  }
  out[0] = { x: pts[0].x, y: pts[0].y };
  out[n - 1] = { x: pts[n - 1].x, y: pts[n - 1].y };
  return out;
}

interface CutInfo {
  pts: Pt[];
  arcs: number[];
  total: number;
  sCut: number;
  done: boolean;
}

function cutPolyline(pts: Pt[], progress: number): CutInfo {
  const arcs: number[] = [0];
  for (let i = 1; i < pts.length; i++) arcs.push(arcs[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = Math.max(arcs[arcs.length - 1], 1e-6);
  const p = clamp(fin(progress, 1), 0, 1);
  if (p >= 0.999) return { pts: pts.map((q) => ({ ...q })), arcs, total, sCut: total, done: true };
  const sCut = p * total;
  const vp: Pt[] = [{ ...pts[0] }];
  const va: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    if (arcs[i] <= sCut) {
      vp.push({ ...pts[i] });
      va.push(arcs[i]);
    } else {
      const seg = Math.max(1e-6, arcs[i] - arcs[i - 1]);
      const f = clamp((sCut - arcs[i - 1]) / seg, 0, 1);
      vp.push({ x: fin(lerp(pts[i - 1].x, pts[i].x, f), pts[i - 1].x), y: fin(lerp(pts[i - 1].y, pts[i].y, f), pts[i - 1].y) });
      va.push(sCut);
      break;
    }
  }
  if (vp.length < 2) {
    vp.push({ ...vp[0] });
    va.push(sCut);
  }
  return { pts: vp, arcs: va, total, sCut, done: false };
}

function frameAt(pts: Pt[], i: number): { tx: number; ty: number; nx: number; ny: number } {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  let tx = b.x - a.x, ty = b.y - a.y;
  const m = Math.hypot(tx, ty);
  if (m < 1e-6) { tx = 1; ty = 0; } else { tx /= m; ty /= m; }
  return { tx, ty, nx: -ty, ny: tx };
}

interface OnCurve {
  x: number; y: number; tx: number; ty: number; nx: number; ny: number; i: number;
}

function pointOn(pts: Pt[], arcs: number[], total: number, d: number): OnCurve {
  const dd = clamp(fin(d, 0), 0, Math.max(total, 1e-6));
  let i = 1;
  while (i < pts.length - 1 && arcs[i] < dd) i++;
  const a = Math.max(0, i - 1), b = Math.min(pts.length - 1, i);
  const span = arcs[b] - arcs[a];
  const f = span > 1e-6 ? clamp((dd - arcs[a]) / span, 0, 1) : 0;
  const x = fin(lerp(pts[a].x, pts[b].x, f), pts[a].x);
  const y = fin(lerp(pts[a].y, pts[b].y, f), pts[a].y);
  const fr = frameAt(pts, b);
  return { x, y, tx: fr.tx, ty: fr.ty, nx: fr.nx, ny: fr.ny, i: b };
}

/** Aplica oscilación lateral en sitio (extremos fijos). */
function swayInPlace(pts: Pt[], amp: number, t: number, phase: number, windScale: number, reduced: boolean): void {
  const n = pts.length;
  if (n < 3 || reduced) return;
  const a = fin(amp, 0) * clamp(fin(windScale, 1), 0, 5);
  if (a === 0) return;
  const base = pts.map((q) => ({ ...q }));
  const tt = t * 0.0017;
  for (let i = 1; i < n - 1; i++) {
    const u = i / (n - 1);
    const env = Math.sin(Math.PI * u);
    const fr = frameAt(base, i);
    const w = Math.sin(tt + phase) * 0.7 + Math.sin(tt * 1.9 + phase * 1.6 + u * 2.2) * 0.3;
    const d = env * a * w;
    pts[i] = { x: fin(base[i].x + fr.nx * d, base[i].x), y: fin(base[i].y + fr.ny * d, base[i].y) };
  }
}

// ---------------------------------------------------------------- primitivas de dibujo

function trace(ctx: CanvasRenderingContext2D, pts: Pt[], close = false): void {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
}

function traceSmooth(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  const n = pts.length;
  if (!n) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (n === 1) return;
  if (n === 2) { ctx.lineTo(pts[1].x, pts[1].y); return; }
  for (let i = 1; i < n - 1; i++) {
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) * 0.5, (pts[i].y + pts[i + 1].y) * 0.5);
  }
  ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
}

function strokeAlpha(ctx: CanvasRenderingContext2D, color: string, alpha: number, width: number): void {
  const ga = fin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = ga * clamp(fin(alpha, 1), 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.2, fin(width, 1));
  ctx.stroke();
  ctx.globalAlpha = ga;
}

/** Trazo cónico A10: con taper dibuja cinta de ancho variable; sin él, la ruta clásica. */
function taperStroke(
  ctx: CanvasRenderingContext2D,
  pts: readonly Pt[],
  color: string | CanvasGradient,
  alpha: number,
  width: number,
  gt: GrowthTaperSpec | null,
  totalLength: number,
): void {
  if (!gt) {
    traceSmooth(ctx, pts as Pt[]);
    if (typeof color === "string") strokeAlpha(ctx, color, alpha, width);
    else {
      const ga = fin(ctx.globalAlpha as unknown, 1);
      ctx.globalAlpha = ga * clamp(fin(alpha, 1), 0, 1);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.2, fin(width, 1));
      ctx.stroke();
      ctx.globalAlpha = ga;
    }
    return;
  }
  strokePolylineTapered(ctx, pts, color, width, gt, { alpha, totalLength, roundCap: true });
}

/** Longitud de arco de la polilínea COMPLETA (para que el taper A10 use la u
 *  global del nexo también mientras `progress` recorta el trazo). */
function fullPolylineLen(pts: readonly Pt[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return total;
}

function fillAlpha(ctx: CanvasRenderingContext2D, color: string, alpha: number): void {
  const ga = fin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = ga * clamp(fin(alpha, 1), 0, 1);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = ga;
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  const a = clamp(fin(alpha, 1), 0, 1);
  if (a <= 0.002) return;
  const ga = fin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = ga * a;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(fin(x, 0), fin(y, 0), Math.max(0.05, fin(r, 1)), 0, TAU);
  ctx.fill();
  ctx.globalAlpha = ga;
}

function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, core: string, glow: string, alpha: number): void {
  const a = clamp(fin(alpha, 1), 0, 1);
  if (a <= 0.004) return;
  const rr = Math.max(0.2, fin(r, 1));
  const px = fin(x, 0), py = fin(y, 0);
  const g = ctx.createRadialGradient(px, py, 0, px, py, rr);
  g.addColorStop(0, withAlpha(core, a));
  g.addColorStop(0.4, withAlpha(glow, a * 0.6));
  g.addColorStop(1, withAlpha(glow, 0));
  const ga = fin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py, rr, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = ga;
}

/** Hoja en lágrima con nervio (contexto ya trasladado/rotado; brota hacia +x). */
function tearLeaf(ctx: CanvasRenderingContext2D, ll: number, lw: number, cL: string, cM: string, cD: string, cStroke: string, cVein: string): void {
  const len = Math.max(1, fin(ll, 1)), wid = Math.max(0.5, fin(lw, 1));
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.2, -wid, len * 0.66, -wid * 0.86, len, 0);
  ctx.bezierCurveTo(len * 0.66, wid * 0.8, len * 0.22, wid * 0.94, 0, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -wid, len, wid * 0.6);
  g.addColorStop(0, cL);
  g.addColorStop(0.5, cM);
  g.addColorStop(1, cD);
  ctx.fillStyle = g;
  ctx.fill();
  strokeAlpha(ctx, cStroke, 1, Math.min(1.6, 0.9 + len * 0.012));
  ctx.beginPath();
  ctx.moveTo(len * 0.06, 0);
  ctx.quadraticCurveTo(len * 0.5, -wid * 0.08, len * 0.9, 0);
  strokeAlpha(ctx, cVein, 0.55, Math.max(0.8, len * 0.045));
}

// ---------------------------------------------------------------- BARK (bosque realista)

interface BarkKnot { u: number }
interface BarkMoss { u: number; rx: number; ry: number; irx: number; iry: number }
interface BarkRoot { u: number; angOff: number; len: number }
interface BarkOrn { knots: BarkKnot[]; moss: BarkMoss[]; roots: BarkRoot[] }

/**
 * Adornos de corteza derivados de `mulberry32(seed ^ 0xb4a4c)`: consume el
 * generador en el MISMO orden que el dibujo clásico (nudos → musgo → raicillas)
 * para que sin morph los valores coincidan exactamente.
 */
function barkOrnaments(seed: number, sCut: number, total: number, w: number): BarkOrn {
  const rnd = mulberry32((seed ^ 0xb4a4c) >>> 0);
  const knotsN = 2 + Math.floor(rnd() * 3);
  const knots: BarkKnot[] = [];
  for (let k = 0; k < knotsN; k++) knots.push({ u: 0.14 + ((k + 0.25 + rnd() * 0.5) / knotsN) * 0.68 });
  const moss: BarkMoss[] = [];
  for (let k = 0; k < 3; k++) {
    const u = 0.18 + k * 0.25 + rnd() * 0.08;
    if (u * total > sCut - 3 * w) continue;
    const rx = 8 + rnd() * 5, ry = 3.8 + rnd() * 1.8;
    const irx = 4.4 + rnd() * 2.4, iry = 2.1 + rnd() * 1.2;
    moss.push({ u, rx, ry, irx, iry });
  }
  const roots: BarkRoot[] = [];
  for (let k = 0; k < 3; k++) {
    const u = 0.12 + k * 0.26 + rnd() * 0.1;
    if (u * total > sCut - 4 * w) continue;
    const angOff = 0.85 + rnd() * 0.3;
    const rl = 11 + rnd() * 7;
    roots.push({ u, angOff, len: rl });
  }
  return { knots, moss, roots };
}

function drawBark(o: BranchDrawOptions, seed: number, p: number, w: number, t: number, windScale: number, reduced: boolean, celebrate: number, emphasize: boolean): void {
  const ctx = o.ctx, a = o.a, b = o.b, theme = o.theme;
  const cBase = trunkCol(theme, "base", "#6a4526");
  const cMid = trunkCol(theme, "mid", cBase);
  const cLight = trunkCol(theme, "light", "#8c5c31");
  const cHi = trunkCol(theme, "highlight", cLight);
  const cCrack = trunkCol(theme, "crack", "#2e1c10");
  const cDeep = trunkCol(theme, "deep", cCrack);
  const cMoss = trunkCol(theme, "moss", "#6f8a3c");
  const cLeafD = trunkCol(theme, "leafDark", cMoss);
  const cLeafM = tcol(theme, "leafMid", trunkCol(theme, "leafMoss", cMoss));
  const cLeafL = tcol(theme, "leafLight", trunkCol(theme, "leafLight", "#b6e86a"));
  const cLeafV = tcol(theme, "leafVein", trunkCol(theme, "leafVein", "#e8f8b8"));
  const cAccent = tcol(theme, "accent", cHi);

  const mb = blendOf(o);
  const pts = curveOf(o, seed, "bark");
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  swayInPlace(pts, Math.min(7, len * 0.02 + 1.5) * w, t, hang(mb, seed, 0xba2c), windScale, reduced);
  const fullTotal = fullPolylineLen(pts);
  const cut = cutPolyline(pts, p);
  const vis = cut.pts, arcs = cut.arcs, total = cut.total, n = vis.length, sCut = cut.sCut;
  if (n < 2) return;

  const halfMax = 9 * w;
  const wavePh = mixAB(mb, mb ? mb.seedA % 31 : 0, seed % 31);
  const left: Pt[] = [], right: Pt[] = [], half: number[] = [];
  const gtBark = o.growthTaper ?? null;
  for (let i = 0; i < n; i++) {
    const u = clamp(arcs[i] / total, 0, 1);
    let h = lerp(9 * w, 3.3 * w, Math.pow(u, 0.9));
    if (gtBark) {
      const uT = fullTotal > 1e-6 ? clamp(arcs[i] / fullTotal, 0, 1) : u;
      h = Math.max((gtBark.minPx ?? GROWTH_TAPER_MIN_PX) / 2, h * growthWidthMul(uT, gtBark.level, gtBark.floor ?? GROWTH_TAPER_FLOOR));
    }
    h *= 1 + 0.06 * Math.sin(u * 19 + wavePh);
    const env = 0.35 + 0.65 * Math.min(1, u / 0.08);
    const rl = (hmix(mb, seed, 0x1111 + i * 17) - 0.5) * 2.4 * w * env;
    const rr = (hmix(mb, seed, 0x2222 + i * 23) - 0.5) * 2.4 * w * env;
    const fr = frameAt(vis, i);
    half.push(h);
    left.push({ x: vis[i].x + fr.nx * (h + rl), y: vis[i].y + fr.ny * (h + rl) });
    right.push({ x: vis[i].x - fr.nx * (h + rr), y: vis[i].y - fr.ny * (h + rr) });
  }
  const m = Math.max(0, Math.min(n - 1, n >> 1));

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // 1) silueta con degradado de corteza (volumen transversal)
  const poly = left.concat(right.slice().reverse());
  trace(ctx, poly, true);
  const sg = ctx.createLinearGradient(left[m].x, left[m].y, right[m].x, right[m].y);
  sg.addColorStop(0, cDeep);
  sg.addColorStop(0.14, cBase);
  sg.addColorStop(0.4, cLight);
  sg.addColorStop(0.54, cHi);
  sg.addColorStop(0.68, cBase);
  sg.addColorStop(0.88, cMid);
  sg.addColorStop(1, cCrack);
  ctx.fillStyle = sg;
  ctx.fill();
  strokeAlpha(ctx, cCrack, 0.85, 1.6 * w);

  // 2) vetas oscuras y luces a lo largo
  const vein = (offF: number, color: string, width: number, alpha: number, wob: number, from: number, to: number): void => {
    const vp: Pt[] = [];
    const i0 = Math.floor(from * (n - 1)), i1 = Math.max(i0 + 1, Math.floor(to * (n - 1)));
    for (let i = i0; i <= Math.min(n - 1, i1); i++) {
      const u = clamp(arcs[i] / total, 0, 1);
      const fr = frameAt(vis, i);
      const k = offF * (1 - 0.35 * u) + Math.sin(u * 9 + wob) * 0.16;
      const d = k * half[i];
      vp.push({ x: vis[i].x + fr.nx * d, y: vis[i].y + fr.ny * d });
    }
    if (vp.length < 2) return;
    traceSmooth(ctx, vp);
    strokeAlpha(ctx, color, alpha, width);
  };
  vein(-0.36, cCrack, 1.5 * w, 0.62, 1.3, 0.03, 0.92);
  vein(0.08, cCrack, 1.3 * w, 0.5, 4.1, 0.06, 0.86);
  vein(0.42, cDeep, 1.2 * w, 0.45, 7.7, 0.05, 0.8);
  vein(-0.58, cHi, 1.1 * w, 0.34, 2.2, 0.04, 0.84);
  vein(0.24, cHi, 1.0 * w, 0.26, 5.6, 0.08, 0.72);

  // 3) nudos: 2–4 bultos elípticos oscuros con brillo (mezclados A→B en morph)
  const ornB = barkOrnaments(seed, sCut, total, w);
  const ornA = mb ? barkOrnaments(mb.seedA, sCut, total, w) : null;
  const kA = ornA ? ornA.knots : [], kB = ornB.knots;
  const nKnots = Math.max(kA.length, kB.length);
  for (let k = 0; k < nKnots; k++) {
    const hasA = k < kA.length, hasB = k < kB.length;
    const wgt = mb ? mixAB(mb, hasA ? 1 : 0, hasB ? 1 : 0) : 1;
    if (wgt <= 0.03) continue;
    const u = mb ? mixAB(mb, hasA ? kA[k].u : kB[k].u, hasB ? kB[k].u : kA[k].u) : kB[k].u;
    const d = u * total;
    if (d > sCut - 5 * w) continue;
    const at = pointOn(vis, arcs, total, d);
    const hK = half[clamp(at.i, 0, n - 1)] * wgt;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(Math.atan2(at.ty, at.tx));
    ctx.beginPath();
    ctx.ellipse(0, 0, hK * 1.12, hK * 0.8, 0, 0, TAU);
    fillAlpha(ctx, cCrack, 0.88 * wgt);
    strokeAlpha(ctx, cHi, 0.35 * wgt, 1.1 * w);
    ctx.beginPath();
    ctx.ellipse(hK * 0.04, hK * 0.04, hK * 0.55, hK * 0.42, 0, 0, TAU);
    fillAlpha(ctx, cDeep, 0.9 * wgt);
    ctx.beginPath();
    ctx.ellipse(-hK * 0.3, -hK * 0.28, hK * 0.34, hK * 0.2, -0.3, 0, TAU);
    fillAlpha(ctx, cHi, 0.42 * wgt);
    ctx.restore();
  }

  // 4) musgo (manchas verde musgo en los bordes)
  const mA = ornA ? ornA.moss : [], mB = ornB.moss;
  const nMoss = Math.max(mA.length, mB.length);
  for (let k = 0; k < nMoss; k++) {
    const hasA = k < mA.length, hasB = k < mB.length;
    const wgt = mb ? mixAB(mb, hasA ? 1 : 0, hasB ? 1 : 0) : 1;
    if (wgt <= 0.03) continue;
    const itA = hasA ? mA[k] : mB[k];
    const itB = hasB ? mB[k] : mA[k];
    const u = mb ? mixAB(mb, itA.u, itB.u) : itB.u;
    const d = u * total;
    if (d > sCut - 3 * w) continue;
    const at = pointOn(vis, arcs, total, d);
    const side = k % 2 === 0 ? 1 : -1;
    const hK = half[clamp(at.i, 0, n - 1)];
    const mx = at.x + at.nx * side * hK * 0.7, my = at.y + at.ny * side * hK * 0.7;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.atan2(at.ty, at.tx));
    ctx.beginPath();
    ctx.ellipse(0, 0, mixAB(mb, itA.rx, itB.rx) * w * wgt, mixAB(mb, itA.ry, itB.ry) * w * wgt, 0, 0, TAU);
    fillAlpha(ctx, cLeafD, 0.62 * wgt);
    ctx.beginPath();
    ctx.ellipse(1.6 * w, -1.1 * w, mixAB(mb, itA.irx, itB.irx) * w * wgt, mixAB(mb, itA.iry, itB.iry) * w * wgt, 0.2, 0, TAU);
    fillAlpha(ctx, cLeafM, 0.7 * wgt);
    ctx.restore();
  }

  // 5) raicillas / brotes laterales cortos
  const rA = ornA ? ornA.roots : [], rB = ornB.roots;
  const nRoots = Math.max(rA.length, rB.length);
  for (let k = 0; k < nRoots; k++) {
    const hasA = k < rA.length, hasB = k < rB.length;
    const wgt = mb ? mixAB(mb, hasA ? 1 : 0, hasB ? 1 : 0) : 1;
    if (wgt <= 0.03) continue;
    const itA = hasA ? rA[k] : rB[k];
    const itB = hasB ? rB[k] : rA[k];
    const u = mb ? mixAB(mb, itA.u, itB.u) : itB.u;
    const d = u * total;
    if (d > sCut - 4 * w) continue;
    const at = pointOn(vis, arcs, total, d);
    const side = k % 2 === 0 ? -1 : 1;
    const hK = half[clamp(at.i, 0, n - 1)];
    const bx = at.x + at.nx * side * hK, by = at.y + at.ny * side * hK;
    const ang = Math.atan2(at.ty, at.tx) + side * mixAB(mb, itA.angOff, itB.angOff);
    const lenT = mixAB(mb, itA.len, itB.len) * w * wgt;
    const ex = bx + Math.cos(ang) * lenT, ey = by + Math.sin(ang) * lenT;
    const cx = bx + Math.cos(ang - side * 0.45) * lenT * 0.6, cy = by + Math.sin(ang - side * 0.45) * lenT * 0.6;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    strokeAlpha(ctx, cMid, 0.95 * Math.min(1, wgt * 1.5), 2.4 * w);
    ctx.beginPath();
    ctx.ellipse(ex, ey, 2.6 * w * wgt, 1.8 * w * wgt, ang, 0, TAU);
    fillAlpha(ctx, cLeafM, 0.9 * wgt);
  }

  // 6) punta: hojas tiernas si está completa, brote luminoso si no
  const tipP = vis[n - 1];
  const tipFr = frameAt(vis, n - 1);
  const tipAng = Math.atan2(tipFr.ty, tipFr.tx);
  if (cut.done) {
    for (let k = 0; k < 3; k++) {
      const ang = tipAng + (k - 1) * 0.62 + (reduced ? 0 : Math.sin(t * 0.002 + k * 1.4 + mixAB(mb, mb ? mb.seedA : 0, seed)) * 0.07 * windScale);
      const ll = (17 - Math.abs(k - 1) * 3.5) * w;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      tearLeaf(ctx, ll, ll * 0.42, cLeafL, cLeafM, cLeafD, withAlpha(cLeafD, 0.75), cLeafV);
      ctx.restore();
    }
    const gl = emphasize || celebrate > 0 ? 0.45 + 0.4 * celebrate : 0.28;
    glowDot(ctx, b.x, b.y, (18 + 16 * celebrate + (emphasize ? 8 : 0)) * w, cAccent, cHi, gl);
    dot(ctx, b.x, b.y, 2.2 * w, cHi, 0.85);
  } else {
    glowDot(ctx, tipP.x, tipP.y, 12 * w, cAccent, cHi, 0.75);
    dot(ctx, tipP.x, tipP.y, 3.0 * w, cHi, 0.95);
  }

  // 7) celebración / énfasis: destellos cálidos sobre la corteza
  if (emphasize || celebrate > 0.02) {
    const k = emphasize ? 0.55 : 0;
    const tw = (j: number): number => (reduced ? 0.45 : 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.0035 + j * 2.1)));
    glowDot(ctx, lerp(a.x, b.x, 0.35), lerp(a.y, b.y, 0.35), (14 + 10 * celebrate) * w, cAccent, cHi, Math.max(k, celebrate * 0.5) * tw(1) + 0.15);
    glowDot(ctx, lerp(a.x, b.x, 0.68), lerp(a.y, b.y, 0.68), (11 + 8 * celebrate) * w, cAccent, cHi, Math.max(k, celebrate * 0.5) * tw(2) + 0.12);
  }
  void halfMax;
  ctx.restore();
}

// ---------------------------------------------------------------- LIANA (selva mágica)

function curlPoints(root: Pt, ang: number, len0: number, side: number, steps = 9): Pt[] {
  const out: Pt[] = [{ x: root.x, y: root.y }];
  let x = root.x, y = root.y;
  const ds = len0 / steps;
  for (let j = 1; j <= steps; j++) {
    const q = j / steps;
    const a = ang + side * q * q * 4.6;
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
    out.push({ x: fin(x, root.x), y: fin(y, root.y) });
  }
  return out;
}

function drawLiana(o: BranchDrawOptions, seed: number, p: number, w: number, t: number, windScale: number, reduced: boolean, celebrate: number, emphasize: boolean): void {
  const ctx = o.ctx, a = o.a, b = o.b, theme = o.theme;
  const cStem = tcol(theme, "vineStem", "#3f7d3a");
  const cStemHi = tcol(theme, "vineStemHi", "#8fce62");
  const cLeafL = tcol(theme, "leafLight", "#c8ef74");
  const cLeafD = tcol(theme, "leafDark", "#2f7d32");
  const cLeafM = tcol(theme, "leafMid", "#5fae3a");
  const cLeafV = tcol(theme, "leafVein", "#ecfbc0");
  const cLeafS = tcol(theme, "leafStroke", "rgba(16,40,14,0.62)");
  const cFlower = tcol(theme, "flower", "#ffe08a");
  const cAccent = tcol(theme, "accent", "#ffe6a0");
  const cCore = tcol(theme, "energyCore", "#fffbe8");
  const cDeep = trunkCol(theme, "deep", "#181008");
  const cPollen = tcol(theme, "pollen", "#ffe6a0");

  const mb = blendOf(o);
  const pts = curveOf(o, seed, "liana");
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  swayInPlace(pts, Math.min(11, len * 0.038 + 1.8) * w, t, hang(mb, seed, 0x1a2a), windScale, reduced);
  const fullTotal = fullPolylineLen(pts);
  const cut = cutPolyline(pts, p);
  const vis = cut.pts, arcs = cut.arcs, total = cut.total, n = vis.length, sCut = cut.sCut;
  if (n < 2) return;
  const seedPh = hang(mb, seed, 0x571e);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const gtLiana = o.growthTaper ?? null;

  // 1) sombra de contacto
  ctx.save();
  ctx.translate(2.2 * w, 4.5 * w);
  taperStroke(ctx, vis, "rgba(0,0,0,0.3)", 1, 9.5 * w, gtLiana, fullTotal);
  ctx.restore();

  // 2) tallo: núcleo leñoso + cuerpo verde + savia
  taperStroke(ctx, vis, cDeep, 0.9, 7.6 * w, gtLiana, fullTotal);
  taperStroke(ctx, vis, cStem, 1, 5.4 * w, gtLiana, fullTotal);
  ctx.setLineDash([6 * w, 11 * w]);
  traceSmooth(ctx, vis);
  strokeAlpha(ctx, cStemHi, 0.75, 1.7 * w);
  ctx.setLineDash([]);

  // 3) hebras trenzadas (3)
  const turns = 2.6 + mixAB(mb, mb ? mb.seedA % 3 : 0, seed % 3) * 0.35;
  for (let k = 0; k < 3; k++) {
    const strand: Pt[] = [];
    const ph = (k / 3) * TAU;
    for (let i = 0; i < n; i++) {
      const u = clamp(arcs[i] / total, 0, 1);
      const fr = frameAt(vis, i);
      const br = (3.3 - 1.5 * u) * w;
      const off = Math.sin(u * turns * TAU + ph + seedPh) * br;
      strand.push({ x: vis[i].x + fr.nx * off, y: vis[i].y + fr.ny * off });
    }
    taperStroke(ctx, strand, cDeep, 0.5, 3.7 * w, gtLiana, fullTotal);
    taperStroke(ctx, strand, k === 1 ? cStemHi : cStem, 1, 2.5 * w, gtLiana, fullTotal);
    taperStroke(ctx, strand, cStemHi, 0.5, 0.95 * w, gtLiana, fullTotal);
  }

  // 4) zarcillos en espiral
  for (let k = 0; k < 3; k++) {
    const u = 0.22 + k * 0.26;
    const d = u * total;
    if (d > sCut - 4 * w) continue;
    const at = pointOn(vis, arcs, total, d);
    const side = k % 2 === 0 ? 1 : -1;
    const br = (3.2 - 1.4 * u) * w;
    const root = { x: at.x + at.nx * side * br * 0.9, y: at.y + at.ny * side * br * 0.9 };
    const ang = Math.atan2(at.ty, at.tx) + side * (0.95 + 0.14 * Math.sin(k * 1.7 + mixAB(mb, mb ? mb.seedA : 0, seed)));
    const curl = curlPoints(root, ang, (21 - k * 2.5) * w, side, 9);
    traceSmooth(ctx, curl);
    strokeAlpha(ctx, cStemHi, 0.95, 1.7 * w);
  }

  // 5) hojas alternas con nervio (brotan con el crecimiento y se mecen)
  const leafUs = [0.12, 0.28, 0.44, 0.6, 0.76];
  for (let idx = 0; idx < leafUs.length; idx++) {
    const u = leafUs[idx];
    const d = u * total;
    if (d > sCut - 2 * w) continue;
    const grow = clamp((sCut - d) / Math.max(18 * w, total * 0.09), 0, 1);
    const back = 1 - (1 - grow) * (1 - grow);
    if (back <= 0.03) continue;
    const at = pointOn(vis, arcs, total, d);
    const side = idx % 2 === 0 ? 1 : -1;
    const br = (3.2 - 1.4 * u) * w;
    const swing = reduced ? 0 : (Math.sin(t * 0.0021 + idx * 1.3 + u * 4) * 0.18 + 0.08 * Math.sin(t * 0.0037 + idx)) * windScale;
    const ang = Math.atan2(at.ty, at.tx) + side * (0.95 + 0.12 * Math.sin(idx * 2.1 + mixAB(mb, mb ? mb.seedA % 7 : 0, seed % 7))) + swing;
    const ll = (20 - 8 * u) * w * back * (0.9 + 0.2 * hmix(mb, seed, 0x1eaf + idx));
    ctx.save();
    ctx.translate(at.x + at.nx * side * br * 0.6, at.y + at.ny * side * br * 0.6);
    ctx.rotate(ang);
    tearLeaf(ctx, ll, ll * 0.44, cLeafL, cLeafM, cLeafD, cLeafS, cLeafV);
    ctx.restore();
  }

  // 6) flores pequeñas (3): pétalos + centro dorado
  const flowerUs = [0.38, 0.62, 0.85];
  for (let k = 0; k < flowerUs.length; k++) {
    const u = flowerUs[k];
    const d = u * total;
    if (d + 2 * w > sCut) continue;
    const open = clamp((sCut - d) / (32 * w), 0, 1);
    if (open <= 0.05) continue;
    const at = pointOn(vis, arcs, total, d);
    const side = k % 2 === 0 ? 1 : -1;
    const br = (3.1 - 1.3 * u) * w;
    const r = 7.4 * w * open * (0.9 + 0.2 * hmix(mb, seed, 0xf10 + k));
    const bob = reduced ? 0 : Math.sin(t * 0.002 + k * 2 + mixAB(mb, mb ? mb.seedA * 0.01 : 0, seed * 0.01)) * 0.12 * windScale;
    const spin = reduced ? 0.3 * k : 0.3 * k + t * 0.0004 * (k % 2 === 0 ? 1 : -1);
    ctx.save();
    ctx.translate(at.x + at.nx * side * (br + 5.5 * w), at.y + at.ny * side * (br + 5.5 * w));
    ctx.rotate(Math.atan2(at.ty, at.tx) + side * 0.35 + bob);
    for (let j = 0; j < 5; j++) {
      ctx.save();
      ctx.rotate(spin + (j / 5) * TAU);
      ctx.beginPath();
      ctx.ellipse(r * 0.82, 0, r * 0.56, r * 0.33, 0, 0, TAU);
      fillAlpha(ctx, cFlower, 0.95);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, TAU);
    fillAlpha(ctx, cAccent, 1);
    ctx.beginPath();
    ctx.arc(-r * 0.1, -r * 0.1, r * 0.15, 0, TAU);
    fillAlpha(ctx, cCore, 0.9);
    ctx.restore();
  }

  // 7) fruto (baya doble) en un costado
  {
    const u = 0.55;
    const d = u * total;
    if (d < sCut - 3 * w) {
      const at = pointOn(vis, arcs, total, d);
      const side = -1;
      const br = (3.1 - 1.3 * u) * w;
      const fx = at.x + at.nx * side * (br + 6 * w), fy = at.y + at.ny * side * (br + 6 * w);
      const pulse = reduced ? 0 : Math.sin(t * 0.0024 + 1.3) * 0.5 * w;
      dot(ctx, fx, fy, 3.2 * w, cAccent, 0.95);
      dot(ctx, fx - at.tx * 4.2 * w + at.nx * 1.6 * w, fy - at.ty * 4.2 * w + at.ny * 1.6 * w, 2.7 * w, cFlower, 0.95);
      dot(ctx, fx - 0.9 * w + pulse, fy - 1.1 * w, 1.0 * w, cCore, 0.85);
    }
  }

  // 8) polen flotante
  for (let k = 0; k < 6; k++) {
    const u = clamp(0.08 + k * 0.15 + (hmix(mb, seed, 0xd0 + k) - 0.5) * 0.07, 0, 1);
    const at = pointOn(vis, arcs, total, u * sCut);
    const sideoff = (hmix(mb, seed, 0xe0 + k) - 0.5) * 30 * w;
    const dx = reduced ? 0 : Math.sin(t * 0.0011 + k * 1.7) * 6 * w;
    const dy = reduced ? 0 : Math.cos(t * 0.0013 + k * 2.3) * 4.5 * w;
    const px = at.x + at.nx * sideoff + at.tx * dx + at.nx * dy;
    const py = at.y + at.ny * sideoff + at.ty * dx + at.ny * dy;
    const tw = reduced ? 0.6 : 0.42 + 0.4 * Math.sin(t * 0.003 + k * 1.9);
    if (!reduced && k % 2 === 0) glowDot(ctx, px, py, (6 + 3 * hmix(mb, seed, 0xf0 + k)) * w, cCore, cPollen, clamp(tw * 0.7, 0.08, 0.8));
    dot(ctx, px, py, (1.0 + 0.7 * hmix(mb, seed, 0x100 + k)) * w, cPollen, clamp(tw, 0.12, 0.9));
  }

  // 9) punta viva o brote ceremonial
  const tip = vis[n - 1];
  const glowBoost = (emphasize ? 0.25 : 0) + 0.35 * celebrate;
  if (cut.done) {
    glowDot(ctx, b.x, b.y, (14 + 14 * celebrate + (emphasize ? 8 : 0)) * w, cCore, cStemHi, clamp(0.5 + glowBoost + (reduced ? 0 : 0.08 * Math.sin(t * 0.004)), 0, 1));
    dot(ctx, b.x, b.y, 2.4 * w, cCore, 0.9);
  } else {
    const gp = reduced ? 0.72 : 0.72 + 0.16 * Math.sin(t * 0.006 + mixAB(mb, mb ? mb.seedA : 0, seed));
    glowDot(ctx, tip.x, tip.y, (10 + 4 * celebrate) * w, cCore, cStemHi, clamp(gp + glowBoost, 0, 1));
    dot(ctx, tip.x, tip.y, 2.6 * w, cCore, 0.95);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- NEON (luz viva)

function drawNeon(o: BranchDrawOptions, seed: number, p: number, w: number, t: number, windScale: number, reduced: boolean, celebrate: number, emphasize: boolean): void {
  const ctx = o.ctx, a = o.a, b = o.b, theme = o.theme;
  const cGlow = tcol(theme, "energyGlow", "#4fe3d0");
  const cTail = tcol(theme, "energyTail", cGlow);
  const cCore = tcol(theme, "energyCore", "#ffffff");
  const cAccent = tcol(theme, "accent", cGlow);
  const cSpark = tcol(theme, "spark", cCore);
  const useGlow = !reduced;

  const mb = blendOf(o);
  const pts = curveOf(o, seed, "neon");
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  swayInPlace(pts, Math.min(5, len * 0.012 + 1) * w, t, hang(mb, seed, 0x9e01), windScale, reduced);
  const fullTotal = fullPolylineLen(pts);
  const cut = cutPolyline(pts, p);
  const vis = cut.pts, arcs = cut.arcs, total = cut.total, n = vis.length, sCut = cut.sCut;
  if (n < 2) return;
  const seedPh = hang(mb, seed, 0x0e0e);
  const beat = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.004 + seedPh);
  const intensity = 1 + (emphasize ? 0.4 : 0) + celebrate * 0.6;
  const strobe = useGlow && (emphasize || celebrate > 0.02) ? 0.5 + 0.5 * Math.sin(t * 0.011 + mixAB(mb, mb ? mb.seedA % 7 : 0, seed % 7)) : 0;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (useGlow) ctx.globalCompositeOperation = "lighter";
  const gtNeon = o.growthTaper ?? null;
  const strokeHalo = (pts: Pt[], color: string | CanvasGradient, alpha: number, width: number): void => {
    if (gtNeon) strokePolylineTapered(ctx, pts, color, width, gtNeon, { alpha, totalLength: fullTotal, roundCap: true });
    else {
      traceSmooth(ctx, pts);
      if (typeof color === "string") strokeAlpha(ctx, color, alpha, width);
      else {
        const ga = fin(ctx.globalAlpha as unknown, 1);
        ctx.globalAlpha = ga * clamp(fin(alpha, 1), 0, 1);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.2, fin(width, 1));
        ctx.stroke();
        ctx.globalAlpha = ga;
      }
    }
  };

  // 1) fibras (3): la central recta y dos satélite ondulantes
  const fibers: Pt[][] = [];
  for (let k = -1; k <= 1; k++) {
    const arr: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const u = clamp(arcs[i] / total, 0, 1);
      const fr = frameAt(vis, i);
      const env = 0.15 + 0.85 * Math.sin(Math.PI * Math.min(1, u * 1.12));
      const wob = k === 0 ? 0 : Math.sin(u * (9 + (k + 1) * 2.2) + seedPh + k * 2.1 + (reduced ? 0 : t * 0.0026 * (k === 1 ? 1 : -1))) * (1.7 + 0.9 * Math.sin(Math.PI * u)) * w;
      const off = (k === 0 ? 0 : k * 2.3 * w * env) + wob;
      arr.push({ x: fin(vis[i].x + fr.nx * off, vis[i].x), y: fin(vis[i].y + fr.ny * off, vis[i].y) });
    }
    fibers.push(arr);
  }
  // 2) halos (sólo sin reduced)
  if (useGlow) {
    for (let f = 0; f < 3; f++) {
      strokeHalo(fibers[f], cGlow, clamp(0.11 * intensity + 0.05 * strobe, 0, 1), 15 * w);
      strokeHalo(fibers[f], cGlow, clamp(0.2 * intensity + 0.06 * strobe, 0, 1), 7 * w);
    }
  }
  // 3) haces principales con degradado padre→hijo
  const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, cTail);
  grad.addColorStop(0.45, cGlow);
  grad.addColorStop(1, cAccent);
  for (let f = 0; f < 3; f++) {
    strokeHalo(fibers[f], grad, clamp(0.85 * Math.min(1.25, intensity), 0, 1), (f === 1 ? 3.6 : 2.2) * w);
  }
  // 4) núcleos blancos
  for (let f = 0; f < 3; f++) {
    strokeHalo(fibers[f], cCore, 0.95, (f === 1 ? 1.5 : 0.9) * w);
  }
  // 5) estrobo suave extra en énfasis/celebración
  if (useGlow && (emphasize || celebrate > 0.02)) {
    strokeHalo(fibers[1], cGlow, clamp(0.1 + 0.12 * strobe + 0.2 * celebrate, 0, 0.5), 26 * w);
  }

  // 6) pulsos de energía viajando del padre al hijo (con estela)
  const pulseN = 3;
  for (let j = 0; j < pulseN; j++) {
    const u = reduced ? 0.3 + j * 0.24 : fract(t / (2100 + j * 260) + j / pulseN + seedPh / TAU);
    const hd = clamp(u, 0.02, 0.995) * sCut;
    const tailLen = 22 * w;
    for (let q = 0; q < 4; q++) {
      const dq = hd - (1 - q / 3) * tailLen;
      if (dq < 0) continue;
      const at = pointOn(vis, arcs, total, dq);
      dot(ctx, at.x, at.y, (0.8 + 2.3 * (q / 3)) * w, cGlow, 0.16 + 0.56 * Math.pow(q / 3, 1.5));
    }
    const head = pointOn(vis, arcs, total, hd);
    if (useGlow) glowDot(ctx, head.x, head.y, 12 * w, cCore, cGlow, clamp(0.85 * intensity, 0, 1));
    dot(ctx, head.x, head.y, 2.7 * w, cCore, 0.98);
  }

  // 7) chispas y polvo de luz (lado/radio/posición mezclados A→B en morph)
  for (let k = 0; k < 6; k++) {
    const u = clamp(0.08 + 0.15 * k + (hmix(mb, seed, 0x900 + k * 7) - 0.5) * 0.08, 0, 1);
    const at = pointOn(vis, arcs, total, u * sCut);
    const side = hside(mb, seed, 0x910 + k * 7);
    const rad = (5 + 9 * hmix(mb, seed, 0x920 + k * 7)) * w;
    const ang = (reduced ? 0 : t * 0.0014 * (k % 2 === 0 ? 1 : -1)) + k * 1.3;
    const px = at.x + at.nx * side * rad + Math.cos(ang) * 2.6 * w;
    const py = at.y + at.ny * side * rad + Math.sin(ang) * 2.6 * w;
    const tw = reduced ? 0.55 : 0.4 + 0.45 * Math.sin(t * 0.0032 + k * 1.9 + seedPh);
    dot(ctx, px, py, (0.9 + 0.8 * hmix(mb, seed, 0x930 + k * 7)) * w, k % 3 === 0 ? cAccent : cSpark, clamp(tw, 0.1, 0.92));
  }

  // 8) punta viva / nodo de llegada
  const tip = vis[n - 1];
  const tx = cut.done ? b.x : tip.x, ty = cut.done ? b.y : tip.y;
  if (!cut.done) {
    if (useGlow) glowDot(ctx, tx, ty, 16 * w, cCore, cGlow, clamp(0.85 * intensity, 0, 1));
    dot(ctx, tx, ty, 3.0 * w, cCore, 0.96);
  } else {
    if (useGlow) {
      glowDot(ctx, tx, ty, (13 + 5 * beat) * w, cCore, cGlow, clamp((0.55 + 0.3 * beat + 0.2 * celebrate) * intensity, 0, 1));
      ctx.beginPath();
      ctx.arc(tx, ty, (8 + beat * 5 * (emphasize ? 1.6 : 1)) * w, 0, TAU);
      strokeAlpha(ctx, cAccent, clamp(0.4 + 0.25 * beat + 0.25 * celebrate, 0, 1), 1.6 * w);
    } else {
      ctx.beginPath();
      ctx.arc(tx, ty, 7.5 * w, 0, TAU);
      strokeAlpha(ctx, cAccent, 0.65, 1.6 * w);
    }
    dot(ctx, tx, ty, 2.6 * w, cCore, 0.97);
  }

  // 9) destello radial en énfasis/celebración (sin reduced)
  if (useGlow && (emphasize || celebrate > 0.02)) {
    const rays = 6;
    const rIn = 7 * w;
    const rOut = (15 + 9 * celebrate + 4 * strobe + (emphasize ? 4 : 0)) * w;
    ctx.beginPath();
    for (let j = 0; j < rays; j++) {
      const ang = t * 0.001 + (j / rays) * TAU;
      ctx.moveTo(tx + Math.cos(ang) * rIn, ty + Math.sin(ang) * rIn);
      ctx.lineTo(tx + Math.cos(ang) * rOut, ty + Math.sin(ang) * rOut);
    }
    strokeAlpha(ctx, cCore, clamp(0.5 + 0.4 * strobe, 0, 1), 1.3 * w);
    glowDot(ctx, tx, ty, (22 + 12 * celebrate) * w, cAccent, cGlow, clamp(0.18 + 0.25 * celebrate + 0.15 * strobe, 0, 0.7));
  }
  ctx.restore();
}

// ---------------------------------------------------------------- CRYSTAL (cristal, agua y cosmos)

function drawCrystal(o: BranchDrawOptions, seed: number, p: number, w: number, t: number, windScale: number, reduced: boolean, celebrate: number, emphasize: boolean): void {
  const ctx = o.ctx, a = o.a, b = o.b, theme = o.theme;
  const name = String(tcol(theme, "name", "") || "").toLowerCase();
  let tint = "#7df0ff", fa = "#9be7ff", fg = "#56d8ff", fs = "#eaffff";
  if (name === "tormenta" || name === "abisal" || name === "neon") { tint = "#2f8cff"; fa = "#7fc8ff"; fg = "#35e6ff"; }
  else if (name === "bosque" || name === "espectro") { tint = "#5fe07a"; fa = "#a8ef7a"; fg = "#5ff0b0"; }
  else if (name === "plasma" || name === "solaris") { tint = "#ff9a5a"; fa = "#ffcf9a"; fg = "#ffb25a"; }
  else if (name === "nebulosa" || name === "prisma" || name === "aurora") { tint = "#b08cff"; fa = "#c8b4ff"; fg = "#8ae8ff"; }
  const cA = tcol(theme, "accent", fa);
  const cG = tcol(theme, "energyGlow", fg);
  const cS = tcol(theme, "spark", fs);
  const cCore = tcol(theme, "energyCore", "#ffffff");
  const cDeep = trunkCol(theme, "deep", "#081420");

  const mb = blendOf(o);
  const pts = curveOf(o, seed, "crystal");
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  swayInPlace(pts, Math.min(4, len * 0.008 + 0.8) * w, t, hang(mb, seed, 0xc0de), windScale, reduced);
  const fullTotal = fullPolylineLen(pts);
  const cut = cutPolyline(pts, p);
  const vis = cut.pts, arcs = cut.arcs, total = cut.total, n = vis.length, sCut = cut.sCut;
  if (n < 2) return;
  const seedPh = hang(mb, seed, 0xcafe);

  const gtCrystal = o.growthTaper ?? null;
  const halfAt = (u: number, uG: number = u): number => {
    const uu = clamp(u, 0, 1);
    const taper = Math.pow(uu, 1.12);
    const bulge = 1 + 0.38 * Math.sin(Math.PI * Math.min(1, uu * 1.08));
    let h = w * (5.2 + (2.3 - 5.2) * taper) * bulge;
    if (gtCrystal) {
      const ug = clamp(uG, 0, 1);
      h = Math.max((gtCrystal.minPx ?? GROWTH_TAPER_MIN_PX) / 2, h * growthWidthMul(ug, gtCrystal.level, gtCrystal.floor ?? GROWTH_TAPER_FLOOR));
    }
    return h;
  };
  const frs: { tx: number; ty: number; nx: number; ny: number }[] = [];
  for (let i = 0; i < n; i++) frs.push(frameAt(vis, i));
  const hArr: number[] = [];
  for (let i = 0; i < n; i++) {
    hArr.push(halfAt(arcs[i] / total, fullTotal > 1e-6 ? arcs[i] / fullTotal : arcs[i] / total) * (1 + (hmix(mb, seed, 0x51 + i * 13) - 0.5) * 0.22));
  }
  const edgeL = (i: number): Pt => ({ x: vis[i].x + frs[i].nx * hArr[i], y: vis[i].y + frs[i].ny * hArr[i] });
  const edgeR = (i: number): Pt => ({ x: vis[i].x - frs[i].nx * hArr[i], y: vis[i].y - frs[i].ny * hArr[i] });

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // 1) facetas prismáticas
  const F = Math.round(clamp(n - 1, 1, 7));
  for (let f = 0; f < F; f++) {
    const i0 = Math.round((f * (n - 1)) / F);
    const i1 = Math.round(((f + 1) * (n - 1)) / F);
    if (i1 <= i0) continue;
    const L0 = edgeL(i0), L1 = edgeL(i1), R0 = edgeR(i0), R1 = edgeR(i1);
    const mid: Pt = { x: (vis[i0].x + vis[i1].x) * 0.5, y: (vis[i0].y + vis[i1].y) * 0.5 };
    const mx = (L0.x + L1.x + R0.x + R1.x) * 0.25, my = (L0.y + L1.y + R0.y + R1.y) * 0.25;
    const quad: Pt[] = [L0, L1, { x: R1.x, y: R1.y }, R0];
    trace(ctx, quad, true);
    const fg0 = ctx.createLinearGradient(mx, my, (L0.x + L1.x - R0.x - R1.x) * 0.5 + mx, (L0.y + L1.y - R0.y - R1.y) * 0.5 + my);
    const bright = 0.62 + 0.38 * hmix(mb, seed, 0x700 + f * 37);
    fg0.addColorStop(0, withAlpha(cDeep, 0.68 * bright));
    fg0.addColorStop(0.28, withAlpha(tint, 0.5 * bright));
    fg0.addColorStop(0.5, withAlpha(cA, 0.46 * bright));
    fg0.addColorStop(0.74, withAlpha(cG, 0.44 * bright));
    fg0.addColorStop(1, withAlpha(cDeep, 0.72 * bright));
    ctx.fillStyle = fg0;
    ctx.fill();
    // arista/reflejo interno de la faceta (cresta del prisma): el lado cruza por 0 en morph
    const side = hsidePos(mb, seed, 0x710 + f * 37);
    ctx.beginPath();
    ctx.moveTo(lerp(L0.x, R0.x, 0.5 + side * 0.2), lerp(L0.y, R0.y, 0.5 + side * 0.2));
    ctx.lineTo(mid.x + frs[Math.round((i0 + i1) / 2)].nx * side * hArr[Math.round((i0 + i1) / 2)] * 0.42, mid.y + frs[Math.round((i0 + i1) / 2)].ny * side * hArr[Math.round((i0 + i1) / 2)] * 0.42);
    ctx.lineTo(lerp(L1.x, R1.x, 0.5 + side * 0.2), lerp(L1.y, R1.y, 0.5 + side * 0.2));
    strokeAlpha(ctx, cS, 0.5 * bright + 0.2 * celebrate, 1.05 * w);
    trace(ctx, quad, true);
    strokeAlpha(ctx, cCore, 0.38 + 0.22 * bright, 1.1 * w);
  }

  // 2) aristas exteriores luminosas
  const up: Pt[] = [], down: Pt[] = [];
  for (let i = 0; i < n; i++) { up.push(edgeL(i)); down.push(edgeR(i)); }
  traceSmooth(ctx, up);
  strokeAlpha(ctx, cG, 0.85, 1.9 * w);
  traceSmooth(ctx, up);
  strokeAlpha(ctx, cCore, 0.55, 0.8 * w);
  traceSmooth(ctx, down);
  strokeAlpha(ctx, cG, 0.85, 1.9 * w);
  traceSmooth(ctx, down);
  strokeAlpha(ctx, cCore, 0.55, 0.8 * w);

  // 3) reflejos blancos oblicuos
  for (let k = 0; k < 3; k++) {
    const i0 = Math.round(((k * 2 + 1) * (n - 1)) / 7);
    const i1 = Math.min(n - 1, Math.round(((k * 2 + 2) * (n - 1)) / 7));
    if (i1 <= i0) continue;
    const pa = { x: lerp(vis[i0].x, edgeL(i0).x, 0.2), y: lerp(vis[i0].y, edgeL(i0).y, 0.2) };
    const pb = { x: lerp(vis[i1].x, edgeL(i1).x, 0.42), y: lerp(vis[i1].y, edgeL(i1).y, 0.42) };
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    strokeAlpha(ctx, cCore, 0.48, 1.5 * w);
  }

  // 4) destellos que recorren las facetas
  const glintN = emphasize ? 3 : 2;
  for (let k = 0; k < glintN; k++) {
    const u = reduced ? 0.3 + 0.36 * k : fract(t / (2300 + k * 300) + k / glintN + seedPh / TAU);
    const at = pointOn(vis, arcs, total, clamp(u, 0.02, 0.98) * sCut);
    const hM = halfAt(clamp(arcs[clamp(at.i, 0, n - 1)] / total, 0, 1));
    const side = k % 2 === 0 ? -1 : 1;
    const px = at.x + at.nx * side * hM * 0.3, py = at.y + at.ny * side * hM * 0.3;
    const ro = (8 + 4 * (emphasize ? 1 : 0) + 8 * celebrate + (reduced ? 0 : 1.5 * Math.sin(t * 0.006 + k))) * w;
    const rot = reduced ? 0 : t * 0.0007;
    ctx.beginPath();
    for (let r = 0; r < 4; r++) {
      const ang = rot + (r / 4) * TAU;
      ctx.moveTo(px + Math.cos(ang) * ro * 0.16, py + Math.sin(ang) * ro * 0.16);
      ctx.lineTo(px + Math.cos(ang) * ro, py + Math.sin(ang) * ro);
    }
    strokeAlpha(ctx, cCore, 0.88, 1.5 * w);
    if (!reduced) glowDot(ctx, px, py, ro * 1.5, cCore, cS, clamp(0.5 + 0.3 * celebrate, 0, 1));
    dot(ctx, px, py, 1.7 * w, cCore, 0.95);
  }

  // 5) escarcha, burbujas y estrellitas orbitando
  for (let k = 0; k < 7; k++) {
    const u = clamp(0.1 + k * 0.125 + (hmix(mb, seed, 0xa10 + k) - 0.5) * 0.05, 0, 1);
    const at = pointOn(vis, arcs, total, u * sCut);
    const hM = halfAt(u);
    const orbitR = hM + (4.5 + 4.5 * hmix(mb, seed, 0xa20 + k)) * w;
    const ang = hang(mb, seed, 0xa30 + k) + (reduced ? 0 : t * 0.0016 * (k % 2 === 0 ? 1 : -1) * windScale);
    const ox = at.x + Math.cos(ang) * orbitR, oy = at.y + Math.sin(ang) * orbitR * 0.9;
    const rr = (1.1 + 1.2 * hmix(mb, seed, 0xa40 + k)) * w;
    if (k % 3 === 0) {
      ctx.beginPath();
      ctx.ellipse(ox, oy, rr * 1.5, rr * 1.5, 0, 0, TAU);
      fillAlpha(ctx, cG, 0.22);
      strokeAlpha(ctx, cCore, 0.62, 1.0);
    } else if (k % 3 === 1) {
      ctx.beginPath();
      for (let r = 0; r < 4; r++) {
        const a2 = (r / 4) * TAU + ang * 0.5;
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.cos(a2) * rr * 2.2, oy + Math.sin(a2) * rr * 2.2);
      }
      strokeAlpha(ctx, cCore, 0.78, 1.0);
    } else {
      dot(ctx, ox, oy, rr, cS, 0.8);
    }
  }

  // 6) punta: brote de cristal (si está completa) o destello de corte
  const tip = vis[n - 1];
  const glowAmt = 0.25 + 0.35 * celebrate + (emphasize ? 0.2 : 0);
  if (cut.done) {
    const fr = frs[n - 1];
    const shard: Pt[] = [
      { x: b.x - fr.tx * 2 * w, y: b.y - fr.ty * 2 * w },
      { x: b.x + fr.tx * 11 * w + fr.nx * 4.2 * w, y: b.y + fr.ty * 11 * w + fr.ny * 4.2 * w },
      { x: b.x + fr.tx * 16 * w, y: b.y + fr.ty * 16 * w },
      { x: b.x + fr.tx * 11 * w - fr.nx * 4.2 * w, y: b.y + fr.ty * 11 * w - fr.ny * 4.2 * w },
    ];
    trace(ctx, shard, true);
    const bg = ctx.createLinearGradient(b.x, b.y, b.x + fr.tx * 16 * w, b.y + fr.ty * 16 * w);
    bg.addColorStop(0, withAlpha(cS, 0.85));
    bg.addColorStop(0.5, withAlpha(cA, 0.8));
    bg.addColorStop(1, withAlpha(cG, 0.55));
    ctx.fillStyle = bg;
    ctx.fill();
    strokeAlpha(ctx, cCore, 0.8, 1.2 * w);
    if (!reduced) glowDot(ctx, b.x + fr.tx * 5 * w, b.y + fr.ty * 5 * w, (16 + 10 * celebrate) * w, cCore, cS, clamp(0.5 + glowAmt + (reduced ? 0 : 0.12 * Math.sin(t * 0.004 + mixAB(mb, mb ? mb.seedA : 0, seed))), 0, 1));
    dot(ctx, b.x + fr.tx * 5 * w, b.y + fr.ty * 5 * w, 2.0 * w, cCore, 0.95);
  } else {
    if (!reduced) glowDot(ctx, tip.x, tip.y, (12 + 6 * celebrate) * w, cCore, cS, clamp(0.7 + glowAmt, 0, 1));
    dot(ctx, tip.x, tip.y, 2.8 * w, cS, 0.95);
  }

  // 7) celebración / énfasis: halo prismático
  if (emphasize || celebrate > 0.02) {
    const hx = cut.done ? b.x : tip.x, hy = cut.done ? b.y : tip.y;
    const r = (24 + 16 * celebrate + (emphasize ? 8 : 0)) * w;
    if (!reduced) glowDot(ctx, hx, hy, r, cCore, cA, clamp(0.22 + 0.3 * celebrate + (emphasize ? 0.14 : 0), 0, 0.7));
    else dot(ctx, hx, hy, r * 0.3, cA, 0.35);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- API principal

/** Curva de la rama: la explícita (`opts.path`) o la generada por seed+familia. */
function curveOf(o: BranchDrawOptions, seed: number, family: BranchFamily): Pt[] {
  const ext = o.path;
  if (ext && ext.length >= 2) {
    const out: Pt[] = [];
    for (let i = 0; i < ext.length; i++) {
      const q = ext[i];
      out.push({ x: fin(q?.x, 0), y: fin(q?.y, 0) });
    }
    return out;
  }
  return buildCurve(o.a, o.b, seed, family);
}

export function drawBranchFamily(family: BranchFamily, opts: BranchDrawOptions): void {
  if (!opts || !opts.ctx) return;
  const p = clamp(fin(opts.progress, 1), 0, 1);
  if (p <= 0.003) return;
  const ctx = opts.ctx;
  const seed = (Math.floor(fin(opts.seed, 1)) >>> 0) || 1;
  const w = clamp(fin(opts.widthScale ?? 1, 1), 0.1, 8);
  const windScale = clamp(fin(opts.windScale ?? 1, 1), 0, 5);
  const reduced = !!opts.reduced;
  const t = reduced ? 0 : fin(opts.timeMs, 0);
  const celebrate = clamp(fin(opts.celebrate ?? 0, 0), 0, 1);
  const emphasize = !!opts.emphasize;
  const theme = (opts.theme ?? {}) as EnramadaTheme;
  const a = { x: fin(opts.a?.x, 0), y: fin(opts.a?.y, 0) };
  const b = { x: fin(opts.b?.x, 0), y: fin(opts.b?.y, 0) };
  const o: BranchDrawOptions = { ...opts, ctx, a, b, theme };
  ctx.save();
  try {
    if (family === "liana") drawLiana(o, seed, p, w, t, windScale, reduced, celebrate, emphasize);
    else if (family === "neon") drawNeon(o, seed, p, w, t, windScale, reduced, celebrate, emphasize);
    else if (family === "crystal") drawCrystal(o, seed, p, w, t, windScale, reduced, celebrate, emphasize);
    else drawBark(o, seed, p, w, t, windScale, reduced, celebrate, emphasize);
  } finally {
    ctx.restore();
  }
}
