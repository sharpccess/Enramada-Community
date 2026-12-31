/**
 * Tropikal Enramada — RECORRIDO GUIADO (lógica pura y reutilizable).
 *
 * Portado de `EnramadaPresent` (Studio): el tour visita los nodos VISIBLES en
 * orden BFS (respeta ramas plegadas), con cámara de foco por nodo y vuelo con
 * easing. Aquí van las funciones puras; el overlay que pinta con
 * `EnramadaRenderer` vive en `src/app/components/Present.tsx`.
 */
import {
  enramadaNodeBox,
  enramadaNumberedOrder,
  hiddenNodeIds,
  nodeById,
  orderedNodes,
  rootOf,
  type EnramadaBounds,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";
import { enramadaFocusCamera, type EnramadaCamera } from "./render";
import { effectDurationMs } from "./effects";
import { breakdownAwareNodeBounds, breakdownLayoutForNode } from "./breakdown";
import { cleanPresentCameraFraming } from "./presentCamera";

/** Mundo de referencia del Studio (para el zoom mínimo del foco). */
export const PRESENT_WORLD_W = 1600;
export const PRESENT_WORLD_H = 900;

/**
 * Nodos del recorrido: visibles (sin los ocultos por ramas plegadas).
 * Con numeración automática activa manda la numeración (preorden: raíz, 1,
 * 1.1, 1.1.1…, 1.2…, 2…); sin ella, BFS del documento.
 */
export function presentOrder(map: EnramadaMap): EnramadaNode[] {
  const hidden = hiddenNodeIds(map);
  const base = map.numbering === true ? enramadaNumberedOrder(map) : orderedNodes(map);
  return base.filter((n) => !hidden.has(n.id));
}

/** Índice inicial del recorrido: el nodo `startId` si está en el orden, o 0. */
export function presentStartIndex(nodes: readonly EnramadaNode[], startId?: string | null): number {
  if (!startId) return 0;
  const i = nodes.findIndex((n) => n.id === startId);
  return i >= 0 ? i : 0;
}

/** Avanza/retrocede el índice del recorrido con topes (nunca sale de rango). */
export function presentStepIndex(index: number, total: number, delta: number): number {
  if (!(total > 0)) return 0;
  return Math.min(total - 1, Math.max(0, Math.round(index) + Math.round(delta)));
}

export function easeInOutCubic(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/** Cámara de foco del nodo para la vista dada (zoom y centrado). */
export function presentFocusCamera(
  node: EnramadaNode,
  isRoot: boolean,
  viewW: number,
  viewH: number,
): EnramadaCamera {
  return enramadaFocusCamera(node, isRoot, viewW, viewH, PRESENT_WORLD_W, PRESENT_WORLD_H);
}

/** Margen de mundo (px) alrededor de la vecindad del nodo (cámara y recortes). */
export const PRESENT_NEIGHBORHOOD_PAD = 150;

/**
 * Caja mundo de la «vecindad» del nodo protagonista: el nodo + su padre + sus
 * hijos visibles (misma agrupación que `presentNeighborhoodCamera`, excluye lo
 * oculto por ramas plegadas), con margen `pad` por lado. Acepta el nodo o su
 * id; `null` si no existe en el mapa o no hay geometría finita.
 */
export function presentNeighborhoodBounds(
  map: EnramadaMap,
  nodeOrId: EnramadaNode | string,
  pad = PRESENT_NEIGHBORHOOD_PAD,
): EnramadaBounds | null {
  const node = typeof nodeOrId === "string" ? nodeById(map, nodeOrId) : nodeOrId;
  if (!node) return null;
  const hidden = hiddenNodeIds(map);
  const group: EnramadaNode[] = [node];
  if (node.parentId) {
    const parent = nodeById(map, node.parentId);
    if (parent && !hidden.has(parent.id)) group.push(parent);
  }
  for (const other of map.nodes) {
    if (other.parentId === node.id && !hidden.has(other.id)) group.push(other);
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of group) {
    const box = breakdownAwareNodeBounds(map, n);
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return null;
  }
  const p = Number.isFinite(pad) ? Math.max(0, pad) : PRESENT_NEIGHBORHOOD_PAD;
  return {
    x: minX - p,
    y: minY - p,
    w: Math.max(1, maxX - minX) + p * 2,
    h: Math.max(1, maxY - minY) + p * 2,
  };
}

/**
 * Cámara «nodo + vecindad» del recorrido: encuadra al nodo protagonista junto
 * a su padre y sus hijos visibles (contexto de rama), con el resto atenuado.
 * Zoom moderado (nunca el plano detalle que tapa la escena) y centrado algo
 * sesgado hacia el nodo protagonista. Determinista; tolerante sin vecinos.
 */
export function presentNeighborhoodCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
): EnramadaCamera {
  const root = rootOf(map);
  const w = Math.max(1, viewW);
  const h = Math.max(1, viewH);
  const box = presentNeighborhoodBounds(map, node, PRESENT_NEIGHBORHOOD_PAD);
  if (!box) {
    return enramadaFocusCamera(node, node === root, w, h, PRESENT_WORLD_W, PRESENT_WORLD_H);
  }
  const bw = Math.max(80, box.w);
  const bh = Math.max(80, box.h);
  const zoom = Math.max(0.36, Math.min(1.7, Math.min((w * 0.86) / bw, (h * 0.8) / bh)));
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  return {
    x: cx + (node.x - cx) * 0.25,
    y: cy + (node.y - cy) * 0.25,
    zoom,
  };
}

/** Espacio reservado (px de pantalla) por un panel lateral/inferior en Presentar. */
export interface PresentInset {
  /** Ancho (px) del panel a la derecha (escritorio). */
  right?: number;
  /** Alto (px) de la hoja inferior (móvil/estrecho). */
  bottom?: number;
}

/** Parte de inset válida: número finito positivo; resto → 0. */
function insetPart(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0;
}

/**
 * Desplaza el centro de una cámara para dejar libre el espacio que tapa un
 * panel (`right` px a la derecha y/o `bottom` px abajo), manteniendo el zoom:
 * suma `right / (2 * zoom)` y `bottom / (2 * zoom)` en coordenadas de mundo.
 * Valores no finitos o negativos cuentan como 0; sin inset devuelve una copia.
 */
export function presentInsetShift(cam: EnramadaCamera, inset?: PresentInset | null): EnramadaCamera {
  const zoom = typeof cam.zoom === "number" && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
  const x = typeof cam.x === "number" && Number.isFinite(cam.x) ? cam.x : 0;
  const y = typeof cam.y === "number" && Number.isFinite(cam.y) ? cam.y : 0;
  const right = insetPart(inset?.right);
  const bottom = insetPart(inset?.bottom);
  if (right === 0 && bottom === 0) return { x, y, zoom };
  return {
    x: x + right / (2 * zoom),
    y: y + bottom / (2 * zoom),
    zoom,
  };
}

/** Rectángulo de pantalla (px de viewport) que ocupa el texto de lectura. */
export interface PresentCaptionRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Evita que la caption de lectura tape el nodo protagonista: si la caja del
 * nodo, proyectada con la cámara, pisa `captionRect`, sube la cámara lo justo
 * sin cambiar el zoom; y solo si el nodo es más alto que el hueco libre sobre
 * la caption, reduce lo mínimo el zoom y lo centra en ese hueco. Sin solape
 * devuelve la cámara intacta (escritorio y tomas normales no cambian).
 */
export function presentCameraAvoidCaption(
  cam: EnramadaCamera,
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  captionRect: PresentCaptionRect | null | undefined,
  padPx = 12,
  topPx = 12,
): EnramadaCamera {
  if (!cam || !captionRect) return cam;
  const w = Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const zoom = Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
  const cr = captionRect;
  if (![cr.left, cr.top, cr.right, cr.bottom].every(Number.isFinite) || cr.right - cr.left < 2 || cr.bottom - cr.top < 2) return cam;
  const b = breakdownAwareNodeBounds(map, node);
  if (![b.x, b.y, b.w, b.h].every(Number.isFinite) || b.w <= 0 || b.h <= 0) return cam;
  const pad = Number.isFinite(padPx) ? Math.max(0, padPx) : 12;
  const topLimit = Number.isFinite(topPx) ? Math.max(0, topPx) : 12;
  const left = w / 2 + (b.x - cam.x) * zoom;
  const right = left + b.w * zoom;
  const top = h / 2 + (b.y - cam.y) * zoom;
  const bottom = top + b.h * zoom;
  const horizOverlap = left < cr.right + pad && right > cr.left - pad;
  const vertOverlap = top < cr.bottom + pad && bottom > cr.top - pad;
  if (!horizOverlap || !vertOverlap) return cam;
  const bottomLimit = cr.top - pad;
  if (bottomLimit <= topLimit) return cam;
  const nodeH = bottom - top;
  if (bottom > bottomLimit) {
    const shift = bottom - bottomLimit;
    if (top - shift >= topLimit) {
      return { x: cam.x, y: cam.y + shift / zoom, zoom };
    }
    const availH = bottomLimit - topLimit;
    const newZoom = zoom * (availH / Math.max(1, nodeH));
    if (!(newZoom > 0.02) || !Number.isFinite(newZoom)) return cam;
    const screenCy = topLimit + availH / 2;
    const worldCy = b.y + b.h / 2;
    return {
      x: cam.x,
      y: worldCy - (screenCy - h / 2) / newZoom,
      zoom: newZoom,
    };
  }
  return cam;
}

/**
 * Ajusta una cámara de Presentar para dejar espacio a un panel lateral/inferior:
 *  - el zoom se calcula con el área útil (`viewW - right`, `viewH - bottom`) para
 *    que el nodo y su vecindad quepan sin quedar bajo el panel,
 *  - y el centro se desplaza en mundo (`right/2/zoom`, `bottom/2/zoom`) para que
 *    el foco quede centrado en el área libre.
 * El inset se sanea (no negativo y finito; `right ≤ viewW*0.6`, `bottom ≤ viewH*0.6`)
 * y el área útil nunca baja de 240×200. Sin inset equivale a `presentNeighborhoodCamera`.
 */
export function presentContentInsetCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  inset?: PresentInset | null,
): EnramadaCamera {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const right = Math.min(insetPart(inset?.right), w * 0.6);
  const bottom = Math.min(insetPart(inset?.bottom), h * 0.6);
  const availW = Math.max(240, w - right);
  const availH = Math.max(200, h - bottom);
  const base = presentNeighborhoodCamera(map, node, availW, availH);
  return {
    x: base.x + right / (2 * base.zoom),
    y: base.y + bottom / (2 * base.zoom),
    zoom: base.zoom,
  };
}

/**
 * Cámara del revelado: encuadra al nodo ORIGEN (padre) y al DESTINO (hijo que
 * va a brotar) para observar el despliegue desde el padre antes de aterrizar.
 * Si se pasa `zoomOverride` (el zoom del destino) se MANTIENE ese zoom: solo
 * se desplaza el centro hacia el origen, sin alejar y volver a acercar.
 */
export function presentRevealOriginCamera(
  map: EnramadaMap,
  origin: EnramadaNode,
  target: EnramadaNode,
  viewW: number,
  viewH: number,
  zoomOverride?: number,
): EnramadaCamera {
  const root = rootOf(map);
  const w = Math.max(1, viewW);
  const h = Math.max(1, viewH);
  const forceZoom =
    typeof zoomOverride === "number" && Number.isFinite(zoomOverride) && zoomOverride > 0
      ? Math.max(0.3, Math.min(1.7, zoomOverride))
      : null;
  const ob = enramadaNodeBox(origin, origin === root);
  const tb = enramadaNodeBox(target, target === root);
  let minX = Math.min(tb.x, ob.x);
  let minY = Math.min(tb.y, ob.y);
  let maxX = Math.max(tb.x + tb.w, ob.x + ob.w);
  let maxY = Math.max(tb.y + tb.h, ob.y + ob.h);
  if (forceZoom == null) {
    const nb = presentNeighborhoodBounds(map, origin, PRESENT_NEIGHBORHOOD_PAD);
    if (nb) {
      minX = Math.min(minX, nb.x);
      minY = Math.min(minY, nb.y);
      maxX = Math.max(maxX, nb.x + nb.w);
      maxY = Math.max(maxY, nb.y + nb.h);
    }
  }
  const pad = forceZoom != null ? 60 : 70;
  minX -= pad;
  minY -= pad;
  maxX += pad;
  maxY += pad;
  const bw = Math.max(120, maxX - minX);
  const bh = Math.max(120, maxY - minY);
  const zoom = forceZoom ?? Math.max(0.3, Math.min(1.6, Math.min((w * 0.86) / bw, (h * 0.8) / bh)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    x: cx + (origin.x - cx) * 0.2,
    y: cy + (origin.y - cy) * 0.2,
    zoom,
  };
}

/** Margen de mundo (px) alrededor de un par padre+hijo para el plano de revelado. */
export const PRESENT_PAIR_PAD = 110;
/** Fracción del área útil que ocupa el hijo en el primer plano cómodo. */
export const PRESENT_CHILD_FILL = 0.6;
/** Tope de zoom del primer plano (evita acercamientos asfixiantes en pantallas grandes). */
export const PRESENT_CHILD_MAX_ZOOM = 4.2;

/** Área útil (px) tras descontar el panel de contenido, con los mismos topes que la cámara con inset. */
function presentUsableArea(viewW: number, viewH: number, inset?: PresentInset | null): { availW: number; availH: number; right: number; bottom: number } {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const right = Math.min(insetPart(inset?.right), w * 0.6);
  const bottom = Math.min(insetPart(inset?.bottom), h * 0.6);
  return { availW: Math.max(240, w - right), availH: Math.max(200, h - bottom), right, bottom };
}

/**
 * Cámara del plano padre+hijo (o de un grupo pequeño de nodos emparentados):
 * encuadra la unión de sus cajas con aire alrededor, en zoom medio (sin el
 * detalle del primer plano ni la apertura de la vecindad completa). `extras`
 * permite incluir también al siguiente hijo cuando comparte padre. Con `inset`,
 * el plano se centra en el área útil.
 */
export function presentPairCamera(
  map: EnramadaMap,
  a: EnramadaNode,
  b: EnramadaNode | null,
  viewW: number,
  viewH: number,
  inset?: PresentInset | null,
  extras?: readonly EnramadaNode[] | null,
): EnramadaCamera {
  const root = rootOf(map);
  const { availW, availH, right, bottom } = presentUsableArea(viewW, viewH, inset);
  const seen = new Set<string>();
  const group: EnramadaNode[] = [];
  for (const n of [a, ...(b ? [b] : []), ...(extras ?? [])]) {
    if (!n || seen.has(n.id)) continue;
    seen.add(n.id);
    group.push(n);
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of group) {
    const box = enramadaNodeBox(n, n === root);
    if (![box.x, box.y, box.w, box.h].every((v) => Number.isFinite(v))) continue;
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return presentNeighborhoodCamera(map, a, availW, availH);
  }
  const pad = PRESENT_PAIR_PAD;
  const bw = Math.max(120, maxX - minX + pad * 2);
  const bh = Math.max(120, maxY - minY + pad * 2);
  const zoom = Math.max(0.36, Math.min(1.85, Math.min((availW * 0.86) / bw, (availH * 0.8) / bh)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    x: cx + right / (2 * zoom),
    y: cy + bottom / (2 * zoom),
    zoom,
  };
}

/**
 * Primer plano cómodo del nodo hijo: queda centrado en el área útil y ocupa
 * ~55–65 % del ancho/alto útil (objetivo 60 % ancho / 58 % alto, con tope de
 * zoom), dejando aire para leer su texto y ver algo de contexto. Con `inset`
 * respeta el panel de contenido.
 */
export function presentChildCloseupCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  inset?: PresentInset | null,
): EnramadaCamera {
  const root = rootOf(map);
  const { availW, availH, right, bottom } = presentUsableArea(viewW, viewH, inset);
  const bd = breakdownLayoutForNode(map, node);
  const bbox = bd ? bd.bounds : enramadaNodeBox(node, node === root);
  const bw = Math.max(40, Number.isFinite(bbox.w) ? bbox.w : 208);
  const bh = Math.max(30, Number.isFinite(bbox.h) ? bbox.h : 86);
  const fill = bd ? Math.min(0.72, PRESENT_CHILD_FILL + 0.08) : PRESENT_CHILD_FILL;
  const raw = Math.min((availW * fill) / bw, (availH * (fill - 0.02)) / bh);
  const zoom = Math.max(0.2, Math.min(PRESENT_CHILD_MAX_ZOOM, Number.isFinite(raw) ? raw : 1));
  const nx = Number.isFinite(bbox.x + bbox.w / 2) ? bbox.x + bbox.w / 2 : 0;
  const ny = Number.isFinite(bbox.y + bbox.h / 2) ? bbox.y + bbox.h / 2 : 0;
  return {
    x: nx + right / (2 * zoom),
    y: ny + bottom / (2 * zoom),
    zoom,
  };
}

/** Copia del mapa sin las notas dentro de los nodos (vertical 9:16): el texto
 *  largo va a la caption grande y la caja del nodo queda compacta para que la
 *  cámara pueda acercarse y el título se lea en el teléfono. */
export function stripNodeNotesForPortrait(map: EnramadaMap): EnramadaMap {
  if (!map || !Array.isArray(map.nodes)) return map;
  let changed = false;
  const nodes = map.nodes.map((n) => {
    const legacy = n as unknown as { richNote?: unknown };
    if (!n.note && (legacy.richNote === undefined || legacy.richNote === null || legacy.richNote === "")) return n;
    changed = true;
    const copy = { ...n } as EnramadaNode & { richNote?: unknown };
    delete copy.note;
    delete copy.richNote;
    return copy;
  });
  return changed ? { ...map, nodes } : map;
}

/** Rellena casi toda la banda libre para un nodo en vertical (fill ~0.84). */
export const PRESENT_PORTRAIT_FILL = 0.86;
export const PRESENT_PORTRAIT_MAX_ZOOM = 5.4;

export function presentPortraitCloseupCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  rect?: PresentRect | null,
): EnramadaCamera {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const r = presentCleanRect(rect, w, h);
  const root = rootOf(map);
  const bd = breakdownLayoutForNode(map, node);
  const bbox = bd ? bd.bounds : enramadaNodeBox(node, node === root);
  const bw = Math.max(40, Number.isFinite(bbox.w) ? bbox.w : 208);
  const bh = Math.max(30, Number.isFinite(bbox.h) ? bbox.h : 86);
  const fill = bd ? Math.min(0.78, PRESENT_PORTRAIT_FILL - 0.06) : PRESENT_PORTRAIT_FILL;
  const raw = Math.min((r.w * fill) / bw, (r.h * (fill - 0.02)) / bh);
  const zoom = Math.max(0.2, Math.min(PRESENT_PORTRAIT_MAX_ZOOM, Number.isFinite(raw) ? raw : 1));
  const nx = Number.isFinite(bbox.x + bbox.w / 2) ? bbox.x + bbox.w / 2 : 0;
  const ny = Number.isFinite(bbox.y + bbox.h / 2) ? bbox.y + bbox.h / 2 : 0;
  return presentRectShift({ x: nx, y: ny, zoom }, r, w, h);
}

/* ------------------------------------------------------------------ */
/* Cámara de zoom fijo (preferencia por mapa): encuadre «todo el mapa»  */
/* ------------------------------------------------------------------ */

/** Margen (mundo) alrededor de todos los nodos para el encuadre «todo el mapa». */
export const PRESENT_FIT_PAD = 90;

/** Caja mundo de todos los nodos visibles del recorrido (desglose incluido), o null. */
export function presentTourBounds(map: EnramadaMap, pad = PRESENT_FIT_PAD): EnramadaBounds | null {
  const order = presentOrder(map);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of order) {
    const b = breakdownAwareNodeBounds(map, n);
    if (![b.x, b.y, b.w, b.h].every((v) => Number.isFinite(v))) continue;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return null;
  }
  const p = Number.isFinite(pad) ? Math.max(0, pad) : PRESENT_FIT_PAD;
  return {
    x: minX - p,
    y: minY - p,
    w: Math.max(1, maxX - minX) + p * 2,
    h: Math.max(1, maxY - minY) + p * 2,
  };
}

/** Zoom que encaja todo el mapa visible en `viewW×viewH` (1 = encuadre completo). */
export function presentFitAllZoom(map: EnramadaMap, viewW: number, viewH: number): number {
  const w = Number.isFinite(viewW) && viewW > 0 ? viewW : PRESENT_WORLD_W;
  const h = Number.isFinite(viewH) && viewH > 0 ? viewH : PRESENT_WORLD_H;
  const b = presentTourBounds(map, 0);
  if (!b) return 1;
  const raw = Math.min((w * 0.9) / Math.max(120, b.w), (h * 0.86) / Math.max(120, b.h));
  const z = Number.isFinite(raw) ? raw : 1;
  return Math.max(0.12, Math.min(2.4, z));
}

/**
 * Encaje «todo el mapa» para el zoom smart (sin el tope antiguo 0.12..2.4):
 * misma fórmula que `presentFitAllZoom`, con tope de seguridad 0.02..12 para
 * que un mapa enorme no quede falseado por el suelo viejo. Sin bounds → 1.
 */
export function presentSmartFitZoom(map: EnramadaMap, viewW: number, viewH: number): number {
  const w = Number.isFinite(viewW) && viewW > 0 ? viewW : PRESENT_WORLD_W;
  const h = Number.isFinite(viewH) && viewH > 0 ? viewH : PRESENT_WORLD_H;
  const b = presentTourBounds(map, 0);
  if (!b) return 1;
  const raw = Math.min((w * 0.9) / Math.max(120, b.w), (h * 0.86) / Math.max(120, b.h));
  const z = Number.isFinite(raw) ? raw : 1;
  return Math.max(0.02, Math.min(12, z));
}

/**
 * Zoom smart en píxeles para una fracción visible del mapa (`framing` 0.08..1):
 * `presentSmartFitZoom / framing` (1 = todo el mapa, 0.34 = ~un tercio). Sin
 * tope de 300 %: el nivel se resuelve según el tamaño real del mapa y el
 * viewport; acotado final a 0.02..24 por seguridad.
 */
export function presentSmartZoom(map: EnramadaMap, viewW: number, viewH: number, framing: number): number {
  const f = cleanPresentCameraFraming(framing);
  const z = presentSmartFitZoom(map, viewW, viewH) / f;
  return Math.max(0.02, Math.min(24, Number.isFinite(z) ? z : 1));
}

/** Centro (mundo) de la caja del nodo (desglose incluido; fallback centro del nodo). */
export function presentNodeCenter(map: EnramadaMap, node: EnramadaNode): { x: number; y: number } {
  try {
    const b = breakdownAwareNodeBounds(map, node);
    if ([b.x, b.y, b.w, b.h].every((v) => Number.isFinite(v))) {
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    }
  } catch {
    // nodo raro: centro directo
  }
  return {
    x: Number.isFinite(node.x) ? node.x : 0,
    y: Number.isFinite(node.y) ? node.y : 0,
  };
}

function cleanFixedFactor(factor: unknown): number {
  const n = typeof factor === "number" && Number.isFinite(factor) && factor > 0 ? factor : 1;
  return Math.max(0.02, Math.min(24, n));
}

/** Cámara de encuadre fijo centrada en el nodo: zoom smart =
 *  `presentSmartZoom(map, viewW, viewH, framing)` (fracción visible del mapa),
 *  paneo al centro del nodo (desplazado por el panel `inset` si lo hay). El
 *  zoom no depende del inset: abrir/cerrar paneles nunca cambia el nivel. */
export function presentFixedCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  framing = 1,
  inset?: PresentInset | null,
): EnramadaCamera {
  const { right, bottom } = presentUsableArea(viewW, viewH, inset);
  const zoom = presentSmartZoom(map, viewW, viewH, framing);
  const c = presentNodeCenter(map, node);
  return { x: c.x + right / (2 * zoom), y: c.y + bottom / (2 * zoom), zoom };
}




export function presentFixedZoomRectCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  zoom: number,
  rect?: PresentRect | null,
): EnramadaCamera {
  const w = Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const r = presentCleanRect(rect, w, h);
  const z = cleanFixedFactor(zoom);
  const c = presentNodeCenter(map, node);
  return presentRectShift({ x: c.x, y: c.y, zoom: z }, r, w, h);
}

/** Ritmo del paneo con zoom fijo: duración proporcional a la distancia en pantalla. */
export const PRESENT_PAN_MS = { BASE: 320, PER_PX: 0.55, MIN: 380, MAX: 1500 } as const;

/** Duración (ms) del paneo de `from` a `to` (mismo zoom), según px recorridos en pantalla. */
export function presentPanDurationMs(from: EnramadaCamera, to: EnramadaCamera, speed = 1): number {
  const z = Number.isFinite(to.zoom) && to.zoom > 0 ? to.zoom : 1;
  const dx = Number.isFinite(to.x) && Number.isFinite(from.x) ? to.x - from.x : 0;
  const dy = Number.isFinite(to.y) && Number.isFinite(from.y) ? to.y - from.y : 0;
  const px = Math.hypot(dx, dy) * z;
  const sp = Number.isFinite(speed) && speed > 0 ? Math.max(0.25, Math.min(4, speed)) : 1;
  const raw = PRESENT_PAN_MS.BASE + px * PRESENT_PAN_MS.PER_PX;
  return Math.round(Math.max(PRESENT_PAN_MS.MIN, Math.min(PRESENT_PAN_MS.MAX, raw)) / sp);
}

/** ¿La cámara actual deja ver completa la caja `box` dentro del área útil (con margen)? */
export function presentCameraShowsBox(
  cam: EnramadaCamera,
  box: EnramadaBounds,
  viewW: number,
  viewH: number,
  inset?: PresentInset | null,
  marginPx = 16,
): boolean {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const { availW, availH } = presentUsableArea(w, h, inset);
  const zoom = typeof cam.zoom === "number" && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
  const cx = typeof cam.x === "number" && Number.isFinite(cam.x) ? cam.x : 0;
  const cy = typeof cam.y === "number" && Number.isFinite(cam.y) ? cam.y : 0;
  if (![box.x, box.y, box.w, box.h].every((v) => Number.isFinite(v))) return false;
  const bcx = box.x + box.w / 2;
  const bcy = box.y + box.h / 2;
  /* La cámara con inset ya desplaza el mundo: la caja se proyecta sobre el
   * lienzo completo y se compara contra el rectángulo útil [0..availW]×[0..availH]. */
  const sx = w / 2 + zoom * (bcx - cx);
  const sy = h / 2 + zoom * (bcy - cy);
  const hw = (box.w * zoom) / 2;
  const hh = (box.h * zoom) / 2;
  const m = Math.max(0, Number.isFinite(marginPx) ? marginPx : 0);
  return sx - hw >= m && sx + hw <= availW - m && sy - hh >= m && sy + hh <= availH - m;
}

/** Interpolación con easing entre dos cámaras (`t` 0..1). */
export function presentFlightCamera(from: EnramadaCamera, to: EnramadaCamera, t: number): EnramadaCamera {
  const e = easeInOutCubic(t);
  return {
    x: from.x + (to.x - from.x) * e,
    y: from.y + (to.y - from.y) * e,
    zoom: from.zoom + (to.zoom - from.zoom) * e,
  };
}

function hermiteScalar(p0: number, p1: number, m0: number, m1: number, s: number, dt: number): number {
  const s2 = s * s;
  const s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 * dt + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * m1 * dt;
}

/**
 * Vuelo con punto de paso `via` en progreso ya suavizado `e` (0..1): curva
 * Hermite cúbica por tramos con velocidad continua en el punto de paso y en
 * ambos extremos (sin quiebres ni frenazos a mitad de camino). El zoom se
 * interpola en espacio logarítmico (misma velocidad percibida de acercamiento).
 */
export function presentViaFlightCamera(
  from: EnramadaCamera,
  via: EnramadaCamera,
  to: EnramadaCamera,
  e: number,
  viaFrac: number,
): EnramadaCamera {
  const vf = Number.isFinite(viaFrac) ? Math.max(0.02, Math.min(0.98, viaFrac)) : 0.5;
  const k = Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0));
  const za = Number.isFinite(from.zoom) && from.zoom > 0 ? from.zoom : 1;
  const zb = Number.isFinite(via.zoom) && via.zoom > 0 ? via.zoom : 1;
  const zc = Number.isFinite(to.zoom) && to.zoom > 0 ? to.zoom : 1;
  const lz0 = Math.log(za);
  const lz1 = Math.log(zb);
  const lz2 = Math.log(zc);
  if (k <= vf) {
    const s = k / vf;
    return {
      x: hermiteScalar(from.x, via.x, 0, to.x - from.x, s, vf),
      y: hermiteScalar(from.y, via.y, 0, to.y - from.y, s, vf),
      zoom: Math.exp(hermiteScalar(lz0, lz1, 0, lz2 - lz0, s, vf)),
    };
  }
  const s = (k - vf) / (1 - vf);
  return {
    x: hermiteScalar(via.x, to.x, to.x - from.x, 0, s, 1 - vf),
    y: hermiteScalar(via.y, to.y, to.y - from.y, 0, s, 1 - vf),
    zoom: Math.exp(hermiteScalar(lz1, lz2, lz2 - lz0, 0, s, 1 - vf)),
  };
}

/** Suelo (ms) del retardo de auto-avance de Presentar (nunca avanza más rápido). */
export const PRESENT_AUTO_MIN_MS = 700;
/** Retardo histórico (ms) del auto-avance cuando no hay duración de parada. */
export const PRESENT_AUTO_FALLBACK_MS = 2600;

/**
 * Retardo (ms) del auto-avance de Presentar (modo Auto) para la parada actual:
 * su duración (la de la Timeline ligera: override o sugerida) dividida por la
 * velocidad, que actúa como multiplicador (1 = normal, 2 = el doble de rápido,
 * 0.5 = el doble de lento), con suelo `PRESENT_AUTO_MIN_MS` (700 ms). Si no hay
 * duración válida (p. ej. nodo fuera de la timeline) cae al histórico
 * `PRESENT_AUTO_FALLBACK_MS / velocidad` (compatibilidad). Puro y tolerante:
 * velocidad ≤ 0 o no finita → 1.
 */
export function presentAutoDelay(durationMs: number | null | undefined, speed = 1): number {
  const sp = typeof speed === "number" && Number.isFinite(speed) && speed > 0 ? speed : 1;
  const base =
    typeof durationMs === "number" && Number.isFinite(durationMs) && durationMs > 0
      ? durationMs
      : PRESENT_AUTO_FALLBACK_MS;
  return Math.max(PRESENT_AUTO_MIN_MS, Math.round(base / sp));
}

/* ------------------------------------------------------------------ */
/* Tiempos de coreografía y «hold» mínimo del modo Auto                */
/* ------------------------------------------------------------------ */


export const PRESENT_MOTION = {
  /** Vuelo genérico (reencuadre directo / aterrizaje en primer plano). */
  CAM_MS: 1000,
  RETURN_MS: 430,
  TRAVEL_MS: 680,
  REFRAME_MS: 340,
  REVEAL_SETTLE_MS: 90,
  REVEAL_EDGE_MS: 1000,
  REVEAL_SPROUT_MS: 1400,
  
  REVEAL_BORN_MS: 420,
  /** Brote total heredado (nacimiento al 42 % + despliegue). */
  REVEAL_GROW_MS: 1820,
  INITIAL_CAM_MS: 1200,
  INITIAL_GROWTH_DELAY_MS: 1290,
  /** Por nivel de profundidad en el crecimiento inicial. */
  LEVEL_MS: 420,
  /** El efecto sorpresa se dispara 140 ms después de aterrizar la cámara. */
  EFFECT_AFTER_LAND_MS: 140,
  /** Respiro tras terminar la animación antes de poder avanzar en Auto. */
  BREATH_MS: 420,
} as const;

/**
 * Ritmo del revelado en caliente: cuándo nace el nodo dentro de su arista
 * entrante (`bornMs`), cuánto dura el brote (`sproutMs`) y cuándo termina
 * (`growMs`, medido desde el inicio de la arista).
 */
export interface PresentRevealTiming {
  edgeMs: number;
  bornMs: number;
  sproutMs: number;
  growMs: number;
}





export const PRESENT_REVEAL_LEGACY: PresentRevealTiming = {
  edgeMs: PRESENT_MOTION.REVEAL_EDGE_MS,
  bornMs: PRESENT_MOTION.REVEAL_BORN_MS,
  sproutMs: PRESENT_MOTION.REVEAL_SPROUT_MS,
  growMs: PRESENT_MOTION.REVEAL_GROW_MS,
};

/**
 * Coreografía de Presentar: el nodo (y su efecto) nacen SOLO cuando la arista
 * entrante ha llegado al 100 % (bornMs = edgeMs); después se despliega el
 * brote y la cámara aterriza en el primer plano del hijo.
 */
export const PRESENT_REVEAL_EDGE_END: PresentRevealTiming = {
  edgeMs: PRESENT_MOTION.REVEAL_EDGE_MS,
  bornMs: PRESENT_MOTION.REVEAL_EDGE_MS,
  sproutMs: PRESENT_MOTION.REVEAL_SPROUT_MS,
  growMs: PRESENT_MOTION.REVEAL_EDGE_MS + PRESENT_MOTION.REVEAL_SPROUT_MS,
};

export interface PresentMotionNode {
  effect?: string | null;
  effectMs?: number;
  depth?: number;
}

/** Inicio (ms desde ahora) del efecto de revelado de un nodo nuevo. */
export function presentRevealEffectStartMs(
  delayMs: number,
  timing: PresentRevealTiming = PRESENT_REVEAL_LEGACY,
): number {
  const d = Math.max(0, Number.isFinite(delayMs) ? delayMs : 0);
  const grow = Number.isFinite(timing?.growMs) ? timing.growMs : PRESENT_REVEAL_LEGACY.growMs;
  return d + grow + PRESENT_MOTION.CAM_MS + PRESENT_MOTION.EFFECT_AFTER_LAND_MS;
}







export function presentRevealMotionMs(
  delayMs: number,
  nodes: readonly PresentMotionNode[] = [],
  timing: PresentRevealTiming = PRESENT_REVEAL_LEGACY,
): number {
  const d = Math.max(0, Number.isFinite(delayMs) ? delayMs : 0);
  const grow = Number.isFinite(timing?.growMs) ? timing.growMs : PRESENT_REVEAL_LEGACY.growMs;
  let hold = d + grow + PRESENT_MOTION.CAM_MS;
  let fx = 0;
  for (const n of nodes) {
    if (n && n.effect) fx = Math.max(fx, effectDurationMs(n.effectMs));
  }
  if (fx > 0) hold = Math.max(hold, presentRevealEffectStartMs(d, timing) + fx);
  return hold + PRESENT_MOTION.BREATH_MS;
}

/**
 * Retención mínima (ms) para que termine el efecto de revelado de alguno de
 * `nodes` que arranca en `startMs`, más `tailMs` de respiro/lectura. 0 si
 * ninguno tiene efecto. Usada por el modo Auto para no saltar antes de que
 * termine el efecto en las modalidades de revelado con arte (Linterna,
 * Hormiguero, Pintura) y en cámara fija.
 */
export function presentEffectHoldMs(
  startMs: number,
  nodes: readonly PresentMotionNode[] = [],
  tailMs: number = PRESENT_MOTION.BREATH_MS,
): number {
  const start = Math.max(0, Number.isFinite(startMs) ? startMs : 0);
  let end = 0;
  for (const n of nodes) {
    if (n && n.effect) end = Math.max(end, effectDurationMs(n.effectMs));
  }
  if (end <= 0) return 0;
  const tail = Number.isFinite(tailMs) ? Math.max(0, tailMs) : 0;
  return start + end + tail;
}

/**
 * Retención mínima (ms) del revelado en vertical/móvil smart: sin vuelo de
 * aterrizaje tras el brote, se espera a que el nodo termine de brotar y a que
 * termine el efecto (que abre `EFFECT_AFTER_LAND_MS` después de nacer).
 */
export function presentPortraitRevealMotionMs(
  delayMs: number,
  nodes: readonly PresentMotionNode[] = [],
  timing: PresentRevealTiming = PRESENT_REVEAL_EDGE_END,
): number {
  const d = Math.max(0, Number.isFinite(delayMs) ? delayMs : 0);
  const grow = Number.isFinite(timing?.growMs) ? timing.growMs : PRESENT_REVEAL_EDGE_END.growMs;
  const born = Number.isFinite(timing?.bornMs) ? timing.bornMs : PRESENT_REVEAL_EDGE_END.bornMs;
  let hold = d + grow;
  let fx = 0;
  for (const n of nodes) {
    if (n && n.effect) fx = Math.max(fx, effectDurationMs(n.effectMs));
  }
  if (fx > 0) hold = Math.max(hold, d + born + PRESENT_MOTION.EFFECT_AFTER_LAND_MS + fx);
  return hold + PRESENT_MOTION.BREATH_MS;
}

/**
 * Tiempo mínimo (ms) tras el arranque (primer paso): crecimiento inicial por
 * profundidad + efecto sorpresa de los nodos visibles.
 */
export function presentInitialMotionMs(nodes: readonly PresentMotionNode[] = []): number {
  let hold: number = PRESENT_MOTION.INITIAL_GROWTH_DELAY_MS + PRESENT_MOTION.LEVEL_MS + PRESENT_MOTION.BREATH_MS;
  for (const n of nodes) {
    const depth = Math.max(0, Math.round(Number.isFinite(n?.depth) ? Number(n!.depth) : 0));
    const born = PRESENT_MOTION.INITIAL_GROWTH_DELAY_MS + depth * PRESENT_MOTION.LEVEL_MS;
    const fx = n && n.effect ? PRESENT_MOTION.EFFECT_AFTER_LAND_MS + effectDurationMs(n.effectMs) : 0;
    hold = Math.max(hold, born + Math.max(PRESENT_MOTION.LEVEL_MS, fx) + PRESENT_MOTION.BREATH_MS);
  }
  return hold;
}

/** Tiempo mínimo (ms) de un vuelo directo (sin revelado nuevo). */
export function presentDirectMotionMs(moved: boolean): number {
  return (moved ? PRESENT_MOTION.CAM_MS : 0) + 280;
}

/** ¿El mapa tiene algo que presentar? (siempre hay raíz si hay nodos). */
export function hasPresentContent(map: EnramadaMap): boolean {
  return rootOf(map) !== null && presentOrder(map).length > 0;
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

/** Rectángulo en píxeles de pantalla (origen arriba-izquierda). */
export interface PresentRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Rectángulo libre saneado dentro de la vista `viewW×viewH`: coordenadas
 * finitas, no negativo y recortado a la vista; si falta, es inválido o queda
 * por debajo de 120×120 px, cae a la vista completa.
 */
export function presentCleanRect(rect: PresentRect | null | undefined, viewW: number, viewH: number): PresentRect {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const rx = rect && Number.isFinite(rect.x) ? Math.max(0, rect.x) : 0;
  const ry = rect && Number.isFinite(rect.y) ? Math.max(0, rect.y) : 0;
  const rw = rect && Number.isFinite(rect.w) && rect.w > 0 ? Math.min(rect.w, w - rx) : w;
  const rh = rect && Number.isFinite(rect.h) && rect.h > 0 ? Math.min(rect.h, h - ry) : h;
  if (!(rw >= 120) || !(rh >= 120)) return { x: 0, y: 0, w, h };
  return { x: rx, y: ry, w: rw, h: rh };
}

/**
 * Desplaza una cámara calculada para una vista `rect.w×rect.h` para que su
 * centro caiga en el centro de `rect` dentro de la vista completa: el zoom se
 * conserva y el mundo se mueve `(centroRect − centroVista) / zoom`.
 */
function presentRectShift(cam: EnramadaCamera, rect: PresentRect, viewW: number, viewH: number): EnramadaCamera {
  const zoom = typeof cam.zoom === "number" && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  return {
    x: cam.x - (cx - viewW / 2) / zoom,
    y: cam.y - (cy - viewH / 2) / zoom,
    zoom,
  };
}

/**
 * Cámara «nodo + vecindad» encuadrada en el rectángulo libre `rect` (p. ej.
 * la zona entre la caption superior y la hoja de contenido en vertical 9:16).
 * Con `rect = [0..W-right]×[0..H-bottom]` equivale a `presentContentInsetCamera`.
 */
export function presentRectCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  rect?: PresentRect | null,
): EnramadaCamera {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const r = presentCleanRect(rect, w, h);
  return presentRectShift(presentNeighborhoodCamera(map, node, r.w, r.h), r, w, h);
}

/**
 * Plano padre+hijo (o grupo pequeño con `extras`) encuadrado en `rect`: misma
 * unión de cajas con aire (`PRESENT_PAIR_PAD`) y mismos topes de zoom que
 * `presentPairCamera`, pero centrado en el rectángulo libre.
 */
export function presentRectPairCamera(
  map: EnramadaMap,
  a: EnramadaNode,
  b: EnramadaNode | null,
  viewW: number,
  viewH: number,
  rect?: PresentRect | null,
  extras?: readonly EnramadaNode[] | null,
): EnramadaCamera {
  const root = rootOf(map);
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const r = presentCleanRect(rect, w, h);
  const seen = new Set<string>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of [a, ...(b ? [b] : []), ...(extras ?? [])]) {
    if (!n || seen.has(n.id)) continue;
    seen.add(n.id);
    const box = enramadaNodeBox(n, n === root);
    if (![box.x, box.y, box.w, box.h].every((v) => Number.isFinite(v))) continue;
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
    return presentRectCamera(map, a, w, h, r);
  }
  const pad = PRESENT_PAIR_PAD;
  const bw = Math.max(120, maxX - minX + pad * 2);
  const bh = Math.max(120, maxY - minY + pad * 2);
  const zoom = Math.max(0.36, Math.min(1.85, Math.min((r.w * 0.86) / bw, (r.h * 0.8) / bh)));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return presentRectShift({ x: cx, y: cy, zoom }, r, w, h);
}

/**
 * Primer plano cómodo del nodo hijo encuadrado en `rect`: el nodo queda
 * centrado en el rectángulo y ocupa ~60 % de su ancho/alto (mismo tope de zoom
 * que `presentChildCloseupCamera`).
 */
export function presentRectCloseupCamera(
  map: EnramadaMap,
  node: EnramadaNode,
  viewW: number,
  viewH: number,
  rect?: PresentRect | null,
): EnramadaCamera {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const r = presentCleanRect(rect, w, h);
  return presentRectShift(presentChildCloseupCamera(map, node, r.w, r.h, null), r, w, h);
}

/**
 * ¿La cámara actual deja ver completa la caja `box` (coordenadas de mundo)
 * dentro del rectángulo libre `rect` de la vista, con `marginPx` de margen?
 */
export function presentCameraShowsRect(
  cam: EnramadaCamera,
  box: EnramadaBounds,
  viewW: number,
  viewH: number,
  rect?: PresentRect | null,
  marginPx = 16,
): boolean {
  const w = typeof viewW === "number" && Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = typeof viewH === "number" && Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const r = presentCleanRect(rect, w, h);
  const zoom = typeof cam.zoom === "number" && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
  const cx = typeof cam.x === "number" && Number.isFinite(cam.x) ? cam.x : 0;
  const cy = typeof cam.y === "number" && Number.isFinite(cam.y) ? cam.y : 0;
  if (![box.x, box.y, box.w, box.h].every((v) => Number.isFinite(v))) return false;
  const sx = w / 2 + zoom * (box.x + box.w / 2 - cx);
  const sy = h / 2 + zoom * (box.y + box.h / 2 - cy);
  const hw = (box.w * zoom) / 2;
  const hh = (box.h * zoom) / 2;
  const m = Math.max(0, Number.isFinite(marginPx) ? marginPx : 0);
  return sx - hw >= r.x + m && sx + hw <= r.x + r.w - m && sy - hh >= r.y + m && sy + hh <= r.y + r.h - m;
}
