/**
 * Tropikal Enramada — nexo «Carril comecocos» (Canvas 2D puro, determinista).
 *
 * Un carril luminoso y ANCHO (pista oscura + rieles y guía discontinua del
 * color de acento) recorre la curva del nexo entre padre e hijo sembrado de
 * bolitas con brillo suave. El carril nace y muere DENTRO del borde de ambos
 * nodos (el render pasa insets hundidos unos px bajo la silueta) y en cada
 * extremo lleva un collar/remate redondeado con leve halo de unión, para que
 * se vea enchufado al padre y al hijo sin hueco ni fundido.
 *
 * Un comecocos simpático y grandote (cuerpo amarillo con un toque del acento,
 * contorno marcado, boca protagonista que abre y cierra ~1,6 Hz, ojo con
 * parpadeo, mejilla y brillo) recorre el carril a ritmo pausado (~6,5 s por
 * vuelta): sale del padre y se funde al entrar en el hijo durante el 4 % de la
 * vuelta, come las bolitas al pasar —cada una deja un destello y desaparece— y
 * al llegar al final la vuelta reinicia en bucle.
 *
 * Animación viva por `timeMs` (siempre determinista con `seed`, sin
 * Math.random); `reduced` (y miniaturas/estáticos) pinta un fotograma fijo con
 * el comecocos a mitad del carril y las bolitas restantes por delante.
 * Respeta `progress` (nace del padre y crece hacia el hijo), `widthScale`,
 * `insetA/insetB`, `pathOverride` (trazado/lane explícito) y `morph` (A→B).
 */
import {
  LINK_TAU,
  linkActiveMorph,
  linkArcLengths,
  linkClamp,
  linkCleanColor,
  linkFin,
  linkFillA,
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
  linkWrapTime,
  type LinkMorph,
  type LinkPt,
} from "./linkArtUtil";

export interface PelletsLinkPalette {
  /** Color base de las bolitas (acento del tema). */
  pellet: string;
  /** Núcleo brillante de bolita/brillo. */
  pelletCore: string;
  /** Halo de las bolitas. */
  pelletGlow: string;
  /** Pista oscura del carril. */
  lane: string;
  /** Rieles y guía del carril. */
  laneEdge: string;
  body: string;
  bodyHi: string;
  bodyLo: string;
  rim: string;
  mouth: string;
  eye: string;
  eyeHi: string;
  cheek: string;
  glow: string;
  core: string;
}

export const PELLETS_LINK_PALETTE: PelletsLinkPalette = {
  pellet: "#ffd95a",
  pelletCore: "#fffbe6",
  pelletGlow: "#ffc233",
  lane: "#1a1630",
  laneEdge: "#ffd95a",
  body: "#ffd93d",
  bodyHi: "#fff6a8",
  bodyLo: "#f29a12",
  rim: "#5a3206",
  mouth: "#2a1208",
  eye: "#1c1426",
  eyeHi: "#ffffff",
  cheek: "#ff8593",
  glow: "#ffcf4a",
  core: "#fffbe8",
};

export interface PelletsThemeLike {
  accent?: string;
  energyGlow?: string;
  accent2?: string;
}

/** Paleta del carril: bolitas del acento del tema + comecocos amarillo teñido. */
export function pelletsLinkPaletteFor(theme: PelletsThemeLike | null | undefined): PelletsLinkPalette {
  const d = PELLETS_LINK_PALETTE;
  const th = theme && typeof theme === "object" ? theme : null;
  const accent = linkCleanColor(th?.accent);
  const glowRaw = linkCleanColor(th?.energyGlow);
  if (!accent && !glowRaw) return { ...d };
  const pellet = accent ?? glowRaw ?? d.pellet;
  const glow = glowRaw ?? accent ?? d.glow;
  return {
    ...d,
    pellet,
    pelletCore: linkMixColor(pellet, "#ffffff", 0.72),
    pelletGlow: glow,
    lane: linkMixColor(pellet, "#0b1020", 0.8),
    laneEdge: pellet,
    body: linkMixColor(d.body, pellet, 0.16),
    bodyHi: linkMixColor(d.bodyHi, pellet, 0.12),
    bodyLo: linkMixColor(d.bodyLo, pellet, 0.1),
    glow: linkMixColor(d.glow, glow, 0.55),
    core: linkMixColor(glow, "#ffffff", 0.7),
  };
}

/* ------------------------------------------------------------------ */
/* Ritmo de la animación (ms)                                          */
/* ------------------------------------------------------------------ */

/** Duración base de una vuelta completa padre→hijo (~6,5 s, ritmo pausado). */
export const PELLETS_LAP_MS = 6500;
/** Ciclo base de masticación (boca cerrada→abierta→cerrada): ~1,6 Hz. */
export const PELLETS_CHOMP_MS = 625;
/** ms que dura el destello de una bolita recién comida. */
export const PELLETS_BURST_MS = 300;
/** Fracción del recorrido del comecocos en el fotograma estático (`reduced`). */
export const PELLETS_STATIC_U = 0.5;
/** Apertura de boca (0..1) en el fotograma estático (boca bien abierta). */
export const PELLETS_STATIC_CHOMP = 0.78;
/** Separación base entre bolitas (px de mundo con widthScale 1). */
export const PELLETS_SPACING = 26;
export const PELLETS_MIN = 4;
export const PELLETS_MAX = 16;
/** Fracción de la vuelta en que el comecocos sale del padre / entra en el hijo. */
export const PELLETS_EDGE_FADE = 0.04;
/** Solape (px de mundo con widthScale 1) con que el carril se hunde bajo el borde de cada nodo. */
export const PELLETS_PLUG_PX = 7;
/** Ensanche del collar de enchufe en cada extremo (factor sobre la media anchura del carril). */
export const PELLETS_COLLAR_K = 1.22;
/** Semiángulo de boca (radianes) con la boca cerrada y abierta del todo. */
export const PELLETS_MOUTH_MIN = 0.05;
export const PELLETS_MOUTH_MAX = 0.88;

import { growthWidthMul, GROWTH_TAPER_FLOOR, type GrowthTaperSpec } from "./growth";

export interface PelletsLinkOptions {
  reduced?: boolean;
  widthScale?: number;
  windScale?: number;
  /** Intensidad de celebración/foco (0..1): más halo en el comecocos. */
  celebrate?: number;
  /** Tramo a recortar en cada extremo (px de mundo) para no hundirse en los nodos. */
  insetA?: number;
  insetB?: number;
  pathOverride?: readonly LinkPt[] | null;
  morph?: LinkMorph | null;
  /** Taper de crecimiento A10 (ausente = dibujo clásico). */
  taper?: GrowthTaperSpec | null;
}

/** Polilínea natural del carril: arco suave tipo pista + leve onda viajera. */
export function pelletsLinkPath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  seed: number,
  timeMs = 0,
  reduced = false,
  samples = 32,
  wind = 1,
): LinkPt[] {
  const ax = linkFin(a?.x, 0);
  const ay = linkFin(a?.y, 0);
  const bx = linkFin(b?.x, 0);
  const by = linkFin(b?.y, 0);
  const n = linkClamp(Math.round(linkFin(samples, 32)), 4, 64);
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
  const bend = Math.min(26, len * 0.1) * sign * (0.8 + 0.2 * linkHk(s, 3));
  const t = reduced ? 0 : linkWrapTime(linkFin(timeMs, 0));
  const speed = 0.0011 * (0.82 + 0.36 * linkHk(s, 4));
  const ripple = reduced ? 0 : Math.min(2.4, len * 0.012) * linkClamp(linkFin(wind, 1), 0, 2.5);
  const out: LinkPt[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const env = Math.sin(Math.PI * u);
    const base = bend * env * (0.82 + 0.18 * Math.sin(u * Math.PI * 1.9 + ph * 0.4));
    const wave = ripple * env * Math.sin(u * Math.PI * 3 - t * speed + ph * 1.2);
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

/** Radio del comecocos (px de mundo): ~35 % mayor que antes y acotado por span/grosor. */
export function pelletsPacRadius(span: number, widthScale = 1): number {
  const len = Math.max(0, linkFin(span, 0));
  const w = linkClamp(linkFin(widthScale, 1), 0.2, 4);
  return linkClamp(len * 0.135, 11.5 * w, 20 * w);
}

/** Media anchura del carril (px de mundo): ~50 % más ancha, proporcional al comecocos. */
export function pelletsLaneHalfWidth(pacRadius: number, widthScale = 1): number {
  const w = linkClamp(linkFin(widthScale, 1), 0.2, 4);
  const R = Math.max(0, linkFin(pacRadius, 0));
  return Math.max(5.5 * w, R * 0.76);
}

/** Radio de bolita (px de mundo): más grande y proporcionado al carril. */
export function pelletsPelletRadius(laneHw: number, widthScale = 1): number {
  const w = linkClamp(linkFin(widthScale, 1), 0.2, 4);
  const lh = Math.max(0, linkFin(laneHw, 0));
  return linkClamp(lh * 0.44, 1.8 * w, 6.6 * w);
}

/** Profundidad de enchufe (px de mundo) con que el carril se hunde bajo el nodo. */
export function pelletsPlugDepth(widthScale = 1): number {
  const w = linkClamp(linkFin(widthScale, 1), 0.2, 4);
  return PELLETS_PLUG_PX * w;
}

/* ------------------------------------------------------------------ */
/* Estado puro de la animación (testable sin canvas)                   */
/* ------------------------------------------------------------------ */

export interface PelletsRunState {
  /** Avance 0..1 de la vuelta actual (en estático = PELLETS_STATIC_U). */
  lap: number;
  /** Posición 0..1 del comecocos sobre el tramo (sin escalar por progreso). */
  u: number;
  /** Apertura de boca 0..1 (0 cerrada, 1 abierta del todo). */
  chomp: number;
  lapMs: number;
  chompMs: number;
  /** Frecuencia de masticación en Hz (≈ 1,6). */
  chompHz: number;
}

/**
 * Vuelta, boca y tiempos del comecocos en `timeMs` (determinista por semilla).
 * La vuelta y la boca usan tiempos FIJOS (sin fase ligada a la semilla ni al
 * morph): el comecocos siempre recorre el carril a la misma velocidad constante
 * (nada de saltos ni acelerones al cambiar de semilla). La semilla sólo varía
 * el dibujo (curva del carril, bolitas, fase de la masticación).
 */
export function pelletsRunAt(seed: number, timeMs = 0, reduced = false, morph?: LinkMorph | null): PelletsRunState {
  const s = (Math.floor(linkFin(seed, 1)) >>> 0) || 1;
  const mm = linkActiveMorph(morph);
  const lapMs = PELLETS_LAP_MS;
  const chompMs = PELLETS_CHOMP_MS;
  const chompHz = 1000 / chompMs;
  if (reduced) {
    const lap = PELLETS_STATIC_U;
    return { lap, u: lap, chomp: PELLETS_STATIC_CHOMP, lapMs, chompMs, chompHz };
  }
  const t = linkWrapTime(linkFin(timeMs, 0));
  /* Fase de masticación por semilla (sólo afecta a la boca, no a la posición). */
  const chompPhase = 0.18 + 0.64 * linkMixParam(mm, s, 0x14);
  const lap = linkFract(t / lapMs);
  const chomp = Math.abs(Math.sin(Math.PI * linkFract(t / chompMs + chompPhase)));
  return { lap, u: lap, chomp, lapMs, chompMs, chompHz };
}

/** Posiciones normalizadas (0..1) de las bolitas, alineadas y uniformes. */
export function pelletsLayout(
  seed: number,
  span: number,
  widthScale = 1,
  morph?: LinkMorph | null,
): number[] {
  const s = (Math.floor(linkFin(seed, 1)) >>> 0) || 1;
  const len = Math.max(0, linkFin(span, 0));
  if (!(len > 1)) return [];
  const w = linkClamp(linkFin(widthScale, 1), 0.2, 4);
  const mm = linkActiveMorph(morph);
  const step = Math.max(4, PELLETS_SPACING * w * (0.86 + 0.28 * linkMixParam(mm, s, 0x21)));
  const count = linkClamp(Math.round(len / step), PELLETS_MIN, PELLETS_MAX);
  const out: number[] = [];
  for (let i = 0; i < count; i++) out.push((i + 0.5) / count);
  return out;
}

export type PelletStatus = "ahead" | "eaten" | "hidden";

export interface PelletMark {
  /** Índice 0..total-1 (de padre a hijo). */
  i: number;
  /** Posición normalizada 0..1 sobre el tramo recortado. */
  u: number;
  /** `ahead`: visible por comer; `eaten`: comida en esta vuelta; `hidden`: fuera del tramo visible. */
  status: PelletStatus;
  /** ms desde que se comió (0 si no aplica o en estático). */
  ageMs: number;
}

export interface PelletsTrackOptions {
  progress?: number;
  reduced?: boolean;
  widthScale?: number;
  /** Radio del comecocos (px de mundo); si falta se deriva de span/widthScale. */
  pacRadius?: number;
  morph?: LinkMorph | null;
}

export interface PelletsTrack {
  run: PelletsRunState;
  /** Progreso visible del carril 0..1. */
  progress: number;
  /** Posición 0..1 del comecocos escalada por el progreso visible. */
  pacU: number;
  /** Radio del comecocos en px de mundo. */
  pacRadius: number;
  pellets: PelletMark[];
  /** Bolitas restantes (visibles y sin comer). */
  remaining: number;
  /** Bolitas comidas en la vuelta actual. */
  eaten: number;
  /** Total de bolitas del carril. */
  total: number;
}

/**
 * Estado completo del carril en un instante: dónde está el comecocos y qué
 * bolitas quedan por delante, cuáles se acaban de comer (con su edad para el
 * destello) y cuáles aún no ha revelado el crecimiento del nexo.
 */
export function pelletsTrackAt(
  seed: number,
  span: number,
  timeMs = 0,
  opts: PelletsTrackOptions = {},
): PelletsTrack {
  const s = (Math.floor(linkFin(seed, 1)) >>> 0) || 1;
  const len = Math.max(0, linkFin(span, 0));
  const w = linkClamp(linkFin(opts.widthScale, 1), 0.2, 4);
  const prog = linkClamp(linkFin(opts.progress, 1), 0, 1);
  const reduced = opts.reduced === true;
  const mm = linkActiveMorph(opts.morph);
  const run = pelletsRunAt(s, timeMs, reduced, mm);
  const optR = linkFin(opts.pacRadius, 0);
  const R = optR > 0 ? optR : pelletsPacRadius(len, w);
  /* Alcance de la boca por delante del centro (en fracción del tramo). */
  const reachU = len > 1 ? (R * 0.5) / len : 0;
  const pacU = run.u * prog;
  const layout = pelletsLayout(s, len, w, mm);
  let remaining = 0;
  let eaten = 0;
  const pellets: PelletMark[] = layout.map((u, i) => {
    if (u > prog + 1e-6) return { i, u, status: "hidden" as const, ageMs: 0 };
    if (u <= pacU + reachU) {
      eaten++;
      const ageMs = reduced || prog <= 1e-6 ? 0 : Math.max(0, ((pacU + reachU - u) / prog) * run.lapMs);
      return { i, u, status: "eaten" as const, ageMs };
    }
    remaining++;
    return { i, u, status: "ahead" as const, ageMs: 0 };
  });
  return { run, progress: prog, pacU, pacRadius: R, pellets, remaining, eaten, total: layout.length };
}

/* ------------------------------------------------------------------ */
/* Dibujo                                                              */
/* ------------------------------------------------------------------ */

/** Bolita luminosa: halo aditivo suave + punto del acento + brillo (power con anillo). */
function drawPelletDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  pal: PelletsLinkPalette,
  shimmer: number,
  power: boolean,
): void {
  const rr = Math.max(0.4, r * (power ? 1.32 : 1));
  const sh = linkClamp(shimmer, 0, 1);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  linkRadialGlow(ctx, x, y, rr * (2.6 + 0.6 * sh + (power ? 0.7 : 0)), pal.pelletCore, pal.pelletGlow, 0.34 + 0.16 * sh + (power ? 0.12 : 0));
  ctx.restore();
  linkFillA(ctx, pal.pellet, 0.97, x, y, rr);
  linkFillA(ctx, pal.pelletCore, 0.86, x - rr * 0.28, y - rr * 0.3, rr * 0.4);
  if (power) {
    ctx.beginPath();
    ctx.arc(x, y, rr * 1.38, 0, LINK_TAU);
    linkStrokeA(ctx, pal.pelletCore, 0.46, Math.max(0.55, rr * 0.28));
  }
}

/** Destello breve de una bolita recién comida: fogonazo + anillo que se abre + chispas. */
function drawPelletBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  pal: PelletsLinkPalette,
  ageMs: number,
  seed: number,
  i: number,
  mm: LinkMorph | null,
): void {
  const k = linkClamp(ageMs / PELLETS_BURST_MS, 0, 1);
  const fade = 1 - k;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  linkRadialGlow(ctx, x, y, r * (2.3 + 1.5 * k), pal.pelletCore, pal.pelletGlow, 0.5 * fade * fade);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.3, r * (1.35 + 2.5 * k)), 0, LINK_TAU);
  linkStrokeA(ctx, pal.pelletGlow, 0.68 * fade, Math.max(0.55, r * 0.6));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let j = 0; j < 5; j++) {
    const ang = linkMixParam(mm, seed, 0x520 + i * 11 + j) * LINK_TAU;
    const d = r * (1.15 + (2.2 + 0.5 * j) * k);
    linkFillA(ctx, pal.pelletCore, 0.9 * fade, x + Math.cos(ang) * d, y + Math.sin(ang) * d, Math.max(0.35, r * 0.42 * fade));
  }
  ctx.restore();
}

/** Comecocos: halo del tema, estela, sombra, cuerpo con boca grande y contorno marcado, ojo, mejilla y brillo. */
function drawPelletsPac(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tx: number,
  ty: number,
  R: number,
  chomp: number,
  edge: number,
  pal: PelletsLinkPalette,
  opts: { reduced: boolean; t: number; w: number; cel: number; blinkPh: number; streakPh: number },
): void {
  const { reduced, t, w, cel, blinkPh, streakPh } = opts;
  const r = Math.max(1, R);
  const ch = linkClamp(chomp, 0, 1);
  const vis = linkClamp(edge, 0, 1);
  const ang = Math.atan2(ty, tx);
  const k = Math.min(1.5, 0.7 + w * 0.4);
  const nx = -ty;
  const ny = tx;
  const rimW = Math.max(0.85, Math.max(0.95 * w, 0.105 * r));

  /* Halo aditivo del color del tema alrededor del comecocos. */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  linkRadialGlow(ctx, x, y, r * (2.05 + 0.34 * ch + 0.5 * cel), pal.core, pal.glow, (0.34 + 0.1 * ch + 0.28 * cel) * (0.22 + 0.78 * vis));
  ctx.restore();

  /* Estela de velocidad: tres guiones cortos detrás (solo animado y ya visible). */
  if (!reduced && vis > 0.35) {
    const backD = r * (1.25 + 0.18 * ch);
    for (let j = 0; j < 3; j++) {
      const side = (j - 1) * r * 0.46;
      const stretch = r * (0.4 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.0082 + j * 1.9 + streakPh)));
      const bx = x - tx * backD - nx * side;
      const by = y - ty * backD - ny * side;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - tx * stretch, by - ty * stretch);
      linkStrokeA(ctx, pal.pelletGlow, (0.15 + 0.09 * ch) * vis, Math.max(0.6, 1.2 * w));
    }
  }

  /* Sombra de contacto. */
  ctx.save();
  ctx.translate(x + 2.2 * k, y + 4.4 * k);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.96, r * 0.88, 0, 0, LINK_TAU);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.globalAlpha = (0.3 + 0.7 * vis) * linkClamp(linkFin(ctx.globalAlpha, 1), 0, 1);
  ctx.fill();
  ctx.restore();

  /* Cuerpo (con leve estirón al masticar y «pop» al salir del padre / entrar en el hijo). */
  ctx.save();
  ctx.translate(x, y);
  const ga0 = linkClamp(linkFin(ctx.globalAlpha, 1), 0, 1);
  ctx.globalAlpha = linkClamp(ga0 * vis, 0, 1);
  ctx.rotate(ang);
  const pop = 0.68 + 0.32 * vis;
  const sq = 1 + 0.06 * ch;
  ctx.scale(pop * sq, pop * (2 - sq));
  const mouth = PELLETS_MOUTH_MIN + (PELLETS_MOUTH_MAX - PELLETS_MOUTH_MIN) * ch;

  /* Cuerpo con la cuña de la boca mirando hacia el hijo. */
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r, mouth, LINK_TAU - mouth);
  ctx.closePath();
  const bodyG = ctx.createLinearGradient(0, -r, 0, r);
  bodyG.addColorStop(0, pal.bodyHi);
  bodyG.addColorStop(0.42, pal.body);
  bodyG.addColorStop(1, pal.bodyLo);
  ctx.fillStyle = bodyG;
  ctx.fill();
  /* Contorno marcado. */
  linkStrokeA(ctx, pal.rim, 0.95, rimW);

  /* Fondo de la boca: da profundidad al hueco mirando hacia el hijo. */
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r * 0.64, mouth * 0.86, LINK_TAU - mouth * 0.86);
  ctx.closePath();
  const gaB = linkClamp(linkFin(ctx.globalAlpha, 1), 0, 1);
  ctx.globalAlpha = linkClamp(gaB * 0.62, 0, 1);
  ctx.fillStyle = pal.mouth;
  ctx.fill();
  ctx.globalAlpha = gaB;

  /* Brillo gloss de la cúpula. */
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.46, r * 0.3, r * 0.115, -0.62, 0, LINK_TAU);
  ctx.fillStyle = pal.bodyHi;
  ctx.globalAlpha = linkClamp(gaB * 0.55, 0, 1);
  ctx.fill();
  ctx.globalAlpha = gaB;

  /* Mejilla sonrosada. */
  linkFillA(ctx, pal.cheek, 0.52, r * 0.16, r * 0.6, r * 0.17);

  /* Ojo con parpadeo determinista (cerrado ~5 % del tiempo cada ~3,2 s). */
  const blink = !reduced && linkFract(t / 3200 + blinkPh) < 0.05;
  if (blink) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.14, -r * 0.48);
    ctx.quadraticCurveTo(r * 0.06, -r * 0.37, r * 0.26, -r * 0.48);
    linkStrokeA(ctx, pal.eye, 0.92, Math.max(0.65, 1.9 * w));
  } else {
    ctx.beginPath();
    ctx.ellipse(r * 0.02, -r * 0.48, r * 0.21, r * 0.285, -0.14, 0, LINK_TAU);
    ctx.fillStyle = pal.eye;
    ctx.fill();
    linkFillA(ctx, pal.eyeHi, 0.96, r * 0.09, -r * 0.58, Math.max(0.4, r * 0.09));
  }
  ctx.restore();
}

/**
 * Collar/remate de enchufe en un extremo del carril: ensanche redondeado
 * (pista oscura + aro del acento + filete interior + pin de luz) con un leve
 * halo aditivo de unión. El nodo tapa su mitad interior: lo que asoma es un
 * enchufe redondeado que une carril y nodo sin hueco.
 */
function drawPelletsCollar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  laneHw: number,
  w: number,
  pal: PelletsLinkPalette,
  alpha = 1,
): void {
  const a = linkClamp(linkFin(alpha, 1), 0, 1);
  if (a <= 0.004) return;
  const cr = Math.max(1.5, laneHw * PELLETS_COLLAR_K);
  ctx.save();
  ctx.globalAlpha = linkClamp(linkFin(ctx.globalAlpha, 1) * a, 0, 1);
  /* Halo de unión (aditivo, tenue). */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  linkRadialGlow(ctx, x, y, cr * 2.5, pal.core, pal.glow, 0.3);
  ctx.restore();
  /* Cuerpo del collar + aro del acento. */
  linkFillA(ctx, pal.lane, 0.97, x, y, cr);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.8, cr - 0.9 * w), 0, LINK_TAU);
  linkStrokeA(ctx, pal.laneEdge, 0.9, Math.max(1.2, 2.1 * w));
  /* Filete interior y pin de luz. */
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.6, cr * 0.6), 0, LINK_TAU);
  linkStrokeA(ctx, pal.pelletCore, 0.42, Math.max(0.6, 1.05 * w));
  linkFillA(ctx, pal.pelletCore, 0.82, x, y, Math.max(0.7, laneHw * 0.2));
  ctx.restore();
}

/** Dibuja el nexo «Carril comecocos» entre `a` (padre) y `b` (hijo). */
export function drawPelletsLink(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  seed: number,
  progress: number,
  timeMs: number,
  theme: PelletsThemeLike | null | undefined,
  opts: PelletsLinkOptions = {},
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
  const pal = pelletsLinkPaletteFor(theme);
  const aP: LinkPt = { x: linkFin(a?.x, 0), y: linkFin(a?.y, 0) };
  const bP: LinkPt = { x: linkFin(b?.x, 0), y: linkFin(b?.y, 0) };
  const sInt = (Math.floor(linkFin(seed, 1)) >>> 0) || 1;
  const override = linkSanitizePath(opts.pathOverride, 256);
  const base = override ?? pelletsLinkPath(aP, bP, sInt, t, reduced, 32, wind);
  const { arcs, total } = linkArcLengths(base);
  if (!(total > 2)) return;

  /* Recorte a los nodos: el render pasa insets que hunden el carril bajo el
   * borde de ambos nodos (enchufe); nunca deja menos del 36 % visible. */
  const cap = total * 0.32;
  const s0 = linkClamp(linkFin(opts.insetA, 0), 0, cap);
  let s1 = total - linkClamp(linkFin(opts.insetB, 0), 0, cap);
  const minSpan = total * 0.36;
  if (s1 - s0 < minSpan) s1 = Math.min(total, s0 + minSpan);
  const span = Math.max(0.5, s1 - s0);
  const sCut = s0 + prog * span;
  const tipK = linkSmooth(0.965, 1, prog);

  const R = pelletsPacRadius(span, w);
  const laneHw = pelletsLaneHalfWidth(R, w);
  const track = pelletsTrackAt(sInt, span, t, { progress: prog, reduced, widthScale: w, pacRadius: R, morph: mm });
  const ph = linkMixParam(mm, sInt, 0x31) * LINK_TAU;
  const pelletR = pelletsPelletRadius(laneHw, w);
  const gt = opts.taper ?? null;
  const gAt = (sat: number): number =>
    gt ? growthWidthMul(linkClamp(sat / Math.max(1e-6, total), 0, 1), gt.level, gt.floor ?? GROWTH_TAPER_FLOOR) : 1;
  const fillLaneBand = (
    samples: ReadonlyArray<{ x: number; y: number; nx: number; ny: number; s: number }>,
    halfAt: (q: { x: number; y: number; nx: number; ny: number; s: number }) => number,
    color: string,
    alpha: number,
  ): void => {
    if (samples.length < 2) return;
    const L: LinkPt[] = [], Rr: LinkPt[] = [];
    for (const q of samples) {
      const hw = Math.max(0.25, halfAt(q));
      L.push({ x: q.x + q.nx * hw, y: q.y + q.ny * hw });
      Rr.push({ x: q.x - q.nx * hw, y: q.y - q.ny * hw });
    }
    const ga = linkClamp(linkFin(ctx.globalAlpha, 1), 0, 1);
    ctx.save();
    ctx.globalAlpha = ga * linkClamp(alpha, 0, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(L[0].x, L[0].y);
    for (let i = 1; i < L.length; i++) ctx.lineTo(L[i].x, L[i].y);
    for (let i = Rr.length - 1; i >= 0; i--) ctx.lineTo(Rr[i].x, Rr[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  /* 1) Carril: halo tenue del acento, pista oscura, rieles nítidos y guía
   *    discontinua central que fluye hacia el hijo. */
  const laneN = linkClamp(Math.ceil(span / Math.max(10 * w, 8)) + 1, 4, 48);
  const laneSamples = linkSampleSpan(base, arcs, total, s0, sCut, laneN);
  const lanePts: LinkPt[] = laneSamples.map((q) => ({ x: q.x, y: q.y }));
  const ws = Math.min(1.4, w + 0.4);

  /* Halo aditivo suave alrededor de la pista (da vida sin ensuciar el mapa). */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (gt) fillLaneBand(laneSamples, (q) => laneHw * gAt(q.s) + 4.5 * w, pal.laneEdge, 0.12);
  else {
    linkTraceSmooth(ctx, lanePts);
    linkStrokeA(ctx, pal.laneEdge, 0.12, 2 * laneHw + 9 * w);
  }
  ctx.restore();

  /* Sombra de contacto. */
  ctx.save();
  ctx.translate(1.4 * ws, 3.2 * ws);
  if (gt) fillLaneBand(laneSamples, (q) => laneHw * gAt(q.s) + 1.5 * w, "rgba(0,0,0,0.3)", 1);
  else {
    linkTraceSmooth(ctx, lanePts);
    linkStrokeA(ctx, "rgba(0,0,0,0.3)", 1, 2 * laneHw + 3 * w);
  }
  ctx.restore();

  /* Pista: cuerpo oscuro + leve luz interior. */
  if (gt) {
    fillLaneBand(laneSamples, (q) => laneHw * gAt(q.s), pal.lane, 0.82);
    fillLaneBand(laneSamples, (q) => Math.max(1, laneHw * gAt(q.s) - 2.3 * w), pal.laneEdge, 0.11);
  } else {
    linkTraceSmooth(ctx, lanePts);
    linkStrokeA(ctx, pal.lane, 0.82, 2 * laneHw);
    linkTraceSmooth(ctx, lanePts);
    linkStrokeA(ctx, pal.laneEdge, 0.11, Math.max(2, 2 * laneHw - 4.6 * w));
  }

  const railL: LinkPt[] = [];
  const railR: LinkPt[] = [];
  const railOff = laneHw * 0.86;
  for (const q of laneSamples) {
    const off = gt ? Math.max(0.5, railOff * gAt(q.s)) : railOff;
    railL.push({ x: q.x + q.nx * off, y: q.y + q.ny * off });
    railR.push({ x: q.x - q.nx * off, y: q.y - q.ny * off });
  }
  for (const rail of [railL, railR]) {
    linkTraceSmooth(ctx, rail);
    linkStrokeA(ctx, pal.laneEdge, 0.72, 1.95 * w);
    linkTraceSmooth(ctx, rail);
    linkStrokeA(ctx, pal.pelletCore, 0.38, 0.7 * w);
  }

  ctx.save();
  ctx.setLineDash([4.2 * w, 9.2 * w]);
  ctx.lineDashOffset = reduced ? 0 : -((t * 0.016) % 100000);
  linkTraceSmooth(ctx, lanePts);
  linkStrokeA(ctx, pal.laneEdge, 0.36, 1.45 * w);
  ctx.restore();

  /* 1b) Collares de enchufe en los extremos: el del padre aparece con el
   *     carril; el del hijo se funde al completarse el crecimiento. */
  const c0 = laneSamples[0];
  const collarK0 = gt ? Math.max(0.5, gAt(s0)) : 1;
  drawPelletsCollar(ctx, c0.x, c0.y, laneHw * collarK0, w, pal, linkSmooth(0, 0.05, prog));
  if (tipK > 0.004) {
    const c1 = laneSamples[laneSamples.length - 1];
    const collarK1 = gt ? Math.max(0.5, gAt(tipK > 0.5 ? sCut : s0)) : 1;
    drawPelletsCollar(ctx, c1.x, c1.y, laneHw * collarK1, w, pal, tipK);
  }

  /* 2) Bolitas: las comidas dejan destello; las restantes lucen brillo suave. */
  const appear = track.run.lap;
  for (const p of track.pellets) {
    if (p.status === "hidden") continue;
    const fr = linkPointOn(base, arcs, total, s0 + p.u * span);
    const pMul = gt ? Math.max(0.45, gAt(s0 + p.u * span)) : 1;
    if (p.status === "eaten") {
      if (!reduced && p.ageMs >= 0 && p.ageMs < PELLETS_BURST_MS) {
        drawPelletBurst(ctx, fr.x, fr.y, pelletR * pMul, pal, p.ageMs, sInt, p.i, mm);
      }
      continue;
    }
    const shimmer = reduced ? 0.72 : 0.5 + 0.5 * Math.sin(t * 0.0038 + p.i * 1.9 + ph);
    const power = track.total >= 5 && p.i % 4 === 3;
    const born = reduced ? 1 : 0.55 + 0.45 * linkSmooth(0, 0.07, appear + p.u * 0.08);
    drawPelletDot(ctx, fr.x, fr.y, pelletR * pMul * born, pal, shimmer, power);
  }

  /* 3) Comecocos recorriendo el carril del padre al hijo (fundido corto al
   *    salir del padre y al entrar en el hijo). */
  const pacFr = linkPointOn(base, arcs, total, s0 + track.pacU * span);
  const lap = track.run.lap;
  const edge = reduced ? 1 : linkSmooth(0, PELLETS_EDGE_FADE, lap) * linkSmooth(0, PELLETS_EDGE_FADE, 1 - lap);
  const pacMul = gt ? Math.max(0.45, gAt(s0 + track.pacU * span)) : 1;
  drawPelletsPac(ctx, pacFr.x, pacFr.y, pacFr.tx, pacFr.ty, R * pacMul, track.run.chomp, edge, pal, {
    reduced,
    t,
    w,
    cel,
    blinkPh: linkMixParam(mm, sInt, 0x61),
    streakPh: linkMixParam(mm, sInt, 0x62) * LINK_TAU,
  });

  /* 4) Mientras crece, punto de luz en la punta del carril. */
  if (prog < 0.999) {
    const tip = linkPointOn(base, arcs, total, sCut);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    linkRadialGlow(ctx, tip.x, tip.y, 7.5 * w, pal.pelletCore, pal.pelletGlow, 0.62 * (1 - tipK));
    ctx.restore();
    linkFillA(ctx, pal.pelletCore, 0.94 * (1 - tipK), tip.x, tip.y, Math.max(0.9, 2.4 * w));
  }

  ctx.restore();
}
