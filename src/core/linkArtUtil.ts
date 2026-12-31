/**
 * Utilidades compartidas por los nexos «Serpiente» y «Transformador»:
 * geometría de arco, frames, recorte, color y primitivas de dibujo seguras
 * (deterministas, sin NaN, sin shadowBlur/filter/roundRect).
 */
export interface LinkPt {
  x: number;
  y: number;
}

export interface LinkFrame extends LinkPt {
  tx: number;
  ty: number;
  nx: number;
  ny: number;
}

export interface LinkMorph {
  seedA: number;
  e: number;
}

export const LINK_TAU = Math.PI * 2;

export const linkClamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const linkFin = (v: unknown, fb: number): number => (typeof v === "number" && Number.isFinite(v) ? v : fb);
export const linkLerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const linkFract = (v: number): number => v - Math.floor(v);
export const linkWrapTime = (t: number): number => {
  const m = 3600000;
  return ((linkFin(t, 0) % m) + m) % m;
};

export function linkSmooth(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1;
  const t = linkClamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Easing con ligero sobreimpulso (0→0, 1→1, pico ≤ ~1.1). */
export function linkEaseOutBack(u: number): number {
  const p = linkClamp(linkFin(u, 0), 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

/** Hash entero → [0,1) determinista; `linkHk(seed, k)` lo deriva por (seed, k). */
export function linkH01(n: number): number {
  let h = (Math.floor(linkFin(n, 0)) | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const linkHk = (seed: number, k: number): number => linkH01((seed | 0) ^ Math.imul(k | 0, 0x9e3779b1));

export function linkActiveMorph(m: LinkMorph | null | undefined): LinkMorph | null {
  if (!m) return null;
  const e = linkClamp(linkFin(m.e, 1), 0, 1);
  if (e >= 1) return null;
  return { seedA: (Math.floor(linkFin(m.seedA, 0)) >>> 0) || 1, e };
}

/** Parámetro aleatorio A→B mezclado con el morph (e=0 ≡ semilla A, e=1 ≡ semilla B). */
export function linkMixParam(m: LinkMorph | null | undefined, seed: number, k: number): number {
  const b = linkHk(seed, k);
  if (!m) return b;
  const e = linkClamp(linkFin(m.e, 1), 0, 1);
  if (e <= 0) return linkHk(m.seedA, k);
  if (e >= 1) return b;
  const a = linkHk(m.seedA, k);
  return a + (b - a) * e;
}

/* ------------------------------------------------------------------ */
/* Color                                                               */
/* ------------------------------------------------------------------ */

export function linkParseRgb(c: string): [number, number, number] | null {
  const s = typeof c === "string" ? c.trim() : "";
  if (s.startsWith("#")) {
    const h = s.slice(1);
    const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
    if (!/^[0-9a-f]{6}$/i.test(full)) return null;
    const v = parseInt(full, 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(s);
  if (!m) return null;
  const rgb: [number, number, number] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return rgb.every((v) => Number.isFinite(v) && v >= 0 && v <= 255) ? rgb : null;
}

export function linkRgbHex(rgb: readonly number[]): string {
  const ch = (i: number): string => Math.round(linkClamp(linkFin(rgb[i], 0), 0, 255)).toString(16).padStart(2, "0");
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}

/** Color CSS válido normalizado (#rrggbb o rgba(...)); cualquier otra cosa → null. */
export function linkCleanColor(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) {
    const h = s.slice(1);
    const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h.slice(0, 6);
    const rgb = linkParseRgb(`#${full}`);
    return rgb ? linkRgbHex(rgb) : null;
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  if (!m) return null;
  const n = [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
  if (!n.every(Number.isFinite) || n[0] > 255 || n[1] > 255 || n[2] > 255 || n[3] < 0 || n[3] > 1) return null;
  return `rgba(${Math.round(n[0])},${Math.round(n[1])},${Math.round(n[2])},${linkClamp(n[3], 0, 1).toFixed(3)})`;
}

export function linkWithAlpha(color: string, alpha: number): string {
  const a = linkClamp(linkFin(alpha, 1), 0, 1).toFixed(3);
  const rgb = linkParseRgb(color);
  if (rgb) return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  const c = typeof color === "string" && color.trim() ? color.trim() : "#000000";
  if (c.toLowerCase().startsWith("rgb(")) return `rgba(${c.slice(c.indexOf("(") + 1, c.lastIndexOf(")"))},${a})`;
  if (c.toLowerCase().startsWith("rgba(") && c.lastIndexOf(",") > 0) return `${c.slice(0, c.lastIndexOf(","))},${a})`;
  return c;
}

export function linkMixColor(a: string, b: string, t: number): string {
  const ca = linkParseRgb(a);
  const cb = linkParseRgb(b);
  if (!ca || !cb) return linkCleanColor(a) ?? "#ffffff";
  const u = linkClamp(linkFin(t, 0), 0, 1);
  return linkRgbHex([ca[0] + (cb[0] - ca[0]) * u, ca[1] + (cb[1] - ca[1]) * u, ca[2] + (cb[2] - ca[2]) * u]);
}

/* ------------------------------------------------------------------ */
/* Geometría de polilínea                                              */
/* ------------------------------------------------------------------ */

export function linkArcLengths(pts: readonly LinkPt[]): { arcs: number[]; total: number } {
  const arcs: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    arcs.push(arcs[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = arcs[arcs.length - 1] ?? 0;
  return { arcs, total: Number.isFinite(total) && total > 0 ? total : 0 };
}

export function linkFrameAt(pts: readonly LinkPt[], i: number): { tx: number; ty: number; nx: number; ny: number } {
  const a = pts[Math.max(0, i - 1)] ?? pts[0];
  const b = pts[Math.min(pts.length - 1, i + 1)] ?? pts[pts.length - 1];
  let tx = linkFin(b.x - a.x, 0);
  let ty = linkFin(b.y - a.y, 0);
  const m = Math.hypot(tx, ty);
  if (m < 1e-6) {
    tx = 1;
    ty = 0;
  } else {
    tx /= m;
    ty /= m;
  }
  return { tx, ty, nx: -ty, ny: tx };
}

export function linkPointOn(pts: readonly LinkPt[], arcs: readonly number[], total: number, d: number): LinkFrame {
  const dd = linkClamp(linkFin(d, 0), 0, Math.max(total, 1e-6));
  let i = 1;
  while (i < pts.length - 1 && arcs[i] < dd) i++;
  const a = Math.max(0, i - 1);
  const b = Math.min(pts.length - 1, i);
  const span = arcs[b] - arcs[a];
  const f = span > 1e-6 ? linkClamp((dd - arcs[a]) / span, 0, 1) : 0;
  const fr = linkFrameAt(pts, b);
  const pa = pts[a] ?? { x: 0, y: 0 };
  const pb = pts[b] ?? pa;
  return {
    x: linkFin(pa.x + (pb.x - pa.x) * f, pa.x),
    y: linkFin(pa.y + (pb.y - pa.y) * f, pa.y),
    tx: fr.tx,
    ty: fr.ty,
    nx: fr.nx,
    ny: fr.ny,
  };
}

export function linkCutPolyline(pts: readonly LinkPt[], arcs: readonly number[], total: number, sCut: number): LinkPt[] {
  if (sCut >= total - 1e-6) return pts.map((q) => ({ x: q.x, y: q.y }));
  if (!(pts.length > 0)) return [];
  const out: LinkPt[] = [{ x: pts[0].x, y: pts[0].y }];
  for (let i = 1; i < pts.length; i++) {
    if (arcs[i] <= sCut) {
      out.push({ x: pts[i].x, y: pts[i].y });
      continue;
    }
    const seg = arcs[i] - arcs[i - 1];
    const f = seg > 1e-6 ? linkClamp((sCut - arcs[i - 1]) / seg, 0, 1) : 0;
    out.push({
      x: linkFin(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, pts[i - 1].x),
      y: linkFin(pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f, pts[i - 1].y),
    });
    break;
  }
  if (out.length < 2) out.push({ x: out[0].x, y: out[0].y });
  return out;
}

/** Sanea un `pathOverride`: ≥2 puntos finitos (hasta `max`). */
export function linkSanitizePath(raw: readonly LinkPt[] | null | undefined, max = 256): LinkPt[] | null {
  if (!raw || typeof raw.length !== "number") return null;
  const out: LinkPt[] = [];
  for (let i = 0; i < raw.length && out.length < max; i++) {
    const q = raw[i];
    if (q && Number.isFinite(q.x) && Number.isFinite(q.y)) out.push({ x: q.x, y: q.y });
  }
  return out.length >= 2 ? out : null;
}

export interface LinkSpanSample extends LinkFrame {
  s: number;
  /** 0..1 a lo largo del tramo muestreado. */
  u: number;
}

/** Muestrea un tramo de arco [s0, s1] con frames tangente/normal. */
export function linkSampleSpan(
  pts: readonly LinkPt[],
  arcs: readonly number[],
  total: number,
  s0: number,
  s1: number,
  count: number,
): LinkSpanSample[] {
  const n = Math.max(2, Math.min(128, Math.round(linkFin(count, 20))));
  const lo = linkClamp(linkFin(s0, 0), 0, total);
  const hi = linkClamp(linkFin(s1, lo), lo, total);
  const out: LinkSpanSample[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const s = lo + (hi - lo) * u;
    const p = linkPointOn(pts, arcs, total, s);
    out.push({ x: p.x, y: p.y, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny, s, u });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Primitivas de dibujo                                                */
/* ------------------------------------------------------------------ */

export function linkTraceSmooth(ctx: CanvasRenderingContext2D, pts: readonly LinkPt[]): void {
  const n = pts.length;
  if (!n) return;
  ctx.beginPath();
  ctx.moveTo(linkFin(pts[0].x, 0), linkFin(pts[0].y, 0));
  if (n === 1) return;
  if (n === 2) {
    ctx.lineTo(linkFin(pts[1].x, 0), linkFin(pts[1].y, 0));
    return;
  }
  for (let i = 1; i < n - 1; i++) {
    const cx = linkFin(pts[i].x, 0);
    const cy = linkFin(pts[i].y, 0);
    ctx.quadraticCurveTo(cx, cy, (cx + linkFin(pts[i + 1].x, 0)) * 0.5, (cy + linkFin(pts[i + 1].y, 0)) * 0.5);
  }
  ctx.lineTo(linkFin(pts[n - 1].x, 0), linkFin(pts[n - 1].y, 0));
}

export function linkStrokeA(ctx: CanvasRenderingContext2D, color: string, alpha: number, width: number): void {
  const ga = linkFin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = linkClamp(ga * linkClamp(linkFin(alpha, 1), 0, 1), 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.2, linkFin(width, 1));
  ctx.stroke();
  ctx.globalAlpha = linkClamp(ga, 0, 1);
}

export function linkFillA(ctx: CanvasRenderingContext2D, color: string, alpha: number, x: number, y: number, r: number): void {
  const a = linkClamp(linkFin(alpha, 1), 0, 1);
  const rr = Math.max(0.05, linkFin(r, 1));
  if (a <= 0.003) return;
  const ga = linkFin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = linkClamp(ga * a, 0, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(linkFin(x, 0), linkFin(y, 0), rr, 0, LINK_TAU);
  ctx.fill();
  ctx.globalAlpha = linkClamp(ga, 0, 1);
}

export function linkRadialGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  core: string,
  glow: string,
  alpha: number,
): void {
  const a = linkClamp(linkFin(alpha, 1), 0, 1);
  const rr = linkFin(r, 0);
  if (!(rr > 0.2) || a <= 0.004) return;
  const px = linkFin(x, 0);
  const py = linkFin(y, 0);
  const g = ctx.createRadialGradient(px, py, 0, px, py, rr);
  g.addColorStop(0, linkWithAlpha(core, a));
  g.addColorStop(0.45, linkWithAlpha(glow, a * 0.55));
  g.addColorStop(1, linkWithAlpha(glow, 0));
  const ga = linkFin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py, rr, 0, LINK_TAU);
  ctx.fill();
  ctx.globalAlpha = linkClamp(ga, 0, 1);
}

export function linkDrawGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
): void {
  const rr = linkFin(r, 0);
  const a = linkClamp(linkFin(alpha, 1), 0, 1);
  if (!(rr > 0.3) || a <= 0.01) return;
  const px = linkFin(x, 0);
  const py = linkFin(y, 0);
  ctx.beginPath();
  ctx.moveTo(px - rr, py);
  ctx.lineTo(px + rr, py);
  ctx.moveTo(px, py - rr);
  ctx.lineTo(px, py + rr);
  linkStrokeA(ctx, color, a, Math.max(0.7, rr * 0.16));
}

/** Traza un rectángulo achaflanado centrado en el origen local. */
export function linkChamferPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  const c = linkClamp(linkFin(cut, 0), 0, Math.min(Math.abs(w), Math.abs(h)) * 0.45);
  const x1 = x + w;
  const y1 = y + h;
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x1 - c, y);
  ctx.lineTo(x1, y + c);
  ctx.lineTo(x1, y1 - c);
  ctx.lineTo(x1 - c, y1);
  ctx.lineTo(x + c, y1);
  ctx.lineTo(x, y1 - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}
