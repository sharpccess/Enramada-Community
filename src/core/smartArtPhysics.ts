/**
 * Motor físico del SmartArt (PoC: ciclo y organigrama).
 *
 * Usa `d3-force` sólo como integrador/planificador de fuerzas (sin DOM ni
 * timers internos): el paso es manual y determinista, con semilla propia y
 * asentamiento canónico reproducible. Las posiciones finales son derivadas:
 * el documento sigue guardando sólo `layout`, `finish`, `items`, `w` y `h`.
 */
import {
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Force,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import type { SmartArtRect } from "./smartArt";

export type SmartArtPhysicsLayout =
  | "list"
  | "process"
  | "timeline"
  | "cycle"
  | "org"
  | "radial"
  | "pyramid"
  | "funnel"
  | "matrix"
  | "compare"
  | "venn"
  | "network";

const PHYSICS_LAYOUTS: readonly SmartArtPhysicsLayout[] = [
  "list",
  "process",
  "timeline",
  "cycle",
  "org",
  "radial",
  "pyramid",
  "funnel",
  "matrix",
  "compare",
  "venn",
  "network",
];

export interface SmartArtBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SmartArtScene {
  layout: SmartArtPhysicsLayout;
  rects: SmartArtRect[];
  links: Array<{ a: number; b: number }>;
  busY?: number;
  /** Venn: número de círculos núcleo (min(3,n)); el resto son chips del raíl. */
  circles?: number;
  settled: boolean;
}

export interface SmartArtSimOptions {
  /** Rectángulos de la escena anterior (reflujo en caliente al editar). */
  prevRects?: SmartArtRect[] | null;
  /** Impulso inicial determinista extra (px/s aprox.) para entrada o «Probar física». */
  kick?: number;
}

export interface SmartArtSimTick {
  scene: SmartArtScene;
  done: boolean;
  alpha: number;
}

export interface SmartArtSim {
  tick(): SmartArtSimTick;
  scene(): SmartArtScene;
  /** Fija el centro de un ítem al punto (px locales del nodo) mientras se arrastra; `null` lo suelta. */
  setPin(index: number | null, x?: number, y?: number): void;
}

export interface CycleRingSegment {
  c1: [number, number];
  c2: [number, number];
  to: [number, number];
  arrowAt: [number, number];
  arrowAngle: number;
}

export interface CycleRing {
  start: [number, number];
  segments: CycleRingSegment[];
}

/** Anillo orgánico que pasa por los centros de las fichas (Catmull-Rom cerrado). */
export function cycleRingFromRects(rects: SmartArtRect[]): CycleRing | null {
  const pts: Array<[number, number]> = rects.map((r) => [r.x + r.w / 2, r.y + r.h / 2]);
  const n = pts.length;
  if (n < 2) return null;
  const cubicSeg = (
    p1: [number, number],
    c1: [number, number],
    c2: [number, number],
    p2: [number, number],
  ): CycleRingSegment => {
    const ax = 0.125 * p1[0] + 0.375 * c1[0] + 0.375 * c2[0] + 0.125 * p2[0];
    const ay = 0.125 * p1[1] + 0.375 * c1[1] + 0.375 * c2[1] + 0.125 * p2[1];
    const dx = 0.75 * (p2[0] - p1[0] + c2[0] - c1[0]);
    const dy = 0.75 * (p2[1] - p1[1] + c2[1] - c1[1]);
    return { c1, c2, to: p2, arrowAt: [ax, ay], arrowAngle: Math.atan2(dy, dx) };
  };
  if (n === 2) {
    const [a, b] = pts;
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const off = Math.max(16, Math.min(72, len * 0.32));
    const nx = (-dy / len) * off;
    const ny = (dx / len) * off;
    const q1: [number, number] = [mx + nx, my + ny];
    const q2: [number, number] = [mx - nx, my - ny];
    const segA = cubicSeg(
      a,
      [a[0] + (2 / 3) * (q1[0] - a[0]), a[1] + (2 / 3) * (q1[1] - a[1])],
      [b[0] + (2 / 3) * (q1[0] - b[0]), b[1] + (2 / 3) * (q1[1] - b[1])],
      b,
    );
    const segB = cubicSeg(
      b,
      [b[0] + (2 / 3) * (q2[0] - b[0]), b[1] + (2 / 3) * (q2[1] - b[1])],
      [a[0] + (2 / 3) * (q2[0] - a[0]), a[1] + (2 / 3) * (q2[1] - a[1])],
      a,
    );
    return { start: a, segments: [segA, segB] };
  }
  const segments: CycleRingSegment[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    segments.push(cubicSeg(p1, c1, c2, p2));
  }
  return { start: pts[0], segments };
}

const TAU = Math.PI * 2;
const MAX_ITEMS = 8;
const ALPHA_MIN = 0.001;
const ALPHA_DECAY = 0.11;
const VELOCITY_DECAY = 0.38;
const MAX_TICKS = 160;

export const SMART_ART_CONTENT_TOP = 62;
export const SMART_ART_CONTENT_SIDE = 16;
export const SMART_ART_CONTENT_BOTTOM = 16;

export function isSmartArtPhysicsLayout(v: unknown): v is SmartArtPhysicsLayout {
  return typeof v === "string" && (PHYSICS_LAYOUTS as readonly string[]).includes(v);
}

export function smartArtContentBox(w: number, h: number): SmartArtBox {
  const W = Number.isFinite(w) && w > 0 ? w : 430;
  const H = Number.isFinite(h) && h > 0 ? h : 266;
  return {
    x: -W / 2 + SMART_ART_CONTENT_SIDE,
    y: -H / 2 + SMART_ART_CONTENT_TOP,
    w: Math.max(1, W - SMART_ART_CONTENT_SIDE * 2),
    h: Math.max(1, H - SMART_ART_CONTENT_TOP - SMART_ART_CONTENT_BOTTOM),
  };
}

/* ------------------------------------------------------------------ */
/* Semilla y utilidades                                                */
/* ------------------------------------------------------------------ */

function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function rectCenter(r: SmartArtRect): [number, number] {
  return [r.x + r.w / 2, r.y + r.h / 2];
}

/* ------------------------------------------------------------------ */
/* Nodos y fuerzas                                                     */
/* ------------------------------------------------------------------ */

interface SimNode extends SimulationNodeDatum {
  index: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  ax: number;
  ay: number;
  bx0: number;
  bx1: number;
  by0: number;
  by1: number;
  root: boolean;
}

interface SimLink extends SimulationLinkDatum<SimNode> {
  source: number | SimNode;
  target: number | SimNode;
  distance?: number;
  strength?: number;
}

function boundsOf(box: SmartArtBox, w: number, h: number): { bx0: number; bx1: number; by0: number; by1: number } {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const bx0 = box.x + w / 2;
  const bx1 = box.x + box.w - w / 2;
  const by0 = box.y + h / 2;
  const by1 = box.y + box.h - h / 2;
  return {
    bx0: bx0 <= bx1 ? bx0 : cx,
    bx1: bx0 <= bx1 ? bx1 : cx,
    by0: by0 <= by1 ? by0 : cy,
    by1: by0 <= by1 ? by1 : cy,
  };
}

function makeNode(
  index: number,
  x: number,
  y: number,
  w: number,
  h: number,
  ax: number,
  ay: number,
  box: SmartArtBox,
  root = false,
): SimNode {
  const { bx0, bx1, by0, by1 } = boundsOf(box, w, h);
  return { index, x, y, vx: 0, vy: 0, w, h, ax, ay, bx0, bx1, by0, by1, root };
}

function clampNode(n: SimNode): void {
  n.x = clamp(Number.isFinite(n.x) ? n.x : n.ax, n.bx0, n.bx1);
  n.y = clamp(Number.isFinite(n.y) ? n.y : n.ay, n.by0, n.by1);
}

function projectRects(nodes: SimNode[], margin: number, passes = 6, allow?: (i: number, j: number) => boolean): void {
  const n = nodes.length;
  const shift = (nd: SimNode, axis: "x" | "y", delta: number): void => {
    if (axis === "x") nd.x = clamp(nd.x + delta, nd.bx0, nd.bx1);
    else nd.y = clamp(nd.y + delta, nd.by0, nd.by1);
  };
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < n; j++) {
        if (allow && !allow(i, j)) continue;
        const b = nodes[j];
        const dx = b.x - a.x;
        const px = (a.w + b.w) / 2 + margin - Math.abs(dx);
        if (px <= 0) continue;
        const dy = b.y - a.y;
        const py = (a.h + b.h) / 2 + margin - Math.abs(dy);
        if (py <= 0) continue;
        const axis: "x" | "y" = px < py ? "x" : "y";
        const gap = axis === "x" ? px : py;
        const dir = (axis === "x" ? dx : dy) < 0 ? -1 : 1;
        /* Mitad para cada uno; si uno está pisando un límite, el otro absorbe
         * el resto (evita solapes residuales contra la caja). */
        shift(a, axis, -dir * gap * 0.5);
        shift(b, axis, dir * gap * 0.5);
        const rem = (): number =>
          axis === "x"
            ? (a.w + b.w) / 2 + margin - Math.abs(b.x - a.x)
            : (a.h + b.h) / 2 + margin - Math.abs(b.y - a.y);
        let left = rem();
        if (left > 0) {
          shift(a, axis, -dir * left);
          left = rem();
          if (left > 0) shift(b, axis, dir * left);
        }
      }
    }
  }
}

function forceRectCollide(margin: number, allow?: (i: number, j: number) => boolean): Force<SimNode, SimLink> {
  let nodes: SimNode[] = [];
  const force = (() => {
    const n = nodes.length;
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < n; j++) {
        if (allow && !allow(i, j)) continue;
        const b = nodes[j];
        const dx = b.x - a.x;
        const px = (a.w + b.w) / 2 + margin - Math.abs(dx);
        if (px <= 0) continue;
        const dy = b.y - a.y;
        const py = (a.h + b.h) / 2 + margin - Math.abs(dy);
        if (py <= 0) continue;
        if (px < py) {
          const s = (dx < 0 ? -1 : 1) * px * 0.5;
          a.x -= s;
          b.x += s;
        } else {
          const s = (dy < 0 ? -1 : 1) * py * 0.5;
          a.y -= s;
          b.y += s;
        }
      }
    }
    for (const nd of nodes) clampNode(nd);
  }) as Force<SimNode, SimLink>;
  force.initialize = (n: SimNode[]): void => {
    nodes = n;
  };
  return force;
}

function forceEllipse(cx: number, cy: number, rx: number, ry: number, strength: number): Force<SimNode, SimLink> {
  let nodes: SimNode[] = [];
  const force = ((alpha: number): void => {
    const s = strength * alpha;
    for (const nd of nodes) {
      const dx = nd.x - cx;
      const dy = nd.y - cy;
      if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
        nd.vx += (cx - nd.x) * s * 0.1;
        continue;
      }
      const t = Math.atan2(dy / Math.max(1, ry), dx / Math.max(1, rx));
      const tx = cx + Math.cos(t) * rx;
      const ty = cy + Math.sin(t) * ry;
      nd.vx += (tx - nd.x) * s;
      nd.vy += (ty - nd.y) * s;
    }
  }) as Force<SimNode, SimLink>;
  force.initialize = (n: SimNode[]): void => {
    nodes = n;
  };
  return force;
}

/* Mantiene el orden horario por índice: cada nodo vive en su sector angular
 * de la elipse (evita que se crucen al refluir o cambiar el número de ítems). */
function constrainCycleSectors(nodes: SimNode[], cx: number, cy: number, rx: number, ry: number): void {
  const n = nodes.length;
  if (n < 2) return;
  const half = (Math.PI / n) * 0.94;
  for (let i = 0; i < n; i++) {
    const nd = nodes[i];
    const u = (nd.x - cx) / Math.max(1, rx);
    const v = (nd.y - cy) / Math.max(1, ry);
    const k = Math.hypot(u, v);
    if (k < 1e-4) continue;
    const t = Math.atan2(v, u);
    const slot = -Math.PI / 2 + (i / n) * TAU;
    let d = t - slot;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    if (Math.abs(d) <= half) continue;
    const nt = slot + Math.sign(d) * half;
    nd.x = cx + Math.cos(nt) * rx * k;
    nd.y = cy + Math.sin(nt) * ry * k;
  }
}

/* ------------------------------------------------------------------ */
/* Geometría semántica: anclas, tamaño de fichas y estado inicial      */
/* ------------------------------------------------------------------ */
interface SlotSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  root?: boolean;
}

interface LayoutSpec {
  slots: SlotSpec[];
  links: SimLink[];
  init: Array<{ x: number; y: number; vx?: number; vy?: number }>;
  orbit?: { cx: number; cy: number; rx: number; ry: number };
  margins: { collide: number; bounds: number };
  /** Y de espina/línea central expuesta en la escena (timeline). */
  busY?: number;
  /** Sin many-body (matrix: cuadrantes reutilizados siguen idéntica trayectoria). */
  noCharge?: boolean;
  /** Sin colisión ni proyección (matrix: los cuadrantes reutilizados coinciden). */
  noCollide?: boolean;
  /** Pares exentos de colisión/proyección (venn: círculos núcleo entre sí). */
  collidePair?: (a: number, b: number) => boolean;
  anchorX?: number;
  anchorY?: number;
  /** Amortiguación propia del layout (si falta, VELOCITY_DECAY). */
  velocityDecay?: number;
  /** Repulsión many-body propia del layout (si falta, la del grupo). */
  charge?: number;
}

function cycleDims(n: number, box: SmartArtBox): { bw: number; bh: number; cx: number; cy: number; rx: number; ry: number } {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const rx = Math.min(box.w * 0.36, 138);
  const ry = Math.min(box.h * 0.37, 74);
  const maxBw = Math.max(8, box.w - 4 - 2 * rx);
  const maxBh = Math.max(8, box.h - 4 - 2 * ry);
  const baseBw = Math.min(96, Math.max(30, (box.w * 0.92) / Math.max(2, n) * 1.35));
  const baseBh = Math.min(44, Math.max(14, box.h * 0.34));
  let bw = Math.min(maxBw, baseBw);
  let bh = Math.min(maxBh, baseBh);
  if (n <= 1) return { bw, bh, cx, cy, rx, ry };
  let angles: number[] = [];
  for (let i = 0; i < n; i++) angles.push(-Math.PI / 2 + (i / n) * TAU);
  const fits = (s: number): boolean => {
    const w = bw * s;
    const h = bh * s;
    if (w <= 2 || h <= 2) return false;
    const pts = angles.map((a) => ({
      x: cx + Math.cos(a) * rx,
      y: cy + Math.sin(a) * ry,
    }));
    const gap = 3;
    for (const p of pts) {
      if (p.x - w / 2 < box.x + 1 || p.x + w / 2 > box.x + box.w - 1) return false;
      if (p.y - h / 2 < box.y + 1 || p.y + h / 2 > box.y + box.h - 1) return false;
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = Math.abs(pts[i].x - pts[j].x);
        const dy = Math.abs(pts[i].y - pts[j].y);
        if (dx >= w + gap || dy >= h + gap) continue;
        return false;
      }
    }
    return true;
  };
  if (!fits(1)) {
    let lo = 0.06;
    let hi = 1;
    for (let it = 0; it < 18; it++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    bw *= lo;
    bh *= lo;
  }
  bw = Math.max(6, bw);
  bh = Math.max(4, bh);
  return { bw, bh, cx, cy, rx, ry };
}

function cycleSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const { bw, bh, cx, cy, rx, ry } = cycleDims(n, box);
  const rnd = mulberry32(hashStr(`cycle|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const slots: SlotSpec[] = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / Math.max(1, n)) * TAU;
    slots.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, w: bw, h: bh });
  }
  const links: SimLink[] = [];
  if (n >= 2) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const dist = Math.hypot(slots[j].x - slots[i].x, slots[j].y - slots[i].y);
      links.push({ source: i, target: j, distance: dist * 0.98, strength: 0.16 });
    }
  }
  const init: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < n; i++) {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      init.push({ x: px, y: py });
      continue;
    }
    const s = slots[i];
    if (prevRects) {
      const a = rnd() * TAU;
      init.push({ x: cx + Math.cos(a) * Math.min(18, bw * 0.3), y: cy + Math.sin(a) * Math.min(14, bh * 0.3) });
      continue;
    }
    const dx = (s.x - cx) * 0.8;
    const dy = (s.y - cy) * 0.8;
    const rot = 0.18;
    init.push({
      x: cx + dx * Math.cos(rot) - dy * Math.sin(rot) + (rnd() - 0.5) * 4,
      y: cy + dx * Math.sin(rot) + dy * Math.cos(rot) + (rnd() - 0.5) * 4,
    });
  }
  return { slots, links, init, orbit: { cx, cy, rx, ry }, margins: { collide: 3, bounds: 0 } };
}

function orgDims(n: number, box: SmartArtBox): {
  topW: number;
  topH: number;
  bw: number;
  bh: number;
  rows: number;
  per: number;
  gapX: number;
  gapY: number;
  busGap: number;
  cx: number;
} {
  const cx = box.x + box.w / 2;
  const topH = Math.min(40, Math.max(10, Math.min(box.h * 0.28, 40)));
  const topW = Math.min(170, Math.max(24, box.w * 0.5));
  const rest = n - 1;
  if (rest <= 0) {
    return { topW, topH, bw: topW, bh: topH, rows: 0, per: 0, gapX: 0, gapY: 0, busGap: 0, cx };
  }
  const rows = rest <= 4 ? 1 : 2;
  const per = Math.max(1, Math.ceil(rest / rows));
  const gapX = Math.max(3, Math.min(8, box.w * 0.015));
  const gapY = Math.max(3, Math.min(7, box.h * 0.035));
  const busGap = Math.max(4, Math.min(10, box.h * 0.055));
  const bh = Math.min(42, Math.max(8, (box.h - topH - busGap - (rows - 1) * gapY) / rows));
  const bw = Math.max(12, (box.w - gapX * (per - 1)) / per);
  return { topW, topH, bw, bh, rows, per, gapX, gapY, busGap, cx };
}

function orgSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const d = orgDims(n, box);
  const rnd = mulberry32(hashStr(`org|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const rootX = d.cx;
  const rootY = box.y + d.topH / 2;
  const slots: SlotSpec[] = [{ x: rootX, y: rootY, w: d.topW, h: d.topH, root: true }];
  const rest = n - 1;
  for (let r = 0; r < d.rows; r++) {
    const count = Math.min(d.per, rest - r * d.per);
    for (let j = 0; j < count; j++) {
      const idx = 1 + r * d.per + j;
      if (idx >= n) break;
      const x = box.x + j * (d.bw + d.gapX) + d.bw / 2;
      const y = box.y + d.topH + d.busGap + r * (d.bh + d.gapY) + d.bh / 2;
      slots.push({ x, y, w: d.bw, h: d.bh });
    }
  }
  const links: SimLink[] = [];
  for (let i = 1; i < n; i++) {
    const dist = Math.hypot(slots[i].x - slots[0].x, slots[i].y - slots[0].y);
    links.push({ source: 0, target: i, distance: dist * 0.96, strength: 0.03 });
  }
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = [];
  for (let i = 0; i < n; i++) {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      init.push({ x: px, y: py });
      continue;
    }
    if (i === 0) {
      init.push({ x: rootX, y: rootY });
      continue;
    }
    const s = slots[i];
    if (prevRects) {
      init.push({
        x: rootX + (rnd() - 0.5) * Math.min(22, box.w * 0.08),
        y: rootY + Math.min(16, d.topH * 0.5) + (rnd() - 0.5) * 8,
      });
      continue;
    }
    /* Los hijos entran desde un poco más abajo (zona libre bajo las filas):
     * evita solapes contra la raíz/filas en los primeros ticks y suben en arco. */
    const free = Math.max(0, box.y + box.h - (s.y + s.h / 2));
    const drop = Math.min(rest <= 4 ? 26 : 17, free * 0.7);
    const side = (i % 2 === 0 ? 1 : -1) * Math.min(1.2, box.w * 0.004);
    init.push({
      x: s.x + side,
      y: s.y + drop * (0.88 + 0.12 * rnd()),
      vx: (i % 2 === 0 ? -1 : 1) * (0.6 + 0.4 * rnd()) * 1.2,
      vy: -(0.5 + 0.3 * rnd()) * 0.9,
    });
  }
  return { slots, links, init, margins: { collide: 1.5, bounds: 0 } };
}

/* Arranque determinista para layouts anclados: contrae las anclas hacia el
 * centro y añade jitter con semilla para que la escena inicial sea visible. */
function anchoredInit(
  tag: string,
  n: number,
  box: SmartArtBox,
  slots: SlotSpec[],
  jx: number,
  jy: number,
  prevRects?: SmartArtRect[] | null,
  kickMag = 0,
): Array<{ x: number; y: number; vx?: number; vy?: number }> {
  const rnd = mulberry32(hashStr(`${tag}|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = [];
  for (let i = 0; i < n; i++) {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      init.push({ x: px, y: py });
      continue;
    }
    const s = slots[i];
    const u = 0.55 + 0.45 * rnd();
    const v = 0.55 + 0.45 * rnd();
    const dx = (s.x > cx ? -1 : 1) * u * jx;
    const dy = (s.y > cy ? -1 : 1) * v * jy;
    /* Impulso tangencial determinista: la ficha entra en arco y asienta. */
    const kick = kickMag;
    const sign = i % 2 === 0 ? 1 : -1;
    init.push({
      x: s.x + dx,
      y: s.y + dy,
      vx: kick ? sign * (0.55 + 0.45 * rnd()) * kick : undefined,
      vy: kick ? -sign * (0.35 + 0.35 * rnd()) * kick * 0.7 : undefined,
    });
  }
  return init;
}

/* list: filas apiladas de arriba a abajo, escalonadas a la derecha y de
 * anchura no creciente (ref. listGeom). Orden vertical fuerte. */
function listSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const gap = n > 1 ? Math.min(5, box.h * 0.06) : 0;
  const rowH = Math.max(2, Math.min(46, (box.h - gap * (n - 1)) / n));
  const total = rowH * n + gap * (n - 1);
  const top = box.y + Math.max(0, (box.h - total) / 2);
  const slots: SlotSpec[] = [];
  for (let i = 0; i < n; i++) {
    const stagger = Math.min(10, box.w * 0.12 * (i / Math.max(1, n - 1)));
    const w = Math.max(4, box.w - stagger);
    slots.push({ x: box.x + stagger + w / 2, y: top + i * (rowH + gap) + rowH / 2, w, h: rowH });
  }
  const links: SimLink[] = [];
  for (let i = 1; i < n; i++) links.push({ source: i - 1, target: i, distance: rowH + gap, strength: 0.05 });
  const jx = Math.min(28, Math.max(10, box.w * 0.07));
  const jy = Math.min(4.5, Math.max(1.5, rowH * 0.1));
  return {
    slots,
    links,
    init: anchoredInit("list", n, box, slots, jx, jy, prevRects, 1.25),
    margins: { collide: 1.5, bounds: 0 },
    anchorX: 0.86,
    anchorY: 0.9,
    charge: -10,
    velocityDecay: 0.32,
  };
}

/* process: chevrones en secuencia. n≤4 en una fila; n=5..8 en dos filas
 * (per=ceil(n/2), p.ej. 5 → 3 arriba y 2 abajo). Ref. processGeom. */
function processSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const rows = n <= 4 ? 1 : 2;
  const per = Math.max(1, Math.ceil(n / rows));
  const gapX = Math.max(4, Math.min(8, box.w * 0.02));
  const gapY = Math.max(4, Math.min(12, box.h * 0.05));
  const cw = Math.max(4, (box.w - gapX * (per - 1)) / per);
  const ch = Math.max(4, Math.min(56, (box.h - (rows - 1) * gapY) / rows));
  const usedW = cw * per + gapX * (per - 1);
  const usedH = ch * rows + gapY * (rows - 1);
  const x0 = box.x + Math.max(0, (box.w - usedW) / 2);
  const y0 = box.y + Math.max(0, (box.h - usedH) / 2);
  const slots: SlotSpec[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / per);
    const col = i % per;
    slots.push({
      x: x0 + col * (cw + gapX) + cw / 2,
      y: y0 + row * (ch + gapY) + ch / 2,
      w: cw,
      h: ch,
    });
  }
  const links: SimLink[] = [];
  for (let i = 1; i < n; i++) {
    const a = slots[i - 1];
    const b = slots[i];
    links.push({ source: i - 1, target: i, distance: Math.hypot(b.x - a.x, b.y - a.y) * 0.98, strength: 0.055 });
  }
  const rnd = mulberry32(hashStr(`process|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const midX = box.x + box.w / 2;
  const ampX = Math.min(21, cw * 0.13);
  const ampY = Math.min(rows === 1 ? 19 : 12, ch * 0.3);
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = slots.map((s, i) => {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      return { x: px, y: py };
    }
    const row = Math.floor(i / per);
    const away = rows === 1 ? (i % 2 === 0 ? -1 : 1) : row === 0 ? -1 : 1;
    const inward = (s.x > midX ? -1 : 1) * (0.45 + 0.45 * rnd()) * ampX;
    const dy = away * (0.5 + 0.5 * rnd()) * ampY;
    return {
      x: s.x + inward,
      y: s.y + dy,
      vx: (i % 2 === 0 ? 1 : -1) * (0.55 + 0.4 * rnd()) * 1.35,
      vy: away * (0.35 + 0.3 * rnd()) * 0.85,
    };
  });
  return {
    slots,
    links,
    init,
    margins: { collide: 1.5, bounds: 0 },
    anchorX: 0.84,
    anchorY: 0.88,
    charge: -10,
    velocityDecay: 0.3,
  };
}


/* timeline: tarjetas alternas arriba/abajo (par arriba, impar abajo) de una
 * espina horizontal central. Ref. timelineGeom; la escena expone busY. */
function timelineSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const midY = box.y + box.h / 2;
  const slot = box.w / Math.max(1, n);
  const padX = Math.max(2, Math.min(6, slot * 0.18));
  const cardW = Math.max(4, slot - 2 * padX);
  const cardH = Math.max(4, Math.min(48, box.h * 0.32));
  const upTop = box.y + Math.max(1, Math.min(4, box.h * 0.02));
  const lowTop = midY + Math.max(4, Math.min(18, box.h * 0.1));
  const slots: SlotSpec[] = [];
  for (let i = 0; i < n; i++) {
    const up = i % 2 === 0;
    const cx = box.x + slot * (i + 0.5);
    const top = up ? upTop : lowTop;
    slots.push({ x: cx, y: top + cardH / 2, w: cardW, h: cardH });
  }
  const links: SimLink[] = [];
  for (let i = 1; i < n; i++) {
    const a = slots[i - 1];
    const b = slots[i];
    links.push({ source: i - 1, target: i, distance: Math.hypot(b.x - a.x, b.y - a.y) * 0.98, strength: 0.045 });
  }
  const rnd = mulberry32(hashStr(`timeline|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const ampY = Math.min(22, Math.max(11, cardH * 0.42));
  const ampX = Math.min(15, cardW * 0.19);
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = slots.map((s, i) => {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      return { x: px, y: py };
    }
    const up = i % 2 === 0;
    const toward = up ? 1 : -1;
    const dx = (rnd() - 0.5) * 2 * ampX;
    /* La tarjeta se acerca a la espina sin cruzarla (respeta su holgura). */
    const clear = up ? midY - (s.y + cardH / 2) : s.y - cardH / 2 - midY;
    const reach = Math.max(0, Math.min(ampY, clear * 0.85));
    const dy = toward * (0.45 + 0.45 * rnd()) * reach;
    return {
      x: s.x + dx,
      y: s.y + dy,
      vx: (up ? -1 : 1) * (0.55 + 0.4 * rnd()) * 1.3,
      vy: toward * (0.35 + 0.3 * rnd()) * 0.85,
    };
  });
  return {
    slots,
    links,
    init,
    margins: { collide: 1.5, bounds: 0 },
    busY: midY,
    anchorX: 0.76,
    anchorY: 0.8,
    charge: -14,
    velocityDecay: 0.32,
  };
}

/* matrix: 4 cuadrantes 2×2 (0 TL, 1 TR, 2 BL, 3 BR). Con n>4 se reutilizan
 * los cuadrantes en ciclo (quads[i % 4]) como matrixGeom, sin colisión entre
 * reutilizados: cada cuadrante comparte trayectoria y rect final. */
function matrixSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const gapX = 14;
  const gapY = 12;
  const qw = Math.max(4, (box.w - gapX) / 2);
  const qh = Math.max(4, (box.h - gapY) / 2);
  const quads: SmartArtRect[] = [
    { x: box.x, y: box.y, w: qw, h: qh },
    { x: box.x + qw + gapX, y: box.y, w: qw, h: qh },
    { x: box.x, y: box.y + qh + gapY, w: qw, h: qh },
    { x: box.x + qw + gapX, y: box.y + qh + gapY, w: qw, h: qh },
  ];
  const slots: SlotSpec[] = [];
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = [];
  const midX = box.x + box.w / 2;
  const midY = box.y + box.h / 2;
  for (let i = 0; i < n; i++) {
    const q = i % 4;
    const quad = quads[q];
    const s: SlotSpec = { x: quad.x + quad.w / 2, y: quad.y + quad.h / 2, w: quad.w, h: quad.h };
    slots.push(s);
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      init.push({ x: px, y: py });
      continue;
    }
    /* Entrada en arco hacia su cuadrante: depende sólo de q para que los
     * cuadrantes reutilizados (n>4) compartan trayectoria exacta. */
    const dx = s.x - midX;
    const dy = s.y - midY;
    const len = Math.hypot(dx, dy) || 1;
    const inward = 0.18;
    const kick = (q === 0 || q === 3 ? 1 : -1) * 1.8;
    init.push({
      x: s.x - dx * inward,
      y: s.y - dy * inward,
      vx: (-dy / len) * kick,
      vy: (dx / len) * kick,
    });
  }
  return {
    slots,
    links: [],
    init,
    margins: { collide: 0, bounds: 0 },
    noCharge: true,
    noCollide: true,
    anchorX: 0.8,
    anchorY: 0.82,
    velocityDecay: 0.32,
  };
}

/* compare: dos columnas (izq/der) separadas por un hueco con VS central;
 * mid=ceil(n/2) primeros a la izquierda y el resto a la derecha, filas de
 * arriba a abajo en cada columna. Ref. compareGeom. */
function compareSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const gap = Math.max(8, Math.min(26, box.w * 0.14));
  const cw = Math.max(4, (box.w - gap) / 2);
  const mid = Math.ceil(n / 2);
  const rowGap = Math.max(3, Math.min(4, box.h * 0.03));
  const slots: SlotSpec[] = new Array<SlotSpec>(n);
  const place = (from: number, to: number, colX: number): void => {
    const m = to - from;
    if (m <= 0) return;
    const rh = Math.max(3, Math.min(44, (box.h - rowGap * (m - 1)) / m));
    const totalH = rh * m + rowGap * (m - 1);
    const top = box.y + Math.max(0, (box.h - totalH) / 2);
    for (let row = 0; row < m; row++) {
      slots[from + row] = { x: colX + cw / 2, y: top + row * (rh + rowGap) + rh / 2, w: cw, h: rh };
    }
  };
  place(0, mid, box.x);
  place(mid, n, box.x + cw + gap);
  const links: SimLink[] = [];
  for (const [from, to] of [[0, mid], [mid, n]] as const) {
    for (let i = from + 1; i < to; i++) {
      const a = slots[i - 1];
      const b = slots[i];
      links.push({ source: i - 1, target: i, distance: Math.hypot(b.x - a.x, b.y - a.y) * 0.98, strength: 0.05 });
    }
  }
  const rnd = mulberry32(hashStr(`compare|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const ampX = Math.min(24, cw * 0.13);
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = slots.map((s, i) => {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      return { x: px, y: py };
    }
    const left = i < mid;
    const inward = (left ? 1 : -1) * (0.45 + 0.45 * rnd()) * ampX;
    const dy = (i % 2 === 0 ? -1 : 1) * (0.4 + 0.4 * rnd()) * 7;
    return {
      x: s.x + inward,
      y: s.y + dy,
      vx: (left ? -1 : 1) * (0.5 + 0.4 * rnd()) * 1.1,
      vy: (i % 2 === 0 ? 1 : -1) * (0.3 + 0.3 * rnd()) * 0.7,
    };
  });
  return {
    slots,
    links,
    init,
    margins: { collide: 1.5, bounds: 0 },
    anchorX: 0.82,
    anchorY: 0.86,
    charge: -10,
    velocityDecay: 0.32,
  };
}

function fitScale(fits: (s: number) => boolean): number {
  if (fits(1)) return 1;
  let lo = 0.05;
  let hi = 1;
  for (let it = 0; it < 20; it++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

function overlapGap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, gap: number): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;
}

/* radial: ítem 0 = hub circular cuadrado centrado; 1..n-1 satélites en anillo
 * (arrancan arriba y giran). Ref. radialGeom. */
function radialSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const rnd = mulberry32(hashStr(`radial|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  if (n <= 1) {
    const w = Math.max(4, Math.min(140, box.w));
    const h = Math.max(4, Math.min(40, box.h));
    const prev = prevRects && prevRects[0];
    const init = prev ? { x: rectCenter(prev)[0], y: rectCenter(prev)[1] } : { x: cx + Math.min(3, w * 0.06), y: cy - Math.min(2, h * 0.06) };
    return { slots: [{ x: cx, y: cy, w, h, root: true }], links: [], init: [init], margins: { collide: 1.5, bounds: 0 }, anchorX: 0.95, anchorY: 0.96 };
  }
  const rx = box.w * 0.34;
  const ry = box.h * 0.35;
  const hr = Math.max(3, Math.min(42, box.h * 0.23, box.w * 0.2));
  const rest = n - 1;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < rest; i++) {
    const a = -Math.PI / 2 + (TAU * i) / rest;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  const baseW = Math.max(8, Math.min(96, box.w * 0.25));
  const baseH = Math.max(6, Math.min(38, box.h * 0.19));
  const hub = { x: cx, y: cy, w: hr * 2, h: hr * 2 };
  const fits = (s: number): boolean => {
    const w = baseW * s;
    const h = baseH * s;
    if (w < 2 || h < 2) return false;
    for (let i = 0; i < rest; i++) {
      const p = pts[i];
      if (p.x - w / 2 < box.x + 1 || p.x + w / 2 > box.x + box.w - 1) return false;
      if (p.y - h / 2 < box.y + 1 || p.y + h / 2 > box.y + box.h - 1) return false;
      if (overlapGap({ ...p, w, h }, hub, 2)) return false;
      for (let j = i + 1; j < rest; j++) if (overlapGap({ ...p, w, h }, { ...pts[j], w, h }, 2.5)) return false;
    }
    return true;
  };
  const s = fitScale(fits);
  const bw = Math.max(4, baseW * s);
  const bh = Math.max(4, baseH * s);
  const slots: SlotSpec[] = [{ ...hub, root: true }];
  const links: SimLink[] = [];
  for (let i = 0; i < rest; i++) {
    slots.push({ x: pts[i].x, y: pts[i].y, w: bw, h: bh });
    const dist = Math.hypot(pts[i].x - cx, pts[i].y - cy);
    links.push({ source: 0, target: i + 1, distance: dist * 0.88, strength: 0.035 });
  }
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = [];
  for (let i = 0; i < n; i++) {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      const s = slots[i];
      const mx = i === 0 ? 2.5 : Math.min(6, rx * 0.12);
      const my = i === 0 ? 2.5 : Math.min(4, ry * 0.15);
      init.push({ x: s.x + clamp(px - s.x, -mx, mx), y: s.y + clamp(py - s.y, -my, my) });
      continue;
    }
    if (i === 0) {
      init.push({
        x: cx + (rnd() - 0.5) * 2,
        y: cy + (rnd() - 0.5) * 2 - 1,
        vx: (rnd() - 0.5) * 0.35,
        vy: (rnd() - 0.5) * 0.3,
      });
      continue;
    }
    const a0 = -Math.PI / 2 + (TAU * (i - 1)) / rest;
    const a = a0 + 0.24;
    const sp = 1.35 + 0.5 * rnd();
    init.push({
      x: cx + Math.cos(a) * rx + (rnd() - 0.5) * 3,
      y: cy + Math.sin(a) * ry + (rnd() - 0.5) * 3,
      vx: Math.sin(a) * sp,
      vy: -Math.cos(a) * sp * 0.75,
    });
  }
  return { slots, links, init, margins: { collide: 1.5, bounds: 0 }, anchorX: 0.48, anchorY: 0.5, charge: -16, velocityDecay: 0.33 };
}

/* network: 0 = núcleo centrado; 1..3 anillo interior; 4..7 anillo exterior
 * (reparto angular y radios de networkGeom). */
function networkSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const rnd = mulberry32(hashStr(`network|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const baseW = Math.max(8, Math.min(100, box.w * 0.26));
  const baseH = Math.max(6, Math.min(34, box.h * 0.2));
  const pts: Array<{ x: number; y: number }> = [{ x: cx, y: cy }];
  for (let i = 1; i < n; i++) {
    const ring = i <= 3 ? 0 : 1;
    const count = ring === 0 ? Math.min(n - 1, 3) : n - 4;
    const idx = ring === 0 ? i - 1 : i - 4;
    const a = -Math.PI / 2 + (TAU * idx) / Math.max(1, count) + (ring ? Math.PI / Math.max(1, count) : 0);
    const rx = ring === 0 ? box.w * 0.24 : box.w * 0.4;
    const ry = ring === 0 ? box.h * 0.24 : box.h * 0.39;
    pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  const fits = (s: number): boolean => {
    const w = baseW * s;
    const h = baseH * s;
    if (w < 2 || h < 2) return false;
    for (let i = 0; i < n; i++) {
      if (pts[i].x - w / 2 < box.x + 1 || pts[i].x + w / 2 > box.x + box.w - 1) return false;
      if (pts[i].y - h / 2 < box.y + 1 || pts[i].y + h / 2 > box.y + box.h - 1) return false;
      for (let j = i + 1; j < n; j++) if (overlapGap({ ...pts[i], w, h }, { ...pts[j], w, h }, 2.5)) return false;
    }
    return true;
  };
  const s = fitScale(fits);
  const bw = Math.max(4, baseW * s);
  const bh = Math.max(4, baseH * s);
  const slots: SlotSpec[] = pts.map((p, i) => ({ x: p.x, y: p.y, w: bw, h: bh, root: i === 0 }));
  const links: SimLink[] = [];
  for (let i = 1; i < n; i++) {
    const dist = Math.hypot(pts[i].x - cx, pts[i].y - cy);
    links.push({ source: 0, target: i, distance: dist * 0.88, strength: 0.035 });
  }
  if (n > 3) {
    for (let i = 1; i < n; i++) {
      const j = i === n - 1 ? 1 : i + 1;
      const dist = Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y);
      links.push({ source: i, target: j, distance: dist * 0.92, strength: 0.018 });
    }
  }
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = [];
  for (let i = 0; i < n; i++) {
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      const s = slots[i];
      const mx = i === 0 ? 2.5 : Math.min(6, box.w * 0.03);
      const my = i === 0 ? 2.5 : Math.min(4, box.h * 0.04);
      init.push({ x: s.x + clamp(px - s.x, -mx, mx), y: s.y + clamp(py - s.y, -my, my) });
      continue;
    }
    const p = pts[i];
    if (i === 0) {
      init.push({
        x: cx + (rnd() - 0.5) * 2,
        y: cy + (rnd() - 0.5) * 2 - 1,
        vx: (rnd() - 0.5) * 0.35,
        vy: (rnd() - 0.5) * 0.3,
      });
      continue;
    }
    const ring = i <= 3 ? 0 : 1;
    const rxN = ring === 0 ? box.w * 0.24 : box.w * 0.4;
    const ryN = ring === 0 ? box.h * 0.24 : box.h * 0.39;
    const baseA = Math.atan2((p.y - cy) / Math.max(1, ryN), (p.x - cx) / Math.max(1, rxN));
    const a = baseA + (ring === 0 ? 0.32 : -0.26);
    const sp = 1.3 + 0.5 * rnd();
    init.push({
      x: cx + Math.cos(a) * rxN + (rnd() - 0.5) * 3,
      y: cy + Math.sin(a) * ryN + (rnd() - 0.5) * 3,
      vx: Math.sin(a) * sp,
      vy: -Math.cos(a) * sp * 0.75,
    });
  }
  return { slots, links, init, margins: { collide: 1.5, bounds: 0 }, anchorX: 0.48, anchorY: 0.5, charge: -16, velocityDecay: 0.33 };
}

/* pyramid/funnel: niveles apilados verticalmente. pyramid: i=0 base abajo y
 * ancha → último cima arriba y estrecha; funnel: i=0 arriba estrecho →
 * último abajo ancho. Anchos y gaps de pyramidGeom/funnelGeom. */
function stackSpec(kind: "pyramid" | "funnel", n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const gap = n > 1 ? Math.min(4, Math.max(0.5, (box.h - n * 2) / (n - 1))) : 0;
  const lh = Math.max(1, (box.h - gap * (n - 1)) / n);
  const cx = box.x + box.w / 2;
  const slots: SlotSpec[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    const bw = kind === "pyramid" ? box.w * (0.42 + 0.58 * (1 - t)) : box.w * (0.4 + 0.6 * t);
    const top = kind === "pyramid" ? box.y + box.h - (i + 1) * lh - i * gap : box.y + i * (lh + gap);
    slots.push({ x: cx, y: top + lh / 2, w: Math.max(4, bw), h: lh });
  }
  const rnd = mulberry32(hashStr(`${kind}|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const jy = Math.min(2.5, Math.max(0.8, lh * 0.07));
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = slots.map((s, i) => {
    const side = Math.max(0, (box.w - s.w) / 2);
    const jx = Math.min(26, side * 0.42);
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      return { x: s.x + clamp(px - s.x, -jx, jx), y: s.y + clamp(py - s.y, -jy, jy) };
    }
    const sign = i % 2 === 0 ? 1 : -1;
    const dx = sign * (0.5 + 0.5 * rnd()) * jx;
    const dy = -sign * (0.4 + 0.4 * rnd()) * jy;
    return {
      x: s.x + dx,
      y: s.y + dy,
      vx: -sign * (0.4 + 0.35 * rnd()) * 0.95,
      vy: sign * (0.25 + 0.25 * rnd()) * 0.5,
    };
  });
  return {
    slots,
    links: [],
    init,
    margins: { collide: 1.5, bounds: 0 },
    anchorX: 0.84,
    anchorY: 0.9,
    charge: -8,
    velocityDecay: 0.32,
  };
}

/* venn: min(3,n) círculos núcleo (rects cuadrados) con solape intencional
 * (pares núcleo-núcleo exentos de colisión/proyección); 4º+ chips en raíl
 * inferior. Ref. vennGeom, con radio adaptado a la zona libre del raíl. */
function vennSpec(n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  const circles = Math.min(3, n);
  const extras = Math.max(0, n - 3);
  const rnd = mulberry32(hashStr(`venn|${n}|${Math.round(box.w)}x${Math.round(box.h)}`));
  const railH = extras > 0 ? Math.min(22, Math.max(6, box.h * 0.22)) : 0;
  const gapRail = extras > 0 ? 3 : 0;
  const zoneH = Math.max(4, box.h - railH - gapRail);
  const cx = box.x + box.w / 2;
  const zcy = box.y + zoneH / 2;
  const spanV = circles === 3 ? 2.68 : 2;
  const spanH = circles === 1 ? 2 : circles === 2 ? 3.1 : 3.04;
  const r = Math.max(1, Math.min(zoneH / spanV, box.w / spanH) * 0.98);
  const centers: Array<[number, number]> =
    circles <= 1
      ? [[cx, zcy]]
      : circles === 2
        ? [[cx - r * 0.55, zcy], [cx + r * 0.55, zcy]]
        : [[cx, zcy - r * 0.36], [cx - r * 0.52, zcy + r * 0.32], [cx + r * 0.52, zcy + r * 0.32]];
  const slots: SlotSpec[] = centers.map(([px, py]) => ({ x: px, y: py, w: r * 2, h: r * 2 }));
  const chipW = extras > 0 ? Math.max(2, (box.w - 8 * (extras - 1)) / extras) : 0;
  const railY = box.y + box.h - railH;
  for (let j = 0; j < extras; j++) {
    slots.push({ x: box.x + j * (chipW + 8) + chipW / 2, y: railY + railH / 2, w: chipW, h: railH });
  }
  const init: Array<{ x: number; y: number; vx?: number; vy?: number }> = [];
  for (let i = 0; i < n; i++) {
    const s = slots[i];
    const prev = prevRects && prevRects[i];
    if (prev) {
      const [px, py] = rectCenter(prev);
      const mx = i < circles ? Math.min(3, r * 0.08) : Math.min(2.5, chipW * 0.2);
      const my = i < circles ? Math.min(3, r * 0.08) : Math.min(1.5, gapRail * 0.4);
      init.push({ x: s.x + clamp(px - s.x, -mx, mx), y: s.y + clamp(py - s.y, -my, my) });
      continue;
    }
    const b = boundsOf(box, s.w, s.h);
    let x = s.x;
    let y = s.y;
    let vx = 0;
    let vy = 0;
    if (i < circles) {
      const factor = 1.22;
      x = cx + (s.x - cx) * factor + (rnd() - 0.5) * 3;
      y = zcy + (s.y - zcy) * factor + (rnd() - 0.5) * 3;
      const k = i === 1 ? 1 : -1;
      vx = k * (0.55 + 0.35 * rnd());
      vy = k * (0.35 + 0.3 * rnd()) * 0.7;
      if (circles === 1) {
        x += 3;
        y -= 2;
      }
    } else {
      x += (rnd() - 0.5) * 4;
      y -= Math.min(10, railH * 0.55);
      vx = (rnd() - 0.5) * 1.1;
      vy = (rnd() - 0.5) * 0.5;
    }
    init.push({ x: clamp(x, b.bx0, b.bx1), y: clamp(y, b.by0, b.by1), vx, vy });
  }
  return {
    slots,
    links: [],
    init,
    margins: { collide: 1.5, bounds: 0 },
    collidePair: (a, b) => !(a < circles && b < circles),
    noCharge: true,
    anchorX: 0.82,
    anchorY: 0.88,
    velocityDecay: 0.33,
  };
}

function specFor(layout: SmartArtPhysicsLayout, n: number, box: SmartArtBox, prevRects?: SmartArtRect[] | null): LayoutSpec {
  switch (layout) {
    case "cycle":
      return cycleSpec(n, box, prevRects);
    case "org":
      return orgSpec(n, box, prevRects);
    case "list":
      return listSpec(n, box, prevRects);
    case "process":
      return processSpec(n, box, prevRects);
    case "timeline":
      return timelineSpec(n, box, prevRects);
    case "matrix":
      return matrixSpec(n, box, prevRects);
    case "compare":
      return compareSpec(n, box, prevRects);
    case "radial":
      return radialSpec(n, box, prevRects);
    case "pyramid":
      return stackSpec("pyramid", n, box, prevRects);
    case "funnel":
      return stackSpec("funnel", n, box, prevRects);
    case "venn":
      return vennSpec(n, box, prevRects);
    case "network":
      return networkSpec(n, box, prevRects);
    default:
      return listSpec(n, box, prevRects);
  }
}

function sceneFromNodes(layout: SmartArtPhysicsLayout, nodes: SimNode[], busY: number | undefined, settled: boolean): SmartArtScene {
  const rects: SmartArtRect[] = nodes.map((nd) => ({ x: nd.x - nd.w / 2, y: nd.y - nd.h / 2, w: nd.w, h: nd.h }));
  const n = nodes.length;
  const links: Array<{ a: number; b: number }> = [];
  if (layout === "cycle") {
    for (let i = 0; i < n && n > 1; i++) links.push({ a: i, b: (i + 1) % n });
  } else if (layout === "org" || layout === "radial") {
    for (let i = 1; i < n; i++) links.push({ a: 0, b: i });
  } else if (layout === "network") {
    for (let i = 1; i < n; i++) links.push({ a: 0, b: i });
    if (n > 3) {
      for (let i = 1; i < n; i++) links.push({ a: i, b: i === n - 1 ? 1 : i + 1 });
    }
  } else if (layout === "compare") {
    const mid = Math.ceil(n / 2);
    for (let i = 1; i < mid; i++) links.push({ a: i - 1, b: i });
    for (let i = mid + 1; i < n; i++) links.push({ a: i - 1, b: i });
  } else if (layout === "list" || layout === "process" || layout === "timeline") {
    for (let i = 1; i < n; i++) links.push({ a: i - 1, b: i });
  }
  const out: SmartArtScene = { layout, rects, links, settled };
  if ((layout === "org" || layout === "timeline") && busY != null && Number.isFinite(busY)) out.busY = busY;
  if (layout === "venn") out.circles = Math.min(3, n);
  return out;
}

function orgBusY(nodes: SimNode[]): number | undefined {
  if (nodes.length < 2) return undefined;
  const root = nodes[0];
  const rb = root.y + root.h / 2;
  let minTop = Infinity;
  for (let i = 1; i < nodes.length; i++) minTop = Math.min(minTop, nodes[i].y - nodes[i].h / 2);
  if (!Number.isFinite(minTop) || minTop <= rb) return rb + 2;
  return rb + Math.max(2, (minTop - rb) * 0.42);
}

/* ------------------------------------------------------------------ */
/* Simulación                                                          */
/* ------------------------------------------------------------------ */

export function createSmartArtSim(
  layout: SmartArtPhysicsLayout,
  count: number,
  box: SmartArtBox,
  opts: SmartArtSimOptions = {},
): SmartArtSim {
  const n = clamp(Math.floor(Number.isFinite(count) ? count : 0), 1, MAX_ITEMS);
  const spec = specFor(layout, n, box, opts.prevRects ?? null);
  const allow = spec.collidePair
    ? (i: number, j: number): boolean => spec.collidePair!(Math.min(i, j), Math.max(i, j))
    : undefined;
  const nodes: SimNode[] = spec.slots.map((s, i) => {
    const p = spec.init[i] ?? { x: s.x, y: s.y };
    const nd = makeNode(i, p.x, p.y, s.w, s.h, s.x, s.y, box, s.root === true);
    if (typeof p.vx === "number" && Number.isFinite(p.vx)) nd.vx = p.vx;
    if (typeof p.vy === "number" && Number.isFinite(p.vy)) nd.vy = p.vy;
    return nd;
  });
  if (typeof opts.kick === "number" && Number.isFinite(opts.kick) && opts.kick !== 0) {
    const K = clamp(opts.kick, -80, 80);
    for (let i = 0; i < nodes.length; i++) {
      const ang = (i / Math.max(1, nodes.length)) * Math.PI * 2 + 0.5;
      const w = 0.7 + 0.3 * Math.sin(i * 1.9 + 0.7);
      nodes[i].vx += Math.cos(ang) * K * w;
      nodes[i].vy += Math.sin(ang) * K * w * 0.85;
    }
  }
  const links = spec.links;
  const simulation: Simulation<SimNode, SimLink> = forceSimulation<SimNode>(nodes)
    .stop()
    .alphaMin(ALPHA_MIN)
    .alphaDecay(ALPHA_DECAY)
    .velocityDecay(spec.velocityDecay ?? VELOCITY_DECAY);
  const isCycle = layout === "cycle";
  if (isCycle) {
    const ax = (d: SimNode): number => d.ax;
    const ay = (d: SimNode): number => d.ay;
    simulation
      .force("x", forceX<SimNode>(ax).strength(0.3))
      .force("y", forceY<SimNode>(ay).strength(0.32))
      .force("charge", forceManyBody<SimNode>().strength(-28).distanceMax(Math.max(160, Math.max(box.w, box.h) * 0.95)).theta(0.9))
      .force("link", forceLink<SimNode, SimLink>(links).id((d) => d.index).distance((l) => l.distance ?? 40).strength((l) => l.strength ?? 0.16))
      .force("collide", forceRectCollide(spec.margins.collide));
    if (spec.orbit) {
      simulation.force("orbit", forceEllipse(spec.orbit.cx, spec.orbit.cy, spec.orbit.rx, spec.orbit.ry, 0.055));
    }
  } else if (layout === "org") {
    simulation
      .force("x", forceX<SimNode>((d) => d.ax).strength((d) => (d.root ? 0.9 : 0.74)))
      .force("y", forceY<SimNode>((d) => d.ay).strength((d) => (d.root ? 0.9 : 0.8)))
      .force("charge", forceManyBody<SimNode>().strength((d) => (d.root ? -8 : -12)).distanceMax(Math.max(140, Math.max(box.w, box.h) * 0.85)).theta(0.9))
      .force("link", forceLink<SimNode, SimLink>(links).id((d) => d.index).distance((l) => l.distance ?? 80).strength((l) => l.strength ?? 0.03))
      .force("collide", forceRectCollide(spec.margins.collide));
  } else if (layout === "radial" || layout === "network") {
    /* radial/network: hub fuertemente anclado al centro; satélites con ancla
     * moderada al anillo, repulsión suave, enlaces y colisión rectangular. */
    simulation
      .force("x", forceX<SimNode>((d) => d.ax).strength((d) => (d.root ? 0.97 : spec.anchorX ?? 0.58)))
      .force("y", forceY<SimNode>((d) => d.ay).strength((d) => (d.root ? 0.97 : spec.anchorY ?? 0.6)))
      .force("charge", forceManyBody<SimNode>().strength(spec.charge ?? -16).distanceMax(Math.max(140, Math.max(box.w, box.h) * 0.85)).theta(0.9))
      .force("link", forceLink<SimNode, SimLink>(links).id((d) => d.index).distance((l) => l.distance ?? 60).strength((l) => l.strength ?? 0.04))
      .force("collide", forceRectCollide(spec.margins.collide, allow));
  } else {
    /* Layouts estructurados (list, process, timeline, matrix, compare y
     * fallback): las anclas codifican la semántica; sólo se añaden cargas
     * suaves y colisión rectangular donde no estorban (matrix las omite para
     * que los cuadrantes reutilizados coincidan exactamente). */
    simulation
      .force("x", forceX<SimNode>((d) => d.ax).strength(spec.anchorX ?? 0.92))
      .force("y", forceY<SimNode>((d) => d.ay).strength(spec.anchorY ?? 0.94));
    if (!spec.noCharge) {
      simulation.force(
        "charge",
        forceManyBody<SimNode>().strength(spec.charge ?? -10).distanceMax(Math.max(120, Math.max(box.w, box.h) * 0.8)).theta(0.9),
      );
    }
    if (!spec.noCollide) {
      simulation.force("collide", forceRectCollide(spec.margins.collide, allow));
    }
  }
  let ticks = 0;
  let done = false;
  let pinIndex: number | null = null;
  let pinX = 0;
  let pinY = 0;
  const skipProject = spec.noCollide === true;
  const makeScene = (settled: boolean): SmartArtScene => {
    const busY = layout === "org" ? orgBusY(nodes) : layout === "timeline" ? spec.busY : undefined;
    return sceneFromNodes(layout, nodes, busY, settled);
  };
  const finishProjection = (): void => {
    for (let pass = 0; pass < 5; pass++) {
      if (!skipProject) projectRects(nodes, spec.margins.collide, 3, allow);
      if (isCycle && spec.orbit) constrainCycleSectors(nodes, spec.orbit.cx, spec.orbit.cy, spec.orbit.rx, spec.orbit.ry);
      for (const nd of nodes) clampNode(nd);
    }
  };
  const sim: SmartArtSim = {
    tick(): SmartArtSimTick {
      const pinned = pinIndex !== null ? nodes[pinIndex] ?? null : null;
      if (pinned) {
        pinned.fx = pinX;
        pinned.fy = pinY;
        pinned.x = pinX;
        pinned.y = pinY;
        pinned.vx = 0;
        pinned.vy = 0;
        simulation.alphaTarget(0.3);
        simulation.alpha(Math.max(simulation.alpha(), 0.35));
      }
      if (!done || pinned) {
        simulation.tick();
        if (pinned) {
          pinned.x = pinX;
          pinned.y = pinY;
          pinned.vx = 0;
          pinned.vy = 0;
          for (const nd of nodes) {
            if (nd !== pinned) clampNode(nd);
          }
          ticks = 0;
          done = false;
        } else {
          if (!skipProject) projectRects(nodes, spec.margins.collide, 32, allow);
          if (isCycle && spec.orbit) constrainCycleSectors(nodes, spec.orbit.cx, spec.orbit.cy, spec.orbit.rx, spec.orbit.ry);
          for (const nd of nodes) clampNode(nd);
          ticks++;
          if (simulation.alpha() < ALPHA_MIN || ticks >= MAX_TICKS) {
            done = true;
            finishProjection();
          }
        }
      }
      return { scene: makeScene(done), done: pinIndex === null && done, alpha: simulation.alpha() };
    },
    scene(): SmartArtScene {
      return makeScene(pinIndex === null && done);
    },
    setPin(index: number | null, x?: number, y?: number): void {
      if (index === null || !Number.isInteger(index) || index < 0 || index >= nodes.length) {
        if (pinIndex === null) return;
        const prev = nodes[pinIndex];
        if (prev) {
          prev.fx = null;
          prev.fy = null;
        }
        pinIndex = null;
        simulation.alphaTarget(0);
        simulation.alpha(Math.max(simulation.alpha(), 0.55));
        ticks = 0;
        done = false;
        return;
      }
      const nd = nodes[index];
      if (!nd) return;
      pinIndex = index;
      pinX = typeof x === "number" && Number.isFinite(x) ? x : nd.x + nd.w / 2;
      pinY = typeof y === "number" && Number.isFinite(y) ? y : nd.y + nd.h / 2;
      nd.fx = pinX;
      nd.fy = pinY;
      nd.x = pinX;
      nd.y = pinY;
      nd.vx = 0;
      nd.vy = 0;
      simulation.alphaTarget(0.3);
      simulation.alpha(Math.max(simulation.alpha(), 0.35));
      ticks = 0;
      done = false;
    },
  };
  return sim;
}

/* ------------------------------------------------------------------ */
/* Asentamiento canónico (determinista, memoizado)                     */
/* ------------------------------------------------------------------ */

const SETTLE_CACHE_MAX = 96;
const settleCache = new Map<string, SmartArtScene>();

function boxKey(layout: SmartArtPhysicsLayout, n: number, box: SmartArtBox): string {
  const r = (v: number): number => Math.round(v * 100) / 100;
  return `${layout}|${n}|${r(box.x)}|${r(box.y)}|${r(box.w)}|${r(box.h)}`;
}

/** Colocación asentada canónica para un layout físico (sin estado, reproducible). */
export function settleSmartArtScene(layout: SmartArtPhysicsLayout, count: number, box: SmartArtBox): SmartArtScene {
  const n = clamp(Math.floor(Number.isFinite(count) ? count : 0), 1, MAX_ITEMS);
  const key = boxKey(layout, n, box);
  const hit = settleCache.get(key);
  if (hit) return hit;
  const sim = createSmartArtSim(layout, n, box);
  let res = sim.scene();
  for (let i = 0; i < MAX_TICKS; i++) {
    const st = sim.tick();
    res = st.scene;
    if (st.done) break;
  }
  const scene: SmartArtScene = { ...res, settled: true };
  if (settleCache.size >= SETTLE_CACHE_MAX) {
    const first = settleCache.keys().next().value;
    if (first != null) settleCache.delete(first);
  }
  settleCache.set(key, scene);
  return scene;
}
