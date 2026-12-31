import { ENRAMADA_PICTURE_MAX_CHARS, type EnramadaPicture } from "../core/picture";import { useApp } from "./store";import { STRINGS } from "../strings";

const PICTURE_MIME_RE = /^image\/(png|jpe?g|webp|gif)$/i;
const PICTURE_MAX_SIDE = 1600;

function isImageFile(f: Blob): boolean {
  const type = (f.type || "").toLowerCase();
  if (type && PICTURE_MIME_RE.test(type)) return true;
  const name = (f as File).name || "";
  return type === "" && /\.(png|jpe?g|webp|gif)$/i.test(name);
}

/** Archivos de imagen presentes en un DataTransfer (drop o portapapeles). */
export function imageFilesFromDataTransfer(dt: DataTransfer | null | undefined): File[] {
  if (!dt) return [];
  const out: File[] = [];
  const seen = new Set<string>();
  const push = (f: File | null): void => {
    if (!f || !isImageFile(f)) return;
    const key = `${f.name}|${f.size}|${f.type}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(f);
  };
  try {
    if (dt.items && dt.items.length) {
      for (const item of Array.from(dt.items)) {
        if (item.kind !== "file") continue;
        if (item.type && !/^image\//i.test(item.type)) continue;
        push(item.getAsFile());
      }
    }
  } catch {
    // algunos navegadores no exponen items en dragover
  }
  try {
    if (dt.files && dt.files.length) for (const f of Array.from(dt.files)) push(f);
  } catch {
    // sin archivos
  }
  return out;
}

export function dataTransferHasImages(dt: DataTransfer | null | undefined): boolean {
  if (!dt) return false;
  try {
    if (Array.from(dt.types || []).includes("Files")) {
      if (dt.items && dt.items.length) {
        for (const item of Array.from(dt.items)) {
          if (item.kind === "file" && (!item.type || /^image\//i.test(item.type))) return true;
        }
      }
      return imageFilesFromDataTransfer(dt).length > 0;
    }
  } catch {
    // seguimos con la comprobación de tipos
  }
  return false;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image_load_failed"));
    img.src = url;
  });
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ""));
    fr.onerror = () => reject(new Error("read_failed"));
    fr.readAsDataURL(file);
  });
}

function encodeDataUrl(canvas: HTMLCanvasElement, w: number, h: number, side: number, quality: number): string {
  const out = document.createElement("canvas");
  const k = Math.min(1, side / Math.max(1, w, h));
  const tw = Math.max(1, Math.round(w * k));
  const th = Math.max(1, Math.round(h * k));
  out.width = tw;
  out.height = th;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("canvas_unavailable");
  if (typeof ctx.imageSmoothingQuality === "string") ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, tw, th);
  let data = "";
  try {
    data = out.toDataURL("image/webp", quality);
  } catch {
    data = "";
  }
  if (!data.startsWith("data:image/webp")) {
    try {
      data = out.toDataURL("image/jpeg", quality);
    } catch {
      data = "";
    }
  }
  return data;
}

async function compressImageFile(file: File): Promise<EnramadaPicture | null> {
  if (!isImageFile(file)) return null;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const ow = img.naturalWidth || img.width;
    const oh = img.naturalHeight || img.height;
    if (!(ow > 0 && oh > 0)) return null;
    const type = (file.type || "").toLowerCase();
    /* GIF pequeño: se conserva tal cual (animación). */
    if (type === "image/gif" && file.size * 1.4 < ENRAMADA_PICTURE_MAX_CHARS * 0.85) {
      const raw = await readAsDataUrl(file).catch(() => "");
      if (raw.length >= 64 && raw.length <= ENRAMADA_PICTURE_MAX_CHARS) {
        return { src: raw, w: ow, h: oh, ...(file.name ? { name: file.name } : {}) };
      }
    }
    const src = document.createElement("canvas");
    src.width = ow;
    src.height = oh;
    const sctx = src.getContext("2d");
    if (!sctx) return null;
    sctx.drawImage(img, 0, 0, ow, oh);
    /* 1) lado mayor ≤ 1600 y calidades descendentes; 2) si aún no cabe, baja resolución. */
    const attempts: Array<{ side: number; q: number }> = [
      { side: PICTURE_MAX_SIDE, q: 0.85 },
      { side: PICTURE_MAX_SIDE, q: 0.72 },
      { side: PICTURE_MAX_SIDE, q: 0.58 },
      { side: 1280, q: 0.72 },
      { side: 1280, q: 0.58 },
      { side: 1024, q: 0.62 },
      { side: 840, q: 0.55 },
    ];
    for (const a of attempts) {
      const data = encodeDataUrl(src, ow, oh, a.side, a.q);
      if (!data || data.length > ENRAMADA_PICTURE_MAX_CHARS) continue;
      const k = Math.min(1, a.side / Math.max(1, ow, oh));
      const w = Math.max(1, Math.round(ow * k));
      const h = Math.max(1, Math.round(oh * k));
      return { src: data, w, h, ...(file.name ? { name: file.name } : {}) };
    }
    return null;
  } catch {
    return null;
  } finally {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // sin URL
    }
  }
}

/** Comprime una lista de archivos a imágenes de ítem (descarta las ilegibles). */
export async function picturesFromImageFiles(files: ReadonlyArray<File | Blob>): Promise<EnramadaPicture[]> {
  const out: EnramadaPicture[] = [];
  for (const f of files) {
    const file = f instanceof File ? f : new File([f], "imagen", { type: f.type || "image/png" });
    const pic = await compressImageFile(file);
    if (pic) out.push(pic);
  }
  return out;
}

/** Flujo común: comprime, añade como hijos del padre (o seleccionado/raíz) y avisa. */
export async function addPicturesFromFiles(
  files: ReadonlyArray<File | Blob>,
  parentId?: string | null,
): Promise<number> {
  const st = useApp.getState();
  const imgs = files.filter((f) => isImageFile(f));
  if (imgs.length === 0) return 0;
  const pics = await picturesFromImageFiles(imgs);
  if (pics.length === 0) {
    const S2 = STRINGS[st.lang] ?? STRINGS.es;
    st.notify(S2.picture.invalid, "error");
    return 0;
  }
  return useApp.getState().addPictureChildren(parentId, pics);
}

/** Menú «Imagen hija…»: abre el selector de archivos y los añade como hijos. */
export function pickImageChild(parentId?: string | null): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/png,image/jpeg,image/webp,image/gif";
  input.multiple = true;
  input.style.position = "fixed";
  input.style.left = "-9999px";
  input.style.top = "-9999px";
  const cleanup = (): void => {
    try {
      input.remove();
    } catch {
      // ya retirado
    }
  };
  input.addEventListener("change", () => {
    const files = input.files ? Array.from(input.files) : [];
    cleanup();
    if (files.length > 0) void addPicturesFromFiles(files, parentId ?? undefined);
  });
  document.body.appendChild(input);
  input.click();
}
