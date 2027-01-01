/**
 * Precio comercial visible de un nodo (modo escaparate y reproductor Community).
 * Formato local por idioma y moneda, sin dependencias.
 */
const CURRENCY_STYLE: Record<string, { pos: "prefix" | "suffix"; sym: string; code?: boolean }> = {
  USD: { pos: "prefix", sym: "$" },
  MXN: { pos: "prefix", sym: "$", code: true },
  ARS: { pos: "prefix", sym: "$", code: true },
  CLP: { pos: "prefix", sym: "$", code: true },
  COP: { pos: "prefix", sym: "$", code: true },
  UYU: { pos: "prefix", sym: "$U", code: true },
  EUR: { pos: "suffix", sym: "€" },
  GBP: { pos: "prefix", sym: "£" },
  JPY: { pos: "prefix", sym: "¥" },
  CNY: { pos: "prefix", sym: "¥", code: true },
  BRL: { pos: "prefix", sym: "R$", code: true },
  PEN: { pos: "prefix", sym: "S/", code: true },
  CRC: { pos: "prefix", sym: "₡", code: true },
};

function formatNumber(n: number, lang: string): string {
  const rounded = Math.round(n * 100) / 100;
  const fixed = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
  const [intPart, decPart] = fixed.split(".");
  const lg = lang.toLowerCase().slice(0, 2);
  const dotDec = lg === "en" || lg === "ko" || lg === "zh" || lg === "ja";
  const sep = dotDec ? "," : lg === "fr" ? " " : ".";
  const dec = dotDec ? "." : ",";
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return decPart ? `${grouped}${dec}${decPart}` : grouped;
}

export function formatPriceLabel(price: unknown, currency: unknown, lang = "es"): string {
  const p = typeof price === "number" ? price : NaN;
  if (!Number.isFinite(p) || p < 0) return "";
  const num = formatNumber(p, lang);
  const code = typeof currency === "string" ? currency.trim().toUpperCase() : "";
  if (!code) return num;
  const style = CURRENCY_STYLE[code];
  if (!style) return `${num} ${code}`;
  if (style.pos === "suffix") return `${num} ${style.sym}`;
  return `${style.sym}${num}${style.code ? ` ${code}` : ""}`;
}

export function nodePriceLabel(
  node: { commerce?: { price?: unknown; currency?: unknown } | null } | null | undefined,
  lang = "es",
): string {
  const c = node?.commerce;
  if (!c || c.price === undefined) return "";
  return formatPriceLabel(c.price, c.currency, lang);
}
