import { cleanRelationships, normalizeEnramadaMap, setNodeContent, type EnramadaMap, type EnramadaNode, type EnramadaRelationship } from "./model";

export const ITEM_DETAIL_FIELDS = ["presenterNote", "richNote", "content", "href", "image", "attachments", "context", "icon", "iconArt", "color", "task", "smartArt", "tablero", "effect", "effectMs", "emphasis", "cluster", "linkText", "linkTextArt", "linkTextMode", "linkTextT", "linkTextSize", "width", "knots", "boxWidth", "boxHeight", "mapFile", "mapLabel", "action", "role", "commerce", "pinned", "collapsed"] as const satisfies readonly (keyof EnramadaNode)[];
export type ItemDetailField = typeof ITEM_DETAIL_FIELDS[number];
export const ITEM_DETAIL_SECTIONS: Record<ItemDetailField, "content" | "media" | "appearance" | "tablero" | "links" | "presentation" | "actions" | "advanced"> = {
  presenterNote: "presentation", richNote: "content", content: "content", href: "content", image: "media", attachments: "content", context: "media", icon: "appearance", iconArt: "appearance", color: "appearance", task: "actions", smartArt: "tablero", tablero: "tablero", effect: "presentation", effectMs: "presentation", emphasis: "presentation", cluster: "appearance", linkText: "links", linkTextArt: "links", linkTextMode: "links", linkTextT: "links", linkTextSize: "links", width: "links", knots: "links", boxWidth: "advanced", boxHeight: "advanced", mapFile: "actions", mapLabel: "actions", action: "actions", role: "actions", commerce: "actions", pinned: "advanced", collapsed: "advanced",
};
export function itemDetailsChanged(a: EnramadaNode, b: EnramadaNode): boolean {
  return ITEM_DETAIL_FIELDS.some((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key]));
}
export function applyItemDetails(map: EnramadaMap, id: string, draft: EnramadaNode): EnramadaMap {
  const original = map.nodes.find((n) => n.id === id);
  if (!original || !itemDetailsChanged(original, draft)) return map;
  let next = map;
  if (JSON.stringify(original.content) !== JSON.stringify(draft.content)) next = setNodeContent(next, id, draft.content ?? []);
  const current = next.nodes.find((n) => n.id === id)!;
  const raw = { ...current } as Record<string, unknown>;
  for (const key of ITEM_DETAIL_FIELDS) {
    if (key === "content" || JSON.stringify(original[key]) === JSON.stringify(draft[key])) continue;
    if (draft[key] === undefined) delete raw[key];
    else raw[key] = draft[key];
  }
  const candidate = { ...next, nodes: next.nodes.map((n) => n.id === id ? raw as unknown as EnramadaNode : n) };
  const clean = normalizeEnramadaMap(candidate)?.nodes.find((n) => n.id === id);
  if (!clean) return map;
  return { ...next, nodes: next.nodes.map((n) => n.id === id ? clean : n) };
}
export function applyItemRelationships(map: EnramadaMap, id: string, draft: readonly EnramadaRelationship[]): EnramadaMap {
  const untouched = (map.relationships ?? []).filter((r) => r.from !== id && r.to !== id);
  const touching = draft.filter((r) => r.from === id || r.to === id);
  const relationships = cleanRelationships([...untouched, ...touching], map.nodes.map((n) => n.id));
  if (JSON.stringify(relationships) === JSON.stringify(map.relationships ?? [])) return map;
  return { ...map, relationships };
}
