/**
 * Tropikal Enramada — arte del nexo «Articulado» (Canvas 2D puro, determinista).
 * Mecánico tipo armadura automotriz: viga de acero con biseles, placas
 * articuladas remachadas orientadas al tramo, bisagras circulares y línea de
 * luz ámbar interior que pulsa y viaja; punta luminosa al crecer, remaches y
 * brillo pequeño al completar, y pulso extra con `celebrate`. Sin shadowBlur,
 * filter ni roundRect; presupuesto acotado (≤16 placas, ≤80 placas/remaches).
 * Módulo NUEVO e independiente: el renderer aún no lo importa.
 */
import { growthWidthMul, GROWTH_TAPER_FLOOR, type GrowthTaperSpec } from "./growth";
import { strokePolylineTapered } from "./growthArt";

export interface MechLinkPalette {
  steelDark: string; steel: string; steelLight: string; edgeHi: string; bolt: string; glow: string; core: string;
}
export const MECH_LINK_PALETTE: MechLinkPalette = {
  steelDark: "#20252c", steel: "#3a434e", steelLight: "#6b7785", edgeHi: "#c7d2de",
  bolt: "#0d1014", glow: "#ffb020", core: "#fff3c4",
};
interface Pt { x: number; y: number }
const TAU = Math.PI * 2;
const MAX_PLATES = 16;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const fin = (v: unknown, fb: number): number => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const fract = (v: number): number => v - Math.floor(v);
/** Hash entero → [0,1) determinista; `hk(seed, k)` lo deriva por (seed, k). */
function h01(n: number): number {
  let h = (Math.floor(fin(n, 0)) | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const hk = (seed: number, k: number): number => h01(((seed | 0) ^ Math.imul(k | 0, 0x9e3779b1)) | 0);
// ---------------------------------------------------------------- color
function parseRgb(c: string): [number, number, number] | null {
  if (c.startsWith("#")) {
    const h = c.slice(1), v = /^[0-9a-f]{6}$/i.test(h) ? parseInt(h, 16) : NaN;
    return Number.isFinite(v) ? [(v >> 16) & 255, (v >> 8) & 255, v & 255] : null;
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(c);
  const n = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [];
  return n.length === 3 && n.every(Number.isFinite) ? [clamp(n[0], 0, 255), clamp(n[1], 0, 255), clamp(n[2], 0, 255)] : null;
}
function rgbHex(rgb: readonly number[]): string {
  const ch = (i: number): string => Math.round(clamp(fin(rgb[i], 0), 0, 255)).toString(16).padStart(2, "0");
  return `#${ch(0)}${ch(1)}${ch(2)}`;
}
/** Color CSS válido normalizado (#rrggbb o rgba(...)); cualquier otra cosa → null. */
function cleanColor(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) {
    const full = s.length === 4 ? `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}` : `#${s.slice(1, 7)}`;
    const rgb = parseRgb(full);
    return rgb ? rgbHex(rgb) : null;
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  const n = m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : [];
  if (n.length !== 4 || !n.every(Number.isFinite)) return null;
  return `rgba(${Math.round(clamp(n[0], 0, 255))},${Math.round(clamp(n[1], 0, 255))},${Math.round(clamp(n[2], 0, 255))},${clamp(n[3], 0, 1).toFixed(3)})`;
}
/** Paleta del nexo: acero fijo + luz ámbar (o acento válido del tema) en glow/core. */
export function mechLinkPaletteFor(theme: { accent?: string; accent2?: string } | null | undefined): MechLinkPalette {
  const acc = cleanColor(theme?.accent), acc2 = cleanColor(theme?.accent2);
  if (!acc && !acc2) return { ...MECH_LINK_PALETTE };
  const glow = acc ?? MECH_LINK_PALETTE.glow, g = parseRgb(glow);
  const core = acc2 ?? (g ? rgbHex([0, 1, 2].map((i) => 255 + (g[i] - 255) * 0.38)) : MECH_LINK_PALETTE.core);
  return { ...MECH_LINK_PALETTE, glow, core };
}
// ---------------------------------------------------------------- geometría
function arcLengths(pts: readonly Pt[]): { arcs: number[]; total: number } {
  const arcs: number[] = [0];
  for (let i = 1; i < pts.length; i++) arcs.push(arcs[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = arcs[arcs.length - 1];
  return { arcs, total: Number.isFinite(total) && total > 0 ? total : 0 };
}
function frameAt(pts: readonly Pt[], i: number): { tx: number; ty: number; nx: number; ny: number } {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  let tx = fin(b.x - a.x, 0), ty = fin(b.y - a.y, 0);
  const m = Math.hypot(tx, ty);
  if (m < 1e-6) { tx = 1; ty = 0; } else { tx /= m; ty /= m; }
  return { tx, ty, nx: -ty, ny: tx };
}
function pointOn(pts: readonly Pt[], arcs: readonly number[], total: number, d: number): { x: number; y: number; tx: number; ty: number } {
  const dd = clamp(fin(d, 0), 0, Math.max(total, 1e-6));
  let i = 1;
  while (i < pts.length - 1 && arcs[i] < dd) i++;
  const a = Math.max(0, i - 1), b = Math.min(pts.length - 1, i), span = arcs[b] - arcs[a];
  const f = span > 1e-6 ? clamp((dd - arcs[a]) / span, 0, 1) : 0, fr = frameAt(pts, b);
  return { x: fin(pts[a].x + (pts[b].x - pts[a].x) * f, pts[a].x), y: fin(pts[a].y + (pts[b].y - pts[a].y) * f, pts[a].y), tx: fr.tx, ty: fr.ty };
}
function cutPolyline(pts: readonly Pt[], arcs: readonly number[], total: number, sCut: number): Pt[] {
  if (sCut >= total - 1e-6) return pts.map((q) => ({ x: q.x, y: q.y }));
  const out: Pt[] = [{ x: pts[0].x, y: pts[0].y }];
  for (let i = 1; i < pts.length; i++) {
    if (arcs[i] <= sCut) { out.push({ x: pts[i].x, y: pts[i].y }); continue; }
    const seg = arcs[i] - arcs[i - 1], f = seg > 1e-6 ? clamp((sCut - arcs[i - 1]) / seg, 0, 1) : 0;
    out.push({ x: fin(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, pts[i - 1].x), y: fin(pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f, pts[i - 1].y) });
    break;
  }
  if (out.length < 2) out.push({ x: out[0].x, y: out[0].y });
  return out;
}
/** `pathOverride` utilizable: ≥2 puntos finitos (se descartan los no finitos). */
function overridePath(raw: readonly Pt[] | null | undefined): Pt[] | null {
  if (!raw || typeof raw.length !== "number") return null;
  const out: Pt[] = [];
  for (let i = 0; i < raw.length && out.length < 256; i++) {
    const q = raw[i];
    if (q && typeof q.x === "number" && typeof q.y === "number" && Number.isFinite(q.x) && Number.isFinite(q.y)) out.push({ x: q.x, y: q.y });
  }
  return out.length >= 2 ? out : null;
}
/** Polilínea determinista del nexo: arco suave (≤6% de la longitud), sin lazos. */
export function mechLinkPath(a: { x: number; y: number }, b: { x: number; y: number }, seed: number, samples = 24): { x: number; y: number }[] {
  const ax = fin(a?.x, 0), ay = fin(a?.y, 0), bx = fin(b?.x, 0), by = fin(b?.y, 0);
  const n = clamp(Math.round(fin(samples, 24)), 2, 64);
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  const ux = len > 1e-6 ? dx / len : 1, uy = len > 1e-6 ? dy / len : 0;
  const s = (Math.floor(fin(seed, 1)) >>> 0) || 1;
  const amp = len * 0.06 * (hk(s, 1) < 0.5 ? -1 : 1) * (0.72 + 0.28 * hk(s, 2));
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), off = amp * Math.sin(Math.PI * t), m = t * len;
    out.push({ x: fin(ax + ux * m - uy * off, ax + dx * t), y: fin(ay + uy * m + ux * off, ay + dy * t) });
  }
  out[0] = { x: ax, y: ay };
  out[n - 1] = { x: bx, y: by };
  return out;
}
/** Marcador de integración: el arte «Articulado» está disponible. */
export function mechStyleAvailable(): boolean { return true; }
/** Oscilación lateral mínima de tensión (extremos fijos; `reduced` la anula). */
function swayPath(pts: readonly Pt[], sway: number, t: number, seed: number, reduced: boolean, maxAmp: number): Pt[] {
  const amount = clamp(fin(sway, 1), 0, 3), out = pts.map((p) => ({ x: p.x, y: p.y }));
  const { total } = arcLengths(pts);
  if (reduced || amount <= 0.001 || pts.length < 3 || !(total > 0.5)) return out;
  const amp = Math.min(total * 0.01, Math.max(0, fin(maxAmp, 2))) * amount, tt = t * 0.0019, ph = hk(seed, 0x51) * TAU;
  for (let i = 1; i < pts.length - 1; i++) {
    const u = i / (pts.length - 1), env = Math.sin(Math.PI * u), fr = frameAt(pts, i);
    const w = Math.sin(tt + ph + u * 2.3) * 0.7 + Math.sin(tt * 1.73 + ph * 1.6) * 0.3, d = env * env * amp * w;
    out[i] = { x: fin(pts[i].x + fr.nx * d, pts[i].x), y: fin(pts[i].y + fr.ny * d, pts[i].y) };
  }
  return out;
}
// ---------------------------------------------------------------- primitivas
function traceSmooth(ctx: CanvasRenderingContext2D, pts: readonly Pt[]): void {
  const n = pts.length;
  if (!n) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (n === 1) return;
  if (n === 2) { ctx.lineTo(pts[1].x, pts[1].y); return; }
  for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) * 0.5, (pts[i].y + pts[i + 1].y) * 0.5);
  ctx.lineTo(pts[n - 1].x, pts[n - 1].y);
}
/** Rectángulo redondeado como trazado (sin roundRect). */
function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(fin(r, 0), Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y); ctx.lineTo(x + w - rad, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad); ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad); ctx.quadraticCurveTo(x, y, x + rad, y); ctx.closePath();
}
function withAlpha(color: string, alpha: number): string {
  const c = (color || "").trim(), a = clamp(fin(alpha, 1), 0, 1).toFixed(3);
  if (c.startsWith("#")) {
    let h = c.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const v = h.length >= 6 ? parseInt(h.slice(0, 6), 16) : NaN;
    if (Number.isFinite(v)) return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`;
  } else if (c.startsWith("rgb(")) return c.replace("rgb(", "rgba(").replace(")", `,${a})`);
  else if (c.startsWith("rgba(") && c.lastIndexOf(",") > 0) return `${c.slice(0, c.lastIndexOf(","))},${a})`;
  return c || "#000000";
}
function strokeA(ctx: CanvasRenderingContext2D, color: string, alpha: number, width: number): void {
  const ga = fin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = ga * clamp(fin(alpha, 1), 0, 1);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.2, fin(width, 1));
  ctx.stroke();
  ctx.globalAlpha = ga;
}
/** Trazo suave desplazado (pasadas de sombra/bisel). */
function strokePass(ctx: CanvasRenderingContext2D, pts: readonly Pt[], dx: number, dy: number, color: string, alpha: number, width: number): void {
  ctx.save();
  ctx.translate(dx, dy);
  traceSmooth(ctx, pts);
  strokeA(ctx, color, alpha, width);
  ctx.restore();
}
function fillA(ctx: CanvasRenderingContext2D, color: string, alpha: number, x: number, y: number, r: number): void {
  const a = clamp(fin(alpha, 1), 0, 1), rr = Math.max(0.05, fin(r, 1));
  if (a <= 0.003) return;
  const ga = fin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = ga * a;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(fin(x, 0), fin(y, 0), rr, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = ga;
}
/** Resplandor radial contenido (sin shadowBlur). */
function radialGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, core: string, glow: string, alpha: number): void {
  const a = clamp(fin(alpha, 1), 0, 1), rr = fin(r, 0);
  if (!(rr > 0.2) || a <= 0.004) return;
  const px = fin(x, 0), py = fin(y, 0), g = ctx.createRadialGradient(px, py, 0, px, py, rr);
  g.addColorStop(0, withAlpha(core, a));
  g.addColorStop(0.45, withAlpha(glow, a * 0.55));
  g.addColorStop(1, withAlpha(glow, 0));
  const ga = fin(ctx.globalAlpha as unknown, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
  ctx.globalAlpha = ga;
}
/** Destello de 4 puntas contenido (dos trazos finos). */
function drawGlint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  const rr = fin(r, 0), a = clamp(fin(alpha, 1), 0, 1);
  if (!(rr > 0.3) || a <= 0.01) return;
  const px = fin(x, 0), py = fin(y, 0);
  ctx.beginPath();
  ctx.moveTo(px - rr, py); ctx.lineTo(px + rr, py);
  ctx.moveTo(px, py - rr); ctx.lineTo(px, py + rr);
  strokeA(ctx, color, a, Math.max(0.7, rr * 0.16));
}
function plateRivet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, pal: MechLinkPalette): void {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = pal.bolt; ctx.fill();
  fillA(ctx, pal.edgeHi, 0.72, x - r * 0.28, y - r * 0.3, r * 0.34);
}
function drawHinge(ctx: CanvasRenderingContext2D, at: { x: number; y: number; tx: number; ty: number }, W: number, pal: MechLinkPalette, cel: number): void {
  const rH = Math.max(1.4, W * 0.32);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(Math.atan2(at.ty, at.tx));
  ctx.beginPath(); ctx.arc(0, 0, rH, 0, TAU);
  const g = ctx.createLinearGradient(0, -rH, 0, rH);
  g.addColorStop(0, pal.edgeHi); g.addColorStop(0.38, pal.steelLight); g.addColorStop(1, pal.steelDark);
  ctx.fillStyle = g; ctx.fill();
  strokeA(ctx, pal.bolt, 0.9, Math.max(0.8, W * 0.1));
  fillA(ctx, pal.steelDark, 0.95, 0, 0, rH * 0.58);
  fillA(ctx, pal.edgeHi, 0.95, 0, 0, rH * 0.28);
  if (cel > 0.01) fillA(ctx, pal.glow, 0.75 * cel, 0, 0, rH * 0.42);
  ctx.restore();
}
function endRivet(ctx: CanvasRenderingContext2D, p: Pt, W: number, pal: MechLinkPalette): void {
  const r = Math.max(1.6, W * 0.3);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fillStyle = pal.steelLight; ctx.fill();
  strokeA(ctx, pal.bolt, 0.9, Math.max(0.8, W * 0.1));
  fillA(ctx, pal.bolt, 0.95, p.x, p.y, r * 0.52);
  fillA(ctx, pal.edgeHi, 0.82, p.x - r * 0.16, p.y - r * 0.18, r * 0.2);
}
// ---------------------------------------------------------------- dibujo
/** Dibuja el nexo «Articulado» sobre la polilínea (a→b o `pathOverride`). */
export function drawMechLink(
  ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number },
  seed: number, progress: number, timeMs: number,
  theme: { accent?: string; accent2?: string } | null | undefined,
  opts?: { reduced?: boolean; widthScale?: number; pathOverride?: readonly { x: number; y: number }[] | null; celebrate?: number; sway?: number; taper?: GrowthTaperSpec | null },
): void {
  const prog = clamp(fin(progress, 0), 0, 1);
  if (prog <= 0.003) return;
  const pal = mechLinkPaletteFor(theme);
  const sInt = (Math.floor(fin(seed, 1)) >>> 0) || 1;
  const reduced = opts?.reduced === true, t = reduced ? 0 : fin(timeMs, 0);
  const w = clamp(fin(opts?.widthScale, 1), 0.2, 4), W = 10 * w;
  const cel = clamp(fin(opts?.celebrate, 0), 0, 1);
  const base = overridePath(opts?.pathOverride) ?? mechLinkPath(a, b, seed, 24);
  const full = swayPath(base, fin(opts?.sway, 1), t, sInt, reduced, W * 0.22);
  const { arcs, total } = arcLengths(full);
  if (!(total > 0.5)) return;
  const sCut = prog * total, done = prog >= 0.999;
  const vis = cutPolyline(full, arcs, total, sCut);
  if (vis.length < 2) return;
  const gt = opts?.taper ?? null;
  const gMulAt = (s: number): number =>
    gt ? growthWidthMul(clamp(s / Math.max(1e-6, total), 0, 1), gt.level, gt.floor ?? GROWTH_TAPER_FLOOR) : 1;
  const beamPass = (
    pts: readonly Pt[],
    dx: number,
    dy: number,
    color: string,
    alpha: number,
    width: number,
  ): void => {
    if (!gt) {
      strokePass(ctx, pts, dx, dy, color, alpha, width);
      return;
    }
    ctx.save();
    ctx.translate(dx, dy);
    strokePolylineTapered(ctx, pts, color, width, gt, { alpha, totalLength: total, roundCap: true });
    ctx.restore();
  };
  const tip = vis[vis.length - 1];
  const pulse = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(t * 0.0042 + sInt * 0.017);
  /* Normal del chord a→b: biseles coherentes aunque la polilínea curve. */
  const e0 = full[0], e1 = full[full.length - 1];
  const cdx = e1.x - e0.x, cdy = e1.y - e0.y, clen = Math.hypot(cdx, cdy);
  const bnx = clen > 1e-6 ? -cdy / clen : 0, bny = clen > 1e-6 ? cdx / clen : 1;
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  /* 1) sombra de contacto sutil (dos pasadas) */
  beamPass(vis, W * 0.2, W * 0.44, "rgba(0,0,0,0.32)", 1, W * 1.04);
  beamPass(vis, W * 0.08, W * 0.2, "rgba(0,0,0,0.22)", 1, W * 0.62);
  /* 2) viga de acero: contorno oscuro, cuerpo y biseles claro/oscuro */
  beamPass(vis, 0, 0, pal.bolt, 0.92, W * 1.0);
  beamPass(vis, 0, 0, pal.steelDark, 1, W * 0.8);
  beamPass(vis, bnx * W * 0.23, bny * W * 0.23, pal.steel, 0.9, W * 0.3);
  beamPass(vis, bnx * W * 0.3, bny * W * 0.3, pal.steelLight, 0.62, Math.max(0.7, W * 0.09));
  beamPass(vis, -bnx * W * 0.28, -bny * W * 0.28, pal.bolt, 0.55, Math.max(0.8, W * 0.12));

  /* 3) placas articuladas: rectángulos redondeados orientados al tramo */
  const count = clamp(Math.ceil(total / Math.max(W * 2.15, 1e-3)), 1, MAX_PLATES);
  const step = total / count, gap = Math.min(step * 0.24, W * 0.5), H = W * 0.92;
  const baseRad = Math.max(0.5, Math.min(W * 0.26, H * 0.3)), rivR = Math.max(0.45, W * 0.1);
  for (let i = 0; i < count; i++) {
    const pStart = i * step + gap * 0.5, pEnd = (i + 1) * step - gap * 0.5;
    const L = Math.min(pEnd - pStart, sCut - pStart);
    if (!(L > 0.9)) break;
    const gP = Math.max(0.38, gMulAt(pStart + L * 0.5));
    const Hp = H * gP;
    const baseRadP = Math.max(0.5, baseRad * Math.max(0.5, gP));
    const rivRP = Math.max(0.45, rivR * Math.max(0.5, gP));
    const at = pointOn(full, arcs, total, pStart + L * 0.5), radC = Math.min(baseRadP, L * 0.32);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(Math.atan2(at.ty, at.tx));
    rrect(ctx, -L / 2, -Hp / 2, L, Hp, radC);
    const g = ctx.createLinearGradient(0, -Hp / 2, 0, Hp / 2);
    g.addColorStop(0, pal.steelLight); g.addColorStop(0.42, pal.steel); g.addColorStop(1, pal.steelDark);
    ctx.fillStyle = g; ctx.fill();
    strokeA(ctx, pal.bolt, 0.9, Math.max(0.8, W * 0.11));
    const hl = Math.max(0.5, L * 0.5 - radC - Math.max(0.5, W * 0.24));
    const yHi = -Hp / 2 + Math.max(0.8, Hp * 0.17), yLo = Hp / 2 - Math.max(0.8, Hp * 0.17);
    ctx.beginPath(); ctx.moveTo(-hl, yHi); ctx.lineTo(hl, yHi);
    strokeA(ctx, pal.edgeHi, 0.58, Math.max(0.6, W * 0.085));
    ctx.beginPath(); ctx.moveTo(-hl, yLo); ctx.lineTo(hl, yLo);
    strokeA(ctx, pal.bolt, 0.62, Math.max(0.8, W * 0.13));
    if (L > rivRP * 5) {
      const off = clamp(W * 0.34, rivRP * 1.8, L * 0.32), side = i % 2 === 0 ? -1 : 1;
      plateRivet(ctx, -side * (L / 2 - off), side * Hp * 0.22, rivRP, pal);
      plateRivet(ctx, side * (L / 2 - off), -side * Hp * 0.22, rivRP, pal);
    }
    ctx.restore();
  }

  /* 4) bisagras circulares entre placas (aro, eje y pasador) */
  for (let i = 1; i < count; i++) {
    const d = i * step;
    if (d > sCut - 1.2) break;
    drawHinge(ctx, pointOn(full, arcs, total, d), W * Math.max(0.45, gMulAt(d)), pal, cel);
  }

  /* 5) línea de luz ámbar interior: pulso + cuenta luminosa que viaja */
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  traceSmooth(ctx, vis); strokeA(ctx, pal.glow, 0.28 + 0.2 * pulse + 0.24 * cel, W * 0.44);
  ctx.restore();
  traceSmooth(ctx, vis); strokeA(ctx, pal.glow, 0.62 + 0.22 * pulse + 0.16 * cel, Math.max(1, W * 0.17));
  traceSmooth(ctx, vis); strokeA(ctx, pal.core, 0.7 + 0.2 * pulse, Math.max(0.6, W * 0.075));
  const sBead = fract(t * 0.00019 * (0.75 + 0.5 * hk(sInt, 0x91)) + hk(sInt, 0x7a3)) * total;
  if (sBead <= sCut && sBead >= 0.5) {
    const at = pointOn(full, arcs, total, sBead);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    radialGlow(ctx, at.x, at.y, W * (1.05 + 0.25 * pulse), pal.core, pal.glow, reduced ? 0.62 : 0.82);
    ctx.restore();
    fillA(ctx, pal.core, 0.95, at.x, at.y, Math.max(0.9, W * 0.14));
  }

  /* 6) punta luminosa al crecer (glow contenido, sin shadowBlur) */
  if (!done) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    radialGlow(ctx, tip.x, tip.y, W * (1.5 + 0.35 * pulse), pal.core, pal.glow, 0.9);
    ctx.restore();
    fillA(ctx, pal.core, 0.95, tip.x, tip.y, Math.max(1.1, W * 0.2));
    drawGlint(ctx, tip.x, tip.y, W * (0.55 + 0.2 * pulse), pal.core, 0.85);
  }

  /* 7) celebración: pulso ámbar breve extra */
  if (cel > 0.01) {
    const mid = pointOn(full, arcs, total, Math.min(sCut, total * 0.5));
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    radialGlow(ctx, mid.x, mid.y, W * (2 + 1.3 * cel), pal.core, pal.glow, 0.55 * cel);
    if (done) {
      radialGlow(ctx, e0.x, e0.y, W * (1.4 + 0.9 * cel), pal.core, pal.glow, 0.45 * cel);
      radialGlow(ctx, e1.x, e1.y, W * (1.4 + 0.9 * cel), pal.core, pal.glow, 0.45 * cel);
    }
    ctx.restore();
  }

  /* 8) al completar: brillo pequeño en extremos + remaches finales */
  if (done) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    radialGlow(ctx, e0.x, e0.y, W * 1.05, pal.core, pal.glow, Math.min(1, 0.5 + 0.28 * pulse + 0.3 * cel));
    radialGlow(ctx, e1.x, e1.y, W * 1.3, pal.core, pal.glow, Math.min(1, 0.62 + 0.3 * pulse + 0.3 * cel));
    ctx.restore();
    endRivet(ctx, e0, W, pal);
    endRivet(ctx, e1, W, pal);
    drawGlint(ctx, e1.x, e1.y, W * (0.6 + 0.15 * pulse), pal.core, 0.8);
  }

  ctx.restore();
}
