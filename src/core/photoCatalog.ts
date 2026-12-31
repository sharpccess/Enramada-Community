































import type { EnramadaBackdrop } from "./backdrops";
import { enramadaNodeBox, nowIso, orderedNodes, rootOf, APP_ID, DOC_FORMAT, DOC_VERSION, type EnramadaLink, type EnramadaMap, type EnramadaNode, type EnramadaNodeStyle, type EnramadaRoute, type EnramadaDoc, type EnramadaThemeName, type EnramadaCritters, type EnramadaMotion, type EnramadaEmphasis } from "./model";
import { cleanEnramadaTitle } from "./model";
import { cleanEnramadaPicture, PICTURE_THUMB_MAX_H, PICTURE_THUMB_MAX_W, type EnramadaPicture } from "./picture";
import { recolocar } from "./layout";

/* ------------------------------------------------------------------ */
/* Límites, umbrales y look                                            */
/* ------------------------------------------------------------------ */

/** Máximo de fotos por importación (atómico: si hay más, no se importa nada). */
export const PHOTO_CATALOG_MAX_PHOTOS = 100;

/** Lado mayor máximo (px) de cada foto tras redimensionar/comprimir. */
export const PHOTO_CATALOG_MAX_SIDE = 1920;

/** Calidad de partida al recomprimir (WebP o JPEG; luego baja si no cabe). */
export const PHOTO_CATALOG_QUALITY = 0.8;

/** Hasta este nº de fotos la disposición es radial; por encima, rejilla. */
export const PHOTO_CATALOG_RADIAL_MAX = 12;








export const PHOTO_CATALOG_WEIGHT_WARN_BYTES = 5 * 1024 * 1024;

/** Sobrecoste aproximado (chars) por foto en el JSON serializado (id, título,
 *  estilo, ruta, color, nexo, coordenadas, nombre de archivo…). */
export const PHOTO_CATALOG_NODE_OVERHEAD_CHARS = 400;

/** Sobrecoste fijo (chars) del documento (meta, cabecera, raíz y mapa). */
export const PHOTO_CATALOG_DOC_OVERHEAD_CHARS = 700;

/** Nombre por defecto si no hay carpeta ni nombre escrito (el host lo traduce). */
export const PHOTO_CATALOG_DEFAULT_NAME = "Mi catálogo";

/** Semilla fija y determinista del catálogo (misma entrada → mismo doc). */
export const PHOTO_CATALOG_SEED = 0x0f070c;

/** Look de vitrina del catálogo (tema/mundo + fondo vivo + nodos redondos). */
export const PHOTO_CATALOG_LOOK = {
  theme: "nebulosa" as EnramadaThemeName,
  backdrop: "bokeh" as EnramadaBackdrop,
  motion: "float" as EnramadaMotion,
  critters: "vivo" as EnramadaCritters,
  rootStyle: "medal" as EnramadaNodeStyle,
  photoStyle: "pod" as EnramadaNodeStyle,
  link: "neon" as EnramadaLink,
  route: "curve" as EnramadaRoute,
  rootColor: "#d6409f",
  rootEmphasis: "glow" as EnramadaEmphasis,
  palette: ["#d6409f", "#f76b15", "#0090ff", "#ffb224", "#8e4ec6", "#30a46c", "#12a594"] as readonly string[],
} as const;

/** Holgura (px) entre celdas de la rejilla y entre la raíz y la primera fila. */
export const PHOTO_CATALOG_GRID_GAP = 56;
export const PHOTO_CATALOG_ROOT_GAP = 120;
/** Relación de aspecto objetivo de la rejilla (ancho/alto ≈ panorámica). */
export const PHOTO_CATALOG_GRID_RATIO = 1.8;

/* ------------------------------------------------------------------ */
/* Nombres de archivo y orden natural                                  */
/* ------------------------------------------------------------------ */

const titleFallback = "Foto";

/** Título de foto a partir del nombre de archivo: sin extensión, `_`/`-` → espacio(s). */
export function photoTitleFromFileName(fileName: string): string {
  const base = String(fileName ?? "").split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const raw = dot > 0 ? base.slice(0, dot) : base;
  const cleaned = raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || titleFallback;
}

/**
 * Comparación natural determinista (sin locale): tramos de dígitos comparados
 * por valor numérico y el resto por punto de código en minúsculas; desempate
 * por la cadena original. `foto_2` < `foto_10`.
 */
export function naturalPhotoNameCompare(a: string, b: string): number {
  const sa = String(a ?? "");
  const sb = String(b ?? "");
  const la = sa.toLowerCase();
  const lb = sb.toLowerCase();
  let i = 0;
  let j = 0;
  while (i < la.length && j < lb.length) {
    const ca = la.charCodeAt(i);
    const cb = lb.charCodeAt(j);
    const da = ca >= 48 && ca <= 57;
    const db = cb >= 48 && cb <= 57;
    if (da && db) {
      let i2 = i;
      while (i2 < la.length) {
        const c = la.charCodeAt(i2);
        if (c < 48 || c > 57) break;
        i2++;
      }
      let j2 = j;
      while (j2 < lb.length) {
        const c = lb.charCodeAt(j2);
        if (c < 48 || c > 57) break;
        j2++;
      }
      const na = la.slice(i, i2).replace(/^0+/, "");
      const nb = lb.slice(j, j2).replace(/^0+/, "");
      if (na.length !== nb.length) return na.length - nb.length;
      if (na !== nb) return na < nb ? -1 : 1;
      const ra = la.slice(i, i2).length;
      const rb = lb.slice(j, j2).length;
      if (ra !== rb) return ra - rb;
      i = i2;
      j = j2;
      continue;
    }
    if (ca !== cb) return ca - cb;
    i++;
    j++;
  }
  if (i < la.length) return 1;
  if (j < lb.length) return -1;
  if (sa === sb) return 0;
  return sa < sb ? -1 : 1;
}

export interface PhotoCatalogOrderItem {
  fileName: string;
  title?: string;
  ts?: number | null;
}

/**
 * Orden automático del catálogo (documentado en la cabecera):
 *  - Si ALGUNA foto tiene fecha EXIF válida: primero las fechadas por fecha
 *    ascendente; después las sin fecha por nombre natural. Empates → nombre
 *    natural (archivo y, si coincide, título).
 *  - Si NINGUNA tiene EXIF: todas por nombre natural (archivo → título).
 * Devuelve una lista nueva; no muta la entrada.
 */
export function orderCatalogPhotos<T extends PhotoCatalogOrderItem>(items: readonly T[]): T[] {
  const list = items.map((item, index) => ({
    item,
    index,
    fileName: String(item?.fileName ?? ""),
    title: typeof item?.title === "string" && item.title.trim() ? item.title : photoTitleFromFileName(String(item?.fileName ?? "")),
    ts: typeof item?.ts === "number" && Number.isFinite(item.ts) ? item.ts : null,
  }));
  const anyExif = list.some((e) => e.ts !== null);
  const byName = (a: (typeof list)[number], b: (typeof list)[number]): number =>
    naturalPhotoNameCompare(a.fileName, b.fileName) ||
    naturalPhotoNameCompare(a.title, b.title) ||
    a.index - b.index;
  list.sort((a, b) => {
    if (anyExif) {
      const ad = a.ts !== null;
      const bd = b.ts !== null;
      if (ad && bd) {
        if (a.ts !== b.ts) return (a.ts as number) - (b.ts as number);
      } else if (ad !== bd) {
        return ad ? -1 : 1;
      }
    }
    return byName(a, b);
  });
  return list.map((e) => e.item);
}

/* ------------------------------------------------------------------ */
/* Parser EXIF puro (JPEG APP1 / PNG eXIf / WebP EXIF)                 */
/* ------------------------------------------------------------------ */

export type PhotoExifSource = "original" | "digitized" | "modified";

export interface PhotoExifDateInfo {
  /** Timestamp UTC (ms) de la fecha EXIF, o null si no hay/está mal. */
  ts: number | null;
  /** Cadena cruda `YYYY:MM:DD HH:MM:SS`. */
  raw?: string;
  source?: PhotoExifSource;
  format?: "jpeg" | "png" | "webp";
}

const TAG_DATE_TIME = 0x0132;
const TAG_EXIF_IFD = 0x8769;
const TAG_DATE_TIME_ORIGINAL = 0x9003;
const TAG_DATE_TIME_DIGITIZED = 0x9004;

/** Parsea `YYYY:MM:DD HH:MM:SS` (o `YYYY-MM-DDTHH:MM:SS`) a timestamp UTC. */
export function parseExifDateString(raw: string): number | null {
  if (typeof raw !== "string") return null;
  const s = raw.replace(/\0/g, "").trim();
  const m = /^(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const hh = Number(m[4]);
  const mi = Number(m[5]);
  const ss = Number(m[6]);
  if (y < 1800 || y > 9999 || mo < 1 || mo > 12 || d < 1 || d > 31 || hh > 23 || mi > 59 || ss > 59) return null;
  const ms = Date.UTC(y, mo - 1, d, hh, mi, ss);
  if (!Number.isFinite(ms)) return null;
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return ms;
}

function asciiAt(bytes: Uint8Array, start: number, len: number): string {
  let out = "";
  const end = Math.min(bytes.length, start + Math.max(0, len));
  for (let i = Math.max(0, start); i < end; i++) {
    const c = bytes[i];
    if (c === 0) break;
    out += String.fromCharCode(c);
  }
  return out;
}

function matchAscii(bytes: Uint8Array, start: number, text: string): boolean {
  if (start < 0 || start + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) if (bytes[start + i] !== text.charCodeAt(i)) return false;
  return true;
}

interface TiffParsed {
  raw?: string;
  source?: PhotoExifSource;
}

/** Lee un IFD TIFF y devuelve las cadenas ASCII de las etiquetas pedidas. */
function readTiffIfd(
  view: DataView,
  bytes: Uint8Array,
  tiffStart: number,
  ifdOffset: number,
  le: boolean,
  wanted: readonly number[],
): { strings: Map<number, string>; pointers: Map<number, number> } {
  const strings = new Map<number, string>();
  const pointers = new Map<number, number>();
  const base = tiffStart + ifdOffset;
  if (ifdOffset < 0 || base + 2 > bytes.length) return { strings, pointers };
  const count = view.getUint16(base, le);
  if (count > 512) return { strings, pointers };
  for (let i = 0; i < count; i++) {
    const off = base + 2 + i * 12;
    if (off + 12 > bytes.length) break;
    const tag = view.getUint16(off, le);
    const type = view.getUint16(off + 2, le);
    const n = view.getUint32(off + 4, le);
    if (tag === TAG_EXIF_IFD) {
      const ptr = view.getUint32(off + 8, le);
      if (ptr > 8 && tiffStart + ptr + 2 <= bytes.length) pointers.set(tag, ptr);
    }
    if (!wanted.includes(tag)) continue;
    if (type === 2 /* ASCII */ || type === 7 /* UNDEFINED */) {
      const len = Math.min(n, 64);
      const strStart = len <= 4 ? off + 8 : tiffStart + view.getUint32(off + 8, le);
      if (strStart < 0 || strStart >= bytes.length) continue;
      const s = asciiAt(bytes, strStart, len);
      if (s) strings.set(tag, s);
    }
  }
  return { strings, pointers };
}

/** Parsea un bloque TIFF/EXIF (a partir de `tiffStart`) y devuelve la fecha de mayor prioridad. */
function parseTiffExifDate(bytes: Uint8Array, tiffStart: number): TiffParsed | null {
  if (tiffStart < 0 || tiffStart + 8 > bytes.length) return null;
  const b0 = bytes[tiffStart];
  const b1 = bytes[tiffStart + 1];
  let le: boolean;
  if (b0 === 0x49 && b1 === 0x49) le = true;
  else if (b0 === 0x4d && b1 === 0x4d) le = false;
  else return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(tiffStart + 2, le) !== 42) return null;
  const ifd0 = view.getUint32(tiffStart + 4, le);
  if (ifd0 < 8 || tiffStart + ifd0 + 2 > bytes.length) return null;
  const tags0 = readTiffIfd(view, bytes, tiffStart, ifd0, le, [TAG_DATE_TIME]);
  let exifStrings = new Map<number, string>();
  const exifPtr = tags0.pointers.get(TAG_EXIF_IFD);
  if (exifPtr !== undefined) {
    const tagsExif = readTiffIfd(view, bytes, tiffStart, exifPtr, le, [TAG_DATE_TIME_ORIGINAL, TAG_DATE_TIME_DIGITIZED, TAG_DATE_TIME]);
    exifStrings = tagsExif.strings;
  }
  const candidates: Array<{ tag: number; source: PhotoExifSource }> = [
    { tag: TAG_DATE_TIME_ORIGINAL, source: "original" },
    { tag: TAG_DATE_TIME_DIGITIZED, source: "digitized" },
    { tag: TAG_DATE_TIME, source: "modified" },
  ];
  for (const c of candidates) {
    const raw = exifStrings.get(c.tag) ?? (c.tag === TAG_DATE_TIME ? tags0.strings.get(TAG_DATE_TIME) : undefined);
    if (!raw) continue;
    if (parseExifDateString(raw) === null) continue;
    return { raw: raw.replace(/\0/g, "").trim(), source: c.source };
  }
  return null;
}

/** Fecha EXIF de un JPEG (APP1 `Exif\0\0`, IFD0/ExifIFD; recorre segmentos hasta SOS). */
export function parseJpegExifDateInfo(bytes: Uint8Array): TiffParsed | null {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let pos = 2;
  let guard = 0;
  while (pos + 3 < bytes.length && guard++ < 512) {
    if (bytes[pos] !== 0xff) {
      pos++;
      continue;
    }
    while (pos < bytes.length && bytes[pos] === 0xff) pos++;
    if (pos >= bytes.length) break;
    const marker = bytes[pos++];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xda || marker === 0xd9) break;
    if (pos + 2 > bytes.length) break;
    const segLen = (bytes[pos] << 8) | bytes[pos + 1];
    if (segLen < 2) break;
    const segEnd = pos + segLen;
    if (segEnd > bytes.length) break;
    if (marker === 0xe1 && segLen >= 8 && matchAscii(bytes, pos + 2, "Exif\0\0")) {
      const parsed = parseTiffExifDate(bytes, pos + 8);
      if (parsed) return parsed;
    }
    pos = segEnd;
  }
  return null;
}

/** Fecha EXIF de un PNG (chunk `eXIf`, TIFF a continuación; admite prefijo `Exif\0\0`). */
export function parsePngExifDateInfo(bytes: Uint8Array): TiffParsed | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!bytes || bytes.length < 20) return null;
  for (let i = 0; i < sig.length; i++) if (bytes[i] !== sig[i]) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 8;
  let guard = 0;
  while (pos + 12 <= bytes.length && guard++ < 4096) {
    const len = view.getUint32(pos, false);
    const type = asciiAt(bytes, pos + 4, 4);
    const dataStart = pos + 8;
    if (len > bytes.length || dataStart + len + 4 > bytes.length) break;
    if (type === "eXIf") {
      let start = dataStart;
      if (len >= 6 && matchAscii(bytes, start, "Exif\0\0")) start += 6;
      const parsed = parseTiffExifDate(bytes, start);
      if (parsed) return parsed;
    }
    if (type === "IEND") break;
    pos = dataStart + len + 4;
  }
  return null;
}

/** Fecha EXIF de un WebP (chunk `EXIF`, con o sin prefijo `Exif\0\0`). */
export function parseWebpExifDateInfo(bytes: Uint8Array): TiffParsed | null {
  if (!bytes || bytes.length < 16) return null;
  if (!matchAscii(bytes, 0, "RIFF") || !matchAscii(bytes, 8, "WEBP")) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 12;
  let guard = 0;
  while (pos + 8 <= bytes.length && guard++ < 4096) {
    const fourcc = asciiAt(bytes, pos, 4);
    const size = view.getUint32(pos + 4, true);
    const dataStart = pos + 8;
    if (dataStart + size > bytes.length) break;
    if (fourcc === "EXIF") {
      let start = dataStart;
      if (size >= 6 && matchAscii(bytes, start, "Exif\0\0")) start += 6;
      const parsed = parseTiffExifDate(bytes, start);
      if (parsed) return parsed;
    }
    pos = dataStart + size + (size & 1);
  }
  return null;
}

/** Detecta el formato por firma binaria y extrae la fecha EXIF (si existe). */
export function parseExifDateInfo(bytes: Uint8Array | ArrayBuffer | null | undefined): PhotoExifDateInfo {
  if (!bytes) return { ts: null };
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data.length === 0) return { ts: null };
  let parsed: TiffParsed | null = null;
  let format: PhotoExifDateInfo["format"];
  if (data[0] === 0xff && data[1] === 0xd8) {
    format = "jpeg";
    parsed = parseJpegExifDateInfo(data);
  } else if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
    format = "png";
    parsed = parsePngExifDateInfo(data);
  } else if (matchAscii(data, 0, "RIFF") && matchAscii(data, 8, "WEBP")) {
    format = "webp";
    parsed = parseWebpExifDateInfo(data);
  }
  if (!parsed || !parsed.raw) return { ts: null, ...(format ? { format } : {}) };
  const ts = parseExifDateString(parsed.raw);
  return { ts, raw: parsed.raw, ...(parsed.source ? { source: parsed.source } : {}), ...(format ? { format } : {}) };
}

/* ------------------------------------------------------------------ */
/* Clasificación de archivos y recorrido de carpetas                   */
/* ------------------------------------------------------------------ */

export type PhotoCatalogFileKind = "supported" | "unsupported_image" | "not_image";
export type PhotoCatalogFileReason = "not_image" | "unsupported_image";

const SUPPORTED_IMAGE_MIME_RE = /^image\/(jpeg|jpg|png|webp)$/i;
const SUPPORTED_IMAGE_EXT_RE = /\.(jpe?g|png|webp)$/i;
const ANY_IMAGE_EXT_RE = /\.(gif|bmp|tiff?|svg|avif|heic|heif|ico|jfif)$/i;

/** Clasifica un archivo (nombre/MIME) para el catálogo: solo JPG, PNG y WebP. */
export function photoCatalogFileKind(file: { name?: string; type?: string } | null | undefined): PhotoCatalogFileKind {
  const type = String(file?.type ?? "").trim().toLowerCase();
  const name = String(file?.name ?? "");
  if (SUPPORTED_IMAGE_MIME_RE.test(type)) return "supported";
  if ((type === "" || type === "application/octet-stream") && SUPPORTED_IMAGE_EXT_RE.test(name)) return "supported";
  if (type.startsWith("image/") || ANY_IMAGE_EXT_RE.test(name)) return "unsupported_image";
  return "not_image";
}

export interface PhotoCatalogInvalidFile<T = unknown> {
  raw: T;
  name: string;
  reason: PhotoCatalogFileReason;
}

/** Separa archivos válidos de los no admitidos conservando el orden original. */
export function partitionPhotoCatalogFiles<T extends { name?: string; type?: string }>(
  files: readonly T[],
): { supported: T[]; invalid: Array<PhotoCatalogInvalidFile<T>> } {
  const supported: T[] = [];
  const invalid: Array<PhotoCatalogInvalidFile<T>> = [];
  for (const file of files ?? []) {
    const kind = photoCatalogFileKind(file);
    if (kind === "supported") {
      supported.push(file);
    } else {
      const name = String(file?.name ?? "").trim() || "archivo";
      invalid.push({ raw: file, name, reason: kind });
    }
  }
  return { supported, invalid };
}

/** Interfaz mínima compatible con `FileSystemFileEntry` / `FileSystemDirectoryEntry`. */
export interface PhotoFsFileLike {
  name: string;
  type?: string;
  size?: number;
}
export interface PhotoFsReaderLike {
  readEntries: (ok: (entries: PhotoFsEntryLike[]) => void, err?: (e: unknown) => void) => void;
}
export interface PhotoFsEntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (file: PhotoFsFileLike) => void, err?: (e: unknown) => void) => void;
  createReader?: () => PhotoFsReaderLike;
}
export interface CollectedPhotoFile<T extends PhotoFsFileLike = PhotoFsFileLike> {
  file: T;
  path: string;
}
export interface CollectedPhotoEntries<T extends PhotoFsFileLike = PhotoFsFileLike> {
  files: Array<CollectedPhotoFile<T>>;
  folderName: string | null;
  unreadable: string[];
  scanned: number;
}

/**
 * Recorre entradas de `DataTransfer` (archivos y carpetas, recursivo) y reúne
 * todos los archivos con su ruta relativa. Los `readEntries` se llaman en
 * tandas hasta que devuelven vacío (Chrome entrega de 100 en 100). Salida
 * ordenada por ruta natural para ser determinista. Sin DOM: acepta entradas
 * "duck-typed", por lo que se prueba con entradas falsas en Node.
 */
export async function collectPhotoEntryFiles<T extends PhotoFsFileLike = PhotoFsFileLike>(
  entries: readonly PhotoFsEntryLike[],
  opts: { maxFiles?: number; maxDirs?: number } = {},
): Promise<CollectedPhotoEntries<T>> {
  const maxFiles = Math.max(1, opts.maxFiles ?? 5000);
  const maxDirs = Math.max(1, opts.maxDirs ?? 400);
  const files: Array<CollectedPhotoFile<T>> = [];
  const unreadable: string[] = [];
  let folderName: string | null = null;
  let scanned = 0;
  let dirs = 0;
  let guard = 0;

  const readFileEntry = (entry: PhotoFsEntryLike): Promise<T | null> =>
    new Promise((resolve) => {
      try {
        if (typeof entry.file !== "function") return resolve(null);
        entry.file(
          (f) => resolve(f as T),
          () => resolve(null),
        );
      } catch {
        resolve(null);
      }
    });

  const readDirectory = (entry: PhotoFsEntryLike): Promise<PhotoFsEntryLike[]> => {
    const out: PhotoFsEntryLike[] = [];
    let reader: PhotoFsReaderLike | undefined;
    try {
      reader = entry.createReader?.();
    } catch {
      reader = undefined;
    }
    if (!reader || typeof reader.readEntries !== "function") return Promise.resolve(out);
    return (async () => {
      for (let i = 0; i < 500; i++) {
        const batch = await new Promise<PhotoFsEntryLike[]>((resolve) => {
          try {
            reader.readEntries(
              (list) => resolve(Array.isArray(list) ? list : []),
              () => resolve([]),
            );
          } catch {
            resolve([]);
          }
        });
        if (!batch.length) break;
        for (const e of batch) out.push(e);
      }
      return out;
    })();
  };

  const queue: Array<{ entry: PhotoFsEntryLike; path: string }> = [];
  for (const e of entries ?? []) {
    if (e && typeof e.name === "string") queue.push({ entry: e, path: e.name });
  }
  while (queue.length > 0 && guard++ < maxFiles + maxDirs * 4 + 8) {
    const { entry, path } = queue.shift() as { entry: PhotoFsEntryLike; path: string };
    if (entry.isDirectory) {
      if (dirs >= maxDirs) continue;
      dirs++;
      if (folderName === null && entry.name) folderName = entry.name;
      const kids = await readDirectory(entry);
      for (const k of kids) {
        if (!k || typeof k.name !== "string") continue;
        queue.push({ entry: k, path: path ? `${path}/${k.name}` : k.name });
      }
      continue;
    }
    if (!entry.isFile) continue;
    if (files.length >= maxFiles) break;
    scanned++;
    const f = await readFileEntry(entry);
    if (!f) {
      unreadable.push(path);
      continue;
    }
    files.push({ file: f, path });
  }
  files.sort((a, b) => naturalPhotoNameCompare(a.path, b.path));
  return { files, folderName, unreadable, scanned };
}

/* ------------------------------------------------------------------ */
/* Límite, peso estimado                                               */
/* ------------------------------------------------------------------ */

/** `"too_many"` si el número de fotos supera el máximo (100); si no, null. */
export function photoCatalogCountError(count: number): "too_many" | null {
  const n = typeof count === "number" && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return n > PHOTO_CATALOG_MAX_PHOTOS ? "too_many" : null;
}

export interface PhotoCatalogWeight {
  /** Peso estimado en caracteres del JSON (data URLs + nodos + documento). */
  chars: number;
  
  bytes: number;
  /** `bytes / 1 MiB`. */
  mb: number;
  limit: number;
  overLimit: boolean;
}







export function photoCatalogWeightEstimate(
  photos: ReadonlyArray<{ picture?: { src?: string } | null }>,
  limit = PHOTO_CATALOG_WEIGHT_WARN_BYTES,
): PhotoCatalogWeight {
  let chars = PHOTO_CATALOG_DOC_OVERHEAD_CHARS;
  for (const p of photos ?? []) {
    const src = p?.picture?.src;
    if (typeof src === "string") chars += src.length + PHOTO_CATALOG_NODE_OVERHEAD_CHARS;
  }
  const safeLimit = typeof limit === "number" && Number.isFinite(limit) && limit > 0 ? limit : PHOTO_CATALOG_WEIGHT_WARN_BYTES;
  return {
    chars,
    bytes: chars,
    mb: chars / (1024 * 1024),
    limit: safeLimit,
    overLimit: chars > safeLimit,
  };
}

/** ¿El peso estimado exige aviso + confirmación explícita? */
export function photoCatalogNeedsWarning(
  photos: ReadonlyArray<{ picture?: { src?: string } | null }>,
  limit = PHOTO_CATALOG_WEIGHT_WARN_BYTES,
): boolean {
  return photoCatalogWeightEstimate(photos, limit).overLimit;
}

/* ------------------------------------------------------------------ */
/* Disposición: radial (pocas) vs rejilla (muchas)                     */
/* ------------------------------------------------------------------ */

export type PhotoCatalogLayoutKind = "radial" | "grid";
export interface PhotoCatalogPoint {
  x: number;
  y: number;
}

/** Disposición del catálogo según el nº de fotos: ≤12 radial, >12 rejilla. */
export function catalogLayoutForCount(count: number): PhotoCatalogLayoutKind {
  const n = typeof count === "number" && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return n <= PHOTO_CATALOG_RADIAL_MAX ? "radial" : "grid";
}

function catalogRootChildren(map: EnramadaMap): { root: EnramadaNode | null; children: EnramadaNode[] } {
  const root = rootOf(map);
  if (!root) return { root: null, children: [] };
  const children = map.nodes.filter((n) => n.parentId === root.id);
  return { root, children };
}

/**
 * Posiciones deterministas (centro de cada nodo) para un catálogo:
 *  - radial: `recolocar("radial")` con la raíz en (0,0) (sin solapes);
 *  - rejilla: raíz en (0,0) centrada arriba; filas de `cols` celdas
 *    (ancho = caja máx. + 56, alto = caja máx. + 56), última fila centrada;
 *    la primera fila empieza 120 px por debajo del borde inferior de la raíz.
 */
export function computePhotoCatalogPositions(
  map: EnramadaMap,
  layout?: PhotoCatalogLayoutKind,
): Map<string, PhotoCatalogPoint> {
  const out = new Map<string, PhotoCatalogPoint>();
  const { root, children } = catalogRootChildren(map);
  if (!root) return out;
  out.set(root.id, { x: 0, y: 0 });
  const n = children.length;
  if (n === 0) return out;
  const kind = layout ?? catalogLayoutForCount(n);
  if (kind === "radial") {
    const base: EnramadaMap = {
      ...map,
      nodes: map.nodes.map((nd) => (nd.id === root.id ? { ...nd, x: 0, y: 0, pinned: false } : { ...nd, pinned: false })),
    };
    const placed = recolocar(base, "radial", { all: true, spacing: 1 });
    for (const nd of placed.nodes) {
      const p = nd.id === root.id ? { x: 0, y: 0 } : { x: nd.x, y: nd.y };
      out.set(nd.id, p);
    }
    return out;
  }
  /* Rejilla determinista sin solapes usando geometría real de cajas. */
  const rootBox = enramadaNodeBox({ ...root, x: 0, y: 0 }, true);
  const boxes = children.map((nd) => enramadaNodeBox({ ...nd, x: 0, y: 0 }, false));
  let maxW = PICTURE_THUMB_MAX_W;
  let maxH = PICTURE_THUMB_MAX_H;
  for (const b of boxes) {
    if (b.w > maxW) maxW = b.w;
    if (b.h > maxH) maxH = b.h;
  }
  const cellW = Math.ceil(maxW + PHOTO_CATALOG_GRID_GAP);
  const cellH = Math.ceil(maxH + PHOTO_CATALOG_GRID_GAP);
  const ideal = Math.sqrt((PHOTO_CATALOG_GRID_RATIO * n * cellH) / Math.max(1, cellW));
  const cols = Math.max(1, Math.min(n, Math.round(ideal)));
  const firstRowCenterY = rootBox.h / 2 + PHOTO_CATALOG_ROOT_GAP + maxH / 2;
  const round1 = (v: number): number => Math.round(v * 10) / 10;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const inRow = Math.min(cols, n - row * cols);
    const rowStartX = -((inRow - 1) * cellW) / 2;
    out.set(children[i].id, {
      x: round1(rowStartX + col * cellW),
      y: round1(firstRowCenterY + row * cellH),
    });
  }
  return out;
}

/**
 * Aplica la disposición del catálogo (radial/rejilla) a un mapa con raíz +
 * hijos: posiciones deterministas, raíz en (0,0), sin solapes. No cambia
 * títulos, fotos ni el orden de los hijos.
 */
export function layoutPhotoCatalogMap(map: EnramadaMap): EnramadaMap {
  const { root, children } = catalogRootChildren(map);
  if (!root || children.length === 0) return map;
  const pos = computePhotoCatalogPositions(map);
  let changed = false;
  const nodes = map.nodes.map((nd) => {
    const p = pos.get(nd.id);
    if (!p) return nd;
    if (nd.x === p.x && nd.y === p.y && nd.pinned !== true) return nd;
    changed = true;
    const copy: EnramadaNode = { ...nd, x: p.x, y: p.y };
    if (copy.pinned === true) delete copy.pinned;
    return copy;
  });
  return changed ? { ...map, nodes } : map;
}

/* ------------------------------------------------------------------ */
/* Detección y orden del catálogo                                      */
/* ------------------------------------------------------------------ */

/** ¿El mapa es un catálogo por estructura? Raíz sin foto + TODOS sus hijos con foto, sin otros nodos. */
export function isPhotoCatalogMap(map: EnramadaMap | null | undefined): boolean {
  if (!map || !Array.isArray(map.nodes)) return false;
  const root = rootOf(map);
  if (!root || root.picture) return false;
  const children = map.nodes.filter((n) => n.parentId === root.id);
  if (children.length === 0) return false;
  if (map.nodes.length !== children.length + 1) return false;
  const childIds = new Set(children.map((n) => n.id));
  for (const n of map.nodes) {
    if (n.id !== root.id && !childIds.has(n.id)) return false;
  }
  return children.every((n) => !!n.picture);
}

/** ¿El documento es un catálogo? (raíz + hijos con foto; ver `isPhotoCatalogMap`). */
export function isPhotoCatalogDoc(doc: EnramadaDoc | null | undefined): boolean {
  if (!doc || !Array.isArray((doc as { nodes?: unknown }).nodes)) return false;
  try {
    const map = {
      v: 1 as const,
      theme: doc.theme,
      seed: doc.seed,
      nodes: doc.nodes,
    } as EnramadaMap;
    return isPhotoCatalogMap(map);
  } catch {
    return false;
  }
}

/** Nodos del catálogo en orden de recorrido (preorden/BFS: raíz y fotos en orden). */
export function photoCatalogOrder(map: EnramadaMap): EnramadaNode[] {
  return orderedNodes(map).filter((n) => n.parentId === null || !!n.picture);
}

/* ------------------------------------------------------------------ */
/* Reordenar fotos (swap / insert) y recalcular posiciones             */
/* ------------------------------------------------------------------ */

export type PhotoCatalogReorderMode = "swap" | "insert";

/**
 * Reordena las fotos del catálogo arrastrando `dragId` sobre `targetId`:
 *  - `swap`: intercambia ambas posiciones en la secuencia (por defecto).
 *  - `insert`: quita `dragId` y lo inserta justo antes de `targetId`.
 * El array `nodes` queda raíz → fotos en el nuevo orden (lo que respeta
 * `presentOrder`), se recalculan las posiciones radial/rejilla y se devuelve
 * un mapa nuevo; si no aplica (no son fotos del mismo catálogo, mismo id…)
 * devuelve el MISMO mapa.
 */
export function reorderPhotoCatalogMap(
  map: EnramadaMap,
  dragId: string,
  targetId: string,
  mode: PhotoCatalogReorderMode = "swap",
): EnramadaMap {
  if (!isPhotoCatalogMap(map)) return map;
  if (!dragId || !targetId || dragId === targetId) return map;
  const { root, children } = catalogRootChildren(map);
  if (!root) return map;
  const from = children.findIndex((n) => n.id === dragId);
  const to = children.findIndex((n) => n.id === targetId);
  if (from < 0 || to < 0 || !children[from]?.picture || !children[to]?.picture) return map;
  const next = children.slice();
  if (mode === "insert") {
    const [moved] = next.splice(from, 1);
    const idxInRest = next.findIndex((n) => n.id === targetId);
    if (idxInRest < 0) return map;
    next.splice(idxInRest, 0, moved);
  } else {
    const tmp = next[from];
    next[from] = next[to];
    next[to] = tmp;
  }
  const sameOrder = next.every((n, i) => n.id === children[i].id);
  if (sameOrder) return map;
  const others = map.nodes.filter((n) => n.id !== root.id && n.parentId !== root.id);
  const nextMap: EnramadaMap = { ...map, nodes: [root, ...next, ...others] };
  return layoutPhotoCatalogMap(nextMap);
}

/* ------------------------------------------------------------------ */
/* Construcción del documento                                          */
/* ------------------------------------------------------------------ */

export interface PhotoCatalogInputPhoto {
  fileName: string;
  title?: string;
  ts?: number | null;
  picture: EnramadaPicture;
}

export interface PhotoCatalogOrderedPhoto extends PhotoCatalogInputPhoto {
  title: string;
  ts: number | null;
}

export interface BuildPhotoCatalogInput {
  /** Nombre visible del catálogo (raíz y `meta.title`); vacío → «Mi catálogo». */
  name?: string | null;
  /** Fotos ya preparadas (data URL redimensionada); se ordenan por EXIF/nombre. */
  photos: readonly PhotoCatalogInputPhoto[];
  /** Fecha ISO para `meta.created/modified` (inyectable en pruebas de determinismo). */
  now?: string;
}

function cleanCatalogName(raw: unknown): string {
  const s = cleanEnramadaTitle(typeof raw === "string" ? raw : "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  return s || PHOTO_CATALOG_DEFAULT_NAME;
}

/**
 * Construye el documento `.enramada` del catálogo:
 *  - Lanza `photo-catalog:empty` si no hay fotos, `photo-catalog:too_many` si
 *    hay más de 100 (atómico: no se construye nada) o
 *    `photo-catalog:invalid-picture` si alguna imagen no pasa el saneado.
 *  - Raíz (`medal`) + un hijo (`pod`, `route:"curve"`, `link:"neon"`) por foto
 *    ordenada; `picture.name` = nombre de archivo; título = nombre sin
 *    extensión con `_`/`-` → espacios.
 *  - Look de vitrina (`nebulosa` + `bokeh`, `float`, `vivo`), disposición
 *    radial/rejilla.
 *  - `meta.title` = nombre del catálogo; `created/modified` = `now` (o ahora).
 */
export function buildPhotoCatalogDoc(input: BuildPhotoCatalogInput): EnramadaDoc {
  const rawPhotos = Array.isArray(input?.photos) ? input.photos : [];
  if (rawPhotos.length === 0) throw new Error("photo-catalog:empty");
  if (rawPhotos.length > PHOTO_CATALOG_MAX_PHOTOS) throw new Error("photo-catalog:too_many");
  const name = cleanCatalogName(input?.name);
  const normalized = rawPhotos.map((raw, idx) => {
    const fileName = String(raw?.fileName ?? "").trim() || "foto";
    const picture = cleanEnramadaPicture(raw?.picture);
    if (!picture) throw new Error("photo-catalog:invalid-picture");
    const ts = typeof raw?.ts === "number" && Number.isFinite(raw.ts) ? raw.ts : null;
    const title = cleanEnramadaTitle(
      typeof raw?.title === "string" && raw.title.trim() ? raw.title : photoTitleFromFileName(fileName),
    ) || photoTitleFromFileName(fileName);
    return { fileName, title, ts, picture, idx };
  });
  const ordered = orderCatalogPhotos(normalized);
  const rootId = "pc-root";
  const root: EnramadaNode = {
    id: rootId,
    parentId: null,
    title: name,
    style: PHOTO_CATALOG_LOOK.rootStyle,
    color: PHOTO_CATALOG_LOOK.rootColor,
    emphasis: PHOTO_CATALOG_LOOK.rootEmphasis,
    x: 0,
    y: 0,
  };
  const palette = PHOTO_CATALOG_LOOK.palette;
  const photos: EnramadaNode[] = ordered.map((p, i) => ({
    id: `pc-photo-${i + 1}`,
    parentId: rootId,
    title: p.title,
    style: PHOTO_CATALOG_LOOK.photoStyle,
    link: PHOTO_CATALOG_LOOK.link,
    route: PHOTO_CATALOG_LOOK.route,
    color: palette[(i + 1) % palette.length],
    picture: { ...p.picture, name: p.picture.name ?? p.fileName },
    x: 0,
    y: 0,
  }));
  const baseMap: EnramadaMap = {
    v: 1,
    theme: PHOTO_CATALOG_LOOK.theme,
    seed: PHOTO_CATALOG_SEED,
    backdrop: PHOTO_CATALOG_LOOK.backdrop,
    motion: PHOTO_CATALOG_LOOK.motion,
    critters: PHOTO_CATALOG_LOOK.critters,
    nodes: [root, ...photos],
  };
  const map = layoutPhotoCatalogMap(baseMap);
  const now =
    typeof input?.now === "string" && input.now.trim() ? input.now : nowIso();
  return {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta: { title: name, created: now, modified: now, app: APP_ID },
    theme: map.theme,
    seed: map.seed,
    backdrop: map.backdrop,
    ...(map.motion ? { motion: map.motion } : {}),
    ...(map.critters ? { critters: map.critters } : {}),
    nodes: map.nodes,
  };
}
