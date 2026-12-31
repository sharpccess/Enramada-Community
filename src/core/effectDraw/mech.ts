/**
 * Efecto «Ensamblaje» (familia tech): caparazón de armadura automotriz que se
 * desmonta en placas, engranajes y brazos para revelar el nodo. Canvas 2D puro,
 * determinista y sin estado de módulo. Fases (u 0..1): 0–0.18 anticipación
 * (compresión + juntas ámbar), 0.18–0.72 transformación (placas que rotan y
 * deslizan, engranajes, bisagras y soldaduras), 0.72–1 asentamiento (pliegue,
 * pulso ámbar, onda hexagonal y esquinas de reposo). En `d.closed` (u=0) el
 * caparazón cubre todo el rectángulo W×H; en `d.final` sólo quedan acentos
 * tenues fuera de la caja de contenido. `ps` es opcional: si falta o viene
 * vacío se genera con `d.rng` (mismo consumo que el motor).
 */
import {
  clamp01, easeInOutCubic, easeInQuad, easeOutBack, easeOutCubic, easeOutExpo,
  makeParticles, particleAt, phase, pulseBell, wobble, TAU,
  type EffectParticle, type ParticleBurstOptions,
} from "../effectMotion";
import { drawSparkle, drawTailMotes, glow, mixHex, rr, type EffectDrawCtx } from "../effectKit";

/* Paleta fija automotriz: acero cepillado/grafito + luz ámbar. */
const STEEL_D = "#2a3038", STEEL_M = "#3b434e", STEEL_L = "#59646f", BEVEL = "#aebccb";
const AMBER = "#ffb020", AMBER_L = "#ffd27a", CORE = "#fff3c4", SHADE = "#0a0c10";
const MECH_COLS = [AMBER, AMBER_L, CORE, BEVEL, STEEL_L] as const;
const PI = Math.PI;
const PART_OPTS: ParticleBurstOptions = {
  speedMin: 0.35, speedMax: 1.05, sizeMin: 2, sizeMax: 4.8, delayMax: 200, drag: 1.9, gravity: 0.12, lifeMin: 0.7, lifeMax: 1.5, spinMax: 5,
};
type Stop = readonly [number, string];
type Fill = string | CanvasGradient;

/* ─────────────────────────────── Helpers locales ─────────────────────────────── */

const fin = (v: number, f = 0): number => (Number.isFinite(v) ? v : f);
const pos = (v: number): number => (Number.isFinite(v) && v > 0.01 ? v : 0.01);

/** Hash entero determinista 0..1 (sin consumir rng). */
function h01(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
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
  const g = ctx.createRadialGradient(fin(cx), fin(cy), 0, fin(cx), fin(cy), pos(r));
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
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = pos(lw); ctx.stroke(); }
  ctx.restore();
}
function hexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot = 0, aspect = 1): void {
  const R = pos(r);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * TAU, px = cx + Math.cos(a) * R * aspect, py = cy + Math.sin(a) * R;
    if (i === 0) ctx.moveTo(fin(px), fin(py)); else ctx.lineTo(fin(px), fin(py));
  }
  ctx.closePath();
}

/* ───────────────────────── Piezas: placas, cerradura, engranajes ───────────────────────── */

interface TileDef {
  cx: number; cy: number; hw: number; hh: number; // centro y semitamaño en unidades de W/2, H/2
  dx: number; dy: number; rot: number; dly: number; tint: number;
}
const X_EDGES = [-1, -0.44, 0.44, 1] as const;
const Y_EDGES = [-1, -0.34, 0.34, 1] as const;
const TILE_ORDER = [0, 2, 6, 8, 1, 3, 5, 7, 4] as const; // el centro (4) pinta al final

const TILES: readonly TileDef[] = Array.from({ length: 9 }, (_, t) => {
  const i = t % 3, j = Math.floor(t / 3), center = t === 4;
  const cx = (X_EDGES[i] + X_EDGES[i + 1]) / 2, cy = (Y_EDGES[j] + Y_EDGES[j + 1]) / 2, sx = Math.sign(cx), sy = Math.sign(cy);
  return {
    cx, cy, hw: (X_EDGES[i + 1] - X_EDGES[i]) / 2, hh: (Y_EDGES[j + 1] - Y_EDGES[j]) / 2,
    dx: center ? 0.1 : sx * (0.34 + 0.1 * h01(t, 3)), dy: center ? 0.34 : sy * (0.42 + 0.12 * h01(t, 5)),
    rot: center ? 0.5 : (h01(t, 7) * 2 - 1) * 0.9 + sx * 0.25,
    dly: (i === 1 ? 0.03 : 0) + (j === 1 ? 0.02 : 0) + h01(t, 9) * 0.04,
    tint: (i + j) % 3,
  };
});

/** Postura de una placa en `u`: retardo escalonado, deriva con snap mecánico y pliegue final. */
function tilePose(u: number, W: number, H: number, hw: number, hh: number, ti: TileDef): { px: number; py: number; rot: number; kt: number; a: number } {
  const kt = phase(u, 0.18 + ti.dly, 0.66 + ti.dly * 0.4);
  const e = easeInOutCubic(kt) + 0.05 * wobble(kt * 0.5, 3.5, 4) * (1 - kt);
  const px = ti.cx * hw + ti.dx * W * e, py = ti.cy * hh + ti.dy * H * e;
  const rot = ti.rot * kt + 0.06 * wobble(kt * 0.5, 2.5, 3) * (1 - kt);
  return { px, py, rot, kt, a: 1 - phase(u, 0.64 + ti.dly, 0.78 + ti.dly) };
}

function rivet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number): void {
  if (!(alpha > 0.004)) return;
  ell(ctx, x, y, r, r); paint(ctx, mixHex(STEEL_D, SHADE, 0.45), alpha);
  ell(ctx, x - r * 0.28, y - r * 0.28, r * 0.42, r * 0.42); paint(ctx, BEVEL, alpha * 0.85);
}

/** Placa de armadura centrada en (0,0) con semiejes P,Q: acero cepillado, bisel, vetas y remaches. */
function armorTile(ctx: CanvasRenderingContext2D, pw: number, ph: number, tint: number, alpha: number, hot: number): void {
  if (!(alpha > 0.004)) return;
  const P = pos(pw), Q = pos(ph), r = Math.max(2, Math.min(P, Q) * 0.24);
  const top = tint === 0 ? "#4b5560" : tint === 1 ? STEEL_M : "#303842";
  ctx.save(); ga(ctx, alpha);
  rr(ctx, -P, -Q, P * 2, Q * 2, r);
  ctx.fillStyle = lin(ctx, 0, -Q, 0, Q, [[0, mixHex(top, BEVEL, 0.3)], [0.38, top], [0.74, STEEL_D], [1, mixHex(SHADE, STEEL_D, 0.35)]]);
  ctx.fill();
  ctx.save(); rr(ctx, -P, -Q, P * 2, Q * 2, r); ctx.clip();
  ctx.strokeStyle = "rgba(174,188,203,0.14)"; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const yy = -Q + ((i + 0.5) / 4) * Q * 2; ctx.moveTo(-P + 2, yy); ctx.lineTo(P - 2, yy); }
  ctx.stroke(); // vetas de acero cepillado
  ctx.fillStyle = lin(ctx, -P, -Q, P * 0.5, Q * 0.4, [[0, "rgba(255,255,255,0.2)"], [0.45, "rgba(255,255,255,0.02)"], [1, "rgba(255,255,255,0)"]]);
  ctx.fillRect(-P, -Q, P * 2, Q * 2); // brillo diagonal
  const edgeA = (0.25 + 0.4 * hot).toFixed(3);
  ctx.fillStyle = rad(ctx, 0, 0, Math.max(P, Q) * 1.15, [[0, "rgba(255,176,32,0)"], [0.72, "rgba(255,176,32,0.05)"], [1, `rgba(255,210,122,${edgeA})`]]);
  ctx.fillRect(-P, -Q, P * 2, Q * 2); // luz ámbar en el borde interior
  ctx.restore();
  rr(ctx, -P, -Q, P * 2, Q * 2, r);
  ctx.strokeStyle = lin(ctx, 0, -Q, 0, Q, [[0, BEVEL], [0.42, mixHex(BEVEL, STEEL_M, 0.55)], [1, SHADE]]);
  ctx.lineWidth = pos(Math.max(1.1, Math.min(P, Q) * 0.085)); ctx.stroke(); // bisel exterior
  ctx.restore();
  const rv = Math.max(0.9, Math.min(2.8, Math.min(P, Q) * 0.12)), ox = P - rv * 2.1, oy = Q - rv * 2.1;
  if (ox > rv && oy > rv) for (const sx of [-1, 1]) for (const sy of [-1, 1]) rivet(ctx, sx * ox, sy * oy, rv, alpha);
}

/** Emblema/cerradura hexagonal con núcleo ámbar (placa central). */
function lockEmblem(ctx: CanvasRenderingContext2D, s: number, alpha: number, hot: number): void {
  if (!(alpha > 0.004) || !(s > 1)) return;
  ctx.save(); ga(ctx, alpha);
  hexPath(ctx, 0, 0, s, PI / 6, 1.12);
  paint(ctx, lin(ctx, 0, -s, 0, s, [[0, "#4a545f"], [0.5, STEEL_D], [1, SHADE]]), 1, BEVEL, pos(s * 0.1));
  hexPath(ctx, 0, 0, s * 0.64, PI / 6, 1.12);
  paint(ctx, lin(ctx, 0, -s * 0.6, 0, s * 0.6, [[0, CORE], [0.45, AMBER_L], [1, AMBER]]), 0.72 + 0.28 * hot);
  const key = mixHex(SHADE, STEEL_D, 0.3);
  ell(ctx, 0, -s * 0.04, s * 0.17, s * 0.17); paint(ctx, key, 0.9);
  ctx.beginPath();
  ctx.moveTo(-s * 0.09, s * 0.03); ctx.lineTo(s * 0.09, s * 0.03); ctx.lineTo(s * 0.17, s * 0.4); ctx.lineTo(-s * 0.17, s * 0.4);
  ctx.closePath(); paint(ctx, key, 0.9);
  ctx.restore();
  glow(ctx, 0, 0, s * 2.4, AMBER, 0.32 * alpha * (0.55 + 0.45 * hot));
}

/** Trazado de engranaje con dientes trapezoidales (el llamador hace fill/stroke). */
function gearPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, teeth: number, rot: number, th: number): void {
  const n = Math.max(5, Math.min(16, Math.round(teeth))), step = TAU / n, R = pos(r);
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i * step;
    const pts: Array<[number, number]> = [[a, R], [a + step * 0.14, R + th], [a + step * 0.36, R + th], [a + step * 0.5, R]];
    for (let k = 0; k < pts.length; k++) {
      const px = x + Math.cos(pts[k][0]) * pts[k][1], py = y + Math.sin(pts[k][0]) * pts[k][1];
      if (i === 0 && k === 0) ctx.moveTo(fin(px), fin(py)); else ctx.lineTo(fin(px), fin(py));
    }
  }
  ctx.closePath();
}
function gear(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, teeth: number, rot: number, alpha: number, hot: number): void {
  if (!(alpha > 0.004) || !(r > 1)) return;
  ctx.save(); ga(ctx, alpha);
  gearPath(ctx, x, y, r, teeth, rot, r * 0.26);
  paint(ctx, lin(ctx, x, y - r * 1.26, x, y + r * 1.26, [[0, mixHex(STEEL_L, BEVEL, 0.4)], [0.5, STEEL_M], [1, SHADE]]), 1, BEVEL, pos(r * 0.085));
  ell(ctx, x, y, r * 0.66, r * 0.66); paint(ctx, lin(ctx, x, y - r * 0.66, x, y + r * 0.66, [[0, STEEL_D], [1, SHADE]]), 0.92);
  for (let i = 0; i < 4; i++) {
    const a = -rot + i * (TAU / 4) + PI / 4;
    ell(ctx, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.11, r * 0.11); paint(ctx, SHADE, 0.85);
  }
  ell(ctx, x, y, r * 0.42, r * 0.42);
  paint(ctx, lin(ctx, x - r * 0.42, y - r * 0.42, x + r * 0.42, y + r * 0.42, [[0, STEEL_L], [0.55, STEEL_D], [1, SHADE]]), 1, AMBER, pos(r * 0.09));
  ell(ctx, x, y, r * 0.18, r * 0.18); paint(ctx, mixHex(AMBER, CORE, 0.35 + 0.45 * hot), 0.9);
  ctx.restore();
}

/** Brazos/bisagras articulados desde el núcleo hacia las placas que se abren. */
function drawArms(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, W: number, H: number, hw: number, hh: number, S: number): void {
  const A = phase(u, 0.17, 0.24) * (1 - phase(u, 0.58, 0.7));
  if (!(A > 0.01)) return;
  for (const t of [1, 3, 5, 7] as const) {
    const ti = TILES[t], pose = tilePose(u, W, H, hw, hh, ti);
    if (pose.a <= 0.01) continue;
    const ax = x + ti.cx * hw * 0.32, ay = y + ti.cy * hh * 0.32, bx = x + pose.px, by = y + pose.py;
    const dx = bx - ax, dy = by - ay, dl = Math.max(1, Math.hypot(dx, dy));
    const bend = Math.min(S * 0.16, dl * 0.22) * (ti.cx >= 0 ? 1 : -1);
    const ex = (ax + bx) * 0.5 - (dy / dl) * bend, ey = (ay + by) * 0.5 + (dx / dl) * bend, al = A * pose.a;
    ctx.save(); ga(ctx, al);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? mixHex(STEEL_D, SHADE, 0.35) : mixHex(STEEL_L, BEVEL, 0.3);
      ctx.lineWidth = pos(pass === 0 ? Math.max(2.4, S * 0.072) : Math.max(1, S * 0.028));
      ctx.beginPath(); ctx.moveTo(fin(ax), fin(ay)); ctx.lineTo(fin(ex), fin(ey)); ctx.lineTo(fin(bx), fin(by)); ctx.stroke();
    }
    ctx.strokeStyle = mixHex(AMBER, CORE, 0.3); ctx.lineWidth = pos(Math.max(0.9, S * 0.018));
    ctx.beginPath(); ctx.moveTo(fin((ex + bx) * 0.5), fin((ey + by) * 0.5)); ctx.lineTo(fin(bx), fin(by)); ctx.stroke(); // pistón
    ctx.restore();
    glow(ctx, ex, ey, Math.max(3, S * 0.09), AMBER, al * 0.6);
    ell(ctx, ex, ey, Math.max(1.6, S * 0.04), Math.max(1.6, S * 0.04)); paint(ctx, mixHex(STEEL_L, BEVEL, 0.4), al, SHADE, 1);
    ell(ctx, ex, ey, Math.max(0.7, S * 0.016), Math.max(0.7, S * 0.016)); paint(ctx, AMBER_L, al);
  }
}

/** Destellos cortos de soldadura en las uniones (deterministas por paso de u). */
function weldSparks(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, S: number, hw: number, hh: number): void {
  const A = phase(u, 0.19, 0.24) * (1 - phase(u, 0.64, 0.72));
  if (!(A > 0.01)) return;
  const step = Math.floor(u * 48), f = (u * 48) % 1;
  const GX = [-0.88, -0.44, 0.44, 0.88], GY = [-0.8, -0.34, 0.34, 0.8];
  for (let i = 0; i < 9; i++) {
    if (h01(i + 5, step) < 0.34) continue;
    const gx = GX[Math.min(3, Math.floor(h01(i, step * 9 + 1) * 4))], gy = GY[Math.min(3, Math.floor(h01(i, step * 9 + 2) * 4))];
    const ox = x + gx * hw, oy = y + gy * hh;
    const life = clamp01(1 - f * (0.9 + 0.5 * h01(i, step * 9 + 3)));
    if (life <= 0.02) continue;
    const ang = h01(i, step * 9 + 4) * TAU, len = S * (0.05 + 0.1 * h01(i, step * 9 + 6)) * (0.5 + 0.5 * life);
    glow(ctx, ox, oy, Math.max(4, S * 0.14) * life, AMBER_L, A * life * 0.55);
    ctx.save(); ga(ctx, A * life); ctx.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      const a2 = ang + (k - 1) * 0.55, l2 = len * (k === 1 ? 1 : 0.62) * (0.6 + 0.4 * h01(i * 3 + k, step * 9 + 7));
      ctx.strokeStyle = k === 1 ? CORE : k === 0 ? AMBER_L : AMBER;
      ctx.lineWidth = pos(Math.max(1, S * 0.018 * life));
      ctx.beginPath(); ctx.moveTo(fin(ox), fin(oy)); ctx.lineTo(fin(ox + Math.cos(a2) * l2), fin(oy + Math.sin(a2) * l2)); ctx.stroke();
    }
    ctx.restore();
    if (i % 3 === 0) drawSparkle(ctx, ox, oy, len * 1.1, ang, CORE, A * life * 0.85);
  }
}

/** Esquinas de reposo (fuera de la caja de contenido) compartidas por asentamiento y reposo. */
function cornerBrackets(ctx: CanvasRenderingContext2D, x: number, y: number, W: number, H: number, S: number, alpha: number): void {
  if (!(alpha > 0.004)) return;
  const ix = W * 0.5, iy = H * 0.5, L = Math.max(5, Math.min(16, S * 0.2));
  ctx.save(); ga(ctx, alpha); ctx.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? "rgba(10,12,16,0.55)" : mixHex(AMBER, BEVEL, 0.35);
    ctx.lineWidth = pos(pass === 0 ? Math.max(2.2, S * 0.05) : Math.max(1.2, S * 0.026));
    ctx.beginPath();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const px = x + sx * ix, py = y + sy * iy;
      ctx.moveTo(fin(px - sx * L), fin(py)); ctx.lineTo(fin(px), fin(py)); ctx.lineTo(fin(px), fin(py - sy * L));
    }
    ctx.stroke();
  }
  ctx.restore();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) glow(ctx, x + sx * ix, y + sy * iy, Math.max(3, L * 0.55), AMBER, alpha * 0.55);
}

/* ───────────────────────── Coreografía (u en movimiento) ───────────────────────── */

function assemblyFrame(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t } = d;
  const S = Math.min(W, H), hw = pos(W * 0.5), hh = pos(H * 0.5);
  const br = d.reduced ? 0 : Math.sin(t * 0.0022);
  const ant = phase(u, 0, 0.18);
  const comp = easeInQuad(ant) * (1 - phase(u, 0.17, 0.3));
  const kOpen = phase(u, 0.18, 0.72), kSet = phase(u, 0.72, 1);
  const flash = clamp01(pulseBell(u, 0.18, 0.03) * 0.55 + pulseBell(u, 0.76, 0.05) * 0.6);

  // 1) Halo ámbar ambiental
  glow(ctx, x, y, Math.max(W, H) * (0.58 + 0.07 * ant + 0.05 * kOpen), AMBER, clamp01(0.1 + 0.03 * br + 0.16 * ant * (1 - kOpen) + 0.32 * flash));

  // 2) Fondo opaco del caparazón (cubre el nodo hasta ~0.16 y se desvanece)
  const coverA = 1 - phase(u, 0.16, 0.3);
  if (coverA > 0.004) {
    rr(ctx, x - hw, y - hh, W, H, Math.max(6, S * 0.16));
    paint(ctx, lin(ctx, 0, y - hh, 0, y + hh, [[0, "#242a32"], [0.5, SHADE], [1, "#161b22"]]), coverA, mixHex(BEVEL, SHADE, 0.35), Math.max(1.4, S * 0.03));
  }

  // 3) Engranajes que asoman al separarse las placas
  const gIn = phase(u, 0.04, 0.16), gA = gIn * (1 - phase(u, 0.58, 0.72));
  if (gA > 0.004) {
    const R = S * 0.27 * (0.72 + 0.28 * easeOutBack(gIn, 1.5)), spin = u * 9.5;
    const gx1 = x - W * 0.17, gy1 = y + H * 0.02, gx2 = x + W * 0.19, gy2 = y - H * 0.03;
    glow(ctx, gx1, gy1, R * 2, AMBER, 0.2 * gA);
    glow(ctx, gx2, gy2, R * 1.5, AMBER_L, 0.16 * gA);
    gear(ctx, gx1, gy1, R, 10, spin, gA, 0.5 + 0.5 * Math.sin(u * 26));
    gear(ctx, gx2, gy2, R * 0.68, 8, -spin * 1.25 + 0.3, gA, 0.5);
  }

  // 4) Juntas de luz ámbar entre placas
  const seamA = clamp01((1 - phase(u, 0.2, 0.38)) * (0.6 + 0.4 * ant + 0.7 * pulseBell(u, 0.18, 0.03)));
  if (seamA > 0.004) {
    const sx = 0.44 * hw, sy = 0.34 * hh, lw = Math.max(1.2, S * (0.02 + 0.022 * ant));
    ctx.save(); ga(ctx, seamA);
    ctx.fillStyle = mixHex(AMBER, CORE, 0.3 + 0.35 * ant);
    ctx.fillRect(x - sx - lw * 0.5, y - hh * 0.98, lw, hh * 1.96);
    ctx.fillRect(x + sx - lw * 0.5, y - hh * 0.98, lw, hh * 1.96);
    ctx.fillRect(x - hw * 0.98, y - sy - lw * 0.5, hw * 1.96, lw);
    ctx.fillRect(x - hw * 0.98, y + sy - lw * 0.5, hw * 1.96, lw);
    ctx.restore();
    for (const sxn of [-1, 1]) for (const syn of [-1, 1]) glow(ctx, x + sxn * sx, y + syn * sy, Math.max(5, S * 0.16), AMBER_L, seamA * 0.55);
    glow(ctx, x, y, S * 0.34, AMBER, seamA * (0.3 + 0.35 * ant));
  }

  // 5) Brazos/bisagras y 6) placas de armadura (9 paneles: techo, laterales, esquinas, centro)
  drawArms(ctx, x, y, u, W, H, hw, hh, S);
  const gap = S * 0.011 + S * 0.011 * ant, sc0 = pos(1 - 0.028 * comp);
  const hot = clamp01(0.35 + 0.5 * ant + 0.6 * pulseBell(u, 0.18, 0.04));
  for (const idx of TILE_ORDER) {
    const ti = TILES[idx], pose = tilePose(u, W, H, hw, hh, ti);
    if (pose.a <= 0.004) continue;
    const pw = Math.max(2, ti.hw * hw - gap), ph = Math.max(2, ti.hh * hh - gap), sc = pos(sc0 * (1 - 0.3 * pose.kt));
    ctx.save();
    ctx.globalAlpha = clamp01(pose.a);
    ctx.translate(fin(x + pose.px * sc0), fin(y + pose.py * sc0));
    ctx.rotate(fin(pose.rot));
    ctx.scale(sc, sc);
    armorTile(ctx, pw, ph, ti.tint, 1, hot);
    if (idx === 4) lockEmblem(ctx, Math.min(pw * 0.9, ph * 0.78), 1, hot);
    ctx.restore();
  }

  // 7) Chispas metálicas lanzadas desde las juntas (partículas deterministas)
  const pAge = phase(u, 0.19, 0.82) * d.durationMs, pFade = 1 - phase(u, 0.62, 0.8);
  if (pAge > 0 && pFade > 0.01 && ps.length > 0) {
    const dist = Math.max(W, H) * 0.46;
    ctx.save();
    for (let i = 0; i < ps.length; i++) {
      const sm = particleAt(ps[i], pAge, dist);
      if (!sm || sm.alpha <= 0.004) continue;
      const ang = sm.rot + i * 1.7, px = x + sm.x, py = y + sm.y * 0.82, al = clamp01(sm.alpha * pFade);
      const col = MECH_COLS[i % MECH_COLS.length];
      if (i % 3 === 0) { glow(ctx, px, py, Math.max(2, sm.scale * 1.8), col, al * 0.8); continue; }
      ctx.save(); ga(ctx, al); ctx.strokeStyle = col; ctx.lineWidth = pos(Math.max(1, sm.scale * 0.55)); ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fin(px - Math.cos(ang) * sm.scale * 1.6), fin(py - Math.sin(ang) * sm.scale * 1.6));
      ctx.lineTo(fin(px + Math.cos(ang) * sm.scale * 1.6), fin(py + Math.sin(ang) * sm.scale * 1.6));
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  // 8) Soldaduras de las uniones
  weldSparks(ctx, x, y, u, S, hw, hh);

  // 9) Destello de encaje + onda hexagonal del asentamiento
  if (flash > 0.01) {
    glow(ctx, x, y, S * 0.9, AMBER_L, clamp01(flash * 0.55));
    glow(ctx, x, y, S * 0.45, CORE, clamp01(flash * 0.5));
  }
  const ringK = phase(u, 0.71, 0.97);
  if (ringK > 0 && ringK < 1) {
    const e = easeOutExpo(ringK);
    for (let r = 0; r < 3; r++) {
      const kr = clamp01(ringK * 1.2 - r * 0.1);
      if (kr <= 0.001 || kr >= 1) continue;
      ctx.save(); ga(ctx, (1 - kr) * (0.78 - r * 0.2));
      ctx.strokeStyle = r === 0 ? CORE : r === 1 ? AMBER_L : AMBER;
      ctx.lineWidth = pos(Math.max(0.9, S * 0.042 * (1 - kr) + 0.7));
      hexPath(ctx, x, y, S * (0.4 + 0.98 * e) + r * S * 0.1, PI / 6, 1.16);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 10) Asentamiento: destellos tenues + esquinas de reposo
  const sparkA = phase(u, 0.74, 0.82) * (1 - phase(u, 0.86, 1));
  if (sparkA > 0.01) {
    for (let i = 0; i < 6; i++) {
      const a = PI / 6 + i * (TAU / 6) + 0.12, tw = 0.55 + 0.45 * Math.sin(t * 0.006 + i * 2.1);
      drawSparkle(ctx, x + Math.cos(a) * W * 0.56, y + Math.sin(a) * H * 0.56, S * 0.07 * (0.6 + 0.4 * tw), a + kSet * 1.3, i % 2 ? AMBER_L : CORE, sparkA * (0.5 + 0.4 * tw));
    }
  }
  const restA = easeOutCubic(kSet);
  if (restA > 0.004) cornerBrackets(ctx, x, y, W, H, S, restA * (0.6 + 0.25 * br));
}

/* ─────────────────────────────── API pública ─────────────────────────────── */

/**
 * Dibuja el efecto «Ensamblaje». Acepta partículas opcionales; si faltan se
 * generan con `d.rng`. Enruta `inTail` → cola residual y `final` → reposo.
 */
export function drawAssembly(d: EffectDrawCtx, ps: readonly EffectParticle[] = []): void {
  if (!d || !d.ctx) return;
  if (d.inTail) { drawAssemblyTail(d, ps); return; }
  if (d.final) { drawAssemblyRest(d); return; }
  assemblyFrame(d, ps.length > 0 ? ps : makeParticles(d.rng, 26, PART_OPTS));
}

/** Estado abierto/limpio (u=1): halo ámbar muy sutil y esquinas de reposo fuera del contenido. */
export function drawAssemblyRest(d: EffectDrawCtx): void {
  if (!d || !d.ctx) return;
  const { ctx, x, y, W, H, t } = d;
  const br = d.reduced ? 0 : Math.sin(t * 0.0022);
  glow(ctx, x, y, Math.max(W, H) * 0.58, AMBER, 0.07 + 0.025 * br);
  cornerBrackets(ctx, x, y, W, H, Math.min(W, H), 0.6 + 0.25 * br);
}

/** Cola residual: motas y chispas de soldadura fuera de la caja del nodo, con fade por `tail01`. */
export function drawAssemblyTail(d: EffectDrawCtx, ps: readonly EffectParticle[] = []): void {
  if (!d || !d.ctx) return;
  const parts = ps.length > 0 ? ps : makeParticles(d.rng, 26, PART_OPTS);
  drawTailMotes(d, parts, MECH_COLS, 1.06);
  const { ctx, x, y, w, h, W, H, t, tail01, tailAge } = d;
  const fade0 = 1 - clamp01(tail01), fade = fade0 * fade0;
  if (!(fade > 0.004)) return;
  const age = Math.max(0, Number.isFinite(tailAge) ? tailAge : 0), dist = Math.max(W, H) * 0.7;
  for (let i = 0; i < parts.length; i++) {
    const s = particleAt(parts[i], age, dist);
    if (!s || s.alpha <= 0.004) continue;
    const px = x + s.x, py = y + s.y;
    if (Math.abs(px - x) < w * 0.5 + 6 && Math.abs(py - y) < h * 0.5 + 6) continue;
    const al = clamp01(s.alpha * fade * (0.6 + 0.4 * Math.sin(t * 0.007 + i * 1.9)));
    if (!(al > 0.004)) continue;
    const col = MECH_COLS[i % MECH_COLS.length];
    if (i % 4 === 0) { glow(ctx, px, py, Math.max(3, s.scale * 1.7), col, al * 0.75); continue; }
    const len = Math.max(3, s.scale * 1.9);
    ctx.save(); ga(ctx, al); ctx.strokeStyle = col; ctx.lineWidth = pos(Math.max(1.1, s.scale * 0.32)); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(fin(px), fin(py)); ctx.lineTo(fin(px + Math.cos(s.rot + i) * len), fin(py + Math.sin(s.rot + i) * len));
    ctx.stroke();
    ctx.restore();
  }
  glow(ctx, x, y, Math.max(W, H) * 0.58, AMBER, 0.09 * fade);
}
