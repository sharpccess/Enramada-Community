





import { ENRAMADA_BRAND_URL } from "./branding";

export const WATERMARK_URL = ENRAMADA_BRAND_URL;
export const WATERMARK_TEXT = "Creado con Tropikal Enramada · enramada.tropikalstudio.com";
export const WATERMARK_TEXT_FULL = `Creado con Tropikal Enramada · ${ENRAMADA_BRAND_URL}`;

export interface WatermarkChipOptions {
  
  variant?: "image";
  /** Margen exterior en px (0 = automático según el tamaño). */
  margin?: number;
  /** Opacidad global del chip (0..1). */
  alpha?: number;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

/**
 * Pinta el chip de marca de agua sobre un canvas 2D (sin asumir transform).
 * Escala con el tamaño de la imagen y encoge el texto si no cabe.
 */
export function drawWatermarkChip(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: WatermarkChipOptions = {},
): void {
  if (!(W > 0) || !(H > 0)) return;
  const variant = opts.variant ?? "image";
  const minSide = Math.min(W, H);
  const maxSide = Math.max(W, H);
  const alphaRaw = typeof opts.alpha === "number" && Number.isFinite(opts.alpha) ? opts.alpha : 0.92;
  const alpha = Math.max(0.2, Math.min(1, alphaRaw));
  const vertical = false;
  const baseSize = vertical ? Math.max(13, Math.min(38, W * 0.027)) : Math.max(10, Math.min(34, minSide * 0.021));
  let fontPx = baseSize;
  const marginX = vertical
    ? opts.margin ?? Math.max(14, Math.round(W * 0.055))
    : opts.margin ?? Math.max(10, Math.round(maxSide * 0.018));
  const marginY = vertical
    ? opts.margin ?? Math.max(14, Math.round(H * 0.028))
    : opts.margin ?? Math.max(10, Math.round(minSide * 0.028));
  const maxTextW = Math.max(40, W - marginX * 2 - fontPx * 2.2);

  const fontOf = (px: number): string => `700 ${px.toFixed(2)}px "Segoe UI", system-ui, -apple-system, Arial, sans-serif`;

  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = alpha;
    ctx.font = fontOf(fontPx);
    let textW = ctx.measureText(WATERMARK_TEXT).width;
    if (textW > maxTextW) {
      fontPx = Math.max(8, fontPx * (maxTextW / textW));
      ctx.font = fontOf(fontPx);
      textW = ctx.measureText(WATERMARK_TEXT).width;
    }
    const dot = Math.max(4, fontPx * 0.42);
    const gap = Math.max(3, fontPx * 0.36);
    const padX = Math.max(6, fontPx * 0.62);
    const padY = Math.max(4, fontPx * 0.38);
    const pillW = Math.min(W - 4, padX * 2 + dot + gap + textW);
    const pillH = padY * 2 + fontPx * 1.18;
    const x = vertical ? marginX : Math.max(2, W - pillW - marginX);
    const y = vertical ? marginY : Math.max(2, H - pillH - marginY);
    const radius = Math.min(pillH / 2, fontPx * 0.7);

    roundRectPath(ctx, x, y, pillW, pillH, radius);
    ctx.fillStyle = "rgba(9, 8, 18, 0.84)";
    ctx.fill();
    ctx.lineWidth = Math.max(1, fontPx * 0.055);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x + padX + dot / 2, y + pillH / 2, dot / 2, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb347";
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = fontOf(fontPx);
    ctx.fillText(WATERMARK_TEXT, x + padX + dot + gap, y + pillH / 2 + fontPx * 0.04);
  } catch {
    // sin canvas válido: no rompe la exportación
  }
  ctx.restore();
}

/** CSS del chip HTML (enlace fijo, clicable y visible en móvil). */
export function watermarkCss(className = "enr-watermark", zIndex = 2147483000): string {
  return (
    `.${className}{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));` +
    `z-index:${zIndex};display:inline-flex;align-items:center;gap:6px;max-width:calc(100vw - 20px);padding:7px 11px;` +
    `border-radius:999px;background:rgba(9,8,18,.86);border:1px solid rgba(255,255,255,.34);color:#fff!important;` +
    `font:700 12px/1.2 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;letter-spacing:.01em;text-decoration:none!important;` +
    `white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:auto;}` +
    `.${className}::before{content:"";width:8px;height:8px;border-radius:50%;background:#ffb347;flex:none;}` +
    `@media(max-width:560px){.${className}{font-size:10px;padding:5px 8px;gap:4px;}.${className}::before{width:6px;height:6px;}}`
  );
}

/** HTML completo (estilo + enlace) del chip para incrustar antes de `</body>`. */
export function watermarkBadgeHtml(opts: { className?: string; zIndex?: number } = {}): string {
  const cls = opts.className ?? "enr-watermark";
  const z = opts.zIndex ?? 2147483000;
  return (
    `<style>${watermarkCss(cls, z)}</style>` +
    `<a class="${cls}" href="${WATERMARK_URL}" target="_blank" rel="noopener noreferrer" aria-label="${WATERMARK_TEXT}">${WATERMARK_TEXT}</a>`
  );
}

/** Inserta el chip antes de `</body>` (o al final si no lo hubiera). */
export function injectWatermarkHtml(html: string, opts: { className?: string; zIndex?: number } = {}): string {
  if (!html || html.includes("enr-watermark")) return html;
  const badge = watermarkBadgeHtml(opts);
  const idx = html.toLowerCase().lastIndexOf("</body>");
  if (idx >= 0) return html.slice(0, idx) + badge + html.slice(idx);
  return html + badge;
}
