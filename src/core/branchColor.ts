/**
 * Tropikal Enramada — COLOR POR RAMA EN CASCADA (núcleo puro).
 *
 * Opt-in por mapa (`colorCascade`): un nodo sin color propio hereda el color
 * efectivo de su rama (el ancestro con color más cercano). La raíz nunca
 * hereda ni contagia: es el centro, no una rama. Un nodo sale de la cascada
 * con color propio o con `colorOptOut` (color del tema, que además corta la
 * herencia para su subárbol). Sin cascada, el resultado es el de siempre.
 *
 * `resolveBranchColors` devuelve una copia con los colores heredados ya
 * materializados: es SOLO para pintar/exportar y nunca debe persistirse.
 */
import {
  ENRAMADA_NODE_COLORS,
  cleanEnramadaColor,
  nodeById,
  rootOf,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";

export interface BranchColorNode extends EnramadaNode {
  /** Sale de la cascada: usa color del tema y corta la herencia a su subárbol. */
  colorOptOut?: boolean;
}

export interface BranchColorMap extends Omit<EnramadaMap, "nodes"> {
  nodes: BranchColorNode[];
  /** Color por rama en cascada (opt-in por mapa; ausente = solo color por nodo). */
  colorCascade?: boolean;
}

export type BranchColorSource = "own" | "inherited" | "theme";

export interface EffectiveBranchColor {
  /** HEX #rrggbb o undefined = color del tema. */
  color?: string;
  source: BranchColorSource;
  /** Ancestro que aporta el color (solo cuando `source === "inherited"`). */
  fromId?: string;
}

export function isBranchColorCascade(map: BranchColorMap): boolean {
  return map.colorCascade === true;
}

/** Color efectivo de un nodo (propio o heredado de su rama). La raíz no hereda. */
export function effectiveNodeColor(map: BranchColorMap, id: string): EffectiveBranchColor {
  const node = nodeById(map, id) as BranchColorNode | null;
  if (!node) return { source: "theme" };
  const own = cleanEnramadaColor(node.color);
  if (own) return { color: own, source: "own" };
  if (map.colorCascade !== true || node.colorOptOut === true) return { source: "theme" };
  const root = rootOf(map);
  if (!root || node.id === root.id) return { source: "theme" };
  const seen = new Set<string>([node.id]);
  let parentId = node.parentId;
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    if (parentId === root.id) break;
    const anc = nodeById(map, parentId) as BranchColorNode | null;
    if (!anc) break;
    if (anc.colorOptOut === true) return { source: "theme" };
    const inherited = cleanEnramadaColor(anc.color);
    if (inherited) return { color: inherited, source: "inherited", fromId: anc.id };
    parentId = anc.parentId;
  }
  return { source: "theme" };
}

/** Color del nexo entrante (`padre→nodo`): con cascada sigue al color efectivo del nodo. La raíz no tiene nexo. */
export function effectiveLinkColor(map: BranchColorMap, id: string): EffectiveBranchColor {
  if (map.colorCascade !== true) return { source: "theme" };
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || (root && node.id === root.id)) return { source: "theme" };
  return effectiveNodeColor(map, id);
}

/** Copia del mapa con el color efectivo materializado en cada nodo (solo pintar/exportar; no persistir). */
export function resolveBranchColors(map: BranchColorMap): EnramadaMap {
  if (map.colorCascade !== true) return map as EnramadaMap;
  let changed = false;
  const nodes = map.nodes.map((node) => {
    const eff = effectiveNodeColor(map, node.id);
    const cur = typeof node.color === "string" ? node.color : undefined;
    if (eff.color) {
      if (cur === eff.color) return node;
      changed = true;
      return { ...node, color: eff.color };
    }
    if (cur === undefined) return node;
    changed = true;
    const copy = { ...node };
    delete copy.color;
    return copy;
  });
  return changed ? ({ ...map, nodes } as EnramadaMap) : (map as EnramadaMap);
}

/** Activa o desactiva la cascada del mapa. Inmutable: igual → mismo mapa. */
export function setColorCascade(map: BranchColorMap, enabled: boolean): BranchColorMap {
  const cur = map.colorCascade === true;
  if (cur === enabled) return map;
  const next = { ...map } as BranchColorMap;
  if (enabled) next.colorCascade = true;
  else delete next.colorCascade;
  return next;
}

/** Color propio del nodo (null lo quita). Un color válido cancela `colorOptOut`. Inmutable. */
export function setNodeColorOwn(map: BranchColorMap, id: string, color: string | null): BranchColorMap {
  const node = nodeById(map, id) as BranchColorNode | null;
  if (!node) return map;
  if (color !== null) {
    const clean = cleanEnramadaColor(color);
    if (!clean) return map;
    if (node.color === clean && node.colorOptOut !== true) return map;
    const next = { ...node, color: clean } as BranchColorNode;
    delete next.colorOptOut;
    return { ...map, nodes: map.nodes.map((n) => (n.id === id ? next : n)) };
  }
  if (node.color === undefined) return map;
  const next = { ...node };
  delete next.color;
  return { ...map, nodes: map.nodes.map((n) => (n.id === id ? next : n)) };
}

/** Saca al nodo (y a su subárbol) de la cascada: color del tema. Inmutable. */
export function setNodeColorTheme(map: BranchColorMap, id: string): BranchColorMap {
  const node = nodeById(map, id) as BranchColorNode | null;
  if (!node) return map;
  if (node.colorOptOut === true && node.color === undefined) return map;
  const next = { ...node, colorOptOut: true } as BranchColorNode;
  delete next.color;
  return { ...map, nodes: map.nodes.map((n) => (n.id === id ? next : n)) };
}

/** Devuelve el nodo a la cascada: quita color propio y `colorOptOut`. Inmutable. */
export function setNodeColorInherit(map: BranchColorMap, id: string): BranchColorMap {
  const node = nodeById(map, id) as BranchColorNode | null;
  if (!node) return map;
  if (node.color === undefined && node.colorOptOut !== true) return map;
  const next = { ...node };
  delete next.color;
  delete next.colorOptOut;
  return { ...map, nodes: map.nodes.map((n) => (n.id === id ? next : n)) };
}

/** Pinta las ramas principales (hijos de la raíz) en orden con la paleta dada. No activa la cascada. */
export function paintRootBranches(map: BranchColorMap, palette: readonly string[] = ENRAMADA_NODE_COLORS): BranchColorMap {
  const root = rootOf(map);
  if (!root) return map;
  const colors = palette.map((c) => cleanEnramadaColor(c)).filter((c): c is string => Boolean(c));
  if (colors.length === 0) return map;
  const kids = map.nodes.filter((n) => n.parentId === root.id);
  if (kids.length === 0) return map;
  const byId = new Map<string, string>();
  kids.forEach((n, i) => byId.set(n.id, colors[i % colors.length]));
  let changed = false;
  const nodes = map.nodes.map((node) => {
    const color = byId.get(node.id);
    if (!color) return node;
    if (node.color === color && node.colorOptOut !== true) return node;
    changed = true;
    const next = { ...node, color } as BranchColorNode;
    delete next.colorOptOut;
    return next;
  });
  return changed ? { ...map, nodes } : map;
}
