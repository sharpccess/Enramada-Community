/** Formas de ruta para el movimiento de cualquier objeto (ficha de movimiento).
 *
 * Módulo PURO y determinista: sin React, DOM, Tauri, red, reloj ni azar. Cada
 * forma se genera como puntos ABSOLUTOS de mundo (`PathPoint` de pathOrbit),
 * centrados en `cx,cy` e inscritos en la caja `w×h`. El consumidor decide el
 * cierre real del recorrido (`motionPathClosed`): rectangle/circle/eight son
 * figuras cerradas (el bucle añade el tramo último → primero); line/zigzag/wave
 * son abiertas de extremo a extremo.
 *
 * Resolución por defecto: 2 puntos para line, 8 para zigzag, 24 para
 * circle/eight/wave; rectangle siempre devuelve sus 4 esquinas.
 */
import type { PathPoint } from "./sceneMotionPath";

export type MotionShapeId = "line" | "rectangle" | "circle" | "eight" | "zigzag" | "wave";

export interface MotionShape {
  id: MotionShapeId;
  es: string;
  en: string;
}

/** Las 6 formas con nombres llanos para la barra del editor y la ficha. */
export const MOTION_SHAPES: readonly MotionShape[] = [
  { id: "line", es: "Línea", en: "Line" },
  { id: "rectangle", es: "Rectángulo", en: "Rectangle" },
  { id: "circle", es: "Círculo", en: "Circle" },
  { id: "eight", es: "Ocho", en: "Figure eight" },
  { id: "zigzag", es: "Zigzag", en: "Zigzag" },
  { id: "wave", es: "Onda", en: "Wave" },
] as const;

/** Lados que se cierran solos (el consumidor puede pedir ping-pong igualmente). */
export const CLOSED_MOTION_SHAPES: readonly MotionShapeId[] = ["rectangle", "circle", "eight"];

const DEFAULT_POINTS: Record<MotionShapeId, number> = {
  line: 2,
  rectangle: 8,
  circle: 24,
  eight: 24,
  zigzag: 8,
  wave: 24,
};

/** Caja de respaldo cuando el llamador no da medidas válidas. */
const FALLBACK_SPAN = 160;
/** Tope de muestras: una ruta editable no necesita más y acota entradas locas. */
const MAX_POINTS = 256;

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function spanOr(value: unknown): number {
  const number = finiteOr(value, FALLBACK_SPAN);
  return number > 0 ? number : FALLBACK_SPAN;
}

function resolution(shape: MotionShapeId, requested: unknown): number {
  const fallback = DEFAULT_POINTS[shape];
  const number = Math.round(finiteOr(requested, fallback));
  const minimum = shape === "circle" ? 3 : shape === "eight" ? 4 : 2;
  return Math.max(minimum, Math.min(MAX_POINTS, number > 0 ? number : fallback));
}

/**
 * Puntos de mundo de la forma pedida. `cx,cy` es el CENTRO de la figura y
 * `w,h` la caja que la contiene (la elipse del círculo y el ocho la tocan por
 * los cuatro lados). Determinista: mismas entradas ⇒ mismos puntos.
 */
export function shapePath(
  shape: MotionShapeId,
  opts: { cx: number; cy: number; w: number; h: number; points?: number },
): PathPoint[] {
  const cx = finiteOr(opts?.cx, 0);
  const cy = finiteOr(opts?.cy, 0);
  const w = spanOr(opts?.w);
  const h = spanOr(opts?.h);
  const halfW = w / 2;
  const halfH = h / 2;
  const n = resolution(shape, opts?.points);
  const points: PathPoint[] = [];

  switch (shape) {
    case "line": {
      /* Horizontal a la altura del centro, de izquierda a derecha. */
      for (let i = 0; i < n; i += 1) {
        points.push({ x: cx - halfW + (w * i) / (n - 1), y: cy });
      }
      return points;
    }
    case "rectangle": {
      /* Siempre las 4 esquinas, en sentido horario desde arriba-izquierda;
       * el cierre lo aporta el bucle (motionPathClosed). */
      return [
        { x: cx - halfW, y: cy - halfH },
        { x: cx + halfW, y: cy - halfH },
        { x: cx + halfW, y: cy + halfH },
        { x: cx - halfW, y: cy + halfH },
      ];
    }
    case "circle": {
      /* Elipse inscrita en la caja, sin duplicar el primer punto. */
      for (let i = 0; i < n; i += 1) {
        const t = (Math.PI * 2 * i) / n;
        points.push({ x: cx + Math.cos(t) * halfW, y: cy + Math.sin(t) * halfH });
      }
      return points;
    }
    case "eight": {
      /* Lemniscata (ocho tumbado): x = cos t, y = sin 2t recorre los dos
       * lóbulos y cruza por el centro; toca los cuatro lados de la caja. */
      for (let i = 0; i < n; i += 1) {
        const t = (Math.PI * 2 * i) / n;
        points.push({ x: cx + Math.cos(t) * halfW, y: cy + Math.sin(t * 2) * halfH });
      }
      return points;
    }
    case "zigzag": {
      /* Dientes de sierra horizontales: arriba/abajo alternos. */
      for (let i = 0; i < n; i += 1) {
        points.push({
          x: cx - halfW + (w * i) / (n - 1),
          y: cy + (i % 2 === 0 ? -halfH : halfH),
        });
      }
      return points;
    }
    case "wave": {
      /* Seno horizontal: dos ciclos completos a lo ancho de la caja; los
       * extremos quedan a la altura del centro. */
      for (let i = 0; i < n; i += 1) {
        const t = i / (n - 1);
        points.push({
          x: cx - halfW + w * t,
          y: cy + Math.sin(t * Math.PI * 4) * halfH,
        });
      }
      return points;
    }
    default:
      return points;
  }
}