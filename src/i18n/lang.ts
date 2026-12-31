/**
 * Resolución inicial de idioma y persistencia (dispositivo + cookie).
 *
 * Prioridad:
 *   1) `?lang=` explícito en la URL (cuenta como elección explícita y se guarda)
 *   2) idioma de la ruta indexable: `/` = español; `/en/`, `/pt/`… = su idioma
 *      (el idioma de una página indexable lo decide su URL, nunca cookies/país/navegador)
 *   3) elección explícita previa (fuera de rutas de idioma, p. ej. `/r/<id>`)
 *   4) español por defecto (`DEFAULT_LOCALE`)
 *
 * Idiomas habilitados (11): es, en, pt, fr, de, ko, zh, ja, it, id, vi
 * (registro en `./locales`).
 */

import { DEFAULT_LOCALE, enabledLocales, htmlLangOf, isEnabledLocale, normalizeEnabledLocale, type EnabledLocale } from "./locales";

export const LANG_STORAGE_KEY = "enramada.lang.v1";
export const LANG_COOKIE_KEY = "enr_lang";
export const LANG_CHOICE_STORAGE_KEY = "enramada.lang.choice.v1";
export const LANG_CHOICE_COOKIE_KEY = "enr_lang_choice";
const LANG_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function readCookie(name: string): string {
  try {
    if (typeof document === "undefined") return "";
    const parts = String(document.cookie || "").split(";");
    for (const part of parts) {
      const idx = part.indexOf("=");
      if (idx < 0) continue;
      if (part.slice(0, idx).trim() === name) {
        try {
          return decodeURIComponent(part.slice(idx + 1).trim());
        } catch {
          return part.slice(idx + 1).trim();
        }
      }
    }
  } catch {
    // sin cookies
  }
  return "";
}

function writeCookie(name: string, value: string): void {
  try {
    if (typeof document === "undefined") return;
    const secure = typeof window !== "undefined" && window.location?.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${LANG_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    // sin cookies
  }
}

/** Guarda la elección explícita del usuario (idioma + bandera de elección en localStorage y cookies). */
export function saveLangPreference(lang: EnabledLocale): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
      localStorage.setItem(LANG_CHOICE_STORAGE_KEY, "1");
    }
  } catch {
    // sin almacenamiento
  }
  writeCookie(LANG_COOKIE_KEY, lang);
  writeCookie(LANG_CHOICE_COOKIE_KEY, "1");
}

/** ¿El usuario ya eligió idioma de forma explícita (no auto-guess de geo/navegador)? */
export function hasExplicitLangChoice(): boolean {
  if (readCookie(LANG_CHOICE_COOKIE_KEY) === "1") return true;
  try {
    if (typeof localStorage !== "undefined" && localStorage.getItem(LANG_CHOICE_STORAGE_KEY) === "1") return true;
  } catch {
    // sin almacenamiento
  }
  return false;
}

export function readLangFromPath(pathname?: string): EnabledLocale | null {
  try {
    const path = typeof pathname === "string" ? pathname : typeof window !== "undefined" ? window.location.pathname : "";
    const m = path.match(/^\/(en|pt|fr|de|ko|zh|ja|it|id|vi)(?:\/(?:index\.html)?)?$/);
    if (m && isEnabledLocale(m[1])) return normalizeEnabledLocale(m[1]);
    if (path === "/" || path === "/index.html" || path === "") return "es";
  } catch {
    // sin location
  }
  return null;
}

export function readLangFromUrl(search?: string): EnabledLocale | null {
  try {
    const qs = typeof search === "string" ? search : typeof window !== "undefined" ? window.location.search : "";
    const raw = new URLSearchParams(qs).get("lang");
    if (raw && isEnabledLocale(raw)) return normalizeEnabledLocale(raw);
  } catch {
    // sin URL
  }
  return null;
}

/** Preferencia guardada (localStorage o cookie) de un idioma habilitado, o null. */
export function readStoredLang(): EnabledLocale | null {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(LANG_STORAGE_KEY);
      if (raw && isEnabledLocale(raw)) return normalizeEnabledLocale(raw);
    }
  } catch {
    // sin almacenamiento
  }
  const ck = readCookie(LANG_COOKIE_KEY);
  if (ck && isEnabledLocale(ck)) return normalizeEnabledLocale(ck);
  return null;
}

/** Idioma del navegador si es uno de los habilitados; null si no. */
export function detectBrowserLang(): EnabledLocale | null {
  try {
    const nav = typeof navigator !== "undefined" ? navigator : null;
    if (!nav) return null;
    const list: string[] = [...(Array.isArray(nav.languages) ? nav.languages : []), nav.language].map((x) => String(x || ""));
    for (const item of list) {
      if (item && isEnabledLocale(item)) return normalizeEnabledLocale(item);
    }
  } catch {
    // sin navigator
  }
  return null;
}

export interface LangSuggestion {
  suggested: EnabledLocale | null;
  country: string;
  source: string;
  supported: string[];
  enabled: string[];
}



/**
 * Idioma inicial al arrancar la app: URL `?lang=` > idioma de la ruta (/ = es,
 * /en/ = en…) > elección explícita previa > español por defecto.
 */
export async function resolveInitialLang(): Promise<EnabledLocale> {
  const fromUrl = readLangFromUrl();
  if (fromUrl) {
    saveLangPreference(fromUrl);
    return fromUrl;
  }
  const fromPath = readLangFromPath();
  if (fromPath) return fromPath;
  if (hasExplicitLangChoice()) {
    const chosen = readStoredLang();
    if (chosen) return chosen;
  }
  return DEFAULT_LOCALE;
}

/** Aplica <html lang> según LOCALES (pt → pt-BR, zh → zh-CN, ko → ko…). */
export function applyDocumentLang(lang: EnabledLocale): void {
  try {
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.lang = htmlLangOf(lang);
    }
  } catch {
    // sin document
  }
}

type LangSyncHandler = (lang: EnabledLocale) => void;
let langSyncHandler: LangSyncHandler | null = null;

/** La versión en línea registra aquí la sincronización con la cuenta. */
export function setLangSyncHandler(fn: LangSyncHandler | null): void {
  langSyncHandler = fn;
}

/** Sincroniza el idioma con la cuenta (si hay sesión) sin bloquear la UI. */
export function syncLangToServer(lang: EnabledLocale): void {
  try {
    langSyncHandler?.(lang);
  } catch {
    // sin red: se reintentará al cambiar o en la próxima sesión
  }
}

/** Idioma guardado en la cuenta si es válido y habilitado. */
export function accountLangOf(raw: unknown): EnabledLocale | null {
  const s = String(raw ?? "").trim();
  if (!s || !isEnabledLocale(s)) return null;
  return normalizeEnabledLocale(s);
}
