/**
 * Tropikal Enramada — Arte de revelado «Pintura»: «Pinceladas sin lienzo» (Canvas 2D puro).
 *
 * Hermana de Linterna/Hormiguero: se pinta al FINAL del fotograma, encima
 * de la escena del mapa, en espacio de pantalla (el `ctx` recibido ya trae la
 * transformación base dpr y se trabaja en px CSS de `width`×`height`). Módulo
 * autocontenido (no importa nada del sistema de revelados) y determinista por
 * `seed` y `timeMs` (hash/ruido propios, sin Math.random ni estado de módulo).
 *
 * Concepto: NO hay velo ni lienzo que tape el mapa; la escena real queda siempre
 * visible (los nodos ya revelados no se tocan: ni velo, ni huecos, ni oscurecer)
 * y el revelado son pinceladas húmedas pintadas directamente encima:
 *   · Frente (`front` 0..1, arista origen→activo): un pincel mojado recorre el
 *     `path` del nodo y deja una cinta de pintura fresca desde
 *     max(0, front − trail) hasta front: aguada suave más ancha, cuerpo con
 *     presión variable y cerdas paralelas (con claros de pincel seco), borde
 *     húmedo oscuro donde se acumula el pigmento, brillo satinado en el lado
 *     opuesto, y en la punta una gota de pincel (mancha irregular + cerdas +
 *     gotas/salpicaduras). La cola se seca (se aclara y desvanece) para que se
 *     lea como «recién pintado».
 *   · Asentado (`settle` 0..1, nodo no raíz): la caja del activo «florece» con
 *     4 barridos anchos de brocha que crecen de un lado a otro (en sentidos
 *     alternos), con borde húmedo, brillo, cerdas, goteos breves bajo el borde
 *     inferior (animados por `timeMs`), salpicaduras y un pulso de anillo de
 *     pigmento alrededor de la caja. Todo el estallido se desvanece con
 *     `env = (1 − settle)^k` hasta no dejar residuo en settle = 1.
 *   · Raíz (sin `path`): espiral de pincel + arcos que crecen sobre la caja
 *     raíz con `settle`, con el mismo desvanecido.
 *   · `activeId` nulo o desconocido: descanso → no se pinta nada (escena limpia).
 *
 * Sin canvas offscreen ni cachés persistentes (0 canvases): todo es vectorial
 * sobre el `ctx` recibido (polígonos, trazos y degradados), así que no hay
 * estado residual entre fotogramas. Sin `ctx.filter`, `shadowBlur` ni
 * `getImageData`; sin DOM al importar; try/catch interno para nunca romper el
 * dibujo y saneado de todas las entradas (nunca llega NaN/Infinity al contexto).
 */
export interface RevealPaintPoint { x: number; y: number }
export interface RevealPaintNode {
  id: string;
  /** Centro del nodo en mundo. */
  x: number; y: number;
  /** Caja del nodo en mundo (esquina superior izquierda + tamaño). */
  boxX: number; boxY: number; boxW: number; boxH: number;
  parentId: string | null;
  /** Polilínea real de la arista padre→nodo (mundo); null en la raíz. */
  path: RevealPaintPoint[] | null;
  root?: boolean;
  /** true si ya estaba revelado antes de este paso (no afecta al dibujo). */
  revealed?: boolean;
}
export interface RevealPaintTheme { accent: string; accent2?: string; bgTop?: string; bgMid?: string; bgBottom?: string; textMain?: string; }
export interface RevealPaintInput {
  mode: "pintura";
  /** Tamaño lógico (CSS px) de la vista; camera usa este mismo espacio. */
  width: number; height: number;
  dpr?: number;
  camera: { x: number; y: number; zoom: number };
  nodes: RevealPaintNode[];
  /** Nodo que se revela ahora (null = sin frente, descanso). */
  activeId: string | null;
  originId?: string | null;
  prevFocusId?: string | null;
  /** 0..1 frente sobre la arista origen→activo (en raíz: 1). */
  front: number;
  /** 0..1 asentado/encendido del nodo activo (en raíz: ignición). */
  settle: number;
  returnFrac?: number;
  timeMs?: number;
  seed?: number;
  theme: RevealPaintTheme;
  focusId?: string | null;
}

/* ------------------------------------------------------------------ */
/* Utilidades numéricas, color y ruido determinista                    */
/* ------------------------------------------------------------------ */
type Rgb = [number, number, number];
const TAU = Math.PI * 2;

function clampN(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
}
function clamp01(v: number): number {
  return clampN(v, 0, 1);
}
function finOr(v: unknown, def: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : def;
}
function lerpN(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function smoothstep(e0: number, e1: number, x: number): number {
  if (e1 <= e0) return x >= e1 ? 1 : 0;
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}
function easeOutQuad(t: number): number {
  const u = clamp01(t);
  const r = 1 - u;
  return 1 - r * r;
}
function parseColorOpt(raw: unknown): Rgb | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  if (!s) return null;
  if (s.charAt(0) === "#") {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
    } else if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) return [r, g, b];
    }
    return null;
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(s);
  if (m) {
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [clampN(r, 0, 255), clampN(g, 0, 255), clampN(b, 0, 255)];
    }
  }
  return null;
}
function parseColor(raw: unknown, fallback: Rgb): Rgb {
  return parseColorOpt(raw) ?? fallback;
}
function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = clamp01(t);
  return [Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u), Math.round(a[2] + (b[2] - a[2]) * u)];
}
function rgba(c: Rgb, a: number): string {
  return `rgba(${Math.round(clampN(c[0], 0, 255))},${Math.round(clampN(c[1], 0, 255))},${Math.round(clampN(c[2], 0, 255))},${clamp01(a).toFixed(3)})`;
}

/** Hash entero → [0,1) (xorshift con mezcla multiplicativa; determinista). */
function h32(n: number): number {
  let x = (Math.imul(n | 0, 0x27d4eb2d) ^ 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
function h2(a: number, b: number): number {
  return h32((Math.imul(a | 0, 0x1b873593) + Math.imul(b | 0, 0x5bd1e995)) | 0);
}
function h3(a: number, b: number, c: number): number {
  return h32((Math.imul(a | 0, 0x1b873593) + Math.imul(b | 0, 0x5bd1e995) + Math.imul(c | 0, 0x68e31da4)) | 0);
}
function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
/** Ruido de valor 1D suave (interpolación cúbica). */
function vn1(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return h32(i) * (1 - u) + h32(i + 1) * u;
}
/** Ruido de valor 2D suave. */
function vn2(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = h2(xi, yi);
  const b = h2(xi + 1, yi);
  const c = h2(xi, yi + 1);
  const d = h2(xi + 1, yi + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/* ------------------------------------------------------------------ */
/* Geometría: nodos saneados, polilíneas, cámara                       */
/* ------------------------------------------------------------------ */
interface CleanNode {
  id: string;
  x: number; y: number;
  boxX: number; boxY: number; boxW: number; boxH: number;
  parentId: string | null;
  path: RevealPaintPoint[] | null;
  root: boolean;
  revealed: boolean;
}
interface PathGeom {
  pts: RevealPaintPoint[];
  cum: number[];
  total: number;
}
interface Bounds { x0: number; y0: number; x1: number; y1: number; }
interface Cam { x: number; y: number; zoom: number; }
/** Muestra de una pincelada en pantalla: punto, tangente unitaria y avance 0..1. */
interface Sample { x: number; y: number; tx: number; ty: number; u: number; }

/** Sanea los nodos de entrada: todo número finito y acotado, path limpio. */
function cleanNodes(raw: readonly RevealPaintNode[]): CleanNode[] {
  const out: CleanNode[] = [];
  for (let i = 0; i < raw.length; i++) {
    const n = raw[i];
    if (!n || typeof n !== "object") continue;
    const id = typeof n.id === "string" ? n.id : String(n.id ?? "");
    const x = clampN(finOr(n.x, 0), -1e7, 1e7);
    const y = clampN(finOr(n.y, 0), -1e7, 1e7);
    const boxW = clampN(finOr(n.boxW, 120), 0, 100000);
    const boxH = clampN(finOr(n.boxH, 70), 0, 100000);
    const boxX = clampN(finOr(n.boxX, x - boxW * 0.5), -1e7, 1e7);
    const boxY = clampN(finOr(n.boxY, y - boxH * 0.5), -1e7, 1e7);
    const parentId = typeof n.parentId === "string" && n.parentId ? n.parentId : null;
    let path: RevealPaintPoint[] | null = null;
    if (Array.isArray(n.path) && n.path.length >= 2) {
      const pts: RevealPaintPoint[] = [];
      for (let k = 0; k < n.path.length; k++) {
        const p = n.path[k];
        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        pts.push({ x: clampN(p.x, -1e7, 1e7), y: clampN(p.y, -1e7, 1e7) });
      }
      if (pts.length >= 2) path = pts;
    }
    out.push({ id, x, y, boxX, boxY, boxW, boxH, parentId, path, root: n.root === true, revealed: n.revealed !== false });
  }
  return out;
}

function geomOf(pts: readonly RevealPaintPoint[]): PathGeom {
  const cum: number[] = [0];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    acc += Number.isFinite(d) ? d : 0;
    cum.push(acc);
  }
  return { pts: pts as RevealPaintPoint[], cum, total: acc };
}

/** Punto + tangente suavizada a distancia de arco `dist` (mismas unidades que la polilínea). */
function pointAtDist(g: PathGeom, dist: number): { x: number; y: number; tx: number; ty: number } {
  const pts = g.pts;
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0, tx: 1, ty: 0 };
  if (n === 1 || g.total <= 1e-6) return { x: pts[0].x, y: pts[0].y, tx: 1, ty: 0 };
  const d = clampN(dist, 0, g.total);
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (g.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[lo + 1];
  const segLen = g.cum[lo + 1] - g.cum[lo];
  const u = segLen > 1e-6 ? (d - g.cum[lo]) / segLen : 0;
  const x = a.x + (b.x - a.x) * u;
  const y = a.y + (b.y - a.y) * u;
  let tx = b.x - a.x;
  let ty = b.y - a.y;
  const p0 = pts[Math.max(0, lo - 1)];
  const p1 = pts[Math.min(n - 1, lo + 2)];
  const ex = p1.x - p0.x;
  const ey = p1.y - p0.y;
  if (Math.hypot(ex, ey) > 1e-6) {
    tx = ex;
    ty = ey;
  }
  const tl = Math.hypot(tx, ty) || 1;
  return { x, y, tx: tx / tl, ty: ty / tl };
}

function chainToRoot(id: string, byId: Map<string, CleanNode>): string[] {
  const chain: string[] = [];
  const seen = new Set<string>();
  let cur: string | null = id;
  while (cur && !seen.has(cur) && chain.length < 512) {
    const n = byId.get(cur);
    if (!n) break;
    seen.add(cur);
    chain.push(cur);
    cur = n.parentId && byId.has(n.parentId) ? n.parentId : null;
  }
  return chain;
}

function edgePts(child: CleanNode, parent: CleanNode): RevealPaintPoint[] {
  if (child.path && child.path.length >= 2) return child.path;
  return [{ x: parent.x, y: parent.y }, { x: child.x, y: child.y }];
}

/** Polilínea por el árbol (LCA) entre dos nodos usando los `path` reales. */
function treePathBetween(fromId: string, toId: string, byId: Map<string, CleanNode>): RevealPaintPoint[] | null {
  if (!fromId || !toId || fromId === toId) return null;
  const from = byId.get(fromId);
  const to = byId.get(toId);
  if (!from || !to) return null;
  const cF = chainToRoot(fromId, byId);
  const cT = chainToRoot(toId, byId);
  const indexInF = new Map<string, number>();
  for (let i = 0; i < cF.length; i++) indexInF.set(cF[i], i);
  let jLca = -1;
  for (let j = 0; j < cT.length; j++) {
    if (indexInF.has(cT[j])) {
      jLca = j;
      break;
    }
  }
  const out: RevealPaintPoint[] = [];
  const pushPt = (p: RevealPaintPoint): void => {
    const last = out.length ? out[out.length - 1] : null;
    if (last && Math.hypot(last.x - p.x, last.y - p.y) < 0.75) return;
    out.push({ x: p.x, y: p.y });
  };
  if (jLca >= 0) {
    const iLca = indexInF.get(cT[jLca]) ?? 0;
    for (let k = 0; k < iLca; k++) {
      const child = byId.get(cF[k]);
      const parent = byId.get(cF[k + 1]);
      if (!child || !parent) continue;
      const seg = edgePts(child, parent);
      for (let i = seg.length - 1; i >= 0; i--) pushPt(seg[i]);
    }
    for (let k = jLca - 1; k >= 0; k--) {
      const child = byId.get(cT[k]);
      const parent = byId.get(cT[k + 1]);
      if (!child || !parent) continue;
      const seg = edgePts(child, parent);
      for (let i = 0; i < seg.length; i++) pushPt(seg[i]);
    }
  } else {
    pushPt({ x: from.x, y: from.y });
    pushPt({ x: to.x, y: to.y });
  }
  return out.length >= 2 ? out : null;
}

/** Polilínea origen→activo (mundo) para el frente; null en la raíz. */
function resolveActivePath(active: CleanNode, originId: string | null, byId: Map<string, CleanNode>): PathGeom | null {
  if (active.root === true) return null;
  let pts: RevealPaintPoint[] | null = null;
  const hasOrigin = !!originId && byId.has(originId) && originId !== active.id;
  if (hasOrigin && originId !== active.parentId) pts = treePathBetween(originId as string, active.id, byId);
  if (!pts && active.path && active.path.length >= 2) pts = active.path;
  if (!pts && active.parentId) {
    const parent = byId.get(active.parentId);
    if (parent) pts = [{ x: parent.x, y: parent.y }, { x: active.x, y: active.y }];
  }
  if (!pts || pts.length < 2) return null;
  const g = geomOf(pts);
  return g.total > 0.5 ? g : null;
}

/** Semilla entera de nodo (id + seed global). */
function nodeSeedI(id: string, seed: number): number {
  return (hashStr(id) ^ Math.imul(seed | 0, 0x9e3779b1)) | 0;
}

/** Mundo → pantalla (px CSS): (world − camera)·zoom + centro. */
function screenOf(cam: Cam, w: number, h: number, p: RevealPaintPoint): RevealPaintPoint {
  return { x: (p.x - cam.x) * cam.zoom + w * 0.5, y: (p.y - cam.y) * cam.zoom + h * 0.5 };
}

/* ------------------------------------------------------------------ */
/* Muestreo de pinceladas y polígonos auxiliares                       */
/* ------------------------------------------------------------------ */
function sampleGeom(g: PathGeom, s0: number, s1: number, n: number): Sample[] {
  const out: Sample[] = [];
  const k = Math.max(2, Math.min(48, Math.round(n)));
  const seg = s1 - s0;
  for (let i = 0; i < k; i++) {
    const u = i / (k - 1);
    const p = pointAtDist(g, s0 + seg * u);
    out.push({ x: p.x, y: p.y, tx: p.tx, ty: p.ty, u });
  }
  return out;
}

/** Muestrea una curva de Bézier cuadrática desde t=0 hasta t=t1; `u` = fracción de longitud. */
function sampleQuad(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, t1: number, n: number): Sample[] {
  const k = Math.max(2, Math.min(28, Math.round(n)));
  const tt = clamp01(t1);
  if (tt < 0.02) return [];
  const pts: Sample[] = [];
  const cum: number[] = [0];
  let acc = 0;
  for (let i = 0; i < k; i++) {
    const t = (i / (k - 1)) * tt;
    const m = 1 - t;
    const x = m * m * x0 + 2 * m * t * cx + t * t * x1;
    const y = m * m * y0 + 2 * m * t * cy + t * t * y1;
    let tx = 2 * m * (cx - x0) + 2 * t * (x1 - cx);
    let ty = 2 * m * (cy - y0) + 2 * t * (y1 - cy);
    const tl = Math.hypot(tx, ty);
    if (tl > 1e-4) {
      tx /= tl;
      ty /= tl;
    } else {
      tx = 1;
      ty = 0;
    }
    if (i > 0) {
      const pr = pts[i - 1];
      acc += Math.hypot(x - pr.x, y - pr.y);
      cum.push(acc);
    }
    pts.push({ x, y, tx, ty, u: 0 });
  }
  if (acc < 0.75) return [];
  for (let i = 0; i < k; i++) pts[i].u = cum[i] / acc;
  return pts;
}

/** Muestrea un arco elíptico de a0 a a1; `u` = fracción de longitud. */
function sampleArc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): Sample[] {
  const k = Math.max(2, Math.min(28, Math.round(n)));
  const dir = a1 >= a0 ? 1 : -1;
  const out: Sample[] = [];
  const cum: number[] = [0];
  let acc = 0;
  for (let i = 0; i < k; i++) {
    const a = lerpN(a0, a1, i / (k - 1));
    const c = Math.cos(a);
    const s = Math.sin(a);
    let tx = -s * rx * dir;
    let ty = c * ry * dir;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const x = cx + c * rx;
    const y = cy + s * ry;
    if (i > 0) {
      const pr = out[i - 1];
      acc += Math.hypot(x - pr.x, y - pr.y);
      cum.push(acc);
    }
    out.push({ x, y, tx, ty, u: 0 });
  }
  if (acc < 0.75) return [];
  for (let i = 0; i < k; i++) out[i].u = cum[i] / acc;
  return out;
}

/** Espiral (crece desde el centro hacia fuera con `grow` 0..1). */
function spiralSamples(cx: number, cy: number, r0: number, r1: number, turns: number, grow: number, a0: number, n: number, sd: number): Sample[] {
  const g = clamp01(grow);
  if (g < 0.02) return [];
  const k = Math.max(3, Math.min(36, Math.round(n)));
  const tMax = turns * TAU;
  const tEnd = tMax * g;
  const sdF = ((((sd | 0) >>> 0) % 977) + 1) * 0.37;
  const raw: Array<{ x: number; y: number }> = [];
  const cum: number[] = [0];
  let acc = 0;
  for (let i = 0; i < k; i++) {
    const f = i / (k - 1);
    const t = tEnd * f;
    const r = lerpN(r0, r1, Math.pow(t / tMax, 0.86)) * (1 + 0.05 * Math.sin(t * 1.5 + sdF));
    const x = cx + Math.cos(a0 + t) * r;
    const y = cy + Math.sin(a0 + t) * r * 0.94;
    if (i > 0) {
      const pr = raw[i - 1];
      acc += Math.hypot(x - pr.x, y - pr.y);
      cum.push(acc);
    }
    raw.push({ x, y });
  }
  if (acc < 1) return [];
  const out: Sample[] = [];
  for (let i = 0; i < k; i++) {
    const pa = raw[Math.max(0, i - 1)];
    const pb = raw[Math.min(k - 1, i + 1)];
    let tx = pb.x - pa.x;
    let ty = pb.y - pa.y;
    const tl = Math.hypot(tx, ty) || 1;
    out.push({ x: raw[i].x, y: raw[i].y, tx: tx / tl, ty: ty / tl, u: cum[i] / acc });
  }
  return out;
}

function pickSamples(s: readonly Sample[], m: number): { pts: Sample[]; idx: number[] } {
  const n = s.length;
  const k = Math.max(2, Math.min(n, Math.round(m)));
  const pts: Sample[] = [];
  const idx: number[] = [];
  for (let j = 0; j < k; j++) {
    const i = Math.round((j / (k - 1)) * (n - 1));
    idx.push(i);
    pts.push(s[i]);
  }
  return { pts, idx };
}

function sampleAtU(s: readonly Sample[], hwArr: readonly number[], u: number): { x: number; y: number; tx: number; ty: number; hw: number } {
  const n = s.length;
  const u0 = s[0].u;
  const u1 = s[n - 1].u;
  const f = u1 > u0 ? clamp01((u - u0) / (u1 - u0)) : 0;
  const t = f * (n - 1);
  const i = Math.min(n - 2, Math.max(0, Math.floor(t)));
  const k = t - i;
  const a = s[i];
  const b = s[i + 1];
  let tx = lerpN(a.tx, b.tx, k);
  let ty = lerpN(a.ty, b.ty, k);
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl;
  ty /= tl;
  return { x: lerpN(a.x, b.x, k), y: lerpN(a.y, b.y, k), tx, ty, hw: lerpN(hwArr[i], hwArr[i + 1], k) };
}

/**
 * Traza (beginPath…closePath) una cinta cerrada alrededor de `s`: en cada
 * muestra se desplaza `offs[i]` px por la normal y se abre `hws[i]` px a cada
 * lado. `capHead`/`capTail` > 0 rematan con curvas suaves (media elipse); 0 deja
 * cortes rectos. Devuelve false si no hay geometría.
 */
function traceRibbon(
  c: CanvasRenderingContext2D,
  s: readonly Sample[],
  offs: readonly number[],
  hws: readonly number[],
  capHead: number,
  capTail: number,
): boolean {
  const n = s.length;
  if (n < 2) return false;
  const Lx: number[] = new Array<number>(n);
  const Ly: number[] = new Array<number>(n);
  const Rx: number[] = new Array<number>(n);
  const Ry: number[] = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const p = s[i];
    const nx = -p.ty;
    const ny = p.tx;
    const o = offs[i];
    const w = Math.max(0.15, hws[i]);
    Lx[i] = p.x + nx * (o + w);
    Ly[i] = p.y + ny * (o + w);
    Rx[i] = p.x + nx * (o - w);
    Ry[i] = p.y + ny * (o - w);
  }
  c.beginPath();
  c.moveTo(Lx[0], Ly[0]);
  for (let i = 1; i < n; i++) c.lineTo(Lx[i], Ly[i]);
  const hasHead = capHead > 0.01;
  if (hasHead) {
    /* Media elipse en la cabeza: dos cúbicas (cuartos de elipse). */
    const p = s[n - 1];
    const o = offs[n - 1];
    const w = Math.max(0.15, hws[n - 1]);
    const nx = -p.ty;
    const ny = p.tx;
    const a = w * capHead;
    const tipX = p.x + nx * o + p.tx * a;
    const tipY = p.y + ny * o + p.ty * a;
    c.bezierCurveTo(
      Lx[n - 1] + p.tx * a * 0.5523, Ly[n - 1] + p.ty * a * 0.5523,
      p.x + nx * (o + w * 0.4477) + p.tx * a, p.y + ny * (o + w * 0.4477) + p.ty * a,
      tipX, tipY,
    );
    c.bezierCurveTo(
      p.x + nx * (o - w * 0.4477) + p.tx * a, p.y + ny * (o - w * 0.4477) + p.ty * a,
      Rx[n - 1] + p.tx * a * 0.5523, Ry[n - 1] + p.ty * a * 0.5523,
      Rx[n - 1], Ry[n - 1],
    );
  }
  for (let i = hasHead ? n - 2 : n - 1; i >= 0; i--) c.lineTo(Rx[i], Ry[i]);
  if (capTail > 0.01) {
    /* Media elipse en la cola (hacia −tangente). */
    const p = s[0];
    const o = offs[0];
    const w = Math.max(0.15, hws[0]);
    const nx = -p.ty;
    const ny = p.tx;
    const a = w * capTail;
    const tipX = p.x + nx * o - p.tx * a;
    const tipY = p.y + ny * o - p.ty * a;
    c.bezierCurveTo(
      Rx[0] - p.tx * a * 0.5523, Ry[0] - p.ty * a * 0.5523,
      p.x + nx * (o - w * 0.4477) - p.tx * a, p.y + ny * (o - w * 0.4477) - p.ty * a,
      tipX, tipY,
    );
    c.bezierCurveTo(
      p.x + nx * (o + w * 0.4477) - p.tx * a, p.y + ny * (o + w * 0.4477) - p.ty * a,
      Lx[0] - p.tx * a * 0.5523, Ly[0] - p.ty * a * 0.5523,
      Lx[0], Ly[0],
    );
  }
  c.closePath();
  return true;
}

/** Traza un polígono cerrado con curvas cuadráticas (contorno orgánico sin facetas). */
function traceSmoothPoly(c: CanvasRenderingContext2D, poly: readonly RevealPaintPoint[]): boolean {
  const n = poly.length;
  if (n < 3) return false;
  c.beginPath();
  const last = poly[n - 1];
  const first = poly[0];
  c.moveTo((last.x + first.x) * 0.5, (last.y + first.y) * 0.5);
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % n];
    c.quadraticCurveTo(p.x, p.y, (p.x + q.x) * 0.5, (p.y + q.y) * 0.5);
  }
  c.closePath();
  return true;
}

function linGrad(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, x1: number, y1: number,
  stops: ReadonlyArray<readonly [number, string]>,
): CanvasGradient | null {
  if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) return null;
  if (Math.hypot(x1 - x0, y1 - y0) < 0.75) return null;
  try {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  } catch {
    return null;
  }
}

function radGrad(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, r0: number, x1: number, y1: number, r1: number,
  stops: ReadonlyArray<readonly [number, string]>,
): CanvasGradient | null {
  if (![x0, y0, r0, x1, y1, r1].every((v) => Number.isFinite(v))) return null;
  if (r0 < 0 || r1 <= r0) return null;
  try {
    const g = ctx.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  } catch {
    return null;
  }
}

function segBounds(g: PathGeom, s0: number, s1: number): Bounds {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let k = 0; k < 7; k++) {
    const p = pointAtDist(g, lerpN(s0, s1, k / 6));
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1 };
}

function boundsHit(b: Bounds, w: number, h: number, pad: number): boolean {
  return !(b.x1 + pad < 0 || b.x0 - pad > w || b.y1 + pad < 0 || b.y0 - pad > h);
}

/* ------------------------------------------------------------------ */
/* Paleta de pintura derivada del tema                                 */
/* ------------------------------------------------------------------ */
interface PaintPalette {
  /** Acento saturado: cuerpo de la pincelada. */
  body: Rgb;
  /** Pintura secundaria (accent2 del tema o derivada). */
  body2: Rgb;
  /** Acento aclarado con crema cálida: brillos y cerdas claras. */
  light: Rgb;
  /** Casi blanco cálido: destellos especulares. */
  pale: Rgb;
  /** Acento oscurecido: bordes húmedos y charcos de pigmento. */
  deep: Rgb;
  /** Secundario oscurecido. */
  deep2: Rgb;
  /** Aguada suave bajo la pincelada. */
  wash: Rgb;
}

function makePalette(acc: Rgb, acc2: Rgb, textMain: Rgb | null): PaintPalette {
  let cream: Rgb = [255, 246, 230];
  if (textMain) {
    const lum = 0.299 * textMain[0] + 0.587 * textMain[1] + 0.114 * textMain[2];
    if (lum > 150) cream = mixRgb(cream, textMain, 0.32);
  }
  const light = mixRgb(acc, cream, 0.56);
  const pale = mixRgb(light, [255, 252, 246], 0.5);
  const deep = mixRgb(acc, [38, 16, 30], 0.62);
  const deep2 = mixRgb(acc2, [22, 18, 36], 0.6);
  const wash = mixRgb(acc, acc2, 0.28);
  return { body: acc, body2: acc2, light, pale, deep, deep2, wash };
}

/* ------------------------------------------------------------------ */
/* Pincelada húmeda genérica (cuerpo + cerdas + borde + brillo)        */
/* ------------------------------------------------------------------ */
interface WetCfg {
  cBody: Rgb;
  cDeep: Rgb;
  cLight: Rgb;
  cPale: Rgb;
  cWash: Rgb;
  seed: number;
  tMs: number;
  /** Media anchura base en px de pantalla. */
  base: number;
  /** Perfil de anchura (u=0 cola … u=1 cabeza). */
  shape: (u: number) => number;
  alpha: number;
  /** Nº de cerdas (0..8). */
  streaks: number;
  /** Fuerza de la aguada bajo el cuerpo (0 = ninguna). */
  wash?: number;
  /** Fuerza del borde húmedo oscuro. */
  edge?: number;
  /** Lado del borde oscuro (+1 = normal (−ty,tx), −1 = el contrario). */
  edgeSide?: number;
  /** Fuerza del brillo satinado en el lado opuesto. */
  sheen?: number;
  /** 0..1: cuánto se seca/desvanece el cuerpo hacia la cola. */
  dryTail?: number;
  capHead?: number;
  capTail?: number;
  pressNoise?: number;
}

function streakSeg(
  ctx: CanvasRenderingContext2D,
  s: readonly Sample[],
  hwArr: readonly number[],
  latF: number,
  ua: number,
  ub: number,
  i: number,
  rPh: number,
  rAmp: number,
  tMs: number,
  sdF: number,
): void {
  const steps = 3;
  for (let k = 0; k <= steps; k++) {
    const u = lerpN(ua, ub, k / steps);
    const q = sampleAtU(s, hwArr, u);
    const nx = -q.ty;
    const ny = q.tx;
    const wob =
      Math.sin(u * 8.5 + i * 1.9 + rPh * 5 + tMs * 0.0019 + sdF) * (0.8 + 0.9 * rAmp) +
      (vn1(u * 12 + i * 3.7 + sdF) - 0.5) * 1.7;
    const lat = latF * q.hw + wob;
    const px = q.x + nx * lat;
    const py = q.y + ny * lat;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
}

function paintWetStroke(ctx: CanvasRenderingContext2D, s: readonly Sample[], cfg: WetCfg): void {
  const n = s.length;
  const a = clamp01(cfg.alpha);
  if (n < 2 || a <= 0.006) return;
  for (let i = 0; i < n; i++) {
    const p = s[i];
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.tx) || !Number.isFinite(p.ty) || !Number.isFinite(p.u)) return;
  }
  const sd = (cfg.seed | 0) || 1;
  const sdF = ((((sd >>> 0) % 997) + 1) * 0.731) % 1000;
  const base = clampN(cfg.base, 0.8, 140);
  const pn = clampN(cfg.pressNoise ?? 0.34, 0, 1.5);

  /* Ancho por muestra: perfil × ruido de presión determinista. */
  const hwArr: number[] = new Array<number>(n);
  let hwMean = 0;
  for (let i = 0; i < n; i++) {
    const p = s[i];
    const nz = 1 + pn * ((vn1(p.u * 3.3 + sdF * 1.7) - 0.5) * 1.15 + (vn1(p.u * 10.7 + sdF * 0.7) - 0.5) * 0.5);
    const hw = Math.max(0.5, base * clampN(cfg.shape(p.u), 0.1, 1.9) * clampN(nz, 0.5, 1.6));
    hwArr[i] = hw;
    hwMean += hw;
  }
  hwMean /= n;

  const tail = s[0];
  const head = s[n - 1];
  const gx0 = tail.x;
  const gy0 = tail.y;
  let gx1 = head.x;
  let gy1 = head.y;
  if (Math.hypot(gx1 - gx0, gy1 - gy0) < 0.75) {
    gx1 = gx0 + head.tx * 14;
    gy1 = gy0 + head.ty * 14;
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  /* 1) Aguada suave bajo el cuerpo: pasos de trazo ancho con remates redondos
   *    (sin aristas de polígono: se lee como pintura diluida alrededor). */
  const kf = cfg.wash ?? 0;
  if (kf > 0.01) {
    const pk = pickSamples(s, 6);
    const aa = clamp01(kf * a);
    ctx.strokeStyle = rgba(cfg.cWash, 1);
    for (let pass = 0; pass < 3; pass++) {
      ctx.globalAlpha = clamp01(aa * (0.08 + pass * 0.022));
      ctx.lineWidth = Math.max(1.5, hwMean * (4.3 - pass * 1.1));
      ctx.beginPath();
      ctx.moveTo(pk.pts[0].x, pk.pts[0].y);
      for (let k = 1; k < pk.pts.length; k++) ctx.lineTo(pk.pts[k].x, pk.pts[k].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* 2) Cuerpo: cinta con presión variable, cola que se seca y cabeza húmeda. */
  {
    const dry = clamp01(cfg.dryTail ?? 0.8);
    const aTail = lerpN(0.62, 0.05, dry) * a;
    const aMid = (0.88 + 0.06 * (1 - dry)) * a;
    const aHead = 0.95 * a;
    const bodyDeep = mixRgb(cfg.cBody, cfg.cDeep, 0.34 + 0.22 * dry);
    const offs = new Array<number>(n).fill(0);
    const g = linGrad(ctx, gx0, gy0, gx1, gy1, [
      [0, rgba(bodyDeep, aTail)],
      [0.3, rgba(cfg.cBody, lerpN(aTail, aMid, 0.72))],
      [0.72, rgba(cfg.cBody, aMid)],
      [1, rgba(mixRgb(cfg.cBody, cfg.cLight, 0.28), aHead)],
    ]);
    if (traceRibbon(ctx, s, offs, hwArr, cfg.capHead ?? 0, cfg.capTail ?? 0)) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = g ?? rgba(cfg.cBody, aMid);
      ctx.fill();
    }
  }

  /* 3) Cerdas: sub-trazos paralelos a la tangente, con claros de pincel seco. */
  const nS = Math.max(0, Math.min(8, Math.round(cfg.streaks)));
  if (nS > 0) {
    for (let i = 0; i < nS; i++) {
      const r1 = h3(sd, i, 3);
      const r2 = h3(sd, i, 7);
      const r3 = h3(sd, i, 11);
      const r4 = h3(sd, i, 13);
      const r5 = h3(sd, i, 17);
      const r6 = h3(sd, i, 19);
      const latF = lerpN(-0.78, 0.78, (i + 0.5) / nS) + (r1 - 0.5) * 0.24;
      const u0 = s[0].u + (s[n - 1].u - s[0].u) * (0.015 + 0.13 * r2 * (i % 2));
      const u1 = s[0].u + (s[n - 1].u - s[0].u) * (0.56 + 0.44 * r3);
      if (u1 - u0 < 0.05) continue;
      const hasGap = r4 > 0.55;
      const gA = lerpN(u0, u1, 0.34 + 0.24 * r5);
      const gB = gA + (u1 - u0) * (0.05 + 0.09 * r6);
      const isLight = (i & 1) === 0;
      const col = isLight ? mixRgb(cfg.cLight, [255, 252, 244], 0.25 + 0.35 * r2) : mixRgb(cfg.cDeep, cfg.cBody, 0.12 + 0.18 * r3);
      const al = a * (isLight ? 0.34 + 0.28 * r4 : 0.28 + 0.26 * r5);
      if (al <= 0.012) continue;
      ctx.strokeStyle = rgba(col, 1);
      ctx.globalAlpha = clamp01(al);
      ctx.lineWidth = clampN(hwMean * (0.075 + 0.085 * r5), 0.8, 3.4);
      ctx.beginPath();
      streakSeg(ctx, s, hwArr, latF, u0, hasGap ? gA : u1, i, r5, r6, cfg.tMs, sdF);
      if (hasGap) streakSeg(ctx, s, hwArr, latF, gB, u1, i, r5, r6, cfg.tMs, sdF);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* 4) Borde húmedo oscuro (pigmento acumulado en un lado). */
  const kE = cfg.edge ?? 0;
  const side = (cfg.edgeSide ?? 1) >= 0 ? 1 : -1;
  if (kE > 0.01) {
    const pk = pickSamples(s, 5);
    const offs = pk.idx.map((i) => side * hwArr[i] * 0.9);
    const ths = pk.idx.map((i, k) => {
      const u = pk.pts[k].u;
      return Math.max(0.45, (1.1 + hwArr[i] * 0.22) * (0.28 + 0.72 * smoothstep(0.02, 0.5, u)) * (1 - 0.6 * smoothstep(0.86, 1, u)));
    });
    const aa = clamp01(kE * a);
    const g = linGrad(ctx, gx0, gy0, gx1, gy1, [
      [0, rgba(cfg.cDeep, 0)],
      [0.3, rgba(cfg.cDeep, aa * 0.6)],
      [0.74, rgba(cfg.cDeep, aa * 0.95)],
      [1, rgba(mixRgb(cfg.cDeep, cfg.cBody, 0.16), aa * 0.78)],
    ]);
    if (traceRibbon(ctx, pk.pts, offs, ths, 0, 0)) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = g ?? rgba(cfg.cDeep, aa * 0.55);
      ctx.fill();
    }
  }

  /* 5) Brillo satinado en el lado opuesto. */
  const kS = cfg.sheen ?? 0;
  if (kS > 0.01) {
    const pk = pickSamples(s, 5);
    const offs = pk.idx.map((i) => -side * hwArr[i] * 0.86);
    const ths = pk.idx.map((i, k) => {
      const u = pk.pts[k].u;
      return Math.max(0.3, (0.28 + hwArr[i] * 0.055) * (0.22 + 0.78 * smoothstep(0.1, 0.55, u)) * (1 - 0.55 * smoothstep(0.86, 1, u)));
    });
    const aa = clamp01(kS * a);
    const g = linGrad(ctx, gx0, gy0, gx1, gy1, [
      [0, rgba(cfg.cLight, 0)],
      [0.55, rgba(cfg.cLight, aa * 0.46)],
      [1, rgba(cfg.cPale, aa * 0.68)],
    ]);
    if (traceRibbon(ctx, pk.pts, offs, ths, 0, 0)) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = g ?? rgba(cfg.cPale, aa * 0.5);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Gota de pincel en la punta (mancha + cerdas + gotas)                */
/* ------------------------------------------------------------------ */
function paintHeadDab(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, tx: number, ty: number,
  sizeIn: number,
  sd: number, tMs: number, pal: PaintPalette,
  alpha: number, droplets: number, side: number, marks: number,
): void {
  const a = clamp01(alpha);
  if (a <= 0.008) return;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(tx) || !Number.isFinite(ty)) return;
  const tl = Math.hypot(tx, ty);
  if (tl < 1e-4) return;
  const ux = tx / tl;
  const uy = ty / tl;
  const nx = -uy;
  const ny = ux;
  const sgn = side >= 0 ? 1 : -1;
  const sdF = ((((sd | 0) >>> 0) % 991) + 3) * 0.613;
  const breathe = 1 + 0.04 * Math.sin(tMs * 0.0048 + sdF * 3.1);
  const size = clampN(sizeIn * breathe, 3, 34);
  const body = pal.body;
  const light = pal.light;
  const deep = pal.deep;
  const pale = pal.pale;

  /* Halo húmedo. */
  const hr = size * 3.4;
  const halo = radGrad(ctx, x, y, 0, x, y, hr, [
    [0, rgba(mixRgb(body, light, 0.22), a * 0.3)],
    [0.42, rgba(body, a * 0.13)],
    [1, rgba(body, 0)],
  ]);
  if (halo) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = halo;
    ctx.fillRect(x - hr, y - hr, hr * 2, hr * 2);
  }

  /* Mancha irregular de la punta (más ancha delante, contorno orgánico suave). */
  const np = 12;
  const poly: RevealPaintPoint[] = [];
  for (let k = 0; k < np; k++) {
    const th = (k / np) * TAU;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const nz = vn2(c * 1.5 + sdF * 0.7, s * 1.5 + sdF * 0.4) - 0.5;
    const nz2 = vn1(k * 0.9 + sdF * 1.3) - 0.5;
    const fwd = 1.3 + 0.26 * Math.max(0, c) - 0.24 * Math.max(0, -c);
    const lx = c * size * fwd * (1 + 0.42 * nz);
    const ly = s * size * (0.88 + 0.38 * nz + 0.24 * nz2);
    poly.push({ x: x + ux * lx + nx * ly, y: y + uy * lx + ny * ly });
  }
  const hlX = x + nx * sgn * size * 0.44 - ux * size * 0.05;
  const hlY = y + ny * sgn * size * 0.44 - uy * size * 0.05;
  const bg = radGrad(ctx, hlX, hlY, 0, x - nx * sgn * size * 0.36, y - ny * sgn * size * 0.36, size * 2.05, [
    [0, rgba(mixRgb(body, light, 0.78), a * 0.97)],
    [0.24, rgba(mixRgb(body, light, 0.28), a * 0.95)],
    [0.5, rgba(body, a * 0.96)],
    [0.8, rgba(mixRgb(body, deep, 0.46), a * 0.96)],
    [1, rgba(mixRgb(body, deep, 0.78), a * 0.97)],
  ]);
  if (traceSmoothPoly(ctx, poly)) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg ?? rgba(body, a * 0.9);
    ctx.fill();
    /* Borde húmedo oscuro. */
    ctx.strokeStyle = rgba(deep, 1);
    ctx.globalAlpha = clamp01(a * 0.6);
    ctx.lineWidth = clampN(size * 0.14, 1, 2.8);
    ctx.stroke();
  }
  /* Brillo interior + puntito especular. */
  const shA = a * (0.52 + 0.22 * Math.sin(tMs * 0.0063 + sdF * 2.3));
  if (shA > 0.02) {
    ctx.beginPath();
    ctx.ellipse(hlX, hlY, size * 0.32, size * 0.13, Math.atan2(uy, ux), 0, TAU);
    ctx.globalAlpha = clamp01(shA);
    ctx.fillStyle = rgba(pale, 1);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + nx * sgn * size * 0.54 + ux * size * 0.44, y + ny * sgn * size * 0.54 + uy * size * 0.44, clampN(size * 0.1, 0.8, 3), 0, TAU);
    ctx.globalAlpha = clamp01(shA * 0.9);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  /* Cerdas que salen de la punta. */
  const nM = Math.max(0, Math.min(5, Math.round(marks)));
  if (nM > 0) {
    ctx.lineCap = "round";
    for (let m = 0; m < nM; m++) {
      const r1 = h3(sd ^ 0x1b, m, 3);
      const r2 = h3(sd ^ 0x1b, m, 7);
      const r3 = h3(sd ^ 0x1b, m, 11);
      const r4 = h3(sd ^ 0x1b, m, 13);
      const lat = (m - (nM - 1) * 0.5) * 0.58 + (r1 - 0.5) * 0.24;
      const cl = Math.cos(lat);
      const sl = Math.sin(lat);
      const dx = ux * cl - uy * sl;
      const dy = uy * cl + ux * sl;
      const pxn = -dy;
      const pyn = dx;
      const rim = size * (0.72 + 0.2 * r2);
      const sx0 = x + dx * rim * 0.86;
      const sy0 = y + dy * rim * 0.86;
      const ln = size * (0.85 + 0.75 * r3) * (m === ((nM - 1) >> 1) ? 1.22 : 0.84);
      const cx0 = sx0 + dx * ln * 0.55 + pxn * (r4 - 0.5) * size * 0.6;
      const cy0 = sy0 + dy * ln * 0.55 + pyn * (r4 - 0.5) * size * 0.6;
      const ex0 = sx0 + dx * ln + pxn * (r2 - 0.5) * size * 1.1;
      const ey0 = sy0 + dy * ln + pyn * (r2 - 0.5) * size * 1.1;
      const isL = (m & 1) === 0;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.quadraticCurveTo(cx0, cy0, ex0, ey0);
      ctx.strokeStyle = rgba(isL ? mixRgb(light, pale, 0.4) : mixRgb(deep, body, 0.25), 1);
      ctx.globalAlpha = clamp01(a * (isL ? 0.6 + 0.22 * r1 : 0.5 + 0.22 * r4));
      ctx.lineWidth = clampN(size * (0.1 + 0.07 * r4), 0.8, 2.6);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  /* Gotas / salpicaduras alrededor de la punta. */
  const nD = Math.max(0, Math.min(6, Math.round(droplets)));
  for (let i = 0; i < nD; i++) {
    const r1 = h3(sd ^ 0x5d, i, 3);
    const r2 = h3(sd ^ 0x5d, i, 7);
    const r3 = h3(sd ^ 0x5d, i, 11);
    const r4 = h3(sd ^ 0x5d, i, 13);
    const phi = (r1 * 2 - 1) * 1.3;
    const cl = Math.cos(phi);
    const sl = Math.sin(phi);
    const dx = ux * cl - uy * sl;
    const dy = uy * cl + ux * sl;
    const bob = Math.sin(tMs * 0.0027 + i * 2.1 + r3 * 6.3) * 1.5 - (i % 2 ? 1.1 : 0);
    const drift = 1 + 0.16 * Math.sin(tMs * 0.0016 + i * 1.3 + r2 * 4);
    const dist = size * (1.95 + 2.7 * r2) * drift;
    const px = x + dx * dist;
    const py = y + dy * dist + bob;
    const rr = clampN(size * (0.17 + 0.2 * r3), 1.3, 4.6);
    ctx.beginPath();
    ctx.arc(px, py, rr, 0, TAU);
    ctx.fillStyle = rgba(i % 3 === 1 ? mixRgb(deep, body, 0.45) : mixRgb(body, light, 0.1 * r4), 1);
    ctx.globalAlpha = clamp01(a * (0.7 + 0.28 * r4));
    ctx.fill();
    if (rr > 1.8) {
      ctx.beginPath();
      ctx.arc(px - rr * 0.32, py - rr * 0.32, rr * 0.36, 0, TAU);
      ctx.fillStyle = rgba(pale, 1);
      ctx.globalAlpha = clamp01(a * 0.72);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Anillo de pigmento (pulso de asentado)                              */
/* ------------------------------------------------------------------ */
function paintRingPulse(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, rx: number, ry: number,
  alpha: number, color: Rgb, seedN: number, tMs: number, arcs: number,
): void {
  if (alpha <= 0.006 || rx < 2 || ry < 2) return;
  const a = clamp01(alpha);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const g = radGrad(ctx, 0, 0, 0, 0, 0, 1.24, [
    [0, rgba(color, 0)],
    [0.62, rgba(color, 0)],
    [0.8, rgba(color, 0.85)],
    [0.93, rgba(color, 0.36)],
    [1, rgba(color, 0)],
  ]);
  if (g) {
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(-1.25, -1.25, 2.5, 2.5);
  }
  ctx.restore();
  const nA = Math.max(0, Math.min(10, Math.round(arcs)));
  if (nA > 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = "round";
    const base = (hashStr(`ring:${seedN | 0}`) ^ 0x2f5a) | 0;
    for (let i = 0; i < nA; i++) {
      const r1 = h3(base, i, 3);
      const r2 = h3(base, i, 7);
      const r3 = h3(base, i, 11);
      const a0 = (i / nA) * TAU + (r1 - 0.5) * 0.5 + tMs * 0.00022 * (0.4 + r2);
      const span = 0.2 + 0.34 * r2;
      const wob = 1 + (vn1(i * 1.7 + seedN * 0.13 + tMs * 0.0012) - 0.5) * 0.08;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.97 * wob, ry * 0.97 * wob, 0, a0, a0 + span);
      ctx.strokeStyle = rgba(mixRgb(color, [255, 246, 228], 0.3 * r3), 1);
      ctx.globalAlpha = clamp01(a * (0.4 + 0.4 * r3));
      ctx.lineWidth = clampN(1.4 + 2.2 * r1, 0.8, 4);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Frente: cinta de pintura fresca a lo largo de la arista + punta     */
/* ------------------------------------------------------------------ */
function edgeSideFor(g: PathGeom, s0: number, s1: number, sd: number): number {
  const a = pointAtDist(g, s0);
  const b = pointAtDist(g, s1);
  const tx = a.tx + b.tx;
  if (Math.abs(tx) > 0.35) return tx > 0 ? 1 : -1;
  return (sd & 1) === 0 ? 1 : -1;
}

function paintFront(
  ctx: CanvasRenderingContext2D,
  g: PathGeom,
  front: number,
  sd: number,
  tMs: number,
  pal: PaintPalette,
  zoomS: number,
  alpha: number,
  w: number,
  h: number,
): void {
  const total = g.total;
  if (total <= 1 || alpha <= 0.008 || front <= 0.002) return;
  const s1 = clampN(front * total, 0, total);
  const trailFrac = clampN(210 / total, 0.32, 0.8);
  const s0 = Math.max(0, s1 - trailFrac * total);
  const hwBase = clampN(11.5 * zoomS, 7, 18);
  const bb = segBounds(g, s0, s1);
  if (!boundsHit(bb, w, h, 100 + hwBase * 3)) return;
  const segLen = s1 - s0;
  const side = edgeSideFor(g, s0, s1, sd);
  ctx.save();
  if (segLen > 5) {
    const n = clampN(Math.ceil(segLen / 20), 5, 14);
    const s = sampleGeom(g, s0, s1, n);
    paintWetStroke(ctx, s, {
      cBody: pal.body, cDeep: pal.deep, cLight: pal.light, cPale: pal.pale, cWash: pal.wash,
      seed: sd ^ 0x1f3d5b, tMs, base: hwBase,
      shape: (u) => (0.5 + 0.5 * smoothstep(0, 0.28, u)) * (0.9 + 0.2 * smoothstep(0.72, 1, u)),
      alpha,
      streaks: 6,
      wash: 0.85, edge: 1, edgeSide: side, sheen: 0.8,
      dryTail: 1, capHead: 0.24, capTail: 0.14, pressNoise: 0.42,
    });
    /* Brillos especulares sobre la pintura fresca (dos destellos que laten). */
    for (let k = 0; k < 2; k++) {
      const hk = h3(sd ^ 0x77, k, 5);
      const d = Math.max(s0, s1 - segLen * (0.14 + 0.2 * k));
      const p = pointAtDist(g, d);
      const u = segLen > 0 ? clamp01((d - s0) / segLen) : 0;
      const hw = hwBase * (0.5 + 0.5 * smoothstep(0, 0.28, u)) * (0.9 + 0.2 * smoothstep(0.72, 1, u));
      const lat = -side * hw * (0.3 + 0.25 * hk);
      const gx = p.x - p.ty * lat;
      const gy = p.y + p.tx * lat;
      const al = alpha * (0.32 + 0.24 * Math.sin(tMs * 0.0062 + k * 2.1 + (sd & 7)));
      if (al > 0.02) {
        ctx.beginPath();
        ctx.ellipse(gx, gy, 4.8 * zoomS * (0.8 + 0.5 * hk), 1.25 * zoomS, Math.atan2(p.ty, p.tx), 0, TAU);
        ctx.fillStyle = rgba(pal.pale, 1);
        ctx.globalAlpha = clamp01(al);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  /* Punta del pincel mojada (mancha + cerdas + gotas). */
  const dabA = alpha * smoothstep(0.002, 0.035, front);
  if (dabA > 0.008) {
    const hp = pointAtDist(g, s1);
    paintHeadDab(ctx, hp.x, hp.y, hp.tx, hp.ty, hwBase * 1.08, sd ^ 0x3c1f, tMs, pal, dabA, 4, -side, 3);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Asentado (nodo no raíz): brocha ancha sobre la caja + goteos        */
/* ------------------------------------------------------------------ */
function paintSettleNode(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, rx: number, ry: number,
  env: number, grow: number,
  sd: number, tMs: number, pal: PaintPalette, w: number, h: number,
): void {
  if (env <= 0.004) return;
  const pad = 96 + (rx + ry) * 0.6;
  if (!boundsHit({ x0: cx - rx, y0: cy - ry, x1: cx + rx, y1: cy + ry }, w, h, pad)) return;
  ctx.save();

  /* 1) Pulso de anillo de pigmento alrededor de la caja. */
  paintRingPulse(
    ctx, cx, cy,
    (rx + 24) * lerpN(0.72, 1.16, grow),
    (ry + 24) * lerpN(0.72, 1.16, grow),
    env * 0.46, pal.body, sd ^ 0x51, tMs, 4,
  );

  /* 2) Barridos anchos de brocha que cruzan la caja (sentidos alternos). */
  const NS = 4;
  const light2 = mixRgb(pal.body2, [255, 246, 232], 0.5);
  for (let i = 0; i < NS; i++) {
    const kI = i / (NS - 1);
    const gs = clamp01((grow - 0.28 * kI) / (1 - 0.28 * kI));
    if (gs < 0.03) continue;
    const rA = h3(sd ^ 0x2d, i, 3);
    const rB = h3(sd ^ 0x2d, i, 7);
    const rC = h3(sd ^ 0x2d, i, 11);
    const rD = h3(sd ^ 0x2d, i, 13);
    const rE = h3(sd ^ 0x2d, i, 17);
    const dir = (i & 1) === 0 ? 1 : -1;
    const yi = ((i + 0.5) / NS - 0.5) * 2 * ry * 0.72 + (rA - 0.5) * ry * 0.18;
    const ang = (dir > 0 ? -0.2 : Math.PI + 0.24) + (rB - 0.5) * 0.3;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const jx = (rC - 0.5) * rx * 0.22;
    const Lh = rx * 1.1 + 12 + (rD - 0.5) * 10;
    const x0 = cx + jx - dx * Lh;
    const y0 = cy + yi - dy * Lh;
    const x1 = cx + jx + dx * Lh;
    const y1 = cy + yi + dy * Lh;
    const bend = (rE - 0.5) * ry * 0.7;
    const qx = (x0 + x1) * 0.5 - dy * bend;
    const qy = (y0 + y1) * 0.5 + dx * bend;
    const s = sampleQuad(x0, y0, qx, qy, x1, y1, gs, 5);
    if (s.length < 2) continue;
    const hwB = clampN(ry * (0.42 + 0.24 * rA) + 4, 6, 48);
    const useB = (i & 1) === 1;
    const cBody = useB ? mixRgb(pal.body2, pal.body, 0.25) : pal.body;
    const cDeep = useB ? mixRgb(pal.deep2, pal.deep, 0.25) : pal.deep;
    const cLight = useB ? mixRgb(light2, pal.light, 0.3) : pal.light;
    const edgeSide = dx > 0 ? 1 : -1;
    paintWetStroke(ctx, s, {
      cBody, cDeep, cLight, cPale: pal.pale, cWash: mixRgb(pal.wash, cBody, 0.4),
      seed: sd ^ (0x1001 * (i + 3)), tMs, base: hwB,
      shape: (u) => 0.82 + 0.26 * smoothstep(0.4, 1, u),
      alpha: env * (0.94 + 0.06 * rC),
      streaks: 2,
      wash: 0, edge: 1, edgeSide, sheen: 0.6,
      dryTail: 0.46, capHead: 0.74, capTail: 0.62, pressNoise: 0.42,
    });
    /* Destello húmedo cerca de la cabeza del barrido. */
    if (i === 1 || i === 3) {
      const hp = s[s.length - 1];
      const hl = -edgeSide;
      const gx = hp.x - hp.tx * hwB * 0.55 + -hp.ty * hl * hwB * 0.3;
      const gy = hp.y - hp.ty * hwB * 0.55 + hp.tx * hl * hwB * 0.3;
      const al = env * (0.34 + 0.2 * Math.sin(tMs * 0.006 + i * 2.3));
      if (al > 0.02) {
        ctx.beginPath();
        ctx.ellipse(gx, gy, clampN(hwB * 0.36, 3, 14), clampN(hwB * 0.1, 1, 4), Math.atan2(hp.ty, hp.tx) + (dir > 0 ? 0 : Math.PI), 0, TAU);
        ctx.fillStyle = rgba(pal.pale, 1);
        ctx.globalAlpha = clamp01(al);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;

  /* 3) Goteos breves bajo el borde inferior (caen/tiemblan con timeMs). */
  const nD = 4;
  const sdD = sd ^ 0x4d;
  for (let i = 0; i < nD; i++) {
    const r1 = h3(sdD, i, 3);
    const r2 = h3(sdD, i, 7);
    const r3 = h3(sdD, i, 11);
    const r4 = h3(sdD, i, 13);
    const gx = cx + ((i + 0.5) / nD - 0.5) * 2 * rx * 0.66 + (r1 - 0.5) * 12;
    const gyTop = cy + ry * 0.82 + (r2 - 0.5) * 5;
    const sway = Math.sin(tMs * 0.0026 + i * 1.7 + r3 * 5);
    const len = (10 + 26 * r3) * grow * (0.78 + 0.22 * sway);
    const wd = clampN(2.1 + 2.3 * r4, 1.6, 5);
    if (len < 2) continue;
    const bx = gx + sway * 1.4;
    const by = gyTop + len + wd * 0.3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gx, gyTop);
    ctx.lineTo(bx, gyTop + len);
    ctx.strokeStyle = rgba(mixRgb(pal.deep, pal.body, 0.4), 1);
    ctx.globalAlpha = clamp01(env * 0.86);
    ctx.lineWidth = wd;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx, by, wd * 1.22, 0, TAU);
    ctx.fillStyle = rgba(mixRgb(pal.body, pal.deep, 0.22), 1);
    ctx.globalAlpha = clamp01(env * (0.82 + 0.16 * r2));
    ctx.fill();
    if (r1 > 0.3) {
      ctx.beginPath();
      ctx.arc(bx - wd * 0.38, by - wd * 0.38, wd * 0.4, 0, TAU);
      ctx.fillStyle = rgba(pal.pale, 1);
      ctx.globalAlpha = clamp01(env * 0.6);
      ctx.fill();
    }
  }

  /* 4) Salpicaduras alrededor de la caja. */
  const nSp = 6;
  for (let i = 0; i < nSp; i++) {
    const r1 = h3(sdD, i, 31);
    const r2 = h3(sdD, i, 37);
    const r3 = h3(sdD, i, 41);
    const r4 = h3(sdD, i, 43);
    const th = (i / nSp) * TAU + r1 * 0.8;
    const d = 1.02 + 0.38 * r2;
    const bob = Math.sin(tMs * 0.003 + i * 1.9 + r3 * 5) * 1.6;
    const px = cx + Math.cos(th) * rx * d * lerpN(0.74, 1, grow);
    const py = cy + Math.sin(th) * ry * d * lerpN(0.74, 1, grow) + bob;
    const rr = clampN(1.2 + 3 * r3 * r3, 1, 4.2);
    ctx.beginPath();
    ctx.arc(px, py, rr, 0, TAU);
    ctx.fillStyle = rgba(i % 3 === 0 ? mixRgb(pal.deep, pal.body, 0.35) : pal.body, 1);
    ctx.globalAlpha = clamp01(env * (0.55 + 0.35 * r4));
    ctx.fill();
    if (rr > 2.2) {
      ctx.beginPath();
      ctx.arc(px - rr * 0.32, py - rr * 0.32, rr * 0.36, 0, TAU);
      ctx.fillStyle = rgba(pal.pale, 1);
      ctx.globalAlpha = clamp01(env * 0.6);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Asentado (raíz): espiral + arcos de pincel sobre la caja raíz       */
/* ------------------------------------------------------------------ */
function paintRootBloom(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, rx: number, ry: number,
  env: number, grow: number,
  sd: number, tMs: number, pal: PaintPalette, zoomS: number, w: number, h: number,
): void {
  if (env <= 0.004) return;
  const Rm = Math.min(rx, ry);
  const Rq = Math.max(rx, ry);
  const pad = 96 + Rq * 0.9;
  if (!boundsHit({ x0: cx - Rq, y0: cy - Rq, x1: cx + Rq, y1: cy + Rq }, w, h, pad)) return;
  ctx.save();

  /* 1) Pulso de anillo. */
  paintRingPulse(
    ctx, cx, cy,
    (Rq + 24) * lerpN(0.66, 1.16, grow),
    (Rm + 24) * lerpN(0.66, 1.16, grow),
    env * 0.46, pal.body, sd ^ 0x63, tMs, 4,
  );

  /* 2) Arcos de pincel que rodean la caja (crecen con settle). */
  const light2 = mixRgb(pal.body2, [255, 246, 232], 0.5);
  const arcs: ReadonlyArray<{ r: number; a0: number; span: number; hw: number; sec: boolean; lag: number }> = [
    { r: 0.62, a0: 1.75, span: -2.5, hw: 10.5, sec: true, lag: 0.2 },
    { r: 0.95, a0: -0.55, span: 2.45, hw: 9.2, sec: false, lag: 0.34 },
  ];
  for (let j = 0; j < arcs.length; j++) {
    const A = arcs[j];
    const gs = clamp01((grow - A.lag) / (1 - A.lag));
    if (gs < 0.03) continue;
    const ax = rx * A.r + 10;
    const ay = ry * A.r + 10;
    const s = sampleArc(cx, cy, ax, ay, A.a0, A.a0 + A.span * gs, 6);
    if (s.length < 2) continue;
    const cBody = A.sec ? mixRgb(pal.body2, pal.body, 0.25) : pal.body;
    const cDeep = A.sec ? mixRgb(pal.deep2, pal.deep, 0.25) : pal.deep;
    const cLight = A.sec ? mixRgb(light2, pal.light, 0.3) : pal.light;
    paintWetStroke(ctx, s, {
      cBody, cDeep, cLight, cPale: pal.pale, cWash: mixRgb(pal.wash, cBody, 0.4),
      seed: sd ^ (0x2201 + j * 0x133), tMs,
      base: clampN(A.hw * zoomS * (0.9 + 0.2 * Math.min(1, Rm / 56)), 5, 20),
      shape: (u) => 0.78 + 0.26 * smoothstep(0.4, 1, u),
      alpha: env * 0.94,
      streaks: 2, wash: 0, edge: 1, edgeSide: A.span > 0 ? 1 : -1, sheen: 0.65,
      dryTail: 0.46, capHead: 0.7, capTail: 0.55, pressNoise: 0.4,
    });
  }

  /* 3) Espiral principal: crece desde el centro hacia fuera. */
  const spGrow = clamp01((grow - 0.04) / 0.96);
  const s = spiralSamples(cx, cy, 10 + Rm * 0.1, Rq * 0.58 + Rm * 0.44 + 14, 1.7, spGrow, -1.85 + (sd & 7) * 0.11, 13, sd);
  if (s.length >= 2) {
    const hwS = clampN((10.4 + Rm * 0.03) * zoomS, 6, 18);
    const es = (sd & 2) !== 0 ? 1 : -1;
    paintWetStroke(ctx, s, {
      cBody: pal.body, cDeep: pal.deep, cLight: pal.light, cPale: pal.pale, cWash: pal.wash,
      seed: sd ^ 0x7a1, tMs, base: hwS,
      shape: (u) => (0.62 + 0.38 * smoothstep(0, 0.3, u)) * (0.9 + 0.18 * smoothstep(0.75, 1, u)),
      alpha: env * 0.95,
      streaks: 2, wash: 0.8, edge: 1, edgeSide: es, sheen: 0.75,
      dryTail: 0.6, capHead: 0.3, capTail: 0.3, pressNoise: 0.4,
    });
    const hp = s[s.length - 1];
    paintHeadDab(ctx, hp.x, hp.y, hp.tx, hp.ty, hwS * 1.08, sd ^ 0x3d, tMs, pal, env * 0.95, 3, -es, 2);
  }

  /* 4) Salpicaduras radiales alrededor de la caja. */
  for (let i = 0; i < 5; i++) {
    const r1 = h3(sd ^ 0x6b, i, 3);
    const r2 = h3(sd ^ 0x6b, i, 7);
    const r3 = h3(sd ^ 0x6b, i, 11);
    const r4 = h3(sd ^ 0x6b, i, 13);
    const th = (i / 5) * TAU + r1 * 0.9;
    const rad = (Rq + 16) * (0.82 + 0.34 * r2) * lerpN(0.74, 1, grow);
    const bob = Math.sin(tMs * 0.003 + i * 1.9 + r3 * 5) * 1.8;
    const px = cx + Math.cos(th) * rad;
    const py = cy + Math.sin(th) * rad * 0.94 + bob;
    const rr = clampN(1.2 + 3.2 * r3 * r3, 1, 4.4);
    ctx.beginPath();
    ctx.arc(px, py, rr, 0, TAU);
    ctx.fillStyle = rgba(i % 2 === 0 ? pal.body : mixRgb(pal.body, pal.light, 0.2), 1);
    ctx.globalAlpha = clamp01(env * (0.55 + 0.35 * r4));
    ctx.fill();
    if (rr > 2.2) {
      ctx.beginPath();
      ctx.arc(px - rr * 0.32, py - rr * 0.32, rr * 0.36, 0, TAU);
      ctx.fillStyle = rgba(pal.pale, 1);
      ctx.globalAlpha = clamp01(env * 0.6);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Núcleo y API pública                                                */
/* ------------------------------------------------------------------ */
function ctxUsable(ctx: CanvasRenderingContext2D): boolean {
  try {
    if (!ctx || typeof ctx !== "object") return false;
    return (
      typeof ctx.beginPath === "function" &&
      typeof ctx.moveTo === "function" &&
      typeof ctx.lineTo === "function" &&
      typeof ctx.quadraticCurveTo === "function" &&
      typeof ctx.arc === "function" &&
      typeof ctx.ellipse === "function" &&
      typeof ctx.fill === "function" &&
      typeof ctx.stroke === "function" &&
      typeof ctx.fillRect === "function" &&
      typeof ctx.save === "function" &&
      typeof ctx.restore === "function" &&
      typeof ctx.createLinearGradient === "function" &&
      typeof ctx.createRadialGradient === "function"
    );
  } catch {
    return false;
  }
}

/** Envolvente del asentado: nace suave y se apaga hasta 0 en settle = 1. */
function settleEnvelope(settle: number): number {
  if (settle <= 0.002 || settle >= 1) return 0;
  return Math.pow(1 - settle, 1.05) * smoothstep(0, 0.06, settle);
}

function paintCore(ctx: CanvasRenderingContext2D, input: RevealPaintInput, w: number, h: number): void {
  const camIn = input.camera as { x?: unknown; y?: unknown; zoom?: unknown } | null | undefined;
  const cam: Cam = {
    x: clampN(finOr(camIn?.x, 0), -1e7, 1e7),
    y: clampN(finOr(camIn?.y, 0), -1e7, 1e7),
    zoom: clampN(finOr(camIn?.zoom, 1), 0.02, 16),
  };
  const zoom = cam.zoom;
  const zoomS = clampN(zoom, 0.55, 1.5);
  const front = clamp01(finOr(input.front, 0));
  const settle = clamp01(finOr(input.settle, 0));
  const tMs = clampN(finOr(input.timeMs, 0), -1e12, 1e12);
  const seed = Math.floor(clampN(finOr(input.seed, 1), -2147483648, 2147483647));
  const theme = input.theme && typeof input.theme === "object" ? input.theme : ({ accent: "#d66c42" } as RevealPaintTheme);
  const acc = parseColor(theme.accent, [214, 108, 66]);
  const acc2 = parseColorOpt(theme.accent2) ?? mixRgb(acc, [86, 178, 220], 0.52);
  const pal = makePalette(acc, acc2, parseColorOpt(theme.textMain));

  /* Escena saneada: sin activo válido no se pinta nada (escena limpia). */
  const cnodes = cleanNodes(input.nodes);
  const byId = new Map<string, CleanNode>();
  for (let i = 0; i < cnodes.length; i++) byId.set(cnodes[i].id, cnodes[i]);
  const activeId = typeof input.activeId === "string" && input.activeId ? input.activeId : null;
  const active = activeId ? byId.get(activeId) ?? null : null;
  if (!active) return;

  const isRootActive = active.root === true || !active.parentId;

  /* Fases: el frente solo existe en nodos con arista y se apaga al asentar. */
  const trailA = !isRootActive && front > 0.002 ? 1 - smoothstep(0, 0.3, settle) : 0;
  const sEnv = settleEnvelope(settle);
  if (trailA <= 0.01 && sEnv <= 0.004) return;

  const hasNode = (id: string | null | undefined): id is string => !!id && byId.has(id);
  const originId: string | null = hasNode(input.originId) ? input.originId : hasNode(active.parentId) ? active.parentId : null;
  const sd = nodeSeedI(active.id, seed);
  const cS = screenOf(cam, w, h, { x: active.boxX + active.boxW * 0.5, y: active.boxY + active.boxH * 0.5 });
  const rxS = Math.max(6, active.boxW * 0.5 * zoom);
  const ryS = Math.max(6, active.boxH * 0.5 * zoom);

  /* 1) Frente mojado a lo largo de la arista activa (nodos no raíz). */
  if (trailA > 0.01) {
    const activeGeom = resolveActivePath(active, originId, byId);
    if (activeGeom) {
      const sp: RevealPaintPoint[] = [];
      for (let i = 0; i < activeGeom.pts.length; i++) sp.push(screenOf(cam, w, h, activeGeom.pts[i]));
      paintFront(ctx, geomOf(sp), front, sd, tMs, pal, zoomS, trailA, w, h);
    }
  }
  /* 2) Asentado: florece la caja del activo (brocha o espiral en la raíz). */
  if (sEnv > 0.004) {
    const grow = easeOutQuad(clamp01(settle / 0.88));
    if (isRootActive) paintRootBloom(ctx, cS.x, cS.y, rxS, ryS, sEnv, grow, sd, tMs, pal, zoomS, w, h);
    else paintSettleNode(ctx, cS.x, cS.y, rxS, ryS, sEnv, grow, sd, tMs, pal, w, h);
  }
}

/** Pinta las pinceladas húmedas del revelado «Pintura» encima de la escena (espacio pantalla; ctx con transform base dpr). */
export function paintRevealPaint(ctx: CanvasRenderingContext2D, input: RevealPaintInput): void {
  try {
    if (!ctx || !input || !Array.isArray(input.nodes)) return;
    if (typeof document === "undefined") return;
    if (!ctxUsable(ctx)) return;
    const w = finOr(input.width, 0);
    const h = finOr(input.height, 0);
    if (!(w > 0) || !(h > 0)) return;
    paintCore(ctx, input, w, h);
  } catch {
    // el arte de revelado nunca rompe el dibujo
  }
}
