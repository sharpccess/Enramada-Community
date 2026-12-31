import { cxT as baseCxT } from "../i18n/cx";
import { normalizeLocale, type EnabledLocale } from "../i18n/locales";
import { useApp } from "../app/store";
import { KO_TR } from "./communityI18nDataKo";
import { ZH_TR } from "./communityI18nDataZh";
import { JA_TR } from "./communityI18nDataJa";
import { IT_TR } from "./communityI18nDataIt";
import { ID_TR } from "./communityI18nDataId";
import { VI_TR } from "./communityI18nDataVi";

export const COMMUNITY_LANGS: ReadonlyArray<{ id: EnabledLocale; label: string }> = [
  { id: "es", label: "Español" },
  { id: "en", label: "English" },
  { id: "pt", label: "Português" },
  { id: "fr", label: "Français" },
  { id: "de", label: "Deutsch" },
  { id: "ko", label: "한국어" },
  { id: "zh", label: "中文" },
  { id: "ja", label: "日本語" },
  { id: "it", label: "Italiano" },
  { id: "id", label: "Bahasa Indonesia" },
  { id: "vi", label: "Tiếng Việt" },
];

type ExtraLang = "ko" | "zh" | "ja" | "it" | "id" | "vi";

const EXTRA_DICT: Record<ExtraLang, Record<string, string>> = {
  ko: KO_TR,
  zh: ZH_TR,
  ja: JA_TR,
  it: IT_TR,
  id: ID_TR,
  vi: VI_TR,
};

function isExtraLang(lang: EnabledLocale): lang is ExtraLang {
  return lang === "ko" || lang === "zh" || lang === "ja" || lang === "it" || lang === "id" || lang === "vi";
}

/** Traducción de la interfaz Community: 5 idiomas originales vía cxT + 6 idiomas nuevos propios. */
export function cmT(
  lang: string | null | undefined,
  es: string,
  en: string,
  pt?: string,
  fr?: string,
  de?: string,
): string {
  const n = normalizeLocale(lang ?? "es");
  if (isExtraLang(n)) {
    const hit = EXTRA_DICT[n][es];
    if (typeof hit === "string" && hit !== "") return hit;
  }
  return baseCxT(lang, es, en, pt, fr, de);
}

/**
 * Cambia el idioma en Community: guarda la preferencia (store.setLang) y
 * conserva la ruta actual (el store en línea reescribe / → /en/ para sus rutas
 * indexables, que en Community no existen). Sin recargar la página.
 */
export function setCommunityLang(raw: string): void {
  const next = normalizeLocale(raw);
  let keep = "";
  try {
    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      qs.delete("lang");
      const rest = qs.toString();
      keep = window.location.pathname + (rest ? `?${rest}` : "") + window.location.hash;
    }
  } catch {
    keep = "";
  }
  useApp.getState().setLang(next);
  try {
    if (keep && typeof window !== "undefined" && window.history && window.history.replaceState) {
      const cur = window.location.pathname + window.location.search + window.location.hash;
      if (cur !== keep) window.history.replaceState(null, "", keep);
    }
  } catch {
    // sin history
  }
}
