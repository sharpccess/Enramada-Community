import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";import { MAX_CONTENT_CAPTION, MAX_CONTENT_LINK_DESC, MAX_CONTENT_NOTE, MAX_NODE_CONTENT_BLOCKS, contentBlocksOf, newContentBlockId, type FileBlock, type ImageBlock, type LinkBlock, type NodeContentBlock, type NodeContentType, type PersonBlock } from "../../core/content";import { nodeById, type EnramadaNode } from "../../core/model";import { defaultEnramadaTextArt, textArtDataUrl } from "../../core/textArt";import { resizeImageFile } from "../../platform";import { tf, type Strings } from "../../strings";import { docToMap } from "../doc";import { useActiveTab, useApp, useStrings } from "../store";import { Icon } from "./Icon";import { TextArtDialog } from "./TextArtDialog";import { QrBuilder } from "./QrBuilder";import { ADD_GROUPS, COMPOSER_TYPES, TYPE_ICON, blockSummary, isValidEmbedUrl, isValidFileData, isValidImageData, isValidLinkUrl, TitleField, normalizedOne, readFileAsDataUrl, todayYmd, withTitle } from "./content/primitives";import { ChecklistEditor, FileEditor, ImageEditor, LinkEditor, TableEditor, TextEditor } from "./content/editorsA";import { BudgetEditor, CodeEditor, DecisionEditor, EmbedEditor, EventEditor, KpiEditor, PersonEditor, QuizEditor } from "./content/editorsB";
import { cxT , normLang} from "../../i18n/cx";



/** Aviso de la cinta → Ficha (mismo nombre que en Inspector; sin ciclo de imports). */
const RIBBON_INTENT_EVENT = "enramada:inspector-intent";
/** Tipos que se añaden de un clic con un valor por defecto válido. */
const QUICK_TYPES: readonly NodeContentType[] = ["text", "image", "table", "checklist", "link"];

/**
 * Bloque por defecto de los tipos que se añaden directamente (siempre
 * sobrevive a `normalizeNodeContent`). Los tipos que necesitan compositor
 * devuelven null.
 */
export function makeDefaultContentBlock(type: NodeContentType, id: string, S: Strings): NodeContentBlock | null {
  const C = S.content;
  switch (type) {
    case "text":
      return { id, type: "text", text: C.defaultText };
    case "checklist":
      return { id, type: "checklist", items: [] };
    case "table":
      return {
        id,
        type: "table",
        columns: [C.defaultTableCol1, C.defaultTableCol2],
        rows: [["", ""]],
      };
    case "kpi":
      return { id, type: "kpi", label: C.defaultKpiLabel, value: C.defaultKpiValue };
    case "event":
      return { id, type: "event", start: todayYmd() };
    case "budget":
      return {
        id,
        type: "budget",
        currency: "USD",
        lines: [{ concept: "", qty: 1, price: 0 }],
      };
    case "decision":
      return {
        id,
        type: "decision",
        options: [
          { text: C.defaultOptionA, votes: 0 },
          { text: C.defaultOptionB, votes: 0 },
        ],
      };
    case "quiz":
      return {
        id,
        type: "quiz",
        question: C.defaultQuizQuestion,
        options: [
          { text: C.defaultOptionA, correct: true },
          { text: C.defaultOptionB },
        ],
      };
    case "code":
      return { id, type: "code", code: C.defaultCode };
    case "textart":
      return { id, type: "textart", art: defaultEnramadaTextArt() };
    default:
      return null;
  }
}

/* ================================================================== */
/* Compositor en línea (tipos sin valor por defecto válido)            */
/* ================================================================== */

function AddComposer({
  type,
  existingIds,
  onAdd,
  onCancel,
}: {
  type: NodeContentType;
  existingIds: string[];
  onAdd: (block: NodeContentBlock) => void;
  onCancel: () => void;
}): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const lang = useApp((s) => s.lang);
  const notify = useApp((s) => s.notify);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [desc, setDesc] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState("");
  const [note, setNote] = useState("");
  const [caption, setCaption] = useState("");
  const [dataUrl, setDataUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState<number | undefined>(undefined);
  const [durationMs, setDurationMs] = useState<number | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const cleanTitle = title.trim() ? { title: title.trim() } : {};

  const canConfirm =
    !busy &&
    (type === "link"
      ? isValidLinkUrl(url)
      : type === "embed"
          ? isValidEmbedUrl(url)
          : type === "person"
            ? name.trim() !== ""
            : type === "image"
              ? isValidImageData(dataUrl)
              : type === "file"
                  ? name.replace(/[\u0000-\u001f\u007f]+/g, "").trim() !== ""
                  : false);

  const confirm = async (): Promise<void> => {
    if (!canConfirm) return;
    const id = newContentBlockId(existingIds);
    let block: NodeContentBlock | null = null;
    if (type === "link") {
      const b: LinkBlock = {
        id,
        type: "link",
        url: url.trim(),
        ...cleanTitle,
        ...(desc.trim() ? { description: desc.trim().slice(0, MAX_CONTENT_LINK_DESC) } : {}),
      };
      block = b;

    } else if (type === "embed") {
      block = { id, type: "embed", url: url.trim(), ...cleanTitle };
    } else if (type === "person") {
      const b: PersonBlock = { id, type: "person", name: name.trim(), ...cleanTitle };
      block = b;
    } else if (type === "image") {
      const b: ImageBlock = {
        id,
        type: "image",
        src: dataUrl,
        ...cleanTitle,
        ...(caption.trim() ? { caption: caption.trim().slice(0, MAX_CONTENT_CAPTION) } : {}),
      };
      block = b;

    } else if (type === "file") {
      const b: FileBlock = {
        id,
        type: "file",
        name: name.trim(),
        kind: kind.trim() || "file",
        ...cleanTitle,
        ...(dataUrl && isValidFileData(dataUrl) ? { dataUrl, ...(fileSize !== undefined ? { size: fileSize } : {}) } : {}),
        ...(note.trim() ? { note: note.trim().slice(0, MAX_CONTENT_NOTE) } : {}),
      };
      block = b;
    }
    if (block) onAdd(block);
  };

  const pickImage = (file: File | null): void => {
    if (!file) return;
    if (!/^image\//i.test(file.type)) {
      setErr(C.readFailed);
      return;
    }
    setBusy(true);
    setErr("");
    void resizeImageFile(file, 640)
      .then((out) => {
        if (!isValidImageData(out)) throw new Error("too-big");
        setDataUrl(out);
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error && e.message === "too-big" ? C.imageTooBig : C.readFailed;
        setErr(msg);
        notify(msg, "error");
      })
      .finally(() => setBusy(false));
  };

  const pickFile = (file: File | null): void => {
    if (!file) return;
    setBusy(true);
    setErr("");
    void readFileAsDataUrl(file)
      .then((out) => {
        if (!name.trim()) setName(file.name);
        if (!kind.trim()) setKind(file.type || "file");
        if (isValidFileData(out)) {
          setDataUrl(out);
          setFileSize(file.size);
        } else {
          const msg = out.length > 4_000_000 ? C.fileTooBig : C.fileUnsafe;
          setDataUrl("");
          setFileSize(undefined);
          setErr(msg);
          notify(msg, "error");
        }
      })
      .catch(() => {
        setErr(C.readFailed);
        notify(C.readFailed, "error");
      })
      .finally(() => setBusy(false));
  };

  const accept = type === "image" ? "image/png,image/jpeg,image/webp,image/gif" : undefined;

  const onFileChange = (file: File | null): void => {
    if (type === "image") pickImage(file);
    else if (type === "file") pickFile(file);
  };

  const hint =
    type === "link"
      ? C.composerLinkHint
      : type === "embed"
        ? C.composerEmbedHint
        : type === "image"
          ? C.composerImageHint
          : type === "file"
            ? C.composerFileHint
            : C.composerPersonHint;

  return (
    <form
      className={`cnt-composer cnt-t-${type}`}
      data-testid="content-add-form"
      data-composer-type={type}
      aria-label={tf(C.composerTitle, { type: C.types[type] })}
      onSubmit={(e) => {
        e.preventDefault();
        void confirm();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div className="cnt-composer-head">
        <span className="cnt-chip" aria-hidden="true">
          <Icon name={TYPE_ICON[type]} size={13} />
          <span>{C.types[type]}</span>
        </span>
        <strong className="cnt-composer-title">{tf(C.composerTitle, { type: C.types[type] })}</strong>
      </div>
      <p className="cnt-hint">{hint}</p>

      {type === "link" ? (
        <>
          <label className="cnt-field">
            <span className="cnt-label">{C.url}</span>
            <input
              type="url"
              className={`field-input cnt-input${url.trim() && !isValidLinkUrl(url) ? " is-invalid" : ""}`}
              data-testid="insp-href"
              inputMode="url"
              spellCheck={false}
              autoComplete="off"
              placeholder={C.urlPlaceholder}
              value={url}
              maxLength={500}
              autoFocus
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <div className="cnt-grid-2">
            <label className="cnt-field">
              <span className="cnt-label">{C.titleLabel}</span>
              <input
                type="text"
                className="field-input cnt-input"
                data-testid="content-composer-title"
                value={title}
                maxLength={120}
                placeholder={C.titlePlaceholder}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="cnt-field">
              <span className="cnt-label">{C.linkDesc}</span>
              <input
                type="text"
                className="field-input cnt-input"
                data-testid="content-composer-desc"
                value={desc}
                maxLength={MAX_CONTENT_LINK_DESC}
                placeholder={C.linkDescPlaceholder}
                onChange={(e) => setDesc(e.target.value)}
              />
            </label>
          </div>
        </>
      ) : null}

      {type === "embed" ? (
        <>
          <label className="cnt-field">
            <span className="cnt-label">{C.embedUrl}</span>
            <input
              type="url"
              className={`field-input cnt-input${
                url.trim() && !(isValidEmbedUrl(url)) ? " is-invalid" : ""
              }`}
              data-testid="content-composer-url"
              inputMode="url"
              spellCheck={false}
              autoComplete="off"
              placeholder={C.embedUrlPlaceholder}
              value={url}
              autoFocus
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <label className="cnt-field">
            <span className="cnt-label">{C.titleLabel}</span>
            <input
              type="text"
              className="field-input cnt-input"
              data-testid="content-composer-title"
              value={title}
              maxLength={120}
              placeholder={C.titlePlaceholder}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        </>
      ) : null}

      {type === "person" ? (
        <>
          <label className="cnt-field">
            <span className="cnt-label">{C.composerName}</span>
            <input
              type="text"
              className="field-input cnt-input"
              data-testid="content-composer-name"
              value={name}
              maxLength={100}
              placeholder={C.composerNamePlaceholder}
              autoFocus
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="cnt-field">
            <span className="cnt-label">{C.titleLabel}</span>
            <input
              type="text"
              className="field-input cnt-input"
              data-testid="content-composer-title"
              value={title}
              maxLength={120}
              placeholder={C.titlePlaceholder}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        </>
      ) : null}



      {type === "image" || type === "file" ? (
        <>
          <input
            ref={fileRef}
            type="file"
            accept={accept}
            className="sr-only"
            tabIndex={-1}
            data-testid="content-composer-file"
            onChange={(e) => {
              const f = e.target.files && e.target.files[0] ? e.target.files[0] : null;
              onFileChange(f);
              e.target.value = "";
            }}
          />
          <div className="cnt-btn-row">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              data-testid={type === "image" ? "insp-image-add" : "content-composer-pick"}
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              <Icon name={TYPE_ICON[type]} size={14} />
              <span>
                {busy
                  ? C.reading
                  : type === "image"
                    ? dataUrl
                      ? C.replaceImage
                      : C.composerImagePick
                    : C.composerFilePick}
              </span>
            </button>
            {type === "image" ? (
              <QrBuilder
                testId="content-composer-qr"
                disabled={busy}
                closeOnGenerate
                onGenerated={(g) => {
                  setDataUrl(g.dataUrl);
                  setFileName("Código QR");
                  setFileSize(undefined);
                  setErr("");
                }}
              />
            ) : null}
          </div>
          {type === "image" && dataUrl ? (
            <div className="cnt-media-box">
              <img className="cnt-img" src={dataUrl} alt="" data-testid="content-composer-preview" />
            </div>
          ) : null}
          {type === "file" && dataUrl ? (
            <span className="cnt-hint" role="status">
              {tf(C.composerFilePicked, { name: name || C.types.file })}
            </span>
          ) : null}
          <div className="cnt-grid-2">
            {type === "image" ? (
              <>
                <label className="cnt-field">
                  <span className="cnt-label">{C.caption}</span>
                  <input
                    type="text"
                    className="field-input cnt-input"
                    data-testid="content-composer-caption"
                    value={caption}
                    maxLength={MAX_CONTENT_CAPTION}
                    placeholder={C.captionPlaceholder}
                    onChange={(e) => setCaption(e.target.value)}
                  />
                </label>
                <label className="cnt-field">
                  <span className="cnt-label">{C.titleLabel}</span>
                  <input
                    type="text"
                    className="field-input cnt-input"
                    data-testid="content-composer-title"
                    value={title}
                    maxLength={120}
                    placeholder={C.titlePlaceholder}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
              </>
            ) : null}
            {type === "file" ? (
              <>
                <label className="cnt-field">
                  <span className="cnt-label">{C.fileName}</span>
                  <input
                    type="text"
                    className="field-input cnt-input"
                    data-testid="content-composer-name"
                    value={name}
                    maxLength={120}
                    placeholder={C.fileNamePlaceholder}
                    autoFocus
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label className="cnt-field">
                  <span className="cnt-label">{C.fileNote}</span>
                  <input
                    type="text"
                    className="field-input cnt-input"
                    data-testid="content-composer-note"
                    value={note}
                    maxLength={MAX_CONTENT_NOTE}
                    placeholder={C.fileNotePlaceholder}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
              </>
            ) : null}
          </div>
          {type === "file" && !dataUrl ? (
            <label className="cnt-field">
              <span className="cnt-label">{C.fileKind}</span>
              <input
                type="text"
                className="field-input cnt-input"
                data-testid="content-composer-kind"
                value={kind}
                maxLength={120}
                placeholder="application/pdf"
                spellCheck={false}
                onChange={(e) => setKind(e.target.value)}
              />
            </label>
          ) : null}
        </>
      ) : null}

      {err ? (
        <span className="cnt-hint is-error" role="status">
          {err}
        </span>
      ) : null}
      <div className="cnt-btn-row cnt-composer-actions">
        <button type="submit" className="btn btn-primary btn-sm" data-testid="content-add-confirm" disabled={!canConfirm}>
          <Icon name="check" size={14} />
          <span>{C.confirm}</span>
        </button>
        <button type="button" className="btn btn-sm" data-testid="content-add-cancel" onClick={onCancel}>
          <Icon name="close" size={13} />
          <span>{C.cancel}</span>
        </button>
      </div>
    </form>
  );
}

/* ================================================================== */
/* Editor por tipo                                                     */
/* ================================================================== */

function TextArtBlockEditor({
  block,
  update,
}: {
  block: Extract<NodeContentBlock, { type: "textart" }>;
  update: (next: NodeContentBlock, coalesceKey?: string) => void;
}): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const lang = useApp((s) => s.lang);
  const [open, setOpen] = useState(false);
  const src = useMemo(() => {
    try {
      return textArtDataUrl(block.art);
    } catch {
      return "";
    }
  }, [block.art]);
  return (
    <div data-testid="textart-editor" style={{ display: "grid", gap: 8 }}>
      <TitleField
        value={block.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => update(withTitle(block, v), "title")}
      />
      {src ? (
        <img
          src={src}
          alt={block.title?.trim() || block.art.text || "TextArt"}
          style={{ display: "block", width: "100%", maxWidth: 520, borderRadius: 10, background: "#0c0a18" }}
        />
      ) : null}
      <div className="cnt-btn-row" style={{ justifyContent: "flex-start" }}>
        <button type="button" className="btn btn-sm" data-testid="textart-edit" onClick={() => setOpen(true)}>
          <Icon name="pencil" size={13} />
          <span>{cxT(lang, "Editar TextArt…", "Edit TextArt…", "Editar TextArt…", "Modifier TextArt…", "TextArt bearbeiten…")}</span>
        </button>
      </div>
      <TextArtDialog
        open={open}
        lang={lang}
        initial={block.art}
        title={cxT(lang, "TextArt del nodo", "Node TextArt", "TextArt do nó", "TextArt du nœud", "TextArt des Knotens")}
        onCancel={() => setOpen(false)}
        onApply={(art) => {
          setOpen(false);
          update({ ...block, art });
        }}
      />
    </div>
  );
}

function BlockEditor({
  block,
  update,
}: {
  block: NodeContentBlock;
  update: (next: NodeContentBlock, coalesceKey?: string) => void;
}): JSX.Element {
  switch (block.type) {
    case "text":
      return <TextEditor block={block} update={update} />;
    case "image":
      return <ImageEditor block={block} update={update} />;
    case "link":
      return <LinkEditor block={block} update={update} />;
    case "file":
      return <FileEditor block={block} update={update} />;
    case "checklist":
      return <ChecklistEditor block={block} update={update} />;
    case "table":
      return <TableEditor block={block} update={update} />;
    case "kpi":
      return <KpiEditor block={block} update={update} />;
    case "event":
      return <EventEditor block={block} update={update} />;
    case "person":
      return <PersonEditor block={block} update={update} />;
    case "budget":
      return <BudgetEditor block={block} update={update} />;
    case "decision":
      return <DecisionEditor block={block} update={update} />;
    case "quiz":
      return <QuizEditor block={block} update={update} />;
    case "code":
      return <CodeEditor block={block} update={update} />;
    case "embed":
      return <EmbedEditor block={block} update={update} />;
    case "textart":
      return <TextArtBlockEditor block={block} update={update} />;
  }
}

/* ================================================================== */
/* Componente principal                                                */
/* ================================================================== */

export function NodeContentEditor({ nodeId, draftNode, onChange }: { nodeId: string; draftNode?: EnramadaNode; onChange?: (blocks: NodeContentBlock[]) => void }): JSX.Element | null {
  const S = useStrings();
  const C = S.content;
  const lang = useApp((s) => s.lang);
  const tab = useActiveTab();
  const setNodeContent = useApp((s) => s.setNodeContent);
  const notify = useApp((s) => s.notify);
  const map = docToMap(tab.doc);
  const node = draftNode ?? nodeById(map, nodeId);
  const blocks = contentBlocksOf(node);
  const [openId, setOpenId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [composer, setComposer] = useState<NodeContentType | null>(null);
  /** Alta de TextArt: primero se elige/edita en TextArtDialog; sólo al Aplicar se crea el bloque. */
  const [textArtAddOpen, setTextArtAddOpen] = useState(false);
  const addWrapRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const [addPlace, setAddPlace] = useState<{ up: boolean; maxH: number }>({ up: false, maxH: 430 });
  const atMax = blocks.length >= MAX_NODE_CONTENT_BLOCKS;

  /* El menú «Añadir objeto» vive dentro de una tarjeta plegable: elige abrir
   * hacia arriba o abajo según el hueco real y se capa a la altura disponible
   * para que nunca quede cortado por el borde de la Ficha. */
  useLayoutEffect(() => {
    if (!addOpen) return;
    const wrap = addWrapRef.current;
    const menu = addMenuRef.current;
    if (!wrap || !menu) return;
    const scroller = wrap.closest(".inspector-body");
    const sc = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const r = wrap.getBoundingClientRect();
    const want = Math.min(430, Math.max(240, menu.scrollHeight || 430));
    const below = sc.bottom - r.bottom - 10;
    const above = r.top - sc.top - 10;
    const up = below < want && above > below;
    const maxH = Math.max(160, Math.min(430, Math.floor(up ? above : below)));
    setAddPlace((cur) => (cur.up === up && cur.maxH === maxH ? cur : { up, maxH }));
  }, [addOpen]);

  /* Al cambiar de nodo: plegar editor, menú y compositor. */
  useEffect(() => {
    setOpenId(null);
    setAddOpen(false);
    setComposer(null);
    setTextArtAddOpen(false);
  }, [nodeId]);

  /* Clic fuera del menú «Añadir objeto» lo cierra. */
  useEffect(() => {
    if (!addOpen) return;
    const onDown = (e: PointerEvent): void => {
      const el = addWrapRef.current;
      if (el && e.target instanceof Node && !el.contains(e.target)) setAddOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [addOpen]);

  /* Puente con la cinta: «Insertar enlace» / «Insertar imagen» abren su compositor. */
  useEffect(() => {
    const onIntent = (event: Event): void => {
      const detail = (event as CustomEvent<{ testId?: string }>).detail;
      const testId = detail?.testId;
      if (testId === "ribbon-content") {
        setComposer(null);
        setOpenId(null);
        setAddOpen(true);
      } else if (testId === "ribbon-insert-link") {
        setAddOpen(false);
        setOpenId(null);
        setComposer("link");
      } else if (testId === "ribbon-insert-image") {
        setAddOpen(false);
        setOpenId(null);
        setComposer("image");
      }
    };
    window.addEventListener(RIBBON_INTENT_EVENT, onIntent);
    return () => window.removeEventListener(RIBBON_INTENT_EVENT, onIntent);
  }, []);

  /* Al abrirse el compositor (cinta o menú «Añadir»), tráelo a la vista. */
  useEffect(() => {
    if (!composer) return;
    const timer = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="content-add-form"]');
      if (!el) return;
      const scroller = el.closest<HTMLElement>(".inspector-body");
      if (!scroller) return;
      const sr = scroller.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const top = Math.max(0, scroller.scrollTop + (er.top - sr.top) - Math.max(8, (sr.height - er.height) / 2));
      try {
        scroller.scrollTo({ top, behavior: "smooth" });
      } catch {
        scroller.scrollTop = top;
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [composer]);

  if (!node) return null;

  const commit = (next: NodeContentBlock[], coalesceKey?: string): void => {
    if (onChange) onChange(next);
    else setNodeContent(nodeId, next, coalesceKey);
  };

  const updateBlock = (next: NodeContentBlock, coalesceKey?: string): void => {
    const idx = blocks.findIndex((b) => b.id === next.id);
    if (idx < 0) return;
    const nextBlocks = blocks.slice();
    nextBlocks[idx] = next;
    commit(nextBlocks, coalesceKey);
  };

  const moveBlock = (index: number, delta: number): void => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const nextBlocks = blocks.slice();
    const tmp = nextBlocks[index];
    nextBlocks[index] = nextBlocks[target];
    nextBlocks[target] = tmp;
    commit(nextBlocks);
    notify(C.moved);
  };

  const removeBlock = (id: string): void => {
    commit(blocks.filter((b) => b.id !== id));
    if (openId === id) setOpenId(null);
    notify(C.removed);
  };

  const addBlock = (raw: NodeContentBlock): void => {
    if (blocks.length >= MAX_NODE_CONTENT_BLOCKS) {
      notify(tf(C.maxBlocks, { n: MAX_NODE_CONTENT_BLOCKS }), "error");
      return;
    }
    const norm = normalizedOne(raw);
    if (!norm) return;
    if (blocks.some((b) => b.id === norm.id)) return;
    commit([...blocks, norm]);
    setOpenId(norm.id);
    setAddOpen(false);
    setComposer(null);
    notify(tf(C.added, { type: C.types[norm.type] }));
  };

  const chooseType = (type: NodeContentType): void => {
    if (blocks.length >= MAX_NODE_CONTENT_BLOCKS) {
      notify(tf(C.maxBlocks, { n: MAX_NODE_CONTENT_BLOCKS }), "error");
      setAddOpen(false);
      return;
    }
    if (COMPOSER_TYPES.includes(type)) {
      setAddOpen(false);
      setOpenId(null);
      setTextArtAddOpen(false);
      setComposer(type);
      return;
    }
    if (type === "textart") {
      /* Editor primero: el bloque TextArt se crea únicamente al pulsar Aplicar. */
      setAddOpen(false);
      setOpenId(null);
      setComposer(null);
      setTextArtAddOpen(true);
      return;
    }
    const id = newContentBlockId(blocks.map((b) => b.id));
    const def = makeDefaultContentBlock(type, id, S);
    if (def) addBlock(def);
  };

  const existingIds = blocks.map((b) => b.id);

  return (
    <div className="cnt" data-testid="content-editor">
      <p className="cnt-hint cnt-lead" data-testid="content-hint">
        {C.sectionHint}
      </p>
      <div className="cnt-head">
        <span className="cnt-count" data-testid="content-count">
          {blocks.length === 1 ? C.countOne : C.countMany.replace("{n}", String(blocks.length))}
        </span>
        <div className="cnt-add-wrap" ref={addWrapRef}>
          <button
            type="button"
            className="btn btn-primary btn-sm cnt-add-btn"
            data-testid="content-add"
            aria-haspopup="menu"
            aria-expanded={addOpen}
            aria-controls="cnt-add-menu"
            disabled={atMax}
            title={atMax ? tf(C.maxBlocks, { n: MAX_NODE_CONTENT_BLOCKS }) : C.addTitle}
            onClick={() => setAddOpen((v) => !v)}
          >
            <Icon name="plus" size={15} />
            <span>{C.add}</span>
          </button>
          {addOpen ? (
            <div
              ref={addMenuRef}
              className={`cnt-add-menu${addPlace.up ? " is-up" : ""}`}
              style={{ maxHeight: addPlace.maxH }}
              id="cnt-add-menu"
              role="menu"
              aria-label={C.addTitle}
              data-testid="content-add-menu"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setAddOpen(false);
                }
              }}
            >
              <div className="cnt-add-menu-title">{C.addTitle}</div>
              {ADD_GROUPS.map((group) => (
                <div key={group.key} className="cnt-add-group" role="group" aria-label={C.groups[group.key]}>
                  <div className="cnt-add-group-title">{C.groups[group.key]}</div>
                  <div className="cnt-add-grid">
                    {group.types.map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="menuitem"
                        className={`cnt-add-item cnt-t-${t}`}
                        data-testid={`content-add-${t}`}
                        onClick={() => chooseType(t)}
                      >
                        <span className="cnt-add-item-ic" aria-hidden="true">
                          <Icon name={TYPE_ICON[t]} size={15} />
                        </span>
                        <span>{C.types[t]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {composer ? (
        <AddComposer
          key={`${nodeId}:${composer}`}
          type={composer}
          existingIds={existingIds}
          onAdd={addBlock}
          onCancel={() => setComposer(null)}
        />
      ) : null}

      <TextArtDialog
        open={textArtAddOpen}
        lang={lang}
        initial={defaultEnramadaTextArt(undefined, normLang(lang))}
        title={cxT(lang, "TextArt del nodo", "Node TextArt", "TextArt do nó", "TextArt du nœud", "TextArt des Knotens")}
        onCancel={() => setTextArtAddOpen(false)}
        onApply={(art) => {
          setTextArtAddOpen(false);
          const id = newContentBlockId(blocks.map((b) => b.id));
          addBlock({ id, type: "textart", art });
        }}
      />

      {blocks.length === 0 && !composer ? (
        <div className="cnt-empty" data-testid="content-empty">
          <span className="cnt-empty-ic" aria-hidden="true">
            <Icon name="sparkles" size={20} />
          </span>
          <p className="cnt-empty-title">{C.empty}</p>
          <p className="cnt-empty-hint">{C.emptyHint}</p>
          <div className="cnt-quick" role="group" aria-label={C.quickAdd}>
            {QUICK_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className={`cnt-quick-btn cnt-t-${t}`}
                data-testid={`content-quick-${t}`}
                onClick={() => chooseType(t)}
              >
                <Icon name={TYPE_ICON[t]} size={14} />
                <span>{C.types[t]}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {blocks.length > 0 ? (
        <ol className="cnt-list" aria-label={C.sectionTitle}>
          {blocks.map((b, i) => {
            const open = openId === b.id;
            const label = b.title?.trim() || C.types[b.type];
            const bodyId = `cnt-body-${nodeId}-${b.id}`;
            return (
              <li
                key={b.id}
                className={`cnt-card cnt-t-${b.type}${open ? " is-open" : ""}`}
                data-testid="content-block"
                data-block-id={b.id}
                data-block-type={b.type}
              >
                <div className="cnt-card-head">
                  <button
                    type="button"
                    className="cnt-card-toggle"
                    data-testid="content-block-toggle"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    title={open ? C.collapse : C.expand}
                    onClick={() => setOpenId(open ? null : b.id)}
                  >
                    <span className="cnt-chip" aria-hidden="true">
                      <Icon name={TYPE_ICON[b.type]} size={13} />
                      <span>{C.types[b.type]}</span>
                    </span>
                    <span className="cnt-card-text">
                      <span className="cnt-card-title">{label}</span>
                      <span className="cnt-card-sum">{blockSummary(b, S, lang)}</span>
                    </span>
                    <span className="cnt-chev" aria-hidden="true">
                      <Icon name="expand" size={13} />
                    </span>
                  </button>
                  <div className="cnt-card-tools">
                    <button
                      type="button"
                      className="cnt-tool"
                      data-testid="content-block-up"
                      aria-label={`${C.moveUp}: ${label}`}
                      title={C.moveUp}
                      disabled={i === 0}
                      onClick={() => moveBlock(i, -1)}
                    >
                      <Icon name="collapse" size={14} />
                    </button>
                    <button
                      type="button"
                      className="cnt-tool"
                      data-testid="content-block-down"
                      aria-label={`${C.moveDown}: ${label}`}
                      title={C.moveDown}
                      disabled={i === blocks.length - 1}
                      onClick={() => moveBlock(i, 1)}
                    >
                      <Icon name="expand" size={14} />
                    </button>
                    <button
                      type="button"
                      className="cnt-tool cnt-tool-del"
                      data-testid="content-block-remove"
                      aria-label={`${C.remove}: ${label}`}
                      title={C.remove}
                      onClick={() => removeBlock(b.id)}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
                {open ? (
                  <div className="cnt-card-body" id={bodyId} data-testid="content-block-editor">
                    <BlockEditor block={b} update={updateBlock} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
