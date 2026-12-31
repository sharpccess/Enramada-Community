import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent as ReactDragEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";import { normalizeCaptureCrop, type CaptureCrop } from "../../core/capture";import { applyFormatPreview, type FormatPreview } from "../../core/formatPreview";import { itemNavModeOf, itemNavOrder } from "../../core/itemNav";import { enramadaHitBadge, enramadaHitGroupBadge, enramadaHitGroupHull, enramadaHitNode, enramadaHitTaskFooter, taskBarPctAt, taskFooterBoxOf, type TaskFooterBox } from "../../core/hit";import { ENRAMADA_MAX_BOX_HEIGHT, ENRAMADA_MAX_BOX_WIDTH, ENRAMADA_MAX_TITLE, ENRAMADA_MIN_BOX_WIDTH, dimmedNodeIds, docToMap, enramadaMinBoxHeight, enramadaNodeBox, enramadaNumbering, groupMemberIds, hiddenNodeIds, inheritedLink, isPlateStyle, linkTargetsForSelection, moveNode, moveNodesBy as moveNodesByPure, nodeById, nodesInRect, orderedNodes, rootOf, subtreeIds, taskRollupOf, type EnramadaMap, type EnramadaNode } from "../../core/model";import { ENRAMADA_DEFAULT_LAYOUT, autoLayoutForMap, isEnramadaLayout } from "../../core/layout";import { hitMapElement, updateMapTextArtElement } from "../../core/mapElements";import { defaultEnramadaTextArt } from "../../core/textArt";import { applyOrderedDrop, applyOrderedDropLocal, resolveOrderedDrop, type OrderedDropLine } from "../../core/orderedDrop";import { EnramadaRenderer, enramadaThemeOf, planNodeTitle, type EnramadaPointer, type LinkTextGeometry, type NodeTitlePlan } from "../../core/render";import { ENRAMADA_LINK_TEXT_ART_MIN_ZOOM, clampLinkTextT, cleanEnramadaLinkText, cleanEnramadaLinkTextT, linkTextRunHit, nearestPointOnPolyline } from "../../core/linkText";import { cleanLinkTextGraphic } from "../../core/linkTextGraphic";import { hitRelationship, pointAtPolylineT, relationshipWorldGeometry, type RelationshipGeometry } from "../../core/relationshipPaths";import { relationshipTypeColor } from "../../core/relationshipTypes";import { tf } from "../../strings";import { RelationshipForm, relFormFinalLabel, bendFromPointer, clampRelWidth, defaultRelFormDraft, labelTFromPointer, relFormCreateOptions, relFormPreviewRel, type RelFormDraft } from "./RelationshipForm";import { planSmartArtHeader, SMART_ART_MAX_SUB, SMART_ART_MAX_TEXT, smartArtItemTextPlan, type SmartArt, type SmartArtHeaderPlan, type SmartArtItemTextPlan, type SmartArtRect } from "../../core/smartArt";import { smartArtContentBox } from "../../core/smartArtPhysics";import { BREAKDOWN_FONT_SIZE, BREAKDOWN_FONT_STACK, breakdownLayoutForNode, breakdownMeasureWith, nodeBreakdownOf, type BreakdownLayout } from "../../core/breakdown";import { ENRAMADA_BREAKDOWN_MAX_TEXT } from "../../core/breakdownModel";import { breakdownIconSvg } from "../../core/breakdownIcons";import { moveSmartArtItem, normalizeSmartArtItemEdit, resolveSmartArtItemRects, smartArtDropIndexAt, smartArtEditSignature, smartArtItemIndexAt, smartArtItemKeys, smartArtItemToolPoint, type SmartArtOverlayFrame } from "../../core/smartArtEdit";import { PERF_ACTIVE_FRAME_MS, PERF_AUTO_SLOW_AFTER_MS, PERF_AUTO_VIVA_IDLE_FRAME_MS, PERF_ECO_DPR_CAP, PERF_MAX_ENGINES, PERF_VIEW_DPR_MAX, PERF_VIEW_DPR_MIN, dprCapFor, frameIntervalFor, initialViewDpr, shouldAnimateAmbient, stepViewDpr, type PerfContext, type PerfProfile } from "../../core/perf";import { setEnramadaSelection } from "../../core/selection";import { effectiveAnalysisPerspectives } from "../../core/analysisMetrics";import { groupAnalysisPinsByNode, resolveAnalysisLens, visibleAnalysisBridges, type AnalysisPinGroup, type AnalysisRenderView } from "../../core/analysisRender";
import type { EnramadaAnalysisBridge } from "../../core/analysis";import { seedMorphAt } from "../../core/seedMorph";import { EFFECT_RESIDUAL_MS, effectDurationMs } from "../../core/effects";import { isOrderedPlacementMode, placementModeOf, selectedNodeIds, edgeSelectionOf, edgeSelectionIds } from "../tabs";import { activeTabOf, clampZoom, useActiveTabLive, useApp, useStrings } from "../store";import { addPicturesFromFiles, dataTransferHasImages, imageFilesFromDataTransfer } from "../pictureActions";import { pictureInnerRect } from "../../core/picture";
import { Icon } from "./Icon";import { NodeQuickBar } from "./NodeQuickBar";import { TableroInlineEditor, tableroInlineTargetsFor } from "./TableroInlineEditor";import { isTableroInlineChipKind, tableroInlineChipCoalesceKey, tableroInlineCycleChip, tableroInlineHitTest, type TableroInlineChipKind } from "../../core/tableroInline";import { TextArtDialog } from "./TextArtDialog";import { LinkQuickBar, LinkLabelEditor, RelationshipQuickBar } from "./LinkQuickBar";
import { openInspectorSection } from "../inspectorOpen";

import { beginPhotoDrop, closePhotoLightbox, handleCatalogStageDrop, openPhotoLightbox, photoDropMayHandle } from "../photoCatalogActions";
import { isPhotoCatalogDoc } from "../../core/photoCatalog";import { TaskInlinePopover } from "./TaskInlinePopover";import { withCjkFonts } from "../../i18n/fonts";import { cxT , normLang} from "../../i18n/cx";import { cxFmt } from "../i18nText";

interface Pt {
  x: number;
  y: number;
}

/** Listas vacías estables para la capa de análisis apagada (coste cero). */
const EMPTY_ANALYSIS_BRIDGES: readonly EnramadaAnalysisBridge[] = [];
const EMPTY_PIN_GROUPS: AnalysisPinGroup[] = [];

interface NodeDrag {
  id: string;
  /** Nodos que se mueven juntos: sólo `id` o todo el grupo seleccionado. */
  ids: string[];
  pointerId: number;
  startClientX: number;
  startClientY: number;
  nodeX: number;
  nodeY: number;
  zoom0: number;
  moved: boolean;
  base: EnramadaMap;
  preview: EnramadaMap;
  lastX: number;
  lastY: number;
  reparentId: string | null;
  /** Zona de caída en Ordenado: centro = último hijo; bandas = hermano antes/después. */
  dropPlace: "child" | "before" | "after" | null;
  canReparent: boolean;
  blocked: Set<string>;
  startParentId: string | null;
}

interface MapElDrag {
  id: string;
  pointerId: number;
  mode: "move" | "resize";
  startClientX: number;
  startClientY: number;
  zoom0: number;
  x0: number;
  y0: number;
  w0: number;
  h0: number;
  base: EnramadaMap;
  preview: EnramadaMap;
  lastX: number;
  lastY: number;
  lastW: number;
  lastH: number;
  moved: boolean;
}

interface LabelDrag {
  /** Nodo HIJO dueño de la arista cuyo rótulo se arrastra. */
  nodeId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  zoom0: number;
  moved: boolean;
  /** Polilínea real de la arista (mundo) donde se desliza el rótulo. */
  pts: { x: number; y: number }[];
  arcTotal: number;
  runWidth: number;
  /** Desfase (fracción de arco) entre el centro del rótulo y el puntero al agarrar. */
  offsetT: number;
  /** Fracción 0..1 actual (última válida) y su preview del mapa. */
  t: number;
  lastT: number;
  base: EnramadaMap;
  preview: EnramadaMap;
}

interface PanDrag {
  pointerId: number;
  startX: number;
  startY: number;
  panX: number;
  panY: number;
  moved: boolean;
  raf?: number;
  nextX?: number;
  nextY?: number;
}

/** Rectángulo de selección en curso (coords locales para pintar, mundo para soltar). */
interface MarqueeDrag {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startLocalX: number;
  startLocalY: number;
  startWorldX: number;
  startWorldY: number;
  moved: boolean;
  additive: boolean;
}

interface GroupDrag {
  pointerId: number;
  groupId: string;
  ids: string[];
  startClientX: number;
  startClientY: number;
  zoom0: number;
  base: EnramadaMap;
  preview: EnramadaMap;
  moved: boolean;
  dx: number;
  dy: number;
}

interface SmartResize {
  nodeId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  zoom0: number;
  base: EnramadaMap;
  preview: EnramadaMap;
  moved: boolean;
  startW: number;
  startH: number;
  startX: number;
  startY: number;
  hx: number;
  hy: number;
}

/** Arrastre de un asa lateral de ancho del nodo (`boxWidth`) con preview vivo. */
interface WidthResize {
  nodeId: string;
  pointerId: number;
  side: -1 | 1;
  startClientX: number;
  zoom0: number;
  panX0: number;
  panY0: number;
  stageW: number;
  stageH: number;
  nodeX: number;
  nodeY: number;
  startW: number;
  width: number;
  base: EnramadaMap;
  preview: EnramadaMap;
  moved: boolean;
}

/** Arrastre de un tirador superior/inferior de alto del nodo (`boxHeight`) con
 *  preview vivo (centro fijo, alto simétrico: h = h0 + 2·lado·Δmundo). */
interface HeightResize {
  nodeId: string;
  pointerId: number;
  side: -1 | 1;
  startClientY: number;
  zoom0: number;
  panX0: number;
  panY0: number;
  stageW: number;
  stageH: number;
  nodeX: number;
  nodeY: number;
  startH: number;
  minH: number;
  height: number;
  base: EnramadaMap;
  preview: EnramadaMap;
  moved: boolean;
}

interface SmartItemDrag {
  tabId: string;
  nodeId: string;
  pointerId: number;
  /** Índice del ítem agarrado y destino actual del soltar. */
  index: number;
  from: number;
  to: number;
  startClientX: number;
  startClientY: number;
  /** Diferencia puntero − centro del ítem (mundo) para conservar el agarre. */
  grabDx: number;
  grabDy: number;
  zoom0: number;
  nodeX: number;
  nodeY: number;
  layout: NonNullable<EnramadaNode["smartArt"]>["layout"];
  w: number;
  h: number;
  count: number;
  /** Rectángulos canónicos de los huecos destino. */
  targets: SmartArtRect[];
  moved: boolean;
  lx: number;
  ly: number;
}

interface SmartEditState {
  /** Pestaña dueña de la edición (para reanudar la física en su motor). */
  tabId: string;
  nodeId: string;
  index: number;
  text: string;
  sub: string;
  /** Firma estructural del SmartArt al abrir (layout, caja, posición e ítems). */
  sig: string;
}

/** Edición in-place de un chip del desglose rápido (texto del ítem). */
interface BreakdownEditState {
  tabId: string;
  nodeId: string;
  index: number;
  text: string;
}

/** Arrastre de recorte en modo captura (coords locales al stage, px CSS). */
interface CaptureDrag {
  pointerId: number;
  startLocalX: number;
  startLocalY: number;
  moved: boolean;
}

/** Scrub directo sobre la barra del pie de tarea de un nodo (fija el %). */
interface TaskScrub {
  nodeId: string;
  pointerId: number;
  box: TaskFooterBox;
  startClientX: number;
  startClientY: number;
  moved: boolean;
  /** Último % aplicado durante este gesto (-1 = aún ninguno). */
  lastPct: number;
  /** Ya cruzó el 100 % en este gesto (evita repetir la chispa). */
  at100: boolean;
}

/** Ráfaga de chispas DOM al completar una tarea (`enr-task-done`). */
interface TaskSparkBurst {
  id: number;
  left: number;
  top: number;
  parts: Array<{ dx: number; dy: number; rot: number; col: string; size: number; delay: number }>;
}

interface PinchState {
  dist0: number;
  mid0: Pt;
  zoom0: number;
  pan0: Pt;
}

/* ---- «Relacionar»: estado local de gestos y overlays de relaciones ---- */

/** Arrastre en curso del tirador de curva (coordenadas de mundo). */
interface RelBendDrag {
  relId: string;
  pointerId: number;
  /** Extremos reales de la polilínea: p0 = samples[0], p2 = samples[último]. */
  p0: Pt;
  p2: Pt;
  /** Clave de coalescencia POR GESTO: todos los pasos del arrastre = UN Deshacer. */
  key: string;
  lastBend: number | null;
  lastPos: number | null;
  moved: boolean;
  startX: number;
  startY: number;
}

/** Arrastre en curso del tirador de etiqueta (proyección sobre la polilínea). */
interface RelLabelDrag {
  relId: string;
  pointerId: number;
  samples: Pt[];
  key: string;
  lastT: number | null;
  moved: boolean;
  startX: number;
  startY: number;
}

/** Pulsación en modo relacionar (clic o arrastre origen → destino). */
interface RelPress {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  moved: boolean;
}

/** `d` SVG de una polilínea (px de pantalla). */
function polylinePathD(pts: readonly Pt[]): string {
  if (!pts || pts.length === 0) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
  return d;
}

/** Triángulo de punta de flecha en `tip` orientado según `prev` → `tip` (coords pantalla). */
function arrowHeadPoints(tip: Pt, prev: Pt, size: number): string | null {
  const tx0 = tip.x - prev.x;
  const ty0 = tip.y - prev.y;
  const m = Math.hypot(tx0, ty0);
  if (!(m > 1e-6)) return null;
  const tx = tx0 / m;
  const ty = ty0 / m;
  const nx = -ty;
  const ny = tx;
  const half = size * 0.44;
  const bx = tip.x - tx * size;
  const by = tip.y - ty * size;
  return `${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${(bx + nx * half).toFixed(1)},${(by + ny * half).toFixed(1)} ${(bx - nx * half).toFixed(1)},${(by - ny * half).toFixed(1)}`;
}

/** Punto del borde de una caja (mundo) en la dirección centro → (tx, ty) con hueco `gap`. */
function rimPointToward(
  box: { w: number; h: number; r?: number },
  cx: number,
  cy: number,
  tx: number,
  ty: number,
  gap: number,
): Pt | null {
  const dx = tx - cx;
  const dy = ty - cy;
  const dist = Math.hypot(dx, dy);
  if (!(dist > 1)) return null;
  const ux = dx / dist;
  const uy = dy / dist;
  let rd: number;
  const r = typeof box.r === "number" && Number.isFinite(box.r) ? box.r : Math.min(box.w, box.h) / 2;
  if (Math.abs(box.w - box.h) < 0.5) rd = r;
  else {
    const txr = Math.abs(ux) > 1e-3 ? box.w / 2 / Math.abs(ux) : 1e9;
    const tyr = Math.abs(uy) > 1e-3 ? box.h / 2 / Math.abs(uy) : 1e9;
    rd = Math.min(txr, tyr);
  }
  return { x: cx + ux * (rd + gap), y: cy + uy * (rd + gap) };
}

/** Corta la propagación de un evento sintético (los overlays de relación no tocan el lienzo). */
function stopEvt(e: { stopPropagation: () => void }): void {
  e.stopPropagation();
}

/** Consume Escape en captura (antes de los atajos globales de App). */
function consumeEsc(e: KeyboardEvent): void {
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
}

/**
 * Puente de captura que provee `App` alrededor de `<Stage />`: mantiene la
 * firma de `Stage({ tabId, paneIndex })` intacta mientras el modo captura
 * (franja de instrucciones + rectángulo de recorte) y la entrega del rectángulo
 * llegan al escenario. `active` = modo captura; `onRegion` recibe el rectángulo
 * local (px CSS) o `null` para capturar la vista completa.
 */
export interface StageCaptureBridge {
  active: boolean;
  kind?: "image";
  onRegion: (crop: CaptureCrop | null) => void;
}

export const StageCaptureContext = createContext<StageCaptureBridge | null>(null);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** ¿La ventana/documento está oculto? (pausa total del bucle rAF). */
function documentHidden(): boolean {
  return typeof document !== "undefined" && document.visibilityState === "hidden";
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

// ------------------------------------------------------------------ edición WYSIWYG in-place

/** Borrador temporal de edición in-place (título de nodo, ítem SmartArt o chip
 *  de desglose). Vive SOLO en Stage: el renderer pinta el mapa con el borrador
 *  y el documento/historial no se tocan hasta confirmar (un changeset). */
interface InlineDraftState {
  nodeId: string;
  /** Título en edición (texto plano con `\n` reales). */
  title?: string;
  /** Ítem SmartArt en edición (texto + detalle). */
  smart?: { index: number; text: string; sub: string };
  /** Ítem de desglose rápido en edición (texto). */
  breakdown?: { index: number; text: string };
}

/** Aplica el borrador sobre una copia ligera del mapa (inmutable; nunca muta el doc). */
function applyInlineDraft(map: EnramadaMap, draft: InlineDraftState | null): EnramadaMap {
  if (!draft) return map;
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (n.id !== draft.nodeId) return n;
    if (draft.title !== undefined) {
      /* Título vacío/espacios mientras se teclea: marcador invisible de ancho 0
       * para que el auto-ajuste no pinte el «…» de respaldo. */
      const t = draft.title.replace(/\s/g, "") === "" ? "\u200b" : draft.title;
      if (n.title === t) return n;
      changed = true;
      return { ...n, title: t };
    }
    if (draft.smart && n.smartArt) {
      const idx = draft.smart.index;
      if (idx < 0 || idx >= n.smartArt.items.length) return n;
      const items = n.smartArt.items.map((it, i) =>
        i === idx ? { ...it, text: draft.smart!.text, sub: draft.smart!.sub } : it,
      );
      changed = true;
      return { ...n, smartArt: { ...n.smartArt, items } };
    }
    if (draft.breakdown) {
      const items = nodeBreakdownOf(n);
      const idx = draft.breakdown.index;
      if (!items || idx < 0 || idx >= items.length) return n;
      const nextItems = items.map((it, i) =>
        i === idx ? { ...it, text: draft.breakdown!.text.trim() ? draft.breakdown!.text : "\u200b" } : it,
      );
      changed = true;
      return { ...n, breakdown: nextItems };
    }
    return n;
  });
  return changed ? { ...map, nodes } : map;
}

/** Contexto 2D de medición (offscreen) para planes de texto idénticos al renderer. */
let stageMeasureCanvasCtx: CanvasRenderingContext2D | null = null;
function measureCtx2d(): CanvasRenderingContext2D | null {
  if (stageMeasureCanvasCtx) return stageMeasureCanvasCtx;
  if (typeof document === "undefined") return null;
  try {
    const cv = document.createElement("canvas");
    cv.width = 8;
    cv.height = 8;
    stageMeasureCanvasCtx = cv.getContext("2d");
  } catch {
    stageMeasureCanvasCtx = null;
  }
  return stageMeasureCanvasCtx;
}

/** Color con alfa (hex #rgb/#rrggbb → rgba; si no, tal cual). */
function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color ?? "").trim());
  if (!m) return color;
  let s = m[1];
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = parseInt(s, 16);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

/** Ancho (px) del prefijo de numeración con la tipografía real del título. */
function prefixWidthOf(plan: { prefix: string; fontSize: number; weight: number; family: string }): number {
  if (!plan.prefix) return 0;
  const ctx = measureCtx2d();
  if (!ctx) return 0;
  try {
    ctx.save();
    ctx.font = withCjkFonts(`${plan.weight} ${plan.fontSize}px ${plan.family}`);
    const w = ctx.measureText(plan.prefix).width;
    ctx.restore();
    return Number.isFinite(w) ? w : 0;
  } catch {
    return 0;
  }
}

interface EditorDone {
  onCommit: (value: string) => void;
  onCancel: () => void;
  onInsertChild: (value: string) => void;
}

/** Overlay transparente del título de un nodo: el texto REAL lo pinta el
 *  renderer con el borrador (misma tipografía, halo, número, icono y saltos de
 *  línea); este textarea solo aporta cursor/selección y teclado. */
function NodeTitleEditor({
  style,
  label,
  value,
  lines,
  boxW,
  boxH,
  zoom,
  nodeCx,
  nodeCy,
  nodeBoxW,
  nodeBoxH,
  titleCx,
  titleCy,
  onChange,
  onCommit,
  onCancel,
  onInsertChild,
}: {
  style: CSSProperties;
  label: string;
  value: string;
  lines: number;
  boxW: number;
  boxH: number;
  zoom: number;
  nodeCx: number;
  nodeCy: number;
  nodeBoxW: number;
  nodeBoxH: number;
  titleCx: number;
  titleCy: number;
  onChange: (value: string) => void;
} & EditorDone): JSX.Element {
  const ref = useRef<HTMLTextAreaElement>(null);
  const doneRef = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    try {
      el.select();
    } catch {
      try {
        el.setSelectionRange(0, el.value.length);
      } catch {
        // sin selección programática
      }
    }
  }, []);
  const commit = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onCommit(valueRef.current);
  };
  const cancel = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onCancel();
  };
  const insertChild = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onInsertChild(valueRef.current);
  };
  const isInsertKey = (e: { key: string; code?: string; keyCode?: number }): boolean =>
    e.key === "Insert" || e.key === "Ins" || e.code === "Insert" || e.keyCode === 45;
  return (
    <textarea
      ref={ref}
      className="node-editor inplace-editor"
      data-testid="node-editor"
      data-inplace="title"
      data-title-lines={lines}
      data-title-box={`${Math.round(boxW)}x${Math.round(boxH)}`}
      data-node-cx={nodeCx.toFixed(1)}
      data-node-cy={nodeCy.toFixed(1)}
      data-node-w={nodeBoxW.toFixed(1)}
      data-node-h={nodeBoxH.toFixed(1)}
      data-title-cx={titleCx.toFixed(1)}
      data-title-cy={titleCy.toFixed(1)}
      data-zoom={zoom.toFixed(3)}
      style={style}
      value={value}
      maxLength={ENRAMADA_MAX_TITLE}
      rows={Math.max(1, lines)}
      spellCheck={false}
      autoComplete="off"
      wrap="soft"
      aria-label={label}
      aria-multiline="true"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (isInsertKey(e) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          insertChild();
        } else if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          e.preventDefault();
          cancel();
        } else if (e.key === "Tab") {
          e.preventDefault();
          if (e.shiftKey) commit();
          else insertChild();
        }
      }}
      onBlur={() => {
        if (!doneRef.current) commit();
      }}
      onPointerDown={(e) => {
        if (e.button !== 1) e.stopPropagation();
      }}
      onMouseDown={(e) => {
        if (e.button !== 1) e.stopPropagation();
      }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
    />
  );
}

/** Overlay transparente de un ítem SmartArt (título + detalle) sobre la
 *  tarjeta real: el renderer pinta el borrador con la tipografía del layout y
 *  estos campos solo aportan cursor/selección. Sin caja ni fondo. */
function SmartArtItemEditor({
  wrapperStyle,
  titleStyle,
  subStyle,
  text,
  sub,
  textLabel,
  subLabel,
  textRef,
  subRef,
  onChangeText,
  onChangeSub,
  onKeyField,
  onBlurWrapper,
}: {
  wrapperStyle: CSSProperties;
  titleStyle: CSSProperties;
  subStyle: CSSProperties;
  text: string;
  sub: string;
  textLabel: string;
  subLabel: string;
  textRef: RefObject<HTMLInputElement>;
  subRef: RefObject<HTMLInputElement>;
  onChangeText: (value: string) => void;
  onChangeSub: (value: string) => void;
  onKeyField: (e: ReactKeyboardEvent<HTMLInputElement>, field: "text" | "sub") => void;
  onBlurWrapper: () => void;
}): JSX.Element {
  return (
    <div
      className="smart-inline-editor smart-inline-inplace"
      data-testid="smartart-inline-editor"
      data-inplace="smartart"
      style={wrapperStyle}
      onPointerDown={(e) => {
        if (e.button !== 1) e.stopPropagation();
      }}
      onMouseDown={(e) => {
        if (e.button !== 1) e.stopPropagation();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        onBlurWrapper();
      }}
    >
      <input
        ref={textRef}
        type="text"
        className="smart-inline-field smart-inline-title smart-inplace-field"
        data-testid="smartart-inline-text"
        style={titleStyle}
        value={text}
        maxLength={SMART_ART_MAX_TEXT}
        spellCheck={false}
        autoComplete="off"
        aria-label={textLabel}
        onChange={(e) => onChangeText(e.target.value)}
        onKeyDown={(e) => onKeyField(e, "text")}
        onPointerDown={(e) => {
          if (e.button !== 1) e.stopPropagation();
        }}
        onMouseDown={(e) => {
          if (e.button !== 1) e.stopPropagation();
        }}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
      />
      <input
        ref={subRef}
        type="text"
        className="smart-inline-field smart-inline-sub smart-inplace-field"
        data-testid="smartart-inline-sub"
        style={subStyle}
        value={sub}
        maxLength={SMART_ART_MAX_SUB}
        spellCheck={false}
        autoComplete="off"
        aria-label={subLabel}
        onChange={(e) => onChangeSub(e.target.value)}
        onKeyDown={(e) => onKeyField(e, "sub")}
        onPointerDown={(e) => {
          if (e.button !== 1) e.stopPropagation();
        }}
        onMouseDown={(e) => {
          if (e.button !== 1) e.stopPropagation();
        }}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
      />
    </div>
  );
}

/** Overlay píldora IDÉNTICO al chip del desglose rápido (fondo/borde/burbuja
 *  con icono/color/tipografía reales). El renderer omite esa fila mientras se
 *  edita para no duplicar texto; al teclear, la píldora crece en vivo. */
function BreakdownChipEditor({
  pillStyle,
  bubbleStyle,
  iconStyle,
  inputStyle,
  iconSvg,
  text,
  label,
  inputRef,
  onChange,
  onKeyDown,
  onBlurWrapper,
}: {
  pillStyle: CSSProperties;
  bubbleStyle: CSSProperties;
  iconStyle: CSSProperties;
  inputStyle: CSSProperties;
  iconSvg: string;
  text: string;
  label: string;
  inputRef: RefObject<HTMLInputElement>;
  onChange: (value: string) => void;
  onKeyDown: (e: ReactKeyboardEvent<HTMLInputElement>) => void;
  onBlurWrapper: () => void;
}): JSX.Element {
  return (
    <div
      className="breakdown-inline-editor"
      data-testid="breakdown-inline-editor"
      role="group"
      aria-label={label}
      style={pillStyle}
      onPointerDown={(e) => {
        if (e.button !== 1) e.stopPropagation();
      }}
      onMouseDown={(e) => {
        if (e.button !== 1) e.stopPropagation();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        onBlurWrapper();
      }}
    >
      <span className="breakdown-inline-bubble" aria-hidden="true" style={bubbleStyle}>
        <span className="breakdown-inline-icon" aria-hidden="true" style={iconStyle} dangerouslySetInnerHTML={{ __html: iconSvg }} />
      </span>
      <input
        ref={inputRef}
        type="text"
        className="breakdown-inline-input"
        data-testid="breakdown-inline-input"
        style={inputStyle}
        value={text}
        maxLength={ENRAMADA_BREAKDOWN_MAX_TEXT}
        spellCheck={false}
        autoComplete="off"
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          if (e.button !== 1) e.stopPropagation();
        }}
        onMouseDown={(e) => {
          if (e.button !== 1) e.stopPropagation();
        }}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.stopPropagation()}
      />
    </div>
  );
}

// ------------------------------------------------------------------ Stage

interface ViewerChromeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Mide cuánto ocupa el cromo del visor (barra, pista, salir, marca de agua). */
function measureViewerChromeInsets(el: HTMLElement): ViewerChromeInsets {
  const box = el.getBoundingClientRect();
  if (!(box.width > 1) || !(box.height > 1)) return { top: 0, right: 0, bottom: 0, left: 0 };
  const visibleRect = (node: Element | null): DOMRect | null => {
    if (!(node instanceof HTMLElement)) return null;
    const cs = window.getComputedStyle(node);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) return null;
    const r = node.getBoundingClientRect();
    return r.width > 1 && r.height > 1 ? r : null;
  };
  let top = 0;
  const bar = visibleRect(document.querySelector(".demo-viewer .demo-bar"));
  if (bar) top = Math.max(top, bar.bottom - box.top);
  let bottom = 0;
  for (const sel of [".demo-viewer .demo-hint", ".demo-viewer .demo-exit", ".enr-wm-chip", ".enr-watermark"]) {
    const r = visibleRect(document.querySelector(sel));
    if (!r) continue;
    /* CSS del visor sube pista/Salir 44 px cuando hay marca de agua
     * (.demo-hint/.demo-exit bottom: 54 px): reservar la franja desde el
     * primer fit aunque la marca aún no esté montada (autoPresent). */
    const liftsWithWatermark = sel.includes("demo-hint") || sel.includes("demo-exit");
    const bottomOffset = box.bottom - r.bottom;
    const projectedTop = liftsWithWatermark ? r.top - Math.max(0, 54 - bottomOffset) : r.top;
    bottom = Math.max(bottom, box.bottom - projectedTop);
  }
  return {
    top: Math.max(0, Math.min(box.height * 0.75, top)),
    right: 0,
    bottom: Math.max(0, Math.min(box.height * 0.75, bottom)),
    left: 0,
  };
}

export function Stage({ tabId, paneIndex = 0, context = "edit" }: { tabId?: string | null; paneIndex?: number; context?: PerfContext } = {}): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  /* Modo captura (lo provee App por contexto): el arrastre sobre el lienzo
   * dibuja un recorte en vez de seleccionar/mover nodos o hacer marquee. */
  const captureBridge = useContext(StageCaptureContext);
  const captureMode = captureBridge?.active === true;
  const onCaptureRegion = captureBridge?.onRegion;
  /* Ids de pestañas (no la cámara): apilar paneles no debe re-renderizar el Stage. */
  const tabIdsKey = useApp((s) => s.tabs.map((t) => t.id).join("|"));
  const fixedTab = useApp((s) => (tabId ? s.tabs.find((t) => t.id === tabId) ?? null : null));
  const activeTab = useActiveTabLive();
  const tab = fixedTab ?? activeTab;
  const doc = tab.doc;
  const map = useMemo(() => docToMap(doc), [doc]);
  const hidden = useMemo(() => hiddenNodeIds(map), [map]);
  /* --- Análisis IA (capa viva del editor): puentes, lente y pins ------------
   * Sólo se calcula lo mínimo y con la capa encendida; apagada no hay mapas ni
   * triggers. Todo se memoiza por documento/lente para no recalcular por frame
   * (el renderer recibe `analysisView` ya resuelto en `analysisViewRef`). */
  const analysisLayerOn = tab.ui.analysisLayerOn === true;
  const analysisPerspectiveId = tab.ui.analysisPerspective ?? null;
  const analysisDoc = doc.analysis;
  const analysisLens = useMemo(
    () =>
      analysisLayerOn && analysisPerspectiveId
        ? resolveAnalysisLens(effectiveAnalysisPerspectives(doc, lang), analysisPerspectiveId)
        : null,
    [analysisLayerOn, analysisPerspectiveId, doc, lang],
  );
  const analysisHighlightNodes = analysisLens ? analysisLens.nodes : null;
  const analysisBridges = useMemo<readonly EnramadaAnalysisBridge[]>(
    () =>
      analysisLayerOn && analysisDoc && analysisDoc.bridges.length > 0
        ? visibleAnalysisBridges(map)
        : EMPTY_ANALYSIS_BRIDGES,
    [analysisLayerOn, analysisDoc, map],
  );
  const analysisView = useMemo<AnalysisRenderView | undefined>(
    () =>
      analysisLayerOn
        ? { layerOn: true, highlightNodes: analysisHighlightNodes, bridges: analysisBridges }
        : undefined,
    [analysisLayerOn, analysisHighlightNodes, analysisBridges],
  );
  const analysisViewRef = useRef<AnalysisRenderView | undefined>(undefined);
  analysisViewRef.current = analysisView;
  const analysisPins = analysisDoc ? analysisDoc.pins : undefined;
  const analysisPinGroups = useMemo<AnalysisPinGroup[]>(
    () =>
      analysisLayerOn && !captureMode && !tab.present && analysisPins && analysisPins.length > 0
        ? groupAnalysisPinsByNode(analysisPins)
        : EMPTY_PIN_GROUPS,
    [analysisLayerOn, captureMode, tab.present, analysisPins],
  );
  /* Nº de ítems navegables en orden de lectura (◀ ▶ de la barra flotante). */
  const itemNavCount = useMemo(
    () => itemNavOrder(map, { mode: itemNavModeOf(tab.ui.mode) }).length,
    [map, tab.ui.mode],
  );
  const selectedId = tab.selectionId;
  const editingId = tab.ui.editingId;
  const zoom = tab.viewport.zoom;
  const panX = tab.viewport.panX;
  const panY = tab.viewport.panY;
  const fitPending = tab.viewport.fitPending;
  const stageW = useApp((s) => s.stageW);
  const stageH = useApp((s) => s.stageH);
  /* Perfil de rendimiento global (Auto/Alto/Ahorro): cambia cadencia, DPR y ambiente. */
  const perfProfile = useApp((s) => s.perfProfile);
  /* Barra contextual del nodo (solo web): se oculta con menú contextual o diálogo abiertos. */
  const ctxMenuOpen = useApp((s) => s.contextMenu != null);
  const dialogOpen = useApp((s) => s.dialog != null);
  /** Edición inline WYSIWYG del Tablero analítico (sólo contexto `edit`). */
  const [tableroInline, setTableroInline] = useState<{ nodeId: string; tabId: string } | null>(null);
  const tableroInlineRef = useRef<{ nodeId: string; tabId: string } | null>(null);
  tableroInlineRef.current = tableroInline;
  /** Pulsación sobre un chip de tablero en el lienzo (fuera del overlay inline). */
  const tableroChipPressRef = useRef<{
    nodeId: string;
    pointerId: number;
    kind: TableroInlineChipKind;
    filaId?: string;
    colId?: string;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    wasSelected: boolean;
  } | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  /** Fit inicial de visor: tamaño ya encuadrado y si el usuario movió la cámara. */
  const viewerFitRef = useRef<{ tabId: string; w: number; h: number }>({ tabId: "", w: 0, h: 0 });
  const viewerMovedRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const enginesRef = useRef<Map<string, EnramadaRenderer>>(new Map());
  /** Orden LRU de motores (el último es el más reciente): tope `PERF_MAX_ENGINES`. */
  const engineOrderRef = useRef<string[]>([]);
  const rafRef = useRef(0);
  const timerRef = useRef(0);
  const runningRef = useRef(false);
  /** Última interacción/cambio de estado (performance.now): base de la cadencia adaptativa. */
  const lastActiveRef = useRef(0);
  /** Hasta cuándo hay un efecto de revelado animándose (apertura/cierre + cola):
   *  mantiene la cadencia activa en edición aunque el usuario no interactúe. */
  const fxBusyUntilRef = useRef(0);
  /** Visualización ("view"): DPR adaptativo (hasta 2× si el FPS sobra) y su presupuesto de frame. */
  const viewDprRef = useRef(initialViewDpr(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1));
  const viewCostEmaRef = useRef(0);
  const viewFastRef = useRef(0);
  const viewTradeAtRef = useRef(0);
  /** Errores de pintado consecutivos y marca de «ya se registró el aviso». */
  const failRef = useRef(0);
  const errLoggedRef = useRef(false);
  const nodeDragRef = useRef<NodeDrag | null>(null);
  /** Clic limpio en foto de catálogo: abre lightbox tras un pequeño retardo
   * (así el doble clic sigue llegando a la edición inline sin abrirla). */
  const photoClickTimerRef = useRef<number>(0);
  const clearPhotoClickTimer = (): void => {
    if (photoClickTimerRef.current) {
      window.clearTimeout(photoClickTimerRef.current);
      photoClickTimerRef.current = 0;
    }
  };
  useEffect(() => () => clearPhotoClickTimer(), []);
  const mapElDragRef = useRef<MapElDrag | null>(null);
  const [mapElDragUi, setMapElDragUi] = useState<{ id: string; x: number; y: number; w: number; h: number } | null>(null);
  /** TextArt flotante abierto en el diálogo de edición (doble clic o botón lápiz). */
  const [mapElEditId, setMapElEditId] = useState<string | null>(null);
  useEffect(() => {
    setMapElEditId(null);
  }, [tab.id, doc.activeSceneId]);
  const groupDragRef = useRef<GroupDrag | null>(null);
  const smartResizeRef = useRef<SmartResize | null>(null);
  /** Asas laterales de ancho del nodo: arrastre en curso y refs DOM para moverlas en vivo. */
  const widthResizeRef = useRef<WidthResize | null>(null);
  const widthHandleRefs = useRef<{ left: HTMLButtonElement | null; right: HTMLButtonElement | null }>({ left: null, right: null });
  /** Tiradores superior/inferior de alto del nodo (`boxHeight`): arrastre y refs DOM. */
  const heightResizeRef = useRef<HeightResize | null>(null);
  const heightHandleRefs = useRef<{ top: HTMLButtonElement | null; bottom: HTMLButtonElement | null }>({ top: null, bottom: null });
  /** Arrastre físico de un ítem dentro de un SmartArt (reordena al soltar). */
  const smartItemDragRef = useRef<SmartItemDrag | null>(null);
  const finishSmartItemDragRef = useRef<(commit: boolean) => void>(() => {});
  const [smartItemDragUi, setSmartItemDragUi] = useState<{ nodeId: string; index: number } | null>(null);
  const smartDropRef = useRef<HTMLDivElement | null>(null);
  const [smartEdit, setSmartEdit] = useState<SmartEditState | null>(null);
  const smartEditRef = useRef<SmartEditState | null>(null);
  smartEditRef.current = smartEdit;
  const smartEditTextRef = useRef<HTMLInputElement | null>(null);
  const smartEditSubRef = useRef<HTMLInputElement | null>(null);
  /** Edición in-place de un chip del desglose rápido. */
  const [bdEdit, setBdEdit] = useState<BreakdownEditState | null>(null);
  const bdEditRef = useRef<BreakdownEditState | null>(null);
  bdEditRef.current = bdEdit;
  const bdEditInputRef = useRef<HTMLInputElement | null>(null);
  /** Borrador del título del nodo en edición (null = usar el título del doc). */
  const [titleDraft, setTitleDraft] = useState<{ nodeId: string; text: string } | null>(null);
  /** Borrador vigente para el renderer (ref: lo leen closures estables). */
  const inlineDraftRef = useRef<InlineDraftState | null>(null);
  /** Timers pendientes de apertura encadenada del editor en línea SmartArt. */
  const smartEditTimersRef = useRef<number[]>([]);
  /** Botones «×» por ítem SmartArt (overlay imperativo que sigue la escena viva). */
  const smartToolRefs = useRef<Array<HTMLButtonElement | null>>([]);
  /** Última sincronización de overlays SmartArt (la llama el bucle del Stage). */
  const smartOverlaySyncRef = useRef<(eng: EnramadaRenderer | null) => void>(() => {});
  const panRef = useRef<PanDrag | null>(null);
  const marqueeRef = useRef<MarqueeDrag | null>(null);
  const marqueeElRef = useRef<HTMLDivElement | null>(null);
  /** Modo captura: arrastre de recorte en curso y rectángulo DOM que lo dibuja. */
  const captureDragRef = useRef<CaptureDrag | null>(null);
  const captureRectElRef = useRef<HTMLDivElement | null>(null);
  const captureModeRef = useRef(captureMode);
  captureModeRef.current = captureMode;
  /** Tarea inline: scrub en curso sobre la barra del pie (barra/píldora). */
  const taskScrubRef = useRef<TaskScrub | null>(null);
  /** Clic en un chip del desglose rápido en curso (no debe limpiar la selección). */
  const breakdownClickRef = useRef<{ nodeId: string; pointerId: number } | null>(null);
  /** Tarea inline: nodo cuyo popover está abierto (null = cerrado). */
  const [taskPopId, setTaskPopId] = useState<string | null>(null);
  const closeTaskPop = useCallback((): void => setTaskPopId(null), []);
  /** Abre el editor en línea del rótulo de la arista (nodo hijo `nodeId`). */
  const openLinkLabelEdit = useCallback((nodeId: string): void => {
    setTaskPopId(null);
    setLabelEdit({ nodeId });
  }, []);
  /** Abre el editor en línea de la etiqueta de una relación cruzada. */
  const openRelLabelEdit = useCallback((relId: string): void => {
    setTaskPopId(null);
    setLabelEdit({ nodeId: relId, relId });
  }, []);
  const closeLinkLabelEdit = useCallback((): void => setLabelEdit(null), []);
  /** Barra rápida (web): oculta mientras se arrastra un nodo/grupo o se redimensiona un SmartArt
   *  (el arrastre usa preview por rAF y la barra quedaría clavada en la posición vieja). */
  const [quickDrag, setQuickDrag] = useState(false);
  /** true sólo mientras un arrastre de nodo supera el umbral (preview en canvas sin commit):
   *  las asas de tamaño son DOM y quedan clavadas hasta soltar, así que se ocultan. */
  const [nodeDragActive, setNodeDragActive] = useState(false);
  /** Arrastre del rótulo de una arista a lo largo de su polilínea (preview + commit único). */
  const labelDragRef = useRef<LabelDrag | null>(null);
  /** Editor en línea del rótulo del nexo (abierto desde la mini barra o doble clic). */
  const [labelEdit, setLabelEdit] = useState<{ nodeId: string; relId?: string } | null>(null);
  const labelEditRef = useRef<{ nodeId: string; relId?: string } | null>(null);
  labelEditRef.current = labelEdit;
  /** Caché de geometrías de rótulos (hit-test/anclaje): invalida por mapa/motor/UI/zoom. */
  const ltGeomCacheRef = useRef<{
    map: EnramadaMap | null;
    eng: EnramadaRenderer | null;
    key: string;
    pv: unknown;
    geoms: LinkTextGeometry[];
  }>({ map: null, eng: null, key: "", pv: null, geoms: [] });
  /** Chispas DOM de celebración (`enr-task-done`): ráfagas activas + secuencia. */
  const [taskSparks, setTaskSparks] = useState<TaskSparkBurst[]>([]);
  const taskSparkSeqRef = useRef(0);
  const taskSparkTimersRef = useRef<number[]>([]);
  /** Espacio pulsado: convierte el arrastre en el fondo en pan (además del botón central). */
  const spaceHeldRef = useRef(false);
  const pinchRef = useRef<PinchState | null>(null);
  const pointersRef = useRef<Map<number, Pt>>(new Map());
  const hoverRef = useRef<string | null>(null);
  const dropRef = useRef<string | null>(null);
  /** Fantasma de inserción ordenada (caja futura del nodo al soltar sobre un padre). */
  const ghostRef = useRef<{ x: number; y: number; w: number; h: number; shape: "round" | "plate"; label?: string } | null>(null);
  const ghostKeyRef = useRef<string>("");
  /** Línea de inserción entre filas (arrastre ordenado): mundo, la pinta el renderer. */
  const dropLineRef = useRef<OrderedDropLine | null>(null);
  /** Modo del soltado ordenado en curso: "child" (banda central: hacer hijo) o
   *  "reorder" (bandas superior/inferior y huecos). null = sin destino. */
  const dropModeRef = useRef<"child" | "reorder" | null>(null);
  /** Padre destino en modo "child": el renderer le pinta halo + chip «Hijo de …». */
  const dropParentRef = useRef<string | null>(null);
  const pointerRef = useRef<EnramadaPointer>({ x: 0, y: 0, active: false });
  const reducedRef = useRef<boolean>(prefersReducedMotion());
  const profileRef = useRef<PerfProfile>(perfProfile);
  profileRef.current = perfProfile;
  const mapRef = useRef(map);
  mapRef.current = map;
  const kickRef = useRef<() => void>(() => {});
  /** Último `redraw` (sincroniza + pinta + despierta): usado por listeners estables. */
  const redrawRef = useRef<() => void>(() => {});

  /* ---- «Relacionar» (sólo UI): estado efímero del store + borradores locales ---- */
  const relatingFrom = useApp((s) => s.relatingFrom);
  const selectedRelId = useApp((s) => s.selectedRelId);
  const selectedMapElId = useApp((s) => s.selectedMapElId);
  const activeTabIdStore = useApp((s) => s.activeTabId);
  /** Este escenario es el de la pestaña activa (en vista dividida sólo uno manda). */
  const isActiveStage = tab.id === activeTabIdStore;


  /* Apertura/alternancia de la edición inline del Tablero desde quickbar o menú. */
  useEffect(() => {
    if (context !== "edit") return;
    const onInlineEvt = (ev: Event): void => {
      const detail = (ev as CustomEvent<{ nodeId?: unknown; toggle?: unknown }>).detail;
      const nodeId = detail && typeof detail.nodeId === "string" ? detail.nodeId : "";
      if (!nodeId || captureMode) return;
      const st = useApp.getState();
      const cur = activeTabOf(st);
      if (!cur || cur.present || cur.id !== tab.id || st.activeTabId !== cur.id) return;
      if (cur.ui.editingId || st.dialog) return;
      const m = docToMap(cur.doc);
      const n = nodeById(m, nodeId);
      if (!n || !n.tablero || n.picture || hidden.has(n.id)) return;
      const already = tableroInlineRef.current;
      if ((!detail || detail.toggle !== false) && already && already.nodeId === n.id && already.tabId === cur.id) {
        setTableroInline(null);
      } else {
        st.select(n.id);
        setTableroInline({ nodeId: n.id, tabId: cur.id });
      }
    };
    window.addEventListener("enr-tablero-inline-edit", onInlineEvt);
    return () => window.removeEventListener("enr-tablero-inline-edit", onInlineEvt);
  }, [context, captureMode, tab.id, hidden]);

  /* En pantalla estrecha las hojas de Esquema/Inspector cubren el escenario:
   * al abrir inline las cerramos y encuadramos el tablero a un zoom legible. */
  const inlineNarrowKey = tableroInline ? `${tableroInline.tabId}:${tableroInline.nodeId}` : "";
  useEffect(() => {
    if (!inlineNarrowKey || typeof window === "undefined" || window.innerWidth >= 900) return;
    const st = useApp.getState();
    const cur = activeTabOf(st);
    if (!cur || cur.id !== tableroInline?.tabId) return;
    const n = nodeById(docToMap(cur.doc), tableroInline.nodeId);
    if (!n || !n.tablero) return;
    if (cur.ui.outlineOpen) st.setOutlineOpen(false);
    if (cur.ui.inspectorOpen) st.setInspectorOpen(false);
    const curMap = docToMap(cur.doc);
    const nBox = enramadaNodeBox(n, rootOf(curMap)?.id === n.id);
    const sw = Math.max(200, st.stageW || window.innerWidth);
    const sh = Math.max(200, st.stageH || window.innerHeight * 0.6);
    const rowMeta = tableroInlineTargetsFor({
      node: n,
      isRoot: rootOf(curMap)?.id === n.id,
      theme: enramadaThemeOf(cur.doc.theme),
      showOnlyKeywords: curMap.showOnlyKeywords === true,
      lang,
    }).targets.filter((tg) => tg.kind === "rowText" || tg.kind === "cellText" || tg.kind === "cellValue");
    const fonts = rowMeta.map((tg) => tg.fontSize).sort((a, b) => a - b);
    const medFs = fonts.length ? fonts[Math.floor(fonts.length / 2)] : 11.5;
    /* En móvil priorizamos texto legible (≥10,5 px en pantalla) y anclamos por el
     * borde izquierdo del tablero (donde empiezan filas y título); los chips o
     * celdas que queden lejos se acercan solos al enfocarlos. */
    const zFit = clampZoom(medFs > 0 ? Math.min(1.05, Math.max(0.85, 10.5 / medFs)) : Math.min((sw - 20) / nBox.w, 1));
    const z = Number.isFinite(zFit) && zFit > 0 ? zFit : 0.95;
    const panX = 8 - sw / 2 - nBox.x * z;
    const panY = 108 - sh / 2 - nBox.y * z;
    st.setView(z, panX, panY);
  }, [inlineNarrowKey]);

  /* Cierres limpios: cambio de pestaña/panel, Present, captura, diálogo, título
   * clásico en edición, nodo oculto, borrado o undo que quita `tablero`. */
  useEffect(() => {
    if (!tableroInline) return;
    const n = nodeById(map, tableroInline.nodeId);
    if (
      tableroInline.tabId !== tab.id ||
      !isActiveStage ||
      context !== "edit" ||
      tab.present ||
      captureMode ||
      dialogOpen ||
      !!editingId ||
      hidden.has(tableroInline.nodeId) ||
      !n ||
      !n.tablero ||
      !!n.picture
    ) {
      setTableroInline(null);
    }
  }, [tableroInline, tab.id, tab.present, isActiveStage, context, captureMode, dialogOpen, editingId, hidden, map]);
  /** Mini-form de creación abierto (tras elegir destino): par + borrador controlado. */
  const [relCreate, setRelCreate] = useState<{ from: string; to: string; draft: RelFormDraft; guardUntil: number } | null>(null);
  const relCreateRef = useRef<{ from: string; to: string; draft: RelFormDraft; guardUntil: number } | null>(null);
  relCreateRef.current = relCreate;
  /** Mini-form de edición visible para la relación seleccionada (X/Esc lo cierra). */
  const [relEditOpen, setRelEditOpen] = useState(false);
  const relEditOpenRef = useRef(false);
  relEditOpenRef.current = relEditOpen;
  /** Última relación seleccionada vista: cerrar el form si cambia por fuera. */
  const prevSelRelRef = useRef<string | null>(null);
  /** Pulsación en curso del modo relacionar y arrastres de tiradores. */
  const relPressRef = useRef<RelPress | null>(null);
  const relBendDragRef = useRef<RelBendDrag | null>(null);
  const relLabelDragRef = useRef<RelLabelDrag | null>(null);
  /** Secuencia por gesto: cada arrastre usa su propia clave de coalescencia. */
  const relGestureSeqRef = useRef(0);
  const relLastClientRef = useRef<Pt | null>(null);
  /** Refs del overlay SVG de la línea fantasma (actualización imperativa en pointermove). */
  const relGhostGroupRef = useRef<SVGGElement | null>(null);
  const relGhostLineRef = useRef<SVGPathElement | null>(null);
  const relGhostHeadRef = useRef<SVGPolygonElement | null>(null);
  const relGhostTipRef = useRef<SVGCircleElement | null>(null);
  const relCandRef = useRef<HTMLDivElement | null>(null);

  const setStageSize = useApp((s) => s.setStageSize);
  const fitView = useApp((s) => s.fitView);
  
  useApp((s) => s.life);
  /* Semilla viva: el cambio de interruptor re-sincroniza motores y despierta el bucle. */
  useApp((s) => s.seedViva);
  

  useApp((s) => s.preview);
  useApp((s) => s.emphasisPreview);

  /** Pestaña activa leída en el instante del evento (sin closures viejas).
   *  `tabId` se lee por ref: drawNow/syncEngine se crean una vez con useCallback([])
   *  y deben ver la pestaña actual, no la del primer render. */
  const tabIdRef = useRef<string | null | undefined>(tabId);
  tabIdRef.current = tabId;
  const currentTab = () => {
    const st = useApp.getState();
    const fixedId = tabIdRef.current;
    if (fixedId) {
      const fixed = st.tabs.find((t) => t.id === fixedId);
      if (fixed) return fixed;
    }
    return activeTabOf({ tabs: st.tabs, activeTabId: st.activeTabId });
  };

  /** Borrador temporal que pinta el renderer durante la edición in-place
   *  (título de nodo, ítem SmartArt o chip de desglose). Se memoiza para que
   *  zoom/pan/hover no rehorneen capas: solo teclear cambia la identidad. */
  const inlineDraft = useMemo<InlineDraftState | null>(() => {
    if (editingId) {
      const n = nodeById(map, editingId);
      if (n) {
        const text = titleDraft && titleDraft.nodeId === editingId ? titleDraft.text : n.title;
        return { nodeId: editingId, title: text };
      }
    }
    if (smartEdit) {
      return { nodeId: smartEdit.nodeId, smart: { index: smartEdit.index, text: smartEdit.text, sub: smartEdit.sub } };
    }
    if (bdEdit) {
      return { nodeId: bdEdit.nodeId, breakdown: { index: bdEdit.index, text: bdEdit.text } };
    }
    return null;
  }, [map, editingId, titleDraft, smartEdit, bdEdit]);
  inlineDraftRef.current = inlineDraft;

  /** Mapa que debe verse: el preview del arrastre si lo hay, si no el del doc
   *  con el preview temporal de formato aplicado (copia ligera; el doc no cambia).
   *  Se memoiza por (mapa base, preview, selección, borrador) para que el bucle
   *  rAF no rehaga las capas estáticas en cada frame mientras hay preview. */
  const previewMapRef = useRef<{
    base: EnramadaMap;
    preview: FormatPreview | null;
    sel: string | null;
    em: unknown;
    draft: InlineDraftState | null;
    out: EnramadaMap;
  } | null>(null);
  const activeMap = (): EnramadaMap => {
    const med = mapElDragRef.current;
    if (med && med.moved) return med.preview;
    const nd = nodeDragRef.current;
    if (nd && nd.moved) return applyInlineDraft(nd.preview, inlineDraftRef.current);
    const ld = labelDragRef.current;
    if (ld && ld.moved) return applyInlineDraft(ld.preview, inlineDraftRef.current);
    const gd = groupDragRef.current;
    if (gd && gd.moved) return applyInlineDraft(gd.preview, inlineDraftRef.current);
    const sr = smartResizeRef.current;
    if (sr && sr.moved) return applyInlineDraft(sr.preview, inlineDraftRef.current);
    const wr = widthResizeRef.current;
    if (wr && wr.moved) return applyInlineDraft(wr.preview, inlineDraftRef.current);
    const hr = heightResizeRef.current;
    if (hr && hr.moved) return applyInlineDraft(hr.preview, inlineDraftRef.current);
    const cur = currentTab();
    const base = docToMap(cur.doc);
    const st = useApp.getState();
    const pv = st.preview ?? null;
    const em = st.emphasisPreview ?? null;
    const sel = cur.selectionId ?? null;
    const draft = inlineDraftRef.current;
    const hit = previewMapRef.current;
    if (hit && hit.base === base && hit.preview === pv && hit.sel === sel && hit.em === em && hit.draft === draft) return hit.out;
    let out = applyFormatPreview(base, pv, cur.selectionId);
    if (em && em.ids.length > 0) {
      const set = new Set(em.ids);
      out = { ...out, nodes: out.nodes.map((n) => (set.has(n.id) ? { ...n, emphasis: em.emphasis } : n)) };
    }
    out = applyInlineDraft(out, draft);
    previewMapRef.current = { base, preview: pv, sel, em, draft, out };
    return out;
  };

  /** Clave de invalidación de la caché de geometrías de rótulos (UI/modo/zoom/LOD). */
  const ltGeomKeyOf = (curTab: typeof tab): string => {
    const ui = curTab.ui;
    return [
      curTab.id,
      placementModeOf(ui.mode),
      ui.layout ?? ENRAMADA_DEFAULT_LAYOUT,
      ui.taskFilter ? JSON.stringify(ui.taskFilter) : "",
      curTab.viewport.zoom >= ENRAMADA_LINK_TEXT_ART_MIN_ZOOM ? "art" : "plain",
      context,
    ].join("|");
  };

  /**
   * Geometrías de TODOS los rótulos visibles con la misma pista que el
   * renderer (polilínea real, estilo resuelto + LOD, hueco libre y `linkTextT`).
   * Cacheada: sólo se recalcula si cambia el mapa, el motor o la clave de UI.
   */
  const linkTextGeomsNow = (eng: EnramadaRenderer, curTab: typeof tab): LinkTextGeometry[] => {
    const cache = ltGeomCacheRef.current;
    const key = ltGeomKeyOf(curTab);
    const pv = useApp.getState().preview ?? null;
    if (cache.map === map && cache.eng === eng && cache.key === key && cache.pv === pv) return cache.geoms;
    let geoms: LinkTextGeometry[] = [];
    try {
      geoms = eng.linkTextGeometries({
        zoom: curTab.viewport.zoom,
        timeMs: 0,
        reduced: reducedRef.current,
      });
    } catch {
      geoms = [];
    }
    ltGeomCacheRef.current = { map, eng, key, pv, geoms };
    return geoms;
  };

  /** Rótulo de arista bajo un punto de mundo (el último dibujado gana) o null. */
  const hitLinkLabelAt = (geoms: LinkTextGeometry[], wx: number, wy: number, zoomNow: number): LinkTextGeometry | null => {
    const pad = Math.max(2, 3 / Math.max(0.05, zoomNow));
    for (let i = geoms.length - 1; i >= 0; i--) {
      if (linkTextRunHit(geoms[i].run, wx, wy, pad)) return geoms[i];
    }
    return null;
  };

  /** Libera un motor (capas offscreen, fondo cacheado, runtime) y lo olvida. */
  const disposeEngine = (id: string): void => {
    const eng = enginesRef.current.get(id);
    enginesRef.current.delete(id);
    engineOrderRef.current = engineOrderRef.current.filter((x) => x !== id);
    if (!eng) return;
    try {
      eng.dispose();
    } catch {
      // motor ya liberado
    }
  };

  /**
   * Motor del renderer por pestaña. LRU de `PERF_MAX_ENGINES` (activo +
   * anterior): al abrir una tercera pestaña se libera el motor menos reciente
   * con `dispose()`; si se vuelve a esa pestaña se recrea (visual correcto).
   */
  /** Semilla viva: ¿está el usuario interactuando (arrastre, edición, diálogo)? */
  const seedVivaPausedNow = (): boolean => {
    const cur = currentTab();
    const st = useApp.getState();
    const nd = nodeDragRef.current;
    const gd = groupDragRef.current;
    const sr = smartResizeRef.current;
    const wr = widthResizeRef.current;
    const hr = heightResizeRef.current;
    const sd = smartItemDragRef.current;
    const mq = marqueeRef.current;
    return !!(
      (nd && nd.moved) ||
      (labelDragRef.current && labelDragRef.current.moved) ||
      (gd && gd.moved) ||
      (sr && sr.moved) ||
      (wr && wr.moved) ||
      (hr && hr.moved) ||
      (sd && sd.moved) ||
      (mq && mq.moved) ||
      panRef.current ||
      smartEditRef.current ||
      bdEditRef.current ||
      labelEditRef.current ||
      cur.ui.editingId ||
      st.dialog ||
      st.contextMenu ||
      st.pendingCloseTabId ||
      st.ribbonFocus ||
      st.panelFocus ||
      !!(relBendDragRef.current && relBendDragRef.current.moved) ||
      !!(relLabelDragRef.current && relLabelDragRef.current.moved)
    );
  };

  const syncEngine = (): EnramadaRenderer | null => {
    if (!canvasRef.current) return null;
    const cur = currentTab();
    const target = activeMap();
    const now = performance.now();
    /* En edición el motor va SIEMPRE en Ahorro; al visualizar, Ahorro (el
     * predeterminado) se comporta como Auto adaptativo para subir calidad si
     * el FPS da margen, y Alto mantiene el máximo. */
    const rawProfile = profileRef.current;
    const profile: PerfProfile = context === "view" ? (rawProfile === "high" ? "high" : "auto") : "saver";
    const ambientAllowed = shouldAnimateAmbient(profile);
    const vivaOn = useApp.getState().seedViva === true;
    const vivaSecRaw = useApp.getState().seedVivaSec;
    const vivaSec = Math.max(2, Math.min(60, Number.isFinite(vivaSecRaw) ? vivaSecRaw : 5));
    const vivaIntervalMs = vivaSec * 1000;
    /* Deriva cada `intervalo` (por defecto 5 s): morph ~70 % (sedoso) y calma el resto. */
    const vivaMorphMs = Math.max(1200, Math.min(4200, Math.round(vivaIntervalMs * 0.7)));
    const vivaPauseMs = Math.max(400, vivaIntervalMs - vivaMorphMs);
    let eng = enginesRef.current.get(cur.id);
    if (!eng) {
      const reduced = reducedRef.current;
      eng = new EnramadaRenderer(target, {
        nowMs: now,
        reducedMotion: reduced,
        skipGrowth: reduced,
        perfProfile: profile,
        perfContext: context,
        ambientAllowed,
        smartArtMotion: true,
        lang: useApp.getState().lang,
        seedViva: vivaOn,
        seedVivaMorphMs: vivaMorphMs,
        seedVivaPauseMs: vivaPauseMs,
        seedVivaStartMs: vivaPauseMs,
        effectsMode: "open",
        onAssets: () => kickRef.current(),
      });
      enginesRef.current.set(cur.id, eng);
    } else {
      if (eng.map !== target) eng.setMap(target, now);
      eng.setPerfProfile(profile, ambientAllowed);
      eng.setPerfContext(context);
    }
    /* Híbrido de edición: en Ordenado y Estructurado con disposición
     * columnar/vertical el trazado sigue un esqueleto de tronco y carriles
     * (sin cruces ni bucles); la decoración orgánica va encima. En Libre,
     * Presentar y export se ve el orgánico completo. */
    {
      const rawLay = cur.ui.layout ?? ENRAMADA_DEFAULT_LAYOUT;
      const resLay = rawLay === "auto" ? autoLayoutForMap(target) : rawLay;
      const orderedEdit = context === "edit" && isOrderedPlacementMode(cur.ui.mode);
      const skelMode = !orderedEdit
        ? null
        : resLay === "right" || resLay === "left" || resLay === "both"
          ? "horizontal"
          : resLay === "org" || resLay === "tree"
            ? "vertical"
            : resLay === "radial"
              ? "radial"
              : null;
      eng.setTreeSkeleton(skelMode);
      /* Contorno de grupos: en Ordenado/edición, contorno limpio tipo
       * MindManager; en Libre/Presentar/export, hulla orgánica suave. */
      eng.setGroupContour(orderedEdit ? "mind" : "organic");
    }
    eng.setSeedVivaCadence(vivaMorphMs, vivaPauseMs, now);
    eng.setSeedViva(vivaOn, now);
    eng.setSeedVivaPaused(seedVivaPausedNow(), now);
    /* Orden LRU: el actual pasa al final; si sobran motores se libera el más viejo. */
    engineOrderRef.current = engineOrderRef.current.filter((x) => x !== cur.id && enginesRef.current.has(x));
    engineOrderRef.current.push(cur.id);
    for (const id of [...engineOrderRef.current]) {
      if (enginesRef.current.size <= PERF_MAX_ENGINES) break;
      if (id === cur.id) continue;
      disposeEngine(id);
    }
    /* Filtro de tareas: atenúa los nodos que no cumplen (no toca el documento). */
    eng.setDimmed(dimmedNodeIds(target, cur.ui.taskFilter ?? null));
    /* Savia: vivacidad y clima del mapa (ajustes globales de la app). */
    eng.setLife(useApp.getState().life);
    return eng;
  };

  /** Un error de pintado no congela el lienzo: limpia, marca capas dirty y reintenta. */
  const reportError = useCallback((err: unknown): void => {
    failRef.current += 1;
    pointerRef.current = { ...pointerRef.current, active: false };
    for (const eng of enginesRef.current.values()) {
      try {
        eng.invalidate();
      } catch {
        // motor no disponible
      }
    }
    if (!errLoggedRef.current) {
      errLoggedRef.current = true;
      try {
        console.warn("[Enramada] error al pintar el lienzo; se reintentará en la próxima interacción", err);
      } catch {
        // consola no disponible
      }
    }
  }, []);

  /** Pinta un fotograma completo en la vista actual (cámara = pan/zoom del store). */
  const drawNow = useCallback((): boolean => {
    const cv = canvasRef.current;
    if (!cv) return true;
    try {
      const st = useApp.getState();
      const w = st.stageW;
      const h = st.stageH;
      /* Sin tamaño aún (montaje/panel oculto): no es un error, no hay nada que pintar. */
      if (w < 2 || h < 2) return true;
      const profile = profileRef.current;
      const eng = syncEngine();
      if (!eng) return true;
      /* Contexto de render:
       *  - Edición/creación: SIEMPRE modo Ahorro (DPR capado a 1.25×, fondo
       *    estático, sin bichos, caché de pantalla), elija el usuario el perfil
       *    que elija, para que el trabajo fluya.
       *  - Visualización (view): manda el perfil elegido; con Auto la calidad
       *    sube hasta 2× si el presupuesto de frame lo soporta. */
      const devDpr = window.devicePixelRatio || 1;
      let dpr: number;
      if (context === "view") {
        const ecoCap = eng.getEco() ? PERF_ECO_DPR_CAP : PERF_VIEW_DPR_MAX;
        dpr = Math.max(PERF_VIEW_DPR_MIN, Math.min(ecoCap, viewDprRef.current));
      } else {
        const editCap = Math.min(PERF_ECO_DPR_CAP, dprCapFor(profile));
        dpr = Math.min(editCap, devDpr);
      }
      const pw = Math.max(1, Math.round(w * dpr));
      const ph = Math.max(1, Math.round(h * dpr));
      if (cv.width !== pw || cv.height !== ph) {
        cv.width = pw;
        cv.height = ph;
      }
      /* Canvas inválido (la asignación falló o quedó a 0): se reintenta una vez. */
      if (cv.width < 1 || cv.height < 1) {
        cv.width = pw;
        cv.height = ph;
      }
      if (cv.width < 1 || cv.height < 1) return false;
      const ctx = cv.getContext("2d");
      if (!ctx) return false;
      const cur = currentTab();
      const z = cur.viewport.zoom;
      const nd = nodeDragRef.current;
      const edgeSelNow = edgeSelectionIds(cur);
      const nodeSelNow = selectedNodeIds(cur);
      /* Aristas que cambiarían con la tira de nexo al haber nodos seleccionados
       * (sólo UI): el renderer las insinúa para mostrar el alcance de la cascada. */
      let affectedEdgeIds: string[] | null = null;
      if (!cur.present && edgeSelNow.length === 0 && nodeSelNow.length > 0) {
        const planNow = linkTargetsForSelection(docToMap(cur.doc), [], nodeSelNow);
        if (planNow.scope === "descendants" && planNow.ids.length > 0) affectedEdgeIds = planNow.ids;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const drawT0 = performance.now();
      eng.draw(ctx, {
        width: w,
        height: h,
        nowMs: performance.now(),
        camera: { x: -cur.viewport.panX / z, y: -cur.viewport.panY / z, zoom: z },
        worldW: 1600,
        worldH: 900,
        selectedId: cur.selectionId,
        selectedIds: selectedNodeIds(cur),
        edgeSelectedId: edgeSelectionOf(cur),
        edgeSelectedIds: edgeSelNow,
        affectedEdgeIds,
        /* Relación seleccionada en el editor: el renderer le añade un halo extra. */
        selectedRelId: cur.id === st.activeTabId ? st.selectedRelId : null,
        hoverId: hoverRef.current,
        pointer: pointerRef.current,
        dropTargetId: dropRef.current,
        dropMode: dropModeRef.current,
        dropParentId: dropParentRef.current,
        dropGhost: ghostRef.current,
        dropLine: dropLineRef.current,
        draggingId: nd && nd.moved ? nd.id : null,
        drawBackdrop: true,
        /* Chip de desglose en edición in-place: el renderer pinta el bracito
         * pero omite chip/icono/texto (los dibuja el overlay DOM idéntico). */
        breakdownEdit: bdEditRef.current ? { nodeId: bdEditRef.current.nodeId, index: bdEditRef.current.index } : null,
        /* Capa de análisis IA (puentes + lente de perspectiva); undefined = apagada. */
        analysisView: analysisViewRef.current,
        /* Capas estáticas y fondo a la resolución efectiva (respeta el cap de DPR). */
        layerDpr: dpr,
      });
      /* Visualización: calidad adaptativa según coste real de frame. */
      if (context === "view") {
        const cost = performance.now() - drawT0;
        const ema = viewCostEmaRef.current > 0 ? viewCostEmaRef.current * 0.85 + cost * 0.15 : cost;
        viewCostEmaRef.current = ema;
        const step = stepViewDpr(
          viewDprRef.current,
          cost,
          ema,
          viewFastRef.current,
          eng.getEco(),
          performance.now(),
          viewTradeAtRef.current,
        );
        viewDprRef.current = step.dpr;
        viewFastRef.current = step.fast;
        viewTradeAtRef.current = step.tradeAt;
      }
      if (failRef.current > 0) {
        failRef.current = 0;
        errLoggedRef.current = false;
      }
      return true;
    } catch (err) {
      reportError(err);
      return false;
    }
  }, [reportError, context]);

  const loop = useCallback((): void => {
    rafRef.current = 0;
    runningRef.current = false;
    /* Ventana/documento oculto: pausa total (no se pide rAF ni se pinta). */
    if (documentHidden()) return;
    try {
      const eng = syncEngine();
      if (!eng) return;
      /* Escenario aún sin medir (0×0): no se anima en vacío; al medirse habrá kick. */
      const stage = useApp.getState();
      if (stage.stageW < 2 || stage.stageH < 2) return;
      const now = performance.now();
      eng.step(now, pointerRef.current);
      if (!drawNow()) {
        /* Error de pintado/canvas: reintento corto; si persiste, espera a la próxima interacción. */
        if (failRef.current <= 2 && !documentHidden()) {
          runningRef.current = true;
          timerRef.current = window.setTimeout(() => {
            timerRef.current = 0;
            runningRef.current = false;
            kickRef.current();
          }, 220);
        }
        return;
      }
      /* Overlays por ítem SmartArt: siguen la escena viva mientras el bucle
       * está despierto (animación física); en reposo no se pide ningún frame. */
      smartOverlaySyncRef.current(eng);
      /* prefers-reduced-motion: un único fotograma estático, sin bucle. */
      if (reducedRef.current) return;
      const curLoop = currentTab();
      const ui = {
        hover: hoverRef.current != null,
        selected: curLoop.selectionId != null || (curLoop.ui.multiSelection?.length ?? 0) > 0,
        dragging: !!nodeDragRef.current?.moved || !!marqueeRef.current?.moved,
        pointerActive: pointerRef.current.active,
      };
      const rtNow = eng.rt;
      const vivaMorphOn = !!rtNow.seedMorph && rtNow.vivaPausedAt <= 0 && !!seedMorphAt(rtNow.seedMorph, now)?.active;
      /* Semilla viva en reposo: no se gasta rAF; un único temporizador despierta
       * el bucle justo cuando toca la próxima deriva. */
      const armVivaWake = (): void => {
        const wake = eng.nextSeedVivaAt(now);
        if (wake == null || documentHidden()) return;
        const wait = Math.max(40, Math.min(60000, wake - now + 20));
        runningRef.current = true;
        timerRef.current = window.setTimeout(() => {
          timerRef.current = 0;
          runningRef.current = false;
          if (documentHidden()) return;
          kickRef.current();
        }, wait);
      };
      if (!eng.needsFrames(now, ui)) {
        armVivaWake();
        return;
      }
      /* Cadencia adaptativa: 60 fps con interacción reciente; en Auto sin Semilla
       * viva baja tras ~1.5 s y se duerme tras ~10 s. */
      const lastActive = lastActiveRef.current || now;
      const idleMs = Math.max(0, now - lastActive);
      const smartArtActive = eng.smartArtMotionActive();
      /* Un efecto de revelado en curso cuenta como actividad: sin esto la
       * cadencia de Ahorro en edición se dormiría a los ~1.5 s y la animación
       * quedaría congelada a medias (y la cáscara sin terminar de abrir). */
      const fxBusy = now < fxBusyUntilRef.current;
      /* El carril comecocos se anima en vivo también en edición: mantiene la
       * cadencia (33 ms) aunque no haya interacción reciente. */
      const pelletsLive = context !== "view" && eng.hasPelletsLinks();
      const active = smartArtActive || idleMs < PERF_AUTO_SLOW_AFTER_MS || vivaMorphOn || fxBusy || pelletsLive;
      const rawProfileNow = profileRef.current;
      const profileNow: PerfProfile = context === "view" ? (rawProfileNow === "high" ? "high" : "auto") : "saver";
      /* En edición/creación la cadencia es siempre la de Ahorro (máx. ~30 fps
       * al interactuar y se duerme al soltar). Al visualizar el ritmo es pleno
       * (60 fps, como Alto) para mostrar la escena con calidad. */
      const paceProfile: PerfProfile = context === "view" ? (profileNow === "auto" ? "high" : profileNow) : "saver";
      const vivaSmooth = context === "view" && profileNow === "auto" && eng.isSeedVivaOn();
      let interval: number | null;
      if (vivaSmooth) {
        /* Semilla viva fluida y constante: 60 fps durante el morph y ~30 fps
         * (33 ms) en reposo/calma, sin saltos de cadencia a 8/15 fps. */
        interval = vivaMorphOn ? PERF_ACTIVE_FRAME_MS : PERF_AUTO_VIVA_IDLE_FRAME_MS;
      } else {
        interval = frameIntervalFor(paceProfile, idleMs, active);
        if (interval == null) {
          armVivaWake();
          return;
        }
      }
      /* En modo eco (o ahorro de edición) se limita la cadencia a ~30 fps salvo
       * durante el morph de semilla (60 fps con detalle reducido: se baja
       * calidad, no fluidez). */
      const effInterval = profileNow === "auto" && eng.getEco() && !vivaMorphOn ? Math.max(interval, 33) : interval;
      runningRef.current = true;
      if (effInterval <= 20) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = 0;
          if (documentHidden()) {
            runningRef.current = false;
            return;
          }
          rafRef.current = requestAnimationFrame(loop);
        }, Math.max(0, effInterval - PERF_ACTIVE_FRAME_MS));
      }
    } catch (err) {
      reportError(err);
      runningRef.current = false;
      if (failRef.current <= 2 && !documentHidden()) {
        runningRef.current = true;
        timerRef.current = window.setTimeout(() => {
          timerRef.current = 0;
          runningRef.current = false;
          kickRef.current();
        }, 220);
      }
    }
  }, [drawNow, reportError, context]);

  /** Despierta el bucle ya (cancela una espera de baja tasa y pide rAF inmediato). */
  const kick = useCallback((): void => {
    if (documentHidden()) return;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = 0;
      runningRef.current = false;
    }
    if (runningRef.current) return;
    runningRef.current = true;
    rafRef.current = requestAnimationFrame(loop);
  }, [loop]);
  kickRef.current = kick;

  /** Marca interacción reciente (puntero/rueda/teclado/selección/zoom/pan) y despierta a 60 fps. */
  const markActive = useCallback((): void => {
    lastActiveRef.current = performance.now();
    kick();
  }, [kick]);

  /** Redibuja ya (sincroniza motor + pinta) y reanuda el bucle: visibility/focus/resize. */
  redrawRef.current = (): void => {
    lastActiveRef.current = performance.now();
    try {
      const eng = syncEngine();
      if (eng) eng.step(performance.now(), pointerRef.current);
    } catch (err) {
      reportError(err);
    }
    drawNow();
    kickRef.current();
  };

  // --- Revelado de efecto en el editor: «Probar» desde la Ficha y aplicación
  // desde la galería (`enr-effect-probe`): repliega y abre con animación.
  useEffect(() => {
    const onProbe = (ev: Event): void => {
      const detail = (ev as CustomEvent<{ nodeId?: string; silent?: boolean }>).detail;
      const id = detail?.nodeId;
      if (typeof id !== "string" || !id) return;
      const eng = syncEngine();
      if (!eng) return;
      const now = performance.now();
      eng.probeNodeEffect(id, now);
      eng.step(now, pointerRef.current);
      let nodeFx: EnramadaNode | null | undefined;
      try {
        nodeFx = nodeById(docToMap(currentTab().doc), id);
      } catch {
        nodeFx = undefined;
      }
      /* Mantiene despierto el bucle durante toda la apertura + cola residual. */
      if (nodeFx?.effect) {
        fxBusyUntilRef.current = now + effectDurationMs(nodeFx.effectMs) + EFFECT_RESIDUAL_MS + 250;
      }
      drawNow();
      kick();
      /* Sonido del revelado: Stage es el dueño único del evento y respeta el
       * interruptor de efectos. `silent` lo omite cuando la galería ya lo tocó
       * al elegir la tarjeta (evita doble sonido al aplicar). */

    };
    window.addEventListener("enr-effect-probe", onProbe);
    return () => window.removeEventListener("enr-effect-probe", onProbe);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- «Probar física» SmartArt desde la Ficha: sacude la simulación viva
  useEffect(() => {
    const onKick = (ev: Event): void => {
      const id = (ev as CustomEvent<{ nodeId?: string }>).detail?.nodeId;
      if (typeof id !== "string" || !id) return;
      const eng = enginesRef.current.get(currentTab().id) ?? syncEngine();
      if (!eng) return;
      if (eng.kickSmartArt(id, 1)) {
        const now = performance.now();
        eng.step(now, pointerRef.current);
        drawNow();
        kick();
      }
    };
    window.addEventListener("enr-smartart-kick", onKick);
    return () => window.removeEventListener("enr-smartart-kick", onKick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- tarea inline: «Editar tarea…» (menú contextual u otros) abre el popover del nodo
  useEffect(() => {
    const onEdit = (ev: Event): void => {
      const id = (ev as CustomEvent<{ nodeId?: string }>).detail?.nodeId;
      if (typeof id !== "string" || !id) return;
      if (captureModeRef.current) return;
      const cur = currentTab();
      const n = nodeById(docToMap(cur.doc), id);
      if (!n || !n.task) return;
      useApp.getState().select(id);
      setTaskPopId(id);
    };
    window.addEventListener("enr-task-edit", onEdit);
    return () => window.removeEventListener("enr-task-edit", onEdit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- tarea inline: al completar (`enr-task-done`) chispas DOM en el pie + cerrar popover
  useEffect(() => {
    const COLORS = ["#ffd27a", "#34d399", "#ffb347", "#61e8ff", "#ffffff"];
    const onDone = (ev: Event): void => {
      const id = (ev as CustomEvent<{ nodeId?: string }>).detail?.nodeId;
      if (typeof id !== "string" || !id) return;
      setTaskPopId((prev) => (prev === id ? null : prev));
      if (prefersReducedMotion()) return;
      const cur = currentTab();
      const curMap = docToMap(cur.doc);
      const n = nodeById(curMap, id);
      if (!n) return;
      const isR = rootOf(curMap)?.id === n.id;
      const fbox = taskFooterBoxOf(n, isR);
      const box = enramadaNodeBox(n, isR);
      /* Centro del pie (o de la caja si no hay pie) en mundo → px locales del stage. */
      const wxC = fbox ? fbox.cx : box.x + box.w / 2;
      const wyC = fbox ? fbox.cy : box.y + box.h / 2 + box.h * 0.22;
      const vp = cur.viewport;
      const st = useApp.getState();
      const left = st.stageW / 2 + vp.panX + wxC * vp.zoom;
      const top = st.stageH / 2 + vp.panY + wyC * vp.zoom;
      const count = 10;
      const parts: TaskSparkBurst["parts"] = [];
      const base = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const ang = base + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const dist = 20 + Math.random() * 28;
        parts.push({
          dx: Math.round(Math.cos(ang) * dist),
          dy: Math.round(Math.sin(ang) * dist - 10),
          rot: Math.round((Math.random() - 0.5) * 280),
          col: COLORS[i % COLORS.length],
          size: 4 + Math.round(Math.random() * 4),
          delay: Math.round(Math.random() * 60),
        });
      }
      const sid = ++taskSparkSeqRef.current;
      setTaskSparks((prev) => [...prev.slice(-4), { id: sid, left, top, parts }]);
      const timer = window.setTimeout(() => {
        setTaskSparks((prev) => prev.filter((s) => s.id !== sid));
        taskSparkTimersRef.current = taskSparkTimersRef.current.filter((t) => t !== timer);
      }, 820);
      taskSparkTimersRef.current.push(timer);
    };
    window.addEventListener("enr-task-done", onDone);
    return () => {
      window.removeEventListener("enr-task-done", onDone);
      for (const t of taskSparkTimersRef.current) window.clearTimeout(t);
      taskSparkTimersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- tarea inline: cambiar de pestaña cierra el popover
  const taskPopTabRef = useRef(tab.id);
  useEffect(() => {
    if (taskPopTabRef.current !== tab.id) {
      taskPopTabRef.current = tab.id;
      setTaskPopId(null);
    }
  }, [tab.id]);

  // --- tarea inline: el popover se cierra si desaparece el nodo/tarea, se pliega o entra Presentar/captura
  useEffect(() => {
    if (!taskPopId) return;
    if (captureMode || tab.present) {
      setTaskPopId(null);
      return;
    }
    const n = nodeById(map, taskPopId);
    if (!n || !n.task || hiddenNodeIds(map).has(taskPopId)) setTaskPopId(null);
  }, [taskPopId, map, captureMode, tab.present]);

  // --- tarea inline: clic fuera del popover (y fuera del pie del mismo nodo) lo cierra.
  //     En captura: el pie lo gestiona el pointerdown de Stage (abre/alterna/arrastra);
  //     el resto del lienzo, la cinta, la Ficha, el HUD… cierran.
  useEffect(() => {
    if (!taskPopId || typeof document === "undefined") return;
    const onDown = (e: PointerEvent): void => {
      const t = e.target as HTMLElement | null;
      if (t && t.closest && t.closest('[data-testid="task-popover"]')) return;
      if (t && t.closest && t.closest(".stage") && e.button === 0 && !spaceHeldRef.current) {
        const wp = toWorld(e.clientX, e.clientY);
        const tf = enramadaHitTaskFooter(docToMap(currentTab().doc), wp.x, wp.y);
        if (tf) return;
      }
      setTaskPopId((prev) => (prev ? null : prev));
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskPopId]);

  // --- edición de título: limpia el borrador al abrir/cerrar (nunca resucita
  //     el texto de una edición anterior) y cierra editores SmartArt/desglose.
  useEffect(() => {
    setTitleDraft(null);
    if (editingId) {
      if (smartEditRef.current) closeSmartEdit();
      if (bdEditRef.current) closeBreakdownEdit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  // --- edición de título: si el nodo desaparece, se oculta, cambia la pestaña
  //     o entra Presentar/captura, se cancela (no guarda).
  useEffect(() => {
    if (!editingId) return;
    if (tab.present || captureMode || hidden.has(editingId) || !nodeById(map, editingId)) {
      useApp.getState().endRename();
      setTitleDraft(null);
    }
  }, [editingId, map, tab.present, captureMode, hidden]);

  // --- edición del rótulo del nexo: cambiar de pestaña la cierra.
  const labelEditTabRef = useRef(tab.id);
  useEffect(() => {
    if (labelEditTabRef.current !== tab.id) {
      labelEditTabRef.current = tab.id;
      setLabelEdit(null);
    }
  }, [tab.id]);

  // --- edición del rótulo del nexo (arista de árbol o relación cruzada): se cierra
  //     si el dueño desaparece/se oculta o entra Presentar/captura (el blur confirma).
  useEffect(() => {
    if (!labelEdit) return;
    if (labelEdit.relId) {
      const relAlive = (map.relationships ?? []).some((r) => r && r.id === labelEdit.relId);
      if (tab.present || captureMode || !relAlive) setLabelEdit(null);
      return;
    }
    if (tab.present || captureMode || hidden.has(labelEdit.nodeId) || !nodeById(map, labelEdit.nodeId)) {
      setLabelEdit(null);
    }
  }, [labelEdit, map, tab.present, captureMode, hidden]);

  // --- tras cada render (doc, selección, cámara, edición…): despierta el bucle (sin doble pintado)
  useEffect(() => {
    /* Cualquier cambio de estado de la vista es interacción reciente. */
    lastActiveRef.current = performance.now();
    kick();
  });

  // --- limpia y libera motores de pestañas cerradas (dispose: capas/fondo/runtime)
  useEffect(() => {
    const liveTabs = useApp.getState().tabs;
    const alive = new Set(liveTabs.map((t) => t.id));
    for (const id of [...enginesRef.current.keys()]) {
      if (!alive.has(id)) disposeEngine(id);
    }
    engineOrderRef.current = engineOrderRef.current.filter((id) => alive.has(id));
  }, [tabIdsKey]);

  // --- bucle rAF y liberación de motores al desmontar
  useEffect(
    () => () => {
      smartEditRef.current = null;
      for (const t of smartEditTimersRef.current) window.clearTimeout(t);
      smartEditTimersRef.current = [];
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      rafRef.current = 0;
      timerRef.current = 0;
      runningRef.current = false;
      for (const id of [...enginesRef.current.keys()]) disposeEngine(id);
      engineOrderRef.current = [];
    },
    [],
  );

  // --- pausa total con la ventana/documento oculto; al volver, repinta y reanuda
  useEffect(() => {
    if (typeof window === "undefined") return;
    const stop = (): void => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      rafRef.current = 0;
      timerRef.current = 0;
      runningRef.current = false;
    };
    const onVisibility = (): void => {
      if (documentHidden()) {
        stop();
        return;
      }
      failRef.current = 0;
      redrawRef.current();
    };
    const onFocus = (): void => {
      redrawRef.current();
    };
    const onPageShow = (): void => {
      redrawRef.current();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onPageShow);
    if (documentHidden()) stop();
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  // --- teclado: cualquier tecla despierta el bucle (navegación, zoom, edición…)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKey = (): void => markActive();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [markActive]);

  // --- selección compartida con el núcleo (docId → nodo)
  useEffect(() => {
    setEnramadaSelection(tab.id, selectedId);
  }, [tab.id, selectedId]);

  // --- prefers-reduced-motion: escucha cambios del sistema
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      reducedRef.current = mq.matches;
      for (const eng of enginesRef.current.values()) {
        eng.rt.reducedMotion = mq.matches;
        if (mq.matches) eng.rt.skipGrowth = true;
      }
      kick();
    };
    apply();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
    return undefined;
  }, [kick]);

  // --- tamaño del escenario
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const apply = () => {
      const r = el.getBoundingClientRect();
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      if (w > 0 && h > 0) setStageSize(w, h);
      /* Redibuja en resize aunque el tamaño redondeado no cambie (DPR, canvas perdido). */
      kickRef.current();
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [setStageSize]);

  // --- encaje inicial / tras cargar o crear documento
  useEffect(() => {
    if (stageW <= 80 || stageH <= 80) return;
    if (context !== "view") {
      if (fitPending) fitView();
      return;
    }
    if (fitPending) viewerMovedRef.current = false;
    const tag = tab.id;
    if (viewerFitRef.current.tabId !== tag) {
      viewerFitRef.current = { tabId: tag, w: 0, h: 0 };
      viewerMovedRef.current = false;
    }
    if (viewerMovedRef.current) return;
    const prev = viewerFitRef.current;
    const resized = prev.w !== stageW || prev.h !== stageH;
    if (!fitPending && !resized) return;
    const el = wrapRef.current;
    if (!el) return;
    const insets = measureViewerChromeInsets(el);
    fitView({ insets, margin: 24, maxZoom: 1.15 });
    viewerFitRef.current = { tabId: tag, w: stageW, h: stageH };
  }, [fitPending, stageW, stageH, context, tab.id, fitView]);

  // --- Espacio pulsado: el arrastre en el fondo pasa a ser pan (además del botón central)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const typing = (t: EventTarget | null): boolean =>
      t instanceof HTMLElement &&
      (t.tagName === "INPUT" ||
        t.tagName === "TEXTAREA" ||
        t.tagName === "SELECT" ||
        t.isContentEditable);
    const isSpace = (e: KeyboardEvent): boolean => e.code === "Space" || e.key === " " || e.key === "Spacebar";
    const down = (e: KeyboardEvent) => {
      if (isSpace(e) && !typing(e.target)) spaceHeldRef.current = true;
    };
    const up = (e: KeyboardEvent) => {
      if (isSpace(e)) spaceHeldRef.current = false;
    };
    const blur = () => {
      spaceHeldRef.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // --- rueda: zoom hacia el cursor (listener no pasivo para preventDefault)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const st = useApp.getState();
      if (st.activePane !== paneIndex) st.focusPane(paneIndex);
      const cur = currentTab();
      if (cur.present) return;
      e.preventDefault();
      markActive();
      /* Modo captura: la rueda no mueve la cámara (el encuadre queda congelado). */
      if (captureModeRef.current) return;
      if (context === "view") viewerMovedRef.current = true;
      const rect = el.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? rect.height : 1;
      const k = e.ctrlKey ? 0.01 : 0.0016;
      const factor = Math.exp(-e.deltaY * unit * k);
      st.zoomAt(factor, e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // ------------------------------------------------------------------ helpers de puntero

  const setCursor = (c: string): void => {
    const el = wrapRef.current;
    if (el && el.style.cursor !== c) el.style.cursor = c;
  };

  const toLocal = (clientX: number, clientY: number): Pt => {
    const rect = wrapRef.current?.getBoundingClientRect();
    return rect ? { x: clientX - rect.left, y: clientY - rect.top } : { x: clientX, y: clientY };
  };

  const toWorld = (clientX: number, clientY: number): Pt => {
    const st = useApp.getState();
    const vp = currentTab().viewport;
    const local = toLocal(clientX, clientY);
    return {
      x: (local.x - st.stageW / 2 - vp.panX) / vp.zoom,
      y: (local.y - st.stageH / 2 - vp.panY) / vp.zoom,
    };
  };

  // ------------------------------------------------------------------ «Relacionar»: fantasma, selección, tiradores y mini-form

  /** Oculta la línea fantasma, la punta y el halo del nodo candidato (modo relacionar). */
  const hideRelGhost = (): void => {
    const g = relGhostGroupRef.current;
    if (g) g.style.display = "none";
    const line = relGhostLineRef.current;
    if (line) line.style.display = "none";
    const head = relGhostHeadRef.current;
    if (head) head.style.display = "none";
    const tip = relGhostTipRef.current;
    if (tip) tip.style.display = "none";
    const cand = relCandRef.current;
    if (cand) cand.classList.remove("is-on");
    const el = wrapRef.current;
    if (el) delete el.dataset.relateTarget;
  };

  /**
   * Línea fantasma punteada con flecha desde el borde de la caja del nodo
   * origen hasta el puntero (o el centro del nodo candidato bajo el cursor) +
   * halo/outline del candidato. Todo imperativo sobre refs DOM (sin estado de
   * React ni rAF): se llama en pointermove y al cambiar zoom/pan mientras dura
   * el modo relacionar. No toca el documento.
   */
  const updateRelGhost = (clientX: number, clientY: number): void => {
    relLastClientRef.current = { x: clientX, y: clientY };
    const st = useApp.getState();
    const fromId = st.relatingFrom;
    const cur = currentTab();
    if (!fromId || cur.id !== st.activeTabId || cur.present || captureModeRef.current) {
      hideRelGhost();
      return;
    }
    const curMap = docToMap(cur.doc);
    const origin = nodeById(curMap, fromId);
    if (!origin || !wrapRef.current) {
      hideRelGhost();
      return;
    }
    const vp = cur.viewport;
    const z = Math.max(0.05, vp.zoom);
    const sw = st.stageW;
    const sh = st.stageH;
    const local = toLocal(clientX, clientY);
    const toScr = (wx: number, wy: number): Pt => ({ x: sw / 2 + vp.panX + wx * z, y: sh / 2 + vp.panY + wy * z });
    const wp = { x: (local.x - sw / 2 - vp.panX) / z, y: (local.y - sh / 2 - vp.panY) / z };
    const hitNode = enramadaHitNode(curMap, wp.x, wp.y);
    const cand = hitNode && hitNode.id !== fromId ? hitNode : null;
    const root = rootOf(curMap);
    const ob = enramadaNodeBox(origin, root?.id === origin.id);
    const g = relGhostGroupRef.current;
    const line = relGhostLineRef.current;
    const head = relGhostHeadRef.current;
    const tipDot = relGhostTipRef.current;
    const candEl = relCandRef.current;
    if (cand) {
      if (candEl) {
        const cb = enramadaNodeBox(cand, root?.id === cand.id);
        const pad = 5;
        candEl.style.left = `${sw / 2 + vp.panX + cb.x * z - pad}px`;
        candEl.style.top = `${sh / 2 + vp.panY + cb.y * z - pad}px`;
        candEl.style.width = `${cb.w * z + pad * 2}px`;
        candEl.style.height = `${cb.h * z + pad * 2}px`;
        candEl.classList.add("is-on");
      }
      wrapRef.current.dataset.relateTarget = cand.id;
    } else {
      if (candEl) candEl.classList.remove("is-on");
      delete wrapRef.current.dataset.relateTarget;
    }
    if (!g || !line || !head) return;
    let tipS: Pt = { x: local.x, y: local.y };
    if (cand) tipS = toScr(cand.x, cand.y);
    const tipW = { x: (tipS.x - sw / 2 - vp.panX) / z, y: (tipS.y - sh / 2 - vp.panY) / z };
    const startW = rimPointToward(ob, origin.x, origin.y, tipW.x, tipW.y, 4);
    const hideAll = (): void => {
      g.style.display = "none";
      line.style.display = "none";
      head.style.display = "none";
      if (tipDot) tipDot.style.display = "none";
    };
    if (!startW) {
      hideAll();
      return;
    }
    const a = toScr(startW.x, startW.y);
    const b = tipS;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    if (!(dist > 3)) {
      hideAll();
      return;
    }
    /* Arco suave (cuadrática) con comba proporcional: legible y con dirección clara. */
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const ux = (b.x - a.x) / dist;
    const uy = (b.y - a.y) / dist;
    const bow = Math.min(46, Math.max(12, dist * 0.13));
    const cx = mx - uy * bow;
    const cy = my + ux * bow;
    g.style.display = "";
    line.setAttribute("d", `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
    line.style.display = "";
    const headPts = arrowHeadPoints(b, { x: cx, y: cy }, cand ? 13 : 11.5);
    if (headPts) {
      head.setAttribute("points", headPts);
      head.style.display = "";
    } else {
      head.style.display = "none";
    }
    if (tipDot) {
      tipDot.setAttribute("cx", b.x.toFixed(1));
      tipDot.setAttribute("cy", b.y.toFixed(1));
      tipDot.style.display = cand ? "none" : "";
    }
  };

  /** Entra en el mini-form de creación al elegir destino: sale del modo relacionar.
   *  Con puntero táctil/lápiz la hoja se abre en `pointerup` y el `click`
   *  sintético del mismo tap caería sobre ella: se ignora durante ~450 ms. */
  const openRelCreate = (fromId: string, toId: string, pointerType?: string): void => {
    const st = useApp.getState();
    st.cancelRelating();
    relPressRef.current = null;
    setRelEditOpen(false);
    const touch = pointerType === "touch" || pointerType === "pen";
    setRelCreate({
      from: fromId,
      to: toId,
      draft: defaultRelFormDraft(),
      guardUntil: touch ? Date.now() + 450 : 0,
    });
  };

  const patchRelCreate = (patch: Partial<RelFormDraft>): void => {
    setRelCreate((prev) => (prev ? { ...prev, draft: { ...prev.draft, ...patch } } : prev));
  };

  /** Guarda el borrador de creación en UN changeset y selecciona la nueva relación. */
  const saveRelCreate = (): void => {
    const cf = relCreateRef.current;
    if (!cf) return;
    const st = useApp.getState();
    const opts = relFormCreateOptions(cf.draft, st.lang);
    const newId = st.addRelationship(cf.from, cf.to, opts);
    if (!newId) {
      st.notify(S.relate.errorCreate, "error");
      return;
    }
    setRelCreate(null);
    /* Selecciona la nueva relación (tiradores + barra); el form de edición no se
     * abre solo tras crear: se abre al pulsar la línea o «Editar». */
    st.selectRelationship(newId);
  };

  /** Selecciona una relación desde el lienzo y abre su editor (modo edición). */
  const pickRelationship = (relId: string): void => {
    const st = useApp.getState();
    setRelCreate(null);
    /* Marca la selección como «ya vista» antes del efecto: el form no debe cerrarse solo. */
    prevSelRelRef.current = relId;
    st.selectRelationship(relId);
    setRelEditOpen(true);
  };

  const deleteRel = (relId: string): void => {
    const st = useApp.getState();
    st.removeRelationship(relId);
    setRelEditOpen(false);
  };

  /**
   * Tirador de curva: arrastra el punto de control. Cada paso proyecta el
   * puntero sobre la cuerda p0→p2 (misma convención que `relationshipCurvePoints`)
   * y actualiza `bend`/`bendPos` EN VIVO con una clave de coalescencia por gesto
   * (todos los pasos = UN Deshacer). La curva automática parte de su control
   * actual: al ser el punto de agarre, la proyección reproduce su bend/bendPos
   * sin salto.
   */
  const beginRelBendDrag = (e: ReactPointerEvent<HTMLElement>): void => {
    if (e.button === 2) return;
    e.preventDefault();
    e.stopPropagation();
    const cur = currentTab();
    const curMap = docToMap(cur.doc);
    const relId = useApp.getState().selectedRelId;
    if (!relId) return;
    const rel = (curMap.relationships ?? []).find((r) => r && r.id === relId);
    const geom = rel ? relationshipWorldGeometry(curMap, rel) : null;
    if (!rel || !geom || geom.samples.length < 2 || !geom.control) return;
    const first = geom.samples[0];
    const last = geom.samples[geom.samples.length - 1];
    const drag: RelBendDrag = {
      relId,
      pointerId: e.pointerId,
      p0: { x: first.x, y: first.y },
      p2: { x: last.x, y: last.y },
      key: `bend:${++relGestureSeqRef.current}`,
      lastBend: null,
      lastPos: null,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
    };
    relBendDragRef.current = drag;
    setCursor("grabbing");
    const apply = (clientX: number, clientY: number): void => {
      const wp = toWorld(clientX, clientY);
      const next = bendFromPointer(drag.p0, drag.p2, wp.x, wp.y);
      if (!next) return;
      if (next.bend === drag.lastBend && next.bendPos === drag.lastPos) return;
      drag.lastBend = next.bend;
      drag.lastPos = next.bendPos;
      useApp.getState().updateRelationship(drag.relId, { bend: next.bend, bendPos: next.bendPos }, drag.key);
    };
    const onMove = (ev: PointerEvent): void => {
      const d = relBendDragRef.current;
      if (!d || d.pointerId !== drag.pointerId) return;
      if (!d.moved) {
        if (Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) < 2) return;
        d.moved = true;
      }
      apply(ev.clientX, ev.clientY);
    };
    const onUp = (ev: PointerEvent): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const d = relBendDragRef.current;
      if (d && d.pointerId === drag.pointerId) {
        relBendDragRef.current = null;
        if (d.moved && ev.type === "pointerup") apply(ev.clientX, ev.clientY);
      }
      setCursor(spaceHeldRef.current ? "grab" : "default");
      kick();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /**
   * Tirador de etiqueta (solo con texto y sin repetición): proyecta el puntero
   * sobre la polilínea real y actualiza `labelT` (0.02..0.98) EN VIVO con
   * coalescencia por gesto (UN Deshacer al soltar).
   */
  const beginRelLabelDrag = (e: ReactPointerEvent<HTMLElement>): void => {
    if (e.button === 2) return;
    e.preventDefault();
    e.stopPropagation();
    const cur = currentTab();
    const curMap = docToMap(cur.doc);
    const relId = useApp.getState().selectedRelId;
    if (!relId) return;
    const rel = (curMap.relationships ?? []).find((r) => r && r.id === relId);
    const geom = rel ? relationshipWorldGeometry(curMap, rel) : null;
    if (!rel || !geom || geom.samples.length < 2) return;
    const drag: RelLabelDrag = {
      relId,
      pointerId: e.pointerId,
      samples: geom.samples.map((p) => ({ x: p.x, y: p.y })),
      key: `label:${++relGestureSeqRef.current}`,
      lastT: null,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
    };
    relLabelDragRef.current = drag;
    setCursor("grabbing");
    const apply = (clientX: number, clientY: number): void => {
      const wp = toWorld(clientX, clientY);
      const t = labelTFromPointer(drag.samples, wp.x, wp.y);
      if (t === null) return;
      if (t === drag.lastT) return;
      drag.lastT = t;
      useApp.getState().updateRelationship(drag.relId, { labelT: t }, drag.key);
    };
    const onMove = (ev: PointerEvent): void => {
      const d = relLabelDragRef.current;
      if (!d || d.pointerId !== drag.pointerId) return;
      if (!d.moved) {
        if (Math.hypot(ev.clientX - d.startX, ev.clientY - d.startY) < 2) return;
        d.moved = true;
      }
      apply(ev.clientX, ev.clientY);
    };
    const onUp = (ev: PointerEvent): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const d = relLabelDragRef.current;
      if (d && d.pointerId === drag.pointerId) {
        relLabelDragRef.current = null;
        if (d.moved && ev.type === "pointerup") apply(ev.clientX, ev.clientY);
      }
      setCursor(spaceHeldRef.current ? "grab" : "default");
      kick();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /** Doble clic en el tirador de curva: vuelve a la curva automática (`bend:null`). */
  const resetRelCurve = (relId: string): void => {
    useApp.getState().updateRelationship(relId, { bend: null, bendPos: null }, "reset-curve");
  };

  /** Chip del desglose rápido visible bajo un punto de mundo (solo el nodo
   *  seleccionado muestra su desglose en edición): {nodeId,index} o null. */
  const hitBreakdownChipAt = (curMap: EnramadaMap, selId: string | null, wx: number, wy: number): { nodeId: string; index: number } | null => {
    if (!selId) return null;
    const node = nodeById(curMap, selId);
    if (!node) return null;
    const mctx = measureCtx2d();
    const measure = mctx ? breakdownMeasureWith(mctx) : undefined;
    const layout = breakdownLayoutForNode(curMap, node, measure);
    if (!layout) return null;
    const lx = wx - node.x;
    const ly = wy - node.y;
    for (const r of layout.rows) {
      if (lx >= r.chip.x - 2 && lx <= r.chip.x + r.chip.w + 2 && ly >= r.chip.y - 2 && ly <= r.chip.y + r.chip.h + 2) {
        return { nodeId: node.id, index: r.index };
      }
    }
    return null;
  };

  /** Refleja el estado del soltado ordenado en atributos del escenario (pruebas
   *  E2E y diagnóstico): modo, padre destino, si hay fantasma y si hay línea. */
  const syncDropState = (): void => {
    const el = wrapRef.current;
    if (!el) return;
    el.dataset.dropMode = dropModeRef.current ?? "";
    el.dataset.dropParent = dropParentRef.current ?? "";
    el.dataset.dropGhost = ghostRef.current ? "1" : "";
    el.dataset.dropLine = dropLineRef.current ? "1" : "";
  };

  /** Cancela un arrastre de nodo en curso devolviendo la escena al documento. */
  const cancelNodeDrag = (): void => {
    const nd = nodeDragRef.current;
    nodeDragRef.current = null;

    setNodeDragActive(false);
    dropRef.current = null;
    ghostRef.current = null;
    dropLineRef.current = null;
    dropModeRef.current = null;
    dropParentRef.current = null;
    ghostKeyRef.current = "";
    syncDropState();
    if (nd) {
      setCursor("grab");
      const eng = syncEngine();
      if (eng) eng.setMap(activeMap(), performance.now());
      drawNow();
      kick();
    }
  };

  /** Pinta el rectángulo de selección (coords locales del lienzo) en el overlay DOM. */
  const showMarquee = (x0: number, y0: number, x1: number, y1: number): void => {
    const el = marqueeElRef.current;
    if (!el) return;
    el.style.display = "block";
    el.style.left = `${Math.min(x0, x1)}px`;
    el.style.top = `${Math.min(y0, y1)}px`;
    el.style.width = `${Math.abs(x1 - x0)}px`;
    el.style.height = `${Math.abs(y1 - y0)}px`;
  };

  const hideMarquee = (): void => {
    const el = marqueeElRef.current;
    if (el) el.style.display = "none";
  };

  const cancelMarquee = (): void => {
    if (!marqueeRef.current) return;
    marqueeRef.current = null;
    hideMarquee();
  };

  /** Pinta el rectángulo de recorte de captura (coords locales del lienzo) en el overlay DOM. */
  const showCaptureRect = (x0: number, y0: number, x1: number, y1: number): void => {
    const el = captureRectElRef.current;
    if (!el) return;
    el.style.display = "block";
    el.style.left = `${Math.min(x0, x1)}px`;
    el.style.top = `${Math.min(y0, y1)}px`;
    el.style.width = `${Math.abs(x1 - x0)}px`;
    el.style.height = `${Math.abs(y1 - y0)}px`;
  };

  const hideCaptureRect = (): void => {
    const el = captureRectElRef.current;
    if (el) el.style.display = "none";
  };

  // --- modo captura: limpia gestos previos al entrar y al salir; cursor de recorte
  useEffect(() => {
    if (!captureMode) {
      captureDragRef.current = null;
      hideCaptureRect();
      setCursor(spaceHeldRef.current ? "grab" : "default");
      return;
    }
    cancelNodeDrag();
    cancelMarquee();
    panRef.current = null;
    pointerRef.current = { ...pointerRef.current, active: false };
    hoverRef.current = null;
    dropRef.current = null;
    ghostRef.current = null;
    dropLineRef.current = null;
    dropModeRef.current = null;
    dropParentRef.current = null;
    ghostKeyRef.current = "";
    syncDropState();
    /* Tarea inline: en captura no hay scrub ni popover. */
    taskScrubRef.current = null;
    setTaskPopId(null);
    const stNow = useApp.getState();
    stNow.closeContextMenu();
    if (stNow.tabs.some((t) => t.ui.editingId)) stNow.endRename();
    setCursor("crosshair");
    kick();
  }, [captureMode]);

  /* ---- «Relacionar»: efectos (limpieza, atajos, refresco del fantasma) ---- */

  /* Atributo diagnóstico `data-relating` en el escenario + refresco imperativo
   * del fantasma tras pan/zoom (sin bucle rAF: sólo al repintar por cambio de
   * estado, y reaprovecha la última posición del puntero). */
  useEffect(() => {
    const el = wrapRef.current;
    if (el) {
      if (relatingFrom && isActiveStage) el.dataset.relating = "1";
      else delete el.dataset.relating;
    }
    if (!relatingFrom) {
      hideRelGhost();
      relPressRef.current = null;
      relLastClientRef.current = null;
      return;
    }
    if (isActiveStage) {
      const last = relLastClientRef.current;
      if (last) updateRelGhost(last.x, last.y);
    }
  });

  /* Modo relacionar: se cancela al entrar en Presentar/captura, al desaparecer
   * el nodo origen o al dejar de ser el escenario activo. */
  useEffect(() => {
    if (!relatingFrom) return;
    if (!isActiveStage || tab.present || captureMode || hidden.has(relatingFrom) || !nodeById(map, relatingFrom)) {
      relPressRef.current = null;
      hideRelGhost();
      useApp.getState().cancelRelating();
    }
  }, [relatingFrom, isActiveStage, tab.present, captureMode, hidden, map]);

  /* Mini-form de creación: se cierra si la pestaña deja de ser editable o
   * desaparece/oculta alguno de los dos extremos. */
  useEffect(() => {
    if (!relCreate) return;
    if (
      !isActiveStage ||
      tab.present ||
      captureMode ||
      hidden.has(relCreate.from) ||
      hidden.has(relCreate.to) ||
      !nodeById(map, relCreate.from) ||
      !nodeById(map, relCreate.to)
    ) {
      setRelCreate(null);
    }
  }, [relCreate, isActiveStage, tab.present, captureMode, hidden, map]);

  /* Form de edición: se cierra al cambiar la relación seleccionada o al
   * deseleccionar (X/Esc/clic en vacío/borrar). Se abre sólo al pulsar la
   * línea o «Editar» (pickRelationship marca la selección como vista). */
  useEffect(() => {
    if (prevSelRelRef.current !== selectedRelId) {
      prevSelRelRef.current = selectedRelId;
      setRelEditOpen(false);
    }
  }, [selectedRelId]);

  /* Modo relacionar: cierra el popover de tarea (no debe quedar flotando). */
  useEffect(() => {
    if (relatingFrom && taskPopId) setTaskPopId(null);
  }, [relatingFrom, taskPopId]);

  /**
   * Esc (y teclas de nodo) de las relaciones, en CAPTURA para decidir antes que
   * los atajos globales de App (que no conocen las relaciones):
   * prioridad Esc: modo relacionar > form de creación > form de edición >
   * relación seleccionada. Si no hay nada de relaciones, NO consume (App sigue
   * con nodos/menús/hojas y Presentar conserva su Esc). Con una relación
   * seleccionada y sin foco en un campo: Supr/Retroceso la elimina y las teclas
   * de nodo (flechas, Tab, Enter, Insert, F2, Inicio/Fin) no actúan.
   */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent): void => {
      const st = useApp.getState();
      /* Editor inline de Tablero: gestiona sus propias teclas (Tab/Enter/Esc/Del/Ctrl+Z). */
      if (e.target instanceof Element && e.target.closest('[data-testid="tablero-inline-editor"]')) return;
      if (e.key === "Escape" && tableroInlineRef.current) {
        /* El editor inline tiene su propio listener capture de Escape (menú → grupo
         * → arrastre → editor). Stage se registró antes en window y no debe cerrar
         * todo el overlay cuando el foco está fuera (p. ej. tras arrastrar por asa). */
        return;
      }
      if (st.dialog || st.numberingDialogOpen || st.pendingCloseTabId || st.replayFrames || st.reviewOpen) return;
      if (captureModeRef.current) return;
      const cur = currentTab();
      if (cur.present || cur.id !== st.activeTabId) return;
      if (e.key === "Escape" && !e.defaultPrevented) {
        /* El popover o editor en línea abierto consume su propio Esc (se monta
         * después que este listener y haría stopPropagation demasiado tarde). */
        if (typeof document !== "undefined" && document.querySelector('[data-testid="link-quick-edit"], [data-lqb-pop-open]')) {
          return;
        }
        if (st.relatingFrom) {
          consumeEsc(e);
          relPressRef.current = null;
          hideRelGhost();
          st.cancelRelating();
          return;
        }
        if (relCreateRef.current) {
          consumeEsc(e);
          setRelCreate(null);
          return;
        }
        if (relEditOpenRef.current) {
          consumeEsc(e);
          setRelEditOpen(false);
          return;
        }
        if (st.selectedRelId) {
          consumeEsc(e);
          setRelEditOpen(false);
          st.selectRelationship(null);
          return;
        }
        if (st.selectedMapElId) {
          consumeEsc(e);
          st.selectMapElement(null);
          return;
        }
        return;
      }
      if (!st.selectedRelId && st.selectedMapElId) {
        const tEl = e.target as HTMLElement | null;
        const typingEl =
          !!tEl &&
          (tEl.tagName === "INPUT" || tEl.tagName === "TEXTAREA" || tEl.tagName === "SELECT" || tEl.isContentEditable);
        if (typingEl || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "Delete" || e.key === "Backspace") {
          consumeEsc(e);
          st.removeMapTextArt(st.selectedMapElId);
          return;
        }
        if (
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === "Tab" ||
          e.key === "Enter" ||
          e.key === "Insert" ||
          e.key === " " ||
          e.key === "Home" ||
          e.key === "End" ||
          e.key === "F2"
        ) {
          consumeEsc(e);
        }
        return;
      }
      if (!st.selectedRelId) return;
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        consumeEsc(e);
        const relId = st.selectedRelId;
        st.removeRelationship(relId);
        setRelEditOpen(false);
        return;
      }
      const inRelUi =
        !!t && typeof t.closest === "function" && !!t.closest('[data-testid="rel-form"], [data-testid="rel-bar"], [data-testid="rel-quickbar"], .link-quickbar');
      if (inRelUi) {
        /* Controles del form/barra: se deja su comportamiento nativo (Tab, flechas,
         * Espacio, Enter) pero App no debe aplicar atajos de nodo sobre el mapa. */
        if (
          e.key === "Tab" ||
          e.key === "ArrowLeft" ||
          e.key === "ArrowRight" ||
          e.key === "ArrowUp" ||
          e.key === "ArrowDown" ||
          e.key === " " ||
          e.key === "Enter"
        ) {
          e.stopPropagation();
          e.stopImmediatePropagation();
        }
        return;
      }
      if (
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "Tab" ||
        e.key === "Enter" ||
        e.key === "Insert" ||
        e.key === " " ||
        e.key === "Home" ||
        e.key === "End" ||
        e.key === "F2"
      ) {
        /* Relación seleccionada: los atajos de nodo no aplican (no hay nodo). */
        consumeEsc(e);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- pinza táctil (dos dedos): zoom/pan
  const startPinch = () => {
    const pts = Array.from(pointersRef.current.values());
    const rect = wrapRef.current?.getBoundingClientRect();
    if (pts.length < 2 || !rect) return;
    const vp = currentTab().viewport;
    if (nodeDragRef.current) cancelNodeDrag();
    cancelMarquee();
    panRef.current = null;
    pinchRef.current = {
      dist0: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
      mid0: { x: (pts[0].x + pts[1].x) / 2 - rect.left, y: (pts[0].y + pts[1].y) / 2 - rect.top },
      zoom0: vp.zoom,
      pan0: { x: vp.panX, y: vp.panY },
    };
  };

  /** ¿El evento nace dentro del popover de tarea? (no debe tocar pinza/hover/zoom del lienzo) */
  const fromTaskPop = (target: EventTarget | null): boolean =>
    !!target &&
    target instanceof Element &&
    !!target.closest('[data-testid="task-popover"], .link-quickbar, .link-quick-edit, [data-testid="tablero-inline-editor"]');

  const onWrapPointerDownCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;
    if (fromTaskPop(e.target)) return;
    const tgt = e.target as Element | null;
    if (tgt && typeof tgt.closest === "function" && tgt.closest(".node-width-handle")) return;
    if (tgt && typeof tgt.closest === "function" && tgt.closest(".node-height-handle")) return;
    if (tgt && typeof tgt.closest === "function" && tgt.closest(".map-el-resize-handle, .map-el-delete")) return;
    markActive();
    if (captureModeRef.current) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) startPinch();
  };

  const onWrapPointerMoveCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;
    if (captureModeRef.current) return;
    const p = pointersRef.current.get(e.pointerId);
    if (!p) return;
    if (fromTaskPop(e.target)) return;
    markActive();
    p.x = e.clientX;
    p.y = e.clientY;
    const pinch = pinchRef.current;
    if (!pinch || pointersRef.current.size < 2) return;
    const pts = Array.from(pointersRef.current.values());
    const a = pts[0];
    const b = pts[1];
    const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const local = toLocal((a.x + b.x) / 2, (a.y + b.y) / 2);
    const st = useApp.getState();
    const z = clampZoom(pinch.zoom0 * (dist / pinch.dist0));
    const wx = (pinch.mid0.x - st.stageW / 2 - pinch.pan0.x) / pinch.zoom0;
    const wy = (pinch.mid0.y - st.stageH / 2 - pinch.pan0.y) / pinch.zoom0;
    if (context === "view") viewerMovedRef.current = true;
    st.setView(z, local.x - st.stageW / 2 - wx * z, local.y - st.stageH / 2 - wy * z);
  };

  const onWrapPointerEndCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;
    if (captureModeRef.current) return;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
  };

  // ------------------------------------------------------------------ SmartArt: edición directa y tiradores

  /** Cierra la edición en línea SmartArt (si hay) y reanuda la física del nodo. */
  const closeSmartEdit = (): SmartEditState | null => {
    const ed = smartEditRef.current;
    if (!ed) return null;
    /* Limpia la ref YA: así un segundo cierre (blur tras Enter/Escape) es inerte. */
    smartEditRef.current = null;
    setSmartEdit(null);
    enginesRef.current.get(ed.tabId)?.freezeSmartArt(ed.nodeId, false);
    kickRef.current();
    return ed;
  };

  /** Firma estructural del SmartArt (layout, caja, posición e ítems) para
   *  invalidar la edición en línea si el nodo cambia por debajo. */
  const smartEditSig = (n: EnramadaNode, art: SmartArt, isRoot: boolean): string => {
    const box = enramadaNodeBox(n, isRoot);
    return smartArtEditSignature(art.layout, smartArtItemKeys(art.items), box.w, box.h, n.x, n.y);
  };

  const openSmartEdit = (nodeId: string, index: number): boolean => {
    if (smartEditRef.current) closeSmartEdit();
    if (bdEditRef.current) closeBreakdownEdit();
    if (currentTab().ui.editingId) useApp.getState().endRename();
    const cur = currentTab();
    const curMap = docToMap(cur.doc);
    const n = nodeById(curMap, nodeId);
    if (!n?.smartArt) return false;
    const art = n.smartArt;
    if (index < 0 || index >= art.items.length) return false;
    const isRoot = rootOf(curMap)?.id === n.id;
    const box = enramadaNodeBox(n, isRoot);
    const eng = syncEngine();
    if (eng) {
      /* Congela ANTES de sincronizar/avanzar: si el runtime aún no tenía
       * entrada para el nodo (motor nuevo o cambio de ítems), nace congelada y
       * el chip no se mueve bajo el editor. */
      eng.freezeSmartArt(nodeId, true);
      eng.step(performance.now());
    }
    const rects = resolveSmartArtItemRects(art.layout, box.w, box.h, art.items.length, eng?.smartArtLiveRects(nodeId));
    const r = rects[index];
    if (!r) {
      eng?.freezeSmartArt(nodeId, false);
      return false;
    }
    const ed: SmartEditState = {
      tabId: cur.id,
      nodeId,
      index,
      text: art.items[index]?.text ?? "",
      sub: art.items[index]?.sub ?? "",
      sig: smartEditSig(n, art, isRoot),
    };
    smartEditRef.current = ed;
    setSmartEdit(ed);
    return true;
  };

  const scheduleSmartEditOpen = (nodeId: string, index: number): void => {
    const timer = window.setTimeout(() => {
      smartEditTimersRef.current = smartEditTimersRef.current.filter((t) => t !== timer);
      openSmartEdit(nodeId, index);
    }, 0);
    smartEditTimersRef.current.push(timer);
  };

  const commitSmartEdit = (mode: "stay" | "next" | "new" | "cancel"): void => {
    const ed = closeSmartEdit();
    if (!ed) return;
    if (mode === "cancel") return;
    const cur = currentTab();
    if (cur.id !== ed.tabId) return;
    const curMap = docToMap(cur.doc);
    const n = nodeById(curMap, ed.nodeId);
    if (!n?.smartArt) return;
    const art = n.smartArt;
    if (ed.index < 0 || ed.index >= art.items.length) return;
    const items = art.items.map((it, i) => (i === ed.index ? normalizeSmartArtItemEdit(ed.text, ed.sub) : it));
    const st = useApp.getState();
    if (mode === "next") {
      if (ed.index + 1 < items.length) {
        st.setNodeSmartArt(n.id, { ...art, items }, `inline:${ed.index}`);
        scheduleSmartEditOpen(n.id, ed.index + 1);
        return;
      }
      if (items.length < 8) {
        const next = [...items, { text: "" }];
        st.setNodeSmartArt(n.id, { ...art, items: next }, `inline:${ed.index}`);
        scheduleSmartEditOpen(n.id, next.length - 1);
        return;
      }
    }
    if (mode === "new" && items.length < 8) {
      const next = [...items, { text: "" }];
      st.setNodeSmartArt(n.id, { ...art, items: next }, `inline:${ed.index}`);
      scheduleSmartEditOpen(n.id, next.length - 1);
      return;
    }
    st.setNodeSmartArt(n.id, { ...art, items }, `inline:${ed.index}`);
  };

  const addInlineSmartItem = (nodeId: string): void => {
    const cur = currentTab();
    const n = nodeById(docToMap(cur.doc), nodeId);
    if (!n?.smartArt) return;
    const art = n.smartArt;
    if (art.items.length >= 8) return;
    const items = [...art.items, { text: "" }];
    useApp.getState().setNodeSmartArt(nodeId, { ...art, items }, "inline:add");
    scheduleSmartEditOpen(nodeId, items.length - 1);
  };

  const removeInlineSmartItem = (nodeId: string, index: number): void => {
    const cur = currentTab();
    const n = nodeById(docToMap(cur.doc), nodeId);
    if (!n?.smartArt) return;
    const art = n.smartArt;
    if (index < 0 || index >= art.items.length) return;
    const st = useApp.getState();
    /* Quitar el último ítem deshace el SmartArt y devuelve el nodo a texto:
     * un SmartArt sin ítems no existe en el modelo (Deshacer lo restaura). */
    if (art.items.length <= 1) {
      st.setNodeSmartArt(nodeId, null, "inline:remove");
      return;
    }
    const items = art.items.filter((_, i) => i !== index);
    st.setNodeSmartArt(nodeId, { ...art, items }, "inline:remove");
  };

  const onSmartEditKey = (e: ReactKeyboardEvent<HTMLInputElement>, field: "text" | "sub"): void => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      commitSmartEdit("next");
    } else if (e.key === "Escape") {
      e.preventDefault();
      commitSmartEdit("cancel");
    } else if (e.key === "Tab") {
      e.preventDefault();
      if (field === "text") {
        if (!e.shiftKey) {
          const subEl = smartEditSubRef.current;
          if (subEl) {
            subEl.focus();
            subEl.select();
          }
        }
      } else if (e.shiftKey) {
        const textEl = smartEditTextRef.current;
        if (textEl) {
          textEl.focus();
          textEl.select();
        }
      } else {
        commitSmartEdit("next");
      }
    }
  };

  // ------------------------------------------------------------------ Desglose rápido: edición in-place del chip

  /** Cierra la edición del chip de desglose (sin guardar; el commit lo hace
   *  `commitBreakdownEdit`). Devuelve el estado cerrado. */
  const closeBreakdownEdit = (): BreakdownEditState | null => {
    const ed = bdEditRef.current;
    if (!ed) return null;
    bdEditRef.current = null;
    setBdEdit(null);
    kickRef.current();
    return ed;
  };

  const openBreakdownEdit = (nodeId: string, index: number): boolean => {
    const cur = currentTab();
    if (cur.id !== tab.id) return false;
    const curMap = docToMap(cur.doc);
    const n = nodeById(curMap, nodeId);
    const items = nodeBreakdownOf(n);
    if (!n || !items || !Number.isInteger(index) || index < 0 || index >= items.length) return false;
    if (smartEditRef.current) closeSmartEdit();
    if (bdEditRef.current) closeBreakdownEdit();
    if (currentTab().ui.editingId) useApp.getState().endRename();
    const ed: BreakdownEditState = { tabId: cur.id, nodeId, index, text: items[index].text };
    bdEditRef.current = ed;
    setBdEdit(ed);
    return true;
  };

  const commitBreakdownEdit = (mode: "commit" | "cancel", textOverride?: string): void => {
    const ed = closeBreakdownEdit();
    if (!ed) return;
    if (mode === "cancel") return;
    const cur = currentTab();
    if (cur.id !== ed.tabId) return;
    const value = textOverride ?? ed.text;
    useApp.getState().setNodeBreakdownItem(ed.nodeId, ed.index, value);
  };

  const onBreakdownEditKey = (e: ReactKeyboardEvent<HTMLInputElement>): void => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      commitBreakdownEdit("commit", e.currentTarget.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      commitBreakdownEdit("cancel");
    } else if (e.key === "Tab") {
      e.preventDefault();
      commitBreakdownEdit("commit", e.currentTarget.value);
    }
  };

  useEffect(() => {
    if (!bdEdit) return;
    const el = bdEditInputRef.current;
    if (!el) return;
    el.focus();
    try {
      el.select();
    } catch {
      // selección no disponible
    }
  }, [bdEdit?.nodeId, bdEdit?.index]);

  /** Edición de desglose inválida si cambia de pestaña, desaparece el nodo/ítem
   *  o entra Presentar/captura: se cierra sin guardar. */
  useEffect(() => {
    if (!bdEdit) return;
    const ed = bdEdit;
    let invalid = ed.tabId !== tab.id || tab.present || captureMode || hidden.has(ed.nodeId);
    if (!invalid) {
      const n = nodeById(map, ed.nodeId);
      const items = nodeBreakdownOf(n);
      if (!n || !items || ed.index < 0 || ed.index >= items.length) invalid = true;
    }
    if (invalid) closeBreakdownEdit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bdEdit, map, tab.id, tab.present, captureMode, hidden]);

  const beginSmartResize = (e: ReactPointerEvent<HTMLElement>, node: EnramadaNode, hx: number, hy: number): void => {
    if (!node.smartArt) return;
    e.preventDefault();
    e.stopPropagation();
    const cur = currentTab();
    const base = docToMap(cur.doc);
    const isRoot = rootOf(base)?.id === node.id;
    const box = enramadaNodeBox(node, isRoot);
    const startW = node.smartArt.w ?? box.w;
    const startH = node.smartArt.h ?? box.h;
    const res: SmartResize = {
      nodeId: node.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      zoom0: cur.viewport.zoom,
      base,
      preview: base,
      moved: false,
      startW,
      startH,
      startX: node.x,
      startY: node.y,
      hx,
      hy,
    };
    smartResizeRef.current = res;
    let lastX = node.x;
    let lastY = node.y;
    let lastW = startW;
    let lastH = startH;
    const onMove = (ev: PointerEvent): void => {
      const r = smartResizeRef.current;
      if (!r || r.nodeId !== node.id) return;
      const dx = (ev.clientX - r.startClientX) / r.zoom0;
      const dy = (ev.clientY - r.startClientY) / r.zoom0;
      const nw = r.hx !== 0 ? Math.min(1600, Math.max(240, r.startW + r.hx * dx)) : r.startW;
      const nh = r.hy !== 0 ? Math.min(1000, Math.max(150, r.startH + r.hy * dy)) : r.startH;
      const nx = r.startX + (r.hx !== 0 ? (r.hx * (nw - r.startW)) / 2 : 0);
      const ny = r.startY + (r.hy !== 0 ? (r.hy * (nh - r.startH)) / 2 : 0);
      lastX = nx; lastY = ny; lastW = nw; lastH = nh;
      const wasMoved = r.moved;
      r.moved = Math.abs(dx) > 1 || Math.abs(dy) > 1;
      if (r.moved && !wasMoved) setQuickDrag(true);
      r.preview = {
        ...r.base,
        nodes: r.base.nodes.map((n) => (n.id === node.id && n.smartArt ? { ...n, x: nx, y: ny, smartArt: { ...n.smartArt, w: Math.round(nw), h: Math.round(nh) } } : n)),
      };
      kick();
    };
    const onUp = (): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const r = smartResizeRef.current;
      smartResizeRef.current = null;
      setQuickDrag(false);
      if (r?.moved) useApp.getState().resizeSmartArt(node.id, lastX, lastY, Math.round(lastW), Math.round(lastH));
      kick();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /** Arrastra el asa inferior derecha de un TextArt flotante: preview en vivo
   *  (mismo `mapElDragRef` que el arrastre) y UN changeset al soltar. */
  const beginMapElResize = (
    e: ReactPointerEvent<HTMLElement>,
    el: { id: string; x: number; y: number; w: number; h: number },
  ): void => {
    if (e.button === 2) return;
    e.preventDefault();
    e.stopPropagation();
    const cur = currentTab();
    if (context !== "edit" || cur.present) return;
    const base = docToMap(cur.doc);
    const fresh = (base.mapElements ?? []).find((x) => x.id === el.id);
    if (!fresh) return;
    mapElDragRef.current = {
      id: fresh.id,
      pointerId: e.pointerId,
      mode: "resize",
      startClientX: e.clientX,
      startClientY: e.clientY,
      zoom0: cur.viewport.zoom,
      x0: fresh.x,
      y0: fresh.y,
      w0: fresh.w,
      h0: fresh.h,
      base,
      preview: base,
      lastX: fresh.x,
      lastY: fresh.y,
      lastW: fresh.w,
      lastH: fresh.h,
      moved: false,
    };
    setCursor("nwse-resize");
    const onMove = (ev: PointerEvent): void => {
      const r = mapElDragRef.current;
      if (!r || r.pointerId !== e.pointerId) return;
      const dxPx = ev.clientX - r.startClientX;
      const dyPx = ev.clientY - r.startClientY;
      if (!r.moved && Math.hypot(dxPx, dyPx) < 3) return;
      const wasMoved = r.moved;
      r.moved = true;
      if (!wasMoved) setQuickDrag(true);
      const z0 = Math.max(0.05, r.zoom0);
      const updated = updateMapTextArtElement(r.base, r.id, {
        w: r.w0 + dxPx / z0,
        h: r.h0 + dyPx / z0,
      });
      const next = (updated.mapElements ?? []).find((x) => x.id === r.id);
      if (next) {
        r.preview = updated;
        r.lastW = next.w;
        r.lastH = next.h;
        setMapElDragUi({ id: next.id, x: next.x, y: next.y, w: next.w, h: next.h });
      }
      kick();
    };
    const onUp = (ev: PointerEvent): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const r = mapElDragRef.current;
      mapElDragRef.current = null;
      setMapElDragUi(null);
      setQuickDrag(false);
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (r && r.moved && ev.type === "pointerup") {
        useApp.getState().updateMapTextArt(r.id, { w: r.lastW, h: r.lastH });
      }
      const eng = syncEngine();
      if (eng) drawNow();
      kick();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /** Arrastra un asa lateral de ancho del nodo (`boxWidth`): el centro se
   *  mantiene y el ancho crece simétrico (Δmundo = Δpx/zoom; w = w0 + 2·lado·Δ).
   *  Preview vivo por rAF (sin commits por frame) y UN changeset al soltar;
   *  doble clic en el asa = Auto (null). */
  const beginWidthResize = (e: ReactPointerEvent<HTMLElement>, node: EnramadaNode, side: -1 | 1): void => {
    if (e.button === 2) return;
    e.preventDefault();
    e.stopPropagation();
    const cur = currentTab();
    const base = docToMap(cur.doc);
    const fresh = nodeById(base, node.id);
    if (!fresh) return;
    const isRoot = rootOf(base)?.id === fresh.id;
    const box = enramadaNodeBox(fresh, isRoot);
    const res: WidthResize = {
      nodeId: fresh.id,
      pointerId: e.pointerId,
      side,
      startClientX: e.clientX,
      zoom0: cur.viewport.zoom,
      panX0: cur.viewport.panX,
      panY0: cur.viewport.panY,
      stageW: useApp.getState().stageW,
      stageH: useApp.getState().stageH,
      nodeX: fresh.x,
      nodeY: fresh.y,
      startW: box.w,
      width: box.w,
      base,
      preview: base,
      moved: false,
    };
    widthResizeRef.current = res;
    setCursor("ew-resize");
    let lastW = res.startW;
    const placeHandles = (w: number): void => {
      const cx = res.stageW / 2 + res.panX0 + res.nodeX * res.zoom0;
      const half = (w * res.zoom0) / 2;
      const off = 14;
      const l = widthHandleRefs.current.left;
      const r = widthHandleRefs.current.right;
      if (l) l.style.left = `${cx - half - off}px`;
      if (r) r.style.left = `${cx + half + off}px`;
    };
    const onMove = (ev: PointerEvent): void => {
      const r = widthResizeRef.current;
      if (!r || r.pointerId !== res.pointerId) return;
      const dxWorld = (ev.clientX - r.startClientX) / Math.max(0.05, r.zoom0);
      const w = Math.round(clamp(r.startW + 2 * r.side * dxWorld, ENRAMADA_MIN_BOX_WIDTH, ENRAMADA_MAX_BOX_WIDTH) * 10) / 10;
      if (w === lastW && r.moved) return;
      lastW = w;
      r.width = w;
      r.moved = w !== r.startW;
      if (r.moved) {
        r.preview = {
          ...r.base,
          nodes: r.base.nodes.map((n) => (n.id === r.nodeId ? { ...n, boxWidth: w } : n)),
        };
      } else {
        r.preview = r.base;
      }
      placeHandles(w);
      kick();
    };
    const onUp = (): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const r = widthResizeRef.current;
      widthResizeRef.current = null;
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (r && r.width !== r.startW) {
        useApp.getState().setNodeBoxWidth(r.nodeId, r.width);
      }
      kick();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /** Doble clic en un asa de ancho: vuelve a Auto (`boxWidth` = null). */
  const resetNodeBoxWidth = (e: ReactMouseEvent<HTMLElement>, nodeId: string): void => {
    e.preventDefault();
    e.stopPropagation();
    useApp.getState().setNodeBoxWidth(nodeId, null);
  };

  /** Arrastra un tirador superior/inferior de alto (`boxHeight`): el centro se
   *  mantiene y el alto crece simétrico (Δmundo = Δpx/zoom; h = h0 + 2·lado·Δ).
   *  Preview vivo por rAF (sin commits por frame) y UN changeset al soltar
   *  (coalesce `node-box-height:<id>`); doble clic en el tirador = Auto (null). */
  const beginHeightResize = (e: ReactPointerEvent<HTMLElement>, node: EnramadaNode, side: -1 | 1): void => {
    if (e.button === 2) return;
    e.preventDefault();
    e.stopPropagation();
    const cur = currentTab();
    const base = docToMap(cur.doc);
    const fresh = nodeById(base, node.id);
    if (!fresh) return;
    const isRoot = rootOf(base)?.id === fresh.id;
    const box = enramadaNodeBox(fresh, isRoot);
    const res: HeightResize = {
      nodeId: fresh.id,
      pointerId: e.pointerId,
      side,
      startClientY: e.clientY,
      zoom0: cur.viewport.zoom,
      panX0: cur.viewport.panX,
      panY0: cur.viewport.panY,
      stageW: useApp.getState().stageW,
      stageH: useApp.getState().stageH,
      nodeX: fresh.x,
      nodeY: fresh.y,
      startH: box.h,
      minH: enramadaMinBoxHeight(fresh),
      height: box.h,
      base,
      preview: base,
      moved: false,
    };
    heightResizeRef.current = res;
    setCursor("ns-resize");
    let lastH = res.startH;
    let hiddenQuick = false;
    const placeHandles = (h: number): void => {
      const cy = res.stageH / 2 + res.panY0 + res.nodeY * res.zoom0;
      const half = (h * res.zoom0) / 2;
      const off = 14;
      const t = heightHandleRefs.current.top;
      const b = heightHandleRefs.current.bottom;
      if (t) t.style.top = `${cy - half - off}px`;
      if (b) b.style.top = `${cy + half + off}px`;
    };
    const onMove = (ev: PointerEvent): void => {
      const r = heightResizeRef.current;
      if (!r || r.pointerId !== res.pointerId) return;
      const dyWorld = (ev.clientY - r.startClientY) / Math.max(0.05, r.zoom0);
      const h = Math.round(clamp(r.startH + 2 * r.side * dyWorld, r.minH, ENRAMADA_MAX_BOX_HEIGHT) * 10) / 10;
      if (h === lastH && r.moved) return;
      lastH = h;
      r.height = h;
      r.moved = h !== r.startH;
      if (r.moved) {
        if (!hiddenQuick) {
          hiddenQuick = true;
          setQuickDrag(true);
        }
        r.preview = {
          ...r.base,
          nodes: r.base.nodes.map((n) => (n.id === r.nodeId ? { ...n, boxHeight: h } : n)),
        };
      } else {
        r.preview = r.base;
      }
      placeHandles(h);
      kick();
    };
    const onUp = (): void => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const r = heightResizeRef.current;
      heightResizeRef.current = null;
      if (hiddenQuick) setQuickDrag(false);
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (r && r.height !== r.startH) {
        useApp.getState().setNodeBoxHeight(r.nodeId, r.height);
      }
      kick();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  /** Doble clic en un tirador de alto: vuelve a Auto (`boxHeight` = null). */
  const resetNodeBoxHeight = (e: ReactMouseEvent<HTMLElement>, nodeId: string): void => {
    e.preventDefault();
    e.stopPropagation();
    useApp.getState().setNodeBoxHeight(nodeId, null);
  };

  /** Coloca el anillo del hueco destino bajo el ítem arrastrado (o lo oculta). */
  const syncSmartDropRing = (): void => {
    const sd = smartItemDragRef.current;
    const el = smartDropRef.current;
    if (!el) return;
    if (!sd || !sd.moved || sd.to === sd.index) {
      if (el.style.display !== "none") el.style.display = "none";
      delete el.dataset.active;
      delete el.dataset.index;
      return;
    }
    const target = sd.targets[sd.to];
    if (!target) {
      el.style.display = "none";
      return;
    }
    const st = useApp.getState();
    const vp = currentTab().viewport;
    const left = st.stageW / 2 + vp.panX + (sd.nodeX + target.x) * vp.zoom;
    const top = st.stageH / 2 + vp.panY + (sd.nodeY + target.y) * vp.zoom;
    el.style.display = "block";
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.width = `${target.w * vp.zoom}px`;
    el.style.height = `${target.h * vp.zoom}px`;
    el.dataset.active = "true";
    el.dataset.index = String(sd.to);
  };

  const hideSmartDropRing = (): void => {
    const el = smartDropRef.current;
    if (!el) return;
    el.style.display = "none";
    delete el.dataset.active;
    delete el.dataset.index;
  };

  /** Suelta el arrastre de ítem SmartArt: reordena (una sola entrada de Undo) o
   *  devuelve el ítem a su hueco con física. */
  const finishSmartItemDrag = (commit: boolean): void => {
    const sd = smartItemDragRef.current;
    if (!sd) return;
    smartItemDragRef.current = null;
    setSmartItemDragUi(null);
    setQuickDrag(false);
    hideSmartDropRing();
    setCursor(spaceHeldRef.current ? "grab" : "default");
    const eng = enginesRef.current.get(sd.tabId);
    if (sd.moved) {
      eng?.releaseSmartArtItem(sd.nodeId);
      if (commit && sd.to !== sd.index) {
        const cur = currentTab();
        const n = nodeById(docToMap(cur.doc), sd.nodeId);
        const art = n?.smartArt;
        if (
          art &&
          art.items.length === sd.count &&
          sd.from >= 0 &&
          sd.from < art.items.length &&
          sd.to >= 0 &&
          sd.to < art.items.length
        ) {
          const items = moveSmartArtItem(art.items, sd.from, sd.to);
          useApp.getState().setNodeSmartArt(sd.nodeId, { ...art, items });
        }
      }
    }
    kick();
  };
  finishSmartItemDragRef.current = finishSmartItemDrag;

  /* Si el arrastre de un ítem SmartArt pierde el puntero (blur, cancelación,
   * cambio de pestaña o desmontaje), se suelta igualmente: un pin colgado deja
   * la simulación en «running» para siempre y el bucle a ~20 fps sin parar. */
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const abort = (): void => {
      if (smartItemDragRef.current) finishSmartItemDragRef.current(false);
    };
    const onWinUp = (ev: PointerEvent): void => {
      const sd = smartItemDragRef.current;
      if (sd && sd.pointerId === ev.pointerId) finishSmartItemDragRef.current(ev.type === "pointerup");
    };
    const onVis = (): void => {
      if (document.visibilityState === "hidden") abort();
    };
    window.addEventListener("blur", abort);
    window.addEventListener("pointercancel", abort);
    window.addEventListener("pointerup", onWinUp);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("blur", abort);
      window.removeEventListener("pointercancel", abort);
      window.removeEventListener("pointerup", onWinUp);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  useEffect(() => {
    const sd = smartItemDragRef.current;
    if (sd && sd.tabId !== tab.id) finishSmartItemDrag(false);
  }, [tab.id]);

  useEffect(() => {
    if (!smartEdit) return;
    const el = smartEditTextRef.current;
    if (!el) return;
    el.focus();
    el.select();
  }, [smartEdit?.nodeId, smartEdit?.index]);

  // ------------------------------------------------------------------ puntero sobre el lienzo

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button === 2 || pinchRef.current) return;
    const target = e.target as HTMLElement | null;
    /* Botón central sobre overlays de edición: permite pan sin cerrar la edición. */
    if (target && target.closest && target.closest("input,textarea,select,button") && e.button !== 1) return;
    markActive();
    const st = useApp.getState();
    /* Modo captura: cualquier pulsación con el botón izquierdo inicia un recorte
     * (nada de selección, nodos, pan ni marquee de selección múltiple). */
    if (captureMode) {
      if (e.button !== 0) return;
      if (st.activePane !== paneIndex) st.focusPane(paneIndex);
      st.closeContextMenu();
      const local = toLocal(e.clientX, e.clientY);
      const limW = Math.max(1, st.stageW);
      const limH = Math.max(1, st.stageH);
      captureDragRef.current = {
        pointerId: e.pointerId,
        startLocalX: clamp(local.x, 0, limW),
        startLocalY: clamp(local.y, 0, limH),
        moved: false,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // sin captura el gesto sigue mientras el puntero esté sobre el lienzo
      }
      hideCaptureRect();
      setCursor("crosshair");
      return;
    }
    if (st.activePane !== paneIndex) st.focusPane(paneIndex);
    const cur = currentTab();
    const curMap = docToMap(cur.doc);
    const wp = toWorld(e.clientX, e.clientY);
    pointerRef.current = { x: wp.x, y: wp.y, active: true };
    st.closeContextMenu();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // sin captura el gesto sigue mientras el puntero esté sobre el lienzo
    }

    /* Modo «Relacionar»: el clic/arrastre elige el ítem destino (se resuelve al
     * soltar) o cancela en vacío; NO arrastra nodos, no hace pan ni marquee. La
     * rueda y la pinza de dos dedos siguen funcionando. */
    if (relatingFrom && isActiveStage && !cur.present) {
      if (e.button !== 0) return;
      if (taskPopId) setTaskPopId(null);
      relPressRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        moved: false,
      };
      updateRelGhost(e.clientX, e.clientY);
      setCursor("crosshair");
      return;
    }

    /* Objetos flotantes del mapa (TextArt): están por encima de los nodos; un
     * clic los selecciona y arrastra en preview (UN changeset al soltar). */
    const mapElHit =
      context === "edit" && e.button === 0 && !spaceHeldRef.current && !cur.present
        ? hitMapElement(curMap.mapElements, wp.x, wp.y)
        : null;
    if (mapElHit) {
      
      if (relCreate) setRelCreate(null);
      if (taskPopId) setTaskPopId(null);
      if (st.selectedMapElId !== mapElHit.id) st.selectMapElement(mapElHit.id);
      mapElDragRef.current = {
        id: mapElHit.id,
        pointerId: e.pointerId,
        mode: "move",
        startClientX: e.clientX,
        startClientY: e.clientY,
        zoom0: cur.viewport.zoom,
        x0: mapElHit.x,
        y0: mapElHit.y,
        w0: mapElHit.w,
        h0: mapElHit.h,
        base: curMap,
        preview: curMap,
        lastX: mapElHit.x,
        lastY: mapElHit.y,
        lastW: mapElHit.w,
        lastH: mapElHit.h,
        moved: false,
      };
      setCursor("grabbing");
      kick();
      return;
    }

    const badgeNode = e.button === 0 && !spaceHeldRef.current ? enramadaHitBadge(curMap, wp.x, wp.y) : null;
    if (badgeNode) {
      
      setTaskPopId(null);
      st.toggleCollapsed(badgeNode.id);
      kick();
      return;
    }
    const groupBadge = e.button === 0 && !spaceHeldRef.current ? enramadaHitGroupBadge(curMap, wp.x, wp.y) : null;
    if (groupBadge) {
      
      setTaskPopId(null);
      st.toggleGroupCollapsed(groupBadge.id);
      kick();
      return;
    }
    /* Tablero analítico: clic directo sobre chip (marca/estado/lado/grupo) en el
     * lienzo. Si el nodo no estaba seleccionado, al soltar sin mover sólo
     * selecciona (tablero intacto); si ya estaba seleccionado, cicla el chip. */
    if (
      e.button === 0 &&
      context === "edit" &&
      !spaceHeldRef.current &&
      isActiveStage &&
      !cur.present &&
      !relatingFrom &&
      !ctxMenuOpen &&
      !dialogOpen
    ) {
      /* Si dos tableros se solapan en Libre, gana el chip pintado más arriba
       * (orden de `orderedNodes` invertido, igual que el pintado del lienzo). */
      const paintOrder = orderedNodes(curMap);
      const rootId = rootOf(curMap)?.id;
      const chipTheme = enramadaThemeOf(cur.doc.theme);
      const chipNumbering = curMap.numbering === true ? enramadaNumbering(curMap) : null;
      for (let oi = paintOrder.length - 1; oi >= 0; oi--) {
        const n = paintOrder[oi];
        if (!n.tablero || n.picture || hidden.has(n.id)) continue;
        const isRootChip = rootId === n.id;
        const b = enramadaNodeBox(n, isRootChip);
        if (wp.x < b.x || wp.x > b.x + b.w || wp.y < b.y || wp.y > b.y + b.h) continue;
        const chipTargets = tableroInlineTargetsFor({
          node: n,
          isRoot: isRootChip,
          theme: chipTheme,
          number: chipNumbering?.get(n.id),
          showOnlyKeywords: curMap.showOnlyKeywords === true,
          lang,
        }).targets;
        const hit = tableroInlineHitTest(chipTargets, wp.x - b.x, wp.y - b.y);
        if (hit && isTableroInlineChipKind(hit.kind)) {
          
          tableroChipPressRef.current = {
            nodeId: n.id,
            pointerId: e.pointerId,
            kind: hit.kind,
            filaId: hit.filaId,
            colId: hit.colId,
            startClientX: e.clientX,
            startClientY: e.clientY,
            moved: false,
            wasSelected: cur.selectionId === n.id && selectedNodeIds(cur).length === 1,
          };
          setCursor("pointer");
          kick();
          return;
        }
      }
    }
    /* Tarea inline: pulsar el pie de tarea de un nodo inicia scrub de la barra
     * (o, si se suelta sin mover, abre/alterna su popover). No arrastra nodo. */
    const footerHit =
      e.button === 0 && !spaceHeldRef.current ? enramadaHitTaskFooter(curMap, wp.x, wp.y) : null;
    if (footerHit) {
      
      e.preventDefault();
      e.stopPropagation();
      if (cur.selectionId !== footerHit.node.id) st.select(footerHit.node.id);
      taskScrubRef.current = {
        nodeId: footerHit.node.id,
        pointerId: e.pointerId,
        box: footerHit.box,
        startClientX: e.clientX,
        startClientY: e.clientY,
        moved: false,
        lastPct: -1,
        at100: false,
      };
      setCursor("ew-resize");
      kick();
      return;
    }
    /* Clic en un chip del desglose rápido: mantiene la selección y no inicia
     * marquee (el doble clic abre su edición in-place). */
    const bdHit = e.button === 0 && !spaceHeldRef.current ? hitBreakdownChipAt(curMap, cur.selectionId, wp.x, wp.y) : null;
    if (bdHit) {
      
      /* Sin preventDefault: deben dispararse click/dblclick para abrir el
       * editor in-place con doble clic. */
      if (cur.selectionId !== bdHit.nodeId) st.select(bdHit.nodeId);
      breakdownClickRef.current = { nodeId: bdHit.nodeId, pointerId: e.pointerId };
      hideMarquee();
      setCursor("pointer");
      return;
    }
    /* Clic en cualquier otro punto del lienzo: cierra el popover de tarea. */
    if (taskPopId) setTaskPopId(null);
    const node = enramadaHitNode(curMap, wp.x, wp.y);
    if (node && e.button === 0 && !spaceHeldRef.current) {
      
      /* Un nuevo pulsar sobre un nodo cancela el lightbox pendiente del clic anterior. */
      clearPhotoClickTimer();
      /* Pulsar un nodo con el mini-form de creación abierto: se cancela el alta. */
      if (relCreate) setRelCreate(null);
      /* Arrastrar un ítem de un SmartArt ya seleccionado: física viva con el
       * dedo/puntero (colisión, enlaces, anclas) y reordenar al soltar sobre
       * otro hueco. Un clic sin mover sigue siendo clic (doble clic edita). */
      if (node.smartArt && cur.selectionId === node.id && !smartEditRef.current) {
        const isRoot = rootOf(curMap)?.id === node.id;
        const art = node.smartArt;
        const sbox = enramadaNodeBox(node, isRoot);
        const eng = enginesRef.current.get(cur.id);
        const rects = resolveSmartArtItemRects(
          art.layout,
          sbox.w,
          sbox.h,
          art.items.length,
          eng?.smartArtLiveRects(node.id),
        );
        const lx0 = wp.x - node.x;
        const ly0 = wp.y - node.y;
        const idx = smartArtItemIndexAt(rects, lx0, ly0, 0);
        if (idx >= 0 && rects[idx]) {
          const r = rects[idx];
          const cx = r.x + r.w / 2;
          const cy = r.y + r.h / 2;
          smartItemDragRef.current = {
            tabId: cur.id,
            nodeId: node.id,
            pointerId: e.pointerId,
            index: idx,
            from: idx,
            to: idx,
            startClientX: e.clientX,
            startClientY: e.clientY,
            grabDx: lx0 - cx,
            grabDy: ly0 - cy,
            zoom0: cur.viewport.zoom,
            nodeX: node.x,
            nodeY: node.y,
            layout: art.layout,
            w: sbox.w,
            h: sbox.h,
            count: art.items.length,
            targets: resolveSmartArtItemRects(art.layout, sbox.w, sbox.h, art.items.length),
            moved: false,
            lx: cx,
            ly: cy,
          };
          hideSmartDropRing();
          setCursor("grab");
          kick();
          return;
        }
      }
      /* Shift/Ctrl/Cmd+clic: suma o quita el nodo de la selección múltiple (sin arrastrar). */
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        st.selectNodeMulti(node.id, true);
        setCursor(spaceHeldRef.current ? "grab" : "default");
        kick();
        return;
      }
      /* Si el nodo ya está en la selección múltiple, el arrastre mueve TODO el grupo. */
      const selectedNow = selectedNodeIds(cur);
      const inMulti = (cur.ui.multiSelection?.length ?? 0) > 0 && selectedNow.includes(node.id);
      const dragIds = inMulti ? selectedNow : [node.id];
      if (!inMulti && cur.selectionId !== node.id) st.select(node.id);
      const blocked = new Set<string>();
      for (const sid of dragIds) for (const sub of subtreeIds(curMap, sid)) blocked.add(sub);
      nodeDragRef.current = {
        id: node.id,
        ids: dragIds,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        nodeX: node.x,
        nodeY: node.y,
        zoom0: cur.viewport.zoom,
        moved: false,
        base: curMap,
        preview: curMap,
        lastX: node.x,
        lastY: node.y,
        reparentId: null,
        dropPlace: null,
        /* En grupo puede reordenarse el bloque aunque se agarre otro miembro;
         * la raíz nunca se reparenta como nodo suelto. */
        canReparent:
          (node.parentId !== null && (!inMulti || cur.selectionId === node.id)) ||
          (inMulti && dragIds.some((sid) => nodeById(curMap, sid)?.parentId != null)),
        blocked,
        startParentId: node.parentId,
      };
      dropRef.current = null;
      ghostRef.current = null;
      dropLineRef.current = null;
      dropModeRef.current = null;
      dropParentRef.current = null;
      ghostKeyRef.current = "";
      syncDropState();
      setCursor("grabbing");
      kick();
      return;
    }
    /* Relación cruzada: clic cerca de su polilínea (≈9 px de pantalla → mundo)
     * la selecciona y abre su editor. Prioridad: nodo > relación > arista del
     * árbol > fondo. En táctil se decide al soltar (tap sin arrastre) para no
     * robar el paneo de un dedo. */
    if (e.button === 0 && !spaceHeldRef.current && !node && e.pointerType !== "touch") {
      const zoomRel = Math.max(0.05, cur.viewport.zoom);
      const relHit = hitRelationship(curMap, wp.x, wp.y, 9 / zoomRel);
      if (relHit) {
        pickRelationship(relHit.rel.id);
        hideMarquee();
        setCursor("default");
        kick();
        return;
      }
    }
    /* Arista / rótulo del nexo: clic en la línea (tolerancia ~9 px de pantalla,
     * escalada por zoom) o en el rótulo selecciona la arista y muestra su mini
     * barra. Si el nexo tiene texto, pulsar y arrastrar desliza el rótulo por
     * la polilínea real (preview en vivo; un solo changeset al soltar). Nunca
     * intercepta clics de nodo, pan (Espacio/botón central/táctil) ni marquee. */
    if (e.button === 0 && !spaceHeldRef.current && e.pointerType !== "touch" && !node) {
      const engLt = enginesRef.current.get(cur.id) ?? syncEngine();
      if (engLt) {
        const geoms = linkTextGeomsNow(engLt, cur);
        const zoomNow = Math.max(0.05, cur.viewport.zoom);
        const labelGeom = hitLinkLabelAt(geoms, wp.x, wp.y, zoomNow);
        const edgeHit = labelGeom
          ? null
          : engLt.hitTestLinkEdge(wp.x, wp.y, 9 / zoomNow, { timeMs: 0, reduced: reducedRef.current });
        const edgeId = labelGeom ? labelGeom.nodeId : edgeHit?.nodeId ?? null;
        if (edgeId) {
          if (relCreate) setRelCreate(null);
          /* Clic normal: SÓLO ese nexo. Ctrl/Cmd/Shift+clic: lo añade o quita
           * de la selección múltiple de nexos (excluyente con nodos). */
          const additive = e.ctrlKey || e.metaKey || e.shiftKey;
          if (additive) st.selectEdgeMulti(edgeId, true);
          else if (
            cur.ui.edgeSelectionId !== edgeId ||
            cur.selectionId !== null ||
            (cur.ui.multiEdgeSelection?.length ?? 0) > 0
          ) {
            st.selectEdge(edgeId);
          }
          const geom = geoms.find((g) => g.nodeId === edgeId) ?? null;
          const edgeNode = nodeById(curMap, edgeId);
          if (!additive && geom && (cleanEnramadaLinkText(edgeNode?.linkText) || geom.graphic) && geom.pts.length >= 2) {
            
            const p0 = nearestPointOnPolyline(geom.pts, wp.x, wp.y);
            const pointerT0 = p0 ? p0.t : geom.t;
            labelDragRef.current = {
              nodeId: edgeId,
              pointerId: e.pointerId,
              startClientX: e.clientX,
              startClientY: e.clientY,
              zoom0: cur.viewport.zoom,
              moved: false,
              pts: geom.pts.map((pt) => ({ x: pt.x, y: pt.y })),
              arcTotal: geom.arc.total,
              runWidth: geom.run.totalWidth,
              offsetT: geom.t - pointerT0,
              t: geom.t,
              lastT: geom.t,
              base: curMap,
              preview: curMap,
            };
          }
          setCursor("default");
          kick();
          return;
        }
      }
    }
    if (e.button === 1 || (e.button === 0 && e.pointerType !== "touch" && spaceHeldRef.current)) {
      /* Pan: botón central/rueda o Espacio+arrastrar (también sobre nodos). */
      if (e.button === 1) e.preventDefault();
      panRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        panX: cur.viewport.panX,
        panY: cur.viewport.panY,
        moved: false,
      };
      setCursor("grabbing");
      return;
    }
    if (e.button === 0 && e.pointerType === "touch") {
      /* Táctil: un dedo en el fondo desplaza la cámara (dos dedos = pinza). */
      panRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        panX: cur.viewport.panX,
        panY: cur.viewport.panY,
        moved: false,
      };
      setCursor("grabbing");
      return;
    }
    if (e.button === 0 && !spaceHeldRef.current) {
      /* Arrastrar el interior vacío del marco de un grupo mueve a todos sus miembros. */
      const hullGroup = enramadaHitGroupHull(curMap, wp.x, wp.y);
      if (hullGroup) {
        const ids = groupMemberIds(curMap, hullGroup.id);
        if (ids.length > 0) {

          groupDragRef.current = {
            pointerId: e.pointerId,
            groupId: hullGroup.id,
            ids,
            startClientX: e.clientX,
            startClientY: e.clientY,
            zoom0: cur.viewport.zoom,
            base: curMap,
            preview: curMap,
            moved: false,
            dx: 0,
            dy: 0,
          };
          setCursor("grabbing");
          kick();
          return;
        }
      }
    }
    if (e.button === 0) {
      /* Fondo con botón izquierdo: rectángulo de selección (marquee). Un clic
       * limpio (sin mover >5px) limpia la selección al soltar. */
      const local = toLocal(e.clientX, e.clientY);
      marqueeRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startLocalX: local.x,
        startLocalY: local.y,
        startWorldX: wp.x,
        startWorldY: wp.y,
        moved: false,
        additive: e.shiftKey,
      };
      hideMarquee();
      setCursor("crosshair");
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!wrapRef.current) return;
    /* Puntero sobre el popover de tarea: no es lienzo (ni hover, ni cursor, ni pinza). */
    if (fromTaskPop(e.target)) return;
    /* Cualquier movimiento del puntero sobre el lienzo despierta el bucle. */
    markActive();
    /* Arrastre de un asa de ancho en curso: el cursor se mantiene y el gesto
     * lo lleva su listener de ventana (no es hover ni arrastre de nodo). */
    if (widthResizeRef.current) {
      setCursor("ew-resize");
      return;
    }
    if (heightResizeRef.current) {
      setCursor("ns-resize");
      return;
    }
    /* Modo captura: sólo dibuja el rectángulo de recorte (sin hover ni pinza). */
    if (captureMode) {
      const cd = captureDragRef.current;
      if (!cd || cd.pointerId !== e.pointerId) return;
      const st = useApp.getState();
      const local = toLocal(e.clientX, e.clientY);
      const cx = clamp(local.x, 0, Math.max(1, st.stageW));
      const cy = clamp(local.y, 0, Math.max(1, st.stageH));
      if (!cd.moved && Math.hypot(cx - cd.startLocalX, cy - cd.startLocalY) < 5) return;
      cd.moved = true;
      showCaptureRect(cd.startLocalX, cd.startLocalY, cx, cy);
      setCursor("crosshair");
      return;
    }
    const wp = toWorld(e.clientX, e.clientY);
    pointerRef.current = { x: wp.x, y: wp.y, active: true };
    /* Modo «Relacionar»: la línea fantasma sigue al puntero/dedo y el nodo
     * candidato se resalta; el resto de gestos del lienzo no corren. */
    if (relatingFrom && isActiveStage && !currentTab().present) {
      const press = relPressRef.current;
      if (press && press.pointerId === e.pointerId && !press.moved) {
        press.moved = Math.hypot(e.clientX - press.startClientX, e.clientY - press.startClientY) >= 6;
      }
      if (!pinchRef.current) updateRelGhost(e.clientX, e.clientY);
      return;
    }
    if (pinchRef.current) return;

    const tcp = tableroChipPressRef.current;
    if (tcp && tcp.pointerId === e.pointerId) {
      if (!tcp.moved && Math.hypot(e.clientX - tcp.startClientX, e.clientY - tcp.startClientY) >= 5) tcp.moved = true;
      setCursor("pointer");
      return;
    }

    /* Tarea inline: scrub sobre la barra del pie (fija el % mientras se arrastra). */
    const sc = taskScrubRef.current;
    if (sc && sc.pointerId === e.pointerId) {
      const dxPx = e.clientX - sc.startClientX;
      const dyPx = e.clientY - sc.startClientY;
      if (!sc.moved && Math.hypot(dxPx, dyPx) < 4) return;
      sc.moved = true;
      setCursor("ew-resize");
      const raw = taskBarPctAt(sc.box, wp.x);
      /* Paso 5 % por defecto; Alt = 1 % para ajuste fino. */
      const step = e.altKey ? 1 : 5;
      const pct = clamp(Math.round(raw / step) * step, 0, 100);
      if (pct === sc.lastPct) return;
      sc.lastPct = pct;
      useApp.getState().setNodeTask(sc.nodeId, { progress: pct }, "bar");
      if (pct >= 100) {
        if (!sc.at100) {
          sc.at100 = true;
          /* Chispas + cierre del popover si estaba abierto (el store ya celebró). */
          window.dispatchEvent(new CustomEvent("enr-task-done", { detail: { nodeId: sc.nodeId } }));
        }
      } else {
        sc.at100 = false;
      }
      kick();
      return;
    }

    const sd = smartItemDragRef.current;
    if (sd && sd.pointerId === e.pointerId) {
      const dxPx = e.clientX - sd.startClientX;
      const dyPx = e.clientY - sd.startClientY;
      if (!sd.moved && Math.hypot(dxPx, dyPx) < 5) return;
      const curWp = toWorld(e.clientX, e.clientY);
      const lx = curWp.x - sd.nodeX - sd.grabDx;
      const ly = curWp.y - sd.nodeY - sd.grabDy;
      sd.lx = lx;
      sd.ly = ly;
      if (!sd.moved) {
        /* Al cruzar el umbral nace la simulación con el ítem sujeto; desde
         * aquí cada movimiento reacomoda a los demás con colisión/colisión.
         * Sin runtime físico (p. ej. reduced-motion) el arrastre sigue
         * funcionando como reordenación directa guiada por el anillo. */
        const eng0 = enginesRef.current.get(sd.tabId) ?? syncEngine();
        eng0?.dragSmartArtItem(sd.nodeId, sd.index, lx, ly);
        sd.moved = true;
        setSmartItemDragUi({ nodeId: sd.nodeId, index: sd.index });
        setQuickDrag(true);
        setCursor("grabbing");
      } else {
        enginesRef.current.get(sd.tabId)?.dragSmartArtItem(sd.nodeId, sd.index, lx, ly);
      }
      sd.to = smartArtDropIndexAt(sd.layout, sd.w, sd.h, sd.count, lx, ly, sd.from, 10);
      syncSmartDropRing();
      kick();
      return;
    }

    /* Arrastre del rótulo de una arista: el rótulo sigue la proyección del
     * puntero sobre la polilínea real (con desfase de agarre) y se limita al
     * tramo útil; el mapa preview lleva `linkTextT` y el renderer lo dibuja. */
    const ld = labelDragRef.current;
    if (ld && ld.pointerId === e.pointerId) {
      const dxPx = e.clientX - ld.startClientX;
      const dyPx = e.clientY - ld.startClientY;
      if (!ld.moved && Math.hypot(dxPx, dyPx) < 4) return;
      if (!ld.moved) {
        ld.moved = true;
        setQuickDrag(true);
      }
      const near = nearestPointOnPolyline(ld.pts, wp.x, wp.y);
      if (near) {
        const raw = near.t + ld.offsetT;
        const t = Math.round(clampLinkTextT(raw, ld.arcTotal, ld.runWidth, 6) * 10000) / 10000;
        ld.t = t;
        ld.lastT = t;
      }
      ld.preview = {
        ...ld.base,
        nodes: ld.base.nodes.map((n) => (n.id === ld.nodeId ? { ...n, linkTextT: ld.lastT } : n)),
      };
      setCursor("grabbing");
      kick();
      return;
    }

    const med = mapElDragRef.current;
    if (med && med.pointerId === e.pointerId) {
      const dxPx = e.clientX - med.startClientX;
      const dyPx = e.clientY - med.startClientY;
      if (!med.moved && Math.hypot(dxPx, dyPx) < 4) return;
      if (!med.moved) setQuickDrag(true);
      med.moved = true;
      const dwx = dxPx / Math.max(0.05, med.zoom0);
      const dwy = dyPx / Math.max(0.05, med.zoom0);
      const patch = med.mode === "move" ? { x: med.x0 + dwx, y: med.y0 + dwy } : { w: med.w0 + dwx, h: med.h0 + dwy };
      const updated = updateMapTextArtElement(med.base, med.id, patch);
      const elUpdated = (updated.mapElements ?? []).find((x) => x.id === med.id);
      if (elUpdated) {
        med.preview = updated;
        med.lastX = elUpdated.x;
        med.lastY = elUpdated.y;
        med.lastW = elUpdated.w;
        med.lastH = elUpdated.h;
        setMapElDragUi({ id: elUpdated.id, x: elUpdated.x, y: elUpdated.y, w: elUpdated.w, h: elUpdated.h });
      }
      setCursor(med.mode === "resize" ? "nwse-resize" : "grabbing");
      kick();
      return;
    }

    const nd = nodeDragRef.current;
    if (nd && nd.pointerId === e.pointerId) {
      const dxPx = e.clientX - nd.startClientX;
      const dyPx = e.clientY - nd.startClientY;
      if (!nd.moved && Math.hypot(dxPx, dyPx) < 5) return;
      /* Arrastre real: oculta la barra rápida y las asas (siguen al doc, no al preview). */
      if (!nd.moved) {

        setQuickDrag(true);
        setNodeDragActive(true);
      }
      nd.moved = true;
      const dwx = dxPx / nd.zoom0;
      const dwy = dyPx / nd.zoom0;
      /* Preview por rAF: un nodo o TODO el grupo seleccionado con el mismo delta. */
      const preview =
        nd.ids.length > 1
          ? moveNodesByPure(nd.base, nd.ids, dwx, dwy)
          : moveNode(nd.base, nd.id, nd.nodeX + dwx, nd.nodeY + dwy);
      let reparentId: string | null = null;
      let dropPlace: "child" | "before" | "after" | null = null;
      const tabGhost = currentTab();
      const dragPlace = placementModeOf(tabGhost.ui.mode);
      const orderedDrag = nd.canReparent && isOrderedPlacementMode(dragPlace);
      /* En Estructurado el nodo sigue libremente al puntero (como Libre) y no
       * hay fantasma de reflujo; las bandas/huecos de Ordenado siguen marcando
       * el destino de orden/reparentado. */
      const reflowGhost = dragPlace === "structured";
      let orderedRes: ReturnType<typeof resolveOrderedDrop> = null;
      if (orderedDrag) {
        /* Ordenado (MindManager): el destino sale de la SECUENCIA VISUAL.
         * Bandas universales 30/40/30 en la caja de un nodo: arriba = antes,
         * abajo = después (reordenar), centro = HIJO del destino; la raíz
         * entera = hijo de la raíz; los huecos entre filas insertan ahí.
         * Con selección múltiple, el bloque entero se mueve/convierte. */
        orderedRes = resolveOrderedDrop(nd.base, nd.ids, wp);
        if (orderedRes) {
          const childMode = orderedRes.kind === "child";
          reparentId = orderedRes.targetId;
          dropPlace = childMode ? "child" : orderedRes.kind;
          dropLineRef.current = orderedRes.line;
          dropModeRef.current = childMode ? "child" : "reorder";
          dropParentRef.current = childMode ? orderedRes.parentId : null;
        } else {
          dropLineRef.current = null;
          dropModeRef.current = null;
          dropParentRef.current = null;
        }
      } else if (nd.canReparent) {
        const cand = enramadaHitNode(preview, wp.x, wp.y, { exclude: nd.blocked });
        if (cand) {
          let place: "child" | "before" | "after" = "child";
          if (cand.parentId !== null) {
            /* Libre: bandas superior/inferior para reordenar como hermano. */
            const cb = enramadaNodeBox(cand, false);
            const band = Math.max(10, Math.min(34, cb.h * 0.28));
            if (wp.y <= cb.y + band) place = "before";
            else if (wp.y >= cb.y + cb.h - band) place = "after";
          }
          if (place === "child") {
            if (cand.id !== nd.startParentId) {
              reparentId = cand.id;
              dropPlace = "child";
            }
          } else {
            reparentId = cand.id;
            dropPlace = place;
          }
        }
        dropLineRef.current = null;
        dropModeRef.current = null;
        dropParentRef.current = null;
      } else {
        dropLineRef.current = null;
        dropModeRef.current = null;
        dropParentRef.current = null;
      }
      nd.preview = preview;
      nd.reparentId = reparentId;
      nd.dropPlace = dropPlace;
      dropRef.current = reparentId;
      /* Modo Ordenado: fantasma en la caja EXACTA que ocupará el nodo tras
       * reordenar/reparentar y reacomodar todo, con su número destino.
       * Estructurado: sin reflujo, el nodo ya se ve moverse con el puntero. */
      if (orderedDrag && reflowGhost) {
        const layG = isEnramadaLayout(tabGhost.ui.layout) ? tabGhost.ui.layout : ENRAMADA_DEFAULT_LAYOUT;
        const idsKey = nd.ids.slice().sort().join(",");
        const gkey = orderedRes
          ? `${idsKey}>${orderedRes.kind}:${orderedRes.targetId}:${orderedRes.parentId}|${layG}`
          : "";
        if (orderedRes && ghostKeyRef.current !== gkey) {
          ghostKeyRef.current = gkey;
          const movedG = applyOrderedDrop(nd.base, nd.ids, orderedRes);
          /* El fantasma marca la caja exacta que ocupará el bloque arrastrado
           * con la misma colocación local que aplica el store (sin reflujo
           * global del resto del mapa). */
          const arrangedG = movedG
            ? applyOrderedDropLocal(nd.base, nd.ids, orderedRes, {
                layout: layG,
                spacing: useApp.getState().nodeSpacing,
              }) ?? movedG
            : null;
          const anchorId = tabGhost.selectionId && nd.ids.includes(tabGhost.selectionId) ? tabGhost.selectionId : nd.id;
          const tgtG = arrangedG ? nodeById(arrangedG, anchorId) : null;
          if (arrangedG && tgtG) {
            const gb = enramadaNodeBox(tgtG, tgtG.parentId === null);
            const label = enramadaNumbering(arrangedG).get(anchorId) ?? "";
            ghostRef.current = { x: tgtG.x, y: tgtG.y, w: gb.w, h: gb.h, shape: isPlateStyle(tgtG.style) ? "plate" : "round", label };
          } else {
            ghostRef.current = null;
          }
        } else if (!orderedRes) {
          ghostKeyRef.current = "";
          ghostRef.current = null;
        }
      } else {
        ghostKeyRef.current = "";
        ghostRef.current = null;
      }
      syncDropState();
      const pn = nodeById(preview, nd.id);
      if (pn) {
        nd.lastX = pn.x;
        nd.lastY = pn.y;
      }
      setCursor(reparentId && dropPlace === "child" ? "alias" : "grabbing");
      kick();
      return;
    }

    const gd = groupDragRef.current;
    if (gd && gd.pointerId === e.pointerId) {
      const dxPx = e.clientX - gd.startClientX;
      const dyPx = e.clientY - gd.startClientY;
      if (!gd.moved && Math.hypot(dxPx, dyPx) < 5) return;
      if (!gd.moved) setQuickDrag(true);
      gd.moved = true;
      const dwx = dxPx / gd.zoom0;
      const dwy = dyPx / gd.zoom0;
      gd.dx = dwx;
      gd.dy = dwy;
      gd.preview = moveNodesByPure(gd.base, gd.ids, dwx, dwy);
      setCursor("grabbing");
      kick();
      return;
    }

    const mq = marqueeRef.current;
    if (mq && mq.pointerId === e.pointerId) {
      const dx = e.clientX - mq.startClientX;
      const dy = e.clientY - mq.startClientY;
      if (!mq.moved && Math.hypot(dx, dy) < 5) return;

      mq.moved = true;
      const local = toLocal(e.clientX, e.clientY);
      showMarquee(mq.startLocalX, mq.startLocalY, local.x, local.y);
      setCursor("crosshair");
      return;
    }

    const pan = panRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      const dx = e.clientX - pan.startX;
      const dy = e.clientY - pan.startY;
      if (!pan.moved && Math.hypot(dx, dy) < 4) return;
      pan.moved = true;
      if (context === "view") viewerMovedRef.current = true;
      pan.nextX = pan.panX + dx;
      pan.nextY = pan.panY + dy;
      if (!pan.raf) {
        pan.raf = window.requestAnimationFrame(() => {
          const cur = panRef.current;
          if (!cur || cur !== pan) return;
          cur.raf = undefined;
          if (cur.moved && cur.nextX !== undefined && cur.nextY !== undefined) {
            useApp.getState().setPan(cur.nextX, cur.nextY);
          }
        });
      }
      return;
    }

    if (e.pointerType === "touch") return;
    const curMap = docToMap(currentTab().doc);
    const badge = enramadaHitBadge(curMap, wp.x, wp.y);
    if (badge) {
      if (hoverRef.current !== null) {
        hoverRef.current = null;
        kick();
      }
      setCursor("pointer");
      return;
    }
    /* Tarea inline: sobre el pie de tarea el cursor invita a arrastrar la barra. */
    const footerHover = enramadaHitTaskFooter(curMap, wp.x, wp.y);
    if (footerHover) {
      if (hoverRef.current !== footerHover.node.id) {
        hoverRef.current = footerHover.node.id;
        kick();
      }
      setCursor(spaceHeldRef.current ? "grab" : "ew-resize");
      return;
    }
    const node = enramadaHitNode(curMap, wp.x, wp.y);
    const id = node?.id ?? null;
    if (hoverRef.current !== id) {
      hoverRef.current = id;
      kick();
    }
    let cursor = spaceHeldRef.current ? "grab" : "default";
    if (node && node.id === currentTab().selectionId && node.smartArt && !smartEditRef.current && !spaceHeldRef.current) {
      const isRoot = rootOf(curMap)?.id === node.id;
      const sbox = enramadaNodeBox(node, isRoot);
      const eng = enginesRef.current.get(currentTab().id);
      const rects = resolveSmartArtItemRects(
        node.smartArt.layout,
        sbox.w,
        sbox.h,
        node.smartArt.items.length,
        eng?.smartArtLiveRects(node.id),
      );
      if (smartArtItemIndexAt(rects, wp.x - node.x, wp.y - node.y, 0) >= 0) cursor = "grab";
    }
    /* Hover sobre una relación cruzada: cursor de enlace (clic = seleccionar). */
    if (!node && cursor === "default" && (curMap.relationships?.length ?? 0) > 0) {
      const zoomH = Math.max(0.05, currentTab().viewport.zoom);
      if (hitRelationship(curMap, wp.x, wp.y, 9 / zoomH)) cursor = "pointer";
    }
    setCursor(cursor);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // el puntero ya no estaba capturado
    }
    /* Modo captura: soltar con rect ≥ 8 px captura esa zona; clic sin arrastrar
     * (o rect más pequeño que el mínimo) captura la vista completa. */
    const cd = captureDragRef.current;
    if (cd && cd.pointerId === e.pointerId) {
      captureDragRef.current = null;
      hideCaptureRect();
      setCursor(captureMode ? "crosshair" : "default");
      if (e.type === "pointerup") {
        let crop: CaptureCrop | null = null;
        if (cd.moved) {
          const st = useApp.getState();
          const local = toLocal(e.clientX, e.clientY);
          const cx = clamp(local.x, 0, Math.max(1, st.stageW));
          const cy = clamp(local.y, 0, Math.max(1, st.stageH));
          crop = normalizeCaptureCrop(
            { x: cd.startLocalX, y: cd.startLocalY, w: cx - cd.startLocalX, h: cy - cd.startLocalY },
            st.stageW,
            st.stageH,
          );
        }
        onCaptureRegion?.(crop);
      }
      return;
    }
    /* Modo «Relacionar»: soltar sobre OTRO nodo elige destino y abre el mini-form;
     * soltar en vacío cancela el modo; soltar sobre el origen lo mantiene. */
    const rp = relPressRef.current;
    if (rp && rp.pointerId === e.pointerId) {
      relPressRef.current = null;
      if (e.type === "pointerup") {
        const stNow = useApp.getState();
        const fromId = stNow.relatingFrom;
        if (fromId) {
          const curMapUp = docToMap(currentTab().doc);
          const wpUp = toWorld(e.clientX, e.clientY);
          const hitUp = enramadaHitNode(curMapUp, wpUp.x, wpUp.y);
          if (hitUp && hitUp.id !== fromId) {
            openRelCreate(fromId, hitUp.id, e.pointerType);
            hideRelGhost();
          } else if (!hitUp) {
            stNow.cancelRelating();
            hideRelGhost();
          }
        }
      }
      setCursor("default");
      kick();
      return;
    }
    /* Tablero analítico: soltar clic sobre chip del lienzo. */
    const tcp = tableroChipPressRef.current;
    if (tcp && tcp.pointerId === e.pointerId) {
      tableroChipPressRef.current = null;
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (!tcp.moved && e.type === "pointerup") {
        const stNow = useApp.getState();
        if (!tcp.wasSelected) {
          stNow.select(tcp.nodeId);
        } else if (e.detail <= 1) {
          const mNow = docToMap(currentTab().doc);
          const nNow = nodeById(mNow, tcp.nodeId);
          if (nNow && nNow.tablero && !nNow.picture) {
            const nextTb = tableroInlineCycleChip(nNow.tablero, tcp);
            stNow.setNodeTablero(tcp.nodeId, nextTb, tableroInlineChipCoalesceKey(tcp.kind, tcp.filaId, tcp.colId));
          }
        }
      }
      kick();
      return;
    }
    /* Tarea inline: soltar el scrub de la barra. Clic limpio (sin mover) =
     * abrir/alternar el popover del nodo; nunca dispara arrastre de nodo ni
     * el toggle de efecto de un clic en nodo. */
    const bc = breakdownClickRef.current;
    if (bc && bc.pointerId === e.pointerId) {
      breakdownClickRef.current = null;
      setCursor(spaceHeldRef.current ? "grab" : "default");
      kick();
      return;
    }
    const sc = taskScrubRef.current;
    if (sc && sc.pointerId === e.pointerId) {
      taskScrubRef.current = null;
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (!sc.moved && e.type === "pointerup") {
        if (currentTab().selectionId !== sc.nodeId) useApp.getState().select(sc.nodeId);
        setTaskPopId((prev) => (prev === sc.nodeId ? null : sc.nodeId));
      }
      kick();
      return;
    }
    const sb = smartItemDragRef.current;
    if (sb && sb.pointerId === e.pointerId) {
      finishSmartItemDrag(e.type === "pointerup");
      return;
    }
    /* Soltar el arrastre del rótulo: un solo changeset (Deshacer real) con la
     * fracción final `linkTextT`; un clic limpio no crea override (sólo selecciona). */
    const ld = labelDragRef.current;
    if (ld && ld.pointerId === e.pointerId) {
      labelDragRef.current = null;
      setQuickDrag(false);
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (ld.moved && e.type === "pointerup") {
        const t = Math.round(clampLinkTextT(ld.lastT, ld.arcTotal, ld.runWidth, 6) * 10000) / 10000;
        useApp.getState().setNodeLinkTextT(ld.nodeId, t);
      }
      /* Resincroniza el motor con el mapa vigente (doc actualizado o base). */
      const engLd = syncEngine();
      if (engLd) drawNow();
      kick();
      return;
    }
    const med = mapElDragRef.current;
    if (med && med.pointerId === e.pointerId) {
      mapElDragRef.current = null;
      setMapElDragUi(null);
      setQuickDrag(false);
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (med.moved && e.type === "pointerup") {
        useApp.getState().updateMapTextArt(
          med.id,
          med.mode === "move" ? { x: med.lastX, y: med.lastY } : { w: med.lastW, h: med.lastH },
        );
      }
      const engMed = syncEngine();
      if (engMed) drawNow();
      kick();
      return;
    }
    const nd = nodeDragRef.current;
    if (nd && nd.pointerId === e.pointerId) {
      nodeDragRef.current = null;
      setNodeDragActive(false);
      dropRef.current = null;
      ghostRef.current = null;
      dropLineRef.current = null;
      dropModeRef.current = null;
      dropParentRef.current = null;
      ghostKeyRef.current = "";
      syncDropState();
      setQuickDrag(false);
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (nd.moved) {
        /* Catálogo fotográfico: arrastrar una foto sobre otra la reordena
         * (intercambio + nueva disposición); nunca se mueve libremente. */
        if (!handleCatalogStageDrop(nd.base, nd.id, nd.ids, nd.lastX, nd.lastY)) {
          const target = nd.reparentId && nd.canReparent ? nd.reparentId : null;
          useApp.getState().dropNode(nd.id, nd.lastX, nd.lastY, target, target && nd.dropPlace ? nd.dropPlace : undefined, nd.ids);
        }

      } else if (e.type === "pointerup") {

        /* Clic limpio sobre un nodo que forma parte de una selección múltiple:
         * colapsa la selección a ESE nodo y el Auto-zoom vuela a él (sin tener
         * que clicar fuera y volver a seleccionar). */
        const curE = currentTab();
        if ((curE.ui.multiSelection?.length ?? 0) > 0 && selectedNodeIds(curE).includes(nd.id)) {
          useApp.getState().select(nd.id);
        }
        /* Clic limpio en un nodo con efecto: abre/cierra su cáscara (además lo selecciona). */
        const nn = nodeById(docToMap(curE.doc), nd.id);
        if (nn?.effect) {
          const engE = syncEngine();
          if (engE) {
            const nowE = performance.now();
            const openNext = engE.toggleNodeEffect(nd.id, nowE);
            if (nn.effect) {
              /* La animación (abrir con cola / cerrar) mantiene el bucle activo
               * el tiempo que dura, sin depender de más interacción. */
              const fullFx = effectDurationMs(nn.effectMs);
              const fxMs = openNext ? fullFx + EFFECT_RESIDUAL_MS : Math.max(220, Math.round(fullFx * 0.45));
              fxBusyUntilRef.current = nowE + fxMs + 250;
            }
            engE.step(nowE, pointerRef.current);
            drawNow();
            /* Sólo al ABRIR la cáscara suena su SFX (si el interruptor está activo). */

          }
        } else if (nn?.picture && isPhotoCatalogDoc(curE.doc)) {
          /* Catálogo fotográfico: clic limpio en una foto → lightbox a pantalla
           * completa. Se retarda ~240 ms para no interferir con el doble clic
           * (renombrado en línea) ni con la selección inmediata del nodo. */
          if (photoClickTimerRef.current) window.clearTimeout(photoClickTimerRef.current);
          photoClickTimerRef.current = window.setTimeout(() => {
            photoClickTimerRef.current = 0;
            openPhotoLightbox(nn);
          }, 240);
        }
      }
      kick();
      return;
    }
    const gd = groupDragRef.current;
    if (gd && gd.pointerId === e.pointerId) {
      groupDragRef.current = null;
      setQuickDrag(false);
      setCursor(spaceHeldRef.current ? "grab" : "default");
      if (e.type === "pointerup") {
        if (gd.moved) {
          useApp.getState().moveNodesBy(gd.ids, gd.dx, gd.dy);
        } else {
          /* Clic limpio en el marco del grupo: selecciona el conjunto (y con Auto-zoom lo encuadra). */
          useApp.getState().setMultiSelection(gd.ids, gd.ids[0] ?? null);
        }
      }

      kick();
      return;
    }
    const mq = marqueeRef.current;
    if (mq && mq.pointerId === e.pointerId) {
      marqueeRef.current = null;
      hideMarquee();
      setCursor(spaceHeldRef.current ? "grab" : "default");
      const st = useApp.getState();
      if (mq.moved && e.type === "pointerup") {
        /* Marquee: selecciona los nodos visibles cuya caja intersecta el rectángulo
         * (coords de mundo); con Shift SUMA a la selección existente. */
        const cur = currentTab();
        const curMap = docToMap(cur.doc);
        const endW = toWorld(e.clientX, e.clientY);
        const rect = {
          x: mq.startWorldX,
          y: mq.startWorldY,
          w: endW.x - mq.startWorldX,
          h: endW.y - mq.startWorldY,
        };
        const hits = nodesInRect(curMap, rect, true);
        const before = selectedNodeIds(cur);
        const merged: string[] = [];
        const seen = new Set<string>();
        const add = (id: string): void => {
          if (seen.has(id)) return;
          seen.add(id);
          merged.push(id);
        };
        if (mq.additive) before.forEach(add);
        hits.forEach(add);
        if (merged.length === 0) {
          /* Rectángulo vacío: sin Shift limpia la selección; con Shift no toca nada. */
          if (!mq.additive) st.select(null);
        } else {
          const root = rootOf(curMap);
          const prevFocus = cur.selectionId;
          const keepFocus = mq.additive && !!prevFocus && merged.includes(prevFocus);
          /* Foco preferente no raíz (así Supr borra el grupo sin topar con la raíz). */
          const focus = keepFocus && prevFocus ? prevFocus : merged.find((id) => id !== root?.id) ?? merged[0];
          st.setMultiSelection(merged, focus);
        }
      } else if (!mq.moved && e.type === "pointerup") {
        /* Clic limpio en el fondo: limpia la selección (el blur del editor confirma antes). */
        st.select(null);
      }
      kick();
      return;
    }
    const pan = panRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      if (pan.raf) {
        window.cancelAnimationFrame(pan.raf);
        pan.raf = undefined;
      }
      if (pan.moved && pan.nextX !== undefined && pan.nextY !== undefined) {
        useApp.getState().setPan(pan.nextX, pan.nextY);
      }
      panRef.current = null;
      setCursor(spaceHeldRef.current ? "grab" : "default");
      // Clic limpio en el fondo: limpia la selección (el blur del editor confirma antes).
      if (!pan.moved && e.type === "pointerup" && e.pointerType === "touch") {
        /* Tap táctil sin arrastre: si cae sobre una relación, la selecciona y abre
         * su editor; si cae sobre un nexo (línea o rótulo), selecciona ese nexo;
         * si no, limpia la selección como siempre. */
        const stTap = useApp.getState();
        const curTap = currentTab();
        const wpTap = toWorld(e.clientX, e.clientY);
        const relTap = hitRelationship(docToMap(curTap.doc), wpTap.x, wpTap.y, 11 / Math.max(0.05, curTap.viewport.zoom));
        if (relTap) {
          pickRelationship(relTap.rel.id);
        } else {
          const engTap = enginesRef.current.get(curTap.id) ?? syncEngine();
          let edgeTap: string | null = null;
          if (engTap) {
            const geomsTap = linkTextGeomsNow(engTap, curTap);
            const zoomTap = Math.max(0.05, curTap.viewport.zoom);
            const labelTap = hitLinkLabelAt(geomsTap, wpTap.x, wpTap.y, zoomTap);
            const edgeHitTap = labelTap
              ? null
              : engTap.hitTestLinkEdge(wpTap.x, wpTap.y, 12 / zoomTap, { timeMs: 0, reduced: reducedRef.current });
            edgeTap = labelTap ? labelTap.nodeId : edgeHitTap?.nodeId ?? null;
          }
          if (edgeTap) stTap.selectEdge(edgeTap);
          else stTap.select(null);
        }
      }
    }
  };

  const onPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    setQuickDrag(false);
    if (tableroChipPressRef.current && tableroChipPressRef.current.pointerId === e.pointerId) {
      tableroChipPressRef.current = null;
      setCursor(captureMode ? "crosshair" : spaceHeldRef.current ? "grab" : "default");
      return;
    }
    /* Modo relacionar: se cancela la pulsación pendiente (el modo sigue). */
    if (relPressRef.current && relPressRef.current.pointerId === e.pointerId) {
      relPressRef.current = null;
      setCursor(relatingFrom ? "crosshair" : "default");
    }
    const cd = captureDragRef.current;
    if (cd && cd.pointerId === e.pointerId) {
      captureDragRef.current = null;
      hideCaptureRect();
      setCursor(captureMode ? "crosshair" : "default");
      return;
    }
    if (breakdownClickRef.current && breakdownClickRef.current.pointerId === e.pointerId) {
      breakdownClickRef.current = null;
      setCursor(spaceHeldRef.current ? "grab" : "default");
      return;
    }
    const sc = taskScrubRef.current;
    if (sc && sc.pointerId === e.pointerId) {
      taskScrubRef.current = null;
      setCursor(captureMode ? "crosshair" : spaceHeldRef.current ? "grab" : "default");
      return;
    }
    const sb = smartItemDragRef.current;
    if (sb && sb.pointerId === e.pointerId) {
      finishSmartItemDrag(false);
      return;
    }
    const ld = labelDragRef.current;
    if (ld && ld.pointerId === e.pointerId) {
      labelDragRef.current = null;
      setQuickDrag(false);
      setCursor(captureMode ? "crosshair" : spaceHeldRef.current ? "grab" : "default");
      const engLd = syncEngine();
      if (engLd) drawNow();
      kick();
      return;
    }
    const medCancel = mapElDragRef.current;
    if (medCancel && medCancel.pointerId === e.pointerId) {
      mapElDragRef.current = null;
      setMapElDragUi(null);
      setQuickDrag(false);
      setCursor(spaceHeldRef.current ? "grab" : "default");
      const engMedCancel = syncEngine();
      if (engMedCancel) drawNow();
      kick();
      return;
    }
    const nd = nodeDragRef.current;
    if (nd && nd.pointerId === e.pointerId) {
      cancelNodeDrag();
      return;
    }
    if (marqueeRef.current && marqueeRef.current.pointerId === e.pointerId) {
      marqueeRef.current = null;
      hideMarquee();
      setCursor("default");
      return;
    }
    if (panRef.current && panRef.current.pointerId === e.pointerId) {
      if (panRef.current.raf) window.cancelAnimationFrame(panRef.current.raf);
      panRef.current = null;
      setCursor(spaceHeldRef.current ? "grab" : "default");
    }
  };

  const onPointerLeave = () => {
    pointerRef.current = { ...pointerRef.current, active: false };
    if (captureMode) {
      if (!captureDragRef.current) setCursor("crosshair");
      return;
    }
    /* Modo relacionar: sin pulsación activa, el fantasma se oculta al salir del lienzo. */
    if (relatingFrom && !relPressRef.current) {
      relLastClientRef.current = null;
      hideRelGhost();
    }
    hoverRef.current = null;
    if (
      !nodeDragRef.current &&
      !mapElDragRef.current &&
      !labelDragRef.current &&
      !panRef.current &&
      !marqueeRef.current &&
      !taskScrubRef.current &&
      !smartItemDragRef.current &&
      !relBendDragRef.current &&
      !relLabelDragRef.current
    ) {
      setCursor(spaceHeldRef.current ? "grab" : "default");
    }
    kick();
  };

  const onDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    clearPhotoClickTimer();
    /* Si un clic lento alcanzó a abrir el lightbox, el doble clic lo cierra y
     * sigue con la edición inline normal del nodo. */
    closePhotoLightbox();
    if (captureMode) return;
    if (relatingFrom && isActiveStage) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest && target.closest("input,textarea,select,button")) return;
    if (relCreate) setRelCreate(null);
    const cur = currentTab();
    const curMap = docToMap(cur.doc);
    const wp = toWorld(e.clientX, e.clientY);
    if (context === "edit" && !cur.present) {
      const elDbl = hitMapElement(curMap.mapElements, wp.x, wp.y);
      if (elDbl) {
        
        e.stopPropagation();
        useApp.getState().selectMapElement(elDbl.id);
        setMapElEditId(elDbl.id);
        return;
      }
    }
    if (enramadaHitBadge(curMap, wp.x, wp.y)) return;
    /* Doble clic en un chip del desglose rápido visible (nodo seleccionado):
     * edición in-place del texto del ítem con overlay tipo píldora idéntico. */
    const bdHit = hitBreakdownChipAt(curMap, cur.selectionId, wp.x, wp.y);
    if (bdHit) {
      
      e.stopPropagation();
      useApp.getState().select(bdHit.nodeId);
      openBreakdownEdit(bdHit.nodeId, bdHit.index);
      return;
    }
    const node = enramadaHitNode(curMap, wp.x, wp.y);
    if (!node) {
      /* Doble clic sobre una arista/rótulo: si cae en un rótulo con posición
       * manual lo devuelve a su sitio automático (borra `linkTextT`); si cae en
       * la línea (o el rótulo ya es automático) abre el editor en línea. */
      const engLt = enginesRef.current.get(cur.id) ?? syncEngine();
      if (!engLt) return;
      const geoms = linkTextGeomsNow(engLt, cur);
      const zoomNow = Math.max(0.05, cur.viewport.zoom);
      const labelGeom = hitLinkLabelAt(geoms, wp.x, wp.y, zoomNow);
      const edgeHit = labelGeom
        ? null
        : engLt.hitTestLinkEdge(wp.x, wp.y, 9 / zoomNow, { timeMs: 0, reduced: reducedRef.current });
      const edgeId = labelGeom ? labelGeom.nodeId : edgeHit?.nodeId ?? null;
      if (!edgeId) return;
      
      e.stopPropagation();
      const edgeNode = nodeById(curMap, edgeId);
      if (!edgeNode || !edgeNode.parentId) return;
      if (labelGeom && labelGeom.manualT != null) {
        useApp.getState().selectEdge(edgeId);
        useApp.getState().setNodeLinkTextT(edgeId, null);
        return;
      }
      useApp.getState().selectEdge(edgeId);
      openLinkLabelEdit(edgeId);
      return;
    }
    
    e.stopPropagation();
    useApp.getState().select(node.id);
    /* Tablero analítico: doble clic abre «Configuración detallada del item»
     * directamente en la pestaña Tablero. La edición inline sobre el lienzo
     * queda en la barra rápida del ítem («Editar tablero aquí») y en el menú
     * contextual. */
    if (node.tablero) {
      setTableroInline(null);
      window.dispatchEvent(new CustomEvent("enr-node-settings", { detail: { nodeId: node.id, tab: "tablero" } }));
      return;
    }
    /* Doble clic en un ítem SmartArt = edición in-place del ítem (título y
     * detalle) sobre su rect real; en el resto del SmartArt = «Configuración
     * detallada del item» en la pestaña Tablero (`enr-node-settings`). */
    if (node.smartArt) {
      const isRoot = rootOf(curMap)?.id === node.id;
      const box = enramadaNodeBox(node, isRoot);
      const eng = enginesRef.current.get(cur.id);
      const rects = resolveSmartArtItemRects(
        node.smartArt.layout,
        box.w,
        box.h,
        node.smartArt.items.length,
        eng?.smartArtLiveRects(node.id),
      );
      const idx = smartArtItemIndexAt(rects, wp.x - node.x, wp.y - node.y, 4);
      if (idx >= 0 && openSmartEdit(node.id, idx)) return;
      window.dispatchEvent(new CustomEvent("enr-node-settings", { detail: { nodeId: node.id, tab: "tablero" } }));
      return;
    }
    

    useApp.getState().beginRename(node.id, { keepCamera: true });
  };

  const onContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (captureMode) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest && target.closest("input,textarea,select,button")) return;
    /* Clic derecho en modo relacionar: cancela el modo (como Esc). */
    if (relatingFrom && isActiveStage) {
      relPressRef.current = null;
      hideRelGhost();
      useApp.getState().cancelRelating();
      return;
    }
    setTaskPopId(null);
    const cur = currentTab();
    const curMap = docToMap(cur.doc);
    const wp = toWorld(e.clientX, e.clientY);
    if (context === "edit" && !cur.present) {
      const elCtx = hitMapElement(curMap.mapElements, wp.x, wp.y);
      if (elCtx) {
        useApp.getState().selectMapElement(elCtx.id);
        useApp.getState().closeContextMenu();
        return;
      }
    }
    const node = enramadaHitBadge(curMap, wp.x, wp.y) ?? enramadaHitNode(curMap, wp.x, wp.y);
    const st = useApp.getState();
    if (!node) {
      st.closeContextMenu();
      return;
    }
    
    const x = clamp(e.clientX, 8, Math.max(8, window.innerWidth - 240));
    const y = clamp(e.clientY, 8, Math.max(8, window.innerHeight - 420));
    /* Si el nodo ya forma parte de la selección (p. ej. multiselección), el
     * menú contextual NO la colapsa: «Organizar › Crear contorno» envuelve toda
     * la selección. Si no, se selecciona el nodo pulsado como siempre. */
    if (!selectedNodeIds(cur).includes(node.id)) st.select(node.id);
    st.openContextMenu(x, y, node.id);
  };

  // ------------------------------------------------------------------ editor en línea sobre el nodo

  const editingNode = editingId ? nodeById(map, editingId) : undefined;
  const mapRoot = rootOf(map);
  /* «Mapa de mapas»: insignia DOM (esquina superior derecha) en cada nodo visible con `mapFile`. */
  const mapBadges = captureMode ? [] : map.nodes.filter((n) => !!n.mapFile && !hidden.has(n.id));
  /* Tarea inline: anclaje del popover (centro del pie + caja del nodo en px locales del escenario). */
  const popNode = taskPopId && !captureMode && !hidden.has(taskPopId) ? nodeById(map, taskPopId) : undefined;
  let popAnchor: { cx: number; top: number; bottom: number } | null = null;
  if (popNode && popNode.task) {
    const popIsRoot = !!mapRoot && popNode.id === mapRoot.id;
    const popNb = enramadaNodeBox(popNode, popIsRoot);
    const popFb = taskFooterBoxOf(popNode, popIsRoot);
    popAnchor = {
      cx: stageW / 2 + panX + (popFb ? popFb.cx : popNode.x) * zoom,
      top: stageH / 2 + panY + (popNode.y - popNb.h / 2) * zoom,
      bottom: stageH / 2 + panY + (popNode.y + popNb.h / 2) * zoom,
    };
  }
  const inlineTheme = enramadaThemeOf(doc.theme);
  const inlineMctx = measureCtx2d();

  let editorEl: JSX.Element | null = null;
  if (editingNode && !hidden.has(editingNode.id) && !captureMode && !tab.present) {
    const root = rootOf(map);
    const isRoot = editingNode.id === root?.id;
    const rawDraft = titleDraft && titleDraft.nodeId === editingNode.id ? titleDraft.text : editingNode.title;
    /* Título vacío/espacios durante el tecleo: se pinta un marcador invisible
     * (ancho 0) para que el auto-ajuste no dibuje el «…» de respaldo. */
    const displayTitle = rawDraft.replace(/\s/g, "") === "" ? "\u200b" : rawDraft;
    const draftNode: EnramadaNode = { ...editingNode, title: displayTitle };
    const box = enramadaNodeBox(draftNode, isRoot);
    const number = map.numbering === true ? enramadaNumbering(map).get(editingNode.id) : undefined;
    const rollup = taskRollupOf(map, editingNode.id);
    let overlayStyle: CSSProperties | null = null;
    let diagLines = 1;
    let titleCx = 0;
    let titleCy = 0;
    if (editingNode.picture) {
      /* Ítem-imagen: el título se edita en la banda de leyenda bajo la foto. */
      const inner = pictureInnerRect(draftNode);
      const capH = Math.max(22, inner.captionH || 28);
      const cyWorld = inner.y + inner.h + capH / 2 + 1;
      titleCx = 0;
      titleCy = cyWorld;
      overlayStyle = {
        left: stageW / 2 + panX + (editingNode.x + inner.x + 2) * zoom,
        top: stageH / 2 + panY + (editingNode.y + cyWorld - capH / 2) * zoom,
        width: Math.max(24, (inner.w - 4) * zoom),
        height: capH * zoom,
        fontFamily: withCjkFonts("Segoe UI, system-ui, sans-serif"),
        fontWeight: 700,
        fontSize: (isRoot ? 14 : 12.5) * zoom,
        lineHeight: `${capH * zoom}px`,
        textAlign: "left",
        caretColor: inlineTheme.textMain,
      };
    } else if (!editingNode.smartArt && !editingNode.tablero) {
      const plan: NodeTitlePlan | null = inlineMctx
        ? planNodeTitle(inlineMctx, draftNode, isRoot, inlineTheme, rollup, number)
        : null;
      if (plan) {
        const prefW = prefixWidthOf({ prefix: plan.prefix, fontSize: plan.fontSize, weight: plan.weight, family: plan.family });
        titleCx = plan.align === "center" ? plan.drawX : plan.x + plan.w / 2;
        titleCy = plan.y + plan.h / 2;
        overlayStyle = {
          left: stageW / 2 + panX + (editingNode.x + plan.x) * zoom,
          top: stageH / 2 + panY + (editingNode.y + plan.y) * zoom,
          width: Math.max(12, plan.w * zoom),
          height: Math.max(1, plan.h * zoom),
          fontFamily: withCjkFonts(plan.family),
          fontWeight: plan.weight,
          fontSize: plan.fontSize * zoom,
          lineHeight: `${plan.lineH * zoom}px`,
          textAlign: plan.align,
          textIndent: prefW > 0 ? prefW * zoom : undefined,
          caretColor: plan.color,
        };
        diagLines = plan.lines.length;
      }
    } else if (editingNode.smartArt) {
      const hdr: SmartArtHeaderPlan | null = inlineMctx
        ? planSmartArtHeader(inlineMctx, draftNode, inlineTheme, isRoot, box.w, box.h, number)
        : null;
      if (hdr) {
        const prefW = prefixWidthOf({ prefix: hdr.prefix, fontSize: hdr.fontSize, weight: hdr.weight, family: hdr.family });
        titleCx = hdr.left + hdr.maxW / 2;
        titleCy = (hdr.centersY[0] ?? 0) + ((hdr.lines.length - 1) * hdr.lineH) / 2;
        const topWorld = editingNode.y + hdr.centersY[0] - hdr.lineH / 2;
        overlayStyle = {
          left: stageW / 2 + panX + (editingNode.x + hdr.left) * zoom,
          top: stageH / 2 + panY + topWorld * zoom,
          width: Math.max(12, hdr.maxW * zoom),
          height: Math.max(1, hdr.lines.length) * hdr.lineH * zoom,
          fontFamily: withCjkFonts(hdr.family),
          fontWeight: hdr.weight,
          fontSize: hdr.fontSize * zoom,
          lineHeight: `${hdr.lineH * zoom}px`,
          textAlign: "left",
          textIndent: prefW > 0 ? prefW * zoom : undefined,
          caretColor: hdr.color,
        };
        diagLines = hdr.lines.length;
      }
    }

    if (overlayStyle) {
      editorEl = (
        <NodeTitleEditor
          key={editingNode.id}
          style={overlayStyle}
          label={S.inspector.nodeTitle}
          value={rawDraft}
          lines={diagLines}
          boxW={box.w}
          boxH={box.h}
          zoom={zoom}
          nodeCx={stageW / 2 + panX + editingNode.x * zoom}
          nodeCy={stageH / 2 + panY + editingNode.y * zoom}
          nodeBoxW={box.w}
          nodeBoxH={box.h}
          titleCx={titleCx}
          titleCy={titleCy}
          onChange={(v) => setTitleDraft({ nodeId: editingNode.id, text: v })}
          onCommit={(v) => useApp.getState().renameNode(editingNode.id, v)}
          onCancel={() => useApp.getState().endRename()}
          onInsertChild={(v) => {
            const st = useApp.getState();
            st.renameNode(editingNode.id, v);
            st.addChild(editingNode.id);
          }}
        />
      );
    }
  }

  /* Edición in-place de un ítem SmartArt: overlay transparente con la
   * tipografía/tamaño REALES de la tarjeta; el renderer pinta el borrador. */
  let smartEditorEl: JSX.Element | null = null;
  const smartNode = smartEdit ? nodeById(map, smartEdit.nodeId) : undefined;
  if (
    smartEdit &&
    smartNode?.smartArt &&
    smartEdit.tabId === tab.id &&
    !editingId &&
    !captureMode &&
    !tab.present &&
    !hidden.has(smartEdit.nodeId)
  ) {
    const art = smartNode.smartArt;
    const isRoot = mapRoot?.id === smartNode.id;
    const sbox = enramadaNodeBox(smartNode, isRoot);
    const eng = enginesRef.current.get(tab.id);
    const rects = resolveSmartArtItemRects(art.layout, sbox.w, sbox.h, art.items.length, eng?.smartArtLiveRects(smartNode.id));
    const rc = rects[smartEdit.index];
    const textPlan: SmartArtItemTextPlan | null = smartArtItemTextPlan(
      art.layout,
      rects,
      smartArtContentBox(sbox.w, sbox.h),
      art.items.length,
      smartEdit.index,
      { text: smartEdit.text, sub: smartEdit.sub },
    );
    if (rc && textPlan) {
      const fam = "Segoe UI, system-ui, sans-serif";
      const roleColor = (role: "text" | "sub" | "dark" | "darkSub"): string =>
        role === "dark" ? "#0b0714" : role === "darkSub" ? "rgba(11,7,20,0.8)" : role === "sub" ? inlineTheme.textNote : inlineTheme.textMain;
      const fieldStyle = (b: SmartArtItemTextPlan["text"]): CSSProperties => {
        const fs = b.fontSize * zoom;
        const hPx = Math.max(10, fs * 1.55);
        const prefW = b.prefix
          ? prefixWidthOf({ prefix: b.prefix, fontSize: b.fontSize, weight: b.weight, family: fam })
          : 0;
        return {
          position: "absolute",
          left: (b.left - rc.x) * zoom,
          top: (b.centerY - rc.y) * zoom - hPx / 2,
          width: Math.max(12, b.maxW * zoom),
          height: hPx,
          margin: 0,
          padding: 0,
          border: 0,
          outline: "none",
          background: "transparent",
          fontFamily: withCjkFonts(fam),
          fontWeight: b.weight,
          fontSize: fs,
          lineHeight: `${hPx}px`,
          textAlign: b.align,
          textIndent: prefW > 0 ? prefW * zoom : undefined,
          caretColor: roleColor(b.colorRole),
          color: "transparent",
          WebkitTextFillColor: "transparent",
          boxShadow: "none",
          borderRadius: 0,
          pointerEvents: "auto",
        };
      };
      smartEditorEl = (
        <SmartArtItemEditor
          wrapperStyle={{
            position: "absolute",
            left: stageW / 2 + panX + (smartNode.x + rc.x) * zoom,
            top: stageH / 2 + panY + (smartNode.y + rc.y) * zoom,
            width: rc.w * zoom,
            height: rc.h * zoom,
            zIndex: 9,
            pointerEvents: "none",
          }}
          titleStyle={fieldStyle(textPlan.text)}
          subStyle={fieldStyle(textPlan.sub)}
          text={smartEdit.text}
          sub={smartEdit.sub}
          textLabel={S.smartart.itemPlaceholder}
          subLabel={S.smartart.subPlaceholder}
          textRef={smartEditTextRef}
          subRef={smartEditSubRef}
          onChangeText={(v) => setSmartEdit((cur) => (cur ? { ...cur, text: v } : cur))}
          onChangeSub={(v) => setSmartEdit((cur) => (cur ? { ...cur, sub: v } : cur))}
          onKeyField={onSmartEditKey}
          onBlurWrapper={() => commitSmartEdit("stay")}
        />
      );
    }
  }

  /* Edición in-place de un chip de desglose rápido: píldora DOM idéntica al
   * chip real (fondo, borde, burbuja con icono, color y tipografía); el
   * renderer omite esa fila y dibuja su bracito hacia la píldora. */
  let breakdownEditorEl: JSX.Element | null = null;
  if (bdEdit && bdEdit.tabId === tab.id && !captureMode && !tab.present && !hidden.has(bdEdit.nodeId)) {
    const bdNode = nodeById(map, bdEdit.nodeId);
    const bdItems = nodeBreakdownOf(bdNode);
    if (bdNode && bdItems && bdEdit.index >= 0 && bdEdit.index < bdItems.length) {
      const draftText = bdEdit.text.replace(/\s/g, "") === "" ? "\u200b" : bdEdit.text;
      const draftItems = bdItems.map((it, i) => (i === bdEdit.index ? { ...it, text: draftText } : it));
      const draftMap: EnramadaMap = {
        ...map,
        nodes: map.nodes.map((n) => (n.id === bdNode.id ? { ...n, breakdown: draftItems } : n)),
      };
      const draftBdNode = draftMap.nodes.find((n) => n.id === bdNode.id) ?? bdNode;
      const measure = inlineMctx ? breakdownMeasureWith(inlineMctx) : undefined;
      const layout: BreakdownLayout | null = breakdownLayoutForNode(draftMap, draftBdNode, measure);
      const row = layout?.rows[bdEdit.index];
      if (layout && row) {
        const accent = bdNode.color && /^#[0-9a-f]{6}$/i.test(bdNode.color) ? bdNode.color : inlineTheme.accent;
        const left = stageW / 2 + panX + (bdNode.x + row.chip.x) * zoom;
        const top = stageH / 2 + panY + (bdNode.y + row.chip.y) * zoom;
        const wPx = Math.max(8, row.chip.w * zoom);
        const hPx = Math.max(8, row.chip.h * zoom);
        const bubblePx = Math.max(6, (layout.iconR * 2 + 1.6) * zoom);
        const bx = (row.bx - row.chip.x) * zoom;
        const by = (row.by - row.chip.y) * zoom;
        const glyphPx = Math.max(4, layout.iconR * 1.26 * zoom);
        const fs = BREAKDOWN_FONT_SIZE * zoom;
        const side = layout.side;
        const txWorld = side > 0 ? row.bx + layout.iconR + 5.5 : row.bx - layout.iconR - 5.5;
        const inputLeft = side > 0 ? (txWorld - row.chip.x) * zoom : 3 * zoom;
        const inputWidth =
          side > 0
            ? Math.max(10, (row.chip.x + row.chip.w - txWorld - 2) * zoom)
            : Math.max(10, (txWorld - row.chip.x - 3) * zoom);
        breakdownEditorEl = (
          <BreakdownChipEditor
            pillStyle={{
              position: "absolute",
              left,
              top,
              width: wPx,
              height: hPx,
              zIndex: 10,
              boxSizing: "border-box",
              borderRadius: hPx / 2,
              background: withAlpha(inlineTheme.cardPlate, 0.94),
              border: `${Math.max(0.8, 1.2 * zoom)}px solid ${withAlpha(accent, 0.5)}`,
              boxShadow: "none",
              pointerEvents: "auto",
            }}
            bubbleStyle={{
              position: "absolute",
              left: bx - bubblePx / 2,
              top: by - bubblePx / 2,
              width: bubblePx,
              height: bubblePx,
              boxSizing: "border-box",
              borderRadius: "50%",
              background: inlineTheme.cardPlate,
              border: `${Math.max(0.8, 1.6 * zoom)}px solid ${withAlpha(accent, 0.92)}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: accent,
            }}
            iconStyle={{ width: glyphPx, height: glyphPx, display: "block", flex: "none" }}
            inputStyle={{
              position: "absolute",
              left: inputLeft,
              top: 0,
              width: inputWidth,
              height: hPx,
              margin: 0,
              padding: 0,
              border: 0,
              outline: "none",
              background: "transparent",
              color: inlineTheme.textMain,
              caretColor: inlineTheme.textMain,
              fontFamily: withCjkFonts(BREAKDOWN_FONT_STACK),
              fontWeight: 600,
              fontSize: fs,
              lineHeight: `${hPx}px`,
              textAlign: side > 0 ? "left" : "right",
              boxShadow: "none",
              borderRadius: 0,
            }}
            iconSvg={breakdownIconSvg(row.icon, { size: Math.max(4, Math.round(glyphPx)), strokeWidth: (2.05 * 24) / Math.max(1, layout.iconR * 1.26) })}
            text={bdEdit.text}
            label={cxT(lang, "Ítem del desglose rápido", "Quick breakdown item", "Item do detalhamento rápido", "Élément du détail rapide", "Element der Schnellaufschlüsselung")}
            inputRef={bdEditInputRef}
            onChange={(v) => setBdEdit((cur) => (cur ? { ...cur, text: v } : cur))}
            onKeyDown={onBreakdownEditKey}
            onBlurWrapper={() => commitBreakdownEdit("commit", bdEditInputRef.current?.value)}
          />
        );
      }
    }
  }

  const selSmartNode = selectedId ? nodeById(map, selectedId) : undefined;
  const selSmartArt = selSmartNode?.smartArt;
  const selSmartBox = selSmartNode && selSmartArt ? enramadaNodeBox(selSmartNode, rootOf(map)?.id === selSmartNode.id) : null;
  const selSmartScreen = selSmartBox
    ? {
        left: stageW / 2 + panX + selSmartBox.x * zoom,
        top: stageH / 2 + panY + selSmartBox.y * zoom,
        w: selSmartBox.w * zoom,
        h: selSmartBox.h * zoom,
      }
    : null;
  const smartHandles: Array<{ name: string; hx: number; hy: number }> = [
    { name: "nw", hx: -1, hy: -1 },
    { name: "n", hx: 0, hy: -1 },
    { name: "ne", hx: 1, hy: -1 },
    { name: "e", hx: 1, hy: 0 },
    { name: "se", hx: 1, hy: 1 },
    { name: "s", hx: 0, hy: 1 },
    { name: "sw", hx: -1, hy: 1 },
    { name: "w", hx: -1, hy: 0 },
  ];
  /* Botones «×» por ítem SmartArt (mismo encuadre que la edición en línea): quitar sin abrir la Ficha.
   * Su posición inicial es la canónica asentada; el layout effect y el bucle
   * existente del Stage la sustituyen por la escena viva mientras dura la
   * animación física (sin rAF propios ni re-render por frame). */
  const selSmartItemTools =
    selSmartNode && selSmartArt && selSmartScreen
      ? (() => {
          const isRoot = mapRoot?.id === selSmartNode.id;
          const box = enramadaNodeBox(selSmartNode, isRoot);
          const rects = resolveSmartArtItemRects(selSmartArt.layout, box.w, box.h, selSmartArt.items.length);
          const frame: SmartArtOverlayFrame = {
            stageW,
            stageH,
            panX,
            panY,
            zoom,
            nodeX: selSmartNode.x,
            nodeY: selSmartNode.y,
            screenLeft: selSmartScreen.left,
            screenTop: selSmartScreen.top,
          };
          return rects.map((r, i) => ({ i, ...smartArtItemToolPoint(r, frame) }));
        })()
      : [];

  /* Edición en línea SmartArt: si el nodo desaparece, se oculta, cambia la
   * pestaña o su estructura (ítems, layout, tamaño, posición) mientras la
   * física está congelada, se cierra el editor y se reanuda la simulación. */
  useEffect(() => {
    if (!smartEdit) return;
    const ed = smartEdit;
    let invalid = ed.tabId !== tab.id || tab.present || captureMode || hidden.has(ed.nodeId);
    if (!invalid) {
      const n = nodeById(map, ed.nodeId);
      const art = n?.smartArt;
      if (!n || !art || ed.index < 0 || ed.index >= art.items.length) invalid = true;
      else if (smartEditSig(n, art, mapRoot?.id === n.id) !== ed.sig) invalid = true;
    }
    if (invalid) closeSmartEdit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [smartEdit, map, tab.id, tab.present, captureMode, hidden, mapRoot]);

  /* Coloca los botones «×» por ítem en la escena viva del renderer (o en la
   * canónica si no hay runtime físico, p. ej. reduced-motion). Se escribe el
   * estilo solo si cambió: coste O(ítems) por llamada y cero en reposo. */
  const syncSmartOverlay = (eng: EnramadaRenderer | null): void => {
    if (!selSmartNode || !selSmartArt || !selSmartScreen || smartEdit || smartItemDragUi) return;
    const isRoot = mapRoot?.id === selSmartNode.id;
    const box = enramadaNodeBox(selSmartNode, isRoot);
    const rects = resolveSmartArtItemRects(
      selSmartArt.layout,
      box.w,
      box.h,
      selSmartArt.items.length,
      eng?.smartArtLiveRects(selSmartNode.id),
    );
    if (rects.length === 0) return;
    const frame: SmartArtOverlayFrame = {
      stageW,
      stageH,
      panX,
      panY,
      zoom,
      nodeX: selSmartNode.x,
      nodeY: selSmartNode.y,
      screenLeft: selSmartScreen.left,
      screenTop: selSmartScreen.top,
    };
    for (let i = 0; i < rects.length; i++) {
      const btn = smartToolRefs.current[i];
      if (!btn) continue;
      const pt = smartArtItemToolPoint(rects[i], frame);
      const l = `${pt.left}px`;
      const t = `${pt.top}px`;
      if (btn.style.left !== l) btn.style.left = l;
      if (btn.style.top !== t) btn.style.top = t;
    }
  };
  smartOverlaySyncRef.current = syncSmartOverlay;

  /* Tras cada render: sincroniza el runtime con el documento actual (arranca
   * el reflujo si cambió) y coloca los overlays en la escena viva ANTES de
   * pintar (así ningún re-render de React los deja un frame en la canónica
   * mientras dura la animación). El bucle del Stage, que ya existe mientras
   * `smartArtMotionActive()`, los actualiza en cada frame; en reposo no hay
   * bucle ni rAF. */
  useLayoutEffect(() => {
    if (!selSmartNode || !selSmartArt || !selSmartScreen || smartEdit || smartItemDragUi) return;
    const eng = syncEngine();
    if (!eng) return;
    eng.step(performance.now());
    syncSmartOverlay(eng);
  });

  /* Barra contextual del ítem (web y escritorio): píldora flotante junto al
   * ÚNICO nodo seleccionado. Se oculta con multiselección, captura, edición en
   * línea/SmartArt, popover de tarea, presentación, menú contextual o diálogo
   * abiertos, arrastre/redimensión activos o nodo plegado (oculto). */
  const quickIds = selectedNodeIds(tab);
  const quickCandidate = quickIds.length === 1 ? nodeById(map, quickIds[0]) : null;
  const quickNode =
    quickCandidate &&
    !hidden.has(quickCandidate.id) &&
    !captureMode &&
    !editingId &&
    !smartEdit &&
    !bdEdit &&
    !taskPopId &&
    !tab.present &&
    !ctxMenuOpen &&
    !dialogOpen &&
    !quickDrag &&
    !relatingFrom &&
    !relCreate
      ? quickCandidate
      : null;
  let quickAnchor: { left: number; top: number; placement: "top" | "bottom" } | null = null;
  if (quickNode) {
    const quickIsRoot = !!mapRoot && quickNode.id === mapRoot.id;
    const qBox = enramadaNodeBox(quickNode, quickIsRoot);
    /* Mismo encuadre mundo → pantalla que las insignias de mapa y el popover de tarea. */
    const boxTop = stageH / 2 + panY + qBox.y * zoom;
    const boxBottom = boxTop + qBox.h * zoom;
    const cx = stageW / 2 + panX + quickNode.x * zoom;
    /* Con tiradores de ALTO visibles (edición de un solo nodo), la píldora se
     * aparta 22 px más para no tapar el tirador superior/inferior (z-index 19
     * sobre los tiradores): el tirador mide 44×14 y va 14 px fuera del borde. */
    const clearHandles =
      context === "edit" &&
      !captureMode &&
      !tab.present &&
      !editingId &&
      !smartEdit &&
      !bdEdit &&
      !taskPopId &&
      !ctxMenuOpen &&
      !dialogOpen &&
      quickIds.length === 1 &&
      !hidden.has(quickNode.id)
        ? 22
        : 0;
    const aboveRoom = boxTop - 10 - clearHandles;
    const belowRoom = stageH - boxBottom - 10 - clearHandles;
    /* Sin sitio encima (< 60 px al borde superior) → debajo del nodo con flecha hacia arriba. */
    const placement: "top" | "bottom" = boxTop >= 60 + clearHandles || aboveRoom >= belowRoom ? "top" : "bottom";
    quickAnchor = { left: cx, top: placement === "top" ? boxTop - clearHandles : boxBottom + clearHandles, placement };
  }

  /* Barra contextual de la ARISTA seleccionada (rótulo del nexo) + editor en
   * línea del rótulo: el ancla es el rótulo real (geometría compartida) o,
   * si el nexo aún no tiene texto, el punto medio de la arista. Se oculta en
   * Presentar/captura/ediciones/diálogos/arrastres, igual que NodeQuickBar. */
  const edgeSelId = edgeSelectionOf(tab);
  const edgeSelCandidate = edgeSelId ? nodeById(map, edgeSelId) : null;
  const linkQuickNode =
    edgeSelCandidate &&
    !!edgeSelCandidate.parentId &&
    !hidden.has(edgeSelCandidate.id) &&
    !captureMode &&
    !editingId &&
    !smartEdit &&
    !bdEdit &&
    !taskPopId &&
    !tab.present &&
    !ctxMenuOpen &&
    !dialogOpen &&
    !quickDrag &&
    !labelEdit &&
    !relatingFrom &&
    !relCreate
      ? edgeSelCandidate
      : null;
  /** Anclaje (px locales) del rótulo/arista de `nodeId`: caja real o punto medio. */
  const linkAnchorFor = (
    nodeId: string,
  ): { left: number; top: number; placement: "top" | "bottom"; boxTop: number; boxBottom: number } | null => {
    const n = nodeById(map, nodeId);
    if (!n || !n.parentId) return null;
    const engA = enginesRef.current.get(tab.id) ?? null;
    let wb: { x: number; y: number; w: number; h: number } | null = null;
    if (engA) {
      try {
        const g = linkTextGeomsNow(engA, tab).find((x) => x.nodeId === nodeId) ?? null;
        if (g) wb = g.run.box;
      } catch {
        wb = null;
      }
    }
    if (!wb) {
      const par = nodeById(map, n.parentId);
      if (par) {
        const mx = (par.x + n.x) / 2;
        const my = (par.y + n.y) / 2;
        wb = { x: mx - 12, y: my - 9, w: 24, h: 18 };
      }
    }
    if (!wb) return null;
    const cx = stageW / 2 + panX + (wb.x + wb.w / 2) * zoom;
    const boxTop = stageH / 2 + panY + wb.y * zoom;
    const boxBottom = stageH / 2 + panY + (wb.y + wb.h) * zoom;
    const placement: "top" | "bottom" = boxTop >= 62 || boxTop - 10 >= stageH - boxBottom ? "top" : "bottom";
    return { left: cx, top: placement === "top" ? boxTop : boxBottom, placement, boxTop, boxBottom };
  };
  const linkQuickAnchor = linkQuickNode ? linkAnchorFor(linkQuickNode.id) : null;
  const linkQuickManualT = linkQuickNode ? cleanEnramadaLinkTextT(linkQuickNode.linkTextT) ?? null : null;
  const linkQuickHasChildren = linkQuickNode ? map.nodes.some((n) => n.parentId === linkQuickNode.id) : false;
  /* Editor en línea del rótulo (sobre el lienzo, junto al rótulo/arista). */
  let labelEditEl: JSX.Element | null = null;
  if (labelEdit && !labelEdit.relId && !captureMode && !tab.present) {
    const edNode = nodeById(map, labelEdit.nodeId);
    if (edNode && edNode.parentId && !hidden.has(edNode.id)) {
      const anchor = linkAnchorFor(edNode.id);
      if (anchor) {
        const editPlacement: "top" | "bottom" = anchor.boxTop < 96 ? "bottom" : "top";
        labelEditEl = (
          <LinkLabelEditor
            key={`link-label-edit-${edNode.id}`}
            nodeId={edNode.id}
            initial={cleanLinkTextGraphic(edNode.linkTextGraphic)?.text ?? edNode.linkText ?? ""}
            left={anchor.left}
            top={editPlacement === "top" ? anchor.boxTop : anchor.boxBottom}
            placement={editPlacement}
            stageW={stageW}
            stageH={stageH}
            lang={lang}
            onDone={closeLinkLabelEdit}
          />
        );
      }
    }
  }

  /* Editor en línea de la etiqueta de una relación cruzada (mismo componente,
   * `relId` hace que Enter/✓/clic fuera escriban `label` y Esc cancele). */
  const relLabelEditMissing =
    !!labelEdit?.relId && !(map.relationships ?? []).some((r) => r && r.id === labelEdit.relId);
  useEffect(() => {
    if (relLabelEditMissing) setLabelEdit(null);
  }, [relLabelEditMissing]);
  let relLabelEditEl: JSX.Element | null = null;
  if (labelEdit?.relId && !captureMode && !tab.present) {
    const rEd = (map.relationships ?? []).find((r) => r && r.id === labelEdit.relId) ?? null;
    if (rEd) {
      const rGeom = relationshipWorldGeometry(map, rEd);
      if (rGeom && rGeom.samples.length >= 2) {
        const lt =
          typeof rEd.labelT === "number" && Number.isFinite(rEd.labelT)
            ? Math.min(0.98, Math.max(0.02, rEd.labelT))
            : 0.5;
        const anchorW = rGeom.anchors[0]?.point ?? pointAtPolylineT(rGeom.samples, lt);
        const cx = stageW / 2 + panX + anchorW.x * zoom;
        const boxTop = stageH / 2 + panY + (anchorW.y - 14) * zoom;
        const boxBottom = stageH / 2 + panY + (anchorW.y + 14) * zoom;
        const editPlacement: "top" | "bottom" = boxTop < 96 ? "bottom" : "top";
        relLabelEditEl = (
          <LinkLabelEditor
            key={`rel-label-edit-${rEd.id}`}
            nodeId={rEd.id}
            relId={rEd.id}
            initial={cleanLinkTextGraphic(rEd.linkTextGraphic)?.text ?? rEd.label ?? ""}
            left={cx}
            top={editPlacement === "top" ? boxTop : boxBottom}
            placement={editPlacement}
            stageW={stageW}
            stageH={stageH}
            lang={lang}
            onDone={closeLinkLabelEdit}
          />
        );
      }
    }
  }

  




  /* Objeto flotante del mapa seleccionado (TextArt): marco + asa de redimensión
   * y borrado, con los valores preview mientras se arrastra/redimensiona. */
  const selectedMapElRaw = selectedMapElId
    ? (map.mapElements ?? []).find((el) => el?.id === selectedMapElId) ?? null
    : null;
  const selectedMapElView = selectedMapElRaw && mapElDragUi && mapElDragUi.id === selectedMapElRaw.id
    ? { ...selectedMapElRaw, x: mapElDragUi.x, y: mapElDragUi.y, w: mapElDragUi.w, h: mapElDragUi.h }
    : selectedMapElRaw;
  const mapElEditEl = mapElEditId
    ? (map.mapElements ?? []).find((el) => el?.id === mapElEditId) ?? null
    : null;
  const mapElOverlayOn =
    context === "edit" &&
    !captureMode &&
    !tab.present &&
    !relatingFrom &&
    !!selectedMapElView;
  const mapElScreen =
    mapElOverlayOn && selectedMapElView
      ? {
          left: stageW / 2 + panX + selectedMapElView.x * zoom,
          top: stageH / 2 + panY + selectedMapElView.y * zoom,
          width: selectedMapElView.w * zoom,
          height: selectedMapElView.h * zoom,
        }
      : null;

  const widthHandleNode =
    context === "edit" &&
    !nodeDragActive &&
    !quickDrag &&
    !captureMode &&
    !tab.present &&
    !editingId &&
    !smartEdit &&
    !bdEdit &&
    !taskPopId &&
    !ctxMenuOpen &&
    !dialogOpen &&
    !relatingFrom &&
    !relCreate &&
    quickIds.length === 1 &&
    quickCandidate &&
    !hidden.has(quickCandidate.id)
      ? quickCandidate
      : null;
  const widthHandleBox = widthHandleNode
    ? enramadaNodeBox(widthHandleNode, !!mapRoot && widthHandleNode.id === mapRoot.id)
    : null;
  let widthHandlePos: { left: number; top: number; right: number } | null = null;
  if (widthHandleNode && widthHandleBox) {
    const cx = stageW / 2 + panX + widthHandleNode.x * zoom;
    const cy = stageH / 2 + panY + widthHandleNode.y * zoom;
    const half = (widthHandleBox.w * zoom) / 2;
    const off = 14;
    widthHandlePos = { left: cx - half - off, top: cy, right: cx + half + off };
  }
  /* Tiradores de ALTO (arriba/abajo, centro del borde) con la misma condición
   * que las asas de ancho: edición web/escritorio, un solo nodo seleccionado,
   * fuera de Presentar/captura/edición/diálogos. Cursor ns-resize. */
  let heightHandlePos: { left: number; top: number; bottom: number } | null = null;
  if (widthHandleNode && widthHandleBox) {
    const cx = stageW / 2 + panX + widthHandleNode.x * zoom;
    const cy = stageH / 2 + panY + widthHandleNode.y * zoom;
    const halfH = (widthHandleBox.h * zoom) / 2;
    const off = 14;
    heightHandlePos = { left: cx, top: cy - halfH - off, bottom: cy + halfH + off };
  }

  /* X roja de borrado (un clic, Deshacer con Ctrl+Z; nunca en la raíz) y botón
   * «Editar actividad» para tarjetas SmartArt de actividad seleccionadas.
   * Viven en el Stage (no en NodeQuickBar) para funcionar también en Tauri y
   * en pantallas táctiles. */
  const singleEditSel =
    context === "edit" &&
    !captureMode &&
    !nodeDragActive &&
    !quickDrag &&
    !tab.present &&
    !editingId &&
    !smartEdit &&
    !bdEdit &&
    !taskPopId &&
    !ctxMenuOpen &&
    !dialogOpen &&
    !relatingFrom &&
    !relCreate &&
    quickIds.length === 1 &&
    quickCandidate &&
    !hidden.has(quickCandidate.id)
      ? quickCandidate
      : null;
  let editOverlayBox: { cx: number; cy: number; halfW: number; halfH: number } | null = null;
  if (singleEditSel) {
    const isR = !!mapRoot && singleEditSel.id === mapRoot.id;
    const b = enramadaNodeBox(singleEditSel, isR);
    editOverlayBox = {
      cx: stageW / 2 + panX + singleEditSel.x * zoom,
      cy: stageH / 2 + panY + singleEditSel.y * zoom,
      halfW: (b.w * zoom) / 2,
      halfH: (b.h * zoom) / 2,
    };
  }
  const deleteBadgeNode = singleEditSel && editOverlayBox && !(mapRoot && singleEditSel.id === mapRoot.id) ? singleEditSel : null;
  const deleteBadgePos =
    deleteBadgeNode && editOverlayBox
      ? {
          left: Math.min(stageW - 14, Math.max(14, editOverlayBox.cx + editOverlayBox.halfW)),
          top: Math.min(stageH - 14, Math.max(14, editOverlayBox.cy - editOverlayBox.halfH)),
        }
      : null;
  const activityEditNode = singleEditSel && editOverlayBox && singleEditSel.smartArt?.layout === "activity" ? singleEditSel : null;
  const activityEditPos =
    activityEditNode && editOverlayBox
      ? (() => {
          const topY = editOverlayBox.cy - editOverlayBox.halfH;
          const above = topY >= 48;
          return {
            left: Math.min(stageW - 150, Math.max(10, editOverlayBox.cx - editOverlayBox.halfW)),
            top: above ? topY - 10 : topY + 10,
            above,
          };
        })()
      : null;

  /* Arrastrar y soltar imágenes: sobre un nodo → hijos suyos; sobre el lienzo
   * vacío → hijos de la raíz. El archivo se comprime y se crea en un changeset. */
  const onStageDragOver = (e: ReactDragEvent<HTMLDivElement>): void => {
    if (!(dataTransferHasImages(e.dataTransfer) || photoDropMayHandle(e.dataTransfer))) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.dataTransfer.dropEffect = "copy";
    } catch {
      // sin dropEffect
    }
  };
  const onStageDrop = (e: ReactDragEvent<HTMLDivElement>): void => {
    const curMap = docToMap(currentTab().doc);
    const wp = toWorld(e.clientX, e.clientY);
    const hit = enramadaHitNode(curMap, wp.x, wp.y);
    const root = rootOf(curMap);
    const parentId = hit ? hit.id : root?.id ?? null;
    /* Fotos o carpetas: elección catálogo vs. añadir al mapa actual (captura
     * síncrona de webkitGetAsEntry antes de que el DataTransfer se vacíe). */
    if (beginPhotoDrop(e.dataTransfer, { parentId })) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const files = imageFilesFromDataTransfer(e.dataTransfer);
    if (files.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    void addPicturesFromFiles(files, parentId);
  };

  /* ---- «Relacionar»: geometría de la relación seleccionada, tiradores, barra
   * flotante, previsualización del borrador y anclajes de los mini-forms ---- */
  const relUiOn = isActiveStage && !tab.present && !captureMode && context !== "view";
  const relateOrigin = relatingFrom && isActiveStage && !tab.present && !captureMode ? nodeById(map, relatingFrom) ?? null : null;
  const selectedRel =
    selectedRelId && relUiOn ? (map.relationships ?? []).find((r) => r && r.id === selectedRelId) ?? null : null;
  const selectedGeomRaw = selectedRel ? relationshipWorldGeometry(map, selectedRel) : null;
  const relVisibleGeom: RelationshipGeometry | null =
    selectedGeomRaw && !relCreate && !hidden.has(selectedGeomRaw.rel.from) && !hidden.has(selectedGeomRaw.rel.to)
      ? selectedGeomRaw
      : null;
  const relScreen = (p: { x: number; y: number }): Pt => ({
    x: stageW / 2 + panX + p.x * zoom,
    y: stageH / 2 + panY + p.y * zoom,
  });
  const relGeomAnchorScreen = (geom: RelationshipGeometry | null): Pt | null => {
    if (!geom || geom.samples.length < 2) return null;
    const wp = geom.anchors.length > 0 ? geom.anchors[0].point : pointAtPolylineT(geom.samples, 0.5);
    return relScreen(wp);
  };

  /* Previsualización real de la relación provisional (borrador de creación):
   * misma geometría que `relationshipCurvePoints` (color/trazo/flecha/texto). */
  let relCreateGeom: RelationshipGeometry | null = null;
  let relPreviewEl: JSX.Element | null = null;
  if (relCreate && relUiOn && !hidden.has(relCreate.from) && !hidden.has(relCreate.to)) {
    const previewRel = relFormPreviewRel(relCreate.from, relCreate.to, relCreate.draft);
    const geomP = relationshipWorldGeometry(map, previewRel);
    if (geomP && geomP.samples.length >= 2) {
      relCreateGeom = geomP;
      const draftP = relCreate.draft;
      const ssP = geomP.samples.map(relScreen);
      const dP = polylinePathD(ssP);
      const colorP = relationshipTypeColor(draftP.type) ?? "#a78bfa";
      const zk = Math.max(0.7, Math.min(1.5, zoom));
      const swP = Math.max(1.4, 2.6 * clampRelWidth(draftP.width) * zk);
      const dashP = draftP.style === "dash" ? "10 7" : draftP.style === "dotted" ? "0.6 6.4" : undefined;
      const aSizeP = Math.max(9, 11.5 * Math.min(1.4, Math.max(0.8, zoom)));
      const headsP: JSX.Element[] = [];
      if (draftP.arrow !== "none") {
        const ptsEnd = arrowHeadPoints(ssP[ssP.length - 1], ssP[ssP.length - 2], aSizeP);
        if (ptsEnd) headsP.push(<polygon key="end" className="rel-preview-head" points={ptsEnd} fill={colorP} />);
        if (draftP.arrow === "both") {
          const ptsStart = arrowHeadPoints(ssP[0], ssP[1], aSizeP);
          if (ptsStart) headsP.push(<polygon key="both" className="rel-preview-head" points={ptsStart} fill={colorP} />);
        }
      }
      const anchorsW =
        geomP.anchors.length > 0 ? geomP.anchors.map((a) => a.point) : [pointAtPolylineT(geomP.samples, 0.5)];
      const textP =
        relFormFinalLabel({ label: draftP.label, type: draftP.type }, lang) || "";
      const fsP = Math.round(13 * Math.max(0.85, Math.min(1.3, zk)) * 10) / 10;
      relPreviewEl = (
        <g
          className="rel-preview"
          data-testid="rel-form-preview"
          data-rel-style={draftP.style}
          data-rel-type={draftP.type}
          pointerEvents="none"
        >
          <path className="rel-preview-casing" d={dP} strokeWidth={swP + 3.4} />
          <path
            className="rel-preview-line"
            d={dP}
            stroke={colorP}
            strokeWidth={swP}
            strokeDasharray={dashP}
            strokeLinecap="round"
          />
          {headsP}
          {textP
            ? anchorsW.map((p, i) => {
                const sp = relScreen(p);
                return (
                  <text
                    key={`rel-prev-lbl-${i}`}
                    className="rel-preview-label"
                    x={sp.x}
                    y={sp.y}
                    fontSize={fsP}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={colorP}
                  >
                    {textP}
                  </text>
                );
              })
            : null}
        </g>
      );
    }
  }

  /* Curva seleccionada resaltada (path SVG) + posición de los tiradores. */
  let relSelEl: JSX.Element | null = null;
  let relBendPosS: Pt | null = null;
  let relLabelPosS: Pt | null = null;
  if (relVisibleGeom && relVisibleGeom.samples.length >= 2) {
    const ssS = relVisibleGeom.samples.map(relScreen);
    const dS = polylinePathD(ssS);
    const colorS = relationshipTypeColor(relVisibleGeom.rel.type) ?? "var(--rel-sel-color, #7dd3fc)";
    relSelEl = (
      <g className="rel-sel" data-testid="rel-selected" pointerEvents="none">
        <path className="rel-sel-glow" d={dS} stroke={colorS} />
        <path className="rel-sel-line" d={dS} stroke={colorS} />
      </g>
    );
    const ctrlW = relVisibleGeom.control ?? pointAtPolylineT(relVisibleGeom.samples, 0.5);
    relBendPosS = relScreen(ctrlW);
    const relText = cleanEnramadaLinkText(relVisibleGeom.rel.label) ?? "";
    const repN =
      typeof relVisibleGeom.rel.labelRepeat === "number" && relVisibleGeom.rel.labelRepeat > 1
        ? Math.round(relVisibleGeom.rel.labelRepeat)
        : 1;
    if (relText && repN <= 1) {
      const lw = relVisibleGeom.anchors.length > 0 ? relVisibleGeom.anchors[0].point : pointAtPolylineT(relVisibleGeom.samples, 0.5);
      relLabelPosS = relScreen(lw);
    }
  }

  /* Barra flotante de la relación seleccionada (Editar · Eliminar): se coloca
   * alejada del tirador de curva (dirección control → etiqueta, 68 px) para no
   * tapar nunca los tiradores; se oculta mientras el form de edición está abierto. */
  const relAnchorS = relGeomAnchorScreen(relVisibleGeom);
  let relBarPos: { left: number; top: number; below: boolean } | null = null;
  if (relVisibleGeom && relAnchorS && relBendPosS && !relEditOpen && !relCreate) {
    const vx = relAnchorS.x - relBendPosS.x;
    const vy = relAnchorS.y - relBendPosS.y;
    const vm = Math.hypot(vx, vy);
    const ux = vm > 6 ? vx / vm : 0;
    const uy = vm > 6 ? vy / vm : -1;
    const left = clamp(relAnchorS.x + ux * 68, 58, Math.max(58, stageW - 58));
    const top = clamp(relAnchorS.y + uy * 68, 28, Math.max(28, stageH - 28));
    relBarPos = { left, top, below: uy > 0 };
  }

  /* Minibarra de Texto / TextArt de la relación seleccionada: hermana de
   * `rel-bar` (nunca la sustituye). Se coloca en un hueco libre alrededor del
   * rótulo, sin tapar la curva (ni sus puntos de clic), los tiradores, `rel-bar`
   * ni —si hay opción— las cajas de los nodos. */
  let relQuickBarPos: { left: number; top: number } | null = null;
  if (
    relVisibleGeom &&
    relBarPos &&
    relAnchorS &&
    !relateOrigin &&
    !quickDrag &&
    !editingId &&
    !smartEdit &&
    !bdEdit &&
    !taskPopId &&
    !ctxMenuOpen &&
    !dialogOpen &&
    !labelEdit &&
    relVisibleGeom.samples.length >= 2
  ) {
    const anchorPt = relLabelPosS ?? relAnchorS;
    const ltRaw =
      typeof relVisibleGeom.rel.labelT === "number" && Number.isFinite(relVisibleGeom.rel.labelT)
        ? relVisibleGeom.rel.labelT
        : 0.5;
    const tC = Math.min(0.9, Math.max(0.1, ltRaw));
    const tA = relScreen(pointAtPolylineT(relVisibleGeom.samples, Math.max(0, tC - 0.08)));
    const tB = relScreen(pointAtPolylineT(relVisibleGeom.samples, Math.min(1, tC + 0.08)));
    let tx = tB.x - tA.x;
    let ty = tB.y - tA.y;
    const tm = Math.hypot(tx, ty) || 1;
    tx /= tm;
    ty /= tm;
    const nx = -ty;
    const ny = tx;
    const curvePtsS = relVisibleGeom.samples.map(relScreen);
    const hw = Math.min(166, Math.max(110, stageW * 0.44));
    const hh = 23;
    type RectS = { x: number; y: number; w: number; h: number };
    const ptRectDist = (px: number, py: number, r: RectS): number => {
      const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
      const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
      return Math.hypot(dx, dy);
    };
    const overlapPad = (a: RectS, b: RectS, pad: number): boolean =>
      a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;
    const relBarBox: RectS = { x: relBarPos.left - 58, y: relBarPos.top - 26, w: 116, h: 52 };
    const rtId = rootOf(map)?.id;
    const nodeBoxesS: RectS[] = [];
    for (const n of map.nodes) {
      if (!n || hidden.has(n.id)) continue;
      const wb = enramadaNodeBox(n, n.id === rtId);
      nodeBoxesS.push({
        x: stageW / 2 + panX + wb.x * zoom,
        y: stageH / 2 + panY + wb.y * zoom,
        w: wb.w * zoom,
        h: wb.h * zoom,
      });
    }
    const relBarSide =
      Math.sign((relBarPos.left - anchorPt.x) * nx + (relBarPos.top - anchorPt.y) * ny) || 1;
    const dirs: Array<[number, number]> = [
      [-relBarSide * nx, -relBarSide * ny],
      [relBarSide * nx, relBarSide * ny],
      [-tx, -ty],
      [tx, ty],
    ];
    const dists = [90, 122, 156, 192];
    const fits = (cx: number, cy: number, avoidNodes: boolean): boolean => {
      const r: RectS = { x: cx - hw, y: cy - hh, w: hw * 2, h: hh * 2 };
      if (r.x < 8 || r.y < 8 || r.x + r.w > stageW - 8 || r.y + r.h > stageH - 8) return false;
      if (overlapPad(r, relBarBox, 6)) return false;
      for (const p of curvePtsS) {
        if (ptRectDist(p.x, p.y, r) < 16) return false;
      }
      if (relBendPosS && ptRectDist(relBendPosS.x, relBendPosS.y, r) < 24) return false;
      if (relLabelPosS && ptRectDist(relLabelPosS.x, relLabelPosS.y, r) < 22) return false;
      if (avoidNodes) {
        for (const nb of nodeBoxesS) {
          if (overlapPad(r, nb, 4)) return false;
        }
      }
      return true;
    };
    outer: for (const avoidNodes of [true, false]) {
      for (const d of dists) {
        for (const dir of dirs) {
          const cx = anchorPt.x + dir[0] * d;
          const cy = anchorPt.y + dir[1] * d;
          if (fits(cx, cy, avoidNodes)) {
            relQuickBarPos = { left: Math.round(cx * 10) / 10, top: Math.round(cy * 10) / 10 };
            break outer;
          }
        }
      }
    }
    if (!relQuickBarPos) {
      relQuickBarPos = {
        left: clamp(anchorPt.x, Math.min(hw, stageW / 2) + 8, stageW - Math.min(hw, stageW / 2) - 8),
        top: clamp(anchorPt.y - 118, hh + 8, Math.max(hh + 8, stageH - hh - 8)),
      };
    }
  }

  const tableroInlineNode =
    tableroInline &&
    tableroInline.tabId === tab.id &&
    context === "edit" &&
    isActiveStage &&
    !tab.present &&
    !captureMode &&
    !dialogOpen &&
    !editingId &&
    !ctxMenuOpen
      ? nodeById(map, tableroInline.nodeId)
      : undefined;
  const showTableroInline =
    !!tableroInlineNode &&
    !!tableroInlineNode.tablero &&
    !tableroInlineNode.picture &&
    !hidden.has(tableroInlineNode.id);

  return (
    <div
      className={`stage`}
      data-map-theme={doc.theme}
      data-zoom={zoom.toFixed(3)}
      data-pan-x={panX.toFixed(2)}
      data-pan-y={panY.toFixed(2)}
      data-node-dragging={nodeDragActive ? "1" : "0"}
      ref={wrapRef}
      role="application"
      aria-label={S.stage.label}
      data-testid="stage"
      onDragOver={onStageDragOver}
      onDrop={onStageDrop}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerLeave={onPointerLeave}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
      onPointerDownCapture={onWrapPointerDownCapture}
      onPointerMoveCapture={onWrapPointerMoveCapture}
      onPointerUpCapture={onWrapPointerEndCapture}
      onPointerCancelCapture={onWrapPointerEndCapture}
    >

      <canvas ref={canvasRef} className="stage-canvas" data-testid="map-canvas" aria-hidden="true" />
      <div
        ref={smartDropRef}
        className="smart-drop-target"
        data-testid="smartart-drop-target"
        aria-hidden="true"
      />
      {/* Overlay SVG de relaciones (sin captura de puntero): línea fantasma del
          modo relacionar (imperativa, refs), curva seleccionada resaltada y
          previsualización real del borrador de creación. */}
      <svg className="rel-overlay" data-testid="rel-overlay" aria-hidden="true">
        <g ref={relGhostGroupRef} className="relate-ghost" data-testid="relate-ghost" style={{ display: "none" }}>
          <path ref={relGhostLineRef} className="relate-ghost-line" d="" style={{ display: "none" }} />
          <polygon ref={relGhostHeadRef} className="relate-ghost-head" points="" style={{ display: "none" }} />
          <circle ref={relGhostTipRef} className="relate-ghost-tip" cx="0" cy="0" r="4" style={{ display: "none" }} />
        </g>
        {relSelEl}
        {relPreviewEl}
      </svg>
      {/* Halo/outline del nodo candidato (modo relacionar): lo posiciona updateRelGhost. */}
      <div ref={relCandRef} className="relate-candidate" data-testid="relate-candidate" aria-hidden="true" />
      {selSmartNode && selSmartArt && selSmartScreen && !nodeDragActive && !smartEdit && !editingId && !bdEdit && !smartItemDragUi && !relatingFrom && !relCreate ? (
        <div
          className="smart-handles"
          style={{ position: "absolute", left: selSmartScreen.left, top: selSmartScreen.top, width: selSmartScreen.w, height: selSmartScreen.h, zIndex: 8, pointerEvents: "none" }}
        >
          {smartHandles.map((hd) => (
            <span
              key={hd.name}
              className={`smart-handle smart-handle-${hd.name}`}
              data-testid={`smartart-handle-${hd.name}`}
              aria-hidden="true"
              onPointerDown={(e) => beginSmartResize(e, selSmartNode, hd.hx, hd.hy)}
              onDoubleClick={(e) => e.stopPropagation()}
            />
          ))}
          {selSmartItemTools.map((t) => {
            const lastOne = selSmartArt.items.length <= 1;
            const label = lastOne ? S.smartart.removeLastItem : `${S.smartart.removeItem} ${t.i + 1}`;
            return (
              <button
                key={`smart-rm-${t.i}`}
                ref={(el) => {
                  smartToolRefs.current[t.i] = el;
                }}
                type="button"
                className="smart-inline-remove"
                data-testid={`smartart-inline-remove-${t.i}`}
                title={label}
                aria-label={label}
                style={{ left: t.left, top: t.top }}
                onPointerDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  removeInlineSmartItem(selSmartNode.id, t.i);
                }}
              >
                ×
              </button>
            );
          })}
          <button
            type="button"
            className="smart-inline-add"
            data-testid="smartart-inline-add"
            title={S.smartart.addInline}
            aria-label={S.smartart.addInline}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              addInlineSmartItem(selSmartNode.id);
            }}
          >
            +
          </button>
        </div>
      ) : null}
      {deleteBadgeNode && deleteBadgePos ? (
        <button
          type="button"
          className="node-delete-badge"
          data-testid="node-delete-badge"
          style={{ left: deleteBadgePos.left, top: deleteBadgePos.top }}
          title={cxT(lang, "Eliminar item (un clic · Ctrl+Z deshace)", "Delete item (one click · Ctrl+Z undoes)", "Excluir item (um clique · Ctrl+Z desfaz)", "Supprimer l'élément (un clic · Ctrl+Z annule)", "Element löschen (ein Klick · Ctrl+Z macht rückgängig)")}
          aria-label={cxT(lang, "Eliminar item", "Delete item", "Excluir item", "Supprimer l'élément", "Element löschen")}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            const st = useApp.getState();
            if (paneIndex != null && st.activePane !== paneIndex) st.focusPane(paneIndex);
            st.deleteNode(deleteBadgeNode.id);
          }}
        >
          <Icon name="close" size={13} />
        </button>
      ) : null}
      {activityEditNode && activityEditPos ? (
        <button
          type="button"
          className={`stage-activity-edit${activityEditPos.above ? " is-above" : ""}`}
          data-testid="activity-edit-open"
          style={{ left: activityEditPos.left, top: activityEditPos.top }}
          title={cxT(lang, "Editar actividad: medio, instrucciones y retos", "Edit activity: media, instructions and challenges", "Editar atividade: mídia, instruções e desafios", "Modifier l'activité : média, consignes et défis", "Aktivität bearbeiten: Medien, Anweisungen und Herausforderungen")}
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            openInspectorSection("smartart", "activity-step-0-question");
          }}
        >
          <Icon name="pencil" size={13} />
          <span>{cxT(lang, "Editar actividad", "Edit activity", "Editar atividade", "Modifier l'activité", "Aktivität bearbeiten")}</span>
        </button>
      ) : null}
      {widthHandleNode && widthHandlePos ? (
        <>
          <button
            ref={(el) => {
              widthHandleRefs.current.left = el;
            }}
            type="button"
            className="node-width-handle node-width-handle-left"
            data-testid="node-width-handle-left"
            aria-label={`${S.inspector.boxWidth} · ${S.inspector.boxWidthAuto}`}
            title={`${S.inspector.boxWidth} · ${S.inspector.boxWidthAuto} (${S.inspector.boxWidthHint})`}
            style={{ left: widthHandlePos.left, top: widthHandlePos.top }}
            onPointerDown={(e) => beginWidthResize(e, widthHandleNode, -1)}
            onDoubleClick={(e) => resetNodeBoxWidth(e, widthHandleNode.id)}
          />
          <button
            ref={(el) => {
              widthHandleRefs.current.right = el;
            }}
            type="button"
            className="node-width-handle node-width-handle-right"
            data-testid="node-width-handle-right"
            aria-label={`${S.inspector.boxWidth} · ${S.inspector.boxWidthAuto}`}
            title={`${S.inspector.boxWidth} · ${S.inspector.boxWidthAuto} (${S.inspector.boxWidthHint})`}
            style={{ left: widthHandlePos.right, top: widthHandlePos.top }}
            onPointerDown={(e) => beginWidthResize(e, widthHandleNode, 1)}
            onDoubleClick={(e) => resetNodeBoxWidth(e, widthHandleNode.id)}
          />
        </>
      ) : null}
      {widthHandleNode && heightHandlePos ? (
        <>
          <button
            ref={(el) => {
              heightHandleRefs.current.top = el;
            }}
            type="button"
            className="node-height-handle node-height-handle-top"
            data-testid="node-height-handle-top"
            aria-label={`${S.inspector.boxHeight} · ${S.inspector.boxHeightAuto}`}
            title={`${S.inspector.boxHeight} · ${S.inspector.boxHeightAuto} (${S.inspector.boxHeightHint})`}
            style={{ left: heightHandlePos.left, top: heightHandlePos.top }}
            onPointerDown={(e) => beginHeightResize(e, widthHandleNode, -1)}
            onDoubleClick={(e) => resetNodeBoxHeight(e, widthHandleNode.id)}
          />
          <button
            ref={(el) => {
              heightHandleRefs.current.bottom = el;
            }}
            type="button"
            className="node-height-handle node-height-handle-bottom"
            data-testid="node-height-handle-bottom"
            aria-label={`${S.inspector.boxHeight} · ${S.inspector.boxHeightAuto}`}
            title={`${S.inspector.boxHeight} · ${S.inspector.boxHeightAuto} (${S.inspector.boxHeightHint})`}
            style={{ left: heightHandlePos.left, top: heightHandlePos.bottom }}
            onPointerDown={(e) => beginHeightResize(e, widthHandleNode, 1)}
            onDoubleClick={(e) => resetNodeBoxHeight(e, widthHandleNode.id)}
          />
        </>
      ) : null}
      {/* Tiradores de la relación seleccionada: curva (control) y etiqueta (texto).
          Botones DOM ≥30 px (área táctil completa), `touch-action:none`, con
          arrastre por listeners de ventana; no disparan paneo/selección del stage. */}
      {relVisibleGeom && relBendPosS ? (
        <button
          type="button"
          className="rel-handle rel-handle-bend"
          data-testid="rel-handle-bend"
          style={{ left: relBendPosS.x, top: relBendPosS.y }}
          title={S.relate.handleBend}
          aria-label={S.relate.handleBend}
          onPointerDown={beginRelBendDrag}
          onDoubleClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            resetRelCurve(relVisibleGeom.rel.id);
          }}
        >
          <span className="rel-handle-glyph rel-handle-glyph-bend" aria-hidden="true" />
        </button>
      ) : null}
      {relVisibleGeom && relLabelPosS ? (
        <button
          type="button"
          className="rel-handle rel-handle-label"
          data-testid="rel-handle-label"
          style={{ left: relLabelPosS.x, top: relLabelPosS.y }}
          title={S.relate.handleLabel}
          aria-label={S.relate.handleLabel}
          onPointerDown={beginRelLabelDrag}
          onDoubleClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <span className="rel-handle-glyph rel-handle-glyph-label" aria-hidden="true">
            T
          </span>
        </button>
      ) : null}
      {smartEditorEl}
      {breakdownEditorEl}
      {/* Rectángulo de selección (marquee): overlay DOM translúcido, sin capturar el puntero. */}
      <div
        ref={marqueeElRef}
        className="stage-marquee"
        data-testid="stage-marquee"
        aria-hidden="true"
        style={{
          display: "none",
          position: "absolute",
          left: 0,
          top: 0,
          width: 0,
          height: 0,
          pointerEvents: "none",
          zIndex: 4,
          border: "1.5px solid rgba(255, 214, 140, 0.95)",
          background: "rgba(255, 205, 120, 0.14)",
          borderRadius: 4,
          boxShadow: "0 0 0 1px rgba(0, 0, 0, 0.28), 0 0 18px rgba(255, 190, 90, 0.35)",
        }}
      />
      {/* Modo captura: franja discreta de instrucciones + rectángulo de recorte (overlay DOM). */}
      {captureMode && (
        <div className="stage-capture-layer" data-testid="capture-layer">
          <div className="stage-capture-hint" data-testid="capture-hint" role="status" aria-live="polite">
            {S.capture.hint}
          </div>
          <div
            ref={captureRectElRef}
            className="stage-capture-rect"
            data-testid="capture-rect"
            aria-hidden="true"
            style={{ display: "none" }}
          />
        </div>
      )}
      {/* «Mapa de mapas»: insignia/glifo visible en cada nodo con mapa enlazado (overlay DOM). */}
      {mapBadges.map((bn) => {
        const box = enramadaNodeBox(bn, !!mapRoot && bn.id === mapRoot.id);
        const left = stageW / 2 + panX + (bn.x + box.w / 2) * zoom;
        const top = stageH / 2 + panY + (bn.y - box.h / 2) * zoom;
        const badgeLabel = (bn.mapLabel ?? "").trim();
        return (
          <button
            key={`map-link-badge-${bn.id}`}
            type="button"
            className="map-link-badge"
            data-testid={`map-link-badge-${bn.id}`}
            data-map-label={badgeLabel || undefined}
            title={badgeLabel ? `${S.mapLink.badgeOpen}: ${badgeLabel}` : `${S.mapLink.badgeOpen}: ${bn.mapFile ?? ""}`}
            aria-label={badgeLabel ? `${S.mapLink.badgeOpen}: ${badgeLabel}` : S.mapLink.badgeOpen}
            style={{ left, top }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              void useApp.getState().openLinkedMap(tab.id, bn.id);
            }}
          >
            <Icon name="map" size={11} />
            {badgeLabel ? <span className="map-link-badge-label">{badgeLabel}</span> : null}
          </button>
        );
      })}
      {/* Objetos flotantes del mapa (TextArt): marco de selección, asa de
       * redimensión y borrado rápido (sólo edición; capa DOM sobre el canvas). */}
      {selectedMapElView && mapElScreen ? (
        <>
          <div
            className="map-el-selection"
            data-testid={`map-el-selection-${selectedMapElView.id}`}
            aria-hidden="true"
            style={{ left: mapElScreen.left, top: mapElScreen.top, width: mapElScreen.width, height: mapElScreen.height }}
          />
          <button
            type="button"
            className="map-el-edit-badge"
            data-testid={`map-el-stage-edit-${selectedMapElView.id}`}
            style={{ left: mapElScreen.left, top: mapElScreen.top }}
            title={cxT(lang, "Editar TextArt (doble clic)", "Edit TextArt (double-click)", "Editar TextArt (duplo clique)", "Modifier le TextArt (double-clic)", "TextArt bearbeiten (Doppelklick)")}
            aria-label={cxT(lang, "Editar TextArt", "Edit TextArt", "Editar TextArt", "Modifier le TextArt", "TextArt bearbeiten")}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setMapElEditId(selectedMapElView.id);
            }}
          >
            <Icon name="pencil" size={12} />
          </button>
          <button
            type="button"
            className="node-delete-badge map-el-delete"
            data-testid={`map-el-delete-${selectedMapElView.id}`}
            style={{ left: mapElScreen.left + mapElScreen.width, top: mapElScreen.top }}
            title={
              cxT(lang, "Eliminar TextArt (un clic · Ctrl+Z deshace)", "Delete TextArt (one click · Ctrl+Z undoes)", "Excluir TextArt (um clique · Ctrl+Z desfaz)", "Supprimer le TextArt (un clic · Ctrl+Z annule)", "TextArt löschen (ein Klick · Ctrl+Z macht rückgängig)")
            }
            aria-label={cxT(lang, "Eliminar TextArt", "Delete TextArt", "Excluir TextArt", "Supprimer le TextArt", "TextArt löschen")}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              const st = useApp.getState();
              if (paneIndex != null && st.activePane !== paneIndex) st.focusPane(paneIndex);
              st.removeMapTextArt(selectedMapElView.id);
            }}
          >
            <Icon name="close" size={13} />
          </button>
          <button
            type="button"
            className="map-el-resize-handle"
            data-testid={`map-el-resize-${selectedMapElView.id}`}
            style={{ left: mapElScreen.left + mapElScreen.width, top: mapElScreen.top + mapElScreen.height }}
            title={cxT(lang, "Redimensionar TextArt", "Resize TextArt", "Redimensionar TextArt", "Redimensionner le TextArt", "TextArt-Größe ändern")}
            aria-label={cxT(lang, "Redimensionar TextArt", "Resize TextArt", "Redimensionar TextArt", "Redimensionner le TextArt", "TextArt-Größe ändern")}
            onPointerDown={(e) => beginMapElResize(e, selectedMapElView)}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <Icon name="expand" size={11} />
          </button>
        </>
      ) : null}
      {/* Análisis IA: insignias DOM de pins ancladas a la esquina superior derecha
       * del nodo (misma transformación mundo→pantalla que `map-link-badge`). Se
       * actualizan con el render de Stage (pan/zoom) y sólo existen con la capa
       * encendida y pins en el documento. Al pulsar: abre el panel, revela el
       * nodo sin recentrar y avisa al panel para que haga scroll al pin. */}
      {analysisPinGroups.map((g) => {
        const bn = nodeById(map, g.nodeId);
        if (!bn || hidden.has(bn.id)) return null;
        const box = enramadaNodeBox(bn, !!mapRoot && bn.id === mapRoot.id);
        const left = stageW / 2 + panX + (bn.x + box.w / 2) * zoom;
        const top = stageH / 2 + panY + (bn.y - box.h / 2) * zoom;
        const dim = !!analysisHighlightNodes && !analysisHighlightNodes.has(bn.id);
        const count = g.count;
        const label =
          cxFmt(lang, "{v0} {v1} de análisis en «{v2}» — abrir análisis", "{v0} analysis {v1} on “{v2}” — open analysis", { v0: count, v1: cxT(lang, count === 1 ? "pin" : "pins", count === 1 ? "pin" : "pins", count === 1 ? "pin" : "pins", count === 1 ? "pin" : "pins", count === 1 ? "Pin" : "Pins"), v2: bn.title }, "{v0} {v1} de análise em «{v2}» — abrir análise", "{v0} {v1} d'analyse sur « {v2} » — ouvrir l'analyse", "{v0} {v1} auf „{v2}“ — Analyse öffnen");
        return (
          <button
            key={`analysis-pin-badge-${g.nodeId}`}
            type="button"
            className={`analysis-pin-badge is-${g.kind}${dim ? " is-dim" : ""}`}
            data-testid={`analysis-pin-badge-${g.nodeId}`}
            data-analysis-kind={g.kind}
            data-analysis-count={count}
            title={label}
            aria-label={label}
            style={{ position: "absolute", left, top }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              const st = useApp.getState();
              if (paneIndex != null && st.activePane !== paneIndex) st.focusPane(paneIndex);
              st.setAnalysisOpen(true);
              st.revealNode(g.nodeId, { keepCamera: true });
              try {
                window.dispatchEvent(
                  new CustomEvent("enramada:analysis-focus-node", { detail: { nodeId: g.nodeId } }),
                );
              } catch {
                // CustomEvent no disponible
              }
            }}
          >
            <span className="analysis-pin-badge-count" aria-hidden="true">
              {count > 99 ? "99+" : count}
            </span>
          </button>
        );
      })}
      {/* Tarea inline: chispas DOM de celebración al completar (no bloquean el lienzo). */}
      {taskSparks.map((sp) => (
        <div
          key={sp.id}
          className="task-sparks"
          data-testid="task-sparks"
          aria-hidden="true"
          style={{ left: sp.left, top: sp.top }}
        >
          {sp.parts.map((p, i) => (
            <span
              key={i}
              className="task-spark"
              style={
                {
                  width: p.size,
                  height: p.size,
                  animationDelay: `${p.delay}ms`,
                  "--dx": `${p.dx}px`,
                  "--dy": `${p.dy}px`,
                  "--rot": `${p.rot}deg`,
                  "--col": p.col,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ))}
      {/* A14 · Presencia y bloqueos en vivo: selección de otros y nodo ocupado. */}


      {/* Barra contextual del nodo seleccionado (web y escritorio): píldora flotante estilo Figma. */}
      {quickNode && quickAnchor && !tableroInline ? (
        <NodeQuickBar
          node={quickNode}
          isRoot={!!mapRoot && quickNode.id === mapRoot.id}
          left={quickAnchor.left}
          top={quickAnchor.top}
          placement={quickAnchor.placement}
          stageW={stageW}
          stageH={stageH}
          theme={doc.theme}
          currentLink={!!mapRoot && quickNode.id === mapRoot.id ? null : inheritedLink(quickNode, map)}
          paneIndex={paneIndex}
          tabId={tab.id}
          itemCount={itemNavCount}
        />
      ) : null}
      {/* Edición inline WYSIWYG del Tablero analítico directamente sobre el lienzo. */}
      {showTableroInline && tableroInlineNode && tableroInlineNode.tablero ? (
        <TableroInlineEditor
          node={tableroInlineNode}
          isRoot={!!mapRoot && tableroInlineNode.id === mapRoot.id}
          tabId={tab.id}
          theme={inlineTheme}
          number={map.numbering === true ? enramadaNumbering(map).get(tableroInlineNode.id) : undefined}
          showOnlyKeywords={map.showOnlyKeywords === true}
          lang={lang}
          stageW={stageW}
          stageH={stageH}
          zoom={zoom}
          panX={panX}
          panY={panY}
          bottomInset={quickNode?.id === tableroInlineNode.id && quickAnchor?.placement === "bottom" ? 58 : 6}
          onClose={() =>
            setTableroInline((prev) =>
              prev && prev.nodeId === tableroInlineNode?.id && prev.tabId === tab.id ? null : prev,
            )
          }
        />
      ) : null}
      {/* Barra contextual de la arista seleccionada (rótulo del nexo). */}
      {linkQuickNode && linkQuickAnchor ? (
        <LinkQuickBar
          node={linkQuickNode}
          left={linkQuickAnchor.left}
          top={linkQuickAnchor.top}
          placement={linkQuickAnchor.placement}
          stageW={stageW}
          stageH={stageH}
          theme={doc.theme}
          currentLink={inheritedLink(linkQuickNode, map)}
          hasChildren={linkQuickHasChildren}
          manualT={linkQuickManualT}
          paneIndex={paneIndex}
          onEditLabel={() => openLinkLabelEdit(linkQuickNode.id)}
          onClose={() => useApp.getState().selectEdge(null)}
        />
      ) : null}
      {/* Editor en línea del rótulo del nexo (sobre el lienzo, junto al rótulo/arista). */}
      {labelEditEl}
      {relLabelEditEl}
      {/* Modo «Relacionar»: pista flotante con el origen y botón de cancelar. */}
      {relateOrigin ? (
        <div
          className="relate-hint"
          data-testid="relate-hint"
          role="status"
          aria-live="polite"
          onPointerDown={stopEvt}
          onPointerMove={stopEvt}
          onPointerUp={stopEvt}
          onClick={stopEvt}
          onDoubleClick={stopEvt}
          onContextMenu={stopEvt}
        >
          <span className="relate-hint-ic" aria-hidden="true">
            <Icon name="sibling" size={15} />
          </span>
          <span className="relate-hint-text" title={relateOrigin.title}>
            {tf(S.relate.hint, { title: relateOrigin.title })}
          </span>
          <button
            type="button"
            className="relate-cancel"
            data-testid="relate-cancel"
            onClick={() => {
              relPressRef.current = null;
              hideRelGhost();
              useApp.getState().cancelRelating();
            }}
          >
            {S.relate.cancel}
          </button>
        </div>
      ) : null}
      {/* Barra flotante de la relación seleccionada (editar / eliminar). */}
      {relVisibleGeom && relBarPos ? (
        <div
          className={`rel-bar${relBarPos.below ? " is-below" : ""}`}
          data-testid="rel-bar"
          role="toolbar"
          aria-label={S.relate.editBar}
          style={{ left: relBarPos.left, top: relBarPos.top }}
          onPointerDown={stopEvt}
          onPointerMove={stopEvt}
          onPointerUp={stopEvt}
          onClick={stopEvt}
          onDoubleClick={stopEvt}
          onContextMenu={stopEvt}
        >
          <span
            className="rel-bar-dot"
            style={{ background: relationshipTypeColor(relVisibleGeom.rel.type) ?? "var(--accent, #61e8ff)" }}
            aria-hidden="true"
          />
          <button
            type="button"
            className="rel-bar-btn"
            data-testid="rel-bar-edit"
            title={S.relate.editBar}
            aria-label={S.relate.editBar}
            onClick={(e) => {
              e.stopPropagation();
              setRelEditOpen(true);
            }}
          >
            <Icon name="pencil" size={15} />
          </button>
          <button
            type="button"
            className="rel-bar-btn is-del"
            data-testid="rel-bar-delete"
            title={S.relate.deleteBtn}
            aria-label={S.relate.deleteBtn}
            onClick={(e) => {
              e.stopPropagation();
              deleteRel(relVisibleGeom.rel.id);
            }}
          >
            <Icon name="trash" size={15} />
          </button>
        </div>
      ) : null}
      {relVisibleGeom && relQuickBarPos ? (
        <RelationshipQuickBar
          key={`rel-quick-${relVisibleGeom.rel.id}`}
          rel={relVisibleGeom.rel}
          left={relQuickBarPos.left}
          top={relQuickBarPos.top}
          stageW={stageW}
          stageH={stageH}
          theme={doc.theme}
          paneIndex={paneIndex}
          onEditLabel={() => openRelLabelEdit(relVisibleGeom.rel.id)}
          onClose={() => useApp.getState().selectRelationship(null)}
        />
      ) : null}
      {/* Mini-form de CREACIÓN (borrador controlado; previsualización en el overlay). */}
      {relCreate && relUiOn ? (() => {
        const fromNode = nodeById(map, relCreate.from);
        const toNode = nodeById(map, relCreate.to);
        if (!fromNode || !toNode) return null;
        const anchorSafe =
          relGeomAnchorScreen(relCreateGeom) ??
          relScreen({ x: (fromNode.x + toNode.x) / 2, y: (fromNode.y + toNode.y) / 2 });
        return (
          <RelationshipForm
            key="rel-form-create"
            mode="create"
            lang={lang}
            anchor={{ left: anchorSafe.x, top: anchorSafe.y, stageW, stageH }}
            fromTitle={fromNode.title}
            toTitle={toNode.title}
            draft={relCreate.draft}
            guardUntil={relCreate.guardUntil}
            onDraftChange={patchRelCreate}
            onSave={saveRelCreate}
            onCancel={() => setRelCreate(null)}
          />
        );
      })() : null}
      {/* Mini-form de EDICIÓN (relación seleccionada): cambios en vivo coalescidos. */}
      {relEditOpen && relVisibleGeom && !relCreate ? (() => {
        const relEdit = relVisibleGeom.rel;
        const anchorPt = relAnchorS ?? relScreen(pointAtPolylineT(relVisibleGeom.samples, 0.5));
        return (
          <RelationshipForm
            key={`rel-form-edit-${relEdit.id}`}
            mode="edit"
            lang={lang}
            anchor={{ left: anchorPt.x, top: anchorPt.y, stageW, stageH }}
            fromTitle={relVisibleGeom.from.title}
            toTitle={relVisibleGeom.to.title}
            rel={relEdit}
            onUpdate={(patch, key) => useApp.getState().updateRelationship(relEdit.id, patch, key)}
            onResetCurve={() => resetRelCurve(relEdit.id)}
            onResetLabel={() => {
              useApp.getState().updateRelationship(relEdit.id, { labelT: null }, "reset-label");
            }}
            onDelete={() => deleteRel(relEdit.id)}
            onClose={() => setRelEditOpen(false)}
          />
        );
      })() : null}
      {/* Tarea inline: mini-formulario anclado al pie de tarea del nodo. */}
      {popNode && popNode.task && popAnchor ? (
        <TaskInlinePopover
          key={popNode.id}
          nodeId={popNode.id}
          anchor={popAnchor}
          stageW={stageW}
          stageH={stageH}
          onClose={closeTaskPop}
        />
      ) : null}
      <TextArtDialog
        open={!!mapElEditEl}
        lang={lang}
        initial={mapElEditEl?.textArt ?? defaultEnramadaTextArt(undefined, normLang(lang))}
        title={cxT(lang, "Editar TextArt del mapa", "Edit map TextArt", "Editar TextArt do mapa", "Modifier le TextArt de la carte", "Karten-TextArt bearbeiten")}
        onCancel={() => setMapElEditId(null)}
        onApply={(art) => {
          const id = mapElEditId;
          setMapElEditId(null);
          if (id) useApp.getState().updateMapTextArt(id, { textArt: art });
        }}
      />
      {editorEl}
    </div>
  );
}
