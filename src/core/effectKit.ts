/**
 * Kit compartido por los dibujantes de efectos de revelado (Canvas 2D puro).
 * Todos los primitivos usan sólo métodos estándar compatibles con los
 * contextos falsos de las sondas (sin roundRect, filter, Path2D ni
 * createConicGradient) y nunca asignan valores no finitos.
 */
import type { EnramadaEffectId } from "./model";
import type { EnramadaTheme } from "./render";
import { clamp01, TAU, type EffectParticle } from "./effectMotion";

/**
 * Contexto que recibe cada dibujante. Contrato:
 * - `x,y` centro del nodo; `w,h` caja del nodo; `W=w+34`, `H=h+34`.
 * - El contenido del nodo SIEMPRE se dibuja debajo: con `u <= ~0.25` la cáscara
 *   debe taparlo; con `u >= 1` no debe taparlo (adorno residual mínimo).
 * - `u` es progreso lineal 0..1; `t` es tiempo ambiental en ms.
 * - `inTail` implica `u = 1` y `final = true`: comprobar `inTail` ANTES que `final`.
 * - `tail01` 0..1 es el avance de la cola residual; `tailAge` su edad en ms.
 * - `reduced` ya viene resuelto como `closed` (u=0) o `final` (u=1) sin cola.
 */
export interface EffectDrawCtx {
  ctx: CanvasRenderingContext2D;
  kind: EnramadaEffectId;
  x: number;
  y: number;
  w: number;
  h: number;
  W: number;
  H: number;
  u: number;
  t: number;
  accent: string;
  seed: number;
  rng: () => number;
  reduced: boolean;
  theme: EnramadaTheme;
  elapsedMs: number;
  durationMs: number;
  inTail: boolean;
  tailAge: number;
  tail01: number;
  final: boolean;
  closed: boolean;
}

export type EffectDrawFn = (d: EffectDrawCtx) => void;

/** Rectángulo redondeado como trazado (sin roundRect). */
export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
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

/** Resplandor radial que se desvanece a transparente. */
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a = 1): void {
  if (!(r > 0.1)) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = clamp01(a);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Trazado de estrella de `points` puntas (empieza arriba, gira con `rot`). */
export function starPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  points: number,
  outer: number,
  inner: number,
  rot = 0,
): void {
  const n = Math.max(2, Math.min(64, Math.floor(Number.isFinite(points) ? points : 5)));
  const ro = Math.max(0, Number.isFinite(outer) ? outer : 0);
  const ri = Math.max(0, Number.isFinite(inner) ? inner : 0);
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / n;
    const radius = i % 2 === 0 ? ro : ri;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Trazado de corazón centrado en (x,y) con radio característico `s`. */
export function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot = 0): void {
  const r = Math.max(0, Number.isFinite(s) ? s : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Number.isFinite(rot) ? rot : 0);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.75);
  ctx.bezierCurveTo(-r * 1.25, -r * 0.1, -r * 0.55, -r * 0.95, 0, -r * 0.32);
  ctx.bezierCurveTo(r * 0.55, -r * 0.95, r * 1.25, -r * 0.1, 0, r * 0.75);
  ctx.closePath();
  ctx.restore();
}

/** Trazado de rombo centrado en (x,y). */
export function diamondPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const hw = Math.max(0, Number.isFinite(w) ? w : 0) / 2;
  const hh = Math.max(0, Number.isFinite(h) ? h : 0) / 2;
  ctx.beginPath();
  ctx.moveTo(x, y - hh);
  ctx.lineTo(x + hw, y);
  ctx.lineTo(x, y + hh);
  ctx.lineTo(x - hw, y);
  ctx.closePath();
}

/** Destello de 4 puntas relleno de color. */
export function drawSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  color: string,
  alpha = 1,
): void {
  if (!(r > 0.01) || !(alpha > 0.003)) return;
  ctx.save();
  const prev = typeof ctx.globalAlpha === "number" && Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
  ctx.globalAlpha = prev * clamp01(alpha);
  starPath(ctx, x, y, 4, r, r * 0.3, rot);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function parseHex(hex: string): [number, number, number] | null {
  if (typeof hex !== "string") return null;
  const s = hex.trim().replace(/^#/, "");
  const full = s.length === 3 ? s.split("").map((ch) => ch + ch).join("") : s;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

/** Mezcla lineal de dos colores #rgb/#rrggbb (devuelve #rrggbb; si alguno es inválido, el otro). */
export function mixHex(a: string, b: string, t: number): string {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (!pa || !pb) return pa ? a : pb ? b : "#ffffff";
  const k = clamp01(t);
  const c = (i: number): string => Math.round(pa[i] + (pb[i] - pa[i]) * k).toString(16).padStart(2, "0");
  return `#${c(0)}${c(1)}${c(2)}`;
}

/**
 * Motas ambientales de la cola residual: rodean el nodo (fuera de su caja) y
 * se desvanecen con `tail01`. No consumen `rng`.
 */
export function drawTailMotes(
  d: EffectDrawCtx,
  particles: readonly EffectParticle[],
  colors: readonly string[],
  spread = 1,
): void {
  if (!d.inTail || !(d.tail01 < 1) || particles.length === 0 || colors.length === 0) return;
  const { ctx, x, y, W, H, t, tailAge, tail01, accent } = d;
  const fade = 1 - clamp01(tail01);
  const sp = Number.isFinite(spread) && spread > 0 ? spread : 1;
  const rx = W * 0.52 * sp;
  const ry = H * 0.52 * sp;
  const driftBase = Math.min(26, (Math.max(0, tailAge) / 1000) * 14);
  const n = Math.min(particles.length, 18);
  for (let i = 0; i < n; i++) {
    const p = particles[i];
    const wob = Math.sin(t * 0.002 + i * 1.7 + p.variant) * 5;
    const drift = 6 + driftBase * (0.5 + p.speed * 0.4);
    const ang = p.angle + wob * 0.02;
    const px = x + Math.cos(ang) * (rx + drift + wob);
    const py = y + Math.sin(ang) * (ry + drift * 0.8 + wob * 0.8);
    const twinkle = 0.55 + 0.45 * Math.sin(t * 0.006 + i * 2.1 + p.variant);
    const alpha = fade * fade * (0.3 + 0.45 * twinkle);
    const col = colors[i % colors.length] || accent;
    glow(ctx, px, py, 3 + p.size * 0.6, col, alpha);
  }
}
