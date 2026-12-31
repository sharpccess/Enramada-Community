/**
 * Tropikal Enramada — HOST del catálogo fotográfico (diálogos + lightbox +
 * inputs ocultos). Se monta una sola vez en `App`; todo su estado vive en
 * `photoCatalogActions` (`usePhotoCatalogUi`), por lo que los disparadores
 * (drop de App/Stage, botón de la cinta) no necesitan props.
 */
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PHOTO_CATALOG_MAX_PHOTOS } from "../../core/photoCatalog";
import { useApp } from "../store";
import { pcT } from "../photoCatalogStrings";
import {
  registerPhotoCatalogInput,
  handlePhotoCatalogInputChange,
  clickPhotoCatalogInput,
  closePhotoCatalogUi,
  choosePhotoCatalogCreate,
  choosePhotoCatalogAddCurrent,
  cancelPhotoCatalogChoice,
  setPhotoCatalogName,
  setPhotoCatalogAck,
  confirmPhotoCatalog,
  closePhotoLightbox,
  usePhotoCatalogUi,
  type PhotoCatalogInvalidReason,
} from "../photoCatalogActions";
import "../photo-catalog.css";

function reasonText(lang: string, reason: PhotoCatalogInvalidReason): string {
  switch (reason) {
    case "not_image":
      return pcT(lang, "reasonNotEmpty");
    case "unsupported_image":
      return pcT(lang, "reasonUnsupported");
    case "decode":
      return pcT(lang, "reasonDecode");
    case "too_large":
      return pcT(lang, "reasonTooLarge");
    case "unreadable":
    default:
      return pcT(lang, "reasonUnreadable");
  }
}

function useEscape(active: boolean, onClose: () => void): void {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active, onClose]);
}

function PcModal({
  testId,
  title,
  kicker,
  onClose,
  children,
  footer,
  wide,
}: {
  testId: string;
  title: string;
  kicker?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}): JSX.Element {
  const lang = useApp((s) => s.lang);
  const ref = useRef<HTMLDivElement | null>(null);
  useEscape(true, onClose);
  useEffect(() => {
    if (ref.current && !ref.current.contains(document.activeElement)) {
      try {
        ref.current.focus();
      } catch {
        // sin foco
      }
    }
  }, []);
  return createPortal(
    <div
      className="pc-overlay"
      data-testid={`${testId}-overlay`}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className={`pc-dialog${wide ? " is-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
        tabIndex={-1}
      >
        <div className="pc-head">
          <div className="pc-head-main">
            {kicker ? <span className="pc-kicker">{kicker}</span> : null}
            <h2 className="pc-title">{title}</h2>
          </div>
          <button
            type="button"
            className="pc-x"
            data-testid={`${testId}-close-x`}
            aria-label={pcT(lang, "close")}
            title={pcT(lang, "close")}
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="pc-body">{children}</div>
        {footer ? <div className="pc-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

function InvalidList({ invalid, lang }: { invalid: ReadonlyArray<{ name: string; reason: PhotoCatalogInvalidReason }>; lang: string }): JSX.Element | null {
  if (invalid.length === 0) return null;
  const MAX_SHOWN = 80;
  const shown = invalid.slice(0, MAX_SHOWN);
  const rest = invalid.length - shown.length;
  return (
    <section className="pc-invalid" data-testid="photo-catalog-failed" aria-live="polite">
      <h3 className="pc-subtitle">{pcT(lang, "failedTitle", { n: invalid.length })}</h3>
      <ul className="pc-invalid-list">
        {shown.map((it, i) => (
          <li key={`${it.name}:${it.reason}:${i}`} data-testid="photo-catalog-failed-item" data-name={it.name} data-reason={it.reason}>
            <span className="pc-invalid-name">{it.name}</span>
            <span className="pc-invalid-sep"> — </span>
            <span className="pc-invalid-reason">{reasonText(lang, it.reason)}</span>
          </li>
        ))}
      </ul>
      {rest > 0 ? <p className="pc-more" data-testid="photo-catalog-failed-more">{pcT(lang, "failedMore", { n: rest })}</p> : null}
    </section>
  );
}

function Lightbox(): JSX.Element | null {
  const lb = usePhotoCatalogUi((s) => s.lightbox);
  const lang = useApp((s) => s.lang);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const prevFocus = useRef<HTMLElement | null>(null);
  const close = useCallback(() => closePhotoLightbox(), []);
  useEscape(!!lb, close);
  useEffect(() => {
    if (!lb) return undefined;
    prevFocus.current = (document.activeElement as HTMLElement | null) ?? null;
    try {
      closeRef.current?.focus();
    } catch {
      // sin foco
    }
    return () => {
      try {
        prevFocus.current?.focus?.();
      } catch {
        // sin foco
      }
    };
  }, [lb]);
  if (!lb) return null;
  const label = lb.title || pcT(lang, "lightboxLabel");
  return createPortal(
    <div
      className="pc-lightbox"
      data-testid="photo-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement | null)?.classList?.contains("pc-lightbox-stage")) close();
      }}
    >
      <div className="pc-lightbox-stage">
        <figure className="pc-lightbox-figure">
          <img className="pc-lightbox-img" data-testid="photo-lightbox-img" src={lb.src} alt={label} draggable={false} />
        </figure>
      </div>
      <div className="pc-lightbox-bar">
        <span className="pc-lightbox-cap" data-testid="photo-lightbox-caption">{label}</span>
        <button
          ref={closeRef}
          type="button"
          className="pc-lightbox-close"
          data-testid="photo-lightbox-close"
          aria-label={pcT(lang, "lightboxClose")}
          title={pcT(lang, "lightboxClose")}
          onClick={close}
        >
          ×
        </button>
      </div>
    </div>,
    document.body,
  );
}

export function PhotoCatalogHost(): JSX.Element {
  const lang = useApp((s) => s.lang);
  const phase = usePhotoCatalogUi((s) => s.phase);
  const choice = usePhotoCatalogUi((s) => s.choice);
  const catalog = usePhotoCatalogUi((s) => s.catalog);

  const handleFilesChange = (kind: "files" | "folder", input: HTMLInputElement | null): void => {
    if (!input) return;
    const list = input.files ? Array.from(input.files) : [];
    input.value = "";
    if (list.length > 0) handlePhotoCatalogInputChange(kind, list);
  };

  /* ------------------------------------------------------------------ */
  /* Diálogo de origen (botón «Catálogo de fotos» de la cinta)           */
  /* ------------------------------------------------------------------ */
  if (phase === "source") {
    return (
      <>
        <NativeInputs onFilesChange={handleFilesChange} />
        <PcModal
          testId="photo-catalog-source"
          title={pcT(lang, "sourceTitle")}
          kicker={pcT(lang, "kicker")}
          onClose={closePhotoCatalogUi}
          footer={
            <button type="button" className="pc-btn" data-testid="photo-catalog-source-cancel" onClick={closePhotoCatalogUi}>
              {pcT(lang, "cancel")}
            </button>
          }
        >
          <p className="pc-text">{pcT(lang, "sourceHint")}</p>
          <div className="pc-source-actions" role="group" aria-label={pcT(lang, "sourcePickLabel")}>
            <button
              type="button"
              className="pc-btn is-primary"
              data-testid="photo-catalog-pick-files"
              onClick={() => clickPhotoCatalogInput("files")}
            >
              {pcT(lang, "pickFiles")}
            </button>
            <button
              type="button"
              className="pc-btn is-primary"
              data-testid="photo-catalog-pick-folder"
              onClick={() => clickPhotoCatalogInput("folder")}
            >
              {pcT(lang, "pickFolder")}
            </button>
          </div>
        </PcModal>
      </>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Elección tras drop: catálogo vs añadir al mapa actual               */
  /* ------------------------------------------------------------------ */
  if (phase === "choice" && choice) {
    const n = choice.files.length;
    return (
      <>
        <NativeInputs onFilesChange={handleFilesChange} />
        <PcModal
          testId="photo-catalog-choice"
          title={pcT(lang, "choiceTitle")}
          kicker={pcT(lang, "kicker")}
          onClose={cancelPhotoCatalogChoice}
          footer={
            <button type="button" className="pc-btn" data-testid="photo-catalog-choice-cancel" onClick={cancelPhotoCatalogChoice}>
              {pcT(lang, "cancel")}
            </button>
          }
        >
          <p className="pc-text" data-testid="photo-catalog-choice-hint">
            {pcT(lang, "choiceHint", { n })}
          </p>
          {choice.folderName ? (
            <p className="pc-meta" data-testid="photo-catalog-choice-folder">
              {pcT(lang, "choiceFolder", { name: choice.folderName })}
            </p>
          ) : null}
          {choice.invalid.length > 0 ? (
            <p className="pc-meta is-warn" data-testid="photo-catalog-choice-invalid">
              {pcT(lang, "choiceInvalid", { n: choice.invalid.length })}
            </p>
          ) : null}
          <div className="pc-choice-actions">
            <button
              type="button"
              className="pc-btn is-primary is-big"
              data-testid="photo-catalog-choice-create"
              onClick={choosePhotoCatalogCreate}
            >
              {pcT(lang, "choiceCreate")}
            </button>
            <button
              type="button"
              className="pc-btn is-big"
              data-testid="photo-catalog-choice-add"
              onClick={choosePhotoCatalogAddCurrent}
            >
              {pcT(lang, "choiceAdd")}
            </button>
          </div>
        </PcModal>
      </>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Diálogo del catálogo                                                */
  /* ------------------------------------------------------------------ */
  if (phase === "catalog" && catalog) {
    const total = catalog.photos.length;
    const ready = catalog.status === "ready" && !catalog.error && total > 0;
    /* Peso: 1 decimal en MB normal; 2 decimales si es muy ligero (evita «0.0 MB»). */
    const mb = catalog.weight.mb >= 0.1 ? catalog.weight.mb.toFixed(1) : catalog.weight.mb.toFixed(2);
    const warnLocked = catalog.warning && !catalog.ack;
    const hasExif = catalog.photos.some((p) => typeof p.ts === "number");
    const orderLabel = pcT(lang, hasExif ? "orderExif" : "orderName");
    const progressPct = catalog.progress.total > 0 ? Math.round((catalog.progress.done / catalog.progress.total) * 100) : 0;

    return (
      <>
        <NativeInputs onFilesChange={handleFilesChange} />
        {catalog.status === "error" ? (
          <PcModal
            testId="photo-catalog-dialog"
            title={pcT(lang, "dialogTitle")}
            kicker={pcT(lang, "kicker")}
            onClose={closePhotoCatalogUi}
            footer={
              <button type="button" className="pc-btn is-primary" data-testid="photo-catalog-cancel" onClick={closePhotoCatalogUi}>
                {pcT(lang, "close")}
              </button>
            }
          >
            <p className="pc-error" role="alert" data-testid="photo-catalog-error">
              {catalog.error === "too_many"
                ? pcT(lang, "tooMany", { max: PHOTO_CATALOG_MAX_PHOTOS, n: catalog.errorCount })
                : pcT(lang, "noValid")}
            </p>
            <InvalidList invalid={catalog.invalid} lang={lang} />
          </PcModal>
        ) : (
          <PcModal
            testId="photo-catalog-dialog"
            title={pcT(lang, "dialogTitle")}
            kicker={pcT(lang, "kicker")}
            onClose={closePhotoCatalogUi}
            wide
            footer={
              <>
                <button type="button" className="pc-btn" data-testid="photo-catalog-cancel" onClick={closePhotoCatalogUi}>
                  {pcT(lang, "cancel")}
                </button>
                <button
                  type="button"
                  className="pc-btn is-primary"
                  data-testid="photo-catalog-confirm"
                  disabled={!ready || warnLocked}
                  onClick={() => {
                    confirmPhotoCatalog();
                  }}
                >
                  {pcT(lang, "confirm")}
                </button>
              </>
            }
          >
            <label className="pc-field" htmlFor="pc-name-input">
              <span className="pc-field-label">{pcT(lang, "nameLabel")}</span>
              <input
                id="pc-name-input"
                className="pc-input"
                data-testid="photo-catalog-name"
                type="text"
                maxLength={160}
                autoComplete="off"
                spellCheck={false}
                value={catalog.name}
                onChange={(e) => setPhotoCatalogName(e.target.value)}
                autoFocus
              />
            </label>

            {catalog.status === "preparing" ? (
              <div className="pc-busy" data-testid="photo-catalog-preparing" role="status" aria-live="polite">
                <div className="pc-busy-row">
                  <span className="pc-spinner" aria-hidden="true" />
                  <span className="pc-busy-text">{pcT(lang, "preparing")}</span>
                  <span className="pc-busy-count" data-testid="photo-catalog-progress">
                    {pcT(lang, "progress", { done: catalog.progress.done, total: catalog.progress.total })}
                  </span>
                </div>
                <div className="pc-bar" aria-hidden="true">
                  <span style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            ) : null}

            {ready ? (
              <>
                <div className="pc-stats">
                  <span className="pc-stat" data-testid="photo-catalog-count">
                    {total === 1 ? pcT(lang, "countOne") : pcT(lang, "count", { n: total })}
                  </span>
                  <span className="pc-stat" data-testid="photo-catalog-weight">
                    {pcT(lang, "weight", { mb })}
                  </span>
                </div>
                <p className="pc-meta" data-testid="photo-catalog-order">
                  {pcT(lang, "orderHint", { order: orderLabel })}
                </p>
                {catalog.warning ? (
                  <div className="pc-warning" data-testid="photo-catalog-warning" role="alert">
                    <p className="pc-warning-text">{pcT(lang, "warning", { mb })}</p>
                    <label className="pc-ack" htmlFor="pc-warn-ack">
                      <input
                        id="pc-warn-ack"
                        type="checkbox"
                        data-testid="photo-catalog-warn-ack"
                        checked={catalog.ack}
                        onChange={(e) => setPhotoCatalogAck(e.currentTarget.checked)}
                      />
                      <span>{pcT(lang, "warnAck")}</span>
                    </label>
                  </div>
                ) : null}
                <InvalidList invalid={catalog.invalid} lang={lang} />
              </>
            ) : null}
          </PcModal>
        )}
      </>
    );
  }

  return (
    <>
      <NativeInputs onFilesChange={handleFilesChange} />
      <Lightbox />
    </>
  );
}

function NativeInputs({
  onFilesChange,
}: {
  onFilesChange: (kind: "files" | "folder", input: HTMLInputElement | null) => void;
}): JSX.Element {
  const filesRef = useRef<HTMLInputElement | null>(null);
  const folderRef = useRef<HTMLInputElement | null>(null);
  const setFolderRef = useCallback((el: HTMLInputElement | null) => {
    folderRef.current = el;
    if (el) {
      try {
        el.setAttribute("webkitdirectory", "");
        el.setAttribute("directory", "");
      } catch {
        // atributo no soportado
      }
    }
    registerPhotoCatalogInput("folder", el);
  }, []);
  const setFilesRef = useCallback((el: HTMLInputElement | null) => {
    filesRef.current = el;
    registerPhotoCatalogInput("files", el);
  }, []);
  return (
    <div className="pc-inputs" aria-hidden="true">
      <input
        ref={setFilesRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="pc-file-input"
        data-testid="photo-catalog-input-files"
        tabIndex={-1}
        onChange={(e) => onFilesChange("files", e.currentTarget)}
      />
      <input
        ref={setFolderRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="pc-file-input"
        data-testid="photo-catalog-input-folder"
        tabIndex={-1}
        onChange={(e) => onFilesChange("folder", e.currentTarget)}
      />
    </div>
  );
}

export default PhotoCatalogHost;
