/**
 * Biblioteca de iconos ilustrados para ítems (Fluent Emoji 3D, Isocons).
 *
 * Los archivos viven en `public/iconos/<coleccion>/<slug>.<ext>` y el catálogo
 * (grupos, nombres es/en y palabras clave) en `public/iconos/catalogo.json`,
 * generado por `tool/build_icon_library.mjs`. El nodo guarda solo el id
 * (`node.iconArt = "fluent3d/rocket"`); este módulo puro resuelve la URL,
 * sanea, busca y adapta el trazo de los SVG de línea (sin DOM: la descarga del
 * catálogo es inyectable en las sondas).
 */

import { cxStr, isNewSixLang, normLang, type Lang } from "./i18nLocal";
export const ICON_ART_COLLECTIONS = ["fluent3d", "iso"] as const;
export type IconArtCollection = (typeof ICON_ART_COLLECTIONS)[number];

const COLLECTION_SET: ReadonlySet<string> = new Set(ICON_ART_COLLECTIONS);
const ICON_ART_RE = /^(fluent3d|iso)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ICON_ART_MAX_LEN = 96;

export function iconArtCollectionOf(id: unknown): IconArtCollection | null {
  if (typeof id !== "string") return null;
  const slash = id.indexOf("/");
  if (slash <= 0) return null;
  const col = id.slice(0, slash);
  return COLLECTION_SET.has(col) ? (col as IconArtCollection) : null;
}

/** `true` si `v` es un id de icono válido (`coleccion/slug`). */
export function isIconArtId(v: unknown): v is string {
  return typeof v === "string" && v.length >= 3 && v.length <= ICON_ART_MAX_LEN && ICON_ART_RE.test(v);
}

const ICON_ART_EXT: Readonly<Record<IconArtCollection, string>> = {
  fluent3d: "png",
  iso: "svg",
};

/** URL pública del archivo de un icono (`/iconos/<coleccion>/<slug>.<ext>`). */
export function iconArtUrl(id: unknown, base = ""): string {
  if (!isIconArtId(id)) return "";
  const col = iconArtCollectionOf(id);
  if (!col) return "";
  const slug = id.slice(col.length + 1);
  const b = typeof base === "string" ? base.replace(/\/+$/, "") : "";
  return `${b}/iconos/${col}/${slug}.${ICON_ART_EXT[col]}`;
}

/* --------------------- adaptación de trazo (Isocons) ------------------- */

/**
 * Tono de la superficie sobre la que se pinta un icono de línea: `"dark"`
 * (fondo oscuro) o `"light"` (fondo claro). El trazo se elige para contrastar.
 */
export type IconArtTone = "dark" | "light";

/** Trazo original con el que se guardan los SVG de Isocons (fondo transparente). */
export const ICON_ART_ISO_STROKE = "#0f172a";
/** Trazo claro para superficies oscuras. */
export const ICON_ART_ISO_STROKE_ON_DARK = "#f8fafc";
/** Trazo oscuro para superficies claras. */
export const ICON_ART_ISO_STROKE_ON_LIGHT = "#0f172a";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Color de trazo de Isocons según el tono de la superficie (`dark` → claro). */
export function iconArtIsoStrokeFor(tone: IconArtTone): string {
  return tone === "light" ? ICON_ART_ISO_STROKE_ON_LIGHT : ICON_ART_ISO_STROKE_ON_DARK;
}

/**
 * Devuelve el SVG de un icono de línea con su trazo `#0f172a` sustituido por
 * `stroke` (color `#rrggbb`). No toca rellenos ni geometría: los SVG de
 * Isocons son `fill="none"` sobre transparente. Si `stroke` no es válido o el
 * texto no es un SVG, devuelve el original (o "" si no es SVG).
 */
export function tintIconArtSvg(svg: string, stroke: string): string {
  if (typeof svg !== "string" || !svg.includes("<svg")) return "";
  if (typeof stroke !== "string" || !HEX_COLOR_RE.test(stroke)) return svg;
  return svg.replace(/#0f172a/gi, stroke);
}

/** Data URL autónoma de un SVG (para cargarlo como imagen en canvas). */
export function iconArtSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Data URL de un icono de línea teñido para el tono de superficie dado. */
export function iconArtTintedSvgDataUrl(svg: string, tone: IconArtTone): string {
  return iconArtSvgDataUrl(tintIconArtSvg(svg, iconArtIsoStrokeFor(tone)));
}

/** Etiqueta de respaldo desde el slug (`gift-box` → `Gift box`). */
export function iconArtFallbackLabel(id: unknown): string {
  if (typeof id !== "string") return "";
  const slash = id.indexOf("/");
  const slug = slash >= 0 ? id.slice(slash + 1) : id;
  const words = slug.replace(/[-_]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}

export interface IconCatalogItem {
  /** id completo `coleccion/slug` (el que se guarda en `node.iconArt`). */
  id: string;
  es: string;
  en: string;
  pt?: string;
  fr?: string;
  de?: string;
  /** Palabras clave para búsqueda (es/en/pt/fr/de; minúsculas, separadas por espacio). */
  k?: string;
}

export interface IconCatalogGroup {
  id: string;
  es: string;
  en: string;
  pt?: string;
  fr?: string;
  de?: string;
  iconos: IconCatalogItem[];
}

export interface IconCatalogCollectionInfo {
  id: IconArtCollection;
  nombre: string;
  licencia: string;
  credito?: string;
}

export interface IconCatalog {
  v: number;
  colecciones: IconCatalogCollectionInfo[];
  grupos: IconCatalogGroup[];
}

export function emptyIconCatalog(): IconCatalog {
  return { v: 1, colecciones: [], grupos: [] };
}

/** Minúsculas y sin diacríticos (búsqueda tolerante en es/en). */
export function iconSearchFold(raw: unknown): string {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function cleanText(raw: unknown, max: number): string {
  return typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Sanea el JSON del catálogo: tolera basura y descarta ids inválidos/duplicados. */
export function parseIconCatalog(raw: unknown): IconCatalog {
  const out = emptyIconCatalog();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.v === "number" && Number.isFinite(rec.v)) out.v = rec.v;
  if (Array.isArray(rec.colecciones)) {
    for (const c of rec.colecciones) {
      if (!c || typeof c !== "object") continue;
      const o = c as Record<string, unknown>;
      const id = typeof o.id === "string" && COLLECTION_SET.has(o.id) ? (o.id as IconArtCollection) : null;
      if (!id || out.colecciones.some((x) => x.id === id)) continue;
      const info: IconCatalogCollectionInfo = {
        id,
        nombre: cleanText(o.nombre, 40) || id,
        licencia: cleanText(o.licencia, 40),
      };
      const credito = cleanText(o.credito, 160);
      if (credito) info.credito = credito;
      out.colecciones.push(info);
    }
  }
  const seenIds = new Set<string>();
  const seenGroups = new Set<string>();
  if (Array.isArray(rec.grupos)) {
    for (const g of rec.grupos) {
      if (!g || typeof g !== "object") continue;
      const gr = g as Record<string, unknown>;
      const id = cleanText(gr.id, 40)
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-+|-+$/g, "");
      if (!id || seenGroups.has(id)) continue;
      const items: IconCatalogItem[] = [];
      if (Array.isArray(gr.iconos)) {
        for (const it of gr.iconos) {
          if (!it || typeof it !== "object") continue;
          const o = it as Record<string, unknown>;
          const itemId = typeof o.id === "string" ? o.id.trim() : "";
          if (!isIconArtId(itemId) || seenIds.has(itemId)) continue;
          seenIds.add(itemId);
          const es = cleanText(o.es, 80) || iconArtFallbackLabel(itemId);
          const en = cleanText(o.en, 80) || es;
          const pt = cleanText(o.pt, 80);
          const fr = cleanText(o.fr, 80);
          const de = cleanText(o.de, 80);
          const item: IconCatalogItem = { id: itemId, es, en };
          if (pt) item.pt = pt;
          if (fr) item.fr = fr;
          if (de) item.de = de;
          const k = cleanText(o.k, 240);
          if (k) item.k = k;
          items.push(item);
        }
      }
      if (items.length === 0) continue;
      seenGroups.add(id);
      const group: IconCatalogGroup = { id, es: cleanText(gr.es, 60) || id, en: cleanText(gr.en, 60) || id, iconos: items };
      const groupPt = cleanText(gr.pt, 60);
      if (groupPt) group.pt = groupPt;
      const groupFr = cleanText(gr.fr, 60);
      if (groupFr) group.fr = groupFr;
      const groupDe = cleanText(gr.de, 60);
      if (groupDe) group.de = groupDe;
      out.grupos.push(group);
    }
  }
  return out;
}

export function iconCatalogCount(catalog: IconCatalog | null | undefined): number {
  if (!catalog) return 0;
  let n = 0;
  for (const g of catalog.grupos) n += g.iconos.length;
  return n;
}

export function countIconsByCollection(catalog: IconCatalog | null | undefined): Record<IconArtCollection, number> {
  const out: Record<IconArtCollection, number> = { fluent3d: 0, iso: 0 };
  if (!catalog) return out;
  for (const g of catalog.grupos) {
    for (const it of g.iconos) {
      const c = iconArtCollectionOf(it.id);
      if (c) out[c] += 1;
    }
  }
  return out;
}

export function iconArtLabelOf(
  catalog: IconCatalog | null | undefined,
  id: string | null | undefined,
  lang: Lang = "es",
): string {
  if (!id) return "";
  const n = normLang(lang);
  if (catalog) {
    for (const g of catalog.grupos) {
      for (const it of g.iconos) {
        if (it.id === id) {
          if (isNewSixLang(n)) return cxStr(n, it.es, it.en) ?? it.en ?? it.es;
          if (n === "fr") return it.fr ?? it.en ?? it.es;
          if (n === "de") return it.de ?? it.en ?? it.es;
          return n === "pt" ? it.pt ?? it.en : n === "en" ? it.en : it.es;
        }
      }
    }
  }
  return iconArtFallbackLabel(id);
}

export function iconArtCollectionInfo(
  catalog: IconCatalog | null | undefined,
  id: string | null | undefined,
): IconCatalogCollectionInfo | null {
  const col = iconArtCollectionOf(id);
  if (!col || !catalog) return null;
  return catalog.colecciones.find((c) => c.id === col) ?? null;
}

/* ------------------------------- carga -------------------------------- */

export interface IconCatalogLoadOptions {
  /** Base pública (por defecto "" → `/iconos/catalogo.json`). */
  base?: string;
  /** `fetch` inyectable en sondas. */
  fetchImpl?: (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;
  /** Ignora la caché en memoria y vuelve a descargar. */
  force?: boolean;
}

let cachedCatalog: Promise<IconCatalog> | null = null;
let loadedCatalog: IconCatalog | null = null;

/** Última copia descargada del catálogo (lectura síncrona para etiquetas); null si aún no cargó. */
export function iconCatalogSnapshot(): IconCatalog | null {
  return loadedCatalog;
}

/** Limpia la caché del catálogo (sondas / reintentos manuales). */
export function resetIconCatalogCache(): void {
  cachedCatalog = null;
  loadedCatalog = null;
}

/** Descarga (con caché en memoria) el catálogo de iconos. */
export function loadIconCatalog(opts: IconCatalogLoadOptions = {}): Promise<IconCatalog> {
  const base = typeof opts.base === "string" ? opts.base.replace(/\/+$/, "") : "";
  const impl =
    opts.fetchImpl ??
    (typeof fetch === "function"
      ? (fetch as unknown as (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>)
      : null);
  if (!impl) return Promise.resolve(emptyIconCatalog());
  if (!cachedCatalog || opts.force) {
    const p: Promise<IconCatalog> = Promise.resolve()
      .then(() => impl(`${base}/iconos/catalogo.json`))
      .then((res) => {
        if (!res || !res.ok) throw new Error("No se pudo cargar el catálogo de iconos");
        return res.json();
      })
      .then((raw) => {
        const cat = parseIconCatalog(raw);
        loadedCatalog = cat;
        return cat;
      })
      .catch((err: unknown) => {
        if (cachedCatalog === p) cachedCatalog = null;
        throw err;
      });
    cachedCatalog = p;
  }
  return cachedCatalog;
}

/* ------------------------------ búsqueda ------------------------------ */

export interface IconCatalogFilter {
  /** Texto a buscar (es/en/slug). Vacío = sin filtro de texto. */
  q?: string;
  /** Id de grupo, o "" = todos. */
  group?: string;
  /** Colección (`fluent3d` | `iso`), o "" = todas. */
  collection?: string;
  /** Tope de resultados devueltos (0/undefined = sin tope). */
  limit?: number;
}

export interface IconCatalogSearchResult {
  groups: IconCatalogGroup[];
  /** Total de coincidencias antes del tope. */
  total: number;
  /** Cuántos iconos se devolvieron (≤ limit). */
  shown: number;
}

function itemHaystack(it: IconCatalogItem): string {
  return iconSearchFold(
    `${it.es} ${it.en} ${it.pt ?? ""} ${it.fr ?? ""} ${it.de ?? ""} ${it.k ?? ""} ${it.id.replace(/[/-]+/g, " ")}`,
  );
}

/** Filtra el catálogo por texto/grupo/colección (tokens AND, sin diacríticos). */
export function filterIconCatalog(catalog: IconCatalog, filter: IconCatalogFilter = {}): IconCatalogSearchResult {
  const tokens = iconSearchFold(filter.q ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const groupId = typeof filter.group === "string" ? filter.group : "";
  const collection =
    typeof filter.collection === "string" && COLLECTION_SET.has(filter.collection) ? filter.collection : "";
  const limit =
    typeof filter.limit === "number" && Number.isFinite(filter.limit) && filter.limit > 0
      ? Math.floor(filter.limit)
      : 0;
  const groups: IconCatalogGroup[] = [];
  let total = 0;
  let shown = 0;
  for (const g of catalog.grupos) {
    if (groupId && g.id !== groupId) continue;
    const kept: IconCatalogItem[] = [];
    for (const it of g.iconos) {
      if (collection && iconArtCollectionOf(it.id) !== collection) continue;
      if (tokens.length > 0) {
        const hay = itemHaystack(it);
        if (!tokens.every((t) => hay.includes(t))) continue;
      }
      total += 1;
      if (!limit || shown < limit) {
        kept.push(it);
        shown += 1;
      }
    }
    if (kept.length > 0) {
      const group: IconCatalogGroup = { id: g.id, es: g.es, en: g.en, iconos: kept };
      if (g.pt) group.pt = g.pt;
      if (g.fr) group.fr = g.fr;
      if (g.de) group.de = g.de;
      groups.push(group);
    }
  }
  return { groups, total, shown };
}
