import { useRef, useState } from "react";import { ENRAMADA_MAX_ATTACHMENTS, type EnramadaAttachment } from "../../core/model";import { STRINGS, type Lang } from "../../strings";import { Icon, type IconName } from "./Icon";import { type Lang5 , normLang} from "../../i18n/cx";import { cxFlatOpt } from "../i18nText";

export type AttachmentKind = "pdf" | "image" | "doc" | "zip" | "other";

/** Tipo legible del adjunto a partir del mime (campo o dataURL) y/o la extensión del nombre. */
export function attachmentKindOf(att: Pick<EnramadaAttachment, "mime" | "name"> & { data?: string }): AttachmentKind {
  const mime = (
    (att.mime ?? "") || (/^data:([^;,]+)/i.exec(att.data ?? "")?.[1] ?? "")
  ).toLowerCase();
  const name = (att.name ?? "").toLowerCase();
  const ext = /\.([a-z0-9]{1,8})$/.exec(name)?.[1] ?? "";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif", "svg", "tif", "tiff"].includes(ext)) {
    return "image";
  }
  if (
    /(?:zip|rar|7z|compressed|gzip|tar)/.test(mime) ||
    ["zip", "rar", "7z", "gz", "tgz", "tar", "xz", "bz2"].includes(ext)
  ) {
    return "zip";
  }
  if (
    mime.startsWith("text/") ||
    mime.startsWith("application/msword") ||
    mime.includes("officedocument") ||
    mime.includes("opendocument") ||
    mime === "application/rtf" ||
    mime === "application/json" ||
    ["doc", "docx", "odt", "rtf", "xls", "xlsx", "ods", "csv", "odp", "txt", "md", "json", "xml"].includes(ext)
  ) {
    return "doc";
  }
  return "other";
}

/** Tamaño legible: `512 B`, `12,4 KB`, `2,9 MB` (coma decimal en es/pt/fr/de). */
export function formatAttachmentSize(bytes: number, lang: Lang): string {
  const n = typeof bytes === "number" && Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const commaDecimalN = normLang(lang);
    const commaDecimal = commaDecimalN === "es" || commaDecimalN === "pt" || commaDecimalN === "fr" || commaDecimalN === "it" || commaDecimalN === "id";
  const dec = (v: number, digits: number): string => {
    const s = v.toFixed(digits);
    return commaDecimal ? s.replace(".", ",") : s;
  };
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${dec(n / 1024, n < 10240 ? 1 : 0)} KB`;
  return `${dec(n / (1024 * 1024), 1)} MB`;
}

const KIND_ICON: Record<AttachmentKind, { icon: IconName | null; text: string }> = {
  pdf: { icon: null, text: "PDF" },
  image: { icon: "image", text: "" },
  doc: { icon: null, text: "DOC" },
  zip: { icon: null, text: "ZIP" },
  other: { icon: null, text: "FILE" },
};

/** Rótulo corto del archivo genérico cuando no hay icono ilustrado. */
const FILE_GLYPH: Record<Lang5, string> = {
  es: "ARCHIVO",
  en: "FILE",
  pt: "ARQUIVO",
  fr: "FICHIER",
  de: "DATEI",
};

export interface AttachmentsBlockProps {
  nodeId: string;
  attachments: EnramadaAttachment[];
  lang: Lang;
  onAdd: (file: File) => void | Promise<void>;
  onRemove: (id: string) => void;
  onOpen: (att: EnramadaAttachment) => void;
}

export function AttachmentsBlock({
  nodeId,
  attachments,
  lang,
  onAdd,
  onRemove,
  onOpen,
}: AttachmentsBlockProps): JSX.Element {
  const S = STRINGS[lang];
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = Array.isArray(attachments) ? attachments : [];
  const full = list.length >= ENRAMADA_MAX_ATTACHMENTS;

  const handleFiles = (files: FileList | File[] | null | undefined): void => {
    const arr = files ? Array.from(files) : [];
    if (arr.length === 0) return;
    setBusy(true);
    void Promise.all(
      arr.map((file) =>
        Promise.resolve()
          .then(() => onAdd(file))
          .catch(() => undefined),
      ),
    ).finally(() => setBusy(false));
  };

  return (
    <section
      className="att-block"
      data-testid="attachments-block"
      data-node-id={nodeId}
      aria-label={S.attachments.title}
    >
      <div className="att-head">
        <span className="att-title">{S.attachments.title}</span>
        <span className="att-count" data-testid="attachments-count">
          {list.length}/{ENRAMADA_MAX_ATTACHMENTS}
        </span>
        <button
          type="button"
          className="btn btn-sm att-add"
          data-testid="attachments-add"
          disabled={busy || full}
          title={full ? S.attachments.limit : S.attachments.add}
          onClick={() => inputRef.current?.click()}
        >
          <Icon name="filePlus" size={14} />
          <span>{S.attachments.add}</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="attachments-input"
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = "";
            handleFiles(files);
          }}
        />
      </div>

      {list.length > 0 ? (
        <ul className="att-list" aria-label={S.attachments.title}>
          {list.map((att) => {
            const kind = attachmentKindOf(att);
            const glyph = KIND_ICON[kind];
            const kindLabel = S.attachments.kinds[kind];
            const sizeLabel = formatAttachmentSize(att.size, lang);
            return (
              <li
                key={att.id}
                className={`att-item att-kind-${kind}`}
                data-testid={`attachment-${att.id}`}
                data-kind={kind}
                title={att.name}
              >
                <span className={`att-ic att-ic-${kind}`} aria-hidden="true">
                  {glyph.icon ? <Icon name={glyph.icon} size={15} /> : kind === "other" ? cxFlatOpt(FILE_GLYPH, lang) ?? glyph.text : glyph.text}
                </span>
                <span className="att-meta">
                  <span className="att-name">{att.name}</span>
                  <span className="att-sub">
                    {kindLabel} · {sizeLabel}
                  </span>
                </span>
                <button
                  type="button"
                  className="btn btn-sm att-btn att-open"
                  data-testid={`attachment-open-${att.id}`}
                  title={`${S.attachments.open}: ${att.name}`}
                  aria-label={`${S.attachments.open}: ${att.name}`}
                  onClick={() => onOpen(att)}
                >
                  <Icon name="external" size={14} />
                  <span className="att-btn-label">{S.attachments.open}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger att-btn att-remove"
                  data-testid={`attachment-remove-${att.id}`}
                  title={`${S.attachments.remove}: ${att.name}`}
                  aria-label={`${S.attachments.remove}: ${att.name}`}
                  onClick={() => onRemove(att.id)}
                >
                  <Icon name="trash" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="att-empty" data-testid="attachments-empty">
          {S.attachments.empty}
        </p>
      )}

      <div
        className={`att-drop${dragOver ? " is-over" : ""}`}
        data-testid="attachments-drop"
        role="button"
        tabIndex={0}
        aria-label={`${S.attachments.drop} — ${S.attachments.dropHint}`}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
          if (!dragOver) setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragOver(false);
          handleFiles(e.dataTransfer?.files ?? null);
        }}
        onClick={() => {
          if (!busy && !full) inputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!busy && !full) inputRef.current?.click();
          }
        }}
      >
        <span className="att-drop-ic" aria-hidden="true">
          <Icon name="download" size={16} />
        </span>
        <span className="att-drop-text">
          <strong>{S.attachments.drop}</strong>
          <span>{S.attachments.dropHint}</span>
        </span>
      </div>

      <p className="att-note" data-testid="attachments-note">
        {S.attachments.note}
      </p>
    </section>
  );
}
