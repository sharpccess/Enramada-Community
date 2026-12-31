/**
 * Tropikal Enramada — CATÁLOGO FOTOGRÁFICO (lado app: DOM, canvas, estado UI).
 *
 * Flujo:
 *  1. Disparo: drop web (captura SÍNCRONA de `webkitGetAsEntry()` en el evento
 *     `drop`; recorre carpetas recursivamente; fallback a `dataTransfer.files`),
 *     input múltiple / `webkitdirectory`, o rutas de escritorio (Tauri).
 *  2. Elección en drop: «Crear catálogo de fotos» vs «Añadir al mapa actual»
 *     (conserva el flujo previo `addPicturesFromFiles`).
 *  3. Diálogo del catálogo: prepara las fotos en canvas (lado máx. 1920,
 *     calidad 0.8 WebP —o JPEG si WebP no está disponible—, reintentos si
 *     supera 2.4 M chars), muestra progreso, nº de fotos, peso total estimado,
 *     aviso + confirmación explícita si supera 5 MB, y lista de archivos
 *     inválidos con motivo. Límite atómico de 100 fotos.
 *  4. Confirmar: construye el doc puro (`core/photoCatalog`) y lo abre en una
 *     pestaña nueva en modo Libre (las posiciones del catálogo no se
 *     recolocan al editar; `presentTrazado:"structured"` viaja en el doc).
 *
 * Lightbox: `openPhotoLightbox(node)` lo pinta `PhotoCatalogHost`.
 * Reordenar en lienzo: `handleCatalogStageDrop(...)` desde Stage.
 */
import { create } from "zustand";
import {
  PHOTO_CATALOG_MAX_PHOTOS,
  PHOTO_CATALOG_MAX_SIDE,
  PHOTO_CATALOG_QUALITY,
  PHOTO_CATALOG_WEIGHT_WARN_BYTES,
  orderCatalogPhotos,
  partitionPhotoCatalogFiles,
  photoCatalogFileKind,
  photoCatalogWeightEstimate,
  photoTitleFromFileName,
  parseExifDateInfo,
  collectPhotoEntryFiles,
  buildPhotoCatalogDoc,
  isPhotoCatalogMap,
  type PhotoCatalogWeight,
  type PhotoCatalogFileKind,
  type PhotoFsEntryLike,
} from "../core/photoCatalog";
import { cleanEnramadaPicture, ENRAMADA_PICTURE_MAX_CHARS, ENRAMADA_PICTURE_MIN_CHARS, type EnramadaPicture } from "../core/picture";
import { enramadaHitNode } from "../core/hit";
import type { EnramadaMap } from "../core/model";
import { addPicturesFromFiles } from "./pictureActions";
import { useApp } from "./store";
import { pcT } from "./photoCatalogStrings";

export type PhotoCatalogInvalidReason = "not_image" | "unsupported_image" | "decode" | "too_large" | "unreadable";

export interface PhotoCatalogInvalid {
  name: string;
  reason: PhotoCatalogInvalidReason;
}

export interface PreparedCatalogPhoto {
  fileName: string;
  title: string;
  ts: number | null;
  picture: EnramadaPicture;
}

interface ChoiceState {
  /** Archivos compatibles (JPG/PNG/WebP) para el catálogo. */
  files: File[];
  /** Todos los archivos de imagen del drop (incl. GIF) para «Añadir al mapa actual». */
  allImageFiles: File[];
  invalid: PhotoCatalogInvalid[];
  folderName: string | null;
  defaultName: string;
  /** `undefined` = comportamiento clásico (selección/raíz); string/null explícito. */
  parentId?: string | null;
}

interface CatalogState {
  defaultName: string;
  name: string;
  parentId?: string | null;
  status: "preparing" | "ready" | "error";
  progress: { done: number; total: number };
  invalid: PhotoCatalogInvalid[];
  photos: PreparedCatalogPhoto[];
  error: "too_many" | "no_valid" | null;
  errorCount: number;
  weight: PhotoCatalogWeight;
  warning: boolean;
  ack: boolean;
}

export interface PhotoCatalogLightboxState {
  src: string;
  title: string;
  name?: string;
}

export type PhotoCatalogPhase = "idle" | "source" | "choice" | "catalog";

interface PhotoCatalogUiState {
  phase: PhotoCatalogPhase;
  choice: ChoiceState | null;
  catalog: CatalogState | null;
  lightbox: PhotoCatalogLightboxState | null;
}

export const usePhotoCatalogUi = create<PhotoCatalogUiState>(() => ({
  phase: "idle",
  choice: null,
  catalog: null,
  lightbox: null,
}));

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

const ZERO_WEIGHT: PhotoCatalogWeight = photoCatalogWeightEstimate([]);
let prepToken = 0;

function uiSet(partial: Partial<PhotoCatalogUiState>): void {
  usePhotoCatalogUi.setState(partial);
}

function currentLang(): string {
  try {
    return useApp.getState().lang;
  } catch {
    return "es";
  }
}

function defaultCatalogName(lang = currentLang()): string {
  return pcT(lang, "defaultName");
}

function toInvalid(reason: PhotoCatalogInvalidReason, name: string): PhotoCatalogInvalid {
  return { name: (name || "archivo").trim() || "archivo", reason };
}

function isAnyImageFile(file: { name?: string; type?: string } | null | undefined): boolean {
  const type = String(file?.type ?? "").toLowerCase();
  if (/^image\/(png|jpe?g|webp|gif)$/i.test(type)) return true;
  return /\.(png|jpe?g|webp|gif)$/i.test(String(file?.name ?? ""));
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/* ------------------------------------------------------------------ */
/* Inputs nativos (registrados por PhotoCatalogHost)                   */
/* ------------------------------------------------------------------ */

export type PhotoCatalogPickerKind = "files" | "folder";

const pickerEls: Partial<Record<PhotoCatalogPickerKind, HTMLInputElement | null>> = {};

export function registerPhotoCatalogInput(kind: PhotoCatalogPickerKind, el: HTMLInputElement | null): void {
  pickerEls[kind] = el;
}

export function clickPhotoCatalogInput(kind: PhotoCatalogPickerKind): void {
  try {
    pickerEls[kind]?.click();
  } catch {
    // sin input montado
  }
}

/* ------------------------------------------------------------------ */
/* Diálogos: fuente / elección / catálogo                              */
/* ------------------------------------------------------------------ */

/** Abre el menú de origen (botón «Catálogo de fotos» de la cinta). */
export function openPhotoCatalogSource(): void {
  prepToken++;
  uiSet({ phase: "source", choice: null, catalog: null });
}

/** Cierra los diálogos del catálogo (no toca el lightbox). */
export function closePhotoCatalogUi(): void {
  prepToken++;
  uiSet({ phase: "idle", choice: null, catalog: null });
}

function openCatalogTooMany(count: number, invalid: PhotoCatalogInvalid[], defaultName: string): void {
  prepToken++;
  uiSet({
    phase: "catalog",
    choice: null,
    catalog: {
      defaultName,
      name: defaultName,
      status: "error",
      progress: { done: 0, total: 0 },
      invalid: invalid.slice(),
      photos: [],
      error: "too_many",
      errorCount: count,
      weight: ZERO_WEIGHT,
      warning: false,
      ack: false,
    },
  });
}

function openCatalogNoValid(invalid: PhotoCatalogInvalid[], defaultName: string): void {
  prepToken++;
  uiSet({
    phase: "catalog",
    choice: null,
    catalog: {
      defaultName,
      name: defaultName,
      status: "error",
      progress: { done: 0, total: 0 },
      invalid: invalid.slice(),
      photos: [],
      error: "no_valid",
      errorCount: 0,
      weight: ZERO_WEIGHT,
      warning: false,
      ack: false,
    },
  });
}

function openCatalogFlow(
  files: File[],
  opts: { defaultName: string; invalid: PhotoCatalogInvalid[]; parentId?: string | null },
): void {
  const lang = currentLang();
  const fallbackName = opts.defaultName.trim() || defaultCatalogName(lang);
  if (files.length === 0) {
    if (opts.invalid.length > 0) openCatalogNoValid(opts.invalid, fallbackName);
    return;
  }
  if (files.length > PHOTO_CATALOG_MAX_PHOTOS) {
    openCatalogTooMany(files.length, opts.invalid, fallbackName);
    return;
  }
  const token = ++prepToken;
  const preInvalid = opts.invalid.slice();
  const catalog: CatalogState = {
    defaultName: fallbackName,
    name: fallbackName,
    ...(opts.parentId !== undefined ? { parentId: opts.parentId } : {}),
    status: "preparing",
    progress: { done: 0, total: files.length },
    invalid: preInvalid.slice(),
    photos: [],
    error: null,
    errorCount: 0,
    weight: ZERO_WEIGHT,
    warning: false,
    ack: false,
  };
  uiSet({ phase: "catalog", choice: null, catalog });

  void (async () => {
    const failed: PhotoCatalogInvalid[] = preInvalid.slice();
    const prepared: PreparedCatalogPhoto[] = [];
    for (let i = 0; i < files.length; i++) {
      if (token !== prepToken) return;
      const file = files[i];
      let res: Awaited<ReturnType<typeof prepareCatalogPhoto>>;
      try {
        res = await prepareCatalogPhoto(file);
      } catch {
        res = { ok: false, reason: "decode" };
      }
      if (token !== prepToken) return;
      if (res.ok) prepared.push(res.photo);
      else failed.push(toInvalid(res.reason, file?.name || "archivo"));
      const cur = usePhotoCatalogUi.getState().catalog;
      if (cur && usePhotoCatalogUi.getState().phase === "catalog") {
        uiSet({
          catalog: {
            ...cur,
            progress: { done: i + 1, total: files.length },
            invalid: failed.slice(),
            photos: prepared.slice(),
          },
        });
      }
      await yieldToUi();
    }
    if (token !== prepToken) return;
    if (prepared.length === 0) {
      openCatalogNoValid(failed, fallbackName);
      return;
    }
    const ordered = orderCatalogPhotos(prepared);
    const weight = photoCatalogWeightEstimate(ordered);
    const cur = usePhotoCatalogUi.getState().catalog;
    if (!cur || usePhotoCatalogUi.getState().phase !== "catalog") return;
    uiSet({
      catalog: {
        ...cur,
        status: "ready",
        progress: { done: files.length, total: files.length },
        invalid: failed.slice(),
        photos: ordered,
        error: null,
        errorCount: 0,
        weight,
        warning: weight.overLimit,
        ack: false,
      },
    });
  })();
}

/** Cambios del input de archivos/carpeta (web): abre directamente el catálogo. */
export function handlePhotoCatalogInputChange(kind: PhotoCatalogPickerKind, filesIn: FileList | File[] | null | undefined): void {
  const files = Array.from(filesIn ?? []);
  if (files.length === 0) return;
  let folderName: string | null = null;
  if (kind === "folder") {
    for (const f of files) {
      const rel = typeof (f as File & { webkitRelativePath?: string }).webkitRelativePath === "string"
        ? (f as File & { webkitRelativePath?: string }).webkitRelativePath ?? ""
        : "";
      const top = rel.split("/")[0]?.trim();
      if (top) {
        folderName = top;
        break;
      }
    }
  }
  const lang = currentLang();
  const defName = folderName || defaultCatalogName(lang);
  const part = partitionPhotoCatalogFiles(files.map((file) => ({ file, name: file.name, type: file.type })));
  const invalid: PhotoCatalogInvalid[] = part.invalid.map((it) => toInvalid(it.reason, it.name));
  const supported = part.supported.map((s) => s.file);
  if (supported.length > PHOTO_CATALOG_MAX_PHOTOS) {
    openCatalogTooMany(supported.length, invalid, defName);
    return;
  }
  if (supported.length === 0) {
    openCatalogNoValid(invalid, defName);
    return;
  }
  openCatalogFlow(supported, { defaultName: defName, invalid });
}

/** Elección en drop: crear catálogo. */
export function choosePhotoCatalogCreate(): void {
  const cur = usePhotoCatalogUi.getState();
  const choice = cur.choice;
  if (!choice) return;
  const lang = currentLang();
  const defName = choice.folderName?.trim() || choice.defaultName || defaultCatalogName(lang);
  openCatalogFlow(choice.files, {
    defaultName: defName,
    invalid: choice.invalid,
    ...(choice.parentId !== undefined ? { parentId: choice.parentId } : {}),
  });
}

/** Elección en drop: conservar el flujo previo (añadir al mapa actual). */
export function choosePhotoCatalogAddCurrent(): void {
  const cur = usePhotoCatalogUi.getState();
  const choice = cur.choice;
  if (!choice) return;
  closePhotoCatalogUi();
  const files = choice.allImageFiles.length > 0 ? choice.allImageFiles : choice.files;
  if (files.length === 0) return;
  const parentId = choice.parentId === undefined ? undefined : choice.parentId;
  void addPicturesFromFiles(files, parentId ?? undefined);
}

/** Cierra la elección/cancelar. */
export function cancelPhotoCatalogChoice(): void {
  closePhotoCatalogUi();
}

export function setPhotoCatalogName(name: string): void {
  const cur = usePhotoCatalogUi.getState();
  if (!cur.catalog || cur.phase !== "catalog") return;
  uiSet({ catalog: { ...cur.catalog, name: String(name ?? "").slice(0, 160) } });
}

export function setPhotoCatalogAck(ack: boolean): void {
  const cur = usePhotoCatalogUi.getState();
  if (!cur.catalog || cur.phase !== "catalog") return;
  uiSet({ catalog: { ...cur.catalog, ack: ack === true } });
}

/**
 * Confirma la creación: construye el documento puro y lo abre en una pestaña
 * nueva (modo Libre para no recolocar el catálogo al editar). Devuelve true si
 * se abrió. Si el aviso de peso está activo exige `ack` explícito.
 */
export function confirmPhotoCatalog(): boolean {
  const st = usePhotoCatalogUi.getState();
  const cat = st.catalog;
  if (!cat || st.phase !== "catalog" || cat.status !== "ready" || cat.error) return false;
  if (cat.photos.length === 0 || cat.photos.length > PHOTO_CATALOG_MAX_PHOTOS) return false;
  if (cat.warning && !cat.ack) return false;
  const lang = currentLang();
  const fallback = defaultCatalogName(lang);
  const name = String(cat.name ?? "").trim().slice(0, 160) || fallback;
  let doc: ReturnType<typeof buildPhotoCatalogDoc>;
  try {
    doc = buildPhotoCatalogDoc({ name, photos: cat.photos });
  } catch {
    return false;
  }
  const title = String(doc.meta.title || name).trim() || fallback;
  const res = useApp.getState().openDoc(doc, null, title, { mode: "free" });
  if (res !== "opened") return false;
  prepToken++;
  uiSet({ phase: "idle", choice: null, catalog: null });
  try {
    const app = useApp.getState();
    app.notify(pcT(lang, "created", { name: title, n: cat.photos.length }), "info");
  } catch {
    // sin canal de avisos
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Drop: captura síncrona de entradas + recorrido recursivo            */
/* ------------------------------------------------------------------ */

interface ScannedFile {
  file: File;
  name: string;
  type: string;
}

interface DropCapture {
  entries: PhotoFsEntryLike[];
  fallbackFiles: File[];
  hasDir: boolean;
}

/** Captura SÍNCRONA (antes de cualquier await) de `webkitGetAsEntry()` del DataTransfer. */
function captureDrop(dt: DataTransfer | null | undefined): DropCapture {
  const entries: PhotoFsEntryLike[] = [];
  const fallbackFiles: File[] = [];
  let hasDir = false;
  if (!dt) return { entries, fallbackFiles, hasDir };
  try {
    if (dt.items && dt.items.length) {
      for (const item of Array.from(dt.items)) {
        if (!item || item.kind !== "file") continue;
        const anyItem = item as DataTransferItem & { webkitGetAsEntry?: () => unknown };
        let entry: PhotoFsEntryLike | null = null;
        try {
          const raw = typeof anyItem.webkitGetAsEntry === "function" ? anyItem.webkitGetAsEntry() : null;
          if (raw && typeof raw === "object") entry = raw as PhotoFsEntryLike;
        } catch {
          entry = null;
        }
        if (entry) {
          entries.push(entry);
          if (entry.isDirectory) hasDir = true;
        }
      }
    }
  } catch {
    // items no disponibles: se usa dt.files
  }
  try {
    if (dt.files && dt.files.length) fallbackFiles.push(...Array.from(dt.files));
  } catch {
    // sin archivos
  }
  return { entries, fallbackFiles, hasDir };
}

/** ¿El drop puede contener fotos o carpetas? (comprobación síncrona, sin consumir nada) */
export function photoDropMayHandle(dt: DataTransfer | null | undefined): boolean {
  if (!dt) return false;
  try {
    if (Array.from(dt.types || []).includes("Files")) return true;
  } catch {
    // seguimos con items/files
  }
  try {
    if (dt.items && dt.items.length) {
      for (const item of Array.from(dt.items)) {
        if (item.kind === "file" && (!item.type || /^image\//i.test(item.type))) return true;
      }
    }
  } catch {
    // sin items
  }
  try {
    if (dt.files && dt.files.length && Array.from(dt.files).some((f) => isAnyImageFile(f))) return true;
  } catch {
    // sin files
  }
  return false;
}

function entriesLookLikePhotosOrFolders(cap: DropCapture): boolean {
  if (cap.hasDir) return true;
  if (cap.entries.length > 0) {
    return cap.entries.some((e) => e.isDirectory || photoCatalogFileKind({ name: e.name }) !== "not_image");
  }
  if (cap.fallbackFiles.length > 0) return cap.fallbackFiles.some((f) => isAnyImageFile(f));
  return false;
}

function finishPhotoDropFiles(
  scanned: ScannedFile[],
  extraInvalid: PhotoCatalogInvalid[],
  folderName: string | null,
  parentId: string | null | undefined,
  fromFolder: boolean,
): void {
  const lang = currentLang();
  const part = partitionPhotoCatalogFiles(scanned);
  const supported = part.supported.map((s) => s.file);
  const invalid: PhotoCatalogInvalid[] = [
    ...extraInvalid,
    ...part.invalid.map((it) => toInvalid(it.reason, it.name)),
  ];
  const allImageFiles = scanned.map((s) => s.file).filter((f) => isAnyImageFile(f));
  const defName = folderName?.trim() || defaultCatalogName(lang);

  if (supported.length > PHOTO_CATALOG_MAX_PHOTOS) {
    openCatalogTooMany(supported.length, invalid, defName);
    return;
  }
  if (supported.length === 0) {
    if (allImageFiles.length > 0 && !fromFolder && extraInvalid.length === 0) {
      /* Solo GIF u otras imágenes ya soportadas por el flujo clásico: se conserva. */
      void addPicturesFromFiles(allImageFiles, parentId ?? undefined);
      return;
    }
    openCatalogNoValid(invalid, defName);
    return;
  }
  uiSet({
    phase: "choice",
    catalog: null,
    choice: {
      files: supported,
      allImageFiles,
      invalid,
      folderName,
      defaultName: defName,
      ...(parentId !== undefined ? { parentId } : {}),
    },
  });
}

/**
 * Procesa un drop de archivos/carpeta (web). Devuelve `true` SÍNCRONAMENTE si
 * el drop contiene fotos o carpetas y se ha tomado posesión de él (el llamador
 * debe hacer `preventDefault`); `false` si debe seguir el flujo normal
 * (`.enramada`, Markdown, OPML…).
 */
export function beginPhotoDrop(dt: DataTransfer | null | undefined, opts: { parentId?: string | null } = {}): boolean {
  const cap = captureDrop(dt);
  if (!entriesLookLikePhotosOrFolders(cap)) return false;
  const parentId = opts.parentId;
  void (async () => {
    let scanned: ScannedFile[] = [];
    const extraInvalid: PhotoCatalogInvalid[] = [];
    let folderName: string | null = null;
    if (cap.entries.length > 0) {
      try {
        const collected = await collectPhotoEntryFiles(cap.entries);
        folderName = collected.folderName;
        for (const u of collected.unreadable) extraInvalid.push(toInvalid("unreadable", u));
        for (const item of collected.files) {
          const f = item.file as unknown as File;
          const name = item.path || f?.name || "archivo";
          scanned.push({ file: f, name, type: typeof f?.type === "string" ? f.type : "" });
        }
      } catch {
        // si el recorrido falla, se intenta con dt.files
      }
    }
    if (scanned.length === 0 && cap.fallbackFiles.length > 0) {
      scanned = cap.fallbackFiles.map((f) => ({ file: f, name: f.name || "archivo", type: f.type || "" }));
    }
    const fromFolder = cap.hasDir || folderName !== null;
    if (scanned.length === 0 && extraInvalid.length === 0) {
      /* Carpeta vacía o ilegible: se reporta como que no hay imágenes válidas. */
      openCatalogNoValid([], folderName || defaultCatalogName(currentLang()));
      return;
    }
    finishPhotoDropFiles(scanned, extraInvalid, folderName, parentId, fromFolder);
  })();
  return true;
}

/** Drop de archivos ya leídos (p. ej. rutas de la app de escritorio Tauri). */
export function openPhotoDropFiles(files: readonly File[], opts: { parentId?: string | null } = {}): boolean {
  const list = Array.from(files || []);
  if (list.length === 0) return false;
  if (!list.some((f) => isAnyImageFile(f))) return false;
  finishPhotoDropFiles(
    list.map((f) => ({ file: f, name: f.name || "archivo", type: f.type || "" })),
    [],
    null,
    opts.parentId,
    false,
  );
  return true;
}

/** Inicia el catálogo directamente con archivos (mismo camino que el input). */
export function openPhotoCatalogFromFiles(files: readonly File[]): void {
  handlePhotoCatalogInputChange("files", files as File[]);
}

/* ------------------------------------------------------------------ */
/* Preparación de cada foto (canvas, orientación, EXIF, reintentos)    */
/* ------------------------------------------------------------------ */

type PrepareResult =
  | { ok: true; photo: PreparedCatalogPhoto }
  | { ok: false; reason: PhotoCatalogInvalidReason };

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_load_failed"));
    img.src = url;
  });
}

function encodeCanvasDataUrl(canvas: HTMLCanvasElement, w: number, h: number, quality: number): string {
  let data = "";
  try {
    data = canvas.toDataURL("image/webp", quality);
  } catch {
    data = "";
  }
  if (data.startsWith("data:image/webp")) return data;
  /* WebP no disponible: JPEG ~0.8 aplanando la transparencia sobre blanco. */
  try {
    const flat = document.createElement("canvas");
    flat.width = w;
    flat.height = h;
    const fctx = flat.getContext("2d");
    if (!fctx) return "";
    fctx.fillStyle = "#ffffff";
    fctx.fillRect(0, 0, w, h);
    fctx.drawImage(canvas, 0, 0, w, h);
    const jpg = flat.toDataURL("image/jpeg", quality);
    if (jpg && jpg.startsWith("data:image/jpeg")) return jpg;
  } catch {
    // sin canvas 2D
  }
  return "";
}

/* Reintentos: 1920 @ 0.8 primero; después baja calidad y luego resolución. */
const PREPARE_ATTEMPTS: ReadonlyArray<{ side: number; q: number }> = [
  { side: PHOTO_CATALOG_MAX_SIDE, q: PHOTO_CATALOG_QUALITY },
  { side: 1920, q: 0.68 },
  { side: 1920, q: 0.56 },
  { side: 1600, q: 0.72 },
  { side: 1600, q: 0.56 },
  { side: 1280, q: 0.66 },
  { side: 1024, q: 0.6 },
  { side: 840, q: 0.55 },
  { side: 640, q: 0.5 },
];

/** Decodifica (orientación EXIF vía `createImageBitmap({imageOrientation:"from-image"})` o `<img>`), redimensiona y recomprime. */
async function prepareCatalogPhoto(file: File): Promise<PrepareResult> {
  const kind: PhotoCatalogFileKind = photoCatalogFileKind({ name: file?.name, type: file?.type });
  if (kind !== "supported") return { ok: false, reason: kind === "not_image" ? "not_image" : "unsupported_image" };
  let ts: number | null = null;
  try {
    const buf = await file.arrayBuffer();
    ts = parseExifDateInfo(new Uint8Array(buf)).ts;
  } catch {
    ts = null;
  }
  let bitmap: ImageBitmap | null = null;
  let imgEl: HTMLImageElement | null = null;
  let objectUrl = "";
  let w = 0;
  let h = 0;
  try {
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
      } catch {
        try {
          bitmap = await createImageBitmap(file);
        } catch {
          bitmap = null;
        }
      }
      if (bitmap) {
        w = bitmap.width;
        h = bitmap.height;
      }
    }
    if (!bitmap || !(w > 0 && h > 0)) {
      objectUrl = URL.createObjectURL(file);
      try {
        imgEl = await loadImageElement(objectUrl);
      } catch {
        imgEl = null;
      }
      if (imgEl) {
        w = imgEl.naturalWidth || imgEl.width;
        h = imgEl.naturalHeight || imgEl.height;
      }
    }
    if ((!bitmap && !imgEl) || !(w > 0 && h > 0)) return { ok: false, reason: "decode" };
    const source: CanvasImageSource = bitmap ?? (imgEl as HTMLImageElement);
    const fileName = (file.name || "").trim() || "foto";
    const title = photoTitleFromFileName(fileName);
    const canvas = document.createElement("canvas");
    for (const attempt of PREPARE_ATTEMPTS) {
      const k = Math.min(1, attempt.side / Math.max(1, w, h));
      const tw = Math.max(1, Math.round(w * k));
      const th = Math.max(1, Math.round(h * k));
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext("2d");
      if (!ctx) return { ok: false, reason: "decode" };
      ctx.imageSmoothingEnabled = true;
      if (typeof ctx.imageSmoothingQuality === "string") ctx.imageSmoothingQuality = "high";
      ctx.clearRect(0, 0, tw, th);
      try {
        ctx.drawImage(source, 0, 0, tw, th);
      } catch {
        return { ok: false, reason: "decode" };
      }
      const src = encodeCanvasDataUrl(canvas, tw, th, attempt.q);
      if (!src) continue;
      if (src.length < ENRAMADA_PICTURE_MIN_CHARS || src.length > ENRAMADA_PICTURE_MAX_CHARS) continue;
      const picture = cleanEnramadaPicture({ src, w: tw, h: th, name: fileName });
      if (!picture) continue;
      canvas.width = 0;
      canvas.height = 0;
      return { ok: true, photo: { fileName, title, ts, picture } };
    }
    canvas.width = 0;
    canvas.height = 0;
    return { ok: false, reason: "too_large" };
  } catch {
    return { ok: false, reason: "decode" };
  } finally {
    try {
      bitmap?.close?.();
    } catch {
      // sin close
    }
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // sin URL
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Lightbox (clic en nodo con foto)                                    */
/* ------------------------------------------------------------------ */

/** Abre la vista a pantalla completa de la foto de un nodo (data URL ya saneada). */
export function openPhotoLightbox(node: { title?: string; picture?: unknown } | null | undefined): boolean {
  const pic = cleanEnramadaPicture((node as { picture?: unknown } | null | undefined)?.picture);
  if (!pic) return false;
  const title =
    (typeof node?.title === "string" && node.title.trim()) ||
    pic.name ||
    pcT(currentLang(), "lightboxLabel");
  uiSet({
    lightbox: { src: pic.src, title, ...(pic.name ? { name: pic.name } : {}) },
  });
  return true;
}

export function closePhotoLightbox(): void {
  if (usePhotoCatalogUi.getState().lightbox) uiSet({ lightbox: null });
}

/* ------------------------------------------------------------------ */
/* Reordenar arrastrando en el lienzo (catálogo)                       */
/* ------------------------------------------------------------------ */

/**
 * Intercepta el final de un arrastre de nodo en el lienzo cuando el documento
 * es un catálogo: soltar una foto sobre otra intercambia sus posiciones y
 * recalcula la disposición (persistente, un changeset). Soltar en vacío o
 * sobre la raíz no mueve nada (vuelve a su celda). Devuelve `true` si lo ha
 * gestionado (Stage no debe llamar a `dropNode`).
 */
export function handleCatalogStageDrop(
  baseMap: EnramadaMap,
  dragId: string,
  ids: readonly string[],
  x: number,
  y: number,
): boolean {
  if (!isPhotoCatalogMap(baseMap)) return false;
  const exclude = new Set<string>(ids.length > 0 ? ids : [dragId]);
  let target: ReturnType<typeof enramadaHitNode> = null;
  try {
    target = enramadaHitNode(baseMap, x, y, { exclude });
  } catch {
    target = null;
  }
  if (target && target.id !== dragId && target.picture && target.parentId !== null) {
    try {
      useApp.getState().reorderCatalogPhoto(dragId, target.id);
    } catch {
      // sin tienda (entorno de prueba)
    }
  }
  return true;
}

export { PHOTO_CATALOG_WEIGHT_WARN_BYTES };
