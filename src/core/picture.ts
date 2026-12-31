/**
 * Tropikal Enramada — ítem-imagen (nodo hijo con foto): modelo PURO.
 *
 * Un nodo con `picture` se dibuja como tarjeta con miniatura (≈220 px) y
 * título/leyenda opcional; participa en el layout, nexos, numeración,
 * Presentar y exportaciones como cualquier otro hijo.
 */
export const ENRAMADA_PICTURE_MAX_CHARS = 2_400_000;
export const ENRAMADA_PICTURE_MIN_CHARS = 64;
export const ENRAMADA_PICTURE_MAX_DIM = 12000;
export const ENRAMADA_PICTURE_MAX_NAME = 120;
export const ENRAMADA_PICTURE_MIN_BOX_HEIGHT = 72;

/** Tamaño base de la miniatura (sin contar título ni overrides de caja). */
export const PICTURE_THUMB_MAX_W = 204;
export const PICTURE_THUMB_MAX_H = 168;
export const PICTURE_THUMB_PAD = 8;
export const PICTURE_CAPTION_H = 34;

/** Raíz-imagen (imagen central protagonista): ancho MÁXIMO de la imagen según `size`. */
export const PICTURE_ROOT_MAX_W_S = 200;
export const PICTURE_ROOT_MAX_W_M = 240;
export const PICTURE_ROOT_MAX_W_L = 280;
/** Marco de la raíz-imagen y banda de título (leyenda) bajo la imagen. */
export const PICTURE_ROOT_PAD = 12;
export const PICTURE_ROOT_CAPTION_H = 44;
/** Proporción admitida de la imagen central (cover en render); fuera de rango se acota. */
export const PICTURE_ROOT_MIN_ASPECT = 0.7;
export const PICTURE_ROOT_MAX_ASPECT = 1.9;
/** Altura máxima de la imagen central en vertical, relativa a su ancho máximo. */
export const PICTURE_ROOT_PORTRAIT_H_FACTOR = 1.2;

export type EnramadaPictureSize = "s" | "m" | "l";
export const ENRAMADA_PICTURE_SIZES: readonly EnramadaPictureSize[] = ["s", "m", "l"] as const;
/** Tamaño que usa la raíz-imagen cuando `picture.size` falta (automático/medio). */
export const ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE: EnramadaPictureSize = "m";

/** Sanea el tamaño de la raíz-imagen: sólo "s" | "m" | "l"; otra cosa → undefined. */
export function cleanEnramadaPictureSize(raw: unknown): EnramadaPictureSize | undefined {
  return raw === "s" || raw === "m" || raw === "l" ? raw : undefined;
}

/** Ancho máximo (px) de la imagen central de la raíz para un `size` (ausente/basura = m). */
export function rootPictureMaxWidth(size?: unknown): number {
  const s = cleanEnramadaPictureSize(size) ?? ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE;
  return s === "s" ? PICTURE_ROOT_MAX_W_S : s === "l" ? PICTURE_ROOT_MAX_W_L : PICTURE_ROOT_MAX_W_M;
}

const PICTURE_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

export interface EnramadaPicture {
  /** Data URL `data:image/(png|jpeg|jpg|webp|gif);base64,…` (≤ 2.4 M chars). */
  src: string;
  /** Dimensiones intrínsecas (px) para la proporción de la miniatura. */
  w: number;
  h: number;
  /** Nombre de archivo o etiqueta accesible (≤ 120). */
  name?: string;
  /** Tamaño de la raíz-imagen: "s" ≈200 · "m" ≈240 · "l" ≈280 px de ancho máximo;
   *  ausente = automático (m). Sólo aplica a la raíz; en hijos la miniatura es fija. */
  size?: EnramadaPictureSize;
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export function cleanEnramadaPictureName(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const parts = raw.split(/[\\/]/);
  const last = parts[parts.length - 1] ?? "";
  const s = last
    .replace(/[\u0000-\u001f\u007f]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ENRAMADA_PICTURE_MAX_NAME)
    .trim();
  return s || undefined;
}

/** Sanea una imagen de ítem: data URL raster válida dentro del tope + tamaño. */
export function cleanEnramadaPicture(raw: unknown): EnramadaPicture | undefined {
  if (!isRec(raw)) return undefined;
  const srcRaw = raw.src;
  if (typeof srcRaw !== "string") return undefined;
  const src = srcRaw.trim();
  if (src.length < ENRAMADA_PICTURE_MIN_CHARS || src.length > ENRAMADA_PICTURE_MAX_CHARS) return undefined;
  if (!PICTURE_DATA_RE.test(src)) return undefined;
  const rw = num(raw.w, NaN);
  const rh = num(raw.h, NaN);
  if (!(rw > 0) || !(rh > 0)) return undefined;
  const w = Math.round(clamp(rw, 1, ENRAMADA_PICTURE_MAX_DIM));
  const h = Math.round(clamp(rh, 1, ENRAMADA_PICTURE_MAX_DIM));
  const out: EnramadaPicture = { src, w, h };
  const name = cleanEnramadaPictureName(raw.name);
  if (name) out.name = name;
  const size = cleanEnramadaPictureSize(raw.size);
  if (size) out.size = size;
  return out;
}

/** Texto visible de leyenda del nodo-imagen (vacío = sin título). */
export function pictureCaptionOf(node: { title?: unknown } | null | undefined): string {
  return typeof node?.title === "string" ? node.title.replace(/\r\n?/g, "\n").trim() : "";
}

/** Caja base de la miniatura: imagen fit + marco + banda de título opcional.
 *  Con `isRoot` (raíz-imagen) la caja es la de la imagen central protagonista
 *  (≈200–280 px de ancho máximo según `picture.size`, con título/padding). */
export function pictureAutoBoxSize(node: {
  title?: unknown;
  picture?: EnramadaPicture | null;
  boxWidth?: number;
  boxHeight?: number;
}, isRoot = false): { w: number; h: number } {
  const p = node?.picture;
  if (!p) return { w: 160, h: 140 };
  if (isRoot === true) return rootPictureBoxSize(node, p);
  const aspect = clamp(p.w / Math.max(1, p.h), 0.62, 1.9);
  let iw: number;
  let ih: number;
  if (aspect >= 1) {
    iw = PICTURE_THUMB_MAX_W;
    ih = iw / aspect;
  } else {
    ih = PICTURE_THUMB_MAX_H;
    iw = ih * aspect;
  }
  const pad = PICTURE_THUMB_PAD;
  const cap = pictureCaptionOf(node) ? PICTURE_CAPTION_H : 0;
  const baseW = Math.round(iw + pad * 2);
  const baseH = Math.round(ih + pad * 2 + cap);
  const rawW = num(node.boxWidth, NaN);
  const rawH = num(node.boxHeight, NaN);
  const hasW = Number.isFinite(rawW);
  const hasH = Number.isFinite(rawH);
  const w = hasW ? clamp(Math.round(rawW), 88, 720) : baseW;
  let h: number;
  if (hasH) h = clamp(Math.round(rawH), ENRAMADA_PICTURE_MIN_BOX_HEIGHT, 1000);
  else if (hasW) h = clamp(Math.round((baseH * w) / Math.max(1, baseW)), ENRAMADA_PICTURE_MIN_BOX_HEIGHT, 1000);
  else h = baseH;
  return { w, h };
}

/** Caja de la raíz-imagen: imagen protagonista según `size` (s/m/l), proporción
 *  `picture.w/h` (cover en render), marco y título opcional; `boxWidth`/`boxHeight`
 *  manuales siguen mandando dentro de los topes de siempre (88..720 / 72..1000). */
function rootPictureBoxSize(
  node: { title?: unknown; boxWidth?: number; boxHeight?: number },
  p: EnramadaPicture,
): { w: number; h: number } {
  const maxW = rootPictureMaxWidth(p.size);
  const aspect = clamp(p.w / Math.max(1, p.h), PICTURE_ROOT_MIN_ASPECT, PICTURE_ROOT_MAX_ASPECT);
  let iw: number;
  let ih: number;
  if (aspect >= 1) {
    iw = maxW;
    ih = iw / aspect;
  } else {
    ih = Math.min(maxW / aspect, maxW * PICTURE_ROOT_PORTRAIT_H_FACTOR);
    iw = ih * aspect;
  }
  const pad = PICTURE_ROOT_PAD;
  const cap = pictureCaptionOf(node) ? PICTURE_ROOT_CAPTION_H : 0;
  const baseW = Math.round(iw + pad * 2);
  const baseH = Math.round(ih + pad * 2 + cap);
  const rawW = num(node.boxWidth, NaN);
  const rawH = num(node.boxHeight, NaN);
  const hasW = Number.isFinite(rawW);
  const hasH = Number.isFinite(rawH);
  const w = hasW ? clamp(Math.round(rawW), 88, 720) : baseW;
  let h: number;
  if (hasH) h = clamp(Math.round(rawH), ENRAMADA_PICTURE_MIN_BOX_HEIGHT, 1000);
  else if (hasW) h = clamp(Math.round((baseH * w) / Math.max(1, baseW)), ENRAMADA_PICTURE_MIN_BOX_HEIGHT, 1000);
  else h = baseH;
  return { w, h };
}

/** Rectángulo interior de la imagen dentro de la caja del nodo (coords locales).
 *  Con `isRoot` usa la geometría de la raíz-imagen (marco y banda de título propios). */
export function pictureInnerRect(node: {
  title?: unknown;
  picture?: EnramadaPicture | null;
  boxWidth?: number;
  boxHeight?: number;
}, isRoot = false): { x: number; y: number; w: number; h: number; caption: string; captionH: number } {
  const rootPic = isRoot === true && !!node.picture;
  const box = pictureAutoBoxSize(node, isRoot);
  const caption = pictureCaptionOf(node);
  const capMax = rootPic ? PICTURE_ROOT_CAPTION_H : PICTURE_CAPTION_H;
  const capMin = rootPic ? 30 : 26;
  const capRatio = rootPic ? 0.24 : 0.28;
  const capH = caption ? Math.min(capMax, Math.max(capMin, box.h * capRatio)) : 0;
  const pad = rootPic ? PICTURE_ROOT_PAD : PICTURE_THUMB_PAD;
  return {
    x: -box.w / 2 + pad,
    y: -box.h / 2 + pad,
    w: Math.max(16, box.w - pad * 2),
    h: Math.max(16, box.h - pad * 2 - capH),
    caption,
    captionH: capH,
  };
}
