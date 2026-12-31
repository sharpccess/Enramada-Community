/**
 * Tropikal Enramada — MUNDOS TEMÁTICOS (datos puros).
 *
 * 10 mundos que visten todo a la vez: tema/paleta (EnramadaTheme completo),
 * fondo recomendado, bichos, tipografía, sonido ambiental y efecto sugerido.
 * `enramadaThemeOf(world)` los resuelve vía WORLD_THEMES.
 */
import { ENRAMADA_WORLDS, type EnramadaEffectId, type EnramadaWorldId } from "./model";
import type { EnramadaBackdrop } from "./backdrops";
import type { EnramadaTheme } from "./render";
import type { TrunkPalette } from "./organicTrunk";
export { ENRAMADA_WORLDS };

export interface WorldCopy {
  es: string;
  en: string;
  pt: string;
  fr: string;
  de: string;
  tagline: { es: string; en: string; pt: string; fr: string; de: string };
  desc: { es: string; en: string; pt: string; fr: string; de: string };
}

export const ENRAMADA_WORLD_LABELS: Record<EnramadaWorldId, WorldCopy> = {
  alien: {
    es: "Alien · 8.º pasajero", en: "Alien · 8th passenger", pt: "Alien · 8.º passageiro", fr: "Alien · 8e passager", de: "Alien · 8. Passagier",
    tagline: { es: "Horror bioluminiscente", en: "Bioluminescent horror", pt: "Horror bioluminescente", fr: "Horreur bioluminescente", de: "Biolumineszenter Horror" },
    desc: { es: "Nave oscura, savia ácida y huevos que laten.", en: "Dark hull, acid sap and pulsing eggs.", pt: "Casco escuro, seiva ácida e ovos pulsantes.", fr: "Coque sombre, sève acide et œufs qui palpitent.", de: "Dunkler Rumpf, ätzender Saft und pulsierende Eier." },
  },
  halloween: {
    es: "Halloween", en: "Halloween", pt: "Halloween", fr: "Halloween", de: "Halloween",
    tagline: { es: "Bosque embrujado", en: "Haunted grove", pt: "Bosque assombrado", fr: "Bois hanté", de: "Verwunschener Wald" },
    desc: { es: "Calabazas, murciélagos y niebla violeta.", en: "Pumpkins, bats and violet mist.", pt: "Abóboras, morcegos e névoa violeta.", fr: "Citrouilles, chauves-souris et brume violette.", de: "Kürbisse, Fledermäuse und violetter Nebel." },
  },
  navidad: {
    es: "Navidad", en: "Christmas", pt: "Natal", fr: "Noël", de: "Weihnachten",
    tagline: { es: "Pino, oro y nieve", en: "Pine, gold and snow", pt: "Pinheiro, ouro e neve", fr: "Pin, or et neige", de: "Tanne, Gold und Schnee" },
    desc: { es: "Luces cálidas, acebo y regalos.", en: "Warm lights, holly and gifts.", pt: "Luzes quentes, azevinho e presentes.", fr: "Lumières chaudes, houx et cadeaux.", de: "Warmes Licht, Stechpalme und Geschenke." },
  },
  amor: {
    es: "Amor y amistad", en: "Love & friendship", pt: "Amor e amizade", fr: "Amour et amitié", de: "Liebe & Freundschaft",
    tagline: { es: "Rosas y corazones", en: "Roses and hearts", pt: "Rosas e corações", fr: "Roses et cœurs", de: "Rosen und Herzen" },
    desc: { es: "Vino, rosa y oro romántico.", en: "Wine, rose and romantic gold.", pt: "Vinho, rosa e ouro romântico.", fr: "Vin, rose et or romantique.", de: "Wein, Rosé und romantisches Gold." },
  },
  guerra: {
    es: "Guerra", en: "War", pt: "Guerra", fr: "Guerre", de: "Krieg",
    tagline: { es: "Trincheras y brasas", en: "Trenches and embers", pt: "Trincheiras e brasas", fr: "Tranchées et braises", de: "Schützengräben und Glut" },
    desc: { es: "Alambre de espino, hollín y fuego.", en: "Barbed wire, soot and fire.", pt: "Arame farpado, fuligem e fogo.", fr: "Fil barbelé, suie et feu.", de: "Stacheldraht, Ruß und Feuer." },
  },
  terror: {
    es: "Terror / Miedo", en: "Terror / Fear", pt: "Terror / Medo", fr: "Terreur / Peur", de: "Terror / Angst",
    tagline: { es: "Niebla y espectros", en: "Mist and specters", pt: "Névoa e espectros", fr: "Brume et spectres", de: "Nebel und Gespenster" },
    desc: { es: "Negro frío, verde enfermizo y susurros.", en: "Cold black, sickly green and whispers.", pt: "Preto frio, verde doentio e sussurros.", fr: "Noir froid, vert maladif et murmures.", de: "Kaltes Schwarz, kränkliches Grün und Flüstern." },
  },
  alegria: {
    es: "Alegría", en: "Joy", pt: "Alegria", fr: "Joie", de: "Freude",
    tagline: { es: "Sol y flores", en: "Sun and blossoms", pt: "Sol e flores", fr: "Soleil et fleurs", de: "Sonne und Blumen" },
    desc: { es: "Turquesa luminoso, amarillo y coral.", en: "Bright turquoise, yellow and coral.", pt: "Turquesa luminoso, amarelo e coral.", fr: "Turquoise lumineux, jaune et corail.", de: "Leuchtendes Türkis, Gelb und Korall." },
  },
  fiesta: {
    es: "Fiesta", en: "Party", pt: "Festa", fr: "Fête", de: "Party",
    tagline: { es: "Confeti y neón", en: "Confetti and neon", pt: "Confete e neon", fr: "Confettis et néon", de: "Konfetti und Neon" },
    desc: { es: "Magenta, cian y serpentinas.", en: "Magenta, cyan and streamers.", pt: "Magenta, ciano e serpentinas.", fr: "Magenta, cyan et serpentins.", de: "Magenta, Cyan und Luftschlangen." },
  },
  accion: {
    es: "Acción", en: "Action", pt: "Ação", fr: "Action", de: "Action",
    tagline: { es: "Chispas y velocidad", en: "Sparks and speed", pt: "Faíscas e velocidade", fr: "Étincelles et vitesse", de: "Funken und Tempo" },
    desc: { es: "Carbón, carmesí y fogonazos.", en: "Charcoal, crimson and muzzle flashes.", pt: "Carvão, carmesim e clarões.", fr: "Charbon, cramoisi et éclairs.", de: "Kohle, Karmin und Mündungsfeuer." },
  },
  muertos: {
    es: "Día de Muertos", en: "Day of the Dead", pt: "Dia dos Mortos", fr: "Día de Muertos", de: "Día de Muertos",
    tagline: { es: "Cempasúchil y velas", en: "Marigolds and candles", pt: "Cempasúchil e velas", fr: "Cempasúchil et bougies", de: "Cempasúchil und Kerzen" },
    desc: { es: "Índigo profundo, cempasúchil y hueso.", en: "Deep indigo, marigold and bone.", pt: "Índigo profundo, cempasúchil e osso.", fr: "Indigo profond, cempasúchil et os.", de: "Tiefes Indigo, Cempasúchil und Knochen." },
  },
};

export const WORLD_BACKDROP: Record<EnramadaWorldId, EnramadaBackdrop> = {
  alien: "bubbles", halloween: "nebula", navidad: "starfield", amor: "bokeh", guerra: "rain",
  terror: "rain", alegria: "aurora", fiesta: "plasma", accion: "plasma", muertos: "bokeh",
};
export const WORLD_CRITTERS: Record<EnramadaWorldId, "sober" | "vivo"> = {
  alien: "vivo", halloween: "vivo", navidad: "vivo", amor: "sober", guerra: "sober",
  terror: "sober", alegria: "vivo", fiesta: "vivo", accion: "vivo", muertos: "sober",
};
export const WORLD_FONT: Record<EnramadaWorldId, { display: string; body: string }> = {
  alien: { display: '"Consolas","Cascadia Code","Courier New",monospace', body: '"Segoe UI",system-ui,sans-serif' },
  halloween: { display: 'Georgia,"Times New Roman",serif', body: '"Segoe UI",system-ui,sans-serif' },
  navidad: { display: 'Georgia,"Times New Roman",serif', body: '"Segoe UI",system-ui,sans-serif' },
  amor: { display: 'Georgia,"Palatino Linotype",serif', body: '"Segoe UI",system-ui,sans-serif' },
  guerra: { display: '"Courier New",Consolas,monospace', body: '"Segoe UI",system-ui,sans-serif' },
  terror: { display: 'Georgia,"Times New Roman",serif', body: '"Segoe UI",system-ui,sans-serif' },
  alegria: { display: '"Trebuchet MS","Segoe UI",sans-serif', body: '"Segoe UI",system-ui,sans-serif' },
  fiesta: { display: '"Trebuchet MS","Segoe UI",sans-serif', body: '"Segoe UI",system-ui,sans-serif' },
  accion: { display: 'Impact,"Arial Black",sans-serif', body: '"Segoe UI",system-ui,sans-serif' },
  muertos: { display: 'Georgia,"Palatino Linotype",serif', body: '"Segoe UI",system-ui,sans-serif' },
};
export const WORLD_SOUND: Record<EnramadaWorldId, { ambient: "aurora" | "tormenta" | "abisal" | "bosque" | "nocturno"; label: { es: string; en: string; pt: string; fr: string; de: string } }> = {
  alien: { ambient: "abisal", label: { es: "Zumbido de nave", en: "Hull hum", pt: "Zumbido da nave", fr: "Bourdonnement de coque", de: "Rumpfbrummen" } },
  halloween: { ambient: "nocturno", label: { es: "Noche embrujada", en: "Haunted night", pt: "Noite assombrada", fr: "Nuit hantée", de: "Spuknacht" } },
  navidad: { ambient: "aurora", label: { es: "Campanas suaves", en: "Soft bells", pt: "Sinos suaves", fr: "Cloches douces", de: "Sanfte Glocken" } },
  amor: { ambient: "aurora", label: { es: "Cuerdas cálidas", en: "Warm strings", pt: "Cordas quentes", fr: "Cordes chaudes", de: "Warme Saiten" } },
  guerra: { ambient: "tormenta", label: { es: "Tambores lejanos", en: "Distant drums", pt: "Tambores distantes", fr: "Tambours lointains", de: "Ferne Trommeln" } },
  terror: { ambient: "nocturno", label: { es: "Susurros", en: "Whispers", pt: "Sussurros", fr: "Murmures", de: "Geflüster" } },
  alegria: { ambient: "bosque", label: { es: "Mañana soleada", en: "Sunny morning", pt: "Manhã ensolarada", fr: "Matin ensoleillé", de: "Sonniger Morgen" } },
  fiesta: { ambient: "bosque", label: { es: "Ritmo de fiesta", en: "Party groove", pt: "Ritmo de festa", fr: "Rythme de fête", de: "Party-Rhythmus" } },
  accion: { ambient: "tormenta", label: { es: "Pulso de persecución", en: "Chase pulse", pt: "Pulso de perseguição", fr: "Pouls de poursuite", de: "Jagd-Takt" } },
  muertos: { ambient: "nocturno", label: { es: "Velas y copal", en: "Candles and copal", pt: "Velas e copal", fr: "Bougies et copal", de: "Kerzen und Copal" } },
};
export const WORLD_SUGGESTED_EFFECT: Record<EnramadaWorldId, EnramadaEffectId> = {
  alien: "alien-egg", halloween: "pumpkin", navidad: "gift", amor: "heart-bloom", guerra: "blast",
  terror: "crypt", alegria: "confetti", fiesta: "confetti", accion: "portal", muertos: "candle",
};

export function isEnramadaWorld(v: unknown): v is EnramadaWorldId {
  return typeof v === "string" && (ENRAMADA_WORLDS as readonly string[]).includes(v);
}

interface WorldSeed {
  bg: [string, string, string];
  glow: [string, string];
  trunk: [string, string, string, string, string, string]; // base, mid, light, highlight, crack, moss
  leaf: [string, string, string, string]; // light, mid, dark, flower
  accent: string;
  energy: [string, string, string]; // core, glow, tail
  metal: [string, string, string]; // dark, mid, light
  card: [string, string, string, string]; // plate, rim, text, note
  pollen: string;
}

function trunkPal(s: WorldSeed): TrunkPalette {
  const [base, mid, light, highlight, crack, moss] = s.trunk;
  const [ll, , ld, _flower] = s.leaf;
  return {
    base, mid, light, highlight, crack, deep: crack, moss,
    podLight: light, podMid: mid, podDark: crack, podRing: crack,
    leafLight: ll, leafDark: ld, leafVein: highlight, glow: s.glow[0],
  };
}

function makeTheme(id: EnramadaWorldId, s: WorldSeed): EnramadaTheme {
  const [bgTop, bgMid, bgBottom] = s.bg;
  const [ga, gb] = s.glow;
  const [ll, lm, ld, flower] = s.leaf;
  const [eCore, eGlow, eTail] = s.energy;
  const [mDark, mMid, mLight] = s.metal;
  const [plate, rim, main, note] = s.card;
  return {
    name: id,
    particleKind: id,
    bgTop, bgMid, bgBottom,
    backdropGlowA: ga, backdropGlowB: gb,
    grainLight: "rgba(255,255,255,0.025)", grainDark: "rgba(0,0,0,0.05)",
    trunk: trunkPal(s),
    cableDark: mDark, cableMid: mMid, cableLight: mLight, clamp: mMid, clampHi: s.accent,
    energyCore: eCore, energyGlow: eGlow, energyTail: eTail, spark: s.accent,
    vineStem: lm, vineStemHi: ll, leafLight: ll, leafDark: ld, leafVein: s.trunk[3], flower,
    leafMid: lm, leafStroke: ld,
    ribbonLight: mLight, ribbonMid: mMid, ribbonDark: mDark, ribbonShade: mDark,
    chainDark: mDark, chainMid: mMid, chainLight: mLight, chainHi: s.accent,
    boltCore: eCore, boltGlow: eGlow, boltTail: eTail, boltSpark: s.accent,
    cardFrameLight: mLight, cardFrameMid: mMid, cardFrameDark: mDark, cardPlate: plate, cardRim: rim,
    textMain: main, textNote: note, textHalo: "rgba(0,0,0,0.55)",
    pollen: s.pollen, firefly: s.accent,
    accent: s.accent,
  };
}

const SEEDS: Record<EnramadaWorldId, WorldSeed> = {
  alien: {
    bg: ["#08160f", "#05100c", "#020705"], glow: ["rgba(120,255,90,0.22)", "rgba(90,60,180,0.16)"],
    trunk: ["#3c5130", "#2c3d25", "#6f8f4a", "#d8ff8a", "#0b1408", "#5f8f3a"],
    leaf: ["#b6ff5a", "#4f8f32", "#1c4a26", "#c08bff"],
    accent: "#9dff4f", energy: ["#eaffc4", "#7dff3a", "#1f7a2c"],
    metal: ["#0c1c12", "#2b4a34", "#86c98c"], card: ["#0b1a12", "#2f6a3a", "#eaffd8", "#b9d8ae"], pollen: "#b9ff7a",
  },
  halloween: {
    bg: ["#1a0e22", "#100818", "#06030b"], glow: ["rgba(255,138,31,0.24)", "rgba(140,80,255,0.16)"],
    trunk: ["#5a3a22", "#402815", "#8a5628", "#ffb04a", "#1a0d06", "#5c6b2c"],
    leaf: ["#ffb347", "#7a5a2c", "#3a2a18", "#b06bff"],
    accent: "#ff8a1f", energy: ["#fff3d0", "#ff9a2f", "#6a2bd0"],
    metal: ["#1a0f0a", "#4a2c18", "#c98a4a"], card: ["#170d12", "#6a3a2a", "#fff1dc", "#d8bfa8"], pollen: "#ffb04a",
  },
  navidad: {
    bg: ["#082018", "#05150f", "#020906"], glow: ["rgba(255,215,106,0.22)", "rgba(255,90,90,0.14)"],
    trunk: ["#4a3420", "#362515", "#7a5a32", "#ffe6a8", "#1a1008", "#2f6a3f"],
    leaf: ["#b8e986", "#2f8a4a", "#184a2c", "#ff5a5a"],
    accent: "#ffd76a", energy: ["#fff8e0", "#ffd76a", "#b83a3a"],
    metal: ["#1a140c", "#5a4326", "#e6c270"], card: ["#0b1a12", "#8a6a2a", "#fff8e6", "#d8ccb0"], pollen: "#fff1c4",
  },
  amor: {
    bg: ["#220c1a", "#150812", "#080308"], glow: ["rgba(255,111,174,0.24)", "rgba(255,194,216,0.14)"],
    trunk: ["#6a3a48", "#4a2532", "#96606e", "#ffd0de", "#200810", "#7a3a5a"],
    leaf: ["#ffc2d8", "#ff6fae", "#a83a6a", "#ffe08a"],
    accent: "#ff6fae", energy: ["#fff0f6", "#ff7ab8", "#b02a6a"],
    metal: ["#1a0a12", "#5a2a3c", "#e6a0b8"], card: ["#1c0a14", "#8a3a5a", "#fff0f6", "#e2c0d0"], pollen: "#ffc2d8",
  },
  guerra: {
    bg: ["#1a1810", "#100f0a", "#060504"], glow: ["rgba(255,106,61,0.2)", "rgba(180,160,90,0.14)"],
    trunk: ["#4a4230", "#35301f", "#7a6f4a", "#ffd08a", "#14110a", "#5a6a3a"],
    leaf: ["#c9b36a", "#7a6a3a", "#3a3420", "#ff6a3d"],
    accent: "#ff8a3d", energy: ["#fff0c8", "#ff7a2f", "#8a2a10"],
    metal: ["#14120c", "#3a3626", "#a89a6a"], card: ["#14130c", "#5a5232", "#f6f0dc", "#cfc6a8"], pollen: "#ffb066",
  },
  terror: {
    bg: ["#0c0c16", "#080810", "#030308"], glow: ["rgba(180,255,90,0.16)", "rgba(122,107,255,0.14)"],
    trunk: ["#3a3a48", "#282834", "#5a5a70", "#c8ffb0", "#0c0c14", "#3a5a3a"],
    leaf: ["#b4ff5a", "#5a8a4a", "#243a2c", "#7a6bff"],
    accent: "#b4ff5a", energy: ["#f0ffe0", "#9dff5a", "#3a2a8a"],
    metal: ["#101018", "#30303e", "#8a8aa8"], card: ["#0c0c14", "#3a3a5a", "#eef0ff", "#b8bad8"], pollen: "#b4ff5a",
  },
  alegria: {
    bg: ["#0c2440", "#081a30", "#030a16"], glow: ["rgba(255,212,71,0.2)", "rgba(77,225,255,0.18)"],
    trunk: ["#7a5a2a", "#5a401e", "#b08a3a", "#fff0a8", "#201408", "#4a9a4a"],
    leaf: ["#ffe680", "#ffd447", "#4da85a", "#ff7a6a"],
    accent: "#ffd447", energy: ["#fffbe0", "#ffd447", "#4de1ff"],
    metal: ["#14202c", "#3a5a6a", "#ffd447"], card: ["#0a1a2a", "#3a8a9a", "#fffdf0", "#c8e6f0"], pollen: "#ffe680",
  },
  fiesta: {
    bg: ["#220a36", "#160724", "#08020f"], glow: ["rgba(255,90,209,0.24)", "rgba(90,240,255,0.18)"],
    trunk: ["#6a3a6a", "#4a2450", "#a05aa0", "#ffd0f0", "#1c0820", "#3a8a7a"],
    leaf: ["#5af0ff", "#ff5ad1", "#8a2a8a", "#ffe04a"],
    accent: "#ff5ad1", energy: ["#fff0ff", "#ff5ad1", "#3ac0ff"],
    metal: ["#160a22", "#4a2a6a", "#e08ae0"], card: ["#180a26", "#7a2a8a", "#fff0ff", "#dcc0e8"], pollen: "#5af0ff",
  },
  accion: {
    bg: ["#1c0c08", "#120806", "#060302"], glow: ["rgba(255,122,47,0.26)", "rgba(255,210,63,0.14)"],
    trunk: ["#4a2a1c", "#361e12", "#7a4228", "#ffd08a", "#140806", "#5a4a2a"],
    leaf: ["#ffd23f", "#ff7a2f", "#7a3418", "#ff3d3d"],
    accent: "#ff7a2f", energy: ["#fff3d6", "#ff7a2f", "#b02a14"],
    metal: ["#140a08", "#40261a", "#c98a5a"], card: ["#140a08", "#6a2e1a", "#fff2e0", "#e0c0a8"], pollen: "#ffd23f",
  },
  muertos: {
    bg: ["#1c0e2e", "#120a20", "#06030c"], glow: ["rgba(255,157,47,0.22)", "rgba(169,92,255,0.18)"],
    trunk: ["#4a2a5a", "#342040", "#7a4a8a", "#ffd08a", "#140a1c", "#6a4a3a"],
    leaf: ["#ffb347", "#ff9d2f", "#a85a2a", "#ff5ad1"],
    accent: "#ff9d2f", energy: ["#fff4dc", "#ff9d2f", "#a95cff"],
    metal: ["#160c22", "#4a2a5a", "#d8a0e0"], card: ["#140a1e", "#6a3a7a", "#fff4e6", "#dcc8d8"], pollen: "#ffb347",
  },
};

export const WORLD_THEMES: Record<EnramadaWorldId, EnramadaTheme> = {
  alien: makeTheme("alien", SEEDS.alien),
  halloween: makeTheme("halloween", SEEDS.halloween),
  navidad: makeTheme("navidad", SEEDS.navidad),
  amor: makeTheme("amor", SEEDS.amor),
  guerra: makeTheme("guerra", SEEDS.guerra),
  terror: makeTheme("terror", SEEDS.terror),
  alegria: makeTheme("alegria", SEEDS.alegria),
  fiesta: makeTheme("fiesta", SEEDS.fiesta),
  accion: makeTheme("accion", SEEDS.accion),
  muertos: makeTheme("muertos", SEEDS.muertos),
};

export function enramadaWorldThemeOf(world: EnramadaWorldId): EnramadaTheme {
  return WORLD_THEMES[world] ?? WORLD_THEMES.halloween;
}
export function worldOfTheme(name: unknown): EnramadaWorldId | null {
  return typeof name === "string" && isEnramadaWorld(name) ? name : null;
}
export function worldFontOfTheme(name: unknown): { display: string; body: string } | null {
  const w = worldOfTheme(name);
  return w ? WORLD_FONT[w] : null;
}
