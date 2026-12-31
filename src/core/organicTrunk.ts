/**
 * Nexo tronco orgánico (PoC): arista A→B dibujada como tronco de madera procedural.
 * Geometría pura (sin DOM) + horneado de corteza tileable + dibujo Canvas2D.
 * Determinismo total por seed: sin Math.random ni fechas.
 */
import { growthWidthMul, GROWTH_TAPER_FLOOR, GROWTH_TAPER_MIN_PX, type GrowthTaperSpec } from "./growth";

export interface Point { x: number; y: number }

export interface TrunkPalette {
  base: string; mid: string; light: string; highlight: string;
  crack: string; deep: string; moss: string;
  podLight: string; podMid: string; podDark: string; podRing: string;
  leafLight: string; leafDark: string; leafVein: string; glow: string;
}

export const DEFAULT_TRUNK_PALETTE: TrunkPalette = {
  base: '#6a4526', mid: '#5b3a21', light: '#8c5c31', highlight: '#f0c27f',
  crack: '#2e1c10', deep: '#140a05', moss: '#6f8a3c',
  podLight: '#bb8a4a', podMid: '#7a5230', podDark: '#38210f', podRing: '#24140a',
  leafLight: '#b6e86a', leafDark: '#2f7d32', leafVein: '#e8f8b8', glow: '#ffd27a',
};

// ---------------------------------------------------------------- utilidades

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number): number => {
  if (a === b) return x < a ? 0 : 1;
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** PRNG determinista mulberry32. */
export function mulberry32(seed: number): () => number {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2i(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value-noise 1D con seed, salida 0..1. */
export function valueNoise1D(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash2i(i, 0x1b873593, seed);
  const b = hash2i(i + 1, 0x1b873593, seed);
  return a + (b - a) * u;
}

/** Value-noise 2D con seed, salida 0..1 (no periódico). */
export function valueNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2i(ix, iy, seed), b = hash2i(ix + 1, iy, seed);
  const c = hash2i(ix, iy + 1, seed), d = hash2i(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

/** Value-noise 2D tileable: x,y en [0,1); px,py = celdas enteras por tile. */
function tileNoise2D(x: number, y: number, px: number, py: number, seed: number): number {
  const X = x * px, Y = y * py;
  const ix = Math.floor(X), iy = Math.floor(Y);
  const fx = X - ix, fy = Y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const w = (v: number, m: number): number => ((v % m) + m) % m;
  const x0 = w(ix, px), x1 = w(ix + 1, px), y0 = w(iy, py), y1 = w(iy + 1, py);
  const a = hash2i(x0, y0, seed), b = hash2i(x1, y0, seed);
  const c = hash2i(x0, y1, seed), d = hash2i(x1, y1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

function fbmTile(x: number, y: number, px: number, py: number, seed: number, oct: number): number {
  let sum = 0, amp = 0.5, norm = 0;
  for (let k = 0; k < oct; k++) {
    sum += amp * tileNoise2D(x, y, px << k, py << k, (seed + k * 131) >>> 0);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

// ---------------------------------------------------------------- geometría pura

export interface TrunkPathOptions {
  samples?: number;   // puntos devueltos (mínimo 8; devuelve samples+1)
  sway?: number;      // amplitud de la S respecto a la longitud (0.17)
  wave?: number;      // ondulación extra (0.05)
}

function catmullRom(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

/** Spline orgánico en S de `from` a `to` (Catmull-Rom sobre 4 controles laterales). */
export function trunkPath(from: Point, to: Point, seed: number, opts: TrunkPathOptions = {}): Point[] {
  const samples = Math.max(8, Math.floor(opts.samples ?? 48));
  const rnd = mulberry32((seed ^ 0x51ed270b) >>> 0);
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const sway = opts.sway ?? 0.17;
  const wave = opts.wave ?? 0.05;
  const sign = rnd() < 0.5 ? -1 : 1;
  const amp = len * sway;
  const nseed = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x2545f491) >>> 0;
  const ctrl: Point[] = [{ x: from.x, y: from.y }];
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 1);
    const sCurve = Math.sin(t * Math.PI * 2) * 0.55 + Math.sin(t * Math.PI) * 0.32;
    const wnd = Math.sin(t * Math.PI);
    const wob = (valueNoise1D(t * 3.4 + 5.7, nseed) - 0.5) * 2 * wave * len * wnd;
    const off = amp * sign * sCurve + wob;
    ctrl.push({ x: from.x + ux * len * t + nx * off, y: from.y + uy * len * t + ny * off });
  }
  ctrl.push({ x: to.x, y: to.y });
  const nSeg = ctrl.length - 1;
  const out: Point[] = [];
  for (let k = 0; k <= samples; k++) {
    const g = (k / samples) * nSeg;
    const seg = Math.min(nSeg - 1, Math.floor(g));
    const p0 = ctrl[Math.max(0, seg - 1)], p1 = ctrl[seg], p2 = ctrl[seg + 1], p3 = ctrl[Math.min(ctrl.length - 1, seg + 2)];
    out.push(catmullRom(p0, p1, p2, p3, g - seg));
  }
  out[0] = { x: from.x, y: from.y };
  out[samples] = { x: to.x, y: to.y };
  return out;
}

export interface TrunkRibbonOptions {
  seed?: number;
  width?: number;      // ancho nominal en la zona media (48)
  rootScale?: number;  // ensanchamiento de raíz (1.9)
  rootSpan?: number;   // tramo de raíz (0.15)
  tipScale?: number;   // afinado en la punta (0.35)
  roughness?: number;  // rugosidad de corteza en px (3.2 → bordes ±2..5)
  bulges?: number;     // nº de nudos/jorobas de anchura (3)
  /** Taper de crecimiento A10 (ausente = dibujo clásico). */
  growthTaper?: GrowthTaperSpec | null;
}

export interface TrunkRibbon {
  center: Point[];
  left: Point[];
  right: Point[];
  polygon: Point[];    // cerrado: primer punto repetido al final
  half: number[];      // semi-ancho nominal por punto
  tangents: Point[];
  normals: Point[];    // normal izquierda (-ty, tx)
  s: number[];         // longitud acumulada
  total: number;
}

function widthProfile(u: number, rootScale: number, rootSpan: number, tipScale: number): number {
  const root = 1 + (rootScale - 1) * (1 - smoothstep(0, Math.max(0.05, rootSpan) * 1.9, u));
  const taper = Math.pow(clamp((u - 0.12) / 0.88, 0, 1), 1.6);
  return root * (1 + (tipScale - 1) * taper);
}

/** Cinta poligonal con ancho variable: raíz ancha, punta fina, bordes rugosos y jorobas. */
export function trunkRibbon(points: Point[], opts: TrunkRibbonOptions = {}): TrunkRibbon {
  const n = points.length;
  const seed = (Math.floor(opts.seed ?? 1) >>> 0) || 1;
  const rnd = mulberry32((seed ^ 0x2545f491) >>> 0);
  const s: number[] = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  const total = s[n - 1] || 1;
  const tangents: Point[] = [];
  const normals: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y;
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    tangents.push({ x: tx, y: ty });
    normals.push({ x: -ty, y: tx });
  }
  const half0 = (opts.width ?? 48) / 2;
  const rootScale = opts.rootScale ?? 1.9;
  const rootSpan = opts.rootSpan ?? 0.15;
  const tipScale = opts.tipScale ?? 0.35;
  const rough = opts.roughness ?? 3.2;
  const nb = clamp(Math.floor(opts.bulges ?? 3), 0, 6);
  const bulges: { u: number; amp: number; w: number }[] = [];
  for (let k = 0; k < nb; k++) bulges.push({ u: 0.2 + rnd() * 0.64, amp: 0.2 + rnd() * 0.22, w: 0.03 + rnd() * 0.022 });
  const eL = (seed ^ 0xa511e9b3) >>> 0, eR = (seed ^ 0x63d83595) >>> 0;
  const half: number[] = [], left: Point[] = [], right: Point[] = [];
  for (let i = 0; i < n; i++) {
    const u = s[i] / total;
    let h = half0 * widthProfile(u, rootScale, rootSpan, tipScale);
    if (opts.growthTaper) {
      const g = growthWidthMul(u, opts.growthTaper.level, opts.growthTaper.floor ?? GROWTH_TAPER_FLOOR);
      h = Math.max((opts.growthTaper.minPx ?? GROWTH_TAPER_MIN_PX) / 2, h * g);
    }
    for (const b of bulges) {
      const q = (u - b.u) / b.w;
      h *= 1 + b.amp * Math.exp(-q * q);
    }
    half.push(h);
    const env = (0.4 + 0.6 * Math.min(1, u / 0.06)) * (1 - 0.25 * u);
    const rL = ((valueNoise1D(u * 46 + 3.1, eL) - 0.5) * 2 + (valueNoise1D(u * 118 + 9.7, (eL + 7) >>> 0) - 0.5) * 0.9) * rough * env;
    const rR = ((valueNoise1D(u * 46 + 17.4, eR) - 0.5) * 2 + (valueNoise1D(u * 118 + 4.2, (eR + 13) >>> 0) - 0.5) * 0.9) * rough * env;
    const c = points[i], nn = normals[i];
    left.push({ x: c.x + nn.x * (h + rL), y: c.y + nn.y * (h + rL) });
    right.push({ x: c.x - nn.x * (h + rR), y: c.y - nn.y * (h + rR) });
  }
  const polygon: Point[] = [];
  for (let i = 0; i < n; i++) polygon.push({ ...left[i] });
  for (let i = n - 1; i >= 0; i--) polygon.push({ ...right[i] });
  polygon.push({ ...left[0] });
  return { center: points.map((p) => ({ ...p })), left, right, polygon, half, tangents, normals, s, total };
}

/**
 * Mezcla punto a punto dos cintas de tronco (`trunkRibbon`) para la
 * metamorfosis de semilla: interpola centro, bordes y semi-ancho, y recalcula
 * tangentes, normales, longitudes acumuladas y polígono cerrado de forma
 * coherente con la cinta mezclada. Con la misma longitud de puntos (ambas
 * creadas con las mismas opciones) la mezcla es exactamente punto a punto.
 */
export function mixTrunkRibbons(a: TrunkRibbon, b: TrunkRibbon, e: number): TrunkRibbon {
  const t = clamp(Number.isFinite(e) ? e : 1, 0, 1);
  if (t <= 0) return a;
  if (t >= 1) return b;
  const na = a.center.length;
  const nb = b.center.length;
  if (na < 2 || nb < 2) return t < 0.5 ? a : b;
  const n = Math.max(na, nb);
  /* muestreo por índice normalizado: con igual longitud devuelve el punto exacto */
  const sampleP = (pts: Point[], f: number): Point => {
    const m = pts.length;
    if (m === 1) return pts[0];
    const x = f * (m - 1);
    const i = Math.min(m - 2, Math.floor(x));
    const k = x - i;
    const p0 = pts[i], p1 = pts[i + 1];
    return { x: p0.x + (p1.x - p0.x) * k, y: p0.y + (p1.y - p0.y) * k };
  };
  const sampleN = (arr: number[], f: number): number => {
    const m = arr.length;
    if (m === 0) return 0;
    if (m === 1) return arr[0];
    const x = f * (m - 1);
    const i = Math.min(m - 2, Math.floor(x));
    const k = x - i;
    return lerp(arr[i], arr[i + 1], k);
  };
  const center: Point[] = [];
  const left: Point[] = [];
  const right: Point[] = [];
  const half: number[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const ca = sampleP(a.center, f), cb = sampleP(b.center, f);
    const la = sampleP(a.left, f), lb = sampleP(b.left, f);
    const ra = sampleP(a.right, f), rb = sampleP(b.right, f);
    center.push({ x: lerp(ca.x, cb.x, t), y: lerp(ca.y, cb.y, t) });
    left.push({ x: lerp(la.x, lb.x, t), y: lerp(la.y, lb.y, t) });
    right.push({ x: lerp(ra.x, rb.x, t), y: lerp(ra.y, rb.y, t) });
    half.push(lerp(sampleN(a.half, f), sampleN(b.half, f), t));
  }
  const s: number[] = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(center[i].x - center[i - 1].x, center[i].y - center[i - 1].y));
  const total = s[n - 1] || 1;
  const tangents: Point[] = [];
  const normals: Point[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = center[Math.max(0, i - 1)], p1 = center[Math.min(n - 1, i + 1)];
    let tx = p1.x - p0.x, ty = p1.y - p0.y;
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    tangents.push({ x: tx, y: ty });
    normals.push({ x: -ty, y: tx });
  }
  const polygon: Point[] = [];
  for (let i = 0; i < n; i++) polygon.push({ ...left[i] });
  for (let i = n - 1; i >= 0; i--) polygon.push({ ...right[i] });
  polygon.push({ ...left[0] });
  return { center, left, right, polygon, half, tangents, normals, s, total };
}

// ---------------------------------------------------------------- corteza (textura tileable)

const TILE = 256;
const textureCache = new Map<string, HTMLCanvasElement>();

function parseHex(c: string): [number, number, number] {
  let h = c.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
  const v = parseInt(h, 16) || 0;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function paletteKey(seed: number, pal: TrunkPalette): string {
  return [seed, pal.base, pal.mid, pal.light, pal.highlight, pal.crack, pal.deep, pal.moss].join('|');
}

/** Hornea (y cachea) el tile 256×256 de corteza: x = través, y = a lo largo. Determinista por seed. */
export function createBarkTile(seed: number, palette: Partial<TrunkPalette> = {}): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const pal = resolvePalette(palette);
  const key = paletteKey(seed, pal);
  const hit = textureCache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = TILE; cv.height = TILE;
  const g = cv.getContext('2d');
  if (!g) return null;
  const img = g.createImageData(TILE, TILE);
  const data = img.data;
  const rnd = mulberry32((seed ^ 0x1f123bb5) >>> 0);
  interface Knot { x: number; y: number; rx: number; ry: number; rot: number; s: number }
  const knots: Knot[] = [];
  // Ojo: el tile se comprime ~6× en el través de la cinta, por eso el nudo es
  // ancho en x (través) y corto en y (a lo largo) para verse ovalado en el tronco.
  const nk = 3;
  for (let k = 0; k < nk; k++) {
    const ry = 9 + rnd() * 4.5;
    const rx = ry * (3.5 + rnd() * 1.2);
    knots.push({ x: 58 + rnd() * 140, y: 28 + rnd() * 200, rx, ry, rot: (rnd() - 0.5) * 0.24, s: (rnd() * 1000) | 0 });
  }
  const cBase = parseHex(pal.base), cLight = parseHex(pal.light), cDark = parseHex(pal.crack);
  const cDeep = parseHex(pal.deep), cHi = parseHex(pal.highlight), cMoss = parseHex(pal.moss);
  for (let y = 0; y < TILE; y++) {
    const v = y / TILE;
    for (let x = 0; x < TILE; x++) {
      const u = x / TILE;
      // deformación orgánica del grano
      const warp = (fbmTile(u, v, 2, 2, (seed + 11) >>> 0, 2) - 0.5) * 0.3;
      const wu = u + warp * 0.2;
      // vetas largas (ruido muy estirado a lo largo)
      const vein = fbmTile(wu, v, 4, 1, (seed + 23) >>> 0, 2);
      const fine = fbmTile(wu, v, 12, 2, (seed + 37) >>> 0, 2);
      let tone = smoothstep(0.26, 0.78, vein * 0.7 + fine * 0.3);
      // color: base→luz, con sombra en valles
      let r = lerp(cBase[0], cLight[0], tone), gg = lerp(cBase[1], cLight[1], tone), b = lerp(cBase[2], cLight[2], tone);
      const valley = (1 - tone) * (1 - tone) * 0.32;
      r = lerp(r, cDark[0], valley); gg = lerp(gg, cDark[1], valley); b = lerp(b, cDark[2], valley);
      // grano fino
      const grain = 1 + (tileNoise2D(u, v, 64, 20, (seed + 51) >>> 0) - 0.5) * 0.18;
      r *= grain; gg *= grain; b *= grain;
      // grietas oscuras (crestas de ruido estirado, intermitentes)
      const ridge = 1 - Math.abs(2 * fbmTile(wu, v, 9, 2, (seed + 67) >>> 0, 2) - 1);
      const ridgeMod = fbmTile(u, v, 3, 3, (seed + 71) >>> 0, 1);
      const crack = smoothstep(0.84, 0.985, ridge) * smoothstep(0.3, 0.55, ridgeMod);
      // brillos suaves en crestas
      const ridge2 = 1 - Math.abs(2 * fbmTile(wu, v, 6, 1, (seed + 83) >>> 0, 2) - 1);
      const shine = smoothstep(0.78, 0.97, ridge2) * 0.34;
      r = lerp(r, cHi[0], shine); gg = lerp(gg, cHi[1], shine); b = lerp(b, cHi[2], shine);
      r = lerp(r, cDark[0], clamp(crack, 0, 1) * 0.94); gg = lerp(gg, cDark[1], clamp(crack, 0, 1) * 0.94); b = lerp(b, cDark[2], clamp(crack, 0, 1) * 0.94);
      // nudos: anillos concéntricos + corazón oscuro
      for (const kn of knots) {
        let ddx = x - kn.x; if (ddx > TILE / 2) ddx -= TILE; else if (ddx < -TILE / 2) ddx += TILE;
        let ddy = y - kn.y; if (ddy > TILE / 2) ddy -= TILE; else if (ddy < -TILE / 2) ddy += TILE;
        const cr = Math.cos(kn.rot), sr = Math.sin(kn.rot);
        const ex = ddx * cr + ddy * sr, ey = -ddx * sr + ddy * cr;
        const wob = (tileNoise2D(u, v, 14, 14, (seed + kn.s) >>> 0) - 0.5) * 2.4;
        const d = Math.sqrt((ex / kn.rx) * (ex / kn.rx) + (ey / kn.ry) * (ey / kn.ry)) + wob * 0.11;
        if (d < 2.7) {
          const fade = 1 - smoothstep(0.7, 2.7, d);
          const rings = 0.5 + 0.5 * Math.cos(d * 10.5 + wob * 1.6);
          const ringDark = smoothstep(0.28, 0.95, rings) * fade;
          const ringLight = smoothstep(0.55, 0.02, rings) * fade;
          const core = 1 - smoothstep(0.05, 0.58, d);
          r = lerp(r, cHi[0], ringLight * 0.34); gg = lerp(gg, cHi[1], ringLight * 0.34); b = lerp(b, cHi[2], ringLight * 0.34);
          r = lerp(r, cDark[0], ringDark * 0.84); gg = lerp(gg, cDark[1], ringDark * 0.84); b = lerp(b, cDark[2], ringDark * 0.84);
          r = lerp(r, cDeep[0], core * 0.97); gg = lerp(gg, cDeep[1], core * 0.97); b = lerp(b, cDeep[2], core * 0.97);
        }
      }
      // musgo sutil en los bordes del tile (rims de la cinta)
      const edge = Math.max(1 - smoothstep(0, 0.085, u), smoothstep(0.915, 1, u));
      if (edge > 0.001) {
        const mn = fbmTile(u, v, 5, 4, (seed + 97) >>> 0, 2);
        const moss = edge * smoothstep(0.4, 0.66, mn) * 0.66;
        r = lerp(r, cMoss[0], moss); gg = lerp(gg, cMoss[1], moss); b = lerp(b, cMoss[2], moss);
      }
      const o = (y * TILE + x) * 4;
      data[o] = clamp(r, 0, 255); data[o + 1] = clamp(gg, 0, 255); data[o + 2] = clamp(b, 0, 255); data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  textureCache.set(key, cv);
  return cv;
}

/** Patrón de corteza (tile repetible) para un contexto 2D. */
export function createBarkPattern(ctx: CanvasRenderingContext2D, seed: number, palette: Partial<TrunkPalette> = {}): CanvasPattern | null {
  const tile = createBarkTile(seed, palette);
  return tile ? ctx.createPattern(tile, 'repeat') : null;
}

// ---------------------------------------------------------------- dibujo

export function resolvePalette(p?: Partial<TrunkPalette>): TrunkPalette {
  return { ...DEFAULT_TRUNK_PALETTE, ...(p ?? {}) };
}

/** Progreso de crecimiento con easeOutCubic, 0..1. */
export function growthAt(elapsedMs: number, durationMs: number): number {
  if (!(durationMs > 0)) return 1;
  const t = clamp(elapsedMs / durationMs, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function traceQuad(ctx: CanvasRenderingContext2D, l0: Point, l1: Point, r1: Point, r0: Point): void {
  ctx.beginPath();
  ctx.moveTo(l0.x, l0.y);
  ctx.lineTo(l1.x, l1.y);
  ctx.lineTo(r1.x, r1.y);
  ctx.lineTo(r0.x, r0.y);
  ctx.closePath();
}

function traceLine(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
}

function mixPt(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

interface Slice { a: number; l0: Point; l1: Point; r1: Point; r0: Point; alpha: number; sEnd: number }

/** Brote en la punta viva: halo cálido, dos hojitas y punta luminosa. */
function drawBud(ctx: CanvasRenderingContext2D, at: Point, dir: Point, half: number, pal: TrunkPalette, seed: number): void {
  const ang = Math.atan2(dir.y, dir.x);
  const S = half * 0.9 + 12;
  ctx.save();
  // halo
  const R = S * 2.5;
  const halo = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, R);
  halo.addColorStop(0, 'rgba(255,238,180,0.95)');
  halo.addColorStop(0.22, 'rgba(255,205,112,0.55)');
  halo.addColorStop(0.6, 'rgba(255,170,70,0.14)');
  halo.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(at.x, at.y, R, 0, Math.PI * 2); ctx.fill();
  // hojas
  const rnd = mulberry32((seed ^ 0x7f4a7c15) >>> 0);
  const sides: [number, number][] = [[-1, 0], [1, 0]];
  for (const [side] of sides) {
    const spread = side * (0.6 + rnd() * 0.2);
    const len = S * (2.1 + rnd() * 0.4);
    const wid = len * (0.4 + rnd() * 0.07);
    const bend = side * len * 0.1;
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(ang + spread);
    ctx.beginPath();
    ctx.moveTo(-len * 0.06, 0);
    ctx.bezierCurveTo(len * 0.24, -wid + bend, len * 0.62, -wid * 0.82 + bend, len, bend * 1.4);
    ctx.bezierCurveTo(len * 0.62, wid * 0.74 + bend, len * 0.28, wid * 0.96 + bend, -len * 0.06, 0);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, -wid, len, wid * 0.6);
    lg.addColorStop(0, pal.leafLight);
    lg.addColorStop(0.55, '#5fae3a');
    lg.addColorStop(1, pal.leafDark);
    ctx.fillStyle = lg; ctx.fill();
    ctx.strokeStyle = 'rgba(18,44,14,0.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, bend * 0.6, len * 0.93, bend * 1.3);
    ctx.strokeStyle = pal.leafVein; ctx.globalAlpha = 0.55; ctx.lineWidth = Math.max(1, len * 0.035); ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
  // punta luminosa
  const core = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, S * 0.6);
  core.addColorStop(0, 'rgba(255,250,228,1)');
  core.addColorStop(0.45, 'rgba(255,216,124,0.9)');
  core.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(at.x, at.y, S * 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export interface DrawTrunkOptions {
  from: Point;
  to: Point;
  seed: number;
  progress?: number;          // 0..1
  palette?: Partial<TrunkPalette>;
  width?: number;
  path?: TrunkPathOptions;
  ribbon?: Omit<TrunkRibbonOptions, 'seed' | 'width'>;
}

export interface DrawTrunkRibbonOptions {
  seed: number;
  progress?: number;          // 0..1
  palette?: Partial<TrunkPalette>;
}

/** Dibuja el tronco hasta `progress` con corteza mapeada a lo largo, volumen y brote en la punta viva. */
export function drawOrganicTrunk(ctx: CanvasRenderingContext2D, opts: DrawTrunkOptions): void {
  if (clamp(opts.progress ?? 1, 0, 1) <= 0.002) return;
  const seed = Math.floor(opts.seed) >>> 0;
  const pts = trunkPath(opts.from, opts.to, seed, opts.path);
  const rib = trunkRibbon(pts, { ...(opts.ribbon ?? {}), width: opts.width ?? 48, seed });
  drawTrunkRibbon(ctx, rib, { seed, progress: opts.progress ?? 1, palette: opts.palette });
}

/**
 * Dibuja una cinta de tronco YA calculada (`trunkRibbon`) con el arte orgánico
 * completo (sombra, corteza mapeada, volumen, oclusión de raíz, bisel, contorno
 * y brote en la punta viva). Reutilizable para trazados explícitos (recto,
 * curva, codo, zigzag): cambia la FORMA sin perder la identidad de rama.
 */
export function drawTrunkRibbon(ctx: CanvasRenderingContext2D, rib: TrunkRibbon, opts: DrawTrunkRibbonOptions): void {
  const pal = resolvePalette(opts.palette);
  const progress = clamp(opts.progress ?? 1, 0, 1);
  if (progress <= 0.002) return;
  const seed = Math.floor(opts.seed) >>> 0;
  const n = rib.center.length;
  const L = rib.total;
  if (n < 2 || !(L > 0)) return;
  const root = rib.center[0];
  const sCut = progress * L;
  let k = 0;
  while (k < n - 2 && rib.s[k + 1] <= sCut) k++;
  const f = clamp((sCut - rib.s[k]) / Math.max(1e-6, rib.s[k + 1] - rib.s[k]), 0, 1);
  const leftCut = mixPt(rib.left[k], rib.left[k + 1], f);
  const rightCut = mixPt(rib.right[k], rib.right[k + 1], f);
  const centerCut = mixPt(rib.center[k], rib.center[k + 1], f);
  let tcx = rib.tangents[k].x + (rib.tangents[k + 1].x - rib.tangents[k].x) * f;
  let tcy = rib.tangents[k].y + (rib.tangents[k + 1].y - rib.tangents[k].y) * f;
  const tm = Math.hypot(tcx, tcy) || 1;
  tcx /= tm; tcy /= tm;
  const tanCut: Point = { x: tcx, y: tcy };
  const halfCut = lerp(rib.half[k], rib.half[k + 1], f);
  const halfMax = Math.max(...rib.half);
  const done = progress >= 0.999;
  const fadeLen = clamp(halfMax * 0.7, 10, 20);

  // polígono de recorte (cinta truncada en sCut)
  const leftT: Point[] = [];
  for (let i = 0; i <= k; i++) leftT.push(rib.left[i]);
  leftT.push(leftCut);
  const rightT: Point[] = [rightCut];
  for (let i = k; i >= 0; i--) rightT.push(rib.right[i]);
  const clipPoly = leftT.concat(rightT);

  // slices (tramos) hasta el corte
  const slices: Slice[] = [];
  for (let i = 0; i < k; i++) {
    const sm = (rib.s[i] + rib.s[i + 1]) * 0.5;
    const alpha = done ? 1 : clamp((sCut - sm) / fadeLen, 0, 1);
    slices.push({ a: i, l0: rib.left[i], l1: rib.left[i + 1], r1: rib.right[i + 1], r0: rib.right[i], alpha, sEnd: rib.s[i + 1] });
  }
  {
    const sm = (rib.s[k] + sCut) * 0.5;
    const alpha = done ? 1 : clamp((sCut - sm) / fadeLen, 0, 1);
    slices.push({ a: k, l0: rib.left[k], l1: leftCut, r1: rightCut, r0: rib.right[k], alpha, sEnd: sCut });
  }

  // 1) sombra proyectada
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.62)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 5;
  ctx.shadowOffsetY = 11;
  tracePoly(ctx, clipPoly);
  ctx.fillStyle = pal.crack;
  ctx.fill();
  ctx.restore();

  ctx.save();
  tracePoly(ctx, clipPoly);
  ctx.clip();

  // 2) base
  ctx.fillStyle = pal.mid;
  tracePoly(ctx, clipPoly);
  ctx.fill();

  // 3) corteza mapeada a lo largo de la cinta (cada tramo con su marco tangente/normal)
  /* La corteza se cachea por paleta con pocas variantes: hornear un tile 256×256
   * por cada semilla de nodo costaba cientos de ms por mapa grande. */
  const barkSeed = ((seed >>> 0) % 4) + 1;
  const pattern = createBarkPattern(ctx, barkSeed, pal);
  if (pattern) {
    for (const sl of slices) {
      const a = sl.a;
      const cA = rib.center[a], nA = rib.normals[a], tA = rib.tangents[a], sA = rib.s[a];
      const scale = (rib.half[a] * 2) / TILE;
      ctx.save();
      traceQuad(ctx, sl.l0, sl.l1, sl.r1, sl.r0);
      ctx.clip();
      ctx.globalAlpha = sl.alpha;
      ctx.fillStyle = pattern;
      ctx.transform(nA.x * scale, nA.y * scale, tA.x, tA.y,
        cA.x - nA.x * rib.half[a] - tA.x * sA, cA.y - nA.y * rib.half[a] - tA.y * sA);
      ctx.fillRect(-2, sA - 1, TILE + 4, sl.sEnd - sA + 2);
      ctx.restore();
    }
  }

  // 4) volumen: gradiente a través de cada tramo según la luz (arriba-izquierda)
  const lx = -0.36, ly = -0.93;
  for (const sl of slices) {
    const lm = mixPt(sl.l0, sl.l1, 0.5), rm = mixPt(sl.r0, sl.r1, 0.5);
    const nn = rib.normals[sl.a];
    const facing = nn.x * lx + nn.y * ly;
    const strength = 0.5 + 0.5 * Math.abs(facing);
    const litLeft = facing >= 0;
    const dk = (a: number): string => `rgba(14,7,3,${(a * strength).toFixed(3)})`;
    const lt = (a: number): string => `rgba(255,208,140,${(a * strength).toFixed(3)})`;
    const g = ctx.createLinearGradient(rm.x, rm.y, lm.x, lm.y);
    g.addColorStop(0, litLeft ? dk(0.72) : lt(0.2));
    g.addColorStop(0.16, litLeft ? dk(0.46) : lt(0.3));
    g.addColorStop(0.44, 'rgba(0,0,0,0)');
    g.addColorStop(0.74, litLeft ? lt(0.32) : dk(0.3));
    g.addColorStop(0.88, litLeft ? lt(0.38) : dk(0.44));
    g.addColorStop(1, litLeft ? lt(0.1) : dk(0.72));
    ctx.globalAlpha = sl.alpha;
    ctx.fillStyle = g;
    traceQuad(ctx, sl.l0, sl.l1, sl.r1, sl.r0);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 5) oclusión en la raíz
  const rr = halfMax * 3.4;
  const rg = ctx.createRadialGradient(root.x, root.y, halfMax * 0.15, root.x, root.y, rr);
  rg.addColorStop(0, 'rgba(10,5,2,0.5)');
  rg.addColorStop(0.5, 'rgba(10,5,2,0.2)');
  rg.addColorStop(1, 'rgba(10,5,2,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(root.x - rr, root.y - rr, rr * 2, rr * 2);

  // 6) sombra de borde interior (bisel)
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceLine(ctx, leftT);
  ctx.strokeStyle = 'rgba(12,6,3,0.42)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  traceLine(ctx, rightT);
  ctx.stroke();

  ctx.restore(); // fin del clip

  // 7) contorno exterior
  const outL = done ? leftT : leftT.slice(0, leftT.length - 1);
  const outR = done ? rightT : rightT.slice(0, rightT.length - 1);
  if (outL.length > 1) { traceLine(ctx, outL); ctx.strokeStyle = 'rgba(16,9,4,0.7)'; ctx.lineWidth = 1.6; ctx.stroke(); }
  if (outR.length > 1) { traceLine(ctx, outR); ctx.stroke(); }

  // 8) brote en la punta viva
  if (!done) drawBud(ctx, centerCut, tanCut, halfCut, pal, seed);
}

/** Dos "pods" de madera en los extremos para ver el contexto del nexo. */
export function trunkGuideNodes(ctx: CanvasRenderingContext2D, a: Point, b: Point, palette: Partial<TrunkPalette> = {}, radius = 30): void {
  const pal = resolvePalette(palette);
  drawOrganicPod(ctx, a, radius, pal);
  drawOrganicPod(ctx, b, radius, pal);
}

/** Pod circular de madera con anillos de crecimiento y aro de corteza.
 *  Exportado para reutilizarlo en los nodos «pod» de Enramada (misma madera
 *  que la PoC del tronco). `rx`/`ry` opcionales (semiejes en X/Y) estiran el
 *  cuerpo en óvalo orgánico sin deformar el trazo vertical del texto (que se
 *  dibuja fuera de esta función); por defecto `rx = ry = r` (círculo). */
export function drawOrganicPod(ctx: CanvasRenderingContext2D, p: Point, r: number, pal: TrunkPalette, rx?: number, ry?: number): void {
  const sx = typeof rx === "number" && Number.isFinite(rx) && rx > 0 ? Math.max(0.2, rx / Math.max(1, r)) : 1;
  const sy = typeof ry === "number" && Number.isFinite(ry) && ry > 0 ? Math.max(0.2, ry / Math.max(1, r)) : 1;
  ctx.save();
  if (Math.abs(sx - 1) > 0.001 || Math.abs(sy - 1) > 0.001) {
    ctx.translate(p.x, p.y);
    ctx.scale(sx, sy);
    ctx.translate(-p.x, -p.y);
  }
  // sombra
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = r * 0.6;
  ctx.shadowOffsetY = r * 0.22;
  ctx.shadowOffsetX = r * 0.08;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = pal.podDark; ctx.fill();
  ctx.restore();
  // cuerpo
  const g = ctx.createRadialGradient(p.x - r * 0.38, p.y - r * 0.42, r * 0.08, p.x, p.y, r * 1.02);
  g.addColorStop(0, pal.podLight);
  g.addColorStop(0.5, pal.podMid);
  g.addColorStop(1, pal.podDark);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  // anillos de crecimiento
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.88, 0, Math.PI * 2); ctx.clip();
  for (let i = 1; i <= 4; i++) {
    const rr = r * (0.12 + i * 0.185);
    ctx.beginPath();
    ctx.ellipse(p.x + r * 0.05 * i, p.y + r * 0.04 * i, rr, rr * 0.96, 0.3, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(42,24,13,${(0.52 - i * 0.07).toFixed(2)})`;
    ctx.lineWidth = Math.max(1.2, r * 0.055);
    ctx.stroke();
  }
  ctx.restore();
  // aro de corteza
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.strokeStyle = pal.podRing; ctx.lineWidth = Math.max(2.5, r * 0.15); ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.885, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,215,150,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  // brillo superior
  const hl = ctx.createLinearGradient(p.x, p.y - r, p.x, p.y + r);
  hl.addColorStop(0, 'rgba(255,232,184,0.3)');
  hl.addColorStop(0.55, 'rgba(255,232,184,0)');
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2);
  ctx.fillStyle = hl; ctx.fill();
  // núcleo
  ctx.beginPath(); ctx.arc(p.x - r * 0.02, p.y - r * 0.02, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = pal.deep; ctx.fill();
  ctx.restore();
}
