/**
 * Lógica pura de edición SmartArt (sin DOM ni React).
 *
 * La comparten `smartArtLive.ts` (reflujo con identidad visual al reordenar o
 * cambiar ítems) y `Stage.tsx` (overlays por ítem que siguen la escena viva,
 * invalidación de la edición en línea). La sonda `tool/verify_smartart_edit.ts`
 * la importa directamente.
 */
import {
  SMART_ART_MAX_ITEMS,
  SMART_ART_MAX_SUB,
  SMART_ART_MAX_TEXT,
  smartArtItemRects,
  type SmartArtItem,
  type SmartArtLayout,
  type SmartArtRect,
} from "./smartArt";
import { isSmartArtPhysicsLayout } from "./smartArtPhysics";

export interface SmartArtItemLike {
  text: string;
  sub?: string;
}

/** Clave de identidad visual de un ítem: texto + subtítulo. */
export function smartArtItemKey(it: SmartArtItemLike | null | undefined): string {
  const text = it && typeof it.text === "string" ? it.text : "";
  const sub = it && typeof it.sub === "string" ? it.sub : "";
  return `${text}\u0000${sub}`;
}

/** Claves de identidad de una lista de ítems (como mucho `limit`, por defecto 8). */
export function smartArtItemKeys(
  items: readonly SmartArtItemLike[] | null | undefined,
  limit = SMART_ART_MAX_ITEMS,
): string[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const max = Math.max(0, Math.min(Math.floor(limit), items.length));
  const out: string[] = [];
  for (let i = 0; i < max; i++) out.push(smartArtItemKey(items[i]));
  return out;
}

/**
 * Empareja claves nuevas con índices viejos: primero la misma posición (un
 * ítem editado en su sitio no se mueve) y después la primera clave igual aún
 * sin usar. `-1` = sin pareja. Determinista.
 */
export function matchSmartArtKeys(prevKeys: readonly string[], nextKeys: readonly string[]): number[] {
  const used: boolean[] = new Array(prevKeys.length).fill(false);
  const match: number[] = new Array(nextKeys.length).fill(-1);
  for (let i = 0; i < nextKeys.length; i++) {
    if (i < prevKeys.length && prevKeys[i] === nextKeys[i]) {
      match[i] = i;
      used[i] = true;
    }
  }
  for (let i = 0; i < nextKeys.length; i++) {
    if (match[i] >= 0) continue;
    const key = nextKeys[i];
    for (let j = 0; j < prevKeys.length; j++) {
      if (!used[j] && prevKeys[j] === key) {
        match[i] = j;
        used[j] = true;
        break;
      }
    }
  }
  return match;
}

/**
 * ¿La lista cambió de orden? Misma cantidad de ítems y al menos dos ítems
 * emparejados ocupan una posición distinta (un simple cambio de texto en su
 * sitio no cuenta: no reinicia la física).
 */
export function smartArtKeysReordered(prevKeys: readonly string[], nextKeys: readonly string[]): boolean {
  if (prevKeys.length !== nextKeys.length || prevKeys.length < 2) return false;
  const match = matchSmartArtKeys(prevKeys, nextKeys);
  let moved = 0;
  for (let i = 0; i < match.length; i++) {
    if (match[i] >= 0 && match[i] !== i) {
      moved++;
      if (moved >= 2) return true;
    }
  }
  return false;
}

/** Variante de `smartArtKeysReordered` que toma ítems `{text, sub}`. */
export function smartArtItemsReordered(
  prev: readonly SmartArtItemLike[] | null | undefined,
  next: readonly SmartArtItemLike[] | null | undefined,
  limit = SMART_ART_MAX_ITEMS,
): boolean {
  return smartArtKeysReordered(smartArtItemKeys(prev, limit), smartArtItemKeys(next, limit));
}

/**
 * Reordena los rects previos (indexados por el orden viejo) al orden nuevo
 * según la identidad text+sub de cada ítem: cada ítem conserva el centro que
 * tenía. Si un ítem nuevo no tiene pareja se usa el rect previo de su mismo
 * índice (fallback por índice); si tampoco existe queda `undefined` para que
 * el motor lo inicialice como ítem nuevo. No muta la entrada. `null` si no hay
 * rects previos.
 */
export function mapSmartArtPrevRectsByKeys(
  prevKeys: readonly string[] | null | undefined,
  nextKeys: readonly string[],
  prevRects: readonly SmartArtRect[] | null | undefined,
): Array<SmartArtRect | undefined> | null {
  if (!prevRects || prevRects.length === 0) return null;
  const p = prevRects;
  const match =
    prevKeys && prevKeys.length > 0
      ? matchSmartArtKeys(prevKeys, nextKeys)
      : new Array<number>(nextKeys.length).fill(-1);
  const out: Array<SmartArtRect | undefined> = new Array(nextKeys.length);
  for (let i = 0; i < nextKeys.length; i++) {
    const idx = match[i] ?? -1;
    const hit = idx >= 0 && idx < p.length ? p[idx] : null;
    const fallback = i < p.length ? p[i] : null;
    const r = hit ?? fallback;
    out[i] = r ? { x: r.x, y: r.y, w: r.w, h: r.h } : undefined;
  }
  return out;
}

/** Variante de `mapSmartArtPrevRectsByKeys` que toma ítems `{text, sub}`. */
export function mapSmartArtPrevRects(
  prevItems: readonly SmartArtItemLike[] | null | undefined,
  nextItems: readonly SmartArtItemLike[] | null | undefined,
  prevRects: readonly SmartArtRect[] | null | undefined,
  limit = SMART_ART_MAX_ITEMS,
): Array<SmartArtRect | undefined> | null {
  return mapSmartArtPrevRectsByKeys(
    prevItems ? smartArtItemKeys(prevItems, limit) : null,
    smartArtItemKeys(nextItems, limit),
    prevRects,
  );
}

/** Firma estructural de un SmartArt en edición (layout, caja, posición e ítems). */
export function smartArtEditSignature(
  layout: string,
  keys: readonly string[],
  w: number,
  h: number,
  x = 0,
  y = 0,
): string {
  return `${layout}|${w}x${h}|${x},${y}|${keys.join("\u0002")}`;
}

function finiteRect(r: SmartArtRect | null | undefined): r is SmartArtRect {
  return (
    !!r &&
    Number.isFinite(r.x) &&
    Number.isFinite(r.y) &&
    Number.isFinite(r.w) &&
    Number.isFinite(r.h) &&
    r.w > 0 &&
    r.h > 0
  );
}

/**
 * Rects vivos del renderer si son válidos y tienen la longitud esperada (solo
 * para layouts físicos); si no, los canónicos asentados de `smartArtItemRects`.
 */
export function resolveSmartArtItemRects(
  layout: SmartArtLayout,
  w: number,
  h: number,
  count: number,
  live?: readonly SmartArtRect[] | null,
): SmartArtRect[] {
  const n = Math.max(0, Math.min(SMART_ART_MAX_ITEMS, Math.floor(Number.isFinite(count) ? count : 0)));
  if (n === 0) return [];
  if (
    isSmartArtPhysicsLayout(layout) &&
    live &&
    live.length === n &&
    live.every((r) => finiteRect(r))
  ) {
    return live.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
  }
  return smartArtItemRects(layout, w, h, n);
}

/** Encuadre necesario para llevar un rect local del nodo a px de `.smart-handles`. */
export interface SmartArtOverlayFrame {
  stageW: number;
  stageH: number;
  panX: number;
  panY: number;
  zoom: number;
  nodeX: number;
  nodeY: number;
  screenLeft: number;
  screenTop: number;
}

/** Posición local (px) del botón «×» de un ítem: esquina superior derecha de su rect. */
export function smartArtItemToolPoint(r: SmartArtRect, f: SmartArtOverlayFrame): { left: number; top: number } {
  return {
    left: f.stageW / 2 + f.panX + (f.nodeX + r.x + r.w) * f.zoom - f.screenLeft,
    top: f.stageH / 2 + f.panY + (f.nodeY + r.y) * f.zoom - f.screenTop,
  };
}

/**
 * Índice del ítem cuyo rect (coordenadas locales del nodo) contiene el punto,
 * o -1. Con rects solapados (Venn) gana el de centro proporcionalmente más
 * cercano; `slack` amplía el área de tolerancia en las cuatro direcciones.
 */
export function smartArtItemIndexAt(
  rects: readonly SmartArtRect[] | null | undefined,
  lx: number,
  ly: number,
  slack = 0,
): number {
  if (!Array.isArray(rects) || rects.length === 0) return -1;
  if (!Number.isFinite(lx) || !Number.isFinite(ly)) return -1;
  const s = Number.isFinite(slack) && slack > 0 ? slack : 0;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (!finiteRect(r)) continue;
    if (lx < r.x - s || lx > r.x + r.w + s || ly < r.y - s || ly > r.y + r.h + s) continue;
    const nx = (lx - (r.x + r.w / 2)) / r.w;
    const ny = (ly - (r.y + r.h / 2)) / r.h;
    const d = Math.hypot(nx, ny);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/**
 * Índice destino al soltar un arrastre en (lx, ly), usando los huecos
 * canónicos del layout: devuelve el hueco cuyo rect contiene el punto (con
 * `slack`), o `from` si cae en el mismo / fuera / en un índice inválido.
 */
export function smartArtDropIndexAt(
  layout: SmartArtLayout,
  w: number,
  h: number,
  count: number,
  lx: number,
  ly: number,
  from: number,
  slack = 10,
): number {
  if (!Number.isInteger(from) || from < 0 || from >= count) return from;
  const rects = smartArtItemRects(layout, w, h, count);
  const hit = smartArtItemIndexAt(rects, lx, ly, slack);
  return hit >= 0 && hit < count ? hit : from;
}

/** Mueve un ítem de `from` a `to` (desplazando el resto), sin mutar la entrada. */
export function moveSmartArtItem<T>(items: readonly T[], from: number, to: number): T[] {
  const out = items.slice();
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= out.length || to < 0 || to >= out.length || from === to) {
    return out;
  }
  const [moved] = out.splice(from, 1);
  out.splice(to, 0, moved);
  return out;
}

/**
 * Normaliza lo tecleado en el editor en línea de un ítem (título + detalle):
 * colapsa espacios, recorta a los máximos y omite `sub` si queda vacío.
 * Misma semántica que `cleanItem` de `smartArt.ts`.
 */
export function normalizeSmartArtItemEdit(text: unknown, sub: unknown): SmartArtItem {
  const t = typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, SMART_ART_MAX_TEXT) : "";
  const s = typeof sub === "string" ? sub.replace(/\s+/g, " ").trim().slice(0, SMART_ART_MAX_SUB) : "";
  if (!s) return { text: t };
  return { text: t || s, sub: s };
}
