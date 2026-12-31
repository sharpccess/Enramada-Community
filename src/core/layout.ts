/**
 * Tropikal Enramada — LAYOUTS deterministas («Recolocar», F2).
 *
 * Disposiciones para reorganizar el mapa en un gesto:
 *   automática · radial (default) · derecha · izquierda · ambos lados ·
 *   organigrama · árbol vertical · ciclo
 *
 * Garantías:
 *  - DETERMINISTA: sin azar ni relojes; misma entrada ⇒ mismas posiciones.
 *  - SIN SOLAPES: las cajas de `enramadaNodeBox` (pod/tarjeta, raíz incluida)
 *    quedan disjuntas con margen. Radial separa por anillos (radios que suman
 *    los radios circunscritos de cada nivel) y por sectores angulares (cada hoja
 *    ocupa un sector; dos nodos del mismo nivel tienen sectores disjuntos). Los
 *    layouts en árbol reparten hojas en filas/columnas uniformes y centran a
 *    cada padre sobre su rango de hojas.
 *  - PLEGADO: se calcula el árbol COMPLETO (los nodos ocultos por una rama
 *    plegada también reciben su sitio), así al desplegar no saltan ni pisan a
 *    nadie.
 *  - FIJADOS: los nodos con `pinned: true` conservan su posición exacta; los
 *    demás se apartan de ellos si hace falta (relajación AABB determinista).
 *    Con `{ all: true }` («Recolocar todo») se sueltan los fijados y se
 *    recoloca todo.
 */
import {
  enramadaNodeBox,
  rootOf,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";
import {
  enramadaNodeTerritory,
  territoryFromBox,
  type EnramadaTerritory,
} from "./layoutScale";
import { growthLayoutReserve } from "./growth";

export type EnramadaLayout =
  | "auto"
  | "radial"
  | "right"
  | "left"
  | "both"
  | "org"
  | "tree"
  | "cycle";

/** Disposición inicial de todo mapa nuevo (Derecha en columnas, estilo MindManager). */
export const ENRAMADA_DEFAULT_LAYOUT: EnramadaLayout = "right";

export const ENRAMADA_LAYOUTS: readonly EnramadaLayout[] = [
  "auto",
  "radial",
  "right",
  "left",
  "both",
  "org",
  "tree",
  "cycle",
] as const;

export const ENRAMADA_LAYOUT_LABELS: Record<EnramadaLayout, { es: string; en: string; pt: string; fr: string; de: string }> = {
  auto: { es: "Automática", en: "Automatic", pt: "Automática", fr: "Automatique", de: "Automatisch" },
  radial: { es: "Radial", en: "Radial", pt: "Radial", fr: "Radial", de: "Radial" },
  right: { es: "Derecha", en: "Right", pt: "Direita", fr: "Droite", de: "Rechts" },
  left: { es: "Izquierda", en: "Left", pt: "Esquerda", fr: "Gauche", de: "Links" },
  both: { es: "Ambos lados", en: "Both sides", pt: "Ambos os lados", fr: "Deux côtés", de: "Beide Seiten" },
  org: { es: "Organigrama", en: "Org chart", pt: "Organograma", fr: "Organigramme", de: "Organigramm" },
  tree: { es: "Árbol vertical", en: "Vertical tree", pt: "Árvore vertical", fr: "Arbre vertical", de: "Vertikaler Baum" },
  cycle: { es: "Ciclo", en: "Cycle", pt: "Ciclo", fr: "Cycle", de: "Zyklus" },
};

export function isEnramadaLayout(v: unknown): v is EnramadaLayout {
  return typeof v === "string" && (ENRAMADA_LAYOUTS as readonly string[]).includes(v);
}

export interface RecolocarOptions {
  /** Suelta los fijados (`pinned`) y recoloca TODO. Por defecto: los respeta. */
  all?: boolean;
  /** Centro del layout (por defecto, la posición actual de la raíz). */
  cx?: number;
  cy?: number;
  /** Recoloca SÓLO el subárbol de este nodo (layout por rama), anclado en él. */
  rootId?: string | null;
  /** Escala de separación entre nodos (0.5..2; 1 = holgura por defecto). */
  spacing?: number;
  /** Al recolocar orgánico: deja los nexos en trazado curvo para que fluyan. */
  curveEdges?: boolean;
}

export const ENRAMADA_SPACING_MIN = 0.5;
export const ENRAMADA_SPACING_MAX = 2;
export const ENRAMADA_SPACING_DEFAULT = 1;

/** Normaliza la escala de separación (basura → 1; se acota a 0.5..2 con 2 decimales). */
export function cleanEnramadaSpacing(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return ENRAMADA_SPACING_DEFAULT;
  return Math.round(Math.min(ENRAMADA_SPACING_MAX, Math.max(ENRAMADA_SPACING_MIN, n)) * 100) / 100;
}

const WORLD_LIMIT = 20000;

const round1 = (v: number): number => Math.round(v * 10) / 10;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

interface Pt {
  x: number;
  y: number;
}

interface Size {
  /** Caja real (sin aire). */
  w: number;
  h: number;
  /** radio circunscrito de la caja real: separa cajas con círculos. */
  rho: number;
  /** Aire de respiro por lado (territorio) ya escalado por la disposición. */
  airW: number;
  airH: number;
  /** Caja territorial (caja real + aire por los cuatro lados). */
  tw: number;
  th: number;
  /** Radio circunscrito del territorio. */
  trho: number;
}

function sizeOfTerritory(t: EnramadaTerritory): Size {
  return {
    w: t.w,
    h: t.h,
    rho: t.boxRho,
    airW: t.airW,
    airH: t.airH,
    tw: t.territoryW,
    th: t.territoryH,
    trho: t.rho,
  };
}

const FALLBACK_SIZE: Size = sizeOfTerritory(territoryFromBox({ x: 0, y: 0, w: 88, h: 88, r: 44 }, 1, 1));

interface TreeInfo {
  root: EnramadaNode;
  kids: Map<string, EnramadaNode[]>;
  depth: Map<string, number>;
  lo: Map<string, number>;
  hi: Map<string, number>;
  leafCount: number;
  maxDepth: number;
  sizes: Map<string, Size>;
}

function sizesOf(map: EnramadaMap, root: EnramadaNode, airScale = 1): Map<string, Size> {
  const out = new Map<string, Size>();
  /* A10: con zarcillos activos se reserva holgura por nodo para que al
     recolocar no nazcan nodos/paneles encima del territorio de los brotes.
     Sin growth (reserva 0) el layout es idéntico al clásico. */
  const reserve = growthLayoutReserve(map.growth);
  for (const n of map.nodes) {
    const s = sizeOfTerritory(enramadaNodeTerritory(n, n === root, airScale));
    if (reserve > 0) {
      s.airW += reserve;
      s.airH += reserve;
      s.tw += reserve * 2;
      s.th += reserve * 2;
      s.trho = Math.hypot(s.tw / 2, s.th / 2);
    }
    out.set(n.id, s);
  }
  return out;
}

function analyze(map: EnramadaMap, airScale = 1): TreeInfo | null {
  const root = rootOf(map);
  if (!root) return null;
  const rawKids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.id === root.id || n.parentId === null) continue;
    const list = rawKids.get(n.parentId);
    if (list) list.push(n);
    else rawKids.set(n.parentId, [n]);
  }
  /* Un nodo plegado ocupa el sitio de una hoja: sus descendientes no reservan
     carriles ni hueco en el layout (así el espacio se comprime de verdad). */
  const hidden = new Set<string>();
  const markHidden = (id: string): void => {
    for (const k of rawKids.get(id) ?? []) {
      if (hidden.has(k.id)) continue;
      hidden.add(k.id);
      markHidden(k.id);
    }
  };
  for (const n of map.nodes) if (n.collapsed === true) markHidden(n.id);
  const kids = new Map<string, EnramadaNode[]>();
  for (const [pid, list] of rawKids) {
    const visible = list.filter((k) => !hidden.has(k.id));
    if (visible.length > 0) kids.set(pid, visible);
  }
  const depth = new Map<string, number>();
  const lo = new Map<string, number>();
  const hi = new Map<string, number>();
  const seen = new Set<string>();
  let leafCount = 0;
  let maxDepth = 0;
  const walk = (node: EnramadaNode, d: number): void => {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    depth.set(node.id, d);
    if (d > maxDepth) maxDepth = d;
    const ch = (kids.get(node.id) ?? []).filter((k) => !seen.has(k.id));
    if (ch.length === 0) {
      lo.set(node.id, leafCount);
      hi.set(node.id, leafCount);
      leafCount++;
      return;
    }
    let first = Infinity;
    let last = -Infinity;
    for (const k of ch) {
      walk(k, d + 1);
      const kl = lo.get(k.id);
      const kh = hi.get(k.id);
      if (kl != null) first = Math.min(first, kl);
      if (kh != null) last = Math.max(last, kh);
    }
    if (!Number.isFinite(first)) {
      lo.set(node.id, leafCount);
      hi.set(node.id, leafCount);
      leafCount++;
    } else {
      lo.set(node.id, first);
      hi.set(node.id, last);
    }
  };
  walk(root, 0);
  /* Nodos inalcanzables (mapas raros): hoja propia para que no queden sin sitio.
     Los ocultos por un pliegue sí son alcanzables como descendientes, pero no deben reservar sitio. */
  for (const n of map.nodes) {
    if (seen.has(n.id) || hidden.has(n.id)) continue;
    seen.add(n.id);
    depth.set(n.id, 1);
    lo.set(n.id, leafCount);
    hi.set(n.id, leafCount);
    leafCount++;
  }
  return {
    root,
    kids,
    depth,
    lo,
    hi,
    leafCount: Math.max(1, leafCount),
    maxDepth,
    sizes: sizesOf(map, root, airScale),
  };
}

/* ------------------------------------------------------------------ */
/* Radial: sectores por rama + distancia y abanico locales por subárbol */
/* ------------------------------------------------------------------ */

/** Escala suave de separación: sqrt(sp) da más aire sin duplicar radios (0.5→0.71, 2→1.41). */
function radialScale(sp: number): number {
  return Math.sqrt(clamp(sp, ENRAMADA_SPACING_MIN, ENRAMADA_SPACING_MAX));
}

/** Aire adaptativo según densidad: mapas con más nodos/ramas reciben algo más
 *  de holgura sin volver a duplicar el tamaño (1 en mapas pequeños; tope 1.28). */
function densityFactor(nodeCount: number): number {
  const n = Math.max(0, nodeCount);
  return clamp(1 + 0.1 * Math.log2(1 + n / 8), 1, 1.28);
}

/**
 * Radial por ramas:
 *  - Cada rama principal (hijo de la raíz) recibe un sector del círculo
 *    proporcional a sus HOJAS reales, con una pequeña holgura angular.
 *  - Dentro de cada sector, los hijos se reparten en un abanico local
 *    (sub-sectores proporcionales a sus hojas) alrededor de la dirección
 *    del padre; los primos no roban ángulo ni radio a otras ramas.
 *  - La distancia padre→hijo depende SÓLO del subárbol del hijo (cajas
 *    reales `rho` + holgura + crecimiento amortiguado por sqrt(hojas)), de
 *    modo que las ramas pequeñas quedan cerca y las grandes se abren más.
 *  - `sp` se aplica con raíz cuadrada (holguras y crecimiento): compacto en
 *    0.5 sin solapes y aireado en 2 sin radios desproporcionados.
 */
function layoutRadialTidy(info: TreeInfo, cx: number, cy: number, sp: number): Map<string, Pt> {
  const { root, kids, lo, hi, sizes } = info;
  const pos = new Map<string, Pt>();
  pos.set(root.id, { x: cx, y: cy });
  const rootKids = (kids.get(root.id) ?? []).filter((k) => k.id !== root.id);
  if (rootKids.length === 0) return pos;

  const scale = radialScale(sp);
  const dens = densityFactor(info.sizes.size);
  const sizeOf = (n: EnramadaNode): Size => sizes.get(n.id) ?? FALLBACK_SIZE;
  /* Territorio (caja real + aire proporcional) ya escalado en `info.sizes`:
     la distancia padre→hijo es la suma de radios territoriales, nunca una
     holgura fija; las tarjetas/paneles grandes reservan radios mayores. */
  const trhoOf = (n: EnramadaNode): number => sizeOf(n).trho;
  const leavesOf = (n: EnramadaNode): number => Math.max(1, (hi.get(n.id) ?? 0) - (lo.get(n.id) ?? 0) + 1);
  /* Crecimiento por subárbol: más hojas propias ⇒ el nodo se separa más de su padre
     para que su abanico local quepa; proporcional a sqrt(hojas) y amortiguado por sp. */
  const growOf = (n: EnramadaNode): number => 40 * (Math.sqrt(leavesOf(n)) - 1) * scale;
  const stepOf = (parent: EnramadaNode, child: EnramadaNode): number =>
    trhoOf(parent) + trhoOf(child) + growOf(child);
  /* Si la raíz tiene muchas ramas, se abre un anillo extra para que el centro
     respire y los troncos no salgan amontonados. Adaptativo por nº de ramas. */
  const rootFanExtra = (B: number): number => (B > 2 ? Math.min(64, (B - 2) * 11) * scale * dens : 0);

  interface Slot {
    node: EnramadaNode;
    a: number;
    b: number;
    r: number;
  }
  const queue: Slot[] = [];
  /* Sectores de las ramas principales: proporcionales a hojas reales + holgura entre ellos. */
  const B = rootKids.length;
  const totalLeaves = rootKids.reduce((sum, k) => sum + leavesOf(k), 0) || 1;
  const rootGap = B > 1 ? Math.min(0.14 * scale, (Math.PI * 2 * 0.2) / B) : 0;
  const usableRoot = Math.PI * 2 - rootGap * B;
  let cursor = -Math.PI / 2 + rootGap / 2;
  const rootExtra = rootFanExtra(B);
  for (const k of rootKids) {
    const w = (usableRoot * leavesOf(k)) / totalLeaves;
    queue.push({ node: k, a: cursor, b: cursor + w, r: stepOf(root, k) + rootExtra });
    cursor += w + rootGap;
  }

  for (let qi = 0; qi < queue.length; qi++) {
    const item = queue[qi];
    const { node, a, b, r } = item;
    const theta = (a + b) / 2;
    pos.set(node.id, { x: cx + Math.cos(theta) * r, y: cy + Math.sin(theta) * r });
    const ch = (kids.get(node.id) ?? []).filter((k) => k.id !== root.id && k.id !== node.id);
    if (ch.length === 0) continue;
    const span = b - a;
    const n = ch.length;
    /* Holgura local entre sub-abanicos dentro del sector del padre (márgenes incluidos);
       crece con el nº de hijos para que los abanicos densos no se encimen. */
    const pad = n > 1 ? Math.min(0.46, (0.06 * (n + 1) + 0.022 * n) * scale) : 0;
    const gapK = n > 1 ? (span * pad) / (n + 1) : 0;
    const usable = span - gapK * (n + 1);
    /* Peso angular del hijo: hojas reales + extra si su caja es ancha (tarjeta),
       para que no invada el carril de un hermano pod y lo tape. */
    const wOf = (c: EnramadaNode): number => leavesOf(c) * (1 + Math.min(2.5, Math.max(0, (sizeOf(c).w - 88) / 160)));
    const sumW = ch.reduce((sum, c) => sum + wOf(c), 0) || 1;
    let cur = a + (n > 1 ? gapK : 0);
    for (const c of ch) {
      const w = (usable * wOf(c)) / sumW;
      queue.push({ node: c, a: cur, b: cur + w, r: r + stepOf(node, c) });
      cur += w + gapK;
    }
  }

  /* Cierre sin solapes: si dos cajas reales aún se pisan (p. ej. tarjetas anchas
     hermanas en un sector estrecho), se empuja el subárbol más externo
     alejándolo de su padre (traslación, conserva ángulos relativos y el orden
     de hermanos: no lo esconde detrás de otra hoja). Determinista. */
  const placed = [root, ...collect(info)].filter((n) => pos.has(n.id));
  const parOf = new Map<string, string>();
  for (const [pid, list] of kids) for (const k of list) if (k.id !== root.id) parOf.set(k.id, pid);
  const bx = placed.map((n) => pos.get(n.id) as Pt);
  const bs = placed.map((n) => sizes.get(n.id) ?? FALLBACK_SIZE);
  /* Los territorios ya incluyen el aire de cada nodo; sólo se guarda un
     colchón mínimo para el redondeo a 0.1 del resultado. */
  const fit = 0.5;
  const subtreeIds = (id: string): string[] => {
    const out: string[] = [id];
    for (let i = 0; i < out.length; i++) {
      for (const k of kids.get(out[i]) ?? []) if (k.id !== root.id && pos.has(k.id)) out.push(k.id);
    }
    return out;
  };
  const indexOf = new Map(placed.map((n, i) => [n.id, i] as const));
  for (let iter = 0; iter < 220; iter++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const pi = bx[i];
        const pj = bx[j];
        if (!boxesOverlap(pi, bs[i], pj, bs[j], fit)) continue;
        const iRoot = placed[i].id === root.id;
        const jRoot = placed[j].id === root.id;
        const ri = iRoot ? 0 : Math.hypot(pi.x - cx, pi.y - cy);
        const rj = jRoot ? 0 : Math.hypot(pj.x - cx, pj.y - cy);
        let mi = j;
        let fi = i;
        if (iRoot) {
          mi = j;
          fi = i;
        } else if (jRoot) {
          mi = i;
          fi = j;
        } else if (ri > rj + 1e-6) {
          mi = i;
          fi = j;
        }
        const pm = bx[mi];
        const pf = bx[fi];
        const movedNode = placed[mi];
        const pPos = pos.get(parOf.get(movedNode.id) ?? root.id) ?? { x: cx, y: cy };
        let ux = pm.x - pPos.x;
        let uy = pm.y - pPos.y;
        let len = Math.hypot(ux, uy);
        if (len < 1e-6) {
          ux = pm.x - cx;
          uy = pm.y - cy;
          len = Math.hypot(ux, uy);
        }
        if (len < 1e-6) continue;
        ux /= len;
        uy /= len;
        const needX = (bs[mi].tw + bs[fi].tw) / 2 + fit + 0.5;
        const needY = (bs[mi].th + bs[fi].th) / 2 + fit + 0.5;
        const dx = pm.x - pf.x;
        const dy = pm.y - pf.y;
        const tFor = (d: number, u: number, need: number): number => {
          const au = Math.abs(u);
          if (au < 1e-3) return Infinity;
          return Math.max(0, d * u >= 0 ? (need - Math.abs(d)) / au : (need + Math.abs(d)) / au);
        };
        const t = Math.min(tFor(dx, ux, needX), tFor(dy, uy, needY));
        if (!(t > 0) || !Number.isFinite(t)) continue;
        /* Traslación del subárbol del nodo movido alejándolo de su padre. */
        const sx = ux * t;
        const sy = uy * t;
        for (const id of subtreeIds(movedNode.id)) {
          const idx = indexOf.get(id);
          if (idx == null) continue;
          const q = bx[idx];
          q.x += sx;
          q.y += sy;
          pos.set(id, { x: q.x, y: q.y });
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return pos;
}

function collect(info: TreeInfo): EnramadaNode[] {
  const out: EnramadaNode[] = [];
  const seen = new Set<string>();
  const stack: EnramadaNode[] = [info.root];
  while (stack.length > 0) {
    const cur = stack.shift() as EnramadaNode;
    if (seen.has(cur.id)) continue;
    seen.add(cur.id);
    if (cur !== info.root) out.push(cur);
    for (const k of info.kids.get(cur.id) ?? []) if (!seen.has(k.id)) stack.push(k);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Árbol horizontal (derecha / izquierda) y ambos lados                */
/* ------------------------------------------------------------------ */

/**
 * Coloca un lado del árbol horizontal (sign = +1 derecha, -1 izquierda).
 * Columnas limpias por profundidad: la separación entre dos columnas es la
 * suma de sus territorios (ancho real máximo + aire proporcional por lado),
 * nunca una holgura fija. Cada subárbol ocupa una banda vertical de territorio
 * (hijo + descendientes) y las bandas hermanas se tocan por sus territorios:
 * el aire entre cajas reales es siempre aire(A)+aire(B). Cada padre queda
 * centrado entre su primer y su último hijo (o alineado en cadenas).
 */
function layoutSide(
  info: TreeInfo,
  sideKids: EnramadaNode[],
  sign: 1 | -1,
  cx: number,
  cy: number,
  out: Map<string, Pt>,
): void {
  const { root, kids, depth, sizes } = info;
  if (sideKids.length === 0) return;
  const sizeOf = (n: EnramadaNode): Size => sizes.get(n.id) ?? FALLBACK_SIZE;

  /* Nodos del lado (subárboles de las ramas principales), en orden estable. */
  const sideNodes: EnramadaNode[] = [];
  const sideSet = new Set<string>();
  const stack = sideKids.slice();
  while (stack.length > 0) {
    const n = stack.pop() as EnramadaNode;
    if (sideSet.has(n.id)) continue;
    sideSet.add(n.id);
    sideNodes.push(n);
    const ch = kids.get(n.id) ?? [];
    for (let i = ch.length - 1; i >= 0; i--) {
      if (!sideSet.has(ch[i].id)) stack.push(ch[i]);
    }
  }
  if (sideNodes.length === 0) return;

  /* Columnas limpias por profundidad: el ancho TERRITORIAL máximo de cada
   * nivel manda (una tarjeta/panel ancho abre su columna) y las cadenas de
   * hijo único quedan alineadas en su fila. */
  const maxD = Math.max(...sideNodes.map((n) => depth.get(n.id) ?? 1));
  const colTw: number[] = new Array(maxD + 1).fill(0);
  colTw[0] = sizeOf(root).tw;
  for (const n of sideNodes) {
    const d = depth.get(n.id) ?? 1;
    colTw[d] = Math.max(colTw[d], sizeOf(n).tw);
  }
  const xAt: number[] = [cx];
  for (let d = 1; d <= maxD; d++) {
    const prev = colTw[d - 1] > 0 ? colTw[d - 1] : sizeOf(root).tw;
    const cur = colTw[d] > 0 ? colTw[d] : prev;
    xAt[d] = xAt[d - 1] + sign * ((prev + cur) / 2);
  }

  interface TidyBlock {
    id: string;
    /** Altura total de la banda territorial del subárbol (incluye al nodo). */
    span: number;
    /** Centro del nodo dentro de su propia banda (desde el tope de la banda). */
    rootRel: number;
    /** Desplazamiento del tope de este bloque dentro de la banda del padre. */
    top: number;
    kids: TidyBlock[];
  }

  /* Tidy tree vertical con territorios: cada subárbol ocupa una banda contigua
   * y las bandas hermanas se apilan tocándose (sus territorios se tocan, de
   * modo que entre cajas reales queda el aire proporcional de ambos); el padre
   * queda centrado entre su primer y su último hijo. */
  const inProgress = new Set<string>();
  const build = (n: EnramadaNode): TidyBlock => {
    const th = sizeOf(n).th;
    const ch = (kids.get(n.id) ?? []).filter((k) => sideSet.has(k.id) && !inProgress.has(k.id));
    if (ch.length === 0) return { id: n.id, span: th, rootRel: th / 2, top: 0, kids: [] };
    inProgress.add(n.id);
    const built: TidyBlock[] = [];
    let cursor = 0;
    for (const c of ch) {
      const b = build(c);
      b.top = cursor;
      built.push(b);
      cursor += b.span;
    }
    inProgress.delete(n.id);
    const blockH = cursor;
    const first = built[0];
    const last = built[built.length - 1];
    const mid = (first.top + first.rootRel + (last.top + last.rootRel)) / 2;
    const topPad = Math.max(0, th / 2 - mid);
    const bottomPad = Math.max(0, th / 2 - (blockH - mid));
    for (const b of built) b.top += topPad;
    return { id: n.id, span: topPad + blockH + bottomPad, rootRel: topPad + mid, top: 0, kids: built };
  };

  const parts: TidyBlock[] = [];
  let cursor = 0;
  for (const k of sideKids) {
    if (!sideSet.has(k.id)) continue;
    const b = build(k);
    b.top = cursor;
    parts.push(b);
    cursor += b.span;
  }
  if (parts.length === 0) return;
  const first = parts[0];
  const last = parts[parts.length - 1];
  const mid = (first.top + first.rootRel + (last.top + last.rootRel)) / 2;
  const shiftY = cy - mid;

  const place = (b: TidyBlock, topAbs: number): void => {
    const d = depth.get(b.id) ?? 1;
    out.set(b.id, {
      x: xAt[Math.min(d, xAt.length - 1)] ?? cx,
      y: topAbs + b.rootRel,
    });
    for (const c of b.kids) place(c, topAbs + c.top);
  };
  for (const p of parts) place(p, shiftY + p.top);
  out.set(root.id, { x: cx, y: cy });
}

/** Partición determinista de los hijos de la raíz en dos lados equilibrados. */
function splitSides(info: TreeInfo): { right: EnramadaNode[]; left: EnramadaNode[] } {
  const rootKids = info.kids.get(info.root.id) ?? [];
  const weightOf = (n: EnramadaNode): number => Math.max(1, (info.hi.get(n.id) ?? 0) - (info.lo.get(n.id) ?? 0) + 1);
  const right: EnramadaNode[] = [];
  const left: EnramadaNode[] = [];
  let wr = 0;
  let wl = 0;
  for (const k of rootKids) {
    if (wr <= wl) {
      right.push(k);
      wr += weightOf(k);
    } else {
      left.push(k);
      wl += weightOf(k);
    }
  }
  return { right, left };
}

/* ------------------------------------------------------------------ */
/* Vertical (organigrama / árbol): filas por profundidad, hojas en carriles */
/* ------------------------------------------------------------------ */

function layoutVerticalTidy(info: TreeInfo, cx: number, cy: number): Map<string, Pt> {
  const { root, depth, maxDepth, sizes } = info;
  const pos = new Map<string, Pt>();
  const sizeOf = (n: EnramadaNode): Size => sizes.get(n.id) ?? FALLBACK_SIZE;
  const all = [root, ...collect(info)];

  /* Filas por profundidad: la altura territorial máxima de cada nivel manda
   * (filas consecutivas se tocan por territorios: aire proporcional entre
   * cajas reales, sin rejilla de paso fijo). */
  const rowTh: number[] = new Array(maxDepth + 1).fill(0);
  for (const n of all) {
    const d = depth.get(n.id) ?? 0;
    if (d >= 0 && d < rowTh.length) rowTh[d] = Math.max(rowTh[d], sizeOf(n).th);
  }
  const yAt: number[] = [0];
  for (let d = 1; d <= maxDepth; d++) {
    const prev = rowTh[d - 1] > 0 ? rowTh[d - 1] : sizeOf(root).th;
    const cur = rowTh[d] > 0 ? rowTh[d] : prev;
    yAt[d] = yAt[d - 1] + (prev + cur) / 2;
  }

  interface HBlock {
    id: string;
    /** Ancho total de la banda territorial del subárbol. */
    span: number;
    /** Centro del nodo dentro de su banda (desde el borde izquierdo). */
    rootRel: number;
    /** Desplazamiento del borde izquierdo dentro de la banda del padre. */
    left: number;
    kids: HBlock[];
  }

  /* Tidy tree horizontal con territorios: cada subárbol reserva el ancho de su
   * territorio y el de sus hijos; las bandas hermanas se tocan por sus
   * territorios (nunca una rejilla uniforme) y cada padre se centra sobre su
   * primer y último hijo. */
  const inProgress = new Set<string>();
  const build = (n: EnramadaNode): HBlock => {
    const tw = sizeOf(n).tw;
    const ch = (info.kids.get(n.id) ?? []).filter((k) => !inProgress.has(k.id));
    if (ch.length === 0) return { id: n.id, span: tw, rootRel: tw / 2, left: 0, kids: [] };
    inProgress.add(n.id);
    const built: HBlock[] = [];
    let cursor = 0;
    for (const c of ch) {
      const b = build(c);
      b.left = cursor;
      built.push(b);
      cursor += b.span;
    }
    inProgress.delete(n.id);
    const blockW = cursor;
    const first = built[0];
    const last = built[built.length - 1];
    const mid = (first.left + first.rootRel + (last.left + last.rootRel)) / 2;
    const leftPad = Math.max(0, tw / 2 - mid);
    const rightPad = Math.max(0, tw / 2 - (blockW - mid));
    for (const b of built) b.left += leftPad;
    return { id: n.id, span: leftPad + blockW + rightPad, rootRel: leftPad + mid, left: 0, kids: built };
  };

  const rootBlock = build(root);
  const place = (b: HBlock, leftAbs: number): void => {
    const d = depth.get(b.id) ?? 0;
    pos.set(b.id, {
      x: leftAbs + b.rootRel,
      y: cy + (yAt[Math.min(d, yAt.length - 1)] ?? 0),
    });
    for (const c of b.kids) place(c, leftAbs + c.left);
  };
  place(rootBlock, cx - rootBlock.rootRel);
  return pos;
}

/* ------------------------------------------------------------------ */
/* Resolución de solapes con nodos fijados (AABB determinista)         */
/* ------------------------------------------------------------------ */

/** Solape de dos TERRITORIOS (caja real + aire por lado) con colchón extra. */
function boxesOverlap(a: Pt, sa: Size, b: Pt, sb: Size, margin: number): { ox: number; oy: number } | null {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  const ox = (sa.tw + sb.tw) / 2 + margin - dx;
  const oy = (sa.th + sb.th) / 2 + margin - dy;
  if (ox > 0 && oy > 0) return { ox, oy };
  return null;
}

function resolveWithPinned(map: EnramadaMap, pos: Map<string, Pt>, pinned: Set<string>, airScale = 1): void {
  if (pinned.size === 0) return;
  const list = map.nodes;
  const sizes = new Map<string, Size>();
  const root = rootOf(map);
  for (const n of list) {
    sizes.set(n.id, sizeOfTerritory(enramadaNodeTerritory(n, n === root, airScale)));
  }
  const SAFETY = 0.5;
  for (let iter = 0; iter < 240; iter++) {
    let moved = false;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const pa = pos.get(a.id);
        const pb = pos.get(b.id);
        if (!pa || !pb) continue;
        const sa = sizes.get(a.id) as Size;
        const sb = sizes.get(b.id) as Size;
        const hit = boxesOverlap(pa, sa, pb, sb, SAFETY);
        if (!hit) continue;
        const pinA = pinned.has(a.id);
        const pinB = pinned.has(b.id);
        if (pinA && pinB) continue;
        const axisX = hit.ox <= hit.oy;
        const push = (axisX ? hit.ox : hit.oy) + 0.25;
        let dir: number;
        if (axisX) {
          const dx = pb.x - pa.x;
          dir = dx > 0.001 ? 1 : dx < -0.001 ? -1 : (i + j) % 2 === 0 ? 1 : -1;
        } else {
          const dy = pb.y - pa.y;
          dir = dy > 0.001 ? 1 : dy < -0.001 ? -1 : (i + j) % 2 === 0 ? 1 : -1;
        }
        if (!pinA && !pinB) {
          if (axisX) {
            pa.x -= (dir * push) / 2;
            pb.x += (dir * push) / 2;
          } else {
            pa.y -= (dir * push) / 2;
            pb.y += (dir * push) / 2;
          }
        } else if (!pinA) {
          if (axisX) pa.x -= dir * push;
          else pa.y -= dir * push;
        } else {
          if (axisX) pb.x += dir * push;
          else pb.y += dir * push;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
}

/* ------------------------------------------------------------------ */
/* Layout por rama y ciclo                                             */
/* ------------------------------------------------------------------ */

/** Ciclo: raíz al centro y ramas alrededor con cada subárbol en su sector
 *  (misma geometría de carriles que el radial; los hijos no se apilan en la
 *  misma recta aunque una rama tenga varios niveles). */
function layoutCycle(info: TreeInfo, cx: number, cy: number, sp: number): Map<string, Pt> {
  return layoutRadialTidy(info, cx, cy, sp);
}

/* ------------------------------------------------------------------ */
/* Gracia orgánica: abanico en arcos controlado por semilla            */
/* ------------------------------------------------------------------ */

function organicHash(seed: number, key: string): number {
  let h = ((Number.isFinite(seed) ? Math.floor(seed) : 0) ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/**
 * Abanico orgánico: cada nodo gira y respira alrededor de su padre (ángulo y
 * radio derivados de la semilla del mapa + id), con una leve comba lateral en
 * arco. Se procesa en orden BFS para que los hijos sigan la curva del padre.
 * Después se resuelven solapes con `resolveWithPinned` (raíz anclada).
 */
function organicize(info: TreeInfo, map: EnramadaMap, pos: Map<string, Pt>, strength: number, airScale = 1): void {
  const order = collect(info);
  /* Posiciones base del layout (antes de la gracia orgánica): el desplazamiento
   * local de cada rama se calcula contra su arista base y se acota, para que en
   * árboles grandes no gire subárboles enteros cientos de px fuera de su fila. */
  const base = new Map<string, Pt>();
  for (const [id, p] of pos) base.set(id, { x: p.x, y: p.y });
  for (const n of order) {
    const baseParent = n.parentId ? base.get(n.parentId) : null;
    const baseCur = base.get(n.id);
    const parentNow = n.parentId ? pos.get(n.parentId) : null;
    if (!baseParent || !baseCur || !parentNow) continue;
    const dx = baseCur.x - baseParent.x;
    const dy = baseCur.y - baseParent.y;
    const len0 = Math.hypot(dx, dy);
    if (len0 < 0.5) continue;
    const depth = info.depth.get(n.id) ?? 1;
    const hAng = organicHash(map.seed, `${n.id}:fan`);
    const hRad = organicHash(map.seed, `${n.id}:rad`);
    const hArc = organicHash(map.seed, `${n.id}:arc`);
    const ang = (hAng * 2 - 1) * strength * (depth === 1 ? 0.85 : 1);
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const scale = 1 + (hRad * 2 - 1) * 0.085;
    const rx = (dx * cos - dy * sin) * scale;
    const ry = (dx * sin + dy * cos) * scale;
    const len = Math.hypot(rx, ry) || 1;
    const bend = (hArc * 2 - 1) * Math.min(54, len * 0.13) * (depth > 1 ? 1 : 0.55);
    /* Desplazamiento local de esta arista respecto a su vector base, acotado. */
    let sx = rx + (-ry / len) * bend - dx;
    let sy = ry + (rx / len) * bend - dy;
    const shift = Math.hypot(sx, sy);
    const maxLocal = Math.min(90, 22 + len0 * 0.12);
    if (shift > maxLocal) {
      const k = maxLocal / shift;
      sx *= k;
      sy *= k;
    }
    /* El hijo hereda la traslación del padre y añade su comba local acotada. */
    pos.set(n.id, { x: parentNow.x + dx + sx, y: parentNow.y + dy + sy });
  }
  /* Caja de la raíz anclada; el resto se separa por territorios si el abanico los acercó. */
  resolveWithPinned(map, pos, new Set([info.root.id]), airScale);
}

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

/**
 * Elige la disposición para el orden automático según la forma del árbol:
 *  - Estrella plana pequeña (2–8 ramas principales, ≤2 niveles, sin cadenas
 *    de hijo único, ≤12 nodos): «radial» compacto.
 *  - Todo lo demás (cadenas profundas, muchos nodos o ramas densas):
 *    «right» (Derecha equilibrada MindManager, columnas limpias).
 */
export function autoLayoutForMap(map: EnramadaMap): EnramadaLayout {
  const info = analyze(map);
  if (!info) return "right";
  const rootKids = (info.kids.get(info.root.id) ?? []).length;
  const total = map.nodes.length;
  let unary = 0;
  let maxKids = 0;
  

  let bigBoxes = false;
  for (const n of map.nodes) {
    const s = info.sizes.get(n.id);
    if (s && (s.w > 320 || s.h > 220)) {
      bigBoxes = true;
    }
    const c = (info.kids.get(n.id) ?? []).length;
    if (c === 1) unary++;
    if (c > maxKids) maxKids = c;
  }
  const flatStar =
    total >= 3 &&
    total <= 12 &&
    info.maxDepth <= 2 &&
    rootKids >= 2 &&
    rootKids <= 8 &&
    maxKids <= 8 &&
    unary === 0 &&
    !bigBoxes;
  return flatStar ? "radial" : "right";
}

function computePositions(map: EnramadaMap, layout: EnramadaLayout, cx: number, cy: number, sp: number): Map<string, Pt> {
  const resolved: EnramadaLayout = layout === "auto" ? autoLayoutForMap(map) : layout;
  const dens = densityFactor(map.nodes.length);
  /* El aire del territorio se escala con la separación elegida y la densidad;
   * org/tree conservan su carácter (organigrama más aireado, árbol compacto). */
  const airScale =
    resolved === "radial" || resolved === "cycle"
      ? radialScale(sp) * (1 + (dens - 1) * 0.35)
      : resolved === "org"
        ? sp * dens * 1.6
        : resolved === "tree"
          ? sp * dens
          : sp * dens;
  const info = analyze(map, airScale);
  const pos = new Map<string, Pt>();
  if (!info) return pos;
  if (resolved === "radial") return layoutRadialTidy(info, cx, cy, sp);
  if (resolved === "cycle") return layoutCycle(info, cx, cy, sp);
  if (resolved === "org" || resolved === "tree") posOver(pos, layoutVerticalTidy(info, cx, cy));
  else if (resolved === "both") {
    const { right, left } = splitSides(info);
    layoutSide(info, right, 1, cx, cy, pos);
    layoutSide(info, left, -1, cx, cy, pos);
    if (!pos.has(info.root.id)) pos.set(info.root.id, { x: cx, y: cy });
  } else {
    const sideKids = info.kids.get(info.root.id) ?? [];
    layoutSide(info, sideKids, resolved === "left" ? -1 : 1, cx, cy, pos);
    if (!pos.has(info.root.id)) pos.set(info.root.id, { x: cx, y: cy });
  }
  /* Abanico orgánico sólo donde aporta (auto con árbol derecho): Derecha,
   * Izquierda, Ambos lados, Organigrama y Árbol son ordenados y nítidos. */
  const orderedTidy =
    resolved === "both" || layout === "right" || layout === "left" || resolved === "org" || resolved === "tree";
  if (!orderedTidy) organicize(info, map, pos, 0.085, airScale);
  return pos;
}

function posOver(dst: Map<string, Pt>, src: Map<string, Pt>): void {
  for (const [id, pt] of src) dst.set(id, pt);
}

/** Submapa con el subárbol de `rootId` (él como raíz local) para recolocar una rama. */
function subtreeMap(map: EnramadaMap, rootId: string): EnramadaMap | null {
  const keep = new Set<string>([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of map.nodes) {
      if (n.parentId != null && keep.has(n.parentId) && !keep.has(n.id)) {
        keep.add(n.id);
        grew = true;
      }
    }
  }
  const nodes = map.nodes.filter((n) => keep.has(n.id));
  if (nodes.length === 0) return null;
  return {
    ...map,
    nodes: nodes.map((n) => (n.id === rootId ? { ...n, parentId: null } : n)),
  };
}

/**
 * Recoloca el mapa (o SÓLO la rama de `opts.rootId`, anclada en ese nodo) en
 * UN paso (un changeset): determinista, sin solapes y respetando plegado y
 * nodos fijados. Con `opts.all` suelta los fijados y recoloca todo. Devuelve
 * el mismo mapa si no hay nada que mover.
 */
export function recolocar(
  map: EnramadaMap,
  layout: EnramadaLayout = "radial",
  opts: RecolocarOptions = {},
): EnramadaMap {
  const root = rootOf(map);
  if (!root) return map;
  const mode: EnramadaLayout = isEnramadaLayout(layout) ? layout : "radial";
  const all = opts.all === true;
  const branchId = typeof opts.rootId === "string" && opts.rootId ? opts.rootId : null;
  const anchor = branchId ? map.nodes.find((n) => n.id === branchId) ?? null : root;
  if (!anchor) return map;
  const subset = branchId ? subtreeMap(map, branchId as string) : map;
  if (!subset) return map;
  const cx = Number.isFinite(opts.cx) ? (opts.cx as number) : anchor.x;
  const cy = Number.isFinite(opts.cy) ? (opts.cy as number) : anchor.y;
  const spacing = cleanEnramadaSpacing(opts.spacing);
  const pos = computePositions(subset, mode, cx, cy, spacing);
  const pinned = new Set<string>();
  if (!all) {
    for (const n of subset.nodes) if (n.pinned === true && pos.has(n.id)) pinned.add(n.id);
  }
  for (const id of pinned) {
    const n = map.nodes.find((x) => x.id === id);
    if (n) pos.set(id, { x: n.x, y: n.y });
  }
  if (pinned.size > 0) resolveWithPinned(subset, pos, pinned, spacing * densityFactor(subset.nodes.length));

  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (branchId && !pos.has(n.id) && n.id !== branchId) return n;
    const p = pos.get(n.id) ?? { x: n.x, y: n.y };
    const x = round1(clamp(Number.isFinite(p.x) ? p.x : n.x, -WORLD_LIMIT, WORLD_LIMIT));
    const y = round1(clamp(Number.isFinite(p.y) ? p.y : n.y, -WORLD_LIMIT, WORLD_LIMIT));
    const keepPinned = !all && n.pinned === true;
    const wantCurve = opts.curveEdges === true && !branchId ? n.parentId !== null && n.route !== "curve" : opts.curveEdges === true && pos.has(n.id) && n.id !== branchId && n.parentId !== null && n.route !== "curve";
    if (n.x === x && n.y === y && (n.pinned === true) === keepPinned && !wantCurve) return n;
    changed = true;
    const next: EnramadaNode = { ...n, x, y };
    if (n.pinned === true && all) delete next.pinned;
    if (wantCurve) next.route = "curve";
    return next;
  });
  if (!changed) return map;
  return { ...map, nodes };
}

/**
 * Reparación determinista de mapas guardados con cajas encimadas (p. ej.
 * borradores de IA creados con un núcleo antiguo o `.enramada` con
 * coordenadas solapadas): si no hay solapes devuelve el MISMO mapa; si los
 * hay, recoloca todo con la disposición indicada (por defecto Automática,
 * igual que un mapa nuevo) y suelta los fijados para garantizar 0 solapes.
 */
export function recolocarIfOverlapped(
  map: EnramadaMap,
  layout: EnramadaLayout = "auto",
  opts: RecolocarOptions = {},
): EnramadaMap {
  /* A10: con zarcillos activos el healing exige además la holgura reservada
     para los brotes (margin = reserva); sin growth la reserva es 0 y el
     comportamiento histórico no cambia. */
  const reserve = growthLayoutReserve(map.growth);
  if (enramadaOverlaps(map, reserve, true).length === 0) return map;
  const resolved: EnramadaLayout = layout === "auto" ? autoLayoutForMap(map) : layout;
  return recolocar(map, resolved, {
    ...opts,
    all: true,
    curveEdges: opts.curveEdges ?? resolved !== "radial",
  });
}

/** ¿Hay algún nodo fijado a mano en el mapa? */
export function countPinned(map: EnramadaMap): number {
  let n = 0;
  for (const node of map.nodes) if (node.pinned === true) n++;
  return n;
}

/**
 * Comprueba solapes de cajas (`enramadaNodeBox`) entre nodos VISIBLES; útil
 * para sondas y diagnóstico. Devuelve los pares que se solapan.
 */
export function enramadaOverlaps(map: EnramadaMap, margin = 0, visibleOnly = true): Array<[string, string]> {
  const root = rootOf(map);
  const hidden = new Set<string>();
  if (visibleOnly) {
    const allHidden = new Set<string>();
    const kids = new Map<string, EnramadaNode[]>();
    for (const n of map.nodes) {
      if (n.parentId === null) continue;
      const list = kids.get(n.parentId);
      if (list) list.push(n);
      else kids.set(n.parentId, [n]);
    }
    const mark = (id: string): void => {
      for (const k of kids.get(id) ?? []) {
        if (allHidden.has(k.id)) continue;
        allHidden.add(k.id);
        mark(k.id);
      }
    };
    for (const n of map.nodes) if (n.collapsed === true) mark(n.id);
    for (const id of allHidden) hidden.add(id);
  }
  const vis = map.nodes.filter((n) => !hidden.has(n.id));
  const boxes = vis.map((n) => enramadaNodeBox(n, n === root));
  const out: Array<[string, string]> = [];
  for (let i = 0; i < vis.length; i++) {
    for (let j = i + 1; j < vis.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + margin;
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + margin;
      if (ox > 0 && oy > 0) out.push([vis[i].id, vis[j].id]);
    }
  }
  return out;
}
