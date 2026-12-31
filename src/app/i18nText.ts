import { cxStr, cxT, normLang, type Lang5 } from "../i18n/cx";import { tf } from "../strings";

/** `tf` sobre la plantilla localizada por `cxT` (claves `{var}` en español). */
export function cxFmt(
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

export interface Flat5 {
  es?: string;
  en?: string;
  pt?: string;
  fr?: string;
  de?: string;
}

/**
 * Equivalente seguro de `obj[lang]` (o `obj?.[lang]`): en los 5 originales hace
 * exactamente `obj[n]`; en los 6 nuevos busca la hoja `es` en los diccionarios.
 * Devuelve `undefined` si `obj` es nulo o no tiene valor en ese idioma.
 */
export function cxFlatOpt(obj: unknown, lang: string | null | undefined): string | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  const r = obj as Record<string, unknown>;
  const n = normLang(lang);
  if (n === "es" || n === "en" || n === "pt" || n === "fr" || n === "de") {
    const v = r[n];
    return typeof v === "string" ? v : undefined;
  }
  const es = typeof r.es === "string" ? r.es : "";
  const en = typeof r.en === "string" ? r.en : undefined;
  if (!es) {
    const direct = r[n];
    if (typeof direct === "string") return direct;
    return en;
  }
  return cxStr(n, es, en) ?? undefined;
}

/**
 * Equivalente de `obj[lang]` con valor string garantizado (fallback `en` → `es`).
 */
export function cxFlat(obj: unknown, lang: string | null | undefined): string {
  if (!obj || typeof obj !== "object") return "";
  const r = obj as Record<string, unknown>;
  const n = normLang(lang);
  if (n === "es" || n === "en" || n === "pt" || n === "fr" || n === "de") {
    const v = r[n];
    if (typeof v === "string" && v) return v;
    const en0 = typeof r.en === "string" ? r.en : "";
    const es0 = typeof r.es === "string" ? r.es : "";
    return v === "" ? "" : en0 || es0 || (typeof v === "string" ? v : "");
  }
  const es = typeof r.es === "string" ? r.es : "";
  const en = typeof r.en === "string" ? r.en : "";
  if (!es) {
    const direct = r[n];
    return (typeof direct === "string" ? direct : "") || en;
  }
  return cxStr(n, es, en || undefined) ?? (en || es);
}

export function coreLang5(lang: string | null | undefined): Lang5 {
  return normLang(lang) as Lang5;
}
