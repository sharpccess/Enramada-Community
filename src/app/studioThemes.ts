/**
 * Temas de la app (piel de la familia Tropikal Studio) — F0.6.
 *
 * Porte fiel del catálogo de Tropikal Studio (`src/lib/themes.ts`): 11 temas
 * con sus ids, nombres en español del Studio, familia, esquema y tratamiento
 * de cromo (`data-chrome`). El de fábrica es «Neón caramelo» (`candy`).
 *
 * Este módulo es puro (sin CSS ni React): el catálogo y la lógica de cromo se
 * usan desde el host, la UI y la sonda `tool/verify_app.ts`. Las variables de
 * cada tema viven en `src/app/themes.css` bajo `:root[data-theme="…"]`.
 *
 * Los temas de contenido del mapa (bosque/cobre/neón/tinta/pizarra) son otra
 * cosa y viven en `src/app/map-themes.css` (`data-map-theme`).
 */

import type { Lang } from "../strings";import { type Lang5 } from "../i18n/cx";import { cxFlat } from "./i18nText";

export const STUDIO_THEME_KEY = "enramada-theme";

export type StudioThemeId =
  | "dark"
  | "blue"
  | "obsidian"
  | "graphite"
  | "candy"
  | "amethyst"
  | "emerald"
  | "office-dark"
  | "glass-dark"
  | "arcade-dark"
  | "industrial-dark";

export type StudioThemeFamily = "legacy" | "office" | "glass" | "arcade" | "industrial";
export type StudioScheme = "dark" | "light";
export type StudioChrome = "metal" | "precision" | "paper" | "glass" | "neon" | "steel";

export interface StudioThemeDef {
  id: StudioThemeId;
  label: Record<Lang5, string>;
  family: StudioThemeFamily;
  scheme: StudioScheme;
  chrome: StudioChrome;
  /** Muestra de color para el selector: [fondo, acento, acento-2]. */
  swatch: [string, string, string];
}

/** Mismo orden que el catálogo del Studio. */
export const STUDIO_THEMES: StudioThemeDef[] = [
  {
    id: "dark",
    label: { es: "Oscuro", en: "Dark", pt: "Escuro", fr: "Sombre", de: "Dunkel" },
    family: "legacy",
    scheme: "dark",
    chrome: "metal",
    swatch: ["#0a0f15", "#2dd4bf", "#f5b544"],
  },
  {
    id: "blue",
    label: { es: "Azul", en: "Blue", pt: "Azul", fr: "Bleu", de: "Blau" },
    family: "legacy",
    scheme: "light",
    chrome: "precision",
    swatch: ["#d6e8f4", "#007acc", "#9a4e00"],
  },
  {
    id: "obsidian",
    label: { es: "Obsidiana", en: "Obsidian", pt: "Obsidiana", fr: "Obsidienne", de: "Obsidian" },
    family: "legacy",
    scheme: "dark",
    chrome: "metal",
    swatch: ["#0b1017", "#22d3ee", "#f5c451"],
  },
  {
    id: "graphite",
    label: { es: "Grafito cromado", en: "Chrome graphite", pt: "Grafite cromado", fr: "Graphite chromé", de: "Verchromtes Grafit" },
    family: "legacy",
    scheme: "dark",
    chrome: "metal",
    swatch: ["#12151a", "#cbd5e1", "#8ab4f8"],
  },
  {
    id: "candy",
    label: { es: "Neón caramelo", en: "Candy neon", pt: "Neon caramelo", fr: "Néon bonbon", de: "Bonbon-Neon" },
    family: "legacy",
    scheme: "dark",
    chrome: "metal",
    swatch: ["#140d24", "#ff6ec7", "#61e8ff"],
  },
  {
    id: "amethyst",
    label: { es: "Amatista real", en: "Royal amethyst", pt: "Amatista real", fr: "Améthyste royale", de: "Königsamythyst" },
    family: "legacy",
    scheme: "dark",
    chrome: "metal",
    swatch: ["#120b20", "#f2c66d", "#b18cff"],
  },
  {
    id: "emerald",
    label: { es: "Esmeralda latón", en: "Emerald brass", pt: "Esmeralda latão", fr: "Émeraude laiton", de: "Smaragd-Messing" },
    family: "legacy",
    scheme: "dark",
    chrome: "metal",
    swatch: ["#081711", "#34d399", "#d4a94f"],
  },
  {
    id: "office-dark",
    label: { es: "Oficina oscura", en: "Office dark", pt: "Escritório escuro", fr: "Bureau sombre", de: "Büro dunkel" },
    family: "office",
    scheme: "dark",
    chrome: "paper",
    swatch: ["#1b1f26", "#7fb3ec", "#e08b80"],
  },
  {
    id: "glass-dark",
    label: { es: "Cristal oscuro", en: "Glass dark", pt: "Vidro escuro", fr: "Verre sombre", de: "Glas dunkel" },
    family: "glass",
    scheme: "dark",
    chrome: "glass",
    swatch: ["#1e2936", "#56c8f0", "#b39cff"],
  },
  {
    id: "arcade-dark",
    label: { es: "Arcade oscuro", en: "Arcade dark", pt: "Arcade escuro", fr: "Arcade sombre", de: "Arcade dunkel" },
    family: "arcade",
    scheme: "dark",
    chrome: "neon",
    swatch: ["#0c1222", "#41e6ff", "#ff5bd0"],
  },
  {
    id: "industrial-dark",
    label: { es: "Industrial oscura", en: "Industrial dark", pt: "Industrial escuro", fr: "Industriel sombre", de: "Industrie dunkel" },
    family: "industrial",
    scheme: "dark",
    chrome: "steel",
    swatch: ["#171b1f", "#7fd18b", "#e8b45a"],
  },
];

export const STUDIO_THEME_IDS: StudioThemeId[] = STUDIO_THEMES.map((t) => t.id);

/** Tema de fábrica (igual que Tropikal Studio): Neón caramelo. */
export const DEFAULT_STUDIO_THEME: StudioThemeId = "candy";

const BY_ID: Record<string, StudioThemeDef> = {};
for (const t of STUDIO_THEMES) BY_ID[t.id] = t;

export function isStudioThemeId(v: unknown): v is StudioThemeId {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(BY_ID, v);
}

export function studioThemeDef(id: StudioThemeId): StudioThemeDef {
  return BY_ID[id] ?? BY_ID[DEFAULT_STUDIO_THEME];
}

/** Tratamiento de cromo según la lógica del Studio (metal/precision/paper/glass/neon/steel). */
export function chromeFor(id: StudioThemeId): StudioChrome {
  return studioThemeDef(id).chrome;
}

/** Nombre del tema en el idioma dado. */
export function studioThemeLabel(id: StudioThemeId, lang: Lang): string {
  return cxFlat(studioThemeDef(id).label, lang);
}

/** Normaliza un valor guardado (basura o temas retirados → Neón caramelo). */
export function normalizeStudioTheme(v: unknown): StudioThemeId {
  return isStudioThemeId(v) ? v : DEFAULT_STUDIO_THEME;
}

/** Atributos que consume el CSS: data-theme, data-chrome, data-family, data-scheme. */
export interface StudioThemeAttrs {
  theme: StudioThemeId;
  chrome: StudioChrome;
  family: StudioThemeFamily;
  scheme: StudioScheme;
}

export function studioThemeAttrs(id: StudioThemeId): StudioThemeAttrs {
  const def = studioThemeDef(id);
  return { theme: def.id, chrome: def.chrome, family: def.family, scheme: def.scheme };
}

/** Aplica los atributos del tema a un elemento raíz (documentElement). */
export function applyStudioThemeAttrs(
  el: { dataset: Record<string, string | undefined> },
  id: StudioThemeId,
): void {
  const a = studioThemeAttrs(id);
  el.dataset.theme = a.theme;
  el.dataset.chrome = a.chrome;
  el.dataset.family = a.family;
  el.dataset.scheme = a.scheme;
}

/** Lee el tema guardado en localStorage (`enramada-theme`); por defecto candy. */
export function loadStudioTheme(): StudioThemeId {
  try {
    if (typeof window !== "undefined") {
      return normalizeStudioTheme(window.localStorage.getItem(STUDIO_THEME_KEY));
    }
  } catch {
    // Sin almacenamiento local: tema de fábrica.
  }
  return DEFAULT_STUDIO_THEME;
}

/** Persiste el tema elegido en localStorage (`enramada-theme`). */
export function saveStudioTheme(id: StudioThemeId): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STUDIO_THEME_KEY, id);
    }
  } catch {
    // Almacenamiento no disponible: el tema sigue aplicado en memoria.
  }
}
