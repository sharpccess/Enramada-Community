import { useEffect, useMemo, useRef, useState } from "react";import { createPortal } from "react-dom";import { AUTO_EFFECTS_DEFAULT_LEVEL, autoEffectPoolLabel, previewAutoEffects, selectAutoEffectNodes, type AutoEffectMode, type AutoEffectScope, type AutoEffectsOptions } from "../../core/autoEffects";import { EFFECT_LABELS } from "../../core/effects";import { docToMap } from "../../core/model";import { worldOfTheme } from "../../core/worlds";import { tf, type Lang } from "../../strings";import { useActiveTab, useApp, useStrings } from "../store";import { Icon, type IconName } from "./Icon";
import { normLang } from "../../i18n/cx";
import { effectLabelOf } from "./EffectBlock";

export interface AutoEffectsDialogProps {
  lang: Lang;
  themeName: string;
  onClose: () => void;
}

/** Nivel máximo que ofrece la UI (el núcleo acepta hasta 8). */
const LEVEL_MIN = 1;
const LEVEL_MAX = 6;
/** Nº de chips de efecto visibles del pool antes de resumir con «+N». */
const POOL_CHIP_MAX = 8;

function clampLevel(n: number): number {
  if (!Number.isFinite(n)) return AUTO_EFFECTS_DEFAULT_LEVEL;
  return Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, Math.round(n)));
}

export function AutoEffectsDialog(props: AutoEffectsDialogProps): JSX.Element | null {
  if (typeof document === "undefined") return null;
  return createPortal(<AutoFxPanel {...props} />, document.body);
}

function AutoFxPanel({ lang, themeName, onClose }: AutoEffectsDialogProps): JSX.Element {
  const S = useStrings();
  const t = S.autoFx;
  const tab = useActiveTab();
  const map = useMemo(() => docToMap(tab.doc), [tab.doc]);
  const applyAuto = useApp((s) => s.applyAutoEffects);
  const clearScope = useApp((s) => s.clearEffectsInScope);

  const [scope, setScope] = useState<AutoEffectScope>("all");
  const [maxLevel, setMaxLevel] = useState<number>(AUTO_EFFECTS_DEFAULT_LEVEL);
  const [includeRoot, setIncludeRoot] = useState(true);
  /* Por defecto: temático si el mapa ya vive en un mundo; si no, variado. */
  const [mode, setMode] = useState<AutoEffectMode>(() => (worldOfTheme(themeName) ? "themed" : "varied"));
  const [keepExisting, setKeepExisting] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /** Distingue un clic real en el fondo de un arrastre que acaba fuera del panel. */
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

  const options = useMemo<AutoEffectsOptions>(
    () => ({ scope, maxLevel, includeRoot, mode, keepExisting }),
    [scope, maxLevel, includeRoot, mode, keepExisting],
  );
  const preview = useMemo(() => previewAutoEffects(map, options), [map, options]);
  const clearable = useMemo(() => {
    let n = 0;
    for (const { node } of selectAutoEffectNodes(map, { scope, maxLevel, includeRoot })) {
      if (node.effect !== undefined || node.effectMs !== undefined) n++;
    }
    return n;
  }, [map, scope, maxLevel, includeRoot]);
  const poolLabel = useMemo(() => autoEffectPoolLabel(map, mode, normLang(lang)), [map, mode, lang]);
  const themedName = useMemo(() => autoEffectPoolLabel(map, "themed", normLang(lang)), [map, lang]);

  const inScope = preview.targets + preview.skipped;
  const shownPool = preview.pool.slice(0, POOL_CHIP_MAX);
  const morePool = preview.pool.length - shownPool.length;

  const modeCards: Array<{ id: AutoEffectMode; icon: IconName; title: string; desc: string }> = [
    { id: "themed", icon: "palette", title: t.modeThemed, desc: tf(t.themedBy, { name: themedName }) },
    { id: "varied", icon: "dice", title: t.modeVaried, desc: t.variedDesc },
    { id: "classic", icon: "sparkles", title: t.modeClassic, desc: t.classicDesc },
  ];

  const handleApply = (): void => {
    if (preview.targets === 0) return;
    applyAuto(options);
    closeRef.current();
  };
  const handleClear = (): void => {
    if (clearable === 0) return;
    clearScope({ scope, maxLevel, includeRoot });
    closeRef.current();
  };

  const skippedText = preview.skipped > 0 ? tf(t.summarySkipped, { n: preview.skipped }) : null;
  const skippedTitle = preview.skipped > 0 ? tf(t.skippedNote, { n: preview.skipped }) : undefined;

  return (
    <div
      className="effect-gallery-overlay auto-fx-overlay"
      data-testid="auto-effects-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={`${t.title} / ${t.titleAlt}`}
      onPointerDown={(e) => {
        overlayDown.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (overlayDown.current && e.target === e.currentTarget) closeRef.current();
        overlayDown.current = false;
      }}
    >
      <div className="effect-gallery-panel auto-fx-panel" ref={panelRef} tabIndex={-1}>
        <header className="effect-gallery-head">
          <div className="effect-gallery-heading">
            <span className="effect-gallery-kicker">
              <Icon name="sparkles" size={14} />
              <span>{t.kicker}</span>
              <span className="effect-gallery-count" aria-live="polite">
                {preview.targets}/{preview.total}
              </span>
            </span>
            <h2 className="effect-gallery-title">
              <span className="effect-gallery-title-main">{t.title}</span>
              <span className="effect-gallery-title-sep" aria-hidden="true">
                /
              </span>
              <span className="effect-gallery-title-alt">{t.titleAlt}</span>
            </h2>
            <p className="effect-gallery-sub">{t.subtitle}</p>
          </div>
          <div className="effect-gallery-tools">
            <button
              type="button"
              className="icon-btn effect-gallery-close auto-fx-close"
              data-testid="auto-effects-close"
              aria-label={t.close}
              title={t.close}
              onClick={() => closeRef.current()}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </header>

        <div className="effect-gallery-body auto-fx-body">
          {/* 1 · Alcance */}
          <section className="auto-fx-section">
            <div className="auto-fx-section-head">
              <h3 className="auto-fx-label">{t.scope}</h3>
              <span className="auto-fx-count">{tf(t.inScope, { n: inScope })}</span>
            </div>
            <div className="auto-fx-chips" role="group" aria-label={t.scope}>
              <button
                type="button"
                className={`auto-fx-chip${scope === "all" ? " is-on" : ""}`}
                data-testid="auto-scope-all"
                aria-pressed={scope === "all"}
                onClick={() => setScope("all")}
              >
                <Icon name="map" size={14} />
                <span>{t.scopeAll}</span>
              </button>
              <button
                type="button"
                className={`auto-fx-chip${scope === "levels" ? " is-on" : ""}`}
                data-testid="auto-scope-levels"
                aria-pressed={scope === "levels"}
                onClick={() => setScope("levels")}
              >
                <Icon name="layout" size={14} />
                <span>{t.scopeLevels}</span>
              </button>
              <button
                type="button"
                className={`auto-fx-chip${scope === "leaves" ? " is-on" : ""}`}
                data-testid="auto-scope-leaves"
                aria-pressed={scope === "leaves"}
                onClick={() => setScope("leaves")}
              >
                <Icon name="sparkles" size={14} />
                <span>{t.scopeLeaves}</span>
              </button>
            </div>
            {scope === "levels" ? (
              <>
                <div className="auto-fx-levels">
                  <button
                    type="button"
                    className="auto-fx-step"
                    data-testid="auto-levels-dec"
                    aria-label={t.levelLess}
                    title={t.levelLess}
                    disabled={maxLevel <= LEVEL_MIN}
                    onClick={() => setMaxLevel((v) => clampLevel(v - 1))}
                  >
                    <Icon name="minus" size={14} />
                  </button>
                  <input
                    type="range"
                    className="auto-fx-range"
                    data-testid="auto-levels"
                    min={LEVEL_MIN}
                    max={LEVEL_MAX}
                    step={1}
                    value={maxLevel}
                    aria-label={tf(t.upToLevel, { n: maxLevel })}
                    onChange={(e) => setMaxLevel(clampLevel(Number(e.target.value)))}
                  />
                  <button
                    type="button"
                    className="auto-fx-step"
                    data-testid="auto-levels-inc"
                    aria-label={t.levelMore}
                    title={t.levelMore}
                    disabled={maxLevel >= LEVEL_MAX}
                    onClick={() => setMaxLevel((v) => clampLevel(v + 1))}
                  >
                    <Icon name="plus" size={14} />
                  </button>
                  <span className="auto-fx-level-val" data-testid="auto-levels-value" aria-live="polite">
                    {tf(t.levelN, { n: maxLevel })}
                  </span>
                </div>
                <p className="auto-fx-hint">{t.levelsHint}</p>
              </>
            ) : null}
            <label className="auto-fx-check" title={t.includeRootHint}>
              <input
                type="checkbox"
                data-testid="auto-include-root"
                checked={includeRoot}
                onChange={(e) => setIncludeRoot(e.target.checked)}
              />
              <span>{t.includeRoot}</span>
            </label>
          </section>

          {/* 2 · Estilo + pool */}
          <section className="auto-fx-section">
            <div className="auto-fx-section-head">
              <h3 className="auto-fx-label">{t.mode}</h3>
            </div>
            <div className="auto-fx-modes" role="group" aria-label={t.mode}>
              {modeCards.map((c) => {
                const on = mode === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`auto-fx-mode${on ? " is-on" : ""}`}
                    data-testid={`auto-mode-${c.id}`}
                    aria-pressed={on}
                    onClick={() => setMode(c.id)}
                  >
                    <span className="auto-fx-mode-top">
                      <Icon name={c.icon} size={16} />
                      <span className="auto-fx-mode-name">{c.title}</span>
                      {on ? <span className="auto-fx-mode-check" aria-hidden="true" /> : null}
                    </span>
                    <span className="auto-fx-mode-desc">{c.desc}</span>
                  </button>
                );
              })}
            </div>
            <div className="auto-fx-pool" data-testid="auto-pool">
              <div className="auto-fx-pool-head">
                <span className="auto-fx-pool-label">{t.pool}</span>
                <span className="auto-fx-pool-name">{poolLabel}</span>
                <span className="auto-fx-pool-count">{preview.pool.length}</span>
              </div>
              <div className="auto-fx-pool-chips">
                {shownPool.map((id) => (
                  <span key={id} className="auto-fx-pool-chip" data-effect={id}>
                    {EFFECT_LABELS[id] ? effectLabelOf(id, lang) : id}
                  </span>
                ))}
                {morePool > 0 ? (
                  <span className="auto-fx-pool-more" title={poolLabel}>
                    +{morePool}
                  </span>
                ) : null}
              </div>
            </div>
          </section>

          {/* 3 · Conservar efectos existentes */}
          <label className="auto-fx-check auto-fx-check-solo">
            <input
              type="checkbox"
              data-testid="auto-keep-existing"
              checked={keepExisting}
              onChange={(e) => setKeepExisting(e.target.checked)}
            />
            <span>{t.keepExisting}</span>
          </label>

          {/* 4 · Resumen en vivo */}
          <div
            className={`auto-fx-summary${preview.targets === 0 ? " is-empty" : ""}`}
            data-testid="auto-summary"
            role="status"
            aria-live="polite"
          >
            <Icon name={preview.targets > 0 ? "check" : "pin"} size={14} />
            {preview.targets > 0 ? (
              <span className="auto-fx-summary-main">
                {tf(t.summary, { targets: preview.targets, total: preview.total })}
              </span>
            ) : (
              <span className="auto-fx-summary-main">
                {keepExisting && preview.skipped > 0 ? t.noTargetsKept : t.noTargets}
              </span>
            )}
            {skippedText ? (
              <span className="auto-fx-summary-skip" title={skippedTitle}>
                {skippedText}
              </span>
            ) : null}
          </div>
        </div>

        <footer className="auto-fx-foot">
          <button
            type="button"
            className="auto-fx-btn auto-fx-clear"
            data-testid="auto-clear"
            disabled={clearable === 0}
            title={clearable === 0 ? t.none : t.clearHint}
            onClick={handleClear}
          >
            <Icon name="trash" size={14} />
            <span>{clearable === 1 ? t.clearOne : t.clear}</span>
          </button>
          <span className="auto-fx-foot-spacer" aria-hidden="true" />
          <button
            type="button"
            className="auto-fx-btn auto-fx-cancel"
            data-testid="auto-cancel"
            onClick={() => closeRef.current()}
          >
            <span>{t.cancel}</span>
          </button>
          <button
            type="button"
            className="auto-fx-btn auto-fx-apply"
            data-testid="auto-apply"
            disabled={preview.targets === 0}
            title={preview.targets === 0 ? t.noTargets : t.applyHint}
            onClick={handleApply}
          >
            <Icon name="sparkles" size={15} />
            <span>{preview.targets === 1 ? t.applyOne : tf(t.apply, { n: preview.targets })}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
