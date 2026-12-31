/**
 * Tropikal Enramada — GEOMETRÍA PURA de las relaciones cruzadas.
 *
 * Módulo PURO y determinista (sin DOM, sin importar `render.ts`): de `model`
 * sólo usa helpers puros (`enramadaNodeBox`, `rootOf`, `nodeById`,
 * `hiddenNodeIds`) y de `linkText` el hash/medida de polilínea. Reúne:
 *   - `relationshipCurvePoints`: polilínea de la relación entre las cajas de
 *     dos nodos (cuadrática con comba automática por `seed`+`relId` sesgada al
 *     lado opuesto a la raíz, u ondulada si el estilo es `vine`), con control
 *     manual opcional (`bend`/`bendPos`);
 *   - `relationshipControlPoint`: punto de control real (auto o manual) para el
 *     tirador de curva de la UI;
 *   - `pointAtPolylineT`: interpolación por longitud de arco (t 0..1);
 *   - `relationshipLabelAnchors`: posiciones forzadas/repetidas de etiqueta;
 *   - `relationshipWorldGeometry`: geometría completa de una relación del mapa;
 *   - `hitRelationship`: hit-test de la polilínea más cercana entre relaciones
 *     con nodos visibles.
 */
import {
  enramadaNodeBox,
  hiddenNodeIds,
  nodeById,
  rootOf,
  type EnramadaMap,
  type EnramadaNode,
  type EnramadaRelationship,
  type EnramadaRelationshipStyle,
} from "./model";
import { linkTextHash, nearestPointOnPolyline } from "./linkText";
import type { Point } from "./organicTrunk";

export type { Point };

/** Caja de nodo en coordenadas de mundo (`x,y` esquina superior izquierda). */
export interface RelationshipBox {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface RelationshipCurveArgs {
  from: EnramadaNode;
  to: EnramadaNode;
  fromBox: RelationshipBox;
  toBox: RelationshipBox;
  root: EnramadaNode | null;
  seed: number;
  relId: string;
  style: EnramadaRelationshipStyle;
  /** Control manual en px mundo (-900..900); ausente/NaN = comba automática. */
  bend?: number;
  /** Centro del control a lo largo de la cuerda (0.05..0.95); ausente = 0.5. */
  bendPos?: number;
}

const RELATIONSHIP_STYLES: readonly EnramadaRelationshipStyle[] = [
  "arc",
  "dash",
  "ribbon",
  "energy",
  "vine",
  "dotted",
];

/** Estilo normalizado de una relación (tolera basura → "arc"). */
export function relationshipStyleOf(style: unknown): EnramadaRelationshipStyle {
  if (typeof style === "string") {
    const s = style.trim().toLowerCase();
    if ((RELATIONSHIP_STYLES as readonly string[]).includes(s)) return s as EnramadaRelationshipStyle;
  }
  return "arc";
}

const clampNum = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Distancia del centro de la caja a su borde en la dirección unitaria `u`. */
function rimDistance(box: { w: number; h: number; r: number }, ux: number, uy: number): number {
  if (Math.abs(box.w - box.h) < 0.5) return box.r;
  const tx = Math.abs(ux) > 1e-3 ? (box.w / 2) / Math.abs(ux) : 1e9;
  const ty = Math.abs(uy) > 1e-3 ? (box.h / 2) / Math.abs(uy) : 1e9;
  return Math.min(tx, ty);
}

interface ResolvedCurve {
  p0: Point;
  p2: Point;
  ctrl: Point;
  h: number;
}

/**
 * Resuelve extremos (borde de cada caja + hueco), comba y punto de control.
 * Auto (sin `bend`): MISMA matemática histórica bit a bit (hash `relbow:` +
 * lado opuesto a la raíz). Manual: control = punto de la cuerda en `bendPos`
 * (proyección p0→p2) + normal de la cuerda × `bend`.
 */
function resolveRelationshipCurve(args: RelationshipCurveArgs): ResolvedCurve | null {
  const { from, to, fromBox, toBox, root, seed, relId } = args;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (!(dist > 1)) return null;
  const ux = dx / dist;
  const uy = dy / dist;
  const gap = 4;
  const sa = rimDistance(fromBox, ux, uy) + gap;
  const sb = rimDistance(toBox, -ux, -uy) + gap;
  const p0: Point = { x: from.x + ux * sa, y: from.y + uy * sa };
  const p2: Point = { x: to.x - ux * sb, y: to.y - uy * sb };
  const cdx = p2.x - p0.x;
  const cdy = p2.y - p0.y;
  const chord = Math.hypot(cdx, cdy);
  if (chord < 10) return null;
  const h = linkTextHash(seed, `relbow:${relId}`);
  const manualBend = typeof args.bend === "number" && Number.isFinite(args.bend) ? args.bend : null;
  let ctrl: Point;
  if (manualBend !== null) {
    const posRaw = typeof args.bendPos === "number" && Number.isFinite(args.bendPos) ? args.bendPos : 0.5;
    const pos = clampNum(posRaw, 0.05, 0.95);
    const cx = cdx / chord;
    const cy = cdy / chord;
    const cnx = -cy;
    const cny = cx;
    ctrl = { x: p0.x + cdx * pos + cnx * manualBend, y: p0.y + cdy * pos + cny * manualBend };
  } else {
    const nx = -uy;
    const ny = ux;
    const mid: Point = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 };
    const unit = (h & 0xffff) / 0xffff;
    const side = (h & 0x10000) !== 0 ? 1 : -1;
    let bow = side * clampNum(chord * (0.13 + 0.11 * unit) + 12, 18, 150);
    if (root) {
      const pull = (root.x - mid.x) * nx + (root.y - mid.y) * ny;
      if (pull * bow > 0) bow = -bow;
    }
    ctrl = { x: mid.x + nx * bow * 2, y: mid.y + ny * bow * 2 };
  }
  return { p0, p2, ctrl, h };
}

/** Muestrea la curva cuadrática (26 pts; 44 con ondulación `vine`). */
function sampleResolvedCurve(r: ResolvedCurve, style: EnramadaRelationshipStyle): Point[] {
  const { p0, p2, ctrl, h } = r;
  const quad = (t: number): Point => {
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const c = t * t;
    return { x: a * p0.x + b * ctrl.x + c * p2.x, y: a * p0.y + b * ctrl.y + c * p2.y };
  };
  if (style !== "vine") {
    const n = 26;
    const pts: Point[] = [];
    for (let i = 0; i <= n; i++) pts.push(quad(i / n));
    return pts;
  }
  const chord = Math.hypot(p2.x - p0.x, p2.y - p0.y);
  const n = 44;
  const cycles = 3 + (h % 2);
  const amp = clampNum(chord * 0.05, 3, 6.5);
  const pts: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const base = quad(t);
    const dt = 0.01;
    const a = quad(Math.max(0, t - dt));
    const b = quad(Math.min(1, t + dt));
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const m = Math.hypot(tx, ty) || 1;
    tx /= m;
    ty /= m;
    const wave = Math.sin(t * Math.PI * 2 * cycles) * amp * Math.sin(Math.PI * t);
    pts.push({ x: base.x - ty * wave, y: base.y + tx * wave });
  }
  return pts;
}

/**
 * Polilínea de una relación entre las cajas de dos nodos: cuadrática que nace
 * y muere en el borde de cada caja (con hueco para la punta), con comba
 * determinista por `seed`+`relId` y sesgada al lado opuesto al centro del mapa
 * (raíz) para no cruzar por encima de él. Con `bend` numérico el punto de
 * control es manual. El estilo `vine` añade una ondulación suave atenuada en
 * los extremos. Sin estado ni azar; `[]` si la cuerda es demasiado corta.
 */
export function relationshipCurvePoints(args: RelationshipCurveArgs): Point[] {
  const resolved = resolveRelationshipCurve(args);
  if (!resolved) return [];
  return sampleResolvedCurve(resolved, args.style);
}

/** Punto de control real (automático o manual) de la curva; null si no hay curva. */
export function relationshipControlPoint(args: RelationshipCurveArgs): Point | null {
  const resolved = resolveRelationshipCurve(args);
  if (!resolved) return null;
  return { x: resolved.ctrl.x, y: resolved.ctrl.y };
}

/** Punto de la polilínea a fracción `t` (0..1) de su longitud de arco. */
export function pointAtPolylineT(samples: readonly Point[], t: number): Point {
  const pts: Point[] = [];
  if (Array.isArray(samples)) {
    for (const p of samples) {
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) pts.push({ x: p.x, y: p.y });
    }
  }
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y };
  const f = clampNum(Number.isFinite(t) ? t : 0, 0, 1);
  let total = 0;
  const seg: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    seg.push(d);
    total += d;
  }
  if (!(total > 0)) return { x: pts[0].x, y: pts[0].y };
  let target = f * total;
  for (let i = 0; i < seg.length; i++) {
    const d = seg[i];
    if (!(d > 0)) continue;
    if (target <= d || i === seg.length - 1) {
      const u = clampNum(target / d, 0, 1);
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * u, y: pts[i].y + (pts[i + 1].y - pts[i].y) * u };
    }
    target -= d;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y };
}

export interface RelationshipLabelAnchor {
  t: number;
  point: Point;
}

/**
 * Anclas de etiqueta de una relación a lo largo de su polilínea:
 *  - `labelRepeat > 1`: N copias en `t_i = (i+1)/(N+1)` (i = 0..N-1);
 *  - `labelT` definido (y sin repetición): una ancla en `clamp(labelT, 0.02, 0.98)`;
 *  - ninguno: `[]` (posición automática).
 */
export function relationshipLabelAnchors(
  samples: readonly Point[],
  rel: { labelT?: number; labelRepeat?: number },
): RelationshipLabelAnchor[] {
  if (!Array.isArray(samples) || samples.length === 0) return [];
  const repeatRaw = rel && typeof rel.labelRepeat === "number" && Number.isFinite(rel.labelRepeat) ? rel.labelRepeat : 0;
  const repeat = repeatRaw > 1 ? Math.max(1, Math.min(6, Math.round(repeatRaw))) : 0;
  if (repeat > 1) {
    const out: RelationshipLabelAnchor[] = [];
    for (let i = 0; i < repeat; i++) {
      const t = (i + 1) / (repeat + 1);
      out.push({ t, point: pointAtPolylineT(samples, t) });
    }
    return out;
  }
  const labelTRaw = rel && typeof rel.labelT === "number" && Number.isFinite(rel.labelT) ? rel.labelT : null;
  if (labelTRaw !== null) {
    const t = clampNum(labelTRaw, 0.02, 0.98);
    return [{ t, point: pointAtPolylineT(samples, t) }];
  }
  return [];
}

export interface RelationshipGeometry {
  rel: EnramadaRelationship;
  from: EnramadaNode;
  to: EnramadaNode;
  fromBox: RelationshipBox;
  toBox: RelationshipBox;
  samples: Point[];
  control: Point | null;
  anchors: RelationshipLabelAnchor[];
}

/**
 * Geometría de mundo completa de una relación del mapa (cajas de ambos nodos,
 * polilínea, punto de control y anclas de etiqueta). `hidden` NO filtra aquí:
 * lo decide el llamador. `null` si faltan extremos, son el mismo o el mapa es
 * inválido.
 */
export function relationshipWorldGeometry(map: EnramadaMap, rel: EnramadaRelationship): RelationshipGeometry | null {
  if (!map || !rel || typeof rel.from !== "string" || typeof rel.to !== "string") return null;
  if (!rel.from || !rel.to || rel.from === rel.to) return null;
  const from = nodeById(map, rel.from);
  const to = nodeById(map, rel.to);
  if (!from || !to) return null;
  const root = rootOf(map);
  const fromBox = enramadaNodeBox(from, from === root);
  const toBox = enramadaNodeBox(to, to === root);
  const style = relationshipStyleOf(rel.style);
  const args: RelationshipCurveArgs = {
    from,
    to,
    fromBox,
    toBox,
    root,
    seed: Number.isFinite(map.seed) ? map.seed : 0,
    relId: typeof rel.id === "string" ? rel.id : "",
    style,
    ...(typeof rel.bend === "number" && Number.isFinite(rel.bend) ? { bend: rel.bend } : {}),
    ...(typeof rel.bendPos === "number" && Number.isFinite(rel.bendPos) ? { bendPos: rel.bendPos } : {}),
  };
  const samples = relationshipCurvePoints(args);
  const control = relationshipControlPoint(args);
  const anchors = relationshipLabelAnchors(samples, rel);
  return { rel, from, to, fromBox, toBox, samples, control, anchors };
}

/**
 * Relación cuya polilínea pasa a `tolerance` px (mundo) o menos de
 * (`worldX`, `worldY`), entre relaciones con ambos extremos visibles
 * (`hiddenNodeIds`) y `from != to`. Desempate por menor distancia.
 */
export function hitRelationship(
  map: EnramadaMap,
  worldX: number,
  worldY: number,
  tolerance: number,
): { rel: EnramadaRelationship; dist: number } | null {
  if (!map || !Array.isArray(map.relationships) || map.relationships.length === 0) return null;
  if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return null;
  const tol = typeof tolerance === "number" && Number.isFinite(tolerance) ? Math.max(0, tolerance) : 0;
  if (!(tol > 0)) return null;
  const hidden = hiddenNodeIds(map);
  let best: { rel: EnramadaRelationship; dist: number } | null = null;
  for (const rel of map.relationships) {
    if (!rel || typeof rel.from !== "string" || typeof rel.to !== "string") continue;
    if (!rel.from || !rel.to || rel.from === rel.to) continue;
    if (hidden.has(rel.from) || hidden.has(rel.to)) continue;
    const geom = relationshipWorldGeometry(map, rel);
    if (!geom || geom.samples.length < 2) continue;
    const hit = nearestPointOnPolyline(geom.samples, worldX, worldY);
    if (!hit || !(hit.dist <= tol)) continue;
    if (!best || hit.dist < best.dist - 1e-9) best = { rel, dist: hit.dist };
  }
  return best;
}
