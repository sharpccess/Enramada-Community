/**
 * Tropikal Enramada — carriles automáticos de nexos (puro, determinista).
 *
 * Para layouts con arcos (radial, laterales, árbol, etc.) los nexos «auto» ya
 * no se dibujan con una comba aleatoria por semilla que pisa nodos y otras
 * líneas: aquí se planifica una curva suave por arista dentro de una caché por
 * mapa, escogiendo entre unos pocos abanicos la que:
 *   - no cruza las cajas de otros nodos (con margen libre para el trazo),
 *   - no se cruza con los carriles ya aceptados (salvo en su nodo común),
 *   - no corre pegada/encimada a otro carril (separación según grosor),
 *   - conserva una leve comba orgánica cuando hay sitio.
 *
 * La geometría es independiente de la semilla del mapa: sólo depende de las
 * posiciones/topología, para que la deriva de semilla no mueva los carriles.
 * Los nexos con trazado explícito (`node.route`) no pasan por aquí.
 */
import {
  enramadaNodeBox,
  inheritedLink,
  rootOf,
  type EnramadaLink,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";

export interface LanePoint {
  x: number;
  y: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface PlannedLane {
  childId: string;
  parentId: string;
  points: LanePoint[];
  sample: LanePoint[];
  half: number;
}

const SAMPLE_COUNT = 25;
const MAX_BEND_FRAC = 0.35;
const MAX_BEND_PX = 520;

/** Nexos orgánicos/naturales: aun con pocos hijos deben arquearse con gracia;
 *  los metálicos/geométricos (articulado, transformador, cristal, rayo…) pueden
 *  ir rectos cuando no hay obstáculos. */
const ORGANIC_BOW_LINKS: ReadonlySet<EnramadaLink> = new Set<EnramadaLink>([
  "trunk",
  "energy",
  "vine",
  "tentacle",
  "coral",
  "nerve",
  "spine",
  "bark",
  "liana",
  "snake",
  "pellets",
]);

/** ¿Este tipo de nexo acepta la polilínea de carril como forma base? */
export function laneLinkSupported(link: EnramadaLink): boolean {
  /* Cables, cintas y cadenas tienen física propia (verlet) y ya siguen sus
   * puntos simulados; el resto acepta pathOverride / polilínea. */
  return link !== "cable" && link !== "ribbon" && link !== "chain";
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function hash01(seed: number, key: string): number {
  let h = ((Number.isFinite(seed) ? Math.floor(seed) : 0) ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Media anchura aproximada del arte del nexo (para holgura y separación). */
function halfWidthFor(link: EnramadaLink, depth: number, customWidth?: number): number {
  if (customWidth != null && Number.isFinite(customWidth) && customWidth > 0) {
    return clamp(customWidth / 2, 6, 34);
  }
  if (link === "trunk") return depth <= 1 ? 26 : depth === 2 ? 15 : 11;
  if (link === "bark" || link === "liana" || link === "neon" || link === "crystal") return 13;
  if (link === "energy" || link === "vine" || link === "tentacle" || link === "coral") return 11;
  if (link === "nerve" || link === "spine") return 10;
  if (link === "bolt" || link === "estela") return 9;
  if (link === "pellets") return 16;
  return 11;
}

/** Intersección segmento-AABB (Liang–Barsky). Devuelve true si toca el rectángulo. */
function segHitsBox(a: LanePoint, b: LanePoint, box: Box, margin: number): boolean {
  const minX = box.x - margin;
  const maxX = box.x + box.w + margin;
  const minY = box.y - margin;
  const maxY = box.y + box.h + margin;
  if (
    Math.max(a.x, b.x) < minX ||
    Math.min(a.x, b.x) > maxX ||
    Math.max(a.y, b.y) < minY ||
    Math.min(a.y, b.y) > maxY
  ) {
    return false;
  }
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - minX, maxX - a.x, a.y - minY, maxY - a.y];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return false;
      continue;
    }
    const r = q[i] / p[i];
    if (p[i] < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
  }
  return t0 <= t1;
}

function orient(a: LanePoint, b: LanePoint, c: LanePoint): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function onSegment(a: LanePoint, b: LanePoint, c: LanePoint): boolean {
  return (
    Math.min(a.x, b.x) - 1e-6 <= c.x &&
    c.x <= Math.max(a.x, b.x) + 1e-6 &&
    Math.min(a.y, b.y) - 1e-6 <= c.y &&
    c.y <= Math.max(a.y, b.y) + 1e-6
  );
}

/** Punto de cruce de dos segmentos (o null si no se cruzan). */
function segIntersection(a: LanePoint, b: LanePoint, c: LanePoint, d: LanePoint): LanePoint | null {
  if (
    Math.max(a.x, b.x) < Math.min(c.x, d.x) - 0.5 ||
    Math.max(c.x, d.x) < Math.min(a.x, b.x) - 0.5 ||
    Math.max(a.y, b.y) < Math.min(c.y, d.y) - 0.5 ||
    Math.max(c.y, d.y) < Math.min(a.y, b.y) - 0.5
  ) {
    return null;
  }
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  const eps = 1e-6;
  if (((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) && ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps))) {
    const t = o3 / (o3 - o4);
    return { x: c.x + (d.x - c.x) * t, y: c.y + (d.y - c.y) * t };
  }
  if (Math.abs(o1) <= eps && onSegment(a, b, c)) return { x: c.x, y: c.y };
  if (Math.abs(o2) <= eps && onSegment(a, b, d)) return { x: d.x, y: d.y };
  if (Math.abs(o3) <= eps && onSegment(c, d, a)) return { x: a.x, y: a.y };
  if (Math.abs(o4) <= eps && onSegment(c, d, b)) return { x: b.x, y: b.y };
  return null;
}

function distPointSeg(p: LanePoint, a: LanePoint, b: LanePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0, 1);
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function polylineBBox(pts: LanePoint[], pad: number): Box {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
}

/** Curva suave a→b con comba lateral máxima `off` (sin(πt)). */
function arcPath(a: LanePoint, b: LanePoint, ux: number, uy: number, nx: number, ny: number, len: number, off: number, wav = 0): LanePoint[] {
  const out: LanePoint[] = [];
  const n = SAMPLE_COUNT;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const env = Math.sin(Math.PI * t);
    const extra = wav !== 0 ? wav * Math.sin(Math.PI * 2 * t) * env * env : 0;
    const d = off * env + extra;
    out.push({
      x: a.x + ux * len * t + nx * d,
      y: a.y + uy * len * t + ny * d,
    });
  }
  out[0] = { x: a.x, y: a.y };
  out[n - 1] = { x: b.x, y: b.y };
  return out;
}

/** Curva cúbica con dos controles laterales (o1 en t≈1/3, o2 en t≈2/3):
 *  permite formas asimétricas cuando una comba simple no cabe entre cajas. */
function cubicPath(a: LanePoint, b: LanePoint, ux: number, uy: number, nx: number, ny: number, len: number, o1: number, o2: number): LanePoint[] {
  const p1 = { x: a.x + ux * len * (1 / 3) + nx * o1, y: a.y + uy * len * (1 / 3) + ny * o1 };
  const p2 = { x: a.x + ux * len * (2 / 3) + nx * o2, y: a.y + uy * len * (2 / 3) + ny * o2 };
  const out: LanePoint[] = [];
  const n = SAMPLE_COUNT;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    out.push({
      x: b0 * a.x + b1 * p1.x + b2 * p2.x + b3 * b.x,
      y: b0 * a.y + b1 * p1.y + b2 * p2.y + b3 * b.y,
    });
  }
  out[0] = { x: a.x, y: a.y };
  out[n - 1] = { x: b.x, y: b.y };
  return out;
}

/** Curva cuadrática que pasa por `via` en t=0.5 (control = 2·via − punto medio). */
function viaQuadPath(a: LanePoint, b: LanePoint, via: LanePoint): LanePoint[] {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const qx = 2 * via.x - mx;
  const qy = 2 * via.y - my;
  const out: LanePoint[] = [];
  const n = SAMPLE_COUNT;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const u = 1 - t;
    out.push({
      x: u * u * a.x + 2 * u * t * qx + t * t * b.x,
      y: u * u * a.y + 2 * u * t * qy + t * t * b.y,
    });
  }
  out[0] = { x: a.x, y: a.y };
  out[n - 1] = { x: b.x, y: b.y };
  return out;
}

function sampleSubset(pts: LanePoint[]): LanePoint[] {
  const out: LanePoint[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(pts[i]);
  if (out[out.length - 1] !== pts[pts.length - 1]) out.push(pts[pts.length - 1]);
  return out;
}

interface CandidateScore {
  cost: number;
  nodeHits: number;
  crossings: number;
}

function scoreCandidate(
  pts: LanePoint[],
  parentId: string,
  childId: string,
  half: number,
  boxes: Map<string, Box>,
  obstacles: Array<{ id: string; box: Box }>,
  accepted: PlannedLane[],
  clearance: number,
): CandidateScore {
  let nodeHits = 0;
  let softHits = 0;
  /* 1) Colisión dura: no entrar en cajas ajenas (margen mínimo por trazo).
   *    Preferencia suave: evitar además acercarse al margen cómodo si hay sitio. */
  const softClear = 10 + Math.min(14, half);
  for (const ob of obstacles) {
    if (ob.id === parentId || ob.id === childId) continue;
    const b = ob.box;
    for (let i = 0; i < pts.length - 1; i++) {
      if (segHitsBox(pts[i], pts[i + 1], b, clearance)) nodeHits++;
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      if (p.x >= b.x - softClear && p.x <= b.x + b.w + softClear && p.y >= b.y - softClear && p.y <= b.y + b.h + softClear) softHits++;
    }
  }
  let crossings = 0;
  let closeCost = 0;
  const candBox = polylineBBox(pts, 0);
  const candSample = sampleSubset(pts);
  for (const other of accepted) {
    const sep = 14 + half + other.half;
    const ob = polylineBBox(other.points, sep);
    if (
      candBox.x > ob.x + ob.w ||
      candBox.x + candBox.w < ob.x ||
      candBox.y > ob.y + ob.h ||
      candBox.y + candBox.h < ob.y
    ) {
      continue;
    }
    const sharedId =
      parentId === other.parentId
        ? parentId
        : parentId === other.childId
          ? parentId
          : childId === other.parentId
            ? childId
            : childId === other.childId
              ? childId
              : "";
    let sharedCenter: LanePoint | null = null;
    let sharedRadius = 0;
    if (sharedId) {
      const sb = boxes.get(sharedId);
      if (sb) {
        sharedCenter = { x: sb.x + sb.w / 2, y: sb.y + sb.h / 2 };
        sharedRadius = Math.hypot(sb.w / 2, sb.h / 2) + 18;
      }
    }
    let crossed = false;
    for (let i = 0; i < pts.length - 1 && !crossed; i++) {
      for (let j = 0; j < other.points.length - 1; j++) {
        const hit = segIntersection(pts[i], pts[i + 1], other.points[j], other.points[j + 1]);
        if (!hit) continue;
        if (sharedCenter) {
          const dh = Math.hypot(hit.x - sharedCenter.x, hit.y - sharedCenter.y);
          if (dh <= sharedRadius) continue;
        }
        crossed = true;
        break;
      }
    }
    if (crossed) crossings++;
    /* 2) Separación mínima: evitar carriles encimados/pegados. */
    let minD = Infinity;
    for (let i = 2; i < candSample.length - 2; i++) {
      const p = candSample[i];
      if (sharedCenter && Math.hypot(p.x - sharedCenter.x, p.y - sharedCenter.y) <= sharedRadius) continue;
      for (let j = 0; j < other.sample.length - 1; j++) {
        const d = distPointSeg(p, other.sample[j], other.sample[j + 1]);
        if (d < minD) minD = d;
      }
    }
    if (Number.isFinite(minD) && minD < sep) {
      closeCost += 90 + (sep - minD) * 5;
    }
  }
  return {
    cost: nodeHits * 1800 + softHits * 12 + crossings * 650 + closeCost,
    nodeHits,
    crossings,
  };
}

function visibleNodes(map: EnramadaMap): Set<string> {
  const out = new Set<string>();
  const root = rootOf(map);
  if (!root) return out;
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.id === root.id || n.parentId == null) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n);
    else kids.set(n.parentId, [n]);
  }
  const walk = (n: EnramadaNode): void => {
    if (out.has(n.id)) return;
    out.add(n.id);
    if (n.collapsed === true) return;
    for (const k of kids.get(n.id) ?? []) walk(k);
  };
  walk(root);
  /* Nodos fuera del árbol (raros): visibles para no bloquear de más. */
  return out;
}

function planLanes(map: EnramadaMap): Map<string, LanePoint[]> {
  const plan = new Map<string, LanePoint[]>();
  const root = rootOf(map);
  if (!root) return plan;
  const visible = visibleNodes(map);
  const byId = new Map(map.nodes.map((n) => [n.id, n] as const));
  const depth = new Map<string, number>();
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.parentId == null) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n);
    else kids.set(n.parentId, [n]);
  }
  const queue: EnramadaNode[] = [root];
  depth.set(root.id, 0);
  while (queue.length > 0) {
    const cur = queue.shift() as EnramadaNode;
    const d = depth.get(cur.id) ?? 0;
    for (const k of kids.get(cur.id) ?? []) {
      if (depth.has(k.id)) continue;
      depth.set(k.id, d + 1);
      queue.push(k);
    }
  }
  for (const n of map.nodes) if (!depth.has(n.id)) depth.set(n.id, 1);

  /* Cajas de todos los nodos visibles (obstáculos). */
  const boxes = new Map<string, Box>();
  for (const n of map.nodes) {
    if (!visible.has(n.id)) continue;
    boxes.set(n.id, enramadaNodeBox(n, n === root));
  }
  const obstacles: Array<{ id: string; box: Box }> = [];
  for (const [id, box] of boxes) obstacles.push({ id, box });

  /* Aristas auto visibles en orden BFS (padres antes que hijos). */
  const edges: Array<{
    node: EnramadaNode;
    parent: EnramadaNode;
    link: EnramadaLink;
    depth: number;
    half: number;
  }> = [];
  const visited = new Set<string>();
  const order = [root];
  for (let qi = 0; qi < order.length; qi++) {
    const cur = order[qi];
    if (visited.has(cur.id)) continue;
    visited.add(cur.id);
    if (cur.collapsed === true) continue;
    for (const k of kids.get(cur.id) ?? []) order.push(k);
  }
  for (const n of map.nodes) if (!visited.has(n.id)) order.push(n);
  for (const n of order) {
    if (!n.parentId || n.id === root.id || !visible.has(n.id)) continue;
    const parent = byId.get(n.parentId);
    if (!parent || !visible.has(n.id)) continue;
    const route = typeof n.route === "string" && n.route !== "auto" ? n.route : null;
    if (route) continue;
    const link = inheritedLink(n, map);
    if (!laneLinkSupported(link)) continue;
    const d = depth.get(n.id) ?? 1;
    edges.push({ node: n, parent, link, depth: d, half: halfWidthFor(link, d, n.width) });
  }

  const planned: PlannedLane[] = [];
  const planEdge = (e: typeof edges[number], others: PlannedLane[]): PlannedLane => {
    const a = { x: e.parent.x, y: e.parent.y };
    const b = { x: e.node.x, y: e.node.y };
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (!(len > 0.5)) {
      const flat = [a, b];
      return { childId: e.node.id, parentId: e.parent.id, points: flat, sample: flat, half: e.half };
    }
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    /* Lado preferente: hacia fuera del abanico de hermanos (si hay varios). */
    let pref = hash01(map.seed, `${e.node.id}:lane`) < 0.5 ? -1 : 1;
    const sibs = (kids.get(e.parent.id) ?? []).filter((k) => k.id !== e.node.id && visible.has(k.id));
    if (sibs.length > 0) {
      const baseAngle = Math.atan2(dy, dx);
      let leftClear = Infinity;
      let rightClear = Infinity;
      for (const s of sibs) {
        const sa = Math.atan2(s.y - e.parent.y, s.x - e.parent.x);
        let dAng = sa - baseAngle;
        while (dAng > Math.PI) dAng -= Math.PI * 2;
        while (dAng < -Math.PI) dAng += Math.PI * 2;
        if (Math.abs(dAng) < 0.02) continue;
        if (dAng > 0) rightClear = Math.min(rightClear, dAng);
        else leftClear = Math.min(leftClear, -dAng);
      }
      if (Number.isFinite(leftClear) || Number.isFinite(rightClear)) {
        if (leftClear === rightClear) pref = hash01(map.seed, `${e.node.id}:lane`) < 0.5 ? -1 : 1;
        else pref = leftClear > rightClear ? 1 : -1;
      }
    }
    const maxBend = Math.min(len * MAX_BEND_FRAC, MAX_BEND_PX);
    const fracs = [0.14, 0.24, 0.34, 0.45, 0.56, 0.68, 0.78, 0.86, 0.94, 1.0];
    /* Comba natural mínima para nexos orgánicos aunque no haya obstáculos:
       ~10.5% del largo (18..110 px), suficiente para verse viva sin exagerar. */
    const organic = ORGANIC_BOW_LINKS.has(e.link);
    const naturalAbs = Math.min(maxBend, Math.max(18, Math.min(110, len * 0.105)));
    const offs: number[] = [];
    if (organic) offs.push(pref * naturalAbs);
    offs.push(pref * maxBend * fracs[0], pref * maxBend * fracs[1], 0);
    for (let fi = 2; fi < fracs.length; fi++) offs.push(pref * maxBend * fracs[fi]);
    for (let fi = 0; fi < fracs.length; fi++) offs.push(-pref * maxBend * fracs[fi]);
    const clearance = 2 + Math.min(2, e.half * 0.1);
    let best: LanePoint[] | null = null;
    let bestCost = Infinity;
    let bestHits = 0;
    let bestCross = 0;
    let ord = 0;
    const consider = (pts: LanePoint[], bendAbs: number, order: number): void => {
      const sc = scoreCandidate(pts, e.parent.id, e.node.id, e.half, boxes, obstacles, others, clearance);
      const bendRatio = bendAbs / Math.max(1, len);
      /* Castigo cuadrático a rodeos largos: mejor una comba cercana que abrazar media rama.
         En nexos orgánicos se premia una leve comba natural (no una línea recta perfecta);
         los metálicos/geométricos siguen prefiriendo lo recto cuando está libre. */
      const excess = organic ? Math.max(0, bendAbs - naturalAbs) / Math.max(1, len) : bendRatio;
      const curveCost = organic
        ? (Math.abs(bendAbs - naturalAbs) / Math.max(1, len)) * 7 + excess * excess * 350
        : bendRatio * 5 + bendRatio * bendRatio * 350;
      const cost = sc.cost + curveCost + order * 0.001;
      if (cost < bestCost) {
        bestCost = cost;
        bestHits = sc.nodeHits;
        bestCross = sc.crossings;
        best = pts;
      }
    };
    for (let ci = 0; ci < offs.length; ci++) {
      consider(arcPath(a, b, ux, uy, nx, ny, len, offs[ci]), Math.abs(offs[ci]), ci);
    }
    ord = offs.length;
    /* Si la comba simple no logra esquivar cajas o cruza otro carril, probar
     * formas cúbicas asimétricas (curva que entra/sale sesgada) antes de rendirse. */
    if (bestHits > 0 || bestCross > 0) {
      const pairs: Array<[number, number]> = [];
      for (const off of offs) {
        if (off === 0) continue;
        pairs.push([off, off * 0.4], [off * 0.4, off], [off, -off * 0.3], [-off * 0.3, off], [off, off]);
      }
      for (const [o1, o2] of pairs) {
        consider(cubicPath(a, b, ux, uy, nx, ny, len, o1, o2), Math.max(Math.abs(o1), Math.abs(o2)), ord++);
      }
      /* Último recurso en mapas densos con nodos anchos: combas más amplias
       * (hasta 2× la comba normal), simétricas y asimétricas. */
      if (bestHits > 0 || bestCross > 0) {
        const wide: number[] = [];
        for (const f of [1.25, 1.6, 2.0, 2.4]) wide.push(pref * maxBend * f, -pref * maxBend * f);
        for (const off of wide) consider(arcPath(a, b, ux, uy, nx, ny, len, off), Math.abs(off), ord++);
        for (const off of wide) {
          consider(cubicPath(a, b, ux, uy, nx, ny, len, off, off * 0.45), Math.abs(off), ord++);
          consider(cubicPath(a, b, ux, uy, nx, ny, len, off * 0.45, off), Math.abs(off), ord++);
          consider(cubicPath(a, b, ux, uy, nx, ny, len, off, 0), Math.abs(off), ord++);
          consider(cubicPath(a, b, ux, uy, nx, ny, len, 0, off), Math.abs(off), ord++);
          consider(cubicPath(a, b, ux, uy, nx, ny, len, off, -off * 0.6), Math.abs(off), ord++);
          consider(cubicPath(a, b, ux, uy, nx, ny, len, -off * 0.6, off), Math.abs(off), ord++);
          consider(cubicPath(a, b, ux, uy, nx, ny, len, off, -off), Math.abs(off), ord++);
        }
        /* Rodeo por punto de paso (curva cuadrática que pasa por él): permite
         * envolver un nodo o el extremo del carril contrario cuando las combas
         * y cúbicas estándar no encuentran salida limpia. */
        if (bestHits > 0 || bestCross > 0) {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const vias: LanePoint[] = [];
          for (const f of [0.6, 1.0, 1.5]) {
            vias.push({ x: mx + nx * len * f, y: my + ny * len * f }, { x: mx - nx * len * f, y: my - ny * len * f });
          }
          for (const base of [a, b, mx, my] as Array<LanePoint | number>) {
            const px = typeof base === "number" ? mx : base.x;
            const py = typeof base === "number" ? my : base.y;
            for (const f of [0.7, 1.2]) {
              vias.push({ x: px + nx * len * f, y: py + ny * len * f }, { x: px - nx * len * f, y: py - ny * len * f });
              vias.push({ x: px + ux * len * f + nx * len * f * 0.7, y: py + uy * len * f + ny * len * f * 0.7 });
              vias.push({ x: px - ux * len * f + nx * len * f * 0.7, y: py - uy * len * f + ny * len * f * 0.7 });
              vias.push({ x: px + ux * len * f - nx * len * f * 0.7, y: py + uy * len * f - ny * len * f * 0.7 });
              vias.push({ x: px - ux * len * f - nx * len * f * 0.7, y: py - uy * len * f - ny * len * f * 0.7 });
            }
          }
          for (const via of vias) {
            consider(viaQuadPath(a, b, via), Math.hypot(via.x - mx, via.y - my), ord++);
          }
        }
      }
    }
    const points = best ?? arcPath(a, b, ux, uy, nx, ny, len, 0);
    return { childId: e.node.id, parentId: e.parent.id, points, sample: sampleSubset(points), half: e.half };
  };

  /* Pasada 1: carriles en orden BFS evitando los ya aceptados. */
  for (const e of edges) {
    const lane = planEdge(e, planned);
    planned.push(lane);
  }
  /* Pasada 2 (refinado): cada arista revisa su mejor opción frente a TODAS las
   * demás (las primeras ya no bloquean a las posteriores). Dos vueltas: con
   * mapas densos y nodos anchos, la primera deja un cruce residual que la
   * segunda resuelve al moverse también la arista contraria. */
  if (planned.length <= 140) {
    const byChild = new Map<string, PlannedLane>();
    for (const p of planned) byChild.set(p.childId, p);
    for (let pass = 0; pass < 2; pass++) {
      for (let ei = 0; ei < edges.length; ei++) {
        const e = edges[ei];
        const cur = byChild.get(e.node.id);
        if (!cur) continue;
        const others: PlannedLane[] = [];
        for (const p of planned) if (p.childId !== e.node.id) others.push(p);
        const next = planEdge(e, others);
        const oldIdx = planned.findIndex((p) => p.childId === e.node.id);
        if (oldIdx >= 0) {
          planned[oldIdx] = next;
          byChild.set(e.node.id, next);
        }
      }
    }
  }
  for (const p of planned) plan.set(p.childId, p.points);
  return plan;
}

/* ------------------------------------------------------------------ */
/* Esqueleto híbrido para edición en modo Ordenado                     */
/* ------------------------------------------------------------------ */

export type TreeSkeletonOrientation = "horizontal" | "vertical" | "radial";

function cleanSkeletonWaypoints(pts: LanePoint[]): LanePoint[] {
  const out: LanePoint[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.01) out.push({ x: p.x, y: p.y });
  }
  const res: LanePoint[] = [];
  for (const p of out) {
    while (res.length >= 2) {
      const a = res[res.length - 2];
      const b = res[res.length - 1];
      const cross = (b.x - a.x) * (p.y - b.y) - (b.y - a.y) * (p.x - b.x);
      if (Math.abs(cross) < 1e-6) res.pop();
      else break;
    }
    res.push(p);
  }
  return res;
}

/** Redondea las esquinas de una polilínea ortogonal con curvas suaves. */
function roundedSkeletonPath(raw: LanePoint[], radiusBase = 18): LanePoint[] {
  const pts = cleanSkeletonWaypoints(raw);
  if (pts.length <= 2) return pts.map((p) => ({ x: p.x, y: p.y }));
  const out: LanePoint[] = [{ x: pts[0].x, y: pts[0].y }];
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p = pts[i];
    const p1 = pts[i + 1];
    const l0 = Math.hypot(p.x - p0.x, p.y - p0.y);
    const l1 = Math.hypot(p1.x - p.x, p1.y - p.y);
    if (l0 < 1e-6 || l1 < 1e-6) {
      out.push({ x: p.x, y: p.y });
      continue;
    }
    const r = Math.min(radiusBase, l0 * 0.45, l1 * 0.45);
    if (r < 0.5) {
      out.push({ x: p.x, y: p.y });
      continue;
    }
    const u0x = (p.x - p0.x) / l0;
    const u0y = (p.y - p0.y) / l0;
    const u1x = (p1.x - p.x) / l1;
    const u1y = (p1.y - p.y) / l1;
    const sx = p.x - u0x * r;
    const sy = p.y - u0y * r;
    const ex = p.x + u1x * r;
    const ey = p.y + u1y * r;
    out.push({ x: sx, y: sy });
    const steps = 6;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      out.push({
        x: u * u * sx + 2 * u * t * p.x + t * t * ex,
        y: u * u * sy + 2 * u * t * p.y + t * t * ey,
      });
    }
  }
  const last = pts[pts.length - 1];
  out.push({ x: last.x, y: last.y });
  return out;
}

function planTreeSkeleton(map: EnramadaMap, orientation: TreeSkeletonOrientation): Map<string, LanePoint[]> {
  const plan = new Map<string, LanePoint[]>();
  const root = rootOf(map);
  if (!root) return plan;

  const visible = new Set<string>();
  const visibleKids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.id === root.id || n.parentId == null) continue;
    const list = visibleKids.get(n.parentId);
    if (list) list.push(n);
    else visibleKids.set(n.parentId, [n]);
  }
  const walk = (n: EnramadaNode): void => {
    if (visible.has(n.id)) return;
    visible.add(n.id);
    if (n.collapsed === true) return;
    for (const k of visibleKids.get(n.id) ?? []) walk(k);
  };
  walk(root);

  const boxes = new Map<string, Box>();
  for (const n of map.nodes) {
    if (!visible.has(n.id)) continue;
    boxes.set(n.id, enramadaNodeBox(n, n === root));
  }
  const order: EnramadaNode[] = [root];
  for (let i = 0; i < order.length; i++) {
    const cur = order[i];
    if (cur.collapsed === true) continue;
    for (const k of visibleKids.get(cur.id) ?? []) {
      if (visible.has(k.id)) order.push(k);
    }
  }

  if (orientation === "radial") {
    /* Radial ordenado: radios rectos del padre al hijo (sin combas ni bucles);
     * el arte orgánico del nexo se dibuja encima de esa línea limpia. */
    for (const parent of order) {
      for (const child of visibleKids.get(parent.id) ?? []) {
        if (!visible.has(child.id) || child.id === parent.id) continue;
        plan.set(child.id, [{ x: parent.x, y: parent.y }, { x: child.x, y: child.y }]);
      }
    }
    return plan;
  }

  for (const parent of order) {
    const pbox = boxes.get(parent.id);
    if (!pbox) continue;
    const kids = (visibleKids.get(parent.id) ?? []).filter((k) => visible.has(k.id) && k.id !== parent.id);
    const groups = new Map<"pos" | "neg", EnramadaNode[]>();
    for (const child of kids) {
      const delta = orientation === "horizontal" ? child.x - parent.x : child.y - parent.y;
      const key = delta >= 0 ? "pos" : "neg";
      const list = groups.get(key);
      if (list) list.push(child);
      else groups.set(key, [child]);
    }
    for (const [key, list] of groups) {
      const sign = key === "pos" ? 1 : -1;
      let pEdge: number;
      let nearEdge: number;
      if (orientation === "horizontal") {
        pEdge = parent.x + sign * (pbox.w / 2);
        nearEdge = sign > 0 ? Infinity : -Infinity;
        for (const c of list) {
          const cb = boxes.get(c.id);
          if (!cb) continue;
          const edge = c.x - sign * (cb.w / 2);
          if (sign > 0) nearEdge = Math.min(nearEdge, edge);
          else nearEdge = Math.max(nearEdge, edge);
        }
        if (!Number.isFinite(nearEdge)) continue;
      } else {
        pEdge = parent.y + sign * (pbox.h / 2);
        nearEdge = sign > 0 ? Infinity : -Infinity;
        for (const c of list) {
          const cb = boxes.get(c.id);
          if (!cb) continue;
          const edge = c.y - sign * (cb.h / 2);
          if (sign > 0) nearEdge = Math.min(nearEdge, edge);
          else nearEdge = Math.max(nearEdge, edge);
        }
        if (!Number.isFinite(nearEdge)) continue;
      }
      const gap = sign * (nearEdge - pEdge);
      const bus = gap > 1 ? pEdge + sign * gap * 0.5 : (pEdge + nearEdge) / 2;
      for (const child of list) {
        const a: LanePoint = { x: parent.x, y: parent.y };
        const b: LanePoint = { x: child.x, y: child.y };
        let way: LanePoint[];
        if (orientation === "horizontal") {
          way = Math.abs(b.y - a.y) < 0.5
            ? [a, b]
            : [a, { x: bus, y: a.y }, { x: bus, y: b.y }, b];
        } else {
          way = Math.abs(b.x - a.x) < 0.5
            ? [a, b]
            : [a, { x: a.x, y: bus }, { x: b.x, y: bus }, b];
        }
        plan.set(child.id, roundedSkeletonPath(way));
      }
    }
  }
  return plan;
}

const treeSkeletonCache = new Map<string, Map<string, LanePoint[]>>();
const TREE_SKELETON_CACHE_MAX = 8;

/** Carriles en esqueleto de árbol (tronco/carril compartido por hermanos y
 *  curvas suaves en las esquinas) para editar en Ordenado con claridad. */
export function treeSkeletonPathsForMap(map: EnramadaMap, orientation: TreeSkeletonOrientation): Map<string, LanePoint[]> {
  const sig = `${orientation}|${lanePlanSignature(map)}`;
  const hit = treeSkeletonCache.get(sig);
  if (hit) return hit;
  const plan = planTreeSkeleton(map, orientation);
  if (treeSkeletonCache.size >= TREE_SKELETON_CACHE_MAX) {
    const oldest = treeSkeletonCache.keys().next().value as string | undefined;
    if (oldest !== undefined) treeSkeletonCache.delete(oldest);
  }
  treeSkeletonCache.set(sig, plan);
  return plan;
}

/** Polilínea de esqueleto para una arista (manda sobre el trazado decorativo
 *  del nodo mientras se edita en Ordenado; en Libre/Presentar/export se
 *  respeta el `node.route` original). */
export function treeSkeletonPathFor(
  map: EnramadaMap,
  child: EnramadaNode,
  orientation: TreeSkeletonOrientation,
): LanePoint[] | null {
  if (!child || !child.parentId) return null;
  return treeSkeletonPathsForMap(map, orientation).get(child.id) ?? null;
}

const laneCache = new WeakMap<EnramadaMap, Map<string, LanePoint[]>>();

/* Caché por FIRMA geométrica estable: Presentar crea un mapa visible nuevo en
 * cada paso (mismo objeto nodo, otro envoltorio) y el WeakMap por identidad
 * fallaba siempre. Con la firma (semilla + topología + cajas + enlaces +
 * plegado + grupos) un mapa con la misma geometría reutiliza el plan completo
 * sin volver a planificar; acotada para no retener planes indefinidamente. */
const lanePlanSigCache = new Map<string, Map<string, LanePoint[]>>();
const LANE_PLAN_SIG_MAX = 8;

function lanePlanSignature(map: EnramadaMap): string {
  const root = rootOf(map);
  const seed = Number.isFinite(map.seed) ? Math.floor(map.seed) : 0;
  const parts: string[] = [`s${seed}`, root ? root.id : ""];
  const groups = Array.isArray(map.groups) ? map.groups : [];
  parts.push(`g:${groups.map((g) => `${g?.id ?? ""}:${g?.collapsed === true ? 1 : 0}`).join(",")}`);
  for (const n of map.nodes) {
    const box = enramadaNodeBox(n, n === root);
    const link = n.parentId ? inheritedLink(n, map) : "";
    parts.push(
      `${n.id}>${n.parentId ?? ""}|${n.route ?? ""}|${link}|${n.collapsed === true ? 1 : 0}|${n.cluster ?? ""}|${n.width ?? ""}|${box.x},${box.y},${box.w},${box.h}`,
    );
  }
  return parts.join(";");
}

/** Mapa completo de carriles auto por id de nodo hijo (cacheado por mapa y por firma geométrica). */
export function lanePathsForMap(map: EnramadaMap): Map<string, LanePoint[]> {
  const hit = laneCache.get(map);
  if (hit) return hit;
  const sig = lanePlanSignature(map);
  const shared = lanePlanSigCache.get(sig);
  if (shared) {
    laneCache.set(map, shared);
    return shared;
  }
  const plan = planLanes(map);
  laneCache.set(map, plan);
  if (lanePlanSigCache.size >= LANE_PLAN_SIG_MAX) {
    const oldest = lanePlanSigCache.keys().next().value as string | undefined;
    if (oldest !== undefined) lanePlanSigCache.delete(oldest);
  }
  lanePlanSigCache.set(sig, plan);
  return plan;
}

/**
 * Polilínea de carril para una arista auto (null si tiene trazado explícito,
 * el tipo de nexo no acepta override o no está planificada).
 */
export function lanePathFor(map: EnramadaMap, child: EnramadaNode, link?: EnramadaLink): LanePoint[] | null {
  if (!child || !child.parentId) return null;
  if (typeof child.route === "string" && child.route !== "auto") return null;
  const lk = link ?? inheritedLink(child, map);
  if (!laneLinkSupported(lk)) return null;
  const plan = lanePathsForMap(map);
  return plan.get(child.id) ?? null;
}

/** Limpia la caché (pruebas). */
export function clearLaneCache(): void {
  /* WeakMap no se puede recorrer; se limpia la caché por firma geométrica. */
  lanePlanSigCache.clear();
  treeSkeletonCache.clear();
}

/** Utilidades para sondas: ¿la polilínea entra en una caja? (segmento-AABB). */
export function laneHitsBox(points: ReadonlyArray<LanePoint>, box: Box, margin = 0): boolean {
  for (let i = 0; i < points.length - 1; i++) {
    if (segHitsBox(points[i], points[i + 1], box, margin)) return true;
  }
  return false;
}

/** Utilidades para sondas: cruce entre dos polilíneas (fuera de nodos comunes). */
export function laneCrossings(a: ReadonlyArray<LanePoint>, b: ReadonlyArray<LanePoint>): number {
  let n = 0;
  for (let i = 0; i < a.length - 1; i++) {
    for (let j = 0; j < b.length - 1; j++) {
      if (segIntersection(a[i], a[i + 1], b[j], b[j + 1])) n++;
    }
  }
  return n;
}

/** Utilidades para sondas: distancia mínima entre dos polilíneas. */
export function laneMinDistance(a: ReadonlyArray<LanePoint>, b: ReadonlyArray<LanePoint>): number {
  let min = Infinity;
  for (let i = 0; i < a.length; i += 2) {
    const p = a[i];
    for (let j = 0; j < b.length - 1; j++) {
      const d = distPointSeg(p, b[j], b[j + 1]);
      if (d < min) min = d;
    }
  }
  return min;
}
