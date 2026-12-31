/**
 * Efectos de fiesta (3): dado 3D (dice), máquina de escribir (typewriter) y
 * pastel de cumpleaños (cake). Coreografía procedural (~1800 ms): placa opaca
 * con el objeto (u≈0), anticipación (0–0.2), acción (0.2–0.55), impacto
 * (0.55–0.8), asentamiento (0.8–1) y cola residual de motas. Funciones puras,
 * sin estado de módulo; el RNG solo se consume al construir las partículas.
 */
import {
  TAU, clamp01, lerp, phase, easeOutQuad, easeOutCubic, easeOutBack, easeOutBounce, spring, wobble,
  makeParticles, particleAt, type EffectParticle,
} from "../effectMotion";
import {
  rr, glow, starPath, drawSparkle, mixHex, drawTailMotes, type EffectDrawCtx, type EffectDrawFn,
} from "../effectKit";

/** Escala geométrica común: pods pequeños (~0.65) y tarjetas grandes (~1.7). */
const kOf = (d: EffectDrawCtx): number => Math.max(0.45, Math.min(1.7, Math.min(d.W / 240, d.H / 120)));
const durOf = (d: EffectDrawCtx): number => (Number.isFinite(d.durationMs) && d.durationMs > 0 ? d.durationMs : 1800);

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

/** Onda elíptica de impacto (k 0..1): se expande y se desvanece. */
function ring(d: EffectDrawCtx, k: number, col: string, rx: number, ry: number, lw = 3, a = 0.7): void {
  if (!(k > 0 && k < 1)) return;
  const { ctx } = d;
  const e = easeOutCubic(k);
  const r = Math.max(0.01, rx * (0.25 + 0.75 * e));
  ctx.save();
  ctx.globalAlpha = clamp01((1 - k) * a);
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(0.5, lw * (1 - k * 0.65) * kOf(d));
  ctx.beginPath();
  ctx.ellipse(d.x, d.y, r, Math.max(0.01, r * (ry / Math.max(0.01, rx))), 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Lote de partículas radiales: mode 0 mota con halo, 1 confeti giratorio, 2 destello. */
function burst(d: EffectDrawCtx, ps: readonly EffectParticle[], ageMs: number, dist: number, cols: readonly string[], mode: 0 | 1 | 2 = 0, oy = 0): void {
  if (!Number.isFinite(ageMs) || ageMs <= 0) return;
  const { ctx, x, y } = d;
  const k = kOf(d);
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const s = particleAt(p, ageMs, dist);
    if (!s || s.alpha <= 0.012) continue;
    const col = cols[(p.variant + i) % cols.length] || d.accent;
    const px = x + s.x;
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

/* ── Dado ─────────────────────────────────────────────────────────────── */

const PIPS: readonly (readonly [number, number][])[] = [
  [],
  [[0, 0]],
  [[-0.5, -0.5], [0.5, 0.5]],
  [[-0.55, -0.55], [0, 0], [0.55, 0.55]],
  [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
  [[-0.52, -0.52], [0.52, -0.52], [0, 0], [-0.52, 0.52], [0.52, 0.52]],
  [[-0.5, -0.6], [0.5, -0.6], [-0.5, 0], [0.5, 0], [-0.5, 0.6], [0.5, 0.6]],
];

/** Puntos de una cara (base ax,ay / bx,by); `sweep` los enciende en secuencia y `dim` los atempera. */
function facePips(ctx: CanvasRenderingContext2D, cx: number, cy: number, ax: number, ay: number, bx: number, by: number, rx: number, ry: number, val: number, sweep: number, dim: number, hi: string): void {
  const pts = PIPS[val] || PIPS[1];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const px = cx + pts[i][0] * ax + pts[i][1] * bx;
    const py = cy + pts[i][0] * ay + pts[i][1] * by;
    const lit = clamp01(sweep * (n + 0.6) - i) * dim;
    if (lit > 0.02) glow(ctx, px, py, Math.max(2, rx * 3.1), "#ffcf4d", lit * 0.8);
    ctx.beginPath();
    ctx.ellipse(px, py, Math.max(0.3, rx), Math.max(0.2, ry), 0, 0, TAU);
    ctx.fillStyle = lit > 0.01 ? mixHex(hi, "#ff9a1a", lit) : hi;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px - rx * 0.3, py - ry * 0.34, Math.max(0.2, rx * 0.32), Math.max(0.14, ry * 0.3), 0, 0, TAU);
    ctx.fillStyle = lit > 0.45 ? "#fff3cf" : "rgba(255,255,255,0.3)";
    ctx.fill();
  }
}

/** Dado 3D (arriba 5, izquierda 4, derecha 3): se eleva temblando, salta con 2 vueltas, rebota y asienta. */
export const drawDice: EffectDrawFn = (d) => {
  const dust = makeParticles(d.rng, 16, { speedMin: 0.5, speedMax: 1.25, sizeMin: 2.6, sizeMax: 5.4, delayMax: 130, drag: 2.6, gravity: 0.34, lifeMin: 0.5, lifeMax: 0.95 });
  const sparks = makeParticles(d.rng, 10, { speedMin: 0.75, speedMax: 1.45, sizeMin: 2.2, sizeMax: 4.6, delayMax: 220, drag: 2, gravity: 0.1, lifeMin: 0.45, lifeMax: 0.9, spinMax: 6 });
  const cols = [mixHex("#ffe08a", d.accent, 0.3), "#fff6dc", d.accent];
  if (d.inTail) { drawTailMotes(d, dust, cols, 1.06); drawTailMotes(d, sparks, cols, 1.22); return; }
  /* En reposo final el dado ya se desvaneció: no debe volver a pintarse sobre el nodo. */
  if (d.final) return;
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 33 * k;
  plate(d, mixHex("#3b2d72", accent, 0.25), mixHex("#191233", accent, 0.1), mixHex("#ffe08a", accent, 0.35));

  const uA = phase(u, 0, 0.2);
  const ub = phase(u, 0.2, 0.52);
  const vb = phase(u, 0.52, 0.86);
  const Hj = d.H * 0.3;
  const Hb = Hj * 0.38;
  const hMain = (v: number): number => 4 * Hj * v * (1 - v) + Hb * v * v;
  const hBnc = (v: number): number => Hb * (1 - easeOutBounce(v));
  const hAt = (uu: number): number => {
    const lift = 0.1 * S * easeOutQuad(phase(uu, 0, 0.2)) * (1 - phase(uu, 0.2, 0.36));
    return lift + (uu < 0.2 ? 0 : uu < 0.52 ? hMain(phase(uu, 0.2, 0.52)) : hBnc(phase(uu, 0.52, 0.86)));
  };
  const hNow = hAt(u);
  const u0 = Math.max(0, u - 0.015);
  const u1 = Math.min(1, u + 0.015);
  const dh = (hAt(u1) - hAt(u0)) / Math.max(0.001, u1 - u0);
  const st = u >= 0.2 && u < 0.52 ? clamp01(Math.abs(dh) / (Hj * 2.2)) : 0;
  const sq = vb > 0 && vb < 1 ? (1 - phase(vb, 0.86, 1)) * (1 - clamp01(hBnc(vb) / (Hb * 0.3))) : 0;
  const crouch = u < 0.2 ? easeOutQuad(uA) : 0;
  const sx = Math.max(0.4, 1 + 0.07 * crouch - 0.08 * st + 0.17 * sq);
  const sy = Math.max(0.4, 1 - 0.11 * crouch + 0.13 * st - 0.2 * sq);
  const secA = (uA * 0.2 * dur) / 1000;
  const secB = (vb * 0.34 * dur) / 1000;
  const shakeX = u < 0.2 ? wobble(secA, 9, 2.6) * 0.1 * S * (1 - uA) : 0;
  const dx = Math.sin(Math.PI * ub) * 0.07 * d.W;
  const rot =
    TAU * 2 * easeOutQuad(ub) +
    (u < 0.2 ? wobble(secA, 6.5, 2.2) * 0.2 * (1 - uA) : wobble(secB, 5.5, 3.2) * 0.15 * (1 - phase(u, 0.8, 1)));
  const floatY = u >= 1 ? Math.sin(t * 0.0016 + (d.seed % 7)) * 0.02 * S : 0;
  const cx = x + dx + shakeX;
  const cy = y - hNow + floatY;

  // sombra en el suelo y resplandor
  const gy = y + 0.96 * S + 2 * k;
  const hf = clamp01(hNow / (Hj + Hb + 0.01));
  ctx.save();
  ctx.globalAlpha = clamp01(0.42 * (1 - 0.62 * hf));
  ctx.fillStyle = "#0a0616";
  ctx.beginPath();
  ctx.ellipse(x + dx * 0.7, gy, Math.max(0.5, 0.95 * S * (1 - 0.42 * hf)), Math.max(0.3, 0.33 * S * (1 - 0.42 * hf)), 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  const puls = u < 0.2 ? uA * uA : 1 - phase(u, 0.2, 0.55);
  glow(ctx, cx, cy, 2.5 * S, mixHex("#ffd24a", accent, 0.4), 0.07 + 0.4 * puls + 0.32 * vb * (1 - vb));

  // cubo
  const cT = mixHex("#fffaf0", accent, 0.14);
  const cT2 = mixHex("#ffe6bd", accent, 0.22);
  const cL = mixHex("#efd7b2", accent, 0.24);
  const cL2 = mixHex("#d3b287", accent, 0.3);
  const cR = mixHex("#b9936a", accent, 0.3);
  const cR2 = mixHex("#8a6845", accent, 0.36);
  const edge = "rgba(48,28,14,0.62)";
  const lw = Math.max(1, 1.5 * k);
  const sweep = phase(u, 0.58, 0.86);
  const dim = 1 - 0.75 * phase(u, 0.86, 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  let g = ctx.createLinearGradient(-0.92 * S, -0.47 * S, 0, 0.93 * S);
  g.addColorStop(0, cL);
  g.addColorStop(1, cL2);
  ctx.beginPath();
  ctx.moveTo(-0.92 * S, -0.47 * S);
  ctx.lineTo(0, -0.01 * S);
  ctx.lineTo(0, 0.93 * S);
  ctx.lineTo(-0.92 * S, 0.47 * S);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = lw;
  ctx.stroke();
  g = ctx.createLinearGradient(0.92 * S, -0.47 * S, 0, 0.93 * S);
  g.addColorStop(0, cR);
  g.addColorStop(1, cR2);
  ctx.beginPath();
  ctx.moveTo(0, -0.01 * S);
  ctx.lineTo(0.92 * S, -0.47 * S);
  ctx.lineTo(0.92 * S, 0.47 * S);
  ctx.lineTo(0, 0.93 * S);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.stroke();
  g = ctx.createLinearGradient(0, -0.93 * S, 0, -0.01 * S);
  g.addColorStop(0, cT);
  g.addColorStop(1, cT2);
  ctx.beginPath();
  ctx.moveTo(0, -0.93 * S);
  ctx.lineTo(0.92 * S, -0.47 * S);
  ctx.lineTo(0, -0.01 * S);
  ctx.lineTo(-0.92 * S, -0.47 * S);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.stroke();
  facePips(ctx, -0.46 * S, 0.23 * S, 0.46 * S, 0.23 * S, 0, 0.47 * S, 0.105 * S, 0.155 * S, 4, sweep, dim, "#2b1a10");
  facePips(ctx, 0.46 * S, 0.23 * S, 0.46 * S, -0.23 * S, 0, 0.47 * S, 0.105 * S, 0.155 * S, 3, sweep, dim, "#2b1a10");
  facePips(ctx, 0, -0.47 * S, 0.92 * S, 0, 0, 0.46 * S, 0.155 * S, 0.095 * S, 5, sweep, dim, "#2b1a10");
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = Math.max(0.8, 1.7 * k);
  ctx.beginPath();
  ctx.moveTo(-0.68 * S, -0.47 * S);
  ctx.lineTo(-0.08 * S, -0.77 * S);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = Math.max(0.6, 1.2 * k);
  ctx.beginPath();
  ctx.moveTo(0.82 * S, -0.3 * S);
  ctx.lineTo(0.82 * S, 0.24 * S);
  ctx.stroke();
  ctx.restore();

  if (!d.final) {
    ring(d, phase(u, 0.52, 0.86), "#ffe9a8", 1.55 * S, 0.62 * S, 3.2, 0.75);
    ring(d, phase(u, 0.64, 0.92), mixHex("#ffd24a", accent, 0.45), S, 0.4 * S, 2.2, 0.55);
    burst(d, dust, phase(u, 0.5, 1) * dur, Math.max(S * 2.6, d.W * 0.34), cols, 0, 0.86 * S);
    burst(d, sparks, phase(u, 0.56, 1) * dur, Math.max(S * 2.2, d.W * 0.3), cols, 2, 0);
    const kk = phase(u, 0.14, 0.42);
    if (kk > 0 && kk < 1) {
      drawSparkle(ctx, x - 0.75 * S, y - hNow - 0.85 * S, (0.45 + 0.5 * kk) * S, 0.6 + kk * 2.2, "#fff3c4", (1 - kk) * 0.95);
      drawSparkle(ctx, x + 0.85 * S, y - hNow + 0.15 * S, (0.35 + 0.45 * kk) * S, -0.4 - kk * 1.8, accent, (1 - kk) * 0.7);
    }
  }
};

/* ── Máquina de escribir ──────────────────────────────────────────────── */

const ROWS: readonly (readonly [string, number, number])[] = [
  ["QWERT", 0.3, 0.5],
  ["ASDFGH", 0.5, 0.74],
  ["ZXCVB", 0.7, 0.56],
];
const WORDS: readonly (readonly number[])[] = [
  [0.36, 0.26, 0.3],
  [0.5, 0.24],
  [0.28, 0.38, 0.22],
  [0.44, 0.2],
];
const HIT_KEY: readonly number[] = [2, 6, 13, 9];

/** Máquina de escribir vintage: carro que se desliza, 4 pulsaciones (tecla + brazo + tinta) y líneas que crecen. */
export const drawTypewriter: EffectDrawFn = (d) => {
  const ink = makeParticles(d.rng, 18, { speedMin: 0.45, speedMax: 1.1, sizeMin: 2.2, sizeMax: 4.8, delayMax: 150, drag: 2.5, gravity: 0.22 });
  const sparks = makeParticles(d.rng, 10, { speedMin: 0.7, speedMax: 1.35, sizeMin: 2, sizeMax: 4.2, delayMax: 200, drag: 2.2, gravity: 0.12, spinMax: 5 });
  const cols = [mixHex("#ffe08a", d.accent, 0.3), "#fff6dc", mixHex("#9fb4ff", d.accent, 0.3)];
  if (d.inTail) { drawTailMotes(d, ink, cols, 1.06); drawTailMotes(d, sparks, cols, 1.2); return; }
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 30 * k;
  plate(d, mixHex("#3c4a78", accent, 0.25), mixHex("#161d36", accent, 0.12), mixHex("#ffe9b8", accent, 0.3));

  const S0 = 0.24;
  const DS = 0.105;
  const PW = 0.085;
  const rollerY = -0.04 * S;
  const ant = phase(u, 0, 0.2);
  const secA = (ant * 0.2 * dur) / 1000;
  let car = lerp(0.3, 0.05, easeOutCubic(ant)) + wobble(secA, 8, 3) * 0.025 * (1 - ant);
  let jolt = 0;
  const press = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const kk = phase(u, S0 + i * DS, S0 + i * DS + PW);
    press[i] = Math.sin(Math.PI * kk);
    jolt += press[i];
    car += 0.105 * easeOutCubic(kk);
  }
  const ret = phase(u, 0.78, 1);
  const secR = (ret * 0.22 * dur) / 1000;
  car = lerp(car, 0, easeOutCubic(ret)) + (ret > 0 ? wobble(secR, 5, 4) * 0.03 * (1 - ret) : 0);
  const paperDy = 0.5 * (1 - easeOutCubic(phase(u, 0, 0.24))) + (ret > 0 ? wobble(secR, 7, 6) * 0.04 * (1 - ret) : 0);
  const jx = 0.014 * S * jolt;
  const jy = 0.032 * S * jolt;
  const jit = ant * (1 - phase(u, 0.18, 0.3));
  const pr = Math.min(1, jolt);
  const px0 = x - 0.08 * S;
  const py0 = y + rollerY - 0.13 * S;

  // carro: papel + rodillo + perillas + líneas tipeadas
  const pTop = -1.4 * S + paperDy;
  ctx.save();
  ctx.translate(x + car * S, y);
  rr(ctx, -0.72 * S, pTop, 1.44 * S, 1.3 * S, 0.06 * S);
  let g = ctx.createLinearGradient(0, pTop, 0, pTop + 1.3 * S);
  g.addColorStop(0, "#fffdf6");
  g.addColorStop(1, "#efe2c6");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(110,92,64,0.5)";
  ctx.lineWidth = Math.max(0.8, 1.1 * k);
  ctx.stroke();
  ctx.fillStyle = mixHex("#2b2540", accent, 0.22);
  const PAPW = 1.2 * S;
  const gap = 0.075 * S;
  const th = 0.085 * S;
  for (let i = 0; i < 4; i++) {
    const gr = easeOutCubic(phase(u, S0 + i * DS + 0.02, S0 + i * DS + 0.21));
    if (gr <= 0.01) continue;
    const ws = WORDS[i];
    let sum = 0;
    for (const wv of ws) sum += wv;
    let vis = gr * sum * PAPW;
    let lx = -0.6 * S;
    const ly = pTop + (0.3 + i * 0.17) * S;
    for (const wv of ws) {
      const sw = Math.min(vis, wv * PAPW);
      if (sw > 0.01) {
        rr(ctx, lx, ly, sw, th, th * 0.45);
        ctx.fill();
      }
      vis -= wv * PAPW;
      lx += wv * PAPW + gap;
      if (vis <= 0) break;
    }
  }
  rr(ctx, -0.98 * S, rollerY + 0.13 * S, 1.96 * S, 0.14 * S, 0.05 * S);
  ctx.fillStyle = "#12162a";
  ctx.fill();
  rr(ctx, -1.06 * S, rollerY - 0.17 * S, 2.12 * S, 0.34 * S, 0.17 * S);
  g = ctx.createLinearGradient(0, rollerY - 0.17 * S, 0, rollerY + 0.17 * S);
  g.addColorStop(0, mixHex("#6a7498", accent, 0.2));
  g.addColorStop(0.45, "#2c3350");
  g.addColorStop(1, "#141829");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = Math.max(0.7, 1.1 * k);
  ctx.beginPath();
  ctx.moveTo(-0.86 * S, rollerY - 0.09 * S);
  ctx.lineTo(0.86 * S, rollerY - 0.09 * S);
  ctx.stroke();
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sgn * 1.13 * S, rollerY, 0.115 * S, 0, TAU);
    ctx.fillStyle = "#d9a441";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sgn * 1.13 * S, rollerY, 0.05 * S, 0, TAU);
    ctx.fillStyle = "#7c5618";
    ctx.fill();
  }
  ctx.restore();

  // brazo tipográfico (solo mientras pulsa)
  if (pr > 0.02) {
    const tipX = lerp(x + 0.86 * S, px0, pr);
    const tipY = lerp(y - 0.36 * S, py0, pr) - Math.sin(Math.PI * pr) * 0.1 * S;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#aeb8d8";
    ctx.lineWidth = Math.max(1, 0.07 * S);
    ctx.beginPath();
    ctx.moveTo(x + 0.4 * S + jx, y + 0.2 * S);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tipX, tipY, Math.max(1, 0.05 * S), 0, TAU);
    ctx.fillStyle = "#e8edff";
    ctx.fill();
    ctx.restore();
  }

  // cuerpo, teclas y campana
  ctx.save();
  ctx.translate(x + jx, y + jy);
  const bTop = 0.04 * S;
  const bBot = 1.16 * S;
  ctx.beginPath();
  ctx.moveTo(-0.96 * S, bTop);
  ctx.lineTo(0.96 * S, bTop);
  ctx.lineTo(1.26 * S, bBot - 0.2 * S);
  ctx.quadraticCurveTo(1.3 * S, bBot, 1.08 * S, bBot);
  ctx.lineTo(-1.08 * S, bBot);
  ctx.quadraticCurveTo(-1.3 * S, bBot, -1.26 * S, bBot - 0.2 * S);
  ctx.closePath();
  const g2 = ctx.createLinearGradient(-0.6 * S, bTop, 0.5 * S, bBot);
  g2.addColorStop(0, mixHex("#5d6a96", accent, 0.26));
  g2.addColorStop(0.55, mixHex("#2f3759", accent, 0.2));
  g2.addColorStop(1, "#151a2e");
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = Math.max(0.8, 1.2 * k);
  ctx.stroke();
  rr(ctx, -0.86 * S, 0.11 * S, 1.72 * S, 0.075 * S, 0.035 * S);
  ctx.fillStyle = mixHex("#d9a441", accent, 0.45);
  ctx.fill();
  ctx.font = "bold " + Math.max(5, 0.145 * S).toFixed(1) + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const krx = 0.098 * S;
  const kry = 0.058 * S;
  let gi = 0;
  for (const [letters, ry, spread] of ROWS) {
    const n = letters.length;
    for (let j = 0; j < n; j++) {
      const kxp = n > 1 ? -spread * S + (j * 2 * spread * S) / (n - 1) : 0;
      const ky0 = ry * S;
      const jxK = jit > 0 ? Math.sin(secA * 44 + gi * 1.9) * 0.022 * S * jit : 0;
      const hi = HIT_KEY.indexOf(gi);
      const dep = hi >= 0 ? press[hi] * 0.04 * S : 0;
      ctx.beginPath();
      ctx.ellipse(kxp + jxK, ky0 + 0.022 * S, krx, kry, 0, 0, TAU);
      ctx.fillStyle = "#10142a";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(kxp + jxK, ky0 + dep - 0.006 * S, krx, kry, 0, 0, TAU);
      ctx.fillStyle = mixHex("#fff3d8", accent, clamp01(dep / Math.max(0.01, 0.03 * S)) * 0.5);
      ctx.fill();
      ctx.fillStyle = "#2a2f4a";
      ctx.fillText(letters[j], kxp + jxK, ky0 + dep + 0.002 * S);
      gi++;
    }
  }
  rr(ctx, -0.42 * S, 0.86 * S, 0.84 * S, 0.1 * S, 0.05 * S);
  ctx.fillStyle = "#e9dcc0";
  ctx.fill();
  ctx.strokeStyle = "rgba(40,40,70,0.5)";
  ctx.lineWidth = Math.max(0.6, 0.9 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0.86 * S, 0.35 * S, 0.075 * S, 0, TAU);
  ctx.fillStyle = "#f0bf4a";
  ctx.fill();
  ctx.strokeStyle = "#8a5d18";
  ctx.lineWidth = Math.max(0.5, 0.8 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0.835 * S, 0.325 * S, 0.022 * S, 0, TAU);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fill();
  ctx.restore();

  // campana: destello en la anticipación
  const bkk = phase(u, 0.08, 0.36);
  if (bkk > 0 && bkk < 1) {
    drawSparkle(ctx, x + 0.86 * S, y + 0.23 * S, (0.14 + 0.3 * bkk) * S, bkk * 2.6, "#ffe9a0", (1 - bkk) * 0.95);
    ctx.save();
    ctx.globalAlpha = clamp01((1 - bkk) * 0.5);
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = Math.max(0.6, 1.4 * k);
    ctx.beginPath();
    ctx.arc(x + 0.86 * S, y + 0.35 * S, Math.max(0.01, (0.09 + 0.22 * bkk) * S), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  if (!d.final) {
    glow(ctx, px0, py0, Math.max(2, 0.7 * S), "#ffe6a8", 0.55 * pr);
    for (let i = 0; i < 4; i++) {
      const ik = phase(u, S0 + i * DS, S0 + i * DS + 0.17);
      if (ik <= 0 || ik >= 1) continue;
      const a = Math.sin(Math.PI * ik);
      drawSparkle(ctx, px0, py0, (0.15 + 0.3 * ik) * S, ik * 1.9 + i, "#fff1c4", a);
      ctx.save();
      ctx.fillStyle = mixHex("#2b2540", accent, 0.3);
      for (let j = 0; j < 3; j++) {
        const ang = -2.5 + j * 0.62 + i * 0.4;
        const rad = ik * (0.3 + j * 0.07) * S;
        ctx.globalAlpha = clamp01(a * 0.9);
        ctx.beginPath();
        ctx.arc(px0 + Math.cos(ang) * rad, py0 + Math.sin(ang) * rad * 0.8, Math.max(0.5, 0.028 * S * (1 - ik * 0.4)), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    const age = phase(u, 0.56, 1) * dur;
    burst(d, sparks, age, Math.max(S * 1.9, d.W * 0.3), cols, 2, -0.5 * S);
    burst(d, ink, age, Math.max(S * 1.7, d.W * 0.26), cols, 0, 0.2 * S);
  } else {
    drawSparkle(ctx, x - 0.5 * S, y - 1.24 * S, 0.13 * S, 0.35, "#fff6dc", 0.3 + 0.25 * Math.sin(t * 0.003));
  }
};

/* ── Pastel ───────────────────────────────────────────────────────────── */

type Drip = readonly [number, number, number];
type Spr = readonly [number, number, number, number];
const DRIPS_B: readonly Drip[] = [
  [-0.84, 0.17, 0.2], [-0.5, 0.15, 0.3], [-0.14, 0.18, 0.19], [0.22, 0.15, 0.27], [0.58, 0.17, 0.21], [0.88, 0.13, 0.15],
];
const DRIPS_T: readonly Drip[] = [[-0.52, 0.14, 0.19], [-0.2, 0.15, 0.25], [0.14, 0.14, 0.17], [0.46, 0.15, 0.22]];
const SPR_B: readonly Spr[] = [
  [-0.86, 0.07, 0.5, 0], [-0.6, 0.13, -0.6, 1], [-0.32, 0.06, 0.2, 2], [-0.02, 0.14, -0.3, 3], [0.26, 0.07, 0.7, 4],
  [0.52, 0.13, -0.5, 0], [0.78, 0.07, 0.35, 2], [0.95, 0.13, -0.8, 1],
];
const SPR_T: readonly Spr[] = [
  [-0.6, 0.06, 0.4, 1], [-0.34, 0.11, -0.5, 0], [0, 0.065, 0.25, 3], [0.3, 0.11, -0.65, 2], [0.58, 0.06, 0.5, 4],
];
const SPR_COL: readonly string[] = ["#ff5d8f", "#ffd24a", "#5fd6c0", "#a98bff", "#ffffff"];
const CAND_COL: readonly string[] = ["#ff7aa8", "#7ad7ff", "#ffd24a", "#9be08a"];
/** [ySup, medioAncho, alto, altoCapa, gotas, chispas, cuerpo1, cuerpo2, glaseado1, glaseado2] en unidades S. */
const TIERS: readonly (readonly [number, number, number, number, readonly Drip[], readonly Spr[], string, string, string, string])[] = [
  [0.12, 1.0, 0.64, 0.2, DRIPS_B, SPR_B, "#f6b88f", "#d98d5f", "#fff4de", "#ffd199"],
  [-0.36, 0.68, 0.48, 0.17, DRIPS_T, SPR_T, "#fbd2a9", "#e7a273", "#ffd9e8", "#ff9cc4"],
];

/** Pastel de 2 pisos: se aplasta, salen velas y llamas una a una, gotea el glaseado, confeti y rebote. */
export const drawCake: EffectDrawFn = (d) => {
  const conf = makeParticles(d.rng, 26, { angleMin: -Math.PI * 0.94, angleMax: -Math.PI * 0.06, speedMin: 0.55, speedMax: 1.3, sizeMin: 2.8, sizeMax: 5.4, delayMax: 240, drag: 1.7, gravity: 0.9, lifeMin: 0.9, lifeMax: 1.9, spinMax: 7 });
  const warm = makeParticles(d.rng, 16, { speedMin: 0.5, speedMax: 1.15, sizeMin: 2.4, sizeMax: 5, delayMax: 140, drag: 2.4, gravity: 0.08 });
  const cols = ["#ff6b9d", "#ffd24a", "#7ae0c2", mixHex("#b388ff", d.accent, 0.4), "#fff1d6"];
  if (d.inTail) { drawTailMotes(d, warm, cols, 1.08); drawTailMotes(d, conf, cols, 1.24); return; }
  const { ctx, x, y, u, t, accent } = d;
  const dur = durOf(d);
  const k = kOf(d);
  const S = 36 * k;
  plate(d, mixHex("#ff9ec4", accent, 0.2), mixHex("#5a2450", accent, 0.12), mixHex("#ffe9b0", accent, 0.3));

  const crouch = easeOutQuad(phase(u, 0, 0.2)) * (1 - phase(u, 0.2, 0.36));
  const pulse = Math.sin(Math.PI * phase(u, 0.5, 0.8));
  const st = phase(u, 0.8, 1);
  const jig = st > 0 && st < 1 ? (spring((st * 0.2 * dur) / 1000, 8, 15) - 1) * Math.sin(Math.PI * st) * 0.04 * S : 0;
  const bounceY = -pulse * 0.1 * S + jig;
  const sqX = 1 + 0.07 * crouch - 0.04 * pulse;
  const sqY = 1 - 0.1 * crouch + 0.07 * pulse;

  // sombra y plato
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = "#120a1e";
  ctx.beginPath();
  ctx.ellipse(x, y + 1.04 * S, Math.max(0.5, 1.3 * S * (1 - 0.12 * pulse)), Math.max(0.3, 0.17 * S), 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  const plY = 0.8 * S + bounceY * 0.3;
  const prx = Math.max(0.5, 1.32 * S * (1 + 0.05 * pulse - 0.03 * crouch));
  const pry = Math.max(0.3, 0.23 * S * (1 - 0.1 * pulse + 0.06 * crouch));
  const pg = ctx.createLinearGradient(0, y + plY - pry, 0, y + plY + pry);
  pg.addColorStop(0, "#fffaf2");
  pg.addColorStop(0.55, "#f0d9c4");
  pg.addColorStop(1, "#c8a58c");
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.ellipse(x, y + plY, prx, pry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(150,105,85,0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + plY, Math.max(0.4, prx * 0.72), Math.max(0.25, pry * 0.55), 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = Math.max(0.8, 1.4 * k);
  ctx.beginPath();
  ctx.ellipse(x, y + plY, prx * 0.97, pry * 0.97, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  ctx.save();
  ctx.translate(x, y + bounceY);
  ctx.translate(0, 0.74 * S);
  ctx.scale(sqX, sqY);
  ctx.translate(0, -0.74 * S);

  // pisos: cuerpo, gotas de glaseado que crecen, capa y chispas de azúcar que brotan
  for (const [ty, hw, th2, capH, drips, spr, cB1, cB2, cF1, cF2] of TIERS) {
    rr(ctx, -hw * S, ty * S, 2 * hw * S, th2 * S, 0.07 * S);
    const bg = ctx.createLinearGradient(0, ty * S, 0, (ty + th2) * S);
    bg.addColorStop(0, cB1);
    bg.addColorStop(1, cB2);
    ctx.fillStyle = bg;
    ctx.fill();
    const capTop = (ty - 0.02) * S;
    ctx.fillStyle = cF2;
    for (let j = 0; j < drips.length; j++) {
      const [dxd, dwd, dld] = drips[j];
      const gr = easeOutCubic(phase(u, 0.2 + j * 0.018, 0.5 + j * 0.018));
      const dt = capTop + capH * S * 0.35;
      const db = capTop + capH * S + dld * S * gr;
      rr(ctx, dxd * S - (dwd * S) / 2, dt, dwd * S, Math.max(0.02, db - dt), dwd * S * 0.48);
      ctx.fill();
    }
    rr(ctx, -(hw + 0.05) * S, capTop, 2 * (hw + 0.05) * S, capH * S, capH * 0.42 * S);
    const fg = ctx.createLinearGradient(0, capTop, 0, capTop + capH * S);
    fg.addColorStop(0, cF1);
    fg.addColorStop(1, cF2);
    ctx.fillStyle = fg;
    ctx.fill();
    for (let j = 0; j < spr.length; j++) {
      const sp = spring(phase(u, 0.22 + j * 0.02, 0.5 + j * 0.02) * 0.32, 8, 14);
      if (sp <= 0.03) continue;
      const [qx, qy, qr, ci] = spr[j];
      ctx.save();
      ctx.translate(qx * S, capTop + qy * S);
      ctx.rotate(qr + (1 - Math.min(1, sp)) * 2);
      ctx.fillStyle = SPR_COL[ci % SPR_COL.length];
      rr(ctx, -0.055 * S * sp, -0.021 * S * sp, 0.11 * S * sp, 0.042 * S * sp, 0.021 * S * sp);
      ctx.fill();
      ctx.restore();
    }
  }

  // cerezas
  ctx.lineCap = "round";
  for (const sgn of [-1, 1]) {
    const chx = sgn * 0.56 * S;
    const chy = -0.47 * S;
    ctx.strokeStyle = "#4f7a2e";
    ctx.lineWidth = Math.max(0.8, 0.035 * S);
    ctx.beginPath();
    ctx.moveTo(chx, chy - 0.06 * S);
    ctx.quadraticCurveTo(chx + sgn * 0.03 * S, chy - 0.16 * S, chx + sgn * 0.09 * S, chy - 0.2 * S);
    ctx.stroke();
    const cg = ctx.createRadialGradient(chx - 0.03 * S, chy - 0.035 * S, 0.01 * S, chx, chy, 0.11 * S);
    cg.addColorStop(0, "#ff8a96");
    cg.addColorStop(0.6, "#e0263f");
    cg.addColorStop(1, "#9c1024");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(chx, chy, Math.max(0.5, 0.1 * S), 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.arc(chx - 0.035 * S, chy - 0.035 * S, Math.max(0.3, 0.022 * S), 0, TAU);
    ctx.fill();
  }

  // 4 velas: brotan escalonadas, chispa de mecha y llama encendida una a una
  for (let i = 0; i < 4; i++) {
    const xc = (-0.36 + i * 0.24) * S;
    const pop = easeOutBack(clamp01(phase(u, 0.03 + i * 0.03, 0.19 + i * 0.03)));
    const col = mixHex(CAND_COL[i], accent, 0.2);
    const ch = 0.46 * S * pop;
    const yTop = -0.42 * S - ch;
    if (pop > 0.02) {
      rr(ctx, xc - 0.0525 * S, yTop, 0.105 * S, Math.max(0.02, ch), 0.034 * S);
      const cg2 = ctx.createLinearGradient(xc - 0.0525 * S, 0, xc + 0.0525 * S, 0);
      cg2.addColorStop(0, mixHex(col, "#ffffff", 0.45));
      cg2.addColorStop(0.45, col);
      cg2.addColorStop(1, mixHex(col, "#1a1024", 0.3));
      ctx.fillStyle = cg2;
      ctx.fill();
      if (ch > 0.12 * S) {
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        for (let j = 1; j <= 3; j++) {
          rr(ctx, xc - 0.044 * S, yTop + (j / 4) * ch - 0.018 * S, 0.088 * S, 0.036 * S, 0.016 * S);
          ctx.fill();
        }
      }
    }
    const tipY = yTop - 0.075 * S;
    if (pop > 0.3) {
      ctx.strokeStyle = "#3a2a20";
      ctx.lineWidth = Math.max(0.8, 0.034 * S);
      ctx.beginPath();
      ctx.moveTo(xc, yTop + 0.01 * S);
      ctx.lineTo(xc, tipY);
      ctx.stroke();
    }
    const wk = phase(u, 0.08 + i * 0.03, 0.3 + i * 0.03);
    if (wk > 0 && wk < 1 && pop > 0.3) {
      drawSparkle(ctx, xc, tipY - 0.02 * S, (0.06 + 0.1 * wk) * S, wk * 2.4 + i, "#ffe27a", (1 - wk) * 0.95);
    }
    const fl = Math.max(0, easeOutBack(clamp01(phase(u, 0.28 + i * 0.05, 0.41 + i * 0.05))));
    if (pop > 0.3 && fl > 0.03) {
      const flick = 1 + 0.08 * Math.sin(t * 0.013 + i * 1.9);
      const sway = Math.sin(t * 0.009 + i * 2.3) * 0.03 * S;
      const fh = Math.max(0.5, 0.32 * S * fl * flick);
      const fw = Math.max(0.3, 0.14 * S * fl);
      glow(ctx, xc, tipY - fh * 0.35, Math.max(2, 0.62 * S * fl), "#ffb347", clamp01(fl * (0.5 + 0.12 * Math.sin(t * 0.011 + i * 1.3))));
      ctx.beginPath();
      ctx.moveTo(xc, tipY);
      ctx.bezierCurveTo(xc - fw, tipY - fh * 0.18, xc - fw * 0.9, tipY - fh * 0.62, xc + sway, tipY - fh);
      ctx.bezierCurveTo(xc + fw * 0.9, tipY - fh * 0.62, xc + fw, tipY - fh * 0.18, xc, tipY);
      ctx.closePath();
      const gf = ctx.createLinearGradient(0, tipY, 0, tipY - fh);
      gf.addColorStop(0, "#ff7a1f");
      gf.addColorStop(0.5, "#ffb81f");
      gf.addColorStop(1, "#ffe97a");
      ctx.fillStyle = gf;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(xc, tipY - fh * 0.06);
      ctx.bezierCurveTo(xc - fw * 0.55, tipY - fh * 0.2, xc - fw * 0.5, tipY - fh * 0.5, xc + sway * 0.5, tipY - fh * 0.7);
      ctx.bezierCurveTo(xc + fw * 0.5, tipY - fh * 0.5, xc + fw * 0.55, tipY - fh * 0.2, xc, tipY - fh * 0.06);
      ctx.closePath();
      ctx.fillStyle = "#fff6c8";
      ctx.fill();
    }
  }
  ctx.restore();

  if (!d.final) {
    // abanico de estrellas en el pico
    const sb = phase(u, 0.52, 0.92);
    if (sb > 0 && sb < 1) {
      const e = easeOutCubic(sb);
      ctx.save();
      ctx.globalAlpha = clamp01((1 - sb) * 0.9);
      for (let j = 0; j < 7; j++) {
        const ang = -Math.PI * 0.95 + (j / 6) * Math.PI * 0.9;
        const rad = lerp(0.55, 1.55, e) * S;
        const sz = Math.max(0.5, (0.17 - 0.025 * Math.abs(j - 3)) * S * (1 - sb));
        starPath(ctx, x + Math.cos(ang) * rad, y - 0.5 * S + Math.sin(ang) * rad * 0.85, 5, sz, sz * 0.45, sb * 3 + j);
        ctx.fillStyle = j % 2 ? "#ffe066" : mixHex("#ff8fb8", accent, 0.4);
        ctx.fill();
      }
      ctx.restore();
    }
    const age = phase(u, 0.48, 1) * dur;
    burst(d, conf, age, Math.max(S * 3.2, d.H * 0.95), cols, 1, -0.35 * S);
    burst(d, warm, age, Math.max(S * 2.4, d.W * 0.34), cols, 2, -0.35 * S);
    burst(d, warm, phase(u, 0.42, 1) * dur, Math.max(S * 2, d.W * 0.28), cols, 0, -0.4 * S);
  } else {
    for (let j = 0; j < 5; j++) {
      const ang = 1.3 + j * 1.26;
      const tw = 0.32 + 0.3 * Math.sin(t * 0.0035 + j * 1.9 + (d.seed % 5));
      drawSparkle(ctx, x + Math.cos(ang) * d.W * 0.37, y + Math.sin(ang) * d.H * 0.36, (0.1 + 0.04 * (j % 2)) * S, 0.3 + j, j % 2 ? "#ffe9a0" : "#ffc2dc", Math.max(0.05, tw));
    }
  }
};
