/**
 * Tropikal Enramada — HORNEADO del mapa orgánico a imagen (núcleo portable).
 *
 * Portado de Tropikal Studio (`enramadaBake.ts`): dibuja una sola vez el mapa
 * con `EnramadaRenderer` (ya crecido, todos los nexos, nodos y etiquetas) y
 * devuelve una imagen data URL (PNG por defecto; también JPEG o WebP). Sirve
 * para el export HTML interactivo (imagen de fondo/esqueleto) y para exportar
 * la imagen del mapa (fondo del tema o transparente).
 *
 * `bakeEnramadaPng` conserva nombre, firma y comportamiento por defecto:
 * PNG, escala 1.5, escala acotada a 0.5..2.5 y lado mayor ≤ 2560 px. Las
 * opciones nuevas (`mime`, `quality`, `maxDim`) son retrocompatibles:
 *   - `mime`: "image/png" (default) · "image/jpeg" · "image/webp".
 *   - `quality`: 0..1 (default 0.92) para JPEG/WebP; ignorada en PNG.
 *   - `maxDim`: si se pasa, permite hasta 8192 px de lado mayor, escalas
 *     hasta 4× y aplica un tope de ~40 MP para no reventar memoria.
 * JPEG no tiene canal alfa: con `drawBackdrop: false` se pinta igualmente el
 * fondo del tema para evitar la transparencia negra; PNG/WebP sí conservan la
 * transparencia.
 *
 * En Node/sondas no hay `document`: devuelve `null` sin lanzar. `createCanvas`
 * permite a las sondas inyectar un canvas falso para ejercitar el camino.
 */
import type { EnramadaMap } from "./model";
import type { AnalysisRenderView } from "./analysisRender";
import { EnramadaRenderer } from "./render";
import { drawWatermarkChip } from "./watermark";
import type { PresentRenderTrace } from "./presentTrace";

export interface EnramadaBakeImage {
  dataUrl: string;
  width: number;
  height: number;
}

/** Firma del horneador (inyectable en el export HTML). */
export type EnramadaBaker = (map: EnramadaMap, width: number, height: number) => EnramadaBakeImage | null;

/** Formatos de salida de `bakeEnramadaPng` (el nombre se conserva por compatibilidad). */
export type EnramadaBakeMime = "image/png" | "image/jpeg" | "image/webp";

export interface EnramadaBakeOptions {
  /** Escala de píxeles de la salida respecto al mundo (1 = 1 px por px). Por
   *  defecto 1.5. Sin `maxDim` se acota a 0.5..2.5 y el lado mayor a 2560 px
   *  (comportamiento histórico); con `maxDim` explícito se permite hasta 4×. */
  scale?: number;
  /** Fábrica de canvas (sondas sin DOM). Si falta se usa `document.createElement`. */
  createCanvas?: (width: number, height: number) => HTMLCanvasElement | null;
  /** Tiempo (ms) de asentamiento de cables antes de hornear (default 1400). */
  settleMs?: number;
  /** Pinta el fondo del tema (gradiente + grano). Por defecto transparente.
   *  En JPEG no hay canal alfa: el fondo del tema se pinta igualmente. */
  drawBackdrop?: boolean;
  /** Formato de salida (default "image/png"). PNG/WebP conservan la
   *  transparencia con `drawBackdrop: false`; JPEG pinta el fondo del tema
   *  aunque se pida transparente para evitar el negro de la transparencia. */
  mime?: EnramadaBakeMime;
  /** Calidad 0..1 para JPEG/WebP (default 0.92); ignorada en PNG (sin pérdida). */
  quality?: number;
  /** Lado mayor máximo en px. Si se omite: 2560 (comportamiento histórico).
   *  Si se pasa: se acota a 2..8192, habilita escalas hasta 4× y aplica un
   *  tope de ~40 MP (`MAX_BAKE_PIXELS`) para no reventar memoria. */
  maxDim?: number;
  /** Capa de análisis IA opcional (puentes propuestos y lente de perspectiva):
   *  se pasa tal cual a `EnramadaRenderer.draw`. Ausente/null ⇒ el horneado
   *  sale exactamente igual que sin capa de análisis. */
  analysisView?: AnalysisRenderView | null;
  /** Marca de agua «Creado con Tropikal Enramada · enramada.tropikalstudio.com»
   *  como chip en la esquina inferior derecha del canvas final. Ausente/false
   *  = sin marca; la app lo activa en el plan gratuito. */
  watermark?: boolean;
  /** Trazado de Presentar (Libre/Estructurado): esqueleto de nexos y contorno
   *  de grupos del renderer. Ausente/null = aspecto orgánico actual. */
  trace?: PresentRenderTrace | null;
}

/** Lado mayor por defecto del horneado clásico (2560 px). */
export const MAX_BAKE_DIM = 2560;
/** Tope duro de lado mayor para exportaciones de imagen de alta calidad. */
export const MAX_BAKE_DIM_LIMIT = 8192;
/** Tope de píxeles (~40 MP) cuando se hornea con `maxDim` explícito. */
export const MAX_BAKE_PIXELS = 40_000_000;

const DEFAULT_BAKE_SCALE = 1.5;
const MIN_BAKE_SCALE = 0.5;
const LEGACY_MAX_SCALE = 2.5;
const EXPORT_MAX_SCALE = 4;
const DEFAULT_BAKE_QUALITY = 0.92;

/** `maxDim` efectivo: 2560 si falta o es inválido; si no, entero 2..8192. */
export function bakeMaxDim(maxDim?: number): number {
  if (typeof maxDim === "number" && Number.isFinite(maxDim) && maxDim > 0) {
    return Math.max(2, Math.min(MAX_BAKE_DIM_LIMIT, Math.round(maxDim)));
  }
  return MAX_BAKE_DIM;
}

/**
 * Escala efectiva de horneado (pura, determinista) para un mapa de `width`×`height`.
 * - Sin `maxDim` explícito: fórmula histórica — escala pedida (default 1.5)
 *   acotada a 0.5..2.5 y al lado mayor 2560 px.
 * - Con `maxDim` explícito (exportación de imagen): escala pedida (default
 *   1.5) acotada como máximo a 4×, al lado mayor `bakeMaxDim(maxDim)` y al tope
 *   de ~40 MP; sin suelo de 0.5 (mapas enormes pueden reducirse para caber).
 */
export function bakeMaxScale(
  width: number,
  height: number,
  opts: Pick<EnramadaBakeOptions, "scale" | "maxDim"> = {},
): number {
  const w = Math.max(2, Math.round(Number.isFinite(width) ? width : 1600));
  const h = Math.max(2, Math.round(Number.isFinite(height) ? height : 900));
  const longest = Math.max(w, h);
  const wantScale =
    typeof opts.scale === "number" && Number.isFinite(opts.scale) ? opts.scale : DEFAULT_BAKE_SCALE;
  const explicitDim =
    typeof opts.maxDim === "number" && Number.isFinite(opts.maxDim) && opts.maxDim > 0;
  if (!explicitDim) {
    return Math.max(MIN_BAKE_SCALE, Math.min(LEGACY_MAX_SCALE, wantScale, MAX_BAKE_DIM / longest));
  }
  const maxDim = bakeMaxDim(opts.maxDim);
  const cap = Math.min(EXPORT_MAX_SCALE, maxDim / longest, Math.sqrt(MAX_BAKE_PIXELS / (w * h)));
  const want = wantScale > 0 ? wantScale : DEFAULT_BAKE_SCALE;
  return Math.max(1e-9, Math.min(cap, want));
}

/** Normaliza el MIME de salida; basura o ausente → PNG (tolerante, también alias cortos). */
function normalizeBakeMime(raw: unknown): EnramadaBakeMime {
  if (raw === "image/jpeg" || raw === "image/jpg" || raw === "jpeg" || raw === "jpg") return "image/jpeg";
  if (raw === "image/webp" || raw === "webp") return "image/webp";
  return "image/png";
}

/** Calidad 0..1 (default 0.92); acepta número o cadena numérica; resto → default. */
function normalizeBakeQuality(raw: unknown): number {
  const q =
    typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(q)) return DEFAULT_BAKE_QUALITY;
  return Math.max(0, Math.min(1, q));
}

/**
 * Hornea el mapa completo (crecido) con el MISMO renderer del lienzo.
 * Devuelve `null` sin DOM (Node/sondas) o si el canvas falla.
 */
export function bakeEnramadaPng(
  map: EnramadaMap,
  width: number,
  height: number,
  opts: EnramadaBakeOptions = {},
): EnramadaBakeImage | null {
  const w = Math.max(2, Math.round(Number.isFinite(width) ? width : 1600));
  const h = Math.max(2, Math.round(Number.isFinite(height) ? height : 900));
  const mime = normalizeBakeMime(opts.mime);
  const quality = normalizeBakeQuality(opts.quality);
  /* JPEG no tiene canal alfa: si se pide sin backdrop se pinta igualmente el
   * fondo del tema para evitar la transparencia negra. PNG/WebP conservan la
   * transparencia con `drawBackdrop: false`. */
  const drawBackdrop = opts.drawBackdrop === true || mime === "image/jpeg";
  const explicitDim =
    typeof opts.maxDim === "number" && Number.isFinite(opts.maxDim) && opts.maxDim > 0;
  const maxDim = bakeMaxDim(opts.maxDim);
  let scale = bakeMaxScale(w, h, opts);
  let pw = Math.max(2, Math.round(w * scale));
  let ph = Math.max(2, Math.round(h * scale));
  /* El redondeo podría pasarse 1 px de los topes: ajusta la escala efectiva. */
  if (explicitDim) {
    for (let i = 0; i < 6 && (pw > maxDim || ph > maxDim || pw * ph > MAX_BAKE_PIXELS); i++) {
      const overDim = Math.max(pw / maxDim, ph / maxDim);
      const overPx = Math.sqrt((pw * ph) / MAX_BAKE_PIXELS);
      scale = (scale / Math.max(overDim, overPx)) * 0.999;
      pw = Math.max(2, Math.round(w * scale));
      ph = Math.max(2, Math.round(h * scale));
    }
  }
  let eng: EnramadaRenderer | null = null;
  let ownedCv: HTMLCanvasElement | null = null;
  try {
    let cv: HTMLCanvasElement | null = null;
    if (opts.createCanvas) {
      cv = opts.createCanvas(pw, ph);
    } else if (typeof document !== "undefined" && typeof document.createElement === "function") {
      cv = document.createElement("canvas");
      ownedCv = cv;
    }
    if (!cv || typeof cv.getContext !== "function") return null;
    cv.width = pw;
    cv.height = ph;
    const ctx = cv.getContext("2d");
    if (!ctx) return null;
    const settle =
      typeof opts.settleMs === "number" && Number.isFinite(opts.settleMs)
        ? Math.max(0, opts.settleMs)
        : 1400;
    /* Ya crecido (skipGrowth): todas las aristas al 100 % y los pods a escala 1.
     * El paso fijo asienta los cables antes de congelar el fotograma. */
    const trace = opts.trace ?? null;
    eng = new EnramadaRenderer(map, {
      nowMs: 0,
      reducedMotion: false,
      skipGrowth: true,
      perfProfile: "high",
      perfContext: "view",
      treeSkeleton: trace?.treeSkeleton ?? null,
      groupContour: trace?.groupContour ?? "organic",
    });
    for (let t = 0; t <= settle; t += 16) eng.step(t, null);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (typeof ctx.clearRect === "function") ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
    eng.draw(ctx, {
      width: w,
      height: h,
      nowMs: settle,
      worldW: w,
      worldH: h,
      camera: null,
      selectedId: null,
      hoverId: null,
      pointer: null,
      drawBackdrop,
      ...(opts.analysisView ? { analysisView: opts.analysisView } : {}),
    });
    /* Chip de marca de agua sobre el canvas final (tamaño real pw×ph, sin
     * heredar el transform lógico de la escena ni ningún DPR). */
    if (opts.watermark === true) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      drawWatermarkChip(ctx, pw, ph, { variant: "image" });
    }
    if (typeof cv.toDataURL !== "function") return null;
    /* PNG sin pérdida: se llama sin calidad (comportamiento histórico). */
    const dataUrl = mime === "image/png" ? cv.toDataURL("image/png") : cv.toDataURL(mime, quality);
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) return null;
    return { dataUrl, width: pw, height: ph };
  } catch {
    return null;
  } finally {
    try {
      eng?.dispose();
    } catch {
      // renderer ya liberado
    }
    if (ownedCv) {
      try {
        ownedCv.width = 0;
        ownedCv.height = 0;
      } catch {
        // canvas ya liberado
      }
    }
  }
}

/** Decodifica una imagen data URL (`data:image/...;base64,...`) a bytes para guardar. */
export function dataUrlToBytes(dataUrl: string): Uint8Array | null {
  if (typeof dataUrl !== "string") return null;
  const comma = dataUrl.indexOf(",");
  if (comma < 0 || !/^data:image\/[a-z+.-]+;base64,/i.test(dataUrl.slice(0, comma + 1))) return null;
  const b64 = dataUrl.slice(comma + 1);
  try {
    const bin = typeof atob === "function" ? atob(b64) : "";
    if (!bin) return null;
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}
