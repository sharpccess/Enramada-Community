/**
 * Tropikal Enramada — CODIFICADOR QR PROPIO (puro, sin dependencias, offline).
 *
 * Modo byte (UTF-8), corrección de errores nivel M, versiones 1..10
 * (21×21 .. 57×57 módulos). Incluye patrones localizadores (finder) con
 * separadores, patrones de alineación, patrones de sincronización (timing),
 * módulo oscuro, información de formato (BCH 15,5 + máscara 0x5412),
 * información de versión (BCH 18,6, sólo v≥7), Reed-Solomon en GF(256)
 * (polinomio 0x11D), intercalado de bloques, colocación en zigzag, 8 máscaras
 * con evaluación de penalización estándar y salida SVG/data URL autónoma.
 *
 * Límite honesto: el nivel M y la versión máxima 10 admiten 213 bytes UTF-8
 * (p. ej. una URL larga); si el texto no cabe, `encodeQr` devuelve `null`.
 * No se usa ECI: el texto se codifica como UTF-8 crudo (los lectores modernos
 * lo detectan; los antiguos pueden mostrar mal acentos).
 */

export interface QrMatrix {
  version: number;
  size: number;
  /** Máscara elegida (0..7). */
  mask: number;
  /** `modules[y][x]` — true = módulo oscuro. */
  modules: boolean[][];
}

export interface QrRenderOptions {
  /** Color de módulos oscuros (#rrggbb; por defecto #000000). */
  fg?: string;
  /** Color de fondo (#rrggbb; por defecto #ffffff). */
  bg?: string;
  /** Zona silenciosa en módulos (0..8; por defecto 4). */
  margin?: number;
}

export const QR_MAX_VERSION = 10;
export const QR_MAX_MASK = 7;
export const QR_DEFAULT_MARGIN = 4;

/** Codewords de datos del nivel M por versión (índice 0 sin usar). */
const DATA_CODEWORDS_M: readonly number[] = [0, 16, 28, 44, 64, 86, 108, 124, 154, 182, 216];
/** Estructura de bloques del nivel M: ECC por bloque y grupos [nº bloques, datos]. */
const BLOCKS_M: Readonly<Record<number, { ec: number; groups: ReadonlyArray<readonly [number, number]> }>> = {
  1: { ec: 10, groups: [[1, 16]] },
  2: { ec: 16, groups: [[1, 28]] },
  3: { ec: 26, groups: [[1, 44]] },
  4: { ec: 18, groups: [[2, 32]] },
  5: { ec: 24, groups: [[2, 43]] },
  6: { ec: 16, groups: [[4, 27]] },
  7: { ec: 18, groups: [[4, 31]] },
  8: { ec: 22, groups: [[2, 38], [2, 39]] },
  9: { ec: 22, groups: [[3, 36], [2, 37]] },
  10: { ec: 26, groups: [[4, 43], [1, 44]] },
};
/** Centros de los patrones de alineación por versión (tabla estándar). */
const ALIGN_POSITIONS: Readonly<Record<number, readonly number[]>> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

/** Capacidad en bytes del modo byte para una versión (nivel M). */
export function qrByteCapacity(version: number): number {
  const v = Math.max(1, Math.min(QR_MAX_VERSION, Math.floor(version)));
  const bits = DATA_CODEWORDS_M[v] * 8 - (v <= 9 ? 12 : 20);
  return Math.floor(bits / 8);
}

/** Bytes UTF-8 de un texto (sin TextEncoder; soporta pares subrogados). */
export function utf8Bytes(text: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let cp = text.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff) {
      const lo = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (lo >= 0xdc00 && lo <= 0xdfff) {
        cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00);
        i++;
      } else {
        cp = 0xfffd;
      }
    } else if (cp >= 0xdc00 && cp <= 0xdfff) {
      cp = 0xfffd;
    }
    if (cp <= 0x7f) out.push(cp);
    else if (cp <= 0x7ff) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp <= 0xffff) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return out;
}

/* ------------------------------- GF(256) ------------------------------- */

const GF_EXP: number[] = new Array(512);
const GF_LOG: number[] = new Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  GF_LOG[0] = 0;
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/** Polinomio generador de Reed-Solomon de grado `degree` (coeficientes de mayor a menor). */
function rsGeneratorPoly(degree: number): number[] {
  let poly: number[] = [1];
  for (let i = 0; i < degree; i++) {
    const next: number[] = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

/** Codewords de corrección (resto de data·x^n módulo el generador). */
function rsRemainder(data: readonly number[], degree: number): number[] {
  const gen = rsGeneratorPoly(degree);
  const rem: number[] = new Array(degree).fill(0);
  for (const b of data) {
    const factor = b ^ rem[0];
    rem.shift();
    rem.push(0);
    for (let i = 0; i < degree; i++) rem[i] ^= gfMul(gen[i + 1], factor);
  }
  return rem;
}

/* --------------------------- Codewords y bloques --------------------------- */

/** Construye los codewords finales (datos + ECC) intercalados para `version`. */
function buildCodewords(bytes: readonly number[], version: number): number[] {
  const capacityBits = DATA_CODEWORDS_M[version] * 8;
  const bits: number[] = [];
  const push = (val: number, len: number): void => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  push(0b0100, 4); // modo byte
  push(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) push(b, 8);
  for (let i = 0; i < 4 && bits.length < capacityBits; i++) bits.push(0); // terminador
  while (bits.length % 8 !== 0 && bits.length < capacityBits) bits.push(0);
  let pad = 0xec;
  while (bits.length < capacityBits) {
    push(pad, 8);
    pad = pad === 0xec ? 0x11 : 0xec;
  }
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    data.push(v);
  }
  const spec = BLOCKS_M[version];
  const blocks: Array<{ data: number[]; ecc: number[] }> = [];
  let offset = 0;
  for (const [count, len] of spec.groups) {
    for (let k = 0; k < count; k++) {
      const d = data.slice(offset, offset + len);
      offset += len;
      blocks.push({ data: d, ecc: rsRemainder(d, spec.ec) });
    }
  }
  const out: number[] = [];
  const maxData = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxData; i++) {
    for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  }
  for (let i = 0; i < spec.ec; i++) {
    for (const b of blocks) out.push(b.ecc[i]);
  }
  return out;
}

/* --------------------------- Matriz QR --------------------------- */

/** Información de formato (15 bits) para nivel M y máscara `mask`. */
export function qrFormatBits(mask: number): number {
  const data = (0b00 << 3) | (mask & 0x7); // nivel M = 00
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

/** Información de versión (18 bits) para versiones ≥ 7 (BCH 18,6, generador 0x1F25). */
export function qrVersionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

function writeFormatBits(modules: boolean[][], size: number, mask: number): void {
  const bits = qrFormatBits(mask);
  const bit = (i: number): boolean => ((bits >>> i) & 1) === 1;
  const set = (row: number, col: number, dark: boolean): void => {
    modules[row][col] = dark;
  };
  for (let i = 0; i <= 5; i++) set(i, 8, bit(i));
  set(7, 8, bit(6));
  set(8, 8, bit(7));
  set(8, 7, bit(8));
  for (let i = 9; i < 15; i++) set(8, 14 - i, bit(i));
  for (let i = 0; i < 8; i++) set(8, size - 1 - i, bit(i));
  for (let i = 8; i < 15; i++) set(size - 15 + i, 8, bit(i));
  set(size - 8, 8, true); // módulo oscuro
}

function maskBit(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

const FINDER_A = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
const FINDER_B = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];

function penaltyScore(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;
  const matches = (get: (i: number) => boolean, start: number, pat: number[]): boolean => {
    for (let k = 0; k < 11; k++) if ((get(start + k) ? 1 : 0) !== pat[k]) return false;
    return true;
  };
  for (let y = 0; y < size; y++) {
    let run = 1;
    for (let x = 1; x < size; x++) {
      if (modules[y][x] === modules[y][x - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
    for (let x = 0; x + 10 < size; x++) {
      const get = (i: number): boolean => modules[y][x + i];
      if (matches(get, 0, FINDER_A) || matches(get, 0, FINDER_B)) score += 40;
    }
  }
  for (let x = 0; x < size; x++) {
    let run = 1;
    for (let y = 1; y < size; y++) {
      if (modules[y][x] === modules[y - 1][x]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
    for (let y = 0; y + 10 < size; y++) {
      const get = (i: number): boolean => modules[y + i][x];
      if (matches(get, 0, FINDER_A) || matches(get, 0, FINDER_B)) score += 40;
    }
  }
  let dark = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y][x]) dark++;
      if (x + 1 < size && y + 1 < size) {
        const c = modules[y][x];
        if (modules[y][x + 1] === c && modules[y + 1][x] === c && modules[y + 1][x + 1] === c) score += 3;
      }
    }
  }
  const total = size * size;
  score += Math.floor(Math.abs((dark * 100) / total - 50) / 5) * 10;
  return score;
}

interface BaseMatrix {
  size: number;
  modules: boolean[][];
  isFn: boolean[][];
}

function buildBaseMatrix(version: number, codewords: readonly number[]): BaseMatrix {
  const size = version * 4 + 17;
  const modules: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const isFn: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const setFn = (row: number, col: number, dark: boolean): void => {
    if (row < 0 || col < 0 || row >= size || col >= size) return;
    modules[row][col] = dark;
    isFn[row][col] = true;
  };
  /* Localizadores 7×7 + separadores (anillo blanco de 1 módulo alrededor). */
  const finders: Array<[number, number]> = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  for (const [fr, fc] of finders) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = fr + dr;
        const c = fc + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inCore = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inCore && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r, c, dark);
      }
    }
  }
  /* Patrones de sincronización (fila 6 y columna 6). */
  for (let i = 8; i <= size - 9; i++) {
    const dark = i % 2 === 0;
    setFn(6, i, dark);
    setFn(i, 6, dark);
  }
  /* Patrones de alineación (se omiten los que pisan un localizador). */
  const centers = ALIGN_POSITIONS[version] ?? [];
  for (const rowC of centers) {
    for (const colC of centers) {
      const onFinder = (rowC === 6 && colC === 6) || (rowC === 6 && colC === size - 7) || (rowC === size - 7 && colC === 6);
      if (onFinder) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) setFn(rowC + dr, colC + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }
    }
  }
  /* Información de formato provisional (máscara 0): reserva sus celdas. */
  writeFormatBits(modules, size, 0);
  /* Marca las celdas de formato como función. */
  for (let i = 0; i <= 5; i++) isFn[i][8] = true;
  isFn[7][8] = true;
  isFn[8][8] = true;
  isFn[8][7] = true;
  for (let i = 9; i < 15; i++) isFn[8][14 - i] = true;
  for (let i = 0; i < 8; i++) isFn[8][size - 1 - i] = true;
  for (let i = 8; i < 15; i++) isFn[size - 15 + i][8] = true;
  isFn[size - 8][8] = true;
  /* Información de versión (v ≥ 7). */
  if (version >= 7) {
    const bits = qrVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFn(b, a, bit);
      setFn(a, b, bit);
    }
  }
  /* Colocación de datos en zigzag (2 columnas a la vez, saltando la columna 6). */
  const bits: boolean[] = [];
  for (const cw of codewords) for (let i = 7; i >= 0; i--) bits.push(((cw >>> i) & 1) === 1);
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFn[y][x]) {
          modules[y][x] = bitIndex < bits.length ? bits[bitIndex] : false;
          bitIndex++;
        }
      }
    }
  }
  return { size, modules, isFn };
}

/**
 * Codifica `text` (modo byte UTF-8, nivel M) y devuelve la matriz QR con la
 * máscara óptima. `null` si el texto no cabe en la versión 10 (213 bytes).
 */
export function encodeQr(text: string): QrMatrix | null {
  const bytes = utf8Bytes(String(text ?? ""));
  let version = 1;
  while (version <= QR_MAX_VERSION && bytes.length > qrByteCapacity(version)) version++;
  if (version > QR_MAX_VERSION) return null;
  const codewords = buildCodewords(bytes, version);
  const base = buildBaseMatrix(version, codewords);
  const { size } = base;
  let best: boolean[][] | null = null;
  let bestMask = 0;
  let bestPenalty = Infinity;
  for (let mask = 0; mask <= QR_MAX_MASK; mask++) {
    const mod: boolean[][] = base.modules.map((row) => row.slice());
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!base.isFn[y][x] && maskBit(mask, x, y)) mod[y][x] = !mod[y][x];
      }
    }
    writeFormatBits(mod, size, mask);
    const p = penaltyScore(mod);
    if (p < bestPenalty) {
      bestPenalty = p;
      best = mod;
      bestMask = mask;
    }
  }
  if (!best) return null;
  return { version, size, mask: bestMask, modules: best };
}

/* --------------------------- SVG / data URL --------------------------- */

function cleanQrHex(raw: unknown, fallback: string): string {
  return typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : fallback;
}

function cleanQrMargin(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return QR_DEFAULT_MARGIN;
  return Math.max(0, Math.min(8, Math.round(raw)));
}

/** Path SVG (un subcamino por tramo horizontal de módulos oscuros). */
export function qrPathData(matrix: QrMatrix, margin = 0): string {
  const m = Math.max(0, Math.min(8, Math.round(margin)));
  const parts: string[] = [];
  for (let y = 0; y < matrix.size; y++) {
    let x = 0;
    while (x < matrix.size) {
      if (!matrix.modules[y][x]) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < matrix.size && matrix.modules[y][x + run]) run++;
      parts.push(`M${x + m} ${y + m}h${run}v1h-${run}z`);
      x += run;
    }
  }
  return parts.join("");
}

/** SVG autónomo del QR (cadena completa `<svg>`); null si el texto no cabe. */
export function qrSvg(text: string, opts: QrRenderOptions = {}): string | null {
  const matrix = encodeQr(text);
  if (!matrix) return null;
  const margin = cleanQrMargin(opts.margin);
  const fg = cleanQrHex(opts.fg, "#000000");
  const bg = cleanQrHex(opts.bg, "#ffffff");
  const dim = matrix.size + margin * 2;
  const path = qrPathData(matrix, margin);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${dim * 8}" height="${dim * 8}" shape-rendering="crispEdges" role="img">` +
    `<rect width="${dim}" height="${dim}" fill="${bg}"/>` +
    `<path d="${path}" fill="${fg}"/>` +
    `</svg>`
  );
}

/** Data URL `data:image/svg+xml;charset=utf-8,…` del QR; "" si el texto no cabe. */
export function qrDataUrl(text: string, opts: QrRenderOptions = {}): string {
  const svg = qrSvg(text, opts);
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : "";
}


/* ------------------------- PNG local para nodos ------------------------- */

export interface QrPngResult {
  /** Data URL `data:image/png;base64,…` (PNG cuadrado, alta legibilidad). */
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Convierte el QR en PNG raster local (canvas, sin red ni servicios externos).
 * Escala entera por módulo para que los bordes queden nítidos; `px` es el lado
 * mínimo orientativo (por defecto 512). Devuelve null si el texto no cabe o no
 * hay canvas disponible.
 */
export function qrPng(text: string, opts: QrRenderOptions & { px?: number } = {}): QrPngResult | null {
  if (typeof document === "undefined") return null;
  let canvas: HTMLCanvasElement;
  try {
    canvas = document.createElement("canvas");
  } catch {
    return null;
  }
  const matrix = encodeQr(String(text ?? ""));
  if (!matrix) return null;
  const margin = cleanQrMargin(opts.margin);
  const fg = cleanQrHex(opts.fg, "#000000");
  const bg = cleanQrHex(opts.bg, "#ffffff");
  const modules = matrix.size + margin * 2;
  const want = typeof opts.px === "number" && Number.isFinite(opts.px) ? Math.max(160, Math.min(2048, Math.round(opts.px))) : 512;
  const scale = Math.max(1, Math.floor(want / modules));
  const dim = modules * scale;
  canvas.width = dim;
  canvas.height = dim;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, dim, dim);
  ctx.fillStyle = fg;
  for (let y = 0; y < matrix.size; y++) {
    const row = matrix.modules[y];
    let x = 0;
    while (x < matrix.size) {
      if (!row[x]) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < matrix.size && row[x + run]) run++;
      ctx.fillRect((x + margin) * scale, (y + margin) * scale, run * scale, scale);
      x += run;
    }
  }
  try {
    const dataUrl = canvas.toDataURL("image/png");
    if (!dataUrl.startsWith("data:image/png;base64,")) return null;
    return { dataUrl, width: dim, height: dim };
  } catch {
    return null;
  }
}

/** Data URL PNG del QR ("" si el texto no cabe o no hay canvas). */
export function qrPngDataUrl(text: string, opts: QrRenderOptions & { px?: number } = {}): string {
  return qrPng(text, opts)?.dataUrl ?? "";
}
