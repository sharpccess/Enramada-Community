




















import { enramadaNodeBox, type EnramadaBox, type EnramadaBoxNode } from "./model";

export interface EnramadaTerritory {
  /** Caja real del nodo (sin aire). */
  box: EnramadaBox;
  /** Ancho y alto reales de la caja. */
  w: number;
  h: number;
  /** Radio circunscrito de la caja real (media diagonal). */
  boxRho: number;
  /** Aire de respiro por lado (horizontal / vertical), ya escalado. */
  airW: number;
  airH: number;
  /** Caja territorial = caja real + aire por los cuatro lados. */
  territoryW: number;
  territoryH: number;
  /** Radio circunscrito del territorio (media diagonal). */
  rho: number;
}

/** Proporción de aire por lado respecto al tamaño de la caja. */
export const ENRAMADA_TERRITORY_AIR_RATIO = 0.28;
/** Aire mínimo por lado en elementos pequeños (px, escala 1). */
export const ENRAMADA_TERRITORY_AIR_MIN = 18;
/** Aire máximo por lado en elementos enormes (px, escala 1). */
export const ENRAMADA_TERRITORY_AIR_MAX = 220;
/** Un rótulo de título TextArt talla L pide un poco más de aire (no cambia la caja). */
export const ENRAMADA_TERRITORY_TITLE_ART_L_BOOST = 1.15;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const finiteOr = (v: unknown, fallback: number): number => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};

/** Aire de respiro por lado para una dimensión (px). Proporcional al tamaño,
 *  acotado entre MIN y MAX, escalado por `spacing` (0.5..2) y `boost` (1 por defecto). */
export function territoryAirFor(dimension: number, spacing = 1, boost = 1): number {
  const dim = Math.max(0, finiteOr(dimension, 0));
  const base = clamp(dim * ENRAMADA_TERRITORY_AIR_RATIO, ENRAMADA_TERRITORY_AIR_MIN, ENRAMADA_TERRITORY_AIR_MAX);
  const sp = Math.max(0, finiteOr(spacing, 1));
  const b = Math.max(0, finiteOr(boost, 1)) || 1;
  return base * sp * b;
}

/** Territorio a partir de una caja real ya calculada. */
export function territoryFromBox(box: EnramadaBox, spacing = 1, boost = 1): EnramadaTerritory {
  const w = Math.max(0, finiteOr(box.w, 0));
  const h = Math.max(0, finiteOr(box.h, 0));
  const airW = territoryAirFor(w, spacing, boost);
  const airH = territoryAirFor(h, spacing, boost);
  const territoryW = w + 2 * airW;
  const territoryH = h + 2 * airH;
  return {
    box,
    w,
    h,
    boxRho: Math.hypot(w / 2, h / 2),
    airW,
    airH,
    territoryW,
    territoryH,
    rho: Math.hypot(territoryW / 2, territoryH / 2),
  };
}

/** Nodo mínimo para territorio (incluye titleTextArt opcional). */
export type EnramadaTerritoryNode = EnramadaBoxNode & {
  titleTextArt?: { size?: string } | null;
};

/** Factor de respiro extra del nodo (sólo rótulo TextArt de título talla L). */
export function territoryBoostOf(node: EnramadaBoxNode): number {
  const art = (node as EnramadaTerritoryNode).titleTextArt;
  const size = art && typeof art === "object" ? art.size : undefined;
  return size === "L" ? ENRAMADA_TERRITORY_TITLE_ART_L_BOOST : 1;
}

/** Territorio puro de un nodo: caja real (`enramadaNodeBox`) + aire proporcional. */
export function enramadaNodeTerritory(
  node: EnramadaTerritoryNode,
  isRoot: boolean,
  spacing = 1,
): EnramadaTerritory {
  const box = enramadaNodeBox(node, isRoot);
  return territoryFromBox(box, spacing, territoryBoostOf(node));
}

/** Aire total entre las cajas reales de dos territorios si sus territorios se tocan. */
export function territoryGapX(a: EnramadaTerritory, b: EnramadaTerritory): number {
  return a.airW + b.airW;
}
export function territoryGapY(a: EnramadaTerritory, b: EnramadaTerritory): number {
  return a.airH + b.airH;
}
