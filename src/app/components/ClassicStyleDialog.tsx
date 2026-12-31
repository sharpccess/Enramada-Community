import { useEffect, useRef, useState } from "react";import { createPortal } from "react-dom";import { tf } from "../../strings";import { useApp, useStrings } from "../store";import { Icon } from "./Icon";

export interface ClassicStyleDialogProps {
  onClose: () => void;
}

type ClassicLayout = "radial" | "both";

export function ClassicStyleDialog(props: ClassicStyleDialogProps): JSX.Element | null {
  if (typeof document === "undefined") return null;
  return createPortal(<ClassicPanel {...props} />, document.body);
}

function ClassicPanel({ onClose }: ClassicStyleDialogProps): JSX.Element {
  const S = useStrings();
  const t = S.classicStyle;
  const applyClassicStyle = useApp((s) => s.applyClassicStyle);
  const [layout, setLayout] = useState<ClassicLayout>("radial");
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /** Distingue un clic real en el velo de un arrastre que acaba fuera. */
  const overlayDown = useRef(false);

  /* Esc cierra aunque el foco esté en cualquier control; corta la propagación
   * en captura para que los atajos globales de la app no se enteren. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      closeRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  const layoutName = layout === "both" ? t.layoutBoth : t.layoutRadial;
  const confirm = (): void => {
    applyClassicStyle(layout);
    closeRef.current();
  };

  return (
    <div
      className="effect-gallery-overlay bz-classic-overlay"
      data-testid="classic-style-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      onPointerDown={(e) => {
        overlayDown.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (overlayDown.current && e.target === e.currentTarget) closeRef.current();
        overlayDown.current = false;
      }}
    >
      <div className="effect-gallery-panel bz-classic-panel" ref={panelRef} tabIndex={-1}>
        <header className="effect-gallery-head">
          <div className="effect-gallery-heading">
            <span className="effect-gallery-kicker">
              <Icon name="sparkles" size={14} />
              <span>{t.kicker}</span>
            </span>
            <h2 className="effect-gallery-title">
              <span className="effect-gallery-title-main">{t.title}</span>
            </h2>
            <p className="effect-gallery-sub">{t.subtitle}</p>
          </div>
          <div className="effect-gallery-tools">
            <button
              type="button"
              className="icon-btn effect-gallery-close"
              data-testid="classic-style-close"
              aria-label={t.close}
              title={t.close}
              onClick={() => closeRef.current()}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </header>

        <div className="bz-classic-body">
          <ul className="bz-classic-list">
            <li>
              <span className="bz-classic-dots" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>{t.pointColors}</span>
            </li>
            <li>
              <Icon name="palette" size={15} />
              <span>{t.pointCascade}</span>
            </li>
            <li>
              <Icon name="task" size={15} />
              <span>{t.pointKeywords}</span>
            </li>
            <li>
              <Icon name="layout" size={15} />
              <span>{tf(t.pointLayout, { layout: layoutName })}</span>
            </li>
          </ul>

          <div className="bz-classic-layout" role="group" aria-label={t.layoutLabel}>
            <span className="field-label">{t.layoutLabel}</span>
            <div className="bz-classic-layout-opts">
              <button
                type="button"
                className={`bz-classic-layout-opt${layout === "radial" ? " is-on" : ""}`}
                data-testid="classic-style-layout-radial"
                aria-pressed={layout === "radial"}
                onClick={() => setLayout("radial")}
              >
                <Icon name="theme" size={14} />
                <span>{t.layoutRadial}</span>
              </button>
              <button
                type="button"
                className={`bz-classic-layout-opt${layout === "both" ? " is-on" : ""}`}
                data-testid="classic-style-layout-both"
                aria-pressed={layout === "both"}
                onClick={() => setLayout("both")}
              >
                <Icon name="layout" size={14} />
                <span>{t.layoutBoth}</span>
              </button>
            </div>
            <p className="field-hint">{t.layoutHint}</p>
          </div>
        </div>

        <footer className="bz-classic-foot">
          <button
            type="button"
            className="bz-classic-btn"
            data-testid="classic-style-cancel"
            onClick={() => closeRef.current()}
          >
            {t.cancel}
          </button>
          <button
            type="button"
            className="bz-classic-btn bz-classic-confirm"
            data-testid="classic-style-confirm"
            onClick={confirm}
          >
            <Icon name="sparkles" size={15} />
            <span>{t.confirm}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
