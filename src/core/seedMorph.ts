/**
 * Tropikal Enramada — metamorfosis de semilla (morph entre dos variantes).
 *
 * Puro y determinista: al cambiar la semilla de un mapa (botón «Variando» o
 * campo numérico) el renderer interpola la geometría del enramado entre la
 * semilla anterior y la nueva durante ~2 s. Aquí viven el estado, el easing y
 * la mezcla de polilíneas/fases; el dibujo lo hace `render.ts`.
 */
export const ENRAMADA_SEED_MORPH_MS = 2000;

export interface SeedMorphState {
  from: number;
  to: number;
  start: number;
  duration: number;
}

export interface SeedMorphFrame {
  from: number;
  to: number;
  /** Progreso lineal 0..1. */
  u: number;
  /** Progreso suavizado 0..1 (easeInOutSine). */
  e: number;
  /** false cuando ya terminó (u >= 1). */
  active: boolean;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Easing sedoso (smootherstep de Perlin: arranque y frenado muy suaves, sin frenazos). */
export function easeSeedMorph(u: number): number {
  const k = clamp01(Number.isFinite(u) ? u : 1);
  return k * k * k * (k * (k * 6 - 15) + 10);
}

/** Estado del morph en `nowMs`; null si no hay morph válido. */
export function seedMorphAt(state: SeedMorphState | null | undefined, nowMs: number): SeedMorphFrame | null {
  if (!state || !Number.isFinite(state.from) || !Number.isFinite(state.to)) return null;
  if (state.from === state.to) return null;
  const now = Number.isFinite(nowMs) ? nowMs : state.start;
  const dur = Number.isFinite(state.duration) && state.duration > 0 ? state.duration : ENRAMADA_SEED_MORPH_MS;
  const start = Number.isFinite(state.start) ? state.start : now;
  const raw = (now - start) / dur;
  if (raw < 0) return { from: state.from, to: state.to, u: 0, e: 0, active: true };
  const u = clamp01(raw);
  return { from: state.from, to: state.to, u, e: easeSeedMorph(u), active: u < 1 };
}

export interface MorphPoint {
  x: number;
  y: number;
}

/** Remuestrea una polilínea a `n` puntos equidistantes por longitud de arco. */
export function resamplePath(pts: ReadonlyArray<MorphPoint>, n: number): MorphPoint[] {
  const count = Math.max(2, Math.floor(Number.isFinite(n) ? n : 2));
  const src = Array.isArray(pts) ? pts : [];
  if (src.length === 0) return [];
  if (src.length === 1) {
    const p = { x: Number.isFinite(src[0]?.x) ? src[0].x : 0, y: Number.isFinite(src[0]?.y) ? src[0].y : 0 };
    return Array.from({ length: count }, () => ({ ...p }));
  }
  const s: number[] = [0];
  for (let i = 1; i < src.length; i++) {
    s.push(s[i - 1] + Math.hypot(src[i].x - src[i - 1].x, src[i].y - src[i - 1].y));
  }
  const total = s[s.length - 1] || 1;
  const out: MorphPoint[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const d = (k / (count - 1)) * total;
    while (seg < s.length - 2 && s[seg + 1] < d) seg++;
    const span = Math.max(1e-6, s[seg + 1] - s[seg]);
    const f = clamp01((d - s[seg]) / span);
    out.push({
      x: src[seg].x + (src[seg + 1].x - src[seg].x) * f,
      y: src[seg].y + (src[seg + 1].y - src[seg].y) * f,
    });
  }
  return out;
}

/** Mezcla punto a punto dos polilíneas (las alinea por arco si difieren en nº de puntos). */
export function blendPointPaths(a: ReadonlyArray<MorphPoint>, b: ReadonlyArray<MorphPoint>, e: number): MorphPoint[] {
  const t = clamp01(Number.isFinite(e) ? e : 1);
  const a0 = Array.isArray(a) ? a : [];
  const b0 = Array.isArray(b) ? b : [];
  if (a0.length === 0) return b0.map((p) => ({ x: p.x, y: p.y }));
  if (b0.length === 0) return a0.map((p) => ({ x: p.x, y: p.y }));
  if (t <= 0) return a0.map((p) => ({ x: p.x, y: p.y }));
  if (t >= 1) return b0.map((p) => ({ x: p.x, y: p.y }));
  const n = Math.max(a0.length, b0.length);
  const A = a0.length === n ? a0 : resamplePath(a0, n);
  const B = b0.length === n ? b0 : resamplePath(b0, n);
  const out: MorphPoint[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x: A[i].x + (B[i].x - A[i].x) * t,
      y: A[i].y + (B[i].y - A[i].y) * t,
    });
  }
  return out;
}

/** Mezcla de fases 0..1 por el camino más corto (para pulsos que viajan por la rama). */
export function blendPhase01(a: number, b: number, e: number): number {
  const fa = Number.isFinite(a) ? a - Math.floor(a) : 0;
  const fb = Number.isFinite(b) ? b - Math.floor(b) : 0;
  let d = fb - fa;
  if (d > 0.5) d -= 1;
  if (d < -0.5) d += 1;
  const v = fa + d * clamp01(Number.isFinite(e) ? e : 1);
  return ((v % 1) + 1) % 1;
}
