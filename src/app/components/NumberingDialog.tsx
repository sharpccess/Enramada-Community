import { useEffect, useMemo, useRef, useState } from "react";import { createPortal } from "react-dom";import { ENRAMADA_NUMBERING_DEFAULT_CONFIG, ENRAMADA_NUMBERING_FORMATS, ENRAMADA_NUMBERING_MAX_LEVEL, ENRAMADA_NUMBERING_MIN_LEVEL, ENRAMADA_NUMBERING_MIXED_LEVELS, ENRAMADA_NUMBERING_STYLES, cleanEnramadaNumberingConfig, enramadaNumberSample, enramadaNumbering, enramadaNumberingConfigOf, isEnramadaNumberStyle, type EnramadaMap, type EnramadaNumberStyle, type EnramadaNumberingConfig, type EnramadaNumberingFormat } from "../../core/model";import { numberChipColors } from "../../core/numberChip";import { enramadaThemeOf } from "../../core/render";import { tf } from "../../strings";import { useActiveTab, useApp, useStrings } from "../store";import { Icon } from "./Icon";
import "../numbering.css";

const LEVEL_MIN = ENRAMADA_NUMBERING_MIN_LEVEL;
const LEVEL_MAX = ENRAMADA_NUMBERING_MAX_LEVEL;

function clampLevel(n: number): number {
  if (!Number.isFinite(n)) return ENRAMADA_NUMBERING_DEFAULT_CONFIG.maxLevel;
  return Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(n)));
}

/** Árbol de ejemplo de la vista previa (hasta nivel 8 para ver el corte). */
const SAMPLE_TREE: ReadonlyArray<{
  id: string;
  parentId: string | null;
  key:
    | "sampleRoot"
    | "sampleA"
    | "sampleA1"
    | "sampleA11"
    | "sampleA12"
    | "sampleA2"
    | "sampleB"
    | "sampleB1"
    | "sampleB2"
    | "sampleB21"
    | "sampleC4"
    | "sampleC5"
    | "sampleC6"
    | "sampleC7"
    | "sampleC8";
  depth: number;
}> = [
  { id: "root", parentId: null, key: "sampleRoot", depth: 0 },
  { id: "a", parentId: "root", key: "sampleA", depth: 1 },
  { id: "a1", parentId: "a", key: "sampleA1", depth: 2 },
  { id: "a11", parentId: "a1", key: "sampleA11", depth: 3 },
  { id: "a12", parentId: "a1", key: "sampleA12", depth: 3 },
  { id: "a2", parentId: "a", key: "sampleA2", depth: 2 },
  { id: "b", parentId: "root", key: "sampleB", depth: 1 },
  { id: "b1", parentId: "b", key: "sampleB1", depth: 2 },
  { id: "b2", parentId: "b", key: "sampleB2", depth: 2 },
  { id: "b21", parentId: "b2", key: "sampleB21", depth: 3 },
  { id: "c4", parentId: "b21", key: "sampleC4", depth: 4 },
  { id: "c5", parentId: "c4", key: "sampleC5", depth: 5 },
  { id: "c6", parentId: "c5", key: "sampleC6", depth: 6 },
  { id: "c7", parentId: "c6", key: "sampleC7", depth: 7 },
  { id: "c8", parentId: "c7", key: "sampleC8", depth: 8 },
];

const STYLE_GLYPH: Record<EnramadaNumberStyle, string> = { arabic: "1", roman: "I", alpha: "A" };

/** Monta el formulario sólo cuando está abierto (estado limpio en cada apertura). */
export function NumberingDialogHost(): JSX.Element | null {
  const open = useApp((s) => s.numberingDialogOpen);
  if (!open || typeof document === "undefined") return null;
  return createPortal(<NumberingDialogPanel />, document.body);
}

function NumberingDialogPanel(): JSX.Element {
  const S = useStrings();
  const T = S.numberingDialog;
  const tab = useActiveTab();
  const doc = tab.doc;
  const close = useApp((s) => s.closeNumberingDialog);
  const setNumberingConfig = useApp((s) => s.setNumberingConfig);
  const active = doc.numbering === true;

  /* Borrador inicial: config efectiva si ya numera (explícita o legado),
   * si no, los valores por defecto del formulario (máx. 3, mixto). */
  const initial = useMemo<EnramadaNumberingConfig>(() => {
    const eff = active ? enramadaNumberingConfigOf(doc) : undefined;
    return cleanEnramadaNumberingConfig(eff ?? ENRAMADA_NUMBERING_DEFAULT_CONFIG) ?? ENRAMADA_NUMBERING_DEFAULT_CONFIG;
  }, [doc, active]);

  const [maxLevel, setMaxLevel] = useState<number>(() => clampLevel(initial.maxLevel));
  const [format, setFormat] = useState<EnramadaNumberingFormat>(initial.format);
  const [levels, setLevels] = useState<EnramadaNumberStyle[]>(() => {
    const out: EnramadaNumberStyle[] = [];
    for (let i = 0; i < LEVEL_MAX; i++) {
      const fromInit = initial.levels?.[i];
      const fallback = ENRAMADA_NUMBERING_MIXED_LEVELS[Math.min(i, ENRAMADA_NUMBERING_MIXED_LEVELS.length - 1)] ?? "arabic";
      out.push(isEnramadaNumberStyle(fromInit) ? fromInit : fallback);
    }
    return out;
  });

  const draft = useMemo<EnramadaNumberingConfig>(() => {
    return (
      cleanEnramadaNumberingConfig({
        maxLevel,
        format,
        ...(format === "mixed" ? { levels: levels.slice(0, maxLevel) } : {}),
      }) ?? ENRAMADA_NUMBERING_DEFAULT_CONFIG
    );
  }, [maxLevel, format, levels]);

  /* Vista previa real: mismo motor que el lienzo, con el acento del tema. */
  const themeAccent = useMemo(() => enramadaThemeOf(doc.theme).accent, [doc.theme]);
  const chipColors = useMemo(() => numberChipColors(themeAccent), [themeAccent]);
  const preview = useMemo(() => {
    const sampleMap: EnramadaMap = {
      v: 1,
      theme: doc.theme,
      seed: doc.seed,
      nodes: SAMPLE_TREE.map((n) => ({
        id: n.id,
        parentId: n.parentId,
        title: T[n.key],
        style: "card" as const,
        x: 0,
        y: 0,
      })),
    };
    const nums = enramadaNumbering(sampleMap, draft);
    const signature = SAMPLE_TREE.map((n) => `${n.id}:${nums.get(n.id) ?? ""}`).join("|");
    return { nums, signature };
  }, [doc.theme, doc.seed, draft, T]);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  const overlayDown = useRef(false);

  /* Esc cierra (captura, sin que los atajos globales se enteren); Tab queda
   * atrapado dentro del diálogo; al cerrar se devuelve el foco al disparador. */
  useEffect(() => {
    const prev = typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent): void => {
      /* Modal: ninguna tecla sale del diálogo (los atajos globales del lienzo
       * —Tab = hijo, Enter = hermano, etc.— no deben dispararse detrás). */
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const cur = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (cur === first || cur === panel) {
          e.preventDefault();
          last.focus();
        }
      } else if (cur === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      try {
        prev?.focus?.({ preventScroll: true });
      } catch {
        // sin foco previo
      }
    };
  }, []);

  const formatName = (f: EnramadaNumberingFormat): string =>
    f === "arabic" ? T.formatArabic : f === "roman" ? T.formatRoman : f === "alpha" ? T.formatAlpha : T.formatMixed;
  const formatSample = (f: EnramadaNumberingFormat): string =>
    f === "arabic"
      ? T.formatArabicSample
      : f === "roman"
        ? T.formatRomanSample
        : f === "alpha"
          ? T.formatAlphaSample
          : T.formatMixedSample;
  const formatHint = (f: EnramadaNumberingFormat): string =>
    f === "arabic"
      ? T.formatArabicHint
      : f === "roman"
        ? T.formatRomanHint
        : f === "alpha"
          ? T.formatAlphaHint
          : T.formatMixedHint;
  const styleName = (st: EnramadaNumberStyle): string =>
    st === "arabic" ? T.styleArabic : st === "roman" ? T.styleRoman : T.styleAlpha;

  const handleApply = (): void => {
    setNumberingConfig(draft);
    closeRef.current();
  };
  const handleRemove = (): void => {
    setNumberingConfig(null);
    closeRef.current();
  };

  const cutFrom = draft.maxLevel + 1;
  const summaryLens = Array.from(new Set([Math.min(1, draft.maxLevel), Math.min(2, draft.maxLevel), Math.min(3, draft.maxLevel)]));
  const summarySample = summaryLens
    .map((len) => enramadaNumberSample(draft, Array.from({ length: len }, () => 1)))
    .join(" · ");

  return (
    <div
      className="modal-overlay numbering-overlay"
      data-testid="numbering-overlay"
      onPointerDown={(e) => {
        overlayDown.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (overlayDown.current && e.target === e.currentTarget) closeRef.current();
        overlayDown.current = false;
      }}
    >
      <div
        className="modal modal-f2 numbering-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="numbering-dialog-title"
        aria-describedby="numbering-dialog-sub"
        data-testid="numbering-dialog"
        data-active={active ? "1" : "0"}
        ref={panelRef}
        tabIndex={-1}
      >
        <div className="modal-head numbering-head">
          <div className="numbering-heading">
            <span className="numbering-kicker">
              <Icon name="outline" size={13} />
              <span>{T.kicker}</span>
              <span className={`numbering-status${active ? " is-on" : ""}`} data-testid="numbering-status">
                {active ? T.previewActive : T.previewDraft}
              </span>
            </span>
            <h2 className="modal-title numbering-title" id="numbering-dialog-title">
              {T.title}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn numbering-close"
            data-testid="numbering-close"
            aria-label={T.close}
            title={T.close}
            onClick={() => closeRef.current()}
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="modal-body modal-body-f2 numbering-body">
          <p className="numbering-sub" id="numbering-dialog-sub">
            {T.subtitle}
          </p>

          {/* 1 · Nivel máximo */}
          <section className="numbering-section" aria-labelledby="numbering-max-label">
            <div className="numbering-section-head">
              <h3 className="numbering-label" id="numbering-max-label">
                {T.maxLevel}
              </h3>
              <span className="numbering-hint">{T.maxLevelHint}</span>
            </div>
            <div className="numbering-level-control">
              <button
                type="button"
                className="numbering-step"
                data-testid="numbering-max-level-dec"
                aria-label={T.levelDec}
                title={T.levelDec}
                disabled={maxLevel <= LEVEL_MIN}
                onClick={() => setMaxLevel((v) => clampLevel(v - 1))}
              >
                <Icon name="minus" size={14} />
              </button>
              <input
                type="range"
                className="numbering-range"
                data-testid="numbering-max-level"
                min={LEVEL_MIN}
                max={LEVEL_MAX}
                step={1}
                value={maxLevel}
                aria-label={T.maxLevel}
                aria-valuetext={tf(T.levelN, { n: maxLevel })}
                onChange={(e) => setMaxLevel(clampLevel(Number(e.target.value)))}
              />
              <button
                type="button"
                className="numbering-step"
                data-testid="numbering-max-level-inc"
                aria-label={T.levelInc}
                title={T.levelInc}
                disabled={maxLevel >= LEVEL_MAX}
                onClick={() => setMaxLevel((v) => clampLevel(v + 1))}
              >
                <Icon name="plus" size={14} />
              </button>
              <span className="numbering-level-val" data-testid="numbering-max-level-value" aria-live="polite">
                {tf(T.levelN, { n: maxLevel })}
              </span>
            </div>
            <div className="numbering-pips" aria-hidden="true">
              {Array.from({ length: LEVEL_MAX }, (_, i) => i + 1).map((lv) => (
                <span key={lv} className={`numbering-pip${lv <= maxLevel ? " is-on" : ""}`} />
              ))}
            </div>
          </section>

          {/* 2 · Formato */}
          <section className="numbering-section" aria-labelledby="numbering-format-label">
            <div className="numbering-section-head">
              <h3 className="numbering-label" id="numbering-format-label">
                {T.format}
              </h3>
            </div>
            <div className="numbering-formats" role="group" aria-label={T.format}>
              {ENRAMADA_NUMBERING_FORMATS.map((f) => {
                const on = format === f;
                return (
                  <button
                    key={f}
                    type="button"
                    className={`numbering-format${on ? " is-on" : ""}`}
                    data-testid={`numbering-format-${f}`}
                    aria-pressed={on}
                    title={formatHint(f)}
                    onClick={() => setFormat(f)}
                  >
                    <span className="numbering-format-top">
                      <span className="numbering-format-name">{formatName(f)}</span>
                      <span className="numbering-format-check" aria-hidden="true">
                        {on ? "✓" : ""}
                      </span>
                    </span>
                    <span className="numbering-format-sample">{formatSample(f)}</span>
                    <span className="numbering-format-hint">{formatHint(f)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3 · Mixto: estilo por nivel hasta el máximo elegido */}
          {format === "mixed" ? (
            <section className="numbering-section" data-testid="numbering-levels" aria-labelledby="numbering-levels-label">
              <div className="numbering-section-head">
                <h3 className="numbering-label" id="numbering-levels-label">
                  {T.levelsLabel}
                </h3>
                <span className="numbering-hint">{T.levelsHint}</span>
              </div>
              <div className="numbering-levels">
                {Array.from({ length: maxLevel }, (_, i) => i + 1).map((lv) => (
                  <div key={lv} className="numbering-level-row" data-testid={`numbering-level-row-${lv}`}>
                    <span className="numbering-level-name">{tf(T.levelN, { n: lv })}</span>
                    <div className="numbering-level-styles" role="group" aria-label={tf(T.levelN, { n: lv })}>
                      {ENRAMADA_NUMBERING_STYLES.map((st) => {
                        const on = levels[lv - 1] === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            className={`numbering-style${on ? " is-on" : ""}`}
                            data-testid={`numbering-level-${lv}-${st}`}
                            aria-pressed={on}
                            onClick={() =>
                              setLevels((prev) => prev.map((v, idx) => (idx === lv - 1 ? st : v)))
                            }
                          >
                            <span className="numbering-style-glyph" aria-hidden="true">
                              {STYLE_GLYPH[st]}
                            </span>
                            <span className="numbering-style-name">{styleName(st)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* 4 · Vista previa en vivo */}
          <section className="numbering-section numbering-preview-sec" aria-labelledby="numbering-preview-label">
            <div className="numbering-section-head">
              <h3 className="numbering-label" id="numbering-preview-label">
                {T.previewLabel}
              </h3>
              <span className="numbering-preview-summary" data-testid="numbering-preview-summary">
                {tf(T.levelN, { n: draft.maxLevel })} · {summarySample}
              </span>
            </div>
            <div
              className="numbering-preview"
              data-testid="numbering-preview"
              data-format={draft.format}
              data-max-level={String(draft.maxLevel)}
              data-signature={preview.signature}
              aria-live="polite"
            >
              <div className="numbering-preview-tree">
                {SAMPLE_TREE.map((row) => {
                  const label = preview.nums.get(row.id) ?? "";
                  const title = T[row.key];
                  return (
                    <div
                      key={row.id}
                      className={`numbering-preview-row${label ? "" : " is-plain"}`}
                      style={{ paddingLeft: `${8 + row.depth * 15}px` }}
                      data-testid={`numbering-preview-row-${row.id}`}
                      data-num={label}
                    >
                      {label ? (
                        <span
                          className="numbering-preview-chip"
                          data-testid={`numbering-preview-num-${row.id}`}
                          style={{ background: chipColors.bg, color: chipColors.fg, borderColor: chipColors.ring }}
                        >
                          {label}
                        </span>
                      ) : (
                        <span className="numbering-preview-chip-ghost" aria-hidden="true" />
                      )}
                      <span className={`numbering-preview-title${row.id === "root" ? " is-root" : ""}`}>{title}</span>
                      {row.id === "root" ? <span className="numbering-preview-root">{T.rootNote}</span> : null}
                    </div>
                  );
                })}
              </div>
              <div className="numbering-preview-foot">
                <span data-testid="numbering-preview-cut">
                  {cutFrom <= LEVEL_MAX ? tf(T.previewCut, { n: cutFrom }) : T.previewActive}
                </span>
              </div>
            </div>
          </section>
        </div>

        <footer className="numbering-foot">
          {active ? (
            <button
              type="button"
              className="numbering-btn numbering-remove"
              data-testid="numbering-remove"
              title={T.removeHint}
              onClick={handleRemove}
            >
              <Icon name="trash" size={14} />
              <span>{T.remove}</span>
            </button>
          ) : null}
          <span className="numbering-foot-spacer" aria-hidden="true" />
          <button
            type="button"
            className="numbering-btn numbering-cancel"
            data-testid="numbering-cancel"
            onClick={() => closeRef.current()}
          >
            <span>{T.cancel}</span>
          </button>
          <button
            type="button"
            className="numbering-btn numbering-apply"
            data-testid="numbering-apply"
            onClick={handleApply}
          >
            <Icon name="check" size={15} />
            <span>{T.apply}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}

export default NumberingDialogHost;
