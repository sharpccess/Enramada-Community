/** Ruta cíclica y órbita configurables (#182/#186).
 *
 * Núcleo puro y determinista (sin DOM, sin timers y sin azar): la posición y la
 * orientación se obtienen de un `dt` o de un tiempo explícito, así que Probar,
 * la vista previa y el export pueden compartir la misma matemática. Es
 * compatible con las propiedades que ya usa la vista previa:
 *
 *  - `motion: "path"` recorre `motionPath` (puntos absolutos del CENTRO del
 *    cuerpo). Por defecto el recorrido es un bucle cerrado, igual que el
 *    polígono de la vista previa; `motionPathMode` puede pedir `"pingpong"` o
 *    `"once"` (avanza hasta el extremo y se detiene).
 *  - `motion: "orbit"` gira alrededor del centro de otro elemento con
 *    `motionRadius` y `motionSpeed` (px/s → rad/s = speed / radius), como la
 *    vista previa; `motionDirection` invierte el sentido.
 *  - `motionPhase` es un desfase temporal en segundos (la vista previa usa
 *    índice × 0,7 s) y `motionStartAngle` el ángulo inicial de la órbita.
 *
 * Las muestras devuelven el CENTRO del cuerpo; quien dibuja resta `w / 2` y
 * `h / 2` (la vista previa ya lo hace). `angle` es la orientación en grados
 * [0, 360): la tangente de la ruta, invirtiéndose en el tramo de vuelta del
 * ping-pong, o la tangente de la órbita según su sentido de giro.
 */

export interface PathPoint {
  x: number;
  y: number;
  /** Espejo manual del punto; la orientación automática rota por la tangente. */
  flipX?: boolean;
  /** Espejo vertical manual del punto; nunca se deduce de la tangente. */
  flipY?: boolean;
}

export type PathMode = "loop" | "pingpong" | "once";

/** Sentido de giro: 1 es el de la vista previa; -1 el contrario. */
export type MotionDirection = 1 | -1;

export const PATH_DEFAULTS = {
  speed: 120,
  mode: "loop" as PathMode,
  phase: 0,
} as const;

export const ORBIT_DEFAULTS = {
  radius: 80,
  speed: 120,
  phase: 0,
  startAngle: 0,
  direction: 1 as MotionDirection,
} as const;

/** Tolerancia de coma flotante para considerar alcanzado un extremo. */
const EPS = 1e-9;

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function positiveOr(value: unknown, fallback: number): number {
  const number = finiteOr(value, fallback);
  return number > 0 ? number : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function mod(value: number, period: number): number {
  const result = value % period;
  return result < 0 ? result + period : result;
}

function normalizeDegrees(value: number): number {
  const angle = value % 360;
  return angle < 0 ? angle + 360 : angle;
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function pathModeOf(value: unknown): PathMode {
  if (value === "pingpong" || value === "ping-pong" || value === "back-and-forth") return "pingpong";
  if (value === "once" || value === "stop") return "once";
  return PATH_DEFAULTS.mode;
}

/* ------------------------------------------------------------------ */
/* Ruta polilínea                                                      */
/* ------------------------------------------------------------------ */

export interface PathConfig {
  points: PathPoint[];
  /** Avance en píxeles por segundo. */
  speed: number;
  mode: PathMode;
  /** Añade el tramo último → primero (el bucle de la vista previa). */
  closed: boolean;
  /** Desfase temporal en segundos aplicado al arrancar. */
  phase: number;
  /** Apunta el sprite por la tangente del tramo (respeta el flip manual). */
  autoOrient: boolean;
  /** Radio de las esquinas como fracción del tramo (0 = polilínea recta). */
  smooth: number;
}

export interface PathOptions {
  speed?: number;
  mode?: PathMode;
  closed?: boolean;
  phase?: number;
  autoOrient?: boolean;
  smooth?: number;
}

export interface PathSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  len: number;
  /** Distancia acumulada al inicio del tramo. */
  start: number;
  /** Tangente del tramo en grados [0, 360). */
  angle: number;
  /** Tangente continua en los extremos; si faltan se usa `angle`. */
  angleStart?: number;
  angleEnd?: number;
  /** Índices en `PathTrack.points` para resolver el flip manual del punto. */
  aIndex: number;
  bIndex: number;
}

export interface PathTrack extends PathConfig {
  segments: PathSegment[];
  total: number;
}

/** Esquinas redondeadas de una ruta: los puntos siguen siendo los controles,
 *  pero cada vértice se sustituye por un arco cuadrático tangente a sus dos
 *  tramos. `smooth` 0 conserva exactamente la polilínea anterior. */
export function roundedPathSegments(
  points: readonly PathPoint[],
  closed: boolean,
  smooth: number,
): { segments: PathSegment[]; total: number } {
  const clean: PathPoint[] = [];
  for (const point of points) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    const next: PathPoint = { x: point.x, y: point.y };
    if (typeof point.flipX === "boolean") next.flipX = point.flipX;
    if (typeof point.flipY === "boolean") next.flipY = point.flipY;
    clean.push(next);
  }
  const n = clean.length;
  if (n < 2) return { segments: [], total: 0 };
  const amount = clamp(finiteOr(smooth, 0), 0, 1);
  const radiusOf = (index: number): number => {
    if (!closed && (index === 0 || index === n - 1)) return 0;
    const prev = clean[(index - 1 + n) % n];
    const point = clean[index];
    const next = clean[(index + 1) % n];
    const before = Math.hypot(point.x - prev.x, point.y - prev.y);
    const after = Math.hypot(next.x - point.x, next.y - point.y);
    return Math.min(before, after) * 0.45 * amount;
  };
  const radii = clean.map((_, index) => radiusOf(index));
  /* Una esquina cerrada necesita más muestras que una suave: con 10 tramos
   * fijos, un giro de 150° avanzaba a saltos de 40° por fotograma. La
   * densidad sigue al ángulo real (≈2° por tramo) para que la tangente sea
   * gradual en Probar, preview y export. */
  const stepsOf = (index: number): number => {
    if (radii[index] <= 1e-6) return 10;
    const prev = clean[(index - 1 + n) % n];
    const point = clean[index];
    const next = clean[(index + 1) % n];
    const incoming = Math.atan2(point.y - prev.y, point.x - prev.x);
    const outgoing = Math.atan2(next.y - point.y, next.x - point.x);
    let turn = Math.abs(normalizeDegrees(((outgoing - incoming) * 180) / Math.PI));
    if (turn > 180) turn = 360 - turn;
    return Math.max(10, Math.min(90, Math.ceil(turn / 2)));
  };
  const steps = clean.map((_, index) => stepsOf(index));
  const segments: PathSegment[] = [];
  let total = 0;
  const add = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    aIndex: number,
    bIndex: number,
    angleStart?: number,
    angleEnd?: number,
  ): void => {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (!(len > 1e-7)) return;
    const angle = normalizeDegrees((Math.atan2(dy, dx) * 180) / Math.PI);
    segments.push({
      ax,
      ay,
      bx,
      by,
      len,
      start: total,
      angle,
      angleStart: normalizeDegrees(angleStart ?? angle),
      angleEnd: normalizeDegrees(angleEnd ?? angle),
      aIndex,
      bIndex,
    });
    total += len;
  };
  const edges = closed ? n : n - 1;
  for (let index = 0; index < edges; index += 1) {
    const nextIndex = (index + 1) % n;
    const a = clean[index];
    const b = clean[nextIndex];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (!(len > 1e-7)) continue;
    const ux = dx / len;
    const uy = dy / len;
    let startRadius = radii[index];
    let endRadius = radii[nextIndex];
    const pair = startRadius + endRadius;
    if (pair > len * 0.9) {
      const factor = (len * 0.9) / pair;
      startRadius *= factor;
      endRadius *= factor;
    }
    const startX = a.x + ux * startRadius;
    const startY = a.y + uy * startRadius;
    const endX = b.x - ux * endRadius;
    const endY = b.y - uy * endRadius;
    add(startX, startY, endX, endY, index, nextIndex);
    if (endRadius > 1e-6) {
      const after = clean[(nextIndex + 1) % n];
      const ox = after.x - b.x;
      const oy = after.y - b.y;
      const outLen = Math.hypot(ox, oy);
      if (!(outLen > 1e-7)) continue;
      const vx = ox / outLen;
      const vy = oy / outLen;
      const outX = b.x + vx * endRadius;
      const outY = b.y + vy * endRadius;
      const dot = Math.max(-1, Math.min(1, ux * vx + uy * vy));
      const theta = Math.acos(dot);
      if (theta <= 1e-4) continue;
      /* Arco circular tangente a los dos tramos: radio constante y tangente
       * continua. Una Bézier con el vértice como control se cerraba demasiado
       * en las horquillas y la orientación saltaba entre fotogramas. */
      const radius = endRadius / Math.tan(Math.min(Math.PI / 2 - 1e-4, theta / 2));
      const cross = ux * vy - uy * vx;
      const side = cross >= 0 ? 1 : -1;
      const nx = side > 0 ? -uy : uy;
      const ny = side > 0 ? ux : -ux;
      const cx = endX + nx * radius;
      const cy = endY + ny * radius;
      const a0 = Math.atan2(endY - cy, endX - cx);
      const a1 = Math.atan2(outY - cy, outX - cx);
      let sweep = a1 - a0;
      if (side > 0 && sweep < 0) sweep += Math.PI * 2;
      if (side < 0 && sweep > 0) sweep -= Math.PI * 2;
      const arcSteps = steps[nextIndex];
      const tangentAt = (angle: number): number =>
        normalizeDegrees(((angle + (side > 0 ? Math.PI / 2 : -Math.PI / 2)) * 180) / Math.PI);
      let px = endX;
      let py = endY;
      let previousTangent = tangentAt(a0);
      for (let step = 1; step <= arcSteps; step += 1) {
        const angle = a0 + sweep * (step / arcSteps);
        const qx = cx + Math.cos(angle) * radius;
        const qy = cy + Math.sin(angle) * radius;
        const tangent = tangentAt(angle);
        add(px, py, qx, qy, nextIndex, nextIndex, previousTangent, tangent);
        px = qx;
        py = qy;
        previousTangent = tangent;
      }
    }
  }
  return { segments, total };
}

/** Estado serializable de la ruta. `distance` es la posición doblada dentro de
 *  la ruta (0..total) y `direction` sólo cambia en ping-pong. */
export interface PathState {
  distance: number;
  direction: MotionDirection;
  /** La ruta `once` ya llegó al extremo y no vuelve a avanzar. */
  done: boolean;
}

export interface PathSample {
  /** Centro del cuerpo, en coordenadas absolutas (igual que `motionPath`). */
  x: number;
  y: number;
  /** Orientación tangente en grados [0, 360). */
  angle: number;
  /** Espejo efectivo del punto de origen del tramo (manual o automático). */
  flipX: boolean;
  /** Espejo vertical manual del punto de origen del tramo. */
  flipY: boolean;
  /** Distancia doblada recorrida dentro de la ruta (0..total). */
  distance: number;
  /** Fracción recorrida dentro de la ruta (0..1). */
  progress: number;
  segment: number;
  direction: MotionDirection;
  done: boolean;
}

/**
 * Construye la pista con los puntos válidos (finitos) y descarta tramos de
 * longitud cero. Devuelve `null` si quedan menos de dos puntos o no hay
 * recorrido. En modo `loop` el cierre se añade por defecto; en `pingpong` y
 * `once` la ruta es abierta salvo que `closed` diga lo contrario.
 */
export function buildPath(points: readonly PathPoint[], options: PathOptions = {}): PathTrack | null {
  if (!Array.isArray(points)) return null;
  const clean: PathPoint[] = [];
  for (const point of points) {
    if (!point || typeof point !== "object") continue;
    const x = (point as { x?: unknown }).x;
    const y = (point as { y?: unknown }).y;
    if (typeof x !== "number" || !Number.isFinite(x)) continue;
    if (typeof y !== "number" || !Number.isFinite(y)) continue;
    const cleanPoint: PathPoint = { x, y };
    const flipX = (point as { flipX?: unknown }).flipX;
    const flipY = (point as { flipY?: unknown }).flipY;
    if (typeof flipX === "boolean") cleanPoint.flipX = flipX;
    if (typeof flipY === "boolean") cleanPoint.flipY = flipY;
    clean.push(cleanPoint);
  }
  if (clean.length < 2) return null;

  const mode = pathModeOf(options.mode);
  const closed = boolOr(options.closed, mode === "loop");
  const speed = positiveOr(options.speed, PATH_DEFAULTS.speed);
  const phase = finiteOr(options.phase, PATH_DEFAULTS.phase);
  const autoOrient = boolOr(options.autoOrient, false);
  const smooth = clamp(finiteOr(options.smooth, 0), 0, 1);
  const { segments, total } = roundedPathSegments(clean, closed, smooth);
  if (!(total > 0)) return null;
  return { points: clean, speed, mode, closed, phase, autoOrient, smooth, segments, total };
}

/** Normaliza las propiedades reales del elemento; sólo actúa con
 *  `motion: "path"` y al menos dos puntos finitos en `motionPath`. */
export function pathConfigOf(properties: Record<string, unknown>): PathConfig | null {
  if (!properties || typeof properties !== "object") return null;
  /* El editor visual antiguo guardaba motionPath sin `motion:"path"`. Si no hay
   * otra conducta declarada, la ruta es la intención; una órbita/patrulla
   * explícita sigue mandando. */
  if (properties.motion != null && properties.motion !== "path") return null;
  const raw = properties.motionPath;
  if (!Array.isArray(raw)) return null;
  const points: PathPoint[] = [];
  for (const point of raw) {
    if (!point || typeof point !== "object") continue;
    const x = (point as { x?: unknown }).x;
    const y = (point as { y?: unknown }).y;
    if (typeof x !== "number" || !Number.isFinite(x)) continue;
    if (typeof y !== "number" || !Number.isFinite(y)) continue;
    const cleanPoint: PathPoint = { x, y };
    const flipX = (point as { flipX?: unknown }).flipX;
    const flipY = (point as { flipY?: unknown }).flipY;
    if (typeof flipX === "boolean") cleanPoint.flipX = flipX;
    if (typeof flipY === "boolean") cleanPoint.flipY = flipY;
    points.push(cleanPoint);
  }
  if (points.length < 2) return null;
  const mode = pathModeOf(properties.motionPathMode);
  const autoOrient = boolOr(properties.motionPathAutoOrient, false);
  /* Un objeto que apunta por la tangente suele ser un vehículo: nace con
   * curva suave si nadie ha fijado la intensidad. 0 explícito sigue recto. */
  const smoothValue = properties.motionPathSmooth;
  const smooth = smoothValue == null
    ? (autoOrient ? 0.6 : 0)
    : clamp(finiteOr(smoothValue, 0), 0, 100) / 100;
  return {
    points,
    speed: positiveOr(properties.motionSpeed, PATH_DEFAULTS.speed),
    mode,
    closed: boolOr(properties.motionPathClosed, mode === "loop"),
    phase: finiteOr(properties.motionPhase, PATH_DEFAULTS.phase),
    autoOrient,
    smooth,
  };
}

/** Pista construida directamente desde `properties.motionPath`. */
export function pathTrackOf(properties: Record<string, unknown>): PathTrack | null {
  const config = pathConfigOf(properties);
  return config ? buildPath(config.points, config) : null;
}

/** Dobla una distancia recorrida (cualquier real) al estado de la ruta. */
function foldPathDistance(track: PathTrack, raw: number): PathState {
  if (track.mode === "loop") {
    return { distance: mod(raw, track.total), direction: 1, done: false };
  }
  if (track.mode === "once") {
    const done = raw >= track.total - EPS;
    return { distance: done ? track.total : clamp(raw, 0, track.total), direction: 1, done };
  }
  const period = track.total * 2;
  const folded = mod(raw, period);
  if (folded > track.total) {
    return { distance: period - folded, direction: -1, done: false };
  }
  return { distance: folded, direction: 1, done: false };
}

/** Estado inicial, con el desfase `phase` ya aplicado. */
export function pathState(track: PathTrack): PathState {
  return foldPathDistance(track, track.speed * track.phase);
}

function poseAt(
  track: PathTrack,
  distance: number,
  direction: MotionDirection,
  done: boolean,
): PathSample {
  let index = track.segments.length - 1;
  for (let i = 0; i < track.segments.length; i += 1) {
    const segment = track.segments[i];
    if (distance <= segment.start + segment.len || i === track.segments.length - 1) {
      index = i;
      break;
    }
  }
  const segment = track.segments[index];
  const factor = segment.len > 0 ? clamp((distance - segment.start) / segment.len, 0, 1) : 0;
  const from = segment.angleStart ?? segment.angle;
  const to = segment.angleEnd ?? segment.angle;
  const turn = ((to - from + 540) % 360) - 180;
  const tangent = normalizeDegrees(from + turn * factor);
  const heading = direction === 1 ? tangent : tangent + 180;
  /* El punto de origen del sentido actual es el que aporta el espejo manual;
   * al volver en ping-pong el origen es el otro extremo del tramo. La
   * auto-orientación rota por `angle` en las superficies de dibujo; el flip
   * manual del punto sigue siendo el único que espeja. */
  const sourceIndex = direction === 1 ? segment.aIndex : segment.bIndex;
  const source = track.points[sourceIndex];
  const flipX = source && typeof source.flipX === "boolean" ? source.flipX : false;
  const flipY = source ? source.flipY === true : false;
  return {
    x: segment.ax + (segment.bx - segment.ax) * factor,
    y: segment.ay + (segment.by - segment.ay) * factor,
    angle: normalizeDegrees(heading),
    flipX,
    flipY,
    distance,
    progress: track.total > 0 ? distance / track.total : 0,
    segment: index,
    direction,
    done,
  };
}

/** Muestra a partir de una distancia recorrida acumulada (sin doblar). */
export function samplePath(track: PathTrack, rawDistance: number): PathSample {
  const state = foldPathDistance(track, finiteOr(rawDistance, 0));
  return poseAt(track, state.distance, state.direction, state.done);
}

/** Muestra a partir del estado ya doblado que devuelve `stepPath`. */
export function pathPose(track: PathTrack, state: PathState | null): PathSample {
  const base = state ?? pathState(track);
  const distance = clamp(finiteOr(base.distance, 0), 0, track.total);
  const direction: MotionDirection = base.direction === -1 ? -1 : 1;
  return poseAt(track, distance, direction, base.done === true);
}

/**
 * Un paso puro: avanza `speed × dt` desde el estado. En bucle la distancia se
 * envuelve; en ping-pong se refleja en los extremos; en `once` se detiene al
 * llegar. `dt` negativo no rebobina (se trata como 0).
 */
export function stepPath(track: PathTrack, state: PathState | null, dt: number): PathState {
  const base = state ?? pathState(track);
  if (base.done) {
    return { distance: base.distance, direction: base.direction, done: true };
  }
  const step = track.speed * Math.max(0, finiteOr(dt, 0));
  if (track.mode === "loop") {
    return foldPathDistance(track, base.distance + step);
  }
  if (track.mode === "once") {
    const next = base.distance + step;
    const done = next >= track.total - EPS;
    return { distance: done ? track.total : next, direction: 1, done };
  }
  const period = track.total * 2;
  const direction: MotionDirection = base.direction === -1 ? -1 : 1;
  const unfolded = direction === 1 ? base.distance : period - base.distance;
  const next = mod(unfolded + step, period);
  if (next > track.total) {
    return { distance: period - next, direction: -1, done: false };
  }
  return { distance: next, direction: 1, done: false };
}

/** Muestra en el tiempo `time` (segundos), con `phase` aplicada. */
export function evaluatePath(track: PathTrack, time: number): PathSample {
  return samplePath(track, track.speed * (finiteOr(time, 0) + track.phase));
}

