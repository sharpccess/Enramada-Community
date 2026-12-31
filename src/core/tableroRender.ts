/**
 * Render del Tablero analítico de Tropikal Enramada en canvas 2D (sin DOM).
 *
 * `drawTableroBody` usa la escena pura de `tableroLayout` y la pinta centrada
 * en el origen local del nodo (igual que `drawSmartArtBody`): panel con
 * degradado y borde de acento, tarjetas, marcas, barras, textos y checklist.
 * No importa `render.ts` (evita ciclos): recibe el tema arquetípico de
 * SmartArt y deriva la paleta con `tableroPaletteFromTheme`.
 */
import type { SmartArtTheme } from "./smartArt";
import {
  TABLERO_EJEMPLOS,
  TABLERO_LABELS,
  cleanTablero,
  tableroLabel,
  tableroSize,
  type Tablero,
  type TableroTipo,
} from "./tablero";
import { localizarTableroEjemplo } from "./tableroEjemplosI18n";
import {
  tableroLayout,
  tableroPaletteFromTheme,
  type TableroLayoutOptions,
  type TableroPalette,
  type TableroPrim,
  type TableroScene,
} from "./tableroLayout";

export interface TableroRevealFrame {
  nodeId: string;
  revealed: number;
  active?: number | null;
  settle?: number;
}

export interface TableroBodyNode {
  title: string;
  note?: string;
  tablero?: Tablero;
  color?: string;
}

export interface TableroDrawOptions {
  nowMs?: number;
  reduced?: boolean;
  isRoot?: boolean;
  number?: string;
  preview?: boolean;
  w?: number;
  h?: number;
  reveal?: TableroRevealFrame | null;
  lang?: string;
  inlineTargets?: boolean;
}

import { withCjkFonts } from "./i18nLocal";
const FONT_STACK = withCjkFonts('"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif');
const TAU = Math.PI * 2;
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function isFin(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function optFin(v: unknown): boolean {
  return v === undefined || isFin(v);
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/** Color seguro para canvas: descarta `var(...)` (sólo válido en SVG/CSS). */
function colorOr(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const s = raw.trim();
  if (!s || s.includes("var(")) return fallback;
  return s;
}

/** Aplica alfa a un color hex/rgb/rgba; cualquier otro formato se deja tal cual. */
function withAlpha(raw: string, alpha: number): string {
  const a = clamp01(alpha);
  const s = raw.trim();
  const hx = HEX_COLOR.exec(s);
  if (hx) {
    let h = hx[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const rg = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(s);
  if (rg) {
    const r = Math.max(0, Math.min(255, Number(rg[1])));
    const g = Math.max(0, Math.min(255, Number(rg[2])));
    const b = Math.max(0, Math.min(255, Number(rg[3])));
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `rgba(${r},${g},${b},${a})`;
    }
  }
  return s;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(isFin(r) ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  if (!(rad > 0)) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function paintPrim(ctx: CanvasRenderingContext2D, p: TableroPrim, palette: TableroPalette): void {
  if (!p || typeof p !== "object") return;

  if (p.kind === "panel") {
    if (!isFin(p.x) || !isFin(p.y) || !isFin(p.w) || !isFin(p.h) || !isFin(p.r)) return;
    if (p.w <= 0 || p.h <= 0) return;
    const vivo = p.vivo === true;
    const accent = colorOr(p.accent, palette.accent);
    const radius = Math.max(0, Math.min(p.r, Math.min(p.w, p.h) / 2));
    ctx.save();
    try {
      if (vivo) {
        ctx.shadowColor = withAlpha(accent, 0.5);
        ctx.shadowBlur = 20;
        ctx.shadowOffsetY = 6;
      }
      roundRectPath(ctx, p.x, p.y, p.w, p.h, radius);
      const bg = ctx.createLinearGradient(p.x, p.y, p.x + p.w * 0.4, p.y + p.h);
      bg.addColorStop(0, colorOr(p.bg0, palette.bg0));
      bg.addColorStop(0.55, colorOr(p.bg1, palette.bg1));
      bg.addColorStop(1, colorOr(p.bg2, palette.bg2));
      ctx.fillStyle = bg;
      ctx.fill();
      if (vivo) {
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.globalAlpha = vivo ? 0.8 : 0.55;
      ctx.strokeStyle = accent;
      ctx.lineWidth = vivo ? 1.8 : 1.2;
      ctx.stroke();
      if (vivo) {
        roundRectPath(
          ctx,
          p.x + 4,
          p.y + 4,
          Math.max(0, p.w - 8),
          Math.max(0, p.h - 8),
          Math.max(0, radius - 4),
        );
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = colorOr(p.rim, palette.rim);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } finally {
      ctx.restore();
    }
    return;
  }

  if (p.kind === "rect") {
    if (!isFin(p.x) || !isFin(p.y) || !isFin(p.w) || !isFin(p.h)) return;
    if (p.w <= 0 || p.h <= 0) return;
    if (!optFin(p.r) || !optFin(p.lw) || !optFin(p.fillAlpha) || !optFin(p.strokeAlpha)) return;
    if (p.dash !== undefined && (!Array.isArray(p.dash) || !p.dash.every((d) => isFin(d) && d >= 0))) return;
    const hasFill = typeof p.fill === "string" && p.fill.length > 0;
    const hasStroke = typeof p.stroke === "string" && p.stroke.length > 0;
    if (!hasFill && !hasStroke) return;
    const radius = isFin(p.r) && p.r > 0 ? Math.max(0, Math.min(p.r, Math.min(p.w, p.h) / 2)) : 0;
    ctx.save();
    try {
      if (radius > 0) roundRectPath(ctx, p.x, p.y, p.w, p.h, radius);
      else {
        ctx.beginPath();
        ctx.rect(p.x, p.y, p.w, p.h);
      }
      if (typeof p.glow === "string" && p.glow.trim().length > 0) {
        ctx.shadowColor = colorOr(p.glow, palette.accent);
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 0;
        ctx.shadowOffsetX = 0;
      }
      if (hasFill) {
        ctx.fillStyle = colorOr(p.fill, palette.plate);
        ctx.globalAlpha = clamp01(isFin(p.fillAlpha) ? p.fillAlpha : 1);
        ctx.fill();
      }
      if (hasStroke) {
        if (Array.isArray(p.dash) && p.dash.length > 0) ctx.setLineDash(p.dash);
        ctx.strokeStyle = colorOr(p.stroke, palette.accent);
        ctx.lineWidth = isFin(p.lw) ? Math.max(0, p.lw) : 1;
        ctx.globalAlpha = clamp01(isFin(p.strokeAlpha) ? p.strokeAlpha : 1);
        ctx.stroke();
      }
    } finally {
      ctx.restore();
    }
    return;
  }

  if (p.kind === "circle") {
    if (!isFin(p.cx) || !isFin(p.cy) || !isFin(p.r) || p.r <= 0) return;
    if (!optFin(p.lw) || !optFin(p.fillAlpha) || !optFin(p.strokeAlpha)) return;
    const hasFill = typeof p.fill === "string" && p.fill.length > 0;
    const hasStroke = typeof p.stroke === "string" && p.stroke.length > 0;
    if (!hasFill && !hasStroke) return;
    ctx.save();
    try {
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r, 0, TAU);
      if (hasFill) {
        ctx.fillStyle = colorOr(p.fill, palette.plate);
        ctx.globalAlpha = clamp01(isFin(p.fillAlpha) ? p.fillAlpha : 1);
        ctx.fill();
      }
      if (hasStroke) {
        ctx.strokeStyle = colorOr(p.stroke, palette.accent);
        ctx.lineWidth = isFin(p.lw) ? Math.max(0, p.lw) : 1;
        ctx.globalAlpha = clamp01(isFin(p.strokeAlpha) ? p.strokeAlpha : 1);
        ctx.stroke();
      }
    } finally {
      ctx.restore();
    }
    return;
  }

  if (p.kind === "line") {
    if (!isFin(p.x1) || !isFin(p.y1) || !isFin(p.x2) || !isFin(p.y2)) return;
    if (!optFin(p.lw) || !optFin(p.strokeAlpha)) return;
    if (p.dash !== undefined && (!Array.isArray(p.dash) || !p.dash.every((d) => isFin(d) && d >= 0))) return;
    ctx.save();
    try {
      ctx.beginPath();
      ctx.lineCap = "round";
      ctx.moveTo(p.x1, p.y1);
      ctx.lineTo(p.x2, p.y2);
      if (Array.isArray(p.dash) && p.dash.length > 0) ctx.setLineDash(p.dash);
      ctx.strokeStyle = colorOr(p.stroke, palette.sub);
      ctx.globalAlpha = clamp01(isFin(p.strokeAlpha) ? p.strokeAlpha : 1);
      ctx.lineWidth = isFin(p.lw) ? Math.max(0, p.lw) : 1;
      ctx.stroke();
    } finally {
      ctx.restore();
    }
    return;
  }

  if (p.kind === "text") {
    if (!isFin(p.x) || !isFin(p.y) || !isFin(p.size) || p.size <= 0 || !isFin(p.weight)) return;
    if (!optFin(p.alpha)) return;
    const text = typeof p.text === "string" ? p.text : "";
    if (!text) return;
    const weight = Math.max(100, Math.min(900, Math.round(p.weight)));
    const align = p.align === "center" ? "center" : p.align === "right" ? "right" : "left";
    ctx.save();
    try {
      ctx.font = `${p.italic === true ? "italic " : ""}${weight} ${p.size}px ${FONT_STACK}`;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      ctx.fillStyle = colorOr(p.color, palette.text);
      ctx.globalAlpha = clamp01(isFin(p.alpha) ? p.alpha : 1);
      ctx.fillText(text, p.x, p.y);
    } finally {
      ctx.restore();
    }
    return;
  }

  if (p.kind === "progress") {
    if (!isFin(p.x) || !isFin(p.y) || !isFin(p.w) || !isFin(p.h) || !isFin(p.r) || !isFin(p.frac)) return;
    if (!optFin(p.alpha)) return;
    if (p.w <= 0 || p.h <= 0) return;
    const radius = Math.max(0, Math.min(p.r, Math.min(p.w, p.h) / 2));
    ctx.save();
    try {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = colorOr(p.track, palette.plate);
      roundRectPath(ctx, p.x, p.y, p.w, p.h, radius);
      ctx.fill();
      const frac = clamp01(p.frac);
      const fw = p.w * frac;
      if (fw > 0) {
        ctx.globalAlpha = clamp01(isFin(p.alpha) ? p.alpha : 0.85);
        ctx.fillStyle = colorOr(p.color, palette.accent);
        roundRectPath(ctx, p.x, p.y, fw, p.h, Math.min(radius, fw / 2));
        ctx.fill();
      }
    } finally {
      ctx.restore();
    }
  }
}

/** Paleta del tablero derivada del tema y del acabado («vivo» | «sobrio»). */
export function tableroPaletteFor(theme: SmartArtTheme, acabado: "vivo" | "sobrio"): TableroPalette {
  return tableroPaletteFromTheme(theme, acabado === "sobrio" ? "sobrio" : "vivo");
}

export interface TableroSceneBundle {
  scene: TableroScene;
  palette: TableroPalette;
  w: number;
  h: number;
}

/**
 * Escena pura + paleta exactas que pinta `drawTableroBody` para este nodo.
 * Permite a la edición inline y al clic directo sobre chips del lienzo usar
 * exactamente la misma geometría, medidas y colores que el canvas.
 */
/* Caché por identidad del tablero (objeto `node.tablero` estable): evita
 * reconstruir toda la escena/prims en cada frame del editor o de la vista
 * previa web. La firma incluye todo lo que altera la escena (tamaño, tema,
 * textos, idioma, revelado); si cambia, se recalcula. */
const TABLERO_SCENE_CACHE = new WeakMap<object, { key: string; value: TableroSceneBundle }>();

export function tableroSceneForNode(
  node: TableroBodyNode,
  theme: SmartArtTheme,
  opts: TableroDrawOptions = {},
): TableroSceneBundle {
  const o = (opts && typeof opts === "object" ? opts : {}) as TableroDrawOptions;
  const isRoot = o.isRoot === true;
  const base = node?.tablero ? tableroSize(node.tablero, isRoot) : { w: 720, h: 460 };
  const w = isFin(o.w) && o.w > 0 ? o.w : base.w;
  const h = isFin(o.h) && o.h > 0 ? o.h : base.h;
  const acabado: "vivo" | "sobrio" = node?.tablero?.acabado === "sobrio" ? "sobrio" : "vivo";
  const override = typeof node?.color === "string" ? node.color.trim() : "";
  const reveal = o.inlineTargets === true ? null : o.reveal && typeof o.reveal === "object" ? o.reveal : null;
  const key = [
    isRoot ? 1 : 0,
    w,
    h,
    acabado,
    override,
    node?.title ?? "",
    node?.note ?? "",
    o.number ?? "",
    o.lang ?? "",
    o.inlineTargets === true ? 1 : 0,
    reveal ? `${reveal.revealed ?? ""},${reveal.active ?? ""},${reveal.settle ?? ""}` : "",
    theme?.accent ?? "",
    theme?.textMain ?? "",
    theme?.textNote ?? "",
    theme?.cardPlate ?? "",
    theme?.cardFrameDark ?? "",
    theme?.cardFrameMid ?? "",
    theme?.cardFrameLight ?? "",
  ].join("\u0001");
  const tb = node?.tablero;
  if (tb && typeof tb === "object") {
    const hit = TABLERO_SCENE_CACHE.get(tb);
    if (hit && hit.key === key) return hit.value;
  }
  let palette = tableroPaletteFor(theme, acabado);
  if (override && HEX_COLOR.test(override)) {
    palette = { ...palette, accent: override };
  }
  const layoutOpts: TableroLayoutOptions = {
    title: node?.title,
    note: node?.note,
    number: o.number,
    lang: o.lang,
  };
  if (o.inlineTargets === true) {
    layoutOpts.inlineTargets = true;
  } else if (reveal) {
    layoutOpts.revealed = reveal.revealed;
    layoutOpts.active = reveal.active;
    layoutOpts.settle = reveal.settle;
  }
  const scene = tableroLayout(tb ?? ({ tipo: "tabla", filas: [], columnas: [] } as unknown as Tablero), w, h, palette, layoutOpts);
  const bundle: TableroSceneBundle = { scene, palette, w, h };
  if (tb && typeof tb === "object") TABLERO_SCENE_CACHE.set(tb, { key, value: bundle });
  return bundle;
}

/**
 * Dibuja un nodo Tablero completo centrado en el origen local del nodo.
 * Llamado por el renderer dentro de su translate/scale; si el nodo no trae
 * `tablero`, no hace nada (ni siquiera guarda/restaura estado).
 */
export function drawTableroBody(
  ctx: CanvasRenderingContext2D,
  node: TableroBodyNode,
  theme: SmartArtTheme,
  opts: TableroDrawOptions = {},
): void {
  if (!ctx || !node || !node.tablero) return;
  const { scene, palette, w, h } = tableroSceneForNode(node, theme, opts);

  ctx.save();
  try {
    ctx.translate(-w / 2, -h / 2);
    for (const prim of scene.prims) paintPrim(ctx, prim, palette);
  } finally {
    ctx.restore();
  }
}

/** Dibuja una miniatura real de la receta (galería de la Ficha) a `w×h`. */
export function drawTableroPreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tipo: TableroTipo,
  acabado: "vivo" | "sobrio",
  theme: SmartArtTheme,
  lang?: string,
): void {
  if (!ctx) return;
  const W = isFin(w) && w > 0 ? w : 260;
  const H = isFin(h) && h > 0 ? h : 160;
  const BW = 720;
  const BH = 460;
  const fin: "vivo" | "sobrio" = acabado === "sobrio" ? "sobrio" : "vivo";
  const ex: Tablero | undefined = TABLERO_EJEMPLOS[tipo];
  const rawBase = ex ?? TABLERO_EJEMPLOS.tabla;
  const base = lang !== undefined ? localizarTableroEjemplo(rawBase, lang) : rawBase;
  const cleaned = cleanTablero({ ...base, acabado: fin });
  const tablero: Tablero =
    cleaned ?? {
      ...base,
      acabado: fin,
      columnas: base.columnas.map((c) => ({ ...c })),
      filas: base.filas.map((f) => ({ ...f })),
    };
  const lab = TABLERO_LABELS[tipo];
  const title = lang !== undefined ? tableroLabel(lab ?? TABLERO_LABELS.tabla, lang) : lab?.es ?? TABLERO_LABELS.tabla.es;

  ctx.save();
  try {
    ctx.clearRect(0, 0, W, H);
    const pad = Math.min(W, H) * 0.04;
    const s = Math.min((W - pad * 2) / BW, (H - pad * 2) / BH);
    ctx.translate(W / 2, H / 2);
    ctx.scale(s, s);
    drawTableroBody(ctx, { title, tablero }, theme, {
      preview: true,
      reduced: true,
      nowMs: 0,
      w: BW,
      h: BH,
      ...(lang !== undefined ? { lang } : {}),
    });
  } finally {
    ctx.restore();
  }
}
