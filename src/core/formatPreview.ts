/**
 * Preview temporal de formato (galerías FormatPicker, Ficha y menú contextual).
 *
 * Módulo PURO (sin React, sin DOM, sin tienda): valida la propuesta de preview
 * y, si procede, devuelve una COPIA LIGERA del mapa con el cambio aplicado SÓLO
 * para pintar (estilo, nexo, trazado, tema o fondo vivo). El documento, el
 * historial y el estado «sucio» no se tocan nunca: al soltar el preview se
 * vuelve al mapa real.
 *
 *   - theme / backdrop → cambian el mapa entero (no dependen de selección).
 *   - style           → nodo `preview.nodeId` o, si falta, la selección.
 *   - link / route    → igual, pero la raíz no tiene arista entrante (no-op).
 *
 * Si el preview no es válido o no supone cambio visual, se devuelve EL MISMO
 * mapa (misma referencia), para que el renderer no se rehaga en balde.
 */
import { isEnramadaBackdrop, type EnramadaBackdrop } from "./backdrops";
import {
  edgeRouteOf,
  inheritedLink,
  isEnramadaLink,
  isEnramadaRoute,
  isEnramadaStyle,
  isEnramadaTheme,
  nodeById,
  rootOf,
  type EnramadaLink,
  type EnramadaMap,
  type EnramadaNodeStyle,
  type EnramadaRoute,
  type EnramadaThemeName,
} from "./model";

export type FormatPreviewKind = "link" | "route" | "theme" | "backdrop" | "style";

export const FORMAT_PREVIEW_KINDS: readonly FormatPreviewKind[] = ["link", "route", "theme", "backdrop", "style"] as const;

/** Propuesta de preview: qué formato se está mirando y sobre qué nodo (opcional). */
export interface FormatPreview {
  kind: FormatPreviewKind;
  value: string;
  /** Nodo destino del preview de estilo/nexo/trazado; ausente = selección actual. */
  nodeId?: string;
}

function isKind(v: unknown): v is FormatPreviewKind {
  return typeof v === "string" && (FORMAT_PREVIEW_KINDS as readonly string[]).includes(v);
}

function isId(v: unknown): v is string {
  return typeof v === "string" && v.length > 0 && v.length <= 80;
}

/** Valida y normaliza una propuesta de preview; `null` si no es utilizable. */
export function cleanFormatPreview(p: unknown): FormatPreview | null {
  if (!p || typeof p !== "object") return null;
  const raw = p as { kind?: unknown; value?: unknown; nodeId?: unknown };
  if (!isKind(raw.kind) || typeof raw.value !== "string" || raw.value.length === 0 || raw.value.length > 40) return null;
  const kind = raw.kind;
  const value = raw.value;
  let ok = false;
  if (kind === "link") ok = isEnramadaLink(value);
  else if (kind === "route") ok = value === "auto" || isEnramadaRoute(value);
  else if (kind === "theme") ok = isEnramadaTheme(value);
  else if (kind === "backdrop") ok = isEnramadaBackdrop(value);
  else if (kind === "style") ok = isEnramadaStyle(value);
  if (!ok) return null;
  const out: FormatPreview = { kind, value };
  if (isId(raw.nodeId)) out.nodeId = raw.nodeId;
  return out;
}

/** ¿El preview afecta al mapa entero (tema / fondo) y no a un nodo concreto? */
export function isMapWidePreview(p: FormatPreview | null | undefined): boolean {
  const clean = cleanFormatPreview(p);
  return !!clean && (clean.kind === "theme" || clean.kind === "backdrop");
}

/**
 * Copia ligera de `map` con el preview aplicado SÓLO visualmente.
 * Pura e inmutable: no toca `map` ni sus nodos; devuelve la misma referencia si
 * no hay preview válido o si el cambio no altera nada visible.
 */
export function applyFormatPreview(
  map: EnramadaMap,
  preview?: FormatPreview | null,
  selectionId?: string | null,
): EnramadaMap {
  const p = cleanFormatPreview(preview);
  if (!p || !map || !Array.isArray(map.nodes)) return map;

  if (p.kind === "theme") {
    if (p.value === map.theme) return map;
    return { ...map, theme: p.value as EnramadaThemeName };
  }

  if (p.kind === "backdrop") {
    const next = p.value === "none" ? undefined : (p.value as EnramadaBackdrop);
    if ((map.backdrop ?? undefined) === next) return map;
    const copy: EnramadaMap = { ...map };
    if (next) copy.backdrop = next;
    else delete copy.backdrop;
    return copy;
  }

  const id = p.nodeId ?? (typeof selectionId === "string" && selectionId ? selectionId : null);
  const target = id ? nodeById(map, id) : null;
  if (!target) return map;

  if (p.kind === "style") {
    const style = p.value as EnramadaNodeStyle;
    if (target.style === style) return map;
    return {
      ...map,
      nodes: map.nodes.map((n) => (n.id === target.id ? { ...n, style } : n)),
    };
  }

  /* link / route: sólo nodos con arista entrante (la raíz no tiene nexo). */
  if (!target.parentId) return map;
  const root = rootOf(map);
  if (root && root.id === target.id) return map;

  if (p.kind === "link") {
    const link = p.value as EnramadaLink;
    if (inheritedLink(target, map) === link) return map;
    return {
      ...map,
      nodes: map.nodes.map((n) => (n.id === target.id ? { ...n, link } : n)),
    };
  }

  /* route */
  const route = p.value as EnramadaRoute;
  const cur = edgeRouteOf(target) ?? "auto";
  if (cur === route) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== target.id) return n;
      const copy = { ...n };
      if (route === "auto") delete copy.route;
      else copy.route = route;
      return copy;
    }),
  };
}
