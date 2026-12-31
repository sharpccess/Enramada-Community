/**
 * TextArt gráfico del Hub aplicado a nexos (aristas y relaciones): módulo PURO.
 *
 * Comparte campos entre nodo y relación:
 *   - `linkTextGraphic?: EnramadaTextArt` (gana a `linkTextArt` / `textArt` clásico),
 *   - `linkTextLayout?: "curve" | "plate"` (por defecto `"plate"` con gráfico;
 *     sin gráfico el rótulo sigue siendo el curvo clásico).
 *
 * No importa `model` ni `render`: nunca hay ciclos. Tolera JSON sucio sin lanzar.
 */
import {
  cleanEnramadaLinkText,
  chooseLinkTextRun,
  LINK_TEXT_DEFAULT_TRACKING,
  normalizeTangentAngle,
  polylineArc,
  rectClearance,
  samplePolylineAtDistance,
  type LinkTextAdvanceFn,
  type LinkTextBox,
  type LinkTextGlyphRun,
  type LinkTextPoint,
  type LinkTextRunAnchor,
  type PolylineArc,
} from "./linkText";
import {
  cleanEnramadaTextArt,
  measureTextArtLine,
  normalizeTextArtColor,
  resolveTextArtPreset,
  serializeEnramadaTextArt,
  textArtDataUrl,
  textArtMeasure,
  textArtPreset,
  textArtSvg,
  TEXT_ART_FONTS,
  TEXT_ART_WIDTH_DEFAULT,
  type EnramadaTextArt,
  type TextArtLocale,
  type TextArtPresetDef,
} from "./textArt";
import { normLang } from "./i18nLocal";

/* ------------------------------------------------------------------ */
/* Modo de adaptación y limpieza                                       */
/* ------------------------------------------------------------------ */

export type EnramadaLinkTextLayout = "curve" | "plate";

export const ENRAMADA_LINK_TEXT_LAYOUTS: readonly EnramadaLinkTextLayout[] = ["curve", "plate"] as const;

export function cleanEnramadaLinkTextLayout(raw: unknown): EnramadaLinkTextLayout | undefined {
  return raw === "curve" || raw === "plate" ? raw : undefined;
}

export function resolveEnramadaLinkTextLayout(
  raw: unknown,
  hasGraphic: boolean,
): EnramadaLinkTextLayout {
  return cleanEnramadaLinkTextLayout(raw) ?? (hasGraphic ? "plate" : "curve");
}

function localeOf(raw: unknown): TextArtLocale {
  return normLang(typeof raw === "string" ? raw : "es");
}

const graphicCleanCache = new WeakMap<object, EnramadaTextArt | undefined>();

/**
 * Sanea un gráfico TextArt de nexo. A diferencia de `cleanEnramadaTextArt`,
 * NUNCA sustituye el texto vacío por el texto por defecto del Hub: sin texto
 * limpio (1 línea, ≤ `ENRAMADA_MAX_LINK_TEXT`) no hay gráfico de nexo.
 * Memoizado por referencia para conservar identidad entre fotogramas (WeakMap
 * de URL SVG y caché de imagen estables, sin fugas).
 */
export function cleanLinkTextGraphic(raw: unknown): EnramadaTextArt | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const cached = graphicCleanCache.get(raw);
  if (cached !== undefined) return cached;
  if (graphicCleanCache.has(raw)) return undefined;
  const base = cleanEnramadaTextArt(raw);
  const text = cleanEnramadaLinkText((raw as Record<string, unknown>).text);
  const out = base && text ? { ...base, text, align: "center" as const } : undefined;
  graphicCleanCache.set(raw, out);
  return out;
}

/** Clon superficial seguro (copia también `colors`) para patches inmutables. */
export function cloneLinkTextGraphic(g: EnramadaTextArt): EnramadaTextArt {
  return { ...g, colors: { ...g.colors } };
}

export function sameLinkTextGraphic(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  const ga = cleanLinkTextGraphic(a);
  const gb = cleanLinkTextGraphic(b);
  if (!ga || !gb) return ga === gb;
  return JSON.stringify(serializeEnramadaTextArt(ga)) === JSON.stringify(serializeEnramadaTextArt(gb));
}

/** Crea un `EnramadaTextArt` de nexo desde un preset del Hub y texto limpio. */
export function linkTextGraphicFromPreset(
  presetId: unknown,
  text: unknown,
  locale?: TextArtLocale | string | null,
): EnramadaTextArt | undefined {
  const t = cleanEnramadaLinkText(text);
  if (!t) return undefined;
  const def = textArtPreset(typeof presetId === "string" ? presetId : undefined);
  return {
    presetId: def.id,
    text: t,
    locale: localeOf(locale),
    fontSize: def.baseFontSize,
    width: TEXT_ART_WIDTH_DEFAULT,
    colors: {},
    align: "center",
  };
}

/* ------------------------------------------------------------------ */
/* Cachés puros por identidad de espec (URL SVG, medida, preset)        */
/* ------------------------------------------------------------------ */

const tightUrlCache = new WeakMap<EnramadaTextArt, string>();
const tightSvgCache = new WeakMap<EnramadaTextArt, string>();
const tightMeasureCache = new WeakMap<EnramadaTextArt, LinkTextPlateMeasure>();
const presetCache = new WeakMap<EnramadaTextArt, TextArtPresetDef>();
const advanceCache = new WeakMap<EnramadaTextArt, LinkTextAdvanceFn>();

/** Data URL SVG «tight» (recortado a una línea, alta resolución) memoizada. */
export function linkTextPlateDataUrl(g: EnramadaTextArt): string {
  let url = tightUrlCache.get(g);
  if (!url) {
    url = textArtDataUrl(g, { tight: true });
    tightUrlCache.set(g, url);
  }
  return url;
}

export function linkTextPlateSvg(g: EnramadaTextArt): string {
  let svg = tightSvgCache.get(g);
  if (!svg) {
    svg = textArtSvg(g, { tight: true });
    tightSvgCache.set(g, svg);
  }
  return svg;
}

export interface LinkTextPlateMeasure {
  /** Dimensiones intrínsecas del SVG tight (px). */
  width: number;
  height: number;
  fontSize: number;
  /** Unidades SVG por píxel de fuente del glifo (invariantes a la escala). */
  unitW: number;
  unitH: number;
  previewBg: string;
  hasPlate: boolean;
  plateFill: string;
  plateBorder?: string;
  plateRadiusEm: number;
}

/** Medida tight memoizada: `unitW`/`unitH` relacionan placa y fuente de glifo. */
export function linkTextPlateMeasure(g: EnramadaTextArt): LinkTextPlateMeasure {
  const hit = tightMeasureCache.get(g);
  if (hit) return hit;
  const m = textArtMeasure(g, { tight: true });
  const preset = presetForGraphic(g);
  const fs = Number.isFinite(m.fontSize) && m.fontSize > 0 ? m.fontSize : 240;
  const w = Number.isFinite(m.width) && m.width > 0 ? m.width : fs * 6;
  const h = Number.isFinite(m.height) && m.height > 0 ? m.height : fs * 2;
  const plate = preset.plate;
  const out: LinkTextPlateMeasure = {
    width: w,
    height: h,
    fontSize: fs,
    unitW: Math.max(0.2, w / fs),
    unitH: Math.max(0.2, h / fs),
    previewBg: m.previewBg,
    hasPlate: !!plate,
    plateFill: plate?.fill ?? preset.previewBg,
    ...(plate?.border ? { plateBorder: plate.border } : {}),
    plateRadiusEm: plate ? plate.radiusEm : 0.5,
  };
  tightMeasureCache.set(g, out);
  return out;
}

/** Preset con overrides de color del gráfico aplicados (memoizado). */
export function presetForGraphic(g: EnramadaTextArt): TextArtPresetDef {
  const hit = presetCache.get(g);
  if (hit) return hit;
  const resolved = resolveTextArtPreset(textArtPreset(g.presetId), g.colors);
  presetCache.set(g, resolved);
  return resolved;
}

/** Texto de curva: respeta mayúsculas del preset y tope de nexo (≤60, 1 línea). */
export function linkTextGraphicCurveText(g: EnramadaTextArt): string {
  const preset = textArtPreset(g.presetId);
  const raw = preset.uppercase ? String(g.text ?? "").toUpperCase() : String(g.text ?? "");
  return cleanEnramadaLinkText(raw) ?? "";
}

export function linkTextGraphicFontStack(g: EnramadaTextArt): string {
  const def = TEXT_ART_FONTS[textArtPreset(g.presetId).font] ?? TEXT_ART_FONTS.sans;
  return [...def.stack, def.generic].join(", ");
}

export function linkTextGraphicCssFont(g: EnramadaTextArt, fontPx: number): string {
  const preset = textArtPreset(g.presetId);
  const fs = Number.isFinite(fontPx) && fontPx > 0 ? fontPx : 13;
  const italic = preset.italic ? "italic " : "";
  const stack = linkTextGraphicFontStack(g);
  return `${italic}${preset.weight} ${fs.toFixed(2)}px ${stack}`;
}

/** Avance por glifo lineal en `fontSize` (misma familia/peso ancho del preset). */
export function linkTextGraphicAdvance(g: EnramadaTextArt): LinkTextAdvanceFn {
  let fn = advanceCache.get(g);
  if (fn) return fn;
  const font = textArtPreset(g.presetId).font;
  fn = (ch: string, _index: number, fontSize: number) =>
    measureTextArtLine(ch, fontSize, font, 0);
  advanceCache.set(g, fn);
  return fn;
}

/** Opciones de run curvo del gráfico (tracking/bandHalf/advance del preset). */
export function linkTextGraphicCurveMetrics(
  g: EnramadaTextArt,
  fontSize = 13,
): { fontSize: number; tracking: number; advanceOf: LinkTextAdvanceFn; bandHalf: number } {
  const fs = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 13;
  const preset = textArtPreset(g.presetId);
  return {
    fontSize: fs,
    tracking: Number.isFinite(preset.letterSpacingEm) ? preset.letterSpacingEm * fs : LINK_TEXT_DEFAULT_TRACKING,
    advanceOf: linkTextGraphicAdvance(g),
    bandHalf: fs * 0.74,
  };
}

/** Run curvo del gráfico siguiendo la curva por longitud de arco. */
export function chooseLinkTextCurveGraphic(
  pts: readonly LinkTextPoint[],
  graphic: EnramadaTextArt,
  obstacles: readonly LinkTextBox[],
  opts: {
    t?: number | null;
    fontSize?: number;
    maxFrac?: number;
    minT?: number;
    maxT?: number;
    preferredT?: number;
    lockPosition?: boolean;
    strictCurve?: boolean;
    angleWindowPx?: number;
    noFit?: boolean;
  } = {},
): LinkTextRunAnchor | null {
  const text = linkTextGraphicCurveText(graphic);
  if (!text) return null;
  const m = linkTextGraphicCurveMetrics(graphic, opts.fontSize ?? 13);
  return chooseLinkTextRun(pts, text, obstacles, {
    fontSize: m.fontSize,
    tracking: m.tracking,
    advanceOf: m.advanceOf,
    maxFrac: Number.isFinite(opts.maxFrac) ? opts.maxFrac : 0.8,
    bandHalf: m.bandHalf,
    t: opts.t ?? null,
    ...(opts.minT !== undefined ? { minT: opts.minT } : {}),
    ...(opts.maxT !== undefined ? { maxT: opts.maxT } : {}),
    ...(opts.preferredT !== undefined ? { preferredT: opts.preferredT } : {}),
    ...(opts.lockPosition !== undefined ? { lockPosition: opts.lockPosition } : {}),
    ...(opts.strictCurve !== undefined ? { strictCurve: opts.strictCurve } : {}),
    ...(opts.angleWindowPx !== undefined ? { angleWindowPx: opts.angleWindowPx } : {}),
    ...(opts.noFit === true ? { noFit: true } : {}),
  });
}

/* ------------------------------------------------------------------ */
/* Placa: ángulo tangente local y colocación libre de cajas             */
/* ------------------------------------------------------------------ */

/** Máximo giro de placa respecto a la horizontal (lectura siempre cómoda). */
export const LINK_TEXT_PLATE_MAX_ANGLE_DEG = 80;
export const LINK_TEXT_PLATE_MAX_ANGLE = (LINK_TEXT_PLATE_MAX_ANGLE_DEG * Math.PI) / 180;

/**
 * Normaliza el ángulo de una placa para que el texto nunca quede boca abajo:
 * envuelve en (-π, π], voltea 180° si cae fuera de (-π/2, π/2] y recorta a
 * ±`maxDeg` (80° por defecto). Siempre finito (`NaN`/`Infinity` → 0).
 */
export function normalizeLinkTextPlateAngle(angle: number, maxDeg = LINK_TEXT_PLATE_MAX_ANGLE_DEG): number {
  const limitDeg = Number.isFinite(maxDeg) ? Math.max(10, Math.min(89, maxDeg)) : LINK_TEXT_PLATE_MAX_ANGLE_DEG;
  const limit = (limitDeg * Math.PI) / 180;
  if (!Number.isFinite(angle)) return 0;
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (!Number.isFinite(a)) return 0;
  const norm = normalizeTangentAngle(a);
  const out = Math.max(-limit, Math.min(limit, norm));
  return Object.is(out, -0) ? 0 : out;
}

/**
 * Tangente media LOCAL de la curva en la fracción `t` (ventana centrada en el
 * punto de arco `t`, no sólo el segmento de la polilínea), normalizada.
 */
export function linkTextPlateLocalTangentAngle(
  arc: PolylineArc,
  t: number,
  windowPx = 48,
  maxDeg = LINK_TEXT_PLATE_MAX_ANGLE_DEG,
): number {
  if (!(arc.total > 0)) return 0;
  const frac = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0.5;
  const s = arc.total * frac;
  const win = Math.max(8, Math.min(arc.total, Number.isFinite(windowPx) && windowPx > 0 ? windowPx : 48));
  const pa = samplePolylineAtDistance(arc, Math.max(0, s - win / 2));
  const pb = samplePolylineAtDistance(arc, Math.min(arc.total, s + win / 2));
  if (pa && pb && Math.hypot(pb.x - pa.x, pb.y - pa.y) > 1e-3) {
    return normalizeLinkTextPlateAngle(Math.atan2(pb.y - pa.y, pb.x - pa.x), maxDeg);
  }
  const mid = samplePolylineAtDistance(arc, s);
  return normalizeLinkTextPlateAngle(mid ? mid.angle : 0, maxDeg);
}

function clamp01Num(v: number, fallback: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
}

function numOrPos(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;
}

function boxValid(b: LinkTextBox | null | undefined): b is LinkTextBox {
  return !!b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.w) && Number.isFinite(b.h);
}

/** Intervalos `[t0, t1]` del arco cuyo punto central no cae dentro de obstáculos. */
export function linkTextFreeIntervals(
  arc: PolylineArc,
  obstacles: readonly LinkTextBox[],
  padPx = 6,
  steps = 96,
): Array<{ t0: number; t1: number }> {
  if (!(arc.total > 1) || arc.pts.length < 2) return [];
  const n = Math.max(16, Math.min(256, Math.floor(steps)));
  const pad = Math.max(0, Number.isFinite(padPx) ? padPx : 6);
  const boxes = Array.isArray(obstacles) ? obstacles.filter(boxValid) : [];
  if (boxes.length === 0) return [{ t0: 0, t1: 1 }];
  const free: boolean[] = [];
  for (let i = 0; i <= n; i++) {
    const p = samplePolylineAtDistance(arc, (arc.total * i) / n);
    if (!p) {
      free.push(false);
      continue;
    }
    let inside = false;
    for (const b of boxes) {
      if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) {
        inside = true;
        break;
      }
    }
    free.push(!inside);
  }
  const out: Array<{ t0: number; t1: number }> = [];
  let start = -1;
  for (let i = 0; i <= n; i++) {
    if (i < n && free[i]) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      const t0 = Math.max(0, (start - 0.5) / n);
      const t1 = Math.min(1, (i - 0.5) / n);
      if (t1 > t0 + 1e-4) out.push({ t0, t1 });
      start = -1;
    }
  }
  return out;
}

export interface LinkTextPlatePlan {
  /** Centro de la placa en mundo. */
  x: number;
  y: number;
  /** Ancho y alto dibujados en mundo (sin rotar). */
  w: number;
  h: number;
  /** Ángulo de giro en radianes (lectura legible, ≤80°). */
  angle: number;
  /** Fracción 0..1 efectiva sobre la longitud de arco. */
  t: number;
  /** Tamaño de fuente de glifo equivalente en mundo (px). */
  fontSize: number;
  /** AABB ocupado en mundo. */
  box: LinkTextBox;
  fits: boolean;
  manual: boolean;
  clearance: number;
}

export interface PlanLinkTextPlateOptions {
  /** Posición manual 0..1 (`linkTextT` o `labelT`); null/ausente = automática. */
  manualT?: number | null;
  /** Tamaño de fuente de glifo objetivo en mundo (default 13). */
  fontSize?: number;
  /** Fracción máxima del tramo libre usable que puede ocupar (default 0.5). */
  maxFreeFrac?: number;
  /** Tope absoluto respecto a la longitud total del nexo (default 0.55). */
  maxArcFrac?: number;
  /** Escala mínima de fuente antes de recortar ancho (default 0.62). */
  minFontScale?: number;
  minT?: number;
  maxT?: number;
  preferredT?: number;
  /** Margen extra de colisión (px; default 3). */
  pad?: number;
  /** Límite de giro en grados (default 80). */
  maxAngleDeg?: number;
  /** Conserva exactamente `fontSize` sin capar por tramo libre ni reducir por `minFontScale`. */
  noFit?: boolean;
}

/**
 * Planifica una placa TextArt anclada a la curva:
 *  - máx. `maxFreeFrac` (45–55 %, default 50 %) del tramo libre de cajas y
 *    como mucho `maxArcFrac` (55 %) del arco total;
 *  - respeta posición manual (`manualT`), recolocando al hueco libre más cercano
 *    sólo si cae sobre una caja;
 *  - rotación = tangente media local normalizada (nunca boca abajo).
 */
export function planLinkTextPlate(
  pts: readonly LinkTextPoint[],
  graphic: EnramadaTextArt,
  obstacles: readonly LinkTextBox[],
  opts: PlanLinkTextPlateOptions = {},
): LinkTextPlatePlan {
  const arc = polylineArc(pts);
  const m = linkTextPlateMeasure(graphic);
  const ratio = m.unitH / m.unitW;
  const fsBase = Math.max(6, Math.min(48, numOrPos(opts.fontSize, 13)));
  const maxFreeFrac = Math.max(0.45, Math.min(0.55, numOrPos(opts.maxFreeFrac, 0.5)));
  const maxArcFrac = Math.max(0.2, Math.min(0.85, numOrPos(opts.maxArcFrac, 0.55)));
  const minScale = Math.max(0.3, Math.min(1, numOrPos(opts.minFontScale, 0.62)));
  const fsMin = Math.min(fsBase, Math.max(8, fsBase * minScale));
  const pad = Math.max(0, numOrPos(opts.pad, 3));
  const maxDeg = opts.maxAngleDeg;

  const manualInput =
    typeof opts.manualT === "number" && Number.isFinite(opts.manualT) ? clamp01Num(opts.manualT, 0.5) : null;

  if (!(arc.total > 1)) {
    const w = Math.max(8, fsBase * m.unitW);
    const h = w * ratio;
    const cx = arc.pts[0]?.x ?? 0;
    const cy = arc.pts[0]?.y ?? 0;
    return {
      x: cx,
      y: cy,
      w,
      h,
      angle: 0,
      t: 0.5,
      fontSize: w / m.unitW,
      box: { x: cx - w / 2, y: cy - h / 2, w, h },
      fits: false,
      manual: manualInput !== null,
      clearance: 0,
    };
  }

  let eMinX = Infinity;
  let eMinY = Infinity;
  let eMaxX = -Infinity;
  let eMaxY = -Infinity;
  for (const p of arc.pts) {
    if (p.x < eMinX) eMinX = p.x;
    if (p.y < eMinY) eMinY = p.y;
    if (p.x > eMaxX) eMaxX = p.x;
    if (p.y > eMaxY) eMaxY = p.y;
  }
  const reach = m.unitW * fsBase * 0.5 + 80;
  const boxesAll = Array.isArray(obstacles) ? obstacles.filter(boxValid) : [];
  const boxes = boxesAll.filter(
    (b) => b.x <= eMaxX + reach && b.x + b.w >= eMinX - reach && b.y <= eMaxY + reach && b.y + b.h >= eMinY - reach,
  );

  /* Tramo libre de cajas de nodos/etiquetas para dimensionar y centrar. */
  const intervals = linkTextFreeIntervals(arc, boxesAll, 8, 96);
  const pickInterval = (targetT: number): { t0: number; t1: number } | null => {
    if (intervals.length === 0) return null;
    let best = intervals[0];
    let bestScore = -Infinity;
    for (const iv of intervals) {
      const len = (iv.t1 - iv.t0) * arc.total;
      const mid = (iv.t0 + iv.t1) / 2;
      const inside = targetT >= iv.t0 && targetT <= iv.t1 ? 400 : 0;
      const score = len + inside - Math.abs(mid - targetT) * arc.total * 1.4;
      if (score > bestScore) {
        bestScore = score;
        best = iv;
      }
    }
    return best;
  };

  const iv = pickInterval(manualInput ?? (Number.isFinite(opts.preferredT) ? (opts.preferredT as number) : 0.5));
  const freeLenPx = iv ? Math.max(1, (iv.t1 - iv.t0) * arc.total) : arc.total * 0.78;
  const maxW = Math.min(freeLenPx * maxFreeFrac, arc.total * maxArcFrac);
  let w = Math.min(fsBase * m.unitW, maxW);
  if (opts.noFit === true) {
    w = Math.max(8, fsBase * m.unitW);
  } else {
    const floorW = Math.min(fsMin * m.unitW, freeLenPx * 0.92, arc.total * 0.9);
    if (w < floorW) w = floorW;
    w = Math.max(8, Number.isFinite(w) ? w : 48);
  }
  const h = Math.max(8, w * ratio);
  const fontSize = w / m.unitW;
  const halfT = Math.min(0.48, (w * 0.5) / arc.total);

  const evalAt = (fraction: number): LinkTextPlatePlan => {
    const t = Math.max(halfT, Math.min(1 - halfT, clamp01Num(fraction, 0.5)));
    const p = samplePolylineAtDistance(arc, t * arc.total) ?? { x: 0, y: 0, angle: 0 };
    const angle = linkTextPlateLocalTangentAngle(arc, t, Math.max(w * 0.85, 36), maxDeg);
    const ca = Math.abs(Math.cos(angle));
    const sa = Math.abs(Math.sin(angle));
    const bw = w * ca + h * sa;
    const bh = w * sa + h * ca;
    const box: LinkTextBox = { x: p.x - bw / 2, y: p.y - bh / 2, w: bw, h: bh };
    const probe: LinkTextBox = { x: box.x - pad, y: box.y - pad, w: box.w + pad * 2, h: box.h + pad * 2 };
    let clearance = 1000;
    for (const ob of boxes) {
      const gap = rectClearance(probe, ob);
      if (gap < clearance) clearance = gap;
    }
    if (boxes.length === 0) clearance = 1000;
    return {
      x: p.x,
      y: p.y,
      w,
      h,
      angle,
      t,
      fontSize,
      box,
      fits: clearance >= 0,
      manual: false,
      clearance: Number.isFinite(clearance) ? clearance : 0,
    };
  };

  if (manualInput !== null) {
    const direct = evalAt(manualInput);
    direct.manual = true;
    if (direct.fits || boxes.length === 0) return direct;
    const steps = 49;
    let best: LinkTextPlatePlan | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < steps; i++) {
      const cand = evalAt(i / (steps - 1));
      if (!cand.fits) continue;
      const d = Math.abs(cand.t - direct.t);
      if (d < bestDist - 1e-9) {
        bestDist = d;
        best = cand;
      }
    }
    if (best) {
      best.manual = true;
      return best;
    }
    return direct;
  }

  const prefT = iv
    ? Math.max(iv.t0, Math.min(iv.t1, Number.isFinite(opts.preferredT) ? (opts.preferredT as number) : (iv.t0 + iv.t1) / 2))
    : clamp01Num(opts.preferredT ?? 0.5, 0.5);
  const candidates: number[] = [];
  const minT = Math.max(0, Math.min(1, Number.isFinite(opts.minT) ? (opts.minT as number) : 0.18));
  const maxT = Math.max(minT, Math.min(1, Number.isFinite(opts.maxT) ? (opts.maxT as number) : 0.82));
  const samples = 29;
  for (let i = 0; i < samples; i++) candidates.push(minT + ((maxT - minT) * i) / (samples - 1));
  if (iv) {
    for (let i = 0; i < 17; i++) candidates.push(iv.t0 + ((iv.t1 - iv.t0) * i) / 16);
  }

  let best: LinkTextPlatePlan | null = null;
  let bestScore = -Infinity;
  for (const frac of candidates) {
    const cand = evalAt(frac);
    const score =
      (cand.fits ? 1000 + Math.min(cand.clearance, 120) * 0.2 : Math.max(-100, cand.clearance) * 10) -
      Math.abs(cand.t - prefT) * 240;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best ?? evalAt(prefT);
}

/** Run sintético de colisión/posición para una placa (box = AABB de la placa). */
export function linkTextPlateSyntheticRun(
  plan: LinkTextPlatePlan,
  pts: readonly LinkTextPoint[],
  sourceText: string,
): LinkTextGlyphRun {
  const arc = polylineArc(pts);
  const totalWidth = Number.isFinite(plan.w) && plan.w > 0 ? plan.w : 0;
  const centerArc = arc.total > 0 ? plan.t * arc.total : 0;
  return {
    text: sourceText,
    sourceText,
    fontSize: plan.fontSize,
    tracking: 0,
    glyphs: [],
    arc,
    totalWidth,
    centerArc,
    t: plan.t,
    startArc: centerArc - totalWidth / 2,
    endArc: centerArc + totalWidth / 2,
    box: { ...plan.box },
    perpOffset: 0,
    x: plan.x,
    y: plan.y,
    angle: plan.angle,
    fallback: false,
    truncated: false,
    fontScale: 1,
    halfHeight: plan.h / 2,
    widths: [],
  };
}

/** Tono sólido de fallback para la curva gráfica (hex #rrggbb garantizado). */
export function linkTextGraphicSolidColor(g: EnramadaTextArt): string {
  const preset = presetForGraphic(g);
  const fill = typeof preset.fill === "string" ? preset.fill : preset.fill.from;
  return normalizeTextArtColor(fill) ?? "#ffffff";
}

