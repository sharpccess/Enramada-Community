/**
 * Efectos clásicos (9): alien-egg, pumpkin, gift, heart-bloom, crypt, confetti,
 * portal, blast y candle. Coreografía multi-fase con física (anticipación,
 * acción, impacto y asentamiento) en Canvas 2D puro: sin estado de módulo,
 * determinista (rng fijado por el motor antes de ramificar) y compatible con
 * contextos 2D falsos (sólo métodos/props estándar, sin valores no finitos).
 *
 * Fases (u 0..1): 0–0.20 anticipación · 0.20–0.55 acción · 0.55–0.80 impacto ·
 * 0.80–1.00 asentamiento. La cáscara opaca cubre toda la caja W×H mientras
 * u ≤ 0.20 y en `closed`; en `final`/`inTail` sólo quedan adornos translúcidos.
 */
import {
  clamp01,
  easeInCubic,
  easeInOutCubic,
  easeInQuad,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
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
  heartPath,
  mixHex,
  rr,
  starPath,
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

function fillEll(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, fill: Fill, alpha = 1, rot = 0): void {
  if (!(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  ell(ctx, cx, cy, rx, ry, rot);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function ringEll(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, col: string, lw: number, alpha = 1, rot = 0): void {
  if (!(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  ctx.strokeStyle = col;
  ctx.lineWidth = pos(lw);
  ell(ctx, cx, cy, rx, ry, rot);
  ctx.stroke();
  ctx.restore();
}

/** Superelipse (huevo/lóbulo orgánico) como polilínea cerrada. */
function superEll(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, n = 2.5, rot = 0, segs = 40): void {
  const a = pos(rx);
  const b = pos(ry);
  const e = 2 / Math.max(2, fin(n, 2.5));
  const cr = Math.cos(fin(rot));
  const sr = Math.sin(fin(rot));
  ctx.beginPath();
  for (let i = 0; i < segs; i++) {
    const th = (i / segs) * TAU;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const px = Math.sign(c) * Math.pow(Math.abs(c), e) * a;
    const py = Math.sign(s) * Math.pow(Math.abs(s), e) * b;
    const qx = fin(cx) + px * cr - py * sr;
    const qy = fin(cy) + px * sr + py * cr;
    if (i === 0) ctx.moveTo(qx, qy);
    else ctx.lineTo(qx, qy);
  }
  ctx.closePath();
}

function poly(ctx: CanvasRenderingContext2D, pts: readonly (readonly [number, number])[], close = true): void {
  ctx.beginPath();
  let started = false;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!p) continue;
    if (!started) {
      ctx.moveTo(fin(p[0]), fin(p[1]));
      started = true;
    } else ctx.lineTo(fin(p[0]), fin(p[1]));
  }
  if (close) ctx.closePath();
}

function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string, lw: number, alpha = 1): void {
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

function curve(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, c1x: number, c1y: number, c2x: number, c2y: number, x1: number, y1: number,
  col: string, lw: number, alpha = 1,
): void {
  if (!(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  ctx.strokeStyle = col;
  ctx.lineWidth = pos(lw);
  ctx.beginPath();
  ctx.moveTo(fin(x0), fin(y0));
  ctx.bezierCurveTo(fin(c1x), fin(c1y), fin(c2x), fin(c2y), fin(x1), fin(y1));
  ctx.stroke();
  ctx.restore();
}

/** Bloque transformado con save/restore garantizado. */
function xf(ctx: CanvasRenderingContext2D, tx: number, ty: number, rot: number, sx: number, sy: number, fn: () => void): void {
  ctx.save();
  ctx.translate(fin(tx), fin(ty));
  if (rot) ctx.rotate(fin(rot));
  ctx.scale(pos(sx), pos(sy));
  fn();
  ctx.restore();
}

/** Rayo/lengüeta afilada de (x0,y0) a (x1,y1). */
function ray(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, fill: Fill, alpha = 1): void {
  if (!(alpha > 0.004)) return;
  const ax = fin(x0);
  const ay = fin(y0);
  const bx = fin(x1);
  const by = fin(y1);
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const a0 = pos(w0);
  const a1 = Math.max(0, fin(w1));
  ctx.save();
  ga(ctx, alpha);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(ax + nx * a0, ay + ny * a0);
  ctx.lineTo(bx + nx * a1, by + ny * a1);
  ctx.lineTo(bx - nx * a1, by - ny * a1);
  ctx.lineTo(ax - nx * a0, ay - ny * a0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Cinta como polilínea engrosada con ancho variable (tramos rectos entre puntos). */
function ribbonStrip(
  ctx: CanvasRenderingContext2D,
  pts: readonly (readonly [number, number])[],
  w0: number,
  w1: number,
  fill: Fill,
  alpha = 1,
  outline?: string,
): void {
  const n = pts.length;
  if (n < 2 || !(alpha > 0.004)) return;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let tx = fin(b[0]) - fin(a[0]);
    let ty = fin(b[1]) - fin(a[1]);
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    const w = lerp(fin(w0), fin(w1), i / (n - 1)) * 0.5;
    left.push([fin(pts[i][0]) + nx * w, fin(pts[i][1]) + ny * w]);
    right.push([fin(pts[i][0]) - nx * w, fin(pts[i][1]) - ny * w]);
  }
  ctx.save();
  ga(ctx, alpha);
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, Math.min(pos(w0), pos(w1)) * 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

/** Pétalo/hoja: base en (0,0), punta en (bend·len, -len). */
function petalPath(ctx: CanvasRenderingContext2D, len: number, wid: number, bend = 0): void {
  const L = pos(len);
  const Wd = pos(wid);
  const b = fin(bend) * L;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(Wd, -L * 0.24, Wd * 0.9 + b, -L * 0.72, b, -L);
  ctx.bezierCurveTo(-Wd * 0.9 + b, -L * 0.72, -Wd, -L * 0.24, 0, 0);
  ctx.closePath();
}

/** Llama estilizada: base en (0,0), punta en (sway·h, -h). */
function flamePath(ctx: CanvasRenderingContext2D, w: number, h: number, sway: number): void {
  const Wd = pos(w);
  const Hh = pos(h);
  const s = fin(sway);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(Wd, -Hh * 0.1, Wd * 0.95 + s * Hh * 0.25, -Hh * 0.55, s * Hh, -Hh);
  ctx.bezierCurveTo(-Wd * 0.5 + s * Hh * 0.3, -Hh * 0.6, -Wd * 0.95, -Hh * 0.16, 0, 0);
  ctx.closePath();
}

/** Rayo eléctrico determinista entre dos puntos (jitter por semilla/tiempo). */
function boltPath(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, x1: number, y1: number,
  seed: number, t: number, jag: number, steps = 6,
): void {
  const dx = fin(x1) - fin(x0);
  const dy = fin(y1) - fin(y0);
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(fin(x0), fin(y0));
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const w = Math.sin(t * 0.031 + seed * 7.3 + i * 2.1) * Math.cos(t * 0.017 + seed * 3.1 + i * 1.3);
    const off = w * jag * Math.sin(f * PI);
    ctx.lineTo(fin(x0) + dx * f + nx * off, fin(y0) + dy * f + ny * off);
  }
  ctx.lineTo(fin(x1), fin(y1));
}

/* ========================================================================== */
/* 1 · alien-egg                                                               */
/* ========================================================================== */

const ALIEN_COLS = ["#b9ff7a", "#5cffc0", "#eaffc4", "#7ad9ff"];
const EGG_CRACKS: readonly (readonly (readonly [number, number])[])[] = [
  [[0.0, -0.02], [-0.04, -0.1], [0.03, -0.17], [-0.02, -0.25], [0.05, -0.33]],
  [[0.0, -0.02], [0.07, -0.05], [0.12, -0.13], [0.2, -0.12], [0.27, -0.2]],
  [[0.0, -0.02], [-0.08, -0.04], [-0.14, 0.02], [-0.22, -0.01], [-0.3, 0.06]],
  [[0.0, -0.02], [0.05, 0.05], [0.11, 0.1], [0.16, 0.19], [0.25, 0.24]],
  [[0.0, -0.02], [-0.03, 0.07], [-0.1, 0.12], [-0.12, 0.21], [-0.2, 0.28]],
];

function eggCracks(ctx: CanvasRenderingContext2D, W: number, H: number, crack: number, t: number): void {
  const ox = 0;
  const oy = -H * 0.02;
  for (let c = 0; c < EGG_CRACKS.length; c++) {
    const pts = EGG_CRACKS[c];
    const k = clamp01(crack * 1.3 - c * 0.07);
    if (k <= 0.01) continue;
    const maxSeg = (pts.length - 1) * k;
    const p0 = pts[0];
    let lx = ox + p0[0] * W;
    let ly = oy + p0[1] * H;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    for (let i = 1; i < pts.length; i++) {
      const f = clamp01(maxSeg - (i - 1));
      if (f <= 0) break;
      const px = ox + pts[i][0] * W;
      const py = oy + pts[i][1] * H;
      lx = lx + (px - lx) * f;
      ly = ly + (py - ly) * f;
      ctx.lineTo(lx, ly);
    }
    ctx.strokeStyle = "rgba(14,8,4,0.85)";
    ctx.lineWidth = Math.max(2.2, W * 0.03);
    ctx.stroke();
    ctx.strokeStyle = "#8dff6a";
    ctx.lineWidth = Math.max(1.2, W * 0.014);
    ctx.stroke();
    ctx.strokeStyle = `rgba(244,255,214,${(0.55 + 0.35 * Math.sin(t * 0.02 + c * 1.7)).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.8, W * 0.007);
    ctx.stroke();
    if (k > 0.98) glow(ctx, lx, ly, Math.max(5, W * 0.07), "#eaffc4", 0.55);
  }
}

function eggBody(ctx: CanvasRenderingContext2D, W: number, H: number, charge: number, crack: number, t: number): void {
  const r = Math.min(W, H) * 0.34;
  /* 1) respaldo opaco: cubre exactamente W×H */
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#3c6a34"], [0.45, "#22422a"], [1, "#0c1810"]]);
  ctx.fill();
  ctx.strokeStyle = "#7fdc5c";
  ctx.lineWidth = Math.max(1.6, Math.min(W, H) * 0.022);
  ctx.stroke();
  /* 2) huevo orgánico */
  superEll(ctx, 0, H * 0.02, W * 0.455, H * 0.46, 2.35);
  ctx.fillStyle = lin(ctx, -W * 0.4, -H * 0.46, W * 0.36, H * 0.5, [
    [0, "#e6ffb0"], [0.26, "#a8e86a"], [0.58, "#4f9142"], [0.85, "#234a2a"], [1, "#122818"],
  ]);
  ctx.fill();
  /* 3) detalles recortados al huevo */
  ctx.save();
  superEll(ctx, 0, H * 0.02, W * 0.455, H * 0.46, 2.35);
  ctx.clip();
  for (let i = -3; i <= 3; i++) {
    const bx = i * W * 0.115;
    ctx.beginPath();
    ctx.moveTo(bx * 0.55, -H * 0.46);
    ctx.quadraticCurveTo(bx * 1.5, 0, bx * 0.55, H * 0.48);
    ctx.strokeStyle = i % 2 === 0 ? "rgba(12,40,20,0.36)" : "rgba(220,255,170,0.22)";
    ctx.lineWidth = Math.max(1.2, W * 0.018);
    ctx.stroke();
  }
  fillEll(ctx, -W * 0.2, H * 0.22, W * 0.12, H * 0.09, "rgba(16,48,24,0.4)", 1, -0.4);
  fillEll(ctx, W * 0.22, -H * 0.06, W * 0.09, H * 0.14, "rgba(16,48,24,0.32)", 1, 0.3);
  fillEll(ctx, W * 0.05, H * 0.3, W * 0.16, H * 0.07, "rgba(10,30,18,0.42)", 1, 0.1);
  const freck: readonly (readonly [number, number])[] = [
    [-0.28, -0.12], [-0.18, 0.05], [0.26, 0.16], [0.12, -0.22], [0.3, 0.02], [-0.08, 0.3], [0.1, 0.2],
  ];
  for (let i = 0; i < freck.length; i++) {
    const f = freck[i];
    fillEll(ctx, f[0] * W, f[1] * H, W * 0.022, W * 0.017, i % 3 === 0 ? "#eaffc4" : "#b9ff7a", 0.5 + 0.25 * Math.sin(t * 0.004 + i));
  }
  /* brillo húmedo */
  ctx.save();
  ctx.rotate(-0.55);
  fillEll(ctx, -W * 0.16, -H * 0.2, W * 0.16, H * 0.062, "rgba(255,255,255,0.55)", 1);
  fillEll(ctx, -W * 0.04, -H * 0.33, W * 0.05, H * 0.026, "rgba(255,255,255,0.5)", 1);
  ctx.restore();
  fillEll(ctx, 0, H * 0.43, W * 0.42, H * 0.11, "rgba(4,14,8,0.45)", 1);
  /* savia luminosa interior */
  if (charge > 0.01) {
    ctx.save();
    ga(ctx, charge);
    ctx.fillStyle = rad(ctx, 0, H * 0.04, Math.max(W, H) * 0.44, [
      [0, "rgba(214,255,150,0.9)"], [0.45, "rgba(110,255,150,0.38)"], [1, "rgba(60,200,120,0)"],
    ]);
    ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
    ctx.restore();
  }
  ctx.restore();
  /* 4) borde del huevo */
  superEll(ctx, 0, H * 0.02, W * 0.455, H * 0.46, 2.35);
  ctx.strokeStyle = "rgba(225,255,180,0.55)";
  ctx.lineWidth = Math.max(1.4, Math.min(W, H) * 0.02);
  ctx.stroke();
  if (crack > 0.004) eggCracks(ctx, W, H, crack, t);
}

function eggRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.002);
  glow(ctx, x, y, R * 1.5, "#3fe08a", 0.08 + 0.04 * b);
  const pts: readonly (readonly [number, number])[] = [[-0.5, -0.36], [0.5, -0.3], [0.52, 0.34], [-0.48, 0.4], [0.04, -0.52]];
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * W;
    const py = y + pts[i][1] * H;
    const tw = 0.45 + 0.4 * Math.sin(t * 0.003 + i * 1.9);
    drawSparkle(ctx, px, py, 3.2 + 1.2 * Math.sin(i * 2.1), i * 0.7 + t * 0.0004, ALIEN_COLS[i % ALIEN_COLS.length] || d.accent, 0.75 * tw);
  }
}

function eggTail(d: EffectDrawCtx, spores: readonly EffectParticle[], drops: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, spores, ALIEN_COLS, 1.04);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(32, (Math.max(0, tailAge) / 1000) * 16);
  for (let i = 0; i < 12; i++) {
    const p = drops.length > 0 ? drops[i % drops.length] : null;
    const ang = (p ? p.angle : i * 0.52) + Math.sin(t * 0.0016 + i * 1.3) * 0.14;
    const rise = drift * (0.6 + (p ? p.speed : 0.6) * 0.5);
    const rx = W * 0.57 + 5 + Math.sin(t * 0.002 + i * 2.2) * 5;
    const ry = H * 0.58 + 5;
    const px = x + Math.cos(ang) * rx;
    const py = y + Math.sin(ang) * ry - rise;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 1.7 + (p ? p.variant : 0));
    const col = ALIEN_COLS[(i + 1) % ALIEN_COLS.length] || accent;
    if (i % 3 === 0) drawSparkle(ctx, px, py, 2.6 + (p ? p.size * 0.5 : 2), t * 0.001 + i, col, fade * (0.35 + 0.45 * tw));
    else {
      glow(ctx, px, py, 2.6 + (p ? p.size * 0.7 : 3), col, fade * (0.3 + 0.5 * tw));
      fillEll(ctx, px, py, 1.3 + (p ? p.size * 0.22 : 1.5), 1.3 + (p ? p.size * 0.22 : 1.5), "#f4ffe0", fade * (0.4 + 0.4 * tw));
    }
  }
}

function eggFrame(d: EffectDrawCtx, spores: readonly EffectParticle[], drops: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const R = Math.max(W, H) * 0.5;
  if (u < 0.2) {
    /* --- anticipación: se balancea, se agrieta y se aplasta --- */
    const p = phase(u, 0, 0.2);
    const ae = easeInQuad(p);
    const ang = Math.sin(p * 19) * 0.09 * ae;
    const sx = 1 + 0.05 * ae * (1 + Math.sin(p * 15)) * 0.5 + 0.035 * ae;
    const sy = 1 - 0.045 * ae - 0.03 * Math.sin(p * 15) * ae;
    glow(ctx, x, y, R * (1.04 + 0.3 * p), "#6dff7a", 0.12 + 0.28 * p);
    xf(ctx, x, y, ang, sx, sy, () => {
      eggBody(ctx, W, H, p * (0.55 + 0.25 * Math.sin(t * 0.02)) * 0.8, p, t);
    });
    /* chispas de savia que escapan de las grietas */
    for (let i = 0; i < 5; i++) {
      const a = -PI * 0.5 + (i - 2) * 0.5;
      const d0 = R * (0.12 + 0.55 * ae);
      const px = x + Math.cos(a) * d0 * 0.7;
      const py = y - R * 0.08 + Math.sin(a) * d0;
      glow(ctx, px, py, 3 + p * 3, "#c9ff8a", p * (0.45 + 0.35 * Math.sin(t * 0.02 + i)));
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const k = phase(u, 0.2, 0.62);
  const open = easeOutExpo(k);
  const flash = pulseBell(u, 0.245, 0.055);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.004);
  const fadeBack = 1 - phase(u, 0.2, 0.34);

  /* respaldo opaco que se desvanece al abrirse */
  if (fadeBack > 0.004) {
    ctx.save();
    ga(ctx, fadeBack);
    const sh = 1 + 0.08 * phase(u, 0.2, 0.34);
    xf(ctx, x, y, 0, sh, sh, () => {
      rr(ctx, -W * 0.5, -H * 0.5, W, H, Math.min(W, H) * 0.34);
      ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#3c6a34"], [0.45, "#22422a"], [1, "#0c1810"]]);
      ctx.fill();
    });
    ctx.restore();
  }
  /* resplandor interior */
  glow(ctx, x, y, R * (0.8 + 0.4 * easeOutCubic(k)), "#3fe08a", (0.26 + 0.16 * breathe) * phase(u, 0.2, 0.36) * (1 - 0.3 * phase(u, 0.6, 0.95)));
  glow(ctx, x, y, R * (0.5 + 0.6 * open), "#eaffc4", flash * 0.9);

  /* membrana que se rompe */
  const cm = 1 - phase(u, 0.22, 0.48);
  if (cm > 0.004) {
    ctx.save();
    ga(ctx, cm);
    fillEll(ctx, x, y, R * (0.24 + 0.16 * open), R * (0.2 + 0.14 * open), rad(ctx, x, y, R * 0.44, [
      [0, "#f6ffe0"], [0.34, "#c9ff8a"], [0.68, "#5cffc0"], [1, "rgba(40,160,110,0)"],
    ]));
    ctx.restore();
  }
  /* ondas de choque */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.05, 0.6 + w * 0.08);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      ringEll(ctx, x, y, R * (0.24 + 0.86 * e), R * (0.2 + 0.76 * e), w === 0 ? "#d8ff9a" : "#5cffc0", (1 - kw) * 3.4 + 0.8, (1 - kw) * 0.7);
    }
  }
  /* líneas de velocidad del estallido */
  const sl = 1 - phase(u, 0.2, 0.46);
  if (sl > 0.004) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.26 + (i % 2) * 0.11;
      const r0 = R * (0.3 + 0.25 * easeOutCubic(phase(u, 0.2, 0.4)) + (i % 3) * 0.04);
      const r1 = r0 + R * (0.22 + 0.08 * (i % 4)) * easeOutCubic(1 - sl + 0.2);
      ray(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, 1.6, 0.3, i % 2 === 0 ? "#eaffc4" : "#7dffb0", sl * 0.6);
    }
  }
  /* pétalos (7) que se desprenden y caen */
  const N = 7;
  for (let i = 0; i < N; i++) {
    const kp = phase(u, 0.2 + i * 0.02, 0.54 + i * 0.02);
    if (kp <= 0) continue;
    const out = 1 - phase(u, 0.6 + i * 0.008, 0.86 + i * 0.008);
    if (out <= 0.004) continue;
    const ang = -PI * 0.5 + (i / N) * TAU + 0.24;
    const eo = easeOutBack(kp, 2.1);
    const rBase = R * (0.07 + 0.55 * easeOutExpo(kp));
    const len = R * (0.46 + 0.26 * eo);
    const wid = R * (0.2 + 0.1 * eo);
    const curl = (1 - eo) * 1.6 + wobble(kp * 0.9, 1.6, 2.2) * 0.22;
    ctx.save();
    ga(ctx, Math.min(1, kp * 5) * out);
    ctx.translate(x + Math.cos(ang) * rBase, y + Math.sin(ang) * rBase + H * 0.16 * phase(u, 0.56, 0.9) * (0.5 + (i % 3) * 0.25));
    ctx.rotate(ang + PI * 0.5 + curl);
    ctx.scale(1, pos(0.55 + 0.45 * easeOutCubic(kp)));
    petalPath(ctx, len, wid, 0.07 * Math.sin(i * 1.7));
    ctx.fillStyle = lin(ctx, -wid, 0, wid, -len, [[0, "#2c6a3a"], [0.42, "#6fc255"], [0.78, "#c9ff8a"], [1, "#f2ffd6"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(18,52,28,0.8)";
    ctx.lineWidth = Math.max(1.2, W * 0.016);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.06);
    ctx.quadraticCurveTo(wid * 0.12, -len * 0.5, 0, -len * 0.92);
    ctx.strokeStyle = "rgba(240,255,215,0.55)";
    ctx.lineWidth = Math.max(1, W * 0.012);
    ctx.stroke();
    fillEll(ctx, 0, -len * 0.42, wid * 0.34, len * 0.2, "rgba(234,255,196,0.3)", 1);
    ctx.restore();
  }
  /* esporas y gotas de savia */
  const age = phase(u, 0.2, 1) * durationMs;
  for (let i = 0; i < spores.length; i++) {
    const p = spores[i];
    const s = particleAt(p, age, R * 1.08);
    if (!s || s.alpha <= 0.004) continue;
    const px = x + s.x;
    const py = y + s.y;
    const col = ALIEN_COLS[i % ALIEN_COLS.length] || d.accent;
    if (i % 4 === 3) drawSparkle(ctx, px, py, s.scale * 1.7, s.rot + i, col, s.alpha);
    else {
      fillEll(ctx, px - Math.cos(p.angle) * s.scale * 1.7, py - Math.sin(p.angle) * s.scale * 1.7, s.scale * 0.7, s.scale * 0.3, col, s.alpha * 0.5, p.angle);
      glow(ctx, px, py, s.scale * 2.6, col, s.alpha * 0.75);
      fillEll(ctx, px, py, s.scale * 0.6, s.scale * 0.6, "#f4ffe0", s.alpha);
    }
  }
  for (let i = 0; i < drops.length; i++) {
    const p = drops[i];
    const s = particleAt(p, age, R * 1.0);
    if (!s || s.alpha <= 0.004) continue;
    fillEll(ctx, x + s.x, y + s.y, s.scale * 0.85, s.scale * 1.15, "#b9ff7a", s.alpha * 0.92, p.angle + PI * 0.5);
    fillEll(ctx, x + s.x - s.scale * 0.25, y + s.y - s.scale * 0.3, s.scale * 0.3, s.scale * 0.32, "#f6ffe0", s.alpha * 0.85);
  }
  /* respiración final */
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.56 + 0.06 * breathe), "#5cffc0", (0.1 + 0.06 * breathe) * sp);
}

export const drawAlienEgg: EffectDrawFn = (d) => {
  const spores = makeParticles(d.rng, 26, {
    speedMin: 0.4, speedMax: 1.08, sizeMin: 2.2, sizeMax: 5.2, delayMax: 120, drag: 2.5, gravity: 0.18, lifeMin: 0.8, lifeMax: 1.45, spinMax: 4,
  });
  const drops = makeParticles(d.rng, 12, {
    speedMin: 0.5, speedMax: 1.15, sizeMin: 1.8, sizeMax: 3.8, delayMax: 90, drag: 2.1, gravity: 0.62, lifeMin: 0.55, lifeMax: 1.0, spinMax: 2,
  });
  if (d.inTail) {
    eggTail(d, spores, drops);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => eggBody(d.ctx, d.W, d.H, 0.18, 0, d.t));
    return;
  }
  if (d.final) {
    eggRest(d);
    return;
  }
  eggFrame(d, spores, drops);
};

/* ========================================================================== */
/* 2 · pumpkin                                                                 */
/* ========================================================================== */

const PUMPKIN_COLS = ["#ffb347", "#ffe08a", "#ff7a2f"];
const PUMP_LOBES: readonly (readonly [number, number, number])[] = [
  [-0.335, 0.175, 0.3],
  [0.335, 0.175, 0.3],
  [-0.165, 0.19, 0.62],
  [0.165, 0.19, 0.62],
  [0.0, 0.2, 1.0],
];

function pumpkinBase(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  rr(ctx, -W * 0.5, -H * 0.5, W, H, Math.min(W, H) * 0.24);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#5e2c0c"], [0.5, "#321508"], [1, "#180a04"]]);
  ctx.fill();
  ctx.strokeStyle = "#d97a22";
  ctx.lineWidth = Math.max(1.6, Math.min(W, H) * 0.022);
  ctx.stroke();
}

function pumpkinRind(ctx: CanvasRenderingContext2D, W: number, H: number, lit: number, t: number): void {
  const y0 = H * 0.02;
  const rh = H * 0.435;
  for (let i = 0; i < PUMP_LOBES.length; i++) {
    const l = PUMP_LOBES[i];
    const x0 = l[0] * W;
    const rw = l[1] * W;
    const tone = l[2];
    superEll(ctx, x0, y0, rw, rh, 2.15);
    ctx.fillStyle = lin(ctx, x0 - rw * 0.6, y0 - rh, x0 + rw * 0.5, y0 + rh, [
      [0, mixHex("#e86a1a", "#ffd070", tone)],
      [0.42, mixHex("#c2470f", "#ff9a2c", tone)],
      [0.8, mixHex("#6e2406", "#a4380c", tone)],
      [1, "#5a1e06"],
    ]);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,28,6,0.85)";
    ctx.lineWidth = Math.max(1.4, W * 0.018);
    ctx.stroke();
    /* surco y brillo del lóbulo */
    ctx.beginPath();
    ctx.moveTo(x0 - rw * 0.22, y0 - rh * 0.72);
    ctx.quadraticCurveTo(x0 - rw * 0.62, y0 - rh * 0.12, x0 - rw * 0.38, y0 + rh * 0.38);
    ctx.strokeStyle = "rgba(255,224,150,0.3)";
    ctx.lineWidth = Math.max(1.2, W * 0.02);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + rw * 0.5, y0 - rh * 0.5);
    ctx.quadraticCurveTo(x0 + rw * 0.82, y0, x0 + rw * 0.46, y0 + rh * 0.56);
    ctx.strokeStyle = "rgba(60,16,4,0.4)";
    ctx.lineWidth = Math.max(1.2, W * 0.018);
    ctx.stroke();
    if (lit > 0.01) {
      ctx.save();
      ga(ctx, lit * 0.55);
      ctx.fillStyle = rad(ctx, x0, y0 - rh * 0.08, rw * 1.2, [
        [0, "rgba(255,216,112,0.6)"], [0.6, "rgba(255,150,50,0.22)"], [1, "rgba(255,120,40,0)"],
      ]);
      superEll(ctx, x0, y0, rw, rh, 2.15);
      ctx.fill();
      ctx.restore();
    }
  }
  fillEll(ctx, -W * 0.1, -H * 0.26, W * 0.16, H * 0.055, "rgba(255,240,200,0.3)", 1, -0.25);
  void t;
}

function pumpkinStem(ctx: CanvasRenderingContext2D, W: number, H: number, lean: number): void {
  ctx.save();
  ctx.translate(0, -H * 0.4);
  ctx.rotate(fin(lean));
  ctx.beginPath();
  ctx.moveTo(-W * 0.045, H * 0.02);
  ctx.quadraticCurveTo(-W * 0.04, -H * 0.12, W * 0.05, -H * 0.18);
  ctx.lineTo(W * 0.105, -H * 0.135);
  ctx.quadraticCurveTo(W * 0.025, -H * 0.08, W * 0.055, H * 0.02);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, -W * 0.05, 0, W * 0.1, -H * 0.16, [[0, "#3f5a1c"], [0.5, "#7f9f36"], [1, "#4a6a22"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(24,40,10,0.85)";
  ctx.lineWidth = Math.max(1.2, W * 0.014);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-W * 0.015, -H * 0.01);
  ctx.quadraticCurveTo(-W * 0.012, -H * 0.09, W * 0.045, -H * 0.145);
  ctx.strokeStyle = "rgba(200,230,130,0.55)";
  ctx.lineWidth = Math.max(1, W * 0.012);
  ctx.stroke();
  ctx.restore();
}

function pumpkinFacePath(ctx: CanvasRenderingContext2D, W: number, H: number, part: number): void {
  if (part === 0 || part === 1) {
    const s = part === 0 ? -1 : 1;
    const cx = s * W * 0.17;
    const cy = -H * 0.07;
    poly(ctx, [
      [cx - s * W * 0.085, cy - H * 0.095],
      [cx + s * W * 0.085, cy - H * 0.03],
      [cx + s * W * 0.02, cy + H * 0.075],
      [cx - s * W * 0.04, cy + H * 0.03],
      [cx - s * W * 0.095, cy + H * 0.055],
    ]);
  } else if (part === 2) {
    poly(ctx, [[-W * 0.035, H * 0.045], [W * 0.035, H * 0.045], [0, H * 0.12]]);
  } else {
    poly(ctx, [
      [-W * 0.26, H * 0.15], [-W * 0.17, H * 0.2], [-W * 0.12, H * 0.155], [-W * 0.05, H * 0.235],
      [W * 0.02, H * 0.17], [W * 0.09, H * 0.235], [W * 0.15, H * 0.155], [W * 0.21, H * 0.2],
      [W * 0.27, H * 0.14], [W * 0.2, H * 0.29], [W * 0.04, H * 0.33], [-W * 0.1, H * 0.31], [-W * 0.21, H * 0.25],
    ]);
  }
}

function pumpkinFace(ctx: CanvasRenderingContext2D, W: number, H: number, lit: number, t: number, part = -1): void {
  const l = clamp01(lit);
  for (let pt = 0; pt < 4; pt++) {
    if (part >= 0 && pt !== part) continue;
    pumpkinFacePath(ctx, W, H, pt);
    if (l <= 0.02) {
      ctx.fillStyle = "#1c0a04";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,170,60,0.35)";
      ctx.lineWidth = Math.max(1, W * 0.01);
      ctx.stroke();
      continue;
    }
    const fl = clamp01(l * (0.82 + 0.18 * Math.sin(t * 0.017 + pt * 1.9)));
    ctx.save();
    ga(ctx, clamp01(l * 1.3));
    ctx.fillStyle = lin(ctx, 0, -H * 0.12, 0, H * 0.33, [
      [0, mixHex("#7a2a08", "#fff0b0", fl)],
      [0.55, mixHex("#4a1604", "#ffb03a", fl)],
      [1, mixHex("#2a0c04", "#ff7a1f", fl)],
    ]);
    ctx.fill();
    ctx.restore();
  }
}

function pumpkinLid(ctx: CanvasRenderingContext2D, W: number, H: number, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-W * 0.62, H * 0.23);
  ctx.quadraticCurveTo(-W * 0.24, H * 0.16, 0, H * 0.22);
  ctx.quadraticCurveTo(W * 0.24, H * 0.16, W * 0.62, H * 0.23);
  ctx.lineTo(W * 0.64, -H * 1.08);
  ctx.lineTo(-W * 0.64, -H * 1.08);
  ctx.closePath();
  ctx.clip();
  ctx.translate(0, -H * 0.42);
  pumpkinRind(ctx, W, H, 0.65, t);
  pumpkinStem(ctx, W, H, 0.04);
  ctx.restore();
  /* borde de corte: pulpa clara */
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-W * 0.4, H * 0.225);
  ctx.quadraticCurveTo(-W * 0.15, H * 0.175, 0, H * 0.22);
  ctx.quadraticCurveTo(W * 0.15, H * 0.175, W * 0.4, H * 0.225);
  ctx.strokeStyle = "#ffd98a";
  ctx.lineWidth = Math.max(2.2, H * 0.032);
  ctx.stroke();
  ctx.strokeStyle = "#c96a1a";
  ctx.lineWidth = Math.max(1, H * 0.012);
  ctx.stroke();
  ctx.restore();
}

function pumpkinRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0023);
  glow(ctx, x, y, R * 1.45, "#ff8a2a", 0.09 + 0.04 * b);
  const pts: readonly (readonly [number, number])[] = [[-0.5, -0.34], [0.5, -0.36], [0.52, 0.32], [-0.5, 0.34], [0.3, -0.52]];
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * W;
    const py = y + pts[i][1] * H + Math.sin(t * 0.002 + i * 1.4) * 2;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 2.3);
    glow(ctx, px, py, 4 + 2 * tw, PUMPKIN_COLS[i % PUMPKIN_COLS.length] || d.accent, 0.35 + 0.35 * tw);
    fillEll(ctx, px, py, 1.6, 1.6, "#fff0c4", 0.55 + 0.35 * tw);
  }
}

function pumpkinTail(d: EffectDrawCtx, embers: readonly EffectParticle[], smoke: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, embers, PUMPKIN_COLS, 1.05);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(36, (Math.max(0, tailAge) / 1000) * 20);
  /* ascuas que suben meciéndose */
  for (let i = 0; i < 12; i++) {
    const p = embers.length > 0 ? embers[i % embers.length] : null;
    const ang = PI * 0.5 + (i - 5.5) * 0.55;
    const sway = Math.sin(t * 0.003 + i * 1.8) * 6;
    const px = x + Math.cos(ang) * (W * 0.58 + 4) + sway;
    const py = y + Math.sin(ang) * (H * 0.42) - drift * (0.5 + (p ? p.speed : 0.6) * 0.6);
    const tw = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 2.1 + (p ? p.variant : 0));
    const col = PUMPKIN_COLS[i % PUMPKIN_COLS.length] || accent;
    glow(ctx, px, py, 4 + (p ? p.size : 3) * 0.8, col, fade * (0.35 + 0.45 * tw));
    fillEll(ctx, px, py, 1.4 + (p ? p.size * 0.2 : 1.2), 1.4 + (p ? p.size * 0.2 : 1.2), "#fff3c4", fade * (0.45 + 0.4 * tw));
  }
  /* volutas de humo cálido */
  for (let i = 0; i < 5; i++) {
    const sp = smoke.length > 0 ? smoke[i % smoke.length] : null;
    const px = x + (i - 2) * W * 0.2 + Math.sin(t * 0.0018 + i * 1.5) * 7;
    const py = y - H * 0.56 - drift * (0.5 + i * 0.12) + (i % 2) * 8;
    ctx.save();
    ga(ctx, fade * 0.16);
    ctx.fillStyle = rad(ctx, px, py, 16 + (sp ? sp.size * 1.6 : 14) + i * 2, [
      [0, "rgba(255,180,110,0.55)"], [0.6, "rgba(180,110,70,0.24)"], [1, "rgba(120,70,50,0)"],
    ]);
    ell(ctx, px, py, 20 + i * 3, 15 + i * 2);
    ctx.fill();
    ctx.restore();
  }
}

function pumpkinFrame(d: EffectDrawCtx, embers: readonly EffectParticle[], smoke: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const R = Math.max(W, H) * 0.5;
  if (u < 0.2) {
    /* --- anticipación: se aplasta, tiembla, la tapa se inclina y la cara parpadea --- */
    const p = phase(u, 0, 0.2);
    const squash = p < 0.55 ? easeInQuad(p / 0.55) : 1 - easeOutCubic((p - 0.55) / 0.45);
    const sx = 1 + 0.085 * squash + 0.012 * Math.sin(p * 52) * p;
    const sy = 1 - 0.075 * squash - 0.01 * Math.sin(p * 52) * p;
    const lean = 0.16 * squash + 0.1 * Math.sin(p * 30) * p;
    const flick = 0.3 + 0.7 * p + 0.25 * Math.sin(p * 46) * (1 - p);
    glow(ctx, x, y, R * (1.05 + 0.3 * p), "#ff8a2a", 0.1 + 0.24 * p);
    xf(ctx, x, y, 0, sx, sy, () => {
      pumpkinBase(ctx, W, H);
      pumpkinRind(ctx, W, H, 0.2 + 0.42 * p, t);
      if (p > 0.1) glow(ctx, 0, H * 0.08, Math.max(W, H) * 0.46, "#ffcf5a", (p - 0.1) * 0.55 * (0.7 + 0.3 * Math.sin(t * 0.02)));
      pumpkinFace(ctx, W, H, clamp01(flick), t);
      pumpkinStem(ctx, W, H, lean);
    });
    /* chispas que escapan de la calabaza */
    for (let i = 0; i < 6; i++) {
      const a = -PI * 0.5 + (i - 2.5) * 0.42;
      const rr0 = R * (0.2 + 0.55 * easeInQuad(p));
      const px = x + Math.cos(a) * rr0;
      const py = y - H * 0.1 + Math.sin(a) * rr0 - p * H * 0.18;
      const tw = 0.5 + 0.5 * Math.sin(t * 0.03 + i * 2.4);
      glow(ctx, px, py, 3 + p * 3.5, i % 2 === 0 ? "#ffb347" : "#ffe08a", p * (0.4 + 0.4 * tw));
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const ua = phase(u, 0.2, 0.5);
  const split = easeOutCubic(ua);
  const fadeBase = 1 - phase(u, 0.2, 0.32);
  const flash = pulseBell(u, 0.235, 0.05);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.0045);

  /* respaldo opaco que se desvanece */
  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    const sh = 1 + 0.07 * ua;
    xf(ctx, x, y, 0, sh, sh, () => pumpkinBase(ctx, W, H));
    ctx.restore();
  }
  /* luz interior */
  glow(ctx, x, y, R * (0.75 + 0.35 * easeOutCubic(ua)), "#ff8a2a", (0.26 + 0.14 * breathe) * phase(u, 0.2, 0.36) * (1 - 0.25 * phase(u, 0.62, 0.95)));
  glow(ctx, x, y, R * (0.45 + 0.7 * easeOutCubic(ua)), "#fff0b0", flash * 0.92);
  /* boca luminosa que se abre dentro */
  const hole = phase(u, 0.2, 0.44);
  const holeOut = 1 - phase(u, 0.55, 0.86);
  if (hole > 0 && holeOut > 0.004) {
    const he = easeOutExpo(hole);
    ctx.save();
    ga(ctx, holeOut);
    fillEll(ctx, x, y, W * (0.08 + 0.34 * he), H * (0.05 + 0.3 * he), rad(ctx, x, y, Math.max(W, H) * 0.42, [
      [0, "#fffbe0"], [0.3, "#ffe08a"], [0.62, "#ff9a2e"], [1, "rgba(255,110,30,0)"],
    ]));
    ctx.restore();
  }
  /* ondas de choque */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.045, 0.58 + w * 0.07);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      ringEll(ctx, x, y, R * (0.22 + 0.85 * e), R * (0.2 + 0.74 * e), w === 0 ? "#ffe08a" : "#ff9a2e", (1 - kw) * 3.2 + 0.8, (1 - kw) * 0.65);
    }
  }
  /* mitades de la cáscara que se separan y caen */
  const halfOut = 1 - phase(u, 0.3, 0.48);
  if (halfOut > 0.004) {
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const hx = x + side * W * (0.03 + 0.3 * split);
      const hy = y + H * (0.03 + 0.17 * split * split);
      ctx.save();
      ga(ctx, halfOut);
      ctx.translate(fin(hx), fin(hy));
      ctx.rotate(side * 0.42 * split);
      ctx.scale(pos(1 + 0.05 * split), pos(1 - 0.05 * split));
      ctx.beginPath();
      ctx.rect(side < 0 ? -W * 0.62 : 0, -H * 0.62, W * 0.62, H * 1.24);
      ctx.clip();
      pumpkinBase(ctx, W, H);
      pumpkinRind(ctx, W, H, 0.5, t);
      ctx.restore();
    }
  }
  /* restos de la cara tallada que salen volando */
  const fout = 1 - phase(u, 0.34, 0.58);
  if (fout > 0.004) {
    for (let i = 0; i < 4; i++) {
      const k = phase(u, 0.2 + i * 0.018, 0.54 + i * 0.02);
      if (k <= 0) continue;
      const e = easeOutCubic(k);
      const dir = i === 0 ? -1 : i === 1 ? 1 : i === 2 ? 0.25 : 0;
      ctx.save();
      ga(ctx, fout * Math.min(1, k * 6));
      ctx.translate(x + dir * W * 0.4 * e, y - H * (0.28 + 0.14 * (i % 2)) * e + H * 0.42 * k * k);
      ctx.rotate(dir * 1.5 * e);
      const sc = 1 + 0.12 * e;
      ctx.scale(sc, sc);
      glow(ctx, 0, 0, W * 0.18, "#ffb03a", 0.5);
      pumpkinFace(ctx, W, H, 1, t, i);
      ctx.restore();
    }
  }
  /* tapa: salta con rebote, gira y cae desvaneciéndose */
  const lidA = 1 - phase(u, 0.62, 0.86);
  if (lidA > 0.004) {
    const kl = phase(u, 0.2, 0.62);
    const kf = phase(u, 0.5, 0.9);
    const lift = easeOutBack(kl, 1.6);
    const lidX = x + W * 0.16 * easeOutCubic(kl) + W * 0.22 * kf;
    const lidY = y - H * 0.42 - H * 1.0 * lift + H * 1.2 * kf * kf;
    const lidRot = 0.55 * easeOutCubic(kl) + 3.8 * kf * kf + wobble(kl * 0.55, 2.4, 2.0) * 0.28;
    ctx.save();
    ga(ctx, lidA * Math.min(1, phase(u, 0.2, 0.24)));
    ctx.translate(fin(lidX), fin(lidY));
    ctx.rotate(fin(lidRot));
    pumpkinLid(ctx, W, H, t);
    ctx.restore();
    glow(ctx, lidX, lidY - H * 0.05, R * 0.5, "#ffd98a", lidA * 0.22);
  }
  /* ascuas */
  const age = phase(u, 0.2, 1) * durationMs;
  for (let i = 0; i < embers.length; i++) {
    const p = embers[i];
    const s = particleAt(p, age, R * 1.02);
    if (!s || s.alpha <= 0.004) continue;
    const px = x + s.x + Math.sin(age * 0.006 + i * 1.9) * 4;
    const py = y + s.y;
    const col = PUMPKIN_COLS[i % PUMPKIN_COLS.length] || d.accent;
    if (i % 5 === 4) drawSparkle(ctx, px, py, s.scale * 1.5, s.rot + i, col, s.alpha);
    else {
      glow(ctx, px, py, s.scale * 2.7, col, s.alpha * 0.8);
      fillEll(ctx, px, py, s.scale * 0.55, s.scale * 0.55, "#fff3c4", s.alpha);
    }
  }
  /* humo */
  for (let i = 0; i < smoke.length; i++) {
    const p = smoke[i];
    const s = particleAt(p, age, R * 0.9);
    if (!s || s.alpha <= 0.004) continue;
    const grow = 1 + 1.6 * clamp01(age / Math.max(1, durationMs));
    const rx = s.scale * 1.7 * grow;
    const px = x + s.x;
    const py = y + s.y;
    ctx.save();
    ga(ctx, s.alpha * 0.3);
    ctx.fillStyle = rad(ctx, px, py, rx, [[0, "rgba(255,170,100,0.6)"], [0.55, "rgba(120,80,70,0.3)"], [1, "rgba(60,40,40,0)"]]);
    ell(ctx, px, py, rx, rx * 0.82);
    ctx.fill();
    ctx.restore();
  }
  /* respiración final */
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.56 + 0.06 * breathe), "#ff9a2e", (0.1 + 0.06 * breathe) * sp);
}

export const drawPumpkin: EffectDrawFn = (d) => {
  const embers = makeParticles(d.rng, 24, {
    angleMin: -PI * 0.92, angleMax: -PI * 0.08, speedMin: 0.32, speedMax: 1.05, sizeMin: 2.2, sizeMax: 5,
    delayMax: 150, drag: 2.1, gravity: 0.26, lifeMin: 0.7, lifeMax: 1.35, spinMax: 3,
  });
  const smoke = makeParticles(d.rng, 12, {
    angleMin: -PI * 0.85, angleMax: -PI * 0.15, speedMin: 0.25, speedMax: 0.75, sizeMin: 5, sizeMax: 11,
    delayMax: 160, drag: 2.4, gravity: -0.12, lifeMin: 0.9, lifeMax: 1.5, spinMax: 1,
  });
  if (d.inTail) {
    pumpkinTail(d, embers, smoke);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => {
      pumpkinBase(d.ctx, d.W, d.H);
      pumpkinRind(d.ctx, d.W, d.H, 0.25, d.t);
      pumpkinFace(d.ctx, d.W, d.H, 0, d.t);
      pumpkinStem(d.ctx, d.W, d.H, 0);
    });
    return;
  }
  if (d.final) {
    pumpkinRest(d);
    return;
  }
  pumpkinFrame(d, embers, smoke);
};

/* ========================================================================== */
/* 3 · gift                                                                    */
/* ========================================================================== */

const GIFT_COLS = ["#ffd76a", "#ff5a5a", "#ffffff", "#ffe9a8"];

function giftPlate(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  rr(ctx, -W * 0.5, -H * 0.5, W, H, Math.min(W, H) * 0.09);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#ff6a5e"], [0.42, "#d92c3e"], [0.8, "#8f1626"], [1, "#4c0a16"]]);
  ctx.fill();
  ctx.strokeStyle = "#ffd76a";
  ctx.lineWidth = Math.max(1.6, Math.min(W, H) * 0.022);
  ctx.stroke();
}

function giftBow(ctx: CanvasRenderingContext2D, W: number, H: number, droop: number, twist: number): void {
  const L = W * 0.24;
  const Hh = H * 0.14;
  for (let s = -1; s <= 1; s += 2) {
    ctx.save();
    ctx.rotate(s * (0.22 + droop * 0.45) + twist);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(s * L * 0.5, -Hh * 1.9, s * L * 1.2, -Hh * 1.25, s * L, -Hh * 0.1);
    ctx.bezierCurveTo(s * L * 0.8, Hh * 0.85, s * L * 0.3, Hh * 0.5, 0, 0);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, -Hh, s * L, 0, [[0, "#fff0a8"], [0.5, "#ffd24a"], [1, "#c98a12"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(120,74,8,0.8)";
    ctx.lineWidth = Math.max(1.1, W * 0.014);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * L * 0.25, -Hh * 0.25);
    ctx.quadraticCurveTo(s * L * 0.65, -Hh * 0.85, s * L * 0.78, -Hh * 0.2);
    ctx.quadraticCurveTo(s * L * 0.55, Hh * 0.06, s * L * 0.25, -Hh * 0.25);
    ctx.closePath();
    ctx.fillStyle = "rgba(120,60,10,0.35)";
    ctx.fill();
    ctx.restore();
  }
  /* nudo */
  ell(ctx, 0, 0, W * 0.055, H * 0.05);
  ctx.fillStyle = lin(ctx, -W * 0.055, -H * 0.05, W * 0.055, H * 0.05, [[0, "#fff3b8"], [0.6, "#ffc93a"], [1, "#b87a10"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,74,8,0.8)";
  ctx.lineWidth = Math.max(1, W * 0.012);
  ctx.stroke();
  /* colas del lazo */
  for (let s = -1; s <= 1; s += 2) {
    ctx.save();
    ctx.rotate(s * (0.5 + droop * 0.5));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * W * 0.05, H * 0.08, s * W * 0.02, H * 0.16);
    ctx.lineTo(s * W * 0.07, H * 0.14);
    ctx.lineTo(s * W * 0.1, H * 0.17);
    ctx.quadraticCurveTo(s * W * 0.1, H * 0.08, s * W * 0.03, 0);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, 0, s * W * 0.1, H * 0.16, [[0, "#ffe27a"], [0.6, "#ffc93a"], [1, "#b87a10"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(120,74,8,0.75)";
    ctx.lineWidth = Math.max(1, W * 0.011);
    ctx.stroke();
    ctx.restore();
  }
}

function giftBox(ctx: CanvasRenderingContext2D, W: number, H: number, inner: number, droop: number, twist: number): void {
  const r = Math.min(W, H) * 0.09;
  fillEll(ctx, 0, H * 0.49, W * 0.44, H * 0.06, "rgba(10,2,8,0.45)");
  giftPlate(ctx, W, H);
  /* patrón de estrellitas doradas */
  ctx.save();
  rr(ctx, -W * 0.48, -H * 0.48, W * 0.96, H * 0.96, Math.max(1, r * 0.7));
  ctx.clip();
  for (let iy = 0; iy < 5; iy++) {
    for (let ix = 0; ix < 8; ix++) {
      const px = (-0.44 + ix * 0.12 + (iy % 2) * 0.06) * W;
      const py = (-0.36 + iy * 0.19) * H;
      drawSparkle(ctx, px, py, Math.min(W, H) * 0.022, PI * 0.25, "rgba(255,214,120,0.36)", 1);
    }
  }
  /* sombra lateral y brillo del frente */
  ctx.fillStyle = lin(ctx, W * 0.1, 0, W * 0.5, 0, [[0, "rgba(30,2,10,0)"], [1, "rgba(30,2,10,0.42)"]]);
  ctx.fillRect(W * 0.1, -H * 0.3, W * 0.4, H * 0.8);
  ctx.fillStyle = lin(ctx, -W * 0.46, 0, -W * 0.1, 0, [[0, "rgba(255,255,255,0.2)"], [1, "rgba(255,255,255,0)"]]);
  ctx.fillRect(-W * 0.46, -H * 0.28, W * 0.36, H * 0.76);
  /* cinta horizontal */
  const rh = H * 0.07;
  ctx.fillStyle = lin(ctx, 0, H * 0.09 - rh, 0, H * 0.09 + rh, [[0, "#b87a10"], [0.32, "#ffe27a"], [0.55, "#fff6c8"], [1, "#b87a10"]]);
  ctx.fillRect(-W * 0.5, H * 0.09 - rh, W, rh * 2);
  ctx.restore();
  /* tapa */
  rr(ctx, -W * 0.5, -H * 0.5, W, H * 0.215, r);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, -H * 0.285, [[0, "#ff8f7c"], [0.5, "#ef4050"], [1, "#b01c30"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,214,120,0.9)";
  ctx.lineWidth = Math.max(1.4, W * 0.014);
  ctx.stroke();
  fillEll(ctx, 0, -H * 0.276, W * 0.48, H * 0.024, "rgba(40,4,12,0.45)");
  /* cinta vertical dorada (tapa + frente) */
  const rw = W * 0.085;
  ctx.fillStyle = lin(ctx, -rw, 0, rw, 0, [[0, "#b87a10"], [0.28, "#ffe27a"], [0.5, "#fff6c8"], [0.72, "#ffd24a"], [1, "#a86c0c"]]);
  ctx.fillRect(-rw, -H * 0.5, rw * 2, H * 0.94);
  ctx.strokeStyle = "rgba(120,74,8,0.7)";
  ctx.lineWidth = Math.max(1, W * 0.011);
  ctx.beginPath();
  ctx.moveTo(-rw, -H * 0.5);
  ctx.lineTo(-rw, H * 0.43);
  ctx.moveTo(rw, -H * 0.5);
  ctx.lineTo(rw, H * 0.43);
  ctx.stroke();
  /* luz interior que asoma por la juntura de la tapa */
  if (inner > 0.01) {
    ctx.save();
    ga(ctx, inner * 0.9);
    fillEll(ctx, 0, -H * 0.272, W * 0.46, H * 0.035, rad(ctx, 0, -H * 0.272, W * 0.42, [
      [0, "#fffbe0"], [0.45, "#ffe27a"], [1, "rgba(255,200,80,0)"],
    ]));
    ctx.restore();
  }
  /* lazo */
  xf(ctx, 0, -H * 0.43, 0, 1 - 0.1 * droop, 1, () => giftBow(ctx, W, H, droop, twist));
}

function giftLid(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const r = Math.min(W, H) * 0.09;
  rr(ctx, -W * 0.5, -H * 0.115, W, H * 0.23, r);
  ctx.fillStyle = lin(ctx, 0, -H * 0.115, 0, H * 0.115, [[0, "#ff8f7c"], [0.5, "#ef4050"], [1, "#b01c30"]]);
  ctx.fill();
  ctx.strokeStyle = "#ffd76a";
  ctx.lineWidth = Math.max(1.5, W * 0.016);
  ctx.stroke();
  const rw = W * 0.085;
  ctx.fillStyle = lin(ctx, -rw, 0, rw, 0, [[0, "#b87a10"], [0.28, "#ffe27a"], [0.5, "#fff6c8"], [0.72, "#ffd24a"], [1, "#a86c0c"]]);
  ctx.fillRect(-rw, -H * 0.115, rw * 2, H * 0.23);
  ctx.save();
  ctx.translate(0, -H * 0.105);
  ctx.scale(0.95, 0.95);
  giftBow(ctx, W, H, 0, 0);
  ctx.restore();
}

function giftWall(ctx: CanvasRenderingContext2D, pw: number, ph: number): void {
  rr(ctx, -pw * 0.5, -ph * 0.5, pw, ph, Math.min(pw, ph) * 0.14);
  ctx.fillStyle = lin(ctx, 0, -ph * 0.5, 0, ph * 0.5, [[0, "#ff6a5e"], [0.45, "#d92c3e"], [1, "#7c1220"]]);
  ctx.fill();
  ctx.strokeStyle = "#ffd76a";
  ctx.lineWidth = Math.max(1.4, Math.min(pw, ph) * 0.035);
  ctx.stroke();
  ctx.fillStyle = lin(ctx, 0, -ph * 0.1, 0, ph * 0.1, [[0, "#b87a10"], [0.4, "#ffe27a"], [0.6, "#fff6c8"], [1, "#b86c0c"]]);
  ctx.fillRect(-pw * 0.5, -ph * 0.1, pw, ph * 0.2);
}

function giftCurl(
  ctx: CanvasRenderingContext2D, ox: number, oy: number, dir: number, k: number, W: number, H: number,
  seed: number, alpha: number, t: number,
): void {
  if (!(alpha > 0.004) || k <= 0) return;
  /* cinta rizada: se integra el rumbo con curvatura creciente (espiral al final) */
  const segs = 16;
  const ext = easeOutCubic(k);
  const total = W * (0.62 + 0.18 * Math.sin(seed * 2.7)) * ext;
  const step = total / segs;
  const pts: [number, number][] = [[ox, oy]];
  let px = ox;
  let py = oy;
  const h0 = dir > 0 ? -0.36 - 0.12 * Math.sin(seed * 1.9) : -PI + 0.36 + 0.12 * Math.sin(seed * 1.9);
  const turn = 2.3 + 0.9 * Math.abs(Math.sin(seed * 1.3));
  const curlK = 4.4 + 1.5 * Math.sin(seed * 4.1);
  for (let i = 1; i <= segs; i++) {
    const s = (i - 0.5) / segs;
    let ang = h0 + dir * (s * turn + s * s * s * curlK * (0.5 + 0.5 * k));
    ang += Math.sin(s * 8 + seed * 2.3 + t * 0.003) * 0.22 * s;
    px += Math.cos(ang) * step;
    py += Math.sin(ang) * step;
    const f = i / segs;
    pts.push([px + Math.sin(t * 0.002 + seed + f * 3.1) * W * 0.02 * f, py + H * 0.85 * k * k * f * f]);
  }
  ribbonStrip(ctx, pts, W * 0.056, W * 0.03, lin(ctx, ox - W * 0.25, oy - H * 0.55, ox + W * 0.3, oy + H * 0.35, [[0, "#fff3b0"], [0.45, "#ffd24a"], [1, "#c9881a"]]), alpha, "rgba(120,74,8,0.5)");
}

function giftRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0024);
  glow(ctx, x, y, R * 1.5, "#ffc94a", 0.09 + 0.04 * b);
  const pts: readonly (readonly [number, number])[] = [[-0.5, -0.34], [0.5, -0.36], [0.52, 0.3], [-0.5, 0.36], [-0.28, -0.5], [0.3, -0.5]];
  for (let i = 0; i < pts.length; i++) {
    const tw = 0.45 + 0.45 * Math.sin(t * 0.004 + i * 1.7);
    drawSparkle(ctx, x + pts[i][0] * W, y + pts[i][1] * H, 3.2 + 2 * tw, i * 0.6 + t * 0.0005, i % 2 === 0 ? "#ffe9a8" : "#ffd24a", 0.3 + 0.55 * tw);
  }
}

function giftTail(d: EffectDrawCtx, stars: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, stars, GIFT_COLS, 1.05);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(26, (Math.max(0, tailAge) / 1000) * 12);
  /* cintas rizadas flotando alrededor */
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + 0.5 + Math.sin(t * 0.0014 + i * 1.3) * 0.16;
    const rx = W * 0.58 + 6;
    const ry = H * 0.6 + 6;
    const px = x + Math.cos(ang) * rx;
    const py = y + Math.sin(ang) * ry - drift * (0.4 + (i % 3) * 0.2) + Math.sin(t * 0.003 + i) * 4;
    const pts: [number, number][] = [];
    for (let j = 0; j < 6; j++) {
      const s = j / 5;
      pts.push([px + Math.cos(ang + 1.4) * (s - 0.5) * 14 + Math.sin(s * 6 + t * 0.004 + i) * 3, py + (s - 0.5) * 10 + Math.cos(s * 5 + i * 1.7) * 4]);
    }
    ribbonStrip(ctx, pts, 4.6, 2.4, lin(ctx, px - 8, py - 8, px + 8, py + 8, [[0, "#fff3b0"], [0.5, "#ffd24a"], [1, "#d99a22"]]), fade * 0.85);
    const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 2.2);
    drawSparkle(ctx, px + Math.cos(ang) * 9, py - 8, 3 + 2 * tw, i + t * 0.0005, GIFT_COLS[i % GIFT_COLS.length] || accent, fade * (0.35 + 0.5 * tw));
  }
}

function giftFrame(d: EffectDrawCtx, bits: readonly EffectParticle[], stars: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const R = Math.max(W, H) * 0.5;
  if (u < 0.2) {
    /* --- anticipación: la caja cascabelea, el lazo se destensa y brillan destellos --- */
    const p = phase(u, 0, 0.2);
    const amp = easeInQuad(p);
    const rot = Math.sin(p * 44) * 0.055 * amp;
    const dx = Math.sin(p * 37 + 1.3) * W * 0.03 * amp;
    const dy = -Math.abs(Math.sin(p * 31)) * H * 0.035 * amp;
    const droop = 0.2 + 0.45 * p + 0.15 * Math.sin(p * 30) * p;
    glow(ctx, x, y, R * (1.04 + 0.28 * p), "#ffd76a", 0.1 + 0.26 * p);
    xf(ctx, x + dx, y + dy, rot, 1 + 0.03 * amp, 1 - 0.03 * amp, () => {
      giftBox(ctx, W, H, p * 0.55, droop, 0.14 * Math.sin(p * 34) * p);
    });
    for (let i = 0; i < 7; i++) {
      const a = -PI * 0.95 + i * 0.52;
      const rr0 = R * (0.64 + 0.1 * Math.sin(i * 2.1));
      const tw = 0.5 + 0.5 * Math.sin(t * 0.02 + i * 1.9);
      drawSparkle(ctx, x + Math.cos(a) * rr0 * 1.05, y + Math.sin(a) * rr0 * 0.9, 2.5 + 5 * p * tw, i * 0.5 + p * 2, i % 2 === 0 ? "#fff3b0" : "#ffd24a", p * (0.35 + 0.55 * tw));
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const k = phase(u, 0.2, 0.52);
  const ke = easeOutExpo(k);
  const flash = pulseBell(u, 0.235, 0.05);
  const fadeBase = 1 - phase(u, 0.2, 0.34);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.004);

  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    const sh = 1 + 0.07 * k;
    xf(ctx, x, y, 0, sh, sh, () => giftPlate(ctx, W, H));
    ctx.restore();
  }
  /* haz de luz dorado que asciende */
  const beamA = 1 - phase(u, 0.32, 0.64);
  if (beamA > 0.004) {
    const topY = y - H * (0.55 + 1.15 * easeOutExpo(phase(u, 0.2, 0.44)));
    const halfW = W * (0.07 + 0.3 * easeOutCubic(phase(u, 0.2, 0.6)));
    ctx.save();
    ga(ctx, beamA);
    ctx.globalCompositeOperation = "lighter";
    ray(ctx, x, y + H * 0.08, x - W * 0.04, topY, halfW, halfW * 0.32, lin(ctx, 0, y, 0, topY, [[0, "rgba(255,240,180,0.8)"], [0.5, "rgba(255,210,90,0.38)"], [1, "rgba(255,190,60,0)"]]));
    ray(ctx, x, y + H * 0.08, x + W * 0.1, topY, halfW * 0.66, halfW * 0.2, lin(ctx, 0, y, 0, topY, [[0, "rgba(255,255,235,0.8)"], [0.6, "rgba(255,220,120,0.28)"], [1, "rgba(255,200,80,0)"]]));
    ctx.restore();
  }
  /* resplandor */
  glow(ctx, x, y, R * (0.8 + 0.35 * ke), "#ffd76a", (0.24 + 0.12 * breathe) * phase(u, 0.2, 0.36) * (1 - 0.3 * phase(u, 0.62, 0.95)));
  glow(ctx, x, y - H * 0.08, R * (0.5 + 0.7 * ke), "#fff6d0", flash * 0.92);
  /* ondas */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.045, 0.58 + w * 0.07);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      ringEll(ctx, x, y - H * 0.05, R * (0.24 + 0.86 * e), R * (0.2 + 0.74 * e), w === 0 ? "#fff3b0" : "#ffd24a", (1 - kw) * 3.2 + 0.8, (1 - kw) * 0.65);
    }
  }
  /* paredes de la caja que caen hacia fuera */
  const wallOut = 1 - phase(u, 0.28, 0.5);
  if (wallOut > 0.004) {
    const wallK = phase(u, 0.2, 0.5);
    const e = easeOutCubic(wallK);
    for (let i = 0; i < 3; i++) {
      const dir = i === 0 ? -1 : i === 1 ? 1 : 0;
      const pw = i < 2 ? W * 0.34 : W * 0.52;
      const ph = i < 2 ? H * 0.62 : H * 0.44;
      const tx = x + dir * (W * 0.34 + W * 0.3 * e);
      const ty = y + (i < 2 ? H * 0.06 + H * 0.26 * e * e : H * 0.24 + H * 0.42 * e * e);
      ctx.save();
      ga(ctx, wallOut);
      ctx.translate(fin(tx), fin(ty));
      ctx.rotate(dir * 1.15 * e + (i === 2 ? 0.25 * e : 0));
      giftWall(ctx, pw, ph);
      ctx.restore();
    }
  }
  /* cintas que se desatan y salen volando */
  const ribA = 1 - phase(u, 0.62, 0.86);
  if (ribA > 0.004) {
    const ox = x;
    const oy = y - H * 0.36;
    giftCurl(ctx, ox - W * 0.12, oy, -1, clamp01(phase(u, 0.2, 0.62) * 1.05), W, H, 0.7, ribA, t);
    giftCurl(ctx, ox + W * 0.12, oy, 1, clamp01(phase(u, 0.2, 0.62) * 1.05), W, H, 2.4, ribA, t);
    giftCurl(ctx, ox - W * 0.06, oy, -1, clamp01(phase(u, 0.235, 0.66) * 1.1), W, H, 4.1, ribA * 0.9, t);
    giftCurl(ctx, ox + W * 0.06, oy, 1, clamp01(phase(u, 0.235, 0.66) * 1.1), W, H, 5.3, ribA * 0.9, t);
  }
  /* tapa cohete: sube girando, cae y se desvanece */
  const lidA = 1 - phase(u, 0.64, 0.88);
  if (lidA > 0.004) {
    const kl = phase(u, 0.2, 0.6);
    const kf = phase(u, 0.5, 0.9);
    const lift = easeOutBack(kl, 1.5);
    const dir = 1;
    const lx = x + dir * W * 0.3 * easeOutCubic(kl) + dir * W * 0.12 * kf;
    const ly = y - H * 0.39 - H * 1.3 * lift + H * 1.55 * kf * kf;
    const rot = dir * (easeOutCubic(kl) * 2.2 + kf * 4.6) + wobble(kl * 0.5, 2.2, 2.0) * 0.3;
    ctx.save();
    ga(ctx, lidA * Math.min(1, phase(u, 0.2, 0.235)));
    ctx.translate(fin(lx), fin(ly));
    ctx.rotate(fin(rot));
    giftLid(ctx, W, H);
    ctx.restore();
    glow(ctx, lx, ly, R * 0.45, "#ffe27a", lidA * 0.2);
  }
  /* purpurina y trocitos de papel */
  const age = phase(u, 0.2, 1) * durationMs;
  for (let i = 0; i < bits.length; i++) {
    const p = bits[i];
    const s = particleAt(p, age, R * 1.02);
    if (!s || s.alpha <= 0.004) continue;
    const px = x + s.x + Math.sin(age * 0.008 + i * 1.7) * 3;
    const py = y + s.y;
    ctx.save();
    ga(ctx, s.alpha);
    ctx.translate(fin(px), fin(py));
    ctx.rotate(s.rot + i);
    const col = i % 3 === 0 ? "#ff5a5a" : i % 3 === 1 ? "#ffd76a" : "#fff6d0";
    ctx.fillStyle = col;
    if (i % 4 === 3) {
      ctx.beginPath();
      ctx.rect(-s.scale, -s.scale * 0.45, s.scale * 2, Math.max(1.2, s.scale * 0.9 * Math.abs(Math.cos(age * 0.01 + i))));
      ctx.fill();
    } else {
      starPath(ctx, 0, 0, 4, s.scale * 1.25, s.scale * 0.4, s.rot);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < stars.length; i++) {
    const p = stars[i];
    const s = particleAt(p, age, R * 0.98);
    if (!s || s.alpha <= 0.004) continue;
    drawSparkle(ctx, x + s.x, y + s.y, s.scale * 1.7, s.rot + i, GIFT_COLS[i % GIFT_COLS.length] || d.accent, s.alpha);
  }
  /* rebote sutil: base de la caja que queda como línea dorada */
  const tray = phase(u, 0.42, 0.62);
  const trayA = (1 - phase(u, 0.7, 0.94)) * tray;
  if (trayA > 0.004) {
    const sp = spring(phase(u, 0.42, 0.8) * 0.45, 6, 16);
    const ty = y + H * 0.4 + H * 0.05 * (1 - sp);
    ctx.save();
    ga(ctx, trayA);
    rr(ctx, x - W * 0.32 * sp, ty, W * 0.64 * sp, H * 0.05, H * 0.025);
    ctx.fillStyle = lin(ctx, 0, ty, 0, ty + H * 0.05, [[0, "#fff3b0"], [0.5, "#ffd24a"], [1, "#b87a10"]]);
    ctx.fill();
    ctx.restore();
  }
  const sp2 = phase(u, 0.45, 0.9);
  if (sp2 > 0) glow(ctx, x, y, R * (0.56 + 0.06 * breathe), "#ffd24a", (0.1 + 0.06 * breathe) * sp2);
}

export const drawGift: EffectDrawFn = (d) => {
  const bits = makeParticles(d.rng, 24, {
    speedMin: 0.55, speedMax: 1.25, sizeMin: 2.6, sizeMax: 5.6, delayMax: 90, drag: 2.4, gravity: 0.44, lifeMin: 0.7, lifeMax: 1.3, spinMax: 9,
  });
  const stars = makeParticles(d.rng, 12, {
    speedMin: 0.45, speedMax: 1.05, sizeMin: 2.6, sizeMax: 5.4, delayMax: 120, drag: 2.6, gravity: 0.12, lifeMin: 0.8, lifeMax: 1.4, spinMax: 4,
  });
  if (d.inTail) {
    giftTail(d, stars);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => giftBox(d.ctx, d.W, d.H, 0, 0.15, 0));
    return;
  }
  if (d.final) {
    giftRest(d);
    return;
  }
  giftFrame(d, bits, stars);
};

/* ========================================================================== */
/* 4 · heart-bloom                                                             */
/* ========================================================================== */

const HEART_COLS = ["#ff6fae", "#ffd0e0", "#ff9ac4", "#ff4477"];

function heartBud(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, charge: number): void {
  const r = Math.min(W, H) * 0.3;
  const s = Math.min(W, H) * 0.42;
  /* respaldo opaco */
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, W * 0.2, H * 0.5, [[0, "#ff8fc0"], [0.4, "#d43a78"], [0.78, "#7a1c48"], [1, "#3c0c24"]]);
  ctx.fill();
  ctx.strokeStyle = "#ffd0e0";
  ctx.lineWidth = Math.max(1.6, Math.min(W, H) * 0.022);
  ctx.stroke();
  /* sépalos */
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.62;
    ctx.save();
    ctx.translate(0, H * 0.3);
    ctx.rotate(a + PI);
    petalPath(ctx, H * 0.25, W * 0.075, 0.05);
    ctx.fillStyle = lin(ctx, -W * 0.07, 0, W * 0.07, -H * 0.25, [[0, "#1e5a2e"], [0.5, "#3f9a52"], [1, "#8fe08a"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(12,40,20,0.8)";
    ctx.lineWidth = Math.max(1.1, W * 0.013);
    ctx.stroke();
    ctx.restore();
  }
  /* corazón central */
  ctx.save();
  ctx.translate(0, H * 0.02);
  heartPath(ctx, 0, 0, s);
  ctx.fillStyle = lin(ctx, -s, -s, s * 0.6, s, [[0, "#ffe0ee"], [0.3, "#ff8fc0"], [0.65, "#f2468a"], [1, "#a81a56"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,224,238,0.8)";
  ctx.lineWidth = Math.max(1.4, s * 0.05);
  ctx.stroke();
  fillEll(ctx, -s * 0.42, -s * 0.38, s * 0.3, s * 0.15, "rgba(255,255,255,0.55)", 1, -0.55);
  fillEll(ctx, -s * 0.12, -s * 0.56, s * 0.08, s * 0.06, "rgba(255,255,255,0.6)", 1);
  if (charge > 0.01) {
    ctx.save();
    ga(ctx, charge * 0.6);
    ctx.fillStyle = rad(ctx, 0, s * 0.1, s * 1.15, [[0, "rgba(255,224,190,0.78)"], [0.5, "rgba(255,140,170,0.3)"], [1, "rgba(255,120,160,0)"]]);
    heartPath(ctx, 0, 0, s);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  /* chispitas */
  const tw = 0.5 + 0.5 * Math.sin(t * 0.004);
  drawSparkle(ctx, W * 0.24, -H * 0.22, Math.min(W, H) * 0.05 * (0.8 + 0.4 * tw), 0.3, "#fff0f6", 0.7);
  drawSparkle(ctx, -W * 0.26, H * 0.08, Math.min(W, H) * 0.035 * (0.8 + 0.4 * tw), 0.9, "#ffd0e0", 0.55);
}

function heartBloomPetal(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, W: number, i: number, inner: boolean, kp: number, out: number): void {
  const baseAng = (i / 6) * TAU - PI * 0.5 + (inner ? PI / 6 : 0) + 0.2;
  const ek = easeOutBack(kp, 2.3);
  const curl = (1 - ek) * (inner ? 1.55 : 1.85);
  const rBase = R * ((inner ? 0.06 : 0.08) + (inner ? 0.17 : 0.25) * easeOutCubic(kp));
  const len = R * ((inner ? 0.3 : 0.42) + (inner ? 0.17 : 0.25) * easeOutBack(kp, 1.8));
  const wid = R * ((inner ? 0.13 : 0.16) + 0.07 * easeOutBack(kp, 1.8));
  ctx.save();
  ga(ctx, Math.min(1, kp * 5) * out);
  ctx.translate(fin(x + Math.cos(baseAng) * rBase), fin(y + Math.sin(baseAng) * rBase));
  ctx.rotate(baseAng + PI * 0.5 + curl + wobble(kp * 0.6, 1.5, 2.0) * 0.12 + (inner ? 0.12 * kp : 0));
  ctx.scale(1, pos(0.6 + 0.4 * easeOutCubic(kp)));
  petalPath(ctx, len, wid, inner ? -0.05 : 0.07 * Math.sin(i * 1.3));
  ctx.fillStyle = inner
    ? lin(ctx, -wid, 0, wid, -len, [[0, "#c02a68"], [0.42, "#f2468a"], [0.8, "#ffb0d0"], [1, "#fff0f6"]])
    : lin(ctx, -wid, 0, wid, -len, [[0, "#8f1c4c"], [0.4, "#e84588"], [0.78, "#ff9ac4"], [1, "#ffe0ee"]]);
  ctx.fill();
  ctx.strokeStyle = inner ? "rgba(120,20,60,0.8)" : "rgba(90,14,44,0.85)";
  ctx.lineWidth = Math.max(1.2, W * 0.014);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.06);
  ctx.quadraticCurveTo(wid * 0.16, -len * 0.5, 0, -len * 0.9);
  ctx.strokeStyle = "rgba(255,235,244,0.55)";
  ctx.lineWidth = Math.max(1, W * 0.011);
  ctx.stroke();
  ctx.restore();
}

function heartRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0028);
  glow(ctx, x, y, R * 1.5, "#ff5a9a", 0.09 + 0.045 * b);
  const pts: readonly (readonly [number, number])[] = [[-0.5, -0.36], [0.5, -0.34], [0.52, 0.32], [-0.5, 0.34], [0.02, -0.52]];
  for (let i = 0; i < pts.length; i++) {
    const beat = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.5);
    const hx = x + pts[i][0] * W;
    const hy = y + pts[i][1] * H;
    const hs = 5 + 2 * beat + (i === 4 ? 1.5 : 0);
    ctx.save();
    ga(ctx, 0.5 + 0.35 * beat);
    heartPath(ctx, hx, hy, hs, Math.sin(i * 2.1) * 0.25);
    ctx.fillStyle = HEART_COLS[i % HEART_COLS.length] || d.accent;
    ctx.fill();
    ctx.restore();
  }
}

function heartTail(d: EffectDrawCtx, hearts: readonly EffectParticle[], petals: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, hearts, HEART_COLS, 1.06);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(30, (Math.max(0, tailAge) / 1000) * 15);
  for (let i = 0; i < 9; i++) {
    const p = hearts.length > 0 ? hearts[i % hearts.length] : null;
    const ang = (i / 9) * TAU + 0.4 + Math.sin(t * 0.0015 + i * 1.2) * 0.12;
    const px = x + Math.cos(ang) * (W * 0.58 + 6 + Math.sin(t * 0.002 + i * 2.1) * 4);
    const py = y + Math.sin(ang) * (H * 0.6 + 5) - drift * (0.5 + (p ? p.speed : 0.5) * 0.5);
    const tw = 0.55 + 0.45 * Math.sin(t * 0.006 + i * 1.9);
    const hs = 3.2 + (p ? p.size * 0.42 : 2.4) + 1.4 * tw;
    ctx.save();
    ga(ctx, fade * (0.35 + 0.5 * tw));
    heartPath(ctx, px, py, hs, Math.sin(i * 1.7 + t * 0.001) * 0.3);
    ctx.fillStyle = HEART_COLS[i % HEART_COLS.length] || accent;
    ctx.fill();
    ctx.restore();
    if (i % 3 === 0) drawSparkle(ctx, px + 8, py - 6, 2.6 + 1.6 * tw, i + t * 0.0006, "#ffd0e0", fade * 0.6 * tw);
  }
  /* pétalos sueltos que caen meciéndose */
  for (let i = 0; i < 6; i++) {
    const p = petals.length > 0 ? petals[i % petals.length] : null;
    const ang = (i / 6) * TAU + 1.1;
    const px = x + Math.cos(ang) * (W * 0.55 + 4) + Math.sin(t * 0.0022 + i * 1.6) * 7;
    const py = y + Math.sin(ang) * (H * 0.56) + drift * 0.5 * (0.4 + (i % 3) * 0.25) - 6;
    const col = i % 2 === 0 ? "#ff9ac4" : "#ff6fae";
    fillEll(ctx, px, py, (p ? p.size : 3) * 0.9, (p ? p.size : 3) * 0.5, col, fade * 0.65, Math.sin(t * 0.003 + i) * 0.9 + i);
  }
}

function heartFrame(d: EffectDrawCtx, hearts: readonly EffectParticle[], petals: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs, accent } = d;
  const R = Math.max(W, H) * 0.5;
  const S = Math.min(W, H);
  if (u < 0.2) {
    /* --- anticipación: latido doble, giro del capullo, luz que se entibia --- */
    const p = phase(u, 0, 0.2);
    const cyc = p * 2.3;
    const fr = cyc - Math.floor(cyc);
    const beat = pulseBell(fr, 0.12, 0.1) + 0.55 * pulseBell(fr, 0.3, 0.09);
    const sc = 1 + 0.085 * beat * (0.45 + 0.55 * p);
    const twist = Math.sin(p * 11) * 0.07 * p;
    glow(ctx, x, y, R * (1.05 + 0.28 * p), "#ff6fae", 0.12 + 0.26 * p);
    glow(ctx, x, y, R * (0.62 + 0.22 * beat), "#ffd0e0", 0.16 * beat * p + 0.04);
    xf(ctx, x, y, twist, sc * (1 + 0.035 * beat * p), sc * (1 - 0.025 * beat * p), () => heartBud(ctx, W, H, t, 0.15 + 0.72 * p));
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const k = phase(u, 0.2, 0.62);
  const ke = easeOutCubic(k);
  const flash = pulseBell(u, 0.235, 0.05);
  const fadeBase = 1 - phase(u, 0.2, 0.34);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.0045);

  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    const sh = 1 + 0.07 * k;
    xf(ctx, x, y, 0, sh, sh, () => {
      rr(ctx, -W * 0.5, -H * 0.5, W, H, Math.min(W, H) * 0.3);
      ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#ff8fc0"], [0.42, "#c0306a"], [0.8, "#6a183e"], [1, "#320a1e"]]);
      ctx.fill();
    });
    ctx.restore();
  }
  /* resplandor */
  glow(ctx, x, y, R * (0.82 + 0.36 * ke), "#ff5a9a", (0.25 + 0.12 * breathe) * phase(u, 0.2, 0.36) * (1 - 0.3 * phase(u, 0.62, 0.95)));
  glow(ctx, x, y, R * (0.5 + 0.7 * ke), "#ffe0ee", flash * 0.9);
  /* ondas */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.05, 0.58 + w * 0.08);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      ringEll(ctx, x, y, R * (0.22 + 0.86 * e), R * (0.2 + 0.74 * e), w === 0 ? "#ffd0e0" : "#ff6fae", (1 - kw) * 3.2 + 0.8, (1 - kw) * 0.65);
    }
  }
  /* pétalos: 6 exteriores + 6 interiores escalonados */
  for (let i = 0; i < 6; i++) {
    const kp = phase(u, 0.2 + i * 0.017, 0.56 + i * 0.017);
    if (kp <= 0) continue;
    const out = 1 - phase(u, 0.64 + i * 0.006, 0.88 + i * 0.006);
    if (out > 0.004) heartBloomPetal(ctx, x, y, R, W, i, false, kp, out);
  }
  for (let i = 0; i < 6; i++) {
    const kp = phase(u, 0.245 + i * 0.017, 0.605 + i * 0.017);
    if (kp <= 0) continue;
    const out = 1 - phase(u, 0.74 + i * 0.005, 0.94 + i * 0.005);
    if (out > 0.004) heartBloomPetal(ctx, x, y, R, W, i, true, kp, out);
  }
  /* corazón que se eleva y crece */
  const heartA = 1 - phase(u, 0.58, 0.86);
  if (heartA > 0.004) {
    const kh = phase(u, 0.2, 0.6);
    const grow = easeOutBack(kh, 2.4);
    const lift = easeOutCubic(phase(u, 0.26, 0.8));
    const hs = S * (0.42 + 0.1 * grow) * (1 - 0.16 * lift);
    const hy = y + H * 0.02 - H * 0.46 * lift;
    const hx = x + W * 0.05 * Math.sin(phase(u, 0.2, 0.85) * PI * 1.5) * lift;
    ctx.save();
    ga(ctx, heartA * Math.min(1, phase(u, 0.2, 0.25)));
    glow(ctx, hx, hy, hs * 2.1, "#ff8fc0", 0.5);
    ctx.translate(fin(hx), fin(hy));
    ctx.rotate(Math.sin(phase(u, 0.2, 0.9) * PI * 2) * 0.12);
    heartPath(ctx, 0, 0, hs);
    ctx.fillStyle = lin(ctx, -hs, -hs, hs * 0.5, hs, [[0, "#ffe0ee"], [0.3, "#ff8fc0"], [0.65, "#f2468a"], [1, "#a81a56"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,230,242,0.85)";
    ctx.lineWidth = Math.max(1.6, hs * 0.05);
    ctx.stroke();
    fillEll(ctx, -hs * 0.42, -hs * 0.38, hs * 0.3, hs * 0.14, "rgba(255,255,255,0.6)", 1, -0.55);
    fillEll(ctx, -hs * 0.12, -hs * 0.56, hs * 0.08, hs * 0.055, "rgba(255,255,255,0.65)", 1);
    ctx.restore();
  }
  /* corazones y pétalos que saltan */
  const age = phase(u, 0.2, 1) * durationMs;
  for (let i = 0; i < hearts.length; i++) {
    const p = hearts[i];
    const s = particleAt(p, age, R * 1.02);
    if (!s || s.alpha <= 0.004) continue;
    const col = HEART_COLS[i % HEART_COLS.length] || accent;
    ctx.save();
    ga(ctx, s.alpha);
    ctx.translate(fin(x + s.x + Math.sin(age * 0.006 + i * 1.6) * 4), fin(y + s.y));
    ctx.rotate(s.rot * 0.6 + Math.sin(age * 0.004 + i) * 0.25);
    heartPath(ctx, 0, 0, s.scale * 1.3);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,235,244,0.7)";
    ctx.lineWidth = Math.max(1, s.scale * 0.22);
    ctx.stroke();
    ctx.restore();
    glow(ctx, x + s.x, y + s.y, s.scale * 2.2, "#ff8fc0", s.alpha * 0.3);
  }
  for (let i = 0; i < petals.length; i++) {
    const p = petals[i];
    const s = particleAt(p, age, R * 0.98);
    if (!s || s.alpha <= 0.004) continue;
    const flutter = 0.4 + 0.6 * Math.abs(Math.cos(age * 0.009 + i * 1.3));
    fillEll(ctx, x + s.x + Math.sin(age * 0.007 + i) * 3, y + s.y, s.scale * 1.1, s.scale * 0.55 * flutter, i % 2 === 0 ? "#ff9ac4" : "#ff6fae", s.alpha, s.rot + i);
  }
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.56 + 0.06 * breathe), "#ff6fae", (0.1 + 0.06 * breathe) * sp);
}

export const drawHeartBloom: EffectDrawFn = (d) => {
  const hearts = makeParticles(d.rng, 18, {
    speedMin: 0.4, speedMax: 1.0, sizeMin: 2.8, sizeMax: 5.6, delayMax: 140, drag: 2.6, gravity: -0.16, lifeMin: 0.8, lifeMax: 1.4, spinMax: 3,
  });
  const petals = makeParticles(d.rng, 12, {
    speedMin: 0.45, speedMax: 1.05, sizeMin: 2.6, sizeMax: 5, delayMax: 130, drag: 2.4, gravity: 0.14, lifeMin: 0.7, lifeMax: 1.3, spinMax: 6,
  });
  if (d.inTail) {
    heartTail(d, hearts, petals);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => heartBud(d.ctx, d.W, d.H, d.t, 0.2));
    return;
  }
  if (d.final) {
    heartRest(d);
    return;
  }
  heartFrame(d, hearts, petals);
};

/* ========================================================================== */
/* 5 · crypt                                                                   */
/* ========================================================================== */

const CRYPT_COLS = ["#b4ff5a", "#8fe07a", "#d6ffb0", "#7ad9a0"];

function cryptSlab(ctx: CanvasRenderingContext2D, W: number, H: number, glowAmt: number, t: number): void {
  const r = Math.min(W, H) * 0.08;
  /* losa opaca: cubre W×H */
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, -W * 0.2, -H * 0.5, W * 0.2, H * 0.5, [[0, "#70708a"], [0.32, "#4e4e64"], [0.68, "#30303f"], [1, "#171722"]]);
  ctx.fill();
  ctx.strokeStyle = "#8a92ac";
  ctx.lineWidth = Math.max(1.8, Math.min(W, H) * 0.024);
  ctx.stroke();
  ctx.save();
  rr(ctx, -W * 0.5 + 2, -H * 0.5 + 2, W - 4, H - 4, Math.max(1, r - 1));
  ctx.clip();
  /* juntas de sillares */
  const rows = [-0.17, 0.16];
  for (let i = 0; i < rows.length; i++) {
    const yy = rows[i] * H;
    ctx.fillStyle = "rgba(8,8,16,0.55)";
    ctx.fillRect(-W * 0.5, yy - H * 0.013, W, H * 0.026);
    ctx.fillStyle = "rgba(190,196,220,0.16)";
    ctx.fillRect(-W * 0.5, yy + H * 0.013, W, H * 0.012);
  }
  const joints: readonly (readonly [number, number, number])[] = [
    [-0.24, -0.5, -0.17], [0.22, -0.5, -0.17], [-0.06, -0.17, 0.16], [0.3, -0.17, 0.16], [-0.32, -0.17, 0.16],
    [0.12, 0.16, 0.5], [-0.22, 0.16, 0.5],
  ];
  for (let i = 0; i < joints.length; i++) {
    const j = joints[i];
    ctx.fillStyle = "rgba(8,8,16,0.5)";
    ctx.fillRect(j[0] * W - W * 0.008, j[1] * H, W * 0.016, (j[2] - j[1]) * H);
    ctx.fillStyle = "rgba(190,196,220,0.13)";
    ctx.fillRect(j[0] * W + W * 0.008, j[1] * H, W * 0.01, (j[2] - j[1]) * H);
  }
  /* biseles */
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, -H * 0.34, [[0, "rgba(255,255,255,0.22)"], [1, "rgba(255,255,255,0)"]]);
  ctx.fillRect(-W * 0.5, -H * 0.5, W, H * 0.16);
  ctx.fillStyle = lin(ctx, 0, H * 0.34, 0, H * 0.5, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.45)"]]);
  ctx.fillRect(-W * 0.5, H * 0.34, W, H * 0.16);
  /* musgo */
  const moss: readonly (readonly [number, number, number])[] = [[-0.36, 0.4, 0.13], [0.37, -0.4, 0.1], [-0.4, -0.36, 0.07], [0.35, 0.35, 0.08]];
  for (let i = 0; i < moss.length; i++) {
    const m = moss[i];
    fillEll(ctx, m[0] * W, m[1] * H, m[2] * W, m[2] * H * 0.62, "rgba(96,150,62,0.5)", 1, i * 0.7);
    fillEll(ctx, (m[0] + 0.04) * W, (m[1] - 0.03) * H, m[2] * W * 0.5, m[2] * H * 0.36, "rgba(150,200,90,0.45)", 1, i * 0.4);
  }
  /* arco grabado */
  const aw = W * 0.21;
  const atop = -H * 0.25;
  const abot = H * 0.31;
  const arch = (): void => {
    ctx.beginPath();
    ctx.moveTo(-aw, abot);
    ctx.lineTo(-aw, -H * 0.02);
    ctx.quadraticCurveTo(-aw, atop, 0, atop);
    ctx.quadraticCurveTo(aw, atop, aw, -H * 0.02);
    ctx.lineTo(aw, abot);
    ctx.closePath();
  };
  arch();
  ctx.fillStyle = "rgba(10,10,20,0.32)";
  ctx.fill();
  arch();
  ctx.strokeStyle = "rgba(6,6,14,0.7)";
  ctx.lineWidth = Math.max(4, W * 0.05);
  ctx.stroke();
  arch();
  ctx.strokeStyle = "rgba(160,168,196,0.6)";
  ctx.lineWidth = Math.max(1.6, W * 0.02);
  ctx.stroke();
  /* cruz central */
  const cw = W * 0.034;
  ctx.fillStyle = "rgba(6,6,14,0.65)";
  ctx.fillRect(-cw + 2, -H * 0.04 + 2, cw * 2, H * 0.3);
  ctx.fillRect(-W * 0.085 + 2, -H * 0.07 + 2, W * 0.17, H * 0.052);
  ctx.fillStyle = "rgba(206,210,230,0.85)";
  ctx.fillRect(-cw, -H * 0.04, cw * 2, H * 0.3);
  ctx.fillRect(-W * 0.085, -H * 0.07, W * 0.17, H * 0.052);
  /* runas laterales */
  for (let i = 0; i < 4; i++) {
    const sx = (i < 2 ? -1 : 1) * W * 0.36;
    const sy = (i % 2 === 0 ? -0.08 : 0.12) * H;
    ctx.beginPath();
    ctx.moveTo(sx - W * 0.02, sy - H * 0.04);
    ctx.lineTo(sx + W * 0.02, sy);
    ctx.lineTo(sx - W * 0.02, sy + H * 0.04);
    ctx.strokeStyle = "rgba(10,10,20,0.6)";
    ctx.lineWidth = Math.max(2.4, W * 0.02);
    ctx.stroke();
    ctx.strokeStyle = glowAmt > 0.02 ? `rgba(180,255,90,${(0.4 + 0.5 * glowAmt).toFixed(3)})` : "rgba(170,176,204,0.45)";
    ctx.lineWidth = Math.max(1.2, W * 0.01);
    ctx.stroke();
  }
  /* grietas */
  const cracks: readonly (readonly (readonly [number, number])[])[] = [
    [[-0.06, -0.42], [-0.12, -0.32], [-0.04, -0.26], [-0.1, -0.18]],
    [[0.18, 0.02], [0.26, 0.06], [0.22, 0.14], [0.3, 0.2], [0.24, 0.28]],
    [[-0.3, 0.02], [-0.24, 0.08], [-0.28, 0.16]],
  ];
  for (let c = 0; c < cracks.length; c++) {
    const pts = cracks[c];
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = pts[i][0] * W;
      const py = pts[i][1] * H;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = "rgba(6,6,12,0.8)";
    ctx.lineWidth = Math.max(1.8, W * 0.022);
    ctx.stroke();
    if (glowAmt > 0.02) {
      ctx.strokeStyle = `rgba(170,255,90,${(glowAmt * (0.65 + 0.35 * Math.sin(t * 0.016 + c * 2.1))).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, W * 0.011);
      ctx.stroke();
    }
  }
  ctx.restore();
  /* friso superior */
  ctx.fillStyle = "rgba(130,136,164,0.55)";
  for (let i = -3; i <= 3; i++) {
    const px = i * W * 0.1;
    poly(ctx, [[px - W * 0.03, -H * 0.435], [px + W * 0.03, -H * 0.435], [px, -H * 0.47]]);
    ctx.fill();
  }
}

function cryptSlabHalf(ctx: CanvasRenderingContext2D, W: number, H: number, side: number, glowAmt: number, t: number): void {
  /* mitad de losa con borde de rotura en zigzag */
  const zig: readonly (readonly [number, number])[] = [
    [0, -0.62], [-0.028, -0.42], [0.022, -0.24], [-0.02, -0.06], [0.026, 0.12], [-0.018, 0.3], [0.02, 0.46], [0, 0.62],
  ];
  ctx.save();
  ctx.beginPath();
  if (side < 0) {
    ctx.moveTo(-W * 0.7, -H * 0.62);
    for (let i = 0; i < zig.length; i++) ctx.lineTo(zig[i][0] * W, zig[i][1] * H);
    ctx.lineTo(-W * 0.7, H * 0.62);
  } else {
    ctx.moveTo(W * 0.7, -H * 0.62);
    for (let i = 0; i < zig.length; i++) ctx.lineTo(zig[i][0] * W, zig[i][1] * H);
    ctx.lineTo(W * 0.7, H * 0.62);
  }
  ctx.closePath();
  ctx.clip();
  cryptSlab(ctx, W, H, glowAmt, t);
  ctx.restore();
  /* canto de la rotura */
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < zig.length; i++) {
    if (i === 0) ctx.moveTo(zig[i][0] * W, zig[i][1] * H);
    else ctx.lineTo(zig[i][0] * W, zig[i][1] * H);
  }
  ctx.strokeStyle = glowAmt > 0.05 ? "rgba(190,255,110,0.7)" : "rgba(20,20,32,0.7)";
  ctx.lineWidth = Math.max(1.6, W * 0.02);
  ctx.stroke();
  ctx.restore();
}

function cryptMist(ctx: CanvasRenderingContext2D, cx: number, cy: number, W: number, H: number, u: number, t: number, drift: number, gain: number): void {
  for (let i = 0; i < 7; i++) {
    const km = phase(u, 0.2 + i * 0.03, 0.66 + i * 0.025);
    if (km <= 0) continue;
    const e = easeOutCubic(km);
    const ang = -PI * 0.5 + (i - 3) * 0.72;
    const dist = 0.16 + 0.44 * e + i * 0.012;
    const px = cx + Math.cos(ang) * W * dist + Math.sin(t * 0.0015 + i * 1.7) * W * 0.03;
    const py = cy + Math.sin(ang) * H * dist * 0.9 - H * (0.1 * drift + 0.2 * e) + Math.cos(t * 0.0012 + i * 2.1) * H * 0.02;
    const rr0 = Math.min(W, H) * (0.17 + 0.2 * e) * (0.85 + 0.15 * Math.sin(t * 0.002 + i));
    const vis = (Math.sin(Math.min(1, km) * PI * 0.9) * 0.55 + 0.25 * e) * (1 - phase(u, 0.72 + i * 0.01, 0.97));
    const a = clamp01(vis * gain);
    if (a <= 0.004) continue;
    ctx.save();
    ga(ctx, a);
    ctx.fillStyle = rad(ctx, px, py, rr0, [[0, "rgba(150,255,120,0.32)"], [0.55, "rgba(80,200,96,0.17)"], [1, "rgba(30,110,60,0)"]]);
    ell(ctx, px, py, rr0, rr0 * 0.78, Math.sin(i * 2.3) * 0.4);
    ctx.fill();
    ctx.restore();
  }
}

function cryptRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0021);
  glow(ctx, x, y, R * 1.5, "#7dff6a", 0.07 + 0.04 * b);
  /* nieblas bajas en las esquinas */
  for (let i = 0; i < 2; i++) {
    const px = x + (i === 0 ? -0.44 : 0.44) * W;
    const py = y + H * 0.46 + Math.sin(t * 0.0016 + i * 2) * 3;
    ctx.save();
    ga(ctx, 0.28 + 0.1 * b);
    ctx.fillStyle = rad(ctx, px, py, W * 0.3, [[0, "rgba(150,255,120,0.5)"], [0.6, "rgba(80,200,96,0.22)"], [1, "rgba(30,110,60,0)"]]);
    ell(ctx, px, py, W * 0.3, H * 0.16);
    ctx.fill();
    ctx.restore();
  }
  /* ascuas verdes */
  const pts: readonly (readonly [number, number])[] = [[-0.48, -0.3], [0.46, -0.38], [0.52, 0.08], [-0.52, 0.12], [0.1, -0.5]];
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * W;
    const py = y + pts[i][1] * H + Math.sin(t * 0.0018 + i * 1.6) * 3;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.004 + i * 2.4);
    glow(ctx, px, py, 4 + 2 * tw, CRYPT_COLS[i % CRYPT_COLS.length] || d.accent, 0.3 + 0.35 * tw);
    fillEll(ctx, px, py, 1.4, 1.4, "#e6ffd0", 0.45 + 0.35 * tw);
  }
}

function cryptTail(d: EffectDrawCtx, dust: readonly EffectParticle[], chunks: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, dust, CRYPT_COLS, 1.08);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(30, (Math.max(0, tailAge) / 1000) * 14);
  /* niebla verde que se desliza por el borde */
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * TAU + 0.3;
    const px = x + Math.cos(ang) * (W * 0.55 + 8) + Math.sin(t * 0.0017 + i * 1.9) * 8;
    const py = y + Math.sin(ang) * (H * 0.52 + 4) - drift * 0.45 + Math.cos(t * 0.0013 + i * 1.2) * 5;
    const rr0 = Math.min(W, H) * (0.16 + (i % 3) * 0.03);
    const pulse = 0.6 + 0.4 * Math.sin(t * 0.002 + i * 1.7);
    ctx.save();
    ga(ctx, fade * 0.32 * pulse);
    ctx.fillStyle = rad(ctx, px, py, rr0, [[0, "rgba(150,255,120,0.5)"], [0.55, "rgba(80,200,96,0.22)"], [1, "rgba(30,110,60,0)"]]);
    ell(ctx, px, py, rr0, rr0 * 0.72, i * 1.1);
    ctx.fill();
    ctx.restore();
    if (i % 2 === 0) {
      const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 2.2);
      const ex = px + Math.cos(ang) * 10;
      const ey = py - 6 - drift * 0.2;
      glow(ctx, ex, ey, 4 + 2 * tw, CRYPT_COLS[i % CRYPT_COLS.length] || accent, fade * (0.35 + 0.4 * tw));
      fillEll(ctx, ex, ey, 1.5, 1.5, "#e6ffd0", fade * (0.5 + 0.35 * tw));
    }
  }
  /* motas de polvo suspendidas */
  for (let i = 0; i < 8; i++) {
    const p = chunks.length > 0 ? chunks[i % chunks.length] : null;
    const ang = (i / 8) * TAU + 0.9 + Math.sin(t * 0.0012 + i) * 0.1;
    const px = x + Math.cos(ang) * (W * 0.6 + 4);
    const py = y + Math.sin(ang) * (H * 0.6 + 3) - drift * 0.35;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.004 + i * 1.3);
    fillEll(ctx, px, py, 1.6 + (p ? p.size * 0.14 : 1), 1.6 + (p ? p.size * 0.14 : 1), "#c8d0e0", fade * (0.3 + 0.35 * tw));
  }
}

function cryptFrame(d: EffectDrawCtx, dust: readonly EffectParticle[], chunks: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const R = Math.max(W, H) * 0.5;
  if (u < 0.2) {
    /* --- anticipación: la losa tiembla, sale polvo, las grietas se encienden --- */
    const p = phase(u, 0, 0.2);
    const amp = easeInQuad(p);
    const dx = Math.sin(p * 74) * W * 0.016 * amp;
    const dy = Math.cos(p * 59) * H * 0.01 * amp;
    const rot = Math.sin(p * 57) * 0.024 * amp;
    glow(ctx, x, y, R * (1.02 + 0.28 * p), "#7dff6a", 0.08 + 0.26 * p);
    /* polvo que cae del borde inferior */
    for (let i = 0; i < 8; i++) {
      const fx = ((i * 0.37 + 0.13) % 1 - 0.5) * W * 0.9;
      const fall = ((p * (1.4 + (i % 3) * 0.4) + i * 0.13) % 1);
      const px = x + fx + Math.sin(i * 2.3) * 3;
      const py = y + H * 0.46 + fall * H * 0.22;
      fillEll(ctx, px, py, 1.4 + (i % 3) * 0.5, 1.4 + (i % 3) * 0.5, "#b8bccc", (1 - fall) * p * 0.75);
    }
    xf(ctx, x + dx, y + dy, rot, 1, 1, () => cryptSlab(ctx, W, H, p, t));
    /* líneas de temblor a los lados */
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 3; i++) {
        const yy = (-0.22 + i * 0.2) * H;
        const xx = s * (W * 0.6 + 4 + i * 3);
        const a = p * (0.45 + 0.35 * Math.sin(t * 0.03 + i * 2 + s));
        ctx.save();
        ga(ctx, a);
        ctx.strokeStyle = "#c8d0e8";
        ctx.lineWidth = Math.max(1.4, W * 0.014);
        ctx.beginPath();
        ctx.moveTo(xx, y + yy - H * 0.05);
        ctx.lineTo(xx + s * W * 0.03, y + yy);
        ctx.lineTo(xx, y + yy + H * 0.05);
        ctx.stroke();
        ctx.restore();
      }
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const k = phase(u, 0.2, 0.62);
  const slide = easeInOutCubic(k);
  const kf = phase(u, 0.56, 0.96);
  const fall = easeInQuad(kf);
  const flash = pulseBell(u, 0.225, 0.05);
  const fadeBase = 1 - phase(u, 0.2, 0.32);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.0038);

  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    xf(ctx, x, y, 0, 1 + 0.05 * k, 1 + 0.05 * k, () => {
      rr(ctx, -W * 0.5, -H * 0.5, W, H, Math.min(W, H) * 0.08);
      ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#5a5a70"], [0.5, "#30303f"], [1, "#171722"]]);
      ctx.fill();
    });
    ctx.restore();
  }
  /* resplandor espectral */
  glow(ctx, x, y, R * (0.8 + 0.35 * easeOutCubic(k)), "#7dff6a", (0.24 + 0.12 * breathe) * phase(u, 0.2, 0.36) * (1 - 0.25 * phase(u, 0.62, 0.95)));
  glow(ctx, x, y, R * (0.5 + 0.65 * slide), "#d6ffb0", flash * 0.85);
  /* rayos fantasmales */
  const rayA = 1 - phase(u, 0.42, 0.8);
  if (rayA > 0.004) {
    const rl = phase(u, 0.2, 0.5);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const a = -PI * 0.5 + (i - 2) * 0.36;
      const len = R * (0.5 + 0.9 * easeOutExpo(rl)) * (0.85 + 0.15 * Math.sin(t * 0.006 + i * 1.7));
      const w = W * 0.05 * (1 + 0.25 * Math.sin(t * 0.008 + i));
      const gr = lin(ctx, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, [[0, "rgba(214,255,176,0.65)"], [0.55, "rgba(140,255,130,0.3)"], [1, "rgba(90,220,110,0)"]]);
      ray(ctx, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, w, w * 0.15, gr, rayA * (0.55 + 0.25 * Math.sin(t * 0.007 + i * 2.1)));
    }
    ctx.restore();
  }
  /* ondas */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.05, 0.6 + w * 0.08);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      ringEll(ctx, x, y, R * (0.22 + 0.86 * e), R * (0.2 + 0.74 * e), w === 0 ? "#d6ffb0" : "#7dff6a", (1 - kw) * 3.2 + 0.8, (1 - kw) * 0.6);
    }
  }
  /* niebla espectral */
  cryptMist(ctx, x, y, W, H, u, t, 1, 1);
  /* mitades de la losa que se deslizan, se inclinan y caen */
  const halfA = 1 - phase(u, 0.54, 0.8);
  if (halfA > 0.004) {
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -1 : 1;
      const tx = x + side * W * (0.1 + 0.48 * slide);
      const ty = y + H * (0.02 + 0.06 * slide + 0.34 * fall) + Math.sin(k * PI * 2) * H * 0.015;
      const rot = side * (0.26 * slide + 0.2 * fall) + wobble(k * 0.8, 1.8, 2.2) * 0.06;
      ctx.save();
      ga(ctx, halfA);
      ctx.translate(fin(tx), fin(ty));
      ctx.rotate(fin(rot));
      cryptSlabHalf(ctx, W, H, side, 0.55 + 0.35 * (1 - slide), t);
      ctx.restore();
    }
  }
  /* escombros y polvo */
  const age = phase(u, 0.2, 1) * durationMs;
  for (let i = 0; i < chunks.length; i++) {
    const p = chunks[i];
    const s = particleAt(p, age, R * 0.95);
    if (!s || s.alpha <= 0.004) continue;
    ctx.save();
    ga(ctx, s.alpha);
    ctx.translate(fin(x + s.x), fin(y + s.y));
    ctx.rotate(s.rot + i);
    const r0 = s.scale;
    poly(ctx, [[-r0, -r0 * 0.7], [r0 * 0.6, -r0], [r0, r0 * 0.4], [r0 * 0.1, r0 * 0.9], [-r0 * 0.8, r0 * 0.5]]);
    ctx.fillStyle = lin(ctx, -r0, -r0, r0, r0, [[0, "#7a7a92"], [0.6, "#4a4a5e"], [1, "#262630"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(10,10,18,0.7)";
    ctx.lineWidth = Math.max(1, r0 * 0.2);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < dust.length; i++) {
    const p = dust[i];
    const s = particleAt(p, age, R * 1.05);
    if (!s || s.alpha <= 0.004) continue;
    const col = CRYPT_COLS[i % CRYPT_COLS.length] || d.accent;
    glow(ctx, x + s.x, y + s.y, s.scale * 2.4, col, s.alpha * 0.65);
    fillEll(ctx, x + s.x, y + s.y, s.scale * 0.55, s.scale * 0.55, "#e6ffd0", s.alpha * 0.9);
  }
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.56 + 0.06 * breathe), "#7dff6a", (0.08 + 0.05 * breathe) * sp);
}

export const drawCrypt: EffectDrawFn = (d) => {
  const dust = makeParticles(d.rng, 22, {
    angleMin: -PI * 0.95, angleMax: -PI * 0.05, speedMin: 0.25, speedMax: 0.8, sizeMin: 2.2, sizeMax: 5.2,
    delayMax: 180, drag: 1.8, gravity: -0.1, lifeMin: 0.9, lifeMax: 1.6, spinMax: 2,
  });
  const chunks = makeParticles(d.rng, 12, {
    speedMin: 0.45, speedMax: 1.0, sizeMin: 3, sizeMax: 6.5, delayMax: 90, drag: 2.0, gravity: 0.95, lifeMin: 0.55, lifeMax: 1.05, spinMax: 7,
  });
  if (d.inTail) {
    cryptTail(d, dust, chunks);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => cryptSlab(d.ctx, d.W, d.H, 0, d.t));
    return;
  }
  if (d.final) {
    cryptRest(d);
    return;
  }
  cryptFrame(d, dust, chunks);
};

/* ========================================================================== */
/* 6 · confetti                                                                */
/* ========================================================================== */

const CONFETTI_COLS = ["#ff5ad1", "#5af0ff", "#ffd447", "#9dff4f", "#ff7a2f", "#b36bff"];

function partySphere(ctx: CanvasRenderingContext2D, R: number, t: number, charge: number): void {
  ctx.save();
  ell(ctx, 0, 0, R, R);
  ctx.fillStyle = rad(ctx, -R * 0.3, -R * 0.36, R * 1.6, [[0, "#ffe2fb"], [0.2, "#ff7ad9"], [0.52, "#c23ac0"], [0.8, "#6a1fa8"], [1, "#34105c"]]);
  ctx.fill();
  ell(ctx, 0, 0, R, R);
  ctx.clip();
  ctx.rotate(-0.62);
  for (let i = 0; i < 4; i++) {
    fillEll(ctx, 0, (-0.62 + i * 0.42) * R, R * 1.4, R * 0.11, CONFETTI_COLS[(i + 1) % CONFETTI_COLS.length] || "#5af0ff", 0.72);
  }
  ctx.rotate(0.62);
  fillEll(ctx, -R * 0.32, -R * 0.4, R * 0.32, R * 0.18, "rgba(255,255,255,0.6)", 1, -0.6);
  fillEll(ctx, -R * 0.1, -R * 0.62, R * 0.1, R * 0.055, "rgba(255,255,255,0.55)", 1);
  if (charge > 0.01) {
    ctx.fillStyle = rad(ctx, 0, 0, R * 1.05, [[0, "rgba(255,255,255,0)"], [0.62, "rgba(255,240,170,0)"], [1, `rgba(255,244,190,${(0.55 * clamp01(charge)).toFixed(3)})`]]);
    ctx.fillRect(-R, -R, R * 2, R * 2);
  }
  ctx.restore();
  ringEll(ctx, 0, 0, R * 0.97, R * 0.97, "rgba(255,240,250,0.4)", Math.max(1.4, R * 0.045));
  const dots: readonly (readonly [number, number])[] = [[0.32, 0.2], [-0.42, 0.3], [0.1, 0.55], [-0.2, -0.15]];
  for (let i = 0; i < dots.length; i++) {
    drawSparkle(ctx, dots[i][0] * R, dots[i][1] * R, R * (0.07 + 0.02 * (i % 2)), t * 0.001 + i, "#fff6d0", 0.55 + 0.3 * Math.sin(t * 0.004 + i));
  }
}

function partyBall(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, charge: number): void {
  const U = Math.min(W, H);
  const R = U * 0.43;
  /* respaldo opaco rayado: cubre W×H */
  rr(ctx, -W * 0.5, -H * 0.5, W, H, U * 0.24);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#5c2496"], [0.5, "#3a1466"], [1, "#1c0a38"]]);
  ctx.fill();
  ctx.strokeStyle = "#ffd447";
  ctx.lineWidth = Math.max(1.6, U * 0.024);
  ctx.stroke();
  ctx.save();
  rr(ctx, -W * 0.5 + 2, -H * 0.5 + 2, W - 4, H - 4, U * 0.22);
  ctx.clip();
  ctx.rotate(-0.5);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = CONFETTI_COLS[i % CONFETTI_COLS.length] || "#5af0ff";
    ctx.fillRect(-W, (-0.66 + i * 0.25) * H, W * 2, H * 0.07);
  }
  ctx.rotate(0.5);
  ctx.restore();
  /* cuerda con nudo */
  const topY = -R - H * 0.02;
  curve(ctx, 0, topY, W * 0.04, topY - H * 0.06, -W * 0.08, topY - H * 0.1, W * 0.04, topY - H * 0.16, "#ffe08a", Math.max(1.6, U * 0.022));
  fillEll(ctx, 0, topY, W * 0.055, H * 0.035, lin(ctx, -W * 0.05, topY, W * 0.05, topY, [[0, "#fff3b0"], [0.5, "#ffd447"], [1, "#c98a12"]]));
  ringEll(ctx, 0, topY, W * 0.055, H * 0.035, "rgba(120,74,8,0.8)", Math.max(1, U * 0.014));
  /* esfera */
  xf(ctx, 0, -H * 0.01, 0, 1, 1, () => partySphere(ctx, R, t, charge));
}

function partyBallHalf(ctx: CanvasRenderingContext2D, H: number, R: number, side: number, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-R * 1.2, side < 0 ? -R * 1.2 : 0, R * 2.4, R * 1.2);
  ctx.clip();
  ctx.translate(0, -H * 0.01);
  partySphere(ctx, R, t, 0.4);
  ctx.restore();
}

function confettiRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0026);
  glow(ctx, x, y, R * 1.5, "#ff5ad1", 0.08 + 0.04 * b);
  const pts: readonly (readonly [number, number])[] = [
    [-0.5, -0.36], [0.5, -0.34], [-0.52, 0.2], [0.52, 0.24], [-0.3, 0.44], [0.34, -0.48], [-0.44, 0.02], [0.02, -0.53],
  ];
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * W;
    const py = y + pts[i][1] * H + Math.sin(t * 0.002 + i * 1.3) * 2.5;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.0045 + i * 1.9);
    ctx.save();
    ga(ctx, 0.4 + 0.45 * tw);
    ctx.translate(fin(px), fin(py));
    ctx.rotate(i * 0.7 + Math.sin(t * 0.0016 + i) * 0.3);
    ctx.fillStyle = CONFETTI_COLS[i % CONFETTI_COLS.length] || d.accent;
    if (i % 3 === 0) {
      starPath(ctx, 0, 0, 4, 4.5 + 1.5 * tw, 1.6 + 0.5 * tw, 0);
      ctx.fill();
    } else {
      ctx.fillRect(-3.6, -2, 7.2, 4);
    }
    ctx.restore();
  }
}

function confettiTail(d: EffectDrawCtx, pieces: readonly EffectParticle[], stars: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, stars, CONFETTI_COLS, 1.06);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  /* confeti cayendo despacio alrededor del nodo */
  for (let i = 0; i < 16; i++) {
    const p = pieces.length > 0 ? pieces[(i * 3) % pieces.length] : null;
    const ang = (i / 16) * TAU + (p ? p.angle : i);
    const rx = W * 0.58 + 6 + (i % 3) * 5;
    const baseY = y + Math.sin(ang) * (H * 0.62 + 4);
    const fall = ((Math.max(0, tailAge) * 0.045 * (0.5 + (p ? p.speed : 0.6)) + i * 37) % (H * 0.34)) - H * 0.17;
    const px = x + Math.cos(ang) * rx + Math.sin(t * 0.002 + i * 1.4) * 7;
    const py = baseY + fall;
    const flutter = 0.35 + 0.65 * Math.abs(Math.cos(t * 0.004 + i * 1.7));
    const tw = 0.55 + 0.45 * Math.sin(t * 0.005 + i * 2.1);
    ctx.save();
    ga(ctx, fade * (0.45 + 0.4 * tw));
    ctx.translate(fin(px), fin(py));
    ctx.rotate(Math.sin(t * 0.003 + i) * 1.1 + i);
    ctx.fillStyle = CONFETTI_COLS[i % CONFETTI_COLS.length] || accent;
    const sz = 3.4 + (p ? p.size * 0.36 : 1.4);
    ctx.fillRect(-sz, -sz * 0.5 * flutter, sz * 2, Math.max(1.4, sz * flutter));
    ctx.restore();
  }
  /* destellos */
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU + 0.9;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.6);
    drawSparkle(ctx, x + Math.cos(ang) * (W * 0.56 + 4), y + Math.sin(ang) * (H * 0.58 + 4) - 4, 2.4 + 2.2 * tw, i + t * 0.0007, i % 2 === 0 ? "#ffd447" : "#fff6d0", fade * (0.3 + 0.5 * tw));
  }
}

function confettiFrame(
  d: EffectDrawCtx,
  pieces: readonly EffectParticle[],
  stars: readonly EffectParticle[],
  streamers: readonly EffectParticle[],
): void {
  const { ctx, x, y, W, H, u, t, durationMs, accent } = d;
  const U = Math.min(W, H);
  const R = Math.max(W, H) * 0.5;
  const ballR = U * 0.43;
  if (u < 0.2) {
    /* --- anticipación: la bola se aplasta, gira más rápido, tiembla y carga luz --- */
    const p = phase(u, 0, 0.2);
    const ae = easeInQuad(p);
    const spin = p * p * 3.0;
    const sq = 1 + 0.11 * ae * (0.75 + 0.25 * Math.sin(p * 42));
    const sx = sq;
    const sy = 1 / sq;
    const dx = Math.sin(p * 64) * W * 0.022 * ae;
    const dy = -Math.abs(Math.sin(p * 38)) * H * 0.03 * ae;
    glow(ctx, x, y, R * (1.05 + 0.3 * p), "#ff5ad1", 0.12 + 0.26 * p);
    glow(ctx, x, y, R * (0.7 + 0.2 * p), "#ffd447", 0.06 + 0.22 * p);
    /* respaldo opaco que sigue tapando mientras se deforma */
    xf(ctx, x + dx, y + dy - H * 0.03 * ae, 0, sx, sy, () => partyBall(ctx, W, H, t, p));
    /* la esfera gira sobre sí misma (rayas y brillos rotando) */
    const topY = y + dy - H * 0.03 * ae - H * 0.01 * sy;
    xf(ctx, x + dx, topY, spin, 1, 1, () => {
      ctx.save();
      ell(ctx, 0, 0, ballR, ballR);
      ctx.clip();
      partySphere(ctx, ballR, t, p * 1.2);
      ctx.restore();
    });
    /* chispas alrededor */
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + p * 3;
      const rr0 = R * (0.62 + 0.08 * Math.sin(i * 2.3));
      const tw = 0.5 + 0.5 * Math.sin(t * 0.02 + i * 1.9);
      drawSparkle(ctx, x + Math.cos(a) * rr0 * 1.04, y + Math.sin(a) * rr0 * 0.9, 2.2 + 4.5 * p * tw, i + p * 2, CONFETTI_COLS[i % CONFETTI_COLS.length] || accent, p * (0.35 + 0.55 * tw));
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const k = phase(u, 0.2, 0.55);
  const ke = easeOutExpo(k);
  const flash = pulseBell(u, 0.22, 0.05);
  const fadeBase = 1 - phase(u, 0.2, 0.3);

  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    const sh = 1 + 0.1 * k;
    xf(ctx, x, y, 0, sh, sh, () => {
      rr(ctx, -W * 0.5, -H * 0.5, W, H, U * 0.24);
      ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#5c2496"], [0.5, "#3a1466"], [1, "#1c0a38"]]);
      ctx.fill();
    });
    ctx.restore();
  }
  /* mitades de la bola que salen despedidas */
  const halfA = 1 - phase(u, 0.2, 0.36);
  if (halfA > 0.004) {
    const he = easeOutExpo(phase(u, 0.2, 0.42));
    for (let s = -1; s <= 1; s += 2) {
      ctx.save();
      ga(ctx, halfA);
      ctx.translate(x + s * W * 0.06 * he, y + s * H * (0.03 + 0.5 * he));
      ctx.rotate(s * 0.55 * he);
      partyBallHalf(ctx, H, ballR, s, t);
      ctx.restore();
    }
  }
  /* fogonazo: estrella + resplandor */
  glow(ctx, x, y, R * (0.7 + 0.5 * ke), "#ff5ad1", (0.26 + 0.12 * Math.sin(t * 0.0045)) * phase(u, 0.2, 0.36) * (1 - 0.3 * phase(u, 0.62, 0.95)));
  glow(ctx, x, y, R * (0.5 + 0.8 * ke), "#fff6d0", flash * 0.95);
  /* estrella de destello */
  const stA = 1 - phase(u, 0.2, 0.42);
  if (stA > 0.004) {
    ctx.save();
    ga(ctx, stA * 0.85);
    ctx.globalCompositeOperation = "lighter";
    const sr = R * (0.35 + 0.95 * easeOutExpo(phase(u, 0.2, 0.42)));
    starPath(ctx, x, y, 12, sr, sr * 0.32, phase(u, 0.2, 0.42) * 0.8);
    ctx.fillStyle = "#fff6d0";
    ctx.fill();
    ctx.restore();
  }
  /* ondas de choque */
  for (let w = 0; w < 3; w++) {
    const kw = phase(u, 0.2 + w * 0.035, 0.58 + w * 0.07);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      const col = w === 0 ? "#5af0ff" : w === 1 ? "#ff5ad1" : "#ffd447";
      ringEll(ctx, x, y, R * (0.24 + 0.92 * e), R * (0.22 + 0.82 * e), col, (1 - kw) * 4 + 1, (1 - kw) * 0.7);
    }
  }
  /* líneas de velocidad */
  const sl = 1 - phase(u, 0.2, 0.44);
  if (sl > 0.004) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.19;
      const r0 = R * (0.3 + 0.3 * easeOutCubic(phase(u, 0.2, 0.4)));
      const r1 = r0 + R * (0.2 + 0.09 * (i % 4)) * easeOutCubic(clamp01(sl + 0.25));
      ray(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, 1.7, 0.3, CONFETTI_COLS[i % CONFETTI_COLS.length] || accent, sl * 0.7);
    }
  }
  const age = phase(u, 0.2, 1) * durationMs;
  /* serpentinas rizadas */
  for (let i = 0; i < streamers.length; i++) {
    const p = streamers[i];
    const s = particleAt(p, age, R * 1.02);
    if (!s || s.alpha <= 0.004) continue;
    const span = clamp01((age - p.delay) / 260);
    if (span <= 0.02) continue;
    const ang = p.angle + Math.sin(age * 0.004 + i * 1.7) * 0.55;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const len = s.scale * 5.0 * easeOutCubic(span);
    const amp = s.scale * 2.4 * easeOutCubic(span);
    const pts: [number, number][] = [];
    for (let j = 0; j <= 10; j++) {
      const f = j / 10;
      const wob = Math.sin(f * TAU * 1.9 + age * 0.007 + i * 1.9) * amp * (0.3 + 0.7 * f);
      pts.push([x + s.x + ca * len * f - sa * wob, y + s.y + sa * len * f + ca * wob + H * 0.004 * age * f * f]);
    }
    const col = CONFETTI_COLS[(i * 2 + 1) % CONFETTI_COLS.length] || accent;
    ribbonStrip(ctx, pts, s.scale * 1.35, s.scale * 0.8, col, s.alpha, "rgba(255,255,255,0.55)");
  }
  /* confeti */
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i];
    const s = particleAt(p, age, R * 1.08);
    if (!s || s.alpha <= 0.004) continue;
    const flutter = 0.3 + 0.7 * Math.abs(Math.cos(age * 0.011 * (0.6 + (p.variant % 4) * 0.14) + i * 1.3));
    ctx.save();
    ga(ctx, s.alpha);
    ctx.translate(fin(x + s.x + Math.sin(age * 0.006 + i * 1.9) * 5), fin(y + s.y));
    ctx.rotate(s.rot + Math.sin(age * 0.005 + i) * 0.6 + i);
    ctx.fillStyle = CONFETTI_COLS[i % CONFETTI_COLS.length] || accent;
    const sz = s.scale;
    if (i % 5 === 4) {
      ell(ctx, 0, 0, sz, sz * 0.55 * flutter);
      ctx.fill();
    } else if (i % 5 === 3) {
      starPath(ctx, 0, 0, 4, sz * 1.2, sz * 0.4, 0);
      ctx.fill();
    } else {
      ctx.fillRect(-sz, -sz * 0.55 * flutter, sz * 2, Math.max(1.2, sz * 1.1 * flutter));
    }
    ctx.restore();
  }
  /* estrellitas */
  for (let i = 0; i < stars.length; i++) {
    const p = stars[i];
    const s = particleAt(p, age, R * 1.04);
    if (!s || s.alpha <= 0.004) continue;
    const col = i % 2 === 0 ? "#ffd447" : "#fff6d0";
    glow(ctx, x + s.x, y + s.y, s.scale * 2.6, col, s.alpha * 0.55);
    drawSparkle(ctx, x + s.x, y + s.y, s.scale * 1.9, s.rot + i, col, s.alpha);
  }
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.56 + 0.06 * Math.sin(t * 0.0045)), "#ff5ad1", (0.09 + 0.05 * Math.sin(t * 0.0045)) * sp);
}

export const drawConfetti: EffectDrawFn = (d) => {
  const pieces = makeParticles(d.rng, 40, {
    speedMin: 0.5, speedMax: 1.3, sizeMin: 2.4, sizeMax: 5.6, delayMax: 80, drag: 2.2, gravity: 0.55, lifeMin: 0.6, lifeMax: 1.3, spinMax: 10,
  });
  const stars = makeParticles(d.rng, 10, {
    speedMin: 0.5, speedMax: 1.15, sizeMin: 2.6, sizeMax: 5.6, delayMax: 110, drag: 2.5, gravity: 0.2, lifeMin: 0.8, lifeMax: 1.4, spinMax: 5,
  });
  const streamers = makeParticles(d.rng, 7, {
    angleMin: -PI * 0.95, angleMax: -PI * 0.05, speedMin: 0.55, speedMax: 1.05, sizeMin: 4, sizeMax: 7,
    delayMax: 40, drag: 2.6, gravity: 0.62, lifeMin: 0.58, lifeMax: 0.86, spinMax: 3,
  });
  if (d.inTail) {
    confettiTail(d, pieces, stars);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => partyBall(d.ctx, d.W, d.H, d.t, 0));
    return;
  }
  if (d.final) {
    confettiRest(d);
    return;
  }
  confettiFrame(d, pieces, stars, streamers);
};

/* ========================================================================== */
/* 7 · portal                                                                  */
/* ========================================================================== */

const PORTAL_COLS = ["#ffd23f", "#ff7a2f", "#fff3d6", "#b36bff"];
const PORTAL_ORBIT: readonly (readonly [number, number, number])[] = [
  [0.2, 0.72, 2.6], [0.9, 0.5, 3.4], [1.6, 0.86, 2.2], [2.3, 0.62, 3.8], [3.0, 0.44, 2.9],
  [3.7, 0.8, 2.4], [4.4, 0.56, 3.1], [5.1, 0.68, 4.0], [5.8, 0.9, 2.0], [0.55, 0.36, 4.4],
];

function riftPath(ctx: CanvasRenderingContext2D, rx: number, ry: number, jag: number, seed: number, t: number): void {
  const n = 9;
  const pts: [number, number][] = [];
  const Rxx = pos(rx);
  const Ryy = pos(ry);
  const J = Math.max(0, fin(jag));
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const yy = -Ryy + f * 2 * Ryy;
    const taper = Math.sin(f * PI);
    const base = Rxx * (0.25 + 0.75 * Math.pow(Math.max(0, taper), 0.7));
    const wob = Math.sin(f * 17 + seed * 3.1 + t * 0.012) * J;
    pts.push([-base * (0.75 + 0.25 * taper) + wob, yy + Math.sin(f * 23 + seed + t * 0.01) * J * 0.8]);
  }
  for (let i = n; i >= 0; i--) {
    const f = i / n;
    const yy = -Ryy + f * 2 * Ryy;
    const taper = Math.sin(f * PI);
    const base = Rxx * (0.25 + 0.75 * Math.pow(Math.max(0, taper), 0.7));
    const wob = Math.sin(f * 15 + seed * 5.3 + 1.7 + t * 0.013) * J;
    pts.push([base * (0.75 + 0.25 * taper) + wob, yy + Math.cos(f * 19 + seed + t * 0.011) * J * 0.8]);
  }
  poly(ctx, pts);
}

function portalSlab(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, charge: number): void {
  const U = Math.min(W, H);
  const r = U * 0.16;
  const ch = clamp01(charge);
  /* losa opaca: cubre W×H */
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, -W * 0.3, -H * 0.5, W * 0.3, H * 0.5, [[0, "#3e1c5c"], [0.45, "#26103a"], [1, "#0e0618"]]);
  ctx.fill();
  ctx.strokeStyle = "#8f52e8";
  ctx.lineWidth = Math.max(1.8, U * 0.024);
  ctx.stroke();
  ctx.save();
  rr(ctx, -W * 0.5 + 2, -H * 0.5 + 2, W - 4, H - 4, Math.max(1, r - 1));
  ctx.clip();
  if (ch > 0.01) {
    ctx.fillStyle = rad(ctx, 0, 0, Math.max(W, H) * 0.55, [
      [0, `rgba(255,140,60,${(0.55 * ch).toFixed(3)})`], [0.45, `rgba(150,70,255,${(0.35 * ch).toFixed(3)})`], [1, "rgba(60,20,120,0)"],
    ]);
    ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
  }
  /* líneas técnicas */
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-W * 0.5, i * H * 0.16 - W * 0.12);
    ctx.lineTo(W * 0.5, i * H * 0.16 + W * 0.12);
    ctx.strokeStyle = "rgba(170,110,255,0.14)";
    ctx.lineWidth = Math.max(1, U * 0.014);
    ctx.stroke();
  }
  /* marco interior */
  rr(ctx, -W * 0.42, -H * 0.42, W * 0.84, H * 0.84, r * 0.7);
  ctx.strokeStyle = "rgba(255,210,63,0.35)";
  ctx.lineWidth = Math.max(1.2, U * 0.014);
  ctx.stroke();
  /* esquineras doradas */
  ctx.fillStyle = "rgba(255,210,63,0.75)";
  for (let s = -1; s <= 1; s += 2) {
    for (let v = -1; v <= 1; v += 2) {
      ctx.fillRect(s * W * 0.42 - (s > 0 ? W * 0.07 : 0), v * H * 0.42 - (v > 0 ? H * 0.022 : 0), W * 0.07, H * 0.022);
      ctx.fillRect(s * W * 0.42 - (s > 0 ? W * 0.018 : 0), v * H * 0.42 - (v > 0 ? H * 0.09 : 0), W * 0.018, H * 0.09);
    }
  }
  /* remaches */
  const riv: readonly (readonly [number, number])[] = [[-0.34, -0.3], [0.34, -0.3], [-0.34, 0.3], [0.34, 0.3]];
  for (let i = 0; i < riv.length; i++) {
    fillEll(ctx, riv[i][0] * W, riv[i][1] * H, U * 0.03, U * 0.03, "#c9a2ff", 0.8);
    fillEll(ctx, riv[i][0] * W, riv[i][1] * H, U * 0.014, U * 0.014, "#2a1040", 0.9);
  }
  /* grieta central con resplandor */
  glow(ctx, 0, 0, U * (0.36 + 0.14 * ch), "#ff7a2f", 0.38 + 0.3 * ch);
  glow(ctx, 0, 0, U * (0.24 + 0.1 * ch), "#b36bff", 0.32 + 0.3 * ch);
  const rxr = W * (0.085 + 0.03 * ch + 0.012 * Math.sin(t * 0.02) * ch);
  riftPath(ctx, rxr * 1.55, H * 0.4, W * 0.022, 2.2, t);
  ctx.fillStyle = "rgba(120,50,255,0.8)";
  ctx.fill();
  riftPath(ctx, rxr, H * 0.36, W * 0.02, 1.1, t);
  ctx.fillStyle = lin(ctx, 0, -H * 0.36, 0, H * 0.36, [[0, "#ffe89a"], [0.3, "#ff9a2f"], [0.65, "#e23a8a"], [1, "#7a2aff"]]);
  ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = Math.max(1.2, U * 0.014);
  ctx.stroke();
  riftPath(ctx, rxr * 0.45, H * 0.3, W * 0.012, 0.6, t);
  ctx.fillStyle = "rgba(255,246,214,0.88)";
  ctx.fill();
  /* arcos eléctricos cortos */
  for (let i = 0; i < 4; i++) {
    const a = -PI * 0.5 + (i - 1.5) * 0.9;
    boltPath(ctx, Math.cos(a) * W * 0.03, Math.sin(a) * H * 0.32, Math.cos(a + 0.3) * W * 0.3, Math.sin(a + 0.3) * H * 0.42, i * 1.9 + 0.6, t, W * 0.035, 5);
    ctx.strokeStyle = ch > 0.02
      ? `rgba(255,220,150,${(0.35 + 0.5 * ch * (0.6 + 0.4 * Math.sin(t * 0.03 + i * 2.1))).toFixed(3)})`
      : "rgba(200,150,255,0.42)";
    ctx.lineWidth = Math.max(1.4, U * 0.018);
    ctx.stroke();
  }
  ctx.restore();
}

function portalSlabHalf(ctx: CanvasRenderingContext2D, W: number, H: number, side: number, t: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(side < 0 ? -W * 0.7 : 0, -H * 0.7, W * 0.7, H * 1.4);
  ctx.clip();
  portalSlab(ctx, W, H, t, 0.85);
  ctx.restore();
}

function portalRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0029);
  glow(ctx, x, y, R * 1.5, "#8a3aff", 0.085 + 0.04 * b);
  ringEll(ctx, x, y, W * 0.53, H * 0.55, "rgba(179,107,255,0.32)", 1.6, 0.5 + 0.3 * b);
  ringEll(ctx, x, y, W * 0.53, H * 0.55, "rgba(255,122,47,0.4)", 1.1, 0.35 * (1 - b));
  for (let i = 0; i < 10; i++) {
    const o = PORTAL_ORBIT[i];
    const ang = o[0] + t * 0.00035 * o[2];
    const px = x + Math.cos(ang) * W * 0.53 * (0.9 + 0.1 * o[1]);
    const py = y + Math.sin(ang) * H * 0.55 * (0.9 + 0.1 * o[1]);
    const tw = 0.55 + 0.45 * Math.sin(t * 0.004 + i * 1.8);
    glow(ctx, px, py, 5, i % 3 === 0 ? "#ffd23f" : i % 3 === 1 ? "#ff7a2f" : "#c58aff", 0.5 + 0.2 * tw);
    fillEll(ctx, px, py, 1.7, 1.7, "#fff6e0", 0.7 + 0.2 * tw);
  }
}

function portalTail(d: EffectDrawCtx, embers: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, embers, PORTAL_COLS, 1.06);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(28, (Math.max(0, tailAge) / 1000) * 12);
  /* chispas en órbita con estela */
  for (let i = 0; i < 10; i++) {
    const o = PORTAL_ORBIT[i];
    const ang = o[0] + (Math.max(0, tailAge) / 1000) * 0.9 * o[2];
    const rx = W * 0.58 * (0.86 + 0.14 * o[1]);
    const ry = H * 0.6 * (0.86 + 0.14 * o[1]);
    const px = x + Math.cos(ang) * rx;
    const py = y + Math.sin(ang) * ry - drift * 0.25;
    const tail = 0.22;
    const tx = x + Math.cos(ang - tail) * rx;
    const ty = y + Math.sin(ang - tail) * ry - drift * 0.25;
    const col = i % 3 === 0 ? "#b36bff" : i % 3 === 1 ? "#ff7a2f" : "#ffd23f";
    const tw = 0.6 + 0.4 * Math.sin(t * 0.006 + i * 1.7);
    ctx.save();
    ga(ctx, fade * (0.35 + 0.35 * tw));
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.restore();
    glow(ctx, px, py, 5 + 2 * tw, col, fade * (0.45 + 0.35 * tw));
    fillEll(ctx, px, py, 1.7, 1.7, "#fff6e0", fade * (0.6 + 0.3 * tw));
  }
  /* ascuas que suben */
  for (let i = 0; i < 8; i++) {
    const p = embers.length > 0 ? embers[(i * 2 + 1) % embers.length] : null;
    const ang = (i / 8) * TAU + 0.6;
    const px = x + Math.cos(ang) * (W * 0.54 + 4) + Math.sin(t * 0.002 + i * 1.4) * 5;
    const py = y + Math.sin(ang) * (H * 0.58 + 4) - drift * (0.4 + (i % 3) * 0.25);
    const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 2.1);
    glow(ctx, px, py, 3.5 + (p ? p.size * 0.5 : 2), i % 2 === 0 ? "#ff9a2f" : "#c58aff", fade * (0.3 + 0.4 * tw));
    if (i % 3 === 0) drawSparkle(ctx, px, py, 2.6 + 1.6 * tw, i + t * 0.0008, PORTAL_COLS[i % PORTAL_COLS.length] || accent, fade * 0.6 * tw);
  }
}

function portalFrame(d: EffectDrawCtx, embers: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const R = Math.max(W, H) * 0.5;
  if (u < 0.2) {
    /* --- anticipación: la grieta vibra, las ascuas convergen y la energía carga --- */
    const p = phase(u, 0, 0.2);
    const ae = easeInQuad(p);
    const dx = Math.sin(p * 96) * W * 0.015 * ae;
    const dy = Math.cos(p * 83) * H * 0.012 * ae;
    glow(ctx, x, y, R * (1.05 + 0.32 * p), "#8a3aff", 0.1 + 0.28 * p);
    glow(ctx, x, y, R * (0.6 + 0.25 * p), "#ff7a2f", 0.06 + 0.26 * p);
    /* anillo que se contrae */
    ringEll(ctx, x, y, W * (0.66 - 0.2 * ae), H * (0.68 - 0.2 * ae), "#b36bff", 2.4, p * (0.45 + 0.3 * Math.sin(t * 0.02)));
    xf(ctx, x + dx, y + dy, Math.sin(p * 61) * 0.02 * ae, 1, 1, () => portalSlab(ctx, W, H, t, 0.25 + 0.75 * p));
    /* ascuas que convergen en espiral hacia la grieta */
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + p * 3.6 + i * 0.4;
      const rad = R * (0.86 - 0.68 * ae) * (0.85 + 0.2 * (i % 3));
      const px = x + dx + Math.cos(a) * rad;
      const py = y + dy + Math.sin(a) * rad * 0.82;
      const tw = 0.6 + 0.4 * Math.sin(t * 0.03 + i * 1.7);
      glow(ctx, px, py, 3.6 + 2.4 * p, i % 2 === 0 ? "#ff9a2f" : "#b36bff", p * (0.45 + 0.35 * tw));
      fillEll(ctx, px, py, 1.5 + p, 1.5 + p, "#fff3d6", p * (0.55 + 0.35 * tw));
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const kOpen = phase(u, 0.2, 0.48);
  const open = easeOutExpo(kOpen);
  const settleK = phase(u, 0.56, 0.9);
  const flash = pulseBell(u, 0.22, 0.05);
  const fadeBase = 1 - phase(u, 0.2, 0.34);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.0042);

  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    for (let s = -1; s <= 1; s += 2) {
      const e = easeOutCubic(phase(u, 0.2, 0.4));
      ctx.save();
      ctx.translate(x + s * W * (0.04 + 0.34 * e), y);
      ctx.rotate(s * 0.16 * e);
      portalSlabHalf(ctx, W, H, s, t);
      ctx.restore();
    }
    ctx.restore();
  }
  /* la grieta se abre, se estabiliza y se repliega dejando el anillo de chispas */
  const coreK = phase(u, 0.62, 0.93);
  const coreA = 1 - coreK;
  const coreShrink = 1 - 0.34 * coreK;
  const stab = 1 + 0.05 * wobble(settleK * 0.9, 1.7, 2.4) - 0.04 * settleK;
  const rx = W * (0.055 + 0.27 * open) * stab * coreShrink + W * 0.01 * Math.sin(t * 0.006) * settleK * coreA;
  const ry = H * (0.32 + 0.06 * open) * stab * coreShrink;
  const jag = W * (0.016 + 0.014 * (1 - settleK)) * (0.7 + 0.3 * Math.sin(t * 0.012));
  /* resplandor general */
  glow(ctx, x, y, R * (0.85 + 0.4 * open), "#8a3aff", (0.28 + 0.1 * breathe) * phase(u, 0.2, 0.36) * coreA);
  glow(ctx, x, y, R * (0.55 + 0.6 * open), "#ffb03a", flash * 0.95);
  /* plasma: se repliega y se desvanece durante el asentamiento */
  if (coreA > 0.004) {
    ctx.save();
    ga(ctx, coreA);
    xf(ctx, x, y, 0, 1, 1, () => {
      riftPath(ctx, rx * 1.28, ry * 1.12, jag * 1.7, 4.2, t);
      ctx.fillStyle = lin(ctx, 0, -ry * 1.12, 0, ry * 1.12, [[0, "rgba(255,154,47,0.9)"], [0.5, "rgba(210,58,138,0.85)"], [1, "rgba(90,26,204,0.85)"]]);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,210,63,0.55)";
      ctx.lineWidth = Math.max(1.2, W * 0.012);
      ctx.stroke();
      /* plasma medio */
      riftPath(ctx, rx, ry, jag, 1.1, t);
      ctx.fillStyle = lin(ctx, 0, -ry, 0, ry, [[0, "#fff6d6"], [0.35, "#ffd23f"], [0.7, "#ff7a2f"], [1, "#ff4fa0"]]);
      ctx.fill();
      ctx.strokeStyle = "#fff3d6";
      ctx.lineWidth = Math.max(1, W * 0.01);
      ctx.stroke();
      /* remolinos de plasma recortados al núcleo */
      ctx.save();
      riftPath(ctx, rx * 0.86, ry * 0.94, jag * 0.7, 1.1, t);
      ctx.clip();
      for (let i = 0; i < 3; i++) {
        const a = t * 0.0012 + (i * TAU) / 3;
        ctx.save();
        ctx.translate(Math.cos(a) * rx * 0.25, Math.sin(a) * ry * 0.3);
        ctx.rotate(a * 1.4);
        ringEll(ctx, 0, 0, rx * 0.55, ry * 0.32, i % 2 === 0 ? "rgba(255,246,214,0.55)" : "rgba(255,154,47,0.6)", Math.max(1.6, W * 0.022));
        ctx.restore();
      }
      ctx.restore();
      /* núcleo incandescente */
      fillEll(ctx, 0, 0, rx * 0.46, ry * 0.62, rad(ctx, 0, 0, Math.max(rx, ry) * 0.9, [
        [0, "rgba(255,255,255,0.95)"], [0.4, "rgba(255,240,180,0.7)"], [1, "rgba(255,200,90,0)"],
      ]));
    });
    ctx.restore();
  }
  /* arcos eléctricos alrededor de la grieta */
  const arcEnv = phase(u, 0.2, 0.26) * (1 - phase(u, 0.56, 0.86));
  if (arcEnv > 0.004) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.35 + Math.sin(t * 0.002 + i) * 0.15;
      const flick = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.026 + i * 2.3));
      const x0 = x + Math.cos(a) * rx * 0.92;
      const y0 = y + Math.sin(a) * ry * 0.88;
      const reach = 1.25 + 0.35 * Math.abs(Math.sin(t * 0.018 + i * 1.3));
      const x1 = x + Math.cos(a + 0.22) * rx * reach + Math.cos(a) * W * 0.1;
      const y1 = y + Math.sin(a + 0.22) * ry * reach + Math.sin(a) * H * 0.08;
      boltPath(ctx, x0, y0, x1, y1, i * 2.3 + 0.7, t, W * 0.05, 6);
      ctx.save();
      ga(ctx, arcEnv * flick * 0.8);
      ctx.strokeStyle = "#b36bff";
      ctx.lineWidth = Math.max(3, W * 0.03);
      ctx.stroke();
      ctx.strokeStyle = "#f2e2ff";
      ctx.lineWidth = Math.max(1.3, W * 0.013);
      ctx.stroke();
      ctx.restore();
    }
  }
  /* anillos de energía */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.05, 0.66 + w * 0.08);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      ringEll(ctx, x, y, W * (0.16 + 0.56 * e), H * (0.2 + 0.56 * e), w === 0 ? "#ffb03a" : "#b36bff", (1 - kw) * 3.4 + 0.8, (1 - kw) * 0.7);
    }
  }
  /* líneas de energía */
  const sl = 1 - phase(u, 0.2, 0.44);
  if (sl > 0.004) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.12;
      const r0 = Math.max(W * 0.2, H * 0.2) * (0.75 + 0.2 * (i % 3));
      const r1 = r0 + R * (0.28 + 0.1 * (i % 4)) * easeOutCubic(clamp01(sl + 0.25));
      ray(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0 * 0.8, x + Math.cos(a) * r1, y + Math.sin(a) * r1 * 0.8, 1.6, 0.3, i % 2 === 0 ? "#ffd23f" : "#c58aff", sl * 0.65);
    }
  }
  const age = phase(u, 0.2, 1) * durationMs;
  /* chispas en vórtice que se asientan en órbita estable */
  const orbitA = Math.min(1, phase(u, 0.2, 0.3));
  if (orbitA > 0.004) {
    const ageSec = age / 1000;
    for (let i = 0; i < PORTAL_ORBIT.length; i++) {
      const o = PORTAL_ORBIT[i];
      const ang = lerp(o[0] + ageSec * o[2], o[0] + t * 0.00035 * o[2], settleK);
      const orbRx = lerp(0.4 + 0.28 * o[1], 0.53 * (0.9 + 0.1 * o[1]), settleK) * W;
      const orbRy = lerp(0.42 + 0.28 * o[1], 0.55 * (0.9 + 0.1 * o[1]), settleK) * H;
      const wb = Math.sin(ageSec * 3.1 + i * 1.3) * 0.05 * (1 - settleK);
      const px = x + Math.cos(ang) * orbRx * (1 + wb);
      const py = y + Math.sin(ang) * orbRy * (1 + wb);
      const tx = x + Math.cos(ang - 0.3) * orbRx * (1 + wb);
      const ty = y + Math.sin(ang - 0.3) * orbRy * (1 + wb);
      const col = i % 3 === 0 ? "#ffd23f" : i % 3 === 1 ? "#ff7a2f" : "#c58aff";
      line(ctx, tx, ty, px, py, col, 2, orbitA * 0.6 * (1 - 0.35 * settleK));
      glow(ctx, px, py, 5, col, orbitA * 0.6);
      fillEll(ctx, px, py, 1.7, 1.7, "#fff6e0", orbitA * 0.85);
    }
  }
  /* ascuas balísticas */
  for (let i = 0; i < embers.length; i++) {
    const p = embers[i];
    const s = particleAt(p, age, R * 1.05);
    if (!s || s.alpha <= 0.004) continue;
    const col = PORTAL_COLS[i % PORTAL_COLS.length] || d.accent;
    glow(ctx, x + s.x, y + s.y, s.scale * 2.5, col, s.alpha * 0.7);
    fillEll(ctx, x + s.x, y + s.y, s.scale * 0.55, s.scale * 0.55, "#fff6e0", s.alpha);
  }
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.52 + 0.06 * breathe), "#b36bff", (0.1 + 0.06 * breathe) * sp);
}

export const drawPortal: EffectDrawFn = (d) => {
  const embers = makeParticles(d.rng, 26, {
    speedMin: 0.5, speedMax: 1.2, sizeMin: 2.2, sizeMax: 5, delayMax: 150, drag: 1.9, gravity: -0.08, lifeMin: 0.7, lifeMax: 1.4, spinMax: 4,
  });
  if (d.inTail) {
    portalTail(d, embers);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => portalSlab(d.ctx, d.W, d.H, d.t, 0.12));
    return;
  }
  if (d.final) {
    portalRest(d);
    return;
  }
  portalFrame(d, embers);
};

/* ========================================================================== */
/* 8 · blast                                                                   */
/* ========================================================================== */

const BLAST_COLS = ["#ffd23f", "#ff7a2f", "#fff3c4", "#ffb347"];
const BLAST_PANELS: readonly (readonly [number, number, number, number, number, number])[] = [
  /* [dirX, dirY, giro, ancho×W, alto×H, retardo] */
  [-1, -0.3, -5.2, 0.34, 0.4, 0],
  [1, -0.3, 5.0, 0.34, 0.4, 0.016],
  [-0.1, -1, -3.2, 0.42, 0.3, 0.03],
  [0.15, 1, 3.8, 0.42, 0.3, 0.042],
  [-0.75, 0.5, -6.4, 0.3, 0.34, 0.052],
  [0.75, 0.45, 6.0, 0.3, 0.34, 0.062],
];

function crateStripes(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step: number, col: string): void {
  ctx.fillStyle = col;
  for (let i = -2; i < Math.ceil(w / step) + 11; i++) {
    const sx = x + i * step;
    poly(ctx, [[sx, y + h], [sx + step * 0.42, y + h], [sx + step * 0.42 + h * 0.72, y], [sx + h * 0.72, y]]);
    ctx.fill();
  }
}

function crateBody(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, heat: number, blink: number): void {
  const U = Math.min(W, H);
  const r = U * 0.08;
  const ht = clamp01(heat);
  const bl = clamp01(blink);
  /* caja opaca: cubre W×H */
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, -W * 0.3, -H * 0.5, W * 0.3, H * 0.5, [[0, "#7a7260"], [0.4, "#55503f"], [0.75, "#332f26"], [1, "#191611"]]);
  ctx.fill();
  ctx.strokeStyle = "#8f8870";
  ctx.lineWidth = Math.max(1.8, U * 0.024);
  ctx.stroke();
  ctx.save();
  rr(ctx, -W * 0.5 + 2, -H * 0.5 + 2, W - 4, H - 4, Math.max(1, r - 1));
  ctx.clip();
  /* bandas de peligro arriba y abajo */
  const bands = [-0.42, 0.3];
  const bh = H * 0.12;
  for (let b = 0; b < bands.length; b++) {
    const by = bands[b] * H;
    ctx.fillStyle = lin(ctx, 0, by, 0, by + bh, [[0, mixHex("#9a6e18", "#ffd23f", bl)], [1, mixHex("#7c5812", "#e0ae22", bl)]]);
    ctx.fillRect(-W * 0.5, by, W, bh);
    crateStripes(ctx, -W * 0.5, by, W, bh, W * 0.15, "#18140e");
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(-W * 0.5, by - H * 0.012, W, H * 0.012);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(-W * 0.5, by + bh, W, H * 0.01);
  }
  /* panel central */
  const pw = W * 0.76;
  const ph = H * 0.4;
  const cy = H * 0.01;
  rr(ctx, -pw * 0.5, cy - ph * 0.5, pw, ph, r * 0.7);
  ctx.fillStyle = lin(ctx, 0, cy - ph * 0.5, 0, cy + ph * 0.5, [[0, "#6c6552"], [0.5, "#474233"], [1, "#25211a"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,17,12,0.8)";
  ctx.lineWidth = Math.max(2, U * 0.028);
  ctx.stroke();
  rr(ctx, -pw * 0.5 + 3, cy - ph * 0.5 + 3, pw - 6, ph - 6, r * 0.6);
  ctx.strokeStyle = "rgba(190,180,140,0.28)";
  ctx.lineWidth = Math.max(1.2, U * 0.014);
  ctx.stroke();
  /* tornillos */
  const bolts: readonly (readonly [number, number])[] = [
    [-pw * 0.42, cy - ph * 0.4], [pw * 0.42, cy - ph * 0.4], [-pw * 0.42, cy + ph * 0.4], [pw * 0.42, cy + ph * 0.4],
  ];
  for (let i = 0; i < bolts.length; i++) {
    const bx = bolts[i][0];
    const by = bolts[i][1];
    fillEll(ctx, bx, by, U * 0.036, U * 0.036, lin(ctx, bx - U * 0.03, by - U * 0.03, bx + U * 0.03, by + U * 0.03, [[0, "#e0d8b8"], [0.6, "#8f8870"], [1, "#4a4436"]]));
    fillEll(ctx, bx, by, U * 0.014, U * 0.014, "#221f18", 0.9);
  }
  /* triángulo de advertencia */
  const tcy = cy;
  poly(ctx, [[0, tcy - U * 0.15], [U * 0.17, tcy + U * 0.13], [-U * 0.17, tcy + U * 0.13]]);
  ctx.fillStyle = lin(ctx, 0, tcy - U * 0.15, 0, tcy + U * 0.13, [[0, mixHex("#b88a1e", "#ffe066", bl)], [1, mixHex("#9a6e16", "#ffc93a", bl)]]);
  ctx.fill();
  ctx.strokeStyle = "#16130e";
  ctx.lineWidth = Math.max(2, U * 0.03);
  ctx.stroke();
  ctx.fillStyle = "#16130e";
  ctx.fillRect(-U * 0.022, tcy - U * 0.065, U * 0.044, U * 0.11);
  fillEll(ctx, 0, tcy + U * 0.08, U * 0.028, U * 0.028, "#16130e");
  /* arañazos */
  line(ctx, -W * 0.44, H * 0.26, -W * 0.3, H * 0.21, "rgba(220,214,190,0.25)", Math.max(1, U * 0.012));
  line(ctx, W * 0.3, -H * 0.26, W * 0.4, -H * 0.21, "rgba(220,214,190,0.2)", Math.max(1, U * 0.012));
  /* calor: costuras incandescentes y fugas de luz */
  if (ht > 0.01) {
    const pu = 0.65 + 0.35 * Math.sin(t * 0.03);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    rr(ctx, -pw * 0.5, cy - ph * 0.5, pw, ph, r * 0.7);
    ctx.strokeStyle = `rgba(255,140,50,${(0.85 * ht * pu).toFixed(3)})`;
    ctx.lineWidth = Math.max(2.4, U * 0.032);
    ctx.stroke();
    rr(ctx, -pw * 0.5, cy - ph * 0.5, pw, ph, r * 0.7);
    ctx.strokeStyle = `rgba(255,232,170,${(0.7 * ht * pu).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, U * 0.012);
    ctx.stroke();
    for (let i = -2; i <= 2; i++) {
      const sx = i * W * 0.17;
      fillEll(ctx, sx, -H * 0.295, W * 0.035, H * 0.018, `rgba(255,170,70,${(0.8 * ht * pu).toFixed(3)})`, 1);
      fillEll(ctx, sx + W * 0.04, H * 0.295, W * 0.035, H * 0.018, `rgba(255,150,60,${(0.8 * ht * pu).toFixed(3)})`, 1);
    }
    ctx.restore();
  }
  ctx.restore();
  if (ht > 0.01) glow(ctx, 0, cy, U * 0.52, "#ff6a2a", 0.34 * ht);
}

function cratePanel(ctx: CanvasRenderingContext2D, pw: number, ph: number, hot: number): void {
  const S = Math.min(pw, ph);
  const r = S * 0.14;
  rr(ctx, -pw * 0.5, -ph * 0.5, pw, ph, r);
  ctx.fillStyle = lin(ctx, -pw * 0.4, -ph * 0.5, pw * 0.4, ph * 0.5, [[0, "#8a826a"], [0.4, "#5c5644"], [0.8, "#36322a"], [1, "#1c1914"]]);
  ctx.fill();
  ctx.strokeStyle = "#a09878";
  ctx.lineWidth = Math.max(1.3, S * 0.055);
  ctx.stroke();
  ctx.save();
  rr(ctx, -pw * 0.5, -ph * 0.5, pw, ph, r);
  ctx.clip();
  const bh = ph * 0.24;
  ctx.fillStyle = "#e8b92a";
  ctx.fillRect(-pw * 0.5, -bh * 0.5, pw, bh);
  crateStripes(ctx, -pw * 0.5, -bh * 0.5, pw, bh, pw * 0.2, "#1a1610");
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(-pw * 0.5, -bh * 0.5 - S * 0.04, pw, S * 0.04);
  fillEll(ctx, -pw * 0.34, -ph * 0.32, S * 0.075, S * 0.075, "#c9c2a4", 0.9);
  fillEll(ctx, pw * 0.34, ph * 0.32, S * 0.075, S * 0.075, "#c9c2a4", 0.9);
  if (hot > 0.01) {
    ctx.fillStyle = rad(ctx, 0, 0, Math.max(pw, ph) * 0.75, [[0, `rgba(255,150,50,${(0.65 * clamp01(hot)).toFixed(3)})`], [0.6, `rgba(255,90,20,${(0.3 * clamp01(hot)).toFixed(3)})`], [1, "rgba(255,60,10,0)"]]);
    ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);
  }
  ctx.restore();
}

function blastRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0024);
  glow(ctx, x, y, R * 1.45, "#ff7a2f", 0.075 + 0.04 * b);
  const pts: readonly (readonly [number, number])[] = [[-0.5, -0.32], [0.5, -0.36], [0.52, 0.28], [-0.5, 0.34], [0.06, -0.53], [0.4, 0.05]];
  for (let i = 0; i < pts.length; i++) {
    const px = x + pts[i][0] * W + Math.sin(t * 0.0018 + i * 1.4) * 3;
    const py = y + pts[i][1] * H - Math.abs(Math.sin(t * 0.002 + i)) * 4;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 2.2);
    glow(ctx, px, py, 4 + 2.5 * tw, i % 2 === 0 ? "#ff9a2e" : "#ffd23f", 0.3 + 0.35 * tw);
    fillEll(ctx, px, py, 1.5, 1.5, "#fff3c4", 0.45 + 0.4 * tw);
  }
}

function blastTail(d: EffectDrawCtx, sparks: readonly EffectParticle[], smoke: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, sparks, BLAST_COLS, 1.08);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(34, (Math.max(0, tailAge) / 1000) * 18);
  /* ascuas flotantes */
  for (let i = 0; i < 12; i++) {
    const p = sparks.length > 0 ? sparks[(i * 2) % sparks.length] : null;
    const ang = (i / 12) * TAU + 0.5;
    const px = x + Math.cos(ang) * (W * 0.56 + 5) + Math.sin(t * 0.0026 + i * 1.5) * 6;
    const py = y + Math.sin(ang) * (H * 0.56 + 4) - drift * (0.35 + (i % 3) * 0.22);
    const tw = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.9 + (p ? p.variant : 0));
    const col = BLAST_COLS[i % BLAST_COLS.length] || accent;
    glow(ctx, px, py, 3.6 + (p ? p.size * 0.55 : 2), col, fade * (0.3 + 0.45 * tw));
    fillEll(ctx, px, py, 1.4 + (p ? p.size * 0.16 : 1), 1.4 + (p ? p.size * 0.16 : 1), "#fff6d6", fade * (0.4 + 0.4 * tw));
  }
  /* volutas de humo */
  for (let i = 0; i < 5; i++) {
    const p = smoke.length > 0 ? smoke[(i * 2) % smoke.length] : null;
    const px = x + (i - 2) * W * 0.2 + Math.sin(t * 0.0015 + i * 1.7) * 8;
    const py = y - H * 0.56 - drift * (0.4 + i * 0.1) + (i % 2) * 7;
    const rr0 = 14 + (p ? p.size * 1.5 : 12) + i * 2;
    ctx.save();
    ga(ctx, fade * 0.24);
    ctx.fillStyle = rad(ctx, px, py, rr0, [[0, "rgba(190,180,170,0.6)"], [0.6, "rgba(110,100,100,0.28)"], [1, "rgba(60,56,60,0)"]]);
    ell(ctx, px, py, rr0, rr0 * 0.8, i * 0.6);
    ctx.fill();
    ctx.restore();
  }
}

function blastFrame(d: EffectDrawCtx, sparks: readonly EffectParticle[], smoke: readonly EffectParticle[], debris: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const R = Math.max(W, H) * 0.5;
  if (u < 0.2) {
    /* --- anticipación: la caja cachondea, las franjas parpadean, las costuras se calientan --- */
    const p = phase(u, 0, 0.2);
    const ae = easeInQuad(p);
    const dx = Math.sin(p * 84) * W * 0.034 * ae;
    const dy = Math.cos(p * 71) * H * 0.022 * ae;
    const rot = Math.sin(p * 63) * 0.05 * ae;
    const blink = 0.55 + 0.45 * Math.sin(p * 46);
    const heat = p * (0.72 + 0.28 * Math.sin(t * 0.03));
    glow(ctx, x, y, R * (1.03 + 0.3 * p), "#ff5a1f", 0.1 + 0.28 * p);
    xf(ctx, x + dx, y + dy, rot, 1 + 0.025 * Math.sin(p * 50) * p, 1 - 0.02 * Math.sin(p * 50) * p, () => {
      crateBody(ctx, W, H, t, heat, blink);
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.4;
      const rr0 = R * (0.4 + 0.22 * ae);
      const tw = 0.5 + 0.5 * Math.sin(t * 0.04 + i * 1.7);
      glow(ctx, x + Math.cos(a) * rr0, y + Math.sin(a) * rr0 * 0.8, 3 + 3 * p, i % 2 === 0 ? "#ffd23f" : "#ff7a2f", p * (0.4 + 0.5 * tw));
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const k = phase(u, 0.2, 0.5);
  const ke = easeOutExpo(k);
  const flash = pulseBell(u, 0.21, 0.045);
  const fadeBase = 1 - phase(u, 0.2, 0.3);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.004);

  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    const sh = 1 + 0.12 * k;
    xf(ctx, x, y, 0, sh, sh, () => {
      rr(ctx, -W * 0.5, -H * 0.5, W, H, Math.min(W, H) * 0.08);
      ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#6a6250"], [0.5, "#332f26"], [1, "#191611"]]);
      ctx.fill();
    });
    ctx.restore();
  }
  /* fogonazo blanco incandescente */
  if (flash > 0.004) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, x, y, R * (0.7 + 0.9 * easeOutExpo(phase(u, 0.2, 0.34))), "#ffe9b0", flash * 1.1);
    glow(ctx, x, y, R * (0.4 + 0.6 * ke), "#ffffff", flash * 0.95);
    const sr = R * (0.3 + 0.85 * easeOutExpo(phase(u, 0.2, 0.4)));
    starPath(ctx, x, y, 12, sr, sr * 0.3, phase(u, 0.2, 0.4) * 0.6);
    ctx.fillStyle = `rgba(255,246,220,${(flash * 0.9).toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, x, y, R * (0.8 + 0.4 * ke), "#ff6a2a", (0.28 + 0.1 * breathe) * phase(u, 0.2, 0.34) * (1 - 0.35 * phase(u, 0.6, 0.95)));
  /* ondas de choque */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.035, 0.56 + w * 0.09);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      const rxw = W * (0.18 + 0.76 * e);
      const ryw = H * (0.18 + 0.76 * e);
      if (w === 1) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ringEll(ctx, x, y, rxw, ryw, "#ffb347", (1 - kw) * 4.5 + 1, (1 - kw) * 0.5);
        ctx.restore();
      }
      ringEll(ctx, x, y, rxw, ryw, w === 0 ? "#fff3c4" : "#ff9a2e", (1 - kw) * 5 + 1.4, (1 - kw) * 0.75);
    }
  }
  /* paneles de la caja que salen volando y caen */
  const panA = 1 - phase(u, 0.62, 0.9);
  if (panA > 0.004) {
    for (let i = 0; i < BLAST_PANELS.length; i++) {
      const pn = BLAST_PANELS[i];
      const kp = phase(u, 0.2 + pn[5], 0.62 + pn[5]);
      if (kp <= 0) continue;
      const e = easeOutExpo(kp);
      const fall = easeInQuad(phase(u, 0.56, 0.96));
      const dl = Math.hypot(pn[0], pn[1]) || 1;
      const ux = pn[0] / dl;
      const uy = pn[1] / dl;
      const dist = R * 0.6 + R * 0.86 * e;
      const px = x + ux * dist + ux * W * 0.18 * fall;
      const py = y + uy * dist + H * (0.1 + 0.72 * fall) * fall;
      const prot = pn[2] * (e * 1.15 + fall * 0.85);
      const sc = 1 - 0.18 * fall;
      ctx.save();
      ga(ctx, panA * Math.min(1, kp * 8));
      ctx.translate(fin(px), fin(py));
      ctx.rotate(fin(prot));
      ctx.scale(pos(sc), pos(sc));
      cratePanel(ctx, pn[3] * W, pn[4] * H, 0.35 * (1 - e));
      ctx.restore();
    }
  }
  const age = phase(u, 0.2, 1) * durationMs;
  /* humo */
  for (let i = 0; i < smoke.length; i++) {
    const p = smoke[i];
    const s = particleAt(p, age, R * 0.92);
    if (!s || s.alpha <= 0.004) continue;
    const grow = 1 + 1.7 * clamp01(age / Math.max(1, durationMs));
    const rr0 = s.scale * 1.7 * grow;
    const px = x + s.x + Math.sin(age * 0.004 + i * 1.5) * 4;
    const py = y + s.y;
    ctx.save();
    ga(ctx, s.alpha * 0.34);
    ctx.fillStyle = rad(ctx, px, py, rr0, [[0, "rgba(210,196,180,0.65)"], [0.5, "rgba(110,100,96,0.32)"], [1, "rgba(50,46,50,0)"]]);
    ell(ctx, px, py, rr0, rr0 * 0.82, i * 0.9);
    ctx.fill();
    ctx.restore();
  }
  /* chispas con estela */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < sparks.length; i++) {
    const p = sparks[i];
    const s = particleAt(p, age, R * 1.1);
    if (!s || s.alpha <= 0.004) continue;
    const s2 = particleAt(p, age - 34, R * 1.1);
    const col = i % 3 === 0 ? "#fff3c4" : i % 3 === 1 ? "#ffd23f" : "#ff7a2f";
    const hx = x + s.x;
    const hy = y + s.y;
    if (s2) line(ctx, x + s2.x, y + s2.y, hx, hy, col, Math.max(1.2, s.scale * 0.55), s.alpha * 0.9);
    glow(ctx, hx, hy, s.scale * 2.8, col, s.alpha * 0.8);
    fillEll(ctx, hx, hy, s.scale * 0.6, s.scale * 0.6, "#fffbe8", s.alpha);
  }
  ctx.restore();
  /* escombros */
  for (let i = 0; i < debris.length; i++) {
    const p = debris[i];
    const s = particleAt(p, age, R * 1.0);
    if (!s || s.alpha <= 0.004) continue;
    ctx.save();
    ga(ctx, s.alpha);
    ctx.translate(fin(x + s.x), fin(y + s.y));
    ctx.rotate(s.rot + i);
    const r0 = s.scale;
    poly(ctx, [[-r0, -r0 * 0.6], [r0 * 0.7, -r0 * 0.9], [r0, r0 * 0.5], [-r0 * 0.5, r0 * 0.8]]);
    ctx.fillStyle = i % 2 === 0 ? "#4a4436" : "#2c2820";
    ctx.fill();
    ctx.strokeStyle = "rgba(160,150,120,0.5)";
    ctx.lineWidth = Math.max(1, r0 * 0.2);
    ctx.stroke();
    ctx.restore();
  }
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.56 + 0.06 * breathe), "#ff7a2f", (0.09 + 0.05 * breathe) * sp);
}

export const drawBlast: EffectDrawFn = (d) => {
  const sparks = makeParticles(d.rng, 28, {
    speedMin: 0.6, speedMax: 1.4, sizeMin: 2.2, sizeMax: 5, delayMax: 80, drag: 2.6, gravity: 0.5, lifeMin: 0.5, lifeMax: 1.1, spinMax: 5,
  });
  const smoke = makeParticles(d.rng, 12, {
    speedMin: 0.3, speedMax: 0.8, sizeMin: 5, sizeMax: 10, delayMax: 120, drag: 2.4, gravity: -0.35, lifeMin: 0.9, lifeMax: 1.5, spinMax: 2,
  });
  const debris = makeParticles(d.rng, 10, {
    speedMin: 0.55, speedMax: 1.2, sizeMin: 2.4, sizeMax: 5, delayMax: 60, drag: 2.2, gravity: 0.9, lifeMin: 0.6, lifeMax: 1.1, spinMax: 9,
  });
  if (d.inTail) {
    blastTail(d, sparks, smoke);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => crateBody(d.ctx, d.W, d.H, d.t, 0, 0.8));
    return;
  }
  if (d.final) {
    blastRest(d);
    return;
  }
  blastFrame(d, sparks, smoke, debris);
};

/* ========================================================================== */
/* 9 · candle                                                                  */
/* ========================================================================== */

const CANDLE_COLS = ["#ffb347", "#ffd27a", "#ff9d2f", "#fff0c8"];
const GARLAND_K = 0.72;

function marigold(ctx: CanvasRenderingContext2D, cx: number, cy: number, U: number, petals: number, size: number, rot: number, alpha = 1): void {
  if (!(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  ctx.translate(fin(cx), fin(cy));
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * TAU;
    ctx.save();
    ctx.rotate(a + PI * 0.5);
    ctx.translate(0, -U * 0.03);
    petalPath(ctx, size, size * 0.34, 0.08);
    ctx.fillStyle = lin(ctx, -size * 0.3, 0, size * 0.3, -size, [[0, "#b8460f"], [0.42, "#ff8a1f"], [0.8, "#ffc93a"], [1, "#fff0a8"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(110,40,8,0.75)";
    ctx.lineWidth = Math.max(1, U * 0.012);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.08);
    ctx.lineTo(0, -size * 0.82);
    ctx.strokeStyle = "rgba(255,240,190,0.45)";
    ctx.lineWidth = Math.max(0.8, U * 0.008);
    ctx.stroke();
    ctx.restore();
  }
  fillEll(ctx, 0, 0, size * 0.26, size * 0.26, lin(ctx, -size * 0.25, -size * 0.25, size * 0.25, size * 0.25, [[0, "#ffe07a"], [0.6, "#e07a1a"], [1, "#8a3a10"]]));
  fillEll(ctx, -size * 0.06, -size * 0.07, size * 0.08, size * 0.07, "#fff3c4", 0.85);
  ctx.restore();
}

function candleSceneBg(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, glowAmt: number): void {
  const U = Math.min(W, H);
  /* respaldo opaco: cubre W×H */
  rr(ctx, -W * 0.5, -H * 0.5, W, H, U * 0.16);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#6a3e1a"], [0.45, "#402410"], [1, "#1e1008"]]);
  ctx.fill();
  ctx.strokeStyle = "#ffb347";
  ctx.lineWidth = Math.max(1.8, U * 0.024);
  ctx.stroke();
  ctx.save();
  rr(ctx, -W * 0.5 + 2, -H * 0.5 + 2, W - 4, H - 4, Math.max(1, U * 0.15));
  ctx.clip();
  ctx.fillStyle = rad(ctx, 0, -H * 0.1, Math.max(W, H) * (0.5 + 0.06 * glowAmt), [
    [0, `rgba(255,196,96,${(0.42 + 0.22 * glowAmt).toFixed(3)})`], [0.55, "rgba(200,110,40,0.2)"], [1, "rgba(80,40,14,0)"],
  ]);
  ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
  for (let i = 0; i < 6; i++) {
    const px = (-0.4 + i * 0.16) * W;
    const py = (i % 2 === 0 ? -0.38 : 0.38) * H;
    drawSparkle(ctx, px, py, U * 0.045, i * 0.6, "rgba(255,190,90,0.4)", 1);
  }
  /* flores de cempasúchil */
  marigold(ctx, -W * 0.3, H * 0.1, U, 8, U * 0.26, 0.2, 1);
  marigold(ctx, W * 0.3, H * 0.14, U, 8, U * 0.24, 0.5, 1);
  marigold(ctx, -W * 0.14, H * 0.32, U, 7, U * 0.22, 0.9, 1);
  marigold(ctx, W * 0.16, H * 0.33, U, 7, U * 0.22, 0.1, 1);
  marigold(ctx, 0, -H * 0.36, U, 7, U * 0.2, 0.35 + 0.2 * glowAmt, 0.95);
  ctx.restore();
  void t;
}

function candleBody(ctx: CanvasRenderingContext2D, W: number, H: number, t: number): void {
  const U = Math.min(W, H);
  const cw = U * 0.3;
  const top = -H * 0.3;
  const bot = H * 0.42;
  /* plato y sombra */
  fillEll(ctx, 0, bot + H * 0.02, U * 0.4, H * 0.06, "rgba(20,8,2,0.5)");
  fillEll(ctx, 0, bot + H * 0.01, U * 0.34, H * 0.045, lin(ctx, 0, bot - H * 0.03, 0, bot + H * 0.06, [[0, "#ffe2a0"], [0.5, "#d99a3a"], [1, "#8a5418"]]));
  ringEll(ctx, 0, bot + H * 0.01, U * 0.34, H * 0.045, "rgba(90,50,12,0.7)", Math.max(1, U * 0.012));
  /* cuerpo de cera */
  rr(ctx, -cw * 0.5, top, cw, bot - top, cw * 0.16);
  ctx.fillStyle = lin(ctx, -cw * 0.5, 0, cw * 0.5, 0, [[0, "#b8863e"], [0.22, "#ffe8b8"], [0.46, "#fff6e0"], [0.72, "#f2c880"], [1, "#a06a2a"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(110,64,22,0.75)";
  ctx.lineWidth = Math.max(1.2, U * 0.016);
  ctx.stroke();
  /* borde superior de cera derretida */
  fillEll(ctx, 0, top, cw * 0.5, cw * 0.17, lin(ctx, 0, top - cw * 0.17, 0, top + cw * 0.17, [[0, "#fff3d4"], [1, "#e8bd7a"]]));
  ringEll(ctx, 0, top, cw * 0.5, cw * 0.17, "rgba(120,72,28,0.7)", Math.max(1, U * 0.012));
  fillEll(ctx, 0, top, cw * 0.3, cw * 0.1, "rgba(255,240,200,0.8)");
  /* goterones de cera */
  const drips: readonly (readonly [number, number, number])[] = [[-0.32, 0.24, 0.11], [0.3, 0.16, 0.14], [0.08, 0.3, 0.09]];
  for (let i = 0; i < drips.length; i++) {
    const dx = drips[i][0] * cw;
    const dl = drips[i][1] * (bot - top);
    const dr = drips[i][2] * cw;
    rr(ctx, dx - dr * 0.5, top, dr, dl, dr * 0.5);
    ctx.fillStyle = lin(ctx, dx - dr * 0.5, 0, dx + dr * 0.5, 0, [[0, "#d9a860"], [0.45, "#fff2d6"], [1, "#c9944a"]]);
    ctx.fill();
    fillEll(ctx, dx, top + dl, dr * 0.52, dr * 0.6, "#ffeccc", 0.95);
    fillEll(ctx, dx - dr * 0.15, top + dl * 0.5, dr * 0.16, dl * 0.3, "rgba(255,255,255,0.55)", 1);
  }
  /* brillo vertical */
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(-cw * 0.26, top + H * 0.04, cw * 0.08, bot - top - H * 0.1);
  /* pabilo */
  curve(ctx, 0, top - cw * 0.05, 0, top - cw * 0.25, U * 0.02, top - cw * 0.35, U * 0.015, top - cw * 0.5, "#3a2412", Math.max(1.6, U * 0.024));
  /* brasa del pabilo */
  const wt = top - cw * 0.5;
  glow(ctx, 0, wt, U * 0.07, "#ff9a2f", 0.45 + 0.2 * Math.sin(t * 0.006));
  fillEll(ctx, 0, wt, U * 0.02, U * 0.02, "#ffe0a0", 0.9);
}

function drawFlameAt(ctx: CanvasRenderingContext2D, fx: number, fy: number, w: number, h: number, sway: number, alpha: number): void {
  if (!(alpha > 0.004) || !(h > 0.6)) return;
  const Wd = pos(w);
  const Hh = pos(h);
  ctx.save();
  ga(ctx, alpha);
  glow(ctx, fx + sway * Hh * 0.35, fy - Hh * 0.45, Hh * 2.0, "#ffb347", 0.4);
  ctx.translate(fin(fx), fin(fy));
  flamePath(ctx, Wd, Hh, sway);
  ctx.fillStyle = lin(ctx, 0, 0, 0, -Hh, [[0, "#ff6a14"], [0.45, "#ff9a2f"], [0.82, "#ffc24a"], [1, "#ffe89a"]]);
  ctx.fill();
  flamePath(ctx, Wd * 0.66, Hh * 0.78, sway * 0.8);
  ctx.fillStyle = lin(ctx, 0, 0, 0, -Hh * 0.78, [[0, "#ffb347"], [0.55, "#ffd76a"], [1, "#fff3c4"]]);
  ctx.fill();
  flamePath(ctx, Wd * 0.34, Hh * 0.46, sway * 0.5);
  ctx.fillStyle = "#fffbe8";
  ctx.fill();
  fillEll(ctx, 0, -Hh * 0.03, Wd * 0.42, Hh * 0.06, "rgba(120,160,255,0.35)", 1);
  ctx.restore();
}

function garlandRx(W: number, U: number): number {
  return W * 0.5 + U * 0.05 + 4;
}
function garlandRy(H: number, U: number): number {
  return H * 0.5 + U * 0.05 + 4;
}

function garlandPetal(ctx: CanvasRenderingContext2D, U: number, i: number, len: number, wid: number, alpha: number): void {
  ctx.save();
  ga(ctx, alpha);
  const inner = i >= 6;
  petalPath(ctx, len, wid, 0.06);
  ctx.fillStyle = inner
    ? lin(ctx, -wid, 0, wid, -len, [[0, "#9a3410"], [0.45, "#f06a1a"], [0.82, "#ffb02e"], [1, "#ffe07a"]])
    : lin(ctx, -wid, 0, wid, -len, [[0, "#b8460f"], [0.42, "#ff8a1f"], [0.8, "#ffc93a"], [1, "#fff0a8"]]);
  ctx.fill();
  ctx.strokeStyle = "rgba(110,40,8,0.8)";
  ctx.lineWidth = Math.max(1.1, U * 0.012);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.08);
  ctx.lineTo(0, -len * 0.84);
  ctx.strokeStyle = "rgba(255,240,190,0.45)";
  ctx.lineWidth = Math.max(0.8, U * 0.008);
  ctx.stroke();
  ctx.restore();
}

function drawGarland(ctx: CanvasRenderingContext2D, x: number, y: number, W: number, H: number, t: number, alpha: number): void {
  const U = Math.min(W, H);
  const rx = garlandRx(W, U);
  const ry = garlandRy(H, U);
  for (let i = 0; i < 12; i++) {
    const inner = i >= 6;
    const j = inner ? i - 6 : i;
    const baseAng = (j / 6) * TAU + (inner ? PI / 6 : 0) + 0.26;
    const sway = Math.sin(t * 0.0028 + i * 1.7) * 0.2;
    const bass = 1 + 0.08 * Math.sin(t * 0.0021 + i * 1.1) * 0.625;
    const len = U * (inner ? 0.21 : 0.27) * GARLAND_K * (1 + 0.08 * Math.sin(t * 0.002 + i));
    const wid = U * (inner ? 0.075 : 0.09);
    ctx.save();
    ga(ctx, alpha);
    ctx.translate(fin(x + Math.cos(baseAng) * rx), fin(y + Math.sin(baseAng) * ry));
    ctx.rotate(baseAng + PI * 0.5 + sway);
    ctx.scale(bass, bass);
    garlandPetal(ctx, U, i, len, wid, 1);
    ctx.restore();
  }
}

function candleRestFrame(d: EffectDrawCtx, alpha: number, withMotes: boolean): void {
  const { ctx, x, y, W, H, t, accent } = d;
  const U = Math.min(W, H);
  const R = Math.max(W, H) * 0.5;
  const b = 0.5 + 0.5 * Math.sin(t * 0.0026);
  glow(ctx, x, y, R * 1.5, "#ff9a2f", (0.085 + 0.04 * b) * alpha);
  drawGarland(ctx, x, y, W, H, t, alpha);
  const sway = Math.sin(t * 0.005) * 0.12 + Math.sin(t * 0.0083 + 1) * 0.07;
  drawFlameAt(ctx, x, y - H * 0.5 - 3, U * 0.125, U * 0.4, sway, alpha);
  if (withMotes) {
    const pts: readonly (readonly [number, number])[] = [[-0.5, -0.34], [0.5, -0.32], [-0.52, 0.26], [0.52, 0.3], [-0.3, 0.48], [0.32, -0.5]];
    for (let i = 0; i < pts.length; i++) {
      const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 1.9);
      const px = x + pts[i][0] * W + Math.sin(t * 0.002 + i * 1.3) * 3;
      const py = y + pts[i][1] * H - (2 + 2 * tw);
      glow(ctx, px, py, 3.6 + 2 * tw, CANDLE_COLS[i % CANDLE_COLS.length] || accent, alpha * (0.3 + 0.4 * tw));
      fillEll(ctx, px, py, 1.3, 1.3, "#fff6dc", alpha * (0.4 + 0.4 * tw));
    }
  }
}

function candleTail(d: EffectDrawCtx, motes: readonly EffectParticle[], petals: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  drawTailMotes(d, motes, CANDLE_COLS, 1.05);
  candleRestFrame(d, 1, false);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  const drift = Math.min(32, (Math.max(0, tailAge) / 1000) * 16);
  /* motas cálidas flotando */
  for (let i = 0; i < 12; i++) {
    const p = motes.length > 0 ? motes[(i * 2) % motes.length] : null;
    const ang = (i / 12) * TAU + 0.7;
    const px = x + Math.cos(ang) * (W * 0.57 + 5) + Math.sin(t * 0.0024 + i * 1.5) * 6;
    const py = y + Math.sin(ang) * (H * 0.58 + 4) - drift * (0.4 + (i % 3) * 0.22);
    const tw = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.8 + (p ? p.variant : 0));
    const col = CANDLE_COLS[i % CANDLE_COLS.length] || accent;
    glow(ctx, px, py, 3.6 + (p ? p.size * 0.5 : 2), col, fade * (0.32 + 0.42 * tw));
    if (i % 3 === 0) drawSparkle(ctx, px, py, 2.6 + 1.8 * tw, i + t * 0.0006, "#fff0c8", fade * 0.65 * tw);
    else fillEll(ctx, px, py, 1.4, 1.4, "#fff6dc", fade * (0.4 + 0.4 * tw));
  }
  /* pétalos sueltos */
  for (let i = 0; i < 6; i++) {
    const p = petals.length > 0 ? petals[(i * 2 + 1) % petals.length] : null;
    const ang = (i / 6) * TAU + 1.3;
    const px = x + Math.cos(ang) * (W * 0.55 + 4) + Math.sin(t * 0.002 + i * 1.6) * 8;
    const py = y + Math.sin(ang) * (H * 0.55 + 2) + drift * 0.45 * (0.4 + (i % 3) * 0.25);
    const sz = (p ? p.size : 3.4) * 1.1;
    fillEll(ctx, px, py, sz, sz * 0.5, i % 2 === 0 ? "#ff9a2f" : "#ffc93a", fade * 0.7, Math.sin(t * 0.003 + i) * 1.0 + i);
  }
}

function candleFrame(d: EffectDrawCtx, motes: readonly EffectParticle[], petals: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const U = Math.min(W, H);
  const R = Math.max(W, H) * 0.5;
  const wickY = -H * 0.3 - U * 0.15;
  if (u < 0.2) {
    /* --- anticipación: chispa en el pabilo, la llama prende y la vela se comprime --- */
    const p = phase(u, 0, 0.2);
    const fl = phase(u, 0.06, 0.2);
    const flick = fl > 0 ? easeOutBack(fl, 1.7) : 0;
    const sy = 1 - 0.045 * easeInQuad(p);
    const sx = 1 + 0.035 * easeInQuad(p);
    const sway = Math.sin(t * 0.018) * 0.14 + Math.sin(t * 0.031) * 0.08;
    glow(ctx, x, y, R * (1.05 + 0.3 * p), "#ffb347", 0.12 + 0.3 * p);
    xf(ctx, x, y, 0, sx, sy, () => {
      candleSceneBg(ctx, W, H, t, p);
      candleBody(ctx, W, H, t);
    });
    const fy = y + wickY * sy;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.03);
    drawSparkle(ctx, x, fy - 3, (3 + 7 * p) * (0.7 + 0.5 * tw), p * 2, "#ffe89a", 0.5 + 0.45 * tw);
    glow(ctx, x, fy, 6 + 10 * p, "#ffb347", 0.4 + 0.4 * p);
    if (fl > 0 && flick > 0) {
      const fh = U * 0.3 * flick * (0.45 + 0.55 * p);
      drawFlameAt(ctx, x, fy, U * 0.15 * (0.6 + 0.4 * Math.min(1, flick)), fh, sway * (0.5 + 0.5 * p), Math.min(1, fl * 3));
    }
    return;
  }
  /* --- acción / impacto / asentamiento --- */
  const k = phase(u, 0.2, 0.52);
  const ke = easeOutCubic(k);
  const flash = pulseBell(u, 0.22, 0.055);
  const fadeBase = 1 - phase(u, 0.2, 0.34);
  const breathe = 0.5 + 0.5 * Math.sin(t * 0.0036);
  const kset = phase(u, 0.68, 0.96);
  const settleK = phase(u, 0.56, 0.9);

  if (fadeBase > 0.004) {
    ctx.save();
    ga(ctx, fadeBase);
    const sh = 1 + 0.07 * k;
    xf(ctx, x, y, 0, sh, sh, () => {
      rr(ctx, -W * 0.5, -H * 0.5, W, H, U * 0.16);
      ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#6a3e1a"], [0.45, "#402410"], [1, "#1e1008"]]);
      ctx.fill();
    });
    ctx.restore();
  }
  /* resplandor cálido */
  glow(ctx, x, y, R * (0.82 + 0.38 * ke), "#ff9a2f", (0.26 + 0.12 * breathe) * phase(u, 0.2, 0.36) * (1 - 0.3 * kset));
  glow(ctx, x, y - H * 0.2, R * (0.5 + 0.75 * ke), "#fff0c0", flash * 0.92);
  /* ondas */
  for (let w = 0; w < 2; w++) {
    const kw = phase(u, 0.2 + w * 0.045, 0.58 + w * 0.07);
    if (kw > 0 && kw < 1) {
      const e = easeOutExpo(kw);
      ringEll(ctx, x, y, R * (0.22 + 0.86 * e), R * (0.2 + 0.74 * e), w === 0 ? "#ffe2a0" : "#ffb347", (1 - kw) * 3.2 + 0.8, (1 - kw) * 0.65);
    }
  }
  /* Rayos cálidos desde la llama */
  const rayA = 1 - phase(u, 0.2, 0.5);
  if (rayA > 0.004) {
    const fy0 = y + lerp(wickY, -H * 0.5 - 3, easeInOutCubic(phase(u, 0.3, 0.72)));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i++) {
      const a = -PI * 0.5 + (i - 3) * 0.42;
      const len = R * (0.5 + 0.9 * easeOutCubic(phase(u, 0.2, 0.46))) * (0.8 + 0.2 * Math.sin(t * 0.008 + i));
      const wd = W * 0.045 * (1 + 0.3 * Math.sin(t * 0.01 + i * 1.3));
      const gr = lin(ctx, x, fy0, x + Math.cos(a) * len, fy0 + Math.sin(a) * len, [[0, "rgba(255,232,160,0.7)"], [0.5, "rgba(255,170,60,0.34)"], [1, "rgba(255,140,40,0)"]]);
      ray(ctx, x, fy0, x + Math.cos(a) * len, fy0 + Math.sin(a) * len, wd, wd * 0.12, gr, rayA * 0.6);
    }
    ctx.restore();
  }
  /* vela que se derrite */
  const candleA = 1 - phase(u, 0.38, 0.56);
  if (candleA > 0.004) {
    const sy = Math.max(0.06, 1 - 0.92 * easeInCubic(k));
    xf(ctx, x, y + H * 0.42 * (1 - sy), 0, 1 + 0.14 * k, sy, () => {
      ctx.save();
      ga(ctx, candleA);
      candleBody(ctx, W, H, t);
      ctx.restore();
    });
    /* destellos de cera */
    const gl = phase(u, 0.22, 0.56);
    if (gl > 0.02 && gl < 0.98) {
      const glA = Math.sin(gl * PI);
      drawSparkle(ctx, x - W * 0.06, y - H * 0.16, 3 + 4 * glA, gl * 3, "#fff6dc", glA * 0.85);
      drawSparkle(ctx, x + W * 0.07, y + H * 0.02, 2.6 + 3.4 * glA, -gl * 2.4, "#fff0c8", glA * 0.75);
    }
  }
  /* pétalos de cempasúchil: 2 anillos escalonados */
  const ks = easeOutCubic(phase(u, 0.26, 0.7));
  for (let idx = 0; idx < 12; idx++) {
    const inner = idx >= 6;
    const j = inner ? idx - 6 : idx;
    const delay = inner ? 0.045 : 0;
    const kp = phase(u, 0.2 + delay + j * 0.016, 0.56 + delay + j * 0.016);
    if (kp <= 0) continue;
    const open = easeOutBack(kp, 2.2);
    const baseAng = (j / 6) * TAU + (inner ? PI / 6 : 0) + 0.26;
    const rx = lerp(U * 0.1, garlandRx(W, U), ks);
    const ry = lerp(U * 0.1, garlandRy(H, U), ks);
    const sway = Math.sin(t * 0.0028 + idx * 1.7) * 0.2 * kset;
    const curl = (1 - open) * 1.8;
    const len = U * (inner ? 0.21 : 0.27) * (0.35 + 0.65 * easeOutBack(kp, 1.8)) * (1 - (1 - GARLAND_K) * kset) * (1 + 0.08 * Math.sin(t * 0.002 + idx) * kset);
    const wid = U * (inner ? 0.075 : 0.09) * (0.55 + 0.45 * easeOutBack(kp, 1.8));
    const bass = 1 + 0.05 * Math.sin(t * 0.0021 + idx * 1.1) * kset;
    ctx.save();
    ga(ctx, Math.min(1, kp * 5));
    ctx.translate(fin(x + Math.cos(baseAng) * rx), fin(y + Math.sin(baseAng) * ry));
    ctx.rotate(baseAng + PI * 0.5 + curl + sway);
    ctx.scale(bass, bass);
    garlandPetal(ctx, U, idx, len, wid, 1);
    ctx.restore();
  }
  /* llama: crece, se eleva y se queda meciendo en el borde superior */
  const lift = easeInOutCubic(phase(u, 0.3, 0.72));
  const fy = y + lerp(wickY, -H * 0.5 - 3, lift);
  const grow = easeOutBack(phase(u, 0.2, 0.44), 1.4);
  const fh = U * (0.3 + 0.26 * grow) * (1 - 0.28 * phase(u, 0.6, 0.88));
  const swayA = Math.sin(t * 0.012) * 0.1 + Math.sin(t * 0.02) * 0.05;
  const swayB = Math.sin(t * 0.005) * 0.12 + Math.sin(t * 0.0083 + 1) * 0.07;
  drawFlameAt(ctx, x, fy, U * 0.15 * (0.82 + 0.18 * grow), fh, lerp(swayA, swayB, settleK), 1);
  /* ascuas cálidas y pétalos que saltan */
  const age = phase(u, 0.2, 1) * durationMs;
  for (let i = 0; i < motes.length; i++) {
    const p = motes[i];
    const s = particleAt(p, age, R * 0.95);
    if (!s || s.alpha <= 0.004) continue;
    const px = x + s.x + Math.sin(age * 0.006 + i * 1.8) * 4;
    const py = y + s.y;
    const col = CANDLE_COLS[i % CANDLE_COLS.length] || d.accent;
    if (i % 5 === 4) drawSparkle(ctx, px, py, s.scale * 1.5, s.rot + i, col, s.alpha);
    else {
      glow(ctx, px, py, s.scale * 2.6, col, s.alpha * 0.75);
      fillEll(ctx, px, py, s.scale * 0.55, s.scale * 0.55, "#fff6dc", s.alpha);
    }
  }
  for (let i = 0; i < petals.length; i++) {
    const p = petals[i];
    const s = particleAt(p, age, R * 0.95);
    if (!s || s.alpha <= 0.004) continue;
    const flutter = 0.4 + 0.6 * Math.abs(Math.cos(age * 0.009 + i * 1.4));
    fillEll(ctx, x + s.x + Math.sin(age * 0.006 + i) * 3, y + s.y, s.scale * 1.15, s.scale * 0.55 * flutter, i % 2 === 0 ? "#ff9a2f" : "#ffc93a", s.alpha, s.rot + i);
  }
  const sp = phase(u, 0.45, 0.9);
  if (sp > 0) glow(ctx, x, y, R * (0.54 + 0.06 * breathe), "#ffb347", (0.08 + 0.05 * breathe) * sp);
}

export const drawCandle: EffectDrawFn = (d) => {
  const motes = makeParticles(d.rng, 22, {
    angleMin: -PI * 0.92, angleMax: -PI * 0.08, speedMin: 0.3, speedMax: 0.85, sizeMin: 2.2, sizeMax: 5,
    delayMax: 160, drag: 1.7, gravity: -0.16, lifeMin: 0.8, lifeMax: 1.4, spinMax: 3,
  });
  const petals = makeParticles(d.rng, 12, {
    speedMin: 0.35, speedMax: 0.9, sizeMin: 2.6, sizeMax: 5, delayMax: 130, drag: 2.2, gravity: 0.1, lifeMin: 0.7, lifeMax: 1.3, spinMax: 6,
  });
  if (d.inTail) {
    candleTail(d, motes, petals);
    return;
  }
  if (d.closed) {
    xf(d.ctx, d.x, d.y, 0, 1, 1, () => {
      candleSceneBg(d.ctx, d.W, d.H, d.t, 0);
      candleBody(d.ctx, d.W, d.H, d.t);
    });
    return;
  }
  if (d.final) {
    candleRestFrame(d, 1, true);
    return;
  }
  candleFrame(d, motes, petals);
};
