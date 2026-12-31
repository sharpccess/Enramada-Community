/**
 * Tropikal Enramada — IMPORT / EXPORT de TEXTO (F2, núcleo portable).
 *
 *  - Markdown: `docToMarkdown` (en model.ts) exporta lista indentada; aquí
 *    `markdownToDoc` importa una lista (con viñetas `-`, `*`, `•`, `1.` o
 *    líneas planas) a un documento nuevo (raíz única + layout radial).
 *  - OPML: `docToOpml` / `opmlToDoc` con roundtrip fiel de jerarquía y notas
 *    (`<outline text="…" _note="…">`).
 *  - Pegar lista → mapa: `pasteOutlineIntoMap` crea los nodos bajo el nodo
 *    indicado (o la raíz) en UN solo mapa nuevo (un changeset / Deshacer).
 *  - `importOutlineDoc`: detecta `.enramada`/JSON, OPML o Markdown.
 */
import {
  APP_ID,
  DOC_FORMAT,
  DOC_VERSION,
  ENRAMADA_DEFAULT_SEED,
  ENRAMADA_DEFAULT_THEME,
  ENRAMADA_DEFAULT_TITLE,
  ENRAMADA_MAX_NODES,
  cleanEnramadaNote,
  cleanEnramadaTitle,
  docToMap,
  enramadaNodeBox,
  expandAncestors,
  nodeById,
  nowIso,
  parseEnramadaDoc,
  rootOf,
  setNodeCollapsed,
  type EnramadaDoc,
  type EnramadaMap,
  type EnramadaNodeStyle,
  type EnramadaThemeName,
} from "./model";
import { recolocar, type EnramadaLayout } from "./layout";

/* ------------------------------------------------------------------ */
/* Lista jerárquica intermedia                                          */
/* ------------------------------------------------------------------ */

export interface OutlineItem {
  title: string;
  note: string;
  children: OutlineItem[];
}

const BULLET_RE = /^([ \t]*)(?:[-*+]|\d+[.)])[ \t]+(.*)$/;
const DOT_BULLET_RE = /^([ \t]*)[•·▪◦‣][ \t]*(.*)$/;
const HEADING_RE = /^[ \t]*#{1,6}[ \t]+(.*)$/;
const QUOTE_RE = /^[ \t]*>[ \t]?(.*)$/;

function indentWidth(ws: string): number {
  let n = 0;
  for (let i = 0; i < ws.length; i++) n += ws[i] === "\t" ? 2 : 1;
  return n;
}

function appendNote(item: OutlineItem, line: string): void {
  const clean = line.replace(/[ \t]+/g, " ").trim();
  if (!clean) return;
  item.note = item.note ? `${item.note}\n${clean}` : clean;
}

/** Primer encabezado `# …` del texto (título sugerido), o "". */
export function markdownHeadingOf(text: string): string {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  for (const line of lines) {
    const m = HEADING_RE.exec(line);
    if (m) return m[1].replace(/\s+/g, " ").trim().slice(0, 160);
  }
  return "";
}

export interface ParseOutlineOptions {
  /** Trata cada línea no vacía como nodo (texto pegado sin viñetas). Por
   *  defecto se activa solo si el texto no tiene ninguna viñeta. */
  plainLinesAsItems?: boolean;
}

/**
 * Parsea una lista con viñetas (`-`, `*`, `+`, `•`, `1.`, `1)`) o texto plano
 * indentado con espacios/tabulaciones a un bosque de `OutlineItem`. Las líneas
 * `>` y (en modo viñetas) los párrafos sueltos se acumulan como nota del nodo
 * anterior. Los encabezados `#` se ignoran (se usan como título del mapa).
 */
export function parseOutlineText(text: string, opts: ParseOutlineOptions = {}): OutlineItem[] {
  const src = typeof text === "string" ? text.replace(/\r\n?/g, "\n") : "";
  if (!src.trim()) return [];
  const lines = src.split("\n");
  const hasBullets = lines.some((l) => BULLET_RE.test(l) || DOT_BULLET_RE.test(l));
  const plainMode = opts.plainLinesAsItems === true || !hasBullets;
  const roots: OutlineItem[] = [];
  const stack: Array<{ indent: number; item: OutlineItem }> = [];
  let last: OutlineItem | null = null;

  const pushItem = (indent: number, rawTitle: string): void => {
    const title = rawTitle.replace(/\s+/g, " ").trim();
    if (!title) return;
    const item: OutlineItem = { title, note: "", children: [] };
    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) stack.pop();
    if (stack.length === 0) roots.push(item);
    else stack[stack.length - 1].item.children.push(item);
    stack.push({ indent, item });
    last = item;
  };

  for (const raw of lines) {
    if (!raw.trim()) continue;
    const bm = BULLET_RE.exec(raw) ?? DOT_BULLET_RE.exec(raw);
    if (bm) {
      pushItem(indentWidth(bm[1]), bm[2]);
      continue;
    }
    if (HEADING_RE.test(raw)) {
      last = null;
      continue;
    }
    const qm = QUOTE_RE.exec(raw);
    if (qm) {
      if (last) appendNote(last, qm[1]);
      continue;
    }
    if (plainMode) {
      const ws = (/^[ \t]*/.exec(raw) ?? [""])[0];
      pushItem(indentWidth(ws), raw.trim());
    } else if (last) {
      appendNote(last, raw);
    }
  }
  return roots;
}

/* ------------------------------------------------------------------ */
/* Bosque → documento nuevo                                             */
/* ------------------------------------------------------------------ */

export interface OutlineDocOptions {
  title?: string;
  theme?: EnramadaThemeName;
  seed?: number;
  layout?: EnramadaLayout;
}

function cleanOutlineItem(item: OutlineItem, depth: number, counter: { n: number }): OutlineItem | null {
  if (!item || depth > 40 || counter.n >= ENRAMADA_MAX_NODES) return null;
  const title = cleanEnramadaTitle(item.title) || ENRAMADA_DEFAULT_TITLE;
  counter.n++;
  const note = cleanEnramadaNote(item.note);
  const children: OutlineItem[] = [];
  for (const child of item.children ?? []) {
    const c = cleanOutlineItem(child, depth + 1, counter);
    if (c) children.push(c);
  }
  return { title, note, children };
}

/**
 * Construye un documento `.enramada` nuevo a partir de un bosque de items.
 * Con un único item de primer nivel, él es la raíz; con varios, se crea una
 * raíz sintética (título del mapa) que los contiene. Posiciones: `recolocar`.
 */
export function outlineItemsToDoc(items: OutlineItem[], opts: OutlineDocOptions = {}): EnramadaDoc | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const counter = { n: 0 };
  const clean: OutlineItem[] = [];
  for (const it of items) {
    const c = cleanOutlineItem(it, 0, counter);
    if (c) clean.push(c);
    if (counter.n >= ENRAMADA_MAX_NODES) break;
  }
  if (clean.length === 0) return null;
  const docTitle = typeof opts.title === "string" ? opts.title.replace(/\s+/g, " ").trim().slice(0, 160) : "";
  let rootItem: OutlineItem;
  if (clean.length === 1) {
    rootItem = clean[0];
  } else {
    rootItem = { title: docTitle || "Mapa", note: "", children: clean };
  }

  const nodes: EnramadaDoc["nodes"] = [];
  let seq = 0;
  const visit = (item: OutlineItem, parentId: string | null): void => {
    if (nodes.length >= ENRAMADA_MAX_NODES) return;
    const id = parentId === null ? "raiz" : `n${++seq}`;
    const style: EnramadaNodeStyle = "card";
    const node: EnramadaDoc["nodes"][number] = { id, parentId, title: item.title, style, x: 0, y: 0 };
    if (item.note) node.note = item.note;
    nodes.push(node);
    for (const child of item.children) visit(child, id);
  };
  visit(rootItem, null);
  if (nodes.length === 0) return null;

  const theme: EnramadaThemeName = opts.theme ?? ENRAMADA_DEFAULT_THEME;
  const seed = typeof opts.seed === "number" && Number.isFinite(opts.seed) && opts.seed > 0
    ? Math.floor(opts.seed)
    : ENRAMADA_DEFAULT_SEED;
  const base: EnramadaDoc = {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta: {
      title: docTitle || rootItem.title.slice(0, 160),
      created: nowIso(),
      modified: nowIso(),
      app: APP_ID,
    },
    theme,
    seed,
    nodes,
  };
  const laid = recolocar(docToMap(base), opts.layout ?? "radial");
  return { ...base, nodes: laid.nodes };
}

/* ------------------------------------------------------------------ */
/* Markdown                                                             */
/* ------------------------------------------------------------------ */

export interface MarkdownImportOptions extends OutlineDocOptions {
  plainLinesAsItems?: boolean;
}

/**
 * Importa Markdown (lista indentada `- título`, 2 espacios por nivel; notas
 * como cita `>` o párrafo) a un documento nuevo. null si no hay lista.
 */
export function markdownToDoc(text: string, opts: MarkdownImportOptions = {}): EnramadaDoc | null {
  const src = typeof text === "string" ? text.replace(/\r\n?/g, "\n") : "";
  if (!src.trim()) return null;
  const heading = markdownHeadingOf(src);
  const items = parseOutlineText(src, { plainLinesAsItems: opts.plainLinesAsItems === true });
  if (items.length === 0) return null;
  const title = opts.title ?? (heading || undefined);
  return outlineItemsToDoc(items, { ...opts, title });
}

/* ------------------------------------------------------------------ */
/* OPML                                                                 */
/* ------------------------------------------------------------------ */

function stripXmlCtl(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

function escXmlText(s: string): string {
  return stripXmlCtl(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escXmlAttr(s: string): string {
  return stripXmlCtl(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/\r/g, "&#13;")
    .replace(/\n/g, "&#10;")
    .replace(/\t/g, "&#9;");
}

export function decodeXmlEntities(s: string): string {
  return String(s ?? "").replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (all, ent: string) => {
    if (ent === "amp") return "&";
    if (ent === "lt") return "<";
    if (ent === "gt") return ">";
    if (ent === "quot") return '"';
    if (ent === "apos") return "'";
    if (ent[0] === "#") {
      const code = ent[1] === "x" || ent[1] === "X" ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try {
          return String.fromCodePoint(code);
        } catch {
          return all;
        }
      }
    }
    return all;
  });
}

/**
 * Exporta a OPML 2.0 (`<outline text="…" _note="…">`): jerarquía fiel de todo
 * el árbol (incluidos nodos plegados) y notas en `_note` (saltos como `&#10;`).
 */
export function docToOpml(doc: EnramadaDoc): string {
  const map = docToMap(doc);
  const root = rootOf(map);
  if (!root) return "";
  const title = (doc.meta.title || root.title || "Mapa").replace(/\s+/g, " ").trim();
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    "  <head>",
    `    <title>${escXmlText(title)}</title>`,
    "  </head>",
    "  <body>",
  ];
  const seen = new Set<string>();
  const walk = (node: EnramadaDoc["nodes"][number], depth: number): void => {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    const pad = "  ".repeat(depth + 2);
    const attrs = [`text="${escXmlAttr(node.title)}"`];
    const note = (node.note ?? "").trim();
    if (note) attrs.push(`_note="${escXmlAttr(note)}"`);
    const kids = map.nodes.filter((n) => n.parentId === node.id && n.id !== root.id && !seen.has(n.id));
    if (kids.length === 0) {
      lines.push(`${pad}<outline ${attrs.join(" ")}/>`);
    } else {
      lines.push(`${pad}<outline ${attrs.join(" ")}>`);
      for (const k of kids) walk(k, depth + 1);
      lines.push(`${pad}</outline>`);
    }
  };
  walk(root, 0);
  lines.push("  </body>", "</opml>");
  return lines.join("\n") + "\n";
}

/** ¿El texto parece OPML? */
export function isOpmlText(text: string): boolean {
  return typeof text === "string" && /<opml[\s>]/i.test(text) && /<outline[\s>]/i.test(text);
}

function parseXmlAttrs(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    out[m[1].toLowerCase()] = decodeXmlEntities(m[2] !== undefined ? m[2] : m[3] ?? "");
  }
  return out;
}

export interface OpmlImportOptions extends OutlineDocOptions {}

/**
 * Importa OPML (`<outline text=…>` con anidamiento; nota en `_note` o `note`)
 * a un documento nuevo. Lanza `Error("invalid-opml")` si no hay outlines.
 */
export function opmlToDoc(text: string, opts: OpmlImportOptions = {}): EnramadaDoc {
  const src = typeof text === "string" ? text : "";
  const roots: OutlineItem[] = [];
  const stack: OutlineItem[] = [];
  const tagRe = /<(\/?)outline\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let m: RegExpExecArray | null;
  let count = 0;
  while ((m = tagRe.exec(src)) !== null) {
    const closing = m[1] === "/";
    let rawAttrs = m[2] ?? "";
    if (closing) {
      stack.pop();
      continue;
    }
    const selfClosing = /\/\s*$/.test(rawAttrs);
    if (selfClosing) rawAttrs = rawAttrs.replace(/\/\s*$/, "");
    const attrs = parseXmlAttrs(rawAttrs);
    const title = attrs.text ?? attrs.title ?? "";
    const note = attrs._note ?? attrs.note ?? "";
    const item: OutlineItem = { title, note, children: [] };
    if (stack.length === 0) roots.push(item);
    else (stack[stack.length - 1] as OutlineItem).children.push(item);
    if (!selfClosing) stack.push(item);
    if (++count > 600) break;
  }
  if (roots.length === 0) throw new Error("invalid-opml");
  const headTitle = /<title>([\s\S]*?)<\/title>/i.exec(src);
  const head = headTitle ? decodeXmlEntities(headTitle[1]).replace(/\s+/g, " ").trim() : "";
  const title = opts.title ?? (head || undefined);
  const doc = outlineItemsToDoc(roots, { ...opts, title });
  if (!doc) throw new Error("invalid-opml");
  return doc;
}

/* ------------------------------------------------------------------ */
/* Pegar lista → mapa (bajo un nodo, en UN changeset)                   */
/* ------------------------------------------------------------------ */

export interface PasteResult {
  map: EnramadaMap;
  added: number;
  ids: string[];
}

/** Busca un hueco libre (AABB con margen) alrededor de `parent`, determinista. */
function findFreeSpot(map: EnramadaMap, parent: EnramadaMap["nodes"][number], style: EnramadaNodeStyle): { x: number; y: number } {
  const root = rootOf(map);
  const isRootParent = !!root && parent.id === root.id;
  const baseAng = isRootParent ? -Math.PI / 2 : Math.atan2(parent.y - (root?.y ?? parent.y), parent.x - (root?.x ?? parent.x));
  const dist0 = isRootParent ? 285 : 240;
  const boxes = map.nodes.map((n) => enramadaNodeBox(n, n === root));
  const fits = (x: number, y: number): boolean => {
    const b = enramadaNodeBox({ style, x, y }, false);
    for (const o of boxes) {
      const ox = Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x) + 20;
      const oy = Math.min(b.y + b.h, o.y + o.h) - Math.max(b.y, o.y) + 20;
      if (ox > 0 && oy > 0) return false;
    }
    return true;
  };
  for (let ring = 0; ring < 18; ring++) {
    const dist = dist0 + ring * 104;
    const steps = 10 + ring * 4;
    for (let k = 0; k < steps; k++) {
      const ang = baseAng + (k / steps) * Math.PI * 2 + ring * 0.41;
      const x = Math.round((parent.x + Math.cos(ang) * dist) * 10) / 10;
      const y = Math.round((parent.y + Math.sin(ang) * dist) * 10) / 10;
      if (Math.abs(x) > 19000 || Math.abs(y) > 19000) continue;
      if (fits(x, y)) return { x, y };
    }
  }
  /* Mapa muy denso: primer anillo libre de nanosegundos (fuera del bucle). */
  for (let ring = 0; ring < 40; ring++) {
    const dist = dist0 + 18 * 104 + ring * 160;
    const x = Math.round((parent.x + Math.cos(baseAng) * dist) * 10) / 10;
    const y = Math.round((parent.y + Math.sin(baseAng) * dist) * 10) / 10;
    if (fits(x, y)) return { x, y };
  }
  return { x: parent.x + 260, y: parent.y };
}

/**
 * Convierte texto pegado con viñetas/tabs/indentación en hijos del nodo
 * `parentId` (o de la raíz si falta) dentro de UN mapa nuevo. Detecta `-`,
 * `*`, `•`, `1.` y anidamiento por tabulaciones/espacios; también texto plano
 * (cada línea un hijo, la indentación anida). Respeta el tope de 80 nodos y
 * despliega la rama destino si estaba plegada. null si no hay nada que añadir.
 */
export function pasteOutlineIntoMap(
  map: EnramadaMap,
  parentId: string | null | undefined,
  text: string,
): PasteResult | null {
  const items = parseOutlineText(text, { plainLinesAsItems: true });
  if (items.length === 0) return null;
  const target = (parentId ? nodeById(map, parentId) : null) ?? rootOf(map);
  if (!target) return null;
  let work = map;
  if (target.collapsed === true) work = setNodeCollapsed(work, target.id, false);
  work = expandAncestors(work, target.id);
  const ids: string[] = [];

  const addTree = (underId: string, item: OutlineItem, depth: number): void => {
    if (work.nodes.length >= ENRAMADA_MAX_NODES || depth > 40) return;
    const parent = nodeById(work, underId);
    if (!parent) return;
    const title = cleanEnramadaTitle(item.title) || ENRAMADA_DEFAULT_TITLE;
    const style: EnramadaNodeStyle = "card";
    const spot = findFreeSpot(work, parent, style);
    const used = new Set(work.nodes.map((n) => n.id));
    let k = work.nodes.length + 1;
    while (used.has(`n${k}`)) k++;
    const created: EnramadaMap["nodes"][number] = {
      id: `n${k}`,
      parentId: underId,
      title,
      style,
      x: spot.x,
      y: spot.y,
      sensation: "none",
    };
    const note = cleanEnramadaNote(item.note);
    if (note) created.note = note;
    work = { ...work, nodes: [...work.nodes, created] };
    ids.push(created.id);
    for (const child of item.children) addTree(created.id, child, depth + 1);
  };
  for (const item of items) addTree(target.id, item, 0);
  if (ids.length === 0) return null;
  return { map: work, added: ids.length, ids };
}

/* ------------------------------------------------------------------ */
/* Detección de formato al importar                                     */
/* ------------------------------------------------------------------ */

/**
 * Importa texto detectando el formato: `.enramada`/JSON (fuente), OPML o
 * Markdown/lista. Lanza `invalid-json`/`invalid-map`/`invalid-opml`/`invalid-text`.
 */
export function importOutlineDoc(text: string, opts: { fileName?: string | null; title?: string } = {}): EnramadaDoc {
  const src = typeof text === "string" ? text : "";
  const trimmed = src.trim();
  if (!trimmed) throw new Error("invalid-text");
  const name = (opts.fileName ?? "").toLowerCase();
  const looksJson = trimmed.startsWith("{") || trimmed.startsWith("[");
  if (looksJson) {
    try {
      return parseEnramadaDoc(src);
    } catch (err) {
      if (name.endsWith(".enramada") || name.endsWith(".json") || !/<opml[\s>]/i.test(src)) {
        if (name.endsWith(".md") || name.endsWith(".markdown") || name.endsWith(".txt")) {
          const md = markdownToDoc(src, { title: opts.title });
          if (md) return md;
        }
        throw err;
      }
    }
  }
  if (name.endsWith(".opml") || name.endsWith(".xml") || isOpmlText(src)) {
    return opmlToDoc(src, { title: opts.title });
  }
  const doc = markdownToDoc(src, { title: opts.title });
  if (!doc) throw new Error("invalid-text");
  return doc;
}
