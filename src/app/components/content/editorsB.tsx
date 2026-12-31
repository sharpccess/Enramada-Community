import { useEffect, useRef, useState, type CSSProperties } from "react";import { MAX_BUDGET_CONCEPT, MAX_BUDGET_LINES, MAX_CODE, MAX_CODE_LANG, MAX_CONTENT_NOTE, MAX_DECISION_CRITERIA, MAX_DECISION_CRITERION_NAME, MAX_DECISION_OPTION_TEXT, MAX_DECISION_OPTIONS, MAX_DECISION_QUESTION, MAX_EMBED_URL, MAX_EVENT_LOCATION, MAX_KPI_LABEL, MAX_KPI_TARGET, MAX_KPI_TREND, MAX_KPI_UNIT, MAX_KPI_VALUE, MAX_PERSON_EMAIL, MAX_PERSON_NAME, MAX_PERSON_ORG, MAX_PERSON_PHONE, MAX_PERSON_ROLE, MAX_QUIZ_EXPLANATION, MAX_QUIZ_OPTION, MAX_QUIZ_OPTIONS, MAX_QUIZ_QUESTION, MIN_QUIZ_OPTIONS, type BudgetBlock, type BudgetLine, type CodeBlock, type DecisionBlock, type DecisionCriterion, type DecisionOption, type EmbedBlock, type EventBlock, type KpiBlock, type PersonBlock, type QuizBlock, type QuizOption } from "../../../core/content";import { resizeImageFile } from "../../../platform";import { useApp, useStrings } from "../../store";import { Icon } from "../Icon";import { NumInput, TitleField, budgetTotals, formatDuration, formatMoney, isValidEmbedUrl, isValidImageData, normalizedOne, urlHost, useBlockDraft, withTitle, type EditorProps } from "./primitives";


const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;

/* ================================================================== */
/* KPI                                                                 */
/* ================================================================== */

export function KpiEditor({ block, update }: EditorProps<KpiBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change, reset } = useBlockDraft(block, update);
  const [trendRaw, setTrendRaw] = useState(() => (block.trend ?? []).join(", "));
  const trendSentRef = useRef<string | null>(null);
  const blockTrendJson = JSON.stringify(block.trend ?? []);

  /* Resincroniza el texto de tendencia sólo si el cambio es externo. */
  useEffect(() => {
    if (trendSentRef.current !== null && trendSentRef.current === blockTrendJson) {
      trendSentRef.current = null;
      return;
    }
    trendSentRef.current = null;
    setTrendRaw((block.trend ?? []).join(", "));
  }, [blockTrendJson]);

  const labelOk = (k: KpiBlock): boolean => k.label.trim() !== "" || k.value.trim() !== "";
  const apply = (patch: Partial<KpiBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as KpiBlock;
    change(next, { valid: labelOk(next), coalesceKey: key });
  };

  const setTrend = (v: string): void => {
    setTrendRaw(v);
    const nums = v
      .split(/[;,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => Number(s.replace(",", ".")))
      .filter((n) => Number.isFinite(n))
      .slice(0, MAX_KPI_TREND)
      .map((n) => Math.max(-1_000_000, Math.min(1_000_000, n)));
    const next = { ...draft, trend: nums.length > 0 ? nums : undefined } as KpiBlock;
    const norm = normalizedOne(next);
    const canonicalTrend = norm && norm.type === "kpi" ? JSON.stringify(norm.trend ?? []) : "[]";
    trendSentRef.current = canonicalTrend;
    change(next, { valid: labelOk(next), coalesceKey: "trend" });
  };

  const trend = draft.trend ?? [];
  const min = trend.length > 0 ? Math.min(...trend) : 0;
  const max = trend.length > 0 ? Math.max(...trend) : 1;
  const span = max - min || 1;
  const points = trend
    .map((n, i) => {
      const x = trend.length === 1 ? 50 : (i / (trend.length - 1)) * 100;
      const y = 26 - ((n - min) / span) * 22;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const accent = draft.color && HEX_RE.test(draft.color) ? draft.color : undefined;
  const valid = labelOk(draft);

  return (
    <div className="cnt-editor cnt-ed-kpi">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => {
          const next = withTitle(draft, v);
          change(next, { coalesceKey: "title", valid: labelOk(next) });
        }}
      />
      <div
        className="cnt-kpi-preview"
        data-testid="content-kpi-preview"
        style={accent ? ({ "--kpi-accent": accent } as CSSProperties) : undefined}
      >
        <span className="cnt-kpi-label">{draft.label || C.kpiLabel}</span>
        <span className="cnt-kpi-value">
          {draft.value || "—"}
          {draft.unit ? <span className="cnt-kpi-unit"> {draft.unit}</span> : null}
        </span>
        {draft.target ? <span className="cnt-kpi-target">{C.kpiTarget}: {draft.target}</span> : null}
        {trend.length > 0 ? (
          <svg className="cnt-kpi-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
            {trend.length === 1 ? (
              <circle cx="50" cy={26 - ((trend[0] - min) / span) * 22} r="2.6" />
            ) : (
              <polyline points={points} fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
        ) : null}
      </div>
      <div className="cnt-grid-2">
        <label className="cnt-field">
          <span className="cnt-label">{C.kpiLabel}</span>
          <input
            type="text"
            className="field-input cnt-input"
            data-testid="content-kpi-label"
            value={draft.label}
            maxLength={MAX_KPI_LABEL}
            placeholder={C.kpiLabel}
            onChange={(e) => apply({ label: e.target.value }, "label")}
            onBlur={() => {
              if (!valid) reset();
            }}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.kpiValue}</span>
          <input
            type="text"
            className="field-input cnt-input"
            data-testid="content-kpi-value"
            value={draft.value}
            maxLength={MAX_KPI_VALUE}
            placeholder={C.defaultKpiValue}
            onChange={(e) => apply({ value: e.target.value }, "value")}
            onBlur={() => {
              if (!valid) reset();
            }}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.kpiUnit}</span>
          <input
            type="text"
            className="field-input cnt-input"
            data-testid="content-kpi-unit"
            value={draft.unit ?? ""}
            maxLength={MAX_KPI_UNIT}
            placeholder="USD, %, kg…"
            onChange={(e) => apply({ unit: e.target.value }, "unit")}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.kpiTarget}</span>
          <input
            type="text"
            className="field-input cnt-input"
            data-testid="content-kpi-target"
            value={draft.target ?? ""}
            maxLength={MAX_KPI_TARGET}
            placeholder={C.kpiTarget}
            onChange={(e) => apply({ target: e.target.value }, "target")}
          />
        </label>
      </div>
      <label className="cnt-field">
        <span className="cnt-label">{C.kpiTrend}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-kpi-trend"
          value={trendRaw}
          placeholder={C.kpiTrendPlaceholder}
          spellCheck={false}
          onChange={(e) => setTrend(e.target.value)}
        />
      </label>
      <div className="cnt-row">
        <label className="cnt-color-field">
          <span className="cnt-label">{C.kpiColor}</span>
          <input
            type="color"
            className="cnt-color"
            data-testid="content-kpi-color"
            value={accent ?? "#2dd4bf"}
            aria-label={C.kpiColor}
            onChange={(e) => {
              const v = e.target.value.toLowerCase();
              if (HEX_RE.test(v)) apply({ color: v }, "color");
            }}
          />
        </label>
        {draft.color ? (
          <button
            type="button"
            className="btn btn-sm"
            data-testid="content-kpi-color-clear"
            onClick={() => apply({ color: undefined })}
          >
            <Icon name="close" size={13} />
            <span>{C.remove}</span>
          </button>
        ) : null}
      </div>
      {!valid ? (
        <span className="cnt-hint is-error" role="status">
          {C.kpiEmpty}
        </span>
      ) : null}
    </div>
  );
}

/* ================================================================== */
/* Evento                                                              */
/* ================================================================== */

export function EventEditor({ block, update }: EditorProps<EventBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change } = useBlockDraft(block, update);

  const datesOk = (e: EventBlock): boolean => !(e.start && e.end && e.end < e.start);
  const hasAny = (e: EventBlock): boolean =>
    !!(e.start || e.end || (e.title ?? "").trim() || (e.note ?? "").trim());
  const validOf = (e: EventBlock): boolean => datesOk(e) && hasAny(e);

  const apply = (patch: Partial<EventBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as EventBlock;
    change(next, { valid: validOf(next), coalesceKey: key });
  };

  const datesBad = !datesOk(draft);
  const emptyBad = !hasAny(draft);

  return (
    <div className="cnt-editor cnt-ed-event">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => {
          const next = withTitle(draft, v);
          change(next, { valid: validOf(next), coalesceKey: "title" });
        }}
      />
      <div className="cnt-grid-2">
        <label className="cnt-field">
          <span className="cnt-label">{C.eventStart}</span>
          <input
            type="date"
            className={`field-input cnt-input${datesBad ? " is-invalid" : ""}`}
            data-testid="content-event-start"
            value={draft.start ?? ""}
            onChange={(e) => apply({ start: e.target.value || undefined }, "start")}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.eventEnd}</span>
          <input
            type="date"
            className={`field-input cnt-input${datesBad ? " is-invalid" : ""}`}
            data-testid="content-event-end"
            value={draft.end ?? ""}
            onChange={(e) => apply({ end: e.target.value || undefined }, "end")}
          />
        </label>
      </div>
      {datesBad ? (
        <span className="cnt-hint is-error" role="status" data-testid="content-event-error">
          {C.endBeforeStart}
        </span>
      ) : null}
      <label className="cnt-switch">
        <input
          type="checkbox"
          data-testid="content-event-allday"
          checked={draft.allDay === true}
          onChange={(e) => apply({ allDay: e.target.checked ? true : undefined })}
        />
        <span>{C.eventAllDay}</span>
      </label>
      <label className="cnt-field">
        <span className="cnt-label">{C.eventLocation}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-event-location"
          value={draft.location ?? ""}
          maxLength={MAX_EVENT_LOCATION}
          placeholder={C.eventLocationPlaceholder}
          onChange={(e) => apply({ location: e.target.value }, "location")}
        />
      </label>
      <label className="cnt-field">
        <span className="cnt-label">{C.eventNote}</span>
        <textarea
          className="field-input cnt-textarea"
          data-testid="content-event-note"
          rows={2}
          maxLength={MAX_CONTENT_NOTE}
          value={draft.note ?? ""}
          placeholder={C.eventNotePlaceholder}
          onChange={(e) => apply({ note: e.target.value }, "note")}
        />
      </label>
      {emptyBad && !datesBad ? (
        <span className="cnt-hint is-error" role="status">
          {C.eventEmpty}
        </span>
      ) : null}
    </div>
  );
}

/* ================================================================== */
/* Persona                                                             */
/* ================================================================== */

export function PersonEditor({ block, update }: EditorProps<PersonBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const notify = useApp((s) => s.notify);
  const { draft, change, reset } = useBlockDraft(block, update);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const nameOk = (p: PersonBlock): boolean => p.name.trim() !== "";
  const emailRaw = (draft.email ?? "").trim();
  const emailOk = emailRaw === "" || EMAIL_RE.test(emailRaw);

  /**
   * Confirma el borrador: si el correo está a medias (no vacío e inválido),
   * el store conserva el último correo válido mientras se teclea.
   */
  const apply = (patch: Partial<PersonBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as PersonBlock;
    const nextEmail = (next.email ?? "").trim();
    const nextEmailOk = nextEmail === "" || EMAIL_RE.test(nextEmail);
    const commit = nextEmailOk ? next : ({ ...next, email: block.email } as PersonBlock);
    change(next, { valid: nameOk(next), coalesceKey: key, commit });
  };

  const pickAvatar = (file: File | null): void => {
    if (!file) return;
    if (!/^image\//i.test(file.type)) {
      setErr(C.readFailed);
      return;
    }
    setBusy(true);
    setErr("");
    void resizeImageFile(file, 160)
      .then((dataUrl) => {
        if (!isValidImageData(dataUrl)) throw new Error("too-big");
        apply({ avatar: dataUrl }, "avatar");
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error && e.message === "too-big" ? C.imageTooBig : C.readFailed;
        setErr(msg);
        notify(msg, "error");
      })
      .finally(() => setBusy(false));
  };

  return (
    <div className="cnt-editor cnt-ed-person">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => {
          const next = withTitle(draft, v);
          change(next, { valid: nameOk(next), coalesceKey: "title" });
        }}
      />
      <div className="cnt-person-head">
        <span className="cnt-avatar" aria-hidden="true">
          {draft.avatar ? <img src={draft.avatar} alt="" /> : <Icon name="user" size={22} />}
        </span>
        <div className="cnt-btn-row">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            tabIndex={-1}
            data-testid="content-avatar-input"
            onChange={(e) => {
              const f = e.target.files && e.target.files[0] ? e.target.files[0] : null;
              pickAvatar(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="btn btn-sm"
            data-testid="content-avatar-pick"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <Icon name="image" size={14} />
            <span>{busy ? C.reading : draft.avatar ? C.replaceImage : C.uploadAvatar}</span>
          </button>
          {draft.avatar ? (
            <button
              type="button"
              className="btn btn-sm"
              data-testid="content-avatar-remove"
              onClick={() => apply({ avatar: undefined }, "avatar")}
            >
              <Icon name="close" size={13} />
              <span>{C.avatarRemove}</span>
            </button>
          ) : null}
        </div>
      </div>
      {err ? (
        <span className="cnt-hint is-error" role="status">
          {err}
        </span>
      ) : null}
      <label className="cnt-field">
        <span className="cnt-label">{C.personName}</span>
        <input
          type="text"
          className={`field-input cnt-input${nameOk(draft) ? "" : " is-invalid"}`}
          data-testid="content-person-name"
          value={draft.name}
          maxLength={MAX_PERSON_NAME}
          placeholder={C.personName}
          onChange={(e) => apply({ name: e.target.value }, "name")}
          onBlur={() => {
            if (!nameOk(draft)) reset();
          }}
        />
      </label>
      {!nameOk(draft) ? (
        <span className="cnt-hint is-error" role="status">
          {C.personEmpty}
        </span>
      ) : null}
      <div className="cnt-grid-2">
        <label className="cnt-field">
          <span className="cnt-label">{C.personRole}</span>
          <input
            type="text"
            className="field-input cnt-input"
            data-testid="content-person-role"
            value={draft.role ?? ""}
            maxLength={MAX_PERSON_ROLE}
            onChange={(e) => apply({ role: e.target.value }, "role")}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.personOrg}</span>
          <input
            type="text"
            className="field-input cnt-input"
            data-testid="content-person-org"
            value={draft.org ?? ""}
            maxLength={MAX_PERSON_ORG}
            onChange={(e) => apply({ org: e.target.value }, "org")}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.personEmail}</span>
          <input
            type="email"
            className={`field-input cnt-input${emailOk ? "" : " is-invalid"}`}
            data-testid="content-person-email"
            value={draft.email ?? ""}
            maxLength={MAX_PERSON_EMAIL}
            placeholder="nombre@ejemplo.com"
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => apply({ email: e.target.value }, "email")}
          />
        </label>
        <label className="cnt-field">
          <span className="cnt-label">{C.personPhone}</span>
          <input
            type="tel"
            className="field-input cnt-input"
            data-testid="content-person-phone"
            value={draft.phone ?? ""}
            maxLength={MAX_PERSON_PHONE}
            onChange={(e) => apply({ phone: e.target.value }, "phone")}
          />
        </label>
      </div>
      {!emailOk ? (
        <span className="cnt-hint is-error" role="status" data-testid="content-person-email-error">
          {C.invalidEmail}
        </span>
      ) : null}
      <label className="cnt-field">
        <span className="cnt-label">{C.personNote}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-person-note"
          value={draft.note ?? ""}
          maxLength={MAX_CONTENT_NOTE}
          onChange={(e) => apply({ note: e.target.value }, "note")}
        />
      </label>
    </div>
  );
}

/* ================================================================== */
/* Presupuesto                                                         */
/* ================================================================== */

export function BudgetEditor({ block, update }: EditorProps<BudgetBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const lang = useApp((s) => s.lang);
  const { draft, change, reset } = useBlockDraft(block, update);
  const lines = draft.lines ?? [];
  const currency = draft.currency ?? "USD";
  const totals = budgetTotals({ lines, taxPct: draft.taxPct, discountPct: draft.discountPct });
  const valid = normalizedOne(draft) !== null;

  const apply = (patch: Partial<BudgetBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as BudgetBlock;
    /* Moneda a medias (p. ej. «EU»): se queda en el borrador y el store conserva la última válida. */
    const curOk = /^[A-Z]{3}$/.test(next.currency ?? "");
    const payload = curOk ? next : ({ ...next, currency: block.currency ?? "USD" } as BudgetBlock);
    change(next, {
      valid: normalizedOne(payload) !== null,
      coalesceKey: key,
      commit: payload,
    });
  };

  const setLine = (idx: number, patch: Partial<BudgetLine>, key?: string): void => {
    apply({ lines: lines.map((ln, i) => (i === idx ? { ...ln, ...patch } : ln)) }, key);
  };

  const addLine = (): void => {
    if (lines.length >= MAX_BUDGET_LINES) return;
    apply({ lines: [...lines, { concept: "", qty: 1, price: 0 }] });
  };

  const removeLine = (idx: number): void => {
    if (lines.length <= 1) return;
    apply({ lines: lines.filter((_, i) => i !== idx) });
  };

  return (
    <div className="cnt-editor cnt-ed-budget">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => {
          const next = withTitle(draft, v);
          change(next, { valid: normalizedOne(next) !== null, coalesceKey: "title" });
        }}
      />
      <div className="cnt-grid-2">
        <label className="cnt-field">
          <span className="cnt-label">{C.currency}</span>
          <input
            type="text"
            className="field-input cnt-input cnt-cur"
            data-testid="content-budget-currency"
            value={currency}
            maxLength={3}
            spellCheck={false}
            autoComplete="off"
            aria-label={C.currency}
            onChange={(e) => {
              const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
              apply({ currency: v }, "currency");
            }}
            onBlur={() => {
              if (!/^[A-Z]{3}$/.test(currency)) reset();
            }}
          />
        </label>
        <div className="cnt-grid-2">
          <label className="cnt-field">
            <span className="cnt-label">{C.tax}</span>
            <NumInput
              value={draft.taxPct ?? 0}
              min={0}
              max={100}
              testId="content-budget-tax"
              ariaLabel={C.tax}
              onChange={(n) => apply({ taxPct: n === 0 && draft.taxPct === undefined ? undefined : n }, "tax")}
            />
          </label>
          <label className="cnt-field">
            <span className="cnt-label">{C.discount}</span>
            <NumInput
              value={draft.discountPct ?? 0}
              min={0}
              max={100}
              testId="content-budget-discount"
              ariaLabel={C.discount}
              onChange={(n) => apply({ discountPct: n === 0 && draft.discountPct === undefined ? undefined : n }, "discount")}
            />
          </label>
        </div>
      </div>
      <div className="cnt-budget-lines">
        <div className="cnt-budget-head" aria-hidden="true">
          <span>{C.concept}</span>
          <span>{C.qty}</span>
          <span>{C.price}</span>
          <span />
        </div>
        {lines.map((ln, idx) => (
          <div key={idx} className="cnt-budget-line" data-testid="content-budget-line">
            <input
              type="text"
              className="field-input cnt-input"
              data-testid="content-budget-concept"
              value={ln.concept}
              maxLength={MAX_BUDGET_CONCEPT}
              placeholder={C.defaultBudgetConcept}
              aria-label={`${C.concept} ${idx + 1}`}
              onChange={(e) => setLine(idx, { concept: e.target.value }, `line:${idx}:concept`)}
            />
            <NumInput
              value={ln.qty}
              min={0}
              testId="content-budget-qty"
              ariaLabel={`${C.qty} ${idx + 1}`}
              onChange={(n) => setLine(idx, { qty: n }, `line:${idx}:qty`)}
            />
            <NumInput
              value={ln.price}
              min={0}
              testId="content-budget-price"
              ariaLabel={`${C.price} ${idx + 1}`}
              onChange={(n) => setLine(idx, { price: n }, `line:${idx}:price`)}
            />
            <button
              type="button"
              className="cnt-iconbtn"
              data-testid="content-budget-remove-line"
              aria-label={C.removeLine}
              title={C.removeLine}
              disabled={lines.length <= 1}
              onClick={() => removeLine(idx)}
            >
              <Icon name="close" size={13} />
            </button>
          </div>
        ))}
      </div>
      <div className="cnt-btn-row">
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-budget-add-line"
          disabled={lines.length >= MAX_BUDGET_LINES}
          onClick={addLine}
        >
          <Icon name="plus" size={14} />
          <span>{C.addLine}</span>
        </button>
      </div>
      {!valid ? (
        <span className="cnt-hint is-error" role="status">
          {C.budgetEmpty}
        </span>
      ) : null}
      <div className="cnt-budget-totals" data-testid="content-budget-totals">
        <div className="cnt-budget-row">
          <span>{C.subtotal}</span>
          <span data-testid="content-budget-subtotal">{formatMoney(totals.subtotal, currency, lang)}</span>
        </div>
        {totals.discount > 0 ? (
          <div className="cnt-budget-row">
            <span>{C.discount}</span>
            <span data-testid="content-budget-discount-value">−{formatMoney(totals.discount, currency, lang)}</span>
          </div>
        ) : null}
        {totals.tax > 0 ? (
          <div className="cnt-budget-row">
            <span>{C.tax}</span>
            <span data-testid="content-budget-tax-value">{formatMoney(totals.tax, currency, lang)}</span>
          </div>
        ) : null}
        <div className="cnt-budget-row is-total">
          <span>{C.total}</span>
          <strong data-testid="content-budget-total">{formatMoney(totals.total, currency, lang)}</strong>
        </div>
      </div>
      <label className="cnt-field">
        <span className="cnt-label">{C.budgetNote}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-budget-note"
          value={draft.note ?? ""}
          maxLength={MAX_CONTENT_NOTE}
          onChange={(e) => apply({ note: e.target.value }, "note")}
        />
      </label>
    </div>
  );
}

/* ================================================================== */
/* Decisión                                                            */
/* ================================================================== */

export function DecisionEditor({ block, update }: EditorProps<DecisionBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change, reset } = useBlockDraft(block, update);
  const options = draft.options ?? [];
  const criteria = draft.criteria ?? [];
  const valid = normalizedOne(draft) !== null;
  const totalVotes = options.reduce((sum, o) => sum + (Number.isFinite(o.votes) ? o.votes : 0), 0);
  const totalWeight = criteria.reduce((sum, c) => sum + (Number.isFinite(c.weight) ? c.weight : 0), 0);

  const apply = (patch: Partial<DecisionBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as DecisionBlock;
    change(next, { valid: normalizedOne(next) !== null, coalesceKey: key });
  };

  const setOption = (idx: number, patch: Partial<DecisionOption>, key?: string): void => {
    apply({ options: options.map((o, i) => (i === idx ? { ...o, ...patch } : o)) }, key);
  };

  const setCriterion = (idx: number, patch: Partial<DecisionCriterion>, key?: string): void => {
    apply({ criteria: criteria.map((c, i) => (i === idx ? { ...c, ...patch } : c)) }, key);
  };

  return (
    <div className="cnt-editor cnt-ed-decision">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => {
          const next = withTitle(draft, v);
          change(next, { valid: normalizedOne(next) !== null, coalesceKey: "title" });
        }}
      />
      <label className="cnt-field">
        <span className="cnt-label">{C.question}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-question"
          value={draft.question ?? ""}
          maxLength={MAX_DECISION_QUESTION}
          placeholder={C.questionPlaceholder}
          onChange={(e) => apply({ question: e.target.value }, "question")}
        />
      </label>
      <div className="cnt-subhead">
        <span className="cnt-label">{C.options}</span>
        <span className="cnt-submeta">
          {C.votes}: {totalVotes}
        </span>
      </div>
      <ul className="cnt-options">
        {options.map((opt, idx) => {
          const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
          return (
            <li key={idx} className="cnt-option" data-testid="content-decision-option">
              <div className="cnt-option-main">
                <input
                  type="text"
                  className="field-input cnt-input"
                  data-testid="content-option-text"
                  value={opt.text}
                  maxLength={MAX_DECISION_OPTION_TEXT}
                  placeholder={C.optionPlaceholder}
                  aria-label={`${C.optionPlaceholder} ${idx + 1}`}
                  onChange={(e) => setOption(idx, { text: e.target.value }, `option:${idx}:text`)}
                  onBlur={() => {
                    if (normalizedOne(draft) === null) reset();
                  }}
                />
                <button
                  type="button"
                  className="cnt-iconbtn"
                  data-testid="content-option-remove"
                  aria-label={C.removeOption}
                  title={C.removeOption}
                  disabled={options.length <= 1}
                  onClick={() => apply({ options: options.filter((_, i) => i !== idx) })}
                >
                  <Icon name="close" size={13} />
                </button>
              </div>
              <div className="cnt-option-meta">
                <div className="cnt-votes" role="group" aria-label={C.votes}>
                  <button
                    type="button"
                    className="cnt-iconbtn"
                    data-testid="content-option-vote-down"
                    aria-label={C.voteDown}
                    title={C.voteDown}
                    disabled={opt.votes <= 0}
                    onClick={() => setOption(idx, { votes: Math.max(0, Math.floor(opt.votes) - 1) }, `option:${idx}:votes`)}
                  >
                    <Icon name="minus" size={13} />
                  </button>
                  <span className="cnt-vote-count" data-testid="content-option-vote">
                    {opt.votes}
                  </span>
                  <button
                    type="button"
                    className="cnt-iconbtn"
                    data-testid="content-option-vote-up"
                    aria-label={C.voteUp}
                    title={C.voteUp}
                    onClick={() => setOption(idx, { votes: Math.floor(opt.votes) + 1 }, `option:${idx}:votes`)}
                  >
                    <Icon name="plus" size={13} />
                  </button>
                </div>
                <div className="cnt-bar" aria-hidden="true">
                  <span className="cnt-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="cnt-bar-label">{pct}%</span>
              </div>
            </li>
          );
        })}
      </ul>
      {!valid ? (
        <span className="cnt-hint is-error" role="status">
          {C.decisionEmpty}
        </span>
      ) : null}
      <div className="cnt-btn-row">
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-option-add"
          disabled={options.length >= MAX_DECISION_OPTIONS}
          onClick={() => apply({ options: [...options, { text: "", votes: 0 }] })}
        >
          <Icon name="plus" size={14} />
          <span>{C.addOption}</span>
        </button>
      </div>
      <div className="cnt-subhead">
        <span className="cnt-label">{C.criteria}</span>
        <span className="cnt-submeta">
          {C.weightTotal}: {totalWeight}%
        </span>
      </div>
      {criteria.length > 0 ? (
        <>
          <ul className="cnt-criteria">
            {criteria.map((cr, idx) => (
              <li key={idx} className="cnt-criterion" data-testid="content-decision-criterion">
                <input
                  type="text"
                  className="field-input cnt-input"
                  data-testid="content-criterion-name"
                  value={cr.name}
                  maxLength={MAX_DECISION_CRITERION_NAME}
                  aria-label={`${C.criteria} ${idx + 1}`}
                  onChange={(e) => setCriterion(idx, { name: e.target.value }, `crit:${idx}:name`)}
                />
                <NumInput
                  value={cr.weight}
                  min={0}
                  max={100}
                  className="field-input cnt-input cnt-num cnt-weight"
                  testId="content-criterion-weight"
                  ariaLabel={`${C.weight} ${idx + 1}`}
                  onChange={(n) => setCriterion(idx, { weight: n }, `crit:${idx}:weight`)}
                />
                <button
                  type="button"
                  className="cnt-iconbtn"
                  data-testid="content-criterion-remove"
                  aria-label={C.removeCriterion}
                  title={C.removeCriterion}
                  onClick={() => apply({ criteria: criteria.filter((_, i) => i !== idx) })}
                >
                  <Icon name="close" size={13} />
                </button>
              </li>
            ))}
          </ul>
          <div className="cnt-bar" aria-hidden="true" data-testid="content-criteria-bar">
            <span className="cnt-bar-fill" style={{ width: `${Math.min(100, totalWeight)}%` }} />
          </div>
        </>
      ) : null}
      <div className="cnt-btn-row">
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-criterion-add"
          disabled={criteria.length >= MAX_DECISION_CRITERIA}
          onClick={() => apply({ criteria: [...criteria, { name: "", weight: 10 }] })}
        >
          <Icon name="plus" size={14} />
          <span>{C.addCriterion}</span>
        </button>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Quiz                                                                */
/* ================================================================== */

/**
 * Editor del bloque `quiz` (patrón `DecisionEditor`): borrador local con
 * `useBlockDraft` y commit sólo cuando `normalizeNodeContent` sobrevive
 * (pregunta no vacía + al menos 2 opciones reales). Las opciones se editan
 * como borrador aunque una quede vacía; el bloque nunca desaparece a medio
 * teclear. `multiple` decide si se puede marcar más de una correcta; al
 * apagarlo se conserva sólo la primera (coherente con `cleanQuizBlock`).
 */
export function QuizEditor({ block, update }: EditorProps<QuizBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change, reset } = useBlockDraft(block, update);
  const options = draft.options ?? [];
  const multiple = draft.multiple === true;
  const valid = normalizedOne(draft) !== null;

  const apply = (patch: Partial<QuizBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as QuizBlock;
    change(next, { valid: normalizedOne(next) !== null, coalesceKey: key });
  };

  const setOption = (idx: number, patch: Partial<QuizOption>, key?: string): void => {
    apply({ options: options.map((o, i) => (i === idx ? { ...o, ...patch } : o)) }, key);
  };

  const toggleCorrect = (idx: number): void => {
    const turningOn = options[idx]?.correct !== true;
    const nextOptions: QuizOption[] = options.map((o, i) => {
      if (i === idx) return turningOn ? { text: o.text, correct: true } : { text: o.text };
      if (turningOn && !multiple && o.correct === true) return { text: o.text };
      return o.correct === true ? { text: o.text, correct: true } : { text: o.text };
    });
    apply({ options: nextOptions });
  };

  const setMultiple = (on: boolean): void => {
    let kept = false;
    const nextOptions: QuizOption[] = options.map((o) => {
      if (o.correct !== true) return { text: o.text };
      if (on) return { text: o.text, correct: true };
      if (!kept) {
        kept = true;
        return { text: o.text, correct: true };
      }
      return { text: o.text };
    });
    const next = { ...draft, options: nextOptions } as QuizBlock;
    if (on) next.multiple = true;
    else delete next.multiple;
    change(next, { valid: normalizedOne(next) !== null, coalesceKey: "multiple" });
  };

  return (
    <div className="cnt-editor cnt-ed-quiz">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => {
          const next = withTitle(draft, v);
          change(next, { valid: normalizedOne(next) !== null, coalesceKey: "title" });
        }}
      />
      <label className="cnt-field">
        <span className="cnt-label">{C.question}</span>
        <textarea
          className="field-input cnt-textarea cnt-quiz-question"
          data-testid="content-quiz-question"
          value={draft.question ?? ""}
          maxLength={MAX_QUIZ_QUESTION}
          rows={2}
          placeholder={C.quizQuestionPlaceholder}
          onChange={(e) => apply({ question: e.target.value }, "question")}
          onBlur={() => {
            if (normalizedOne(draft) === null) reset();
          }}
        />
      </label>
      <div className="cnt-subhead">
        <span className="cnt-label">{C.options}</span>
        <span className="cnt-submeta">
          {options.length}/{MAX_QUIZ_OPTIONS}
        </span>
      </div>
      <ul className="cnt-options">
        {options.map((opt, idx) => (
          <li
            key={idx}
            className={`cnt-option${opt.correct === true ? " is-correct" : ""}`}
            data-testid="content-quiz-option"
          >
            <div className="cnt-option-main">
              <input
                type="text"
                className="field-input cnt-input"
                data-testid="content-quiz-option-text"
                value={opt.text}
                maxLength={MAX_QUIZ_OPTION}
                placeholder={C.optionPlaceholder}
                aria-label={`${C.optionPlaceholder} ${idx + 1}`}
                onChange={(e) => setOption(idx, { text: e.target.value }, `quiz-option:${idx}:text`)}
                onBlur={() => {
                  if (normalizedOne(draft) === null) reset();
                }}
              />
              <label className="cnt-quiz-correct" title={C.correctHint}>
                <input
                  type="checkbox"
                  data-testid="content-quiz-correct"
                  aria-label={`${C.correct}: ${C.optionPlaceholder} ${idx + 1}`}
                  checked={opt.correct === true}
                  onChange={() => toggleCorrect(idx)}
                />
                <span>{C.correct}</span>
              </label>
              <button
                type="button"
                className="cnt-iconbtn"
                data-testid="content-quiz-option-remove"
                aria-label={C.removeOption}
                title={C.removeOption}
                disabled={options.length <= MIN_QUIZ_OPTIONS}
                onClick={() => apply({ options: options.filter((_, i) => i !== idx) })}
              >
                <Icon name="close" size={13} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!valid ? (
        <span className="cnt-hint is-error" role="status">
          {C.quizEmpty}
        </span>
      ) : null}
      <div className="cnt-btn-row">
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-quiz-option-add"
          disabled={options.length >= MAX_QUIZ_OPTIONS}
          onClick={() => apply({ options: [...options, { text: "" }] })}
        >
          <Icon name="plus" size={14} />
          <span>{C.addOption}</span>
        </button>
      </div>
      <label className="cnt-quiz-multiple">
        <input
          type="checkbox"
          role="switch"
          data-testid="content-quiz-multiple"
          checked={multiple}
          onChange={(e) => setMultiple(e.target.checked)}
        />
        <span>{C.multipleAnswers}</span>
      </label>
      <label className="cnt-field">
        <span className="cnt-label">{C.explanation}</span>
        <textarea
          className="field-input cnt-textarea cnt-quiz-expl"
          data-testid="content-quiz-explanation"
          value={draft.explanation ?? ""}
          maxLength={MAX_QUIZ_EXPLANATION}
          rows={2}
          placeholder={C.explanationPlaceholder}
          onChange={(e) => apply({ explanation: e.target.value }, "explanation")}
        />
      </label>
    </div>
  );
}

/* ================================================================== */
/* Código                                                              */
/* ================================================================== */

export function CodeEditor({ block, update }: EditorProps<CodeBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change, reset } = useBlockDraft(block, update);
  const valid = (draft.code ?? "").trim() !== "";
  const apply = (patch: Partial<CodeBlock>, key?: string): void => {
    const next = { ...draft, ...patch } as CodeBlock;
    change(next, { valid: (next.code ?? "").trim() !== "", coalesceKey: key });
  };

  return (
    <div className="cnt-editor cnt-ed-code">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => {
          const next = withTitle(draft, v);
          change(next, { valid: (next.code ?? "").trim() !== "", coalesceKey: "title" });
        }}
      />
      <label className="cnt-field cnt-field-lang">
        <span className="cnt-label">{C.codeLang}</span>
        <input
          type="text"
          className="field-input cnt-input"
          data-testid="content-code-lang"
          value={draft.lang ?? ""}
          maxLength={MAX_CODE_LANG}
          placeholder={C.codeLangPlaceholder}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => apply({ lang: e.target.value }, "lang")}
        />
      </label>
      <label className="cnt-field">
        <span className="cnt-label">{C.code}</span>
        <textarea
          className={`field-input cnt-textarea cnt-code${valid ? "" : " is-invalid"}`}
          data-testid="content-code-input"
          rows={8}
          maxLength={MAX_CODE}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          placeholder={C.codePlaceholder}
          value={draft.code}
          onChange={(e) => apply({ code: e.target.value }, "code")}
          onBlur={() => {
            if (!valid) reset();
          }}
        />
      </label>
      {!valid ? (
        <span className="cnt-hint is-error" role="status">
          {C.codeEmpty}
        </span>
      ) : null}
    </div>
  );
}

/* ================================================================== */
/* Embed                                                               */
/* ================================================================== */

export function EmbedEditor({ block, update }: EditorProps<EmbedBlock>): JSX.Element {
  const S = useStrings();
  const C = S.content;
  const { draft, change, reset } = useBlockDraft(block, update);
  const urlOk = isValidEmbedUrl(draft.url ?? "");
  const typed = (draft.url ?? "").trim() !== "";

  const setUrl = (v: string): void => {
    change({ ...draft, url: v }, { valid: isValidEmbedUrl(v), coalesceKey: "url" });
  };

  return (
    <div className="cnt-editor cnt-ed-embed">
      <TitleField
        value={draft.title ?? ""}
        label={C.titleLabel}
        placeholder={C.titlePlaceholder}
        onChange={(v) => change(withTitle(draft, v), { coalesceKey: "title" })}
      />
      <div className="cnt-embed-card" data-testid="content-embed-preview">
        <span className="cnt-embed-ic" aria-hidden="true">
          <Icon name="globe" size={18} />
        </span>
        <span className="cnt-embed-text">
          <span className="cnt-embed-host">{urlHost(draft.url || block.url)}</span>
          <span className="cnt-embed-url">{draft.url || block.url}</span>
        </span>
        <button
          type="button"
          className="btn btn-sm"
          data-testid="content-embed-open"
          disabled={!isValidEmbedUrl(block.url)}
          onClick={() => {
            if (isValidEmbedUrl(block.url)) window.open(block.url, "_blank", "noopener,noreferrer");
          }}
        >
          <Icon name="external" size={14} />
          <span>{C.open}</span>
        </button>
      </div>
      <label className="cnt-field">
        <span className="cnt-label">{C.embedUrl}</span>
        <input
          type="url"
          className={`field-input cnt-input${urlOk ? "" : typed ? " is-invalid" : ""}`}
          data-testid="content-embed-url"
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          placeholder={C.embedUrlPlaceholder}
          value={draft.url ?? ""}
          maxLength={MAX_EMBED_URL}
          aria-invalid={!urlOk}
          onChange={(e) => setUrl(e.target.value)}
          onBlur={() => {
            if (!urlOk) reset();
          }}
        />
        {urlOk ? (
          <span className="cnt-hint">{C.embedHint}</span>
        ) : (
          <span className="cnt-hint is-error" role="status" data-testid="content-embed-error">
            {typed ? C.embedInvalid : C.required}
          </span>
        )}
      </label>
    </div>
  );
}


