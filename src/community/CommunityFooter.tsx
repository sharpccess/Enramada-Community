import { cmT as cxT } from "./communityI18n";
import { useApp } from "../app/store";
import { ENRAMADA_BRAND_URL } from "../core/branding";
import { ONLINE_HOME_URL, SOURCE_CODE_LABEL, SOURCE_CODE_URL } from "./onlineBridge";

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

export function CommunityFullVersionLink({ testId = "community-full-online" }: { testId?: string }): JSX.Element {
  const lang = useApp((s) => s.lang);
  return (
    <a className="cm-full-online" data-testid={testId} href={ONLINE_HOME_URL} target="_blank" rel="noopener noreferrer">
      {cxT(
        lang,
        "Versión completa en línea: video, documentos, PowerPoint, narración y colaboración → enramada.tropikalstudio.com",
        "Full online version: video, documents, PowerPoint, narration and collaboration → enramada.tropikalstudio.com",
        "Versão completa on-line: vídeo, documentos, PowerPoint, narração e colaboração → enramada.tropikalstudio.com",
        "Version complète en ligne : vidéo, documents, PowerPoint, narration et collaboration → enramada.tropikalstudio.com",
        "Vollständige Online-Version: Video, Dokumente, PowerPoint, Erzählung und Zusammenarbeit → enramada.tropikalstudio.com",
      )}
    </a>
  );
}
