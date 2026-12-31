/**
 * Tropikal Enramada — CONTEXTO por ítem/nodo (núcleo puro, sin DOM).
 *
 * Cada nodo puede llevar una o varias IMÁGENES de contexto (`node.context`,
 * sección «Contexto» de la Ficha) que en Presentar se muestran a un costado en
 * una tarjeta atractiva cuando se habla de ese nodo.
 *
 * Forma de cada ítem (`EnramadaContextItem`):
 *   - `src`: data URL de imagen raster (`data:image/(png|jpeg|jpg|webp|gif);base64,…`,
 *     ≤ `ENRAMADA_CONTEXT_MAX_DATA_URL` caracteres) o URL `https://…` (≤ 2000,
 *     p. ej. imágenes de Wikimedia que asigna el importador de Wikipedia).
 *     Nada más: `javascript:`, `blob:`, `http:`, `data:text/html`, SVG… fuera.
 *   - `alt?`: texto alternativo (≤ 160, una línea).
 *   - `caption?`: pie visible (≤ 160, una línea).
 *
 * Reglas del saneo (`cleanEnramadaContext`): tolerante (basura → sin campo),
 * tope `ENRAMADA_CONTEXT_MAX_ITEMS` (6), sin duplicados por `src`, orden
 * conservado, claves en orden fijo `src, alt?, caption?`, sin claves vacías y
 * **idempotente** (`clean(clean(x))` idéntico). Lista vacía → `undefined`
 * (el campo `context` no se guarda).
 */

export const ENRAMADA_CONTEXT_MAX_ITEMS = 6;
/** Tope (caracteres) del data URL de una imagen de contexto. */
export const ENRAMADA_CONTEXT_MAX_DATA_URL = 900_000;
/** Tope (caracteres) de una URL https de imagen de contexto. */
export const ENRAMADA_CONTEXT_MAX_URL = 2000;
/** Tope (caracteres) de `alt` y `caption`. */
export const ENRAMADA_CONTEXT_MAX_TEXT = 160;

/** MIME raster admitidos en data URLs de contexto (sin SVG). */
export const ENRAMADA_CONTEXT_IMAGE_MIMES = ["png", "jpeg", "jpg", "webp", "gif"] as const;

export interface EnramadaContextItem {
  /** data:image/(png|jpeg|jpg|webp|gif);base64,… (≤ 900 000 chars) o https://… (≤ 2000). */
  src: string;
  /** Texto alternativo breve (≤ 160). */
  alt?: string;
  /** Pie de imagen visible en Presentar (≤ 160). */
  caption?: string;
}

const CONTEXT_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([\s\S]*)$/i;
const CONTEXT_B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Texto de una línea (alt/caption): sin controles, espacios colapsados, ≤ 160. */
export function cleanContextText(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ENRAMADA_CONTEXT_MAX_TEXT)
    .trim();
  return s || undefined;
}

/** URL `https://…` con host, ≤ 2000, sin espacios ni controles; resto → undefined. */
export function cleanContextImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_CONTEXT_MAX_URL) return undefined;
  if (/[\u0000-\u001f\u007f\s]/.test(s)) return undefined;
  if (!/^https:\/\//i.test(s)) return undefined;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || !u.hostname) return undefined;
  } catch {
    return undefined;
  }
  return s;
}

/**
 * `src` de imagen de contexto válido y normalizado, o undefined:
 *  - data URL base64 de imagen raster (png/jpeg/jpg/webp/gif), ≤ 900 000 chars,
 *    base64 canónico (se quitan espacios del payload), con ≥ 1 byte decodificado;
 *  - URL https con host (≤ 2000).
 * Cualquier otro esquema (`javascript:`, `http:`, `blob:`, `data:text/html`,
 * `data:image/svg+xml`…) se descarta.
 */
export function cleanContextImageSrc(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s) return undefined;
  if (/^data:/i.test(s)) {
    if (s.length > ENRAMADA_CONTEXT_MAX_DATA_URL) return undefined;
    const m = CONTEXT_DATA_RE.exec(s);
    if (!m) return undefined;
    const mime = m[1].toLowerCase();
    const payload = m[2].replace(/\s+/g, "");
    if (!payload || payload.length % 4 === 1) return undefined;
    if (!CONTEXT_B64_RE.test(payload)) return undefined;
    const pad = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
    if (pad > 0 && payload.length % 4 !== 0) return undefined;
    const bytes = Math.floor((payload.length * 3) / 4) - pad;
    if (bytes < 1) return undefined;
    return `data:image/${mime};base64,${payload}`;
  }
  return cleanContextImageUrl(s);
}

/** Sanea un ítem de contexto crudo (objeto con `src` válido; `alt`/`caption` opcionales). */
export function cleanEnramadaContextItem(raw: unknown): EnramadaContextItem | undefined {
  if (!isRec(raw)) return undefined;
  const src = cleanContextImageSrc(raw.src);
  if (!src) return undefined;
  const item: EnramadaContextItem = { src };
  const alt = cleanContextText(raw.alt);
  if (alt) item.alt = alt;
  const caption = cleanContextText(raw.caption);
  if (caption) item.caption = caption;
  return item;
}

/**
 * Lista de contexto saneada (tope 6, sin duplicados por `src`, orden
 * conservado). Acepta arrays con basura (se salta lo inválido). Devuelve
 * `undefined` si no queda ningún ítem válido (null/vacío/basura → sin campo).
 */
export function cleanEnramadaContext(raw: unknown): EnramadaContextItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: EnramadaContextItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (out.length >= ENRAMADA_CONTEXT_MAX_ITEMS) break;
    const item = cleanEnramadaContextItem(entry);
    if (!item || seen.has(item.src)) continue;
    seen.add(item.src);
    out.push(item);
  }
  return out.length > 0 ? out : undefined;
}

/** Compara dos contextos por su forma canónica ya saneada (JSON estable). */
export function sameEnramadaContext(a: unknown, b: unknown): boolean {
  return JSON.stringify(cleanEnramadaContext(a) ?? null) === JSON.stringify(cleanEnramadaContext(b) ?? null);
}
