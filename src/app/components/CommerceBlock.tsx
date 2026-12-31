import { useEffect, useMemo, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from "react";import { ENRAMADA_MAX_COMMERCE_ITEM, ENRAMADA_MAX_COMMERCE_ITEMS, ENRAMADA_MAX_CTA, ENRAMADA_MAX_SKU, ENRAMADA_NODE_ROLES, cleanCommerce, cleanCommerceUrl, migrateCommerceFromNote, type EnramadaCommerce, type EnramadaNodeRole } from "../../core/model";import { STRINGS, type Lang } from "../../strings";import { Icon } from "./Icon";

/** Campos de texto del bloque (clave de borrador = clave de `commerce`). */
export type CommerceFieldKey = "price" | "currency" | "sku" | "stock" | "cta" | "ctaUrl" | "tags" | "variants";

export const COMMERCE_FIELD_KEYS: readonly CommerceFieldKey[] = [
  "price",
  "currency",
  "sku",
  "stock",
  "cta",
  "ctaUrl",
  "tags",
  "variants",
] as const;

/** `data-testid` estable de cada campo (también usado para no pisar el campo enfocado). */
export const COMMERCE_FIELD_TESTID: Record<CommerceFieldKey, string> = {
  price: "commerce-price",
  currency: "commerce-currency",
  sku: "commerce-sku",
  stock: "commerce-stock",
  cta: "commerce-cta",
  ctaUrl: "commerce-cta-url",
  tags: "commerce-tags",
  variants: "commerce-variants",
};

/** Lista de borradores de texto a partir de los datos comerciales. */
export function commerceDraftsFrom(commerce: EnramadaCommerce | null | undefined): Record<CommerceFieldKey, string> {
  const c = commerce ?? {};
  return {
    price: c.price !== undefined ? String(c.price) : "",
    currency: c.currency ?? "",
    sku: c.sku ?? "",
    stock: c.stock !== undefined ? String(c.stock) : "",
    cta: c.cta ?? "",
    ctaUrl: c.ctaUrl ?? "",
    tags: (c.tags ?? []).join(", "),
    variants: (c.variants ?? []).join(", "),
  };
}

/** Lista separada por comas (o punto y coma) → textos limpios, ≤ 12, ≤ 40. */
export function parseCommerceListDraft(raw: string): string[] {
  const out: string[] = [];
  for (const piece of String(raw ?? "").split(/[,;]+/)) {
    const s = piece.replace(/\s+/g, " ").trim().slice(0, ENRAMADA_MAX_COMMERCE_ITEM);
    if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
    if (out.length >= ENRAMADA_MAX_COMMERCE_ITEMS) break;
  }
  return out;
}

/**
 * Precio escrito a mano → número ≥ 0 (2 decimales) o null si no es válido.
 * Acepta `12`, `12,50`, `12.50`, `1.234,56`, `1,234.56`.
 */
export function parseCommercePriceDraft(raw: string): number | null {
  const s = String(raw ?? "").trim().replace(/\s+/g, "");
  if (!s || !/^[\d.,]+$/.test(s)) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let t: string;
  if (lastComma >= 0 && lastDot >= 0) {
    t = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const parts = s.split(",");
    t = parts.length === 2 && parts[1].length >= 1 && parts[1].length <= 2 ? `${parts[0]}.${parts[1]}` : s.replace(/,/g, "");
  } else if (lastDot >= 0) {
    const parts = s.split(".");
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1 && parts[0].length <= 3)) {
      t = parts.join("");
    } else {
      t = s;
    }
  } else {
    t = s;
  }
  if (!/^\d+(?:\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

/** Resumen de una línea para la tarjeta plegable («Producto · 120 MXN · Agotado»). */
export function commerceSummary(role: EnramadaNodeRole | null | undefined, commerce: EnramadaCommerce | null | undefined, lang: Lang): string {
  const S = STRINGS[lang];
  const c = commerce ?? null;
  if (!c && !role) return S.commerce.summaryEmpty;
  const parts: string[] = [S.commerce.roles[role ?? "page"]];
  if (c && c.price !== undefined) parts.push(`${c.price}${c.currency ? ` ${c.currency}` : ""}`);
  else if (c && c.currency) parts.push(c.currency);
  if (c && c.sku) parts.push(`SKU ${c.sku}`);
  if (c && c.stock !== undefined) parts.push(c.stock <= 0 ? S.commerce.soldOut : `${S.commerce.stock} ${c.stock}`);
  if (c && c.tags && c.tags.length > 0) parts.push(`${c.tags.length} ${S.commerce.tags.toLowerCase()}`);
  return parts.join(" · ");
}

export interface CommerceBlockProps {
  nodeId: string;
  role?: EnramadaNodeRole | null;
  commerce?: EnramadaCommerce | null;
  note: string;
  lang: Lang;
  onChange: (role: EnramadaNodeRole | null, commerce: EnramadaCommerce | null) => void;
  onMigrate: () => void;
}

export function CommerceBlock({ nodeId, role, commerce, note, lang, onChange, onMigrate }: CommerceBlockProps): JSX.Element {
  const S = STRINGS[lang];
  const currentRole: EnramadaNodeRole | null = role ?? null;
  const [drafts, setDrafts] = useState<Record<CommerceFieldKey, string>>(() => commerceDraftsFrom(commerce));
  const [error, setError] = useState<string | null>(null);
  const commerceKey = useMemo(() => JSON.stringify(commerce ?? null), [commerce]);

  /* Otro nodo: se reinician todos los borradores. */
  useEffect(() => {
    setDrafts(commerceDraftsFrom(commerce));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId]);

  /* Cambió el comercio guardado (stepper, deshacer, detectar…): se sincronizan
   * los campos que no tienen el foco para no pisar lo que se está tecleando. */
  useEffect(() => {
    setDrafts((prev) => {
      const next = commerceDraftsFrom(commerce);
      const out = { ...next };
      for (const key of COMMERCE_FIELD_KEYS) {
        const active = typeof document !== "undefined" ? document.activeElement?.getAttribute("data-testid") : "";
        if (active === COMMERCE_FIELD_TESTID[key]) out[key] = prev[key];
      }
      return out;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commerceKey]);

  /* Pista: cuántos campos comerciales se pueden detectar en la nota. */
  const detectedHint = useMemo(() => {
    const detected = migrateCommerceFromNote("", note ?? "", currentRole ?? undefined);
    return detected ? Object.keys(detected).length : 0;
  }, [note, currentRole]);

  const setDraft = (key: CommerceFieldKey, value: string): void => {
    setDrafts((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const resetDraft = (key: CommerceFieldKey): void => {
    setDrafts((prev) => ({ ...prev, [key]: commerceDraftsFrom(commerce)[key] }));
    setError(null);
  };

  const commitField = (key: CommerceFieldKey, rawValue: string): void => {
    const base: EnramadaCommerce = { ...(commerce ?? {}) };
    const v = rawValue.trim();
    setError(null);
    switch (key) {
      case "price": {
        if (v === "") delete base.price;
        else {
          const n = parseCommercePriceDraft(v);
          if (n === null) {
            setError(S.commerce.invalidPrice);
            return;
          }
          base.price = n;
        }
        break;
      }
      case "currency": {
        const up = v.toUpperCase();
        if (up === "") {
          delete base.currency;
        } else if (!/^[A-Z]{3}$/.test(up)) {
          setError(S.commerce.invalidCurrency);
          return;
        } else {
          base.currency = up;
        }
        setDrafts((prev) => ({ ...prev, currency: up }));
        break;
      }
      case "sku": {
        if (v === "") delete base.sku;
        else base.sku = v.slice(0, ENRAMADA_MAX_SKU);
        break;
      }
      case "stock": {
        if (v === "") delete base.stock;
        else if (!/^\d+$/.test(v)) {
          setError(S.commerce.invalidStock);
          return;
        } else {
          base.stock = Math.min(Number(v), 1_000_000_000);
        }
        break;
      }
      case "cta": {
        if (v === "") delete base.cta;
        else base.cta = v.slice(0, ENRAMADA_MAX_CTA);
        break;
      }
      case "ctaUrl": {
        if (v === "") delete base.ctaUrl;
        else if (!cleanCommerceUrl(v)) {
          setError(S.commerce.invalidUrl);
          return;
        } else {
          base.ctaUrl = v;
        }
        break;
      }
      case "tags": {
        const list = parseCommerceListDraft(rawValue);
        if (list.length === 0) delete base.tags;
        else base.tags = list;
        break;
      }
      case "variants": {
        const list = parseCommerceListDraft(rawValue);
        if (list.length === 0) delete base.variants;
        else base.variants = list;
        break;
      }
      default:
        break;
    }
    const clean = cleanCommerce(base) ?? null;
    onChange(currentRole, clean);
  };

  const pickRole = (r: EnramadaNodeRole): void => {
    if (currentRole === r || (currentRole === null && r === "page")) return;
    setError(null);
    onChange(r, commerce ? cleanCommerce(commerce) ?? null : null);
  };

  const inputProps = (key: CommerceFieldKey) => ({
    "data-testid": COMMERCE_FIELD_TESTID[key],
    value: drafts[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setDraft(key, e.target.value),
    onBlur: (e: FocusEvent<HTMLInputElement>) => commitField(key, e.target.value),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitField(key, (e.target as HTMLInputElement).value);
        (e.target as HTMLInputElement).blur();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        resetDraft(key);
        (e.target as HTMLInputElement).blur();
      }
    },
  });

  return (
    <section className="com-block" data-testid="commerce-block" data-node-id={nodeId} aria-label={S.commerce.title}>
      <div className="com-head">
        <span className="com-title">{S.commerce.title}</span>
        <span className="com-summary" data-testid="commerce-summary" title={commerceSummary(currentRole, commerce, lang)}>
          {commerceSummary(currentRole, commerce, lang)}
        </span>
      </div>

      <div className="com-roles" role="group" aria-label={S.commerce.roleLabel}>
        {ENRAMADA_NODE_ROLES.map((r) => {
          const on = (currentRole ?? "page") === r;
          return (
            <button
              key={r}
              type="button"
              className={`com-role${on ? " is-on" : ""}`}
              data-testid={`commerce-role-${r}`}
              aria-pressed={on}
              onClick={() => pickRole(r)}
            >
              {S.commerce.roles[r]}
            </button>
          );
        })}
      </div>

      <div className="com-grid">
        <label className="com-field com-field-price">
          <span className="com-label">{S.commerce.price}</span>
          <input
            className="com-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={S.commerce.pricePlaceholder}
            title={S.commerce.priceHint}
            {...inputProps("price")}
          />
        </label>
        <label className="com-field com-field-currency">
          <span className="com-label">{S.commerce.currency}</span>
          <input
            className="com-input com-input-short"
            type="text"
            autoComplete="off"
            maxLength={3}
            placeholder={S.commerce.currencyPlaceholder}
            {...inputProps("currency")}
          />
        </label>
        <label className="com-field com-field-sku">
          <span className="com-label">{S.commerce.sku}</span>
          <input
            className="com-input"
            type="text"
            autoComplete="off"
            maxLength={ENRAMADA_MAX_SKU}
            placeholder={S.commerce.skuPlaceholder}
            {...inputProps("sku")}
          />
        </label>
        <label className="com-field com-field-stock">
          <span className="com-label">{S.commerce.stock}</span>
          <input
            className="com-input com-input-short"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={S.commerce.stockPlaceholder}
            {...inputProps("stock")}
          />
        </label>
        <label className="com-field com-field-cta">
          <span className="com-label">{S.commerce.cta}</span>
          <input
            className="com-input"
            type="text"
            autoComplete="off"
            maxLength={ENRAMADA_MAX_CTA}
            placeholder={S.commerce.ctaPlaceholder}
            title={S.commerce.ctaHint}
            {...inputProps("cta")}
          />
        </label>
        <label className="com-field com-field-cta-url">
          <span className="com-label">{S.commerce.ctaUrl}</span>
          <input
            className="com-input"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder={S.commerce.ctaUrlPlaceholder}
            title={S.commerce.ctaHint}
            {...inputProps("ctaUrl")}
          />
        </label>
        <label className="com-field com-field-tags">
          <span className="com-label">{S.commerce.tags}</span>
          <input
            className="com-input"
            type="text"
            autoComplete="off"
            placeholder={S.commerce.tagsPlaceholder}
            title={S.commerce.listHint}
            {...inputProps("tags")}
          />
        </label>
        <label className="com-field com-field-variants">
          <span className="com-label">{S.commerce.variants}</span>
          <input
            className="com-input"
            type="text"
            autoComplete="off"
            placeholder={S.commerce.variantsPlaceholder}
            title={S.commerce.listHint}
            {...inputProps("variants")}
          />
        </label>
      </div>

      {error ? (
        <p className="com-error" data-testid="commerce-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="com-actions">
        <button
          type="button"
          className="btn btn-sm com-migrate"
          data-testid="commerce-migrate"
          title={S.commerce.migrateHint}
          onClick={() => {
            setError(null);
            onMigrate();
          }}
        >
          <Icon name="sparkles" size={14} />
          <span>{S.commerce.migrate}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm btn-danger com-clear"
          data-testid="commerce-clear"
          title={S.commerce.clear}
          onClick={() => {
            setError(null);
            onChange(currentRole, null);
          }}
        >
          <Icon name="trash" size={14} />
          <span>{S.commerce.clear}</span>
        </button>
      </div>

      <p className="com-hint" data-testid="commerce-note-hint">
        {detectedHint > 0 ? S.commerce.noteHint.replace("{n}", String(detectedHint)) : S.commerce.noteHintNone}
      </p>
    </section>
  );
}

export default CommerceBlock;
