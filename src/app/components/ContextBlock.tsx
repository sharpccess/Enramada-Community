import { useEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent } from "react";import { ENRAMADA_CONTEXT_MAX_DATA_URL, ENRAMADA_CONTEXT_MAX_ITEMS, ENRAMADA_CONTEXT_MAX_TEXT, cleanEnramadaContext, type EnramadaContextItem } from "../../core/model";import { useApp } from "../store";import { Icon } from "./Icon";
import type { Lang } from "../../strings";import { cxT } from "../../i18n/cx";import { cxFmt } from "../i18nText";

/** Lado mayor máximo (px) al redimensionar una imagen de contexto. */
export const CONTEXT_IMAGE_MAX_SIDE = 1280;
/** Tope del archivo original aceptado antes de decodificar (~25 MB). */
export const CONTEXT_INPUT_MAX_BYTES = 25 * 1024 * 1024;

export type ContextImageErrorCode = "not_image" | "too_large" | "decode" | "encode";

interface DecodedContextImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

/** Decodifica el archivo a algo dibujable en canvas (createImageBitmap → <img>). */
async function decodeContextImage(file: File): Promise<DecodedContextImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      if (bmp && bmp.width > 0 && bmp.height > 0) {
        return {
          source: bmp,
          width: bmp.width,
          height: bmp.height,
          cleanup: () => {
            try {
              bmp.close();
            } catch {
              // ya cerrado
            }
          },
        };
      }
      try {
        bmp.close();
      } catch {
        // sin close
      }
    } catch {
      // sigue con <img>
    }
  }
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function" || typeof Image === "undefined") {
    throw new Error("decode");
  }
  const objectUrl = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = "async";
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("decode"));
      img.src = objectUrl;
    });
  } catch (err) {
    try {
      URL.revokeObjectURL(objectUrl);
    } catch {
      // ya revocada
    }
    throw err instanceof Error && err.message === "decode" ? err : new Error("decode");
  }
  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    cleanup: () => {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ya revocada
      }
    },
  };
}

function canvasDataUrl(canvas: HTMLCanvasElement, mime: string, quality?: number): string {
  try {
    const url = quality === undefined ? canvas.toDataURL(mime) : canvas.toDataURL(mime, quality);
    const prefix = `data:${mime};base64,`;
    return typeof url === "string" && url.startsWith(prefix) && url.length > prefix.length + 8 ? url : "";
  } catch {
    return "";
  }
}

/**
 * Convierte un archivo de imagen en data URL redimensionada (lado mayor ≤
 * `maxSide`, por defecto 1280 px) y ≤ `maxChars` (por defecto 900 000).
 * Prueba WebP → JPEG → PNG y, si no cabe, baja tamaño/calidad por pasos.
 * Lanza `Error` con código `not_image` | `too_large` | `decode` | `encode`.
 */
export async function resizeImageFileToDataUrl(
  file: File,
  opts: { maxSide?: number; maxChars?: number } = {},
): Promise<string> {
  const maxSide =
    typeof opts.maxSide === "number" && Number.isFinite(opts.maxSide) && opts.maxSide >= 64
      ? Math.min(4096, Math.round(opts.maxSide))
      : CONTEXT_IMAGE_MAX_SIDE;
  const maxChars =
    typeof opts.maxChars === "number" && Number.isFinite(opts.maxChars) && opts.maxChars > 1024
      ? Math.round(opts.maxChars)
      : ENRAMADA_CONTEXT_MAX_DATA_URL;
  const mime = file && typeof file.type === "string" ? file.type : "";
  const name = file && typeof file.name === "string" ? file.name : "";
  const typeOk = /^image\//i.test(mime) && !/svg/i.test(mime);
  /* Algunos orígenes (arrastrar/soltar) no traen MIME: se acepta por extensión raster. */
  const nameOk = !mime && /\.(?:png|jpe?g|webp|gif|bmp|avif)$/i.test(name);
  if (!typeOk && !nameOk) {
    throw new Error("not_image");
  }
  if (typeof file.size === "number" && file.size > CONTEXT_INPUT_MAX_BYTES) {
    throw new Error("too_large");
  }
  if (typeof document === "undefined") throw new Error("decode");
  const decoded = await decodeContextImage(file);
  try {
    const { source, width, height } = decoded;
    if (!(width > 0) || !(height > 0)) throw new Error("decode");
    const attempts: Array<{ side: number; mime: "image/webp" | "image/jpeg" | "image/png"; q?: number }> = [
      { side: maxSide, mime: "image/webp", q: 0.86 },
      { side: maxSide, mime: "image/jpeg", q: 0.86 },
      { side: Math.min(maxSide, 1024), mime: "image/webp", q: 0.78 },
      { side: Math.min(maxSide, 1024), mime: "image/jpeg", q: 0.78 },
      { side: Math.min(maxSide, 960), mime: "image/png" },
      { side: Math.min(maxSide, 820), mime: "image/webp", q: 0.7 },
      { side: Math.min(maxSide, 820), mime: "image/jpeg", q: 0.64 },
      { side: Math.min(maxSide, 720), mime: "image/png" },
    ];
    let sawAny = false;
    for (const att of attempts) {
      const scale = Math.min(1, att.side / Math.max(width, height));
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.imageSmoothingEnabled = true;
      try {
        ctx.imageSmoothingQuality = "high";
      } catch {
        // propiedad opcional
      }
      if (att.mime === "image/jpeg") {
        /* JPEG no tiene alfa: fondo blanco para no ennegrecer transparencias. */
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
      }
      try {
        ctx.drawImage(source, 0, 0, w, h);
      } catch {
        continue;
      }
      const url = canvasDataUrl(canvas, att.mime, att.q);
      if (!url) continue;
      sawAny = true;
      if (url.length <= maxChars) return url;
    }
    throw new Error(sawAny ? "too_large" : "encode");
  } finally {
    decoded.cleanup();
  }
}

export interface ContextBlockProps {
  nodeId: string;
  items: readonly EnramadaContextItem[];
  lang: Lang;
  onChange?: (items: readonly EnramadaContextItem[] | null) => void;
  onBusy?: (busy: boolean) => void;
}

type ContextField = "alt" | "caption";

export function ContextBlock({ nodeId, items, lang, onChange, onBusy }: ContextBlockProps): JSX.Element {
  const persistContext = useApp((s) => s.setNodeContext);
  const setNodeContext: typeof persistContext = (id, value) => {
    if (onChange) onChange(value ?? null);
    else persistContext(id, value);
  };
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { onBusy?.(busy); }, [busy, onBusy]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [editing, setEditing] = useState<{ index: number; field: ContextField; value: string } | null>(null);
  const list = useMemo(() => cleanEnramadaContext(items) ?? [], [items]);
  const full = list.length >= ENRAMADA_CONTEXT_MAX_ITEMS;
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);

  const addFiles = async (files: File[]): Promise<void> => {
    if (busy || files.length === 0) return;
    setError("");
    setStatus("");
    if (list.length >= ENRAMADA_CONTEXT_MAX_ITEMS) {
      setError(
        cxFmt(lang, "Ya hay el máximo de {v0} imágenes de contexto. Elimina alguna para añadir otra.", "You already have the maximum of {v0} context images. Remove one to add another.", { v0: ENRAMADA_CONTEXT_MAX_ITEMS }, "Já há o máximo de {v0} imagens de contexto. Remova alguma para adicionar outra.", "Vous avez déjà atteint le maximum de {v0} images de contexte. Supprimez-en une pour en ajouter une autre.", "Du hast bereits das Maximum von {v0} Kontextbildern erreicht. Entferne eines, um ein weiteres hinzuzufügen."),
      );
      return;
    }
    setBusy(true);
    const next = [...list];
    let added = 0;
    let skippedType = 0;
    let skippedSize = 0;
    let skippedDecode = 0;
    let skippedOverflow = 0;
    for (const file of files) {
      if (next.length >= ENRAMADA_CONTEXT_MAX_ITEMS) {
        skippedOverflow++;
        continue;
      }
      try {
        const src = await resizeImageFileToDataUrl(file);
        if (next.some((it) => it.src === src)) continue;
        next.push({ src });
        added++;
      } catch (err) {
        const code = err instanceof Error ? err.message : "";
        if (code === "not_image") skippedType++;
        else if (code === "too_large" || code === "encode") skippedSize++;
        else skippedDecode++;
      }
    }
    if (added > 0) {
      setEditing(null);
      setNodeContext(nodeId, next);
      setStatus(
        added === 1
          ? t("1 imagen añadida.", "1 image added.", "1 imagem adicionada.", "1 image ajoutée.", "1 Bild hinzugefügt.")
          : cxFmt(lang, "{v0} imágenes añadidas.", "{v0} images added.", { v0: added }, "{v0} imagens adicionadas.", "{v0} images ajoutées.", "{v0} Bilder hinzugefügt."),
      );
    }
    const parts: string[] = [];
    if (skippedOverflow > 0) {
      parts.push(
        cxFmt(lang, "{v0} no caben (máximo {v1}).", "{v0} don't fit (maximum {v1}).", { v0: skippedOverflow, v1: ENRAMADA_CONTEXT_MAX_ITEMS }, "{v0} não cabem (máximo {v1}).", "{v0} ne tiennent pas (maximum {v1}).", "{v0} passen nicht (Maximum {v1})."),
      );
    }
    if (skippedType > 0) {
      parts.push(
        cxFmt(lang, "{v0} no son imágenes válidas (solo PNG, JPEG, WebP o GIF).", "{v0} are not valid images (PNG, JPEG, WebP or GIF only).", { v0: skippedType }, "{v0} não são imagens válidas (somente PNG, JPEG, WebP ou GIF).", "{v0} ne sont pas des images valides (PNG, JPEG, WebP ou GIF uniquement).", "{v0} sind keine gültigen Bilder (nur PNG, JPEG, WebP oder GIF)."),
      );
    }
    if (skippedSize > 0) {
      parts.push(
        cxFmt(lang, "{v0} no caben tras redimensionar (demasiado grandes).", "{v0} are too large after resizing.", { v0: skippedSize }, "{v0} não cabem após redimensionar (grandes demais).", "{v0} sont trop grandes après redimensionnement.", "{v0} sind nach dem Verkleinern zu groß."),
      );
    }
    if (skippedDecode > 0) {
      parts.push(cxFmt(lang, "{v0} no se pudieron leer.", "{v0} couldn't be read.", { v0: skippedDecode }, "{v0} não puderam ser lidas.", "{v0} n'ont pas pu être lues.", "{v0} konnten nicht gelesen werden."));
    }
    if (parts.length > 0) setError(parts.join(" · "));
    setBusy(false);
  };

  const handleInputChange = (files: File[]): void => {
    void addFiles(files);
  };

  const moveItem = (index: number, delta: number): void => {
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const next = list.map((it) => ({ ...it }));
    const moved = next[index];
    next[index] = next[target];
    next[target] = moved;
    setEditing(null);
    setError("");
    setStatus("");
    setNodeContext(nodeId, next);
  };

  const removeItem = (index: number): void => {
    setEditing(null);
    setError("");
    setStatus("");
    setNodeContext(nodeId, list.filter((_, k) => k !== index));
  };

  const fieldValue = (index: number, field: ContextField, item: EnramadaContextItem): string => {
    if (editing && editing.index === index && editing.field === field) return editing.value;
    return item[field] ?? "";
  };

  const changeField = (index: number, field: ContextField, value: string): void => {
    setError("");
    setEditing({ index, field, value });
    const next = list.map((it, k) => (k === index ? { ...it, [field]: value } : it));
    setNodeContext(nodeId, next, `${field}:${index}`);
  };

  const blurField = (): void => {
    setEditing(null);
  };

  const hasFiles = (e: ReactDragEvent): boolean => {
    try {
      return Array.from(e.dataTransfer?.types ?? []).includes("Files");
    } catch {
      return false;
    }
  };

  return (
    <section
      className={`ctx-block${dragOver ? " is-over" : ""}`}
      data-testid="node-context-section"
      data-node-id={nodeId}
      aria-label={t("Contexto", "Context", "Contexto", "Contexte", "Kontext")}
      onDragEnter={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        setDragOver(true);
      }}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        void addFiles(Array.from(e.dataTransfer?.files ?? []));
      }}
    >
      <div className="ctx-head">
        <div className="ctx-headtext">
          <span className="ctx-head-title">{t("Imágenes de contexto", "Context images", "Imagens de contexto", "Images de contexte", "Kontextbilder")}</span>
          <span className="ctx-head-sub">
            {t(
              "Acompañan al nodo en Presentar (tarjeta lateral con la imagen y su pie).",
              "They accompany the node in Present (side card with the image and its caption).",
              "Acompanham o nó em Apresentar (cartão lateral com a imagem e sua legenda).",
              "Accompagnent le nœud dans Présenter (carte latérale avec l'image et sa légende).",
              "Begleiten den Knoten in Präsentieren (Seitenkarte mit Bild und Bildunterschrift).",
            )}
          </span>
        </div>
        <span className="ctx-count" data-testid="context-count">
          {list.length}/{ENRAMADA_CONTEXT_MAX_ITEMS}
        </span>
        <button
          type="button"
          className="btn btn-sm ctx-add-btn"
          data-testid="context-add-btn"
          disabled={busy || full}
          title={
            full
              ? cxFmt(lang, "Máximo {v0} imágenes", "Maximum {v0} images", { v0: ENRAMADA_CONTEXT_MAX_ITEMS }, "Máximo {v0} imagens", "Maximum {v0} images", "Maximal {v0} Bilder")
              : t("Añadir una o varias imágenes", "Add one or more images", "Adicionar uma ou várias imagens", "Ajouter une ou plusieurs images", "Ein oder mehrere Bilder hinzufügen")
          }
          onClick={() => inputRef.current?.click()}
        >
          <Icon name="image" size={14} />
          <span>{busy ? t("Procesando…", "Processing…", "Processando…", "Traitement…", "Verarbeitung…") : t("Añadir imágenes", "Add images", "Adicionar imagens", "Ajouter des images", "Bilder hinzufügen")}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="context-add-input"
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = "";
            handleInputChange(files);
          }}
        />
      </div>

      {busy ? (
        <p className="ctx-status" role="status" data-testid="context-busy">
          {t("Redimensionando imágenes…", "Resizing images…", "Redimensionando imagens…", "Redimensionnement des images…", "Bilder werden verkleinert…")}
        </p>
      ) : status ? (
        <p className="ctx-status" role="status" aria-live="polite" data-testid="context-status">
          {status}
        </p>
      ) : null}
      {error ? (
        <p className="ctx-error" role="alert" data-testid="context-error">
          {error}
        </p>
      ) : null}

      {list.length === 0 && !busy ? (
        <div className="ctx-empty" data-testid="context-empty">
          <span className="ctx-empty-ico" aria-hidden="true">
            <Icon name="image" size={18} />
          </span>
          <span>
            {t(

              "Sin imágenes de contexto. Añade una o varias: se redimensionan a 1280 px (WebP/JPEG/PNG).",
              "No context images yet. Add one or more: they are resized to 1280 px (WebP/JPEG/PNG).",
              "Sem imagens de contexto. Adicione uma ou várias: são redimensionadas para 1280 px (WebP/JPEG/PNG).",
              "Aucune image de contexte. Ajoutez-en une ou plusieurs : elles sont redimensionnées à 1280 px (WebP/JPEG/PNG).",
              "Noch keine Kontextbilder. Füge eines oder mehrere hinzu: Sie werden auf 1280 px verkleinert (WebP/JPEG/PNG).",

            )}
          </span>
        </div>
      ) : (
        <ul className="ctx-list" data-testid="context-list" aria-label={t("Imágenes de contexto", "Context images", "Imagens de contexto", "Images de contexte", "Kontextbilder")}>
          {list.map((item, i) => (
            <li key={`${i}-${item.src.slice(0, 48)}`} className="ctx-item" data-testid={`context-item-${i}`}>
              <div className="ctx-thumb">
                <img
                  className="ctx-thumb-img"
                  data-testid={`context-img-${i}`}
                  src={item.src}
                  alt={item.alt ?? item.caption ?? ""}
                  loading="lazy"
                  draggable={false}
                />
                <span className="ctx-index" aria-hidden="true">
                  {i + 1}
                </span>
                {/^https:\/\//i.test(item.src) ? (
                  <span className="ctx-src-tag" title={item.src}>
                    {t("URL", "URL", "URL", "URL", "URL")}
                  </span>
                ) : null}
              </div>
              <div className="ctx-fields">
                <label className="ctx-field">
                  <span className="ctx-label">{t("Caption (pie)", "Caption", "Legenda", "Légende", "Bildunterschrift")}</span>
                  <input
                    className="field-input ctx-input"
                    type="text"
                    maxLength={ENRAMADA_CONTEXT_MAX_TEXT}
                    data-testid={`context-caption-${i}`}
                    aria-label={cxFmt(lang, "Caption de la imagen {v0}", "Caption for image {v0}", { v0: i + 1 }, "Legenda da imagem {v0}", "Légende de l'image {v0}", "Bildunterschrift für Bild {v0}")}
                    value={fieldValue(i, "caption", item)}
                    placeholder={t("Pie de foto breve", "Short caption", "Legenda curta", "Légende courte", "Kurze Bildunterschrift")}
                    onFocus={() => setEditing({ index: i, field: "caption", value: item.caption ?? "" })}
                    onChange={(e) => changeField(i, "caption", e.target.value)}
                    onBlur={blurField}
                  />
                </label>
                <label className="ctx-field">
                  <span className="ctx-label">{t("Texto alternativo", "Alt text", "Texto alternativo", "Texte alternatif", "Alternativtext")}</span>
                  <input
                    className="field-input ctx-input"
                    type="text"
                    maxLength={ENRAMADA_CONTEXT_MAX_TEXT}
                    data-testid={`context-alt-${i}`}
                    aria-label={cxFmt(lang, "Texto alternativo de la imagen {v0}", "Alt text for image {v0}", { v0: i + 1 }, "Texto alternativo da imagem {v0}", "Texte alternatif de l'image {v0}", "Alternativtext für Bild {v0}")}
                    value={fieldValue(i, "alt", item)}
                    placeholder={t("Describe la imagen", "Describe the image", "Descreva a imagem", "Décrivez l'image", "Beschreibe das Bild")}
                    onFocus={() => setEditing({ index: i, field: "alt", value: item.alt ?? "" })}
                    onChange={(e) => changeField(i, "alt", e.target.value)}
                    onBlur={blurField}
                  />
                </label>
              </div>
              <div className="ctx-actions">
                <button
                  type="button"
                  className="ctx-ico-btn"
                  data-testid={`context-up-${i}`}
                  disabled={i === 0}
                  aria-label={cxFmt(lang, "Subir imagen {v0}", "Move image {v0} up", { v0: i + 1 }, "Mover imagem {v0} para cima", "Monter l'image {v0}", "Bild {v0} nach oben verschieben")}
                  title={t("Subir", "Move up", "Mover para cima", "Monter", "Nach oben")}
                  onClick={() => moveItem(i, -1)}
                >
                  <span aria-hidden="true">↑</span>
                </button>
                <button
                  type="button"
                  className="ctx-ico-btn"
                  data-testid={`context-down-${i}`}
                  disabled={i === list.length - 1}
                  aria-label={cxFmt(lang, "Bajar imagen {v0}", "Move image {v0} down", { v0: i + 1 }, "Mover imagem {v0} para baixo", "Descendre l'image {v0}", "Bild {v0} nach unten verschieben")}
                  title={t("Bajar", "Move down", "Mover para baixo", "Descendre", "Nach unten")}
                  onClick={() => moveItem(i, 1)}
                >
                  <span aria-hidden="true">↓</span>
                </button>
                <button
                  type="button"
                  className="ctx-ico-btn is-danger"
                  data-testid={`context-remove-${i}`}
                  aria-label={cxFmt(lang, "Eliminar imagen {v0}", "Remove image {v0}", { v0: i + 1 }, "Remover imagem {v0}", "Supprimer l'image {v0}", "Bild {v0} entfernen")}
                  title={t("Eliminar", "Remove", "Remover", "Supprimer", "Entfernen")}
                  onClick={() => removeItem(i)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="ctx-note" data-testid="context-note">
        {cxFmt(lang, "Hasta {v0} imágenes (1280 px máx., WebP/JPEG/PNG; data URL ≤ 900 000 caracteres). También se aceptan URLs https.", "Up to {v0} images (1280 px max, WebP/JPEG/PNG; data URL ≤ 900,000 chars). https URLs are also accepted.", { v0: ENRAMADA_CONTEXT_MAX_ITEMS }, "Até {v0} imagens (1280 px máx., WebP/JPEG/PNG; data URL ≤ 900 000 caracteres). URLs https também são aceitas.", "Jusqu'à {v0} images (1280 px max., WebP/JPEG/PNG ; data URL ≤ 900 000 caractères). Les URL https sont aussi acceptées.", "Bis zu {v0} Bilder (max. 1280 px, WebP/JPEG/PNG; data URL ≤ 900 000 Zeichen). https-URLs werden ebenfalls akzeptiert.")}
      </p>
    </section>
  );
}
