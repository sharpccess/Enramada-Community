






import { cxPick, normLang, type Lang } from "./i18nLocal";
export const ENRAMADA_BRAND_NAME = "Tropikal Enramada";
export const ENRAMADA_BRAND_URL = "https://enramada.tropikalstudio.com";

export const ENRAMADA_BRAND_URL_LABEL = "enramada.tropikalstudio.com";
export const ENRAMADA_BRAND_CTA = {
  es: "Crea tus propios mapas mentales",
  en: "Create your own mind maps",
  pt: "Crie seus próprios mapas mentais",
  fr: "Créez vos propres cartes mentales",
  de: "Erstelle deine eigenen Mindmaps",
} as const;
export const ENRAMADA_BRAND_CTA_WITH = {
  es: "Crea tus propios mapas mentales con Enramada",
  en: "Create your own mind maps with Enramada",
  pt: "Crie seus próprios mapas mentais com o Enramada",
  fr: "Créez vos propres cartes mentales avec Enramada",
  de: "Erstelle deine eigenen Mindmaps mit Enramada",
} as const;
export const ENRAMADA_BRAND_FOOT = {
  es: "Creado con Tropikal Enramada",
  en: "Made with Tropikal Enramada",
  pt: "Feito com Tropikal Enramada",
  fr: "Créé avec Tropikal Enramada",
  de: "Erstellt mit Tropikal Enramada",
} as const;

export type EnramadaBrandLang = Lang;

function brandLangOf(lang: EnramadaBrandLang | string | null | undefined): Lang {
  return normLang(typeof lang === "string" ? lang : "es");
}

export function enramadaBrandCta(lang: EnramadaBrandLang | string = "es"): string {
  return cxPick<string>(ENRAMADA_BRAND_CTA, brandLangOf(lang));
}

export function enramadaBrandCtaWith(lang: EnramadaBrandLang | string = "es"): string {
  return cxPick<string>(ENRAMADA_BRAND_CTA_WITH, brandLangOf(lang));
}

export function enramadaBrandFoot(lang: EnramadaBrandLang | string = "es"): string {
  return cxPick<string>(ENRAMADA_BRAND_FOOT, brandLangOf(lang));
}

/** Emblema vegetal de la marca (mismo motivo que la pantalla de cierre). */
export const ENRAMADA_BRAND_EMBLEM_SVG =
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'>" +
  "<circle cx='48' cy='48' r='43' fill='none' stroke='#ffb347' stroke-width='3'/>" +
  "<circle cx='48' cy='48' r='35' fill='none' stroke='#61e8ff' stroke-width='2' stroke-dasharray='6 10'/>" +
  "<path d='M48 81 C48 61 47 43 37 23' fill='none' stroke='#ffd27a' stroke-width='4' stroke-linecap='round'/>" +
  "<path d='M46 57 C31 55 24 44 25 33 C37 34 46 43 46 57 Z' fill='rgba(255,179,71,.25)' stroke='#ffb347' stroke-width='3'/>" +
  "<path d='M48 44 C60 41 67 31 66 21 C55 23 47 32 48 44 Z' fill='rgba(97,232,255,.25)' stroke='#61e8ff' stroke-width='3'/>" +
  "<path d='M42 31 C34 29 29 23 29 15 C37 16 42 22 42 31 Z' fill='rgba(255,179,71,.25)' stroke='#ffb347' stroke-width='3'/>" +
  "<path d='M48 31 C55 29 59 23 59 16 C52 17 48 23 48 31 Z' fill='rgba(97,232,255,.25)' stroke='#61e8ff' stroke-width='3'/>" +
  "</svg>";
export const ENRAMADA_BRAND_EMBLEM_DATA_URI = `data:image/svg+xml,${encodeURIComponent(ENRAMADA_BRAND_EMBLEM_SVG)}`;
