/**
 * Diccionarios «extra» para los 6 idiomas nuevos (textos que viven fuera de
 * `STRINGS`, p. ej. catálogos del núcleo). Para los 5 idiomas originales
 * `extraStr` devuelve `null` y el llamador conserva su expresión original:
 *   `extraStr(lang, es, en) ?? originalExpr`
 */
import { EXTRA_KO } from "./ko";
import { EXTRA_ZH } from "./zh";
import { EXTRA_JA } from "./ja";
import { EXTRA_IT } from "./it";
import { EXTRA_ID } from "./id";
import { EXTRA_VI } from "./vi";

export { EXTRA_KO, EXTRA_ZH, EXTRA_JA, EXTRA_IT, EXTRA_ID, EXTRA_VI };

export const EXTRA_LANGS = ["ko", "zh", "ja", "it", "id", "vi"] as const;

export const EXTRA_DICT: Record<string, Record<string, string>> = {
  ko: EXTRA_KO,
  zh: EXTRA_ZH,
  ja: EXTRA_JA,
  it: EXTRA_IT,
  id: EXTRA_ID,
  vi: EXTRA_VI,
};

export function isExtraLang(lang: string | null | undefined): boolean {
  return typeof lang === "string" && (EXTRA_LANGS as readonly string[]).includes(lang);
}

export function extraStr(lang: string | null | undefined, es: string, en?: string | null): string | null {
  if (!isExtraLang(lang)) return null;
  const dict = EXTRA_DICT[lang as string];
  return dict?.[es] ?? (typeof en === "string" && en.length > 0 ? en : es);
}
