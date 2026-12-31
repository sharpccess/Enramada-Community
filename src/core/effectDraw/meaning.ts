/**
 * Efectos de ACCIÓN CON SIGNIFICADO (10): hammer, gears, bulb, scales, key,
 * flag, shield, beacon, bridge y hourglass. Canvas 2D puro, determinista
 * (rng de `d.rng`), sin estado de módulo ni valores no finitos. Coreografía
 * (~1800 ms): portada opaca (u≈0), anticipación (0–0.2), acción (0.2–0.55),
 * impacto (0.55–0.8), asentamiento (0.8–1) y cola residual de motas.
 * Al terminar (`d.final`) NO pintan nada para no tapar el texto del nodo;
 * durante la cola (`d.inTail`) sólo dibujan motas fuera de la caja.
 */
import {
  TAU,
  clamp01,
  lerp,
  phase,
  easeOutCubic,
  easeInCubic,
  easeInOutCubic,
  easeInOutQuad,
  easeOutBack,
  wobble,
  makeParticles,
  particleAt,
  type EffectParticle,
} from "../effectMotion";
import {
  rr,
  glow,
  starPath,
  drawSparkle,
  mixHex,
  drawTailMotes,
  type EffectDrawCtx,
  type EffectDrawFn,
} from "../effectKit";

/* ───────────────────────────── Helpers locales ───────────────────────────── */

const kOf = (d: EffectDrawCtx): number => Math.max(0.45, Math.min(1.7, Math.min(d.W / 240, d.H / 120)));
const durOf = (d: EffectDrawCtx): number => (Number.isFinite(d.durationMs) && d.durationMs > 0 ? d.durationMs : 1800);
const fin = (v: number, f = 0): number => (Number.isFinite(v) ? v : f);
const pos = (v: number): number => (Number.isFinite(v) && v > 0.01 ? v : 0.01);

/** Placa de portada opaca que cubre x±W/2, y±H/2; se abre entre u 0.2 y 0.55. */
function plate(d: EffectDrawCtx, top: string, bottom: string, edge: string, r = 18): void {
  const { ctx, x, y, W, H, u } = d;
  const open = d.closed ? 0 : phase(u, 0.2, 0.55);
  const a = 1 - open;
  if (a <= 0.004) return;
  const grow = d.closed ? 1 : 1 + phase(u, 0, 0.2) * 0.045 - open * 0.05;
  ctx.save();
  ctx.globalAlpha = clamp01(a);
  ctx.translate(x, y);
  ctx.scale(grow, grow);
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  const g = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

/** Onda elíptica de impacto centrada en (cx,cy) (k 0..1): se expande y se desvanece. */
function ringAt(
  d: EffectDrawCtx,
  k: number,
  col: string,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lw = 3,
  a = 0.7,
  fade = 1,
): void {
  if (!(k > 0 && k < 1) || !(fade > 0.004)) return;
  const { ctx } = d;
  const e = easeOutCubic(k);
  const r = pos(rx * (0.25 + 0.75 * e));
  const rY = pos(ry * (0.25 + 0.75 * e));
  ctx.save();
  ctx.globalAlpha = clamp01((1 - k) * a * fade);
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(0.5, lw * (1 - k * 0.65) * kOf(d));
  ctx.beginPath();
  ctx.ellipse(fin(cx), fin(cy), r, rY, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Lote de partículas radiales: mode 0 mota con halo, 1 confeti giratorio, 2 destello. */
function burst(
  d: EffectDrawCtx,
  ps: readonly EffectParticle[],
  ageMs: number,
  dist: number,
  cols: readonly string[],
  mode: 0 | 1 | 2 = 0,
  oy = 0,
  ox = 0,
): void {
  if (!Number.isFinite(ageMs) || ageMs <= 0) return;
  const { ctx, x, y } = d;
  const k = kOf(d);
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const s = particleAt(p, ageMs, dist);
    if (!s || s.alpha <= 0.012) continue;
    const col = cols[(p.variant + i) % cols.length] || d.accent;
    const px = x + ox + s.x;
    const py = y + oy + s.y;
    const r = Math.max(0.6, s.scale * k);
    const a = clamp01(s.alpha);
    if (mode === 1) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(px, py);
      ctx.rotate(s.rot);
      ctx.fillStyle = col;
      ctx.fillRect(-r, -r * 0.55, r * 2, r * 1.1);
      ctx.restore();
    } else if (mode === 2) {
      drawSparkle(ctx, px, py, r * 1.9, s.rot, col, a);
    } else {
      glow(ctx, px, py, r * 2.4, col, a * 0.8);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(0.4, r * 0.55), 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
}

/* ── 1 · Martillo y yunque ────────────────────────────────────────────── */

/** Martillo que se alza, golpea el yunque y salta chispa: trabajo, esfuerzo, ejecución. */
export const drawHammer: EffectDrawFn = (d) => {
  const embers = makeParticles(d.rng, 14, { angleMin: -Math.PI * 0.85, angleMax: -Math.PI * 0.15, speedMin: 0.22, speedMax: 0.62, sizeMin: 1.6, sizeMax: 3.4, delayMax: 260, drag: 1.3, gravity: -0.08, lifeMin: 0.8, lifeMax: 1.6, spinMax: 4 });
  const sparks = makeParticles(d.rng, 16, { angleMin: -Math.PI * 0.96, angleMax: -Math.PI * 0.04, speedMin: 0.8, speedMax: 1.7, sizeMin: 2, sizeMax: 4.4, delayMax: 90, drag: 1.9, gravity: 0.95, lifeMin: 0.4, lifeMax: 0.9, spinMax: 8 });
  const dust = makeParticles(d.rng, 12, { speedMin: 0.35, speedMax: 0.95, sizeMin: 2.2, sizeMax: 4.6, delayMax: 120, drag: 2.2, gravity: 0.18, lifeMin: 0.5, lifeMax: 1 });
  const cols = ["#ffe08a", "#ffb347", mixHex("#ff7a3a", d.accent, 0.3), "#fff6dc"];
  if (d.inTail) { drawTailMotes(d, embers, cols, 1.06); drawTailMotes(d, sparks, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#3a3242", accent, 0.22), "#17131c", mixHex("#ffb86b", accent, 0.35));

  const raise = phase(u, 0, 0.22);
  const swing = phase(u, 0.28, 0.44);
  const restA = phase(u, 0.72, 1);
  const fade = 1 - phase(u, 0.86, 1);
  let rot = lerp(0.12, 0.62, easeOutCubic(raise));
  if (u >= 0.28) rot = lerp(0.62, -0.98, easeInCubic(swing));
  if (u >= 0.44) {
    rot = lerp(-0.98, -0.86, easeOutCubic(phase(u, 0.44, 0.56))) - lerp(0, 0.2, easeOutCubic(phase(u, 0.56, 0.82)));
  }
  if (restA > 0) rot += 0.05 * wobble((restA * 0.22 * dur) / 1000, 5, 4) * (1 - restA);
  if (raise < 1) rot += wobble((raise * 0.22 * dur) / 1000, 6, 4) * 0.03 * (1 - raise);
  const px = x + 0.62 * S;
  const py = y + 0.5 * S;
  const L = 1.0 * S;

  const hitK = phase(u, 0.44, 0.64);
  const flashA = u >= 0.44 && hitK < 1 ? Math.sin(Math.PI * clamp01(hitK)) : 0;
  glow(ctx, x - 0.05 * S, y + 0.02 * S, 1.5 * S, mixHex("#ffb347", accent, 0.3), 0.14 + 0.5 * flashA + 0.05 * Math.sin(t * 0.004));

  // yunque
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  const anvTop = y + 0.08 * S;
  const steel = ctx.createLinearGradient(x - 0.9 * S, y - 0.1 * S, x + 0.9 * S, y + 0.9 * S);
  steel.addColorStop(0, "#6f7a8c");
  steel.addColorStop(0.45, "#3b4354");
  steel.addColorStop(1, "#1a1f2b");
  ctx.fillStyle = steel;
  ctx.beginPath();
  ctx.moveTo(x - 0.92 * S, anvTop);
  ctx.lineTo(x + 0.62 * S, anvTop);
  ctx.quadraticCurveTo(x + 1.02 * S, anvTop + 0.02 * S, x + 1.08 * S, anvTop + 0.1 * S);
  ctx.quadraticCurveTo(x + 0.86 * S, anvTop + 0.18 * S, x + 0.56 * S, anvTop + 0.18 * S);
  ctx.lineTo(x + 0.34 * S, anvTop + 0.2 * S);
  ctx.quadraticCurveTo(x + 0.26 * S, anvTop + 0.36 * S, x + 0.36 * S, anvTop + 0.46 * S);
  ctx.lineTo(x + 0.56 * S, anvTop + 0.46 * S);
  ctx.lineTo(x + 0.72 * S, anvTop + 0.72 * S);
  ctx.lineTo(x - 0.72 * S, anvTop + 0.72 * S);
  ctx.lineTo(x - 0.56 * S, anvTop + 0.46 * S);
  ctx.lineTo(x - 0.34 * S, anvTop + 0.46 * S);
  ctx.quadraticCurveTo(x - 0.26 * S, anvTop + 0.34 * S, x - 0.34 * S, anvTop + 0.2 * S);
  ctx.lineTo(x - 0.92 * S, anvTop + 0.16 * S);
  ctx.quadraticCurveTo(x - 1.06 * S, anvTop + 0.12 * S, x - 0.92 * S, anvTop);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = Math.max(0.8, 1.3 * k);
  ctx.stroke();
  rr(ctx, x - 0.96 * S, anvTop - 0.055 * S, 1.62 * S, 0.11 * S, 0.05 * S);
  ctx.fillStyle = "#8894a8";
  ctx.fill();
  ctx.restore();

  // martillo
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(px, py);
  ctx.rotate(rot);
  rr(ctx, -0.085 * S, -L, 0.17 * S, L, 0.075 * S);
  const hg = ctx.createLinearGradient(-0.085 * S, 0, 0.085 * S, 0);
  hg.addColorStop(0, "#8a5528");
  hg.addColorStop(0.45, "#d79a58");
  hg.addColorStop(1, "#7c4a22");
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = "rgba(40,22,10,0.55)";
  ctx.lineWidth = Math.max(0.7, 1.1 * k);
  ctx.stroke();
  rr(ctx, -0.56 * S, -L - 0.3 * S, 1.12 * S, 0.44 * S, 0.09 * S);
  const hdg = ctx.createLinearGradient(0, -L - 0.3 * S, 0, -L + 0.14 * S);
  hdg.addColorStop(0, "#c9d3e2");
  hdg.addColorStop(0.45, "#7b879b");
  hdg.addColorStop(1, "#3a4354");
  ctx.fillStyle = hdg;
  ctx.fill();
  ctx.strokeStyle = "rgba(15,20,30,0.65)";
  ctx.lineWidth = Math.max(0.8, 1.2 * k);
  ctx.stroke();
  rr(ctx, 0.3 * S, -L - 0.3 * S, 0.18 * S, 0.44 * S, 0.05 * S);
  ctx.fillStyle = "#ffe08a";
  ctx.fill();
  ctx.restore();

  if (!d.final) {
    ringAt(d, phase(u, 0.44, 0.68), "#ffe9a8", x - 0.05 * S, y + 0.02 * S, 1.35 * S, 0.46 * S, 3, 0.8, fade);
    ringAt(d, phase(u, 0.5, 0.76), mixHex("#ffb347", accent, 0.4), x - 0.05 * S, y + 0.02 * S, 0.95 * S, 0.3 * S, 2.2, 0.6, fade);
    burst(d, sparks, phase(u, 0.44, 1) * dur, Math.max(S * 4.2, d.W * 0.4), cols, 2, 0.02 * S, -0.05 * S);
    burst(d, dust, phase(u, 0.44, 1) * dur, Math.max(S * 2.8, d.W * 0.3), cols, 0, 0.08 * S, -0.05 * S);
    burst(d, embers, phase(u, 0.02, 1) * dur, Math.max(S * 2.6, d.W * 0.28), cols, 2, 0.06 * S, 0);
    const flash = 1 - phase(u, 0.44, 0.58);
    if (u >= 0.44 && flash > 0.02) {
      drawSparkle(ctx, x - 0.05 * S, y + 0.02 * S, (0.2 + 0.55 * (1 - flash)) * S, 0.3 + flash * 1.4, "#fff6dc", flash);
    }
    const ant = phase(u, 0.08, 0.36);
    if (ant > 0 && ant < 1) {
      drawSparkle(ctx, x - 0.28 * S, y - 0.42 * S, (0.1 + 0.18 * ant) * S, ant * 2.2, "#ffe9a0", (1 - ant) * 0.7);
    }
  }
};

/* ── 2 · Engranajes ───────────────────────────────────────────────────── */

function gearPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, teeth: number, rot: number, depth: number): void {
  const R = pos(r);
  const n = Math.max(4, Math.min(16, Math.floor(teeth)));
  const steps = n * 4;
  const dd = Math.max(0.5, Math.min(R * 0.35, depth));
  ctx.beginPath();
  for (let i = 0; i < steps; i++) {
    const a = rot + (i / steps) * TAU;
    const rad = i % 4 === 0 || i % 4 === 1 ? R : R - dd;
    const px = fin(cx + Math.cos(a) * rad);
    const py = fin(cy + Math.sin(a) * rad);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  teeth: number,
  rot: number,
  spokes: number,
  k: number,
  top: string,
  bot: string,
  accent: string,
  alpha: number,
): void {
  if (!(alpha > 0.004)) return;
  const R = pos(r);
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  gearPath(ctx, cx + 2.2 * k, cy + 3 * k, R, teeth, rot, R * 0.2);
  ctx.fill();
  gearPath(ctx, cx, cy, R, teeth, rot, R * 0.2);
  const g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  g.addColorStop(0, top);
  g.addColorStop(0.55, bot);
  g.addColorStop(1, mixHex(bot, "#000000", 0.38));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = mixHex(accent, "#ffffff", 0.4);
  ctx.lineWidth = Math.max(0.8, 1.4 * k);
  ctx.stroke();
  // rin interior
  ctx.beginPath();
  ctx.arc(fin(cx), fin(cy), pos(R * 0.7), 0, TAU);
  ctx.fillStyle = mixHex(bot, "#000000", 0.24);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = Math.max(0.6, 1.1 * k);
  ctx.stroke();
  // radios
  ctx.strokeStyle = mixHex(bot, "#ffffff", 0.22);
  ctx.lineWidth = Math.max(1, R * 0.12);
  for (let i = 0; i < spokes; i++) {
    const a = rot + (i / spokes) * TAU;
    ctx.beginPath();
    ctx.moveTo(fin(cx + Math.cos(a) * R * 0.22), fin(cy + Math.sin(a) * R * 0.22));
    ctx.lineTo(fin(cx + Math.cos(a) * R * 0.68), fin(cy + Math.sin(a) * R * 0.68));
    ctx.stroke();
  }
  // buje
  ctx.beginPath();
  ctx.arc(fin(cx), fin(cy), pos(R * 0.26), 0, TAU);
  ctx.fillStyle = mixHex(top, "#ffffff", 0.2);
  ctx.fill();
  ctx.strokeStyle = mixHex(accent, "#ffffff", 0.3);
  ctx.lineWidth = Math.max(0.7, 1.2 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fin(cx), fin(cy), pos(R * 0.1), 0, TAU);
  ctx.fillStyle = mixHex(bot, "#000000", 0.4);
  ctx.fill();
  ctx.restore();
}

/** 2–3 ruedas dentadas que encajan y giran: proceso, operación, maquinaria, equipo. */
export const drawGears: EffectDrawFn = (d) => {
  const glints = makeParticles(d.rng, 16, { angleMin: -Math.PI * 0.9, angleMax: -Math.PI * 0.1, speedMin: 0.4, speedMax: 1.05, sizeMin: 2, sizeMax: 4.4, delayMax: 200, drag: 1.8, gravity: 0.12, lifeMin: 0.6, lifeMax: 1.2, spinMax: 6 });
  const dust = makeParticles(d.rng, 14, { speedMin: 0.35, speedMax: 0.9, sizeMin: 1.8, sizeMax: 4, delayMax: 180, drag: 2, gravity: 0.1, lifeMin: 0.6, lifeMax: 1.1 });
  const cols = ["#8fd3ff", "#ffe08a", mixHex("#5fb8ff", d.accent, 0.35), "#ffffff"];
  if (d.inTail) { drawTailMotes(d, glints, cols, 1.06); drawTailMotes(d, dust, cols, 1.2); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#243447", accent, 0.22), "#0d141d", mixHex("#8fd3ff", accent, 0.32));

  const wind = phase(u, 0, 0.2);
  const turn = easeInOutCubic(phase(u, 0.14, 0.86));
  const jit = wind < 1 ? wobble((wind * 0.2 * dur) / 1000, 9, 3) * 0.06 * (1 - wind) : 0;
  const mainRot = -0.3 + turn * 2.9 + jit;
  const medRot = -(mainRot * (10 / 8)) + 0.22;
  const smlRot = mainRot * (10 / 6) + 0.5;
  const fade = 1 - phase(u, 0.88, 1);

  const gx = x - 0.4 * S;
  const gy = y + 0.04 * S;
  const gr = 0.62 * S;
  const mx = x + 0.5 * S;
  const my = y - 0.26 * S;
  const mr = 0.42 * S;
  const sx = x + 0.44 * S;
  const sy = y + 0.42 * S;
  const sr = 0.3 * S;

  glow(ctx, x + 0.05 * S, y + 0.02 * S, 1.3 * S, mixHex("#5fb8ff", accent, 0.35), 0.12 + 0.12 * turn + 0.05 * Math.sin(t * 0.004));

  drawGear(ctx, gx, gy, gr, 10, mainRot, 5, k, mixHex("#8fb6d9", accent, 0.25), mixHex("#3c5873", accent, 0.2), accent, fade);
  drawGear(ctx, mx, my, mr, 8, medRot, 4, k, mixHex("#ffd98a", accent, 0.3), mixHex("#8a6a34", accent, 0.22), accent, fade);
  drawGear(ctx, sx, sy, sr, 6, smlRot, 3, k, mixHex("#9be0d0", accent, 0.28), mixHex("#3f7d73", accent, 0.22), accent, fade);

  // destellos en los puntos de engrane
  const meshA = phase(u, 0.22, 0.5);
  if (meshA > 0 && meshA < 1) {
    drawSparkle(ctx, gx + gr * 0.78, gy - gr * 0.58, (0.12 + 0.2 * meshA) * S, meshA * 2.4, "#ffe9a0", (1 - meshA) * 0.9 * fade);
  }
  const meshB = phase(u, 0.32, 0.6);
  if (meshB > 0 && meshB < 1) {
    drawSparkle(ctx, mx + mr * 0.5, my + mr * 0.8, (0.1 + 0.18 * meshB) * S, -meshB * 2.1, "#9ff3ff", (1 - meshB) * 0.9 * fade);
  }

  if (!d.final) {
    burst(d, glints, phase(u, 0.16, 1) * dur, Math.max(S * 3, d.W * 0.34), cols, 2, -0.04 * S, 0.02 * S);
    burst(d, dust, phase(u, 0.1, 1) * dur, Math.max(S * 2.4, d.W * 0.26), cols, 0, 0.04 * S, 0);
    const p = phase(u, 0.26, 0.6);
    if (p > 0 && p < 1) {
      ringAt(d, p, mixHex("#8fd3ff", accent, 0.3), gx, gy, 0.95 * S, 0.95 * S, 2.2, 0.5, fade);
    }
  }
};

/* ── 3 · Bombilla ─────────────────────────────────────────────────────── */

/** Bombilla que se ilumina con filamento y rayos: idea, hallazgo, innovación. */
export const drawBulb: EffectDrawFn = (d) => {
  const sparks = makeParticles(d.rng, 18, { speedMin: 0.35, speedMax: 1.05, sizeMin: 2.2, sizeMax: 4.8, delayMax: 170, drag: 2, gravity: -0.06, lifeMin: 0.6, lifeMax: 1.25, spinMax: 6 });
  const dust = makeParticles(d.rng, 14, { speedMin: 0.3, speedMax: 0.9, sizeMin: 2, sizeMax: 4.2, delayMax: 180, drag: 2.2, gravity: 0.1, lifeMin: 0.6, lifeMax: 1.1 });
  const cols = ["#ffe97a", "#ffd24a", mixHex("#fff3c4", d.accent, 0.3), "#ffffff"];
  if (d.inTail) { drawTailMotes(d, sparks, cols, 1.06); drawTailMotes(d, dust, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#2b2a55", accent, 0.22), "#12101f", mixHex("#ffe08a", accent, 0.35));

  const pop = easeOutBack(phase(u, 0, 0.22));
  const lit = easeInOutCubic(phase(u, 0.2, 0.55));
  const flashK = phase(u, 0.42, 0.68);
  const flash = flashK > 0 && flashK < 1 ? Math.sin(Math.PI * flashK) : 0;
  const fade = 1 - phase(u, 0.88, 1);
  const bob = Math.sin(t * 0.003 + (d.seed % 7)) * 0.02 * S;
  const cy = y - 0.12 * S + bob;
  const R = 0.6 * S;
  const scale = Math.max(0.2, 0.72 + 0.28 * pop);

  glow(ctx, x, cy, (1.1 + 0.5 * lit + 0.35 * flash) * S, mixHex("#ffd24a", accent, 0.3), 0.12 + 0.42 * lit + 0.35 * flash);

  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(x, cy);
  ctx.scale(scale, scale);

  // rayos
  const rayA = (i: number): number => {
    const rk = phase(u, 0.34 + i * 0.018, 0.58 + i * 0.018);
    if (rk <= 0 || rk >= 1) return 0;
    return Math.sin(Math.PI * rk) * (0.65 + 0.35 * (i % 2));
  };
  for (let i = 0; i < 10; i++) {
    const ra = rayA(i) * lit * fade;
    if (ra <= 0.02) continue;
    const ang = -Math.PI * 0.95 + (i / 9) * Math.PI * 1.9;
    const r0 = R * 1.18;
    const r1 = R * (1.48 + 0.16 * (i % 2)) + 0.1 * S * ra;
    ctx.save();
    ctx.globalAlpha = clamp01(ra * 0.85);
    ctx.strokeStyle = i % 3 === 0 ? "#fff6dc" : mixHex("#ffd24a", accent, 0.35);
    ctx.lineWidth = Math.max(1.2, (2.6 - (i % 2) * 0.8) * k);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0 * 0.94);
    ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1 * 0.94);
    ctx.stroke();
    ctx.restore();
  }

  // casquillo roscado
  rr(ctx, -0.2 * S, 0.42 * S, 0.4 * S, 0.22 * S, 0.05 * S);
  const bg = ctx.createLinearGradient(-0.2 * S, 0, 0.2 * S, 0);
  bg.addColorStop(0, "#5c6472");
  bg.addColorStop(0.45, "#c9d1dd");
  bg.addColorStop(1, "#4a5260");
  ctx.fillStyle = bg;
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    rr(ctx, -0.17 * S, 0.47 * S + i * 0.07 * S, 0.34 * S, 0.036 * S, 0.018 * S);
    ctx.fillStyle = "rgba(20,24,34,0.55)";
    ctx.fill();
  }
  rr(ctx, -0.1 * S, 0.64 * S, 0.2 * S, 0.09 * S, 0.04 * S);
  ctx.fillStyle = "#3a414f";
  ctx.fill();

  // vidrio
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fillStyle = mixHex("#332f4a", "#fff3c4", 0.14 + 0.36 * lit);
  ctx.fill();
  ctx.strokeStyle = mixHex("#aab6d8", "#fff6dc", 0.3 + 0.5 * lit);
  ctx.lineWidth = Math.max(1.2, 2 * k);
  ctx.stroke();
  // cuello del vidrio hacia el casquillo
  ctx.beginPath();
  ctx.moveTo(-0.28 * S, 0.4 * S);
  ctx.quadraticCurveTo(-0.24 * S, 0.52 * S, -0.2 * S, 0.52 * S);
  ctx.lineTo(0.2 * S, 0.52 * S);
  ctx.quadraticCurveTo(0.24 * S, 0.52 * S, 0.28 * S, 0.4 * S);
  ctx.strokeStyle = mixHex("#8a93b5", "#ffe9a8", 0.2 + 0.5 * lit);
  ctx.lineWidth = Math.max(1, 1.8 * k);
  ctx.stroke();
  // brillo del vidrio
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.78, Math.PI * 1.08, Math.PI * 1.42);
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = Math.max(1, 2.2 * k);
  ctx.stroke();

  // filamento
  const fil = mixHex("#6b5a3a", "#fff3a8", lit);
  ctx.strokeStyle = fil;
  ctx.lineWidth = Math.max(1, 1.6 * k);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-0.11 * S, 0.36 * S);
  ctx.lineTo(-0.11 * S, 0.14 * S);
  const zig = 6;
  for (let i = 0; i < zig; i++) {
    const f = i / (zig - 1);
    const px = lerp(-0.18 * S, 0.18 * S, f);
    const py = 0.14 * S - Math.sin(f * Math.PI * 3) * 0.13 * S;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(0.11 * S, 0.14 * S);
  ctx.lineTo(0.11 * S, 0.36 * S);
  ctx.stroke();
  if (lit > 0.02) {
    glow(ctx, 0, 0.06 * S, 0.5 * S, "#ffe97a", 0.55 * lit);
  }
  ctx.restore();

  if (!d.final) {
    const ringK = phase(u, 0.42, 0.72);
    ringAt(d, ringK, "#ffe9a8", x, cy, 1.25 * S, 1.25 * S, 2.6, 0.55, fade);
    burst(d, sparks, phase(u, 0.3, 1) * dur, Math.max(S * 3.2, d.W * 0.36), cols, 2, -0.12 * S, 0);
    burst(d, dust, phase(u, 0.34, 1) * dur, Math.max(S * 2.4, d.W * 0.28), cols, 0, -0.1 * S, 0);
    const fl = phase(u, 0.44, 0.66);
    if (fl > 0 && fl < 1) {
      drawSparkle(ctx, x + 0.5 * S, y - 0.46 * S, (0.16 + 0.3 * fl) * S, fl * 2.2, "#ffffff", (1 - fl) * 0.95);
      drawSparkle(ctx, x - 0.52 * S, y - 0.34 * S, (0.12 + 0.22 * fl) * S, -fl * 1.8, "#ffe9a0", (1 - fl) * 0.8);
    }
    const ant = phase(u, 0.04, 0.24);
    if (ant > 0 && ant < 1) {
      drawSparkle(ctx, x - 0.3 * S, y - 0.5 * S, (0.1 + 0.14 * ant) * S, ant * 2, "#fff3c4", (1 - ant) * 0.7);
    }
  }
};

/* ── 4 · Balanza ──────────────────────────────────────────────────────── */

/** Balanza que se inclina y se equilibra con pesas: decisión, evaluación, coste/beneficio. */
export const drawScales: EffectDrawFn = (d) => {
  const sparks = makeParticles(d.rng, 16, { angleMin: -Math.PI * 0.95, angleMax: -Math.PI * 0.05, speedMin: 0.35, speedMax: 0.95, sizeMin: 2, sizeMax: 4.4, delayMax: 200, drag: 2, gravity: 0.12, lifeMin: 0.6, lifeMax: 1.25, spinMax: 6 });
  const dust = makeParticles(d.rng, 12, { speedMin: 0.3, speedMax: 0.8, sizeMin: 2, sizeMax: 4, delayMax: 160, drag: 2.2, gravity: 0.1, lifeMin: 0.5, lifeMax: 1 });
  const cols = ["#ffe08a", "#ffd27a", mixHex("#d9a441", d.accent, 0.35), "#fff6dc"];
  if (d.inTail) { drawTailMotes(d, sparks, cols, 1.06); drawTailMotes(d, dust, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#3b3350", accent, 0.22), "#17131f", mixHex("#ffd27a", accent, 0.32));

  const drop = easeOutBack(phase(u, 0, 0.24));
  const tiltIn = easeOutCubic(phase(u, 0.14, 0.42));
  const level = easeOutCubic(phase(u, 0.36, 0.82));
  const sec = (phase(u, 0.18, 1) * 0.6 * dur) / 1000;
  const osc = wobble(sec, 2.6, 3.2) * 0.14 * (1 - level) * tiltIn;
  const tilt = lerp(0.22, -0.14, tiltIn) * (1 - level) + osc;
  const fade = 1 - phase(u, 0.88, 1);
  const scale = Math.max(0.25, 0.7 + 0.3 * drop);
  const pivotX = x;
  const pivotY = y - 0.48 * S;
  const half = 0.9 * S;
  const baseY = y + 0.78 * S;

  const gold = ctx.createLinearGradient(x - 0.4 * S, y - 0.6 * S, x + 0.4 * S, y + 0.8 * S);
  gold.addColorStop(0, "#fff0b8");
  gold.addColorStop(0.45, mixHex("#e0b04a", accent, 0.22));
  gold.addColorStop(1, "#8a5d18");
  glow(ctx, x, y - 0.1 * S, 1.3 * S, mixHex("#ffd27a", accent, 0.3), 0.14 + 0.08 * Math.sin(t * 0.004) + 0.18 * level * fade);

  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.translate(-x, -baseY);

  // base, fuste y remate
  ctx.beginPath();
  ctx.moveTo(x - 0.5 * S, baseY + 0.04 * S);
  ctx.lineTo(x + 0.5 * S, baseY + 0.04 * S);
  ctx.lineTo(x + 0.32 * S, baseY - 0.16 * S);
  ctx.lineTo(x - 0.32 * S, baseY - 0.16 * S);
  ctx.closePath();
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.strokeStyle = "rgba(60,38,10,0.55)";
  ctx.lineWidth = Math.max(0.8, 1.2 * k);
  ctx.stroke();
  rr(ctx, x - 0.06 * S, pivotY, 0.12 * S, baseY - pivotY - 0.1 * S, 0.05 * S);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, pivotY - 0.02 * S, Math.max(0.8, 0.09 * S), 0, TAU);
  ctx.fillStyle = "#ffe9a8";
  ctx.fill();
  ctx.stroke();

  // brazo oscilante
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(-tilt);
  rr(ctx, -half - 0.06 * S, -0.045 * S, 2 * (half + 0.06 * S), 0.09 * S, 0.045 * S);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.strokeStyle = "rgba(60,38,10,0.55)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.8, 0.075 * S), 0, TAU);
  ctx.fillStyle = "#fff0b8";
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // platos colgantes
  const sinT = Math.sin(tilt);
  const cosT = Math.cos(tilt);
  const sides: Array<-1 | 1> = [-1, 1];
  for (const sgn of sides) {
    const endX = pivotX + sgn * half * cosT;
    const endY = pivotY + sgn * half * sinT;
    const panX = endX;
    const panY = endY + 0.42 * S;
    const prx = 0.33 * S;
    const pry = 0.1 * S;
    // cuerdas
    ctx.strokeStyle = "rgba(255,240,184,0.75)";
    ctx.lineWidth = Math.max(0.8, 1.3 * k);
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(panX - prx * 0.92, panY - pry * 0.3);
    ctx.moveTo(endX, endY);
    ctx.lineTo(panX + prx * 0.92, panY - pry * 0.3);
    ctx.stroke();
    // peso del plato
    const wCount = sgn < 0 ? 1 : 2;
    for (let i = 0; i < wCount; i++) {
      const wx = panX + (sgn > 0 ? (i === 0 ? -0.1 : 0.1) * S : 0);
      let wy = panY - pry * 0.4 - 0.06 * S;
      if (sgn > 0) {
        // una pesa cae en el plato derecho durante la inclinación
        const fall = easeOutCubic(phase(u, 0.26 + i * 0.06, 0.48 + i * 0.06));
        if (fall < 1) wy -= (1 - fall) * 0.75 * S;
      }
      rr(ctx, wx - 0.085 * S, wy - 0.085 * S, 0.17 * S, 0.17 * S, 0.035 * S);
      ctx.fillStyle = mixHex("#c9d3e2", accent, 0.22);
      ctx.fill();
      ctx.strokeStyle = "rgba(20,26,38,0.6)";
      ctx.lineWidth = Math.max(0.6, 1 * k);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(wx, wy, Math.max(0.5, 0.032 * S), 0, TAU);
      ctx.fillStyle = "rgba(30,36,52,0.7)";
      ctx.fill();
    }
    // plato (cuenco)
    ctx.beginPath();
    ctx.ellipse(panX, panY, pos(prx), pos(pry), 0, 0, Math.PI);
    ctx.closePath();
    const pg = ctx.createLinearGradient(panX, panY - pry, panX, panY + pry);
    pg.addColorStop(0, "#ffe9a8");
    pg.addColorStop(1, "#8a5d18");
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = "rgba(60,38,10,0.55)";
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(panX, panY, pos(prx), Math.max(0.5, pry * 0.42), 0, 0, TAU);
    ctx.strokeStyle = "rgba(255,246,220,0.7)";
    ctx.lineWidth = Math.max(0.7, 1.2 * k);
    ctx.stroke();
  }
  ctx.restore();

  if (!d.final) {
    // destello de equilibrio en el pivote
    const eq = phase(u, 0.5, 0.82);
    if (eq > 0 && eq < 1) {
      drawSparkle(ctx, pivotX, pivotY - 0.04 * S, (0.14 + 0.34 * eq) * S, eq * 2.4, "#fff6dc", (1 - eq) * 0.95 * fade);
      ringAt(d, eq, "#ffe9a8", x, y - 0.05 * S, 1.15 * S, 0.9 * S, 2.2, 0.45, fade);
    }
    ringAt(d, phase(u, 0.14, 0.4), mixHex("#ffd27a", accent, 0.3), x, baseY + 0.02 * S, 0.85 * S, 0.24 * S, 2.4, 0.6, fade);
    burst(d, sparks, phase(u, 0.12, 1) * dur, Math.max(S * 3, d.W * 0.34), cols, 2, -0.16 * S, 0);
    burst(d, dust, phase(u, 0.16, 1) * dur, Math.max(S * 2.4, d.W * 0.28), cols, 0, 0.02 * S, 0);
  }
};

/* ── 5 · Llave que abre ───────────────────────────────────────────────── */

/** Llave que gira y abre un candado con destello: solución, desbloqueo, acceso. */
export const drawKey: EffectDrawFn = (d) => {
  const glints = makeParticles(d.rng, 16, { speedMin: 0.3, speedMax: 0.9, sizeMin: 2, sizeMax: 4.4, delayMax: 220, drag: 2, gravity: -0.04, lifeMin: 0.6, lifeMax: 1.2, spinMax: 5 });
  const sparks = makeParticles(d.rng, 14, { angleMin: -Math.PI * 0.9, angleMax: -Math.PI * 0.1, speedMin: 0.7, speedMax: 1.4, sizeMin: 2.2, sizeMax: 4.6, delayMax: 80, drag: 1.8, gravity: 0.7, lifeMin: 0.4, lifeMax: 0.85, spinMax: 8 });
  const cols = ["#ffe08a", "#ffd27a", mixHex("#ffb347", d.accent, 0.3), "#ffffff"];
  if (d.inTail) { drawTailMotes(d, glints, cols, 1.06); drawTailMotes(d, sparks, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#2b2f55", accent, 0.22), "#101226", mixHex("#ffd27a", accent, 0.34));

  const slide = easeOutCubic(phase(u, 0, 0.22));
  const turn = easeInOutCubic(phase(u, 0.24, 0.5));
  const openK = phase(u, 0.5, 0.74);
  const lift = 0.24 * S * easeOutBack(openK);
  const hinge = 0.2 * easeOutCubic(phase(u, 0.5, 0.84));
  const unlock = phase(u, 0.44, 0.62);
  const fade = 1 - phase(u, 0.88, 1);

  const lockX = x + 0.22 * S;
  const lockY = y + 0.14 * S;
  const bw = 0.56 * S;
  const bh = 0.43 * S;
  const bodyTop = lockY - bh;
  const legX = lockX + 0.31 * S;
  const glowK = unlock > 0 && unlock < 1 ? Math.sin(Math.PI * unlock) : 0;

  glow(ctx, lockX, lockY, 1.35 * S, mixHex("#ffd27a", accent, 0.3), 0.14 + 0.36 * glowK + 0.06 * Math.sin(t * 0.004));

  // arco del candado (se abre girando sobre la pata derecha)
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(legX, bodyTop + 0.06 * S - lift);
  ctx.rotate(hinge);
  ctx.strokeStyle = "#b8c2d4";
  ctx.lineWidth = Math.max(2.2, 0.17 * S);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -0.3 * S);
  ctx.arc(-0.31 * S, -0.3 * S, pos(0.31 * S), 0, -Math.PI, true);
  ctx.lineTo(-0.62 * S, 0);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = Math.max(0.8, 0.04 * S);
  ctx.beginPath();
  ctx.moveTo(-0.02 * S, -0.04 * S);
  ctx.lineTo(-0.02 * S, -0.3 * S);
  ctx.arc(-0.31 * S, -0.3 * S, pos(0.29 * S), 0, -Math.PI * 0.62, true);
  ctx.stroke();
  ctx.restore();

  // cuerpo del candado
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  rr(ctx, lockX - bw, lockY - bh, bw * 2, bh * 2, 0.14 * S);
  const bodyG = ctx.createLinearGradient(lockX - bw, lockY - bh, lockX + bw, lockY + bh);
  bodyG.addColorStop(0, mixHex("#ffe9a8", accent, 0.25));
  bodyG.addColorStop(0.45, mixHex("#d9a441", accent, 0.2));
  bodyG.addColorStop(1, "#7a5218");
  ctx.fillStyle = bodyG;
  ctx.fill();
  ctx.strokeStyle = "rgba(40,26,10,0.6)";
  ctx.lineWidth = Math.max(1, 1.6 * k);
  ctx.stroke();
  rr(ctx, lockX - bw + 0.07 * S, lockY - bh + 0.07 * S, bw * 2 - 0.14 * S, bh * 2 - 0.14 * S, 0.1 * S);
  ctx.strokeStyle = "rgba(255,246,220,0.35)";
  ctx.lineWidth = Math.max(0.7, 1.2 * k);
  ctx.stroke();
  // ojo de cerradura
  const khY = lockY - 0.04 * S;
  const holeCol = mixHex("#141018", "#ffe08a", unlock);
  if (unlock > 0.01) glow(ctx, lockX, khY + 0.04 * S, 0.45 * S, "#ffe08a", 0.5 * unlock * fade);
  ctx.beginPath();
  ctx.arc(lockX, khY, Math.max(1, 0.11 * S), 0, TAU);
  ctx.fillStyle = holeCol;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(lockX - 0.055 * S, khY + 0.03 * S);
  ctx.lineTo(lockX + 0.055 * S, khY + 0.03 * S);
  ctx.lineTo(lockX + 0.085 * S, khY + 0.24 * S);
  ctx.lineTo(lockX - 0.085 * S, khY + 0.24 * S);
  ctx.closePath();
  ctx.fillStyle = holeCol;
  ctx.fill();
  ctx.restore();

  // llave (entra, gira 90° sobre el ojo y se queda)
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(lockX - (1 - slide) * 0.5 * S, khY + 0.02 * S);
  ctx.rotate(turn * (Math.PI / 2) + (u < 0.22 ? wobble((phase(u, 0, 0.22) * 0.22 * dur) / 1000, 7, 4) * 0.05 * (1 - phase(u, 0, 0.22)) : 0));
  const kg = ctx.createLinearGradient(-1.1 * S, 0, 0.2 * S, 0);
  kg.addColorStop(0, "#fff0b8");
  kg.addColorStop(0.5, "#e0b04a");
  kg.addColorStop(1, "#a87824");
  rr(ctx, -1.02 * S, -0.06 * S, 1.18 * S, 0.12 * S, 0.045 * S);
  ctx.fillStyle = kg;
  ctx.fill();
  ctx.strokeStyle = "rgba(60,38,10,0.6)";
  ctx.lineWidth = Math.max(0.7, 1.1 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-1.15 * S, 0, Math.max(1.2, 0.21 * S), 0, TAU);
  ctx.fillStyle = kg;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-1.15 * S, 0, Math.max(0.7, 0.095 * S), 0, TAU);
  ctx.fillStyle = "#141020";
  ctx.fill();
  rr(ctx, -0.33 * S, 0.04 * S, 0.11 * S, 0.19 * S, 0.03 * S);
  ctx.fillStyle = kg;
  ctx.fill();
  ctx.stroke();
  rr(ctx, -0.13 * S, 0.04 * S, 0.085 * S, 0.13 * S, 0.028 * S);
  ctx.fillStyle = kg;
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (!d.final) {
    const okK = phase(u, 0.5, 0.74);
    ringAt(d, okK, "#ffe9a8", lockX, lockY - 0.1 * S, 1.2 * S, 1.0 * S, 2.8, 0.75, fade);
    ringAt(d, phase(u, 0.56, 0.82), mixHex("#ffd27a", accent, 0.35), lockX, lockY - 0.1 * S, 0.85 * S, 0.72 * S, 2, 0.5, fade);
    burst(d, glints, phase(u, 0.05, 1) * dur, Math.max(S * 2.8, d.W * 0.32), cols, 2, -0.06 * S, 0);
    burst(d, sparks, phase(u, 0.46, 1) * dur, Math.max(S * 3.2, d.W * 0.34), cols, 2, -0.1 * S, 0.12 * S);
    const fl = phase(u, 0.5, 0.68);
    if (fl > 0 && fl < 1) {
      drawSparkle(ctx, lockX, khY, (0.2 + 0.45 * fl) * S, fl * 2.2, "#fff6dc", (1 - fl) * 0.95);
    }
    const ant = phase(u, 0.04, 0.26);
    if (ant > 0 && ant < 1) {
      drawSparkle(ctx, lockX - 0.62 * S, lockY - 0.34 * S, (0.1 + 0.16 * ant) * S, ant * 2, "#ffe9a0", (1 - ant) * 0.75);
    }
  }
};

/* ── 6 · Bandera / meta ───────────────────────────────────────────────── */

/** Mástil que se clava y bandera que se despliega al viento: objetivo, hito, logro, meta. */
export const drawFlag: EffectDrawFn = (d) => {
  const glints = makeParticles(d.rng, 18, { angleMin: -Math.PI * 0.45, angleMax: Math.PI * 0.15, speedMin: 0.45, speedMax: 1.1, sizeMin: 2, sizeMax: 4.4, delayMax: 200, drag: 1.8, gravity: 0.12, lifeMin: 0.6, lifeMax: 1.2, spinMax: 7 });
  const dust = makeParticles(d.rng, 14, { speedMin: 0.35, speedMax: 0.95, sizeMin: 2, sizeMax: 4.2, delayMax: 140, drag: 2, gravity: 0.18, lifeMin: 0.55, lifeMax: 1.05 });
  const cols = [mixHex("#ff5d5d", d.accent, 0.3), "#ffe08a", "#fff6dc", mixHex("#ffb347", d.accent, 0.35)];
  if (d.inTail) { drawTailMotes(d, glints, cols, 1.06); drawTailMotes(d, dust, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#2d4a6b", accent, 0.22), "#10202e", mixHex("#ffe08a", accent, 0.34));

  const drop = phase(u, 0, 0.22);
  const plant = 1 - easeOutCubic(drop);
  const unfurl = easeOutCubic(phase(u, 0.22, 0.58));
  const fade = 1 - phase(u, 0.9, 1);
  const poleX = x - 0.56 * S;
  const baseY = y + 0.64 * S;
  const topY = y - 0.7 * S;
  const dy = -plant * 0.85 * S;
  const landK = phase(u, 0.12, 0.42);
  const land = landK > 0 && landK < 1 ? Math.sin(Math.PI * landK) : 0;

  // colina y resplandor
  const hill = ctx.createLinearGradient(0, baseY - 0.1 * S, 0, baseY + 0.24 * S);
  hill.addColorStop(0, mixHex("#3d6b4a", accent, 0.18));
  hill.addColorStop(1, "#17301f");
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.ellipse(x + 0.08 * S, baseY + 0.08 * S, 1.05 * S, 0.2 * S, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = Math.max(0.7, 1.1 * k);
  ctx.beginPath();
  ctx.ellipse(x + 0.08 * S, baseY + 0.08 * S, 1.05 * S, 0.2 * S, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.restore();

  glow(ctx, poleX + 0.25 * S, y - 0.42 * S, 1.15 * S, mixHex("#ff8a5a", accent, 0.3), 0.12 + 0.26 * unfurl * fade + 0.05 * Math.sin(t * 0.004));

  // mástil
  const topNow = topY + dy;
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  const pg = ctx.createLinearGradient(poleX - 0.04 * S, 0, poleX + 0.04 * S, 0);
  pg.addColorStop(0, "#8a94a8");
  pg.addColorStop(0.5, "#e6edf8");
  pg.addColorStop(1, "#6b7488");
  rr(ctx, poleX - 0.035 * S, topNow, 0.07 * S, baseY - topNow, 0.035 * S);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = "rgba(20,26,38,0.55)";
  ctx.lineWidth = Math.max(0.6, 1 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(poleX, topNow, Math.max(1, 0.07 * S), 0, TAU);
  ctx.fillStyle = "#ffe08a";
  ctx.fill();
  ctx.restore();

  // bandera ondeante
  const fy = topNow + 0.06 * S;
  const FH = 0.46 * S;
  const FW = 0.96 * S * unfurl;
  if (FW > 0.02 * S) {
    const N = 8;
    const waveAmp = 0.075 * S * (0.35 + 0.65 * unfurl);
    const waveOf = (f: number): number =>
      Math.sin(f * 6.4 - t * 0.009 + u * 5.2 + (d.seed % 5) * 0.3) * waveAmp * f * (0.55 + 0.45 * Math.sin(f * Math.PI));
    ctx.save();
    ctx.globalAlpha = clamp01(fade);
    ctx.beginPath();
    ctx.moveTo(poleX, fy);
    for (let i = 1; i <= N; i++) {
      const f = i / N;
      ctx.lineTo(poleX + f * FW, fy + waveOf(f));
    }
    for (let i = N; i >= 0; i--) {
      const f = i / N;
      ctx.lineTo(poleX + f * FW, fy + FH + waveOf(f) * 1.15);
    }
    ctx.closePath();
    const fg = ctx.createLinearGradient(poleX, fy, poleX + FW, fy + FH);
    fg.addColorStop(0, mixHex("#ff6b5d", accent, 0.28));
    fg.addColorStop(0.55, mixHex("#e0324a", accent, 0.18));
    fg.addColorStop(1, "#8f1d33");
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,224,138,0.6)";
    ctx.lineWidth = Math.max(0.8, 1.3 * k);
    ctx.stroke();
    // pliegues
    ctx.strokeStyle = "rgba(70,12,26,0.28)";
    ctx.lineWidth = Math.max(0.7, 1.1 * k);
    for (let i = 1; i <= 2; i++) {
      const f = i / 3;
      ctx.beginPath();
      ctx.moveTo(poleX + f * FW, fy + 0.02 * S + waveOf(f));
      ctx.lineTo(poleX + f * FW, fy + FH - 0.02 * S + waveOf(f) * 1.1);
      ctx.stroke();
    }
    // emblema
    const emA = clamp01(unfurl * 2 - 0.7);
    if (emA > 0.02) {
      const ex = poleX + FW * 0.42;
      const ey = fy + FH * 0.5 + waveOf(0.42) * 0.8;
      starPath(ctx, ex, ey, 5, 0.12 * S * emA, 0.05 * S * emA, 0.25);
      ctx.fillStyle = "#ffe9a8";
      ctx.fill();
      ctx.strokeStyle = "rgba(90,50,10,0.5)";
      ctx.lineWidth = Math.max(0.5, 0.9 * k);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (!d.final) {
    ringAt(d, phase(u, 0.16, 0.44), mixHex("#ffe08a", accent, 0.35), poleX + 0.08 * S, baseY + 0.04 * S, 0.95 * S, 0.26 * S, 2.4, 0.65, fade);
    // rachas de viento
    for (let i = 0; i < 3; i++) {
      const wk = phase(u, 0.34 + i * 0.06, 0.88 + i * 0.03);
      if (wk <= 0 || wk >= 1) continue;
      const wx = poleX + 0.25 * S + wk * 1.05 * S;
      const wy = y - 0.4 * S + (i - 1) * 0.25 * S + Math.sin(wk * 5 + i) * 0.04 * S;
      ctx.save();
      ctx.globalAlpha = clamp01(Math.sin(Math.PI * wk) * 0.55 * fade);
      ctx.strokeStyle = i === 1 ? "#fff6dc" : mixHex("#ffe08a", accent, 0.3);
      ctx.lineWidth = Math.max(1, 1.5 * k);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.bezierCurveTo(wx + 0.16 * S, wy - 0.06 * S, wx + 0.28 * S, wy + 0.07 * S, wx + 0.42 * S, wy);
      ctx.stroke();
      ctx.restore();
    }
    burst(d, glints, phase(u, 0.18, 1) * dur, Math.max(S * 3.1, d.W * 0.34), cols, 2, -0.34 * S, 0.22 * S);
    burst(d, dust, phase(u, 0.12, 1) * dur, Math.max(S * 2.4, d.W * 0.26), cols, 0, 0.46 * S, 0.02 * S);
    if (land > 0.02) drawSparkle(ctx, poleX + 0.08 * S, baseY - 0.02 * S, (0.14 + 0.2 * land) * S, land * 2, "#ffe9a0", land * 0.8 * fade);
  }
};

/* ── 7 · Escudo ───────────────────────────────────────────────────────── */

function shieldPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, S: number): void {
  ctx.beginPath();
  ctx.moveTo(cx - 0.62 * S, cy - 0.58 * S);
  ctx.lineTo(cx + 0.62 * S, cy - 0.58 * S);
  ctx.quadraticCurveTo(cx + 0.67 * S, cy - 0.04 * S, cx + 0.5 * S, cy + 0.28 * S);
  ctx.quadraticCurveTo(cx + 0.32 * S, cy + 0.62 * S, cx, cy + 0.86 * S);
  ctx.quadraticCurveTo(cx - 0.32 * S, cy + 0.62 * S, cx - 0.5 * S, cy + 0.28 * S);
  ctx.quadraticCurveTo(cx - 0.67 * S, cy - 0.04 * S, cx - 0.62 * S, cy - 0.58 * S);
  ctx.closePath();
}

/** Escudo que se forma y bloquea un impacto con ondas: riesgo, mitigación, seguridad. */
export const drawShield: EffectDrawFn = (d) => {
  const sparks = makeParticles(d.rng, 18, { angleMin: Math.PI * 0.7, angleMax: Math.PI * 1.3, speedMin: 0.65, speedMax: 1.5, sizeMin: 2.2, sizeMax: 4.6, delayMax: 90, drag: 1.9, gravity: 0.55, lifeMin: 0.4, lifeMax: 0.9, spinMax: 8 });
  const dust = makeParticles(d.rng, 14, { speedMin: 0.3, speedMax: 0.9, sizeMin: 2, sizeMax: 4.2, delayMax: 160, drag: 2, gravity: 0.12, lifeMin: 0.6, lifeMax: 1.15 });
  const cols = ["#9fe8ff", "#ffe08a", mixHex("#9fc3ff", d.accent, 0.35), "#ffffff"];
  if (d.inTail) { drawTailMotes(d, dust, cols, 1.06); drawTailMotes(d, sparks, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#26324a", accent, 0.22), "#0e1420", mixHex("#9fc3ff", accent, 0.35));

  const form = easeOutBack(phase(u, 0, 0.2));
  const brace = phase(u, 0.16, 0.3);
  const recoilK = phase(u, 0.3, 0.62);
  const recoil = recoilK > 0 && recoilK < 1 ? Math.sin(Math.PI * recoilK) * (1 - recoilK * 0.5) * 0.18 * S : 0;
  const fade = 1 - phase(u, 0.9, 1);
  const scale = Math.max(0.25, 0.62 + 0.38 * form);
  const cx = x + recoil;
  const cy = y + 0.02 * S;
  const hx = cx - 0.42 * S;
  const hy = cy - 0.06 * S;
  const hitPulse = u >= 0.3 ? Math.max(0, 1 - phase(u, 0.3, 0.56)) : 0;

  glow(ctx, cx, cy, 1.25 * S, mixHex("#9fc3ff", accent, 0.35), 0.14 + 0.32 * hitPulse + 0.06 * Math.sin(t * 0.004));

  // proyectil entrante
  const proj = phase(u, 0.1, 0.32);
  if (proj > 0 && proj < 1) {
    const px = lerp(cx - 1.6 * S, hx - 0.12 * S, easeInCubic(proj));
    const py = hy + Math.sin(proj * Math.PI) * 0.03 * S;
    for (let i = 1; i <= 3; i++) {
      ctx.save();
      ctx.globalAlpha = clamp01((1 - proj) * 0.55 - i * 0.12);
      ctx.fillStyle = i === 1 ? "#ffb347" : "#ff6b3a";
      ctx.beginPath();
      ctx.arc(px - i * 0.14 * S, py, Math.max(0.6, (0.075 - i * 0.014) * S), 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    glow(ctx, px, py, 0.5 * S, "#ff9a4a", 0.75);
    ctx.save();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.8, 0.065 * S), 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // escudo
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(cx, cy);
  ctx.scale(scale, Math.max(0.25, scale * (1 - 0.04 * brace + 0.05 * hitPulse)));
  ctx.translate(-cx, -cy);
  shieldPath(ctx, cx, cy, S);
  const sg = ctx.createLinearGradient(cx - 0.62 * S, cy - 0.58 * S, cx + 0.62 * S, cy + 0.86 * S);
  sg.addColorStop(0, "#f2f7ff");
  sg.addColorStop(0.38, "#a7b6cf");
  sg.addColorStop(0.72, "#5d6c88");
  sg.addColorStop(1, "#2f3a52");
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.save();
  shieldPath(ctx, cx, cy, S);
  ctx.clip();
  // campo interior con acento
  const field = ctx.createLinearGradient(0, cy - 0.5 * S, 0, cy + 0.8 * S);
  field.addColorStop(0, mixHex("#4f6ea8", accent, 0.25));
  field.addColorStop(1, "#1c2740");
  ctx.fillStyle = field;
  shieldPath(ctx, cx - 0.03 * S, cy + 0.03 * S, S * 0.84);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = Math.max(0.8, 1.4 * k);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 0.56 * S);
  ctx.lineTo(cx, cy + 0.86 * S);
  ctx.stroke();
  // grietas del impacto
  const crack = phase(u, 0.32, 0.72);
  if (crack > 0 && crack < 1) {
    ctx.save();
    ctx.globalAlpha = clamp01((1 - crack) * 0.85);
    ctx.strokeStyle = "#fff6dc";
    ctx.lineWidth = Math.max(0.8, 1.5 * k);
    for (let i = 0; i < 4; i++) {
      const ang = -0.7 + i * 0.52;
      const len = (0.18 + 0.26 * crack) * S * (0.7 + 0.3 * (i % 2));
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(ang) * len, hy + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  // emblema
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(cx, cy + 0.04 * S);
  ctx.rotate(0.12 * hitPulse);
  starPath(ctx, 0, 0, 5, 0.22 * S, 0.095 * S, 0.25);
  const em = ctx.createLinearGradient(0, -0.22 * S, 0, 0.22 * S);
  em.addColorStop(0, "#fff3c4");
  em.addColorStop(1, mixHex("#ffb347", accent, 0.3));
  ctx.fillStyle = em;
  ctx.fill();
  ctx.strokeStyle = "rgba(60,38,10,0.5)";
  ctx.lineWidth = Math.max(0.6, 1 * k);
  ctx.stroke();
  ctx.restore();
  // borde
  shieldPath(ctx, cx, cy, S);
  ctx.strokeStyle = mixHex("#ffe0a0", accent, 0.3);
  ctx.lineWidth = Math.max(1.6, 0.055 * S);
  ctx.stroke();
  ctx.strokeStyle = "rgba(20,26,40,0.55)";
  ctx.lineWidth = Math.max(0.7, 1.1 * k);
  shieldPath(ctx, cx, cy, S * 0.93);
  ctx.stroke();
  ctx.restore();

  if (!d.final) {
    ringAt(d, phase(u, 0.3, 0.58), "#ffe9a8", hx, hy, 1.45 * S, 1.45 * S, 3, 0.85, fade);
    ringAt(d, phase(u, 0.36, 0.68), "#9fe8ff", hx, hy, 1.08 * S, 1.08 * S, 2.4, 0.7, fade);
    ringAt(d, phase(u, 0.44, 0.78), mixHex("#9fc3ff", accent, 0.3), hx, hy, 0.78 * S, 0.78 * S, 2, 0.55, fade);
    const fl = phase(u, 0.3, 0.52);
    if (fl > 0 && fl < 1) {
      drawSparkle(ctx, hx, hy, (0.2 + 0.55 * fl) * S, fl * 2.4, "#ffffff", (1 - fl) * 0.95);
      drawSparkle(ctx, hx + 0.3 * S, hy - 0.28 * S, (0.12 + 0.24 * fl) * S, -fl * 1.9, "#ffe9a8", (1 - fl) * 0.8);
    }
    burst(d, sparks, phase(u, 0.3, 1) * dur, Math.max(S * 3.6, d.W * 0.38), cols, 2, -0.06 * S, -0.36 * S);
    burst(d, dust, phase(u, 0.05, 1) * dur, Math.max(S * 2.4, d.W * 0.28), cols, 0, 0.04 * S, 0);
  }
};

/* ── 8 · Faro ─────────────────────────────────────────────────────────── */

/** Haz de luz que barre desde una torre: visión, dirección, liderazgo, guía. */
export const drawBeacon: EffectDrawFn = (d) => {
  const dust = makeParticles(d.rng, 18, { angleMin: -Math.PI * 0.95, angleMax: -Math.PI * 0.05, speedMin: 0.25, speedMax: 0.75, sizeMin: 1.8, sizeMax: 4, delayMax: 220, drag: 1.6, gravity: -0.05, lifeMin: 0.8, lifeMax: 1.5, spinMax: 5 });
  const sparks = makeParticles(d.rng, 14, { angleMin: Math.PI * 0.75, angleMax: Math.PI * 1.25, speedMin: 0.5, speedMax: 1.3, sizeMin: 2, sizeMax: 4.4, delayMax: 160, drag: 1.8, gravity: 0.2, lifeMin: 0.5, lifeMax: 1.05, spinMax: 6 });
  const cols = ["#fff3c4", "#9fe8ff", mixHex("#ffe08a", d.accent, 0.35), "#ffffff"];
  if (d.inTail) { drawTailMotes(d, dust, cols, 1.06); drawTailMotes(d, sparks, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#16294a", accent, 0.22), "#070d1c", mixHex("#9fe8ff", accent, 0.35));

  const rise = clamp01(easeOutBack(phase(u, 0, 0.22)));
  const sweep = easeInOutCubic(phase(u, 0.14, 0.9));
  const beamRot = -0.55 + sweep * 1.1;
  const fade = 1 - phase(u, 0.9, 1);
  const baseY = y + 0.7 * S;
  const towerTop = lerp(baseY, y - 0.18 * S, rise);
  const lampX = x;
  const lampY = towerTop - 0.24 * S;
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.005 + (d.seed % 7));
  const flareK = phase(u, 0.2, 0.44);
  const flare = flareK > 0 && flareK < 1 ? Math.sin(Math.PI * flareK) : 0;

  // halo y haz doble
  glow(ctx, lampX, lampY, 1.25 * S, mixHex("#fff3c4", accent, 0.25), 0.18 + 0.22 * pulse + 0.3 * flare * fade);
  if (rise > 0.05) {
    ctx.save();
    ctx.globalAlpha = clamp01(rise * fade);
    ctx.translate(lampX, lampY);
    for (const rot of [beamRot, beamRot + Math.PI]) {
      ctx.save();
      ctx.rotate(rot);
      const L = 1.22 * S;
      const half = 0.17;
      const bg = ctx.createLinearGradient(0, 0, L, 0);
      bg.addColorStop(0, "rgba(255,246,214,0.72)");
      bg.addColorStop(0.45, "rgba(255,224,138,0.28)");
      bg.addColorStop(1, "rgba(255,224,138,0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(L, -L * half);
      ctx.lineTo(L, L * half);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(L, -L * half * 0.42);
      ctx.lineTo(L, L * half * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // torre
  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  if (rise > 0.03) {
    const hwBase = 0.34 * S;
    const hwTop = 0.21 * S;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - hwBase, baseY);
    ctx.lineTo(x + hwBase, baseY);
    ctx.lineTo(x + hwTop, towerTop);
    ctx.lineTo(x - hwTop, towerTop);
    ctx.closePath();
    ctx.clip();
    const bands = 4;
    for (let i = 0; i < bands; i++) {
      const y0 = towerTop + ((baseY - towerTop) * i) / bands;
      const y1 = towerTop + ((baseY - towerTop) * (i + 1)) / bands;
      ctx.fillStyle = i % 2 === 0 ? mixHex("#d94a5a", accent, 0.2) : "#f2ead8";
      ctx.fillRect(x - hwBase - 1, y0, hwBase * 2 + 2, y1 - y0 + 1);
    }
    // sombra lateral
    const sh = ctx.createLinearGradient(x - hwBase, 0, x + hwBase, 0);
    sh.addColorStop(0, "rgba(0,0,0,0.32)");
    sh.addColorStop(0.45, "rgba(255,255,255,0.12)");
    sh.addColorStop(1, "rgba(0,0,0,0.4)");
    ctx.fillStyle = sh;
    ctx.fillRect(x - hwBase - 1, towerTop, hwBase * 2 + 2, baseY - towerTop + 1);
    ctx.restore();
    // contorno de la torre
    ctx.strokeStyle = "rgba(15,22,36,0.65)";
    ctx.lineWidth = Math.max(0.8, 1.3 * k);
    ctx.beginPath();
    ctx.moveTo(x - hwBase, baseY);
    ctx.lineTo(x - hwTop, towerTop);
    ctx.moveTo(x + hwBase, baseY);
    ctx.lineTo(x + hwTop, towerTop);
    ctx.stroke();
    // galería y linterna
    rr(ctx, x - 0.27 * S, towerTop - 0.05 * S, 0.54 * S, 0.09 * S, 0.035 * S);
    ctx.fillStyle = "#39465e";
    ctx.fill();
    rr(ctx, lampX - 0.16 * S, towerTop - 0.3 * S, 0.32 * S, 0.26 * S, 0.04 * S);
    const lg = ctx.createLinearGradient(0, towerTop - 0.3 * S, 0, towerTop - 0.04 * S);
    lg.addColorStop(0, "#fffbdc");
    lg.addColorStop(0.5, mixHex("#ffd24a", accent, 0.2));
    lg.addColorStop(1, "#c9862a");
    ctx.fillStyle = lg;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,26,40,0.6)";
    ctx.lineWidth = Math.max(0.7, 1.2 * k);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lampX, towerTop - 0.3 * S, pos(0.19 * S), Math.PI, TAU);
    ctx.closePath();
    ctx.fillStyle = "#2a3448";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(lampX, towerTop - 0.49 * S);
    ctx.lineTo(lampX, towerTop - 0.58 * S);
    ctx.strokeStyle = "#9fb0cc";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lampX, towerTop - 0.58 * S, Math.max(0.6, 0.035 * S), 0, TAU);
    ctx.fillStyle = "#ffe08a";
    ctx.fill();
  }
  // olas
  ctx.strokeStyle = mixHex("#6fb8e8", accent, 0.3);
  ctx.lineWidth = Math.max(0.9, 1.5 * k);
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const wy = baseY + (0.06 + i * 0.07) * S;
    const amp = (0.028 + i * 0.008) * S;
    ctx.globalAlpha = clamp01(fade * (0.55 - i * 0.12));
    ctx.beginPath();
    for (let j = 0; j <= 12; j++) {
      const f = j / 12;
      const wx = x - 1.05 * S + f * 2.1 * S;
      const yy = wy + Math.sin(f * 12 + t * 0.004 + i * 1.7) * amp;
      if (j === 0) ctx.moveTo(wx, yy);
      else ctx.lineTo(wx, yy);
    }
    ctx.stroke();
  }
  ctx.restore();

  if (!d.final) {
    ringAt(d, phase(u, 0.2, 0.5), "#fff3c4", lampX, lampY, 1.25 * S, 0.62 * S, 2.6, 0.6, fade);
    ringAt(d, phase(u, 0.3, 0.62), "#9fe8ff", lampX, lampY, 0.95 * S, 0.48 * S, 2, 0.45, fade);
    const st = phase(u, 0.18, 0.44);
    if (st > 0 && st < 1) drawSparkle(ctx, lampX, lampY, (0.18 + 0.42 * st) * S, st * 2.2, "#ffffff", (1 - st) * 0.9 * fade);
    burst(d, dust, phase(u, 0.04, 1) * dur, Math.max(S * 2.8, d.W * 0.3), cols, 2, -0.3 * S, 0);
    burst(d, sparks, phase(u, 0.16, 1) * dur, Math.max(S * 2.6, d.W * 0.28), cols, 0, 0.05 * S, 0);
  }
};

/* ── 9 · Puente ───────────────────────────────────────────────────────── */

/** Tablones y arcos que se despliegan y conectan dos orillas: alianza, integración, dependencia. */
export const drawBridge: EffectDrawFn = (d) => {
  const sparks = makeParticles(d.rng, 18, { angleMin: -Math.PI * 0.9, angleMax: -Math.PI * 0.1, speedMin: 0.4, speedMax: 1.05, sizeMin: 2, sizeMax: 4.4, delayMax: 200, drag: 1.9, gravity: 0.2, lifeMin: 0.6, lifeMax: 1.2, spinMax: 6 });
  const dust = makeParticles(d.rng, 14, { speedMin: 0.3, speedMax: 0.85, sizeMin: 2, sizeMax: 4, delayMax: 160, drag: 2.1, gravity: 0.12, lifeMin: 0.55, lifeMax: 1.05 });
  const cols = ["#ffd27a", "#8fd3ff", mixHex("#ffb347", d.accent, 0.3), "#fff6dc"];
  if (d.inTail) { drawTailMotes(d, sparks, cols, 1.06); drawTailMotes(d, dust, cols, 1.22); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#23425a", accent, 0.22), "#0f1a24", mixHex("#ffd27a", accent, 0.34));

  const banksK = phase(u, 0, 0.2);
  const banks = easeOutCubic(banksK);
  const fade = 1 - phase(u, 0.92, 1);
  const deckY = y + 0.06 * S;
  const baseY = y + 0.74 * S;
  const plankW = 0.17 * S;
  const plankH = 0.1 * S;
  const step = 0.205 * S;
  const order = [0, 6, 1, 5, 2, 4, 3] as const;
  const landK = phase(u, 0.54, 0.8);
  const land = landK > 0 && landK < 1 ? Math.sin(Math.PI * landK) : 0;
  const railK = easeOutCubic(phase(u, 0.56, 0.8));

  glow(ctx, x, deckY - 0.04 * S, 1.3 * S, mixHex("#ffd27a", accent, 0.3), 0.12 + 0.34 * land + 0.05 * Math.sin(t * 0.004));

  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  // agua entre orillas
  ctx.strokeStyle = mixHex("#6fb8e8", accent, 0.3);
  ctx.lineWidth = Math.max(0.9, 1.5 * k);
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const wy = y + (0.54 + i * 0.075) * S;
    const amp = (0.024 + i * 0.007) * S;
    ctx.globalAlpha = clamp01(fade * (0.55 - i * 0.12));
    ctx.beginPath();
    for (let j = 0; j <= 14; j++) {
      const f = j / 14;
      const wx = x - 0.74 * S + f * 1.48 * S;
      const yy = wy + Math.sin(f * 13 + t * 0.004 + i * 1.9) * amp;
      if (j === 0) ctx.moveTo(wx, yy);
      else ctx.lineTo(wx, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = clamp01(fade);

  // orillas
  ctx.save();
  ctx.translate(0, (1 - banks) * 0.26 * S);
  ctx.globalAlpha = clamp01(fade * (0.15 + 0.85 * banks));
  for (const sgn of [-1, 1]) {
    ctx.save();
    ctx.scale(sgn, 1);
    ctx.beginPath();
    ctx.moveTo(x + 0.7 * S, deckY + 0.02 * S);
    ctx.quadraticCurveTo(x + 0.82 * S, deckY - 0.02 * S, x + 0.92 * S, deckY - 0.04 * S);
    ctx.lineTo(x + 1.22 * S, deckY - 0.02 * S);
    ctx.lineTo(x + 1.22 * S, baseY + 0.06 * S);
    ctx.lineTo(x + 0.62 * S, baseY + 0.06 * S);
    ctx.quadraticCurveTo(x + 0.68 * S, deckY + 0.32 * S, x + 0.7 * S, deckY + 0.02 * S);
    ctx.closePath();
    const bg = ctx.createLinearGradient(x + 0.66 * S, deckY, x + 1.1 * S, baseY);
    bg.addColorStop(0, mixHex("#4a7d5e", accent, 0.18));
    bg.addColorStop(0.55, "#2c5440");
    bg.addColorStop(1, "#16301f");
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = Math.max(0.8, 1.3 * k);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // arco de piedra
  const archA = phase(u, 0.28, 0.62);
  if (archA > 0.01) {
    ctx.save();
    ctx.globalAlpha = clamp01(fade * archA * 0.9);
    const ax0 = x - 0.7 * S;
    const ax1 = x + 0.7 * S;
    const ay = deckY + 0.14 * S;
    const cyc = deckY - 0.4 * S;
    ctx.strokeStyle = mixHex("#c9d3e2", accent, 0.22);
    ctx.lineWidth = Math.max(1.6, 0.075 * S);
    ctx.beginPath();
    ctx.moveTo(ax0, ay);
    ctx.quadraticCurveTo(x, cyc, ax1, ay);
    ctx.stroke();
    ctx.strokeStyle = "rgba(20,30,44,0.5)";
    ctx.lineWidth = Math.max(0.8, 0.022 * S);
    ctx.beginPath();
    ctx.moveTo(ax0 + 0.02 * S, ay + 0.03 * S);
    ctx.quadraticCurveTo(x, cyc + 0.06 * S, ax1 - 0.02 * S, ay + 0.03 * S);
    ctx.stroke();
    // tirantes
    ctx.strokeStyle = "rgba(255,224,138,0.55)";
    ctx.lineWidth = Math.max(0.8, 1.3 * k);
    for (const sgn of [-1, 1]) {
      const sx = x + sgn * 0.36 * S;
      const archY = deckY - 0.07 * S;
      ctx.beginPath();
      ctx.moveTo(sx, archY);
      ctx.lineTo(sx, deckY + 0.02 * S);
      ctx.stroke();
    }
    ctx.restore();
  }

  // tablones que se despliegan de fuera hacia el centro
  for (let j = 0; j < 7; j++) {
    const idx = order[j];
    const kk = easeOutBack(phase(u, 0.2 + j * 0.045, 0.34 + j * 0.045));
    if (kk <= 0.02) continue;
    const targetX = x + (idx - 3) * step;
    const side = idx < 3 ? -1 : idx > 3 ? 1 : 0;
    const settle = Math.min(1, kk);
    const px = targetX + side * (1 - settle) * 0.3 * S;
    const py = deckY - (1 - settle) * 0.14 * S;
    ctx.save();
    ctx.globalAlpha = clamp01(fade * Math.min(1, kk * 1.6));
    rr(ctx, px - plankW * 0.5, py - plankH * 0.5, plankW, plankH, 0.028 * S);
    const wg = ctx.createLinearGradient(px - plankW * 0.5, py - plankH * 0.5, px + plankW * 0.5, py + plankH * 0.5);
    wg.addColorStop(0, mixHex("#e6b883", accent, 0.22));
    wg.addColorStop(0.55, "#b07a44");
    wg.addColorStop(1, "#7a4f26");
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = "rgba(40,24,10,0.6)";
    ctx.lineWidth = Math.max(0.7, 1.1 * k);
    ctx.stroke();
    rr(ctx, px - plankW * 0.34, py - plankH * 0.32, plankW * 0.68, Math.max(0.5, 0.02 * S), 0.01 * S);
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fill();
    ctx.restore();
  }

  // barandilla tras conectar
  if (railK > 0.02) {
    ctx.save();
    ctx.globalAlpha = clamp01(fade * railK * 0.9);
    ctx.strokeStyle = mixHex("#ffe08a", accent, 0.3);
    ctx.lineWidth = Math.max(1, 1.8 * k);
    ctx.lineCap = "round";
    const topRailY = deckY - plankH * 0.5 - 0.2 * S * railK;
    ctx.beginPath();
    ctx.moveTo(x - 0.52 * S, topRailY);
    ctx.lineTo(x + 0.52 * S, topRailY);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.7, 1.2 * k);
    for (let i = 0; i < 5; i++) {
      const px = x + (i - 2) * 0.26 * S;
      ctx.beginPath();
      ctx.moveTo(px, deckY - plankH * 0.5);
      ctx.lineTo(px, topRailY);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  if (!d.final) {
    ringAt(d, phase(u, 0.54, 0.82), "#ffe9a8", x, deckY, 1.3 * S, 0.52 * S, 2.8, 0.8, fade);
    ringAt(d, phase(u, 0.6, 0.88), "#8fd3ff", x, deckY, 0.95 * S, 0.36 * S, 2.1, 0.55, fade);
    if (land > 0.02) {
      drawSparkle(ctx, x, deckY - 0.04 * S, (0.16 + 0.42 * land) * S, land * 2.2, "#fff6dc", land * 0.95 * fade);
      drawSparkle(ctx, x - 0.7 * S, deckY, (0.1 + 0.2 * land) * S, -land * 1.8, "#ffe9a0", land * 0.8 * fade);
      drawSparkle(ctx, x + 0.7 * S, deckY, (0.1 + 0.2 * land) * S, land * 1.8, "#ffe9a0", land * 0.8 * fade);
    }
    burst(d, sparks, phase(u, 0.3, 1) * dur, Math.max(S * 3.1, d.W * 0.34), cols, 2, 0.02 * S, 0);
    burst(d, dust, phase(u, 0.08, 1) * dur, Math.max(S * 2.4, d.W * 0.28), cols, 0, 0.08 * S, 0);
  }
};

/* ── 10 · Reloj de arena ──────────────────────────────────────────────── */

/** Arena que cae y reloj que se da la vuelta: plazo, urgencia, tiempo, deadline. */
export const drawHourglass: EffectDrawFn = (d) => {
  const sand = makeParticles(d.rng, 16, { angleMin: Math.PI * 0.42, angleMax: Math.PI * 0.58, speedMin: 0.3, speedMax: 0.85, sizeMin: 1.4, sizeMax: 3, delayMax: 200, drag: 1.2, gravity: 0.9, lifeMin: 0.45, lifeMax: 0.95 });
  const glints = makeParticles(d.rng, 14, { speedMin: 0.3, speedMax: 0.9, sizeMin: 2, sizeMax: 4.2, delayMax: 220, drag: 2, gravity: 0.05, lifeMin: 0.6, lifeMax: 1.2, spinMax: 6 });
  const cols = ["#ffd27a", "#ffe08a", mixHex("#d9a441", d.accent, 0.35), "#fff6dc"];
  if (d.inTail) { drawTailMotes(d, glints, cols, 1.06); drawTailMotes(d, sand, cols, 1.2); return; }
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#3a2f52", accent, 0.22), "#151020", mixHex("#ffd27a", accent, 0.35));

  const drop = easeOutBack(phase(u, 0, 0.2));
  const flow = phase(u, 0.06, 0.62);
  const sandE = easeInOutQuad(flow);
  const flipK = easeInOutCubic(phase(u, 0.62, 0.86));
  const flip = flipK * Math.PI;
  const landK = phase(u, 0.84, 1);
  const bounce = landK > 0 && landK < 1 ? Math.sin(Math.PI * landK) * 0.05 * S * (1 - landK) : 0;
  const fade = 1 - phase(u, 0.92, 1);
  const scale = Math.max(0.25, 0.72 + 0.28 * drop);
  const pulse = 0.5 + 0.5 * Math.sin(t * 0.004 + (d.seed % 7));

  glow(ctx, x, y, 1.3 * S, mixHex("#ffd27a", accent, 0.3), 0.12 + 0.08 * pulse + 0.28 * (landK > 0 && landK < 1 ? Math.sin(Math.PI * landK) : 0));

  ctx.save();
  ctx.globalAlpha = clamp01(fade);
  ctx.translate(x, y + bounce);
  ctx.rotate(flip);
  ctx.scale(scale, scale);

  const woodTop = mixHex("#ffe0a0", accent, 0.2);
  const woodMid = mixHex("#c98a3a", accent, 0.18);
  const woodBot = "#6b4318";

  // varillas
  ctx.strokeStyle = mixHex("#d9a441", accent, 0.25);
  ctx.lineWidth = Math.max(1.1, 0.045 * S);
  ctx.lineCap = "round";
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sgn * 0.45 * S, -0.66 * S);
    ctx.lineTo(sgn * 0.45 * S, 0.66 * S);
    ctx.stroke();
  }

  // vidrio (dos bulbos)
  const drawGlass = (): void => {
    ctx.beginPath();
    ctx.moveTo(-0.36 * S, -0.66 * S);
    ctx.quadraticCurveTo(-0.38 * S, -0.14 * S, -0.075 * S, 0);
    ctx.lineTo(0.075 * S, 0);
    ctx.quadraticCurveTo(0.38 * S, -0.14 * S, 0.36 * S, -0.66 * S);
    ctx.closePath();
    ctx.moveTo(-0.36 * S, 0.52 * S);
    ctx.quadraticCurveTo(-0.38 * S, 0.14 * S, -0.075 * S, 0);
    ctx.lineTo(0.075 * S, 0);
    ctx.quadraticCurveTo(0.38 * S, 0.14 * S, 0.36 * S, 0.52 * S);
    ctx.closePath();
  };
  drawGlass();
  ctx.fillStyle = "rgba(190,225,255,0.13)";
  ctx.fill();

  // arena superior (se vacía)
  if (sandE < 0.985) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-0.36 * S, -0.66 * S);
    ctx.quadraticCurveTo(-0.38 * S, -0.14 * S, -0.075 * S, 0);
    ctx.lineTo(0.075 * S, 0);
    ctx.quadraticCurveTo(0.38 * S, -0.14 * S, 0.36 * S, -0.66 * S);
    ctx.closePath();
    ctx.clip();
    const level = lerp(-0.6 * S, -0.03 * S, sandE);
    const sg = ctx.createLinearGradient(0, level, 0, 0);
    sg.addColorStop(0, "#ffe9a8");
    sg.addColorStop(0.55, "#f0b24a");
    sg.addColorStop(1, "#b9772a");
    ctx.fillStyle = sg;
    ctx.fillRect(-0.4 * S, level, 0.8 * S, Math.max(0.01, -level + 0.02 * S));
    ctx.beginPath();
    ctx.ellipse(0, level, pos(0.3 * S - 0.05 * S * sandE), Math.max(0.4, 0.03 * S), 0, 0, TAU);
    ctx.fillStyle = "rgba(255,246,220,0.5)";
    ctx.fill();
    ctx.restore();
  }

  // arena inferior (se acumula)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-0.36 * S, 0.52 * S);
  ctx.quadraticCurveTo(-0.38 * S, 0.14 * S, -0.075 * S, 0);
  ctx.lineTo(0.075 * S, 0);
  ctx.quadraticCurveTo(0.38 * S, 0.14 * S, 0.36 * S, 0.52 * S);
  ctx.closePath();
  ctx.clip();
  const pile = lerp(0.5 * S, 0.12 * S, sandE);
  const pg = ctx.createLinearGradient(0, pile, 0, 0.5 * S);
  pg.addColorStop(0, "#ffe9a8");
  pg.addColorStop(0.5, "#f0b24a");
  pg.addColorStop(1, "#a86a24");
  ctx.fillStyle = pg;
  ctx.fillRect(-0.4 * S, pile, 0.8 * S, 0.52 * S - pile);
  ctx.beginPath();
  ctx.ellipse(0, pile, pos(0.16 * S), Math.max(0.4, 0.05 * S), 0, Math.PI, TAU);
  ctx.fillStyle = "#ffe9a8";
  ctx.fill();
  ctx.restore();

  // hilo de arena
  if (flow > 0.02 && flow < 0.99 && flipK < 0.3) {
    const a = clamp01(Math.sin(Math.PI * flow) * 1.4 + 0.25) * (1 - phase(flipK, 0, 0.3));
    ctx.save();
    ctx.globalAlpha = clamp01(a);
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = Math.max(1, 0.034 * S);
    ctx.beginPath();
    ctx.moveTo(0, 0.01 * S);
    ctx.lineTo(0, lerp(0.08 * S, pile, 0.6));
    ctx.stroke();
    glow(ctx, 0, 0.02 * S, 0.22 * S, "#ffe9a8", 0.5 * a);
    ctx.restore();
  }

  // contorno del vidrio y brillos
  drawGlass();
  ctx.strokeStyle = "rgba(207,228,255,0.6)";
  ctx.lineWidth = Math.max(1.1, 1.6 * k);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = Math.max(1, 1.7 * k);
  ctx.beginPath();
  ctx.moveTo(-0.28 * S, -0.56 * S);
  ctx.quadraticCurveTo(-0.3 * S, -0.28 * S, -0.17 * S, -0.13 * S);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.28 * S, 0.44 * S);
  ctx.quadraticCurveTo(-0.3 * S, 0.3 * S, -0.2 * S, 0.19 * S);
  ctx.stroke();

  // tapas
  for (const capY of [-0.8 * S, 0.66 * S]) {
    rr(ctx, -0.52 * S, capY, 1.04 * S, 0.14 * S, 0.05 * S);
    const cg = ctx.createLinearGradient(0, capY, 0, capY + 0.14 * S);
    cg.addColorStop(0, woodTop);
    cg.addColorStop(0.5, woodMid);
    cg.addColorStop(1, woodBot);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = "rgba(40,24,10,0.6)";
    ctx.lineWidth = Math.max(0.8, 1.3 * k);
    ctx.stroke();
  }
  // remates de las tapas
  for (const ky of [-0.8 * S, 0.8 * S]) {
    ctx.beginPath();
    ctx.arc(0, ky, Math.max(0.6, 0.045 * S), 0, TAU);
    ctx.fillStyle = "#ffe08a";
    ctx.fill();
  }
  ctx.restore();

  if (!d.final) {
    ringAt(d, phase(u, 0.84, 1), "#ffe9a8", x, y + 0.18 * S, 1.2 * S, 0.5 * S, 2.6, 0.75, fade);
    ringAt(d, phase(u, 0.88, 1), mixHex("#ffd27a", accent, 0.3), x, y, 1.0 * S, 1.0 * S, 2, 0.45, fade);
    if (flipK < 0.3) {
      burst(d, sand, phase(u, 0.06, 0.86) * dur, Math.max(S * 1.5, d.W * 0.2), cols, 0, 0.14 * S, 0);
      burst(d, glints, phase(u, 0.03, 0.9) * dur, Math.max(S * 2.8, d.W * 0.3), cols, 2, 0, 0);
    }
    const fl = phase(u, 0.84, 1);
    if (fl > 0 && fl < 1) {
      drawSparkle(ctx, x + 0.56 * S, y - 0.5 * S, (0.12 + 0.26 * fl) * S, fl * 2.1, "#fff6dc", (1 - fl) * 0.9);
      drawSparkle(ctx, x - 0.56 * S, y + 0.42 * S, (0.1 + 0.2 * fl) * S, -fl * 1.7, "#ffe9a0", (1 - fl) * 0.8);
    }
  }
};
