





import {
  enramadaNodeBox,
  nodeById,
  rootOf,
  type EnramadaBounds,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";
import { cleanEnramadaBreakdown, type EnramadaBreakdownItem } from "./breakdownModel";
import type { BreakdownIconId } from "./breakdownIcons";

/** Duración base de cada ítem del despliegue (ms) a velocidad 1×. Los ítems
 *  entran en cascada estricta: cada uno termina antes de que empiece el
 *  siguiente (~240 ms por ítem: 4 ítems ≈ 0.96 s). */
export const ENRAMADA_BREAKDOWN_ITEM_MS = 240;
/** Paso vertical entre filas (px de mundo). */
export const BREAKDOWN_ROW_PITCH = 31;
/** Alto del chip (icono + etiqueta). */
export const BREAKDOWN_CHIP_H = 24;
/** Radio de la burbuja del icono. */
export const BREAKDOWN_ICON_R = 9.2;
/** Largo del bracito desde el borde del nodo hasta el chip. */
export const BREAKDOWN_ARM = 24;
export const BREAKDOWN_FONT_SIZE = 12.5;
/** Familia tipográfica REAL de la etiqueta del chip (canvas y overlay in-place). */
export const BREAKDOWN_FONT_STACK = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
const CHIP_PAD = 4;
const ICON_GAP = 5.5;
const TEXT_PAD = 9;

export interface BreakdownMeasure {
  (text: string, fontSize: number): number;
}

/** Medida REAL con canvas (idéntica al renderer) para hit-testing y overlays. */
export function breakdownMeasureWith(ctx: CanvasRenderingContext2D): BreakdownMeasure {
  return (text: string, fontSize: number): number => {
    try {
      ctx.font = `600 ${fontSize}px ${BREAKDOWN_FONT_STACK}`;
      const m = ctx.measureText(text);
      if (m && Number.isFinite(m.width)) return Math.max(18, m.width);
    } catch {
      // contexto mínimo
    }
    return estimateBreakdownTextWidth(text, fontSize);
  };
}

/** Ancho aproximado de texto (determinista; las cámaras y pruebas no tienen canvas). */
export function estimateBreakdownTextWidth(text: string, fontSize = BREAKDOWN_FONT_SIZE): number {
  const s = String(text ?? "");
  const scale = fontSize / BREAKDOWN_FONT_SIZE;
  // Aproximación generosa (sin fuentes reales): letras normales ~6.5 px, mayúsculas/anchas ~7.4.
  let w = 0;
  for (const ch of s) {
    if (ch === " ") w += 3.6;
    else if (/[A-Z0-9ÁÉÍÓÚÑÜ]/.test(ch)) w += 7.4;
    else if (/[ilíì!.,:;'|]/.test(ch)) w += 3.4;
    else if (/[mwMW@]/.test(ch)) w += 8.6;
    else w += 6.4;
  }
  return Math.max(18, w * scale);
}

export interface BreakdownArm {
  /** Anclaje en el borde del nodo (coords locales al centro del nodo). */
  ax: number;
  ay: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  /** Fin del bracito (borde de la burbuja del icono). */
  ex: number;
  ey: number;
}

export interface BreakdownRowLayout {
  index: number;
  text: string;
  icon: BreakdownIconId;
  /** Centro de la burbuja del icono (local). */
  bx: number;
  by: number;
  /** Chip completo (local): fondo, burbuja y etiqueta. */
  chip: { x: number; y: number; w: number; h: number };
  /** Bracito curvo nodo → burbuja (local). */
  arm: BreakdownArm;
}

export interface BreakdownLayout {
  /** +1 = ramas a la derecha del nodo; -1 = a la izquierda. */
  side: 1 | -1;
  rows: BreakdownRowLayout[];
  /** Caja local (relativa al centro del nodo) que ocupa nodo + desglose. */
  local: EnramadaBounds;
  /** Caja en coordenadas de mundo (nodo + desglose), para cámaras y encuadres. */
  bounds: EnramadaBounds;
  rowPitch: number;
  chipH: number;
  iconR: number;
}

/** Desglose saneado del nodo, o null si no tiene. */
export function nodeBreakdownOf(node: EnramadaNode | null | undefined): EnramadaBreakdownItem[] | null {
  if (!node) return null;
  return cleanEnramadaBreakdown((node as unknown as { breakdown?: unknown }).breakdown) ?? null;
}

/**
 * Lado libre del nodo: opuesto al padre (hacia fuera del árbol); en la raíz o
 * cuando el padre está en la misma vertical, el lado con menos hijos visibles.
 */
export function breakdownSideFor(map: EnramadaMap, node: EnramadaNode): 1 | -1 {
  const parent = node.parentId ? nodeById(map, node.parentId) : null;
  if (parent && Math.abs(parent.x - node.x) > 4) return node.x >= parent.x ? 1 : -1;
  let right = 0;
  let left = 0;
  for (const other of map.nodes) {
    if (other.parentId !== node.id) continue;
    if (other.x > node.x + 4) right++;
    else if (other.x < node.x - 4) left++;
  }
  return right <= left ? 1 : -1;
}

/** Geometría completa del desglose de un nodo (null si no tiene ítems). */
export function breakdownLayoutForNode(
  map: EnramadaMap,
  node: EnramadaNode,
  measure: BreakdownMeasure = estimateBreakdownTextWidth,
): BreakdownLayout | null {
  const items = nodeBreakdownOf(node);
  if (!items || items.length === 0) return null;
  const root = rootOf(map);
  const isRoot = !!root && root.id === node.id;
  const box = enramadaNodeBox(node, isRoot);
  const side = breakdownSideFor(map, node);
  const n = items.length;
  const rowPitch = BREAKDOWN_ROW_PITCH;
  const chipH = BREAKDOWN_CHIP_H;
  const iconR = BREAKDOWN_ICON_R;
  const rows: BreakdownRowLayout[] = [];
  let minX = -box.w / 2;
  let maxX = box.w / 2;
  let minY = -box.h / 2;
  let maxY = box.h / 2;
  const anchorRange = Math.min(box.h * 0.3, 24);

  for (let i = 0; i < n; i++) {
    const it = items[i];
    const by = (i - (n - 1) / 2) * rowPitch;
    const textW = Math.max(18, Number.isFinite(measure(it.text, BREAKDOWN_FONT_SIZE)) ? measure(it.text, BREAKDOWN_FONT_SIZE) : estimateBreakdownTextWidth(it.text));
    const chipW = Math.ceil(CHIP_PAD + iconR * 2 + ICON_GAP + textW + TEXT_PAD);
    const chipX = side > 0 ? box.w / 2 + BREAKDOWN_ARM : -(box.w / 2 + BREAKDOWN_ARM + chipW);
    const chipY = by - chipH / 2;
    const bx = side > 0 ? chipX + CHIP_PAD + iconR : chipX + chipW - CHIP_PAD - iconR;
    const ax = side * (box.w / 2 - 1);
    const ay = Math.max(-anchorRange, Math.min(anchorRange, by * 0.32));
    const ex = bx - side * (iconR + 1.4);
    const ey = by;
    const c1x = ax + side * BREAKDOWN_ARM * 0.55;
    const c1y = ay;
    const c2x = ex - side * Math.min(10, BREAKDOWN_ARM * 0.45);
    const c2y = by;
    rows.push({
      index: i,
      text: it.text,
      icon: it.icon,
      bx,
      by,
      chip: { x: chipX, y: chipY, w: chipW, h: chipH },
      arm: { ax, ay, c1x, c1y, c2x, c2y, ex, ey },
    });
    minX = Math.min(minX, chipX);
    maxX = Math.max(maxX, chipX + chipW);
    minY = Math.min(minY, chipY);
    maxY = Math.max(maxY, chipY + chipH);
  }
  const pad = 7;
  const local: EnramadaBounds = {
    x: minX - pad,
    y: minY - pad,
    w: maxX - minX + pad * 2,
    h: maxY - minY + pad * 2,
  };
  return {
    side,
    rows,
    local,
    bounds: { x: node.x + local.x, y: node.y + local.y, w: local.w, h: local.h },
    rowPitch,
    chipH,
    iconR,
  };
}

/** Caja de mundo del nodo + su desglose (si tiene); si no, la caja del nodo. */
export function breakdownAwareNodeBounds(map: EnramadaMap, node: EnramadaNode): EnramadaBounds {
  const bd = breakdownLayoutForNode(map, node);
  if (bd) return bd.bounds;
  const root = rootOf(map);
  const box = enramadaNodeBox(node, !!root && root.id === node.id);
  return { x: box.x, y: box.y, w: box.w, h: box.h };
}

/** Une dos cajas (para cámaras que encuadran varios nodos). */
export function unionBounds(a: EnramadaBounds, b: EnramadaBounds): EnramadaBounds {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}



export function breakdownSpeedScale(speed = 1): number {
  const sp = typeof speed === "number" && Number.isFinite(speed) && speed > 0 ? speed : 1;
  return Math.min(1.25, Math.max(0.7, 1 / sp));
}

/** Duración total (ms) del despliegue en cascada para `count` ítems. */
export function breakdownRevealMs(count: number, speed = 1): number {
  const n = Math.max(1, Math.min(8, Math.round(Number.isFinite(count) ? count : 1)));
  return Math.max(1, Math.round(n * ENRAMADA_BREAKDOWN_ITEM_MS * breakdownSpeedScale(speed)));
}

/**
 * Avance (0..1) de la fila `index` para un `progress` global 0..1: cascada
 * estricta uno por uno; cada fila ocupa su propia franja [i/n, (i+1)/n] y
 * termina antes de que arranque la siguiente.
 */
export function breakdownRowProgress(progress: number, index: number, count: number): number {
  const p = clamp01(Number.isFinite(progress) ? progress : 0);
  const n = Math.max(1, Math.min(8, Math.floor(Number.isFinite(count) ? count : 1)));
  const i = Math.max(0, Math.min(n - 1, Math.floor(Number.isFinite(index) ? index : 0)));
  return clamp01(p * n - i);
}

/** Easing del bracito (crecimiento suave). */
export function breakdownEaseOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

/** Easing con ligero rebote para la burbuja/icono. */
export function breakdownEaseOutBack(t: number): number {
  const u = clamp01(t);
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
}

/** Punto de la curva cúbica del bracito en t 0..1. */
export function breakdownArmPoint(arm: BreakdownArm, t: number): { x: number; y: number } {
  const u = clamp01(t);
  const v = 1 - u;
  const a = v * v * v;
  const b = 3 * v * v * u;
  const c = 3 * v * u * u;
  const d = u * u * u;
  return {
    x: a * arm.ax + b * arm.c1x + c * arm.c2x + d * arm.ex,
    y: a * arm.ay + b * arm.c1y + c * arm.c2y + d * arm.ey,
  };
}
