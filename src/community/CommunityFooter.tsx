import { cxT } from "../i18n/cx";
import { useApp } from "../app/store";
import { ENRAMADA_BRAND_URL } from "../core/branding";
import { SOURCE_CODE_LABEL, SOURCE_CODE_URL } from "./onlineBridge";

export const MADE_WITH_TEXT = "Hecho con Enramada";

export function CommunityFooter({ compact = false }: { compact?: boolean }): JSX.Element {
  const lang = useApp((s) => s.lang);
  return (
    <footer className={`cm-footer${compact ? " is-compact" : ""}`} data-testid="community-footer">
      <a className="cm-footer-made" href={ENRAMADA_BRAND_URL} target="_blank" rel="noopener noreferrer">
        Hecho con Enramada
      </a>
      <span className="cm-footer-sep" aria-hidden="true">·</span>
      <a className="cm-footer-src" href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer">
        {cxT(lang, "Código fuente (AGPL-3.0)", "Source code (AGPL-3.0)", "Código-fonte (AGPL-3.0)", "Code source (AGPL-3.0)", "Quellcode (AGPL-3.0)")} · {SOURCE_CODE_LABEL}
      </a>
    </footer>
  );
}
