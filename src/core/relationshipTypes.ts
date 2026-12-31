/**
 * Tropikal Enramada — TIPOS SEMÁNTICOS DE RELACIÓN (puro, sin dependencias).
 *
 * Catálogo cerrado de 9 tipos semánticos para las relaciones cruzadas
 * («Relacionar» tipo MindManager): cada tipo tiene etiqueta es/en/pt/fr/de y un color
 * semántico legible en temas claros y oscuros. Este módulo no importa
 * `model.ts` (para evitar ciclos): `model.ts` importa de aquí los tipos y los
 * cleaners de los campos opcionales de `EnramadaRelationship`.
 *
 * Todos los tipos usan por defecto trazo discontinuo (`style: "dotted"`) con
 * flecha final (`arrow: "end"`, que es el valor canónico ausente).
 */

import { cxPick, type Lang } from "./i18nLocal";
export type EnramadaRelationshipType =
  | "causa"
  | "depende"
  | "contradice"
  | "ejemplo"
  | "refuerza"
  | "secuencia"
  | "riesgo"
  | "parte"
  | "otro";

/** Flecha de una relación: `"end"` (defecto, no se guarda) | `"both"` | `"none"`. */
export type EnramadaRelationshipArrow = "end" | "both" | "none";

export interface EnramadaRelationshipTypeDef {
  id: EnramadaRelationshipType;
  label: { es: string; en: string; pt: string; fr: string; de: string };
  color: string;
}

/** Catálogo de tipos semánticos (orden fijo; colores legibles en claro/oscuro). */
export const ENRAMADA_RELATIONSHIP_TYPES: readonly EnramadaRelationshipTypeDef[] = Object.freeze([
  { id: "causa", label: { es: "Causa", en: "Cause", pt: "Causa", fr: "Cause", de: "Ursache" }, color: "#f97316" },
  { id: "depende", label: { es: "Depende de", en: "Depends on", pt: "Depende de", fr: "Dépend de", de: "Hängt ab von" }, color: "#eab308" },
  { id: "contradice", label: { es: "Contradice", en: "Contradicts", pt: "Contradiz", fr: "Contredit", de: "Widerspricht" }, color: "#ef4444" },
  { id: "ejemplo", label: { es: "Ejemplo", en: "Example", pt: "Exemplo", fr: "Exemple", de: "Beispiel" }, color: "#22c55e" },
  { id: "refuerza", label: { es: "Refuerza", en: "Reinforces", pt: "Reforça", fr: "Renforce", de: "Verstärkt" }, color: "#06b6d4" },
  { id: "secuencia", label: { es: "Lleva a", en: "Leads to", pt: "Leva a", fr: "Mène à", de: "Führt zu" }, color: "#8b5cf6" },
  { id: "riesgo", label: { es: "Riesgo", en: "Risk", pt: "Risco", fr: "Risque", de: "Risiko" }, color: "#ec4899" },
  { id: "parte", label: { es: "Parte de", en: "Part of", pt: "Faz parte de", fr: "Fait partie de", de: "Teil von" }, color: "#3b82f6" },
  { id: "otro", label: { es: "Relación", en: "Relationship", pt: "Relação", fr: "Relation", de: "Beziehung" }, color: "#a78bfa" },
]);

/** Ids válidos de tipo de relación (orden del catálogo). */
export const ENRAMADA_RELATIONSHIP_TYPE_IDS: readonly EnramadaRelationshipType[] = Object.freeze(
  ENRAMADA_RELATIONSHIP_TYPES.map((t) => t.id),
);

/** Valores por defecto sugeridos al aplicar un tipo semántico (trazo punteado + flecha final). */
export const ENRAMADA_RELATIONSHIP_TYPE_DEFAULTS = Object.freeze({
  style: "dotted",
  arrow: "end",
} as const);

/** Flechas admitidas (orden canónico; `"end"` es el defecto y no se guarda). */
export const ENRAMADA_RELATIONSHIP_ARROWS: readonly EnramadaRelationshipArrow[] = Object.freeze([
  "end",
  "both",
  "none",
]);

/** Límites numéricos de los campos opcionales de una relación. */
export const ENRAMADA_RELATIONSHIP_WIDTH_MIN = 0.5;
export const ENRAMADA_RELATIONSHIP_WIDTH_MAX = 3;
export const ENRAMADA_RELATIONSHIP_BEND_MIN = -900;
export const ENRAMADA_RELATIONSHIP_BEND_MAX = 900;
export const ENRAMADA_RELATIONSHIP_BEND_POS_MIN = 0.05;
export const ENRAMADA_RELATIONSHIP_BEND_POS_MAX = 0.95;
export const ENRAMADA_RELATIONSHIP_LABEL_T_MIN = 0.02;
export const ENRAMADA_RELATIONSHIP_LABEL_T_MAX = 0.98;
export const ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MIN = 1;
export const ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MAX = 6;

const TYPE_IDS = new Set<string>(ENRAMADA_RELATIONSHIP_TYPE_IDS);
const ARROW_IDS = new Set<string>(ENRAMADA_RELATIONSHIP_ARROWS);

/** ¿Es `v` un id exacto de tipo de relación válido? */
export function isEnramadaRelationshipType(v: unknown): v is EnramadaRelationshipType {
  return typeof v === "string" && TYPE_IDS.has(v);
}

/** Limpia un tipo crudo (tolera mayúsculas/espacios); basura → undefined. */
export function cleanEnramadaRelationshipType(raw: unknown): EnramadaRelationshipType | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  return TYPE_IDS.has(s) ? (s as EnramadaRelationshipType) : undefined;
}

/** Definición completa (id, etiquetas ES/EN y color) de un tipo crudo; undefined si no es válido. */
export function relationshipTypeDef(raw: unknown): EnramadaRelationshipTypeDef | undefined {
  const id = cleanEnramadaRelationshipType(raw);
  if (!id) return undefined;
  return ENRAMADA_RELATIONSHIP_TYPES.find((t) => t.id === id);
}

/** Etiqueta del tipo en `lang` (`es` | `en` | `pt` | `fr` | `de`); undefined si no hay tipo válido. */
export function relationshipTypeLabel(
  raw: unknown,
  lang: Lang,
): string | undefined {
  const def = relationshipTypeDef(raw);
  if (!def) return undefined;
  return cxPick<string>(def.label, lang);
}

/** Color semántico del tipo (hex `#rrggbb`); undefined si el tipo no es válido. */
export function relationshipTypeColor(raw: unknown): string | undefined {
  return relationshipTypeDef(raw)?.color;
}

/** Limpia la flecha (`end` | `both` | `none`, tolerante a caja/espacios); resto → undefined. */
export function cleanEnramadaRelationshipArrow(raw: unknown): EnramadaRelationshipArrow | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  return ARROW_IDS.has(s) ? (s as EnramadaRelationshipArrow) : undefined;
}

function roundTo(v: number, digits: number): number {
  const f = 10 ** digits;
  const r = Math.round(v * f) / f;
  return r === 0 ? 0 : r;
}

function clampFinite(raw: unknown, min: number, max: number, digits: number): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  const c = raw < min ? min : raw > max ? max : raw;
  return roundTo(c, digits);
}

/**
 * Ancho relativo de la relación: multiplicador 0.5..3 redondeado a 2 decimales.
 * Ausente o 1 = normal (el modelo omite el 1 al guardar). Basura → undefined.
 */
export function cleanEnramadaRelationshipWidth(raw: unknown): number | undefined {
  return clampFinite(raw, ENRAMADA_RELATIONSHIP_WIDTH_MIN, ENRAMADA_RELATIONSHIP_WIDTH_MAX, 2);
}

/**
 * Combadura manual de la curva en px de mundo: -900..900 redondeado a 1 decimal.
 * `0` es válido (control sobre la cuerda); ausente = curva automática por seed.
 */
export function cleanEnramadaRelationshipBend(raw: unknown): number | undefined {
  return clampFinite(raw, ENRAMADA_RELATIONSHIP_BEND_MIN, ENRAMADA_RELATIONSHIP_BEND_MAX, 1);
}

/**
 * Posición del punto de control a lo largo de la cuerda: 0.05..0.95 redondeado
 * a 2 decimales. Solo tiene sentido (y solo se guarda) si hay `bend`.
 */
export function cleanEnramadaRelationshipBendPos(raw: unknown): number | undefined {
  return clampFinite(raw, ENRAMADA_RELATIONSHIP_BEND_POS_MIN, ENRAMADA_RELATIONSHIP_BEND_POS_MAX, 2);
}

/**
 * Posición de la etiqueta sobre la curva: 0.02..0.98 redondeado a 3 decimales.
 * Ausente = colocación automática en el tramo libre.
 */
export function cleanEnramadaRelationshipLabelT(raw: unknown): number | undefined {
  return clampFinite(raw, ENRAMADA_RELATIONSHIP_LABEL_T_MIN, ENRAMADA_RELATIONSHIP_LABEL_T_MAX, 3);
}

/**
 * Repeticiones de la etiqueta a lo largo de la curva: entero 1..6 (se redondea
 * y se acota). Ausente o 1 = una sola etiqueta (el modelo omite el 1).
 */
export function cleanEnramadaRelationshipLabelRepeat(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  const n = Math.round(raw);
  return n < ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MIN
    ? ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MIN
    : n > ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MAX
      ? ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MAX
      : n;
}
