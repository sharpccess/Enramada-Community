import { useEffect } from "react";
import { createPortal } from "react-dom";
import { cmT as cxT } from "./communityI18n";
import { useApp } from "../app/store";
import { ONLINE_HOME_URL } from "./onlineBridge";

export interface CommunityFullVersionDialogProps {
  open: boolean;
  onClose: () => void;
}

export function CommunityFullVersionDialog({ open, onClose }: CommunityFullVersionDialogProps): JSX.Element | null {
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

  const title = cxT(
    lang,
    "Enramada Community vs. versión completa en línea",
    "Enramada Community vs. full online version",
    "Enramada Community vs. versão completa on-line",
    "Enramada Community vs. version complète en ligne",
    "Enramada Community vs. vollständige Online-Version",
  );
  const communityItems = [
    cxT(lang, "Editor completo", "Full editor", "Editor completo", "Éditeur complet", "Vollständiger Editor"),
    cxT(
      lang,
      "Estética completa: temas, fondos vivos, TextArt y SmartArt",
      "Full aesthetics: themes, living backgrounds, TextArt and SmartArt",
      "Estética completa: temas, fundos vivos, TextArt e SmartArt",
      "Esthétique complète : thèmes, fonds vivants, TextArt et SmartArt",
      "Vollständige Optik: Designs, lebendige Hintergründe, TextArt und SmartArt",
    ),
    cxT(
      lang,
      "Tus mapas guardados en tu servidor",
      "Your maps saved on your server",
      "Seus mapas salvos no seu servidor",
      "Vos cartes enregistrées sur votre serveur",
      "Deine Karten auf deinem Server gespeichert",
    ),
    cxT(
      lang,
      "Publicar y compartir desde tu instalación",
      "Publish and share from your installation",
      "Publicar e compartilhar a partir da sua instalação",
      "Publier et partager depuis votre installation",
      "Veröffentlichen und teilen direkt aus deiner Installation",
    ),
    cxT(lang, "Exportar PNG", "Export PNG", "Exportar PNG", "Exporter en PNG", "PNG exportieren"),
  ];
  const onlineItems = [
    cxT(lang, "Exportación a video", "Video export", "Exportação para vídeo", "Exportation en vidéo", "Videoexport"),
    cxT(lang, "Generar documentos", "Generate documents", "Gerar documentos", "Générer des documents", "Dokumente erstellen"),
    cxT(lang, "Exportar a PowerPoint", "Export to PowerPoint", "Exportar para PowerPoint", "Exporter vers PowerPoint", "Nach PowerPoint exportieren"),
    cxT(lang, "Narración", "Narration", "Narração", "Narration", "Erzählung"),
    cxT(lang, "Modo Presentar", "Present mode", "Modo Apresentar", "Mode Présenter", "Präsentationsmodus"),
    cxT(
      lang,
      "Colaboración en tiempo real",
      "Real-time collaboration",
      "Colaboração em tempo real",
      "Collaboration en temps réel",
      "Echtzeit-Zusammenarbeit",
    ),
    cxT(
      lang,
      "Tus mapas en la nube desde cualquier lugar",
      "Your maps in the cloud from anywhere",
      "Seus mapas na nuvem de qualquer lugar",
      "Vos cartes dans le cloud depuis n'importe où",
      "Deine Karten in der Cloud – von überall",
    ),
    cxT(
      lang,
      "Mapas creados pidiéndoselos a tu IA",
      "Maps created by asking your AI",
      "Mapas criados pedindo à sua IA",
      "Cartes créées en les demandant à votre IA",
      "Karten, erstellt auf Zuruf an deine KI",
    ),
  ];

  return createPortal(
    <div
      className="modal-overlay"
      data-testid="community-full-overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal cm-cmp-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="community-full-dialog"
      >
        <div className="modal-head">
          <h2 className="modal-title">{title}</h2>
          <button
            type="button"
            className="icon-btn"
            data-testid="full-version-close-x"
            onClick={onClose}
            aria-label={cxT(lang, "Cerrar", "Close", "Fechar", "Fermer", "Schließen")}
          >
            ×
          </button>
        </div>
        <div className="modal-body cm-cmp-body">
          <div className="cm-cmp-grid">
            <section className="cm-cmp-col cm-cmp-community" data-testid="cmp-community">
              <h3 className="cm-cmp-heading">Enramada Community</h3>
              <ul className="cm-cmp-list">
                {communityItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            <section className="cm-cmp-col cm-cmp-online" data-testid="cmp-online">
              <h3 className="cm-cmp-heading">
                {cxT(
                  lang,
                  "Versión completa en línea",
                  "Full online version",
                  "Versão completa on-line",
                  "Version complète en ligne",
                  "Vollständige Online-Version",
                )}
              </h3>
              <p className="cm-cmp-lead">
                {cxT(
                  lang,
                  "Todo lo de Community, más:",
                  "Everything in Community, plus:",
                  "Tudo o que há na Community, mais:",
                  "Tout ce que contient Community, plus :",
                  "Alles aus Community, plus:",
                )}
              </p>
              <ul className="cm-cmp-list">
                {onlineItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          </div>
          <a
            className="btn btn-primary cm-cmp-cta"
            data-testid="full-version-open"
            href={ONLINE_HOME_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {cxT(
              lang,
              "Abrir la versión completa ↗",
              "Open the full version ↗",
              "Abrir a versão completa ↗",
              "Ouvrir la version complète ↗",
              "Vollständige Version öffnen ↗",
            )}
          </a>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" data-testid="full-version-close" onClick={onClose}>
            {cxT(lang, "Cerrar", "Close", "Fechar", "Fermer", "Schließen")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
