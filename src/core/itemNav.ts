/**
 * Tropikal Enramada — NAVEGACIÓN SECUENCIAL DE ÍTEMS (lógica pura, sin DOM).
 *
 * Orden de lectura del mapa para saltar al ítem anterior/siguiente o al
 * primero/último: botones ◀ ▶ de la barra flotante `NodeQuickBar` y atajos
 * Alt+Shift+←/→ e Inicio/Fin. Es el mismo preorden que la numeración/Esquema
 * (`enramadaNumberedOrder`): raíz → cada rama con sus hijos antes de la
 * siguiente. En modo Ordenado manda el orden de hermanos del documento; en
 * modo Libre los hermanos se ordenan por lectura visual (filas de arriba
 * abajo y, dentro de cada fila, de izquierda a derecha), con el orden del
 * documento como desempate estable (nunca aleatorio).
 *
 * Plegado: los descendientes de un nodo `collapsed === true` no entran en la
 * secuencia (el nodo plegado sí). La estructura irregular (huérfanos, ciclos,
 * raíces múltiples, ids repetidos) se tolera sin duplicar ni perder nodos:
 * tras el árbol de la raíz se recorren los huérfanos en orden, cada uno con
 * sus descendientes.
 *
 * También incluye el cálculo puro de visibilidad/encuadre: si la caja de un
 * nodo queda fuera del escenario (con margen), `itemNavRevealNode` devuelve el
 * pan mínimo para mostrarla; si ya está visible, `null` (no se mueve la cámara).
 */
import { enramadaNodeBox, type EnramadaNode } from "./model";

/** Modo de colocación: Ordenado (orden del documento) o Libre (lectura visual). */
export type ItemNavMode = "ordered" | "free";

/** Acción de navegación secuencial (botones ◀ ▶ y atajos de teclado). */
export type ItemNavAction = "prev" | "next" | "first" | "last";

/** Fuente mínima: vale un `EnramadaMap`, un `EnramadaDoc` o `{ nodes }`. */
export interface ItemNavDoc {
  readonly nodes: readonly EnramadaNode[];
}

export interface ItemNavOptions {
  /** "ordered" (por defecto) = orden de hermanos del documento; "free" = lectura visual. */
  mode?: ItemNavMode;
}

export interface ItemNavBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ItemNavViewport {
  zoom: number;
  panX: number;
  panY: number;
}

export interface ItemNavStage {
  w: number;
  h: number;
}

/** Pan resultante para dejar visible la caja (y su delta respecto al pan actual). */
export interface ItemNavReveal {
  dx: number;
  dy: number;
  panX: number;
  panY: number;
}

/** Tolerancia vertical (px de mundo) para agrupar hermanos en una misma fila en modo Libre. */
export const ITEM_NAV_ROW_TOL = 24;

/** Margen mínimo (px de pantalla) alrededor del nodo al revelarlo. */
export const ITEM_NAV_MARGIN = 32;

/** Normaliza el modo de colocación de la pestaña (`ui.mode`): sólo "free" es Libre. */
export function itemNavModeOf(mode: unknown): ItemNavMode {
  return mode === "free" ? "free" : "ordered";
}

interface VisualEntry {
  n: EnramadaNode;
  i: number;
  x: number;
  y: number;
}

/**
 * Orden de lectura visual de una lista de hermanos (modo Libre): filas de
 * arriba abajo (los nodos a ≤ `ITEM_NAV_ROW_TOL` px de la y de referencia de
 * la fila comparten fila) y, dentro de cada fila, de izquierda a derecha;
 * empates (misma posición) por el orden de la lista original. Determinista.
 */
function visualReadingOrder(nodes: readonly EnramadaNode[]): EnramadaNode[] {
  if (nodes.length <= 1) return nodes.slice();
  const entries: VisualEntry[] = nodes.map((n, i) => ({
    n,
    i,
    x: Number.isFinite(n.x) ? n.x : 0,
    y: Number.isFinite(n.y) ? n.y : 0,
  }));
  entries.sort((a, b) => a.y - b.y || a.x - b.x || a.i - b.i);
  const out: EnramadaNode[] = [];
  let row: VisualEntry[] = [];
  let rowY = 0;
  const flush = (): void => {
    if (row.length === 0) return;
    row.sort((a, b) => a.x - b.x || a.i - b.i);
    for (const e of row) out.push(e.n);
    row = [];
  };
  for (const e of entries) {
    if (row.length > 0 && e.y - rowY > ITEM_NAV_ROW_TOL) flush();
    if (row.length === 0) rowY = e.y;
    row.push(e);
  }
  flush();
  return out;
}

/** Lista ordenada de nodos navegables (ver cabecera del módulo). */
function itemNavNodes(doc: ItemNavDoc, opts: ItemNavOptions = {}): EnramadaNode[] {
  const raw = doc && Array.isArray(doc.nodes) ? doc.nodes : [];
  /* Sanea y deduplica ids (gana la primera aparición); conserva el orden del documento. */
  const list: EnramadaNode[] = [];
  const seen = new Set<string>();
  for (const n of raw) {
    if (!n || typeof n.id !== "string" || !n.id || seen.has(n.id)) continue;
    seen.add(n.id);
    list.push(n);
  }
  if (list.length === 0) return [];
  const free = itemNavModeOf(opts.mode) === "free";
  const byId = new Map<string, EnramadaNode>();
  for (const n of list) byId.set(n.id, n);

  /* Hijos por padre en orden de documento (el propio id o vacío no cuenta como padre). */
  const kidsByParent = new Map<string, EnramadaNode[]>();
  for (const n of list) {
    const pid = typeof n.parentId === "string" && n.parentId ? n.parentId : null;
    if (!pid || pid === n.id) continue;
    const arr = kidsByParent.get(pid);
    if (arr) arr.push(n);
    else kidsByParent.set(pid, [n]);
  }

  /* Ocultos por plegado: nodos con algún ancestro estricto `collapsed === true`
   * (cadena de padres con corte de ciclos). El nodo plegado en sí NO se oculta;
   * en un ciclo que vuelva a él se corta al revisitar el propio nodo. */
  const hidden = new Set<string>();
  for (const n of list) {
    let cur = typeof n.parentId === "string" && n.parentId ? byId.get(n.parentId) : undefined;
    const seenChain = new Set<string>([n.id]);
    let hops = 0;
    while (cur && hops++ <= list.length) {
      if (seenChain.has(cur.id)) break;
      if (cur.collapsed === true) {
        hidden.add(n.id);
        break;
      }
      seenChain.add(cur.id);
      cur = typeof cur.parentId === "string" && cur.parentId ? byId.get(cur.parentId) : undefined;
    }
  }

  const siblings = (parentId: string): EnramadaNode[] => {
    const kids = kidsByParent.get(parentId) ?? [];
    return free ? visualReadingOrder(kids) : kids;
  };

  const out: EnramadaNode[] = [];
  const placed = new Set<string>();
  /* Preorden iterativo: cada rama y todos sus hijos antes de la siguiente. */
  const walk = (start: EnramadaNode): void => {
    const stack: EnramadaNode[] = [start];
    while (stack.length > 0) {
      const cur = stack.pop() as EnramadaNode;
      if (placed.has(cur.id) || hidden.has(cur.id)) continue;
      placed.add(cur.id);
      out.push(cur);
      if (cur.collapsed === true) continue;
      const kids = siblings(cur.id);
      for (let i = kids.length - 1; i >= 0; i--) {
        const k = kids[i];
        if (!placed.has(k.id) && !hidden.has(k.id)) stack.push(k);
      }
    }
  };

  /* Raíz primaria: primer nodo con parentId null (como `rootOf`), o el primero. */
  const root = list.find((n) => n.parentId === null) ?? list[0];
  walk(root);

  /* Resto (huérfanos, raíces múltiples, ciclos): primero los que no tienen
   * padre pendiente (raíces huérfanas) con sus descendientes; luego cualquier
   * ciclo restante, entrando por su primer nodo en orden. */
  const remaining = list.filter((n) => !placed.has(n.id) && !hidden.has(n.id));
  if (remaining.length > 0) {
    const pendingIds = new Set(remaining.map((n) => n.id));
    const orderedRemaining = free ? visualReadingOrder(remaining) : remaining;
    for (const n of orderedRemaining) {
      const pid = typeof n.parentId === "string" ? n.parentId : "";
      if (!pendingIds.has(pid)) walk(n);
    }
    for (const n of orderedRemaining) {
      if (!placed.has(n.id)) walk(n);
    }
  }
  return out;
}

/**
 * Ids de los ítems navegables en orden de lectura (ver cabecera). Determinista
 * y seguro ante estructuras irregulares: cada id válido aparece como máximo una
 * vez; ningún nodo visible se pierde.
 */
export function itemNavOrder(doc: ItemNavDoc, opts: ItemNavOptions = {}): string[] {
  return itemNavNodes(doc, opts).map((n) => n.id);
}

/** Primer id navegable, o `null` si no hay ninguno. */
export function itemNavFirst(doc: ItemNavDoc, opts: ItemNavOptions = {}): string | null {
  const order = itemNavOrder(doc, opts);
  return order.length > 0 ? order[0] : null;
}

/** Último id navegable, o `null` si no hay ninguno. */
export function itemNavLast(doc: ItemNavDoc, opts: ItemNavOptions = {}): string | null {
  const order = itemNavOrder(doc, opts);
  return order.length > 0 ? order[order.length - 1] : null;
}

/**
 * Avanza `delta` posiciones desde `currentId` con ciclo continuo (después del
 * último vuelve al primero y antes del primero vuelve al último). Con un solo
 * ítem devuelve ese mismo id (la UI deshabilita los botones). Si `currentId` no
 * está en la secuencia: `delta > 0` entra por el primero y `delta < 0` por el
 * último. `null` sólo si no hay ítems navegables.
 */
export function itemNavStep(
  doc: ItemNavDoc,
  currentId: string | null | undefined,
  delta: number,
  opts: ItemNavOptions = {},
): string | null {
  const order = itemNavOrder(doc, opts);
  const n = order.length;
  if (n === 0) return null;
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  const i = typeof currentId === "string" ? order.indexOf(currentId) : -1;
  if (i < 0) {
    if (step === 0) return order[0];
    if (step > 0) return order[(step - 1) % n];
    return order[n - 1 + ((step + 1) % n)];
  }
  return order[(((i + step) % n) + n) % n];
}

/** Resuelve una acción (`prev`/`next`/`first`/`last`) al id destino (o `null`). */
export function itemNavTarget(
  doc: ItemNavDoc,
  currentId: string | null | undefined,
  action: ItemNavAction,
  opts: ItemNavOptions = {},
): string | null {
  if (action === "first") return itemNavFirst(doc, opts);
  if (action === "last") return itemNavLast(doc, opts);
  return itemNavStep(doc, currentId, action === "next" ? 1 : -1, opts);
}

/** Caja del nodo en px locales del escenario, o `null` si los datos no son válidos. */
export function itemNavViewportBox(
  box: ItemNavBox,
  viewport: ItemNavViewport,
  stage: ItemNavStage,
): { left: number; top: number; right: number; bottom: number } | null {
  if (!box || !viewport || !stage) return null;
  const vals = [box.x, box.y, box.w, box.h, viewport.zoom, viewport.panX, viewport.panY, stage.w, stage.h];
  if (!vals.every((v) => typeof v === "number" && Number.isFinite(v))) return null;
  if (viewport.zoom <= 0 || stage.w < 40 || stage.h < 40) return null;
  const left = stage.w / 2 + viewport.panX + box.x * viewport.zoom;
  const top = stage.h / 2 + viewport.panY + box.y * viewport.zoom;
  return {
    left,
    top,
    right: left + box.w * viewport.zoom,
    bottom: top + box.h * viewport.zoom,
  };
}

function itemNavMargins(stage: ItemNavStage, margin: number): { mx: number; my: number } {
  const m = Number.isFinite(margin) && margin > 0 ? margin : 0;
  return {
    mx: Math.min(m, Math.max(0, (stage.w - 32) / 2)),
    my: Math.min(m, Math.max(0, (stage.h - 32) / 2)),
  };
}

/**
 * ¿La caja del nodo está completamente visible dentro del escenario con al
 * menos `margin` px de margen por lado? (cajas más grandes que el área útil
 * cuentan como no visibles). `false` si el escenario/zoom no son medibles.
 */
export function itemNavBoxVisible(
  box: ItemNavBox,
  viewport: ItemNavViewport,
  stage: ItemNavStage,
  margin = ITEM_NAV_MARGIN,
): boolean {
  const screen = itemNavViewportBox(box, viewport, stage);
  if (!screen) return false;
  const { mx, my } = itemNavMargins(stage, margin);
  return (
    screen.left >= mx - 0.01 &&
    screen.right <= stage.w - mx + 0.01 &&
    screen.top >= my - 0.01 &&
    screen.bottom <= stage.h - my + 0.01
  );
}

/**
 * Pan necesario para mostrar la caja con margen: `null` si ya está visible
 * (no hay que mover la cámara) o si el escenario/zoom no son medibles. Si la
 * caja no cabe entera en el área útil, la centra en ese eje; si no, aplica el
 * desplazamiento mínimo para meterla dentro del margen (sin cambiar el zoom).
 */
export function itemNavRevealDelta(
  box: ItemNavBox,
  viewport: ItemNavViewport,
  stage: ItemNavStage,
  margin = ITEM_NAV_MARGIN,
): ItemNavReveal | null {
  const screen = itemNavViewportBox(box, viewport, stage);
  if (!screen) return null;
  const { mx, my } = itemNavMargins(stage, margin);
  const bw = screen.right - screen.left;
  const bh = screen.bottom - screen.top;
  let dx = 0;
  let dy = 0;
  if (bw > stage.w - 2 * mx) dx = stage.w / 2 - (screen.left + screen.right) / 2;
  else if (screen.left < mx) dx = mx - screen.left;
  else if (screen.right > stage.w - mx) dx = stage.w - mx - screen.right;
  if (bh > stage.h - 2 * my) dy = stage.h / 2 - (screen.top + screen.bottom) / 2;
  else if (screen.top < my) dy = my - screen.top;
  else if (screen.bottom > stage.h - my) dy = stage.h - my - screen.bottom;
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return null;
  return { dx, dy, panX: viewport.panX + dx, panY: viewport.panY + dy };
}

/** Caja real del nodo (`enramadaNodeBox`) evaluada contra el escenario. */
export function itemNavNodeVisible(
  node: EnramadaNode,
  isRoot: boolean,
  viewport: ItemNavViewport,
  stage: ItemNavStage,
  margin = ITEM_NAV_MARGIN,
): boolean {
  return itemNavBoxVisible(enramadaNodeBox(node, isRoot), viewport, stage, margin);
}

/** Como `itemNavRevealDelta` pero partiendo del nodo (calcula su caja real). */
export function itemNavRevealNode(
  node: EnramadaNode,
  isRoot: boolean,
  viewport: ItemNavViewport,
  stage: ItemNavStage,
  margin = ITEM_NAV_MARGIN,
): ItemNavReveal | null {
  return itemNavRevealDelta(enramadaNodeBox(node, isRoot), viewport, stage, margin);
}
