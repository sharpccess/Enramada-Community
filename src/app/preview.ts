import { enramadaBounds, docToMap, type EnramadaDoc, type EnramadaThemeName } from "../core/model";import { EnramadaRenderer, enramadaThemeOf } from "../core/render";

export interface ThumbOptions {
  width?: number;
  height?: number;
  theme?: EnramadaThemeName | null;
}

export function bakeThumb(doc: EnramadaDoc, opts: ThumbOptions = {}): string | null {
  if (typeof document === "undefined") return null;
  try {
    const width = Math.max(80, Math.round(opts.width ?? 320));
    const height = Math.max(60, Math.round(opts.height ?? 180));
    const dpr = typeof window !== "undefined" ? Math.min(2, Math.max(1, window.devicePixelRatio || 1)) : 1;
    const map0 = docToMap(doc);
    const map = opts.theme && opts.theme !== map0.theme ? { ...map0, theme: opts.theme } : map0;
    if (!map.nodes.length) return null;
    const cv = document.createElement("canvas");
    cv.width = Math.round(width * dpr);
    cv.height = Math.round(height * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = enramadaBounds(map, true, 72);
    const k = Math.min(width / Math.max(120, b.w), height / Math.max(100, b.h)) * 0.96;
    const cam = { x: b.x + b.w / 2, y: b.y + b.h / 2, zoom: Math.max(0.05, k) };
    const eng = new EnramadaRenderer(map, { nowMs: 0, reducedMotion: true, skipGrowth: true, perfProfile: "high", perfContext: "view" });
    for (let t = 0; t <= 240; t += 16) eng.step(t, null);
    eng.draw(ctx, {
      width,
      height,
      nowMs: 160,
      camera: cam,
      worldW: width,
      worldH: height,
      drawBackdrop: true,
      selectedId: null,
      hoverId: null,
    });
    const url = cv.toDataURL("image/png");
    return typeof url === "string" && url.startsWith("data:image/") ? url : null;
  } catch {
    return null;
  }
}

/** Color de fondo aproximado del tema (para degradar la tarjeta sin bake). */
export function themeBackdrop(theme: EnramadaThemeName): string {
  const t = enramadaThemeOf(theme);
  return `linear-gradient(160deg, ${t.bgTop}, ${t.bgMid} 55%, ${t.bgBottom})`;
}
