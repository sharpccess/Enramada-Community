

































import {
  APP_ID,
  DOC_FORMAT,
  DOC_VERSION,
  ENRAMADA_DEFAULT_SEED,
  ENRAMADA_NODE_COLORS,
  cleanEnramadaNote,
  cleanEnramadaTitle,
  docToMap,
  nowIso,
  type EnramadaDoc,
  type EnramadaNode,
} from "./model";
import { recolocar } from "./layout";
import { decodeXmlEntities } from "./textio";

/** Tope duro de nodos por importación (incluye la raíz y una raíz sintética). */
export const IMPORT_FILE_MAX_NODES = 300;

/** Extensiones estrictas de archivo de la FASE 1. */
export const IMPORT_FILE_EXTENSIONS: readonly string[] = [".opml", ".md", ".markdown"];

/** Constantes del vestido automático de vitrina. */
export const IMPORT_FILE_DRESS = {
  theme: "pizarra",
  backdrop: "bubbles",
  style: "medal",
  branchLink: "vine",
  childLink: "nerve",
  layout: "radial",
  spacing: 1.2,
} as const;

export type ImportFileFormat = "opml" | "markdown" | "outline";

export type ImportFileErrorCode =
  | "unsupported-file"
  | "empty-file"
  | "invalid-opml"
  | "invalid-text"
  | "too-many-nodes"
  | "read-failed";

export interface ImportFileErrorInfo {
  fileName?: string;
  /** Nodos detectados (para `too-many-nodes`). */
  count?: number;
  /** Tope aplicable (para `too-many-nodes`). */
  limit?: number;
}

/** Error tipado de importación; `message` es el código estable. */
export class ImportFileError extends Error {
  readonly code: ImportFileErrorCode;
  readonly fileName?: string;
  readonly count?: number;
  readonly limit?: number;

  constructor(code: ImportFileErrorCode, info: ImportFileErrorInfo = {}) {
    super(code);
    this.name = "ImportFileError";
    this.code = code;
    if (info.fileName !== undefined) this.fileName = info.fileName;
    if (info.count !== undefined) this.count = info.count;
    if (info.limit !== undefined) this.limit = info.limit;
    Object.setPrototypeOf(this, ImportFileError.prototype);
  }
}

/** Nodo intermedio común a los tres parsers (título y nota ya limpios). */
export interface ImportFileTreeNode {
  title: string;
  note: string;
  children: ImportFileTreeNode[];
}

export interface ImportFileOptions {
  fileName?: string;
  title?: string;
}

export interface ImportFileResult {
  doc: EnramadaDoc;
  format: ImportFileFormat;
  fileName: string;
  /** Nodos finales del documento (incluye la raíz). */
  nodes: number;
  /** Nodos con nota no vacía. */
  notes: number;
  /** Título de la raíz (igual a `doc.meta.title`). */
  rootTitle: string;
}

/* ------------------------------------------------------------------ */
/* Utilidades de nombre, texto y conteo                                */
/* ------------------------------------------------------------------ */

function normalizeNewlines(s: string): string {
  return s.replace(/\r\n?/g, "\n");
}

/** Extensión en minúsculas (incluye el punto), o "" si no tiene. */
export function importFileExtension(fileName: string | null | undefined): string {
  const base = String(fileName ?? "").trim().replace(/^.*[\\/]/, "");
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot).toLowerCase() : "";
}

/** ¿Extensión estricta de FASE 1 (`.opml`, `.md`, `.markdown`)? */
export function isSupportedImportFileName(fileName: string | null | undefined): boolean {
  return IMPORT_FILE_EXTENSIONS.includes(importFileExtension(fileName));
}






export function isKnownImportFileName(fileName: string | null | undefined): boolean {
  return  /\.(enramada|json|opml|md|markdown|txt|xml)$/i  .test(String(fileName ?? "").trim());
}

/** Nombre sin carpeta ni extensión, con espacios colapsados. */
export function importFileStem(fileName: string | null | undefined): string {
  const base = String(fileName ?? "").trim().replace(/^.*[\\/]/, "");
  if (!base) return "";
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  return stem.replace(/\s+/g, " ").trim();
}

/** Título de una línea (colapsa espacios y respeta el tope del modelo). */
function cleanFlatTitle(raw: unknown): string {
  return cleanEnramadaTitle(String(raw ?? "").replace(/\s+/g, " ").trim());
}

/** Nota: normaliza saltos y aplica el saneo del modelo (colapsa espacios/tabs). */
function cleanImportNote(raw: unknown): string {
  return cleanEnramadaNote(normalizeNewlines(String(raw ?? "")));
}

/** Cuenta todos los nodos del árbol, incluida la raíz. */
export function countImportTreeNodes(root: ImportFileTreeNode | null | undefined): number {
  if (!root) return 0;
  let count = 0;
  const stack: ImportFileTreeNode[] = [root];
  while (stack.length > 0) {
    const cur = stack.pop() as ImportFileTreeNode;
    count++;
    for (const child of cur.children) stack.push(child);
  }
  return count;
}

/* ------------------------------------------------------------------ */
/* OPML: XML estricto propio (sin DOM)                                  */
/* ------------------------------------------------------------------ */

interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

const XML_NAME_RE = /^[A-Za-z_:\u00C0-\uFFFF][A-Za-z0-9_:.\-\u00B7\u00C0-\uFFFF]*$/u;

function xmlLocalName(name: string): string {
  const k = name.indexOf(":");
  return (k >= 0 ? name.slice(k + 1) : name).toLowerCase();
}

function xmlAttrOf(el: XmlNode, names: readonly string[]): string {
  const wanted = new Set(names.map((n) => n.toLowerCase()));
  for (const [k, v] of Object.entries(el.attrs)) {
    if (wanted.has(k.toLowerCase())) return v;
  }
  return "";
}

/**
 * Parser XML estricto y mínimo para OPML. Valida etiquetas balanceadas,
 * atributos con comillas, comentarios/CDATA/PI/DOCTYPE, un único elemento
 * raíz y ausencia de texto no blanco fuera de la raíz. Cualquier violación
 * lanza `ImportFileError("invalid-opml")`.
 */
function parseOpmlXmlStrict(src: string): XmlNode {
  const input = src.replace(/^\uFEFF/, "");
  if (input.includes("\u0000")) throw new ImportFileError("invalid-opml");
  const n = input.length;
  let i = 0;
  const stack: XmlNode[] = [];
  let root: XmlNode | null = null;
  let rootClosed = false;

  const addText = (raw: string): void => {
    if (!raw) return;
    const text = normalizeNewlines(raw);
    if (stack.length > 0) {
      stack[stack.length - 1].text += decodeXmlEntities(text);
      return;
    }
    if (text.trim()) throw new ImportFileError("invalid-opml");
  };

  const skipWs = (): void => {
    while (i < n && /\s/.test(input[i])) i++;
  };

  const readName = (): string => {
    const start = i;
    while (i < n && !/[\s/>]/.test(input[i])) i++;
    const name = input.slice(start, i);
    if (!name || !XML_NAME_RE.test(name)) throw new ImportFileError("invalid-opml");
    return name;
  };

  while (i < n) {
    const lt = input.indexOf("<", i);
    if (lt < 0) {
      addText(input.slice(i));
      i = n;
      break;
    }
    if (lt > i) addText(input.slice(i, lt));
    i = lt;

    if (input.startsWith("<!--", i)) {
      const end = input.indexOf("-->", i + 4);
      if (end < 0) throw new ImportFileError("invalid-opml");
      i = end + 3;
      continue;
    }
    if (input.startsWith("<![CDATA[", i)) {
      const end = input.indexOf("]]>", i + 9);
      if (end < 0 || stack.length === 0) throw new ImportFileError("invalid-opml");
      stack[stack.length - 1].text += normalizeNewlines(input.slice(i + 9, end));
      i = end + 3;
      continue;
    }
    if (input.startsWith("<?", i)) {
      const end = input.indexOf("?>", i + 2);
      if (end < 0) throw new ImportFileError("invalid-opml");
      i = end + 2;
      continue;
    }
    if (/^<!doctype(?:\s|>)/i.test(input.slice(i, i + 20))) {
      i += 9;
      let bracket = 0;
      let quote = "";
      let closed = false;
      while (i < n) {
        const ch = input[i];
        if (quote) {
          if (ch === quote) quote = "";
          i++;
          continue;
        }
        if (ch === '"' || ch === "'") {
          quote = ch;
          i++;
          continue;
        }
        if (ch === "[") bracket++;
        else if (ch === "]") bracket = Math.max(0, bracket - 1);
        else if (ch === ">" && bracket === 0) {
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) throw new ImportFileError("invalid-opml");
      continue;
    }
    if (input.startsWith("</", i)) {
      i += 2;
      skipWs();
      const name = readName();
      skipWs();
      if (i >= n || input[i] !== ">") throw new ImportFileError("invalid-opml");
      i++;
      const open = stack.pop();
      if (!open || open.name !== name) throw new ImportFileError("invalid-opml");
      if (stack.length === 0) rootClosed = true;
      continue;
    }
    if (input[i + 1] === "!") throw new ImportFileError("invalid-opml");

    if (rootClosed) throw new ImportFileError("invalid-opml");
    i++;
    skipWs();
    if (i >= n) throw new ImportFileError("invalid-opml");
    const name = readName();
    const attrs: Record<string, string> = {};
    let selfClosing = false;
    for (;;) {
      skipWs();
      if (i >= n) throw new ImportFileError("invalid-opml");
      if (input[i] === ">") {
        i++;
        break;
      }
      if (input[i] === "/") {
        if (input[i + 1] !== ">") throw new ImportFileError("invalid-opml");
        selfClosing = true;
        i += 2;
        break;
      }
      const attrStart = i;
      while (i < n && !/[\s=/>]/.test(input[i])) i++;
      const attrName = input.slice(attrStart, i);
      if (!attrName || !XML_NAME_RE.test(attrName)) throw new ImportFileError("invalid-opml");
      skipWs();
      if (i >= n || input[i] !== "=") throw new ImportFileError("invalid-opml");
      i++;
      skipWs();
      const quote = input[i];
      if (quote !== '"' && quote !== "'") throw new ImportFileError("invalid-opml");
      i++;
      const endQuote = input.indexOf(quote, i);
      if (endQuote < 0) throw new ImportFileError("invalid-opml");
      const rawVal = input.slice(i, endQuote);
      if (rawVal.includes("<")) throw new ImportFileError("invalid-opml");
      i = endQuote + 1;
      if (Object.prototype.hasOwnProperty.call(attrs, attrName)) throw new ImportFileError("invalid-opml");
      attrs[attrName] = decodeXmlEntities(normalizeNewlines(rawVal));
    }

    const node: XmlNode = { name, attrs, children: [], text: "" };
    if (stack.length === 0) {
      if (root) throw new ImportFileError("invalid-opml");
      root = node;
    } else {
      stack[stack.length - 1].children.push(node);
    }
    if (!selfClosing) stack.push(node);
    else if (stack.length === 0) rootClosed = true;
  }

  if (stack.length > 0) throw new ImportFileError("invalid-opml");
  if (!root) throw new ImportFileError("invalid-opml");
  return root;
}

function buildOpmlOutline(el: XmlNode): ImportFileTreeNode[] {
  const titleAttr = xmlAttrOf(el, ["text", "title", "_text"]);
  const rawTitle = titleAttr || el.text || "";
  let title = cleanFlatTitle(rawTitle);
  let note = cleanImportNote(xmlAttrOf(el, ["_note", "note"]));

  const children: ImportFileTreeNode[] = [];
  const collectChildren = (parent: XmlNode): void => {
    for (const child of parent.children) {
      if (xmlLocalName(child.name) === "outline") children.push(...buildOpmlOutline(child));
      else collectChildren(child);
    }
  };
  collectChildren(el);

  if (!title && note) {
    const firstLine = note.split("\n").find((line) => line.trim()) ?? "";
    title = cleanFlatTitle(firstLine);
  }
  if (!title) {
    /* Un outline sin texto no crea un nodo vacío; sus hijos se promueven. */
    return children;
  }
  return [{ title, note, children }];
}

/** Parser OPML estricto → árbol de nodos con título/nota limpios. */
export function parseOpmlTree(text: string, opts: ImportFileOptions = {}): ImportFileTreeNode {
  const fileName = opts.fileName ?? "";
  const src = String(text ?? "").replace(/^\uFEFF/, "");
  if (!src.trim()) throw new ImportFileError("empty-file", { fileName });

  let rootEl: XmlNode;
  try {
    rootEl = parseOpmlXmlStrict(src);
  } catch (err) {
    if (err instanceof ImportFileError) {
      throw new ImportFileError(err.code, { ...err, fileName: fileName || err.fileName });
    }
    throw new ImportFileError("invalid-opml", { fileName });
  }
  if (xmlLocalName(rootEl.name) !== "opml") throw new ImportFileError("invalid-opml", { fileName });
  const body = rootEl.children.find((child) => xmlLocalName(child.name) === "body");
  if (!body) throw new ImportFileError("invalid-opml", { fileName });

  const head = rootEl.children.find((child) => xmlLocalName(child.name) === "head");
  let headTitle = "";
  if (head) {
    const titleEl = head.children.find((child) => xmlLocalName(child.name) === "title");
    if (titleEl) headTitle = cleanFlatTitle(titleEl.text);
  }

  const top: ImportFileTreeNode[] = [];
  const collectBodyOutlines = (parent: XmlNode): void => {
    for (const child of parent.children) {
      if (xmlLocalName(child.name) === "outline") top.push(...buildOpmlOutline(child));
      else collectBodyOutlines(child);
    }
  };
  collectBodyOutlines(body);
  if (top.length === 0) throw new ImportFileError("invalid-opml", { fileName });

  if (top.length === 1) return top[0];

  /* Varios top-level: raíz sintética para no perder ni aplanar el contenido. */
  const syntheticTitle =
    headTitle ||
    cleanFlatTitle(opts.title ?? "") ||
    cleanFlatTitle(importFileStem(fileName)) ||
    "Mapa";
  return { title: syntheticTitle, note: "", children: top };
}

/* ------------------------------------------------------------------ */
/* Markdown                                                             */
/* ------------------------------------------------------------------ */

interface MdDraftNode {
  title: string;
  noteLines: string[];
  children: MdDraftNode[];
}

function cleanInlineMarkdown(raw: string): string {
  let s = String(raw ?? "");
  s = s.replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/gi, "$1");
  s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  s = s.replace(/`([^`]*)`/g, "$1").replace(/`/g, "");
  s = s.replace(/\*\*|__|~~|\*/g, "");
  s = s.replace(/(^|[\s(])_([^_]+)_(?=$|[\s).,;:!?])/g, "$1$2");
  s = s.replace(/<[^>]+>/g, "");
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!>])/g, "$1");
  return s.replace(/\s+/g, " ").trim();
}

function mdIndentWidth(ws: string): number {
  let width = 0;
  for (const ch of ws) width += ch === "\t" ? 2 : 1;
  return width;
}

function buildMarkdownTree(src: string, opts: ImportFileOptions = {}): ImportFileTreeNode {
  const top: MdDraftNode[] = [];
  const headingStack: Array<{ level: number; node: MdDraftNode }> = [];
  let listStack: Array<{ indent: number; node: MdDraftNode }> = [];
  let currentHeading: MdDraftNode | null = null;
  let lastListTarget: MdDraftNode | null = null;
  let lastListIndent = -1;
  let lastWasList = false;
  let lastBlank = true;
  let orphanLines: string[] = [];
  let sawHeading = false;
  let firstH1: MdDraftNode | null = null;
  let fence = "";
  let fenceLen = 0;
  let fenceLines: string[] = [];
  let fenceTarget: MdDraftNode | null = null;

  const pushNote = (target: MdDraftNode | null, text: string, raw = false): void => {
    const clean = raw ? normalizeNewlines(text).trim() : cleanInlineMarkdown(text);
    if (!clean) return;
    if (target) target.noteLines.push(clean);
    else orphanLines.push(clean);
  };

  const targetForText = (indent: number): MdDraftNode | null => {
    if (lastListTarget && indent > lastListIndent) return lastListTarget;
    if (lastWasList && lastListTarget && !lastBlank) return lastListTarget;
    return currentHeading;
  };

  const resetList = (): void => {
    listStack = [];
    lastListTarget = null;
    lastListIndent = -1;
  };

  const lines = src.split("\n");
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const raw = lines[lineIndex];

    /* Interior de un bloque de código cercado: texto literal como nota. */
    if (fence) {
      const close = new RegExp(`^[ \\t]*${fence === "`" ? "`" : "~"}{${fenceLen},}[ \\t]*$`);
      if (close.test(raw)) {
        if (fenceLines.length > 0) pushNote(fenceTarget, fenceLines.join("\n"), true);
        fence = "";
        fenceLines = [];
        fenceTarget = null;
      } else {
        fenceLines.push(raw.replace(/[ \t]+$/g, ""));
      }
      continue;
    }

    if (!raw.trim()) {
      lastBlank = true;
      continue;
    }

    const leadMatch = /^[ \t]*/.exec(raw);
    const lead = leadMatch ? leadMatch[0] : "";
    const indent = mdIndentWidth(lead);
    const trimmed = raw.trim();

    /* Apertura de bloque de código cercado. */
    const fenceOpen = /^[ \t]{0,3}(`{3,}|~{3,})/.exec(raw);
    if (fenceOpen) {
      const marker = fenceOpen[1];
      fence = marker[0];
      fenceLen = marker.length;
      fenceLines = [];
      const target = targetForText(indent);
      fenceTarget = target;
      if (target !== lastListTarget) resetList();
      lastBlank = false;
      lastWasList = false;
      continue;
    }

    /* Encabezados ATX (`#` … `######`). */
    const heading = /^[ \t]{0,3}(#{1,6})[ \t]+(.*)$/.exec(raw);
    if (heading) {
      const level = heading[1].length;
      const titleText = cleanInlineMarkdown(heading[2].replace(/[ \t]+#+[ \t]*$/, "").trim());
      const title = cleanFlatTitle(titleText);
      if (!title) {
        lastBlank = false;
        continue;
      }
      while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= level) headingStack.pop();
      const node: MdDraftNode = { title, noteLines: [], children: [] };
      if (headingStack.length > 0) headingStack[headingStack.length - 1].node.children.push(node);
      else top.push(node);
      headingStack.push({ level, node });
      currentHeading = node;
      sawHeading = true;
      if (level === 1 && !firstH1) firstH1 = node;
      resetList();
      lastBlank = false;
      lastWasList = false;
      continue;
    }

    /* Listas con viñeta o numeradas (con anidamiento por sangría). */
    const list = /^([ \t]*)([-*+]|\d+[.)]|•|·)[ \t]+(.*)$/.exec(raw);
    if (list) {
      const itemIndent = mdIndentWidth(list[1]);
      let itemText = list[3].replace(/^\[[ xX]\][ \t]+/, "");
      itemText = cleanInlineMarkdown(itemText);
      const title = cleanFlatTitle(itemText);
      if (!title) {
        lastBlank = false;
        continue;
      }
      while (listStack.length > 0 && listStack[listStack.length - 1].indent >= itemIndent) listStack.pop();
      const parent: MdDraftNode | null =
        listStack.length > 0 ? listStack[listStack.length - 1].node : currentHeading;
      const node: MdDraftNode = { title, noteLines: [], children: [] };
      if (parent) parent.children.push(node);
      else top.push(node);
      listStack.push({ indent: itemIndent, node });
      lastListTarget = node;
      lastListIndent = itemIndent;
      lastWasList = true;
      lastBlank = false;
      continue;
    }

    /* Regla horizontal: no es contenido. */
    if (/^(?:[-*_][ \t]*){3,}$/.test(trimmed)) {
      lastBlank = false;
      continue;
    }
    /* Comentario HTML de una línea. */
    if (/^<!--.*-->$/.test(trimmed)) {
      lastBlank = false;
      continue;
    }

    let body = trimmed;
    if (body.startsWith(">")) body = body.slice(1).replace(/^\s?/, "");
    const target = targetForText(indent);
    const clean = cleanInlineMarkdown(body);
    if (!clean) {
      lastBlank = false;
      continue;
    }
    pushNote(target, body);
    if (target && target === lastListTarget) {
      /* Continuación (indentada o perezosa) del elemento de lista. */
    } else {
      resetList();
    }
    lastBlank = false;
    lastWasList = false;
  }

  if (fenceLines.length > 0) pushNote(fenceTarget, fenceLines.join("\n"), true);

  const docTitle =
    cleanFlatTitle(opts.title ?? "") ||
    cleanFlatTitle(importFileStem(opts.fileName ?? ""));

  let rootDraft: MdDraftNode;

  if (sawHeading) {
    if (firstH1) {
      rootDraft = firstH1;
      const others = top.filter((node) => node !== firstH1);
      if (others.length > 0) rootDraft.children.push(...others);
      if (orphanLines.length > 0) rootDraft.noteLines = orphanLines.concat(rootDraft.noteLines);
      orphanLines = [];
    } else if (docTitle) {
      rootDraft = { title: docTitle, noteLines: orphanLines, children: top };
      orphanLines = [];
    } else if (top.length > 0) {
      rootDraft = top[0];
      if (top.length > 1) rootDraft.children.push(...top.slice(1));
      if (orphanLines.length > 0) rootDraft.noteLines = orphanLines.concat(rootDraft.noteLines);
      orphanLines = [];
    } else {
      throw new ImportFileError("invalid-text", { fileName: opts.fileName ?? "" });
    }
  } else {
    /* Sin encabezados: listas y, si no hay, líneas de texto como elementos. */
    if (top.length === 0 && orphanLines.length > 0) {
      const plain = orphanLines.flatMap((block) => block.split("\n")).map(cleanFlatTitle).filter(Boolean);
      for (const lineTitle of plain) {
        top.push({ title: lineTitle, noteLines: [], children: [] });
      }
      orphanLines = [];
    }
    if (top.length === 0) {
      throw new ImportFileError("invalid-text", { fileName: opts.fileName ?? "" });
    }
    if (docTitle) {
      rootDraft = { title: docTitle, noteLines: orphanLines, children: top };
      orphanLines = [];
    } else {
      rootDraft = top[0];
      if (top.length > 1) rootDraft.children.push(...top.slice(1));
      if (orphanLines.length > 0) rootDraft.noteLines = orphanLines.concat(rootDraft.noteLines);
      orphanLines = [];
    }
  }

  const convert = (node: MdDraftNode): ImportFileTreeNode | null => {
    const title = cleanFlatTitle(node.title);
    if (!title) return null;
    const children: ImportFileTreeNode[] = [];
    for (const child of node.children) {
      const converted = convert(child);
      if (converted) children.push(converted);
    }
    return { title, note: cleanImportNote(node.noteLines.join("\n")), children };
  };
  const tree = convert(rootDraft);
  if (!tree) throw new ImportFileError("invalid-text", { fileName: opts.fileName ?? "" });
  return tree;
}

/** Parser Markdown estricto → árbol de nodos con título/nota limpios. */
export function parseMarkdownTree(text: string, opts: ImportFileOptions = {}): ImportFileTreeNode {
  const fileName = opts.fileName ?? "";
  const src = normalizeNewlines(String(text ?? "").replace(/^\uFEFF/, ""));
  if (!src.trim()) throw new ImportFileError("empty-file", { fileName });
  return buildMarkdownTree(src, opts);
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

/**
 * Parsea el esquema pegado con el mismo formato que `enr_public_outline_agent`:
 * primera línea no vacía = raíz, tabulador = 2 espacios, prefijos `#`, `-`,
 * `*`, `•`, `·`, `1.`/`1)` recortados una vez. No crea nodos vacíos.
 */
export function parseOutlineTree(text: string, opts: ImportFileOptions = {}): ImportFileTreeNode {
  const fileName = opts.fileName ?? "";
  const src = normalizeNewlines(String(text ?? "").replace(/^\uFEFF/, ""));
  if (!src.trim()) throw new ImportFileError("empty-file", { fileName });

  const lines: Array<{ indent: number; text: string }> = [];
  for (const raw of src.split("\n")) {
    if (raw.trim() === "") continue;
    const match = /^([ \t]*)(.*)$/.exec(raw);
    const lead = match ? match[1] : "";
    const rest = match ? match[2] : raw;
    const indent = lead.replace(/\t/g, "  ").length;
    const cleaned = cleanFlatTitle(
      rest.trim().replace(/^(?:#{1,6}\s+|[-*•·]\s+|\d+[.)]\s+)/u, ""),
    );
    if (!cleaned) continue;
    lines.push({ indent, text: cleaned });
  }
  if (lines.length === 0) throw new ImportFileError("invalid-text", { fileName });
  if (lines.length > IMPORT_FILE_MAX_NODES) {
    throw new ImportFileError("too-many-nodes", {
      fileName,
      count: lines.length,
      limit: IMPORT_FILE_MAX_NODES,
    });
  }

  const root: ImportFileTreeNode = { title: lines[0].text, note: "", children: [] };
  const stack: Array<{ indent: number; node: ImportFileTreeNode }> = [{ indent: -1, node: root }];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    while (stack.length > 1 && line.indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    const node: ImportFileTreeNode = { title: line.text, note: "", children: [] };
    parent.children.push(node);
    stack.push({ indent: line.indent, node });
  }
  return root;
}

/* ------------------------------------------------------------------ */
/* Árbol → documento Enramada con vestido de vitrina                   */
/* ------------------------------------------------------------------ */

function sanitizeImportTree(
  node: ImportFileTreeNode,
  depth = 0,
): ImportFileTreeNode | null {
  if (!node || depth > 1000) return null;
  const title = cleanFlatTitle(node.title);
  if (!title) return null;
  const children: ImportFileTreeNode[] = [];
  for (const child of node.children) {
    const clean = sanitizeImportTree(child, depth + 1);
    if (clean) children.push(clean);
  }
  return { title, note: cleanImportNote(node.note), children };
}

function dressImportTree(
  input: ImportFileTreeNode,
  info: { format: ImportFileFormat; fileName: string },
): ImportFileResult {
  const rawCount = countImportTreeNodes(input);
  if (rawCount === 0) {
    throw new ImportFileError(info.format === "opml" ? "invalid-opml" : "invalid-text", {
      fileName: info.fileName,
    });
  }
  if (rawCount > IMPORT_FILE_MAX_NODES) {
    throw new ImportFileError("too-many-nodes", {
      fileName: info.fileName,
      count: rawCount,
      limit: IMPORT_FILE_MAX_NODES,
    });
  }
  const root = sanitizeImportTree(input);
  if (!root) {
    throw new ImportFileError(info.format === "opml" ? "invalid-opml" : "invalid-text", {
      fileName: info.fileName,
    });
  }
  const total = countImportTreeNodes(root);
  if (total > IMPORT_FILE_MAX_NODES) {
    throw new ImportFileError("too-many-nodes", {
      fileName: info.fileName,
      count: total,
      limit: IMPORT_FILE_MAX_NODES,
    });
  }

  const palette = ENRAMADA_NODE_COLORS.filter((color) => color !== "#8d8d86");
  const nodes: EnramadaNode[] = [];
  let sequence = 0;

  const visit = (
    item: ImportFileTreeNode,
    parentId: string | null,
    depth: number,
    branchIndex: number,
  ): void => {
    const id = parentId === null ? "raiz" : `n${++sequence}`;
    const title = parentId === null ? item.title.slice(0, 160) : item.title;
    const node: EnramadaNode = {
      id,
      parentId,
      title,
      style: IMPORT_FILE_DRESS.style,
      x: 0,
      y: 0,
    };
    if (item.note) node.note = item.note;
    if (parentId !== null) {
      node.route = "curve";
      node.link = depth <= 1 ? IMPORT_FILE_DRESS.branchLink : IMPORT_FILE_DRESS.childLink;
      if (depth === 1) node.color = palette[branchIndex % palette.length];
    }
    nodes.push(node);
    item.children.forEach((child, index) => {
      visit(child, id, depth + 1, depth === 0 ? index : branchIndex);
    });
  };
  visit(root, null, 0, 0);

  const rootTitle = nodes[0]?.title ?? root.title;
  const now = nowIso();
  const base: EnramadaDoc = {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta: {
      title: rootTitle.slice(0, 160),
      created: now,
      modified: now,
      app: APP_ID,
    },
    theme: IMPORT_FILE_DRESS.theme,
    seed: ENRAMADA_DEFAULT_SEED,
    nodes,
    backdrop: IMPORT_FILE_DRESS.backdrop,
    colorCascade: true,
  };
  const laid = recolocar(docToMap(base), IMPORT_FILE_DRESS.layout, {
    all: true,
    curveEdges: true,
    spacing: IMPORT_FILE_DRESS.spacing,
  });
  const doc: EnramadaDoc = { ...base, nodes: laid.nodes };
  const notes = doc.nodes.filter((node) => !!node.note).length;
  return {
    doc,
    format: info.format,
    fileName: info.fileName,
    nodes: doc.nodes.length,
    notes,
    rootTitle,
  };
}

/* ------------------------------------------------------------------ */
/* Entradas públicas                                                    */
/* ------------------------------------------------------------------ */

/**
 * Importa texto de un archivo `.opml`, `.md` o `.markdown` (la extensión
 * decide el parser; sin extensión se detecta OPML por contenido y si no es
 * Markdown). Lanza `ImportFileError` con códigos claros y es atómico.
 */
export function importFileFromText(text: string, opts: ImportFileOptions = {}): ImportFileResult {
  const fileName = opts.fileName ?? "";
  const ext = importFileExtension(fileName);
  const raw = String(text ?? "");
  const src = raw.replace(/^\uFEFF/, "");

  let format: ImportFileFormat;
  if (ext === ".opml") format = "opml";
  else if (ext === ".md" || ext === ".markdown") format = "markdown";
  else if (ext === "") format = /<opml[\s>]/i.test(src) ? "opml" : "markdown";
  else throw new ImportFileError("unsupported-file", { fileName });

  if (!src.trim()) throw new ImportFileError("empty-file", { fileName });

  const tree = format === "opml" ? parseOpmlTree(src, opts) : parseMarkdownTree(src, opts);
  return dressImportTree(tree, { format, fileName });
}


export function importPastedOutline(text: string, opts: ImportFileOptions = {}): ImportFileResult {
  const fileName = opts.fileName ?? "";
  const src = String(text ?? "").replace(/^\uFEFF/, "");
  if (!src.trim()) throw new ImportFileError("empty-file", { fileName });
  const tree = parseOutlineTree(src, opts);
  return dressImportTree(tree, { format: "outline", fileName });
}
