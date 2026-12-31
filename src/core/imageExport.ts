/**
 * Tropikal Enramada — EXPORTACIÓN DE IMAGEN DEL MAPA (opciones puras).
 *
 * Módulo sin dependencias (ni DOM ni React): lo comparten el diálogo
 * `ImageExportDialog`, el cableado de App y las sondas. Define el contrato de
 * `ImageExportOptions` (formato, zoom, calidad y fondo), el saneado tolerante
 * de valores, el cálculo determinista de dimensiones con topes de memoria y la
 * estimación de peso para mostrar «≈ X MB».
 *
 * Topes de memoria (documentados):
 *   - Lado mayor: `IMAGE_EXPORT_MAX_DIM` = 8192 px por defecto; `maxDim`
 *     configurable por llamada, acotado a 2..8192.
 *   - Píxeles totales: `IMAGE_EXPORT_MAX_PIXELS` = 40 000 000 (~40 MP).
 *   - Escala pedida: 0.5×..4× (`IMAGE_EXPORT_SCALES` son los valores de
 *     referencia); si los topes anteriores obligan, la escala EFECTIVA baja
 *     de 0.5× y se devuelve en `imageExportDimensions().scale`.
 * El horneado (`bakeEnramadaPng` con `maxDim: IMAGE_EXPORT_MAX_DIM`) aplica los
 * mismos topes, así que `imageExportDimensions(b.w, b.h, opts.scale, IMAGE_EXPORT_MAX_DIM)`
 * coincide con el tamaño real del archivo.
 *
 * Cableado recomendado (App):
 *   const opts = cleanImageExportOptions(raw);
 *   const dims = imageExportDimensions(bounds.w, bounds.h, opts.scale, IMAGE_EXPORT_MAX_DIM);
 *   const img = bakeEnramadaPng(shifted, bounds.w, bounds.h, {
 *     scale: dims.scale, maxDim: IMAGE_EXPORT_MAX_DIM,
 *     mime: imageExportMime(opts.format), quality: opts.quality, drawBackdrop: opts.backdrop,
 *   });
 */

export type ImageExportFormat = "png" | "jpeg" | "webp";
export type ImageExportMime = "image/png" | "image/jpeg" | "image/webp";
export type ImageExportExtension = "png" | "jpg" | "webp";

export interface ImageExportOptions {
  format: ImageExportFormat;
  /** Nivel de zoom pedido (0.5..4; 1 = 1 px por px del mundo). */
  scale: number;
  /** Calidad 0..1 para JPEG/WebP (0.4..1; 0.92 por defecto). Ignorada en PNG. */
  quality: number;
  /** true = fondo del tema; false = transparente (JPEG siempre true). */
  backdrop: boolean;
}

export interface ImageExportDimensions {
  width: number;
  height: number;
  /** Escala efectiva aplicada (≤ pedida si actuaron los topes de memoria). */
  scale: number;
}

export interface ImageExportFormatInfo {
  id: ImageExportFormat;
  /** Etiqueta visible corta: PNG · JPG · WebP. */
  label: string;
  mime: ImageExportMime;
  extension: ImageExportExtension;
  /** true = sin pérdida (la calidad se ignora). */
  lossless: boolean;
  /** true = admite fondo transparente (JPEG no). */
  supportsTransparency: boolean;
  hintEs: string;
  hintEn: string;
}

export const IMAGE_EXPORT_FORMATS: readonly ImageExportFormatInfo[] = [
  {
    id: "png",
    label: "PNG",
    mime: "image/png",
    extension: "png",
    lossless: true,
    supportsTransparency: true,
    hintEs: "Sin pérdida · con transparencia",
    hintEn: "Lossless · supports transparency",
  },
  {
    id: "jpeg",
    label: "JPG",
    mime: "image/jpeg",
    extension: "jpg",
    lossless: false,
    supportsTransparency: false,
    hintEs: "Ligero · sin transparencia",
    hintEn: "Lightweight · no transparency",
  },
  {
    id: "webp",
    label: "WebP",
    mime: "image/webp",
    extension: "webp",
    lossless: false,
    supportsTransparency: true,
    hintEs: "Ligero y moderno · con transparencia",
    hintEn: "Lightweight and modern · supports transparency",
  },
];

/** Escalas de referencia del zoom (0.5×–4×). */
export const IMAGE_EXPORT_SCALES = [0.5, 1, 1.5, 2, 3, 4] as const;
/** Botones rápidos de zoom del diálogo (1× · 2× · 3× · 4×). */
export const IMAGE_EXPORT_SCALE_PRESETS = [1, 2, 3, 4] as const;

export const IMAGE_EXPORT_MIN_SCALE = 0.5;
export const IMAGE_EXPORT_MAX_SCALE = 4;
export const IMAGE_EXPORT_DEFAULT_SCALE = 2;
export const IMAGE_EXPORT_MIN_QUALITY = 0.4;
export const IMAGE_EXPORT_MAX_QUALITY = 1;
export const IMAGE_EXPORT_DEFAULT_QUALITY = 0.92;
export const IMAGE_EXPORT_DEFAULT_BACKDROP = true;
/** Lado mayor máximo por defecto (y tope duro) de una exportación de imagen. */
export const IMAGE_EXPORT_MAX_DIM = 8192;
/** Lado mayor mínimo aceptado como `maxDim` configurable. */
export const IMAGE_EXPORT_MIN_DIM = 2;
/** Tope de píxeles totales (~40 MP) para no reventar memoria. */
export const IMAGE_EXPORT_MAX_PIXELS = 40_000_000;

/** Opciones por defecto: PNG · 2× · calidad 0.92 · con fondo del tema. */
export const IMAGE_EXPORT_DEFAULT_OPTIONS: Readonly<ImageExportOptions> = Object.freeze({
  format: "png",
  scale: IMAGE_EXPORT_DEFAULT_SCALE,
  quality: IMAGE_EXPORT_DEFAULT_QUALITY,
  backdrop: IMAGE_EXPORT_DEFAULT_BACKDROP,
});

/** Número finito a partir de número o cadena numérica; resto → undefined. */
function numOf(raw: unknown): number | undefined {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : undefined;
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** true si el valor es un formato de exportación válido ("png" | "jpeg" | "webp"). */
export function isImageExportFormat(value: unknown): value is ImageExportFormat {
  return value === "png" || value === "jpeg" || value === "webp";
}

/** Normaliza formato; acepta el alias "jpg" → "jpeg"; basura/ausente → "png". */
function normalizeFormat(raw: unknown): ImageExportFormat {
  if (isImageExportFormat(raw)) return raw;
  if (raw === "jpg") return "jpeg";
  return "png";
}

/**
 * Saneado tolerante de las opciones de exportación (determinista, nunca lanza):
 * - defaults: `{ format: "png", scale: 2, quality: 0.92, backdrop: true }`
 * - `scale`: finito, acotado a 0.5..4 (redondeo a 2 decimales)
 * - `quality`: finito, acotado a 0.4..1 (redondeo a 2 decimales)
 * - `backdrop`: booleano; en JPEG siempre `true` (no admite transparencia)
 * - formatos desconocidos → "png"; escalas/calidades no numéricas → default.
 */
export function cleanImageExportOptions(raw: unknown): ImageExportOptions {
  const r =
    raw != null && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const format = normalizeFormat(r.format);
  const s = numOf(r.scale);
  const scale =
    s === undefined
      ? IMAGE_EXPORT_DEFAULT_SCALE
      : round2(clamp(s, IMAGE_EXPORT_MIN_SCALE, IMAGE_EXPORT_MAX_SCALE));
  const q = numOf(r.quality);
  const quality =
    q === undefined
      ? IMAGE_EXPORT_DEFAULT_QUALITY
      : round2(clamp(q, IMAGE_EXPORT_MIN_QUALITY, IMAGE_EXPORT_MAX_QUALITY));
  /* JPEG no tiene canal alfa: el fondo del tema es obligatorio. */
  const backdrop =
    format === "jpeg" ? true : typeof r.backdrop === "boolean" ? r.backdrop : IMAGE_EXPORT_DEFAULT_BACKDROP;
  return { format, scale, quality, backdrop };
}

/** MIME de imagen para guardar/exportar según el formato. */
export function imageExportMime(format: ImageExportFormat | string): ImageExportMime {
  const f = normalizeFormat(format);
  if (f === "jpeg") return "image/jpeg";
  if (f === "webp") return "image/webp";
  return "image/png";
}

/** Extensión de archivo (sin punto): "png" | "jpg" | "webp". */
export function imageExportExtension(format: ImageExportFormat | string): ImageExportExtension {
  const f = normalizeFormat(format);
  if (f === "jpeg") return "jpg";
  if (f === "webp") return "webp";
  return "png";
}

/** `maxDim` efectivo: 8192 si falta o es inválido; si no, entero 2..8192. */
export function imageExportMaxDim(maxDim?: number): number {
  if (typeof maxDim === "number" && Number.isFinite(maxDim) && maxDim > 0) {
    return Math.round(clamp(maxDim, IMAGE_EXPORT_MIN_DIM, IMAGE_EXPORT_MAX_DIM));
  }
  return IMAGE_EXPORT_MAX_DIM;
}

/**
 * Dimensiones resultantes (px) para un mapa base `w`×`h` a la escala pedida.
 * - `w`/`h` inválidos → 1600×900 (tamaño de mundo por defecto).
 * - `scale` pedido se acota a 0.5..4 (no finito → 2).
 * - `maxDim` configurable: default 8192, acotado a 2..8192.
 * - Topes: lado mayor ≤ `maxDim` y píxeles totales ≤ 40 MP. Si el redondeo
 *   se pasa por 1 px, se ajusta la escala efectiva (la devuelta).
 * - La escala efectiva puede quedar < 0.5 en mapas gigantes para caber en los
 *   topes; el llamador debe usar `scale` devuelto para hornear.
 */
export function imageExportDimensions(
  w: number,
  h: number,
  scale: number,
  maxDim?: number,
): ImageExportDimensions {
  const baseW = typeof w === "number" && Number.isFinite(w) && w > 0 ? w : 1600;
  const baseH = typeof h === "number" && Number.isFinite(h) && h > 0 ? h : 900;
  const asked = typeof scale === "number" && Number.isFinite(scale) ? scale : NaN;
  const req = Number.isFinite(asked)
    ? clamp(asked, IMAGE_EXPORT_MIN_SCALE, IMAGE_EXPORT_MAX_SCALE)
    : IMAGE_EXPORT_DEFAULT_SCALE;
  const limit = imageExportMaxDim(maxDim);
  const longest = Math.max(baseW, baseH);
  const area = baseW * baseH;
  const cap = Math.min(limit / longest, Math.sqrt(IMAGE_EXPORT_MAX_PIXELS / area));
  let eff = Math.max(1e-9, Math.min(req, cap));
  let width = Math.max(2, Math.round(baseW * eff));
  let height = Math.max(2, Math.round(baseH * eff));
  /* El redondeo podría pasarse 1 px de los topes: ajusta la escala efectiva. */
  for (let i = 0; i < 6 && (width > limit || height > limit || width * height > IMAGE_EXPORT_MAX_PIXELS); i++) {
    const overDim = Math.max(width / limit, height / limit);
    const overPx = Math.sqrt((width * height) / IMAGE_EXPORT_MAX_PIXELS);
    eff = (eff / Math.max(overDim, overPx)) * 0.999;
    width = Math.max(2, Math.round(baseW * eff));
    height = Math.max(2, Math.round(baseH * eff));
  }
  return { width, height, scale: eff };
}

/**
 * Estimación determinista del peso del archivo (bytes) para mostrar «≈ X MB».
 * Heurística de bytes por píxel (sin DOM):
 *   - PNG (sin pérdida): 0.75 B/px (gradientes, grano y texto comprimen poco).
 *   - JPEG: 0.02 + 0.22·q² B/px (a q = 0.92 ≈ 0.21 B/px).
 *   - WebP con pérdida: 0.015 + 0.15·q² B/px (≈ 70 % del JPEG).
 * Basura/ausente → formato png, calidad 0.92; área ≤ 0 → 0 bytes.
 * La calidad no afecta a PNG; cuanto menor es q, menos pesa JPEG/WebP.
 */
export function estimateImageBytes(
  width: number,
  height: number,
  format: ImageExportFormat,
  quality: number,
): number {
  const w = typeof width === "number" && Number.isFinite(width) && width > 0 ? width : 0;
  const h = typeof height === "number" && Number.isFinite(height) && height > 0 ? height : 0;
  const area = Math.round(w * h);
  if (area <= 0) return 0;
  const f = normalizeFormat(format);
  const q = clamp(
    numOf(quality) ?? IMAGE_EXPORT_DEFAULT_QUALITY,
    IMAGE_EXPORT_MIN_QUALITY,
    IMAGE_EXPORT_MAX_QUALITY,
  );
  let bpp: number;
  if (f === "png") bpp = 0.75;
  else if (f === "jpeg") bpp = 0.02 + 0.22 * q * q;
  else bpp = 0.015 + 0.15 * q * q;
  return Math.max(1, Math.round(area * bpp));
}
