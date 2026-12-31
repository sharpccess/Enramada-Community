import { normLang } from "../i18n/cx";
import type { Locale } from "../i18n/locales";

export type StaticPageKind = "faq" | "contacto" | "terms" | "privacy";

export function faqPath(lang: string | null | undefined): string {
  switch (normLang(lang)) {
    case "es": return "/faq/";
    case "en": return "/en/faq/";
    case "pt": return "/pt/faq/";
    case "fr": return "/fr/faq/";
    case "de": return "/de/faq/";
    default: return `/${normLang(lang)}/faq/`;
  }
}

export function contactPath(lang: string | null | undefined): string {
  switch (normLang(lang)) {
    case "es": return "/contacto/";
    case "en": return "/en/contact/";
    case "pt": return "/pt/contacto/";
    case "fr": return "/fr/contacto/";
    case "de": return "/de/contacto/";
    default: return `/${normLang(lang)}/contact/`;
  }
}

export function termsPath(lang: string | null | undefined): string {
  switch (normLang(lang)) {
    case "es": return "/terminos/";
    case "en": return "/en/terms/";
    case "pt": return "/pt/termos/";
    case "fr": return "/fr/conditions/";
    case "de": return "/de/bedingungen/";
    default: return `/${normLang(lang)}/terms/`;
  }
}

export function privacyPath(lang: string | null | undefined): string {
  switch (normLang(lang)) {
    case "es": return "/privacidad/";
    case "en": return "/en/privacy/";
    case "pt": return "/pt/privacidad/";
    case "fr": return "/fr/privacidad/";
    case "de": return "/de/privacidad/";
    default: return `/${normLang(lang)}/privacy/`;
  }
}

export function staticPath(kind: StaticPageKind, lang: string | null | undefined): string {
  switch (kind) {
    case "faq": return faqPath(lang);
    case "contacto": return contactPath(lang);
    case "terms": return termsPath(lang);
    case "privacy": return privacyPath(lang);
  }
}

/** Etiqueta BCP 47 para `Intl` (fechas/números) en los 11 idiomas. */
export function intlLocaleOf(lang: string | null | undefined, esTag = "es-ES"): string {
  const map: Record<Locale, string> = {
    es: esTag,
    en: "en-US",
    pt: "pt-BR",
    fr: "fr-FR",
    de: "de-DE",
    ko: "ko-KR",
    zh: "zh-CN",
    ja: "ja-JP",
    it: "it-IT",
    id: "id-ID",
    vi: "vi-VN",
  };
  return map[normLang(lang)];
}
