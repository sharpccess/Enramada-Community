
























import { BRANCH_BIOMES, type BranchBiome } from "./gameSpirit";

type BiomeKey = BranchBiome["key"];
type Rgb = readonly [number, number, number];
interface Pt {
  x: number;
  y: number;
}

const TAU = Math.PI * 2;
const fin = (v: unknown, fb: number): number => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const fract = (v: number): number => v - Math.floor(v);

/* ------------------------------------------------------------------ */
/* Constantes públicas (útiles para pruebas y para el renderer)        */
/* ------------------------------------------------------------------ */

/** Ancho base del halo ancho a `widthScale = 1` (px de mundo). */
export const BIOME_AURA_WIDTH_PX = 13;
/** Rango de opacidad de las dos pasadas del halo (antes de `alpha`). */
export const BIOME_AURA_MIN_ALPHA = 0.08;
export const BIOME_AURA_MAX_ALPHA = 0.2;
/** Radio mínimo/máximo de las motas (px). */
export const BIOME_MOTE_MIN_SIZE = 1.2;
export const BIOME_MOTE_MAX_SIZE = 2.2;
/** Número de motas por bioma (3–5; `general` no lleva). */
export const BIOME_MOTES_MIN = 3;
export const BIOME_MOTES_MAX = 5;

/** Peso del tinte del bioma en la mezcla con el acento (62 % tinte / 38 % acento). */
const AURA_TINT_WEIGHT = 0.62;
/** Mezcla del color interior (más vivo) hacia el brillo del bioma. */
const AURA_CORE_GLOW_WEIGHT = 0.48;
/** Por debajo de esta opacidad efectiva una pasada no se pinta. */
const MIN_PAINT_ALPHA = 0.012;
/** Tope defensivo de puntos por polilínea. */
const MAX_POINTS = 4096;

const BIOME_MOTE_COUNT: Readonly<Record<BiomeKey, number>> = Object.freeze({
  bosque: 3,
  liana: 4,
  luz: 5,
  cristal: 4,
  general: 0,
});

const BIOME_MOTE_SALT: Readonly<Record<BiomeKey, number>> = Object.freeze({
  bosque: 0x51f3a7c1,
  liana: 0x2c8e5b93,
  luz: 0x7d3ab1e5,
  cristal: 0x93c46f27,
  general: 0,
});

/* ------------------------------------------------------------------ */
/* Bioma y color                                                       */
/* ------------------------------------------------------------------ */

/**
 * Normaliza cualquier entrada a un bioma canónico del catálogo:
 * acepta un `BranchBiome`, una clave (`"bosque"`, `"liana"`, `"luz"`,
 * `"cristal"`, `"general"`, con espacios/mayúsculas) o basura ⇒ `general`.
 */
export function normalizeBiome(raw: unknown): BranchBiome {
  if (typeof raw === "string") {
    const k = raw.trim().toLowerCase();
    if (k === "bosque" || k === "liana" || k === "luz" || k === "cristal" || k === "general") {
      return BRANCH_BIOMES[k];
    }
    return BRANCH_BIOMES.general;
  }
  if (raw && typeof raw === "object") {
    const k = (raw as { key?: unknown }).key;
    if (typeof k === "string") return normalizeBiome(k);
  }
  return BRANCH_BIOMES.general;
}

/** Hex `#rgb`/`#rrggbb` (tolera espacios y mayúsculas) → RGB; resto → null. */
function parseHex(raw: unknown): Rgb | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase();
  const m3 = /^#([0-9a-f]{3})$/.exec(s);
  if (m3) {
    const h = m3[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  const m6 = /^#([0-9a-f]{6})$/.exec(s);
  if (!m6) return null;
  const n = parseInt(m6[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbHex(rgb: Rgb): string {
  const ch = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${ch(rgb[0])}${ch(rgb[1])}${ch(rgb[2])}`;
}

function mixRgb(a: Rgb, b: Rgb, k: number): Rgb {
  const t = clamp(k, 0, 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * Color principal del aura (hex `#rrggbb`): 62 % tinte del bioma + 38 % acento
 * del tema. `general` ⇒ acento (o su tinte neutro si el acento es ilegible);
 * bioma con familia y acento ilegible ⇒ tinte puro del bioma. Nunca lanza.
 */
export function biomeAuraColor(biome: BranchBiome | string | null | undefined, accent?: string | null): string {
  const b = normalizeBiome(biome);
  const tint = parseHex(b.tint) ?? [138, 148, 166];
  const acc = parseHex(accent);
  if (b.key === "general") return rgbHex(acc ?? tint);
  if (!acc) return rgbHex(tint);
  return rgbHex(mixRgb(tint, acc, 1 - AURA_TINT_WEIGHT));
}

/**
 * Color interior (más vivo) del aura (hex `#rrggbb`): mezcla el color
 * principal con el brillo `glow` del bioma (48 %). Determinista y tolerante.
 */
export function biomeAuraCoreColor(biome: BranchBiome | string | null | undefined, accent?: string | null): string {
  const b = normalizeBiome(biome);
  const base = parseHex(biomeAuraColor(b, accent)) ?? [138, 148, 166];
  const glow = parseHex(b.glow) ?? base;
  return rgbHex(mixRgb(base, glow, AURA_CORE_GLOW_WEIGHT));
}

/* ------------------------------------------------------------------ */
/* Motas deterministas                                                 */
/* ------------------------------------------------------------------ */

export interface BiomeMote {
  /** Posición inicial sobre el arco (0–1). */
  u0: number;
  /** Avance en vueltas por ms (una vuelta completa ~17–38 s). */
  speed: number;
  /** Radio en px (1.2–2.2). */
  size: number;
  /** Vaivén lateral máximo en px (2–6). */
  sway: number;
  /** Frecuencia angular del vaivén (rad/ms). */
  wobble: number;
  /** Fase inicial del vaivén (rad). */
  phase: number;
  /** Opacidad base de la mota (0.5–0.8). */
  alpha: number;
}

/** PRNG mulberry32 local (determinista, sin estado global). */
function rng32(seed: number): () => number {
  let a = (Number.isFinite(seed) ? Math.floor(seed) : 0) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Motas deterministas de un bioma a partir de `seed` (sin `Math.random`):
 * 3–5 según el bioma (`bosque` 3 · `liana` 4 · `luz` 5 · `cristal` 4 ·
 * `general` ninguna). `count` opcional (0–8) fuerza la cantidad; `general`
 * siempre devuelve `[]`. Mismo `(seed, biome, count)` ⇒ mismas motas.
 */
export function biomeMotes(
  seed?: number | null,
  biome?: BranchBiome | string | null,
  count?: number | null,
): BiomeMote[] {
  const b = normalizeBiome(biome);
  if (b.key === "general") return [];
  const want =
    typeof count === "number" && Number.isFinite(count)
      ? Math.max(0, Math.min(8, Math.floor(count)))
      : BIOME_MOTE_COUNT[b.key];
  if (want <= 0) return [];
  const s = (Number.isFinite(seed) ? Math.floor(seed as number) : 0) >>> 0;
  const rnd = rng32((s ^ BIOME_MOTE_SALT[b.key]) >>> 0);
  const out: BiomeMote[] = [];
  for (let i = 0; i < want; i++) {
    const size = BIOME_MOTE_MIN_SIZE + rnd() * (BIOME_MOTE_MAX_SIZE - BIOME_MOTE_MIN_SIZE);
    const speed = 0.000026 + rnd() * 0.00003;
    const u0 = (i + 0.15 + rnd() * 0.7) / want;
    const sway = 2 + rnd() * 4;
    const wobble = 0.0016 + rnd() * 0.0022;
    const phase = rnd() * TAU;
    const alpha = 0.5 + rnd() * 0.3;
    out.push({ u0, speed, size, sway, wobble, phase, alpha });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Aura                                                                */
/* ------------------------------------------------------------------ */

export interface BiomeAuraOptions {
  /** Bioma de la rama (objeto, clave o basura ⇒ `general`, que no pinta). */
  biome?: BranchBiome | string | null;
  /** Acento del tema (hex `#rgb`/`#rrggbb`; basura ⇒ tinte puro del bioma). */
  accent?: string | null;
  /** Avance visible de la arista 0..1 (recorta la polilínea). */
  progress?: number;
  /** Tiempo en ms (animación lenta del pulso y las motas; ignorado si `reduced`). */
  timeMs?: number;
  /** Movimiento reducido: halo estático, sin pulso ni motas. */
  reduced?: boolean;
  /** Factor de grosor (como `edgeWidthScale`: 0.35–3; ausente = 1). */
  widthScale?: number;
  /** Semilla determinista (fase del pulso y motas). */
  seed?: number;
  /** Opacidad global 0..1 (ausente = 1; el renderer la baja en edición/mundos). */
  alpha?: number;
}

/** Punto y tangente unitaria a distancia de arco `d` sobre la polilínea. */
function pointAtArcLocal(pts: readonly Pt[], arc: readonly number[], d: number): { x: number; y: number; tx: number; ty: number } {
  let i = 0;
  const last = arc.length - 2;
  while (i < last && arc[i + 1] < d) i++;
  const a = pts[i];
  const b = pts[i + 1];
  const seg = Math.max(1e-6, arc[i + 1] - arc[i]);
  const f = clamp((d - arc[i]) / seg, 0, 1);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: a.x + dx * f, y: a.y + dy * f, tx: dx / len, ty: dy / len };
}

/**
 * Pinta el aura de bioma sobre la polilínea `pts` (coordenadas de mundo):
 *  1. Halo ancho muy tenue (`lighter`, ~13 px × widthScale, alfa ~0.085–0.12)
 *     del color mezcla tinte+acento.
 *  2. Halo estrecho algo más vivo (~42 % del ancho, alfa ~0.13–0.19) del
 *     color interior hacia el brillo del bioma.
 *     Ambos pulsan despacio (~5 s) y se recortan por `progress`.
 *  3. Si no es `reduced`: 3–5 motas deterministas (1.2–2.2 px) que viajan por
 *     la rama con vaivén lateral y se desvanecen en los extremos.
 *
 * No pinta nada (y no toca `ctx`) si: el bioma es `general`, `pts` no tiene
 * al menos 2 puntos finitos, `progress <= 0.01`, `alpha` efectivo es demasiado
 * bajo o la longitud visible es ínfima. Devuelve `true` si llegó a pintar.
 * Contexto o argumentos basura nunca lanzan.
 */
export function drawBiomeAura(
  ctx: CanvasRenderingContext2D | null | undefined,
  pts: ReadonlyArray<Pt> | null | undefined,
  opts?: BiomeAuraOptions | null,
): boolean {
  if (!ctx || typeof ctx !== "object") return false;
  const o: BiomeAuraOptions = opts && typeof opts === "object" ? opts : {};
  const biome = normalizeBiome(o.biome);
  if (biome.key === "general") return false;
  const progress = clamp(fin(o.progress, 0), 0, 1);
  if (progress <= 0.01) return false;
  const baseAlpha = clamp(fin(o.alpha, 1), 0, 1);
  if (baseAlpha <= 0.02) return false;
  if (!Array.isArray(pts) || pts.length < 2) return false;

  /* Polilínea limpia: sólo puntos con x/y finitos (tolera basura). */
  const clean: Pt[] = [];
  const count = Math.min(pts.length, MAX_POINTS);
  for (let i = 0; i < count; i++) {
    const p = pts[i] as Pt | null | undefined;
    if (!p || typeof p !== "object") continue;
    const x = p.x;
    const y = p.y;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    clean.push({ x, y });
  }
  if (clean.length < 2) return false;

  /* Longitudes de arco y recorte por `progress`. */
  const arc: number[] = [0];
  for (let i = 1; i < clean.length; i++) {
    arc.push(arc[i - 1] + Math.hypot(clean[i].x - clean[i - 1].x, clean[i].y - clean[i - 1].y));
  }
  const total = arc[arc.length - 1];
  if (!(total > 0.5) || !Number.isFinite(total)) return false;
  const sCut = progress * total;
  if (sCut < 0.5) return false;
  const vis: Pt[] = [];
  for (let i = 0; i < clean.length; i++) {
    if (arc[i] <= sCut) {
      vis.push(clean[i]);
    } else {
      const a = clean[i - 1];
      const b = clean[i];
      const seg = Math.max(1e-6, arc[i] - arc[i - 1]);
      const f = clamp((sCut - arc[i - 1]) / seg, 0, 1);
      vis.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      break;
    }
  }
  if (vis.length < 2) return false;

  const wScale = clamp(fin(o.widthScale, 1), 0.35, 3);
  const seed = (Number.isFinite(o.seed) ? Math.floor(o.seed as number) : 0) >>> 0;
  const reduced = o.reduced === true;
  const time = reduced ? 0 : fin(o.timeMs, 0);
  const accent = typeof o.accent === "string" ? o.accent : null;
  const color = biomeAuraColor(biome, accent);
  const core = biomeAuraCoreColor(biome, accent);

  /* Pulso lento (~5 s) con fase derivada de la semilla; con reduced, fijo. */
  const phase0 = (seed % 628) / 100;
  const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(time * 0.00125 + phase0);
  const wideW = clamp(BIOME_AURA_WIDTH_PX * wScale * (0.94 + 0.08 * pulse), 4, 44);
  const narrowW = Math.max(1.5, wideW * 0.42);
  /* Alfas dentro de [0.08, 0.2] antes de multiplicar por `alpha`. */
  const wideA = clamp((0.085 + 0.035 * pulse) * baseAlpha, 0, 1);
  const narrowA = clamp((0.13 + 0.06 * pulse) * baseAlpha, 0, 1);

  const trace = (): void => {
    ctx.beginPath();
    ctx.moveTo(vis[0].x, vis[0].y);
    for (let i = 1; i < vis.length; i++) ctx.lineTo(vis[i].x, vis[i].y);
  };

  let painted = false;
  try {
    ctx.save();
  } catch {
    return false;
  }
  try {
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (wideA >= MIN_PAINT_ALPHA) {
      ctx.globalAlpha = wideA;
      ctx.strokeStyle = color;
      ctx.lineWidth = wideW;
      trace();
      ctx.stroke();
      painted = true;
    }
    if (narrowA >= MIN_PAINT_ALPHA) {
      ctx.globalAlpha = narrowA;
      ctx.strokeStyle = core;
      ctx.lineWidth = narrowW;
      trace();
      ctx.stroke();
      painted = true;
    }

    /* Motas: sólo sin movimiento reducido y con opacidad suficiente. */
    if (!reduced && baseAlpha > 0.05 && sCut > 4) {
      const motes = biomeMotes(seed, biome);
      for (const m of motes) {
        const u = fract(m.u0 + time * m.speed);
        const d = u * total;
        if (d > sCut) continue;
        const fade = Math.sin(clamp(u, 0, 1) * Math.PI);
        if (fade < 0.08) continue;
        const a = clamp(m.alpha * fade * baseAlpha, 0, 1);
        if (a < 0.04) continue;
        const at = pointAtArcLocal(clean, arc, d);
        const sway = Math.sin(time * m.wobble + m.phase) * m.sway;
        const mx = at.x - at.ty * sway;
        const my = at.y + at.tx * sway;
        if (!Number.isFinite(mx) || !Number.isFinite(my)) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, TAU);
        ctx.fill();
        painted = true;
      }
    }
  } catch {
    painted = false;
  }
  try {
    ctx.restore();
  } catch {
    // contexto basura: nada que restaurar
  }
  return painted;
}
