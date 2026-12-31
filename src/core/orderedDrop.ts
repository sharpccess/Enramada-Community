/**
 * Resolución visual del soltado en modo ORDENADO (MindManager):
 *  - Sobre la caja de un nodo visible (hermano o de otro padre, da igual):
 *    bandas universales 30/40/30 por altura — banda SUPERIOR (~30 %) =
 *    reordenar ANTES del nodo destino, banda INFERIOR (~30 %) = DESPUÉS
 *    (ambas en el padre de ese destino), banda CENTRAL (~40 %) = hacer
 *    HIJO del nodo destino (entra como último hijo). La raíz no tiene
 *    bandas: toda su caja = hijo de la raíz.
 *  - Huecos verticales entre filas: insertan en ese hueco exacto como
 *    hermano de esos hijos (hereda su padre), igual que antes.
 *  - Un destino dentro del subárbol arrastrado (o el propio nodo) nunca es
 *    candidato: se excluye del hit directo y de los huecos.
 *  - Devuelve también la línea de inserción (mundo) que pinta el renderer;
 *    en modo «hijo» es null (el renderer pinta halo del padre + chip + fantasma).
 * Puro y determinista: sin DOM ni relojes.
 */
import { appendNodesAsChildren, enramadaNodeBox, moveNodesBy, nodeById, orderedDragRoots, reorderNodesAt, rootOf, subtreeIds, type EnramadaMap, type EnramadaNode } from "./model";

export interface OrderedDropLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Reparto vertical de la caja de un nodo destino en modo Ordenado:
 *  rel < before → antes; rel > after → después; entre ambos → hijo. */
export const ORDERED_DROP_BAND = { before: 0.3, after: 0.7 } as const;

export interface OrderedDropResult {
  kind: "before" | "after" | "child";
  /** Destino: hermano de referencia (before/after) o padre (child). */
  targetId: string;
  /** Padre resultante del nodo arrastrado. */
  parentId: string;
  /** Línea guía entre filas (null cuando es «hijo de»: banda central o raíz). */
  line: OrderedDropLine | null;
}

interface VisBox {
  node: EnramadaNode;
  x: number;
  y: number;
  w: number;
  h: number;
}

function visibleBoxes(map: EnramadaMap, exclude: Set<string>): VisBox[] {
  const root = rootOf(map);
  if (!root) return [];
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (!n.parentId) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n);
    else kids.set(n.parentId, [n]);
  }
  const hidden = new Set<string>();
  const mark = (id: string, seen: Set<string>): void => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const k of kids.get(id) ?? []) {
      hidden.add(k.id);
      mark(k.id, seen);
    }
  };
  for (const n of map.nodes) if (n.collapsed === true) mark(n.id, new Set());
  const out: VisBox[] = [];
  for (const n of map.nodes) {
    if (hidden.has(n.id) || exclude.has(n.id)) continue;
    const b = enramadaNodeBox(n, n.id === root.id);
    out.push({ node: n, x: b.x, y: b.y, w: b.w, h: b.h });
  }
  return out;
}

export function resolveOrderedDrop(
  map: EnramadaMap,
  dragIds: readonly string[],
  pt: { x: number; y: number },
): OrderedDropResult | null {
  const roots = orderedDragRoots(map, dragIds);
  if (roots.length === 0) return null;
  const root = rootOf(map);
  if (!root) return null;
  const excluded = new Set<string>();
  for (const r of roots) for (const id of subtreeIds(map, r.id)) excluded.add(id);
  const boxes = visibleBoxes(map, excluded);
  if (boxes.length === 0) return null;
  const boxOf = new Map(boxes.map((b) => [b.node.id, b] as const));
  const rootBox = boxOf.get(root.id) ?? null;

  const lineForSibling = (parentId: string, b: VisBox, before: boolean): OrderedDropLine => {
    const sibs = boxes.filter((v) => v.node.parentId === parentId);
    const minX = Math.min(...sibs.map((s) => s.x));
    const maxX = Math.max(...sibs.map((s) => s.x + s.w));
    const gap = parentId === root.id ? 8 : 7;
    const y = before ? b.y - gap : b.y + b.h + gap;
    return { x1: minX - 22, y1: y, x2: maxX + 22, y2: y };
  };

  /* 1) Cursor sobre un nodo visible (el más pequeño que lo contenga). Los
   *    nodos del subárbol arrastrado no están en `boxes`: nunca son destino. */
  let hit: VisBox | null = null;
  for (const b of boxes) {
    if (pt.x < b.x || pt.x > b.x + b.w || pt.y < b.y || pt.y > b.y + b.h) continue;
    if (!hit || b.w * b.h < hit.w * hit.h) hit = b;
  }
  if (hit) {
    const cand = hit.node;
    /* La raíz no tiene bandas: toda su caja = hijo de la raíz. */
    if (cand.id === root.id) {
      return { kind: "child", targetId: root.id, parentId: root.id, line: null };
    }
    const candParent = cand.parentId as string;
    const rel = (pt.y - hit.y) / Math.max(1, hit.h);
    /* Bandas universales 30/40/30, igual entre hermanos que entre padres
     * distintos: arriba = antes, abajo = después, centro = hijo del destino. */
    if (rel < ORDERED_DROP_BAND.before) {
      return { kind: "before", targetId: cand.id, parentId: candParent, line: lineForSibling(candParent, hit, true) };
    }
    if (rel > ORDERED_DROP_BAND.after) {
      return { kind: "after", targetId: cand.id, parentId: candParent, line: lineForSibling(candParent, hit, false) };
    }
    return { kind: "child", targetId: cand.id, parentId: cand.id, line: null };
  }

  /* 2) Cursor en el vacío: hueco más cercano en la secuencia de hijos de algún
   *    padre visible (columnas de hijos; tolerancia horizontal y vertical). */
  const byParent = new Map<string, VisBox[]>();
  for (const b of boxes) {
    const pid = b.node.parentId;
    if (!pid) continue;
    if (pid !== root.id && !boxOf.has(pid)) continue;
    const list = byParent.get(pid);
    if (list) list.push(b);
    else byParent.set(pid, [b]);
  }
  interface Gap {
    parentId: string;
    kind: "before" | "after";
    targetId: string;
    line: OrderedDropLine;
    score: number;
  }
  let best: Gap | null = null;
  for (const [pid, raw] of byParent) {
    if (raw.length === 0) continue;
    const rows = raw.slice().sort((a, b) => a.y - b.y);
    const minX = Math.min(...rows.map((r) => r.x));
    const maxX = Math.max(...rows.map((r) => r.x + r.w));
    const padX = 86;
    if (pt.x < minX - padX || pt.x > maxX + padX) continue;
    const top = rows[0];
    const last = rows[rows.length - 1];
    if (pt.y < top.y - 42 || pt.y > last.y + last.h + 42) continue;
    const x1 = minX - 22;
    const x2 = maxX + 22;
    const colCx = (minX + maxX) / 2;
    const hDist = Math.max(0, Math.abs(pt.x - colCx) - (maxX - minX) / 2);
    const consider = (y: number, kind: "before" | "after", targetId: string): void => {
      const line: OrderedDropLine = { x1, y1: y, x2, y2: y };
      const score = Math.abs(pt.y - y) + hDist * 0.55;
      if (!best || score < best.score) best = { parentId: pid, kind, targetId, line, score };
    };
    consider(top.y - 7, "before", top.node.id);
    for (let i = 1; i < rows.length; i++) {
      const prev = rows[i - 1];
      const cur = rows[i];
      consider((prev.y + prev.h + cur.y) / 2, "before", cur.node.id);
    }
    consider(last.y + last.h + 7, "after", last.node.id);
  }
  if (best) {
    const g = best as Gap;
    return { kind: g.kind, targetId: g.targetId, parentId: g.parentId, line: g.line };
  }
  /* 3) Cerca de la raíz (fuera de su caja): también hija de la raíz. */
  if (rootBox) {
    const dist = Math.hypot(pt.x - rootBox.x, pt.y - rootBox.y);
    if (dist < 180) return { kind: "child", targetId: root.id, parentId: root.id, line: null };
  }
  return null;
}

/** Aplica el resultado visual al mapa (para el fantasma/ghost y el drop real):
 *  «child» reparenta el bloque como últimos hijos del padre destino (y lo
 *  despliega si estaba plegado); before/after reordena como hermanos. */
export function applyOrderedDrop(
  map: EnramadaMap,
  dragIds: readonly string[],
  res: OrderedDropResult,
): EnramadaMap | null {
  if (res.kind === "child") return appendNodesAsChildren(map, dragIds, res.parentId);
  const out = reorderNodesAt(map, dragIds, res.targetId, res.kind);
  return out === map ? map : out;
}


/**
 * Modo ESTRUCTURADO (híbrido): aplica el mismo destino que Ordenado
 * (reordenar antes/después o reparentar como último hijo) SIN reacomodo
 * global, y conserva la colocación manual: todo el bloque arrastrado queda
 * desplazado para que el nodo ancla caiga en (x,y). Sin destino ordenado
 * válido sólo mueve libremente el bloque. No toca el orden de hermanos al
 * mover en vacío. Devuelve null si nada cambia.
 */
export function applyOrderedDropManual(
  map: EnramadaMap,
  dragIds: readonly string[],
  anchorId: string,
  x: number,
  y: number,
  targetId: string | null | undefined,
  place?: "child" | "before" | "after",
): EnramadaMap | null {
  const anchor = nodeById(map, anchorId);
  if (!anchor) return null;
  let res: OrderedDropResult | null = null;
  if (targetId && !dragIds.includes(targetId)) {
    const target = nodeById(map, targetId);
    if (target) {
      const kind: OrderedDropResult["kind"] = place === "before" || place === "after" ? place : "child";
      res = {
        kind,
        targetId: target.id,
        parentId: kind === "child" ? target.id : (target.parentId ?? target.id),
        line: null,
      };
    }
  }
  let base = map;
  if (res) {
    const applied = applyOrderedDrop(map, dragIds, res);
    if (applied) base = applied;
  }
  const dx = x - anchor.x;
  const dy = y - anchor.y;
  const out =
    Number.isFinite(dx) && Number.isFinite(dy) && (dx !== 0 || dy !== 0)
      ? moveNodesBy(base, dragIds, dx, dy)
      : base;
  return out === map ? null : out;
}

/* ------------------------------------------------------------------ */
/* Colocación local al reparentar entre ramas                          */
/* ------------------------------------------------------------------ */

import { autoLayoutForMap, type EnramadaLayout } from "./layout";
import { enramadaNodeBox as localNodeBox, rootOf as localRootOf, subtreeIds as localSubtreeIds } from "./model";

const LOCAL_WORLD_LIMIT = 20000;
const localRound1 = (n: number): number => Math.round(n * 10) / 10;
const localClamp = (n: number, lo: number, hi: number): number => (n < lo ? lo : n > hi ? hi : n);

interface LocalBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SubtreeBBox {
  /** Desplazamientos relativos al CENTRO de la raíz del subárbol. */
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
}

function localNodeVisibleSet(map: EnramadaMap): Set<string> {
  const hidden = new Set<string>();
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (!n.parentId) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n);
    else kids.set(n.parentId, [n]);
  }
  const mark = (id: string): void => {
    for (const k of kids.get(id) ?? []) {
      if (hidden.has(k.id)) continue;
      hidden.add(k.id);
      mark(k.id);
    }
  };
  for (const n of map.nodes) if (n.collapsed === true) mark(n.id);
  return hidden;
}

function localBoxOverlaps(a: LocalBox, b: LocalBox, margin: number): boolean {
  return a.x < b.x + b.w + margin && a.x + a.w + margin > b.x && a.y < b.y + b.h + margin && a.y + a.h + margin > b.y;
}

function localSubtreeBBox(map: EnramadaMap, rootId: string): SubtreeBBox {
  const root = nodeById(map, rootId);
  if (!root) return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 1, h: 1 };
  const ids = localSubtreeIds(map, rootId);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of map.nodes) {
    if (!ids.has(n.id)) continue;
    const b = localNodeBox(n, n.id === localRootOf(map)?.id);
    minX = Math.min(minX, b.x - root.x);
    minY = Math.min(minY, b.y - root.y);
    maxX = Math.max(maxX, b.x + b.w - root.x);
    maxY = Math.max(maxY, b.y + b.h - root.y);
  }
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0, w: 1, h: 1 };
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

function localShiftBox(rel: SubtreeBBox, cx: number, cy: number): LocalBox {
  return { x: cx + rel.minX, y: cy + rel.minY, w: rel.w, h: rel.h };
}

export interface OrderedLocalDropOptions {
  /** Disposición activa (por defecto la del mapa resuelta como auto→derecha). */
  layout?: EnramadaLayout | string;
  /** Separación 0.6..2 (como el store). */
  spacing?: number;
  /** Margen extra entre cajas (por defecto 14). */
  margin?: number;
}

/** ¿El soltado ordenado cambia el padre de alguno de los nodos arrastrados? */
export function orderedDropChangesParent(
  map: EnramadaMap,
  dragIds: readonly string[],
  res: OrderedDropResult,
): boolean {
  const roots = orderedDragRoots(map, dragIds);
  if (roots.length === 0) return false;
  const nextParent = res.kind === "child" ? res.parentId : nodeById(map, res.targetId)?.parentId ?? null;
  if (!nextParent) return false;
  for (const r of roots) {
    if (r.parentId !== nextParent) return true;
  }
  return false;
}

/**
 * Aplica un soltado ordenado (reparentar/reordenar) SIN reacomodar todo el
 * mapa: conserva las posiciones de los nodos ajenos y coloca sólo el bloque
 * arrastrado (con sus subárboles) en el hueco libre más cercano al destino,
 * respetando la dirección de la disposición activa (derecha/izquierda/abajo
 * o radial). Determinista y sin solapes: busca candidatos desplazándose hacia
 * fuera del destino. Devuelve null si el soltado no cambia nada.
 */
export function applyOrderedDropLocal(
  map: EnramadaMap,
  dragIds: readonly string[],
  res: OrderedDropResult,
  opts: OrderedLocalDropOptions = {},
): EnramadaMap | null {
  const base = applyOrderedDrop(map, dragIds, res);
  if (!base || base === map) return null;
  const root = localRootOf(base);
  if (!root) return null;
  const roots = orderedDragRoots(base, dragIds);
  if (roots.length === 0) return null;
  const parentId = res.kind === "child" ? res.parentId : nodeById(base, res.targetId)?.parentId ?? null;
  const parentNode = parentId ? nodeById(base, parentId) : null;
  const targetNode = nodeById(base, res.targetId);
  if (!parentNode) return null;

  const spacing = Number.isFinite(opts.spacing) ? Math.max(0.5, Math.min(2, opts.spacing as number)) : 1;
  const gapX = 74 * spacing;
  const gapY = 26 * spacing;
  const margin = Number.isFinite(opts.margin) ? (opts.margin as number) : 14;
  const resolved: EnramadaLayout = (() => {
    const raw = opts.layout;
    if (raw === "auto" || raw === undefined || raw === null) return autoLayoutForMap(base);
    return raw as EnramadaLayout;
  })();

  const movedIds = new Set<string>();
  for (const r of roots) for (const id of localSubtreeIds(base, r.id)) movedIds.add(id);
  const hidden = localNodeVisibleSet(base);
  const obstacles: LocalBox[] = [];
  for (const n of base.nodes) {
    if (movedIds.has(n.id) || hidden.has(n.id)) continue;
    const b = localNodeBox(n, n.id === root.id);
    obstacles.push({ x: b.x, y: b.y, w: b.w, h: b.h });
  }
  const placed: LocalBox[] = [];

  const findFree = (
    desired: { x: number; y: number },
    rel: SubtreeBBox,
    dirs: Array<{ dx: number; dy: number }>,
    step: { x: number; y: number },
  ): { x: number; y: number } => {
    const free = (cx: number, cy: number): boolean => {
      const box = localShiftBox(rel, cx, cy);
      for (const o of obstacles) if (localBoxOverlaps(box, o, margin)) return false;
      for (const o of placed) if (localBoxOverlaps(box, o, margin)) return false;
      return true;
    };
    if (free(desired.x, desired.y)) return desired;
    for (let k = 1; k <= 80; k++) {
      for (const dir of dirs) {
        const cx = desired.x + dir.dx * step.x * k;
        const cy = desired.y + dir.dy * step.y * k;
        if (free(cx, cy)) return { x: cx, y: cy };
      }
    }
    return desired;
  };

  const orderIndex = new Map<string, number>();
  base.nodes.forEach((n, i) => orderIndex.set(n.id, i));
  const orderedRoots = roots.slice().sort((a, b) => (orderIndex.get(a.id) ?? 0) - (orderIndex.get(b.id) ?? 0));
  const deltas = new Map<string, { x: number; y: number }>();

  const placeRoot = (r: EnramadaNode, desired: { x: number; y: number }, dirs: Array<{ dx: number; dy: number }>, step: { x: number; y: number }): void => {
    const rel = localSubtreeBBox(base, r.id);
    const spot = findFree(desired, rel, dirs, step);
    placed.push(localShiftBox(rel, spot.x, spot.y));
    deltas.set(r.id, { x: spot.x - r.x, y: spot.y - r.y });
  };

  const parentBoxRaw = localNodeBox(parentNode, parentNode.id === root.id);
  const parentBox: LocalBox = { x: parentBoxRaw.x, y: parentBoxRaw.y, w: parentBoxRaw.w, h: parentBoxRaw.h };

  if (res.kind === "child") {
    const existingKids = base.nodes.filter((n) => n.parentId === parentId && !movedIds.has(n.id) && !hidden.has(n.id));
    const existingBoxes = existingKids
      .map((n) => {
        const b = localNodeBox(n, false);
        return { x: b.x, y: b.y, w: b.w, h: b.h };
      })
      .sort((a, b) => a.y - b.y);
    const side = (() => {
      if (resolved === "left") return "left" as const;
      if (resolved === "org" || resolved === "tree") return "down" as const;
      if (resolved === "radial" || resolved === "cycle") {
        const dx = parentNode.x - root.x;
        const dy = parentNode.y - root.y;
        const len = Math.hypot(dx, dy);
        if (len > 1) return { dx: dx / len, dy: dy / len };
        return { dx: 1, dy: 0 };
      }
      if (resolved === "both") return parentNode.x >= root.x ? ("right" as const) : ("left" as const);
      return "right" as const;
    })();

    if (typeof side === "object") {
      for (const r of orderedRoots) {
        const rb = localNodeBox(r, false);
        const rel = localSubtreeBBox(base, r.id);
        const reach = Math.abs(side.dx) * (parentBox.w / 2 + rb.w / 2) + Math.abs(side.dy) * (parentBox.h / 2 + rb.h / 2) + gapX;
        const desired = { x: parentNode.x + side.dx * (reach + Math.max(0, side.dx * rel.minX)), y: parentNode.y + side.dy * (reach + Math.max(0, side.dy * rel.minY)) };
        placeRoot(r, desired, [{ dx: side.dx, dy: side.dy }, { dx: -side.dy, dy: side.dx }, { dx: side.dy, dy: -side.dx }], { x: rel.w + gapX, y: rel.h + gapY });
      }
    } else if (side === "down") {
      let cursorX = existingBoxes.length > 0 ? Math.max(...existingBoxes.map((b) => b.x + b.w)) + gapX : parentBox.x;
      for (const r of orderedRoots) {
        const rb = localNodeBox(r, false);
        const rel = localSubtreeBBox(base, r.id);
        if (existingBoxes.length === 0 && !placed.length) {
          cursorX = parentNode.x + rel.minX;
        }
        const desired = { x: cursorX - rel.minX, y: parentBox.y + parentBox.h + gapY - rel.minY };
        placeRoot(r, desired, [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }], { x: rel.w + gapX, y: rel.h + gapY });
        const last = placed[placed.length - 1];
        cursorX = last ? last.x + last.w + gapX : parentNode.x + rb.w / 2 + gapX;
      }
    } else {
      const sign = side === "left" ? -1 : 1;
      let cursorY = existingBoxes.length > 0 ? Math.max(...existingBoxes.map((b) => b.y + b.h)) + gapY : null;
      for (const r of orderedRoots) {
        const rel = localSubtreeBBox(base, r.id);
        const desiredX = sign > 0
          ? parentBox.x + parentBox.w + gapX - rel.minX
          : parentBox.x - gapX - rel.maxX;
        const desiredY = cursorY === null
          ? parentNode.y
          : cursorY - rel.minY;
        const beforeSize = placed.length;
        placeRoot(r, { x: desiredX, y: desiredY }, [{ dx: 0, dy: 1 }, { dx: 0, dy: -1 }, { dx: sign, dy: 0 }], { x: rel.w + gapX, y: rel.h + gapY });
        const lastBox = placed[placed.length - 1];
        if (lastBox) cursorY = lastBox.y + lastBox.h + gapY;
        void beforeSize;
      }
    }
  } else if (targetNode) {
    const tb = localNodeBox(targetNode, targetNode.id === root.id);
    const targetBox: LocalBox = { x: tb.x, y: tb.y, w: tb.w, h: tb.h };
    const before = res.kind === "before";
    const seq = before ? orderedRoots.slice().reverse() : orderedRoots;
    let edge = before ? targetBox.y - gapY : targetBox.y + targetBox.h + gapY;
    for (const r of seq) {
      const rel = localSubtreeBBox(base, r.id);
      const desiredY = before ? edge - rel.maxY : edge - rel.minY;
      const desired = { x: targetNode.x, y: desiredY };
      placeRoot(
        r,
        desired,
        before ? [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: -1, dy: 0 }] : [{ dx: 0, dy: 1 }, { dx: 1, dy: 0 }, { dx: -1, dy: 0 }],
        { x: rel.w + gapX, y: rel.h + gapY },
      );
      const lastBox = placed[placed.length - 1];
      if (lastBox) edge = before ? lastBox.y - gapY : lastBox.y + lastBox.h + gapY;
    }
  } else {
    return null;
  }

  const subtreeOfRoot = new Map<string, Set<string>>();
  for (const r of orderedRoots) subtreeOfRoot.set(r.id, localSubtreeIds(base, r.id));
  let changed = false;
  const nodes = base.nodes.map((n) => {
    if (!movedIds.has(n.id)) return n;
    let dx = 0;
    let dy = 0;
    for (const r of orderedRoots) {
      if (!subtreeOfRoot.get(r.id)?.has(n.id)) continue;
      const d = deltas.get(r.id);
      if (d) {
        dx = d.x;
        dy = d.y;
      }
      break;
    }
    const nx = localRound1(localClamp(n.x + dx, -LOCAL_WORLD_LIMIT, LOCAL_WORLD_LIMIT));
    const ny = localRound1(localClamp(n.y + dy, -LOCAL_WORLD_LIMIT, LOCAL_WORLD_LIMIT));
    const next: EnramadaNode = { ...n, x: nx, y: ny };
    if (next.pinned === true) delete next.pinned;
    if (nx !== n.x || ny !== n.y || n.pinned === true) changed = true;
    return next;
  });
  if (!changed) return null;
  return { ...base, nodes };
}
