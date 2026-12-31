import type { MouseEvent as ReactMouseEvent } from "react";
import {
  ENRAMADA_LINK_TEXT_SIZE_DEFAULT,
  ENRAMADA_LINK_TEXT_SIZE_MAX,
  ENRAMADA_LINK_TEXT_SIZE_MIN,
  cleanEnramadaLinkTextSize,
} from "../../core/linkText";
import { linkTextSizeLabels } from "../linkTextSizeLabels";

export interface LinkTextSizeControlProps {
  /** Tamaño manual actual (`undefined` = Auto). */
  value: number | undefined;
  /** Tamaño automático en px del acabado activo (para indicador y primer paso). */
  autoPx?: number;
  lang: string | null | undefined;
  /** Prefijo de testids: raíz, `-dec`, `-value`, `-inc`, `-auto`. */
  testIdPrefix: string;
  /** true para relaciones cruzadas (etiquetas accesibles propias). */
  forRelationship?: boolean;
  /** `size` en px (8..48) o `null` para Auto. */
  onChange: (size: number | null) => void;
  /** Variante compacta para barras flotantes. */
  compact?: boolean;
  className?: string;
}

function clampPx(v: number): number {
  return Math.max(ENRAMADA_LINK_TEXT_SIZE_MIN, Math.min(ENRAMADA_LINK_TEXT_SIZE_MAX, Math.round(v)));
}

export function LinkTextSizeControl({
  value,
  autoPx,
  lang,
  testIdPrefix,
  forRelationship,
  onChange,
  compact,
  className,
}: LinkTextSizeControlProps): JSX.Element {
  const L = linkTextSizeLabels(lang);
  const custom = cleanEnramadaLinkTextSize(value);
  const baseAuto =
    typeof autoPx === "number" && Number.isFinite(autoPx) && autoPx > 0
      ? clampPx(autoPx)
      : ENRAMADA_LINK_TEXT_SIZE_DEFAULT;
  const shown = custom ?? baseAuto;
  const isAuto = custom === undefined;

  const stop = (e: ReactMouseEvent): void => {
    e.stopPropagation();
  };

  return (
    <div
      className={`link-size-ctl${compact ? " is-compact" : ""}${className ? ` ${className}` : ""}`}
      data-testid={testIdPrefix}
      data-size={custom ?? ""}
      data-auto={isAuto ? "1" : "0"}
      data-shown-px={shown}
      role="group"
      aria-label={L.groupLabel}
      title={L.groupLabel}
      onPointerDown={stop}
      onMouseDown={stop}
      onClick={stop}
      onDoubleClick={stop}
    >
      <button
        type="button"
        className="link-size-ctl-btn"
        data-testid={`${testIdPrefix}-dec`}
        aria-label={forRelationship ? L.decRelAria : L.decAria}
        title={forRelationship ? L.decRelAria : L.decAria}
        disabled={shown <= ENRAMADA_LINK_TEXT_SIZE_MIN}
        onClick={() => onChange(Math.max(ENRAMADA_LINK_TEXT_SIZE_MIN, shown - 1))}
      >
        {L.dec}
      </button>
      <span
        className={`link-size-ctl-val${isAuto ? " is-auto" : ""}`}
        data-testid={`${testIdPrefix}-value`}
        aria-label={forRelationship ? L.valueRelAria : L.valueAria}
        title={isAuto ? L.autoTitle : L.groupLabel}
      >
        {shown}
        <span className="link-size-ctl-unit"> px</span>
      </span>
      <button
        type="button"
        className="link-size-ctl-btn"
        data-testid={`${testIdPrefix}-inc`}
        aria-label={forRelationship ? L.incRelAria : L.incAria}
        title={forRelationship ? L.incRelAria : L.incAria}
        disabled={shown >= ENRAMADA_LINK_TEXT_SIZE_MAX}
        onClick={() => onChange(Math.min(ENRAMADA_LINK_TEXT_SIZE_MAX, shown + 1))}
      >
        {L.inc}
      </button>
      <button
        type="button"
        className={`link-size-ctl-auto${isAuto ? " is-on" : ""}`}
        data-testid={`${testIdPrefix}-auto`}
        aria-label={`${L.auto}: ${L.autoTitle}`}
        aria-pressed={isAuto}
        title={L.autoTitle}
        disabled={isAuto}
        onClick={() => onChange(null)}
      >
        {L.auto}
      </button>
    </div>
  );
}
