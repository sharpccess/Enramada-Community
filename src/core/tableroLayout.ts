/**
 * Escena pura del Tablero analítico de Tropikal Enramada (sin DOM, sin canvas).
 *
 * `tableroLayout(tablero, w, h, palette, opts)` convierte un Tablero en una
 * lista ordenada de primitivas geométricas en coordenadas locales 0..w × 0..h
 * (origen arriba-izquierda) que después pintan tanto el canvas como el SVG.
 * Todo es determinista: no usa reloj, aleatoriedad ni estado global.
 *
 * Misma familia visual que SmartArt (`drawSmartArtBody`): panel con degradado
 * y borde de acento, cabecera con chip numérico + título auto-ajustado + nota +
 * badge, separador, cuerpo con tarjetas y, en acabado «vivo», puntos de luz y
 * borde interior.
 */
import {
  TABLERO_UI_LABELS,
  TABLERO_LADO_LABELS,
  TABLERO_FODA_LABELS,
  TABLERO_FODA_GRUPOS,
  TABLERO_MARCA_SIMBOLO,
  TABLERO_MARCA_COLOR,
  TABLERO_ESTADO_COLOR,
  TABLERO_FODA_COLOR,
  tableroDecisionScores,
  tableroComparadorLider,
  tableroColumnaTotales,
  tableroResumen,
  tableroRevealSteps,
  tableroVisibleFilaIds,
  tableroLabel,
  tableroEsRejilla,
  tableroTextoFactor,
  type Tablero,
  type TableroColumna,
  type TableroFila,
  type TableroFodaGrupo,
  type TableroLado,
  type TableroMarca,
  type TableroEstado,
  type TableroTipo,
} from "./tablero";

/* ------------------------------------------------------------------ */
/* Tipos públicos                                                      */
/* ------------------------------------------------------------------ */

export interface TableroPalette {
  accent: string;
  text: string;
  sub: string;
  plate: string;
  bg0: string;
  bg1: string;
  bg2: string;
  rim: string;
  si: string;
  no: string;
  parcial: string;
  na: string;
  fodaF: string;
  fodaD: string;
  fodaO: string;
  fodaA: string;
  estadoHecho: string;
  estadoPendiente: string;
  estadoRiesgo: string;
  estadoBloqueado: string;
  vivo: boolean;
}

export type TableroAlign = "left" | "center" | "right";

export type TableroPrim =
  | { kind: "panel"; x: number; y: number; w: number; h: number; r: number; accent: string; bg0: string; bg1: string; bg2: string; rim: string; vivo: boolean }
  | { kind: "rect"; x: number; y: number; w: number; h: number; r?: number; fill?: string; fillAlpha?: number; stroke?: string; strokeAlpha?: number; lw?: number; dash?: number[]; glow?: string }
  | { kind: "circle"; cx: number; cy: number; r: number; fill?: string; fillAlpha?: number; stroke?: string; strokeAlpha?: number; lw?: number }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; strokeAlpha?: number; lw?: number; dash?: number[] }
  | { kind: "text"; text: string; x: number; y: number; size: number; weight: number; color: string; align: TableroAlign; alpha?: number; italic?: boolean }
  | { kind: "progress"; x: number; y: number; w: number; h: number; r: number; frac: number; color: string; track: string; alpha?: number };

export type TableroInlineTargetKind =
  | "title"
  | "note"
  | "colHeader"
  | "rowText"
  | "cellMark"
  | "cellText"
  | "cellValue"
  | "peso"
  | "veredicto"
  | "estado"
  | "lado"
  | "grupo";

/**
 * Zona editable en el lienzo (coordenadas locales 0..w × 0..h de la escena).
 * Sólo se emite cuando `opts.inlineTargets === true` y NUNCA altera las
 * primitivas, filas o columnas pintadas: el editor en línea pinta controles DOM
 * encima usando estas cajas y conserva los chips visibles de canvas debajo.
 */
export interface TableroInlineTarget {
  /** Clave estable para React/DOM (`kind:filaId:colId` o literal). */
  key: string;
  kind: TableroInlineTargetKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Color opaco `#rrggbb` muestreado del fondo real bajo el texto del campo. */
  bgColor: string;
  color: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: "normal" | "italic";
  align: TableroAlign;
  lineHeight: number;
  valorActual: string;
  filaId?: string;
  colId?: string;
  marca?: TableroMarca;
  estado?: TableroEstado;
  lado?: TableroLado;
  grupo?: TableroFodaGrupo;
}

export interface TableroScene {
  w: number;
  h: number;
  accent: string;
  prims: TableroPrim[];
  rows: Array<{ id: string; x: number; y: number; w: number; h: number; visible: boolean; active: boolean }>;
  columns: Array<{ id: string; x: number; w: number }>;
  steps: number;
  revealed: number;
  active: number | null;
  headerBottom: number;
  /** Presente únicamente con `inlineTargets: true` (no cambia la escena pintada). */
  targets?: TableroInlineTarget[];
}

export interface TableroLayoutOptions {
  /** nº de pasos visibles; ausente = todo visible */
  revealed?: number;
  /** paso activo (0-based); ausente = revealed-1 si revealed>0 */
  active?: number | null;
  /** 0..1 asiento del paso activo (count-up de totales/ganador); ausente = 1 */
  settle?: number;
  /** título del nodo (cabecera) */
  title?: string;
  /** nota del nodo (subtítulo breve) */
  note?: string;
  /** número/numeración del nodo (chip a la izquierda) */
  number?: string;
  /** "es"|"en"|"pt"|"fr"|"de" para etiquetas propias */
  lang?: string;
  /** Adjunta `scene.targets` para el editor inline SIN tocar prims/rows/columns/active. */
  inlineTargets?: boolean;
}

type RectPrim = Extract<TableroPrim, { kind: "rect" }>;
type CirclePrim = Extract<TableroPrim, { kind: "circle" }>;
type LinePrim = Extract<TableroPrim, { kind: "line" }>;
type ProgressPrim = Extract<TableroPrim, { kind: "progress" }>;
type SceneRow = TableroScene["rows"][number];
type SceneCol = TableroScene["columns"][number];

/* ------------------------------------------------------------------ */
/* Color: parseo, mezcla y contraste                                   */
/* ------------------------------------------------------------------ */

function parseColor(raw: string): [number, number, number] | null {
  const s = String(raw ?? "").trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (m) {
    const h = m[1];
    if (h.length === 3) {
      return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
    }
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(s);
  if (rgb) {
    const r = Number(rgb[1]);
    const g = Number(rgb[2]);
    const b = Number(rgb[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b))];
    }
  }
  return null;
}

function toHex2(v: number): string {
  const n = Math.max(0, Math.min(255, Math.round(v)));
  return n.toString(16).padStart(2, "0");
}

function mixColor(a: string, b: string, amount: number): string {
  const ca = parseColor(a);
  const cb = parseColor(b);
  if (!ca || !cb) return a;
  const t = clamp01(amount);
  return `#${toHex2(ca[0] + (cb[0] - ca[0]) * t)}${toHex2(ca[1] + (cb[1] - ca[1]) * t)}${toHex2(ca[2] + (cb[2] - ca[2]) * t)}`;
}

function luminance(color: string): number {
  const c = parseColor(color);
  if (!c) return 0;
  return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
}

/** Texto legible sobre un relleno de color (oscuro si el fondo es claro). */
function onColor(color: string): string {
  return luminance(color) > 0.45 ? "#14110a" : "#ffffff";
}

function strOr(v: unknown, fallback: string): string {
  return typeof v === "string" && v.trim().length > 0 ? v : fallback;
}

const FALLBACK_PALETTE: TableroPalette = {
  accent: "#2ef2ff",
  text: "#f4f1ff",
  sub: "rgba(255,255,255,0.68)",
  plate: "#121020",
  bg0: "#150f28",
  bg1: "#150f28",
  bg2: "#2a2248",
  rim: "#4a4270",
  si: TABLERO_MARCA_COLOR.si,
  no: TABLERO_MARCA_COLOR.no,
  parcial: TABLERO_MARCA_COLOR.parcial,
  na: TABLERO_MARCA_COLOR.na,
  fodaF: TABLERO_FODA_COLOR.f,
  fodaD: TABLERO_FODA_COLOR.d,
  fodaO: TABLERO_FODA_COLOR.o,
  fodaA: TABLERO_FODA_COLOR.a,
  estadoHecho: TABLERO_ESTADO_COLOR.hecho,
  estadoPendiente: TABLERO_ESTADO_COLOR.pendiente,
  estadoRiesgo: TABLERO_ESTADO_COLOR.riesgo,
  estadoBloqueado: TABLERO_ESTADO_COLOR.bloqueado,
  vivo: true,
};

/** Paleta del Tablero derivada del tema de la app y el acabado del nodo. */
export function tableroPaletteFromTheme(
  theme: { accent: string; textMain: string; textNote: string; cardPlate: string; cardFrameDark: string; cardFrameMid: string; cardFrameLight: string; cardRim: string },
  acabado: "vivo" | "sobrio",
): TableroPalette {
  const th = (theme && typeof theme === "object" ? theme : {}) as Partial<typeof theme>;
  const vivo = acabado !== "sobrio";
  const accent = strOr(th.accent, FALLBACK_PALETTE.accent);
  const frameDark = strOr(th.cardFrameDark, FALLBACK_PALETTE.bg1);
  const frameMid = strOr(th.cardFrameMid, FALLBACK_PALETTE.bg2);
  const frameLight = strOr(th.cardFrameLight, FALLBACK_PALETTE.rim);
  return {
    accent,
    text: strOr(th.textMain, FALLBACK_PALETTE.text),
    sub: strOr(th.textNote, FALLBACK_PALETTE.sub),
    plate: strOr(th.cardPlate, FALLBACK_PALETTE.plate),
    bg0: mixColor(frameDark, accent, vivo ? 0.2 : 0.08),
    bg1: frameDark,
    bg2: mixColor(frameMid, frameDark, 0.35),
    rim: frameLight,
    si: TABLERO_MARCA_COLOR.si,
    no: TABLERO_MARCA_COLOR.no,
    parcial: TABLERO_MARCA_COLOR.parcial,
    na: TABLERO_MARCA_COLOR.na,
    fodaF: TABLERO_FODA_COLOR.f,
    fodaD: TABLERO_FODA_COLOR.d,
    fodaO: TABLERO_FODA_COLOR.o,
    fodaA: TABLERO_FODA_COLOR.a,
    estadoHecho: TABLERO_ESTADO_COLOR.hecho,
    estadoPendiente: TABLERO_ESTADO_COLOR.pendiente,
    estadoRiesgo: TABLERO_ESTADO_COLOR.riesgo,
    estadoBloqueado: TABLERO_ESTADO_COLOR.bloqueado,
    vivo,
  };
}

/* ------------------------------------------------------------------ */
/* Utilidades numéricas y de texto                                     */
/* ------------------------------------------------------------------ */

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function fin(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function cleanText(raw: unknown, max = 4000): string {
  if (raw === null || raw === undefined) return "";
  const s = typeof raw === "string" ? raw : typeof raw === "number" ? String(raw) : "";
  return s.replace(/\s+/g, " ").trim().slice(0, Math.max(0, max)).trim();
}

function fmtNum(v: number): string {
  if (!Number.isFinite(v)) return "0";
  const rounded = Math.round(v * 10) / 10;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded));
  return rounded.toFixed(1).replace(/\.0$/, "");
}

function fmtPct(v: number): string {
  if (!Number.isFinite(v)) return "0%";
  if (Math.abs(v - Math.round(v)) < 0.05) return `${Math.round(v)}%`;
  return `${v.toFixed(1)}%`;
}

/* ------------------------------------------------------------------ */
/* Medida y ajuste de texto (estimación conservadora, sin DOM)         */
/* ------------------------------------------------------------------ */

const NARROW_CHARS = new Set([
  "i", "l", "I", "1", "t", "f", "j", "r", ".", ",", ":", ";", "!", "|", "'", "`", "(", ")", "[", "]", "-", "·", "í", "ì", "î", "ï", "Í", "Ì", "Î", "Ï",
  "l", "ﬁ", "ﬂ",
]);
const WIDE_CHARS = new Set(["m", "w", "M", "W", "@", "%", "&", "Ñ", "ñ", "Œ", "œ"]);

function isZeroWidthChar(cp: number): boolean {
  return (
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x1ab0 && cp <= 0x1aff) ||
    (cp >= 0x1dc0 && cp <= 0x1dff) ||
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe20 && cp <= 0xfe2f) ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    cp === 0x200b ||
    cp === 0x200c ||
    cp === 0x200d ||
    cp === 0xfeff
  );
}

function charFactor(ch: string, weight: number): number {
  const cp = ch.codePointAt(0) ?? 0;
  if (isZeroWidthChar(cp)) return 0;
  const base = weight >= 700 ? 0.62 : 0.56;
  if (cp >= 0x1f000 || (cp >= 0x2600 && cp <= 0x27bf && ch !== "✓" && ch !== "✗" && ch !== "★")) return base * 1.26;
  if (ch === " ") return base * 0.44;
  if (NARROW_CHARS.has(ch)) return base * 0.58;
  if (WIDE_CHARS.has(ch)) return base * 1.28;
  if (cp >= 0x41 && cp <= 0x5a) return base * 1.08;
  if (cp >= 0xc0 && cp <= 0xde && cp !== 0xd7) return base * 1.08;
  return base;
}

function measureText(text: string, size: number, weight: number): number {
  const s = String(text ?? "");
  const sz = Number.isFinite(size) && size > 0 ? size : 10;
  let total = 0;
  for (const ch of s) total += charFactor(ch, weight) * sz;
  return total;
}

function ellipsizeLine(line: string, maxW: number, size: number, weight: number): string {
  const ell = "…";
  if (measureText(line + ell, size, weight) <= maxW) return line + ell;
  const cps = Array.from(line);
  while (cps.length > 0) {
    cps.pop();
    const cand = `${cps.join("").trimEnd()}${ell}`;
    if (cps.length === 0 || measureText(cand, size, weight) <= maxW) return cand || ell;
  }
  return ell;
}

function splitWordToFit(word: string, maxW: number, size: number, weight: number): string[] {
  const parts: string[] = [];
  let cur = "";
  for (const ch of word) {
    const next = cur + ch;
    if (cur && measureText(next, size, weight) > maxW) {
      parts.push(cur);
      cur = ch;
    } else {
      cur = next;
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

function wrapInternal(raw: string, maxW: number, size: number, weight: number, maxLines: number): { lines: string[]; clipped: boolean } {
  const clean = cleanText(raw);
  const W = Number.isFinite(maxW) && maxW > 1 ? maxW : 1;
  const sz = Number.isFinite(size) && size > 0 ? size : 10;
  const wt = Number.isFinite(weight) ? weight : 600;
  const mLines = Math.max(1, Math.floor(Number.isFinite(maxLines) ? maxLines : 2));
  if (!clean) return { lines: [], clipped: false };

  const words = clean.split(" ");
  const allLines: string[] = [];
  let cur = "";

  const placeWord = (word: string): void => {
    if (!cur) {
      if (measureText(word, sz, wt) <= W) {
        cur = word;
      } else {
        const pieces = splitWordToFit(word, W, sz, wt);
        for (let k = 0; k < pieces.length; k++) {
          if (k === pieces.length - 1) cur = pieces[k];
          else allLines.push(pieces[k]);
        }
      }
      return;
    }
    const candidate = `${cur} ${word}`;
    if (measureText(candidate, sz, wt) <= W) {
      cur = candidate;
      return;
    }
    allLines.push(cur);
    cur = "";
    placeWord(word);
  };

  for (const word of words) {
    if (!word) continue;
    placeWord(word);
  }
  if (cur) allLines.push(cur);

  let clipped = false;
  let lines = allLines;
  if (lines.length > mLines) {
    clipped = true;
    lines = lines.slice(0, mLines);
    lines[mLines - 1] = ellipsizeLine(lines[mLines - 1], W, sz, wt);
  }
  return { lines, clipped };
}

/**
 * Parte `text` en líneas que caben en `maxW` (estimación conservadora por
 * glifo). Respeta palabras; las palabras más largas que la línea se parten
 * por puntos de código (emojis/acentos nunca se rompen). Si sobra texto, la
 * última línea termina en «…». Máximo `maxLines` (por defecto 2).
 */
export function tableroWrapText(text: string, maxW: number, size: number, weight: number, maxLines = 2): string[] {
  return wrapInternal(String(text ?? ""), maxW, size, weight, maxLines).lines;
}

/* ------------------------------------------------------------------ */
/* Saneamiento robusto de entrada                                      */
/* ------------------------------------------------------------------ */

function normalizeTablero(raw: Tablero): { tb: Tablero; tipo: TableroTipo; filas: TableroFila[]; columnas: TableroColumna[] } {
  const src = (raw && typeof raw === "object" ? raw : {}) as Partial<Tablero>;
  const rawTipo = src.tipo;
  const tipo: TableroTipo =
    rawTipo === "pros" || rawTipo === "foda" || rawTipo === "checklist" || rawTipo === "comparador" || rawTipo === "decision" || rawTipo === "tabla"
      ? rawTipo
      : "tabla";

  const columnas: TableroColumna[] = Array.isArray(src.columnas)
    ? src.columnas
        .filter((c): c is TableroColumna => !!c && typeof c === "object")
        .map((c, i) => ({
          id: typeof c.id === "string" && c.id ? c.id : `c${i + 1}`,
          texto: typeof c.texto === "string" ? c.texto : "",
        }))
    : [];

  const filas: TableroFila[] = Array.isArray(src.filas)
    ? src.filas
        .filter((f): f is TableroFila => !!f && typeof f === "object")
        .map((f, i) => {
          const out: TableroFila = {
            ...f,
            id: typeof f.id === "string" && f.id ? f.id : `r${i + 1}`,
            texto: typeof f.texto === "string" ? f.texto : "",
            celdas: f.celdas && typeof f.celdas === "object" ? f.celdas : {},
          };
          if (tipo === "pros") out.lado = f.lado === "contra" ? "contra" : "pro";
          if (tipo === "foda") out.grupo = (TABLERO_FODA_GRUPOS as readonly string[]).includes(f.grupo ?? "") ? (f.grupo as TableroFodaGrupo) : "f";
          if (tipo === "checklist") out.estado = f.estado === "hecho" || f.estado === "riesgo" || f.estado === "bloqueado" ? f.estado : "pendiente";
          if (tipo === "decision") out.peso = typeof f.peso === "number" && Number.isFinite(f.peso) ? Math.round(clamp(f.peso, 1, 100)) : 10;
          return out;
        })
    : [];

  const tb: Tablero = {
    ...src,
    tipo,
    columnas,
    filas,
    acabado: src.acabado === "sobrio" ? "sobrio" : "vivo",
  };
  return { tb, tipo, filas, columnas };
}

function normalizePalette(raw: TableroPalette | undefined): TableroPalette {
  const p = (raw && typeof raw === "object" ? raw : {}) as Partial<TableroPalette>;
  return {
    accent: strOr(p.accent, FALLBACK_PALETTE.accent),
    text: strOr(p.text, FALLBACK_PALETTE.text),
    sub: strOr(p.sub, FALLBACK_PALETTE.sub),
    plate: strOr(p.plate, FALLBACK_PALETTE.plate),
    bg0: strOr(p.bg0, FALLBACK_PALETTE.bg0),
    bg1: strOr(p.bg1, FALLBACK_PALETTE.bg1),
    bg2: strOr(p.bg2, FALLBACK_PALETTE.bg2),
    rim: strOr(p.rim, FALLBACK_PALETTE.rim),
    si: strOr(p.si, FALLBACK_PALETTE.si),
    no: strOr(p.no, FALLBACK_PALETTE.no),
    parcial: strOr(p.parcial, FALLBACK_PALETTE.parcial),
    na: strOr(p.na, FALLBACK_PALETTE.na),
    fodaF: strOr(p.fodaF, FALLBACK_PALETTE.fodaF),
    fodaD: strOr(p.fodaD, FALLBACK_PALETTE.fodaD),
    fodaO: strOr(p.fodaO, FALLBACK_PALETTE.fodaO),
    fodaA: strOr(p.fodaA, FALLBACK_PALETTE.fodaA),
    estadoHecho: strOr(p.estadoHecho, FALLBACK_PALETTE.estadoHecho),
    estadoPendiente: strOr(p.estadoPendiente, FALLBACK_PALETTE.estadoPendiente),
    estadoRiesgo: strOr(p.estadoRiesgo, FALLBACK_PALETTE.estadoRiesgo),
    estadoBloqueado: strOr(p.estadoBloqueado, FALLBACK_PALETTE.estadoBloqueado),
    vivo: typeof p.vivo === "boolean" ? p.vivo : true,
  };
}

/* ------------------------------------------------------------------ */
/* Saneamiento final de primitivas (finitos + dentro de [0,w]×[0,h])   */
/* ------------------------------------------------------------------ */

function fixAlpha(a: unknown): number | undefined {
  if (typeof a !== "number" || !Number.isFinite(a)) return undefined;
  return clamp01(a);
}

function fixColor(c: unknown, fallback: string): string {
  return typeof c === "string" && c.length > 0 ? c : fallback;
}

function fixDash(d: unknown): number[] | undefined {
  if (!Array.isArray(d)) return undefined;
  const out = d.filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0);
  return out.length > 0 ? out : undefined;
}

function sanitizePrims(prims: TableroPrim[], W: number, H: number, pal: TableroPalette): TableroPrim[] {
  const out: TableroPrim[] = [];
  for (const p of prims) {
    if (!p || typeof p !== "object") continue;
    if (p.kind === "panel") {
      const x = clamp(fin(p.x, 0), 0, W);
      const y = clamp(fin(p.y, 0), 0, H);
      out.push({
        kind: "panel",
        x,
        y,
        w: clamp(fin(p.w, W), 0, W - x),
        h: clamp(fin(p.h, H), 0, H - y),
        r: clamp(fin(p.r, 20), 0, 80),
        accent: fixColor(p.accent, pal.accent),
        bg0: fixColor(p.bg0, pal.bg0),
        bg1: fixColor(p.bg1, pal.bg1),
        bg2: fixColor(p.bg2, pal.bg2),
        rim: fixColor(p.rim, pal.rim),
        vivo: p.vivo === true,
      });
      continue;
    }
    if (p.kind === "rect") {
      const x = clamp(fin(p.x, 0), 0, W);
      const y = clamp(fin(p.y, 0), 0, H);
      const w = clamp(fin(p.w, 0), 0, W - x);
      const h = clamp(fin(p.h, 0), 0, H - y);
      const rp: RectPrim = { kind: "rect", x, y, w, h };
      const r = fin(p.r, 0);
      if (r > 0) rp.r = Math.min(r, Math.max(0, Math.min(w, h) / 2));
      if (typeof p.fill === "string" && p.fill.length > 0) {
        rp.fill = p.fill;
        const fa = fixAlpha(p.fillAlpha);
        if (fa !== undefined) rp.fillAlpha = fa;
      }
      if (typeof p.stroke === "string" && p.stroke.length > 0) {
        rp.stroke = p.stroke;
        const sa = fixAlpha(p.strokeAlpha);
        if (sa !== undefined) rp.strokeAlpha = sa;
        rp.lw = clamp(fin(p.lw, 1), 0, 10);
        const dash = fixDash(p.dash);
        if (dash) rp.dash = dash;
      }
      if (typeof p.glow === "string" && p.glow.length > 0) rp.glow = p.glow;
      out.push(rp);
      continue;
    }
    if (p.kind === "circle") {
      const r = clamp(fin(p.r, 0), 0, Math.min(W, H) / 2);
      const cx = clamp(fin(p.cx, 0), r, Math.max(r, W - r));
      const cy = clamp(fin(p.cy, 0), r, Math.max(r, H - r));
      const cp: CirclePrim = { kind: "circle", cx, cy, r };
      if (typeof p.fill === "string" && p.fill.length > 0) {
        cp.fill = p.fill;
        const fa = fixAlpha(p.fillAlpha);
        if (fa !== undefined) cp.fillAlpha = fa;
      }
      if (typeof p.stroke === "string" && p.stroke.length > 0) {
        cp.stroke = p.stroke;
        const sa = fixAlpha(p.strokeAlpha);
        if (sa !== undefined) cp.strokeAlpha = sa;
        cp.lw = clamp(fin(p.lw, 1), 0, 10);
      }
      out.push(cp);
      continue;
    }
    if (p.kind === "line") {
      const lp: LinePrim = {
        kind: "line",
        x1: clamp(fin(p.x1, 0), 0, W),
        y1: clamp(fin(p.y1, 0), 0, H),
        x2: clamp(fin(p.x2, 0), 0, W),
        y2: clamp(fin(p.y2, 0), 0, H),
        stroke: fixColor(p.stroke, pal.sub),
      };
      const sa = fixAlpha(p.strokeAlpha);
      if (sa !== undefined) lp.strokeAlpha = sa;
      lp.lw = clamp(fin(p.lw, 1), 0, 10);
      const dash = fixDash(p.dash);
      if (dash) lp.dash = dash;
      out.push(lp);
      continue;
    }
    if (p.kind === "text") {
      const align: TableroAlign = p.align === "center" || p.align === "right" ? p.align : "left";
      const tp: Extract<TableroPrim, { kind: "text" }> = {
        kind: "text",
        text: String(p.text ?? ""),
        x: clamp(fin(p.x, 0), 0, W),
        y: clamp(fin(p.y, 0), 0, H),
        size: clamp(fin(p.size, 10), 1, 200),
        weight: clamp(fin(p.weight, 600), 100, 900),
        color: fixColor(p.color, pal.text),
        align,
      };
      const a = fixAlpha(p.alpha);
      if (a !== undefined) tp.alpha = a;
      if (p.italic === true) tp.italic = true;
      out.push(tp);
      continue;
    }
    if (p.kind === "progress") {
      const x = clamp(fin(p.x, 0), 0, W);
      const y = clamp(fin(p.y, 0), 0, H);
      const w = clamp(fin(p.w, 0), 0, W - x);
      const h = clamp(fin(p.h, 0), 0, H - y);
      const pp: ProgressPrim = {
        kind: "progress",
        x,
        y,
        w,
        h,
        r: clamp(fin(p.r, 0), 0, Math.max(0, Math.min(w, h) / 2)),
        frac: clamp01(fin(p.frac, 0)),
        color: fixColor(p.color, pal.accent),
        track: fixColor(p.track, pal.plate),
      };
      const a = fixAlpha(p.alpha);
      if (a !== undefined) pp.alpha = a;
      out.push(pp);
      continue;
    }
  }
  return out;
}

function sanitizeRows(rows: SceneRow[], W: number, H: number): SceneRow[] {
  const out: SceneRow[] = [];
  for (const r of rows) {
    if (!r || typeof r !== "object") continue;
    const x = clamp(fin(r.x, 0), 0, W);
    const y = clamp(fin(r.y, 0), 0, H);
    out.push({
      id: String(r.id ?? ""),
      x,
      y,
      w: clamp(fin(r.w, 0), 0, W - x),
      h: clamp(fin(r.h, 0), 0, H - y),
      visible: r.visible === true,
      active: r.active === true,
    });
  }
  return out;
}

function sanitizeCols(cols: SceneCol[], W: number): SceneCol[] {
  const out: SceneCol[] = [];
  for (const c of cols) {
    if (!c || typeof c !== "object") continue;
    const x = clamp(fin(c.x, 0), 0, W);
    out.push({ id: String(c.id ?? ""), x, w: clamp(fin(c.w, 0), 0, W - x) });
  }
  return out;
}

/* --- Soporte puro de edición inline (no toca prims/rows/columns) --- */

interface InlineBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

type RawInlineTarget = Omit<TableroInlineTarget, "bgColor"> & { bgColor?: string };

function inRoundRect(px: number, py: number, x: number, y: number, w: number, h: number, r: number): boolean {
  if (px < x || px > x + w || py < y || py > y + h || w <= 0 || h <= 0) return false;
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  if (rad <= 0) return true;
  const cx = Math.max(x + rad, Math.min(x + w - rad, px));
  const cy = Math.max(y + rad, Math.min(y + h - rad, py));
  return (px - cx) * (px - cx) + (py - cy) * (py - cy) <= rad * rad + 1e-6;
}

function blendRgb(dst: [number, number, number], src: [number, number, number], a: number): [number, number, number] {
  const k = clamp01(a);
  return [dst[0] + (src[0] - dst[0]) * k, dst[1] + (src[1] - dst[1]) * k, dst[2] + (src[2] - dst[2]) * k];
}

function gradientStopColor(p: Extract<TableroPrim, { kind: "panel" }>, sx: number, sy: number): [number, number, number] {
  const c0 = parseColor(p.bg0) ?? [20, 26, 34];
  const c1 = parseColor(p.bg1) ?? c0;
  const c2 = parseColor(p.bg2) ?? c1;
  const gx = p.w * 0.4;
  const gy = p.h;
  const len2 = gx * gx + gy * gy;
  const t = len2 > 1e-6 ? clamp01(((sx - p.x) * gx + (sy - p.y) * gy) / len2) : 0;
  if (t <= 0.55) return blendRgb(c0, c1, t / 0.55);
  return blendRgb(c1, c2, (t - 0.55) / 0.45);
}

/** Color de fondo pintado en `(sx, sy)` reproduciendo rellenos opacos/alfa en orden (sin texto ni trazos). */
function bgSampleAt(prims: TableroPrim[], sx: number, sy: number, fallback: string): [number, number, number] {
  let cur = parseColor(fallback) ?? [20, 26, 34];
  for (const p of prims) {
    if (p.kind === "panel") {
      if (inRoundRect(sx, sy, p.x, p.y, p.w, p.h, p.r)) cur = gradientStopColor(p, sx, sy);
    } else if (p.kind === "rect") {
      if (p.fill && inRoundRect(sx, sy, p.x, p.y, p.w, p.h, p.r ?? 0)) {
        const c = parseColor(p.fill);
        if (c) cur = blendRgb(cur, c, clamp01(p.fillAlpha ?? 1));
      }
    } else if (p.kind === "circle") {
      if (p.fill && Math.hypot(sx - p.cx, sy - p.cy) <= p.r) {
        const c = parseColor(p.fill);
        if (c) cur = blendRgb(cur, c, clamp01(p.fillAlpha ?? 1));
      }
    } else if (p.kind === "progress") {
      if (inRoundRect(sx, sy, p.x, p.y, p.w, p.h, p.r)) {
        const tc = parseColor(p.track);
        if (tc) cur = blendRgb(cur, tc, 0.35);
        const fw = p.w * clamp01(p.frac);
        if (fw > 0 && sx <= p.x + fw) {
          const bc = parseColor(p.color);
          if (bc) cur = blendRgb(cur, bc, clamp01(p.alpha ?? 0.85));
        }
      }
    }
  }
  return cur;
}

function targetBgColor(prims: TableroPrim[], r: InlineBox, fallback: string): string {
  const pts: Array<[number, number]> = [
    [0.5, 0.5],
    [0.36, 0.38],
    [0.64, 0.38],
    [0.36, 0.62],
    [0.64, 0.62],
  ];
  let rr = 0;
  let gg = 0;
  let bb = 0;
  for (const [fx, fy] of pts) {
    const c = bgSampleAt(prims, r.x + r.w * fx, r.y + r.h * fy, fallback);
    rr += c[0];
    gg += c[1];
    bb += c[2];
  }
  const n = pts.length;
  return `#${toHex2(rr / n)}${toHex2(gg / n)}${toHex2(bb / n)}`.toLowerCase();
}

function textPrimsBox(list: TableroPrim[]): InlineBox | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of list) {
    if (p.kind !== "text" || !p.text) continue;
    const tw = measureText(p.text, p.size, p.weight) * 1.18;
    const a0 = p.align === "left" ? p.x - 1.5 : p.align === "right" ? p.x - tw - 1.5 : p.x - tw / 2 - 1.5;
    const a1 = p.align === "left" ? p.x + tw + 1.5 : p.align === "right" ? p.x + 1.5 : p.x + tw / 2 + 1.5;
    const b0 = p.y - p.size * 0.55;
    const b1 = p.y + p.size * 0.55;
    if (a0 < x0) x0 = a0;
    if (a1 > x1) x1 = a1;
    if (b0 < y0) y0 = b0;
    if (b1 > y1) y1 = b1;
  }
  if (!Number.isFinite(x0) || !Number.isFinite(y0) || x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function fitInsideOuter(rect: InlineBox, outer: InlineBox): InlineBox {
  const ox0 = outer.x;
  const oy0 = outer.y;
  const ox1 = outer.x + outer.w;
  const oy1 = outer.y + outer.h;
  if (ox1 <= ox0 || oy1 <= oy0) return { x: ox0, y: oy0, w: 0, h: 0 };
  const w = clamp(fin(rect.w, outer.w), Math.min(outer.w, 2), outer.w);
  const h = clamp(fin(rect.h, outer.h), Math.min(outer.h, 2), outer.h);
  const x = clamp(fin(rect.x, ox0), ox0, ox1 - w);
  const y = clamp(fin(rect.y, oy0), oy0, oy1 - h);
  return { x, y, w, h };
}

function buildInlineTargetRect(outer: InlineBox, cover: InlineBox | null, fullSlot: boolean): InlineBox {
  const o = { x: fin(outer.x, 0), y: fin(outer.y, 0), w: Math.max(0, fin(outer.w, 0)), h: Math.max(0, fin(outer.h, 0)) };
  if (fullSlot || !cover) return fitInsideOuter(o, o);
  const desiredW = cover.w + 4;
  const desiredH = cover.h + 2;
  const w = Math.min(o.w, Math.max(Math.min(o.w, 14), desiredW));
  const h = Math.min(o.h, Math.max(Math.min(o.h, 8), desiredH));
  const x = clamp(cover.x - 2, o.x, Math.max(o.x, o.x + o.w - w));
  const y = clamp(cover.y - 1, o.y, Math.max(o.y, o.y + o.h - h));
  /* Asegura cubrir la caja de texto dentro del slot siempre que quepa. */
  const cx = clamp(x, Math.min(o.x, cover.x + cover.w - w), Math.max(o.x, Math.min(o.x + o.w - w, cover.x)));
  const cy = clamp(y, Math.min(o.y, cover.y + cover.h - h), Math.max(o.y, Math.min(o.y + o.h - h, cover.y)));
  return fitInsideOuter({ x: Number.isFinite(cx) ? cx : x, y: Number.isFinite(cy) ? cy : y, w, h }, o);
}

/* ------------------------------------------------------------------ */
/* Layout principal                                                    */
/* ------------------------------------------------------------------ */

/**
 * Construye la escena pura del Tablero en coordenadas locales 0..w × 0..h.
 * Nunca lanza con tableros vacíos o raros; determinista y sin DOM.
 */
export function tableroLayout(t: Tablero, w: number, h: number, palette: TableroPalette, opts: TableroLayoutOptions = {}): TableroScene {
  const W = typeof w === "number" && Number.isFinite(w) && w > 0 ? w : 720;
  const H = typeof h === "number" && Number.isFinite(h) && h > 0 ? h : 460;
  const pal = normalizePalette(palette);
  const o = (opts && typeof opts === "object" ? opts : {}) as TableroLayoutOptions;
  const lang = typeof o.lang === "string" ? o.lang : "es";

  const { tb, tipo, filas, columnas } = normalizeTablero(t);
  const rejilla = tableroEsRejilla(tipo);
  /* Escala del texto de los ítems (70..150 %; 1 = diseño clásico intacto). */
  const texEsc = tableroTextoFactor(tb);
  const texEscalar = texEsc !== 1;
  const scaled = (base: number): number => (texEscalar ? base * texEsc : base);

  /* Estado de revelado */
  const steps = Math.max(0, tableroRevealSteps(tb));
  const hasReveal = typeof o.revealed === "number" && Number.isFinite(o.revealed);
  const revealed = hasReveal ? clamp(Math.round(o.revealed as number), 0, steps) : steps;
  const todasVisibles = !hasReveal || revealed >= steps;
  let active: number | null;
  if (o.active === null) active = null;
  else if (typeof o.active === "number" && Number.isFinite(o.active)) active = steps > 0 ? clamp(Math.round(o.active), 0, steps - 1) : null;
  else active = revealed > 0 ? revealed - 1 : null;
  const settle = typeof o.settle === "number" && Number.isFinite(o.settle) ? clamp01(o.settle) : 1;

  const visIds = new Set<string>(tableroVisibleFilaIds(tb, revealed));

  const title = cleanText(o.title, 220);
  const note = cleanText(o.note, 240);
  const number = cleanText(o.number, 12);

  const prims: TableroPrim[] = [];
  const rowMap = new Map<string, SceneRow>();
  let columnsScene: SceneCol[] = [];
  const wantInline = o.inlineTargets === true;
  const rawTargets: RawInlineTarget[] = [];
  const pushInline = (
    base: Omit<RawInlineTarget, "x" | "y" | "w" | "h" | "bgColor">,
    outer: InlineBox,
    cover: InlineBox | null = null,
    fullSlot = false,
  ): void => {
    if (!wantInline) return;
    const r = buildInlineTargetRect(outer, cover, fullSlot);
    rawTargets.push({ ...base, x: r.x, y: r.y, w: r.w, h: r.h });
  };

  /* --- Helpers de primitivas --- */
  const addRect = (
    x: number,
    y: number,
    rw: number,
    rh: number,
    r: number,
    fill?: string,
    fillAlpha?: number,
    stroke?: string,
    strokeAlpha?: number,
    lw?: number,
    glow?: string,
  ): void => {
    const p: RectPrim = { kind: "rect", x, y, w: rw, h: rh };
    if (Number.isFinite(r) && r > 0) p.r = r;
    if (fill) {
      p.fill = fill;
      if (fillAlpha !== undefined) p.fillAlpha = fillAlpha;
    }
    if (stroke) {
      p.stroke = stroke;
      if (strokeAlpha !== undefined) p.strokeAlpha = strokeAlpha;
      p.lw = lw ?? 1;
    }
    if (glow) p.glow = glow;
    prims.push(p);
  };
  const addCircle = (cx: number, cy: number, r: number, fill?: string, fillAlpha?: number, stroke?: string, strokeAlpha?: number, lw?: number): void => {
    const p: CirclePrim = { kind: "circle", cx, cy, r };
    if (fill) {
      p.fill = fill;
      if (fillAlpha !== undefined) p.fillAlpha = fillAlpha;
    }
    if (stroke) {
      p.stroke = stroke;
      if (strokeAlpha !== undefined) p.strokeAlpha = strokeAlpha;
      p.lw = lw ?? 1;
    }
    prims.push(p);
  };
  const addLine = (x1: number, y1: number, x2: number, y2: number, stroke: string, strokeAlpha?: number, lw?: number, dash?: number[]): void => {
    const p: LinePrim = { kind: "line", x1, y1, x2, y2, stroke };
    if (strokeAlpha !== undefined) p.strokeAlpha = strokeAlpha;
    p.lw = lw ?? 1;
    if (dash && dash.length) p.dash = dash;
    prims.push(p);
  };
  const addText = (text: string, x: number, y: number, size: number, weight: number, color: string, align: TableroAlign, alpha = 1, italic = false): void => {
    if (!text) return;
    const p: Extract<TableroPrim, { kind: "text" }> = { kind: "text", text, x, y, size, weight, color, align };
    if (alpha !== 1) p.alpha = alpha;
    if (italic) p.italic = true;
    prims.push(p);
  };
  const addProgress = (x: number, y: number, pw: number, ph: number, r: number, frac: number, color: string, track: string, alpha = 0.9): void => {
    const p: ProgressPrim = { kind: "progress", x, y, w: pw, h: ph, r, frac, color, track };
    if (alpha !== 1) p.alpha = alpha;
    prims.push(p);
  };
  const setRow = (id: string, x: number, y: number, rw: number, rh: number, visible: boolean, act: boolean): void => {
    rowMap.set(id, { id, x, y, w: rw, h: rh, visible, active: act });
  };

  /* --- Panel exterior --- */
  const panelR = W < 380 ? 12 : 20;
  prims.push({
    kind: "panel",
    x: 0,
    y: 0,
    w: W,
    h: H,
    r: panelR,
    accent: pal.accent,
    bg0: pal.bg0,
    bg1: pal.bg1,
    bg2: pal.bg2,
    rim: pal.rim,
    vivo: pal.vivo,
  });

  /* --- Cabecera --- */
  const badgeText = TABLERO_UI_LABELS.badge;
  const badgeW = Math.max(54, Math.ceil(measureText(badgeText, 7.2, 800) + 18));
  const badgeH = 18;
  const badgeX = Math.max(6, W - 14 - badgeW);
  const badgeY = 10;

  let chipW = 0;
  if (number) {
    chipW = Math.max(22, Math.min(Math.max(22, W * 0.32), Math.ceil(measureText(number, 10.5, 800) + 12)));
  }
  const titleLeft = number ? 14 + chipW + 8 : 14;
  const titleRight = Math.max(titleLeft + 16, badgeX - 8);
  const titleMaxW = Math.max(16, titleRight - titleLeft);

  let titleSize = 0;
  let titleLines: string[] = [];
  if (title) {
    const pick = (sizes: number[], maxLines: number, maxH: number): { sz: number; lines: string[] } | null => {
      for (const sz of sizes) {
        const res = wrapInternal(title, titleMaxW, sz, 800, maxLines);
        const lh = sz * 1.14 + 0.6;
        if (!res.clipped && res.lines.length * lh <= maxH) return { sz, lines: res.lines };
      }
      return null;
    };
    const fit =
      pick([17, 16.5, 16, 15.5, 15, 14.5, 14, 13.5, 13, 12.5, 12, 11.5, 11], 2, 34.5) ??
      pick([11.5, 11, 10.5, 10, 9.5, 9], 3, 46) ??
      { sz: 9, lines: wrapInternal(title, titleMaxW, 9, 800, 3).lines };
    titleSize = fit.sz;
    titleLines = fit.lines;
  }
  const titleLH = titleSize * 1.14 + 0.6;
  const titleTop = 10;
  const titleBottomY = titleLines.length ? titleTop + titleLines.length * titleLH : 0;

  const noteSize = 8.6;
  let noteLines: string[] = [];
  let noteY = 0;
  if (note) {
    const res = wrapInternal(note, titleMaxW, noteSize, 500, 1);
    noteLines = res.lines;
    if (noteLines.length) noteY = titleLines.length ? titleBottomY + 4 + noteSize * 0.55 : 19;
  }
  let contentBottom = 28;
  if (titleLines.length) contentBottom = Math.max(contentBottom, titleBottomY);
  if (noteLines.length) contentBottom = Math.max(contentBottom, noteY + noteSize * 0.55 + 1);
  let sepY = Math.max(34, contentBottom + 7);
  const maxSep = Math.min(H - 24, Math.max(34, H * 0.45));
  if (sepY > maxSep) sepY = maxSep;
  if (H > 16) sepY = Math.max(8, Math.min(sepY, H - 8));
  else sepY = Math.max(1, H * 0.4);
  const headerBottom = sepY;

  if (number) {
    addRect(14, 11, chipW, 22, 8, pal.accent, 1);
    addText(number, 14 + chipW / 2, 22.2, 10.5, 800, onColor(pal.accent), "center", 1);
  }
  const titlePrimStart = prims.length;
  for (let i = 0; i < titleLines.length; i++) {
    addText(titleLines[i], titleLeft, titleTop + (i + 0.5) * titleLH, titleSize, 800, pal.text, "left", 1);
  }
  const titlePrimEnd = prims.length;
  const notePrimStart = prims.length;
  if (noteLines.length) {
    addText(noteLines[0], titleLeft, noteY, noteSize, 500, pal.sub, "left", 0.92);
  }
  const notePrimEnd = prims.length;
  addRect(badgeX, badgeY, badgeW, badgeH, 9, pal.accent, 0.16, pal.accent, 0.55, 1);
  addText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.2, 7.2, 800, pal.accent, "center", 0.95);
  addLine(18, sepY, Math.max(18, W - 18), sepY, pal.accent, 0.45, 1);

  if (wantInline) {
    const titleOuterY = Math.max(2, titleTop - 4);
    const titleOuterBottomBase = Math.min(badgeX - 2, W - 2);
    const titleOuterW = Math.max(8, titleOuterBottomBase - (titleLeft - 4));
    const titleGlyphBottom = titleLines.length
      ? titleTop + (titleLines.length - 0.5) * titleLH + titleSize * 0.55
      : titleTop + 8;
    const noteGlyphTop = noteY - noteSize * 0.55;
    const splitY =
      titleLines.length && noteLines.length
        ? (titleGlyphBottom + noteGlyphTop) / 2
        : titleLines.length
          ? Math.min(sepY - 1, titleGlyphBottom + 4)
          : Math.max(2, noteGlyphTop - 2);
    if (titleLines.length) {
      const bottom = noteLines.length ? splitY - 0.5 : Math.min(sepY - 1, titleBottomY + 3);
      pushInline(
        {
          key: "title",
          kind: "title",
          color: pal.text,
          fontSize: titleSize,
          fontWeight: 800,
          fontStyle: "normal",
          align: "left",
          lineHeight: titleLH,
          valorActual: title,
        },
        { x: titleLeft - 4, y: titleOuterY, w: titleOuterW, h: Math.max(4, bottom - titleOuterY) },
        textPrimsBox(prims.slice(titlePrimStart, titlePrimEnd)),
      );
    }
    if (noteLines.length) {
      const ny = noteLines.length && titleLines.length ? splitY + 0.5 : Math.max(2, noteGlyphTop - 1);
      pushInline(
        {
          key: "note",
          kind: "note",
          color: pal.sub,
          fontSize: noteSize,
          fontWeight: 500,
          fontStyle: "normal",
          align: "left",
          lineHeight: noteSize * 1.18,
          valorActual: note,
        },
        { x: titleLeft - 4, y: ny, w: titleOuterW, h: Math.max(4, sepY - 2 - ny) },
        textPrimsBox(prims.slice(notePrimStart, notePrimEnd)),
      );
    }
  }

  /* --- Cuerpo --- */
  const bodyX = 14;
  const bodyW = Math.max(0, W - 28);
  const top = sepY + 8;
  const bottom = H - 12;
  const bodyH = Math.max(0, bottom - top);
  if (bodyW > 0 && bodyH > 0) {
    addRect(bodyX, top, bodyW, bodyH, 12, pal.plate, 0.12, pal.rim, 0.08, 1);
    if (pal.vivo) {
      const hash = tipo.length * 7 + filas.length * 3 + columnas.length * 5 + Math.round(W * 0.03) + Math.round(H * 0.05);
      const count = 4 + (Math.abs(hash) % 3); // 4..6 puntos
      const spots: Array<[number, number, number]> = [
        [0.07, 0.13, 11],
        [0.93, 0.1, 6],
        [0.9, 0.9, 13],
        [0.09, 0.9, 4.5],
        [0.55, 0.05, 2.5],
        [0.05, 0.52, 3.5],
      ];
      const scale = clamp(Math.min(W, H) / 460, 0.6, 1.3);
      for (let i = 0; i < count; i++) {
        const [fx, fy, baseR] = spots[i];
        const r = clamp(baseR * scale, 2, 14);
        const cx = clamp(bodyX + bodyW * fx, r, Math.max(r, W - r));
        const cy = clamp(top + bodyH * fy, r, Math.max(r, H - r));
        addCircle(cx, cy, r, pal.accent, 0.1 + (i % 3) * 0.04);
      }
      const ib = Math.max(2, panelR - 4);
      if (W > 8 && H > 8) addRect(4, 4, W - 8, H - 8, ib, undefined, undefined, pal.rim, 0.22, 1);
    }
  }

  /* --- Placeholder si no hay contenido requerido --- */
  const isEmpty = filas.length === 0 || (rejilla && columnas.length === 0);
  if (isEmpty) {
    const phSize = clamp(bodyW * 0.035, 9, 13);
    const phLines = tableroWrapText(tableroLabel(TABLERO_UI_LABELS.empty, lang), Math.max(20, bodyW - 20), phSize, 600, 2);
    const lh = phSize * 1.32;
    const totalH = phLines.length * lh;
    const startY = top + Math.max(0, (bodyH - totalH) / 2);
    for (let i = 0; i < phLines.length; i++) {
      addText(phLines[i], W / 2, startY + (i + 0.5) * lh, phSize, 600, pal.sub, "center", 0.75);
    }
    return finalize();
  }

  /* ------------------------------------------------------------------ */
  /* Rejilla: comparador / decision / tabla                              */
  /* ------------------------------------------------------------------ */

  const drawMarkBadge = (marca: TableroMarca, cx: number, cy: number, d: number, color: string): void => {
    const r = Math.max(1, d / 2);
    addCircle(cx, cy, r, color, 0.18, color, 0.7, 1.2);
    addText(TABLERO_MARCA_SIMBOLO[marca], cx, cy + 0.2, Math.max(6, d * 0.56), 800, color, "center", 1);
  };

  /** Tamaño efectivo del texto de celda de rejilla (escala + ajuste al alto de la fila). */
  const cellTextSizeFor = (rowHv: number, cardHv: number): number => {
    const base = clamp(rowHv * 0.36, 8.5, 11);
    return texEscalar ? Math.min(base * texEsc, Math.max(1, (cardHv - 2) / 1.2)) : base;
  };
  /** Diámetro de insignia de marca de celda (escala acotada al alto de la fila). */
  const cellMarkDFor = (rowHv: number, cardHv: number): number => {
    const base = clamp(rowHv * 0.34, 12, 16);
    return texEscalar ? Math.min(base * texEsc, Math.max(8, cardHv - 2)) : base;
  };

  const drawGrid = (): void => {
    const cols = columnas;
    const nCols = cols.length;
    const nRows = filas.length;
    const cols2 = nCols <= 2;
    const col0W = Math.min(bodyW, clamp(bodyW * (cols2 ? 0.36 : 0.3), Math.min(96, bodyW * 0.42), Math.max(96, Math.min(230, bodyW * 0.42))));
    const restW = Math.max(0, bodyW - col0W);
    const colW = restW / Math.max(1, nCols);
    const colX = (j: number): number => bodyX + col0W + j * colW;
    columnsScene = cols.map((c, j) => ({ id: c.id, x: colX(j), w: colW }));

    const baseHeaderH = clamp(bodyH * 0.15, 26, 42);
    const headBase = clamp(baseHeaderH * 0.32, 9, 10.5);
    const headSize = scaled(headBase);
    const headLH = headSize * 1.18;
    let headerH = baseHeaderH;
    if (texEscalar) headerH = Math.max(headerH, Math.min(bodyH * 0.34, headLH * 2 + 6));
    const veredicto = tipo === "decision" ? cleanText(tb.veredicto ?? "", 200) : "";
    const hasVer = !!veredicto;
    const verH = hasVer ? (texEscalar ? Math.max(22, Math.min(bodyH * 0.14, 9.2 * texEsc * 1.4 + 10)) : 22) : 0;
    const verY = bottom - verH;

    const decisionScores = tipo === "decision" ? tableroDecisionScores(tb) : null;
    const totales = tipo === "tabla" && tb.totales === true ? tableroColumnaTotales(tb) : [];
    const hasTabFoot = tipo === "tabla" && tb.totales === true && totales.some((x) => x.numeros > 0);

    const footH = tipo === "decision" ? clamp(bodyH * 0.2, 40, 62) : hasTabFoot ? clamp(bodyH * 0.085, 26, 36) : 0;
    const footY = footH > 0 ? (hasVer ? verY - 4 - footH : bottom - footH) : 0;
    const rowsTop = top + headerH + 4;
    const rowsBottom = footH > 0 ? footY - 4 : hasVer ? verY - 4 : bottom;
    const rowsAreaH = Math.max(1, rowsBottom - rowsTop);

    /* Destacados de columna (sólo con todos los pasos visibles) */
    let leaderIdx = -1;
    let winnerIdx = -1;
    if (todasVisibles && tipo === "comparador") {
      const liderId = tableroComparadorLider(tb).liderId;
      if (liderId) leaderIdx = cols.findIndex((c) => c.id === liderId);
    }
    if (todasVisibles && tipo === "decision" && decisionScores && decisionScores.ganadorId) {
      winnerIdx = cols.findIndex((c) => c.id === decisionScores.ganadorId);
    }
    if (leaderIdx >= 0) {
      addRect(colX(leaderIdx), top, colW, Math.max(1, rowsBottom - top), 8, pal.accent, 0.1);
    }
    if (winnerIdx >= 0) {
      addRect(colX(winnerIdx), top, colW, Math.max(1, rowsBottom - top), 10, pal.accent, 0.12);
    }

    /* Cabecera de columnas */
    addRect(bodyX, top, bodyW, headerH, 8, pal.plate, 0.35);
    const cornerLabel = tableroLabel(TABLERO_UI_LABELS.corner, lang);
    const cornerSize = texEscalar ? Math.min(8 * texEsc, Math.max(6, headerH - 8)) : 8;
    addText(cornerLabel, bodyX + 10, top + headerH / 2, cornerSize, 700, pal.sub, "left", 0.92);
    const maxHeadLines = texEscalar ? Math.max(1, Math.min(2, Math.floor((headerH - 4) / headLH))) : 2;
    const headStarSize = texEscalar ? Math.min(8.5 * texEsc, Math.max(6, headerH * 0.4)) : 8.5;
    for (let j = 0; j < nCols; j++) {
      const col = cols[j];
      const txt = cleanText(col.texto, 120);
      if (txt && colW >= 8) {
        const headPrimStart = prims.length;
        const lines = tableroWrapText(txt, Math.max(8, colW - 12), headSize, 700, maxHeadLines);
        const blockH = lines.length * headLH;
        const startY = top + (headerH - blockH) / 2;
        for (let li = 0; li < lines.length; li++) {
          addText(lines[li], colX(j) + colW / 2, startY + (li + 0.5) * headLH, headSize, 700, pal.text, "center", 1);
        }
        if (wantInline) {
          pushInline(
            {
              key: `colHeader:${col.id}`,
              kind: "colHeader",
              color: pal.text,
              fontSize: headSize,
              fontWeight: 700,
              fontStyle: "normal",
              align: "center",
              lineHeight: headLH,
              valorActual: col.texto,
              colId: col.id,
            },
            { x: colX(j) + 1, y: top + 1, w: Math.max(2, colW - 2), h: Math.max(4, headerH - 2) },
            textPrimsBox(prims.slice(headPrimStart)),
          );
        }
      } else if (wantInline && colW >= 8) {
        pushInline(
          {
            key: `colHeader:${col.id}`,
            kind: "colHeader",
            color: pal.text,
            fontSize: headSize,
            fontWeight: 700,
            fontStyle: "normal",
            align: "center",
            lineHeight: headLH,
            valorActual: col.texto,
            colId: col.id,
          },
          { x: colX(j) + 1, y: top + 1, w: Math.max(2, colW - 2), h: Math.max(4, headerH - 2) },
          null,
          true,
        );
      }
      if (txt && colW >= 8 && winnerIdx === j && colW >= 26) {
        addText("★", colX(j) + 9, top + 10, headStarSize, 800, pal.accent, "center", 0.95);
      }
    }
    addLine(bodyX, top + headerH, bodyX + bodyW, top + headerH, pal.accent, 0.35, 1);
    if (leaderIdx >= 0 && colW > 16) {
      addRect(colX(leaderIdx) + 6, top + headerH - 4, Math.max(2, colW - 12), 2, 1, pal.accent, 0.9);
    }

    /* Filas */
    const rowH = rowsAreaH / Math.max(1, nRows);
    const baseFont = clamp(rowH * 0.42, 7.2, 12.5);

    for (let i = 0; i < nRows; i++) {
      const fila = filas[i];
      const ry = rowsTop + i * rowH;
      const cardY = ry + 1;
      const cardH = Math.max(1, rowH - 2);
      const visible = visIds.has(fila.id);
      const activeRow = active !== null && i === active;
      setRow(fila.id, bodyX, cardY, bodyW, cardH, visible, activeRow);

      if (!visible) {
        addLine(bodyX + 6, cardY + cardH / 2, bodyX + bodyW - 6, cardY + cardH / 2, pal.sub, 0.1, 1, [3, 6]);
        continue;
      }

      addRect(bodyX, cardY, bodyW, cardH, 7, pal.plate, i % 2 === 0 ? 0.22 : 0.08);
      if (activeRow) {
        addRect(bodyX, cardY, bodyW, cardH, 7, pal.accent, 0.16);
        addRect(bodyX, cardY, bodyW, cardH, 7, undefined, undefined, pal.accent, 0.7, 1.3, pal.vivo ? pal.accent : undefined);
      }

      /* Etiqueta de fila */
      const labelX = bodyX + 10;
      const chipReserve = tipo === "decision" ? 38 : 0;
      const labelMaxW = Math.max(12, col0W - 20 - chipReserve);
      const labelSize = texEscalar ? Math.min(baseFont * texEsc, Math.max(1, (cardH - 2) / 1.2)) : baseFont;
      const noteBase = clamp(baseFont * 0.74, 6.8, 8.8);
      const noteSizeL = texEscalar
        ? Math.min(noteBase * texEsc, Math.max(1, Math.min(labelSize * 0.82, (cardH - 2) / 1.18)))
        : clamp(baseFont * 0.74, 6.8, 8.8);
      const labelLH = labelSize * 1.2;
      const noteLH = noteSizeL * 1.18;
      const fitLabelLines = Math.max(1, Math.floor((cardH - 2 + 0.001) / labelLH));
      let maxLines = texEscalar ? Math.max(1, Math.min(4, fitLabelLines)) : rowH >= 24 ? 2 : 1;
      let lines = tableroWrapText(cleanText(fila.texto, 200), labelMaxW, labelSize, 600, maxLines);
      let nLines: string[] = [];
      const rawRowNote = cleanText(fila.nota, 300);
      const hasRowNote = texEscalar
        ? !!rawRowNote && labelMaxW > 18 && cardH >= labelLH + 2 + noteLH
        : !!rawRowNote && rowH >= 24 && labelMaxW > 18;
      if (hasRowNote) {
        if (texEscalar) {
          const withNoteLines = Math.max(0, Math.floor((cardH - 4 - noteLH + 0.001) / labelLH));
          if (withNoteLines >= 1) {
            lines = tableroWrapText(cleanText(fila.texto, 200), labelMaxW, labelSize, 600, Math.min(maxLines, withNoteLines));
            if (lines.length * labelLH + 2 + noteLH <= cardH + 0.01) nLines = tableroWrapText(rawRowNote, labelMaxW, noteSizeL, 500, 1);
            if (!nLines.length) lines = tableroWrapText(cleanText(fila.texto, 200), labelMaxW, labelSize, 600, maxLines);
          }
        } else {
          if (lines.length * labelLH + 2 + noteLH > cardH) {
            maxLines = 1;
            lines = tableroWrapText(cleanText(fila.texto, 200), labelMaxW, labelSize, 600, maxLines);
          }
          if (lines.length * labelLH + 2 + noteLH <= cardH + 0.01) {
            nLines = tableroWrapText(rawRowNote, labelMaxW, noteSizeL, 500, 1);
          }
        }
      }
      const labelPrimStart = prims.length;
      const blockH = lines.length * labelLH + (nLines.length ? 2 + noteLH : 0);
      let ty = cardY + (cardH - blockH) / 2;
      for (const line of lines) {
        addText(line, labelX, ty + labelLH / 2, labelSize, 600, pal.text, "left", 1);
        ty += labelLH;
      }
      if (nLines.length) {
        ty += 2;
        addText(nLines[0], labelX, ty + noteLH / 2, noteSizeL, 500, pal.sub, "left", 0.9);
      }
      const labelPrimEnd = prims.length;

      const drawPeso = tipo === "decision" && col0W >= 64 && cardH >= 10;
      const pesoBaseH = drawPeso ? clamp(cardH * 0.34, 11, 15) : 0;
      const pesoH = drawPeso && texEscalar ? Math.min(Math.max(pesoBaseH, 7.2 * texEsc + 3), Math.max(8, cardH - 2)) : pesoBaseH;
      const pesoFont = drawPeso && texEscalar ? Math.min(7.2 * texEsc, Math.max(5, pesoH - 2)) : 7.2;
      const pesoW = drawPeso && texEscalar ? Math.min(38, Math.max(26, Math.ceil(measureText("100", pesoFont, 800) + 10))) : 26;
      const pesoX = bodyX + col0W - 10 - pesoW;
      const pesoY = cardY + (cardH - pesoH) / 2;

      if (wantInline) {
        const labelRightLimit = drawPeso ? pesoX - 4 : bodyX + col0W - 3;
        const labelLeft = bodyX + 3;
        pushInline(
          {
            key: `rowText:${fila.id}`,
            kind: "rowText",
            color: pal.text,
            fontSize: labelSize,
            fontWeight: 600,
            fontStyle: "normal",
            align: "left",
            lineHeight: labelLH,
            valorActual: fila.texto,
            filaId: fila.id,
          },
          {
            x: labelLeft,
            y: cardY + 0.5,
            w: Math.max(4, labelRightLimit - labelLeft),
            h: Math.max(4, cardH - 1),
          },
          textPrimsBox(prims.slice(labelPrimStart, labelPrimEnd)),
        );
      }

      if (drawPeso) {
        const peso = fila.peso ?? 10;
        const pw = pesoW;
        const ph = pesoH;
        const px = pesoX;
        const py = pesoY;
        addRect(px, py, pw, ph, ph / 2, pal.accent, 0.16, pal.accent, 0.45, 1);
        const pesoTextStart = prims.length;
        addText(String(peso), px + pw / 2, py + ph / 2 + 0.1, pesoFont, 800, pal.accent, "center", 0.95);
        if (wantInline) {
          pushInline(
            {
              key: `peso:${fila.id}`,
              kind: "peso",
              color: pal.accent,
              fontSize: pesoFont,
              fontWeight: 800,
              fontStyle: "normal",
              align: "center",
              lineHeight: pesoFont * 1.2,
              valorActual: String(peso),
              filaId: fila.id,
            },
            {
              x: px - 2,
              y: Math.max(cardY + 0.5, py - 2),
              w: pw + 4,
              h: Math.max(4, Math.min(cardY + cardH - 0.5, py + ph + 2) - Math.max(cardY + 0.5, py - 2)),
            },
            textPrimsBox(prims.slice(pesoTextStart)),
          );
        }
      }

      /* Celdas */
      const cells = fila.celdas ?? {};
      for (let j = 0; j < nCols; j++) {
        const colId = cols[j].id;
        const cell = cells[colId];
        const cx0 = colX(j);
        if (colW < 6) continue;
        const cellOuter: InlineBox = { x: cx0 + 1, y: cardY + 0.5, w: Math.max(2, colW - 2), h: Math.max(4, cardH - 1) };
        if (tipo === "decision") {
          const valFontBase = clamp(rowH * 0.36, 8, 12);
          const valFont = texEscalar ? Math.min(valFontBase * texEsc, Math.max(1, (cardH - 2) / 1.2)) : valFontBase;
          const v = cell && typeof cell === "object" ? cell.valor : undefined;
          if (typeof v === "number" && Number.isFinite(v)) {
            const val = clamp(v, 0, 10);
            const inset = Math.min(8, Math.max(2, colW * 0.1));
            const barW = Math.max(1, colW - inset * 2);
            const barH = clamp(rowH * 0.55, 4, Math.max(4, cardH - 4));
            const barY = cardY + (cardH - barH) / 2;
            addProgress(cx0 + inset, barY, barW, barH, Math.min(barH / 2, 999), val / 10, pal.accent, pal.plate, 0.5);
            const valTextStart = prims.length;
            addText(fmtNum(val), cx0 + colW / 2, cardY + cardH / 2, valFont, 800, pal.text, "center", 1);
            if (wantInline) {
              pushInline(
                {
                  key: `cellValue:${fila.id}:${colId}`,
                  kind: "cellValue",
                  color: pal.text,
                  fontSize: valFont,
                  fontWeight: 800,
                  fontStyle: "normal",
                  align: "center",
                  lineHeight: valFont * 1.2,
                  valorActual: String(val),
                  filaId: fila.id,
                  colId,
                },
                cellOuter,
                textPrimsBox(prims.slice(valTextStart)),
              );
            }
          } else if (wantInline) {
            pushInline(
              {
                key: `cellValue:${fila.id}:${colId}`,
                kind: "cellValue",
                color: pal.text,
                fontSize: valFont,
                fontWeight: 800,
                fontStyle: "normal",
                align: "center",
                lineHeight: valFont * 1.2,
                valorActual: "",
                filaId: fila.id,
                colId,
              },
              cellOuter,
              null,
              true,
            );
          }
        } else {
          const cellPrimStart = prims.length;
          if (cell && typeof cell === "object") drawGridCell(cell, cx0, colW, cardY, cardH, rowH);
          if (wantInline) {
            const marca = cell && typeof cell === "object" && cell.marca && TABLERO_MARCA_COLOR[cell.marca] ? cell.marca : undefined;
            const hasT = !!(cell && typeof cell === "object" && cleanText(cell.texto, 80));
            const hasV = !!(cell && typeof cell === "object" && typeof cell.valor === "number" && Number.isFinite(cell.valor));
            const cellValTxt =
              cell && typeof cell === "object" && typeof cell.texto === "string" && cell.texto
                ? cell.texto
                : hasV && cell
                  ? String(cell.valor)
                  : "";
            const cellFont = cellTextSizeFor(rowH, cardH);
            const slotBase = {
              color: pal.text,
              fontSize: cellFont,
              fontWeight: 600,
              fontStyle: "normal" as const,
              align: "center" as const,
              lineHeight: cellFont * 1.2,
              valorActual: cellValTxt,
              filaId: fila.id,
              colId,
            };
            if (marca && (!hasT && !hasV || colW < 18)) {
              /* Sólo insignia pintada: el botón transparente cubre la celda y cicla al clic. */
              pushInline(
                {
                  ...slotBase,
                  key: `cellMark:${fila.id}:${colId}`,
                  kind: "cellMark",
                  color: TABLERO_MARCA_COLOR[marca],
                  valorActual: marca,
                  marca,
                },
                cellOuter,
                null,
                true,
              );
            } else if (marca) {
              const markD = cellMarkDFor(rowH, cardH);
              const cy = cardY + cardH / 2;
              const markLeft = cx0 + 1;
              const markRight = cx0 + 9.5 + markD;
              const markTop = Math.max(cellOuter.y, cy - markD / 2 - 3);
              const markBottom = Math.min(cellOuter.y + cellOuter.h, cy + markD / 2 + 3);
              pushInline(
                {
                  ...slotBase,
                  key: `cellMark:${fila.id}:${colId}`,
                  kind: "cellMark",
                  color: TABLERO_MARCA_COLOR[marca],
                  align: "center",
                  valorActual: marca,
                  marca,
                },
                {
                  x: markLeft,
                  y: markTop,
                  w: Math.max(4, markRight - markLeft),
                  h: Math.max(4, markBottom - markTop),
                },
                null,
                true,
              );
              const txtOuterX = markRight + 1;
              const txtOuterW = Math.max(4, cellOuter.x + cellOuter.w - txtOuterX);
              const cellTexts = prims.slice(cellPrimStart).filter((p) => p.kind === "text" && p.color === pal.text);
              pushInline(
                { ...slotBase, key: `cellText:${fila.id}:${colId}`, kind: "cellText", align: "left" },
                { x: txtOuterX, y: cellOuter.y, w: txtOuterW, h: cellOuter.h },
                textPrimsBox(cellTexts),
              );
            } else {
              const cellTexts = prims.slice(cellPrimStart).filter((p) => p.kind === "text");
              pushInline(
                { ...slotBase, key: `cellText:${fila.id}:${colId}`, kind: "cellText" },
                cellOuter,
                textPrimsBox(cellTexts),
              );
            }
          }
        }
      }
    }

    /* Marco de ganador (decisión) por encima del contenido */
    if (winnerIdx >= 0 && colW > 8 && rowsBottom > top) {
      addRect(colX(winnerIdx) + 2, top + 1, Math.max(1, colW - 4), Math.max(1, rowsBottom - top - 2), 10, undefined, undefined, pal.accent, 0.55, 1.4);
    }

    /* Pie de decisión */
    if (tipo === "decision" && footH > 0 && todasVisibles && decisionScores && colW > 0) {
      const fa = settle;
      addRect(bodyX, footY, bodyW, footH, 8, pal.plate, 0.45 * fa, pal.accent, 0.35 * fa, 1);
      const totalLabel = tableroLabel(TABLERO_UI_LABELS.total, lang);
      const weightWord = tableroLabel(TABLERO_UI_LABELS.weight, lang);
      const footLabelSize = texEscalar ? Math.min(9.5 * texEsc, Math.max(6, footH * 0.28)) : 9.5;
      const footSubSize = texEscalar ? Math.min(7.5 * texEsc, Math.max(5, footH * 0.22)) : 7.5;
      addText(totalLabel, bodyX + 10, footY + footH * 0.35, footLabelSize, 800, pal.text, "left", fa);
      addText(`${weightWord} ${fmtNum(decisionScores.pesoTotal)}`, bodyX + 10, footY + footH * 0.69, footSubSize, 600, pal.sub, "left", 0.9 * fa);
      const winnerLabel = tableroLabel(TABLERO_UI_LABELS.winner, lang);
      for (let j = 0; j < nCols; j++) {
        const sc = decisionScores.columnas.find((s) => s.id === cols[j].id) ?? decisionScores.columnas[j];
        if (!sc) continue;
        const cx0 = colX(j);
        const center = cx0 + colW / 2;
        const isWin = decisionScores.ganadorId === cols[j].id;
        if (isWin && colW > 8) {
          addRect(cx0 + 2, footY + 2, Math.max(1, colW - 4), Math.max(1, footH - 4), 7, pal.accent, 0.1 * fa, pal.accent, 0.55 * fa, 1.2);
        }
        if (colW < 26) continue;
        const pct = sc.porcentaje * settle;
        const pctBase = clamp(footH * 0.3, 13, 16);
        const pctSize = texEscalar ? Math.min(pctBase * texEsc, Math.max(8, footH * 0.36)) : pctBase;
        addText(fmtPct(pct), center, footY + footH * 0.34, pctSize, 800, isWin ? pal.accent : pal.text, "center", fa);
        addText(`${fmtNum(sc.puntos * settle)} pts`, center, footY + footH * 0.7, footSubSize, 600, pal.sub, "center", 0.9 * fa);
        if (isWin && colW >= 130 && footH >= 44) {
          const winPillFont = texEscalar ? Math.min(6.4 * texEsc, 9) : 6.4;
          const pillW = Math.min(colW - 12, Math.max(40, Math.ceil(measureText(winnerLabel, winPillFont, 800) + 14)));
          const pillH = texEscalar ? Math.max(11, winPillFont + 3) : 11;
          const pillX = cx0 + colW - 6 - pillW;
          const pillY = footY + 4;
          addRect(pillX, pillY, pillW, pillH, pillH / 2, pal.accent, 0.18 * fa, pal.accent, 0.55 * fa, 1);
          addText(winnerLabel, pillX + pillW / 2, pillY + pillH / 2 + 0.1, winPillFont, 800, pal.accent, "center", fa);
        }
      }
    }

    /* Pie de totales (tabla) */
    if (tipo === "tabla" && hasTabFoot && todasVisibles && footH > 0) {
      const fa = settle;
      addRect(bodyX, footY, bodyW, footH, 8, pal.plate, 0.45 * fa, pal.accent, 0.35 * fa, 1);
      const sigmaSize = texEscalar ? Math.min(10 * texEsc, Math.max(6, footH * 0.45)) : 10;
      const totLabelSize = texEscalar ? Math.min(9.5 * texEsc, Math.max(6, footH * 0.42)) : 9.5;
      const totBase = clamp(footH * 0.36, 9.5, 11.5);
      const totSize = texEscalar ? Math.min(totBase * texEsc, Math.max(6, footH * 0.55)) : totBase;
      const dashSize = texEscalar ? Math.min(9 * texEsc, Math.max(6, footH * 0.5)) : 9;
      addText("Σ", bodyX + 10, footY + footH / 2, sigmaSize, 800, pal.accent, "left", fa);
      addText(tableroLabel(TABLERO_UI_LABELS.total, lang), bodyX + 26, footY + footH / 2, totLabelSize, 800, pal.text, "left", fa);
      for (let j = 0; j < nCols; j++) {
        const tot = totales[j];
        if (!tot || colW < 14) continue;
        const center = colX(j) + colW / 2;
        if (tot.numeros > 0) {
          addText(fmtNum(tot.suma * settle), center, footY + footH / 2, totSize, 800, pal.text, "center", fa);
        } else {
          addText("—", center, footY + footH / 2, dashSize, 600, pal.sub, "center", 0.6 * fa);
        }
      }
    }

    /* Veredicto (decisión) */
    if (hasVer && todasVisibles && verH > 0) {
      const fa = settle;
      addRect(bodyX, verY, bodyW, verH, 8, pal.accent, 0.08 * fa, pal.accent, 0.3 * fa, 1);
      const prefix = `${tableroLabel(TABLERO_UI_LABELS.verdict, lang)}:`;
      const verPrefixSize = texEscalar ? Math.min(8 * texEsc, Math.max(6, verH * 0.4)) : 8;
      const verRestSize = texEscalar ? Math.min(9.2 * texEsc, Math.max(6, verH * 0.45)) : 9.2;
      addText(prefix, bodyX + 10, verY + verH / 2, verPrefixSize, 800, pal.accent, "left", fa);
      const prefW = measureText(prefix, verPrefixSize, 800) + 6;
      const rest = wrapInternal(veredicto, Math.max(16, bodyW - 20 - prefW), verRestSize, 500, 1);
      const verRestStart = prims.length;
      addText(rest.lines[0] ?? "", bodyX + 10 + prefW, verY + verH / 2, verRestSize, 500, pal.sub, "left", 0.95 * fa, true);
      if (wantInline) {
        const vx = bodyX + 8 + prefW;
        pushInline(
          {
            key: "veredicto",
            kind: "veredicto",
            color: pal.sub,
            fontSize: verRestSize,
            fontWeight: 500,
            fontStyle: "italic",
            align: "left",
            lineHeight: verRestSize * 1.2,
            valorActual: tb.veredicto ?? "",
          },
          { x: vx, y: verY + 2, w: Math.max(10, bodyX + bodyW - 6 - vx), h: Math.max(6, verH - 4) },
          textPrimsBox(prims.slice(verRestStart)),
        );
      }
    }
  };

  const drawGridCell = (cell: NonNullable<TableroFila["celdas"]>[string], cx0: number, cw: number, cardY: number, cardH: number, rowH: number): void => {
    const cy = cardY + cardH / 2;
    const inner = Math.max(1, cw - 16);
    const marca = cell.marca && TABLERO_MARCA_COLOR[cell.marca] ? cell.marca : undefined;
    const marcaColor = marca ? TABLERO_MARCA_COLOR[marca] : pal.sub;
    const texto = cleanText(cell.texto, 80);
    const hasT = texto.length > 0;
    const hasV = typeof cell.valor === "number" && Number.isFinite(cell.valor);
    const textSize = cellTextSizeFor(rowH, cardH);
    const valBase = clamp(rowH * 0.38, 8.5, 11.5);
    const valSize = texEscalar ? Math.min(valBase * texEsc, Math.max(1, (cardH - 2) / 1.2)) : valBase;
    const wrapLines = texEscalar ? Math.max(1, Math.min(4, Math.floor(cardH / (textSize * 1.2)))) : cardH >= 22 ? 2 : 1;

    const drawCenteredText = (): void => {
      if (!hasT) return;
      const lines = tableroWrapText(texto, inner, textSize, 600, wrapLines);
      const lh = textSize * 1.2;
      const blockH = lines.length * lh;
      const startY = cardY + (cardH - blockH) / 2;
      for (let li = 0; li < lines.length; li++) {
        addText(lines[li], cx0 + cw / 2, startY + (li + 0.5) * lh, textSize, 600, pal.text, "center", 1);
      }
    };

    if (marca && !hasT && !hasV) {
      const badgeBase = clamp(rowH * 0.42, 14, 20);
      const badgeD = texEscalar ? Math.min(badgeBase * texEsc, Math.max(8, Math.min(cardH, rowH) - 2)) : badgeBase;
      drawMarkBadge(marca, cx0 + cw / 2, cy, badgeD, marcaColor);
      return;
    }
    if (!marca && !hasT && hasV) {
      addText(fmtNum(cell.valor as number), cx0 + cw / 2, cy, valSize, 700, pal.text, "center", 1);
      return;
    }
    if (!marca && hasT && !hasV) {
      drawCenteredText();
      return;
    }

    /* Combinaciones: marca/texto/valor */
    const markD = cellMarkDFor(rowH, cardH);
    let leftX = cx0 + 8;
    if (marca) {
      if (cw < 18) {
        drawMarkBadge(marca, cx0 + cw / 2, cy, Math.min(markD, Math.max(8, Math.min(cw, cardH) - 2)), marcaColor);
        return;
      }
      drawMarkBadge(marca, leftX + markD / 2, cy, markD, marcaColor);
      leftX += markD + 6;
    }
    let rightEdge = cx0 + cw - 8;
    const valText = hasV ? fmtNum(cell.valor as number) : "";
    const valW = hasV ? measureText(valText, valSize, 700) : 0;
    if (hasV && rightEdge - leftX > valW + 10) {
      addText(valText, rightEdge, cy, valSize, 700, pal.text, "right", 1);
      rightEdge -= valW + 6;
    }
    const availW = rightEdge - leftX;
    if (hasT && availW >= 8) {
      const lines = tableroWrapText(texto, availW, textSize, 600, wrapLines);
      const lh = textSize * 1.2;
      const blockH = lines.length * lh;
      const startY = cardY + (cardH - blockH) / 2;
      for (let li = 0; li < lines.length; li++) {
        addText(lines[li], leftX, startY + (li + 0.5) * lh, textSize, 600, pal.text, "left", 1);
      }
    } else if (hasV && rightEdge === cx0 + cw - 8 && availW < valW + 10) {
      /* Columna muy estrecha: valor pegado a la derecha */
      addText(valText, cx0 + cw - 4, cy, valSize, 700, pal.text, "right", 1);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Pros y contras                                                      */
  /* ------------------------------------------------------------------ */

  const drawPros = (): void => {
    const veredicto = cleanText(tb.veredicto ?? "", 200);
    const verH = veredicto ? (texEscalar ? Math.max(30, Math.min(42, Math.round(9.2 * texEsc * 1.6 + 10))) : 30) : 0;
    const verY = bottom - verH;
    const panelsBottom = veredicto ? verY - 6 : bottom;
    const panelH = Math.max(24, panelsBottom - top);
    const gap = 10;
    const panelW = Math.max(20, (bodyW - gap) / 2);
    const sides: TableroLado[] = ["pro", "contra"];
    const lists: TableroFila[][] = sides.map((s) => filas.filter((f) => (s === "pro" ? (f.lado ?? "pro") !== "contra" : (f.lado ?? "pro") === "contra")));
    const maxItems = Math.max(1, lists[0].length, lists[1].length);
    const headerH = clamp(panelH * 0.16, 22, 26);
    const availH = Math.max(8, panelH - headerH - 8);
    const slot = availH / maxItems;
    const itemGap = slot < 27 ? 0 : 5;
    let itemH = clamp(slot - itemGap, 22, 64);
    if (slot < 27) itemH = Math.max(4, slot - 0.5);
    if (texEscalar && slot >= 27) {
      const maxItemH = Math.max(itemH, slot - itemGap);
      for (let pass = 0; pass < 3; pass++) {
        const dEst = clamp(itemH * 0.34, 14, 18);
        const maxWEst = Math.max(8, panelW - 42 - dEst);
        let need = 0;
        for (const list of lists) {
          for (const f of list) {
            const tBase = clamp(itemH * 0.22, 9, 12);
            const nBase = clamp(tBase * 0.76, 7.6, 8.8);
            const tWant = tBase * texEsc;
            const nWant = nBase * texEsc;
            const lines = tableroWrapText(cleanText(f.texto, 200), maxWEst, tWant, 600, 4);
            let h = lines.length * tWant * 1.18 + 4;
            if (cleanText(f.nota, 240) && maxWEst > 20) h += 2 + nWant * 1.15;
            need = Math.max(need, h);
          }
        }
        const next = Math.min(maxItemH, Math.max(itemH, Math.ceil(need)));
        if (next === itemH) break;
        itemH = next;
      }
    }

    for (let si = 0; si < 2; si++) {
      const side = sides[si];
      const color = side === "pro" ? pal.si : pal.no;
      const px = bodyX + si * (panelW + gap);
      addRect(px, top, panelW, panelH, 12, pal.plate, 0.28, color, 0.32, 1);
      addRect(px + 1, top + 1, Math.max(1, panelW - 2), headerH, 10, color, 0.14);
      addLine(px + 10, top + headerH, px + panelW - 10, top + headerH, color, 0.4, 1);
      const label = tableroLabel(TABLERO_LADO_LABELS[side], lang).toUpperCase();
      const headLabelSize = texEscalar ? Math.min(clamp(headerH * 0.38, 8.5, 9.5) * texEsc, Math.max(6, headerH - 6)) : clamp(headerH * 0.38, 8.5, 9.5);
      addText(label, px + 12, top + headerH / 2, headLabelSize, 800, color, "left", 0.98);

      const items = lists[si];
      if (items.length === 0) {
        addText("—", px + panelW / 2, top + headerH + (panelH - headerH) / 2, 14, 600, pal.sub, "center", 0.55);
        continue;
      }
      const totalH = items.length * itemH + (items.length - 1) * itemGap;
      const startY = top + headerH + Math.max(4, (availH - totalH) / 2 + 2);
      const icon = side === "pro" ? "✓" : "✗";

      for (let k = 0; k < items.length; k++) {
        const f = items[k];
        const iy = startY + k * (itemH + itemGap);
        const ix = px + 8;
        const iw = Math.max(1, panelW - 16);
        const visible = visIds.has(f.id);
        const act = active !== null && k === active;
        setRow(f.id, ix, iy, iw, itemH, visible, act);
        if (!visible) {
          addLine(px + 16, iy + itemH / 2, px + panelW - 16, iy + itemH / 2, pal.sub, 0.1, 1, [3, 6]);
          continue;
        }
        addRect(ix, iy, iw, itemH, 9, pal.plate, 0.35, color, 0.25, 1);
        if (act) {
          addRect(ix, iy, iw, itemH, 9, pal.accent, 0.12);
          addRect(ix, iy, iw, itemH, 9, undefined, undefined, pal.accent, 0.7, 1.3, pal.vivo ? pal.accent : undefined);
        }
        const d = clamp(itemH * 0.34, 14, 18);
        const icx = ix + 10 + d / 2;
        const icy = iy + itemH / 2;
        addCircle(icx, icy, d / 2, color, 0.18, color, 0.7, 1.2);
        addText(icon, icx, icy + 0.2, d * 0.58, 800, color, "center", 1);

        const tx = icx + d / 2 + 8;
        const maxW = Math.max(8, px + panelW - 16 - tx);
        const tBase = clamp(itemH * 0.22, 9, 12);
        const nBase = clamp(tBase * 0.76, 7.6, 8.8);
        const tSize = texEscalar ? Math.min(tBase * texEsc, Math.max(1, (itemH - 4) / 1.18)) : tBase;
        const nSize = texEscalar ? Math.min(nBase * texEsc, Math.max(1, (itemH - 6) / 1.15), tSize * 0.85) : nBase;
        const lh = tSize * 1.18;
        const nlh = nSize * 1.15;
        const rawNote = cleanText(f.nota, 240);
        const lineCap = texEscalar ? Math.max(1, Math.min(4, Math.floor((itemH - 4 + 0.001) / lh))) : itemH >= 30 ? 2 : 1;
        let lines = tableroWrapText(cleanText(f.texto, 200), maxW, tSize, 600, lineCap);
        let nLines: string[] = [];
        const noteMinH = texEscalar ? Math.max(28, lh + 2 + nlh + 4) : 28;
        if (rawNote && itemH >= noteMinH && maxW > 20) {
          if (lines.length * lh + 2 + nlh <= itemH - 4) {
            nLines = tableroWrapText(rawNote, maxW, nSize, 500, 1);
          } else if (lines.length > 1) {
            lines = tableroWrapText(cleanText(f.texto, 200), maxW, tSize, 600, 1);
            if (lines.length * lh + 2 + nlh <= itemH - 4) nLines = tableroWrapText(rawNote, maxW, nSize, 500, 1);
          }
        }
        const labelPrimStart = prims.length;
        const blockH = lines.length * lh + (nLines.length ? 2 + nlh : 0);
        let ty = iy + (itemH - blockH) / 2;
        for (const line of lines) {
          addText(line, tx, ty + lh / 2, tSize, 600, pal.text, "left", 1);
          ty += lh;
        }
        if (nLines.length) {
          ty += 2;
          addText(nLines[0], tx, ty + nlh / 2, nSize, 500, pal.sub, "left", 0.9);
        }
        if (wantInline) {
          const lx0 = Math.max(ix + 1, icx - d / 2 - 4);
          const lx1 = Math.max(lx0 + 4, Math.min(ix + iw - 1, tx - 5));
          const ly0 = Math.max(iy + 1, icy - d / 2 - 4);
          const ly1 = Math.max(ly0 + 4, Math.min(iy + itemH - 1, icy + d / 2 + 4));
          pushInline(
            {
              key: `lado:${f.id}`,
              kind: "lado",
              color,
              fontSize: tSize,
              fontWeight: 800,
              fontStyle: "normal",
              align: "center",
              lineHeight: lh,
              valorActual: side,
              filaId: f.id,
              lado: side,
            },
            { x: lx0, y: ly0, w: Math.min(ix + iw - 1 - lx0, lx1 - lx0), h: Math.min(iy + itemH - 1 - ly0, ly1 - ly0) },
            null,
            true,
          );
          const rx = tx - 3;
          pushInline(
            {
              key: `rowText:${f.id}`,
              kind: "rowText",
              color: pal.text,
              fontSize: tSize,
              fontWeight: 600,
              fontStyle: "normal",
              align: "left",
              lineHeight: lh,
              valorActual: f.texto,
              filaId: f.id,
            },
            { x: rx, y: iy + 1, w: Math.max(6, px + panelW - 12 - rx), h: Math.max(4, itemH - 2) },
            textPrimsBox(prims.slice(labelPrimStart)),
          );
        }
      }
    }

    if (veredicto && todasVisibles && verH > 0) {
      const fa = settle;
      addRect(bodyX, verY, bodyW, verH, 9, pal.accent, 0.1 * fa, pal.accent, 0.35 * fa, 1);
      const prefix = `${tableroLabel(TABLERO_UI_LABELS.verdict, lang)}:`;
      const verPrefixSize = texEscalar ? Math.min(8 * texEsc, Math.max(6, verH * 0.36)) : 8;
      addText(prefix, bodyX + 12, verY + verH / 2, verPrefixSize, 800, pal.accent, "left", fa);
      const prefW = measureText(prefix, verPrefixSize, 800) + 7;
      const verRestSize = texEscalar ? Math.min(9.2 * texEsc, Math.max(6, verH * 0.42)) : 9.2;
      const rest = wrapInternal(veredicto, Math.max(16, bodyW - 24 - prefW), verRestSize, 600, 1);
      const verRestStart = prims.length;
      addText(rest.lines[0] ?? "", bodyX + 12 + prefW, verY + verH / 2, verRestSize, 600, pal.text, "left", 0.95 * fa);
      if (wantInline) {
        const vx = bodyX + 10 + prefW;
        pushInline(
          {
            key: "veredicto",
            kind: "veredicto",
            color: pal.text,
            fontSize: verRestSize,
            fontWeight: 600,
            fontStyle: "normal",
            align: "left",
            lineHeight: verRestSize * 1.2,
            valorActual: tb.veredicto ?? "",
          },
          { x: vx, y: verY + 2, w: Math.max(10, bodyX + bodyW - 6 - vx), h: Math.max(6, verH - 4) },
          textPrimsBox(prims.slice(verRestStart)),
        );
      }
    }
  };

  /* ------------------------------------------------------------------ */
  /* FODA 2×2                                                            */
  /* ------------------------------------------------------------------ */

  const drawFoda = (): void => {
    const gap = 8;
    const panelW = Math.max(20, (bodyW - gap) / 2);
    const panelH = Math.max(24, (bodyH - gap) / 2);
    const groups = TABLERO_FODA_GRUPOS as readonly TableroFodaGrupo[];
    const lists: TableroFila[][] = groups.map((g) => filas.filter((f) => (f.grupo ?? "f") === g));
    const maxItems = Math.max(1, ...lists.map((l) => l.length));
    const headH = clamp(panelH * 0.16, 20, 24);
    const availH = Math.max(8, panelH - headH - 8);
    const slot = availH / maxItems;
    const itemGap = slot < 22 ? 0 : 4;
    let itemH = clamp(slot - itemGap, 18, 52);
    if (slot < 22) itemH = Math.max(4, slot - 0.5);
    if (texEscalar && slot >= 22) {
      const maxItemH = Math.max(itemH, slot - itemGap);
      for (let pass = 0; pass < 3; pass++) {
        const dotREst = clamp(itemH * 0.11, 2.5, 4.2);
        const maxWEst = Math.max(8, panelW - 39 - dotREst);
        let need = 0;
        for (const list of lists) {
          for (const f of list) {
            const tBase = clamp(itemH * 0.26, 8.5, 11.5);
            const nBase = clamp(tBase * 0.76, 7.4, 8.8);
            const tWant = tBase * texEsc;
            const nWant = nBase * texEsc;
            const lines = tableroWrapText(cleanText(f.texto, 200), maxWEst, tWant, 600, 4);
            let h = lines.length * tWant * 1.18 + 3;
            if (cleanText(f.nota, 240) && maxWEst > 18) h += 2 + nWant * 1.15;
            need = Math.max(need, h);
          }
        }
        const next = Math.min(maxItemH, Math.max(itemH, Math.ceil(need)));
        if (next === itemH) break;
        itemH = next;
      }
    }
    const colorOf: Record<TableroFodaGrupo, string> = { f: pal.fodaF, d: pal.fodaD, o: pal.fodaO, a: pal.fodaA };

    for (let qi = 0; qi < groups.length; qi++) {
      const g = groups[qi];
      const col = qi % 2;
      const row = Math.floor(qi / 2);
      const qx = bodyX + col * (panelW + gap);
      const qy = top + row * (panelH + gap);
      const color = colorOf[g];
      addRect(qx, qy, panelW, panelH, 12, pal.plate, 0.3, color, 0.3, 1);
      addRect(qx + 1, qy + 1, Math.max(1, panelW - 2), headH, 10, color, 0.16);
      addLine(qx + 10, qy + headH, qx + panelW - 10, qy + headH, color, 0.35, 1);
      const fodaHeadSize = texEscalar ? Math.min(clamp(headH * 0.4, 8.5, 9.5) * texEsc, Math.max(6, headH - 6)) : clamp(headH * 0.4, 8.5, 9.5);
      addText(tableroLabel(TABLERO_FODA_LABELS[g], lang).toUpperCase(), qx + 10, qy + headH / 2, fodaHeadSize, 800, color, "left", 0.98);

      const items = lists[qi];
      if (items.length === 0) {
        addText("—", qx + panelW / 2, qy + headH + (panelH - headH) / 2, 13, 600, pal.sub, "center", 0.55);
        continue;
      }
      const totalH = items.length * itemH + (items.length - 1) * itemGap;
      const startY = qy + headH + Math.max(3, (availH - totalH) / 2 + 1);
      for (let k = 0; k < items.length; k++) {
        const f = items[k];
        const iy = startY + k * (itemH + itemGap);
        const ix = qx + 8;
        const iw = Math.max(1, panelW - 16);
        const visible = visIds.has(f.id);
        const act = active !== null && k === active;
        setRow(f.id, ix, iy, iw, itemH, visible, act);
        if (!visible) {
          addLine(qx + 14, iy + itemH / 2, qx + panelW - 14, iy + itemH / 2, pal.sub, 0.1, 1, [3, 6]);
          continue;
        }
        addRect(ix, iy, iw, itemH, 8, pal.plate, 0.35, color, 0.22, 1);
        if (act) {
          addRect(ix, iy, iw, itemH, 8, pal.accent, 0.12);
          addRect(ix, iy, iw, itemH, 8, undefined, undefined, pal.accent, 0.7, 1.3, pal.vivo ? pal.accent : undefined);
        }
        const dotR = clamp(itemH * 0.11, 2.5, 4.2);
        const dotX = ix + 9;
        addCircle(dotX, iy + itemH / 2, dotR, color, 0.95);

        const tx = dotX + dotR + 6;
        const maxW = Math.max(8, ix + iw - 8 - tx);
        const tBase = clamp(itemH * 0.26, 8.5, 11.5);
        const nBase = clamp(tBase * 0.76, 7.4, 8.8);
        const tSize = texEscalar ? Math.min(tBase * texEsc, Math.max(1, (itemH - 3) / 1.18)) : tBase;
        const nSize = texEscalar ? Math.min(nBase * texEsc, Math.max(1, (itemH - 5) / 1.15), tSize * 0.85) : nBase;
        const lh = tSize * 1.18;
        const nlh = nSize * 1.15;
        const rawNote = cleanText(f.nota, 240);
        const lineCap = texEscalar ? Math.max(1, Math.min(4, Math.floor((itemH - 3 + 0.001) / lh))) : itemH >= 28 ? 2 : 1;
        let lines = tableroWrapText(cleanText(f.texto, 200), maxW, tSize, 600, lineCap);
        let nLines: string[] = [];
        const noteMinH = texEscalar ? Math.max(26, lh + 2 + nlh + 3) : 26;
        if (rawNote && itemH >= noteMinH && maxW > 18) {
          if (lines.length * lh + 2 + nlh <= itemH - 3) {
            nLines = tableroWrapText(rawNote, maxW, nSize, 500, 1);
          } else if (lines.length > 1) {
            lines = tableroWrapText(cleanText(f.texto, 200), maxW, tSize, 600, 1);
            if (lines.length * lh + 2 + nlh <= itemH - 3) nLines = tableroWrapText(rawNote, maxW, nSize, 500, 1);
          }
        }
        const labelPrimStart = prims.length;
        const blockH = lines.length * lh + (nLines.length ? 2 + nlh : 0);
        let ty = iy + (itemH - blockH) / 2;
        for (const line of lines) {
          addText(line, tx, ty + lh / 2, tSize, 600, pal.text, "left", 1);
          ty += lh;
        }
        if (nLines.length) {
          ty += 2;
          addText(nLines[0], tx, ty + nlh / 2, nSize, 500, pal.sub, "left", 0.9);
        }
        if (wantInline) {
          const gx = ix + 2;
          const gy = Math.max(iy + 1, iy + itemH / 2 - 6);
          const gb = Math.min(iy + itemH - 1, iy + itemH / 2 + 6);
          const gRight = Math.max(gx + 4, tx - 3);
          pushInline(
            {
              key: `grupo:${f.id}`,
              kind: "grupo",
              color: colorOf[f.grupo && TABLERO_FODA_GRUPOS.includes(f.grupo) ? f.grupo : "f"],
              fontSize: tSize,
              fontWeight: 700,
              fontStyle: "normal",
              align: "center",
              lineHeight: lh,
              valorActual: f.grupo ?? "f",
              filaId: f.id,
              grupo: f.grupo ?? "f",
            },
            { x: gx, y: gy, w: Math.min(ix + iw - gx, gRight - gx), h: Math.max(4, gb - gy) },
            null,
            true,
          );
          const rx = tx - 2;
          pushInline(
            {
              key: `rowText:${f.id}`,
              kind: "rowText",
              color: pal.text,
              fontSize: tSize,
              fontWeight: 600,
              fontStyle: "normal",
              align: "left",
              lineHeight: lh,
              valorActual: f.texto,
              filaId: f.id,
            },
            { x: rx, y: iy + 1, w: Math.max(6, ix + iw - 4 - rx), h: Math.max(4, itemH - 2) },
            textPrimsBox(prims.slice(labelPrimStart)),
          );
        }
      }
    }
  };

  /* ------------------------------------------------------------------ */
  /* Checklist                                                           */
  /* ------------------------------------------------------------------ */

  const drawChecklist = (): void => {
    const res = tableroResumen(tb);
    const total = filas.length;
    const hechas = res.hechas;
    const progressH = clamp(bodyH * 0.1, 26, 30);

    const avanceLabel = tableroLabel(TABLERO_UI_LABELS.progress, lang);
    addText(avanceLabel, bodyX + 2, top + 9, 9, 800, pal.sub, "left", 0.95);
    addText(`${hechas}/${total}`, W - bodyX - 2, top + 9, 10, 800, pal.text, "right", 1);
    const barH = clamp(progressH * 0.24, 6, 7);
    const barY = top + 17;
    addProgress(bodyX + 2, barY, Math.max(1, bodyW - 4), barH, Math.min(barH / 2, 999), total > 0 ? clamp(hechas / total, 0, 1) : 0, pal.si, pal.plate, 0.9);

    const rowsTop = top + progressH + 6;
    const rowsAreaH = Math.max(1, bottom - rowsTop);
    const n = filas.length;
    const per = rowsAreaH / Math.max(1, n);
    const gap = per < 25 ? Math.min(4, Math.max(0, per * 0.14)) : 4;
    let rowH = per < 25 ? Math.max(2, per - gap) : clamp(per - gap, 22, 46);
    if (per >= 25 && rowH > per - gap) rowH = per - gap;
    if (texEscalar && per >= 25) {
      const maxRowH = Math.max(rowH, per - gap);
      for (let pass = 0; pass < 3; pass++) {
        const boxS = clamp(rowH * 0.44, 15, 18);
        const effBox = rowH < 22 ? Math.min(boxS, Math.max(6, rowH - 2)) : boxS;
        const maxWEst = Math.max(8, W - 2 * bodyX - 34 - effBox);
        let need = 0;
        for (const f of filas) {
          const tBase = rowH >= 22 ? clamp(rowH * 0.34, 8.5, 11.5) : clamp(rowH * 0.6, 5, 8.5);
          const nBase = clamp(tBase * 0.76, 7.4, 8.8);
          const tWant = tBase * texEsc;
          const nWant = nBase * texEsc;
          const lines = tableroWrapText(cleanText(f.texto, 200), maxWEst, tWant, 600, 4);
          let h = lines.length * tWant * 1.2 + 4;
          if (cleanText(f.nota, 240) && maxWEst > 18) h += 2 + nWant * 1.15;
          need = Math.max(need, h);
        }
        const next = Math.min(maxRowH, Math.max(rowH, Math.ceil(need)));
        if (next === rowH) break;
        rowH = next;
      }
    }
    const totalH = n * rowH + Math.max(0, n - 1) * gap;
    const startY = rowsTop + Math.max(0, (rowsAreaH - totalH) / 2);
    const estColor: Record<TableroEstado, string> = {
      hecho: pal.estadoHecho,
      pendiente: pal.estadoPendiente,
      riesgo: pal.estadoRiesgo,
      bloqueado: pal.estadoBloqueado,
    };

    for (let i = 0; i < n; i++) {
      const f = filas[i];
      const iy = startY + i * (rowH + gap);
      const visible = visIds.has(f.id);
      const act = active !== null && i === active;
      setRow(f.id, bodyX, iy, bodyW, rowH, visible, act);
      if (!visible) {
        addLine(bodyX + 6, iy + rowH / 2, bodyX + bodyW - 6, iy + rowH / 2, pal.sub, 0.1, 1, [3, 6]);
        continue;
      }
      const estado: TableroEstado = f.estado === "hecho" || f.estado === "riesgo" || f.estado === "bloqueado" ? f.estado : "pendiente";
      const ecol = estColor[estado];
      addRect(bodyX, iy, bodyW, rowH, 9, pal.plate, 0.3, ecol, 0.2, 1);
      if (act) {
        addRect(bodyX, iy, bodyW, rowH, 9, pal.accent, 0.12);
        addRect(bodyX, iy, bodyW, rowH, 9, undefined, undefined, pal.accent, 0.7, 1.3, pal.vivo ? pal.accent : undefined);
      }

      const boxS = clamp(rowH * 0.44, 15, 18);
      const bx = bodyX + 12;
      const effBox = rowH < 22 ? Math.min(boxS, Math.max(6, rowH - 2)) : boxS;
      const eby = iy + (rowH - effBox) / 2;
      const ebcx = bx + effBox / 2;
      const ebcy = eby + effBox / 2;
      if (estado === "hecho") {
        addRect(bx, eby, effBox, effBox, 5, ecol, 1, ecol, 1, 1);
        addText("✓", ebcx, ebcy + 0.3, effBox * 0.68, 800, onColor(ecol), "center", 1);
      } else if (estado === "riesgo") {
        addRect(bx, eby, effBox, effBox, 5, ecol, 0.22, ecol, 0.85, 1.4);
        addText("!", ebcx, ebcy + 0.2, effBox * 0.68, 800, ecol, "center", 1);
      } else if (estado === "bloqueado") {
        addRect(bx, eby, effBox, effBox, 5, ecol, 0.2, ecol, 0.85, 1.4);
        addText("⊘", ebcx, ebcy + 0.2, effBox * 0.72, 800, ecol, "center", 1);
      } else {
        addRect(bx, eby, effBox, effBox, 5, pal.plate, 0.35, pal.sub, 0.6, 1.2);
        addText("○", ebcx, ebcy + 0.2, effBox * 0.62, 700, pal.sub, "center", 0.9);
      }

      const tx = bx + effBox + 10;
      const maxW = Math.max(8, W - bodyX - 12 - tx);
      const tBase = rowH >= 22 ? clamp(rowH * 0.34, 8.5, 11.5) : clamp(rowH * 0.6, 5, 8.5);
      const nBase = clamp(tBase * 0.76, 7.4, 8.8);
      const tSize = texEscalar ? Math.min(tBase * texEsc, Math.max(1, (rowH - 2) / 1.2)) : tBase;
      const nSize = texEscalar ? Math.min(nBase * texEsc, Math.max(1, (rowH - 4) / 1.15), tSize * 0.85) : nBase;
      const lh = tSize * 1.2;
      const nlh = nSize * 1.15;
      const rawNote = cleanText(f.nota, 240);
      const lineCap = texEscalar ? Math.max(1, Math.min(4, Math.floor((rowH - 2 + 0.001) / lh))) : rowH >= 34 ? 2 : 1;
      let lines = tableroWrapText(cleanText(f.texto, 200), maxW, tSize, 600, lineCap);
      let nLines: string[] = [];
      const noteMinH = texEscalar ? Math.max(30, lh + 2 + nlh + 4) : 30;
      if (rawNote && rowH >= noteMinH && maxW > 18) {
        if (lines.length * lh + 2 + nlh <= rowH - 4) {
          nLines = tableroWrapText(rawNote, maxW, nSize, 500, 1);
        } else if (lines.length > 1) {
          lines = tableroWrapText(cleanText(f.texto, 200), maxW, tSize, 600, 1);
          if (lines.length * lh + 2 + nlh <= rowH - 4) nLines = tableroWrapText(rawNote, maxW, nSize, 500, 1);
        }
      }
      const labelPrimStart = prims.length;
      const blockH = lines.length * lh + (nLines.length ? 2 + nlh : 0);
      let ty = iy + (rowH - blockH) / 2;
      for (const line of lines) {
        addText(line, tx, ty + lh / 2, tSize, 600, pal.text, "left", 1);
        ty += lh;
      }
      if (nLines.length) {
        ty += 2;
        addText(nLines[0], tx, ty + nlh / 2, nSize, 500, pal.sub, "left", 0.9);
      }
      if (wantInline) {
        const ey = Math.max(iy + 1, eby - 2);
        const eb = Math.min(iy + rowH - 1, eby + effBox + 2);
        pushInline(
          {
            key: `estado:${f.id}`,
            kind: "estado",
            color: ecol,
            fontSize: tSize,
            fontWeight: 800,
            fontStyle: "normal",
            align: "center",
            lineHeight: lh,
            valorActual: estado,
            filaId: f.id,
            estado,
          },
          { x: bx - 2, y: ey, w: effBox + 4, h: Math.max(4, eb - ey) },
          null,
          true,
        );
        const rx = tx - 2;
        pushInline(
          {
            key: `rowText:${f.id}`,
            kind: "rowText",
            color: pal.text,
            fontSize: tSize,
            fontWeight: 600,
            fontStyle: "normal",
            align: "left",
            lineHeight: lh,
            valorActual: f.texto,
            filaId: f.id,
          },
          { x: rx, y: iy + 1, w: Math.max(8, W - bodyX - 8 - rx), h: Math.max(4, rowH - 2) },
          textPrimsBox(prims.slice(labelPrimStart)),
        );
      }
    }
  };

  /* --- Render según receta --- */
  if (tipo === "pros") drawPros();
  else if (tipo === "foda") drawFoda();
  else if (tipo === "checklist") drawChecklist();
  else drawGrid();

  /* ------------------------------------------------------------------ */
  /* Cierre: ordenar filas/columnas y sanear todo                        */
  /* ------------------------------------------------------------------ */
  function finalize(): TableroScene {
    const rowsOut: SceneRow[] = [];
    for (const f of filas) {
      const r = rowMap.get(f.id);
      if (r) rowsOut.push(r);
    }
    const cleanPrims = sanitizePrims(prims, W, H, pal);
    const cleanRows = sanitizeRows(rowsOut, W, H);
    const cleanCols = rejilla ? sanitizeCols(columnsScene, W) : [];
    const safeHeader = clamp(fin(headerBottom, 34), 0, H);
    const base: TableroScene = {
      w: W,
      h: H,
      accent: pal.accent,
      prims: cleanPrims,
      rows: cleanRows,
      columns: cleanCols,
      steps,
      revealed,
      active,
      headerBottom: safeHeader,
    };
    if (!wantInline) return base;
    const seen = new Set<string>();
    const targets: TableroInlineTarget[] = [];
    for (const raw of rawTargets) {
      const x = clamp(fin(raw.x, 0), 0, W);
      const y = clamp(fin(raw.y, 0), 0, H);
      const w = clamp(fin(raw.w, 0), 0, W - x);
      const h = clamp(fin(raw.h, 0), 0, H - y);
      if (!(w > 0 && h > 0) || seen.has(raw.key)) continue;
      seen.add(raw.key);
      targets.push({
        ...raw,
        x,
        y,
        w,
        h,
        bgColor: targetBgColor(cleanPrims, { x, y, w, h }, pal.bg1),
      });
    }
    return { ...base, targets };
  }

  return finalize();
}
