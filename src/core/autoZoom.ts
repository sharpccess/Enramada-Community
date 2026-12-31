/**
 * Tropikal Enramada — Auto-zoom (lógica pura de cámara).
 *
 * Calcula a dónde debe volar la cámara al seleccionar un nodo, una
 * multiselección o un grupo (caja que los envuelve con margen), o al volver a
 * la vista general. No toca nodos ni documento: solo `{ zoom, panX, panY }`.
 */
import {
  enramadaNodeBox,
  hiddenNodeIds,
  nodeById,
  rootOf,
  visibleNodes,
  type EnramadaMap,
} from "./model";

export interface AutoZoomBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AutoZoomView {
  zoom: number;
  panX: number;
  panY: number;
}

export const AUTO_ZOOM_MIN = 0.22;
export const AUTO_ZOOM_MAX = 2.6;
/** Tope de acercamiento al encuadrar un nodo o un conjunto. */
export const AUTO_ZOOM_NODE_MAX = 2.35;
export const AUTO_ZOOM_SET_MAX = 1.9;
/** Suelo técnico del fit de visor: «completo primero», aunque el mapa sea enorme. */
export const VIEWER_FIT_MIN_ZOOM = 0.001;
/** Ancho máximo de escenario (px) donde el fit completo cede ante la legibilidad. */
export const VIEWER_MOBILE_MAX_WIDTH = 640;
/** Zoom mínimo legible en teléfono (base de texto 15.5 → ~12.4 px). */
export const VIEWER_MOBILE_LEGIBLE_ZOOM = 0.8;

export interface AutoZoomInsets {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface ViewerFitOptions {
  /** Margen mínimo en px entre el bounding box y el área segura / bordes. */
  margin?: number;
  /** Cromo que tapa el viewport (barra superior, pie, controles), en px. */
  insets?: AutoZoomInsets;
  maxZoom?: number;
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Caja de mundo que envuelve los nodos visibles indicados (null si ninguno). */
export function autoZoomSelectionBox(map: EnramadaMap, ids: readonly string[]): AutoZoomBox | null {
  if (!map || !Array.isArray(map.nodes) || !Array.isArray(ids)) return null;
  const hidden = hiddenNodeIds(map);
  const root = rootOf(map);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let found = 0;
  for (const id of ids) {
    const n = nodeById(map, id);
    if (!n || hidden.has(n.id)) continue;
    const b = enramadaNodeBox(n, n === root);
    if (![b.x, b.y, b.w, b.h].every(Number.isFinite)) continue;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
    found++;
  }
  if (found === 0 || !Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
}

/**
 * Encuadre de una caja en el escenario: `kind` "node" (un elemento, más
 * apretado) o "set" (conjunto: margen algo mayor y tope de zoom más bajo).
 * Devuelve null si el escenario aún no está medido.
 */
export function autoZoomFitBox(
  box: AutoZoomBox | null | undefined,
  stageW: number,
  stageH: number,
  kind: "node" | "set" = "node",
): AutoZoomView | null {
  if (!box || !Number.isFinite(stageW) || !Number.isFinite(stageH) || stageW < 80 || stageH < 80) return null;
  if (![box.x, box.y, box.w, box.h].every(Number.isFinite) || box.w < 1 || box.h < 1) return null;
  const fillX = kind === "set" ? 0.82 : 0.72;
  const fillY = kind === "set" ? 0.78 : 0.72;
  const cap = kind === "set" ? AUTO_ZOOM_SET_MAX : AUTO_ZOOM_NODE_MAX;
  const zoom = clamp(Math.min((stageW * fillX) / box.w, (stageH * fillY) / box.h), AUTO_ZOOM_MIN, Math.min(AUTO_ZOOM_MAX, cap));
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return {
    zoom: Math.round(zoom * 1000) / 1000,
    panX: Math.round(-cx * zoom * 100) / 100,
    panY: Math.round(-cy * zoom * 100) / 100,
  };
}

/**
 * Vista general del mapa (mismo encuadre que «Centrar»): envuelve los nodos
 * visibles con margen y reserva algo de aire abajo para el HUD.
 */
export function autoZoomFitAll(map: EnramadaMap, stageW: number, stageH: number): AutoZoomView | null {
  if (!map || !Array.isArray(map.nodes) || !Number.isFinite(stageW) || !Number.isFinite(stageH) || stageW < 80 || stageH < 80) {
    return null;
  }
  const hidden = hiddenNodeIds(map);
  const root = rootOf(map);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of map.nodes) {
    if (hidden.has(n.id)) continue;
    const b = enramadaNodeBox(n, n === root);
    if (![b.x, b.y, b.w, b.h].every(Number.isFinite)) continue;
    minX = Math.min(minX, b.x);
    maxX = Math.max(maxX, b.x + b.w);
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.h);
  }
  const pad = 44;
  const availW = Math.max(160, stageW - pad * 2);
  const availH = Math.max(160, stageH - pad * 2 - 70);
  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    return { zoom: 1, panX: 0, panY: 0 };
  }
  const bw = Math.max(120, maxX - minX);
  const bh = Math.max(100, maxY - minY);
  const zoom = clamp(Math.min(availW / bw, availH / bh, 1.15), AUTO_ZOOM_MIN, AUTO_ZOOM_MAX);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    zoom: Math.round(zoom * 1000) / 1000,
    panX: Math.round(-cx * zoom * 100) / 100,
    panY: Math.round((-cy * zoom - 16) * 100) / 100,
  };
}

/**
 * Encuadre legible para teléfono: raíz + el mayor subconjunto de su primer
 * anillo que quepa a zoom legible (nunca por debajo de
 * `VIEWER_MOBILE_LEGIBLE_ZOOM`). Devuelve null si no hay geometría válida.
 */
function autoZoomMobileLegible(
  map: EnramadaMap,
  stageW: number,
  stageH: number,
  area: { left: number; right: number; top: number; bottom: number; safeW: number; safeH: number },
  maxZoom: number,
): AutoZoomView | null {
  const vis = visibleNodes(map);
  if (!vis.length) return null;
  const root = rootOf(map) ?? vis[0];
  const rootBox = enramadaNodeBox(root, rootOf(map) === root);
  if (![rootBox.x, rootBox.y, rootBox.w, rootBox.h].every(Number.isFinite)) return null;
  const kids = vis
    .filter((n) => n.id !== root.id && n.parentId === root.id)
    .map((n) => {
      const b = enramadaNodeBox(n, false);
      const dx = (n.x ?? 0) - (root.x ?? 0);
      const dy = (n.y ?? 0) - (root.y ?? 0);
      return { b, d: Math.hypot(dx, dy), id: n.id };
    })
    .filter((k) => [k.b.x, k.b.y, k.b.w, k.b.h].every(Number.isFinite))
    .sort((a, b) => a.d - b.d || a.id.localeCompare(b.id));
  const union = (a: AutoZoomBox, b: AutoZoomBox): AutoZoomBox => {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const x2 = Math.max(a.x + a.w, b.x + b.w);
    const y2 = Math.max(a.y + a.h, b.y + b.h);
    return { x, y, w: x2 - x, h: y2 - y };
  };
  const fitOf = (box: AutoZoomBox): number => Math.min(area.safeW / Math.max(1, box.w), area.safeH / Math.max(1, box.h));
  let group: AutoZoomBox = { x: rootBox.x, y: rootBox.y, w: rootBox.w, h: rootBox.h };
  for (const kid of kids) {
    const trial = union(group, kid.b);
    if (fitOf(trial) >= VIEWER_MOBILE_LEGIBLE_ZOOM - 1e-6) group = trial;
  }
  const targetRaw = Math.min(fitOf(group), maxZoom);
  const floor = Math.min(VIEWER_MOBILE_LEGIBLE_ZOOM, maxZoom);
  const zoom = Math.max(floor, Math.floor(targetRaw * 1000) / 1000);
  const safeCx = area.left + area.safeW / 2;
  const safeCy = area.top + area.safeH / 2;
  const cx = group.x + group.w / 2;
  const cy = group.y + group.h / 2;
  return {
    zoom,
    panX: Math.round((safeCx - stageW / 2 - cx * zoom) * 100) / 100,
    panY: Math.round((safeCy - stageH / 2 - cy * zoom) * 100) / 100,
  };
}

/**
 * Encuadre inicial del visor: mete el 100 % del bounding box visible dentro del
 * área segura (viewport menos barra superior y pie/controles medidos), con
 * `margin` px de aire por cada lado. No aplica el mínimo 0.22 de Auto-zoom:
 * «completo primero» — si el mapa es muy alto, nace pequeño pero nunca cortado.
 *
 * En teléfono (ancho ≤ `VIEWER_MOBILE_MAX_WIDTH`) la legibilidad manda: si el
 * encuadre completo deja el texto por debajo del zoom legible, se abre centrado
 * en la raíz y su primer anillo (o lo más cercano que quepa legible), con
 * paneo libre. En escritorio no cambia nada.
 */
export function autoZoomFitSafe(
  map: EnramadaMap,
  stageW: number,
  stageH: number,
  opts: ViewerFitOptions = {},
): AutoZoomView | null {
  if (!map || !Array.isArray(map.nodes) || !Number.isFinite(stageW) || !Number.isFinite(stageH) || stageW < 80 || stageH < 80) {
    return null;
  }
  const cleanInset = (v: number | undefined): number => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0);
  const margin = typeof opts.margin === "number" && Number.isFinite(opts.margin) ? Math.max(0, opts.margin) : 24;
  const insets = opts.insets ?? {};
  const left = cleanInset(insets.left) + margin;
  const right = cleanInset(insets.right) + margin;
  const top = cleanInset(insets.top) + margin;
  const bottom = cleanInset(insets.bottom) + margin;
  const safeW = stageW - left - right;
  const safeH = stageH - top - bottom;
  if (safeW < 24 || safeH < 24) return null;
  const maxZoom = typeof opts.maxZoom === "number" && Number.isFinite(opts.maxZoom) && opts.maxZoom > 0 ? opts.maxZoom : 1.15;
  const root = rootOf(map);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of visibleNodes(map)) {
    const b = enramadaNodeBox(n, n === root);
    if (![b.x, b.y, b.w, b.h].every(Number.isFinite)) continue;
    minX = Math.min(minX, b.x);
    maxX = Math.max(maxX, b.x + b.w);
    minY = Math.min(minY, b.y);
    maxY = Math.max(maxY, b.y + b.h);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(maxX) || !Number.isFinite(minY) || !Number.isFinite(maxY)) return null;
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const raw = Math.min(safeW / bw, safeH / bh, maxZoom);
  if (stageW <= VIEWER_MOBILE_MAX_WIDTH && raw < VIEWER_MOBILE_LEGIBLE_ZOOM) {
    const legible = autoZoomMobileLegible(map, stageW, stageH, { left, right, top, bottom, safeW, safeH }, maxZoom);
    if (legible) return legible;
  }
  // Redondeo a la baja: el margen de 24 px nunca se pierde por 0.0005 de zoom.
  const zoom = Math.max(VIEWER_FIT_MIN_ZOOM, Math.floor(raw * 1000) / 1000);
  const safeCx = left + safeW / 2;
  const safeCy = top + safeH / 2;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    zoom,
    panX: Math.round((safeCx - stageW / 2 - cx * zoom) * 100) / 100,
    panY: Math.round((safeCy - stageH / 2 - cy * zoom) * 100) / 100,
  };
}

/** Easing del vuelo de cámara (entra y sale suave). */
export function autoZoomEase(u: number): number {
  const t = clamp(Number.isFinite(u) ? u : 1, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Interpola dos vistas de cámara con easing (`t` 0..1). */
export function autoZoomLerp(from: AutoZoomView, to: AutoZoomView, t: number): AutoZoomView {
  const e = autoZoomEase(t);
  return {
    zoom: Math.round((from.zoom + (to.zoom - from.zoom) * e) * 1000) / 1000,
    panX: from.panX + (to.panX - from.panX) * e,
    panY: from.panY + (to.panY - from.panY) * e,
  };
}
