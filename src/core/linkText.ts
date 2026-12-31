/**
 * Tropikal Enramada — TEXTO DEL NEXO (`linkText`) con acabado normal y text-art.
 *
 * Módulo PURO y determinista (sin DOM obligatorio, sin importar `render.ts`
 * para evitar ciclos; de `model.ts` sólo importa TIPOS). Reúne:
 *   - tipos/constantes del campo (`EnramadaLinkTextArt`, `ENRAMADA_LINK_TEXT_ARTS`),
 *   - limpieza tolerante (`cleanEnramadaLinkText`, `cleanEnramadaLinkTextArt`),
 *   - catálogo de los 10 estilos procedurales con etiquetas ES/EN,
 *   - resolución D1/D2 (`resolveLinkTextArt`: normal por defecto · "auto" por
 *     tema/familia · id explícito = override; `defaultArtForTheme` para los 28
 *     temas/mundos; `preferredArtForLink` para los 19 nexos),
 *   - color/contraste WCAG (`parseCssColor`, `contrastRatio`, `linkTextPaletteFor`),
 *   - hash determinista propio (FNV-1a) para variación por `seed` + `node.id`,
 *   - geometría pura de anclaje sobre la polilínea del nexo (muestreo por
 *     longitud de arco y colisión con cajas de nodo).
 */
import type { EnramadaLink, EnramadaThemeName } from "./model";

/* ------------------------------------------------------------------ */
/* Tipos y constantes del campo                                        */
/* ------------------------------------------------------------------ */

/** Acabado del texto del nexo: ausente/"none" = etiqueta normal (default D1);
 *  "auto" = lo decide el tema/familia del nexo (D2); id explícito = override. */
export type EnramadaLinkTextArt =
  | "none"
  | "auto"
  | "wrapped"
  | "carved"
  | "leaves"
  | "neon"
  | "crystal"
  | "ribbon"
  | "tag"
  | "ink"
  | "engraved"
  | "pixel";

/** Los 10 estilos text-art procedurales (ids explícitos). */
export type EnramadaLinkTextStyleId = Exclude<EnramadaLinkTextArt, "none" | "auto">;

export const ENRAMADA_LINK_TEXT_ARTS: readonly EnramadaLinkTextStyleId[] = [
  "wrapped",
  "carved",
  "leaves",
  "neon",
  "crystal",
  "ribbon",
  "tag",
  "ink",
  "engraved",
  "pixel",
] as const;

/** Todos los valores válidos del campo `linkTextArt` ("none" · "auto" · 10 estilos). */
export const ENRAMADA_LINK_TEXT_ART_IDS: readonly EnramadaLinkTextArt[] = [
  "none",
  "auto",
  ...ENRAMADA_LINK_TEXT_ARTS,
] as const;

/** Tope del rótulo semántico del nexo (caracteres, una línea). */
export const ENRAMADA_MAX_LINK_TEXT = 60;

/** Rango de la posición manual del rótulo (`linkTextT`, fracción 0..1 por
 *  longitud de arco del nexo; ausente = posición automática). */
export const ENRAMADA_LINK_TEXT_T_MIN = 0;
export const ENRAMADA_LINK_TEXT_T_MAX = 1;
export const ENRAMADA_LINK_TEXT_T_DEFAULT = 0.5;

/** Umbrales LOD de dibujo (zoom de cámara): por debajo de ART_MIN_ZOOM el arte
 *  se degrada a etiqueta normal; por debajo de MIN_ZOOM no se dibuja el rótulo. */
export const ENRAMADA_LINK_TEXT_ART_MIN_ZOOM = 0.55;
export const ENRAMADA_LINK_TEXT_MIN_ZOOM = 0.3;

/** Los 28 temas/mundos con identidad visual (18 temas + 10 mundos). */
export const ENRAMADA_LINK_TEXT_THEMES: readonly EnramadaThemeName[] = [
  "neon",
  "aurora",
  "plasma",
  "abisal",
  "nebulosa",
  "solaris",
  "espectro",
  "tormenta",
  "prisma",
  "bosque",
  "cobre",
  "tinta",
  "pizarra",
  "consejo",
  "fintech",
  "editorial",
  "rejilla",
  "mecha",
  "alien",
  "halloween",
  "navidad",
  "amor",
  "guerra",
  "terror",
  "alegria",
  "fiesta",
  "accion",
  "muertos",
] as const;

/** Los 20 nexos del modelo (copia local tipada para no importar valores de model.ts). */
const ALL_LINK_IDS: readonly EnramadaLink[] = [
  "trunk",
  "cable",
  "energy",
  "vine",
  "ribbon",
  "chain",
  "bolt",
  "tentacle",
  "coral",
  "nerve",
  "spine",
  "bark",
  "liana",
  "neon",
  "crystal",
  "articulado",
  "estela",
  "snake",
  "transformer",
  "pellets",
] as const;

const ALL_THEME_IDS: readonly EnramadaThemeName[] = ENRAMADA_LINK_TEXT_THEMES;

/* ------------------------------------------------------------------ */
/* Modo de rótulo del nexo (A8): pastilla clásica u orgánico decreciente */
/* ------------------------------------------------------------------ */

export type EnramadaLinkTextMode = "badge" | "organico";
export const ENRAMADA_LINK_TEXT_MODES: readonly EnramadaLinkTextMode[] = ["badge", "organico"] as const;
export const ENRAMADA_ORGANIC_MAX_CHARS = 16;
export const ENRAMADA_ORGANIC_MAX_WORDS = 2;
export const ENRAMADA_ORGANIC_MIN_SCALE = 0.55;
export const ENRAMADA_ORGANIC_MAX_FRAC = 0.8;
export const ENRAMADA_ORGANIC_END_ALPHA = 0.85;
/** Factor de altura inicial del modo orgánico respecto al rótulo normal:
 *  alinea el lienzo (13 px base) con la base tipográfica del póster (18 px). */
export const ENRAMADA_ORGANIC_FONT_FACTOR = 18 / 13;

/** Limpia `linkTextMode`: "badge" (por defecto) | "organico"; basura → undefined. */
export function cleanEnramadaLinkTextMode(raw: unknown): EnramadaLinkTextMode | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (s === "badge") return "badge";
  if (s === "organico" || s === "organic") return "organico";
  return undefined;
}

/** ¿El rótulo cumple la regla orgánica (máx. 2 palabras y 16 caracteres)? */
export function organicLinkLabelEligible(text: unknown): boolean {
  const s = typeof text === "string" ? cleanEnramadaLinkText(text) : undefined;
  if (!s) return false;
  const chars = Array.from(s).length;
  const words = s.split(/\s+/).filter(Boolean).length;
  return chars <= ENRAMADA_ORGANIC_MAX_CHARS && words <= ENRAMADA_ORGANIC_MAX_WORDS;
}

/** Factor de altura/opacidad del modo orgánico a lo largo del rótulo (u 0..1).
 *  Caída rápida al inicio y cola lenta (raíz) hasta el piso legible de 55 %. */
export function organicLinkTextScale(u: number): number {
  const t = clamp01(u);
  const k = (Math.exp(-3.6 * t) - Math.exp(-3.6)) / (1 - Math.exp(-3.6));
  return ENRAMADA_ORGANIC_MIN_SCALE + (1 - ENRAMADA_ORGANIC_MIN_SCALE) * clamp01(k);
}

/** Opacidad del modo orgánico: 100 % al inicio → ~85 % al final. */
export function organicLinkTextAlpha(u: number): number {
  return 1 - (1 - ENRAMADA_ORGANIC_END_ALPHA) * clamp01(u);
}

/** Glifo del modo orgánico: tamaño y opacidad decrecientes a lo largo del arco. */
export interface OrganicLinkGlyph extends LinkTextGlyph {
  /** Tamaño efectivo del glifo (px) tras la caída orgánica. */
  fontSize: number;
  /** Progreso 0..1 a lo largo del recorrido (para altura/opacidad). */
  u: number;
  /** Multiplicador de opacidad local (1 → ~0.85). */
  alpha: number;
}

/** Resultado del trazado orgánico decreciente de un rótulo de nexo. */
export interface OrganicLinkRun {
  text: string;
  /** Tamaño inicial del primer glifo (px) tras ajuste para caber en ≤80 % del arco. */
  fontSize: number;
  tracking: number;
  glyphs: OrganicLinkGlyph[];
  arc: PolylineArc;
  totalWidth: number;
  startArc: number;
  endArc: number;
  t: number;
  box: LinkTextBox;
  fontScale: number;
  /** true = se acortó el tramo para no tocar la caja del nodo destino. */
  limitedByDestination: boolean;
}

/**
 * Trazado orgánico decreciente (A8): letras sobre la curva real del nexo,
 * rotadas por la tangente, de 100 % a ~56 % de altura (piso 55 %) con caída
 * rápida al origen y cola lenta, opacidad 100 % → ~85 %, ocupando como máximo
 * el 80 % inicial del recorrido y sin invadir la caja del nodo destino.
 * Devuelve null si el texto no es elegible o la curva es demasiado corta
 * (el llamador cae al rótulo normal tipo píldora).
 */
export function planOrganicLinkRun(
  pts: readonly LinkTextPoint[],
  text: string,
  initialFontSize: number,
  opts: {
    advanceOf?: LinkTextAdvanceFn;
    tracking?: number;
    maxFrac?: number;
    destinationBox?: LinkTextBox | null;
    originBox?: LinkTextBox | null;
    /** Avance extra (px) tras despejar el origen para separar rótulos hermanos. */
    startOffset?: number;
    minArc?: number;
    margin?: number;
  } = {},
): OrganicLinkRun | null {
  const clean = cleanEnramadaLinkText(text);
  if (!clean || !organicLinkLabelEligible(clean)) return null;
  const arc = polylineArc(pts);
  const minArc = Number.isFinite(opts.minArc) ? Math.max(6, opts.minArc as number) : 16;
  if (!(arc.total >= minArc)) return null;
  const initialFs = Number.isFinite(initialFontSize) && initialFontSize > 0 ? initialFontSize : 13;
  const advanceOf = typeof opts.advanceOf === "function" ? opts.advanceOf : defaultLinkTextAdvance;
  const tracking = Number.isFinite(opts.tracking) ? (opts.tracking as number) : LINK_TEXT_DEFAULT_TRACKING;
  const maxFrac = Math.max(0.25, Math.min(0.95, Number.isFinite(opts.maxFrac) ? (opts.maxFrac as number) : ENRAMADA_ORGANIC_MAX_FRAC));
  const chars = Array.from(clean).map((ch) => (ch === "\u00a0" ? " " : ch));
  const destBox = opts.destinationBox ?? null;
  const originBox = opts.originBox ?? null;
  const clearMargin = Number.isFinite(opts.margin) ? Math.max(0, opts.margin as number) : 7;

  const layout = (fsInit: number, fracLimit: number, startDist: number): { glyphs: OrganicLinkGlyph[]; endArc: number; totalWidth: number; widths: number[]; limited: boolean } | null => {
    const cap = arc.total * fracLimit;
    if (!(cap - startDist > 4)) return null;
    let cursor = startDist;
    const glyphs: OrganicLinkGlyph[] = [];
    const widths: number[] = [];
    let limited = false;
    const n = chars.length;
    /* Si el tramo avanza hacia la izquierda, las letras se disponen en orden
       inverso para leerse de izquierda a derecha con glifos erguidos; el alto
       y la opacidad siguen anclados al origen del nexo (u por distancia). */
    const startSample = samplePolylineAtDistance(arc, startDist);
    const capSample = samplePolylineAtDistance(arc, Math.min(arc.total, cap));
    const flipOrder = !!startSample && !!capSample && capSample.x < startSample.x - 1;
    const pending: Array<{
      ch: string;
      index: number;
      isSpace: boolean;
      u: number;
      fs: number;
      w: number;
      adv: number;
      forwardCenter: number;
    }> = [];
    for (let i = 0; i < n; i++) {
      const ch = chars[i];
      const isSpace = ch === " ";
      /* u local al rótulo: letra más cercana al origen 100 % y la más lejana
         ~56 % (piso 55 %) con caída rápida al origen y cola lenta,
         independiente del largo total del nexo. */
      const u = n <= 1 ? 0 : flipOrder ? (n - 1 - i) / (n - 1) : i / (n - 1);
      const fs = Math.max(4, fsInit * organicLinkTextScale(u));
      let w = isSpace ? Math.max(fs * 0.32, advanceOf(" ", i, fs)) : advanceOf(ch, i, fs);
      if (!(w > 0)) w = fs * (isSpace ? 0.32 : 0.56);
      const trk = tracking * (fs / 13);
      const adv = w + trk;
      if (cursor + adv > cap + 0.01) {
        if (i === 0) return null;
        limited = true;
        break;
      }
      pending.push({ ch, index: i, isSpace, u, fs, w, adv, forwardCenter: cursor + adv / 2 });
      cursor += adv;
    }
    if (pending.length === 0) return null;
    const total = cursor - startDist;
    for (const item of pending) {
      const center = flipOrder ? 2 * startDist + total - item.forwardCenter : item.forwardCenter;
      const sample = samplePolylineAtDistance(arc, center);
      if (!sample) return null;
      let angle = sample.angle;
      while (angle > Math.PI / 2) angle -= Math.PI;
      while (angle <= -Math.PI / 2) angle += Math.PI;
      glyphs.push({
        ch: item.ch,
        index: item.index,
        x: sample.x,
        y: sample.y,
        angle,
        arc: center,
        advance: item.adv,
        width: item.w,
        row: 0,
        space: item.isSpace,
        fontSize: item.fs,
        u: item.u,
        alpha: organicLinkTextAlpha(item.u),
      });
      widths.push(item.w);
    }
    return { glyphs, endArc: cursor, totalWidth: total, widths, limited };
  };

  const hasCollision = (glyphs: OrganicLinkGlyph[]): boolean => {
    if (!destBox) return false;
    for (const gl of glyphs) {
      if (gl.space) continue;
      const hw = gl.width / 2 + 1.5;
      const hh = gl.fontSize * 0.55 + 1.2;
      const c = Math.abs(Math.cos(gl.angle));
      const s = Math.abs(Math.sin(gl.angle));
      const ex = hw * c + hh * s;
      const ey = hw * s + hh * c;
      const gb: LinkTextBox = { x: gl.x - ex, y: gl.y - ey, w: ex * 2, h: ey * 2 };
      const ix = Math.min(gb.x + gb.w, destBox.x + destBox.w) - Math.max(gb.x, destBox.x);
      const iy = Math.min(gb.y + gb.h, destBox.y + destBox.h) - Math.max(gb.y, destBox.y);
      if (ix > -clearMargin && iy > -clearMargin) return true;
    }
    return false;
  };

  /* Arranca separado del origen (y fuera de la caja del nodo padre si la
     polilínea nace en su centro) para que el rótulo no quede tapado por el
     nodo origen ni se apilen las primeras letras de varios nexos hermanos;
     el texto sigue ocupando como máximo el 80 % inicial del trazado. */
  let startDist = Math.min(arc.total * 0.18, 64);
  const extraStart = Number.isFinite(opts.startOffset) ? Math.max(0, opts.startOffset as number) : 0;
  if (originBox) {
    const ob = { x: originBox.x - clearMargin, y: originBox.y - clearMargin, w: originBox.w + clearMargin * 2, h: originBox.h + clearMargin * 2 };
    const insideOrigin = (d: number): boolean => {
      const sp = samplePolylineAtDistance(arc, d);
      if (!sp) return false;
      return sp.x >= ob.x && sp.x <= ob.x + ob.w && sp.y >= ob.y && sp.y <= ob.y + ob.h;
    };
    if (insideOrigin(startDist)) {
      let d = startDist;
      const step = 2;
      const limitD = Math.min(arc.total, arc.total * maxFrac - 4);
      let exitD = -1;
      while (d <= limitD) {
        if (!insideOrigin(d)) { exitD = d; break; }
        d += step;
      }
      if (exitD < 0) return null;
      startDist = Math.min(arc.total - 4, exitD + Math.max(4, initialFs * 0.45));
    }
  }
  if (extraStart > 0) startDist = Math.min(arc.total * maxFrac - 4, startDist + extraStart);
  if (startDist >= arc.total * maxFrac - 4) return null;
  let frac = maxFrac;
  let result: ReturnType<typeof layout> = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    result = layout(initialFs, frac, startDist);
    if (!result) return null;
    if (!hasCollision(result.glyphs)) break;
    frac *= 0.82;
    if (frac < 0.25) return null;
    result = null;
  }
  if (!result) return null;
  /* Si el texto no cabe en el tramo permitido, reduce la fuente inicial de forma
   * uniforme (mantiene la proporción L > M > S porque todas parten del mismo
   * tamaño pedido); si aun así no cabe, el llamador cae al rótulo normal. */
  let fitScale = 1;
  let finalRun = result;
  for (let attempt = 0; attempt < 4 && finalRun.limited; attempt++) {
    const cap = arc.total * frac - startDist;
    if (!(cap > 4)) return null;
    const ratio = Math.max(0.45, Math.min(0.92, cap / Math.max(1, finalRun.totalWidth)));
    fitScale *= ratio;
    const next = layout(initialFs * fitScale, frac, startDist);
    if (!next) return null;
    if (hasCollision(next.glyphs)) {
      frac *= 0.82;
      if (frac < 0.25) return null;
      finalRun = layout(initialFs * fitScale, frac, startDist) ?? finalRun;
      continue;
    }
    finalRun = next;
  }
  if (finalRun.limited) return null;
  /* Caja AABB de todos los glifos girados. */
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const gl of finalRun.glyphs) {
    if (gl.space) continue;
    const hw = gl.width / 2 + 1;
    const hh = gl.fontSize * 0.56 + 1;
    const c = Math.abs(Math.cos(gl.angle));
    const s = Math.abs(Math.sin(gl.angle));
    const ex = hw * c + hh * s;
    const ey = hw * s + hh * c;
    minX = Math.min(minX, gl.x - ex);
    minY = Math.min(minY, gl.y - ey);
    maxX = Math.max(maxX, gl.x + ex);
    maxY = Math.max(maxY, gl.y + ey);
  }
  if (!Number.isFinite(minX)) minX = minY = maxX = maxY = 0;
  const centerArc = (startDist + finalRun.endArc) / 2;
  const box: LinkTextBox = { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
  return {
    text: clean,
    fontSize: initialFs * fitScale,
    tracking,
    glyphs: finalRun.glyphs,
    arc,
    totalWidth: finalRun.totalWidth,
    startArc: startDist,
    endArc: finalRun.endArc,
    t: arc.total > 0 ? Math.max(0, Math.min(1, centerArc / arc.total)) : 0,
    box,
    fontScale: fitScale,
    limitedByDestination: finalRun.limited,
  };
}

/* ------------------------------------------------------------------ */
/* Limpieza tolerante                                                  */
/* ------------------------------------------------------------------ */

/**
 * Limpia el texto semántico del nexo: quita caracteres de control (incluidos
 * saltos de línea y formato invisible), colapsa espacios a uno, recorta y
 * limita a 60 caracteres. `""`/basura → `undefined` (ausente). Es texto plano:
 * nunca HTML (se dibuja literal en canvas).
 */
export function cleanEnramadaLinkText(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ENRAMADA_MAX_LINK_TEXT)
    .trim();
  return s || undefined;
}

/** ¿Es un acabado de texto de nexo válido (incluye "none" y "auto")? */
export function isEnramadaLinkTextArt(v: unknown): v is EnramadaLinkTextArt {
  return typeof v === "string" && (ENRAMADA_LINK_TEXT_ART_IDS as readonly string[]).includes(v);
}

/** ¿Es uno de los 10 estilos explícitos de text-art? */
export function isEnramadaLinkTextStyleId(v: unknown): v is EnramadaLinkTextStyleId {
  return typeof v === "string" && (ENRAMADA_LINK_TEXT_ARTS as readonly string[]).includes(v);
}

/** Limpieza por lista blanca de `linkTextArt` (trim + minúsculas); basura → `undefined`. */
export function cleanEnramadaLinkTextArt(raw: unknown): EnramadaLinkTextArt | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  return isEnramadaLinkTextArt(s) ? s : undefined;
}

/* ------------------------------------------------------------------ */
/* Catálogo de estilos (ES/EN/PT/FR/DE)                                         */
/* ------------------------------------------------------------------ */

export interface EnramadaLinkTextLabel {
  es: string;
  en: string;
  pt: string;
  fr: string;
  de: string;
}

export interface EnramadaLinkTextArtMeta {
  id: EnramadaLinkTextStyleId;
  label: EnramadaLinkTextLabel;
  /** Técnica canvas resumida (para Inspector/ayuda). */
  technique: EnramadaLinkTextLabel;
  /** Nexos sugeridos (vacío = cualquiera). */
  links: readonly EnramadaLink[];
  /** Temas sugeridos (los 28 = cualquiera). */
  themes: readonly EnramadaThemeName[];
}

/** Etiquetas es/en/pt/fr/de de todos los valores de `linkTextArt` (selector «Acabado»). */
export const ENRAMADA_LINK_TEXT_ART_LABELS: Record<EnramadaLinkTextArt, EnramadaLinkTextLabel> = {
  none: { es: "Normal", en: "Normal", pt: "Normal", fr: "Normal", de: "Normal" },
  auto: { es: "Auto (tema)", en: "Auto (theme)", pt: "Auto (tema)", fr: "Auto (thème)", de: "Auto (Design)" },
  wrapped: { es: "Contorno", en: "Outline", pt: "Contorno", fr: "Contour", de: "Kontur" },
  carved: { es: "Tallado", en: "Carved", pt: "Entalhado", fr: "Sculpté", de: "Geschnitzt" },
  leaves: { es: "Enredadera", en: "Vine", pt: "Trepadeira", fr: "Liane", de: "Ranke" },
  neon: { es: "Neón", en: "Neon", pt: "Neon", fr: "Néon", de: "Neon" },
  crystal: { es: "Cristal", en: "Crystal", pt: "Cristal", fr: "Cristal", de: "Kristall" },
  ribbon: { es: "Cinta", en: "Ribbon", pt: "Fita", fr: "Ruban", de: "Band" },
  tag: { es: "Placa", en: "Tag", pt: "Placa", fr: "Plaque", de: "Schild" },
  ink: { es: "Tinta", en: "Ink", pt: "Tinta", fr: "Encre", de: "Tinte" },
  engraved: { es: "Grabado", en: "Engraved", pt: "Gravado", fr: "Gravé", de: "Graviert" },
  pixel: { es: "Píxel", en: "Pixel", pt: "Pixel", fr: "Pixel", de: "Pixel" },
};

/** Catálogo completo de los 10 estilos text-art (orden fijo, metadatos ES/EN). */
export const ENRAMADA_LINK_TEXT_ART_CATALOG: readonly EnramadaLinkTextArtMeta[] = [
  {
    id: "wrapped",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.wrapped,
    technique: { es: "Glifos siguiendo la tangente del nexo", en: "Glyphs following the edge tangent", pt: "Glifos seguindo a tangente do nexo", fr: "Glyphes suivant la tangente du lien", de: "Glyphen entlang der Tangenten des Links" },
    links: ALL_LINK_IDS,
    themes: ALL_THEME_IDS,
  },
  {
    id: "carved",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.carved,
    technique: { es: "Relleno madera + bisel + veta", en: "Wood fill + bevel + grain", pt: "Preenchimento madeira + bisel + veio", fr: "Remplissage bois + biseau + veinage", de: "Holzfüllung + Fase + Maserung" },
    links: ["trunk", "bark"],
    themes: ["bosque", "cobre"],
  },
  {
    id: "leaves",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.leaves,
    technique: { es: "Tallo + hojas procedurales", en: "Stem + procedural leaves", pt: "Caule + folhas procedurais", fr: "Tige + feuilles procédurales", de: "Stiel + prozedurale Blätter" },
    links: ["vine", "liana", "snake"],
    themes: ["bosque", "alegria"],
  },
  {
    id: "neon",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.neon,
    technique: { es: "Trazo múltiple + halo + núcleo claro", en: "Multi-stroke + halo + bright core", pt: "Traço múltiplo + halo + núcleo claro", fr: "Trait multiple + halo + cœur clair", de: "Mehrfacher Strich + Halo + heller Kern" },
    links: ["energy", "neon", "bolt"],
    themes: ["neon", "plasma", "aurora", "tormenta", "mecha"],
  },
  {
    id: "crystal",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.crystal,
    technique: { es: "Facetas + brillo especular", en: "Facets + specular highlight", pt: "Facetas + brilho especular", fr: "Facettes + éclat spéculaire", de: "Facetten + Glanzlicht" },
    links: ["crystal"],
    themes: ["prisma", "abisal", "nebulosa"],
  },
  {
    id: "ribbon",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.ribbon,
    technique: { es: "Banda ondulada con pliegues", en: "Wavy band with folds", pt: "Faixa ondulada com dobras", fr: "Ruban ondulé avec plis", de: "Gewelltes Band mit Falten" },
    links: ["ribbon"],
    themes: ["navidad", "fiesta"],
  },
  {
    id: "tag",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.tag,
    technique: { es: "Placa con remaches", en: "Riveted plate", pt: "Placa com rebites", fr: "Plaque avec rivets", de: "Plakette mit Nieten" },
    links: ["chain", "cable", "transformer"],
    themes: ["consejo", "fintech", "pizarra", "tinta"],
  },
  {
    id: "ink",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.ink,
    technique: { es: "Caligrafía con trazo irregular", en: "Calligraphy with irregular stroke", pt: "Caligrafia com traço irregular", fr: "Calligraphie au trait irrégulier", de: "Kalligrafie mit unregelmäßigem Strich" },
    links: ["trunk", "ribbon"],
    themes: ["tinta", "editorial", "pizarra"],
  },
  {
    id: "engraved",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.engraved,
    technique: { es: "Surco + sombra interior", en: "Groove + inner shadow", pt: "Sulco + sombra interna", fr: "Sillon + ombre interne", de: "Rille + Innenschatten" },
    links: ["trunk", "cable"],
    themes: ["consejo", "editorial", "cobre"],
  },
  {
    id: "pixel",
    label: ENRAMADA_LINK_TEXT_ART_LABELS.pixel,
    technique: { es: "Bloques + glitch leve + monoespaciada", en: "Blocks + light glitch + monospace", pt: "Blocos + glitch leve + monoespaçada", fr: "Blocs + léger glitch + monospace", de: "Blöcke + leichter Glitch + Monospace" },
    links: ["energy", "cable"],
    themes: ["mecha", "rejilla", "fintech"],
  },
] as const;

/* ------------------------------------------------------------------ */
/* Resolución de estilo (D1/D2)                                        */
/* ------------------------------------------------------------------ */

/** Estilos recomendados por tema/mundo (2–3; el primero es el default de "auto"). */
const THEME_LINK_TEXT_ARTS: Record<EnramadaThemeName, readonly EnramadaLinkTextStyleId[]> = {
  neon: ["neon", "crystal", "pixel"],
  aurora: ["neon", "crystal", "wrapped"],
  plasma: ["neon", "crystal", "ink"],
  abisal: ["crystal", "neon", "ink"],
  nebulosa: ["crystal", "neon", "wrapped"],
  solaris: ["neon", "crystal", "engraved"],
  espectro: ["ink", "engraved", "neon"],
  tormenta: ["neon", "pixel", "engraved"],
  prisma: ["crystal", "neon", "wrapped"],
  bosque: ["carved", "leaves", "ink"],
  cobre: ["carved", "engraved", "ink"],
  tinta: ["ink", "engraved", "tag"],
  pizarra: ["tag", "engraved", "ink"],
  consejo: ["engraved", "tag", "ribbon"],
  fintech: ["tag", "pixel", "engraved"],
  editorial: ["ink", "engraved", "tag"],
  rejilla: ["pixel", "tag", "neon"],
  mecha: ["pixel", "neon", "tag"],
  alien: ["neon", "crystal", "leaves"],
  halloween: ["engraved", "ink", "carved"],
  navidad: ["ribbon", "carved", "tag"],
  amor: ["ribbon", "ink", "wrapped"],
  guerra: ["tag", "engraved", "pixel"],
  terror: ["ink", "engraved", "carved"],
  alegria: ["leaves", "ribbon", "wrapped"],
  fiesta: ["ribbon", "neon", "pixel"],
  accion: ["neon", "tag", "pixel"],
  muertos: ["engraved", "ink", "ribbon"],
};

/** Estilo preferido por familia de nexo (los 20 nexos; desconocido → "wrapped"). */
const LINK_TEXT_PREFERRED_ART: Record<EnramadaLink, EnramadaLinkTextStyleId> = {
  trunk: "carved",
  bark: "carved",
  vine: "leaves",
  liana: "leaves",
  energy: "neon",
  neon: "neon",
  bolt: "neon",
  estela: "neon",
  crystal: "crystal",
  ribbon: "ribbon",
  chain: "tag",
  cable: "tag",
  articulado: "tag",
  snake: "leaves",
  transformer: "tag",
  pellets: "wrapped",
  spine: "engraved",
  nerve: "ink",
  tentacle: "wrapped",
  coral: "leaves",
};

const normThemeKey = (themeName: string | null | undefined): string =>
  typeof themeName === "string" ? themeName.trim().toLowerCase() : "";

/** Estilos recomendados del tema/mundo (2–3; el primero = default de "auto").
 *  Tema desconocido/ausente → lista vacía (el llamador cae a la familia del nexo). */
export function recommendedArtsForTheme(themeName: string | null | undefined): readonly EnramadaLinkTextStyleId[] {
  const key = normThemeKey(themeName);
  if (!key) return [];
  return (THEME_LINK_TEXT_ARTS as Record<string, readonly EnramadaLinkTextStyleId[]>)[key] ?? [];
}

/** Estilo por defecto de "auto" para el tema/mundo (el primero de sus
 *  recomendados), o `null` si el tema no está mapeado (→ familia del nexo). */
export function defaultArtForTheme(themeName: string | null | undefined): EnramadaLinkTextStyleId | null {
  const list = recommendedArtsForTheme(themeName);
  return list.length > 0 ? list[0] : null;
}

/** Estilo preferido por familia de nexo (siempre devuelve uno de los 10). */
export function preferredArtForLink(link: EnramadaLink | null | undefined): EnramadaLinkTextStyleId {
  if (typeof link !== "string") return "wrapped";
  return (LINK_TEXT_PREFERRED_ART as Record<string, EnramadaLinkTextStyleId>)[link] ?? "wrapped";
}

/** Estilo efectivo a dibujar. `"none" | <estilo explícito>` (nunca "auto"). */
export type ResolvedLinkTextArt = "none" | EnramadaLinkTextStyleId;

/**
 * Resolución D1/D2:
 *  - id explícito → ese id;
 *  - `"auto"` → `defaultArtForTheme(themeName)`; si el tema no define → `preferredArtForLink(link)`;
 *  - ausente / `"none"` / basura → `"none"` (etiqueta normal).
 */
export function resolveLinkTextArt(
  art: EnramadaLinkTextArt | string | null | undefined,
  themeName: string | null | undefined,
  link: EnramadaLink | string | null | undefined,
): ResolvedLinkTextArt {
  const clean = cleanEnramadaLinkTextArt(art);
  if (!clean || clean === "none") return "none";
  if (clean !== "auto") return clean;
  return defaultArtForTheme(themeName) ?? preferredArtForLink(link as EnramadaLink | null | undefined);
}

/* ------------------------------------------------------------------ */
/* Hash propio determinista (FNV-1a)                                   */
/* ------------------------------------------------------------------ */

/** Hash FNV-1a (32 bits) de `key` mezclado con `seed` (uint32 estable). */
export function linkTextHash(seed: number, key: string): number {
  const sd = Math.floor(Number.isFinite(seed) ? seed : 0) >>> 0;
  let h = (0x811c9dc5 ^ sd) >>> 0;
  const s = typeof key === "string" ? key : String(key ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Semilla determinista del rótulo de un nodo: `seed` del mapa + `node.id`. */
export function linkTextSeed(seed: number, nodeId: string | null | undefined): number {
  return linkTextHash(seed, `linkText:${typeof nodeId === "string" ? nodeId : ""}`);
}

/** Número determinista [0,1) derivado de (seed, k) para variaciones procedurales. */
export function linkTextUnit(seed: number, k: number): number {
  let h = (Math.floor(Number.isFinite(seed) ? seed : 0) ^ Math.imul((Math.floor(Number.isFinite(k) ? k : 0) + 1) | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ------------------------------------------------------------------ */
/* Color y contraste WCAG (puro)                                       */
/* ------------------------------------------------------------------ */

export type Rgb = [number, number, number];

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Convierte color CSS (`#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`, `rgba()`) a [r,g,b]. */
export function parseCssColor(raw: string | null | undefined): Rgb | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith("#")) {
    const h = s.slice(1);
    if (/^[0-9a-f]{3}$/i.test(h)) {
      return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
    }
    if (/^[0-9a-f]{4}$/i.test(h)) {
      return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
    }
    if (/^[0-9a-f]{6}$/i.test(h) || /^[0-9a-f]{8}$/i.test(h)) {
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    return null;
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  if (!m) return null;
  const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
  if (![r, g, b].every(Number.isFinite)) return null;
  return [Math.round(clamp255(r)), Math.round(clamp255(g)), Math.round(clamp255(b))];
}

/** `[r,g,b]` → `#rrggbb` minúsculas. */
export function rgbToHex(rgb: readonly number[]): string {
  const ch = (i: number): string =>
    Math.round(clamp255(Number.isFinite(rgb[i]) ? rgb[i] : 0))
      .toString(16)
      .padStart(2, "0");
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

/** Mezcla lineal de dos colores (t=0 → a; t=1 → b). */
export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp01(Number.isFinite(t) ? t : 0);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function srgbChannel(v: number): number {
  const c = clamp255(v) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Luminancia relativa WCAG 2.x (0..1) de un color CSS. */
export function relativeLuminance(color: string): number {
  const rgb = parseCssColor(color);
  if (!rgb) return 0;
  return 0.2126 * srgbChannel(rgb[0]) + 0.7152 * srgbChannel(rgb[1]) + 0.0722 * srgbChannel(rgb[2]);
}

/** Ratio de contraste WCAG 2.x entre dos colores CSS (1..21; 1 si ilegible). */
export function contrastRatio(a: string, b: string): number {
  const ra = parseCssColor(a);
  const rb = parseCssColor(b);
  if (!ra || !rb) return 1;
  const la = relativeLuminance(rgbToHex(ra));
  const lb = relativeLuminance(rgbToHex(rb));
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** Elige el candidato con MAYOR contraste sobre `bg` (garantiza ≥ 4.5:1 porque
 *  siempre se consideran blanco y negro como reserva). */
export function pickContrastText(bg: string, candidates: readonly string[], fallback = "#ffffff"): string {
  let best = fallback;
  let bestRatio = -1;
  for (const c of candidates) {
    if (typeof c !== "string" || !parseCssColor(c)) continue;
    const ratio = contrastRatio(c, bg);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = c;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Paleta de rótulos por tema                                          */
/* ------------------------------------------------------------------ */

/** Subconjunto laxo de tokens del tema que basta para derivar la paleta. */
export interface LinkTextThemeTokens {
  name?: string;
  bgTop?: string;
  bgMid?: string;
  bgBottom?: string;
  cardPlate?: string;
  cardFrameLight?: string;
  cardFrameMid?: string;
  cardFrameDark?: string;
  cardRim?: string;
  textMain?: string;
  textNote?: string;
  textHalo?: string;
  accent?: string;
  trunk?: {
    base?: string;
    mid?: string;
    light?: string;
    highlight?: string;
    crack?: string;
    deep?: string;
    leafLight?: string;
    leafDark?: string;
    leafVein?: string;
    glow?: string;
  };
  leafLight?: string;
  leafMid?: string;
  leafDark?: string;
  leafVein?: string;
  energyCore?: string;
  energyGlow?: string;
  boltCore?: string;
  boltGlow?: string;
  spark?: string;
  ribbonLight?: string;
  ribbonMid?: string;
  ribbonDark?: string;
  ribbonShade?: string;
  cableDark?: string;
  cableMid?: string;
  cableLight?: string;
  chainDark?: string;
  chainMid?: string;
  chainLight?: string;
  chainHi?: string;
  flower?: string;
}

/**
 * Paleta completa del rótulo para un tema: colores de la píldora normal y una
 * terna (base/brillo/sombra + color de texto con contraste máximo) por cada
 * estilo text-art. Todos los `*Text` se eligen maximizando el contraste WCAG
 * contra la placa sólida sobre la que se dibujan (≥ 4.5:1 garantizado).
 */
export interface LinkTextPalette {
  theme: string;
  isDark: boolean;
  /** Píldora normal: fondo rgba translúcido, borde rgba, texto sólido. */
  solid: string;
  bg: string;
  border: string;
  text: string;
  textSoft: string;
  accent: string;
  accent2: string;
  glow: string;
  dark: string;
  light: string;
  halo: string;
  wood: string;
  woodLight: string;
  woodDark: string;
  woodText: string;
  leaf: string;
  leafLight: string;
  leafDark: string;
  leafText: string;
  neonBase: string;
  neonGlow: string;
  neonCore: string;
  neonText: string;
  crystal: string;
  crystalLight: string;
  crystalDark: string;
  crystalText: string;
  ribbon: string;
  ribbonLight: string;
  ribbonDark: string;
  ribbonText: string;
  metal: string;
  metalLight: string;
  metalDark: string;
  metalText: string;
  ink: string;
  inkText: string;
  engrave: string;
  engraveDark: string;
  engraveLight: string;
  engraveText: string;
  pixel: string;
  pixelText: string;
  pixelAccent: string;
}

const C_WHITE: Rgb = [255, 255, 255];
const C_BLACK: Rgb = [10, 9, 8];
const C_CREAM: Rgb = [255, 247, 232];

function rgbaString(rgb: Rgb, alpha: number): string {
  const a = clamp01(Number.isFinite(alpha) ? alpha : 1);
  return `rgba(${Math.round(clamp255(rgb[0]))},${Math.round(clamp255(rgb[1]))},${Math.round(clamp255(rgb[2]))},${a.toFixed(3)})`;
}

/** Mejor texto (máximo contraste) sobre una placa `bg`, con reserva blanco/negro. */
function bestTextOn(bg: Rgb, preferred: readonly Rgb[]): string {
  const bgHex = rgbToHex(bg);
  let best = "#ffffff";
  let bestRatio = -1;
  const all = [...preferred, C_WHITE, C_BLACK];
  for (const c of all) {
    const hex = rgbToHex(c);
    const ratio = contrastRatio(hex, bgHex);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = hex;
    }
  }
  return best;
}

/** Deriva la paleta de rótulos (normal + 10 text-art) de los tokens del tema. */
export function linkTextPaletteFor(theme: LinkTextThemeTokens | null | undefined): LinkTextPalette {
  const t: LinkTextThemeTokens = theme ?? {};
  const plate = parseCssColor(t.cardPlate) ?? parseCssColor(t.bgBottom) ?? [22, 17, 13];
  const deep =
    parseCssColor(t.trunk?.deep) ??
    mixRgb(parseCssColor(t.bgBottom) ?? plate, [0, 0, 0], 0.55);
  const accentRgb = parseCssColor(t.accent) ?? [255, 210, 122];
  const textMainRgb = parseCssColor(t.textMain) ?? C_CREAM;
  const frameLightRgb = parseCssColor(t.cardFrameLight) ?? mixRgb(accentRgb, C_WHITE, 0.35);
  const darkRgb = mixRgb(deep, [0, 0, 0], 0.28);
  const lightRgb = parseCssColor(t.trunk?.highlight) ?? parseCssColor(t.cardFrameLight) ?? mixRgb(accentRgb, C_WHITE, 0.6);

  /* Píldora normal: placa del tema teñida levemente con el acento. */
  const solidRgb = mixRgb(plate, accentRgb, 0.06);
  const solid = rgbToHex(solidRgb);
  const text = bestTextOn(solidRgb, [textMainRgb, C_CREAM]);
  const textRgb = parseCssColor(text) ?? C_CREAM;

  /* Tallado: madera del tronco oscurecida hacia `deep` para fijar contraste. */
  const woodBaseToken = parseCssColor(t.trunk?.mid) ?? parseCssColor(t.trunk?.base) ?? [92, 62, 34];
  const woodRgb = mixRgb(woodBaseToken, deep, 0.28);
  const woodLightRgb = mixRgb(woodRgb, parseCssColor(t.trunk?.highlight) ?? frameLightRgb, 0.55);
  const woodDarkRgb = mixRgb(woodRgb, deep, 0.58);

  /* Enredadera: verde hoja oscurecido. */
  const leafToken = parseCssColor(t.leafDark) ?? parseCssColor(t.trunk?.leafDark) ?? [40, 110, 52];
  const leafRgb = mixRgb(leafToken, deep, 0.42);
  const leafLightRgb = parseCssColor(t.leafLight) ?? parseCssColor(t.trunk?.leafLight) ?? mixRgb(leafRgb, C_CREAM, 0.5);
  const leafDarkRgb = mixRgb(leafRgb, deep, 0.5);

  /* Neón: base casi negra + glow del tema (energía/rayo/acento). */
  const neonBaseRgb = mixRgb(deep, [0, 0, 0], 0.3);
  const neonGlowRgb = parseCssColor(t.energyGlow) ?? parseCssColor(t.boltGlow) ?? accentRgb;
  const neonCoreRgb = parseCssColor(t.boltCore) ?? C_WHITE;

  /* Cristal: base oscura teñida de acento + luces altas. */
  const crystalRgb = mixRgb(deep, accentRgb, 0.22);
  const crystalLightRgb = mixRgb(accentRgb, C_WHITE, 0.62);
  const crystalDarkRgb = mixRgb(deep, [0, 0, 0], 0.3);

  /* Cinta: color de cinta del tema (ligeramente asentado hacia `deep`). */
  const ribbonToken = parseCssColor(t.ribbonMid) ?? accentRgb;
  const ribbonRgb = mixRgb(ribbonToken, deep, 0.14);
  const ribbonLightRgb = parseCssColor(t.ribbonLight) ?? mixRgb(ribbonRgb, C_WHITE, 0.5);
  const ribbonDarkRgb = parseCssColor(t.ribbonDark) ?? mixRgb(ribbonRgb, deep, 0.55);

  /* Placa metálica (tag): metal de cable/cadena oscurecido. */
  const metalToken = parseCssColor(t.cableMid) ?? parseCssColor(t.chainMid) ?? [122, 112, 94];
  const metalRgb = mixRgb(metalToken, deep, 0.42);
  const metalLightRgb = parseCssColor(t.cableLight) ?? parseCssColor(t.chainLight) ?? mixRgb(metalRgb, frameLightRgb, 0.6);
  const metalDarkRgb = mixRgb(metalRgb, deep, 0.6);

  /* Tinta: negro cálido profundo. */
  const inkRgb = mixRgb(deep, [0, 0, 0], 0.42);

  /* Grabado: placa del tema (deep + acento) con surco. */
  const engraveRgb = mixRgb(deep, accentRgb, 0.12);
  const engraveDarkRgb = mixRgb(engraveRgb, [0, 0, 0], 0.5);
  const engraveLightRgb = mixRgb(engraveRgb, C_WHITE, 0.42);

  /* Píxel: panel oscuro + acento vivo. */
  const pixelRgb = mixRgb(deep, [0, 0, 0], 0.32);
  const accent2Rgb = parseCssColor(t.energyGlow) ?? parseCssColor(t.ribbonMid) ?? mixRgb(accentRgb, C_WHITE, 0.25);

  return {
    theme: typeof t.name === "string" ? t.name : "",
    isDark: relativeLuminance(solid) < 0.4,
    solid,
    bg: rgbaString(solidRgb, 0.92),
    border: rgbaString(accentRgb, 0.78),
    text,
    textSoft: rgbToHex(mixRgb(textRgb, solidRgb, 0.25)),
    accent: rgbToHex(accentRgb),
    accent2: rgbToHex(accent2Rgb),
    glow: rgbToHex(neonGlowRgb),
    dark: rgbToHex(darkRgb),
    light: rgbToHex(lightRgb),
    halo: rgbToHex(mixRgb(deep, [0, 0, 0], 0.2)),
    wood: rgbToHex(woodRgb),
    woodLight: rgbToHex(woodLightRgb),
    woodDark: rgbToHex(woodDarkRgb),
    woodText: bestTextOn(woodRgb, [C_CREAM, C_WHITE]),
    leaf: rgbToHex(leafRgb),
    leafLight: rgbToHex(leafLightRgb),
    leafDark: rgbToHex(leafDarkRgb),
    leafText: bestTextOn(leafRgb, [C_CREAM, C_WHITE]),
    neonBase: rgbToHex(neonBaseRgb),
    neonGlow: rgbToHex(neonGlowRgb),
    neonCore: rgbToHex(neonCoreRgb),
    neonText: bestTextOn(neonBaseRgb, [mixRgb(neonGlowRgb, C_WHITE, 0.7), C_CREAM, C_WHITE]),
    crystal: rgbToHex(crystalRgb),
    crystalLight: rgbToHex(crystalLightRgb),
    crystalDark: rgbToHex(crystalDarkRgb),
    crystalText: bestTextOn(crystalRgb, [C_CREAM, mixRgb(accentRgb, C_WHITE, 0.8), C_WHITE]),
    ribbon: rgbToHex(ribbonRgb),
    ribbonLight: rgbToHex(ribbonLightRgb),
    ribbonDark: rgbToHex(ribbonDarkRgb),
    ribbonText: bestTextOn(ribbonRgb, [parseCssColor(t.ribbonDark) ?? C_BLACK, C_CREAM, C_WHITE]),
    metal: rgbToHex(metalRgb),
    metalLight: rgbToHex(metalLightRgb),
    metalDark: rgbToHex(metalDarkRgb),
    metalText: bestTextOn(metalRgb, [C_CREAM, C_WHITE]),
    ink: rgbToHex(inkRgb),
    inkText: bestTextOn(inkRgb, [C_CREAM, C_WHITE]),
    engrave: rgbToHex(engraveRgb),
    engraveDark: rgbToHex(engraveDarkRgb),
    engraveLight: rgbToHex(engraveLightRgb),
    engraveText: bestTextOn(engraveRgb, [textMainRgb, C_CREAM, C_WHITE]),
    pixel: rgbToHex(pixelRgb),
    pixelText: bestTextOn(pixelRgb, [mixRgb(accentRgb, C_WHITE, 0.6), C_CREAM, C_WHITE]),
    pixelAccent: rgbToHex(accent2Rgb),
  };
}

/* ------------------------------------------------------------------ */
/* Geometría pura: polilínea, anclaje y colisión                       */
/* ------------------------------------------------------------------ */

export interface LinkTextPoint {
  x: number;
  y: number;
}

/** Caja con esquina superior izquierda (mismo convenio que `enramadaNodeBox`). */
export interface LinkTextBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Polilínea con tabla de longitudes de arco acumuladas. */
export interface PolylineArc {
  pts: readonly LinkTextPoint[];
  arcs: readonly number[];
  total: number;
}

/** Punto + tangente normalizada (ángulo en (-π/2, π/2] para leer izq→der). */
export interface PolylineSample {
  x: number;
  y: number;
  angle: number;
}

/** Normaliza un ángulo de tangente a (-π/2, π/2] (nunca boca abajo). */
export function normalizeTangentAngle(angle: number): number {
  let a = Number.isFinite(angle) ? angle : 0;
  const PI = Math.PI;
  while (a > Math.PI / 2) a -= PI;
  while (a <= -Math.PI / 2) a += PI;
  return a;
}

/** Construye la tabla de longitudes de arco (filtra puntos no finitos). */
export function polylineArc(pts: readonly LinkTextPoint[]): PolylineArc {
  const clean: LinkTextPoint[] = [];
  if (Array.isArray(pts)) {
    for (const p of pts) {
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) clean.push({ x: p.x, y: p.y });
    }
  }
  const arcs: number[] = [0];
  let total = 0;
  for (let i = 1; i < clean.length; i++) {
    total += Math.hypot(clean[i].x - clean[i - 1].x, clean[i].y - clean[i - 1].y);
    arcs.push(total);
  }
  return { pts: clean, arcs, total: Number.isFinite(total) && total > 0 ? total : 0 };
}

/** Longitud total de la polilínea (0 si no hay tramo válido). */
export function polylineLength(pts: readonly LinkTextPoint[]): number {
  return polylineArc(pts).total;
}

/** Muestrea la polilínea a distancia `dist` (px) por longitud de arco. */
export function samplePolylineAtDistance(arc: PolylineArc, dist: number): PolylineSample | null {
  const pts = arc.pts;
  if (pts.length < 2 || !(arc.total > 0)) return null;
  const d = Math.max(0, Math.min(arc.total, Number.isFinite(dist) ? dist : 0));
  const arcs = arc.arcs;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (arcs[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const seg = arcs[hi] - arcs[lo];
  const f = seg > 1e-9 ? Math.max(0, Math.min(1, (d - arcs[lo]) / seg)) : 0;
  let tx = b.x - a.x;
  let ty = b.y - a.y;
  const m = Math.hypot(tx, ty);
  if (m < 1e-6) {
    /* tramo degenerado: busca el vector no nulo más cercano */
    for (let k = 1; k < pts.length; k++) {
      const dx = pts[k].x - pts[k - 1].x;
      const dy = pts[k].y - pts[k - 1].y;
      const mm = Math.hypot(dx, dy);
      if (mm >= 1e-6) {
        tx = dx;
        ty = dy;
        break;
      }
    }
    const mm2 = Math.hypot(tx, ty);
    if (mm2 < 1e-6) return { x: a.x, y: a.y, angle: 0 };
    tx /= mm2;
    ty /= mm2;
  } else {
    tx /= m;
    ty /= m;
  }
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    angle: normalizeTangentAngle(Math.atan2(ty, tx)),
  };
}

/** Muestrea la polilínea en la fracción `t` (0..1) de su longitud de arco. */
export function samplePolylineAt(arc: PolylineArc, t: number): PolylineSample | null {
  if (!(arc.total > 0)) return null;
  const f = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0.5));
  return samplePolylineAtDistance(arc, arc.total * f);
}

/** Holgura con signo entre dos cajas: > 0 = separadas esa distancia; < 0 = solape. */
export function rectClearance(a: LinkTextBox, b: LinkTextBox): number {
  const dx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const dy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  return Math.max(dx, dy);
}

/** ¿Se solapan dos cajas (con margen `pad` opcional)? */
export function rectsOverlap(a: LinkTextBox, b: LinkTextBox, pad = 0): boolean {
  const p = Number.isFinite(pad) && pad > 0 ? pad : 0;
  return rectClearance(a, b) < p;
}

export interface ChooseLinkTextAnchorOptions {
  /** Rango de t a explorar (default 0.3..0.7). */
  minT?: number;
  maxT?: number;
  /** t preferido (default 0.5). */
  preferredT?: number;
  /** Nº de muestras uniformes en [minT, maxT] (default 17). */
  samples?: number;
  /** Rota la caja del rótulo según la tangente (arte "wrapped"). */
  alignTangent?: boolean;
}

export interface LinkTextAnchor {
  x: number;
  y: number;
  /** Tangente normalizada (-π/2, π/2] en el punto elegido. */
  angle: number;
  /** Fracción de longitud de arco (0..1). */
  t: number;
  /** Holgura mínima con las cajas de obstáculo (>= 0 = libre). */
  clearance: number;
  /** true si no solapa ninguna caja de obstáculo. */
  fits: boolean;
  /** Caja ocupada por el rótulo en el punto elegido (para culling). */
  box: LinkTextBox;
}

/**
 * Elige el punto de anclaje del rótulo a lo largo de la polilínea: muestrea
 * por longitud de arco en [minT, maxT] (t preferido 0.5), prueba leve offset
 * perpendicular y puntúa (libre de solapes > holgura > cercanía al t preferido).
 * Devuelve `fits: false` si ningún punto queda libre (el renderer reduce u oculta).
 */
export function chooseLinkTextAnchor(
  pts: readonly LinkTextPoint[],
  obstacles: readonly LinkTextBox[],
  labelW: number,
  labelH: number,
  opts: ChooseLinkTextAnchorOptions = {},
): LinkTextAnchor | null {
  const arc = polylineArc(pts);
  if (!(arc.total > 1)) return null;
  const w = Math.max(1, Number.isFinite(labelW) ? labelW : 1);
  const h = Math.max(1, Number.isFinite(labelH) ? labelH : 1);
  const minT = Math.max(0, Math.min(1, Number.isFinite(opts.minT) ? (opts.minT as number) : 0.3));
  const maxT = Math.max(minT, Math.min(1, Number.isFinite(opts.maxT) ? (opts.maxT as number) : 0.7));
  const prefT = Math.max(minT, Math.min(maxT, Number.isFinite(opts.preferredT) ? (opts.preferredT as number) : 0.5));
  const samples = Math.max(3, Math.min(49, Math.floor(Number.isFinite(opts.samples) ? (opts.samples as number) : 17)));
  const alignTangent = opts.alignTangent === true;
  const perpOffsets: readonly number[] = [0, h * 0.62 + 3, -(h * 0.62 + 3)];
  const boxes = Array.isArray(obstacles) ? obstacles.filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.w) && Number.isFinite(b.h)) : [];

  let best: LinkTextAnchor | null = null;
  let bestScore = -Infinity;
  for (let oi = 0; oi < perpOffsets.length; oi++) {
    const off = perpOffsets[oi];
    for (let i = 0; i < samples; i++) {
      const t = minT + ((maxT - minT) * i) / (samples - 1);
      const sm = samplePolylineAt(arc, t);
      if (!sm) continue;
      const nx = -Math.sin(sm.angle);
      const ny = Math.cos(sm.angle);
      const cx = sm.x + nx * off;
      const cy = sm.y + ny * off;
      const cs = Math.abs(Math.cos(sm.angle));
      const sn = Math.abs(Math.sin(sm.angle));
      const bw = alignTangent ? w * cs + h * sn : w;
      const bh = alignTangent ? w * sn + h * cs : h;
      const box: LinkTextBox = { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
      let clearance = Infinity;
      for (const ob of boxes) {
        const gap = rectClearance(box, ob);
        if (gap < clearance) clearance = gap;
      }
      if (!Number.isFinite(clearance)) clearance = 1000;
      const free = clearance >= 0;
      const score = (free ? 1000 : Math.max(-100, Math.min(0, clearance)) * 10) - Math.abs(t - prefT) * 240 - Math.abs(off) * 1.2;
        if (score > bestScore) {
          bestScore = score;
          best = {
            x: cx,
            y: cy,
            angle: sm.angle,
            t,
            clearance: free && boxes.length === 0 ? 1000 : clearance,
            fits: free,
            box,
          };
        }
      }
    }
    return best;
  }

/* ------------------------------------------------------------------ */
/* Posición manual del rótulo (`linkTextT`)                            */
/* ------------------------------------------------------------------ */

/**
 * Limpia la posición manual del rótulo a lo largo del nexo (0..1 por longitud
 * de arco). Acepta números finitos (redondeo a 4 decimales, limitado a [0,1]);
 * cualquier otra cosa → `undefined` (posición automática).
 */
export function cleanEnramadaLinkTextT(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  return Math.round(clamp01(raw) * 10000) / 10000;
}

export const ENRAMADA_LINK_TEXT_SIZE_MIN = 8;
export const ENRAMADA_LINK_TEXT_SIZE_MAX = 48;
export const ENRAMADA_LINK_TEXT_SIZE_DEFAULT = 13;

/** Tamaño explícito del rótulo del nexo/relación en px (entero 8..48). Ausente = automático del estilo. */
export function cleanEnramadaLinkTextSize(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  return Math.round(Math.max(ENRAMADA_LINK_TEXT_SIZE_MIN, Math.min(ENRAMADA_LINK_TEXT_SIZE_MAX, raw)));
}

/* ------------------------------------------------------------------ */
/* Texto curvo: geometría de glifos a lo largo de la polilínea real    */
/* ------------------------------------------------------------------ */

/** Métrica de avance de un glifo (px) para un tamaño de fuente dado. */
export type LinkTextAdvanceFn = (ch: string, index: number, fontSize: number) => number;

/** Un glifo colocado sobre la curva (centro, tangente normalizada y arco). */
export interface LinkTextGlyph {
  ch: string;
  /** Índice dentro del texto final (0-based). */
  index: number;
  /** Centro del glifo en mundo (con el offset perpendicular aplicado). */
  x: number;
  y: number;
  /** Tangente normalizada (-π/2, π/2]: nunca boca abajo. */
  angle: number;
  /** Distancia de arco (px) del centro del glifo desde el inicio de la polilínea. */
  arc: number;
  /** Avance total reservado (ancho del glifo + tracking). */
  advance: number;
  /** Ancho propio del glifo (sin tracking). */
  width: number;
  /** Fila (siempre 1 en texto de nexo: una línea). */
  row: number;
  /** true = espacio (avanza, no se pinta). */
  space: boolean;
}

/** Resultado de distribuir un texto a lo largo de una polilínea por arco. */
export interface LinkTextGlyphRun {
  /** Texto final (puede ir recortado con «…» si no cabe). */
  text: string;
  /** Texto limpio original antes de ajustar. */
  sourceText: string;
  fontSize: number;
  tracking: number;
  glyphs: LinkTextGlyph[];
  arc: PolylineArc;
  /** Ancho total del run (anchos + tracking). */
  totalWidth: number;
  /** Distancia de arco del centro efectivo (tras limitar al interior). */
  centerArc: number;
  /** Fracción 0..1 del centro efectivo. */
  t: number;
  startArc: number;
  endArc: number;
  /** Caja AABB ocupada por los glifos (y la banda si se indicó `boxHalfHeight`). */
  box: LinkTextBox;
  perpOffset: number;
  /** Punto y tangente en el centro del run. */
  x: number;
  y: number;
  angle: number;
  /** true = curva demasiado cerrada: los glifos van en línea recta legible. */
  fallback: boolean;
  /** true = el texto se acortó con elipsis para caber. */
  truncated: boolean;
  /** Escala de fuente aplicada (1 = sin reducir). */
  fontScale: number;
  /** Semialto usado para la caja (fuente o banda). */
  halfHeight: number;
  /** Avance medido por glifo (sin tracking). */
  widths: number[];
}

export interface LinkTextGlyphRunOptions {
  /** Fracción 0..1 del centro del run (default 0.5). */
  t?: number;
  /** Distancia de arco explícita del centro (gana a `t`). */
  centerDist?: number;
  /** Avance de cada glifo en px (default: estimación determinista). */
  advanceOf?: LinkTextAdvanceFn;
  /** Desplazamiento perpendicular (normal) en px (default 0). */
  perpOffset?: number;
  /** Margen mínimo a los extremos (px; default min(8, 6 % del arco)). */
  margin?: number;
  /** Ancho máximo como fracción del arco (default 0.86). */
  maxFrac?: number;
  /** Escala mínima de fuente al ajustar (default 0.72). */
  minFontScale?: number;
  /** Permitir elipsis si aún no cabe (default true). */
  ellipsis?: boolean;
  /** No ajustar tamaño/elipsis (usar texto y fuente tal cual). */
  noFit?: boolean;
  /** Semialto de la banda/placa para agrandar la caja ocupada (px). */
  boxHalfHeight?: number;
  /** Curva estricta: nunca degrada a recta (`fallback`) y suaviza ángulos con cuerda ancha. */
  strictCurve?: boolean;
  /** Ventana de arco (px) para la tangente suavizada en `strictCurve` (default fontSize*2.4). */
  angleWindowPx?: number;
}

/** Tracking por defecto del texto curvo (px). */
export const LINK_TEXT_DEFAULT_TRACKING = 0.4;

/** Estimación determinista del avance de un carácter (px) sin canvas. */
export function estimateLinkTextAdvance(ch: string, fontSize: number): number {
  const fs = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 13;
  const c = typeof ch === "string" && ch.length > 0 ? ch[0] : " ";
  if (c === " ") return fs * 0.32;
  if ("ilI!|.,:;'`´".includes(c)) return fs * 0.32;
  if ("fjrt()[]{}-/\\\"".includes(c)) return fs * 0.4;
  if ("mwMW@".includes(c)) return fs * 0.86;
  if (c >= "A" && c <= "Z") return fs * 0.68;
  if (c >= "0" && c <= "9") return fs * 0.6;
  if (c.charCodeAt(0) > 0x2e7f) return fs * 0.95;
  if (c !== c.toLowerCase()) return fs * 0.66;
  return fs * 0.54;
}

/** Avance por defecto (estimación pura); sirve cuando no hay contexto 2D. */
export const defaultLinkTextAdvance: LinkTextAdvanceFn = (ch, _index, fontSize) => estimateLinkTextAdvance(ch, fontSize);

const LINK_TEXT_EPS = 1e-6;

function wrapPi(a: number): number {
  let x = Number.isFinite(a) ? a : 0;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x <= -Math.PI) x += Math.PI * 2;
  return x;
}

/** Limita la fracción `t` para que un run de ancho `runWidth` quepa dentro de
 *  la polilínea con margen `margin` a ambos extremos (si cabe). */
export function clampLinkTextT(t: number, arcTotal: number, runWidth: number, margin = 0): number {
  const total = Number.isFinite(arcTotal) && arcTotal > 0 ? arcTotal : 0;
  const raw = clamp01(Number.isFinite(t) ? t : 0.5);
  if (!(total > 0)) return raw;
  const w = Math.max(0, Number.isFinite(runWidth) ? runWidth : 0);
  const m = Math.max(0, Number.isFinite(margin) ? margin : 0);
  const lo = m + w / 2;
  const hi = total - m - w / 2;
  if (hi <= lo) return 0.5;
  const dist = Math.min(hi, Math.max(lo, raw * total));
  return clamp01(dist / total);
}

/** Tangente cruda (sin normalizar) de la polilínea a distancia `dist`. */
function rawTangentAtDistance(arc: PolylineArc, dist: number): number {
  const d = Math.max(0, Math.min(arc.total, Number.isFinite(dist) ? dist : 0));
  const pts = arc.pts;
  const arcs = arc.arcs;
  if (pts.length < 2 || !(arc.total > 0)) return 0;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (arcs[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  if (b.x - a.x === 0 && b.y - a.y === 0) return 0;
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function buildGlyphLayout(
  arc: PolylineArc,
  chars: readonly string[],
  advances: readonly number[],
  widths: readonly number[],
  tracking: number,
  fontSize: number,
  centerDist: number,
  perpOffset: number,
  halfHeight: number,
  strictCurve = false,
  angleWindowPx = 0,
): { glyphs: LinkTextGlyph[]; fallback: boolean; box: LinkTextBox } {
  const n = chars.length;
  const totalWidth = advances.reduce((a, b) => a + b, 0);
  const startDist = centerDist - totalWidth / 2;
  /* La tangente se normaliza para que los glifos nunca queden boca abajo; si
   * el tramo avanza en sentido contrario al de lectura (p. ej. un nexo que va
   * de derecha a izquierda o de abajo arriba), se invierte el reparto de
   * caracteres para que la palabra se lea en orden y no al revés. */
  const centerNorm = normalizeTangentAngle(rawTangentAtDistance(arc, centerDist));
  const runStart = samplePolylineAtDistance(arc, startDist);
  const runEnd = samplePolylineAtDistance(arc, startDist + totalWidth);
  const reverseOrder =
    !!runStart &&
    !!runEnd &&
    (runEnd.x - runStart.x) * Math.cos(centerNorm) + (runEnd.y - runStart.y) * Math.sin(centerNorm) < -1e-6;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const addRect = (cx: number, cy: number, hw: number, hh: number, angle: number): void => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const lx = sx * hw;
        const ly = sy * hh;
        const px = cx + lx * ca - ly * sa;
        const py = cy + lx * sa + ly * ca;
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
    }
  };
  const finishBox = (): LinkTextBox => {
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
      return { x: 0, y: 0, w: 0, h: 0 };
    }
    return { x: minX, y: minY, w: Math.max(0, maxX - minX), h: Math.max(0, maxY - minY) };
  };
  if (!(arc.total > 0) || arc.pts.length < 2) {
    /* Sin polilínea válida: texto recto centrado en el origen. */
    const glyphs: LinkTextGlyph[] = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const adv = advances[i];
      const w = widths[i];
      glyphs.push({
        ch: chars[i],
        index: i,
        x: -totalWidth / 2 + acc + adv / 2,
        y: perpOffset,
        angle: 0,
        arc: 0,
        advance: adv,
        width: w,
        row: 0,
        space: chars[i] === " ",
      });
      addRect(-totalWidth / 2 + acc + adv / 2, perpOffset, Math.max(1, w / 2), fontSize * 0.62, 0);
      acc += adv;
    }
    if (halfHeight > 0) {
      for (const gl of glyphs) addRect(gl.x, gl.y, Math.max(1, gl.width / 2), halfHeight, gl.angle);
    }
    return { glyphs, fallback: true, box: finishBox() };
  }

  /* 1) Tangentes/ángulos por glifo (con enderezado local por cuerda). */
  const angles: number[] = [];
  const centers: number[] = [];
  let acc = 0;
  let minRadius = Infinity;
  for (let i = 0; i < n; i++) {
    const adv = advances[i];
    const w = Math.max(1, widths[i]);
    const alongDist = acc + adv / 2;
    const cd = reverseOrder ? startDist + totalWidth - alongDist : startDist + alongDist;
    centers.push(cd);
    const sm = samplePolylineAtDistance(arc, cd);
    if (strictCurve) {
      const win = Math.max(angleWindowPx > 0 ? angleWindowPx : fontSize * 2.4, w * 1.4);
      const sA = samplePolylineAtDistance(arc, cd - win / 2);
      const sB = samplePolylineAtDistance(arc, cd + win / 2);
      const ang =
        sA && sB && Math.hypot(sB.x - sA.x, sB.y - sA.y) > 1e-4
          ? normalizeTangentAngle(Math.atan2(sB.y - sA.y, sB.x - sA.x))
          : sm
            ? normalizeTangentAngle(sm.angle)
            : 0;
      angles.push(ang);
    } else {
      const s0 = samplePolylineAtDistance(arc, cd - w / 2);
      const s1 = samplePolylineAtDistance(arc, cd + w / 2);
      let ang = sm ? sm.angle : 0;
      if (sm && s0 && s1) {
        const cdx = s1.x - s0.x;
        const cdy = s1.y - s0.y;
        if (Math.hypot(cdx, cdy) > 1e-4) {
          const chord = normalizeTangentAngle(Math.atan2(cdy, cdx));
          if (Math.abs(normalizeTangentAngle(chord - sm.angle)) > 0.22) ang = chord;
        }
        /* Curvatura local: giro crudo entre los extremos del glifo. */
        const t0 = rawTangentAtDistance(arc, cd - w / 2);
        const t1 = rawTangentAtDistance(arc, cd + w / 2);
        const turn = Math.abs(wrapPi(t1 - t0));
        if (turn > 1e-4) minRadius = Math.min(minRadius, w / turn);
      }
      angles.push(normalizeTangentAngle(ang));
    }
    acc += adv;
  }

  /* 2) ¿Curva demasiado cerrada (radio pequeño, esquina viva o giro total alto)? */
  const tanA = rawTangentAtDistance(arc, Math.max(0, startDist));
  const tanB = rawTangentAtDistance(arc, Math.min(arc.total, startDist + totalWidth));
  const totalTurn = Math.abs(wrapPi(tanB - tanA));
  let maxCorner = 0;
  const runFrom = Math.max(0, startDist);
  const runTo = Math.min(arc.total, startDist + totalWidth);
  for (let i = 1; i < arc.pts.length - 1; i++) {
    const d = arc.arcs[i];
    if (d <= runFrom || d >= runTo) continue;
    const a = arc.pts[i - 1];
    const b = arc.pts[i];
    const c = arc.pts[i + 1];
    const a1 = Math.atan2(b.y - a.y, b.x - a.x);
    const a2 = Math.atan2(c.y - b.y, c.x - b.x);
    maxCorner = Math.max(maxCorner, Math.abs(wrapPi(a2 - a1)));
  }
  const radiusTooSmall = Number.isFinite(minRadius) && minRadius < fontSize * 0.62;
  const cornerTooSharp = maxCorner > 1.65;
  const totalTooWrapped = totalTurn > Math.PI * 0.95;
  const fallback = strictCurve ? false : radiusTooSmall || cornerTooSharp || totalTooWrapped;

  const glyphs: LinkTextGlyph[] = [];
  if (fallback) {
    /* Curva cerrada: glifos rectos y legibles a lo largo de la tangente central. */
    const sc = samplePolylineAtDistance(arc, centerDist);
    const bx = sc ? sc.x : 0;
    const by = sc ? sc.y : 0;
    const a = sc ? sc.angle : 0;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = -sa;
    const ny = ca;
    for (let i = 0; i < n; i++) {
      const adv = advances[i];
      const w = widths[i];
      const rel = centers[i] - startDist;
      const along = -totalWidth / 2 + (reverseOrder ? totalWidth - rel : rel);
      const gx = bx + ca * along + nx * perpOffset;
      const gy = by + sa * along + ny * perpOffset;
      glyphs.push({
        ch: chars[i],
        index: i,
        x: gx,
        y: gy,
        angle: a,
        arc: centerDist + along,
        advance: adv,
        width: w,
        row: 0,
        space: chars[i] === " ",
      });
      addRect(gx, gy, Math.max(1, w / 2), fontSize * 0.62, a);
    }
  } else {
    for (let i = 0; i < n; i++) {
      const adv = advances[i];
      const w = widths[i];
      const cd = centers[i];
      const sm = samplePolylineAtDistance(arc, cd);
      const baseX = sm ? sm.x : 0;
      const baseY = sm ? sm.y : 0;
      const angle = angles[i];
      const baseAng = sm ? sm.angle : 0;
      const nx = -Math.sin(baseAng);
      const ny = Math.cos(baseAng);
      const gx = baseX + nx * perpOffset;
      const gy = baseY + ny * perpOffset;
      glyphs.push({
        ch: chars[i],
        index: i,
        x: gx,
        y: gy,
        angle,
        arc: cd,
        advance: adv,
        width: w,
        row: 0,
        space: chars[i] === " ",
      });
      addRect(gx, gy, Math.max(1, w / 2), fontSize * 0.62, angle);
    }
  }

  if (halfHeight > 0 && Number.isFinite(minX)) {
    /* La caja incluye la banda/placa (semialto) alrededor de cada glifo. */
    for (const gl of glyphs) {
      addRect(gl.x, gl.y, Math.max(1, gl.width / 2), halfHeight, gl.angle);
    }
  }
  void tracking;
  return { glyphs, fallback, box: finishBox() };
}

/**
 * Distribuye `text` (una línea) a lo largo de la polilínea `pts` por longitud
 * de arco: cada glifo recibe centro, tangente normalizada (nunca boca abajo),
 * arco y avance; la caja ocupada cubre los glifos (y la banda si se indica
 * `boxHalfHeight`). Ajusta fuente (hasta `minFontScale`) y elipsis para caber
 * en `maxFrac` del arco; en curvas muy cerradas (radio pequeño, esquina viva o
 * giro total excesivo) cae a una línea recta legible en la tangente central.
 */
export function linkTextGlyphRun(
  pts: readonly LinkTextPoint[],
  text: string,
  fontSize: number,
  tracking: number = LINK_TEXT_DEFAULT_TRACKING,
  opts: LinkTextGlyphRunOptions = {},
): LinkTextGlyphRun {
  const arc = polylineArc(pts);
  const sourceText = cleanEnramadaLinkText(text) ?? "";
  const fs0 = Number.isFinite(fontSize) && fontSize > 0 ? fontSize : 13;
  const tr = Number.isFinite(tracking) ? tracking : 0;
  const perp = Number.isFinite(opts.perpOffset) ? (opts.perpOffset as number) : 0;
  const advanceOf = typeof opts.advanceOf === "function" ? opts.advanceOf : defaultLinkTextAdvance;
  const halfBoxOpt = Number.isFinite(opts.boxHalfHeight) && (opts.boxHalfHeight as number) > 0 ? (opts.boxHalfHeight as number) : 0;
  const emptyRun = (): LinkTextGlyphRun => {
    const tIn = clamp01(Number.isFinite(opts.t) ? (opts.t as number) : 0.5);
    const sc = arc.total > 0 ? samplePolylineAtDistance(arc, arc.total * tIn) : null;
    return {
      text: "",
      sourceText,
      fontSize: fs0,
      tracking: tr,
      glyphs: [],
      arc,
      totalWidth: 0,
      centerArc: arc.total > 0 ? tIn * arc.total : 0,
      t: arc.total > 0 ? tIn : 0.5,
      startArc: 0,
      endArc: 0,
      box: { x: sc ? sc.x : 0, y: sc ? sc.y : 0, w: 0, h: 0 },
      perpOffset: perp,
      x: sc ? sc.x : 0,
      y: sc ? sc.y : 0,
      angle: sc ? sc.angle : 0,
      fallback: false,
      truncated: false,
      fontScale: 1,
      halfHeight: halfBoxOpt > 0 ? halfBoxOpt : fs0 * 0.62,
      widths: [],
    };
  };
  if (!sourceText) return emptyRun();

  let chars = [...sourceText];
  let fs = fs0;
  const measureAll = (arr: readonly string[], fsz: number): { advances: number[]; widths: number[]; total: number } => {
    const advances: number[] = [];
    const widths: number[] = [];
    let total = 0;
    for (let i = 0; i < arr.length; i++) {
      let w = advanceOf(arr[i], i, fsz);
      if (!Number.isFinite(w) || w <= 0) w = estimateLinkTextAdvance(arr[i], fsz);
      widths.push(w);
      const adv = w + tr;
      advances.push(adv);
      total += adv;
    }
    return { advances, widths, total };
  };

  let measured = measureAll(chars, fs);
  let truncated = false;
  let fontScale = 1;
  const maxFrac = clamp01(Number.isFinite(opts.maxFrac) ? (opts.maxFrac as number) : 0.86);
  const available = arc.total > 0 ? arc.total * Math.max(0.1, maxFrac) : Infinity;
  if (opts.noFit !== true && arc.total > 0 && measured.total > available + LINK_TEXT_EPS) {
    const minScale = Math.max(0.2, Math.min(1, Number.isFinite(opts.minFontScale) ? (opts.minFontScale as number) : 0.72));
    /* El tracking no escala con la fuente: se descuenta para que el ancho
     * escalado caiga exactamente en `available` (sin elipsis innecesaria). */
    const trackTotal = tr * chars.length;
    const widthOnly = Math.max(1e-6, measured.total - trackTotal);
    const scale = Math.max(minScale, Math.min(1, Math.max(0.05, available - trackTotal) / widthOnly));
    if (scale < 1) {
      fs = fs0 * scale;
      fontScale = scale;
      measured = measureAll(chars, fs);
    }
    if (measured.total > available + LINK_TEXT_EPS && opts.ellipsis !== false) {
      /* Recorta por el final y añade «…» hasta caber (conserva al menos 1 letra).
       * Importante: antes de quitar la siguiente letra se retira la «…» previa;
       * si no, el bucle reemplazaría «…» por «…» sin reducir el texto. */
      let guard = 0;
      while (chars.length > 1 && measured.total > available + LINK_TEXT_EPS && guard++ < 256) {
        const base = chars.slice();
        if (base[base.length - 1] === "…") base.pop();
        if (base.length <= 1) break;
        base.pop();
        while (base.length > 1 && base[base.length - 1] === " ") base.pop();
        if (base.length === 0) break;
        base.push("…");
        chars = base;
        truncated = true;
        measured = measureAll(chars, fs);
      }
      if (measured.total > available + LINK_TEXT_EPS && (chars.length > 1 || chars[0] !== "…")) {
        chars = ["…"];
        truncated = true;
        measured = measureAll(chars, fs);
      }
    }
  }
  const finalText = chars.join("");
  const totalWidth = measured.total;
  const margin = Math.max(
    0,
    Number.isFinite(opts.margin)
      ? (opts.margin as number)
      : Math.min(8, Math.max(0, arc.total * 0.06)),
  );
  let centerDist: number;
  if (Number.isFinite(opts.centerDist)) {
    centerDist = arc.total > 0 ? (opts.centerDist as number) : 0;
  } else {
    const tIn = clamp01(Number.isFinite(opts.t) ? (opts.t as number) : 0.5);
    centerDist = tIn * arc.total;
  }
  if (arc.total > 0) {
    const lo = margin + totalWidth / 2;
    const hi = arc.total - margin - totalWidth / 2;
    centerDist = hi > lo ? Math.min(hi, Math.max(lo, centerDist)) : arc.total / 2;
  }
  const halfHeight = halfBoxOpt > 0 ? halfBoxOpt : fs * 0.62;
  const built = buildGlyphLayout(
    arc,
    chars,
    measured.advances,
    measured.widths,
    tr,
    fs,
    centerDist,
    perp,
    halfHeight,
    opts.strictCurve === true,
    Number.isFinite(opts.angleWindowPx) ? (opts.angleWindowPx as number) : 0,
  );
  const tOut = arc.total > 0 ? clamp01(centerDist / arc.total) : 0.5;
  const centerSm = arc.total > 0 ? samplePolylineAtDistance(arc, centerDist) : null;
  return {
    text: finalText,
    sourceText,
    fontSize: fs,
    tracking: tr,
    glyphs: built.glyphs,
    arc,
    totalWidth,
    centerArc: centerDist,
    t: tOut,
    startArc: centerDist - totalWidth / 2,
    endArc: centerDist + totalWidth / 2,
    box: built.box,
    perpOffset: perp,
    x: centerSm ? centerSm.x : 0,
    y: centerSm ? centerSm.y : 0,
    angle: centerSm ? centerSm.angle : 0,
    fallback: built.fallback,
    truncated,
    fontScale,
    halfHeight,
    widths: measured.widths,
  };
}

/* ------------------------------------------------------------------ */
/* Banda curva (placa) y anclaje del run con obstáculos                */
/* ------------------------------------------------------------------ */

/** Banda/placa curva que envuelve un tramo de la polilínea. */
export interface LinkTextBand {
  /** Puntos de la línea central muestreados por arco. */
  center: LinkTextPoint[];
  /** Borde superior (normal +) y borde inferior (normal -) en el mismo orden. */
  top: LinkTextPoint[];
  bottom: LinkTextPoint[];
  /** Contorno cerrado: `top` directo + `bottom` inverso. */
  outline: LinkTextPoint[];
  from: number;
  to: number;
  halfWidth: number;
  /** Tangente normalizada en ambos extremos. */
  startAngle: number;
  endAngle: number;
}

export interface LinkTextBandOptions {
  /** Nº de muestras a lo largo del tramo (default: ~1 cada 6 px, 2..64). */
  steps?: number;
  /** Onda de semiancho (cinta): amplitud, fase y ciclos. */
  wave?: { amp: number; phase: number; cycles?: number };
}

/**
 * Construye la banda/placa curva que sigue la polilínea entre `fromArc` y
 * `toArc`: bordes superior/inferior desplazados por la normal y contorno
 * cerrado. Pura y determinista; la usan el renderer, la vista previa y el
 * fallback SVG para que todos dibujen la MISMA geometría.
 */
export function linkTextBandPolygon(
  pts: readonly LinkTextPoint[],
  fromArc: number,
  toArc: number,
  halfWidth: number,
  opts: LinkTextBandOptions = {},
): LinkTextBand {
  const arc = polylineArc(pts);
  const half = Math.max(0.5, Number.isFinite(halfWidth) ? halfWidth : 12);
  const from = Math.max(0, Math.min(arc.total, Number.isFinite(fromArc) ? fromArc : 0));
  const to = Math.max(from, Math.min(arc.total, Number.isFinite(toArc) ? toArc : 0));
  const span = to - from;
  if (!(arc.total > 0) || !(span > 0.5) || arc.pts.length < 2) {
    return { center: [], top: [], bottom: [], outline: [], from, to, halfWidth: half, startAngle: 0, endAngle: 0 };
  }
  const autoSteps = Math.max(2, Math.min(64, Math.ceil(span / 6) + 1));
  const steps = Math.max(2, Math.min(96, Math.floor(Number.isFinite(opts.steps) ? (opts.steps as number) : autoSteps)));
  const wave = opts.wave;
  const center: LinkTextPoint[] = [];
  const top: LinkTextPoint[] = [];
  const bottom: LinkTextPoint[] = [];
  let startAngle = 0;
  let endAngle = 0;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const d = from + span * u;
    const sm = samplePolylineAtDistance(arc, d);
    if (!sm) continue;
    const nx = -Math.sin(sm.angle);
    const ny = Math.cos(sm.angle);
    let hw = half;
    if (wave && Number.isFinite(wave.amp)) {
      const cycles = Number.isFinite(wave.cycles) ? (wave.cycles as number) : 1;
      const ph = Number.isFinite(wave.phase) ? wave.phase : 0;
      hw = half + Math.sin(u * Math.PI * 2 * cycles + ph) * wave.amp;
      hw = Math.max(half * 0.35, hw);
    }
    center.push({ x: sm.x, y: sm.y });
    top.push({ x: sm.x + nx * hw, y: sm.y + ny * hw });
    bottom.push({ x: sm.x - nx * hw, y: sm.y - ny * hw });
    if (i === 0) startAngle = sm.angle;
    if (i === steps) endAngle = sm.angle;
  }
  const outline: LinkTextPoint[] = [...top, ...[...bottom].reverse()];
  return { center, top, bottom, outline, from, to, halfWidth: half, startAngle, endAngle };
}

/** Línea paralela a la banda a `lateral` px del centro (+ = hacia `top`). */
export function linkTextBandLine(band: LinkTextBand, lateral: number): LinkTextPoint[] {
  const n = Math.min(band.center.length, band.top.length, band.bottom.length);
  const h = band.halfWidth;
  const out: LinkTextPoint[] = [];
  if (!(h > 0) || n === 0) return out;
  const offTop = (h + lateral) / (2 * h);
  const offBottom = (h - lateral) / (2 * h);
  for (let i = 0; i < n; i++) {
    out.push({
      x: band.top[i].x * offTop + band.bottom[i].x * offBottom,
      y: band.top[i].y * offTop + band.bottom[i].y * offBottom,
    });
  }
  return out;
}

/** Punto de la banda en la fracción `frac` (0..1) de su centro y offset
 *  lateral (`lateral` px; + hacia `top`) con la tangente local normalizada. */
export function linkTextBandPointAt(
  band: LinkTextBand,
  frac: number,
  lateral: number,
): { x: number; y: number; angle: number } | null {
  const n = band.center.length;
  if (n < 2) return null;
  const f = clamp01(frac) * (n - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(n - 1, i0 + 1);
  const u = f - i0;
  const t0 = band.top[i0] ?? band.center[i0];
  const t1 = band.top[i1] ?? band.center[i1];
  const b0 = band.bottom[i0] ?? band.center[i0];
  const b1 = band.bottom[i1] ?? band.center[i1];
  const top = { x: t0.x + (t1.x - t0.x) * u, y: t0.y + (t1.y - t0.y) * u };
  const bottom = { x: b0.x + (b1.x - b0.x) * u, y: b0.y + (b1.y - b0.y) * u };
  const h = band.halfWidth;
  const offTop = (h + lateral) / (2 * h);
  const offBottom = (h - lateral) / (2 * h);
  const x = top.x * offTop + bottom.x * offBottom;
  const y = top.y * offTop + bottom.y * offBottom;
  const a = band.center[Math.max(0, i0 - 1)];
  const b = band.center[Math.min(n - 1, i0 + 2)];
  const angle = normalizeTangentAngle(Math.atan2(b.y - a.y, b.x - a.x));
  return { x, y, angle };
}

export interface LinkTextRunAnchor {
  run: LinkTextGlyphRun;
  t: number;
  manual: boolean;
  clearance: number;
  fits: boolean;
  box: LinkTextBox;
  /** Posición fija en `t` (sólo deslizamiento mínimo si un nodo lo tapa). */
  lockPosition?: boolean;
}

export interface ChooseLinkTextRunOptions {
  fontSize: number;
  tracking?: number;
  advanceOf?: LinkTextAdvanceFn;
  maxFrac?: number;
  /** Semialto de la banda/placa (agranda la caja de colisión). */
  bandHalf?: number;
  /** Posición manual 0..1; `null`/ausente = búsqueda automática. */
  t?: number | null;
  /** Rango automático de búsqueda (default 0.2..0.8). */
  minT?: number;
  maxT?: number;
  preferredT?: number;
  samples?: number;
  /** Margen extra de colisión alrededor de la caja (px; default 3). */
  pad?: number;
  /** Mantiene el punto base (`t` manual o `preferredT`) sin búsqueda por muestras. */
  lockPosition?: boolean;
  /** Pegado estricto a la curva suavizada (sin `fallback` recto, ángulos por cuerda ancha). */
  strictCurve?: boolean;
  angleWindowPx?: number;
  /** No encoge ni elipsiza el texto para que quepa (tamaño explícito del usuario). */
  noFit?: boolean;
}

/**
 * Elige la posición del run curvo a lo largo de la polilínea:
 *  - manual (`t` definido): respeta la posición (limitada al rango útil); si
 *    cae sobre un obstáculo y existe un hueco libre cercano, se recoloca al
 *    hueco libre más próximo (nunca bajo una caja si es evitable);
 *  - automático: muestrea por arco priorizando tramos libres, luego holgura y
 *    cercanía al centro (`preferredT`), evitando cajas de nodos y etiquetas.
 */
export function chooseLinkTextRun(
  pts: readonly LinkTextPoint[],
  text: string,
  obstacles: readonly LinkTextBox[],
  opts: ChooseLinkTextRunOptions,
): LinkTextRunAnchor | null {
  const arc = polylineArc(pts);
  if (!(arc.total > 1)) return null;
  const sourceText = cleanEnramadaLinkText(text);
  if (!sourceText) return null;
  const fs = Number.isFinite(opts.fontSize) && opts.fontSize > 0 ? opts.fontSize : 13;
  const tracking = Number.isFinite(opts.tracking) ? (opts.tracking as number) : LINK_TEXT_DEFAULT_TRACKING;
  const advanceOf = typeof opts.advanceOf === "function" ? opts.advanceOf : defaultLinkTextAdvance;
  const maxFrac = clamp01(Number.isFinite(opts.maxFrac) ? (opts.maxFrac as number) : 0.86);
  const bandHalf = Number.isFinite(opts.bandHalf) ? Math.max(0, opts.bandHalf as number) : 0;
  const pad = Math.max(0, Number.isFinite(opts.pad) ? (opts.pad as number) : 3);
  const boxesAll = Array.isArray(obstacles)
    ? obstacles.filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.w) && Number.isFinite(b.h))
    : [];
  /* Prefiltra obstáculos cercanos al nexo (abarato en mapas grandes). */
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
  const reach = fs * 3 + 70 + bandHalf * 2;
  const boxes = boxesAll.filter(
    (b) => b.x <= eMaxX + reach && b.x + b.w >= eMinX - reach && b.y <= eMaxY + reach && b.y + b.h >= eMinY - reach,
  );
  const evalAt = (fraction: number): LinkTextRunAnchor => {
    const run = linkTextGlyphRun(arc.pts, sourceText, fs, tracking, {
      t: fraction,
      advanceOf,
      maxFrac,
      boxHalfHeight: bandHalf > 0 ? bandHalf : undefined,
      strictCurve: opts.strictCurve === true,
      ...(opts.angleWindowPx !== undefined ? { angleWindowPx: opts.angleWindowPx } : {}),
      ...(opts.noFit === true ? { noFit: true, ellipsis: false } : {}),
    });
    const probe: LinkTextBox = { x: run.box.x - pad, y: run.box.y - pad, w: run.box.w + pad * 2, h: run.box.h + pad * 2 };
    let clearance = 1000;
    for (const ob of boxes) {
      const gap = rectClearance(probe, ob);
      if (gap < clearance) clearance = gap;
    }
    if (boxes.length === 0) clearance = 1000;
    return { run, t: run.t, manual: false, clearance, fits: clearance >= 0, box: run.box };
  };

  const manualInput = typeof opts.t === "number" && Number.isFinite(opts.t) ? clamp01(opts.t) : null;
  if (opts.lockPosition === true) {
    const baseT = manualInput !== null ? manualInput : clamp01(Number.isFinite(opts.preferredT) ? (opts.preferredT as number) : 0.5);
    const base = evalAt(baseT);
    base.manual = manualInput !== null;
    base.lockPosition = true;
    if (base.fits || boxes.length === 0) return base;
    for (let k = 1; k <= 60; k++) {
      const d = (k / 60) * 0.5;
      const tNeg = baseT - d;
      if (tNeg >= 0.02) {
        const cand = evalAt(tNeg);
        if (cand.fits) {
          cand.manual = manualInput !== null;
          cand.lockPosition = true;
          return cand;
        }
      }
      const tPos = baseT + d;
      if (tPos <= 0.98) {
        const cand = evalAt(tPos);
        if (cand.fits) {
          cand.manual = manualInput !== null;
          cand.lockPosition = true;
          return cand;
        }
      }
    }
    return base;
  }
  if (manualInput !== null) {
    const direct = evalAt(manualInput);
    direct.manual = true;
    direct.t = direct.run.t;
    if (direct.fits || boxes.length === 0) return direct;
    /* Manual sobre obstáculo: busca el hueco libre más cercano a la posición pedida. */
    const steps = 49;
    let best: LinkTextRunAnchor | null = null;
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

  const minT = Math.max(0, Math.min(1, Number.isFinite(opts.minT) ? (opts.minT as number) : 0.2));
  const maxT = Math.max(minT, Math.min(1, Number.isFinite(opts.maxT) ? (opts.maxT as number) : 0.8));
  const prefT = Math.max(minT, Math.min(maxT, Number.isFinite(opts.preferredT) ? (opts.preferredT as number) : 0.5));
  const samples = Math.max(3, Math.min(97, Math.floor(Number.isFinite(opts.samples) ? (opts.samples as number) : 29)));
  let best: LinkTextRunAnchor | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < samples; i++) {
    const frac = minT + ((maxT - minT) * i) / (samples - 1);
    const cand = evalAt(frac);
    const score =
      (cand.fits ? 1000 + Math.min(cand.clearance, 120) * 0.2 : Math.max(-100, cand.clearance) * 10) -
      Math.abs(cand.run.t - prefT) * 240;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

/** Holgura mínima (px; con `pad` extra) de la caja del run frente a obstáculos. */
export function linkTextRunClearance(run: LinkTextGlyphRun, obstacles: readonly LinkTextBox[], pad = 3): number {
  const p = Math.max(0, Number.isFinite(pad) ? pad : 3);
  const boxes = Array.isArray(obstacles)
    ? obstacles.filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.w) && Number.isFinite(b.h))
    : [];
  if (boxes.length === 0) return 1000;
  const probe: LinkTextBox = { x: run.box.x - p, y: run.box.y - p, w: run.box.w + p * 2, h: run.box.h + p * 2 };
  let clearance = 1000;
  for (const ob of boxes) {
    const gap = rectClearance(probe, ob);
    if (gap < clearance) clearance = gap;
  }
  return clearance;
}

/**
 * Polilínea densa que reproduce exactamente `traceSmooth` del renderer
 * (cuadráticas con control en cada vértice entre puntos medios y segmento final
 * al último vértice): medir el arco sobre ella mide la curva pintada, no las
 * cuerdas rectas de la simulación.
 */
export function traceSmoothPolyline(pts: readonly LinkTextPoint[], subdiv = 8): LinkTextPoint[] {
  const n = pts.length;
  const out: LinkTextPoint[] = [];
  if (n === 0) return out;
  if (n === 1) return [{ x: pts[0].x, y: pts[0].y }];
  const steps = Math.max(2, Math.min(32, Math.floor(Number.isFinite(subdiv) ? subdiv : 8)));
  let cx = pts[0].x;
  let cy = pts[0].y;
  out.push({ x: cx, y: cy });
  for (let i = 1; i < n - 1; i++) {
    const qx = pts[i].x;
    const qy = pts[i].y;
    const ex = (pts[i].x + pts[i + 1].x) * 0.5;
    const ey = (pts[i].y + pts[i + 1].y) * 0.5;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push({
        x: u * u * cx + 2 * u * t * qx + t * t * ex,
        y: u * u * cy + 2 * u * t * qy + t * t * ey,
      });
    }
    cx = ex;
    cy = ey;
  }
  const lx = pts[n - 1].x;
  const ly = pts[n - 1].y;
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    out.push({ x: cx + (lx - cx) * t, y: cy + (ly - cy) * t });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Métricas por estilo + planificación del run (compartida)            */
/* ------------------------------------------------------------------ */

export interface LinkTextStyleMetrics {
  /** Tamaño de fuente normal (px). */
  fontSize: number;
  /** Tamaño compacto si no cabe (px). */
  compactFontSize: number;
  tracking: number;
  /** Semialto de la banda/placa (px desde la línea central). */
  bandHalf: number;
  /** Ancho máximo como fracción del arco. */
  maxFrac: number;
}

const LINK_TEXT_STYLE_METRICS: Record<ResolvedLinkTextArt, LinkTextStyleMetrics> = {
  none: { fontSize: 13, compactFontSize: 11, tracking: 0.4, bandHalf: 13, maxFrac: 0.84 },
  wrapped: { fontSize: 13, compactFontSize: 11, tracking: 0.5, bandHalf: 11, maxFrac: 0.88 },
  carved: { fontSize: 13, compactFontSize: 11, tracking: 0.4, bandHalf: 16, maxFrac: 0.82 },
  leaves: { fontSize: 13, compactFontSize: 11, tracking: 0.4, bandHalf: 15, maxFrac: 0.8 },
  neon: { fontSize: 13, compactFontSize: 11, tracking: 0.45, bandHalf: 14, maxFrac: 0.82 },
  crystal: { fontSize: 13, compactFontSize: 11, tracking: 0.45, bandHalf: 16, maxFrac: 0.8 },
  ribbon: { fontSize: 13, compactFontSize: 11, tracking: 0.45, bandHalf: 14, maxFrac: 0.82 },
  tag: { fontSize: 13, compactFontSize: 11, tracking: 0.4, bandHalf: 13.5, maxFrac: 0.8 },
  ink: { fontSize: 13, compactFontSize: 11, tracking: 0.35, bandHalf: 15, maxFrac: 0.8 },
  engraved: { fontSize: 13, compactFontSize: 11, tracking: 0.45, bandHalf: 14, maxFrac: 0.8 },
  pixel: { fontSize: 12, compactFontSize: 10, tracking: 0.5, bandHalf: 13, maxFrac: 0.82 },
};

/** Métricas de dibujo (fuente, tracking, semialto y ancho máximo) por estilo. */
export function linkTextStyleMetrics(style: ResolvedLinkTextArt | EnramadaLinkTextArt | string | null | undefined): LinkTextStyleMetrics {
  const key = typeof style === "string" ? style : "none";
  const hit = (LINK_TEXT_STYLE_METRICS as Record<string, LinkTextStyleMetrics>)[key];
  if (hit) return hit;
  return LINK_TEXT_STYLE_METRICS.none;
}

export interface PlanLinkTextRunOptions {
  /** Posición manual 0..1 (null/ausente = automática). */
  manualT?: number | null;
  advanceOf?: LinkTextAdvanceFn;
  /** Escala de fuente (miniaturas / previews). */
  fontSizeScale?: number;
  /** Ancho máximo como fracción del arco (default: el del estilo). */
  maxFrac?: number;
  /** Intentar tamaño compacto si el normal no cabe (default true). */
  allowCompact?: boolean;
  /** Radio mínimo de arco para dibujar (default 14 px). */
  minArc?: number;
  pad?: number;
  minT?: number;
  maxT?: number;
  preferredT?: number;
  samples?: number;
  /** Conserva el punto base y el tamaño normal (sólo desliz mínimo por nodo). */
  lockPosition?: boolean;
  /** Pegado estricto a la curva suavizada (sin `fallback` recto). */
  strictCurve?: boolean;
  angleWindowPx?: number;
  /** Tamaño explícito en px: conserva exactamente ese cuerpo (sin compacto ni auto-encogido). */
  fontSize?: number;
}

export interface PlannedLinkTextRun {
  run: LinkTextGlyphRun;
  style: ResolvedLinkTextArt;
  fontSize: number;
  tracking: number;
  bandHalf: number;
  fits: boolean;
  clearance: number;
  manual: boolean;
  compact: boolean;
  t: number;
  lockPosition?: boolean;
  explicitFontSize?: number;
}

/**
 * Planifica el run curvo de un rótulo con un estilo resuelto: prueba el tamaño
 * normal y, si no cabe y es automático, el compacto; con posición manual
 * conserva la posición (limitada al rango útil, recolocada al hueco libre más
 * cercano si es posible). Punto único compartido por renderer, geometría de UI,
 * vista previa y fallback SVG.
 */
export function planLinkTextRun(
  pts: readonly LinkTextPoint[],
  text: string,
  style: ResolvedLinkTextArt | EnramadaLinkTextArt | string | null | undefined,
  obstacles: readonly LinkTextBox[],
  opts: PlanLinkTextRunOptions = {},
): PlannedLinkTextRun | null {
  const st: ResolvedLinkTextArt =
    style === "wrapped" ||
    style === "carved" ||
    style === "leaves" ||
    style === "neon" ||
    style === "crystal" ||
    style === "ribbon" ||
    style === "tag" ||
    style === "ink" ||
    style === "engraved" ||
    style === "pixel"
      ? style
      : "none";
  const arc = polylineArc(pts);
  const minArc = Number.isFinite(opts.minArc) ? (opts.minArc as number) : 14;
  if (!(arc.total >= minArc)) return null;
  const src = cleanEnramadaLinkText(text);
  if (!src) return null;
  const metrics = linkTextStyleMetrics(st);
  const customFs = cleanEnramadaLinkTextSize(opts.fontSize);
  const scale = Number.isFinite(opts.fontSizeScale) && (opts.fontSizeScale as number) > 0 ? (opts.fontSizeScale as number) : 1;
  const manualT = typeof opts.manualT === "number" && Number.isFinite(opts.manualT) ? clamp01(opts.manualT) : null;
  const fsRatio = customFs !== undefined ? customFs / metrics.fontSize : scale;
  const fullBandHalf = customFs !== undefined ? metrics.bandHalf * fsRatio : metrics.bandHalf;
  const fullTracking = metrics.tracking * fsRatio;
  const base = {
    advanceOf: opts.advanceOf,
    bandHalf: fullBandHalf,
    pad: opts.pad,
    minT: opts.minT,
    maxT: opts.maxT,
    preferredT: opts.preferredT,
    samples: opts.samples,
    lockPosition: opts.lockPosition === true,
    strictCurve: opts.strictCurve === true,
    ...(opts.angleWindowPx !== undefined ? { angleWindowPx: opts.angleWindowPx } : {}),
    ...(customFs !== undefined ? { noFit: true } : {}),
  };
  const fullFs = customFs ?? metrics.fontSize * scale;
  const fullMaxFrac = Number.isFinite(opts.maxFrac) ? clamp01(opts.maxFrac as number) : metrics.maxFrac;
  const full = chooseLinkTextRun(pts, src, obstacles, {
    ...base,
    fontSize: fullFs,
    tracking: fullTracking,
    maxFrac: fullMaxFrac,
    t: manualT,
  });
  const toPlanned = (
    a: LinkTextRunAnchor,
    fontSize: number,
    tracking: number,
    compact: boolean,
    bandHalf = metrics.bandHalf,
  ): PlannedLinkTextRun => ({
    run: a.run,
    style: st,
    fontSize,
    tracking,
    bandHalf,
    fits: a.fits,
    clearance: a.clearance,
    manual: a.manual,
    compact,
    t: a.t,
    lockPosition: opts.lockPosition === true,
    ...(customFs !== undefined ? { explicitFontSize: customFs } : {}),
  });
  if (!full) return null;
  if (customFs !== undefined) return toPlanned(full, fullFs, fullTracking, false, fullBandHalf);
  if (full.fits || manualT !== null || opts.lockPosition === true) return toPlanned(full, fullFs, metrics.tracking * scale, false);
  if (opts.allowCompact !== false) {
    const cFs = metrics.compactFontSize * scale;
    const compact = chooseLinkTextRun(pts, src, obstacles, {
      ...base,
      fontSize: cFs,
      tracking: metrics.tracking * scale,
      maxFrac: Math.max(0.5, fullMaxFrac * 0.9),
      t: null,
    });
    if (compact && compact.fits) return toPlanned(compact, cFs, metrics.tracking * scale, true);
  }
  return toPlanned(full, fullFs, metrics.tracking * scale, false);
}

/* ------------------------------------------------------------------ */
/* Hit-test geométrico sobre polilíneas                                */
/* ------------------------------------------------------------------ */

export interface PolylineHit {
  /** Distancia euclídea al punto más cercano de la polilínea. */
  dist: number;
  /** Fracción 0..1 por longitud de arco del punto más cercano. */
  t: number;
  x: number;
  y: number;
  /** Tangente normalizada en el punto más cercano. */
  angle: number;
  /** Índice de segmento (entre pts[i] y pts[i+1]). */
  segment: number;
}

/** Punto de la polilínea más cercano a (x, y), con su distancia y fracción `t`. */
export function nearestPointOnPolyline(
  pts: readonly LinkTextPoint[],
  x: number,
  y: number,
): PolylineHit | null {
  const arc = polylineArc(pts);
  if (!(arc.total > 0) || arc.pts.length < 2) return null;
  const px = Number.isFinite(x) ? x : 0;
  const py = Number.isFinite(y) ? y : 0;
  let best: PolylineHit | null = null;
  for (let i = 1; i < arc.pts.length; i++) {
    const a = arc.pts[i - 1];
    const b = arc.pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const segLen = Math.sqrt(len2);
    if (segLen < 1e-9) continue;
    const f = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
    const qx = a.x + dx * f;
    const qy = a.y + dy * f;
    const dist = Math.hypot(px - qx, py - qy);
    if (!best || dist < best.dist - 1e-9) {
      const arcDist = arc.arcs[i - 1] + segLen * f;
      best = {
        dist,
        t: clamp01(arcDist / arc.total),
        x: qx,
        y: qy,
        angle: normalizeTangentAngle(Math.atan2(dy, dx)),
        segment: i - 1,
      };
    }
  }
  return best;
}

/** Hit-test con tolerancia (px mundo): devuelve el punto más cercano si está a
 *  `tol` o menos, o `null` si el clic cae lejos de la polilínea. */
export function hitTestPolyline(
  pts: readonly LinkTextPoint[],
  x: number,
  y: number,
  tol: number,
): PolylineHit | null {
  const t = Number.isFinite(tol) ? Math.max(0, tol) : 0;
  if (!(t > 0)) return null;
  const hit = nearestPointOnPolyline(pts, x, y);
  return hit && hit.dist <= t ? hit : null;
}

/** ¿Cae (x, y) dentro de la caja del run (con margen `pad` px)? */
export function linkTextRunHit(run: Pick<LinkTextGlyphRun, "box"> | null | undefined, x: number, y: number, pad = 0): boolean {
  if (!run || !run.box) return false;
  const p = Number.isFinite(pad) && pad > 0 ? pad : 0;
  const b = run.box;
  return x >= b.x - p && x <= b.x + b.w + p && y >= b.y - p && y <= b.y + b.h + p;
}
