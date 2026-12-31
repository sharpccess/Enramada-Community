
/* Ayudas de duración de Timeline que usa el editor Community (sin el auto-avance de Presentar). */


/** Duración por defecto histórica de una parada (ms). */
export const DEFAULT_TIMELINE_MS = 2600;
/** Duración mínima permitida a una parada (ms). */
export const TIMELINE_MIN_MS = 900;
/** Duración máxima permitida a una parada (ms). */
export const TIMELINE_MAX_MS = 20000;






/**
 * Limita una duración (ms) a [TIMELINE_MIN_MS, TIMELINE_MAX_MS] y la redondea.
 * Un valor no finito cae a `DEFAULT_TIMELINE_MS`.
 */
export function clampTimelineMs(ms: number): number {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return DEFAULT_TIMELINE_MS;
  return Math.min(TIMELINE_MAX_MS, Math.max(TIMELINE_MIN_MS, Math.round(ms)));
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


