/**
 * Tropikal Enramada — OBJETOS FLOTANTES DEL MAPA (independientes de los nodos).
 *
 * Extensión mínima y retrocompatible para colocar rótulos TextArt sobre el
 * lienzo de una escena Enramada, igual que los medios del Hub: se guardan en
 * `map.mapElements` (orden del array = de abajo a arriba), con coordenadas de
 * mundo de la esquina superior izquierda y tamaño en px. Un mapa sin
 * `mapElements` se comporta exactamente igual que antes.
 *
 * Todas las funciones son puras: el store las envuelve en UN changeset (un
 * Deshacer por gesto). Los campos inválidos se sanean y nunca se lanza.
 */
import {
  cleanEnramadaTextArt,
  serializeEnramadaTextArt,
  type EnramadaTextArt,
} from "./textArt";

export const ENRAMADA_MAP_ELEMENT_KINDS = ["textart"] as const;
export type EnramadaMapElementKind = (typeof ENRAMADA_MAP_ELEMENT_KINDS)[number];

export interface EnramadaMapElement {
  id: string;
  kind: EnramadaMapElementKind;
  /** Esquina superior izquierda en coordenadas de mundo. */
  x: number;
  y: number;
  /** Tamaño de la caja en px de mundo. */
  w: number;
  h: number;
  /** Rótulo vectorial editable. */
  textArt: EnramadaTextArt;
}

export const ENRAMADA_MAX_MAP_ELEMENTS = 24;
export const ENRAMADA_MAP_ELEMENT_DEFAULT_W = 560;
export const ENRAMADA_MAP_ELEMENT_DEFAULT_H = 260;
export const ENRAMADA_MAP_ELEMENT_MIN_W = 48;
export const ENRAMADA_MAP_ELEMENT_MIN_H = 48;
export const ENRAMADA_MAP_ELEMENT_MAX_W = 4000;
export const ENRAMADA_MAP_ELEMENT_MAX_H = 4000;
const MAP_EL_WORLD_LIMIT = 20000;

function finiteOr(raw: unknown, fallback: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(raw: number, lo: number, hi: number): number {
  return raw < lo ? lo : raw > hi ? hi : raw;
}

function round1(raw: number): number {
  return Math.round(raw * 10) / 10;
}

function isMapElementKind(raw: unknown): raw is EnramadaMapElementKind {
  return raw === "textart";
}

/** Sanea un objeto crudo; `null` si no es un rótulo válido. */
export function cleanEnramadaMapElement(
  raw: unknown,
  index: number,
  usedIds: Set<string>,
): EnramadaMapElement | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const kind: EnramadaMapElementKind = isMapElementKind(rec.kind) ? rec.kind : "textart";
  const textArt = cleanEnramadaTextArt(rec.textArt ?? rec.art);
  if (!textArt) return null;
  let id = typeof rec.id === "string" ? rec.id.replace(/[\u0000-\u001f\u007f\s]+/g, "").slice(0, 64) : "";
  if (!id) id = `me${index + 1}`;
  if (usedIds.has(id)) {
    const base = id;
    let k = 2;
    while (usedIds.has(`${base}-${k}`)) k++;
    id = `${base}-${k}`;
  }
  usedIds.add(id);
  const x = round1(clamp(finiteOr(rec.x, 0), -MAP_EL_WORLD_LIMIT, MAP_EL_WORLD_LIMIT));
  const y = round1(clamp(finiteOr(rec.y, 0), -MAP_EL_WORLD_LIMIT, MAP_EL_WORLD_LIMIT));
  const w = round1(
    clamp(
      finiteOr(rec.w, ENRAMADA_MAP_ELEMENT_DEFAULT_W),
      ENRAMADA_MAP_ELEMENT_MIN_W,
      ENRAMADA_MAP_ELEMENT_MAX_W,
    ),
  );
  const h = round1(
    clamp(
      finiteOr(rec.h, ENRAMADA_MAP_ELEMENT_DEFAULT_H),
      ENRAMADA_MAP_ELEMENT_MIN_H,
      ENRAMADA_MAP_ELEMENT_MAX_H,
    ),
  );
  return { id, kind, x, y, w, h, textArt };
}

/** Lista saneada, ids únicos y tope razonable (entradas basura se omiten). */
export function cleanEnramadaMapElements(raw: unknown): EnramadaMapElement[] {
  const list = Array.isArray(raw) ? raw : [];
  const used = new Set<string>();
  const out: EnramadaMapElement[] = [];
  for (let i = 0; i < list.length && out.length < ENRAMADA_MAX_MAP_ELEMENTS; i++) {
    const el = cleanEnramadaMapElement(list[i], i, used);
    if (el) out.push(el);
  }
  return out;
}

/** Forma serializable estable (orden de claves fijo, sin undefined). */
export function serializeEnramadaMapElement(el: EnramadaMapElement): Record<string, unknown> {
  return {
    id: el.id,
    kind: el.kind,
    x: el.x,
    y: el.y,
    w: el.w,
    h: el.h,
    textArt: serializeEnramadaTextArt(el.textArt),
  };
}

export function serializeEnramadaMapElements(list: readonly EnramadaMapElement[]): Array<Record<string, unknown>> {
  return list.map((el) => serializeEnramadaMapElement(el));
}

function sameTextArt(a: EnramadaTextArt, b: EnramadaTextArt): boolean {
  return (
    a.presetId === b.presetId &&
    a.text === b.text &&
    a.locale === b.locale &&
    a.fontSize === b.fontSize &&
    a.width === b.width &&
    a.align === b.align &&
    (a.colors.primary ?? "") === (b.colors.primary ?? "") &&
    (a.colors.secondary ?? "") === (b.colors.secondary ?? "")
  );
}

export function sameEnramadaMapElement(a: EnramadaMapElement, b: EnramadaMapElement): boolean {
  return (
    a.id === b.id &&
    a.kind === b.kind &&
    a.x === b.x &&
    a.y === b.y &&
    a.w === b.w &&
    a.h === b.h &&
    sameTextArt(a.textArt, b.textArt)
  );
}

export function sameEnramadaMapElements(
  a: readonly EnramadaMapElement[] | undefined,
  b: readonly EnramadaMapElement[] | undefined,
): boolean {
  const al = a ?? [];
  const bl = b ?? [];
  if (al.length !== bl.length) return false;
  for (let i = 0; i < al.length; i++) if (!sameEnramadaMapElement(al[i], bl[i])) return false;
  return true;
}

/** Caja en coords de mundo (esquina superior izquierda). */
export function mapElementBox(el: EnramadaMapElement): { x: number; y: number; w: number; h: number } {
  return { x: el.x, y: el.y, w: el.w, h: el.h };
}

/** Elemento bajo el punto (mundo): el de más arriba (último del array). */
export function hitMapElement(
  elements: readonly EnramadaMapElement[] | undefined | null,
  x: number,
  y: number,
  pad = 0,
): EnramadaMapElement | null {
  if (!Array.isArray(elements) || elements.length === 0) return null;
  const p = Math.max(0, finiteOr(pad, 0));
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (x >= el.x - p && x <= el.x + el.w + p && y >= el.y - p && y <= el.y + el.h + p) return el;
  }
  return null;
}

type MapWithElements = { mapElements?: EnramadaMapElement[] };

export interface MapTextArtInsert {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  textArt?: EnramadaTextArt | Partial<EnramadaTextArt>;
}

/**
 * Inserta un rótulo TextArt flotante (id nuevo `meN`, tope
 * `ENRAMADA_MAX_MAP_ELEMENTS`). Devuelve `null` si el mapa está lleno o el
 * TextArt no es válido.
 */
export function addMapTextArtElement<T extends MapWithElements>(
  map: T,
  opts: MapTextArtInsert = {},
): { map: T; elementId: string } | null {
  const current = Array.isArray(map.mapElements) ? map.mapElements : [];
  if (current.length >= ENRAMADA_MAX_MAP_ELEMENTS) return null;
  const used = new Set(current.map((el) => el.id));
  const textArt = cleanEnramadaTextArt(opts.textArt);
  if (!textArt) return null;
  const raw: Record<string, unknown> = {
    kind: "textart",
    x: opts.x ?? 0,
    y: opts.y ?? 0,
    w: opts.w ?? ENRAMADA_MAP_ELEMENT_DEFAULT_W,
    h: opts.h ?? ENRAMADA_MAP_ELEMENT_DEFAULT_H,
    textArt,
  };
  let id = "";
  let k = 1;
  while (!id) {
    const cand = `me${k++}`;
    if (!used.has(cand)) id = cand;
  }
  const el = cleanEnramadaMapElement({ ...raw, id }, current.length, new Set(used));
  if (!el) return null;
  return { map: { ...map, mapElements: [...current, el] }, elementId: el.id };
}

export interface MapTextArtPatch {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  textArt?: EnramadaTextArt | Partial<EnramadaTextArt>;
}

/** Actualiza posición/tamaño/TextArt de un objeto; mismo mapa si nada cambia. */
export function updateMapTextArtElement<T extends MapWithElements>(
  map: T,
  id: string,
  patch: MapTextArtPatch,
): T {
  const current = Array.isArray(map.mapElements) ? map.mapElements : [];
  const idx = current.findIndex((el) => el.id === id);
  if (idx < 0) return map;
  const old = current[idx];
  const nextTextArt = patch.textArt !== undefined ? cleanEnramadaTextArt(patch.textArt) : old.textArt;
  if (!nextTextArt) return map;
  const merged: EnramadaMapElement = {
    ...old,
    x:
      patch.x !== undefined
        ? round1(clamp(finiteOr(patch.x, old.x), -MAP_EL_WORLD_LIMIT, MAP_EL_WORLD_LIMIT))
        : old.x,
    y:
      patch.y !== undefined
        ? round1(clamp(finiteOr(patch.y, old.y), -MAP_EL_WORLD_LIMIT, MAP_EL_WORLD_LIMIT))
        : old.y,
    w:
      patch.w !== undefined
        ? round1(clamp(finiteOr(patch.w, old.w), ENRAMADA_MAP_ELEMENT_MIN_W, ENRAMADA_MAP_ELEMENT_MAX_W))
        : old.w,
    h:
      patch.h !== undefined
        ? round1(clamp(finiteOr(patch.h, old.h), ENRAMADA_MAP_ELEMENT_MIN_H, ENRAMADA_MAP_ELEMENT_MAX_H))
        : old.h,
    textArt: nextTextArt,
  };
  if (sameEnramadaMapElement(old, merged)) return map;
  const list = current.map((el, i) => (i === idx ? merged : el));
  return { ...map, mapElements: list };
}

/** Quita un objeto del mapa (si era el último, elimina `mapElements`). */
export function removeMapTextArtElement<T extends MapWithElements>(map: T, id: string): T {
  const current = Array.isArray(map.mapElements) ? map.mapElements : [];
  if (!current.some((el) => el.id === id)) return map;
  const rest = current.filter((el) => el.id !== id);
  const next: T = { ...map };
  if (rest.length === 0) delete next.mapElements;
  else next.mapElements = rest;
  return next;
}

export type MapElementLayerDir = "up" | "down" | "front" | "back";

/** Reordena por capas (array = de abajo a arriba). Mismo mapa si no cambia. */
export function moveMapTextArtLayer<T extends MapWithElements>(
  map: T,
  id: string,
  dir: MapElementLayerDir,
): T {
  const current = Array.isArray(map.mapElements) ? map.mapElements : [];
  const idx = current.findIndex((el) => el.id === id);
  if (idx < 0) return map;
  let to = idx;
  if (dir === "up") to = Math.min(current.length - 1, idx + 1);
  else if (dir === "down") to = Math.max(0, idx - 1);
  else if (dir === "front") to = current.length - 1;
  else if (dir === "back") to = 0;
  if (to === idx) return map;
  const list = [...current];
  const [el] = list.splice(idx, 1);
  list.splice(to, 0, el);
  return { ...map, mapElements: list };
}
