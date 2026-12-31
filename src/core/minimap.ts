/**
 * Minimapa («Mapa general») — lógica pura, sin DOM, React ni estado.
 *
 * Proyecta el mundo del mapa en el rectángulo del minimapa (aspecto propio,
 * centrado, escala uniforme y margen interior), ofrece la inversa para saber
 * qué punto del mundo se pulsó, calcula el rectángulo visible de la cámara en
 * coordenadas de mundo y el pan que centra un punto del mundo en el escenario.
 *
 * Convención de cámara (la de `Stage.tsx` / `store.ts`):
 *   pantallaX = stageW / 2 + panX + mundoX * zoom
 *   pantallaY = stageH / 2 + panY + mundoY * zoom
 * de donde el rectángulo visible es:
 *   worldLeft = (-stageW / 2 - panX) / zoom,  ancho = stageW / zoom
 *   worldTop  = (-stageH / 2 - panY) / zoom,  alto  = stageH / zoom
 * y centrar el punto (wx, wy) equivale a `panX = -wx * zoom`, `panY = -wy * zoom`.
 *
 * Todas las funciones son deterministas y tolerantes: rects vacíos, zoom 0 o
 * valores no finitos devuelven resultados finitos (nunca NaN).
 */
import { enramadaBounds, rootOf, visibleNodes, type EnramadaMap } from "./model";
import { effectiveNodeColor, type BranchColorMap } from "./branchColor";

export interface MinimapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MinimapPoint {
  x: number;
  y: number;
}

export interface MinimapCamera {
  zoom: number;
  panX: number;
  panY: number;
}

/** Proyección mundo→minimapa: `mx = offsetX + wx * scale`, `my = offsetY + wy * scale`. */
export interface MinimapProjection {
  /** Rectángulo del mundo encuadrado (el de `enramadaBounds` o el que se pase). */
  world: MinimapRect;
  /** Rectángulo del minimapa en px (p. ej. `{ x: 0, y: 0, w: 232, h: 140 }`). */
  view: MinimapRect;
  /** Margen interior efectivo en px (recortado a la mitad del marco como máximo). */
  margin: number;
  /** Escala uniforme (px de minimapa por unidad de mundo); 0 si el marco está vacío. */
  scale: number;
  offsetX: number;
  offsetY: number;
}

/** Nodo listo para pintar en el minimapa (coordenadas de mundo). */
export interface MinimapNode {
  id: string;
  parentId: string | null;
  x: number;
  y: number;
  color: string | null;
  isRoot: boolean;
}

export interface MinimapPan {
  panX: number;
  panY: number;
}

export interface MinimapHit extends MinimapPan {
  worldX: number;
  worldY: number;
}

export const MINIMAP_MARGIN = 8;
export const MINIMAP_DEFAULT_PAD = 60;

function finiteOr(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/** Rectángulo saneado: coordenadas finitas y ancho/alto ≥ 0 (si viene al revés, se endereza). */
export function normalizeRect(rect: MinimapRect | null | undefined): MinimapRect {
  const r = rect ?? { x: 0, y: 0, w: 0, h: 0 };
  let x = finiteOr(r.x, 0);
  let y = finiteOr(r.y, 0);
  let w = finiteOr(r.w, 0);
  let h = finiteOr(r.h, 0);
  if (w < 0) {
    x += w;
    w = -w;
  }
  if (h < 0) {
    y += h;
    h = -h;
  }
  return { x, y, w, h };
}

/** Nodos visibles del mapa (respeta ramas plegadas) con su marca de raíz y color. */
export function minimapNodesOf(map: EnramadaMap): MinimapNode[] {
  if (!map || !Array.isArray(map.nodes) || map.nodes.length === 0) return [];
  const root = rootOf(map);
  return visibleNodes(map).map((n) => ({
    id: n.id,
    parentId: n.parentId,
    x: finiteOr(n.x, 0),
    y: finiteOr(n.y, 0),
    color: effectiveNodeColor(map as unknown as BranchColorMap, n.id).color ?? null,
    isRoot: !!root && n.id === root.id,
  }));
}

/** Caja del mundo que envuelve los nodos visibles (vía `enramadaBounds`), finita y normalizada. */
export function minimapBoundsOf(map: EnramadaMap, pad: number = MINIMAP_DEFAULT_PAD): MinimapRect {
  const p = Math.max(0, finiteOr(pad, MINIMAP_DEFAULT_PAD));
  return normalizeRect(enramadaBounds(map, true, p));
}

/**
 * Proyección mundo→minimapa: encaja todo `world` dentro de `view` con margen
 * interior, centrado y con escala uniforme (misma en X y en Y: no deforma).
 * Rects vacíos o sin tamaño devuelven una proyección finita con `scale = 0`.
 */
export function minimapProjection(
  world: MinimapRect,
  view: MinimapRect,
  margin: number = MINIMAP_MARGIN,
): MinimapProjection {
  const w0 = normalizeRect(world);
  const v = normalizeRect(view);
  const ww = Math.max(w0.w, 1e-6);
  const wh = Math.max(w0.h, 1e-6);
  const worldRect: MinimapRect = { x: w0.x, y: w0.y, w: ww, h: wh };
  const m0 = Math.max(0, finiteOr(margin, MINIMAP_MARGIN));
  const m = Math.min(m0, v.w / 2, v.h / 2);
  const availW = Math.max(0, v.w - m * 2);
  const availH = Math.max(0, v.h - m * 2);
  const scale =
    v.w > 0 && v.h > 0 && availW > 0 && availH > 0 ? Math.min(availW / ww, availH / wh) : 0;
  const centerX = v.x + v.w / 2;
  const centerY = v.y + v.h / 2;
  const offsetX = centerX - (worldRect.x + ww / 2) * scale;
  const offsetY = centerY - (worldRect.y + wh / 2) * scale;
  return {
    world: worldRect,
    view: v,
    margin: Number.isFinite(m) ? m : 0,
    scale: Number.isFinite(scale) ? scale : 0,
    offsetX: Number.isFinite(offsetX) ? offsetX : centerX,
    offsetY: Number.isFinite(offsetY) ? offsetY : centerY,
  };
}

/** Mundo → minimapa (px del `view`). Con proyección degenerada devuelve el centro del marco. */
export function worldToMinimap(proj: MinimapProjection, wx: number, wy: number): MinimapPoint {
  const cx = proj.view.x + proj.view.w / 2;
  const cy = proj.view.y + proj.view.h / 2;
  if (!(proj.scale > 0) || !Number.isFinite(proj.scale)) return { x: finiteOr(cx, 0), y: finiteOr(cy, 0) };
  const x = finiteOr(wx, proj.world.x + proj.world.w / 2);
  const y = finiteOr(wy, proj.world.y + proj.world.h / 2);
  return { x: proj.offsetX + x * proj.scale, y: proj.offsetY + y * proj.scale };
}

/** Minimapa → mundo (inversa exacta de `worldToMinimap`). Degenerada: centro del mundo. */
export function minimapToWorld(proj: MinimapProjection, mx: number, my: number): MinimapPoint {
  const cx = proj.world.x + proj.world.w / 2;
  const cy = proj.world.y + proj.world.h / 2;
  if (!(proj.scale > 0) || !Number.isFinite(proj.scale)) return { x: finiteOr(cx, 0), y: finiteOr(cy, 0) };
  const x = finiteOr(mx, proj.view.x);
  const y = finiteOr(my, proj.view.y);
  return {
    x: (x - proj.offsetX) / proj.scale,
    y: (y - proj.offsetY) / proj.scale,
  };
}

/**
 * Rectángulo visible de la cámara en coordenadas de mundo.
 * Con `zoom <= 0`, sin tamaño de escenario o con valores no finitos devuelve
 * un rect vacío finito `{ x: 0, y: 0, w: 0, h: 0 }` (nunca NaN).
 */
export function visibleWorldRect(stageW: number, stageH: number, camera: MinimapCamera): MinimapRect {
  const w = finiteOr(stageW, 0);
  const h = finiteOr(stageH, 0);
  const zoom = finiteOr(camera?.zoom, 0);
  const panX = finiteOr(camera?.panX, 0);
  const panY = finiteOr(camera?.panY, 0);
  if (!(zoom > 0) || !(w > 0) || !(h > 0)) return { x: 0, y: 0, w: 0, h: 0 };
  const x = (-w / 2 - panX) / zoom;
  const y = (-h / 2 - panY) / zoom;
  const rw = w / zoom;
  const rh = h / zoom;
  if (![x, y, rw, rh].every(Number.isFinite)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x, y, w: rw, h: rh };
}

/** Rect de cámara (mundo) proyectado al minimapa y recortado al marco del `view`. */
export function visibleRectInMinimap(proj: MinimapProjection, rect: MinimapRect): MinimapRect {
  const r = normalizeRect(rect);
  const empty = { x: proj.view.x, y: proj.view.y, w: 0, h: 0 };
  if (!(r.w > 0) || !(r.h > 0) || !(proj.scale > 0)) return empty;
  const a = worldToMinimap(proj, r.x, r.y);
  const b = worldToMinimap(proj, r.x + r.w, r.y + r.h);
  const left = Math.max(proj.view.x, Math.min(a.x, b.x));
  const top = Math.max(proj.view.y, Math.min(a.y, b.y));
  const right = Math.min(proj.view.x + proj.view.w, Math.max(a.x, b.x));
  const bottom = Math.min(proj.view.y + proj.view.h, Math.max(a.y, b.y));
  const w = Math.max(0, right - left);
  const h = Math.max(0, bottom - top);
  if (![left, top, w, h].every(Number.isFinite)) return empty;
  return { x: left, y: top, w, h };
}

/**
 * Pan que centra el punto del mundo (wx, wy) en el escenario con el zoom dado:
 * `panX = -wx * zoom`, `panY = -wy * zoom`. Con zoom no positivo → `{ 0, 0 }`.
 */
export function panToCenter(wx: number, wy: number, zoom: number): MinimapPan {
  const x = finiteOr(wx, 0);
  const y = finiteOr(wy, 0);
  const z = finiteOr(zoom, 0);
  if (!(z > 0)) return { panX: 0, panY: 0 };
  return { panX: -x * z, panY: -y * z };
}

/**
 * Clic/arrastre en el minimapa: punto (mx, my) → punto del mundo → pan que lo
 * centra en el escenario. Todo finito aunque el minimapa esté degenerado.
 */
export function panForMinimapPoint(
  proj: MinimapProjection,
  zoom: number,
  mx: number,
  my: number,
): MinimapHit {
  const w = minimapToWorld(proj, mx, my);
  const pan = panToCenter(w.x, w.y, zoom);
  return { panX: pan.panX, panY: pan.panY, worldX: w.x, worldY: w.y };
}
