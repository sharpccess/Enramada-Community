/**
 * Tropikal Enramada — objetos libres de escena (Hub y Mundo): rotación,
 * animación de giro y rutas de movimiento deterministas. Núcleo puro.
 */
import { buildPath, evaluatePath, type PathPoint, type PathTrack, type PathMode } from "./sceneMotionPath";
import { shapePath, type MotionShapeId } from "./sceneMotionShapes";

export type SceneMotionKind = MotionShapeId | "custom";
export type SceneMotionMode = PathMode;

export interface SceneMotion {
  kind: SceneMotionKind;
  /** Tamaño de la ruta predefinida alrededor del centro del objeto. */
  w?: number;
  h?: number;
  /** Puntos de ruta personalizada como desplazamientos desde el centro base. */
  points?: Array<[number, number]>;
  mode: SceneMotionMode;
  closed?: boolean;
  /** Avance en px/s. */
  speed: number;
  /** Desfase en segundos. */
  phase: number;
  /** Suavidad de esquinas 0..1. */
  smooth?: number;
  autoOrient?: boolean;
}

export interface SceneTransformFields {
  rotation?: number;
  spin?: boolean;
  spinSpeed?: number;
  spinDir?: 1 | -1;
  flipX?: boolean;
  flipY?: boolean;
}

export const SCENE_MOTION_KINDS: readonly SceneMotionKind[] = [
  "line",
  "rectangle",
  "circle",
  "eight",
  "zigzag",
  "wave",
  "custom",
];

const MOTION_KINDS = new Set<string>(SCENE_MOTION_KINDS);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const clamp = (n: number, lo: number, hi: number): number => (n < lo ? lo : n > hi ? hi : n);
const r2 = (n: number): number => Math.round(n * 100) / 100;
const r1 = (n: number): number => Math.round(n * 10) / 10;

function rec(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** Puntos [x,y] finitos, acotados y sin duplicados consecutivos (máx. 64). */
export function cleanScenePathPoints(raw: unknown, max = 64): Array<[number, number]> {
  if (!Array.isArray(raw)) return [];
  const out: Array<[number, number]> = [];
  for (const item of raw.slice(0, 200)) {
    let x: unknown;
    let y: unknown;
    if (Array.isArray(item)) {
      x = item[0];
      y = item[1];
    } else {
      const o = rec(item);
      x = o?.x;
      y = o?.y;
    }
    if (!isNum(x) || !isNum(y)) continue;
    const px = clamp(x, -20000, 20000);
    const py = clamp(y, -20000, 20000);
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev[0] - px) < 0.01 && Math.abs(prev[1] - py) < 0.01) continue;
    out.push([r2(px), r2(py)]);
    if (out.length >= max) break;
  }
  return out;
}

export function cleanSceneMotion(raw: unknown): SceneMotion | undefined {
  const o = rec(raw);
  if (!o) return undefined;
  const kind = typeof o.kind === "string" && MOTION_KINDS.has(o.kind) ? (o.kind as SceneMotionKind) : null;
  if (!kind) return undefined;
  const modeRaw = o.mode;
  const mode: SceneMotionMode =
    modeRaw === "pingpong" || modeRaw === "ping-pong" ? "pingpong" : modeRaw === "once" ? "once" : "loop";
  const points = kind === "custom" ? cleanScenePathPoints(o.points) : undefined;
  if (kind === "custom" && (!points || points.length < 2)) return undefined;
  const w = isNum(o.w) ? clamp(o.w, 20, 8000) : undefined;
  const h = isNum(o.h) ? clamp(o.h, 20, 8000) : undefined;
  const speed = isNum(o.speed) ? clamp(o.speed, 1, 3000) : 120;
  const phase = isNum(o.phase) ? clamp(o.phase, -600, 600) : 0;
  const smooth = isNum(o.smooth) ? clamp(o.smooth, 0, 1) : 0;
  const closed = typeof o.closed === "boolean" ? o.closed : undefined;
  const autoOrient = o.autoOrient === true ? true : undefined;
  const out: SceneMotion = {
    kind,
    mode,
    speed: r2(speed),
    phase: r2(phase),
  };
  if (w !== undefined) out.w = r2(w);
  if (h !== undefined) out.h = r2(h);
  if (points) out.points = points;
  if (closed !== undefined) out.closed = closed;
  if (smooth > 0) out.smooth = r2(smooth);
  if (autoOrient) out.autoOrient = true;
  return out;
}

export function cleanSceneRotation(raw: unknown): number | undefined {
  if (!isNum(raw)) return undefined;
  const v = clamp(raw, -3600, 3600);
  return Math.round(v * 100) / 100 === 0 ? 0 : Math.round(v * 100) / 100;
}

export function cleanSceneSpinSpeed(raw: unknown): number | undefined {
  if (!isNum(raw)) return undefined;
  return r1(clamp(raw, 1, 1440));
}

export function cleanSceneSpinDir(raw: unknown): 1 | -1 | undefined {
  if (raw === -1 || raw === "-1" || raw === false || raw === "ccw") return -1;
  if (raw === 1 || raw === "1" || raw === true || raw === "cw") return 1;
  return undefined;
}

export function cleanSceneTransformFields(raw: Record<string, unknown>): SceneTransformFields {
  const out: SceneTransformFields = {};
  const rotation = cleanSceneRotation(raw.rotationDeg ?? raw.rotation);
  if (rotation !== undefined && rotation !== 0) out.rotation = rotation;
  if (raw.spin === true) out.spin = true;
  const spinSpeed = cleanSceneSpinSpeed(raw.spinSpeed);
  if (spinSpeed !== undefined) out.spinSpeed = spinSpeed;
  const spinDir = cleanSceneSpinDir(raw.spinDir);
  if (spinDir === -1) out.spinDir = -1;
  if (raw.flip === true || raw.flipX === true) out.flipX = true;
  if (raw.flipY === true) out.flipY = true;
  return out;
}

/** Puntos absolutos de la ruta entorno al centro base del objeto. */
export function sceneMotionPathPoints(
  motion: SceneMotion | undefined,
  baseX: number,
  baseY: number,
  baseW: number,
  baseH: number,
): PathPoint[] {
  if (!motion) return [];
  if (motion.kind === "custom") {
    const pts = motion.points ?? [];
    return pts.map(([dx, dy]) => ({ x: baseX + dx, y: baseY + dy }));
  }
  const w = motion.w ?? Math.max(80, baseW * 2.2);
  const h = motion.h ?? Math.max(80, baseH * 2.2);
  const closedDefaults = motion.kind === "rectangle" || motion.kind === "circle" || motion.kind === "eight";
  void closedDefaults;
  return shapePath(motion.kind, { cx: baseX, cy: baseY, w, h });
}

export function sceneMotionTrack(
  motion: SceneMotion | undefined,
  baseX: number,
  baseY: number,
  baseW: number,
  baseH: number,
): PathTrack | null {
  if (!motion) return null;
  const points = sceneMotionPathPoints(motion, baseX, baseY, baseW, baseH);
  if (points.length < 2) return null;
  return buildPath(points, {
    speed: motion.speed,
    mode: motion.mode,
    closed: motion.closed,
    phase: motion.phase,
    autoOrient: motion.autoOrient === true,
    smooth: motion.smooth ?? 0,
  });
}

export interface ScenePose {
  x: number;
  y: number;
  /** Rotación total en grados (base + giro continuo + orientación de ruta). */
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  onPath: boolean;
}

/**
 * Muestrea la pose visual de un objeto en `timeSec`. El objeto se mueve por su
 * ruta (si existe) alrededor de `baseX/baseY` y suma rotación base, giro
 * continuo (`spin`) y orientación automática de la ruta.
 */
export function sampleSceneObjectPose(
  input: SceneTransformFields & { motion?: SceneMotion },
  base: { x: number; y: number; w: number; h: number },
  timeSec: number,
  reducedMotion = false,
): ScenePose {
  const t = reducedMotion ? 0 : Number.isFinite(timeSec) ? timeSec : 0;
  const baseRot = input.rotation ?? 0;
  const spin = input.spin === true ? (input.spinDir === -1 ? -1 : 1) * (input.spinSpeed ?? 72) * t : 0;
  let x = base.x;
  let y = base.y;
  let pathAngle = 0;
  let onPath = false;
  const motion = input.motion;
  if (motion) {
    const track = sceneMotionTrack(motion, base.x, base.y, base.w, base.h);
    if (track) {
      const sample = evaluatePath(track, t);
      x = sample.x;
      y = sample.y;
      onPath = true;
      if (motion.autoOrient) pathAngle = sample.angle;
    }
  }
  const rotation = baseRot + spin + pathAngle;
  return {
    x: r2(x),
    y: r2(y),
    rotation: r2(rotation),
    flipX: input.flipX === true,
    flipY: input.flipY === true,
    onPath,
  };
}

/** ¿La ruta/giro necesitan repintar con el tiempo? */
export function sceneObjectIsAnimated(input: SceneTransformFields & { motion?: SceneMotion }): boolean {
  return input.spin === true || !!input.motion;
}

/** Normaliza un ángulo a [0,360) para UI. */
export function normDeg(v: number): number {
  const a = v % 360;
  return Math.round((a < 0 ? a + 360 : a) * 100) / 100;
}
