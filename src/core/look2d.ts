





















import {
  getBlotchTex,
  getGrainTile,
  getLinenTile,
  getScanlineTile,
  getVignetteTex,
  hasLookCanvas,
  lookHash01,
  lookHash2,
  LOOK_GRAIN_VARIANTS,
  type LookRgb,
} from "./lookTextures";

export type Look2dId = "negativo" | "cuadro" | "rayas" | "cine";

/** Tinte de fósforo para el fallback 2D «Rayas CRT» de los looks CRT GL. */
export type Look2dPhosphor = "verde" | "ambar" | "gris";

export interface Look2dInput {
  /** Ancho del canvas en píxeles físicos (device px). */
  width: number;
  /** Alto del canvas en píxeles físicos (device px). */
  height: number;
  
  timeMs: number;
  seed: number;
  /** false ⇒ congelar animación (bucket 0: sin grano móvil ni parpadeo). */
  animate: boolean;
  /** Color de acento del tema (hex, opcional). */
  accent?: string;
  accent2?: string;
  bgTop?: string;
  bgMid?: string;
  bgBottom?: string;
  textMain?: string;
  /** Fósforo fijo para el respaldo 2D de los looks CRT (si falta, menta/tema). */
  phosphor?: Look2dPhosphor;
}

/** Duración del bucket temporal (ms) de grano, parpadeo, barrido y arañazos. */
export const LOOK2D_BUCKET_MS = 110;

type Rgb = [number, number, number];

/** Lado máximo admitido (px físicos) para no desbordar texturas de pantalla. */
const MAX_SIDE = 16384;

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function isLook2dId(v: unknown): v is Look2dId {
  return v === "negativo" || v === "cuadro" || v === "rayas" || v === "cine";
}

/** «#rgb» o «#rrggbb» → [r,g,b] 0..255; cualquier otra cadena → null. */
function parseHex(raw: unknown): Rgb | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s)) return null;
  const hex = s.length === 4 ? s[1] + s[1] + s[2] + s[2] + s[3] + s[3] : s.slice(1);
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a: LookRgb, b: LookRgb, t: number): Rgb {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** Color CSS `rgb(...)` u `rgba(...)` (alfa acotada 0..1, sin NaN). */
function rgbCss(c: LookRgb, alpha = 1): string {
  const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 0;
  if (a >= 0.999) return `rgb(${c[0]},${c[1]},${c[2]})`;
  return `rgba(${c[0]},${c[1]},${c[2]},${Number(a.toFixed(4))})`;
}

/** Relleno sólido a pantalla completa con mezcla y alfa dados. */
function fillAll(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  op: GlobalCompositeOperation,
  color: string,
  alpha: number,
): void {
  ctx.globalCompositeOperation = op;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

/** Patrón de repetición del tile; null si el contexto no lo admite. */
function repeatPattern(ctx: CanvasRenderingContext2D, tile: HTMLCanvasElement): CanvasPattern | null {
  try {
    return ctx.createPattern(tile, "repeat") ?? null;
  } catch {
    return null;
  }
}

/**
 * Rellena todo el canvas con un patrón desplazado `(ox, oy)` px enteros
 * (múltiplo del periodo del tile ⇒ sin costuras; el desplazamiento mueve la
 * fase del patrón sin escalarlo).
 */
function fillPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pattern: CanvasPattern,
  op: GlobalCompositeOperation,
  alpha: number,
  ox = 0,
  oy = 0,
): void {
  ctx.save();
  if (ox !== 0 || oy !== 0) ctx.translate(ox, oy);
  ctx.globalCompositeOperation = op;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(-ox, -oy, w, h);
  ctx.restore();
}

/** Dibuja una textura cacheada del tamaño exacto del canvas en `multiply`. */
function drawMultiplyTex(
  ctx: CanvasRenderingContext2D,
  tex: HTMLCanvasElement,
  w: number,
  h: number,
  alpha: number,
): void {
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = alpha;
  ctx.drawImage(tex, 0, 0, w, h);
}

/* ------------------------------------------------------------------ */
/* Negativo                                                            */
/* ------------------------------------------------------------------ */

/** Negativo fotográfico: inversión RGB exacta (`difference` + blanco). Estático. */
function drawNegativo(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  fillAll(ctx, w, h, "difference", "#ffffff", 1);
  return true;
}

/* ------------------------------------------------------------------ */
/* Cuadro antiguo                                                      */
/* ------------------------------------------------------------------ */

const CUADRO_SEPIA: LookRgb = [157, 113, 67]; // #9d7143 tinte sepia para `color`
const CUADRO_FADE: LookRgb = [111, 77, 41]; // #6f4d29 velo cálido para `screen`
const CUADRO_SEPIA_ALPHA = 0.93;
const CUADRO_FADE_ALPHA = 0.1;
const CUADRO_LINO_ALPHA = 0.28;
const CUADRO_BLANCH_ALPHA = 0.58;
const CUADRO_GRAIN_ALPHA = 0.11;
const CUADRO_VIG_RGB: LookRgb = [42, 25, 12];
const CUADRO_VIG_STRENGTH = 0.72;

/**
 * Cuadro antiguo (6 pases full-screen):
 * 1. `color` sepia: sustituye tono y saturación manteniendo la luminosidad
 *    (desatura y colorea a la vez; deja un 7 % del color original).
 * 2. `screen` con velo cálido: levanta los negros (contraste de pintura
 *    vieja) sin quemar las luces.
 * 3. Lino en `multiply` suave.
 * 4. Manchas/veladuras de barniz en `multiply` muy suave.
 * 5. Grano de película animado en `overlay` (variante y offset por bucket).
 * 6. Viñeta cálida oscura en `multiply`.
 */
function drawCuadro(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, bucket: number): boolean {
  const linen = getLinenTile(seed, 0);
  const grain = getGrainTile(seed, bucket % LOOK_GRAIN_VARIANTS, 1);
  const blotch = getBlotchTex(w, h, seed);
  const vig = getVignetteTex(w, h, CUADRO_VIG_RGB, CUADRO_VIG_STRENGTH);
  if (!linen || !grain || !blotch || !vig) return false;

  fillAll(ctx, w, h, "color", rgbCss(CUADRO_SEPIA), CUADRO_SEPIA_ALPHA);
  fillAll(ctx, w, h, "screen", rgbCss(CUADRO_FADE), CUADRO_FADE_ALPHA);

  const linenPat = repeatPattern(ctx, linen);
  if (linenPat) fillPattern(ctx, w, h, linenPat, "multiply", CUADRO_LINO_ALPHA);

  drawMultiplyTex(ctx, blotch, w, h, CUADRO_BLANCH_ALPHA);

  const grainPat = repeatPattern(ctx, grain);
  if (grainPat) {
    const ox = lookHash2(seed, bucket, 0x6a1) & 255;
    const oy = lookHash2(seed, bucket, 0x6a2) & 255;
    fillPattern(ctx, w, h, grainPat, "overlay", CUADRO_GRAIN_ALPHA, ox, oy);
  }

  drawMultiplyTex(ctx, vig, w, h, 1);
  return true;
}

/* ------------------------------------------------------------------ */
/* Rayas CRT                                                           */
/* ------------------------------------------------------------------ */

const RAYAS_PHOSPHOR: LookRgb = [96, 235, 190]; // #60ebbe menta fósforo
const RAYAS_PHOSPHOR_ALPHA = 0.62; // respaldo de CRT GL: paleta de fósforo fija
const RAYAS_TINT_ALPHA = 0.24; // Rayas CRT: tinte suave, la escena conserva su color
const RAYAS_SCAN_ALPHA = 0.34;
const RAYAS_TINT_SCAN_ALPHA = 0.56; // Rayas CRT: barrido más marcado que un tinte CRT
const RAYAS_VIG_RGB: LookRgb = [2, 10, 8];
const RAYAS_VIG_STRENGTH = 0.62;
const RAYAS_FLICKER = 0.08; // amplitud total ⇒ ±0.04 por bucket

/** Paletas fijas de fósforo para el respaldo 2D de los looks CRT GL. */
const RAYAS_PHOSPHORS: Record<Look2dPhosphor, { phos: LookRgb; vig: LookRgb }> = {
  verde: { phos: [88, 240, 140], vig: [2, 10, 6] },
  ambar: { phos: [255, 176, 60], vig: [12, 7, 2] },
  gris: { phos: [200, 206, 200], vig: [6, 7, 7] },
};

/** Tinte de fósforo: menta fija, o mezclada con el acento del tema si es frío. */
function phosphorTint(accent: unknown): Rgb {
  const acc = parseHex(accent);
  if (acc && acc[1] >= acc[0] && acc[2] >= acc[0] * 0.75) {
    // Acento verde/cian: se mezcla con la menta para armonizar con el tema.
    return mixRgb(RAYAS_PHOSPHOR, acc, 0.45);
  }
  return [RAYAS_PHOSPHOR[0], RAYAS_PHOSPHOR[1], RAYAS_PHOSPHOR[2]];
}

/**
 * Rayas CRT (4 pases full-screen + banda de barrido):
 * 1. `color` con tinte de fósforo menta (38 % del color original permanece).
 * 2. Scanlines nítidas en `multiply` (periodo 3 px físico, 4 px en pantallas
 *    de más de 1500 px de alto) con deriva vertical entera de fase por bucket.
 * 3. Línea de barrido brillante que baja en `screen` (gradiente + núcleo de
 *    1–2 px), fase determinista por bucket (bucket 0 la deja visible).
 * 4. Parpadeo de brillo muy sutil: velo blanco (`screen`) o negro
 *    (`source-over`) de hasta ±4 % por bucket.
 * 5. Viñeta oscura en `multiply`.
 */
function drawRayas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  bucket: number,
  accent: unknown,
  phosphor?: Look2dPhosphor,
): boolean {
  const period = h >= 1500 ? 4 : 3;
  const tile = getScanlineTile(period, 1);
  const fixed = phosphor === "verde" || phosphor === "ambar" || phosphor === "gris" ? RAYAS_PHOSPHORS[phosphor] : null;
  const vig = getVignetteTex(w, h, fixed ? fixed.vig : RAYAS_VIG_RGB, RAYAS_VIG_STRENGTH);
  if (!tile || !vig) return false;
  const scanPat = repeatPattern(ctx, tile);
  if (!scanPat) return false;

  const phos = fixed ? fixed.phos : phosphorTint(accent);
  const bright = mixRgb(phos, [255, 255, 255], 0.62);

  // 1) Tinte de fósforo: fijo para respaldos CRT, suave para Rayas CRT (así
  //    se distingue de «Fósforo verde», que sí vuelve monocroma la escena).
  fillAll(ctx, w, h, "color", rgbCss(phos), fixed ? RAYAS_PHOSPHOR_ALPHA : RAYAS_TINT_ALPHA);

  // 2) Scanlines con deriva vertical lenta en píxeles enteros (sin temblor).
  const phase = Math.floor(bucket / 2) % period;
  fillPattern(ctx, w, h, scanPat, "multiply", fixed ? RAYAS_SCAN_ALPHA : RAYAS_TINT_SCAN_ALPHA, 0, phase);

  // 3) Banda de barrido: gradiente vertical suave + línea de núcleo fina.
  const band = Math.max(48, Math.round(h * 0.17));
  const span = h + band;
  const step = Math.max(8, Math.round(h * 0.022));
  const yc = ((bucket * step + Math.round(h * 0.2)) % span) - band / 2;
  const top = yc - band / 2;
  const grad = ctx.createLinearGradient(0, top, 0, top + band);
  grad.addColorStop(0, rgbCss(bright, 0));
  grad.addColorStop(0.36, rgbCss(bright, 0.03));
  grad.addColorStop(0.5, rgbCss(bright, 0.12));
  grad.addColorStop(0.64, rgbCss(bright, 0.03));
  grad.addColorStop(1, rgbCss(bright, 0));
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = 1;
  ctx.fillStyle = grad;
  ctx.fillRect(0, top, w, band);
  ctx.fillStyle = rgbCss(bright, 0.1);
  ctx.fillRect(0, Math.round(yc), w, Math.max(1, Math.round(h / 900)));
  ctx.restore();

  // 4) Parpadeo de brillo (±4 % máx. por bucket; se omite si es despreciable).
  const f = (lookHash01(seed, bucket, 0x37a) - 0.5) * RAYAS_FLICKER;
  if (f > 0.0015) {
    fillAll(ctx, w, h, "screen", rgbCss(mixRgb(phos, [255, 255, 255], 0.75)), f);
  } else if (f < -0.0015) {
    fillAll(ctx, w, h, "source-over", "#000000", -f);
  }

  // 5) Viñeta oscura.
  drawMultiplyTex(ctx, vig, w, h, 1);
  return true;
}

/* ------------------------------------------------------------------ */
/* Cine mudo                                                           */
/* ------------------------------------------------------------------ */

const CINE_SILVER: LookRgb = [185, 178, 164]; // plata ligeramente cálida
const CINE_SILVER_ALPHA = 0.3;
const CINE_GRAIN_ALPHA = 0.2;
const CINE_FLICKER = 0.12; // amplitud total ⇒ velo blanco/negro de hasta ±0.06
const CINE_VIG_RGB: LookRgb = [6, 5, 4];
const CINE_VIG_STRENGTH = 0.88;
const CINE_SCRATCH_RGB: LookRgb = [255, 246, 228];
const CINE_FLASH_RGB: Rgb = [255, 247, 233];

/**
 * Cine mudo (5 pases full-screen + 1–2 arañazos finos):
 * 1. Blanco y negro con `saturation` + gris neutro (conserva luminosidad).
 * 2. Hebra plateada: `color` con gris cálido muy suave (un pelín de calidez).
 * 3. Grano grueso animado en `overlay` (bloques de 2 px, variante y offset
 *    por bucket, 3 variantes).
 * 4. Parpadeo de exposición: velo blanco cálido (`screen`) o negro
 *    (`source-over`) de hasta ±0.06 por bucket.
 * 5. Arañazos verticales finos ocasionales (1–2, deterministas por bucket).
 * 6. Viñeta fuerte en `multiply`.
 */
function drawCine(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, bucket: number): boolean {
  const variant = lookHash2(seed, bucket, 0xc1e) % LOOK_GRAIN_VARIANTS;
  const grain = getGrainTile(seed, variant, 2);
  const vig = getVignetteTex(w, h, CINE_VIG_RGB, CINE_VIG_STRENGTH);
  if (!grain || !vig) return false;

  // 1) Blanco y negro.
  fillAll(ctx, w, h, "saturation", "#808080", 1);
  // 2) Calidez plateada.
  fillAll(ctx, w, h, "color", rgbCss(CINE_SILVER), CINE_SILVER_ALPHA);

  // 3) Grano grueso animado.
  const grainPat = repeatPattern(ctx, grain);
  if (grainPat) {
    const ox = lookHash2(seed, bucket, 0x6b1) & 255;
    const oy = lookHash2(seed, bucket, 0x6b2) & 255;
    fillPattern(ctx, w, h, grainPat, "overlay", CINE_GRAIN_ALPHA, ox, oy);
  }

  // 4) Parpadeo de exposición.
  const f = (lookHash01(seed, bucket, 0x7f1) - 0.5) * CINE_FLICKER;
  if (f > 0.002) {
    fillAll(ctx, w, h, "screen", rgbCss(CINE_FLASH_RGB), f);
  } else if (f < -0.002) {
    fillAll(ctx, w, h, "source-over", "#000000", -f);
  }

  // 5) Arañazos de película.
  drawScratches(ctx, w, h, seed, bucket);

  // 6) Viñeta fuerte.
  drawMultiplyTex(ctx, vig, w, h, 1);
  return true;
}

/** 1–2 arañazos verticales finos (líneas claras de baja alfa) según bucket. */
function drawScratches(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, bucket: number): void {
  const gate = lookHash01(seed, bucket, 0x5c4);
  // ~55 % de buckets con un arañazo, ~22 % con dos y el resto limpio.
  const count = gate < 0.55 ? 1 : gate < 0.77 ? 2 : 0;
  if (count === 0) return;
  const thick = Math.max(1, Math.round(h / 1080)); // 1 px a 1080p, 2 px a 4K
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = rgbCss(CINE_SCRATCH_RGB);
  for (let i = 0; i < count; i++) {
    const x = lookHash2(seed, bucket, 0x5c5 + i * 17) % w;
    const a = 0.05 + lookHash01(seed, bucket, 0x5c9 + i * 13) * 0.09; // 0.05..0.14
    const y0 = Math.floor(lookHash01(seed, bucket, 0x5cd + i * 7) * h * 0.25);
    const want = Math.round(h * (0.6 + lookHash01(seed, bucket, 0x5d1 + i * 5) * 0.4));
    const len = Math.max(1, Math.min(h - y0, want));
    ctx.globalAlpha = a;
    ctx.fillRect(x, y0, thick, len);
  }
}

/* ------------------------------------------------------------------ */
/* Punto de entrada                                                    */
/* ------------------------------------------------------------------ */

/**
 * Aplica el look 2D `look` sobre la escena ya pintada en `ctx`.
 *
 * @returns `true` si el pase se aplicó; `false` si no (look desconocido,
 *   dimensiones inválidas, sin DOM para texturas o cualquier error interno).
 *   En ambos casos el contexto queda restaurado a su estado previo.
 */
const lookAlphaCanvases = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

export function applyLook2d(ctx: CanvasRenderingContext2D, look: Look2dId, input: Look2dInput): boolean {
  try {
    if (!ctx || !input || !isLook2dId(look)) return false;
    const w = Math.round(Number(input.width));
    const h = Math.round(Number(input.height));
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > MAX_SIDE || h > MAX_SIDE) return false;
    // Las texturas procedurales se crean con DOM; sin él no hay pase 2D.
    if (!hasLookCanvas()) return false;

    const timeMs =
      typeof input.timeMs === "number" && Number.isFinite(input.timeMs) ? Math.max(0, input.timeMs) : 0;
    const seed =
      typeof input.seed === "number" && Number.isFinite(input.seed) ? Math.floor(input.seed) >>> 0 : 0;
    // Bucket temporal determinista: mismo (timeMs, seed, animate) ⇒ mismo píxel.
    const bucket = input.animate ? Math.floor(timeMs / LOOK2D_BUCKET_MS) : 0;

    let alpha: HTMLCanvasElement | undefined;
    if (ctx.canvas instanceof HTMLCanvasElement) {
      alpha = lookAlphaCanvases.get(ctx.canvas);
      if (!alpha) { alpha = document.createElement("canvas"); lookAlphaCanvases.set(ctx.canvas, alpha); }
      if (alpha.width !== w || alpha.height !== h) { alpha.width = w; alpha.height = h; }
      const mask = alpha.getContext("2d");
      if (mask) { mask.clearRect(0, 0, w, h); mask.drawImage(ctx.canvas, 0, 0, w, h); }
    }
    let ok = false;
    ctx.save();
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      switch (look) {
        case "negativo":
          ok = drawNegativo(ctx, w, h);
          break;
        case "cuadro":
          ok = drawCuadro(ctx, w, h, seed, bucket);
          break;
        case "rayas":
          ok = drawRayas(ctx, w, h, seed, bucket, input.accent, input.phosphor);
          break;
        case "cine":
          ok = drawCine(ctx, w, h, seed, bucket);
          break;
        default:
          ok = false;
          break;
      }
      if (ok && alpha) { ctx.globalCompositeOperation = "destination-in"; ctx.globalAlpha = 1; ctx.drawImage(alpha, 0, 0, w, h); }
    } finally {
      ctx.restore();
    }
    return ok;
  } catch {
    return false;
  }
}
