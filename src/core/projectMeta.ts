














import {
  ENRAMADA_DEFAULT_THEME,
  ENRAMADA_MAX_INTRO_AUTHOR,
  ENRAMADA_MAX_INTRO_SUBTITLE,
  ENRAMADA_MAX_INTRO_TITLE,
  ENRAMADA_MAX_PROJECT_AUTHORS,
  ENRAMADA_MAX_PROJECT_AUTHOR,
  ENRAMADA_MAX_PROJECT_BRAND,
  ENRAMADA_MAX_PROJECT_COPYRIGHT,
  ENRAMADA_MAX_PROJECT_DATE,
  ENRAMADA_MAX_PROJECT_DESCRIPTION,
  ENRAMADA_MAX_PROJECT_NAME,
  ENRAMADA_MAX_PROJECT_TAG,
  ENRAMADA_MAX_PROJECT_TAGLINE,
  ENRAMADA_MAX_PROJECT_TAGS,
  ENRAMADA_MAX_PROJECT_VERSION,
  cleanEnramadaIntro,
  cleanEnramadaIntroLogo,
  cleanEnramadaProjectCover,
  cleanEnramadaProjectMeta,
  docToMap,
  enramadaTodayYmd,
  newEnramadaDoc,
  rootOf,
  type EnramadaDoc,
  type EnramadaIntro,
  type EnramadaProjectMeta,
  type EnramadaThemeName,
} from "./model";

import type { Lang } from "../strings";
import { cxOgLocale, normLang } from "./i18nLocal";
import { isSupportedLocale, normalizeLocale } from "../i18n/locales";



/** Parche de edición de la ficha: `null` (o "") limpia el campo. */
export type EnramadaProjectMetaPatch = {
  [K in Exclude<keyof EnramadaProjectMeta, "language">]?: EnramadaProjectMeta[K] | null;
} & { language?: Lang | null };

/** Normaliza cualquier código de idioma (`pt-BR`, `EN`, `fr-FR`, `de-DE`…) a `Lang`. */
function normalizeProjectLang(raw: unknown, fallback: Lang = "es"): Lang {
  if (isSupportedLocale(raw)) return normalizeLocale(raw) as Lang;
  return isSupportedLocale(fallback) ? (normalizeLocale(fallback) as Lang) : "es";
}

function cleanLine(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Nombre formal visible del proyecto (ficha → meta.title → raíz → ""). */
export function projectNameOf(doc: EnramadaDoc | null | undefined): string {
  if (!doc) return "";
  const fromProject = cleanLine(doc.project?.name, ENRAMADA_MAX_PROJECT_NAME);
  if (fromProject) return fromProject;
  const fromMeta = cleanLine(doc.meta?.title, ENRAMADA_MAX_PROJECT_NAME);
  if (fromMeta) return fromMeta;
  try {
    const root = rootOf(docToMap(doc));
    return cleanLine(root?.title, ENRAMADA_MAX_PROJECT_NAME);
  } catch {
    return "";
  }
}

export function projectTaglineOf(doc: EnramadaDoc | null | undefined): string {
  return cleanLine(doc?.project?.tagline, ENRAMADA_MAX_PROJECT_TAGLINE);
}

export function projectAuthorsOf(doc: EnramadaDoc | null | undefined): string[] {
  const raw = doc?.project?.authors;
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const a of raw) {
    const clean = cleanLine(a, ENRAMADA_MAX_PROJECT_AUTHOR);
    if (!clean) continue;
    if (out.some((x) => x.toLowerCase() === clean.toLowerCase())) continue;
    out.push(clean);
    if (out.length >= ENRAMADA_MAX_PROJECT_AUTHORS) break;
  }
  return out;
}

export function projectAuthorsText(doc: EnramadaDoc | null | undefined): string {
  return projectAuthorsOf(doc).join(", ");
}

export function projectDescriptionOf(doc: EnramadaDoc | null | undefined): string {
  if (typeof doc?.project?.description !== "string") return "";
  return doc.project.description
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, ENRAMADA_MAX_PROJECT_DESCRIPTION)
    .trim();
}

/** Portada 16:9 validada (sólo data URL raster) o "". */
export function projectCoverOf(doc: EnramadaDoc | null | undefined): string {
  return cleanEnramadaProjectCover(doc?.project?.cover) ?? "";
}

/** Logo validado (data URL raster) o "". */
export function projectLogoOf(doc: EnramadaDoc | null | undefined): string {
  return cleanEnramadaIntroLogo(doc?.project?.logo) ?? "";
}

/** Texto de marca junto al logo en Presentar (≤ 80) o "". */
export function projectBrandTextOf(doc: EnramadaDoc | null | undefined): string {
  return cleanLine(doc?.project?.brandText, ENRAMADA_MAX_PROJECT_BRAND);
}

export function projectLanguageOf(doc: EnramadaDoc | null | undefined, fallback: Lang = "es"): Lang {
  const raw = doc?.project?.language;
  if (isSupportedLocale(raw)) return normalizeLocale(raw) as Lang;
  return normLang(typeof fallback === "string" ? fallback : "es");
}

export function projectVersionOf(doc: EnramadaDoc | null | undefined): string {
  return cleanLine(doc?.project?.version, ENRAMADA_MAX_PROJECT_VERSION);
}

/** Versión visible: la guardada o el default "1.0". */
export function projectVersionLabel(doc: EnramadaDoc | null | undefined): string {
  return projectVersionOf(doc) || "1.0";
}

export function projectTagsOf(doc: EnramadaDoc | null | undefined): string[] {
  const raw = doc?.project?.tags;
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const t of raw) {
    const clean = cleanLine(t, ENRAMADA_MAX_PROJECT_TAG).replace(/^#+/, "").trim();
    if (!clean) continue;
    if (out.some((x) => x.toLowerCase() === clean.toLowerCase())) continue;
    out.push(clean);
    if (out.length >= ENRAMADA_MAX_PROJECT_TAGS) break;
  }
  return out;
}

/** Fecha ISO `YYYY-MM-DD`: la del proyecto o, si falta, la de creación del doc. */
export function projectDateOf(doc: EnramadaDoc | null | undefined): string {
  const raw = doc?.project?.date;
  if (typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return raw.trim();
  const created = typeof doc?.meta?.created === "string" ? doc.meta.created.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(created) ? created : "";
}

/** Fecha por defecto para proyectos nuevos / fichas vacías: hoy local. */
export function projectDefaultDate(now: Date = new Date()): string {
  return enramadaTodayYmd(now);
}

export function projectCopyrightOf(doc: EnramadaDoc | null | undefined): string {
  return cleanLine(doc?.project?.copyright, ENRAMADA_MAX_PROJECT_COPYRIGHT);
}

/** ¿El documento trae ficha de proyecto? */
export function hasProjectMeta(doc: EnramadaDoc | null | undefined): boolean {
  return !!doc && !!doc.project && typeof doc.project === "object";
}

/** Sugerencia de copyright (`© año autor/empresa`), sólo para placeholder. */
export function projectCopyrightSuggestion(doc: EnramadaDoc | null | undefined, year?: number): string {
  const y = year ?? new Date().getFullYear();
  const who = projectAuthorsOf(doc)[0] || projectNameOf(doc);
  return who ? `© ${y} ${who}` : `© ${y}`;
}

/* ------------------------------------------------------------------ */
/* Edición pura                                                        */
/* ------------------------------------------------------------------ */

function sceneIdsForProject(_doc: EnramadaDoc): string[] {
  return [];
}

/**
 * Aplica un parche a `doc.project` manteniendo `meta.title` sincronizado con
 * el nombre formal. Devuelve el MISMO documento si nada cambia (no-op) y
 * elimina `project` si no queda ningún campo válido. Un solo changeset.
 */
export function withProjectMeta(doc: EnramadaDoc, patch: EnramadaProjectMetaPatch): EnramadaDoc {
  if (!doc || !patch || typeof patch !== "object") return doc;
  const existing: Record<string, unknown> = doc.project ? { ...(doc.project as unknown as Record<string, unknown>) } : {};
  const raw: Record<string, unknown> = { ...existing };
  const keys = Object.keys(patch) as Array<keyof EnramadaProjectMeta>;
  for (const k of keys) {
    if (!(k in patch)) continue;
    const v = patch[k];
    if (v === null || v === undefined) delete raw[k];
    else if (k === "startupScene" && (v === "last" || v === "")) delete raw[k];
    else raw[k] = v;
  }
  if (!doc.project && Object.keys(raw).length === 0) return doc;
  /* Nombre formal: si el parche lo trae, manda (vacío = sin nombre). Si no,
     el nombre actual del proyecto o el título del documento. */
  let canonicalTitle: string;
  if (Object.prototype.hasOwnProperty.call(patch, "name")) {
    canonicalTitle = cleanLine(patch.name, ENRAMADA_MAX_PROJECT_NAME);
  } else {
    canonicalTitle = cleanLine(doc.project?.name, ENRAMADA_MAX_PROJECT_NAME) || cleanLine(doc.meta?.title, ENRAMADA_MAX_PROJECT_NAME);
  }
  if (canonicalTitle) raw.name = canonicalTitle;
  else delete raw.name;
  const sceneIds = sceneIdsForProject(doc);
  const rawLangBase = String(raw.language ?? "").trim().toLowerCase().split(/[-_]/)[0];
  /* El limpiador del modelo aún conoce es/en/pt: pasamos es para conservar el
     resto de campos y restauramos fr/de (y pt) después. */
  const cleaned = cleanEnramadaProjectMeta(
    rawLangBase === "fr" || rawLangBase === "de" ? { ...raw, language: "es" } : raw,
    { title: canonicalTitle, sceneIds },
  );
  if (cleaned && (rawLangBase === "pt" || rawLangBase === "fr" || rawLangBase === "de")) {
    (cleaned as { language?: string }).language = rawLangBase;
  }
  const nextTitle = cleaned?.name ?? canonicalTitle;
  const sameTitle = nextTitle === (doc.meta?.title ?? "");
  if (!cleaned) {
    if (!doc.project) {
      if (sameTitle) return doc;
      return { ...doc, meta: { ...doc.meta, title: nextTitle } };
    }
    const next: EnramadaDoc = { ...doc, meta: { ...doc.meta, title: nextTitle } };
    delete next.project;
    return next;
  }
  if (doc.project && JSON.stringify(cleaned) === JSON.stringify(doc.project) && sameTitle) return doc;
  return {
    ...doc,
    meta: { ...doc.meta, title: nextTitle },
    project: cleaned,
  };
}

/** Sincroniza un cambio de título del documento con `project.name` (si existe). */
export function withProjectTitle(doc: EnramadaDoc, title: string): EnramadaDoc {
  const clean = cleanLine(title, ENRAMADA_MAX_PROJECT_NAME);
  if (doc.project) return withProjectMeta(doc, { name: clean });
  if ((doc.meta?.title ?? "") === clean) return doc;
  return { ...doc, meta: { ...doc.meta, title: clean } };
}

/* ------------------------------------------------------------------ */
/* Defaults y cuenta                                                   */
/* ------------------------------------------------------------------ */

/** Nombre o email del usuario de la cuenta (autor sugerido) o "". */
export function projectAuthorFromUser(user: { name?: unknown; email?: unknown } | null | undefined): string {
  if (!user) return "";
  const name = cleanLine(user.name, ENRAMADA_MAX_PROJECT_AUTHOR);
  if (name) return name;
  return cleanLine(user.email, ENRAMADA_MAX_PROJECT_AUTHOR);
}

/**
 * Ficha inicial de un proyecto nuevo: nombre = título, idioma activo, fecha de
 * hoy, versión "1.0" y autor = cuenta (si hay sesión). Devuelve el doc con la
 * ficha aplicada (el mismo doc si no hay nada que añadir).
 */
export function withNewProjectMeta(
  doc: EnramadaDoc,
  opts: { title?: string; lang?: Lang; author?: string; now?: Date } = {},
): EnramadaDoc {
  const title = cleanLine(opts.title ?? doc.meta?.title, ENRAMADA_MAX_PROJECT_NAME);
  const author = cleanLine(opts.author, ENRAMADA_MAX_PROJECT_AUTHOR);
  const patch: EnramadaProjectMetaPatch = {
    name: title || undefined,
    language: normalizeProjectLang(opts.lang ?? "es"),
    version: "1.0",
    date: projectDefaultDate(opts.now),
    ...(author ? { authors: [author] } : {}),
  };
  return withProjectMeta(doc, patch);
}

/** Documento nuevo (mapa mínimo) con ficha de proyecto inicial. */
export function newProjectDoc(
  theme: EnramadaThemeName = ENRAMADA_DEFAULT_THEME,
  seed?: number,
  opts: { title?: string; lang?: Lang; author?: string; now?: Date } = {},
): EnramadaDoc {
  return withNewProjectMeta(newEnramadaDoc(theme, seed), opts);
}

/* ------------------------------------------------------------------ */
/* Intro: defaults del proyecto sin pisar overrides                    */
/* ------------------------------------------------------------------ */

/**
 * Rellena los campos vacíos de una intro con los metadatos del proyecto:
 *  - title ← nombre formal (si la intro no trae título; ≤ 120);
 *  - subtitle ← tagline (≤ 160);
 *  - author ← autores unidos (≤ 60);
 *  - logo ← logo del proyecto (data URL ya validada).
 * Los campos propios de la intro SIEMPRE mandan.
 */
export function mergeProjectIntro(
  intro: EnramadaIntro,
  projectRaw: unknown,
  titleFallback = "",
): EnramadaIntro {
  const clean = cleanEnramadaIntro(intro);
  if (!clean) return intro;
  const project = cleanEnramadaProjectMeta(projectRaw, { title: titleFallback });
  const out: EnramadaIntro = { ...clean };
  if (!out.title) {
    const title = cleanLine(project?.name ?? titleFallback, ENRAMADA_MAX_INTRO_TITLE);
    if (title) out.title = title;
  }
  if (!out.subtitle && project?.tagline) {
    const subtitle = cleanLine(project.tagline, ENRAMADA_MAX_INTRO_SUBTITLE);
    if (subtitle) out.subtitle = subtitle;
  }
  if (!out.author && project?.authors && project.authors.length > 0) {
    const author = cleanLine(project.authors.join(", "), ENRAMADA_MAX_INTRO_AUTHOR);
    if (author) out.author = author;
  }
  if (!out.logo && project?.logo) {
    out.logo = project.logo;
  }
  return out;
}

/** Intro efectiva del documento: `doc.intro` + defaults del proyecto. */
export function effectiveIntroForDoc(doc: EnramadaDoc | null | undefined): EnramadaIntro | undefined {
  if (!doc) return undefined;
  const intro = cleanEnramadaIntro(doc.intro);
  if (!intro) return undefined;
  return mergeProjectIntro(intro, doc.project, projectNameOf(doc));
}



/**
 * Aplica la escena de arranque EXPLÍCITA del proyecto a un documento (visores,
 * demo viva): si `project.startupScene` es un id existente distinto de la
 * escena activa, devuelve el doc con esa escena activa; si no, el mismo doc.
 * El editor NO lo usa al abrir `.enramada` (conserva la última escena activa);
 * Presentar lo aplica al iniciar y al cerrar restaura la escena de edición.
 */
export function applyProjectStartupScene(doc: EnramadaDoc): EnramadaDoc {
  return doc;
}

export interface ProjectExportMeta {
  title: string;
  tagline: string;
  description: string;
  authors: string[];
  authorsText: string;
  version: string;
  versionLabel: string;
  tags: string[];
  language: Lang;
  date: string;
  copyright: string;
  cover: string;
  logo: string;
  brandText: string;
  startupSceneId: string;
  startupSceneName: string;
  startupSceneExplicit: boolean;
  hasProject: boolean;
}


export function projectExportMetaOf(
  doc: EnramadaDoc,
  opts: { lang?: Lang | string; title?: string } = {},
): ProjectExportMeta {
  const rawDocLang = String((doc.project as { language?: unknown } | undefined)?.language ?? "").trim().toLowerCase().split(/[-_]/)[0];
  const hasOpt = typeof opts.lang === "string" && opts.lang.trim().length > 0;
  const lang: Lang = hasOpt
    ? normLang(opts.lang as string)
    : isSupportedLocale(rawDocLang)
      ? (normalizeLocale(rawDocLang) as Lang)
      : "es";
  const startupId = "";
  const startupScene: { id: string; name: string } = { id: "", name: "" };
  const title =
    cleanLine(opts.title, ENRAMADA_MAX_PROJECT_NAME) ||
    projectNameOf(doc) ||
    startupScene?.name ||
    "Enramada";
  return {
    title,
    tagline: projectTaglineOf(doc),
    description: projectDescriptionOf(doc),
    authors: projectAuthorsOf(doc),
    authorsText: projectAuthorsText(doc),
    version: projectVersionOf(doc),
    versionLabel: projectVersionLabel(doc),
    tags: projectTagsOf(doc),
    language: lang,
    date: projectDateOf(doc),
    copyright: projectCopyrightOf(doc),
    cover: projectCoverOf(doc),
    logo: projectLogoOf(doc),
    brandText: projectBrandTextOf(doc),
    startupSceneId: startupId,
    startupSceneName: startupScene?.name ?? "",
    startupSceneExplicit: false,
    hasProject: !!doc.project,
  };
}

function startupSceneOfSafe(_doc: EnramadaDoc, _id: string): { id: string; name: string } | null {
  return null;
}

/** Escape de texto/atributo HTML (todo lo que viene del usuario pasa por aquí). */
export function escProjectHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface ProjectHeadMetaOpts {
  lang?: Lang;
  title?: string;
  /** Portada explícita (data URL validada) para og:image; si falta usa la del proyecto. */
  cover?: string;
}

/**
 * Etiquetas `<meta>` del proyecto para `<head>`: description, author, keywords,
 * language, version, generator, copyright, date, Open Graph y Twitter Card.
 * Devuelve `[]` si el documento no tiene ficha (los exports clásicos no
 * cambian). Todos los valores se escapan; las URLs de imagen sólo salen si son
 * data URLs raster validadas por el núcleo.
 */
export function projectMetaHeadTags(doc: EnramadaDoc, opts: ProjectHeadMetaOpts = {}): string[] {
  if (!doc.project) return [];
  const m = projectExportMetaOf(doc, { lang: opts.lang, title: opts.title });
  const cover = m.cover || cleanEnramadaProjectCover(opts.cover) || "";
  const desc = m.description || m.tagline;
  const tags: string[] = [];
  const attr = (name: string, value: string): string => `<meta name="${escProjectHtml(name)}" content="${escProjectHtml(value)}">`;
  const og = (prop: string, value: string): string => `<meta property="${escProjectHtml(prop)}" content="${escProjectHtml(value)}">`;
  const tw = (name: string, value: string): string => `<meta name="${escProjectHtml(name)}" content="${escProjectHtml(value)}">`;
  if (desc) tags.push(attr("description", desc));
  if (m.authorsText) tags.push(attr("author", m.authorsText));
  if (m.tags.length > 0) tags.push(attr("keywords", m.tags.join(", ")));
  tags.push(attr("language", m.language));
  tags.push(attr("version", m.versionLabel));
  tags.push(attr("generator", "Tropikal Enramada"));
  if (m.copyright) tags.push(attr("copyright", m.copyright));
  if (m.date) tags.push(attr("date", m.date));
  const locale = cxOgLocale(m.language);
  tags.push(og("og:site_name", "Tropikal Enramada"));
  tags.push(og("og:type", "website"));
  tags.push(og("og:title", m.title));
  if (desc) tags.push(og("og:description", desc));
  tags.push(og("og:locale", locale));
  if (cover) tags.push(og("og:image", cover));
  tags.push(tw("twitter:card", cover ? "summary_large_image" : "summary"));
  tags.push(tw("twitter:title", m.title));
  if (desc) tags.push(tw("twitter:description", desc));
  if (cover) tags.push(tw("twitter:image", cover));
  return tags;
}

/** Resumen corto de una línea para tarjetas/listas (respeta límites). */
export function projectSummaryLine(doc: EnramadaDoc): string {
  const tag = projectTaglineOf(doc);
  if (tag) return tag;
  const desc = projectDescriptionOf(doc);
  return desc ? desc.replace(/\s+/g, " ").trim().slice(0, 120) : "";
}

/** Escena activa actual (para «Última escena activa» en la Ficha). */
export function projectActiveSceneId(_doc: EnramadaDoc): string {
  return "";
}

export const PROJECT_META_LIMITS = {
  name: ENRAMADA_MAX_PROJECT_NAME,
  tagline: ENRAMADA_MAX_PROJECT_TAGLINE,
  authors: ENRAMADA_MAX_PROJECT_AUTHORS,
  author: ENRAMADA_MAX_PROJECT_AUTHOR,
  description: ENRAMADA_MAX_PROJECT_DESCRIPTION,
  version: ENRAMADA_MAX_PROJECT_VERSION,
  tags: ENRAMADA_MAX_PROJECT_TAGS,
  tag: ENRAMADA_MAX_PROJECT_TAG,
  copyright: ENRAMADA_MAX_PROJECT_COPYRIGHT,
  brandText: ENRAMADA_MAX_PROJECT_BRAND,
  date: ENRAMADA_MAX_PROJECT_DATE,
} as const;
