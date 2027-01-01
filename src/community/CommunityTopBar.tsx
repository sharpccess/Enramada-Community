import { useMemo, useRef, useState } from "react";
import { normLang } from "../i18n/cx";
import { cmT as cxT } from "./communityI18n";
import { CommunityLangSelect } from "./CommunityLangSelect";
import { useActiveTab, useApp, useStrings } from "../app/store";
import {
  ENRAMADA_DEFAULT_LAYOUT,
  LINK_STYLES,
  NODE_STYLES,
  THEME_IDS,
  isEnramadaLayout,
  type EnramadaLayout,
  type LinkStyle,
  type NodeStyle,
  type ThemeId,
} from "../app/doc";
import { ENRAMADA_BACKDROPS, type EnramadaBackdrop } from "../core/backdrops";
import {
  ENRAMADA_ROUTES,
  docToMap,
  nodeById,
  rootOf,
  type EnramadaEffectId,
  type EnramadaRoute,
} from "../core/model";
import { backdropLabelOf } from "../app/components/FormatGallery";
import { addPicturesFromFiles } from "../app/pictureActions";import { QrBuilder } from "../app/components/QrBuilder";
import { openPhotoCatalogSource } from "../app/photoCatalogActions";
import { EFFECT_PROBE_EVENT } from "../app/components/EffectBlock";
import { TextArtDialog } from "../app/components/TextArtDialog";
import { SmartArtGalleryDialog } from "../app/components/SmartArtGalleryDialog";
import { TableroGalleryDialog } from "../app/components/TableroGalleryDialog";
import { EffectGalleryDialog } from "../app/components/EffectGalleryDialog";
import { AutoEffectsDialog } from "../app/components/AutoEffectsDialog";
import { ClassicStyleDialog } from "../app/components/ClassicStyleDialog";
import { defaultEnramadaTextArt } from "../core/textArt";
import type { SmartArtLayout } from "../core/smartArt";
import type { TableroTipo } from "../core/tablero";

export interface CommunityTopBarProps {
  onHome: () => void;
  onOpenMaps: () => void;
  onSave: () => void;
  onDownload: () => void;
  onOpenPng: () => void;
  onShare: () => void;
  onFullVersion: () => void;
  saving?: boolean;
  sharing?: boolean;
}

export function CommunityTopBar({ onHome, onOpenMaps, onSave, onDownload, onOpenPng, onShare, onFullVersion, saving, sharing }: CommunityTopBarProps): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const tab = useActiveTab();
  const doc = tab.doc;
  const map = useMemo(() => docToMap(doc), [doc]);
  const root = useMemo(() => rootOf(map), [map]);
  const node = tab.selectionId ? nodeById(map, tab.selectionId) : null;
  const isRoot = !!node && node.id === root?.id;
  const canDelete = !!node && !isRoot;
  const canSibling = !!node && !isRoot;

  const openDialog = useApp((s) => s.openDialog);
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  const addChild = useApp((s) => s.addChild);
  const addSibling = useApp((s) => s.addSibling);
  const deleteNode = useApp((s) => s.deleteNode);
  const duplicateNode = useApp((s) => s.duplicateNode);
  const editNode = useApp((s) => s.editNode);
  const setTheme = useApp((s) => s.setTheme);
  const setBackdrop = useApp((s) => s.setBackdrop);
  const recolocar = useApp((s) => s.recolocar);
  const setLayoutChoice = useApp((s) => s.setLayoutChoice);
  const setPlacementMode = useApp((s) => s.setPlacementMode);
  const setNodeSpacing = useApp((s) => s.setNodeSpacing);
  const nodeSpacing = useApp((s) => s.nodeSpacing);
  const applyLinkSelection = useApp((s) => s.applyLinkSelection);
  const setRouteCascade = useApp((s) => s.setRouteCascade);
  const openNumberingDialog = useApp((s) => s.openNumberingDialog);
  const numberingOn = doc.numbering === true;
  const surprise = useApp((s) => s.surprise);
  const addMapTextArt = useApp((s) => s.addMapTextArt);
  const applySmartArtTemplate = useApp((s) => s.applySmartArtTemplate);
  const applyTableroTemplate = useApp((s) => s.applyTableroTemplate);
  const setNodeEffect = useApp((s) => s.setNodeEffect);
  const notify = useApp((s) => s.notify);

  const [textArtOpen, setTextArtOpen] = useState(false);
  const [smartOpen, setSmartOpen] = useState(false);
  const [tableroOpen, setTableroOpen] = useState(false);
  const [effectOpen, setEffectOpen] = useState(false);
  const [autoFxOpen, setAutoFxOpen] = useState(false);
  const [classicOpen, setClassicOpen] = useState(false);
  const picInputRef = useRef<HTMLInputElement | null>(null);

  const layoutChoice: EnramadaLayout = isEnramadaLayout(tab.ui.layout) ? tab.ui.layout : ENRAMADA_DEFAULT_LAYOUT;
  const placeMode = tab.ui.mode ?? "structured";
  const themeId = doc.theme as ThemeId;

  const onPickPictures = async (files: FileList | null): Promise<void> => {
    if (!files || files.length === 0) return;
    await addPicturesFromFiles(Array.from(files), node?.id ?? null);
    if (picInputRef.current) picInputRef.current.value = "";
  };

  const pickSmartArt = (layout: SmartArtLayout): void => {
    const target = node && !isRoot ? node.id : null;
    const id = applySmartArtTemplate(layout, { targetId: target ?? undefined });
    setSmartOpen(false);
    if (id) notify(target ? S.smartart.changeLayout : S.smartart.insert);
  };

  const pickTablero = (tipo: TableroTipo): void => {
    const target = node && !isRoot ? node.id : null;
    const id = applyTableroTemplate(tipo, { targetId: target ?? undefined });
    setTableroOpen(false);
    if (id) notify(target ? S.tablero.changeLayout : S.tablero.insert);
  };

  const pickEffect = (eff: EnramadaEffectId | null): void => {
    const id = node?.id ?? null;
    if (id) {
      setNodeEffect(id, eff);
      if (eff) {
        try {
          window.dispatchEvent(new CustomEvent(EFFECT_PROBE_EVENT, { detail: { nodeId: id, silent: true } }));
        } catch {
          // sin window
        }
      }
    }
    setEffectOpen(false);
  };

  const chooseLayout = (lay: EnramadaLayout): void => {
    setLayoutChoice(lay);
    recolocar(lay);
  };

  const chooseMode = (mode: "free" | "hybrid" | "structured"): void => {
    if (mode === placeMode) return;
    setPlacementMode(mode);
    notify(`${S.layout.modeTitle}: ${mode === "free" ? S.layout.modeFree : mode === "hybrid" ? S.layout.modeHybrid : S.layout.modeStructured}`);
  };

  return (
    <>
      <header className="cm-topbar" data-testid="community-topbar" role="toolbar" aria-label={cxT(lang, "Editor de mapas", "Map editor", "Editor de mapas", "Éditeur de cartes", "Karten-Editor")}>
        <a className="cm-tb-brand" href="#" onClick={(e) => { e.preventDefault(); onHome(); }} title={cxT(lang, "Mis mapas", "My maps", "Meus mapas", "Mes cartes", "Meine Karten")}>
          <span className="cm-brand-dot" aria-hidden="true" />
          <span>Enramada <b>Community</b></span>
        </a>
        <div className="cm-tb-group" role="group" aria-label={cxT(lang, "Archivo", "File", "Arquivo", "Fichier", "Datei")}>
          <button type="button" className="cm-tb-btn" data-testid="cm-new" onClick={onHome}>{cxT(lang, "Inicio", "Home", "Início", "Accueil", "Start")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-templates" onClick={() => openDialog({ kind: "new" })}>{cxT(lang, "Plantillas", "Templates", "Modelos", "Modèles", "Vorlagen")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-open" onClick={onOpenMaps}>{cxT(lang, "Abrir", "Open", "Abrir", "Ouvrir", "Öffnen")}</button>
          <button type="button" className="cm-tb-btn cm-tb-primary" data-testid="cm-save" disabled={saving} onClick={onSave}>{saving ? cxT(lang, "Guardando…", "Saving…", "Salvando…", "Enregistrement…", "Speichern…") : `💾 ${cxT(lang, "Guardar", "Save", "Salvar", "Enregistrer", "Speichern")}`}</button>
          <button type="button" className="cm-tb-btn cm-tb-pub" data-testid="cm-share" disabled={saving || sharing} onClick={onShare}>{sharing ? cxT(lang, "Publicando…", "Publishing…", "Publicando…", "Publication…", "Wird veröffentlicht…") : cxT(lang, "Publicar / Compartir", "Publish / Share", "Publicar / Compartilhar", "Publier / Partager", "Veröffentlichen / Teilen")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-download" onClick={onDownload}>{cxT(lang, "Descargar .enramada", "Download .enramada", "Baixar .enramada", "Télécharger .enramada", ".enramada herunterladen")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-export-png" onClick={onOpenPng}>{cxT(lang, "Exportar PNG", "Export PNG", "Exportar PNG", "Exporter en PNG", "PNG exportieren")}</button>
        </div>
        <div className="cm-tb-group" role="group" aria-label={cxT(lang, "Edición", "Edit", "Edição", "Édition", "Bearbeiten")}>
          <button type="button" className="cm-tb-btn" data-testid="cm-undo" onClick={undo} title={cxT(lang, "Deshacer (Ctrl+Z)", "Undo (Ctrl+Z)", "Desfazer (Ctrl+Z)", "Annuler (Ctrl+Z)", "Rückgängig (Strg+Z)")}>↶</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-redo" onClick={redo} title={cxT(lang, "Rehacer (Ctrl+Y)", "Redo (Ctrl+Y)", "Refazer (Ctrl+Y)", "Rétablir (Ctrl+Y)", "Wiederholen (Strg+Y)")}>↷</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-add-child" onClick={() => addChild(node?.id)}>{cxT(lang, "+ Hijo", "+ Child", "+ Filho", "+ Enfant", "+ Kind")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-add-sibling" disabled={!canSibling} onClick={() => node && addSibling(node.id)}>{cxT(lang, "+ Hermano", "+ Sibling", "+ Irmão", "+ Frère", "+ Geschwister")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-duplicate" disabled={!canSibling} onClick={() => node && duplicateNode(node.id)}>{cxT(lang, "Duplicar", "Duplicate", "Duplicar", "Dupliquer", "Duplizieren")}</button>
          <button type="button" className="cm-tb-btn cm-tb-danger" data-testid="cm-delete" disabled={!canDelete} onClick={() => node && deleteNode(node.id)}>{cxT(lang, "Eliminar", "Delete", "Excluir", "Supprimer", "Löschen")}</button>
        </div>
        <div className="cm-tb-group" role="group" aria-label={cxT(lang, "Diseño", "Design", "Design", "Design", "Design")}>
          <label className="cm-tb-field">
            <span>{cxT(lang, "Tema", "Theme", "Tema", "Thème", "Thema")}</span>
            <select data-testid="cm-theme-select" value={themeId} onChange={(e) => setTheme(e.target.value as ThemeId)}>
              {THEME_IDS.map((t) => <option key={t} value={t}>{S.themes[t]}</option>)}
            </select>
          </label>
          <label className="cm-tb-field">
            <span>{cxT(lang, "Fondo vivo", "Living background", "Fundo vivo", "Fond vivant", "Lebendiger Hintergrund")}</span>
            <select data-testid="cm-backdrop-select" value={doc.backdrop ?? "none"} onChange={(e) => setBackdrop(e.target.value)}>
              {ENRAMADA_BACKDROPS.map((bd) => <option key={bd} value={bd}>{backdropLabelOf(bd as EnramadaBackdrop, lang)}</option>)}
            </select>
          </label>
          <label className="cm-tb-field">
            <span>{cxT(lang, "Estilo", "Style", "Estilo", "Style", "Stil")}</span>
            <select data-testid="cm-style-select" value={node?.style ?? ""} disabled={!node} onChange={(e) => node && editNode(node.id, { style: e.target.value as NodeStyle })}>
              {!node ? <option value="">—</option> : null}
              {NODE_STYLES.map((st) => <option key={st} value={st}>{S.inspector.styles[st]}</option>)}
            </select>
          </label>
          <label className="cm-tb-field">
            <span>{cxT(lang, "Nexo", "Link", "Nexo", "Lien", "Link")}</span>
            <select data-testid="cm-link-select" value={node?.link ?? ""} disabled={!node} onChange={(e) => applyLinkSelection(e.target.value as LinkStyle)}>
              {!node ? <option value="">—</option> : null}
              {LINK_STYLES.map((lk) => <option key={lk} value={lk}>{S.inspector.links[lk]}</option>)}
            </select>
          </label>
          <label className="cm-tb-field">
            <span>{cxT(lang, "Trazado", "Route", "Traçado", "Tracé", "Verlauf")}</span>
            <select data-testid="cm-route-select" value={node?.route ?? "auto"} disabled={!node || isRoot} onChange={(e) => node && setRouteCascade(node.id, e.target.value as EnramadaRoute)}>
              {ENRAMADA_ROUTES.map((rt) => <option key={rt} value={rt}>{S.inspector.routes[rt]}</option>)}
            </select>
          </label>
          <label className="cm-tb-field">
            <span>{cxT(lang, "Disposición", "Layout", "Disposição", "Disposition", "Anordnung")}</span>
            <select data-testid="cm-layout-select" value={layoutChoice} onChange={(e) => chooseLayout(e.target.value as EnramadaLayout)}>
              {(["right", "both", "radial", "down", "up", "org"] as EnramadaLayout[]).map((lay) => (
                <option key={lay} value={lay}>{S.layout[lay] ?? lay}</option>
              ))}
            </select>
          </label>
          <label className="cm-tb-field">
            <span>{cxT(lang, "Modo", "Mode", "Modo", "Mode", "Modus")}</span>
            <select data-testid="cm-mode-select" value={placeMode} onChange={(e) => chooseMode(e.target.value as "free" | "hybrid" | "structured")}>
              <option value="free">{S.layout.modeFree}</option>
              <option value="hybrid">{S.layout.modeHybrid}</option>
              <option value="structured">{S.layout.modeStructured}</option>
            </select>
          </label>
          <label className="cm-tb-field cm-tb-range">
            <span>{cxT(lang, "Separación", "Spacing", "Separação", "Espacement", "Abstand")}</span>
            <input type="range" min={50} max={200} step={5} data-testid="cm-spacing" value={Math.round(nodeSpacing * 100)} onChange={(e) => setNodeSpacing(Number(e.target.value) / 100)} />
            <b>{Math.round(nodeSpacing * 100)}%</b>
          </label>
          <button type="button" className="cm-tb-btn" data-testid="cm-surprise" onClick={() => surprise("both")}>✨ {S.surprise.title}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-numbering" aria-pressed={numberingOn} onClick={openNumberingDialog}>{S.ribbon.numbering}</button>
        </div>
        <div className="cm-tb-group" role="group" aria-label={cxT(lang, "Insertar", "Insert", "Inserir", "Insérer", "Einfügen")}>
          <button type="button" className="cm-tb-btn" data-testid="cm-insert-image" onClick={() => picInputRef.current?.click()}>🖼 {cxT(lang, "Imagen", "Image", "Imagem", "Image", "Bild")}</button>
          <input ref={picInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden data-testid="cm-image-input" onChange={(e) => void onPickPictures(e.target.files)} />
          <QrBuilder
            testId="cm-insert-qr"
            buttonLabel={cxT(lang, "Crear código QR", "Create QR code", "Criar código QR", "Créer un code QR", "QR-Code erstellen")}
            buttonClassName="cm-tb-btn"
            closeOnGenerate
            onGenerated={(g) => {
              const n = useApp.getState().addPictureChildren(node?.id ?? null, [
                { src: g.dataUrl, w: g.width, h: g.height, name: "Código QR" },
              ]);
              if (n > 0) notify(cxT(lang, "Código QR añadido como imagen del nodo.", "QR code added as node image.", "Código QR adicionado como imagem do nó.", "Code QR ajouté comme image du nœud.", "QR-Code als Knotenbild hinzugefügt."));
            }}
          />
          <button type="button" className="cm-tb-btn" data-testid="cm-insert-icon" disabled={!node} onClick={() => node && openDialog({ kind: "iconLib", nodeId: node.id, current: node.icon ?? null })}>{cxT(lang, "Icono", "Icon", "Ícone", "Icône", "Symbol")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-insert-textart" onClick={() => setTextArtOpen(true)}>TextArt</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-insert-smartart" onClick={() => setSmartOpen(true)}>SmartArt</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-insert-tablero" onClick={() => setTableroOpen(true)}>{cxT(lang, "Tablero", "Board", "Painel", "Tableau", "Tafel")}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-insert-effect" disabled={!node} onClick={() => setEffectOpen(true)}>✨ {S.ribbon.effect}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-auto-effects" onClick={() => setAutoFxOpen(true)}>{S.autoFx.ribbon}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-classic-style" onClick={() => setClassicOpen(true)}>{S.ribbon.classicStyle}</button>
          <button type="button" className="cm-tb-btn" data-testid="cm-photo-catalog" onClick={() => openPhotoCatalogSource()}>{cxT(lang, "Catálogo de fotos", "Photo catalog", "Catálogo de fotos", "Catalogue photo", "Fotokatalog")}</button>
        </div>
        <div className="cm-tb-group cm-tb-right" role="group" aria-label={cxT(lang, "Ayuda", "Help", "Ajuda", "Aide", "Hilfe")}>
          <button type="button" className="cm-tb-btn cm-tb-full" data-testid="cm-full-version" onClick={onFullVersion}>
            {cxT(lang, "Versión completa", "Full version", "Versão completa", "Version complète", "Vollständige Version")}
          </button>
          <CommunityLangSelect testId="editor-lang-select" className="cm-lang-tb" />
          <button type="button" className="cm-tb-btn" data-testid="cm-paste-list" onClick={() => openDialog({ kind: "paste" })}>{cxT(lang, "Pegar lista", "Paste list", "Colar lista", "Coller une liste", "Liste einfügen")}</button>
        </div>
      </header>
      <TextArtDialog
        open={textArtOpen}
        lang={lang}
        initial={defaultEnramadaTextArt(undefined, normLang(lang))}
        title={cxT(lang, "TextArt del mapa", "Map TextArt", "TextArt do mapa", "TextArt de la carte", "Karten-TextArt")}
        onCancel={() => setTextArtOpen(false)}
        onApply={(art) => {
          setTextArtOpen(false);
          const st = useApp.getState();
          const t = st.tabs.find((x) => x.id === st.activeTabId) ?? tab;
          const z = Math.max(0.05, t.viewport.zoom || 1);
          const cx = st.stageW > 80 ? -t.viewport.panX / z : 0;
          const cy = st.stageH > 80 ? -t.viewport.panY / z : 0;
          addMapTextArt({ x: Math.round(cx - 280), y: Math.round(cy - 130), w: 560, h: 260, textArt: art });
        }}
      />
      <SmartArtGalleryDialog
        open={smartOpen}
        lang={lang}
        themeName={doc.theme}
        onPick={pickSmartArt}
        onClose={() => setSmartOpen(false)}
      />
      <TableroGalleryDialog
        open={tableroOpen}
        lang={lang}
        themeName={doc.theme}
        onPick={pickTablero}
        onClose={() => setTableroOpen(false)}
      />
      <EffectGalleryDialog
        open={effectOpen}
        lang={lang}
        themeName={doc.theme}
        current={node?.effect ?? null}
        hasSelection={!!node}
        onPick={pickEffect}
        onClose={() => setEffectOpen(false)}
      />
      {autoFxOpen ? <AutoEffectsDialog lang={lang} themeName={doc.theme} onClose={() => setAutoFxOpen(false)} /> : null}
      {classicOpen ? <ClassicStyleDialog onClose={() => setClassicOpen(false)} /> : null}
    </>
  );
}
