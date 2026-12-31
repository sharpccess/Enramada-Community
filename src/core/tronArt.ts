/**
 * Tropikal Enramada — ARTE TRON (Canvas 2D puro, determinista, sin libs).
 * Módulo NUEVO e independiente del renderer; piezas listas para integrar:
 *   - drawTronGridBackdrop — fondo «Rejilla»: horizonte en perspectiva (y≈0.58h)
 *     con resplandor cian, rejilla que avanza hacia el espectador, líneas/pulso
 *     ámbar, chispas mínimas y viñeta. Sutil: alpha de luz ≤ 0.35.
 *   - drawLightTrail       — nexo «Estela de luz»: cinta tipo moto de luz (cuerpo
 *     cian, núcleo hielo, halo ancho aditivo, segundo filo ámbar, circuito).
 *   - drawLightDiscNode    — estilo de nodo «Disco de luz»: placa oscura
 *     achaflanada con bisel, rejilla tenue y aro de neón (3 pasadas).
 *   - drawTronSweep        — barrido scanline + mini-rejilla para Presentar.
 * Sin ctx.filter ni shadowBlur (caros): sólo gradientes, `lighter` y trazos.
 * Validan entradas (NaN/Infinity, rects inválidos), son deterministas y
 * respetan `reduced` (sin movimiento).
 */
import { mulberry32 } from "./organicTrunk";
import { growthWidthMul, GROWTH_TAPER_FLOOR, type GrowthTaperSpec } from "./growth";

export interface TronRgb { r: number; g: number; b: number }
export interface TronPoint { x: number; y: number }
export interface TronFrame { tx: number; ty: number; nx: number; ny: number }

export const TRON_CYAN = "#22f5ff"; export const TRON_AMBER = "#ff9e2c";
export const TRON_ICE = "#eafcff"; export const TRON_BLACK = "#02040a";
/** Presupuesto máximo de marcas (stamps) de `drawLightTrail` por llamada. */
export const TRON_TRAIL_MAX_STAMPS = 120;

const TAU = Math.PI * 2;
const TRON_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// ---------------------------------------------------------------- utilidades puras

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const fract = (v: number): number => v - Math.floor(v);

/** Número finito o `fallback` (cualquier otro tipo/NaN/±Infinity). */
export function tronFiniteNumber(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
const fin = tronFiniteNumber;
const safeColor = (v: unknown, fb: string): string => (typeof v === "string" && v.trim().length > 0 ? v.trim() : fb);
/** Normaliza tiempos grandes para que las animaciones ciclen sin perder precisión. */
function wrapTime(t: number): number { const m = 3600000; return ((t % m) + m) % m; }

/** #rgb/#rrggbb → {r,g,b} (null si no es hex válido). */
export function tronRgb(hex: string): TronRgb | null {
  const m = typeof hex === "string" ? /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim()) : null;
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map((ch) => ch + ch).join("") : m[1];
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Añade alfa (0..1, saneada) a un color hex/rgb/rgba; si no se reconoce lo devuelve tal cual. */
export function tronAlpha(color: string, alpha: number): string {
  const a = clamp(fin(alpha, 1), 0, 1).toFixed(3), c = safeColor(color, TRON_ICE), rgb = tronRgb(c);
  if (rgb) return `rgba(${rgb.r},${rgb.g},${rgb.b},${a})`;
  const low = c.toLowerCase();
  if (low.startsWith("rgb(")) return `rgba(${c.slice(c.indexOf("(") + 1, c.lastIndexOf(")"))},${a})`;
  if (low.startsWith("rgba(")) { const i = c.lastIndexOf(","); if (i > 0) return `${c.slice(0, i)},${a})`; }
  return c;
}

/** Hash entero → [0,1) determinista; `hk` lo deriva de (seed, k). */
function h01(n: number): number {
  let h = (Math.floor(fin(n, 0)) | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const hk = (seed: number, k: number): number => h01(((seed | 0) ^ Math.imul(k | 0, 0x9e3779b1)) | 0);

/**
 * Recorte de polilínea a `progress` 0..1 (por longitud de arco). Puntos no
 * finitos se descartan; <2 válidos o progress ≤ 0 → []; progress no finito
 * o ≥ 0.999 → polilínea completa saneada.
 */
export function tronCutPolyline(pts: readonly TronPoint[], progress: number): TronPoint[] {
  if (!Array.isArray(pts) || pts.length < 2) return [];
  const clean: TronPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i] as TronPoint | null | undefined;
    if (q && typeof q.x === "number" && typeof q.y === "number" && Number.isFinite(q.x) && Number.isFinite(q.y)) clean.push({ x: q.x, y: q.y });
  }
  if (clean.length < 2) return [];
  const p = clamp(fin(progress, 1), 0, 1);
  if (p <= 0) return [];
  if (p >= 0.999) return clean;
  const arcs: number[] = [0];
  for (let i = 1; i < clean.length; i++) arcs.push(arcs[i - 1] + Math.hypot(clean[i].x - clean[i - 1].x, clean[i].y - clean[i - 1].y));
  const total = arcs[arcs.length - 1];
  if (!(total > 1e-6)) return [{ ...clean[0] }, { ...clean[0] }];
  const sCut = p * total, out: TronPoint[] = [clean[0]];
  for (let i = 1; i < clean.length; i++) {
    if (arcs[i] <= sCut) { out.push(clean[i]); continue; }
    const seg = Math.max(1e-6, arcs[i] - arcs[i - 1]), f = clamp((sCut - arcs[i - 1]) / seg, 0, 1);
    out.push({ x: fin(lerp(clean[i - 1].x, clean[i].x, f), clean[i - 1].x), y: fin(lerp(clean[i - 1].y, clean[i].y, f), clean[i - 1].y) });
    break;
  }
  if (out.length < 2) out.push({ ...out[0] });
  return out;
}

// ---------------------------------------------------------------- primitivas de dibujo

/** Marco local (tangente/normal) en el vértice i de una polilínea. */
function frameOf(pts: readonly TronPoint[], i: number): TronFrame {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  let tx = b.x - a.x, ty = b.y - a.y;
  const m = Math.hypot(tx, ty);
  if (m < 1e-6) { tx = 1; ty = 0; } else { tx /= m; ty /= m; }
  return { tx, ty, nx: -ty, ny: tx };
}
function traceSmooth(ctx: CanvasRenderingContext2D, pts: readonly TronPoint[]): void {
  const n = pts.length;
  if (!n) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  if (n === 1) return;
  if (n === 2) { ctx.lineTo(pts[1].x, pts[1].y); return; }
  for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) * 0.5, (pts[i].y + pts[i + 1].y) * 0.5);
  ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
}
function tracePoly(ctx: CanvasRenderingContext2D, pts: readonly TronPoint[], close: boolean): void {
  if (!pts.length) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
}
/** Polígono achaflanado (octógono con esquinas cortadas) como trazado. */
function chamferPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number): void {
  const cc = clamp(fin(c, 0), 0, Math.max(0, Math.min(w, h) * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + cc, y); ctx.lineTo(x + w - cc, y); ctx.lineTo(x + w, y + cc); ctx.lineTo(x + w, y + h - cc);
  ctx.lineTo(x + w - cc, y + h); ctx.lineTo(x + cc, y + h); ctx.lineTo(x, y + h - cc); ctx.lineTo(x, y + cc);
  ctx.closePath();
}

/** Traza/rellena con el alpha actual (multiplicativo, restaurado al terminar). */
function strokeA(ctx: CanvasRenderingContext2D, color: string, alpha: number, width: number): void {
  const a = clamp(fin(alpha, 1), 0, 1); if (a <= 0.002) return;
  const ga = fin(ctx.globalAlpha, 1);
  ctx.globalAlpha = ga * a; ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.2, fin(width, 1)); ctx.stroke();
  ctx.globalAlpha = ga;
}
function fillA(ctx: CanvasRenderingContext2D, color: string | CanvasGradient, alpha: number): void {
  const a = clamp(fin(alpha, 1), 0, 1); if (a <= 0.002) return;
  const ga = fin(ctx.globalAlpha, 1);
  ctx.globalAlpha = ga * a; ctx.fillStyle = color; ctx.fill();
  ctx.globalAlpha = ga;
}
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
  const a = clamp(fin(alpha, 1), 0, 1); if (a <= 0.004) return;
  const ga = fin(ctx.globalAlpha, 1);
  ctx.globalAlpha = ga * a; ctx.fillStyle = color; ctx.beginPath();
  ctx.arc(fin(x, 0), fin(y, 0), clamp(fin(r, 1), 0.05, 600), 0, TAU); ctx.fill();
  ctx.globalAlpha = ga;
}
/** Halo radial con núcleo `core` y borde `glow` (gradiente, sin shadowBlur). */
function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, core: string, glow: string, alpha = 1): void {
  const a = clamp(fin(alpha, 1), 0, 1), rr = clamp(fin(r, 0), 0, 600);
  if (a <= 0.004 || rr <= 0.3) return;
  const px = fin(x, 0), py = fin(y, 0), g = ctx.createRadialGradient(px, py, 0, px, py, rr);
  g.addColorStop(0, tronAlpha(core, a)); g.addColorStop(0.38, tronAlpha(glow, a * 0.55)); g.addColorStop(1, tronAlpha(glow, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
}

/** Punto sobre la polilínea a distancia de arco `d` (con marco local). */
function pointAt(pts: readonly TronPoint[], arcs: readonly number[], d: number): { x: number; y: number; fr: TronFrame; i: number } {
  const n = pts.length, dd = clamp(fin(d, 0), 0, arcs[n - 1]);
  let i = 1;
  while (i < n - 1 && arcs[i] < dd) i++;
  const span = arcs[i] - arcs[i - 1], f = span > 1e-6 ? clamp((dd - arcs[i - 1]) / span, 0, 1) : 0;
  return { x: lerp(pts[i - 1].x, pts[i].x, f), y: lerp(pts[i - 1].y, pts[i].y, f), fr: frameOf(pts, i), i };
}

// ---------------------------------------------------------------- 1) fondo «Rejilla»
export interface TronBackdropOptions { reduced?: boolean; accent?: string; accent2?: string; intensity?: number }

/**
 * Fondo TRON: degradado negro azulado, horizonte en y≈0.58h con resplandor cian,
 * rejilla en perspectiva que avanza hacia el espectador (loop determinista por
 * `timeMs`), sendas líneas ámbar + pulso lejano, chispas mínimas y viñeta.
 * Alpha de luz ≤ 0.35 (a intensidad 1); `reduced` deja un fotograma fijo.
 */
export function drawTronGridBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, timeMs: number, opts?: TronBackdropOptions): void {
  if (!ctx) return;
  const W = fin(w, 0), H = fin(h, 0);
  if (!(W > 4 && H > 4)) return;
  const reduced = !!opts?.reduced, acc = safeColor(opts?.accent, TRON_CYAN), acc2 = safeColor(opts?.accent2, TRON_AMBER);
  const I = clamp(fin(opts?.intensity, 1), 0, 1.35), t = reduced ? 0 : wrapTime(fin(timeMs, 0));
  const hy = H * 0.58, vx = W * 0.5;

  ctx.save();
  // 1) fondo negro azulado
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, TRON_BLACK); bg.addColorStop(0.58, "#030812"); bg.addColorStop(1, "#02050c");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  if (I > 0.01) {
    // 2) resplandor del horizonte (elipse radial aditiva centrada en el punto de fuga)
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.translate(vx, hy); ctx.scale(1, 0.34);
    const R = Math.max(W * 0.58, H * 0.42), hg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    hg.addColorStop(0, tronAlpha(acc, 0.21 * I)); hg.addColorStop(0.35, tronAlpha(acc, 0.1 * I));
    hg.addColorStop(0.72, tronAlpha(acc, 0.032 * I)); hg.addColorStop(1, tronAlpha(acc, 0));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.restore();

    // 3) rejilla en perspectiva (aditiva, contenida) + línea de horizonte
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const NV = 10, spread = W * 1.08;
    for (let i = -NV; i <= NV; i++) {
      const k = i / NV, bx = vx + k * spread, tx = vx + k * W * 0.055, amber = i === 3, col = amber ? acc2 : acc;
      const edge = 0.5 + 0.5 * (1 - Math.abs(k)), vg = ctx.createLinearGradient(tx, hy, bx, H);
      vg.addColorStop(0, tronAlpha(col, 0)); vg.addColorStop(0.22, tronAlpha(col, 0.04 * I * edge));
      vg.addColorStop(1, tronAlpha(col, (amber ? 0.16 : 0.21) * I * edge));
      ctx.strokeStyle = vg; ctx.lineWidth = amber ? 1.3 : 1.05;
      ctx.beginPath(); ctx.moveTo(tx, hy); ctx.lineTo(bx, H + 1); ctx.stroke();
    }
    const NH = 11, off = reduced ? 0 : fract(t * 0.000075);
    for (let j = 0; j < NH; j++) {
      const u = fract((j + 1) / NH + off), y = hy + (H - hy) * Math.pow(u, 2.15), inFade = Math.min(1, u / 0.08);
      const amberLine = j === 2, col = amberLine ? acc2 : acc;
      const a = (amberLine ? 0.17 : 0.25) * (0.2 + 0.8 * u) * inFade * I;
      if (a <= 0.004) continue;
      const lg = ctx.createLinearGradient(0, 0, W, 0);
      lg.addColorStop(0, tronAlpha(col, 0)); lg.addColorStop(0.16, tronAlpha(col, a * 0.5)); lg.addColorStop(0.5, tronAlpha(col, a));
      lg.addColorStop(0.84, tronAlpha(col, a * 0.5)); lg.addColorStop(1, tronAlpha(col, 0));
      ctx.strokeStyle = lg; ctx.lineWidth = 1 + 0.5 * u;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    const hl = ctx.createLinearGradient(0, 0, W, 0);
    hl.addColorStop(0, tronAlpha(acc, 0)); hl.addColorStop(0.2, tronAlpha(acc, 0.08 * I)); hl.addColorStop(0.5, tronAlpha(acc, 0.25 * I));
    hl.addColorStop(0.8, tronAlpha(acc, 0.08 * I)); hl.addColorStop(1, tronAlpha(acc, 0));
    ctx.strokeStyle = hl; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(W, hy); ctx.stroke();

    // 4) pulso lejano ámbar sobre el horizonte + 5) chispas digitales mínimas
    const pu = reduced ? 0.64 : fract(t * 0.000045 + 0.18), px = W * (0.1 + 0.8 * pu);
    glowDot(ctx, px, hy, Math.min(W * 0.16, 150), TRON_ICE, acc2, 0.16 * I);
    dot(ctx, px, hy, 1.4, acc2, 0.25 * I);
    const rnd = mulberry32(0x7a0e11), span = H + 24;
    ctx.save();
    for (let k = 0; k < 14; k++) {
      const bxp = rnd(), byp = rnd(), sp = 0.4 + rnd() * 1.1, ph = rnd() * TAU, sz = 1 + Math.floor(rnd() * 2);
      const rise = reduced ? byp * H : (((byp * span - t * 0.000016 * sp * H) % span) + span) % span;
      const y = rise - 12, x = clamp(bxp * W + (reduced ? 0 : Math.sin(t * 0.0008 * sp + ph) * 6), 0, W);
      const tw = reduced ? 0.6 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.0022 * sp + ph));
      ctx.globalAlpha = clamp((0.1 + 0.17 * tw) * I, 0, 0.28);
      ctx.fillStyle = k % 4 === 0 ? acc2 : k % 3 === 0 ? TRON_ICE : acc;
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.restore(); ctx.restore();
  }

  // 6) viñeta sutil (elipse en espacio normalizado)
  ctx.save(); ctx.translate(vx, H * 0.5); ctx.scale(W * 0.5, H * 0.5);  const vg2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  vg2.addColorStop(0, "rgba(0,0,0,0)"); vg2.addColorStop(0.55, "rgba(0,0,0,0)"); vg2.addColorStop(0.82, "rgba(0,0,0,0.2)"); vg2.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vg2; ctx.fillRect(-1.5, -1.5, 3, 3); ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------- 2) nexo «Estela de luz»
export interface TronThemeLike { accent?: string; accent2?: string }
export interface TronTrailOptions {
  widthScale?: number;
  reduced?: boolean;
  celebrate?: number;
  seed?: number;
  /** Taper de crecimiento A10 (ausente = dibujo clásico). */
  taper?: GrowthTaperSpec | null;
}

/** Reduce la polilínea a lo sumo `maxN` vértices (muestreo uniforme por índice). */
function decimate(pts: readonly TronPoint[], maxN: number): TronPoint[] {
  if (pts.length <= maxN) return pts.map((q) => ({ x: q.x, y: q.y }));
  const out: TronPoint[] = [], step = (pts.length - 1) / (maxN - 1);
  for (let i = 0; i < maxN; i++) { const q = pts[Math.round(i * step)]; out.push({ x: q.x, y: q.y }); }
  return out;
}

/**
 * Estela de luz sobre `pts` recortada a `progress` 0..1: cinta aditiva con halo
 * ancho, cuerpo cian→hielo→ámbar, filos (cian izquierdo, ámbar derecho), núcleo
 * blanco hielo, dashes y costillas de circuito en movimiento, brillo pulsante en
 * la punta mientras crece y chispas mínimas. Determinista por `seed`; `reduced`
 * congela el movimiento. ~24 marcas (presupuesto 120).
 */
export function drawLightTrail(
  ctx: CanvasRenderingContext2D, pts: readonly TronPoint[], progress: number, timeMs: number,
  theme: TronThemeLike | null | undefined, opts?: TronTrailOptions,
): void {
  if (!ctx) return;
  const p = clamp(fin(progress, 1), 0, 1);
  if (p <= 0.003) return;
  const cut = decimate(tronCutPolyline(pts, p), 48), n = cut.length;
  if (n < 2) return;
  const arcs: number[] = [0];
  for (let i = 1; i < n; i++) arcs.push(arcs[i - 1] + Math.hypot(cut[i].x - cut[i - 1].x, cut[i].y - cut[i - 1].y));
  const total = arcs[n - 1];
  if (!(total > 0.5)) return;

  const acc = safeColor(theme?.accent, TRON_CYAN), acc2 = safeColor(theme?.accent2, TRON_AMBER);
  const w = clamp(fin(opts?.widthScale, 1), 0.25, 4), reduced = !!opts?.reduced;
  const celebrate = clamp(fin(opts?.celebrate, 0), 0, 1), seed = (Math.floor(fin(opts?.seed, 1)) >>> 0) || 1;
  const t = reduced ? 0 : wrapTime(fin(timeMs, 0)), phase = hk(seed, 0x7a11) * TAU;
  const beat = reduced ? 0.62 : 0.62 + 0.38 * Math.sin(t * 0.0065 + phase);
  const glowBoost = 1 + celebrate * 0.45, done = p >= 0.999;

  // geometría de la cinta: semiancho creciente hacia la punta (con taper A10
  // el u se mide sobre la polilínea completa para no saltar al crecer)
  let fullTotal = 0;
  for (let i = 1; i < pts.length; i++) fullTotal += Math.hypot(fin(pts[i].x, 0) - fin(pts[i - 1].x, 0), fin(pts[i].y, 0) - fin(pts[i - 1].y, 0));
  const taper = opts?.taper ?? null;
  const half: number[] = [], frs: TronFrame[] = [], left: TronPoint[] = [], right: TronPoint[] = [];
  for (let i = 0; i < n; i++) {
    const u = clamp(arcs[i] / total, 0, 1), fr = frameOf(cut, i);
    const uTaper = taper && fullTotal > 1e-6 ? clamp(arcs[i] / fullTotal, 0, 1) : u;
    let hw = w * (2.1 + 2.9 * Math.pow(u, 1.3));
    if (taper) hw = Math.max(0.25, hw * growthWidthMul(uTaper, taper.level, taper.floor ?? GROWTH_TAPER_FLOOR));
    half.push(hw); frs.push(fr);
    left.push({ x: cut[i].x + fr.nx * hw, y: cut[i].y + fr.ny * hw });
    right.push({ x: cut[i].x - fr.nx * hw, y: cut[i].y - fr.ny * hw });
  }
  const tip = cut[n - 1], tipFr = frs[n - 1], slide = reduced ? 0 : fract(t * 0.045);

  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.globalCompositeOperation = "lighter";

  // 1) halo ancho aditivo (contenido)
  traceSmooth(ctx, cut); strokeA(ctx, acc, clamp((reduced ? 0.07 : 0.095) * glowBoost, 0, 0.3), 17 * w);
  traceSmooth(ctx, cut); strokeA(ctx, acc, clamp((reduced ? 0.11 : 0.15) * glowBoost, 0, 0.34), 8.5 * w);

  // 2) cuerpo de la cinta (degradado transversal cian → hielo → ámbar)
  const m = n >> 1, body = ctx.createLinearGradient(left[m].x, left[m].y, right[m].x, right[m].y);
  body.addColorStop(0, tronAlpha(acc, 0.3)); body.addColorStop(0.3, tronAlpha(acc, 0.24)); body.addColorStop(0.5, tronAlpha(TRON_ICE, 0.42));
  body.addColorStop(0.7, tronAlpha(acc, 0.24)); body.addColorStop(1, tronAlpha(acc2, 0.26));
  tracePoly(ctx, left.concat(right.slice().reverse()), true);
  fillA(ctx, body, 1);

  // 3) líneas de velocidad / segmentos de circuito desplazándose hacia la punta
  const d1 = Math.max(4, 9 * w), g1 = Math.max(6, 13 * w), d2 = Math.max(2, 3 * w), g2 = Math.max(8, 12 * w);
  ctx.setLineDash([d1, g1]); ctx.lineDashOffset = fin(-slide * (d1 + g1), 0);
  traceSmooth(ctx, cut); strokeA(ctx, TRON_ICE, 0.56, 1.2 * w);
  ctx.setLineDash([d2, g2]); ctx.lineDashOffset = fin(-fract(slide + 0.37) * (d2 + g2), 0);
  traceSmooth(ctx, cut); strokeA(ctx, acc, 0.42, 3.4 * w);
  ctx.setLineDash([]); ctx.lineDashOffset = 0;

  // 4) costillas de circuito (marcas perpendiculares que avanzan por la cinta)
  for (let j = 0; j < 6; j++) {
    const u = reduced ? ((j + 0.5) / 6) * 0.86 + 0.07 : fract((j + 0.5) / 6 + slide * 0.5);
    const at = pointAt(cut, arcs, clamp(u, 0.02, 0.985) * total), hw = lerp(half[at.i - 1], half[at.i], 0.5) * 0.92;
    const amberRib = j % 3 === 2;
    ctx.beginPath(); ctx.moveTo(at.x + at.fr.nx * hw, at.y + at.fr.ny * hw); ctx.lineTo(at.x - at.fr.nx * hw, at.y - at.fr.ny * hw);
    strokeA(ctx, amberRib ? acc2 : TRON_ICE, amberRib ? 0.4 : 0.46, 1.15 * w);
  }

  // 5) filos: izquierdo cian, derecho ámbar (segundo filo) + 6) núcleo blanco hielo
  traceSmooth(ctx, left); strokeA(ctx, acc, 0.8, 1.9 * w);
  traceSmooth(ctx, left); strokeA(ctx, TRON_ICE, 0.42, 0.7 * w);
  traceSmooth(ctx, right); strokeA(ctx, acc2, 0.72, 1.55 * w);
  traceSmooth(ctx, right); strokeA(ctx, TRON_ICE, 0.3, 0.6 * w);
  traceSmooth(ctx, cut); strokeA(ctx, TRON_ICE, 0.88, 1.35 * w);

  // 7) punta: brillo pulsante mientras crece / remate cuando está completa
  if (!done) {
    glowDot(ctx, tip.x, tip.y, (14 + 6 * beat + 10 * celebrate) * w, TRON_ICE, acc, clamp(0.55 + 0.3 * beat + 0.15 * celebrate, 0, 0.95));
    dot(ctx, tip.x, tip.y, 2.5 * w, TRON_ICE, 0.95);
    const ext = half[n - 1] * 1.25;
    ctx.beginPath(); ctx.moveTo(tip.x - tipFr.nx * ext, tip.y - tipFr.ny * ext); ctx.lineTo(tip.x + tipFr.nx * ext, tip.y + tipFr.ny * ext);
    strokeA(ctx, TRON_ICE, 0.6, 1.3 * w);
  } else {
    glowDot(ctx, tip.x, tip.y, (9 + 3 * beat + 6 * celebrate) * w, TRON_ICE, acc, clamp(0.4 + 0.25 * beat + 0.2 * celebrate, 0, 0.8));
    dot(ctx, tip.x, tip.y, 1.9 * w, TRON_ICE, 0.9);
  }

  // 8) chispas digitales mínimas junto al recorrido (presupuesto acotado)
  const sparkN = Math.max(0, Math.min(reduced ? 3 : 5, TRON_TRAIL_MAX_STAMPS - 24));
  for (let k = 0; k < sparkN; k++) {
    const u = clamp(0.1 + 0.8 * hk(seed, 0x51 + k * 13), 0.04, 0.96), at = pointAt(cut, arcs, u * total);
    const side = hk(seed, 0x61 + k * 13) < 0.5 ? -1 : 1;
    const off = lerp(half[at.i - 1], half[at.i], 0.5) + (3 + 5 * hk(seed, 0x71 + k * 13)) * w;
    const tw = reduced ? 0.6 : 0.35 + 0.6 * Math.abs(Math.sin(t * 0.0024 + k * 1.9 + phase));
    const col = k % 3 === 0 ? acc2 : k % 2 === 0 ? TRON_ICE : acc;
    dot(ctx, at.x + at.fr.nx * side * off, at.y + at.fr.ny * side * off, (0.9 + 0.7 * hk(seed, 0x81 + k * 3)) * w, col, clamp(0.3 + 0.45 * tw, 0, 0.9));
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 3) estilo «Disco de luz»
export interface TronDiscTheme { accent?: string; accent2?: string; bgMid?: string; textMain?: string }
export interface TronDiscOptions { reduced?: boolean; focus?: number; selected?: boolean; label?: string }

/**
 * Nodo «Disco de luz»: placa oscura achaflanada (box.x/y = esquina superior
 * izquierda, como `enramadaNodeBox`), bisel, rejilla tenue recortada, detalles
 * ámbar, aro de neón en 3 pasadas (gradiente, sin shadowBlur) con halo según
 * `focus`/`selected`, destello que recorre el aro (si no `reduced`) y `label`.
 */
export function drawLightDiscNode(
  ctx: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, timeMs: number,
  theme: TronDiscTheme | null | undefined, opts?: TronDiscOptions,
): void {
  if (!ctx || !box) return;
  const x = box.x, y = box.y, w = box.w, h = box.h;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) return;
  if (!(w >= 16 && h >= 16)) return;
  const acc = safeColor(theme?.accent, TRON_CYAN), acc2 = safeColor(theme?.accent2, TRON_AMBER);
  const bgMid = safeColor(theme?.bgMid, "#030812"), textMain = safeColor(theme?.textMain, TRON_ICE);
  const reduced = !!opts?.reduced, focusLvl = clamp(fin(opts?.focus, 0), 0, 1), selected = !!opts?.selected;
  const t = reduced ? 0 : wrapTime(fin(timeMs, 0));
  const cx = x + w * 0.5, cy = y + h * 0.5;
  const c = clamp(Math.min(w, h) * 0.16, 3, 16), ins = clamp(Math.min(w, h) * 0.06, 2.5, 6), ri = clamp(Math.min(w, h) * 0.085, 4, 9);
  const ringX = x + ri, ringY = y + ri, ringW = w - ri * 2, ringH = h - ri * 2, ringC = Math.max(1.5, c - ri * 0.5);

  ctx.save(); ctx.lineJoin = "round";

  // 1) halo exterior contenido
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  glowDot(ctx, cx, cy, Math.max(w, h) * 0.74, acc, acc, clamp(0.09 + 0.09 * focusLvl + (selected ? 0.07 : 0), 0, 0.28));
  ctx.restore();

  // 2) sombra de contacto + placa oscura achaflanada
  ctx.save(); ctx.translate(0, 3); chamferPath(ctx, x, y, w, h, c); fillA(ctx, "#010308", 0.62); ctx.restore();
  chamferPath(ctx, x, y, w, h, c);
  const plate = ctx.createLinearGradient(0, y, 0, y + h);
  plate.addColorStop(0, "#0a1626"); plate.addColorStop(0.52, "#040b16"); plate.addColorStop(1, bgMid);
  ctx.fillStyle = plate; ctx.fill();

  // 3) bisel interior (luz hielo arriba-izquierda, ámbar abajo-derecha)
  chamferPath(ctx, x + ins, y + ins, w - ins * 2, h - ins * 2, Math.max(1, c - ins * 0.5));
  const bev = ctx.createLinearGradient(x, y, x + w, y + h);
  bev.addColorStop(0, tronAlpha(TRON_ICE, 0.28)); bev.addColorStop(0.32, tronAlpha(acc, 0.16));
  bev.addColorStop(0.58, "rgba(0,0,0,0)"); bev.addColorStop(1, tronAlpha(acc2, 0.16));
  ctx.strokeStyle = bev; ctx.lineWidth = 1.15; ctx.stroke();

  // 4) rejilla interior muy tenue (recortada a la placa)
  const gx0 = x + ins + 2, gy0 = y + ins + 2, gw = w - (ins + 2) * 2, gh = h - (ins + 2) * 2;
  ctx.save(); chamferPath(ctx, gx0, gy0, gw, gh, Math.max(1, c - ins)); ctx.clip();
  const cols = clamp(Math.floor(gw / 16), 3, 22), rows = clamp(Math.floor(gh / 14), 2, 9);
  ctx.strokeStyle = tronAlpha(acc, 0.075); ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 1; i < cols; i++) { const xx = gx0 + (gw * i) / cols; ctx.moveTo(xx, gy0); ctx.lineTo(xx, gy0 + gh); }
  for (let j = 1; j < rows; j++) { const yy = gy0 + (gh * j) / rows; ctx.moveTo(gx0, yy); ctx.lineTo(gx0 + gw, yy); }
  ctx.stroke();
  ctx.strokeStyle = tronAlpha(acc2, 0.085); ctx.beginPath();
  ctx.moveTo(gx0, gy0 + gh * 0.68); ctx.lineTo(gx0 + gw, gy0 + gh * 0.68); ctx.stroke();
  ctx.restore();

  // 5) detalles ámbar: chaflanes (sup. derecho / inf. izquierdo) y pips
  ctx.lineCap = "round"; ctx.strokeStyle = tronAlpha(acc2, 0.9); ctx.lineWidth = 2.1;
  ctx.beginPath(); ctx.moveTo(x + w - c, y + 1.8); ctx.lineTo(x + w - 1.8, y + c); ctx.stroke();
  ctx.strokeStyle = tronAlpha(acc2, 0.45); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + 1.8, y + h - c); ctx.lineTo(x + c, y + h - 1.8); ctx.stroke();
  const pipY = y + h - ri - 6.5;
  for (let k = 0; k < 3; k++) { ctx.fillStyle = tronAlpha(acc2, k === 0 ? 0.9 : 0.5 - k * 0.1); ctx.fillRect(x + ri + 7 + k * 5.5, pipY, 3, 3); }

  // 6) aro de neón: 3 pasadas (halo ancho, halo medio, núcleo con gradiente) + remaches si selected
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  const boost = 1 + 0.35 * focusLvl + (selected ? 0.28 : 0);
  chamferPath(ctx, ringX, ringY, ringW, ringH, ringC); strokeA(ctx, acc, clamp(0.15 * boost, 0, 0.3), 9);
  chamferPath(ctx, ringX, ringY, ringW, ringH, ringC); strokeA(ctx, acc, clamp(0.23 * boost, 0, 0.4), 4.2);
  chamferPath(ctx, ringX, ringY, ringW, ringH, ringC);
  const ringGrad = ctx.createLinearGradient(ringX, ringY, ringX + ringW, ringY + ringH);
  ringGrad.addColorStop(0, tronAlpha(TRON_ICE, 0.95)); ringGrad.addColorStop(0.3, tronAlpha(acc, 0.9));
  ringGrad.addColorStop(0.7, tronAlpha(acc, 0.9)); ringGrad.addColorStop(1, tronAlpha(TRON_ICE, 0.9));
  ctx.strokeStyle = ringGrad; ctx.lineWidth = 2; ctx.stroke();
  if (selected) {
    const corners = [[ringC, 0], [ringW - ringC, 0], [ringC, ringH], [ringW - ringC, ringH]] as const;
    for (let k = 0; k < corners.length; k++) dot(ctx, ringX + corners[k][0], ringY + corners[k][1], 2, k % 2 === 0 ? acc2 : TRON_ICE, 0.9);
  }

  // 7) destello que recorre el aro (sólo si no reduced)
  if (!reduced) {
    const u = fract(t / 3600 + hk(0x51, 7));
    const span0 = ringX + ringC + 1, span1 = ringX + ringW - ringC - 1, gx = clamp(lerp(span0, span1, u), span0, span1);
    const gl = Math.min(30, Math.max(12, w * 0.15)), x0 = clamp(gx - gl, span0, span1), x1 = clamp(gx + gl, span0, span1);
    if (x1 - x0 > 2) {
      const gg = ctx.createLinearGradient(x0, 0, x1, 0);
      gg.addColorStop(0, tronAlpha(TRON_ICE, 0)); gg.addColorStop(0.5, tronAlpha(TRON_ICE, 0.9)); gg.addColorStop(1, tronAlpha(TRON_ICE, 0));
      ctx.strokeStyle = gg; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x0, ringY); ctx.lineTo(x1, ringY); ctx.stroke();
    }
    glowDot(ctx, gx, ringY, 11, TRON_ICE, acc, 0.42);
    dot(ctx, gx, ringY, 1.5, TRON_ICE, 0.9);
  }
  ctx.restore();

  // 8) etiqueta opcional centrada (recortada a la placa)
  const label = typeof opts?.label === "string" ? opts.label.trim() : "";
  if (label.length > 0) {
    const fs = clamp(Math.round(Math.min(h * 0.3, 19)), 10, 19);
    ctx.save();
    chamferPath(ctx, x + ins + 2.5, y + ins + 2.5, w - (ins + 2.5) * 2, h - (ins + 2.5) * 2, Math.max(1, c - ins));
    ctx.clip();
    ctx.font = `600 ${fs}px ${TRON_FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = textMain; ctx.globalAlpha = 0.96; ctx.fillText(label, cx, cy + 0.5);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 4) barrido para Presentar
/**
 * Barrido sutil para transiciones en Presentar: `u` 0..1 hace descender la línea
 * de escaneo (y = h·u) con envolvente sin(πu) (invisible en 0 y 1), estela de
 * mini-rejilla tenue, ecos, destello que acompaña a la línea y chispa ámbar.
 * Alpha bajo; `reduced` elimina el parpadeo del destello.
 */
export function drawTronSweep(
  ctx: CanvasRenderingContext2D, w: number, h: number, u: number, accent?: string,
  opts?: { reduced?: boolean; accent2?: string },
): void {
  if (!ctx) return;
  const W = fin(w, 0), H = fin(h, 0);
  if (!(W > 4 && H > 4)) return;
  const uu = clamp(fin(u, 0), 0, 1), env = Math.sin(Math.PI * uu);
  if (env <= 0.01) return;
  const reduced = !!opts?.reduced, acc = safeColor(accent, TRON_CYAN), acc2 = safeColor(opts?.accent2, TRON_AMBER);
  const y = H * uu, band = Math.min(H * 0.28, Math.max(22, H * 0.2)), top = Math.max(0, y - band);

  ctx.save(); ctx.globalCompositeOperation = "lighter";

  // 1) banda de estela + 2) mini-rejilla tenue
  if (y - top > 4) {
    const bg = ctx.createLinearGradient(0, top, 0, y);
    bg.addColorStop(0, tronAlpha(acc, 0)); bg.addColorStop(0.65, tronAlpha(acc, 0.045 * env)); bg.addColorStop(1, tronAlpha(acc, 0.12 * env));
    ctx.fillStyle = bg; ctx.fillRect(0, top, W, y - top);
    const cols = clamp(Math.round(W / 64), 6, 16), rows = 4;
    ctx.lineWidth = 1;
    for (let i = 0; i <= cols; i++) {
      const gx = (W * i) / cols, vg = ctx.createLinearGradient(0, top, 0, y);
      vg.addColorStop(0, tronAlpha(acc, 0)); vg.addColorStop(1, tronAlpha(acc, 0.11 * env));
      ctx.strokeStyle = vg; ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, y); ctx.stroke();
    }
    for (let j = 1; j <= rows; j++) {
      const gy = top + ((y - top) * j) / (rows + 1);
      ctx.strokeStyle = tronAlpha(j === rows ? acc2 : acc, 0.11 * env * (0.5 + 0.5 * (j / rows)));
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }
  }

  // 3) resplandor de la línea de escaneo
  const glowH = Math.max(10, Math.min(26, H * 0.035)), sg = ctx.createLinearGradient(0, y - glowH, 0, y + glowH);
  sg.addColorStop(0, tronAlpha(acc, 0)); sg.addColorStop(0.5, tronAlpha(acc, 0.26 * env)); sg.addColorStop(1, tronAlpha(acc, 0));
  ctx.fillStyle = sg; ctx.fillRect(0, y - glowH, W, glowH * 2);

  // 4) línea de escaneo (cian con núcleo hielo, se apaga en los bordes) + ecos
  const lg = ctx.createLinearGradient(0, 0, W, 0);
  lg.addColorStop(0, tronAlpha(acc, 0)); lg.addColorStop(0.14, tronAlpha(acc, 0.18 * env)); lg.addColorStop(0.44, tronAlpha(acc, 0.42 * env));
  lg.addColorStop(0.5, tronAlpha(TRON_ICE, 0.58 * env)); lg.addColorStop(0.56, tronAlpha(acc, 0.42 * env));
  lg.addColorStop(0.86, tronAlpha(acc, 0.18 * env)); lg.addColorStop(1, tronAlpha(acc, 0));
  ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  ctx.strokeStyle = tronAlpha(acc, 0.14 * env); ctx.lineWidth = 1; ctx.beginPath();
  ctx.moveTo(W * 0.08, y - 3); ctx.lineTo(W * 0.92, y - 3); ctx.moveTo(W * 0.16, y + 3); ctx.lineTo(W * 0.84, y + 3); ctx.stroke();

  // 5) destello que viaja con la línea + chispa ámbar
  const gx = W * lerp(0.22, 0.78, uu), fl = reduced ? 1 : 0.9 + 0.1 * Math.sin(uu * 46);
  glowDot(ctx, gx, y, Math.min(70, Math.max(22, W * 0.06)) * fl, TRON_ICE, acc, 0.32 * env);
  const r = Math.min(26, Math.max(10, W * 0.018)) * (0.8 + 0.2 * env) * fl;
  ctx.strokeStyle = tronAlpha(TRON_ICE, 0.55 * env); ctx.lineWidth = 1.3; ctx.beginPath();
  ctx.moveTo(gx - r, y); ctx.lineTo(gx + r, y); ctx.moveTo(gx, y - r * 0.55); ctx.lineTo(gx, y + r * 0.55); ctx.stroke();
  dot(ctx, gx, y, 2.2, TRON_ICE, 0.6 * env);
  dot(ctx, clamp(gx + r * 0.9, 0, W), y - 4, 1.4, acc2, 0.55 * env);
  ctx.restore();
}
