










































import { cxT, normLang } from "../i18n/cx";
import { type Lang } from "./i18nLocal";
import { localizarTextoEjemplo } from "./smartArtEjemplosI18n";


/* ------------------------------------------------------------------ */
/* Tipos y límites                                                     */
/* ------------------------------------------------------------------ */

export const ACTIVITY_KINDS = ["choice", "pairs", "order", "hotspot"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const ACTIVITY_MEDIA_KINDS = ["none", "image", ] as const;
export type ActivityMediaKind = (typeof ACTIVITY_MEDIA_KINDS)[number];

export const ACTIVITY_MAX_STEPS = 8;
export const ACTIVITY_MAX_OPTIONS = 6;
export const ACTIVITY_MIN_OPTIONS = 2;
export const ACTIVITY_MAX_PAIRS = 6;
export const ACTIVITY_MIN_PAIRS = 2;
export const ACTIVITY_MAX_ORDER = 6;
export const ACTIVITY_MIN_ORDER = 3;
export const ACTIVITY_MAX_ZONES = 4;
/** Lado mínimo (normalizado) de una zona de hotspot. */
export const ACTIVITY_MIN_ZONE = 0.03;

export const ACTIVITY_MAX_PROMPT = 600;
export const ACTIVITY_MAX_QUESTION = 300;
export const ACTIVITY_MAX_OPTION = 160;
export const ACTIVITY_MAX_PAIR_SIDE = 160;
export const ACTIVITY_MAX_ORDER_ITEM = 160;
export const ACTIVITY_MAX_EXPLANATION = 600;
export const ACTIVITY_MAX_ZONE_LABEL = 80;
export const ACTIVITY_MAX_MEDIA_ALT = 140;
/** Tope de longitud (chars) de una imagen data URL incrustada. */
export const ACTIVITY_MAX_IMAGE_CHARS = 900_000;
/** Tope de longitud (chars) de una imagen http(s). */
export const ACTIVITY_MAX_IMAGE_URL = 2000;
/** Lado máximo al que el editor redimensiona una imagen subida (px). */
export const ACTIVITY_IMAGE_MAX_SIDE = 1280;

export type ActivityLang = Lang;

export interface ActivityOption {
  text: string;
  correct?: boolean;
}

export interface ActivityPair {
  left: string;
  right: string;
}

export interface ActivityZone {
  /** Esquina superior izquierda normalizada (0..1). */
  x: number;
  y: number;
  /** Ancho/alto normalizados (0..1); x+w ≤ 1, y+h ≤ 1. */
  w: number;
  h: number;
  label?: string;
}

export interface ActivityChoiceStep {
  kind: "choice";
  question?: string;
  explanation?: string;
  multiple?: boolean;
  options: ActivityOption[];
}

export interface ActivityPairsStep {
  kind: "pairs";
  question?: string;
  explanation?: string;
  pairs: ActivityPair[];
}

export interface ActivityOrderStep {
  kind: "order";
  question?: string;
  explanation?: string;
  /** Elementos en el orden CORRECTO. */
  items: string[];
}

export interface ActivityHotspotStep {
  kind: "hotspot";
  question?: string;
  explanation?: string;
  /** Zonas correctas: el clic acierta si cae dentro de cualquiera. */
  zones: ActivityZone[];
}

export type ActivityStep = ActivityChoiceStep | ActivityPairsStep | ActivityOrderStep | ActivityHotspotStep;

export interface ActivityMedia {
  kind: ActivityMediaKind;
  /** Imagen (solo kind "image"): data URL validada o URL http(s). */
  src?: string;
  alt?: string;
}

export interface SmartArtActivity {
  prompt?: string;
  media: ActivityMedia;
  steps: ActivityStep[];
}

export interface ActivityPoint {
  x: number;
  y: number;
}

export interface ActivityChoiceAnswer {
  kind: "choice";
  selected: number[];
}

export interface ActivityPairsAnswer {
  kind: "pairs";
  matches: Record<number, number>;
}

export interface ActivityOrderAnswer {
  kind: "order";
  order: number[];
}

export interface ActivityHotspotAnswer {
  kind: "hotspot";
  point: ActivityPoint | null;
}

export type ActivityAnswer = ActivityChoiceAnswer | ActivityPairsAnswer | ActivityOrderAnswer | ActivityHotspotAnswer;

/** Ítem-resumen derivado de un paso (compatible con `SmartArtItem`). */
export interface ActivitySummaryItem {
  text: string;
  sub?: string;
}

/* ------------------------------------------------------------------ */
/* Etiquetas                                                           */
/* ------------------------------------------------------------------ */

/** Nombre completo del tipo de reto (selector del editor, ayuda). */
export const ACTIVITY_KIND_LABELS: Record<ActivityKind, { es: string; en: string; pt: string; fr: string; de: string }> = {
  choice: { es: "Opción múltiple / V-F", en: "Multiple choice / T-F", pt: "Múltipla escolha / V-F", fr: "Choix multiple / V-F", de: "Mehrfachauswahl / R-F" },
  pairs: { es: "Asociar parejas", en: "Match pairs", pt: "Associar pares", fr: "Associer les paires", de: "Paare zuordnen" },
  order: { es: "Ordenar pasos", en: "Order steps", pt: "Ordenar passos", fr: "Ordonner les étapes", de: "Schritte ordnen" },
  hotspot: { es: "Zona en imagen", en: "Image hotspot", pt: "Zona em imagem", fr: "Zone sur image", de: "Zone in Bild" },
};

/** Nombre corto (chips de resumen, tarjeta estática, sub de ítems). */
export const ACTIVITY_KIND_SHORT: Record<ActivityKind, { es: string; en: string; pt: string; fr: string; de: string }> = {
  choice: { es: "Opción múltiple", en: "Multiple choice", pt: "Múltipla escolha", fr: "Choix multiple", de: "Mehrfachauswahl" },
  pairs: { es: "Asociar parejas", en: "Match pairs", pt: "Associar pares", fr: "Paires à associer", de: "Paare zuordnen" },
  order: { es: "Ordenar pasos", en: "Order steps", pt: "Ordenar passos", fr: "Ordonner les étapes", de: "Schritte ordnen" },
  hotspot: { es: "Zona interactiva", en: "Hotspot", pt: "Zona interativa", fr: "Zone interactive", de: "Interaktive Zone" },
};

export const ACTIVITY_MEDIA_LABELS: Record<ActivityMediaKind, { es: string; en: string; pt: string; fr: string; de: string }> = {
  none: { es: "Ninguno", en: "None", pt: "Nenhum", fr: "Aucun", de: "Keine" },
  image: { es: "Imagen", en: "Image", pt: "Imagem", fr: "Image", de: "Bild" },
};

/** Pregunta por defecto cuando el paso no trae `question`. */
export function activityDefaultQuestion(kind: ActivityKind, lang: ActivityLang = "es", multiple = false): string {
  switch (kind) {
    case "choice":
      if (multiple) return cxT(lang, "Elige todas las opciones correctas", "Choose all the correct options", "Escolha todas as opções corretas", "Choisissez toutes les bonnes options", "Wähle alle richtigen Optionen");
      return cxT(lang, "Elige la respuesta correcta", "Choose the correct answer", "Escolha a resposta correta", "Choisissez la bonne réponse", "Wähle die richtige Antwort");
    case "pairs":
      return cxT(lang, "Asocia cada elemento con su pareja", "Match each item with its pair", "Associe cada item ao seu par", "Associez chaque élément à sa paire", "Ordne jedes Element seinem Paar zu");
    case "order":
      return cxT(lang, "Ordena los elementos en el orden correcto", "Put the items in the correct order", "Ordene os itens na ordem correta", "Ordonnez les éléments dans le bon ordre", "Bringe die Elemente in die richtige Reihenfolge");
    case "hotspot":
      return cxT(lang, "Toca la zona correcta", "Tap the correct area", "Toque na área correta", "Touchez la bonne zone", "Tippe auf den richtigen Bereich");
    default:
      return cxT(lang, "Reto", "Challenge", "Desafio", "Défi", "Herausforderung");
  }
}

/* ------------------------------------------------------------------ */
/* Utilidades numéricas / texto                                        */
/* ------------------------------------------------------------------ */

function clampNum(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function activityRound4(v: number): number {
  if (!Number.isFinite(v)) return 0;
  const r = Math.round(v * 10000) / 10000;
  return Object.is(r, -0) ? 0 : r;
}

/** Normaliza un punto de hotspot a 0..1 (redondeo 4 decimales); null si no es finito. */
export function activityClampPoint(x: number, y: number): ActivityPoint | null {
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: activityRound4(clampNum(x, 0, 1)), y: activityRound4(clampNum(y, 0, 1)) };
}

/** Texto de una línea: colapsa espacios (conserva UN espacio final mientras se teclea), sin recortar. */
function cleanLine(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  const s = raw.replace(/\s+/g, " ");
  return s.length > max ? s.slice(0, max) : s;
}

/** Texto multilínea: normaliza saltos, quita controles raros, conserva espacios/saltos, sin recortar. */
function cleanBlock(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  const s = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  return s.length > max ? s.slice(0, max) : s;
}

function firstWords(raw: string, max: number): string {
  const s = raw.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return `${s.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

function isRec(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function isActivityKind(v: unknown): v is ActivityKind {
  return typeof v === "string" && (ACTIVITY_KINDS as readonly string[]).includes(v);
}

export function isActivityMediaKind(v: unknown): v is ActivityMediaKind {
  return typeof v === "string" && (ACTIVITY_MEDIA_KINDS as readonly string[]).includes(v);
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

const IMAGE_DATA_RE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
const YT_ID_RE = /^[A-Za-z0-9_-]{6,20}$/;

/** Valida una imagen como data URL base64 (png/jpeg/webp/gif) con tope de longitud; "" si no. */
export function sanitizeActivityImageDataUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s || s.length > ACTIVITY_MAX_IMAGE_CHARS) return "";
  return IMAGE_DATA_RE.test(s) ? s : "";
}

/** Valida una imagen: data URL base64 permitida o URL http(s) válida; "" si no. */
export function sanitizeActivityImageSrc(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.trim();
  if (!s) return "";
  const data = sanitizeActivityImageDataUrl(s);
  if (data) return data;
  if (s.length > ACTIVITY_MAX_IMAGE_URL || !/^https?:\/\//i.test(s)) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    if (!u.hostname) return "";
    return s;
  } catch {
    return "";
  }
}

/** Limpia el medio de una actividad (tolerante; conserva kind aunque falte src/id). */
export function cleanActivityMedia(raw: unknown): ActivityMedia {
  if (!isRec(raw)) return { kind: "none" };
  const kind: ActivityMediaKind = isActivityMediaKind(raw.kind) ? raw.kind : "none";
  const altRaw = typeof raw.alt === "string" ? raw.alt.replace(/\s+/g, " ").trim().slice(0, ACTIVITY_MAX_MEDIA_ALT) : "";
  if (kind === "image") {
    const src = sanitizeActivityImageSrc(raw.src);
    const out: ActivityMedia = { kind: "image" };
    if (src) out.src = src;
    if (altRaw) out.alt = altRaw;
    return out;
  }
  return { kind: "none" };
}

/** src de imagen listo para `<img>` ("" si el medio no es imagen válida). */
export function activityImageSrc(media: ActivityMedia | null | undefined): string {
  if (!media || media.kind !== "image") return "";
  return sanitizeActivityImageSrc(media.src);
}


export function activityMediaReady(media: ActivityMedia | null | undefined): boolean {
  if (!media) return false;
  if (media.kind === "image") return activityImageSrc(media) !== "";
    return false;
}

/* ------------------------------------------------------------------ */
/* Limpieza tolerante                                                  */
/* ------------------------------------------------------------------ */

function cleanZone(raw: unknown): ActivityZone | null {
  if (!isRec(raw)) return null;
  if (!isFiniteNum(raw.x) || !isFiniteNum(raw.y) || !isFiniteNum(raw.w) || !isFiniteNum(raw.h)) return null;
  const x = clampNum(activityRound4(raw.x), 0, 1);
  const y = clampNum(activityRound4(raw.y), 0, 1);
  let w = clampNum(activityRound4(raw.w), 0, 1);
  let h = clampNum(activityRound4(raw.h), 0, 1);
  if (x + w > 1) w = activityRound4(1 - x);
  if (y + h > 1) h = activityRound4(1 - y);
  if (!(w >= 0.01 && h >= 0.01)) return null;
  const out: ActivityZone = { x, y, w, h };
  const label = cleanLine(raw.label, ACTIVITY_MAX_ZONE_LABEL);
  if (label) out.label = label;
  return out;
}

/** Limpia un paso crudo (tolera borradores vacíos); null si no es objeto o su kind no existe. */
export function cleanActivityStep(raw: unknown): ActivityStep | null {
  if (!isRec(raw)) return null;
  const kind = raw.kind;
  const question = cleanLine(raw.question, ACTIVITY_MAX_QUESTION);
  const explanation = cleanBlock(raw.explanation, ACTIVITY_MAX_EXPLANATION);
  const base: { question?: string; explanation?: string } = {};
  if (question) base.question = question;
  if (explanation) base.explanation = explanation;

  if (kind === "choice") {
    const multiple = raw.multiple === true;
    const options: ActivityOption[] = [];
    let usedCorrect = false;
    const src = Array.isArray(raw.options) ? raw.options : [];
    for (const ro of src) {
      if (options.length >= ACTIVITY_MAX_OPTIONS) break;
      if (!isRec(ro)) continue;
      const text = cleanLine(ro.text, ACTIVITY_MAX_OPTION);
      let correct = ro.correct === true;
      if (correct && !multiple) {
        if (usedCorrect) correct = false;
      }
      if (correct) usedCorrect = true;
      options.push(correct ? { text, correct: true } : { text });
    }
    const out: ActivityChoiceStep = { kind: "choice", ...base, ...(multiple ? { multiple: true } : {}), options };
    return out;
  }
  if (kind === "pairs") {
    const pairs: ActivityPair[] = [];
    const src = Array.isArray(raw.pairs) ? raw.pairs : [];
    for (const rp of src) {
      if (pairs.length >= ACTIVITY_MAX_PAIRS) break;
      if (!isRec(rp)) continue;
      pairs.push({
        left: cleanLine(rp.left, ACTIVITY_MAX_PAIR_SIDE),
        right: cleanLine(rp.right, ACTIVITY_MAX_PAIR_SIDE),
      });
    }
    return { kind: "pairs", ...base, pairs };
  }
  if (kind === "order") {
    const items: string[] = [];
    const src = Array.isArray(raw.items) ? raw.items : [];
    for (const it of src) {
      if (items.length >= ACTIVITY_MAX_ORDER) break;
      items.push(typeof it === "string" ? cleanLine(it, ACTIVITY_MAX_ORDER_ITEM) : "");
    }
    return { kind: "order", ...base, items };
  }
  if (kind === "hotspot") {
    const zones: ActivityZone[] = [];
    const src = Array.isArray(raw.zones) ? raw.zones : [];
    for (const rz of src) {
      if (zones.length >= ACTIVITY_MAX_ZONES) break;
      const z = cleanZone(rz);
      if (z) zones.push(z);
    }
    return { kind: "hotspot", ...base, zones };
  }
  return null;
}

/**
 * Sanea una actividad cruda de forma TOLERANTE: conserva borradores (textos
 * vacíos, pasos sin completar, 0 pasos, medio sin archivo/id). Devuelve
 * `undefined` sólo si `raw` no es un objeto. Idempotente.
 */
export function cleanSmartArtActivity(raw: unknown): SmartArtActivity | undefined {
  if (!isRec(raw)) return undefined;
  const media = cleanActivityMedia(raw.media);
  const steps: ActivityStep[] = [];
  const srcSteps = Array.isArray(raw.steps) ? raw.steps : [];
  for (const rs of srcSteps) {
    if (steps.length >= ACTIVITY_MAX_STEPS) break;
    const step = cleanActivityStep(rs);
    if (step) steps.push(step);
  }
  const prompt = cleanBlock(raw.prompt, ACTIVITY_MAX_PROMPT);
  return prompt ? { prompt, media, steps } : { media, steps };
}

/* ------------------------------------------------------------------ */
/* Actividad por defecto (galería / plantilla)                         */
/* ------------------------------------------------------------------ */

/**
 * Actividad de ejemplo válida y atractiva: 3 retos (opción múltiple, asociar
 * parejas y ordenar pasos) sobre hábitos de cuidado del agua. Si `seeds` trae
 * 3+ líneas no vacías, se usan como elementos del reto de ordenar.
 */
const loc = (s: string, lang?: string): string => localizarTextoEjemplo(s, lang);

export function defaultSmartArtActivity(seeds: string[] = [], lang?: string): SmartArtActivity {
  const seedItems: string[] = [];
  for (const s of Array.isArray(seeds) ? seeds : []) {
    if (seedItems.length >= ACTIVITY_MAX_ORDER) break;
    const t = cleanLine(typeof s === "string" ? s : "", ACTIVITY_MAX_ORDER_ITEM).trim();
    if (t) seedItems.push(t);
  }
  const orderItems =
    seedItems.length >= ACTIVITY_MIN_ORDER
      ? seedItems
      : ["Mójate las manos", "Aplica jabón", "Frota 20 segundos", "Enjuaga y seca"].map((s) => loc(s, lang));
  return {
    prompt: loc("Pon a prueba lo que sabes: responde cada reto y descubre tu puntaje.", lang),
    media: { kind: "none" },
    steps: [
      {
        kind: "choice",
        question: loc("¿Cuál de estas acciones ahorra más agua en casa?", lang),
        explanation: loc("Cerrar la llave mientras te cepillas evita que se pierdan varios litros por minuto.", lang),
        options: [
          { text: loc("Cerrar la llave mientras te cepillas", lang), correct: true },
          { text: loc("Regar las plantas al mediodía", lang) },
          { text: loc("Dejar el grifo abierto al enjuagar", lang) },
        ],
      },
      {
        kind: "pairs",
        question: loc("Asocia cada acción con su efecto", lang),
        explanation: loc("Cada acción reduce el consumo o las pérdidas de agua.", lang),
        pairs: [
          { left: loc("Cerrar la llave", lang), right: loc("Ahorra agua", lang) },
          { left: loc("Regar temprano", lang), right: loc("Menos evaporación", lang) },
          { left: loc("Reparar fugas", lang), right: loc("Evita desperdicio", lang) },
        ],
      },
      {
        kind: "order",
        question: loc("Ordena los pasos para lavarte las manos", lang),
        explanation: loc("Mojar, enjabonar, frotar y enjuagar: el orden correcto.", lang),
        items: orderItems,
      },
    ],
  };
}

/**
 * Actividad inicial para una INSERCIÓN nueva: 1 reto de ejemplo editable
 * (opción múltiple con 3 opciones, una correcta) listo para reescribir en la
 * Ficha; los demás retos se añaden con «Añadir reto». No sustituye a
 * `defaultSmartArtActivity()` (ejemplo de 3 retos usado por la galería/previews).
 */
export function starterSmartArtActivity(lang?: string): SmartArtActivity {
  return {
    prompt: loc("Pon a prueba lo que sabes: responde el reto y descubre tu puntaje.", lang),
    media: { kind: "none" },
    steps: [
      {
        kind: "choice",
        question: loc("¿Cuál es la respuesta correcta?", lang),
        explanation: loc("Explica brevemente por qué esta es la respuesta correcta.", lang),
        options: [
          { text: loc("Respuesta correcta", lang), correct: true },
          { text: loc("Opción incorrecta 1", lang) },
          { text: loc("Opción incorrecta 2", lang) },
        ],
      },
    ],
  };
}

/**
 * Ítems-resumen derivados de los pasos (para `SmartArt.items`): uno por paso
 * válido (máx. 8), `text` = pregunta recortada a 48 (o «Reto N») y `sub` =
 * etiqueta corta del tipo en ES. Lista vacía si no hay pasos.
 */
export function activitySummaryItems(activity: SmartArtActivity | null | undefined, lang?: string): ActivitySummaryItem[] {
  const steps = activity && Array.isArray(activity.steps) ? activity.steps.slice(0, ACTIVITY_MAX_STEPS) : [];
  const out: ActivitySummaryItem[] = [];
  const n = lang ? normLang(lang) : "es";
  for (let i = 0; i < steps.length; i++) {
    const raw = steps[i] as unknown;
    if (!isRec(raw)) continue;
    const kind = isActivityKind(raw.kind) ? raw.kind : null;
    if (!kind) continue;
    const q = typeof raw.question === "string" ? firstWords(raw.question, 48) : "";
    if (!lang || n === "es") {
      out.push({ text: q || `Reto ${i + 1}`, sub: ACTIVITY_KIND_SHORT[kind].es });
    } else {
      const s = ACTIVITY_KIND_SHORT[kind];
      const fallbackText = `${cxT(lang, "Reto", "Challenge", "Desafio", "Défi", "Aufgabe")} ${i + 1}`;
      out.push({ text: q || fallbackText, sub: cxT(lang, s.es, s.en, s.pt, s.fr, s.de) });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Validación de pasos / problemas                                     */
/* ------------------------------------------------------------------ */

export type ActivityProblemCode = "options" | "choice-correct" | "pairs" | "order" | "zones" | "media";

function zoneGeometryOk(z: ActivityZone | null | undefined): boolean {
  return (
    !!z &&
    isFiniteNum(z.x) &&
    isFiniteNum(z.y) &&
    isFiniteNum(z.w) &&
    isFiniteNum(z.h) &&
    z.w > 0 &&
    z.h > 0 &&
    z.x >= 0 &&
    z.y >= 0 &&
    z.x + z.w <= 1.0001 &&
    z.y + z.h <= 1.0001
  );
}

function choiceCorrectCount(step: ActivityChoiceStep): number {
  let n = 0;
  for (const o of Array.isArray(step.options) ? step.options : []) {
    if (o && o.correct === true) n++;
  }
  return n;
}








export function activityStepProblems(step: ActivityStep | null | undefined, media?: ActivityMedia | null): ActivityProblemCode[] {
  if (!step || typeof step !== "object") return ["options"];
  if (step.kind === "choice") {
    const opts = Array.isArray(step.options) ? step.options : [];
    const textsOk = opts.length >= ACTIVITY_MIN_OPTIONS && opts.length <= ACTIVITY_MAX_OPTIONS && opts.every((o) => !!o && typeof o.text === "string" && o.text.trim().length > 0);
    if (!textsOk) return ["options"];
    const correct = choiceCorrectCount(step);
    const single = step.multiple !== true;
    if (correct < 1 || (single && correct !== 1)) return ["choice-correct"];
    return [];
  }
  if (step.kind === "pairs") {
    const pairs = Array.isArray(step.pairs) ? step.pairs : [];
    const ok =
      pairs.length >= ACTIVITY_MIN_PAIRS &&
      pairs.length <= ACTIVITY_MAX_PAIRS &&
      pairs.every((p) => !!p && typeof p.left === "string" && p.left.trim().length > 0 && typeof p.right === "string" && p.right.trim().length > 0);
    return ok ? [] : ["pairs"];
  }
  if (step.kind === "order") {
    const items = Array.isArray(step.items) ? step.items : [];
    const ok =
      items.length >= ACTIVITY_MIN_ORDER &&
      items.length <= ACTIVITY_MAX_ORDER &&
      items.every((t) => typeof t === "string" && t.trim().length > 0);
    return ok ? [] : ["order"];
  }
  if (step.kind === "hotspot") {
    const zones = Array.isArray(step.zones) ? step.zones : [];
    const problems: ActivityProblemCode[] = [];
    const zonesOk = zones.length >= 1 && zones.length <= ACTIVITY_MAX_ZONES && zones.every(zoneGeometryOk);
    if (!zonesOk) problems.push("zones");
    if (!activityMediaReady(media)) problems.push("media");
    return problems;
  }
  return ["options"];
}

/** ¿Paso con datos completos (sin contar el medio)? */
export function activityStepIsValid(step: ActivityStep | null | undefined): boolean {
  if (!step || typeof step !== "object") return false;
  if (step.kind === "hotspot") {
    const zones = Array.isArray(step.zones) ? step.zones : [];
    return zones.length >= 1 && zones.length <= ACTIVITY_MAX_ZONES && zones.every(zoneGeometryOk);
  }
  return activityStepProblems(step, undefined).length === 0;
}

/** ¿Paso jugable ahora mismo (datos completos y medio listo si es hotspot)? */
export function activityStepReady(step: ActivityStep | null | undefined, media?: ActivityMedia | null): boolean {
  return activityStepProblems(step, media).length === 0;
}

export interface ActivityQueueItem {
  step: ActivityStep;
  /** Índice original del paso dentro de `activity.steps`. */
  index: number;
}

export interface ActivityQueue {
  items: ActivityQueueItem[];
  total: number;
  /** Pasos omitidos por datos incompletos. */
  skippedIncomplete: number;
  
  skippedNoMedia: number;
}

/** Secuencia jugable de una actividad (omite pasos incompletos o sin medio). */
export function activityQueue(activity: SmartArtActivity | null | undefined): ActivityQueue {
  const steps = activity && Array.isArray(activity.steps) ? activity.steps.slice(0, ACTIVITY_MAX_STEPS) : [];
  const media = activity && activity.media ? activity.media : { kind: "none" as const };
  const items: ActivityQueueItem[] = [];
  let skippedIncomplete = 0;
  let skippedNoMedia = 0;
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index];
    if (!step || typeof step !== "object") {
      skippedIncomplete++;
      continue;
    }
    const problems = activityStepProblems(step, media);
    if (problems.length === 0) items.push({ step, index });
    else if (problems.length === 1 && problems[0] === "media") skippedNoMedia++;
    else skippedIncomplete++;
  }
  return { items, total: items.length, skippedIncomplete, skippedNoMedia };
}

/* ------------------------------------------------------------------ */
/* Comprobación de respuestas                                          */
/* ------------------------------------------------------------------ */

/** ¿El punto (0..1) cae dentro de alguna de las zonas correctas? */
export function activityPointInZones(point: ActivityPoint | null | undefined, zones: readonly ActivityZone[] | null | undefined): boolean {
  if (!point || !isFiniteNum(point.x) || !isFiniteNum(point.y) || !Array.isArray(zones)) return false;
  const eps = 1e-9;
  for (const z of zones) {
    if (!z || !isFiniteNum(z.x) || !isFiniteNum(z.y) || !isFiniteNum(z.w) || !isFiniteNum(z.h)) continue;
    if (z.w <= 0 || z.h <= 0) continue;
    if (point.x >= z.x - eps && point.x <= z.x + z.w + eps && point.y >= z.y - eps && point.y <= z.y + z.h + eps) return true;
  }
  return false;
}

/** ¿La respuesta está completa para poder comprobar el paso? */
export function activityAnswerReady(step: ActivityStep | null | undefined, answer: ActivityAnswer | null | undefined): boolean {
  if (!step || !answer || typeof answer !== "object") return false;
  if (step.kind === "choice") {
    if (answer.kind !== "choice" || !Array.isArray(answer.selected) || answer.selected.length === 0) return false;
    const n = Array.isArray(step.options) ? step.options.length : 0;
    const seen = new Set<number>();
    for (const i of answer.selected) {
      if (!Number.isInteger(i) || i < 0 || i >= n || seen.has(i)) return false;
      seen.add(i);
    }
    return true;
  }
  if (step.kind === "pairs") {
    if (answer.kind !== "pairs" || !answer.matches || typeof answer.matches !== "object") return false;
    const n = Array.isArray(step.pairs) ? step.pairs.length : 0;
    if (n === 0) return false;
    const used = new Set<number>();
    for (let i = 0; i < n; i++) {
      const m = answer.matches[i];
      if (!Number.isInteger(m) || m < 0 || m >= n || used.has(m)) return false;
      used.add(m);
    }
    return true;
  }
  if (step.kind === "order") {
    if (answer.kind !== "order" || !Array.isArray(answer.order)) return false;
    const n = Array.isArray(step.items) ? step.items.length : 0;
    if (n === 0 || answer.order.length !== n) return false;
    const seen = new Set<number>();
    for (const v of answer.order) {
      if (!Number.isInteger(v) || v < 0 || v >= n || seen.has(v)) return false;
      seen.add(v);
    }
    return true;
  }
  if (step.kind === "hotspot") {
    if (answer.kind !== "hotspot") return false;
    return !!answer.point && isFiniteNum(answer.point.x) && isFiniteNum(answer.point.y);
  }
  return false;
}

/**
 * ¿La respuesta es correcta para el paso?
 *  - choice: el conjunto marcado coincide exactamente con las opciones correctas.
 *  - pairs: todas las parejas emparejadas con su pareja original (i → i).
 *  - order: la secuencia coincide exactamente con el orden correcto (order[i] === i).
 *  - hotspot: el punto cae dentro de alguna zona correcta.
 */
export function isActivityStepCorrect(step: ActivityStep | null | undefined, answer: ActivityAnswer | null | undefined): boolean {
  if (!step || !answer || typeof answer !== "object") return false;
  if (step.kind === "choice") {
    if (answer.kind !== "choice" || !Array.isArray(answer.selected)) return false;
    const opts = Array.isArray(step.options) ? step.options : [];
    if (opts.length < ACTIVITY_MIN_OPTIONS || opts.length > ACTIVITY_MAX_OPTIONS) return false;
    const correct: number[] = [];
    for (let i = 0; i < opts.length; i++) {
      const o = opts[i];
      if (!o || typeof o.text !== "string" || o.text.trim().length === 0) return false;
      if (o.correct === true) correct.push(i);
    }
    if (correct.length === 0) return false;
    if (step.multiple !== true && correct.length !== 1) return false;
    const sel = new Set<number>();
    for (const v of answer.selected) {
      if (!Number.isInteger(v) || v < 0 || v >= opts.length) return false;
      sel.add(v);
    }
    if (sel.size !== correct.length) return false;
    return correct.every((i) => sel.has(i));
  }
  if (step.kind === "pairs") {
    if (answer.kind !== "pairs" || !answer.matches || typeof answer.matches !== "object") return false;
    const pairs = Array.isArray(step.pairs) ? step.pairs : [];
    if (pairs.length < ACTIVITY_MIN_PAIRS || pairs.length > ACTIVITY_MAX_PAIRS) return false;
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i];
      if (!p || typeof p.left !== "string" || p.left.trim().length === 0 || typeof p.right !== "string" || p.right.trim().length === 0) return false;
      if (answer.matches[i] !== i) return false;
    }
    return true;
  }
  if (step.kind === "order") {
    if (answer.kind !== "order" || !Array.isArray(answer.order)) return false;
    const items = Array.isArray(step.items) ? step.items : [];
    const n = items.length;
    if (n < ACTIVITY_MIN_ORDER || n > ACTIVITY_MAX_ORDER) return false;
    if (!items.every((t) => typeof t === "string" && t.trim().length > 0)) return false;
    if (answer.order.length !== n) return false;
    const seen = new Set<number>();
    for (let pos = 0; pos < n; pos++) {
      const orig = answer.order[pos];
      if (!Number.isInteger(orig) || orig < 0 || orig >= n || seen.has(orig)) return false;
      seen.add(orig);
      if (orig !== pos) return false;
    }
    return true;
  }
  if (step.kind === "hotspot") {
    if (answer.kind !== "hotspot") return false;
    const zones = Array.isArray(step.zones) ? step.zones : [];
    if (zones.length < 1 || zones.length > ACTIVITY_MAX_ZONES) return false;
    if (!zones.every(zoneGeometryOk)) return false;
    return activityPointInZones(answer.point, zones);
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Orden determinista (ordenar / parejas)                              */
/* ------------------------------------------------------------------ */

function activitySeed32(salt: number | string): number {
  const s = typeof salt === "number" && Number.isFinite(salt) ? `n:${salt}` : `s:${String(salt ?? "")}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

function nextRand(state: { s: number }): number {
  state.s = (state.s + 0x6d2b79f5) >>> 0;
  let t = state.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Mezcla determinista (Fisher–Yates con PRNG sembrado por `salt`): mismo
 * `items` + `salt` → mismo resultado. No muta la entrada; devuelve copia.
 */
export function shuffleForActivity<T>(items: readonly T[], salt: number | string): T[] {
  const out = Array.isArray(items) ? items.slice() : [];
  const rng = { s: activitySeed32(salt) };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(rng) * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Permutación determinista de 0..count-1. Con `avoidIdentity`, si la mezcla
 * sale en orden natural (count > 1) se rota una posición para que nunca se
 * presente ya resuelto.
 */
export function activityShuffledIndices(count: number, salt: number | string, avoidIdentity = false): number[] {
  const n = Math.max(0, Math.min(64, Math.floor(Number.isFinite(count) ? count : 0)));
  const base = Array.from({ length: n }, (_, i) => i);
  const out = shuffleForActivity(base, salt);
  if (avoidIdentity && n > 1 && out.every((v, i) => v === i)) {
    for (let i = 0; i < n; i++) out[i] = (out[i] + 1) % n;
  }
  return out;
}

/** Orden inicial (índices originales) para un reto de ordenar; nunca ya resuelto si n > 1. */
export function activityOrderStart(step: ActivityOrderStep | null | undefined, salt: number | string): number[] {
  const n = step && Array.isArray(step.items) ? step.items.length : 0;
  return activityShuffledIndices(n, salt, true);
}

/** Orden inicial de la columna derecha (índices originales) para un reto de parejas. */
export function activityPairsRightOrder(step: ActivityPairsStep | null | undefined, salt: number | string): number[] {
  const n = step && Array.isArray(step.pairs) ? step.pairs.length : 0;
  return activityShuffledIndices(n, salt, false);
}

/* ------------------------------------------------------------------ */
/* Puntaje y firma                                                     */
/* ------------------------------------------------------------------ */

export interface ActivityScore {
  correct: number;
  total: number;
  /** Porcentaje entero 0..100 (0 si total = 0). */
  percent: number;
}

/** Cuenta aciertos sobre una lista de resultados (true = reto acertado). */
export function activityScore(results: readonly boolean[] | null | undefined): ActivityScore {
  const list = Array.isArray(results) ? results : [];
  const total = list.length;
  let correct = 0;
  for (const r of list) if (r === true) correct++;
  return { correct, total, percent: total > 0 ? Math.round((correct / total) * 100) : 0 };
}

/**
 * Firma estable y barata de una actividad (hash FNV-1a del JSON limpio +
 * nº de pasos + longitud): sirve como `key` de React para reiniciar el
 * reproductor al cambiar de actividad/nodo sin comparar objetos enormes.
 */
export function activitySignature(activity: SmartArtActivity | null | undefined): string {
  const clean = activity ? cleanSmartArtActivity(activity) : undefined;
  const json = JSON.stringify(clean ?? null);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < json.length; i++) {
    h ^= json.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const steps = clean ? clean.steps.length : 0;
  return `${steps}:${(h >>> 0).toString(36)}:${json.length.toString(36)}`;
}
