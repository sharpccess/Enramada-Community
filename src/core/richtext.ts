/**
 * Tropikal Enramada — Notas ricas (Tropikal Text embebido): núcleo PURO.
 *
 * Sin DOM ni React: parser HTML tolerante + saneado por allowlist estricta,
 * conversión a texto plano, markdown mínimo → HTML rico (párrafos, **negrita**,
 * *cursiva*, ~~tachado~~, `código`, listas `- `, checklists `- [ ]`/`- [x]`,
 * citas `> `, vallas ``` ```, encabezados `## `/`### ` y enlaces
 * `[texto](https://…)`), HTML rico → markdown, conteo de palabras/caracteres,
 * contenido y extracto. Todo determinista y tolerante a basura/HTML roto.
 */

/** Tope duro de salida del saneador (caracteres). */
export const RICH_MAX_HTML = 120_000;
/** Tope de entrada que se procesa (el resto se ignora). */
export const RICH_MAX_INPUT = 2_000_000;
/** Profundidad máxima de anidamiento de etiquetas permitidas. */
export const RICH_MAX_DEPTH = 32;

/** Etiquetas permitidas (allowlist estricta). */
export const RICH_ALLOWED_TAGS = [
  "p", "br", "strong", "em", "u", "s", "ul", "ol", "li", "h2", "h3",
  "blockquote", "code", "pre", "a", "img", "table", "thead", "tbody", "tr",
  "th", "td", "div", "span", "input",
] as const;

/** Clases permitidas en `div`/`span` (lista cerrada). */
export const RICH_ALLOWED_CLASSES = [
  "rich-note", "rich-mark", "rich-task", "rich-task-done", "rich-check", "rich-hl",
] as const;

const ALLOWED_SET = new Set<string>(RICH_ALLOWED_TAGS);
const ALLOWED_CLASS_SET = new Set<string>(RICH_ALLOWED_CLASSES);
const VOID_TAGS = new Set<string>(["br", "img", "input"]);
const DROP_TAGS = new Set<string>([
  "script", "style", "iframe", "object", "embed", "noscript", "template", "svg",
  "math", "textarea", "select", "title", "head", "frameset", "frame", "applet",
  "canvas", "noembed", "noframes", "xmp",
]);
/** Descartadas que no tienen cuerpo (no se busca su cierre). */
const DROP_VOID = new Set<string>(["embed", "frame", "base", "link", "meta", "param", "source", "track", "area", "col"]);

export interface RichStats {
  /** Palabras (tokens con al menos una letra o dígito). */
  words: number;
  /** Caracteres del texto plano sin contar saltos de línea. */
  chars: number;
}

/* ------------------------------------------------------------------ */
/* Árbol interno                                                       */
/* ------------------------------------------------------------------ */

interface RichTextNode {
  type: "text";
  text: string;
}

interface RichElementNode {
  type: "el";
  tag: string;
  attrs: Record<string, string>;
  children: RichNode[];
}

type RichNode = RichTextNode | RichElementNode;

/* ------------------------------------------------------------------ */
/* Entidades HTML                                                      */
/* ------------------------------------------------------------------ */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0",
  colon: ":", tab: "\t", newline: "\n", sol: "/", lpar: "(", rpar: ")",
  copy: "©", reg: "®", trade: "™", deg: "°", middot: "·", bull: "•",
  hellip: "…", mdash: "—", ndash: "–", laquo: "«", raquo: "»",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  times: "×", divide: "÷", plusmn: "±", euro: "€", pound: "£", yen: "¥", cent: "¢",
  sect: "§", para: "¶", iexcl: "¡", iquest: "¿",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", Uuml: "Ü",
  agrave: "à", egrave: "è", igrave: "ì", ograve: "ò", ugrave: "ù",
  acirc: "â", ecirc: "ê", icirc: "î", ocirc: "ô", ucirc: "û",
  auml: "ä", euml: "ë", iuml: "ï", ouml: "ö",
  ccedil: "ç", Ccedil: "Ç", szlig: "ß",
  frac12: "½", frac14: "¼", frac34: "¾", sup2: "²", sup3: "³", ordf: "ª", ordm: "º",
};

/** Decodifica entidades numéricas y un subconjunto de nombradas (con `;`). */
function decodeEntities(input: string): string {
  if (!input || input.indexOf("&") === -1) return input;
  return input.replace(/&(#[xX][0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-zA-Z][a-zA-Z0-9]{1,31});/g, (m, body: string) => {
    if (body.charCodeAt(0) === 35) {
      const hex = body.charCodeAt(1) === 120 || body.charCodeAt(1) === 88;
      const cp = parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return "";
      return String.fromCodePoint(cp);
    }
    const named = NAMED_ENTITIES[body];
    return named !== undefined ? named : m;
  });
}

/* ------------------------------------------------------------------ */
/* URLs seguras                                                        */
/* ------------------------------------------------------------------ */

const CTRL_RE = /[\u0000-\u001F\u007F]/;
const HTTP_URL_RE = /^https?:\/\/[^\s/?#]+[^\s]*$/i;
const MAILTO_RE = /^mailto:[^\s]+$/i;
const DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/]+={0,2}$/i;

/** `href` permitido: sólo `http(s)://…` con host o `mailto:…` (sin controles ni espacios). */
export function isSafeRichHref(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const url = raw.trim();
  if (!url || url.length > 2048 || CTRL_RE.test(url)) return false;
  if (MAILTO_RE.test(url)) return true;
  return HTTP_URL_RE.test(url);
}

/**
 * `src` de imagen permitido: `http(s)://…` o `data:image/<raster>;base64,…`
 * (se excluye `image/svg+xml` y cualquier `data:` que no sea imagen raster).
 */
export function isSafeRichImageSrc(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const src = raw.trim();
  if (!src || src.length > RICH_MAX_HTML || CTRL_RE.test(src)) return false;
  if (HTTP_URL_RE.test(src)) return true;
  return DATA_IMAGE_RE.test(src);
}

/* ------------------------------------------------------------------ */
/* Utilidades de escaneo                                               */
/* ------------------------------------------------------------------ */

function isAsciiLetter(code: number): boolean {
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isSpaceCode(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 12 || code === 13;
}

const NAME_CHAR_RE = /[a-zA-Z0-9:-]/;

function normalizeRaw(html: unknown): string {
  let s = typeof html === "string" ? html : "";
  if (s.length > RICH_MAX_INPUT) s = s.slice(0, RICH_MAX_INPUT);
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

/** Índice del `>` que cierra una etiqueta desde `from`, respetando comillas; -1 si no hay. */
function findTagEnd(src: string, from: number): number {
  let quote = 0;
  for (let i = from; i < src.length; i++) {
    const c = src.charCodeAt(i);
    if (quote) {
      if (c === quote) quote = 0;
      continue;
    }
    if (c === 34 || c === 39) { quote = c; continue; }
    if (c === 62) return i;
  }
  return -1;
}

function isSelfClosedAt(src: string, from: number, gt: number): boolean {
  let k = gt - 1;
  while (k >= from && isSpaceCode(src.charCodeAt(k))) k--;
  return k >= from && src.charCodeAt(k) === 47;
}

interface RawAttr { name: string; value: string; }
interface TagRead { attrs: RawAttr[]; selfClose: boolean; end: number; }

/** Lee atributos de una etiqueta de apertura desde `pos` (tras el nombre). `null` si está rota. */
function readOpenTag(src: string, pos: number): TagRead | null {
  const len = src.length;
  const attrs: RawAttr[] = [];
  let i = pos;
  while (i < len) {
    const c = src.charCodeAt(i);
    if (isSpaceCode(c)) { i++; continue; }
    if (c === 62) return { attrs, selfClose: false, end: i + 1 };
    if (c === 47) {
      if (src.charCodeAt(i + 1) === 62) return { attrs, selfClose: true, end: i + 2 };
      i++;
      continue;
    }
    const nameStart = i;
    while (i < len) {
      const ch = src.charCodeAt(i);
      if (isSpaceCode(ch) || ch === 61 || ch === 62 || ch === 47 || ch === 34 || ch === 39) break;
      i++;
    }
    const name = src.slice(nameStart, i).toLowerCase();
    if (!name) { i++; continue; }
    let j = i;
    while (j < len && isSpaceCode(src.charCodeAt(j))) j++;
    let value = "";
    if (src.charCodeAt(j) === 61) {
      j++;
      while (j < len && isSpaceCode(src.charCodeAt(j))) j++;
      const q = src.charCodeAt(j);
      if (q === 34 || q === 39) {
        const endQ = src.indexOf(q === 34 ? '"' : "'", j + 1);
        if (endQ === -1) return null;
        value = src.slice(j + 1, endQ);
        j = endQ + 1;
      } else {
        const valStart = j;
        while (j < len) {
          const ch = src.charCodeAt(j);
          if (isSpaceCode(ch) || ch === 62) break;
          j++;
        }
        value = src.slice(valStart, j);
      }
      i = j;
    }
    attrs.push({ name, value });
    if (attrs.length > 64) return null;
  }
  return null;
}

/** Salta el cuerpo de un elemento descartado (script/style/iframe/svg…) con su cierre. */
function skipDropped(src: string, from: number, name: string): number {
  const len = src.length;
  let depth = 1;
  let i = from;
  while (i < len) {
    const lt = src.indexOf("<", i);
    if (lt === -1) return len;
    const isClose = src.charCodeAt(lt + 1) === 47;
    const nameStart = isClose ? lt + 2 : lt + 1;
    const cand = src.slice(nameStart, nameStart + name.length).toLowerCase();
    if (cand === name) {
      const after = nameStart + name.length;
      const boundary = after >= len || src.charCodeAt(after) === 62 || src.charCodeAt(after) === 47 || isSpaceCode(src.charCodeAt(after));
      if (boundary) {
        if (isClose) {
          depth--;
          const gt = src.indexOf(">", after);
          const next = gt === -1 ? len : gt + 1;
          if (depth <= 0) return next;
          i = next;
          continue;
        }
        const gt = findTagEnd(src, after);
        if (gt === -1) return len;
        if (!isSelfClosedAt(src, after, gt)) depth++;
        i = gt + 1;
        continue;
      }
    }
    i = lt + 1;
  }
  return len;
}

function cleanClass(value: string): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tok of value.toLowerCase().split(/\s+/)) {
    if (!tok) continue;
    if (ALLOWED_CLASS_SET.has(tok) && !seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
      if (out.length >= 6) break;
    }
  }
  return out.join(" ");
}

/** Cierra etiquetas abiertas hasta la primera de `targets` (si no hay barrera antes). */
function closeOpen(stack: RichElementNode[], targets: string[], barriers: string[]): void {
  for (let k = stack.length - 1; k >= 1; k--) {
    const t = stack[k].tag;
    if (targets.indexOf(t) !== -1) { stack.length = k; return; }
    if (barriers.indexOf(t) !== -1) return;
  }
}

const BLOCK_BARRIERS = ["div", "li", "blockquote", "table", "ul", "ol", "h2", "h3", "pre", "td", "th"];

function autoClose(stack: RichElementNode[], tag: string): void {
  if (tag === "li") {
    closeOpen(stack, ["li"], ["ul", "ol"]);
    return;
  }
  if (tag === "tr") {
    closeOpen(stack, ["tr", "td", "th"], ["table", "thead", "tbody"]);
    return;
  }
  if (tag === "td" || tag === "th") {
    closeOpen(stack, ["td", "th"], ["tr", "table", "thead", "tbody"]);
    return;
  }
  if (tag === "thead" || tag === "tbody") {
    closeOpen(stack, ["thead", "tbody", "tr", "td", "th"], ["table"]);
    return;
  }
  if (tag === "p" || tag === "div" || tag === "h2" || tag === "h3" || tag === "ul" || tag === "ol" || tag === "blockquote" || tag === "pre" || tag === "table") {
    closeOpen(stack, ["p"], BLOCK_BARRIERS);
  }
}

/* ------------------------------------------------------------------ */
/* Parser HTML tolerante → árbol ya saneado                            */
/* ------------------------------------------------------------------ */

function parseRichNodes(html: unknown): RichNode[] {
  const src = normalizeRaw(html);
  const len = src.length;
  const root: RichElementNode = { type: "el", tag: "#root", attrs: {}, children: [] };
  const stack: RichElementNode[] = [root];
  const top = (): RichElementNode => stack[stack.length - 1];

  const pushText = (raw: string): void => {
    if (!raw) return;
    const parent = top();
    const last = parent.children[parent.children.length - 1];
    if (last && last.type === "text") last.text += raw;
    else parent.children.push({ type: "text", text: raw });
  };

  let i = 0;
  while (i < len) {
    const lt = src.indexOf("<", i);
    if (lt === -1) { pushText(src.slice(i)); break; }
    if (lt > i) pushText(src.slice(i, lt));

    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }
    const nc = src.charCodeAt(lt + 1);
    if (nc === 33 || nc === 63) {
      // <!DOCTYPE …>, <![CDATA[…]]>, <?…?>
      const end = src.indexOf(">", lt + 2);
      i = end === -1 ? len : end + 1;
      continue;
    }
    if (nc === 47) {
      // etiqueta de cierre
      let j = lt + 2;
      while (j < len && isSpaceCode(src.charCodeAt(j))) j++;
      if (!isAsciiLetter(src.charCodeAt(j))) { pushText("<"); i = lt + 1; continue; }
      const nameStart = j;
      while (j < len && NAME_CHAR_RE.test(src[j])) j++;
      const name = src.slice(nameStart, j).toLowerCase();
      const gt = src.indexOf(">", j);
      i = gt === -1 ? len : gt + 1;
      if (name === "br") { top().children.push({ type: "el", tag: "br", attrs: {}, children: [] }); continue; }
      for (let k = stack.length - 1; k >= 1; k--) {
        if (stack[k].tag === name) { stack.length = k; break; }
      }
      continue;
    }
    if (!isAsciiLetter(nc)) {
      pushText("<");
      i = lt + 1;
      continue;
    }

    let j = lt + 1;
    while (j < len && NAME_CHAR_RE.test(src[j])) j++;
    const name = src.slice(lt + 1, j).toLowerCase();

    if (DROP_TAGS.has(name)) {
      const gt = findTagEnd(src, j);
      if (gt === -1) { i = len; continue; }
      if (DROP_VOID.has(name) || isSelfClosedAt(src, j, gt)) { i = gt + 1; continue; }
      i = skipDropped(src, gt + 1, name);
      continue;
    }

    const tagRead = readOpenTag(src, j);
    if (!tagRead) { i = len; break; }
    i = tagRead.end;

    if (!ALLOWED_SET.has(name)) continue; // etiqueta desconocida: se desenvuelve

    const rawAttrs = new Map<string, string>();
    for (const a of tagRead.attrs) {
      if (!rawAttrs.has(a.name)) rawAttrs.set(a.name, decodeEntities(a.value));
    }
    const attrs: Record<string, string> = {};
    if (name === "a") {
      const href = rawAttrs.get("href");
      if (!href || !isSafeRichHref(href)) continue; // sin href seguro: se desenvuelve
      attrs.href = href.trim();
      attrs.target = "_blank";
      attrs.rel = "noopener noreferrer";
    } else if (name === "img") {
      const srcAttr = rawAttrs.get("src");
      if (!srcAttr || !isSafeRichImageSrc(srcAttr)) continue; // sin src seguro: se descarta
      attrs.src = srcAttr.trim();
    } else if (name === "input") {
      const type = (rawAttrs.get("type") ?? "").trim().toLowerCase();
      if (type !== "checkbox") continue; // sólo checkbox
      attrs.type = "checkbox";
      attrs.disabled = "disabled";
      if (rawAttrs.has("checked")) attrs.checked = "checked";
    } else if (name === "div" || name === "span") {
      const cls = cleanClass(rawAttrs.get("class") ?? "");
      if (cls) attrs.class = cls;
    }
    // Resto de etiquetas permitidas: sin atributos (on*, style, etc. fuera).

    const el: RichElementNode = { type: "el", tag: name, attrs, children: [] };
    if (VOID_TAGS.has(name)) {
      top().children.push(el);
      continue;
    }
    if (tagRead.selfClose) {
      top().children.push(el);
      continue;
    }
    autoClose(stack, name);
    if (stack.length - 1 >= RICH_MAX_DEPTH) continue; // demasiado profundo: se desenvuelve
    top().children.push(el);
    stack.push(el);
  }
  return root.children;
}

/* ------------------------------------------------------------------ */
/* Serialización segura                                                */
/* ------------------------------------------------------------------ */

/** Escapa texto conservando entidades ya bien formadas (no las duplica). */
function escapeTextHtml(s: string): string {
  return s
    .replace(/&(?!#\d{1,7};|#[xX][0-9a-fA-F]{1,6};|[a-zA-Z][a-zA-Z0-9]{1,31};)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeAttrHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function openTagHtml(el: RichElementNode): string {
  const tag = el.tag;
  if (tag === "a") {
    return `<a href="${escapeAttrHtml(el.attrs.href ?? "")}" target="_blank" rel="noopener noreferrer">`;
  }
  if (tag === "img") return `<img src="${escapeAttrHtml(el.attrs.src ?? "")}">`;
  if (tag === "input") return `<input type="checkbox" disabled${el.attrs.checked ? " checked" : ""}>`;
  if (tag === "div" || tag === "span") {
    const cls = el.attrs.class ? ` class="${escapeAttrHtml(el.attrs.class)}"` : "";
    return `<${tag}${cls}>`;
  }
  return `<${tag}>`;
}

/** Recorta texto ya escapado sin partir una entidad `&…;` ni un par surrogado. */
function cutEncoded(encoded: string, room: number): string {
  if (room <= 0) return "";
  if (encoded.length <= room) return encoded;
  let cut = room;
  const amp = encoded.lastIndexOf("&", cut - 1);
  const semi = encoded.lastIndexOf(";", cut - 1);
  if (amp > semi) cut = amp;
  if (cut > 0 && cut < encoded.length) {
    const prev = encoded.charCodeAt(cut - 1);
    const next = encoded.charCodeAt(cut);
    if (prev >= 0xd800 && prev <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) cut--;
  }
  return encoded.slice(0, cut);
}

/** Serializa el árbol con tope duro `maxLen`, cerrando siempre las etiquetas abiertas. */
function serializeRich(nodes: RichNode[], maxLen: number): string {
  let out = "";
  let stopped = false;
  const closers: string[] = [];
  const closersLen = (): number => {
    let n = 0;
    for (const c of closers) n += c.length;
    return n;
  };
  const walk = (list: RichNode[]): void => {
    for (const n of list) {
      if (stopped) return;
      if (n.type === "text") {
        const t = escapeTextHtml(n.text);
        const room = maxLen - out.length - closersLen();
        if (t.length <= room) { out += t; continue; }
        if (room > 0) out += cutEncoded(t, room);
        stopped = true;
        return;
      }
      const open = openTagHtml(n);
      const isVoid = VOID_TAGS.has(n.tag);
      const close = isVoid ? "" : `</${n.tag}>`;
      const room = maxLen - out.length - closersLen() - close.length;
      if (open.length > room) { stopped = true; return; }
      out += open;
      if (isVoid) continue;
      closers.push(close);
      walk(n.children);
      closers.pop();
      out += close;
    }
  };
  walk(nodes);
  return out;
}

/**
 * Sanea HTML rico con allowlist estricta:
 *  - `p, br, strong, em, u, s, ul, ol, li, h2, h3, blockquote, code, pre`
 *  - `a[href http/https/mailto]` (se añade `target="_blank"` + `rel="noopener noreferrer"`)
 *  - `img[src http(s) o data:image/<raster>;base64]`
 *  - `table, thead, tbody, tr, th, td`
 *  - `div, span` con clase de `RICH_ALLOWED_CLASSES`
 *  - `input[type=checkbox]` siempre `disabled` (y `checked` si lo estaba)
 * Elimina script/style/iframe/svg… con su contenido, atributos `on*`, `style`,
 * URLs `javascript:`/`data:` no permitidas, comentarios y etiquetas desconocidas
 * (estas se desenvuelven conservando su texto). Escapa atributos y texto, y
 * limita la salida a `RICH_MAX_HTML` (≈120k) cerrando las etiquetas abiertas.
 */
export function sanitizeRichHtml(html: string): string {
  return serializeRich(parseRichNodes(html), RICH_MAX_HTML);
}

/* ------------------------------------------------------------------ */
/* HTML → texto plano                                                  */
/* ------------------------------------------------------------------ */

const PLAIN_BLOCK = new Set<string>([
  "p", "div", "h2", "h3", "ul", "ol", "li", "blockquote", "pre", "table",
  "thead", "tbody", "tr", "td", "th",
]);
const PLAIN_NEWLINE = new Set<string>([
  "p", "div", "h2", "h3", "ul", "ol", "li", "blockquote", "pre", "table",
  "thead", "tbody", "tr",
]);

function isBlockNode(n: RichNode | undefined): boolean {
  return !!n && n.type === "el" && PLAIN_BLOCK.has(n.tag);
}

/**
 * Texto plano legible desde HTML rico (tolerante): saltos de línea entre
 * bloques, `<br>` como salto, celdas separadas por espacio, entidades
 * decodificadas, `pre` con sus espacios y sin marcadores de checkbox.
 */
export function htmlToPlain(html: string): string {
  const tree = parseRichNodes(html);
  let out = "";

  const walk = (nodes: RichNode[], inPre: boolean): void => {
    for (let idx = 0; idx < nodes.length; idx++) {
      const n = nodes[idx];
      if (n.type === "text") {
        const decoded = decodeEntities(n.text).replace(/\u00A0/g, " ");
        if (inPre) { out += decoded; continue; }
        if (!decoded.trim()) {
          if (isBlockNode(nodes[idx - 1]) || isBlockNode(nodes[idx + 1])) continue;
          if (idx === 0 || idx === nodes.length - 1) continue;
          out += " ";
          continue;
        }
        let t = decoded.replace(/[ \t\n\r\f]+/g, " ");
        if (t.startsWith(" ") && (out === "" || out.endsWith("\n"))) t = t.replace(/^ +/, "");
        if (t.endsWith(" ") && isBlockNode(nodes[idx + 1])) t = t.replace(/ +$/, "");
        if (t) out += t;
        continue;
      }
      const tag = n.tag;
      if (tag === "br") { out += "\n"; continue; }
      if (tag === "img" || tag === "input") continue;
      const newline = PLAIN_NEWLINE.has(tag);
      if (newline && out !== "" && !out.endsWith("\n")) out += "\n";
      walk(n.children, inPre || tag === "pre");
      if (newline && out !== "" && !out.endsWith("\n")) out += "\n";
      if ((tag === "td" || tag === "th") && out !== "" && !out.endsWith("\n") && !out.endsWith(" ")) out += " ";
    }
  };
  walk(tree, false);

  const lines = out.split("\n").map((l) => l.replace(/[ \t]+$/g, ""));
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "").replace(/\n+$/, "");
}

/* ------------------------------------------------------------------ */
/* Métricas y extracto                                                 */
/* ------------------------------------------------------------------ */

/** Palabras y caracteres del texto plano de un HTML rico. */
export function richTextStats(html: string): RichStats {
  const plain = htmlToPlain(html);
  let words = 0;
  if (plain) {
    for (const tok of plain.split(/\s+/)) {
      if (tok && /[\p{L}\p{N}]/u.test(tok)) words++;
    }
  }
  const chars = Array.from(plain.replace(/\n/g, "")).length;
  return { words, chars };
}

/** Número de palabras (tokens con letra o dígito) del texto plano. */
export function richWordCount(html: string): number {
  return richTextStats(html).words;
}

/** Caracteres del texto plano sin contar saltos de línea. */
export function richCharCount(html: string): number {
  return richTextStats(html).chars;
}

/** ¿Hay contenido real? Texto no vacío, o al menos una imagen/checkbox válidos. */
export function richHasContent(html: string): boolean {
  const tree = parseRichNodes(html);
  const scan = (nodes: RichNode[]): boolean => {
    for (const n of nodes) {
      if (n.type === "text") {
        if (decodeEntities(n.text).replace(/[\s\u00A0]+/g, "") !== "") return true;
      } else if (n.tag === "img" || n.tag === "input") {
        return true;
      } else if (scan(n.children)) {
        return true;
      }
    }
    return false;
  };
  return scan(tree);
}

/** Extracto de una línea (espacios colapsados) de hasta `max` caracteres, con «…». */
export function richExcerpt(html: string, max = 120): string {
  const limit = Number.isFinite(max) ? Math.floor(max) : 120;
  if (limit <= 0) return "";
  const plain = htmlToPlain(html).replace(/\s+/g, " ").trim();
  if (!plain) return "";
  const chars = Array.from(plain);
  if (chars.length <= limit) return plain;
  if (limit === 1) return "…";
  const cut = chars.slice(0, limit - 1).join("").replace(/[\s.,;:]+$/g, "");
  return `${cut}…`;
}

/* ------------------------------------------------------------------ */
/* HTML rico → Markdown                                                */
/* ------------------------------------------------------------------ */

function mdEscape(s: string): string {
  return s.replace(/([\\`*~\[\]])/g, "\\$1");
}

function rawTextOf(nodes: RichNode[]): string {
  let out = "";
  for (const n of nodes) {
    if (n.type === "text") out += decodeEntities(n.text);
    else if (n.tag === "br") out += "\n";
    else out += rawTextOf(n.children);
  }
  return out;
}

function mdCode(raw: string): string {
  const text = raw.replace(/\n+/g, " ");
  let fence = "`";
  while (text.includes(fence)) fence += "`";
  const pad = fence.length > 1 ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

function mdWrap(inner: string, marker: string): string {
  if (!inner || !inner.trim()) return inner;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
  if (!m || !m[2]) return inner;
  const lines = m[2].split("\n").map((line) => {
    const lm = /^(\s*)([\s\S]*?)(\s*)$/.exec(line);
    return lm && lm[2] ? `${lm[1]}${marker}${lm[2]}${marker}${lm[3]}` : line;
  });
  return `${m[1]}${lines.join("\n")}${m[3]}`;
}

function mdInline(nodes: RichNode[]): string {
  let out = "";
  for (const n of nodes) {
    if (n.type === "text") { out += mdEscape(decodeEntities(n.text)); continue; }
    const tag = n.tag;
    if (tag === "br") { out += "\n"; continue; }
    if (tag === "img") { out += `![](${n.attrs.src ?? ""})`; continue; }
    if (tag === "input") { out += n.attrs.checked ? "[x]" : "[ ]"; continue; }
    if (tag === "strong") { out += mdWrap(mdInline(n.children), "**"); continue; }
    if (tag === "em") { out += mdWrap(mdInline(n.children), "*"); continue; }
    if (tag === "s") { out += mdWrap(mdInline(n.children), "~~"); continue; }
    if (tag === "u") { out += mdInline(n.children); continue; } // markdown no tiene subrayado
    if (tag === "code") { out += mdCode(rawTextOf(n.children)); continue; }
    if (tag === "a") {
      const href = n.attrs.href ?? "";
      const label = mdInline(n.children).trim() || href;
      out += `[${label}](${href})`;
      continue;
    }
    out += mdInline(n.children);
  }
  return out;
}

const MD_BLOCK = new Set<string>([
  "p", "div", "h2", "h3", "ul", "ol", "li", "blockquote", "pre", "table",
  "thead", "tbody", "tr", "td", "th",
]);

function hasBlockChild(nodes: RichNode[]): boolean {
  for (const n of nodes) {
    if (n.type !== "el") continue;
    if (MD_BLOCK.has(n.tag)) return true;
    if (hasBlockChild(n.children)) return true;
  }
  return false;
}

/** Protege inicios de línea que markdown interpretaría como bloque. */
function protectParagraph(text: string): string {
  return text.split("\n").map((line) => (
    /^\s*(#{1,6}\s|>|[-*+]\s|\d{1,9}[.)]\s|```)/.test(line)
      ? line.replace(/^(\s*)/, "$1\\")
      : line
  )).join("\n");
}

function preText(el: RichElementNode): string {
  let raw = rawTextOf(el.children);
  if (raw.startsWith("\n")) raw = raw.slice(1);
  if (raw.endsWith("\n")) raw = raw.slice(0, -1);
  return raw;
}

function fenceCode(raw: string): string {
  let fence = "```";
  while (raw.includes(fence)) fence += "`";
  return `${fence}\n${raw}\n${fence}`;
}

function mdList(el: RichElementNode, ordered: boolean, depth: number): string {
  const indent = "  ".repeat(depth);
  const lines: string[] = [];
  let idx = 0;
  for (const child of el.children) {
    if (child.type === "text") {
      const t = child.text.replace(/\s+/g, " ").trim();
      if (t) lines.push(`${indent}- ${mdEscape(decodeEntities(t))}`);
      continue;
    }
    if (child.tag === "ul" || child.tag === "ol") {
      const sub = mdList(child, child.tag === "ol", depth + 1);
      if (sub) lines.push(sub);
      continue;
    }
    if (child.tag !== "li") {
      for (const b of mdBlocks([child])) {
        const t = b.trim();
        if (t) lines.push(t.split("\n").map((l) => indent + l).join("\n"));
      }
      continue;
    }
    idx++;
    let checkbox: "x" | " " | null = null;
    let content = child.children;
    const firstIdx = content.findIndex((c) => !(c.type === "text" && c.text.trim() === ""));
    if (firstIdx >= 0) {
      const first = content[firstIdx];
      if (first.type === "el" && first.tag === "input") {
        checkbox = first.attrs.checked ? "x" : " ";
        content = content.slice(firstIdx + 1);
      }
    }
    const inlineNodes: RichNode[] = [];
    const nested: RichElementNode[] = [];
    for (const c of content) {
      if (c.type === "el" && (c.tag === "ul" || c.tag === "ol")) nested.push(c);
      else inlineNodes.push(c);
    }
    const text = mdInline(inlineNodes).replace(/\s*\n\s*/g, " ").trim();
    let prefix: string;
    if (ordered) prefix = `${idx}. `;
    else if (checkbox !== null) prefix = `- [${checkbox}] `;
    else prefix = "- ";
    lines.push(`${indent}${prefix}${text}`.replace(/[ \t]+$/, ""));
    for (const sub of nested) {
      const s = mdList(sub, sub.tag === "ol", depth + 1);
      if (s) lines.push(s);
    }
  }
  return lines.join("\n");
}

function mdTable(el: RichElementNode): string {
  const rows: string[][] = [];
  const collect = (nodes: RichNode[]): void => {
    for (const n of nodes) {
      if (n.type !== "el") continue;
      if (n.tag === "tr") {
        const cells: string[] = [];
        for (const c of n.children) {
          if (c.type === "el" && (c.tag === "td" || c.tag === "th")) {
            cells.push(mdInline(c.children).replace(/\s*\n\s*/g, " ").trim().replace(/\|/g, "\\|"));
          }
        }
        rows.push(cells);
      } else if (n.tag === "thead" || n.tag === "tbody") {
        collect(n.children);
      }
    }
  };
  collect(el.children);
  if (!rows.length) return "";
  const width = Math.max(1, ...rows.map((r) => r.length));
  const norm = (cells: string[]): string => {
    const padded = cells.slice();
    while (padded.length < width) padded.push("");
    return `| ${padded.join(" | ")} |`;
  };
  const out = [norm(rows[0]), `| ${Array.from({ length: width }, () => "---").join(" | ")} |`];
  for (let k = 1; k < rows.length; k++) out.push(norm(rows[k]));
  return out.join("\n");
}

function mdBlocks(nodes: RichNode[]): string[] {
  const blocks: string[] = [];
  let buf: RichNode[] = [];
  const flush = (): void => {
    if (!buf.length) return;
    const raw = mdInline(buf).trim();
    buf = [];
    if (raw) blocks.push(protectParagraph(raw));
  };
  for (const n of nodes) {
    if (n.type === "text") { buf.push(n); continue; }
    const tag = n.tag;
    if (tag === "p") {
      flush();
      const t = mdInline(n.children).trim();
      if (t) blocks.push(protectParagraph(t));
      continue;
    }
    if (tag === "div") {
      if (hasBlockChild(n.children)) { flush(); blocks.push(...mdBlocks(n.children)); }
      else { flush(); const t = mdInline(n.children).trim(); if (t) blocks.push(protectParagraph(t)); }
      continue;
    }
    if (tag === "span") { buf.push(n); continue; }
    if (tag === "h2" || tag === "h3") {
      flush();
      const t = mdInline(n.children).replace(/\s*\n\s*/g, " ").trim();
      if (t) blocks.push(`${tag === "h2" ? "##" : "###"} ${t}`);
      continue;
    }
    if (tag === "ul" || tag === "ol") {
      flush();
      const l = mdList(n, tag === "ol", 0);
      if (l) blocks.push(l);
      continue;
    }
    if (tag === "blockquote") {
      flush();
      const inner = mdBlocks(n.children).join("\n\n");
      if (inner.trim()) {
        blocks.push(inner.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n"));
      }
      continue;
    }
    if (tag === "pre") {
      flush();
      blocks.push(fenceCode(preText(n)));
      continue;
    }
    if (tag === "table") {
      flush();
      const t = mdTable(n);
      if (t) blocks.push(t);
      continue;
    }
    if (tag === "li") {
      flush();
      const t = mdInline(n.children).trim();
      if (t) blocks.push(`- ${t}`);
      continue;
    }
    buf.push(n); // inline: strong, em, u, s, a, code, br, img, input…
  }
  flush();
  return blocks;
}

/**
 * Convierte HTML rico (saneado o no: se parsea con la misma allowlist) a
 * markdown: `**negrita**`, `*cursiva*`, `~~tachado~~`, `` `código` ``,
 * `##`/`###`, listas `- ` / `1. ` (checklists `- [ ]`/`- [x]`), citas `> `,
 * vallas ``` ```, enlaces `[texto](url)`, imágenes `![](src)` y tablas GFM.
 * El subrayado (`u`) se pierde (markdown no lo tiene); el resto se conserva.
 */
export function richToMarkdown(html: string): string {
  const tree = parseRichNodes(html);
  const blocks = mdBlocks(tree)
    .map((b) => b.replace(/[ \t]+$/gm, "").replace(/^\n+|\n+$/g, ""))
    .filter((b) => b.trim() !== "");
  return blocks.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}

/* ------------------------------------------------------------------ */
/* Markdown mínimo → HTML rico                                         */
/* ------------------------------------------------------------------ */

function escInlineText(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function findBacktickRun(src: string, from: number, runLen: number): number {
  let j = from;
  while (j < src.length) {
    const idx = src.indexOf("`", j);
    if (idx === -1) return -1;
    let k = idx;
    while (src[k] === "`") k++;
    if (k - idx === runLen) return idx;
    j = k;
  }
  return -1;
}

function findSingleStar(src: string, from: number): number {
  let j = from;
  while (j < src.length) {
    const idx = src.indexOf("*", j);
    if (idx === -1) return -1;
    if (src[idx + 1] === "*") {
      let k = idx;
      while (src[k] === "*") k++;
      j = k;
      continue;
    }
    return idx;
  }
  return -1;
}

const INLINE_ESCAPABLE = "\\`*_{}[]()#+-.!~>|";

/** Inline markdown → HTML (el resultado pasa luego por `sanitizeRichHtml`). */
function inlineMd(src: string): string {
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === "\\" && i + 1 < n && INLINE_ESCAPABLE.indexOf(src[i + 1]) !== -1) {
      out += escInlineText(src[i + 1]);
      i += 2;
      continue;
    }
    if (ch === "`") {
      let run = 1;
      while (src[i + run] === "`") run++;
      const end = findBacktickRun(src, i + run, run);
      if (end >= 0) {
        let inner = src.slice(i + run, end);
        if (run > 1 && inner.startsWith(" ") && inner.endsWith(" ") && inner.trim()) inner = inner.slice(1, -1);
        out += `<code>${escInlineText(inner)}</code>`;
        i = end + run;
        continue;
      }
    }
    if (src.startsWith("***", i)) {
      const end = src.indexOf("***", i + 3);
      if (end > i + 3) {
        const inner = src.slice(i + 3, end);
        if (inner.trim() && inner[0] !== " " && inner[inner.length - 1] !== " ") {
          out += `<strong><em>${inlineMd(inner)}</em></strong>`;
          i = end + 3;
          continue;
        }
      }
    }
    if (src.startsWith("**", i)) {
      const end = src.indexOf("**", i + 2);
      if (end > i + 2) {
        const inner = src.slice(i + 2, end);
        if (inner.trim() && inner[0] !== " " && inner[inner.length - 1] !== " ") {
          out += `<strong>${inlineMd(inner)}</strong>`;
          i = end + 2;
          continue;
        }
      }
    }
    if (src.startsWith("~~", i)) {
      const end = src.indexOf("~~", i + 2);
      if (end > i + 2) {
        const inner = src.slice(i + 2, end);
        if (inner.trim() && inner[0] !== " " && inner[inner.length - 1] !== " ") {
          out += `<s>${inlineMd(inner)}</s>`;
          i = end + 2;
          continue;
        }
      }
    }
    if (ch === "*" && src[i + 1] !== "*" && src[i + 1] !== undefined && src[i + 1] !== " ") {
      const end = findSingleStar(src, i + 1);
      if (end > i + 1) {
        const inner = src.slice(i + 1, end);
        if (inner.trim() && inner[0] !== " " && inner[inner.length - 1] !== " " && !inner.includes("\n")) {
          out += `<em>${inlineMd(inner)}</em>`;
          i = end + 1;
          continue;
        }
      }
    }
    if (ch === "[") {
      const close = src.indexOf("](", i + 1);
      if (close > i + 1) {
        const endParen = src.indexOf(")", close + 2);
        if (endParen > close + 2) {
          const label = src.slice(i + 1, close);
          const url = src.slice(close + 2, endParen).trim();
          if (isSafeRichHref(url)) {
            out += `<a href="${escapeAttrHtml(url)}" target="_blank" rel="noopener noreferrer">${inlineMd(label)}</a>`;
            i = endParen + 1;
            continue;
          }
        }
      }
    }
    out += escInlineText(ch);
    i++;
  }
  return out;
}

const FENCE_LINE_RE = /^\s*(`{3,})(.*)$/;
const HEADING_RE = /^\s{0,3}(#{1,3})\s+(.*)$/;
const QUOTE_RE = /^\s{0,3}>/;
const BULLET_RE = /^\s*[-*+]\s+/;
const ORDERED_RE = /^\s*\d{1,9}[.)]\s+/;
const ESCAPED_BLOCK_RE = /^\s{0,3}\\(?=[#>]|[-*+]\s|\d+[.)]\s|`)/;

/**
 * Texto plano / markdown mínimo → HTML rico saneado.
 *  - Cada línea no vacía es un `<p>` (los saltos se conservan).
 *  - `**negrita**`, `***negrita cursiva***`, `*cursiva*`, `~~tachado~~`,
 *    `` `código` `` y `[texto](https://…|mailto:…)`.
 *  - `#`/`##` → `<h2>`, `###` → `<h3>`; `> ` citas; `- `/`* `/`+ ` listas;
 *    `- [ ]`/`- [x]` checklists (`input checkbox disabled`); `1. ` ordenadas;
 *    vallas ``` ``` → `pre > code`; tablas no (se conservan como párrafos).
 *  - Anteponer `\` a un marcador de bloque lo deja literal.
 * Todo el texto se escapa: HTML pegado como texto nunca se interpreta.
 */
export function plainToRichHtml(text: string): string {
  if (typeof text !== "string") return "";
  const src = text.replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
  if (!src.trim()) return "";
  const lines = src.split("\n");
  const n = lines.length;
  const out: string[] = [];
  let i = 0;
  while (i < n) {
    const line = lines[i];
    if (ESCAPED_BLOCK_RE.test(line)) {
      const body = line.replace(/^(\s{0,3})\\/, "$1").trim();
      out.push(`<p>${inlineMd(body)}</p>`);
      i++;
      continue;
    }
    const fenceMatch = FENCE_LINE_RE.exec(line);
    if (fenceMatch) {
      const fenceLen = fenceMatch[1].length;
      const buf: string[] = [];
      i++;
      while (i < n) {
        const close = /^\s*(`{3,})\s*$/.exec(lines[i]);
        if (close && close[1].length >= fenceLen) { i++; break; }
        buf.push(lines[i]);
        i++;
      }
      out.push(`<pre><code>${escInlineText(buf.join("\n"))}</code></pre>`);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const h = HEADING_RE.exec(line);
    if (h) {
      const tag = h[1].length >= 3 ? "h3" : "h2";
      const body = h[2].trim();
      if (body) out.push(`<${tag}>${inlineMd(body)}</${tag}>`);
      i++;
      continue;
    }
    if (QUOTE_RE.test(line)) {
      const parts: string[] = [];
      while (i < n && QUOTE_RE.test(lines[i])) {
        const rest = lines[i].replace(/^\s{0,3}>\s?/, "").trim();
        if (rest) parts.push(inlineMd(rest));
        else if (parts.length) parts.push("");
        i++;
      }
      while (parts.length && parts[parts.length - 1] === "") parts.pop();
      if (parts.length) {
        let inner = parts[0];
        for (let k = 1; k < parts.length; k++) inner += parts[k] === "" ? "<br><br>" : `<br>${parts[k]}`;
        out.push(`<blockquote>${inner}</blockquote>`);
      }
      continue;
    }
    if (BULLET_RE.test(line)) {
      const items: string[] = [];
      while (i < n && BULLET_RE.test(lines[i]) && !ESCAPED_BLOCK_RE.test(lines[i])) {
        const body = lines[i].replace(BULLET_RE, "");
        const cb = /^\[([ xX])\]\s*(.*)$/.exec(body);
        if (cb) {
          const checked = cb[1].toLowerCase() === "x" ? " checked" : "";
          const rest = inlineMd(cb[2].trim());
          items.push(`<li><input type="checkbox" disabled${checked}>${rest ? ` ${rest}` : ""}</li>`);
        } else {
          items.push(`<li>${inlineMd(body.trim())}</li>`);
        }
        i++;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (ORDERED_RE.test(line)) {
      const items: string[] = [];
      while (i < n && ORDERED_RE.test(lines[i])) {
        const body = lines[i].replace(ORDERED_RE, "");
        items.push(`<li>${inlineMd(body.trim())}</li>`);
        i++;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }
    out.push(`<p>${inlineMd(line.trim())}</p>`);
    i++;
  }
  const html = out.join("");
  return html ? sanitizeRichHtml(html) : "";
}



