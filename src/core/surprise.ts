/**
 * «Sorpréndeme» — elección inteligente de escena (tema × fondo vivo × semilla).
 *
 * Módulo PURO (sin React, DOM ni tienda): el host le pasa la escena actual, el
 * tipo de sorteo («both» cambia tema + fondo + semilla; «theme» sólo el tema;
 * «backdrop» sólo el fondo), las últimas combinaciones usadas y un generador
 * aleatorio (`Math.random` por defecto, inyectable para tests deterministas).
 *
 * Reglas de la elección:
 *   - Nunca devuelve la escena actual: «both» cambia tema Y fondo; «theme» y
 *     «backdrop» cambian sólo su dimensión y conservan la otra y la semilla.
 *   - Evita repetir las últimas combinaciones (`SURPRISE_RECENT_MAX` = 5): se
 *     intenta primero con la ventana completa y, sólo si no queda ninguna
 *     combinación válida, se va olvidando lo más antiguo (nunca devuelve una
 *     repetición si existe alternativa).
 *   - Evita pares de poco contraste con `surpriseContrastOk(theme, backdrop)`:
 *     los temas oscuros y vivos (neón/espaciales) admiten fondos vivos; los
 *     sobrios (bosque/cobre/solaris) sólo hasta fondos «vivos» medios; los
 *     editoriales (tinta/pizarra) sólo fondos sobrios.
 *   - Determinista dado `rng`: enumera las combinaciones válidas en orden
 *     canónico y elige una con `Math.floor(rng() * pool.length)`.
 *   - «both» propone una semilla nueva aleatoria (`randomEnramadaSeed`, Web
 *     Crypto si existe; inyectando `rng` queda determinista para pruebas) y
 *     distinta de la actual; «theme»/«backdrop» devuelven la semilla actual.
 */
import { ENRAMADA_BACKDROPS, isEnramadaBackdrop, type EnramadaBackdrop } from "./backdrops";
import {
  ENRAMADA_DEFAULT_SEED,
  ENRAMADA_THEMES,
  isEnramadaTheme,
  randomEnramadaSeed,
  type EnramadaThemeName,
} from "./model";

export type SurpriseKind = "both" | "theme" | "backdrop";
export type SurpriseRng = () => number;

/** Clave de localStorage donde el host recuerda las últimas combinaciones sorteadas. */
export const SURPRISE_RECENT_KEY = "enramada.surprise.recent";
/** Ventana de combinaciones recientes que se evita repetir (las últimas 5). */
export const SURPRISE_RECENT_MAX = 5;
/** Margen mínimo de contraste tema ↔ fondo exigido por `surpriseContrastOk`. */
export const SURPRISE_MIN_CONTRAST = 1;

/** Audacia cromática de cada tema: 2 vivos, 1 sobrios, 0 editoriales. */
export type SurpriseThemeBoldness = 0 | 1 | 2;
/** Estridencia del fondo vivo: 0 ninguno, 1 sobrio, 2 vivo, 3 intenso. */
export type SurpriseBackdropLoudness = 0 | 1 | 2 | 3;

export const SURPRISE_THEME_BOLDNESS: Record<EnramadaThemeName, SurpriseThemeBoldness> = {
  neon: 2,
  aurora: 2,
  plasma: 2,
  abisal: 2,
  nebulosa: 2,
  espectro: 2,
  tormenta: 2,
  prisma: 2,
  bosque: 1,
  cobre: 1,
  solaris: 1,
  tinta: 0,
  pizarra: 0,
  consejo: 1,
  fintech: 1,
  editorial: 0,
  rejilla: 2,
  mecha: 1,
  alien: 2,
  halloween: 2,
  navidad: 2,
  amor: 1,
  guerra: 2,
  terror: 1,
  alegria: 2,
  fiesta: 2,
  accion: 2,
  muertos: 1,
};

export const SURPRISE_BACKDROP_LOUDNESS: Record<EnramadaBackdrop, SurpriseBackdropLoudness> = {
  none: 0,
  /* Familia Cielo y espacio */
  starfield: 1,
  aurora: 2,
  nebula: 3,
  galaxy: 2,
  planets: 2,
  /* Familia Agua y aire */
  bubbles: 2,
  waves: 1,
  ripples: 1,
  petals: 2,
  /* Familia Clima */
  rain: 1,
  snow: 1,
  storm: 2,
  ash: 1,
  /* Familia Luz y partículas */
  bokeh: 1,
  golddust: 1,
  fireflies: 1,
  sparks: 2,
  /* Familia Abstracto y tech */
  grid: 1,
  plasma: 3,
  tunnel: 2,
  hex: 2,
  /* Familia Perspectiva 3D */
  highway: 2,
  ridge: 2,
  corridor: 2,
  dome: 2,
  cubes: 2,
  mesh: 2,
  circuit: 2,
  datanet: 2,
  /* Familia Escenas */
  forest: 1,
  ocean: 1,
};

/**
 * Tabla de contraste tema ↔ fondo vivo: un par es compatible cuando la audacia
 * del tema más el margen mínimo alcanza la estridencia del fondo. Así los temas
 * vivos (2) admiten cualquier fondo (hasta 3), los sobrios (1) hasta los vivos
 * medios (2: burbujas, aurora) y los editoriales (0) sólo fondos sobrios (≤ 1).
 */
export function surpriseContrastOk(theme: string, backdrop: string): boolean {
  if (!isEnramadaTheme(theme) || !isEnramadaBackdrop(backdrop)) return false;
  return SURPRISE_THEME_BOLDNESS[theme] + SURPRISE_MIN_CONTRAST >= SURPRISE_BACKDROP_LOUDNESS[backdrop];
}

/** Escena de partida: tema y fondo actuales (y semilla opcional). */
export interface SurpriseCurrent {
  theme: string;
  backdrop?: string;
  seed?: number;
}

/** Resultado del sorteo: escena propuesta + qué dimensiones cambian. */
export interface SurprisePick {
  kind: SurpriseKind;
  theme: EnramadaThemeName;
  backdrop: EnramadaBackdrop;
  /** Semilla propuesta («both»: nueva; «theme»/«backdrop»: la actual, sin tocar). */
  seed: number | undefined;
  themeChanged: boolean;
  backdropChanged: boolean;
  seedChanged: boolean;
  /** Clave de la combinación resultante (`tema|fondo`) para la lista de recientes. */
  key: string;
}

/** Clave canónica de una combinación tema × fondo para la lista de recientes. */
export function surpriseKey(theme: string, backdrop: string): string {
  return `${theme}|${backdrop}`;
}

/** Normaliza la lista de recientes: textos no vacíos, sin duplicados, últimos `max`. */
export function cleanSurpriseRecent(recent: unknown, max: number = SURPRISE_RECENT_MAX): string[] {
  const list: string[] = [];
  const raw = Array.isArray(recent) ? recent : [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const key = item.trim();
    if (!key || key.length > 64) continue;
    const at = list.indexOf(key);
    if (at >= 0) list.splice(at, 1);
    list.push(key);
  }
  const cap = Math.max(0, Math.floor(Number.isFinite(max) ? max : SURPRISE_RECENT_MAX));
  return cap > 0 ? list.slice(-cap) : [];
}

/** Añade una combinación a la lista de recientes (sin duplicar, tope `max`). */
export function pushSurpriseRecent(recent: unknown, key: string, max: number = SURPRISE_RECENT_MAX): string[] {
  const raw = Array.isArray(recent) ? recent : [];
  if (typeof key !== "string" || !key.trim()) return cleanSurpriseRecent(raw, max);
  return cleanSurpriseRecent([...raw, key.trim()], max);
}

/**
 * Sortea una escena nueva. `opts`: "both" (por defecto) | "theme" | "backdrop".
 * `options.allowNoneBackdrop` (por defecto true) incluye «sin fondo» (`none`)
 * entre los fondos posibles; los mapas generados lo pasan a false para no
 * nacer nunca con fondo vacío. Devuelve `null` si no existe ninguna
 * combinación con cambio posible.
 */
export function pickSurprise(
  current: SurpriseCurrent,
  opts: SurpriseKind = "both",
  recent: readonly string[] = [],
  rng?: SurpriseRng,
  options: { allowNoneBackdrop?: boolean } = {},
): SurprisePick | null {
  const kind: SurpriseKind = opts === "theme" || opts === "backdrop" ? opts : "both";
  const allowNone = options.allowNoneBackdrop !== false;
  const cur = current && typeof current === "object" ? current : ({} as Partial<SurpriseCurrent>);
  const curTheme = isEnramadaTheme(cur.theme) ? (cur.theme as EnramadaThemeName) : null;
  const curBackdrop: EnramadaBackdrop = isEnramadaBackdrop(cur.backdrop) ? cur.backdrop : "none";
  const curSeed = typeof cur.seed === "number" && Number.isFinite(cur.seed) ? cur.seed : undefined;
  const changeTheme = kind === "both" || kind === "theme";
  const changeBackdrop = kind === "both" || kind === "backdrop";

  /* «Sólo tema» conserva el fondo actual; «sólo fondo» conserva el tema actual. */
  const themeChoices: readonly EnramadaThemeName[] =
    kind === "backdrop" ? (curTheme ? [curTheme] : []) : ENRAMADA_THEMES;
  const backdropChoices: readonly EnramadaBackdrop[] =
    kind === "theme"
      ? [curBackdrop]
      : ENRAMADA_BACKDROPS.filter((b) => allowNone || b !== "none");

  const candidates: { theme: EnramadaThemeName; backdrop: EnramadaBackdrop; key: string }[] = [];
  for (const theme of themeChoices) {
    if (changeTheme && curTheme !== null && theme === curTheme) continue;
    for (const backdrop of backdropChoices) {
      if (changeBackdrop && backdrop === curBackdrop) continue;
      if (!surpriseContrastOk(theme, backdrop)) continue;
      candidates.push({ theme, backdrop, key: surpriseKey(theme, backdrop) });
    }
  }
  if (candidates.length === 0) return null;

  /* Evita las últimas combinaciones; si la ventana completa las agota, se
   * olvida lo más antiguo antes que devolver una repetición. */
  const recentKeys = cleanSurpriseRecent(recent, SURPRISE_RECENT_MAX);
  let pool = candidates;
  for (let window = recentKeys.length; window >= 0; window--) {
    const avoid = new Set(window > 0 ? recentKeys.slice(-window) : []);
    const next = candidates.filter((c) => !avoid.has(c.key));
    if (next.length > 0) {
      pool = next;
      break;
    }
  }

  const pickRng = typeof rng === "function" ? rng : Math.random;
  const rawRng = pickRng();
  const r = typeof rawRng === "number" && Number.isFinite(rawRng) ? Math.min(0.999999999, Math.max(0, rawRng)) : 0;
  const chosen = pool[Math.min(pool.length - 1, Math.floor(r * pool.length))];

  const seedChanged = kind === "both";
  /* Sin `rng` inyectado la semilla es aleatoria de verdad (Web Crypto);
   * con `rng` explícito se deriva de él para pruebas deterministas. */
  const seed = seedChanged
    ? randomEnramadaSeed(curSeed ?? ENRAMADA_DEFAULT_SEED, typeof rng === "function" ? pickRng : undefined)
    : curSeed;
  return {
    kind,
    theme: chosen.theme,
    backdrop: chosen.backdrop,
    seed,
    themeChanged: curTheme === null || chosen.theme !== curTheme,
    backdropChanged: chosen.backdrop !== curBackdrop,
    seedChanged,
    key: chosen.key,
  };
}
