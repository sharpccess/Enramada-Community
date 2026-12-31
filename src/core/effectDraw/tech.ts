/**
 * Efectos tecnológicos (3): holo, rocket, teleport. Coreografía procedural
 * (Canvas 2D puro, determinista, sin estado de módulo) sujeta al contrato de
 * EffectDrawCtx: portada opaca hasta ~0.22, apertura coreografiada (0–0.20
 * anticipación, 0.20–0.55 acción, 0.55–0.80 impacto, 0.80–1.00 asiento) y cola
 * residual que nunca tapa el contenido.
 */
import {
  clamp01,
  easeInCubic,
  easeInExpo,
  easeInQuad,
  easeOutBack,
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
  diamondPath,
  drawSparkle,
  drawTailMotes,
  glow,
  mixHex,
  rr,
  type EffectDrawCtx,
  type EffectDrawFn,
} from "../effectKit";

const CY = "#2ef2ff";
const CY_HI = "#9ff8ff";
const VIO = "#9d6bff";
const MAG = "#ff3df0";
const HOLO_COLS = ["#2ef2ff", "#7af0ff", "#ffffff"];
const ROCKET_COLS = ["#ffd23f", "#ff9a4a", "#fff3c4", "#d9deea"];
const TELEPORT_COLS = ["#2ef2ff", "#9d6bff", "#c9b3ff", "#ffffff"];

/** Hash entero determinista 0..1 (parpadeo escalonado sin consumir rng). */
function h01(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Trazado de arco elíptico (el llamador hace stroke/fill). */
function ring(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, a0, a1);
}

/**
 * Portada opaca redondeada (gradiente vertical + marco). Deja el clip activo
 * para que `deco` pinte detalles internos; siempre cubre x±W/2, y±H/2.
 */
function withPlate(
  d: EffectDrawCtx,
  a: number,
  r: number,
  top: string,
  mid: string,
  bot: string,
  edge: string,
  deco: (ctx: CanvasRenderingContext2D, W: number, H: number, a: number) => void,
): void {
  if (!(a > 0.004)) return;
  const { ctx, x, y, W, H } = d;
  ctx.save();
  ctx.globalAlpha = clamp01(a);
  ctx.translate(x, y);
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  const g = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
  g.addColorStop(0, top);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  deco(ctx, W, H, clamp01(a));
  ctx.restore();
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  const bd = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
  bd.addColorStop(0, mixHex(edge, "#ffffff", 0.5));
  bd.addColorStop(0.45, edge);
  bd.addColorStop(1, mixHex(edge, "#000000", 0.45));
  ctx.strokeStyle = bd;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

/** Motas de datos/píxeles de la cola residual: siempre fuera de la caja del nodo. */
function pixelTail(d: EffectDrawCtx, ps: readonly EffectParticle[], cols: readonly string[], shape: "sq" | "glow"): void {
  const { ctx, x, y, w, h, W, H, t, tail01, tailAge } = d;
  if (!(tail01 < 1)) return;
  const fade = (1 - clamp01(tail01)) ** 2;
  const age = Math.max(0, tailAge) * 0.9;
  const dist = Math.max(W, H) * 0.74;
  ctx.save();
  for (let i = 0; i < ps.length; i++) {
    const s = particleAt(ps[i], age, dist);
    if (!s || s.alpha <= 0.004) continue;
    const px = x + s.x;
    const py = y + s.y;
    if (Math.abs(px - x) < w * 0.5 + 5 && Math.abs(py - y) < h * 0.5 + 5) continue;
    const tw = 0.6 + 0.4 * Math.sin(t * 0.006 + i * 1.9);
    const al = clamp01(s.alpha * fade * tw);
    const col = cols[i % cols.length] || CY;
    if (shape === "glow" || i % 4 === 0) {
      glow(ctx, px, py, Math.max(3, s.scale * 1.6), col, al * 0.8);
      continue;
    }
    ctx.globalAlpha = al;
    ctx.fillStyle = col;
    const sz = Math.max(1.6, s.scale * 1.4);
    ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
  }
  ctx.restore();
}

/* ─────────────────────────────── HOLO ─────────────────────────────── */

function holoPlate(d: EffectDrawCtx, a: number): void {
  withPlate(d, a, Math.max(6, Math.min(d.W, d.H) * 0.15), "#0e3d54", "#082536", "#03101a", CY, (ctx, w2, h2, al) => {
    const step = Math.max(10, Math.min(24, w2 / 9));
    ctx.strokeStyle = "rgba(46,242,255,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = -w2 * 0.5 + step; gx < w2 * 0.5 - 1; gx += step) {
      ctx.moveTo(gx, -h2 * 0.5);
      ctx.lineTo(gx, h2 * 0.5);
    }
    for (let gy = -h2 * 0.5 + step; gy < h2 * 0.5 - 1; gy += step) {
      ctx.moveTo(-w2 * 0.5, gy);
      ctx.lineTo(w2 * 0.5, gy);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    for (let sy = -h2 * 0.5; sy < h2 * 0.5; sy += 4) ctx.fillRect(-w2 * 0.5, sy, w2, 1.4);
    const rg = ctx.createRadialGradient(-w2 * 0.22, -h2 * 0.28, 0, 0, 0, Math.max(w2, h2) * 0.8);
    rg.addColorStop(0, "rgba(122,240,255,0.4)");
    rg.addColorStop(0.55, "rgba(46,242,255,0.1)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(-w2 * 0.5, -h2 * 0.5, w2, h2);
    // emisor inferior
    const bw = w2 * 0.56;
    const bh = Math.max(5, h2 * 0.07);
    const by = h2 * 0.5 - bh * 2.2;
    glow(ctx, 0, by + bh * 0.5, w2 * 0.42, CY, 0.55 * al);
    rr(ctx, -bw * 0.5, by, bw, bh, bh * 0.5);
    const eg = ctx.createLinearGradient(0, by, 0, by + bh);
    eg.addColorStop(0, "#c8fbff");
    eg.addColorStop(0.5, CY);
    eg.addColorStop(1, "#0a5e78");
    ctx.fillStyle = eg;
    ctx.fill();
    // esquinas
    ctx.strokeStyle = "rgba(159,248,255,0.7)";
    ctx.lineWidth = 1.6;
    const L = Math.min(w2, h2) * 0.12;
    ctx.beginPath();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const px = sx * (w2 * 0.5 - 6);
        const py = sy * (h2 * 0.5 - 6);
        ctx.moveTo(px - sx * L, py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py - sy * L);
      }
    }
    ctx.stroke();
  });
}

function holoSettle(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const shim = 0.5 + 0.5 * Math.sin(t * 0.0045);
  glow(ctx, x, y, Math.max(W, H) * 0.62, CY, 0.1 + 0.07 * shim);
  const L = Math.min(W, H) * 0.16;
  ctx.save();
  ctx.globalAlpha = 0.5 + 0.3 * shim;
  ctx.strokeStyle = mixHex(CY, "#ffffff", 0.2);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const px = x + sx * W * 0.5;
      const py = y + sy * H * 0.5;
      ctx.moveTo(px, py - sy * L);
      ctx.lineTo(px, py);
      ctx.lineTo(px - sx * L, py);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function holoTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, HOLO_COLS, 1.06);
  pixelTail(d, ps, HOLO_COLS, "sq");
  const fade = (1 - clamp01(d.tail01)) ** 2;
  glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.6, CY, 0.1 * fade);
}

export const drawHolo: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 24, { speedMin: 0.35, speedMax: 0.95, sizeMin: 2, sizeMax: 4.5, delayMax: 220, drag: 1.7, gravity: -0.1, spinMax: 3 });
  if (d.closed) {
    const sh = 0.5 + 0.5 * Math.sin(d.t * 0.002);
    glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.72, CY, 0.22 + 0.07 * sh);
    holoPlate(d, 1);
    return;
  }
  if (d.inTail) { holoTail(d, ps); return; }
  if (d.final) { holoSettle(d); return; }

  const { ctx, x, y, w, h, W, H, u, t, accent } = d;
  const openA = 1 - phase(u, 0.22, 0.52);
  const kIn = phase(u, 0, 0.2);
  const kAct = phase(u, 0.2, 0.6);
  const shim = 0.5 + 0.5 * Math.sin(t * 0.0045);
  const bin = u < 0.2 ? 0 : u < 0.32 ? 1 : u < 0.44 ? 2 : u < 0.56 ? 3 : u < 0.68 ? 4 : 5;
  const cy = mixHex(CY, accent, 0.22);

  // 1) Campo opaco con rejilla: cubre el nodo hasta ~0.22 y se abre al materializar
  if (openA > 0.004) holoPlate(d, openA);

  // 2) Resplandor cian que carga y estalla al materializar
  const burst = pulseBell(u, 0.25, 0.055);
  glow(ctx, x, y, Math.max(W, H) * (0.5 + 0.14 * kAct + 0.1 * burst), cy, 0.08 + 0.34 * kIn + 0.5 * burst);

  // 3) Emisor inferior: placa, núcleo y anillos que cargan
  const ew = W * 0.6;
  const eh = Math.max(6, H * 0.075);
  const ey = y + H * 0.5 - eh * 0.9;
  const charge = clamp01(kIn * 0.85 + burst * 0.6 + kAct * 0.25) * (1 - phase(u, 0.82, 0.98));
  ctx.save();
  glow(ctx, x, ey, W * 0.46, CY, 0.2 + 0.34 * charge + 0.08 * shim);
  rr(ctx, x - ew * 0.5, ey - eh * 0.5, ew, eh, eh * 0.5);
  const eg = ctx.createLinearGradient(0, ey - eh * 0.5, 0, ey + eh * 0.5);
  eg.addColorStop(0, "#0c3b4f");
  eg.addColorStop(0.55, "#0f6f8c");
  eg.addColorStop(1, "#04141f");
  ctx.fillStyle = eg;
  ctx.fill();
  ctx.strokeStyle = mixHex(CY, "#ffffff", 0.3);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const cw = ew * (0.22 + 0.72 * charge);
  rr(ctx, x - cw * 0.5, ey - eh * 0.21, cw, eh * 0.42, eh * 0.21);
  ctx.fillStyle = mixHex(CY, "#ffffff", 0.4 + 0.35 * charge);
  ctx.fill();
  const rot = u * 8 + t * 0.0011;
  for (let i = 0; i < 3; i++) {
    const rk = phase(kIn, i * 0.2, 0.55 + i * 0.2);
    const rx = W * (0.15 + 0.115 * i) * (0.55 + 0.45 * rk);
    const ry = Math.max(2.5, eh * (0.55 + 0.24 * i));
    ctx.globalAlpha = clamp01((0.22 + 0.62 * charge) * rk);
    ctx.strokeStyle = i === 1 ? MAG : CY;
    ctx.lineWidth = 1.9;
    for (let s = 0; s < 4; s++) {
      const a0 = rot * (i % 2 ? -1 : 1) + s * (TAU / 4) + i * 0.7;
      ring(ctx, x, ey, rx, ry, a0, a0 + TAU / 7);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 4) Línea de escaneo con cola de luz
  const sw = phase(u, 0.01, 0.8);
  if (sw > 0 && sw < 1) {
    const cyc = (sw * 2.5) % 1;
    const ly = y - H * 0.43 + cyc * H * 0.86;
    ctx.save();
    const lg = ctx.createLinearGradient(0, ly - H * 0.18, 0, ly);
    lg.addColorStop(0, "rgba(46,242,255,0)");
    lg.addColorStop(1, "rgba(122,240,255,0.5)");
    ctx.globalAlpha = clamp01(0.32 + 0.4 * kIn + 0.22 * kAct);
    ctx.fillStyle = lg;
    ctx.fillRect(x - W * 0.46, ly - H * 0.18, W * 0.92, H * 0.18);
    ctx.restore();
    glow(ctx, x, ly, W * 0.34, CY, 0.42);
    ctx.save();
    ctx.fillStyle = mixHex(CY, "#ffffff", 0.75);
    ctx.fillRect(x - W * 0.46, ly - 1.2, W * 0.92, 2.4);
    ctx.restore();
  }

  // 5) Interferencias horizontales (anticipación)
  const itf = phase(u, 0.02, 0.18) * (1 - phase(u, 0.24, 0.34));
  if (itf > 0.01) {
    ctx.save();
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 6; i++) {
      const yy = y + (h01(i, 3) * 2 - 1) * h * 0.42 + Math.sin(t * 0.006 + i * 2.3) * 2;
      const ww = w * (0.3 + 0.62 * h01(i, 11 + bin));
      const xx = x + (h01(i + 9, bin) * 2 - 1) * (w - ww) * 0.5;
      ctx.globalAlpha = clamp01(itf * (0.3 + 0.55 * h01(i, bin + 5)));
      ctx.strokeStyle = i % 3 === 0 ? MAG : CY_HI;
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx + ww, yy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6) Materialización en franjas: desplazamiento, separación RGB y parpadeo escalonado
  const glitch = phase(u, 0.18, 0.26) * (1 - phase(u, 0.56, 0.84));
  if (glitch > 0.01) {
    const N = 14;
    const sh = h / N;
    const step = Math.floor(u * 110);
    for (let i = 0; i < N; i++) {
      const reveal = phase(kAct, (i / N) * 0.45, (i / N) * 0.45 + 0.55);
      if (reveal <= 0) continue;
      if (h01(i + 31, bin) < 0.3 * (1 - phase(u, 0.42, 0.62))) continue;
      const jit = (h01(i + 7, step) * 2 - 1) * w * 0.24 * glitch;
      const sy = y - h * 0.5 + i * sh;
      const al = glitch * reveal * (0.1 + 0.22 * h01(i, step));
      ctx.save();
      ctx.globalAlpha = clamp01(al * 0.85);
      ctx.fillStyle = MAG;
      ctx.fillRect(x - w * 0.5 + jit - w * 0.05 * glitch, sy, w, sh * 0.34);
      ctx.globalAlpha = clamp01(al);
      ctx.fillStyle = i % 5 === 2 ? MAG : CY;
      ctx.fillRect(x - w * 0.5 + jit, sy, w, sh * 0.66);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - w * 0.5 + jit + w * 0.02, sy + sh * 0.5, w * 0.96, Math.max(1, sh * 0.09));
      ctx.restore();
    }
  }

  // 7) Retícula: corchetes que entran con easeOutBack y se abren al asentar
  const rk = easeOutBack(phase(u, 0.24, 0.5), 2.4);
  const rOut = phase(u, 0.84, 0.99);
  if (u > 0.24 && rOut < 1) {
    const grow = 1.26 - 0.26 * rk;
    const hx = W * 0.5 * grow;
    const hy = H * 0.5 * grow;
    const L = Math.min(W, H) * 0.2 * clamp01(rk);
    ctx.save();
    ctx.globalAlpha = clamp01((1 - rOut) * (0.72 + 0.3 * kAct - 0.25 * phase(u, 0.68, 0.9)));
    ctx.strokeStyle = mixHex(CY, "#ffffff", 0.18 + 0.3 * shim);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const px = x + sx * hx;
        const py = y + sy * hy;
        ctx.moveTo(px - sx * L, py);
        ctx.lineTo(px, py);
        ctx.lineTo(px, py - sy * L);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // 8) Rejilla fina + marcas de datos escalonadas
  const dataA = phase(u, 0.28, 0.52) * (1 - phase(u, 0.8, 0.98));
  if (dataA > 0.01) {
    const gc = Math.max(3, Math.round(w / 34));
    ctx.save();
    ctx.globalAlpha = clamp01(dataA * 0.9);
    ctx.strokeStyle = "rgba(122,240,255,0.34)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < gc; i++) {
      const gx = x - w * 0.5 + (w * i) / gc;
      ctx.moveTo(gx, y - h * 0.5 + 4);
      ctx.lineTo(gx, y + h * 0.5 - 4);
    }
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      if (phase(u, 0.3 + i * 0.014, 0.36 + i * 0.014) <= 0) break;
      const bw = (4 + 15 * h01(i, bin + 17)) * (0.35 + 0.65 * h01(i, bin + 2));
      ctx.globalAlpha = clamp01(dataA * (0.4 + 0.4 * h01(i, bin)));
      ctx.fillStyle = i % 3 === 0 ? MAG : CY;
      ctx.fillRect(x - w * 0.5 + 6, y - h * 0.5 + 9 + i * ((h - 18) / 7), bw, 2.2);
    }
    ctx.restore();
  }

  // 9) Asentamiento: barrido tenue + borde cian
  const setA = phase(u, 0.6, 0.82) * (1 - phase(u, 0.9, 1));
  if (setA > 0.01) {
    const cyc = (((u - 0.6) / 0.4) * 1.5) % 1;
    const ly = y - h * 0.5 + cyc * h;
    ctx.save();
    ctx.globalAlpha = clamp01(setA * 0.55);
    const lg = ctx.createLinearGradient(0, ly - h * 0.22, 0, ly + h * 0.08);
    lg.addColorStop(0, "rgba(46,242,255,0)");
    lg.addColorStop(0.72, "rgba(122,240,255,0.4)");
    lg.addColorStop(1, "rgba(46,242,255,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(x - w * 0.5, ly - h * 0.22, w, h * 0.3);
    ctx.restore();
    glow(ctx, x, y, Math.max(W, H) * 0.58, cy, 0.2 * setA);
  }
};

/* ────────────────────────────── ROCKET ────────────────────────────── */

function rocketPlate(d: EffectDrawCtx, a: number): void {
  withPlate(d, a, Math.max(6, Math.min(d.W, d.H) * 0.14), "#1c2744", "#141a30", "#261318", "#ffb347", (ctx, w2, h2, al) => {
    for (let i = 0; i < 12; i++) {
      const px = (h01(i, 21) * 2 - 1) * w2 * 0.43;
      const py = -h2 * 0.45 + h01(i, 27) * h2 * 0.6;
      ctx.globalAlpha = clamp01(al * (0.25 + 0.6 * h01(i, 5)));
      ctx.fillStyle = i % 4 === 0 ? "#ffd23f" : "#cfe4ff";
      ctx.fillRect(px, py, 2, 2);
    }
    ctx.globalAlpha = clamp01(al);
    const hg = ctx.createLinearGradient(0, h2 * 0.08, 0, h2 * 0.5);
    hg.addColorStop(0, "rgba(255,122,74,0)");
    hg.addColorStop(1, "rgba(255,122,74,0.42)");
    ctx.fillStyle = hg;
    ctx.fillRect(-w2 * 0.5, h2 * 0.08, w2, h2 * 0.42);
    // plataforma de lanzamiento
    const pw = w2 * 0.66;
    const ph = Math.max(7, h2 * 0.085);
    const py = h2 * 0.3;
    rr(ctx, -pw * 0.5, py, pw, ph, ph * 0.4);
    const pg = ctx.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, "#66779c");
    pg.addColorStop(0.5, "#2b3550");
    pg.addColorStop(1, "#141a2a");
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,210,63,0.6)";
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,210,63,0.55)";
    for (let i = 0; i < 5; i++) ctx.fillRect(-pw * 0.5 + 7 + (i * (pw - 18)) / 5, py + ph * 0.36, (pw - 18) / 10, ph * 0.28);
  });
}

/** Cohete estilizado centrado en (cxx,cyy): nariz, cuerpo, aletas, ventana, franjas y boquilla. */
function rocketShip(ctx: CanvasRenderingContext2D, cxx: number, cyy: number, rw: number, rh: number, sy: number, sx: number, alpha: number): void {
  if (!(alpha > 0.004)) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(cxx, cyy);
  ctx.scale(Math.max(0.05, sx), Math.max(0.05, sy));
  const hw = rw * 0.5;
  // aletas
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * hw * 0.92, rh * 0.1);
    ctx.quadraticCurveTo(s * hw * 1.9, rh * 0.3, s * hw * 1.86, rh * 0.52);
    ctx.lineTo(s * hw * 1.36, rh * 0.52);
    ctx.quadraticCurveTo(s * hw * 1.2, rh * 0.36, s * hw * 0.92, rh * 0.34);
    ctx.closePath();
    const fg = ctx.createLinearGradient(s * hw, 0, s * hw * 1.9, 0);
    fg.addColorStop(0, "#f04a32");
    fg.addColorStop(1, "#9c1f24");
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = "#ffb08a";
    ctx.lineWidth = Math.max(1, rw * 0.035);
    ctx.stroke();
  }
  // cuerpo
  rr(ctx, -hw, -rh * 0.22, rw, rh * 0.76, hw * 0.35);
  const bg = ctx.createLinearGradient(-hw, 0, hw, 0);
  bg.addColorStop(0, "#7386a8");
  bg.addColorStop(0.3, "#ffffff");
  bg.addColorStop(0.62, "#dfe7f4");
  bg.addColorStop(1, "#5d6e90");
  ctx.fillStyle = bg;
  ctx.fill();
  // nariz
  ctx.beginPath();
  ctx.moveTo(-hw, -rh * 0.2);
  ctx.quadraticCurveTo(-hw * 0.92, -rh * 0.42, 0, -rh * 0.56);
  ctx.quadraticCurveTo(hw * 0.92, -rh * 0.42, hw, -rh * 0.2);
  ctx.closePath();
  const ng = ctx.createLinearGradient(-hw, 0, hw, 0);
  ng.addColorStop(0, "#c22a2a");
  ng.addColorStop(0.35, "#ff7a4a");
  ng.addColorStop(0.7, "#e8452f");
  ng.addColorStop(1, "#8e1d24");
  ctx.fillStyle = ng;
  ctx.fill();
  // franjas
  ctx.fillStyle = "#ffb347";
  ctx.fillRect(-hw * 0.98, rh * 0.24, rw * 0.98, rh * 0.075);
  ctx.fillStyle = CY;
  ctx.fillRect(-hw * 0.98, -rh * 0.175, rw * 0.98, rh * 0.04);
  // ventana
  const wr = hw * 0.44;
  ctx.beginPath();
  ctx.arc(0, -rh * 0.03, wr * 1.22, 0, TAU);
  ctx.fillStyle = "#ffd23f";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -rh * 0.03, wr, 0, TAU);
  const wg = ctx.createRadialGradient(-wr * 0.35, -rh * 0.03 - wr * 0.35, wr * 0.1, 0, -rh * 0.03, wr);
  wg.addColorStop(0, "#e6fdff");
  wg.addColorStop(0.45, "#4fd9ff");
  wg.addColorStop(1, "#0f4a7a");
  ctx.fillStyle = wg;
  ctx.fill();
  // boquilla
  ctx.beginPath();
  ctx.moveTo(-hw * 0.5, rh * 0.53);
  ctx.lineTo(hw * 0.5, rh * 0.53);
  ctx.lineTo(hw * 0.66, rh * 0.64);
  ctx.lineTo(-hw * 0.66, rh * 0.64);
  ctx.closePath();
  const ng2 = ctx.createLinearGradient(-hw * 0.66, 0, hw * 0.66, 0);
  ng2.addColorStop(0, "#2c3448");
  ng2.addColorStop(0.45, "#8b9ab8");
  ng2.addColorStop(1, "#1e2536");
  ctx.fillStyle = ng2;
  ctx.fill();
  ctx.restore();
}

/** Llama del cohete desde la boquilla (nx,ny) hacia abajo, con diamantes de choque. */
function rocketFlame(ctx: CanvasRenderingContext2D, nx: number, ny: number, fw: number, fl: number, alpha: number, turb: number): void {
  if (!(alpha > 0.004) || !(fl > 1)) return;
  ctx.save();
  ctx.translate(nx, ny);
  glow(ctx, 0, fl * 0.25, Math.max(fw * 3, fl * 0.8), "#ff9a3a", 0.55 * alpha);
  ctx.globalAlpha = clamp01(alpha);
  // llama externa
  ctx.beginPath();
  ctx.moveTo(-fw, 0);
  ctx.bezierCurveTo(-fw * (1.25 + turb * 0.2), fl * 0.42, -fw * 0.45, fl * 0.8, 0, fl);
  ctx.bezierCurveTo(fw * 0.45, fl * 0.8, fw * (1.25 - turb * 0.2), fl * 0.42, fw, 0);
  ctx.closePath();
  const og = ctx.createLinearGradient(0, 0, 0, fl);
  og.addColorStop(0, "#fff7d6");
  og.addColorStop(0.22, "#ffd23f");
  og.addColorStop(0.6, "#ff7a3a");
  og.addColorStop(1, "rgba(255,70,30,0)");
  ctx.fillStyle = og;
  ctx.fill();
  // llama interna
  ctx.beginPath();
  ctx.moveTo(-fw * 0.55, 0);
  ctx.quadraticCurveTo(-fw * 0.5, fl * 0.34, 0, fl * 0.62);
  ctx.quadraticCurveTo(fw * 0.5, fl * 0.34, fw * 0.55, 0);
  ctx.closePath();
  const ig = ctx.createLinearGradient(0, 0, 0, fl * 0.62);
  ig.addColorStop(0, "#ffffff");
  ig.addColorStop(0.5, "#fff3a8");
  ig.addColorStop(1, "rgba(255,210,63,0)");
  ctx.fillStyle = ig;
  ctx.fill();
  // diamantes de choque
  for (let i = 0; i < 3; i++) {
    const ds = fw * (0.46 - i * 0.11);
    ctx.globalAlpha = clamp01(alpha * (0.85 - i * 0.22));
    ctx.fillStyle = i === 0 ? "#ffffff" : "#ffe98a";
    diamondPath(ctx, 0, fl * (0.16 + i * 0.15), ds * 1.3, ds * 2.1);
    ctx.fill();
  }
  ctx.restore();
}

function rocketClosed(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const sh = 0.5 + 0.5 * Math.sin(t * 0.002);
  glow(ctx, x, y, Math.max(W, H) * 0.68, "#ff9a4a", 0.16 + 0.05 * sh);
  rocketPlate(d, 1);
  const RH = Math.min(H * 0.5, W * 0.42);
  const padY = y + H * 0.3;
  rocketShip(ctx, x, padY - RH * 0.64, RH * 0.4, RH, 1, 1, 1);
  glow(ctx, x, padY - 1, RH * 0.45, "#ffb066", 0.22 + 0.08 * sh);
}

function rocketSettle(d: EffectDrawCtx): void {
  const sh = 0.5 + 0.5 * Math.sin(d.t * 0.004);
  glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.6, "#ff9a4a", 0.09 + 0.05 * sh);
}

function rocketTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, ROCKET_COLS, 1.08);
  pixelTail(d, ps, ROCKET_COLS, "glow");
  const fade = (1 - clamp01(d.tail01)) ** 2;
  glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.58, "#ff9a4a", 0.09 * fade);
}

export const drawRocket: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 28, { angleMin: 0.18, angleMax: Math.PI - 0.18, speedMin: 0.3, speedMax: 0.85, sizeMin: 3.5, sizeMax: 8, delayMax: 240, drag: 1.7, gravity: 0.22, lifeMin: 0.9, lifeMax: 1.9 });
  if (d.closed) { rocketClosed(d); return; }
  if (d.inTail) { rocketTail(d, ps); return; }
  if (d.final) { rocketSettle(d); return; }

  const { ctx, x, y, W, H, u, t } = d;
  const kIn = phase(u, 0, 0.2);
  const kAct = phase(u, 0.2, 0.62);
  const openA = 1 - phase(u, 0.25, 0.48);
  const RH = Math.min(H * 0.5, W * 0.42);
  const RW = RH * 0.4;
  const padY = y + H * 0.3;
  const bin = u < 0.2 ? 0 : u < 0.3 ? 1 : u < 0.42 ? 2 : u < 0.54 ? 3 : 4;
  const flick = 0.5 + 0.5 * Math.sin(t * 0.026 + Math.sin(t * 0.007) * 2);
  const turb = wobble(kAct * 1.6 + 0.02, 6, 1.4);

  // 1) Portada opaca (cielo + plataforma) hasta ~0.25
  if (openA > 0.004) rocketPlate(d, openA);

  // 2) Física de la rampa: aplastado, vibración, estiramiento y despegue
  const hold = 1 - phase(u, 0.2, 0.28);
  const sq = 0.22 * easeInQuad(kIn) * hold;
  const lift = 0.5 * easeInCubic(kAct) + 0.5 * easeInExpo(kAct);
  const stretch = 0.34 * lift;
  const sy = 1 - sq + stretch;
  const sx = 1 + sq * 0.7 - stretch * 0.5;
  const vibA = kIn * hold;
  const vib = Math.sin(u * 300 + 0.8) * vibA * 2.6 + wobble(kAct * 0.9 + 0.001, 9, 3) * 2 * phase(kAct, 0, 0.2) * (1 - kAct);
  const up = lift * (H * 0.82 + RH * 1.3);
  const rcx = x + vib;
  const rcy = padY - RH * 0.64 * sy - up;
  const rAlpha = 1 - phase(kAct, 0.82, 1);

  // 3) Humo: bocanadas que salen de la plataforma (detrás del cohete)
  const ageS = phase(u, 0.08, 1) * d.durationMs;
  const dist = Math.max(W, H) * 0.66;
  const smokeFade = phase(u, 0.1, 0.2) * (1 - phase(u, 0.84, 1));
  const lit = phase(u, 0.2, 0.34) * (1 - phase(u, 0.6, 0.9));
  if (smokeFade > 0.004) {
    for (let i = 0; i < ps.length; i++) {
      const s = particleAt(ps[i], ageS, dist);
      if (!s || s.alpha <= 0.004) continue;
      const grow = 1 + 1.25 * clamp01((ageS - ps[i].delay) / 1400);
      const rad = Math.max(2, s.scale * grow);
      const al = clamp01(s.alpha * 0.62 * smokeFade);
      if (al <= 0.004) continue;
      const px = x + (h01(i, 3) * 2 - 1) * RW * 0.5 + s.x;
      const py = padY + RH * 0.04 + s.y * 0.6;
      const col = mixHex("#b9c3d8", "#ffb066", i % 3 === 0 ? lit : 0);
      const g = ctx.createRadialGradient(px - rad * 0.3, py - rad * 0.35, rad * 0.1, px, py, rad);
      g.addColorStop(0, mixHex(col, "#ffffff", 0.55));
      g.addColorStop(0.65, col);
      g.addColorStop(1, "rgba(90,96,120,0)");
      ctx.save();
      ctx.globalAlpha = al;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // 4) Ignición: chispas que saltan desde la boquilla
  const ign = phase(u, 0.05, 0.17) * (1 - phase(u, 0.2, 0.27));
  if (ign > 0.01) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.globalAlpha = clamp01(ign);
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 10; i++) {
      if (h01(i, bin + 7) < 0.25) continue;
      const ang = 0.3 + h01(i, bin + 1) * (Math.PI - 0.6);
      const ox = x + (h01(i, 9) * 2 - 1) * RW * 0.55;
      const len = (6 + 15 * h01(i, bin + 3)) * (0.6 + 0.4 * Math.sin(t * 0.03 + i * 1.7));
      ctx.strokeStyle = i % 2 ? "#ffe27a" : "#ff9a3a";
      ctx.beginPath();
      ctx.moveTo(ox, padY - 1);
      ctx.lineTo(ox + Math.cos(ang) * len, padY - 1 + Math.sin(ang) * len * 0.6);
      ctx.stroke();
    }
    ctx.restore();
    glow(ctx, x, padY - 2, RW * 2.2, "#ff9a3a", 0.7 * ign);
  }

  // 5) Onda de choque y destello de despegue
  const fk = phase(u, 0.21, 0.5);
  if (fk > 0 && fk < 1) {
    const e = easeOutExpo(fk);
    ctx.save();
    ctx.globalAlpha = clamp01((1 - fk) * 0.8);
    ctx.strokeStyle = "#fff3c4";
    ctx.lineWidth = 3.2 * (1 - fk) + 0.6;
    ring(ctx, x, padY + RH * 0.08, W * (0.1 + 0.56 * e), H * (0.04 + 0.22 * e), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = clamp01((1 - fk) * 0.5);
    ctx.strokeStyle = "#ff9a4a";
    ctx.lineWidth = 2;
    ring(ctx, x, padY + RH * 0.08, W * (0.06 + 0.34 * e), H * (0.025 + 0.13 * e), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  glow(ctx, x, padY - RH * 0.1, W * 0.75, "#ffd23f", 0.75 * pulseBell(u, 0.225, 0.045) + 0.3 * pulseBell(u, 0.29, 0.05));

  // 6) Líneas de velocidad
  const sl = phase(u, 0.24, 0.3) * (1 - phase(u, 0.56, 0.68));
  if (sl > 0.01) {
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const lx = x + (h01(i, 51) * 2 - 1) * W * 0.43;
      const sp = (kAct * 2.6 + h01(i, 53)) % 1;
      const len = H * (0.1 + 0.16 * h01(i, 55));
      const ly = y - H * 0.46 + sp * H * 1.05;
      ctx.globalAlpha = clamp01(sl * (1 - Math.abs(sp - 0.5) * 1.6) * 0.7);
      ctx.strokeStyle = i % 3 === 0 ? "#ffd23f" : "#e6f2ff";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7) Llama + cohete (estirable, sale disparado por arriba)
  if (rAlpha > 0.004) {
    const nozzleY = rcy + RH * 0.64 * sy;
    const throttle = clamp01(kIn * 0.28 + phase(u, 0.2, 0.26) * 0.9 + pulseBell(u, 0.23, 0.05) * 0.5) * (1 - phase(u, 0.6, 0.74));
    const fl = RH * (0.28 + 0.95 * throttle) * (0.88 + 0.12 * flick);
    const fw = RW * 0.5 * (0.8 + 0.2 * flick) * (0.65 + 0.35 * throttle);
    rocketFlame(ctx, rcx, nozzleY, fw, fl, rAlpha * (0.35 + 0.65 * clamp01(throttle * 1.5)), turb);
    rocketShip(ctx, rcx, rcy, RW, RH, sy, sx, rAlpha);
  }

  // 8) Columna de humo/halo que sube y se disipa
  const col = phase(u, 0.34, 0.56) * (1 - phase(u, 0.8, 1));
  if (col > 0.01) {
    const rise = phase(u, 0.34, 1) * H * 0.34;
    glow(ctx, x, y + H * 0.18 - rise, W * 0.5, "#ffb066", 0.26 * col);
    glow(ctx, x, y - H * 0.1 - rise * 0.4, W * 0.36, "#fff3c4", 0.2 * col);
  }
};

/* ───────────────────────────── TELEPORT ───────────────────────────── */

function tpPlate(d: EffectDrawCtx, a: number): void {
  withPlate(d, a, Math.max(8, Math.min(d.W, d.H) * 0.18), "#2c1f6e", "#181040", "#0a0620", VIO, (ctx, w2, h2, al) => {
    const py = h2 * 0.28;
    const bg = ctx.createLinearGradient(-w2 * 0.22, 0, w2 * 0.22, 0);
    bg.addColorStop(0, "rgba(46,242,255,0)");
    bg.addColorStop(0.5, "rgba(122,240,255,0.24)");
    bg.addColorStop(1, "rgba(157,107,255,0)");
    ctx.fillStyle = bg;
    ctx.fillRect(-w2 * 0.22, -h2 * 0.5, w2 * 0.44, h2 * 0.78);
    glow(ctx, 0, py, w2 * 0.36, VIO, 0.55 * al);
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = i === 0 ? "rgba(46,242,255,0.7)" : i === 1 ? "rgba(157,107,255,0.65)" : "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1.8;
      ring(ctx, 0, py, w2 * (0.32 - 0.075 * i), h2 * (0.125 - 0.028 * i), 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(159,248,255,0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a2 = (i / 8) * TAU;
      ctx.moveTo(Math.cos(a2) * w2 * 0.255, py + Math.sin(a2) * h2 * 0.094);
      ctx.lineTo(Math.cos(a2) * w2 * 0.3, py + Math.sin(a2) * h2 * 0.112);
    }
    ctx.stroke();
    const rg = ctx.createRadialGradient(0, -h2 * 0.32, 0, 0, -h2 * 0.32, h2 * 0.62);
    rg.addColorStop(0, "rgba(157,107,255,0.4)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(-w2 * 0.5, -h2 * 0.5, w2, h2 * 0.8);
    for (let i = 0; i < 8; i++) {
      ctx.globalAlpha = clamp01(al * (0.3 + 0.5 * h01(i, 61)));
      ctx.fillStyle = i % 3 === 0 ? "#c9b3ff" : "#d6faff";
      ctx.fillRect((h01(i, 63) * 2 - 1) * w2 * 0.42, -h2 * 0.44 + h01(i, 67) * h2 * 0.4, 2, 2);
    }
  });
}

function tpClosed(d: EffectDrawCtx): void {
  const sh = 0.5 + 0.5 * Math.sin(d.t * 0.002);
  glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.7, VIO, 0.22 + 0.07 * sh);
  tpPlate(d, 1);
}

function tpSettle(d: EffectDrawCtx): void {
  const sh = 0.5 + 0.5 * Math.sin(d.t * 0.004);
  const { ctx, x, y, W, H } = d;
  glow(ctx, x, y, Math.max(W, H) * 0.6, VIO, 0.1 + 0.05 * sh);
  glow(ctx, x, y + H * 0.28, W * 0.3, CY, 0.08 + 0.05 * sh);
}

function tpTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, TELEPORT_COLS, 1.06);
  pixelTail(d, ps, TELEPORT_COLS, "sq");
  const fade = (1 - clamp01(d.tail01)) ** 2;
  glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.6, VIO, 0.1 * fade);
}

export const drawTeleport: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 26, { speedMin: 0.4, speedMax: 1.05, sizeMin: 2.5, sizeMax: 5.5, delayMax: 220, drag: 2, gravity: -0.06, spinMax: 4 });
  if (d.closed) { tpClosed(d); return; }
  if (d.inTail) { tpTail(d, ps); return; }
  if (d.final) { tpSettle(d); return; }

  const { ctx, x, y, w, h, W, H, u, t } = d;
  const openA = 1 - phase(u, 0.22, 0.46);
  const kIn = phase(u, 0, 0.2);
  const kSet = phase(u, 0.56, 1);
  const padY = y + H * 0.28;
  const padRx = W * 0.32;
  const padRy = Math.max(3, H * 0.125);
  const bin = u < 0.2 ? 0 : u < 0.28 ? 1 : u < 0.36 ? 2 : u < 0.44 ? 3 : u < 0.52 ? 4 : u < 0.62 ? 5 : 6;
  const shim = 0.5 + 0.5 * Math.sin(t * 0.005);
  const charge = clamp01(kIn * 0.9 + pulseBell(u, 0.215, 0.04) * 0.6);
  const demat = phase(u, 0.2, 0.44); // desmaterializa: barrido sube
  const remat = phase(u, 0.44, 0.66); // re-materializa: barrido baja con rebote
  const beamA = clamp01(
    charge * (1 - phase(u, 0.46, 0.68)) + pulseBell(u, 0.215, 0.045) * 0.9 + pulseBell(u, 0.5, 0.055) * 0.75,
  );

  // 1) Portada opaca (cámara de teletransporte)
  if (openA > 0.004) tpPlate(d, openA);

  // 2) Haz vertical: carga fino → destello ancho → columna
  if (beamA > 0.01) {
    const wide = pulseBell(u, 0.225, 0.05);
    const bw = W * (0.05 + 0.24 * wide + 0.05 * demat * (1 - remat) + 0.03 * shim);
    const top = y - H * 0.56;
    const bg = ctx.createLinearGradient(x - bw * 0.5, 0, x + bw * 0.5, 0);
    bg.addColorStop(0, "rgba(46,242,255,0)");
    bg.addColorStop(0.32, "rgba(46,242,255,0.5)");
    bg.addColorStop(0.5, "rgba(230,252,255,0.92)");
    bg.addColorStop(0.68, "rgba(157,107,255,0.5)");
    bg.addColorStop(1, "rgba(157,107,255,0)");
    ctx.save();
    ctx.globalAlpha = clamp01(beamA * 0.85);
    ctx.fillStyle = bg;
    ctx.fillRect(x - bw * 0.5, top, bw, padY + padRy * 0.2 - top);
    ctx.restore();
    glow(ctx, x, y, W * (0.3 + 0.14 * wide), CY, 0.24 * beamA);
  }

  // 3) Anillos de la plataforma: segmentos que se llenan, giran y asientan con resorte
  const ringIn = phase(u, 0, 0.08);
  if (ringIn > 0.01) {
    const rot = u * 10 + t * 0.0013;
    const set = spring(kSet * 0.8, 6, 13);
    const scaleR = lerp(1, 1.06, phase(u, 0.2, 0.44)) + 0.16 * (set - 1);
    const ringFade = ringIn * (1 - phase(u, 0.9, 1));
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const segs = 4 + i * 2;
      const fillN = charge * segs + phase(u, 0.2, 0.44) * 0.5;
      const rx = padRx * (1.18 - 0.2 * i) * scaleR;
      const ry = padRy * (1.18 - 0.2 * i) * scaleR;
      const dir = i % 2 ? -1 : 1;
      ctx.lineWidth = Math.max(1.6, 3.2 - i * 0.6);
      ctx.strokeStyle = i === 0 ? CY : i === 1 ? VIO : "#e6dcff";
      for (let s = 0; s < segs; s++) {
        const vis = clamp01(fillN - s);
        if (vis <= 0.01) break;
        const a0 = rot * dir * (1 + i * 0.35) + (s / segs) * TAU;
        ctx.globalAlpha = clamp01((0.35 + 0.55 * charge) * ringFade * (i === 1 ? 0.95 : 0.6 + 0.4 * shim));
        ring(ctx, x, padY, rx, ry, a0, a0 + (TAU / segs) * 0.72 * vis);
        ctx.stroke();
      }
    }
    ctx.restore();
    glow(ctx, x, padY, padRx * 1.5, mixHex(VIO, CY, 0.4), (0.25 + 0.35 * charge) * ringIn * (1 - phase(u, 0.86, 1)));
  }

  // 4) Partículas que convergen hacia la plataforma (anticipación)
  const conv = phase(u, 0.015, 0.24);
  if (conv > 0 && conv < 1) {
    ctx.save();
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      const dly = h01(i, 71) * 0.3;
      const cv = phase(conv, dly, Math.min(1, dly + 0.62));
      if (cv <= 0 || cv >= 1) continue;
      const rad = lerp(Math.max(W, H) * 0.66 * (0.55 + 0.45 * h01(i, 73)), padRx * 0.12, easeInCubic(cv));
      const ang = p.angle + cv * 0.9;
      const px = x + Math.cos(ang) * rad;
      const py = padY + Math.sin(ang) * rad * 0.42;
      const al = clamp01(Math.sin(cv * Math.PI) * 1.5) * (0.55 + 0.45 * h01(i, 75));
      const col = TELEPORT_COLS[i % TELEPORT_COLS.length] || CY;
      if (i % 4 === 0) { glow(ctx, px, py, 4 + p.size * 0.9, col, al * 0.8); continue; }
      const sz = Math.max(1.6, p.size * (0.55 + 0.45 * (1 - cv)));
      ctx.globalAlpha = al;
      ctx.fillStyle = col;
      ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  // 5) Ondas expansivas: disparo del haz y re-materialización con rebote elástico
  const s1 = phase(u, 0.2, 0.5);
  if (s1 > 0 && s1 < 1) {
    const e = easeOutExpo(s1);
    ctx.save();
    ctx.globalAlpha = clamp01((1 - s1) * 0.85);
    ctx.strokeStyle = CY_HI;
    ctx.lineWidth = 3.4 * (1 - s1) + 0.6;
    ring(ctx, x, padY, padRx * (0.5 + 1.7 * e), padRy * (0.5 + 1.7 * e), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = clamp01((1 - s1) * 0.55);
    ctx.strokeStyle = VIO;
    ctx.lineWidth = 2.2;
    ring(ctx, x, padY, padRx * (0.3 + 1.1 * e), padRy * (0.3 + 1.1 * e), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  const s2 = phase(u, 0.45, 0.8);
  if (s2 > 0 && s2 < 1) {
    const e = easeOutElastic(Math.min(1, s2 * 1.05));
    ctx.save();
    ctx.globalAlpha = clamp01((1 - s2) * 0.9);
    ctx.strokeStyle = "#e6dcff";
    ctx.lineWidth = 3 * (1 - s2) + 0.6;
    ring(ctx, x, padY, padRx * (0.35 + 1.4 * e), padRy * (0.35 + 1.4 * e), 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = clamp01((1 - s2) * 0.6);
    ctx.strokeStyle = CY;
    ctx.lineWidth = 2;
    ring(ctx, x, lerp(y + h * 0.3, y - H * 0.55, easeOutExpo(s2)), W * (0.16 + 0.12 * (1 - s2)), H * 0.05, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 6) Desmaterialización: barrido ascendente + píxeles succionados por el haz
  if (demat > 0 && demat < 1) {
    const scanY = lerp(y + h * 0.52, y - h * 0.52, easeInQuad(demat));
    ctx.save();
    const topY = Math.max(y - h * 0.5, scanY);
    const botY = y + h * 0.5;
    if (botY > topY) {
      const fg = ctx.createLinearGradient(0, topY, 0, botY);
      fg.addColorStop(0, "rgba(230,252,255,0.65)");
      fg.addColorStop(0.25, "rgba(46,242,255,0.35)");
      fg.addColorStop(1, "rgba(157,107,255,0.45)");
      ctx.globalAlpha = clamp01(0.5 + 0.4 * shim);
      ctx.fillStyle = fg;
      ctx.fillRect(x - w * 0.5, topY, w, botY - topY);
    }
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#f2feff";
    ctx.fillRect(x - w * 0.52, scanY - 1.4, w * 1.04, 2.8);
    ctx.restore();
    glow(ctx, x, scanY, w * 0.55, CY, 0.7);
    for (let i = 0; i < 26; i++) {
      const lk = (demat * 2.2 + h01(i, 81)) % 1;
      const px = x + (h01(i, 83) * 2 - 1) * w * 0.48 * (1 - lk * 0.55);
      const py = lerp(y + h * 0.5, y - H * 0.62, easeInQuad(lk));
      const al = clamp01(Math.sin(lk * Math.PI) * 1.3) * (1 - lk * 0.4);
      const col = TELEPORT_COLS[(i + bin) % TELEPORT_COLS.length] || CY;
      const sz = Math.max(1.6, (2.2 + 3.4 * h01(i, 85)) * (0.6 + 0.4 * lk));
      if (i % 5 === 0) { glow(ctx, px, py, sz * 2.4, col, al * 0.8); continue; }
      ctx.save();
      ctx.globalAlpha = clamp01(al);
      ctx.fillStyle = col;
      ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      ctx.restore();
    }
  }

  // 7) Re-materialización: barrido descendente con estela
  if (remat > 0 && remat < 1) {
    const scanY = lerp(y - h * 0.5, y + h * 0.5, easeOutQuad(remat));
    const hgt = Math.max(0, Math.min(h * 0.3, scanY - (y - h * 0.5)));
    ctx.save();
    const fg = ctx.createLinearGradient(0, scanY - h * 0.3, 0, scanY);
    fg.addColorStop(0, "rgba(157,107,255,0)");
    fg.addColorStop(0.7, "rgba(122,240,255,0.4)");
    fg.addColorStop(1, "rgba(255,255,255,0.75)");
    ctx.globalAlpha = clamp01((1 - remat) * 1.2 + 0.25);
    ctx.fillStyle = fg;
    ctx.fillRect(x - w * 0.52, scanY - hgt, w * 1.04, hgt);
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - w * 0.52, scanY - 1.3, w * 1.04, 2.6);
    ctx.restore();
    glow(ctx, x, scanY, w * 0.6, VIO, 0.6 * (1 - remat * 0.5));
  }

  // 8) Arcos eléctricos alrededor del haz
  const arcA = phase(u, 0.19, 0.24) * (1 - phase(u, 0.58, 0.7));
  if (arcA > 0.01) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      if (h01(i + 5, bin) < 0.22) continue;
      const side = i % 2 ? 1 : -1;
      const spread = W * (0.14 + 0.12 * h01(i, bin + 91));
      const y0 = y - H * 0.5 * (0.55 + 0.4 * h01(i, 93));
      const y1 = padY + padRy * 0.1;
      ctx.globalAlpha = clamp01(arcA * (0.5 + 0.5 * h01(i, bin + 95)));
      ctx.strokeStyle = i % 2 ? CY_HI : "#ffffff";
      ctx.lineWidth = 1.6 + 0.8 * h01(i, bin + 97);
      ctx.beginPath();
      ctx.moveTo(x + side * spread * 0.25, y0);
      for (let k = 1; k <= 6; k++) {
        const f = k / 6;
        const env = Math.sin(f * Math.PI);
        const off = (h01(i * 13 + k, bin + 99) * 2 - 1) * spread * env + side * spread * 0.35 * env;
        ctx.lineTo(x + off, lerp(y0, y1, f));
      }
      ctx.stroke();
      glow(ctx, x + side * spread * 0.3, lerp(y0, y1, 0.5), spread * 0.9, CY, 0.22 * arcA);
    }
    ctx.restore();
  }

  // 9) Destellos: disparo del haz y re-materialización con sobreimpulso
  const fl1 = pulseBell(u, 0.215, 0.04);
  const fl2 = pulseBell(u, 0.47, 0.04);
  if (fl1 > 0.01) {
    glow(ctx, x, padY, W * 0.85, CY_HI, 0.9 * fl1);
    glow(ctx, x, y, W * 0.6, "#ffffff", 0.55 * fl1);
  }
  if (fl2 > 0.01) {
    glow(ctx, x, y, W * 0.8, "#e6dcff", 0.85 * fl2);
    glow(ctx, x, y, W * 0.45, "#ffffff", 0.6 * fl2);
    drawSparkle(ctx, x - w * 0.42, y - h * 0.4, Math.min(w, h) * 0.16 * fl2, 0.2, "#ffffff", fl2);
    drawSparkle(ctx, x + w * 0.42, y - h * 0.34, Math.min(w, h) * 0.11 * fl2, 0.5, CY_HI, fl2);
  }

  // 10) Asentamiento: halo de la plataforma que se apaga
  const stA = phase(u, 0.6, 0.84) * (1 - phase(u, 0.9, 1));
  if (stA > 0.01) glow(ctx, x, padY, padRx * 1.7, mixHex(VIO, CY, 0.35), stA * (0.22 + 0.06 * shim));
};