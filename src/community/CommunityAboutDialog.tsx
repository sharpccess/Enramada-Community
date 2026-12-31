import { useEffect } from "react";
import { createPortal } from "react-dom";
import { cmT as cxT } from "./communityI18n";
import { useApp } from "../app/store";
import { APP_VERSION } from "../app/appVersion";
import { ENRAMADA_BRAND_URL } from "../core/branding";
import { LICENSE_URL, ONLINE_IMPORT_PAGE_URL, SOURCE_CODE_LABEL, SOURCE_CODE_URL } from "./onlineBridge";

export function CommunityAboutDialog({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element | null {
  const lang = useApp((s) => s.lang);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="modal-overlay" data-testid="community-about-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal cm-about-modal" role="dialog" aria-modal="true" aria-label={cxT(lang, "Acerca de Enramada Community", "About Enramada Community", "Sobre o Enramada Community", "À propos d'Enramada Community", "Über Enramada Community")} data-testid="community-about-dialog">
        <div className="modal-head">
          <h2 className="modal-title">{cxT(lang, "Acerca de Enramada Community", "About Enramada Community", "Sobre o Enramada Community", "À propos d'Enramada Community", "Über Enramada Community")}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={cxT(lang, "Cerrar", "Close", "Fechar", "Fermer", "Schließen")}>×</button>
        </div>
        <div className="modal-body cm-about-body">
          <p className="cm-about-version">v{APP_VERSION} · Community Edition · AGPL-3.0-only</p>
          <p>
            {cxT(lang, "Edición libre y gratuita de Enramada para instalar en tu propio servidor. Crea, edita y guarda mapas sin cuentas; los archivos viven solo donde la instales.", "Free and open edition of Enramada to install on your own server. Create, edit and save maps without accounts; files live only where you install it.", "Edição livre e gratuita do Enramada para instalar no seu próprio servidor. Crie, edite e salve mapas sem contas; os arquivos vivem só onde você a instalar.", "Édition libre et gratuite d'Enramada à installer sur votre propre serveur. Créez, modifiez et enregistrez des cartes sans comptes ; les fichiers restent là où vous l'installez.", "Freie Open-Source-Edition von Enramada für deinen eigenen Server. Erstelle, bearbeite und speichere Karten ohne Konten; Dateien bleiben nur auf deiner Installation.")}
          </p>
          <ul className="cm-about-list">
            <li>
              <a href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer">{SOURCE_CODE_LABEL}</a>
              <span> — {cxT(lang, "código fuente completo (AGPL-3.0)", "full source code (AGPL-3.0)", "código-fonte completo (AGPL-3.0)", "code source complet (AGPL-3.0)", "vollständiger Quellcode (AGPL-3.0)")}</span>
            </li>
            <li>
              <a href={LICENSE_URL} target="_blank" rel="noopener noreferrer">LICENSE · GNU AGPLv3</a>
            </li>
            <li>
              <a href={ENRAMADA_BRAND_URL} target="_blank" rel="noopener noreferrer">enramada.tropikalstudio.com</a>
              <span> — {cxT(lang, "versión en línea con video, documentos, PowerPoint y narración", "online version with video, documents, PowerPoint and narration", "versão on-line com vídeo, documentos, PowerPoint e narração", "version en ligne avec vidéo, documents, PowerPoint et narration", "Online-Version mit Video, Dokumenten, PowerPoint und Erzählung")}</span>
            </li>
            <li>
              <a href={ONLINE_IMPORT_PAGE_URL} target="_blank" rel="noopener noreferrer">{cxT(lang, "Página de importación", "Import page", "Página de importação", "Page d'importation", "Importseite")}</a>
            </li>
            <li>
              <a href={`${SOURCE_CODE_URL}/releases`} target="_blank" rel="noopener noreferrer">{cxT(lang, "Buscar actualizaciones", "Check for updates", "Buscar atualizações", "Vérifier les mises à jour", "Nach Updates suchen")}</a>
              <span> — {cxT(lang, "solo manual, cuando tú quieras", "manual only, when you want", "somente manual, quando você quiser", "manuel uniquement, quand vous voulez", "nur manuell, wenn du willst")}</span>
            </li>
          </ul>
          <p className="cm-about-note">
            {cxT(lang, "El código es libre bajo AGPL-3.0-only. El nombre y el logo «Enramada» son marca de Tropikal Studio; los forks deben usar otro nombre.", "The code is free under AGPL-3.0-only. The name and logo “Enramada” are trademarks of Tropikal Studio; forks must use another name.", "O código é livre sob AGPL-3.0-only. O nome e o logotipo “Enramada” são marca da Tropikal Studio; forks devem usar outro nome.", "Le code est libre sous AGPL-3.0-only. Le nom et le logo « Enramada » sont des marques de Tropikal Studio ; les forks doivent utiliser un autre nom.", "Der Code ist frei unter AGPL-3.0-only. Name und Logo „Enramada“ sind Marken von Tropikal Studio; Forks müssen einen anderen Namen verwenden.")}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
