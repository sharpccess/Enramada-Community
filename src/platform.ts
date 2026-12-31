/**
 * Adaptador de plataforma: app Tauri v2 (escritorio/móvil) vs web/PWA.
 *
 * - En Tauri se usan los diálogos nativos (`@tauri-apps/plugin-dialog`) y los
 *   comandos Rust propios (`read_map_file`, `write_map_file`, recientes…).
 * - En web se cae a `<input type=file>` para abrir y a descarga para guardar
 *   o exportar. Los imports de `@tauri-apps/*` son dinámicos y sólo se cargan
 *   detrás de `isTauri()`, así el build web no toca APIs nativas.
 */
import { cleanEnramadaMapFile } from "./core/model";

export interface RecentMap {
  path: string;
  title: string;
  modified_ms: number;
  /** Web local-first: entrada de la biblioteca del navegador (`path` = `web:<id>`). */
  web?: boolean;
}

/** Handle mínimo de File System Access API (Chrome/Edge) para guardar de vuelta. */
export interface WebFileHandle {
  name?: string;
  getFile?: () => Promise<File>;
  createWritable: () => Promise<{ write: (data: string | Blob | BufferSource | WritableStream) => Promise<void>; close: () => Promise<void> }>;
  queryPermission?: (opts?: { mode?: "read" | "readwrite" }) => Promise<string>;
  requestPermission?: (opts?: { mode?: "read" | "readwrite" }) => Promise<string>;
}

export interface OpenedMap {
  name: string;
  /** Ruta real en Tauri; `null` en web (el navegador no la expone). */
  path: string | null;
  content: string;
  /** En web con File System Access: handle para poder guardar de vuelta en el mismo archivo. */
  handle?: WebFileHandle | null;
}

export interface SavedFile {
  name: string;
  path: string | null;
  /** En web con File System Access: handle del archivo elegido. */
  handle?: WebFileHandle | null;
}

export interface ExportFilter {
  name: string;
  extensions: string[];
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
    isTauri?: boolean;
    showOpenFilePicker?: (opts?: Record<string, unknown>) => Promise<WebFileHandle[]>;
    showSaveFilePicker?: (opts?: Record<string, unknown>) => Promise<WebFileHandle>;
  }
}

/** ¿Estamos dentro del WebView de Tauri v2? */
export function isTauri(): boolean {
  return (
    typeof window !== "undefined" &&
    (window.__TAURI_INTERNALS__ != null || window.isTauri === true)
  );
}

/** ¿Estamos en la app web/PWA (fuera de Tauri y con DOM)? */
export function isWebApp(): boolean {
  return typeof window !== "undefined" && !isTauri();
}

/** ¿La PWA web está abierta como app instalada (standalone)? */
export function isStandalonePwa(): boolean {
  if (!isWebApp()) return false;
  try {
    if (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) return true;
    const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { standalone?: boolean }) : null;
    return nav?.standalone === true;
  } catch {
    return false;
  }
}

/** Último segmento de una ruta Windows o POSIX. */
export function baseName(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

/** Nombre de archivo seguro para Windows (sin caracteres prohibidos). */
export function safeFileName(name: string, fallback = "mapa"): string {
  const clean = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 80)
    .trim();
  return clean || fallback;
}

function ensureExt(name: string, ext: string): string {
  const suffix = `.${ext.toLowerCase()}`;
  return name.toLowerCase().endsWith(suffix) ? name : `${name}.${ext}`;
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

const MAP_FILTER: ExportFilter = { name: "Mapa Enramada (*.enramada)", extensions: ["enramada"] };

// ---------------------------------------------------------------- web helpers

function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function pickFileWeb(accept: string, testId = "file-picker-input"): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.position = "fixed";
    input.style.left = "-10000px";
    input.setAttribute("aria-hidden", "true");
    input.setAttribute("data-testid", testId);
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () =>
      finish(input.files && input.files[0] ? input.files[0] : null),
    );
    input.addEventListener("cancel", () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}

// ---------------------------------------------------------------- abrir/leer

/** Lee el texto de un `.enramada` en una ruta conocida (sólo Tauri). */
export async function readMapAtPath(path: string): Promise<string> {
  if (!isTauri()) throw new Error("Leer por ruta sólo está disponible en la app de escritorio.");
  return tauriInvoke<string>("read_map_file", { path });
}

/**
 * «Mapa de mapas»: resuelve `rel` (ruta relativa ya limpiada con
 * `cleanEnramadaMapFile`) respecto a la CARPETA de `basePath` (el archivo del
 * mapa actual). Devuelve la ruta resultante (con el separador de `basePath`) o
 * `null` si la base está vacía o la relativa no es válida. Pura (web/Tauri).
 */
export function resolveMapRelativePath(basePath: string, rel: string): string | null {
  const base = basePath.trim();
  if (!base) return null;
  const cleanRel = cleanEnramadaMapFile(rel);
  if (!cleanRel) return null;
  const sep = base.includes("\\") && !base.includes("/") ? "\\" : "/";
  const parts = base.split(/[\\/]/);
  parts.pop();
  const dir = parts.join(sep);
  const tail = cleanRel.split("/").join(sep);
  if (!dir) return tail;
  return dir.endsWith(sep) ? `${dir}${tail}` : `${dir}${sep}${tail}`;
}

/**
 * «Mapa de mapas»: lee el contenido de un `.enramada` enlazado (`rel`, relativo
 * a la carpeta de `basePath`) mediante el comando Rust `read_map_file_relative`
 * (sólo Tauri; en web lanza un error claro). El destino se valida en Rust.
 */
export async function readMapRelative(basePath: string, rel: string): Promise<string> {
  if (!isTauri()) {
    throw new Error("Abrir mapas enlazados sólo está disponible en la app de escritorio.");
  }
  const base = basePath.trim();
  if (!base) {
    throw new Error("El mapa actual no está guardado en disco: no se pueden resolver mapas enlazados.");
  }
  const cleanRel = cleanEnramadaMapFile(rel);
  if (!cleanRel) {
    throw new Error("Ruta de mapa enlazado no válida.");
  }
  return tauriInvoke<string>("read_map_file_relative", { basePath: base, rel: cleanRel });
}

// ---------------------------------------------------------------- web file handles (FS Access API)

const webFileHandles = new Map<string, WebFileHandle>();

/** ¿El navegador soporta File System Access (abrir/guardar con handle)? */
export function webFileSystemAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    (typeof window.showOpenFilePicker === "function" || typeof window.showSaveFilePicker === "function")
  );
}

/** Asocia un handle de archivo (FS Access) a una pestaña para «Guardar» de vuelta. */
export function rememberWebFileHandle(tabId: string, handle: WebFileHandle | null | undefined): void {
  if (!tabId || !handle) return;
  webFileHandles.set(tabId, handle);
}

export function getWebFileHandle(tabId: string): WebFileHandle | null {
  return webFileHandles.get(tabId) ?? null;
}

export function hasWebFileHandle(tabId: string): boolean {
  return webFileHandles.has(tabId);
}

export function forgetWebFileHandle(tabId: string): void {
  webFileHandles.delete(tabId);
}

/** Escribe texto en un handle (pide permiso de escritura si hace falta). */
export async function writeWebFileHandle(handle: WebFileHandle | null | undefined, content: string): Promise<boolean> {
  if (!handle || typeof handle.createWritable !== "function") return false;
  try {
    if (handle.queryPermission) {
      let perm = await handle.queryPermission({ mode: "readwrite" });
      if (perm !== "granted" && handle.requestPermission) {
        perm = await handle.requestPermission({ mode: "readwrite" });
      }
      if (perm !== "granted") return false;
    }
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

function isAbortError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { name?: string }).name === "AbortError";
}

/** Diálogo de apertura: Tauri nativo o selector del navegador (FS Access si existe). */
export async function openMapDialog(): Promise<OpenedMap | null> {
  if (!isTauri()) {
    if (typeof window !== "undefined" && typeof window.showOpenFilePicker === "function") {
      try {
        const handles = await window.showOpenFilePicker({
          multiple: false,
          types: [{ description: "Mapa Enramada (*.enramada)", accept: { "application/json": [".enramada", ".json"] } }],
        });
        const handle = handles && handles[0];
        if (!handle) return null;
        const file = handle.getFile ? await handle.getFile() : null;
        if (!file) return null;
        return { name: file.name, path: null, content: await file.text(), handle };
      } catch (err) {
        if (isAbortError(err)) return null;
      }
    }
    const file = await pickFileWeb(".enramada,application/json,.json");
    if (!file) return null;
    return { name: file.name, path: null, content: await file.text() };
  }
  const { open } = await import("@tauri-apps/plugin-dialog");
  const picked = await open({
    title: "Abrir mapa Enramada",
    multiple: false,
    directory: false,
    filters: [MAP_FILTER],
  });
  const path = typeof picked === "string" ? picked : Array.isArray(picked) ? picked[0] : null;
  if (!path) return null;
  const content = await tauriInvoke<string>("read_map_file", { path });
  return { name: baseName(path), path, content };
}

// ---------------------------------------------------------------- guardar

/** Guarda el mapa sobrescribiendo una ruta conocida (sólo Tauri). */
export async function saveMapToPath(path: string, content: string): Promise<void> {
  if (!isTauri()) throw new Error("Guardar en ruta sólo está disponible en la app de escritorio.");
  await tauriInvoke<void>("write_map_file", { path, content });
}

/** «Guardar como»: diálogo nativo en Tauri; FS Access o descarga en web. */
export async function saveMapAs(suggestedName: string, content: string): Promise<SavedFile | null> {
  const name = ensureExt(safeFileName(suggestedName), "enramada");
  if (!isTauri()) {
    if (typeof window !== "undefined" && typeof window.showSaveFilePicker === "function") {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: name,
          types: [{ description: "Mapa Enramada (*.enramada)", accept: { "application/json": [".enramada"] } }],
        });
        const ok = await writeWebFileHandle(handle, content);
        if (!ok) throw new Error("write-failed");
        return { name: handle.name || name, path: null, handle };
      } catch (err) {
        if (isAbortError(err)) return null;
      }
    }
    downloadBlob(name, new Blob([content], { type: "application/json" }));
    return { name, path: null };
  }
  const { save } = await import("@tauri-apps/plugin-dialog");
  const picked = await save({
    title: "Guardar mapa Enramada",
    defaultPath: name,
    filters: [MAP_FILTER],
  });
  if (!picked) return null;
  const path = ensureExt(picked, "enramada");
  await tauriInvoke<void>("write_map_file", { path, content });
  return { name: baseName(path), path };
}

// ---------------------------------------------------------------- exportar

/** Exporta texto (Markdown, HTML, JSON derivado…): diálogo nativo o descarga. */
export async function exportTextFile(
  suggestedName: string,
  content: string,
  mime: string,
  filter?: ExportFilter,
): Promise<SavedFile | null> {
  const name = filter ? ensureExt(suggestedName, filter.extensions[0]) : suggestedName;
  if (!isTauri()) {
    downloadBlob(name, new Blob([content], { type: mime }));
    return { name, path: null };
  }
  const { save } = await import("@tauri-apps/plugin-dialog");
  const picked = await save({
    title: "Exportar",
    defaultPath: name,
    filters: filter ? [filter] : undefined,
  });
  if (!picked) return null;
  const path = filter ? ensureExt(picked, filter.extensions[0]) : picked;
  await tauriInvoke<void>("export_text_file", { path, content });
  return { name: baseName(path), path };
}

/** Exporta bytes (PNG futuro): diálogo nativo o descarga. */
export async function exportBinaryFile(
  suggestedName: string,
  bytes: Uint8Array,
  mime: string,
  filter?: ExportFilter,
): Promise<SavedFile | null> {
  const name = filter ? ensureExt(suggestedName, filter.extensions[0]) : suggestedName;
  if (!isTauri()) {
    // Copia a un ArrayBuffer propio: Blob no acepta vistas sobre SharedArrayBuffer.
    const buf = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buf).set(bytes);
    downloadBlob(name, new Blob([buf], { type: mime }));
    return { name, path: null };
  }
  const { save } = await import("@tauri-apps/plugin-dialog");
  const picked = await save({
    title: "Exportar",
    defaultPath: name,
    filters: filter ? [filter] : undefined,
  });
  if (!picked) return null;
  const path = filter ? ensureExt(picked, filter.extensions[0]) : picked;
  // Vec<u8> en Rust: el array JSON es suficiente para exportaciones pequeñas.
  await tauriInvoke<void>("write_file_bytes", { path, bytes: Array.from(bytes) });
  return { name: baseName(path), path };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const part = bytes.subarray(i, Math.min(bytes.length, i + chunk));
    binary += String.fromCharCode.apply(null, Array.from(part));
  }
  return btoa(binary);
}



// ---------------------------------------------------------------- portapapeles (imagen PNG)

/** Convierte un data URL (`data:<mime>[;base64],<datos>`) en Blob; null si no es válido. */
function dataUrlToBlob(dataUrl: string): Blob | null {
  if (typeof dataUrl !== "string") return null;
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return null;
  const match = /^data:([^;,]+)(;base64)?$/i.exec(dataUrl.slice(0, comma));
  if (!match) return null;
  const mime = match[1] || "application/octet-stream";
  const body = dataUrl.slice(comma + 1);
  try {
    if (!match[2]) return new Blob([decodeURIComponent(body)], { type: mime });
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

/**
 * Copia una imagen PNG (data URL `data:image/png;base64,...`) al portapapeles
 * del sistema como `image/png` vía Async Clipboard (`navigator.clipboard.write`
 * + `ClipboardItem`). Tolera navegadores/WebViews sin esa API o con permiso
 * denegado: devuelve `false` sin lanzar (el llamador avisa del fallo).
 */
export async function copyPngToClipboard(dataUrl: string): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.clipboard || typeof navigator.clipboard.write !== "function") {
      return false;
    }
    if (typeof ClipboardItem === "undefined") return false;
    if (typeof dataUrl !== "string" || !/^data:image\/png;base64,/i.test(dataUrl)) return false;
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) return false;
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}



// ---------------------------------------------------------------- adjuntos por nodo

/**
 * Descarga un data URL como archivo (web y WebView): Blob + `<a download>`.
 * Devuelve `false` si el data URL no es válido o el entorno no deja descargar.
 */
export function downloadDataUrl(dataUrl: string, name: string): boolean {
  try {
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) return false;
    downloadBlob(name || "adjunto", blob);
    return true;
  } catch {
    return false;
  }
}

/**
 * Abre un data URL de IMAGEN en una pestaña/ventana nueva usando un Blob URL
 * temporal (los data URL de imagen se bloquean como navegación directa).
 * Devuelve `false` si no es imagen, el data URL es inválido o el navegador
 * bloquea la ventana emergente.
 */
export function openImageDataUrl(dataUrl: string): boolean {
  try {
    if (typeof dataUrl !== "string" || !/^data:image\//i.test(dataUrl)) return false;
    const blob = dataUrlToBlob(dataUrl);
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    if (!win) {
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return false;
    }
    try {
      win.opener = null;
    } catch {
      // sin acceso al opener: la pestaña ya está abierta
    }
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Abre una ruta local de adjunto con el programa del sistema (sólo Tauri,
 * comando Rust `open_attachment_path`: exige archivo existente y extensión no
 * ejecutable). En web devuelve `false` sin lanzar.
 */
export async function openAttachmentPath(path: string): Promise<boolean> {
  if (!isTauri()) return false;
  const clean = typeof path === "string" ? path.trim() : "";
  if (!clean) return false;
  try {
    await tauriInvoke<void>("open_attachment_path", { path: clean });
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- recientes (sólo Tauri)

export async function listRecentMaps(): Promise<RecentMap[]> {
  if (!isTauri()) return [];
  try {
    return await tauriInvoke<RecentMap[]>("list_recent_maps");
  } catch {
    return [];
  }
}

export async function rememberRecentMap(path: string, title: string): Promise<RecentMap[]> {
  if (!isTauri() || !path) return [];
  try {
    return await tauriInvoke<RecentMap[]>("remember_recent_map", { path, title });
  } catch {
    return [];
  }
}

export async function forgetRecentMap(path: string): Promise<RecentMap[]> {
  if (!isTauri() || !path) return [];
  try {
    return await tauriInvoke<RecentMap[]>("forget_recent_map", { path });
  } catch {
    return [];
  }
}

/** Ruta `.enramada` con la que el sistema abrió la app (asociación de archivo). */
export async function launchMapArg(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return (await tauriInvoke<string | null>("launch_map_arg")) ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- importar (F2/F3)


// ---------------------------------------------------------------- enlaces externos (F2)

/**
 * Abre un enlace EXTERNO (sólo http/https válidos) tras la confirmación del
 * usuario en el diálogo propio de la app. En Tauri usa el comando Rust seguro
 * `open_external_url`; en web, `window.open`. Nunca se llama solo.
 */
export async function openExternalUrl(href: string): Promise<boolean> {
  let safe = false;
  try {
    const u = new URL(href);
    safe = (u.protocol === "http:" || u.protocol === "https:") && !!u.hostname;
  } catch {
    safe = false;
  }
  if (!safe) return false;
  if (isTauri()) {
    try {
      await tauriInvoke<void>("open_external_url", { url: href });
      return true;
    } catch {
      return false;
    }
  }
  try {
    const win = window.open(href, "_blank");
    if (win) {
      try {
        win.opener = null;
      } catch {
        // sin acceso al opener: la nueva pestaña ya está abierta
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- imagen de nodo (F2)

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image-load-failed"));
    img.src = src;
  });
}

/**
 * Lee un archivo de imagen, lo redimensiona (lado mayor ≤ `max` px, 256 por
 * defecto) y lo devuelve como data URL pequeña para embeberla en el nodo.
 */
export async function resizeImageFile(file: File, max = 256): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    try {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result ?? ""));
      fr.onerror = () => reject(new Error("image-read-failed"));
      fr.readAsDataURL(file);
    } catch {
      reject(new Error("image-read-failed"));
    }
  });
  if (!/^data:image\//i.test(raw)) throw new Error("image-read-failed");
  const img = await loadImageElement(raw);
  const sw = img.naturalWidth || img.width || max;
  const sh = img.naturalHeight || img.height || max;
  const scale = Math.min(1, max / Math.max(1, sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d");
  if (!ctx) throw new Error("image-canvas-failed");
  ctx.drawImage(img, 0, 0, w, h);
  const lossless = /^data:image\/(png|webp);/i.test(raw);
  let out = lossless ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", 0.86);
  if (out.length > 380000) out = cv.toDataURL("image/jpeg", 0.82);
  if (out.length > 400000) out = cv.toDataURL("image/jpeg", 0.6);
  return out;
}

// ---------------------------------------------------------------- MDI: ventana nueva y query

/** Lee un parámetro de la URL (`?file=…`, `?new=1`). */
export function queryParam(name: string): string | null {
  try {
    if (typeof window === "undefined") return null;
    const v = new URLSearchParams(window.location.search).get(name);
    return v && v.trim() ? v.trim() : null;
  } catch {
    return null;
  }
}

/**
 * «Abrir en ventana nueva»: en Tauri el comando Rust `open_map_window` crea una
 * WebviewWindow que carga `index.html` y pregunta su ruta con `window_launch_map`;
 * en web se degrada a `window.open` con la app (`?new=1`, mapa demo).
 */
export async function openMapInNewWindow(
  path: string | null,
  title?: string | null,
): Promise<boolean> {
  if (isTauri()) {
    try {
      await tauriInvoke<string>("open_map_window", { path: path ?? "", title: title ?? null });
      return true;
    } catch {
      return false;
    }
  }
  try {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("new", "1");
    const win = window.open(url.toString(), "_blank");
    return win != null;
  } catch {
    return false;
  }
}

/**
 * Info de lanzamiento de ESTA ventana (sólo Tauri): `null` = ventana principal;
 * `""` = ventana nueva con mapa demo; ruta = abrir ese archivo. La ventana hija
 * carga `index.html` sin query y pregunta por su etiqueta (el query string en
 * `WebviewUrl::App` se interpretaba como parte de la ruta del archivo).
 */
export async function windowLaunchMap(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return (await tauriInvoke<string | null>("window_launch_map")) ?? null;
  } catch {
    return null;
  }
}

/**
 * Abre una previa HTML autocontenida en el navegador por defecto (Tauri): Rust
 * la escribe en un archivo temporal y la abre en ventana/pestaña nueva.
 * Devuelve la ruta del temporal, o `null` si falló.
 */
export async function openHtmlPreview(html: string, title: string): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return (await tauriInvoke<string>("open_html_preview", { html, title })) ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- pantalla completa (web/PWA)

interface FsDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitCancelFullScreen?: () => Promise<void> | void;
}

interface FsElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function fsDoc(): FsDocument | null {
  return typeof document !== "undefined" ? (document as FsDocument) : null;
}

/** ¿El navegador/PWA permite pantalla completa sobre el documento? */
export function isFullscreenSupported(): boolean {
  const d = fsDoc();
  if (!d) return false;
  if (d.fullscreenEnabled === false || d.webkitFullscreenEnabled === false) return false;
  const root = (d.documentElement as FsElement | null) ?? null;
  if (!root) return false;
  return typeof root.requestFullscreen === "function" || typeof root.webkitRequestFullscreen === "function";
}

/** Elemento que está ahora mismo en pantalla completa (estándar o webkit), o `null`. */
export function fullscreenElement(): Element | null {
  const d = fsDoc();
  if (!d) return null;
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
}

/** Entra en pantalla completa (por defecto el documento); tolera rechazo/ausencia. */
export async function enterFullscreen(target?: Element | null): Promise<boolean> {
  const d = fsDoc();
  if (!d) return false;
  const el = ((target as FsElement | null) ?? (d.documentElement as FsElement | null)) ?? null;
  if (!el) return false;
  try {
    if (typeof el.requestFullscreen === "function") await el.requestFullscreen();
    else if (typeof el.webkitRequestFullscreen === "function") await el.webkitRequestFullscreen();
    else return false;
    return true;
  } catch {
    return false;
  }
}

/** Sale de pantalla completa (estándar o webkit); tolera rechazo/ausencia. */
export async function exitFullscreen(): Promise<boolean> {
  const d = fsDoc();
  if (!d) return false;
  const fn = d.exitFullscreen ?? d.webkitExitFullscreen ?? d.webkitCancelFullScreen;
  if (typeof fn !== "function") return false;
  try {
    await fn.call(d);
    return true;
  } catch {
    return false;
  }
}

/** Alterna pantalla completa: sale si ya está activa; entra si no. */
export async function toggleFullscreen(target?: Element | null): Promise<boolean> {
  if (fullscreenElement()) return exitFullscreen();
  return enterFullscreen(target);
}


export function onFullscreenChange(fn: () => void): () => void {
  const d = fsDoc();
  if (!d || typeof d.addEventListener !== "function") return () => {};
  d.addEventListener("fullscreenchange", fn);
  d.addEventListener("webkitfullscreenchange", fn);
  return () => {
    d.removeEventListener("fullscreenchange", fn);
    d.removeEventListener("webkitfullscreenchange", fn);
  };
}





export async function listenMapDrop(onPaths: (paths: string[]) => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  try {
    const { getCurrentWebview } = await import("@tauri-apps/api/webview");
    const unlisten = await getCurrentWebview().onDragDropEvent((event) => {
      const payload = event.payload as unknown as { type?: string; paths?: string[] };
      if (payload && payload.type === "drop" && Array.isArray(payload.paths) && payload.paths.length) {
        onPaths(payload.paths.filter((p) => typeof p === "string"));
      }
    });
    return () => {
      try {
        unlisten();
      } catch {
        // La ventana ya se cerró: nada que soltar.
      }
    };
  } catch {
    return () => {};
  }
}
