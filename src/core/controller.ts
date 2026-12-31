/**
 * Tropikal Enramada — ACCIONES PURAS de edición (controller del núcleo).
 *
 * Composiciones de las operaciones inmutables de `model.ts` para los gestos
 * del editor: captura (hijo/hermano), borrar, duplicar, plegar, subir nivel
 * (Shift+Tab) y soltar un arrastre (mover o reparentar en un solo paso).
 * Reciben el mapa FRESCO y devuelven un mapa nuevo (o null si no aplica);
 * el host decide el changeset/historial.
 */
import {
  ENRAMADA_DEFAULT_TITLE,
  ENRAMADA_MAX_NODES,
  addChildNode,
  addSiblingNode,
  cleanEnramadaSceneAction,
  deleteSubtree,
  duplicateSubtree,
  expandAncestors,
  moveNode,
  nextNodeId,
  nodeById,
  orderedNodes,
  reparentNode,
  rootOf,
  setNodeCollapsed,
  subtreeIds,
  toggleCollapsed,
  type AddChildOptions,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";
import {
  cleanEnramadaLinkTextLayout,
  cleanLinkTextGraphic,
} from "./linkTextGraphic";
import { cleanNodeSensation } from "./sensations";
import { cleanEnramadaLinkTextSize } from "./linkText";
import { isIconArtId } from "./iconLibrary";
import { cleanEnramadaKeyword } from "./keyword";

export interface NodeActionResult {
  map: EnramadaMap;
  id: string;
}

function freeId(map: EnramadaMap, wanted?: string): string {
  const base = (wanted ?? "").trim();
  if (!base) return nextNodeId(map);
  const used = new Set(map.nodes.map((n) => n.id));
  if (!used.has(base)) return base;
  let k = 2;
  while (used.has(`${base}-${k}`)) k++;
  return `${base}-${k}`;
}

/** Tab: añade un hijo al padre (o a la raíz si falta), desplegando su rama. */
export function createChildAction(
  map: EnramadaMap,
  parentId: string | null | undefined,
  opts: AddChildOptions = {},
): NodeActionResult | null {
  const parent = (parentId ? nodeById(map, parentId) : null) ?? rootOf(map);
  if (!parent) return null;
  const id = freeId(map, opts.id);
  const added = addChildNode(map, parent.id, {
    ...opts,
    id,
    title: opts.title ?? ENRAMADA_DEFAULT_TITLE,
  });
  if (!added) return null;
  let out = added;
  if (parent.collapsed === true) out = setNodeCollapsed(out, parent.id, false);
  out = expandAncestors(out, parent.id);
  return { map: out, id };
}

/** Enter: añade un hermano (mismo padre; null en la raíz, donde no aplica). */
export function createSiblingAction(
  map: EnramadaMap,
  id: string | null | undefined,
  opts: AddChildOptions = {},
): NodeActionResult | null {
  const ref = id ? nodeById(map, id) : null;
  if (!ref || ref.parentId === null) return null;
  const sid = freeId(map, opts.id);
  const added = addSiblingNode(map, ref.id, { ...opts, id: sid, title: opts.title ?? ENRAMADA_DEFAULT_TITLE });
  if (!added) return null;
  return { map: added, id: sid };
}

/** Ctrl+D: duplica el subárbol (la raíz no se duplica). */
export function duplicateAction(map: EnramadaMap, id: string | null | undefined): NodeActionResult | null {
  if (!id) return null;
  const res = duplicateSubtree(map, id);
  if (!res) return null;
  return { map: res.map, id: res.newRootId };
}

/** Supr: borra el subárbol; devuelve el id del padre para re-seleccionar. */
export function deleteAction(
  map: EnramadaMap,
  id: string | null | undefined,
): { map: EnramadaMap; fallbackId: string } | null {
  if (!id) return null;
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!root || !node || node.id === root.id) return null;
  const next = deleteSubtree(map, id);
  if (!next) return null;
  const fallbackId = node.parentId && nodeById(next, node.parentId) ? node.parentId : root.id;
  return { map: next, fallbackId };
}

/** Ctrl/Cmd+.: pliega/despliega la rama (sólo si tiene descendientes). */
export function toggleCollapseAction(map: EnramadaMap, id: string | null | undefined): EnramadaMap | null {
  if (!id) return null;
  const node = nodeById(map, id);
  if (!node || subtreeIds(map, id).size <= 1) return null;
  const next = toggleCollapsed(map, id);
  return next === map ? null : next;
}

/**
 * Shift+Tab: sube un nivel (cambia el padre por el abuelo) si es viable.
 * La raíz y los hijos de la raíz no suben; un nodo nunca puede ser su abuelo.
 */
export function promoteAction(map: EnramadaMap, id: string | null | undefined): EnramadaMap | null {
  if (!id) return null;
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!root || !node || node.id === root.id || node.parentId === null) return null;
  const parent = nodeById(map, node.parentId);
  if (!parent || parent.parentId === null) return null;
  const grandId = parent.parentId;
  const grand = nodeById(map, grandId);
  if (!grand) return null;
  const out = reparentNode(map, node.id, grandId);
  if (!out || out === map) return null;
  return expandAncestors(out, grandId);
}

/**
 * Soltar un arrastre: si `targetId` es un nodo válido distinto del padre actual
 * (sin ciclos, raíz protegida) reparenta y coloca en (x,y) en un solo paso; si
 * es el mismo padre o no hay destino, sólo mueve. Devuelve null si no cambia.
 */
export function dropAction(
  map: EnramadaMap,
  id: string,
  x: number,
  y: number,
  targetId: string | null | undefined,
): EnramadaMap | null {
  const node = nodeById(map, id);
  if (!node) return null;
  let next: EnramadaMap | null = null;
  if (targetId && targetId !== id) {
    const target = nodeById(map, targetId);
    if (target && node.parentId !== target.id && node.parentId !== null && !subtreeIds(map, id).has(target.id)) {
      next = reparentNode(map, id, target.id, { x, y });
    } else if (target && node.parentId === null && target.id !== node.id) {
      /* la raíz no se reparenta: sólo se mueve */
      next = moveNode(map, id, x, y);
    }
  }
  if (!next) next = moveNode(map, id, x, y);
  if (!next || next === map) return null;
  return next;
}

/* ------------------------------------------------------------------ */
/* Portapapeles de subárboles entre mapas (puro y serializable)        */
/* ------------------------------------------------------------------ */

/** Copia serializable e independiente del mapa de un subárbol (sin la raíz). */
export interface SubtreeSnapshot {
  /** Nodos del subárbol en orden (la raíz de la copia primero, sin padre);
   *  los descendientes conservan sus ids originales como enlace interno. */
  nodes: EnramadaNode[];
  /** Título del nodo que se copió (raíz de la copia). */
  rootTitle: string;
}

export interface PasteSubtreeOptions {
  /** Pega como HERMANO siguiente del destino (si no es la raíz); por defecto, como HIJO. */
  asSibling?: boolean;
}

export interface PasteSubtreeResult {
  map: EnramadaMap;
  /** Id nuevo (fresco) del nodo raíz pegado. */
  id: string;
  /** Nº de nodos añadidos. */
  added: number;
  /** true si se pegó como hermano del destino (false = como hijo). */
  asSibling: boolean;
}

const CLIP_WORLD_LIMIT = 20000;
const clipRound = (v: number): number => Math.round(v * 10) / 10;
const clipClamp = (v: number): number => (v < -CLIP_WORLD_LIMIT ? -CLIP_WORLD_LIMIT : v > CLIP_WORLD_LIMIT ? CLIP_WORLD_LIMIT : v);

/** Copia editable de un nodo para el portapapeles (sin `pinned`: se coloca solo). */
function cloneForClip(n: EnramadaNode, id: string, parentId: string | null, x: number, y: number, title?: string): EnramadaNode {
  const copy: EnramadaNode = {
    id,
    parentId,
    title: title ?? n.title,
    style: n.style,
    x,
    y,
  };
  /* Ítem pegado: sin sensación automática; se conserva sólo una elegida
   * explícitamente en el original. */
  const sn = cleanNodeSensation(n.sensation);
  copy.sensation = sn && sn !== "auto" && sn !== "none" ? sn : "none";
  if (copy.sensation !== "none") {
    const ss = n.sensationStrength === "soft" || n.sensationStrength === "strong" ? n.sensationStrength : undefined;
    if (ss) copy.sensationStrength = ss;
  }
  if (n.note) copy.note = n.note;
  if (n.presenterNote) copy.presenterNote = n.presenterNote;
  if (n.link) copy.link = n.link;
  /* Rótulo semántico del nexo hacia el padre: viaja con el nodo al copiar/pegar. */
  if (n.linkText) copy.linkText = n.linkText;
  if (n.linkTextArt) copy.linkTextArt = n.linkTextArt;
  if (typeof n.linkTextT === "number" && Number.isFinite(n.linkTextT)) copy.linkTextT = n.linkTextT;
  const linkTextSize = cleanEnramadaLinkTextSize(n.linkTextSize);
  if (linkTextSize !== undefined) copy.linkTextSize = linkTextSize;
  const cg = cleanLinkTextGraphic(n.linkTextGraphic);
  if (cg) copy.linkTextGraphic = { ...cg, colors: { ...cg.colors } };
  const cl = cleanEnramadaLinkTextLayout(n.linkTextLayout);
  if (cl) copy.linkTextLayout = cl;
  if (n.width != null) copy.width = n.width;
  if (n.boxWidth != null) copy.boxWidth = n.boxWidth;
  if (n.boxHeight != null) copy.boxHeight = n.boxHeight;
  if (n.knots != null) copy.knots = n.knots;
  if (n.collapsed === true) copy.collapsed = true;
  if (n.icon) copy.icon = n.icon;
  if (isIconArtId(n.iconArt)) copy.iconArt = n.iconArt;
  if (n.color) copy.color = n.color;
  if (n.href) copy.href = n.href;
  /* Acción de escena del proyecto: viaja con el nodo copiado/pegado. */
  const clipAction = n.action ? cleanEnramadaSceneAction(n.action) : undefined;
  if (clipAction) copy.action = clipAction;
  if (n.mapFile) copy.mapFile = n.mapFile;
  if (n.mapLabel) copy.mapLabel = n.mapLabel;
  if (n.image) copy.image = n.image;
  if (n.picture) copy.picture = { ...n.picture };
  if (n.task) copy.task = { ...n.task };
  if (n.attachments && n.attachments.length > 0) copy.attachments = n.attachments.map((a) => ({ ...a }));
  /* Esquema comercial (rol + commerce): el portapapeles conserva ambos, con
   * arrays de commerce clonados en profundidad (independientes del original). */
  if (n.role) copy.role = n.role;
  if (n.commerce) {
    const commerce: NonNullable<EnramadaNode["commerce"]> = { ...n.commerce };
    if (n.commerce.variants) commerce.variants = [...n.commerce.variants];
    if (n.commerce.tags) commerce.tags = [...n.commerce.tags];
    copy.commerce = commerce;
  }
  return copy;
}

/**
 * Campos extra que viajan al COPIAR un subárbol (snapshot): palabra clave
 * (saneada ≤ 40), salida de la cascada de color (`colorOptOut`) y el tamaño de
 * la raíz-imagen (`picture.size`). No altera el nodo origen.
 */
function withClipExtras(src: EnramadaNode, copy: EnramadaNode): EnramadaNode {
  if (src.colorOptOut === true) copy.colorOptOut = true;
  if (src.keyword) {
    const keyword = cleanEnramadaKeyword(src.keyword);
    if (keyword) copy.keyword = keyword;
  }
  if (src.picture) {
    copy.picture = { ...src.picture };
    if (src.picture.size === "s" || src.picture.size === "m" || src.picture.size === "l") {
      copy.picture.size = src.picture.size;
    }
  }
  return copy;
}

/**
 * Copia el subárbol de `id` (cualquier nodo NO raíz) a un snapshot serializable
 * e independiente del mapa: la raíz de la copia queda sin padre (`parentId:
 * null`) y los descendientes conservan su `parentId` original como enlace
 * interno. Hereda nota, notas del ponente, estilo, nexo, ancho, nudos,
 * plegado, icono, color, enlace, imagen y tarea; no hereda `pinned`. Devuelve
 * null para la raíz, un id inexistente o un mapa sin raíz. No muta `map`.
 */
export function copySubtreeSnapshot(map: EnramadaMap, id: string | null | undefined): SubtreeSnapshot | null {
  if (!id) return null;
  const root = rootOf(map);
  const src = nodeById(map, id);
  if (!root || !src || src.id === root.id || src.parentId === null) return null;
  const ids = subtreeIds(map, src.id);
  const order = orderedNodes(map).filter((n) => ids.has(n.id));
  const at = order.findIndex((n) => n.id === src.id);
  if (at > 0) order.unshift(...order.splice(at, 1));
  if (order.length === 0) return null;
  const nodes = order.map((n) =>
    withClipExtras(n, cloneForClip(n, n.id, n.id === src.id ? null : n.parentId, n.x, n.y)),
  );
  return { nodes, rootTitle: src.title };
}

/**
 * Pega un snapshot de subárbol en `map` con ids NUEVOS (sin colisiones):
 * por defecto como HIJO de `targetId` (o de la raíz si falta); con
 * `opts.asSibling` como HERMANO siguiente del destino (si el destino es la
 * raíz, cae a hijo). Reutiliza las inserciones del modelo (`addChildNode` /
 * `addSiblingNode`) para respetar el orden del documento y la colocación
 * (derecha-abajo del padre / debajo del hermano empujando a los posteriores);
 * los descendientes conservan sus desplazamientos relativos respecto a la
 * raíz. Despliega la rama destino si estaba plegada. Devuelve null si no hay
 * nodos, no cabe en el tope de 80 o el destino no existe. No muta `map`.
 */
export function pasteSubtreeAction(
  map: EnramadaMap,
  snapshot: Pick<SubtreeSnapshot, "nodes"> | null | undefined,
  targetId?: string | null,
  opts: PasteSubtreeOptions = {},
): PasteSubtreeResult | null {
  const src = snapshot && Array.isArray(snapshot.nodes) ? snapshot.nodes.filter((n) => !!n && typeof n.id === "string") : [];
  const srcRoot = src.find((n) => n.parentId === null) ?? src[0];
  if (!srcRoot || src.length === 0) return null;
  if (map.nodes.length + src.length > ENRAMADA_MAX_NODES) return null;
  const target = (targetId ? nodeById(map, targetId) : null) ?? rootOf(map);
  if (!target) return null;
  const asSibling = opts.asSibling === true && target.parentId !== null;
  const parent = asSibling ? nodeById(map, target.parentId as string) : target;
  if (!parent) return null;

  /* Orden de la copia: raíz primero y luego BFS por los parentId internos. */
  const srcIds = new Set(src.map((n) => n.id));
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of src) {
    if (n === srcRoot) continue;
    const pid = n.parentId && srcIds.has(n.parentId) ? n.parentId : srcRoot.id;
    const list = kids.get(pid);
    if (list) list.push(n);
    else kids.set(pid, [n]);
  }
  const order: EnramadaNode[] = [srcRoot];
  const seen = new Set<string>([srcRoot.id]);
  for (let i = 0; i < order.length; i++) {
    for (const kid of kids.get(order[i].id) ?? []) {
      if (seen.has(kid.id)) continue;
      seen.add(kid.id);
      order.push(kid);
    }
  }

  /* Ids nuevos frescos (misma convención que duplicateSubtree: n{k}). */
  const used = new Set(map.nodes.map((n) => n.id));
  let k = map.nodes.length + 1;
  const allocId = (): string => {
    while (used.has(`n${k}`)) k++;
    const out = `n${k}`;
    used.add(out);
    k++;
    return out;
  };
  const idMap = new Map<string, string>();
  for (const n of order) idMap.set(n.id, allocId());
  const newRootId = idMap.get(srcRoot.id) as string;

  /* 1) La raíz entra con las funciones del modelo (orden del documento y
   *    colocación existentes: hija al lado del padre o hermana debajo). */
  const rootOpts: AddChildOptions = { id: newRootId, title: srcRoot.title, style: srcRoot.style };
  if (srcRoot.link) rootOpts.link = srcRoot.link;
  const inserted = asSibling ? addSiblingNode(map, target.id, rootOpts) : addChildNode(map, parent.id, rootOpts);
  if (!inserted) return null;
  const placed = nodeById(inserted, newRootId);
  if (!placed) return null;
  const idx = inserted.nodes.findIndex((n) => n.id === newRootId);
  if (idx < 0) return null;

  /* 2) Se sustituye el marcador por la raíz clonada y se añaden los
   *    descendientes con el mismo desplazamiento relativo que tenían. */
  const dx = placed.x - srcRoot.x;
  const dy = placed.y - srcRoot.y;
  const rootClone = cloneForClip(srcRoot, newRootId, parent.id, placed.x, placed.y, placed.title);
  rootClone.style = placed.style;
  const clones: EnramadaNode[] = [];
  for (const n of order) {
    if (n === srcRoot) continue;
    const nid = idMap.get(n.id) as string;
    const pid = (n.parentId && idMap.get(n.parentId)) || newRootId;
    const x = clipRound(clipClamp(n.x + dx));
    const y = clipRound(clipClamp(n.y + dy));
    clones.push(cloneForClip(n, nid, pid, x, y));
  }
  let work: EnramadaMap = {
    ...inserted,
    nodes: [...inserted.nodes.slice(0, idx), rootClone, ...clones, ...inserted.nodes.slice(idx + 1)],
  };

  /* 3) La rama destino queda visible: sin plegar y con ancestros desplegados. */
  const visibleAt = asSibling ? parent.id : target.id;
  if (nodeById(work, visibleAt)?.collapsed === true) work = setNodeCollapsed(work, visibleAt, false);
  work = expandAncestors(work, visibleAt);

  return { map: work, id: newRootId, added: order.length, asSibling };
}
