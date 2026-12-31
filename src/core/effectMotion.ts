/**
 * Movimiento y partículas para los efectos de revelado: matemática pura,
 * determinista y sin DOM (sin NaN para entradas finitas).
 */
import { mulberry32 } from "./organicTrunk";

export { mulberry32 };

export const TAU = Math.PI * 2;

export function clamp01(v: number): number {
  return v > 0 ? (v > 1 ? 1 : v) : 0;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * (Number.isFinite(t) ? t : 0);
}

export function invLerp(a: number, b: number, v: number): number {
  return b === a ? 0 : (v - a) / (b - a);
}

/** Progreso local 0..1 de `u` dentro de la ventana [start, end]. */
export function phase(u: number, start: number, end: number): number {
  if (end <= start) return u >= end ? 1 : 0;
  return clamp01((u - start) / (end - start));
}

export function easeInQuad(t: number): number {
  const x = clamp01(t);
  return x * x;
}

export function easeOutQuad(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x;
}

export function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

export function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuart(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x * x;
}

export function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

export function easeInExpo(t: number): number {
  const x = clamp01(t);
  return x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, 10 * x - 10);
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeOutBack(t: number, s = 1.70158): number {
  const x = clamp01(t);
  const c = s + 1;
  const k = x - 1;
  return 1 + c * k * k * k + s * k * k;
}

export function easeInBack(t: number, s = 1.70158): number {
  const x = clamp01(t);
  const c = s + 1;
  return c * x * x * x - s * x * x;
}

export function easeOutElastic(t: number): number {
  const x = clamp01(t);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (TAU / 3)) + 1;
}

export function easeOutBounce(t: number): number {
  let x = clamp01(t);
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) {
    x -= 1.5 / d;
    return n * x * x + 0.75;
  }
  if (x < 2.5 / d) {
    x -= 2.25 / d;
    return n * x * x + 0.9375;
  }
  x -= 2.625 / d;
  return n * x * x + 0.984375;
}

/** Respuesta de resorte amortiguado 0→1 (sobrepasa 1 y se asienta). t en segundos. */
export function spring(t: number, damping = 7, frequency = 13): number {
  if (!(t > 0)) return 0;
  if (!Number.isFinite(t)) return 1;
  return 1 - Math.exp(-damping * t) * Math.cos(frequency * t);
}

/** Oscilación que decae: vale 0 en t=0. t en segundos. */
export function wobble(t: number, freq: number, decay: number): number {
  if (!(t > 0) || !Number.isFinite(t)) return 0;
  return Math.exp(-decay * t) * Math.sin(TAU * freq * t);
}

/** Campana gaussiana centrada en `center` (0..1). */
export function pulseBell(t: number, center: number, width: number): number {
  const w = width > 1e-6 ? width : 1e-6;
  const d = (t - center) / w;
  return Number.isFinite(d) ? Math.exp(-d * d) : 0;
}

/** Onda suave 0..1 de periodo 1 (para latidos y respiraciones). */
export function smoothPulse(t: number): number {
  return Number.isFinite(t) ? 0.5 + 0.5 * Math.sin(TAU * t) : 0;
}

/** PRNG determinista a partir de una semilla (admite cualquier número finito). */
export function stableRng(seed: number): () => number {
  const s = Number.isFinite(seed) ? Math.floor(seed) : 1;
  return mulberry32((s ^ 0x9e3779b9) >>> 0);
}

export interface EffectParticle {
  angle: number;
  /** Velocidad inicial en unidades de `dist` por segundo (antes del rozamiento). */
  speed: number;
  /** Tamaño base en px. */
  size: number;
  /** Giro en rad/s. */
  spin: number;
  /** Entero 0..7 para variar forma/color. */
  variant: number;
  /** Retardo de salida en ms. */
  delay: number;
  /** Rozamiento en 1/s (0 = sin rozamiento). */
  drag: number;
  /** Gravedad en unidades de `dist` por s² (positiva = hacia abajo). */
  gravity: number;
  /** Vida en segundos tras el retardo. */
  life: number;
}

export interface ParticleBurstOptions {
  angleMin?: number;
  angleMax?: number;
  speedMin?: number;
  speedMax?: number;
  sizeMin?: number;
  sizeMax?: number;
  delayMax?: number;
  drag?: number;
  gravity?: number;
  lifeMin?: number;
  lifeMax?: number;
  spinMax?: number;
}

export interface ParticleSample {
  x: number;
  y: number;
  alpha: number;
  rot: number;
  scale: number;
}

function finiteOr(v: number | undefined, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** Genera un lote determinista de partículas consumiendo `rng` en orden fijo (7 llamadas por partícula). */
export function makeParticles(rng: () => number, count: number, opts: ParticleBurstOptions = {}): EffectParticle[] {
  const n = Math.max(0, Math.min(512, Math.floor(finiteOr(count, 0))));
  const angleMin = finiteOr(opts.angleMin, 0);
  const angleMax = finiteOr(opts.angleMax, angleMin + TAU);
  const speedMin = Math.max(0, finiteOr(opts.speedMin, 0.8));
  const speedMax = Math.max(speedMin, finiteOr(opts.speedMax, 1.8));
  const sizeMin = Math.max(0, finiteOr(opts.sizeMin, 2.5));
  const sizeMax = Math.max(sizeMin, finiteOr(opts.sizeMax, 6));
  const delayMax = Math.max(0, finiteOr(opts.delayMax, 150));
  const drag = Math.max(0, finiteOr(opts.drag, 2.2));
  const gravity = finiteOr(opts.gravity, 0);
  const lifeMin = Math.max(0.05, finiteOr(opts.lifeMin, 0.9));
  const lifeMax = Math.max(lifeMin, finiteOr(opts.lifeMax, 1.6));
  const spinMax = Math.max(0, finiteOr(opts.spinMax, 8));
  const rnd = (): number => {
    const v = rng();
    return Number.isFinite(v) ? clamp01(v) : 0.5;
  };
  const out: EffectParticle[] = [];
  for (let i = 0; i < n; i++) {
    const angle = angleMin + (angleMax - angleMin) * rnd();
    const speed = speedMin + (speedMax - speedMin) * rnd();
    const size = sizeMin + (sizeMax - sizeMin) * rnd();
    const spin = (rnd() * 2 - 1) * spinMax;
    const variant = Math.min(7, Math.floor(rnd() * 8));
    const delay = delayMax * rnd();
    const life = lifeMin + (lifeMax - lifeMin) * rnd();
    out.push({ angle, speed, size, spin, variant, delay, drag, gravity, life });
  }
  return out;
}

/**
 * Posición/alfa/escala de una partícula en `ageMs` (ms desde el estallido) para
 * un alcance `dist` (px). Balística con rozamiento en forma cerrada; `delay` en
 * ms, `life` en s. Devuelve null antes del retardo o tras la vida.
 */
export function particleAt(
  p: EffectParticle,
  ageMs: number,
  dist: number,
  opts: { gravity?: number } = {},
): ParticleSample | null {
  if (!Number.isFinite(ageMs) || !Number.isFinite(dist) || dist <= 0) return null;
  const delay = Math.max(0, finiteOr(p.delay, 0));
  if (ageMs < delay) return null;
  const ageSec = (ageMs - delay) / 1000;
  const life = Math.max(0.05, finiteOr(p.life, 1));
  if (ageSec > life) return null;
  const k = Math.max(0, finiteOr(p.drag, 0));
  const speed = finiteOr(p.speed, 0);
  const travel = speed * dist * (k > 0 ? (1 - Math.exp(-k * ageSec)) / k : ageSec);
  const gUnits = finiteOr(opts.gravity, finiteOr(p.gravity, 0));
  const g = gUnits * dist;
  const x = Math.cos(p.angle) * travel;
  const y = Math.sin(p.angle) * travel + 0.5 * g * ageSec * ageSec;
  const rot = finiteOr(p.spin, 0) * ageSec;
  const fadeIn = clamp01(ageSec / 0.06);
  const fadeOut = 1 - clamp01((ageSec - life * 0.7) / (life * 0.3));
  const alpha = fadeIn * fadeOut;
  const scale = Math.max(0, finiteOr(p.size, 0)) * (1 - 0.3 * clamp01(ageSec / life));
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(alpha) || !Number.isFinite(rot) || !Number.isFinite(scale)) {
    return null;
  }
  return { x, y, alpha, rot, scale };
}
