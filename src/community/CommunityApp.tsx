import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Stage } from "../app/components/Stage";
import { Inspector } from "../app/components/Inspector";
import { Outline } from "../app/components/Outline";
import { RichNotesPanel } from "../app/components/RichNotesPanel";
import { ContextMenu } from "../app/components/ContextMenu";
import { Dialogs } from "../app/components/Dialogs";
import { NumberingDialogHost } from "../app/components/NumberingDialog";
import { PhotoCatalogHost } from "../app/components/PhotoCatalogHost";
import { DashboardPanel } from "../app/components/DashboardPanel";
import { ENRAMADA_DEFAULT_LAYOUT, buildIndex, clampTitle, newStarterDoc, parseDoc, serializeDoc, type EnramadaDoc } from "../app/doc";
import { activeTabOf, useActiveTab, useApp, useStrings } from "../app/store";
import { cmT, cmT as cxT } from "./communityI18n";
import { APP_VERSION } from "../app/appVersion";
import { htmlToPlain, plainToRichHtml, richHasContent, sanitizeRichHtml } from "../core/richtext";
import { MAX_TEXT_CONTENT, contentBlocksOf, newContentBlockId, type NodeContentBlock } from "../core/content";
import { safeFileName, exportTextFile } from "../platform";
import { loadCommunityMap, saveCommunityMap, communityViewHref, communityShowcaseHref, resolveCommunityUrl } from "./communityApi";
import { onlineImportUrlFor, openOnlineImport } from "./onlineBridge";
import { CommunityHome } from "./CommunityHome";
import { CommunityMapsDialog } from "./CommunityMapsDialog";
import { CommunityPngDialog } from "./CommunityPngDialog";
import { CommunityAboutDialog } from "./CommunityAboutDialog";
import { CommunityShareDialog } from "./CommunityShareDialog";
import { CommunityView } from "./CommunityView";import { CommunityEscaparate } from "./CommunityEscaparate";
import { CommunityFooter } from "./CommunityFooter";
import { CommunityTopBar } from "./CommunityTopBar";
import { CommunityFullVersionDialog } from "./CommunityFullVersionDialog";

type Route =
  | { kind: "home" }
  | { kind: "viewer"; id: string }
  | { kind: "showcase"; id: string }
  | { kind: "editor"; key: number; mapId?: string; initialDoc?: EnramadaDoc; initialName?: string };

function initialRoute(): Route {
  try {
    const sp = new URLSearchParams(window.location.search);
    const showcasePath = window.location.pathname.match(/\/escaparate\/([a-z0-9]{8,32})\/?$/i);
    if (showcasePath) return { kind: "showcase", id: showcasePath[1].toLowerCase() };
    if (/\/escaparate\.php$/i.test(window.location.pathname)) {
      const id = (sp.get("id") || sp.get("escaparate") || sp.get("showcase") || "").trim().toLowerCase();
      if (/^[a-z0-9]{8,32}$/.test(id)) return { kind: "showcase", id };
      return { kind: "showcase", id: "" };
    }
    if (/\/view\.php$/i.test(window.location.pathname)) {
      const id = (sp.get("id") || sp.get("view") || "").trim().toLowerCase();
      if (/^[a-z0-9]{8,32}$/.test(id)) return { kind: "viewer", id };
      return { kind: "viewer", id: "" };
    }
    const viewId = (sp.get("view") || "").trim().toLowerCase();
    if (/^[a-z0-9]{8,32}$/.test(viewId)) return { kind: "viewer", id: viewId };
    const mapId = (sp.get("map") || "").trim().toLowerCase();
    if (/^[a-z0-9]{8,32}$/.test(mapId)) return { kind: "editor", key: Date.now(), mapId };
  } catch {
    // sin URL
  }
  return { kind: "home" };
}

function mapTitleOf(doc: EnramadaDoc): string {
  try {
    const idx = buildIndex(doc);
    return clampTitle(doc.meta.title) || clampTitle(idx.root?.title || "") || "mapa";
  } catch {
    return clampTitle(doc.meta.title) || "mapa";
  }
}

function CommunitySubBar({
  onSave,
  onShare,
  onDownload,
  onOpen,
  onHome,
  onAbout,
  onOpenOnline,
  saving,
  sharing,
  onlineReady,
}: {
  onSave: () => void;
  onShare: () => void;
  onDownload: () => void;
  onOpen: () => void;
  onHome: () => void;
  onAbout: () => void;
  onOpenOnline: () => void;
  saving: boolean;
  sharing: boolean;
  onlineReady: boolean;
}): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const tab = useActiveTab();
  const notice = useApp((s) => s.notice);
  const zoom = useApp((s) => activeTabOf(s).viewport.zoom);
  const zoomIn = useApp((s) => s.zoomIn);
  const zoomOut = useApp((s) => s.zoomOut);
  const resetZoom = useApp((s) => s.resetZoom);
  const fitView = useApp((s) => s.fitView);

  useEffect(() => {
    if (!notice) return undefined;
    const ms = notice.kind === "error" ? 6500 : 3800;
    const id = window.setTimeout(() => {
      const cur = useApp.getState().notice;
      if (cur && cur.id === notice.id) useApp.getState().clearNotice();
    }, ms);
    return () => window.clearTimeout(id);
  }, [notice]);

  const count = tab.doc.nodes.length;
  const countLabel = count === 1 ? S.status.oneNode : S.status.nodes.replace("{n}", String(count));
  return (
    <footer className="subbar cm-subbar" data-testid="community-subbar">
      <button type="button" className="cm-sub-btn" data-testid="cm-home-btn" onClick={onHome}>← {cxT(lang, "Mis mapas", "My maps", "Meus mapas", "Mes cartes", "Meine Karten")}</button>
      <span className="sub-item sub-strong">{countLabel}</span>
      <span className="sub-item sub-file" data-testid="cm-file-name">{tab.fileName ?? tab.title ?? S.file.untitled}{tab.dirty ? " •" : ""}</span>
      <button type="button" className="cm-sub-btn cm-sub-save" data-testid="cm-save-btn" onClick={onSave} disabled={saving}>
        {saving ? cxT(lang, "Guardando…", "Saving…", "Salvando…", "Enregistrement…", "Speichern…") : `💾 ${cxT(lang, "Guardar en servidor", "Save to server", "Salvar no servidor", "Enregistrer sur le serveur", "Auf Server speichern")}`}
      </button>
      <button type="button" className="cm-sub-btn cm-sub-pub" data-testid="cm-share-btn" onClick={onShare} disabled={saving || sharing}>
        {sharing ? cxT(lang, "Publicando…", "Publishing…", "Publicando…", "Publication…", "Wird veröffentlicht…") : cxT(lang, "Publicar / Compartir", "Publish / Share", "Publicar / Compartilhar", "Publier / Partager", "Veröffentlichen / Teilen")}
      </button>
      <button type="button" className="cm-sub-btn" data-testid="cm-download-btn" onClick={onDownload}>
        {cxT(lang, "Descargar .enramada", "Download .enramada", "Baixar .enramada", "Télécharger .enramada", ".enramada herunterladen")}
      </button>
      <button type="button" className="cm-sub-btn" data-testid="cm-open-btn" onClick={onOpen}>
        {cxT(lang, "Abrir", "Open", "Abrir", "Ouvrir", "Öffnen")}
      </button>
      <button type="button" className="cm-sub-btn cm-sub-online" data-testid="cm-open-online" onClick={onOpenOnline} disabled={!onlineReady}>
        {cxT(lang, "Abrir en Enramada ↗", "Open in Enramada ↗", "Abrir no Enramada ↗", "Ouvrir dans Enramada ↗", "In Enramada öffnen ↗")}
      </button>
      <span className="sub-spacer" />
      <span className={`sub-notice${notice ? ` is-on${notice.kind === "error" ? " is-error" : ""}` : ""}`} role={notice?.kind === "error" ? "alert" : "status"} aria-live="polite">
        {notice?.text ?? ""}
      </span>
      <span className="sub-spacer" />
      <button type="button" className="cm-sub-link" data-testid="cm-about-btn" onClick={onAbout}>
        {cxT(lang, "Acerca de", "About", "Sobre", "À propos", "Über")}
      </button>
      <button type="button" className="cm-sub-link" data-testid="cm-view-link" onClick={() => {
        const st = useApp.getState();
        const t = activeTabOf(st);
        const id = (t.filePath || "").replace(/^community:/, "");
        if (/^[a-z0-9]{8,32}$/.test(id)) window.open(communityViewHref(id), "_blank", "noopener");
        else st.notify(cxT(st.lang, "Guarda el mapa en el servidor para tener su vista de solo lectura.", "Save the map to the server to get its read-only view.", "Salve o mapa no servidor para ter sua visualização somente leitura.", "Enregistrez la carte sur le serveur pour obtenir sa vue en lecture seule.", "Speichere die Karte auf dem Server, um ihre schreibgeschützte Ansicht zu erhalten."));
      }}>
        {cxT(lang, "Vista de solo lectura", "Read-only view", "Visualização somente leitura", "Vue en lecture seule", "Nur-Lese-Ansicht")}
      </button>
      <span className="sub-item sub-version" title={`Enramada v${APP_VERSION} Community`}>v{APP_VERSION}</span>
      <div className="sub-zoom" role="group" aria-label={S.actions.zoomReset}>
        <button type="button" className="icon-btn icon-btn-sm" onClick={zoomOut} aria-label={S.actions.zoomOut} title={S.actions.zoomOut}>−</button>
        <button type="button" className="zoom-val" onClick={resetZoom} title={S.actions.zoomReset} aria-label={S.actions.zoomReset}>{Math.round(zoom * 100)}%</button>
        <button type="button" className="icon-btn icon-btn-sm" onClick={zoomIn} aria-label={S.actions.zoomIn} title={S.actions.zoomIn}>+</button>
        <button type="button" className="icon-btn icon-btn-sm" onClick={() => fitView()} aria-label={S.actions.fit} title={S.actions.fit}>⤢</button>
      </div>
    </footer>
  );
}

function CommunityEditor({
  initialMapId,
  initialDoc,
  initialName,
  onHome,
  onAbout,
}: {
  initialMapId?: string;
  initialDoc?: EnramadaDoc;
  initialName?: string;
  onHome: () => void;
  onAbout: () => void;
}): JSX.Element {  const lang = useApp((s) => s.lang);
  const notify = useApp((s) => s.notify);
  const tab = useActiveTab();
  const [booted, setBooted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [savedIds, setSavedIds] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ title: string; viewUrl: string; showcaseUrl: string } | null>(null);
  const [fullVersionOpen, setFullVersionOpen] = useState(false);
  const [openMapsOpen, setOpenMapsOpen] = useState(false);
  const [pngOpen, setPngOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [richNotesOpen, setRichNotesOpen] = useState(false);
  const [richNotesBlockId, setRichNotesBlockId] = useState<string | null>(null);
  const bootedRef = useRef(false);
  const savingRef = useRef(false);
  const sharingRef = useRef(false);

  const setTabMapId = useCallback((tabId: string, mapId: string | null): void => {
    setSavedIds((prev) => {
      const next = { ...prev };
      if (mapId) next[tabId] = mapId;
      else delete next[tabId];
      return next;
    });
  }, []);

  const openDocFresh = useCallback((doc: EnramadaDoc, name: string | null, mapId: string | null): void => {
    const st = useApp.getState();
    st.openDoc(doc, null, name, { replace: true });
    const after = useApp.getState();
    if (after.autoZoom) after.setAutoZoom(false);
    after.select(null);
    const newId = after.activeTabId;
    if (newId) setTabMapId(newId, mapId);
  }, [setTabMapId]);

  const openBlank = useCallback((): void => {
    const st = useApp.getState();
    const doc = newStarterDoc(st.lang);
    st.openDoc(doc, null, null, { replace: true, mode: "free", layout: ENRAMADA_DEFAULT_LAYOUT });
    const after = useApp.getState();
    if (after.autoZoom) after.setAutoZoom(false);
    after.select(null);
    const newId = after.activeTabId;
    if (newId) setTabMapId(newId, null);
  }, [setTabMapId]);

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    if (initialMapId) {
      void (async () => {
        try {
          const loaded = await loadCommunityMap(initialMapId);
          const doc = parseDoc(loaded.content);
          openDocFresh(doc, `${loaded.title || mapTitleOf(doc)}.enramada`, loaded.id);
          setBooted(true);
        } catch (e) {
          notify(cxT(lang, "No se pudo abrir el mapa: {err}", "Couldn't open the map: {err}", "Não foi possível abrir o mapa: {err}", "Impossible d'ouvrir la carte : {err}", "Karte konnte nicht geöffnet werden: {err}").replace("{err}", e instanceof Error ? e.message : String(e)), "error");
          openBlank();
          setBooted(true);
        }
      })();
    } else if (initialDoc) {
      openDocFresh(initialDoc, initialName ?? null, null);
      setBooted(true);
    } else {
      openBlank();
      setBooted(true);
    }
  }, [initialMapId, initialDoc, initialName, openDocFresh, openBlank, notify, lang]);

  const serverId = savedIds[tab.id] ?? null;

  const openServerMap = useCallback(async (id: string): Promise<void> => {
    try {
      const loaded = await loadCommunityMap(id);
      const doc = parseDoc(loaded.content);
      openDocFresh(doc, `${loaded.title || mapTitleOf(doc)}.enramada`, loaded.id);
      notify(cxT(lang, "Mapa abierto: {title}", "Map opened: {title}", "Mapa aberto: {title}", "Carte ouverte : {title}", "Karte geöffnet: {title}").replace("{title}", loaded.title));
    } catch (e) {
      notify(cxT(lang, "No se pudo abrir el mapa: {err}", "Couldn't open the map: {err}", "Não foi possível abrir o mapa: {err}", "Impossible d'ouvrir la carte : {err}", "Karte konnte nicht geöffnet werden: {err}").replace("{err}", e instanceof Error ? e.message : String(e)), "error");
    }
  }, [lang, notify, openDocFresh]);

  const confirmLoseChanges = useCallback((): boolean => {
    const cur = useApp.getState();
    const t = activeTabOf(cur);
    if (!t || !t.dirty) return true;
    return window.confirm(cxT(cur.lang, "Hay cambios sin guardar en el servidor. ¿Continuar de todos modos?", "There are unsaved changes on the server. Continue anyway?", "Há alterações não salvas no servidor. Continuar mesmo assim?", "Des modifications ne sont pas enregistrées sur le serveur. Continuer quand même ?", "Es gibt ungespeicherte Änderungen auf dem Server. Trotzdem fortfahren?"));
  }, []);

  const handleOpenContent = useCallback((name: string, content: string): void => {
    if (!confirmLoseChanges()) return;
    try {
      const doc = parseDoc(content);
      openDocFresh(doc, name, null);
      notify(cxT(lang, "Archivo cargado: {name}", "File loaded: {name}", "Arquivo carregado: {name}", "Fichier chargé : {name}", "Datei geladen: {name}").replace("{name}", name));
    } catch (e) {
      notify(cxT(lang, "Archivo de mapa no válido: {err}", "Invalid map file: {err}", "Arquivo de mapa inválido: {err}", "Fichier de carte invalide : {err}", "Ungültige Kartendatei: {err}").replace("{err}", e instanceof Error ? e.message : String(e)), "error");
    }
  }, [confirmLoseChanges, lang, notify, openDocFresh]);

  const handleSave = useCallback(async (): Promise<{ id: string; title: string; viewUrl: string } | null> => {
    if (savingRef.current) return null;
    const st = useApp.getState();
    const t = activeTabOf(st);
    if (!t) return null;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const content = serializeDoc(t.doc);
      const res = await saveCommunityMap(serverId, content);
      const after = useApp.getState();
      const still = after.tabs.find((x) => x.id === t.id);
      if (still) {
        after.markSaved(t.id, `community:${res.id}`, `${safeFileName(res.title || mapTitleOf(t.doc), "mapa")}.enramada`);
      }
      setTabMapId(t.id, res.id);
      after.notify(cxT(after.lang, "Mapa guardado en tu servidor.", "Map saved on your server.", "Mapa salvo no seu servidor.", "Carte enregistrée sur votre serveur.", "Karte auf deinem Server gespeichert."));
      return { id: res.id, title: res.title, viewUrl: res.viewUrl };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setSaveError(msg);
      useApp.getState().notify(cxT(useApp.getState().lang, "No se pudo guardar en el servidor: {err}", "Couldn't save to the server: {err}", "Não foi possível salvar no servidor: {err}", "Impossible d'enregistrer sur le serveur : {err}", "Speichern auf dem Server fehlgeschlagen: {err}").replace("{err}", msg), "error");
      return null;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [serverId, setTabMapId]);

  const handleShare = useCallback(async (): Promise<void> => {
    if (sharingRef.current) return;
    sharingRef.current = true;
    setSharing(true);
    try {
      const saved = await handleSave();
      if (!saved) return;
      const after = useApp.getState();
      const t = activeTabOf(after);
      const title = saved.title || (t ? mapTitleOf(t.doc) : "Mapa");
      const viewUrl = resolveCommunityUrl(saved.viewUrl || `view.php?id=${encodeURIComponent(saved.id)}`);
      const showcaseUrl = communityShowcaseHref(saved.id);
      setShareTarget({ title, viewUrl, showcaseUrl });
    } finally {
      sharingRef.current = false;
      setSharing(false);
    }
  }, [handleSave]);

  const handleDownload = useCallback(async (): Promise<void> => {
    const st = useApp.getState();
    const t = activeTabOf(st);
    if (!t) return;
    try {
      const content = serializeDoc(t.doc);
      const name = safeFileName(mapTitleOf(t.doc), "mapa");
      const saved = await exportTextFile(`${name}.enramada`, content, "application/json;charset=utf-8", { name: "Mapa Enramada", extensions: ["enramada"] });
      if (saved) st.notify(cxT(st.lang, "Archivo descargado: {name}", "File downloaded: {name}", "Arquivo baixado: {name}", "Fichier téléchargé : {name}", "Datei heruntergeladen: {name}").replace("{name}", saved.name));
    } catch (e) {
      st.notify(cxT(st.lang, "No se pudo descargar el archivo: {err}", "Couldn't download the file: {err}", "Não foi possível baixar o arquivo: {err}", "Impossible de télécharger le fichier : {err}", "Datei konnte nicht heruntergeladen werden: {err}").replace("{err}", e instanceof Error ? e.message : String(e)), "error");
    }
  }, []);

  const handleOpenOnline = useCallback((): void => {
    const st = useApp.getState();
    const t = activeTabOf(st);
    if (t) openOnlineImport(t.doc);
  }, []);

  const handleLeaveHome = useCallback((): void => {
    if (!confirmLoseChanges()) return;
    onHome();
  }, [confirmLoseChanges, onHome]);

  /* Ataques de teclado esenciales del editor (Guardar, Abrir, Deshacer/Rehacer). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        if (e.shiftKey) void handleDownload();
        else void handleSave();
        return;
      }
      if (key === "o") {
        e.preventDefault();
        setOpenMapsOpen(true);
        return;
      }
      if (key === "n") {
        e.preventDefault();
        if (confirmLoseChanges()) openBlank();
        return;
      }
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (typing) return;
      if (key === "z") {
        e.preventDefault();
        const st = useApp.getState();
        if (e.shiftKey) st.redo();
        else st.undo();
      } else if (key === "y") {
        e.preventDefault();
        useApp.getState().redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSave, handleDownload, openBlank, confirmLoseChanges]);

  /* Notas ricas (mismo patrón que App). */
  const richNotesNode = tab.selectionId ? tab.doc.nodes.find((n) => n.id === tab.selectionId) : undefined;
  const richNotesTextBlocks =
    richNotesNode && Array.isArray(richNotesNode.content)
      ? contentBlocksOf(richNotesNode).filter((b): b is Extract<NodeContentBlock, { type: "text" }> => b.type === "text")
      : [];
  const richNotesTargetBlock = (richNotesBlockId ? richNotesTextBlocks.find((b) => b.id === richNotesBlockId) : undefined) ?? richNotesTextBlocks[0];
  const richNotesValueHtml = !richNotesNode
    ? ""
    : Array.isArray(richNotesNode.content)
      ? richNotesTargetBlock
        ? richNotesTargetBlock.html || plainToRichHtml(richNotesTargetBlock.text || "")
        : ""
      : richNotesNode.richNote || plainToRichHtml(richNotesNode.note || "");
  const richNotesKey = `${tab.selectionId ?? "none"}:${richNotesBlockId ?? "auto"}`;
  const toggleRichNotes = useCallback((): void => {
    const cur = useApp.getState();
    const t = activeTabOf(cur);
    if (!t?.selectionId) {
      cur.notify(cxT(cur.lang, "Selecciona un nodo para abrir sus notas.", "Select a node to open its notes.", "Selecione um nó para abrir suas notas.", "Sélectionnez un nœud pour ouvrir ses notes.", "Wähle einen Knoten aus, um seine Notizen zu öffnen."));
      return;
    }
    setRichNotesOpen((v) => !v);
  }, []);
  const handleRichNotesChange = useCallback((rawHtml: string): void => {
    const cur = useApp.getState();
    const t = activeTabOf(cur);
    if (!t?.selectionId) return;
    const nodeNow = t.doc.nodes.find((n) => n.id === t.selectionId);
    const clean = sanitizeRichHtml(rawHtml);
    const hasRich = richHasContent(clean);
    const plain = hasRich ? htmlToPlain(clean).replace(/\r\n?/g, "\n").trim().slice(0, MAX_TEXT_CONTENT) : "";
    if (nodeNow && Array.isArray(nodeNow.content)) {
      const blocks = contentBlocksOf(nodeNow);
      const wantedId = richNotesTargetBlock?.id ?? null;
      let targetIdx = wantedId ? blocks.findIndex((b) => b.type === "text" && b.id === wantedId) : -1;
      if (targetIdx < 0) targetIdx = blocks.findIndex((b) => b.type === "text");
      if (targetIdx < 0) {
        if (!hasRich) return;
        const ids = new Set(blocks.map((b) => b.id));
        const next: NodeContentBlock[] = [{ id: newContentBlockId(ids), type: "text", title: "Nota", html: clean, text: plain }, ...blocks];
        cur.setNodeContent(t.selectionId, next, "rich-note");
        return;
      }
      const next: NodeContentBlock[] = blocks.map((b, i) => {
        if (i !== targetIdx || b.type !== "text") return b;
        if (!hasRich) return { ...b, html: undefined, text: b.text };
        return { ...b, html: clean, text: plain };
      });
      cur.setNodeContent(t.selectionId, next, "rich-note");
      return;
    }
    cur.editNode(t.selectionId, { richNote: clean });
  }, [richNotesTargetBlock]);

  const outlineOpen = tab.ui.outlineOpen;
  const inspectorOpen = tab.ui.inspectorOpen;

  const onlineHref = useMemo(() => onlineImportUrlFor(tab.doc), [tab.doc]);

  if (!booted) {
    return (
      <div className="cm-shell cm-viewer-center" data-testid="community-editor-loading">
        <p>{cxT(lang, "Cargando mapa…", "Loading map…", "Carregando mapa…", "Chargement de la carte…", "Karte wird geladen…")}</p>
      </div>
    );
  }

  return (
    <div className="app community-app" data-testid="community-editor">
      <CommunityTopBar
        onHome={handleLeaveHome}
        onOpenMaps={() => setOpenMapsOpen(true)}
        onSave={() => void handleSave()}
        onShare={() => void handleShare()}
        onDownload={() => void handleDownload()}
        onOpenPng={() => setPngOpen(true)}
        onFullVersion={() => setFullVersionOpen(true)}
        saving={saving}
        sharing={sharing}
      />
      <div className="workspace">
        {outlineOpen && <Outline />}
        <div className="stage-wrap pane pane-0" data-testid="pane-0">
          <Stage tabId={tab.id} paneIndex={0} />
        </div>
        {richNotesOpen && !!tab.selectionId ? (
          <div className="richnotes-backdrop" aria-hidden="true" onPointerDown={() => setRichNotesOpen(false)} />
        ) : null}
        <RichNotesPanel
          key={richNotesKey}
          open={richNotesOpen && !!tab.selectionId}
          nodeTitle={richNotesNode?.title ?? ""}
          valueHtml={richNotesValueHtml}
          lang={lang}
          onChange={handleRichNotesChange}
          onClose={() => { setRichNotesOpen(false); setRichNotesBlockId(null); }}
          dock="inline"
        />
        <div id="tool-dock-slot" className="tool-dock-slot" />
        {inspectorOpen && <Inspector onOpenRichNotes={toggleRichNotes} />}
        <ContextMenu />
      </div>
      <CommunitySubBar
        onSave={() => void handleSave()}
        onShare={() => void handleShare()}
        onDownload={() => void handleDownload()}
        onOpen={() => setOpenMapsOpen(true)}
        onHome={handleLeaveHome}
        onAbout={onAbout}
        onOpenOnline={handleOpenOnline}
        saving={saving}
        sharing={sharing}
        onlineReady={!!onlineHref}
      />
      <Dialogs />
      <NumberingDialogHost />
      <PhotoCatalogHost />
      <DashboardPanel open={dashboardOpen} doc={tab.doc} lang={lang} onClose={() => setDashboardOpen(false)} />
      <CommunityMapsDialog open={openMapsOpen} onClose={() => setOpenMapsOpen(false)} onOpenServer={openServerMap} onOpenContent={handleOpenContent} />
      <CommunityPngDialog open={pngOpen} doc={tab.doc} onClose={() => setPngOpen(false)} />
      <CommunityShareDialog
        open={!!shareTarget}
        title={shareTarget?.title ?? ""}
        viewUrl={shareTarget?.viewUrl ?? ""}
        showcaseUrl={shareTarget?.showcaseUrl ?? ""}
        onClose={() => setShareTarget(null)}
      />
      <CommunityFullVersionDialog open={fullVersionOpen} onClose={() => setFullVersionOpen(false)} />
      {saveError ? <span className="cm-sr-only">{saveError}</span> : null}
      <div className="cm-editor-foot">
        <CommunityFooter compact />
      </div>
    </div>
  );
}

export function CommunityApp(): JSX.Element {
  const [route, setRoute] = useState<Route>(() => initialRoute());
  const [aboutOpen, setAboutOpen] = useState(false);
  const notify = useApp((s) => s.notify);
  const lang = useApp((s) => s.lang);

  useEffect(() => {
    const onPop = (): void => setRoute(initialRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (route.kind === "viewer") return;
    try {
      document.title = cmT(
        lang,
        "Enramada Community — Mapas mentales en tu servidor",
        "Enramada Community — Mind maps on your server",
        "Enramada Community — Mapas mentais no seu servidor",
        "Enramada Community — Cartes mentales sur votre serveur",
        "Enramada Community — Mindmaps auf deinem Server",
      );
    } catch {
      // sin document
    }
  }, [lang, route.kind]);

  if (route.kind === "showcase") {
    return <CommunityEscaparate id={route.id} />;
  }
  if (route.kind === "viewer") {
    return (
      <>
        <CommunityView id={route.id} />
        <CommunityAboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
      </>
    );
  }
  if (route.kind === "editor") {
    return (
      <>
        <CommunityEditor
          key={route.key}
          initialMapId={route.mapId}
          initialDoc={route.initialDoc}
          initialName={route.initialName}
          onHome={() => setRoute({ kind: "home" })}
          onAbout={() => setAboutOpen(true)}
        />
        <CommunityAboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
      </>
    );
  }
  return (
    <>
      <CommunityHome
        onNew={() => setRoute({ kind: "editor", key: Date.now() })}
        onOpenServerMap={(id) => setRoute({ kind: "editor", key: Date.now(), mapId: id })}
        onOpenContent={(name, content) => {
          try {
            const doc = parseDoc(content);
            setRoute({ kind: "editor", key: Date.now(), initialDoc: doc, initialName: name });
          } catch (e) {
            notify(cxT(useApp.getState().lang, "Archivo de mapa no válido: {err}", "Invalid map file: {err}", "Arquivo de mapa inválido: {err}", "Fichier de carte invalide : {err}", "Ungültige Kartendatei: {err}").replace("{err}", e instanceof Error ? e.message : String(e)), "error");
          }
        }}
        onAbout={() => setAboutOpen(true)}
        onError={(msg) => notify(msg, "error")}
      />
      <CommunityAboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </>
  );
}
