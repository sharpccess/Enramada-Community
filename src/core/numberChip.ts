











export interface NumberChipStyle {
  /** Relleno de la píldora (color de acento). */
  bg: string;
  /** Tinta legible sobre `bg`. */
  fg: string;
  /** Anillo sutil para despegar la píldora del fondo (oscuro o claro). */
  ring: string;
  /** Brillo interior superior (degradado muy leve). */
  gloss: string;
}

export interface NumberChipMetrics {
  label: string;
  w: number;
  h: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: number;
  /** Ancho del texto medido (sin relleno). */
  textW: number;
}

/** `#rgb` / `#rrggbb` → [r,g,b] 0..255; `null` si no es hex válido. */
export function parseHexColor(raw: string | null | undefined): [number, number, number] | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase();
  const m3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s);
  if (m3) return [parseInt(m3[1] + m3[1], 16), parseInt(m3[2] + m3[2], 16), parseInt(m3[3] + m3[3], 16)];
  const m6 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(s);
  if (m6) return [parseInt(m6[1], 16), parseInt(m6[2], 16), parseInt(m6[3], 16)];
  return null;
}

/** Luminancia relativa WCAG (0..1) de un color hex. */
export function colorLuminance(raw: string | null | undefined): number {
  const rgb = parseHexColor(raw);
  if (!rgb) return 0;
  const lin = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/** Colores del chip para un acento dado (tinta oscura o blanca según contraste). */
export function numberChipColors(accent: string | null | undefined): NumberChipStyle {
  const valid = parseHexColor(accent) ? (accent as string).trim() : "#ffd27a";
  const lum = colorLuminance(valid);
  const dark = lum > 0.42;
  return {
    bg: valid,
    fg: dark ? "#14110a" : "#ffffff",
    ring: dark ? "rgba(20,17,10,0.34)" : "rgba(255,255,255,0.5)",
    gloss: dark ? "rgba(255,255,255,0.34)" : "rgba(0,0,0,0.18)",
  };
}

/** Caché por contexto de canvas: evita re-medir el chip en cada frame. */
const chipMetricsCache = new WeakMap<CanvasRenderingContext2D, Map<string, NumberChipMetrics>>();
const CHIP_METRICS_CACHE_MAX = 512;

/** Mide el chip: ancho = texto + relleno (mínimo un círculo si es corto). */
export function measureNumberChip(
  ctx: CanvasRenderingContext2D,
  label: string,
  fontFamily: string,
  fontSize: number,
  padX: number,
  height: number,
  fontWeight = 800,
): NumberChipMetrics {
  const clean = String(label ?? "").trim();
  const key = `${fontWeight}|${fontSize}|${padX}|${height}|${fontFamily}|${clean}`;
  let cache = chipMetricsCache.get(ctx);
  if (!cache) {
    cache = new Map();
    chipMetricsCache.set(ctx, cache);
  }
  const hit = cache.get(key);
  if (hit) return hit;
  const font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  let textW = 0;
  try {
    ctx.save();
    ctx.font = font;
    textW = ctx.measureText(clean).width;
    ctx.restore();
  } catch {
    textW = clean.length * fontSize * 0.62;
  }
  const w = Math.max(height, Math.ceil(textW + padX * 2));
  const out: NumberChipMetrics = { label: clean, w, h: height, fontSize, fontFamily, fontWeight, textW };
  if (cache.size >= CHIP_METRICS_CACHE_MAX) cache.clear();
  cache.set(key, out);
  return out;
}

/** Píldora redondeada con relleno de acento, anillo y tinta contrastada. */
export function drawNumberChip(
  ctx: CanvasRenderingContext2D,
  chip: NumberChipMetrics,
  x: number,
  yCenter: number,
  colors: NumberChipStyle,
  alpha = 1,
): void {
  if (!chip.label) return;
  const y = yCenter - chip.h / 2;
  const r = chip.h / 2;
  ctx.save();
  if (alpha !== 1) ctx.globalAlpha = (Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1) * alpha;
  roundPillPath(ctx, x, y, chip.w, chip.h, r);
  ctx.fillStyle = colors.bg;
  ctx.fill();
  /* brillo superior muy leve (volumen de píldora) */
  ctx.save();
  roundPillPath(ctx, x, y, chip.w, chip.h, r);
  ctx.clip();
  const gloss = ctx.createLinearGradient(0, y, 0, y + chip.h);
  gloss.addColorStop(0, colors.gloss);
  gloss.addColorStop(0.55, "rgba(0,0,0,0)");
  ctx.fillStyle = gloss;
  ctx.fillRect(x, y, chip.w, chip.h * 0.6);
  ctx.restore();
  
  roundPillPath(ctx, x + 0.5, y + 0.5, chip.w - 1, chip.h - 1, Math.max(1, r - 0.5));
  ctx.strokeStyle = colors.ring;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `${chip.fontWeight} ${chip.fontSize}px ${chip.fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = colors.fg;
  ctx.fillText(chip.label, x + chip.w / 2, yCenter + chip.fontSize * 0.05);
  ctx.restore();
}

function roundPillPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
