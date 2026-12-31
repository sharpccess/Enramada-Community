/**
 * Tropikal Enramada — CRECIMIENTO ORGÁNICO (A10).
 *
 * Módulo PURO y determinista (sin DOM, sin importar `model.ts` para evitar
 * ciclos). Reúne:
 *   - contrato `growth?: EnramadaGrowth` con forma canónica
 *     `{ taper?: true; tendrils?: "light" | "full"; leaves?: true }`
 *     (defaults: taper:false · tendrils:"none" · leaves:false),
 *     limpieza tolerante (`cleanEnramadaGrowth`), igualdad
 *     (`sameEnramadaGrowth`), resolución (`growthOf`) y actividad
 *     (`growthActive`);
 *   - matemática del taper de nexo compartida con el póster y todos los
 *     estilos de dibujo (`growthTaperScale`, `growthLevelWidthMul`,
 *     `growthWidthMul`, `growthWidthAt`), con la MISMA easing de raíz A8
 *     `k = (exp(-3.6u)-exp(-3.6))/(1-exp(-3.6))` (u=0 padre, u=1 hijo),
 *     piso de punta 30 % y mínimo físico ~1.1 px;
 *   - zarcillos decorativos (`growthTendrilsForEdge`): brotes cortos sin
 *     nodo, deterministas por semilla + id del nexo, con recorte/descarte si
 *     invaden un obstáculo (caja de nodo/tablero/SmartArt/rótulo/panel) con
 *     margen de seguridad;
 *   - hojas terminales (`growthLeavesForNodes` / `growthLeafForNode`): sólo
 *     en nodos sin hijos (nunca la raíz), en el borde libre opuesto al padre;
 *   - reserva conservadora para el layout/healing (`growthLayoutReserve`).
 *
 * Estilos de nexo y alcance del taper (aplicado en render/branchStyles):
 *   - COMPLETO (piso 0.30): trunk, vine, bark, liana, neon, energy, bolt,
 *     ribbon, chain, estela, tentacle, coral, nerve, spine, articulado,
 *     snake, transformer.
 *   - ATENUADO (piso 0.55): crystal, cable.
 *   - EXCLUIDO del taper por su cuerpo discreto (carril de bolitas / pistas
 *     ya moduladas por tramo): pellets. No falla en silencio: su carril,
 *     radios de bolitas y comecocos escalan por nivel en `pelletsLinkArt.ts`
 *     y el resto del arte conserva su forma.
 */
import { organicLinkTextScale } from "./linkText";

/* ------------------------------------------------------------------ */
/* Contrato de datos                                                   */
/* ------------------------------------------------------------------ */

export type EnramadaGrowthTendrils = "none" | "light" | "full";

/** Campo opcional a nivel de documento/mapa (forma canónica: sólo claves activas). */
export interface EnramadaGrowth {
  taper?: true;
  tendrils?: "light" | "full";
  leaves?: true;
}

/** Forma resuelta con defaults siempre presentes. */
export interface ResolvedEnramadaGrowth {
  taper: boolean;
  tendrils: EnramadaGrowthTendrils;
  leaves: boolean;
}

export const ENRAMADA_GROWTH_DEFAULTS: Readonly<ResolvedEnramadaGrowth> = Object.freeze({
  taper: false,
  tendrils: "none",
  leaves: false,
});

const GROWTH_TRUTHY = new Set(["true", "1", "on", "yes", "si", "sí"]);
const GROWTH_LIGHT_ALIASES = new Set(["light", "ligero", "leve", "suave"]);
const GROWTH_FULL_ALIASES = new Set(["full", "completo", "fuerte"]);

function growthFlag(v: unknown): boolean {
  if (v === true || v === 1) return true;
  if (typeof v === "string") return GROWTH_TRUTHY.has(v.trim().toLowerCase());
  return false;
}

/** Limpieza tolerante: ignora valores raros y guarda sólo claves activas.
 *  Devuelve `undefined` si todo está inactivo / null / false / basura. */
export function cleanEnramadaGrowth(raw: unknown): EnramadaGrowth | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const out: EnramadaGrowth = {};
  if (growthFlag(r.taper)) out.taper = true;
  if (typeof r.tendrils === "string") {
    const t = r.tendrils.trim().toLowerCase();
    if (GROWTH_LIGHT_ALIASES.has(t)) out.tendrils = "light";
    else if (GROWTH_FULL_ALIASES.has(t)) out.tendrils = "full";
  }
  if (growthFlag(r.leaves)) out.leaves = true;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Resolución con defaults: siempre `{ taper, tendrils, leaves }`. */
export function growthOf(raw: unknown): ResolvedEnramadaGrowth {
  const clean = cleanEnramadaGrowth(raw);
  return {
    taper: clean?.taper === true,
    tendrils: clean?.tendrils === "full" ? "full" : clean?.tendrils === "light" ? "light" : "none",
    leaves: clean?.leaves === true,
  };
}

/** ¿Hay alguna clave de crecimiento activa? */
export function growthActive(raw: unknown): boolean {
  const g = growthOf(raw);
  return g.taper || g.tendrils !== "none" || g.leaves;
}

/** Igualdad de dos valores de `growth` (normaliza antes de comparar). */
export function sameEnramadaGrowth(a: unknown, b: unknown): boolean {
  const x = cleanEnramadaGrowth(a);
  const y = cleanEnramadaGrowth(b);
  if (!x && !y) return true;
  if (!x || !y) return false;
  return x.taper === y.taper && x.tendrils === y.tendrils && x.leaves === y.leaves;
}

/* ------------------------------------------------------------------ */
/* Taper del nexo (misma fórmula para render y póster)                 */
/* ------------------------------------------------------------------ */

/** Constante de la easing raíz A8 (idéntica a `organicLinkTextScale`). */
export const GROWTH_TAPER_EASING = 3.6;
/** Piso de punta por defecto: 30 % del grosor inicial. */
export const GROWTH_TAPER_FLOOR = 0.3;
/** Piso atenuado para cristal/cable: 55 % (se nota, sin afinar de más). */
export const GROWTH_TAPER_ATTENUATED_FLOOR = 0.55;
/** Grosor mínimo absoluto de la punta en px (~1.1 px). */
export const GROWTH_TAPER_MIN_PX = 1.1;
/** Multiplicador inicial por nivel del nodo hijo (1=tronco, 2=rama, 3=ramita, 4+=). */
export const GROWTH_LEVEL_WIDTH_MUL = [1.45, 1.0, 0.72, 0.56] as const;

export interface GrowthTaperSpec {
  /** Nivel del nodo hijo (1 = hijo de raíz). */
  level: number;
  /** Piso de la punta (default 0.30; 0.55 para cristal/cable). */
  floor?: number;
  /** Grosor mínimo absoluto en px (default 1.1). */
  minPx?: number;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const clampNum = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Curva raíz A8 normalizada k(u): 1 en el padre (u=0) → 0 en el hijo (u=1). */
export function growthTaperEase(u: number): number {
  const t = clamp01(Number.isFinite(u) ? u : 0);
  const k = (Math.exp(-GROWTH_TAPER_EASING * t) - Math.exp(-GROWTH_TAPER_EASING)) /
    (1 - Math.exp(-GROWTH_TAPER_EASING));
  return clamp01(k);
}

/** Escala de grosor a lo largo del nexo: 1 en u=0 → `floor` en u=1.
 *  Usa exactamente la misma easing que `organicLinkTextScale(u)` (A8). */
export function growthTaperScale(u: number, floor: number = GROWTH_TAPER_FLOOR): number {
  const fl = clampNum(Number.isFinite(floor) ? floor : GROWTH_TAPER_FLOOR, 0, 0.95);
  return fl + (1 - fl) * growthTaperEase(u);
}

/** Multiplicador de grosor inicial por profundidad del nodo hijo. */
export function growthLevelWidthMul(level: number): number {
  const lv = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  if (lv <= 1) return GROWTH_LEVEL_WIDTH_MUL[0];
  if (lv === 2) return GROWTH_LEVEL_WIDTH_MUL[1];
  if (lv === 3) return GROWTH_LEVEL_WIDTH_MUL[2];
  return GROWTH_LEVEL_WIDTH_MUL[3];
}

/** Multiplicador adimensional combinado: nivel × easing con piso. */
export function growthWidthMul(u: number, level: number, floor: number = GROWTH_TAPER_FLOOR): number {
  return growthLevelWidthMul(level) * growthTaperScale(u, floor);
}

/** Grosor (px) de un nexo con taper A10 en el punto u (0 padre → 1 hijo). */
export function growthWidthAt(
  baseWidth: number,
  u: number,
  level: number,
  opts: { floor?: number; minPx?: number } = {},
): number {
  const base = Number.isFinite(baseWidth) ? Math.max(0, baseWidth) : 0;
  const floor = typeof opts.floor === "number" && Number.isFinite(opts.floor) ? opts.floor : GROWTH_TAPER_FLOOR;
  const minPx = typeof opts.minPx === "number" && Number.isFinite(opts.minPx) ? Math.max(0, opts.minPx) : GROWTH_TAPER_MIN_PX;
  return Math.max(minPx, base * growthWidthMul(u, level, floor));
}

/** Atajo con `GrowthTaperSpec | null | undefined` (null → sin taper: baseWidth). */
export function growthTaperWidth(baseWidth: number, u: number, spec: GrowthTaperSpec | null | undefined): number {
  if (!spec) return Number.isFinite(baseWidth) ? Math.max(0, baseWidth) : 0;
  return growthWidthAt(baseWidth, u, spec.level, { floor: spec.floor, minPx: spec.minPx });
}

/** Factor multiplicativo (1 = sin cambio) para un spec; útil en trazos cónicos. */
export function growthTaperMul(u: number, spec: GrowthTaperSpec | null | undefined): number {
  if (!spec) return 1;
  return growthWidthMul(u, spec.level, spec.floor ?? GROWTH_TAPER_FLOOR);
}

/* ------------------------------------------------------------------ */
/* Hash determinista local (estilo FNV-1a, sin Math.random)            */
/* ------------------------------------------------------------------ */

function growthHash(seed: number, key: string): number {
  let h = (Math.floor(Number.isFinite(seed) ? seed : 0) ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/* ------------------------------------------------------------------ */
/* Geometría pura: polilínea, rectángulos y zarcillos                  */
/* ------------------------------------------------------------------ */

export interface GrowthPoint {
  x: number;
  y: number;
}

export interface GrowthRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const GROWTH_TENDRIL_MIN_LEN = 18;
export const GROWTH_TENDRIL_MAX_LEN = 40;
export const GROWTH_TENDRIL_SAFETY_MARGIN = 6;
/** Reserva conservadora del layout por lado de nodo según modo de zarcillos. */
export const GROWTH_TENDRIL_RESERVE_LIGHT = 14;
export const GROWTH_TENDRIL_RESERVE_FULL = 22;

/** Margen de holgura que el layout/healing debe reservar por nodo. */
export function growthLayoutReserve(raw: unknown): number {
  const g = growthOf(raw);
  if (g.tendrils === "full") return GROWTH_TENDRIL_RESERVE_FULL;
  if (g.tendrils === "light") return GROWTH_TENDRIL_RESERVE_LIGHT;
  return 0;
}

interface GrowthArc {
  arcs: number[];
  total: number;
}

function growthArc(pts: readonly GrowthPoint[]): GrowthArc {
  const arcs: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    const dx = (Number.isFinite(pts[i]?.x) ? pts[i].x : 0) - (Number.isFinite(pts[i - 1]?.x) ? pts[i - 1].x : 0);
    const dy = (Number.isFinite(pts[i]?.y) ? pts[i].y : 0) - (Number.isFinite(pts[i - 1]?.y) ? pts[i - 1].y : 0);
    arcs.push(arcs[i - 1] + Math.hypot(dx, dy));
  }
  return { arcs, total: arcs[arcs.length - 1] ?? 0 };
}

function growthPointAt(pts: readonly GrowthPoint[], arc: GrowthArc, d: number): { x: number; y: number; tx: number; ty: number } {
  const total = arc.total;
  const dd = clampNum(Number.isFinite(d) ? d : 0, 0, Math.max(total, 0));
  let i = 1;
  while (i < pts.length - 1 && arc.arcs[i] < dd) i++;
  const a = Math.max(0, i - 1);
  const b = Math.min(pts.length - 1, i);
  const span = arc.arcs[b] - arc.arcs[a];
  const f = span > 1e-9 ? clamp01((dd - arc.arcs[a]) / span) : 0;
  const x = pts[a].x + (pts[b].x - pts[a].x) * f;
  const y = pts[a].y + (pts[b].y - pts[a].y) * f;
  const pa = pts[Math.max(0, a - 0)];
  const pb = pts[Math.min(pts.length - 1, b)];
  let tx = pb.x - pa.x;
  let ty = pb.y - pa.y;
  const m = Math.hypot(tx, ty);
  if (m < 1e-9) {
    tx = 1;
    ty = 0;
  } else {
    tx /= m;
    ty /= m;
  }
  return { x, y, tx, ty };
}

function pointInRect(p: GrowthPoint, r: GrowthRect): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

/** Intersección segmento-AABB (Liang–Barsky). Devuelve el primer parámetro t ∈ [0,1] o null. */
function segmentHitsRect(a: GrowthPoint, b: GrowthPoint, r: GrowthRect): number | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-12) return q >= 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  if (!clip(-dx, a.x - r.x)) return null;
  if (!clip(dx, r.x + r.w - a.x)) return null;
  if (!clip(-dy, a.y - r.y)) return null;
  if (!clip(dy, r.y + r.h - a.y)) return null;
  if (t0 > t1) return null;
  return t0;
}

function expandRect(r: GrowthRect, margin: number): GrowthRect {
  return { x: r.x - margin, y: r.y - margin, w: r.w + margin * 2, h: r.h + margin * 2 };
}

function pointHitsRects(p: GrowthPoint, rects: readonly GrowthRect[]): boolean {
  for (const r of rects) if (pointInRect(p, r)) return true;
  return false;
}

function segmentHitsRects(a: GrowthPoint, b: GrowthPoint, rects: readonly GrowthRect[]): number | null {
  let best: number | null = null;
  for (const r of rects) {
    const t = segmentHitsRect(a, b, r);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

function polylineHitsRects(pts: readonly GrowthPoint[], rects: readonly GrowthRect[]): boolean {
  if (pts.length === 0) return false;
  if (pointHitsRects(pts[0], rects)) return true;
  for (let i = 1; i < pts.length; i++) {
    if (pointHitsRects(pts[i], rects)) return true;
    if (segmentHitsRects(pts[i - 1], pts[i], rects) !== null) return true;
  }
  return false;
}

export interface GrowthTendrilLeaf {
  x: number;
  y: number;
  angle: number;
  len: number;
  wid: number;
  side: 1 | -1;
  box: GrowthRect;
}

export interface GrowthTendril {
  /** Polilínea del tallo (del borde del nexo hacia fuera). */
  points: GrowthPoint[];
  /** Grosor base del tallo en px. */
  width: number;
  /** Posición de brote a lo largo del nexo (0 padre → 1 hijo). */
  u: number;
  side: 1 | -1;
  /** Longitud real conservada tras el recorte (px). */
  length: number;
  /** Hoja opcional en la punta (sólo si también está libre de obstáculos). */
  leaf: GrowthTendrilLeaf | null;
  /** Caja envolvente del zarcillo (tallo + hoja), en mundo. */
  box: GrowthRect;
}

export interface GrowthTendrilOptions {
  /** Polilínea real del nexo (padre→hijo). */
  pts: readonly GrowthPoint[];
  /** Semilla del mapa. */
  seed: number;
  /** Id del nodo hijo (identifica el nexo). */
  edgeId: string;
  /** Profundidad del nodo hijo (1 = hijo de raíz). */
  level: number;
  /** Modo de zarcillos (`light`: nivel 1 · `full`: niveles 1 y 2). */
  mode: EnramadaGrowthTendrils;
  /** Cajas obstáculo: nodos, paneles, rótulos, objetos, etc. */
  obstacles?: readonly GrowthRect[];
  /** Margen de seguridad extra alrededor de cada obstáculo (default 6 px). */
  margin?: number;
  minLen?: number;
  maxLen?: number;
  /** Grosor base del tallo (default 2.2 px). */
  width?: number;
}

function bboxOfPoints(pts: readonly GrowthPoint[]): GrowthRect {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function unionRect(a: GrowthRect, b: GrowthRect): GrowthRect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const x2 = Math.max(a.x + a.w, b.x + b.w);
  const y2 = Math.max(a.y + a.h, b.y + b.h);
  return { x, y, w: x2 - x, h: y2 - y };
}

/** Caja envolvente conservadora de una hoja orientada (para comprobar
 *  obstáculos): rectángulo local [0,len] × [-wid,wid] proyectado al mundo. */
function leafBoxAt(x: number, y: number, angle: number, len: number, wid: number): GrowthRect {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const pts: GrowthPoint[] = [];
  for (const lx of [0, len]) {
    for (const ly of [-wid, wid]) {
      pts.push({ x: x + ca * lx - sa * ly, y: y + sa * lx + ca * ly });
    }
  }
  return bboxOfPoints(pts);
}

/** Polilínea orgánica de un zarcillo (curva en espiral contenida y gancho final). */
function buildTendrilCurve(start: GrowthPoint, baseAng: number, side: 1 | -1, len: number, curl: number, phase: number, steps = 14): GrowthPoint[] {
  const pts: GrowthPoint[] = [{ x: start.x, y: start.y }];
  let x = start.x;
  let y = start.y;
  const ds = len / steps;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const a = baseAng + side * curl * Math.pow(t, 1.55) + 0.18 * Math.sin(t * Math.PI * 2 + phase);
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
    pts.push({ x, y });
  }
  return pts;
}

/**
 * Zarcillos decorativos deterministas de un nexo (A10).
 * Sólo brotan de ramas principales: nivel 1 en `light`; niveles 1 y 2 en
 * `full`. Cada candidato se recorta o descarta si su tallo (o su hoja)
 * toca/cruza cualquier obstáculo ampliado por `margin`; si no queda espacio
 * libre suficiente no se dibuja nada. Pura: misma entrada ⇒ misma salida.
 */
export function growthTendrilsForEdge(opts: GrowthTendrilOptions): GrowthTendril[] {
  if (!opts || !Array.isArray(opts.pts) || opts.pts.length < 2) return [];
  const mode: EnramadaGrowthTendrils = opts.mode === "full" ? "full" : opts.mode === "light" ? "light" : "none";
  if (mode === "none") return [];
  const level = Number.isFinite(opts.level) ? Math.max(1, Math.floor(opts.level)) : 1;
  const eligible = mode === "full" ? level === 1 || level === 2 : level === 1;
  if (!eligible) return [];
  const pts = opts.pts.map((p) => ({ x: Number.isFinite(p?.x) ? p.x : 0, y: Number.isFinite(p?.y) ? p.y : 0 }));
  const arc = growthArc(pts);
  if (!(arc.total > 4)) return [];
  const seed = Number.isFinite(opts.seed) ? opts.seed : 0;
  const edgeId = typeof opts.edgeId === "string" ? opts.edgeId : "";
  const margin = Number.isFinite(opts.margin) ? Math.max(0, opts.margin as number) : GROWTH_TENDRIL_SAFETY_MARGIN;
  const rawObstacles = Array.isArray(opts.obstacles) ? opts.obstacles : [];
  const obstacles: GrowthRect[] = [];
  for (const r of rawObstacles) {
    if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.w) || !Number.isFinite(r.h)) continue;
    if (r.w <= 0 || r.h <= 0) continue;
    obstacles.push(expandRect(r, margin));
  }
  const minLen = Math.max(6, Number.isFinite(opts.minLen) ? (opts.minLen as number) : GROWTH_TENDRIL_MIN_LEN);
  const maxLen = Math.max(minLen, Number.isFinite(opts.maxLen) ? (opts.maxLen as number) : GROWTH_TENDRIL_MAX_LEN);
  const baseWidth = Math.max(1, Number.isFinite(opts.width) ? (opts.width as number) : 2.2);
  const slots = mode === "full" ? (level === 1 ? 3 : 2) : 2;
  const out: GrowthTendril[] = [];
  /* Posiciones base a lo largo del nexo, repartidas y con jitter determinista. */
  const baseUs = slots === 3 ? [0.26, 0.5, 0.72] : [0.36, 0.64];
  for (let k = 0; k < slots; k++) {
    const hkSeed = growthHash(seed, `tendril:${edgeId}:${k}`);
    const hSide = growthHash(seed, `tendril-side:${edgeId}:${k}`);
    const hCurl = growthHash(seed, `tendril-curl:${edgeId}:${k}`);
    const hLen = growthHash(seed, `tendril-len:${edgeId}:${k}`);
    const hU = growthHash(seed, `tendril-u:${edgeId}:${k}`);
    for (let variant = 0; variant < 2; variant++) {
      const sideSign = (variant === 0 ? (hSide < 0.5 ? -1 : 1) : hSide < 0.5 ? 1 : -1) as 1 | -1;
      const u = clampNum(baseUs[k] + (hU - 0.5) * 0.09 + (variant === 0 ? 0 : sideSign * 0.03), 0.12, 0.88);
      const at = growthPointAt(pts, arc, u * arc.total);
      if (pointHitsRects(at, obstacles)) continue;
      const levelK = level === 1 ? 1 : 0.82;
      const len = clampNum((minLen + (maxLen - minLen) * (0.3 + 0.7 * hLen)) * levelK, minLen * 0.75, maxLen);
      /* Sale hacia un costado del nexo con componente frontal moderada. */
      const baseAng = Math.atan2(at.ty, at.tx) + sideSign * (0.95 + 0.45 * hkSeed);
      const curl = 0.7 + 0.75 * hCurl;
      const phase = hkSeed * Math.PI * 2;
      let curvePts = buildTendrilCurve(at, baseAng, sideSign, len, curl, phase);
      /* Recorte exacto contra obstáculos: si el tramo inicial ya choca, descarta. */
      if (pointHitsRects(curvePts[0], obstacles)) continue;
      let cutTo = curvePts.length - 1;
      for (let i = 1; i < curvePts.length; i++) {
        const hit = segmentHitsRects(curvePts[i - 1], curvePts[i], obstacles);
        if (hit !== null) {
          const a = curvePts[i - 1];
          const b = curvePts[i];
          const safeT = Math.max(0, hit - 0.02);
          const cutPt = { x: a.x + (b.x - a.x) * safeT, y: a.y + (b.y - a.y) * safeT };
          if (Math.hypot(cutPt.x - a.x, cutPt.y - a.y) > 0.25) curvePts[i] = cutPt;
          cutTo = i;
          break;
        }
      }
      if (cutTo !== curvePts.length - 1) curvePts = curvePts.slice(0, cutTo + 1);
      const keptArc = growthArc(curvePts);
      const keptLen = keptArc.total;
      if (keptLen < Math.max(10, minLen * 0.55)) continue;
      if (polylineHitsRects(curvePts, obstacles)) continue;
      /* Hoja opcional en la punta: sólo si su caja queda libre de obstáculos. */
      const tip = curvePts[curvePts.length - 1];
      const prev = curvePts[curvePts.length - 2] ?? at;
      let tipAng = Math.atan2(tip.y - prev.y, tip.x - prev.x);
      if (!Number.isFinite(tipAng)) tipAng = baseAng;
      const leafLen = clampNum(7 + 4 * growthHash(seed, `tendril-leaf:${edgeId}:${k}`), 7, 11);
      const leafWid = leafLen * 0.46;
      const leafAngle = tipAng + sideSign * (0.35 + 0.25 * hkSeed);
      const leafRect = expandRect(leafBoxAt(tip.x, tip.y, leafAngle, leafLen, leafWid), 1.5);
      let leaf: GrowthTendrilLeaf | null = null;
      if (!pointHitsRects(tip, obstacles) && !rectHitsRects(leafRect, obstacles)) {
        leaf = { x: tip.x, y: tip.y, angle: leafAngle, len: leafLen, wid: leafWid, side: sideSign, box: leafRect };
      }
      const stemBox = bboxOfPoints(curvePts);
      const box = leaf ? unionRect(stemBox, leaf.box) : stemBox;
      out.push({ points: curvePts, width: baseWidth, u, side: sideSign, length: keptLen, leaf, box });
      break;
    }
  }
  return out;
}

function rectsOverlap(a: GrowthRect, b: GrowthRect): boolean {
  return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
}

function rectHitsRects(rect: GrowthRect, rects: readonly GrowthRect[]): boolean {
  for (const r of rects) if (rectsOverlap(rect, r)) return true;
  return false;
}

/* ------------------------------------------------------------------ */
/* Hojas terminales                                                    */
/* ------------------------------------------------------------------ */

export interface GrowthLeafNode {
  id: string;
  parentId: string | null;
  x: number;
  y: number;
  box: GrowthRect;
}

export interface GrowthLeafPlacement {
  nodeId: string;
  /** Punto de anclaje en el borde libre del nodo (mundo). */
  x: number;
  y: number;
  angle: number;
  len: number;
  wid: number;
  side: 1 | -1;
  seed: number;
  box: GrowthRect;
}

export interface GrowthLeafOptions {
  /** Id de la raíz (si falta se deduce del nodo con parentId null). */
  rootId?: string | null;
  /** Cajas de otros nodos/rótulos a evitar (opcional). */
  obstacles?: readonly GrowthRect[];
  margin?: number;
}

/** ¿El nodo es terminal (sin hijos)? `children` es el conjunto de padres con al menos un hijo. */
export function isGrowthTerminal(node: { id: string; parentId: string | null }, parentsWithChildren: ReadonlySet<string>): boolean {
  if (node.parentId === null) return false;
  return !parentsWithChildren.has(node.id);
}

/**
 * Hojas de crecimiento para nodos terminales (A10). Excluye la raíz y los
 * nodos con hijos; cada hoja se ancla en el borde libre del nodo en la
 * dirección opuesta al padre (o en un borde libre determinista si no hay
 * padre) y crece hacia fuera, sin tapar texto/icono. Determinista por
 * semilla + id del nodo. `obstacles` (opcional) descarta hojas que pisen
 * otra caja; las cajas del propio nodo deben venir excluidas por el llamador.
 */
export function growthLeavesForNodes(
  seed: number,
  nodes: readonly GrowthLeafNode[],
  opts: GrowthLeafOptions = {},
): GrowthLeafPlacement[] {
  if (!Array.isArray(nodes) || nodes.length === 0) return [];
  const list = nodes.filter(
    (n) => n && typeof n.id === "string" && Number.isFinite(n.x) && Number.isFinite(n.y) && n.box && n.box.w > 0 && n.box.h > 0,
  );
  if (list.length === 0) return [];
  const byId = new Map<string, GrowthLeafNode>();
  for (const n of list) byId.set(n.id, n);
  const parentsWithChildren = new Set<string>();
  for (const n of list) {
    if (n.parentId) parentsWithChildren.add(n.parentId);
  }
  const rootId = opts.rootId !== undefined ? opts.rootId : list.find((n) => n.parentId === null)?.id ?? null;
  const margin = Number.isFinite(opts.margin) ? Math.max(0, opts.margin as number) : 4;
  const obstacles: GrowthRect[] = [];
  for (const r of opts.obstacles ?? []) {
    if (r && Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.w) && Number.isFinite(r.h) && r.w > 0 && r.h > 0) {
      obstacles.push(expandRect(r, margin));
    }
  }
  const out: GrowthLeafPlacement[] = [];
  for (const n of list) {
    if (n.id === rootId) continue;
    if (!isGrowthTerminal(n, parentsWithChildren)) continue;
    const box = n.box;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const parent = n.parentId ? byId.get(n.parentId) : null;
    let dx = parent ? n.x - parent.x : 0;
    let dy = parent ? n.y - parent.y : 0;
    let dl = Math.hypot(dx, dy);
    if (!(dl > 1e-6)) {
      const angFree = growthHash(seed, `leaf-dir:${n.id}`) * Math.PI * 2;
      dx = Math.cos(angFree);
      dy = Math.sin(angFree);
      dl = 1;
    }
    const ux = dx / dl;
    const uy = dy / dl;
    /* Borde de la caja en la dirección libre (opuesta al padre). */
    const tx = Math.abs(ux) > 1e-6 ? box.w / 2 / Math.abs(ux) : Infinity;
    const ty = Math.abs(uy) > 1e-6 ? box.h / 2 / Math.abs(uy) : Infinity;
    const reach = Math.min(tx, ty);
    const anchor = { x: cx + ux * reach, y: cy + uy * reach };
    const h1 = growthHash(seed, `leaf-a:${n.id}`);
    const sideSign = (h1 < 0.5 ? -1 : 1) as 1 | -1;
    const len = 10 + 4.5 * growthHash(seed, `leaf-l:${n.id}`);
    const wid = len * 0.46;
    const angle = Math.atan2(uy, ux) + sideSign * (0.12 + 0.3 * growthHash(seed, `leaf-b:${n.id}`));
    const lbox = expandRect(leafBoxAt(anchor.x, anchor.y, angle, len, wid), 1);
    if (obstacles.length > 0 && rectHitsRects(lbox, obstacles)) continue;
    out.push({ nodeId: n.id, x: anchor.x, y: anchor.y, angle, len, wid, side: sideSign, seed: Math.floor(growthHash(seed, `leaf-s:${n.id}`) * 0x7fffffff), box: lbox });
  }
  return out;
}

/** Hoja terminal individual (atajo para el póster / render). */
export function growthLeafForNode(
  seed: number,
  node: GrowthLeafNode,
  isTerminal: boolean,
  opts: GrowthLeafOptions & { parent?: GrowthPoint | null } = {},
): GrowthLeafPlacement | null {
  if (!isTerminal) return null;
  if (node.parentId === null) return null;
  const parentPoint = opts.parent ?? null;
  const parentNode: GrowthLeafNode = parentPoint
    ? {
        id: `${node.id}__parent`,
        parentId: null,
        x: parentPoint.x,
        y: parentPoint.y,
        box: { x: parentPoint.x - 0.5, y: parentPoint.y - 0.5, w: 1, h: 1 },
      }
    : { id: `${node.id}__parent`, parentId: null, x: node.x, y: node.y, box: { x: node.x, y: node.y, w: 0.01, h: 0.01 } };
  const res = growthLeavesForNodes(seed, [parentNode, { ...node, parentId: parentPoint ? parentNode.id : node.parentId }], {
    ...opts,
    rootId: parentNode.id,
  });
  return res.find((l) => l.nodeId === node.id) ?? null;
}

/* Reexporta la escala orgánica A8 para que las sondas comparen la MISMA
 * fórmula sin duplicar constantes (ambas viven en `linkText.ts` y aquí). */
export { organicLinkTextScale };
