/**
 * Traducción por texto fuente español (`es`) para los 6 idiomas nuevos.
 * Para `es`, `en`, `pt`, `fr`, `de` (`cxStr` devuelve `null`) el llamador
 * conserva su expresión original de 5 idiomas. Acepta variantes (`zh-CN`,
 * `pt-BR`, `in-ID`) normalizándolas antes de buscar.
 */
import { DEFAULT_LOCALE, normalizeLocale, type Locale } from "./locales";
import { EXTRA_DICT } from "./extra";
import { MORE_DICT, type MoreLang } from "./more";
import { withCjkFonts, isCjkLang } from "./fonts";

export const NEW_SIX_LANGS: readonly MoreLang[] = ["ko", "zh", "ja", "it", "id", "vi"];
export type Lang5 = "es" | "en" | "pt" | "fr" | "de";

export function normLang(lang: string | null | undefined): Locale {
  return normalizeLocale(lang ?? DEFAULT_LOCALE);
}

export function isNewSixLang(lang: string | null | undefined): lang is MoreLang {
  const n = normLang(lang);
  return n === "ko" || n === "zh" || n === "ja" || n === "it" || n === "id" || n === "vi";
}

/** Devuelve `null` para los 5 idiomas originales; traducción nativa para los 6 nuevos. */
export function cxStr(lang: string | null | undefined, es: string, en?: string | null): string | null {
  if (!isNewSixLang(lang)) return null;
  const lg = normLang(lang) as MoreLang;
  const key = String(es ?? "");
  const fromMore = MORE_DICT[lg]?.[key];
  if (typeof fromMore === "string" && fromMore !== "") return fromMore;
  const fromExtra = EXTRA_DICT[lg]?.[key];
  if (typeof fromExtra === "string" && fromExtra !== "") return fromExtra;
  return typeof en === "string" && en !== "" ? en : key;
}

/** Sustituto directo de closures `t(es, en, pt, fr, de)` en cualquier componente o módulo. */
export function cxT(
  lang: string | null | undefined,
  es: string,
  en: string,
  pt?: string,
  fr?: string,
  de?: string,
): string {
  const extra = cxStr(lang, es, en);
  if (extra !== null) return extra;
  switch (normLang(lang)) {
    case "pt": return pt ?? en;
    case "fr": return fr ?? en;
    case "de": return de ?? en;
    case "en": return en;
    default: return es;
  }
}

function cxDeepLeaf(esVal: unknown, enVal: unknown, lang: MoreLang): unknown {
  if (typeof esVal === "string") return cxStr(lang, esVal, typeof enVal === "string" ? enVal : undefined);
  if (Array.isArray(esVal)) return esVal.map((v, i) => cxDeepLeaf(v, Array.isArray(enVal) ? enVal[i] : undefined, lang));
  if (esVal && typeof esVal === "object") {
    const out: Record<string, unknown> = {};
    const enObj = enVal && typeof enVal === "object" ? (enVal as Record<string, unknown>) : {};
    for (const k of Object.keys(esVal)) out[k] = cxDeepLeaf((esVal as Record<string, unknown>)[k], enObj[k], lang);
    return out;
  }
  return esVal;
}

/**
 * Para registros `{ es: T, en: T, pt?: T, fr?: T, de?: T }` devuelve el contenido en
 * `lang`. En los 6 idiomas nuevos traduce cada hoja string usando su par `es`/`en`.
 */
export function cxPick<T = unknown>(rec: Record<string, any>, lang: string | null | undefined): T {
  if (!rec) return undefined as T;
  const n = normLang(lang);
  if (isNewSixLang(n) && "es" in rec) {
    return cxDeepLeaf(rec.es, rec.en ?? rec.es, n) as T;
  }
  return (rec[n] ?? rec[n as Lang5] ?? rec.en ?? rec.es) as T;
}

/** Sustituto de `rec[labelKey + 'Es']` para campos `labelEs`/`labelEn` o `titleEs`/`titleEn`. */
export function cxField(obj: Record<string, any>, base: string, lang: string | null | undefined): string {
  const es = typeof obj?.[`${base}Es`] === "string" ? obj[`${base}Es`] : (typeof obj?.[base] === "string" ? obj[base] : "");
  const en = typeof obj?.[`${base}En`] === "string" ? obj[`${base}En`] : undefined;
  if (isNewSixLang(lang)) return cxStr(lang, es, en) ?? es;
  const n = normLang(lang);
  const key = `${base}${n.charAt(0).toUpperCase()}${n.slice(1)}`;
  if (typeof obj?.[key] === "string" && obj[key] !== "") return obj[key];
  return typeof obj?.[`${base}En`] === "string" && n !== "es" ? obj[`${base}En`] : es;
}

/** Para diccionarios por código `{ es: {k: str}, en: {k: str}, ... }` devuelve el mapa de `lang`. */
export function cxSubDict(dictByLang: Record<string, Record<string, string>>, lang: string | null | undefined): Record<string, string> {
  const n = normLang(lang);
  if (isNewSixLang(n) && dictByLang?.es) {
    const out: Record<string, string> = {};
    const esM = dictByLang.es;
    const enM = dictByLang.en ?? {};
    for (const k of Object.keys(esM)) out[k] = cxStr(n, esM[k], enM[k]) ?? esM[k];
    return out;
  }
  return dictByLang?.[n] ?? dictByLang?.en ?? dictByLang?.es ?? {};
}

/** Pila de fuentes con cobertura CJK cuando `lang` es ko/zh/ja (acepta `zh-CN`). */
export function fontForLang(font: string, lang: string | null | undefined): string {
  return isCjkLang(normLang(lang)) ? withCjkFonts(font) : font;
}
