/**
 * Tropikal Enramada — ANÁLISIS IA DEL MAPA (capa a nivel documento).
 *
 * Módulo PURO y determinista (sin DOM, sin store). Define el bloque `analysis`
 * que viaja en el `.enramada` y en `EnramadaMap`:
 *   - `pins`: comentarios/preguntas/riesgos/insights anclados a un nodo,
 *   - `bridges`: puentes sugeridos (relaciones propuestas) entre dos nodos,
 *   - `weights`: pesos propuestos por nodo (entero 1..5),
 *   - `conclusions`: conclusiones breves,
 *   - `perspectives`: lentes alternativas del mapa,
 *   - `report`: portada del informe técnico (autor/fecha/nota) + **informe con
 *     juicio** (enfoque, tesis, hallazgos priorizados, implicaciones, riesgos,
 *     recomendaciones, preguntas abiertas y confianza).
 *
 * De `model.ts` sólo importa TIPOS (`EnramadaDoc`): así `model.ts` puede
 * importar este módulo en runtime sin ciclos. La limpieza de rótulos reutiliza
 * `cleanEnramadaLinkText` de `linkText.ts` (que a su vez sólo importa tipos).
 */
import { cleanEnramadaLinkText } from "./linkText";
import type { EnramadaDoc } from "./model";

export const ENRAMADA_ANALYSIS_MAX_PINS = 40;
export const ENRAMADA_ANALYSIS_MAX_BRIDGES = 24;
export const ENRAMADA_ANALYSIS_MAX_WEIGHTS = 24;
export const ENRAMADA_ANALYSIS_MAX_CONCLUSIONS = 8;
export const ENRAMADA_ANALYSIS_MAX_PERSPECTIVES = 8;
export const ENRAMADA_ANALYSIS_MAX_PIN_TEXT = 240;
export const ENRAMADA_ANALYSIS_MAX_BRIDGE_WHY = 200;
export const ENRAMADA_ANALYSIS_MAX_WEIGHT_WHY = 160;
export const ENRAMADA_ANALYSIS_MAX_CONCLUSION = 240;
export const ENRAMADA_ANALYSIS_MAX_SUMMARY = 600;
export const ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_TITLE = 40;
export const ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_IDEA = 200;
export const ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_NODES = 24;
export const ENRAMADA_ANALYSIS_VISIBLE_BRIDGES = 12;
/** Topes de los metadatos editables del informe técnico (`analysis.report`). */
export const ENRAMADA_ANALYSIS_MAX_REPORT_AUTHOR = 80;
export const ENRAMADA_ANALYSIS_MAX_REPORT_DATE = 24;
export const ENRAMADA_ANALYSIS_MAX_REPORT_NOTE = 240;
/** Topes del informe con juicio (narrativa editorial dentro de `analysis.report`). */
export const ENRAMADA_ANALYSIS_MAX_REPORT_THESIS = 320;
export const ENRAMADA_ANALYSIS_MAX_REPORT_FINDINGS = 5;
export const ENRAMADA_ANALYSIS_MAX_REPORT_FINDING_TITLE = 90;
export const ENRAMADA_ANALYSIS_MAX_REPORT_FINDING_TEXT = 420;
export const ENRAMADA_ANALYSIS_MAX_REPORT_FINDING_NODES = 8;
export const ENRAMADA_ANALYSIS_MAX_REPORT_IMPLICATIONS = 4;
export const ENRAMADA_ANALYSIS_MAX_REPORT_RISKS = 4;
export const ENRAMADA_ANALYSIS_MAX_REPORT_RECOMMENDATIONS = 5;
export const ENRAMADA_ANALYSIS_MAX_REPORT_QUESTIONS = 5;
/** Longitud máxima de cada ítem de las listas de cierre (implicaciones, riesgos,
 *  recomendaciones y preguntas abiertas): reusa el tope de la nota (240). */
export const ENRAMADA_ANALYSIS_MAX_REPORT_ITEM = 240;

/** Tope interno de longitud de id de los elementos de análisis. */
const MAX_ANALYSIS_ID = 80;
/** Tope de relaciones del payload del prompt (espejo de ENRAMADA_MAX_RELATIONSHIPS = 120). */
const MAX_PAYLOAD_RELATIONSHIPS = 120;
/** Tope de nota en el payload del prompt. */
const MAX_PAYLOAD_NOTE = 240;

export type EnramadaAnalysisPinKind = "comment" | "question" | "risk" | "insight";

export interface EnramadaAnalysisPin {
  id: string;
  nodeId: string;
  kind: EnramadaAnalysisPinKind;
  text: string;
  /** Destacado por el usuario para el informe breve (sólo se guarda `true`). */
  starred?: boolean;
}

export interface EnramadaAnalysisBridge {
  id: string;
  from: string;
  to: string;
  label: string;
  why?: string;
  strength?: number;
  /** Destacado por el usuario para el informe breve (sólo se guarda `true`). */
  starred?: boolean;
}

/** Peso propuesto de un nodo: entero 1..5. */
export interface EnramadaAnalysisWeight {
  id: string;
  nodeId: string;
  weight: number;
  why?: string;
  /** Destacado por el usuario para el informe breve (sólo se guarda `true`). */
  starred?: boolean;
}

export interface EnramadaAnalysisPerspective {
  id: string;
  title: string;
  idea: string;
  nodes: string[];
  /** Destacado por el usuario para el informe breve (sólo se guarda `true`). */
  starred?: boolean;
}

/** Enfoques (skills) del informe con juicio: orientan el tono y el foco del
 *  juicio editorial que devuelve la IA en `analysis.report`. */
export type EnramadaAnalysisApproach = "general" | "strategic" | "risks" | "learning" | "product";

export interface EnramadaAnalysisApproachDef {
  id: EnramadaAnalysisApproach;
  label: { es: string; en: string; pt: string; fr: string; de: string };
  /** Pista breve (ES/EN/PT/FR/DE) para el prompt/UI sobre qué juicio se espera. */
  hint: { es: string; en: string; pt: string; fr: string; de: string };
}

/** Catálogo de enfoques en orden canónico: general, strategic, risks, learning, product. */
export const ENRAMADA_ANALYSIS_APPROACHES: readonly EnramadaAnalysisApproachDef[] = [
  {
    id: "general",
    label: { es: "General", en: "General", pt: "Geral", fr: "Général", de: "Allgemein" },
    hint: {
      es: "Lectura equilibrada del mapa: qué dice el conjunto, qué lo sostiene y qué conviene retener.",
      en: "Balanced reading of the map: what the whole says, what holds it together and what to retain.",
      pt: "Leitura equilibrada do mapa: o que o conjunto diz, o que o sustenta e o que convém reter.",
      fr: "Lecture équilibrée de la carte : ce que dit l'ensemble, ce qui le soutient et ce qu'il faut retenir.",
      de: "Ausgewogene Lesart der Karte: Was das Ganze aussagt, was es zusammenhält und was man behalten sollte.",
    },
  },
  {
    id: "strategic",
    label: { es: "Estratégico", en: "Strategic", pt: "Estratégico", fr: "Stratégique", de: "Strategisch" },
    hint: {
      es: "Objetivo, ventaja, decisiones y rumbo: hacia dónde lleva el mapa y qué conviene decidir.",
      en: "Goal, advantage, decisions and direction: where the map leads and what needs deciding.",
      pt: "Objetivo, vantagem, decisões e rumo: para onde o mapa leva e o que convém decidir.",
      fr: "Objectif, avantage, décisions et cap : où mène la carte et ce qu'il faut décider.",
      de: "Ziel, Vorteile, Entscheidungen und Richtung: Wohin die Karte führt und was entschieden werden muss.",
    },
  },
  {
    id: "risks",
    label: { es: "Riesgos", en: "Risks", pt: "Riscos", fr: "Risques", de: "Risiken" },
    hint: {
      es: "Riesgos, impacto, señales tempranas y mitigación: qué puede fallar y cómo contenerlo.",
      en: "Risks, impact, early signals and mitigation: what may fail and how to contain it.",
      pt: "Riscos, impacto, sinais precoces e mitigação: o que pode falhar e como contê-lo.",
      fr: "Risques, impact, signaux précoces et atténuation : ce qui peut échouer et comment le contenir.",
      de: "Risiken, Auswirkungen, Frühwarnsignale und Gegenmaßnahmen: Was scheitern kann und wie man es eindämmt.",
    },
  },
  {
    id: "learning",
    label: { es: "Aprendizaje y docencia", en: "Learning & teaching", pt: "Aprendizagem e docência", fr: "Apprentissage et enseignement", de: "Lernen und Lehren" },
    hint: {
      es: "Comprensión, errores frecuentes y repaso: qué entender primero y qué conviene practicar.",
      en: "Understanding, common mistakes and review: what to grasp first and what to practise.",
      pt: "Compreensão, erros frequentes e revisão: o que entender primeiro e o que convém praticar.",
      fr: "Compréhension, erreurs fréquentes et révision : ce qu'il faut comprendre d'abord et ce qu'il convient de pratiquer.",
      de: "Verständnis, häufige Fehler und Wiederholung: Was man zuerst verstehen und was man üben sollte.",
    },
  },
  {
    id: "product",
    label: { es: "Producto y comercial", en: "Product & commercial", pt: "Produto e comercial", fr: "Produit et commercial", de: "Produkt und Vertrieb" },
    hint: {
      es: "Valor, cliente, propuesta, precio/objeciones y siguiente acción comercial.",
      en: "Value, customer, proposition, pricing/objections and the next commercial action.",
      pt: "Valor, cliente, proposta, preço/objeções e próxima ação comercial.",
      fr: "Valeur, client, proposition, prix/objections et prochaine action commerciale.",
      de: "Wert, Kunde, Angebot, Preis/Einwände und nächste Vertriebsaktion.",
    },
  },
];

/** Confianza (global o por hallazgo) del juicio editorial. */
export type EnramadaAnalysisConfidence = "high" | "medium" | "low";

/** Hallazgo priorizado del informe con juicio (`analysis.report.findings[]`). */
export interface EnramadaAnalysisFinding {
  /** Id único dentro del informe (`finding-1`, `finding-2`… si falta o repite). */
  id: string;
  /** Titular del hallazgo (≤ 90, obligatorio). */
  title: string;
  /** Desarrollo del hallazgo (≤ 420, obligatorio). */
  text: string;
  /** Ids de nodos citados (≤ 8; filtrados a nodos existentes al limpiar con ids). */
  nodeIds?: string[];
  /** Importancia entero 1..5. */
  importance?: number;
  /** Confianza del hallazgo. */
  confidence?: EnramadaAnalysisConfidence;
}

/** `analysis.report`: portada del informe (autor/fecha/nota) + informe con
 *  juicio (narrativa editorial). Retrocompatible: todos los campos de narrativa
 *  son opcionales y se omiten si quedan vacíos. */
export interface EnramadaAnalysisReportMeta {
  /** Autor visible en la portada (≤ 80). */
  author?: string;
  /** Fecha ISO `YYYY-MM-DD` u otra cadena breve (≤ 24); ausente = hoy local. */
  date?: string;
  /** Nota breve de portada (≤ 240). */
  note?: string;
  /** Enfoque editorial (whitelist; ausente = «general» en el modelo). */
  approach?: EnramadaAnalysisApproach;
  /** Tesis del informe (≤ 320). */
  thesis?: string;
  /** Hallazgos priorizados (≤ 5). */
  findings?: EnramadaAnalysisFinding[];
  /** Implicaciones (≤ 4, cada ≤ 240). */
  implications?: string[];
  /** Riesgos (≤ 4, cada ≤ 240). */
  risks?: string[];
  /** Recomendaciones (≤ 5, cada ≤ 240). */
  recommendations?: string[];
  /** Preguntas abiertas (≤ 5, cada ≤ 240). */
  questions?: string[];
  /** Confianza global del juicio. */
  confidence?: EnramadaAnalysisConfidence;
}

export interface EnramadaAnalysis {
  summary?: string;
  /** <= 8 */
  conclusions: string[];
  pins: EnramadaAnalysisPin[];
  bridges: EnramadaAnalysisBridge[];
  weights: EnramadaAnalysisWeight[];
  perspectives: EnramadaAnalysisPerspective[];
  /** Portada + narrativa con juicio del informe técnico. Los metadatos de
   *  portada (author/date/note) por sí solos NO validan el análisis; la
   *  narrativa (tesis, hallazgos, listas de cierre o confianza) SÍ cuenta como
   *  contenido válido (approach solo tampoco valida). */
  report?: EnramadaAnalysisReportMeta;
}

/* ------------------------------------------------------------------ */
/* Helpers locales (tolerantes, deterministas)                         */
/* ------------------------------------------------------------------ */

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Texto plano: controles/invisibles fuera, espacios colapsados, recorte y tope. */
function cleanAnalysisText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  const s = raw
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > max ? s.slice(0, max).trim() : s;
}

/** Enfoque del catálogo (tolera espacios y mayúsculas); fuera de whitelist → `undefined`. */
export function cleanEnramadaAnalysisApproach(raw: unknown): EnramadaAnalysisApproach | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  return ENRAMADA_ANALYSIS_APPROACHES.some((a) => a.id === s)
    ? (s as EnramadaAnalysisApproach)
    : undefined;
}

/** Definición del catálogo para un enfoque crudo; inválido → `undefined`. */
export function analysisApproachDef(raw: unknown): EnramadaAnalysisApproachDef | undefined {
  const id = cleanEnramadaAnalysisApproach(raw);
  if (!id) return undefined;
  return ENRAMADA_ANALYSIS_APPROACHES.find((a) => a.id === id);
}

const ANALYSIS_CONFIDENCES: readonly EnramadaAnalysisConfidence[] = ["high", "medium", "low"];

/** Confianza del juicio (tolera espacios y mayúsculas); fuera de whitelist → `undefined`. */
export function cleanEnramadaAnalysisConfidence(raw: unknown): EnramadaAnalysisConfidence | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  return (ANALYSIS_CONFIDENCES as readonly string[]).includes(s)
    ? (s as EnramadaAnalysisConfidence)
    : undefined;
}

/** Lista de textos planos con tope de elementos y de longitud (ítems vacíos fuera). */
function cleanAnalysisTextList(raw: unknown, maxItems: number, maxLen: number): string[] {
  const out: string[] = [];
  if (!Array.isArray(raw)) return out;
  for (const item of raw) {
    if (out.length >= maxItems) break;
    const text = cleanAnalysisText(item, maxLen);
    if (text) out.push(text);
  }
  return out;
}

/**
 * Limpia `nodeIds` de un hallazgo: strings no vacíos deduplicados, tope 8.
 * Con `ids` reales (cleanEnramadaAnalysis / modelo) filtra a nodos existentes;
 * sin ellos (store: editar autor/fecha/nota) conserva los strings válidos para
 * no borrar la narrativa.
 */
function cleanReportFindingNodeIds(raw: unknown, ids: Set<string> | null): string[] {
  const out: string[] = [];
  if (!Array.isArray(raw)) return out;
  const seen = new Set<string>();
  for (const n of raw) {
    if (out.length >= ENRAMADA_ANALYSIS_MAX_REPORT_FINDING_NODES) break;
    const nid = typeof n === "string" ? n.trim() : "";
    if (!nid || seen.has(nid)) continue;
    if (ids && !ids.has(nid)) continue;
    seen.add(nid);
    out.push(nid);
  }
  return out;
}

/** Hallazgos del informe con juicio: máx 5; `title` (≤90) y `text` (≤420)
 *  obligatorios (si falta uno se descarta el hallazgo); `id` único
 *  (`finding-1`, `finding-2`… si falta o repite); `nodeIds` filtrados; `importance`
 *  entero 1..5; `confidence` whitelist. */
function cleanReportFindings(raw: unknown, ids: Set<string> | null): EnramadaAnalysisFinding[] {
  const out: EnramadaAnalysisFinding[] = [];
  if (!Array.isArray(raw)) return out;
  const used = new Set<string>();
  for (const item of raw) {
    if (out.length >= ENRAMADA_ANALYSIS_MAX_REPORT_FINDINGS) break;
    if (!isRec(item)) continue;
    const title = cleanAnalysisText(item.title, ENRAMADA_ANALYSIS_MAX_REPORT_FINDING_TITLE);
    const text = cleanAnalysisText(item.text, ENRAMADA_ANALYSIS_MAX_REPORT_FINDING_TEXT);
    if (!title || !text) continue;
    let id = typeof item.id === "string" ? item.id.trim().slice(0, MAX_ANALYSIS_ID) : "";
    if (!id || used.has(id)) {
      let n = 1;
      while (used.has(`finding-${n}`)) n++;
      id = `finding-${n}`;
    }
    used.add(id);
    const nodeIds = cleanReportFindingNodeIds(item.nodeIds, ids);
    const importance = cleanEnramadaWeightValue(item.importance);
    const confidence = cleanEnramadaAnalysisConfidence(item.confidence);
    out.push({
      id,
      title,
      text,
      ...(nodeIds.length > 0 ? { nodeIds } : {}),
      ...(importance !== undefined ? { importance } : {}),
      ...(confidence ? { confidence } : {}),
    });
  }
  return out;
}

/**
 * Limpia `analysis.report` completo: metadatos de portada (`author` ≤ 80,
 * `date` ≤ 24, `note` ≤ 240) + narrativa con juicio (`approach` whitelist,
 * `thesis` ≤ 320, `findings` ≤ 5, listas con topes, `confidence` whitelist).
 * Canonical: omite vacíos/ausentes; devuelve `undefined` si no queda ningún
 * campo con contenido.
 *
 * `nodeIds` (2.º parámetro OPCIONAL): si se pasa, `finding.nodeIds` se filtra a
 * esos nodos (lo usa `cleanEnramadaAnalysis` con los ids reales del mapa y el
 * modelo del informe); si se omite (store `setAnalysisReportMeta`, que edita
 * autor/fecha/nota con un solo argumento), se conservan los strings no vacíos
 * deduplicados para no borrar la narrativa.
 */
export function cleanEnramadaAnalysisReportMeta(
  raw: unknown,
  nodeIds?: Iterable<string>,
): EnramadaAnalysisReportMeta | undefined {
  if (!isRec(raw)) return undefined;
  const author = cleanAnalysisText(raw.author, ENRAMADA_ANALYSIS_MAX_REPORT_AUTHOR);
  const date = cleanAnalysisText(raw.date, ENRAMADA_ANALYSIS_MAX_REPORT_DATE);
  const note = cleanAnalysisText(raw.note, ENRAMADA_ANALYSIS_MAX_REPORT_NOTE);
  const approach = cleanEnramadaAnalysisApproach(raw.approach);
  const thesis = cleanAnalysisText(raw.thesis, ENRAMADA_ANALYSIS_MAX_REPORT_THESIS);
  const ids = nodeIds !== undefined && nodeIds !== null ? setOfIds(nodeIds) : null;
  const findings = cleanReportFindings(raw.findings, ids);
  const implications = cleanAnalysisTextList(
    raw.implications,
    ENRAMADA_ANALYSIS_MAX_REPORT_IMPLICATIONS,
    ENRAMADA_ANALYSIS_MAX_REPORT_ITEM,
  );
  const risks = cleanAnalysisTextList(
    raw.risks,
    ENRAMADA_ANALYSIS_MAX_REPORT_RISKS,
    ENRAMADA_ANALYSIS_MAX_REPORT_ITEM,
  );
  const recommendations = cleanAnalysisTextList(
    raw.recommendations,
    ENRAMADA_ANALYSIS_MAX_REPORT_RECOMMENDATIONS,
    ENRAMADA_ANALYSIS_MAX_REPORT_ITEM,
  );
  const questions = cleanAnalysisTextList(
    raw.questions,
    ENRAMADA_ANALYSIS_MAX_REPORT_QUESTIONS,
    ENRAMADA_ANALYSIS_MAX_REPORT_ITEM,
  );
  const confidence = cleanEnramadaAnalysisConfidence(raw.confidence);
  if (
    !author &&
    !date &&
    !note &&
    !approach &&
    !thesis &&
    findings.length === 0 &&
    implications.length === 0 &&
    risks.length === 0 &&
    recommendations.length === 0 &&
    questions.length === 0 &&
    !confidence
  ) {
    return undefined;
  }
  return {
    ...(author ? { author } : {}),
    ...(date ? { date } : {}),
    ...(note ? { note } : {}),
    ...(approach ? { approach } : {}),
    ...(thesis ? { thesis } : {}),
    ...(findings.length > 0 ? { findings } : {}),
    ...(implications.length > 0 ? { implications } : {}),
    ...(risks.length > 0 ? { risks } : {}),
    ...(recommendations.length > 0 ? { recommendations } : {}),
    ...(questions.length > 0 ? { questions } : {}),
    ...(confidence ? { confidence } : {}),
  };
}

/** Alias de `cleanEnramadaAnalysisReportMeta` (informe completo: portada + juicio). */
export const cleanEnramadaAnalysisReport = cleanEnramadaAnalysisReportMeta;

/**
 * `true` si el report tiene narrativa editorial: tesis, hallazgos o alguna
 * lista de cierre (implicaciones/riesgos/recomendaciones/preguntas). `approach`,
 * `confidence` o los metadatos de portada por sí solos NO cuentan (el modelo
 * del informe no construye narrativa con ellos). Usado por `analysisReport.ts`.
 */
export function hasEnramadaAnalysisReportNarrative(
  report: EnramadaAnalysisReportMeta | null | undefined,
): boolean {
  if (!report) return false;
  return (
    (typeof report.thesis === "string" && report.thesis.length > 0) ||
    (Array.isArray(report.findings) && report.findings.length > 0) ||
    (Array.isArray(report.implications) && report.implications.length > 0) ||
    (Array.isArray(report.risks) && report.risks.length > 0) ||
    (Array.isArray(report.recommendations) && report.recommendations.length > 0) ||
    (Array.isArray(report.questions) && report.questions.length > 0)
  );
}

/** `true` si el report cuenta como contenido válido de un `analysis`: narrativa
 *  editorial o confianza global (approach y portada solos NO). */
function reportCountsAsAnalysisContent(report: EnramadaAnalysisReportMeta | undefined): boolean {
  return hasEnramadaAnalysisReportNarrative(report) || report?.confidence !== undefined;
}

/** Fuerza opcional (0.1..1, 2 decimales); no numérica/no finita → `undefined`. */
export function cleanEnramadaStrengthValue(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  const clamped = Math.min(1, Math.max(0.1, raw));
  return Math.round(clamped * 100) / 100;
}

/** Peso entero 1..5 (redondea si es finito); no numérico/no finito → `undefined`. */
export function cleanEnramadaWeightValue(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  return Math.min(5, Math.max(1, Math.round(raw)));
}

const ANALYSIS_PIN_KINDS: readonly EnramadaAnalysisPinKind[] = [
  "comment",
  "question",
  "risk",
  "insight",
];

function cleanPinKind(raw: unknown): EnramadaAnalysisPinKind {
  if (typeof raw !== "string") return "comment";
  const s = raw.trim().toLowerCase();
  return (ANALYSIS_PIN_KINDS as readonly string[]).includes(s)
    ? (s as EnramadaAnalysisPinKind)
    : "comment";
}

function setOfIds(nodeIds: Iterable<string>): Set<string> {
  const ids = new Set<string>();
  if (!nodeIds) return ids;
  for (const id of nodeIds) {
    if (typeof id !== "string" || !id.trim()) continue;
    ids.add(id);
    ids.add(id.trim());
  }
  return ids;
}

/** Acepta `nodeId` o el alias `node` (si falta el primero). */
function pickAnalysisNodeId(item: Record<string, unknown>): string {
  const primary = typeof item.nodeId === "string" ? item.nodeId.trim() : "";
  if (primary) return primary;
  return typeof item.node === "string" ? item.node.trim() : "";
}

/** Id único dentro de `used`: generado (`pin-1`…) si falta o sufijado si repite. */
function uniqueAnalysisId(
  raw: unknown,
  used: Set<string>,
  prefix: string,
  counters: Record<string, number>,
): string {
  const base = typeof raw === "string" ? raw.trim().slice(0, MAX_ANALYSIS_ID) : "";
  let id: string;
  if (!base) {
    let n = counters[prefix] ?? 1;
    while (used.has(`${prefix}-${n}`)) n++;
    id = `${prefix}-${n}`;
    counters[prefix] = n + 1;
  } else if (!used.has(base)) {
    id = base;
  } else {
    const stem = base.slice(0, Math.max(1, MAX_ANALYSIS_ID - 4));
    let k = 2;
    while (used.has(`${stem}-${k}`.slice(0, MAX_ANALYSIS_ID))) k++;
    id = `${stem}-${k}`.slice(0, MAX_ANALYSIS_ID);
  }
  used.add(id);
  return id;
}

/* ------------------------------------------------------------------ */
/* Limpieza tolerante                                                  */
/* ------------------------------------------------------------------ */

/**
 * Limpia un bloque de análisis crudo contra los ids de nodo existentes.
 * Tolerante a cualquier basura (no lanza); arrays siempre presentes en el
 * resultado. Devuelve `undefined` si no queda nada válido.
 */
export function cleanEnramadaAnalysis(
  raw: unknown,
  nodeIds: Iterable<string>,
): EnramadaAnalysis | undefined {
  if (!isRec(raw)) return undefined;
  const ids = setOfIds(nodeIds);
  const used = new Set<string>();
  const counters: Record<string, number> = {};
  const summary = cleanAnalysisText(raw.summary, ENRAMADA_ANALYSIS_MAX_SUMMARY) || undefined;

  const conclusions: string[] = [];
  if (Array.isArray(raw.conclusions)) {
    for (const item of raw.conclusions) {
      if (conclusions.length >= ENRAMADA_ANALYSIS_MAX_CONCLUSIONS) break;
      const text = cleanAnalysisText(item, ENRAMADA_ANALYSIS_MAX_CONCLUSION);
      if (text) conclusions.push(text);
    }
  }

  const pins: EnramadaAnalysisPin[] = [];
  if (Array.isArray(raw.pins)) {
    for (const item of raw.pins) {
      if (pins.length >= ENRAMADA_ANALYSIS_MAX_PINS) break;
      if (!isRec(item)) continue;
      const nodeId = pickAnalysisNodeId(item);
      if (!nodeId || !ids.has(nodeId)) continue;
      const text = cleanAnalysisText(item.text, ENRAMADA_ANALYSIS_MAX_PIN_TEXT);
      if (!text) continue;
      const id = uniqueAnalysisId(item.id, used, "pin", counters);
      pins.push({
        id,
        nodeId,
        kind: cleanPinKind(item.kind),
        text,
        ...(item.starred === true ? { starred: true } : {}),
      });
    }
  }

  const bridges: EnramadaAnalysisBridge[] = [];
  if (Array.isArray(raw.bridges)) {
    const pairs = new Set<string>();
    for (const item of raw.bridges) {
      if (bridges.length >= ENRAMADA_ANALYSIS_MAX_BRIDGES) break;
      if (!isRec(item)) continue;
      const from = typeof item.from === "string" ? item.from.trim() : "";
      const to = typeof item.to === "string" ? item.to.trim() : "";
      if (!from || !to || from === to || !ids.has(from) || !ids.has(to)) continue;
      const pairKey = from < to ? `${from}|${to}` : `${to}|${from}`;
      if (pairs.has(pairKey)) continue;
      pairs.add(pairKey);
      const label = cleanEnramadaLinkText(item.label) ?? "conexión";
      const why = cleanAnalysisText(item.why, ENRAMADA_ANALYSIS_MAX_BRIDGE_WHY);
      const strength = cleanEnramadaStrengthValue(item.strength);
      const id = uniqueAnalysisId(item.id, used, "bridge", counters);
      bridges.push({
        id,
        from,
        to,
        label,
        ...(why ? { why } : {}),
        ...(strength !== undefined ? { strength } : {}),
        ...(item.starred === true ? { starred: true } : {}),
      });
    }
  }

  const weights: EnramadaAnalysisWeight[] = [];
  if (Array.isArray(raw.weights)) {
    const seenNodes = new Set<string>();
    for (const item of raw.weights) {
      if (weights.length >= ENRAMADA_ANALYSIS_MAX_WEIGHTS) break;
      if (!isRec(item)) continue;
      const nodeId = pickAnalysisNodeId(item);
      if (!nodeId || !ids.has(nodeId) || seenNodes.has(nodeId)) continue;
      const weight = cleanEnramadaWeightValue(item.weight);
      if (weight === undefined) continue;
      seenNodes.add(nodeId);
      const why = cleanAnalysisText(item.why, ENRAMADA_ANALYSIS_MAX_WEIGHT_WHY);
      const id = uniqueAnalysisId(item.id, used, "weight", counters);
      weights.push({
        id,
        nodeId,
        weight,
        ...(why ? { why } : {}),
        ...(item.starred === true ? { starred: true } : {}),
      });
    }
  }

  const perspectives: EnramadaAnalysisPerspective[] = [];
  if (Array.isArray(raw.perspectives)) {
    for (const item of raw.perspectives) {
      if (perspectives.length >= ENRAMADA_ANALYSIS_MAX_PERSPECTIVES) break;
      if (!isRec(item)) continue;
      const title = cleanAnalysisText(item.title, ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_TITLE);
      const idea = cleanAnalysisText(item.idea, ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_IDEA);
      if (!title || !idea) continue;
      const nodes: string[] = [];
      const seen = new Set<string>();
      if (Array.isArray(item.nodes)) {
        for (const n of item.nodes) {
          if (nodes.length >= ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_NODES) break;
          const nid = typeof n === "string" ? n.trim() : "";
          if (!nid || seen.has(nid) || !ids.has(nid)) continue;
          seen.add(nid);
          nodes.push(nid);
        }
      }
      if (nodes.length === 0) continue;
      const id = uniqueAnalysisId(item.id, used, "persp", counters);
      perspectives.push({
        id,
        title,
        idea,
        nodes,
        ...(item.starred === true ? { starred: true } : {}),
      });
    }
  }

  /* `report` se limpia con los ids reales: la narrativa (tesis/hallazgos/
   * listas/confianza) cuenta como contenido válido; la portada sola NO. */
  const report = cleanEnramadaAnalysisReportMeta(raw.report, ids);

  if (
    !summary &&
    conclusions.length === 0 &&
    pins.length === 0 &&
    bridges.length === 0 &&
    weights.length === 0 &&
    perspectives.length === 0 &&
    !reportCountsAsAnalysisContent(report)
  ) {
    return undefined;
  }
  return {
    ...(summary ? { summary } : {}),
    conclusions,
    pins,
    bridges,
    weights,
    perspectives,
    ...(report ? { report } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Comparación normalizada                                             */
/* ------------------------------------------------------------------ */

/** Ids de nodo referenciados por el propio bloque (para normalizarlo sin doc). */
function referencedAnalysisNodeIds(raw: unknown): Set<string> {
  const ids = new Set<string>();
  if (!isRec(raw)) return ids;
  const add = (v: unknown) => {
    if (typeof v === "string" && v.trim()) ids.add(v.trim());
  };
  if (Array.isArray(raw.pins)) {
    for (const p of raw.pins) if (isRec(p)) add(pickAnalysisNodeId(p));
  }
  if (Array.isArray(raw.bridges)) {
    for (const b of raw.bridges) {
      if (!isRec(b)) continue;
      add(b.from);
      add(b.to);
    }
  }
  if (Array.isArray(raw.weights)) {
    for (const w of raw.weights) if (isRec(w)) add(pickAnalysisNodeId(w));
  }
  if (Array.isArray(raw.perspectives)) {
    for (const p of raw.perspectives) {
      if (!isRec(p) || !Array.isArray(p.nodes)) continue;
      for (const n of p.nodes) add(n);
    }
  }
  /* Nodos citados por los hallazgos narrados (`report.findings[].nodeIds`). */
  if (isRec(raw.report) && Array.isArray(raw.report.findings)) {
    for (const f of raw.report.findings) {
      if (!isRec(f) || !Array.isArray(f.nodeIds)) continue;
      for (const n of f.nodeIds) add(n);
    }
  }
  return ids;
}

/** Compara dos bloques de análisis por contenido normalizado (undefined y
 *  vacío son equivalentes). Útil para cachés (`docToMap` / `withDocMap`). */
export function sameEnramadaAnalysis(a: unknown, b: unknown): boolean {
  const ca = cleanEnramadaAnalysis(a, referencedAnalysisNodeIds(a));
  const cb = cleanEnramadaAnalysis(b, referencedAnalysisNodeIds(b));
  return JSON.stringify(ca ?? null) === JSON.stringify(cb ?? null);
}

/* ------------------------------------------------------------------ */
/* Poda por nodos existentes                                           */
/* ------------------------------------------------------------------ */

/** Quita pins/pesos/puentes/perspectivas que referencien nodos inexistentes;
 *  una perspectiva sin nodos válidos se cae. En `report`, los `nodeIds` de los
 *  hallazgos se podan contra los ids existentes, pero el hallazgo y la narrativa
 *  se conservan aunque se quede sin nodos. Devuelve `undefined` si vacío. */
export function pruneEnramadaAnalysis(
  a: EnramadaAnalysis | undefined,
  nodeIds: Iterable<string>,
): EnramadaAnalysis | undefined {
  if (!a || !isRec(a)) return undefined;
  const ids = setOfIds(nodeIds);
  const draft = {
    summary: a.summary,
    conclusions: Array.isArray(a.conclusions) ? a.conclusions : [],
    pins: (Array.isArray(a.pins) ? a.pins : []).filter(
      (p) => isRec(p) && typeof p.nodeId === "string" && ids.has(p.nodeId),
    ),
    bridges: (Array.isArray(a.bridges) ? a.bridges : []).filter(
      (b) =>
        isRec(b) &&
        typeof b.from === "string" &&
        typeof b.to === "string" &&
        b.from !== b.to &&
        ids.has(b.from) &&
        ids.has(b.to),
    ),
    weights: (Array.isArray(a.weights) ? a.weights : []).filter(
      (w) => isRec(w) && typeof w.nodeId === "string" && ids.has(w.nodeId),
    ),
    perspectives: (Array.isArray(a.perspectives) ? a.perspectives : []).filter(
      (p) => isRec(p) && Array.isArray(p.nodes) && p.nodes.some((n) => typeof n === "string" && ids.has(n)),
    ),
    ...(a.report !== undefined ? { report: a.report } : {}),
  };
  return cleanEnramadaAnalysis(draft, ids);
}

/* ------------------------------------------------------------------ */
/* Mutaciones puras inmutables                                         */
/* ------------------------------------------------------------------ */

function shrinkAnalysis(a: EnramadaAnalysis): EnramadaAnalysis | undefined {
  if (
    !a.summary &&
    a.conclusions.length === 0 &&
    a.pins.length === 0 &&
    a.bridges.length === 0 &&
    a.weights.length === 0 &&
    a.perspectives.length === 0 &&
    !reportCountsAsAnalysisContent(a.report)
  ) {
    return undefined;
  }
  if (a.summary) return a;
  const { summary: _s, ...rest } = a;
  return rest;
}

/** Quita un pin por id (inmutable; mismo objeto si no existía; vacío → undefined). */
export function removeAnalysisPin(
  a: EnramadaAnalysis | undefined,
  pinId: string,
): EnramadaAnalysis | undefined {
  if (!a || !Array.isArray(a.pins) || typeof pinId !== "string" || !pinId) return a;
  const pins = a.pins.filter((p) => p.id !== pinId);
  if (pins.length === a.pins.length) return a;
  return shrinkAnalysis({ ...a, pins });
}

/** Cambia el texto de un pin (limpia y limita; texto vacío o pin ausente → no-op). */
export function updateAnalysisPinText(
  a: EnramadaAnalysis | undefined,
  pinId: string,
  text: string,
): EnramadaAnalysis | undefined {
  if (!a || !Array.isArray(a.pins) || typeof pinId !== "string" || !pinId) return a;
  const clean = cleanAnalysisText(text, ENRAMADA_ANALYSIS_MAX_PIN_TEXT);
  if (!clean) return a;
  let changed = false;
  const pins = a.pins.map((p) => {
    if (p.id !== pinId || p.text === clean) return p;
    changed = true;
    return { ...p, text: clean };
  });
  if (!changed) return a;
  return { ...a, pins };
}

/** Quita un puente por id (inmutable; mismo objeto si no existía; vacío → undefined). */
export function removeAnalysisBridge(
  a: EnramadaAnalysis | undefined,
  bridgeId: string,
): EnramadaAnalysis | undefined {
  if (!a || !Array.isArray(a.bridges) || typeof bridgeId !== "string" || !bridgeId) return a;
  const bridges = a.bridges.filter((b) => b.id !== bridgeId);
  if (bridges.length === a.bridges.length) return a;
  return shrinkAnalysis({ ...a, bridges });
}

/** Quita un peso por id (inmutable; mismo objeto si no existía; vacío → undefined). */
export function removeAnalysisWeight(
  a: EnramadaAnalysis | undefined,
  weightId: string,
): EnramadaAnalysis | undefined {
  if (!a || !Array.isArray(a.weights) || typeof weightId !== "string" || !weightId) return a;
  const weights = a.weights.filter((w) => w.id !== weightId);
  if (weights.length === a.weights.length) return a;
  return shrinkAnalysis({ ...a, weights });
}

/* ------------------------------------------------------------------ */
/* Parseo del JSON devuelto por la IA                                  */
/* ------------------------------------------------------------------ */

function stripAnalysisJsonFence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith("```")) return trimmed;
  const firstBreak = trimmed.indexOf("\n");
  const inner = firstBreak < 0 ? trimmed.slice(3) : trimmed.slice(firstBreak + 1);
  const body = inner.trimEnd();
  const withoutClose = body.endsWith("```") ? body.slice(0, -3) : body;
  return withoutClose.trim();
}

/** Acepta JSON crudo o en valla ```json …```, y envelope `{ analysis }` o el
 *  objeto directo. Normaliza contra los ids de nodo existentes. */
export function parseEnramadaAnalysisJson(
  text: string,
  nodeIds: Iterable<string>,
): { ok: true; analysis: EnramadaAnalysis } | { ok: false; error: "invalid_json" | "empty" | "invalid_shape" } {
  if (typeof text !== "string") return { ok: false, error: "invalid_json" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripAnalysisJsonFence(text)) as unknown;
  } catch {
    return { ok: false, error: "invalid_json" };
  }
  if (!isRec(parsed)) return { ok: false, error: "invalid_shape" };
  let candidate: unknown = parsed;
  if (Object.prototype.hasOwnProperty.call(parsed, "analysis")) {
    if (!isRec(parsed.analysis)) return { ok: false, error: "invalid_shape" };
    candidate = parsed.analysis;
  }
  const analysis = cleanEnramadaAnalysis(candidate, nodeIds);
  if (!analysis) return { ok: false, error: "empty" };
  return { ok: true, analysis };
}

/* ------------------------------------------------------------------ */
/* Payload compacto para el prompt de análisis                         */
/* ------------------------------------------------------------------ */

export interface AnalysisMapPayload {
  title: string;
  lang?: string;
  nodeCount: number;
  nodes: Array<{
    id: string;
    title: string;
    parentId: string | null;
    note?: string;
    linkText?: string;
    weight?: number;
  }>;
  relationships: Array<{ from: string; to: string; label?: string; strength?: number }>;
}

/** Construye el mapa compacto (títulos, notas ≤ 240, nexos y relaciones con
 *  fuerza) que se envía a la IA para analizar el mapa. */
export function buildAnalysisMapPayload(doc: EnramadaDoc): AnalysisMapPayload {
  const rawNodes = Array.isArray(doc?.nodes) ? doc.nodes : [];
  const validIds = new Set<string>();
  for (const n of rawNodes) {
    if (!isRec(n)) continue;
    const id = typeof n.id === "string" ? n.id.trim() : "";
    if (id) validIds.add(id);
  }
  const nodes: AnalysisMapPayload["nodes"] = [];
  const seen = new Set<string>();
  for (const n of rawNodes) {
    if (!isRec(n)) continue;
    const id = typeof n.id === "string" ? n.id.trim() : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const parentRaw = typeof n.parentId === "string" ? n.parentId.trim() : "";
    const parentId = parentRaw && parentRaw !== id && validIds.has(parentRaw) ? parentRaw : null;
    const title = cleanAnalysisText(n.title, 200);
    const note = cleanAnalysisText(n.note, MAX_PAYLOAD_NOTE);
    const linkText = cleanEnramadaLinkText(n.linkText);
    const weight = cleanEnramadaWeightValue(n.weight);
    nodes.push({
      id,
      title,
      parentId,
      ...(note ? { note } : {}),
      ...(linkText ? { linkText } : {}),
      ...(weight !== undefined ? { weight } : {}),
    });
  }

  const relationships: AnalysisMapPayload["relationships"] = [];
  const rawRels = Array.isArray(doc?.relationships) ? doc.relationships : [];
  for (const r of rawRels) {
    if (relationships.length >= MAX_PAYLOAD_RELATIONSHIPS) break;
    if (!isRec(r)) continue;
    const from = typeof r.from === "string" ? r.from.trim() : "";
    const to = typeof r.to === "string" ? r.to.trim() : "";
    if (!from || !to || from === to || !validIds.has(from) || !validIds.has(to)) continue;
    const label = cleanEnramadaLinkText(r.label);
    const strength = cleanEnramadaStrengthValue(r.strength);
    relationships.push({
      from,
      to,
      ...(label ? { label } : {}),
      ...(strength !== undefined ? { strength } : {}),
    });
  }

  const metaTitle =
    isRec(doc?.meta) && typeof doc.meta.title === "string" ? doc.meta.title.trim() : "";
  const rootTitle = rawNodes[0] && isRec(rawNodes[0]) ? cleanAnalysisText(rawNodes[0].title, 160) : "";
  const title = metaTitle || rootTitle;
  const projLang = doc?.project?.language === "es" || doc?.project?.language === "en" || doc?.project?.language === "pt" || doc?.project?.language === "fr" || doc?.project?.language === "de"
    ? doc.project.language
    : undefined;

  return {
    title,
    ...(projLang ? { lang: projLang } : {}),
    nodeCount: nodes.length,
    nodes,
    relationships,
  };
}
