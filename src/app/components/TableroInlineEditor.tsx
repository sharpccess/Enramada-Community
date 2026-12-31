import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { docToMap, enramadaNodeBox, nodeById, type EnramadaNode } from "../../core/model";
import { effectiveKeyword } from "../../core/keyword";
import { isTableroFodaGrupo, tableroEsRejilla, tableroLabel, TABLERO_FODA_LABELS, TABLERO_LADO_LABELS, TABLERO_UI_LABELS, type Tablero, type TableroFodaGrupo } from "../../core/tablero";
import { tableroDraftValue } from "../../core/tableroEdit";
import type { TableroInlineTarget } from "../../core/tableroLayout";
import { tableroSceneForNode } from "../../core/tableroRender";
import type { EnramadaTheme } from "../../core/render";
import type { SmartArtTheme } from "../../core/smartArt";
import {
  isTableroInlineChipKind,
  tableroInlineAddCol,
  tableroInlineApplyTargetValue,
  tableroInlineCanAddCol,
  tableroInlineCanAddRow,
  tableroInlineCanRemoveCol,
  tableroInlineCanRemoveRow,
  tableroInlineChipCoalesceKey,
  tableroInlineChipValue,
  tableroInlineCycleChip,
  tableroInlineFieldCoalesceKey,
  tableroInlineInsertColAt,
  tableroInlineInsertInZone,
  tableroInlineMaxLength,
  tableroInlineMoveColStep,
  tableroInlineMoveFilaTo,
  tableroInlineMoveFilaWithinZone,
  tableroInlineNextTabKey,
  tableroInlineRemoveCol,
  tableroInlineRemoveRow,
  tableroInlineSetGrupo,
  tableroInlineTabOrder,
  tableroInlineTargetTestId,
  tableroInlineTargetValue,
  tableroInlineZoneFilaIds,
  tableroInlineZoneKey,
  tableroInlineZoneOrder,
  type TableroInlineInsertRowInit,
  type TableroInlineMoveTarget,
} from "../../core/tableroInline";
import { activeTabOf, useApp } from "../store";
import { openInspectorSection } from "../inspectorOpen";
import "../tablero-inline.css";
import { cxT } from "../../i18n/cx";

export interface TableroInlineEditorProps {
  node: EnramadaNode;
  isRoot: boolean;
  tabId: string;
  theme: EnramadaTheme;
  number?: string;
  showOnlyKeywords?: boolean;
  lang?: string;
  stageW: number;
  stageH: number;
  zoom: number;
  panX: number;
  panY: number;
  /** Separación extra bajo la caja cuando la NodeQuickBar queda debajo del nodo. */
  bottomInset?: number;
  onClose: () => void;
}

interface InlineBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Geometría y targets compartidos entre el overlay y el hit-test del lienzo. */
export function tableroInlineTargetsFor(opts: {
  node: EnramadaNode;
  isRoot: boolean;
  theme: EnramadaTheme;
  number?: string;
  showOnlyKeywords?: boolean;
  lang?: string;
}): { targets: TableroInlineTarget[]; sbox: InlineBox; accent: string } {
  const { node, isRoot, theme } = opts;
  const sbox = enramadaNodeBox(node, isRoot);
  const rawKw = (node as unknown as { keyword?: unknown }).keyword;
  const kw = typeof rawKw === "string" ? rawKw : undefined;
  const layoutTitle = opts.showOnlyKeywords ? effectiveKeyword(node.title, kw) : node.title;
  const bundle = tableroSceneForNode(
    { title: layoutTitle, note: node.note, tablero: node.tablero, color: node.color },
    theme as unknown as SmartArtTheme,
    {
      w: sbox.w,
      h: sbox.h,
      isRoot,
      number: opts.number,
      lang: opts.lang,
      inlineTargets: true,
    },
  );
  return { targets: bundle.scene.targets ?? [], sbox, accent: bundle.scene.accent || bundle.palette.accent || "#2dd4bf" };
}

const FONT_STACK = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';

interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function isScreenRect(v: ScreenRect | null | undefined): v is ScreenRect {
  return !!v && Number.isFinite(v.left) && Number.isFinite(v.top) && v.width > 0 && v.height > 0;
}

function rectRight(r: ScreenRect): number {
  return r.left + r.width;
}

function rectBottom(r: ScreenRect): number {
  return r.top + r.height;
}

function intersectArea(a: ScreenRect, b: ScreenRect): number {
  const w = Math.min(rectRight(a), rectRight(b)) - Math.max(a.left, b.left);
  const h = Math.min(rectBottom(a), rectBottom(b)) - Math.max(a.top, b.top);
  return w > 0 && h > 0 ? w * h : 0;
}

function pointInRect(x: number, y: number, r: ScreenRect): boolean {
  return x >= r.left && x <= rectRight(r) && y >= r.top && y <= rectBottom(r);
}

function distToRect(x: number, y: number, r: ScreenRect): number {
  const dx = Math.max(r.left - x, 0, x - rectRight(r));
  const dy = Math.max(r.top - y, 0, y - rectBottom(r));
  return Math.hypot(dx, dy);
}

function unionRects(list: ScreenRect[]): ScreenRect | null {
  if (list.length === 0) return null;
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  for (const it of list) {
    if (it.left < l) l = it.left;
    if (it.top < t) t = it.top;
    if (rectRight(it) > r) r = rectRight(it);
    if (rectBottom(it) > b) b = rectBottom(it);
  }
  return { left: l, top: t, width: Math.max(0, r - l), height: Math.max(0, b - t) };
}

/**
 * Coloca un control en una de sus posiciones candidatas sin tapar nunca el centro
 * de un input/chip ni pisar otros controles ya colocados. La elección es estable
 * (depende solo de geometría/escenario, nunca de hover), así no salta al pasar el ratón.
 */
function expandCands(base: Array<{ left: number; top: number }>, dys: number[]): Array<{ left: number; top: number }> {
  const out: Array<{ left: number; top: number }> = [];
  for (const p of base) {
    for (const dy of dys) out.push({ left: p.left, top: p.top + dy });
  }
  return out;
}

function placeAvoidingRects(opts: {
  w: number;
  h: number;
  candidates: Array<{ left: number; top: number }>;
  avoid: ScreenRect[];
  placed: ScreenRect[];
  stageW: number;
  stageH: number;
}): ScreenRect {
  const { w, h, avoid, placed, stageW, stageH } = opts;
  const list = opts.candidates.length > 0 ? opts.candidates : [{ left: 4, top: 4 }];
  const stageRect: ScreenRect = { left: 0, top: 0, width: Math.max(1, stageW), height: Math.max(1, stageH) };
  let best: ScreenRect = { left: list[0].left, top: list[0].top, width: w, height: h };
  let bestScore = Infinity;
  for (let idx = 0; idx < list.length; idx++) {
    const cand = list[idx];
    /* Sin recorte duro al viewport: un botón cuya fila quedó fuera de pantalla debe
     * seguir junto a su fila (y reaparecer al hacer pan) en vez de apilarse en x=4. */
    const left = cand.left;
    const top = cand.top;
    const r: ScreenRect = { left, top, width: w, height: h };
    let centerHits = 0;
    let centerCovered = 0;
    let avoidOverlap = 0;
    for (const a of avoid) {
      const area = intersectArea(r, a);
      if (area > 0) avoidOverlap += area;
      if (pointInRect(a.left + a.width / 2, a.top + a.height / 2, r)) centerHits++;
      if (pointInRect(r.left + r.width / 2, r.top + r.height / 2, a)) centerCovered = 1;
    }
    let btnCenterConflict = 0;
    let placedOverlap = 0;
    const rcx = r.left + r.width / 2;
    const rcy = r.top + r.height / 2;
    for (const pr of placed) {
      placedOverlap += intersectArea(r, pr);
      if (pointInRect(rcx, rcy, pr)) btnCenterConflict++;
      if (pointInRect(pr.left + pr.width / 2, pr.top + pr.height / 2, r)) btnCenterConflict++;
    }
    const outArea = Math.max(0, w * h - intersectArea(r, stageRect));
    const score =
      centerHits * 1e12 +
      btnCenterConflict * 1e11 +
      centerCovered * 1e10 +
      avoidOverlap * 10000 +
      placedOverlap * 3000 +
      outArea * 50 +
      idx * 0.05;
    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best;
}

/** Caja de panel por zona en coordenadas locales del tablero (misma geometría que tableroLayout). */
function zonePanelLocalRect(
  tipo: Tablero["tipo"],
  zone: string,
  sboxW: number,
  sboxH: number,
  headerBottom: number,
  hasVeredicto: boolean,
): ScreenRect {
  const bodyX = 14;
  const bodyW = Math.max(0, sboxW - 28);
  const top = headerBottom + 8;
  const bottom = Math.max(top + 24, sboxH - 12);
  const bodyH = Math.max(0, bottom - top);
  if (tipo === "foda") {
    const qi = zone === "d" ? 1 : zone === "o" ? 2 : zone === "a" ? 3 : 0;
    const col = qi % 2;
    const row = Math.floor(qi / 2);
    const panelW = Math.max(20, (bodyW - 8) / 2);
    const panelH = Math.max(24, (bodyH - 8) / 2);
    return { left: bodyX + col * (panelW + 8), top: top + row * (panelH + 8), width: panelW, height: panelH };
  }
  if (tipo === "pros") {
    const si = zone === "contra" ? 1 : 0;
    const panelW = Math.max(20, (bodyW - 10) / 2);
    const panelsBottom = hasVeredicto ? bottom - 36 : bottom;
    const panelH = Math.max(24, panelsBottom - top);
    return { left: bodyX + si * (panelW + 10), top, width: panelW, height: panelH };
  }
  return { left: bodyX, top, width: bodyW, height: bodyH };
}

function zoneLabelText(t: Tablero, zone: string, lang: string): string {
  if (t.tipo === "foda") return tableroLabel(TABLERO_FODA_LABELS[isTableroFodaGrupo(zone) ? zone : "f"], lang);
  if (t.tipo === "pros") return tableroLabel(TABLERO_LADO_LABELS[zone === "contra" ? "contra" : "pro"], lang);
  return "";
}

function zoneMoveTargetFor(t: Tablero, zone: string): TableroInlineMoveTarget {
  if (t.tipo === "foda") return { grupo: isTableroFodaGrupo(zone) ? zone : "f" };
  if (t.tipo === "pros") return { lado: zone === "contra" ? "contra" : "pro" };
  return {};
}

function zoneRowInitFor(t: Tablero, zone: string): TableroInlineInsertRowInit {
  if (t.tipo === "foda") return { grupo: isTableroFodaGrupo(zone) ? zone : "f" };
  if (t.tipo === "pros") return { lado: zone === "contra" ? "contra" : "pro" };
  return {};
}

function zoneOfRowId(t: Tablero, filaId: string): string | null {
  const f = t.filas.find((it) => it.id === filaId);
  return f ? tableroInlineZoneKey(t, f) : null;
}

interface DropInfo {
  zone: string;
  beforeFilaId: string | null;
  line: { left: number; top: number; width: number };
  highlight: ScreenRect;
}

/** Calcula zona destino, hueco (excluyendo la fila arrastrada), línea de inserción y anillo de zona. */
function computeDropInfo(args: {
  t: Tablero;
  filaId: string;
  lx: number;
  ly: number;
  rowRects: Record<string, ScreenRect>;
  panelRects: Record<string, ScreenRect>;
}): DropInfo {
  const { t, filaId, lx, ly, rowRects, panelRects } = args;
  const order = tableroInlineZoneOrder(t);
  const firstZone = order[0] ?? "rows";
  const presentByZone: Record<string, Array<{ id: string; rect: ScreenRect }>> = {};
  const hitBoxes: Array<{ zone: string; rect: ScreenRect; hasRows: boolean }> = [];
  const allOther: ScreenRect[] = [];

  for (const zone of order) {
    const ids = tableroInlineZoneFilaIds(t, zone).filter((id) => id !== filaId);
    const entries: Array<{ id: string; rect: ScreenRect }> = [];
    for (const id of ids) {
      const r = rowRects[id];
      if (isScreenRect(r)) {
        entries.push({ id, rect: r });
        allOther.push(r);
      }
    }
    presentByZone[zone] = entries;
    const u = unionRects(entries.map((e) => e.rect));
    if (u) {
      hitBoxes.push({
        zone,
        rect: { left: u.left - 8, top: u.top - 8, width: u.width + 16, height: u.height + 16 },
        hasRows: true,
      });
    } else {
      const p = panelRects[zone];
      if (p) {
        hitBoxes.push({
          zone,
          rect: { left: p.left + 2, top: p.top + 22, width: Math.max(16, p.width - 4), height: Math.max(20, p.height - 26) },
          hasRows: false,
        });
      }
    }
  }

  let zone = "";
  const containing = hitBoxes.filter((hb) => pointInRect(lx, ly, hb.rect));
  if (containing.length === 1) {
    zone = containing[0].zone;
  } else if (containing.length > 1) {
    const rowsHits = containing.filter((c) => c.hasRows);
    const pool = rowsHits.length > 0 ? rowsHits : containing;
    let bestArea = Infinity;
    for (const c of pool) {
      const area = c.rect.width * c.rect.height;
      if (area < bestArea) {
        bestArea = area;
        zone = c.zone;
      }
    }
  } else if (allOther.length > 0) {
    let bestD = Infinity;
    for (const hb of hitBoxes) {
      if (!hb.hasRows) continue;
      const d = distToRect(lx, ly, hb.rect);
      if (d < bestD) {
        bestD = d;
        zone = hb.zone;
      }
    }
  }
  if (!zone || !order.includes(zone)) {
    const srcZone = zoneOfRowId(t, filaId);
    zone = srcZone && order.includes(srcZone) ? srcZone : firstZone;
  }

  const zRows = presentByZone[zone] ?? [];
  let insertIdx = zRows.length;
  for (let i = 0; i < zRows.length; i++) {
    const r = zRows[i].rect;
    if (ly < r.top + r.height / 2) {
      insertIdx = i;
      break;
    }
  }
  const beforeFilaId = insertIdx < zRows.length ? zRows[insertIdx].id : null;

  const p = panelRects[zone];
  const u = unionRects(zRows.map((it) => it.rect));
  let highlight: ScreenRect;
  if (u) highlight = { left: u.left - 6, top: u.top - 6, width: u.width + 12, height: u.height + 12 };
  else if (p) highlight = { left: p.left, top: p.top, width: p.width, height: p.height };
  else highlight = { left: lx - 50, top: ly - 20, width: 100, height: 40 };

  let lineLeft = highlight.left;
  let lineW = highlight.width;
  if (!u && p) {
    lineLeft = p.left + 8;
    lineW = Math.max(24, p.width - 16);
  } else if (!u) {
    lineLeft = lx - 50;
    lineW = 100;
  }

  let lineTop: number;
  if (zRows.length === 0) {
    lineTop = highlight.top + Math.min(Math.max(24, highlight.height * 0.45), Math.max(24, highlight.height - 8));
  } else if (insertIdx === 0) {
    lineTop = zRows[0].rect.top - 2;
  } else if (insertIdx < zRows.length) {
    lineTop = (rectBottom(zRows[insertIdx - 1].rect) + zRows[insertIdx].rect.top) / 2;
  } else {
    lineTop = rectBottom(zRows[zRows.length - 1].rect) + 2;
  }

  return { zone, beforeFilaId, line: { left: lineLeft, top: lineTop, width: lineW }, highlight };
}

function zoneAtLocalPoint(
  t: Tablero,
  lx: number,
  ly: number,
  rowRects: Record<string, ScreenRect>,
  panelRects: Record<string, ScreenRect>,
): string {
  const order = tableroInlineZoneOrder(t);
  const first = order[0] ?? "rows";
  const rowHits: Array<{ zone: string; rect: ScreenRect }> = [];
  for (const f of t.filas) {
    const r = rowRects[f.id];
    if (isScreenRect(r) && pointInRect(lx, ly, r)) rowHits.push({ zone: tableroInlineZoneKey(t, f), rect: r });
  }
  if (rowHits.length > 0) {
    rowHits.sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height);
    if (order.includes(rowHits[0].zone)) return rowHits[0].zone;
  }
  const pHits = order.filter((z) => {
    const p = panelRects[z];
    return p ? pointInRect(lx, ly, p) : false;
  });
  if (pHits.length > 0) return pHits[0];
  let nearestZone = "";
  let nearestD = Infinity;
  for (const f of t.filas) {
    const r = rowRects[f.id];
    if (!isScreenRect(r)) continue;
    const d = distToRect(lx, ly, r);
    if (d < nearestD) {
      nearestD = d;
      nearestZone = tableroInlineZoneKey(t, f);
    }
  }
  if (nearestZone && order.includes(nearestZone)) return nearestZone;
  return first;
}

interface InlineMenuState {
  kind: "row" | "col" | "general";
  filaId?: string;
  colId?: string;
  zone?: string;
  x: number;
  y: number;
}

interface SubMenuAnchor {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface DragSession {
  pointerId: number;
  filaId: string;
  startClientX: number;
  startClientY: number;
  active: boolean;
  drop: DropInfo | null;
}

interface DragViewState {
  filaId: string;
  x: number;
  y: number;
  drop: DropInfo | null;
}

interface GapSlot {
  key: string;
  zone: string;
  beforeFilaId: string | null;
  strip: ScreenRect;
  btnPos: ScreenRect;
}

interface OverlayPlacements {
  rowRects: Record<string, ScreenRect>;
  panelRects: Record<string, ScreenRect>;
  handlePos: Record<string, ScreenRect>;
  rowMenuPos: Record<string, ScreenRect>;
  colMenuPos: Record<string, ScreenRect>;
  zoneAddPos: Record<string, ScreenRect>;
  gaps: GapSlot[];
  surfaceRect: ScreenRect | null;
}

export function TableroInlineEditor(props: TableroInlineEditorProps) {
  const {
    node,
    isRoot,
    tabId,
    theme,
    number,
    showOnlyKeywords,
    lang = "es",
    stageW,
    stageH,
    onClose,
  } = props;
  const tb = node.tablero;
  const t = useCallback(
    (es: string, en: string, pt: string, fr: string, de: string): string => { return cxT(lang, es, en, pt, fr, de); },
    [lang],
  );

  const rootRef = useRef<HTMLDivElement | null>(null);
  const fieldsRef = useRef<Map<string, HTMLElement>>(new Map());
  const lastTargetsRef = useRef<Map<string, TableroInlineTarget>>(new Map());
  const focusSnapRef = useRef<Map<string, string>>(new Map());
  const focusedKeyRef = useRef<string>("");
  const draftsRef = useRef<Record<string, string>>({});
  const menuRef = useRef<HTMLDivElement | null>(null);
  const subMenuRef = useRef<HTMLDivElement | null>(null);
  const moveTriggerRef = useRef<HTMLButtonElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const bodyCursorRef = useRef<string>("");
  const suppressCleanupRef = useRef<(() => void) | null>(null);

  const [drafts, setDraftsState] = useState<Record<string, string>>({});
  const [focusedKey, setFocusedKey] = useState<string>("");
  const [grupoMenuFor, setGrupoMenuFor] = useState<string | null>(null);
  const [activeFilaId, setActiveFilaId] = useState<string | null>(() => tb?.filas[0]?.id ?? null);
  const [activeColId, setActiveColId] = useState<string | null>(() => tb?.columnas[0]?.id ?? null);
  const [hoverFilaId, setHoverFilaId] = useState<string | null>(null);
  const [hoverColId, setHoverColId] = useState<string | null>(null);
  const [hoverZone, setHoverZone] = useState<string | null>(null);
  const [menu, setMenu] = useState<InlineMenuState | null>(null);
  const [moveSub, setMoveSub] = useState<SubMenuAnchor | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [subPos, setSubPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [dragView, setDragView] = useState<DragViewState | null>(null);

  const selectionId = useApp((s) => {
    const found = s.tabs.find((x) => x.id === tabId);
    return found ? found.selectionId : null;
  });

  const geom = useMemo(() => {
    if (!tb) return null;
    return tableroInlineTargetsFor({ node, isRoot, theme, number, showOnlyKeywords, lang });
  }, [tb, node, isRoot, theme, number, showOnlyKeywords, lang]);

  const z = Number.isFinite(props.zoom) && props.zoom > 0 ? props.zoom : 1;
  const stageLeftPx = geom ? stageW / 2 + props.panX + geom.sbox.x * z : 0;
  const stageTopPx = geom ? stageH / 2 + props.panY + geom.sbox.y * z : 0;

  const rawTargets = geom ? geom.targets : [];
  const targets = useMemo(() => {
    const list = [...rawTargets];
    /* El veredicto vacío sale de cleanTablero: mientras el input sigue enfocado
     * conservamos su último rect para no desmontarlo a mitad de tecleo. */
    if (focusedKey === "veredicto" && !list.some((it) => it.key === "veredicto")) {
      const saved = lastTargetsRef.current.get("veredicto");
      if (saved) list.push(saved);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawTargets, focusedKey]);
  for (const it of rawTargets) lastTargetsRef.current.set(it.key, it);

  /* Cajas de chips en pantalla: los halos táctiles de los inputs nunca deben pisarlas. */
  const chipScreenRects = useMemo(() => {
    const out: Array<{ left: number; top: number; right: number; bottom: number }> = [];
    for (const tg of targets) {
      if (!isTableroInlineChipKind(tg.kind)) continue;
      out.push({
        left: stageLeftPx + tg.x * z,
        top: stageTopPx + tg.y * z,
        right: stageLeftPx + (tg.x + tg.w) * z,
        bottom: stageTopPx + (tg.y + tg.h) * z,
      });
    }
    return out;
  }, [targets, stageLeftPx, stageTopPx, z]);

  const sceneMeta = useMemo(() => {
    if (!tb || !geom) return { rows: [] as Array<{ id: string; x: number; y: number; w: number; h: number; visible: boolean }>, headerBottom: 34 };
    const sbox = geom.sbox;
    const rawKw = (node as unknown as { keyword?: unknown }).keyword;
    const kw = typeof rawKw === "string" ? rawKw : undefined;
    const layoutTitle = showOnlyKeywords ? effectiveKeyword(node.title, kw) : node.title;
    const bundle = tableroSceneForNode(
      { title: layoutTitle, note: node.note, tablero: node.tablero, color: node.color },
      theme as unknown as SmartArtTheme,
      { w: sbox.w, h: sbox.h, isRoot, number, lang, inlineTargets: true },
    );
    return { rows: bundle.scene.rows, headerBottom: bundle.scene.headerBottom };
  }, [tb, geom, node, isRoot, theme, number, showOnlyKeywords, lang]);

  const setDraft = useCallback((key: string, value: string | undefined) => {
    const next = { ...draftsRef.current };
    if (value === undefined) delete next[key];
    else next[key] = value;
    draftsRef.current = next;
    setDraftsState(next);
  }, []);

  const liveNode = useCallback((): EnramadaNode | undefined => {
    const st = useApp.getState();
    const cur = activeTabOf(st);
    if (!cur || cur.id !== tabId) return undefined;
    return nodeById(docToMap(cur.doc), node.id) ?? undefined;
  }, [node.id, tabId]);

  const commitTablero = useCallback(
    (next: Tablero, coalesceKey: string | undefined) => {
      const ln = liveNode();
      if (!ln || !ln.tablero) return;
      useApp.getState().setNodeTablero(node.id, next, coalesceKey);
    },
    [liveNode, node.id],
  );

  const commitTextValue = useCallback(
    (tg: TableroInlineTarget, raw: string, coalesce?: string | undefined) => {
      const ln = liveNode();
      if (!ln || !ln.tablero) return;
      const st = useApp.getState();
      if (tg.kind === "title") {
        st.editNode(node.id, { title: raw }, coalesce === undefined ? tableroInlineFieldCoalesceKey("title") : coalesce);
        return;
      }
      if (tg.kind === "note") {
        st.editNode(node.id, { note: raw }, coalesce === undefined ? tableroInlineFieldCoalesceKey("note") : coalesce);
        return;
      }
      const next = tableroInlineApplyTargetValue(ln.tablero, tg, raw);
      st.setNodeTablero(
        node.id,
        next,
        coalesce === undefined ? tableroInlineFieldCoalesceKey(tg.kind, tg.filaId, tg.colId) : coalesce,
      );
    },
    [liveNode, node.id],
  );

  const revertTargetValue = useCallback(
    (tg: TableroInlineTarget, snap: string) => {
      const ln = liveNode();
      if (!ln || !ln.tablero) return;
      const st = useApp.getState();
      if (tg.kind === "title") {
        if (snap.trim()) st.editNode(node.id, { title: snap }, undefined);
        return;
      }
      if (tg.kind === "note") {
        st.editNode(node.id, { note: snap }, undefined);
        return;
      }
      st.setNodeTablero(node.id, tableroInlineApplyTargetValue(ln.tablero, tg, snap), undefined);
    },
    [liveNode, node.id],
  );

  const focusTarget = useCallback((key: string | null | undefined) => {
    if (!key) return;
    const el = fieldsRef.current.get(key);
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
    if (el instanceof HTMLInputElement) {
      try {
        el.select();
      } catch {
        // selección best-effort
      }
    }
  }, []);

  const focusRootSafe = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }, []);

  /* Enfoca en el siguiente frame (tras montarse la fila nueva). Solo reintenta si
   * nadie más tomó el foco mientras tanto (nunca roba foco a otro input). */
  const focusTargetSoon = useCallback(
    (key: string) => {
      const run = (): boolean => {
        if (!fieldsRef.current.get(key)) return false;
        focusTarget(key);
        return true;
      };
      const retry = () => {
        window.setTimeout(() => {
          const ae = document.activeElement;
          if (!ae || ae === document.body || ae === rootRef.current) run();
        }, 40);
      };
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => {
          if (!run()) retry();
        });
      } else {
        retry();
      }
    },
    [focusTarget],
  );

  const fallbackFor = useCallback(
    (tg: TableroInlineTarget): string => {
      if (!tb) return "";
      if (tg.kind === "title") return node.title;
      if (tg.kind === "note") return node.note ?? "";
      return tableroInlineTargetValue(tb, tg);
    },
    [node.title, node.note, tb],
  );

  const narrowTouch = stageW > 0 && stageW < 900;
  const textPitchPx = useMemo(() => {
    const map = new Map<string, number>();
    const texts = targets.filter((it) => !isTableroInlineChipKind(it.kind));
    for (const it of texts) {
      const cy = it.y + it.h / 2;
      let minD = Infinity;
      for (const o of texts) {
        if (o.key === it.key) continue;
        if (o.x >= it.x + it.w || o.x + o.w <= it.x) continue;
        const d = Math.abs(o.y + o.h / 2 - cy);
        if (d > 2 && d < minD) minD = d;
      }
      map.set(it.key, Number.isFinite(minD) ? minD * z : Infinity);
    }
    return map;
  }, [targets, z]);

  const ensureTargetVisible = useCallback(
    (tg: TableroInlineTarget) => {
      if (!narrowTouch || !geom) return;
      const vp = activeTabOf(useApp.getState())?.viewport;
      const curPanX = vp && Number.isFinite(vp.panX) ? vp.panX : props.panX;
      const curPanY = vp && Number.isFinite(vp.panY) ? vp.panY : props.panY;
      const sx = stageW / 2 + curPanX + (geom.sbox.x + tg.x + tg.w / 2) * z;
      const sy = stageH / 2 + curPanY + (geom.sbox.y + tg.y + tg.h / 2) * z;
      const safeL = 32;
      const safeR = Math.max(safeL + 40, stageW - 32);
      const safeT = 64;
      const safeB = Math.max(safeT + 60, stageH - 175);
      const halfW = (tg.w * z) / 2;
      const halfH = (tg.h * z) / 2;
      let dx = 0;
      let dy = 0;
      if (halfW * 2 >= safeR - safeL) dx = stageW / 2 - sx;
      else if (sx - halfW < safeL) dx = safeL - (sx - halfW);
      else if (sx + halfW > safeR) dx = safeR - (sx + halfW);
      if (sy - halfH < safeT) dy = safeT - (sy - halfH);
      else if (sy + halfH > safeB) dy = safeB - (sy + halfH);
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        useApp.getState().setPan(curPanX + dx, curPanY + dy);
      }
    },
    [narrowTouch, geom, stageW, stageH, z, props.panX, props.panY],
  );

  /* Colocación estable de todos los controles del overlay (sin solapar centros de inputs). */
  const placements = useMemo<OverlayPlacements | null>(() => {
    if (!tb || !geom) return null;
    const hasVeredicto = typeof tb.veredicto === "string" && tb.veredicto.trim().length > 0;
    const isRejilla = tableroEsRejilla(tb.tipo);
    const toScreen = (x: number, y: number, w: number, h: number): ScreenRect => ({
      left: stageLeftPx + x * z,
      top: stageTopPx + y * z,
      width: w * z,
      height: h * z,
    });

    const rowRects: Record<string, ScreenRect> = {};
    for (const sr of sceneMeta.rows) {
      if (sr.w > 0 && sr.h > 0) rowRects[sr.id] = toScreen(sr.x, sr.y, sr.w, sr.h);
    }
    /* Respaldo para cualquier fila sin caja en scene.rows: unión de sus targets. */
    for (let i = 0; i < tb.filas.length; i++) {
      const fid = tb.filas[i].id;
      if (isScreenRect(rowRects[fid])) continue;
      const tgs = targets.filter((tg) => tg.filaId === fid);
      const rects = tgs.map((tg) => toScreen(tg.x, tg.y, tg.w, tg.h));
      const u = unionRects(rects);
      rowRects[fid] = u ?? {
        left: stageLeftPx + 24,
        top: stageTopPx + sceneMeta.headerBottom * z + 20 + i * 26,
        width: Math.max(80, geom.sbox.w * z - 48),
        height: 24 * z,
      };
    }

    const order = tableroInlineZoneOrder(tb);
    const panelRects: Record<string, ScreenRect> = {};
    for (const zone of order) {
      const p = zonePanelLocalRect(tb.tipo, zone, geom.sbox.w, geom.sbox.h, sceneMeta.headerBottom, hasVeredicto);
      panelRects[zone] = toScreen(p.left, p.top, p.width, p.height);
    }

    const pad = narrowTouch ? 8 : 3;
    const avoidRects: ScreenRect[] = targets.map((tg) => ({
      left: stageLeftPx + tg.x * z - pad,
      top: stageTopPx + tg.y * z - pad,
      width: tg.w * z + 2 * pad,
      height: tg.h * z + 2 * pad,
    }));
    const placed: ScreenRect[] = [];

    /* Banda accesible (no solapa ningún target: queda fuera de la caja pintada) para
     * abrir con clic derecho el menú general sin pulsar encima de ningún input. */
    const nodeW = geom.sbox.w * z;
    const nodeH = geom.sbox.h * z;
    const surfW = Math.max(48, Math.min(Math.max(48, stageW - 8), nodeW));
    const surfH = 12;
    const surfCenterX = stageLeftPx + (nodeW - surfW) / 2;
    const surfCands = [
      { left: surfCenterX, top: stageTopPx - 16 },
      { left: surfCenterX, top: stageTopPx + nodeH + 4 },
      { left: surfCenterX, top: 4 },
      { left: surfCenterX, top: Math.max(4, stageH - surfH - 4) },
    ];
    const insideSurf = surfCands.filter((c) => c.top >= 0 && c.top + surfH <= stageH && c.left >= 0 && c.left + surfW <= stageW);
    const surfaceRect = placeAvoidingRects({
      w: surfW,
      h: surfH,
      candidates: insideSurf.length > 0 ? insideSurf : surfCands,
      avoid: avoidRects,
      placed: [],
      stageW,
      stageH,
    });
    placed.push(surfaceRect);

    const handlePos: Record<string, ScreenRect> = {};
    const rowMenuPos: Record<string, ScreenRect> = {};
    for (const f of tb.filas) {
      const R = rowRects[f.id];
      const cy = R.top + R.height / 2;
      const hPos = placeAvoidingRects({
        w: 22,
        h: 24,
        candidates: expandCands(
          [
            { left: R.left - 25, top: cy - 12 },
            { left: rectRight(R) + 3, top: cy - 12 },
            { left: R.left - 51, top: cy - 12 },
            { left: rectRight(R) + 29, top: cy - 12 },
            { left: stageLeftPx - 26, top: cy - 12 },
            { left: stageLeftPx + nodeW + 4, top: cy - 12 },
          ],
          [0, -18, 18, -30, 30],
        ),
        avoid: avoidRects,
        placed,
        stageW,
        stageH,
      });
      handlePos[f.id] = hPos;
      placed.push(hPos);

      const mPos = placeAvoidingRects({
        w: 22,
        h: 24,
        candidates: expandCands(
          [
            { left: hPos.left - 25, top: cy - 12 },
            { left: rectRight(hPos) + 3, top: cy - 12 },
            { left: R.left - 51, top: cy - 12 },
            { left: rectRight(R) + 28, top: cy - 12 },
            { left: stageLeftPx - 52, top: cy - 12 },
            { left: stageLeftPx + nodeW + 29, top: cy - 12 },
            { left: R.left - 77, top: cy - 12 },
            { left: rectRight(R) + 54, top: cy - 12 },
          ],
          [0, -18, 18, -30, 30],
        ),
        avoid: avoidRects,
        placed,
        stageW,
        stageH,
      });
      rowMenuPos[f.id] = mPos;
      placed.push(mPos);
    }

    const colMenuPos: Record<string, ScreenRect> = {};
    if (isRejilla) {
      for (const col of tb.columnas) {
        const htg = targets.find((tg) => tg.kind === "colHeader" && tg.colId === col.id);
        if (!htg) continue;
        const hr = toScreen(htg.x, htg.y, htg.w, htg.h);
        const cy = hr.top + hr.height / 2;
        const pos = placeAvoidingRects({
          w: 22,
          h: 22,
          candidates: [
            { left: rectRight(hr) - 24, top: hr.top - 25 },
            { left: hr.left, top: hr.top - 25 },
            { left: hr.left + Math.max(0, (hr.width - 22) / 2), top: hr.top - 25 },
            { left: rectRight(hr) - 24, top: rectBottom(hr) + 3 },
            { left: hr.left, top: rectBottom(hr) + 3 },
            { left: rectRight(hr) + 3, top: cy - 11 },
            { left: hr.left - 25, top: cy - 11 },
            { left: stageTopPx + nodeH + 3, top: cy - 11 },
            { left: rectRight(hr) - 24, top: stageTopPx - 25 },
            { left: rectRight(hr) - 24, top: stageTopPx + nodeH + 3 },
            { left: stageLeftPx - 26, top: cy - 11 },
            { left: stageLeftPx + nodeW + 4, top: cy - 11 },
            { left: rectRight(hr) + 3, top: stageTopPx - 25 },
            { left: hr.left - 25, top: stageTopPx + nodeH + 3 },
          ],
          avoid: avoidRects,
          placed,
          stageW,
          stageH,
        });
        colMenuPos[col.id] = pos;
        placed.push(pos);
      }
    }

    const zoneAddPos: Record<string, ScreenRect> = {};
    for (const zone of order) {
      const zIds = tableroInlineZoneFilaIds(tb, zone);
      const rList = zIds.map((id) => rowRects[id]).filter(isScreenRect);
      const p = panelRects[zone];
      const w = zone === "rows" ? 104 : 148;
      const h = 26;
      let candidates: Array<{ left: number; top: number }>;
      const rightX = stageLeftPx + nodeW + 6;
      const leftX = stageLeftPx - w - 6;
      if (rList.length > 0) {
        let lowest = rList[0];
        let leftMost = rList[0];
        for (const r of rList) {
          if (rectBottom(r) > rectBottom(lowest)) lowest = r;
          if (r.left < leftMost.left) leftMost = r;
        }
        const anchorX = p ? p.left + 6 : leftMost.left;
        const baseC = [
          { left: anchorX, top: rectBottom(lowest) + 5 },
          { left: rectRight(lowest) - w, top: rectBottom(lowest) + 5 },
          { left: anchorX, top: p ? rectBottom(p) - h - 6 : rectBottom(lowest) + 34 },
          { left: rightX, top: rectBottom(lowest) - 8 },
          { left: leftX, top: rectBottom(lowest) - 8 },
          { left: rightX, top: p ? p.top + 24 : stageTopPx + 24 },
          { left: leftX, top: p ? p.top + 24 : stageTopPx + 24 },
          { left: rightX, top: stageTopPx - h - 4 },
          { left: leftX, top: stageTopPx + nodeH + 4 },
          { left: rightX, top: stageTopPx + nodeH + 4 },
          { left: leftX, top: stageTopPx - h - 4 },
          { left: anchorX, top: stageTopPx + nodeH + 4 },
          { left: anchorX, top: stageTopPx - h - 4 },
        ];
        candidates = baseC.concat(
          expandCands(
            [
              { left: rightX, top: p ? p.top + p.height * 0.5 - h / 2 : stageTopPx + 80 },
              { left: leftX, top: p ? p.top + p.height * 0.5 - h / 2 : stageTopPx + 80 },
            ],
            [0, -36, 36, -72, 72],
          ),
        );
      } else if (p) {
        candidates = [
          { left: p.left + 8, top: p.top + 28 },
          { left: p.left + (p.width - w) / 2, top: p.top + p.height * 0.5 - h / 2 },
          { left: p.left + 8, top: rectBottom(p) - h - 8 },
          { left: rightX, top: p.top + 24 },
          { left: leftX, top: p.top + 24 },
          { left: rightX, top: p.top + p.height - h - 24 },
          { left: leftX, top: p.top + p.height - h - 24 },
          { left: rightX, top: stageTopPx - h - 4 },
          { left: leftX, top: stageTopPx + nodeH + 4 },
          { left: p.left + 8, top: stageTopPx - h - 4 },
        ];
      } else {
        candidates = [{ left: stageLeftPx, top: stageTopPx + 40 }];
      }
      const pos = placeAvoidingRects({ w, h, candidates, avoid: avoidRects, placed, stageW, stageH });
      zoneAddPos[zone] = pos;
      placed.push(pos);
    }

    const gaps: GapSlot[] = [];
    for (const zone of order) {
      const zIds = tableroInlineZoneFilaIds(tb, zone);
      const rList = zIds.map((id) => rowRects[id]).filter(isScreenRect);
      const p = panelRects[zone];
      let lineLeft = p ? p.left + 8 : stageLeftPx + 12;
      let lineRight = p ? rectRight(p) - 8 : stageLeftPx + Math.max(60, nodeW - 12);
      if (rList.length > 0) {
        lineLeft = Infinity;
        lineRight = -Infinity;
        for (const r of rList) {
          if (r.left < lineLeft) lineLeft = r.left;
          if (rectRight(r) > lineRight) lineRight = rectRight(r);
        }
      }
      if (!Number.isFinite(lineLeft) || lineRight - lineLeft < 24) lineRight = lineLeft + 24;

      for (let k = 0; k <= zIds.length; k++) {
        const beforeFilaId = k < zIds.length ? zIds[k] : null;
        let cy: number;
        if (zIds.length === 0) {
          cy = p ? p.top + Math.min(Math.max(32, p.height * 0.5), Math.max(32, p.height - 10)) : stageTopPx + 64;
        } else if (k === 0) {
          cy = rowRects[zIds[0]].top - 3;
        } else if (k < zIds.length) {
          cy = (rectBottom(rowRects[zIds[k - 1]]) + rowRects[zIds[k]].top) / 2;
        } else {
          const lastR = rowRects[zIds[zIds.length - 1]];
          cy = rectBottom(lastR) + 3;
        }
        const strip: ScreenRect = { left: lineLeft, top: cy - 6, width: lineRight - lineLeft, height: 12 };
        const btnPos = placeAvoidingRects({
          w: 20,
          h: 20,
          candidates: expandCands(
            [
              { left: lineLeft - 23, top: cy - 10 },
              { left: lineRight + 3, top: cy - 10 },
              { left: lineLeft - 49, top: cy - 10 },
              { left: lineRight + 29, top: cy - 10 },
              { left: lineLeft + (lineRight - lineLeft) / 2 - 10, top: cy - 10 },
              { left: stageLeftPx - 26, top: cy - 10 },
              { left: stageLeftPx + nodeW + 6, top: cy - 10 },
              { left: stageLeftPx - 52, top: cy - 10 },
              { left: stageLeftPx + nodeW + 32, top: cy - 10 },
            ],
            [0, -14, 14, -26, 26],
          ),
          avoid: avoidRects,
          placed,
          stageW,
          stageH,
        });
        placed.push(btnPos);
        gaps.push({
          key: `${zone}:${beforeFilaId ?? "end"}`,
          zone,
          beforeFilaId,
          strip,
          btnPos,
        });
      }
    }

    return { rowRects, panelRects, handlePos, rowMenuPos, colMenuPos, zoneAddPos, gaps, surfaceRect };
  }, [tb, geom, sceneMeta, targets, stageW, stageH, z, stageLeftPx, stageTopPx, narrowTouch]);

  /* Cierre limpio por clic fuera (sin bloquear el gesto de destino) y por cambio
   * de selección a otro nodo. */
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const commitTableroRef = useRef(commitTablero);
  commitTableroRef.current = commitTablero;
  const liveNodeRef = useRef(liveNode);
  liveNodeRef.current = liveNode;
  const menuStateRef = useRef(menu);
  menuStateRef.current = menu;
  const dragViewRef = useRef(dragView);
  dragViewRef.current = dragView;
  const grupoMenuForRef = useRef(grupoMenuFor);
  grupoMenuForRef.current = grupoMenuFor;
  const dragDataRef = useRef<{
    rowRects: Record<string, ScreenRect>;
    panelRects: Record<string, ScreenRect>;
  } | null>(null);
  dragDataRef.current = placements ? { rowRects: placements.rowRects, panelRects: placements.panelRects } : null;

  useEffect(() => {
    const onDocPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return; // pan con botón central / clic derecho no cierra la edición inline
      const target = e.target as Node | null;
      if (target && rootRef.current && rootRef.current.contains(target)) return;
      const el = e.target instanceof Element ? e.target : null;
      if (el && el.closest('[data-testid="node-quick-tablero-edit"], [data-testid="ctx-tablero-edit-inline"]')) return;
      if (menuStateRef.current || grupoMenuForRef.current) {
        setMenu(null);
        setMoveSub(null);
        setGrupoMenuFor(null);
        return;
      }
      onCloseRef.current();
    };
    document.addEventListener("pointerdown", onDocPointerDown, true);
    return () => document.removeEventListener("pointerdown", onDocPointerDown, true);
  }, []);

  /* Pan / zoom con rueda: solo cierran los menús abiertos, nunca el editor. */
  useEffect(() => {
    const closeMenusOnly = () => {
      if (menuStateRef.current) {
        setMenu(null);
        setMoveSub(null);
      }
      if (grupoMenuForRef.current) setGrupoMenuFor(null);
    };
    window.addEventListener("wheel", closeMenusOnly, { capture: true, passive: true });
    return () => window.removeEventListener("wheel", closeMenusOnly, { capture: true });
  }, []);

  const prevPanRef = useRef({ panX: props.panX, panY: props.panY });
  useEffect(() => {
    const prev = prevPanRef.current;
    prevPanRef.current = { panX: props.panX, panY: props.panY };
    if (prev.panX === props.panX && prev.panY === props.panY) return;
    if (menuStateRef.current) {
      setMenu(null);
      setMoveSub(null);
    }
    if (grupoMenuForRef.current) setGrupoMenuFor(null);
  }, [props.panX, props.panY]);

  useEffect(() => {
    if (selectionId !== node.id) onCloseRef.current();
  }, [selectionId, node.id]);

  useEffect(() => {
    focusedKeyRef.current = focusedKey;
  }, [focusedKey]);

  /* Limpia borradores de claves que ya no existen y no están enfocadas. */
  useEffect(() => {
    const alive = new Set(targets.map((it) => it.key));
    let changed = false;
    const next: Record<string, string> = {};
    for (const k of Object.keys(draftsRef.current)) {
      if (alive.has(k) || k === focusedKeyRef.current) next[k] = draftsRef.current[k];
      else changed = true;
    }
    if (changed) {
      draftsRef.current = next;
      setDraftsState(next);
    }
  }, [targets]);

  const cancelDragSession = useCallback(() => {
    const s = dragSessionRef.current;
    dragSessionRef.current = null;
    if (s?.active && typeof document !== "undefined") {
      document.body.style.cursor = bodyCursorRef.current || "";
    }
    bodyCursorRef.current = "";
    setDragView(null);
  }, []);

  const swallowNextClick = useCallback(() => {
    if (typeof window === "undefined") return;
    suppressCleanupRef.current?.();
    let done = false;
    let timer: number | undefined;
    const cleanup = () => {
      if (done) return;
      done = true;
      window.removeEventListener("click", onClick, true);
      if (timer !== undefined) window.clearTimeout(timer);
      if (suppressCleanupRef.current === cleanup) suppressCleanupRef.current = null;
    };
    const onClick = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      cleanup();
    };
    timer = window.setTimeout(cleanup, 250);
    suppressCleanupRef.current = cleanup;
    window.addEventListener("click", onClick, true);
  }, []);

  const computeDragDropFromClient = useCallback((clientX: number, clientY: number, filaId: string): DropInfo | null => {
    const root = rootRef.current;
    const dd = dragDataRef.current;
    if (!root || !dd) return null;
    const rr = root.getBoundingClientRect();
    const ln = liveNodeRef.current();
    const curTab = ln?.tablero ?? tb;
    if (!curTab) return null;
    return computeDropInfo({
      t: curTab,
      filaId,
      lx: clientX - rr.left,
      ly: clientY - rr.top,
      rowRects: dd.rowRects,
      panelRects: dd.panelRects,
    });
  }, [tb]);

  /* Escucha global única para arrastre por asa y para Esc con menú/aspa abierto.
   * Esc con menú contextual, flyout, menú F/D/O/A o arrastre activo se consume aquí
   * (fase captura en window) y nunca llega a cerrar el editor ni a Stage. */
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s || e.pointerId !== s.pointerId) return;
      if (!s.active) {
        if (Math.hypot(e.clientX - s.startClientX, e.clientY - s.startClientY) < 5) return;
        s.active = true;
        if (typeof document !== "undefined") {
          bodyCursorRef.current = document.body.style.cursor;
          document.body.style.cursor = "grabbing";
        }
      }
      e.preventDefault();
      e.stopPropagation();
      const drop = computeDragDropFromClient(e.clientX, e.clientY, s.filaId);
      const root = rootRef.current;
      const rr = root ? root.getBoundingClientRect() : null;
      const lx = rr ? e.clientX - rr.left : e.clientX;
      const ly = rr ? e.clientY - rr.top : e.clientY;
      s.drop = drop;
      setDragView({ filaId: s.filaId, x: lx, y: ly, drop });
    };

    const finishDrag = (e: PointerEvent, commit: boolean) => {
      const s = dragSessionRef.current;
      if (!s || e.pointerId !== s.pointerId) return;
      dragSessionRef.current = null;
      if (typeof document !== "undefined" && s.active) {
        document.body.style.cursor = bodyCursorRef.current || "";
      }
      bodyCursorRef.current = "";
      setDragView(null);
      if (!s.active || !commit) return;
      e.preventDefault();
      e.stopPropagation();
      swallowNextClick();
      const drop = computeDragDropFromClient(e.clientX, e.clientY, s.filaId) ?? s.drop;
      const ln = liveNodeRef.current();
      if (!ln?.tablero || !drop) return;
      const tCur = ln.tablero;
      if (!tCur.filas.some((f) => f.id === s.filaId)) return;
      const target = zoneMoveTargetFor(tCur, drop.zone);
      const next = tableroInlineMoveFilaTo(tCur, s.filaId, target, drop.beforeFilaId);
      if (next !== tCur) {
        commitTableroRef.current(next, undefined);
        setActiveFilaId(s.filaId);
      }
    };

    const onPointerUp = (e: PointerEvent) => finishDrag(e, true);
    const onPointerCancel = (e: PointerEvent) => finishDrag(e, false);
    const onWinBlur = () => {
      if (!dragSessionRef.current) return;
      dragSessionRef.current = null;
      if (typeof document !== "undefined") document.body.style.cursor = bodyCursorRef.current || "";
      bodyCursorRef.current = "";
      setDragView(null);
    };

    const onKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menuStateRef.current) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        setMenu(null);
        setMoveSub(null);
        return;
      }
      if (grupoMenuForRef.current) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        setGrupoMenuFor(null);
        return;
      }
      if (dragSessionRef.current || dragViewRef.current) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        cancelDragSession();
        return;
      }
      /* Foco fuera del overlay (p. ej. body tras asa con preventDefault): Escape
       * también cierra el editor limpiamente sin pasar a los atajos de Stage. */
      if (!rootRef.current || !(e.target instanceof Node) || !rootRef.current.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        const ae = document.activeElement as HTMLElement | null;
        if (ae && typeof ae.blur === "function") ae.blur();
        onCloseRef.current();
      }
    };

    window.addEventListener("pointermove", onPointerMove, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    window.addEventListener("blur", onWinBlur);
    window.addEventListener("keydown", onKeyDownCapture, true);
    return () => {
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerCancel, true);
      window.removeEventListener("blur", onWinBlur);
      window.removeEventListener("keydown", onKeyDownCapture, true);
      suppressCleanupRef.current?.();
      if (dragSessionRef.current?.active && typeof document !== "undefined") {
        document.body.style.cursor = bodyCursorRef.current || "";
      }
      dragSessionRef.current = null;
    };
  }, [cancelDragSession, computeDragDropFromClient, swallowNextClick]);

  /* Cierre del menú contextual:
   * - clic dentro del menú/flyout: no cierra por sí solo (lo hace cada acción).
   * - primer clic izquierdo fuera: SOLO cierra el menú (el editor sigue abierto).
   * - segundo clic fuera: ya no hay menú y cierra la edición inline con normalidad. */
  useEffect(() => {
    if (!menu) return;
    const onWinPointerDown = (e: PointerEvent) => {
      const tNode = e.target as Node | null;
      if (!tNode) return;
      if (menuRef.current?.contains(tNode) || subMenuRef.current?.contains(tNode)) return;
      if (e.button !== 0) {
        setMenu(null);
        setMoveSub(null);
        return;
      }
      setMenu(null);
      setMoveSub(null);
      const root = rootRef.current;
      const insideEditor = !!(root && root.contains(tNode));
      const el = e.target instanceof Element ? e.target : null;
      const onQuickTrigger = !!(el && el.closest('[data-testid="node-quick-tablero-edit"], [data-testid="ctx-tablero-edit-inline"]'));
      if (!insideEditor && !onQuickTrigger) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
      }
    };
    const onWinContextMenu = (e: MouseEvent) => {
      const tNode = e.target as Node | null;
      if (tNode && rootRef.current?.contains(tNode)) return;
      setMenu(null);
      setMoveSub(null);
    };
    window.addEventListener("pointerdown", onWinPointerDown, true);
    window.addEventListener("contextmenu", onWinContextMenu, true);
    return () => {
      window.removeEventListener("pointerdown", onWinPointerDown, true);
      window.removeEventListener("contextmenu", onWinContextMenu, true);
    };
  }, [menu]);

  /* Cierra menú contextual al cambiar pan/zoom, tamaño de ventana, selección o
   * si la fila/columna objetivo desaparece. */
  useEffect(() => {
    setMenu(null);
    setMoveSub(null);
  }, [props.panX, props.panY, props.zoom, selectionId, tabId]);

  useEffect(() => {
    const onResize = () => {
      setMenu(null);
      setMoveSub(null);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const curTab = tb;
    if (!curTab) return;
    if (menu.kind === "row" && menu.filaId && !curTab.filas.some((f) => f.id === menu.filaId)) {
      setMenu(null);
      setMoveSub(null);
    }
    if (menu.kind === "col" && menu.colId && !curTab.columnas.some((c) => c.id === menu.colId)) {
      setMenu(null);
      setMoveSub(null);
    }
  }, [menu, tb]);

  /* Posición del menú (position: fixed en viewport) recortada a la ventana. */
  useLayoutEffect(() => {
    if (!menu || typeof window === "undefined") return;
    const el = menuRef.current;
    const mw = el ? el.offsetWidth : 264;
    const mh = el ? el.offsetHeight : 300;
    const vw = window.innerWidth || stageW || 1024;
    const vh = window.innerHeight || stageH || 768;
    const left = Math.max(8, Math.min(Math.max(8, vw - mw - 8), menu.x));
    const top = Math.max(8, Math.min(Math.max(8, vh - mh - 8), menu.y));
    setMenuPos((prev) => (Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5 ? prev : { left, top }));
  }, [menu, stageW, stageH, lang]);

  /* Posición del flyout «Mover a»: a la derecha del ancla (o a la izquierda si no cabe). */
  useLayoutEffect(() => {
    if (!moveSub || !menu || typeof window === "undefined") return;
    const el = subMenuRef.current;
    const sw = el ? el.offsetWidth : 180;
    const sh = el ? el.offsetHeight : 140;
    const vw = window.innerWidth || stageW || 1024;
    const vh = window.innerHeight || stageH || 768;
    let left = moveSub.right + 4;
    if (left + sw > vw - 8) left = Math.max(8, moveSub.left - sw - 4);
    let top = moveSub.top - 5;
    if (top + sh > vh - 8) top = Math.max(8, vh - sh - 8);
    top = Math.max(8, top);
    setSubPos((prev) => (Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5 ? prev : { left, top }));
  }, [moveSub, menu, stageW, stageH]);

  /* Foco dentro del menú antes de pintar (así Esc siempre parte dentro del overlay). */
  useLayoutEffect(() => {
    if (!menu) return;
    const el = menuRef.current;
    if (el && document.activeElement !== el && !el.contains(document.activeElement)) {
      try {
        el.focus({ preventScroll: true });
      } catch {
        // foco best-effort
      }
    }
  }, [menu]);

  /* Foco seguro (nunca body) al cerrar el menú. */
  const prevMenuOpenRef = useRef(false);
  const lastMenuFilaRef = useRef<string | null>(null);
  useEffect(() => {
    if (menu) {
      if (menu.kind === "row" && menu.filaId) lastMenuFilaRef.current = menu.filaId;
      prevMenuOpenRef.current = true;
      return;
    }
    if (!prevMenuOpenRef.current) return;
    prevMenuOpenRef.current = false;
    const restore = () => {
      const ae = document.activeElement;
      if (ae && ae !== document.body) return;
      const fid = lastMenuFilaRef.current;
      if (fid && fieldsRef.current.has(`rowText:${fid}`)) focusTarget(`rowText:${fid}`);
      else focusRootSafe();
    };
    if (typeof requestAnimationFrame === "function") {
      const raf = requestAnimationFrame(restore);
      return () => cancelAnimationFrame(raf);
    }
    restore();
  }, [menu, focusTarget, focusRootSafe]);

  if (!tb || !geom || !placements) return null;

  const canAddRow = tableroInlineCanAddRow(tb);
  const isRejilla = tableroEsRejilla(tb.tipo);
  const canAddCol = tableroInlineCanAddCol(tb);
  const canRemoveCol = tableroInlineCanRemoveCol(tb);
  const hasVeredicto = typeof tb.veredicto === "string" && tb.veredicto.trim().length > 0;
  const showAddVeredicto = (tb.tipo === "pros" || tb.tipo === "decision") && !hasVeredicto;
  const zoneOrder = tableroInlineZoneOrder(tb);

  const labelDrag = t("Arrastrar fila", "Drag row", "Arrastar linha", "Faire glisser la ligne", "Zeile ziehen");
  const labelOptions = t("Opciones", "Options", "Opções", "Options", "Optionen");
  const labelAdd = t("Añadir", "Add", "Adicionar", "Ajouter", "Hinzufügen");
  const labelAddAbove = t("Insertar arriba", "Insert above", "Inserir acima", "Insérer au-dessus", "Darüber einfügen");
  const labelAddBelow = t("Insertar abajo", "Insert below", "Inserir abaixo", "Insérer en dessous", "Darunter einfügen");
  const labelMoveUp = t("Subir", "Move up", "Subir", "Monter", "Nach oben");
  const labelMoveDown = t("Bajar", "Move down", "Descer", "Descendre", "Nach unten");
  const labelMoveTo = t("Mover a", "Move to", "Mover para", "Déplacer vers", "Verschieben nach");
  const labelAddCol = t("Añadir columna", "Add column", "Adicionar coluna", "Ajouter une colonne", "Spalte hinzufügen");
  const labelColLeft = t("Insertar columna a la izquierda", "Insert column to the left", "Inserir coluna à esquerda", "Insérer une colonne à gauche", "Spalte links einfügen");
  const labelColRight = t("Insertar columna a la derecha", "Insert column to the right", "Inserir coluna à direita", "Insérer une colonne à droite", "Spalte rechts einfügen");
  const labelColMoveLeft = t("Mover columna a la izquierda", "Move column left", "Mover coluna à esquerda", "Déplacer la colonne à gauche", "Spalte nach links");
  const labelColMoveRight = t("Mover columna a la derecha", "Move column right", "Mover coluna à direita", "Déplacer la colonne à droite", "Spalte nach rechts");
  const labelAddVeredicto = t("Añadir conclusión", "Add conclusion", "Adicionar conclusão", "Ajouter une conclusion", "Fazit hinzufügen");
  const labelRemoveRow = t("Quitar fila", "Remove row", "Remover linha", "Retirer la ligne", "Zeile entfernen");
  const labelRemoveCol = t("Quitar columna", "Remove column", "Remover coluna", "Retirer la colonne", "Spalte entfernen");
  const labelFicha = t("Abrir en Ficha", "Open in Ficha", "Abrir na Ficha", "Ouvrir dans la Fiche", "In der Ficha öffnen");
  const labelDone = t("Listo", "Done", "Feito", "Terminé", "Fertig");
  const labelLimitRow = t("Límite alcanzado: máximo 24 filas", "Limit reached: maximum 24 rows", "Limite atingido: máximo 24 linhas", "Limite atteinte : 24 lignes max", "Grenze erreicht: maximal 24 Zeilen");
  const labelLimitCol = t("Límite alcanzado: máximo 10 columnas", "Limit reached: maximum 10 columns", "Limite atingido: máximo 10 colunas", "Limite atteinte : 10 colonnes max", "Grenze erreicht: maximal 10 Spalten");

  const openMenuAt = (next: InlineMenuState) => {
    const vw = (typeof window !== "undefined" && window.innerWidth) || stageW || 1024;
    const vh = (typeof window !== "undefined" && window.innerHeight) || stageH || 768;
    setMenuPos({
      left: Math.max(8, Math.min(Math.max(8, vw - 272), next.x)),
      top: Math.max(8, Math.min(Math.max(8, vh - 320), next.y)),
    });
    setGrupoMenuFor(null);
    setMoveSub(null);
    setMenu(next);
    if (next.kind === "row" && next.filaId) setActiveFilaId(next.filaId);
    if (next.kind === "col" && next.colId) setActiveColId(next.colId);
  };

  const openMoveSubFrom = (el: HTMLElement | null) => {
    const nodeEl = el ?? moveTriggerRef.current;
    if (!nodeEl) return;
    const r = nodeEl.getBoundingClientRect();
    const vw = window.innerWidth || stageW || 1024;
    let left = r.right + 4;
    if (left + 190 > vw - 8) left = Math.max(8, r.left - 190 - 4);
    setSubPos({ left, top: Math.max(8, r.top - 5) });
    setMoveSub({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  };

  const zoneAtClientPoint = (clientX: number, clientY: number, fallbackZone?: string): string => {
    const root = rootRef.current;
    if (root) {
      const rr = root.getBoundingClientRect();
      return zoneAtLocalPoint(tb, clientX - rr.left, clientY - rr.top, placements.rowRects, placements.panelRects);
    }
    return fallbackZone && zoneOrder.includes(fallbackZone) ? fallbackZone : zoneOrder[0] ?? "rows";
  };

  /* Inserción por zona exacta: grupo/lado correctos, hueco exacto y commit no coalescido. */
  const doInsertInZoneAction = (zone: string, beforeFilaId: string | null) => {
    const ln = liveNode();
    if (!ln?.tablero || !tableroInlineCanAddRow(ln.tablero)) return;
    const tCur = ln.tablero;
    const next = tableroInlineInsertInZone(tCur, zoneRowInitFor(tCur, zone), beforeFilaId);
    if (next === tCur) return;
    const prevIds = new Set(tCur.filas.map((f) => f.id));
    const created = next.filas.find((f) => !prevIds.has(f.id));
    commitTablero(next, undefined);
    setMenu(null);
    setMoveSub(null);
    if (created) {
      setActiveFilaId(created.id);
      focusTargetSoon(`rowText:${created.id}`);
    } else {
      focusRootSafe();
    }
  };

  const doInsertAboveRow = (filaId: string) => {
    const zone = zoneOfRowId(tb, filaId) ?? zoneOrder[0] ?? "rows";
    doInsertInZoneAction(zone, filaId);
  };

  const doInsertBelowRow = (filaId: string) => {
    const zone = zoneOfRowId(tb, filaId) ?? zoneOrder[0] ?? "rows";
    const zIds = tableroInlineZoneFilaIds(tb, zone);
    const pos = zIds.indexOf(filaId);
    const nextInZone = pos >= 0 && pos + 1 < zIds.length ? zIds[pos + 1] : null;
    doInsertInZoneAction(zone, nextInZone);
  };

  const doMoveWithinZone = (filaId: string, delta: number) => {
    const ln = liveNode();
    if (!ln?.tablero) return;
    const next = tableroInlineMoveFilaWithinZone(ln.tablero, filaId, delta);
    if (next !== ln.tablero) commitTablero(next, undefined);
    setActiveFilaId(filaId);
    setMenu(null);
    setMoveSub(null);
    focusTargetSoon(`rowText:${filaId}`);
  };

  const doMoveToZone = (filaId: string, zone: string) => {
    const ln = liveNode();
    if (!ln?.tablero) return;
    const tCur = ln.tablero;
    const curZone = zoneOfRowId(tCur, filaId);
    setMenu(null);
    setMoveSub(null);
    setActiveFilaId(filaId);
    if (curZone !== zone) {
      const next = tableroInlineMoveFilaTo(tCur, filaId, zoneMoveTargetFor(tCur, zone), null);
      if (next !== tCur) commitTablero(next, undefined);
    }
    focusTargetSoon(`rowText:${filaId}`);
  };

  const doRemoveRowExplicit = (filaId: string) => {
    const ln = liveNode();
    if (!ln?.tablero || !tableroInlineCanRemoveRow(ln.tablero)) return;
    if (!ln.tablero.filas.some((f) => f.id === filaId)) return;
    const idx = ln.tablero.filas.findIndex((f) => f.id === filaId);
    const next = tableroInlineRemoveRow(ln.tablero, filaId);
    if (next !== ln.tablero) commitTablero(next, undefined);
    const nextFila = next.filas.length > 0 ? next.filas[Math.min(idx, next.filas.length - 1)].id : null;
    setActiveFilaId(nextFila);
    setMenu(null);
    setMoveSub(null);
    focusRootSafe();
  };

  const doAddColAppend = () => {
    const ln = liveNode();
    if (!ln?.tablero || !tableroInlineCanAddCol(ln.tablero)) return;
    const tCur = ln.tablero;
    const prevIds = new Set(tCur.columnas.map((c) => c.id));
    const next = tableroInlineAddCol(tCur, "");
    if (next !== tCur) commitTablero(next, undefined);
    const added = next.columnas.find((c) => !prevIds.has(c.id));
    setMenu(null);
    setMoveSub(null);
    if (added) {
      setActiveColId(added.id);
      focusTargetSoon(`colHeader:${added.id}`);
    } else {
      focusRootSafe();
    }
  };

  const doInsertColRelative = (colId: string, side: "left" | "right") => {
    const ln = liveNode();
    if (!ln?.tablero || !tableroInlineCanAddCol(ln.tablero)) return;
    const tCur = ln.tablero;
    const colIdx = tCur.columnas.findIndex((c) => c.id === colId);
    if (colIdx < 0) return;
    const prevIds = new Set(tCur.columnas.map((c) => c.id));
    const next = tableroInlineInsertColAt(tCur, side === "left" ? colIdx : colIdx + 1, "");
    if (next !== tCur) commitTablero(next, undefined);
    const added = next.columnas.find((c) => !prevIds.has(c.id));
    setMenu(null);
    setMoveSub(null);
    if (added) {
      setActiveColId(added.id);
      focusTargetSoon(`colHeader:${added.id}`);
    } else {
      focusRootSafe();
    }
  };

  const doMoveColStep = (colId: string, delta: number) => {
    const ln = liveNode();
    if (!ln?.tablero) return;
    const next = tableroInlineMoveColStep(ln.tablero, colId, delta);
    if (next !== ln.tablero) commitTablero(next, undefined);
    setActiveColId(colId);
    setMenu(null);
    setMoveSub(null);
    focusTargetSoon(`colHeader:${colId}`);
  };

  const doRemoveColExplicit = (colId: string) => {
    const ln = liveNode();
    if (!ln?.tablero || !tableroInlineCanRemoveCol(ln.tablero)) return;
    if (!ln.tablero.columnas.some((c) => c.id === colId)) return;
    const idx = ln.tablero.columnas.findIndex((c) => c.id === colId);
    const next = tableroInlineRemoveCol(ln.tablero, colId);
    if (next !== ln.tablero) commitTablero(next, undefined);
    const nextCol = next.columnas.length > 0 ? next.columnas[Math.min(idx, next.columnas.length - 1)].id : null;
    setActiveColId(nextCol);
    setMenu(null);
    setMoveSub(null);
    focusRootSafe();
  };

  const doAddVeredictoAction = () => {
    const ln = liveNode();
    if (!ln?.tablero) return;
    const tCur = ln.tablero;
    if ((tCur.tipo !== "pros" && tCur.tipo !== "decision") || (tCur.veredicto && tCur.veredicto.trim())) return;
    const starter = tableroLabel(TABLERO_UI_LABELS.verdict, lang);
    const next = tableroInlineApplyTargetValue(tCur, { kind: "veredicto" }, starter);
    commitTablero(next, undefined);
    setMenu(null);
    setMoveSub(null);
    focusTargetSoon("veredicto");
  };

  const handleOpenFichaAction = () => {
    setMenu(null);
    setMoveSub(null);
    onClose();
    const st = useApp.getState();
    st.select(node.id);
    openInspectorSection("tablero", "insp-tablero-section");
  };

  const handleDoneAction = () => {
    setMenu(null);
    setMoveSub(null);
    const ae = document.activeElement as HTMLElement | null;
    if (ae && typeof ae.blur === "function") ae.blur();
    onClose();
  };

  const handleChipClick = (tg: TableroInlineTarget, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setMenu(null);
    setMoveSub(null);
    const ln = liveNode();
    if (!ln?.tablero) return;
    if (tg.filaId) setActiveFilaId(tg.filaId);
    if (tg.colId) setActiveColId(tg.colId);
    if (tg.kind === "grupo") {
      if (tg.filaId) setGrupoMenuFor((prev) => (prev === tg.filaId ? null : tg.filaId ?? null));
      return;
    }
    setGrupoMenuFor(null);
    const next = tableroInlineCycleChip(ln.tablero, tg);
    commitTablero(next, tableroInlineChipCoalesceKey(tg.kind, tg.filaId, tg.colId));
    e.currentTarget.focus({ preventScroll: true });
  };

  const handleGrupoPick = (filaId: string, grupo: TableroFodaGrupo) => {
    const ln = liveNode();
    if (!ln?.tablero) return;
    const next = tableroInlineSetGrupo(ln.tablero, filaId, grupo);
    commitTablero(next, undefined);
    setActiveFilaId(filaId);
    setGrupoMenuFor(null);
    focusTarget(`grupo:${filaId}`);
  };

  const handleDragHandlePointerDown = (filaId: string, e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (dragSessionRef.current) return;
    setMenu(null);
    setMoveSub(null);
    setGrupoMenuFor(null);
    dragSessionRef.current = {
      pointerId: e.pointerId,
      filaId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      active: false,
      drop: null,
    };
  };

  const handleRootContextMenu = (e: ReactMouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const el = e.target instanceof Element ? e.target : null;
    const x = e.clientX;
    const y = e.clientY;

    const colAttr = el?.closest("[data-context-col-id]")?.getAttribute("data-context-col-id") || "";
    if (colAttr && tb.columnas.some((c) => c.id === colAttr)) {
      openMenuAt({ kind: "col", colId: colAttr, x, y });
      return;
    }
    const rowAttr = el?.closest("[data-context-fila-id]")?.getAttribute("data-context-fila-id") || "";
    if (rowAttr && tb.filas.some((f) => f.id === rowAttr)) {
      openMenuAt({ kind: "row", filaId: rowAttr, x, y });
      return;
    }

    const targetEl = el?.closest("[data-target-kind]");
    const targetKind = targetEl?.getAttribute("data-target-kind") || "";
    const targetColId = targetEl?.getAttribute("data-col-id") || "";
    const targetFilaId = targetEl?.getAttribute("data-fila-id") || "";

    if (targetKind === "colHeader" && targetColId && tb.columnas.some((c) => c.id === targetColId)) {
      openMenuAt({ kind: "col", colId: targetColId, x, y });
      return;
    }
    if (targetFilaId && tb.filas.some((f) => f.id === targetFilaId)) {
      openMenuAt({ kind: "row", filaId: targetFilaId, x, y });
      return;
    }
    const anyFila = el?.closest("[data-fila-id]")?.getAttribute("data-fila-id") || "";
    if (anyFila && tb.filas.some((f) => f.id === anyFila)) {
      openMenuAt({ kind: "row", filaId: anyFila, x, y });
      return;
    }

    const zoneAttr = el?.closest("[data-context-zone]")?.getAttribute("data-context-zone") || "";
    const zone = zoneAttr && zoneOrder.includes(zoneAttr) ? zoneAttr : zoneAtClientPoint(x, y);
    openMenuAt({ kind: "general", zone, x, y });
  };

  const handleMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      setMenu(null);
      setMoveSub(null);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const container = subMenuRef.current?.contains(document.activeElement) ? subMenuRef.current : menuRef.current;
      if (!container) return;
      const items = Array.from(container.querySelectorAll<HTMLButtonElement>("button.nmenu-item:not(:disabled)"));
      if (items.length === 0) return;
      const cur = items.indexOf(document.activeElement as HTMLButtonElement);
      const nextIdx = e.key === "ArrowDown" ? (cur + 1 + items.length) % items.length : (cur - 1 + items.length) % items.length;
      items[nextIdx]?.focus({ preventScroll: true });
    }
  };

  const handleRootKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    /* Aísla el teclado del overlay de los atajos globales de Stage y App. */
    e.stopPropagation();
    const isInput = e.target instanceof HTMLInputElement;
    const key = e.key;

    if ((e.ctrlKey || e.metaKey) && !e.altKey && key.toLowerCase() === "z") {
      if (isInput) {
        /* Dentro de un input Ctrl+Z es deshacer nativo del texto. */
        return;
      }
      e.preventDefault();
      const st = useApp.getState();
      if (e.shiftKey) st.redo();
      else st.undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && key.toLowerCase() === "y") {
      if (isInput) return;
      e.preventDefault();
      useApp.getState().redo();
      return;
    }

    if (key === "Escape") {
      e.preventDefault();
      if (menu) {
        setMenu(null);
        setMoveSub(null);
        return;
      }
      if (grupoMenuFor) {
        setGrupoMenuFor(null);
        return;
      }
      if (dragSessionRef.current || dragView) {
        cancelDragSession();
        return;
      }
      const el = e.target as HTMLElement | null;
      const curKey = el?.getAttribute("data-tablero-key") || focusedKeyRef.current || "";
      const inputEl = isInput ? (el as HTMLInputElement) : null;
      const tg = inputEl ? targets.find((x) => x.key === curKey) : undefined;
      const snap = focusSnapRef.current.get(curKey);
      const dirty = !!(inputEl && tg && snap !== undefined && inputEl.value !== snap);
      if (dirty && inputEl && tg) {
        revertTargetValue(tg, snap);
        setDraft(curKey, snap);
        try {
          inputEl.focus({ preventScroll: true });
        } catch {
          // foco ya en el input
        }
        return;
      }
      if (curKey) setDraft(curKey, undefined);
      const ae = document.activeElement as HTMLElement | null;
      if (ae && typeof ae.blur === "function") ae.blur();
      onClose();
      return;
    }

    if (key === "Tab") {
      e.preventDefault();
      const ae = document.activeElement as HTMLElement | null;
      const curKey = ae?.getAttribute("data-tablero-key") || focusedKeyRef.current || "";
      if (curKey) {
        /* Confirma (ya está en vivo en store) y suelta el borrador local. */
        setDraft(curKey, undefined);
        focusSnapRef.current.delete(curKey);
      }
      setGrupoMenuFor(null);
      setMenu(null);
      setMoveSub(null);
      const nextKey = tableroInlineNextTabKey(targets, curKey, e.shiftKey, false);
      focusTarget(nextKey);
      return;
    }

    if (key === "Enter" && isInput) {
      e.preventDefault();
      if (e.shiftKey || (e.nativeEvent && e.nativeEvent.isComposing)) return;
      const inputEl = e.target as HTMLInputElement;
      const curKey = inputEl.getAttribute("data-tablero-key") || focusedKeyRef.current || "";
      if (curKey) {
        setDraft(curKey, undefined);
        focusSnapRef.current.delete(curKey);
      }
      setGrupoMenuFor(null);
      const textOrder = tableroInlineTabOrder(targets, { textOnly: true });
      const idx = textOrder.findIndex((it) => it.key === curKey);
      if (idx < 0 || idx >= textOrder.length - 1) {
        const ae = document.activeElement as HTMLElement | null;
        if (ae && typeof ae.blur === "function") ae.blur();
        onClose();
        return;
      }
      focusTarget(textOrder[idx + 1].key);
      return;
    }

    if ((key === "Backspace" || key === "Delete") && !isInput) {
      /* Nunca borrar nodos con foco en botones del overlay. */
      e.preventDefault();
      return;
    }

    if (!isInput && (key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight")) {
      e.preventDefault();
    }
  };

  const rootStyle: CSSProperties = {
    width: Math.max(0, stageW),
    height: Math.max(0, stageH),
    ["--ti-accent" as string]: geom.accent,
  };

  const grupoAnchor = grupoMenuFor ? targets.find((it) => it.kind === "grupo" && it.filaId === grupoMenuFor) : undefined;
  let grupoMenuStyle: CSSProperties | null = null;
  if (grupoAnchor) {
    const gx = stageLeftPx + grupoAnchor.x * z;
    const gyBottom = stageTopPx + (grupoAnchor.y + grupoAnchor.h) * z;
    const estW = 184;
    const estH = 38;
    const left = Math.max(6, Math.min(Math.max(6, stageW - estW - 6), gx - 8));
    let top = gyBottom + 4;
    if (top + estH > stageH - 6) top = Math.max(6, stageTopPx + grupoAnchor.y * z - estH - 4);
    grupoMenuStyle = { left, top };
  }

  /* Zonas con inserción visible (activa, hover, foco, menú o arrastre). */
  const openZoneSet = new Set<string>();
  const addOpenZone = (zKey: string | null | undefined) => {
    if (zKey && zoneOrder.includes(zKey)) openZoneSet.add(zKey);
  };
  addOpenZone(activeFilaId ? zoneOfRowId(tb, activeFilaId) : null);
  addOpenZone(hoverFilaId ? zoneOfRowId(tb, hoverFilaId) : null);
  addOpenZone(hoverZone);
  const focusedTarget = focusedKey ? targets.find((it) => it.key === focusedKey) : undefined;
  if (focusedTarget?.filaId) addOpenZone(zoneOfRowId(tb, focusedTarget.filaId));
  if (menu) {
    if (menu.kind === "row" && menu.filaId) addOpenZone(zoneOfRowId(tb, menu.filaId));
    if (menu.kind === "general" && menu.zone) addOpenZone(menu.zone);
  }
  if (dragView) {
    addOpenZone(zoneOfRowId(tb, dragView.filaId));
    addOpenZone(dragView.drop?.zone);
  }

  /* Rectángulos de columna para anillos (unión de header y celdas de esa columna). */
  const colRects: Record<string, ScreenRect> = {};
  if (isRejilla) {
    for (const col of tb.columnas) {
      const rects = targets
        .filter((tg) => tg.colId === col.id)
        .map((tg) => ({ left: stageLeftPx + tg.x * z, top: stageTopPx + tg.y * z, width: tg.w * z, height: tg.h * z }));
      const u = unionRects(rects);
      if (u) colRects[col.id] = u;
    }
  }

  const renderFichaAndDoneItems = () => (
    <>
      <div className="nmenu-sep" />
      <button
        type="button"
        role="menuitem"
        className="nmenu-item"
        data-testid="tablero-inline-ctx-ficha"
        onClick={(e) => {
          e.stopPropagation();
          handleOpenFichaAction();
        }}
      >
        <span className="nmenu-item-label">{labelFicha}</span>
      </button>
      <button
        type="button"
        role="menuitem"
        className="nmenu-item"
        data-testid="tablero-inline-ctx-done"
        onClick={(e) => {
          e.stopPropagation();
          handleDoneAction();
        }}
      >
        <span className="nmenu-item-label">{labelDone}</span>
      </button>
    </>
  );

  const renderVeredictoItem = () =>
    showAddVeredicto ? (
      <button
        type="button"
        role="menuitem"
        className="nmenu-item"
        data-testid="tablero-inline-ctx-veredicto"
        onClick={(e) => {
          e.stopPropagation();
          doAddVeredictoAction();
        }}
      >
        <span className="nmenu-item-label">{labelAddVeredicto}</span>
      </button>
    ) : null;

  const renderContextMenuItems = () => {
    if (!menu) return null;
    if (menu.kind === "row") {
      const filaId = menu.filaId ?? "";
      const rowExists = tb.filas.some((f) => f.id === filaId);
      const zone = zoneOfRowId(tb, filaId) ?? zoneOrder[0] ?? "rows";
      const zoneIds = tableroInlineZoneFilaIds(tb, zone);
      const zPos = zoneIds.indexOf(filaId);
      const canRemoveThisRow = tableroInlineCanRemoveRow(tb) && rowExists;
      return (
        <>
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-above"
            disabled={!canAddRow || !rowExists}
            title={!canAddRow ? labelLimitRow : labelAddAbove}
            onClick={(e) => {
              e.stopPropagation();
              doInsertAboveRow(filaId);
            }}
          >
            <span className="nmenu-item-label">{labelAddAbove}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-below"
            disabled={!canAddRow || !rowExists}
            title={!canAddRow ? labelLimitRow : labelAddBelow}
            onClick={(e) => {
              e.stopPropagation();
              doInsertBelowRow(filaId);
            }}
          >
            <span className="nmenu-item-label">{labelAddBelow}</span>
          </button>
          <div className="nmenu-sep" />
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-up"
            disabled={!rowExists || zPos <= 0}
            onClick={(e) => {
              e.stopPropagation();
              doMoveWithinZone(filaId, -1);
            }}
          >
            <span className="nmenu-item-label">{labelMoveUp}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-down"
            disabled={!rowExists || zPos < 0 || zPos >= zoneIds.length - 1}
            onClick={(e) => {
              e.stopPropagation();
              doMoveWithinZone(filaId, 1);
            }}
          >
            <span className="nmenu-item-label">{labelMoveDown}</span>
          </button>
          {zoneOrder.length > 1 ? (
            <button
              ref={moveTriggerRef}
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={moveSub ? "true" : "false"}
              className={moveSub ? "nmenu-item is-open" : "nmenu-item"}
              data-testid="tablero-inline-ctx-move-to"
              disabled={!rowExists || zoneOrder.length <= 1}
              onMouseEnter={(e) => openMoveSubFrom(e.currentTarget)}
              onFocus={(e) => openMoveSubFrom(e.currentTarget)}
              onClick={(e) => {
                e.stopPropagation();
                openMoveSubFrom(e.currentTarget);
              }}
            >
              <span className="nmenu-item-label">{labelMoveTo}</span>
              <span className="nmenu-chev" aria-hidden="true">▸</span>
            </button>
          ) : null}
          {isRejilla ? (
            <>
              <div className="nmenu-sep" />
              <button
                type="button"
                role="menuitem"
                className="nmenu-item"
                data-testid="tablero-inline-ctx-col-add"
                disabled={!canAddCol}
                title={canAddCol ? labelAddCol : labelLimitCol}
                onClick={(e) => {
                  e.stopPropagation();
                  doAddColAppend();
                }}
              >
                <span className="nmenu-item-label">{labelAddCol}</span>
              </button>
            </>
          ) : null}
          {renderVeredictoItem()}
          <div className="nmenu-sep" />
          <button
            type="button"
            role="menuitem"
            className="nmenu-item is-danger"
            data-testid="tablero-inline-ctx-del"
            disabled={!canRemoveThisRow}
            onClick={(e) => {
              e.stopPropagation();
              doRemoveRowExplicit(filaId);
            }}
          >
            <span className="nmenu-item-label">{labelRemoveRow}</span>
          </button>
          {renderFichaAndDoneItems()}
        </>
      );
    }

    if (menu.kind === "col") {
      const colId = menu.colId ?? "";
      const colExists = tb.columnas.some((c) => c.id === colId);
      const colIdx = tb.columnas.findIndex((c) => c.id === colId);
      return (
        <>
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-col-add-left"
            disabled={!canAddCol || !colExists}
            title={canAddCol ? labelColLeft : labelLimitCol}
            onClick={(e) => {
              e.stopPropagation();
              doInsertColRelative(colId, "left");
            }}
          >
            <span className="nmenu-item-label">{labelColLeft}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-col-add-right"
            disabled={!canAddCol || !colExists}
            title={canAddCol ? labelColRight : labelLimitCol}
            onClick={(e) => {
              e.stopPropagation();
              doInsertColRelative(colId, "right");
            }}
          >
            <span className="nmenu-item-label">{labelColRight}</span>
          </button>
          <div className="nmenu-sep" />
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-col-move-left"
            disabled={!colExists || colIdx <= 0}
            onClick={(e) => {
              e.stopPropagation();
              doMoveColStep(colId, -1);
            }}
          >
            <span className="nmenu-item-label">{labelColMoveLeft}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-col-move-right"
            disabled={!colExists || colIdx < 0 || colIdx >= tb.columnas.length - 1}
            onClick={(e) => {
              e.stopPropagation();
              doMoveColStep(colId, 1);
            }}
          >
            <span className="nmenu-item-label">{labelColMoveRight}</span>
          </button>
          {renderVeredictoItem()}
          <div className="nmenu-sep" />
          <button
            type="button"
            role="menuitem"
            className="nmenu-item is-danger"
            data-testid="tablero-inline-ctx-col-del"
            disabled={!canRemoveCol || !colExists}
            onClick={(e) => {
              e.stopPropagation();
              doRemoveColExplicit(colId);
            }}
          >
            <span className="nmenu-item-label">{labelRemoveCol}</span>
          </button>
          {renderFichaAndDoneItems()}
        </>
      );
    }

    const genZone = menu.zone && zoneOrder.includes(menu.zone) ? menu.zone : zoneOrder[0] ?? "rows";
    return (
      <>
        <button
          type="button"
          role="menuitem"
          className="nmenu-item"
          data-testid="tablero-inline-ctx-add-row"
          disabled={!canAddRow}
          title={canAddRow ? labelAdd : labelLimitRow}
          onClick={(e) => {
            e.stopPropagation();
            doInsertInZoneAction(genZone, null);
          }}
        >
          <span className="nmenu-item-label">{`+ ${labelAdd}`}</span>
        </button>
        {isRejilla ? (
          <button
            type="button"
            role="menuitem"
            className="nmenu-item"
            data-testid="tablero-inline-ctx-col-add"
            disabled={!canAddCol}
            title={canAddCol ? labelAddCol : labelLimitCol}
            onClick={(e) => {
              e.stopPropagation();
              doAddColAppend();
            }}
          >
            <span className="nmenu-item-label">{labelAddCol}</span>
          </button>
        ) : null}
        {renderVeredictoItem()}
        {renderFichaAndDoneItems()}
      </>
    );
  };

  const dragRow = dragView ? tb.filas.find((f) => f.id === dragView.filaId) : undefined;
  const dragPreviewText = dragRow ? (dragRow.texto.trim() || labelDrag).slice(0, 60) : "";

  return (
    <div
      ref={rootRef}
      className="tablero-inline-root"
      data-testid="tablero-inline-editor"
      data-node-id={node.id}
      data-tablero-tipo={tb.tipo}
      tabIndex={-1}
      style={rootStyle}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={handleRootContextMenu}
      onKeyDown={handleRootKeyDown}
    >
      {placements.surfaceRect ? (
        <div
          className="tablero-inline-surface"
          data-testid="tablero-inline-surface"
          aria-hidden="true"
          style={{
            position: "absolute",
            left: placements.surfaceRect.left,
            top: placements.surfaceRect.top,
            width: placements.surfaceRect.width,
            height: placements.surfaceRect.height,
            pointerEvents: "auto",
            zIndex: 1,
          }}
          onPointerDown={(e) => e.stopPropagation()}
        />
      ) : null}

      {targets.map((tg) => {
        const left = stageLeftPx + tg.x * z;
        const top = stageTopPx + tg.y * z;
        const width = tg.w * z;
        const height = tg.h * z;
        const testId = tableroInlineTargetTestId(tg);

        if (isTableroInlineChipKind(tg.kind)) {
          const chipVal = tableroInlineChipValue(tb, tg);
          const chipHint =
            tg.kind === "cellMark"
              ? t("Clic para cambiar la marca", "Click to cycle mark", "Clique para mudar a marca", "Cliquer pour changer la marque", "Klick zum Wechseln der Marke")
              : tg.kind === "estado"
                ? t("Clic para cambiar el estado", "Click to cycle status", "Clique para mudar o estado", "Cliquer pour changer l'état", "Klick zum Wechseln des Status")
                : tg.kind === "lado"
                  ? t("Clic para pasar a pro / contra", "Click to switch pro / contra", "Clique para alternar pró / contra", "Cliquer pour basculer pour / contre", "Klick für Pro / Contra")
                  : t("Clic para elegir grupo F / D / O / A", "Click to choose F / D / O / A group", "Clique para escolher grupo F / D / O / A", "Cliquer pour choisir le groupe F / D / O / A", "Klick zum Wählen der Gruppe S / S / C / B");
          return (
            <button
              key={tg.key}
              ref={(el) => {
                if (el) fieldsRef.current.set(tg.key, el);
                else fieldsRef.current.delete(tg.key);
              }}
              type="button"
              className="tablero-inline-chip"
              data-testid={testId}
              data-tablero-key={tg.key}
              data-kind={tg.kind}
              data-target-kind={tg.kind}
              data-fila-id={tg.filaId ?? ""}
              data-col-id={tg.colId ?? ""}
              data-value={chipVal}
              title={chipHint}
              aria-label={chipHint}
              style={{
                left,
                top,
                width,
                height,
                background: "transparent",
              }}
              onPointerEnter={() => {
                if (tg.filaId) {
                  setActiveFilaId(tg.filaId);
                  setHoverFilaId(tg.filaId);
                }
                if (tg.colId) setHoverColId(tg.colId);
                if (tg.kind === "colHeader" && tg.colId) setActiveColId(tg.colId);
              }}
              onPointerLeave={() => {
                if (tg.filaId) setHoverFilaId((prev) => (prev === tg.filaId ? null : prev));
                if (tg.colId) setHoverColId((prev) => (prev === tg.colId ? null : prev));
              }}
              onFocus={() => {
                focusedKeyRef.current = tg.key;
                setFocusedKey(tg.key);
                if (tg.filaId) setActiveFilaId(tg.filaId);
                if (tg.colId) setActiveColId(tg.colId);
              }}
              onBlur={() => {
                if (focusedKeyRef.current === tg.key) {
                  focusedKeyRef.current = "";
                  setFocusedKey("");
                }
              }}
              onClick={(e) => handleChipClick(tg, e)}
            />
          );
        }

        const fallback = fallbackFor(tg);
        const value = tableroDraftValue(drafts, tg.key, fallback);
        const isFocused = focusedKey === tg.key;
        /* En pantalla táctil el borde transparente amplía el área tocable del
         * input (border-box), pero `backgroundClip: padding-box` y el `left/top`
         * compensado mantienen fondo y texto exactamente sobre el glifo pintado. */
        const pitchPx = textPitchPx.get(tg.key) ?? Infinity;
        const halo = narrowTouch
          ? Math.max(0, Math.min(8, (pitchPx - height - 2) / 2))
          : 0;
        let hL = halo;
        let hR = halo;
        let hT = halo;
        let hB = halo;
        if (narrowTouch && halo > 0) {
          const r0 = left + width;
          const b0 = top + height;
          for (const cr of chipScreenRects) {
            const vOverlap = cr.bottom > top - hT && cr.top < b0 + hB;
            const hOverlap = cr.right > left - hL && cr.left < r0 + hR;
            if (vOverlap && cr.right <= left && cr.right > left - hL) hL = Math.max(0, left - cr.right);
            if (vOverlap && cr.left >= r0 && cr.left < r0 + hR) hR = Math.max(0, cr.left - r0);
            if (hOverlap && cr.bottom <= top && cr.bottom > top - hT) hT = Math.max(0, top - cr.bottom);
            if (hOverlap && cr.top >= b0 && cr.top < b0 + hB) hB = Math.max(0, cr.top - b0);
          }
        }
        const inputStyle: CSSProperties = {
          left: left - hL,
          top: top - hT,
          width: width + hL + hR,
          height: height + hT + hB,
          borderWidth: narrowTouch ? `${hT}px ${hR}px ${hB}px ${hL}px` : "1px",
          borderStyle: "solid",
          borderColor: "transparent",
          padding: narrowTouch ? "0" : "0 2px",
          backgroundClip: narrowTouch ? "padding-box" : undefined,
          backgroundColor: tg.bgColor,
          color: tg.color,
          caretColor: tg.color,
          fontFamily: FONT_STACK,
          fontSize: narrowTouch ? Math.max(11, tg.fontSize * z) : Math.max(5, tg.fontSize * z),
          fontWeight: tg.fontWeight,
          fontStyle: tg.fontStyle,
          lineHeight: "normal",
          textAlign: tg.align,
          borderRadius: Math.max(2, Math.min(6, 4 * z)),
        };
        return (
          <input
            key={tg.key}
            ref={(el) => {
              if (el) fieldsRef.current.set(tg.key, el);
              else fieldsRef.current.delete(tg.key);
            }}
            type="text"
            className="tablero-inline-input"
            data-testid={testId}
            data-tablero-key={tg.key}
            data-kind={tg.kind}
            data-target-kind={tg.kind}
            data-fila-id={tg.filaId ?? ""}
            data-col-id={tg.colId ?? ""}
            data-value={fallback}
            data-focused={isFocused ? "true" : "false"}
            data-bg-color={tg.bgColor}
            maxLength={tableroInlineMaxLength(tg.kind)}
            spellCheck={false}
            autoComplete="off"
            aria-label={testId}
            style={inputStyle}
            value={value}
            onPointerEnter={() => {
              if (tg.filaId) setHoverFilaId(tg.filaId);
              if (tg.colId) setHoverColId(tg.colId);
              if (tg.filaId) setActiveFilaId(tg.filaId);
              if (tg.kind === "colHeader" && tg.colId) setActiveColId(tg.colId);
            }}
            onPointerLeave={() => {
              if (tg.filaId) setHoverFilaId((prev) => (prev === tg.filaId ? null : prev));
              if (tg.colId) setHoverColId((prev) => (prev === tg.colId ? null : prev));
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
            onFocus={(e) => {
              focusedKeyRef.current = tg.key;
              setFocusedKey(tg.key);
              ensureTargetVisible(tg);
              focusSnapRef.current.set(tg.key, e.currentTarget.value);
              if (draftsRef.current[tg.key] === undefined) setDraft(tg.key, e.currentTarget.value);
              if (tg.filaId) setActiveFilaId(tg.filaId);
              if (tg.colId) setActiveColId(tg.colId);
            }}
            onBlur={() => {
              setDraft(tg.key, undefined);
              focusSnapRef.current.delete(tg.key);
              if (focusedKeyRef.current === tg.key) {
                focusedKeyRef.current = "";
                setFocusedKey("");
              }
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(tg.key, raw);
              commitTextValue(tg, raw);
            }}
          />
        );
      })}

      {/* Anillos de fila y columna por encima de los inputs (pointer-events: none). */}
      {tb.filas.map((f) => {
        const r = placements.rowRects[f.id];
        if (!isScreenRect(r)) return null;
        const isActive = f.id === activeFilaId || (menu?.kind === "row" && menu.filaId === f.id);
        const isHover = f.id === hoverFilaId || (dragView !== null && dragView.filaId === f.id);
        return (
          <div
            key={`ring-${f.id}`}
            className="tablero-inline-row-ring"
            data-testid={`tablero-inline-row-ring-${f.id}`}
            data-fila-id={f.id}
            data-active={isActive ? "1" : "0"}
            data-hover={isHover ? "1" : "0"}
            style={{
              position: "absolute",
              left: r.left,
              top: r.top,
              width: r.width,
              height: r.height,
              pointerEvents: "none",
              zIndex: 20,
            }}
          />
        );
      })}
      {isRejilla
        ? tb.columnas.map((col) => {
            const r = colRects[col.id];
            if (!isScreenRect(r)) return null;
            const isActive = (menu?.kind === "col" && menu.colId === col.id) || (col.id === activeColId && focusedTarget?.colId === col.id);
            const isHover = hoverColId === col.id;
            return (
              <div
                key={`colring-${col.id}`}
                className="tablero-inline-col-ring"
                data-testid={`tablero-inline-col-ring-${col.id}`}
                data-col-id={col.id}
                data-active={isActive ? "1" : "0"}
                data-hover={isHover ? "1" : "0"}
                style={{
                  position: "absolute",
                  left: r.left,
                  top: r.top,
                  width: r.width,
                  height: r.height,
                  pointerEvents: "none",
                  zIndex: 20,
                }}
              />
            );
          })
        : null}

      {/* Líneas de inserción por hueco exacto (respetan grupo/lado aunque se intercalen). */}
      {placements.gaps.map((g) => {
        const isOpen = openZoneSet.has(g.zone);
        const zIds = tableroInlineZoneFilaIds(tb, g.zone);
        const zLabel = zoneLabelText(tb, g.zone, lang);
        const addText = zLabel ? `${labelAdd} ${zLabel}` : labelAdd;
        return (
          <div
            key={g.key}
            className={"tablero-inline-gap" + (isOpen ? " is-open" : "")}
            data-testid={`tablero-inline-gap-${g.zone}-${g.beforeFilaId ?? "end"}`}
            data-zone={g.zone}
            data-before-fila-id={g.beforeFilaId ?? ""}
            style={{
              position: "absolute",
              left: g.strip.left,
              top: g.strip.top,
              width: g.strip.width,
              height: g.strip.height,
              pointerEvents: "none",
            }}
          >
            <span className="tablero-inline-gap-line" aria-hidden="true" style={{ pointerEvents: "none" }} />
            <button
              type="button"
              className="tablero-inline-gap-add"
              data-testid={`tablero-inline-gap-add-${g.zone}-${g.beforeFilaId ?? "end"}`}
              data-zone={g.zone}
              data-before-fila-id={g.beforeFilaId ?? ""}
              disabled={!canAddRow}
              aria-label={`+ ${addText}`}
              title={canAddRow ? `+ ${addText}` : labelLimitRow}
              style={{
                position: "absolute",
                left: g.btnPos.left - g.strip.left,
                top: g.btnPos.top - g.strip.top,
                width: g.btnPos.width,
                height: g.btnPos.height,
                pointerEvents: "auto",
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerEnter={() => {
                setHoverZone(g.zone);
                const lastId = zIds.length > 0 ? zIds[zIds.length - 1] : null;
                setHoverFilaId(g.beforeFilaId ?? lastId);
              }}
              onPointerLeave={() => {
                setHoverZone((prev) => (prev === g.zone ? null : prev));
              }}
              onFocus={() => setHoverZone(g.zone)}
              onBlur={() => setHoverZone((prev) => (prev === g.zone ? null : prev))}
              onClick={(e) => {
                e.stopPropagation();
                doInsertInZoneAction(g.zone, g.beforeFilaId);
              }}
            >
              +
            </button>
          </div>
        );
      })}

      {/* Asas de arrastre dedicadas (no interfieren con la selección de texto). */}
      {tb.filas.map((f) => {
        const hp = placements.handlePos[f.id];
        if (!isScreenRect(hp)) return null;
        return (
          <button
            key={`drag-${f.id}`}
            type="button"
            className="tablero-inline-drag-handle"
            data-testid={`tablero-inline-drag-${f.id}`}
            data-fila-id={f.id}
            data-context-fila-id={f.id}
            aria-label={labelDrag}
            title={labelDrag}
            style={{
              position: "absolute",
              left: hp.left,
              top: hp.top,
              width: hp.width,
              height: hp.height,
              touchAction: "none",
            }}
            onPointerDown={(e) => handleDragHandlePointerDown(f.id, e)}
            onPointerEnter={() => setHoverFilaId(f.id)}
            onPointerLeave={() => setHoverFilaId((prev) => (prev === f.id ? null : prev))}
            onClick={(e) => e.stopPropagation()}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <circle cx="5" cy="3.5" r="1.35" fill="currentColor" />
              <circle cx="11" cy="3.5" r="1.35" fill="currentColor" />
              <circle cx="5" cy="8" r="1.35" fill="currentColor" />
              <circle cx="11" cy="8" r="1.35" fill="currentColor" />
              <circle cx="5" cy="12.5" r="1.35" fill="currentColor" />
              <circle cx="11" cy="12.5" r="1.35" fill="currentColor" />
            </svg>
          </button>
        );
      })}

      {/* Botones ⋯ de fila (abren el menú de esa fila explícita). */}
      {tb.filas.map((f) => {
        const mp = placements.rowMenuPos[f.id];
        if (!isScreenRect(mp)) return null;
        return (
          <button
            key={`rowmenu-${f.id}`}
            type="button"
            className="tablero-inline-row-menu-btn"
            data-testid={`tablero-inline-row-menu-${f.id}`}
            data-fila-id={f.id}
            data-context-fila-id={f.id}
            aria-label={labelOptions}
            title={labelOptions}
            style={{ position: "absolute", left: mp.left, top: mp.top, width: mp.width, height: mp.height }}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerEnter={() => setHoverFilaId(f.id)}
            onPointerLeave={() => setHoverFilaId((prev) => (prev === f.id ? null : prev))}
            onClick={(e) => {
              e.stopPropagation();
              const r = e.currentTarget.getBoundingClientRect();
              openMenuAt({ kind: "row", filaId: f.id, x: r.left, y: r.bottom + 4 });
            }}
          >
            ⋯
          </button>
        );
      })}

      {/* Botones ⋯ de columna (rejillas). */}
      {isRejilla
        ? tb.columnas.map((col) => {
            const cp = placements.colMenuPos[col.id];
            if (!isScreenRect(cp)) return null;
            return (
              <button
                key={`colmenu-${col.id}`}
                type="button"
                className="tablero-inline-col-menu-btn"
                data-testid={`tablero-inline-col-menu-${col.id}`}
                data-col-id={col.id}
                data-context-col-id={col.id}
                aria-label={labelOptions}
                title={labelOptions}
                style={{ position: "absolute", left: cp.left, top: cp.top, width: cp.width, height: cp.height }}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerEnter={() => setHoverColId(col.id)}
                onPointerLeave={() => setHoverColId((prev) => (prev === col.id ? null : prev))}
                onClick={(e) => {
                  e.stopPropagation();
                  const r = e.currentTarget.getBoundingClientRect();
                  openMenuAt({ kind: "col", colId: col.id, x: r.left, y: r.bottom + 4 });
                }}
              >
                ⋯
              </button>
            );
          })
        : null}

      {/* Botones «+ Añadir» por zona: presentes aunque la zona esté vacía o el tablero sin filas. */}
      {zoneOrder.map((zone) => {
        const pos = placements.zoneAddPos[zone];
        if (!isScreenRect(pos)) return null;
        const zLabel = zoneLabelText(tb, zone, lang);
        const btnText = zLabel ? `+ ${labelAdd} ${zLabel}` : `+ ${labelAdd}`;
        return (
          <button
            key={`zoneadd-${zone}`}
            type="button"
            className="tablero-inline-zone-add"
            data-testid={`tablero-inline-zone-add-${zone}`}
            data-zone={zone}
            disabled={!canAddRow}
            title={canAddRow ? btnText : labelLimitRow}
            aria-label={btnText}
            style={{ position: "absolute", left: pos.left, top: pos.top, width: pos.width, height: pos.height }}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerEnter={() => setHoverZone(zone)}
            onPointerLeave={() => setHoverZone((prev) => (prev === zone ? null : prev))}
            onFocus={() => setHoverZone(zone)}
            onBlur={() => setHoverZone((prev) => (prev === zone ? null : prev))}
            onClick={(e) => {
              e.stopPropagation();
              doInsertInZoneAction(zone, null);
            }}
          >
            {btnText}
          </button>
        );
      })}

      {/* Indicadores de arrastre activo (fantasma, línea destino y realce de zona). */}
      {dragView && dragView.drop ? (
        <>
          <div
            className="tablero-inline-zone-drop-target"
            data-zone={dragView.drop.zone}
            data-testid="tablero-inline-zone-drop-target"
            style={{
              position: "absolute",
              left: dragView.drop.highlight.left,
              top: dragView.drop.highlight.top,
              width: dragView.drop.highlight.width,
              height: dragView.drop.highlight.height,
              pointerEvents: "none",
            }}
          />
          <div
            className="tablero-inline-drop-line"
            data-testid="tablero-inline-drop-line"
            data-zone={dragView.drop.zone}
            data-before-fila-id={dragView.drop.beforeFilaId ?? ""}
            style={{
              position: "absolute",
              left: dragView.drop.line.left,
              top: dragView.drop.line.top - 1.5,
              width: dragView.drop.line.width,
              height: 3,
              pointerEvents: "none",
            }}
          />
          <div
            className="tablero-inline-drag-ghost"
            data-testid="tablero-inline-drag-ghost"
            style={{
              position: "absolute",
              left: dragView.x + 12,
              top: dragView.y + 12,
              pointerEvents: "none",
            }}
          >
            {dragPreviewText}
          </div>
        </>
      ) : null}

      {grupoMenuFor && grupoMenuStyle ? (
        <div
          className="tablero-inline-grupo-menu"
          data-testid="tablero-inline-grupo-menu"
          data-fila-id={grupoMenuFor}
          style={grupoMenuStyle}
          role="menu"
          aria-label={t("Grupo FODA", "SWOT group", "Grupo SWOT", "Groupe FFOM", "SWOT-Gruppe")}
          onPointerDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {(["f", "d", "o", "a"] as const).map((g) => (
            <button
              key={g}
              type="button"
              className="tablero-inline-grupo-opt"
              data-testid={`tablero-inline-grupo-opt-${g}`}
              aria-pressed={tb.filas.find((f) => f.id === grupoMenuFor)?.grupo === g ? "true" : "false"}
              onClick={(e) => {
                e.stopPropagation();
                handleGrupoPick(grupoMenuFor, g);
              }}
            >
              {g.toUpperCase()}
            </button>
          ))}
        </div>
      ) : null}

      {menu ? (
        <div
          ref={menuRef}
          className="ctx-menu nmenu tablero-inline-ctx-menu"
          data-testid="tablero-inline-ctx-menu"
          data-menu-kind={menu.kind}
          data-fila-id={menu.kind === "row" ? menu.filaId ?? "" : undefined}
          data-col-id={menu.kind === "col" ? menu.colId ?? "" : undefined}
          role="menu"
          tabIndex={-1}
          style={{ position: "fixed", left: menuPos.left, top: menuPos.top, zIndex: 60 }}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onKeyDown={handleMenuKeyDown}
        >
          {renderContextMenuItems()}
        </div>
      ) : null}

      {menu && moveSub && menu.kind === "row" && zoneOrder.length > 1 ? (
        <div
          ref={subMenuRef}
          className="ctx-menu nmenu nmenu-sub tablero-inline-ctx-sub"
          data-testid="tablero-inline-ctx-move-sub"
          role="menu"
          aria-label={labelMoveTo}
          tabIndex={-1}
          style={{ position: "fixed", left: subPos.left, top: subPos.top, zIndex: 61 }}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onKeyDown={handleMenuKeyDown}
        >
          {zoneOrder.map((g) => {
            const menuFilaId = menu.filaId ?? "";
            const curZone = zoneOfRowId(tb, menuFilaId) ?? zoneOrder[0];
            const isCurrent = curZone === g;
            return (
              <button
                key={g}
                type="button"
                role="menuitem"
                className={isCurrent ? "nmenu-item is-current" : "nmenu-item"}
                data-testid={`tablero-inline-ctx-move-opt-${g}`}
                data-zone={g}
                aria-current={isCurrent ? "true" : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  doMoveToZone(menuFilaId, g);
                }}
              >
                <span className="nmenu-item-label">{zoneLabelText(tb, g, lang)}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default TableroInlineEditor;
