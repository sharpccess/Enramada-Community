import { useEffect, useMemo, useState } from "react";
import { parseDoc, serializeDoc, type EnramadaDoc } from "../app/doc";
import { activeTabOf, useApp } from "../app/store";
import { Stage } from "../app/components/Stage";
import { safeFileName, exportTextFile } from "../platform";
import { loadCommunityMap, communityShowcaseHref } from "./communityApi";
import { onlineImportUrlFor, SOURCE_CODE_URL } from "./onlineBridge";
import { CommunityFooter, CommunityFullVersionLink } from "./CommunityFooter";
import { cmT as cxT } from "./communityI18n";

export function CommunityView({ id }: { id: string }): JSX.Element {
  const lang = useApp((s) => s.lang);
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; message?: string; doc?: EnramadaDoc; title?: string }>({ status: "loading" });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    setState({ status: "loading" });
    setReady(false);
    void (async () => {
      try {
        const loaded = await loadCommunityMap(id);
        const doc = parseDoc(loaded.content);
        if (!alive) return;
        const st = useApp.getState();
        st.openDoc(doc, null, `${loaded.title || "mapa"}.enramada`, { replace: true });
        const after = useApp.getState();
        if (after.autoZoom) after.setAutoZoom(false);
        after.select(null);
        setState({ status: "ready", doc, title: loaded.title || doc.meta.title || "Mapa" });
        setReady(true);
        try {
          document.title = `${loaded.title || doc.meta.title || "Mapa"} — Enramada Community`;
        } catch {
          // sin document
        }
      } catch (e) {
        if (!alive) return;
        setState({ status: "error", message: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      alive = false;
      try {
        document.title = "Enramada Community";
      } catch {
        // sin document
      }
    };
  }, [id]);

  const tab = useApp((s) => activeTabOf(s));
  const onlineHref = useMemo(() => (state.doc ? onlineImportUrlFor(state.doc) : SOURCE_CODE_URL), [state.doc]);

  if (state.status === "loading") {
    return (
      <div className="cm-viewer cm-viewer-center" data-testid="community-viewer-loading">
        <p>{cxT(lang, "Cargando mapa…", "Loading map…", "Carregando mapa…", "Chargement de la carte…", "Karte wird geladen…")}</p>
      </div>
    );
  }
  if (state.status === "error" || !state.doc) {
    return (
      <div className="cm-viewer cm-viewer-center" data-testid="community-viewer-error">
        <div>
          <h1>{cxT(lang, "Mapa no encontrado", "Map not found", "Mapa não encontrado", "Carte introuvable", "Karte nicht gefunden")}</h1>
          <p>{state.message ?? ""}</p>
          <a className="btn btn-primary" href="./">{cxT(lang, "Volver al inicio", "Back to home", "Voltar ao início", "Retour à l'accueil", "Zurück zur Startseite")}</a>
        </div>
      </div>
    );
  }

  const downloadMap = async (): Promise<void> => {
    if (!state.doc) return;
    try {
      const content = serializeDoc(state.doc);
      const name = safeFileName(state.title || state.doc.meta.title || "mapa", "mapa");
      await exportTextFile(`${name}.enramada`, content, "application/json;charset=utf-8", { name: "Mapa Enramada", extensions: ["enramada"] });
    } catch {
      // sin descarga
    }
  };

  return (
    <div className="cm-viewer" data-testid="community-viewer" data-readonly="1">
      <header className="cv-top">
        <a className="cm-brand cv-brand" href="./" aria-label="Enramada Community">
          <span className="cm-brand-dot" aria-hidden="true" />
          <span>Enramada <b>Community</b></span>
        </a>
        <span className="cv-title" data-testid="cv-title">{state.title}</span>
        <div className="cv-actions">
          <a className="btn cv-btn" data-testid="cv-showcase" href={communityShowcaseHref(id)} target="_blank" rel="noopener noreferrer">
            {cxT(lang, "Escaparate", "Showcase", "Vitrine", "Vitrine", "Schaufenster")}
          </a>
          <button type="button" className="btn cv-btn" data-testid="cv-download" onClick={() => void downloadMap()}>
            {cxT(lang, "Descargar .enramada", "Download .enramada", "Baixar .enramada", "Télécharger .enramada", ".enramada herunterladen")}
          </button>
          <a className="btn btn-primary cv-btn" data-testid="cv-open-online" href={onlineHref} target="_blank" rel="noopener noreferrer">
            {cxT(lang, "Abrir en Enramada ↗", "Open in Enramada ↗", "Abrir no Enramada ↗", "Ouvrir dans Enramada ↗", "In Enramada öffnen ↗")}
          </a>
        </div>
      </header>
      <div className="cv-stage-wrap" data-testid="cv-stage-wrap" aria-readonly="true">
        {ready ? <Stage tabId={tab.id} /> : null}
        <div className="cv-readonly-shield" aria-hidden="true" />
      </div>
      <div className="cv-full-online-wrap" data-testid="view-full-online-wrap">
        <CommunityFullVersionLink testId="view-full-online" />
      </div>
      <CommunityFooter compact />
    </div>
  );
}
