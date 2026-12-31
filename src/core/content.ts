


















import { sanitizeRichHtml, htmlToPlain } from "./richtext";
import { cleanEnramadaTextArt, type EnramadaTextArt } from "./textArt";

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

export type NodeContentType =
  | "text"
  | "image"
  | "link"
  | "file"
  | "checklist"
  | "table"
  | "kpi"
  | "event"
  | "person"
  | "budget"
  | "decision"
  | "code"
  | "embed"
  | "quiz"
  | "textart";

export const NODE_CONTENT_TYPES: readonly NodeContentType[] = [
  "text",
  "image",
  "link",
  "file",
  "checklist",
  "table",
  "kpi",
  "event",
  "person",
  "budget",
  "decision",
  "code",
  "embed",
  "quiz",
  "textart",
];

/** ¿Es un tipo de bloque de contenido conocido? */
export function isNodeContentType(v: unknown): v is NodeContentType {
  return typeof v === "string" && (NODE_CONTENT_TYPES as readonly string[]).includes(v);
}

export interface NodeBlockBase {
  id: string;
  type: NodeContentType;
  /** Título opcional del bloque (≤ 120, recortado). */
  title?: string;
}

export interface TextBlock extends NodeBlockBase {
  type: "text";
  /** HTML rico saneado (≤ 20 000); si falta, `text` es la fuente. */
  html?: string;
  /** Texto plano (≤ 4 000); si falta y hay `html`, se deriva del HTML. */
  text: string;
}

export interface ImageBlock extends NodeBlockBase {
  type: "image";
  /** Data URL `data:image/(png|jpeg|jpg|webp|gif);base64,…` (≤ 420 000). */
  src: string;
  caption?: string;
}

export interface LinkBlock extends NodeBlockBase {
  type: "link";
  /** URL `http(s)://…` o `mailto:…` (≤ 500). */
  url: string;
  description?: string;
  /** Miniatura opcional data URL de imagen (≤ 420 000). */
  image?: string;
}



export interface FileBlock extends NodeBlockBase {
  type: "file";
  name: string;
  /** MIME o etiqueta del archivo (p. ej. `application/pdf`); por defecto `"file"`. */
  kind: string;
  /** Data URL base64 segura (≤ 4 000 000). */
  dataUrl?: string;
  /** Tamaño en bytes (si falta y hay dataUrl, se deriva). */
  size?: number;
  note?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ChecklistBlock extends NodeBlockBase {
  type: "checklist";
  /** Hasta 60 ítems (texto ≤ 160; ids `i1…` o seguros únicos). */
  items: ChecklistItem[];
}

export interface TableBlock extends NodeBlockBase {
  type: "table";
  /** Hasta 10 columnas (celdas ≤ 240). */
  columns: string[];
  /** Hasta 100 filas; cada fila rellenada/recortada a `columns.length`. */
  rows: string[][];
  totals?: boolean;
}

export interface KpiBlock extends NodeBlockBase {
  type: "kpi";
  label: string;
  value: string;
  unit?: string;
  target?: string;
  /** Serie corta (≤ 12 números finitos, acotados a ±1e6). */
  trend?: number[];
  /** Acento opcional `#rrggbb`. */
  color?: string;
}

export interface EventBlock extends NodeBlockBase {
  type: "event";
  /** Fecha `YYYY-MM-DD` real (1900..2999). */
  start?: string;
  /** Fecha `YYYY-MM-DD` real; si ambas existen, `end ≥ start`. */
  end?: string;
  allDay?: boolean;
  location?: string;
  note?: string;
}

export interface PersonBlock extends NodeBlockBase {
  type: "person";
  name: string;
  role?: string;
  org?: string;
  email?: string;
  phone?: string;
  note?: string;
  /** Avatar data URL de imagen (≤ 420 000). */
  avatar?: string;
}

export interface BudgetLine {
  concept: string;
  qty: number;
  price: number;
}

export interface BudgetBlock extends NodeBlockBase {
  type: "budget";
  /** Código ISO de 3 letras en mayúsculas; por defecto `"USD"`. */
  currency?: string;
  /** Hasta 60 líneas (qty/price finitos ≥ 0 acotados). */
  lines: BudgetLine[];
  /** Impuesto 0..100. */
  taxPct?: number;
  /** Descuento 0..100. */
  discountPct?: number;
  note?: string;
}

export interface DecisionOption {
  text: string;
  votes: number;
}

export interface DecisionCriterion {
  name: string;
  weight: number;
}

export interface DecisionBlock extends NodeBlockBase {
  type: "decision";
  question?: string;
  /** Hasta 20 opciones (votos enteros ≥ 0). */
  options: DecisionOption[];
  /** Hasta 10 criterios (peso 0..100). */
  criteria?: DecisionCriterion[];
}

export interface CodeBlock extends NodeBlockBase {
  type: "code";
  lang?: string;
  /** Código (≤ 40 000; saltos normalizados a `\n`). */
  code: string;
}

export interface EmbedBlock extends NodeBlockBase {
  type: "embed";
  /** URL `https://…` únicamente (≤ 1 000). */
  url: string;
  /** Miniatura opcional data URL de imagen (≤ 420 000). */
  image?: string;
}



export interface QuizOption {
  text: string;
  /** Sólo presente (true) en las respuestas correctas; las incorrectas lo omiten. */
  correct?: boolean;
}

export interface QuizBlock extends NodeBlockBase {
  type: "quiz";
  /** Pregunta obligatoria (≤ 300). */
  question: string;
  /** 2..6 opciones reales (texto ≤ 160); ver `cleanQuizBlock`. */
  options: QuizOption[];
  /** Varias respuestas correctas; ausente = una sola (la primera marcada). */
  multiple?: boolean;
  /** Explicación opcional mostrada al revelar (≤ 600). */
  explanation?: string;
}

/** Rótulo TextArt editable como bloque de contenido del nodo. */
export interface TextArtBlock extends NodeBlockBase {
  type: "textart";
  art: EnramadaTextArt;
}

export type NodeContentBlock =
  | TextBlock
  | ImageBlock
  | LinkBlock
  | FileBlock
  | ChecklistBlock
  | TableBlock
  | KpiBlock
  | EventBlock
  | PersonBlock
  | BudgetBlock
  | DecisionBlock
  | CodeBlock
  | EmbedBlock
  | QuizBlock
  | TextArtBlock;

/* ------------------------------------------------------------------ */
/* Límites                                                             */
/* ------------------------------------------------------------------ */

/** Tope de bloques de contenido por nodo. */
export const MAX_NODE_CONTENT_BLOCKS = 24;
/** Título opcional de cualquier bloque. */
export const MAX_CONTENT_TITLE = 120;
/** Texto plano de un bloque de texto. */
export const MAX_TEXT_CONTENT = 4000;
/** HTML rico saneado de un bloque de texto. */
export const MAX_TEXT_HTML = 20000;
/** Data URL de imagen (src/caption de imagen, miniatura de enlace/embed, avatar). */
export const MAX_CONTENT_IMAGE_DATA = 420000;
/** URL de enlace (http/https/mailto). */
export const MAX_CONTENT_LINK_URL = 500;
export const MAX_CONTENT_LINK_DESC = 600;

export const MAX_CONTENT_CAPTION = 300;
export const MAX_CONTENT_NOTE = 600;

export const MAX_FILE_DATA_URL = 4_000_000;
export const MAX_FILE_NAME = 120;
export const MAX_FILE_KIND = 120;
export const MAX_FILE_BYTES = 1_000_000_000;
export const DEFAULT_FILE_KIND = "file";
export const MAX_CHECKLIST_ITEMS = 60;
export const MAX_CHECKLIST_TEXT = 160;
export const MAX_TABLE_COLUMNS = 10;
export const MAX_TABLE_ROWS = 100;
export const MAX_TABLE_CELL = 240;
export const MAX_KPI_LABEL = 80;
export const MAX_KPI_VALUE = 40;
export const MAX_KPI_UNIT = 20;
export const MAX_KPI_TARGET = 40;
export const MAX_KPI_TREND = 12;
export const MAX_KPI_TREND_ABS = 1_000_000;
export const MAX_EVENT_LOCATION = 160;
export const MAX_PERSON_NAME = 100;
export const MAX_PERSON_ROLE = 80;
export const MAX_PERSON_ORG = 100;
export const MAX_PERSON_EMAIL = 160;
export const MAX_PERSON_PHONE = 40;
export const MAX_BUDGET_LINES = 60;
export const MAX_BUDGET_CONCEPT = 160;
export const MAX_BUDGET_QTY = 1_000_000_000;
export const MAX_BUDGET_PRICE = 1_000_000_000_000;
export const MAX_DECISION_QUESTION = 300;
export const MAX_DECISION_OPTION_TEXT = 160;
export const MAX_DECISION_OPTIONS = 20;
export const MAX_DECISION_CRITERION_NAME = 120;
export const MAX_DECISION_CRITERIA = 10;
export const MAX_DECISION_VOTES = 1_000_000_000;
export const MAX_CODE = 40000;
export const MAX_CODE_LANG = 40;
export const MAX_EMBED_URL = 1000;

export const MAX_QUIZ_QUESTION = 300;
export const MAX_QUIZ_OPTION = 160;
export const MAX_QUIZ_OPTIONS = 6;
/** Mínimo de opciones reales (no vacías) para que un quiz exista. */
export const MIN_QUIZ_OPTIONS = 2;
export const MAX_QUIZ_EXPLANATION = 600;
/** Adjuntos legados máximos (espejo `attachments`). */
export const LEGACY_MAX_ATTACHMENTS = 6;

/* ------------------------------------------------------------------ */
/* Utilidades internas                                                 */
/* ------------------------------------------------------------------ */

type RawRec = Record<string, unknown>;

function isRec(v: unknown): v is RawRec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

/** Número finito (acepta número o cadena numérica; resto → undefined). */
function finiteNum(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

/** Línea simple: sin controles, espacios colapsados, ≤ max. */
function cleanLine(v: unknown, max: number): string {
  return str(v)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Texto multilínea: `\r\n`→`\n`, sin controles raros, recortado a ≤ max. */
function cleanPlain(v: unknown, max: number): string {
  return str(v)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max)
    .trim();
}

function cleanTitle(v: unknown): string {
  return cleanLine(v, MAX_CONTENT_TITLE);
}

const IMAGE_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

/** Data URL de imagen válida (`png|jpeg|jpg|webp|gif`, ≤ 420 000) o undefined. */
function cleanImageDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > MAX_CONTENT_IMAGE_DATA) return undefined;
  if (!IMAGE_DATA_RE.test(s)) return undefined;
  return s;
}

const GENERIC_DATAURL_RE =
  /^data:([a-z0-9][a-z0-9!#$&^_.+-]{0,60}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,60});base64,([A-Za-z0-9+/=\s]+)$/i;
/** Tipos que nunca se aceptan embebidos (HTML/SVG/JS/XML activo). */
const UNSAFE_MIME_RE =
  /^(?:text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml|(?:text|application)\/(?:javascript|ecmascript|x-javascript)|application\/x-shockwave-flash)$/i;

/** Data URL base64 de archivo: MIME seguro, payload base64, ≤ 4 000 000. */
function cleanFileDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > MAX_FILE_DATA_URL) return undefined;
  const m = GENERIC_DATAURL_RE.exec(s);
  if (!m) return undefined;
  if (UNSAFE_MIME_RE.test(m[1])) return undefined;
  const payload = m[2].replace(/\s+/g, "");
  if (!payload || payload.length % 4 === 1) return undefined;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return undefined;
  return `data:${m[1].toLowerCase()};base64,${payload}`;
}

/** Bytes aproximados del payload base64 de un data URL normalizado. */
function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : "";
  const pad = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((payload.length * 3) / 4) - pad);
}

const MAILTO_RE = /^mailto:[^\s]+$/i;
const CTRL_OR_SPACE_RE = /[\u0000-\u001f\u007f\s]/;

/** ¿URL de enlace segura? Sólo `http(s)://` con host o `mailto:…` (≤ 500). */
export function isSafeContentLinkUrl(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const s = raw.trim();
  if (!s || s.length > MAX_CONTENT_LINK_URL || CTRL_OR_SPACE_RE.test(s)) return false;
  if (MAILTO_RE.test(s)) return true;
  if (!/^https?:\/\//i.test(s)) return false;
  try {
    const u = new URL(s);
    return (u.protocol === "http:" || u.protocol === "https:") && !!u.hostname;
  } catch {
    return false;
  }
}

function cleanLinkUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  return isSafeContentLinkUrl(s) ? s : undefined;
}

/** URL de embed: sólo `https://` con host (≤ 1 000). */
function cleanEmbedUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > MAX_EMBED_URL || CTRL_OR_SPACE_RE.test(s)) return undefined;
  if (!/^https:\/\//i.test(s)) return undefined;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !!u.hostname ? s : undefined;
  } catch {
    return undefined;
  }
}



/** Nombre de archivo seguro: sin rutas ni controles, ≤ 120. */
function cleanFileName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const parts = raw.split(/[\\/]/);
  const last = parts[parts.length - 1] ?? "";
  return last
    .replace(/[\u0000-\u001f\u007f]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_FILE_NAME)
    .trim();
}

/** Fecha real `YYYY-MM-DD` (año 1900..2999, sin desbordes) o undefined. */
function cleanYmd(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (s.length > 10 || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  if (!(y >= 1900 && y <= 2999) || m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  return s;
}

/** Color `#rgb`/`#rrggbb` → `#rrggbb` minúsculas o undefined. */
function cleanHexColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  const m3 = /^#([0-9a-f]{3})$/.exec(s);
  if (m3) {
    const h = m3[1];
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  return /^#[0-9a-f]{6}$/.test(s) ? s : undefined;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** HTML rico saneado con tope duro `maxLen` (recorta por prefijo y cierra etiquetas). */
function boundedRichHtml(raw: string, maxLen: number): string {
  const full = sanitizeRichHtml(raw);
  if (full.length <= maxLen) return full;
  const len = Math.min(raw.length, 2_000_000);
  let lo = 0;
  let hi = len;
  let best = "";
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const out = sanitizeRichHtml(raw.slice(0, mid));
    if (out.length <= maxLen) {
      best = out;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Ids                                                                 */
/* ------------------------------------------------------------------ */

const CONTENT_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;

/** Id de bloque/ítem seguro (`[A-Za-z0-9_-]{1,40}`) o undefined. */
export function cleanContentBlockId(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  return CONTENT_ID_RE.test(s) ? s : undefined;
}

/** Menor id `c1..cN` no presente en `existing`. */
export function newContentBlockId(existing: Iterable<string>): string {
  const used = existing instanceof Set ? (existing as Set<string>) : new Set<string>(existing);
  let n = 1;
  while (used.has(`c${n}`)) n++;
  return `c${n}`;
}

/** Menor id `i1..iN` no presente (ítems de checklist). */
function newChecklistItemId(used: Set<string>): string {
  let n = 1;
  while (used.has(`i${n}`)) n++;
  return `i${n}`;
}

/* ------------------------------------------------------------------ */
/* Saneado por tipo (claves canónicas en orden fijo)                   */
/* ------------------------------------------------------------------ */

function cleanTextHtml(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  return boundedRichHtml(raw, MAX_TEXT_HTML);
}

function cleanTextBlock(raw: RawRec, id: string): TextBlock | undefined {
  const html = cleanTextHtml(raw.html);
  let text = cleanPlain(raw.text, MAX_TEXT_CONTENT);
  if (!text && html) text = cleanPlain(htmlToPlain(html), MAX_TEXT_CONTENT);
  if (!text && !html) return undefined;
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "text",
    ...(title ? { title } : {}),
    ...(html ? { html } : {}),
    text,
  };
}

function cleanImageBlock(raw: RawRec, id: string): ImageBlock | undefined {
  const src = cleanImageDataUrl(raw.src);
  if (!src) return undefined;
  const title = cleanTitle(raw.title);
  const caption = cleanLine(raw.caption, MAX_CONTENT_CAPTION);
  return {
    id,
    type: "image",
    ...(title ? { title } : {}),
    src,
    ...(caption ? { caption } : {}),
  };
}

function cleanLinkBlock(raw: RawRec, id: string): LinkBlock | undefined {
  const url = cleanLinkUrl(raw.url);
  if (!url) return undefined;
  const title = cleanTitle(raw.title);
  const description = cleanLine(raw.description, MAX_CONTENT_LINK_DESC);
  const image = cleanImageDataUrl(raw.image);
  return {
    id,
    type: "link",
    ...(title ? { title } : {}),
    url,
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
  };
}



function cleanFileBlock(raw: RawRec, id: string): FileBlock | undefined {
  const name = cleanFileName(raw.name);
  if (!name) return undefined;
  const kind = cleanLine(raw.kind, MAX_FILE_KIND) || DEFAULT_FILE_KIND;
  const dataUrl = cleanFileDataUrl(raw.dataUrl);
  let size: number | undefined;
  const n = finiteNum(raw.size);
  if (n !== undefined) size = Math.min(Math.round(clamp(n, 0, MAX_FILE_BYTES)), MAX_FILE_BYTES);
  if (dataUrl && (!size || size === 0)) size = dataUrlBytes(dataUrl);
  const note = cleanLine(raw.note, MAX_CONTENT_NOTE);
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "file",
    ...(title ? { title } : {}),
    name,
    kind,
    ...(dataUrl ? { dataUrl } : {}),
    ...(size !== undefined ? { size } : {}),
    ...(note ? { note } : {}),
  };
}

function cleanChecklistBlock(raw: RawRec, id: string): ChecklistBlock | undefined {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const used = new Set<string>();
  const items: ChecklistItem[] = [];
  for (const it of rawItems) {
    if (items.length >= MAX_CHECKLIST_ITEMS) break;
    if (!isRec(it)) continue;
    const text = cleanLine(it.text, MAX_CHECKLIST_TEXT);
    if (!text) continue;
    let iid = cleanContentBlockId(it.id);
    if (!iid || used.has(iid)) iid = newChecklistItemId(used);
    used.add(iid);
    items.push({ id: iid, text, done: it.done === true });
  }
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "checklist",
    ...(title ? { title } : {}),
    items,
  };
}

function cleanTableCell(v: unknown): string {
  if (typeof v === "string") return cleanLine(v, MAX_TABLE_CELL);
  if (typeof v === "number" || typeof v === "boolean") return cleanLine(String(v), MAX_TABLE_CELL);
  return "";
}

function cleanTableBlock(raw: RawRec, id: string): TableBlock | undefined {
  const rawCols = Array.isArray(raw.columns) ? raw.columns : [];
  const columns: string[] = [];
  for (const c of rawCols) {
    if (columns.length >= MAX_TABLE_COLUMNS) break;
    columns.push(cleanLine(c, MAX_TABLE_CELL));
  }
  if (columns.length === 0 || !columns.some((c) => c !== "")) return undefined;
  const rawRows = Array.isArray(raw.rows) ? raw.rows : [];
  const rows: string[][] = [];
  for (const rr of rawRows) {
    if (rows.length >= MAX_TABLE_ROWS) break;
    if (!Array.isArray(rr)) continue;
    const cells: string[] = [];
    for (let c = 0; c < columns.length; c++) cells.push(cleanTableCell(rr[c]));
    rows.push(cells);
  }
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "table",
    ...(title ? { title } : {}),
    columns,
    rows,
    ...(raw.totals === true ? { totals: true } : {}),
  };
}

function cleanKpiBlock(raw: RawRec, id: string): KpiBlock | undefined {
  const label = cleanLine(raw.label, MAX_KPI_LABEL);
  const value = cleanLine(raw.value, MAX_KPI_VALUE);
  if (!label && !value) return undefined;
  const unit = cleanLine(raw.unit, MAX_KPI_UNIT);
  const target = cleanLine(raw.target, MAX_KPI_TARGET);
  const trend: number[] = [];
  if (Array.isArray(raw.trend)) {
    for (const v of raw.trend) {
      if (trend.length >= MAX_KPI_TREND) break;
      const n = finiteNum(v);
      if (n === undefined) continue;
      trend.push(clamp(n, -MAX_KPI_TREND_ABS, MAX_KPI_TREND_ABS));
    }
  }
  const color = cleanHexColor(raw.color);
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "kpi",
    ...(title ? { title } : {}),
    label,
    value,
    ...(unit ? { unit } : {}),
    ...(target ? { target } : {}),
    ...(trend.length > 0 ? { trend } : {}),
    ...(color ? { color } : {}),
  };
}

function cleanEventBlock(raw: RawRec, id: string): EventBlock | undefined {
  const start = cleanYmd(raw.start);
  let end = cleanYmd(raw.end);
  if (start && end && end < start) end = undefined;
  const allDay = raw.allDay === true;
  const location = cleanLine(raw.location, MAX_EVENT_LOCATION);
  const note = cleanLine(raw.note, MAX_CONTENT_NOTE);
  const title = cleanTitle(raw.title);
  if (!start && !end && !title && !note) return undefined;
  return {
    id,
    type: "event",
    ...(title ? { title } : {}),
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    ...(allDay ? { allDay: true } : {}),
    ...(location ? { location } : {}),
    ...(note ? { note } : {}),
  };
}

function cleanPersonBlock(raw: RawRec, id: string): PersonBlock | undefined {
  const name = cleanLine(raw.name, MAX_PERSON_NAME);
  if (!name) return undefined;
  const role = cleanLine(raw.role, MAX_PERSON_ROLE);
  const org = cleanLine(raw.org, MAX_PERSON_ORG);
  const emailRaw = cleanLine(raw.email, MAX_PERSON_EMAIL);
  const email = emailRaw && EMAIL_RE.test(emailRaw) ? emailRaw : "";
  const phone = cleanLine(raw.phone, MAX_PERSON_PHONE);
  const note = cleanLine(raw.note, MAX_CONTENT_NOTE);
  const avatar = cleanImageDataUrl(raw.avatar);
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "person",
    ...(title ? { title } : {}),
    name,
    ...(role ? { role } : {}),
    ...(org ? { org } : {}),
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(note ? { note } : {}),
    ...(avatar ? { avatar } : {}),
  };
}

function cleanBudgetBlock(raw: RawRec, id: string): BudgetBlock | undefined {
  const rawLines = Array.isArray(raw.lines) ? raw.lines : [];
  const lines: BudgetLine[] = [];
  for (const ln of rawLines) {
    if (lines.length >= MAX_BUDGET_LINES) break;
    if (!isRec(ln)) continue;
    const concept = cleanLine(ln.concept, MAX_BUDGET_CONCEPT);
    const qty = clamp(finiteNum(ln.qty) ?? 0, 0, MAX_BUDGET_QTY);
    const price = clamp(finiteNum(ln.price) ?? 0, 0, MAX_BUDGET_PRICE);
    if (!concept && qty === 0 && price === 0) continue;
    lines.push({ concept, qty, price });
  }
  if (lines.length === 0) return undefined;
  const cur = str(raw.currency).trim().toUpperCase();
  const currency = /^[A-Z]{3}$/.test(cur) ? cur : "USD";
  const taxRaw = finiteNum(raw.taxPct);
  const discRaw = finiteNum(raw.discountPct);
  const taxPct = taxRaw === undefined ? undefined : clamp(taxRaw, 0, 100);
  const discountPct = discRaw === undefined ? undefined : clamp(discRaw, 0, 100);
  const note = cleanLine(raw.note, MAX_CONTENT_NOTE);
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "budget",
    ...(title ? { title } : {}),
    currency,
    lines,
    ...(taxPct !== undefined ? { taxPct } : {}),
    ...(discountPct !== undefined ? { discountPct } : {}),
    ...(note ? { note } : {}),
  };
}

function cleanDecisionBlock(raw: RawRec, id: string): DecisionBlock | undefined {
  const rawOpts = Array.isArray(raw.options) ? raw.options : [];
  const options: DecisionOption[] = [];
  for (const o of rawOpts) {
    if (options.length >= MAX_DECISION_OPTIONS) break;
    if (!isRec(o)) continue;
    const text = cleanLine(o.text, MAX_DECISION_OPTION_TEXT);
    if (!text) continue;
    const vn = finiteNum(o.votes) ?? 0;
    const votes = Math.max(0, Math.floor(clamp(vn, 0, MAX_DECISION_VOTES)));
    options.push({ text, votes });
  }
  if (options.length === 0) return undefined;
  const rawCrit = Array.isArray(raw.criteria) ? raw.criteria : [];
  const criteria: DecisionCriterion[] = [];
  for (const c of rawCrit) {
    if (criteria.length >= MAX_DECISION_CRITERIA) break;
    if (!isRec(c)) continue;
    const name = cleanLine(c.name, MAX_DECISION_CRITERION_NAME);
    if (!name) continue;
    const w = finiteNum(c.weight);
    const weight = w === undefined ? 0 : clamp(w, 0, 100);
    criteria.push({ name, weight });
  }
  const question = cleanLine(raw.question, MAX_DECISION_QUESTION);
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "decision",
    ...(title ? { title } : {}),
    ...(question ? { question } : {}),
    options,
    ...(criteria.length > 0 ? { criteria } : {}),
  };
}

function cleanCodeBlock(raw: RawRec, id: string): CodeBlock | undefined {
  const source = typeof raw.code === "string" ? raw.code.replace(/\r\n?/g, "\n") : "";
  const code = source.slice(0, MAX_CODE);
  if (!code.trim()) return undefined;
  const lang = cleanLine(raw.lang, MAX_CODE_LANG).toLowerCase();
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "code",
    ...(title ? { title } : {}),
    ...(lang ? { lang } : {}),
    code,
  };
}

function cleanEmbedBlock(raw: RawRec, id: string): EmbedBlock | undefined {
  const url = cleanEmbedUrl(raw.url);
  if (!url) return undefined;
  const image = cleanImageDataUrl(raw.image);
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "embed",
    ...(title ? { title } : {}),
    url,
    ...(image ? { image } : {}),
  };
}



/**
 * Quiz autoevaluable (16.º tipo). Limpieza determinista y tolerante:
 *  - `question` obligatoria (línea ≤ 300); si falta, el bloque cae.
 *  - `options`: hasta 6 opciones con texto real (línea ≤ 160); las vacías o
 *    no-objeto se descartan; hacen falta al menos 2 reales o el bloque cae.
 *  - `multiple`: sólo `true` estricto activa varias correctas. Si no es
 *    múltiple se conserva como mucho la primera opción con `correct: true`
 *    (las siguientes se limpian). Las incorrectas no llevan la clave
 *    `correct` (canónico); `correct` no booleano se ignora.
 *  - `explanation`: opcional (línea ≤ 600); vacía se omite.
 */
function cleanQuizBlock(raw: RawRec, id: string): QuizBlock | undefined {
  const question = cleanLine(raw.question, MAX_QUIZ_QUESTION);
  if (!question) return undefined;
  const multiple = raw.multiple === true;
  const rawOpts = Array.isArray(raw.options) ? raw.options : [];
  const options: QuizOption[] = [];
  let hasCorrect = false;
  for (const o of rawOpts) {
    if (options.length >= MAX_QUIZ_OPTIONS) break;
    if (!isRec(o)) continue;
    const text = cleanLine(o.text, MAX_QUIZ_OPTION);
    if (!text) continue;
    const correct = o.correct === true && (multiple || !hasCorrect);
    if (correct) hasCorrect = true;
    options.push(correct ? { text, correct: true } : { text });
  }
  if (options.length < MIN_QUIZ_OPTIONS) return undefined;
  const explanation = cleanLine(raw.explanation, MAX_QUIZ_EXPLANATION);
  const title = cleanTitle(raw.title);
  return {
    id,
    type: "quiz",
    ...(title ? { title } : {}),
    question,
    options,
    ...(multiple ? { multiple: true } : {}),
    ...(explanation ? { explanation } : {}),
  };
}

function cleanTextArtBlock(raw: RawRec, id: string): TextArtBlock | undefined {
  const art = cleanEnramadaTextArt(raw.art ?? raw);
  if (!art) return undefined;
  const title = cleanTitle(raw.title);
  return { id, type: "textart", ...(title ? { title } : {}), art };
}

function cleanBlock(type: NodeContentType, raw: RawRec, id: string): NodeContentBlock | undefined {
  switch (type) {
    case "text":
      return cleanTextBlock(raw, id);
    case "image":
      return cleanImageBlock(raw, id);
    case "link":
      return cleanLinkBlock(raw, id);
    case "file":
      return cleanFileBlock(raw, id);
    case "checklist":
      return cleanChecklistBlock(raw, id);
    case "table":
      return cleanTableBlock(raw, id);
    case "kpi":
      return cleanKpiBlock(raw, id);
    case "event":
      return cleanEventBlock(raw, id);
    case "person":
      return cleanPersonBlock(raw, id);
    case "budget":
      return cleanBudgetBlock(raw, id);
    case "decision":
      return cleanDecisionBlock(raw, id);
    case "code":
      return cleanCodeBlock(raw, id);
    case "embed":
      return cleanEmbedBlock(raw, id);
    case "quiz":
      return cleanQuizBlock(raw, id);
    case "textart":
      return cleanTextArtBlock(raw, id);
  }
}

/* ------------------------------------------------------------------ */
/* Normalización                                                       */
/* ------------------------------------------------------------------ */

/**
 * Normaliza una lista cruda de bloques de contenido. Sólo acepta arrays
 * (cualquier otra cosa → `undefined`). Descarta basura y bloques sin campos
 * esenciales, sanea cada tipo, asigna ids que falten/dupliquen (`c1..cN`),
 * omite claves desconocidas y limita a `MAX_NODE_CONTENT_BLOCKS` (24).
 * Determinista y canónica: la misma entrada produce el mismo JSON.
 */
export function normalizeNodeContent(raw: unknown): NodeContentBlock[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const used = new Set<string>();
  const out: NodeContentBlock[] = [];
  for (const item of raw) {
    if (out.length >= MAX_NODE_CONTENT_BLOCKS) break;
    if (!isRec(item)) continue;
    if (!isNodeContentType(item.type)) continue;
    let id = cleanContentBlockId(item.id);
    if (!id || used.has(id)) id = newContentBlockId(used);
    const block = cleanBlock(item.type, item, id);
    if (!block) continue;
    used.add(id);
    out.push(block);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Compatibilidad con campos legados del nodo                          */
/* ------------------------------------------------------------------ */

/** Forma mínima de un nodo legado (compatible con `EnramadaNode` de model.ts). */
export interface LegacyContentNode {
  title?: string;
  note?: string;
  richNote?: string;
  image?: string;
  href?: string;
  attachments?: ReadonlyArray<{
    name: string;
    kind?: string;
    mime?: string;
    dataUrl?: string;
    data?: string;
    size?: number;
  }>;
}

/** Nodo con `content` opcional (además de los campos legados). */
export interface ContentNode extends LegacyContentNode {
  content?: NodeContentBlock[];
}








export function legacyContentOf(node: LegacyContentNode): NodeContentBlock[] {
  if (!node || typeof node !== "object") return [];
  const raw: RawRec[] = [];
  const richNote = typeof node.richNote === "string" ? node.richNote : "";
  const note = typeof node.note === "string" ? node.note : "";
  if (richNote.trim() || note.trim()) {
    raw.push({
      id: "legacy-text",
      type: "text",
      ...(richNote.trim() ? { html: richNote } : {}),
      ...(note.trim() ? { text: note } : {}),
    });
  }
  if (typeof node.image === "string" && node.image.trim()) {
    raw.push({ id: "legacy-image", type: "image", src: node.image });
  }
  if (typeof node.href === "string" && node.href.trim()) {
    raw.push({ id: "legacy-link", type: "link", url: node.href });
  }

  const atts = Array.isArray(node.attachments) ? node.attachments : [];
  let files = 0;
  for (let i = 0; i < atts.length && files < LEGACY_MAX_ATTACHMENTS; i++) {
    const a = atts[i];
    if (!a || typeof a !== "object") continue;
    const name = typeof a.name === "string" ? a.name : "";
    if (!name.trim()) continue;
    const kind = typeof a.kind === "string" && a.kind.trim()
      ? a.kind
      : typeof a.mime === "string" && a.mime.trim()
        ? a.mime
        : DEFAULT_FILE_KIND;
    const dataUrl = typeof a.dataUrl === "string" && a.dataUrl.trim()
      ? a.dataUrl
      : typeof a.data === "string" && a.data.trim()
        ? a.data
        : undefined;
    raw.push({
      id: `legacy-file-${i}`,
      type: "file",
      name,
      kind,
      ...(dataUrl ? { dataUrl } : {}),
      ...(typeof a.size === "number" ? { size: a.size } : {}),
    });
    files++;
  }
  return normalizeNodeContent(raw) ?? [];
}

/**
 * Bloques de contenido del nodo: si `node.content` es un array (aunque esté
 * vacío) manda él; si no existe, se sintetiza el contenido legado.
 */
export function contentBlocksOf(node: ContentNode | null | undefined): NodeContentBlock[] {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node.content)) return node.content;
  return legacyContentOf(node);
}

export interface LegacyContentMirrors {
  note?: string;
  richNote?: string;
  image?: string;
  href?: string;
  attachments?: Array<{ name: string; kind: string; dataUrl?: string; size?: number }>;
}

function looksLikeHtml(s: string): boolean {
  return /<[a-zA-Z!/][^>]*>/.test(s);
}










export function legacyMirrorsFromContent(blocks: readonly NodeContentBlock[]): LegacyContentMirrors {
  let note: string | undefined;
  let richNote: string | undefined;
  let image: string | undefined;

  let href: string | undefined;
  const attachments: Array<{ name: string; kind: string; dataUrl?: string; size?: number }> = [];
  let gotText = false;
  if (Array.isArray(blocks)) {
    for (const b of blocks) {
      if (!b || typeof b !== "object") continue;
      if (b.type === "text" && !gotText) {
        gotText = true;
        const html = typeof b.html === "string" ? b.html : "";
        const rawText = typeof b.text === "string" ? b.text : "";
        let plain = looksLikeHtml(rawText) ? htmlToPlain(rawText) : rawText;
        if (!plain.trim() && html) plain = htmlToPlain(html);
        plain = plain.replace(/[ \t]+/g, " ").trim().slice(0, 600);
        if (html) richNote = html;
        if (plain) note = plain;
      } else if (b.type === "image" && image === undefined) {
        const src = cleanImageDataUrl(b.src);
        if (src) image = src;
      } else if (b.type === "link" && href === undefined) {
        const u = cleanLinkUrl(b.url);
        if (u) href = u;

      } else if (b.type === "file" && attachments.length < LEGACY_MAX_ATTACHMENTS) {
        const dataUrl = cleanFileDataUrl(b.dataUrl);
        if (!dataUrl) continue;
        const name = cleanFileName(b.name);
        if (!name) continue;
        const kind = cleanLine(b.kind, MAX_FILE_KIND) || DEFAULT_FILE_KIND;
        const sz = finiteNum(b.size);
        const size = sz !== undefined && sz >= 0
          ? Math.min(Math.round(sz), MAX_FILE_BYTES)
          : dataUrlBytes(dataUrl);
        attachments.push({ name, kind, dataUrl, size });
      }
    }
  }
  const out: LegacyContentMirrors = {};
  if (note !== undefined) out.note = note;
  if (richNote !== undefined) out.richNote = richNote;
  if (image !== undefined) out.image = image;

  if (href !== undefined) out.href = href;
  if (attachments.length > 0) out.attachments = attachments;
  return out;
}

/* ------------------------------------------------------------------ */
/* Resumen, texto plano y consultas                                    */
/* ------------------------------------------------------------------ */

function blockToPlainLines(b: NodeContentBlock): string[] {
  if (!b || typeof b !== "object") return [];
  const lines: string[] = [];
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (title) lines.push(title);
  switch (b.type) {
    case "text":
      if (b.text) lines.push(b.text);
      break;
    case "image":
      if (b.caption) lines.push(b.caption);
      break;
    case "link":
      if (b.url) lines.push(b.url);
      if (b.description) lines.push(b.description);
      break;
    case "file":
      if (b.name) lines.push(b.name);
      if (b.note) lines.push(b.note);
      break;
    case "checklist":
      for (const it of b.items ?? []) lines.push(`${it.done ? "[x]" : "[ ]"} ${it.text}`);
      break;
    case "table": {
      const cols = b.columns ?? [];
      if (cols.length > 0) {
        lines.push(cols.join(" | "));
        lines.push(cols.map(() => "---").join(" | "));
        for (const row of b.rows ?? []) lines.push(row.join(" | "));
      }
      break;
    }
    case "kpi": {
      const core = b.label && b.value ? `${b.label}: ${b.value}` : b.label || b.value || "";
      if (core) {
        const unit = b.unit ? ` ${b.unit}` : "";
        const target = b.target ? ` (meta ${b.target})` : "";
        lines.push(`${core}${unit}${target}`);
      }
      break;
    }
    case "event": {
      const span = b.start && b.end ? `${b.start} → ${b.end}` : b.start || b.end || "";
      if (span) lines.push(span);
      if (b.location) lines.push(b.location);
      if (b.note) lines.push(b.note);
      break;
    }
    case "person": {
      const head = [b.name, b.role, b.org].filter(Boolean).join(" — ");
      if (head) lines.push(head);
      const contact = [b.email, b.phone].filter(Boolean).join(" · ");
      if (contact) lines.push(contact);
      if (b.note) lines.push(b.note);
      break;
    }
    case "budget": {
      const cur = b.currency || "USD";
      for (const ln of b.lines ?? []) {
        if (ln.concept || ln.qty !== 0 || ln.price !== 0) {
          lines.push(`${ln.concept || "Concepto"}: ${ln.qty} × ${ln.price} ${cur}`);
        }
      }
      if (b.note) lines.push(b.note);
      break;
    }
    case "decision": {
      if (b.question) lines.push(b.question);
      for (const o of b.options ?? []) lines.push(`${o.text} (${o.votes})`);
      for (const c of b.criteria ?? []) lines.push(`${c.name}: ${c.weight}`);
      break;
    }
    case "code":
      if (b.code) lines.push(b.code);
      break;
    case "embed":
      if (b.url) lines.push(b.url);
      break;

    case "quiz": {
      if (b.question) lines.push(b.question);
      for (const o of b.options ?? []) lines.push(`${o.correct ? "[x]" : "[ ]"} ${o.text}`);
      if (b.explanation) lines.push(b.explanation);
      break;
    }
    case "textart":
      if (b.art?.text) lines.push(b.art.text);
      break;
  }
  return lines.filter((l) => l.trim() !== "");
}

/**
 * Texto plano legible de una lista de bloques (búsqueda/exportar): un bloque
 * por párrafo separado por línea en blanco; nunca incluye data URLs binarias.
 */
export function contentToPlain(blocks: readonly NodeContentBlock[]): string {
  if (!Array.isArray(blocks)) return "";
  return blocks
    .map((b) => blockToPlainLines(b).join("\n"))
    .filter((s) => s.trim() !== "")
    .join("\n\n");
}

/** Nº de bloques de contenido efectivos del nodo (content o legado). */
export function contentBlockCount(node: ContentNode | null | undefined): number {
  return contentBlocksOf(node).length;
}

/** Tipos distintos de contenido del nodo, en orden de primera aparición. */
export function contentTypesOf(node: ContentNode | null | undefined): NodeContentType[] {
  const out: NodeContentType[] = [];
  for (const b of contentBlocksOf(node)) {
    if (b && isNodeContentType(b.type) && !out.includes(b.type)) out.push(b.type);
  }
  return out;
}

/** Resumen del contenido del nodo: total de bloques y tipos únicos ordenados. */
export function contentSummary(node: ContentNode | null | undefined): { count: number; types: NodeContentType[] } {
  const blocks = contentBlocksOf(node);
  const types: NodeContentType[] = [];
  for (const b of blocks) {
    if (b && isNodeContentType(b.type) && !types.includes(b.type)) types.push(b.type);
  }
  return { count: blocks.length, types };
}

/** ¿El nodo tiene contenido (propio o legado sintetizado)? */
export function hasContent(node: ContentNode | null | undefined): boolean {
  return contentBlocksOf(node).length > 0;
}
