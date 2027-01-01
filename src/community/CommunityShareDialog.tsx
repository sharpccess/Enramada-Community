import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cmT as cxT } from "./communityI18n";
import { useApp } from "../app/store";
import { CommunityFullVersionLink } from "./CommunityFooter";

export interface CommunityShareDialogProps {
  open: boolean;
  title: string;
  viewUrl: string;
  showcaseUrl?: string;
  onClose: () => void;
}

export function CommunityShareDialog({ open, title, viewUrl, showcaseUrl = "", onClose }: CommunityShareDialogProps): JSX.Element | null {
  const lang = useApp((s) => s.lang);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const showcaseInputRef = useRef<HTMLInputElement | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "ok" | "manual">("idle");
  const [showcaseCopyState, setShowcaseCopyState] = useState<"idle" | "ok" | "manual">("idle");

  useEffect(() => {
    if (open) {
      setCopyState("idle");
      setShowcaseCopyState("idle");
    }
  }, [open, viewUrl, showcaseUrl]);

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

  const label = cxT(lang, "Publicar / Compartir", "Publish / Share", "Publicar / Compartilhar", "Publier / Partager", "Veröffentlichen / Teilen");

  const copyValue = async (text: string, input: HTMLInputElement | null): Promise<boolean> => {
    if (!text) return false;
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        if (input) {
          input.focus();
          input.select();
          input.setSelectionRange(0, text.length);
          ok = document.execCommand("copy");
        }
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      try {
        input?.focus();
        input?.select();
      } catch {
        // sin selección
      }
    }
    return ok;
  };

  const copyLink = async (): Promise<void> => {
    const ok = await copyValue(viewUrl, inputRef.current);
    setCopyState(ok ? "ok" : "manual");
  };

  const copyShowcaseLink = async (): Promise<void> => {
    const ok = await copyValue(showcaseUrl, showcaseInputRef.current);
    setShowcaseCopyState(ok ? "ok" : "manual");
  };

  return createPortal(
    <div className="modal-overlay" data-testid="community-share-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal cm-pub-modal" role="dialog" aria-modal="true" aria-label={label} data-testid="community-share-dialog">
        <div className="modal-head">
          <h2 className="modal-title">{label}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={cxT(lang, "Cerrar", "Close", "Fechar", "Fermer", "Schließen")}>×</button>
        </div>
        <div className="modal-body cm-pub-body">
          <p className="cm-pub-title">{title || cxT(lang, "Mapa sin título", "Untitled map", "Mapa sem título", "Carte sans titre", "Karte ohne Titel")}</p>
          <p className="cm-muted">
            {cxT(lang, "Tu mapa está publicado en este servidor. Cualquiera con esta liga puede verlo en solo lectura, sin cuenta.", "Your map is published on this server. Anyone with this link can view it read-only, with no account.", "Seu mapa está publicado neste servidor. Qualquer pessoa com esta liga pode vê-lo em modo somente leitura, sem conta.", "Votre carte est publiée sur ce serveur. Toute personne disposant de ce lien peut la consulter en lecture seule, sans compte.", "Deine Karte ist auf diesem Server veröffentlicht. Jeder mit diesem Link kann sie schreibgeschützt und ohne Konto ansehen.")}
          </p>
          <div className="cm-pub-url-row">
            <input
              ref={inputRef}
              className="cm-pub-url"
              data-testid="share-url"
              type="text"
              readOnly
              value={viewUrl}
              aria-label={cxT(lang, "Liga pública de solo lectura", "Public read-only link", "Liga pública somente leitura", "Lien public en lecture seule", "Öffentlicher Nur-Lese-Link")}
              onFocus={(e) => e.currentTarget.select()}
            />
            <button type="button" className="btn btn-primary cm-pub-copy" data-testid="share-copy" onClick={() => void copyLink()}>
              {cxT(lang, "Copiar liga", "Copy link", "Copiar liga", "Copier le lien", "Link kopieren")}
            </button>
          </div>
          <div className="cm-pub-actions">
            <a className="btn" data-testid="share-open-view" href={viewUrl} target="_blank" rel="noopener noreferrer">
              {cxT(lang, "Abrir vista pública ↗", "Open public view ↗", "Abrir visualização pública ↗", "Ouvrir la vue publique ↗", "Öffentliche Ansicht öffnen ↗")}
            </a>
            {copyState === "ok" ? (
              <span className="cm-pub-status" data-testid="share-copied" role="status" aria-live="polite">
                {cxT(lang, "Liga copiada al portapapeles.", "Link copied to clipboard.", "Liga copiada para a área de transferência.", "Lien copié dans le presse-papiers.", "Link in die Zwischenablage kopiert.")}
              </span>
            ) : null}
            {copyState === "manual" ? (
              <span className="cm-pub-status" data-testid="share-copy-manual" role="status" aria-live="polite">
                {cxT(lang, "Selecciona la liga y cópiala con Ctrl+C.", "Select the link and copy it with Ctrl+C.", "Selecione a liga e copie com Ctrl+C.", "Sélectionnez le lien et copiez-le avec Ctrl+C.", "Wähle den Link aus und kopiere ihn mit Strg+C.")}
              </span>
            ) : null}
          </div>
          {showcaseUrl ? (
            <div className="cm-pub-showcase" data-testid="share-showcase-block">
              <p className="cm-pub-showcase-title">
                {cxT(lang, "Enlace escaparate (bucle a pantalla completa)", "Showcase link (fullscreen loop)", "Link vitrine (repetição em tela cheia)", "Lien vitrine (boucle en plein écran)", "Schaufenster-Link (Endlosschleife im Vollbild)")}
              </p>
              <div className="cm-pub-url-row">
                <input
                  ref={showcaseInputRef}
                  className="cm-pub-url"
                  data-testid="share-showcase-url"
                  type="text"
                  readOnly
                  value={showcaseUrl}
                  aria-label={cxT(lang, "Liga del modo escaparate", "Showcase mode link", "Liga do modo vitrine", "Lien du mode vitrine", "Link für den Schaufenster-Modus")}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button type="button" className="btn btn-primary cm-pub-copy" data-testid="share-showcase-copy" onClick={() => void copyShowcaseLink()}>
                  {cxT(lang, "Copiar liga", "Copy link", "Copiar liga", "Copier le lien", "Link kopieren")}
                </button>
              </div>
              <div className="cm-pub-actions">
                <a className="btn" data-testid="share-open-showcase" href={showcaseUrl} target="_blank" rel="noopener noreferrer">
                  {cxT(lang, "Abrir escaparate ↗", "Open showcase ↗", "Abrir vitrine ↗", "Ouvrir la vitrine ↗", "Schaufenster öffnen ↗")}
                </a>
                {showcaseCopyState === "ok" ? (
                  <span className="cm-pub-status" data-testid="share-showcase-copied" role="status" aria-live="polite">
                    {cxT(lang, "Liga copiada al portapapeles.", "Link copied to clipboard.", "Liga copiada para a área de transferência.", "Lien copié dans le presse-papiers.", "Link in die Zwischenablage kopiert.")}
                  </span>
                ) : null}
                {showcaseCopyState === "manual" ? (
                  <span className="cm-pub-status" data-testid="share-showcase-copy-manual" role="status" aria-live="polite">
                    {cxT(lang, "Selecciona la liga y cópiala con Ctrl+C.", "Select the link and copy it with Ctrl+C.", "Selecione a liga e copie com Ctrl+C.", "Sélectionnez le lien et copiez-le avec Ctrl+C.", "Wähle den Link aus und kopiere ihn mit Strg+C.")}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
          <div className="cm-pub-learn">
            <CommunityFullVersionLink testId="share-full-online" />
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>
            {cxT(lang, "Cerrar", "Close", "Fechar", "Fermer", "Schließen")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
