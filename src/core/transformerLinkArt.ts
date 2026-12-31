/**
 * Tropikal Enramada — nexo «Transformador» (Canvas 2D puro, determinista).
 *
 * Robot mecánico que se transforma: placas de armadura azul y roja con
 * biseles, bisagras-servo con núcleo luminoso, pistones, espina central y una
 * cabeza robótica con ojos cian junto al nodo hijo. Al crecer (`progress`) las
 * placas se despliegan plegadas tras la cabeza; al moverse, celebrar o estar
 * activo (`transform` / `energize`) una onda de conversión recorre los
 * segmentos girando y abriendo las placas; en reposo respira con servo suave
 * y un pulso viaja por el núcleo. `reduced` congela toda la animación.
 */
import {
  LINK_TAU,
  linkActiveMorph,
  linkArcLengths,
  linkChamferPath,
  linkClamp,
  linkCleanColor,
  linkEaseOutBack,
  linkFin,
  linkFract,
  linkHk,
  linkMixColor,
  linkMixParam,
  linkPointOn,
  linkRadialGlow,
  linkSampleSpan,
  linkSanitizePath,
  linkStrokeA,
  linkTraceSmooth,
  linkWrapTime,
  type LinkFrame,
  type LinkMorph,
  type LinkPt,
} from "./linkArtUtil";

export interface TransformerLinkPalette {
  dark: string;
  steel: string;
  steelLight: string;
  edge: string;
  bolt: string;
  blueDeep: string;
  blue: string;
  blueLight: string;
  redDeep: string;
  red: string;
  redLight: string;
  glow: string;
  core: string;
}

export const TRANSFORMER_LINK_PALETTE: TransformerLinkPalette = {
  dark: "#0b1220",
  steel: "#283548",
  steelLight: "#7288a8",
  edge: "#dbe8fa",
  bolt: "#050a12",
  blueDeep: "#0d2360",
  blue: "#2054e8",
  blueLight: "#79b4ff",
  redDeep: "#5c0d1c",
  red: "#e12a3f",
  redLight: "#ff8f8f",
  glow: "#33e6ff",
  core: "#e9fdff",
};

export interface TransformerThemeLike {
  accent?: string;
  accent2?: string;
  energyGlow?: string;
}

/** Paleta del transformador: armadura azul/roja fija + núcleo del tema. */
export function transformerLinkPaletteFor(theme: TransformerThemeLike | null | undefined): TransformerLinkPalette {
  const d = TRANSFORMER_LINK_PALETTE;
  const th = theme && typeof theme === "object" ? theme : null;
  const acc2 = linkCleanColor(th?.accent2);
  const glow = linkCleanColor(th?.energyGlow) ?? linkCleanColor(th?.accent) ?? null;
  if (!glow && !acc2) return { ...d };
  const g = glow ?? d.glow;
  return {
    ...d,
    glow: g,
    core: acc2 ?? linkMixColor(g, "#ffffff", 0.7),
  };
}

import { growthWidthMul, GROWTH_TAPER_FLOOR, type GrowthTaperSpec } from "./growth";
import { strokePolylineTapered } from "./growthArt";

export interface TransformerLinkOptions {
  reduced?: boolean;
  widthScale?: number;
  /** Intensidad de celebración (0..1). */
  celebrate?: number;
  /** Progreso 0..1 de una onda de conversión puntual (0 = reposo). */
  transform?: number;
  /** Brillo/actividad sostenida (selección, foco, Presentar) 0..1. */
  energize?: number;
  insetA?: number;
  insetB?: number;
  pathOverride?: readonly LinkPt[] | null;
  morph?: LinkMorph | null;
  /** Taper de crecimiento A10 (ausente = dibujo clásico). */
  taper?: GrowthTaperSpec | null;
}

/** Polilínea natural del transformador: arco mecánico contenido, sin lazos. */
export function transformerLinkPath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  seed: number,
  _timeMs = 0,
  _reduced = false,
  samples = 28,
): LinkPt[] {
  const ax = linkFin(a?.x, 0);
  const ay = linkFin(a?.y, 0);
  const bx = linkFin(b?.x, 0);
  const by = linkFin(b?.y, 0);
  const n = linkClamp(Math.round(linkFin(samples, 28)), 2, 64);
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (!(len > 1e-6)) return [{ x: ax, y: ay }, { x: bx, y: by }];
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const s = (Math.floor(linkFin(seed, 1)) >>> 0) || 1;
  const sign = linkHk(s, 1) < 0.5 ? -1 : 1;
  const amp = len * 0.052 * sign * (0.72 + 0.28 * linkHk(s, 2));
  const out: LinkPt[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const off = amp * Math.sin(Math.PI * u) * (0.82 + 0.18 * Math.sin(u * Math.PI * 2 + linkHk(s, 3) * LINK_TAU));
    out.push({
      x: linkFin(ax + ux * len * u + nx * off, ax + dx * u),
      y: linkFin(ay + uy * len * u + ny * off, ay + dy * u),
    });
  }
  out[0] = { x: ax, y: ay };
  out[n - 1] = { x: bx, y: by };
  return out;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(linkFin(x, 0), linkFin(y, 0), Math.max(0.05, linkFin(r, 1)), 0, LINK_TAU);
}

function clamp01(v: number): number {
  return linkClamp(linkFin(v, 0), 0, 1);
}

function headSide(m: LinkMorph | null, seed: number): number {
  return linkMixParam(m, seed, 0x6a) < 0.5 ? -1 : 1;
}

function drawServo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  pal: TransformerLinkPalette,
  w: number,
  glowAmt: number,
  pulse: number,
  reduced: boolean,
  spin: number,
): void {
  if (!(r > 0.4)) return;
  ctx.save();
  ctx.translate(x, y);
  circle(ctx, 1.6, 3.4, r * 0.95);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();
  circle(ctx, 0, 0, r);
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, pal.edge);
  g.addColorStop(0.32, pal.steelLight);
  g.addColorStop(0.68, pal.steel);
  g.addColorStop(1, pal.dark);
  ctx.fillStyle = g;
  ctx.fill();
  linkStrokeA(ctx, pal.bolt, 0.9, Math.max(0.8, w * 1.25));
  circle(ctx, 0, 0, r * 0.62);
  ctx.fillStyle = pal.bolt;
  ctx.fill();
  ctx.save();
  ctx.rotate(spin);
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((k / 4) * LINK_TAU);
    ctx.beginPath();
    ctx.rect(-r * 0.08, -r * 0.56, r * 0.16, r * 0.2);
    ctx.fillStyle = pal.steel;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  circle(ctx, 0, 0, r * (0.3 + 0.05 * pulse));
  ctx.fillStyle = linkMixColor(pal.glow, pal.core, reduced ? 0.45 : 0.25 + 0.5 * pulse);
  ctx.globalAlpha = clamp01(0.82 + 0.18 * glowAmt);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (glowAmt > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    linkRadialGlow(ctx, 0, 0, r * (1.7 + 0.8 * glowAmt), pal.core, pal.glow, 0.5 * glowAmt);
    ctx.restore();
  }
  ctx.restore();
}

function drawRobotHead(
  ctx: CanvasRenderingContext2D,
  at: LinkFrame,
  hl: number,
  hw: number,
  pal: TransformerLinkPalette,
  w: number,
  glow: number,
  tilt: number,
  scale: number,
): void {
  const ang = Math.atan2(at.ty, at.tx) + tilt;
  const paint = (shadow: boolean): void => {
    ctx.save();
    ctx.translate(at.x + (shadow ? 2.4 : 0), at.y + (shadow ? 4.8 : 0));
    ctx.rotate(ang);
    ctx.scale(scale, scale);
    ctx.translate(-hl * 0.44, 0);
    const fill = "rgba(0,0,0,0.28)";
    /* Aletas rojas traseras. */
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-hl * 0.16, side * hw * 0.44);
      ctx.lineTo(-hl * 0.62, side * hw * 0.92);
      ctx.lineTo(-hl * 0.42, side * hw * 0.28);
      ctx.closePath();
      if (shadow) {
        ctx.fillStyle = fill;
        ctx.fill();
      } else {
        const fg = ctx.createLinearGradient(0, side * hw * 0.3, 0, side * hw * 0.9);
        fg.addColorStop(0, pal.red);
        fg.addColorStop(1, pal.redDeep);
        ctx.fillStyle = fg;
        ctx.fill();
        linkStrokeA(ctx, pal.bolt, 0.85, Math.max(0.6, 1.0 * w));
      }
    }
    /* Casco azul achaflanado. */
    const helmets: Array<[number, number]> = [
      [-hl * 0.52, -hw * 0.24],
      [-hl * 0.28, -hw * 0.48],
      [hl * 0.12, -hw * 0.48],
      [hl * 0.4, -hw * 0.28],
      [hl * 0.5, 0],
      [hl * 0.4, hw * 0.28],
      [hl * 0.12, hw * 0.48],
      [-hl * 0.28, hw * 0.48],
      [-hl * 0.52, hw * 0.24],
      [-hl * 0.58, 0],
    ];
    ctx.beginPath();
    ctx.moveTo(helmets[0][0], helmets[0][1]);
    for (let i = 1; i < helmets.length; i++) ctx.lineTo(helmets[i][0], helmets[i][1]);
    ctx.closePath();
    if (shadow) {
      ctx.fillStyle = fill;
      ctx.fill();
    } else {
      const hg = ctx.createLinearGradient(0, -hw * 0.5, 0, hw * 0.5);
      hg.addColorStop(0, pal.blueLight);
      hg.addColorStop(0.35, pal.blue);
      hg.addColorStop(1, pal.blueDeep);
      ctx.fillStyle = hg;
      ctx.fill();
      linkStrokeA(ctx, pal.bolt, 0.92, Math.max(0.8, 1.5 * w));
      /* Cresta frontal. */
      ctx.beginPath();
      ctx.moveTo(-hl * 0.42, 0);
      ctx.lineTo(-hl * 0.16, -hw * 0.22);
      ctx.lineTo(hl * 0.06, 0);
      ctx.lineTo(-hl * 0.16, hw * 0.22);
      ctx.closePath();
      ctx.fillStyle = linkMixColor(pal.blue, pal.blueLight, 0.55);
      ctx.fill();
      linkStrokeA(ctx, pal.edge, 0.42, Math.max(0.5, 0.9 * w));
    }
    if (!shadow) {
      /* Máscara plateada. */
      const mask: Array<[number, number]> = [
        [-hl * 0.06, -hw * 0.3],
        [hl * 0.24, -hw * 0.24],
        [hl * 0.44, 0],
        [hl * 0.24, hw * 0.24],
        [-hl * 0.06, hw * 0.3],
        [-hl * 0.16, 0],
      ];
      ctx.beginPath();
      ctx.moveTo(mask[0][0], mask[0][1]);
      for (let i = 1; i < mask.length; i++) ctx.lineTo(mask[i][0], mask[i][1]);
      ctx.closePath();
      const mg = ctx.createLinearGradient(0, -hw * 0.3, 0, hw * 0.3);
      mg.addColorStop(0, pal.edge);
      mg.addColorStop(0.4, pal.steelLight);
      mg.addColorStop(1, pal.steel);
      ctx.fillStyle = mg;
      ctx.fill();
      linkStrokeA(ctx, pal.bolt, 0.78, Math.max(0.6, 1.0 * w));
      /* Rejilla de boca. */
      ctx.beginPath();
      ctx.moveTo(hl * 0.16, -hw * 0.1);
      ctx.lineTo(hl * 0.32, 0);
      ctx.lineTo(hl * 0.16, hw * 0.1);
      linkStrokeA(ctx, pal.dark, 0.72, Math.max(0.6, 1.0 * w));
      /* Ojos cian inclinados. */
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(hl * 0.1, side * hw * 0.2);
        ctx.rotate(side * -0.26);
        linkChamferPath(ctx, -hl * 0.11, -hw * 0.075, hl * 0.22, hw * 0.15, hw * 0.04);
        ctx.fillStyle = pal.glow;
        ctx.fill();
        linkChamferPath(ctx, -hl * 0.07, -hw * 0.04, hl * 0.14, hw * 0.08, hw * 0.02);
        ctx.fillStyle = pal.core;
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  };
  paint(true);
  paint(false);
  if (glow > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const fx = at.x + at.tx * hl * 0.02;
    const fy = at.y + at.ty * hl * 0.02;
    linkRadialGlow(ctx, fx, fy, hl * (0.8 + 0.65 * glow), pal.core, pal.glow, 0.42 * glow);
    const nx = -at.ty;
    const ny = at.tx;
    linkRadialGlow(ctx, fx + nx * hw * 0.2, fy + ny * hw * 0.2, hl * 0.45, pal.core, pal.glow, 0.5 * glow);
    linkRadialGlow(ctx, fx - nx * hw * 0.2, fy - ny * hw * 0.2, hl * 0.45, pal.core, pal.glow, 0.5 * glow);
    ctx.restore();
  }
}

/** Dibuja el nexo «Transformador» entre `a` (padre) y `b` (hijo). */
export function drawTransformerLink(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  seed: number,
  progress: number,
  timeMs: number,
  theme: TransformerThemeLike | null | undefined,
  opts: TransformerLinkOptions = {},
): void {
  if (!ctx) return;
  const prog = linkClamp(linkFin(progress, 0), 0, 1);
  if (prog <= 0.003) return;
  const reduced = opts.reduced === true;
  const t = reduced ? 0 : linkWrapTime(linkFin(timeMs, 0));
  const W = linkClamp(linkFin(opts.widthScale, 1), 0.2, 4);
  const cel = linkClamp(linkFin(opts.celebrate, 0), 0, 1);
  const transform = linkClamp(linkFin(opts.transform, 0), 0, 1);
  const energize = linkClamp(linkFin(opts.energize, 0), 0, 1);
  const mm = linkActiveMorph(opts.morph);
  const pal = transformerLinkPaletteFor(theme);
  const aP: LinkPt = { x: linkFin(a?.x, 0), y: linkFin(a?.y, 0) };
  const bP: LinkPt = { x: linkFin(b?.x, 0), y: linkFin(b?.y, 0) };
  const sInt = (Math.floor(linkFin(seed, 1)) >>> 0) || 1;
  const override = linkSanitizePath(opts.pathOverride, 256);
  const base = override ?? transformerLinkPath(aP, bP, sInt, t, reduced, 28);
  const { arcs, total } = linkArcLengths(base);
  if (!(total > 2.5)) return;

  const cap = total * 0.32;
  const s0 = linkClamp(linkFin(opts.insetA, 0), 0, cap);
  let s1 = total - linkClamp(linkFin(opts.insetB, 0), 0, cap);
  const minSpan = total * 0.36;
  if (s1 - s0 < minSpan) s1 = Math.min(total, s0 + minSpan);
  const span = Math.max(0.5, s1 - s0);
  const sCut = s0 + prog * span;
  const done = prog >= 0.999;
  const dFront = Math.max(0, sCut - s0);
  const gt = opts.taper ?? null;
  const gMulAt = (s: number): number =>
    gt ? growthWidthMul(linkClamp(s / Math.max(1e-6, total), 0, 1), gt.level, gt.floor ?? GROWTH_TAPER_FLOOR) : 1;

  const scaleMul = 0.92 + 0.15 * linkMixParam(mm, sInt, 0x13);
  const H = 16.0 * W * scaleMul;
  const ph = linkMixParam(mm, sInt, 0x31) * LINK_TAU;
  let hl = linkClamp(span * 0.2, 11 * W, 23 * W) * (0.92 + 0.16 * linkMixParam(mm, sInt, 0x14));
  hl = Math.min(hl, Math.max(6 * W, span * 0.38));
  const bodyEndS = Math.max(s0, s1 - hl * 0.84);
  const fullBodySpan = Math.max(0.5, bodyEndS - s0);
  const segCount = linkClamp(Math.ceil(fullBodySpan / Math.max(H * 1.18, 4.2 * W)), 2, 14);
  const segLen = fullBodySpan / segCount;
  const plateL = segLen * 0.82;
  const pulse = reduced ? 0.55 : 0.55 + 0.45 * Math.sin(t * 0.0045 + ph);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  /* 1) Espina central (riel) desde el padre hasta el frente actual. */
  const railS = Math.min(sCut, s1);
  const railStroke = (rail: LinkPt[], color: string, alpha: number, width: number): void => {
    if (!gt) {
      linkTraceSmooth(ctx, rail);
      linkStrokeA(ctx, color, alpha, width);
    } else {
      strokePolylineTapered(ctx, rail, color, width, gt, { alpha, totalLength: total, roundCap: true });
    }
  };
  if (railS - s0 > 1.2) {
    const rail = linkSampleSpan(base, arcs, total, s0, railS, linkClamp(Math.ceil((railS - s0) / Math.max(4 * W, 3)), 4, 22));
    ctx.save();
    ctx.translate(2, 4.4);
    railStroke(rail, "rgba(0,0,0,0.25)", 1, H * 0.5);
    ctx.restore();
    railStroke(rail, pal.bolt, 0.95, H * 0.56);
    railStroke(rail, pal.steel, 0.95, H * 0.4);
    railStroke(rail, pal.steelLight, 0.55, Math.max(0.6, H * 0.07));
    railStroke(rail, pal.glow, 0.5 + 0.24 * pulse + 0.2 * energize, Math.max(0.8, H * 0.13));
    railStroke(rail, pal.core, 0.45 + 0.25 * pulse, Math.max(0.5, H * 0.055));
  }

  /* 2) Anclaje-hembra en el padre (hub blindado). */
  {
    const hubAt = linkPointOn(base, arcs, total, s0);
    const ang = Math.atan2(hubAt.ty, hubAt.tx);
    const rH = H * 0.52;
    ctx.save();
    ctx.translate(hubAt.x, hubAt.y);
    ctx.rotate(ang);
    circle(ctx, 1.8, 3.8, rH * 0.96);
    ctx.fillStyle = "rgba(0,0,0,0.26)";
    ctx.fill();
    linkChamferPath(ctx, -rH * 0.92, -rH * 0.86, rH * 1.84, rH * 1.72, rH * 0.34);
    const hg = ctx.createLinearGradient(0, -rH, 0, rH);
    hg.addColorStop(0, pal.edge);
    hg.addColorStop(0.3, pal.steelLight);
    hg.addColorStop(0.72, pal.steel);
    hg.addColorStop(1, pal.dark);
    ctx.fillStyle = hg;
    ctx.fill();
    linkStrokeA(ctx, pal.bolt, 0.92, Math.max(0.8, 1.35 * W));
    linkChamferPath(ctx, -rH * 0.62, -rH * 0.58, rH * 1.24, rH * 1.16, rH * 0.24);
    ctx.fillStyle = pal.blueDeep;
    ctx.fill();
    linkStrokeA(ctx, pal.blue, 0.8, Math.max(0.6, 1.1 * W));
    circle(ctx, 0, 0, rH * 0.25);
    ctx.fillStyle = linkMixColor(pal.glow, pal.core, 0.35);
    ctx.fill();
    if (pulse + energize + cel > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      linkRadialGlow(ctx, 0, 0, rH * (0.9 + 0.6 * energize + 0.5 * cel), pal.core, pal.glow, 0.42 * pulse + 0.3 * energize + 0.3 * cel);
      ctx.restore();
    }
    ctx.restore();
  }

  /* 3) Placas de armadura desplegándose + onda de conversión. */
  const waveAt = (i: number): number => {
    if (!(transform > 0.001)) return 0;
    const u = linkClamp(transform * (segCount + 2) * 0.5 - i * 0.34, 0, 1);
    return Math.sin(Math.PI * u);
  };
  for (let i = 0; i < segCount; i++) {
    const centerD = (i + 0.5) * segLen;
    const unfRaw = linkClamp((dFront - centerD + segLen * 0.85) / (segLen * 1.15), 0, 1);
    if (unfRaw <= 0.015) continue;
    const deploy = clamp01(unfRaw);
    const eo = linkClamp(linkEaseOutBack(unfRaw), 0.12, 1.12);
    const wave = waveAt(i);
    const at = linkPointOn(base, arcs, total, s0 + centerD);
    const ang = Math.atan2(at.ty, at.tx);
    const side = i % 2 === 0 ? 1 : -1;
    let lift = (1 - deploy) * H * 0.44 * side + wave * H * 0.36 * side;
    let rotOff = (1 - deploy) * 0.78 * side + wave * 0.82 * side;
    const sx = linkClamp(eo, 0.18, 1.1) * (1 - 0.48 * wave);
    let sy = (0.62 + 0.38 * deploy) * (1 + 0.22 * wave);
    if (!reduced) {
      const br = Math.sin(t * 0.0022 + i * 1.27 + ph);
      rotOff += br * 0.028;
      sy *= 1 + 0.018 * br;
      lift += br * H * 0.018 * side;
    }
    const boost = cel + energize;
    if (boost > 0.01) {
      sy *= 1 + 0.055 * boost;
      rotOff += (reduced ? 0 : Math.sin(t * 0.006 + i * 1.1)) * 0.035 * boost;
    }
    const cx = at.x + at.nx * lift;
    const cy = at.y + at.ny * lift;
    const isRed = i % 4 === 1;
    const cDeep = isRed ? pal.redDeep : pal.blueDeep;
    const cMid = isRed ? pal.red : pal.blue;
    const cLight = isRed ? pal.redLight : pal.blueLight;
    const cut = H * 0.22;
    const gPlate = gMulAt(s0 + centerD);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang + rotOff);
    ctx.scale(sx, sy * Math.max(0.35, gPlate));
    /* Sombra de la placa. */
    ctx.save();
    ctx.translate(1.5, 3.8);
    linkChamferPath(ctx, -plateL / 2, -H / 2, plateL, H, cut);
    ctx.fillStyle = "rgba(0,0,0,0.26)";
    ctx.fill();
    ctx.restore();
    /* Cuerpo de la placa. */
    linkChamferPath(ctx, -plateL / 2, -H / 2, plateL, H, cut);
    const pg = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
    pg.addColorStop(0, cLight);
    pg.addColorStop(0.34, cMid);
    pg.addColorStop(0.72, cMid);
    pg.addColorStop(1, cDeep);
    ctx.fillStyle = pg;
    ctx.fill();
    linkStrokeA(ctx, pal.bolt, 0.92, Math.max(0.8, 1.35 * W));
    /* Bisel superior, sombra inferior y ranura de energía. */
    const inset = Math.max(0.6, cut * 0.7);
    ctx.beginPath();
    ctx.moveTo(-plateL / 2 + inset, -H / 2 + H * 0.16);
    ctx.lineTo(plateL / 2 - inset, -H / 2 + H * 0.16);
    linkStrokeA(ctx, pal.edge, 0.58, Math.max(0.55, 1.0 * W));
    ctx.beginPath();
    ctx.moveTo(-plateL / 2 + inset, H / 2 - H * 0.15);
    ctx.lineTo(plateL / 2 - inset, H / 2 - H * 0.15);
    linkStrokeA(ctx, pal.bolt, 0.62, Math.max(0.7, 1.15 * W));
    const slotL = plateL * 0.5;
    linkChamferPath(ctx, -slotL / 2, -H * 0.13, slotL, H * 0.26, H * 0.07);
    ctx.fillStyle = pal.bolt;
    ctx.fill();
    linkChamferPath(ctx, -slotL / 2 + H * 0.04, -H * 0.06, slotL - H * 0.08, H * 0.12, H * 0.04);
    ctx.fillStyle = linkMixColor(pal.glow, pal.core, 0.3 + 0.35 * wave + 0.2 * pulse);
    ctx.globalAlpha = clamp01(0.72 + 0.22 * pulse + 0.25 * wave + 0.18 * energize);
    ctx.fill();
    ctx.globalAlpha = 1;
    /* Cheurones laterales y remaches. */
    if (plateL > H * 0.7) {
      ctx.beginPath();
      ctx.moveTo(-plateL * 0.3, -H * 0.29);
      ctx.lineTo(-plateL * 0.13, -H * 0.12);
      ctx.moveTo(-plateL * 0.3, H * 0.29);
      ctx.lineTo(-plateL * 0.13, H * 0.12);
      ctx.moveTo(plateL * 0.28, -H * 0.29);
      ctx.lineTo(plateL * 0.14, -H * 0.13);
      ctx.moveTo(plateL * 0.28, H * 0.29);
      ctx.lineTo(plateL * 0.14, H * 0.13);
      linkStrokeA(ctx, cDeep, 0.72, Math.max(0.5, 0.95 * W));
      ctx.beginPath();
      ctx.moveTo(-plateL * 0.16, -H * 0.3);
      ctx.lineTo(-plateL * 0.16 + H * 0.12, -H * 0.3);
      linkStrokeA(ctx, pal.edge, 0.35, Math.max(0.45, 0.75 * W));
    }
    if (plateL > H * 0.95) {
      const rv = Math.max(0.45, H * 0.055);
      for (const sxr of [-1, 1]) {
        for (const syr of [-1, 1]) {
          circle(ctx, sxr * (plateL / 2 - cut * 0.75), syr * (H / 2 - cut * 0.75), rv);
          ctx.fillStyle = pal.bolt;
          ctx.fill();
          circle(ctx, sxr * (plateL / 2 - cut * 0.75) - rv * 0.28, syr * (H / 2 - cut * 0.75) - rv * 0.3, rv * 0.34);
          ctx.fillStyle = pal.edge;
          ctx.globalAlpha = 0.7;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
    if (wave > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      linkRadialGlow(ctx, 0, 0, H * (0.95 + 0.75 * wave), pal.core, isRed ? pal.redLight : pal.glow, 0.46 * wave);
      ctx.restore();
    }
    ctx.restore();
  }

  /* 4) Bisagras-servo entre placas. */
  for (let i = 0; i <= segCount; i++) {
    const s = s0 + i * segLen;
    if (s > sCut + 0.5) break;
    const reveal = linkClamp((dFront - (s - s0) + segLen * 0.45) / (segLen * 0.85), 0, 1);
    if (reveal <= 0.02) continue;
    const at = linkPointOn(base, arcs, total, s);
    const jWave = waveAt(i);
    const rBase = H * 0.3 * linkClamp(0.35 + 0.65 * reveal, 0.35, 1);
    const r = gt ? Math.max(1.2 * W, rBase * Math.max(0.4, gMulAt(s))) : rBase;
    const jGlow = linkClamp(jWave * 0.9 + pulse * 0.25 + cel * 0.6 + energize * 0.45, 0, 1.4);
    drawServo(ctx, at.x, at.y, r, pal, W, jGlow, pulse, reduced, (reduced ? 0 : t * 0.0014 + i * 0.6) + jWave * 1.3);
  }

  /* 5) Pistones laterales entre bisagras visibles. */
  for (let i = 0; i < segCount; i++) {
    const sA = s0 + i * segLen;
    const sB = s0 + (i + 1) * segLen;
    if (sB > dFront + segLen * 0.6 || sB - s0 > fullBodySpan) continue;
    const aF = linkPointOn(base, arcs, total, sA);
    const bF = linkPointOn(base, arcs, total, sB);
    const wave = waveAt(i);
    const side = i % 2 === 0 ? 1 : -1;
    const off = H * (0.46 + 0.08 * wave);
    const ax = aF.x + aF.nx * side * off;
    const ay = aF.y + aF.ny * side * off;
    const bx = bF.x + bF.nx * side * off;
    const by = bF.y + bF.ny * side * off;
    const dl = Math.hypot(bx - ax, by - ay);
    if (!(dl > 1)) continue;
    const ux = (bx - ax) / dl;
    const uy = (by - ay) / dl;
    const slide = reduced ? 0 : Math.sin(t * 0.003 + i * 1.4 + ph) * dl * 0.05;
    const split = linkClamp(dl * 0.44 + slide, dl * 0.18, dl * 0.72);
    const mx = ax + ux * split;
    const my = ay + uy * split;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(mx, my);
    linkStrokeA(ctx, pal.bolt, 0.9, Math.max(1.2, H * 0.18));
    ctx.beginPath();
    ctx.moveTo(ax + ux * dl * 0.08, ay + uy * dl * 0.08);
    ctx.lineTo(mx, my);
    linkStrokeA(ctx, pal.steelLight, 0.85, Math.max(1.0, H * 0.11));
    ctx.beginPath();
    ctx.moveTo(ax + ux * dl * 0.12, ay + uy * dl * 0.12);
    ctx.lineTo(mx - ux * dl * 0.04, my - uy * dl * 0.04);
    linkStrokeA(ctx, pal.edge, 0.4, Math.max(0.5, H * 0.04));
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(bx, by);
    linkStrokeA(ctx, pal.bolt, 0.85, Math.max(1.0, H * 0.12));
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(bx, by);
    linkStrokeA(ctx, pal.edge, 0.75, Math.max(0.7, H * 0.06));
  }

  /* 6) Cabeza robótica en la punta (mira al hijo). */
  {
    const headAt = linkPointOn(base, arcs, total, sCut);
    const hWave = Math.sin(Math.PI * clamp01(transform));
    const headGlow = linkClamp(0.25 + pulse * 0.2 + cel * 0.75 + energize * 0.7 + hWave * 0.9 + (done ? 0.1 : 0.35), 0, 1.6);
    const tilt = (reduced ? 0 : Math.sin(t * 0.0017 + ph) * 0.028) + hWave * 0.14 * headSide(mm, sInt);
    const hScale = linkClamp(0.35 + prog * 3.2, 0.35, 1);
    const headH = gt ? H * 1.05 * Math.max(0.55, gMulAt(sCut)) : H * 1.05;
    drawRobotHead(ctx, headAt, hl, headH, pal, W, headGlow, tilt, hScale);
  }

  /* 7) Cuenta luminosa viajera por el núcleo. */
  if (done) {
    const spanBody = Math.max(1, bodyEndS - s0);
    const beadS = s0 + linkFract(reduced ? 0.35 : t * 0.00023 + linkMixParam(mm, sInt, 0x91)) * spanBody;
    if (beadS > s0 && beadS < bodyEndS) {
      const at = linkPointOn(base, arcs, total, beadS);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      linkRadialGlow(ctx, at.x, at.y, H * (0.7 + 0.2 * pulse + 0.25 * energize), pal.core, pal.glow, reduced ? 0.5 : 0.72);
      ctx.restore();
      circle(ctx, at.x, at.y, Math.max(0.7, H * 0.075));
      ctx.fillStyle = pal.core;
      ctx.fill();
    }
  }

  /* 8) Pulso al crecer / celebración general. */
  if (!done) {
    const headAt = linkPointOn(base, arcs, total, sCut);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    linkRadialGlow(ctx, headAt.x, headAt.y, H * (1.05 + 0.25 * pulse), pal.core, pal.glow, 0.55);
    ctx.restore();
  }
  if (cel > 0.02) {
    const midAt = linkPointOn(base, arcs, total, s0 + span * 0.5);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    linkRadialGlow(ctx, midAt.x, midAt.y, H * (1.5 + 1.3 * cel), pal.core, pal.glow, 0.36 * cel);
    ctx.restore();
  }

  ctx.restore();
}
