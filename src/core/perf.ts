/**
 * Tropikal Enramada — RENDIMIENTO (núcleo puro, sin DOM ni React).
 *
 * Decisiones de presupuesto para que la app vaya a 60 fps mientras se
 * interactúa, quede casi en reposo (0 rAF) cuando nadie toca nada y la
 * memoria se mantenga estable:
 *
 *   - `PerfProfile`: "auto" (equilibrado, por defecto), "high" (60 fps
 *     siempre) o "saver" (ahorro: sin animaciones continuas, DPR capado).
 *   - `frameIntervalFor(profile, idleMs, active)`: cadencia del bucle rAF
 *     (ms entre frames) o `null` si debe pararse (un último frame estático).
 *   - `dprCapFor(profile)`: tope de `devicePixelRatio` para el lienzo.
 *   - `shouldAnimateAmbient` / `shouldAnimateCritters`: si procede animar
 *     fondo vivo/ambiente y bichos (en ahorro nunca).
 *   - `particleBudgetScaleFor(profile)`: factor del presupuesto de partículas.
 *   - `clampLayerPixels(w, h, maxPixels)`: reduce capas offscreen enormes a un
 *     área de píxeles segura (evita canvas inválidos/en blanco).
 *   - `visibleWorldViewport(camera, viewW, viewH, margin)` + `isBoxInViewport`:
 *     rectángulo del mundo visible (con margen) para culling por viewport.
 *   - `touchLru(map, key, value, max)`: utilidad LRU genérica para cachés
 *     acotadas (p. ej. miniaturas de FormatGlyph).
 */

export type PerfProfile = "auto" | "high" | "saver";

/** Contexto de render: "edit" = edición/creación (ahorro en Auto) · "view" = visualización (calidad adaptativa). */
export type PerfContext = "edit" | "view";

export const PERF_PROFILES: readonly PerfProfile[] = ["auto", "high", "saver"] as const;

/** Claves de persistencia (localStorage) de perfil e indicador FPS/RAM. */
export const PERF_PROFILE_KEY = "enramada.perf.profile";
export const PERF_HUD_KEY = "enramada.perf.hud";

export const DEFAULT_PERF_PROFILE: PerfProfile = "saver";

/** 60 fps mientras hay interacción reciente. */
export const PERF_ACTIVE_FRAME_MS = 16;
/** `auto`: tras este tiempo sin interacción baja a cadencia lenta. */
export const PERF_AUTO_SLOW_AFTER_MS = 1500;
/** `auto`: cadencia lenta en reposo (≈15 fps, dentro de 12–15 fps). */
export const PERF_AUTO_SLOW_FRAME_MS = 66;
/** `auto`: tras este idle prolongado no se pide más rAF (frame estático). */
export const PERF_AUTO_SLEEP_AFTER_MS = 10000;
/** `saver`: cadencia mientras hay interacción activa (≈30 fps). */
export const PERF_SAVER_FRAME_MS = 33;
/** `saver`: tope de DPR del lienzo (1.25–1.5). */
export const PERF_SAVER_DPR_CAP = 1.5;
/** `auto`/`high`: tope de DPR del lienzo (el de siempre). */
export const PERF_DEFAULT_DPR_CAP = 2;
/** Área máxima (px) de una capa estática offscreen (~16 MP por capa). */
export const PERF_MAX_LAYER_PIXELS = 16_000_000;
/** Área máxima (px) del fondo cacheado (~4 MP). */
export const PERF_MAX_BACKDROP_PIXELS = 4_000_000;
/** Cadencia de refresco del fondo vivo cacheado (ms). */
export const PERF_BACKDROP_REFRESH_MS = 100;
/** `auto` con Semilla viva encendida: cadencia en reposo (~30 fps) para que la
 *  escena y las derivas se sientan fluidas y sin saltos de cadencia. */
export const PERF_AUTO_VIVA_IDLE_FRAME_MS = 33;
/** Modo eco (hardware lento): refresco del fondo vivo más espaciado. */
export const PERF_ECO_BACKDROP_REFRESH_MS = 450;
/** Modo eco: cadencia del rehorneado de troncos durante el morph (alineada al frame). */
export const PERF_ECO_MORPH_UNDER_MS = 33;
/** Modo eco: tope de DPR del lienzo principal. */
export const PERF_ECO_DPR_CAP = 1.25;
/** Modo eco: área máxima (px) del fondo cacheado. */
export const PERF_ECO_MAX_BACKDROP_PIXELS = 2_000_000;
/** Nº máximo de motores vivos (pestañas) en el Stage. */
export const PERF_MAX_ENGINES = 2;
/** Margen de culling por defecto (px CSS). */
export const PERF_CULL_MARGIN_PX = 160;
/** Tope de miniaturas cacheadas por FormatGlyph. */
export const PERF_MAX_GLYPH_CACHE = 120;

/** Normaliza un perfil desconocido al predeterminado ("saver"). */
export function cleanPerfProfile(v: unknown): PerfProfile {
  return v === "high" || v === "saver" || v === "auto" ? v : DEFAULT_PERF_PROFILE;
}

/**
 * ¿Aplica el ahorro de edición/creación? SIEMPRE en contexto "edit": el
 * usuario edita en modo Ahorro elija el perfil que elija. El perfil elegido
 * (Auto/Alto/Ahorro) manda al visualizar o presentar; en "view" nunca se
 * fuerza el ahorro de edición.
 */
export function editSavingsFor(profile: PerfProfile, context: PerfContext): boolean {
  void profile;
  return context === "edit";
}

/* --- Visualización: calidad adaptativa según presupuesto real de frame --- */
/** DPR mínimo en visualización si el equipo no da abasto (0.75× CSS). */
export const PERF_VIEW_DPR_MIN = 0.75;
/** DPR inicial en visualización cuando la pantalla es 1× (permite supersampling). */
export const PERF_VIEW_DPR_START = 1.25;
/** DPR máximo en visualización: hasta 2× CSS (supersampling si el FPS sobra). */
export const PERF_VIEW_DPR_MAX = 2;

/** DPR inicial de visualización: el del dispositivo (hasta 2) o 1.25× para subir calidad en pantallas 1×. */
export function initialViewDpr(deviceDpr: number): number {
  const dev = Number.isFinite(deviceDpr) && deviceDpr > 0 ? deviceDpr : 1;
  return Math.round(Math.min(PERF_VIEW_DPR_MAX, Math.max(dev, PERF_VIEW_DPR_START)) * 1000) / 1000;
}

export interface ViewDprStep {
  dpr: number;
  fast: number;
  tradeAt: number;
  changed: boolean;
}

/**
 * Un paso de la calidad adaptativa de visualización: si el frame se pasa de
 * presupuesto (EMA > 24 ms o pico > 75 ms) baja la resolución ×0.82 hasta 0.75;
 * si sobra (EMA < 10 ms y pico < 17 ms) durante 120 frames seguidos y >3 s
 * desde el último cambio, sube ×1.08 hasta 2×. En modo eco el tope es 1.25×.
 */
export function stepViewDpr(
  current: number,
  costMs: number,
  costEma: number,
  fastCount: number,
  eco: boolean,
  now: number,
  tradeAt: number,
): ViewDprStep {
  const cap = eco ? PERF_ECO_DPR_CAP : PERF_VIEW_DPR_MAX;
  let q = Number.isFinite(current) && current > 0 ? current : PERF_VIEW_DPR_START;
  q = Math.max(PERF_VIEW_DPR_MIN, Math.min(cap, q));
  let fast = Number.isFinite(fastCount) ? Math.max(0, Math.floor(fastCount)) : 0;
  let trade = Number.isFinite(tradeAt) ? tradeAt : 0;
  if (!Number.isFinite(costMs) || !Number.isFinite(costEma)) {
    return { dpr: Math.round(q * 1000) / 1000, fast, tradeAt: trade, changed: false };
  }
  if ((costEma > 24 || costMs > 75) && q > PERF_VIEW_DPR_MIN + 0.01) {
    q = Math.max(PERF_VIEW_DPR_MIN, q * 0.82);
    return { dpr: Math.round(q * 1000) / 1000, fast: 0, tradeAt: now, changed: true };
  }
  if (costEma < 10 && costMs < 17) {
    fast += 1;
    if (fast >= 120 && q < cap - 0.005 && now - trade > 3000) {
      q = Math.min(cap, q * 1.08);
      return { dpr: Math.round(q * 1000) / 1000, fast: 0, tradeAt: now, changed: true };
    }
  } else {
    fast = 0;
  }
  return { dpr: Math.round(q * 1000) / 1000, fast, tradeAt: trade, changed: false };
}

/**
 * Cadencia del bucle rAF según perfil, tiempo sin interacción (`idleMs`) y si
 * hay interacción activa ahora mismo (`active`):
 *   - high  → 16 ms siempre (60 fps).
 *   - auto  → activo/reciente (<1.5 s): 16 ms; 1.5–10 s: 66 ms (≈15 fps);
 *             ≥10 s: `null` (un último frame y se detiene el rAF).
 *   - saver → activo: 33 ms (≈30 fps); en reposo: `null` (sin animación continua).
 */
export function frameIntervalFor(profile: PerfProfile, idleMs: number, active: boolean): number | null {
  const p = cleanPerfProfile(profile);
  /* NaN/valores raros cuentan como 0; +Infinity es un reposo infinito. */
  const idle = Number.isFinite(idleMs) ? Math.max(0, idleMs) : idleMs === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : 0;
  if (p === "high") return PERF_ACTIVE_FRAME_MS;
  if (active) return p === "saver" ? PERF_SAVER_FRAME_MS : PERF_ACTIVE_FRAME_MS;
  if (p === "saver") return null;
  if (idle < PERF_AUTO_SLOW_AFTER_MS) return PERF_ACTIVE_FRAME_MS;
  if (idle < PERF_AUTO_SLEEP_AFTER_MS) return PERF_AUTO_SLOW_FRAME_MS;
  return null;
}

/** Tope de DPR del lienzo por perfil: ahorro 1.5; auto/alto 2 (como siempre). */
export function dprCapFor(profile: PerfProfile): number {
  return cleanPerfProfile(profile) === "saver" ? PERF_SAVER_DPR_CAP : PERF_DEFAULT_DPR_CAP;
}

/** ¿Se anima el ambiente/fondo vivo? En ahorro no. */
export function shouldAnimateAmbient(profile: PerfProfile): boolean {
  return cleanPerfProfile(profile) !== "saver";
}

/** ¿Se animan los bichos de la enramada? En ahorro no. */
export function shouldAnimateCritters(profile: PerfProfile): boolean {
  return cleanPerfProfile(profile) !== "saver";
}

/** Factor del presupuesto de partículas: ahorro ~20 % (0–25 %), auto/alto 1. */
export function particleBudgetScaleFor(profile: PerfProfile): number {
  return cleanPerfProfile(profile) === "saver" ? 0.2 : 1;
}

export interface ClampedPixels {
  /** Ancho en píxeles (entero ≥ 1). */
  w: number;
  /** Alto en píxeles (entero ≥ 1). */
  h: number;
  /** Escala uniforme aplicada (≤ 1) respecto al tamaño pedido. */
  scale: number;
}

/**
 * Ajusta un tamaño en píxeles (w×h) a un presupuesto máximo de píxeles
 * manteniendo la proporción. Si ya cabe devuelve `scale = 1`. Nunca devuelve
 * valores ≤ 0 ni no finitos y garantiza `w * h <= maxPixels`.
 */
export function clampLayerPixels(
  w: number,
  h: number,
  maxPixels: number = PERF_MAX_LAYER_PIXELS,
): ClampedPixels {
  const W = Number.isFinite(w) && w > 0 ? w : 1;
  const H = Number.isFinite(h) && h > 0 ? h : 1;
  const max = Number.isFinite(maxPixels) && maxPixels > 0 ? maxPixels : PERF_MAX_LAYER_PIXELS;
  if (W * H <= max) {
    return { w: Math.max(1, Math.floor(W)), h: Math.max(1, Math.floor(H)), scale: 1 };
  }
  const scale = Math.sqrt(max / (W * H));
  return {
    w: Math.max(1, Math.floor(W * scale)),
    h: Math.max(1, Math.floor(H * scale)),
    scale,
  };
}

export interface PerfCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface BoxLike {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WorldViewport extends BoxLike {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Zoom efectivo usado para el cálculo (≥ 0). */
  zoom: number;
}

/**
 * Rectángulo del mundo visible para una cámara (`{x,y,zoom}` = centro del
 * mundo y zoom) y un lienzo de `viewW × viewH` px CSS. `margin` se suma en
 * unidades de mundo a cada lado (p. ej. `160 / zoom` para 160 px de margen).
 * Devuelve el rect con `x/y/w/h` y también `x0/y0/x1/y1`.
 */
export function visibleWorldViewport(
  camera: PerfCamera | null | undefined,
  viewW: number,
  viewH: number,
  margin = 0,
): WorldViewport {
  const w = Number.isFinite(viewW) && viewW > 0 ? viewW : 1;
  const h = Number.isFinite(viewH) && viewH > 0 ? viewH : 1;
  const zoom = camera && Number.isFinite(camera.zoom) && camera.zoom > 0 ? camera.zoom : 1;
  const cx = camera && Number.isFinite(camera.x) ? camera.x : w / (2 * zoom);
  const cy = camera && Number.isFinite(camera.y) ? camera.y : h / (2 * zoom);
  const m = Number.isFinite(margin) && margin > 0 ? margin : 0;
  const halfW = w / (2 * zoom) + m;
  const halfH = h / (2 * zoom) + m;
  const x0 = cx - halfW;
  const y0 = cy - halfH;
  const x1 = cx + halfW;
  const y1 = cy + halfH;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, x0, y0, x1, y1, zoom };
}

/** ¿La caja `box` (x,y,w,h) intersecta el viewport `vp`? (bordes inclusivos). */
export function isBoxInViewport(
  box: BoxLike | null | undefined,
  vp: (Partial<WorldViewport> & BoxLike) | null | undefined,
): boolean {
  if (!box || !vp) return false;
  const bx = Number.isFinite(box.x) ? box.x : 0;
  const by = Number.isFinite(box.y) ? box.y : 0;
  const bw = Number.isFinite(box.w) ? box.w : 0;
  const bh = Number.isFinite(box.h) ? box.h : 0;
  const bx0 = Math.min(bx, bx + bw);
  const bx1 = Math.max(bx, bx + bw);
  const by0 = Math.min(by, by + bh);
  const by1 = Math.max(by, by + bh);
  const vx0 = Number.isFinite(vp.x0) ? (vp.x0 as number) : Number.isFinite(vp.x) ? vp.x : 0;
  const vy0 = Number.isFinite(vp.y0) ? (vp.y0 as number) : Number.isFinite(vp.y) ? vp.y : 0;
  const vx1 = Number.isFinite(vp.x1) ? (vp.x1 as number) : vx0 + (Number.isFinite(vp.w) ? vp.w : 0);
  const vy1 = Number.isFinite(vp.y1) ? (vp.y1 as number) : vy0 + (Number.isFinite(vp.h) ? vp.h : 0);
  return bx1 >= vx0 && bx0 <= vx1 && by1 >= vy0 && by0 <= vy1;
}

/** Expande una caja `pad` unidades por cada lado. */
export function expandBox(box: BoxLike, pad: number): BoxLike {
  const p = Number.isFinite(pad) && pad > 0 ? pad : 0;
  return { x: box.x - p, y: box.y - p, w: box.w + p * 2, h: box.h + p * 2 };
}

/**
 * Inserta/actualiza `key` en un `Map` como caché LRU: al superar `max`
 * expulsa la entrada menos usada recientemente. Devuelve el valor insertado.
 */
export function touchLru<K, V>(map: Map<K, V>, key: K, value: V, max: number): V {
  map.delete(key);
  map.set(key, value);
  const limit = Number.isFinite(max) && max > 0 ? Math.floor(max) : 1;
  while (map.size > limit) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
  return value;
}

/**
 * Lee una entrada de una caché LRU (`Map`) y la marca como recién usada.
 * Devuelve `undefined` si no está.
 */
export function readLru<K, V>(map: Map<K, V>, key: K): V | undefined {
  const hit = map.get(key);
  if (hit === undefined) return undefined;
  map.delete(key);
  map.set(key, hit);
  return hit;
}
