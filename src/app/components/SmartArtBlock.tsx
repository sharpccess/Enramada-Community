import { useEffect, useRef, useState } from "react";import { createPortal } from "react-dom";import { SMART_ART_LABELS, SMART_ART_MAX_ITEMS, SMART_ART_MAX_SUB, SMART_ART_MAX_TEXT, defaultSmartArt, smartArtSize, type SmartArt, type SmartArtFinish, type SmartArtLayout } from "../../core/smartArt";import { activitySummaryItems, cleanSmartArtActivity, starterSmartArtActivity, type SmartArtActivity } from "../../core/smartArtActivity";import { ActivityPlayer } from "./ActivityPlayer";import { SmartArtActivityEditor } from "./SmartArtActivityEditor";import { useApp, useStrings } from "../store";import { Icon } from "./Icon";
import type { Lang } from "../../strings";import { cxT } from "../../i18n/cx";
import { cxFlatOpt } from "../i18nText";

function pickLang(m: { es: string; en: string }, lang: Lang): string {
  return cxFlatOpt(m, lang) ?? m.en;
}

export interface SmartArtBlockProps {
  nodeId: string;
  smartArt?: SmartArt;
  themeName: string;
  lang: Lang;
  seeds: string[];
  onChange?: (value: SmartArt | null) => void;
  onChooseTemplate?: () => void;
}

/** Evento global que abre la galería SmartArt para un nodo. */
export const SMART_ART_GALLERY_EVENT = "enr-smartart-gallery";

type SizePresetId = "s" | "m" | "l" | "xl" | "full";

interface SizePreset {
  id: SizePresetId;
  w: number;
  h: number;
  label: string;
  labelEn: string;
  labelPt: string;
  labelFr: string;
  labelDe: string;
}

const SIZE_PRESETS: readonly SizePreset[] = [
  { id: "s", w: 360, h: 225, label: "S", labelEn: "S", labelPt: "S", labelFr: "S", labelDe: "S" },
  { id: "m", w: 520, h: 320, label: "M", labelEn: "M", labelPt: "M", labelFr: "M", labelDe: "M" },
  { id: "l", w: 720, h: 440, label: "L", labelEn: "L", labelPt: "L", labelFr: "L", labelDe: "L" },
  { id: "xl", w: 960, h: 580, label: "XL", labelEn: "XL", labelPt: "XL", labelFr: "XL", labelDe: "XL" },
  { id: "full", w: 1280, h: 760, label: "Pantalla", labelEn: "Screen", labelPt: "Tela", labelFr: "Écran", labelDe: "Bildschirm" },
];

const SMART_ART_LABEL_FR: Partial<Record<SmartArtLayout, string>> = {
  list: "Liste décalée",
  process: "Processus",
  timeline: "Frise chronologique",
  cycle: "Cycle",
  org: "Organigramme",
  radial: "Radial",
  pyramid: "Pyramide",
  funnel: "Entonnoir",
  matrix: "Matrice 2×2",
  compare: "Comparaison A/B",
  venn: "Venn",
  network: "Constellation",
  activity: "Activité interactive",
};

const SMART_ART_LABEL_DE: Partial<Record<SmartArtLayout, string>> = {
  list: "Gestaffelte Liste",
  process: "Prozess",
  timeline: "Zeitachse",
  cycle: "Zyklus",
  org: "Organigramm",
  radial: "Radial",
  pyramid: "Pyramide",
  funnel: "Trichter",
  matrix: "2×2-Matrix",
  compare: "A/B-Vergleich",
  venn: "Venn",
  network: "Netzwerk",
  activity: "Interaktive Aktivität",
};

export function SmartArtBlock({ nodeId, smartArt, lang, seeds, onChange, onChooseTemplate }: SmartArtBlockProps): JSX.Element {
  const S = useStrings();
  const persistSmartArt = useApp((s) => s.setNodeSmartArt);
  const setNodeSmartArt: typeof persistSmartArt = (id, value, key) => {
    if (onChange) onChange(value ?? null);
    else persistSmartArt(id, value, key);
  };
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const layoutLabel = (layout: SmartArt["layout"]): string =>
    cxT(lang, pickLang(SMART_ART_LABELS[layout], lang), pickLang(SMART_ART_LABELS[layout], lang), pickLang(SMART_ART_LABELS[layout], lang), (SMART_ART_LABEL_FR[layout] ?? pickLang(SMART_ART_LABELS[layout], lang)), (SMART_ART_LABEL_DE[layout] ?? pickLang(SMART_ART_LABELS[layout], lang)));

  /* Modal de prueba de la actividad (hooks siempre antes del return temprano). */
  const [testOpen, setTestOpen] = useState(false);
  const [testSeq, setTestSeq] = useState(0);
  const [testActivity, setTestActivity] = useState<SmartArtActivity | null>(null);
  const testPanelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setTestOpen(false);
    setTestActivity(null);
  }, [nodeId]);
  useEffect(() => {
    if (!testOpen) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setTestOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [testOpen]);
  useEffect(() => {
    if (testOpen) testPanelRef.current?.focus({ preventScroll: true });
  }, [testOpen, testSeq]);

  const openGallery = (): void => {
    if (onChooseTemplate) onChooseTemplate();
    else window.dispatchEvent(new CustomEvent(SMART_ART_GALLERY_EVENT, { detail: { nodeId } }));
  };

  if (!smartArt) {
    return (
      <div className="smartart-empty sa-empty" data-testid="smartart-empty">
        <p className="insp-hint">{S.smartart.hint}</p>
        <div className="sa-empty-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm sa-btn"
            data-testid="insp-smartart-convert"
            onClick={() => setNodeSmartArt(nodeId, defaultSmartArt("process", seeds, "vivo", lang))}
          >
            <Icon name="layout" size={14} />
            <span>{S.smartart.convert}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm sa-btn sa-btn-ghost"
            data-testid="insp-smartart-choose"
            onClick={openGallery}
          >
            <Icon name="template" size={14} />
            <span>{t("Elegir plantilla…", "Choose template…", "Escolher modelo…", "Choisir un modèle…", "Vorlage wählen…")}</span>
          </button>
        </div>
      </div>
    );
  }

  const items = smartArt.items;
  const finish: SmartArtFinish = smartArt.finish ?? "vivo";
  const size = smartArtSize(smartArt, false);
  const activeSize = SIZE_PRESETS.find((p) => p.w === size.w && p.h === size.h)?.id ?? null;
  const isActivity = smartArt.layout === "activity";
  const activity: SmartArtActivity | null = isActivity ? smartArt.activity ?? starterSmartArtActivity() : null;

  const patch = (next: Partial<SmartArt>, key?: string): void => {
    setNodeSmartArt(nodeId, { ...smartArt, ...next }, key);
  };
  const applySize = (preset: SizePreset): void => {
    setNodeSmartArt(nodeId, { ...smartArt, w: preset.w, h: preset.h }, "size");
  };
  const setItem = (i: number, field: "text" | "sub", value: string): void => {
    const max = field === "text" ? SMART_ART_MAX_TEXT : SMART_ART_MAX_SUB;
    const next = items.map((it, idx) => (idx === i ? { ...it, [field]: value.slice(0, max) } : it));
    patch({ items: next }, `item:${i}:${field}`);
  };
  const addItem = (): void => {
    if (items.length >= SMART_ART_MAX_ITEMS) return;
    patch({ items: [...items, { text: "" }] });
  };
  const removeItem = (i: number): void => {
    /* Quitar el último ítem deshace el SmartArt y devuelve el nodo a texto. */
    if (items.length <= 1) {
      setNodeSmartArt(nodeId, null);
      return;
    }
    patch({ items: items.filter((_, idx) => idx !== i) });
  };
  const moveItem = (i: number, dir: -1 | 1): void => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    patch({ items: next });
  };
  const onActivityChange = (next: SmartArtActivity, key?: string): void => {
    setNodeSmartArt(nodeId, { ...smartArt, activity: next, items: activitySummaryItems(next) }, key);
  };
  const openTest = (): void => {
    if (!activity) return;
    const snap = cleanSmartArtActivity(activity) ?? activity;
    setTestActivity(snap);
    setTestSeq((n) => n + 1);
    setTestOpen(true);
  };

  const summaryText = activity
    ? `${pickLang(SMART_ART_LABELS.activity, lang)} · ${activity.steps.length} ${
        activity.steps.length === 1 ? t("reto", "challenge", "desafio", "défi", "Herausforderung") : t("retos", "challenges", "desafios", "défis", "Herausforderungen")
      }`
    : S.smartart.summaryOn
        .replace("{layout}", layoutLabel(smartArt.layout))
        .replace("{n}", String(items.length));

  return (
    <div className="smartart-block sa-block" data-testid="smartart-block" data-layout={smartArt.layout}>
      <div className="smartart-head sa-head">
        <div className="sa-head-main">
          <span className="sa-badge">SmartArt</span>
          <span className="smartart-summary sa-summary">{summaryText}</span>
        </div>
        <div className="sa-head-actions">
          {isActivity ? (
            <button
              type="button"
              className="btn btn-sm sa-btn sa-test"
              data-testid="smartart-activity-test"
              title={t("Abrir la actividad en un reproductor de prueba", "Open the activity in a test player", "Abrir a atividade em um reprodutor de teste", "Ouvrir l'activité dans un lecteur de test", "Aktivität in einem Test-Player öffnen")}
              onClick={openTest}
            >
              <Icon name="target" size={13} />
              <span>{t("Probar actividad", "Test activity", "Testar atividade", "Tester l'activité", "Aktivität testen")}</span>
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-sm sa-btn sa-change"
            data-testid="smartart-change-layout"
            onClick={openGallery}
          >
            <Icon name="layout" size={13} />
            <span>{t("Cambiar plantilla SmartArt…", "Change SmartArt template…", "Alterar modelo SmartArt…", "Changer de modèle SmartArt…", "SmartArt-Vorlage ändern…")}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm sa-btn sa-remove"
            data-testid="insp-smartart-remove"
            onClick={() => setNodeSmartArt(nodeId, null)}
          >
            {S.smartart.remove}
          </button>
        </div>
      </div>

      <div className="sa-section">
        <div className="sa-row-head">
          <span className="smartart-layout-label sa-label">{t("Tamaño", "Size", "Tamanho", "Taille", "Größe")}</span>
          <span
            className="sa-size-current"
            data-testid="smartart-size-current"
            title={t("Dimensiones actuales en el mapa", "Current dimensions on the map", "Dimensões atuais no mapa", "Dimensions actuelles sur la carte", "Aktuelle Abmessungen auf der Karte")}
          >
            {size.w} × {size.h}
          </span>
        </div>
        <div className="seg sa-sizes" role="group" aria-label={t("Tamaño", "Size", "Tamanho", "Taille", "Größe")}>
          {SIZE_PRESETS.map((preset) => {
            const on = activeSize === preset.id;
            const label =
              cxT(lang, preset.label, preset.labelEn, preset.labelPt, preset.labelFr, preset.labelDe);
            return (
              <button
                key={preset.id}
                type="button"
                className={`seg-btn sa-size-btn${on ? " is-on" : ""}`}
                data-testid={`smartart-size-${preset.id}`}
                aria-pressed={on}
                title={`${label} · ${preset.w} × ${preset.h}`}
                onClick={() => applySize(preset)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="smartart-finish-row sa-finish-row">
        <span className="smartart-layout-label sa-label">{S.smartart.finishLabel}</span>
        <div className="seg sa-finish" role="group" aria-label={S.smartart.finishLabel}>
          <button
            type="button"
            className={`seg-btn sa-finish-btn${finish === "vivo" ? " is-on" : ""}`}
            data-testid="smartart-finish-vivo"
            aria-pressed={finish === "vivo"}
            onClick={() => patch({ finish: "vivo" })}
          >
            {S.smartart.finishVivo}
          </button>
          <button
            type="button"
            className={`seg-btn sa-finish-btn${finish === "sobrio" ? " is-on" : ""}`}
            data-testid="smartart-finish-sobrio"
            aria-pressed={finish === "sobrio"}
            onClick={() => patch({ finish: "sobrio" })}
          >
            {S.smartart.finishSobrio}
          </button>
        </div>
      </div>

      {activity ? (
        <SmartArtActivityEditor activity={activity} lang={lang} onChange={onActivityChange} />
      ) : (
        <div className="sa-section">
          <div className="sa-row-head">
            <span className="smartart-layout-label sa-label">{S.smartart.itemsLabel}</span>
            <span className="sa-count" aria-hidden="true">
              {items.length}/{SMART_ART_MAX_ITEMS}
            </span>
          </div>
          <div className="smartart-items sa-items" data-testid="smartart-items">
            {items.map((it, i) => (
              <div className="smartart-item" key={i}>
                <span className="smartart-item-num" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="smartart-item-fields">
                  <input
                    className="field-input smartart-input"
                    data-testid={`smartart-item-${i}-text`}
                    value={it.text}
                    maxLength={SMART_ART_MAX_TEXT}
                    placeholder={S.smartart.itemPlaceholder}
                    aria-label={`${S.smartart.itemPlaceholder} ${i + 1}`}
                    onChange={(e) => setItem(i, "text", e.target.value)}
                  />
                  <input
                    className="field-input smartart-input smartart-sub"
                    data-testid={`smartart-item-${i}-sub`}
                    value={it.sub ?? ""}
                    maxLength={SMART_ART_MAX_SUB}
                    placeholder={S.smartart.subPlaceholder}
                    aria-label={`${S.smartart.subPlaceholder} ${i + 1}`}
                    onChange={(e) => setItem(i, "sub", e.target.value)}
                  />
                </div>
                <div className="smartart-item-tools">
                  <button
                    type="button"
                    className="icon-btn smartart-up sa-tool"
                    data-testid={`smartart-up-${i}`}
                    disabled={i === 0}
                    title={S.smartart.moveUp}
                    aria-label={S.smartart.moveUp}
                    onClick={() => moveItem(i, -1)}
                  >
                    <Icon name="chevronDown" size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn smartart-down sa-tool"
                    data-testid={`smartart-down-${i}`}
                    disabled={i === items.length - 1}
                    title={S.smartart.moveDown}
                    aria-label={S.smartart.moveDown}
                    onClick={() => moveItem(i, 1)}
                  >
                    <Icon name="chevronDown" size={12} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn sa-tool"
                    data-testid={`smartart-remove-${i}`}
                    title={items.length <= 1 ? S.smartart.removeLastItem : S.smartart.removeItem}
                    aria-label={items.length <= 1 ? S.smartart.removeLastItem : S.smartart.removeItem}
                    onClick={() => removeItem(i)}
                  >
                    <Icon name="close" size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="sa-item-actions">
            <button
              type="button"
              className="btn btn-sm smartart-add sa-add"
              data-testid="smartart-add-item"
              disabled={items.length >= SMART_ART_MAX_ITEMS}
              title={items.length >= SMART_ART_MAX_ITEMS ? S.smartart.limit : S.smartart.addItem}
              onClick={addItem}
            >
              <Icon name="plus" size={13} />
              <span>{S.smartart.addItem}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm sa-btn sa-physics"
              data-testid="smartart-test-physics"
              title={S.smartart.testPhysicsHint}
              onClick={() => window.dispatchEvent(new CustomEvent("enr-smartart-kick", { detail: { nodeId } }))}
            >
              <Icon name="sparkles" size={13} />
              <span>{S.smartart.testPhysics}</span>
            </button>
          </div>
          <p className="insp-hint sa-edit-hint" data-testid="smartart-edit-hint">
            {S.smartart.editHint}
          </p>
        </div>
      )}

      {typeof document !== "undefined" && testOpen && testActivity
        ? createPortal(
            <div
              className="acte-test-overlay"
              data-testid="smartart-activity-test-modal"
              role="dialog"
              aria-modal="true"
              aria-label={t("Probar actividad", "Test activity", "Testar atividade", "Tester l'activité", "Aktivität testen")}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) setTestOpen(false);
              }}
            >
              <div
                className="acte-test-panel"
                ref={testPanelRef}
                tabIndex={-1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                <header className="acte-test-head">
                  <div className="acte-test-headtext">
                    <span className="acte-test-kicker">{t("SmartArt · Actividad interactiva", "SmartArt · Interactive activity", "SmartArt · Atividade interativa", "SmartArt · Activité interactive", "SmartArt · Interaktive Aktivität")}</span>
                    <h2 className="acte-test-title">{t("Probar actividad", "Test activity", "Testar atividade", "Tester l'activité", "Aktivität testen")}</h2>
                  </div>
                  <button
                    type="button"
                    className="acte-test-close"
                    data-testid="smartart-activity-test-close"
                    aria-label={t("Cerrar", "Close", "Fechar", "Fermer", "Schließen")}
                    title={t("Cerrar (Esc)", "Close (Esc)", "Fechar (Esc)", "Fermer (Échap)", "Schließen (Esc)")}
                    onClick={() => setTestOpen(false)}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </header>
                <div className="acte-test-body">
                  <ActivityPlayer key={`test:${testSeq}`} activity={testActivity} lang={lang} seed={`test:${nodeId}`} />
                </div>
                <div className="acte-test-foot">
                  <span>{t("Así se juega en Presentar y en la exportación interactiva.", "This is how it plays in Present and in the interactive export.", "É assim que se joga em Apresentar e na exportação interativa.", "Voici comment ça se joue dans Présenter et dans l'export interactif.", "So wird es in Präsentieren und im interaktiven Export gespielt.")}</span>
                  <button type="button" className="btn btn-sm" data-testid="smartart-activity-test-close-btn" onClick={() => setTestOpen(false)}>
                    {t("Cerrar", "Close", "Fechar", "Fermer", "Schließen")}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
