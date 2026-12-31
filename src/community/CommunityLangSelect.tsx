import { useApp } from "../app/store";
import { normalizeLocale, type EnabledLocale } from "../i18n/locales";
import { COMMUNITY_LANGS, cmT, setCommunityLang } from "./communityI18n";

export interface CommunityLangSelectProps {
  testId?: string;
  className?: string;
}

export function CommunityLangSelect({ testId = "cm-lang-select", className = "" }: CommunityLangSelectProps): JSX.Element {
  const lang = useApp((s) => s.lang);
  const current = normalizeLocale(lang);
  const label = cmT(lang, "Idioma", "Language", "Idioma", "Langue", "Sprache");
  return (
    <label className={`cm-lang-select${className ? ` ${className}` : ""}`} title={label}>
      <svg className="cm-lang-globe" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c4 4 4 14 0 18M12 3c-4 4-4 14 0 18" />
      </svg>
      <span className="cm-sr-only">{label}</span>
      <select
        className="cm-lang-native"
        data-testid={testId}
        value={current}
        aria-label={label}
        onChange={(e) => setCommunityLang(e.target.value as EnabledLocale)}
      >
        {COMMUNITY_LANGS.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
