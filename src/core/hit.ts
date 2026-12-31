/**
 * Tropikal Enramada — HIT-TEST puro por cajas/círculos del modelo (no píxel).
 * Misma geometría que el renderer (`enramadaNodeBox`, `enramadaCollapseBadge`,
 * pie de tarea `drawCardFooter`/`drawTaskPill`). Sin imports del renderer.
 */
import {
  ENRAMADA_CARD_H,
  ENRAMADA_CARD_W,
  ENRAMADA_ROOT_CARD_H,
  ENRAMADA_ROOT_CARD_W,
  enramadaCollapseBadge,
  enramadaNodeBox,
  groupBadgeBox,
  groupHullBox,
  groupsOf,
  hiddenNodeIds,
  isPlateStyle,
  rootOf,
  type EnramadaGroup,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";
import {
  groupContourGeometry,
  groupContourLabelBox,
  pointInGroupContour,
} from "./groupContour";

export interface EnramadaHitOptions {
  /** Ids que no cuentan como destino (p. ej. el subárbol que se arrastra). */
  exclude?: Set<string> | string | null;
  /** Tolerancia extra (px de mundo) para pods (por defecto 6). */
  slack?: number;
}

/** Nodo visible bajo (x,y): pods por círculo, tarjetas por caja; gana el más pequeño. */
export function enramadaHitNode(
  map: EnramadaMap,
  x: number,
  y: number,
  opts: EnramadaHitOptions = {},
): EnramadaNode | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const root = rootOf(map);
  const hidden = hiddenNodeIds(map);
  const exclude =
    opts.exclude instanceof Set ? opts.exclude : opts.exclude ? new Set<string>([opts.exclude]) : null;
  const slackPod = typeof opts.slack === "number" && Number.isFinite(opts.slack) ? opts.slack : 6;
  const slackCard = Math.min(slackPod, 4);
  let best: EnramadaNode | null = null;
  let bestArea = Infinity;
  for (const n of map.nodes) {
    if (hidden.has(n.id)) continue;
    if (exclude && exclude.has(n.id)) continue;
    const box = enramadaNodeBox(n, n === root);
    let hit = false;
    /* Raíz-imagen: manda la caja rectangular de la imagen central aunque su
     * estilo sea redondo (`pod`); el resto de pods sigue siendo óvalo. */
    const rootPicture = n === root && !!n.picture;
    if (n.style === "pod" && !rootPicture) {
      /* Óvalo: semiejes rx = box.w/2, ry = box.h/2 (+ tolerancia). Con caja
       * compacta (88/124) coincide exactamente con el círculo clásico. */
      const ex = (x - n.x) / (box.w / 2 + slackPod);
      const ey = (y - n.y) / (box.h / 2 + slackPod);
      hit = ex * ex + ey * ey <= 1;
    } else {
      hit = x >= box.x - slackCard && x <= box.x + box.w + slackCard && y >= box.y - slackCard && y <= box.y + box.h + slackCard;
    }
    if (hit) {
      const area = box.w * box.h;
      if (area < bestArea) {
        best = n;
        bestArea = area;
      }
    }
  }
  return best;
}

/** Nodo visible cuyo badge de plegado (contador) cae bajo (x,y). */
export function enramadaHitBadge(map: EnramadaMap, x: number, y: number): EnramadaNode | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const root = rootOf(map);
  const hidden = hiddenNodeIds(map);
  for (const n of map.nodes) {
    if (hidden.has(n.id)) continue;
    const b = enramadaCollapseBadge(map, n, n === root);
    if (b && Math.hypot(x - b.x, y - b.y) <= b.r + 4) return n;
  }
  return null;
}

/** Resultado de un clic en el mundo: badge (plegar), nodo (seleccionar) o fondo. */
export function enramadaHitAt(
  map: EnramadaMap,
  x: number,
  y: number,
): { kind: "badge" | "node" | "none"; node: EnramadaNode | null } {
  const badge = enramadaHitBadge(map, x, y);
  if (badge) return { kind: "badge", node: badge };
  const node = enramadaHitNode(map, x, y);
  if (node) return { kind: "node", node };
  return { kind: "none", node: null };
}

/** Grupo plegado cuyo badge cae bajo (x,y). */
export function enramadaHitGroupBadge(map: EnramadaMap, x: number, y: number): EnramadaGroup | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  for (const g of groupsOf(map)) {
    if (g.collapsed !== true) continue;
    const b = groupBadgeBox(map, g.id);
    if (!b) continue;
    if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4) return g;
  }
  return null;
}

/** Grupo desplegado cuya región (marco) contiene (x,y); gana el de menor área.
 *  En grupos `contour` la región es la hulla ajustada (nunca la caja envolvente):
 *  los huecos y las zonas entre componentes dispersas no cuentan como grupo. */
export function enramadaHitGroupHull(map: EnramadaMap, x: number, y: number): EnramadaGroup | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  let best: EnramadaGroup | null = null;
  let bestArea = Infinity;
  for (const g of groupsOf(map)) {
    if (g.collapsed === true) continue;
    if (g.shape === "contour") {
      const geom = groupContourGeometry(map, g.id);
      if (!geom) continue;
      const pill = groupContourLabelBox(geom, g.label || "Grupo");
      const inPill = x >= pill.x - 4 && x <= pill.x + pill.w + 4 && y >= pill.y - 4 && y <= pill.y + pill.h + 4;
      if (!inPill && !pointInGroupContour(geom, x, y)) continue;
      const area = geom.bounds.w * geom.bounds.h;
      if (area < bestArea) {
        best = g;
        bestArea = area;
      }
      continue;
    }
    const b = groupHullBox(map, g.id);
    if (!b) continue;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      const area = b.w * b.h;
      if (area < bestArea) { best = g; bestArea = area; }
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Pie de tarea del nodo (tarjeta o pod): geometría compartida          */
/* ------------------------------------------------------------------ */

/**
 * Constantes del pie de tarea en coords LOCALES del nodo (centro = 0,0).
 * El renderer (`drawCardFooter` / `drawTaskPill`) y el hit-test usan estas
 * mismas cifras para que barra, pill y zona de agarre coincidan al píxel.
 */
export const TASK_FOOTER_CARD_BAR_INSET_L = 27;
export const TASK_FOOTER_CARD_BAR_INSET_R = 46;
export const TASK_FOOTER_CARD_FOOTER_DY = 15;
export const TASK_FOOTER_CARD_HIT_INSET_X = 4;
export const TASK_FOOTER_CARD_HIT_DY = 29;
export const TASK_FOOTER_CARD_HIT_H = 27;
/** Pod: centro de la píldora = (r * DY, con imagen r * IMG_DX) y semiancho de la barra. */
export const TASK_FOOTER_POD_PILL_DY = 0.78;
export const TASK_FOOTER_POD_IMG_DX = 0.36;
export const TASK_FOOTER_POD_BAR_HALF = 28;
export const TASK_FOOTER_POD_HIT_W = 72;
export const TASK_FOOTER_POD_HIT_H = 30;

/** Geometría local del pie en tarjetas/placas (coords relativas al centro del nodo). */
export interface CardFooterGeometry {
  w: number;
  h: number;
  /** y local de la barra/punto de estado. */
  footerY: number;
  /** Barra de progreso local: x de inicio y fin. */
  barX0: number;
  barX1: number;
  /** Rect de agarre local. */
  hitX: number;
  hitY: number;
  hitW: number;
  hitH: number;
}

export function cardFooterGeometry(isRoot: boolean, w?: number, h?: number): CardFooterGeometry {
  const baseW = isRoot ? ENRAMADA_ROOT_CARD_W : ENRAMADA_CARD_W;
  const baseH = isRoot ? ENRAMADA_ROOT_CARD_H : ENRAMADA_CARD_H;
  const bw = typeof w === "number" && Number.isFinite(w) && w > 0 ? w : baseW;
  const bh = typeof h === "number" && Number.isFinite(h) && h > 0 ? h : baseH;
  return {
    w: bw,
    h: bh,
    footerY: bh / 2 - TASK_FOOTER_CARD_FOOTER_DY,
    barX0: -bw / 2 + TASK_FOOTER_CARD_BAR_INSET_L,
    barX1: bw / 2 - TASK_FOOTER_CARD_BAR_INSET_R,
    hitX: -bw / 2 + TASK_FOOTER_CARD_HIT_INSET_X,
    hitY: bh / 2 - TASK_FOOTER_CARD_HIT_DY,
    hitW: bw - TASK_FOOTER_CARD_HIT_INSET_X * 2,
    hitH: TASK_FOOTER_CARD_HIT_H,
  };
}

/** Rectángulo (mundo) del pie de tarea de un nodo + parámetros de su barra. */
export interface TaskFooterBox {
  nodeId: string;
  /** Rect de agarre en coords de mundo (origen arriba-izquierda). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Barra de progreso (mundo): extremos x y altura y. */
  barX0: number;
  barX1: number;
  barY: number;
  /** Centro del pie/píldora (mundo). */
  cx: number;
  cy: number;
  mode: "card" | "pod";
}





export function taskFooterBoxOf(node: EnramadaNode, isRoot: boolean): TaskFooterBox | null {
  if (!node.task || node.smartArt || node.tablero || node.picture) return null;
  if (isPlateStyle(node.style)) {
    /* Caja real de la placa (respeta `boxWidth`); en Auto = 208×86 / 236×98. */
    const box = enramadaNodeBox(node, isRoot);
    const g = cardFooterGeometry(isRoot, box.w, box.h);
    const barX0 = node.x + g.barX0;
    const barX1 = node.x + g.barX1;
    const barY = node.y + g.footerY;
    return {
      nodeId: node.id,
      x: node.x + g.hitX,
      y: node.y + g.hitY,
      w: g.hitW,
      h: g.hitH,
      barX0,
      barX1,
      barY,
      cx: (barX0 + barX1) / 2,
      cy: barY,
      mode: "card",
    };
  }
  /* Pods/redondos: con caja compacta/sin título r = 44/62 exactos y la píldora
   * cuelga a r*0.78; con nota la caja crece en alto (óvalo) y la píldora sigue
   * el semieje real (misma geometría que `drawNodeDecor`). */
  const box = enramadaNodeBox(node, isRoot);
  const rx = box.w / 2;
  const ry = box.h / 2;
  const cx = node.x + (node.image ? rx * TASK_FOOTER_POD_IMG_DX : 0);
  const cy = node.y + ry * TASK_FOOTER_POD_PILL_DY;
  return {
    nodeId: node.id,
    x: cx - TASK_FOOTER_POD_HIT_W / 2,
    y: cy - TASK_FOOTER_POD_HIT_H / 2,
    w: TASK_FOOTER_POD_HIT_W,
    h: TASK_FOOTER_POD_HIT_H,
    barX0: cx - TASK_FOOTER_POD_BAR_HALF,
    barX1: cx + TASK_FOOTER_POD_BAR_HALF,
    barY: cy,
    cx,
    cy,
    mode: "pod",
  };
}

/**
 * Pie de tarea visible bajo (x,y) en coords de mundo: sólo nodos visibles con
 * tarea propia (no ocultos por plegado). Prioriza tarjetas sobre pods y, a
 * igualdad, el área menor (coherente con `enramadaHitNode`).
 */
export function enramadaHitTaskFooter(
  map: EnramadaMap,
  x: number,
  y: number,
): { node: EnramadaNode; box: TaskFooterBox } | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const root = rootOf(map);
  const hidden = hiddenNodeIds(map);
  let best: { node: EnramadaNode; box: TaskFooterBox } | null = null;
  let bestRank = Infinity;
  let bestArea = Infinity;
  for (const n of map.nodes) {
    if (hidden.has(n.id)) continue;
    if (!n.task) continue;
    const box = taskFooterBoxOf(n, n === root);
    if (!box) continue;
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) continue;
    const rank = box.mode === "card" ? 0 : 1;
    const area = box.w * box.h;
    if (rank < bestRank || (rank === bestRank && area < bestArea)) {
      best = { node: n, box };
      bestRank = rank;
      bestArea = area;
    }
  }
  return best;
}

/** Porcentaje (0..100, entero) que corresponde a `worldX` sobre la barra del pie. */
export function taskBarPctAt(box: TaskFooterBox, worldX: number): number {
  if (!Number.isFinite(worldX)) return 0;
  const span = Math.max(1, box.barX1 - box.barX0);
  const t = (worldX - box.barX0) / span;
  return Math.round(Math.max(0, Math.min(1, t)) * 100);
}

/** Coordenada x (mundo) sobre la barra del pie para un porcentaje 0..100 (inversa de `taskBarPctAt`). */
export function taskBarXForPct(box: TaskFooterBox, pct: number): number {
  const p = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  const span = Math.max(1, box.barX1 - box.barX0);
  return box.barX0 + span * (p / 100);
}
