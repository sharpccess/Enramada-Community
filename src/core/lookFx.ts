














import { ENRAMADA_LOOK_META, cleanLook, isLookFx, lookFallback, type EnramadaLookId, type EnramadaLookFxId } from "./look";
import { applyLook2d, type Look2dId, type Look2dPhosphor } from "./look2d";
import { applyLookGl } from "./lookGl";

export interface LookFxTheme {
  accent?: string;
  accent2?: string;
  bgTop?: string;
  bgMid?: string;
  bgBottom?: string;
  textMain?: string;
}

export interface LookFxInput {
  /** Tamaño lógico de la vista (px CSS), como los recibe el renderer. */
  width: number;
  height: number;
  dpr?: number;
  timeMs?: number;
  seed?: number;
  /** false → congela la animación del look (movimiento reducido). */
  animate?: boolean;
  /** Interruptor «Papel» (looks pictóricos con papel): true = lienzo crema. */
  paper?: boolean;
  theme?: LookFxTheme;
}

const mediaCanvases = new WeakMap<HTMLElement, HTMLCanvasElement>();

export function composePresentationBackground(ctx: CanvasRenderingContext2D, host: HTMLElement, width: number, height: number, theme: LookFxTheme): boolean {
  const layers = Array.from(host.querySelectorAll<HTMLElement>(".present-node-bg .pbg-layer, .present-vbg, .enr-show-bg"));
  if (!layers.length || layers.some((layer) => layer.querySelector("iframe"))) return false;
  const elements = layers.flatMap((layer) => Array.from(layer.querySelectorAll<HTMLImageElement>("img")));
  if (!elements.some((el) => el.complete && el.naturalWidth > 0)) return false;
  if (elements.some((el) => {
    const src = el.currentSrc || el.src;
    return src && !/^(data:|blob:)/.test(src) && new URL(src, location.href).origin !== location.origin && el.crossOrigin !== "anonymous";
  })) return false;
  let canvas = mediaCanvases.get(host);
  if (!canvas) { canvas = document.createElement("canvas"); mediaCanvases.set(host, canvas); }
  if (canvas.width !== ctx.canvas.width || canvas.height !== ctx.canvas.height) { canvas.width = ctx.canvas.width; canvas.height = ctx.canvas.height; }
  const bg = canvas.getContext("2d");
  if (!bg) return false;
  const bounds = host.getBoundingClientRect();
  bg.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  bg.clearRect(0, 0, width, height);
  const gradient = bg.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, theme.bgTop || "#150c30"); gradient.addColorStop(0.55, theme.bgMid || "#0b0720"); gradient.addColorStop(1, theme.bgBottom || "#050312");
  bg.fillStyle = gradient; bg.fillRect(0, 0, width, height);
  for (const layer of layers) {
    const layerStyle = getComputedStyle(layer);
    if (layerStyle.display === "none") continue;
    const layerAlpha = Number(layerStyle.opacity);
    for (const el of layer.querySelectorAll<HTMLImageElement>("img")) {
      const sw = el.naturalWidth;
      const sh = el.naturalHeight;
      if (!sw || !sh) continue;
      let alpha = layerAlpha;
      let ancestor: HTMLElement | null = el;
      while (ancestor && ancestor !== layer) { const style = getComputedStyle(ancestor); alpha *= style.display === "none" || style.visibility === "hidden" ? 0 : Number(style.opacity); ancestor = ancestor.parentElement; }
      if (alpha <= 0) continue;
      const r = el.getBoundingClientRect();
      const scale = Math.max(r.width / sw, r.height / sh);
      bg.globalAlpha = alpha;
      bg.drawImage(el, r.left - bounds.left + (r.width - sw * scale) / 2, r.top - bounds.top + (r.height - sh * scale) / 2, sw * scale, sh * scale);
    }
    if (layer.classList.contains("pbg-layer")) { bg.globalAlpha = 0.25 * layerAlpha; bg.fillStyle = "#050312"; bg.fillRect(0, 0, width, height); }
  }
  bg.globalAlpha = 1;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "destination-over"; ctx.globalAlpha = 1; ctx.drawImage(canvas, 0, 0); ctx.restore();
  return true;
}

function isLook2d(id: EnramadaLookFxId): id is Look2dId {
  return id === "negativo" || id === "cuadro" || id === "rayas" || id === "cine";
}

/** Paleta de fósforo del respaldo 2D de los looks CRT (undefined en el resto). */
function fallbackPhosphor(id: EnramadaLookFxId): Look2dPhosphor | undefined {
  if (id === "fosforo-verde") return "verde";
  if (id === "fosforo-ambar") return "ambar";
  if (id === "fosforo-gris") return "gris";
  return undefined;
}

/**
 * Aplica el look sobre la escena pintada en `ctx`. Devuelve `true` si se aplicó
 * algo; nunca lanza (cualquier fallo deja la escena intacta).
 */
export function applyLook(ctx: CanvasRenderingContext2D, look: EnramadaLookId, input: LookFxInput): boolean {
  if (!ctx || typeof ctx.save !== "function") return false;
  const id = cleanLook(look);
  if (id === "normal" || !isLookFx(id)) return false;
  try {
    const dpr = typeof input.dpr === "number" && Number.isFinite(input.dpr) && input.dpr > 0 ? input.dpr : 1;
    const cv = ctx.canvas as { width?: number; height?: number } | undefined;
    const W = cv && typeof cv.width === "number" && cv.width > 0 ? Math.round(cv.width) : Math.max(1, Math.round((input.width || 1) * dpr));
    const H = cv && typeof cv.height === "number" && cv.height > 0 ? Math.round(cv.height) : Math.max(1, Math.round((input.height || 1) * dpr));
    const timeMs = typeof input.timeMs === "number" && Number.isFinite(input.timeMs) ? input.timeMs : 0;
    const seed = typeof input.seed === "number" && Number.isFinite(input.seed) ? input.seed : 1;
    const animate = input.animate !== false;
    const th = input.theme ?? {};
    const base2d = {
      width: W,
      height: H,
      timeMs,
      seed,
      animate,
      accent: th.accent,
      accent2: th.accent2,
      bgTop: th.bgTop,
      bgMid: th.bgMid,
      bgBottom: th.bgBottom,
      textMain: th.textMain,
      phosphor: fallbackPhosphor(id),
    };
    const meta = ENRAMADA_LOOK_META[id];
    if (meta.kind === "2d") {
      return isLook2d(id) ? applyLook2d(ctx, id, base2d) : false;
    }
    /* Pase WebGL2; si falla (sin WebGL, shader roto, canvas tainted) se aplica
     * el look 2D de reemplazo visible. */
    if (applyLookGl(ctx, id, { width: W, height: H, timeMs, seed, accent: th.accent, accent2: th.accent2, animate, paper: input.paper === true })) {
      return true;
    }
    const fb = lookFallback(id);
    if (fb !== "normal" && isLookFx(fb) && isLook2d(fb)) {
      return applyLook2d(ctx, fb, base2d);
    }
    return false;
  } catch {
    return false;
  }
}
