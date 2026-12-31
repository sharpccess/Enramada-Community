/**
 * Catálogo de formas vectoriales, señalética y emojis portado de Tropikal
 * Studio a Enramada (módulo puro y determinista, sin DOM ni red).
 */
import { SAFETY_ICONS, SAFETY_ICON_CATEGORY_LABELS, SAFETY_ICONS_MIN, type SafetyIcon, type SafetyIconCategory } from "./sceneSafetyIcons";
import { shapeSpecOf, shapeSvgOf } from "./sceneShapePaint";

export type LocalizedText = { es: string; en: string };
type Mode = "games" | "apps";
const L = (es: string, en: string): LocalizedText => ({ es, en });

/* ------------------------------------------------------------------ familias */

export const SHAPE_FAMILIES = [
  "basic",
  "hazards",
  "zones",
  "hud",
  "arrows",
  "flow",
  "stars",
  "callouts",
  "math",
  "safety",
  "nature",
  "props",
  "characters",
  "scenes",
  "emoji",
] as const;
export type ShapeFamily = (typeof SHAPE_FAMILIES)[number];

/** Colecciones visibles en la galería. Las nueve primeras son abstractas;
 * `emoji` es la colección de emojis insertados como caja de texto. */
export const SHAPE_FAMILY_LABELS: Record<ShapeFamily, LocalizedText> = {
  basic: L("Formas básicas", "Basic shapes"),
  hazards: L("Bloques y picos", "Blocks & spikes"),
  zones: L("Zonas y encuadre", "Zones & framing"),
  hud: L("Interfaz", "Interface"),
  arrows: L("Flechas", "Arrows"),
  flow: L("Diagrama de flujo", "Flowchart"),
  stars: L("Estrellas y cintas", "Stars & ribbons"),
  callouts: L("Llamadas", "Callouts"),
  math: L("Matemáticas", "Math"),
  safety: L("Seguridad", "Safety"),
  nature: L("Naturaleza", "Nature"),
  props: L("Objetos", "Objects"),
  characters: L("Personajes", "Characters"),
  scenes: L("Escenarios", "Scenes"),
  emoji: L("Emojis diversos", "Misc emojis"),
};

/** Recuento mínimo de vectores del catálogo: si baja, la galería perdió
 * formas por el camino (lo comprueban la propia galería y las sondas). */
export const SHAPE_MIN_VECTORS = 55;

export type ShapeKind = "vector" | "emoji" | "prefab" | "safety";
export const SHAPE_KIND_LABELS: Record<ShapeGroup, LocalizedText> = {
  vector: L("Vectores editables", "Editable vectors"),
  emoji: L("Emojis", "Emojis"),
  prefab: L("Prefabs jugables", "Playable prefabs"),
  safety: L("Señalética SVG", "SVG signage"),
};
export type ShapeGroup = "vector" | "emoji" | "prefab" | "safety";

/** Rótulos de los grupos PLEGABLES de la galería (una sola lista con
 * contador al lado: «Vectoriales (106)»). Se separan de `SHAPE_KIND_LABELS`
 * porque allí el texto describe el tipo dentro del índice de Recursos; aquí
 * es la cabecera del grupo que se abre y se pliega. */
export const SHAPE_GROUP_LABELS: Record<ShapeGroup, LocalizedText> = {
  vector: L("Vectoriales", "Vectors"),
  safety: L("Seguridad", "Safety"),
  emoji: L("Emojis", "Emojis"),
  prefab: L("Prefabs jugables", "Playable prefabs"),
};

/* ------------------------------------------------------------------ vectores */

export type VectorShapeKind =
  | "rect"
  | "rounded"
  | "ellipse"
  | "triangle"
  | "diamond"
  | "star"
  | "line"
  | "arrow"
  | "slab"
  | "spike"
  | "zone"
  | "camera"
  | "panel"
  | "button"
  | "pill"
  /* Rectángulos y básicas */
  | "rect-snip"
  | "rect-round-one"
  | "rect-frame"
  | "rect-plaque"
  | "rect-tag"
  | "pentagon"
  | "hexagon"
  | "heptagon"
  | "octagon"
  | "decagon"
  | "triangle-right"
  | "parallelogram"
  | "trapezoid"
  | "cross"
  | "moon"
  | "heart"
  | "cloud"
  | "bolt"
  | "teardrop"
  | "half-frame"
  | "shape-l"
  | "cube"
  | "cylinder"
  | "can"
  | "donut"
  | "arc"
  | "pie"
  | "cone"
  /* Flechas */
  | "arrow-left"
  | "arrow-up"
  | "arrow-down"
  | "arrow-double"
  | "arrow-quad"
  | "arrow-bent"
  | "arrow-curved"
  | "arrow-u"
  | "arrow-chevron"
  | "arrow-pentagon"
  | "arrow-notched"
  | "arrow-strip"
  | "arrow-circular"
  | "arrow-callout"
  /* Diagrama de flujo */
  | "flow-document"
  | "flow-stored"
  | "flow-storage"
  | "flow-manual-input"
  | "flow-manual-op"
  | "flow-prep"
  | "flow-predefined"
  | "flow-offpage"
  | "flow-delay"
  | "flow-display"
  | "flow-merge"
  | "flow-sort"
  /* Estrellas y cintas */
  | "star-4"
  | "star-6"
  | "star-7"
  | "star-8"
  | "star-10"
  | "star-12"
  | "star-16"
  | "star-24"
  | "ribbon"
  | "ribbon-curved"
  | "wave"
  | "wave-double"
  | "scroll-v"
  | "scroll-h"
  /* Llamadas */
  | "callout-rect"
  | "callout-round"
  | "callout-oval"
  | "callout-cloud"
  | "callout-line1"
  | "callout-line2"
  | "callout-line3"
  | "callout-accent"
  | "callout-borderless"
  /* Matemáticas */
  | "math-times"
  | "math-divide"
  | "math-equal"
  | "math-notequal"
  /* Naturaleza */
  | "tree"
  | "palm"
  | "leaf"
  | "flower"
  | "sun"
  | "mountain"
  | "cactus"
  | "mushroom"
  | "bush"
  | "clover"
  | "butterfly"
  /* Objetos */
  | "house"
  | "rocket"
  | "car"
  | "gift"
  | "book"
  | "mug"
  | "bulb"
  | "key"
  | "chest"
  | "gear"
  | "umbrella"
  | "clock"
  /* Personajes */
  | "robot"
  | "astronaut"
  | "cat"
  | "owl"
  | "wizard"
  | "knight"
  | "explorer"
  | "ghost"
  | "fairy"
  | "penguin"
  | "monster"
  /* Escenarios */
  | "castle"
  | "island"
  | "city"
  | "bridge"
  | "camp"
  | "planet"
  | "factory"
  | "beach"
  | "road"
  | "building"
  | "lighthouse"
  /* Polígono dibujado por el usuario (no aparece en la galería) */
  | "custom-polygon";

export interface ShapeTheme {
  id: string;
  name: LocalizedText;
  fill: string;
  stroke: string;
}

/** Variantes de color/tema: la tarjeta y la inserción comparten la misma
 * muestra, así lo que se ve es exactamente lo que se coloca. */
export const SHAPE_THEMES: readonly ShapeTheme[] = [
  { id: "tropical", name: L("Tropical", "Tropical"), fill: "#14b8a6", stroke: "#5eead4" },
  { id: "sol", name: L("Sol", "Sun"), fill: "#f59e0b", stroke: "#fde68a" },
  { id: "pixel", name: L("Pixel", "Pixel"), fill: "#8b5cf6", stroke: "#c4b5fd" },
  { id: "hielo", name: L("Hielo", "Ice"), fill: "#38bdf8", stroke: "#bae6fd" },
  { id: "neutro", name: L("Neutro", "Neutral"), fill: "#475569", stroke: "#cbd5e1" },
] as const;

export const DEFAULT_SHAPE_THEME = SHAPE_THEMES[0].id;

export function shapeThemeOf(id: string | null | undefined): ShapeTheme {
  return SHAPE_THEMES.find((theme) => theme.id === id) ?? SHAPE_THEMES[0];
}

export interface VectorShape {
  kind: "vector";
  id: string;
  family: ShapeFamily;
  shape: VectorShapeKind;
  name: LocalizedText;
  description: LocalizedText;
  tags: string[];
  w: number;
  h: number;
  radius: number;
  layer: "background" | "objects" | "hud";
  /** Texto de la figura (botón y etiqueta HUD). */
  text?: LocalizedText;
  /** Trazo discontinuo (zonas y conectores). */
  dash?: boolean;
  /** Opacidad inicial 0..1; el inspector la conserva como `opacity`. */
  opacity?: number;
  /** Modos donde la figura tiene sentido (el resto del catálogo es games). */
  modes: Mode[];
}

/** Emoji de la colección «Emojis diversos».
 *
 * No se pinta como geometría: `insertShapeItem` lo convierte en una caja de
 * texto (`label`) grande con el glifo en `text`. Los campos `shape`, `layer` y
 * `text` existen para que el índice de Recursos pueda tratar cualquier
 * `ShapeItem` sin ramas nuevas; `shape` nunca llega a `properties.shape`.
 */
export interface EmojiShape {
  kind: "emoji";
  id: string;
  family: "emoji";
  name: LocalizedText;
  description: LocalizedText;
  tags: string[];
  /** Glifo real que se escribe en la caja de texto. */
  glyph: string;
  /** Compatibilidad de índice: un emoji nunca se pinta como figura. */
  shape?: never;
  layer: "objects";
  /** Mismo glifo, en el formato de texto localizado del catálogo. */
  text: LocalizedText;
  /** Caja cuadrada y cuerpo de letra grande al insertar. */
  w: number;
  h: number;
  fontSize: number;
  modes: Mode[];
}

/** Icono de la colección propia «Seguridad» (S23.SG1).
 *
 * El SVG viaja EN LÍNEA en el set (`lib/safetyIcons.ts`) y al insertarse se
 * convierte en un objeto-imagen normal (`properties.src` = data URL): se pinta
 * en editor, Probar, vista previa y export sin código especial en los
 * diseñadores, y se selecciona, mueve, escala y exporta como cualquier otro
 * elemento del lienzo. `shape` y `text` existen como `never` para que el
 * índice de Recursos trate cualquier `ShapeItem` sin ramas nuevas.
 */
export interface SafetyShape {
  kind: "safety";
  id: string;
  family: "safety";
  /** Icono del set propio: única fuente del SVG. */
  icon: SafetyIcon;
  name: LocalizedText;
  description: LocalizedText;
  tags: string[];
  category: SafetyIconCategory;
  /** Mismo SVG del icono, expuesto para búsqueda e inserción. */
  svg: string;
  /** Compatibilidad de índice: un icono nunca se pinta como figura. */
  shape?: never;
  layer: "objects";
  /** Compatibilidad de índice: un icono nunca se pinta como texto. */
  text?: never;
  w: number;
  h: number;
  modes: Mode[];
}

const V = (
  id: string,
  shape: VectorShapeKind,
  family: ShapeFamily,
  es: string,
  en: string,
  descEs: string,
  descEn: string,
  w: number,
  h: number,
  extra: Partial<VectorShape> = {},
  aliases: readonly string[] = [],
): VectorShape => ({
  kind: "vector",
  id,
  family,
  shape,
  name: L(es, en),
  description: L(descEs, descEn),
  tags: [es, en, shape, family, ...aliases],
  w,
  h,
  radius: 0,
  layer: "objects",
  modes: ["games"],
  ...extra,
});

/** La mayoría de formas nuevas sirven igual en escenas y en pantallas. */
const BOTH: Mode[] = ["games", "apps"];

/** Vectores del catálogo. Los primeros son formas neutras; los de zona y HUD
 * llevan su capa para que nazcan en el lugar correcto del lienzo. */
export const VECTOR_SHAPES: readonly VectorShape[] = [
  V("shape-rect", "rect", "basic", "Rectángulo", "Rectangle",
    "Bloque recto de color con borde. Decoración o base de una composición.",
    "Straight colored block with border. Decoration or base of a composition.",
    160, 96, { modes: ["games", "apps"] }),
  V("shape-rounded", "rounded", "basic", "Rectángulo redondeado", "Rounded rectangle",
    "Rectángulo con esquinas redondeadas; el radio se edita en Propiedades.",
    "Rectangle with rounded corners; the radius is edited in Properties.",
    192, 112, { radius: 16, modes: ["games", "apps"] }),
  V("shape-ellipse", "ellipse", "basic", "Elipse", "Ellipse",
    "Círculo u óvalo perfecto para focos, sombras o botones circulares.",
    "Perfect circle or oval for highlights, shadows or round buttons.",
    120, 120, { modes: ["games", "apps"] }),
  V("shape-triangle", "triangle", "basic", "Triángulo", "Triangle",
    "Triángulo recto de vértice arriba, útil para flechas de suelo y avisos.",
    "Upright triangle, useful for floor arrows and warnings.",
    120, 104, { modes: ["games", "apps"] }),
  V("shape-diamond", "diamond", "basic", "Rombo", "Diamond",
    "Rombo para marcadores de objetivo y piezas isométricas.",
    "Diamond for objective markers and isometric pieces.",
    112, 112, { modes: ["games", "apps"] }),
  V("shape-star", "star", "basic", "Estrella", "Star",
    "Estrella de cinco puntas para recompensas y decoración.",
    "Five-point star for rewards and decoration.",
    120, 114, { modes: ["games", "apps"] }),
  V("shape-line", "line", "basic", "Conector", "Connector",
    "Línea recta entre dos puntos para rutas, caminos o uniones.",
    "Straight line between two points for routes, paths or links.",
    240, 24, { dash: true, modes: ["games", "apps"] }),
  V("shape-arrow", "arrow", "basic", "Flecha", "Arrow",
    "Flecha con punta: dirección de salida, impulso o flujo.",
    "Arrow with head: exit direction, impulse or flow.",
    200, 64, { modes: ["games", "apps"] }),
  V("shape-slab", "slab", "hazards", "Losa visual", "Visual slab",
    "Losa decorativa. NO es sólida: para pisarla usa la plataforma jugable.",
    "Decorative slab. NOT solid: use the playable platform to stand on it.",
    240, 28, { radius: 6 }),
  V("shape-spike", "spike", "hazards", "Pincho visual", "Visual spike",
    "Pincho de adorno. NO hace daño: el peligro real es el prefab de pincho.",
    "Decorative spike. Does NOT damage: the real hazard is the spike prefab.",
    48, 36),
  V("shape-zone", "zone", "zones", "Banda de zona", "Zone band",
    "Banda punteada para señalar un área; es visual, no activa reglas.",
    "Dashed band to mark an area; visual only, triggers no rules.",
    320, 120, { dash: true, layer: "background", opacity: 0.5 }),
  V("shape-camera", "camera", "zones", "Marco de cámara", "Camera frame",
    "Marco de referencia para componer el encuadre; la cámara que sigue al jugador es un prefab.",
    "Reference frame to compose the shot; the camera that follows the player is a prefab.",
    240, 160, { layer: "hud" }),
  V("shape-panel", "panel", "hud", "Panel HUD", "HUD panel",
    "Panel redondeado para agrupar marcadores dentro del juego.",
    "Rounded panel to group in-game readouts.",
    280, 160, { radius: 12, layer: "hud", opacity: 0.92 }),
  V("shape-button", "button", "hud", "Botón", "Button",
    "Botón redondeado con texto editable: menús, pausa y acciones táctiles.",
    "Rounded button with editable text: menus, pause and touch actions.",
    200, 56, { radius: 14, layer: "hud", text: L("Jugar", "Play") }),
  V("shape-pill", "pill", "hud", "Etiqueta", "Label pill",
    "Etiqueta compacta para puntos, vidas o estados.",
    "Compact label for score, lives or states.",
    128, 32, { radius: 16, layer: "hud", text: L("PUNTOS", "SCORE") }),

  
  V("shape-square", "rect", "basic", "Cuadrado", "Square",
    "Cuadrado exacto para fichas, iconos y marcos de composición.",
    "Exact square for tiles, icons and composition frames.",
    120, 120, { modes: BOTH }, ["cuadrado", "square", "ficha", "tile"]),
  V("shape-rect-snip", "rect-snip", "basic", "Rectángulo con esquina recortada", "Snip corner rectangle",
    "Rectángulo con una esquina cortada en diagonal; etiquetas y tarjetas.",
    "Rectangle with one corner cut off; tags and cards.",
    176, 112, { modes: BOTH }, ["recorte", "snip", "esquina", "corner", "etiqueta"]),
  V("shape-rect-round-one", "rect-round-one", "basic", "Rectángulo con una esquina redondeada", "Round single corner rectangle",
    "Rectángulo con una sola esquina curva; el radio se edita en Propiedades.",
    "Rectangle with a single curved corner; the radius is edited in Properties.",
    176, 112, { radius: 20, modes: BOTH }, ["esquina redondeada", "corner", "rounded"]),
  V("shape-rect-frame", "rect-frame", "basic", "Marco", "Frame",
    "Marco hueco de doble borde para enmarcar zonas o retratos.",
    "Hollow double-border frame for highlighting areas or portraits.",
    176, 128, { radius: 4, modes: BOTH }, ["marco", "frame", "borde", "border"]),
  V("shape-rect-plaque", "rect-plaque", "basic", "Cartel", "Plaque",
    "Cartel con los lados curvados hacia fuera, tipo placa o letrero.",
    "Plaque with outward-curved sides, like a sign or panel.",
    192, 104, { modes: BOTH }, ["cartel", "plaque", "letrero", "sign"]),
  V("shape-rect-tag", "rect-tag", "basic", "Etiqueta rectangular", "Rectangular tag",
    "Etiqueta con punta a la derecha, para precios o nombres.",
    "Tag with a pointed right end, for prices or names.",
    176, 96, { modes: BOTH }, ["etiqueta", "tag", "precio", "price"]),
  V("shape-pentagon", "pentagon", "basic", "Pentágono", "Pentagon",
    "Pentágono regular con vértice arriba.",
    "Regular pentagon with a top vertex.",
    120, 114, { modes: BOTH }, ["pentagono", "pentagon", "cinco"]),
  V("shape-hexagon", "hexagon", "basic", "Hexágono", "Hexagon",
    "Hexágono regular de lados planos; panales y mapas de fichas.",
    "Regular flat-sided hexagon; hives and tile maps.",
    128, 112, { modes: BOTH }, ["hexagono", "hexagon", "panal", "honeycomb"]),
  V("shape-heptagon", "heptagon", "basic", "Heptágono", "Heptagon",
    "Heptágono regular de siete lados.",
    "Regular seven-sided heptagon.",
    124, 116, { modes: BOTH }, ["heptagono", "heptagon", "siete"]),
  V("shape-octagon", "octagon", "basic", "Octágono", "Octagon",
    "Octágono regular, como las señales de stop.",
    "Regular octagon, like stop signs.",
    120, 120, { modes: BOTH }, ["octagono", "octagon", "ocho", "stop"]),
  V("shape-decagon", "decagon", "basic", "Decágono", "Decagon",
    "Decágono regular de diez lados.",
    "Regular ten-sided decagon.",
    124, 120, { modes: BOTH }, ["decagono", "decagon", "diez"]),
  V("shape-triangle-right", "triangle-right", "basic", "Triángulo rectángulo", "Right triangle",
    "Triángulo con ángulo recto abajo a la izquierda.",
    "Triangle with the right angle at the bottom left.",
    116, 104, { modes: BOTH }, ["triangulo rectangulo", "right triangle", "escuadra"]),
  V("shape-parallelogram", "parallelogram", "basic", "Paralelogramo", "Parallelogram",
    "Paralelogramo inclinado para datos y bandas.",
    "Slanted parallelogram for data and bands.",
    176, 96, { modes: BOTH }, ["paralelogramo", "parallelogram", "datos", "data"]),
  V("shape-trapezoid", "trapezoid", "basic", "Trapecio", "Trapezoid",
    "Trapecio de base ancha para embudos y bases.",
    "Wide-base trapezoid for funnels and bases.",
    168, 104, { modes: BOTH }, ["trapecio", "trapezoid", "embudo", "funnel"]),
  V("shape-cross", "cross", "basic", "Cruz", "Cross",
    "Cruz o signo más grueso para marcar, curar o sumar.",
    "Thick cross or plus sign to mark, heal or add.",
    120, 120, { modes: BOTH }, ["cruz", "cross", "mas", "plus", "curar", "heal"]),
  V("shape-moon", "moon", "basic", "Luna", "Moon",
    "Luna creciente para noches, magia o estados.",
    "Crescent moon for nights, magic or states.",
    120, 120, { modes: BOTH }, ["luna", "moon", "creciente", "crescent", "noche"]),
  V("shape-heart", "heart", "basic", "Corazón", "Heart",
    "Corazón relleno para vidas, amor o recompensas.",
    "Filled heart for lives, love or rewards.",
    128, 120, { modes: BOTH }, ["corazon", "heart", "vida", "life", "amor"]),
  V("shape-cloud", "cloud", "basic", "Nube", "Cloud",
    "Nube de varios lóbulos para cielos y burbujas.",
    "Multi-lobed cloud for skies and bubbles.",
    176, 112, { modes: BOTH }, ["nube", "cloud", "cielo", "sky", "clima"]),
  V("shape-bolt", "bolt", "basic", "Rayo", "Lightning bolt",
    "Rayo eléctrico para energía, magia o velocidad.",
    "Lightning bolt for energy, magic or speed.",
    96, 136, { modes: BOTH }, ["rayo", "bolt", "relampago", "lightning", "energia"]),
  V("shape-teardrop", "teardrop", "basic", "Gota", "Teardrop",
    "Gota de agua con punta arriba.",
    "Water drop with the point at the top.",
    96, 128, { modes: BOTH }, ["gota", "teardrop", "drop", "agua", "water"]),
  V("shape-half-frame", "half-frame", "basic", "Medio marco", "Half frame",
    "Marco en L que abraza una esquina del lienzo.",
    "L-shaped frame hugging one corner of the canvas.",
    144, 112, { modes: BOTH }, ["medio marco", "half frame", "esquina", "corner"]),
  V("shape-l", "shape-l", "basic", "Forma L", "L shape",
    "Bloque en L para esquinas, muros y muebles.",
    "L block for corners, walls and furniture.",
    112, 112, { modes: BOTH }, ["forma l", "l shape", "esquina", "muro"]),
  V("shape-cube", "cube", "basic", "Cubo", "Cube",
    "Cubo en perspectiva con cara frontal, superior y lateral.",
    "Perspective cube with front, top and side faces.",
    128, 128, { modes: BOTH }, ["cubo", "cube", "3d", "isometrico", "bloque"]),
  V("shape-cylinder", "cylinder", "basic", "Cilindro", "Cylinder",
    "Cilindro vertical con tapa elíptica.",
    "Upright cylinder with an elliptical lid.",
    112, 136, { modes: BOTH }, ["cilindro", "cylinder", "tuberia", "pipe"]),
  V("shape-can", "can", "basic", "Lata", "Can",
    "Lata o bote con boca interior, para objetos y contenedores.",
    "Can or tin with an inner rim, for props and containers.",
    112, 120, { modes: BOTH }, ["lata", "can", "bote", "tin", "contenedor"]),
  V("shape-donut", "donut", "basic", "Dona", "Donut",
    "Anillo con hueco central para portales, monedas o planetas.",
    "Ring with a center hole for portals, coins or planets.",
    128, 128, { modes: BOTH }, ["dona", "donut", "anillo", "ring", "aro"]),
  V("shape-arc", "arc", "basic", "Arco", "Arc",
    "Arco de medio punto para puertas, túneles y arcos iris.",
    "Semicircular arc for doors, tunnels and rainbows.",
    140, 80, { modes: BOTH }, ["arco", "arc", "semicirculo", "puerta"]),
  V("shape-pie", "pie", "basic", "Sector circular", "Pie",
    "Sector de círculo de tres cuartos, para gráficas y abanicos.",
    "Three-quarter circle sector for charts and fans.",
    128, 128, { modes: BOTH }, ["sector circular", "pie", "tarta", "grafico", "chart"]),
  V("shape-cone", "cone", "basic", "Cono", "Cone",
    "Cono con base elíptica, para volcanes y conos de tráfico.",
    "Cone with an elliptical base, for volcanoes and traffic cones.",
    120, 136, { modes: BOTH }, ["cono", "cone", "volcan", "trafico"]),

  /* --- Flechas ----------------------------------------------------------- */
  V("shape-arrow-left", "arrow-left", "arrows", "Flecha izquierda", "Left arrow",
    "Flecha de bloque hacia la izquierda; retorno y deshacer.",
    "Block arrow pointing left; back and undo.",
    200, 64, { modes: BOTH }, ["izquierda", "left", "volver", "back"]),
  V("shape-arrow-up", "arrow-up", "arrows", "Flecha arriba", "Up arrow",
    "Flecha de bloque hacia arriba; subir, salto o mejora.",
    "Block arrow pointing up; rise, jump or upgrade.",
    64, 200, { modes: BOTH }, ["arriba", "up", "subir", "salto", "jump"]),
  V("shape-arrow-down", "arrow-down", "arrows", "Flecha abajo", "Down arrow",
    "Flecha de bloque hacia abajo; caída, descarga o descenso.",
    "Block arrow pointing down; fall, download or descent.",
    64, 200, { modes: BOTH }, ["abajo", "down", "caer", "descarga"]),
  V("shape-arrow-double", "arrow-double", "arrows", "Flecha doble", "Double arrow",
    "Flecha con punta en los dos extremos; relación de ida y vuelta.",
    "Arrow with heads at both ends; two-way relation.",
    240, 64, { modes: BOTH }, ["doble", "double", "dos sentidos", "both ways"]),
  V("shape-arrow-quad", "arrow-quad", "arrows", "Flecha cuádruple", "Quad arrow",
    "Cuatro flechas desde un centro; expansión y ejes.",
    "Four arrows from a center; expansion and axes.",
    160, 160, { modes: BOTH }, ["cuadruple", "quad", "cuatro", "expansión", "expansion"]),
  V("shape-arrow-bent", "arrow-bent", "arrows", "Flecha en codo", "Bent arrow",
    "Flecha que gira en ángulo recto; recorridos con esquina.",
    "Arrow turning a right angle; paths with a corner.",
    160, 160, { modes: BOTH }, ["codo", "bent", "giro", "esquina", "turn"]),
  V("shape-arrow-curved", "arrow-curved", "arrows", "Flecha curva", "Curved arrow",
    "Flecha de banda curva que sube y apunta a la derecha.",
    "Curved band arrow rising and pointing right.",
    160, 144, { modes: BOTH }, ["curva", "curved", "swoosh", "giro"]),
  V("shape-arrow-u", "arrow-u", "arrows", "Flecha en U", "U-turn arrow",
    "Flecha en U que vuelve por el mismo camino.",
    "U-turn arrow coming back along the same path.",
    144, 144, { modes: BOTH }, ["u", "retorno", "return", "vuelta"]),
  V("shape-arrow-chevron", "arrow-chevron", "arrows", "Chevron", "Chevron",
    "Punta de flecha en chevron; avance y galería de pasos.",
    "Chevron arrowhead; forward and step carousels.",
    176, 96, { modes: BOTH }, ["chevron", "punta", "avance", "siguiente", "next"]),
  V("shape-arrow-pentagon", "arrow-pentagon", "arrows", "Flecha pentagonal", "Pentagon arrow",
    "Flecha ancha de cinco lados; navegación y mapas.",
    "Wide five-sided arrow; navigation and maps.",
    120, 120, { modes: BOTH }, ["pentagonal", "pentagon", "mapa", "pin"]),
  V("shape-arrow-notched", "arrow-notched", "arrows", "Flecha muescada", "Notched arrow",
    "Flecha con muesca en la cola, como cinta de dirección.",
    "Arrow with a notched tail, like a direction ribbon.",
    200, 72, { modes: BOTH }, ["muesca", "notched", "cinta", "ribbon"]),
  V("shape-arrow-strip", "arrow-strip", "arrows", "Flecha de tira", "Striped arrow",
    "Flecha con rayas en la cola; progreso y carga.",
    "Arrow with stripes on the tail; progress and loading.",
    200, 72, { modes: BOTH }, ["tira", "striped", "rayas", "progreso"]),
  V("shape-arrow-circular", "arrow-circular", "arrows", "Flecha circular", "Circular arrow",
    "Flecha en anillo abierto; recarga, ciclo y repetir.",
    "Open-ring arrow; reload, cycle and repeat.",
    144, 144, { modes: BOTH }, ["circular", "recarga", "reload", "ciclo", "repeat"]),
  V("shape-arrow-callout", "arrow-callout", "arrows", "Flecha de llamada", "Arrow callout",
    "Bocadillo con cola en flecha; señala sin tapar el objeto.",
    "Balloon with an arrow tail; points without covering the object.",
    160, 128, { modes: BOTH }, ["llamada", "callout", "bocadillo", "señal"]),

  /* --- Diagrama de flujo -------------------------------------------------- */
  V("shape-flow-process", "rect", "flow", "Proceso", "Process",
    "Caja de proceso del diagrama de flujo.",
    "Flowchart process box.",
    176, 96, { modes: BOTH }, ["proceso", "process", "flujo", "flow"]),
  V("shape-flow-decision", "diamond", "flow", "Decisión", "Decision",
    "Rombo de decisión con dos salidas.",
    "Decision diamond with two exits.",
    144, 112, { modes: BOTH }, ["decision", "decidir", "si no", "branch"]),
  V("shape-flow-data", "parallelogram", "flow", "Datos", "Data",
    "Paralelogramo de entrada o salida de datos.",
    "Parallelogram for data input or output.",
    176, 96, { modes: BOTH }, ["datos", "data", "entrada", "salida"]),
  V("shape-flow-document", "flow-document", "flow", "Documento", "Document",
    "Documento con borde inferior ondulado.",
    "Document with a wavy bottom edge.",
    176, 104, { modes: BOTH }, ["documento", "document", "informe", "report"]),
  V("shape-flow-stored", "flow-stored", "flow", "Datos guardados", "Stored data",
    "Datos guardados: ficha con el lado derecho curvo.",
    "Stored data: card with a curved right side.",
    176, 104, { modes: BOTH }, ["datos guardados", "stored data", "guardar", "save"]),
  V("shape-flow-database", "cylinder", "flow", "Base de datos", "Database",
    "Base de datos en forma de cilindro apilado.",
    "Database drawn as a stacked cylinder.",
    112, 128, { modes: BOTH }, ["base de datos", "database", "db", "servidor"]),
  V("shape-flow-storage", "flow-storage", "flow", "Almacenamiento interno", "Internal storage",
    "Caja de almacenamiento con dos divisiones internas.",
    "Storage box with two inner dividers.",
    160, 112, { radius: 10, modes: BOTH }, ["almacenamiento", "storage", "interno", "disco"]),
  V("shape-flow-manual-input", "flow-manual-input", "flow", "Entrada manual", "Manual input",
    "Entrada manual: paralelogramo con la parte superior inclinada.",
    "Manual input: parallelogram with a slanted top.",
    176, 96, { modes: BOTH }, ["entrada manual", "manual input", "teclado"]),
  V("shape-flow-manual-op", "flow-manual-op", "flow", "Operación manual", "Manual operation",
    "Operación manual: trapecio de base estrecha.",
    "Manual operation: trapezoid with a narrow base.",
    168, 104, { modes: BOTH }, ["operacion manual", "manual operation", "tarea"]),
  V("shape-flow-prep", "flow-prep", "flow", "Preparación", "Preparation",
    "Hexágono alargado de preparación.",
    "Elongated preparation hexagon.",
    176, 96, { modes: BOTH }, ["preparacion", "preparation", "setup", "inicio"]),
  V("shape-flow-predefined", "flow-predefined", "flow", "Proceso predefinido", "Predefined process",
    "Proceso predefinido con dos líneas laterales.",
    "Predefined process with two side lines.",
    176, 96, { modes: BOTH }, ["predefinido", "predefined", "subproceso", "subroutine"]),
  V("shape-flow-connector", "ellipse", "flow", "Conector", "Connector",
    "Círculo conector para enlazar partes del diagrama.",
    "Connector circle linking parts of the diagram.",
    56, 56, { modes: BOTH }, ["conector", "connector", "circulo", "enlace"]),
  V("shape-flow-offpage", "flow-offpage", "flow", "Fuera de página", "Off-page connector",
    "Pentágono hacia abajo: el flujo continúa en otra página.",
    "Downward pentagon: the flow continues on another page.",
    128, 120, { modes: BOTH }, ["fuera de pagina", "off page", "continuara", "salto"]),
  V("shape-flow-terminator", "pill", "flow", "Terminador", "Terminator",
    "Extremo redondeado del diagrama: inicio o fin.",
    "Rounded flowchart end: start or finish.",
    168, 56, { modes: BOTH }, ["terminador", "terminator", "inicio", "fin", "start", "end"]),
  V("shape-flow-delay", "flow-delay", "flow", "Retardo", "Delay",
    "Semicírculo de espera o retardo.",
    "Waiting or delay half-circle.",
    136, 96, { modes: BOTH }, ["retardo", "delay", "espera", "wait"]),
  V("shape-flow-display", "flow-display", "flow", "Pantalla", "Display",
    "Pantalla de diagrama con el lado izquierdo cóncavo.",
    "Flowchart display with a concave left side.",
    168, 104, { modes: BOTH }, ["pantalla", "display", "monitor", "mostrar"]),
  V("shape-flow-merge", "flow-merge", "flow", "Fusión", "Merge",
    "Triángulo invertido que une dos ramas.",
    "Inverted triangle merging two branches.",
    112, 104, { modes: BOTH }, ["fusion", "merge", "unir", "juntar"]),
  V("shape-flow-extract", "triangle", "flow", "Extracción", "Extract",
    "Triángulo que separa el flujo en varias ramas.",
    "Triangle splitting the flow into branches.",
    112, 104, { modes: BOTH }, ["extraccion", "extract", "separar", "split"]),
  V("shape-flow-sort", "flow-sort", "flow", "Ordenación", "Sort",
    "Rombo partido por la mitad: clasificar u ordenar.",
    "Diamond split in half: sort or classify.",
    128, 112, { modes: BOTH }, ["ordenacion", "sort", "clasificar", "ordenar"]),

  /* --- Estrellas y cintas -------------------------------------------------- */
  V("shape-star-4", "star-4", "stars", "Estrella de 4 puntas", "4-point star",
    "Estrella de cuatro puntas; destellos y brillos.",
    "Four-point star; sparkles and glints.",
    120, 120, { modes: BOTH }, ["4 puntas", "sparkle", "destello", "brillo"]),
  V("shape-star-6", "star-6", "stars", "Estrella de 6 puntas", "6-point star",
    "Estrella de seis puntas.",
    "Six-point star.",
    124, 124, { modes: BOTH }, ["6 puntas", "seis", "hexagrama"]),
  V("shape-star-7", "star-7", "stars", "Estrella de 7 puntas", "7-point star",
    "Estrella de siete puntas.",
    "Seven-point star.",
    124, 124, { modes: BOTH }, ["7 puntas", "siete"]),
  V("shape-star-8", "star-8", "stars", "Estrella de 8 puntas", "8-point star",
    "Estrella de ocho puntas; brújula y soles.",
    "Eight-point star; compasses and suns.",
    124, 124, { modes: BOTH }, ["8 puntas", "ocho", "brujula", "sol"]),
  V("shape-star-10", "star-10", "stars", "Estrella de 10 puntas", "10-point star",
    "Estrella de diez puntas.",
    "Ten-point star.",
    128, 128, { modes: BOTH }, ["10 puntas", "diez"]),
  V("shape-star-12", "star-12", "stars", "Estrella de 12 puntas", "12-point star",
    "Estrella de doce puntas; emblemas y explosiones.",
    "Twelve-point star; emblems and explosions.",
    128, 128, { modes: BOTH }, ["12 puntas", "doce", "explosion", "emblema"]),
  V("shape-star-16", "star-16", "stars", "Estrella de 16 puntas", "16-point star",
    "Estrella de dieciséis puntas.",
    "Sixteen-point star.",
    128, 128, { modes: BOTH }, ["16 puntas", "dieciseis", "sello"]),
  V("shape-star-24", "star-24", "stars", "Estrella de 24 puntas", "24-point star",
    "Estrella de veinticuatro puntas; rosetones.",
    "Twenty-four point star; rosettes.",
    128, 128, { modes: BOTH }, ["24 puntas", "roseton", "sello", "badge"]),
  V("shape-ribbon", "ribbon", "stars", "Cinta", "Ribbon",
    "Cinta de premio con muescas y colas.",
    "Award ribbon with notches and tails.",
    200, 112, { modes: BOTH }, ["cinta", "ribbon", "premio", "award", "bandera"]),
  V("shape-ribbon-curved", "ribbon-curved", "stars", "Cinta curva", "Curved ribbon",
    "Cinta curva con colas; banderines y títulos.",
    "Curved ribbon with tails; banners and titles.",
    200, 104, { modes: BOTH }, ["cinta curva", "curved ribbon", "banderin", "banner"]),
  V("shape-wave", "wave", "stars", "Onda", "Wave",
    "Banda ondulada para agua, tela o movimiento.",
    "Wavy band for water, cloth or motion.",
    200, 96, { modes: BOTH }, ["onda", "wave", "agua", "water", "ola"]),
  V("shape-wave-double", "wave-double", "stars", "Doble onda", "Double wave",
    "Dos bandas onduladas paralelas.",
    "Two parallel wavy bands.",
    200, 120, { modes: BOTH }, ["doble onda", "double wave", "olas", "mar"]),
  V("shape-scroll-v", "scroll-v", "stars", "Pergamino vertical", "Vertical scroll",
    "Pergamino vertical con rollos arriba y abajo.",
    "Vertical scroll with rolls at top and bottom.",
    112, 160, { modes: BOTH }, ["pergamino", "scroll", "vertical", "rollo"]),
  V("shape-scroll-h", "scroll-h", "stars", "Pergamino horizontal", "Horizontal scroll",
    "Pergamino horizontal con rollos a los lados.",
    "Horizontal scroll with side rolls.",
    176, 120, { modes: BOTH }, ["pergamino", "scroll", "horizontal", "mapa"]),

  /* --- Llamadas ----------------------------------------------------------- */
  V("shape-callout-rect", "callout-rect", "callouts", "Llamada rectangular", "Rectangular callout",
    "Bocadillo rectangular con cola triangular.",
    "Rectangular speech balloon with a triangular tail.",
    176, 120, { modes: BOTH }, ["llamada", "callout", "bocadillo", "globo"]),
  V("shape-callout-round", "callout-round", "callouts", "Llamada redondeada", "Rounded callout",
    "Bocadillo redondeado con cola; el radio se edita en Propiedades.",
    "Rounded speech balloon with a tail; the radius is edited in Properties.",
    176, 120, { radius: 14, modes: BOTH }, ["redondeada", "rounded", "bocadillo"]),
  V("shape-callout-oval", "callout-oval", "callouts", "Llamada ovalada", "Oval callout",
    "Bocadillo ovalado con cola.",
    "Oval speech balloon with a tail.",
    176, 120, { modes: BOTH }, ["ovalada", "oval", "bocadillo", "nube"]),
  V("shape-callout-cloud", "callout-cloud", "callouts", "Llamada de nube", "Cloud callout",
    "Bocadillo de nube con cola; pensamientos y avisos.",
    "Cloud speech balloon with a tail; thoughts and notices.",
    192, 128, { modes: BOTH }, ["nube", "cloud", "pensamiento", "thought"]),
  V("shape-callout-line1", "callout-line1", "callouts", "Llamada con línea 1", "Line callout 1",
    "Bocadillo con una línea recta de anclaje.",
    "Balloon with a single straight anchor line.",
    176, 112, { dash: true, modes: BOTH }, ["linea 1", "line 1", "ancla", "anchor"]),
  V("shape-callout-line2", "callout-line2", "callouts", "Llamada con línea 2", "Line callout 2",
    "Bocadillo con línea en codo de dos tramos.",
    "Balloon with a two-segment elbow line.",
    176, 112, { dash: true, modes: BOTH }, ["linea 2", "line 2", "codo", "elbow"]),
  V("shape-callout-line3", "callout-line3", "callouts", "Llamada con línea 3", "Line callout 3",
    "Bocadillo con línea de tres tramos.",
    "Balloon with a three-segment line.",
    176, 112, { dash: true, modes: BOTH }, ["linea 3", "line 3", "tres tramos"]),
  V("shape-callout-accent", "callout-accent", "callouts", "Llamada de acento", "Accent callout",
    "Bocadillo con barra de acento; rótulos y énfasis.",
    "Balloon with an accent bar; labels and emphasis.",
    176, 112, { modes: BOTH }, ["acento", "accent", "enfasis", "rotulo"]),
  V("shape-callout-borderless", "callout-borderless", "callouts", "Llamada sin borde", "Borderless callout",
    "Bocadillo relleno sin borde, para capas suaves.",
    "Filled balloon without a border, for soft layers.",
    176, 112, { modes: BOTH }, ["sin borde", "borderless", "relleno", "soft"]),

  /* --- Matemáticas -------------------------------------------------------- */
  V("shape-math-plus", "cross", "math", "Más", "Plus",
    "Signo más para sumas y contadores.",
    "Plus sign for sums and counters.",
    120, 120, { modes: BOTH }, ["mas", "plus", "sumar", "suma"]),
  V("shape-math-minus", "rect", "math", "Menos", "Minus",
    "Signo menos para restas y listas.",
    "Minus sign for subtraction and lists.",
    168, 36, { modes: BOTH }, ["menos", "minus", "restar", "resta"]),
  V("shape-math-times", "math-times", "math", "Por", "Times",
    "Signo de multiplicar en aspa.",
    "Multiplication cross sign.",
    120, 120, { modes: BOTH }, ["por", "multiplicar", "times", "multiply", "aspa"]),
  V("shape-math-divide", "math-divide", "math", "Dividir", "Divide",
    "Signo de dividir con sus dos puntos.",
    "Division sign with its two dots.",
    120, 120, { modes: BOTH }, ["dividir", "divide", "division", "entre"]),
  V("shape-math-equal", "math-equal", "math", "Igual", "Equal",
    "Dos barras paralelas: igual.",
    "Two parallel bars: equals.",
    140, 96, { modes: BOTH }, ["igual", "equal", "eq", "resultado"]),
  V("shape-math-notequal", "math-notequal", "math", "Distinto", "Not equal",
    "Igual tachado: distinto de.",
    "Crossed equals: not equal to.",
    140, 96, { modes: BOTH }, ["distinto", "not equal", "diferente", "no igual"]),

  /* --- Naturaleza --------------------------------------------------------- */
  V("shape-tree", "tree", "nature", "Árbol frondoso", "Leafy tree",
    "Árbol de copa redonda con tronco, ramas y brillos de follaje.",
    "Round-crowned tree with trunk, branches and foliage highlights.",
    128, 136, { modes: BOTH }, ["arbol", "tree", "bosque", "forest", "planta", "plant"]),
  V("shape-palm", "palm", "nature", "Palmera", "Palm tree",
    "Palmera tropical de tronco curvo y hojas largas.",
    "Tropical palm with curved trunk and long fronds.",
    128, 136, { modes: BOTH }, ["palmera", "palm", "coco", "coconut", "tropical", "playa"]),
  V("shape-leaf", "leaf", "nature", "Hoja", "Leaf",
    "Hoja con nervio central y nervaduras laterales.",
    "Leaf with central vein and side veins.",
    120, 120, { modes: BOTH }, ["hoja", "leaf", "planta", "plant", "verde", "botanica"]),
  V("shape-flower", "flower", "nature", "Flor", "Flower",
    "Flor de pétalos redondeados con centro y brillo.",
    "Round-petalled flower with centre and highlight.",
    120, 120, { modes: BOTH }, ["flor", "flower", "petalo", "petal", "jardin", "garden"]),
  V("shape-sun", "sun", "nature", "Sol", "Sun",
    "Sol radiante con rayos y destello interior.",
    "Radiant sun with rays and inner shine.",
    128, 128, { modes: BOTH }, ["sol", "sun", "dia", "day", "cielo", "sky", "calor"]),
  V("shape-mountain", "mountain", "nature", "Montaña", "Mountain",
    "Montaña con cumbres nevadas y ladera en sombra.",
    "Mountain with snow caps and shaded slope.",
    160, 112, { modes: BOTH }, ["montana", "mountain", "pico", "peak", "sierra", "paisaje"]),
  V("shape-cactus", "cactus", "nature", "Cactus", "Cactus",
    "Cactus columnar con brazos, espinas y maceta de arena.",
    "Columnar cactus with arms, spines and sand base.",
    112, 136, { modes: BOTH }, ["cactus", "desierto", "desert", "planta", "plant", "espinas"]),
  V("shape-mushroom", "mushroom", "nature", "Seta", "Mushroom",
    "Seta de sombrero moteado con pie y hierba.",
    "Spotted-cap mushroom with stem and grass.",
    128, 128, { modes: BOTH }, ["seta", "hongo", "mushroom", "bosque", "forest", "fungi"]),
  V("shape-bush", "bush", "nature", "Arbusto", "Bush",
    "Arbusto frondoso de varios montículos con bayas.",
    "Leafy multi-mound bush with berries.",
    144, 96, { modes: BOTH }, ["arbusto", "bush", "matorral", "shrub", "planta", "jardin"]),
  V("shape-clover", "clover", "nature", "Trébol", "Clover",
    "Trébol de cuatro hojas con tallo y nervios.",
    "Four-leaf clover with stem and veins.",
    120, 120, { modes: BOTH }, ["trebol", "clover", "suerte", "luck", "hoja", "leaf"]),
  V("shape-butterfly", "butterfly", "nature", "Mariposa", "Butterfly",
    "Mariposa de alas simétricas con manchas y antenas.",
    "Symmetrical-winged butterfly with spots and antennae.",
    128, 120, { modes: BOTH }, ["mariposa", "butterfly", "insecto", "insect", "alas", "wings"]),

  /* --- Objetos ------------------------------------------------------------ */
  V("shape-house", "house", "props", "Casa", "House",
    "Casa con tejado a dos aguas, puerta, ventanas y chimenea.",
    "House with pitched roof, door, windows and chimney.",
    144, 128, { modes: BOTH }, ["casa", "house", "hogar", "home", "edificio", "tejado"]),
  V("shape-rocket", "rocket", "props", "Cohete", "Rocket",
    "Cohete con ventana, aletas, franja y llamas.",
    "Rocket with porthole, fins, stripe and flames.",
    112, 144, { modes: BOTH }, ["cohete", "rocket", "espacio", "space", "nave", "ship"]),
  V("shape-car", "car", "props", "Coche", "Car",
    "Coche de perfil con ventanillas, faros y ruedas.",
    "Side-view car with windows, lights and wheels.",
    160, 104, { modes: BOTH }, ["coche", "car", "auto", "vehiculo", "vehicle", "ruedas"]),
  V("shape-gift", "gift", "props", "Regalo", "Gift box",
    "Caja de regalo con lazo, cinta y brillo.",
    "Gift box with bow, ribbon and shine.",
    128, 128, { modes: BOTH }, ["regalo", "gift", "caja", "box", "lazo", "bow", "premio"]),
  V("shape-book", "book", "props", "Libro", "Book",
    "Libro abierto con tapas, páginas y marcapáginas.",
    "Open book with covers, pages and bookmark.",
    136, 112, { modes: BOTH }, ["libro", "book", "leer", "read", "cuento", "biblioteca"]),
  V("shape-mug", "mug", "props", "Taza", "Mug",
    "Taza humeante con asa, brillo y vapor.",
    "Steaming mug with handle, shine and steam.",
    120, 120, { modes: BOTH }, ["taza", "mug", "cafe", "coffee", "bebida", "drink", "caliente"]),
  V("shape-bulb", "bulb", "props", "Bombilla", "Light bulb",
    "Bombilla con filamento, casquillo y destellos de luz.",
    "Light bulb with filament, base and light sparkles.",
    112, 136, { modes: BOTH }, ["bombilla", "bulb", "idea", "luz", "light", "lampara"]),
  V("shape-key", "key", "props", "Llave", "Key",
    "Llave con anilla, paletón y dientes.",
    "Key with ring, shaft and teeth.",
    144, 96, { modes: BOTH }, ["llave", "key", "abrir", "open", "puerta", "door", "cerradura"]),
  V("shape-chest", "chest", "props", "Cofre", "Treasure chest",
    "Cofre del tesoro con tapa curva, herrajes y cerradura.",
    "Treasure chest with curved lid, bands and lock.",
    144, 112, { modes: BOTH }, ["cofre", "chest", "tesoro", "treasure", "botin", "loot"]),
  V("shape-gear", "gear", "props", "Engranaje", "Gear",
    "Engranaje dentado con eje y radios.",
    "Toothed gear with hub and spokes.",
    128, 128, { modes: BOTH }, ["engranaje", "gear", "mecanismo", "mecanico", "ajuste", "settings"]),
  V("shape-umbrella", "umbrella", "props", "Paraguas", "Umbrella",
    "Paraguas abierto con varillas, punta y gotas.",
    "Open umbrella with ribs, tip and raindrops.",
    136, 128, { modes: BOTH }, ["paraguas", "umbrella", "lluvia", "rain", "proteger"]),
  V("shape-clock", "clock", "props", "Reloj", "Clock",
    "Reloj redondo con esfera, agujas y marcas horarias.",
    "Round clock with face, hands and hour marks.",
    128, 128, { modes: BOTH }, ["reloj", "clock", "hora", "time", "tiempo", "esfera"]),

  /* --- Personajes --------------------------------------------------------- */
  V("shape-robot", "robot", "characters", "Robot", "Robot",
    "Robot amistoso con antena, visor, ojos luminosos y panel.",
    "Friendly robot with antenna, visor, glowing eyes and panel.",
    128, 136, { modes: BOTH }, ["robot", "androide", "android", "maquina", "machine", "personaje"]),
  V("shape-astronaut", "astronaut", "characters", "Astronauta", "Astronaut",
    "Astronauta con casco, visor, mochila y traje.",
    "Astronaut with helmet, visor, backpack and suit.",
    128, 136, { modes: BOTH }, ["astronauta", "astronaut", "espacio", "space", "traje", "casco"]),
  V("shape-cat", "cat", "characters", "Gato", "Cat",
    "Gato sentado con orejas, ojos, hocico y cola.",
    "Sitting cat with ears, eyes, muzzle and tail.",
    128, 128, { modes: BOTH }, ["gato", "cat", "mascota", "pet", "felino", "animal"]),
  V("shape-owl", "owl", "characters", "Búho", "Owl",
    "Búho posado con ojos grandes, pico y plumas.",
    "Perched owl with big eyes, beak and feathers.",
    128, 132, { modes: BOTH }, ["buho", "owl", "ave", "bird", "noche", "night"]),
  V("shape-wizard", "wizard", "characters", "Mago", "Wizard",
    "Mago con sombrero puntiagudo, barba y bastón estrella.",
    "Wizard with pointed hat, beard and star staff.",
    128, 140, { modes: BOTH }, ["mago", "wizard", "hechicero", "magia", "magic", "brujo"]),
  V("shape-knight", "knight", "characters", "Caballero", "Knight",
    "Caballero con yelmo, penacho, escudo y armadura.",
    "Knight with helm, plume, shield and armour.",
    128, 140, { modes: BOTH }, ["caballero", "knight", "guerrero", "warrior", "armadura", "escudo"]),
  V("shape-explorer", "explorer", "characters", "Explorador", "Explorer",
    "Explorador con sombrero, mochila, bufanda y cantimplora.",
    "Explorer with hat, backpack, scarf and canteen.",
    128, 140, { modes: BOTH }, ["explorador", "explorer", "aventura", "adventure", "viaje", "bosque"]),
  V("shape-ghost", "ghost", "characters", "Fantasma", "Ghost",
    "Fantasma flotante con ojos, boca y cola ondulada.",
    "Floating ghost with eyes, mouth and wavy tail.",
    128, 132, { modes: BOTH }, ["fantasma", "ghost", "susto", "spooky", "halloween", "miedo"]),
  V("shape-fairy", "fairy", "characters", "Hada", "Fairy",
    "Hada con alas, vestido, varita y destellos.",
    "Fairy with wings, dress, wand and sparkles.",
    128, 140, { modes: BOTH }, ["hada", "fairy", "varita", "wand", "magia", "magic", "mascota"]),
  V("shape-penguin", "penguin", "characters", "Pingüino", "Penguin",
    "Pingüino con barriga clara, pico, alas y patas.",
    "Penguin with pale belly, beak, flippers and feet.",
    120, 136, { modes: BOTH }, ["pinguino", "penguin", "hielo", "ice", "ave", "polar"]),
  V("shape-monster", "monster", "characters", "Monstruo", "Monster",
    "Monstruo simpático con cuernos, tres ojos y sonrisa.",
    "Cute monster with horns, three eyes and grin.",
    128, 132, { modes: BOTH }, ["monstruo", "monster", "criatura", "creature", "mascota", "juego"]),

  /* --- Escenarios --------------------------------------------------------- */
  V("shape-castle", "castle", "scenes", "Castillo", "Castle",
    "Castillo con torres almenadas, puerta y banderines.",
    "Castle with crenellated towers, gate and pennants.",
    160, 128, { modes: BOTH }, ["castillo", "castle", "torre", "tower", "reino", "kingdom"]),
  V("shape-island", "island", "scenes", "Isla", "Island",
    "Isla con arena, palmera y olas alrededor.",
    "Island with sand, palm and surrounding waves.",
    160, 112, { modes: BOTH }, ["isla", "island", "mar", "sea", "playa", "beach", "tropical"]),
  V("shape-city", "city", "scenes", "Ciudad", "City skyline",
    "Ciudad de torres, ventanas encendidas y nubes.",
    "City of towers, lit windows and clouds.",
    168, 120, { modes: BOTH }, ["ciudad", "city", "skyline", "edificios", "buildings", "urbe"]),
  V("shape-bridge", "bridge", "scenes", "Puente", "Bridge",
    "Puente arqueado con barandilla y agua debajo.",
    "Arched bridge with railing and water below.",
    168, 104, { modes: BOTH }, ["puente", "bridge", "arco", "arch", "rio", "river"]),
  V("shape-camp", "camp", "scenes", "Campamento", "Campsite",
    "Campamento con tienda de campaña, fogata y montaña.",
    "Campsite with tent, campfire and mountain.",
    152, 120, { modes: BOTH }, ["campamento", "camp", "tienda", "tent", "fogata", "campfire"]),
  V("shape-planet", "planet", "scenes", "Planeta con anillos", "Ringed planet",
    "Planeta gaseoso con anillos, bandas y lunas.",
    "Gas planet with rings, bands and moons.",
    152, 128, { modes: BOTH }, ["planeta", "planet", "anillos", "rings", "espacio", "space"]),
  V("shape-factory", "factory", "scenes", "Fábrica", "Factory",
    "Fábrica con chimeneas, tejado dentado y humo.",
    "Factory with chimneys, sawtooth roof and smoke.",
    164, 120, { modes: BOTH }, ["fabrica", "factory", "industria", "industry", "chimenea", "planta"]),
  V("shape-beach", "beach", "scenes", "Playa", "Beach",
    "Playa con sombrilla, toalla, mar y sol.",
    "Beach with parasol, towel, sea and sun.",
    168, 112, { modes: BOTH }, ["playa", "beach", "arena", "sand", "mar", "sea", "vacaciones"]),
  V("shape-road", "road", "scenes", "Carretera", "Road",
    "Carretera en perspectiva con línea discontinua y bordes.",
    "Perspective road with dashed centre line and shoulders.",
    144, 144, { modes: BOTH }, ["carretera", "road", "camino", "path", "viaje", "asfalto"]),
  V("shape-building", "building", "scenes", "Edificio", "Building",
    "Edificio de oficinas con puerta, ventanas y azotea.",
    "Office building with door, windows and rooftop.",
    136, 140, { modes: BOTH }, ["edificio", "building", "oficina", "office", "sala", "room"]),
  V("shape-lighthouse", "lighthouse", "scenes", "Faro", "Lighthouse",
    "Faro a rayas con linterna, haz de luz y rocas.",
    "Striped lighthouse with lantern, light beam and rocks.",
    128, 144, { modes: BOTH }, ["faro", "lighthouse", "luz", "light", "costa", "coast", "puerto"]),
] as const;

/* --------------------------------------------------------------------- emojis */

/** Caja cuadrada por defecto del emoji insertado y cuerpo de letra grande. */
export const EMOJI_BOX = 96;
export const EMOJI_FONT_SIZE = 64;

const EMOJI_DESCRIPTION = L(
  "Emoji diverso: se inserta como caja de texto grande y editable.",
  "Misc emoji: inserted as a large, editable text box.",
);

const E = (
  id: string,
  glyph: string,
  es: string,
  en: string,
  aliases: readonly string[],
): EmojiShape => ({
  kind: "emoji",
  id: `shape-emoji-${id}`,
  family: "emoji",
  name: L(es, en),
  description: EMOJI_DESCRIPTION,
  tags: [es, en, glyph, "emoji", "emojis", "texto", "text", ...aliases],
  glyph,
  layer: "objects",
  text: L(glyph, glyph),
  w: EMOJI_BOX,
  h: EMOJI_BOX,
  fontSize: EMOJI_FONT_SIZE,
  modes: ["games", "apps"],
});

/** Colección «Emojis diversos», determinista y bilingüe. Los glifos viajan a
 * una caja de texto; nunca se rasterizan ni se dibujan como SVG. */
export const EMOJI_SHAPES: readonly EmojiShape[] = [
  E("smile", "😀", "Sonrisa", "Grinning face", ["cara", "carita", "feliz", "happy", "smiley"]),
  E("laugh", "😂", "Risa", "Laughing face", ["jaja", "lol", "divertido", "funny"]),
  E("heart-eyes", "😍", "Enamorado", "Heart eyes", ["amor", "love", "corazon", "heart"]),
  E("cool", "😎", "Guay", "Cool face", ["gafas", "sunglasses", "genial"]),
  E("thinking", "🤔", "Pensativo", "Thinking face", ["duda", "pensar", "think"]),
  E("sad", "😢", "Triste", "Sad face", ["llorar", "cry", "pena"]),
  E("angry", "😡", "Enfadado", "Angry face", ["enfado", "rabia", "rage"]),
  E("mind-blown", "🤯", "Asombrado", "Mind blown", ["sorpresa", "wow", "explosion"]),

  E("dog", "🐶", "Perro", "Dog", ["mascota", "pet", "can"]),
  E("cat", "🐱", "Gato", "Cat", ["mascota", "pet", "felino"]),
  E("frog", "🐸", "Rana", "Frog", ["anfibio", "salto", "jump"]),
  E("parrot", "🦜", "Loro", "Parrot", ["ave", "bird", "tropical"]),
  E("turtle", "🐢", "Tortuga", "Turtle", ["lenta", "slow", "caparazon"]),
  E("crab", "🦀", "Cangrejo", "Crab", ["mar", "sea", "pinzas"]),
  E("dolphin", "🐬", "Delfín", "Dolphin", ["mar", "sea", "agua"]),
  E("butterfly", "🦋", "Mariposa", "Butterfly", ["insecto", "bug", "volar"]),

  E("pineapple", "🍍", "Piña", "Pineapple", ["fruta", "fruit", "tropical"]),
  E("coconut", "🥥", "Coco", "Coconut", ["fruta", "fruit", "tropical"]),
  E("watermelon", "🍉", "Sandía", "Watermelon", ["fruta", "fruit", "verano"]),
  E("pizza", "🍕", "Pizza", "Pizza", ["comida", "food", "italiana"]),
  E("burger", "🍔", "Hamburguesa", "Burger", ["comida", "food", "fast"]),
  E("ice-cream", "🍦", "Helado", "Ice cream", ["postre", "dessert", "frio"]),

  E("sun", "☀️", "Sol", "Sun", ["clima", "weather", "dia", "day"]),
  E("moon", "🌙", "Luna", "Moon", ["noche", "night", "cielo"]),
  E("cloud", "☁️", "Nube", "Cloud", ["clima", "weather", "cielo"]),
  E("rainbow", "🌈", "Arcoíris", "Rainbow", ["color", "colorido", "arco"]),
  E("palm", "🌴", "Palmera", "Palm tree", ["playa", "beach", "tropical"]),
  E("wave", "🌊", "Ola", "Wave", ["mar", "sea", "agua"]),

  E("gamepad", "🎮", "Mando", "Gamepad", ["juego", "game", "control"]),
  E("rocket", "🚀", "Cohete", "Rocket", ["espacio", "space", "velocidad"]),
  E("star", "⭐", "Estrella", "Star", ["premio", "reward", "favorito"]),
  E("heart", "❤️", "Corazón", "Heart", ["amor", "love", "vida", "life"]),
  E("gem", "💎", "Diamante", "Gem", ["tesoro", "treasure", "joya"]),
  E("fire", "🔥", "Fuego", "Fire", ["llama", "flame", "calor"]),
  E("bolt", "⚡", "Rayo", "Bolt", ["energia", "energy", "electricidad"]),
  E("trophy", "🏆", "Trofeo", "Trophy", ["premio", "prize", "victoria"]),
  E("key", "🗝️", "Llave", "Key", ["puerta", "door", "abrir"]),
  E("money", "💰", "Bolsa de dinero", "Money bag", ["moneda", "coin", "oro", "gold"]),
];

/* ------------------------------------------------------------ seguridad S23 */

/** Caja por defecto del icono de seguridad insertado (cuadrada). */
export const SAFETY_SHAPE_SIZE = 64;

/** Mínimo de iconos de la colección «Seguridad»: si baja, el set perdió
 * señales por el camino (lo comprueban la galería y las sondas). */
export const SHAPE_MIN_SAFETY = SAFETY_ICONS_MIN;

/** Colección «Seguridad» del catálogo de Formas: un `SafetyShape` por icono
 * del set propio, con la categoría semántica y el SVG en línea. */
export const SAFETY_SHAPES: readonly SafetyShape[] = SAFETY_ICONS.map((icon) => ({
  kind: "safety",
  id: `shape-safety-${icon.id}`,
  family: "safety",
  icon,
  name: icon.name,
  description: L(
    `Señal de seguridad «${icon.name.es}» (${SAFETY_ICON_CATEGORY_LABELS[icon.category].es.toLowerCase()}): SVG propio que se inserta como objeto normal, escalable y exportable.`,
    `Safety sign “${icon.name.en}” (${SAFETY_ICON_CATEGORY_LABELS[icon.category].en.toLowerCase()}): own SVG inserted as a normal, scalable and exportable object.`,
  ),
  tags: [
    icon.name.es,
    icon.name.en,
    icon.id,
    icon.category,
    SAFETY_ICON_CATEGORY_LABELS[icon.category].es,
    SAFETY_ICON_CATEGORY_LABELS[icon.category].en,
    "seguridad",
    "safety",
    "señal",
    "señalética",
    "sign",
    "signage",
  ],
  category: icon.category,
  svg: icon.svg,
  layer: "objects",
  w: SAFETY_SHAPE_SIZE,
  h: SAFETY_SHAPE_SIZE,
  modes: ["games", "apps"],
}));



/* ------------------------------------------------------------------ */
/* Adaptador Enramada: catálogo unificado + SVG                         */
/* ------------------------------------------------------------------ */

export type SceneShapeFamily = Exclude<ShapeFamily, "emoji">;
export const SCENE_SHAPE_FAMILIES: readonly SceneShapeFamily[] = [
  "basic",
  "hazards",
  "zones",
  "hud",
  "arrows",
  "flow",
  "stars",
  "callouts",
  "math",
  "safety",
  "nature",
  "props",
  "characters",
  "scenes",
];

export const SCENE_SHAPE_FAMILY_LABELS: Record<SceneShapeFamily, LocalizedText> = {
  basic: SHAPE_FAMILY_LABELS.basic,
  hazards: SHAPE_FAMILY_LABELS.hazards,
  zones: SHAPE_FAMILY_LABELS.zones,
  hud: SHAPE_FAMILY_LABELS.hud,
  arrows: SHAPE_FAMILY_LABELS.arrows,
  flow: SHAPE_FAMILY_LABELS.flow,
  stars: SHAPE_FAMILY_LABELS.stars,
  callouts: SHAPE_FAMILY_LABELS.callouts,
  math: SHAPE_FAMILY_LABELS.math,
  safety: SHAPE_FAMILY_LABELS.safety,
  nature: SHAPE_FAMILY_LABELS.nature,
  props: SHAPE_FAMILY_LABELS.props,
  characters: SHAPE_FAMILY_LABELS.characters,
  scenes: SHAPE_FAMILY_LABELS.scenes,
};

export const SCENE_SHAPE_THEMES = SHAPE_THEMES;
export const DEFAULT_SCENE_SHAPE_THEME = DEFAULT_SHAPE_THEME;

export type SceneCatalogKind = "shape" | "safety" | "emoji";
export type SceneCatalogItem =
  | (VectorShape & { catalogKind: "shape" })
  | (SafetyShape & { catalogKind: "safety" })
  | (EmojiShape & { catalogKind: "emoji" });

export const SCENE_VECTOR_CATALOG: readonly VectorShape[] = VECTOR_SHAPES;
export const SCENE_SAFETY_CATALOG: readonly SafetyShape[] = SAFETY_SHAPES;
export const SCENE_EMOJI_CATALOG: readonly EmojiShape[] = EMOJI_SHAPES;

const VECTOR_BY_ID = new Map(VECTOR_SHAPES.map((s) => [s.id, s]));
const SAFETY_BY_ID = new Map(SAFETY_SHAPES.map((s) => [s.id, s]));
const EMOJI_BY_ID = new Map(EMOJI_SHAPES.map((s) => [s.id, s]));
const VECTOR_BY_SHAPE = new Map<string, VectorShape>();
for (const s of VECTOR_SHAPES) {
  if (!VECTOR_BY_SHAPE.has(s.shape)) VECTOR_BY_SHAPE.set(s.shape, s);
}

export function sceneShapeDef(id: string | null | undefined): VectorShape | undefined {
  if (typeof id !== "string") return undefined;
  return VECTOR_BY_ID.get(id) ?? VECTOR_BY_SHAPE.get(id) ?? VECTOR_BY_ID.get(`shape-${id}`);
}

export function sceneSafetyDef(id: string | null | undefined): SafetyShape | undefined {
  if (typeof id !== "string") return undefined;
  return SAFETY_BY_ID.get(id) ?? SAFETY_BY_ID.get(`shape-safety-${id}`);
}

export function sceneEmojiDef(id: string | null | undefined): EmojiShape | undefined {
  if (typeof id !== "string") return undefined;
  return EMOJI_BY_ID.get(id) ?? EMOJI_BY_ID.get(`shape-emoji-${id}`);
}

export function sceneShapeTheme(id: string | null | undefined): ShapeTheme {
  return shapeThemeOf(id);
}

export function sceneShapeThemeProps(themeId: string | null | undefined): { fill: string; stroke: string } {
  const t = shapeThemeOf(themeId);
  return { fill: t.fill, stroke: t.stroke };
}

/** Todos los elementos insertables del catálogo común (forma, seguridad, emoji). */
export function sceneCatalogItems(): SceneCatalogItem[] {
  return [
    ...VECTOR_SHAPES.map((item) => ({ ...item, catalogKind: "shape" as const })),
    ...SAFETY_SHAPES.map((item) => ({ ...item, catalogKind: "safety" as const })),
    ...EMOJI_SHAPES.map((item) => ({ ...item, catalogKind: "emoji" as const })),
  ];
}

function normSearch(raw: string): string {
  return raw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function searchSceneCatalog(query: string, family?: SceneShapeFamily | "emoji" | "all"): SceneCatalogItem[] {
  const needle = normSearch(String(query ?? ""));
  const all = sceneCatalogItems();
  const filtered = !family || family === "all" ? all : all.filter((it) => it.family === family);
  if (!needle) return filtered;
  return filtered.filter((it) => {
    const hay = normSearch(
      [
        it.id,
        it.name.es,
        it.name.en,
        ...(it.tags ?? []),
        ...("glyph" in it ? [it.glyph] : []),
        ...("shape" in it ? [String(it.shape)] : []),
      ].join(" "),
    );
    return hay.includes(needle);
  });
}

export interface SceneShapeStyle {
  fill?: string;
  fillTo?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  text?: string;
  points?: Array<[number, number]>;
  opacity?: number;
  dash?: boolean;
  flipX?: boolean;
  flipY?: boolean;
}

const PREFERRED_SHAPE_BY_LEGACY: Record<string, string> = {
  circle: "ellipse",
  square: "rect",
  diamond: "diamond",
  star: "star",
  ring: "donut",
  rect: "rect",
  round: "rounded",
  ellipse: "ellipse",
  line: "line",
  triangle: "triangle",
  arrow: "arrow",
};

/** Resuelve un id de catálogo, un `shape` de Studio o un alias legado. */
export function resolveSceneShapeId(raw: string | null | undefined): {
  shape: VectorShapeKind;
  def: VectorShape | undefined;
} {
  const s = typeof raw === "string" ? raw.trim() : "";
  const def = sceneShapeDef(s);
  if (def) return { shape: def.shape, def };
  const mapped = PREFERRED_SHAPE_BY_LEGACY[s];
  if (mapped) {
    const d2 = sceneShapeDef(mapped);
    return { shape: (d2?.shape ?? mapped) as VectorShapeKind, def: d2 };
  }
  if (s === "custom-polygon") return { shape: "custom-polygon", def: undefined };
  const fb = VECTOR_SHAPES[0];
  return { shape: fb.shape, def: fb };
}

/** SVG completo y autocontenido de una forma de vectores o trazado libre. */
export function sceneShapeSvgMarkup(
  shapeKey: string,
  style: SceneShapeStyle = {},
  w: number,
  h: number,
  fallbackText?: string,
): string {
  const width = Math.max(1, Number.isFinite(w) ? w : 120);
  const height = Math.max(1, Number.isFinite(h) ? h : 120);
  const { shape, def } = resolveSceneShapeId(shapeKey);
  const theme = shapeThemeOf(DEFAULT_SCENE_SHAPE_THEME);
  const fill = style.fill || theme.fill;
  const stroke = style.stroke || theme.stroke;
  const points =
    shape === "custom-polygon" && Array.isArray(style.points)
      ? style.points.map((p) => ({ x: p[0], y: p[1] }))
      : undefined;
  const props: Record<string, unknown> = {
    shape,
    w: width,
    h: height,
    color: fill,
    stroke,
    strokeWidth: style.strokeWidth !== undefined ? style.strokeWidth : 2,
    radius: style.radius !== undefined ? style.radius : def?.radius ?? 0,
    opacity: style.opacity !== undefined ? style.opacity : def?.opacity ?? 1,
    dash: style.dash === true || def?.dash === true,
    ...(points ? { points } : {}),
    ...(style.text !== undefined ? { text: style.text } : fallbackText !== undefined ? { text: fallbackText } : {}),
    ...(style.flipX ? { flipX: true } : {}),
    ...(style.flipY ? { flipY: true } : {}),
  };
  const spec = shapeSpecOf(props, width, height, fallbackText);
  let svg = spec
    ? shapeSvgOf(spec)
    : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%"></svg>`;
  if (style.fillTo && /^#[0-9a-fA-F]{3,8}$/.test(style.fillTo)) {
    const gid = "enrShapeGrad";
    const defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${escapeXmlAttr(fill)}"/><stop offset="1" stop-color="${escapeXmlAttr(style.fillTo)}"/></linearGradient></defs>`;
    svg = svg.replace(/(<svg\b[^>]*>)/, `$1${defs}`).replaceAll(`fill="${escapeXmlAttr(fill)}"`, `fill="url(#${gid})"`);
  }
  return svg;
}

function escapeXmlAttr(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;"));
}

export function sceneShapeDataUrl(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

/** SVG de señalética (ya viene como SVG completo 24×24). */
export function sceneSafetySvgMarkup(id: string): string {
  return sceneSafetyDef(id)?.svg ?? "";
}

/** Catálogo resumido para asistentes/validaciones. */
export function sceneShapeCatalogCounts(): { vectors: number; safety: number; emoji: number } {
  return { vectors: VECTOR_SHAPES.length, safety: SAFETY_SHAPES.length, emoji: EMOJI_SHAPES.length };
}
