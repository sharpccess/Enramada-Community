/* Serialización única de una figura vectorial.
 *
 * La geometría de la galería de Formas se describe UNA vez como una lista de
 * primitivas (rect, elipse, polígono, línea, círculo, texto) y cada superficie
 * la interpreta a su manera:
 *
 *  - `ShapeVector`/`ShapePrims` (editor y Probar) la pinta como SVG React;
 *  - `shapeSvgOf` la serializa para la vista previa de pantallas (HTML);
 *  - `SHAPE_CANVAS_JS` la pinta en canvas (vista previa de escenas y texturas
 *    del export jugable con Phaser).
 *
 * Módulo puro y determinista (sin DOM, sin React): Node puede probarlo y
 * comparar las tres superficies contra la del editor. Ningún consumidor
 * recalcula la geometría; todos parten de `shapeDrawsOf`.
 */
import type { VectorShapeKind } from "./sceneShapes";

export const SHAPE_PAINT_KINDS: readonly VectorShapeKind[] = [
  "rect",
  "rounded",
  "ellipse",
  "triangle",
  "diamond",
  "star",
  "line",
  "arrow",
  "slab",
  "spike",
  "zone",
  "camera",
  "panel",
  "button",
  "pill",
  "rect-snip",
  "rect-round-one",
  "rect-frame",
  "rect-plaque",
  "rect-tag",
  "pentagon",
  "hexagon",
  "heptagon",
  "octagon",
  "decagon",
  "triangle-right",
  "parallelogram",
  "trapezoid",
  "cross",
  "moon",
  "heart",
  "cloud",
  "bolt",
  "teardrop",
  "half-frame",
  "shape-l",
  "cube",
  "cylinder",
  "can",
  "donut",
  "arc",
  "pie",
  "cone",
  "arrow-left",
  "arrow-up",
  "arrow-down",
  "arrow-double",
  "arrow-quad",
  "arrow-bent",
  "arrow-curved",
  "arrow-u",
  "arrow-chevron",
  "arrow-pentagon",
  "arrow-notched",
  "arrow-strip",
  "arrow-circular",
  "arrow-callout",
  "flow-document",
  "flow-stored",
  "flow-storage",
  "flow-manual-input",
  "flow-manual-op",
  "flow-prep",
  "flow-predefined",
  "flow-offpage",
  "flow-delay",
  "flow-display",
  "flow-merge",
  "flow-sort",
  "star-4",
  "star-6",
  "star-7",
  "star-8",
  "star-10",
  "star-12",
  "star-16",
  "star-24",
  "ribbon",
  "ribbon-curved",
  "wave",
  "wave-double",
  "scroll-v",
  "scroll-h",
  "callout-rect",
  "callout-round",
  "callout-oval",
  "callout-cloud",
  "callout-line1",
  "callout-line2",
  "callout-line3",
  "callout-accent",
  "callout-borderless",
  "math-times",
  "math-divide",
  "math-equal",
  "math-notequal",
  "tree",
  "palm",
  "leaf",
  "flower",
  "sun",
  "mountain",
  "cactus",
  "mushroom",
  "bush",
  "clover",
  "butterfly",
  "house",
  "rocket",
  "car",
  "gift",
  "book",
  "mug",
  "bulb",
  "key",
  "chest",
  "gear",
  "umbrella",
  "clock",
  "robot",
  "astronaut",
  "cat",
  "owl",
  "wizard",
  "knight",
  "explorer",
  "ghost",
  "fairy",
  "penguin",
  "monster",
  "castle",
  "island",
  "city",
  "bridge",
  "camp",
  "planet",
  "factory",
  "beach",
  "road",
  "building",
  "lighthouse",
  "custom-polygon",
];

export function isShapePaintKind(value: unknown): value is VectorShapeKind {
  return typeof value === "string" && (SHAPE_PAINT_KINDS as readonly string[]).includes(value);
}

/* ------------------------------------------------------------- especificación */

/** Lo que el editor, Probar, la vista previa y el export deben pintar igual. */
export interface ShapeDrawSpec {
  shape: VectorShapeKind;
  w: number;
  h: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  radius: number;
  dash: boolean;
  opacity: number;
  /** Relleno independiente del trazo para el polígono dibujado a mano. */
  fillOpacity?: number;
  /** Vértices normalizados 0..1 de `custom-polygon`. */
  points?: { x: number; y: number }[];
  text?: string;
  /** Overrides de la etiqueta (props text_*); sin ellos se deriva del fit. */
  textStyle?: ShapeTextStyle;
  /** Espejo manual aplicado por el envoltorio. Sólo el texto lo compensa;
   * la geometría del cuerpo sigue sin transformar. */
  flipX?: boolean;
  flipY?: boolean;
}

export type ShapeTextAlign = "left" | "center" | "right";

/** Estilo opcional de la etiqueta de una forma (`properties.text_*`). */
export interface ShapeTextStyle {
  fontFamily?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  align?: ShapeTextAlign;
}

/** Familias de etiqueta compartidas con el resto del estudio. */
export const SHAPE_TEXT_FONTS: { value: string; label: string }[] = [
  { value: "segoe", label: "Segoe UI" },
  { value: "georgia", label: "Georgia" },
  { value: "courier", label: "Courier New" },
  { value: "comic", label: "Comic Sans MS" },
];

export function shapeFontStackOf(family: unknown): string {
  if (family === "georgia") return "Georgia, 'Times New Roman', serif";
  if (family === "courier") return "'Courier New', monospace";
  if (family === "comic") return "'Comic Sans MS', cursive";
  return "'Segoe UI', system-ui, sans-serif";
}

const SHAPE_TEXT_ALIGNS = new Set(["left", "center", "right"]);

/** Lee `properties.text_*`; undefined si no hay ningún override. */
export function shapeTextStyleOf(props: Record<string, unknown>): ShapeTextStyle | undefined {
  const style: ShapeTextStyle = {};
  if (typeof props.text_font === "string" && SHAPE_TEXT_FONTS.some((f) => f.value === props.text_font)) style.fontFamily = props.text_font;
  const size = props.text_size;
  if (typeof size === "number" && Number.isFinite(size) && size >= 4) style.fontSize = clamp(size, 4, 500);
  if (props.text_bold === true) style.bold = true;
  if (props.text_italic === true) style.italic = true;
  if (props.text_underline === true) style.underline = true;
  if (typeof props.text_color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(props.text_color)) style.color = props.text_color;
  if (typeof props.text_align === "string" && SHAPE_TEXT_ALIGNS.has(props.text_align)) style.align = props.text_align as ShapeTextAlign;
  return Object.keys(style).length ? style : undefined;
}

const clamp = (value: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, value));

function finite(raw: unknown, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
}

function textOf(raw: unknown, fallback: string | undefined): string | undefined {
  if (typeof raw === "string" && raw.length > 0) return raw;
  return fallback && fallback.length > 0 ? fallback : undefined;
}

/** Vértices normalizados del polígono libre; el editor los guarda 0..1. */
function customPointsOf(raw: unknown): { x: number; y: number }[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const points: { x: number; y: number }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const x = (item as { x?: unknown }).x;
    const y = (item as { y?: unknown }).y;
    if (typeof x !== "number" || !Number.isFinite(x)) continue;
    if (typeof y !== "number" || !Number.isFinite(y)) continue;
    points.push({
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
    });
  }
  return points.length >= 3 ? points : undefined;
}

/** Sólo botones y píldoras heredan el nombre del objeto como etiqueta cuando
 * la pieza no trae `properties.text`; el resto de formas planas nunca imprime
 * el nombre. */
export function shapeUsesNameLabel(shape: unknown): boolean {
  return shape === "button" || shape === "pill";
}

/* -------------------------------------------------------- texto en la forma */

const SHAPE_TEXT_MIN = 7;
const SHAPE_TEXT_MAX = 28;
/** Ancho medio de glifo en em: aproximación determinista (no mide fuentes
 * reales) para que las cuatro superficies ajusten igual. */
const SHAPE_TEXT_EM = 0.58;
const SHAPE_TEXT_DARK = "#0b1220";
const SHAPE_TEXT_LIGHT = "#f8fafc";

/** Canales 0–255 de #rgb, #rrggbb o rgb()/rgba(); null si no es un color. */
function colorChannels(raw: string): [number, number, number] | null {
  const value = raw.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(value);
  if (short) {
    return [parseInt(short[1] + short[1], 16), parseInt(short[2] + short[2], 16), parseInt(short[3] + short[3], 16)];
  }
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(value);
  if (long) {
    return [parseInt(long[1], 16), parseInt(long[2], 16), parseInt(long[3], 16)];
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,[^)]*)?\)$/.exec(value);
  if (rgb) {
    return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])].map((n) => Math.max(0, Math.min(255, n))) as [
      number,
      number,
      number,
    ];
  }
  return null;
}

/** Luminancia relativa WCAG (0 negro, 1 blanco); null si no es un color. */
export function relativeLuminanceOf(color: string): number | null {
  const channels = colorChannels(color);
  if (!channels) return null;
  const linear = channels.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/** Color de letra legible sobre el relleno de una forma: oscuro sobre fondos
 * claros y casi blanco sobre fondos oscuros (umbral 0.18 de luminancia, donde
 * ambos contrastes se cruzan). Si el relleno no es un color (p. ej. "none") se
 * usa `fallback` (normalmente el borde) y, si tampoco, se asume fondo oscuro. */
export function shapeTextColorOf(fill: string, fallback = ""): string {
  const lum = relativeLuminanceOf(fill) ?? relativeLuminanceOf(fallback);
  if (lum == null) return SHAPE_TEXT_LIGHT;
  return lum >= 0.18 ? SHAPE_TEXT_DARK : SHAPE_TEXT_LIGHT;
}

export interface ShapeTextFit {
  /** Texto de una sola línea, recortado con «…» si ni al mínimo cabe. */
  text: string;
  fontSize: number;
}

/** Tamaño y recorte deterministas de la etiqueta de una forma: parte del
 * tamaño de la caja (clamp 7–28 px), se reduce para textos largos y recorta al
 * mínimo para que nada desborde el dibujo. `null` si no hay texto. */
export function shapeTextFitOf(w: number, h: number, raw: string | undefined): ShapeTextFit | null {
  const text = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const width = Math.max(1, w);
  const height = Math.max(1, h);
  const room = Math.max(4, width - 10);
  const boxH = Math.max(4, height * 0.72);
  const base = clamp(Math.min(height * 0.34, width * 0.15), SHAPE_TEXT_MIN, SHAPE_TEXT_MAX);
  const byLength = room / Math.max(1, text.length * SHAPE_TEXT_EM);
  const fontSize =
    Math.round(clamp(Math.min(base, boxH, byLength), SHAPE_TEXT_MIN, SHAPE_TEXT_MAX) * 10) / 10;
  const maxChars = Math.max(1, Math.floor(room / (fontSize * SHAPE_TEXT_EM)));
  const shown =
    text.length <= maxChars ? text : maxChars <= 1 ? "…" : `${text.slice(0, maxChars - 1).trimEnd()}…`;
  return { text: shown, fontSize };
}

/** Normaliza `properties` de un elemento a la especificación compartida.
 * Mismos valores por defecto que `renderGames`/`renderApps`: color tropical,
 * borde claro, grosor 2 y opacidad 1. `null` si la pieza no es un vector.
 * `fallbackText` (el nombre heredado) sólo aplica a botones y píldoras. */
export function shapeSpecOf(
  props: Record<string, unknown>,
  fallbackW = 60,
  fallbackH = 60,
  fallbackText?: string,
): ShapeDrawSpec | null {
  if (!isShapePaintKind(props.shape)) return null;
  const points = props.shape === "custom-polygon" ? customPointsOf(props.points) : undefined;
  const fillOpacity =
    typeof props.fillOpacity === "number" && Number.isFinite(props.fillOpacity)
      ? clamp(props.fillOpacity, 0, 1)
      : undefined;
  const spec: ShapeDrawSpec = {
    shape: props.shape,
    w: Math.max(1, finite(props.w, fallbackW)),
    h: Math.max(1, finite(props.h, fallbackH)),
    fill: typeof props.color === "string" && props.color ? props.color : "#14b8a6",
    stroke: typeof props.stroke === "string" && props.stroke ? props.stroke : "#5eead4",
    strokeWidth: finite(props.strokeWidth, 2),
    radius: finite(props.radius, 0),
    dash: props.dash === true,
    opacity: clamp(finite(props.opacity, 1), 0, 1),
    ...(points ? { points } : {}),
    ...(fillOpacity != null ? { fillOpacity } : {}),
    ...(props.flipX === true ? { flipX: true } : {}),
    ...(props.flipY === true ? { flipY: true } : {}),
  };
  /* El nombre como etiqueta heredada es exclusivo de botones y píldoras: una
   * forma plana sin `properties.text` se queda limpia. */
  const text = textOf(props.text, shapeUsesNameLabel(props.shape) ? fallbackText : undefined);
  if (text) spec.text = text;
  const textStyle = shapeTextStyleOf(props);
  if (textStyle) spec.textStyle = textStyle;
  return spec;
}

/** Igual que `shapeSpecOf` pero con el rectángulo ya resuelto por el llamador. */
export function shapeSpecAt(
  props: Record<string, unknown>,
  w: number,
  h: number,
  fallbackText?: string,
): ShapeDrawSpec | null {
  const spec = shapeSpecOf(props, w, h, fallbackText);
  if (!spec) return null;
  return { ...spec, w: Math.max(1, w), h: Math.max(1, h) };
}

/* ---------------------------------------------------------------- primitivas */

export interface ShapePaintRect {
  kind: "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fillOpacity?: number;
  strokeOpacity?: number;
  dash?: string;
}

export interface ShapePaintEllipse {
  kind: "ellipse";
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fillOpacity?: number;
  strokeOpacity?: number;
}

export interface ShapePaintPolygon {
  kind: "polygon";
  points: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  fillOpacity?: number;
  strokeOpacity?: number;
  lineJoin?: "round";
}

export interface ShapePaintLine {
  kind: "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
  dash?: string;
  opacity?: number;
  lineCap?: "round";
}

export interface ShapePaintCircle {
  kind: "circle";
  cx: number;
  cy: number;
  r: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}

export interface ShapePaintText {
  kind: "text";
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fill: string;
  opacity: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  anchor?: "start" | "middle" | "end";
  fontFamily?: string;
  letterSpacing?: number;
  /** Contravolteo de los glifos sobre (x, y), no de su posición ni su giro. */
  flipX?: boolean;
  flipY?: boolean;
}

/** Transformación local compartida por SVG React y SVG serializado. */
export function shapeTextTransformOf(text: ShapePaintText): string | undefined {
  if (!text.flipX && !text.flipY) return undefined;
  return `translate(${text.x} ${text.y}) scale(${text.flipX ? -1 : 1} ${text.flipY ? -1 : 1}) translate(${-text.x} ${-text.y})`;
}

export type ShapePaint = (
  | ShapePaintRect
  | ShapePaintEllipse
  | ShapePaintPolygon
  | ShapePaintLine
  | ShapePaintCircle
  | ShapePaintText
);

/* -------------------------------------------------- geometría muestreada
 *
 * Todas las formas nuevas se construyen con las mismas primitivas de siempre
 * (rect, elipse, polígono, línea, círculo, texto). Las curvas se aproximan
 * con polígonos muestreados de 12–44 puntos: el editor, la vista previa y el
 * pintor canvas reciben la MISMA cadena de puntos, así la paridad sale sola.
 */

type PaintPoint = readonly [number, number];

const TAU = Math.PI * 2;

const round2 = (value: number): string => (Math.round(value * 100) / 100).toFixed(2);

function polyPoints(points: readonly PaintPoint[]): string {
  return points.map(([x, y]) => `${round2(x)},${round2(y)}`).join(" ");
}

const wrapAngle = (value: number, base: number): number => ((value % base) + base) % base;

/** Arco elíptico muestreado entre dos ángulos (radianes, y crece hacia abajo). */
function sampleArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  steps: number,
): PaintPoint[] {
  const n = Math.max(2, Math.round(steps));
  const out: PaintPoint[] = [];
  for (let i = 0; i <= n; i += 1) {
    const angle = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  return out;
}

/** Curva cuadrática de Bézier muestreada (esquinas, lados curvos). */
function sampleQuad(
  p0: PaintPoint,
  control: PaintPoint,
  p1: PaintPoint,
  steps: number,
): PaintPoint[] {
  const n = Math.max(2, Math.round(steps));
  const out: PaintPoint[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const u = 1 - t;
    out.push([
      u * u * p0[0] + 2 * u * t * control[0] + t * t * p1[0],
      u * u * p0[1] + 2 * u * t * control[1] + t * t * p1[1],
    ]);
  }
  return out;
}

/** Arco que pasa por el ángulo `through`: elige el sentido (antihorario u
 * horario) que rodea ese punto. Base de la luna creciente. */
function arcThrough(
  cx: number,
  cy: number,
  radius: number,
  a0: number,
  a1: number,
  through: number,
  steps: number,
): PaintPoint[] {
  const span = wrapAngle(a1 - a0, TAU);
  const inside = wrapAngle(through - a0, TAU) <= span + 1e-6;
  const end = inside ? a0 + span : a0 - wrapAngle(a0 - a1, TAU);
  return sampleArc(cx, cy, radius, radius, a0, end, steps);
}

/** Polígono regular inscrito en el marco. */
function regularPolyPoints(
  w: number,
  h: number,
  inset: number,
  sides: number,
  rotation: number,
): string {
  const rx = Math.max(1, w / 2 - inset);
  const ry = Math.max(1, h / 2 - inset);
  const points: PaintPoint[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = rotation + (TAU * i) / sides;
    points.push([w / 2 + Math.cos(angle) * rx, h / 2 + Math.sin(angle) * ry]);
  }
  return polyPoints(points);
}

/** Estrella clásica de cinco puntas del catálogo original: mismo trazado de
 * siempre (círculo centrado en el marco) para no alterar su dibujo. */
function starPointsClassic(w: number, h: number, inset: number): string {
  const cx = w / 2;
  const cy = h / 2;
  const outer = Math.min(w, h) / 2 - inset;
  const inner = outer * 0.45;
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outer : inner;
    points.push(`${(cx + Math.cos(angle) * r).toFixed(2)},${(cy + Math.sin(angle) * r).toFixed(2)}`);
  }
  return points.join(" ");
}

/** Estrella de `points` puntas con relación interior/exterior `innerRatio`. */
function starShapePoints(
  w: number,
  h: number,
  inset: number,
  points: number,
  innerRatio: number,
): string {
  const rx = Math.max(1, w / 2 - inset);
  const ry = Math.max(1, h / 2 - inset);
  const out: PaintPoint[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const angle = -Math.PI / 2 + (Math.PI * i) / points;
    const k = i % 2 === 0 ? 1 : innerRatio;
    out.push([w / 2 + Math.cos(angle) * rx * k, h / 2 + Math.sin(angle) * ry * k]);
  }
  return polyPoints(out);
}

/** Corazón por la curva paramétrica clásica, normalizado al marco. */
function heartShapePoints(w: number, h: number, inset: number): string {
  const raw: PaintPoint[] = [];
  const steps = 48;
  for (let i = 0; i < steps; i += 1) {
    const t = (i / steps) * TAU;
    const x = 16 * Math.sin(t) ** 3;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    raw.push([x, y]);
  }
  const xs = raw.map(([x]) => x);
  const ys = raw.map(([, y]) => y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const scale = Math.min((w - inset * 2) / (maxX - minX), (h - inset * 2) / (maxY - minY));
  const ox = (w - (maxX - minX) * scale) / 2;
  const oy = (h - (maxY - minY) * scale) / 2;
  return polyPoints(
    raw.map(([x, y]) => [ox + (x - minX) * scale, oy + (y - minY) * scale]),
  );
}

/** Luna creciente: arco exterior de un círculo + arco cóncavo de otro. */
function moonShapePoints(w: number, h: number, inset: number): string {
  const size = Math.min(w, h);
  const cxA = w * 0.44;
  const cyA = h * 0.5;
  const rA = size * 0.47 - inset;
  const cxB = w * 0.64;
  const cyB = h * 0.42;
  const rB = size * 0.42 - inset;
  const dx = cxB - cxA;
  const dy = cyB - cyA;
  const d = Math.hypot(dx, dy) || 1;
  const a = (rA * rA - rB * rB + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, rA * rA - a * a));
  const mx = cxA + (a * dx) / d;
  const my = cyA + (a * dy) / d;
  const ix = -dy / d;
  const iy = dx / d;
  const p1: PaintPoint = [mx + hh * ix, my + hh * iy];
  const p2: PaintPoint = [mx - hh * ix, my - hh * iy];
  const angleAt = (p: PaintPoint, cx: number, cy: number): number => Math.atan2(p[1] - cy, p[0] - cx);
  const away = Math.atan2(cyA - cyB, cxA - cxB);
  const outer = arcThrough(cxA, cyA, rA, angleAt(p1, cxA, cyA), angleAt(p2, cxA, cyA), away, 26);
  const inner = arcThrough(cxB, cyB, rB, angleAt(p2, cxB, cyB), angleAt(p1, cxB, cyB), away, 26);
  return polyPoints([...outer, ...inner.slice(1)]);
}


function cloudShapePoints(w: number, h: number, inset: number): string {
  const x0 = inset;
  const y0 = inset;
  const cw = Math.max(1, w - inset * 2);
  const ch = Math.max(1, h - inset * 2);
  const circles: [number, number, number][] = [
    [x0 + cw * 0.24, y0 + ch * 0.62, ch * 0.24],
    [x0 + cw * 0.44, y0 + ch * 0.44, ch * 0.31],
    [x0 + cw * 0.66, y0 + ch * 0.5, ch * 0.27],
    [x0 + cw * 0.82, y0 + ch * 0.68, ch * 0.18],
  ];
  const left = Math.min(...circles.map(([cx, , r]) => cx - r));
  const right = Math.max(...circles.map(([cx, , r]) => cx + r));
  const bottom = y0 + ch;
  const steps = 44;
  const top: PaintPoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = left + ((right - left) * i) / steps;
    let y = bottom;
    for (const [cx, cy, r] of circles) {
      const dx = x - cx;
      if (Math.abs(dx) <= r) y = Math.min(y, cy - Math.sqrt(Math.max(0, r * r - dx * dx)));
    }
    top.push([x, y]);
  }
  return polyPoints([...top, [right, bottom], [left, bottom]]);
}

/** Banda de arco (anillo recortado): exterior de a0→a1 y vuelta interior. */
function arcBandPoints(
  cx: number,
  cy: number,
  rOut: number,
  rIn: number,
  a0: number,
  a1: number,
  steps: number,
): string {
  const outer = sampleArc(cx, cy, rOut, rOut, a0, a1, steps);
  const inner = sampleArc(cx, cy, rIn, rIn, a0, a1, steps).reverse();
  return polyPoints([...outer, ...inner]);
}

/** Hoja o pétalo: dos curvas cuadráticas simétricas entre base y punta. */
function leafPoints(
  bx: number,
  by: number,
  tx: number,
  ty: number,
  bulge: number,
  steps = 12,
): string {
  const mx = (bx + tx) / 2;
  const my = (by + ty) / 2;
  const dx = tx - bx;
  const dy = ty - by;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const sideA = sampleQuad([bx, by], [mx + nx * bulge, my + ny * bulge], [tx, ty], steps);
  const sideB = sampleQuad([tx, ty], [mx - nx * bulge, my - ny * bulge], [bx, by], steps);
  return polyPoints([...sideA, ...sideB.slice(1, -1)]);
}

/** Óvalo cerrado muestreado (pétalos, copas, nubes y charcos). */
function ovalPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  steps = 20,
  rotation = 0,
): string {
  const out: PaintPoint[] = [];
  const cosr = Math.cos(rotation);
  const sinr = Math.sin(rotation);
  for (let i = 0; i < steps; i += 1) {
    const a = (TAU * i) / steps;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    out.push([cx + px * cosr - py * sinr, cy + px * sinr + py * cosr]);
  }
  return polyPoints(out);
}

/** Estrella o engranaje de `points` puntas centrado en (cx, cy). */
function burstPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  points: number,
  innerRatio: number,
  rotation = -Math.PI / 2,
): string {
  const out: PaintPoint[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const a = rotation + (Math.PI * i) / points;
    const k = i % 2 === 0 ? 1 : innerRatio;
    out.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return polyPoints(out);
}

/** Banda ondulada: seno en el borde superior y en el inferior. */
function waveBandPoints(
  w: number,
  _h: number,
  inset: number,
  y0: number,
  thickness: number,
  amp: number,
  waves: number,
  phase: number,
): string {
  const x0 = inset;
  const x1 = w - inset;
  const steps = 36;
  const top: PaintPoint[] = [];
  const bottom: PaintPoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const dy = Math.sin(t * TAU * waves + phase) * amp;
    top.push([x, y0 + dy]);
    bottom.push([x, y0 + thickness + dy]);
  }
  return polyPoints([...top, ...bottom.reverse()]);
}

/** Flecha de bloque en las cuatro direcciones. */
function blockArrowPoints(
  w: number,
  h: number,
  inset: number,
  dir: "right" | "left" | "up" | "down",
): string {
  const horizontal = dir === "right" || dir === "left";
  const length = horizontal ? w : h;
  const thickness = horizontal ? h : w;
  const mid = thickness / 2;
  const tail = Math.max(3, thickness * 0.26);
  const head = Math.min(length * 0.46, thickness * 0.88);
  const base: PaintPoint[] = [
    [inset, mid - tail],
    [length - inset - head, mid - tail],
    [length - inset - head, inset],
    [length - inset, mid],
    [length - inset - head, thickness - inset],
    [length - inset - head, mid + tail],
    [inset, mid + tail],
  ];
  return polyPoints(base.map(([u, v]) => {
    if (dir === "right") return [u, v] as const;
    if (dir === "left") return [length - u, v] as const;
    if (dir === "down") return [v, u] as const;
    return [v, length - u] as const;
  }));
}

/** Flecha doble horizontal (punta en los dos extremos). */
function doubleArrowPoints(w: number, h: number, inset: number): string {
  const mid = h / 2;
  const tail = Math.max(3, h * 0.26);
  const head = Math.min(w * 0.3, h * 0.8);
  return polyPoints([
    [inset, mid],
    [inset + head, inset],
    [inset + head, mid - tail],
    [w - inset - head, mid - tail],
    [w - inset - head, inset],
    [w - inset, mid],
    [w - inset - head, h - inset],
    [w - inset - head, mid + tail],
    [inset + head, mid + tail],
    [inset + head, h - inset],
  ]);
}

/** Flecha cuádruple simétrica. */
function quadArrowPoints(w: number, h: number, inset: number): string {
  const cx = w / 2;
  const cy = h / 2;
  const size = Math.min(w, h);
  const t = size * 0.16;
  const head = size * 0.24;
  return polyPoints([
    [cx, inset],
    [cx + t, inset + head],
    [cx + t, cy - t],
    [w - inset - head, cy - t],
    [w - inset, cy],
    [w - inset - head, cy + t],
    [cx + t, cy + t],
    [cx + t, h - inset - head],
    [cx, h - inset],
    [cx - t, h - inset - head],
    [cx - t, cy + t],
    [inset + head, cy + t],
    [inset, cy],
    [inset + head, cy - t],
    [cx - t, cy - t],
    [cx - t, inset + head],
  ]);
}

/** Flecha en codo: banda horizontal que sube con punta arriba. */
function bentArrowPoints(w: number, h: number, inset: number): string {
  const size = Math.min(w, h);
  const t = size * 0.24;
  const head = Math.min(h * 0.26, t * 1.8);
  const hw = t * 0.9;
  const xR = w - inset - hw;
  const xL = xR - t;
  const yBase = inset + head;
  const yShaft = h - inset - t;
  const yBottom = h - inset;
  const cx = (xL + xR) / 2;
  return polyPoints([
    [inset, yBottom],
    [inset, yShaft],
    [xL, yShaft],
    [xL, yBase],
    [xL - hw, yBase],
    [cx, inset],
    [xR + hw, yBase],
    [xR, yBase],
    [xR, yBottom],
  ]);
}

/** Flecha en U con punta arriba. */
function uArrowPoints(w: number, h: number, inset: number): string {
  const size = Math.min(w, h);
  const t = size * 0.22;
  const head = Math.min(h * 0.24, t * 1.7);
  const headHalf = t * 1.3;
  const x1 = inset;
  const x2 = inset + t;
  const x4 = w - inset - headHalf + t / 2;
  const x3 = x4 - t;
  const yTop = inset;
  const yHead = inset + head;
  const yInner = h - inset - t;
  const yBottom = h - inset;
  const xm = (x3 + x4) / 2;
  return polyPoints([
    [x1, yTop],
    [x2, yTop],
    [x2, yInner],
    [x3, yInner],
    [x3, yHead],
    [xm - headHalf, yHead],
    [xm, yTop],
    [xm + headHalf, yHead],
    [x4, yHead],
    [x4, yBottom],
    [x1, yBottom],
  ]);
}

/** Lista ordenada de primitivas: exactamente la geometría de `ShapeVector`
 * (la del editor), sin depender de React ni del DOM. Las formas planas
 * añaden al final su `properties.text` explícito, centrado y ajustado; los
 * botones y las píldoras conservan su etiqueta histórica. */
export function shapeDrawsOf(spec: ShapeDrawSpec): ShapePaint[] {
  const draws = shapeBodyDrawsOf(spec);
  const width = Math.max(1, spec.w);
  const height = Math.max(1, spec.h);
  const ts = spec.textStyle;
  let fit = shapeUsesNameLabel(spec.shape) ? null : shapeTextFitOf(width, height, spec.text);
  if (fit && ts && ts.fontSize) {
    /* Tamaño fijado por el autor: se recorta por caracteres al mismo criterio,
     * pero nunca se reduce por la caja (lo pidió el autor). */
    const room = Math.max(4, width - 10);
    const maxChars = Math.max(1, Math.floor(room / (ts.fontSize * SHAPE_TEXT_EM)));
    const raw = fit.text;
    fit = {
      text: raw.length <= maxChars ? raw : maxChars <= 1 ? "…" : `${raw.slice(0, maxChars - 1).trimEnd()}…`,
      fontSize: ts.fontSize,
    };
  }
  if (fit) {
    const align = ts && ts.align ? ts.align : "center";
    const x = align === "left" ? 7 : align === "right" ? width - 7 : width / 2;
    draws.push({
      kind: "text",
      x,
      y: height / 2,
      text: fit.text,
      fontSize: fit.fontSize,
      fill: ts && ts.color ? ts.color : shapeTextColorOf(spec.fill, spec.stroke),
      opacity: 0.95,
      ...(align !== "center" ? { anchor: align === "left" ? "start" : "end" } : {}),
      ...(ts && ts.bold ? { bold: true } : {}),
      ...(ts && ts.italic ? { italic: true } : {}),
      ...(ts && ts.underline ? { underline: true } : {}),
      ...(ts && ts.fontFamily ? { fontFamily: ts.fontFamily } : {}),
    });
  }
  if (!spec.flipX && !spec.flipY) return draws;
  return draws.map((draw) => draw.kind === "text"
    ? { ...draw, ...(spec.flipX ? { flipX: true } : {}), ...(spec.flipY ? { flipY: true } : {}) }
    : draw);
}

function shapeBodyDrawsOf(spec: ShapeDrawSpec): ShapePaint[] {
  const width = Math.max(1, spec.w);
  const height = Math.max(1, spec.h);
  const sw = Math.max(0.5, spec.strokeWidth);
  const inset = sw / 2 + 1;
  const rx = clamp(spec.radius, 0, Math.min(width, height) / 2);
  const opacity = clamp(spec.opacity, 0, 1);
  const common = {
    fill: spec.fill,
    stroke: spec.stroke,
    strokeWidth: sw,
    fillOpacity: spec.fillOpacity != null ? clamp(spec.fillOpacity, 0, 1) : opacity,
    strokeOpacity: clamp(opacity + 0.25, 0, 1),
  };
  const dashed = spec.dash ? "6 5" : undefined;
  const label = spec.text ?? "";
  const fontSize = clamp(Math.min(height * 0.34, width * 0.14), 7, 26);

  /* Atajos para las formas ilustradas: cuerpo principal con `common` y
   * detalles derivados de fill/stroke (sin colores fijos salvo la tinta de
   * ojos/pupilas, neutra y legible sobre cualquier tema). */
  const ink = "#0b1220";
  const X0 = inset;
  const Y0 = inset;
  const CW = Math.max(1, width - inset * 2);
  const CH = Math.max(1, height - inset * 2);
  const hiO = clamp(opacity * 0.55, 0, 1);
  const midO = clamp(opacity * 0.78, 0, 1);
  const loO = clamp(opacity * 0.28, 0, 1);
  const poly = (points: string, extra: Partial<ShapePaintPolygon> = {}): ShapePaintPolygon => ({
    kind: "polygon", points, ...common, lineJoin: "round", ...extra,
  });
  const ell = (cx: number, cy: number, rxE: number, ryE: number, extra: Partial<ShapePaintEllipse> = {}): ShapePaintEllipse => ({
    kind: "ellipse", cx, cy, rx: Math.max(0.1, rxE), ry: Math.max(0.1, ryE), ...common, ...extra,
  });
  const box = (x: number, y: number, wB: number, hB: number, extra: Partial<ShapePaintRect> = {}): ShapePaintRect => ({
    kind: "rect", x, y, w: Math.max(0.1, wB), h: Math.max(0.1, hB), ...common, ...extra,
  });
  const strokeLine = (x1: number, y1: number, x2: number, y2: number, extra: Partial<ShapePaintLine> = {}): ShapePaintLine => ({
    kind: "line", x1, y1, x2, y2, stroke: spec.stroke, strokeWidth: sw, opacity, lineCap: "round", ...extra,
  });
  const dot = (cx: number, cy: number, r: number, extra: Partial<ShapePaintCircle> = {}): ShapePaintCircle => ({
    kind: "circle", cx, cy, r: Math.max(0.1, r), fill: spec.stroke, opacity: clamp(opacity * 0.95, 0, 1), ...extra,
  });
  const pupil = (cx: number, cy: number, r: number, extra: Partial<ShapePaintCircle> = {}): ShapePaintCircle => ({
    kind: "circle", cx, cy, r: Math.max(0.1, r), fill: ink, opacity: clamp(opacity * 0.92, 0, 1), ...extra,
  });

  switch (spec.shape) {
    case "custom-polygon": {
      const points = spec.points ?? [];
      if (points.length < 3) return [];
      return [{
        kind: "polygon",
        points: polyPoints(points.map((point) => [point.x * width, point.y * height] as const)),
        ...common,
      }];
    }

    case "rect":
      return [{ kind: "rect", x: inset, y: inset, w: width - inset * 2, h: height - inset * 2, ...common }];

    case "rounded":
      return [{
        kind: "rect",
        x: inset,
        y: inset,
        w: width - inset * 2,
        h: height - inset * 2,
        rx: Math.max(2, rx),
        ...common,
      }];

    case "ellipse":
      return [{
        kind: "ellipse",
        cx: width / 2,
        cy: height / 2,
        rx: Math.max(1, width / 2 - inset),
        ry: Math.max(1, height / 2 - inset),
        ...common,
      }];

    case "triangle":
      return [{
        kind: "polygon",
        points: `${width / 2},${inset} ${width - inset},${height - inset} ${inset},${height - inset}`,
        ...common,
      }];

    case "diamond":
      return [{
        kind: "polygon",
        points: `${width / 2},${inset} ${width - inset},${height / 2} ${width / 2},${height - inset} ${inset},${height / 2}`,
        ...common,
      }];

    case "star":
      return [{ kind: "polygon", points: starPointsClassic(width, height, inset), ...common }];

    case "line":
      return [
        {
          kind: "line",
          x1: inset,
          y1: height / 2,
          x2: width - inset,
          y2: height / 2,
          stroke: spec.stroke,
          strokeWidth: sw,
          ...(dashed ? { dash: dashed } : {}),
          opacity: Math.max(opacity, 0.5),
          lineCap: "round",
        },
        {
          kind: "circle",
          cx: inset,
          cy: height / 2,
          r: Math.max(2, sw * 1.4),
          fill: spec.fill,
          stroke: spec.stroke,
          strokeWidth: 1,
        },
        {
          kind: "circle",
          cx: width - inset,
          cy: height / 2,
          r: Math.max(2, sw * 1.4),
          fill: spec.fill,
          stroke: spec.stroke,
          strokeWidth: 1,
        },
      ];

    case "arrow": {
      const mid = height / 2;
      const tail = height * 0.24;
      const head = Math.min(width * 0.38, height);
      return [{
        kind: "polygon",
        points: `${inset},${mid - tail} ${width - inset - head},${mid - tail} ${width - inset - head},${inset} ${width - inset},${mid} ${width - inset - head},${height - inset} ${width - inset - head},${mid + tail} ${inset},${mid + tail}`,
        ...common,
      }];
    }

    case "slab":
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: height - inset * 2,
          rx: Math.max(2, rx),
          ...common,
        },
        {
          kind: "line",
          x1: inset + 6,
          y1: height * 0.32,
          x2: width - inset - 6,
          y2: height * 0.32,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.6),
          dash: "6 4",
          opacity: 0.9,
        },
      ];

    case "spike":
      return [
        {
          kind: "polygon",
          points: `${inset},${height - inset} ${width * 0.3},${height * 0.34} ${width * 0.5},${height - inset} ${width * 0.7},${height * 0.2} ${width - inset},${height - inset}`,
          fill: spec.fill,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
          lineJoin: "round",
        },
        {
          kind: "line",
          x1: inset,
          y1: height - inset,
          x2: width - inset,
          y2: height - inset,
          stroke: spec.stroke,
          strokeWidth: sw,
          lineCap: "round",
        },
      ];

    case "zone":
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: height - inset * 2,
          rx: Math.max(2, rx),
          fill: spec.fill,
          fillOpacity: opacity * 0.35,
          stroke: spec.stroke,
          strokeWidth: sw,
          strokeOpacity: Math.max(0.55, opacity),
          dash: "8 5",
        },
        ...([[inset, inset], [width - inset, inset], [inset, height - inset], [width - inset, height - inset]] as const).map(
          ([x, y]): ShapePaintCircle => ({
            kind: "circle",
            cx: x,
            cy: y,
            r: Math.max(2.5, sw),
            fill: spec.stroke,
            opacity: 0.9,
          }),
        ),
      ];

    case "camera":
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: height - inset * 2,
          rx: Math.max(2, rx),
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: sw,
          strokeOpacity: Math.max(0.55, opacity),
          dash: "10 6",
        },
        {
          kind: "circle",
          cx: width / 2,
          cy: height / 2,
          r: Math.min(width, height) / 7,
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: sw,
        },
        {
          kind: "circle",
          cx: width / 2,
          cy: height / 2,
          r: Math.max(2, sw),
          fill: spec.fill,
          stroke: spec.stroke,
        },
        { kind: "line", x1: width / 2, y1: inset, x2: width / 2, y2: height * 0.22, stroke: spec.stroke, strokeWidth: sw },
        { kind: "line", x1: width / 2, y1: height * 0.78, x2: width / 2, y2: height - inset, stroke: spec.stroke, strokeWidth: sw },
        { kind: "line", x1: inset, y1: height / 2, x2: width * 0.22, y2: height / 2, stroke: spec.stroke, strokeWidth: sw },
        { kind: "line", x1: width * 0.78, y1: height / 2, x2: width - inset, y2: height / 2, stroke: spec.stroke, strokeWidth: sw },
      ];

    case "panel":
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: height - inset * 2,
          rx: Math.max(3, rx),
          ...common,
        },
        {
          kind: "rect",
          x: inset + 1,
          y: inset + 1,
          w: width - inset * 2 - 2,
          h: Math.max(10, height * 0.18),
          rx: Math.max(2, rx - 2),
          fill: spec.stroke,
          fillOpacity: 0.9,
        },
        {
          kind: "line",
          x1: inset + 10,
          y1: height * 0.46,
          x2: width - inset - 10,
          y2: height * 0.46,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.65),
          opacity: 0.85,
        },
        {
          kind: "line",
          x1: inset + 10,
          y1: height * 0.66,
          x2: width - inset - Math.max(10, width * 0.25),
          y2: height * 0.66,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.65),
          opacity: 0.6,
        },
      ];

    case "rect-snip": {
      const snip = Math.min(width * 0.22, height * 0.3);
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset],
          [width - inset - snip, inset],
          [width - inset, inset + snip],
          [width - inset, height - inset],
          [inset, height - inset],
        ]),
        ...common,
      }];
    }

    case "rect-round-one": {
      const rr = clamp(
        spec.radius > 0 ? spec.radius : Math.min(width, height) * 0.24,
        2,
        Math.min(width, height) / 3,
      );
      const cxr = width - inset - rr;
      const cyr = inset + rr;
      const arc = sampleArc(cxr, cyr, rr, rr, -Math.PI / 2, 0, 12);
      return [{
        kind: "polygon",
        points: polyPoints([[inset, inset], ...arc, [width - inset, height - inset], [inset, height - inset]]),
        ...common,
        lineJoin: "round",
      }];
    }

    case "rect-frame": {
      const inner = Math.max(4, Math.min(width, height) * 0.16);
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: height - inset * 2,
          rx: Math.max(2, rx),
          ...common,
        },
        {
          kind: "rect",
          x: inset + inner,
          y: inset + inner,
          w: Math.max(2, width - inset * 2 - inner * 2),
          h: Math.max(2, height - inset * 2 - inner * 2),
          rx: Math.max(0, rx - inner * 0.4),
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: sw,
          strokeOpacity: clamp(opacity + 0.25, 0, 1),
        },
      ];
    }

    case "rect-plaque": {
      const bulge = Math.min(width * 0.1, height * 0.24);
      const x0 = inset + bulge;
      const x1 = width - inset - bulge;
      const y0 = inset;
      const y1 = height - inset;
      const right = sampleQuad([x1, y0], [x1 + bulge * 2, height / 2], [x1, y1], 14);
      const left = sampleQuad([x0, y1], [x0 - bulge * 2, height / 2], [x0, y0], 14);
      return [{
        kind: "polygon",
        points: polyPoints([[x0, y0], ...right, ...left]),
        ...common,
        lineJoin: "round",
      }];
    }

    case "rect-tag": {
      const tip = Math.min(width * 0.3, height * 0.52);
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset],
          [width - inset - tip, inset],
          [width - inset, height / 2],
          [width - inset - tip, height - inset],
          [inset, height - inset],
        ]),
        ...common,
      }];
    }

    case "pentagon":
      return [{ kind: "polygon", points: regularPolyPoints(width, height, inset, 5, -Math.PI / 2), ...common }];

    case "hexagon":
      return [{ kind: "polygon", points: regularPolyPoints(width, height, inset, 6, 0), ...common }];

    case "heptagon":
      return [{ kind: "polygon", points: regularPolyPoints(width, height, inset, 7, -Math.PI / 2), ...common }];

    case "octagon":
      return [{ kind: "polygon", points: regularPolyPoints(width, height, inset, 8, 0), ...common }];

    case "decagon":
      return [{ kind: "polygon", points: regularPolyPoints(width, height, inset, 10, 0), ...common }];

    case "triangle-right":
      return [{
        kind: "polygon",
        points: polyPoints([[inset, inset], [inset, height - inset], [width - inset, height - inset]]),
        ...common,
      }];

    case "parallelogram": {
      const skew = Math.min(width * 0.24, height * 0.55);
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset + skew, inset],
          [width - inset, inset],
          [width - inset - skew, height - inset],
          [inset, height - inset],
        ]),
        ...common,
      }];
    }

    case "trapezoid":
      return [{
        kind: "polygon",
        points: polyPoints([
          [width * 0.24, inset],
          [width * 0.76, inset],
          [width - inset, height - inset],
          [inset, height - inset],
        ]),
        ...common,
      }];

    case "cross": {
      const t = Math.min(width, height) * 0.36;
      const x1 = width / 2 - t / 2;
      const x2 = width / 2 + t / 2;
      const y1 = height / 2 - t / 2;
      const y2 = height / 2 + t / 2;
      return [{
        kind: "polygon",
        points: polyPoints([
          [x1, inset], [x2, inset], [x2, y1], [width - inset, y1],
          [width - inset, y2], [x2, y2], [x2, height - inset], [x1, height - inset],
          [x1, y2], [inset, y2], [inset, y1], [x1, y1],
        ]),
        ...common,
      }];
    }

    case "moon":
      return [
        { kind: "polygon", points: moonShapePoints(width, height, inset), ...common, lineJoin: "round" },
        ell(width * 0.42, height * 0.32, width * 0.07, height * 0.055, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(width * 0.31, height * 0.56, width * 0.05, height * 0.04, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.6, 0, 1), strokeWidth: 0 }),
        dot(width * 0.76, height * 0.36, Math.min(width, height) * 0.028, { opacity: clamp(opacity * 0.85, 0, 1) }),
      ];

    case "heart":
      return [
        { kind: "polygon", points: heartShapePoints(width, height, inset), ...common, lineJoin: "round" },
        ell(width * 0.33, height * 0.3, width * 0.085, height * 0.06, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(width * 0.27, height * 0.4, width * 0.028, height * 0.024, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(width * 0.52, height * 0.8, width * 0.14, height * 0.045, { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
      ];

    case "cloud":
      return [
        { kind: "polygon", points: cloudShapePoints(width, height, inset), ...common, lineJoin: "round" },
        ell(width * 0.42, height * 0.5, width * 0.11, height * 0.11, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(width * 0.64, height * 0.55, width * 0.07, height * 0.07, { fill: spec.stroke, fillOpacity: clamp(hiO * 0.8, 0, 1), strokeWidth: 0 }),
        ell(width * 0.5, height * 0.86, width * 0.32, height * 0.04, { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
      ];

    case "bolt": {
      const x0 = inset;
      const y0 = inset;
      const bw = width - inset * 2;
      const bh = height - inset * 2;
      const cxB = x0 + bw * 0.5;
      const cyB = y0 + bh * 0.5;
      const boltRaw: PaintPoint[] = [
        [x0 + bw * 0.56, y0],
        [x0 + bw * 0.16, y0 + bh * 0.56],
        [x0 + bw * 0.44, y0 + bh * 0.56],
        [x0 + bw * 0.34, y0 + bh],
        [x0 + bw * 0.86, y0 + bh * 0.42],
        [x0 + bw * 0.56, y0 + bh * 0.42],
      ];
      const scaled = (k: number): string =>
        polyPoints(boltRaw.map(([px, py]) => [cxB + (px - cxB) * k, cyB + (py - cyB) * k] as PaintPoint));
      return [
        { kind: "polygon", points: polyPoints(boltRaw), ...common },
        {
          kind: "polygon",
          points: scaled(0.62),
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: Math.max(0.5, sw * 0.6),
          strokeOpacity: clamp(opacity * 0.5, 0, 1),
          fillOpacity: 0,
        },
        poly(
          polyPoints([
            [x0 + bw * 0.5, y0 + bh * 0.1],
            [x0 + bw * 0.25, y0 + bh * 0.5],
            [x0 + bw * 0.37, y0 + bh * 0.5],
            [x0 + bw * 0.47, y0 + bh * 0.24],
          ]),
          { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 },
        ),
      ];
    }

    case "teardrop": {
      const cx = width / 2;
      const cy = inset + (height - inset * 2) * 0.6;
      const r = Math.max(4, Math.min((width - inset * 2) / 2, (height - inset * 2) * 0.38));
      const arc = sampleArc(cx, cy, r, r, -Math.PI * 0.32, Math.PI * 1.32, 28);
      return [
        {
          kind: "polygon",
          points: polyPoints([[cx, inset], ...arc]),
          ...common,
          lineJoin: "round",
        },
        ell(cx - r * 0.38, cy - r * 0.16, r * 0.18, r * 0.3, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(cx - r * 0.05, cy + r * 0.48, r * 0.42, r * 0.12, { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
      ];
    }

    case "half-frame": {
      const xm = width * 0.54;
      const ym = height * 0.54;
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset],
          [width - inset, inset],
          [width - inset, ym],
          [xm, ym],
          [xm, height - inset],
          [inset, height - inset],
        ]),
        ...common,
      }];
    }

    case "shape-l": {
      const t = Math.min(width, height) * 0.38;
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset],
          [inset + t, inset],
          [inset + t, height - inset - t],
          [width - inset, height - inset - t],
          [width - inset, height - inset],
          [inset, height - inset],
        ]),
        ...common,
      }];
    }

    case "cube": {
      const d = Math.min(width, height) * 0.26;
      const x0 = inset;
      const y0 = inset;
      const x1 = width - inset;
      const y1 = height - inset;
      return [
        {
          kind: "polygon",
          points: polyPoints([[x0, y0 + d], [x0 + d, y0], [x1, y0], [x1 - d, y0 + d]]),
          fill: spec.stroke,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
        },
        {
          kind: "polygon",
          points: polyPoints([[x1 - d, y0 + d], [x1, y0], [x1, y1 - d], [x1 - d, y1]]),
          fill: spec.fill,
          fillOpacity: clamp(opacity * 0.65, 0, 1),
          stroke: spec.stroke,
          strokeWidth: sw,
        },
        {
          kind: "polygon",
          points: polyPoints([[x0, y0 + d], [x1 - d, y0 + d], [x1 - d, y1], [x0, y1]]),
          ...common,
        },
        poly(
          polyPoints([
            [x0 + d * 0.55, y0 + d * 0.55],
            [x0 + d * 1.1, y0 + d * 0.22],
            [x1 - d * 0.75, y0 + d * 0.22],
            [x1 - d * 1.25, y0 + d * 0.55],
          ]),
          { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 },
        ),
        strokeLine(
          x0 + (x1 - x0) * 0.2,
          y0 + d + (y1 - y0 - d) * 0.22,
          x0 + (x1 - x0) * 0.3,
          y0 + d + (y1 - y0 - d) * 0.5,
          { strokeWidth: Math.max(1, sw * 1.2), opacity: clamp(opacity * 0.5, 0, 1) },
        ),
      ];
    }

    case "cylinder": {
      const cx = width / 2;
      const rxC = Math.max(4, width / 2 - inset);
      const ryC = Math.max(4, Math.min((height - inset * 2) * 0.16, rxC * 0.55));
      const topCy = inset + ryC;
      const bottomCy = height - inset - ryC;
      return [
        { kind: "ellipse", cx, cy: bottomCy, rx: rxC, ry: ryC, ...common },
        {
          kind: "polygon",
          points: polyPoints([
            [cx - rxC, topCy], [cx + rxC, topCy], [cx + rxC, bottomCy], [cx - rxC, bottomCy],
          ]),
          fill: spec.fill,
          fillOpacity: opacity,
        },
        box(cx - rxC * 0.62, topCy, rxC * 0.26, Math.max(1, bottomCy - topCy), {
          rx: rxC * 0.13,
          fill: spec.stroke,
          fillOpacity: clamp(hiO * 0.85, 0, 1),
          strokeWidth: 0,
        }),
        { kind: "line", x1: cx - rxC, y1: topCy, x2: cx - rxC, y2: bottomCy, stroke: spec.stroke, strokeWidth: sw },
        { kind: "line", x1: cx + rxC, y1: topCy, x2: cx + rxC, y2: bottomCy, stroke: spec.stroke, strokeWidth: sw },
        { kind: "ellipse", cx, cy: topCy, rx: rxC, ry: ryC, ...common },
        ell(cx, topCy, rxC * 0.72, Math.max(1, ryC * 0.62), {
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: Math.max(0.5, sw * 0.6),
          strokeOpacity: clamp(opacity * 0.55, 0, 1),
          fillOpacity: 0,
        }),
      ];
    }

    case "can": {
      const cx = width / 2;
      const rxC = Math.max(4, width * 0.42);
      const ryC = Math.max(3, Math.min((height - inset * 2) * 0.1, rxC * 0.4));
      const topCy = inset + ryC * 1.6;
      const bottomCy = height - inset - ryC;
      return [
        { kind: "ellipse", cx, cy: bottomCy, rx: rxC, ry: ryC, ...common },
        {
          kind: "polygon",
          points: polyPoints([
            [cx - rxC, topCy], [cx + rxC, topCy], [cx + rxC, bottomCy], [cx - rxC, bottomCy],
          ]),
          fill: spec.fill,
          fillOpacity: opacity,
        },
        { kind: "line", x1: cx - rxC, y1: topCy, x2: cx - rxC, y2: bottomCy, stroke: spec.stroke, strokeWidth: sw },
        { kind: "line", x1: cx + rxC, y1: topCy, x2: cx + rxC, y2: bottomCy, stroke: spec.stroke, strokeWidth: sw },
        { kind: "ellipse", cx, cy: topCy, rx: rxC, ry: ryC, ...common },
        {
          kind: "ellipse",
          cx,
          cy: topCy,
          rx: rxC * 0.7,
          ry: Math.max(1, ryC * 0.68),
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: Math.max(0.5, sw * 0.7),
          strokeOpacity: Math.max(0.5, opacity * 0.8),
        },
      ];
    }

    case "donut": {
      const cx = width / 2;
      const cy = height / 2;
      const outer = Math.max(6, Math.min(width, height) / 2 - inset);
      const band = Math.max(4, outer * 0.42);
      const mid = Math.max(2, outer - band / 2);
      return [
        {
          kind: "ellipse",
          cx,
          cy,
          rx: mid,
          ry: mid,
          fill: "none",
          stroke: spec.fill,
          strokeWidth: band,
          strokeOpacity: opacity,
        },
        {
          kind: "ellipse",
          cx,
          cy,
          rx: outer,
          ry: outer,
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: sw,
          strokeOpacity: opacity,
        },
        {
          kind: "ellipse",
          cx,
          cy,
          rx: Math.max(1, outer - band),
          ry: Math.max(1, outer - band),
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: Math.max(0.5, sw * 0.7),
          strokeOpacity: opacity,
        },
      ];
    }

    case "arc": {
      const rOut = Math.max(8, Math.min(width / 2 - inset, height - inset * 2));
      const band = Math.max(3, Math.min(rOut * 0.42, height * 0.3));
      return [{
        kind: "polygon",
        points: arcBandPoints(width / 2, height - inset, rOut, Math.max(1, rOut - band), Math.PI, Math.PI * 2, 30),
        ...common,
        lineJoin: "round",
      }];
    }

    case "pie": {
      const cx = width / 2;
      const cy = height / 2;
      const r = Math.max(6, Math.min(width, height) / 2 - inset);
      const arc = sampleArc(cx, cy, r, r, -Math.PI / 2, Math.PI, 30);
      return [{
        kind: "polygon",
        points: polyPoints([[cx, cy], ...arc]),
        ...common,
        lineJoin: "round",
      }];
    }

    case "cone": {
      const cx = width / 2;
      const rxC = Math.max(4, width / 2 - inset);
      const ryC = Math.max(4, Math.min(height * 0.16, rxC * 0.5));
      const baseCy = height - inset - ryC;
      return [
        { kind: "ellipse", cx, cy: baseCy, rx: rxC, ry: ryC, ...common },
        {
          kind: "polygon",
          points: polyPoints([[cx, inset], [cx + rxC, baseCy], [cx - rxC, baseCy]]),
          fill: spec.fill,
          fillOpacity: opacity,
        },
        { kind: "line", x1: cx, y1: inset, x2: cx - rxC, y2: baseCy, stroke: spec.stroke, strokeWidth: sw, lineCap: "round" },
        { kind: "line", x1: cx, y1: inset, x2: cx + rxC, y2: baseCy, stroke: spec.stroke, strokeWidth: sw, lineCap: "round" },
        poly(
          polyPoints([
            [cx, inset + (baseCy - inset) * 0.14],
            [cx - rxC * 0.44, baseCy],
            [cx - rxC * 0.16, baseCy],
          ]),
          { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 },
        ),
        ell(cx, baseCy, rxC * 0.55, Math.max(1, ryC * 0.55), {
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: Math.max(0.5, sw * 0.6),
          strokeOpacity: clamp(opacity * 0.5, 0, 1),
          fillOpacity: 0,
        }),
      ];
    }

    case "arrow-left":
      return [{ kind: "polygon", points: blockArrowPoints(width, height, inset, "left"), ...common }];

    case "arrow-up":
      return [{ kind: "polygon", points: blockArrowPoints(width, height, inset, "up"), ...common }];

    case "arrow-down":
      return [{ kind: "polygon", points: blockArrowPoints(width, height, inset, "down"), ...common }];

    case "arrow-double":
      return [{ kind: "polygon", points: doubleArrowPoints(width, height, inset), ...common }];

    case "arrow-quad":
      return [{ kind: "polygon", points: quadArrowPoints(width, height, inset), ...common }];

    case "arrow-bent":
      return [{ kind: "polygon", points: bentArrowPoints(width, height, inset), ...common }];

    case "arrow-curved": {
      const headLen = Math.min(width * 0.3, height * 0.2);
      const t = Math.max(6, Math.min(width, height) * 0.2);
      const cx = width - inset - headLen;
      const cy = height - inset;
      const rOut = Math.max(t + 4, Math.min(height - inset * 2, width - inset * 2 - headLen) * 0.94);
      const rIn = Math.max(2, rOut - t);
      const midY = cy - (rOut + rIn) / 2;
      const barb = t * 0.55;
      const baseX = cx - t * 0.2;
      return [
        {
          kind: "polygon",
          points: arcBandPoints(cx, cy, rOut, rIn, Math.PI, Math.PI * 1.5, 22),
          ...common,
          lineJoin: "round",
        },
        {
          kind: "polygon",
          points: polyPoints([
            [baseX, cy - rOut - barb],
            [cx + headLen, midY],
            [baseX, cy - rIn + barb],
          ]),
          ...common,
          lineJoin: "round",
        },
      ];
    }

    case "arrow-u":
      return [{ kind: "polygon", points: uArrowPoints(width, height, inset), ...common }];

    case "arrow-chevron": {
      const notch = Math.min(width * 0.24, height * 0.6);
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset],
          [width - inset - notch, inset],
          [width - inset, height / 2],
          [width - inset - notch, height - inset],
          [inset, height - inset],
          [inset + notch, height / 2],
        ]),
        ...common,
      }];
    }

    case "arrow-pentagon":
      return [{
        kind: "polygon",
        points: polyPoints([
          [width / 2, inset],
          [width - inset, height * 0.42],
          [width - inset, height - inset],
          [inset, height - inset],
          [inset, height * 0.42],
        ]),
        ...common,
      }];

    case "arrow-notched": {
      const mid = height / 2;
      const tail = Math.max(3, height * 0.26);
      const notch = Math.min(width * 0.2, width * 0.4);
      const head = Math.min(width * 0.42, height * 0.85);
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, mid - tail],
          [inset + notch, mid],
          [inset, mid + tail],
          [width - inset - head, mid + tail],
          [width - inset - head, height - inset],
          [width - inset, mid],
          [width - inset - head, inset],
          [width - inset - head, mid - tail],
        ]),
        ...common,
      }];
    }

    case "arrow-strip": {
      const mid = height / 2;
      const tail = Math.max(3, height * 0.26);
      const stripe = Math.max(2, sw * 1.8);
      return [
        { kind: "polygon", points: blockArrowPoints(width, height, inset, "right"), ...common },
        {
          kind: "line",
          x1: width * 0.16,
          y1: mid - tail,
          x2: width * 0.16,
          y2: mid + tail,
          stroke: spec.stroke,
          strokeWidth: stripe,
          lineCap: "round",
          opacity: Math.max(0.7, opacity),
        },
        {
          kind: "line",
          x1: width * 0.26,
          y1: mid - tail,
          x2: width * 0.26,
          y2: mid + tail,
          stroke: spec.stroke,
          strokeWidth: stripe,
          lineCap: "round",
          opacity: Math.max(0.7, opacity),
        },
      ];
    }

    case "arrow-circular": {
      const size = Math.min(width, height);
      const headLen = size * 0.17;
      const t = Math.max(5, size * 0.15);
      const cx = width / 2;
      const cy = height / 2;
      const rOut = Math.max(t + 4, size / 2 - inset - headLen);
      const rIn = Math.max(2, rOut - t);
      const a0 = -Math.PI * 0.3;
      const a1 = a0 + Math.PI * 1.6;
      const dir: PaintPoint = [Math.cos(a1), Math.sin(a1)];
      const tang: PaintPoint = [-Math.sin(a1), Math.cos(a1)];
      const rMid = (rOut + rIn) / 2;
      const barb = t * 0.9;
      const outer: PaintPoint = [cx + dir[0] * rOut, cy + dir[1] * rOut];
      const inner: PaintPoint = [cx + dir[0] * rIn, cy + dir[1] * rIn];
      return [
        {
          kind: "polygon",
          points: arcBandPoints(cx, cy, rOut, rIn, a0, a1, 30),
          ...common,
          lineJoin: "round",
        },
        {
          kind: "polygon",
          points: polyPoints([
            [outer[0] - tang[0] * barb, outer[1] - tang[1] * barb],
            [cx + dir[0] * rMid + tang[0] * headLen, cy + dir[1] * rMid + tang[1] * headLen],
            [inner[0] - tang[0] * barb, inner[1] - tang[1] * barb],
          ]),
          ...common,
          lineJoin: "round",
        },
      ];
    }

    case "arrow-callout": {
      const yb = inset + (height - inset * 2) * 0.62;
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: yb - inset,
          rx: Math.max(2, rx),
          ...common,
        },
        {
          kind: "polygon",
          points: polyPoints([
            [width * 0.34, yb],
            [width * 0.18, height - inset],
            [width * 0.52, yb],
          ]),
          ...common,
        },
      ];
    }

    case "flow-document": {
      const yb = height - inset - (height - inset * 2) * 0.2;
      const amp = (height - inset * 2) * 0.1;
      const bottom: PaintPoint[] = [];
      const steps = 24;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        bottom.push([
          width - inset - (width - inset * 2) * t,
          yb + Math.sin(t * TAU) * amp,
        ]);
      }
      return [{
        kind: "polygon",
        points: polyPoints([[inset, inset], [width - inset, inset], ...bottom]),
        ...common,
        lineJoin: "round",
      }];
    }

    case "flow-stored": {
      const depth = (width - inset * 2) * 0.18;
      const xr = width - inset - depth;
      const arc = sampleArc(xr, height / 2, depth, height / 2 - inset, -Math.PI / 2, Math.PI / 2, 18);
      return [{
        kind: "polygon",
        points: polyPoints([[inset, inset], ...arc, [inset, height - inset]]),
        ...common,
        lineJoin: "round",
      }];
    }

    case "flow-storage": {
      const hh = height - inset * 2;
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: hh,
          rx: Math.max(6, rx),
          ...common,
        },
        {
          kind: "line",
          x1: inset + 8,
          y1: inset + hh * 0.34,
          x2: width - inset - 8,
          y2: inset + hh * 0.34,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.8),
          opacity: 0.8,
        },
        {
          kind: "line",
          x1: inset + 8,
          y1: inset + hh * 0.58,
          x2: width - inset - 8,
          y2: inset + hh * 0.58,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.8),
          opacity: 0.6,
        },
      ];
    }

    case "flow-manual-input":
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset + (height - inset * 2) * 0.28],
          [width - inset, inset],
          [width - inset, height - inset],
          [inset, height - inset],
        ]),
        ...common,
      }];

    case "flow-manual-op": {
      const insetX = (width - inset * 2) * 0.24;
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset],
          [width - inset, inset],
          [width - inset - insetX, height - inset],
          [inset + insetX, height - inset],
        ]),
        ...common,
      }];
    }

    case "flow-prep": {
      const gw = width - inset * 2;
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset + gw * 0.2, inset],
          [inset + gw * 0.8, inset],
          [width - inset, height / 2],
          [inset + gw * 0.8, height - inset],
          [inset + gw * 0.2, height - inset],
          [inset, height / 2],
        ]),
        ...common,
      }];
    }

    case "flow-predefined": {
      const gw = width - inset * 2;
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: gw,
          h: height - inset * 2,
          rx: Math.max(2, rx),
          ...common,
        },
        {
          kind: "line",
          x1: inset + gw * 0.15,
          y1: inset,
          x2: inset + gw * 0.15,
          y2: height - inset,
          stroke: spec.stroke,
          strokeWidth: sw,
          opacity: 0.9,
        },
        {
          kind: "line",
          x1: width - inset - gw * 0.15,
          y1: inset,
          x2: width - inset - gw * 0.15,
          y2: height - inset,
          stroke: spec.stroke,
          strokeWidth: sw,
          opacity: 0.9,
        },
      ];
    }

    case "flow-offpage":
      return [{
        kind: "polygon",
        points: polyPoints([
          [inset, inset],
          [width - inset, inset],
          [width - inset, height * 0.64],
          [width / 2, height - inset],
          [inset, height * 0.64],
        ]),
        ...common,
      }];

    case "flow-delay": {
      const xr = width * 0.42;
      const arc = sampleArc(xr, height / 2, width - inset - xr, height / 2 - inset, -Math.PI / 2, Math.PI / 2, 20);
      return [{
        kind: "polygon",
        points: polyPoints([[inset, inset], ...arc, [inset, height - inset]]),
        ...common,
        lineJoin: "round",
      }];
    }

    case "flow-display": {
      const gw = width - inset * 2;
      const xl = inset + gw * 0.16;
      const curve = sampleQuad([xl, height - inset], [inset + gw * 0.34, height / 2], [xl, inset], 18);
      return [{
        kind: "polygon",
        points: polyPoints([
          [xl, inset],
          [width - inset, inset],
          [width - inset, height - inset],
          [xl, height - inset],
          ...curve.slice(1),
        ]),
        ...common,
        lineJoin: "round",
      }];
    }

    case "flow-merge":
      return [{
        kind: "polygon",
        points: polyPoints([[inset, inset], [width - inset, inset], [width / 2, height - inset]]),
        ...common,
      }];

    case "flow-sort": {
      const diamond = polyPoints([
        [width / 2, inset],
        [width - inset, height / 2],
        [width / 2, height - inset],
        [inset, height / 2],
      ]);
      return [
        { kind: "polygon", points: diamond, ...common },
        {
          kind: "line",
          x1: inset + (width - inset * 2) * 0.08,
          y1: height / 2,
          x2: width - inset - (width - inset * 2) * 0.08,
          y2: height / 2,
          stroke: spec.stroke,
          strokeWidth: sw,
          opacity: 0.9,
        },
      ];
    }

    case "star-4":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 4, 0.4), ...common }];
    case "star-6":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 6, 0.52), ...common }];
    case "star-7":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 7, 0.5), ...common }];
    case "star-8":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 8, 0.58), ...common }];
    case "star-10":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 10, 0.6), ...common }];
    case "star-12":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 12, 0.64), ...common }];
    case "star-16":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 16, 0.7), ...common }];
    case "star-24":
      return [{ kind: "polygon", points: starShapePoints(width, height, inset, 24, 0.78), ...common }];

    case "ribbon": {
      const hh = height - inset * 2;
      const y0 = inset + hh * 0.06;
      const yb = inset + hh * 0.54;
      const notch = Math.min(width * 0.12, (yb - y0) * 0.9);
      const x0 = inset;
      const x1 = width - inset;
      const tailW = Math.min(width * 0.16, (x1 - x0) * 0.3);
      const tailBottom = height - inset;
      const tailDrop = tailBottom - (tailBottom - yb) * 0.32;
      const tailFill = {
        fill: spec.fill,
        fillOpacity: clamp(opacity * 0.72, 0, 1),
        stroke: spec.stroke,
        strokeWidth: sw,
      };
      return [
        {
          kind: "polygon",
          points: polyPoints([
            [x0, yb], [x0 + tailW, yb], [x0 + tailW * 0.85, tailBottom],
            [x0 + tailW * 0.45, tailDrop], [x0, tailBottom],
          ]),
          ...tailFill,
        },
        {
          kind: "polygon",
          points: polyPoints([
            [x1, yb], [x1 - tailW, yb], [x1 - tailW * 0.85, tailBottom],
            [x1 - tailW * 0.45, tailDrop], [x1, tailBottom],
          ]),
          ...tailFill,
        },
        {
          kind: "polygon",
          points: polyPoints([
            [x0, y0], [x1, y0], [x1 - notch, (y0 + yb) / 2],
            [x1, yb], [x0, yb], [x0 + notch, (y0 + yb) / 2],
          ]),
          ...common,
        },
      ];
    }

    case "ribbon-curved": {
      const gw = width - inset * 2;
      const hh = height - inset * 2;
      const yBase = inset + hh * 0.2;
      const sag = hh * 0.2;
      const t = Math.max(6, hh * 0.3);
      const steps = 30;
      const top: PaintPoint[] = [];
      const low: PaintPoint[] = [];
      for (let i = 0; i <= steps; i += 1) {
        const u = (i / steps) * 2 - 1;
        const x = inset + (gw * i) / steps;
        const y = yBase + sag * (1 - u * u);
        top.push([x, y - t / 2]);
        low.push([x, y + t / 2]);
      }
      const tailStart = yBase + t / 2 - 1;
      const tailDrop = hh * 0.3;
      const tailFill = {
        fill: spec.fill,
        fillOpacity: clamp(opacity * 0.72, 0, 1),
        stroke: spec.stroke,
        strokeWidth: sw,
      };
      return [
        {
          kind: "polygon",
          points: polyPoints([
            [inset + gw * 0.01, tailStart], [inset + gw * 0.18, tailStart],
            [inset + gw * 0.16, tailStart + tailDrop], [inset + gw * 0.095, tailStart + tailDrop * 0.55],
            [inset + gw * 0.03, tailStart + tailDrop],
          ]),
          ...tailFill,
        },
        {
          kind: "polygon",
          points: polyPoints([
            [width - inset - gw * 0.01, tailStart], [width - inset - gw * 0.18, tailStart],
            [width - inset - gw * 0.16, tailStart + tailDrop], [width - inset - gw * 0.095, tailStart + tailDrop * 0.55],
            [width - inset - gw * 0.03, tailStart + tailDrop],
          ]),
          ...tailFill,
        },
        {
          kind: "polygon",
          points: polyPoints([...top, ...low.reverse()]),
          ...common,
          lineJoin: "round",
        },
      ];
    }

    case "wave": {
      const hh = height - inset * 2;
      return [{
        kind: "polygon",
        points: waveBandPoints(width, height, inset, inset + hh * 0.16, hh * 0.4, hh * 0.1, 1.5, 0),
        ...common,
        lineJoin: "round",
      }];
    }

    case "wave-double": {
      const hh = height - inset * 2;
      return [
        {
          kind: "polygon",
          points: waveBandPoints(width, height, inset, inset + hh * 0.08, hh * 0.28, hh * 0.09, 1.5, 0),
          ...common,
          lineJoin: "round",
        },
        {
          kind: "polygon",
          points: waveBandPoints(width, height, inset, inset + hh * 0.52, hh * 0.28, hh * 0.09, 1.5, Math.PI),
          fill: spec.fill,
          fillOpacity: clamp(opacity * 0.72, 0, 1),
          stroke: spec.stroke,
          strokeWidth: sw,
          lineJoin: "round",
        },
      ];
    }

    case "scroll-v": {
      const hh = height - inset * 2;
      const gw = width - inset * 2;
      const roll = Math.max(8, hh * 0.11);
      const sheetX0 = inset + gw * 0.08;
      const sheetX1 = width - inset - gw * 0.08;
      const topCy = inset + roll / 2;
      const botCy = height - inset - roll / 2;
      const sheetH = botCy - topCy;
      return [
        {
          kind: "rect",
          x: sheetX0,
          y: topCy,
          w: sheetX1 - sheetX0,
          h: sheetH,
          fill: spec.fill,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
        },
        {
          kind: "line",
          x1: sheetX0 + 6,
          y1: topCy + sheetH * 0.3,
          x2: sheetX1 - 6,
          y2: topCy + sheetH * 0.3,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.6),
          opacity: 0.55,
        },
        {
          kind: "line",
          x1: sheetX0 + 6,
          y1: topCy + sheetH * 0.52,
          x2: sheetX1 - 6,
          y2: topCy + sheetH * 0.52,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.6),
          opacity: 0.45,
        },
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: gw,
          h: roll,
          rx: roll / 2,
          fill: spec.stroke,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
        },
        {
          kind: "rect",
          x: inset,
          y: height - inset - roll,
          w: gw,
          h: roll,
          rx: roll / 2,
          fill: spec.stroke,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
        },
      ];
    }

    case "scroll-h": {
      const gw = width - inset * 2;
      const hh = height - inset * 2;
      const roll = Math.max(8, gw * 0.11);
      const sheetY0 = inset + hh * 0.08;
      const sheetY1 = height - inset - hh * 0.08;
      const leftCx = inset + roll / 2;
      const rightCx = width - inset - roll / 2;
      const sheetW = rightCx - leftCx;
      return [
        {
          kind: "rect",
          x: leftCx,
          y: sheetY0,
          w: sheetW,
          h: sheetY1 - sheetY0,
          fill: spec.fill,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
        },
        {
          kind: "line",
          x1: leftCx + sheetW * 0.3,
          y1: sheetY0 + 6,
          x2: leftCx + sheetW * 0.3,
          y2: sheetY1 - 6,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.6),
          opacity: 0.55,
        },
        {
          kind: "line",
          x1: leftCx + sheetW * 0.52,
          y1: sheetY0 + 6,
          x2: leftCx + sheetW * 0.52,
          y2: sheetY1 - 6,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw * 0.6),
          opacity: 0.45,
        },
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: roll,
          h: hh,
          rx: roll / 2,
          fill: spec.stroke,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
        },
        {
          kind: "rect",
          x: width - inset - roll,
          y: inset,
          w: roll,
          h: hh,
          rx: roll / 2,
          fill: spec.stroke,
          fillOpacity: opacity,
          stroke: spec.stroke,
          strokeWidth: sw,
        },
      ];
    }

    case "callout-rect": {
      const yb = inset + (height - inset * 2) * 0.68;
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: yb - inset,
          rx: Math.max(1.5, rx),
          ...common,
        },
        {
          kind: "polygon",
          points: polyPoints([
            [width * 0.34, yb],
            [width * 0.18, height - inset],
            [width * 0.52, yb],
          ]),
          ...common,
        },
      ];
    }

    case "callout-round": {
      const yb = inset + (height - inset * 2) * 0.68;
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: yb - inset,
          rx: Math.max(8, rx),
          ...common,
        },
        {
          kind: "polygon",
          points: polyPoints([
            [width * 0.36, yb],
            [width * 0.2, height - inset],
            [width * 0.54, yb],
          ]),
          ...common,
        },
      ];
    }

    case "callout-oval": {
      const yb = inset + (height - inset * 2) * 0.68;
      return [
        {
          kind: "polygon",
          points: polyPoints([
            [width * 0.36, yb * 0.82],
            [width * 0.14, height - inset],
            [width * 0.56, yb * 0.9],
          ]),
          ...common,
        },
        {
          kind: "ellipse",
          cx: width / 2,
          cy: (inset + yb) / 2,
          rx: Math.max(4, width / 2 - inset),
          ry: Math.max(4, (yb - inset) / 2),
          ...common,
        },
      ];
    }

    case "callout-cloud": {
      const yb = inset + (height - inset * 2) * 0.68;
      return [
        {
          kind: "polygon",
          points: polyPoints([
            [width * 0.3, yb],
            [width * 0.16, height - inset],
            [width * 0.44, yb],
          ]),
          ...common,
        },
        {
          kind: "polygon",
          points: cloudShapePoints(width, yb + inset, inset),
          ...common,
          lineJoin: "round",
        },
      ];
    }

    case "callout-line1":
    case "callout-line2":
    case "callout-line3": {
      const yb = inset + (height - inset * 2) * 0.66;
      const lineStyle = {
        stroke: spec.stroke,
        strokeWidth: sw,
        lineCap: "round" as const,
        opacity: Math.max(0.6, opacity),
        ...(dashed ? { dash: dashed } : {}),
      };
      const lines: ShapePaint[] = [];
      if (spec.shape === "callout-line1") {
        lines.push({ kind: "line", x1: width * 0.3, y1: yb, x2: inset + 2, y2: height - inset, ...lineStyle });
      } else if (spec.shape === "callout-line2") {
        lines.push(
          { kind: "line", x1: width * 0.3, y1: yb, x2: width * 0.3, y2: height - inset - 8, ...lineStyle },
          { kind: "line", x1: width * 0.3, y1: height - inset - 8, x2: inset + 2, y2: height - inset, ...lineStyle },
        );
      } else {
        lines.push(
          { kind: "line", x1: width * 0.3, y1: yb, x2: width * 0.3, y2: height - inset - 14, ...lineStyle },
          { kind: "line", x1: width * 0.3, y1: height - inset - 14, x2: width * 0.16, y2: height - inset - 14, ...lineStyle },
          { kind: "line", x1: width * 0.16, y1: height - inset - 14, x2: inset + 2, y2: height - inset, ...lineStyle },
        );
      }
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: yb - inset,
          rx: Math.max(1.5, rx),
          ...common,
        },
        ...lines,
      ];
    }

    case "callout-accent": {
      const yb = inset + (height - inset * 2) * 0.72;
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: yb - inset,
          rx: Math.max(2, rx),
          ...common,
        },
        {
          kind: "line",
          x1: inset,
          y1: height - inset,
          x2: width * 0.48,
          y2: height - inset,
          stroke: spec.stroke,
          strokeWidth: Math.max(2, sw * 2),
          lineCap: "round",
        },
        {
          kind: "line",
          x1: inset,
          y1: yb + (height - inset - yb) * 0.45,
          x2: width * 0.2,
          y2: yb + (height - inset - yb) * 0.45,
          stroke: spec.stroke,
          strokeWidth: Math.max(1, sw),
          lineCap: "round",
        },
      ];
    }

    case "callout-borderless": {
      const yb = inset + (height - inset * 2) * 0.68;
      const plain = { fill: spec.fill, fillOpacity: opacity };
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: yb - inset,
          rx: Math.max(2, rx),
          ...plain,
        },
        {
          kind: "polygon",
          points: polyPoints([
            [width * 0.34, yb],
            [width * 0.18, height - inset],
            [width * 0.52, yb],
          ]),
          ...plain,
        },
      ];
    }

    case "math-times": {
      const half = Math.min(width, height) / 2 - inset;
      const bar = Math.max(2, Math.min(width, height) * 0.15);
      const cx = width / 2;
      const cy = height / 2;
      const crossPts: PaintPoint[] = [
        [-bar, -half], [bar, -half], [bar, -bar], [half, -bar],
        [half, bar], [bar, bar], [bar, half], [-bar, half],
        [-bar, bar], [-half, bar], [-half, -bar], [-bar, -bar],
      ];
      const cos = Math.SQRT1_2;
      const rotated = crossPts.map(([x, y]) => [cx + (x - y) * cos, cy + (x + y) * cos] as const);
      const reach = Math.max(...rotated.map(([x, y]) => Math.max(Math.abs(x - cx), Math.abs(y - cy))));
      const fit = half / (reach || 1);
      return [{
        kind: "polygon",
        points: polyPoints(rotated.map(([x, y]) => [cx + (x - cx) * fit, cy + (y - cy) * fit] as const)),
        ...common,
      }];
    }

    case "math-divide": {
      const cx = width / 2;
      const cy = height / 2;
      const r = Math.max(3, Math.min(width, height) * 0.1);
      const spread = Math.min(width, height) * 0.28;
      return [
        {
          kind: "line",
          x1: inset + 6,
          y1: cy,
          x2: width - inset - 6,
          y2: cy,
          stroke: spec.stroke,
          strokeWidth: Math.max(2, sw * 1.6),
          lineCap: "round",
          opacity: Math.max(0.7, opacity),
        },
        {
          kind: "circle",
          cx,
          cy: cy - spread,
          r,
          fill: spec.fill,
          stroke: spec.stroke,
          strokeWidth: sw,
          opacity,
        },
        {
          kind: "circle",
          cx,
          cy: cy + spread,
          r,
          fill: spec.fill,
          stroke: spec.stroke,
          strokeWidth: sw,
          opacity,
        },
      ];
    }

    case "math-equal":
    case "math-notequal": {
      const hh = height - inset * 2;
      const barH = Math.max(4, hh * 0.16);
      const y1 = height / 2 - hh * 0.18 - barH / 2;
      const y2 = height / 2 + hh * 0.18 - barH / 2;
      const bars: ShapePaint[] = [
        { kind: "rect", x: inset, y: y1, w: width - inset * 2, h: barH, rx: Math.max(1.5, rx * 0.4), ...common },
        { kind: "rect", x: inset, y: y2, w: width - inset * 2, h: barH, rx: Math.max(1.5, rx * 0.4), ...common },
      ];
      if (spec.shape === "math-notequal") {
        bars.push({
          kind: "line",
          x1: width * 0.26,
          y1: height * 0.8,
          x2: width * 0.74,
          y2: height * 0.2,
          stroke: spec.stroke,
          strokeWidth: Math.max(2, sw * 1.6),
          lineCap: "round",
          opacity: Math.max(0.8, opacity),
        });
      }
      return bars;
    }

    /* --- Naturaleza ------------------------------------------------------- */
    case "tree": {
      const cx = X0 + CW * 0.5;
      const trunkW = CW * 0.08;
      const trunkTop = Y0 + CH * 0.5;
      return [
        poly(polyPoints([
          [cx - trunkW, Y0 + CH],
          [cx - trunkW * 0.7, trunkTop],
          [cx + trunkW * 0.7, trunkTop],
          [cx + trunkW, Y0 + CH],
        ])),
        strokeLine(cx, trunkTop + CH * 0.04, cx, Y0 + CH * 0.86, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        ell(cx - CW * 0.2, Y0 + CH * 0.42, CW * 0.24, CH * 0.2),
        ell(cx + CW * 0.2, Y0 + CH * 0.42, CW * 0.24, CH * 0.2),
        ell(cx, Y0 + CH * 0.28, CW * 0.28, CH * 0.23),
        ell(cx, Y0 + CH * 0.37, CW * 0.29, CH * 0.19),
        ell(cx - CW * 0.12, Y0 + CH * 0.25, CW * 0.12, CH * 0.08, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(cx + CW * 0.15, Y0 + CH * 0.38, CW * 0.08, CH * 0.055, { fill: spec.stroke, fillOpacity: clamp(hiO * 0.8, 0, 1), strokeWidth: 0 }),
        dot(cx - CW * 0.2, Y0 + CH * 0.4, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.65, 0, 1) }),
        dot(cx + CW * 0.06, Y0 + CH * 0.46, Math.min(CW, CH) * 0.026, { opacity: clamp(opacity * 0.6, 0, 1) }),
      ];
    }

    case "palm": {
      const baseX = X0 + CW * 0.42;
      const topX = X0 + CW * 0.56;
      const topY = Y0 + CH * 0.3;
      const leftEdge = sampleQuad([baseX - CW * 0.08, Y0 + CH], [baseX - CW * 0.02, Y0 + CH * 0.62], [topX - CW * 0.05, topY], 10);
      const rightEdge = sampleQuad([topX + CW * 0.05, topY], [baseX + CW * 0.12, Y0 + CH * 0.62], [baseX + CW * 0.08, Y0 + CH], 10);
      return [
        poly(polyPoints([...leftEdge, ...rightEdge])),
        poly(leafPoints(topX, topY, X0 + CW * 0.05, Y0 + CH * 0.2, CH * 0.09, 10)),
        poly(leafPoints(topX, topY, X0 + CW * 0.95, Y0 + CH * 0.2, CH * 0.09, 10)),
        poly(leafPoints(topX, topY, X0 + CW * 0.1, Y0 + CH * 0.44, CH * 0.08, 10)),
        poly(leafPoints(topX, topY, X0 + CW * 0.9, Y0 + CH * 0.46, CH * 0.08, 10)),
        poly(leafPoints(topX, topY, topX - CW * 0.02, Y0 + CH * 0.02, CH * 0.055, 10)),
        strokeLine(topX - CW * 0.03, topY + CH * 0.24, topX + CW * 0.02, topY + CH * 0.28, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(baseX, Y0 + CH * 0.74, baseX + CW * 0.06, Y0 + CH * 0.78, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        dot(topX, topY, CW * 0.07, { fill: spec.stroke, opacity: clamp(opacity * 0.85, 0, 1) }),
        dot(topX - CW * 0.06, topY + CH * 0.045, Math.min(CW, CH) * 0.04, { fill: ink, opacity: clamp(opacity * 0.6, 0, 1) }),
        dot(topX + CW * 0.05, topY + CH * 0.06, Math.min(CW, CH) * 0.036, { fill: ink, opacity: clamp(opacity * 0.6, 0, 1) }),
      ];
    }

    case "leaf": {
      const bx = X0 + CW * 0.1;
      const by = Y0 + CH * 0.9;
      const tx = X0 + CW * 0.9;
      const ty = Y0 + CH * 0.08;
      const mx = (bx + tx) / 2;
      const my = (by + ty) / 2;
      return [
        poly(leafPoints(bx, by, tx, ty, Math.min(CW, CH) * 0.34, 16)),
        strokeLine(bx, by, tx, ty, { strokeWidth: Math.max(1, sw * 0.9), opacity: clamp(opacity * 0.8, 0, 1) }),
        strokeLine(mx - CW * 0.13, my - CH * 0.01, mx - CW * 0.02, my - CH * 0.22, { strokeWidth: Math.max(1, sw * 0.65), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(mx - CW * 0.02, my + CH * 0.03, mx + CW * 0.15, my - CH * 0.15, { strokeWidth: Math.max(1, sw * 0.65), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(mx + CW * 0.11, my + CH * 0.13, mx + CW * 0.2, my + CH * 0.01, { strokeWidth: Math.max(1, sw * 0.65), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(bx, by, X0 + CW * 0.02, Y0 + CH * 0.98, { strokeWidth: Math.max(1.2, sw), opacity }),
        ell(mx - CW * 0.04, my + CH * 0.1, CW * 0.14, CH * 0.035, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    case "flower": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.42;
      const petals: ShapePaint[] = [];
      for (let i = 0; i < 6; i += 1) {
        const a = (TAU * i) / 6 - Math.PI / 2;
        petals.push(poly(ovalPoints(
          cx + Math.cos(a) * CW * 0.21,
          cy + Math.sin(a) * CH * 0.21,
          CW * 0.2,
          CH * 0.11,
          18,
          a,
        )));
      }
      return [
        strokeLine(cx, cy + CH * 0.1, cx, Y0 + CH * 0.98, { strokeWidth: Math.max(1.2, sw * 1.1) }),
        poly(leafPoints(cx, Y0 + CH * 0.8, cx - CW * 0.24, Y0 + CH * 0.68, CH * 0.07, 10)),
        poly(leafPoints(cx, Y0 + CH * 0.86, cx + CW * 0.24, Y0 + CH * 0.74, CH * 0.07, 10)),
        ...petals,
        ell(cx, cy, CW * 0.13, CH * 0.13, { fill: spec.stroke, fillOpacity: midO }),
        pupil(cx, cy, Math.min(CW, CH) * 0.055, { opacity: clamp(opacity * 0.55, 0, 1) }),
        dot(cx - CW * 0.06, cy - CH * 0.06, Math.min(CW, CH) * 0.032, { opacity: clamp(opacity * 0.9, 0, 1) }),
      ];
    }

    case "sun": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.5;
      const R = Math.min(CW, CH) * 0.5;
      return [
        poly(burstPoints(cx, cy, R, R, 12, 0.72)),
        ell(cx, cy, R * 0.56, R * 0.56, { fill: spec.fill, fillOpacity: opacity }),
        ell(cx, cy, R * 0.56, R * 0.56, { fill: "none", stroke: spec.stroke, strokeWidth: Math.max(0.6, sw * 0.8), strokeOpacity: clamp(opacity * 0.75, 0, 1), fillOpacity: 0 }),
        ell(cx - R * 0.2, cy - R * 0.22, R * 0.14, R * 0.1, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        dot(cx + R * 0.15, cy + R * 0.16, R * 0.06, { opacity: clamp(opacity * 0.5, 0, 1) }),
        dot(cx + R * 0.76, cy - R * 0.72, R * 0.05, { opacity: clamp(opacity * 0.85, 0, 1) }),
      ];
    }

    case "mountain": {
      const baseY = Y0 + CH;
      return [
        poly(polyPoints([[X0 + CW * 0.42, baseY], [X0 + CW * 0.68, Y0 + CH * 0.18], [X0 + CW * 0.98, baseY]])),
        poly(polyPoints([[X0 + CW * 0.04, baseY], [X0 + CW * 0.36, Y0 + CH * 0.06], [X0 + CW * 0.7, baseY]])),
        poly(polyPoints([
          [X0 + CW * 0.36, Y0 + CH * 0.06],
          [X0 + CW * 0.47, Y0 + CH * 0.33],
          [X0 + CW * 0.39, Y0 + CH * 0.28],
          [X0 + CW * 0.33, Y0 + CH * 0.36],
          [X0 + CW * 0.25, Y0 + CH * 0.31],
        ]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(polyPoints([
          [X0 + CW * 0.68, Y0 + CH * 0.18],
          [X0 + CW * 0.77, Y0 + CH * 0.38],
          [X0 + CW * 0.69, Y0 + CH * 0.34],
          [X0 + CW * 0.62, Y0 + CH * 0.4],
        ]), { fill: spec.stroke, fillOpacity: clamp(hiO * 0.85, 0, 1), strokeWidth: 0 }),
        poly(polyPoints([[X0 + CW * 0.36, Y0 + CH * 0.06], [X0 + CW * 0.7, baseY], [X0 + CW * 0.48, baseY]]), { fill: spec.fill, fillOpacity: clamp(opacity * 0.45, 0, 1), strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.36, Y0 + CH * 0.06, X0 + CW * 0.36, baseY, { strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.35, 0, 1) }),
        dot(X0 + CW * 0.86, Y0 + CH * 0.16, Math.min(CW, CH) * 0.055, { opacity: clamp(opacity * 0.85, 0, 1) }),
      ];
    }

    case "cactus": {
      const cx = X0 + CW * 0.5;
      const groundY = Y0 + CH * 0.94;
      const bodyW = CW * 0.13;
      const topY = Y0 + CH * 0.1;
      return [
        ell(cx, groundY, CW * 0.46, CH * 0.06, { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
        box(cx - CW * 0.36, Y0 + CH * 0.42, CW * 0.2, CH * 0.26, { rx: CW * 0.1 }),
        box(cx - CW * 0.36, Y0 + CH * 0.42, CW * 0.44, CH * 0.12, { rx: CW * 0.06 }),
        box(cx + CW * 0.18, Y0 + CH * 0.3, CW * 0.2, CH * 0.24, { rx: CW * 0.1 }),
        box(cx + CW * 0.02, Y0 + CH * 0.42, CW * 0.36, CH * 0.11, { rx: CW * 0.055 }),
        box(cx - bodyW, topY, bodyW * 2, groundY - topY, { rx: bodyW, fillOpacity: opacity }),
        strokeLine(cx - bodyW * 0.35, topY + CH * 0.12, cx - bodyW * 0.35, groundY - CH * 0.06, { strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.5, 0, 1) }),
        strokeLine(cx + bodyW * 0.35, topY + CH * 0.12, cx + bodyW * 0.35, groundY - CH * 0.06, { strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.5, 0, 1) }),
        dot(cx - bodyW * 0.78, Y0 + CH * 0.26, Math.max(0.6, CW * 0.016)),
        dot(cx + bodyW * 0.78, Y0 + CH * 0.34, Math.max(0.6, CW * 0.016)),
        dot(cx - bodyW * 0.78, Y0 + CH * 0.5, Math.max(0.6, CW * 0.016)),
        dot(cx + bodyW * 0.78, Y0 + CH * 0.58, Math.max(0.6, CW * 0.016)),
        dot(cx, topY + CH * 0.01, CW * 0.055, { fill: spec.stroke, opacity: clamp(opacity * 0.9, 0, 1) }),
        pupil(cx, topY + CH * 0.01, CW * 0.022),
      ];
    }

    case "mushroom": {
      const cx = X0 + CW * 0.5;
      const capY = Y0 + CH * 0.62;
      const capRx = CW * 0.44;
      const dome = sampleArc(cx, capY, capRx, CH * 0.44, Math.PI, Math.PI * 2, 24);
      return [
        poly(polyPoints([
          [cx - CW * 0.16, capY - CH * 0.04],
          [cx - CW * 0.2, Y0 + CH * 0.9],
          [cx + CW * 0.2, Y0 + CH * 0.9],
          [cx + CW * 0.16, capY - CH * 0.04],
        ])),
        strokeLine(cx - CW * 0.34, Y0 + CH, cx - CW * 0.38, Y0 + CH * 0.88, { strokeWidth: Math.max(1, sw * 0.8) }),
        strokeLine(cx + CW * 0.34, Y0 + CH, cx + CW * 0.38, Y0 + CH * 0.88, { strokeWidth: Math.max(1, sw * 0.8) }),
        poly(polyPoints([...dome, [cx + capRx, capY + CH * 0.02], [cx - capRx, capY + CH * 0.02]])),
        box(cx - capRx * 0.72, capY - CH * 0.015, capRx * 1.44, CH * 0.06, { rx: CH * 0.03, fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        dot(cx - CW * 0.16, capY - CH * 0.26, Math.min(CW, CH) * 0.065, { fill: spec.stroke, opacity: clamp(opacity * 0.85, 0, 1) }),
        dot(cx + CW * 0.14, capY - CH * 0.18, Math.min(CW, CH) * 0.048, { fill: spec.stroke, opacity: clamp(opacity * 0.8, 0, 1) }),
        dot(cx + CW * 0.02, capY - CH * 0.36, Math.min(CW, CH) * 0.04, { fill: spec.stroke, opacity: clamp(opacity * 0.75, 0, 1) }),
        ell(cx - capRx * 0.42, capY - CH * 0.3, capRx * 0.16, CH * 0.06, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    case "bush": {
      const baseY = Y0 + CH * 0.9;
      return [
        ell(X0 + CW * 0.5, baseY + CH * 0.02, CW * 0.46, CH * 0.07, { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
        ell(X0 + CW * 0.3, baseY - CH * 0.24, CW * 0.26, CH * 0.28),
        ell(X0 + CW * 0.7, baseY - CH * 0.24, CW * 0.26, CH * 0.28),
        ell(X0 + CW * 0.5, baseY - CH * 0.36, CW * 0.28, CH * 0.38),
        ell(X0 + CW * 0.42, baseY - CH * 0.5, CW * 0.12, CH * 0.08, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        dot(X0 + CW * 0.26, baseY - CH * 0.36, Math.min(CW, CH) * 0.05, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(X0 + CW * 0.72, baseY - CH * 0.32, Math.min(CW, CH) * 0.05, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(X0 + CW * 0.5, baseY - CH * 0.24, Math.min(CW, CH) * 0.045, { opacity: clamp(opacity * 0.9, 0, 1) }),
        strokeLine(X0 + CW * 0.2, baseY - CH * 0.1, X0 + CW * 0.8, baseY - CH * 0.1, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.55, 0, 1) }),
      ];
    }

    case "clover": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.44;
      const r = Math.min(CW, CH) * 0.36;
      const leaf = (dx: number, dy: number): string =>
        leafPoints(cx + dx * r * 0.08, cy + dy * r * 0.08, cx + dx * r, cy + dy * r, r * 0.46, 14);
      return [
        strokeLine(cx, cy, cx + CW * 0.06, Y0 + CH * 0.98, { strokeWidth: Math.max(1.4, sw * 1.2) }),
        poly(leaf(-0.72, -0.72)),
        poly(leaf(0.72, -0.72)),
        poly(leaf(-0.72, 0.72)),
        poly(leaf(0.72, 0.72)),
        strokeLine(cx, cy, cx - r * 0.44, cy - r * 0.44, { strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.55, 0, 1) }),
        strokeLine(cx, cy, cx + r * 0.44, cy + r * 0.44, { strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.55, 0, 1) }),
        dot(cx, cy, r * 0.13, { fill: spec.stroke, opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(cx - r * 0.34, cy - r * 0.42, r * 0.07, { opacity: clamp(opacity * 0.8, 0, 1) }),
      ];
    }

    case "butterfly": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.52;
      return [
        poly(ovalPoints(cx - CW * 0.24, cy - CH * 0.18, CW * 0.21, CH * 0.24, 18, -0.45)),
        poly(ovalPoints(cx + CW * 0.24, cy - CH * 0.18, CW * 0.21, CH * 0.24, 18, 0.45)),
        poly(ovalPoints(cx - CW * 0.2, cy + CH * 0.22, CW * 0.15, CH * 0.17, 16, 0.5)),
        poly(ovalPoints(cx + CW * 0.2, cy + CH * 0.22, CW * 0.15, CH * 0.17, 16, -0.5)),
        ell(cx - CW * 0.25, cy - CH * 0.2, CW * 0.07, CH * 0.075, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        ell(cx + CW * 0.25, cy - CH * 0.2, CW * 0.07, CH * 0.075, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        dot(cx - CW * 0.19, cy + CH * 0.24, Math.min(CW, CH) * 0.032),
        dot(cx + CW * 0.19, cy + CH * 0.24, Math.min(CW, CH) * 0.032),
        ell(cx, cy + CH * 0.02, CW * 0.055, CH * 0.24, { fill: spec.stroke, fillOpacity: midO }),
        dot(cx, cy - CH * 0.26, Math.min(CW, CH) * 0.055, { fill: spec.stroke }),
        pupil(cx, cy - CH * 0.26, Math.min(CW, CH) * 0.026),
        strokeLine(cx - CW * 0.03, cy - CH * 0.3, cx - CW * 0.16, cy - CH * 0.44, { strokeWidth: Math.max(1, sw * 0.8) }),
        strokeLine(cx + CW * 0.03, cy - CH * 0.3, cx + CW * 0.16, cy - CH * 0.44, { strokeWidth: Math.max(1, sw * 0.8) }),
      ];
    }

    /* --- Objetos ---------------------------------------------------------- */
    case "house": {
      const bodyTop = Y0 + CH * 0.44;
      const bodyBottom = Y0 + CH * 0.96;
      const bodyL = X0 + CW * 0.14;
      const bodyR = X0 + CW * 0.86;
      return [
        box(X0 + CW * 0.66, Y0 + CH * 0.12, CW * 0.11, CH * 0.26, { fillOpacity: opacity }),
        box(bodyL, bodyTop, bodyR - bodyL, bodyBottom - bodyTop, { rx: Math.min(CW, CH) * 0.02 }),
        poly(polyPoints([[X0 + CW * 0.04, bodyTop + CH * 0.02], [X0 + CW * 0.5, Y0 + CH * 0.04], [X0 + CW * 0.96, bodyTop + CH * 0.02]])),
        poly(polyPoints([[X0 + CW * 0.5, Y0 + CH * 0.1], [X0 + CW * 0.82, bodyTop - CH * 0.02], [X0 + CW * 0.68, bodyTop - CH * 0.02]]), { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        box(X0 + CW * 0.42, Y0 + CH * 0.62, CW * 0.16, CH * 0.34, { rx: CW * 0.06, fill: spec.stroke, fillOpacity: midO, stroke: spec.stroke }),
        dot(X0 + CW * 0.55, Y0 + CH * 0.79, Math.min(CW, CH) * 0.018, { fill: ink }),
        box(X0 + CW * 0.2, Y0 + CH * 0.54, CW * 0.14, CH * 0.16, { rx: CW * 0.02, fill: spec.stroke, fillOpacity: midO, stroke: spec.stroke }),
        box(X0 + CW * 0.66, Y0 + CH * 0.54, CW * 0.14, CH * 0.16, { rx: CW * 0.02, fill: spec.stroke, fillOpacity: midO, stroke: spec.stroke }),
        strokeLine(X0 + CW * 0.27, Y0 + CH * 0.54, X0 + CW * 0.27, Y0 + CH * 0.7, { stroke: ink, strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.55, 0, 1) }),
        strokeLine(X0 + CW * 0.73, Y0 + CH * 0.54, X0 + CW * 0.73, Y0 + CH * 0.7, { stroke: ink, strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.55, 0, 1) }),
        dot(X0 + CW * 0.78, Y0 + CH * 0.08, Math.min(CW, CH) * 0.04, { opacity: clamp(opacity * 0.7, 0, 1) }),
      ];
    }

    case "rocket": {
      const cx = X0 + CW * 0.5;
      const topY = Y0 + CH * 0.02;
      const bottomY = Y0 + CH * 0.78;
      const bw = CW * 0.34;
      return [
        poly(polyPoints([[cx - bw * 0.55, bottomY], [cx, Y0 + CH * 0.98], [cx + bw * 0.55, bottomY]])),
        poly(polyPoints([[cx - bw * 0.26, bottomY], [cx, Y0 + CH * 0.89], [cx + bw * 0.26, bottomY]]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(polyPoints([[cx - bw, bottomY - CH * 0.2], [cx - bw * 1.42, bottomY], [cx - bw, bottomY]])),
        poly(polyPoints([[cx + bw, bottomY - CH * 0.2], [cx + bw * 1.42, bottomY], [cx + bw, bottomY]])),
        poly(polyPoints([
          [cx, topY],
          [cx + bw * 0.75, topY + CH * 0.16],
          [cx + bw, topY + CH * 0.34],
          [cx + bw, bottomY],
          [cx - bw, bottomY],
          [cx - bw, topY + CH * 0.34],
          [cx - bw * 0.75, topY + CH * 0.16],
        ])),
        box(cx - bw, bottomY - CH * 0.14, bw * 2, CH * 0.07, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        ell(cx - bw * 0.52, topY + CH * 0.34, bw * 0.14, CH * 0.14, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(cx, topY + CH * 0.3, bw * 0.46, bw * 0.46, { fill: spec.stroke, fillOpacity: midO }),
        ell(cx, topY + CH * 0.3, bw * 0.28, bw * 0.28, { fill: ink, fillOpacity: clamp(opacity * 0.55, 0, 1), stroke: "none", strokeWidth: 0 }),
        dot(cx - bw * 0.1, topY + CH * 0.27, bw * 0.09, { opacity: clamp(opacity * 0.85, 0, 1) }),
      ];
    }

    case "car": {
      const wheelR = Math.min(CW, CH) * 0.15;
      const groundY = Y0 + CH * 0.8;
      const bodyY = Y0 + CH * 0.48;
      return [
        ell(X0 + CW * 0.5, groundY + wheelR * 0.15, CW * 0.46, CH * 0.06, { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
        poly(polyPoints([
          [X0 + CW * 0.24, bodyY + CH * 0.04],
          [X0 + CW * 0.34, Y0 + CH * 0.14],
          [X0 + CW * 0.66, Y0 + CH * 0.14],
          [X0 + CW * 0.78, bodyY + CH * 0.04],
        ])),
        box(X0 + CW * 0.04, bodyY, CW * 0.92, CH * 0.3, { rx: CH * 0.12 }),
        poly(polyPoints([
          [X0 + CW * 0.29, bodyY],
          [X0 + CW * 0.36, Y0 + CH * 0.22],
          [X0 + CW * 0.48, Y0 + CH * 0.22],
          [X0 + CW * 0.48, bodyY],
        ]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(polyPoints([
          [X0 + CW * 0.52, Y0 + CH * 0.22],
          [X0 + CW * 0.64, Y0 + CH * 0.22],
          [X0 + CW * 0.71, bodyY],
          [X0 + CW * 0.52, bodyY],
        ]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.5, bodyY + CH * 0.04, X0 + CW * 0.5, bodyY + CH * 0.26, { strokeWidth: Math.max(0.8, sw * 0.55), opacity: clamp(opacity * 0.5, 0, 1) }),
        strokeLine(X0 + CW * 0.54, bodyY + CH * 0.12, X0 + CW * 0.6, bodyY + CH * 0.12, { strokeWidth: Math.max(1, sw * 0.8), opacity: clamp(opacity * 0.85, 0, 1) }),
        dot(X0 + CW * 0.93, bodyY + CH * 0.11, Math.min(CW, CH) * 0.045, { opacity: clamp(opacity * 0.95, 0, 1) }),
        ell(X0 + CW * 0.5, bodyY + CH * 0.055, CW * 0.2, CH * 0.025, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(X0 + CW * 0.25, groundY, wheelR, wheelR, { fill: ink, fillOpacity: clamp(opacity * 0.9, 0, 1), stroke: spec.stroke }),
        ell(X0 + CW * 0.75, groundY, wheelR, wheelR, { fill: ink, fillOpacity: clamp(opacity * 0.9, 0, 1), stroke: spec.stroke }),
        dot(X0 + CW * 0.25, groundY, wheelR * 0.42),
        dot(X0 + CW * 0.75, groundY, wheelR * 0.42),
      ];
    }

    case "gift": {
      const cx = X0 + CW * 0.5;
      return [
        box(X0 + CW * 0.14, Y0 + CH * 0.38, CW * 0.72, CH * 0.54, { rx: CW * 0.03 }),
        box(X0 + CW * 0.09, Y0 + CH * 0.28, CW * 0.82, CH * 0.16, { rx: CW * 0.04 }),
        box(cx - CW * 0.065, Y0 + CH * 0.28, CW * 0.13, CH * 0.64, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(ovalPoints(cx - CW * 0.17, Y0 + CH * 0.17, CW * 0.18, CH * 0.11, 18, -0.35)),
        poly(ovalPoints(cx + CW * 0.17, Y0 + CH * 0.17, CW * 0.18, CH * 0.11, 18, 0.35)),
        dot(cx, Y0 + CH * 0.22, Math.min(CW, CH) * 0.055, { fill: spec.stroke }),
        ell(cx - CW * 0.2, Y0 + CH * 0.16, CW * 0.06, CH * 0.025, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(X0 + CW * 0.24, Y0 + CH * 0.48, CW * 0.05, CH * 0.13, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        dot(X0 + CW * 0.86, Y0 + CH * 0.52, Math.min(CW, CH) * 0.035, { opacity: clamp(opacity * 0.8, 0, 1) }),
        dot(X0 + CW * 0.12, Y0 + CH * 0.14, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.7, 0, 1) }),
      ];
    }

    case "book": {
      const cx = X0 + CW * 0.5;
      const topY = Y0 + CH * 0.14;
      const botY = Y0 + CH * 0.88;
      const midY = Y0 + CH * 0.24;
      return [
        poly(polyPoints([[X0 + CW * 0.02, topY + CH * 0.08], [cx, midY], [cx, botY + CH * 0.06], [X0 + CW * 0.02, botY]])),
        poly(polyPoints([[X0 + CW * 0.98, topY + CH * 0.08], [cx, midY], [cx, botY + CH * 0.06], [X0 + CW * 0.98, botY]])),
        poly(polyPoints([[X0 + CW * 0.08, topY], [cx, midY - CH * 0.03], [cx, botY - CH * 0.06], [X0 + CW * 0.08, botY - CH * 0.1]]), { fill: spec.stroke, fillOpacity: midO }),
        poly(polyPoints([[X0 + CW * 0.92, topY], [cx, midY - CH * 0.03], [cx, botY - CH * 0.06], [X0 + CW * 0.92, botY - CH * 0.1]]), { fill: spec.stroke, fillOpacity: midO }),
        strokeLine(cx, midY - CH * 0.03, cx, botY - CH * 0.02, { strokeWidth: Math.max(1.2, sw), opacity }),
        strokeLine(X0 + CW * 0.16, topY + CH * 0.2, X0 + CW * 0.42, topY + CH * 0.3, { stroke: ink, strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.55, 0, 1) }),
        strokeLine(X0 + CW * 0.16, topY + CH * 0.36, X0 + CW * 0.42, topY + CH * 0.46, { stroke: ink, strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.55, 0, 1) }),
        strokeLine(X0 + CW * 0.58, topY + CH * 0.3, X0 + CW * 0.84, topY + CH * 0.2, { stroke: ink, strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.55, 0, 1) }),
        strokeLine(X0 + CW * 0.58, topY + CH * 0.46, X0 + CW * 0.84, topY + CH * 0.36, { stroke: ink, strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.55, 0, 1) }),
        poly(polyPoints([
          [cx - CW * 0.02, midY - CH * 0.02],
          [cx + CW * 0.1, midY - CH * 0.04],
          [cx + CW * 0.1, botY + CH * 0.04],
          [cx + CW * 0.04, botY - CH * 0.02],
          [cx - CW * 0.02, botY + CH * 0.03],
        ]), { fill: spec.stroke, fillOpacity: clamp(hiO * 1.4, 0, 1), stroke: spec.stroke }),
      ];
    }

    case "mug": {
      const cx = X0 + CW * 0.46;
      const topY = Y0 + CH * 0.34;
      const botY = Y0 + CH * 0.94;
      return [
        ell(cx + CW * 0.26, (topY + botY) / 2, CW * 0.16, CH * 0.17, {
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: Math.max(2, sw * 2.2),
          strokeOpacity: clamp(opacity * 0.9, 0, 1),
          fillOpacity: 0,
        }),
        box(X0 + CW * 0.12, topY, CW * 0.62, botY - topY, { rx: CW * 0.08 }),
        ell(cx + CW * 0.01, topY, CW * 0.31, CH * 0.075, { fill: spec.fill, fillOpacity: opacity }),
        ell(cx + CW * 0.01, topY + CH * 0.005, CW * 0.24, CH * 0.05, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.35, 0, 1), strokeWidth: 0 }),
        ell(X0 + CW * 0.22, (topY + botY) / 2, CW * 0.045, CH * 0.18, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.34, Y0 + CH * 0.25, X0 + CW * 0.3, Y0 + CH * 0.12, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.3, Y0 + CH * 0.12, X0 + CW * 0.36, Y0 + CH * 0.02, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.54, Y0 + CH * 0.25, X0 + CW * 0.58, Y0 + CH * 0.12, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.58, Y0 + CH * 0.12, X0 + CW * 0.52, Y0 + CH * 0.02, { strokeWidth: Math.max(1.2, sw * 0.9) }),
      ];
    }

    case "bulb": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.38;
      const R = Math.min(CW * 0.34, CH * 0.25);
      return [
        strokeLine(cx, cy - R * 1.5, cx, cy - R * 1.22, { strokeWidth: Math.max(1.4, sw) }),
        strokeLine(cx - R * 1.35, cy - R * 0.85, cx - R * 1.12, cy - R * 0.7, { strokeWidth: Math.max(1.4, sw) }),
        strokeLine(cx + R * 1.35, cy - R * 0.85, cx + R * 1.12, cy - R * 0.7, { strokeWidth: Math.max(1.4, sw) }),
        ell(cx, cy, R, R * 1.1),
        poly(polyPoints([
          [cx - R * 0.5, cy + R * 0.88],
          [cx - R * 0.36, cy + R * 1.34],
          [cx + R * 0.36, cy + R * 1.34],
          [cx + R * 0.5, cy + R * 0.88],
        ])),
        box(cx - R * 0.44, cy + R * 1.34, R * 0.88, R * 0.24, { rx: R * 0.06, fill: spec.stroke, fillOpacity: midO }),
        box(cx - R * 0.36, cy + R * 1.62, R * 0.72, R * 0.2, { rx: R * 0.08, fill: spec.stroke, fillOpacity: midO }),
        strokeLine(cx - R * 0.26, cy + R * 0.42, cx - R * 0.14, cy - R * 0.05, { stroke: ink, strokeWidth: Math.max(1, sw * 0.8), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(cx - R * 0.14, cy - R * 0.05, cx + R * 0.14, cy - R * 0.05, { stroke: ink, strokeWidth: Math.max(1, sw * 0.8), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(cx + R * 0.14, cy - R * 0.05, cx + R * 0.26, cy + R * 0.42, { stroke: ink, strokeWidth: Math.max(1, sw * 0.8), opacity: clamp(opacity * 0.6, 0, 1) }),
        ell(cx - R * 0.42, cy - R * 0.48, R * 0.16, R * 0.26, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        dot(cx + R * 0.36, cy - R * 0.22, R * 0.1, { opacity: clamp(opacity * 0.65, 0, 1) }),
      ];
    }

    case "key": {
      const cy = Y0 + CH * 0.5;
      const ringR = Math.min(CW * 0.24, CH * 0.3);
      const ringStroke = Math.max(4, ringR * 0.42);
      const ringX = X0 + ringR + ringStroke * 0.55 + 1;
      const shaftY = cy - CH * 0.06;
      const shaftStart = ringX + ringR * 0.55;
      return [
        ell(ringX, cy, ringR, ringR, {
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: ringStroke,
          strokeOpacity: opacity,
          fillOpacity: 0,
        }),
        box(shaftStart, shaftY, X0 + CW * 0.96 - shaftStart, CH * 0.12, { rx: CH * 0.06 }),
        box(X0 + CW * 0.74, shaftY, CW * 0.085, CH * 0.28, { rx: CW * 0.015 }),
        box(X0 + CW * 0.86, shaftY, CW * 0.085, CH * 0.2, { rx: CW * 0.015 }),
        box(ringX + ringR * 0.62, cy - CH * 0.105, CW * 0.04, CH * 0.21, { rx: CW * 0.015, fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        ell(ringX - ringR * 0.1, cy - ringR * 0.34, ringR * 0.48, ringR * 0.15, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(X0 + CW * 0.54, shaftY + CH * 0.035, CW * 0.14, CH * 0.018, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
      ];
    }

    case "chest": {
      const cx = X0 + CW * 0.5;
      const midY = Y0 + CH * 0.46;
      return [
        box(X0 + CW * 0.08, midY, CW * 0.84, CH * 0.5, { rx: CW * 0.03 }),
        poly(polyPoints([...sampleArc(cx, midY, CW * 0.42, CH * 0.34, Math.PI, Math.PI * 2, 22), [X0 + CW * 0.92, midY]])),
        box(X0 + CW * 0.24, Y0 + CH * 0.16, CW * 0.07, CH * 0.8, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(X0 + CW * 0.69, Y0 + CH * 0.16, CW * 0.07, CH * 0.8, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(X0 + CW * 0.06, midY - CH * 0.03, CW * 0.88, CH * 0.08, { rx: CH * 0.03, fill: spec.stroke, fillOpacity: clamp(midO * 0.9, 0, 1) }),
        box(cx - CW * 0.07, midY + CH * 0.02, CW * 0.14, CH * 0.18, { rx: CW * 0.03, fill: spec.stroke, fillOpacity: midO }),
        pupil(cx, midY + CH * 0.11, Math.min(CW, CH) * 0.03),
        ell(cx - CW * 0.2, Y0 + CH * 0.3, CW * 0.1, CH * 0.04, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(X0 + CW * 0.16, midY + CH * 0.12, CW * 0.025, CH * 0.12, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    case "gear": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.5;
      const R = Math.min(CW, CH) * 0.5;
      return [
        poly(burstPoints(cx, cy, R, R, 8, 0.74)),
        ell(cx, cy, R * 0.66, R * 0.66, { fill: spec.fill, fillOpacity: opacity }),
        ell(cx, cy, R * 0.66, R * 0.66, { fill: "none", stroke: spec.stroke, strokeWidth: Math.max(0.8, sw * 0.8), strokeOpacity: clamp(opacity * 0.65, 0, 1), fillOpacity: 0 }),
        strokeLine(cx - R * 0.62, cy, cx - R * 0.3, cy, { strokeWidth: Math.max(1.4, sw * 1.4) }),
        strokeLine(cx + R * 0.3, cy, cx + R * 0.62, cy, { strokeWidth: Math.max(1.4, sw * 1.4) }),
        strokeLine(cx, cy - R * 0.62, cx, cy - R * 0.3, { strokeWidth: Math.max(1.4, sw * 1.4) }),
        strokeLine(cx, cy + R * 0.3, cx, cy + R * 0.62, { strokeWidth: Math.max(1.4, sw * 1.4) }),
        ell(cx, cy, R * 0.3, R * 0.3, { fill: spec.stroke, fillOpacity: midO }),
        ell(cx, cy, R * 0.15, R * 0.15, { fill: ink, fillOpacity: clamp(opacity * 0.55, 0, 1), strokeWidth: 0 }),
        ell(cx - R * 0.16, cy - R * 0.2, R * 0.1, R * 0.06, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    case "umbrella": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.42;
      const R = Math.min(CW * 0.48, CH * 0.5);
      const dome = sampleArc(cx, cy, R, R * 0.82, Math.PI, Math.PI * 2, 24);
      const scallops: PaintPoint[] = [];
      const n = 4;
      for (let i = n; i >= 1; i -= 1) {
        const xa = cx - R + (2 * R * (i - 1)) / n;
        const xb = cx - R + (2 * R * i) / n;
        scallops.push([(xa + xb) / 2, cy + R * 0.14]);
        scallops.push([xa, cy]);
      }
      return [
        ell(cx + R * 0.1, Y0 + CH * 0.87, R * 0.12, R * 0.12, {
          fill: "none",
          stroke: spec.stroke,
          strokeWidth: Math.max(1.8, sw * 1.4),
          strokeOpacity: opacity,
          fillOpacity: 0,
        }),
        strokeLine(cx, cy, cx, Y0 + CH * 0.88, { strokeWidth: Math.max(1.8, sw * 1.4) }),
        poly(polyPoints([...dome, ...scallops.slice(0, -1)])),
        strokeLine(cx, cy - R * 0.82, cx - R * 0.5, cy + R * 0.02, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(cx, cy - R * 0.82, cx + R * 0.5, cy + R * 0.02, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(cx, cy - R * 0.82, cx, cy, { strokeWidth: Math.max(1, sw * 0.6), opacity: clamp(opacity * 0.45, 0, 1) }),
        ell(cx - R * 0.36, cy - R * 0.44, R * 0.16, R * 0.08, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        dot(cx, cy - R * 0.86, Math.min(CW, CH) * 0.035, { fill: spec.stroke }),
        dot(X0 + CW * 0.1, Y0 + CH * 0.58, Math.min(CW, CH) * 0.028, { opacity: clamp(opacity * 0.75, 0, 1) }),
        dot(X0 + CW * 0.9, Y0 + CH * 0.64, Math.min(CW, CH) * 0.028, { opacity: clamp(opacity * 0.75, 0, 1) }),
      ];
    }

    case "clock": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.5;
      const R = Math.min(CW, CH) * 0.5;
      const marks: ShapePaint[] = [];
      for (let i = 0; i < 12; i += 1) {
        const a = (TAU * i) / 12 - Math.PI / 2;
        const major = i % 3 === 0;
        marks.push(strokeLine(
          cx + Math.cos(a) * R * 0.72,
          cy + Math.sin(a) * R * 0.72,
          cx + Math.cos(a) * R * 0.84,
          cy + Math.sin(a) * R * 0.84,
          { strokeWidth: major ? Math.max(1.4, sw * 1.1) : Math.max(0.8, sw * 0.6), opacity: clamp(opacity * (major ? 0.85 : 0.5), 0, 1) },
        ));
      }
      return [
        ell(cx, cy, R, R),
        ell(cx, cy, R * 0.78, R * 0.78, { fill: spec.stroke, fillOpacity: clamp(loO * 0.8, 0, 1), strokeWidth: 0 }),
        ...marks,
        strokeLine(cx, cy, cx, cy - R * 0.46, { strokeWidth: Math.max(1.6, sw * 1.4), opacity }),
        strokeLine(cx, cy, cx + R * 0.36, cy + R * 0.12, { strokeWidth: Math.max(1.2, sw * 1.1), opacity }),
        dot(cx, cy, R * 0.07, { fill: spec.stroke }),
        ell(cx - R * 0.36, cy - R * 0.42, R * 0.16, R * 0.09, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    /* --- Personajes ------------------------------------------------------- */
    case "robot": {
      const cx = X0 + CW * 0.5;
      const headTop = Y0 + CH * 0.18;
      const headH = CH * 0.32;
      const headW = CW * 0.56;
      return [
        strokeLine(cx, headTop, cx, Y0 + CH * 0.04, { strokeWidth: Math.max(1.4, sw) }),
        dot(cx, Y0 + CH * 0.045, Math.min(CW, CH) * 0.05, { fill: spec.stroke }),
        strokeLine(X0 + CW * 0.14, Y0 + CH * 0.62, X0 + CW * 0.02, Y0 + CH * 0.78, { strokeWidth: Math.max(2.2, sw * 2) }),
        strokeLine(X0 + CW * 0.86, Y0 + CH * 0.62, X0 + CW * 0.98, Y0 + CH * 0.78, { strokeWidth: Math.max(2.2, sw * 2) }),
        box(cx - CW * 0.28, Y0 + CH * 0.54, CW * 0.56, CH * 0.4, { rx: CW * 0.08 }),
        box(cx - CW * 0.16, Y0 + CH * 0.62, CW * 0.32, CH * 0.14, { rx: CW * 0.03, fill: spec.stroke, fillOpacity: midO }),
        dot(cx - CW * 0.08, Y0 + CH * 0.69, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(cx + CW * 0.08, Y0 + CH * 0.69, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.9, 0, 1) }),
        box(cx - headW * 0.5 - CW * 0.045, headTop + headH * 0.24, CW * 0.07, headH * 0.3, { rx: CW * 0.02, fill: spec.stroke, fillOpacity: midO }),
        box(cx + headW * 0.5 - CW * 0.025, headTop + headH * 0.24, CW * 0.07, headH * 0.3, { rx: CW * 0.02, fill: spec.stroke, fillOpacity: midO }),
        box(cx - headW / 2, headTop, headW, headH, { rx: CW * 0.12 }),
        box(cx - headW * 0.38, headTop + headH * 0.24, headW * 0.76, headH * 0.4, { rx: headH * 0.16, fill: ink, fillOpacity: clamp(opacity * 0.75, 0, 1), stroke: "none", strokeWidth: 0 }),
        dot(cx - headW * 0.17, headTop + headH * 0.44, Math.min(CW, CH) * 0.055, { fill: spec.stroke }),
        dot(cx + headW * 0.17, headTop + headH * 0.44, Math.min(CW, CH) * 0.055, { fill: spec.stroke }),
        strokeLine(cx - headW * 0.16, headTop + headH * 0.8, cx + headW * 0.16, headTop + headH * 0.8, { strokeWidth: Math.max(1.4, sw), opacity }),
      ];
    }

    case "astronaut": {
      const cx = X0 + CW * 0.5;
      const helmY = Y0 + CH * 0.3;
      const helmR = Math.min(CW * 0.34, CH * 0.24);
      return [
        box(cx - CW * 0.3, Y0 + CH * 0.52, CW * 0.6, CH * 0.32, { rx: CW * 0.06, fill: spec.stroke, fillOpacity: midO }),
        strokeLine(cx - CW * 0.2, Y0 + CH * 0.62, cx - CW * 0.36, Y0 + CH * 0.8, { strokeWidth: Math.max(2.4, sw * 2.2) }),
        strokeLine(cx + CW * 0.2, Y0 + CH * 0.62, cx + CW * 0.36, Y0 + CH * 0.8, { strokeWidth: Math.max(2.4, sw * 2.2) }),
        box(cx - CW * 0.24, Y0 + CH * 0.54, CW * 0.48, CH * 0.4, { rx: CW * 0.12 }),
        box(cx - CW * 0.1, Y0 + CH * 0.64, CW * 0.2, CH * 0.14, { rx: CW * 0.03, fill: spec.stroke, fillOpacity: midO }),
        dot(cx - CW * 0.04, Y0 + CH * 0.71, Math.min(CW, CH) * 0.022, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(cx + CW * 0.04, Y0 + CH * 0.71, Math.min(CW, CH) * 0.022, { opacity: clamp(opacity * 0.9, 0, 1) }),
        box(cx - CW * 0.2, Y0 + CH * 0.9, CW * 0.16, CH * 0.08, { rx: CW * 0.03 }),
        box(cx + CW * 0.04, Y0 + CH * 0.9, CW * 0.16, CH * 0.08, { rx: CW * 0.03 }),
        ell(cx, helmY, helmR, helmR),
        ell(cx, helmY + helmR * 0.04, helmR * 0.74, helmR * 0.68, { fill: ink, fillOpacity: clamp(opacity * 0.72, 0, 1), stroke: spec.stroke }),
        ell(cx - helmR * 0.28, helmY - helmR * 0.16, helmR * 0.16, helmR * 0.24, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        dot(cx + helmR * 0.2, helmY + helmR * 0.2, helmR * 0.1, { opacity: clamp(opacity * 0.65, 0, 1) }),
        dot(X0 + CW * 0.07, Y0 + CH * 0.16, Math.min(CW, CH) * 0.028, { opacity: clamp(opacity * 0.8, 0, 1) }),
        dot(X0 + CW * 0.93, Y0 + CH * 0.2, Math.min(CW, CH) * 0.028, { opacity: clamp(opacity * 0.8, 0, 1) }),
        dot(X0 + CW * 0.1, Y0 + CH * 0.34, Math.min(CW, CH) * 0.02, { opacity: clamp(opacity * 0.6, 0, 1) }),
      ];
    }

    case "cat": {
      const cx = X0 + CW * 0.5;
      const headCy = Y0 + CH * 0.38;
      const headR = Math.min(CW * 0.3, CH * 0.3);
      return [
        strokeLine(X0 + CW * 0.76, Y0 + CH * 0.84, X0 + CW * 0.94, Y0 + CH * 0.72, { strokeWidth: Math.max(2.4, sw * 2.2) }),
        strokeLine(X0 + CW * 0.94, Y0 + CH * 0.72, X0 + CW * 0.92, Y0 + CH * 0.54, { strokeWidth: Math.max(2.4, sw * 2.2) }),
        ell(cx, Y0 + CH * 0.74, CW * 0.27, CH * 0.23),
        poly(polyPoints([[cx - headR * 0.86, headCy - headR * 0.3], [cx - headR * 0.78, headCy - headR * 1.12], [cx - headR * 0.18, headCy - headR * 0.82]])),
        poly(polyPoints([[cx + headR * 0.86, headCy - headR * 0.3], [cx + headR * 0.78, headCy - headR * 1.12], [cx + headR * 0.18, headCy - headR * 0.82]])),
        poly(polyPoints([[cx - headR * 0.7, headCy - headR * 0.44], [cx - headR * 0.66, headCy - headR * 0.9], [cx - headR * 0.34, headCy - headR * 0.72]]), { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        poly(polyPoints([[cx + headR * 0.7, headCy - headR * 0.44], [cx + headR * 0.66, headCy - headR * 0.9], [cx + headR * 0.34, headCy - headR * 0.72]]), { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(cx, headCy, headR, headR * 0.9),
        ell(cx - headR * 0.36, headCy - headR * 0.04, headR * 0.2, headR * 0.24, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        ell(cx + headR * 0.36, headCy - headR * 0.04, headR * 0.2, headR * 0.24, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        pupil(cx - headR * 0.36, headCy - headR * 0.04, headR * 0.09),
        pupil(cx + headR * 0.36, headCy - headR * 0.04, headR * 0.09),
        ell(cx, headCy + headR * 0.36, headR * 0.34, headR * 0.22, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(polyPoints([[cx - headR * 0.1, headCy + headR * 0.28], [cx + headR * 0.1, headCy + headR * 0.28], [cx, headCy + headR * 0.42]]), { fill: ink, fillOpacity: clamp(opacity * 0.85, 0, 1), strokeWidth: 0 }),
        strokeLine(cx - headR * 0.42, headCy + headR * 0.36, cx - headR * 0.86, headCy + headR * 0.3, { strokeWidth: Math.max(0.9, sw * 0.6), opacity: clamp(opacity * 0.7, 0, 1) }),
        strokeLine(cx - headR * 0.42, headCy + headR * 0.46, cx - headR * 0.86, headCy + headR * 0.5, { strokeWidth: Math.max(0.9, sw * 0.6), opacity: clamp(opacity * 0.7, 0, 1) }),
        strokeLine(cx + headR * 0.42, headCy + headR * 0.36, cx + headR * 0.86, headCy + headR * 0.3, { strokeWidth: Math.max(0.9, sw * 0.6), opacity: clamp(opacity * 0.7, 0, 1) }),
        strokeLine(cx + headR * 0.42, headCy + headR * 0.46, cx + headR * 0.86, headCy + headR * 0.5, { strokeWidth: Math.max(0.9, sw * 0.6), opacity: clamp(opacity * 0.7, 0, 1) }),
        ell(cx - CW * 0.12, Y0 + CH * 0.93, CW * 0.09, CH * 0.045, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        ell(cx + CW * 0.12, Y0 + CH * 0.93, CW * 0.09, CH * 0.045, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
      ];
    }

    case "owl": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.56;
      const R = Math.min(CW, CH);
      return [
        strokeLine(X0 + CW * 0.02, Y0 + CH * 0.9, X0 + CW * 0.98, Y0 + CH * 0.88, { strokeWidth: Math.max(2, sw * 1.8) }),
        ell(cx, cy, R * 0.36, R * 0.4),
        poly(polyPoints([[cx - R * 0.3, cy - R * 0.28], [cx - R * 0.34, cy - R * 0.46], [cx - R * 0.14, cy - R * 0.36]])),
        poly(polyPoints([[cx + R * 0.3, cy - R * 0.28], [cx + R * 0.34, cy - R * 0.46], [cx + R * 0.14, cy - R * 0.36]])),
        ell(cx - R * 0.3, cy + R * 0.06, R * 0.1, R * 0.22, { fill: spec.stroke, fillOpacity: midO }),
        ell(cx + R * 0.3, cy + R * 0.06, R * 0.1, R * 0.22, { fill: spec.stroke, fillOpacity: midO }),
        ell(cx, cy + R * 0.16, R * 0.2, R * 0.2, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        strokeLine(cx - R * 0.08, cy + R * 0.12, cx + R * 0.08, cy + R * 0.12, { stroke: ink, strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.5, 0, 1) }),
        strokeLine(cx - R * 0.08, cy + R * 0.2, cx + R * 0.08, cy + R * 0.2, { stroke: ink, strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.5, 0, 1) }),
        strokeLine(cx - R * 0.06, cy + R * 0.28, cx + R * 0.06, cy + R * 0.28, { stroke: ink, strokeWidth: Math.max(0.8, sw * 0.6), opacity: clamp(opacity * 0.5, 0, 1) }),
        ell(cx - R * 0.15, cy - R * 0.12, R * 0.14, R * 0.14, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.85, 0, 1) }),
        ell(cx + R * 0.15, cy - R * 0.12, R * 0.14, R * 0.14, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.85, 0, 1) }),
        pupil(cx - R * 0.15, cy - R * 0.12, R * 0.07),
        pupil(cx + R * 0.15, cy - R * 0.12, R * 0.07),
        dot(cx - R * 0.17, cy - R * 0.15, R * 0.025, { opacity: clamp(opacity * 0.95, 0, 1) }),
        dot(cx + R * 0.13, cy - R * 0.15, R * 0.025, { opacity: clamp(opacity * 0.95, 0, 1) }),
        poly(polyPoints([[cx - R * 0.06, cy + R * 0.04], [cx + R * 0.06, cy + R * 0.04], [cx, cy + R * 0.16]]), { fill: ink, fillOpacity: clamp(opacity * 0.75, 0, 1), strokeWidth: 0 }),
        strokeLine(cx - R * 0.12, cy + R * 0.36, cx - R * 0.12, Y0 + CH * 0.9, { strokeWidth: Math.max(1.4, sw) }),
        strokeLine(cx + R * 0.12, cy + R * 0.36, cx + R * 0.12, Y0 + CH * 0.9, { strokeWidth: Math.max(1.4, sw) }),
      ];
    }

    case "wizard": {
      const cx = X0 + CW * 0.46;
      const hatBrimY = Y0 + CH * 0.3;
      return [
        strokeLine(X0 + CW * 0.9, Y0 + CH * 0.3, X0 + CW * 0.88, Y0 + CH * 0.98, { strokeWidth: Math.max(1.8, sw * 1.5) }),
        poly(burstPoints(X0 + CW * 0.9, Y0 + CH * 0.24, Math.min(CW, CH) * 0.1, Math.min(CW, CH) * 0.1, 5, 0.45), { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1) }),
        poly(polyPoints([
          [cx - CW * 0.2, Y0 + CH * 0.56],
          [cx + CW * 0.2, Y0 + CH * 0.56],
          [cx + CW * 0.32, Y0 + CH * 0.96],
          [cx - CW * 0.32, Y0 + CH * 0.96],
        ])),
        poly(polyPoints([
          [cx, Y0 + CH * 0.64],
          [cx + CW * 0.04, Y0 + CH * 0.72],
          [cx + CW * 0.12, Y0 + CH * 0.73],
          [cx + CW * 0.06, Y0 + CH * 0.79],
          [cx + CW * 0.08, Y0 + CH * 0.87],
          [cx, Y0 + CH * 0.82],
          [cx - CW * 0.08, Y0 + CH * 0.87],
          [cx - CW * 0.06, Y0 + CH * 0.79],
          [cx - CW * 0.12, Y0 + CH * 0.73],
          [cx - CW * 0.04, Y0 + CH * 0.72],
        ]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        ell(cx, Y0 + CH * 0.42, CW * 0.14, CH * 0.11, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.7, 0, 1) }),
        pupil(cx - CW * 0.055, Y0 + CH * 0.41, Math.min(CW, CH) * 0.022),
        pupil(cx + CW * 0.055, Y0 + CH * 0.41, Math.min(CW, CH) * 0.022),
        poly(polyPoints([
          [cx - CW * 0.14, Y0 + CH * 0.46],
          [cx + CW * 0.14, Y0 + CH * 0.46],
          [cx + CW * 0.1, Y0 + CH * 0.58],
          [cx, Y0 + CH * 0.64],
          [cx - CW * 0.1, Y0 + CH * 0.58],
        ]), { fill: spec.stroke, fillOpacity: clamp(opacity * 0.6, 0, 1) }),
        poly(polyPoints([
          [cx - CW * 0.17, hatBrimY],
          [cx + CW * 0.17, hatBrimY],
          [cx + CW * 0.14, Y0 + CH * 0.18],
          [cx - CW * 0.02, Y0 + CH * 0.03],
        ])),
        ell(cx, hatBrimY, CW * 0.3, CH * 0.045),
        box(cx - CW * 0.155, hatBrimY - CH * 0.055, CW * 0.3, CH * 0.04, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(burstPoints(cx + CW * 0.02, Y0 + CH * 0.16, Math.min(CW, CH) * 0.045, Math.min(CW, CH) * 0.045, 5, 0.45), { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1), strokeWidth: 0 }),
      ];
    }

    case "knight": {
      const cx = X0 + CW * 0.5;
      const helmTop = Y0 + CH * 0.14;
      const helmH = CH * 0.3;
      const helmW = CW * 0.44;
      return [
        poly(ovalPoints(cx + CW * 0.05, Y0 + CH * 0.14, CW * 0.16, CH * 0.08, 18, -0.5), { fill: spec.stroke, fillOpacity: midO }),
        box(cx - CW * 0.34, Y0 + CH * 0.46, CW * 0.68, CH * 0.48, { rx: CW * 0.12 }),
        box(cx - CW * 0.3, Y0 + CH * 0.82, CW * 0.6, CH * 0.06, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(cx - CW * 0.12, Y0 + CH * 0.54, CW * 0.24, CH * 0.16, { rx: CW * 0.03, fill: spec.stroke, fillOpacity: midO }),
        poly(polyPoints([
          [cx, Y0 + CH * 0.56],
          [cx + CW * 0.08, Y0 + CH * 0.6],
          [cx + CW * 0.07, Y0 + CH * 0.68],
          [cx, Y0 + CH * 0.74],
          [cx - CW * 0.07, Y0 + CH * 0.68],
          [cx - CW * 0.08, Y0 + CH * 0.6],
        ]), { fill: spec.fill, fillOpacity: opacity, stroke: spec.stroke }),
        ell(cx - CW * 0.37, Y0 + CH * 0.52, CW * 0.12, CH * 0.08),
        ell(cx + CW * 0.37, Y0 + CH * 0.52, CW * 0.12, CH * 0.08),
        box(cx - helmW / 2, helmTop, helmW, helmH, { rx: helmW * 0.35 }),
        box(cx - helmW * 0.34, helmTop + helmH * 0.34, helmW * 0.68, helmH * 0.4, { rx: helmH * 0.12, fill: ink, fillOpacity: clamp(opacity * 0.72, 0, 1), stroke: spec.stroke }),
        strokeLine(cx, helmTop + helmH * 0.36, cx, helmTop + helmH * 0.72, { strokeWidth: Math.max(1.2, sw * 0.9), opacity }),
        strokeLine(cx - helmW * 0.26, helmTop + helmH * 0.5, cx + helmW * 0.26, helmTop + helmH * 0.5, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.75, 0, 1) }),
        ell(cx - helmW * 0.26, helmTop + helmH * 0.2, helmW * 0.1, helmH * 0.1, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.95, Y0 + CH * 0.38, X0 + CW * 0.95, Y0 + CH * 0.9, { strokeWidth: Math.max(2, sw * 1.6) }),
        strokeLine(X0 + CW * 0.89, Y0 + CH * 0.68, X0 + CW, Y0 + CH * 0.68, { strokeWidth: Math.max(2, sw * 1.6) }),
      ];
    }

    case "explorer": {
      const cx = X0 + CW * 0.5;
      const headCy = Y0 + CH * 0.34;
      const headR = Math.min(CW * 0.2, CH * 0.17);
      return [
        box(X0 + CW * 0.06, Y0 + CH * 0.54, CW * 0.22, CH * 0.28, { rx: CW * 0.05, fill: spec.stroke, fillOpacity: midO }),
        strokeLine(X0 + CW * 0.95, Y0 + CH * 0.5, X0 + CW * 0.9, Y0 + CH * 0.98, { strokeWidth: Math.max(1.8, sw * 1.5) }),
        box(cx - CW * 0.26, Y0 + CH * 0.54, CW * 0.52, CH * 0.4, { rx: CW * 0.1 }),
        strokeLine(cx, Y0 + CH * 0.56, cx, Y0 + CH * 0.92, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.65, 0, 1) }),
        box(cx - CW * 0.2, Y0 + CH * 0.8, CW * 0.4, CH * 0.06, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(cx - CW * 0.2, Y0 + CH * 0.5, CW * 0.4, CH * 0.08, { rx: CH * 0.03, fill: spec.stroke, fillOpacity: midO }),
        ell(cx, headCy, headR, headR, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.75, 0, 1) }),
        pupil(cx - headR * 0.36, headCy + headR * 0.06, headR * 0.16),
        pupil(cx + headR * 0.36, headCy + headR * 0.06, headR * 0.16),
        box(cx - headR * 0.82, headCy - headR * 1.32, headR * 1.64, headR * 0.9, { rx: headR * 0.24 }),
        ell(cx, headCy - headR * 0.5, headR * 1.7, headR * 0.3),
        box(cx - headR * 0.8, headCy - headR * 0.82, headR * 1.6, headR * 0.18, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        dot(cx - CW * 0.12, Y0 + CH * 0.7, Math.min(CW, CH) * 0.045),
        pupil(cx - CW * 0.12, Y0 + CH * 0.7, Math.min(CW, CH) * 0.02),
      ];
    }

    case "ghost": {
      const cx = X0 + CW * 0.5;
      const topY = Y0 + CH * 0.1;
      const bottomY = Y0 + CH * 0.92;
      const bodyR = Math.min(CW * 0.34, CH * 0.32);
      const dome = sampleArc(cx, topY + bodyR, bodyR, bodyR, Math.PI, Math.PI * 2, 22);
      const waves: PaintPoint[] = [];
      const n = 4;
      for (let i = 0; i <= n * 2; i += 1) {
        const x = cx + bodyR - (2 * bodyR * i) / (n * 2);
        const y = bottomY - (i % 2 === 0 ? 0 : CH * 0.08);
        waves.push([x, y]);
      }
      return [
        ell(cx - bodyR * 0.86, topY + bodyR * 1.6, bodyR * 0.3, bodyR * 0.18, { fill: spec.fill, fillOpacity: opacity }),
        ell(cx + bodyR * 0.86, topY + bodyR * 1.6, bodyR * 0.3, bodyR * 0.18, { fill: spec.fill, fillOpacity: opacity }),
        poly(polyPoints([...dome, [cx + bodyR, bottomY], ...waves, [cx - bodyR, topY + bodyR]])),
        ell(cx - bodyR * 0.36, topY + bodyR * 0.95, bodyR * 0.18, bodyR * 0.24, { fill: ink, fillOpacity: clamp(opacity * 0.8, 0, 1), stroke: "none", strokeWidth: 0 }),
        ell(cx + bodyR * 0.36, topY + bodyR * 0.95, bodyR * 0.18, bodyR * 0.24, { fill: ink, fillOpacity: clamp(opacity * 0.8, 0, 1), stroke: "none", strokeWidth: 0 }),
        dot(cx - bodyR * 0.32, topY + bodyR * 0.9, bodyR * 0.06, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(cx + bodyR * 0.4, topY + bodyR * 0.9, bodyR * 0.06, { opacity: clamp(opacity * 0.9, 0, 1) }),
        ell(cx, topY + bodyR * 1.5, bodyR * 0.16, bodyR * 0.2, { fill: ink, fillOpacity: clamp(opacity * 0.7, 0, 1), stroke: "none", strokeWidth: 0 }),
        ell(cx - bodyR * 0.46, topY + bodyR * 0.5, bodyR * 0.14, bodyR * 0.1, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        dot(cx + bodyR * 0.55, topY + bodyR * 0.32, bodyR * 0.07, { opacity: clamp(opacity * 0.7, 0, 1) }),
      ];
    }

    case "fairy": {
      const cx = X0 + CW * 0.5;
      const headCy = Y0 + CH * 0.25;
      const headR = Math.min(CW * 0.16, CH * 0.14);
      return [
        poly(ovalPoints(cx - CW * 0.2, Y0 + CH * 0.46, CW * 0.2, CH * 0.2, 18, -0.4), { fill: spec.stroke, fillOpacity: clamp(hiO * 1.1, 0, 1) }),
        poly(ovalPoints(cx + CW * 0.2, Y0 + CH * 0.46, CW * 0.2, CH * 0.2, 18, 0.4), { fill: spec.stroke, fillOpacity: clamp(hiO * 1.1, 0, 1) }),
        poly(ovalPoints(cx - CW * 0.16, Y0 + CH * 0.64, CW * 0.14, CH * 0.14, 16, 0.45), { fill: spec.stroke, fillOpacity: clamp(hiO * 0.9, 0, 1) }),
        poly(ovalPoints(cx + CW * 0.16, Y0 + CH * 0.64, CW * 0.14, CH * 0.14, 16, -0.45), { fill: spec.stroke, fillOpacity: clamp(hiO * 0.9, 0, 1) }),
        poly(polyPoints([
          [cx - CW * 0.07, Y0 + CH * 0.42],
          [cx + CW * 0.07, Y0 + CH * 0.42],
          [cx + CW * 0.22, Y0 + CH * 0.84],
          [cx - CW * 0.22, Y0 + CH * 0.84],
        ])),
        poly(polyPoints([
          [cx - CW * 0.17, Y0 + CH * 0.78],
          [cx + CW * 0.17, Y0 + CH * 0.78],
          [cx + CW * 0.22, Y0 + CH * 0.84],
          [cx - CW * 0.22, Y0 + CH * 0.84],
        ]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        strokeLine(cx - CW * 0.07, Y0 + CH * 0.84, cx - CW * 0.09, Y0 + CH * 0.96, { strokeWidth: Math.max(1.4, sw) }),
        strokeLine(cx + CW * 0.07, Y0 + CH * 0.84, cx + CW * 0.09, Y0 + CH * 0.96, { strokeWidth: Math.max(1.4, sw) }),
        ell(cx, headCy, headR, headR, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.75, 0, 1) }),
        poly(ovalPoints(cx, headCy - headR * 0.62, headR * 1.05, headR * 0.52, 16)),
        pupil(cx - headR * 0.34, headCy + headR * 0.08, headR * 0.16),
        pupil(cx + headR * 0.34, headCy + headR * 0.08, headR * 0.16),
        strokeLine(X0 + CW * 0.78, Y0 + CH * 0.72, X0 + CW * 0.86, Y0 + CH * 0.46, { strokeWidth: Math.max(1.6, sw * 1.2) }),
        poly(burstPoints(X0 + CW * 0.87, Y0 + CH * 0.42, Math.min(CW, CH) * 0.075, Math.min(CW, CH) * 0.075, 5, 0.45), { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1) }),
        dot(X0 + CW * 0.08, Y0 + CH * 0.16, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.85, 0, 1) }),
        dot(X0 + CW * 0.9, Y0 + CH * 0.16, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.85, 0, 1) }),
        dot(X0 + CW * 0.1, Y0 + CH * 0.72, Math.min(CW, CH) * 0.026, { opacity: clamp(opacity * 0.7, 0, 1) }),
      ];
    }

    case "penguin": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.54;
      const R = Math.min(CW, CH);
      return [
        ell(cx - R * 0.16, Y0 + CH * 0.94, R * 0.14, R * 0.055),
        ell(cx + R * 0.16, Y0 + CH * 0.94, R * 0.14, R * 0.055),
        ell(cx - R * 0.31, cy + R * 0.08, R * 0.09, R * 0.22, { fill: spec.stroke, fillOpacity: midO }),
        ell(cx + R * 0.31, cy + R * 0.08, R * 0.09, R * 0.22, { fill: spec.stroke, fillOpacity: midO }),
        ell(cx, cy, R * 0.32, R * 0.43),
        ell(cx, cy + R * 0.1, R * 0.23, R * 0.31, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.82, 0, 1), strokeWidth: 0 }),
        ell(cx - R * 0.08, cy + R * 0.02, R * 0.05, R * 0.16, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(cx - R * 0.13, cy - R * 0.16, R * 0.1, R * 0.12, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1) }),
        ell(cx + R * 0.13, cy - R * 0.16, R * 0.1, R * 0.12, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1) }),
        pupil(cx - R * 0.12, cy - R * 0.16, R * 0.05),
        pupil(cx + R * 0.12, cy - R * 0.16, R * 0.05),
        dot(cx - R * 0.14, cy - R * 0.19, R * 0.018, { opacity: clamp(opacity * 0.95, 0, 1) }),
        dot(cx + R * 0.1, cy - R * 0.19, R * 0.018, { opacity: clamp(opacity * 0.95, 0, 1) }),
        poly(polyPoints([[cx - R * 0.07, cy - R * 0.03], [cx + R * 0.07, cy - R * 0.03], [cx, cy + R * 0.1]]), { fill: ink, fillOpacity: clamp(opacity * 0.78, 0, 1), strokeWidth: 0 }),
      ];
    }

    case "monster": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.58;
      const R = Math.min(CW, CH);
      return [
        poly(polyPoints([[cx - R * 0.3, cy - R * 0.24], [cx - R * 0.4, cy - R * 0.46], [cx - R * 0.14, cy - R * 0.36]])),
        poly(polyPoints([[cx + R * 0.3, cy - R * 0.24], [cx + R * 0.4, cy - R * 0.46], [cx + R * 0.14, cy - R * 0.36]])),
        ell(cx - R * 0.35, cy + R * 0.1, R * 0.1, R * 0.075),
        ell(cx + R * 0.35, cy + R * 0.1, R * 0.1, R * 0.075),
        ell(cx - R * 0.18, Y0 + CH * 0.95, R * 0.13, R * 0.055),
        ell(cx + R * 0.18, Y0 + CH * 0.95, R * 0.13, R * 0.055),
        ell(cx, cy, R * 0.38, R * 0.4),
        dot(cx - R * 0.26, cy + R * 0.24, R * 0.055, { opacity: clamp(opacity * 0.7, 0, 1) }),
        dot(cx + R * 0.27, cy + R * 0.2, R * 0.042, { opacity: clamp(opacity * 0.65, 0, 1) }),
        ell(cx - R * 0.15, cy - R * 0.1, R * 0.12, R * 0.12, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1) }),
        ell(cx + R * 0.15, cy - R * 0.1, R * 0.12, R * 0.12, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1) }),
        ell(cx, cy - R * 0.26, R * 0.09, R * 0.09, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1) }),
        pupil(cx - R * 0.15, cy - R * 0.1, R * 0.055),
        pupil(cx + R * 0.15, cy - R * 0.1, R * 0.055),
        pupil(cx, cy - R * 0.26, R * 0.042),
        ell(cx, cy + R * 0.16, R * 0.18, R * 0.11, { fill: ink, fillOpacity: clamp(opacity * 0.78, 0, 1), stroke: spec.stroke }),
        poly(polyPoints([[cx - R * 0.1, cy + R * 0.08], [cx - R * 0.05, cy + R * 0.08], [cx - R * 0.075, cy + R * 0.14]]), { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1), strokeWidth: 0 }),
        poly(polyPoints([[cx + R * 0.05, cy + R * 0.08], [cx + R * 0.1, cy + R * 0.08], [cx + R * 0.075, cy + R * 0.14]]), { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1), strokeWidth: 0 }),
        ell(cx - R * 0.22, cy - R * 0.24, R * 0.08, R * 0.05, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    /* --- Escenarios ------------------------------------------------------- */
    case "castle": {
      const baseY = Y0 + CH * 0.96;
      const towerW = CW * 0.18;
      const wallTop = Y0 + CH * 0.46;
      const turret = (x: number, top: number, hT: number): ShapePaint[] => [
        box(x, top, towerW, hT, { rx: CW * 0.015 }),
        box(x - towerW * 0.06, top - CH * 0.05, towerW * 0.3, CH * 0.07, { rx: CW * 0.012 }),
        box(x + towerW * 0.38, top - CH * 0.05, towerW * 0.3, CH * 0.07, { rx: CW * 0.012 }),
        box(x + towerW * 0.82, top - CH * 0.05, towerW * 0.3, CH * 0.07, { rx: CW * 0.012 }),
      ];
      return [
        poly(polyPoints([[X0 + CW * 0.11, Y0 + CH * 0.12], [X0 + CW * 0.2, Y0 + CH * 0.17], [X0 + CW * 0.11, Y0 + CH * 0.22]]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(polyPoints([[X0 + CW * 0.89, Y0 + CH * 0.12], [X0 + CW * 0.8, Y0 + CH * 0.17], [X0 + CW * 0.89, Y0 + CH * 0.22]]), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.11, Y0 + CH * 0.12, X0 + CW * 0.11, Y0 + CH * 0.28, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.89, Y0 + CH * 0.12, X0 + CW * 0.89, Y0 + CH * 0.28, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        ...turret(X0 + CW * 0.03, Y0 + CH * 0.26, baseY - (Y0 + CH * 0.26)),
        ...turret(X0 + CW * 0.79, Y0 + CH * 0.26, baseY - (Y0 + CH * 0.26)),
        box(X0 + CW * 0.2, wallTop, CW * 0.6, baseY - wallTop, { rx: CW * 0.01 }),
        box(X0 + CW * 0.22, wallTop - CH * 0.055, CW * 0.12, CH * 0.075, { rx: CW * 0.01 }),
        box(X0 + CW * 0.44, wallTop - CH * 0.055, CW * 0.12, CH * 0.075, { rx: CW * 0.01 }),
        box(X0 + CW * 0.66, wallTop - CH * 0.055, CW * 0.12, CH * 0.075, { rx: CW * 0.01 }),
        box(X0 + CW * 0.41, Y0 + CH * 0.62, CW * 0.18, baseY - (Y0 + CH * 0.62), { rx: CW * 0.08, fill: ink, fillOpacity: clamp(opacity * 0.72, 0, 1), stroke: spec.stroke }),
        box(X0 + CW * 0.095, Y0 + CH * 0.42, CW * 0.05, CH * 0.1, { rx: CW * 0.025, fill: ink, fillOpacity: clamp(opacity * 0.7, 0, 1), strokeWidth: 0 }),
        box(X0 + CW * 0.855, Y0 + CH * 0.42, CW * 0.05, CH * 0.1, { rx: CW * 0.025, fill: ink, fillOpacity: clamp(opacity * 0.7, 0, 1), strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.26, Y0 + CH * 0.66, X0 + CW * 0.38, Y0 + CH * 0.66, { strokeWidth: Math.max(0.7, sw * 0.5), opacity: clamp(opacity * 0.4, 0, 1) }),
        strokeLine(X0 + CW * 0.62, Y0 + CH * 0.66, X0 + CW * 0.74, Y0 + CH * 0.66, { strokeWidth: Math.max(0.7, sw * 0.5), opacity: clamp(opacity * 0.4, 0, 1) }),
        strokeLine(X0 + CW * 0.27, Y0 + CH * 0.8, X0 + CW * 0.38, Y0 + CH * 0.8, { strokeWidth: Math.max(0.7, sw * 0.5), opacity: clamp(opacity * 0.35, 0, 1) }),
        strokeLine(X0 + CW * 0.62, Y0 + CH * 0.8, X0 + CW * 0.73, Y0 + CH * 0.8, { strokeWidth: Math.max(0.7, sw * 0.5), opacity: clamp(opacity * 0.35, 0, 1) }),
      ];
    }

    case "island": {
      const cx = X0 + CW * 0.5;
      const baseY = Y0 + CH * 0.82;
      return [
        dot(X0 + CW * 0.84, Y0 + CH * 0.18, Math.min(CW, CH) * 0.085, { opacity: clamp(opacity * 0.85, 0, 1) }),
        strokeLine(cx + CW * 0.06, baseY - CH * 0.16, cx + CW * 0.16, Y0 + CH * 0.32, { strokeWidth: Math.max(2.6, sw * 2.4) }),
        poly(leafPoints(cx + CW * 0.16, Y0 + CH * 0.3, cx - CW * 0.14, Y0 + CH * 0.22, CH * 0.1, 10)),
        poly(leafPoints(cx + CW * 0.16, Y0 + CH * 0.3, cx + CW * 0.46, Y0 + CH * 0.26, CH * 0.1, 10)),
        poly(leafPoints(cx + CW * 0.16, Y0 + CH * 0.3, cx - CW * 0.04, Y0 + CH * 0.48, CH * 0.08, 10)),
        poly(leafPoints(cx + CW * 0.16, Y0 + CH * 0.3, cx + CW * 0.36, Y0 + CH * 0.46, CH * 0.08, 10)),
        poly(polyPoints([
          [X0 + CW * 0.14, baseY + CH * 0.04],
          [X0 + CW * 0.24, baseY - CH * 0.12],
          [X0 + CW * 0.56, baseY - CH * 0.18],
          [X0 + CW * 0.82, baseY - CH * 0.08],
          [X0 + CW * 0.94, baseY + CH * 0.04],
        ])),
        ell(cx - CW * 0.1, baseY - CH * 0.06, CW * 0.16, CH * 0.04, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.04, Y0 + CH * 0.9, X0 + CW * 0.2, Y0 + CH * 0.9, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.78, Y0 + CH * 0.9, X0 + CW * 0.97, Y0 + CH * 0.9, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.08, Y0 + CH * 0.97, X0 + CW * 0.3, Y0 + CH * 0.97, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(X0 + CW * 0.68, Y0 + CH * 0.97, X0 + CW * 0.9, Y0 + CH * 0.97, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
      ];
    }

    case "city": {
      const baseY = Y0 + CH * 0.94;
      const bld = (x: number, top: number, wB: number, winRows: number, winCols: number): ShapePaint[] => {
        const out: ShapePaint[] = [box(X0 + CW * x, Y0 + CH * top, CW * wB, baseY - (Y0 + CH * top), { rx: CW * 0.012 })];
        const gapX = (CW * wB) / (winCols + 1);
        const regionH = baseY - (Y0 + CH * top);
        for (let r = 0; r < winRows; r += 1) {
          for (let c = 0; c < winCols; c += 1) {
            out.push(dot(
              X0 + CW * x + gapX * (c + 1),
              Y0 + CH * top + regionH * (0.16 + (0.7 * r) / Math.max(1, winRows - 1)),
              Math.min(CW, CH) * 0.022,
              { opacity: clamp(opacity * (0.62 + 0.2 * ((r + c) % 2)), 0, 1) },
            ));
          }
        }
        return out;
      };
      return [
        dot(X0 + CW * 0.86, Y0 + CH * 0.14, Math.min(CW, CH) * 0.075, { opacity: clamp(opacity * 0.85, 0, 1) }),
        ell(X0 + CW * 0.16, Y0 + CH * 0.14, CW * 0.1, CH * 0.055, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(X0 + CW * 0.24, Y0 + CH * 0.12, CW * 0.07, CH * 0.05, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ell(X0 + CW * 0.58, Y0 + CH * 0.2, CW * 0.09, CH * 0.045, { fill: spec.stroke, fillOpacity: clamp(hiO * 0.8, 0, 1), strokeWidth: 0 }),
        ...bld(0.03, 0.42, 0.17, 3, 2),
        ...bld(0.22, 0.24, 0.2, 4, 2),
        ...bld(0.44, 0.5, 0.15, 2, 2),
        ...bld(0.61, 0.16, 0.21, 5, 3),
        ...bld(0.84, 0.38, 0.14, 3, 1),
        strokeLine(X0 + CW * 0.715, Y0 + CH * 0.16, X0 + CW * 0.715, Y0 + CH * 0.06, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.02, baseY, X0 + CW * 0.98, baseY, { strokeWidth: Math.max(1.4, sw * 1.1) }),
      ];
    }

    case "bridge": {
      const deckY = Y0 + CH * 0.42;
      const deckH = CH * 0.1;
      const waterY = Y0 + CH * 0.86;
      return [
        strokeLine(X0 + CW * 0.04, waterY, X0 + CW * 0.24, waterY, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.76, waterY, X0 + CW * 0.96, waterY, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.12, Y0 + CH * 0.95, X0 + CW * 0.34, Y0 + CH * 0.95, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(X0 + CW * 0.66, Y0 + CH * 0.95, X0 + CW * 0.88, Y0 + CH * 0.95, { strokeWidth: Math.max(1, sw * 0.7), opacity: clamp(opacity * 0.6, 0, 1) }),
        poly(arcBandPoints(X0 + CW * 0.5, deckY + deckH, CW * 0.28, CW * 0.2, Math.PI * 0.08, Math.PI * 0.92, 24)),
        box(X0 + CW * 0.1, deckY + deckH, CW * 0.08, Y0 + CH * 0.96 - (deckY + deckH), { rx: CW * 0.02 }),
        box(X0 + CW * 0.82, deckY + deckH, CW * 0.08, Y0 + CH * 0.96 - (deckY + deckH), { rx: CW * 0.02 }),
        box(X0 + CW * 0.02, deckY, CW * 0.96, deckH, { rx: deckH * 0.3 }),
        box(X0 + CW * 0.06, deckY + deckH * 0.28, CW * 0.88, deckH * 0.22, { rx: deckH * 0.11, fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ...[0.12, 0.3, 0.5, 0.7, 0.88].map((t) => strokeLine(X0 + CW * t, deckY, X0 + CW * t, deckY - CH * 0.14, { strokeWidth: Math.max(1.2, sw * 0.9) })),
        strokeLine(X0 + CW * 0.08, deckY - CH * 0.14, X0 + CW * 0.92, deckY - CH * 0.14, { strokeWidth: Math.max(1.2, sw * 0.9) }),
        strokeLine(X0 + CW * 0.12, deckY - CH * 0.05, X0 + CW * 0.88, deckY - CH * 0.05, { strokeWidth: Math.max(0.7, sw * 0.5), opacity: clamp(opacity * 0.5, 0, 1) }),
      ];
    }

    case "camp": {
      const groundY = Y0 + CH * 0.9;
      return [
        dot(X0 + CW * 0.84, Y0 + CH * 0.14, Math.min(CW, CH) * 0.06, { opacity: clamp(opacity * 0.85, 0, 1) }),
        dot(X0 + CW * 0.12, Y0 + CH * 0.12, Math.min(CW, CH) * 0.025, { opacity: clamp(opacity * 0.7, 0, 1) }),
        dot(X0 + CW * 0.72, Y0 + CH * 0.08, Math.min(CW, CH) * 0.022, { opacity: clamp(opacity * 0.65, 0, 1) }),
        poly(polyPoints([[X0 + CW * 0.5, groundY], [X0 + CW * 0.76, Y0 + CH * 0.24], [X0 + CW * 0.98, groundY]]), { fillOpacity: clamp(opacity * 0.42, 0, 1) }),
        poly(polyPoints([[X0, groundY], [X0 + CW, groundY], [X0 + CW, Y0 + CH * 0.96], [X0, Y0 + CH * 0.96]])),
        poly(polyPoints([[X0 + CW * 0.18, groundY], [X0 + CW * 0.4, Y0 + CH * 0.3], [X0 + CW * 0.64, groundY]])),
        poly(polyPoints([[X0 + CW * 0.33, groundY], [X0 + CW * 0.4, Y0 + CH * 0.48], [X0 + CW * 0.48, groundY]]), { fill: ink, fillOpacity: clamp(opacity * 0.68, 0, 1), strokeWidth: 0 }),
        poly(polyPoints([[X0 + CW * 0.4, Y0 + CH * 0.3], [X0 + CW * 0.52, groundY], [X0 + CW * 0.44, groundY]]), { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.4, Y0 + CH * 0.3, X0 + CW * 0.66, groundY, { strokeWidth: Math.max(0.9, sw * 0.6), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(X0 + CW * 0.74, groundY, X0 + CW * 0.84, groundY - CH * 0.06, { stroke: ink, strokeWidth: Math.max(2, sw * 1.6), opacity: clamp(opacity * 0.75, 0, 1) }),
        strokeLine(X0 + CW * 0.84, groundY, X0 + CW * 0.74, groundY - CH * 0.06, { stroke: ink, strokeWidth: Math.max(2, sw * 1.6), opacity: clamp(opacity * 0.75, 0, 1) }),
        poly(polyPoints([
          [X0 + CW * 0.79, groundY - CH * 0.04],
          [X0 + CW * 0.74, groundY - CH * 0.16],
          [X0 + CW * 0.79, groundY - CH * 0.12],
          [X0 + CW * 0.82, groundY - CH * 0.24],
          [X0 + CW * 0.86, groundY - CH * 0.12],
          [X0 + CW * 0.83, groundY - CH * 0.16],
        ]), { fill: spec.stroke, fillOpacity: midO }),
        dot(X0 + CW * 0.8, groundY - CH * 0.1, Math.min(CW, CH) * 0.035, { fill: spec.stroke, opacity: clamp(opacity * 0.95, 0, 1) }),
      ];
    }

    case "planet": {
      const cx = X0 + CW * 0.5;
      const cy = Y0 + CH * 0.5;
      const R = Math.min(CW, CH) * 0.36;
      const ringRx = R * 1.62;
      const ringRy = R * 0.42;
      const tilt = -0.24;
      const ringPoint = (a: number, k: number): PaintPoint => {
        const px = Math.cos(a) * ringRx * k;
        const py = Math.sin(a) * ringRy * k;
        return [cx + px * Math.cos(tilt) - py * Math.sin(tilt), cy + px * Math.sin(tilt) + py * Math.cos(tilt)];
      };
      const ringSegs = (a0: number, a1: number, k: number, steps: number): ShapePaintLine[] => {
        const out: ShapePaintLine[] = [];
        for (let i = 0; i < steps; i += 1) {
          const p0 = ringPoint(a0 + ((a1 - a0) * i) / steps, k);
          const p1 = ringPoint(a0 + ((a1 - a0) * (i + 1)) / steps, k);
          out.push(strokeLine(p0[0], p0[1], p1[0], p1[1], { strokeWidth: Math.max(2, R * 0.12), opacity: clamp(opacity * 0.85, 0, 1) }));
        }
        return out;
      };
      return [
        dot(X0 + CW * 0.12, Y0 + CH * 0.16, Math.min(CW, CH) * 0.025, { opacity: clamp(opacity * 0.7, 0, 1) }),
        dot(X0 + CW * 0.9, Y0 + CH * 0.82, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.7, 0, 1) }),
        ...ringSegs(Math.PI, TAU, 1, 18),
        ell(cx, cy, R, R),
        ell(cx, cy - R * 0.32, R * 0.8, R * 0.12, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        ell(cx, cy, R * 0.9, R * 0.14, { fill: spec.stroke, fillOpacity: clamp(hiO * 0.9, 0, 1), strokeWidth: 0 }),
        ell(cx, cy + R * 0.34, R * 0.78, R * 0.12, { fill: spec.stroke, fillOpacity: clamp(midO * 0.8, 0, 1), strokeWidth: 0 }),
        ell(cx - R * 0.36, cy - R * 0.44, R * 0.26, R * 0.16, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        ...ringSegs(0, Math.PI, 1, 18),
        ...ringSegs(0, Math.PI, 0.78, 12),
      ];
    }

    case "factory": {
      const baseY = Y0 + CH * 0.94;
      const bodyTop = Y0 + CH * 0.5;
      return [
        dot(X0 + CW * 0.3, Y0 + CH * 0.14, Math.min(CW, CH) * 0.075, { opacity: clamp(opacity * 0.55, 0, 1) }),
        dot(X0 + CW * 0.38, Y0 + CH * 0.1, Math.min(CW, CH) * 0.095, { opacity: clamp(opacity * 0.5, 0, 1) }),
        dot(X0 + CW * 0.72, Y0 + CH * 0.16, Math.min(CW, CH) * 0.065, { opacity: clamp(opacity * 0.5, 0, 1) }),
        box(X0 + CW * 0.26, Y0 + CH * 0.22, CW * 0.1, CH * 0.34, { rx: CW * 0.02 }),
        box(X0 + CW * 0.68, Y0 + CH * 0.26, CW * 0.09, CH * 0.3, { rx: CW * 0.02 }),
        box(X0 + CW * 0.24, Y0 + CH * 0.22, CW * 0.14, CH * 0.06, { rx: CW * 0.015, fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(X0 + CW * 0.665, Y0 + CH * 0.26, CW * 0.12, CH * 0.055, { rx: CW * 0.015, fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(polyPoints([[X0 + CW * 0.04, bodyTop], [X0 + CW * 0.26, Y0 + CH * 0.28], [X0 + CW * 0.26, bodyTop]])),
        poly(polyPoints([[X0 + CW * 0.26, bodyTop], [X0 + CW * 0.48, Y0 + CH * 0.28], [X0 + CW * 0.48, bodyTop]])),
        poly(polyPoints([[X0 + CW * 0.48, bodyTop], [X0 + CW * 0.7, Y0 + CH * 0.28], [X0 + CW * 0.7, bodyTop]])),
        box(X0 + CW * 0.04, bodyTop, CW * 0.92, baseY - bodyTop, { rx: CW * 0.015 }),
        box(X0 + CW * 0.16, Y0 + CH * 0.36, CW * 0.05, CH * 0.08, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(X0 + CW * 0.38, Y0 + CH * 0.36, CW * 0.05, CH * 0.08, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(X0 + CW * 0.6, Y0 + CH * 0.36, CW * 0.05, CH * 0.08, { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        dot(X0 + CW * 0.16, bodyTop + CH * 0.14, Math.min(CW, CH) * 0.045, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(X0 + CW * 0.3, bodyTop + CH * 0.14, Math.min(CW, CH) * 0.045, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(X0 + CW * 0.44, bodyTop + CH * 0.14, Math.min(CW, CH) * 0.045, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(X0 + CW * 0.58, bodyTop + CH * 0.14, Math.min(CW, CH) * 0.045, { opacity: clamp(opacity * 0.9, 0, 1) }),
        dot(X0 + CW * 0.72, bodyTop + CH * 0.14, Math.min(CW, CH) * 0.045, { opacity: clamp(opacity * 0.9, 0, 1) }),
        box(X0 + CW * 0.06, Y0 + CH * 0.7, CW * 0.88, CH * 0.05, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
        box(X0 + CW * 0.44, Y0 + CH * 0.72, CW * 0.14, baseY - (Y0 + CH * 0.72), { rx: CW * 0.03, fill: ink, fillOpacity: clamp(opacity * 0.62, 0, 1), stroke: spec.stroke }),
      ];
    }

    case "beach": {
      const seaTop = Y0 + CH * 0.5;
      const sandTop = Y0 + CH * 0.66;
      return [
        dot(X0 + CW * 0.84, Y0 + CH * 0.16, Math.min(CW, CH) * 0.075, { opacity: clamp(opacity * 0.9, 0, 1) }),
        box(X0, seaTop, CW, sandTop - seaTop + CH * 0.02, { fill: spec.stroke, fillOpacity: clamp(opacity * 0.42, 0, 1), strokeWidth: 0 }),
        strokeLine(X0 + CW * 0.08, seaTop + CH * 0.06, X0 + CW * 0.26, seaTop + CH * 0.06, { strokeWidth: Math.max(1.2, sw * 0.8), opacity: clamp(opacity * 0.75, 0, 1) }),
        strokeLine(X0 + CW * 0.6, seaTop + CH * 0.05, X0 + CW * 0.82, seaTop + CH * 0.05, { strokeWidth: Math.max(1.2, sw * 0.8), opacity: clamp(opacity * 0.75, 0, 1) }),
        poly(polyPoints([
          [X0, sandTop + CH * 0.04],
          [X0 + CW * 0.3, sandTop],
          [X0 + CW * 0.7, sandTop + CH * 0.02],
          [X0 + CW, sandTop - CH * 0.01],
          [X0 + CW, Y0 + CH * 0.96],
          [X0, Y0 + CH * 0.96],
        ])),
        poly(polyPoints([
          [X0 + CW * 0.34, sandTop + CH * 0.12],
          [X0 + CW * 0.62, sandTop + CH * 0.1],
          [X0 + CW * 0.68, sandTop + CH * 0.24],
          [X0 + CW * 0.4, sandTop + CH * 0.26],
        ]), { fill: spec.stroke, fillOpacity: midO }),
        strokeLine(X0 + CW * 0.4, sandTop + CH * 0.14, X0 + CW * 0.64, sandTop + CH * 0.12, { strokeWidth: Math.max(1.2, sw * 0.7), opacity: clamp(opacity * 0.7, 0, 1) }),
        strokeLine(X0 + CW * 0.42, sandTop + CH * 0.2, X0 + CW * 0.66, sandTop + CH * 0.18, { strokeWidth: Math.max(1.2, sw * 0.7), opacity: clamp(opacity * 0.7, 0, 1) }),
        strokeLine(X0 + CW * 0.28, Y0 + CH * 0.34, X0 + CW * 0.24, sandTop + CH * 0.16, { strokeWidth: Math.max(1.8, sw * 1.4) }),
        poly(polyPoints([
          ...sampleArc(X0 + CW * 0.26, Y0 + CH * 0.38, CW * 0.2, CH * 0.22, Math.PI, Math.PI * 2, 20),
          [X0 + CW * 0.06, Y0 + CH * 0.38],
        ])),
        strokeLine(X0 + CW * 0.26, Y0 + CH * 0.16, X0 + CW * 0.16, Y0 + CH * 0.37, { strokeWidth: Math.max(1, sw * 0.6), opacity: clamp(opacity * 0.6, 0, 1) }),
        strokeLine(X0 + CW * 0.26, Y0 + CH * 0.16, X0 + CW * 0.36, Y0 + CH * 0.37, { strokeWidth: Math.max(1, sw * 0.6), opacity: clamp(opacity * 0.6, 0, 1) }),
        ell(X0 + CW * 0.8, sandTop + CH * 0.2, Math.min(CW, CH) * 0.08, Math.min(CW, CH) * 0.08),
        ell(X0 + CW * 0.77, sandTop + CH * 0.16, Math.min(CW, CH) * 0.03, Math.min(CW, CH) * 0.02, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    case "road": {
      const cx = X0 + CW * 0.5;
      const topY = Y0 + CH * 0.3;
      const botY = Y0 + CH * 0.98;
      const topHalf = CW * 0.07;
      const botHalf = CW * 0.42;
      const halfAt = (t: number): number => topHalf + (botHalf - topHalf) * t;
      const yAt = (t: number): number => topY + (botY - topY) * t;
      const dashes: ShapePaint[] = [];
      for (const t of [0.04, 0.24, 0.48, 0.76]) {
        const h0 = halfAt(t) * 0.12;
        const h1 = halfAt(t + 0.12) * 0.12;
        dashes.push(poly(
          polyPoints([[cx - h0, yAt(t)], [cx + h0, yAt(t)], [cx + h1, yAt(t + 0.12)], [cx - h1, yAt(t + 0.12)]]),
          { fill: spec.stroke, fillOpacity: clamp(opacity * 0.9, 0, 1), strokeWidth: 0 },
        ));
      }
      return [
        ell(cx - CW * 0.24, topY + CH * 0.02, CW * 0.24, CH * 0.16, { fillOpacity: clamp(opacity * 0.55, 0, 1) }),
        ell(cx + CW * 0.26, topY + CH * 0.02, CW * 0.22, CH * 0.14, { fillOpacity: clamp(opacity * 0.45, 0, 1) }),
        dot(cx + CW * 0.02, Y0 + CH * 0.12, Math.min(CW, CH) * 0.07, { opacity: clamp(opacity * 0.85, 0, 1) }),
        poly(polyPoints([[cx - topHalf, topY], [cx + topHalf, topY], [cx + botHalf, botY], [cx - botHalf, botY]])),
        strokeLine(cx - topHalf * 0.82, topY + CH * 0.02, cx - botHalf * 0.9, botY - CH * 0.02, { strokeWidth: Math.max(1.2, sw * 0.8), opacity: clamp(opacity * 0.8, 0, 1) }),
        strokeLine(cx + topHalf * 0.82, topY + CH * 0.02, cx + botHalf * 0.9, botY - CH * 0.02, { strokeWidth: Math.max(1.2, sw * 0.8), opacity: clamp(opacity * 0.8, 0, 1) }),
        ...dashes,
      ];
    }

    case "building": {
      const cx = X0 + CW * 0.5;
      const bodyTop = Y0 + CH * 0.18;
      const bodyBot = Y0 + CH * 0.96;
      const left = X0 + CW * 0.14;
      const right = X0 + CW * 0.86;
      const wins: ShapePaint[] = [];
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          wins.push(box(
            X0 + CW * (0.22 + c * 0.21),
            Y0 + CH * (0.26 + r * 0.135),
            CW * 0.13,
            CH * 0.085,
            {
              rx: CW * 0.015,
              fill: spec.stroke,
              fillOpacity: clamp(opacity * (0.5 + 0.1 * ((r + c) % 2)), 0, 1),
              strokeWidth: Math.max(0.6, sw * 0.5),
            },
          ));
        }
      }
      return [
        strokeLine(cx + CW * 0.16, bodyTop, cx + CW * 0.16, Y0 + CH * 0.03, { strokeWidth: Math.max(1.4, sw) }),
        dot(cx + CW * 0.16, Y0 + CH * 0.05, Math.min(CW, CH) * 0.03, { opacity: clamp(opacity * 0.9, 0, 1) }),
        box(left, bodyTop, right - left, bodyBot - bodyTop, { rx: CW * 0.025 }),
        box(right - CW * 0.1, bodyTop, CW * 0.1, bodyBot - bodyTop, { rx: CW * 0.02, fill: spec.fill, fillOpacity: clamp(opacity * 0.55, 0, 1), strokeWidth: 0 }),
        box(left - CW * 0.02, bodyTop - CH * 0.035, right - left + CW * 0.04, CH * 0.06, { rx: CW * 0.02 }),
        ...wins,
        box(cx - CW * 0.1, Y0 + CH * 0.8, CW * 0.2, bodyBot - (Y0 + CH * 0.8), { rx: CW * 0.02, fill: ink, fillOpacity: clamp(opacity * 0.62, 0, 1), stroke: spec.stroke }),
        box(cx - CW * 0.13, Y0 + CH * 0.76, CW * 0.26, CH * 0.05, { rx: CH * 0.02, fill: spec.stroke, fillOpacity: midO }),
        ell(left + CW * 0.025, Y0 + CH * 0.5, CW * 0.012, CH * 0.16, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    case "lighthouse": {
      const cx = X0 + CW * 0.5;
      const topY = Y0 + CH * 0.22;
      const baseY = Y0 + CH * 0.86;
      const topW = CW * 0.16;
      const botW = CW * 0.28;
      const towerTop = topY + CH * 0.12;
      const halfAt = (f: number): number => topW + (botW - topW) * clamp((f - 0.34) / 0.52, 0, 1);
      const band = (f0: number, f1: number): string => polyPoints([
        [cx - halfAt(f0), Y0 + CH * f0],
        [cx + halfAt(f0), Y0 + CH * f0],
        [cx + halfAt(f1), Y0 + CH * f1],
        [cx - halfAt(f1), Y0 + CH * f1],
      ]);
      return [
        poly(polyPoints([[cx + topW * 0.8, topY + CH * 0.04], [X0 + CW, topY - CH * 0.08], [X0 + CW, topY + CH * 0.16]]), { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
        poly(polyPoints([[cx - topW * 0.8, topY + CH * 0.04], [X0, topY - CH * 0.08], [X0, topY + CH * 0.16]]), { fill: spec.stroke, fillOpacity: loO, strokeWidth: 0 }),
        poly(polyPoints([
          [X0, Y0 + CH * 0.98],
          [X0 + CW * 0.08, Y0 + CH * 0.84],
          [X0 + CW * 0.3, Y0 + CH * 0.8],
          [X0 + CW * 0.7, Y0 + CH * 0.8],
          [X0 + CW * 0.92, Y0 + CH * 0.84],
          [X0 + CW, Y0 + CH * 0.98],
        ])),
        poly(polyPoints([[cx - topW, towerTop], [cx + topW, towerTop], [cx + botW, baseY], [cx - botW, baseY]])),
        poly(band(0.46, 0.56), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        poly(band(0.66, 0.76), { fill: spec.stroke, fillOpacity: midO, strokeWidth: 0 }),
        box(cx - topW * 1.5, topY + CH * 0.08, topW * 3, CH * 0.055, { rx: CH * 0.02 }),
        box(cx - topW * 0.82, topY - CH * 0.06, topW * 1.64, CH * 0.15, { rx: CW * 0.02, fill: spec.stroke, fillOpacity: midO }),
        ell(cx, topY + CH * 0.015, topW * 0.4, topW * 0.4, { fill: ink, fillOpacity: clamp(opacity * 0.7, 0, 1), stroke: spec.stroke }),
        poly(polyPoints([[cx - topW * 0.95, topY - CH * 0.055], [cx, topY - CH * 0.16], [cx + topW * 0.95, topY - CH * 0.055]])),
        dot(cx, topY - CH * 0.18, Math.min(CW, CH) * 0.03, { fill: spec.stroke }),
        box(cx - CW * 0.035, Y0 + CH * 0.36, CW * 0.07, CH * 0.07, { rx: CW * 0.03, fill: ink, fillOpacity: clamp(opacity * 0.65, 0, 1), strokeWidth: 0 }),
        ell(cx - botW * 0.45, Y0 + CH * 0.62, CW * 0.035, CH * 0.14, { fill: spec.stroke, fillOpacity: hiO, strokeWidth: 0 }),
      ];
    }

    case "button":
    case "pill":
    default: {
      const isPill = spec.shape === "pill";
      const r = isPill ? height / 2 - inset : Math.max(2, rx);
      return [
        {
          kind: "rect",
          x: inset,
          y: inset,
          w: width - inset * 2,
          h: height - inset * 2,
          rx: r,
          ...common,
        },
        ...(label
          ? [{
              kind: "text" as const,
              x: width / 2,
              y: height / 2,
              text: label,
              fontSize,
              fill: "#0b1220",
              opacity: 0.92,
              bold: true,
              ...(isPill ? { letterSpacing: 1 } : {}),
            }]
          : []),
      ];
    }
  }
}

/* ----------------------------------------------------------- carga para runtime */

/** Lo que viaja a Probar, a la vista previa y al export: la especificación y
 * sus primitivas ya calculadas. Los runtimes embebidos (canvas/Phaser) no
 * recalculan geometría; dibujan exactamente esta lista. */
export interface ShapePaintPayload {
  spec: ShapeDrawSpec;
  draws: ShapePaint[];
}

export function shapePayloadOf(
  props: Record<string, unknown>,
  w: number,
  h: number,
  fallbackText?: string,
): ShapePaintPayload | null {
  const spec = shapeSpecAt(props, w, h, fallbackText);
  if (!spec) return null;
  return { spec, draws: shapeDrawsOf(spec) };
}

/* ----------------------------------------------------------- serialización SVG */

const esc = (value: string): string =>
  value.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;",
  );

const fmt = (value: number): string =>
  Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";

function attrs(entries: [string, string | number | undefined][]): string {
  const out: string[] = [];
  for (const [name, value] of entries) {
    if (value === undefined || value === "") continue;
    out.push(`${name}="${typeof value === "number" ? fmt(value) : esc(value)}"`);
  }
  return out.join(" ");
}

/** Cuerpo SVG de la figura (sin `<svg>`): el editor lo pinta con React y la
 * vista previa de pantallas lo mete como HTML. */
export function shapeSvgBody(draws: readonly ShapePaint[]): string {
  return draws.map((d) => {
    switch (d.kind) {
      case "rect":
        return `<rect ${attrs([
          ["x", d.x], ["y", d.y], ["width", d.w], ["height", d.h],
          ["rx", d.rx], ["fill", d.fill], ["stroke", d.stroke], ["stroke-width", d.strokeWidth],
          ["fill-opacity", d.fillOpacity], ["stroke-opacity", d.strokeOpacity],
          ["stroke-dasharray", d.dash],
        ])}/>`;
      case "ellipse":
        return `<ellipse ${attrs([
          ["cx", d.cx], ["cy", d.cy], ["rx", d.rx], ["ry", d.ry],
          ["fill", d.fill], ["stroke", d.stroke], ["stroke-width", d.strokeWidth],
          ["fill-opacity", d.fillOpacity], ["stroke-opacity", d.strokeOpacity],
        ])}/>`;
      case "polygon":
        return `<polygon ${attrs([
          ["points", d.points], ["fill", d.fill], ["stroke", d.stroke], ["stroke-width", d.strokeWidth],
          ["fill-opacity", d.fillOpacity], ["stroke-opacity", d.strokeOpacity],
          ["stroke-linejoin", d.lineJoin],
        ])}/>`;
      case "line":
        return `<line ${attrs([
          ["x1", d.x1], ["y1", d.y1], ["x2", d.x2], ["y2", d.y2],
          ["stroke", d.stroke], ["stroke-width", d.strokeWidth], ["stroke-linecap", d.lineCap],
          ["stroke-dasharray", d.dash], ["opacity", d.opacity],
        ])}/>`;
      case "circle":
        return `<circle ${attrs([
          ["cx", d.cx], ["cy", d.cy], ["r", d.r], ["fill", d.fill], ["stroke", d.stroke],
          ["stroke-width", d.strokeWidth], ["opacity", d.opacity],
        ])}/>`;
      case "text":
        return `<text ${attrs([
          ["x", d.x], ["y", d.y], ["text-anchor", d.anchor ?? "middle"], ["dominant-baseline", "central"],
          ["font-size", d.fontSize], ["font-weight", d.bold ? 700 : undefined],
          ["font-style", d.italic ? "italic" : undefined],
          ["text-decoration", d.underline ? "underline" : undefined],
          ["font-family", d.fontFamily ? shapeFontStackOf(d.fontFamily) : undefined],
          ["letter-spacing", d.letterSpacing], ["fill", d.fill], ["opacity", d.opacity],
          ["transform", shapeTextTransformOf(d)],
        ])}>${esc(d.text)}</text>`;
      default:
        return "";
    }
  }).join("");
}

/** Figura completa, como la `ShapeVector`: viewBox con el tamaño real y sin
 * recorte (`overflow: visible`), para que el borde no se coma el marco. */
export function shapeSvgOf(spec: ShapeDrawSpec): string {
  const w = Math.max(1, spec.w);
  const h = Math.max(1, spec.h);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(w)} ${fmt(h)}" width="100%" height="100%" ` +
    `style="display:block;overflow:visible" aria-hidden="true" focusable="false">` +
    shapeSvgBody(shapeDrawsOf(spec)) +
    "</svg>"
  );
}

/* -------------------------------------------------------------- pintor canvas */

/** Primitivas canónicas para aplanado y miniaturas. Conserva la opacidad del
 * contexto; los espejos exteriores del cuerpo no cambian, sólo los glifos. */
export function paintShapeCanvas(ctx: CanvasRenderingContext2D, draws: readonly ShapePaint[]): void {
  const base = ctx.globalAlpha;
  const alpha = (value: number | undefined): number => clamp(finite(value, 1), 0, 1);
  const paintOpacity = (draw: ShapePaint, channel: "fill" | "stroke"): number => {
    if (draw.kind === "rect" || draw.kind === "ellipse" || draw.kind === "polygon") {
      return alpha(channel === "fill" ? draw.fillOpacity : draw.strokeOpacity);
    }
    return alpha(draw.opacity);
  };
  for (const draw of draws) {
    ctx.save();
    ctx.beginPath();
    if (draw.kind === "rect") {
      if (draw.rx && draw.rx > 0 && typeof ctx.roundRect === "function") ctx.roundRect(draw.x, draw.y, draw.w, draw.h, draw.rx);
      else ctx.rect(draw.x, draw.y, draw.w, draw.h);
    } else if (draw.kind === "ellipse") {
      ctx.ellipse(draw.cx, draw.cy, Math.max(0.1, draw.rx), Math.max(0.1, draw.ry), 0, 0, Math.PI * 2);
    } else if (draw.kind === "circle") {
      ctx.arc(draw.cx, draw.cy, Math.max(0.1, draw.r), 0, Math.PI * 2);
    } else if (draw.kind === "polygon") {
      const points = draw.points.trim().split(/\s+/);
      points.forEach((pair, index) => {
        const [px, py] = pair.split(",");
        if (index === 0) ctx.moveTo(Number(px), Number(py));
        else ctx.lineTo(Number(px), Number(py));
      });
      ctx.closePath();
    } else if (draw.kind === "line") {
      ctx.moveTo(draw.x1, draw.y1);
      ctx.lineTo(draw.x2, draw.y2);
    } else if (draw.kind === "text") {
      ctx.globalAlpha = base * alpha(draw.opacity);
      ctx.fillStyle = draw.fill;
      const textFont = `${draw.italic ? "italic " : ""}${draw.bold ? "700" : "400"} ${Math.max(1, draw.fontSize)}px ${shapeFontStackOf(draw.fontFamily)}`;
      ctx.font = textFont;
      ctx.textAlign = draw.anchor === "start" ? "left" : draw.anchor === "end" ? "right" : "center";
      ctx.textBaseline = "middle";
      if (draw.flipX || draw.flipY) {
        ctx.translate(draw.x, draw.y);
        ctx.scale(draw.flipX ? -1 : 1, draw.flipY ? -1 : 1);
        ctx.translate(-draw.x, -draw.y);
      }
      ctx.fillText(draw.text, draw.x, draw.y);
      if (draw.underline) {
        const width = ctx.measureText(draw.text).width;
        const ux = draw.anchor === "start" ? draw.x : draw.anchor === "end" ? draw.x - width : draw.x - width / 2;
        ctx.fillRect(ux, draw.y + draw.fontSize * 0.42, width, Math.max(1, draw.fontSize / 14));
      }
      ctx.restore();
      continue;
    }
    if (draw.kind === "polygon" && draw.lineJoin) ctx.lineJoin = draw.lineJoin;
    if (draw.kind === "line" && draw.lineCap) ctx.lineCap = draw.lineCap;
    const dash = draw.kind === "line" || draw.kind === "rect" ? draw.dash : undefined;
    ctx.setLineDash(dash ? dash.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n) && n >= 0) : []);
    const fill = draw.kind === "line" ? undefined : draw.fill;
    if (fill && fill !== "none") {
      ctx.globalAlpha = base * paintOpacity(draw, "fill");
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (draw.stroke && (draw.strokeWidth === undefined || draw.strokeWidth > 0)) {
      ctx.globalAlpha = base * paintOpacity(draw, "stroke");
      ctx.strokeStyle = draw.stroke;
      ctx.lineWidth = draw.strokeWidth !== undefined ? draw.strokeWidth : 1;
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Pintor canvas compartido por la vista previa de escenas y el export.
 * Viaja como texto dentro de los HTML autocontenidos (que no pueden importar
 * TS) y sólo interpreta las primitivas ya calculadas en `shapeDrawsOf`; no
 * recalcula geometría. Corre en Node con un ctx simulado en las sondas. */
export const SHAPE_CANVAS_JS = `
function tkShapePaint(ctx, draws, x, y) {
  if (!ctx || !draws || !draws.length) return;
  var ox = Number(x) || 0;
  var oy = Number(y) || 0;
  function alpha(value, fallback) {
    var n = typeof value === "number" && isFinite(value) ? value : fallback;
    return Math.max(0, Math.min(1, n));
  }
  function dashOf(d) {
    if (!d || typeof d !== "string") return [];
    var parts = d.split(" ");
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var n = Number(parts[i]);
      if (isFinite(n) && n >= 0) out.push(n);
    }
    return out;
  }
  function path(d) {
    ctx.beginPath();
    if (d.kind === "rect") {
      if (d.rx > 0 && ctx.roundRect) ctx.roundRect(d.x + ox, d.y + oy, d.w, d.h, d.rx);
      else ctx.rect(d.x + ox, d.y + oy, d.w, d.h);
    } else if (d.kind === "ellipse") {
      ctx.ellipse(d.cx + ox, d.cy + oy, Math.max(0.1, d.rx), Math.max(0.1, d.ry), 0, 0, Math.PI * 2);
    } else if (d.kind === "circle") {
      ctx.arc(d.cx + ox, d.cy + oy, Math.max(0.1, d.r), 0, Math.PI * 2);
    } else if (d.kind === "polygon") {
      var pts = (d.points || "").trim().split(/\\s+/);
      for (var i = 0; i < pts.length; i++) {
        var pair = pts[i].split(",");
        var px = Number(pair[0]) + ox;
        var py = Number(pair[1]) + oy;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (d.kind === "line") {
      ctx.moveTo(d.x1 + ox, d.y1 + oy);
      ctx.lineTo(d.x2 + ox, d.y2 + oy);
    }
  }
  for (var i = 0; i < draws.length; i++) {
    var d = draws[i];
    if (d.kind === "text") {
      ctx.save();
      ctx.globalAlpha = alpha(d.opacity, 1);
      ctx.fillStyle = d.fill || "#0b1220";
      var tkFontFamily = d.fontFamily === "georgia" ? "Georgia, 'Times New Roman', serif" : d.fontFamily === "courier" ? "'Courier New', monospace" : d.fontFamily === "comic" ? "'Comic Sans MS', cursive" : "'Segoe UI', system-ui, sans-serif";
      ctx.font = (d.italic ? "italic " : "") + (d.bold ? "700 " : "400 ") + d.fontSize + "px " + tkFontFamily;
      ctx.textAlign = d.anchor === "start" ? "left" : d.anchor === "end" ? "right" : "center";
      ctx.textBaseline = "middle";
      if (d.flipX || d.flipY) {
        ctx.translate(d.x + ox, d.y + oy);
        ctx.scale(d.flipX ? -1 : 1, d.flipY ? -1 : 1);
        ctx.translate(-d.x - ox, -d.y - oy);
      }
      ctx.fillText(d.text || "", d.x + ox, d.y + oy);
      if (d.underline) {
        var tkTextW = ctx.measureText(d.text || "").width;
        var tkUx = d.anchor === "start" ? d.x + ox : d.anchor === "end" ? d.x + ox - tkTextW : d.x + ox - tkTextW / 2;
        ctx.fillRect(tkUx, d.y + oy + d.fontSize * 0.42, tkTextW, Math.max(1, d.fontSize / 14));
      }
      ctx.restore();
      continue;
    }
    ctx.save();
    path(d);
    if (d.lineJoin) ctx.lineJoin = d.lineJoin;
    if (d.lineCap) ctx.lineCap = d.lineCap;
    var dashed = dashOf(d.dash);
    if (ctx.setLineDash) ctx.setLineDash(dashed);
    if (d.fill && d.fill !== "none") {
      ctx.globalAlpha = alpha(d.fillOpacity !== undefined ? d.fillOpacity : d.opacity, 1);
      ctx.fillStyle = d.fill;
      ctx.fill();
    }
    if (d.stroke && (d.strokeWidth === undefined || d.strokeWidth > 0)) {
      ctx.globalAlpha = alpha(d.strokeOpacity !== undefined ? d.strokeOpacity : d.opacity, 1);
      ctx.strokeStyle = d.stroke;
      ctx.lineWidth = d.strokeWidth !== undefined ? d.strokeWidth : 1;
      ctx.stroke();
    }
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.restore();
  }
}
`;