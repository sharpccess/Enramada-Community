






















import { docToMap, type EnramadaDoc, type EnramadaNode } from "./model";
import { presentOrder } from "./present";

/** Duración por defecto histórica del auto-avance de Presentar (ms). */
export const DEFAULT_TIMELINE_MS = 2600;
/** Duración mínima permitida a una parada (ms). */
export const TIMELINE_MIN_MS = 900;
/** Duración máxima permitida a una parada (ms). */
export const TIMELINE_MAX_MS = 20000;
/** Paso de los botones −/+ del panel (ms). */
export const TIMELINE_STEP_MS = 200;
/** Base y tope de la duración sugerida por el texto del nodo (ms). */
export const TIMELINE_DEFAULT_MIN_MS = 1800;
export const TIMELINE_DEFAULT_MAX_MS = 9000;
/** Milisegundos añadidos por cada carácter de texto del nodo. */
export const TIMELINE_PER_CHAR_MS = 45;
/** Título de reserva para nodos sin título. */
export const TIMELINE_UNTITLED = "(sin título)";

/** Parada del recorrido: un nodo visible en el orden de Presentar. */
export interface TimelineStop {
  /** Id del nodo del documento. */
  nodeId: string;
  /** Título visible del nodo (limpio; «(sin título)» si vacío). */
  title: string;
  /** Posición 0..n-1 en el recorrido. */
  index: number;
  /** Duración efectiva de la parada (ms), ya limitada a [MIN, MAX]. */
  durationMs: number;
  /** Duración sugerida por el texto del nodo (ms), en [1800, 9000]. */
  defaultMs: number;
  /** true si hay un override explícito y válido para este nodo. */
  custom: boolean;
}

/** Texto normalizado del nodo (colapsa espacios); 0 si no es string. */
function textLength(v: unknown): number {
  if (typeof v !== "string") return 0;
  return v.replace(/\s+/g, " ").trim().length;
}

/** Título limpio y acotado del nodo; «(sin título)» si queda vacío. */
function titleOf(node: EnramadaNode): string {
  const raw = typeof node.title === "string" ? node.title.replace(/\s+/g, " ").trim() : "";
  return raw ? raw.slice(0, 200) : TIMELINE_UNTITLED;
}

/**
 * Limita una duración (ms) a [TIMELINE_MIN_MS, TIMELINE_MAX_MS] y la redondea.
 * Un valor no finito cae a `DEFAULT_TIMELINE_MS`.
 */
export function clampTimelineMs(ms: number): number {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return DEFAULT_TIMELINE_MS;
  return Math.min(TIMELINE_MAX_MS, Math.max(TIMELINE_MIN_MS, Math.round(ms)));
}

/**
 * Duración sugerida (ms) para un nodo según su texto: cuenta los caracteres
 * (sin espacios sobrantes) del título, la nota y las notas del ponente;
 * `clamp(1800 + 45·chars, 1800, 9000)`. Sin nodo válido → `DEFAULT_TIMELINE_MS`.
 */
export function defaultDurationForNode(
  node: Pick<EnramadaNode, "title" | "note" | "presenterNote"> | null | undefined,
): number {
  if (!node || typeof node !== "object") return DEFAULT_TIMELINE_MS;
  const chars = textLength(node.title) + textLength(node.note) + textLength(node.presenterNote);
  const raw = TIMELINE_DEFAULT_MIN_MS + TIMELINE_PER_CHAR_MS * chars;
  return Math.min(TIMELINE_DEFAULT_MAX_MS, Math.max(TIMELINE_DEFAULT_MIN_MS, Math.round(raw)));
}

/**
 * Sanea overrides de duración: sólo entradas con id string no vacío (≤ 200) y
 * valor numérico finito; el valor se redondea y limita a [MIN, MAX]. Todo lo
 * demás (null, arrays, strings, NaN, Infinity, `__proto__`…) se descarta.
 */
export function cleanTimelineOverrides(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const src = raw as Record<string, unknown>;
  for (const key of Object.keys(src)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    const id = key.trim();
    if (!id || id.length > 200) continue;
    const v = src[key];
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    out[id] = clampTimelineMs(v);
  }
  return out;
}

/**
 * Paradas del recorrido en orden de Presentar (`presentOrder(docToMap(doc))`:
 * numeración/preorden si está activa, BFS si no; excluye ramas plegadas).
 * Cada parada lleva su duración efectiva: override saneado si existe, o la
 * duración sugerida por su texto. Documento inválido → lista vacía.
 */
export function buildTimeline(
  doc: EnramadaDoc,
  overrides?: Record<string, number> | null,
): TimelineStop[] {
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.nodes)) return [];
  let ordered: EnramadaNode[];
  try {
    ordered = presentOrder(docToMap(doc));
  } catch {
    return [];
  }
  const clean = cleanTimelineOverrides(overrides);
  const stops: TimelineStop[] = [];
  for (const node of ordered) {
    if (!node || typeof node !== "object") continue;
    const defaultMs = defaultDurationForNode(node);
    const hasOverride = Object.prototype.hasOwnProperty.call(clean, node.id);
    const override = hasOverride ? clean[node.id] : undefined;
    const custom = typeof override === "number" && Number.isFinite(override);
    const durationMs = custom ? clampTimelineMs(override as number) : defaultMs;
    stops.push({
      nodeId: node.id,
      title: titleOf(node),
      index: stops.length,
      durationMs,
      defaultMs,
      custom,
    });
  }
  return stops;
}

/**
 * Duración efectiva (ms) de un nodo en el recorrido: la de su parada en
 * `buildTimeline(doc, overrides)` (override válido o duración sugerida por su
 * texto), o `null` si el nodo no es una parada visible (oculto, inexistente o
 * documento inválido). Sin `overrides` usa `doc.timeline`. Puro y tolerante.
 */
export function durationForNode(
  doc: EnramadaDoc,
  nodeId: string | null | undefined,
  overrides?: Record<string, number> | null,
): number | null {
  if (typeof nodeId !== "string" || !nodeId) return null;
  const ov = overrides === undefined ? doc?.timeline ?? {} : overrides;
  let stops: TimelineStop[];
  try {
    stops = buildTimeline(doc, ov);
  } catch {
    return null;
  }
  const hit = stops.find((s) => s.nodeId === nodeId);
  return hit ? hit.durationMs : null;
}

/** Duración total del recorrido (suma de duraciones finitas, ms). Tolerante. */
export function timelineTotal(stops: readonly TimelineStop[] | null | undefined): number {
  if (!Array.isArray(stops)) return 0;
  let total = 0;
  for (const s of stops) {
    const d = s && typeof s === "object" ? (s as TimelineStop).durationMs : NaN;
    if (typeof d === "number" && Number.isFinite(d)) total += Math.max(0, Math.round(d));
  }
  return total;
}

/** Parada segura en `index` (redondeado y con topes); `null` si no hay paradas. */
export function stopAt(
  stops: readonly TimelineStop[] | null | undefined,
  index: number,
): TimelineStop | null {
  if (!Array.isArray(stops) || stops.length === 0) return null;
  const i = typeof index === "number" && Number.isFinite(index) ? Math.round(index) : 0;
  const safe = Math.min(stops.length - 1, Math.max(0, i));
  return stops[safe] ?? null;
}

/**
 * Siguiente parada al avanzar desde `index` (índice + 1). Devuelve la parada
 * siguiente o `null` si no hay ninguna (índice en la última, fuera de rango o
 * lista vacía): ese `null` marca el final del auto-avance. Con índice negativo
 * o no finito empieza por la primera parada.
 */
export function stepStop(
  stops: readonly TimelineStop[] | null | undefined,
  index: number,
): TimelineStop | null {
  if (!Array.isArray(stops) || stops.length === 0) return null;
  const i = typeof index === "number" && Number.isFinite(index) ? Math.round(index) : -1;
  const next = Math.max(0, i + 1);
  return next < stops.length ? stops[next] ?? null : null;
}

/**
 * Milisegundos que dura la parada `index` antes de pasar a la siguiente
 * (su `durationMs` redondeado; 0 si no hay paradas o la duración no es finita).
 * El índice se normaliza con topes: fuera de rango cae en la primera/última.
 */
export function nextStopDelay(
  stops: readonly TimelineStop[] | null | undefined,
  index: number,
): number {
  const stop = stopAt(stops, index);
  if (!stop) return 0;
  const d = stop.durationMs;
  if (typeof d !== "number" || !Number.isFinite(d)) return 0;
  return Math.max(0, Math.round(d));
}

/**
 * Formatea una duración en ms para mostrar: "2.6 s" si es menor de 60 s
 * (un decimal, punto) o "1:05" (minutos:segundos) a partir de 60 s.
 * Valores no finitos o negativos → "0.0 s".
 */
export function formatMs(ms: number): string {
  const raw = typeof ms === "number" && Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const tenths = Math.round(raw / 100);
  if (tenths >= 600) {
    const totalSec = Math.round(raw / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }
  return `${(tenths / 10).toFixed(1)} s`;
}
