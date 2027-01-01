import { useCallback, useEffect, useRef, useState } from "react";
import { cmT as cxT } from "./communityI18n";
import { CommunityLangSelect } from "./CommunityLangSelect";
import { CommunityFullVersionDialog } from "./CommunityFullVersionDialog";
import { useApp } from "../app/store";
import { APP_VERSION } from "../app/appVersion";
import { communityShowcaseHref, deleteCommunityMap, listCommunityMaps, loadCommunityMap, type CommunityMapMeta, resolveCommunityUrl } from "./communityApi";
import { ONLINE_IMPORT_PAGE_URL, openOnlineImport, SOURCE_CODE_URL } from "./onlineBridge";
import { CommunityShareDialog } from "./CommunityShareDialog";
import { CommunityFooter } from "./CommunityFooter";
import { parseDoc } from "../app/doc";

export interface CommunityHomeProps {
  onNew: () => void;
  onOpenServerMap: (id: string) => Promise<void> | void;
  onOpenContent: (name: string, content: string) => void;
  onAbout: () => void;
  onError: (message: string) => void;
}

function formatWhen(ms: number, lang: string): string {
  if (!ms) return "—";
  try {
    return new Intl.DateTimeFormat(lang || "es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CommunityHome({ onNew, onOpenServerMap, onOpenContent, onAbout, onError }: CommunityHomeProps): JSX.Element {
  const lang = useApp((s) => s.lang);
  const [maps, setMaps] = useState<CommunityMapMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [shareMap, setShareMap] = useState<CommunityMapMeta | null>(null);
  const [fullOpen, setFullOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError("");
    try {
      const list = await listCommunityMaps();
      setMaps(list);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const pickFile = (): void => {
    fileRef.current?.click();
  };

  const onFilePicked = async (file: File | null | undefined): Promise<void> => {
    if (!file) return;
    try {
      const text = await file.text();
      parseDoc(text);
      onOpenContent(file.name, text);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      onError(cxT(lang, "No se pudo cargar el archivo de mapa: {err}", "Couldn't load the map file: {err}", "Não foi possível carregar o arquivo do mapa: {err}", "Impossible de charger le fichier de carte : {err}", "Die Kartendatei konnte nicht geladen werden: {err}").replace("{err}", msg));
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const openInOnline = async (id: string): Promise<void> => {
    setBusyId(id);
    try {
      const loaded = await loadCommunityMap(id);
      const doc = parseDoc(loaded.content);
      openOnlineImport(doc);
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId("");
    }
  };

  const removeMap = async (m: CommunityMapMeta): Promise<void> => {
    const ok = window.confirm(
      cxT(lang, "¿Eliminar «{title}» de este servidor? Esta acción no se puede deshacer.", "Delete “{title}” from this server? This can't be undone.", "Excluir “{title}” deste servidor? Esta ação não pode ser desfeita.", "Supprimer « {title} » de ce serveur ? Action irréversible.", "„{title}“ von diesem Server löschen? Das kann nicht rückgängig gemacht werden.").replace("{title}", m.title),
    );
    if (!ok) return;
    setBusyId(m.id);
    try {
      await deleteCommunityMap(m.id);
      await refresh();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="cm-shell" data-testid="community-home">
      <header className="cm-home-header">
        <a className="cm-brand" href="./" aria-label="Enramada Community">
          <span className="cm-brand-dot" aria-hidden="true" />
          <span>Enramada <b>Community</b></span>
        </a>
        <nav className="cm-home-nav" aria-label={cxT(lang, "Enlaces", "Links", "Links", "Liens", "Links")}>
          <button type="button" className="cm-link-btn cm-link-full" data-testid="home-full-version" onClick={() => setFullOpen(true)}>
            {cxT(lang, "Versión completa", "Full version", "Versão completa", "Version complète", "Vollständige Version")}
          </button>
          <CommunityLangSelect testId="home-lang-select" />
          <button type="button" className="cm-link-btn" data-testid="home-about" onClick={onAbout}>
            {cxT(lang, "Acerca de", "About", "Sobre", "À propos", "Über")}
          </button>
          <a className="cm-link-btn" href={SOURCE_CODE_URL} target="_blank" rel="noopener noreferrer">
            {cxT(lang, "Código fuente", "Source code", "Código-fonte", "Code source", "Quellcode")}
          </a>
          <a className="cm-link-btn" href={ONLINE_IMPORT_PAGE_URL} target="_blank" rel="noopener noreferrer" data-testid="home-online-link">
            {cxT(lang, "Versión en línea ↗", "Online version ↗", "Versão on-line ↗", "Version en ligne ↗", "Online-Version ↗")}
          </a>
        </nav>
      </header>

      <main className="cm-home-main">
        <section className="cm-hero">
          <span className="cm-pill">{cxT(lang, "Open source · AGPL-3.0 · en tu servidor", "Open source · AGPL-3.0 · on your server", "Código aberto · AGPL-3.0 · no seu servidor", "Open source · AGPL-3.0 · sur votre serveur", "Open Source · AGPL-3.0 · auf deinem Server")}</span>
          <h1>{cxT(lang, "Tus mapas mentales viven en tu servidor.", "Your mind maps live on your server.", "Seus mapas mentais vivem no seu servidor.", "Vos cartes mentales vivent sur votre serveur.", "Deine Mindmaps leben auf deinem Server.")}</h1>
          <p className="cm-hero-sub">
            {cxT(lang, "Crea, edita y guarda mapas orgánicos vivos sin cuentas ni nube externa. Todo se queda en esta instalación; cuando quieras, llévalo a la versión en línea.", "Create, edit and save living organic maps with no accounts or external cloud. Everything stays in this install; when you want, take it to the online version.", "Crie, edite e salve mapas orgânicos vivos sem contas nem nuvem externa. Tudo fica nesta instalação; quando quiser, leve-o para a versão on-line.", "Créez, modifiez et enregistrez des cartes organiques vivantes sans comptes ni cloud externe. Tout reste dans cette installation ; quand vous voulez, emmenez-le vers la version en ligne.", "Erstelle, bearbeite und speichere lebendige organische Karten ohne Konten oder externe Cloud. Alles bleibt in dieser Installation; wenn du willst, bring es in die Online-Version.")}
          </p>
          <div className="cm-hero-actions">
            <button type="button" className="btn btn-primary cm-btn-lg" data-testid="home-new-map" onClick={onNew}>
              + {cxT(lang, "Nuevo mapa", "New map", "Novo mapa", "Nouvelle carte", "Neue Karte")}
            </button>
            <button type="button" className="btn cm-btn-lg" data-testid="home-open-file" onClick={pickFile}>
              {cxT(lang, "Cargar archivo .enramada", "Load .enramada file", "Carregar arquivo .enramada", "Charger un fichier .enramada", ".enramada-Datei laden")}
            </button>
            <a className="btn cm-btn-lg" href={ONLINE_IMPORT_PAGE_URL} target="_blank" rel="noopener noreferrer" data-testid="open-in-enramada-home">
              {cxT(lang, "Abrir en Enramada ↗", "Open in Enramada ↗", "Abrir no Enramada ↗", "Ouvrir dans Enramada ↗", "In Enramada öffnen ↗")}
            </a>
            <input
              ref={fileRef}
              type="file"
              accept=".enramada,.json,application/json"
              data-testid="home-file-input"
              style={{ position: "fixed", left: "-10000px", opacity: 0 }}
              onChange={(e) => void onFilePicked(e.target.files?.[0])}
            />
          </div>
        </section>

        <section className="cm-maps-section" aria-labelledby="cm-maps-title">
          <div className="cm-maps-head">
            <h2 id="cm-maps-title">{cxT(lang, "Mapas guardados en este servidor", "Maps saved on this server", "Mapas salvos neste servidor", "Cartes enregistrées sur ce serveur", "Auf diesem Server gespeicherte Karten")}</h2>
            <button type="button" className="cm-link-btn" data-testid="home-refresh" onClick={() => void refresh()}>
              {cxT(lang, "Actualizar", "Refresh", "Atualizar", "Actualiser", "Aktualisieren")}
            </button>
          </div>
          {error ? (
            <div className="cm-alert" role="alert" data-testid="home-error">
              {cxT(lang, "No se pudo leer el almacén local: {err}", "Couldn't read the local store: {err}", "Não foi possível ler o armazenamento local: {err}", "Impossible de lire le stockage local : {err}", "Lokaler Speicher konnte nicht gelesen werden: {err}").replace("{err}", error)}
            </div>
          ) : loading ? (
            <p className="cm-muted">{cxT(lang, "Cargando mapas…", "Loading maps…", "Carregando mapas…", "Chargement des cartes…", "Karten werden geladen…")}</p>
          ) : maps.length === 0 ? (
            <div className="cm-empty" data-testid="home-empty">
              <p>{cxT(lang, "Todavía no hay mapas guardados en este servidor.", "There are no saved maps on this server yet.", "Ainda não há mapas salvos neste servidor.", "Aucune carte enregistrée sur ce serveur pour l'instant.", "Auf diesem Server sind noch keine Karten gespeichert.")}</p>
              <button type="button" className="btn btn-primary" onClick={onNew}>
                {cxT(lang, "Crear el primero", "Create the first one", "Criar o primeiro", "Créer la première", "Erste erstellen")}
              </button>
            </div>
          ) : (
            <ul className="cm-map-list" data-testid="home-map-list">
              {maps.map((m) => (
                <li key={m.id} className="cm-map-card" data-testid="home-map-card" data-map-id={m.id}>
                  <div className="cm-map-info">
                    <strong className="cm-map-title">{m.title}</strong>
                    <span className="cm-map-meta">
                      {formatWhen(m.updatedAt, lang)} · {formatSize(m.size)}
                    </span>
                  </div>
                  <div className="cm-map-actions">
                    <button type="button" className="btn btn-primary" data-testid="home-map-open" disabled={busyId === m.id} onClick={() => void onOpenServerMap(m.id)}>
                      {cxT(lang, "Abrir", "Open", "Abrir", "Ouvrir", "Öffnen")}
                    </button>
                    <a className="btn" data-testid="home-map-view" href={resolveCommunityUrl(m.viewUrl)} target="_blank" rel="noopener noreferrer">
                      {cxT(lang, "Ver", "View", "Ver", "Voir", "Ansehen")}
                    </a>
                    <a className="btn" data-testid="home-map-showcase" href={communityShowcaseHref(m.id)} target="_blank" rel="noopener noreferrer">
                      {cxT(lang, "Escaparate", "Showcase", "Vitrine", "Vitrine", "Schaufenster")}
                    </a>
                    <button type="button" className="btn cm-map-pub" data-testid="home-map-share" disabled={busyId === m.id} onClick={() => setShareMap(m)}>
                      {cxT(lang, "Publicar / Compartir", "Publish / Share", "Publicar / Compartilhar", "Publier / Partager", "Veröffentlichen / Teilen")}
                    </button>
                    <button type="button" className="btn" data-testid="home-map-online" disabled={busyId === m.id} onClick={() => void openInOnline(m.id)}>
                      {cxT(lang, "Abrir en Enramada ↗", "Open in Enramada ↗", "Abrir no Enramada ↗", "Ouvrir dans Enramada ↗", "In Enramada öffnen ↗")}
                    </button>
                    <button type="button" className="cm-danger-btn" data-testid="home-map-delete" disabled={busyId === m.id} onClick={() => void removeMap(m)}>
                      {cxT(lang, "Eliminar", "Delete", "Excluir", "Supprimer", "Löschen")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <CommunityShareDialog
        open={!!shareMap}
        title={shareMap?.title ?? ""}
        viewUrl={shareMap ? resolveCommunityUrl(shareMap.viewUrl) : ""}
        showcaseUrl={shareMap ? communityShowcaseHref(shareMap.id) : ""}
        onClose={() => setShareMap(null)}
      />
      <CommunityFullVersionDialog open={fullOpen} onClose={() => setFullOpen(false)} />
      <div className="cm-home-foot-wrap">
        <CommunityFooter />
        <span className="cm-version">v{APP_VERSION} Community · AGPL-3.0-only</span>
      </div>
    </div>
  );
}
