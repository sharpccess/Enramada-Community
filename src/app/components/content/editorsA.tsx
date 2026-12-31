import { useMemo, useRef, useState } from "react";import { MAX_CHECKLIST_ITEMS, MAX_CHECKLIST_TEXT, MAX_CONTENT_CAPTION, MAX_CONTENT_LINK_DESC, MAX_CONTENT_NOTE, MAX_FILE_NAME, MAX_TABLE_CELL, MAX_TABLE_COLUMNS, MAX_TABLE_ROWS, MAX_TEXT_CONTENT, type ChecklistBlock, type ChecklistItem, type FileBlock, type ImageBlock, type LinkBlock, type TableBlock, type TextBlock } from "../../../core/content";import { htmlToPlain, richHasContent, sanitizeRichHtml } from "../../../core/richtext";import { downloadDataUrl, resizeImageFile } from "../../../platform";import { useApp, useStrings } from "../../store";import { Icon } from "../Icon";import { formatAttachmentSize } from "../AttachmentsBlock";import { TitleField, isValidFileData, isValidImageData, isValidLinkUrl, nextItemId, readFileAsDataUrl, urlHost, useBlockDraft, withTitle, type EditorProps } from "./primitives";

/* ================================================================== */
/* Texto (plano + nota rica)                                           */
/* ================================================================== */

export function TextEditor({ block, update }: EditorProps<TextBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change, reset } = useBlockDraft(block, update);
  const text = draft.text ?? "";
  const html = draft.html ?? "";
  const valid = text.trim() !== "" || html.trim() !== "";
  const isDefault = !block.html && !block.title && text === C.defaultText;
  const safeHtml = useMemo(() => (html.trim() ? sanitizeRichHtml(html) : ""), [html]);
  const hasRich = safeHtml !== "" && richHasContent(safeHtml);

  const setText = (v: string): void => {
    change({ ...draft, text: v }, { valid: v.trim() !== "" || html.trim() !== "", coalesceKey: "text" });
  };

  const clearRich = (): void => {
    const plain = (text.trim() !== "" && text !== C.defaultText ? text : htmlToPlain(html))
      .replace(/\r\n?/g, "\n")
      .trim()
      .slice(0, MAX_TEXT_CONTENT);
    change({ ...draft, html: undefined, text: plain }, { valid: plain.trim() !== "" });
  };

  return (
    <div className="cnt-editor cnt-ed-text">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => change(withTitle(draft, v), { coalesceKey: "title" })}
      />
      {hasRich ? (
        <div className="cnt-field">
          <span className="cnt-label">{C.richPreview}</span>
          <div
            className="cnt-rich-preview"
            data-testid="content-rich-preview"
            // HTML ya saneado con sanitizeRichHtml (lista blanca del núcleo).
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
        </div>
      ) : null}
      <div className="cnt-btn-row">
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-rich-note"
          title={C.richHint}
          onClick={() => {
            /* El editor de notas ricas vive en App (panel global acoplado):
             * se abre apuntando a ESTE bloque de texto concreto. */
            window.dispatchEvent(new CustomEvent("enr-richnotes-open", { detail: { blockId: block.id } }));
          }}
        >
          <Icon name="pencil" size={14} />
          <span>{C.richNote}</span>
        </button>
        {draft.html ? (
          <button
            type="button"
            className="btn btn-sm"
            data-testid="content-rich-clear"
            onClick={clearRich}
          >
            <Icon name="close" size={13} />
            <span>{C.richPlain}</span>
          </button>
        ) : null}
      </div>
      <label className="cnt-field">
        <span className="cnt-label">{C.textLabel}</span>
        <textarea
          className="field-input cnt-textarea"
          data-testid="content-text"
          rows={4}
          maxLength={MAX_TEXT_CONTENT}
          placeholder={C.textPlaceholder}
          value={text}
          autoFocus={isDefault}
          onFocus={(e) => {
            if (isDefault) e.currentTarget.select();
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (!valid) reset();
          }}
        />
      </label>
      {!valid ? (
        <span className="cnt-hint is-error" data-testid="content-text-error" role="status">
          {C.textEmpty}
        </span>
      ) : null}
    </div>
  );
}

/* ================================================================== */
/* Imagen                                                              */
/* ================================================================== */

export function ImageEditor({ block, update }: EditorProps<ImageBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const notify = useApp((s) => s.notify);
  const { draft, change } = useBlockDraft(block, update);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const pick = (file: File | null): void => {
    if (!file) return;
    if (!/^image\//i.test(file.type)) {
      setErr(C.readFailed);
      notify(C.readFailed, "error");
      return;
    }
    setBusy(true);
    setErr("");
    void resizeImageFile(file, 640)
      .then((dataUrl) => {
        if (!isValidImageData(dataUrl)) throw new Error("too-big");
        change({ ...draft, src: dataUrl }, { coalesceKey: "src" });
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error && e.message === "too-big" ? C.imageTooBig : C.readFailed;
        setErr(msg);
        notify(msg, "error");
      })
      .finally(() => setBusy(false));
  };

  return (
    <div className="cnt-editor cnt-ed-image">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => change(withTitle(draft, v), { coalesceKey: "title" })}
      />
      <div className="cnt-media-box">
        <img
          className="cnt-img"
          src={draft.src || block.src}
          alt={draft.caption ?? ""}
          data-testid="content-image-preview"
        />
      </div>
      <div className="cnt-btn-row">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="sr-only"
          tabIndex={-1}
          data-testid="content-image-input"
          onChange={(e) => {
            const f = e.target.files && e.target.files[0] ? e.target.files[0] : null;
            pick(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-image-pick"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Icon name="image" size={14} />
          <span>{busy ? C.reading : C.replaceImage}</span>
        </button>
      </div>
      <label className="cnt-field">
        <span className="cnt-label">{C.caption}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-caption"
          value={draft.caption ?? ""}
          maxLength={MAX_CONTENT_CAPTION}
          placeholder={C.captionPlaceholder}
          spellCheck={false}
          onChange={(e) => change({ ...draft, caption: e.target.value }, { coalesceKey: "caption" })}
        />
      </label>
      <span className="cnt-hint">{C.imageHint}</span>
      {err ? (
        <span className="cnt-hint is-error" role="status">
          {err}
        </span>
      ) : null}
    </div>
  );
}

/* ================================================================== */
/* Enlace                                                              */
/* ================================================================== */

export function LinkEditor({ block, update }: EditorProps<LinkBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const openDialog = useApp((s) => s.openDialog);
  const { draft, change, reset } = useBlockDraft(block, update);
  const urlOk = isValidLinkUrl(draft.url ?? "");
  const typed = (draft.url ?? "").trim();

  const apply = (patch: Partial<LinkBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as LinkBlock;
    change(next, { valid: isValidLinkUrl(next.url ?? ""), coalesceKey: key });
  };

  return (
    <div className="cnt-editor cnt-ed-link">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => change(withTitle(draft, v), { coalesceKey: "title" })}
      />
      <div className="cnt-field">
        <label className="cnt-label" htmlFor={`cnt-link-url-${block.id}`}>
          {C.url}
        </label>
        <div className="cnt-row">
          <input
            id={`cnt-link-url-${block.id}`}
            type="url"
            className={`field-input cnt-input${urlOk ? "" : typed ? " is-invalid" : ""}`}
            data-testid="content-link-url"
            inputMode="url"
            spellCheck={false}
            autoComplete="off"
            placeholder={C.urlPlaceholder}
            value={draft.url ?? ""}
            aria-invalid={!urlOk}
            onChange={(e) => apply({ url: e.target.value }, "url")}
            onBlur={() => {
              if (!urlOk) reset();
            }}
          />
          <button
            type="button"
            className="btn btn-sm"
            data-testid="content-open-link"
            disabled={!isValidLinkUrl(block.url)}
            title={`${C.openLink}: ${block.url}`}
            onClick={() => openDialog({ kind: "link", href: block.url, title: draft.title || urlHost(block.url) })}
          >
            <Icon name="external" size={14} />
            <span>{C.open}</span>
          </button>
        </div>
        {urlOk ? (
          <span className="cnt-hint cnt-host" data-testid="content-link-host">
            {urlHost(draft.url)}
          </span>
        ) : (
          <span className="cnt-hint is-error" role="status" data-testid="content-link-error">
            {typed ? C.invalidLinkUrl : C.linkUrlRequired}
          </span>
        )}
      </div>
      <label className="cnt-field">
        <span className="cnt-label">{C.linkDesc}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-link-desc"
          value={draft.description ?? ""}
          maxLength={MAX_CONTENT_LINK_DESC}
          placeholder={C.linkDescPlaceholder}
          onChange={(e) => apply({ description: e.target.value }, "desc")}
        />
      </label>
    </div>
  );
}

/* ================================================================== */
/* Archivo                                                             */
/* ================================================================== */

export function FileEditor({ block, update }: EditorProps<FileBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const lang = useApp((s) => s.lang);
  const notify = useApp((s) => s.notify);
  const { draft, change, reset } = useBlockDraft(block, update);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const nameOk = (v: string): boolean => v.replace(/[\u0000-\u001f\u007f]+/g, "").trim() !== "";

  const apply = (patch: Partial<FileBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as FileBlock;
    change(next, { valid: nameOk(next.name ?? ""), coalesceKey: key });
  };

  const pick = (file: File | null): void => {
    if (!file) return;
    setBusy(true);
    void readFileAsDataUrl(file)
      .then((dataUrl) => {
        if (!isValidFileData(dataUrl)) {
          const tooBig = dataUrl.length > 4_000_000;
          const msg = tooBig ? C.fileTooBig : C.fileUnsafe;
          notify(msg, "error");
          /* Sin adjunto válido: se conserva el nombre del archivo como referencia. */
          apply({ name: file.name.slice(0, MAX_FILE_NAME) }, "file");
          return;
        }
        apply(
          {
            name: file.name.slice(0, MAX_FILE_NAME),
            kind: file.type || "file",
            dataUrl,
            size: file.size,
          },
          "file",
        );
      })
      .catch(() => notify(C.readFailed, "error"))
      .finally(() => setBusy(false));
  };

  return (
    <div className="cnt-editor cnt-ed-file">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => change(withTitle(draft, v), { coalesceKey: "title" })}
      />
      <div className="cnt-file-box" data-testid="content-file-box">
        <span className="cnt-file-ic" aria-hidden="true">
          <Icon name="paperclip" size={16} />
        </span>
        <span className="cnt-file-meta">
          <span className="cnt-file-name">{draft.name?.trim() || C.types.file}</span>
          <span className="cnt-file-sub">
            {block.dataUrl
              ? `${block.kind && block.kind !== "file" ? `${block.kind} · ` : ""}${formatAttachmentSize(block.size ?? 0, lang)}`
              : C.noData}
          </span>
        </span>
        {block.dataUrl ? (
          <button
            type="button"
            className="btn btn-sm"
            data-testid="content-file-download"
            onClick={() => downloadDataUrl(block.dataUrl ?? "", block.name)}
          >
            <Icon name="download" size={14} />
            <span>{C.download}</span>
          </button>
        ) : null}
      </div>
      <div className="cnt-btn-row">
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          tabIndex={-1}
          data-testid="content-file-input"
          onChange={(e) => {
            const f = e.target.files && e.target.files[0] ? e.target.files[0] : null;
            pick(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-file-pick"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Icon name="paperclip" size={14} />
          <span>{busy ? C.reading : C.uploadFile}</span>
        </button>
        {block.dataUrl ? (
          <button
            type="button"
            className="btn btn-sm"
            data-testid="content-file-clear"
            onClick={() => apply({ dataUrl: undefined, size: undefined }, "file")}
          >
            <Icon name="close" size={13} />
            <span>{C.remove}</span>
          </button>
        ) : null}
      </div>
      <div className="cnt-grid-2">
        <label className="cnt-field">
          <span className="cnt-label">{C.fileName}</span>
          <input
            type="text"
            className={`field-input cnt-input${nameOk(draft.name ?? "") ? "" : " is-invalid"}`}
            data-testid="content-file-name"
            value={draft.name ?? ""}
            maxLength={MAX_FILE_NAME}
            placeholder={C.fileNamePlaceholder}
            spellCheck={false}
            onChange={(e) => apply({ name: e.target.value }, "name")}
            onBlur={() => {
              if (!nameOk(draft.name ?? "")) reset();
            }}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.fileKind}</span>
          <input
            type="text"
            className="field-input cnt-input"
            data-testid="content-file-kind"
            value={draft.kind ?? ""}
            maxLength={120}
            placeholder="application/pdf"
            spellCheck={false}
            onChange={(e) => apply({ kind: e.target.value }, "kind")}
          />
        </label>
      </div>
      {!nameOk(draft.name ?? "") ? (
        <span className="cnt-hint is-error" role="status">
          {C.required}
        </span>
      ) : null}
      <label className="cnt-field">
        <span className="cnt-label">{C.fileNote}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-file-note"
          value={draft.note ?? ""}
          maxLength={MAX_CONTENT_NOTE}
          placeholder={C.fileNotePlaceholder}
          onChange={(e) => apply({ note: e.target.value }, "note")}
        />
      </label>
    </div>
  );
}

/* ================================================================== */
/* Checklist                                                           */
/* ================================================================== */

export function ChecklistEditor({ block, update }: EditorProps<ChecklistBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change } = useBlockDraft(block, update);
  const items = draft.items ?? [];
  const live = items.filter((i) => i.text.trim() !== "");
  const done = live.filter((i) => i.done).length;
  const pct = live.length > 0 ? Math.round((done / live.length) * 100) : 0;

  const applyItems = (nextItems: ChecklistItem[], key?: string): void => {
    change({ ...draft, items: nextItems }, { coalesceKey: key });
  };

  const setItem = (idx: number, patch: Partial<ChecklistItem>, key?: string): void => {
    applyItems(
      items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
      key,
    );
  };

  const addItem = (): void => {
    const id = nextItemId([...block.items, ...items]);
    applyItems([...items, { id, text: "", done: false }]);
  };

  const removeItem = (idx: number): void => {
    applyItems(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="cnt-editor cnt-ed-checklist">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => change(withTitle(draft, v), { coalesceKey: "title" })}
      />
      <div className="cnt-progress-row" data-testid="content-checklist-progress">
        <div className="cnt-progress" aria-hidden="true">
          <span className="cnt-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="cnt-progress-label">
          {pct}% · {C.doneOf.replace("{done}", String(done)).replace("{total}", String(live.length))}
        </span>
      </div>
      {items.length === 0 ? (
        <button type="button" className="btn btn-sm cnt-dashed" data-testid="content-item-add-empty" onClick={addItem}>
          <Icon name="plus" size={14} />
          <span>{C.emptyChecklist}</span>
        </button>
      ) : (
        <ul className="cnt-items">
          {items.map((it, idx) => (
            <li key={it.id} className={`cnt-item${it.done ? " is-done" : ""}`} data-testid="content-checklist-item">
              <input
                type="checkbox"
                className="cnt-check"
                data-testid="content-item-check"
                checked={it.done === true}
                aria-label={it.text || C.itemPlaceholder}
                onChange={(e) => setItem(idx, { done: e.target.checked }, `item:${it.id}:done`)}
              />
              <input
                type="text"
                className="field-input cnt-input cnt-item-text"
                data-testid="content-item-text"
                value={it.text}
                maxLength={MAX_CHECKLIST_TEXT}
                placeholder={C.itemPlaceholder}
                onChange={(e) => setItem(idx, { text: e.target.value }, `item:${it.id}:text`)}
              />
              <button
                type="button"
                className="cnt-iconbtn"
                data-testid="content-item-remove"
                aria-label={C.removeItem}
                title={C.removeItem}
                onClick={() => removeItem(idx)}
              >
                <Icon name="close" size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="cnt-btn-row">
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-item-add"
          disabled={items.length >= MAX_CHECKLIST_ITEMS}
          onClick={addItem}
        >
          <Icon name="plus" size={14} />
          <span>{C.addItem}</span>
        </button>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Tabla                                                               */
/* ================================================================== */

/** Número de celda (acepta coma decimal o miles) o null si no es numérica. */
function numericCell(raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  if (!/^[-+]?[\d.,\s]+$/.test(t)) return null;
  let s = t.replace(/\s+/g, "");
  if (s.includes(",") && s.includes(".")) s = s.replace(/,/g, "");
  else if (s.includes(",")) s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function formatNum(n: number): string {
  const r = Math.round(n * 1e6) / 1e6;
  return String(r);
}

export function TableEditor({ block, update }: EditorProps<TableBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change, reset } = useBlockDraft(block, update);
  const columns = draft.columns ?? [];
  const rows = draft.rows ?? [];
  const columnsValid = columns.some((c) => c.trim() !== "");

  const apply = (patch: Partial<TableBlock>, key?: string, validOverride?: boolean): void => {
    const next = { ...draft, ...patch } as TableBlock;
    const valid = validOverride !== undefined ? validOverride : next.columns.some((c) => c.trim() !== "");
    change(next, { valid, coalesceKey: key });
  };

  const setColumn = (c: number, v: string): void => {
    const nextCols = columns.map((x, i) => (i === c ? v : x));
    apply({ columns: nextCols }, `col:${c}`);
  };

  const setCell = (r: number, c: number, v: string): void => {
    const nextRows = rows.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? v : cell)) : row));
    apply({ rows: nextRows }, `cell:${r}:${c}`);
  };

  const addColumn = (): void => {
    if (columns.length >= MAX_TABLE_COLUMNS) return;
    const nextCols = [...columns, ""];
    const nextRows = rows.map((row) => [...row, ""]);
    apply({ columns: nextCols, rows: nextRows });
  };

  const removeColumn = (c: number): void => {
    if (columns.length <= 1) return;
    const nextCols = columns.filter((_, i) => i !== c);
    const nextRows = rows.map((row) => row.filter((_, i) => i !== c));
    apply({ columns: nextCols, rows: nextRows });
  };

  const addRow = (): void => {
    if (rows.length >= MAX_TABLE_ROWS) return;
    apply({ rows: [...rows, columns.map(() => "")] });
  };

  const removeRow = (r: number): void => {
    apply({ rows: rows.filter((_, ri) => ri !== r) });
  };

  const totals = draft.totals === true;
  const colTotals = columns.map((_, c) => {
    let sum = 0;
    let any = false;
    for (const row of rows) {
      const n = numericCell(String(row[c] ?? ""));
      if (n !== null) {
        sum += n;
        any = true;
      }
    }
    return any ? formatNum(sum) : "";
  });

  return (
    <div className="cnt-editor cnt-ed-table">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => change(withTitle(draft, v), { coalesceKey: "title" })}
      />
      <div className="cnt-table-wrap" data-testid="content-table-wrap">
        <table className="cnt-table">
          <thead>
            <tr>
              {columns.map((col, c) => (
                <th key={c}>
                  <div className="cnt-th">
                    <input
                      type="text"
                      className={`field-input cnt-input cnt-cell-input${columnsValid ? "" : " is-invalid"}`}
                      data-testid={`content-col-${c}`}
                      data-col={c}
                      value={col}
                      maxLength={MAX_TABLE_CELL}
                      aria-label={C.colName.replace("{n}", String(c + 1))}
                      placeholder={C.colName.replace("{n}", String(c + 1))}
                      onChange={(e) => setColumn(c, e.target.value)}
                      onBlur={() => {
                        if (!draft.columns.some((x) => x.trim() !== "")) reset();
                      }}
                    />
                    <button
                      type="button"
                      className="cnt-iconbtn"
                      data-testid="content-table-remove-col"
                      data-col={c}
                      aria-label={C.removeColumn}
                      title={C.removeColumn}
                      disabled={columns.length <= 1}
                      onClick={() => removeColumn(c)}
                    >
                      <Icon name="close" size={12} />
                    </button>
                  </div>
                </th>
              ))}
              <th className="cnt-th-tools" aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {columns.map((_, c) => (
                  <td key={c}>
                    <input
                      type="text"
                      className="field-input cnt-input cnt-cell-input"
                      data-testid={`content-cell-${r}-${c}`}
                      data-row={r}
                      data-col={c}
                      value={row[c] ?? ""}
                      maxLength={MAX_TABLE_CELL}
                      aria-label={`${C.colName.replace("{n}", String(c + 1))} · ${r + 1}`}
                      onChange={(e) => setCell(r, c, e.target.value)}
                    />
                  </td>
                ))}
                <td className="cnt-td-tools">
                  <button
                    type="button"
                    className="cnt-iconbtn"
                    data-testid="content-table-remove-row"
                    data-row={r}
                    aria-label={C.removeRow}
                    title={C.removeRow}
                    onClick={() => removeRow(r)}
                  >
                    <Icon name="close" size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {totals && rows.length > 0 ? (
            <tfoot>
              <tr>
                {columns.map((_, c) => (
                  <td key={c} className="cnt-total-cell" data-testid={`content-table-total-${c}`}>
                    {colTotals[c] ?? ""}
                  </td>
                ))}
                <td className="cnt-td-tools" />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {!columnsValid ? (
        <span className="cnt-hint is-error" role="status">
          {C.columnRequired}
        </span>
      ) : null}
      <div className="cnt-btn-row">
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-table-add-col"
          disabled={columns.length >= MAX_TABLE_COLUMNS}
          onClick={addColumn}
        >
          <Icon name="plus" size={14} />
          <span>{C.addColumn}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-table-add-row"
          disabled={rows.length >= MAX_TABLE_ROWS}
          onClick={addRow}
        >
          <Icon name="plus" size={14} />
          <span>{C.addRow}</span>
        </button>
        <label className="cnt-switch" title={C.totalsHint}>
          <input
            type="checkbox"
            data-testid="content-table-totals"
            checked={totals}
            onChange={(e) => apply({ totals: e.target.checked ? true : undefined })}
          />
          <span>{C.totals}</span>
        </label>
      </div>
    </div>
  );
}
