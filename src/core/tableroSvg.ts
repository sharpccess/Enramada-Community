/**
 * SVG accesible y determinista del Tablero analítico (sin DOM, sin red, puro).
 *
 * `tableroSvg(tablero, opts)` usa la escena pura de `tableroLayout` sobre el
 * viewBox 720×460 y la pinta como SVG inline con colores inline (nada de
 * estilos externos), `role="img"`, `<title>` y `aria-label`. Todo texto del
 * usuario se escapa (XML). Misma entrada → mismo string.
 *
 * Con `header` falso (por defecto) NO se pinta la cabecera del nodo dentro del
 * SVG (el título del nodo ya lo pone la tarjeta del sitio): sólo queda la
 * cabecera compacta con el badge «TABLERO» y el separador.
 */
import {
  TABLERO_LABELS,
  TABLERO_MARCA_COLOR,
  TABLERO_ESTADO_COLOR,
  TABLERO_FODA_COLOR,
  isTableroTipo,
  tableroLabel,
  type Tablero,
} from "./tablero";
import { tableroLayout, type TableroPalette, type TableroPrim, type TableroScene } from "./tableroLayout";

const VIEW_W = 720;
const VIEW_H = 460;

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function escXml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function num(v: number): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return "0";
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
}

function cleanText(raw: unknown, max: number): string {
  if (raw === null || raw === undefined) return "";
  const s = typeof raw === "string" ? raw : typeof raw === "number" ? String(raw) : "";
  return s.replace(/\s+/g, " ").trim().slice(0, max).trim();
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

function strOr(v: unknown, fb: string): string {
  return typeof v === "string" && v.trim().length > 0 ? v : fb;
}

/** Paleta por defecto: variables CSS con fallback para adaptarse al sitio. */
function defaultPalette(): TableroPalette {
  const card = "var(--card,rgba(18,16,32,.86))";
  return {
    accent: "var(--accent,#2ef2ff)",
    text: "var(--ink,#f4f1ff)",
    sub: "var(--muted,rgba(255,255,255,.68))",
    plate: "var(--card,rgba(18,16,32,.9))",
    bg0: card,
    bg1: card,
    bg2: card,
    rim: "var(--line,rgba(255,255,255,.22))",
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
    vivo: false,
  };
}

function resolvePalette(raw: TableroPalette | undefined): TableroPalette {
  const base = defaultPalette();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<TableroPalette>;
  return {
    accent: strOr(r.accent, base.accent),
    text: strOr(r.text, base.text),
    sub: strOr(r.sub, base.sub),
    plate: strOr(r.plate, base.plate),
    bg0: strOr(r.bg0, base.bg0),
    bg1: strOr(r.bg1, base.bg1),
    bg2: strOr(r.bg2, base.bg2),
    rim: strOr(r.rim, base.rim),
    si: strOr(r.si, base.si),
    no: strOr(r.no, base.no),
    parcial: strOr(r.parcial, base.parcial),
    na: strOr(r.na, base.na),
    fodaF: strOr(r.fodaF, base.fodaF),
    fodaD: strOr(r.fodaD, base.fodaD),
    fodaO: strOr(r.fodaO, base.fodaO),
    fodaA: strOr(r.fodaA, base.fodaA),
    estadoHecho: strOr(r.estadoHecho, base.estadoHecho),
    estadoPendiente: strOr(r.estadoPendiente, base.estadoPendiente),
    estadoRiesgo: strOr(r.estadoRiesgo, base.estadoRiesgo),
    estadoBloqueado: strOr(r.estadoBloqueado, base.estadoBloqueado),
    vivo: typeof r.vivo === "boolean" ? r.vivo : base.vivo,
  };
}

/* ------------------------------------------------------------------ */
/* Pintura de primitivas                                               */
/* ------------------------------------------------------------------ */

function renderPrim(p: TableroPrim, pal: TableroPalette): string {
  switch (p.kind) {
    case "panel": {
      const lw = p.vivo ? 1.8 : 1.2;
      const so = p.vivo ? 0.8 : 0.55;
      return (
        `<rect x="${num(p.x)}" y="${num(p.y)}" width="${num(p.w)}" height="${num(p.h)}" rx="${num(p.r)}" ` +
        `fill="url(#tab-lg)" stroke="${escXml(p.accent || pal.accent)}" stroke-width="${num(lw)}" stroke-opacity="${num(so)}"/>`
      );
    }
    case "rect": {
      let s = `<rect x="${num(p.x)}" y="${num(p.y)}" width="${num(p.w)}" height="${num(p.h)}"`;
      if (p.r !== undefined && p.r > 0) s += ` rx="${num(p.r)}"`;
      if (typeof p.fill === "string" && p.fill.length > 0) {
        s += ` fill="${escXml(p.fill)}"`;
        if (p.fillAlpha !== undefined) s += ` fill-opacity="${num(clamp01(p.fillAlpha))}"`;
      } else {
        s += ` fill="none"`;
      }
      if (typeof p.stroke === "string" && p.stroke.length > 0) {
        s += ` stroke="${escXml(p.stroke)}"`;
        if (p.strokeAlpha !== undefined) s += ` stroke-opacity="${num(clamp01(p.strokeAlpha))}"`;
        s += ` stroke-width="${num(p.lw ?? 1)}"`;
        if (p.dash && p.dash.length > 0) s += ` stroke-dasharray="${p.dash.map((d) => num(d)).join(" ")}"`;
      }
      s += `/>`;
      return s;
    }
    case "circle": {
      let s = `<circle cx="${num(p.cx)}" cy="${num(p.cy)}" r="${num(p.r)}"`;
      if (typeof p.fill === "string" && p.fill.length > 0) {
        s += ` fill="${escXml(p.fill)}"`;
        if (p.fillAlpha !== undefined) s += ` fill-opacity="${num(clamp01(p.fillAlpha))}"`;
      } else {
        s += ` fill="none"`;
      }
      if (typeof p.stroke === "string" && p.stroke.length > 0) {
        s += ` stroke="${escXml(p.stroke)}"`;
        if (p.strokeAlpha !== undefined) s += ` stroke-opacity="${num(clamp01(p.strokeAlpha))}"`;
        s += ` stroke-width="${num(p.lw ?? 1)}"`;
      }
      s += `/>`;
      return s;
    }
    case "line": {
      let s = `<line x1="${num(p.x1)}" y1="${num(p.y1)}" x2="${num(p.x2)}" y2="${num(p.y2)}" fill="none" stroke="${escXml(p.stroke || pal.sub)}"`;
      if (p.strokeAlpha !== undefined) s += ` stroke-opacity="${num(clamp01(p.strokeAlpha))}"`;
      s += ` stroke-width="${num(p.lw ?? 1)}" stroke-linecap="round"`;
      if (p.dash && p.dash.length > 0) s += ` stroke-dasharray="${p.dash.map((d) => num(d)).join(" ")}"`;
      s += `/>`;
      return s;
    }
    case "text": {
      const anchor = p.align === "center" ? "middle" : p.align === "right" ? "end" : "start";
      let s = `<text x="${num(p.x)}" y="${num(p.y)}" font-size="${num(p.size)}" font-weight="${num(p.weight)}" text-anchor="${anchor}" fill="${escXml(p.color || pal.text)}"`;
      s += ` fill-opacity="${num(p.alpha === undefined ? 1 : clamp01(p.alpha))}"`;
      if (p.italic) s += ` font-style="italic"`;
      s += ` dominant-baseline="central">${escXml(p.text)}</text>`;
      return s;
    }
    case "progress": {
      const x = num(p.x);
      const y = num(p.y);
      const w = p.w > 0 ? p.w : 0;
      const h = p.h > 0 ? p.h : 0;
      const rx = num(Math.max(0, Math.min(p.r ?? 0, Math.min(w, h) / 2)));
      let s = `<rect x="${x}" y="${y}" width="${num(w)}" height="${num(h)}" rx="${rx}" fill="${escXml(p.track || pal.plate)}" fill-opacity="0.35"/>`;
      const fw = w * clamp01(p.frac ?? 0);
      if (fw > 0) {
        s += `<rect x="${x}" y="${y}" width="${num(fw)}" height="${num(h)}" rx="${num(Math.min(Number(rx), fw / 2))}" fill="${escXml(p.color || pal.accent)}" fill-opacity="${num(p.alpha === undefined ? 0.85 : clamp01(p.alpha))}"/>`;
      }
      return s;
    }
    default:
      return "";
  }
}

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

export interface TableroSvgOptions {
  className?: string;
  title?: string;
  palette?: TableroPalette;
  revealed?: number;
  active?: number | null;
  settle?: number;
  lang?: string;
  header?: boolean;
}

function fallbackScene(pal: TableroPalette): TableroScene {
  return {
    w: VIEW_W,
    h: VIEW_H,
    accent: pal.accent,
    prims: [
      {
        kind: "panel",
        x: 0,
        y: 0,
        w: VIEW_W,
        h: VIEW_H,
        r: 20,
        accent: pal.accent,
        bg0: pal.bg0,
        bg1: pal.bg1,
        bg2: pal.bg2,
        rim: pal.rim,
        vivo: pal.vivo,
      },
    ],
    rows: [],
    columns: [],
    steps: 0,
    revealed: 0,
    active: null,
    headerBottom: 34,
  };
}

/**
 * SVG inline accesible de un Tablero: `viewBox="0 0 720 460"`, `role="img"`,
 * `<title>` y `preserveAspectRatio="xMidYMid meet"`. Nunca lanza; determinista.
 */
export function tableroSvg(t: Tablero, opts: TableroSvgOptions = {}): string {
  const o = (opts && typeof opts === "object" ? opts : {}) as TableroSvgOptions;
  const palette = resolvePalette(o.palette);
  const lang = typeof o.lang === "string" ? o.lang : "es";
  const useHeader = o.header === true;
  const safeT = (t && typeof t === "object" ? t : { tipo: "comparador", columnas: [], filas: [] }) as Tablero;
  const tipo = isTableroTipo(safeT.tipo) ? safeT.tipo : "comparador";
  const label = TABLERO_LABELS[tipo] ? tableroLabel(TABLERO_LABELS[tipo], lang) : "Tablero";
  const headerTitle = cleanText(o.title, 140);
  const title = headerTitle || `Tablero · ${label}`;

  let scene: TableroScene;
  try {
    scene = tableroLayout(safeT, VIEW_W, VIEW_H, palette, {
      revealed: o.revealed,
      active: o.active,
      settle: o.settle,
      lang,
      title: useHeader ? headerTitle : undefined,
      note: undefined,
      number: undefined,
    });
  } catch {
    scene = fallbackScene(palette);
  }

  const extraCls = String(o.className ?? "")
    .replace(/[^A-Za-z0-9_ -]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

  const defs =
    `<defs><linearGradient id="tab-lg" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${escXml(palette.bg0)}"/>` +
    `<stop offset="0.55" stop-color="${escXml(palette.bg1)}"/>` +
    `<stop offset="1" stop-color="${escXml(palette.bg2)}"/>` +
    `</linearGradient></defs>`;

  let body = "";
  try {
    body = scene.prims.map((p) => renderPrim(p, palette)).join("");
  } catch {
    body = "";
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" class="tab-svg${extraCls ? ` ${extraCls}` : ""}" viewBox="0 0 ${VIEW_W} ${VIEW_H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escXml(title)}">` +
    `<title>${escXml(title)}</title>` +
    defs +
    body +
    `</svg>`
  );
}

/** CSS mínimo del SVG del Tablero (sin movimiento: el dibujo es estático). */
export const TABLERO_SVG_CSS = `.tab-svg{width:100%;height:auto;display:block;font-family:var(--font-body,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif)}`;
