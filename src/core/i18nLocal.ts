/**
 * Utilidades compartidas de localización para `src/core` (11 idiomas).
 * Delega en `src/i18n/cx.ts`, `src/i18n/locales.ts`, `src/i18n/fonts.ts` y `tf`
 * de `src/strings.ts` sin modificar esos módulos. Para `es/en/pt/fr/de` conserva
 * siempre los valores originales; para `ko/zh/ja/it/id/vi` busca por texto fuente.
 */
import { tf } from "../strings";
import { withCjkFonts } from "../i18n/fonts";
import {
  cxT,
  cxStr,
  normLang,
  isNewSixLang,
  type Lang5,
} from "../i18n/cx";

export {
  cxT,
  cxStr,
  cxPick,
  cxField,
  cxSubDict,
  normLang,
  isNewSixLang,
  NEW_SIX_LANGS,
  type Lang5,
} from "../i18n/cx";
export { normalizeLocale, isSupportedLocale, htmlLangOf, type Locale } from "../i18n/locales";
export { withCjkFonts, isCjkLang } from "../i18n/fonts";
export { tf, type Lang } from "../strings";

/** `cxT` con interpolación de `{clave}` posterior a la traducción. */
export function cxTf(
  lang: string | null | undefined,
  es: string,
  en: string,
  vars: Record<string, string | number>,
  pt?: string,
  fr?: string,
  de?: string,
): string {
  return tf(cxT(lang, es, en, pt, fr, de), vars);
}

/**
 * Como `cxSubDict` pero preserva el tipo exacto `T` del mapa (interfaces sin
 * firma de índice incluidas) y solo admite valores `string`.
 */
export function cxStrDict<T>(
  dictByLang: Record<string, T>,
  lang: string | null | undefined,
): T {
  const n = normLang(lang);
  if (!isNewSixLang(n) || !dictByLang?.es) {
    return (dictByLang?.[n] ?? dictByLang?.en ?? dictByLang?.es) as T;
  }
  const out: Record<string, string> = {};
  const esM = dictByLang.es as unknown as Record<string, string>;
  const enM = (dictByLang.en ?? dictByLang.es) as unknown as Record<string, string>;
  for (const k of Object.keys(esM)) {
    const v = esM[k];
    if (typeof v === "string") out[k] = cxStr(n, v, enM[k]) ?? v;
  }
  return out as T;
}

function deepTranslate(esVal: unknown, enVal: unknown, lang: Lang5 | string): unknown {
  if (typeof esVal === "string") {
    return cxStr(lang, esVal, typeof enVal === "string" ? enVal : undefined) ?? esVal;
  }
  if (Array.isArray(esVal)) {
    return esVal.map((v, i) => deepTranslate(v, Array.isArray(enVal) ? enVal[i] : undefined, lang));
  }
  if (esVal && typeof esVal === "object") {
    const out: Record<string, unknown> = {};
    const enObj = enVal && typeof enVal === "object" ? (enVal as Record<string, unknown>) : {};
    for (const k of Object.keys(esVal as Record<string, unknown>)) {
      const v = (esVal as Record<string, unknown>)[k];
      if (typeof v === "function") out[k] = v;
      else out[k] = deepTranslate(v, enObj[k], lang);
    }
    return out;
  }
  return esVal;
}

/**
 * Para objetos de textos por idioma `Record<Lang5, T>` cuyos valores pueden ser
 * anidados o incluir funciones. En los 5 originales devuelve `dict[lang]` intacto;
 * en los 6 nuevos traduce las hojas string y conserva funciones del sub-diccionario
 * enriquecido (si el llamador ya las envolvió con `cxT`/`cxTf`).
 */
export function cxLabels<T extends object>(
  dictByLang: Record<string, T>,
  lang: string | null | undefined,
): T {
  const n = normLang(lang);
  if (!isNewSixLang(n) || !dictByLang?.es) {
    return (dictByLang?.[n] ?? dictByLang?.en ?? dictByLang?.es) as T;
  }
  return deepTranslate(dictByLang.es, dictByLang.en, n) as T;
}

/** Mapa `og:locale` para los 11 idiomas internos (acepta variantes). */
export function cxOgLocale(lang: string | null | undefined): string {
  switch (normLang(lang)) {
    case "es": return "es_ES";
    case "en": return "en_US";
    case "pt": return "pt_BR";
    case "fr": return "fr_FR";
    case "de": return "de_DE";
    case "ko": return "ko_KR";
    case "zh": return "zh_CN";
    case "ja": return "ja_JP";
    case "it": return "it_IT";
    case "id": return "id_ID";
    case "vi": return "vi_VN";
    default: return "es_ES";
  }
}

/**
 * Variante perezosa de `cxT`: en `es/en/pt/fr/de` solo evalúa la rama
 * correspondiente (idéntico efecto/lazy que el ternario original) y en los 6
 * nuevos resuelve por el literal `es` (con `en` de respaldo).
 */
export function cxLazyT(
  lang: string | null | undefined,
  es: () => string,
  en: () => string,
  pt?: () => string,
  fr?: () => string,
  de?: () => string,
): string {
  const n = normLang(lang);
  if (!isNewSixLang(n)) {
    switch (n) {
      case "pt": return (pt ?? en)();
      case "fr": return (fr ?? en)();
      case "de": return (de ?? en)();
      case "en": return en();
      default: return es();
    }
  }
  return cxStr(n, es(), en()) ?? en();
}

/** Clave de los 5 idiomas originales (fallback `en` para los 6 nuevos). */
export function lang5Of(lang: string | null | undefined): Lang5 {
  const n = normLang(lang);
  if (n === "es" || n === "en" || n === "pt" || n === "fr" || n === "de") return n;
  return "en";
}

/**
 * Aplica `withCjkFonts` a cada declaración `font-family` de una hoja CSS para
 * que el HTML exportado pinte coreano/chino/japonés sin tofu, conservando la
 * fuente principal primero. Idempotente.
 */
export function cxCssFonts(css: string): string {
  return String(css ?? "").replace(/font-family\s*:\s*([^;}]+)/g, (_m, fam: string) => `font-family:${withCjkFonts(fam)}`);
}
