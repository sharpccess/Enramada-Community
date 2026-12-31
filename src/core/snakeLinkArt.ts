/**
 * Tropikal Enramada — nexo «Serpiente» (Canvas 2D puro, determinista).
 *
 * Cuerpo orgánico tipo tronco que repta en S: escamas imbricadas en tres
 * carriles, patrón dorsal de rombos, vientre claro con placas transversales,
 * cabeza estilizada junto al nodo hijo con ojo ámbar y lengua bífida que
 * parpadea. Animación viva por `timeMs` (reptar + lengua + brillo viajero);
 * `reduced` la congela. Respeta `progress` (nace del padre y repta al hijo),
 * `widthScale`, `insetA/insetB` (recorte a los bordes de los nodos),
 * `pathOverride` (trazado explícito) y `morph` (semilla A→B).
 */
import {
  LINK_TAU,
  linkActiveMorph,
  linkArcLengths,
  linkClamp,
  linkCleanColor,
  linkFin,
  linkFract,
  linkHk,
  linkMixColor,
  linkMixParam,
  linkPointOn,
  linkRadialGlow,
  linkSampleSpan,
  linkSanitizePath,
  linkSmooth,
  linkStrokeA,
  linkTraceSmooth,
  linkWithAlpha,
  linkWrapTime,
  type LinkFrame,
  type LinkMorph,
  type LinkPt,
  type LinkSpanSample,
} from "./linkArtUtil";

export interface SnakeLinkPalette {
  deep: string;
  dark: string;
  mid: string;
  light: string;
  hi: string;
  gold: string;
  pattern: string;
  belly: string;
  bellyShade: string;
  bellyLine: string;
  eye: string;
  pupil: string;
  tongue: string;
  tongueHi: string;
  glow: string;
  core: string;
}

export const SNAKE_LINK_PALETTE: SnakeLinkPalette = {
  deep: "#0b2218",
  dark: "#123826",
  mid: "#1f5a38",
  light: "#3f8f52",
  hi: "#a5ee7f",
  gold: "#d9c46c",
  pattern: "#0a1d14",
  belly: "#efe5b0",
  bellyShade: "#b7a66a",
  bellyLine: "#8b7846",
  eye: "#ffd24a",
  pupil: "#0b0d08",
  tongue: "#ff4f6d",
  tongueHi: "#ffd6de",
  glow: "#9cff7a",
  core: "#f4ffe4",
};

export interface SnakeThemeLike {
  accent?: string;
  energyGlow?: string;
  flower?: string;
}

/** Paleta de la serpiente: verde jade fijo + brillo del tema (energyGlow/accent). */
export function snakeLinkPaletteFor(theme: SnakeThemeLike | null | undefined): SnakeLinkPalette {
  const d = SNAKE_LINK_PALETTE;
  const th = theme && typeof theme === "object" ? theme : null;
  const glow = linkCleanColor(th?.energyGlow) ?? linkCleanColor(th?.accent) ?? null;
  if (!glow) return { ...d };
  return {
    ...d,
    glow,
    core: linkMixColor(glow, "#ffffff", 0.62),
    hi: linkMixColor(d.hi, glow, 0.24),
  };
}

import { growthWidthMul, GROWTH_TAPER_FLOOR, type GrowthTaperSpec } from "./growth";

export interface SnakeLinkOptions {
  reduced?: boolean;
  widthScale?: number;
  windScale?: number;
  celebrate?: number;
  /** Tramo a recortar en cada extremo (px de mundo) para no hundirse en los nodos. */
  insetA?: number;
  insetB?: number;
  pathOverride?: readonly LinkPt[] | null;
  morph?: LinkMorph | null;
  /** Taper de crecimiento A10 (ausente = dibujo clásico). */
  taper?: GrowthTaperSpec | null;
}

/** Polilínea natural de la serpiente: S orgánica + ondulación viajera al reptar. */
export function snakeLinkPath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  seed: number,
  timeMs = 0,
  reduced = false,
  samples = 36,
  wind = 1,
): LinkPt[] {
  const ax = linkFin(a?.x, 0);
  const ay = linkFin(a?.y, 0);
  const bx = linkFin(b?.x, 0);
  const by = linkFin(b?.y, 0);
  const n = linkClamp(Math.round(linkFin(samples, 36)), 4, 64);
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
  const ph = linkHk(s, 2) * LINK_TAU;
  const bend = Math.min(36, len * 0.135) * (0.78 + 0.22 * linkHk(s, 3));
  const t = reduced ? 0 : linkWrapTime(linkFin(timeMs, 0));
  const speed = 0.00155 * (0.82 + 0.36 * linkHk(s, 4));
  const ripple = reduced ? 0 : Math.min(6.5, len * 0.028) * linkClamp(linkFin(wind, 1), 0, 2.5);
  const out: LinkPt[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const env = Math.pow(Math.sin(Math.PI * u), 1.12);
    const base = sign * bend * env * Math.sin(u * Math.PI * 1.55 + ph * 0.55);
    const wave = ripple * env * Math.sin(u * Math.PI * 3.1 - t * speed + ph * 1.3);
    const off = base + wave;
    out.push({
      x: linkFin(ax + ux * len * u + nx * off, ax + dx * u),
      y: linkFin(ay + uy * len * u + ny * off, ay + dy * u),
    });
  }
  out[0] = { x: ax, y: ay };
  out[n - 1] = { x: bx, y: by };
  return out;
}

interface RibbonSample {
  x: number;
  y: number;
  nx: number;
  ny: number;
  u: number;
}

function traceRibbon(ctx: CanvasRenderingContext2D, samples: readonly RibbonSample[], hwAt: (u: number) => number): void {
  const n = samples.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const q = samples[i];
    const hw = Math.max(0.2, hwAt(q.u));
    const x = q.x + q.nx * hw;
    const y = q.y + q.ny * hw;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = n - 1; i >= 0; i--) {
    const q = samples[i];
    const hw = Math.max(0.2, hwAt(q.u));
    ctx.lineTo(q.x - q.nx * hw, q.y - q.ny * hw);
  }
  ctx.closePath();
}

/** Silueta de la cabeza en coordenadas locales (+x hocico, +y lado ventral). */
function traceSnakeHead(ctx: CanvasRenderingContext2D, hl: number, hw: number): void {
  const xb = -hl;
  const xs = hl * 0.08;
  ctx.beginPath();
  ctx.moveTo(xb, -hw * 0.56);
  ctx.quadraticCurveTo(-hl * 0.54, -hw * 1.04, -hl * 0.28, -hw * 0.95);
  ctx.quadraticCurveTo(hl * 0.01, -hw * 0.82, xs, -hw * 0.16);
  ctx.quadraticCurveTo(xs + hw * 0.15, 0, xs, hw * 0.16);
  ctx.quadraticCurveTo(hl * 0.04, hw * 0.62, -hl * 0.22, hw * 0.82);
  ctx.quadraticCurveTo(-hl * 0.6, hw * 0.95, xb, hw * 0.5);
  ctx.closePath();
}

/** Dibuja el nexo «Serpiente» entre `a` (padre) y `b` (hijo). */
export function drawSnakeLink(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  seed: number,
  progress: number,
  timeMs: number,
  theme: SnakeThemeLike | null | undefined,
  opts: SnakeLinkOptions = {},
): void {
  if (!ctx) return;
  const prog = linkClamp(linkFin(progress, 0), 0, 1);
  if (prog <= 0.003) return;
  const reduced = opts.reduced === true;
  const t = reduced ? 0 : linkWrapTime(linkFin(timeMs, 0));
  const w = linkClamp(linkFin(opts.widthScale, 1), 0.2, 4);
  const wind = linkClamp(linkFin(opts.windScale, 1), 0, 2.5);
  const cel = linkClamp(linkFin(opts.celebrate, 0), 0, 1);
  const mm = linkActiveMorph(opts.morph);
  const pal = snakeLinkPaletteFor(theme);
  const aP: LinkPt = { x: linkFin(a?.x, 0), y: linkFin(a?.y, 0) };
  const bP: LinkPt = { x: linkFin(b?.x, 0), y: linkFin(b?.y, 0) };
  const sInt = (Math.floor(linkFin(seed, 1)) >>> 0) || 1;
  const override = linkSanitizePath(opts.pathOverride, 256);
  const base = override ?? snakeLinkPath(aP, bP, sInt, t, reduced, 36, wind);
  const { arcs, total } = linkArcLengths(base);
  if (!(total > 2)) return;

  /* Recorte a los bordes de los nodos: nunca deja menos del 36 % visible. */
  const cap = total * 0.32;
  const s0 = linkClamp(linkFin(opts.insetA, 0), 0, cap);
  let s1 = total - linkClamp(linkFin(opts.insetB, 0), 0, cap);
  const minSpan = total * 0.36;
  if (s1 - s0 < minSpan) s1 = Math.min(total, s0 + minSpan);
  const span = Math.max(0.5, s1 - s0);
  const sCut = s0 + prog * span;
  const done = prog >= 0.999;

  const midMul = 0.9 + 0.18 * linkMixParam(mm, sInt, 0x12);
  const tailW = 2.1 * w;
  const midW = 9.0 * w * midMul;
  const gt = opts.taper ?? null;
  const widthAt = (u: number): number => {
    const grow = linkSmooth(0, 0.26, u);
    const taper = 1 - 0.34 * linkSmooth(0.64, 1, u);
    const base = Math.max(0.7 * w, (tailW + (midW - tailW) * grow) * taper);
    if (!gt) return base;
    return Math.max(0.35 * w, base * growthWidthMul(linkClamp(u, 0, 1), gt.level, gt.floor ?? GROWTH_TAPER_FLOOR));
  };
  const neckW = widthAt(1);
  const headHW = Math.max(4.2 * w, neckW * 1.55);
  let headLen = linkClamp(span * 0.25, 9.5 * w, 25 * w) * (0.9 + 0.18 * linkMixParam(mm, sInt, 0x11));
  headLen = Math.min(headLen, Math.max(6 * w, span * 0.42));
  const ph = linkMixParam(mm, sInt, 0x21) * LINK_TAU;

  const headAt: LinkFrame = linkPointOn(base, arcs, total, sCut);
  const midFr = linkPointOn(base, arcs, total, s0 + span * 0.5);
  const vent = midFr.ny >= 0 ? 1 : -1;
  const headAng = Math.atan2(headAt.ty, headAt.tx) + (reduced ? 0 : Math.sin(t * 0.0018 + ph) * 0.035);
  const bodyEndS = Math.max(s0, sCut - headLen * 0.72);
  const bodyLen = Math.max(0, bodyEndS - s0);

  let bodySamples: LinkSpanSample[] = [];
  if (bodyLen > 1.2) {
    const cnt = linkClamp(Math.ceil(bodyLen / Math.max(4.2 * w, 3.5)), 6, 30);
    bodySamples = linkSampleSpan(base, arcs, total, s0, bodyEndS, cnt);
  }

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  /* 1) Sombra de contacto de cuerpo y cabeza. */
  if (bodySamples.length >= 2) {
    ctx.save();
    ctx.translate(2.2 * Math.min(1.6, w + 0.4), 4.8 * Math.min(1.6, w + 0.4));
    traceRibbon(ctx, bodySamples, widthAt);
    ctx.fillStyle = "rgba(0,0,0,0.26)";
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(headAt.x + 2.2, headAt.y + 4.8);
  ctx.rotate(headAng);
  ctx.scale(1, vent);
  traceSnakeHead(ctx, headLen, headHW);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();
  ctx.restore();

  /* 2) Cuerpo: cinta con degradado, volumen, escamas, rombos, vientre y cresta. */
  if (bodySamples.length >= 2) {
    const bodyGrad = ctx.createLinearGradient(aP.x, aP.y, bP.x, bP.y);
    bodyGrad.addColorStop(0, pal.deep);
    bodyGrad.addColorStop(0.22, pal.dark);
    bodyGrad.addColorStop(0.5, pal.mid);
    bodyGrad.addColorStop(0.74, pal.light);
    bodyGrad.addColorStop(1, pal.mid);
    traceRibbon(ctx, bodySamples, widthAt);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.save();
    traceRibbon(ctx, bodySamples, widthAt);
    ctx.clip();

    /* Volumen cilíndrico: luz dorsal y sombra ventral. */
    const shade = ctx.createLinearGradient(
      midFr.x - midFr.nx * vent * 10.5 * w,
      midFr.y - midFr.ny * vent * 10.5 * w,
      midFr.x + midFr.nx * vent * 10.5 * w,
      midFr.y + midFr.ny * vent * 10.5 * w,
    );
    shade.addColorStop(0, "rgba(0,0,0,0.24)");
    shade.addColorStop(0.26, "rgba(255,255,255,0.15)");
    shade.addColorStop(0.58, "rgba(255,255,255,0.02)");
    shade.addColorStop(0.84, "rgba(0,0,0,0.16)");
    shade.addColorStop(1, "rgba(0,0,0,0.36)");
    traceRibbon(ctx, bodySamples, widthAt);
    ctx.fillStyle = shade;
    ctx.fill();

    /* Escamas imbricadas: tres carriles alternos + rombos dorsales. */
    const stations = linkClamp(Math.ceil(bodyLen / Math.max(6.2 * w, 4.5)), 3, 26);
    const ds = bodyLen / stations;
    const lanes = [-0.55, 0, 0.55];
    for (let j = 0; j < stations; j++) {
      const sMid = s0 + (j + 0.5) * ds;
      const fr = linkPointOn(base, arcs, total, sMid);
      const u = bodyLen > 0 ? (sMid - s0) / bodyLen : 0;
      const hw = widthAt(u);
      const ang = Math.atan2(fr.ty, fr.tx);
      /* Rombos dorsales amplios (patrón de piel). */
      const blot = linkMixParam(mm, sInt, 0x600 + j * 7);
      if (blot < 0.52) {
        ctx.save();
        ctx.translate(fr.x, fr.y);
        ctx.rotate(ang);
        const dl = ds * 1.12;
        const dw = hw * (0.66 + 0.22 * blot);
        ctx.beginPath();
        ctx.moveTo(dl, 0);
        ctx.quadraticCurveTo(0, dw * 0.7, -dl, 0);
        ctx.quadraticCurveTo(0, -dw * 0.7, dl, 0);
        ctx.closePath();
        ctx.fillStyle = pal.pattern;
        ctx.globalAlpha = 0.42;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
      }
      for (let li = 0; li < lanes.length; li++) {
        const lane = lanes[li];
        const shift = li === 1 ? ds * 0.36 : -ds * 0.12;
        const px = fr.x + fr.nx * lane * hw * 0.86 + fr.tx * shift;
        const py = fr.y + fr.ny * lane * hw * 0.86 + fr.ty * shift;
        const pA = linkMixParam(mm, sInt, 0x700 + j * 11 + (li + 1) * 3);
        const color = li === 1
          ? pA < 0.36 ? pal.deep : pA < 0.68 ? pal.mid : pal.light
          : pA < 0.48 ? pal.mid : pA < 0.82 ? pal.light : pal.hi;
        const ls = ds * (li === 1 ? 1.18 : 1.1);
        const ws = Math.max(1.1 * w, hw * (li === 1 ? 0.86 : 0.68));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(ls * 0.52, 0);
        ctx.quadraticCurveTo(ls * 0.16, ws * 0.62, -ls * 0.34, ws * 0.42);
        ctx.quadraticCurveTo(-ls * 0.6, 0, -ls * 0.34, -ws * 0.42);
        ctx.quadraticCurveTo(ls * 0.16, -ws * 0.62, ls * 0.52, 0);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.88;
        ctx.fill();
        ctx.globalAlpha = 0.58;
        ctx.strokeStyle = pal.deep;
        ctx.lineWidth = Math.max(0.45, 0.72 * w);
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (linkMixParam(mm, sInt, 0x900 + j * 5 + li) < 0.48) {
          ctx.beginPath();
          ctx.moveTo(ls * 0.36, -ws * 0.1);
          ctx.quadraticCurveTo(ls * 0.12, -ws * 0.48, -ls * 0.26, -ws * 0.32);
          linkStrokeA(ctx, pal.hi, 0.42, Math.max(0.5, 0.85 * w));
        }
        ctx.restore();
      }
    }

    /* Vientre claro con placas transversales (lado ventral). */
    if (bodySamples.length >= 3) {
      ctx.beginPath();
      for (let i = 0; i < bodySamples.length; i++) {
        const q = bodySamples[i];
        const hw = widthAt(q.u);
        const x = q.x + q.nx * vent * hw * 0.2;
        const y = q.y + q.ny * vent * hw * 0.2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = bodySamples.length - 1; i >= 0; i--) {
        const q = bodySamples[i];
        const hw = widthAt(q.u);
        ctx.lineTo(q.x + q.nx * vent * hw * 1.08, q.y + q.ny * vent * hw * 1.08);
      }
      ctx.closePath();
      const bg = ctx.createLinearGradient(
        midFr.x - midFr.nx * vent * 8 * w,
        midFr.y - midFr.ny * vent * 8 * w,
        midFr.x + midFr.nx * vent * 8 * w,
        midFr.y + midFr.ny * vent * 8 * w,
      );
      bg.addColorStop(0, linkWithAlpha(pal.belly, 0.92));
      bg.addColorStop(0.7, linkWithAlpha(pal.bellyShade, 0.88));
      bg.addColorStop(1, linkWithAlpha(pal.bellyLine, 0.7));
      ctx.fillStyle = bg;
      ctx.fill();

      const plates = linkClamp(Math.ceil(bodyLen / Math.max(7.6 * w, 5)), 2, 18);
      const dsp = bodyLen / plates;
      for (let j = 0; j < plates; j++) {
        const s = s0 + (j + 0.5) * dsp;
        const fr = linkPointOn(base, arcs, total, s);
        const u = bodyLen > 0 ? (s - s0) / bodyLen : 0;
        const hw = widthAt(u);
        const tx = fr.x + fr.nx * vent * hw * 0.2;
        const ty = fr.y + fr.ny * vent * hw * 0.2;
        const bx2 = fr.x + fr.nx * vent * hw * 1.06;
        const by2 = fr.y + fr.ny * vent * hw * 1.06;
        const cx = fr.x + fr.nx * vent * hw * 0.55 - fr.tx * 1.6 * w;
        const cy = fr.y + fr.ny * vent * hw * 0.55 - fr.ty * 1.6 * w;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(cx, cy, bx2, by2);
        linkStrokeA(ctx, pal.bellyLine, 0.66, 1.15 * w);
        if (j % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - fr.nx * vent * 0.1, ty - fr.ny * vent * 0.1);
          linkStrokeA(ctx, pal.belly, 0.45, 0.9 * w);
        }
      }
    }

    /* Cresta dorsal iluminada + brillo viajero. */
    const ridge: LinkPt[] = [];
    for (let i = 0; i < bodySamples.length; i++) {
      const q = bodySamples[i];
      const hw = widthAt(q.u);
      ridge.push({ x: q.x - q.nx * vent * hw * 0.36, y: q.y - q.ny * vent * hw * 0.36 });
    }
    const pulse = reduced ? 0.55 : 0.55 + 0.45 * Math.sin(t * 0.0042 + ph);
    linkTraceSmooth(ctx, ridge);
    linkStrokeA(ctx, pal.hi, 0.24 + 0.16 * pulse + 0.15 * cel, 1.5 * w);
    linkTraceSmooth(ctx, ridge);
    linkStrokeA(ctx, pal.core, 0.18 + 0.12 * pulse, 0.65 * w);

    const glowAt = linkClamp(s0 + linkFract(reduced ? 0.48 : t * 0.00012 + linkMixParam(mm, sInt, 0x77)) * Math.max(0.1, bodyLen - 1), s0, bodyEndS);
    if (bodyLen > 4 * w) {
      const gf = linkPointOn(base, arcs, total, glowAt);
      const ghw = widthAt(bodyLen > 0 ? (glowAt - s0) / bodyLen : 0);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      linkRadialGlow(ctx, gf.x - gf.nx * vent * ghw * 0.25, gf.y - gf.ny * vent * ghw * 0.25, 4.2 * w * (1 + 0.25 * cel), pal.core, pal.glow, reduced ? 0.42 : 0.58);
      ctx.restore();
    }
    ctx.restore(); /* fin clip */

    /* Contorno del cuerpo. */
    traceRibbon(ctx, bodySamples, widthAt);
    linkStrokeA(ctx, pal.deep, 0.88, 1.45 * w);
  }

  /* 3) Cabeza estilizada (mira hacia el nodo hijo) con ojo y lengua bífida. */
  ctx.save();
  ctx.translate(headAt.x, headAt.y);
  ctx.rotate(headAng);
  ctx.scale(1, vent);
  const hl = headLen;
  const hw = headHW;
  const xs = hl * 0.08;
  const headGrad = ctx.createLinearGradient(0, -hw, 0, hw);
  headGrad.addColorStop(0, pal.dark);
  headGrad.addColorStop(0.32, pal.mid);
  headGrad.addColorStop(0.68, pal.light);
  headGrad.addColorStop(1, pal.bellyShade);
  traceSnakeHead(ctx, hl, hw);
  ctx.fillStyle = headGrad;
  ctx.fill();
  linkStrokeA(ctx, pal.deep, 0.92, 1.55 * w);

  /* Placas de la frente y mejilla. */
  ctx.beginPath();
  ctx.moveTo(-hl * 0.64, -hw * 0.28);
  ctx.quadraticCurveTo(-hl * 0.36, -hw * 0.62, -hl * 0.08, -hw * 0.34);
  ctx.quadraticCurveTo(-hl * 0.34, -hw * 0.2, -hl * 0.64, -hw * 0.28);
  ctx.closePath();
  ctx.fillStyle = pal.light;
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(-hl * 0.5, -hw * 0.5);
  ctx.quadraticCurveTo(-hl * 0.32, -hw * 0.68, -hl * 0.16, -hw * 0.5);
  linkStrokeA(ctx, pal.hi, 0.5, 1.0 * w);

  ctx.beginPath();
  ctx.moveTo(-hl * 0.72, hw * 0.2);
  ctx.quadraticCurveTo(-hl * 0.34, hw * 0.58, xs - hw * 0.12, hw * 0.18);
  linkStrokeA(ctx, pal.deep, 0.55, 1.15 * w);
  /* Fosa nasal. */
  ctx.beginPath();
  ctx.arc(xs - hl * 0.14, hw * 0.02, Math.max(0.5, 0.55 * w), 0, LINK_TAU);
  ctx.fillStyle = pal.deep;
  ctx.fill();

  /* Ceja y ojo ámbar con pupila rasgada. */
  ctx.beginPath();
  ctx.moveTo(-hl * 0.62, -hw * 0.56);
  ctx.quadraticCurveTo(-hl * 0.38, -hw * 0.78, -hl * 0.18, -hw * 0.55);
  linkStrokeA(ctx, pal.deep, 0.75, 1.7 * w);
  const ex = -hl * 0.38;
  const ey = -hw * 0.34;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(-0.24);
  ctx.scale(1, 0.8);
  ctx.beginPath();
  ctx.arc(0, 0, hw * 0.28, 0, LINK_TAU);
  ctx.fillStyle = pal.deep;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(ex, ey, hw * 0.19, 0, LINK_TAU);
  ctx.fillStyle = pal.eye;
  ctx.fill();
  ctx.strokeStyle = pal.deep;
  ctx.lineWidth = Math.max(0.6, 0.8 * w);
  ctx.stroke();
  ctx.save();
  ctx.translate(ex + hl * 0.02, ey);
  ctx.scale(0.42, 1);
  ctx.beginPath();
  ctx.arc(0, 0, hw * 0.16, 0, LINK_TAU);
  ctx.fillStyle = pal.pupil;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(ex - hw * 0.06, ey - hw * 0.06, Math.max(0.4, hw * 0.045), 0, LINK_TAU);
  ctx.fillStyle = pal.core;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.globalAlpha = 1;

  /* Lengua bífida con parpadeo. */
  const flickRaw = reduced ? 0.5 : 0.2 + 0.8 * Math.pow(Math.max(0, Math.sin(t * 0.0034 + ph * 1.45)), 3);
  const flick = linkClamp(flickRaw + cel * 0.35, 0, 1);
  if (flick > 0.06) {
    const tl = (3.2 + 9.4 * flick) * w;
    const fork = tl * 0.62;
    const wob = reduced ? 0 : Math.sin(t * 0.004 + ph * 1.8) * w * 1.1;
    const traceTongue = (): void => {
      ctx.beginPath();
      ctx.moveTo(xs - 0.7 * w, hw * 0.06);
      ctx.quadraticCurveTo(fork * 0.45, wob * 0.35, fork, wob * 0.2);
      ctx.quadraticCurveTo(fork + (tl - fork) * 0.55, wob * 0.2 - w * 1.6, tl, wob * 0.2 - w * 2.2);
      ctx.moveTo(fork, wob * 0.2);
      ctx.quadraticCurveTo(fork + (tl - fork) * 0.55, wob * 0.2 + w * 1.6, tl, wob * 0.2 + w * 2.2);
    };
    traceTongue();
    linkStrokeA(ctx, pal.deep, 0.55, 2.9 * w);
    traceTongue();
    linkStrokeA(ctx, pal.tongue, 0.95, 1.65 * w);
    traceTongue();
    linkStrokeA(ctx, pal.tongueHi, 0.7, 0.62 * w);
  }

  /* Brillo de celebración / mirada. */
  if (cel > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    linkRadialGlow(ctx, ex, ey, hw * (1.4 + 0.9 * cel), pal.core, pal.glow, 0.55 * cel);
    linkRadialGlow(ctx, -hl * 0.4, 0, hw * (1.8 + 1.2 * cel), pal.core, pal.glow, 0.3 * cel);
    ctx.restore();
  }
  ctx.restore();

  /* 4) Punto de luz al crecer / destello final. */
  if (!done) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    linkRadialGlow(ctx, headAt.x + headAt.tx * headLen * 0.08, headAt.y + headAt.ty * headLen * 0.08, 5.2 * w, pal.core, pal.glow, 0.6);
    ctx.restore();
  } else if (cel > 0.02) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    linkRadialGlow(ctx, headAt.x, headAt.y, 7 * w * (1 + 0.4 * cel), pal.core, pal.glow, 0.42 * cel);
    ctx.restore();
  }

  ctx.restore();
}
