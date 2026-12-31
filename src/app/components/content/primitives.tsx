import { useCallback, useEffect, useRef, useState } from "react";import { normalizeNodeContent, type ChecklistItem, type NodeContentBlock, type NodeContentType } from "../../../core/content";import { htmlToPlain } from "../../../core/richtext";
import type { IconName } from "../Icon";import { formatAttachmentSize } from "../AttachmentsBlock";
import type { Lang, Strings } from "../../../strings";import { intlLocaleOf } from "../../i18nPaths";
import { cxT , normLang} from "../../../i18n/cx";


/* ------------------------------------------------------------------ */
/* Tipos y utilidades                                                  */
/* ------------------------------------------------------------------ */

export type BlockOf<T extends NodeContentType> = Extract<NodeContentBlock, { type: T }>;

/** Props de cada editor de tipo: bloque normalizado + commit al padre. */
export interface EditorProps<B extends NodeContentBlock> {
  block: B;
  /** Sustituye el bloque por `next` (coalesceKey = clave de tecleo del campo). */
  update: (next: B, coalesceKey?: string) => void;
}

/** Icono por tipo de objeto (para chips, tarjetas y menú de añadir). */
export const TYPE_ICON: Record<NodeContentType, IconName> = {
  text: "pencil",
  image: "image",
  link: "link",
  file: "paperclip",
  checklist: "checklist",
  table: "table",
  kpi: "chart",
  event: "calendar",
  person: "user",
  budget: "wallet",
  decision: "scale",
  code: "code",
  embed: "globe",
  quiz: "target",
  textart: "pencil",
};

/** Grupos del menú «Añadir objeto» (orden de presentación). */
export const ADD_GROUPS: ReadonlyArray<{
  key: "basics" | "data" | "extra";
  types: readonly NodeContentType[];
}> = [
  { key: "basics", types: ["text", "image", "link", "file", "textart"] },
  { key: "data", types: ["checklist", "table", "kpi", "budget", "decision"] },
  { key: "extra", types: ["event", "person", "code", "embed", "quiz"] },
];

/** Tipos que necesitan un compositor (no tienen un valor por defecto válido). */
export const COMPOSER_TYPES: readonly NodeContentType[] = [
  "link",
  "embed",
  "image",
  "file",
  "person",
];

function oneLine(s: string, max = 96): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Host legible de una URL (o el propio texto si no es http/https). */
export function urlHost(raw: string): string {
  const s = raw.trim();
  try {
    const u = new URL(s);
    return u.hostname.replace(/^www\./i, "") || s;
  } catch {
    return s.replace(/^mailto:/i, "");
  }
}

const IMAGE_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
const GENERIC_DATA_RE =
  /^data:([a-z0-9][a-z0-9!#$&^_.+-]{0,60}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,60});base64,([A-Za-z0-9+/=\s]+)$/i;
const UNSAFE_MIME_RE =
  /^(?:text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml|(?:text|application)\/(?:javascript|ecmascript|x-javascript)|application\/x-shockwave-flash)$/i;
const MAILTO_RE = /^mailto:[^\s]+$/i;

/** ¿URL de enlace válida para el núcleo? (http/https con host o mailto:, ≤ 500). */
export function isValidLinkUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.length > 500 || /[\u0000-\u001f\u007f\s]/.test(s)) return false;
  if (MAILTO_RE.test(s)) return true;
  if (!/^https?:\/\//i.test(s)) return false;
  try {
    const u = new URL(s);
    return (u.protocol === "http:" || u.protocol === "https:") && !!u.hostname;
  } catch {
    return false;
  }
}

/** ¿URL de embed válida? (sólo https:// con host, ≤ 1 000). */
export function isValidEmbedUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.length > 1000 || /[\u0000-\u001f\u007f\s]/.test(s)) return false;
  if (!/^https:\/\//i.test(s)) return false;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && !!u.hostname;
  } catch {
    return false;
  }
}

/** ¿Data URL de imagen aceptable para un bloque? (png/jpeg/jpg/webp/gif, ≤ 420 000). */
export function isValidImageData(raw: string): boolean {
  const s = raw.trim();
  return !!s && s.length <= 420000 && IMAGE_DATA_RE.test(s);
}


/** ¿Data URL de archivo embebible? (mime seguro base64, ≤ 4 000 000). */
export function isValidFileData(raw: string): boolean {
  const s = raw.trim();
  if (!s || s.length > 4_000_000) return false;
  const m = GENERIC_DATA_RE.exec(s);
  if (!m || UNSAFE_MIME_RE.test(m[1])) return false;
  const payload = m[2].replace(/\s+/g, "");
  return !!payload && payload.length % 4 !== 1 && /^[A-Za-z0-9+/]+={0,2}$/.test(payload);
}

/** «Hoy» en `YYYY-MM-DD` local (fecha válida para el núcleo). */
export function todayYmd(): string {
  const d = new Date();
  const y = String(d.getFullYear()).padStart(4, "0");
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Lee un archivo como data URL (base64). */
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    try {
      const fr = new FileReader();
      fr.onload = () => resolve(typeof fr.result === "string" ? fr.result : "");
      fr.onerror = () => reject(new Error("read-failed"));
      fr.readAsDataURL(file);
    } catch (err) {
      reject(err instanceof Error ? err : new Error("read-failed"));
    }
  });
}


/** Formatea una duración ms como `m:ss` (o `h:mm:ss`). */
export function formatDuration(ms: number | undefined): string {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "";
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Importe con la moneda del presupuesto (fallback `n CC`). */
export function formatMoney(n: number, currency: string, lang: Lang): string {
  const value = Number.isFinite(n) ? n : 0;
  const cur = /^[A-Z]{3}$/.test(currency) ? currency : "USD";
  
  const nLang = normLang(lang);
  const comma = nLang === "es" || nLang === "pt" || nLang === "fr" || nLang === "it" || nLang === "id";
  try {
    return new Intl.NumberFormat(intlLocaleOf(lang, "es-MX") ?? "es-MX", {
      style: "currency",
      currency: cur,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    const fixed = value.toFixed(2);
    return `${comma ? fixed.replace(".", ",") : fixed} ${cur}`;
  }
}

/** Totales del presupuesto: subtotal, descuento, impuesto y total. */
export function budgetTotals(b: {
  lines: ReadonlyArray<{ qty: number; price: number }>;
  taxPct?: number;
  discountPct?: number;
}): { subtotal: number; discount: number; tax: number; total: number } {
  let subtotal = 0;
  for (const ln of b.lines) {
    const q = Number.isFinite(ln.qty) ? ln.qty : 0;
    const p = Number.isFinite(ln.price) ? ln.price : 0;
    subtotal += q * p;
  }
  const dPct = Math.min(100, Math.max(0, Number.isFinite(b.discountPct) ? Number(b.discountPct) : 0));
  const tPct = Math.min(100, Math.max(0, Number.isFinite(b.taxPct) ? Number(b.taxPct) : 0));
  const discount = subtotal * (dPct / 100);
  const taxed = subtotal - discount;
  const tax = taxed * (tPct / 100);
  return { subtotal, discount, tax, total: taxed + tax };
}

/** Siguiente id de ítem de checklist (`i1..iN`) libre. */
export function nextItemId(items: ReadonlyArray<{ id: string }>): string {
  const used = new Set(items.map((i) => i.id));
  let n = 1;
  while (used.has(`i${n}`)) n++;
  return `i${n}`;
}

/** Resumen de una línea del bloque para la tarjeta plegada. */
export function blockSummary(b: NodeContentBlock, S: Strings, lang: Lang): string {
  const C = S.content;
  switch (b.type) {
    case "text":
      return oneLine(b.text || (b.html ? htmlToPlain(b.html) : "")) || C.empty;
    case "image":
      return oneLine(b.caption || C.types.image);
    case "link":
      return oneLine(`${urlHost(b.url)}${b.description ? ` · ${b.description}` : ""}`);
    case "file":
      return oneLine(`${b.name}${typeof b.size === "number" && b.size > 0 ? ` · ${formatAttachmentSize(b.size, lang)}` : ""}${b.dataUrl ? "" : ` · ${C.noData}`}`);
    case "checklist": {
      const total = b.items.length;
      const done = b.items.filter((i) => i.done).length;
      const first = b.items[0]?.text ?? "";
      return oneLine(`${C.doneOf.replace("{done}", String(done)).replace("{total}", String(total))}${first ? ` · ${first}` : ""}`);
    }
    case "table": {
      const head = b.columns.filter((c) => c.trim() !== "").slice(0, 3).join(" · ");
      return oneLine(`${b.columns.length} × ${b.rows.length}${head ? ` · ${head}` : ""}`);
    }
    case "kpi":
      return oneLine(`${b.label || C.types.kpi}: ${b.value}${b.unit ? ` ${b.unit}` : ""}`);
    case "event": {
      const span = b.start && b.end && b.end !== b.start ? `${b.start} → ${b.end}` : b.start || b.end || "";
      return oneLine([span, b.location].filter(Boolean).join(" · ") || b.title || C.types.event);
    }
    case "person":
      return oneLine([b.name, b.role, b.org].filter(Boolean).join(" · "));
    case "budget": {
      const t = budgetTotals(b);
      const cur = b.currency || "USD";
      const n = b.lines.length;
      const word = cxT(lang, n === 1 ? "línea" : "líneas", n === 1 ? "line" : "lines", n === 1 ? "linha" : "linhas", n === 1 ? "ligne" : "lignes", n === 1 ? "Zeile" : "Zeilen");
      return oneLine(`${formatMoney(t.total, cur, lang)} · ${n} ${word}`);
    }
    case "decision": {
      const top = [...b.options].sort((a, c) => c.votes - a.votes)[0];
      return oneLine(top ? `${top.text} · ${top.votes} ${C.votes.toLowerCase()}` : C.types.decision);
    }
    case "code": {
      const first = b.code.split("\n").find((l) => l.trim() !== "") ?? "";
      return oneLine(`${b.lang ? `${b.lang} · ` : ""}${first}`);
    }
    case "embed":
      return oneLine(urlHost(b.url));
    case "quiz": {
      const n = b.options.length;
      const word = n === 1 ? C.quizOptionOne : C.quizOptionMany;
      return oneLine(`${oneLine(b.question || C.types.quiz)} · ${n} ${word}`);
    }
    case "textart":
      return oneLine(b.art?.text || C.types.textart);
  }
}

/* ------------------------------------------------------------------ */
/* Borrador local con confirmación validada                            */
/* ------------------------------------------------------------------ */

/** Bloque normalizado tal como lo guardará el store (null si no sobrevive). */
export function normalizedOne(raw: NodeContentBlock): NodeContentBlock | null {
  const out = normalizeNodeContent([raw]);
  return out && out.length === 1 ? out[0] : null;
}

/** JSON canónico del bloque tal como quedará en el store tras normalizar. */
function canonicalJson(raw: NodeContentBlock): string {
  return JSON.stringify(normalizedOne(raw));
}

/**
 * Borrador local de un bloque. `change(next, opts)` actualiza el borrador y,
 * si `opts.valid !== false`, confirma `opts.commit ?? next` al store (con
 * `opts.coalesceKey`). Un cambio externo del bloque (Deshacer u otro editor)
 * resincroniza el borrador; nuestro propio commit no lo pisa.
 */
export function useBlockDraft<B extends NodeContentBlock>(
  block: B,
  update: (next: B, coalesceKey?: string) => void,
): {
  draft: B;
  change: (next: B, opts?: { valid?: boolean; coalesceKey?: string; commit?: B }) => void;
  reset: () => void;
} {
  const [draft, setDraft] = useState<B>(block);
  const sourceJson = JSON.stringify(block);
  const pendingRef = useRef<string | null>(null);

  useEffect(() => {
    if (pendingRef.current !== null && pendingRef.current === sourceJson) {
      pendingRef.current = null;
      return;
    }
    pendingRef.current = null;
    setDraft(block);
    // `sourceJson` resume el bloque; `block` es el valor de este render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceJson]);

  const change = useCallback(
    (next: B, opts?: { valid?: boolean; coalesceKey?: string; commit?: B }) => {
      setDraft(next);
      if (opts?.valid === false) {
        pendingRef.current = null;
        return;
      }
      const payload = opts?.commit ?? next;
      pendingRef.current = canonicalJson(payload);
      update(payload, opts?.coalesceKey);
    },
    [update],
  );

  const reset = useCallback(() => {
    pendingRef.current = null;
    setDraft(block);
  }, [block]);

  return { draft, change, reset };
}

/** Copia del borrador con el título fijado (sin `title` si queda vacío). */
export function withTitle<B extends NodeContentBlock>(draft: B, value: string): B {
  const next = { ...draft } as B & { title?: string };
  if (value.trim() === "") delete next.title;
  else next.title = value;
  return next;
}

/** Título opcional común a todos los objetos (se guarda con coalesce `title`). */
export function TitleField({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder: string;
}): JSX.Element {
  return (
    <label className="cnt-field cnt-field-title">
      <span className="cnt-label">{label}</span>
      <input
        type="text"
        className="field-input cnt-input"
        data-testid="content-title"
        value={value}
        maxLength={120}
        spellCheck={false}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Fechas / checklist helpers                                          */
/* ------------------------------------------------------------------ */

/** Ítems con texto visible (para confirmar al store sin perder borradores vacíos). */
export function committableChecklist(items: readonly ChecklistItem[]): ChecklistItem[] {
  const out: ChecklistItem[] = [];
  for (const it of items) {
    if (it.text.trim() !== "") out.push(it);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Entrada numérica tolerante (borrador de texto + commit al parsear)  */
/* ------------------------------------------------------------------ */

/** Número desde texto (coma o punto decimal); null si no es un número utilizable. */
export function parseDecimal(raw: string): number | null {
  const t = raw.trim();
  if (t === "") return null;
  if (!/^[-+]?[\d.,\s]+$/.test(t)) return null;
  let s = t.replace(/\s+/g, "");
  if (s.includes(",") && s.includes(".")) s = s.replace(/,/g, "");
  else if (s.includes(",")) s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Input numérico controlado con borrador de texto local: permite teclear
 * «12.», «1,5» o vaciar sin saltos de cursor; confirma al parsear un número
 * finito (acotado a [min, max]). Al salir, si el texto no es número, restaura
 * el último valor válido.
 */
export function NumInput({
  value,
  onChange,
  min,
  max,
  testId,
  ariaLabel,
  placeholder,
  className,
  disabled,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  testId?: string;
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}): JSX.Element {
  const clamp = (n: number): number => {
    let v = n;
    if (typeof min === "number" && v < min) v = min;
    if (typeof max === "number" && v > max) v = max;
    return v;
  };
  const show = (n: number): string => (Number.isFinite(n) ? String(n) : "");
  const [raw, setRaw] = useState<string>(() => show(value));
  const focusedRef = useRef(false);
  const lastRef = useRef<number>(value);

  useEffect(() => {
    const changed = lastRef.current !== value;
    lastRef.current = value;
    if (!focusedRef.current && changed) setRaw(show(value));
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      className={className ?? "field-input cnt-input cnt-num"}
      data-testid={testId}
      aria-label={ariaLabel}
      placeholder={placeholder}
      disabled={disabled}
      value={raw}
      autoComplete="off"
      spellCheck={false}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => {
        const v = e.target.value;
        setRaw(v);
        const n = parseDecimal(v);
        if (n !== null) {
          const c = clamp(n);
          lastRef.current = c;
          onChange(c);
        }
      }}
      onBlur={() => {
        focusedRef.current = false;
        const n = parseDecimal(raw);
        if (n === null) {
          setRaw(show(value));
        } else {
          const c = clamp(n);
          setRaw(show(c));
          if (c !== value) {
            lastRef.current = c;
            onChange(c);
          }
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}
