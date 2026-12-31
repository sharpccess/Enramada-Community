/**
 * Tropikal Enramada — DIBUJO del crecimiento orgánico (A10).
 *
 * Primitivas de Canvas 2D para el taper de trazos y los zarcillos/hojas
 * decorativos. Separado de `growth.ts` para que el núcleo puro (contrato,
 * matemática, geometría de zarcillos/hojas) siga siendo importable sin DOM.
 *
 * Sin `growth`/`taper`, los llamadores conservan su ruta de dibujo original:
 * estas funciones sólo se invocan cuando el efecto está activo.
 */
import {
  growthWidthAt,
  type GrowthLeafPlacement,
  type GrowthPoint,
  type GrowthTaperSpec,
  type GrowthTendril,
} from "./growth";

export interface GrowthArtTheme {
  accent?: string;
  accent2?: string;
  energyGlow?: string;
  leafLight?: string;
  leafMid?: string;
  leafDark?: string;
  leafStroke?: string;
  leafVein?: string;
  vineStem?: string;
  vineStemHi?: string;
  flower?: string;
  trunk?: {
    deep?: string;
    crack?: string;
    mid?: string;
    base?: string;
    light?: string;
    highlight?: string;
  };
}

function artColor(...candidates: unknown[]): string {
  for (const c of candidates) {
    if (typeof c === "string" && c.trim().length > 0) return c;
  }
  return "#4f7a3a";
}

/** Densifica segmentos largos para que la cinta de ancho variable sea suave. */
function densifyForRibbon(pts: readonly GrowthPoint[], maxSeg = 8): GrowthPoint[] {
  const out: GrowthPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) continue;
    if (out.length === 0) {
      out.push({ x: p.x, y: p.y });
      continue;
    }
    const a = out[out.length - 1];
    const dx = p.x - a.x;
    const dy = p.y - a.y;
    const len = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.min(24, Math.ceil(len / Math.max(2, maxSeg))));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      out.push({ x: a.x + dx * t, y: a.y + dy * t });
    }
  }
  return out;
}

export interface TaperedStrokeOptions {
  /** Longitud total del nexo completo (para que u no cambie durante el crecimiento). */
  totalLength?: number;
  /** Multiplicador de opacidad local (se combina con globalAlpha actual). */
  alpha?: number;
  /** Dibuja remates redondos en los extremos. */
  roundCap?: boolean;
  /** Piso/mínimo propios (si no vienen en `spec`). */
  floor?: number;
  minPx?: number;
}

/**
 * Traza una polilínea con grosor variable A10 (relleno de cinta) usando la
 * misma fórmula compartida `growthWidthAt(baseWidth, u, level, ...)`.
 * `style` puede ser color CSS o gradiente Canvas ya creado.
 */
export function strokePolylineTapered(
  ctx: CanvasRenderingContext2D,
  pts: readonly GrowthPoint[],
  style: string | CanvasGradient | CanvasPattern,
  baseWidth: number,
  spec: GrowthTaperSpec | null | undefined,
  opts: TaperedStrokeOptions = {},
): void {
  if (!ctx || !spec || !Array.isArray(pts) || pts.length < 2) return;
  if (!(Number.isFinite(baseWidth) && baseWidth > 0)) return;
  const dense = densifyForRibbon(pts, 7);
  const n = dense.length;
  if (n < 2) return;
  const arc: number[] = [0];
  for (let i = 1; i < n; i++) {
    arc.push(arc[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y));
  }
  const totalFull = typeof opts.totalLength === "number" && opts.totalLength > 1e-6 ? opts.totalLength : arc[n - 1];
  if (!(arc[n - 1] > 1e-6) || !(totalFull > 1e-6)) return;
  const floor = spec.floor ?? opts.floor;
  const minPx = spec.minPx ?? opts.minPx;
  const left: GrowthPoint[] = [];
  const right: GrowthPoint[] = [];
  const half: number[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = dense[Math.max(0, i - 1)];
    const p1 = dense[Math.min(n - 1, i + 1)];
    let tx = p1.x - p0.x;
    let ty = p1.y - p0.y;
    const m = Math.hypot(tx, ty);
    if (m < 1e-9) {
      tx = 1;
      ty = 0;
    } else {
      tx /= m;
      ty /= m;
    }
    const nx = -ty;
    const ny = tx;
    const u = arc[i] / totalFull;
    const w = growthWidthAt(baseWidth, u, spec.level, {
      ...(typeof floor === "number" ? { floor } : {}),
      ...(typeof minPx === "number" ? { minPx } : {}),
    });
    const hw = Math.max(0.2, w / 2);
    half.push(hw);
    left.push({ x: dense[i].x + nx * hw, y: dense[i].y + ny * hw });
    right.push({ x: dense[i].x - nx * hw, y: dense[i].y - ny * hw });
  }
  const baseAlpha = typeof ctx.globalAlpha === "number" && Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
  const localAlpha = typeof opts.alpha === "number" && Number.isFinite(opts.alpha) ? opts.alpha : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * localAlpha));
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < n; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
  ctx.fill();
  if (opts.roundCap) {
    ctx.beginPath();
    ctx.arc(dense[0].x, dense[0].y, half[0], 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dense[n - 1].x, dense[n - 1].y, half[n - 1], 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Hoja pequeña en lágrima con nervio central (contexto ya en el anclaje). */
export function drawGrowthLeafShape(
  ctx: CanvasRenderingContext2D,
  len: number,
  wid: number,
  theme: GrowthArtTheme | null | undefined,
): void {
  if (!ctx || !(Number.isFinite(len) && len > 0.5)) return;
  const L = Math.max(0.5, len);
  const W = Math.max(0.3, Number.isFinite(wid) ? wid : len * 0.46);
  const leafL = artColor(theme?.leafLight, "#b9e88a");
  const leafM = artColor(theme?.leafMid, "#62b04a");
  const leafD = artColor(theme?.leafDark, "#2f6f34");
  const stroke = artColor(theme?.leafStroke, "rgba(16,40,14,0.62)");
  const vein = artColor(theme?.leafVein, leafL);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(L * 0.2, -W, L * 0.66, -W * 0.86, L, 0);
  ctx.bezierCurveTo(L * 0.66, W * 0.8, L * 0.22, W * 0.94, 0, 0);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -W, L, W * 0.6);
  grad.addColorStop(0, leafL);
  grad.addColorStop(0.5, leafM);
  grad.addColorStop(1, leafD);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(0.55, Math.min(1.25, 0.55 + L * 0.045));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L * 0.06, 0);
  ctx.quadraticCurveTo(L * 0.5, -W * 0.1, L * 0.92, 0);
  ctx.strokeStyle = vein;
  ctx.globalAlpha *= 0.6;
  ctx.lineWidth = Math.max(0.5, L * 0.05);
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

/** Hoja de crecimiento anclada en (x, y) con ángulo `angle` (mundo/local). */
export function drawGrowthLeafAt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  wid: number,
  theme: GrowthArtTheme | null | undefined,
): void {
  if (!ctx || !(Number.isFinite(x) && Number.isFinite(y))) return;
  const ang = Number.isFinite(angle) ? angle : 0;
  const L = Number.isFinite(len) && len > 0.5 ? len : 0;
  if (!(L > 0)) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  drawGrowthLeafShape(ctx, L, wid, theme);
  ctx.restore();
}

/** Hoja de nodo terminal ya calculada (coordenadas de mundo). */
export function drawGrowthLeafPlacement(
  ctx: CanvasRenderingContext2D,
  leaf: GrowthLeafPlacement,
  theme: GrowthArtTheme | null | undefined,
): void {
  drawGrowthLeafAt(ctx, leaf.x, leaf.y, leaf.angle, leaf.len, leaf.wid, theme);
}

/** Zarcillo decorativo completo (tallo cónico + hoja opcional en la punta). */
export function drawGrowthTendril(
  ctx: CanvasRenderingContext2D,
  tendril: GrowthTendril | null | undefined,
  theme: GrowthArtTheme | null | undefined,
): void {
  if (!ctx || !tendril || !Array.isArray(tendril.points) || tendril.points.length < 2) return;
  const pts = tendril.points;
  const baseW = Math.max(1.1, Number.isFinite(tendril.width) ? tendril.width : 2.2);
  const dark = artColor(theme?.trunk?.deep, theme?.trunk?.crack, "#26341a");
  const stem = artColor(theme?.vineStem, theme?.trunk?.base, "#5c8a3c");
  const hi = artColor(theme?.vineStemHi, theme?.leafLight, "#a7df79");
  /* Tallo: sombra oscura, cuerpo y brillo; afilado hacia la punta. */
  strokePolylineTapered(ctx, pts, dark, baseW * 1.35, { level: 2, floor: 0.5, minPx: 0.6 }, { alpha: 0.55 });
  strokePolylineTapered(ctx, pts, stem, baseW, { level: 2, floor: 0.5, minPx: 0.55 }, { alpha: 0.92 });
  strokePolylineTapered(ctx, pts, hi, baseW * 0.5, { level: 2, floor: 0.45, minPx: 0.35 }, { alpha: 0.7 });
  if (tendril.leaf) {
    drawGrowthLeafAt(ctx, tendril.leaf.x, tendril.leaf.y, tendril.leaf.angle, tendril.leaf.len, tendril.leaf.wid, theme);
  }
}
