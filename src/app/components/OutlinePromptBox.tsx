const OUTLINE_LANG_INSTR_ES = "Instrucción final de idioma (prioritaria sobre cualquier instrucción anterior de idioma): escribe TODO el esquema (raíz, ramas, subramas, líneas «-» y notas «@») en {langName}, con un tono profesional y natural. Sustituye también los títulos de ejemplo en español por sus equivalentes en {langName}. Código de idioma: \"{code}\".";
const OUTLINE_LANG_INSTR_EN = "Final language instruction (overrides any earlier language instruction): write the ENTIRE outline (root, branches, subbranches, \"-\" lines and \"@\" notes) in {langName}, in a professional and natural tone. Also replace the Spanish example titles with their equivalents in {langName}. Language code: \"{code}\".";
import { useEffect, useRef, useState } from "react";import { buildOutlinePrompt } from "../../core/outlinePrompt";import { useApp, useStrings } from "../store";import { Icon } from "./Icon";import { cxFmt } from "../i18nText";
import { normLang , isNewSixLang} from "../../i18n/cx";
import { localeInfo } from "../../i18n/locales";

function legacyCopy(value: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return !!ok;
  } catch {
    return false;
  }
}

function copyTextToClipboard(text: string): Promise<boolean> {
  const value = String(text ?? "");
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(value).then(() => true).catch(() => legacyCopy(value));
    }
  } catch {
    // sin Clipboard API: se intenta el método clásico
  }
  return Promise.resolve(legacyCopy(value));
}

export function OutlinePromptBox(): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
    const [topic, setTopic] = useState("");
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const hasTopic = topic.trim().length > 0;

  const copyPrompt = async (): Promise<void> => {
    const clean = topic.trim();
    if (!clean) return;
    const L = normLang(lang);
    let promptText = buildOutlinePrompt(clean, L);
    if (isNewSixLang(L)) {
      promptText += "\n\n" + cxFmt(L, OUTLINE_LANG_INSTR_ES, OUTLINE_LANG_INSTR_EN, { langName: localeInfo(L).label, code: L });
    }
    const ok = await copyTextToClipboard(promptText);
    if (!ok) {
      useApp.getState().notify(S.outline.promptNotifyCopyFailed, "error");
      return;
    }
    useApp.getState().notify(S.outline.promptNotifyCopied);
    setCopied(true);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setCopied(false);
    }, 1800);
  };

  return (
    <div className="outline-prompt-inline" data-testid="outline-prompt-inline">
      <div className="outline-prompt-inline-head">
        <Icon name="sparkles" size={13} />
        <span className="outline-prompt-inline-title">{S.outline.promptTitle}</span>
      </div>
      <div className="outline-prompt-row">
        <input
          id="outline-prompt-topic"
          type="text"
          className="outline-prompt-topic"
          data-testid="outline-prompt-topic"
          aria-label={S.outline.promptLabel}
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          placeholder={S.outline.promptPlaceholder}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (hasTopic) void copyPrompt();
            }
          }}
        />
        <button
          type="button"
          className={`btn btn-primary outline-prompt-copy${copied ? " is-copied" : ""}`}
          data-testid="outline-prompt-copy"
          disabled={!hasTopic}
          onClick={() => void copyPrompt()}
        >
          {copied ? S.outline.promptCopied : S.outline.promptGenerate}
        </button>
      </div>
      <p className="outline-prompt-note">{S.outline.promptNote}</p>
    </div>
  );
}
