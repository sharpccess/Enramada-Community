/**
 * Registro de idiomas de Enramada (11 habilitados:
 * es, en, pt-BR, fr, de, ko, zh-CN, ja, it, id y vi).
 */
export type Locale = "es" | "en" | "pt" | "fr" | "de" | "ko" | "zh" | "ja" | "it" | "id" | "vi";
export type EnabledLocale = Locale;

export interface LocaleInfo {
  id: Locale;
  /** Nombre nativo del idioma (para el selector). */
  label: string;
  /** Código corto para botones compactos. */
  short: string;
  /** Valor para <html lang>. */
  htmlLang: string;
  /** Prefijo de rutas públicas ("" para el idioma por defecto). */
  pathPrefix: string;
  /** ¿Disponible en esta versión? */
  enabled: boolean;
}

export const LOCALES: readonly LocaleInfo[] = [
  { id: "es", label: "Español", short: "ES", htmlLang: "es", pathPrefix: "", enabled: true },
  { id: "en", label: "English", short: "EN", htmlLang: "en", pathPrefix: "/en", enabled: true },
  { id: "pt", label: "Português (Brasil)", short: "PT", htmlLang: "pt-BR", pathPrefix: "/pt", enabled: true },
  { id: "fr", label: "Français", short: "FR", htmlLang: "fr", pathPrefix: "/fr", enabled: true },
  { id: "de", label: "Deutsch", short: "DE", htmlLang: "de", pathPrefix: "/de", enabled: true },
  { id: "ko", label: "한국어", short: "KO", htmlLang: "ko", pathPrefix: "/ko", enabled: true },
  { id: "zh", label: "简体中文", short: "ZH", htmlLang: "zh-CN", pathPrefix: "/zh", enabled: true },
  { id: "ja", label: "日本語", short: "JA", htmlLang: "ja", pathPrefix: "/ja", enabled: true },
  { id: "it", label: "Italiano", short: "IT", htmlLang: "it", pathPrefix: "/it", enabled: true },
  { id: "id", label: "Bahasa Indonesia", short: "ID", htmlLang: "id", pathPrefix: "/id", enabled: true },
  { id: "vi", label: "Tiếng Việt", short: "VI", htmlLang: "vi", pathPrefix: "/vi", enabled: true },
] as const;

export const DEFAULT_LOCALE: EnabledLocale = "es";

const SUPPORTED_CODES: readonly string[] = LOCALES.map((l) => l.id);

function baseCodeOf(raw: unknown): string {
  const s = String(raw ?? "").trim().toLowerCase().replace(/_/g, "-");
  const base = s.split("-")[0] ?? "";
  // Código ISO 639-1 legado del indonesio (`in`, `in-ID`, `in_ID`).
  if (base === "in") return "id";
  return base;
}

/**
 * Normaliza cualquier código (`pt-BR`, `pt_BR`, `PT`, `es-MX`, `zh-CN`, `ko-KR`,
 * `in-ID`…) a uno de los 11 idiomas base.
 * Nota: solo hay UI en chino simplificado (`zh`); variantes tradicionales
 * (`zh-TW`, `zh-Hant`, `zh-HK`, `zh-MO`) también caen a `zh` para que quien lee
 * chino reciba chino (no inglés/español).
 */
export function normalizeLocale(raw: unknown, fallback: Locale = DEFAULT_LOCALE): Locale {
  const base = baseCodeOf(raw);
  if (SUPPORTED_CODES.includes(base)) return base as Locale;
  return fallback;
}

export function isSupportedLocale(raw: unknown): raw is Locale {
  return SUPPORTED_CODES.includes(baseCodeOf(raw));
}

export function isEnabledLocale(raw: unknown): raw is EnabledLocale {
  if (!isSupportedLocale(raw)) return false;
  const id = normalizeLocale(raw, DEFAULT_LOCALE);
  return LOCALES.some((l) => l.id === id && l.enabled);
}

/** Normaliza a un idioma habilitado (si no está habilitado, devuelve el fallback). */
export function normalizeEnabledLocale(raw: unknown, fallback: EnabledLocale = DEFAULT_LOCALE): EnabledLocale {
  const id = normalizeLocale(raw, fallback);
  return isEnabledLocale(id) ? id : fallback;
}

export function localeInfo(id: Locale): LocaleInfo {
  return LOCALES.find((l) => l.id === id) ?? LOCALES.find((l) => l.id === DEFAULT_LOCALE) ?? LOCALES[0];
}

export function enabledLocales(): LocaleInfo[] {
  return LOCALES.filter((l) => l.enabled);
}

export function htmlLangOf(id: Locale): string {
  return localeInfo(id).htmlLang;
}
