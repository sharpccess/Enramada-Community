/**
 * Análisis IA — utilidades de importación y auto-apertura del panel.
 *
 * - La IA puede responder con `id`s de nodo o con TÍTULOS exactos (trim,
 *   case-insensitive). Antes de `parseEnramadaAnalysisJson` se re-escriben las
 *   referencias por título a ids reales del documento activo (sólo títulos
 *   únicos: un título ambiguo no se resuelve y el núcleo lo descarta).
 * - Auto-apertura 1× por documento: clave estable en `localStorage`
 *   (`enramada.analysis.autoOpened.v1`) con `meta.created` + raíz (o, si
 *   faltan, hash de título + ids de nodos).
 *
 * Módulo sin React ni DOM (sólo `localStorage` tolerante).
 */
import type { EnramadaDoc } from "../core/model";

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Acepta JSON crudo o en valla ```json …``` (misma regla que el núcleo). */
function stripAnalysisJsonFence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  const firstBreak = trimmed.indexOf("\n");
  const inner = firstBreak < 0 ? trimmed.slice(3) : trimmed.slice(firstBreak + 1);
  const body = inner.trimEnd();
  const withoutClose = body.endsWith("```") ? body.slice(0, -3) : body;
  return withoutClose.trim();
}

/* ------------------------------------------------------------------ */
/* Resolución de referencias (id o título exacto → id)                 */
/* ------------------------------------------------------------------ */

export interface AnalysisImportIndex {
  /** Ids reales de los nodos del documento (trim). */
  ids: Set<string>;
  /** Título normalizado (trim + minúsculas) → id, sólo si el título es único. */
  titles: Map<string, string>;
}

function normTitle(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

/** Índice de resolución de un documento: ids reales y títulos únicos. */
export function buildAnalysisImportIndex(doc: EnramadaDoc): AnalysisImportIndex {
  const ids = new Set<string>();
  const counts = new Map<string, number>();
  const firstId = new Map<string, string>();
  const nodes: unknown[] = Array.isArray(doc?.nodes) ? (doc.nodes as unknown[]) : [];
  for (const n of nodes) {
    if (!isRec(n)) continue;
    const id = typeof n.id === "string" ? n.id.trim() : "";
    if (!id) continue;
    ids.add(id);
    const key = normTitle(n.title);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!firstId.has(key)) firstId.set(key, id);
  }
  const titles = new Map<string, string>();
  for (const [key, id] of firstId) {
    if (counts.get(key) === 1) titles.set(key, id);
  }
  return { ids, titles };
}

/** Resuelve una referencia: id válido tal cual; si no, título único → id; si no, tal cual. */
export function resolveAnalysisNodeRef(raw: unknown, index: AnalysisImportIndex): unknown {
  if (typeof raw !== "string") return raw;
  const s = raw.trim();
  if (!s) return raw;
  if (index.ids.has(s)) return s;
  const hit = index.titles.get(normTitle(s));
  return hit ?? raw;
}

/** Resuelve `nodeId`/alias `node` de pins y pesos (misma prioridad que el núcleo). */
function resolveItemNodeRef(item: Record<string, unknown>, index: AnalysisImportIndex): Record<string, unknown> {
  const primary =
    typeof item.nodeId === "string" && item.nodeId.trim()
      ? item.nodeId
      : typeof item.node === "string" && item.node.trim()
        ? item.node
        : "";
  if (!primary) return item;
  const resolved = resolveAnalysisNodeRef(primary, index);
  if (typeof resolved !== "string") return item;
  const next: Record<string, unknown> = { ...item, nodeId: resolved };
  if (typeof item.node === "string") next.node = resolved;
  return next;
}

/** Re-escribe referencias por título a ids en un objeto `analysis` ya parseado. */
export function resolveAnalysisReferences(raw: unknown, index: AnalysisImportIndex): unknown {
  if (!isRec(raw)) return raw;
  const out: Record<string, unknown> = { ...raw };
  if (Array.isArray(out.pins)) {
    out.pins = out.pins.map((p) => (isRec(p) ? resolveItemNodeRef(p, index) : p));
  }
  if (Array.isArray(out.weights)) {
    out.weights = out.weights.map((w) => (isRec(w) ? resolveItemNodeRef(w, index) : w));
  }
  if (Array.isArray(out.bridges)) {
    out.bridges = out.bridges.map((b) => {
      if (!isRec(b)) return b;
      return {
        ...b,
        from: resolveAnalysisNodeRef(b.from, index),
        to: resolveAnalysisNodeRef(b.to, index),
      };
    });
  }
  if (Array.isArray(out.perspectives)) {
    out.perspectives = out.perspectives.map((p) => {
      if (!isRec(p) || !Array.isArray(p.nodes)) return p;
      return { ...p, nodes: p.nodes.map((n) => resolveAnalysisNodeRef(n, index)) };
    });
  }
  return out;
}

/**
 * Texto JSON listo para `parseEnramadaAnalysisJson`: resuelve títulos → ids en
 * pins/pesos/puentes/perspectivas. Si el texto no es JSON o no tiene forma de
 * objeto/envelope, se devuelve tal cual para que el núcleo reporte el error
 * (`invalid_json` | `invalid_shape` | `empty`).
 */
export function resolveAnalysisImportText(text: string, doc: EnramadaDoc): string {
  if (typeof text !== "string") return text;
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripAnalysisJsonFence(text)) as unknown;
  } catch {
    return text;
  }
  if (!isRec(parsed)) return text;
  const index = buildAnalysisImportIndex(doc);
  if (Object.prototype.hasOwnProperty.call(parsed, "analysis")) {
    if (!isRec(parsed.analysis)) return text;
    return JSON.stringify({ ...parsed, analysis: resolveAnalysisReferences(parsed.analysis, index) });
  }
  return JSON.stringify(resolveAnalysisReferences(parsed, index));
}

/* ------------------------------------------------------------------ */
/* Auto-apertura 1× por documento                                      */
/* ------------------------------------------------------------------ */

export const ANALYSIS_AUTOOPEN_KEY = "enramada.analysis.autoOpened.v1";
const AUTOOPEN_MAX_KEYS = 300;

function autoOpenStorage(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    if (typeof localStorage !== "undefined" && localStorage) return localStorage;
  } catch {
    // sin almacenamiento local: la auto-apertura vive sólo en memoria
  }
  return null;
}

/** FNV-1a 32 bits → base36 (clave corta y estable). */
function hashAnalysisKey(raw: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * Clave estable por documento: `meta.created` + id de la raíz (sobrevive a
 * renombrar el mapa o añadir/quitar nodos); si faltan, hash de título + ids
 * de nodos ordenados.
 */
export function analysisAutoOpenKey(doc: EnramadaDoc): string {
  const nodes: unknown[] = Array.isArray(doc?.nodes) ? (doc.nodes as unknown[]) : [];
  const first = nodes[0] && isRec(nodes[0]) && typeof nodes[0].id === "string" ? nodes[0].id.trim() : "";
  const created = typeof doc?.meta?.created === "string" ? doc.meta.created.trim() : "";
  if (created || first) return `c:${hashAnalysisKey(`${created}|${first}`)}`;
  const title = typeof doc?.meta?.title === "string" ? doc.meta.title.trim() : "";
  const ids = nodes
    .map((n) => (isRec(n) && typeof n.id === "string" ? n.id.trim() : ""))
    .filter(Boolean)
    .sort()
    .join(",");
  return `h:${hashAnalysisKey(`${title}|${ids}`)}`;
}

let autoOpenCacheStorage: unknown = undefined;
let autoOpenCacheRaw: string | null = null;
let autoOpenCacheMap: Record<string, number> = {};

function readAutoOpenMap(storage: Pick<Storage, "getItem"> | null): Record<string, number> {
  let raw: string | null = null;
  try {
    raw = storage?.getItem(ANALYSIS_AUTOOPEN_KEY) ?? null;
  } catch {
    raw = null;
  }
  /* Caché por (almacenamiento, texto crudo): evita JSON.parse en cada render. */
  if (storage === autoOpenCacheStorage && raw === autoOpenCacheRaw) return autoOpenCacheMap;
  let parsedMap: Record<string, number> = {};
  try {
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (isRec(parsed)) {
        for (const [k, v] of Object.entries(parsed)) {
          if (k && typeof v === "number" && Number.isFinite(v)) parsedMap[k] = v;
        }
      }
    }
  } catch {
    parsedMap = {};
  }
  autoOpenCacheStorage = storage;
  autoOpenCacheRaw = raw;
  autoOpenCacheMap = parsedMap;
  return parsedMap;
}

/** ¿Ya se auto-abrió el panel para este documento? */
export function hasAnalysisAutoOpened(
  key: string,
  storage: Pick<Storage, "getItem"> | null = autoOpenStorage(),
): boolean {
  if (!key) return true;
  const map = readAutoOpenMap(storage);
  return Object.prototype.hasOwnProperty.call(map, key);
}

/** Marca el documento como ya auto-abierto (poda las claves más antiguas). */
export function markAnalysisAutoOpened(
  key: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null = autoOpenStorage(),
  now: number = Date.now(),
): void {
  if (!key) return;
  const map = readAutoOpenMap(storage);
  if (Object.prototype.hasOwnProperty.call(map, key)) return;
  map[key] = Number.isFinite(now) ? Math.trunc(now) : 0;
  const keys = Object.keys(map);
  let out = map;
  if (keys.length > AUTOOPEN_MAX_KEYS) {
    const keep = keys
      .sort((a, b) => (map[a] ?? 0) - (map[b] ?? 0))
      .slice(keys.length - AUTOOPEN_MAX_KEYS);
    out = {};
    for (const k of keep) out[k] = map[k];
  }
  try {
    storage?.setItem(ANALYSIS_AUTOOPEN_KEY, JSON.stringify(out));
  } catch {
    // sin almacenamiento: no es crítico
  }
}

/** Olvida todas las marcas de auto-apertura (pruebas / «reiniciar»). */
export function resetAnalysisAutoOpened(
  storage: Pick<Storage, "getItem" | "setItem"> | null = autoOpenStorage(),
): void {
  try {
    storage?.setItem(ANALYSIS_AUTOOPEN_KEY, "{}");
  } catch {
    // sin almacenamiento
  }
}

/* ------------------------------------------------------------------ */
/* Foco pendiente en un pin (evento emitido antes de montar el panel)  */
/* ------------------------------------------------------------------ */

let pendingAnalysisFocus: { nodeId: string; at: number } | null = null;

/**
 * Registra una petición de foco (`enramada:analysis-focus-node`). La insignia
 * del mapa hace `setAnalysisOpen(true)` y emite el evento en el mismo gesto:
 * si el panel aún no estaba montado, al montarse consume esta petición.
 */
export function noteAnalysisFocusRequest(nodeId: unknown, now: number = Date.now()): void {
  const id = typeof nodeId === "string" ? nodeId.trim() : "";
  if (!id) return;
  pendingAnalysisFocus = { nodeId: id, at: Number.isFinite(now) ? now : Date.now() };
}

/** Consume la última petición de foco si es reciente (por defecto ≤ 4 s). */
export function takePendingAnalysisFocus(
  maxAgeMs = 4000,
  now: number = Date.now(),
): string | null {
  const pending = pendingAnalysisFocus;
  if (!pending) return null;
  pendingAnalysisFocus = null;
  return Number.isFinite(now) && now - pending.at <= maxAgeMs ? pending.nodeId : null;
}
