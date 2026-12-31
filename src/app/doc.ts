/**
 * Modelo `.enramada` v1 del host — envoltura fina sobre el núcleo portable
 * (`src/core/model.ts`). No duplica modelo: expone los nombres históricos del
 * host (`parseDoc`, `serializeDoc`, `demoDoc`, `newDoc`, `MapNode`, …) y el
 * índice de árbol para la UI, delegando todo en el core.
 *
 * El documento es `{ format: "tropikal.enramada.v1", version: 1, meta, theme,
 * seed, nodes[] }` y comparte `theme/seed/nodes` con `content.organicMap` de
 * Tropikal Studio (ver `docs/FORMATO.md`).
 */
import type { Lang } from "../strings";import { ENRAMADA_MAX_EDGE_WIDTH, ENRAMADA_MAX_KNOTS, ENRAMADA_MAX_NODES, ENRAMADA_MAX_NOTE, ENRAMADA_MAX_TITLE, ENRAMADA_MIN_EDGE_WIDTH, childrenOf, cleanEnramadaNote, cleanEnramadaTitle, demoEnramadaDoc, docToMap, docToMarkdown, docToOrganicMap, newEnramadaDoc, nowIso, parseEnramadaDoc, rootOf, serializeEnramadaDoc, type EnramadaDoc, type EnramadaLink, type EnramadaMap, type EnramadaNode, type EnramadaNodeStyle, type EnramadaThemeName, APP_ID, DEMO_TITLE, DOC_FORMAT, DOC_VERSION, ENRAMADA_DEFAULT_THEME, ENRAMADA_LINK_LABELS, ENRAMADA_LINKS, ENRAMADA_STYLES, ENRAMADA_THEME_LABELS, ENRAMADA_THEMES, visibleTreeRows, withDocMap } from "../core/model";import { ENRAMADA_DEFAULT_LAYOUT, recolocar } from "../core/layout";
import { cxT } from "../i18n/cx";

export {
  APP_ID,
  DEMO_TITLE,
  DOC_FORMAT,
  DOC_VERSION,
  ENRAMADA_DEFAULT_THEME,
  ENRAMADA_LINK_LABELS,
  ENRAMADA_LINKS,
  ENRAMADA_MAX_EDGE_WIDTH,
  ENRAMADA_MAX_KNOTS,
  ENRAMADA_MIN_EDGE_WIDTH,
  ENRAMADA_STYLES,
  ENRAMADA_THEME_LABELS,
  ENRAMADA_THEMES,
  childrenOf,
  docToMap,
  docToMarkdown,
  docToOrganicMap,
  nowIso,
  visibleTreeRows,
  withDocMap,
};
export type { EnramadaDoc, EnramadaLink, EnramadaMap, EnramadaNode, EnramadaNodeStyle, EnramadaThemeName };

/** Alias con los nombres históricos del host. */
export const MAX_NODES = ENRAMADA_MAX_NODES;
export const MAX_TITLE = ENRAMADA_MAX_TITLE;
export const MAX_NOTE = ENRAMADA_MAX_NOTE;
export const THEME_IDS = ENRAMADA_THEMES;
export const NODE_STYLES = ENRAMADA_STYLES;
export const LINK_STYLES = ENRAMADA_LINKS;
export type ThemeId = EnramadaThemeName;
export type NodeStyle = EnramadaNodeStyle;
export type LinkStyle = EnramadaLink;
export type MapNode = EnramadaNode;

export const clampTitle = cleanEnramadaTitle;
export const clampNote = cleanEnramadaNote;

export function isThemeId(v: unknown): v is ThemeId {
  return typeof v === "string" && (THEME_IDS as readonly string[]).includes(v);
}

export function isNodeStyle(v: unknown): v is NodeStyle {
  return typeof v === "string" && (NODE_STYLES as readonly string[]).includes(v);
}

export function isLinkStyle(v: unknown): v is LinkStyle {
  return typeof v === "string" && (LINK_STYLES as readonly string[]).includes(v);
}

/** Parseo tolerante del `.enramada` v1 (o `organicMap` de Studio). */
export function parseDoc(text: string): EnramadaDoc {
  return parseEnramadaDoc(text);
}

/** Serialización estable del `.enramada` v1. */
export function serializeDoc(doc: EnramadaDoc): string {
  return serializeEnramadaDoc(doc);
}

/** Documento demo (mapa semilla del Studio + cinta/cadena/rayo). */
export function demoDoc(seed?: number): EnramadaDoc {
  return demoEnramadaDoc(seed);
}

/** Documento nuevo mínimo: sólo la idea central. */
export function newDoc(theme: ThemeId = ENRAMADA_DEFAULT_THEME): EnramadaDoc {
  return newEnramadaDoc(theme);
}

/**
 * Documento inicial de un mapa nuevo: Neón + fondo Rejilla, numeración,
 * raíz pod «Idea central» y un nodo ejemplo que invita a escribir la primera idea.
 * Se coloca con la disposición por defecto (Derecha).
 */
export function newStarterDoc(lang: Lang = "es"): EnramadaDoc {
  const base = newDoc("neon");
  const rootTitle =
    cxT(lang, "Idea central", "Central idea", "Ideia central", "Idée centrale", "Zentrale Idee");
  const ideaTitle =
    cxT(lang, "Escribe aquí tu primera idea", "Write your first idea here", "Escreva aqui sua primeira ideia", "Écrivez votre première idée ici", "Schreibe hier deine erste Idee");
  const nodes: EnramadaNode[] = [
    {
      id: "n-root",
      parentId: null,
      title: rootTitle,
      style: "medal",
      color: "#0090ff",
      iconArt: "fluent3d/glowing-star",
      x: 0,
      y: 0,
      sensation: "none",
    },
    {
      id: "n-idea",
      parentId: "n-root",
      title: ideaTitle,
      style: "card",
      link: "trunk",
      color: "#12a594",
      iconArt: "fluent3d/glowing-star",
      x: 0,
      y: 0,
      sensation: "none",
    },
  ];
  const laid = recolocar(docToMap({ ...base, theme: "neon", backdrop: "grid", numbering: true, nodes }), ENRAMADA_DEFAULT_LAYOUT, { all: true, spacing: 1 });
  return {
    ...base,
    meta: { ...base.meta, title: rootTitle },
    theme: "neon",
    backdrop: "grid",
    numbering: true,
    nodes: laid.nodes,
  };
}

export interface DocIndex {
  root: MapNode;
  byId: Map<string, MapNode>;
  children: Map<string, MapNode[]>;
}

/** Índice de árbol del documento para la UI (raíz, por id y hijos directos). */
export function buildIndex(doc: EnramadaDoc): DocIndex {
  const byId = new Map<string, MapNode>();
  for (const n of doc.nodes) byId.set(n.id, n);
  const root = rootOf(docToMap(doc)) ?? doc.nodes[0];
  const children = new Map<string, MapNode[]>();
  for (const n of doc.nodes) {
    if (n === root) continue;
    const pid = n.parentId ?? root.id;
    const list = children.get(pid);
    if (list) list.push(n);
    else children.set(pid, [n]);
  }
  return { root, byId, children };
}

/* ------------------------------------------------------------------ */
/* F2: re-exportaciones del núcleo (layouts, texto, plantillas, marcas) */
/* ------------------------------------------------------------------ */

export {
  ENRAMADA_ICONS,
  ENRAMADA_ICON_LABELS,
  ENRAMADA_NODE_COLORS,
  ENRAMADA_TASK_STATUSES,
  ENRAMADA_TASK_PRIORITIES,
  ENRAMADA_TASK_STATUS_LABELS,
  ENRAMADA_TASK_PRIORITY_LABELS,
  ENRAMADA_TASK_STATUS_COLORS,
  ENRAMADA_MAX_HREF,
  ENRAMADA_MAX_IMAGE,
  cleanEnramadaColor,
  cleanEnramadaHref,
  cleanEnramadaImage,
  normalizeEnramadaTask,
  isEnramadaIcon,
  isSafeExternalHref,
  hrefHostOf,
  taskRollupOf,
  taskFilterActive,
  nodeMatchesTaskFilter,
  taskFilterSummary,
  dimmedNodeIds,
  setNodeIcon,
  setNodeColor,
  setNodeHref,
  setNodeImage,
  setNodeTask,
  setNodePinned,
} from "../core/model";
export type {
  EnramadaIcon,
  EnramadaTask,
  EnramadaTaskStatus,
  EnramadaTaskPriority,
  EnramadaTaskRollup,
  EnramadaTaskFilter,
} from "../core/model";
export {
  ENRAMADA_DEFAULT_LAYOUT,
  ENRAMADA_LAYOUTS,
  ENRAMADA_LAYOUT_LABELS,
  ENRAMADA_SPACING_MIN,
  ENRAMADA_SPACING_MAX,
  ENRAMADA_SPACING_DEFAULT,
  cleanEnramadaSpacing,
  isEnramadaLayout,
  recolocar,
  countPinned,
  enramadaOverlaps,
} from "../core/layout";
export type { EnramadaLayout, RecolocarOptions } from "../core/layout";
export {
  docToOpml,
  opmlToDoc,
  markdownToDoc,
  markdownHeadingOf,
  parseOutlineText,
  outlineItemsToDoc,
  pasteOutlineIntoMap,
  importOutlineDoc,
  isOpmlText,
  decodeXmlEntities,
} from "../core/textio";
export type { OutlineItem, PasteResult } from "../core/textio";
export {
  ENRAMADA_TEMPLATES,
  ENRAMADA_TEMPLATE_IDS,
  buildEnramadaTemplate,
  enramadaTemplateDef,
  isEnramadaTemplateId,
} from "../core/templates";
export type { EnramadaTemplateDef, EnramadaTemplateId } from "../core/templates";
