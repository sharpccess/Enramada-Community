/**
 * Efectos de fantasía (3): cofre del tesoro (chest), poción (potion) y
 * reliquia (relic). Coreografía multi-fase con física (anticipación 0–0.20,
 * acción 0.20–0.55, impacto 0.55–0.80, asentamiento 0.80–1.00 y cola residual)
 * en Canvas 2D puro: sin estado de módulo, determinista (rng consumido en orden
 * fijo antes de ramificar) y compatible con contextos 2D falsos (sólo métodos y
 * propiedades estándar, sin valores no finitos).
 *
 * La cáscara opaca cubre toda la caja W×H con un objeto rico mientras u ≤ 0.22
 * y en `closed`; al abrirse las piezas se separan revelando el contenido y en
 * `final`/`inTail` sólo quedan adornos translúcidos.
 */
import {
  clamp01,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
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

/* ========================================================================== */
/* Helpers locales                                                             */
/* ========================================================================== */

const PI = Math.PI;
type Stop = readonly [number, string];
type Fill = string | CanvasGradient;

function fin(v: number, f = 0): number {
  return Number.isFinite(v) ? v : f;
}
/** Medida/radio seguro para canvas: finito y > 0.01. */
function pos(v: number): number {
  return Number.isFinite(v) && v > 0.01 ? v : 0.01;
}
/** Multiplica el alfa global actual (dentro de un save). */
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
function fillRR(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: Fill, alpha = 1): void {
  if (!(w > 0.01) || !(h > 0.01) || !(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  rr(ctx, fin(x), fin(y), w, h, Math.max(0, fin(r)));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}
function strokeRR(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, col: string, lw: number, alpha = 1): void {
  if (!(w > 0.01) || !(h > 0.01) || !(alpha > 0.004)) return;
  ctx.save();
  ga(ctx, alpha);
  rr(ctx, fin(x), fin(y), w, h, Math.max(0, fin(r)));
  ctx.strokeStyle = col;
  ctx.lineWidth = pos(lw);
  ctx.stroke();
  ctx.restore();
}
/** Destello radial de 4 puntas + núcleo. */
function twinkle(ctx: CanvasRenderingContext2D, px: number, py: number, r: number, col: string, alpha: number, rot = 0): void {
  if (!(r > 0.05) || !(alpha > 0.004)) return;
  glow(ctx, px, py, r * 1.25, col, alpha * 0.55);
  drawSparkle(ctx, px, py, r, rot, col, alpha);
}

/* ========================================================================== */
/* 1) Cofre del tesoro                                                         */
/* ========================================================================== */

const GOLD = "#ffd76a";
const CHEST_COLS = ["#ffd76a", "#fff3c4", "#ffb347", "#ffe9a0"];
const GEM_COLS = ["#ff5a8a", "#6ae0ff", "#9dff6a", "#ffb347"];
const POTION_COLS = ["#b98cff", "#7af0ff", "#e0d0ff", "#9dffd8"];
const MINT = "#8df2ff";
const RELIC_COLS = ["#ffd76a", "#fff3c4", "#ffb347", "#bfefff"];

interface ChestGeo {
  bw: number;
  yT: number;
  yB: number;
  lidH: number;
}
function chestGeo(W: number, H: number): ChestGeo {
  return { bw: W * 0.82, yT: -H * 0.02, yB: H * 0.33, lidH: H * 0.29 };
}

/** Panel de fondo opaco del cofre: cubre exactamente W×H. */
function chestPlate(ctx: CanvasRenderingContext2D, W: number, H: number, hot: number): void {
  const r = Math.min(W, H) * 0.15;
  const h = clamp01(hot);
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#3d2513"], [0.5, "#261509"], [1, "#130a04"]]);
  ctx.fill();
  ctx.save();
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.clip();
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = Math.max(1, H * 0.014);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-W * 0.5, i * H * 0.16);
    ctx.lineTo(W * 0.5, i * H * 0.16);
    ctx.stroke();
  }
  ctx.fillStyle = rad(ctx, 0, -H * 0.04, Math.max(W, H) * 0.62, [
    [0, `rgba(255,214,110,${(0.26 + 0.4 * h).toFixed(3)})`],
    [0.55, "rgba(255,170,60,0.08)"],
    [1, "rgba(255,170,60,0)"],
  ]);
  ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
  ctx.restore();
  strokeRR(ctx, -W * 0.5 + 1.5, -H * 0.5 + 1.5, W - 3, H - 3, r, mixHex("#8a5a22", "#ffe08a", 0.25 + 0.65 * h), Math.max(1.8, Math.min(W, H) * 0.028));
  strokeRR(ctx, -W * 0.5 + W * 0.035, -H * 0.5 + H * 0.045, W * 0.93, H * 0.91, r * 0.7, "rgba(255,224,150,0.28)", Math.max(1, Math.min(W, H) * 0.012));
}

/** Cuerpo de madera con flejes de hierro, plinto y placa de cerradura. */
function chestBody(ctx: CanvasRenderingContext2D, W: number, H: number, hot: number): void {
  const { bw, yT, yB } = chestGeo(W, H);
  const hw = bw * 0.5;
  const bh = yB - yT;
  const h = clamp01(hot);
  /* plinto y patas */
  fillRR(ctx, -hw * 1.1, yB - H * 0.015, bw * 1.1, H * 0.1, H * 0.024, lin(ctx, 0, yB, 0, yB + H * 0.09, [[0, "#5a5f70"], [0.35, "#2c303c"], [1, "#101219"]]));
  fillRR(ctx, -hw * 1.12, yB + H * 0.055, bw * 0.2, H * 0.05, H * 0.014, "#16181f");
  fillRR(ctx, hw * 1.12 - bw * 0.2, yB + H * 0.055, bw * 0.2, H * 0.05, H * 0.014, "#16181f");
  /* madera */
  rr(ctx, -hw, yT, bw, bh, H * 0.03);
  ctx.fillStyle = lin(ctx, 0, yT, 0, yB, [[0, "#b8742c"], [0.35, "#8f5520"], [0.72, "#5f3413"], [1, "#3a1f0a"]]);
  ctx.fill();
  ctx.save();
  rr(ctx, -hw, yT, bw, bh, H * 0.03);
  ctx.clip();
  ctx.lineWidth = Math.max(0.8, H * 0.016);
  for (let i = 1; i < 3; i++) {
    const yy = yT + (bh * i) / 3;
    ctx.beginPath();
    ctx.moveTo(-hw, yy);
    ctx.lineTo(hw, yy);
    ctx.strokeStyle = "rgba(30,14,4,0.55)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-hw, yy + H * 0.012);
    ctx.lineTo(hw, yy + H * 0.012);
    ctx.strokeStyle = "rgba(255,200,120,0.2)";
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(40,18,4,0.3)";
  ctx.lineWidth = Math.max(0.8, H * 0.008);
  for (let i = 0; i < 4; i++) {
    const gx = -hw * 0.7 + i * hw * 0.42;
    ctx.beginPath();
    ctx.moveTo(gx, yT + bh * 0.08);
    ctx.quadraticCurveTo(gx + hw * 0.08, yT + bh * 0.5, gx, yB - bh * 0.06);
    ctx.stroke();
  }
  /* sombra bajo la tapa + luz cálida que brota */
  ctx.fillStyle = lin(ctx, 0, yT, 0, yT + bh * 0.28, [[0, "rgba(10,4,0,0.6)"], [1, "rgba(10,4,0,0)"]]);
  ctx.fillRect(-hw, yT, bw, bh * 0.28);
  if (h > 0.01) {
    ctx.fillStyle = lin(ctx, 0, yT, 0, yT + bh * 0.55, [[0, `rgba(255,214,110,${(0.6 * h).toFixed(3)})`], [1, "rgba(255,214,110,0)"]]);
    ctx.fillRect(-hw, yT, bw, bh * 0.55);
  }
  ctx.restore();
  /* flejes de hierro con remaches */
  const strap = (cx: number, sw: number): void => {
    fillRR(ctx, cx - sw * 0.5, yT, sw, bh, sw * 0.2, lin(ctx, cx - sw * 0.5, 0, cx + sw * 0.5, 0, [[0, "#14161d"], [0.3, "#565b6c"], [0.55, "#2a2d38"], [1, "#0c0e13"]]));
    for (let j = 0; j < 3; j++) {
      const ry = yT + bh * (0.2 + j * 0.3);
      fillEll(ctx, cx, ry, Math.max(1.2, sw * 0.22), Math.max(1.2, sw * 0.22), "#0c0e13");
      fillEll(ctx, cx - sw * 0.06, ry - sw * 0.05, Math.max(0.8, sw * 0.11), Math.max(0.8, sw * 0.11), "#c9d0e0", 0.8);
    }
  };
  strap(-hw * 0.64, bw * 0.09);
  strap(hw * 0.64, bw * 0.09);
  strap(-hw + bw * 0.036, bw * 0.075);
  strap(hw - bw * 0.036, bw * 0.075);
  /* moldura dorada inferior */
  fillRR(ctx, -hw, yB - H * 0.036, bw, H * 0.036, H * 0.012, lin(ctx, 0, yB - H * 0.036, 0, yB, [[0, "#fff0b0"], [0.45, "#e0a52c"], [1, "#7a4c10"]]));
  /* placa de cerradura */
  const lw = W * 0.15;
  const lh = H * 0.2;
  const lx = -lw * 0.5;
  const ly = yT - H * 0.035;
  const lr = Math.min(lw, lh) * 0.28;
  fillRR(ctx, lx, ly, lw, lh, lr, lin(ctx, lx, ly, lx + lw, ly + lh, [[0, "#fff2b8"], [0.4, "#f0b93c"], [0.8, "#a86a16"], [1, "#6a3e0a"]]));
  strokeRR(ctx, lx, ly, lw, lh, lr, "#4a2a08", Math.max(1, W * 0.012));
  strokeRR(ctx, lx + lw * 0.14, ly + lh * 0.12, lw * 0.72, lh * 0.76, lr * 0.7, "rgba(255,246,200,0.7)", Math.max(0.8, W * 0.008));
  fillEll(ctx, 0, ly + lh * 0.42, lw * 0.14, lw * 0.14, "#1c0f05");
  ctx.beginPath();
  ctx.moveTo(-lw * 0.08, ly + lh * 0.45);
  ctx.lineTo(lw * 0.08, ly + lh * 0.45);
  ctx.lineTo(lw * 0.13, ly + lh * 0.74);
  ctx.lineTo(-lw * 0.13, ly + lh * 0.74);
  ctx.closePath();
  ctx.fillStyle = "#1c0f05";
  ctx.fill();
  if (h > 0.02) fillEll(ctx, 0, ly + lh * 0.52, lw * 0.1, lw * 0.1, "#ffe9a0", 0.85 * h);
}

/** Candado exagonal dorado centrado en el origen. */
function padlock(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const pw = W * 0.105;
  const ph = H * 0.105;
  ctx.strokeStyle = "#0f1118";
  ctx.lineWidth = Math.max(2.2, pw * 0.34);
  ctx.beginPath();
  ctx.arc(0, -ph * 0.36, pw * 0.3, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = "#c3cbdc";
  ctx.lineWidth = Math.max(1.4, pw * 0.2);
  ctx.beginPath();
  ctx.arc(0, -ph * 0.36, pw * 0.3, Math.PI, 0);
  ctx.stroke();
  fillRR(ctx, -pw * 0.5, -ph * 0.36, pw, ph * 0.72, pw * 0.18, lin(ctx, -pw * 0.5, -ph * 0.36, pw * 0.5, ph * 0.36, [[0, "#fff2b8"], [0.35, "#f2bb3e"], [0.75, "#b06e18"], [1, "#6a3e0a"]]));
  strokeRR(ctx, -pw * 0.5, -ph * 0.36, pw, ph * 0.72, pw * 0.18, "#4a2a08", Math.max(1, pw * 0.1));
  fillEll(ctx, 0, -ph * 0.02, pw * 0.13, pw * 0.13, "#2a1606");
  ctx.beginPath();
  ctx.moveTo(-pw * 0.08, -ph * 0.02);
  ctx.lineTo(pw * 0.08, -ph * 0.02);
  ctx.lineTo(pw * 0.12, ph * 0.2);
  ctx.lineTo(-pw * 0.12, ph * 0.2);
  ctx.closePath();
  ctx.fillStyle = "#2a1606";
  ctx.fill();
  fillEll(ctx, -pw * 0.2, -ph * 0.22, pw * 0.14, ph * 0.05, "rgba(255,255,255,0.6)", 1, -0.3);
}

/** Tapa abovedada en coordenadas locales: bisagra en (0,0), se extiende hacia +x. */
function chestLid(ctx: CanvasRenderingContext2D, W: number, H: number, hot: number): void {
  const { bw, lidH } = chestGeo(W, H);
  const topY = -lidH * 1.28;
  const h = clamp01(hot);
  const lidPath = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(0, topY, bw * 0.5, topY);
    ctx.quadraticCurveTo(bw, topY, bw, 0);
    ctx.closePath();
  };
  lidPath();
  ctx.fillStyle = lin(ctx, 0, topY, 0, 0, [[0, "#c78336"], [0.3, "#9a5c24"], [0.7, "#6a3a15"], [1, "#3c2009"]]);
  ctx.fill();
  ctx.save();
  lidPath();
  ctx.clip();
  fillEll(ctx, bw * 0.42, topY * 0.95, bw * 0.3, lidH * 0.34, "rgba(255,220,150,0.35)", 1, -0.3);
  const bxs = [bw * 0.07, bw * 0.5, bw * 0.93];
  for (let i = 0; i < bxs.length; i++) {
    const bx = bxs[i];
    const sw = bw * (i === 1 ? 0.1 : 0.085);
    ctx.fillStyle = lin(ctx, bx - sw * 0.5, 0, bx + sw * 0.5, 0, [[0, "#14161d"], [0.32, "#5a6072"], [0.58, "#2a2d38"], [1, "#0c0e13"]]);
    ctx.fillRect(bx - sw * 0.5, topY - 2, sw, -topY + 4);
    for (let j = 0; j < 3; j++) {
      const ry = topY * (0.2 + j * 0.3);
      fillEll(ctx, bx, ry, Math.max(1.2, sw * 0.22), Math.max(1.2, sw * 0.22), "#0c0e13");
      fillEll(ctx, bx - sw * 0.06, ry - sw * 0.05, Math.max(0.8, sw * 0.11), Math.max(0.8, sw * 0.11), "#c9d0e0", 0.8);
    }
  }
  ctx.fillStyle = lin(ctx, 0, -lidH * 0.2, 0, 0, [[0, "rgba(0,0,0,0)"], [1, "rgba(10,4,0,0.5)"]]);
  ctx.fillRect(0, -lidH * 0.2, bw, lidH * 0.2);
  if (h > 0.01) {
    ctx.fillStyle = `rgba(255,224,140,${(0.55 * h).toFixed(3)})`;
    ctx.fillRect(0, -lidH * 0.05, bw, lidH * 0.05);
  }
  ctx.restore();
  fillRR(ctx, -bw * 0.005, -lidH * 0.09, bw * 1.01, lidH * 0.11, lidH * 0.03, lin(ctx, 0, -lidH * 0.09, 0, lidH * 0.02, [[0, "#fff0b0"], [0.5, "#e0a52c"], [1, "#7a4c10"]]));
  lidPath();
  ctx.strokeStyle = "#3a1e08";
  ctx.lineWidth = Math.max(1.2, H * 0.014);
  ctx.stroke();
  fillEll(ctx, bw * 0.5, topY * 0.94, bw * 0.075, bw * 0.075, "#3a1e08");
  fillEll(ctx, bw * 0.5, topY * 0.94, bw * 0.06, bw * 0.06, lin(ctx, bw * 0.44, topY * 0.94 - bw * 0.06, bw * 0.56, topY * 0.94 + bw * 0.06, [[0, "#fff6c8"], [0.5, "#f0b93c"], [1, "#8a5612"]]));
  fillEll(ctx, bw * 0.5 - bw * 0.02, topY * 0.94 - bw * 0.022, bw * 0.02, bw * 0.02, "#ffffff", 0.8);
}

/** Haces de luz en abanico que salen de la boca del cofre (additivo). */
function chestShards(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, t: number, mouthY: number): void {
  const k = phase(u, 0.205, 0.5);
  if (k <= 0) return;
  const grow = easeOutExpo(k);
  const fade = 1 - phase(u, 0.5, 0.82);
  if (fade <= 0.004) return;
  const R = Math.max(W, H);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ga(ctx, fade * 0.9);
  for (let i = 0; i < 9; i++) {
    const a = -PI * 0.5 + (i - 4) * 0.27 + Math.sin(t * 0.003 + i * 1.4) * 0.05;
    const r0 = H * 0.03 + grow * R * (0.1 + 0.04 * (i % 2));
    const len = grow * R * (0.2 + 0.1 * ((i * 7) % 4) / 3) * fade;
    const wd = W * 0.022 * (1 - 0.5 * (1 - fade));
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const bx = ca * r0;
    const by = mouthY + sa * r0;
    const tipX = ca * (r0 + len);
    const tipY = mouthY + sa * (r0 + len);
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(bx - sa * wd, by + ca * wd);
    ctx.lineTo(bx + sa * wd, by - ca * wd);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, bx, by, tipX, tipY, [[0, "rgba(255,250,220,0.95)"], [0.6, "rgba(255,214,100,0.6)"], [1, "rgba(255,190,70,0)"]]);
    ctx.fill();
  }
  ctx.restore();
}

function chestParticle(ctx: CanvasRenderingContext2D, px: number, py: number, s: number, rot: number, a: number, variant: number, i: number): void {
  if (!(s > 0.05) || !(a > 0.004)) return;
  const kind = variant % 4;
  if (kind === 0) {
    /* gema facetada */
    ctx.save();
    ga(ctx, a);
    ctx.translate(px, py);
    ctx.rotate(rot);
    diamondPath(ctx, 0, 0, s * 2.6, s * 2.1);
    ctx.fillStyle = GEM_COLS[variant % 3];
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = Math.max(0.8, s * 0.22);
    ctx.stroke();
    diamondPath(ctx, -s * 0.25, -s * 0.2, s * 0.8, s * 0.7);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fill();
    ctx.restore();
  } else if (kind === 1) {
    /* moneda de oro girando */
    const cw = Math.max(0.25, Math.abs(Math.cos(rot * 1.3)));
    ctx.save();
    ga(ctx, a);
    ctx.translate(px, py);
    ctx.rotate(rot * 0.25);
    ell(ctx, 0, 0, s * 2.1 * cw, s * 2.1);
    ctx.fillStyle = lin(ctx, -s * 2, -s * 2, s * 2, s * 2, [[0, "#fff6c0"], [0.45, "#ffcc4d"], [1, "#b8761a"]]);
    ctx.fill();
    ctx.strokeStyle = "#7a4a10";
    ctx.lineWidth = Math.max(0.8, s * 0.22);
    ctx.stroke();
    fillEll(ctx, -s * 0.5 * cw, -s * 0.5, Math.max(0.6, s * 0.42 * cw), Math.max(0.6, s * 0.42), "rgba(255,255,255,0.7)");
    ctx.restore();
  } else if (kind === 2) {
    drawSparkle(ctx, px, py, s * 2.3, rot, i % 8 === 2 ? "#ffffff" : "#fff3c4", a);
  } else {
    const col = CHEST_COLS[i % 4] || GOLD;
    glow(ctx, px, py, s * 3.2, col, a * 0.75);
    fillEll(ctx, px, py, Math.max(0.8, s * 0.5), Math.max(0.8, s * 0.5), "#fff8dc", a);
  }
}

function chestClosed(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const { bw, yT } = chestGeo(W, H);
  const hot = 0.28 + 0.08 * Math.sin(t * 0.003);
  ctx.save();
  ctx.translate(x, y);
  chestPlate(ctx, W, H, hot);
  glow(ctx, 0, -H * 0.08, Math.max(W, H) * 0.7, GOLD, 0.16);
  chestBody(ctx, W, H, 0.2);
  ctx.save();
  ctx.translate(-bw * 0.5, yT);
  chestLid(ctx, W, H, 0.2);
  ctx.restore();
  ctx.save();
  ctx.translate(0, yT + H * 0.062);
  padlock(ctx, W, H);
  ctx.restore();
  twinkle(ctx, -bw * 0.3, yT - H * 0.33, W * 0.05, "#fff6c8", 0.55 + 0.35 * Math.sin(t * 0.004), 0.3 + t * 0.0004);
  twinkle(ctx, bw * 0.33, -H * 0.03, W * 0.04, "#ffe9a0", 0.45 + 0.3 * Math.cos(t * 0.0033), 0.1);
  ctx.restore();
}

function chestTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, t, tailAge, tail01 } = d;
  drawTailMotes(d, ps, CHEST_COLS, 1.05);
  const fade = Math.pow(1 - clamp01(tail01), 2);
  if (fade <= 0.004 || ps.length === 0) return;
  const drift = Math.min(34, (Math.max(0, tailAge) / 1000) * 15);
  for (let i = 0; i < 14; i++) {
    const p = ps[(i * 3 + 1) % ps.length];
    const ang = p.angle + Math.sin(t * 0.0016 + i * 1.3) * 0.12;
    const rk = 1.02 + 0.12 * ((i * 5) % 3) / 2;
    const rise = drift * (0.5 + p.speed * 0.55);
    const px = x + Math.cos(ang) * (W * 0.52 * rk + 4);
    const py = y + Math.sin(ang) * (H * 0.54 * rk + 3) - rise;
    const tw = 0.5 + 0.5 * Math.sin(t * 0.005 + i * 2.1 + p.variant);
    const col = CHEST_COLS[(i + 1) % CHEST_COLS.length] || GOLD;
    if (i % 3 === 0) drawSparkle(ctx, px, py, 2.4 + p.size * 0.55, t * 0.0008 + i, col, fade * (0.4 + 0.5 * tw));
    else {
      glow(ctx, px, py, 2.6 + p.size * 0.7, col, fade * (0.3 + 0.45 * tw));
      fillEll(ctx, px, py, 1.2 + p.size * 0.16, 1.2 + p.size * 0.16, "#fff6d0", fade * (0.35 + 0.4 * tw) * 0.9);
    }
  }
}

function chestRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  glow(ctx, x, y + H * 0.1, Math.max(W, H) * 0.7, GOLD, 0.07 + 0.03 * Math.sin(t * 0.002));
  const pts: readonly (readonly [number, number])[] = [[-0.46, -0.4], [0.46, -0.34], [0.48, 0.36], [-0.42, 0.42], [0.05, -0.46]];
  for (let i = 0; i < pts.length; i++) {
    const tw = 0.45 + 0.4 * Math.sin(t * 0.003 + i * 1.8);
    twinkle(ctx, x + pts[i][0] * W, y + pts[i][1] * H, 2.8 + 1.1 * Math.sin(i * 2.1), CHEST_COLS[i % 4] || GOLD, 0.8 * tw, i * 0.7 + t * 0.0004);
  }
}

function chestFrame(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const { bw, yT } = chestGeo(W, H);
  const Rg = Math.max(W, H);
  const ant = phase(u, 0, 0.2);
  const rattle = ant * ant;
  const hot = easeInCubic(ant) * (1 - phase(u, 0.6, 0.95));
  const plateA = 1 - easeOutCubic(phase(u, 0.22, 0.48));
  const bodyA = 1 - easeInOutCubic(phase(u, 0.76, 0.96));
  const mouthY = yT - H * 0.02;
  /* rattle (anticipación) → retroceso elástico (acción) */
  let gx = Math.sin(ant * 46) * rattle * W * 0.022;
  let gy = -Math.abs(Math.sin(ant * 37)) * rattle * H * 0.035;
  let grot = Math.sin(ant * 41 + 0.6) * rattle * 0.07;
  let sq = 1 + rattle * 0.03 * Math.sin(ant * 52);
  if (u >= 0.2) {
    const rec = phase(u, 0.2, 0.75) * 0.55;
    gx = 0;
    gy = wobble(rec, 2.4, 4.5) * H * 0.05 - pulseBell(u, 0.24, 0.045) * H * 0.04;
    grot = wobble(rec, 2.0, 4.0) * 0.035;
    sq = 1 + wobble(rec, 2.6, 5) * 0.06;
  }
  ctx.save();
  ctx.translate(x, y);
  if (plateA > 0.004) {
    ctx.save();
    ga(ctx, plateA);
    chestPlate(ctx, W, H, 0.25 + 0.6 * hot);
    ctx.restore();
  }
  /* resplandor ambiental y haz de luz tras el cofre */
  const open01 = phase(u, 0.2, 0.62);
  const beamT = phase(u, 0.205, 0.5);
  const beamA = Math.min(1, beamT * 4) * (1 - phase(u, 0.52, 0.86));
  glow(ctx, 0, mouthY, Rg * (0.68 + 0.5 * open01), GOLD, 0.13 + 0.5 * hot + 0.25 * beamA);
  if (beamA > 0.004) {
    const bh = easeOutExpo(beamT) * H * 0.98;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ga(ctx, beamA * 0.8);
    ctx.beginPath();
    ctx.moveTo(-W * 0.17, mouthY + H * 0.04);
    ctx.lineTo(W * 0.17, mouthY + H * 0.04);
    ctx.lineTo(W * (0.32 + 0.08 * Math.sin(t * 0.004)), mouthY + H * 0.04 - bh);
    ctx.lineTo(-W * (0.32 + 0.08 * Math.cos(t * 0.0037)), mouthY + H * 0.04 - bh);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, mouthY, 0, mouthY - bh * 1.05, [[0, "rgba(255,248,210,0.95)"], [0.35, "rgba(255,214,100,0.55)"], [1, "rgba(255,180,60,0)"]]);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-W * 0.08, mouthY + H * 0.03);
    ctx.lineTo(W * 0.08, mouthY + H * 0.03);
    ctx.lineTo(W * 0.13, mouthY + H * 0.03 - bh * 0.78);
    ctx.lineTo(-W * 0.13, mouthY + H * 0.03 - bh * 0.78);
    ctx.closePath();
    ctx.fillStyle = lin(ctx, 0, mouthY, 0, mouthY - bh, [[0, "rgba(255,255,255,0.95)"], [1, "rgba(255,240,180,0)"]]);
    ctx.fill();
    ctx.restore();
  }
  /* grupo con sacudida: boca, cuerpo, tapa y candado */
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(grot);
  ctx.translate(0, H * 0.44);
  ctx.scale(1 + (1 - sq) * 0.55, sq);
  ctx.translate(0, -H * 0.44);
  const mouthA = phase(u, 0.2, 0.34) * bodyA;
  if (mouthA > 0.004) {
    fillEll(ctx, 0, mouthY, bw * 0.5, H * 0.075, `rgba(255,224,120,${(0.92 * mouthA).toFixed(3)})`);
    glow(ctx, 0, mouthY - H * 0.05, bw * 0.62, "#fff3c4", 0.85 * mouthA);
  }
  chestShards(ctx, W, H, u, t, mouthY);
  if (bodyA > 0.004) {
    ctx.save();
    ga(ctx, bodyA);
    chestBody(ctx, W, H, hot);
    ctx.restore();
  }
  /* tapa: gira sobre la bisagra trasera con resorte y amortiguación */
  const lidT = phase(u, 0.215, 0.64);
  const lidS = lidT > 0 ? spring(lidT * 0.62, 6.2, 12.5) : 0;
  const lidFly = easeInOutCubic(phase(u, 0.72, 0.97));
  const lidAng = -2.25 * lidS - lidFly * 0.3 + wobble(phase(u, 0.64, 0.95) * 0.45, 3.4, 4.2) * 0.05;
  const lsc = 1 - 0.22 * phase(u, 0.215, 0.5) - lidFly * 0.15;
  const lidA = 1 - lidFly;
  if (lidA > 0.004) {
    ctx.save();
    ga(ctx, lidA);
    ctx.translate(-bw * 0.5, yT);
    ctx.translate(-lidFly * W * 0.06, -lidFly * H * 0.16);
    ctx.rotate(lidAng);
    ctx.scale(lsc, lsc);
    chestLid(ctx, W, H, hot);
    ctx.restore();
  }
  /* brillo de la cerradura */
  const ky = yT + H * 0.058;
  const gl = clamp01(pulseBell(ant, 0.84, 0.26) * rattle + 0.22 + 0.22 * Math.sin(t * 0.006));
  drawSparkle(ctx, 0, ky, W * (0.03 + 0.05 * pulseBell(ant, 0.88, 0.2)), t * 0.001, "#fff6c8", gl * bodyA * 0.95);
  /* luz que se filtra por la juntura durante la anticipación */
  if (ant > 0.02 && u < 0.36) {
    const leak = easeInCubic(ant) * (1 - phase(u, 0.22, 0.36));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ga(ctx, leak);
    for (let i = 0; i < 7; i++) {
      const lx = -bw * 0.42 + (i / 6) * bw * 0.84;
      const lh = H * (0.03 + 0.07 * ((i * 5) % 4) / 3) * (0.6 + 0.4 * Math.sin(t * 0.012 + i * 1.7));
      ctx.beginPath();
      ctx.moveTo(lx - W * 0.012, yT + 1);
      ctx.lineTo(lx + W * 0.012, yT + 1);
      ctx.lineTo(lx + W * 0.02, yT - lh);
      ctx.lineTo(lx - W * 0.02, yT - lh);
      ctx.closePath();
      ctx.fillStyle = "rgba(255,232,140,0.85)";
      ctx.fill();
    }
    ctx.restore();
  }
  /* candado: tiembla, salta girando (easeOutBack) y se desvanece */
  const pop = phase(u, 0.195, 0.6);
  const pk = pop > 0 ? easeOutBack(pop, 2.1) : 0;
  const padA = 1 - phase(u, 0.5, 0.68);
  if (padA > 0.004) {
    const jig = Math.sin(ant * 54) * rattle;
    const padS = 1 - 0.3 * phase(u, 0.45, 0.68);
    ctx.save();
    ga(ctx, padA);
    ctx.translate(jig * W * 0.01 + pk * W * 0.3, ky + H * 0.004 - jig * H * 0.008 - pk * H * 0.42 - Math.sin(pop * PI) * H * 0.05);
    ctx.rotate(jig * 0.32 + pk * 9.2);
    ctx.scale(padS, padS);
    padlock(ctx, W, H);
    ctx.restore();
  }
  ctx.restore();
  /* destello y onda de choque en la boca */
  const flash = pulseBell(u, 0.235, 0.055) + 0.6 * pulseBell(u, 0.56, 0.09);
  if (flash > 0.01) {
    glow(ctx, 0, mouthY, Rg * (0.55 + 0.45 * flash), "#fff6c8", 0.85 * flash);
    glow(ctx, 0, mouthY, Rg * 0.3, "#ffffff", 0.7 * flash);
  }
  const sh = phase(u, 0.215, 0.62);
  if (sh > 0 && sh < 1) {
    const se = easeOutCubic(sh);
    ringEll(ctx, 0, mouthY, bw * (0.4 + 0.55 * se), H * (0.05 + 0.14 * se), "#ffe9a0", Math.max(1.2, W * 0.022 * (1 - sh)), (1 - sh) * (1 - sh) * 0.85);
  }
  /* monedas, gemas y chispas balísticas */
  const age = phase(u, 0.2, 1) * durationMs;
  const dist = Rg * 0.6;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const s = particleAt(p, age, dist);
    if (!s || s.alpha <= 0.004) continue;
    chestParticle(ctx, s.x, mouthY + s.y, s.scale, s.rot, s.alpha, p.variant, i);
  }
  /* titileos de asentamiento */
  const tw0 = phase(u, 0.58, 1);
  const twFade = 1 - phase(u, 0.9, 1);
  if (tw0 > 0 && twFade > 0.004) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.5;
      const px = Math.cos(a) * W * (0.34 + 0.06 * (i % 2));
      const py = -H * 0.1 + Math.sin(a) * H * (0.24 + 0.05 * (i % 2));
      const k = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.9);
      drawSparkle(ctx, px, py, W * (0.03 + 0.02 * k) * (0.6 + 0.4 * tw0), t * 0.0007 + i, CHEST_COLS[i % 4] || GOLD, 0.65 * k * twFade);
    }
  }
  ctx.restore();
}

export const drawChest: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 26, {
    angleMin: -PI * 1.14,
    angleMax: PI * 0.14,
    speedMin: 0.7,
    speedMax: 1.75,
    sizeMin: 2.2,
    sizeMax: 5.6,
    delayMax: 170,
    drag: 2.5,
    gravity: 0.85,
    lifeMin: 0.7,
    lifeMax: 1.35,
    spinMax: 8,
  });
  if (d.closed) {
    chestClosed(d);
    return;
  }
  if (d.inTail) {
    chestTail(d, ps);
    return;
  }
  if (d.final) {
    chestRest(d);
    return;
  }
  chestFrame(d, ps);
};

/* ========================================================================== */
/* 2) Poción                                                                    */
/* ========================================================================== */

interface FlaskGeo {
  R: number;
  cy: number;
  neckTop: number;
}
function flaskGeo(W: number, H: number): FlaskGeo {
  return { R: Math.min(W * 0.335, H * 0.355), cy: H * 0.105, neckTop: -H * 0.365 };
}

/** Panel de fondo opaco de la poción: cubre exactamente W×H. */
function potionPlate(ctx: CanvasRenderingContext2D, W: number, H: number, hot: number): void {
  const r = Math.min(W, H) * 0.22;
  const h = clamp01(hot);
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#4b2e8f"], [0.45, "#2c1a5e"], [1, "#120a2e"]]);
  ctx.fill();
  ctx.save();
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.clip();
  for (let i = 0; i < 8; i++) {
    const sx = Math.sin(i * 2.4 + 0.7) * W * 0.4;
    const sy = Math.cos(i * 1.9 + 0.3) * H * 0.42;
    fillEll(ctx, sx, sy, W * 0.014, W * 0.014, "#e0d0ff", 0.3 + 0.25 * Math.sin(i * 1.3));
  }
  ctx.fillStyle = rad(ctx, 0, H * 0.06, Math.max(W, H) * 0.6, [
    [0, `rgba(150,240,255,${(0.2 + 0.5 * h).toFixed(3)})`],
    [0.6, "rgba(140,110,255,0.1)"],
    [1, "rgba(90,60,200,0)"],
  ]);
  ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
  ctx.restore();
  strokeRR(ctx, -W * 0.5 + 1.5, -H * 0.5 + 1.5, W - 3, H - 3, r, mixHex("#8a6cff", "#a8f4ff", 0.25 + 0.65 * h), Math.max(1.8, Math.min(W, H) * 0.028));
  strokeRR(ctx, -W * 0.5 + W * 0.035, -H * 0.5 + H * 0.045, W * 0.93, H * 0.91, r * 0.7, "rgba(190,240,255,0.3)", Math.max(1, Math.min(W, H) * 0.012));
}

/** Frasco redondo de vidrio con líquido, menisco, burbujas y brillos. */
function flask(ctx: CanvasRenderingContext2D, W: number, H: number, liq: number, bub: number, t: number, hot: number): void {
  const { R, cy, neckTop } = flaskGeo(W, H);
  const nw = Math.min(W * 0.2, R * 0.78);
  const h = clamp01(hot);
  /* cuello */
  fillRR(ctx, -nw * 0.5, neckTop, nw, Math.max(2, cy - R * 0.78 - neckTop + 4), nw * 0.2, lin(ctx, -nw * 0.5, 0, nw * 0.5, 0, [[0, "#5b46b0"], [0.3, "#cfc2ff"], [0.55, "#8f7ae8"], [1, "#3d2c82"]]));
  fillRR(ctx, -nw * 0.28, neckTop + 2, nw * 0.56, Math.max(2, cy - R * 0.88 - neckTop), nw * 0.12, "#7af0ff", 0.3 + 0.35 * h);
  /* bomba de vidrio */
  ell(ctx, 0, cy, R, R);
  ctx.fillStyle = rad(ctx, -R * 0.3, cy - R * 0.35, R * 1.5, [[0, "#cfc6ff"], [0.45, "#7e68d8"], [1, "#2e1d66"]]);
  ctx.fill();
  ctx.save();
  ell(ctx, 0, cy, R * 0.92, R * 0.92);
  ctx.clip();
  const lvl = cy + R * (0.62 - 1.1 * clamp01(liq));
  ctx.fillStyle = lin(ctx, 0, lvl, 0, cy + R, [[0, "#c8fff0"], [0.22, "#6ae6ff"], [0.55, "#7b5cff"], [1, "#2a1266"]]);
  ctx.beginPath();
  ctx.moveTo(-R, lvl);
  ctx.quadraticCurveTo(-R * 0.5, lvl - R * 0.08, 0, lvl);
  ctx.quadraticCurveTo(R * 0.5, lvl + R * 0.08, R, lvl);
  ctx.lineTo(R, cy + R);
  ctx.lineTo(-R, cy + R);
  ctx.closePath();
  ctx.fill();
  glow(ctx, 0, cy + R * 0.2, R * 0.9, "#9dffd8", 0.22 + 0.45 * h);
  ringEll(ctx, 0, lvl, R * 0.92, R * 0.1, "rgba(230,255,250,0.8)", Math.max(1.2, R * 0.05), 0.85);
  fillEll(ctx, -R * 0.25, lvl + R * 0.02, R * 0.3, R * 0.04, "rgba(255,255,255,0.5)", 1, 0.05);
  /* burbujas internas (crecen con la presión) */
  const yBot = cy + R * 0.86;
  for (let i = 0; i < 8; i++) {
    const sp = 0.55 + ((i * 3) % 5) * 0.14;
    const cyc = (t * 0.00016 * sp + uBub(bub) * sp + i * 0.37) % 1;
    const br = R * (0.05 + 0.055 * ((i * 5) % 3) / 2) * (0.55 + 0.75 * bub);
    const bx = Math.sin(i * 2.3 + 1.1 + cyc * 2.4) * R * 0.56;
    const by = yBot - cyc * (yBot - lvl);
    if (by < lvl + br) continue;
    fillEll(ctx, bx, by, br, br, "rgba(255,255,255,0.24)");
    ringEll(ctx, bx, by, br, br, "rgba(255,255,255,0.72)", Math.max(0.8, R * 0.03));
    fillEll(ctx, bx - br * 0.3, by - br * 0.3, Math.max(0.6, br * 0.28), Math.max(0.6, br * 0.28), "rgba(255,255,255,0.85)");
  }
  ctx.restore();
  /* brillos y luces de borde del vidrio */
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, cy, pos(R * 0.82), PI * 1.04, PI * 1.42);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = Math.max(1.6, R * 0.085);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, cy, pos(R * 0.62), PI * 1.12, PI * 1.26);
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = Math.max(1.2, R * 0.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, cy, pos(R * 0.88), PI * 0.08, PI * 0.42);
  ctx.strokeStyle = "rgba(140,245,255,0.65)";
  ctx.lineWidth = Math.max(1.4, R * 0.06);
  ctx.stroke();
  ctx.restore();
  ringEll(ctx, 0, cy, R, R, "#1c1040", Math.max(1.6, R * 0.09), 0.95);
  if (h > 0.02) glow(ctx, 0, cy + R * 0.1, R * 1.05, "#9dffd8", 0.45 * h);
  /* boca reforzada */
  fillRR(ctx, -nw * 0.74, neckTop - H * 0.024, nw * 1.48, H * 0.054, H * 0.022, lin(ctx, 0, neckTop - H * 0.024, 0, neckTop + H * 0.03, [[0, "#efe6ff"], [0.4, "#9a86ee"], [1, "#4a36a0"]]));
  strokeRR(ctx, -nw * 0.74, neckTop - H * 0.024, nw * 1.48, H * 0.054, H * 0.022, "#241456", Math.max(1, W * 0.01));
}
/** Ciclo de burbujas: avance por `bub` (presión) acotado para no romper el determinismo. */
function uBub(bub: number): number {
  return clamp01(bub) * 0.7;
}

/** Corcho de encaje cónico (origen en su base). */
function cork(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const { R } = flaskGeo(W, H);
  const cb = Math.min(W * 0.105, R * 0.42);
  const ct = cb * 1.28;
  const ch = H * 0.13;
  ctx.beginPath();
  ctx.moveTo(-cb, 0);
  ctx.lineTo(-ct, -ch);
  ctx.quadraticCurveTo(0, -ch - H * 0.024, ct, -ch);
  ctx.lineTo(cb, 0);
  ctx.closePath();
  ctx.fillStyle = lin(ctx, -ct, -ch, ct, 0, [[0, "#f6d094"], [0.45, "#cf9550"], [1, "#8a5624"]]);
  ctx.fill();
  ctx.strokeStyle = "#4a2a10";
  ctx.lineWidth = Math.max(1.1, cb * 0.14);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const sx = (-0.45 + i * 0.3) * cb;
    const sy = -ch * (0.3 + 0.15 * (i % 2)) - (i === 1 ? ch * 0.25 : 0);
    fillEll(ctx, sx, sy, Math.max(0.8, cb * 0.1), Math.max(0.8, cb * 0.07), "rgba(90,50,20,0.45)", 1, 0.5);
  }
  fillEll(ctx, -ct * 0.3, -ch * 0.86, ct * 0.34, ch * 0.12, "rgba(255,255,255,0.45)", 1, -0.2);
}

/** Columna de espuma, salpicadura y burbujas que erupciona del cuello. */
function drawFoam(ctx: CanvasRenderingContext2D, W: number, H: number, neckTop: number, grow: number, fade: number, u: number, t: number): void {
  ctx.save();
  ga(ctx, fade);
  const k = phase(u, 0.205, 0.56);
  for (let j = 0; j < 2; j++) {
    const kk = clamp01(k * (1 - j * 0.22));
    if (kk <= 0 || kk >= 1) continue;
    const rx = W * (0.08 + (0.42 - j * 0.08) * easeOutCubic(kk));
    ringEll(ctx, 0, neckTop - H * 0.02 - j * H * 0.02, rx, rx * 0.32, j === 0 ? "#e8fbff" : "#a8f0ff", Math.max(1.2, W * 0.03 * (1 - kk)), (1 - kk) * (1 - kk) * 0.9);
  }
  const n = 11;
  for (let j = n - 1; j >= 0; j--) {
    const f = j / (n - 1);
    const wob = Math.sin(t * 0.008 + j * 1.7) * W * 0.014;
    const bx = Math.sin(j * 1.9 + 0.4) * (W * 0.045 + f * W * 0.1) + wob;
    const by = neckTop - H * 0.01 - grow * H * (0.03 + f * 0.42) + Math.abs(Math.sin(j * 2.3)) * H * 0.03;
    const br = Math.max(1.2, W * 0.085 * (0.45 + 0.75 * Math.abs(Math.sin(j * 1.37 + 0.6))) * (0.5 + 0.5 * grow) * (1 - 0.35 * f));
    const c1 = j % 3 === 0 ? "#ffffff" : "#c8f8ff";
    const c2 = j % 3 === 0 ? "#9ae8ff" : "#b48cff";
    fillEll(ctx, bx, by, br, br * 0.92, rad(ctx, bx - br * 0.3, by - br * 0.35, br * 1.4, [[0, c1], [0.55, c2], [1, "#6a4cf0"]]));
    ringEll(ctx, bx, by, br, br * 0.92, "rgba(255,255,255,0.75)", Math.max(0.8, br * 0.12), 0.8);
    fillEll(ctx, bx - br * 0.3, by - br * 0.32, Math.max(0.8, br * 0.26), Math.max(0.6, br * 0.2), "rgba(255,255,255,0.85)");
    if (j % 2 === 0) ringEll(ctx, bx + br * 0.6, by + br * 0.9, br * 0.3, br * 0.3, "rgba(255,255,255,0.6)", Math.max(0.8, br * 0.09), 0.6);
  }
  ctx.restore();
}

function potionParticle(ctx: CanvasRenderingContext2D, px: number, py: number, s: number, rot: number, a: number, variant: number, i: number): void {
  if (!(s > 0.05) || !(a > 0.004)) return;
  const kind = variant % 4;
  if (kind === 0) {
    /* gota */
    ctx.save();
    ga(ctx, a);
    ctx.translate(px, py);
    ctx.rotate(rot);
    ell(ctx, 0, 0, s * 1.05, s * 1.9);
    ctx.fillStyle = rad(ctx, -s * 0.3, -s * 0.4, s * 2.6, [[0, "#ffffff"], [0.4, "#a8f4ff"], [0.8, "#7b5cff"], [1, "#4a2ec0"]]);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,10,70,0.6)";
    ctx.lineWidth = Math.max(0.7, s * 0.2);
    ctx.stroke();
    fillEll(ctx, -s * 0.3, -s * 0.5, Math.max(0.6, s * 0.3), Math.max(0.6, s * 0.5), "rgba(255,255,255,0.85)");
    ctx.restore();
  } else if (kind === 1) {
    /* burbuja */
    fillEll(ctx, px, py, s * 1.7, s * 1.7, "rgba(170,240,255,0.26)", a);
    ringEll(ctx, px, py, s * 1.7, s * 1.7, "#e6fbff", Math.max(0.9, s * 0.34), a * 0.9);
    fillEll(ctx, px - s * 0.55, py - s * 0.55, Math.max(0.6, s * 0.42), Math.max(0.6, s * 0.42), "#ffffff", a * 0.9);
  } else if (kind === 2) {
    drawSparkle(ctx, px, py, s * 2.2, rot, i % 5 === 0 ? "#ffffff" : "#bff6ff", a);
  } else {
    const col = POTION_COLS[i % 4] || MINT;
    glow(ctx, px, py, s * 3.2, col, a * 0.75);
    fillEll(ctx, px, py, Math.max(0.8, s * 0.5), Math.max(0.8, s * 0.5), "#f2fbff", a);
  }
}

function potionClosed(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const { neckTop } = flaskGeo(W, H);
  ctx.save();
  ctx.translate(x, y);
  potionPlate(ctx, W, H, 0.28 + 0.08 * Math.sin(t * 0.003));
  glow(ctx, 0, H * 0.08, Math.max(W, H) * 0.66, MINT, 0.17);
  flask(ctx, W, H, 0.82, 0.25, t, 0.2);
  ctx.save();
  ctx.translate(0, neckTop - H * 0.004);
  cork(ctx, W, H);
  ctx.restore();
  twinkle(ctx, -W * 0.4, -H * 0.2, W * 0.05, "#bff6ff", 0.55 + 0.3 * Math.sin(t * 0.004), 0.2 + t * 0.0004);
  twinkle(ctx, W * 0.38, -H * 0.1, W * 0.04, "#e0d0ff", 0.45 + 0.3 * Math.cos(t * 0.003), 0.05);
  ctx.restore();
}

function potionTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, POTION_COLS, 1.06);
  const fade = Math.pow(1 - clamp01(d.tail01), 2);
  if (fade <= 0.004 || ps.length === 0) return;
  const drift = Math.min(32, (Math.max(0, d.tailAge) / 1000) * 14);
  for (let i = 0; i < 13; i++) {
    const p = ps[(i * 2 + 1) % ps.length];
    const ang = p.angle + Math.sin(d.t * 0.0015 + i * 1.2) * 0.12;
    const rk = 1.03 + (0.1 * ((i * 3) % 3)) / 2;
    const rise = drift * (0.5 + p.speed * 0.6);
    const px = d.x + Math.cos(ang) * (d.W * 0.52 * rk + 4);
    const py = d.y + Math.sin(ang) * (d.H * 0.54 * rk + 3) - rise;
    const tw = 0.5 + 0.5 * Math.sin(d.t * 0.005 + i * 2.0 + p.variant);
    const col = POTION_COLS[(i + 1) % POTION_COLS.length] || MINT;
    const r0 = 2 + p.size * 0.4;
    if (i % 3 === 0) drawSparkle(d.ctx, px, py, 2.6 + p.size * 0.5, d.t * 0.0009 + i, col, fade * (0.4 + 0.5 * tw));
    else if (i % 3 === 1) {
      fillEll(d.ctx, px, py, r0, r0, "rgba(170,240,255,0.25)", fade * (0.5 + 0.4 * tw));
      ringEll(d.ctx, px, py, r0, r0, "#dffaff", Math.max(1, r0 * 0.3), fade * (0.45 + 0.45 * tw));
      fillEll(d.ctx, px - r0 * 0.3, py - r0 * 0.3, Math.max(0.7, r0 * 0.26), Math.max(0.7, r0 * 0.26), "#ffffff", fade * (0.5 + 0.4 * tw));
    } else {
      glow(d.ctx, px, py, 2.8 + p.size * 0.7, col, fade * (0.3 + 0.45 * tw));
      fillEll(d.ctx, px, py, 1.2 + p.size * 0.15, 1.2 + p.size * 0.15, "#f2fbff", fade * (0.35 + 0.4 * tw) * 0.9);
    }
  }
}

function potionRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  glow(ctx, x, y, Math.max(W, H) * 0.68, mixHex(MINT, d.accent, 0.25), 0.07 + 0.03 * Math.sin(t * 0.0021));
  const pts: readonly (readonly [number, number])[] = [[-0.45, -0.36], [0.47, -0.38], [0.44, 0.4], [-0.48, 0.34], [0.0, -0.47]];
  for (let i = 0; i < pts.length; i++) {
    const tw = 0.45 + 0.4 * Math.sin(t * 0.0032 + i * 1.7);
    twinkle(ctx, x + pts[i][0] * W, y + pts[i][1] * H, 2.7 + 1.0 * Math.sin(i * 1.9), POTION_COLS[i % 4] || MINT, 0.8 * tw, i * 0.6 + t * 0.0005);
  }
}

function potionFrame(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const { R, cy, neckTop } = flaskGeo(W, H);
  const Rg = Math.max(W, H);
  const ant = phase(u, 0, 0.2);
  const rsh = ant * ant;
  const hot = easeInCubic(ant) * (1 - phase(u, 0.56, 0.9));
  const plateA = 1 - easeOutCubic(phase(u, 0.22, 0.48));
  const flaskA = 1 - easeInOutCubic(phase(u, 0.74, 0.97));
  const pop = phase(u, 0.195, 0.58);
  const pk = pop > 0 ? easeOutBack(pop, 2.0) : 0;
  const erupt = easeOutExpo(phase(u, 0.205, 0.44));
  const foamFade = 1 - phase(u, 0.46, 0.74);
  ctx.save();
  ctx.translate(x, y);
  if (plateA > 0.004) {
    ctx.save();
    ga(ctx, plateA);
    potionPlate(ctx, W, H, 0.2 + 0.7 * hot);
    ctx.restore();
  }
  glow(ctx, 0, cy, Rg * (0.62 + 0.22 * erupt * foamFade), MINT, 0.13 + 0.42 * hot + 0.2 * erupt * foamFade);
  /* sacudida/ladeo (anticipación) → gelatina elástica (acción) */
  let fx = Math.sin(ant * 48) * rsh * W * 0.022;
  let fy = -Math.abs(Math.sin(ant * 39)) * rsh * H * 0.03;
  let fr = Math.sin(ant * 43) * rsh * 0.11;
  let fsx = 1 + rsh * 0.035;
  let fsy = 1 - rsh * 0.02;
  if (u >= 0.2) {
    const j = phase(u, 0.2, 1);
    const s = j > 0 ? spring(j * 0.7, 5.5, 15) : 0;
    fx = 0;
    fy = wobble(j * 0.5, 2.6, 5) * H * 0.04;
    fr = wobble(j * 0.6, 3.1, 4.2) * 0.08;
    fsy = 1 - 0.09 * (s - 1) - wobble(j * 0.6, 3.4, 6) * 0.025;
    fsx = 1 + 0.06 * (s - 1) + wobble(j * 0.6, 3.4, 6) * 0.02;
  }
  const anchorY = cy + R * 0.82;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.translate(0, anchorY);
  ctx.rotate(fr);
  ctx.scale(fsx, fsy);
  ctx.translate(0, -anchorY);
  const liq = 0.82 - 0.3 * phase(u, 0.21, 0.7);
  const bub = 0.2 + 0.85 * rsh + 0.35 * pulseBell(u, 0.23, 0.07);
  if (flaskA > 0.004) {
    ctx.save();
    ga(ctx, flaskA);
    flask(ctx, W, H, liq, bub, t, hot);
    ctx.restore();
  }
  /* corcho: forcejea, sale disparado girando y se desvanece */
  const corkA = 1 - phase(u, 0.5, 0.66);
  if (corkA > 0.004) {
    const strain = rsh * (0.05 + Math.sin(ant * 60) * 0.016);
    const csc = 1 + rsh * 0.06 - 0.3 * phase(u, 0.44, 0.66);
    ctx.save();
    ga(ctx, corkA);
    ctx.translate(Math.sin(ant * 57) * rsh * W * 0.012 + pk * W * 0.26, neckTop - H * 0.004 - strain * H - pk * H * 0.42 - Math.sin(pop * PI) * H * 0.05);
    ctx.rotate(Math.sin(ant * 50) * rsh * 0.16 + pk * 8.5);
    ctx.scale(csc, csc);
    cork(ctx, W, H);
    ctx.restore();
  }
  ctx.restore();
  /* erupción de espuma con salpicadura */
  if (erupt > 0.002 && foamFade > 0.004) drawFoam(ctx, W, H, neckTop, erupt, foamFade, u, t);
  /* vapor que se eleva y se disipa */
  const vap = phase(u, 0.24, 0.96);
  if (vap > 0 && vap < 1) {
    for (let i = 0; i < 5; i++) {
      const vk = clamp01(vap * 1.2 - i * 0.05);
      if (vk <= 0.001 || vk >= 0.999) continue;
      const a = (1 - vk) * (1 - vk) * 0.55 * (0.7 + 0.3 * Math.sin(t * 0.004 + i * 1.9));
      const vx = Math.sin(i * 2.1 + 0.5) * W * (0.1 + 0.24 * vk) + Math.sin(t * 0.002 + i) * W * 0.03;
      const vy = neckTop - H * (0.04 + 0.36 * vk * (0.7 + 0.08 * i)) + H * 0.04 * Math.abs(Math.cos(i * 1.7));
      const vr = W * (0.07 + 0.11 * vk) * (0.75 + 0.15 * (i % 3));
      const col = i % 2 === 0 ? "rgba(200,245,255,0.75)" : "rgba(215,180,255,0.7)";
      glow(ctx, vx, vy, vr * 1.7, col, a * 0.7);
      fillEll(ctx, vx, vy, vr, vr * 0.85, col, a * 0.55);
    }
  }
  const flash = pulseBell(u, 0.225, 0.05) + 0.65 * pulseBell(u, 0.56, 0.08);
  if (flash > 0.01) {
    glow(ctx, 0, neckTop - H * 0.06, Rg * (0.4 + 0.55 * flash), "#e8fbff", 0.85 * flash);
    glow(ctx, 0, neckTop - H * 0.04, Rg * 0.26, "#ffffff", 0.75 * flash);
  }
  /* gotas, burbujas y chispas balísticas */
  const age = phase(u, 0.2, 1) * durationMs;
  const dist = Rg * 0.56;
  const oy = neckTop - H * 0.02;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const s = particleAt(p, age, dist);
    if (!s || s.alpha <= 0.004) continue;
    potionParticle(ctx, s.x, oy + s.y, s.scale, s.rot, s.alpha, p.variant, i);
  }
  /* titileos de asentamiento */
  const tw0 = phase(u, 0.58, 1);
  const twFade = 1 - phase(u, 0.9, 1);
  if (tw0 > 0 && twFade > 0.004) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.9;
      const px = Math.cos(a) * W * (0.34 + 0.06 * (i % 2));
      const py = H * 0.06 + Math.sin(a) * H * (0.24 + 0.05 * (i % 2));
      const k = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.7);
      drawSparkle(ctx, px, py, W * (0.03 + 0.02 * k) * (0.6 + 0.4 * tw0), t * 0.0007 + i, POTION_COLS[i % 4] || MINT, 0.65 * k * twFade);
    }
  }
  ctx.restore();
}

export const drawPotion: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 24, {
    angleMin: -PI * 1.24,
    angleMax: PI * 0.24,
    speedMin: 0.75,
    speedMax: 1.9,
    sizeMin: 2,
    sizeMax: 5.6,
    delayMax: 190,
    drag: 2.0,
    gravity: 0.75,
    lifeMin: 0.65,
    lifeMax: 1.3,
    spinMax: 5,
  });
  if (d.closed) {
    potionClosed(d);
    return;
  }
  if (d.inTail) {
    potionTail(d, ps);
    return;
  }
  if (d.final) {
    potionRest(d);
    return;
  }
  potionFrame(d, ps);
};

/* ========================================================================== */
/* 3) Reliquia                                                                  */
/* ========================================================================== */

interface RelicGeo {
  M: number;
  cy: number;
  anchorY: number;
}
function relicGeo(W: number, H: number): RelicGeo {
  return { M: Math.min(W * 0.27, H * 0.3), cy: H * 0.07, anchorY: -H * 0.47 };
}

/** Panel de fondo opaco de la reliquia: cubre exactamente W×H. */
function relicPlate(ctx: CanvasRenderingContext2D, W: number, H: number, hot: number): void {
  const r = Math.min(W, H) * 0.18;
  const h = clamp01(hot);
  const { M, cy } = relicGeo(W, H);
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.fillStyle = lin(ctx, 0, -H * 0.5, 0, H * 0.5, [[0, "#5c2a3c"], [0.5, "#34162c"], [1, "#160a18"]]);
  ctx.fill();
  ctx.save();
  rr(ctx, -W * 0.5, -H * 0.5, W, H, r);
  ctx.clip();
  const reach = Math.max(W, H) * 1.3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(Math.cos(a - 0.12) * reach, cy + Math.sin(a - 0.12) * reach);
    ctx.lineTo(Math.cos(a + 0.12) * reach, cy + Math.sin(a + 0.12) * reach);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,214,110,${(0.07 + 0.15 * h).toFixed(3)})` : "rgba(255,255,255,0.025)";
    ctx.fill();
  }
  ctx.fillStyle = rad(ctx, 0, cy, M * 3.4, [
    [0, `rgba(255,220,130,${(0.26 + 0.46 * h).toFixed(3)})`],
    [0.55, "rgba(255,150,120,0.07)"],
    [1, "rgba(255,150,120,0)"],
  ]);
  ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
  ctx.restore();
  strokeRR(ctx, -W * 0.5 + 1.5, -H * 0.5 + 1.5, W - 3, H - 3, r, mixHex("#a8742c", "#ffe9a0", 0.25 + 0.65 * h), Math.max(1.8, Math.min(W, H) * 0.028));
  strokeRR(ctx, -W * 0.5 + W * 0.035, -H * 0.5 + H * 0.045, W * 0.93, H * 0.91, r * 0.7, "rgba(255,224,150,0.3)", Math.max(1, Math.min(W, H) * 0.012));
}

/** Medallón ornamentado centrado en (0,0): aro de oro, cuentas, muescas rúnicas y gema. */
function medallion(ctx: CanvasRenderingContext2D, M: number, charge: number, t: number): void {
  const c = clamp01(charge);
  ell(ctx, 0, 0, M, M);
  ctx.fillStyle = rad(ctx, -M * 0.32, -M * 0.36, M * 1.7, [[0, "#fff8d6"], [0.28, "#ffd76a"], [0.62, "#d99a2a"], [0.86, "#8a5412"], [1, "#5a3408"]]);
  ctx.fill();
  ringEll(ctx, 0, 0, M, M, "#3a2006", Math.max(1.4, M * 0.07), 0.95);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.1;
    const px = Math.cos(a) * M * 0.87;
    const py = Math.sin(a) * M * 0.87;
    fillEll(ctx, px, py, Math.max(1, M * 0.045), Math.max(1, M * 0.045), "#fff3c0", 0.75);
    fillEll(ctx, px + M * 0.015, py + M * 0.02, Math.max(0.8, M * 0.03), Math.max(0.8, M * 0.03), "#6a3e0a", 0.5);
  }
  ringEll(ctx, 0, 0, M * 0.72, M * 0.72, "#6a3e0a", Math.max(1.4, M * 0.085), 0.95);
  ell(ctx, 0, 0, M * 0.68, M * 0.68);
  ctx.fillStyle = rad(ctx, 0, 0, M * 0.75, [[0, "#5a2140"], [0.6, "#2a1024"], [1, "#12060f"]]);
  ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.13;
    const lit = clamp01(c * 1.4 - (i % 3) * 0.12 - 0.05);
    ctx.save();
    ctx.translate(Math.cos(a) * M * 0.6, Math.sin(a) * M * 0.6);
    ctx.rotate(a + PI * 0.5);
    ctx.fillStyle = mixHex("#5a3408", i % 2 === 0 ? "#9dffea" : "#ffe38a", lit);
    ctx.beginPath();
    ctx.moveTo(0, -M * 0.075);
    ctx.lineTo(M * 0.05, 0);
    ctx.lineTo(0, M * 0.075);
    ctx.lineTo(-M * 0.05, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  /* gema central tallada */
  const G = M * 0.34;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = -PI * 0.5 + (i / 8) * TAU;
    const rr0 = i % 2 === 0 ? G : G * 0.8;
    const px = Math.cos(a) * rr0;
    const py = Math.sin(a) * rr0;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = rad(ctx, -G * 0.25, -G * 0.3, G * 1.6, [[0, "#ffffff"], [0.25, "#b8f6ff"], [0.55, "#5ac8ff"], [0.85, "#2a5cff"], [1, "#141e7a"]]);
  ctx.fill();
  ctx.strokeStyle = "#0e1450";
  ctx.lineWidth = Math.max(1.2, M * 0.045);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = -PI * 0.5 + (i / 8) * TAU;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * G * 0.8, Math.sin(a) * G * 0.8);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = Math.max(0.8, M * 0.025);
  ctx.stroke();
  fillEll(ctx, -G * 0.25, -G * 0.3, G * 0.3, G * 0.18, "rgba(255,255,255,0.85)", 1, -0.5);
  if (c > 0.02) glow(ctx, 0, 0, G * 2.4, "#9df4ff", (0.45 + 0.1 * Math.sin(t * 0.005)) * c);
}

/** Cadena de eslabones en V desde arriba hasta la anilla del medallón. */
function chain(ctx: CanvasRenderingContext2D, W: number, H: number, cy: number, M: number, t: number): void {
  const by = cy - M - M * 0.14;
  ringEll(ctx, 0, by, M * 0.15, M * 0.15, "#4a2a08", Math.max(2, M * 0.1), 0.95);
  ringEll(ctx, 0, by, M * 0.15, M * 0.15, "#ffe08a", Math.max(1.2, M * 0.055), 0.95);
  for (let side = -1; side <= 1; side += 2) {
    const sx = side * W * 0.36;
    const sy = -H * 0.52;
    const kx = side * W * 0.3;
    const ky = by - H * 0.03;
    const links = 9;
    for (let i = 0; i < links; i++) {
      const s = i / (links - 1);
      const q = 1 - s;
      const px = q * q * sx + 2 * q * s * kx + s * s * 0;
      const py = q * q * sy + 2 * q * s * ky + s * s * by;
      const tx = 2 * q * (kx - sx) + 2 * s * (0 - kx);
      const ty = 2 * q * (ky - sy) + 2 * s * (by - ky);
      const ang = Math.atan2(ty, tx) + (i % 2 === 0 ? 0 : PI * 0.5);
      const lr = Math.max(1.2, M * (0.085 + 0.012 * Math.sin(t * 0.004 + i)));
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ell(ctx, 0, 0, lr * (i % 2 === 0 ? 1.35 : 0.8), lr * 0.8);
      ctx.fillStyle = lin(ctx, -lr, -lr, lr, lr, i % 2 === 0 ? [[0, "#fff3c0"], [0.5, "#f0b93c"], [1, "#8a5412"]] : [[0, "#ffe08a"], [0.5, "#c98a22"], [1, "#6a3e0a"]]);
      ctx.fill();
      ctx.strokeStyle = "#3a2006";
      ctx.lineWidth = Math.max(0.8, M * 0.035);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Dos anillos rúnicos radiales que se expanden y giran en sentidos opuestos. */
function drawRuneRings(ctx: CanvasRenderingContext2D, M: number, cy: number, u: number, t: number): void {
  const k = phase(u, 0.205, 0.86);
  if (k <= 0 || k >= 1) return;
  const grow = easeOutExpo(k);
  const fade = Math.pow(1 - k, 1.25);
  for (let ring = 0; ring < 2; ring++) {
    const r = pos(M * (ring === 0 ? 1.12 + 1.1 * grow : 1.5 + 1.4 * grow));
    const a0 = (ring === 0 ? 1 : -1) * (t * (ring === 0 ? 0.0007 : 0.001) + k * (ring === 0 ? 1.4 : -1.1));
    const lw = Math.max(1.2, M * (ring === 0 ? 0.075 : 0.055) * (1 - 0.45 * k));
    ctx.save();
    ga(ctx, fade * (ring === 0 ? 0.95 : 0.8));
    ctx.strokeStyle = ring === 0 ? "#ffe38a" : "#bfefff";
    ctx.lineWidth = lw;
    for (let s = 0; s < 2; s++) {
      const st = a0 + s * PI;
      ctx.beginPath();
      ctx.arc(0, cy, r, st, st + PI * 0.72);
      ctx.stroke();
    }
    const n = ring === 0 ? 10 : 8;
    ctx.lineWidth = lw * 0.55;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(ca * (r - lw * 1.6), cy + sa * (r - lw * 1.6));
      ctx.lineTo(ca * (r + lw * 1.9), cy + sa * (r + lw * 1.9));
      ctx.stroke();
    }
    ctx.restore();
  }
}

function relicParticle(ctx: CanvasRenderingContext2D, px: number, py: number, s: number, rot: number, a: number, variant: number, i: number): void {
  if (!(s > 0.05) || !(a > 0.004)) return;
  const kind = variant % 4;
  if (kind === 0) {
    ctx.save();
    ga(ctx, a);
    ctx.translate(px, py);
    ctx.rotate(rot);
    diamondPath(ctx, 0, 0, s * 1.9, s * 3.4);
    ctx.fillStyle = lin(ctx, 0, -s * 1.7, 0, s * 1.7, [[0, "#fff8d6"], [0.5, "#ffd05a"], [1, "#b06e18"]]);
    ctx.fill();
    ctx.restore();
  } else if (kind === 1) {
    drawSparkle(ctx, px, py, s * 2.4, rot, i % 3 === 0 ? "#bfefff" : "#fff3c4", a);
  } else if (kind === 2) {
    ringEll(ctx, px, py, s * 1.5, s * 1.5, i % 2 === 0 ? "#ffe38a" : "#bfefff", Math.max(1, s * 0.5), a * 0.95);
    fillEll(ctx, px, py, Math.max(0.7, s * 0.45), Math.max(0.7, s * 0.45), "#ffffff", a);
  } else {
    glow(ctx, px, py, s * 3.4, i % 2 === 0 ? GOLD : "#bfefff", a * 0.8);
    fillEll(ctx, px, py, Math.max(0.8, s * 0.5), Math.max(0.8, s * 0.5), "#fffbe6", a);
  }
}

function relicClosed(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  const { M, cy } = relicGeo(W, H);
  ctx.save();
  ctx.translate(x, y);
  relicPlate(ctx, W, H, 0.28 + 0.08 * Math.sin(t * 0.003));
  glow(ctx, 0, cy, Math.max(W, H) * 0.6, GOLD, 0.16);
  chain(ctx, W, H, cy, M, t);
  ctx.save();
  ctx.translate(0, cy);
  medallion(ctx, M, 0.2 + 0.08 * Math.sin(t * 0.004), t);
  ctx.restore();
  twinkle(ctx, -M * 0.85, cy - M * 0.9, M * 0.26, "#fff3c4", 0.55 + 0.35 * Math.sin(t * 0.004), 0.2 + t * 0.0004);
  twinkle(ctx, M * 0.9, cy + M * 0.7, M * 0.2, "#bfefff", 0.45 + 0.3 * Math.cos(t * 0.003), 0.1);
  ctx.restore();
}

function relicTail(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  drawTailMotes(d, ps, RELIC_COLS, 1.05);
  const fade = Math.pow(1 - clamp01(d.tail01), 2);
  if (fade <= 0.004 || ps.length === 0) return;
  const drift = Math.min(26, (Math.max(0, d.tailAge) / 1000) * 12);
  for (let i = 0; i < 10; i++) {
    const p = ps[(i * 3 + 2) % ps.length];
    const a = p.angle + d.t * 0.0011 * (i % 2 === 0 ? 1 : -0.8) + i * 0.6;
    const px = d.x + Math.cos(a) * (d.W * 0.54 + 4 + drift * 0.4 + Math.sin(d.t * 0.002 + i) * 3);
    const py = d.y + Math.sin(a) * (d.H * 0.56 + 3 + drift * 0.4) + Math.sin(d.t * 0.0016 + i * 1.4) * 3;
    const tw = 0.5 + 0.5 * Math.sin(d.t * 0.006 + i * 1.9 + p.variant);
    const col = RELIC_COLS[(i + 1) % RELIC_COLS.length] || GOLD;
    if (i % 3 === 0) drawSparkle(d.ctx, px, py, 2.6 + p.size * 0.5, d.t * 0.0009 + i, col, fade * (0.4 + 0.5 * tw));
    else if (i % 3 === 1) ringEll(d.ctx, px, py, 2 + p.size * 0.35, 2 + p.size * 0.35, col, 1.2, fade * (0.35 + 0.45 * tw));
    else {
      glow(d.ctx, px, py, 2.6 + p.size * 0.7, col, fade * (0.3 + 0.45 * tw));
      fillEll(d.ctx, px, py, 1.2 + p.size * 0.14, 1.2 + p.size * 0.14, "#fffbe6", fade * (0.35 + 0.4 * tw) * 0.9);
    }
  }
}

function relicRest(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t } = d;
  glow(ctx, x, y, Math.max(W, H) * 0.66, mixHex(GOLD, d.accent, 0.25), 0.07 + 0.03 * Math.sin(t * 0.0022));
  const pts: readonly (readonly [number, number])[] = [[-0.46, -0.38], [0.46, -0.34], [0.44, 0.38], [-0.44, 0.4], [0.0, -0.47]];
  for (let i = 0; i < pts.length; i++) {
    const tw = 0.45 + 0.4 * Math.sin(t * 0.0034 + i * 1.9);
    twinkle(ctx, x + pts[i][0] * W, y + pts[i][1] * H, 2.8 + 1.0 * Math.sin(i * 2.3), RELIC_COLS[i % 4] || GOLD, 0.8 * tw, i * 0.8 + t * 0.0005);
  }
}

function relicFrame(d: EffectDrawCtx, ps: readonly EffectParticle[]): void {
  const { ctx, x, y, W, H, u, t, durationMs } = d;
  const { M, cy, anchorY } = relicGeo(W, H);
  const Rg = Math.max(W, H);
  const ant = phase(u, 0, 0.2);
  const rsh = ant * ant;
  const hot = easeInCubic(ant) * (1 - phase(u, 0.56, 0.92));
  const plateA = 1 - easeOutCubic(phase(u, 0.2, 0.46));
  const halfA = 1 - easeInOutCubic(phase(u, 0.74, 0.97));
  const split = phase(u, 0.2, 0.62);
  const sp = split > 0 ? easeOutBack(split, 1.7) : 0;
  /* giro 3D (scaleX = cos) durante la anticipación: 3 vueltas acelerando */
  const spin = rsh * TAU * 3;
  const csRaw = u < 0.2 ? Math.cos(spin) : 1;
  const cs = Math.abs(csRaw) < 0.05 ? (csRaw < 0 ? -0.05 : 0.05) : csRaw;
  const swing = u < 0.2 ? Math.sin(ant * 40) * rsh * 0.08 : wobble(phase(u, 0.2, 0.95) * 0.8, 1.7, 3.0) * 0.42;
  ctx.save();
  ctx.translate(x, y);
  if (plateA > 0.004) {
    ctx.save();
    ga(ctx, plateA);
    relicPlate(ctx, W, H, 0.2 + 0.7 * hot);
    ctx.restore();
  }
  glow(ctx, 0, cy, Rg * (0.62 + 0.18 * Math.min(1.4, sp)), GOLD, 0.14 + 0.45 * hot + 0.2 * sp * (1 - phase(u, 0.55, 0.92)));
  /* grupo pendular anclado arriba: cadena, anillos, núcleo y mitades */
  ctx.save();
  ctx.translate(0, anchorY);
  ctx.rotate(swing);
  ctx.translate(0, -anchorY);
  chain(ctx, W, H, cy, M, t);
  drawRuneRings(ctx, M, cy, u, t);
  /* anillo rúnico contrarrotante durante la carga */
  if (u < 0.22) {
    const rk = M * 0.92;
    ctx.save();
    ga(ctx, 0.2 + 0.7 * rsh);
    ctx.strokeStyle = "#bfefff";
    ctx.lineWidth = Math.max(1.2, M * 0.055);
    for (let i = 0; i < 10; i++) {
      const a = -spin * 0.85 + (i / 10) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(ca * (rk - M * 0.1), cy + sa * (rk - M * 0.1));
      ctx.lineTo(ca * (rk + M * 0.1), cy + sa * (rk + M * 0.1));
      ctx.stroke();
    }
    ctx.restore();
  }
  /* estallido de núcleo tras las mitades */
  const coreK = phase(u, 0.2, 0.78);
  if (coreK > 0 && coreK < 1) {
    const cg = easeOutExpo(phase(u, 0.2, 0.42));
    const cf = Math.pow(1 - coreK, 1.2) * (1 - phase(u, 0.7, 0.78));
    if (cf > 0.004) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ga(ctx, cf);
      glow(ctx, 0, cy, M * (0.5 + 1.5 * cg), "#fff3c4", 0.95);
      glow(ctx, 0, cy, M * (0.25 + 0.7 * cg), "#ffffff", 0.9);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + t * 0.0005 + coreK * 0.6;
        const r0 = M * (0.15 + 0.25 * cg);
        const r1 = M * (0.6 + (0.9 + 0.35 * (i % 2)) * cg);
        const wd = M * 0.055 * cg;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(ca * r1, cy + sa * r1);
        ctx.lineTo(ca * r0 - sa * wd, cy + sa * r0 + ca * wd);
        ctx.lineTo(ca * r0 + sa * wd, cy + sa * r0 - ca * wd);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? "rgba(255,246,200,0.9)" : "rgba(190,240,255,0.8)";
        ctx.fill();
      }
      ctx.restore();
    }
  }
  /* medallón completo girando o mitades separándose */
  if (halfA > 0.004) {
    if (u < 0.2) {
      const edge = 1 - Math.min(1, Math.abs(csRaw) / 0.22);
      if (edge > 0.01) fillEll(ctx, 0, cy, M * 0.2, M * 0.96, lin(ctx, -M * 0.2, 0, M * 0.2, 0, [[0, "#8a5412"], [0.5, "#fff0b0"], [1, "#8a5412"]]), edge * 0.95);
      ctx.save();
      ctx.translate(0, cy);
      ctx.scale(cs, 1);
      medallion(ctx, M, Math.min(1, ant * 1.15), t);
      ctx.restore();
    } else {
      const dx = sp * (M * 0.72 + W * 0.03);
      const tilt = sp * 0.22 + phase(u, 0.62, 1) * 0.1;
      const sink = phase(u, 0.74, 0.97);
      const charge = Math.max(0.35, 0.9 * (1 - phase(u, 0.5, 0.9)));
      for (let side = -1; side <= 1; side += 2) {
        ctx.save();
        ga(ctx, halfA);
        ctx.translate(side * dx, cy + sink * H * 0.05);
        ctx.rotate(side * tilt);
        ctx.scale(1 - sink * 0.2, 1 - sink * 0.2);
        ctx.beginPath();
        ctx.rect(side < 0 ? -M * 1.25 : 0, -M * 1.25, M * 1.25, M * 2.5);
        ctx.clip();
        medallion(ctx, M, charge, t);
        ctx.fillStyle = lin(ctx, 0, -M, 0, M, [[0, "rgba(255,246,200,0)"], [0.5, "rgba(255,246,200,0.9)"], [1, "rgba(255,246,200,0)"]]);
        ctx.fillRect(side < 0 ? -M * 0.07 : 0, -M, M * 0.07, M * 2);
        ctx.restore();
      }
    }
  }
  ctx.restore();
  /* chispas que se concentran en la anticipación */
  if (u < 0.25) {
    const pp = clamp01(u / 0.2);
    const gatherA = 1 - phase(u, 0.2, 0.25);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.9 + pp * 0.8;
      const d0 = M * (2.1 - 1.55 * easeInCubic(pp));
      const al = (0.25 + 0.65 * pp) * (0.6 + 0.4 * Math.sin(t * 0.007 + i * 2.0)) * gatherA;
      drawSparkle(ctx, Math.cos(a) * d0 * 1.25, cy + Math.sin(a) * d0 * 0.95, M * (0.14 + 0.09 * pp), t * 0.0009 + i, i % 2 === 0 ? "#fff3c4" : "#bfefff", al);
    }
  }
  /* destello de apertura */
  const flash = pulseBell(u, 0.225, 0.05);
  if (flash > 0.01) {
    glow(ctx, 0, cy, Rg * (0.5 + 0.5 * flash), "#fff6c8", 0.9 * flash);
    glow(ctx, 0, cy, Rg * 0.28, "#ffffff", 0.85 * flash);
  }
  /* esquirlas, chispas y brillos radiales */
  const age = phase(u, 0.2, 1) * durationMs;
  const dist = Rg * 0.6;
  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    const s = particleAt(p, age, dist);
    if (!s || s.alpha <= 0.004) continue;
    relicParticle(ctx, s.x, cy + s.y, s.scale, s.rot, s.alpha, p.variant, i);
  }
  const tw0 = phase(u, 0.58, 1);
  const twFade = 1 - phase(u, 0.9, 1);
  if (tw0 > 0 && twFade > 0.004) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.2;
      const px = Math.cos(a) * W * (0.34 + 0.06 * (i % 2));
      const py = cy + Math.sin(a) * H * (0.26 + 0.05 * (i % 2));
      const k = 0.5 + 0.5 * Math.sin(t * 0.006 + i * 2.1);
      drawSparkle(ctx, px, py, W * (0.03 + 0.02 * k) * (0.6 + 0.4 * tw0), t * 0.0007 + i, RELIC_COLS[i % 4] || GOLD, 0.65 * k * twFade);
    }
  }
  ctx.restore();
}

export const drawRelic: EffectDrawFn = (d) => {
  const ps = makeParticles(d.rng, 24, {
    speedMin: 0.6,
    speedMax: 1.6,
    sizeMin: 2.2,
    sizeMax: 5.6,
    delayMax: 150,
    drag: 2.3,
    gravity: 0.1,
    lifeMin: 0.65,
    lifeMax: 1.3,
    spinMax: 7,
  });
  if (d.closed) {
    relicClosed(d);
    return;
  }
  if (d.inTail) {
    relicTail(d, ps);
    return;
  }
  if (d.final) {
    relicRest(d);
    return;
  }
  relicFrame(d, ps);
};
