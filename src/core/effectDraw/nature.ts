/**
 * Efectos de naturaleza (3): bloom (flor), seed (semilla) y butterfly (mariposa).
 * Coreografía procedural con física (anticipación, acción, impacto, asentamiento)
 * en Canvas 2D puro: sin estado de módulo, determinista (rng fijado por el motor
 * antes de ramificar) y compatible con contextos 2D falsos (sólo métodos/props
 * estándar, sin valores no finitos).
 *
 * Fases (u 0..1): 0–0.20 anticipación · 0.20–0.55 acción · 0.55–0.80 impacto ·
 * 0.80–1.00 asentamiento. La tarjeta orgánica OPACA cubre exactamente
 * x±W/2, y±H/2 mientras u ≤ 0.20 (y en `closed`); en `final`/`inTail` sólo
 * quedan adornos translúcidos fuera de la caja de contenido.
 */
import {
  clamp01,
  easeInOutCubic,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutElastic,
  easeOutExpo,
  easeOutQuad,
  lerp,
  makeParticles,
  particleAt,
  phase,
  pulseBell,
  spring,
  TAU,
  wobble,
  type EffectParticle,
} from "../effectMotion";
import {
  drawSparkle,
  drawTailMotes,
  glow,
  mixHex,
  rr,
  type EffectDrawCtx,
  type EffectDrawFn,
} from "../effectKit";

/* ========================================================================== */
/* Helpers locales                                                             */
/* ========================================================================== */

const PI = Math.PI;
type Stop = readonly [number, string];
type Fill = string | CanvasGradient;

function fin(v: number, f = 0): number {
  return Number.isFinite(v) ? v : f;
}

/** Radio/medida segura para canvas: finita y > 0.01. */
function pos(v: number): number {
  return Number.isFinite(v) && v > 0.01 ? v : 0.01;
}

/** Multiplica el alfa global actual (guardado antes en un save). */
function ga(ctx: CanvasRenderingContext2D, a: number): void {
  const prev = typeof ctx.globalAlpha === "number" && Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
  ctx.globalAlpha = clamp01(prev * clamp01(a));
}

function lin(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: readonly Stop[]): CanvasGradient {
  const g = ctx.createLinearGradient(fin(x0), fin(y0), fin(x1), fin(y1));
  for (let i = 0; i < stops.length; i++) g.addColorStop(clamp01(stops[i][0]), stops[i][1]);
  return g;
}

function rad(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, stops: readonly Stop[]): CanvasGradient {
  const R = pos(r);
  const g = ctx.createRadialGradient(fin(cx), fin(cy), 0, fin(cx), fin(cy), R);
  for (let i = 0; i < stops.length; i++) g.addColorStop(clamp01(stops[i][0]), stops[i][1]);
  return g;
}

function ell(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, rot = 0): void {
  ctx.beginPath();
  ctx.ellipse(fin(cx), fin(cy), pos(rx), pos(ry), fin(rot), 0, TAU);
}

/** Rellena (y opcionalmente perfila) el trazado actual con alfa multiplicada. */
function paint(ctx: CanvasRenderingContext2D, fill: Fill, alpha = 1, stroke?: string, lw = 1): void {
  if (!(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = pos(lw);
    ctx.stroke();
  }
  ctx.restore();
}

/** Segmento de recta con alfa multiplicada. */
function seg(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string, lw: number, alpha = 1): void {
  if (!(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  ctx.strokeStyle = col;
  ctx.lineWidth = pos(lw);
  ctx.beginPath();
  ctx.moveTo(fin(x0), fin(y0));
  ctx.lineTo(fin(x1), fin(y1));
  ctx.stroke();
  ctx.restore();
}

/** Pétalo redondeado desde (0,0) hacia +X (largo `len`, semiancho `wid`). */
function petalPath(ctx: CanvasRenderingContext2D, len: number, wid: number): void {
  const L = pos(len), w = pos(wid);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(L * 0.22, -w, L * 0.8, -w * 0.95, L, 0);
  ctx.bezierCurveTo(L * 0.8, w * 0.95, L * 0.22, w, 0, 0);
  ctx.closePath();
}

/** Hoja puntiaguda desde (0,0) hacia +X. */
function leafPath(ctx: CanvasRenderingContext2D, len: number, wid: number): void {
  const L = pos(len), w = pos(wid);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(L * 0.45, -w, L, 0);
  ctx.quadraticCurveTo(L * 0.45, w, 0, 0);
  ctx.closePath();
}

/** Pétalo con degradado base→punta, borde claro y nervio central. */
function petal(
  ctx: CanvasRenderingContext2D, len: number, wid: number, deep: string, midc: string, tip: string, alpha: number, vein = 1,
): void {
  if (!(alpha > 0.004)) return;
  const L = pos(len), w = pos(wid);
  petalPath(ctx, L, w);
  paint(ctx, lin(ctx, 0, 0, L, 0, [[0, deep], [0.55, midc], [1, tip]]), alpha, "rgba(255,255,255,0.55)", Math.max(0.8, L * 0.032));
  if (vein > 0.02) {
    ctx.save();
    ga(ctx, alpha * 0.55 * vein);
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = pos(Math.max(0.6, w * 0.09));
    ctx.beginPath();
    ctx.moveTo(L * 0.12, 0);
    ctx.quadraticCurveTo(L * 0.5, -w * 0.08, L * 0.86, 0);
    ctx.stroke();
    ctx.restore();
  }
}

/** Hoja con degradado, contorno y nervadura. */
function leaf(
  ctx: CanvasRenderingContext2D, len: number, wid: number, alpha: number,
  deep = "#1e6b30", midc = "#3fa64a", tip = "#9be86a", vein = true,
): void {
  if (!(alpha > 0.004)) return;
  const L = pos(len), w = pos(wid);
  leafPath(ctx, L, w);
  paint(ctx, lin(ctx, 0, 0, L, 0, [[0, deep], [0.5, midc], [1, tip]]), alpha, "rgba(10,48,20,0.6)", Math.max(0.8, L * 0.03));
  if (vein) {
    ctx.save();
    ga(ctx, alpha * 0.6);
    ctx.strokeStyle = "rgba(226,255,180,0.75)";
    ctx.lineWidth = pos(Math.max(0.6, w * 0.07));
    ctx.beginPath();
    ctx.moveTo(L * 0.06, 0);
    ctx.quadraticCurveTo(L * 0.46, -w * 0.1, L * 0.88, 0);
    ctx.stroke();
    ctx.restore();
  }
}

/** Alfa de la tarjeta opaca: 1 en `closed` y hasta u=0.22; se desvanece 0.22→0.38. */
function coverAlpha(d: EffectDrawCtx): number {
  return d.closed ? 1 : 1 - phase(d.u, 0.22, 0.38);
}

/**
 * Tarjeta orgánica OPACA que cubre exactamente x±W/2, y±H/2 (alfa 1) mientras
 * u ≤ 0.20; se abomba con la anticipación y se desvanece después.
 */
function plate(d: EffectDrawCtx, top: string, mid: string, bottom: string, rim: string, rk: number, warm: string): void {
  const a = coverAlpha(d);
  if (a <= 0.004) return;
  const { ctx } = d;
  const ant = d.closed ? 0 : phase(d.u, 0, 0.20);
  const swell = 1 + 0.045 * easeInQuad(ant) + 0.02 * pulseBell(ant, 0.9, 0.14);
  const hw = pos(d.W * 0.5), hh = pos(d.H * 0.5);
  const rc = Math.max(6, Math.min(d.W, d.H) * rk);
  ctx.save();
  ctx.globalAlpha = clamp01(a);
  ctx.translate(fin(d.x), fin(d.y));
  ctx.scale(pos(swell), pos(swell));
  rr(ctx, -hw, -hh, hw * 2, hh * 2, rc);
  ctx.fillStyle = lin(ctx, 0, -hh, 0, hh, [[0, top], [0.5, mid], [1, bottom]]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = lin(ctx, 0, -hh, 0, hh, [[0, "rgba(255,255,255,0.22)"], [0.26, "rgba(255,255,255,0)"], [0.72, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.32)"]]);
  ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
  ctx.fillStyle = rad(ctx, 0, -hh * 0.1, Math.max(hw, hh) * (0.6 + 0.25 * ant), [[0, warm], [0.5, "rgba(255,255,255,0.10)"], [1, "rgba(0,0,0,0)"]]);
  ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
  ctx.restore();
  rr(ctx, -hw, -hh, hw * 2, hh * 2, rc);
  ctx.strokeStyle = rim;
  ctx.lineWidth = pos(Math.min(d.W, d.H) * 0.03);
  ctx.stroke();
  ctx.restore();
}

/** Punto sobre el perímetro exterior (fuera de la caja) con vaivén ambiental. */
function ringPos(d: EffectDrawCtx, i: number, n: number, extra: number, reach = 1): [number, number] {
  const S = Math.min(d.W, d.H);
  const sway = d.reduced ? 0 : Math.sin(d.t * 0.0011 + i * 1.7) * 0.07;
  const a = -PI / 2 + (i / n) * TAU + sway;
  const hx = d.W * 0.5 + S * extra, hy = d.H * 0.5 + S * extra;
  const ca = Math.cos(a), sa = Math.sin(a);
  const t = 1 / Math.max(Math.abs(ca) / hx, Math.abs(sa) / hy);
  return [d.x + ca * t * reach, d.y + sa * t * reach];
}

/* ========================================================================== */
/* 1 · bloom (flor)                                                            */
/* ========================================================================== */

const BLOOM_COLS = ["#ff6fb0", "#ffd0e0", "#ffd24a", "#fff3b0", "#ff9ac8"];
const BLOOM_RINGS = [
  { n: 10, len: 0.5, wid: 0.15, start: 0.24, end: 0.52, rot: 0.0, deep: "#d42b78", midc: "#ff6fb0", tip: "#ffd6e8", dly: 0.055 },
  { n: 8, len: 0.37, wid: 0.125, start: 0.3, end: 0.58, rot: PI / 8, deep: "#ff4f9c", midc: "#ff9cc9", tip: "#fff0f6", dly: 0.065 },
  { n: 6, len: 0.245, wid: 0.1, start: 0.36, end: 0.64, rot: PI / 6, deep: "#ff8a2e", midc: "#ffc94d", tip: "#fff6c8", dly: 0.075 },
] as const;

/** Centro absoluto de la flor: sube con el tallo (resorte) y rebota al asentarse. */
function bloomFocus(d: EffectDrawCtx, S: number): [number, number] {
  const hh = d.H * 0.5;
  const grow = spring(phase(d.u, 0.2, 0.62) * 0.62, 6, 11);
  const bounce = wobble(phase(d.u, 0.46, 1) * 0.4, 2.4, 4);
  const fx = (d.reduced ? 0 : Math.sin(d.t * 0.0016)) * S * 0.02;
  return [d.x + fx, d.y + lerp(hh * 0.03, -d.H * 0.09, grow) + bounce * S * 0.03];
}

function bloomStem(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, ax: number, ay: number, S: number, fa: number): void {
  const u = d.u;
  const baseY = d.y + d.H * 0.5 * 0.92;
  const w0 = baseY - ay;
  const wob = (d.reduced ? 0 : Math.sin(d.t * 0.0019)) * S * 0.035 + wobble(phase(u, 0.3, 1) * 0.5, 1.8, 3) * S * 0.05;
  /* Los puntos de control son relativos a la base del tallo (d.x): usando
   * `ax` absoluto el tallo se disparaba a la izquierda formando un bucle. */
  const rx = ax - d.x;
  const c1x = d.x + rx * 0.35 - wob, c1y = ay + w0 * 0.42;
  const c2x = d.x + rx * 0.85 + wob * 0.8, c2y = ay + w0 * 0.16;
  const lw = Math.max(1.5, S * (0.045 + 0.022 * easeOutExpo(phase(u, 0.2, 0.5))));
  ctx.save();
  ga(ctx, fa);
  ctx.strokeStyle = lin(ctx, 0, baseY, 0, ay, [[0, "#1f5c2c"], [0.55, "#37933f"], [1, "#8ad964"]]);
  ctx.lineWidth = pos(lw);
  ctx.beginPath();
  ctx.moveTo(fin(d.x), fin(baseY));
  ctx.bezierCurveTo(fin(c1x), fin(c1y), fin(c2x), fin(c2y), fin(ax), fin(ay));
  ctx.stroke();
  ctx.strokeStyle = "rgba(200,255,160,0.5)";
  ctx.lineWidth = pos(lw * 0.32);
  ctx.beginPath();
  ctx.moveTo(fin(d.x - lw * 0.22), fin(baseY - S * 0.02));
  ctx.bezierCurveTo(fin(c1x - lw * 0.2), fin(c1y), fin(c2x - lw * 0.2), fin(c2y), fin(ax - lw * 0.14), fin(ay));
  ctx.stroke();
  ctx.restore();
  /* dos hojas a lo largo del tallo (se despliegan con easeOutBack) */
  for (let i = 0; i < 2; i++) {
    const tt = 0.36 + 0.24 * i, it = 1 - tt;
    const px = 3 * it * it * tt * c1x + 3 * it * tt * tt * c2x + tt * tt * tt * ax;
    const py = it * it * it * baseY + 3 * it * it * tt * c1y + 3 * it * tt * tt * c2y + tt * tt * tt * ay;
    const side = i === 0 ? -1 : 1;
    const lk = easeOutBack(phase(u, 0.25 + i * 0.06, 0.55 + i * 0.06), 1.8);
    const kc = clamp01(lk);
    const open = side < 0 ? PI - 0.24 : 0.24;
    const fold = -PI / 2 + side * 0.22;
    const ang = lerp(fold, open, easeOutCubic(kc)) + (d.reduced ? 0 : Math.sin(d.t * 0.002 + i * 1.9) * 0.06) * kc;
    ctx.save();
    ctx.translate(fin(px), fin(py));
    ctx.rotate(fin(ang));
    leaf(ctx, S * (0.11 + 0.21 * Math.max(0, lk)), S * (0.05 + 0.045 * kc), fa, "#1c6a30", "#3fa64a", "#a3ee70", true);
    ctx.restore();
  }
}

function bloomBud(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, ax: number, ay: number, S: number, budA: number): void {
  if (budA <= 0.004) return;
  const u = d.u;
  const ant = phase(u, 0, 0.2);
  const sw = 1 + 0.15 * easeInQuad(ant) + 0.05 * pulseBell(ant, 0.88, 0.12) + 0.1 * phase(u, 0.2, 0.3);
  const rock = (d.reduced ? 0 : Math.sin(d.t * 0.002) * 0.035) + Math.sin(ant * 24) * 0.035 * easeInQuad(ant);
  const bh = S * 0.29;
  ctx.save();
  ctx.translate(fin(ax), fin(ay));
  ctx.rotate(fin(rock));
  ctx.scale(pos(sw), pos(sw));
  /* cuerpo del capullo (gota) */
  ctx.beginPath();
  ctx.moveTo(0, bh * 0.92);
  ctx.bezierCurveTo(-bh * 0.86, bh * 0.52, -bh * 0.74, -bh * 0.5, 0, -bh * 1.12);
  ctx.bezierCurveTo(bh * 0.74, -bh * 0.5, bh * 0.86, bh * 0.52, 0, bh * 0.92);
  ctx.closePath();
  paint(ctx, rad(ctx, -bh * 0.22, -bh * 0.2, bh * 2, [[0, "#ffe6f0"], [0.34, "#ff8fbe"], [0.72, "#e23d86"], [1, "#8a1a4e"]]), budA, "rgba(255,224,238,0.7)", Math.max(1, S * 0.02));
  /* luz cálida interior: crece con la anticipación */
  ell(ctx, 0, bh * 0.08, bh * 0.52, bh * 0.68);
  paint(ctx, rad(ctx, 0, bh * 0.1, bh * 0.95, [[0, mixHex("#ffe0ec", "#ffe27a", ant)], [0.55, "rgba(255,210,74,0.35)"], [1, "rgba(255,255,255,0)"]]), budA * (0.22 + 0.6 * easeOutQuad(ant)));
  /* brillo superior */
  ell(ctx, -bh * 0.26, -bh * 0.46, bh * 0.15, bh * 0.3, -0.55);
  paint(ctx, "rgba(255,255,255,0.85)", budA * (0.45 + 0.35 * ant));
  /* sépalos: se aprietan con la anticipación */
  const spread = (1 - 0.38 * easeInQuad(ant)) * 0.62;
  for (let i = -1; i <= 1; i++) {
    ctx.save();
    ctx.translate(0, bh * 0.88);
    ctx.rotate(fin(-PI / 2 + i * spread + rock * 0.4));
    leaf(ctx, bh * (1.62 - 0.12 * Math.abs(i)), bh * (1.62 - 0.12 * Math.abs(i)) * 0.27, budA, "#1c6a30", "#3fa64a", "#a6f06e", true);
    ctx.restore();
  }
  ctx.restore();
}

function bloomCore(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, ax: number, ay: number, S: number, fa: number): void {
  const k = easeOutBack(phase(d.u, 0.44, 0.66), 2.4);
  if (k <= 0.01) return;
  const shimmer = 1 + (d.reduced ? 0 : 0.05 * Math.sin(d.t * 0.004));
  const rc = pos(S * 0.125 * k * shimmer);
  glow(ctx, ax, ay, rc * 3.2, "#ffd24a", 0.42 * fa * clamp01(k));
  /* estambres */
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.35;
    ell(ctx, ax + Math.cos(a) * rc * 1.45, ay + Math.sin(a) * rc * 1.45, rc * 0.17, rc * 0.17);
    paint(ctx, "#ffcf5a", fa * 0.95, "rgba(160,90,10,0.5)", 0.8);
  }
  /* disco de polen */
  ell(ctx, ax, ay, rc, rc);
  paint(ctx, rad(ctx, ax - rc * 0.3, ay - rc * 0.35, rc * 1.5, [[0, "#fffbe0"], [0.4, "#ffd24a"], [0.8, "#f09a22"], [1, "#c96a12"]]), fa, "rgba(255,246,200,0.8)", Math.max(0.8, S * 0.014));
  ell(ctx, ax - rc * 0.32, ay - rc * 0.36, rc * 0.26, rc * 0.18, -0.5);
  paint(ctx, "rgba(255,255,255,0.8)", fa * 0.85);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.4, rd = rc * (0.28 + 0.16 * (i % 3));
    ell(ctx, ax + Math.cos(a) * rd, ay + Math.sin(a) * rd, rc * 0.07, rc * 0.07);
    paint(ctx, "#c97b16", fa * 0.55);
  }
}

/** Onda de choque + destellos de 4 puntas del estallido. */
function bloomBurstFx(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, ax: number, ay: number, S: number, fa: number): void {
  const k = phase(d.u, 0.4, 0.74);
  if (k > 0 && k < 1) {
    ctx.save();
    ga(ctx, (1 - k) * 0.55 * fa);
    ctx.strokeStyle = "#ffe1ee";
    ctx.lineWidth = pos(Math.max(1, S * 0.035 * (1 - k * 0.6)));
    ell(ctx, ax, ay, S * (0.2 + 0.62 * easeOutCubic(k)), S * (0.17 + 0.56 * easeOutCubic(k)));
    ctx.stroke();
    ctx.restore();
  }
  const sp = phase(d.u, 0.46, 0.88);
  if (sp > 0.01 && sp < 1) {
    for (let i = 0; i < 7; i++) {
      const a = -PI / 2 + i * (TAU / 7) + 0.4;
      const rd = S * (0.34 + 0.14 * (i % 3)) * (0.6 + 0.4 * easeOutCubic(sp));
      const tw = 0.5 + 0.5 * (d.reduced ? 1 : Math.sin(d.t * 0.006 + i * 2.1));
      drawSparkle(ctx, ax + Math.cos(a) * rd, ay + Math.sin(a) * rd, S * 0.06 * (0.6 + 0.4 * tw) * (1 - 0.6 * sp), a * 1.3 + sp * 1.2, i % 2 ? "#fff3b0" : "#ffd0e6", (1 - sp) * (0.55 + 0.4 * tw) * fa);
    }
  }
}

/** Anillo exterior de pétalos y destellos (asentamiento y reposo final). */
function bloomRestRing(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, S: number, alpha: number, reach: number): void {
  if (alpha <= 0.004) return;
  for (let i = 0; i < 11; i++) {
    const [px, py] = ringPos(d, i, 11, 0.07 + 0.05 * (i % 2), reach);
    const tw = 0.6 + 0.4 * (d.reduced ? 1 : Math.sin(d.t * 0.003 + i * 2.3));
    const a = Math.atan2(py - d.y, px - d.x);
    ctx.save();
    ctx.translate(fin(px), fin(py));
    ctx.rotate(fin(a + 1.25 + (d.reduced ? 0 : Math.sin(d.t * 0.0015 + i) * 0.35)));
    petal(ctx, S * 0.105 * (0.75 + 0.25 * tw), S * 0.046 * (0.75 + 0.25 * tw), "#d42b78", "#ff8fc0", "#ffe1ee", alpha * (0.5 + 0.35 * tw));
    ctx.restore();
    if (i % 2 === 0) {
      const [sx, sy] = ringPos(d, i + 0.45, 11, 0.09, reach);
      drawSparkle(ctx, sx, sy, S * 0.045 * (0.7 + 0.3 * tw), d.reduced ? 0 : d.t * 0.001 + i, "#ffe08a", alpha * (0.45 + 0.35 * tw));
    }
  }
}

function bloomFrame(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u } = d;
  const S = Math.min(W, H);
  const ant = phase(u, 0, 0.2);
  const diss = phase(u, 0.84, 1);
  const fa = 1 - diss;
  const br = d.reduced ? 0 : Math.sin(d.t * 0.002);
  plate(d, "#ffa8cf", "#e2508f", "#56163a", "#ffe3ef", 0.2, mixHex("#ff7ab8", "#ffd24a", ant * 0.7));
  glow(ctx, x, y, Math.max(W, H) * 0.62, "#ff7ab8", (0.09 + 0.02 * br) * (0.55 + 0.45 * ant));
  glow(ctx, x, y, S * 0.42, "#ffd24a", (0.06 + 0.02 * br) * ant + 0.06 * fa);
  const [ax, ay] = bloomFocus(d, S);
  if (fa > 0.004) {
    bloomStem(ctx, d, ax, ay, S, fa);
    /* pétalos en 3 anillos escalonados (10 + 8 + 6) */
    for (let r = 0; r < BLOOM_RINGS.length; r++) {
      const ring = BLOOM_RINGS[r];
      const local = phase(u, ring.start, ring.end);
      if (local <= 0.001) continue;
      const openK = easeOutCubic(local);
      const jig = wobble(phase(u, 0.5, 1) * 0.5, 2, 3.5) * 0.07;
      for (let i = 0; i < ring.n; i++) {
        const pk = clamp01((local - (i % 3) * ring.dly) / (1 - 2 * ring.dly));
        if (pk <= 0.003) continue;
        const k = easeOutBack(pk, 1.55);
        const radial = -PI / 2 + (i / ring.n) * TAU + ring.rot;
        const fold = -PI / 2 + ((i + 0.5) / ring.n - 0.5) * 0.6 + ring.rot * 0.4;
        const ang = lerp(fold, radial, openK) + ((d.reduced ? 0 : Math.sin(d.t * 0.0022 + i * 1.31 + r * 1.9) * 0.055) + jig) * openK;
        ctx.save();
        ctx.translate(fin(ax), fin(ay));
        ctx.rotate(fin(ang));
        petal(ctx, S * ring.len * (0.2 + 0.8 * k), S * ring.wid * (0.45 + 0.55 * clamp01(k)), ring.deep, ring.midc, ring.tip, fa * clamp01(pk * 4), openK);
        ctx.restore();
      }
    }
    bloomBud(ctx, d, ax, ay, S, fa * (1 - phase(u, 0.24, 0.4)));
    bloomCore(ctx, d, ax, ay, S, fa);
    bloomBurstFx(ctx, d, ax, ay, S, fa);
  }
  /* polen y pétalos al estallar */
  const age = phase(u, 0.32, 1) * d.durationMs;
  if (age > 0) {
    const dist = Math.max(W, H) * 0.52;
    for (let i = 0; i < ps.length; i++) {
      const s = particleAt(ps[i], age, dist);
      if (!s || s.alpha <= 0.004) continue;
      const col = BLOOM_COLS[i % BLOOM_COLS.length];
      const px = ax + s.x, py = ay + s.y;
      if (i % 3 === 0) { glow(ctx, px, py, Math.max(1.5, s.scale * 1.9), col, s.alpha * 0.8); continue; }
      if (i % 3 === 1) {
        ctx.save();
        ctx.translate(fin(px), fin(py));
        ctx.rotate(fin(s.rot + i));
        petal(ctx, s.scale * 2.6, s.scale * 1.05, col, mixHex(col, "#ffffff", 0.45), "#ffffff", s.alpha * 0.95, 0);
        ctx.restore();
      } else {
        ell(ctx, px, py, s.scale * 0.6, s.scale * 0.6);
        paint(ctx, col, s.alpha);
      }
    }
  }
  /* asentamiento → anillo exterior de pétalos (idéntico al reposo en u=1) */
  if (diss > 0.002) bloomRestRing(ctx, d, S, diss, easeOutCubic(diss));
}

function bloomRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H } = d;
  const S = Math.min(W, H);
  const br = d.reduced ? 0 : Math.sin(d.t * 0.002);
  glow(ctx, x, y, Math.max(W, H) * 0.62, "#ff7ab8", 0.09 + 0.02 * br);
  glow(ctx, x, y, S * 0.42, "#ffd24a", 0.06 + 0.02 * br);
  bloomRestRing(ctx, d, S, 1, 1);
}

function bloomTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, BLOOM_COLS, 1.06);
  const { ctx, x, y, W, H, t } = d;
  const fade0 = 1 - clamp01(d.tail01);
  const fade = fade0 * fade0;
  if (fade <= 0.004) return;
  const S = Math.min(W, H);
  const rx = W * 0.54, ry = H * 0.54;
  const drift = Math.min(30, (Math.max(0, d.tailAge) / 1000) * 16);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.5 + Math.sin(t * 0.0012 + i * 1.9) * 0.12;
    const px = x + Math.cos(a) * (rx + drift * (0.4 + 0.1 * (i % 3)));
    const py = y + Math.sin(a) * (ry + drift * 0.7) - drift * 0.55;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.004 + i * 2.2);
    const len = S * 0.085 * (0.7 + 0.3 * tw);
    ctx.save();
    ctx.translate(fin(px), fin(py));
    ctx.rotate(fin(a + 1.4 + Math.sin(t * 0.002 + i) * 0.5 + (i % 2 ? 0.6 : -0.4)));
    petal(ctx, len, len * 0.42, "#d42b78", "#ff8fc0", "#ffe1ee", fade * (0.55 + 0.3 * tw));
    ctx.restore();
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 1.1 - Math.sin(t * 0.001 + i) * 0.2;
    glow(ctx, x + Math.cos(a) * (rx * 0.96 + drift * 0.7), y + Math.sin(a) * (ry * 0.96 + drift * 0.7) - drift * 0.9, Math.max(1.5, S * 0.03), "#ffd24a", fade * 0.7);
  }
}

export const drawBloom: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 26, {
    speedMin: 0.34, speedMax: 1.05, sizeMin: 2.2, sizeMax: 6, delayMax: 180, drag: 2.4, gravity: 0.1, lifeMin: 0.65, lifeMax: 1.45, spinMax: 5,
  });
  if (d.inTail) { bloomTail(d, ps); return; }
  if (d.final) { bloomRest(d); return; }
  bloomFrame(d, ps);
};

/* ========================================================================== */
/* 2 · seed (semilla)                                                          */
/* ========================================================================== */

const SEED_COLS = ["#9dff4f", "#b9ff7a", "#ffe08a", "#c9954f", "#fff3b0"];
/** Puntos de la grieta zigzag que separa las dos mitades de la cáscara. */
const SEED_ZIG: readonly (readonly [number, number])[] = [
  [-1, 0.1], [-0.6, 0.01], [-0.3, 0.15], [0, -0.02], [0.28, 0.17], [0.55, 0.02], [1, 0.1],
];

function seedHalf(ctx: CanvasRenderingContext2D, side: -1 | 1, rx: number, ry: number, S: number, ant: number, alpha: number): void {
  const z = SEED_ZIG;
  ctx.beginPath();
  ctx.moveTo(z[0][0] * rx, z[0][1] * ry);
  if (side < 0) {
    ctx.bezierCurveTo(-rx * 0.98, -ry * 0.72, -rx * 0.55, -ry, 0, -ry);
    ctx.bezierCurveTo(rx * 0.55, -ry, rx * 0.98, -ry * 0.72, z[6][0] * rx, z[6][1] * ry);
    for (let i = 5; i >= 0; i--) ctx.lineTo(z[i][0] * rx, z[i][1] * ry);
  } else {
    for (let i = 1; i <= 6; i++) ctx.lineTo(z[i][0] * rx, z[i][1] * ry);
    ctx.bezierCurveTo(rx * 0.98, ry * 0.72, rx * 0.55, ry, 0, ry);
    ctx.bezierCurveTo(-rx * 0.55, ry, -rx * 0.98, ry * 0.72, z[0][0] * rx, z[0][1] * ry);
  }
  ctx.closePath();
  const g = side < 0
    ? lin(ctx, 0, -ry, 0, ry * 0.2, [[0, "#f0c886"], [0.4, "#bf813c"], [1, "#7c4c20"]])
    : lin(ctx, 0, -ry * 0.1, 0, ry, [[0, "#a86c30"], [0.5, "#7c4a1e"], [1, "#42240c"]]);
  paint(ctx, g, alpha, "rgba(56,30,10,0.75)", Math.max(1, S * 0.018));
  ctx.save();
  ga(ctx, alpha);
  ctx.clip();
  /* textura de cáscara: surcos y motas */
  const rows = side < 0 ? [-0.62, -0.34] : [0.42, 0.7];
  ctx.strokeStyle = "rgba(255,232,178,0.38)";
  ctx.lineWidth = pos(S * 0.016);
  for (let j = 0; j < rows.length; j++) {
    ctx.beginPath();
    ctx.moveTo(-rx * 0.86, rows[j] * ry);
    ctx.quadraticCurveTo(0, (rows[j] + 0.14) * ry, rx * 0.86, rows[j] * ry);
    ctx.stroke();
  }
  for (let j = 0; j < 5; j++) {
    const dx = (j - 2) * rx * 0.32, dy = (side < 0 ? -0.25 - 0.1 * (j % 2) : 0.5 + 0.12 * (j % 2)) * ry;
    ctx.beginPath();
    ctx.ellipse(fin(dx), fin(dy), pos(S * 0.02), pos(S * 0.012), 0.4, 0, TAU);
    ctx.fillStyle = "rgba(70,38,12,0.35)";
    ctx.fill();
  }
  if (side < 0) {
    /* grieta luminosa que crece con la anticipación */
    const ck = 0.28 + 0.72 * easeOutQuad(ant);
    const glowCol = mixHex("#ffe08a", "#c8ff7a", ant);
    const pts: readonly (readonly [number, number])[] = [[-0.42, -0.62], [-0.1, -0.44], [-0.3, -0.26], [0.06, -0.12], [-0.04, 0.02]];
    ctx.strokeStyle = mixHex("#fff6d0", glowCol, 0.4);
    ctx.lineJoin = "round";
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = clamp01(alpha * (pass === 0 ? 0.3 * ck : ck));
      ctx.lineWidth = pos(S * (pass === 0 ? 0.05 : 0.02));
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = pts[i][0] * rx, py = pts[i][1] * ry;
        if (i === 0) ctx.moveTo(fin(px), fin(py));
        else ctx.lineTo(fin(px), fin(py));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = clamp01(alpha * ck);
    ctx.strokeStyle = mixHex("#fff6d0", glowCol, 0.4);
    ctx.lineWidth = pos(S * 0.02);
    ctx.beginPath();
    ctx.moveTo(rx * 0.24, -ry * 0.56);
    ctx.lineTo(rx * 0.42, -ry * 0.4);
    ctx.lineTo(rx * 0.3, -ry * 0.24);
    ctx.stroke();
    /* brillo de cáscara */
    ctx.beginPath();
    ctx.ellipse(-rx * 0.42, -ry * 0.62, pos(rx * 0.22), pos(ry * 0.12), -0.5, 0, TAU);
    ctx.fillStyle = "rgba(255,246,214,0.5)";
    ctx.fill();
  }
  ctx.restore();
}

function seedBody(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, cx: number, cy: number, S: number, alpha: number): void {
  const u = d.u;
  const ant = phase(u, 0, 0.2);
  const k = easeInQuad(ant);
  const rock = Math.sin(ant * 15) * 0.11 * easeOutQuad(ant) * (1 - phase(u, 0.2, 0.28)) + (d.reduced ? 0 : Math.sin(d.t * 0.002) * 0.02) * (1 - phase(u, 0.2, 0.3));
  const rx = S * 0.235, ry = S * 0.3;
  const split = easeOutCubic(phase(u, 0.22, 0.52));
  const flash = pulseBell(u, 0.27, 0.05);
  ctx.save();
  ctx.translate(fin(cx), fin(cy));
  ctx.rotate(fin(rock));
  ctx.scale(pos(1 + 0.085 * k), pos(1 - 0.065 * k));
  ctx.save();
  ctx.translate(fin(-rx * 1.45 * split), fin(-ry * 0.8 * split));
  ctx.rotate(fin(-0.9 * split));
  seedHalf(ctx, -1, rx, ry, S, ant, alpha);
  ctx.restore();
  ctx.save();
  ctx.translate(fin(rx * 0.42 * split), fin(ry * 0.34 * split));
  ctx.rotate(fin(0.32 * split));
  seedHalf(ctx, 1, rx, ry, S, ant, alpha);
  ctx.restore();
  ctx.restore();
  if (flash > 0.02) {
    glow(ctx, cx, cy, S * 0.52, "#fff6c8", flash * 0.85 * alpha);
    glow(ctx, cx, cy, S * 0.24, "#b9ff7a", flash * 0.9 * alpha);
  }
}

function seedMound(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, S: number, alpha: number, ant: number): void {
  if (alpha <= 0.004) return;
  const hw = d.W * 0.5, hh = d.H * 0.5;
  const k = easeInQuad(ant);
  const jx = Math.sin(ant * 52) * S * 0.012 * k;
  const cx = d.x + jx, cy = d.y + hh * 0.56;
  const rx = hw * 0.9, ry = S * (0.22 + 0.02 * pulseBell(ant, 0.88, 0.14));
  ctx.save();
  ga(ctx, alpha);
  ell(ctx, cx, cy, rx, ry);
  ctx.fillStyle = lin(ctx, 0, cy - ry, 0, cy + ry, [[0, "#a8703a"], [0.45, "#6e4520"], [1, "#33200e"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(28,16,6,0.65)";
  ctx.lineWidth = pos(S * 0.016);
  ctx.stroke();
  ctx.restore();
  /* grumos, motas y hierba */
  for (let i = 0; i < 12; i++) {
    const a = PI + (i / 11) * PI;
    const px = cx + Math.cos(a) * rx * 0.8 * (0.45 + 0.05 * ((i * 37) % 10));
    const py = cy + Math.sin(a) * ry * 0.78 * (i % 2 ? 0.55 : 0.8);
    ell(ctx, px, py, S * (0.022 + 0.012 * (i % 3)), S * (0.014 + 0.008 * (i % 2)));
    paint(ctx, i % 3 === 0 ? "#d1a05e" : i % 3 === 1 ? "#8a5a2c" : "#c08a48", alpha * (0.55 + 0.3 * (i % 2)), "rgba(30,18,8,0.4)", 0.8);
  }
  for (let i = 0; i < 5; i++) {
    const bx = cx + (i - 2) * rx * 0.32;
    const by = cy - ry * (0.7 - 0.14 * Math.abs(i - 2));
    ctx.save();
    ctx.translate(fin(bx), fin(by));
    ctx.rotate(fin((i - 2) * 0.24));
    leaf(ctx, S * 0.12, S * 0.032, alpha * 0.92, "#2a8a3c", "#4bbf52", "#c6f77e", false);
    ctx.restore();
  }
}

function seedSprout(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, bx: number, by: number, S: number, fa: number): void {
  const u = d.u;
  const shot = phase(u, 0.2, 0.56);
  const sk = shot <= 0 ? 0 : easeOutElastic(shot);
  if (sk <= 0.01) return;
  const wob = wobble(phase(u, 0.52, 1) * 0.6, 2.6, 3.2);
  const swayAmt = phase(u, 0.5, 1);
  const tipX = bx + (wob * 0.28 + (d.reduced ? 0 : Math.sin(d.t * 0.0022) * 0.055)) * S * swayAmt;
  const tipY = by - S * 0.62 * sk;
  const c1x = bx + (tipX - bx) * 0.25 - S * 0.07 * wob * swayAmt, c1y = by + (tipY - by) * 0.45;
  const c2x = tipX + S * 0.05 * swayAmt + (bx - tipX) * 0.1, c2y = by + (tipY - by) * 0.8;
  const lw = Math.max(1.5, S * (0.052 + 0.022 * easeOutExpo(shot)));
  ctx.save();
  ga(ctx, fa);
  ctx.strokeStyle = lin(ctx, 0, by, 0, tipY, [[0, "#1f6b2c"], [0.5, "#3ea24a"], [1, "#b4f072"]]);
  ctx.lineWidth = pos(lw);
  ctx.beginPath();
  ctx.moveTo(fin(bx), fin(by));
  ctx.bezierCurveTo(fin(c1x), fin(c1y), fin(c2x), fin(c2y), fin(tipX), fin(tipY));
  ctx.stroke();
  ctx.strokeStyle = "rgba(210,255,170,0.5)";
  ctx.lineWidth = pos(lw * 0.32);
  ctx.beginPath();
  ctx.moveTo(fin(bx - lw * 0.2), fin(by));
  ctx.bezierCurveTo(fin(c1x - lw * 0.2), fin(c1y), fin(c2x - lw * 0.2), fin(c2y), fin(tipX - lw * 0.12), fin(tipY + S * 0.02));
  ctx.stroke();
  ctx.restore();
  /* dos hojas que se despliegan en la punta (easeOutBack) */
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const lk = easeOutBack(phase(u, 0.36 + i * 0.05, 0.7 + i * 0.05), 1.9);
    const kc = clamp01(lk);
    const tt = 0.9 + 0.1 * i, it = 1 - tt;
    const px = 3 * it * it * tt * c1x + 3 * it * tt * tt * c2x + tt * tt * tt * tipX;
    const py = it * it * it * by + 3 * it * it * tt * c1y + 3 * it * tt * tt * c2y + tt * tt * tt * tipY;
    const open = side < 0 ? -(PI - 0.35) : -0.35;
    const fold = -PI / 2 + side * 0.22;
    const ang = lerp(fold, open, easeOutCubic(kc)) + (d.reduced ? 0 : Math.sin(d.t * 0.0024 + i * 1.7) * 0.07) * kc;
    ctx.save();
    ctx.translate(fin(px), fin(py));
    ctx.rotate(fin(ang));
    leaf(ctx, S * (0.12 + 0.24 * Math.max(0, lk)), S * (0.05 + 0.055 * kc), fa, "#1f7a34", "#4bbf52", "#c6f77e", true);
    ctx.restore();
  }
}

function seedRestRing(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, S: number, alpha: number, reach: number): void {
  if (alpha <= 0.004) return;
  for (let i = 0; i < 9; i++) {
    const [px, py] = ringPos(d, i, 9, 0.07 + 0.04 * (i % 2), reach);
    const tw = 0.6 + 0.4 * (d.reduced ? 1 : Math.sin(d.t * 0.0031 + i * 2.1));
    const a = Math.atan2(py - d.y, px - d.x);
    ctx.save();
    ctx.translate(fin(px), fin(py));
    ctx.rotate(fin(a + (i % 2 ? 0.9 : -0.9) + (d.reduced ? 0 : Math.sin(d.t * 0.0016 + i) * 0.3)));
    leaf(ctx, S * 0.11 * (0.72 + 0.28 * tw), S * 0.042 * (0.72 + 0.28 * tw), alpha * (0.5 + 0.35 * tw), "#2a8a3c", "#5fd05e", "#d4ff8e", true);
    ctx.restore();
    const [sx, sy] = ringPos(d, i + 0.5, 9, 0.095, reach);
    drawSparkle(ctx, sx, sy, S * 0.045 * (0.7 + 0.3 * tw), d.reduced ? 0 : d.t * 0.001 + i, i % 2 ? "#ffe08a" : "#c8ff8a", alpha * (0.42 + 0.35 * tw));
  }
}

function seedFrame(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u } = d;
  const S = Math.min(W, H);
  const ant = phase(u, 0, 0.2);
  const diss = phase(u, 0.84, 1);
  const fa = 1 - diss;
  const br = d.reduced ? 0 : Math.sin(d.t * 0.0024);
  plate(d, "#86a64e", "#4d5a26", "#232d0e", "#d8ff9e", 0.2, mixHex("#a8e85a", "#ffe08a", ant * 0.7));
  glow(ctx, x, y, Math.max(W, H) * 0.62, "#9dff4f", (0.08 + 0.02 * br) * (0.55 + 0.45 * ant));
  glow(ctx, x, y, S * 0.42, "#ffe08a", (0.05 + 0.02 * br) * ant + 0.055 * fa);
  const cy = y + H * 0.5 * 0.02;
  const shellA = (1 - phase(u, 0.46, 0.68)) * fa;
  seedMound(ctx, d, S, 1 - phase(u, 0.2, 0.42), ant);
  if (shellA > 0.004) seedBody(ctx, d, x, cy, S, shellA);
  if (fa > 0.004) seedSprout(ctx, d, x, cy - S * 0.06, S, fa);
  /* onda de choque del estallido */
  const k = phase(u, 0.38, 0.72);
  if (k > 0 && k < 1) {
    ctx.save();
    ga(ctx, (1 - k) * 0.55 * fa);
    ctx.strokeStyle = "#e4ffb0";
    ctx.lineWidth = pos(Math.max(1, S * 0.035 * (1 - k * 0.6)));
    ell(ctx, x, cy, S * (0.2 + 0.6 * easeOutCubic(k)), S * (0.17 + 0.54 * easeOutCubic(k)));
    ctx.stroke();
    ctx.restore();
  }
  const sp = phase(u, 0.44, 0.88);
  if (sp > 0.01 && sp < 1) {
    for (let i = 0; i < 7; i++) {
      const a = -PI / 2 + i * (TAU / 7) + 0.2;
      const rd = S * (0.34 + 0.14 * (i % 3)) * (0.6 + 0.4 * easeOutCubic(sp));
      const tw = 0.5 + 0.5 * (d.reduced ? 1 : Math.sin(d.t * 0.006 + i * 2.1));
      drawSparkle(ctx, x + Math.cos(a) * rd, y + 0.06 * S + Math.sin(a) * rd, S * 0.06 * (0.6 + 0.4 * tw) * (1 - 0.6 * sp), a * 1.2 + sp, i % 2 ? "#ffe08a" : "#c8ff8a", (1 - sp) * (0.55 + 0.4 * tw) * fa);
    }
  }
  /* cáscara, tierra y polen al estallar */
  const age = phase(u, 0.22, 1) * d.durationMs;
  if (age > 0) {
    const dist = Math.max(W, H) * 0.48;
    for (let i = 0; i < ps.length; i++) {
      const s = particleAt(ps[i], age, dist);
      if (!s || s.alpha <= 0.004) continue;
      const col = SEED_COLS[i % SEED_COLS.length];
      const px = x + s.x, py = cy - S * 0.04 + s.y;
      if (i % 4 === 0) { glow(ctx, px, py, Math.max(1.5, s.scale * 1.9), "#ffe08a", s.alpha * 0.8); continue; }
      if (i % 4 === 1) {
        ctx.save();
        ctx.translate(fin(px), fin(py));
        ctx.rotate(fin(s.rot));
        ell(ctx, 0, 0, s.scale * 0.9, s.scale * 0.66);
        paint(ctx, i % 8 === 1 ? "#a8703a" : "#6e4520", s.alpha * 0.95, "rgba(30,16,6,0.55)", 0.8);
        ctx.restore();
      } else if (i % 4 === 2) {
        ctx.save();
        ctx.translate(fin(px), fin(py));
        ctx.rotate(fin(s.rot + i * 0.7));
        leafPath(ctx, s.scale * 2.4, s.scale * 0.95);
        paint(ctx, lin(ctx, 0, 0, s.scale * 2.4, 0, [[0, "#2a8a3c"], [1, "#c8ff7a"]]), s.alpha * 0.95, "rgba(12,50,20,0.5)", 0.8);
        ctx.restore();
      } else {
        ell(ctx, px, py, s.scale * 0.6, s.scale * 0.6);
        paint(ctx, col, s.alpha);
      }
    }
  }
  if (diss > 0.002) seedRestRing(ctx, d, S, diss, easeOutCubic(diss));
}

function seedRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H } = d;
  const S = Math.min(W, H);
  const br = d.reduced ? 0 : Math.sin(d.t * 0.0024);
  glow(ctx, x, y, Math.max(W, H) * 0.62, "#9dff4f", 0.085 + 0.02 * br);
  glow(ctx, x, y, S * 0.42, "#ffe08a", 0.055 + 0.02 * br);
  seedRestRing(ctx, d, S, 1, 1);
}

function seedTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, SEED_COLS, 1.06);
  const { ctx, x, y, W, H, t } = d;
  const fade0 = 1 - clamp01(d.tail01);
  const fade = fade0 * fade0;
  if (fade <= 0.004) return;
  const S = Math.min(W, H);
  const rx = W * 0.54, ry = H * 0.54;
  const drift = Math.min(30, (Math.max(0, d.tailAge) / 1000) * 15);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.8 + Math.sin(t * 0.0013 + i * 1.8) * 0.14;
    const px = x + Math.cos(a) * (rx + drift * (0.35 + 0.12 * (i % 3)));
    const py = y + Math.sin(a) * (ry + drift * 0.7) - drift * 0.6;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.0038 + i * 2.4);
    const len = S * 0.09 * (0.7 + 0.3 * tw);
    ctx.save();
    ctx.translate(fin(px), fin(py));
    ctx.rotate(fin(a + 0.7 + Math.sin(t * 0.0018 + i) * 0.55));
    leaf(ctx, len, len * 0.42, fade * (0.55 + 0.3 * tw), "#2a8a3c", "#5fd05e", "#d4ff8e", true);
    ctx.restore();
    const a2 = a + 0.5;
    glow(ctx, x + Math.cos(a2) * (rx * 0.95 + drift * 0.6), y + Math.sin(a2) * (ry * 0.95 + drift * 0.6) - drift * 0.95, Math.max(1.5, S * 0.03), i % 2 ? "#ffe08a" : "#c8ff8a", fade * 0.7);
  }
}

export const drawSeed: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 28, {
    speedMin: 0.4, speedMax: 1.15, sizeMin: 2.2, sizeMax: 5.6, delayMax: 120, drag: 2.3, gravity: 0.42, lifeMin: 0.6, lifeMax: 1.3, spinMax: 7,
  });
  if (d.inTail) { seedTail(d, ps); return; }
  if (d.final) { seedRest(d); return; }
  seedFrame(d, ps);
};

/* ========================================================================== */
/* 3 · butterfly (mariposa)                                                    */
/* ========================================================================== */

const BUTTERFLY_COLS = ["#5af0ff", "#ffd447", "#ff7ad8", "#b28cff", "#ffffff"];

/** Punto de ala: espeja en X según `side`, comprime el ancho por `wx` y gira `ang`. */
function wPt(ox: number, oy: number, side: number, wx: number, ang: number, lx: number, ly: number): [number, number] {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [ox + side * (lx * wx * c - ly * s), oy + lx * wx * s + ly * c];
}

function butterflyWing(
  ctx: CanvasRenderingContext2D, ox: number, oy: number, side: number, wx: number, ang: number, S: number, fore: boolean, alpha: number,
): void {
  if (!(alpha > 0.004)) return;
  const P = (lx: number, ly: number): [number, number] => wPt(ox, oy, side, wx, ang, lx * S, ly * S);
  const mv = (p: [number, number]): void => { ctx.moveTo(fin(p[0]), fin(p[1])); };
  const bz = (c1: [number, number], c2: [number, number], p: [number, number]): void => {
    ctx.bezierCurveTo(fin(c1[0]), fin(c1[1]), fin(c2[0]), fin(c2[1]), fin(p[0]), fin(p[1]));
  };
  const na = P(0.14, 0.16);
  ell(ctx, na[0], na[1], Math.max(0.5, S * 0.1 * wx), Math.max(0.5, S * 0.06), ang);
  paint(ctx, "rgba(255,255,255,0.08)", alpha * 0.6);
  if (fore) {
    /* ala delantera: triángulo redondeado grande */
    ctx.beginPath();
    mv(P(0, -0.02));
    bz(P(0.1, -0.3), P(0.3, -0.44), P(0.46, -0.34));
    bz(P(0.54, -0.24), P(0.46, -0.04), P(0.3, 0.02));
    bz(P(0.18, 0.05), P(0.06, 0.03), P(0, 0.02));
    ctx.closePath();
    const g0 = P(0, 0), g1 = P(0.5, -0.3);
    paint(ctx, lin(ctx, g0[0], g0[1], g1[0], g1[1], [[0, "#5a22c8"], [0.45, "#3f8cff"], [0.8, "#5af0ff"], [1, "#dcfbff"]]), alpha, "#1c0f4a", Math.max(1, S * 0.02));
    /* nerviaciones */
    const v0 = P(0.06, -0.02);
    seg(ctx, v0[0], v0[1], P(0.4, -0.3)[0], P(0.4, -0.3)[1], "rgba(18,10,58,0.45)", S * 0.012, alpha);
    seg(ctx, v0[0], v0[1], P(0.38, -0.08)[0], P(0.38, -0.08)[1], "rgba(18,10,58,0.4)", S * 0.012, alpha);
    seg(ctx, v0[0], v0[1], P(0.2, -0.3)[0], P(0.2, -0.3)[1], "rgba(18,10,58,0.35)", S * 0.012, alpha);
    /* manchas: oro, magenta y destello blanco */
    const s1 = P(0.3, -0.23), s2 = P(0.18, -0.09), s3 = P(0.42, -0.3);
    ell(ctx, s1[0], s1[1], S * 0.06 * wx, S * 0.06);
    paint(ctx, "#ffd447", alpha * 0.95, "#6a3a08", Math.max(0.8, S * 0.012));
    ell(ctx, s1[0] - S * 0.015, s1[1] - S * 0.018, S * 0.02 * wx, S * 0.02);
    paint(ctx, "#fff6c8", alpha * 0.85);
    ell(ctx, s2[0], s2[1], S * 0.038 * wx, S * 0.038);
    paint(ctx, "#ff7ad8", alpha * 0.92);
    ell(ctx, s3[0], s3[1], S * 0.022 * wx, S * 0.022);
    paint(ctx, "#ffffff", alpha * 0.85);
  } else {
    /* ala trasera: lóbulo redondeado con proyección inferior */
    ctx.beginPath();
    mv(P(0, 0.02));
    bz(P(0.08, 0.04), P(0.26, 0.04), P(0.32, 0.12));
    bz(P(0.37, 0.2), P(0.27, 0.35), P(0.14, 0.31));
    bz(P(0.06, 0.27), P(0.02, 0.14), P(0, 0.06));
    ctx.closePath();
    const g0 = P(0, 0.04), g1 = P(0.3, 0.3);
    paint(ctx, lin(ctx, g0[0], g0[1], g1[0], g1[1], [[0, "#ff7ad8"], [0.5, "#a45cff"], [1, "#5af0ff"]]), alpha, "#1c0f4a", Math.max(1, S * 0.018));
    const v0 = P(0.05, 0.08);
    seg(ctx, v0[0], v0[1], P(0.26, 0.22)[0], P(0.26, 0.22)[1], "rgba(18,10,58,0.4)", S * 0.012, alpha);
    const h1 = P(0.17, 0.2), h2 = P(0.25, 0.12);
    ell(ctx, h1[0], h1[1], S * 0.042 * wx, S * 0.042);
    paint(ctx, "#ffd447", alpha * 0.95, "#6a3a08", Math.max(0.8, S * 0.01));
    ell(ctx, h2[0], h2[1], S * 0.024 * wx, S * 0.024);
    paint(ctx, "#ffffff", alpha * 0.85);
  }
}

function butterflyBody(ctx: CanvasRenderingContext2D, cx: number, cy: number, S: number, alpha: number, tilt: number): void {
  ctx.save();
  ga(ctx, alpha);
  ctx.translate(fin(cx), fin(cy));
  ctx.rotate(fin(tilt));
  /* antenas con punta dorada */
  ctx.strokeStyle = "#2a1648";
  ctx.lineWidth = pos(S * 0.014);
  for (let i = -1; i <= 1; i += 2) {
    ctx.beginPath();
    ctx.moveTo(fin(i * S * 0.02), fin(-S * 0.2));
    ctx.quadraticCurveTo(fin(i * S * 0.09), fin(-S * 0.36), fin(i * S * 0.15), fin(-S * 0.4));
    ctx.stroke();
  }
  for (let i = -1; i <= 1; i += 2) {
    ell(ctx, i * S * 0.15, -S * 0.4, S * 0.02, S * 0.02);
    paint(ctx, "#ffd447", 0.95);
  }
  /* abdomen segmentado */
  ell(ctx, 0, S * 0.1, S * 0.048, S * 0.17);
  paint(ctx, lin(ctx, -S * 0.05, 0, S * 0.05, S * 0.28, [[0, "#5a3a8a"], [0.5, "#2e1a52"], [1, "#180c2e"]]), 1, "rgba(150,230,255,0.4)", Math.max(0.8, S * 0.01));
  for (let i = 0; i < 3; i++) {
    ell(ctx, 0, S * (0.07 + i * 0.055), S * 0.043, S * 0.008);
    paint(ctx, "rgba(150,230,255,0.38)", 1);
  }
  /* tórax, cabeza y brillo */
  ell(ctx, 0, -S * 0.07, S * 0.062, S * 0.088);
  paint(ctx, rad(ctx, -S * 0.02, -S * 0.1, S * 0.13, [[0, "#7a58b8"], [0.55, "#3a2266"], [1, "#180c2e"]]), 1, "rgba(150,230,255,0.45)", Math.max(0.8, S * 0.01));
  ell(ctx, 0, -S * 0.185, S * 0.045, S * 0.042);
  paint(ctx, "#2e1a52", 1, "rgba(150,230,255,0.45)", Math.max(0.8, S * 0.01));
  ell(ctx, -S * 0.02, -S * 0.09, S * 0.016, S * 0.045, -0.25);
  paint(ctx, "rgba(255,255,255,0.5)", 0.8);
  ctx.restore();
}

/** Mariposa completa: alas traseras + delanteras (con aleteo), cuerpo y antenas. */
function butterflyDraw(
  ctx: CanvasRenderingContext2D, cx: number, cy: number, S: number, scale: number, wk: number, fAge: number, alpha: number, tilt: number,
): void {
  if (!(alpha > 0.004) || wk <= 0.02) return;
  const c = Math.cos(fAge * PI);
  const wx = pos(wk * scale * (0.26 + 0.74 * Math.abs(c)));
  const ang = 0.12 * Math.sin(fAge * PI * 2 + 0.5);
  const s = S * scale;
  const ox = cx, oy = cy - 0.03 * s;
  for (let pass = 0; pass < 2; pass++) {
    for (let sgn = -1; sgn <= 1; sgn += 2) butterflyWing(ctx, ox, oy, sgn, wx, ang, s, pass === 1, alpha);
  }
  butterflyBody(ctx, cx, cy, s, alpha, tilt);
}

/** Mitad de la crisálida (valva) que se pela girando alrededor de la punta superior. */
function chrysHalf(ctx: CanvasRenderingContext2D, side: number, S: number, peel: number, alpha: number): void {
  const cw = S * 0.17, ht = S * 0.32, hb = S * 0.34;
  ctx.save();
  ctx.translate(0, -ht);
  ctx.rotate(fin(side * 0.95 * peel));
  ctx.translate(0, ht);
  ctx.beginPath();
  ctx.moveTo(0, -ht);
  ctx.bezierCurveTo(fin(side * cw * 0.95), -ht + S * 0.02, fin(side * cw * 1.12), -S * 0.1, fin(side * cw), S * 0.06);
  ctx.bezierCurveTo(fin(side * cw * 0.82), hb - S * 0.07, fin(side * cw * 0.34), hb, 0, hb);
  const zx = [0.035, -0.028, 0.03, -0.02];
  const zy = [hb - S * 0.16, hb - S * 0.32, -S * 0.02, -ht + S * 0.13];
  for (let i = 0; i < 4; i++) ctx.lineTo(fin(S * zx[i]), fin(zy[i]));
  ctx.closePath();
  paint(ctx, lin(ctx, 0, -ht, 0, hb, [[0, "#9af7d6"], [0.35, "#2fc0a4"], [0.72, "#1e7d92"], [1, "#14405f"]]), alpha, "rgba(255,232,140,0.8)", Math.max(1, S * 0.018));
  for (let j = 0; j < 3; j++) {
    const yy = -S * 0.14 + j * S * 0.16;
    ctx.save();
    ga(ctx, alpha * 0.6);
    ctx.strokeStyle = "rgba(8,48,64,0.6)";
    ctx.lineWidth = pos(S * 0.015);
    ctx.beginPath();
    ctx.moveTo(fin(side * S * 0.012), fin(yy));
    ctx.quadraticCurveTo(fin(side * cw * 0.55), fin(yy + S * 0.05), fin(side * cw * 0.82), fin(yy - S * 0.01));
    ctx.stroke();
    ctx.restore();
  }
  ell(ctx, side * cw * 0.34, hb - S * 0.1, S * 0.03, S * 0.022, side * 0.4);
  paint(ctx, "rgba(255,226,122,0.85)", alpha * 0.85);
  ctx.restore();
}

function butterflyRestRing(ctx: CanvasRenderingContext2D, d: EffectDrawCtx, S: number, alpha: number, reach: number): void {
  if (alpha <= 0.004) return;
  for (let i = 0; i < 10; i++) {
    const [px, py] = ringPos(d, i, 10, 0.08 + 0.05 * (i % 2), reach);
    const tw = 0.6 + 0.4 * (d.reduced ? 1 : Math.sin(d.t * 0.0034 + i * 2.2));
    if (i % 2 === 0) {
      drawSparkle(ctx, px, py, S * 0.055 * (0.65 + 0.35 * tw), (d.reduced ? 0 : d.t * 0.0012) + i * 0.7, i % 4 === 0 ? "#ffe27a" : "#9af7ff", alpha * (0.45 + 0.38 * tw));
    } else {
      const a = Math.atan2(py - d.y, px - d.x);
      ctx.save();
      ctx.translate(fin(px), fin(py));
      ctx.rotate(fin(a + 1.3 + (d.reduced ? 0 : Math.sin(d.t * 0.0017 + i) * 0.4)));
      petal(ctx, S * 0.085 * (0.7 + 0.3 * tw), S * 0.045 * (0.7 + 0.3 * tw), "#b03ac8", "#ff7ad8", "#ffe1f4", alpha * (0.45 + 0.3 * tw));
      ctx.restore();
    }
  }
}

function butterflyFrame(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u } = d;
  const S = Math.min(W, H), hh = H * 0.5, hw = W * 0.5;
  const ant = phase(u, 0, 0.2);
  const leave = easeInOutCubic(phase(u, 0.8, 1));
  const fa = 1 - phase(u, 0.84, 1);
  const twigA = 1 - phase(u, 0.44, 0.68);
  const peel = easeOutCubic(phase(u, 0.2, 0.44));
  const shellA = (1 - phase(u, 0.44, 0.62)) * fa;
  const br = d.reduced ? 0 : Math.sin(d.t * 0.002);
  plate(d, "#6fd8ee", "#3a3a9c", "#191240", "#ffe27a", 0.24, mixHex("#5af0ff", "#ffd447", ant * 0.7));
  glow(ctx, x, y, Math.max(W, H) * 0.62, "#5af0ff", (0.08 + 0.02 * br) * (0.55 + 0.45 * ant));
  glow(ctx, x, y, S * 0.42, "#ffd447", (0.05 + 0.02 * br) * ant + 0.06 * fa);
  const cyC = y + S * 0.06;
  const twigY = y - hh * 0.74;
  const wig = Math.sin(ant * 18) * 0.13 * easeInQuad(ant) + wobble(phase(u, 0.2, 0.4) * 0.3, 3, 5) * 0.08;
  /* ramita e hilos de seda (se desvanecen al salir la mariposa) */
  if (twigA > 0.004) {
    ctx.save();
    ga(ctx, twigA);
    ctx.strokeStyle = lin(ctx, x - hw * 0.8, twigY, x + hw * 0.4, twigY - S * 0.1, [[0, "#4a2c14"], [0.5, "#7a4a22"], [1, "#b07a3e"]]);
    ctx.lineWidth = pos(S * 0.055);
    ctx.beginPath();
    ctx.moveTo(fin(x - hw * 0.82), fin(twigY + S * 0.05));
    ctx.bezierCurveTo(fin(x - hw * 0.3), fin(twigY - S * 0.08), fin(x + hw * 0.1), fin(twigY - S * 0.02), fin(x + hw * 0.42), fin(twigY - S * 0.1));
    ctx.stroke();
    ctx.strokeStyle = "rgba(226,180,120,0.55)";
    ctx.lineWidth = pos(S * 0.018);
    ctx.beginPath();
    ctx.moveTo(fin(x - hw * 0.78), fin(twigY + S * 0.032));
    ctx.bezierCurveTo(fin(x - hw * 0.3), fin(twigY - S * 0.096), fin(x + hw * 0.1), fin(twigY - S * 0.036), fin(x + hw * 0.38), fin(twigY - S * 0.114));
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(fin(x + hw * 0.34), fin(twigY - S * 0.09));
    ctx.rotate(0.6);
    leaf(ctx, S * 0.2, S * 0.06, twigA, "#2a8a3c", "#4bbf52", "#c6f77e", true);
    ctx.restore();
    /* hilos: se tensan y vibran con la anticipación */
    const tx = x - S * 0.05, ty = twigY + S * 0.02;
    const topX = x + S * 0.32 * Math.sin(wig), topY = cyC - S * 0.32 * Math.cos(wig);
    const vib = (d.reduced ? 0 : Math.sin(d.t * 0.03) * S * 0.006 * ant);
    const silkA = twigA * (0.62 + 0.32 * ant);
    seg(ctx, tx, ty, topX, topY, "rgba(255,255,255,0.85)", Math.max(1, S * 0.02), silkA);
    ctx.save();
    ga(ctx, silkA * 0.7);
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = pos(Math.max(0.8, S * 0.013));
    ctx.beginPath();
    ctx.moveTo(fin(x - hw * 0.5), fin(twigY + S * 0.0));
    ctx.quadraticCurveTo(fin((x - hw * 0.5 + topX) * 0.5), fin((twigY + topY) * 0.5 + S * 0.02 + vib), fin(topX), fin(topY));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fin(x + hw * 0.3), fin(twigY - S * 0.07));
    ctx.quadraticCurveTo(fin((x + hw * 0.3 + topX) * 0.5), fin((twigY - S * 0.07 + topY) * 0.5 + S * 0.02 - vib), fin(topX), fin(topY));
    ctx.stroke();
    ctx.restore();
  }
  /* resplandor interior que asoma con la anticipación */
  glow(ctx, x, cyC, S * 0.36, "#ffd447", (0.16 + 0.42 * easeOutQuad(ant)) * fa + pulseBell(u, 0.28, 0.06) * 0.5);
  /* mariposa: emerge desde detrás de las valvas y luego pasa delante */
  const rise = easeOutCubic(phase(u, 0.3, 0.62));
  const hoverK = phase(u, 0.55, 0.8);
  const bob = (d.reduced ? 0 : Math.sin(d.t * 0.0028)) * S * 0.03 * hoverK * (1 - leave);
  const bx = x + (d.reduced ? 0 : Math.sin(d.t * 0.0021)) * S * 0.04 * hoverK * (1 - leave);
  const by = lerp(lerp(cyC - S * 0.04, y - H * 0.1, rise), y - (hh + S * 0.42), leave) + bob;
  const bScale = lerp(1, 0.88, leave);
  const wk = easeOutBack(phase(u, 0.3, 0.66), 2);
  const fAge = easeOutCubic(phase(u, 0.3, 1)) * 7 + (d.reduced ? 0 : Math.sin(d.t * 0.002) * 1.2 * phase(u, 0.62, 1));
  const bA = phase(u, 0.28, 0.36) * lerp(1, 0.85, leave);
  const tilt = (wobble(phase(u, 0.3, 1) * 0.5, 2.2, 3) * 0.16 + (d.reduced ? 0 : Math.sin(d.t * 0.0021 + 1) * 0.05 * hoverK)) * (1 - leave);
  const bOn = wk > 0.02 && bA > 0.004 && fa > 0.004;
  if (bOn && u < 0.42) butterflyDraw(ctx, bx, by, S, bScale, wk, fAge, bA * fa, tilt);
  /* crisálida en dos valvas que se pelan */
  if (shellA > 0.004) {
    ctx.save();
    ctx.translate(fin(x), fin(cyC));
    ctx.rotate(fin(wig));
    const sc = 1 + 0.06 * pulseBell(ant, 0.82, 0.18) + 0.03 * easeInQuad(ant);
    ctx.scale(pos(sc), pos(sc));
    for (let i = 0; i < 2; i++) chrysHalf(ctx, i === 0 ? -1 : 1, S, peel, shellA);
    /* luz que atraviesa la cubierta */
    ell(ctx, 0, S * 0.02, S * 0.12, S * 0.24);
    paint(ctx, rad(ctx, 0, 0, S * 0.26, [[0, "#fff6c8"], [0.5, "rgba(255,212,71,0.45)"], [1, "rgba(255,212,71,0)"]]), shellA * (0.16 + 0.55 * easeOutQuad(ant)) * (1 - peel));
    ell(ctx, 0, -S * 0.02, S * 0.016 + S * 0.05 * peel, S * 0.28);
    paint(ctx, "rgba(255,246,200,0.85)", shellA * (0.22 + 0.6 * ant));
    ctx.restore();
  }
  if (bOn && u >= 0.42) butterflyDraw(ctx, bx, by, S, bScale, wk, fAge, bA * fa, tilt);
  /* onda de choque del nacimiento */
  const k = phase(u, 0.34, 0.68);
  if (k > 0 && k < 1) {
    ctx.save();
    ga(ctx, (1 - k) * 0.55 * fa);
    ctx.strokeStyle = "#ffe27a";
    ctx.lineWidth = pos(Math.max(1, S * 0.035 * (1 - k * 0.6)));
    ell(ctx, x, cyC, S * (0.2 + 0.62 * easeOutCubic(k)), S * (0.17 + 0.56 * easeOutCubic(k)));
    ctx.stroke();
    ctx.restore();
  }
  /* escamas y polvo de luz */
  const age = phase(u, 0.3, 1) * d.durationMs;
  if (age > 0) {
    const dist = Math.max(W, H) * 0.5;
    for (let i = 0; i < ps.length; i++) {
      const s = particleAt(ps[i], age, dist);
      if (!s || s.alpha <= 0.004) continue;
      const col = BUTTERFLY_COLS[i % BUTTERFLY_COLS.length];
      const px = x + s.x, py = cyC + s.y;
      if (i % 4 === 0) { glow(ctx, px, py, Math.max(1.5, s.scale * 1.9), col, s.alpha * 0.8); continue; }
      if (i % 4 === 1) {
        drawSparkle(ctx, px, py, Math.max(0.5, s.scale * 1.5), s.rot + i, col, s.alpha * 0.95);
      } else if (i % 4 === 2) {
        ctx.save();
        ctx.translate(fin(px), fin(py));
        ctx.rotate(fin(s.rot));
        ell(ctx, 0, 0, s.scale * 1.25, s.scale * 0.55);
        paint(ctx, col, s.alpha * 0.95, "rgba(255,255,255,0.5)", 0.8);
        ctx.restore();
      } else {
        ell(ctx, px, py, s.scale * 0.55, s.scale * 0.55);
        paint(ctx, col, s.alpha);
      }
    }
  }
  if (leave > 0.002) butterflyRestRing(ctx, d, S, leave, easeOutCubic(leave));
}

function butterflyRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H } = d;
  const S = Math.min(W, H), hh = H * 0.5;
  const br = d.reduced ? 0 : Math.sin(d.t * 0.002);
  glow(ctx, x, y, Math.max(W, H) * 0.62, "#5af0ff", 0.08 + 0.02 * br);
  glow(ctx, x, y, S * 0.42, "#ffd447", 0.06 + 0.02 * br);
  butterflyRestRing(ctx, d, S, 1, 1);
  /* mariposa posada en el borde superior, fuera de la caja de contenido */
  const fAge = 7 + (d.reduced ? 0 : Math.sin(d.t * 0.002) * 1.2);
  const tilt = (d.reduced ? 0 : Math.sin(d.t * 0.0021 + 1)) * 0.05;
  const bob = (d.reduced ? 0 : Math.sin(d.t * 0.0028)) * S * 0.025;
  butterflyDraw(ctx, x, y - (hh + S * 0.42) + bob, S, 0.88, 1, fAge, 0.85, tilt);
}

function butterflyTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, BUTTERFLY_COLS, 1.06);
  const { ctx, x, y, W, H, t } = d;
  const fade0 = 1 - clamp01(d.tail01);
  const fade = fade0 * fade0;
  if (fade <= 0.004) return;
  const S = Math.min(W, H);
  const rx = W * 0.55, ry = H * 0.55;
  const drift = Math.min(30, (Math.max(0, d.tailAge) / 1000) * 15);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.3 + Math.sin(t * 0.0014 + i * 1.6) * 0.2;
    const px = x + Math.cos(a) * (rx + drift * (0.35 + 0.12 * (i % 3)));
    const py = y + Math.sin(a) * (ry + drift * 0.7) - drift * 0.7 + Math.sin(t * 0.005 + i * 2) * S * 0.03;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.0052 + i * 2.1);
    if (i % 2 === 0) {
      drawSparkle(ctx, px, py, S * 0.05 * (0.6 + 0.4 * tw), t * 0.001 + i, i % 4 === 0 ? "#ffe27a" : "#9af7ff", fade * (0.5 + 0.4 * tw));
    } else {
      ctx.save();
      ctx.translate(fin(px), fin(py));
      ctx.rotate(fin(a + 1.1 + Math.sin(t * 0.002 + i) * 0.6));
      petal(ctx, S * 0.075 * (0.7 + 0.3 * tw), S * 0.04 * (0.7 + 0.3 * tw), "#b03ac8", "#ff7ad8", "#ffe1f4", fade * (0.5 + 0.3 * tw));
      ctx.restore();
    }
  }
}

export const drawButterfly: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 30, {
    speedMin: 0.4, speedMax: 1.2, sizeMin: 2, sizeMax: 5.2, delayMax: 140, drag: 2.6, gravity: -0.06, lifeMin: 0.65, lifeMax: 1.4, spinMax: 7,
  });
  if (d.inTail) { butterflyTail(d, ps); return; }
  if (d.final) { butterflyRest(d); return; }
  butterflyFrame(d, ps);
};
