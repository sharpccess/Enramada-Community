/**
 * Fondos vivos de escena (inspirados en los de Tropikal Studio).
 *
 * Catálogo de 31 fondos procedurales + «none» (32 entradas) agrupados en 7
 * familias visuales (Cielo y espacio · Agua y aire · Clima · Luz y partículas ·
 * Abstracto y tech · Perspectiva 3D · Escenas). Los 8 ids históricos (`aurora`, `starfield`,
 * `nebula`, `plasma`, `bokeh`, `rain`, `grid`, `bubbles`) siguen siendo válidos
 * en documentos guardados y en la API/JSON de agente; la familia es metadato
 * de agrupación para la UI (submenús por familia).
 *
 * Motor por capas (`backdropKit.ts` + `backdrop*.ts`): el fondo base lo pinta
 * el tema; encima se añaden capas de luz, parallax por profundidad, niebla,
 * partículas y grano fino. Determinista por semilla (tablas precacheadas por
 * `(kind, seed)` reutilizadas en cada fotograma), sin asignaciones por frame en
 * los bucles de dibujo, y con `prefers-reduced-motion` se pinta un fotograma
 * fijo (t = 0).
 */
import { drawFineGrain, kitOf, tableOf, type BackdropDraw } from "./backdropKit";
import { SKY_DRAWS } from "./backdropSky";
import { WATER_DRAWS } from "./backdropWater";
import { WEATHER_DRAWS } from "./backdropWeather";
import { LIGHT_DRAWS } from "./backdropLight";
import { TECH_DRAWS } from "./backdropTech";
import { RETRO3D_DRAWS } from "./backdropRetro3d";
import { SCENE_DRAWS } from "./backdropScenes";

/* ------------------------------------------------------------------ */
/* Catálogo y familias                                                 */
/* ------------------------------------------------------------------ */

export type EnramadaBackdrop =
  | "none"
  | "starfield"
  | "aurora"
  | "nebula"
  | "galaxy"
  | "planets"
  | "bubbles"
  | "waves"
  | "ripples"
  | "petals"
  | "rain"
  | "snow"
  | "storm"
  | "ash"
  | "bokeh"
  | "golddust"
  | "fireflies"
  | "sparks"
  | "grid"
  | "plasma"
  | "tunnel"
  | "hex"
  | "forest"
  | "ocean"
  | "highway"
  | "ridge"
  | "corridor"
  | "dome"
  | "cubes"
  | "mesh"
  | "circuit"
  | "datanet";

export type LivingBackdrop = Exclude<EnramadaBackdrop, "none">;

export type EnramadaBackdropFamily = "sky" | "water" | "weather" | "light" | "tech" | "retro3d" | "scenes";

/** Familias visuales en orden de presentación (submenús de la UI). */
export const ENRAMADA_BACKDROP_FAMILIES: readonly EnramadaBackdropFamily[] = [
  "sky",
  "water",
  "weather",
  "light",
  "tech",
  "retro3d",
  "scenes",
] as const;

export const ENRAMADA_BACKDROP_FAMILY_LABELS: Record<EnramadaBackdropFamily, { es: string; en: string; pt: string; fr: string; de: string }> = {
  sky: { es: "Cielo y espacio", en: "Sky & space", pt: "Céu e espaço", fr: "Ciel et espace", de: "Himmel & Weltraum" },
  water: { es: "Agua y aire", en: "Water & air", pt: "Água e ar", fr: "Eau et air", de: "Wasser & Luft" },
  weather: { es: "Clima", en: "Weather", pt: "Clima", fr: "Climat", de: "Wetter" },
  light: { es: "Luz y partículas", en: "Light & particles", pt: "Luz e partículas", fr: "Lumière et particules", de: "Licht & Partikel" },
  tech: { es: "Abstracto y tech", en: "Abstract & tech", pt: "Abstrato e tech", fr: "Abstrait et tech", de: "Abstrakt & Tech" },
  retro3d: { es: "Perspectiva 3D", en: "3D perspective", pt: "Perspectiva 3D", fr: "Perspective 3D", de: "3D-Perspektive" },
  scenes: { es: "Escenas", en: "Scenes", pt: "Cenas", fr: "Scènes", de: "Szenen" },
};

/** Fondo viviente por familia (en orden de catálogo). `none` no tiene familia. */
const FAMILY_ITEMS: Record<EnramadaBackdropFamily, readonly LivingBackdrop[]> = {
  sky: ["starfield", "aurora", "nebula", "galaxy", "planets"],
  water: ["bubbles", "waves", "ripples", "petals"],
  weather: ["rain", "snow", "storm", "ash"],
  light: ["bokeh", "golddust", "fireflies", "sparks"],
  tech: ["grid", "plasma", "tunnel", "hex"],
  retro3d: ["highway", "ridge", "corridor", "dome", "cubes", "mesh", "circuit", "datanet"],
  scenes: ["forest", "ocean"],
};

/** Todos los fondos vivientes en orden de catálogo (sin «none»). */
export const ENRAMADA_LIVING_BACKDROPS: readonly LivingBackdrop[] = ENRAMADA_BACKDROP_FAMILIES.flatMap((f) => [...FAMILY_ITEMS[f]]);

/** Catálogo completo: «none» primero (compatibilidad) y luego por familias. */
export const ENRAMADA_BACKDROPS: readonly EnramadaBackdrop[] = ["none", ...ENRAMADA_LIVING_BACKDROPS] as const;

/** Familia de cada fondo (`null` para «none»). Tabla id → familia. */
export const ENRAMADA_BACKDROP_FAMILY: Record<EnramadaBackdrop, EnramadaBackdropFamily | null> = (() => {
  const out = { none: null } as Record<EnramadaBackdrop, EnramadaBackdropFamily | null>;
  for (const fam of ENRAMADA_BACKDROP_FAMILIES) {
    for (const bd of FAMILY_ITEMS[fam]) out[bd] = fam;
  }
  return out;
})();

export const ENRAMADA_BACKDROP_LABELS: Record<EnramadaBackdrop, { es: string; en: string; pt: string; fr: string; de: string }> = {
  none: { es: "Ninguno", en: "None", pt: "Nenhum", fr: "Aucun", de: "Keines" },
  starfield: { es: "Estrellas", en: "Starfield", pt: "Estrelas", fr: "Champ d'étoiles", de: "Sternenfeld" },
  aurora: { es: "Aurora", en: "Aurora", pt: "Aurora", fr: "Aurore", de: "Polarlicht" },
  nebula: { es: "Nebulosa", en: "Nebula", pt: "Nebulosa", fr: "Nébuleuse", de: "Nebel" },
  galaxy: { es: "Galaxia", en: "Galaxy", pt: "Galáxia", fr: "Galaxie", de: "Galaxie" },
  planets: { es: "Planetas", en: "Planets", pt: "Planetas", fr: "Planètes", de: "Planeten" },
  bubbles: { es: "Burbujas", en: "Bubbles", pt: "Bolhas", fr: "Bulles", de: "Blasen" },
  waves: { es: "Olas", en: "Waves", pt: "Ondas", fr: "Vagues", de: "Wellen" },
  ripples: { es: "Reflejos", en: "Reflections", pt: "Reflexos", fr: "Reflets", de: "Spiegelungen" },
  petals: { es: "Pétalos", en: "Petals", pt: "Pétalas", fr: "Pétales", de: "Blütenblätter" },
  rain: { es: "Lluvia", en: "Rain", pt: "Chuva", fr: "Pluie", de: "Regen" },
  snow: { es: "Nieve", en: "Snow", pt: "Neve", fr: "Neige", de: "Schnee" },
  storm: { es: "Tormenta", en: "Storm", pt: "Tempestade", fr: "Tempête", de: "Sturm" },
  ash: { es: "Ceniza", en: "Ash", pt: "Cinza", fr: "Cendres", de: "Asche" },
  bokeh: { es: "Bokeh", en: "Bokeh", pt: "Bokeh", fr: "Bokeh", de: "Bokeh" },
  golddust: { es: "Polvo dorado", en: "Golden dust", pt: "Poeira dourada", fr: "Poussière dorée", de: "Goldstaub" },
  fireflies: { es: "Luciérnagas", en: "Fireflies", pt: "Vaga-lumes", fr: "Lucioles", de: "Glühwürmchen" },
  sparks: { es: "Chispas", en: "Sparks", pt: "Faíscas", fr: "Étincelles", de: "Funken" },
  grid: { es: "Rejilla", en: "Grid", pt: "Grade", fr: "Grille", de: "Raster" },
  plasma: { es: "Plasma", en: "Plasma", pt: "Plasma", fr: "Plasma", de: "Plasma" },
  tunnel: { es: "Túnel", en: "Tunnel", pt: "Túnel", fr: "Tunnel", de: "Tunnel" },
  hex: { es: "Hexágonos", en: "Hexagons", pt: "Hexágonos", fr: "Hexagones", de: "Sechsecke" },
  forest: { es: "Niebla de bosque", en: "Forest mist", pt: "Névoa da floresta", fr: "Brume de forêt", de: "Waldnebel" },
  ocean: { es: "Fondo marino", en: "Deep sea", pt: "Fundo marinho", fr: "Fond marin", de: "Tiefsee" },
  highway: { es: "Autopista", en: "Highway", pt: "Rodovia", fr: "Autoroute", de: "Autobahn" },
  ridge: { es: "Cordillera", en: "Ridge", pt: "Cordilheira", fr: "Crête", de: "Bergkamm" },
  corridor: { es: "Pasillo", en: "Corridor", pt: "Corredor", fr: "Couloir", de: "Korridor" },
  dome: { es: "Domo", en: "Dome", pt: "Domo", fr: "Dôme", de: "Kuppel" },
  cubes: { es: "Cubos", en: "Cubes", pt: "Cubos", fr: "Cubes", de: "Würfel" },
  mesh: { es: "Malla", en: "Mesh", pt: "Malha", fr: "Maillage", de: "Netz" },
  circuit: { es: "Circuito", en: "Circuit", pt: "Circuito", fr: "Circuit", de: "Schaltung" },
  datanet: { es: "Red de datos", en: "Data network", pt: "Rede de dados", fr: "Réseau de données", de: "Datennetz" },
};

export interface BackdropFamilyGroup {
  family: EnramadaBackdropFamily;
  label: { es: string; en: string; pt: string; fr: string; de: string };
  items: EnramadaBackdrop[];
}

/** Agrupación lista para la UI: familias en orden con sus fondos y etiquetas. */
export const ENRAMADA_BACKDROP_GROUPS: readonly BackdropFamilyGroup[] = ENRAMADA_BACKDROP_FAMILIES.map((family) => ({
  family,
  label: ENRAMADA_BACKDROP_FAMILY_LABELS[family],
  items: [...FAMILY_ITEMS[family]],
}));

export function isEnramadaBackdrop(v: unknown): v is EnramadaBackdrop {
  return typeof v === "string" && (ENRAMADA_BACKDROPS as readonly string[]).includes(v);
}

export function isEnramadaBackdropFamily(v: unknown): v is EnramadaBackdropFamily {
  return typeof v === "string" && (ENRAMADA_BACKDROP_FAMILIES as readonly string[]).includes(v);
}

/** Familia visual de un fondo (`null` para «none» o valores inválidos). */
export function backdropFamilyOf(kind: unknown): EnramadaBackdropFamily | null {
  return isEnramadaBackdrop(kind) ? ENRAMADA_BACKDROP_FAMILY[kind] : null;
}

/** Fondos vivientes de una familia (sin «none»); vacío si la familia no existe. */
export function backdropsOfFamily(family: unknown): EnramadaBackdrop[] {
  return isEnramadaBackdropFamily(family) ? [...FAMILY_ITEMS[family]] : [];
}

/* ------------------------------------------------------------------ */
/* Paleta y motor de dibujo                                            */
/* ------------------------------------------------------------------ */

export interface BackdropPalette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  accent: string;
  pollen: string;
  firefly: string;
  energyGlow: string;
  energyTail: string;
  spark: string;
  flower: string;
  boltGlow: string;
  textMain: string;
  textureKey?: string;
}

const BACKDROP_DRAWS: Record<LivingBackdrop, BackdropDraw> = {
  ...SKY_DRAWS,
  ...WATER_DRAWS,
  ...WEATHER_DRAWS,
  ...LIGHT_DRAWS,
  ...TECH_DRAWS,
  ...RETRO3D_DRAWS,
  ...SCENE_DRAWS,
};

/**
 * Pinta las capas del fondo vivo sobre el fondo base ya dibujado (gradiente
 * del tema). `w`/`h` son la escena; con `reduced` se pinta el fotograma fijo
 * t = 0 (determinista). Reutiliza tablas por `(kind, seed)` entre fotogramas.
 */
export function drawLivingGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  pal: BackdropPalette,
): void {
  if (!ctx || !(Number.isFinite(w) && Number.isFinite(h) && w >= 2 && h >= 2)) return;
  const sd = Number.isFinite(seed) ? Math.floor(seed) : 0;
  const kit = kitOf(pal);
  ctx.save();
  try {
    drawFineGrain(ctx, w, h, tableOf("grain", sd, 1), kit);
  } finally {
    ctx.restore();
  }
}

export function drawLivingBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  kind: EnramadaBackdrop | undefined,
  timeMs: number,
  seed: number,
  reduced: boolean,
  pal: BackdropPalette,
  grain = true,
): void {
  if (!kind || kind === "none" || !ctx || !(Number.isFinite(w) && Number.isFinite(h) && w >= 2 && h >= 2)) return;
  if (!Object.prototype.hasOwnProperty.call(BACKDROP_DRAWS, kind)) return;
  const draw = BACKDROP_DRAWS[kind];
  if (!draw) return;
  const t = reduced ? 0 : Number.isFinite(timeMs) ? timeMs : 0;
  const sd = Number.isFinite(seed) ? Math.floor(seed) : 0;
  const kit = kitOf(pal);
  ctx.save();
  try {
    draw(ctx, w, h, t, sd, kit, !!reduced);
    /* Capa común de grano fino (determinista por semilla). */
    if (grain) drawFineGrain(ctx, w, h, tableOf("grain", sd, 1), kit);
  } finally {
    ctx.restore();
  }
}
