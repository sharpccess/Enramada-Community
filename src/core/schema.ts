/**
 * Tropikal Enramada — versión y migraciones del formato `.enramada`.
 * Sin DOM ni estado: constantes del formato y desenvolvimiento tolerante del
 * JSON crudo (archivo `.enramada`, `organicMap` de Studio o `content`).
 */

export const DOC_FORMAT = "tropikal.enramada.v1" as const;
export const DOC_VERSION = 1 as const;
export const APP_ID = "tropikal-enramada 0.64.1";

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export interface UnwrappedMapSource {
  /** Objeto con `nodes[]` (y `theme`/`seed` si venían). */
  source: Record<string, unknown> | null;
  /** `meta` del `.enramada` si el origen era un documento de la app. */
  meta: Record<string, unknown> | null;
}

/**
 * Desenvuelve la fuente del mapa:
 *   - `{ content: { organicMap } }` (escena de Studio),
 *   - `{ organicMap }` / `{ meta, organicMap }`,
 *   - documento `.enramada` `{ format, version, meta, theme, seed, nodes }`,
 *   - `organicMap` crudo `{ v, theme, seed, nodes }`.
 */
export function unwrapMapSource(raw: unknown): UnwrappedMapSource {
  if (!isRec(raw)) return { source: null, meta: null };
  if (isRec(raw.content) && isRec(raw.content.organicMap)) return { source: raw.content.organicMap, meta: null };
  if (isRec(raw.organicMap)) return { source: raw.organicMap, meta: isRec(raw.meta) ? raw.meta : null };
  const meta = isRec(raw.meta) ? raw.meta : null;
  return { source: raw, meta };
}

/** Migración v1: acepta cualquier versión declarada como v1 (parseo tolerante). */
export function migrateDocObject(raw: unknown): Record<string, unknown> | null {
  return unwrapMapSource(raw).source;
}
