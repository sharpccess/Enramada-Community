/**
 * Kit interno del motor de fondos vivos (`backdrops.ts`).
 *
 * - Paleta resuelta por tema con alfas memoizados (`kitOf`) para no construir
 *   colores `rgba(...)` en cada fotograma.
 * - Tablas deterministas por `(kind, seed)` (`tableOf`): posiciones, tamaños,
 *   velocidades y fases normalizados que se generan UNA vez y se reutilizan en
 *   cada fotograma (sin asignaciones por frame en el bucle de dibujo).
 * - Utilidades de capa: halos radiales, bandas de niebla, grano fino y
 *   funciones matemáticas seguras (sin NaN ni infinitos).
 *
 * El fondo base (degradado del tema) NO se pinta aquí: lo pinta el renderer y
 * esta librería sólo añade capas de luz, parallax, niebla y partículas encima.
 */
import { mulberry32 } from "./organicTrunk";
import type { BackdropPalette } from "./backdrops";

export const TAU = Math.PI * 2;

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 0..1 periódico seguro ante negativos. */
export function wrap01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v - Math.floor(v);
}

/** Suavizado 0..1 (smoothstep). */
export function smooth01(v: number): number {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
}

/** Pulso de campana 0..1 centrado en 0.5 (envuelve extremos). */
export function bell(v: number): number {
  return Math.sin(clamp01(v) * Math.PI);
}

export interface BackdropKit {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  accent: string;
  pollen: string;
  firefly: string;
  energyGlow: string;
  energyTail: string;
  spark: string;
  flower: string;
  boltGlow: string;
  textMain: string;
  /** Color CSS con alfa (memoizado; `#rgb`, `#rrggbb`, `rgb()/rgba()`). */
  a: (color: string, alpha: number) => string;
}

function parseRgb(color: string): [number, number, number] | null {
  if (typeof color !== "string") return null;
  const s = color.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) {
    const h = m[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i.exec(s);
  if (m) {
    return [
      clampNum(Math.round(Number(m[1])), 0, 255),
      clampNum(Math.round(Number(m[2])), 0, 255),
      clampNum(Math.round(Number(m[3])), 0, 255),
    ];
  }
  return null;
}

/** Color con alfa tolerante: si no se puede parsear devuelve el color tal cual. */
export function withAlpha(color: string, alpha: number): string {
  const rgb = parseRgb(color);
  const al = clamp01(Number.isFinite(alpha) ? alpha : 0);
  if (!rgb) return typeof color === "string" && color ? color : `rgba(255,255,255,${al.toFixed(3)})`;
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${al.toFixed(3)})`;
}

const KIT_CACHE = new Map<string, BackdropKit>();
const KIT_CAP = 40;

/** Paleta resuelta y memoizada por valores del tema (barata de reutilizar). */
export function kitOf(pal: BackdropPalette | undefined | null): BackdropKit {
  const p = (pal || {}) as Partial<BackdropPalette>;
  const bgTop = typeof p.bgTop === "string" && p.bgTop ? p.bgTop : "#141826";
  const bgMid = typeof p.bgMid === "string" && p.bgMid ? p.bgMid : "#0b0d14";
  const bgBottom = typeof p.bgBottom === "string" && p.bgBottom ? p.bgBottom : "#05060a";
  const accent = typeof p.accent === "string" && p.accent ? p.accent : "#7df9ff";
  const pollen = typeof p.pollen === "string" && p.pollen ? p.pollen : "#ffd690";
  const firefly = typeof p.firefly === "string" && p.firefly ? p.firefly : "#e8ff9a";
  const energyGlow = typeof p.energyGlow === "string" && p.energyGlow ? p.energyGlow : "#4fe3d0";
  const energyTail = typeof p.energyTail === "string" && p.energyTail ? p.energyTail : "#1f8f9c";
  const spark = typeof p.spark === "string" && p.spark ? p.spark : "#aefcf3";
  const flower = typeof p.flower === "string" && p.flower ? p.flower : "#ffe08a";
  const boltGlow = typeof p.boltGlow === "string" && p.boltGlow ? p.boltGlow : "#7df0ff";
  const textMain = typeof p.textMain === "string" && p.textMain ? p.textMain : "#fff7ea";
  const key = [bgTop, bgMid, bgBottom, accent, pollen, firefly, energyGlow, energyTail, spark, flower, boltGlow, textMain].join("|");
  const hit = KIT_CACHE.get(key);
  if (hit) return hit;
  const memo = new Map<string, string>();
  const a = (color: string, alpha: number): string => {
    const al = clamp01(Number.isFinite(alpha) ? alpha : 0);
    const k = `${color}|${al.toFixed(3)}`;
    const got = memo.get(k);
    if (got !== undefined) return got;
    const made = withAlpha(color, al);
    if (memo.size > 900) memo.clear();
    memo.set(k, made);
    return made;
  };
  const kit: BackdropKit = {
    bgTop,
    bgMid,
    bgBottom,
    accent,
    pollen,
    firefly,
    energyGlow,
    energyTail,
    spark,
    flower,
    boltGlow,
    textMain,
    a,
  };
  if (KIT_CACHE.size >= KIT_CAP) {
    const oldest = KIT_CACHE.keys().next().value;
    if (oldest !== undefined) KIT_CACHE.delete(oldest);
  }
  KIT_CACHE.set(key, kit);
  return kit;
}

/** Tabla determinista por (kind, seed): 6 series normalizadas 0..1 + grano. */
export interface BackdropTable {
  n: number;
  a: Float32Array;
  b: Float32Array;
  c: Float32Array;
  d: Float32Array;
  e: Float32Array;
  f: Float32Array;
  /** 32 puntos (x,y) normalizados para el grano fino. */
  grain: Float32Array;
}

const TABLE_CACHE = new Map<string, BackdropTable>();
const TABLE_CAP = 72;

function hashKind(kind: string): number {
  let h = 2166136261;
  for (let i = 0; i < kind.length; i++) {
    h ^= kind.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Tabla de parámetros de un fondo (se crea una vez por kind+seed+tamaño). */
export function tableOf(kind: string, seed: number, n: number): BackdropTable {
  const count = Math.max(1, Math.floor(Number.isFinite(n) ? n : 1));
  const rawSeed = Number.isFinite(seed) ? Math.floor(seed) : 0;
  const key = `${kind}|${rawSeed}|${count}`;
  const hit = TABLE_CACHE.get(key);
  if (hit) return hit;
  /* mulberry32 usa uint32; se mezcla el tipo y se normaliza la semilla. */
  const rnd = mulberry32(((rawSeed >>> 0) ^ hashKind(kind) ^ 0x9e3779b9) >>> 0);
  const fill = (): Float32Array => {
    const arr = new Float32Array(count);
    for (let i = 0; i < count; i++) arr[i] = rnd();
    return arr;
  };
  const grain = new Float32Array(64);
  for (let i = 0; i < 64; i++) grain[i] = rnd();
  const tb: BackdropTable = { n: count, a: fill(), b: fill(), c: fill(), d: fill(), e: fill(), f: fill(), grain };
  if (TABLE_CACHE.size >= TABLE_CAP) {
    const oldest = TABLE_CACHE.keys().next().value;
    if (oldest !== undefined) TABLE_CACHE.delete(oldest);
  }
  TABLE_CACHE.set(key, tb);
  return tb;
}

export type BackdropDraw = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  seed: number,
  kit: BackdropKit,
  reduced: boolean,
) => void;

/* ------------------------------------------------------------------ */
/* Primitivas de capa                                                  */
/* ------------------------------------------------------------------ */

/** Halo radial de 3 paradas (inner → mid → outer) relleno en círculo. */
export function halo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner: string,
  mid: string,
  outer: string,
): void {
  if (!(r > 0)) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Gradiente lineal vertical (arriba → abajo) relleno en una banda. */
export function bandV(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  top: string,
  bottom: string,
  mid?: string,
): void {
  if (!(w > 0 && h > 0)) return;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  if (mid !== undefined) {
    g.addColorStop(0.5, mid);
    g.addColorStop(1, bottom);
  } else {
    g.addColorStop(1, bottom);
  }
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** Gradiente lineal horizontal (izquierda → derecha) relleno en una banda. */
export function bandH(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  left: string,
  right: string,
  mid?: string,
): void {
  if (!(w > 0 && h > 0)) return;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, left);
  if (mid !== undefined) {
    g.addColorStop(0.5, mid);
    g.addColorStop(1, right);
  } else {
    g.addColorStop(1, right);
  }
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** Punto/estrella simple. */
export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  if (!(r > 0)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Línea simple. */
export function line(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  stroke: string,
  width: number,
): void {
  if (!Number.isFinite(x1 + y1 + x2 + y2)) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(0.25, width);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Grano fino determinista (32 motas, ~1.3 px) común a todos los fondos. */
export function drawFineGrain(ctx: CanvasRenderingContext2D, w: number, h: number, tb: BackdropTable, kit: BackdropKit): void {
  const g = tb.grain;
  const light = kit.a(kit.textMain, 0.055);
  const dark = "rgba(0,0,0,0.075)";
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < g.length; i += 2) {
    ctx.fillStyle = (i & 6) === 0 ? light : dark;
    ctx.fillRect(g[i] * w, g[i + 1] * h, 1.3, 1.3);
  }
  ctx.restore();
}
