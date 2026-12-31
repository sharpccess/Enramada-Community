import { useCallback, useEffect, useRef, useState } from "react";
import { cmT as cxT } from "./communityI18n";
import { useApp } from "../app/store";
import { parseDoc } from "../app/doc";
import { listCommunityMaps, type CommunityMapMeta } from "./communityApi";

export interface CommunityMapsDialogProps {
  open: boolean;
  onClose: () => void;
  onOpenServer: (id: string) => Promise<void> | void;
  onOpenContent: (name: string, content: string) => void;
}

export function CommunityMapsDialog({ open, onClose, onOpenServer, onOpenContent }: CommunityMapsDialogProps): JSX.Element | null {
  const lang = useApp((s) => s.lang);
  const notify = useApp((s) => s.notify);
  const [maps, setMaps] = useState<CommunityMapMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError("");
    try {
      setMaps(await listCommunityMaps());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void refresh();
  }, [open, refresh]);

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

  const onFile = async (file: File | null | undefined): Promise<void> => {
    if (!file) return;
    try {
      const text = await file.text();
      parseDoc(text);
      onOpenContent(file.name, text);
      onClose();
    } catch (e) {
      notify(
        cxT(lang, "No se pudo cargar el archivo: {err}", "Couldn't load the file: {err}", "Não foi possível carregar o arquivo: {err}", "Impossible de charger le fichier : {err}", "Datei konnte nicht geladen werden: {err}").replace("{err}", e instanceof Error ? e.message : String(e)),
        "error",
      );
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="modal-overlay" data-testid="community-open-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal modal-f2 cm-open-modal" role="dialog" aria-modal="true" aria-label={cxT(lang, "Abrir mapa", "Open map", "Abrir mapa", "Ouvrir une carte", "Karte öffnen")} data-testid="community-open-dialog">
        <div className="modal-head">
          <h2 className="modal-title">{cxT(lang, "Abrir mapa", "Open map", "Abrir mapa", "Ouvrir une carte", "Karte öffnen")}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={cxT(lang, "Cerrar", "Close", "Fechar", "Fermer", "Schließen")}>×</button>
        </div>
        <div className="modal-body modal-body-f2">
          <div className="cm-open-top">
            <button type="button" className="btn btn-primary" data-testid="open-file-button" onClick={() => fileRef.current?.click()}>
              {cxT(lang, "Cargar archivo .enramada…", "Load .enramada file…", "Carregar arquivo .enramada…", "Charger un fichier .enramada…", ".enramada-Datei laden…")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".enramada,.json,application/json"
              style={{ position: "fixed", left: "-10000px", opacity: 0 }}
              data-testid="open-file-input"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
            <button type="button" className="btn" onClick={() => void refresh()} disabled={loading}>
              {cxT(lang, "Actualizar", "Refresh", "Atualizar", "Actualiser", "Aktualisieren")}
            </button>
          </div>
          <p className="cm-muted cm-open-hint">
            {cxT(lang, "Mapas guardados en este servidor. También puedes cargar un archivo .enramada descargado de otra instalación.", "Maps saved on this server. You can also load an .enramada file downloaded from another install.", "Mapas salvos neste servidor. Você também pode carregar um arquivo .enramada baixado de outra instalação.", "Cartes enregistrées sur ce serveur. Vous pouvez aussi charger un fichier .enramada téléchargé depuis une autre installation.", "Auf diesem Server gespeicherte Karten. Du kannst auch eine .enramada-Datei aus einer anderen Installation laden.")}
          </p>
          {error ? <div className="cm-alert" role="alert">{error}</div> : null}
          {loading ? (
            <p className="cm-muted">{cxT(lang, "Cargando…", "Loading…", "Carregando…", "Chargement…", "Laden…")}</p>
          ) : maps.length === 0 ? (
            <p className="cm-muted">{cxT(lang, "No hay mapas guardados todavía.", "No saved maps yet.", "Ainda não há mapas salvos.", "Aucune carte enregistrée pour l'instant.", "Noch keine gespeicherten Karten.")}</p>
          ) : (
            <ul className="cm-open-list" data-testid="open-server-list">
              {maps.map((m) => (
                <li key={m.id}>
                  <button type="button" className="cm-open-item" data-testid="open-server-map" data-map-id={m.id} onClick={() => { onOpenServer(m.id); onClose(); }}>
                    <span className="cm-open-title">{m.title}</span>
                    <span className="cm-open-meta">{new Date(m.updatedAt || Date.now()).toLocaleString()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
