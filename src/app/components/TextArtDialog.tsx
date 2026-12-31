import { useEffect, useId, useMemo, useRef, useState } from "react";import { createPortal } from "react-dom";
import type { Lang } from "../../strings";import { TEXT_ART_FONT_SIZE_MAX, TEXT_ART_FONT_SIZE_MIN, TEXT_ART_MAX_CHARS, TEXT_ART_PRESETS, TEXT_ART_WIDTH_MAX, TEXT_ART_WIDTH_MIN, cleanEnramadaTextArt, cleanTextArtColors, defaultEnramadaTextArt, normalizeTextArtColor, normalizeTextArtText, textArtDataUrl, textArtMeasure, textArtPreset, textArtPresetColors, textArtPreviewBackground, type EnramadaTextArt, type TextArtAlign, type TextArtColors, type TextArtPresetId } from "../../core/textArt";import { type Lang5, cxPick , normLang} from "../../i18n/cx";import { coreLang5, cxFlat } from "../i18nText";

export interface TextArtDialogProps {
  open: boolean;
  lang: Lang;
  initial: EnramadaTextArt;
  /** Título opcional de la cabecera; por defecto «Título art» / «Art title». */
  title?: string;
  onCancel: () => void;
  onApply: (art: EnramadaTextArt) => void;
}


const ALIGNMENTS: readonly TextArtAlign[] = ["left", "center", "right"] as const;

interface TextArtUi {
  kicker: string;
  title: string;
  close: string;
  lead: string;
  presetsLabel: string;
  textLabel: string;
  textPlaceholder: string;
  fontSize: string;
  width: string;
  colorsLabel: string;
  primary: string;
  secondary: string;
  colorsReset: string;
  colorsHint: string;
  alignLabel: string;
  alignName: Record<TextArtAlign, string>;
  count: (chars: number, lines: number) => string;
  countTruncated: (lines: number) => string;
  previewAlt: string;
  previewMeta: (w: number, h: number) => string;
  cancel: string;
  apply: string;
  footHint: string;
}

const UI: Record<Lang5, TextArtUi> = {
  es: {
    kicker: "TextArt",
    title: "Título art",
    close: "Cerrar",
    lead:
      "Elige un estilo, escribe el texto y ajusta tamaño, colores y alineación. La vista previa es el SVG real que se guarda.",
    presetsLabel: "Estilos de título",
    textLabel: "Texto",
    textPlaceholder: "Mi gran aventura",
    fontSize: "Tamaño",
    width: "Ancho",
    colorsLabel: "Colores",
    primary: "Principal",
    secondary: "Secundario",
    colorsReset: "Colores del preset",
    colorsHint:
      "El secundario tiñe el degradado, la placa, el contorno o el halo según el estilo.",
    alignLabel: "Alineación",
    alignName: { left: "Izquierda", center: "Centro", right: "Derecha" },
    count: (chars, lines) =>
      `${chars}/${TEXT_ART_MAX_CHARS} caracteres · ${lines} ${lines === 1 ? "línea" : "líneas"}`,
    countTruncated: (lines) =>
      `El texto se adapta al ancho: ${lines} ${lines === 1 ? "línea" : "líneas"} con recorte «…».`,
    previewAlt: "Vista previa del título",
    previewMeta: (w, h) => `SVG · ${w} × ${h} px`,
    cancel: "Cancelar",
    apply: "Aplicar",
    footHint: "El rótulo se guarda como TextArt editable (SVG con texto real).",
  },
  pt: {
    kicker: "TextArt",
    title: "Título art",
    close: "Fechar",
    lead:
      "Escolha um estilo, escreva o texto e ajuste tamanho, cores e alinhamento. A pré-visualização é o SVG real que será salvo.",
    presetsLabel: "Estilos de título",
    textLabel: "Texto",
    textPlaceholder: "Minha grande aventura",
    fontSize: "Tamanho",
    width: "Largura",
    colorsLabel: "Cores",
    primary: "Principal",
    secondary: "Secundário",
    colorsReset: "Cores do modelo",
    colorsHint:
      "O secundário tinge o degradê, a placa, o contorno ou o halo conforme o estilo.",
    alignLabel: "Alinhamento",
    alignName: { left: "Esquerda", center: "Centro", right: "Direita" },
    count: (chars, lines) =>
      `${chars}/${TEXT_ART_MAX_CHARS} caracteres · ${lines} ${lines === 1 ? "linha" : "linhas"}`,
    countTruncated: (lines) =>
      `O texto se adapta à largura: ${lines} ${lines === 1 ? "linha" : "linhas"} com corte «…».`,
    previewAlt: "Pré-visualização do título",
    previewMeta: (w, h) => `SVG · ${w} × ${h} px`,
    cancel: "Cancelar",
    apply: "Aplicar",
    footHint: "O rótulo é salvo como TextArt editável (SVG com texto real).",
  },
  en: {
    kicker: "TextArt",
    title: "Art title",
    close: "Close",
    lead:
      "Pick a style, type the text and tune size, colors and alignment. The preview is the actual SVG that gets saved.",
    presetsLabel: "Title styles",
    textLabel: "Text",
    textPlaceholder: "My great adventure",
    fontSize: "Size",
    width: "Width",
    colorsLabel: "Colors",
    primary: "Primary",
    secondary: "Secondary",
    colorsReset: "Preset colors",
    colorsHint:
      "The secondary color tints the gradient, plate, outline or halo depending on the style.",
    alignLabel: "Alignment",
    alignName: { left: "Left", center: "Center", right: "Right" },
    count: (chars, lines) =>
      `${chars}/${TEXT_ART_MAX_CHARS} characters · ${lines} ${lines === 1 ? "line" : "lines"}`,
    countTruncated: (lines) =>
      `The text adapts to the width: ${lines} ${lines === 1 ? "line" : "lines"} with an «…» cut.`,
    previewAlt: "Title preview",
    previewMeta: (w, h) => `SVG · ${w} × ${h} px`,
    cancel: "Cancel",
    apply: "Apply",
    footHint: "The label is stored as editable TextArt (SVG with real text).",
  },
  fr: {
    kicker: "TextArt",
    title: "Titre artistique",
    close: "Fermer",
    lead:
      "Choisissez un style, saisissez le texte et ajustez la taille, les couleurs et l'alignement. L'aperçu est le SVG réel qui sera enregistré.",
    presetsLabel: "Styles de titre",
    textLabel: "Texte",
    textPlaceholder: "Ma grande aventure",
    fontSize: "Taille",
    width: "Largeur",
    colorsLabel: "Couleurs",
    primary: "Principale",
    secondary: "Secondaire",
    colorsReset: "Couleurs du préréglage",
    colorsHint:
      "La couleur secondaire teinte le dégradé, la plaque, le contour ou le halo selon le style.",
    alignLabel: "Alignement",
    alignName: { left: "Gauche", center: "Centre", right: "Droite" },
    count: (chars, lines) =>
      `${chars}/${TEXT_ART_MAX_CHARS} caractères · ${lines} ${lines === 1 ? "ligne" : "lignes"}`,
    countTruncated: (lines) =>
      `Le texte s'adapte à la largeur : ${lines} ${lines === 1 ? "ligne" : "lignes"} avec une coupure « … ».`,
    previewAlt: "Aperçu du titre",
    previewMeta: (w, h) => `SVG · ${w} × ${h} px`,
    cancel: "Annuler",
    apply: "Appliquer",
    footHint: "Le libellé est enregistré comme TextArt modifiable (SVG avec texte réel).",
  },
  de: {
    kicker: "TextArt",
    title: "Titeldesign",
    close: "Schließen",
    lead:
      "Wähle einen Stil, gib den Text ein und passe Größe, Farben und Ausrichtung an. Die Vorschau ist das echte SVG, das gespeichert wird.",
    presetsLabel: "Titelstile",
    textLabel: "Text",
    textPlaceholder: "Mein großes Abenteuer",
    fontSize: "Größe",
    width: "Breite",
    colorsLabel: "Farben",
    primary: "Primär",
    secondary: "Sekundär",
    colorsReset: "Voreinstellungsfarben",
    colorsHint:
      "Die Sekundärfarbe tönt je nach Stil den Verlauf, die Platte, die Kontur oder den Schein.",
    alignLabel: "Ausrichtung",
    alignName: { left: "Links", center: "Mitte", right: "Rechts" },
    count: (chars, lines) =>
      `${chars}/${TEXT_ART_MAX_CHARS} Zeichen · ${lines} ${lines === 1 ? "Zeile" : "Zeilen"}`,
    countTruncated: (lines) =>
      `Der Text passt sich der Breite an: ${lines} ${lines === 1 ? "Zeile" : "Zeilen"} mit Kürzung „…“.`,
    previewAlt: "Titelvorschau",
    previewMeta: (w, h) => `SVG · ${w} × ${h} px`,
    cancel: "Abbrechen",
    apply: "Anwenden",
    footHint: "Das Label wird als bearbeitbares TextArt gespeichert (SVG mit echtem Text).",
  },
};

/** Icono mínimo de alineación (tres barras) para los botones del grupo. */
function AlignGlyph({ align }: { align: TextArtAlign }): JSX.Element {
  const bars =
    align === "left"
      ? ["M3 6h18", "M3 12h12", "M3 18h15"]
      : align === "right"
        ? ["M3 6h18", "M9 12h12", "M6 18h15"]
        : ["M3 6h18", "M6 12h12", "M4.5 18h15"];
  return (
    <svg
      className="textart-align-glyph"
      viewBox="0 0 24 24"
      width="15"
      height="15"
      aria-hidden="true"
      focusable="false"
    >
      {bars.map((d) => (
        <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ))}
    </svg>
  );
}

/**
 * Diálogo modal de TextArt. Con `open=false` no renderiza nada; al abrir monta
 * un panel nuevo (estado limpio desde `initial`) en un portal sobre <body>.
 */
export function TextArtDialog({
  open,
  lang,
  initial,
  title,
  onCancel,
  onApply,
}: TextArtDialogProps): JSX.Element | null {
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <TextArtDialogPanel
      lang={lang}
      initial={initial}
      title={title}
      onCancel={onCancel}
      onApply={onApply}
    />,
    document.body,
  );
}

interface PanelProps {
  lang: Lang;
  initial: EnramadaTextArt;
  title?: string;
  onCancel: () => void;
  onApply: (art: EnramadaTextArt) => void;
}

function TextArtDialogPanel({ lang, initial, title, onCancel, onApply }: PanelProps): JSX.Element {
  const T = cxPick<TextArtUi>(UI, lang);
  const titleId = useId();
  const leadId = useId();

  /* Borrador inicial calculado una sola vez: el panel se remonta en cada
   * apertura. Se respeta un texto vacío explícito para poder escribir. */
  const [base] = useState<EnramadaTextArt>(() => {
    const cleaned = cleanEnramadaTextArt(initial);
    if (!cleaned) return defaultEnramadaTextArt(undefined, normLang(lang));
    const raw = normalizeTextArtText((initial as { text?: unknown }).text).text;
    return { ...cleaned, text: raw, locale: coreLang5(lang) };
  });

  const [presetId, setPresetId] = useState<TextArtPresetId>(base.presetId);
  const [text, setText] = useState(base.text);
  const [fontSize, setFontSize] = useState(base.fontSize);
  const [width, setWidth] = useState(base.width);
  const [colors, setColors] = useState<TextArtColors>(() => ({ ...base.colors }));
  const [align, setAlign] = useState<TextArtAlign>(
    base.align ?? textArtPreset(base.presetId).align,
  );

  const def = textArtPreset(presetId);
  const presetName = cxFlat(def.name, lang);
  const presetDescription = cxFlat(def.description, lang);
  const presetColors = textArtPresetColors(presetId);
  const primaryValue = colors.primary ?? presetColors.primary;
  const secondaryValue = colors.secondary ?? presetColors.secondary;

  const normalizedTyped = useMemo(() => normalizeTextArtText(text), [text]);
  const hasText = normalizedTyped.text.length > 0;

  /* El SVG que se ve es exactamente el que recibirá `onApply`. */
  const art = useMemo<EnramadaTextArt>(
    () => ({
      presetId,
      text,
      locale: coreLang5(lang),
      fontSize,
      width,
      colors: cleanTextArtColors(colors),
      align,
    }),
    [presetId, text, lang, fontSize, width, colors, align],
  );
  const previewSrc = useMemo(() => textArtDataUrl(art), [art]);
  const measured = useMemo(() => textArtMeasure(art), [art]);
  const previewBg = useMemo(() => textArtPreviewBackground(art), [art]);

  /* Miniaturas de la galería: el nombre del preset como texto de muestra. */
  const thumbs = useMemo(
    () =>
      TEXT_ART_PRESETS.map((item) => {
        const itemDef = textArtPreset(item.id);
        const name = cxFlat(item.name, lang);
        const thumbArt: EnramadaTextArt = {
          presetId: item.id,
          text: name,
          locale: coreLang5(lang),
          fontSize: itemDef.baseFontSize,
          width: 600,
          colors: {},
          align: "center",
        };
        return {
          id: item.id,
          name,
          description: cxFlat(itemDef.description, lang),
          bg: textArtPreviewBackground(thumbArt),
          src: textArtDataUrl(thumbArt),
        };
      }),
    [lang],
  );

  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  const overlayDown = useRef(false);

  /* Esc y clic fuera cancelan; Tab queda atrapado dentro del diálogo y el
   * foco vuelve al disparador al desmontar. Las teclas no salen al lienzo. */
  useEffect(() => {
    const prev =
      typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent): void => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        cancelRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
        /* sin foco previo */
      }
    };
  }, []);

  const choosePreset = (id: TextArtPresetId): void => {
    const nextDef = textArtPreset(id);
    setPresetId(id);
    setFontSize(nextDef.baseFontSize);
    setAlign(nextDef.align);
  };

  const setColor = (key: "primary" | "secondary", value: string): void => {
    const hex = normalizeTextArtColor(value);
    if (!hex) return;
    setColors((current) => ({ ...current, [key]: hex }));
  };

  const clampRange = (raw: string, min: number, max: number, fallback: number): number => {
    const next = Number(raw);
    if (!Number.isFinite(next)) return fallback;
    return Math.min(max, Math.max(min, Math.round(next)));
  };

  const handleApply = (): void => {
    if (!hasText) return;
    const cleaned = cleanEnramadaTextArt({ ...art, text: normalizedTyped.text, locale: coreLang5(lang) });
    onApply(cleaned ?? defaultEnramadaTextArt(normalizedTyped.text, normLang(lang)));
  };

  return (
    <div
      className="textart-overlay"
      data-testid="textart-overlay"
      onPointerDown={(e) => {
        overlayDown.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        /* Clic fuera: con pointerdown previo sobre el velo o clic sintético. */
        const outside = e.target === e.currentTarget;
        if (outside && (overlayDown.current || e.detail === 0)) cancelRef.current();
        overlayDown.current = false;
      }}
    >
      <div
        className="textart-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={leadId}
        data-testid="textart-dialog"
        ref={panelRef}
        tabIndex={-1}
      >
        <header className="textart-head">
          <div className="textart-head-text">
            <span className="textart-kicker">{T.kicker}</span>
            <h2 className="textart-title" id={titleId}>
              {title ?? T.title}
            </h2>
          </div>
          <button
            type="button"
            className="textart-x"
            data-testid="textart-close"
            aria-label={T.close}
            title={T.close}
            onClick={() => cancelRef.current()}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
              <path
                d="M6 6l12 12M18 6L6 18"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="textart-body">
          <p className="textart-lead" id={leadId}>
            {T.lead}
          </p>

          <div
            className="textart-presets"
            role="group"
            aria-label={T.presetsLabel}
            data-testid="textart-presets"
          >
            {thumbs.map((thumb) => {
              const on = thumb.id === presetId;
              return (
                <button
                  key={thumb.id}
                  type="button"
                  className={`textart-preset${on ? " is-on" : ""}`}
                  aria-pressed={on}
                  title={thumb.description}
                  data-testid={`textart-preset-${thumb.id}`}
                  onClick={() => choosePreset(thumb.id)}
                >
                  <span className="textart-preset-thumb" style={{ backgroundColor: thumb.bg }}>
                    <img src={thumb.src} alt="" draggable={false} />
                  </span>
                  <span className="textart-preset-name">{thumb.name}</span>
                </button>
              );
            })}
          </div>

          <div className="textart-main">
            <div className="textart-editor">
              <label className="textart-field">
                <span className="textart-label">{T.textLabel}</span>
                <textarea
                  className="textart-textarea"
                  data-testid="textart-text"
                  rows={3}
                  value={text}
                  maxLength={TEXT_ART_MAX_CHARS}
                  placeholder={T.textPlaceholder}
                  spellCheck={false}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <p className="textart-count" data-testid="textart-count" aria-live="polite">
                {measured.truncated
                  ? T.countTruncated(measured.lineCount)
                  : T.count(normalizedTyped.chars, measured.lineCount)}
              </p>

              <label className="textart-range">
                <span>
                  {T.fontSize}{" "}
                  <b data-testid="textart-fontsize-value">{fontSize} px</b>
                </span>
                <input
                  type="range"
                  data-testid="textart-fontsize"
                  min={TEXT_ART_FONT_SIZE_MIN}
                  max={TEXT_ART_FONT_SIZE_MAX}
                  step={2}
                  value={fontSize}
                  aria-label={T.fontSize}
                  aria-valuetext={`${fontSize} px`}
                  onChange={(e) =>
                    setFontSize(
                      clampRange(e.target.value, TEXT_ART_FONT_SIZE_MIN, TEXT_ART_FONT_SIZE_MAX, fontSize),
                    )
                  }
                />
              </label>

              <label className="textart-range">
                <span>
                  {T.width} <b data-testid="textart-width-value">{width} px</b>
                </span>
                <input
                  type="range"
                  data-testid="textart-width"
                  min={TEXT_ART_WIDTH_MIN}
                  max={TEXT_ART_WIDTH_MAX}
                  step={20}
                  value={width}
                  aria-label={T.width}
                  aria-valuetext={`${width} px`}
                  onChange={(e) =>
                    setWidth(clampRange(e.target.value, TEXT_ART_WIDTH_MIN, TEXT_ART_WIDTH_MAX, width))
                  }
                />
              </label>

              <div
                className="textart-colors"
                role="group"
                aria-label={T.colorsLabel}
                data-testid="textart-colors"
              >
                <label className="textart-color">
                  <span className="textart-label">
                    {T.primary} <em>{primaryValue}</em>
                  </span>
                  <input
                    type="color"
                    data-testid="textart-primary"
                    value={primaryValue}
                    aria-label={T.primary}
                    onChange={(e) => setColor("primary", e.target.value)}
                  />
                </label>
                <label className="textart-color">
                  <span className="textart-label">
                    {T.secondary} <em>{secondaryValue}</em>
                  </span>
                  <input
                    type="color"
                    data-testid="textart-secondary"
                    value={secondaryValue}
                    aria-label={T.secondary}
                    onChange={(e) => setColor("secondary", e.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="textart-btn textart-colors-reset"
                  data-testid="textart-colors-reset"
                  disabled={!colors.primary && !colors.secondary}
                  title={T.colorsReset}
                  onClick={() => setColors({})}
                >
                  {T.colorsReset}
                </button>
              </div>
              <p className="textart-hint">{T.colorsHint}</p>

              <div className="textart-align-row">
                <span className="textart-label">{T.alignLabel}</span>
                <div className="textart-align" role="group" aria-label={T.alignLabel}>
                  {ALIGNMENTS.map((option) => {
                    const on = align === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`textart-align-btn${on ? " is-on" : ""}`}
                        data-testid={`textart-align-${option}`}
                        aria-pressed={on}
                        title={T.alignName[option]}
                        onClick={() => setAlign(option)}
                      >
                        <AlignGlyph align={option} />
                        <span>{T.alignName[option]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="textart-preview-col">
              <div
                className="textart-preview-frame"
                data-testid="textart-preview-frame"
                style={{ backgroundColor: previewBg }}
              >
                <img
                  className="textart-preview-img"
                  data-testid="textart-preview"
                  data-preset={presetId}
                  data-align={align}
                  data-fontsize={fontSize}
                  data-width={width}
                  src={previewSrc}
                  alt={T.previewAlt}
                  draggable={false}
                />
              </div>
              <div className="textart-preview-meta">
                <span className="textart-preview-name">{presetName}</span>
                <span className="textart-preview-size" data-testid="textart-size-info">
                  {T.previewMeta(measured.width, measured.height)}
                </span>
              </div>
              <p className="textart-preview-desc">{presetDescription}</p>
            </div>
          </div>
        </div>

        <footer className="textart-foot">
          <span className="textart-foot-hint">{T.footHint}</span>
          <button
            type="button"
            className="textart-btn"
            data-testid="textart-cancel"
            onClick={() => cancelRef.current()}
          >
            {T.cancel}
          </button>
          <button
            type="button"
            className="textart-btn textart-btn-primary"
            data-testid="textart-apply"
            disabled={!hasText}
            title={hasText ? T.apply : T.textLabel}
            onClick={handleApply}
          >
            {T.apply}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default TextArtDialog;
