/**
 * Tropikal Enramada — CAPTURA del lienzo a PNG 2× (núcleo portable).
 *
 * `renderCaptureDataUrl(map, opts)` repinta el mapa con un `EnramadaRenderer`
 * NUEVO en un canvas offscreen (sin tocar el DOM visible) usando la MISMA
 * cámara que el escenario (`Stage.drawNow`): pantalla = centro + pan + mundo ×
 * zoom, es decir `camera = { x: -panX / zoom, y: -panY / zoom, zoom }` con
 * `worldW: 1600, worldH: 900`. El resultado es un PNG `image/png` a 2×:
 * lienzo físico = lógica × 2 (`setTransform(pw/W, 0, 0, ph/H, 0, 0)`) y marco
 * lógico W×H, así los gradientes/backdrop se crean en unidades lógicas y el
 * resultado queda nítido a 2×. Incluye SOLO el mapa: tema, fondo vivo, nodos,
 * nexos, cuerdas y bichos del fotograma `nowMs`; nunca selección, halo,
 * puntero, HUD ni cinta (`selectedId: null`, `hoverId: null`, `pointer: null`).
 *
 * `crop` (x, y, w, h en px de pantalla locales al stage) recorta el resultado:
 * se clampea a [0, W] × [0, H] y exige un mínimo de `CAPTURE_MIN_CROP` (8 px)
 * por lado; el canvas final mide el rectángulo × 2 y copia los píxeles 1:1
 * (source = crop × 2). Sin recorte (o null) se devuelve la vista completa.
 *
 * Sin DOM/canvas devuelve `null` sin lanzar. `createCanvas` permite a las sondas
 * inyectar un canvas falso para ejercitar el camino (igual que `bake.ts`).
 */
import type { EnramadaLifeSettings } from "./life";
import type { EnramadaMap } from "./model";
import { EnramadaRenderer } from "./render";
import type { PresentRenderTrace } from "./presentTrace";
import { drawWatermarkChip } from "./watermark";

/** Factor de escala del PNG de captura (2× nítido). */
export const CAPTURE_SCALE = 2;
/** Lado mínimo (px lógicos) de un recorte válido; por debajo = clic/vista completa. */
export const CAPTURE_MIN_CROP = 8;

/** Rectángulo de recorte en px de pantalla locales al stage (w/h pueden venir negativos). */
export interface CaptureCrop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Rectángulo ya normalizado (x,y = esquina superior izquierda; w,h > 0). */
export interface CaptureRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CaptureOptions {
  /** Ancho lógico del escenario (px CSS del stage). */
  w: number;
  /** Alto lógico del escenario (px CSS del stage). */
  h: number;
  /** Desplazamiento de cámara del viewport (px de pantalla). */
  panX?: number;
  panY?: number;
  /** Zoom del viewport (1 = 100 %). */
  zoom?: number;
  /** Fotograma a pintar (bichos, fondo vivo, ambiente y viento). */
  nowMs?: number;
  /** Respeta `prefers-reduced-motion` (fotograma fijo, sin física). */
  reducedMotion?: boolean;
  /** Savia: vivacidad y clima del mapa. */
  life?: Partial<EnramadaLifeSettings>;
  /** Recorte opcional (px de pantalla locales al stage); null/ausente = vista completa. */
  crop?: CaptureCrop | null;
  /** Escala de píxeles del PNG (por defecto 2×). */
  scale?: number;
  /** Asentamiento de cuerdas antes de congelar el fotograma (ms; 0 = sin asentar). */
  settleMs?: number;
  /** Fábrica de canvas (sondas sin DOM). Si falta se usa `document.createElement`. */
  createCanvas?: (width: number, height: number) => HTMLCanvasElement | null;
  /** Marca de agua «Creado con Tropikal Enramada · enramada.tropikalstudio.com»
   *  como chip en la esquina inferior derecha del PNG final (también con
   *  recorte). Ausente/false = sin marca; la app lo activa en el plan gratuito. */
  watermark?: boolean;
  /** Trazado de Presentar (Libre/Estructurado) del renderer. */
  trace?: PresentRenderTrace | null;
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function cleanScale(scale: unknown): number {
  return typeof scale === "number" && Number.isFinite(scale) ? clampNum(scale, 1, 4) : CAPTURE_SCALE;
}

/**
 * Normaliza un recorte al área visible [0, stageW] × [0, stageH]:
 *   - acepta w/h negativos (arrastrar hacia arriba/izquierda) y los ordena;
 *   - clampea cada borde al escenario;
 *   - devuelve `null` si no es finito, si el área queda por debajo de `min`
 *     (8 px por defecto) en cualquiera de los dos lados o si no hay escenario.
 */
export function normalizeCaptureCrop(
  crop: CaptureCrop | null | undefined,
  stageW: number,
  stageH: number,
  min: number = CAPTURE_MIN_CROP,
): CaptureRect | null {
  if (!crop) return null;
  const W = Number.isFinite(stageW) ? Math.max(0, stageW) : 0;
  const H = Number.isFinite(stageH) ? Math.max(0, stageH) : 0;
  if (W < 1 || H < 1) return null;
  if (![crop.x, crop.y, crop.w, crop.h].every((v) => typeof v === "number" && Number.isFinite(v))) return null;
  const x0 = clampNum(Math.min(crop.x, crop.x + crop.w), 0, W);
  const x1 = clampNum(Math.max(crop.x, crop.x + crop.w), 0, W);
  const y0 = clampNum(Math.min(crop.y, crop.y + crop.h), 0, H);
  const y1 = clampNum(Math.max(crop.y, crop.y + crop.h), 0, H);
  const w = x1 - x0;
  const h = y1 - y0;
  const need = typeof min === "number" && Number.isFinite(min) ? Math.max(1, min) : CAPTURE_MIN_CROP;
  if (w < need || h < need) return null;
  return { x: x0, y: y0, w, h };
}

/**
 * Tamaño en píxeles del PNG 2× resultante para un escenario y recorte dados
 * (el mismo que produce `renderCaptureDataUrl`). `null` si no hay vista o el
 * recorte no es válido.
 */
export function capturePixelSize(
  stageW: number,
  stageH: number,
  crop?: CaptureCrop | null,
  scale: number = CAPTURE_SCALE,
): { width: number; height: number } | null {
  if (!Number.isFinite(stageW) || !Number.isFinite(stageH)) return null;
  const W = Math.round(stageW);
  const H = Math.round(stageH);
  if (W < 2 || H < 2) return null;
  const s = cleanScale(scale);
  let w = W;
  let h = H;
  if (crop) {
    const c = normalizeCaptureCrop(crop, W, H);
    if (!c) return null;
    w = c.w;
    h = c.h;
  }
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
}

function makeCanvasFactory(opts: CaptureOptions): (width: number, height: number) => HTMLCanvasElement | null {
  if (typeof opts.createCanvas === "function") return opts.createCanvas;
  return (width, height) => {
    if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
    const cv = document.createElement("canvas");
    cv.width = width;
    cv.height = height;
    return cv;
  };
}

function pngDataUrl(cv: HTMLCanvasElement): string | null {
  if (!cv || typeof cv.toDataURL !== "function") return null;
  const url = cv.toDataURL("image/png");
  return typeof url === "string" && url.startsWith("data:image/png") ? url : null;
}

/**
 * Captura el mapa a PNG 2× (vista actual o recorte) como data URL `image/png`.
 * Devuelve `null` sin DOM/canvas, con un recorte inválido (< 8 px tras clamps)
 * o si el canvas falla; nunca lanza.
 */
export function renderCaptureDataUrl(map: EnramadaMap, opts: CaptureOptions): string | null {
  let eng: EnramadaRenderer | null = null;
  let ownedBase: HTMLCanvasElement | null = null;
  let ownedOut: HTMLCanvasElement | null = null;
  try {
    const W = Math.round(Number(opts.w));
    const H = Math.round(Number(opts.h));
    if (!Number.isFinite(W) || !Number.isFinite(H) || W < 2 || H < 2) return null;
    const scale = cleanScale(opts.scale);
    let crop: CaptureRect | null = null;
    if (opts.crop) {
      crop = normalizeCaptureCrop(opts.crop, W, H);
      if (!crop) return null;
    }
    const pw = Math.max(2, Math.round(W * scale));
    const ph = Math.max(2, Math.round(H * scale));

    const make = makeCanvasFactory(opts);
    const base = make(pw, ph);
    if (!base || typeof base.getContext !== "function") return null;
    if (!opts.createCanvas) ownedBase = base;
    base.width = pw;
    base.height = ph;
    const ctx = base.getContext("2d");
    if (!ctx) return null;

    const nowMs = typeof opts.nowMs === "number" && Number.isFinite(opts.nowMs) ? opts.nowMs : 0;
    const reduced = opts.reducedMotion === true;
    const zoom = typeof opts.zoom === "number" && Number.isFinite(opts.zoom) && opts.zoom > 0 ? opts.zoom : 1;
    const panX = typeof opts.panX === "number" && Number.isFinite(opts.panX) ? opts.panX : 0;
    const panY = typeof opts.panY === "number" && Number.isFinite(opts.panY) ? opts.panY : 0;

    /* Renderer NUEVO: ya crecido (skipGrowth), con la Savia del mapa y sin
     * selección/halo/puntero. El motor viejo del Stage no se toca. */
    eng = new EnramadaRenderer(map, {
      nowMs,
      reducedMotion: reduced,
      skipGrowth: true,
      perfProfile: "high",
      perfContext: "view",
      life: opts.life,
      treeSkeleton: opts.trace?.treeSkeleton ?? null,
      groupContour: opts.trace?.groupContour ?? "organic",
    });
    /* Asienta cables/cadenas/cintas hasta el fotograma actual (como el motor
     * vivo del Stage); con reduced-motion no hay física que asentar. */
    const settle =
      typeof opts.settleMs === "number" && Number.isFinite(opts.settleMs) ? Math.max(0, opts.settleMs) : 1200;
    if (!reduced && settle > 0) {
      for (let t = nowMs - settle; t < nowMs; t += 16) eng.step(t, null);
      eng.step(nowMs, null);
    }

    /* 2×: marco lógico W×H y transform de escala; el lienzo físico mide ×2. */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(pw / W, 0, 0, ph / H, 0, 0);
    eng.draw(ctx, {
      width: W,
      height: H,
      nowMs,
      camera: { x: -panX / zoom, y: -panY / zoom, zoom },
      worldW: 1600,
      worldH: 900,
      selectedId: null,
      hoverId: null,
      pointer: null,
      drawBackdrop: true,
      /* Capas estáticas (madera, pods, tarjetas, etiquetas) horneadas a la
       * escala de la captura: nítidas a 2× aunque el monitor sea DPR 1. */
      layerDpr: scale,
    });

    /* Chip de marca de agua sobre el canvas final (antes de `toDataURL`):
     * tamaño físico real del PNG, sin el transform lógico de la escena. */
    const stampWatermark = (target: CanvasRenderingContext2D, cw: number, ch: number): void => {
      if (opts.watermark !== true) return;
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.globalAlpha = 1;
      target.globalCompositeOperation = "source-over";
      drawWatermarkChip(target, cw, ch, { variant: "image" });
    };

    if (!crop) {
      stampWatermark(ctx, pw, ph);
      return pngDataUrl(base);
    }

    /* Recorte: copia 1:1 (source = crop × 2) a un canvas final del tamaño del rect. */
    const outW = Math.max(1, Math.round(crop.w * scale));
    const outH = Math.max(1, Math.round(crop.h * scale));
    const out = make(outW, outH);
    if (!out || typeof out.getContext !== "function") return null;
    if (!opts.createCanvas) ownedOut = out;
    out.width = outW;
    out.height = outH;
    const octx = out.getContext("2d");
    if (!octx) return null;
    const srcX = clampNum(Math.round(crop.x * (pw / W)), 0, Math.max(0, pw - 1));
    const srcY = clampNum(Math.round(crop.y * (ph / H)), 0, Math.max(0, ph - 1));
    const srcW = Math.max(1, Math.min(outW, pw - srcX));
    const srcH = Math.max(1, Math.min(outH, ph - srcY));
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, outW, outH);
    octx.drawImage(base, srcX, srcY, srcW, srcH, 0, 0, srcW, srcH);
    stampWatermark(octx, outW, outH);
    return pngDataUrl(out);
  } catch {
    return null;
  } finally {
    try {
      eng?.dispose();
    } catch {
      // renderer ya liberado
    }
    for (const cv of [ownedBase, ownedOut]) {
      if (!cv) continue;
      try {
        cv.width = 0;
        cv.height = 0;
      } catch {
        // canvas ya liberado
      }
    }
  }
}
