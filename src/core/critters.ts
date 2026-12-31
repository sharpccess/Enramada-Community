/**
 * Tropikal Enramada — BICHOS QUE CAMINAN POR LOS NEXOS + EFECTOS AMBIENTALES
 * (Canvas 2D puro, determinista, sin DOM).
 *
 * «Espíritu videojuego»: la escena tiene micro-vida propia.
 *   - `drawCritters`: escarabajos, abejas, luciérnagas, hormigas, polillas
 *     luminosas y caracoles (con lluvia/tormenta) caminan por la polilínea REAL
 *     de las aristas visibles (`edgePathPoints` del renderer: tronco, cable con
 *     física, cinta, cadena, energía, enredadera, tentáculo, coral, nervio,
 *     vértebras, rayo o trazado explícito). Avanzan por longitud de arco con
 *     pausas, miran hacia la tangente y aparecen/desaparecen por fases
 *     deterministas (seed + arista). Presupuesto: ~1 bicho por cada 2 aristas
 *     visibles, tope 3 en «sober» y 6 en «vivo» (con alas animadas).
 *     Se ocultan dentro de la caja de los nodos (no tapan texto) y con
 *     `reduced` o `critters: "off"` no se dibuja nada.
 *   - `drawAmbientFX`: efecto esporádico de fondo (uno por bucket de ~6 s,
 *     activo sólo una fracción del bucket): estrella fugaz, hoja/pétalo que
 *     cae, chispa de plasma, destello de tormenta lejana o pez abisal en temas
 *     acuáticos. Determinista por seed + bucket temporal; barato (≤ 1 efecto).
 *
 * Este módulo no toca el DOM ni el documento: sólo lee `map.critters`,
 * `map.ambient`, `map.theme`, `map.seed` y `map.nodes`.
 */
import {
  createEnramadaRuntime,
  edgePathPoints,
  edgeProgressAt,
  enramadaHash,
  enramadaThemeOf,
  type EnramadaRuntime,
  type EnramadaTheme,
} from "./render";
import { enramadaNodeBox, type EnramadaLink, type EnramadaMap, type EnramadaNode } from "./model";

/* ------------------------------------------------------------------ */
/* Tipos, catálogo y valores por defecto                               */
/* ------------------------------------------------------------------ */

/** Bichos que caminan por los nexos: apagados, discretos («sober») o vivos. */
export type EnramadaCritters = "off" | "sober" | "vivo";
/** Efectos ambientales esporádicos: apagados o encendidos. */
export type EnramadaAmbient = "off" | "on";
/** Capa de dibujo: halos bajo los nodos («back») o cuerpos sobre las aristas («top»). */
export type EnramadaCrittersLayer = "back" | "top";
/** Especie procedural de un bicho (clave interna sin acentos). */
export type CritterSpecies = "escarabajo" | "abeja" | "luciernaga" | "hormiga" | "polilla" | "caracol";
/** Efecto ambiental esporádico. */
export type AmbientFXKind = "star" | "leaf" | "spark" | "storm" | "fish";

export const ENRAMADA_CRITTERS: readonly EnramadaCritters[] = ["off", "sober", "vivo"] as const;
export const ENRAMADA_AMBIENTS: readonly EnramadaAmbient[] = ["off", "on"] as const;
/** Ausente en el mapa/documento = «sober» (activos pero discretos). */
export const ENRAMADA_DEFAULT_CRITTERS: EnramadaCritters = "sober";
/** Ausente en el mapa/documento = «on» (encendidos). */
export const ENRAMADA_DEFAULT_AMBIENT: EnramadaAmbient = "on";
/** Tope de bichos por mapa. */
export const ENRAMADA_CRITTERS_MAX = 6;
/** Tope en modo «sober». */
export const ENRAMADA_CRITTERS_SOBER_MAX = 3;
/** Bucket temporal del ambiente esporádico (≈ 4-8 s). */
export const ENRAMADA_AMBIENT_BUCKET_MS = 6000;

export function isEnramadaCritters(v: unknown): v is EnramadaCritters {
  return v === "off" || v === "sober" || v === "vivo";
}

export function isEnramadaAmbient(v: unknown): v is EnramadaAmbient {
  return v === "off" || v === "on";
}

/** Modo efectivo de bichos (ausente o basura ⇒ «sober»). */
export function crittersModeOf(src: { critters?: EnramadaCritters } | null | undefined): EnramadaCritters {
  return src && isEnramadaCritters(src.critters) ? src.critters : ENRAMADA_DEFAULT_CRITTERS;
}

/** Modo efectivo de ambiente (ausente o basura ⇒ «on»). */
export function ambientModeOf(src: { ambient?: EnramadaAmbient } | null | undefined): EnramadaAmbient {
  return src && isEnramadaAmbient(src.ambient) ? src.ambient : ENRAMADA_DEFAULT_AMBIENT;
}

/* ------------------------------------------------------------------ */
/* Utilidades locales (sin dependencias de modelo ni DOM)              */
/* ------------------------------------------------------------------ */

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const h01 = (seed: number, key: string): number => (enramadaHash(seed, key) % 10000) / 10000;

function hexAlpha(hex: string, a: number): string {
  const aa = clamp(Number.isFinite(a) ? a : 0, 0, 1);
  const raw = typeof hex === "string" ? hex.trim() : "";
  const m6 = /^#([0-9a-f]{6})$/i.exec(raw);
  if (m6) {
    const n = parseInt(m6[1], 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${aa.toFixed(3)})`;
  }
  const m3 = /^#([0-9a-f]{3})$/i.exec(raw);
  if (m3) {
    const h = m3[1];
    const r = parseInt(h[0] + h[0], 16);
    const g = parseInt(h[1] + h[1], 16);
    const b = parseInt(h[2] + h[2], 16);
    return `rgba(${r},${g},${b},${aa.toFixed(3)})`;
  }
  return raw || "rgba(255,255,255,0)";
}

const seedOf = (map: EnramadaMap): number => (Number.isFinite(map?.seed) ? map.seed : 1337);

const isPlate = (style: string): boolean => style === "card" || style === "glass" || style === "capsule";

/** Semiejes de la caja de un nodo (mismas métricas que `enramadaNodeBox`, con
 *  el alto crecido de los redondos que tienen nota). */
function halfBoxOf(node: EnramadaNode, isRoot: boolean): { hw: number; hh: number; round: boolean } {
  const box = enramadaNodeBox(node, isRoot);
  return { hw: box.w / 2, hh: box.h / 2, round: !isPlate(node.style) };
}

/** Distancia desde el centro del nodo a su borde en la dirección (ux, uy). */
function rimDistOf(node: EnramadaNode, isRoot: boolean, ux: number, uy: number): number {
  const b = halfBoxOf(node, isRoot);
  if (b.round) {
    /* Elipse: borde real del óvalo en la dirección unitaria. */
    const ax = b.hw > 0 ? ux / b.hw : 0;
    const ay = b.hh > 0 ? uy / b.hh : 0;
    const d = Math.hypot(ax, ay);
    return d > 1e-9 ? 1 / d : b.hw;
  }
  const tx = Math.abs(ux) > 1e-6 ? b.hw / Math.abs(ux) : Infinity;
  const ty = Math.abs(uy) > 1e-6 ? b.hh / Math.abs(uy) : Infinity;
  return Math.min(tx, ty);
}

/* ------------------------------------------------------------------ */
/* Aristas visibles y plan determinista de bichos                      */
/* ------------------------------------------------------------------ */

interface EdgeRef {
  child: EnramadaNode;
  parent: EnramadaNode;
  link: EnramadaLink;
}

/** Nexo efectivo del nodo hacia su padre (explícito o heredado; igual que `inheritedLink`). */
function edgeLinkOf(node: EnramadaNode, byId: Map<string, EnramadaNode>): EnramadaLink {
  if (node.link) return node.link;
  let pid = node.parentId;
  const seen = new Set<string>([node.id]);
  let hops = 0;
  while (pid && hops++ < 64) {
    if (seen.has(pid)) break;
    seen.add(pid);
    const p = byId.get(pid);
    if (!p) break;
    if (p.link) return p.link;
    pid = p.parentId;
  }
  return "trunk";
}

/** ¿Oculto por alguna rama plegada de sus ancestros? (igual que `isNodeHidden`). */
function isHiddenIn(nodes: readonly EnramadaNode[], byId: Map<string, EnramadaNode>, node: EnramadaNode): boolean {
  if (node.parentId === null) return false;
  let cur: EnramadaNode | undefined = node;
  let hops = 0;
  const seen = new Set<string>([node.id]);
  while (cur && cur.parentId !== null && hops++ <= nodes.length) {
    const parent = byId.get(cur.parentId);
    if (!parent) break;
    if (parent.collapsed === true) return true;
    if (seen.has(parent.id)) break;
    seen.add(parent.id);
    cur = parent;
  }
  return false;
}

/** Aristas visibles (no ocultas por plegado ni atenuadas por filtro) en orden de nodos. */
function visibleEdges(map: EnramadaMap, dimmed?: Set<string> | null): EdgeRef[] {
  const out: EdgeRef[] = [];
  if (!map || !Array.isArray(map.nodes)) return out;
  const byId = new Map<string, EnramadaNode>();
  for (const n of map.nodes) byId.set(n.id, n);
  for (const n of map.nodes) {
    if (n.parentId === null || n.parentId === undefined) continue;
    if (dimmed && dimmed.has(n.id)) continue;
    if (isHiddenIn(map.nodes, byId, n)) continue;
    const parent = byId.get(n.parentId);
    if (!parent) continue;
    out.push({ child: n, parent, link: edgeLinkOf(n, byId) });
  }
  return out;
}

/** Contexto de clima/tema que matiza las especies (lluvia ⇒ caracoles; aurora ⇒ polillas). */
export interface CritterClimate {
  /** Clima de Savia efectivo (tormenta, aurora, niebla…); null/undefined = sin clima. */
  weather?: string | null;
  /** Nodos atenuados por el filtro de tareas (no se pueblan sus aristas). */
  dimmed?: Set<string> | null;
  /** Modo explícito; si falta se usa el del mapa (ausente = «sober»). */
  kind?: EnramadaCritters;
}

/** Bicho elegido por el plan determinista (sin geometría todavía). */
export interface CritterPlan {
  edgeId: string;
  link: EnramadaLink;
  species: CritterSpecies;
  colorSeed: number;
  periodMs: number;
  reverse: boolean;
}

/** Presupuesto de bichos: ~1 por cada 2 aristas visibles, con tope 3 (sober) o 6 (vivo). */
export function crittersBudgetOf(edgeCount: number, kind: EnramadaCritters = ENRAMADA_DEFAULT_CRITTERS): number {
  if (kind === "off" || !Number.isFinite(edgeCount) || edgeCount <= 0) return 0;
  const cap = kind === "vivo" ? ENRAMADA_CRITTERS_MAX : ENRAMADA_CRITTERS_SOBER_MAX;
  return Math.min(cap, Math.max(1, Math.floor(edgeCount / 2)));
}

function speciesFor(
  link: EnramadaLink,
  h: number,
  climate: { wet: boolean; aurora: boolean },
): CritterSpecies {
  if (climate.wet) return "caracol";
  if (climate.aurora) return h < 0.72 ? "polilla" : "luciernaga";
  if (link === "trunk" || link === "vine" || link === "bark" || link === "liana") return h < 0.55 ? "escarabajo" : "abeja";
  if (link === "cable" || link === "chain" || link === "ribbon") return h < 0.55 ? "luciernaga" : "hormiga";
  if (link === "energy" || link === "nerve" || link === "bolt" || link === "neon") return "polilla";
  if (link === "tentacle" || link === "coral") return "caracol";
  return h < 0.5 ? "escarabajo" : "hormiga";
}

/**
 * Plan determinista de bichos del mapa: qué arista pasea cada uno, su especie,
 * periodo y sentido. Misma entrada (mapa + seed + clima) ⇒ mismo plan.
 */
export function planCritters(map: EnramadaMap, opts: CritterClimate = {}): CritterPlan[] {
  const out: CritterPlan[] = [];
  if (!map || !Array.isArray(map.nodes)) return out;
  const kind: EnramadaCritters = opts.kind && isEnramadaCritters(opts.kind) ? opts.kind : crittersModeOf(map);
  if (kind === "off") return out;
  const edges = visibleEdges(map, opts.dimmed);
  const budget = crittersBudgetOf(edges.length, kind);
  if (budget <= 0) return out;
  const theme = enramadaThemeOf(map.theme);
  const wet = opts.weather === "tormenta" || theme.particleKind === "tormenta" || map.backdrop === "rain" || map.backdrop === "storm";
  const aurora = opts.weather === "aurora" || theme.particleKind === "aurora";
  const seed = seedOf(map);
  const used = new Set<number>();
  for (let i = 0; i < budget; i++) {
    let idx = enramadaHash(seed, `critters:${i}`) % edges.length;
    let guard = 0;
    while (used.has(idx) && guard++ < edges.length) idx = (idx + 1) % edges.length;
    if (used.has(idx)) break;
    used.add(idx);
    const e = edges[idx];
    const colorSeed = enramadaHash(seed, `critter:${i}:${e.child.id}`);
    const h = (colorSeed % 1000) / 1000;
    const species = speciesFor(e.link, h, { wet, aurora });
    const periodMs = Math.round(
      species === "caracol" ? 17000 + h * 7000 : kind === "vivo" ? 7000 + h * 4000 : 10000 + h * 5000,
    );
    out.push({ edgeId: e.child.id, link: e.link, species, colorSeed, periodMs, reverse: (colorSeed & 1) === 1 });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Movimiento por longitud de arco (con pausas y giro por tangente)    */
/* ------------------------------------------------------------------ */

interface Pt {
  x: number;
  y: number;
}

/** Tabla de longitudes acumuladas de una polilínea (vacía si degenerada). */
function arcTable(pts: readonly Pt[]): number[] | null {
  if (!pts || pts.length < 2) return null;
  const cum: number[] = [0];
  for (let k = 1; k < pts.length; k++) {
    const dx = pts[k].x - pts[k - 1].x;
    const dy = pts[k].y - pts[k - 1].y;
    const d = Math.hypot(dx, dy);
    if (!Number.isFinite(d)) return null;
    cum.push(cum[k - 1] + d);
  }
  return cum[cum.length - 1] > 1e-3 ? cum : null;
}

/** Punto y tangente unitaria a distancia de arco `s` (0..total). */
function pointAtArc(pts: readonly Pt[], cum: readonly number[], s: number): { x: number; y: number; tx: number; ty: number } {
  const total = cum[cum.length - 1];
  const d = clamp(s, 0, total);
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const seg = cum[hi] - cum[lo];
  const f = seg > 1e-6 ? (d - cum[lo]) / seg : 0;
  let tx = b.x - a.x;
  let ty = b.y - a.y;
  const tl = Math.hypot(tx, ty);
  if (tl > 1e-6) {
    tx /= tl;
    ty /= tl;
  } else {
    tx = 1;
    ty = 0;
  }
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx, ty };
}

/** Avance 0..1 dentro de la ventana de paseo `wr` (0..1) con dos pausas deterministas. */
function walkAt(wr: number, h1: number, h2: number): { p: number; moving: boolean } {
  const a = 0.24 + h1 * 0.05;
  const d1 = 0.05 + h2 * 0.04;
  const b = a + d1 + 0.20 + h1 * 0.04;
  const d2 = 0.05 + (1 - h2) * 0.04;
  const end = 0.92;
  const ease = (u: number): number => {
    const x = clamp(u, 0, 1);
    return x * x * (3 - 2 * x);
  };
  if (wr <= 0) return { p: 0, moving: false };
  if (wr >= end) return { p: 1, moving: false };
  if (wr < a) return { p: 0.32 * ease(wr / a), moving: true };
  if (wr < a + d1) return { p: 0.32, moving: false };
  if (wr < b) return { p: 0.32 + 0.32 * ease((wr - a - d1) / (b - a - d1)), moving: true };
  if (wr < b + d2) return { p: 0.64, moving: false };
  return { p: 0.64 + 0.36 * ease((wr - b - d2) / (end - b - d2)), moving: true };
}

/* ------------------------------------------------------------------ */
/* Dibujo procedural de cada especie (coords locales: +x = hacia delante) */
/* ------------------------------------------------------------------ */

const C_SHELL = "#2b1d13";
const C_SHELL_HI = "#7a5230";
const C_BEE = "#f2c14e";
const C_BEE_DARK = "#2a1c0c";
const C_ANT = "#3b2418";
const C_MOTH = "#efe2c4";
const C_WING = "#dff3ff";
const C_SNAIL = "#d8c4a2";
const C_SNAIL_SHELL = "#9a5f38";
const C_FIREFLY = "#ffe27a";
const C_AQUA = "#9ff3ea";

interface SpeciesCtx {
  moving: boolean;
  gait: number;
  twitch: number;
  t: number;
  phase: number;
  /** «vivo»: alas animadas / destellos extra. */
  wings: boolean;
  theme: EnramadaTheme;
}

/** Mancha de luz aditiva centrada en el origen local (ya se está en `lighter`). */
function glowAt(ctx: CanvasRenderingContext2D, r: number, color: string, alpha: number, core: string): void {
  if (!(alpha > 0.02) || !(r > 0.1) || !Number.isFinite(r)) return;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, hexAlpha(core, Math.min(1, alpha)));
  g.addColorStop(0.35, hexAlpha(color, Math.min(1, alpha * 0.75)));
  g.addColorStop(1, hexAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
}

function drawLegs(ctx: CanvasRenderingContext2D, col: string, c: SpeciesCtx, spread: number): void {
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  const kx = [1.7, 0.2, -1.3];
  for (let k = 0; k < 3; k++) {
    for (const side of [-1, 1]) {
      const sw = c.moving
        ? Math.sin(c.gait + k * 2.1 + (side > 0 ? 0 : Math.PI)) * 1.25
        : Math.sin(c.gait * 0.35 + k * 1.7 + side) * 0.22;
      const bx = kx[k];
      ctx.beginPath();
      ctx.moveTo(bx, side * 0.9);
      ctx.lineTo(bx + sw * 0.25 + (k - 1) * 0.35, side * (2.05 + spread * 0.3));
      ctx.lineTo(bx + sw * 0.9 + (k - 1) * 0.25, side * (3.4 + spread));
      ctx.stroke();
    }
  }
}

function drawAntennae(ctx: CanvasRenderingContext2D, col: string, x0: number, twitch: number): void {
  ctx.strokeStyle = col;
  ctx.lineWidth = 0.7;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x0, side * 0.8);
    ctx.quadraticCurveTo(x0 + 1.8, side * (1.4 + twitch * 0.5), x0 + 3.6, side * (1.5 + twitch * 0.9));
    ctx.stroke();
  }
}

function drawBeetle(ctx: CanvasRenderingContext2D, c: SpeciesCtx): void {
  drawLegs(ctx, C_SHELL, c, 0.4);
  const g = ctx.createLinearGradient(-4, -3, 3, 3);
  g.addColorStop(0, C_SHELL_HI);
  g.addColorStop(0.45, "#3a2718");
  g.addColorStop(1, "#1a1109");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(-0.6, 0, 3.9, 2.9, 0, 0, TAU);
  ctx.fill();
  /* brillo iridiscente del tema */
  ctx.strokeStyle = hexAlpha(c.theme.accent || "#ffffff", 0.35);
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(-0.6, 0, 3.9, 2.9, 0, Math.PI * 1.05, Math.PI * 1.75);
  ctx.stroke();
  /* sutura de élitros */
  ctx.strokeStyle = "rgba(10,6,3,0.75)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(2.8, 0);
  ctx.lineTo(-4.3, 0);
  ctx.stroke();
  /* pronoto y cabeza */
  ctx.fillStyle = "#241710";
  ctx.beginPath();
  ctx.ellipse(2.9, 0, 1.5, 2.1, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#1a100a";
  ctx.beginPath();
  ctx.arc(4.3, 0, 1.15, 0, TAU);
  ctx.fill();
  drawAntennae(ctx, C_SHELL, 4.9, c.twitch);
}

function drawBee(ctx: CanvasRenderingContext2D, c: SpeciesCtx): void {
  drawLegs(ctx, C_BEE_DARK, c, 0.2);
  if (c.wings) {
    const flap = 0.35 + 0.65 * Math.abs(Math.sin(c.t * 0.055 + c.phase));
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(1.6, side * 1.2);
      ctx.rotate(side * (0.5 + flap * 0.7));
      ctx.fillStyle = hexAlpha(C_WING, 0.42);
      ctx.beginPath();
      ctx.ellipse(1.6, 0, 3.4, 1.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  /* aguijón */
  ctx.strokeStyle = C_BEE_DARK;
  ctx.lineWidth = 0.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4.0, 0);
  ctx.lineTo(-5.1, 0);
  ctx.stroke();
  /* abdomen a rayas */
  ctx.fillStyle = C_BEE;
  ctx.beginPath();
  ctx.ellipse(-1.2, 0, 3.5, 2.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = C_BEE_DARK;
  ctx.lineWidth = 0.85;
  for (const dx of [0.4, -1.1, -2.6]) {
    ctx.beginPath();
    ctx.moveTo(dx, -2.25);
    ctx.quadraticCurveTo(dx - 0.4, 0, dx, 2.25);
    ctx.stroke();
  }
  /* tórax peludo */
  ctx.fillStyle = "#c9963a";
  ctx.beginPath();
  ctx.ellipse(2.3, 0, 1.9, 2.2, 0, 0, TAU);
  ctx.fill();
  /* cabeza */
  ctx.fillStyle = C_BEE_DARK;
  ctx.beginPath();
  ctx.arc(4.3, 0, 1.3, 0, TAU);
  ctx.fill();
  drawAntennae(ctx, C_BEE_DARK, 4.9, c.twitch);
}

function drawFirefly(ctx: CanvasRenderingContext2D, c: SpeciesCtx): void {
  drawLegs(ctx, "#1d1409", c, 0.3);
  if (c.wings) {
    const flap = 0.4 + 0.6 * Math.abs(Math.sin(c.t * 0.07 + c.phase));
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0.9, side * 1.0);
      ctx.rotate(side * (0.45 + flap * 0.75));
      ctx.fillStyle = hexAlpha(C_WING, 0.3);
      ctx.beginPath();
      ctx.ellipse(1.4, 0, 2.9, 1.15, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  /* cuerpo */
  ctx.fillStyle = "#241a10";
  ctx.beginPath();
  ctx.ellipse(-0.2, 0, 3.0, 1.85, 0, 0, TAU);
  ctx.fill();
  /* pronoto rojizo */
  ctx.fillStyle = "#b8542f";
  ctx.beginPath();
  ctx.ellipse(2.1, 0, 1.5, 1.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#1a120a";
  ctx.beginPath();
  ctx.arc(3.7, 0, 1.0, 0, TAU);
  ctx.fill();
  drawAntennae(ctx, "#1d1409", 4.3, c.twitch);
  /* linterna: abdomen que pulsa */
  const blink = 0.55 + 0.45 * Math.sin(c.t * 0.0042 + c.phase * 1.7);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(-2.6, 0);
  glowAt(ctx, 7.5 + blink * 3.5, c.theme.firefly || C_FIREFLY, (0.5 + 0.4 * blink) * (c.wings ? 1 : 0.82), "#fffbe8");
  ctx.restore();
  ctx.fillStyle = hexAlpha("#fff3a8", 0.75 + 0.25 * blink);
  ctx.beginPath();
  ctx.ellipse(-2.6, 0, 1.25, 1.05, 0, 0, TAU);
  ctx.fill();
}

function drawAnt(ctx: CanvasRenderingContext2D, c: SpeciesCtx): void {
  drawLegs(ctx, C_ANT, c, 0.3);
  ctx.fillStyle = C_ANT;
  /* abdomen, tórax y cabeza */
  ctx.beginPath();
  ctx.ellipse(-3.1, 0, 2.2, 1.8, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0.1, 0, 1.45, 1.15, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2.9, 0, 1.5, 1.35, 0, 0, TAU);
  ctx.fill();
  /* brillo del caparazón */
  ctx.fillStyle = hexAlpha("#c98a58", 0.5);
  ctx.beginPath();
  ctx.ellipse(-3.3, -0.55, 1.0, 0.5, -0.3, 0, TAU);
  ctx.fill();
  drawAntennae(ctx, C_ANT, 3.9, c.twitch);
}

function drawMoth(ctx: CanvasRenderingContext2D, c: SpeciesCtx): void {
  const spread = c.wings ? 0.45 + 0.55 * Math.abs(Math.sin(c.t * 0.026 + c.phase)) : 0.9;
  const wingCol = c.theme.pollen || C_MOTH;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0.6, side * 0.8);
    ctx.rotate(side * (0.25 + spread * 0.55));
    ctx.fillStyle = hexAlpha(wingCol, 0.62);
    /* ala anterior */
    ctx.beginPath();
    ctx.moveTo(0.2, 0);
    ctx.quadraticCurveTo(2.2, side * 4.6, -1.4, side * 4.9);
    ctx.quadraticCurveTo(-2.2, side * 2.2, -0.6, 0);
    ctx.closePath();
    ctx.fill();
    /* ala posterior */
    ctx.fillStyle = hexAlpha(wingCol, 0.45);
    ctx.beginPath();
    ctx.moveTo(-0.4, 0);
    ctx.quadraticCurveTo(-1.6, side * 3.4, -3.3, side * 3.0);
    ctx.quadraticCurveTo(-3.4, side * 1.2, -1.4, 0);
    ctx.closePath();
    ctx.fill();
    /* mancha */
    ctx.fillStyle = hexAlpha(c.theme.flower || "#f5a6d0", 0.6);
    ctx.beginPath();
    ctx.arc(-0.4, side * 3.0, 0.75, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  /* cuerpo */
  ctx.fillStyle = C_MOTH;
  ctx.beginPath();
  ctx.ellipse(-0.2, 0, 2.8, 1.35, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#c9b48a";
  ctx.beginPath();
  ctx.arc(2.5, 0, 1.05, 0, TAU);
  ctx.fill();
  /* antenas plumosas */
  ctx.strokeStyle = "#d9c79e";
  ctx.lineWidth = 0.65;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(3.0, side * 0.5);
    ctx.quadraticCurveTo(4.4, side * 1.5, 5.3, side * 2.3);
    ctx.stroke();
  }
  /* polvo luminoso */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(-0.4, 0);
  glowAt(ctx, 8.5, wingCol, 0.24 + 0.12 * Math.sin(c.t * 0.003 + c.phase), "#ffffff");
  ctx.restore();
}

function drawSnail(ctx: CanvasRenderingContext2D, c: SpeciesCtx): void {
  /* pie y cabeza */
  ctx.fillStyle = C_SNAIL;
  ctx.beginPath();
  ctx.ellipse(0.3, 0.2, 4.9, 1.9, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(4.4, 0, 1.5, 1.35, 0, 0, TAU);
  ctx.fill();
  /* cuernos */
  ctx.strokeStyle = C_SNAIL;
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    const wob = c.moving ? Math.sin(c.gait + side) * 0.35 : Math.sin(c.t * 0.003 + c.phase + side) * 0.3;
    ctx.beginPath();
    ctx.moveTo(5.0, side * 0.9);
    ctx.lineTo(6.4 + wob, side * (2.5 + wob * 0.6));
    ctx.stroke();
  }
  ctx.fillStyle = "#4a3b2a";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(6.4, side * 2.5, 0.42, 0, TAU);
    ctx.fill();
  }
  /* concha con espiral del tema */
  ctx.save();
  ctx.translate(-1.3, -0.9);
  ctx.rotate(c.moving ? Math.sin(c.gait * 0.5) * 0.08 : 0);
  ctx.fillStyle = C_SNAIL_SHELL;
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = hexAlpha(c.theme.accent || "#ffd27a", 0.85);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0.4, Math.PI * 1.75);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0.35, 0.1, 1.45, Math.PI * 0.7, Math.PI * 2.1);
  ctx.stroke();
  ctx.fillStyle = hexAlpha("#fff3dc", 0.4);
  ctx.beginPath();
  ctx.ellipse(-1.0, -1.4, 1.2, 0.7, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSpecies(ctx: CanvasRenderingContext2D, species: CritterSpecies, c: SpeciesCtx): void {
  if (species === "escarabajo") drawBeetle(ctx, c);
  else if (species === "abeja") drawBee(ctx, c);
  else if (species === "luciernaga") drawFirefly(ctx, c);
  else if (species === "hormiga") drawAnt(ctx, c);
  else if (species === "polilla") drawMoth(ctx, c);
  else drawSnail(ctx, c);
}

const SPECIES_SCALE: Record<CritterSpecies, number> = {
  escarabajo: 0.9,
  abeja: 0.88,
  luciernaga: 0.86,
  hormiga: 0.8,
  polilla: 0.95,
  caracol: 0.95,
};

/* ------------------------------------------------------------------ */
/* Capa de bichos                                                      */
/* ------------------------------------------------------------------ */

export interface CrittersDrawOptions {
  /** Runtime del renderer (cables/cintas/cadenas con física real). Si falta se usa uno en reposo. */
  rt?: EnramadaRuntime;
  /** Clima de Savia efectivo (lluvia/tormenta ⇒ caracoles; aurora ⇒ polillas). */
  weather?: string | null;
  /** Nodos atenuados por el filtro de tareas (no se pueblan sus aristas). */
  dimmed?: Set<string> | null;
  /** Tema ya resuelto por el renderer (evita recalcularlo). */
  theme?: EnramadaTheme;
}

/**
 * Dibuja los bichos que caminan por las aristas visibles del mapa.
 * `layer: "back"` pinta sólo los halos luminosos (bajo los nodos);
 * `layer: "top"` pinta los cuerpos sobre las aristas con alpha (nunca dentro
 * de la caja de un nodo, para no tapar texto). Con `reduced` o critters «off»
 * no dibuja nada.
 */
export function drawCritters(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  timeMs: number,
  reduced: boolean,
  layer: EnramadaCrittersLayer = "top",
  opts: CrittersDrawOptions = {},
): void {
  if (reduced || !ctx || !map || !Array.isArray(map.nodes)) return;
  const kind = crittersModeOf(map);
  if (kind === "off") return;
  const plans = planCritters(map, { kind, weather: opts.weather, dimmed: opts.dimmed });
  if (plans.length === 0) return;
  const t = Number.isFinite(timeMs) ? timeMs : 0;
  const seed = seedOf(map);
  const theme = opts.theme ?? enramadaThemeOf(map.theme);
  const rt = opts.rt ?? createEnramadaRuntime(map, { nowMs: 0, skipGrowth: true, reducedMotion: reduced });
  const vox = kind === "vivo";

  /* byId + zonas a evitar (cajas de nodos visibles: los bichos no tapan texto) */
  const byId = new Map<string, EnramadaNode>();
  for (const n of map.nodes) byId.set(n.id, n);
  const zones: Array<{ cx: number; cy: number; hw: number; hh: number; round: boolean }> = [];
  const root = map.nodes.find((n) => n.parentId === null) ?? map.nodes[0];
  for (const n of map.nodes) {
    if (isHiddenIn(map.nodes, byId, n)) continue;
    const b = halfBoxOf(n, n === root);
    zones.push({ cx: n.x, cy: n.y, hw: b.hw, hh: b.hh, round: b.round });
  }
  const insideNode = (x: number, y: number): boolean => {
    for (const z of zones) {
      const dx = x - z.cx;
      const dy = y - z.cy;
      if (z.round) {
        const ex = dx / Math.max(1, z.hw + 3);
        const ey = dy / Math.max(1, z.hh + 3);
        if (ex * ex + ey * ey < 1) return true;
      } else if (Math.abs(dx) < z.hw + 3 && Math.abs(dy) < z.hh + 3) {
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < plans.length; i++) {
    const plan = plans[i];
    const child = byId.get(plan.edgeId);
    if (!child || !child.parentId) continue;
    const parent = byId.get(child.parentId);
    if (!parent) continue;
    /* la arista debe estar crecida del todo (nada de pasear por trazos a medias) */
    if (edgeProgressAt(rt, child, t) < 0.97) continue;
    const pts = edgePathPoints(map, rt, parent, child, plan.link, t, reduced);
    if (!pts || pts.length < 2) continue;
    const cum = arcTable(pts);
    if (!cum) continue;
    const total = cum[cum.length - 1];
    if (!(total > 24)) continue;

    /* recortes por el borde de cada nodo (el bicho emerge/entra tras la placa) */
    const ddx = child.x - parent.x;
    const ddy = child.y - parent.y;
    const dl = Math.hypot(ddx, ddy) || 1;
    const ux = ddx / dl;
    const uy = ddy / dl;
    let ra = rimDistOf(parent, parent.parentId === null, ux, uy) + 5;
    let rb = rimDistOf(child, child.parentId === null, -ux, -uy) + 5;
    if (total - ra - rb < 24) {
      ra = Math.min(ra, total * 0.2);
      rb = Math.min(rb, total * 0.2);
    }
    const usable = total - ra - rb;
    if (!(usable >= 16)) continue;

    /* ciclo determinista: aparecer → pasear con pausas → desaparecer */
    const period = plan.periodMs > 0 ? plan.periodMs : 10000;
    const phase01 = h01(seed, `critter:${i}:${plan.edgeId}:ph`);
    const raw = t / period + phase01;
    const cycle = Math.floor(raw);
    const tau = raw - cycle;
    const env = Math.min(1, tau / 0.1) * Math.min(1, (1 - tau) / 0.12);
    if (!(env > 0.02)) continue;
    const dir = plan.reverse !== ((cycle & 1) === 1) ? 1 : -1;
    const h1 = h01(seed, `critter:${i}:pause1`);
    const h2 = h01(seed, `critter:${i}:pause2`);
    const wr = clamp((tau - 0.05) / 0.87, 0, 1);
    const walk = walkAt(wr, h1, h2);
    const s = dir > 0 ? ra + usable * walk.p : total - ra - usable * walk.p;
    const at = pointAtArc(pts, cum, s);
    /* ligero vaivén lateral (los caracoles casi no se desvían) */
    const lat = Math.sin(s * 0.05 + t * 0.0032 + i * 1.9) * (plan.species === "caracol" ? 0.4 : 0.9);
    const x = at.x - at.ty * lat;
    const y = at.y + at.tx * lat;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (insideNode(x, y)) continue;
    const heading = dir > 0 ? Math.atan2(at.ty, at.tx) : Math.atan2(-at.ty, -at.tx);
    if (!Number.isFinite(heading)) continue;

    const phase = h01(seed, `critter:${i}:angle`) * TAU;
    const baseA = vox ? 0.92 : 0.74;
    const alpha = clamp(baseA * env, 0, 1);

    if (layer === "back") {
      /* halos sólo para las especies luminosas */
      if (plan.species !== "luciernaga" && plan.species !== "polilla") continue;
      const pulse = 0.55 + 0.45 * Math.sin(t * (plan.species === "luciernaga" ? 0.0042 : 0.003) + phase);
      const aG = (plan.species === "luciernaga" ? 0.34 : 0.22) * pulse * env;
      if (aG <= 0.02) continue;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(x, y);
      glowAt(ctx, plan.species === "luciernaga" ? 15 : 13, theme.firefly || C_FIREFLY, aG, "#ffffff");
      ctx.restore();
      continue;
    }

    const sc = (vox ? 1 : 0.82) * SPECIES_SCALE[plan.species];
    const gait = s * 0.22 + i * 1.7;
    const twitch =
      Math.sin(t * 0.006 + phase) * 0.5 + (walk.moving ? Math.sin(gait * 1.7) * 0.3 : Math.sin(t * 0.009 + phase) * 0.5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(sc, sc);
    ctx.globalAlpha = alpha;
    drawSpecies(ctx, plan.species, { moving: walk.moving, gait, twitch, t, phase, wings: vox, theme });
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Efectos ambientales esporádicos (fondo, screen-space w×h)           */
/* ------------------------------------------------------------------ */

/** Bolsa de efectos por tema (temas acuáticos ⇒ pez abisal; tormenta ⇒ destello). */
export function ambientKindPool(theme: EnramadaTheme): AmbientFXKind[] {
  switch (theme?.particleKind) {
    case "abisal":
      return ["fish", "fish", "fish", "spark", "leaf", "star"];
    case "tormenta":
      return ["storm", "storm", "spark", "leaf"];
    case "plasma":
      return ["spark", "spark", "star", "leaf"];
    case "cobre":
      return ["spark", "spark", "leaf", "star"];
    case "bosque":
      return ["leaf", "leaf", "star", "spark"];
    case "aurora":
      return ["star", "leaf", "star", "spark"];
    case "nebulosa":
    case "espectro":
    case "prisma":
      return ["star", "star", "spark", "leaf"];
    case "solaris":
      return ["leaf", "spark", "star", "leaf"];
    case "tinta":
      return ["leaf", "star", "spark", "leaf"];
    case "pizarra":
      return ["star", "leaf", "spark", "star"];
    default:
      return ["star", "spark", "star", "leaf"];
  }
}

/**
 * Efecto ambiental esporádico de fondo: como mucho UNO por bucket de ~6 s,
 * activo sólo una fracción del bucket (aparece y se desvanece). Determinista
 * por `seed` + bucket temporal. Con `reduced` o `ambient: "off"` no dibuja.
 */
export function drawAmbientFX(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  map: EnramadaMap,
  theme: EnramadaTheme,
  timeMs: number,
  seed: number,
  reduced: boolean,
): void {
  if (reduced || !ctx || !map || !theme) return;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 2 || h < 2) return;
  if (ambientModeOf(map) !== "on") return;
  const t = Number.isFinite(timeMs) ? timeMs : 0;
  const sd = Number.isFinite(seed) ? seed : seedOf(map);
  const bucketMs = ENRAMADA_AMBIENT_BUCKET_MS;
  const off = enramadaHash(sd, "ambient:offset") % bucketMs;
  const tb = t + off;
  const bucket = Math.floor(tb / bucketMs);
  const u = (tb - bucket * bucketMs) / bucketMs;
  const pool = ambientKindPool(theme);
  const kind = pool[enramadaHash(sd, `ambient:${bucket}:kind`) % pool.length];
  const h2 = (n: number): number => h01(sd, `ambient:${bucket}:${n}`);
  const dur = 0.5 + h2(0) * 0.2; /* el efecto vive 50-70% del bucket (~3-4 s) */
  if (!(u >= 0) || u >= dur) return;
  const v = clamp(u / dur, 0, 1);
  const env = Math.sin(Math.PI * v);
  if (!(env > 0.02)) return;

  if (kind === "star") {
    /* estrella fugaz diagonal en la franja alta */
    const sx = w * (0.14 + h2(1) * 0.72);
    const sy = h * (0.06 + h2(2) * 0.28);
    const dirX = h2(3) < 0.5 ? -1 : 1;
    const ang = 0.32 + h2(4) * 0.34;
    const travel = Math.min(w, h) * (0.34 + h2(5) * 0.24);
    const cx = Math.cos(ang) * dirX;
    const cy = Math.sin(ang);
    const hx = sx + cx * travel * v;
    const hy = sy + cy * travel * v;
    const len = (62 + h2(6) * 70) * (0.45 + 0.55 * v) * clamp(Math.min(w, h) / 700, 0.6, 1.4);
    const tx = hx - cx * len;
    const ty = hy - cy * len;
    const col = theme.textMain || "#ffffff";
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    const grad = ctx.createLinearGradient(tx, ty, hx, hy);
    grad.addColorStop(0, hexAlpha(col, 0));
    grad.addColorStop(1, hexAlpha(col, 0.85 * env));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.strokeStyle = hexAlpha(theme.accent || col, 0.5 * env);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx + (hx - tx) * 0.4, ty + (hy - ty) * 0.4);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.translate(hx, hy);
    glowAt(ctx, 8, theme.accent || col, 0.9 * env, col);
    ctx.restore();
    return;
  }

  if (kind === "leaf") {
    /* hoja o pétalo que cae meciéndose */
    const x0 = w * (0.1 + h2(1) * 0.8);
    const size = 5.5 + h2(2) * 5;
    const y = -30 + (h + 60) * v;
    const sway = Math.sin(v * Math.PI * 2 * (1 + h2(3)) + h2(4) * TAU) * (24 + h2(5) * 30);
    const x = x0 + sway;
    const rot = h2(6) * TAU + v * (2.2 + h2(7) * 2.4);
    const petal = h2(8) < 0.5;
    const col = (petal ? theme.flower : theme.leafLight) || theme.pollen || "#cfe3a0";
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.74 * env;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.quadraticCurveTo(0, -size * 0.62, size, 0);
    ctx.quadraticCurveTo(0, size * 0.62, -size, 0);
    ctx.fill();
    ctx.strokeStyle = hexAlpha(theme.bgBottom || "#000000", 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-size * 0.82, 0);
    ctx.lineTo(size * 0.82, 0);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (kind === "spark") {
    /* chispa de plasma: ramillete de rayos cortos que parpadea */
    const cx = w * (0.18 + h2(1) * 0.64);
    const cy = h * (0.16 + h2(2) * 0.56);
    const flick = 0.55 + 0.45 * Math.sin(v * 34 + h2(3) * 9);
    const a = env * Math.max(0.15, flick);
    const col = theme.energyGlow || theme.accent || "#9fe8ff";
    const core = theme.spark || "#ffffff";
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    ctx.translate(cx, cy);
    glowAt(ctx, 12 + 10 * env, col, 0.85 * a, core);
    const rays = 5;
    for (let k = 0; k < rays; k++) {
      const ang = (k / rays) * TAU + h2(4) * TAU;
      const len = (7 + h2(5 + k) * 16) * (0.5 + 0.5 * env);
      const mx = Math.cos(ang) * len * 0.5 + Math.sin(ang) * len * 0.22;
      const my = Math.sin(ang) * len * 0.5 - Math.cos(ang) * len * 0.22;
      const ex = Math.cos(ang) * len;
      const ey = Math.sin(ang) * len;
      ctx.strokeStyle = hexAlpha(col, (k % 2 === 0 ? 0.85 : 0.55) * a);
      ctx.lineWidth = k === 0 ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (kind === "storm") {
    /* destello lejano de tormenta: resplandor frío + mini rayo en el horizonte alto */
    const cx = w * (0.12 + h2(1) * 0.76);
    const cy = h * (0.05 + h2(2) * 0.14);
    const bank = Math.pow(Math.sin(Math.PI * v), 1.6) * (0.62 + 0.38 * Math.sin(v * 42 + h2(3) * 8));
    const flash = clamp(bank, 0, 1) * env;
    if (flash <= 0.02) return;
    const R = Math.max(w, h) * 0.46;
    const cold = "#cfe8ff";
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, hexAlpha(cold, 0.2 * flash));
    g.addColorStop(0.45, hexAlpha(theme.pollen || cold, 0.07 * flash));
    g.addColorStop(1, hexAlpha(cold, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();
    /* mini rayo */
    if (flash > 0.25) {
      const segs = 5;
      const len = h * (0.1 + h2(4) * 0.08);
      ctx.strokeStyle = hexAlpha("#eaf4ff", 0.7 * flash);
      ctx.lineWidth = 1.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy + 4);
      let lx = cx;
      let ly = cy + 4;
      for (let k = 1; k <= segs; k++) {
        lx += (k % 2 === 0 ? 1 : -1) * (4 + h2(10 + k) * 7);
        ly += len / segs;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.strokeStyle = hexAlpha(cold, 0.22 * flash);
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  /* fish: pez abisal bioluminiscente en temas acuáticos */
  const dirX = h2(1) < 0.5 ? 1 : -1;
  const y0 = h * (0.56 + h2(2) * 0.3);
  const size = 11 + h2(3) * 9;
  const xStart = dirX > 0 ? -size * 3 : w + size * 3;
  const xEnd = dirX > 0 ? w + size * 3 : -size * 3;
  const x = xStart + (xEnd - xStart) * v;
  const y = y0 + Math.sin(v * TAU * 1.5 + h2(4) * TAU) * 14;
  const aqua = theme.firefly || C_AQUA;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dirX, 1);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = env;
  /* halo */
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 2.6);
  halo.addColorStop(0, hexAlpha(aqua, 0.2));
  halo.addColorStop(1, hexAlpha(aqua, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, size * 2.6, 0, TAU);
  ctx.fill();
  /* cuerpo */
  ctx.fillStyle = hexAlpha(C_AQUA, 0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.42, 0, 0, TAU);
  ctx.fill();
  /* cola */
  const wag = Math.sin(v * TAU * 4) * 0.35;
  ctx.beginPath();
  ctx.moveTo(-size * 0.82, 0);
  ctx.lineTo(-size * 1.65, -size * 0.5 + wag * size * 0.4);
  ctx.lineTo(-size * 1.65, size * 0.5 + wag * size * 0.4);
  ctx.closePath();
  ctx.fill();
  /* aleta dorsal */
  ctx.beginPath();
  ctx.moveTo(-size * 0.1, -size * 0.38);
  ctx.lineTo(size * 0.15, -size * 0.74);
  ctx.lineTo(size * 0.38, -size * 0.3);
  ctx.closePath();
  ctx.fill();
  /* contorno luminoso */
  ctx.strokeStyle = hexAlpha("#c8fff6", 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.42, 0, 0, TAU);
  ctx.stroke();
  /* ojo */
  ctx.fillStyle = hexAlpha("#eafffb", 0.85);
  ctx.beginPath();
  ctx.arc(size * 0.5, -size * 0.08, Math.max(1.2, size * 0.08), 0, TAU);
  ctx.fill();
  /* anzuelo luminoso (lure) */
  ctx.strokeStyle = hexAlpha("#c8fff6", 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(size * 0.55, -size * 0.25);
  ctx.quadraticCurveTo(size * 1.15, -size * 0.85, size * 1.45, -size * 0.45);
  ctx.stroke();
  ctx.translate(size * 1.45, -size * 0.45);
  glowAt(ctx, size * 0.5, aqua, 0.85 * (0.7 + 0.3 * Math.sin(v * 30)), "#eafffb");
  ctx.restore();
}
