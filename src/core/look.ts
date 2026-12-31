










import { cxT } from "../i18n/cx";
import { cxField, type Lang } from "./i18nLocal";
export type EnramadaLookId =
  | "normal"
  | "negativo"
  | "cuadro"
  | "rayas"
  | "cine"
  | "fosforo-verde"
  | "fosforo-ambar"
  | "fosforo-gris"
  | "vhs"
  | "vhs-danado"
  | "super8"
  | "oleo"
  | "acuarela"
  | "boceto"
  | "tinta"
  | "wireframe"
  | "comic"
  | "poster";

export type EnramadaLookFxId = Exclude<EnramadaLookId, "normal">;
export type EnramadaLookGroupId = "clasicos" | "retro" | "pictoricos" | "graficos";

export interface EnramadaLookGroup {
  id: EnramadaLookGroupId;
  nameEs: string;
  nameEn: string;
  namePt: string;
  nameFr: string;
  nameDe: string;
  looks: readonly EnramadaLookFxId[];
}

export interface EnramadaLookMeta {
  id: EnramadaLookFxId;
  group: EnramadaLookGroupId;
  /** "2d" = Canvas 2D puro (blends + texturas); "gl" = pase WebGL2. */
  kind: "2d" | "gl";
  /** Look 2D al que se degrada si el pase real no está disponible. */
  fallback: EnramadaLookId;
  /** true si la apariencia tiene vida propia (grano, parpadeo, barrido). */
  animated: boolean;
  nameEs: string;
  nameEn: string;
  namePt: string;
  nameFr: string;
  nameDe: string;
  hintEs: string;
  hintEn: string;
  hintPt: string;
  hintFr: string;
  hintDe: string;
}

/** Orden canónico (el mismo de menús y sondas). "normal" = sin look. */
export const ENRAMADA_LOOK_IDS: readonly EnramadaLookId[] = [
  "normal",
  "negativo",
  "cuadro",
  "rayas",
  "cine",
  "fosforo-verde",
  "fosforo-ambar",
  "fosforo-gris",
  "vhs",
  "vhs-danado",
  "super8",
  "oleo",
  "acuarela",
  "boceto",
  "tinta",
  "wireframe",
  "comic",
  "poster",
];

export const ENRAMADA_LOOK_FX_IDS: readonly EnramadaLookFxId[] = [
  "negativo",
  "cuadro",
  "rayas",
  "cine",
  "fosforo-verde",
  "fosforo-ambar",
  "fosforo-gris",
  "vhs",
  "vhs-danado",
  "super8",
  "oleo",
  "acuarela",
  "boceto",
  "tinta",
  "wireframe",
  "comic",
  "poster",
];

export const ENRAMADA_LOOK_GROUPS: readonly EnramadaLookGroup[] = [
  { id: "clasicos", nameEs: "Clásicos", nameEn: "Classics", namePt: "Clássicos", nameFr: "Classiques", nameDe: "Klassiker", looks: ["negativo", "cuadro", "rayas", "cine"] },
  {
    id: "retro",
    nameEs: "Retro",
    nameEn: "Retro",
    namePt: "Retro",
    nameFr: "Rétro",
    nameDe: "Retro",
    looks: ["fosforo-verde", "fosforo-ambar", "fosforo-gris", "vhs", "vhs-danado", "super8"],
  },
  { id: "pictoricos", nameEs: "Pictóricos", nameEn: "Painterly", namePt: "Pictóricos", nameFr: "Picturaux", nameDe: "Malerisch", looks: ["oleo", "acuarela", "boceto", "tinta"] },
  { id: "graficos", nameEs: "Gráficos", nameEn: "Graphic", namePt: "Gráficos", nameFr: "Graphiques", nameDe: "Grafisch", looks: ["wireframe", "comic", "poster"] },
];

export const ENRAMADA_LOOK_META: Record<EnramadaLookFxId, EnramadaLookMeta> = {
  negativo: {
    id: "negativo",
    group: "clasicos",
    kind: "2d",
    fallback: "normal",
    animated: false,
    nameEs: "Negativo",
    nameEn: "Negative",
    namePt: "Negativo",
    nameFr: "Négatif",
    nameDe: "Negativ",
    hintEs: "Inversión de color como un negativo fotográfico",
    hintEn: "Color inversion like a photo negative",
    hintPt: "Inversão de cor como um negativo fotográfico",
    hintFr: "Inversion des couleurs comme un négatif photo",
    hintDe: "Farbumkehrung wie ein Foto-Negativ",
  },
  cuadro: {
    id: "cuadro",
    group: "clasicos",
    kind: "2d",
    fallback: "normal",
    animated: true,
    nameEs: "Cuadro antiguo",
    nameEn: "Old painting",
    namePt: "Quadro antigo",
    nameFr: "Tableau ancien",
    nameDe: "Altes Gemälde",
    hintEs: "Sepia, lino, viñeta y grano de cuadro antiguo",
    hintEn: "Sepia, linen weave, vignette and aged-painting grain",
    hintPt: "Sépia, linho, vinheta e granulação de quadro antigo",
    hintFr: "Sépia, toile de lin, vignettage et grain de tableau ancien",
    hintDe: "Sepia, Leinwandgewebe, Vignette und Alterungskorn",
  },
  rayas: {
    id: "rayas",
    group: "clasicos",
    kind: "2d",
    fallback: "normal",
    animated: true,
    nameEs: "Rayas CRT",
    nameEn: "CRT lines",
    namePt: "Listras CRT",
    nameFr: "Lignes CRT",
    nameDe: "CRT-Linien",
    hintEs: "Líneas de barrido, tinte de fósforo y parpadeo de monitor",
    hintEn: "Scanlines, phosphor tint and monitor flicker",
    hintPt: "Linhas de varredura, tom de fósforo e cintilação de monitor",
    hintFr: "Lignes de balayage, teinte phosphore et scintillement de moniteur",
    hintDe: "Abtastzeilen, Phosphorton und Monitorflimmern",
  },
  cine: {
    id: "cine",
    group: "clasicos",
    kind: "2d",
    fallback: "normal",
    animated: true,
    nameEs: "Cine mudo",
    nameEn: "Silent film",
    namePt: "Cinema mudo",
    nameFr: "Cinéma muet",
    nameDe: "Stummfilm",
    hintEs: "Blanco y negro con grano fuerte, parpadeo y viñeta",
    hintEn: "Black and white with heavy grain, flicker and vignette",
    hintPt: "Preto e branco com granulação forte, cintilação e vinheta",
    hintFr: "Noir et blanc avec grain marqué, scintillement et vignettage",
    hintDe: "Schwarzweiß mit starkem Korn, Flimmern und Vignette",
  },
  "fosforo-verde": {
    id: "fosforo-verde",
    group: "retro",
    kind: "gl",
    fallback: "rayas",
    animated: true,
    nameEs: "Fósforo verde",
    nameEn: "Green phosphor",
    namePt: "Fósforo verde",
    nameFr: "Phosphore vert",
    nameDe: "Grüner Phosphor",
    hintEs: "Monitor de fósforo verde (P1): curvatura, líneas de barrido y halación de terminal antigua",
    hintEn: "Green phosphor monitor (P1): curvature, scanlines and old-terminal halation",
    hintPt: "Monitor de fósforo verde (P1): curvatura, linhas de varredura e halo de terminal antigo",
    hintFr: "Moniteur à phosphore vert (P1) : courbure, lignes de balayage et halo de vieux terminal",
    hintDe: "Grüner Phosphor-Monitor (P1): Krümmung, Abtastzeilen und Halation alter Terminals",
  },
  "fosforo-ambar": {
    id: "fosforo-ambar",
    group: "retro",
    kind: "gl",
    fallback: "rayas",
    animated: true,
    nameEs: "Fósforo ámbar",
    nameEn: "Amber phosphor",
    namePt: "Fósforo âmbar",
    nameFr: "Phosphore ambre",
    nameDe: "Bernstein-Phosphor",
    hintEs: "Monitor de fósforo ámbar (P3): pantalla cálida de terminal con curvatura, barrido y halación",
    hintEn: "Amber phosphor monitor (P3): warm terminal screen with curvature, scanlines and halation",
    hintPt: "Monitor de fósforo âmbar (P3): tela quente de terminal com curvatura, varredura e halo",
    hintFr: "Moniteur à phosphore ambre (P3) : écran chaud de terminal avec courbure, balayage et halo",
    hintDe: "Bernstein-Phosphor-Monitor (P3): warmer Terminal-Bildschirm mit Krümmung, Abtastzeilen und Halation",
  },
  "fosforo-gris": {
    id: "fosforo-gris",
    group: "retro",
    kind: "gl",
    fallback: "rayas",
    animated: true,
    nameEs: "Fósforo gris",
    nameEn: "Gray phosphor",
    namePt: "Fósforo cinza",
    nameFr: "Phosphore gris",
    nameDe: "Grauer Phosphor",
    hintEs: "Monitor de fósforo gris (P4): pantalla monocroma de PC antigua con curvatura y líneas de barrido",
    hintEn: "Gray phosphor monitor (P4): monochrome vintage-PC screen with curvature and scanlines",
    hintPt: "Monitor de fósforo cinza (P4): tela monocromática de PC antigo com curvatura e linhas de varredura",
    hintFr: "Moniteur à phosphore gris (P4) : écran monochrome de vieux PC avec courbure et lignes de balayage",
    hintDe: "Grauer Phosphor-Monitor (P4): monochromer Vintage-PC-Bildschirm mit Krümmung und Abtastzeilen",
  },
  vhs: {
    id: "vhs",
    group: "retro",
    kind: "gl",
    fallback: "rayas",
    animated: true,
    nameEs: "VHS",
    nameEn: "VHS",
    namePt: "VHS",
    nameFr: "VHS",
    nameDe: "VHS",
    hintEs: "Cinta doméstica: croma que sangra, jitter, tracking ocasional y REC ● con contador",
    hintEn: "Home tape: bleeding chroma, jitter, occasional tracking and REC ● with counter",
    hintPt: "Fita doméstica: croma que vaza, jitter, tracking ocasional e REC ● com contador",
    hintFr: "Cassette domestique : chroma qui bave, jitter, tracking intermittent et REC ● avec compteur",
    hintDe: "Heimkassette: ausblutende Chroma, Jitter, gelegentliches Tracking und REC ● mit Zähler",
  },
  "vhs-danado": {
    id: "vhs-danado",
    group: "retro",
    kind: "gl",
    fallback: "rayas",
    animated: true,
    nameEs: "VHS dañado",
    nameEn: "Damaged VHS",
    namePt: "VHS danificado",
    nameFr: "VHS endommagé",
    nameDe: "Beschädigtes VHS",
    hintEs: "Cinta mal grabada: tracking en oleadas, tearing, saltos, nieve y dropouts",
    hintEn: "Badly recorded tape: tracking in waves, tearing, jumps, snow and dropouts",
    hintPt: "Fita mal gravada: tracking em ondas, tearing, saltos, neve e dropouts",
    hintFr: "Cassette mal enregistrée : tracking ondulant, tearing, sauts, neige et dropouts",
    hintDe: "Schlecht aufgenommene Kassette: welliges Tracking, Tearing, Sprünge, Schnee und Dropouts",
  },
  super8: {
    id: "super8",
    group: "retro",
    kind: "gl",
    fallback: "cine",
    animated: true,
    nameEs: "Super 8",
    nameEn: "Super 8",
    namePt: "Super 8",
    nameFr: "Super 8",
    nameDe: "Super 8",
    hintEs: "Película casera en color: grano grueso, gate weave, polvo, arañazos y luces filtradas",
    hintEn: "Color home movie: coarse grain, gate weave, dust, scratches and light leaks",
    hintPt: "Filme caseiro em cores: granulação grossa, gate weave, poeira, arranhões e luzes filtradas",
    hintFr: "Film familial en couleur : grain épais, gate weave, poussière, rayures et fuites de lumière",
    hintDe: "Farbiger Heimfilm: grobes Korn, Gate Weave, Staub, Kratzer und Lichtlecks",
  },
  oleo: {
    id: "oleo",
    group: "pictoricos",
    kind: "gl",
    fallback: "cuadro",
    animated: false,
    nameEs: "Óleo",
    nameEn: "Oil paint",
    namePt: "Óleo",
    nameFr: "Huile",
    nameDe: "Öl",
    hintEs: "Pinceladas espesas que funden el detalle sin perder la forma",
    hintEn: "Thick brushwork that blends detail while keeping shapes",
    hintPt: "Pinceladas espessas que fundem o detalhe sem perder a forma",
    hintFr: "Touches épaisses qui fondent le détail sans perdre les formes",
    hintDe: "Dicke Pinselstriche, die Details mischen, ohne Formen zu verlieren",
  },
  acuarela: {
    id: "acuarela",
    group: "pictoricos",
    kind: "gl",
    fallback: "cuadro",
    animated: false,
    nameEs: "Acuarela",
    nameEn: "Watercolor",
    namePt: "Aquarela",
    nameFr: "Aquarelle",
    nameDe: "Aquarell",
    hintEs: "Lavado húmedo con bordes de pigmento y grano (opción: papel)",
    hintEn: "Wet wash with pigment edges and grain (optional paper)",
    hintPt: "Lavagem úmida com bordas de pigmento e granulação (opção: papel)",
    hintFr: "Lavis humide avec bords de pigment et grain (option : papier)",
    hintDe: "Nasser Farbauftrag mit Pigmenträndern und Korn (Option: Papier)",
  },
  boceto: {
    id: "boceto",
    group: "pictoricos",
    kind: "gl",
    fallback: "cine",
    animated: false,
    nameEs: "Boceto a lápiz",
    nameEn: "Pencil sketch",
    namePt: "Esboço a lápis",
    nameFr: "Croquis au crayon",
    nameDe: "Bleistiftskizze",
    hintEs: "Lápiz claro y sombreado a rayas (opción: papel crema)",
    hintEn: "Light pencil and hatched shading (optional cream paper)",
    hintPt: "Lápis claro e sombreamento em listras (opção: papel creme)",
    hintFr: "Crayon clair et ombrage hachuré (option : papier crème)",
    hintDe: "Heller Bleistift und schraffierte Schattierung (Option: cremefarbenes Papier)",
  },
  tinta: {
    id: "tinta",
    group: "pictoricos",
    kind: "gl",
    fallback: "cine",
    animated: false,
    nameEs: "Tinta",
    nameEn: "Ink",
    namePt: "Tinta",
    nameFr: "Encre",
    nameDe: "Tinte",
    hintEs: "Trazo contundente, manchas planas y punteado (opción: papel)",
    hintEn: "Bold strokes, flat ink shapes and stipple (optional paper)",
    hintPt: "Traço firme, manchas planas e pontilhado (opção: papel)",
    hintFr: "Traits fermes, aplats d’encre et pointillage (option : papier)",
    hintDe: "Kräftige Striche, flache Tintenformen und Punktierung (Option: Papier)",
  },
  wireframe: {
    id: "wireframe",
    group: "graficos",
    kind: "gl",
    fallback: "rayas",
    animated: true,
    nameEs: "Wireframe",
    nameEn: "Wireframe",
    namePt: "Wireframe",
    nameFr: "Wireframe",
    nameDe: "Wireframe",
    hintEs: "Bordes y curvas de nivel luminosas sobre fondo oscuro",
    hintEn: "Glowing edges and contour lines on a dark ground",
    hintPt: "Bordas e curvas de nível luminosas sobre fundo escuro",
    hintFr: "Arêtes et courbes de niveau lumineuses sur fond sombre",
    hintDe: "Leuchtende Kanten und Höhenlinien auf dunklem Grund",
  },
  comic: {
    id: "comic",
    group: "graficos",
    kind: "gl",
    fallback: "cine",
    animated: false,
    nameEs: "Cómic",
    nameEn: "Comic",
    namePt: "Quadrinhos",
    nameFr: "BD",
    nameDe: "Comic",
    hintEs: "Color plano, contorno negro grueso y trama de puntos",
    hintEn: "Flat color, thick black outline and halftone dots",
    hintPt: "Cor plana, contorno preto grosso e trama de pontos",
    hintFr: "Couleur plate, contour noir épais et trame de points",
    hintDe: "Flache Farbe, dicke schwarze Kontur und Halbtonpunkte",
  },
  poster: {
    id: "poster",
    group: "graficos",
    kind: "gl",
    fallback: "negativo",
    animated: false,
    nameEs: "Póster",
    nameEn: "Poster",
    namePt: "Pôster",
    nameFr: "Affiche",
    nameDe: "Poster",
    hintEs: "Paleta pop de serigrafía con pocos tonos y desregistro",
    hintEn: "Pop screenprint palette with few tones and misregistration",
    hintPt: "Paleta pop de serigrafia com poucos tons e desregistro",
    hintFr: "Palette pop de sérigraphie avec peu de tons et défaut de repérage",
    hintDe: "Pop-Siebdruckpalette mit wenigen Tönen und Passerversatz",
  },
};

const LOOK_ID_SET: ReadonlySet<string> = new Set<string>(ENRAMADA_LOOK_IDS);

/** Looks pictóricos con «Papel» opcional: por defecto pintan sobre el fondo del
 *  tema; el interruptor «Papel» (por mapa) les devuelve el lienzo crema. */
export function lookSupportsPaper(id: unknown): boolean {
  const c = cleanLook(id);
  return c === "acuarela" || c === "boceto" || c === "tinta";
}

/** Sanea cualquier valor a un look conocido; desconocido o vacío → "normal". */
export function cleanLook(v: unknown): EnramadaLookId {
  if (typeof v === "string" && LOOK_ID_SET.has(v)) return v as EnramadaLookId;
  return "normal";
}

/** ¿Es un look con efecto (distinto de "normal")? */
export function isLookFx(v: unknown): v is EnramadaLookFxId {
  return typeof v === "string" && v !== "normal" && LOOK_ID_SET.has(v);
}

/** Metadatos de un look con efecto; "normal" o desconocido → null. */
export function lookMeta(id: unknown): EnramadaLookMeta | null {
  const clean = cleanLook(id);
  return clean === "normal" ? null : ENRAMADA_LOOK_META[clean];
}

/** ¿Necesita pase WebGL2? */
export function isGlLook(id: unknown): boolean {
  const meta = lookMeta(id);
  return !!meta && meta.kind === "gl";
}

/** ¿Su apariencia se anima con el tiempo (grano, parpadeo, barrido)? */
export function isAnimatedLook(id: unknown): boolean {
  const meta = lookMeta(id);
  return !!meta && meta.animated;
}

/** Look 2D al que degradar cuando el pase real no está disponible. */
export function lookFallback(id: unknown): EnramadaLookId {
  const meta = lookMeta(id);
  return meta ? cleanLook(meta.fallback) : "normal";
}

/** Opciones para selector UI: [{id:"normal",...}, ...grupos]. */
export function lookChoices(
  lang: Lang,
): Array<{ id: EnramadaLookId; label: string; hint: string }> {
  const out: Array<{ id: EnramadaLookId; label: string; hint: string }> = [
    {
      id: "normal",
      label: cxT(lang, "Ninguno", "None", "Nenhum", "Aucun", "Keine"),
      hint: cxT(lang, "Escena tal cual, sin filtro", "Scene as is, no filter", "Cena como está, sem filtro", "Scène telle quelle, sans filtre", "Szene unverändert, ohne Filter"),
    },
  ];
  for (const g of ENRAMADA_LOOK_GROUPS) {
    for (const id of g.looks) {
      const m = ENRAMADA_LOOK_META[id];
      out.push({
        id,
        label: cxField(m, "name", lang),
        hint: cxField(m, "hint", lang),
      });
    }
  }
  return out;
}
