/**
 * Tropikal Enramada — PALABRA CLAVE (núcleo puro).
 *
 * Asistente suave: cuenta las palabras de un título, avisa cuando supera el
 * umbral (nunca bloquea) y propone una palabra clave determinista (1–2
 * palabras) o usa la que el autor haya fijado en `keyword`.
 */

export const KEYWORD_MAX_CHARS = 40;
/** El asistente avisa cuando el título supera este número de palabras. */
export const KEYWORD_SOFT_MAX_WORDS = 2;

const STOPWORDS = new Set<string>([
  // ES
  "el", "la", "los", "las", "un", "una", "unos", "unas", "de", "del", "al", "a",
  "y", "e", "o", "u", "en", "con", "por", "para", "que", "se", "su", "sus", "lo",
  "le", "les", "es", "son", "como", "más", "mas", "pero", "sobre", "entre", "sin",
  "mi", "mis", "tu", "tus", "nuestro", "nuestra", "qué", "que", "cómo", "como",
  "cuándo", "cuando", "dónde", "donde", "quién", "quien", "cuál", "cual",
  "cuánto", "cuanto", "este", "esta", "estos", "estas", "ese", "esa", "esos", "esas",
  // EN
  "the", "a", "an", "of", "and", "or", "in", "on", "for", "to", "with", "from",
  "by", "at", "as", "is", "are", "be", "this", "that", "these", "those", "your",
  "my", "our", "what", "how", "when", "where", "who", "which", "why",
]);

function normalizeText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

function stripEdges(token: string): string {
  return token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

function hasContent(token: string): boolean {
  return /[\p{L}\p{N}]/u.test(token);
}

/** Recorta a un máximo de caracteres respetando el último espacio si lo hay. */
export function trimKeywordChars(text: string, maxChars: number = KEYWORD_MAX_CHARS): string {
  const norm = normalizeText(text);
  if (maxChars <= 0) return "";
  if (norm.length <= maxChars) return norm;
  const cut = norm.slice(0, maxChars);
  const sp = cut.lastIndexOf(" ");
  const base = sp >= Math.ceil(maxChars * 0.5) ? cut.slice(0, sp) : cut;
  return base.replace(/[\s,;:.\-–—]+$/u, "").trim();
}

/** Palabra clave saneada (una línea, ≤ 40); vacío o inválido → undefined. */
export function cleanEnramadaKeyword(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = trimKeywordChars(normalizeText(raw), KEYWORD_MAX_CHARS);
  return s || undefined;
}

/** Nº de palabras con contenido (letras/números); signos sueltos y emojis solos no cuentan. */
export function countKeywordWords(text: unknown): number {
  const norm = normalizeText(text);
  if (!norm) return 0;
  let n = 0;
  for (const tok of norm.split(" ")) if (hasContent(tok)) n++;
  return n;
}

export interface KeywordStats {
  chars: number;
  words: number;
  /** El título supera el umbral suave: el asistente avisaría. */
  long: boolean;
}

export function keywordStats(title: unknown): KeywordStats {
  const norm = normalizeText(title);
  const words = countKeywordWords(norm);
  return { chars: norm.length, words, long: words > KEYWORD_SOFT_MAX_WORDS };
}

/** Sugerencia determinista: primeras `maxWords` palabras con contenido, sin stopwords ni signos de borde. */
export function suggestKeyword(title: unknown, maxWords: number = 1, maxChars: number = KEYWORD_MAX_CHARS): string {
  const norm = normalizeText(title);
  if (!norm) return "";
  const tokens = norm.split(" ").map(stripEdges).filter((t) => t.length > 0);
  if (tokens.length === 0) return "";
  const cap = Math.max(1, Math.floor(maxWords));
  if (tokens.length <= cap) return trimKeywordChars(tokens.join(" "), maxChars);
  const content = tokens.filter((t) => !STOPWORDS.has(t.toLowerCase()));
  const picked = (content.length > 0 ? content : tokens).slice(0, cap);
  return trimKeywordChars(picked.join(" "), maxChars) || trimKeywordChars(tokens[0], maxChars);
}

/** Palabra clave visible en «solo palabras clave»: la propia si existe; si no, la sugerida del título. */
export function effectiveKeyword(title: unknown, keyword?: unknown): string {
  return cleanEnramadaKeyword(keyword) ?? suggestKeyword(title);
}
