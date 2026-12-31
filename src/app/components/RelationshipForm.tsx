import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";import { ENRAMADA_MAX_LINK_TEXT, ENRAMADA_RELATIONSHIP_BEND_MAX, ENRAMADA_RELATIONSHIP_BEND_MIN, ENRAMADA_RELATIONSHIP_BEND_POS_MAX, ENRAMADA_RELATIONSHIP_BEND_POS_MIN, ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MAX, ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MIN, ENRAMADA_RELATIONSHIP_LABEL_T_MAX, ENRAMADA_RELATIONSHIP_LABEL_T_MIN, ENRAMADA_RELATIONSHIP_TYPES, cleanEnramadaLinkText, isEnramadaRelationshipType, relationshipTypeLabel, type EnramadaRelationship, type EnramadaRelationshipArrow, type EnramadaRelationshipOptions, type EnramadaRelationshipPatch, type EnramadaRelationshipStyle, type EnramadaRelationshipType } from "../../core/model";import { nearestPointOnPolyline, cleanEnramadaLinkTextSize } from "../../core/linkText";import { LinkTextSizeControl } from "./LinkTextSizeControl";import { linkTextSizeLabels } from "../linkTextSizeLabels";import { tf, type Lang, type Strings } from "../../strings";import { useStrings } from "../store";import { cxT , normLang} from "../../i18n/cx";
import { Icon } from "./Icon";

/* ------------------------------------------------------------------ */
/* Helpers puros                                                       */
/* ------------------------------------------------------------------ */

const REL_TYPE_LABEL_FR: Record<EnramadaRelationshipType, string> = {
  causa: "Cause",
  depende: "Dépend de",
  contradice: "Contredit",
  ejemplo: "Exemple",
  refuerza: "Renforce",
  secuencia: "Mène à",
  riesgo: "Risque",
  parte: "Fait partie de",
  otro: "Relation",
};

const REL_TYPE_LABEL_DE: Record<EnramadaRelationshipType, string> = {
  causa: "Ursache",
  depende: "Hängt ab von",
  contradice: "Widerspricht",
  ejemplo: "Beispiel",
  refuerza: "Verstärkt",
  secuencia: "Führt zu",
  riesgo: "Risiko",
  parte: "Teil von",
  otro: "Beziehung",
};

/** Etiqueta del tipo de relación en los cinco idiomas (fr/de locales. */
function relTypeLabel(id: EnramadaRelationshipType, lang: Lang): string { const n = normLang(lang); if (n === "fr") return REL_TYPE_LABEL_FR[id]; if (n === "de") return REL_TYPE_LABEL_DE[id]; return relationshipTypeLabel(id, n) ?? id; }

/** Borrador editable de una relación (formulario de creación y edición). */
export interface RelFormDraft {
  type: EnramadaRelationshipType;
  label: string;
  style: EnramadaRelationshipStyle;
  /** `"end"` = flecha final (defecto); `"both"` = ambas; `"none"` = ninguna. */
  arrow: EnramadaRelationshipArrow;
  width: number;
  labelRepeat: number;
  /** Posición de la etiqueta 0.02..0.98; `null` = automática. */
  labelT: number | null;
  /** Tamaño explícito de la etiqueta en px (8..48); `null` = automático. */
  linkTextSize: number | null;
}

/** Tipo por defecto al crear: `otro` («Relación») con texto libre opcional. */
export const REL_FORM_DEFAULT_TYPE: EnramadaRelationshipType = "otro";
/** Chips de trazo del formulario (Discontinuo · Sólido · Punteado). */
export const REL_FORM_STYLE_CHOICES = ["dash", "arc", "dotted"] as const;
/** Grosor seleccionable (multiplicador 1..3). */
export const REL_FORM_WIDTH_CHOICES = [1, 1.5, 2, 2.5, 3] as const;
/** Anclaje del formulario en px locales del escenario. */
export interface RelFormAnchor {
  left: number;
  top: number;
  stageW: number;
  stageH: number;
}

const REL_FORM_W = 304;
const REL_FORM_EST_H = 434;
const REL_FORM_EDGE = 8;

function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function roundTo(v: number, digits: number): number {
  const f = 10 ** digits;
  const r = Math.round(v * f) / f;
  return r === 0 ? 0 : r;
}

/** Borrador inicial de creación: `otro`, texto vacío, punteado, flecha final, 1×, sin repetición. */
export function defaultRelFormDraft(): RelFormDraft {
  return {
    type: REL_FORM_DEFAULT_TYPE,
    label: "",
    style: "dotted",
    arrow: "end",
    width: 1,
    labelRepeat: 1,
    labelT: null,
    linkTextSize: null,
  };
}

/** Borrador inicial de edición a partir de la relación real. */
export function relFormDraftFromRel(rel: EnramadaRelationship): RelFormDraft {
  const type = isEnramadaRelationshipType(rel.type) ? rel.type : REL_FORM_DEFAULT_TYPE;
  return {
    type,
    label: rel.label ?? "",
    style: rel.style ?? "arc",
    arrow: rel.arrow ?? "end",
    width: clampRelWidth(rel.width),
    labelRepeat: clampRelRepeat(typeof rel.labelRepeat === "number" ? rel.labelRepeat : 1),
    labelT:
      typeof rel.labelT === "number" && Number.isFinite(rel.labelT) ? clampRelLabelT(rel.labelT) : null,
    linkTextSize: cleanEnramadaLinkTextSize(rel.linkTextSize) ?? null,
  };
}

/** Repeticiones acotadas 1..6 (entero). */
export function clampRelRepeat(n: number): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return 1;
  return clampNum(Math.round(n), ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MIN, ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MAX);
}

/** Posición de etiqueta acotada 0.02..0.98 (3 decimales). */
export function clampRelLabelT(t: number): number {
  if (typeof t !== "number" || !Number.isFinite(t)) return 0.5;
  return roundTo(clampNum(t, ENRAMADA_RELATIONSHIP_LABEL_T_MIN, ENRAMADA_RELATIONSHIP_LABEL_T_MAX), 3);
}

/** Grosor normalizado 0.5..3 (2 decimales); basura → 1. */
export function clampRelWidth(w: unknown): number {
  if (typeof w !== "number" || !Number.isFinite(w)) return 1;
  return roundTo(clampNum(w, 0.5, 3), 2);
}

/**
 * Etiqueta final de una relación creada desde el formulario: texto limpio o,
 * si está vacío, la etiqueta del tipo en `lang` (nunca vacía).
 */
export function relFormFinalLabel(draft: Pick<RelFormDraft, "label" | "type">, lang: Lang): string {
  const clean = cleanEnramadaLinkText(draft.label) ?? "";
  if (clean) return clean;
  return (
    relTypeLabel(draft.type, lang) ||
    (cxT(lang, "Relación", "Relationship", "Relação", "Relation", "Beziehung"))
  );
}

/** Opciones de alta (`addRelationship`) a partir del borrador; `null` limpia lo canónico. */
export function relFormCreateOptions(draft: RelFormDraft, lang: Lang): EnramadaRelationshipOptions {
  const repeat = clampRelRepeat(draft.labelRepeat);
  const single = repeat <= 1;
  const w = clampRelWidth(draft.width);
  return {
    type: isEnramadaRelationshipType(draft.type) ? draft.type : REL_FORM_DEFAULT_TYPE,
    label: relFormFinalLabel(draft, lang),
    style: draft.style,
    arrow: draft.arrow === "end" ? null : draft.arrow,
    width: w === 1 ? null : w,
    labelRepeat: single ? null : repeat,
    labelT: single && draft.labelT != null ? clampRelLabelT(draft.labelT) : null,
    linkTextSize: cleanEnramadaLinkTextSize(draft.linkTextSize) ?? null,
  };
}

/** Relación provisional (sin etiqueta) para previsualizar el borrador en el lienzo. */
export function relFormPreviewRel(from: string, to: string, draft: RelFormDraft): EnramadaRelationship {
  const repeat = clampRelRepeat(draft.labelRepeat);
  const single = repeat <= 1;
  const w = clampRelWidth(draft.width);
  const size = cleanEnramadaLinkTextSize(draft.linkTextSize);
  return {
    id: "rel-preview",
    from,
    to,
    type: isEnramadaRelationshipType(draft.type) ? draft.type : REL_FORM_DEFAULT_TYPE,
    style: draft.style,
    ...(draft.arrow !== "end" ? { arrow: draft.arrow } : {}),
    ...(w !== 1 ? { width: w } : {}),
    ...(!single ? { labelRepeat: repeat } : {}),
    ...(single && draft.labelT != null ? { labelT: clampRelLabelT(draft.labelT) } : {}),
    ...(size !== undefined ? { linkTextSize: size } : {}),
  };
}

/** Resultado de proyectar el puntero sobre la cuerda p0→p2 (mundo). */
export interface BendDragValue {
  bend: number;
  bendPos: number;
}

/**
 * Convierte la posición del puntero (mundo) en `{ bend, bendPos }` con la MISMA
 * convención que `relationshipCurvePoints`: el control manual es
 * `p0 + (p2−p0)·bendPos + normal(−cy, cx)·bend`, con `bendPos` 0.05..0.95
 * (2 decimales) y `bend` −900..900 (1 decimal).
 */
export function bendFromPointer(
  p0: { x: number; y: number },
  p2: { x: number; y: number },
  wx: number,
  wy: number,
): BendDragValue | null {
  if (!p0 || !p2 || !Number.isFinite(wx) || !Number.isFinite(wy)) return null;
  const cdx = p2.x - p0.x;
  const cdy = p2.y - p0.y;
  const chord = Math.hypot(cdx, cdy);
  if (!(chord > 1e-6)) return null;
  const cx = cdx / chord;
  const cy = cdy / chord;
  const nx = -cy;
  const ny = cx;
  const rx = wx - p0.x;
  const ry = wy - p0.y;
  const along = rx * cx + ry * cy;
  const perp = rx * nx + ry * ny;
  const bendPos = roundTo(
    clampNum(along / chord, ENRAMADA_RELATIONSHIP_BEND_POS_MIN, ENRAMADA_RELATIONSHIP_BEND_POS_MAX),
    2,
  );
  const bend = roundTo(clampNum(perp, ENRAMADA_RELATIONSHIP_BEND_MIN, ENRAMADA_RELATIONSHIP_BEND_MAX), 1);
  return { bend, bendPos };
}

/**
 * `labelT` (0.02..0.98) del punto de la polilínea más cercano al puntero
 * (proyección sobre la polilínea real; `null` si no hay polilínea).
 */
export function labelTFromPointer(
  samples: readonly { x: number; y: number }[],
  wx: number,
  wy: number,
): number | null {
  if (!Array.isArray(samples) || samples.length < 2) return null;
  const near = nearestPointOnPolyline(samples, wx, wy);
  if (!near) return null;
  return clampRelLabelT(near.t);
}

/** ¿El formulario va como hoja inferior (pantallas estrechas / bajas)? */
export function relFormSheetMode(anchor: Pick<RelFormAnchor, "stageW" | "stageH">): boolean {
  return anchor.stageW <= 640 || anchor.stageH <= 480;
}

/**
 * Coloca el popover junto al ancla (a un lado, volteando si no cabe y
 * clampeando al escenario). En modo hoja devuelve `sheet: true` (CSS lo fija
 * abajo, a todo el ancho).
 */
export function relFormPlacement(
  anchor: RelFormAnchor,
  h: number,
): { left: number; top: number; sheet: boolean } {
  const { left, top, stageW, stageH } = anchor;
  if (relFormSheetMode(anchor)) return { left: 0, top: 0, sheet: true };
  const margin = REL_FORM_EDGE;
  const w = Math.min(REL_FORM_W, Math.max(220, stageW - 2 * margin));
  const height = Math.max(120, Number.isFinite(h) && h > 0 ? h : REL_FORM_EST_H);
  let x = left + 26;
  if (x + w > stageW - margin) x = left - 26 - w;
  if (x < margin) x = clampNum(left - w / 2, margin, Math.max(margin, stageW - margin - w));
  let y = top - height * 0.38;
  y = clampNum(y, margin, Math.max(margin, stageH - margin - height));
  return { left: Math.round(x), top: Math.round(y), sheet: false };
}

/* ------------------------------------------------------------------ */
/* Componente                                                          */
/* ------------------------------------------------------------------ */

export type RelationshipFormProps =
  | {
      mode: "create";
      lang: Lang;
      anchor: RelFormAnchor;
      fromTitle: string;
      toTitle: string;
      draft: RelFormDraft;
      /** Si > 0, ignora clics sintéticos (capture) hasta ese instante: la hoja
       *  móvil se abre en pointerup y el click del mismo tap caería sobre ella. */
      guardUntil?: number;
      onDraftChange: (patch: Partial<RelFormDraft>) => void;
      onSave: () => void;
      onCancel: () => void;
    }
  | {
      mode: "edit";
      lang: Lang;
      anchor: RelFormAnchor;
      fromTitle: string;
      toTitle: string;
      rel: EnramadaRelationship;
      onUpdate: (patch: EnramadaRelationshipPatch, coalesceKey?: string) => void;
      onResetCurve: () => void;
      onResetLabel: () => void;
      onDelete: () => void;
      onClose: () => void;
    };

function stopEvt(e: { stopPropagation: () => void }): void {
  e.stopPropagation();
}

function cutTitle(s: string, max = 24): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return t.slice(0, Math.max(1, max - 1)).trimEnd() + "…";
}

function styleChoiceLabel(style: string, R: Strings["relate"]): string {
  if (style === "dash") return R.styleDash;
  if (style === "dotted") return R.styleDotted;
  return R.styleArc;
}

function arrowChoiceLabel(arrow: EnramadaRelationshipArrow, R: Strings["relate"]): string {
  if (arrow === "both") return R.arrowBoth;
  if (arrow === "none") return R.arrowNone;
  return R.arrowEnd;
}

export function RelationshipForm(props: RelationshipFormProps): JSX.Element {
  const S = useStrings();
  const R = S.relate;
  const lang = props.lang;
  const LSize = linkTextSizeLabels(lang);
  const anchor = props.anchor;
  const isEdit = props.mode === "edit";
  const rel: EnramadaRelationship | null = props.mode === "edit" ? props.rel : null;
  const draft: RelFormDraft = props.mode === "edit" ? relFormDraftFromRel(props.rel) : props.draft;
  const repeat = clampRelRepeat(draft.labelRepeat);
  const single = repeat <= 1;
  const widthVal = clampRelWidth(draft.width);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const labelInputRef = useRef<HTMLInputElement | null>(null);
  const guardUntil = props.mode === "create" ? props.guardUntil ?? 0 : 0;
  /* Un tap nuevo en la hoja empieza por pointerdown: ese gesto sí puede pulsar.
   * Sólo se ignora el click sintético del MISMO tap que abrió la hoja (no hubo
   * pointerdown sobre ella). */
  const sawPointerDownRef = useRef(false);
  const onRootPointerDownCapture = (): void => {
    sawPointerDownRef.current = true;
  };
  const onRootClickCapture = (e: { preventDefault: () => void; stopPropagation: () => void }): void => {
    if (guardUntil > 0 && Date.now() < guardUntil && !sawPointerDownRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  const [labelText, setLabelText] = useState<string>(draft.label);
  const [pos, setPos] = useState<{ left: number; top: number; sheet: boolean }>(() =>
    relFormPlacement(anchor, REL_FORM_EST_H),
  );
  /* El ancla queda fija la del punto con el que abrió: mover la etiqueta
   * (`labelT`, repetición, arrastre del rótulo) o la curva no arrastra el form. */
  const openAnchorRef = useRef<{ left: number; top: number }>({ left: anchor.left, top: anchor.top });

  /* Sincroniza el texto si cambia por fuera (undo/redo, cambio de relación) sin pisar el tecleo. */
  useEffect(() => {
    const el = labelInputRef.current;
    if (el && typeof document !== "undefined" && document.activeElement === el) return;
    setLabelText(draft.label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.label]);

  /* Colocación medida al abrir (popover u hoja inferior); después sólo re-clampea
   * si cambia el tamaño del escenario o la altura del propio formulario. */
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const place = (): void => {
      const openAnchor = openAnchorRef.current;
      const next = relFormPlacement(
        { left: openAnchor.left, top: openAnchor.top, stageW: anchor.stageW, stageH: anchor.stageH },
        el.offsetHeight || REL_FORM_EST_H,
      );
      setPos((prev) =>
        prev.sheet === next.sheet && prev.left === next.left && prev.top === next.top ? prev : next,
      );
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [anchor.stageW, anchor.stageH]);

  const widthChoices = useMemo(() => {
    const list: number[] = [...REL_FORM_WIDTH_CHOICES];
    if (!list.includes(widthVal)) list.push(widthVal);
    return list.sort((a, b) => a - b);
  }, [widthVal]);

  /** Aplica un cambio de campo: en edición lo traduce a `updateRelationship` coalescido. */
  const patchDraft = (patch: Partial<RelFormDraft>, key?: string): void => {
    if (props.mode === "edit") {
      const p: EnramadaRelationshipPatch = {};
      if (patch.type !== undefined) p.type = patch.type;
      if (patch.style !== undefined) p.style = patch.style;
      if (patch.arrow !== undefined) p.arrow = patch.arrow === "end" ? null : patch.arrow;
      if (patch.width !== undefined) {
        const w = clampRelWidth(patch.width);
        p.width = w === 1 ? null : w;
      }
      if (patch.labelRepeat !== undefined) {
        const n = clampRelRepeat(patch.labelRepeat);
        p.labelRepeat = n > 1 ? n : null;
      }
      if (patch.labelT !== undefined) {
        p.labelT = patch.labelT === null ? null : clampRelLabelT(patch.labelT);
      }
      if (patch.linkTextSize !== undefined) {
        p.linkTextSize = patch.linkTextSize === null ? null : cleanEnramadaLinkTextSize(patch.linkTextSize) ?? null;
      }
      const ck = key ?? (Object.keys(patch).join(",") || "draft");
      props.onUpdate(p, ck);
      return;
    }
    if (props.mode === "create") props.onDraftChange(patch);
  };

  const onLabelChange = (next: string): void => {
    setLabelText(next);
    if (props.mode === "edit") {
      props.onUpdate({ label: cleanEnramadaLinkText(next) || null }, "label");
    } else if (props.mode === "create") {
      props.onDraftChange({ label: next });
    }
  };

  const close = (): void => {
    if (props.mode === "edit") props.onClose();
    else if (props.mode === "create") props.onCancel();
  };

  const typeLabelNow = relTypeLabel(draft.type, lang) ?? "";
  const placeholder =
    draft.type !== "otro" && typeLabelNow
      ? tf(R.labelPlaceholderType, { type: typeLabelNow })
      : R.labelPlaceholder;
  const title =
    props.mode === "edit"
      ? R.editTitle
      : tf(R.createTitle, { from: cutTitle(props.fromTitle), to: cutTitle(props.toTitle) });
  const subtitle = tf(R.editSubtitle, { from: cutTitle(props.fromTitle, 28), to: cutTitle(props.toTitle, 28) });

  const style: CSSProperties = pos.sheet
    ? { position: "absolute" }
    : {
        position: "absolute",
        left: pos.left,
        top: pos.top,
        width: Math.min(REL_FORM_W, Math.max(220, anchor.stageW - 2 * REL_FORM_EDGE)),
      };

  const onFormKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    /* Esc lo gestiona Stage en captura (cierra el form según prioridad). */
    if (e.key === "Enter" && props.mode === "create" && e.target === labelInputRef.current) {
      e.preventDefault();
      e.stopPropagation();
      props.onSave();
    }
  };

  return (
    <div
      ref={rootRef}
      className={`rel-form${pos.sheet ? " is-sheet" : ""}${isEdit ? " is-edit" : " is-create"}`}
      data-testid="rel-form"
      data-mode={props.mode}
      role="dialog"
      aria-label={R.formAria}
      style={style}
      onPointerDown={stopEvt}
      onPointerDownCapture={onRootPointerDownCapture}
      onPointerMove={stopEvt}
      onPointerUp={stopEvt}
      onPointerCancel={stopEvt}
      onClick={stopEvt}
      onClickCapture={onRootClickCapture}
      onDoubleClick={stopEvt}
      onContextMenu={stopEvt}
      onKeyDown={onFormKeyDown}
    >
      <div className="rel-form-head">
        <div className="rel-form-titles">
          <div className="rel-form-title" data-testid="rel-form-title">
            {title}
          </div>
          <div className="rel-form-sub" title={subtitle}>
            {subtitle}
          </div>
        </div>
        <button
          type="button"
          className="rel-form-x"
          data-testid="rel-form-close"
          aria-label={R.close}
          title={R.close}
          onClick={close}
        >
          <Icon name="close" size={14} />
        </button>
      </div>

      <div className="rel-form-types" role="group" aria-label={R.typeLabel}>
        {ENRAMADA_RELATIONSHIP_TYPES.map((t) => {
          const on = draft.type === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`rel-type-chip${on ? " is-on" : ""}`}
              data-testid={`rel-form-type-${t.id}`}
              aria-pressed={on}
              title={relTypeLabel(t.id, lang)}
              style={{ "--rel-type-color": t.color } as CSSProperties}
              onClick={() => patchDraft({ type: t.id }, "type")}
            >
              <span className="rel-type-dot" style={{ background: t.color }} aria-hidden="true" />
              <span>{relTypeLabel(t.id, lang)}</span>
            </button>
          );
        })}
      </div>

      <input
        ref={labelInputRef}
        type="text"
        className="rel-form-input"
        data-testid="rel-form-label"
        maxLength={ENRAMADA_MAX_LINK_TEXT}
        placeholder={placeholder}
        aria-label={R.labelAria}
        value={labelText}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onLabelChange(e.target.value)}
        onBlur={() => {
          if (props.mode === "edit") {
            setLabelText(rel?.label ?? "");
          } else if (props.mode === "create") {
            const clean = cleanEnramadaLinkText(labelText) ?? "";
            if (clean !== labelText) {
              setLabelText(clean);
              props.onDraftChange({ label: clean });
            }
          }
        }}
      />

      <div className="rel-form-row is-stack" data-testid="rel-form-size-block">
        <span className="rel-field-label">{LSize.groupLabel}</span>
        <LinkTextSizeControl
          testIdPrefix="rel-form-size"
          forRelationship
          lang={lang}
          value={draft.linkTextSize ?? undefined}
          onChange={(s) => patchDraft({ linkTextSize: s }, "linkTextSize")}
        />
      </div>

      <div className="rel-form-row is-stack">
        <span className="rel-field-label">{R.styleLabel}</span>
        <div className="rel-seg" role="group" aria-label={R.styleLabel}>
          {REL_FORM_STYLE_CHOICES.map((st) => {
            const on = draft.style === st;
            return (
              <button
                key={st}
                type="button"
                className={`rel-seg-btn${on ? " is-on" : ""}`}
                data-testid={`rel-form-style-${st}`}
                aria-pressed={on}
                onClick={() => patchDraft({ style: st }, "style")}
              >
                <span className={`rel-stroke-glyph is-${st}`} aria-hidden="true" />
                <span>{styleChoiceLabel(st, R)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rel-form-row">
        <span className="rel-field-label">{R.arrowLabel}</span>
        <div className="rel-seg" role="group" aria-label={R.arrowLabel}>
          {(["end", "both", "none"] as const).map((ar) => {
            const on = draft.arrow === ar;
            return (
              <button
                key={ar}
                type="button"
                className={`rel-seg-btn${on ? " is-on" : ""}`}
                data-testid={`rel-form-arrow-${ar}`}
                aria-pressed={on}
                onClick={() => patchDraft({ arrow: ar }, "arrow")}
              >
                {arrowChoiceLabel(ar, R)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rel-form-grid">
        <label className="rel-form-field">
          <span className="rel-field-label">{R.widthLabel}</span>
          <select
            className="rel-form-select"
            data-testid="rel-form-width"
            aria-label={R.widthLabel}
            value={String(widthVal)}
            onChange={(e) => patchDraft({ width: Number(e.target.value) }, "width")}
          >
            {widthChoices.map((w) => (
              <option key={w} value={String(w)}>
                {w}×
              </option>
            ))}
          </select>
        </label>
        <div className="rel-form-field">
          <span className="rel-field-label">{R.repeatLabel}</span>
          <div
            className="rel-stepper"
            data-testid="rel-form-repeat"
            role="group"
            aria-label={R.repeatAria}
            title={R.repeatAria}
          >
            <button
              type="button"
              className="rel-stepper-btn"
              data-testid="rel-form-repeat-dec"
              aria-label={R.repeatDec}
              title={R.repeatDec}
              disabled={repeat <= ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MIN}
              onClick={() => patchDraft({ labelRepeat: repeat - 1 }, "labelRepeat")}
            >
              <Icon name="minus" size={13} />
            </button>
            <output className="rel-stepper-val" data-testid="rel-form-repeat-value" aria-live="polite">
              {repeat}
            </output>
            <button
              type="button"
              className="rel-stepper-btn"
              data-testid="rel-form-repeat-inc"
              aria-label={R.repeatInc}
              title={R.repeatInc}
              disabled={repeat >= ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MAX}
              onClick={() => patchDraft({ labelRepeat: repeat + 1 }, "labelRepeat")}
            >
              <Icon name="plus" size={13} />
            </button>
          </div>
        </div>
      </div>

      <div className={`rel-form-row rel-form-pos is-stack${single ? "" : " is-off"}`}>
        <span className="rel-field-label">
          {R.labelPos}
          {single && draft.labelT == null ? (
            <em className="rel-form-auto-tag" data-testid="rel-form-label-pos-auto-tag">
              {" "}
              · {R.labelPosAuto}
            </em>
          ) : null}
        </span>
        <input
          type="range"
          className="rel-form-range"
          data-testid="rel-form-label-pos"
          aria-label={R.labelPosAria}
          min={ENRAMADA_RELATIONSHIP_LABEL_T_MIN}
          max={ENRAMADA_RELATIONSHIP_LABEL_T_MAX}
          step={0.01}
          value={draft.labelT ?? 0.5}
          disabled={!single}
          onChange={(e) => patchDraft({ labelT: clampRelLabelT(Number(e.target.value)) }, "labelT")}
        />
      </div>

      {isEdit && rel ? (
        <div className="rel-form-resets">
          <button
            type="button"
            className="rel-form-reset"
            data-testid="rel-form-reset-curve"
            disabled={rel.bend === undefined}
            title={R.resetCurve}
            onClick={() => {
              if (props.mode === "edit") props.onResetCurve();
            }}
          >
            {R.resetCurve}
          </button>
          <button
            type="button"
            className="rel-form-reset"
            data-testid="rel-form-reset-label"
            disabled={rel.labelT === undefined || !single}
            title={R.resetLabel}
            onClick={() => {
              if (props.mode === "edit") props.onResetLabel();
            }}
          >
            {R.resetLabel}
          </button>
        </div>
      ) : null}

      <div className="rel-form-actions">
        {isEdit ? (
          <button
            type="button"
            className="rel-form-btn rel-form-del"
            data-testid="rel-form-delete"
            title={R.deleteBtn}
            onClick={() => {
              if (props.mode === "edit") props.onDelete();
            }}
          >
            <Icon name="trash" size={14} />
            <span>{R.deleteBtn}</span>
          </button>
        ) : null}
        <span className="rel-form-spacer" aria-hidden="true" />
        {!isEdit ? (
          <button
            type="button"
            className="rel-form-btn"
            data-testid="rel-form-cancel"
            onClick={() => {
              if (props.mode === "create") props.onCancel();
            }}
          >
            {R.cancelBtn}
          </button>
        ) : null}
        <button
          type="button"
          className="rel-form-btn is-primary"
          data-testid="rel-form-save"
          onClick={() => {
            if (props.mode === "create") props.onSave();
            else props.onClose();
          }}
        >
          {isEdit ? R.doneBtn : R.createBtn}
        </button>
      </div>
    </div>
  );
}
