



























import {
  enramadaNodeBox,
  rootOf,
  type EnramadaBox,
  type EnramadaMap,
} from "./model";

export interface ContourPoint {
  x: number;
  y: number;
}

export interface GroupContourGeometry {
  groupId: string;
  /** Ids de los nodos miembro (en el orden del mapa). */
  memberIds: string[];
  /** Bucles ortogonales exactos (coords de mundo, regla even-odd: exteriores
   *  con área positiva primero, huecos después). Fuente de verdad geométrica. */
  loops: ContourPoint[][];
  /** Bucles simplificados para el contorno limpio (Ordenado/edición). */
  mindLoops: ContourPoint[][];
  
  organicLoops: ContourPoint[][];
  /** Caja envolvente de los bucles. */
  bounds: { x: number; y: number; w: number; h: number };
  /** Esquina superior izquierda de la píldora de etiqueta (sobre el borde). */
  label: { x: number; y: number };
  /** Nº de componentes exteriores (bucles con área positiva). */
  components: number;
  /** Firma de la geometría (miembros + ajenos cercanos + parámetros). */
  signature: string;
}

/** Margen visual mínimo alrededor de cada caja miembro (px de mundo). */
export const GROUP_CONTOUR_PAD = 22;
/** Separación mínima entre el contorno y cualquier caja ajena (px de mundo). */
export const GROUP_CONTOUR_FOREIGN_GAP = 6;
/** Lado máximo de la rejilla (en celdas) por eje. */
const MAX_GRID_SIDE = 200;
/** Entradas máximas de la caché LRU de geometrías. */
const CACHE_MAX = 64;

const cache = new Map<string, GroupContourGeometry>();

/** Vacía la caché de geometrías (pruebas / cambio de documento masivo). */
export function clearGroupContourCache(): void {
  cache.clear();
}

/** Entradas actuales de la caché (pruebas de rendimiento/acotado). */
export function groupContourCacheSize(): number {
  return cache.size;
}

const r2 = (v: number): number => Math.round(v * 2) / 2;
const boxKey = (b: EnramadaBox): string => `${r2(b.x)},${r2(b.y)},${r2(b.w)},${r2(b.h)}`;
const clampIdx = (v: number, n: number): number => (v < 0 ? 0 : v >= n ? n - 1 : v);

const DX = [1, 0, -1, 0] as const;
const DY = [0, 1, 0, -1] as const;
/** Orden de giro al recorrer un vértice: derecha, recto, izquierda, vuelta. */
const TURN: readonly (readonly number[])[] = [
  [1, 0, 3, 2],
  [2, 1, 0, 3],
  [3, 2, 1, 0],
  [0, 3, 2, 1],
];

function signedArea(loop: readonly ContourPoint[]): number {
  let a = 0;
  const n = loop.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    a += loop[j].x * loop[i].y - loop[i].x * loop[j].y;
  }
  return a / 2;
}

/** Quita vértices intermedios colineales de un bucle ortogonal en coords de rejilla. */
function orthoLoopFromGrid(gpts: readonly [number, number][], x0: number, y0: number, cell: number): ContourPoint[] {
  const n = gpts.length;
  if (n < 4) return [];
  const out: ContourPoint[] = [];
  for (let i = 0; i < n; i++) {
    const p = gpts[(i - 1 + n) % n];
    const c = gpts[i];
    const q = gpts[(i + 1) % n];
    const ax = c[0] - p[0];
    const ay = c[1] - p[1];
    const bx = q[0] - c[0];
    const by = q[1] - c[1];
    const cross = ax * by - ay * bx;
    const dot = ax * bx + ay * by;
    if (cross === 0 && dot > 0) continue;
    out.push({ x: x0 + c[0] * cell, y: y0 + c[1] * cell });
  }
  return out;
}

/** Douglas-Peucker sobre cadena abierta (iterativo, sin recursión). */
function dpOpen(pts: readonly ContourPoint[], eps: number): ContourPoint[] {
  const n = pts.length;
  if (n <= 2) return pts.slice();
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  const eps2 = eps * eps;
  while (stack.length > 0) {
    const [a, b] = stack.pop() as [number, number];
    if (b <= a + 1) continue;
    const ax = pts[a].x;
    const ay = pts[a].y;
    const dx = pts[b].x - ax;
    const dy = pts[b].y - ay;
    const len2 = dx * dx + dy * dy;
    let maxD = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i].x - ax;
      const py = pts[i].y - ay;
      let d: number;
      if (len2 < 1e-9) d = px * px + py * py;
      else {
        const cross = dx * py - dy * px;
        d = (cross * cross) / len2;
      }
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > eps2 && idx > a && idx < b) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out: ContourPoint[] = [];
  for (let i = 0; i < n; i++) if (keep[i] === 1) out.push(pts[i]);
  return out;
}

/** Douglas-Peucker sobre bucle cerrado (ancla determinista: mín x, luego mín y). */
function simplifyClosedLoop(pts: readonly ContourPoint[], eps: number): ContourPoint[] {
  const n = pts.length;
  if (n <= 4 || eps <= 0) return pts.slice();
  let a = 0;
  for (let i = 1; i < n; i++) {
    if (pts[i].x < pts[a].x || (pts[i].x === pts[a].x && pts[i].y < pts[a].y)) a = i;
  }
  let b = -1;
  let best = -1;
  for (let i = 0; i < n; i++) {
    if (i === a) continue;
    const dx = pts[i].x - pts[a].x;
    const dy = pts[i].y - pts[a].y;
    const d = dx * dx + dy * dy;
    if (d > best) {
      best = d;
      b = i;
    }
  }
  if (b < 0) return pts.slice();
  const chainA: ContourPoint[] = [];
  for (let i = a; ; i = (i + 1) % n) {
    chainA.push(pts[i]);
    if (i === b) break;
  }
  const chainB: ContourPoint[] = [];
  for (let i = b; ; i = (i + 1) % n) {
    chainB.push(pts[i]);
    if (i === a) break;
  }
  const sa = dpOpen(chainA, eps);
  const sb = dpOpen(chainB, eps);
  return [...sa.slice(0, -1), ...sb.slice(0, -1)];
}

/**
 * Hulla orgánica: densifica aristas largas (para que Chaikin redondee como
 * mucho `maxSeg/8` px hacia dentro) y aplica 2 pasadas de Chaikin.
 */
function smoothOrganicLoop(loop: readonly ContourPoint[], maxSeg: number): ContourPoint[] {
  const n = loop.length;
  if (n < 3) return loop.slice();
  const dense: ContourPoint[] = [];
  for (let i = 0; i < n; i++) {
    const p = loop[i];
    const q = loop[(i + 1) % n];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const parts = Math.max(1, Math.min(24, Math.ceil(len / maxSeg)));
    for (let k = 0; k < parts; k++) {
      const t = k / parts;
      dense.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  let cur = dense;
  for (let it = 0; it < 2; it++) {
    const next: ContourPoint[] = [];
    const m = cur.length;
    for (let i = 0; i < m; i++) {
      const p = cur[i];
      const q = cur[(i + 1) % m];
      next.push({ x: p.x * 0.75 + q.x * 0.25, y: p.y * 0.75 + q.y * 0.25 });
      next.push({ x: p.x * 0.25 + q.x * 0.75, y: p.y * 0.25 + q.y * 0.75 });
    }
    cur = next;
  }
  return cur.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
}

interface BuiltContour {
  loops: ContourPoint[][];
  mindLoops: ContourPoint[][];
  organicLoops: ContourPoint[][];
  bounds: { x: number; y: number; w: number; h: number };
  label: { x: number; y: number };
  components: number;
}

function buildContour(
  memberBoxes: readonly EnramadaBox[],
  foreignBoxes: readonly EnramadaBox[],
  x0: number,
  y0: number,
  cell: number,
  cols: number,
  rows: number,
  pad: number,
  gap: number,
): BuiltContour | null {
  const total = cols * rows;
  const occupied = new Uint8Array(total);
  const protectedCell = new Uint8Array(total);

  /** Rango de celdas [i0..i1]×[j0..j1] que intersectan la caja expandida `off`. */
  const rangeOf = (b: EnramadaBox, off: number): [number, number, number, number] => {
    const i0 = clampIdx(Math.floor((b.x - off - x0) / cell), cols);
    const i1 = clampIdx(Math.ceil((b.x + b.w + off - x0) / cell) - 1, cols);
    const j0 = clampIdx(Math.floor((b.y - off - y0) / cell), rows);
    const j1 = clampIdx(Math.ceil((b.y + b.h + off - y0) / cell) - 1, rows);
    return [i0, i1, j0, j1];
  };

  for (const b of memberBoxes) {
    const [i0, i1, j0, j1] = rangeOf(b, 0);
    for (let j = j0; j <= j1; j++) {
      const row = j * cols;
      for (let i = i0; i <= i1; i++) protectedCell[row + i] = 1;
    }
  }
  for (const b of memberBoxes) {
    const [i0, i1, j0, j1] = rangeOf(b, pad);
    for (let j = j0; j <= j1; j++) {
      const row = j * cols;
      for (let i = i0; i <= i1; i++) occupied[row + i] = 1;
    }
  }
  /* Los ajenos liberan celdas (nunca las protegidas por una caja miembro). */
  for (const b of foreignBoxes) {
    const [i0, i1, j0, j1] = rangeOf(b, gap);
    for (let j = j0; j <= j1; j++) {
      const row = j * cols;
      for (let i = i0; i <= i1; i++) {
        const idx = row + i;
        if (occupied[idx] === 1 && protectedCell[idx] === 0) occupied[idx] = 0;
      }
    }
  }

  /* Aristas de frontera dirigidas (celda ocupada a la izquierda del recorrido
   * en pantalla; exteriores horarios con área +, huecos antihorarios con -). */
  const stride = cols + 1;
  const outMask = new Uint8Array(stride * (rows + 1));
  let edgeCount = 0;
  const oc = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < cols && j < rows && occupied[j * cols + i] === 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (occupied[j * cols + i] !== 1) continue;
      if (!oc(i, j - 1)) {
        outMask[j * stride + i] |= 1 << 0; // arriba: E
        edgeCount++;
      }
      if (!oc(i + 1, j)) {
        outMask[j * stride + (i + 1)] |= 1 << 1; // derecha: S
        edgeCount++;
      }
      if (!oc(i, j + 1)) {
        outMask[(j + 1) * stride + (i + 1)] |= 1 << 2; // abajo: W
        edgeCount++;
      }
      if (!oc(i - 1, j)) {
        outMask[(j + 1) * stride + i] |= 1 << 3; // izquierda: N
        edgeCount++;
      }
    }
  }
  if (edgeCount === 0) return null;

  const outers: { loop: ContourPoint[]; area: number }[] = [];
  const holes: { loop: ContourPoint[]; area: number }[] = [];
  const maxSteps = edgeCount + 8;
  for (let v = 0; v < outMask.length; v++) {
    while (outMask[v] !== 0) {
      const startV = v;
      let d = 0;
      while (((outMask[v] >> d) & 1) === 0) d++;
      const startD = d;
      let curV = v;
      let curD = d;
      const gpts: [number, number][] = [];
      let steps = 0;
      while (steps++ <= maxSteps) {
        outMask[curV] &= ~(1 << curD);
        const gi = curV % stride;
        const gj = (curV - gi) / stride;
        gpts.push([gi, gj]);
        const ngi = gi + DX[curD];
        const ngj = gj + DY[curD];
        const nextV = ngj * stride + ngi;
        const order = TURN[curD];
        let nd = -1;
        for (let k = 0; k < 4; k++) {
          const c = order[k];
          if ((outMask[nextV] & (1 << c)) !== 0) {
            nd = c;
            break;
          }
        }
        if (nd < 0) break;
        if (nextV === startV && nd === startD) break;
        curV = nextV;
        curD = nd;
      }
      const loop = orthoLoopFromGrid(gpts, x0, y0, cell);
      if (loop.length >= 4) {
        const area = signedArea(loop);
        if (area > 0.01) outers.push({ loop, area });
        else if (area < -0.01) holes.push({ loop, area });
      }
    }
  }
  if (outers.length === 0) return null;
  outers.sort((a, b) => b.area - a.area);
  holes.sort((a, b) => a.area - b.area);
  const loops: ContourPoint[][] = [...outers.map((o) => o.loop), ...holes.map((h) => h.loop)];

  const epsMind = Math.max(1, Math.min(6, cell * 0.7));
  const epsOrganic = Math.max(0.8, Math.min(2.5, cell * 0.3));
  const maxSeg = Math.max(32, Math.min(60, cell * 7));
  const mindLoops = loops.map((l) => simplifyClosedLoop(l, epsMind));
  const organicLoops = loops.map((l) => {
    const base = simplifyClosedLoop(l, epsOrganic);
    return smoothOrganicLoop(base, maxSeg);
  });

  /* Caja envolvente sobre los bucles exteriores. */
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const o of outers) {
    for (const p of o.loop) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }
  /* Etiqueta: borde superior del bucle exterior principal (mayor área), en su
   * punto más a la izquierda con la y mínima (así la píldora besa el trazo). */
  let ax = minX;
  let ay = minY;
  const primary = outers[0].loop;
  let bestY = Infinity;
  for (const p of primary) {
    if (p.y < bestY - 0.01 || (Math.abs(p.y - bestY) <= 0.01 && p.x < ax)) {
      bestY = p.y;
      ax = p.x;
      ay = p.y;
    }
  }
  const label = { x: ax + 12, y: ay - 11.5 };

  return {
    loops,
    mindLoops,
    organicLoops,
    bounds: { x: minX, y: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) },
    label,
    components: outers.length,
  };
}

/**
 * Geometría de contorno AJUSTADO del grupo `groupId` (cacheada por firma).
 * Devuelve `null` si el grupo no tiene miembros.
 */
export function groupContourGeometry(map: EnramadaMap, groupId: string): GroupContourGeometry | null {
  if (!map || !Array.isArray(map.nodes) || !groupId) return null;
  const root = rootOf(map);
  const rootId = root?.id ?? null;
  const memberIds: string[] = [];
  const memberBoxes: EnramadaBox[] = [];
  const otherBoxes: EnramadaBox[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of map.nodes) {
    const b = enramadaNodeBox(n, n.id === rootId);
    if (![b.x, b.y, b.w, b.h].every(Number.isFinite)) continue;
    if (n.cluster === groupId) {
      memberIds.push(n.id);
      memberBoxes.push(b);
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
    } else {
      otherBoxes.push(b);
    }
  }
  if (memberBoxes.length === 0) return null;

  const rawExtent = Math.max(1, maxX - minX, maxY - minY);
  const cell = Math.max(3, Math.ceil(rawExtent / MAX_GRID_SIDE));
  const pad = Math.max(GROUP_CONTOUR_PAD, cell * 1.15);
  const gap = Math.max(GROUP_CONTOUR_FOREIGN_GAP, cell * 0.5);
  const margin = pad + gap + cell;
  const x0 = Math.floor((minX - margin) / cell) * cell;
  const y0 = Math.floor((minY - margin) / cell) * cell;
  const x1 = Math.ceil((maxX + margin) / cell) * cell;
  const y1 = Math.ceil((maxY + margin) / cell) * cell;
  const cols = Math.max(1, Math.round((x1 - x0) / cell));
  const rows = Math.max(1, Math.round((y1 - y0) / cell));

  /* Solo los ajenos que pueden influir en la región entran en firma y cálculo. */
  const nearForeign: EnramadaBox[] = [];
  for (const b of otherBoxes) {
    if (b.x > x1 + gap || b.x + b.w < x0 - gap || b.y > y1 + gap || b.y + b.h < y0 - gap) continue;
    nearForeign.push(b);
  }

  const signature = `${groupId}|${cell}|${r2(pad)}|${r2(gap)}|M:${memberIds
    .map((id, i) => `${id}@${boxKey(memberBoxes[i])}`)
    .join(";")}|F:${nearForeign.map(boxKey).join(";")}`;
  const hit = cache.get(signature);
  if (hit) {
    cache.delete(signature);
    cache.set(signature, hit);
    return hit;
  }
  const built = buildContour(memberBoxes, nearForeign, x0, y0, cell, cols, rows, pad, gap);
  if (!built) return null;
  const geom: GroupContourGeometry = {
    groupId,
    memberIds,
    loops: built.loops,
    mindLoops: built.mindLoops,
    organicLoops: built.organicLoops,
    bounds: built.bounds,
    label: built.label,
    components: built.components,
    signature,
  };
  cache.set(signature, geom);
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value as string | undefined;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return geom;
}

/** ¿(x,y) cae dentro de la unión de bucles (regla even-odd: huecos fuera)? */
export function pointInContourLoops(loops: readonly (readonly ContourPoint[])[], x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  let inside = false;
  for (const loop of loops) {
    const n = loop.length;
    if (n < 3) continue;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = loop[i].x;
      const yi = loop[i].y;
      const xj = loop[j].x;
      const yj = loop[j].y;
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** ¿(x,y) cae dentro del contorno exacto del grupo? */
export function pointInGroupContour(geom: GroupContourGeometry, x: number, y: number): boolean {
  return pointInContourLoops(geom.loops, x, y);
}

/** Caja de la píldora de etiqueta (aprox. para hit-test; el renderer mide el texto). */
export function groupContourLabelBox(geom: GroupContourGeometry, label: string): EnramadaBox {
  const txt = (label || "Grupo").replace(/\s+/g, " ").trim().slice(0, 42) || "Grupo";
  const w = Math.min(250, 50 + (txt.length + 5) * 6.4);
  return { x: geom.label.x, y: geom.label.y, w, h: 23, r: 11.5 };
}
