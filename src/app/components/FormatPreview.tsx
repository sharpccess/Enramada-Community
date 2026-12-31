import { useEffect, useRef } from "react";import { isEnramadaBackdrop } from "../../core/backdrops";
import type { FormatPreviewKind } from "../../core/formatPreview";import { PERF_MAX_GLYPH_CACHE, readLru, touchLru } from "../../core/perf";import { isEnramadaLink, isEnramadaRoute, isEnramadaStyle, isEnramadaTheme } from "../../core/model";import { enramadaThemeOf, renderBackdropThumb, renderLinkThumb, renderRouteThumb, renderStyleThumb, renderThemeThumb } from "../../core/render";

export type FormatKind = FormatPreviewKind;

export interface FormatGlyphProps {
  kind: FormatKind;
  /** Valor del formato: nexo, trazado, tema, fondo vivo o estilo. */
  value: string;
  /** Tema del mapa con el que se pinta la muestra (nombre; por defecto neón). */
  theme?: string | null;
  /** Nexo de referencia cuyo trazado natural se muestra en `route` = "auto". */
  routeLink?: string | null;
  width?: number;
  height?: number;
  className?: string;
}

/** Fotograma fijo de las miniaturas (ms): determinista, sin animación. */
const THUMB_MS = 900;

const DEFAULT_SIZE: Record<FormatKind, { w: number; h: number }> = {
  link: { w: 44, h: 28 },
  route: { w: 44, h: 28 },
  theme: { w: 48, h: 30 },
  backdrop: { w: 48, h: 30 },
  style: { w: 44, h: 28 },
};

function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 9973 + 1;
}

function paintGlyph(
  ctx: CanvasRenderingContext2D,
  kind: FormatKind,
  value: string,
  themeName: string,
  routeLink: string | null,
  w: number,
  h: number,
): void {
  const th = enramadaThemeOf(themeName);
  if (kind === "link") {
    const link = isEnramadaLink(value) ? value : "trunk";
    renderLinkThumb(ctx, w, h, link, th, THUMB_MS, seedOf(`link:${link}`), true);
    return;
  }
  if (kind === "route") {
    const route = value === "auto" || isEnramadaRoute(value) ? value : "auto";
    const link = routeLink && isEnramadaLink(routeLink) ? routeLink : null;
    renderRouteThumb(ctx, w, h, route, th, link, THUMB_MS, 17, true);
    return;
  }
  if (kind === "theme") {
    renderThemeThumb(ctx, w, h, isEnramadaTheme(value) ? value : "neon", THUMB_MS, 1337, true);
    return;
  }
  if (kind === "backdrop") {
    const bd = isEnramadaBackdrop(value) ? value : "none";
    renderBackdropThumb(ctx, w, h, bd, th, THUMB_MS, 7, true);
    return;
  }
  if (kind === "style") {
    const style = isEnramadaStyle(value) ? value : "card";
    renderStyleThumb(ctx, w, h, style, th, THUMB_MS, 1);
    return;
  }
  renderLinkThumb(ctx, w, h, "trunk", th, THUMB_MS, 1, true);
}

/* Caché LRU de miniaturas ya pintadas (canvas offscreen por clave, tope 120). */
const glyphCache = new Map<string, HTMLCanvasElement>();
const GLYPH_CACHE_MAX = PERF_MAX_GLYPH_CACHE;

function glyphKey(kind: FormatKind, value: string, themeName: string, routeLink: string | null, w: number, h: number, dpr: number): string {
  return `${kind}|${value}|${themeName}|${routeLink ?? ""}|${w}x${h}@${dpr}`;
}

function dprOf(): number {
  if (typeof window === "undefined") return 1;
  const d = Number(window.devicePixelRatio) || 1;
  return Math.min(2, Math.max(1, d));
}

function drawGlyph(
  cv: HTMLCanvasElement,
  kind: FormatKind,
  value: string,
  themeName: string,
  routeLink: string | null,
  w: number,
  h: number,
): void {
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  const dpr = dprOf();
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const key = glyphKey(kind, value, themeName, routeLink, w, h, dpr);
  let cached = readLru(glyphCache, key);
  if (!cached) {
    if (typeof document === "undefined") {
      /* Sin DOM (SSR/pruebas): se pinta directo sobre el canvas dado. */
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      paintGlyph(ctx, kind, value, themeName, routeLink, w, h);
      return;
    }
    const off = document.createElement("canvas");
    off.width = pw;
    off.height = ph;
    const octx = off.getContext("2d");
    if (octx) {
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintGlyph(octx, kind, value, themeName, routeLink, w, h);
      /* LRU: si la caché está llena se libera el canvas menos usado recientemente. */
      if (glyphCache.size >= GLYPH_CACHE_MAX) {
        const oldest = glyphCache.keys().next().value;
        if (oldest !== undefined) {
          const old = glyphCache.get(oldest);
          glyphCache.delete(oldest);
          if (old) {
            try {
              old.width = 0;
              old.height = 0;
            } catch {
              // canvas ya liberado
            }
          }
        }
      }
      touchLru(glyphCache, key, off, GLYPH_CACHE_MAX);
      cached = off;
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pw, ph);
  if (cached) {
    ctx.drawImage(cached, 0, 0);
  } else {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintGlyph(ctx, kind, value, themeName, routeLink, w, h);
  }
}

/** Muestra dibujada (canvas) de un formato; tamaño ~28–44 px, estática. */
export function FormatGlyph({
  kind,
  value,
  theme,
  routeLink,
  width,
  height,
  className,
}: FormatGlyphProps): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = DEFAULT_SIZE[kind] ?? DEFAULT_SIZE.link;
  const w = width ?? size.w;
  const h = height ?? size.h;
  const themeName = typeof theme === "string" && theme && isEnramadaTheme(theme) ? theme : "neon";
  const rl = routeLink ?? null;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    drawGlyph(cv, kind, value, themeName, rl, w, h);
  }, [kind, value, themeName, rl, w, h]);

  return (
    <canvas
      ref={ref}
      className={`format-glyph${className ? ` ${className}` : ""}`}
      data-kind={kind}
      data-value={value}
      style={{ width: `${w}px`, height: `${h}px` }}
      aria-hidden="true"
    />
  );
}
