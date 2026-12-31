/**
 * Tropikal Enramada — EFECTOS ESPECIALES DE REVELADO (Canvas 2D puro).
 *
 * Motor de 33 efectos (32 seleccionables + el legado oculto `typewriter`) en
 * 5 familias estéticas (classic, fantasy, nature, tech, party) y 9 familias
 * semánticas (`effectSemantics.ts`). Cada efecto es una cáscara temática que
 * tapa al nodo (progress=0) y se abre con una coreografía (progress 0→1, por
 * defecto 1800 ms) dejando una cola de partículas residuales (EFFECT_RESIDUAL_MS). Deterministas.
 */
import { ENRAMADA_EFFECTS, isEnramadaEffect, type EnramadaEffectId, type EnramadaWorldId } from "./model";
import type { EnramadaTheme } from "./render";
import { clamp01, mulberry32 } from "./effectMotion";
import { glow, rr, type EffectDrawCtx, type EffectDrawFn } from "./effectKit";
import {
  drawAlienEgg,
  drawBlast,
  drawCandle,
  drawConfetti,
  drawCrypt,
  drawGift,
  drawHeartBloom,
  drawPortal,
  drawPumpkin,
} from "./effectDraw/classic";
import { drawChest, drawPotion, drawRelic } from "./effectDraw/fantasy";
import { drawBloom, drawButterfly, drawSeed } from "./effectDraw/nature";
import { drawHolo, drawRocket, drawTeleport } from "./effectDraw/tech";
import { drawCake, drawDice, drawTypewriter } from "./effectDraw/party";
import { drawBloque } from "./effectDraw/voxel";
import { drawAssembly } from "./effectDraw/mech";
import {
  drawBeacon,
  drawBridge,
  drawBulb,
  drawFlag,
  drawGears,
  drawHammer,
  drawHourglass,
  drawKey,
  drawScales,
  drawShield,
} from "./effectDraw/meaning";

export const EFFECT_OPEN_MS = 1800;
export const EFFECT_MS_MIN = 500;
export const EFFECT_MS_MAX = 4000;
export const EFFECT_MS_DEFAULT = 1800;
export const EFFECT_RESIDUAL_MS = 2600;

/** Sanea una duración de efecto (ms): finita → entero 500..4000; si no, undefined. */
export function cleanEffectMs(v: unknown): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  return Math.round(v < EFFECT_MS_MIN ? EFFECT_MS_MIN : v > EFFECT_MS_MAX ? EFFECT_MS_MAX : v);
}

/** Duración efectiva de apertura en ms (por defecto EFFECT_OPEN_MS). */
export function effectDurationMs(ms?: number): number {
  return cleanEffectMs(ms) ?? EFFECT_OPEN_MS;
}

export type EffectCategory = "classic" | "fantasy" | "nature" | "tech" | "party";
export const EFFECT_CATEGORIES: readonly EffectCategory[] = ["classic", "fantasy", "nature", "tech", "party"];

export interface EffectCopy {
  es: string;
  en: string;
  pt: string;
  fr: string;
  de: string;
  descEs: string;
  descEn: string;
  descPt: string;
  descFr: string;
  descDe: string;
}

export const EFFECT_CATEGORY: Record<EnramadaEffectId, EffectCategory> = {
  "alien-egg": "classic",
  pumpkin: "classic",
  gift: "classic",
  "heart-bloom": "classic",
  crypt: "classic",
  confetti: "classic",
  portal: "classic",
  blast: "classic",
  candle: "classic",
  chest: "fantasy",
  potion: "fantasy",
  relic: "fantasy",
  bloom: "nature",
  seed: "nature",
  butterfly: "nature",
  holo: "tech",
  rocket: "tech",
  teleport: "tech",
  dice: "party",
  typewriter: "party",
  cake: "party",
  assembly: "tech",
  hammer: "classic",
  gears: "tech",
  bulb: "tech",
  scales: "classic",
  key: "fantasy",
  flag: "classic",
  shield: "fantasy",
  beacon: "classic",
  bridge: "tech",
  hourglass: "classic",
  bloque: "tech",
};

export const EFFECT_LABELS: Record<EnramadaEffectId, EffectCopy> = {
  "alien-egg": { es: "Huevo alien", en: "Alien egg", pt: "Ovo alienígena", descEs: "Huevo orgánico que se abre en pétalos con esporas luminosas.", descEn: "Organic egg opening in petals with glowing spores.", descPt: "Ovo orgânico que se abre em pétalas com esporos luminosos.", fr: "Œuf alien", de: "Alien-Ei", descFr: "Œuf organique qui s'ouvre en pétales avec des spores lumineuses.", descDe: "Organisches Ei, das sich in Blütenblättern mit leuchtenden Sporen öffnet." },
  pumpkin: { es: "Calabaza", en: "Pumpkin", pt: "Abóbora", descEs: "Calabaza tallada cuya tapa se levanta entre brasas.", descEn: "Carved pumpkin whose lid lifts amid embers.", descPt: "Abóbora entalhada cuja tampa se levanta entre brasas.", fr: "Citrouille", de: "Kürbis", descFr: "Citrouille sculptée dont le couvercle se soulève parmi les braises.", descDe: "Geschnitzter Kürbis, dessen Deckel sich zwischen Glut hebt." },
  gift: { es: "Regalo", en: "Gift", pt: "Presente", descEs: "Caja de regalo con lazo que salta y revela el interior.", descEn: "Wrapped gift box whose bow pops open.", descPt: "Caixa de presente com laço que salta e revela o interior.", fr: "Cadeau", de: "Geschenk", descFr: "Boîte cadeau avec ruban qui saute et révèle l'intérieur.", descDe: "Geschenkbox mit Schleife, die aufspringt und das Innere zeigt." },
  "heart-bloom": { es: "Corazón en flor", en: "Heart bloom", pt: "Coração em flor", descEs: "Capullo de corazón que florece en pétalos y corazones.", descEn: "Heart bud blooming into petals and little hearts.", descPt: "Botão de coração que floresce em pétalas e corações.", fr: "Cœur en fleur", de: "Herzblüte", descFr: "Bouton de cœur qui éclot en pétales et petits cœurs.", descDe: "Herzknospe, die zu Blütenblättern und kleinen Herzen aufblüht." },
  crypt: { es: "Cripta", en: "Crypt", pt: "Cripta", descEs: "Cripta de piedra que se abre con niebla espectral.", descEn: "Stone crypt sliding open with spectral mist.", descPt: "Cripta de pedra que se abre com névoa espectral.", fr: "Crypte", de: "Krypte", descFr: "Crypte de pierre qui s'ouvre avec une brume spectrale.", descDe: "Steinkrypta, die sich mit geisterhaftem Nebel öffnet." },
  confetti: { es: "Piñata de confeti", en: "Confetti burst", pt: "Explosão de confete", descEs: "Bola de fiesta que estalla en confeti y serpentinas.", descEn: "Party ball bursting into confetti and streamers.", descPt: "Bola de festa que explode em confetes e serpentinas.", fr: "Piñata de confettis", de: "Konfetti-Piñata", descFr: "Boule de fête qui éclate en confettis et serpentins.", descDe: "Partyball, der in Konfetti und Luftschlangen explodiert." },
  portal: { es: "Portal", en: "Portal", pt: "Portal", descEs: "Brecha de energía que se rasga y se abre con chispas.", descEn: "Energy rift tearing open with sparks.", descPt: "Brecha de energia que se rasga e se abre com faíscas.", fr: "Portail", de: "Portal", descFr: "Faille d'énergie qui se déchire et s'ouvre en étincelles.", descDe: "Energieriss, der mit Funken aufreißt und sich öffnet." },
  blast: { es: "Explosión", en: "Blast", pt: "Explosão", descEs: "Caja de suministros que estalla en fogonazo y chispas.", descEn: "Supply crate bursting in flash and sparks.", descPt: "Caixa de suprimentos que explode em clarão e faíscas.", fr: "Explosion", de: "Explosion", descFr: "Caisse de ravitaillement qui explose en éclair et étincelles.", descDe: "Vorratskiste, die in Blitz und Funken explodiert." },
  candle: { es: "Vela de muertos", en: "Candle", pt: "Vela dos mortos", descEs: "Vela y cempasúchil que florecen con luz cálida.", descEn: "Candle and marigold blooming with warm light.", descPt: "Vela e cempasúchil que florescem com luz quente.", fr: "Bougie des morts", de: "Totenkerze", descFr: "Bougie et souci qui fleurissent d'une lumière chaude.", descDe: "Kerze und Ringelblume, die in warmem Licht erblühen." },
  chest: { es: "Cofre del tesoro", en: "Treasure chest", pt: "Baú do tesouro", descEs: "Cofre de madera y oro que revienta su tapa entre monedas y destellos.", descEn: "Wooden gold-trimmed chest popping its lid amid coins and glints.", descPt: "Baú de madeira e ouro que arrebenta a tampa entre moedas e brilhos.", fr: "Coffre au trésor", de: "Schatztruhe", descFr: "Coffre en bois et or qui fait sauter son couvercle dans un éclat de pièces.", descDe: "Holztruhe mit Gold, die ihren Deckel zwischen Münzen und Glitzern aufsprengt." },
  potion: { es: "Poción", en: "Potion", pt: "Poção", descEs: "Frasco burbujeante que estalla en vapor de colores.", descEn: "Bubbling flask bursting into colourful vapor.", descPt: "Frasco borbulhante que explode em vapor colorido.", fr: "Potion", de: "Trank", descFr: "Fiole bouillonnante qui éclate en vapeur colorée.", descDe: "Blubbernde Phiole, die in farbigen Dampf explodiert." },
  relic: { es: "Reliquia", en: "Relic", pt: "Relíquia", descEs: "Amuleto antiguo que gira, destella y libera su luz dorada.", descEn: "Ancient amulet spinning, flaring and releasing golden light.", descPt: "Amuleto antigo que gira, brilha e libera sua luz dourada.", fr: "Relique", de: "Reliquie", descFr: "Amulette ancienne qui tourne, scintille et libère sa lumière dorée.", descDe: "Uraltes Amulett, das sich dreht, funkelt und goldenes Licht freisetzt." },
  bloom: { es: "Flor", en: "Bloom", pt: "Flor", descEs: "Capullo que despliega pétalos y polen luminoso.", descEn: "Bud unfurling petals and glowing pollen.", descPt: "Botão que desdobra pétalas e pólen luminoso.", fr: "Floraison", de: "Blüte", descFr: "Bouton qui déploie ses pétales et un pollen lumineux.", descDe: "Knospe, die Blütenblätter und leuchtenden Pollen entfaltet." },
  seed: { es: "Semilla", en: "Seed", pt: "Semente", descEs: "Semilla que germina en brotes y hojas al instante.", descEn: "Seed germinating into sprouts and leaves in a flash.", descPt: "Semente que germina em brotos e folhas na hora.", fr: "Graine", de: "Samen", descFr: "Graine qui germe en pousses et feuilles instantanément.", descDe: "Samen, der sofort zu Trieben und Blättern keimt." },
  butterfly: { es: "Mariposa", en: "Butterfly", pt: "Borboleta", descEs: "Capullo de alas que se abren y levantan el vuelo.", descEn: "Wing cocoon opening and taking flight.", descPt: "Casulo de asas que se abrem e levantam voo.", fr: "Papillon", de: "Schmetterling", descFr: "Cocon d'ailes qui s'ouvrent et prennent leur envol.", descDe: "Flügelkokon, der sich öffnet und abhebt." },
  holo: { es: "Holograma", en: "Hologram", pt: "Holograma", descEs: "Proyección digital que parpadea, escanea y se materializa.", descEn: "Digital projection flickering, scanning and materialising.", descPt: "Projeção digital que pisca, escaneia e se materializa.", fr: "Hologramme", de: "Hologramm", descFr: "Projection numérique qui grésille, scanne et se matérialise.", descDe: "Digitale Projektion, die flackert, scannt und sich materialisiert." },
  rocket: { es: "Cohete", en: "Rocket", pt: "Foguete", descEs: "Cohete que enciende la mecha y despega entre llamas y humo.", descEn: "Rocket igniting and lifting off amid flames and smoke.", descPt: "Foguete que acende o pavio e decola entre chamas e fumaça.", fr: "Fusée", de: "Rakete", descFr: "Fusée qui allume sa mèche et décolle dans les flammes et la fumée.", descDe: "Rakete, die die Lunte entzündet und zwischen Flammen und Rauch abhebt." },
  teleport: { es: "Teletransporte", en: "Teleport", pt: "Teletransporte", descEs: "Haz de luz que desintegra la cápsula y la recompone.", descEn: "Light beam dematerialising the capsule and reassembling it.", descPt: "Feixe de luz que desintegra a cápsula e a recompõe.", fr: "Téléportation", de: "Teleportation", descFr: "Faisceau de lumière qui désintègre la capsule et la recompose.", descDe: "Lichtstrahl, der die Kapsel auflöst und neu zusammensetzt." },
  dice: { es: "Dado", en: "Dice", pt: "Dado", descEs: "Dado que rueda, bota y estalla en confeti de colores.", descEn: "Die tumbling, bouncing and bursting into colourful confetti.", descPt: "Dado que rola, quica e explode em confetes coloridos.", fr: "Dé", de: "Würfel", descFr: "Dé qui roule, rebondit et éclate en confettis colorés.", descDe: "Würfel, der rollt, springt und in buntem Konfetti explodiert." },
  typewriter: { es: "Máquina de escribir", en: "Typewriter", pt: "Máquina de escrever", descEs: "Carro que teclea, avanza y dispara la hoja al viento.", descEn: "Carriage typing, advancing and flinging the sheet away.", descPt: "Carro que digita, avança e arremessa a folha ao vento.", fr: "Machine à écrire", de: "Schreibmaschine", descFr: "Chariot qui tape, avance et envoie la feuille au vent.", descDe: "Wagen, der tippt, vorrückt und das Blatt in den Wind schleudert." },
  cake: { es: "Pastel", en: "Cake", pt: "Bolo", descEs: "Pastel con velas que se apagan entre confeti y dulces.", descEn: "Candle-topped cake blowing out amid confetti and sweets.", descPt: "Bolo com velas que se apagam entre confetes e doces.", fr: "Gâteau", de: "Kuchen", descFr: "Gâteau avec bougies qui s'éteignent dans des confettis et des bonbons.", descDe: "Kuchen mit Kerzen, die zwischen Konfetti und Süßigkeiten ausgehen." },
  assembly: { es: "Ensamblaje", en: "Assembly", pt: "Montagem", descEs: "Placas de armadura que se despliegan, giran e encajan hasta revelar el nodo.", descEn: "Armor plates unfolding, spinning and snapping into place to reveal the node.", descPt: "Placas de armadura que se desdobram, giram e se encaixam até revelar o nó.", fr: "Assemblage", de: "Montage", descFr: "Plaques d'armure qui se déploient, tournent et s'emboîtent pour révéler le nœud.", descDe: "Rüstungsplatten, die sich entfalten, drehen und einrasten, um den Knoten zu zeigen." },
  hammer: { es: "Martillo y yunque", en: "Hammer & anvil", pt: "Martelo e bigorna", descEs: "Martillo que se alza, golpea el yunque y salta en chispas: trabajo y ejecución.", descEn: "Hammer raised and striking the anvil in sparks: work and execution.", descPt: "Martelo que se ergue, golpeia a bigorna e solta faíscas: trabalho e execução.", fr: "Marteau et enclume", de: "Hammer & Amboss", descFr: "Marteau qui se lève, frappe l'enclume et jaillit en étincelles : travail et exécution.", descDe: "Hammer, der sich hebt, den Amboss schlägt und Funken sprüht: Arbeit und Ausführung." },
  gears: { es: "Engranajes", en: "Gears", pt: "Engrenagens", descEs: "Ruedas dentadas que encajan y giran: proceso, operación y equipo.", descEn: "Meshing cogwheels turning: process, operation and teamwork.", descPt: "Rodas dentadas que se encaixam e giram: processo, operação e equipe.", fr: "Engrenages", de: "Zahnräder", descFr: "Roues dentées qui s'engrènent et tournent : processus, opération et équipe.", descDe: "Ineinandergreifende Zahnräder, die sich drehen: Prozess, Ablauf und Team." },
  bulb: { es: "Bombilla", en: "Light bulb", pt: "Lâmpada", descEs: "Bombilla que se enciende con filamento y rayos: idea e innovación.", descEn: "Bulb lighting up with filament and rays: idea and innovation.", descPt: "Lâmpada que acende com filamento e raios: ideia e inovação.", fr: "Ampoule", de: "Glühbirne", descFr: "Ampoule qui s'allume avec filament et rayons : idée et innovation.", descDe: "Glühbirne, die mit Glühfaden und Strahlen aufleuchtet: Idee und Innovation." },
  scales: { es: "Balanza", en: "Scales", pt: "Balança", descEs: "Balanza que se inclina y equilibra con pesas: decisión y evaluación.", descEn: "Scales tipping and balancing with weights: decision and evaluation.", descPt: "Balança que se inclina e equilibra com pesos: decisão e avaliação.", fr: "Balance", de: "Waage", descFr: "Balance qui penche et s'équilibre avec des poids : décision et évaluation.", descDe: "Waage, die sich neigt und mit Gewichten ausgleicht: Entscheidung und Bewertung." },
  key: { es: "Llave que abre", en: "Key that opens", pt: "Chave que abre", descEs: "Llave que gira y abre un candado con destello: solución y desbloqueo.", descEn: "Key turning and popping a padlock open in a flash: solution and unlock.", descPt: "Chave que gira e abre um cadeado com brilho: solução e desbloqueio.", fr: "Clé qui ouvre", de: "Schlüssel, der öffnet", descFr: "Clé qui tourne et ouvre un cadenas dans un éclair : solution et déblocage.", descDe: "Schlüssel, der sich dreht und ein Schloss mit Blitz öffnet: Lösung und Entsperren." },
  flag: { es: "Bandera y meta", en: "Flag & goal", pt: "Bandeira e meta", descEs: "Mástil que se clava y bandera que ondea al viento: meta, hito y logro.", descEn: "Pole planted and flag unfurling in the wind: goal, milestone and achievement.", descPt: "Mastro que se finca e bandeira que tremula ao vento: meta, marco e conquista.", fr: "Drapeau et objectif", de: "Flagge & Ziel", descFr: "Mât planté et drapeau qui flotte au vent : objectif, jalon et réussite.", descDe: "Mast eingepflanzt und Flagge im Wind: Ziel, Meilenstein und Erfolg." },
  shield: { es: "Escudo", en: "Shield", pt: "Escudo", descEs: "Escudo que se forma y detiene un impacto con ondas: riesgo y protección.", descEn: "Shield forming and blocking an impact with shockwaves: risk and protection.", descPt: "Escudo que se forma e detém um impacto com ondas: risco e proteção.", fr: "Bouclier", de: "Schild", descFr: "Bouclier qui se forme et bloque un impact en ondes de choc : risque et protection.", descDe: "Schild, das sich bildet und einen Aufprall mit Schockwellen abwehrt: Risiko und Schutz." },
  beacon: { es: "Faro", en: "Beacon", pt: "Farol", descEs: "Haz de luz que barre desde la torre: visión, dirección y liderazgo.", descEn: "Light beam sweeping from the tower: vision, direction and leadership.", descPt: "Feixe de luz que varre da torre: visão, direção e liderança.", fr: "Phare", de: "Leuchtturm", descFr: "Faisceau de lumière qui balaie depuis la tour : vision, direction et leadership.", descDe: "Lichtstrahl, der vom Turm schwenkt: Vision, Richtung und Führung." },
  bridge: { es: "Puente", en: "Bridge", pt: "Ponte", descEs: "Tablones y arco que se despliegan y unen dos orillas: alianza e integración.", descEn: "Planks and arch unfolding to join two shores: alliance and integration.", descPt: "Tábuas e arco que se desdobram e unem duas margens: aliança e integração.", fr: "Pont", de: "Brücke", descFr: "Planches et arche qui se déploient pour relier deux rives : alliance et intégration.", descDe: "Planken und Bogen, die sich entfalten und zwei Ufer verbinden: Bündnis und Integration." },
  hourglass: { es: "Reloj de arena", en: "Hourglass", pt: "Ampulheta", descEs: "Arena que cae y reloj que se da la vuelta: plazo, urgencia y tiempo.", descEn: "Sand falling and hourglass flipping over: deadline, urgency and time.", descPt: "Areia que cai e relógio que vira: prazo, urgência e tempo.", fr: "Sablier", de: "Sanduhr", descFr: "Sable qui tombe et sablier qui se retourne : délai, urgence et temps.", descDe: "Fallender Sand und Sanduhr, die sich dreht: Frist, Eile und Zeit." },
  bloque: { es: "Bloque", en: "Block", pt: "Bloco", descEs: "Bloque voxel que se agrieta y estalla en cubitos para revelar el nodo.", descEn: "Voxel block that cracks and bursts into little cubes to reveal the node.", descPt: "Bloco voxel que racha e explode em cubinhos para revelar o nó.", fr: "Bloc", de: "Block", descFr: "Bloc voxel qui se fissure et éclate en petits cubes pour révéler le nœud.", descDe: "Voxelblock, der aufbricht und in kleine Würfel zerspringt, um den Knoten zu zeigen." },
};

export const EFFECT_WORLD: Record<EnramadaEffectId, EnramadaWorldId> = {
  "alien-egg": "alien",
  pumpkin: "halloween",
  gift: "navidad",
  "heart-bloom": "amor",
  crypt: "terror",
  confetti: "fiesta",
  portal: "accion",
  blast: "guerra",
  candle: "muertos",
  chest: "accion",
  potion: "halloween",
  relic: "accion",
  bloom: "alegria",
  seed: "alegria",
  butterfly: "alegria",
  holo: "accion",
  rocket: "accion",
  teleport: "accion",
  dice: "fiesta",
  typewriter: "fiesta",
  cake: "fiesta",
  assembly: "accion",
  hammer: "accion",
  gears: "accion",
  bulb: "alegria",
  scales: "accion",
  key: "accion",
  flag: "fiesta",
  shield: "guerra",
  beacon: "accion",
  bridge: "accion",
  hourglass: "accion",
  bloque: "accion",
};

export type EffectSfxId =
  | "pop"
  | "wood"
  | "sparkle"
  | "bell"
  | "whoosh"
  | "boom"
  | "fire"
  | "bubbles"
  | "glass"
  | "clatter"
  | "zap"
  | "rocket"
  | "rumble"
  | "flutter"
  | "typewriter"
  | "party"
  | "gong";

export const EFFECT_SFX: Record<EnramadaEffectId, EffectSfxId> = {
  "alien-egg": "bubbles",
  pumpkin: "wood",
  gift: "pop",
  "heart-bloom": "sparkle",
  crypt: "rumble",
  confetti: "party",
  portal: "whoosh",
  blast: "boom",
  candle: "fire",
  chest: "bell",
  potion: "bubbles",
  relic: "gong",
  bloom: "sparkle",
  seed: "pop",
  butterfly: "flutter",
  holo: "zap",
  rocket: "rocket",
  teleport: "zap",
  dice: "clatter",
  typewriter: "typewriter",
  cake: "party",
  assembly: "clatter",
  hammer: "clatter",
  gears: "clatter",
  bulb: "sparkle",
  scales: "bell",
  key: "clatter",
  flag: "flutter",
  shield: "gong",
  beacon: "sparkle",
  bridge: "wood",
  hourglass: "glass",
  bloque: "wood",
};

export const EFFECT_DRAWERS: Record<EnramadaEffectId, EffectDrawFn> = {
  "alien-egg": drawAlienEgg,
  pumpkin: drawPumpkin,
  gift: drawGift,
  "heart-bloom": drawHeartBloom,
  crypt: drawCrypt,
  confetti: drawConfetti,
  portal: drawPortal,
  blast: drawBlast,
  candle: drawCandle,
  chest: drawChest,
  potion: drawPotion,
  relic: drawRelic,
  bloom: drawBloom,
  seed: drawSeed,
  butterfly: drawButterfly,
  holo: drawHolo,
  rocket: drawRocket,
  teleport: drawTeleport,
  dice: drawDice,
  typewriter: drawTypewriter,
  cake: drawCake,
  assembly: drawAssembly,
  hammer: drawHammer,
  gears: drawGears,
  bulb: drawBulb,
  scales: drawScales,
  key: drawKey,
  flag: drawFlag,
  shield: drawShield,
  beacon: drawBeacon,
  bridge: drawBridge,
  hourglass: drawHourglass,
  bloque: drawBloque,
};

export interface EffectShellOptions {
  ctx: CanvasRenderingContext2D;
  kind: EnramadaEffectId;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Progreso LINEAL 0..1 (sin easing). */
  progress: number;
  /** ms desde el inicio de la apertura (para la cola residual). */
  elapsedMs?: number;
  /** Duración de la apertura en ms (500..4000; por defecto EFFECT_OPEN_MS). */
  durationMs?: number;
  timeMs: number;
  theme: EnramadaTheme;
  reduced: boolean;
  seed?: number;
}

function hashKind(kind: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < kind.length; i++) {
    h ^= kind.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Dibuja la cáscara/efecto sobre el nodo (x,y centro; w,h caja del contenido). */
export function drawEffectShell(o: EffectShellOptions): void {
  const { ctx, kind, theme } = o;
  if (!ctx || !isEnramadaEffect(kind)) return;
  const x = Number.isFinite(o.x) ? o.x : 0;
  const y = Number.isFinite(o.y) ? o.y : 0;
  const w = Math.max(40, Number.isFinite(o.w) ? o.w : 120);
  const h = Math.max(32, Number.isFinite(o.h) ? o.h : 80);
  const dur = effectDurationMs(o.durationMs);
  const reduced = !!o.reduced;
  let u = clamp01(o.progress);
  if (reduced) u = u >= 0.5 ? 1 : 0;
  const closed = u <= 0;
  const final = u >= 1;
  const t = reduced ? 0 : Number.isFinite(o.timeMs) ? o.timeMs : 0;
  let elapsedMs: number;
  if (reduced) elapsedMs = final ? Infinity : 0;
  else if (typeof o.elapsedMs === "number" && Number.isFinite(o.elapsedMs)) elapsedMs = Math.max(0, o.elapsedMs);
  else elapsedMs = final ? Infinity : u * dur;
  let inTail = final && Number.isFinite(elapsedMs) && elapsedMs > dur;
  let tailAge = inTail ? elapsedMs - dur : -1;
  let tail01 = inTail ? clamp01(tailAge / EFFECT_RESIDUAL_MS) : 0;
  if (inTail && tail01 >= 1) {
    inTail = false;
    tailAge = -1;
    tail01 = 0;
    elapsedMs = Infinity;
  }
  const seed = Math.floor(Number.isFinite(o.seed) ? (o.seed as number) : 1) >>> 0;
  const accent = theme?.accent || "#ffb347";
  const rng = mulberry32((seed ^ 0x9e3779b9 ^ hashKind(kind)) >>> 0);
  const d: EffectDrawCtx = {
    ctx,
    kind,
    x,
    y,
    w,
    h,
    W: w + 34,
    H: h + 34,
    u,
    t,
    accent,
    seed,
    rng,
    reduced,
    theme,
    elapsedMs,
    durationMs: dur,
    inTail,
    tailAge,
    tail01,
    final,
    closed,
  };
  ctx.save();
  try {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    EFFECT_DRAWERS[kind](d);
  } finally {
    ctx.restore();
  }
}

/** Miniatura animada para la galería de efectos (progress lineal 0..1). */
export function drawEffectPreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  kind: EnramadaEffectId,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  opts?: { durationMs?: number; elapsedMs?: number },
): void {
  if (!ctx || !(w > 0) || !(h > 0) || !isEnramadaEffect(kind)) return;
  const W = Number.isFinite(w) ? w : 260;
  const H = Number.isFinite(h) ? h : 150;
  const acc = theme?.accent || "#ffb347";
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme?.bgTop || "#0c0c16");
  bg.addColorStop(1, theme?.bgBottom || "#04040a");
  ctx.fillStyle = bg;
  rr(ctx, 0, 0, W, H, 10);
  ctx.fill();
  glow(ctx, W / 2, H / 2, Math.max(W, H) * 0.55, acc, 0.16);
  /* Contenido de ejemplo siempre opaco: la cáscara lo tapa en progress=0 y lo deja ver en progress=1. */
  const cw = W * 0.38;
  const ch = H * 0.34;
  ctx.save();
  rr(ctx, W / 2 - cw / 2, H / 2 - ch / 2, cw, ch, 9);
  ctx.fillStyle = theme?.cardPlate || "#14141c";
  ctx.fill();
  ctx.strokeStyle = acc;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = theme?.textMain || "#ffffff";
  rr(ctx, W / 2 - cw * 0.3, H / 2 - ch * 0.16, cw * 0.6, 5, 2);
  ctx.fill();
  ctx.globalAlpha = 0.65;
  rr(ctx, W / 2 - cw * 0.24, H / 2 + 2, cw * 0.48, 3, 2);
  ctx.fill();
  rr(ctx, W / 2 - cw * 0.2, H / 2 + 10, cw * 0.4, 3, 2);
  ctx.fill();
  ctx.restore();
  /* Cáscara centrada y escalada al preview. */
  const boxW = W * 0.4;
  const boxH = H * 0.36;
  const k = Math.min(1, (W * 0.86) / (boxW + 40), (H * 0.86) / (boxH + 40));
  const p = clamp01(progress);
  const dur = effectDurationMs(opts?.durationMs);
  const el =
    typeof opts?.elapsedMs === "number" && Number.isFinite(opts.elapsedMs)
      ? Math.max(0, opts.elapsedMs)
      : p >= 1
        ? Infinity
        : p * dur;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(k, k);
  drawEffectShell({
    ctx,
    kind,
    x: 0,
    y: 0,
    w: boxW,
    h: boxH,
    progress: p,
    elapsedMs: el,
    durationMs: dur,
    timeMs,
    theme,
    reduced,
    seed: 7,
  });
  ctx.restore();
  ctx.restore();
}

export { ENRAMADA_EFFECTS, isEnramadaEffect };
