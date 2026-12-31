/**
 * Pilas de fuentes con cobertura CJK para canvas/DOM en ko, zh y ja:
 * la fuente principal se conserva para latín y el navegador hace fallback
 * por glifo a las familias CJK en lugar de pintar tofu (`□□□`).
 */
export const CJK_FONT_STACK =
  '"Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans CJK SC", "Noto Sans SC", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK JP", "Noto Sans JP", "Hiragino Sans", "Yu Gothic", "Meiryo"';

const GENERIC_TAIL_RE = /^(.*?)(,\s*)(sans-serif|serif|monospace)\s*$/i;
const BARE_GENERIC_RE = /^(sans-serif|serif|monospace)$/i;

/** Inserta la pila CJK antes de la familia genérica final (sans-serif/serif/monospace) o al final de la lista. */
export function withCjkFonts(font: string): string {
  const f = String(font ?? "").trim();
  if (!f) return CJK_FONT_STACK;
  if (f.includes("Malgun Gothic") || f.includes("Noto Sans CJK KR")) return f;
  if (BARE_GENERIC_RE.test(f)) return `${CJK_FONT_STACK}, ${f}`;
  const m = GENERIC_TAIL_RE.exec(f);
  if (m) return `${m[1]}, ${CJK_FONT_STACK}, ${m[3]}`;
  return `${f}, ${CJK_FONT_STACK}`;
}

/** ¿Idioma con escritura CJK (`ko`, `zh`, `ja`)? */
export function isCjkLang(lang: string): boolean {
  const base = String(lang ?? "").trim().toLowerCase().replace(/_/g, "-").split("-")[0];
  return base === "ko" || base === "zh" || base === "ja";
}
