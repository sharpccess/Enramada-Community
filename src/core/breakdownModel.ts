/**
 * «Desglose rápido» de nodo: mini-lista opcional (2–6 ítems de texto corto con
 * icono semántico) que se muestra como ramitas pegadas al nodo. Contrato puro
 * de datos y saneado; la geometría vive en `breakdown.ts`.
 */
import {
  isBreakdownIcon,
  suggestBreakdownIcon,
  type BreakdownIconId,
} from "./breakdownIcons";

export const ENRAMADA_BREAKDOWN_MAX_ITEMS = 6;
export const ENRAMADA_BREAKDOWN_MAX_TEXT = 36;

export interface EnramadaBreakdownItem {
  /** Etiqueta corta del ítem (p. ej. «TIPO A»), ≤ 36 caracteres. */
  text: string;
  /** Icono semántico del catálogo (si falta, se sugiere por palabra clave). */
  icon: BreakdownIconId;
}

/** Sanea un ítem crudo (`{text, icon}` o texto suelto); basura → null. */
export function cleanEnramadaBreakdownItem(raw: unknown): EnramadaBreakdownItem | null {
  let textRaw: unknown = "";
  let iconRaw: unknown = "";
  if (typeof raw === "string") {
    textRaw = raw;
  } else if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    textRaw = rec.text;
    iconRaw = rec.icon;
  } else {
    return null;
  }
  const text = String(textRaw ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ENRAMADA_BREAKDOWN_MAX_TEXT);
  if (!text) return null;
  const icon: BreakdownIconId = isBreakdownIcon(iconRaw) ? iconRaw : suggestBreakdownIcon(text);
  return { text, icon };
}

/**
 * Sanea la lista de desglose rápido (admite array o `{items}`), máximo 6
 * ítems. Devuelve `undefined` si no queda ninguno válido.
 */
export function cleanEnramadaBreakdown(raw: unknown): EnramadaBreakdownItem[] | undefined {
  let list: unknown[];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === "object" && raw !== null && Array.isArray((raw as { items?: unknown }).items)) {
    list = (raw as { items: unknown[] }).items;
  } else {
    return undefined;
  }
  const out: EnramadaBreakdownItem[] = [];
  for (const it of list) {
    if (out.length >= ENRAMADA_BREAKDOWN_MAX_ITEMS) break;
    const clean = cleanEnramadaBreakdownItem(it);
    if (clean) out.push(clean);
  }
  return out.length > 0 ? out : undefined;
}

/** Igualdad estructural de dos desgloses ya saneados (null/undefined = sin desglose). */
export function sameEnramadaBreakdown(
  a: readonly EnramadaBreakdownItem[] | null | undefined,
  b: readonly EnramadaBreakdownItem[] | null | undefined,
): boolean {
  const ca = cleanEnramadaBreakdown(a) ?? [];
  const cb = cleanEnramadaBreakdown(b) ?? [];
  if (ca.length !== cb.length) return false;
  for (let i = 0; i < ca.length; i++) {
    if (ca[i].text !== cb[i].text || ca[i].icon !== cb[i].icon) return false;
  }
  return true;
}
