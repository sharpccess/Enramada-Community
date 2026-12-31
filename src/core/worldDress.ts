/**
 * Tropikal Enramada — VESTUARIO DE MUNDOS TEMÁTICOS (Canvas 2D puro).
 *
 * Motivos y adornos por mundo y familia de nexo (madera, luz, cuerda, selva),
 * decoración de nodos, partículas del mundo y miniatura para la galería.
 */
import type { EnramadaMap, EnramadaLink, EnramadaWorldId } from "./model";
import type { EnramadaTheme } from "./render";
import { WORLD_THEMES } from "./worlds";
import { mulberry32 } from "./organicTrunk";

export type WorldFamily = "wood" | "light" | "rope" | "jungle";
export const WORLDS_DRESS_VERSION = 1;

export function worldFamilyOfLink(link: EnramadaLink): WorldFamily {
  if (link === "trunk" || link === "bark") return "wood";
  if (link === "energy" || link === "bolt" || link === "neon" || link === "nerve") return "light";
  if (link === "cable" || link === "chain" || link === "ribbon" || link === "spine") return "rope";
  return "jungle";
}

const TAU = Math.PI * 2;
const fin = (v: unknown, fb: number): number => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
interface Pt { x: number; y: number }

function arc(pts: ReadonlyArray<Pt>): { s: number[]; total: number } {
  const s: number[] = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { s, total: s[s.length - 1] || 1 };
}
function atArc(pts: ReadonlyArray<Pt>, s: number[], total: number, d: number): { p: Pt; tan: Pt } {
  const dist = clamp(d, 0, total);
  let i = 0;
  while (i < s.length - 2 && s[i + 1] < dist) i++;
  const span = Math.max(1e-6, s[i + 1] - s[i]);
  const f = clamp((dist - s[i]) / span, 0, 1);
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 2)];
  const tx = b.x - a.x, ty = b.y - a.y, m = Math.hypot(tx, ty) || 1;
  return { p: { x: pts[i].x + (pts[i + 1].x - pts[i].x) * f, y: pts[i].y + (pts[i + 1].y - pts[i].y) * f }, tan: { x: tx / m, y: ty / m } };
}
function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a = 1): void {
  if (!(r > 0.1)) return;
  ctx.save();
  ctx.globalAlpha = clamp(a, 0, 1);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ---------------------------------------------------------------- motivos */

type Motif = "pumpkin" | "bat" | "ghost" | "bone" | "snow" | "star" | "bauble" | "heart" | "petal" | "rose" | "thorn" | "flame" | "spark" | "confetti" | "streamer" | "pod" | "eye" | "marigold" | "pine" | "leaf" | "candy" | "cheveron" | "insignia" | "holly";

const MOTIFS: Record<EnramadaWorldId, Record<WorldFamily, Motif[]>> = {
  alien: { wood: ["pod", "eye", "pod"], light: ["eye", "spark"], rope: ["pod", "cheveron"], jungle: ["pod", "eye", "leaf"] },
  halloween: { wood: ["pumpkin", "bat", "thorn"], light: ["ghost", "spark"], rope: ["bat", "thorn"], jungle: ["pumpkin", "bat", "candy"] },
  navidad: { wood: ["pine", "bauble", "holly"], light: ["star", "spark"], rope: ["holly", "bauble"], jungle: ["holly", "pine", "bauble"] },
  amor: { wood: ["heart", "rose", "thorn"], light: ["heart", "spark"], rope: ["heart", "petal"], jungle: ["rose", "heart", "petal"] },
  guerra: { wood: ["thorn", "insignia"], light: ["flame", "spark"], rope: ["thorn", "insignia"], jungle: ["flame", "thorn"] },
  terror: { wood: ["ghost", "thorn", "bone"], light: ["ghost", "spark"], rope: ["bone", "thorn"], jungle: ["ghost", "bone"] },
  alegria: { wood: ["petal", "leaf", "star"], light: ["star", "spark"], rope: ["petal", "streamer"], jungle: ["petal", "leaf", "rose"] },
  fiesta: { wood: ["confetti", "streamer"], light: ["star", "confetti"], rope: ["streamer", "confetti"], jungle: ["confetti", "streamer", "star"] },
  accion: { wood: ["flame", "cheveron"], light: ["flame", "spark"], rope: ["cheveron", "spark"], jungle: ["flame", "cheveron"] },
  muertos: { wood: ["marigold", "bone", "leaf"], light: ["spark", "marigold"], rope: ["streamer", "marigold"], jungle: ["marigold", "petal"] },
};

const WORLD_TINT: Record<EnramadaWorldId, string> = {
  alien: "#9dff4f", halloween: "#ff8a1f", navidad: "#ffd76a", amor: "#ff6fae", guerra: "#ff8a3d",
  terror: "#b4ff5a", alegria: "#ffd447", fiesta: "#ff5ad1", accion: "#ff7a2f", muertos: "#ff9d2f",
};

function drawMotif(ctx: CanvasRenderingContext2D, m: Motif, x: number, y: number, r: number, ang: number, world: EnramadaWorldId, pulse: number, alpha: number, seed: number): void {
  if (!(r > 0.2) || alpha <= 0.01) return;
  const tint = WORLD_TINT[world];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const k = (seed % 7) / 7;
  if (m === "pumpkin") {
    ctx.fillStyle = tint; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * 0.82, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(40,14,4,0.55)"; ctx.lineWidth = Math.max(1, r * 0.12); ctx.beginPath(); ctx.moveTo(0, -r * 0.82); ctx.lineTo(0, r * 0.82); ctx.moveTo(-r * 0.5, -r * 0.62); ctx.lineTo(-r * 0.5, r * 0.62); ctx.moveTo(r * 0.5, -r * 0.62); ctx.lineTo(r * 0.5, r * 0.62); ctx.stroke();
    ctx.fillStyle = "#3a2410"; ctx.fillRect(-r * 0.12, -r * 1.18, r * 0.24, r * 0.4);
    ctx.fillStyle = "#fff0a8"; ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.1, r * 0.14, 0, TAU); ctx.arc(r * 0.32, -r * 0.1, r * 0.14, 0, TAU); ctx.fill();
  } else if (m === "bat") {
    ctx.fillStyle = "rgba(18,10,24,0.92)";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-r * 0.8, -r * 0.9, -r * 1.8, -r * 0.2); ctx.quadraticCurveTo(-r * 1.2, -r * 0.15, -r * 0.9, r * 0.35); ctx.quadraticCurveTo(-r * 0.45, 0, 0, r * 0.42); ctx.quadraticCurveTo(r * 0.45, 0, r * 0.9, r * 0.35); ctx.quadraticCurveTo(r * 1.2, -r * 0.15, r * 1.8, -r * 0.2); ctx.quadraticCurveTo(r * 0.8, -r * 0.9, 0, 0); ctx.fill();
    ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(-r * 0.16, -r * 0.06, r * 0.1, 0, TAU); ctx.arc(r * 0.16, -r * 0.06, r * 0.1, 0, TAU); ctx.fill();
  } else if (m === "ghost" || m === "pod") {
    const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.5);
    g.addColorStop(0, m === "ghost" ? "rgba(230,255,235,0.92)" : tint); g.addColorStop(1, "rgba(20,30,20,0.1)");
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(-r * 0.7, r * 0.8); ctx.quadraticCurveTo(-r * 0.85, -r * 0.7, 0, -r); ctx.quadraticCurveTo(r * 0.85, -r * 0.7, r * 0.7, r * 0.8); ctx.quadraticCurveTo(r * 0.3, r * 0.15, 0, r * 0.8); ctx.quadraticCurveTo(-r * 0.3, r * 0.15, -r * 0.7, r * 0.8); ctx.fill();
    ctx.fillStyle = "rgba(10,12,16,0.85)"; ctx.beginPath(); ctx.arc(-r * 0.24, -r * 0.22, r * 0.12, 0, TAU); ctx.arc(r * 0.24, -r * 0.22, r * 0.12, 0, TAU); ctx.fill();
  } else if (m === "bone") {
    ctx.strokeStyle = "rgba(240,236,214,0.92)"; ctx.lineWidth = Math.max(1.4, r * 0.34); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -r * 0.3); ctx.lineTo(r * 0.9, r * 0.3); ctx.stroke();
    ctx.fillStyle = "rgba(240,236,214,0.95)";
    ctx.beginPath(); ctx.arc(-r * 1.0, -r * 0.42, r * 0.32, 0, TAU); ctx.arc(-r * 0.88, -r * 0.12, r * 0.32, 0, TAU); ctx.arc(r * 1.0, r * 0.42, r * 0.32, 0, TAU); ctx.arc(r * 0.88, r * 0.12, r * 0.32, 0, TAU); ctx.fill();
  } else if (m === "snow") {
    ctx.strokeStyle = "rgba(240,250,255,0.95)"; ctx.lineWidth = Math.max(1, r * 0.18);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(-Math.cos(a) * r, -Math.sin(a) * r); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fill();
  } else if (m === "star") {
    const rr = r * (0.85 + 0.22 * Math.sin(pulse * 6 + k * 9));
    ctx.fillStyle = tint; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2, rad = i % 2 === 0 ? rr * 1.3 : rr * 0.5; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
    ctx.closePath(); ctx.fill();
  } else if (m === "bauble" || m === "candy") {
    const cols = m === "bauble" ? ["#ff5a5a", "#ffd76a", "#2f8a4a"] : ["#ff8a1f", "#b06bff", "#ffd23f"];
    ctx.fillStyle = cols[seed % cols.length]; ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = Math.max(1, r * 0.14); ctx.beginPath(); ctx.arc(0, 0, r * 0.95, -2.4, -0.9); ctx.stroke();
    ctx.fillStyle = "#e6c270"; ctx.fillRect(-r * 0.24, -r * 1.25, r * 0.48, r * 0.34);
  } else if (m === "holly") {
    ctx.fillStyle = "#2f8a4a";
    ctx.beginPath(); ctx.ellipse(-r * 0.4, 0, r * 0.9, r * 0.36, 0.5, 0, TAU); ctx.ellipse(r * 0.4, 0, r * 0.9, r * 0.36, -0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = "#ff5a5a"; ctx.beginPath(); ctx.arc(-r * 0.18, r * 0.1, r * 0.4, 0, TAU); ctx.arc(r * 0.18, r * 0.1, r * 0.4, 0, TAU); ctx.arc(0, -r * 0.22, r * 0.4, 0, TAU); ctx.fill();
  } else if (m === "pine") {
    ctx.strokeStyle = "#2f8a4a"; ctx.lineWidth = Math.max(1.2, r * 0.2); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.lineTo(r * 1.2, 0); ctx.stroke();
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.42, 0); ctx.lineTo(i * r * 0.42 - r * 0.32, -r * 0.62); ctx.moveTo(i * r * 0.42, 0); ctx.lineTo(i * r * 0.42 + r * 0.32, -r * 0.62); ctx.stroke(); }
    ctx.fillStyle = "#ffd76a"; ctx.beginPath(); ctx.arc(-r * 0.4, -r * 0.2, r * 0.22, 0, TAU); ctx.arc(r * 0.5, r * 0.1, r * 0.2, 0, TAU); ctx.fill();
  } else if (m === "heart") {
    const s = r * 0.95 * (0.9 + 0.12 * pulse);
    ctx.fillStyle = "#ff6fae"; ctx.beginPath();
    ctx.moveTo(0, s * 0.8); ctx.bezierCurveTo(-s * 1.3, -s * 0.15, -s * 0.55, -s * 1.0, 0, -s * 0.34); ctx.bezierCurveTo(s * 0.55, -s * 1.0, s * 1.3, -s * 0.15, 0, s * 0.8); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.beginPath(); ctx.arc(-s * 0.34, -s * 0.32, s * 0.18, 0, TAU); ctx.fill();
  } else if (m === "rose") {
    ctx.fillStyle = "#ff4f8a"; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(255,214,228,0.8)"; ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0.4, 5.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 1.2, 6.0); ctx.stroke();
    ctx.fillStyle = "#4a9a4a"; ctx.beginPath(); ctx.ellipse(r * 0.9, r * 0.35, r * 0.5, r * 0.22, 0.6, 0, TAU); ctx.fill();
  } else if (m === "petal" || m === "leaf" || m === "marigold") {
    const col = m === "marigold" ? "#ff9d2f" : m === "leaf" ? "#9bd46a" : (world === "amor" ? "#ffc2d8" : "#ffd447");
    ctx.fillStyle = col;
    if (m === "marigold") {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + pulse * 0.3; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.55, r * 0.26, a, 0, TAU); ctx.fill(); }
      ctx.fillStyle = "#7a3a10"; ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.42, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(40,60,20,0.4)"; ctx.lineWidth = Math.max(1, r * 0.1); ctx.beginPath(); ctx.moveTo(-r * 0.95, 0); ctx.lineTo(r * 0.95, 0); ctx.stroke();
    }
  } else if (m === "thorn") {
    ctx.strokeStyle = "rgba(230,220,200,0.9)"; ctx.lineWidth = Math.max(1.2, r * 0.2); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.lineTo(r * 1.2, 0); ctx.stroke();
    ctx.fillStyle = "rgba(240,230,210,0.95)";
    for (let i = -1; i <= 1; i++) { const dir = i % 2 === 0 ? 1 : -1; ctx.beginPath(); ctx.moveTo(i * r * 0.55 - r * 0.2, -dir * r * 0.08); ctx.lineTo(i * r * 0.55 + r * 0.05, -dir * r * 0.75); ctx.lineTo(i * r * 0.55 + r * 0.22, -dir * r * 0.08); ctx.closePath(); ctx.fill(); }
  } else if (m === "flame") {
    const f = r * (0.85 + 0.25 * Math.sin(pulse * 7 + k * 8));
    ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(0, -f * 1.5); ctx.quadraticCurveTo(f * 0.9, -f * 0.3, f * 0.42, f * 0.55); ctx.quadraticCurveTo(0, f * 0.95, -f * 0.42, f * 0.55); ctx.quadraticCurveTo(-f * 0.9, -f * 0.3, 0, -f * 1.5); ctx.fill();
    ctx.fillStyle = "#fff0b0"; ctx.beginPath(); ctx.ellipse(0, f * 0.25, f * 0.24, f * 0.5, 0, 0, TAU); ctx.fill();
  } else if (m === "spark" || m === "eye") {
    glowDot(ctx, 0, 0, r * (0.75 + 0.2 * pulse), tint, 0.9);
    if (m === "eye") { ctx.fillStyle = "#0a140a"; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55, r * 0.3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, TAU); ctx.fill(); }
  } else if (m === "confetti") {
    const cols = ["#ff5ad1", "#5af0ff", "#ffd447", "#9dff4f", "#ff7a2f"];
    ctx.fillStyle = cols[seed % cols.length]; ctx.fillRect(-r * 0.8, -r * 0.34, r * 1.6, r * 0.68);
    ctx.fillStyle = cols[(seed + 2) % cols.length]; ctx.fillRect(-r * 0.3, -r * 0.9, r * 0.6, r * 0.4);
  } else if (m === "streamer") {
    ctx.strokeStyle = tint; ctx.lineWidth = Math.max(1.4, r * 0.28); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-r * 1.1, 0); ctx.quadraticCurveTo(-r * 0.3, -r * 0.85, r * 0.2, 0); ctx.quadraticCurveTo(r * 0.7, r * 0.85, r * 1.2, 0); ctx.stroke();
  } else if (m === "cheveron") {
    ctx.strokeStyle = tint; ctx.lineWidth = Math.max(1.4, r * 0.26); ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(-r * 0.9, -r * 0.5); ctx.lineTo(-r * 0.1, 0); ctx.lineTo(-r * 0.9, r * 0.5); ctx.moveTo(-r * 0.1, -r * 0.5); ctx.lineTo(r * 0.7, 0); ctx.lineTo(-r * 0.1, r * 0.5); ctx.stroke();
  } else {
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = Math.max(1.3, r * 0.22);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.45, 0); ctx.lineTo(r * 0.45, 0); ctx.moveTo(0, -r * 0.45); ctx.lineTo(0, r * 0.45); ctx.stroke();
  }
  ctx.restore();
}

export interface WorldBranchDressOptions {
  ctx: CanvasRenderingContext2D;
  world: EnramadaWorldId;
  family: WorldFamily;
  a: { x: number; y: number };
  b: { x: number; y: number };
  path: ReadonlyArray<{ x: number; y: number }>;
  progress: number;
  timeMs: number;
  theme: EnramadaTheme;
  reduced: boolean;
  seed: number;
  widthScale: number;
}

export function drawWorldBranchDress(o: WorldBranchDressOptions): void {
  const { ctx, world, family, path } = o;
  if (!ctx || !Array.isArray(path) || path.length < 2) return;
  const pts = path.map((p) => ({ x: fin(p?.x, 0), y: fin(p?.y, 0) }));
  const { s, total } = arc(pts);
  const prog = clamp(fin(o.progress, 1), 0, 1);
  if (prog <= 0.02 || total < 8) return;
  const rnd = mulberry32(((Math.floor(fin(o.seed, 1)) | 0) ^ 0x77d0e5) >>> 0);
  const motifs = MOTIFS[world]?.[family] ?? ["spark"];
  const step = Math.max(46, Math.min(120, total / 5.5));
  const count = Math.max(1, Math.min(9, Math.floor((total * prog) / step)));
  const t = o.reduced ? 0 : fin(o.timeMs, 0);
  const baseR = clamp(5.5 * clamp(fin(o.widthScale, 1), 0.5, 3), 4.5, 13);
  const reduced = o.reduced;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const d = step * (i + 0.55) + (rnd() - 0.5) * step * 0.25;
    if (d > total * prog - 2) break;
    const at = atArc(pts, s, total, d);
    const side = i % 2 === 0 ? 1 : -1;
    const off = baseR * (1.15 + rnd() * 0.5) * side;
    const x = at.p.x - at.tan.y * off;
    const y = at.p.y + at.tan.x * off;
    const ang = Math.atan2(at.tan.y, at.tan.x) + side * 0.35 + (reduced ? 0 : Math.sin(t * 0.0018 + i * 1.7) * 0.16);
    const m = motifs[i % motifs.length];
    const pulse = reduced ? 0.4 : 0.5 + 0.5 * Math.sin(t * 0.0026 + i * 1.3);
    const a = clamp((total * prog - d) / 26, 0, 1);
    drawMotif(ctx, m, x, y, baseR * (0.85 + 0.3 * rnd()), ang, world, pulse, a, ((i + 1) * 7 + Math.floor(o.seed)) | 0);
  }
  /* pulso de familia sobre la línea */
  if (family === "light" || world === "alien" || world === "fiesta") {
    const col = WORLD_TINT[world];
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = col;
    ctx.globalAlpha = reduced ? 0.18 : 0.14 + 0.1 * Math.sin(t * 0.003 + total * 0.01);
    ctx.lineWidth = Math.max(3, baseR * 0.9);
    ctx.beginPath();
    const lim = Math.max(2, Math.ceil(pts.length * prog));
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < lim; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export interface WorldNodeDecorOptions {
  ctx: CanvasRenderingContext2D;
  world: EnramadaWorldId;
  x: number; y: number; w: number; h: number;
  isRoot: boolean;
  timeMs: number;
  reduced: boolean;
  theme: EnramadaTheme;
  seed: number;
}

export function drawWorldNodeDecor(o: WorldNodeDecorOptions): void {
  const { ctx, world, theme } = o;
  if (!ctx) return;
  const x = fin(o.x, 0), y = fin(o.y, 0);
  const w = Math.max(20, fin(o.w, 80)), h = Math.max(20, fin(o.h, 60));
  const hw = w / 2, hh = h / 2;
  const t = o.reduced ? 0 : fin(o.timeMs, 0);
  const pulse = o.reduced ? 0.4 : 0.5 + 0.5 * Math.sin(t * 0.0024 + (o.seed % 31));
  const tint = WORLD_TINT[world] || theme.accent;
  const fam = world === "halloween" || world === "terror" || world === "navidad" || world === "muertos";
  const cornerR = clamp(Math.min(w, h) * 0.12, 5, 11);
  ctx.save();
  /* marco de esquinas del mundo (no tapa el contenido) */
  ctx.strokeStyle = tint;
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = 0.55 + 0.2 * pulse;
  const L = cornerR * 1.7;
  const corners: Array<[number, number, number, number]> = [
    [x - hw, y - hh, 1, 1], [x + hw, y - hh, -1, 1], [x - hw, y + hh, 1, -1], [x + hw, y + hh, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * L, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * L);
    ctx.stroke();
  }
  const motif: Motif = world === "halloween" ? "bat" : world === "navidad" ? "holly" : world === "amor" ? "heart" : world === "terror" ? "ghost" : world === "alegria" ? "star" : world === "fiesta" ? "confetti" : world === "accion" ? "cheveron" : world === "muertos" ? "marigold" : world === "guerra" ? "insignia" : "eye";
  const r = clamp(cornerR * 0.9, 4.5, 9.5);
  drawMotif(ctx, motif, x + hw - 2, y - hh + 2, r, -0.2, world, pulse, 0.95, (o.seed | 0) + 3);
  if (world === "alien" || world === "terror" || world === "halloween") {
    drawMotif(ctx, motif, x - hw + 2, y + hh - 2, r * 0.8, 0.4, world, pulse, 0.8, (o.seed | 0) + 11);
  }
  if (fam && o.isRoot) {
    ctx.globalAlpha = 0.35 + 0.2 * pulse;
    ctx.strokeStyle = tint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, hw + 9, hh + 9, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWorldParticles(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  budget: number,
): void {
  if (!ctx) return;
  const world = (theme?.name || "") as EnramadaWorldId;
  const root = map?.nodes?.find((n) => n && n.parentId === null) ?? map?.nodes?.[0];
  const cx = fin(root?.x, 800), cy = fin(root?.y, 450);
  const w = 1700, h = 990;
  const seed = fin(map?.seed, 1337) >>> 0;
  const nodes = Array.isArray(map?.nodes) ? map.nodes.length : 0;
  const ambient = Math.min(clamp(nodes * 5 + 20, 24, 78), Math.max(0, fin(budget, 60)));
  if (ambient <= 0) return;
  const t = reduced ? 0 : fin(timeMs, 0);
  const rnd = mulberry32((seed ^ 0x91a7e5) >>> 0);
  const tint = WORLD_TINT[world] || theme.accent || "#ffb347";
  ctx.save();
  if (!reduced) ctx.globalCompositeOperation = "lighter";
  if (world === "navidad" || world === "alegria" || world === "alien") {
    /* nieve / motas de luz / esporas ascendentes */
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, sp = 0.35 + rnd() * 0.9, ph = rnd() * TAU, sz = 1.1 + rnd() * 2.1;
      const u = ((t * 0.000045 * sp + rnd()) % 1 + 1) % 1;
      const x = cx - w / 2 + bx + (reduced ? 0 : Math.sin(t * 0.0009 * sp + ph) * 26);
      const y = world === "alien" ? cy + h / 2 - u * h : cy - h / 2 + u * h;
      const col = world === "navidad" ? "#ffffff" : world === "alegria" ? (i % 2 ? "#ffd447" : "#4de1ff") : tint;
      glowDot(ctx, x, y, sz, col, Math.sin(u * Math.PI) * (world === "navidad" ? 0.85 : 0.6));
    }
  } else if (world === "amor") {
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, sp = 0.3 + rnd() * 0.7, ph = rnd() * TAU, sz = 1.6 + rnd() * 2.2;
      const u = ((t * 0.00004 * sp + rnd()) % 1 + 1) % 1;
      const x = cx - w / 2 + bx + (reduced ? 0 : Math.sin(t * 0.001 * sp + ph) * 30);
      const y = cy + h / 2 - u * h;
      if (i % 3 === 0) drawMotif(ctx, "heart", x, y, sz * 1.6, 0, "amor", 0.5, Math.sin(u * Math.PI) * 0.6, i);
      else glowDot(ctx, x, y, sz, i % 2 ? "#ffc2d8" : "#ff6fae", Math.sin(u * Math.PI) * 0.7);
    }
  } else if (world === "fiesta") {
    const cols = ["#ff5ad1", "#5af0ff", "#ffd447", "#9dff4f", "#ff7a2f"];
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, sp = 0.25 + rnd() * 0.55, ph = rnd() * TAU;
      const u = ((t * 0.00006 * sp + rnd()) % 1 + 1) % 1;
      const x = cx - w / 2 + bx + (reduced ? 0 : Math.sin(t * 0.0012 * sp + ph) * 34);
      const y = cy - h / 2 + u * h;
      if (i % 2 === 0) drawMotif(ctx, "confetti", x, y, 3 + rnd() * 2.4, t * 0.0015 + i, "fiesta", 0.5, 0.75, i);
      else glowDot(ctx, x, y, 1.8 + rnd() * 1.6, cols[i % cols.length], 0.55);
    }
  } else if (world === "halloween" || world === "terror" || world === "muertos") {
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, sp = 0.2 + rnd() * 0.5, ph = rnd() * TAU, sz = 1.5 + rnd() * 2.2;
      const u = ((t * 0.000045 * sp + rnd()) % 1 + 1) % 1;
      const x = cx - w / 2 + bx + (reduced ? 0 : Math.sin(t * 0.0008 * sp + ph) * 44);
      const y = cy - h / 2 + u * h;
      if (world === "halloween" && i % 5 === 0) drawMotif(ctx, "bat", x, y, sz * 1.5, Math.sin(t * 0.002 + i) * 0.3, "halloween", 0.5, 0.85, i);
      else if (world === "muertos" && i % 3 === 0) drawMotif(ctx, "marigold", x, y, sz * 1.5, t * 0.0006 + i, "muertos", 0.5, 0.7, i);
      else if (world === "terror" && i % 4 === 0) drawMotif(ctx, "ghost", x, y, sz * 1.6, 0, "terror", 0.5, 0.5, i);
      else glowDot(ctx, x, y, sz, world === "terror" ? "#b4ff5a" : world === "muertos" ? "#ff9d2f" : tint, Math.sin(u * Math.PI) * 0.55);
    }
  } else {
    /* guerra / accion: ascuas y chispas que suben */
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, sp = 0.5 + rnd() * 1.3, ph = rnd() * TAU, sz = 1 + rnd() * 1.8;
      const u = ((t * 0.00006 * sp + rnd()) % 1 + 1) % 1;
      const x = cx - w / 2 + bx + (reduced ? 0 : Math.sin(t * 0.0008 * sp + ph) * 30);
      const y = cy + h / 2 - u * h;
      glowDot(ctx, x, y, sz, i % 3 === 0 ? "#ffd23f" : tint, (1 - u) * (1 - u) * 0.85);
    }
  }
  ctx.restore();
}

export function drawWorldPreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  world: EnramadaWorldId | null,
  opts: { timeMs?: number; reduced?: boolean } = {},
): void {
  if (!ctx || !(w > 0) || !(h > 0)) return;
  const W = fin(w, 300), H = fin(h, 150);
  const t = opts.reduced ? 0 : fin(opts.timeMs, 0);
  const theme = world ? WORLD_THEMES[world] : null;
  const tint = world ? WORLD_TINT[world] : (theme?.accent || "#2ef2ff");
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, theme?.bgTop || "#0c0a1a");
  bg.addColorStop(0.55, theme?.bgMid || "#080613");
  bg.addColorStop(1, theme?.bgBottom || "#04030a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const g1 = ctx.createRadialGradient(W * 0.3, H * 0.25, 2, W * 0.3, H * 0.25, W * 0.65);
  g1.addColorStop(0, theme?.backdropGlowA || "rgba(90,100,255,0.24)");
  g1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(W * 0.78, H * 0.8, 2, W * 0.78, H * 0.8, W * 0.6);
  g2.addColorStop(0, theme?.backdropGlowB || "rgba(255,90,200,0.16)");
  g2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
  /* rama de muestra */
  const ax = W * 0.12, ay = H * 0.72, bx = W * 0.86, by = H * 0.36;
  const pts: Pt[] = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20, env = Math.sin(u * Math.PI);
    pts.push({ x: ax + (bx - ax) * u, y: ay + (by - ay) * u - env * H * 0.16 * (world ? 1 : 0.6) + env * Math.sin(u * 9 + t * 0.0012) * 5 });
  }
  ctx.strokeStyle = theme?.trunk?.base || "#5a4a8a";
  ctx.lineWidth = 8;
  ctx.globalAlpha = 0.9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) { const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2; ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my); }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  ctx.stroke();
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2.4;
  ctx.globalAlpha = 0.55;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y - 1.4);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y - 1.4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (world) {
    drawWorldBranchDress({ ctx, world, family: "wood", a: { x: ax, y: ay }, b: { x: bx, y: by }, path: pts, progress: 1, timeMs: t, theme: WORLD_THEMES[world], reduced: opts.reduced === true, seed: 11, widthScale: 1 });
    drawWorldParticles(ctx, { v: 1, theme: world, seed: 7, nodes: [{ id: "r", parentId: null, title: "", style: "pod", x: W * 0.5, y: H * 0.52 }] } as unknown as EnramadaMap, t, WORLD_THEMES[world], opts.reduced === true, 22);
  } else {
    for (let i = 0; i < 12; i++) {
      const x = (W * 0.12 + ((i * 73 + 31) % 76) * 0.01 * W) % W;
      const y = (H * 0.2 + ((i * 47 + 17) % 60) * 0.01 * H) % H;
      glowDot(ctx, x, y, 1.6 + (i % 3) * 0.6, i % 2 ? "#7dd3fc" : "#ffd27a", 0.5);
    }
  }
  /* nodos de muestra */
  const rootX = W * 0.3, rootY = H * 0.52;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = theme?.cardPlate || "rgba(18,16,32,0.9)";
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(rootX, rootY, 15, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(W * 0.68, H * 0.42, 10, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (world) {
    drawWorldNodeDecor({ ctx, world, x: rootX, y: rootY, w: 34, h: 34, isRoot: true, timeMs: t, reduced: opts.reduced === true, theme: WORLD_THEMES[world], seed: 5 });
  }
  ctx.restore();
}
