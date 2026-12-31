/**
 * Tropikal Enramada — texturas procedurales cacheadas para los looks 2D
 * clásicos (negativo, cuadro antiguo, rayas CRT, cine mudo).
 *
 * - 100 % deterministas: PRNG mulberry32 y hash propios (sin Math.random).
 * - Sin DOM al importar: los canvas se crean dentro de las funciones con
 *   `document.createElement("canvas")`; si no hay `document` (Node, sondas),
 *   todo devuelve `null` y el pase 2D degrada a `false`.
 * - Caché a nivel de módulo con LRU simple (tope de entradas y de píxeles)
 *   para no acumular memoria entre cambios de tamaño, semilla o variante.
 *
 * Cada textura se devuelve como `HTMLCanvasElement` lista para
 * `ctx.createPattern(tile, "repeat")` o `ctx.drawImage(tex, 0, 0)`.
 */

/** Color RGB entero 0..255. */
export type LookRgb = readonly [number, number, number];

/** Tope de entradas de la caché LRU de texturas. */
export const LOOK_TEX_CACHE_MAX = 32;
/** Tope de píxeles totales en caché (presupuesto de memoria, ~192 MB RGBA). */
export const LOOK_TEX_PIXEL_BUDGET = 48_000_000;
/** Lado del tile de lino (múltiplo de los pasos de hebra 4 y 8). */
export const LOOK_LINEN_SIZE = 256;
/** Lado de los tiles de grano de película. */
export const LOOK_GRAIN_SIZE = 256;
/** Variantes de grano que rotan por bucket temporal. */
export const LOOK_GRAIN_VARIANTS = 3;
/** Lado máximo admitido para texturas a tamaño de pantalla. */
export const LOOK_TEX_MAX_SIDE = 16384;

/* ------------------------------------------------------------------ */
/* Azar determinista                                                   */
/* ------------------------------------------------------------------ */

/** PRNG mulberry32 local (uint32 → [0,1)). Determinista y sin estado global. */
export function lookMulberry32(seed: number): () => number {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash 32 bits con buena avalancha de dos enteros + semilla. */
export function lookHash2(a: number, b: number, seed = 0): number {
  let h = Math.imul((a | 0) ^ 0x27d4eb2d, 0x165667b1);
  h = (h ^ Math.imul((b | 0) + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h = (h ^ Math.imul((seed | 0) + 0x7f4a7c15, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

/** Igual que `lookHash2`, normalizado a [0,1). */
export function lookHash01(a: number, b: number, seed = 0): number {
  return lookHash2(a, b, seed) / 4294967296;
}

/* ------------------------------------------------------------------ */
/* Canvas offscreen y caché LRU                                        */
/* ------------------------------------------------------------------ */

interface TexEntry {
  canvas: HTMLCanvasElement;
  px: number;
}

/** Caché LRU: el Map conserva el orden de inserción (inicio = más antiguo). */
const texCache = new Map<string, TexEntry>();
let texCachePx = 0;

/** ¿Hay DOM para crear canvas offscreen? (false en Node / sondas sin DOM). */
export function hasLookCanvas(): boolean {
  return typeof document !== "undefined" && !!document && typeof document.createElement === "function";
}

/** Crea un canvas offscreen del tamaño pedido; null si no hay DOM o falla. */
function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (!hasLookCanvas()) return null;
  try {
    const cv = document.createElement("canvas");
    if (!cv) return null;
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(h));
    return cv;
  } catch {
    return null;
  }
}

function get2d(cv: HTMLCanvasElement): CanvasRenderingContext2D | null {
  try {
    const c = cv.getContext("2d");
    return c ?? null;
  } catch {
    return null;
  }
}

function cacheGet(key: string): HTMLCanvasElement | null {
  const hit = texCache.get(key);
  if (!hit) return null;
  // Reinsertar al final = entrada más reciente.
  texCache.delete(key);
  texCache.set(key, hit);
  return hit.canvas;
}

function cachePut(key: string, canvas: HTMLCanvasElement): HTMLCanvasElement {
  const px = Math.max(1, (canvas.width | 0) * (canvas.height | 0));
  const prev = texCache.get(key);
  if (prev) {
    texCachePx -= prev.px;
    texCache.delete(key);
  }
  texCache.set(key, { canvas, px });
  texCachePx += px;
  // Desaloja las entradas más antiguas hasta cumplir ambos topes (nunca deja
  // la caché vacía: la textura recién creada siempre sobrevive).
  while (texCache.size > 1 && (texCache.size > LOOK_TEX_CACHE_MAX || texCachePx > LOOK_TEX_PIXEL_BUDGET)) {
    const first = texCache.keys().next();
    if (first.done) break;
    const old = texCache.get(first.value);
    if (old) texCachePx -= old.px;
    texCache.delete(first.value);
  }
  return canvas;
}

/** Vacía la caché de texturas (sondas o liberar memoria). */
export function clearLookTexCache(): void {
  texCache.clear();
  texCachePx = 0;
}

/** Entradas vivas en la caché (diagnóstico / sondas). */
export function lookTexCacheSize(): number {
  return texCache.size;
}

/* ------------------------------------------------------------------ */
/* Utilidades internas                                                 */
/* ------------------------------------------------------------------ */

function normSeed(seed: number | undefined): number {
  const n = typeof seed === "number" && Number.isFinite(seed) ? Math.floor(seed) : 0;
  return n >>> 0;
}

function normDim(v: number): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : 0;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? (v <= 0 ? 0 : v >= 1 ? 1 : v) : 0;
}

function normRgb(rgb: LookRgb): [number, number, number] {
  return [clampByte(rgb[0]), clampByte(rgb[1]), clampByte(rgb[2])];
}

function rgbaStr(rgb: LookRgb, a: number): string {
  const aq = clamp01(a);
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Number(aq.toFixed(4))})`;
}

/* ------------------------------------------------------------------ */
/* Lino                                                                */
/* ------------------------------------------------------------------ */

/**
 * Tile de tejido de lino 256×256: trama plana de hebras que se cruzan en
 * celosía (urdimbre y trama alternan quién cruza por encima). La luminancia
 * media es alta (~0.82; crestas ~1.0 y surcos ~0.75) para poder dibujarlo en
 * `multiply` o `soft-light` a alfa bajo (0.18–0.30) sin oscurecer la escena.
 * `variant` 0 = hebra fina (paso 4 px), 1 = hebra gruesa (paso 8 px). `seed`
 * varía el grano por hebra y el tinte cálido.
 */
export function getLinenTile(seed = 1, variant = 0): HTMLCanvasElement | null {
  const s = normSeed(seed);
  const v = Math.abs(variant | 0) % 2;
  const key = `linen:${LOOK_LINEN_SIZE}:${s}:${v}`;
  const hit = cacheGet(key);
  if (hit) return hit;
  const cv = buildLinen(s, v);
  return cv ? cachePut(key, cv) : null;
}

function buildLinen(seed: number, variant: number): HTMLCanvasElement | null {
  const size = LOOK_LINEN_SIZE;
  const pitch = variant === 0 ? 4 : 8;
  const cv = makeCanvas(size, size);
  if (!cv) return null;
  const c2d = get2d(cv);
  if (!c2d || typeof c2d.createImageData !== "function" || typeof c2d.putImageData !== "function") return null;
  try {
    const img = c2d.createImageData(size, size);
    const d = img.data;
    const threads = size / pitch;
    // Variación fija por hebra (urdimbre = columnas, trama = filas).
    const warpVar = new Float32Array(threads);
    const weftVar = new Float32Array(threads);
    for (let i = 0; i < threads; i++) {
      warpVar[i] = (lookHash01(i, 11, (seed ^ 0x51a7) >>> 0) - 0.5) * 10;
      weftVar[i] = (lookHash01(i, 29, (seed ^ 0x51a7) >>> 0) - 0.5) * 10;
    }
    const rnd = lookMulberry32(lookHash2(seed, variant, 0x1e11));
    // Tinte cálido del tejido (la textura multiplica: R algo alto, B menor).
    const warmR = 2 + Math.round(lookHash01(seed, 3, 0x77) * 4);
    const warmB = 5 + Math.round(lookHash01(seed, 5, 0x77) * 4);
    for (let y = 0; y < size; y++) {
      const cy = Math.floor(y / pitch);
      const fy = (y % pitch + 0.5) / pitch - 0.5;
      const ty = Math.cos(fy * Math.PI);
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / pitch);
        const fx = (x % pitch + 0.5) / pitch - 0.5;
        const tx = Math.cos(fx * Math.PI);
        const warpOver = ((cx + cy) & 1) === 0;
        // Relieve: la hebra que cruza por encima abomba en su centro; la que
        // pasa por debajo deja una sombra tenue en los bordes de la celda.
        const v = warpOver ? tx * (0.72 + 0.28 * ty) : ty * (0.72 + 0.28 * tx);
        const threadVar = warpOver ? warpVar[cx] : weftVar[cy];
        const noise = (rnd() - 0.5) * 7;
        const lum = 176 + 78 * v + threadVar + noise;
        const i = (y * size + x) * 4;
        d[i] = clampByte(lum + warmR);
        d[i + 1] = clampByte(lum);
        d[i + 2] = clampByte(lum - warmB);
        d[i + 3] = 255;
      }
    }
    c2d.putImageData(img, 0, 0);
  } catch {
    return null;
  }
  return cv;
}

/* ------------------------------------------------------------------ */
/* Grano de película                                                   */
/* ------------------------------------------------------------------ */

/**
 * Tile de grano de película 256×256: ruido gris centrado en 0.5 (para
 * `overlay`) con alfa variable 0.80–1.00. La fuerza se regula con
 * `globalAlpha` al dibujarlo (0.08–0.22). `variant` rota entre
 * `LOOK_GRAIN_VARIANTS`; `cell` agrupa el ruido en bloques de `cell`×`cell`
 * px físicos (2 = grano grueso de cine mudo; debe dividir 256).
 */
export function getGrainTile(seed: number, variant = 0, cell = 1): HTMLCanvasElement | null {
  const s = normSeed(seed);
  const v = Math.abs(variant | 0) % LOOK_GRAIN_VARIANTS;
  const c = Math.max(1, Math.min(4, typeof cell === "number" && Number.isFinite(cell) ? Math.floor(cell) : 1));
  const block = LOOK_GRAIN_SIZE % c === 0 ? c : 1;
  const key = `grain:${LOOK_GRAIN_SIZE}:${block}:${s}:${v}`;
  const hit = cacheGet(key);
  if (hit) return hit;
  const cv = buildGrain(s, v, block);
  return cv ? cachePut(key, cv) : null;
}

function buildGrain(seed: number, variant: number, block: number): HTMLCanvasElement | null {
  const size = LOOK_GRAIN_SIZE;
  const cv = makeCanvas(size, size);
  if (!cv) return null;
  const c2d = get2d(cv);
  if (!c2d || typeof c2d.createImageData !== "function" || typeof c2d.putImageData !== "function") return null;
  try {
    const img = c2d.createImageData(size, size);
    const d = img.data;
    const rnd = lookMulberry32(lookHash2(seed, variant, (0x9a17 ^ (block << 8)) >>> 0));
    const cells = size / block;
    for (let by = 0; by < cells; by++) {
      for (let bx = 0; bx < cells; bx++) {
        const u1 = rnd();
        const u2 = rnd();
        const u3 = rnd();
        // Triangular centrada en 0 y saturada en ±1: más contraste que una
        // uniforme y sin valores imposibles.
        let dev = (u1 + u2 - 1) * 1.35;
        dev = dev < -1 ? -1 : dev > 1 ? 1 : dev;
        const g = Math.round(127.5 + dev * 127.5);
        const a = Math.round((0.8 + 0.2 * u3) * 255);
        for (let yy = 0; yy < block; yy++) {
          let i = ((by * block + yy) * size + bx * block) * 4;
          for (let xx = 0; xx < block; xx++) {
            d[i] = g;
            d[i + 1] = g;
            d[i + 2] = g;
            d[i + 3] = a;
            i += 4;
          }
        }
      }
    }
    c2d.putImageData(img, 0, 0);
  } catch {
    return null;
  }
  return cv;
}

/* ------------------------------------------------------------------ */
/* Viñeta radial                                                       */
/* ------------------------------------------------------------------ */

/**
 * Viñeta radial elíptica cacheada por tamaño (px físicos), color y fuerza.
 * El canvas es transparente en el centro y llega a `rgb` con alfa `strength`
 * en las esquinas (elipse en espacio unitario: respeta cualquier relación de
 * aspecto). Se dibuja en `multiply` (oscurece/tiñe esquinas) o `source-over`
 * (velo). `strength` 0..1; si es ~0 devuelve null.
 */
export function getVignetteTex(width: number, height: number, rgb: LookRgb, strength: number): HTMLCanvasElement | null {
  const w = normDim(width);
  const h = normDim(height);
  if (w < 1 || h < 1 || w > LOOK_TEX_MAX_SIDE || h > LOOK_TEX_MAX_SIDE) return null;
  if (!rgb) return null;
  const st = Math.round(clamp01(strength) * 1000) / 1000;
  if (st <= 0.001) return null;
  const [r, g, b] = normRgb(rgb);
  const key = `vig:${w}x${h}:${r},${g},${b}:${st}`;
  const hit = cacheGet(key);
  if (hit) return hit;
  const cv = buildVignette(w, h, r, g, b, st);
  return cv ? cachePut(key, cv) : null;
}

function buildVignette(w: number, h: number, r: number, g: number, b: number, strength: number): HTMLCanvasElement | null {
  const cv = makeCanvas(w, h);
  if (!cv) return null;
  const c2d = get2d(cv);
  if (!c2d) return null;
  try {
    const col = `${r},${g},${b}`;
    // Espacio unitario: el gradiente circular escalado por (w,h) da una
    // viñeta elíptica; radio 0.72 alcanza las esquinas (distancia 0.707).
    c2d.save();
    c2d.translate(w / 2, h / 2);
    c2d.scale(w, h);
    const grad = c2d.createRadialGradient(0, 0, 0, 0, 0, 0.72);
    grad.addColorStop(0, `rgba(${col},0)`);
    grad.addColorStop(0.4, `rgba(${col},0)`);
    grad.addColorStop(0.66, `rgba(${col},${(strength * 0.18).toFixed(4)})`);
    grad.addColorStop(0.85, `rgba(${col},${(strength * 0.58).toFixed(4)})`);
    grad.addColorStop(1, `rgba(${col},${strength.toFixed(4)})`);
    c2d.fillStyle = grad;
    c2d.fillRect(-0.5, -0.5, 1, 1);
    c2d.restore();
  } catch {
    return null;
  }
  return cv;
}

/* ------------------------------------------------------------------ */
/* Scanlines CRT                                                       */
/* ------------------------------------------------------------------ */

/**
 * Tile de scanlines CRT: `periodPx` filas físicas por ciclo con una línea
 * oscura nítida (alfa 1), una fila de fuga tenue y el resto limpio. Se repite
 * como patrón en `multiply` (negro ⇒ solo oscurece) con `globalAlpha`
 * 0.28–0.38. `periodPx` se acota a 2..12.
 */
export function getScanlineTile(periodPx: number, seed = 0): HTMLCanvasElement | null {
  const p = typeof periodPx === "number" && Number.isFinite(periodPx) ? Math.round(periodPx) : 3;
  const period = Math.max(2, Math.min(12, p));
  const s = normSeed(seed);
  const key = `scan:${period}:${s}`;
  const hit = cacheGet(key);
  if (hit) return hit;
  const cv = buildScanlines(period, s);
  return cv ? cachePut(key, cv) : null;
}

function buildScanlines(period: number, seed: number): HTMLCanvasElement | null {
  const w = 4;
  const cv = makeCanvas(w, period);
  if (!cv) return null;
  const c2d = get2d(cv);
  if (!c2d || typeof c2d.createImageData !== "function" || typeof c2d.putImageData !== "function") return null;
  try {
    const img = c2d.createImageData(w, period);
    const d = img.data;
    // Fila 0 = línea de barrido oscura; fila 1 = fuga; resto = hueco limpio.
    const ghost = period >= 3 ? 0.24 + 0.12 * lookHash01(seed, 7, 0x5ca7) : 0;
    for (let y = 0; y < period; y++) {
      const a = y === 0 ? 1 : y === 1 ? ghost : 0;
      const ab = Math.round(a * 255);
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
        d[i + 3] = ab;
      }
    }
    c2d.putImageData(img, 0, 0);
  } catch {
    return null;
  }
  return cv;
}

/* ------------------------------------------------------------------ */
/* Manchas / veladuras de cuadro antiguo                               */
/* ------------------------------------------------------------------ */

/**
 * Textura de manchas y veladuras de barniz viejo a tamaño de pantalla.
 * Transparente en su mayor parte: nubes cálidas generadas a baja resolución
 * (gradientes radiales escalados con suavizado), cercos de humedad y motas
 * de foxing nítidas a resolución completa. Pensada para `multiply` suave.
 */
export function getBlotchTex(width: number, height: number, seed: number): HTMLCanvasElement | null {
  const w = normDim(width);
  const h = normDim(height);
  if (w < 1 || h < 1 || w > LOOK_TEX_MAX_SIDE || h > LOOK_TEX_MAX_SIDE) return null;
  const s = normSeed(seed);
  const key = `blotch:${w}x${h}:${s}`;
  const hit = cacheGet(key);
  if (hit) return hit;
  const cv = buildBlotch(w, h, s);
  return cv ? cachePut(key, cv) : null;
}

function buildBlotch(w: number, h: number, seed: number): HTMLCanvasElement | null {
  const cv = makeCanvas(w, h);
  if (!cv) return null;
  const c2d = get2d(cv);
  if (!c2d) return null;
  try {
    const rnd = lookMulberry32(lookHash2(seed, 0x71, 0xb107));
    const minDim = Math.min(w, h);

    // 1) Nubes de veladura a baja resolución; se estiran con suavizado.
    const lw = Math.max(12, Math.min(256, Math.round(w / 10)));
    const lh = Math.max(8, Math.min(256, Math.round(h / 10)));
    const low = makeCanvas(lw, lh);
    const lctx = low ? get2d(low) : null;
    if (low && lctx) {
      const m = Math.min(lw, lh);
      const tints: readonly LookRgb[] = [
        [150, 112, 62],
        [118, 84, 46],
        [92, 64, 36],
        [168, 132, 78],
      ];
      const blobs = 18 + Math.floor(rnd() * 7);
      for (let i = 0; i < blobs; i++) {
        const bx = (rnd() * 1.24 - 0.12) * lw;
        const by = (rnd() * 1.24 - 0.12) * lh;
        const r = m * (0.16 + rnd() * 0.36);
        const tint = tints[Math.floor(rnd() * tints.length) % tints.length];
        const a = 0.1 + rnd() * 0.22;
        const g = lctx.createRadialGradient(bx, by, 0, bx, by, r);
        g.addColorStop(0, rgbaStr(tint, a));
        g.addColorStop(0.55, rgbaStr(tint, a * 0.55));
        g.addColorStop(1, rgbaStr(tint, 0));
        lctx.fillStyle = g;
        lctx.fillRect(bx - r, by - r, r * 2, r * 2);
      }
      // 2) Cercos de humedad / aureolas de barniz viejo.
      const rings = 3 + Math.floor(rnd() * 3);
      for (let i = 0; i < rings; i++) {
        const bx = rnd() * lw;
        const by = rnd() * lh;
        const rx = m * (0.14 + rnd() * 0.24);
        const ry = rx * (0.62 + rnd() * 0.5);
        const a = 0.08 + rnd() * 0.12;
        lctx.strokeStyle = rgbaStr([92, 64, 34], a);
        lctx.lineWidth = 0.8 + rnd() * 1.4;
        lctx.beginPath();
        lctx.ellipse(bx, by, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
        lctx.stroke();
      }
      c2d.imageSmoothingEnabled = true;
      c2d.drawImage(low, 0, 0, lw, lh, 0, 0, w, h);
    }

    // 3) Motas de foxing nítidas (papel viejo) a resolución completa.
    const specks = 18 + Math.floor(rnd() * 12);
    for (let i = 0; i < specks; i++) {
      const sx = rnd() * w;
      const sy = rnd() * h;
      const r = Math.max(1.5, minDim * (0.005 + rnd() * 0.011));
      const a = 0.1 + rnd() * 0.16;
      const g = c2d.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, rgbaStr([104, 68, 34], a));
      g.addColorStop(0.6, rgbaStr([120, 84, 44], a * 0.5));
      g.addColorStop(1, rgbaStr([120, 84, 44], 0));
      c2d.fillStyle = g;
      c2d.fillRect(sx - r, sy - r, r * 2, r * 2);
    }
  } catch {
    return null;
  }
  return cv;
}
