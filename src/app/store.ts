import { create } from "zustand";import { useShallow } from "zustand/react/shallow";import { canCreateMapWithTabs, requestPlanLimit, trackMapGenerated } from "./runtimeHooks";import { isTauri, isWebApp, openMapDialog, openMapInNewWindow, readMapAtPath, readMapRelative, rememberRecentMap, rememberWebFileHandle, resolveMapRelativePath, type RecentMap } from "../platform";
import { IMPORT_FILE_DRESS, ImportFileError, importPastedOutline, type ImportFileErrorCode } from "../core/importFile";import { isEnramadaBackdrop, ENRAMADA_BACKDROP_LABELS } from "../core/backdrops";import { cleanFormatPreview, type FormatPreview } from "../core/formatPreview";import { DEFAULT_PERF_PROFILE, PERF_HUD_KEY, PERF_PROFILE_KEY, cleanPerfProfile, type PerfProfile } from "../core/perf";import { SURPRISE_RECENT_KEY, cleanSurpriseRecent, pickSurprise, pushSurpriseRecent, surpriseKey, type SurpriseKind, type SurprisePick } from "../core/surprise";import { assignSurpriseIcons } from "../core/surpriseIcons";import { autoFormatGeneratedDoc } from "../core/autoFormat";import { cleanEnramadaPicture, type EnramadaPicture } from "../core/picture";import { reorderPhotoCatalogMap } from "../core/photoCatalog";import { paintRootBranches as corePaintRootBranches, setColorCascade as coreSetColorCascade, setNodeColorInherit as coreSetNodeColorInherit, setNodeColorOwn as coreSetNodeColorOwn, setNodeColorTheme as coreSetNodeColorTheme, type BranchColorMap } from "../core/branchColor";import { cleanEnramadaKeyword } from "../core/keyword";import { applyItemDetails, applyItemRelationships } from "../core/itemSettings";import { DEFAULT_LIFE, cleanLifeSettings, type EnramadaLifeSettings, type LifeVivacity, type LifeWeatherSetting } from "../core/life";import { STRINGS, tf, type Lang, type Strings } from "../strings";import { DEFAULT_LOCALE } from "../i18n/locales";import { applyDocumentLang, hasExplicitLangChoice, readLangFromUrl, readStoredLang, saveLangPreference, syncLangToServer } from "../i18n/lang";import { MAX_NODES, buildIndex, clampNote, clampTitle, demoDoc, docToMap, isLinkStyle, isNodeStyle, newStarterDoc, parseDoc, withDocMap, type EnramadaDoc, type LinkStyle, type NodeStyle, type ThemeId, ENRAMADA_DEFAULT_LAYOUT, isEnramadaLayout, type EnramadaLayout, type EnramadaTaskFilter } from "./doc";import {
  ENRAMADA_MAX_NOTE,
  cleanEnramadaMapFile,
  cleanEnramadaNodeAct,
  cleanEnramadaNote,
  cleanEnramadaTitle,
  cleanEnramadaNumberingConfig,
  ENRAMADA_NUMBERING_DEFAULT_CONFIG,
  enramadaNumberingConfigOf,
  cleanMotion,
  cleanRules,
  enramadaNodeBox,
  evaluateTaskRules,
  expandAncestors,
  isEnramadaMotion,
  isEnramadaTheme,
  moveNodesBy as coreMoveNodesBy,
  moveSiblingNode,
  navigateEnramadaNode,
  randomEnramadaSeed,
  nodeById,
  renameNode as coreRenameNode,
  reorderNodesAt,
  appendNodesAsChildren,
  reseedEnramada,
  rootOf,
  syncDocScenes,
  cleanEnramadaSceneEnd,
  type EnramadaSceneAction,
  type EnramadaSceneEnd,
  sameRules,
  setEnramadaIntro as coreSetEnramadaIntro,
  setEnramadaCard as coreSetEnramadaCard,
  setEnramadaSeed,
  setNodeAct as coreSetNodeAct,
  setNodeSensation as coreSetNodeSensation,
  setNodeBreakdown as coreSetNodeBreakdown,
  setNodeContext as coreSetNodeContext,
  setNodeCollapsed,
  setNodeKnots,
  setLinksCascade as coreSetLinksCascade,
  setRouteCascade as coreSetRouteCascade,
  setNodeLink,
  setNodeLinks,
  linkTargetsForSelection,
  addRelationship as coreAddRelationship,
  removeRelationship as coreRemoveRelationship,
  updateRelationship as coreUpdateRelationship,
  setNodeLinkText as coreSetNodeLinkText,
  setNodeLinkTextArt as coreSetNodeLinkTextArt,
  setNodeLinkTextMode as coreSetNodeLinkTextMode,
  setNodeLinkTextT as coreSetNodeLinkTextT,
  setNodeLinkTextSize as coreSetNodeLinkTextSize,
  setNodeLinkTextGraphic as coreSetNodeLinkTextGraphic,
  setNodeLinkTextLayout as coreSetNodeLinkTextLayout,
  setLinkTextArtCascade as coreSetLinkTextArtCascade,
  setLinkTextSizeCascade as coreSetLinkTextSizeCascade,
  setLinkTextGraphicCascade as coreSetLinkTextGraphicCascade,
  setNodeNote,
  setNodePresenterNote,
  setNodeRichNote,
  setNodeRoute,
  setNodeStyle,
  setNodeWidth,
  setNodeBoxWidth,
  setNodeBoxHeight,
  isEnramadaRoute,
  isEnramadaCritters,
  isEnramadaHubMediaKind,
  subtreeIds,
  visibleNodes,
  type EnramadaCritters,
  type EnramadaIntro,
  type EnramadaCard,
  type EnramadaCommerce,
  type EnramadaBreakdownItem,
  type EnramadaContextItem,
  type EnramadaIcon,
  type EnramadaAttachment,
  type EnramadaMap,
  type EnramadaMotion,
  type EnramadaNavDir,
  type EnramadaNode,
  type EnramadaNodeAct,
  type EnramadaNodeRole,
  type EnramadaNumberingConfig,
  type EnramadaEmphasis,
  type EnramadaHubElementKind,
  type EnramadaRelationshipOptions,
  type EnramadaRelationshipPatch,
  type EnramadaRoute,
  type EnramadaRules,
  type EnramadaTask,
} from "../core/model";import { addMapTextArtElement, moveMapTextArtLayer as moveMapTextArtLayerPure, removeMapTextArtElement, updateMapTextArtElement, type MapElementLayerDir, type MapTextArtInsert, type MapTextArtPatch } from "../core/mapElements";import { cleanEnramadaAnalysis, cleanEnramadaAnalysisReportMeta, cleanEnramadaWeightValue, parseEnramadaAnalysisJson, removeAnalysisBridge, removeAnalysisPin, removeAnalysisWeight, sameEnramadaAnalysis, updateAnalysisPinText, type EnramadaAnalysis, type EnramadaAnalysisReportMeta } from "../core/analysis";import { resolveAnalysisImportText } from "./analysisImport";
import type { EnramadaLinkTextArt, EnramadaLinkTextMode } from "../core/linkText";
import type { EnramadaLinkTextLayout } from "../core/linkTextGraphic";
import type { EnramadaTextArt } from "../core/textArt";
import {
  addNodeAttachment as coreAddNodeAttachment,
  removeNodeAttachment as coreRemoveNodeAttachment,
  setNodeAttachments as coreSetNodeAttachments,
  setNodeHref as coreSetNodeHref,
  setNodeIcon as coreSetNodeIcon,
  setNodeIconArt as coreSetNodeIconArt,
  setNodeImage as coreSetNodeImage,
  setNodeMapFile as coreSetNodeMapFile,
  setNodeMapLabel as coreSetNodeMapLabel,
  setNodePinned as coreSetNodePinned,
  setSubtreeStyle as coreSetSubtreeStyle,
  setNodeTask as coreSetNodeTask,
  setNodeRole as coreSetNodeRole,
  setNodeCommerce as coreSetNodeCommerce,
  setNodeSmartArt as coreSetNodeSmartArt,
  setNodeTablero as coreSetNodeTablero,
  setNodeEffect as coreSetNodeEffect,
  setNodeEffectMs as coreSetNodeEffectMs,
  setNodeEmphasis as coreSetNodeEmphasis,
  setNodeCluster as coreSetNodeCluster,
  setNodeContent as coreSetNodeContent,
  addChildNode as coreAddChildNode,
  childrenOf,
  setGroupMeta as coreSetGroupMeta,
  removeGroup as coreRemoveGroup,
  toggleGroupCollapsed as coreToggleGroupCollapsed,
  type EnramadaGroup,
} from "../core/model";import { cleanEnramadaSpacing, ENRAMADA_SPACING_DEFAULT, autoLayoutForMap, recolocar as coreRecolocar, recolocarIfOverlapped } from "../core/layout";import { enramadaNodeTerritory } from "../core/layoutScale";import { smartArtExampleFor, type SmartArt, type SmartArtLayout } from "../core/smartArt";import { TABLERO_LABELS, TABLERO_MAX_COLUMNAS, TABLERO_MAX_FILAS, cleanTablero, defaultTablero, emptyTablero, tableroConvertir, tableroEsRejilla, type Tablero, type TableroTipo } from "../core/tablero";import { nodeBreakdownOf } from "../core/breakdown";import { ENRAMADA_BREAKDOWN_MAX_TEXT } from "../core/breakdownModel";import { activitySummaryItems, starterSmartArtActivity } from "../core/smartArtActivity";
import type { NodeContentBlock } from "../core/content";
import type { EnramadaEffectId, EnramadaWorldId } from "../core/model";import { cleanNodeSensationStrength, type EnramadaSensationChoice } from "../core/sensations";import { cleanLook, type EnramadaLookId } from "../core/look";import { cleanPresentCamera, samePresentCamera, type PresentCameraPref } from "../core/presentCamera";import { cleanPresentTraceMode, samePresentTraceMode, type PresentTraceMode } from "../core/presentTrace";
import { applyAutoEffects as coreApplyAutoEffects, clearAutoEffects as coreClearAutoEffects, type AutoEffectsOptions } from "../core/autoEffects";import { WORLD_BACKDROP, WORLD_CRITTERS, isEnramadaWorld } from "../core/worlds";import { pasteOutlineIntoMap } from "../core/textio";import { applyOutlineText } from "../core/outlineText";import { buildEnramadaTemplate, enramadaTemplateDef, isEnramadaTemplateId, type EnramadaTemplateId } from "../core/templates";import { DESIGN_PRESETS, applyDesignPresetToDoc, applyPresetLookToDoc, findDesignPreset, pickSurprisePreset, type DesignPreset } from "../core/designPresets";
import { copySubtreeSnapshot, createChildAction, createSiblingAction, deleteAction, dropAction, duplicateAction, pasteSubtreeAction, promoteAction, toggleCollapseAction } from "../core/controller";import { presentOrder, presentStepIndex } from "../core/present";
import { withProjectMeta, withProjectTitle, type EnramadaProjectMetaPatch } from "../core/projectMeta";import { buildShowSteps, cleanShowScript, sameShowScript, type ShowScript } from "../core/show";import { autoZoomFitAll, autoZoomFitBox, autoZoomFitSafe, autoZoomSelectionBox, type AutoZoomView, type ViewerFitOptions } from "../core/autoZoom";import { itemNavModeOf, itemNavRevealNode, itemNavTarget, type ItemNavAction } from "../core/itemNav";import { clampTimelineMs, cleanTimelineOverrides } from "../core/timeline";import { applyOrderedDropLocal, applyOrderedDropManual, type OrderedDropResult } from "../core/orderedDrop";import { applyStudioThemeAttrs, isStudioThemeId, loadStudioTheme, saveStudioTheme, type StudioThemeId } from "./studioThemes";import { HISTORY_LIMIT, MAX_SESSION_TABS, activeTab as activeTabOf, activateTab, baseNameOf, clearTabMultiSelection, cleanPlacementMode, cleanTabLayout, cleanTaskFilter, closeTab as closeTabPure, createTab, findTab, findTabByPath, historyFrames, initialState, linkedCrumbs, makeTab, markTabSaved, moveTab as moveTabPure, nextTab as nextTabPure, normalizePath, patchNavEntry, placementModeOf, popClosedTab, pushClosedTab, pushNavEntry, redoTab as redoTabPure, reopenTab as reopenTabPure, restoreTabs, selectTabByIndex as selectTabByIndexPure, rootSelection, selectedNodeIds, edgeSelectionIds, toggleTabEdgeSelection, setNavIndex, setTabDoc, setTabEdgeSelection, setTabScene, setTabMultiSelection, setTabPresent, setTabSelection, setTabUi, setTabViewport, snapshotClosedTab, tabTitle, undoTab as undoTabPure, updateTab, validSelectionId, ownMapTabCount, type CloseDecision, type ClosedTabSnapshot, type NavEntry, type NavHistory, type PlacementMode, type PresentState, type RestoreEntry, type Tab, type TabCrumb, type TabUi, type TabViewport, type TabsState } from "./tabs";import { cxT, normLang } from "../i18n/cx";import { cxFlat, cxFlatOpt, cxFmt } from "./i18nText";

export { HISTORY_LIMIT };

// 0.001: el fit de visor puede necesitar escalas muy pequeñas en mapas altos
// («completo primero»); Auto-zoom conserva su suelo propio de 0.22.
export const ZOOM_MIN = 0.001;
export const ZOOM_MAX = 2.6;

const PREFS_KEY = "enramada.prefs.v1";
/* Web/PWA estrena clave propia: al llegar la adaptación web (lienzo primero)
 * los paneles arrancan cerrados aunque el navegador guardara preferencias de
 * la 0.9.0; a partir de aquí recuerda las nuevas. Tauri sigue con PREFS_KEY. */
const PREFS_WEB_KEY = "enramada.prefs.web.v2";

function prefsKey(): string {
  return isWebApp() ? PREFS_WEB_KEY : PREFS_KEY;
}
const LIFE_KEY = "enramada.life.v1";

export interface Prefs {
  outlineOpen: boolean;
  inspectorOpen: boolean;
}

export interface ContextMenuState {
  x: number;
  y: number;
  nodeId: string;
}

export interface NoticeState {
  id: number;
  kind: "info" | "error";
  text: string;
}

/** Pestañas de la cinta de opciones (para el puente Ficha → cinta). */
export type RibbonTabId = "inicio" | "insertar" | "diseno" | "vista" | "presentar" | "exportar";
/** Paneles acoplables de la barra mínima (uno abierto a la vez). */
export type ToolPanelId = "aspecto" | "insert" | "present" | "export" | "node" | "ia";
export const TOOL_PANEL_IDS: readonly ToolPanelId[] = ["aspecto", "insert", "present", "export", "node", "ia"] as const;
/** Densidad del chrome: "essential" (barra mínima por defecto) o "full" (todos los accesos directos). */
export type ChromeLevel = "essential" | "full";
/** Modo del panel lateral: árbol de esquema o escritura en texto del mapa. */
export type OutlineMode = "tree" | "text";
/** Petición transitoria (Inspector → panel): abre el dock y enfoca un control. */
export interface PanelFocus {
  panel: ToolPanelId;
  /** data-testid del control a enfocar dentro del panel (opcional). */
  testId?: string;
  tick: number;
}
export const RIBBON_TAB_IDS: readonly RibbonTabId[] = [
  "inicio",
  "insertar",
  "diseno",
  "vista",
  "presentar",
  "exportar",
] as const;

/** Petición transitoria de la Ficha a la cinta: abre la pestaña y enfoca un control. */
export interface RibbonFocus {
  tab: RibbonTabId;
  /** data-testid del control a enfocar dentro de la pestaña (opcional). */
  testId?: string;
  tick: number;
}

/** Entrada de restauración del espacio de trabajo web (IndexedDB). */
export interface WebRestoreEntry {
  id?: string;
  doc: EnramadaDoc;
  fileName?: string | null;
  dirty?: boolean;
  viewport?: Partial<TabViewport>;
  selectionId?: string | null;
  outlineOpen?: boolean;
  inspectorOpen?: boolean;
  analysisOpen?: boolean;
  analysisLayerOn?: boolean;
  analysisPerspective?: string | null;
  /** Estado de UI persistente (modo Libre/Estructurado, layout, filtro de tareas). */
  mode?: PlacementMode;
  layout?: EnramadaLayout;
  taskFilter?: EnramadaTaskFilter;
  /** «Mis proyectos»: proyecto en la nube vinculado a la pestaña. */
  /** Copia de mapa compartido (`?play=`) abierta por invitado. */
}

export interface OpenDocOptions {
  /** Sustituye todas las pestañas (ventana nueva con `?file=`). */
  replace?: boolean;
  /** Modo de colocación y disposición con que nace la pestaña (por defecto Estructurado + Automática). */
  mode?: PlacementMode;
  layout?: EnramadaLayout;
  /**
   * Recoloca el documento al abrirlo con la disposición activa. Por defecto
   * NO se recalcula nada: los archivos, demos, borradores y proyectos abren
   * conservando su composición guardada. Sólo mapas nuevos/importados sin
   * posiciones propias lo piden.
   */
  arrange?: boolean;
  /** Borrador de agente a vincular (al abrirlo desde `/portal/#/cuenta`). */
  
  
  title?: string;
  /** Copia de un mapa compartido (`?play=`): se abre aunque el invitado ya tenga su mapa local y no cuenta para su límite. */
}



/** Diálogo modal propio de la app (F2). */
export type DialogState =
  | { kind: "new" }
  | { kind: "themes" }
  | { kind: "paste" }
  | { kind: "link"; href: string; title: string }
  | { kind: "importError"; message: string }
  | { kind: "iconLib"; nodeId: string; current: string | null }
  | { kind: "nodeBackground"; nodeId: string };

export interface EditNodePatch {
  title?: string;
  note?: string;
  presenterNote?: string;
  richNote?: string;
  style?: NodeStyle;
  link?: LinkStyle;
  /** Trazado del nexo hacia el padre; "auto" o null = trazado natural. */
  route?: EnramadaRoute | null;
}

/**
 * Portapapeles interno de subárboles entre mapas (pestañas): snapshot
 * serializable del subárbol copiado. Los ids del snapshot son sólo referencias
 * internas: al pegar se reasignan ids frescos (nunca chocan con el destino).
 */
export interface SubtreeClipboard {
  /** Nodos del subárbol (raíz de la copia primero, sin padre). */
  nodes: EnramadaNode[];
  /** Título de la pestaña/mapa de origen (informativo). */
  sourceTabTitle?: string;
  /** Título del nodo copiado (raíz del subárbol). */
  rootTitle: string;
}



/** Resultado de importar un JSON de análisis IA (mismos errores que el núcleo). */
export type ApplyAnalysisJsonResult =
  | { ok: true; analysis: EnramadaAnalysis }
  | { ok: false; error: "invalid_json" | "empty" | "invalid_shape" };

/** Resultado de crear un mapa nuevo desde un esquema pegado. */
export type CreateMapFromPastedOutlineResult =
  | { ok: true; nodes: number; title: string }
  | { ok: false; error: ImportFileErrorCode | "blocked"; count?: number; limit?: number };

export interface AppState {
  lang: Lang;
  /** Cambia el idioma activo; por defecto lo recuerda como elección explícita (`persist: false` solo lo aplica en memoria). */
  setLang(lang: Lang, opts?: { sync?: boolean; persist?: boolean }): void;
  // --- MDI
  tabs: Tab[];
  activeTabId: string;
  /** Vista dividida (F5): pestaña de cada panel [izquierdo, derecho|null] y panel activo. */
  paneTabs: [string | null, string | null];
  activePane: 0 | 1;
  /** Pila de pestañas cerradas (instantáneas, tope CLOSED_TAB_LIMIT) para reabrirlas. */
  closedTabs: ClosedTabSnapshot[];
  /** «Mapa de mapas»: historial de navegación entre mapas de esta ventana (Atrás/Adelante). */
  navHistory: NavEntry[];
  /** Índice actual dentro de `navHistory` (-1 = historial vacío). */
  navIndex: number;
  // --- piel Studio (global)
  chromeTheme: StudioThemeId;
  /** Densidad de la interfaz: "essential" (por defecto) o "full". Persiste en `enramada.chrome.level.v1`. */
  chromeLevel: ChromeLevel;
  /** Modo activo del panel lateral (Esquema o Texto). Persiste en `enramada.outline.mode.v1`. */
  outlineMode: OutlineMode;
  prefs: Prefs;
  // --- vida del mapa (Savia; global por app, persiste en localStorage)
  life: EnramadaLifeSettings;
  // --- rendimiento (global por app, persiste en localStorage)
  /** Perfil de rendimiento: "auto" (equilibrado), "high" (60 fps siempre) o "saver" (ahorro). */
  perfProfile: PerfProfile;
  /** Indicador discreto FPS/RAM en la barra de estado (opcional, apagado por defecto). */
  perfHud: boolean;
  /** Replay «Cómo creció»: frames del historial de la pestaña (null = cerrado). */
  replayFrames: EnramadaDoc[] | null;
  /** Modo Repaso abierto (overlay; sólo UI: nunca modifica el documento). */
  reviewOpen: boolean;
  // --- transitorios globales
  stageW: number;
  stageH: number;
  recents: RecentMap[];
  contextMenu: ContextMenuState | null;
  notice: NoticeState | null;
  /** Pestaña con cambios esperando Guardar / Descartar / Cancelar. */
  pendingCloseTabId: string | null;
  /** Contador que pide enfocar el buscador (Ctrl/Cmd+F). */
  focusSearchTick: number;
  /** Diálogo modal activo (nuevo/plantillas, temas, pegar lista, confirmar enlace). */
  dialog: DialogState | null;
  /** Petición transitoria Inspector → cinta (abrir pestaña y enfocar control); null = ninguna. */
  ribbonFocus: RibbonFocus | null;
  /** Petición transitoria Inspector → panel acoplado (abrir panel y enfocar control); null = ninguna. */
  panelFocus: PanelFocus | null;
  /**
   * Preview temporal de formato (hover/focus en galerías, Ficha o menú
   * contextual): sustituye SÓLO la pintura del mapa (estilo/nexo/trazado/tema/
   * fondo) sin tocar el documento, el historial ni «sucio». null = sin preview.
   */
  preview: FormatPreview | null;

  // --- avisos
  notify: (text: string, kind?: "info" | "error") => void;
  clearNotice: () => void;
  /** Fija (o limpia con null) el preview temporal de formato; no es un changeset. */
  setFormatPreview: (p: FormatPreview | null) => void;
  clearFormatPreview: () => void;

  // --- archivo y pestañas
  newTab: () => void;
  /** F2: nuevo mapa desde plantilla (`null` = mapa vacío real con raíz editable). */
  newTabFromTemplate: (templateId: string | null) => void;
  /**
   * Fase 3: nuevo mapa desde una receta de diseño («Estilos de escena»).
   * Construye la plantilla base de su nicho en el idioma activo, le aplica la
   * receta (`applyDesignPresetToDoc`) y abre pestaña en layout Automático.
   */
  newTabFromPreset: (presetId: string) => void;
  openDialog: (dialog: DialogState) => void;
  closeDialog: () => void;

  // --- F2: layouts, marcas y tareas (pestaña activa)
  recolocar: (layout: EnramadaLayout, all?: boolean, rootId?: string | null) => void;
  setLayoutChoice: (layout: EnramadaLayout) => void;
  setNodeIcon: (id: string, icon: EnramadaIcon | null) => void;
  /** Icono ilustrado de la biblioteca (`/iconos`): id `coleccion/slug` o null para quitarlo. */
  setNodeIconArt: (id: string, iconArt: string | null) => void;
  /** Color propio del nodo (null lo quita). Un color válido cancela `colorOptOut`. */
  setNodeColor: (id: string, color: string | null) => void;
  /** Color del tema para el nodo: sale de la cascada (`colorOptOut`) y corta la herencia a su subárbol. */
  setNodeColorTheme: (id: string) => void;
  /** Devuelve el nodo a la cascada: quita color propio y `colorOptOut` (vuelve a heredar de su rama). */
  setNodeColorInherit: (id: string) => void;
  /** Color por rama en cascada (opt-in por mapa; UN changeset con Deshacer). */
  setColorCascade: (enabled: boolean) => void;
  /** «Mostrar solo palabras clave»: se guarda en el mapa (ausente = apagado; UN changeset). */
  setShowOnlyKeywords: (enabled: boolean) => void;
  /** Palabra clave propia del nodo (≤ 40; null o vacío la quita; UN changeset). */
  setNodeKeyword: (id: string, keyword: string | null) => void;
  /**
   * «Aplicar estilo clásico»: pinta las ramas principales, activa el color por
   * rama y el modo solo palabras clave, y (si se pasa `layout`) recoloca y fija
   * la disposición de la pestaña activa. Todo el documento va en UN changeset
   * (Deshacer real); el layout de la UI se actualiza tras el commit.
   */
  applyClassicStyle: (layout?: EnramadaLayout) => void;
  setNodeHref: (id: string, href: string | null) => void;
  /** «Mapa de mapas»: fija (o quita, con null) la ruta relativa `mapFile` del nodo. */
  setNodeMapFile: (id: string, mapFile: string | null) => void;
  /** «Mapa de mapas»: etiqueta visible del enlace `mapLabel` (null/"" la quita). */
  setNodeMapLabel: (id: string, mapLabel: string | null) => void;
  /**
   * «Mapa de mapas»: abre el `.enramada` enlazado por el nodo (relativo a la
   * carpeta del archivo de la pestaña `tabId`); si ya está abierto enfoca su
   * pestaña. Guarda las migas de pan en la pestaña destino y apila la
   * navegación (Atrás/Adelante). Con `opts.newWindow` lo abre en ventana nueva
   * de Tauri en vez de en una pestaña.
   */
  openLinkedMap: (tabId: string, nodeId: string, opts?: { newWindow?: boolean }) => Promise<boolean>;
  /** «Mapa de mapas»: registra una entrada en el historial de navegación (Atrás/Adelante). */
  recordNav: (entry: { path?: string | null; tabId?: string | null; title?: string | null }) => void;
  /** Enfoca una pestaña abierta y la registra en el historial de navegación (clic en miga). */
  openNavTab: (tabId: string) => boolean;
  /** Atrás: enfoca (o reabre por ruta en Tauri) el mapa anterior del historial. */
  navigateBack: () => Promise<boolean>;
  /** Adelante: enfoca (o reabre por ruta en Tauri) el mapa siguiente del historial. */
  navigateForward: () => Promise<boolean>;
  /** Adjuntos: fija la lista completa del nodo (normalizada, tope 6). */
  setNodeAttachments: (id: string, attachments: EnramadaAttachment[]) => void;
  /** Adjuntos: añade uno al nodo; `false` si no cupo (tope 6), era inválido o el nodo no existe. */
  addNodeAttachment: (id: string, att: Omit<EnramadaAttachment, "id"> & { id?: string }) => boolean;
  /** Adjuntos: quita el adjunto `attachmentId` del nodo. */
  removeNodeAttachment: (id: string, attachmentId: string) => void;
  setNodeImage: (id: string, image: string | null) => void;
  setNodeTask: (id: string, patch: Partial<EnramadaTask> | null, coalesceKey?: string) => void;
  /** Esquema comercial: fija (o quita, con null) el rol del nodo en UN changeset (Deshacer real). */
  setNodeRole: (id: string, role: EnramadaNodeRole | null) => void;
  /** Esquema comercial: fija (o quita, con null) los datos `commerce` del nodo (saneados) en UN changeset. */
  setNodeCommerce: (id: string, commerce: EnramadaCommerce | null, coalesceKey?: string) => void;
  /** SmartArt: fija/actualiza (o quita con null) el nodo SmartArt en UN changeset (Deshacer real). */
  setNodeSmartArt: (id: string, smartArt: SmartArt | null, coalesceKey?: string) => void;
  /** Tablero analítico: fija/actualiza (o quita con null) el tablero del nodo en UN changeset (Deshacer real). */
  setNodeTablero: (id: string, tablero: Tablero | null, coalesceKey?: string) => void;
  

  
  setNodeContent: (id: string, blocks: NodeContentBlock[] | null, coalesceKey?: string) => void;
  /** Efecto especial de revelado del nodo (huevo alien, calabaza, regalo…); null lo quita. */
  setNodeEffect: (id: string, effect: EnramadaEffectId | null) => void;
  /** Duración de la apertura del efecto del nodo en ms (500..4000; null = 1800 por defecto) en UN changeset (Deshacer real). */
  setNodeEffectMs: (id: string, ms: number | null, coalesceKey?: string) => void;
  /** Auto efectos: asigna efectos de revelado a muchos nodos (alcance/estilo) en UN changeset (Deshacer real); devuelve cuántos cambiaron. */
  applyAutoEffects: (opts: AutoEffectsOptions) => number;
  /** Auto efectos: quita `effect` y `effectMs` de los nodos del alcance en UN changeset (Deshacer real); devuelve cuántos se limpiaron. */
  clearEffectsInScope: (opts: Pick<AutoEffectsOptions, "scope" | "maxLevel" | "includeRoot">) => number;
  /** Mundo temático: aplica tema/paleta + fondo + bichos del mundo en UN changeset; null vuelve al clásico. */
  setWorld: (world: EnramadaWorldId | null) => void;
  /** SmartArt: cambia centro y tamaño (w/h) del bloque en UN changeset. */
  resizeSmartArt: (id: string, x: number, y: number, w: number, h: number) => void;
  /** Inserta/actualiza SmartArt desde la galería: con createUnder crea SIEMPRE un hijo nuevo del padre indicado con ejemplo sembrado en UN changeset; con targetId cambia plantilla; si hay selección múltiple crea bloque con esos ítems; si hay un nodo lo convierte usando sus hijos/ejemplo; sin selección crea hijo de la raíz con ejemplo. */
  applySmartArtTemplate: (layout: SmartArtLayout, opts?: { targetId?: string | null; createUnder?: string | null }) => string | null;
  /** Tablero: cambia centro y tamaño (w/h) del bloque en UN changeset. */
  resizeTablero: (id: string, x: number, y: number, w: number, h: number) => void;
  /** Inserta/actualiza Tablero desde la galería de recetas: con createUnder crea SIEMPRE un hijo nuevo del padre indicado con receta de ejemplo en UN changeset; con targetId cambia receta; con selección múltiple crea bloque con esos nodos como filas/columnas; con un nodo lo convierte usando sus hijos/ejemplo; sin selección crea hijo de la raíz. */
  applyTableroTemplate: (tipo: TableroTipo, opts?: { targetId?: string | null; createUnder?: string | null }) => string | null;
  /** Preview temporal (hover) de un énfasis sobre un conjunto de nodos; no es changeset. */
  emphasisPreview: { ids: string[]; emphasis: EnramadaEmphasis } | null;
  setEmphasisPreview: (ids: string[], emphasis: EnramadaEmphasis | null) => void;
  /** Aplica/quita énfasis a la selección (o a su rama con branch=true); devuelve nº nodos. */
  applyEmphasis: (emphasis: EnramadaEmphasis | null, branch?: boolean) => number;
  /** Agrupa visualmente la selección (sólo lo seleccionado) con un contorno. */
  groupSelected: () => boolean;
  /** Crea un contorno ajustado alrededor de la selección; con `includeDescendants` envuelve también todos sus hijos/nietos. */
  groupContour: (includeDescendants?: boolean) => boolean;
  /** Quita el nodo/la selección actual de su grupo (disuelve el grupo si queda vacío). */
  ungroupSelected: () => boolean;
  /** Actualiza metadatos visuales de un grupo (etiqueta, color, forma, línea, acabado, efecto). */
  updateGroup: (groupId: string, patch: Partial<Omit<EnramadaGroup, "id">>) => void;
  /** Pliega/despliega un grupo (oculta o muestra sus nodos). */
  toggleGroupCollapsed: (groupId: string) => void;
  /** Añade la selección actual (múltiple o nodo) a un grupo existente. */
  addSelectionToGroup: (groupId: string) => boolean;
  /** Disuelve el grupo completo (quita metadatos y membresía). */
  dissolveGroup: (groupId: string) => void;
  /** «Reestructurar»: recoloca todo con la plantilla activa, da más aire y encuadra. */
  reorganizarEscena: (layout?: EnramadaLayout) => void;
  togglePinned: (id: string) => void;
  setTaskFilter: (filter: EnramadaTaskFilter) => void;
  /** Pegar lista → hijos del nodo indicado (o seleccionado/raíz) en UN changeset. */
  pasteList: (text: string, parentId?: string | null) => number;
  
  createMapFromPastedOutline: (text: string) => CreateMapFromPastedOutlineResult;
  /** Portapapeles interno de subárboles entre mapas (null = nada copiado). */
  subtreeClipboard: SubtreeClipboard | null;
  /** Copia el subárbol del nodo (cualquiera no raíz; por defecto el seleccionado) al portapapeles interno. */
  copySubtree: (id?: string | null) => boolean;
  /** Pega el portapapeles en la pestaña activa como HIJO del destino (o HERMANO si `asSibling`); devuelve los nodos pegados (0 si no). */
  pasteSubtree: (targetId?: string | null, asSibling?: boolean) => number;
  openDoc: (
    doc: EnramadaDoc,
    path: string | null,
    name: string | null,
    opts?: OpenDocOptions,
  ) => "opened" | "focused" | "blocked";
  hydrateSession: (entries: RestoreEntry[], activePath: string | null) => void;
  /** Web local-first: restaura pestañas con su documento y estado (sin rutas de disco). */
  hydrateWebWorkspace: (entries: WebRestoreEntry[], activeTabId: string | null) => void;
  markSaved: (tabId: string | null, path: string | null, name: string) => void;

  requestCloseTab: (tabId: string) => void;
  closeTab: (tabId: string, decision?: CloseDecision) => boolean;
  resolveClose: (tabId: string, decision: CloseDecision) => boolean;
  /** Reabre la última pestaña cerrada como pestaña nueva; sin pila no hace nada. */
  reopenClosedTab: () => void;
  setActiveTab: (tabId: string) => void;
  moveTab: (from: number, to: number) => void;
  nextTab: () => void;
  prevTab: () => void;
  selectTabByIndex: (index: number) => void;

  // --- vista dividida (F5 Multimapa): paneles
  focusPane: (index: number) => void;
  openBeside: (tabId?: string) => void;
  moveToOtherPane: (tabId?: string) => void;
  closeSplit: () => void;
  toggleSplit: () => void;
  setRecents: (list: RecentMap[]) => void;

  // --- piel Studio
  setChromeTheme: (theme: StudioThemeId) => void;

  // --- vida del mapa (Savia: vivacidad y clima)
  setLifeVivacity: (vivacity: LifeVivacity) => void;
  /** Rendimiento: cambia el perfil (persiste en `enramada.perf.profile`). */
  setPerfProfile: (profile: PerfProfile) => void;
  /** Rendimiento: muestra/oculta el indicador FPS/RAM (persiste en `enramada.perf.hud`). */
  togglePerfHud: () => void;
  setLifeWeather: (weather: LifeWeatherSetting) => void;
  setLifeWind: (wind: number) => void;
  /** Adopta la Savia guardada en un documento abierto (si trae `life`). */
  adoptDocLife: (doc: EnramadaDoc) => void;
  // --- colocación (Libre/Ordenado) y replay «Cómo creció»
  setPlacementMode: (mode: PlacementMode) => void;
  startReplay: () => void;
  closeReplay: () => void;
  /** Abre el overlay de Repaso (progreso local por mapa; no toca el doc). */
  openReview: () => void;
  closeReview: () => void;

  // --- historial (pestaña activa)
  undo: () => void;
  redo: () => void;

  // --- selección y edición (pestaña activa)
  select: (id: string | null) => void;
  /** Selección múltiple: fija ids (saneados) y foco opcional (ver setTabMultiSelection). */
  setMultiSelection: (ids: string[], focusId?: string | null) => void;
  /** Selecciona la arista entrante de un nodo hijo (`edgeId`) o la limpia (`null`).
   *  Excluyente con la selección de nodos: al seleccionar arista se limpia
   *  `selectionId`, la selección múltiple y `editingId`. Sólo UI (sin changeset). */
  selectEdge: (edgeId: string | null) => void;
  /** Ctrl/Cmd/Shift+clic sobre un nexo: con `additive` lo añade o quita de la
   *  selección múltiple de nexos; sin él selecciona sólo ese nexo. Excluyente
   *  con nodos y limpia relación/modo relacionar. Sólo UI (sin changeset). */
  selectEdgeMulti: (edgeId: string, additive: boolean) => void;
  /** Quita los extras de la selección múltiple; conserva el foco. */
  clearMultiSelection: () => void;
  /** Shift/Ctrl+clic: con `additive` suma/quita el nodo de la selección; sin él selecciona sólo ese nodo. */
  selectNodeMulti: (id: string, additive: boolean) => void;
  /** Modo «Relacionar»: id del nodo origen mientras se elige el destino en el
   *  lienzo (sólo UI, efímero). Se cancela al seleccionar nodo/arista, cambiar
   *  de pestaña, borrar el origen, cancelar o al elegir destino. */
  relatingFrom: string | null;
  /** Relación cruzada seleccionada en el lienzo (sólo UI, efímero). Excluyente
   *  con la selección de nodo/arista; se limpia si la relación desaparece. */
  selectedRelId: string | null;
  /** Objeto flotante del mapa seleccionado (TextArt; sólo UI, efímero).
   *  Excluyente con la selección de nodo/arista/relación. */
  selectedMapElId: string | null;
  /** Selecciona un objeto flotante por id (o lo limpia con `null`). Sólo UI. */
  selectMapElement: (id: string | null) => void;
  /** Inserta un TextArt flotante en el mapa activo (1 changeset) y lo selecciona. */
  addMapTextArt: (options?: MapTextArtInsert) => string | null;
  /** Mueve/redimensiona/edita un TextArt flotante del mapa activo (1 changeset). */
  updateMapTextArt: (id: string, patch: MapTextArtPatch, coalesceKey?: string) => void;
  /** Elimina un TextArt flotante del mapa activo (1 changeset). */
  removeMapTextArt: (id: string) => void;
  /** Reordena por capas un TextArt flotante del mapa (1 changeset). */
  moveMapTextArtLayer: (id: string, dir: MapElementLayerDir) => void;
  /** Entra en modo «Relacionar» desde `nodeId` (sólo UI; limpia `selectedRelId`). */
  startRelating: (nodeId: string) => void;
  /** Sale del modo «Relacionar» (sólo UI). */
  cancelRelating: () => void;
  /** Selecciona una relación por id (o la limpia con `null`): excluyente con
   *  la selección de nodo/arista/edición y sale del modo relacionar. Sólo UI. */
  selectRelationship: (id: string | null) => void;
  /** Desplaza en grupo TODOS los ids por (dx, dy) en UN changeset (Deshacer real). */
  moveNodesBy: (ids: string[], dx: number, dy: number) => void;
  revealNode: (id: string, opts?: { center?: boolean; keepCamera?: boolean }) => void;
  /**
   * Navegación secuencial de ítems en orden de lectura (orden de la numeración
   * /Esquema): anterior, siguiente, primero o último, con ciclo continuo y sin
   * entrar a renombrar. Si el destino queda fuera del escenario (con margen) la
   * cámara se desplaza suavemente hasta mostrarlo (vuelo de Auto-zoom si está
   * activo); si ya está visible no mueve la cámara. Devuelve `true` cuando el
   * mapa tiene ítems navegables (el atajo aplica).
   */
  navigateItem: (action: ItemNavAction, opts?: { tabId?: string | null }) => boolean;
  beginRename: (id: string, opts?: { keepCamera?: boolean }) => void;
  endRename: () => void;
  renameNode: (id: string, title: string) => void;
  editNode: (id: string, patch: EditNodePatch, coalesceKey?: string) => void;
  /** Igual que `editNode` pero sobre VARIOS nodos en UN solo changeset (multiselección). */
  editNodes: (ids: string[], patch: EditNodePatch) => void;
  /** Acto del item: fija (o quita, con null) `node.act` saneado en UN changeset. */
  setNodeAct: (id: string, act: EnramadaNodeAct | null) => void;
  /** Sensación cinematográfica del item: fija (o quita, con null) `node.sensation` saneada en UN changeset. */
  setNodeSensation: (id: string, sensation: EnramadaSensationChoice | null) => void;

  /** Desglose rápido del item: fija (o quita, con null/vacío) `node.breakdown` saneado en UN changeset. */
  setNodeBreakdown: (id: string, items: EnramadaBreakdownItem[] | null) => void;
  /** Edita el texto de un ítem del desglose rápido in-place (conserva su icono):
   *  UN changeset (Deshacer) y reflujo Ordenado al confirmar; Libre no mueve. */
  setNodeBreakdownItem: (id: string, index: number, text: string) => void;
  /**
   * Contexto visual del item: fija (o quita, con null/vacío) `node.context`
   * saneado (hasta 6 imágenes data URL/https) en UN changeset (Deshacer real).
   * `coalesceKey` (opcional) agrupa tecleo seguido de caption/alt (p. ej.
   * `"caption:0"` → `node-context:<id>:caption:0`); sin clave, cada cambio es
   * su propio paso de Deshacer.
   */
  setNodeContext: (id: string, items: EnramadaContextItem[] | null, coalesceKey?: string) => void;

  /** Ajustes del nodo (título, nota, nota del ponente, estilo, nexo, trazado, acto, sensación, voz y desglose) en UN solo changeset. */
  applyNodeSettings: (id: string, patch: { title?: string; note?: string; picture?: EnramadaPicture | null; details?: EnramadaNode; relationships?: EnramadaMap["relationships"]; presenterNote?: string; style?: NodeStyle; link?: LinkStyle; route?: EnramadaRoute | null; act?: EnramadaNodeAct | null; sensation?: EnramadaSensationChoice | null; sensationStrength?: "soft" | "strong" | null; breakdown?: EnramadaBreakdownItem[] | null }) => void;
  /** Marca/icono ligero a varios nodos en UN changeset (null la quita). */
  setNodesIcon: (ids: string[], icon: EnramadaIcon | null) => void;
  /** Tarea ligera a varios nodos en UN changeset (null la quita en todos). */
  setNodesTask: (ids: string[], patch: Partial<EnramadaTask> | null) => void;
  /** Duplica varios nodos (no raíz) en UN changeset y selecciona la última copia. */
  duplicateNodes: (ids: string[]) => void;
  /** Sube/baja varios nodos entre sus hermanos en UN changeset (delta -1/+1). */
  moveSiblings: (ids: string[], delta: number) => void;
  /** Pide a la cinta abrir una pestaña y enfocar un control (puente Ficha → cinta). */
  focusRibbonTab: (tab: RibbonTabId, testId?: string | null) => void;
  /**
   * «Sorpréndeme»: en UN solo changeset (Deshacer real), avisa con un eco
   * discreto y recuerda la elección en localStorage (`enramada.surprise.recent`).
   *  - «both» (botón/atajo): sortea una receta de diseño con `pickSurprisePreset`
   *    evitando las recientes y la escena actual, aplica SÓLO su aspecto al mapa
   *    activo (`applyPresetLookToDoc`: tema, fondo vivo, estilos, colores,
   *    nexos ausentes, numeración, movimiento, bichos, efecto/énfasis de raíz,
   *    intro/actos si procede) sin recolocar ni tocar textos/tareas/contenido,
   *    asigna iconos ilustrados (`assignSurpriseIcons`) SÓLO a nodos sin icono
   *    (respeta `icon`/`iconArt` existentes), cambia la semilla y guarda el id
   *    de la receta en recientes; todo en el MISMO changeset (un solo Deshacer).
   *  - «theme» / «backdrop» (dados): cambian sólo tema o sólo fondo con
   *    `pickSurprise` (contraste y recientes), conservando semilla, estilos e
   *    iconos (no asignan iconArt).
   * Devuelve null si no hay cambio.
   */
  surprise: (kind: SurpriseKind) => SurprisePick | null;
  /**
   * Auto-formato para mapas generados (esquema pegado / texto de IA): aplica
   * un «Sorpréndeme» completo con fondo vivo obligatorio, iconos en nodos sin
   * icono, semilla nueva y disposición radial en UN changeset; guarda la
   * escena en recientes y recentra la vista. `coalesceKey` permite fundirlo
   * con el changeset del pegado (un solo Deshacer).
   */
  autoFormatGeneratedMap: (coalesceKey?: string) => boolean;
  applyStyleToBranch: (id: string) => void;
  setNodeWidth: (id: string, width: number | null) => void;
  /** Ancho (px, 88..720) de la CAJA del nodo (`boxWidth`; vale también para la
   *  raíz). `null` = automático. Un changeset (Deshacer real); el arrastre de
   *  las asas coalesce con `node-box-width:<id>`. */
  setNodeBoxWidth: (id: string, width: number | null) => void;
  



  setNodeBoxHeight: (id: string, height: number | null) => void;
  setNodeKnots: (id: string, knots: number | null) => void;
  /** Trazado de la línea del nexo hacia el padre; null o "auto" = natural. */
  setNodeRoute: (id: string, route: EnramadaRoute | null) => void;
  /** Tipo de enlace individual del nodo hacia su padre (null = heredar). */
  setNodeLink: (id: string, link: LinkStyle | null) => void;
  /** Texto semántico del nexo hacia el padre (rótulo padre→hijo; ≤ 60; null o "" lo quita). La raíz lo ignora. */
  setNodeLinkText: (id: string, text: string | null) => void;
  /** Acabado del texto del nexo ("none" | "auto" | estilo; null = normal). La raíz lo ignora. */
  setNodeLinkTextArt: (id: string, art: EnramadaLinkTextArt | null) => void;
  /** Trazado del rótulo del nexo ("badge" | "organico"; null = badge). La raíz lo ignora. */
  setNodeLinkTextMode: (id: string, mode: EnramadaLinkTextMode | null) => void;
  /** Posición manual del rótulo del nexo sobre la arista (0..1 por longitud de
   *  arco; null o inválido = automático, borra `linkTextT`). Un changeset
   *  (Deshacer real); la raíz lo ignora. */
  setNodeLinkTextT: (id: string, t: number | null) => void;
  /** Tamaño explícito del texto del nexo en px (8..48); `null` = Auto (borra override). Un changeset. */
  setNodeLinkTextSize: (id: string, size: number | null) => void;
  /** TextArt gráfico del Hub en el nexo (`null` lo quita conservando `linkText`).
   *  Sincroniza `linkText` y fija `linkTextLayout` por defecto ("plate") en UN changeset. */
  setNodeLinkTextGraphic: (id: string, graphic: EnramadaTextArt | null) => void;
  /** Modo de adaptación del rótulo del nexo ("curve" | "plate"; null = defecto). Un changeset. */
  setNodeLinkTextLayout: (id: string, layout: EnramadaLinkTextLayout | null) => void;
  /** Relación cruzada entre dos nodos (`from` → `to`) en UN changeset (Deshacer
   *  real). Devuelve el id de la relación creada, o `null` si fue ignorada
   *  (inválida, duplicada o tope alcanzado). */
  addRelationship: (from: string, to: string, opts?: EnramadaRelationshipOptions) => string | null;
  /** Cambia los campos de una relación (por id); null limpia. `coalesceKey`
   *  (opcional) agrupa cambios seguidos (arrastre de tiradores) en UN Deshacer. */
  updateRelationship: (id: string, patch: EnramadaRelationshipPatch, coalesceKey?: string) => void;
  /** Quita una relación cruzada por id (un changeset). */
  removeRelationship: (id: string) => void;
  /* ---- Análisis IA del mapa (capa a nivel documento + panel acoplado) ---- */
  /** Abre/cierra el panel acoplado «Análisis» del tab activo (sólo UI). */
  setAnalysisOpen: (open: boolean) => void;
  /** Enciende/apaga la capa de análisis en el mapa (pins/puentes/pesos; sólo UI). */
  setAnalysisLayerOn: (on: boolean) => void;
  /** Fija la lente activa de la ruleta de Perspectivas (`ai:…`/`metrics:…`) o null. */
  setAnalysisPerspective: (id: string | null) => void;
  /** Reemplaza (o limpia con null) `doc.analysis` en UN changeset (Deshacer real). */
  setEnramadaAnalysis: (analysis: EnramadaAnalysis | null) => void;
  /**
   * Mezcla y persiste los metadatos de portada del informe técnico
   * (`analysis.report`) en UN changeset: `author` ≤ 80, `date` ≤ 24, `note` ≤
   * 240; las cadenas vacías quitan el campo y un `report` vacío se elimina.
   * No crea análisis donde no hay (no-op sin `doc.analysis`). Conserva el
   * resto del análisis.
   */
  setAnalysisReportMeta: (patch: Partial<EnramadaAnalysisReportMeta>) => void;
  /**
   * Importa el JSON devuelto por la IA: resuelve referencias por título exacto
   * a ids, lo parsea/limpia contra los nodos actuales y lo aplica al documento
   * en UN changeset. Errores estables (`invalid_json` | `empty` | `invalid_shape`).
   */
  applyAnalysisJson: (text: string) => ApplyAnalysisJsonResult;
  /** Acepta un puente propuesto: crea la relación real (si no existía el par) y lo quita del análisis. */
  acceptAnalysisBridge: (id: string) => void;
  /** Descarta un puente propuesto (sólo lo quita del análisis). */
  dismissAnalysisBridge: (id: string) => void;
  /** Acepta un peso propuesto: lo fija en `node.weight` y lo quita del análisis. */
  acceptAnalysisWeight: (id: string) => void;
  /** Descarta un peso propuesto (sólo lo quita del análisis). */
  dismissAnalysisWeight: (id: string) => void;
  /** Edita el texto de un pin (vacío = no-op). */
  updateAnalysisPin: (id: string, text: string) => void;
  /** Descarta un pin (sólo lo quita del análisis). */
  dismissAnalysisPin: (id: string) => void;
  /** Convierte un pin en nota del nodo (texto plano, respeta el tope) y lo quita del análisis. */
  pinAnalysisToNote: (id: string) => void;
  /** Aplica el MISMO acabado de texto de nexo en cascada HACIA ABAJO: a los
   *  nexos de hijos y descendencia del nodo (nunca al nexo padre→nodo ni a sus
   *  textos; raíz / sin foco = todo el modelo). `null` limpia el acabado propio. */
  setLinkTextArtCascade: (sourceId: string | null | undefined, art: EnramadaLinkTextArt | null) => void;
  /** Aplica el MISMO tamaño de texto (o `null` = Auto) en cascada HACIA ABAJO:
   *  `subtree(X) - X`, nunca al nexo padre→nodo ni a `X` (raíz/sin foco = todos). Un changeset. */
  setLinkTextSizeCascade: (sourceId: string | null | undefined, size: number | null) => void;
  /** Aplica el MISMO TextArt gráfico (y modo Curva/Placa) en cascada HACIA ABAJO
   *  (`subtree(X) - X`: nunca el nexo entrante ni la raíz; raíz/sin foco = todo).
   *  Conserva los textos que ya tienen los descendientes. Un changeset. */
  setLinkTextGraphicCascade: (sourceId: string | null | undefined, graphic: EnramadaTextArt, layout?: EnramadaLinkTextLayout | null) => void;
  /** Aplica el tipo de enlace en cascada HACIA ABAJO: a los nexos de los hijos
   *  y descendencia del nodo (nunca al nexo padre→nodo; raíz = todo el modelo). */
  setLinksCascade: (id: string | null | undefined, link: LinkStyle) => void;
  /** Aplica el tipo de nexo según la selección activa en UN changeset: si hay
   *  nexos seleccionados, SÓLO esos nexos; si hay nodos seleccionados, unión de
   *  sus descendientes (nunca el entrante de cada uno); raíz/sin selección =
   *  todo el modelo. */
  applyLinkSelection: (link: LinkStyle) => void;
  /** Aplica un trazado en cascada HACIA ABAJO: nexos de hijos/descendencia
   *  (nunca el padre→nodo; raíz / sin foco = todo el modelo). */
  setRouteCascade: (id: string | null | undefined, route: EnramadaRoute) => void;
  /** Tecleo gradual de texto en Presentar (nivel documento; viaja a export/demos). */
  setDocTyping: (on: boolean) => void;
  
  setDocLook: (look: EnramadaLookId) => void;
  /** Interruptor «Papel» de acuarela/boceto/tinta (por mapa; true = lienzo crema). */
  setDocLookPaper: (paper: boolean) => void;
  
  setDocPresentCamera: (pref: PresentCameraPref | null) => void;
  /** Trazado de Presentar/exportaciones por mapa ("free" | "structured"); null lo quita
   *  (vuelve a seguir el modo de colocación del editor). */
  setDocPresentTrazado: (mode: PresentTraceMode | null) => void;

  setDocTitle: (title: string) => void;
  /**
   * Ficha del proyecto: aplica un parche a `doc.project` (con `meta.title`
   * sincronizado con el nombre formal) en UN changeset (Deshacer real).
   * `coalesceKey` agrupa tecleo seguido por campo (p. ej. `"name"`).
   */
  setProjectMeta: (patch: EnramadaProjectMetaPatch, coalesceKey?: string) => void;
  addChild: (parentId?: string) => void;
  /** Añade una o varias imágenes como nodos hijos (un solo changeset). */
  addPictureChildren: (parentId: string | null | undefined, pictures: ReadonlyArray<EnramadaPicture>) => number;
  /** Catálogo fotográfico: intercambia dos fotos del catálogo (un changeset) y recalcula posiciones. */
  reorderCatalogPhoto: (dragId: string, targetId: string) => boolean;
  addSibling: (id?: string) => void;
  deleteNode: (id: string) => void;
  duplicateNode: (id: string) => void;
  promoteNode: (id: string) => void;
  toggleCollapsed: (id: string) => void;
  setCollapsed: (id: string, collapsed: boolean) => void;
  /** Suelta un arrastre: mueve o reparenta (un solo changeset). `place` en Ordenado: "before"|"after" reordena el nodo (o bloque `ids`) como hermano del destino; "child" (defecto) lo reparenta como último hijo. */
  dropNode: (id: string, x: number, y: number, targetId: string | null, place?: "child" | "before" | "after", ids?: string[]) => void;
  /** Sube/baja un nodo entre sus hermanos (delta -1/+1) en el orden del documento. */
  moveSibling: (id: string, delta: number) => void;
  /**
   * Modo texto del Esquema: aplica `applyOutlineText` al mapa FRESCO en UN
   * changeset coalescido (`outlineText`) para teclear/indentar seguido; en
   * Ordenado recompone con el esquema activo (`autoArrangeFor`) y en Libre
   * conserva las posiciones. Mantiene la selección si el nodo sigue existiendo
   * (si no, la raíz); `editingId: null`; sin avisos ni cámara. No-op si el
   * texto no cambia el mapa.
   */
  setOutlineText: (text: string) => void;
  navigateSelection: (dir: EnramadaNavDir) => void;
  setTheme: (theme: ThemeId) => void;
  setNumbering: (on: boolean) => void;
  /** Aplica una config de numeración en UN changeset (`numbering: true` +
   *  `numberingConfig`); `null` la quita (borra ambos campos). */
  setNumberingConfig: (config: EnramadaNumberingConfig | null) => void;
  /** Formulario de numeración abierto (lo monta `NumberingDialogHost`). */
  numberingDialogOpen: boolean;
  openNumberingDialog: () => void;
  closeNumberingDialog: () => void;
  /** Activa la numeración (con la última config usada o la por defecto) o la quita de un clic. */
  toggleNumbering: () => void;
  /** Guion del Espectáculo de la pestaña activa (null = quitarlo); en UN changeset. */
  setShowScript: (script: ShowScript | null) => void;
  /** Auto-zoom: al seleccionar (clic, multiselección o grupo) la cámara vuela al elemento/conjunto; al deseleccionar vuelve a la vista general. Persiste en `enramada.autozoom.v1`. */
  autoZoom: boolean;
  setAutoZoom: (on: boolean) => void;
  /** Separación entre nodos (escala 0.5..2; 1 = holgura por defecto) para Recolocar y el autoordenado. Persiste en `enramada.spacing.v1`. */
  nodeSpacing: number;
  /** Ajusta la separación; en modo Ordenado recompone el mapa al instante en UN changeset (Deshacer real). */
  setNodeSpacing: (value: number) => void;
  /** Semilla viva: deriva constante entre variantes (visual; no toca el documento). Persiste en `enramada.seedviva.v1`. */
  seedViva: boolean;
  setSeedViva: (on: boolean) => void;
  /** Panel de herramientas acoplado (`null` = barra mínima sin panel). El último usado se recuerda al abrir. */
  toolPanel: ToolPanelId | null;
  setToolPanel: (panel: ToolPanelId | null) => void;
  /** Abre el panel indicado y enfoca/ilumina el control `testId` cuando el dock ya está montado. */
  focusToolPanel: (panel: ToolPanelId, testId?: string | null) => void;
  /** Cambia entre interfaz Esencial y Completa (persistente). */
  setChromeLevel: (level: ChromeLevel) => void;
  /** Modo Actos en el lienzo (bandas + rótulos editables del Espectáculo). */
  actMode: boolean;
  setActMode: (on: boolean) => void;
  /** Cada cuántos segundos arranca una deriva de Semilla viva (2..60; por defecto 5). */
  seedVivaSec: number;
  setSeedVivaSec: (sec: number) => void;
  /** Sonido sintetizado de los efectos de revelado (editor); apagado por defecto. Persiste en `enramada.effectsound.v1`. */
  effectSound: boolean;
  setEffectSound: (on: boolean) => void;
  setBackdrop: (kind: string) => void;
  /** Bichos que caminan por los nexos: "off" | "sober" | "vivo" (un changeset). */
  setCritters: (kind: EnramadaCritters) => void;
  /** Efectos ambientales esporádicos on/off (un changeset). */
  setAmbient: (on: boolean) => void;
  /** Reglas de juego al completar tareas: fusiona el parche (un changeset, Deshacer). */
  setRules: (patch: EnramadaRules) => void;
  /** Animación de nodos: "none" | "pop" | "pulse" | "float" (un changeset, Deshacer). */
  setMotion: (motion: EnramadaMotion) => void;
  /** Duraciones propias del recorrido (Timeline ligera): escribe `doc.timeline` saneado en UN changeset. */
  setTimelineOverrides: (overrides: Record<string, number>) => void;
  /** Fija (o quita con null) la duración de un nodo del recorrido: `doc.timeline` en UN changeset. */
  setNodeDuration: (nodeId: string, ms: number | null) => void;
  setSeedVariant: () => void;
  setSeed: (seed: number) => void;
  /**
   * Intro de bienvenida (nivel documento): fija/actualiza (o quita con null)
   * `doc.intro` en UN changeset (Deshacer real). `coalesceKey` agrupa tecleo
   * seguido por campo (p. ej. `"title"` → `intro:title`).
   */
  setIntro: (intro: EnramadaIntro | null, coalesceKey?: string) => void;
  /** Sobre vivo (`doc.card`): felicitación/postal antes del mapa publicado/demo. */
  setCard: (card: EnramadaCard | null, coalesceKey?: string) => void;
  ensureNodeOnScreen: (x: number, y: number) => void;
  requestSearchFocus: () => void;

  // --- vista (pestaña activa) + medida del escenario
  setStageSize: (w: number, h: number) => void;
  zoomAt: (factor: number, cx?: number, cy?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  fitView: (opts?: ViewerFitOptions) => AutoZoomView | null;
  setPan: (x: number, y: number) => void;
  setView: (zoom: number, panX: number, panY: number) => void;

  // --- cromo
  toggleOutline: () => void;
  setOutlineOpen: (open: boolean) => void;
  setOutlineMode: (mode: OutlineMode) => void;
  /** Abre el panel lateral en modo Texto (si ya estaba abierto en Texto, lo cierra). */
  toggleOutlineText: () => void;
  toggleInspector: () => void;
  setInspectorOpen: (open: boolean) => void;
  /**
   * Ficha de Proyecto en el panel lateral: `setProjectFicha(false)` vuelve a la
   * Ficha normal (nodo/Hub/escena); `toggleProjectFicha` es el botón «Proyecto»
   * (abre la Ficha en modo proyecto o sale de él si ya estaba).
   */
  setProjectFicha: (on: boolean) => void;
  toggleProjectFicha: () => void;
  openContextMenu: (x: number, y: number, nodeId: string) => void;
  closeContextMenu: () => void;


}

/** Coalescencia de tecleo: ediciones seguidas de la misma clave = 1 paso de deshacer. */
let coalesce: { key: string; tabId: string; at: number } | null = null;

export function clampZoom(z: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 1000) / 1000));
}

function loadPrefs(): Prefs {
  /* Ficha bajo demanda: por defecto arranca CERRADA (se abre con el botón Ficha
   * de la cinta, F1 o la paleta); si el usuario la dejó abierta, se recuerda en
   * localStorage (`enramada.prefs.v1`). En pantalla estrecha nunca arranca abierta. */
  let fallback: Prefs = { outlineOpen: true, inspectorOpen: false };
  if (typeof window !== "undefined") {
    const w = window.innerWidth || 1280;
    // En pantalla estrecha ambos paneles son hojas: nunca arrancan abiertos
    // (aunque en escritorio se dejasen abiertos), para no tapar el lienzo.
    if (w < 900) return { outlineOpen: false, inspectorOpen: false };
    // Web/PWA: lienzo primero — el Esquema arranca cerrado (se recuerda si el
    // usuario lo abre). Tauri conserva el valor de siempre.
    if (isWebApp()) fallback = { outlineOpen: false, inspectorOpen: false };
    try {
      const raw = window.localStorage.getItem(prefsKey());
      if (raw) {
        const p = JSON.parse(raw) as { outlineOpen?: unknown; inspectorOpen?: unknown };
        if (typeof p.outlineOpen === "boolean" && typeof p.inspectorOpen === "boolean") {
          return { outlineOpen: p.outlineOpen, inspectorOpen: p.inspectorOpen };
        }
      }
    } catch {
      // Preferencias ilegibles: se usa el valor por defecto.
    }
  }
  return fallback;
}

function savePrefs(p: Prefs): void {
  try {
    window.localStorage.setItem(prefsKey(), JSON.stringify(p));
  } catch {
    // Sin almacenamiento local: no es crítico.
  }
}

function loadLife(): EnramadaLifeSettings {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(LIFE_KEY);
      if (raw) return cleanLifeSettings(JSON.parse(raw));
    }
  } catch {
    // Ajustes ilegibles: se usan los valores por defecto (Viva + auto).
  }
  return { ...DEFAULT_LIFE };
}

function saveLife(life: EnramadaLifeSettings): void {
  try {
    window.localStorage.setItem(LIFE_KEY, JSON.stringify(life));
  } catch {
    // Sin almacenamiento local: no es crítico.
  }
}

function loadPerfProfile(): PerfProfile {
  try {
    if (typeof window !== "undefined") {
      return cleanPerfProfile(window.localStorage.getItem(PERF_PROFILE_KEY));
    }
  } catch {
    // Almacenamiento ilegible: perfil por defecto.
  }
  return DEFAULT_PERF_PROFILE;
}

function savePerfProfile(profile: PerfProfile): void {
  try {
    window.localStorage.setItem(PERF_PROFILE_KEY, cleanPerfProfile(profile));
  } catch {
    // Sin almacenamiento local: no es crítico.
  }
}

function loadPerfHud(): boolean {
  try {
    if (typeof window === "undefined") return false;
    const raw = window.localStorage.getItem(PERF_HUD_KEY);
    return raw === "1" || raw === "true";
  } catch {
    return false;
  }
}

function savePerfHud(on: boolean): void {
  try {
    window.localStorage.setItem(PERF_HUD_KEY, on ? "1" : "0");
  } catch {
    // Sin almacenamiento local: no es crítico.
  }
}

/** ¿Dos mapas de duraciones (nodeId → ms) tienen las mismas entradas? */
function sameDurationMap(a: Record<string, number>, b: Record<string, number>): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}

type SurpriseStorage = Pick<Storage, "getItem" | "setItem">;

function surpriseStorage(): SurpriseStorage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    if (typeof localStorage !== "undefined" && localStorage) return localStorage;
    return null;
  } catch {
    return null;
  }
}

/** Lee las últimas combinaciones de «Sorpréndeme» (localStorage tolerante). */
export function readSurpriseRecent(storage: SurpriseStorage | null = surpriseStorage()): string[] {
  try {
    const raw = storage?.getItem(SURPRISE_RECENT_KEY);
    if (!raw) return [];
    return cleanSurpriseRecent(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** Guarda las últimas combinaciones de «Sorpréndeme» (tope 5, sin duplicados). */
export function writeSurpriseRecent(
  list: string[],
  storage: SurpriseStorage | null = surpriseStorage(),
): void {
  try {
    storage?.setItem(SURPRISE_RECENT_KEY, JSON.stringify(cleanSurpriseRecent(list)));
  } catch {
    // sin almacenamiento disponible: la lista vive sólo en memoria
  }
}

const initialPrefs = loadPrefs();
const initialLife = loadLife();
const AUTO_ZOOM_KEY = "enramada.autozoom.v2";

function loadAutoZoom(): boolean {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(AUTO_ZOOM_KEY);
      if (raw === "1" || raw === "true") return true;
      if (raw === "0" || raw === "false") return false;
    }
  } catch {
    // sin almacenamiento: apagado por defecto
  }
  return false;
}

function saveAutoZoom(on: boolean): void {
  try {
    window.localStorage.setItem(AUTO_ZOOM_KEY, on ? "1" : "0");
  } catch {
    // sin almacenamiento local: no es crítico
  }
}

const NODE_SPACING_KEY = "enramada.spacing.v1";

function loadNodeSpacing(): number {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(NODE_SPACING_KEY);
      if (raw !== null && raw.trim() !== "") return cleanEnramadaSpacing(Number(raw));
    }
  } catch {
    // sin almacenamiento: se usa el valor por defecto
  }
  return ENRAMADA_SPACING_DEFAULT;
}

function saveNodeSpacing(v: number): void {
  try {
    window.localStorage.setItem(NODE_SPACING_KEY, String(v));
  } catch {
    // sin almacenamiento local: no es crítico
  }
}

const SEED_VIVA_KEY = "enramada.seedviva.v1";

function loadSeedViva(): boolean {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(SEED_VIVA_KEY);
      if (raw === "1" || raw === "true") return true;
      if (raw === "0" || raw === "false") return false;
    }
  } catch {
    // sin almacenamiento: encendida por defecto
  }
  return true;
}

function saveSeedViva(on: boolean): void {
  try {
    window.localStorage.setItem(SEED_VIVA_KEY, on ? "1" : "0");
  } catch {
    // sin almacenamiento local: no es crítico
  }
}

const SEED_VIVA_SEC_KEY = "enramada.seedviva.interval.v1";
export const SEED_VIVA_SEC_DEFAULT = 5;
export const SEED_VIVA_SEC_MIN = 2;
export const SEED_VIVA_SEC_MAX = 60;

function cleanSeedVivaSec(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n)) return SEED_VIVA_SEC_DEFAULT;
  return Math.max(SEED_VIVA_SEC_MIN, Math.min(SEED_VIVA_SEC_MAX, Math.round(n)));
}

function loadSeedVivaSec(): number {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(SEED_VIVA_SEC_KEY);
      if (raw !== null) return cleanSeedVivaSec(raw);
    }
  } catch {
    // sin almacenamiento: 5 s por defecto
  }
  return SEED_VIVA_SEC_DEFAULT;
}

function saveSeedVivaSec(sec: number): void {
  try {
    window.localStorage.setItem(SEED_VIVA_SEC_KEY, String(sec));
  } catch {
    // sin almacenamiento local: no es crítico
  }
}

const EFFECT_SOUND_KEY = "enramada.effectsound.v1";

/** Sonido de efectos: apagado salvo "1"/"true" guardado. */
function initialEffectSound(): boolean {
  try {
    if (typeof window !== "undefined") {
      const raw = window.localStorage.getItem(EFFECT_SOUND_KEY);
      if (raw === "1" || raw === "true") return true;
    }
  } catch {
    // sin almacenamiento: apagado por defecto
  }
  return false;
}

function saveEffectSound(on: boolean): void {
  try {
    window.localStorage.setItem(EFFECT_SOUND_KEY, on ? "1" : "0");
  } catch {
    // sin almacenamiento local: no es crítico
  }
}


/* Idioma activo: URL `?lang=` > elección explícita > inglés por defecto. */
function loadLang(): Lang {
  const fromUrl = readLangFromUrl();
  if (fromUrl) {
    saveLang(fromUrl);
    return fromUrl;
  }
  if (hasExplicitLangChoice()) {
    const chosen = readStoredLang();
    if (chosen) return chosen;
  }
  return DEFAULT_LOCALE;
}

function saveLang(lang: Lang): void {
  saveLangPreference(lang);
  applyDocumentLang(lang);
}
/** Texto breve de interfaz según el idioma activo (ES/EN/PT/FR/DE). */
function langText(lang: Lang, es: string, en: string, pt: string, fr: string, de: string): string { return cxT(lang, es, en, pt, fr, de); }

/* Densidad del chrome: Esencial por defecto; Completo se recuerda en web/escritorio. */
const NUMBERING_LAST_KEY = "enramada.numbering.last.v1";
function loadNumberingLast(): EnramadaNumberingConfig | null {
  try {
    const raw = localStorage.getItem(NUMBERING_LAST_KEY);
    if (!raw) return null;
    return cleanEnramadaNumberingConfig(JSON.parse(raw)) ?? null;
  } catch {
    return null;
  }
}
function saveNumberingLast(cfg: EnramadaNumberingConfig): void {
  try {
    localStorage.setItem(NUMBERING_LAST_KEY, JSON.stringify(cfg));
  } catch {
    /* sin almacenamiento: se recuerda sólo en la sesión */
  }
}
const CHROME_LEVEL_KEY = "enramada.chrome.level.v1";
function loadChromeLevel(): ChromeLevel {
  try {
    return localStorage.getItem(CHROME_LEVEL_KEY) === "full" ? "full" : "essential";
  } catch {
    return "essential";
  }
}
function saveChromeLevel(level: ChromeLevel): void {
  try {
    localStorage.setItem(CHROME_LEVEL_KEY, level);
  } catch {
    // sin almacenamiento: queda en memoria
  }
}

/* Modo del panel lateral (Esquema árbol / escritura en texto). */
const OUTLINE_MODE_KEY = "enramada.outline.mode.v1";
function loadOutlineMode(): OutlineMode {
  try {
    return localStorage.getItem(OUTLINE_MODE_KEY) === "text" ? "text" : "tree";
  } catch {
    return "tree";
  }
}
function saveOutlineMode(mode: OutlineMode): void {
  try {
    localStorage.setItem(OUTLINE_MODE_KEY, mode);
  } catch {
    // sin almacenamiento: queda en memoria
  }
}

/* Último panel de herramientas abierto: se recuerda para reabrirlo al volver. */
const TOOL_PANEL_KEY = "enramada.toolpanel.v1";
function loadToolPanel(): ToolPanelId | null {
  try {
    const raw = localStorage.getItem(TOOL_PANEL_KEY);
    return raw && (TOOL_PANEL_IDS as readonly string[]).includes(raw) ? (raw as ToolPanelId) : null;
  } catch {
    return null;
  }
}
function saveToolPanel(panel: ToolPanelId | null): void {
  try {
    if (panel) localStorage.setItem(TOOL_PANEL_KEY, panel);
    else localStorage.removeItem(TOOL_PANEL_KEY);
  } catch {
    // sin almacenamiento: queda en memoria
  }
}

const initialPerfProfile = loadPerfProfile();
const initialAutoZoom = loadAutoZoom();
const initialNodeSpacing = loadNodeSpacing();
const initialSeedViva = loadSeedViva();
const initialSeedVivaSec = loadSeedVivaSec();
const initialEffectSoundOn = initialEffectSound();
const initialPerfHud = loadPerfHud();
const initialDoc = demoDoc();
const initialTabs: TabsState = initialState(initialDoc, initialPrefs);

export const useApp = create<AppState>()((set, get) => {
  const tabsState = (): TabsState => ({ tabs: get().tabs, activeTabId: get().activeTabId });

  /**
   * Modo Estructurado (MindManager, por defecto): recompone TODO el mapa con la
   * disposición activa (all:true: suelta fijados manuales y crea espacio al
   * nodo nuevo/reparentado sin solapes). Modo Libre: devuelve tal cual.
   */
  const structuredLayoutOf = (tab?: Tab | null, layout?: unknown): EnramadaLayout =>
    isEnramadaLayout(layout) ? layout : tab && isEnramadaLayout(tab.ui.layout) ? tab.ui.layout : ENRAMADA_DEFAULT_LAYOUT;

  const arrangeStructuredDoc = (doc: EnramadaDoc, lay: EnramadaLayout, all = true): EnramadaDoc => {
    const map = docToMap(doc);
    const out = coreRecolocar(map, lay, { all, spacing: get().nodeSpacing });
    return out === map ? doc : withDocMap(doc, out);
  };

  /** Saneo al abrir: si un mapa guardado trae cajas encimadas (p. ej. un
   *  borrador de IA creado con un núcleo anterior), lo recoloca en Automática
   *  una sola vez; los mapas sin solapes conservan su composición intacta. */
  const autoHealDoc = (doc: EnramadaDoc): EnramadaDoc => {
    if (false) return doc;
    try {
      const map = docToMap(doc);
      const healed = recolocarIfOverlapped(map, "auto");
      return healed === map ? doc : withDocMap(doc, healed);
    } catch {
      return doc;
    }
  };

  const autoArrangeFor = (tab: Tab, map: EnramadaMap): EnramadaMap => {
    if (placementModeOf(tab.ui.mode) !== "structured") return map;
    const lay: EnramadaLayout = structuredLayoutOf(tab);
    return coreRecolocar(map, lay, { all: true, spacing: get().nodeSpacing });
  };

  const clearPanelBoxOverrides = (map: EnramadaMap, id: string): EnramadaMap => {
    const n = nodeById(map, id);
    if (!n || (n.boxWidth == null && n.boxHeight == null)) return map;
    return {
      ...map,
      nodes: map.nodes.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it };
        delete next.boxWidth;
        delete next.boxHeight;
        return next;
      }),
    };
  };

  /** En Libre/Estructurado el panel (tablero o SmartArt) no se recoloca
   *  globalmente: si su caja crece encima de otros nodos, se desplaza al
   *  hueco libre más cercano. */
  const clearPanelNodeOverlaps = (map: EnramadaMap, id: string): EnramadaMap => {
    const root = rootOf(map);
    const target = nodeById(map, id);
    if (!root || !target || (!target.tablero && !target.smartArt)) return map;
    const vis = visibleNodes(map);
    if (!vis.some((n) => n.id === id)) return map;
    /* El hueco se mide por TERRITORIOS (caja real + aire proporcional de
       ambos): el panel grande reserva más respiro que un nodo chico. */
    const tt = enramadaNodeTerritory(target, target === root, 1);
    const others = vis
      .filter((n) => n.id !== id)
      .map((n) => ({ cx: n.x, cy: n.y, t: enramadaNodeTerritory(n, n === root, 1) }));
    const overlapsAt = (cx: number, cy: number): boolean => {
      const x = cx - tt.territoryW / 2;
      const y = cy - tt.territoryH / 2;
      return others.some(({ cx: ox, cy: oy, t }) => {
        const bx = ox - t.territoryW / 2;
        const by = oy - t.territoryH / 2;
        return x < bx + t.territoryW && x + tt.territoryW > bx && y < by + t.territoryH && y + tt.territoryH > by;
      });
    };
    if (!overlapsAt(target.x, target.y)) return map;
    const dirs: Array<[number, number]> = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
      [2, 1], [1, 2], [-2, 1], [-1, 2],
      [2, -1], [1, -2], [-2, -1], [-1, -2],
    ];
    const stepX = Math.max(40, Math.round(tt.w * 0.25));
    const stepY = Math.max(40, Math.round(tt.h * 0.25));
    for (let ring = 1; ring <= 40; ring++) {
      for (const [dx, dy] of dirs) {
        const cx = Math.round((target.x + dx * stepX * ring) * 10) / 10;
        const cy = Math.round((target.y + dy * stepY * ring) * 10) / 10;
        if (!overlapsAt(cx, cy)) {
          return { ...map, nodes: map.nodes.map((n) => (n.id === id ? { ...n, x: cx, y: cy } : n)) };
        }
      }
    }
    return map;
  };

  const fitPanelBox = (tab: Tab, map: EnramadaMap, id: string): EnramadaMap => {
    const cleaned = clearPanelBoxOverrides(map, id);
    if (placementModeOf(tab.ui.mode) === "structured") return autoArrangeFor(tab, cleaned);
    return clearPanelNodeOverlaps(cleaned, id);
  };

  /** Guarda en el documento la disposición y colocación elegidas (viajan con el
   *  proyecto y se restauran al abrir; no altera mapa ni historial). */
  const syncDocLayoutPrefs = (
    tabId: string,
    layout?: EnramadaLayout | null,
    placementMode?: PlacementMode | null,
  ): void => {
    const st = tabsState();
    const tab = findTab(st, tabId);
    if (!tab) return;
    let next = tab.doc;
    const lay = isEnramadaLayout(layout) ? layout : undefined;
    if (lay && next.layout !== lay) next = { ...next, layout: lay };
    const mode = cleanPlacementMode(placementMode);
    if (mode && next.placementMode !== mode) next = { ...next, placementMode: mode };
    if (next === tab.doc) return;
    commitTabs(setTabDoc(st, tabId, next, { pushHistory: false, dirty: true, touch: false }));
  };

  
  /** Al activar otra escena, encuadra su mapa en el siguiente render (evita
   *  heredar zoom/pan de la escena anterior y ver el lienzo vacío). */
  const fitSceneIn = (state: TabsState, tabId: string | null | undefined): TabsState => {
    if (!tabId) return state;
    const t = state.tabs.find((x) => x.id === tabId);
    if (!t || t.viewport.fitPending) return state;
    return setTabViewport(state, tabId, { fitPending: true });
  };

  const commitTabs = (next: TabsState, extra?: Partial<AppState>): void => {
    const cur = get();
    let panes: [string | null, string | null] =
      extra && extra.paneTabs !== undefined ? extra.paneTabs : [cur.paneTabs[0], cur.paneTabs[1]];
    const ap = cur.activePane;
    if (panes[ap] !== next.activeTabId) {
      panes = ap === 0 ? [next.activeTabId, panes[1]] : [panes[0], next.activeTabId];
    }
    const alive = new Set(next.tabs.map((t) => t.id));
    if (panes[0] && !alive.has(panes[0])) {
      panes = ap === 0 ? [next.activeTabId ?? null, panes[1]] : [null, panes[1]];
    }
    if (panes[1] && !alive.has(panes[1])) {
      panes = ap === 1 ? [panes[0], next.activeTabId ?? null] : [panes[0], null];
    }
    if (panes[1] === null && panes[0] === null && next.tabs.some((t) => t.id === next.activeTabId)) {
      panes = ap === 0 ? [next.activeTabId, null] : [null, next.activeTabId];
    }
    /* Estado efímero de relaciones (sólo UI): se sanea en el único embudo de
     * cambios de pestañas/documento. Al cambiar de pestaña se cancela el modo
     * relacionar y se limpia la relación seleccionada; si el nodo origen o la
     * relación desaparecen (borrar, Deshacer/Rehacer, cambiar de mapa…) también
     * se limpian; y una relación seleccionada es excluyente con nodo/arista. */
    let relatingFrom = cur.relatingFrom;
    let selectedRelId = cur.selectedRelId;
    let selectedMapElId = cur.selectedMapElId;
    if (next.activeTabId !== cur.activeTabId) {
      relatingFrom = null;
      selectedRelId = null;
      selectedMapElId = null;
    }
    const actTab = next.tabs.find((t) => t.id === next.activeTabId);
    const actMap = actTab && !false ? docToMap(actTab.doc) : null;
    if (relatingFrom !== null && (!actMap || !nodeById(actMap, relatingFrom))) relatingFrom = null;
    const nodeSel =
      !!actTab &&
      (actTab.selectionId !== null ||
        (actTab.ui.multiSelection?.length ?? 0) > 0 ||
        !!actTab.ui.edgeSelectionId ||
        (actTab.ui.multiEdgeSelection?.length ?? 0) > 0 ||
        actTab.ui.editingId != null);
    if (selectedRelId !== null) {
      const rels = actMap?.relationships ?? [];
      if (!rels.some((r) => r && r.id === selectedRelId) || nodeSel) selectedRelId = null;
    }
    if (selectedMapElId !== null) {
      const mapEls = actMap?.mapElements ?? [];
      if (!actMap || !mapEls.some((el) => el && el.id === selectedMapElId) || nodeSel || selectedRelId !== null) {
        selectedMapElId = null;
      }
    }
    set({ tabs: next.tabs, activeTabId: next.activeTabId, relatingFrom, selectedRelId, selectedMapElId, ...extra, paneTabs: panes });
  };

  /** Aplica un documento nuevo a la pestaña activa empujando el actual al historial. */
  const commit = (
    next: EnramadaDoc,
    opts: {
      coalesceKey?: string;
      selectedId?: string | null;
      editingId?: string | null;
      /** Activa una escena distinta: encuadra su mapa en el próximo render. */
      fitScene?: boolean;
    } = {},
  ): void => {
    const st = tabsState();
    const tab = activeTabOf(st);
    if (!tab) return;
    /* Proyecto con escenas: el espejo superior se refleja en la escena activa. */
    next = syncDocScenes(next);
    const now = Date.now();
    const key = opts.coalesceKey;
    const merging =
      !!key &&
      coalesce !== null &&
      coalesce.key === key &&
      coalesce.tabId === tab.id &&
      now - coalesce.at < 1500 &&
      tab.future.length === 0;
    coalesce = key ? { key, tabId: tab.id, at: now } : null;
    /* Con una RELACIÓN u OBJETO FLOTANTE seleccionado no hay nodo seleccionado:
     * si no se indica `selectedId`, se conserva `selectionId: null` para que el
     * changeset (p. ej. editar/arrastrar el objeto o el mini-form de relación)
     * no re-seleccione la raíz ni rompa la exclusividad nodo ↔ relación/objeto. */
    const keepRelSel = opts.selectedId === undefined && get().selectedRelId !== null;
    const keepMapElSel = opts.selectedId === undefined && get().selectedMapElId !== null;
    const keepEdgeSel = opts.selectedId === undefined && edgeSelectionIds(tab).length > 0;
    const explicitNullSel = opts.selectedId === null;
    const keepEmptySel = keepRelSel || keepMapElSel || keepEdgeSel || explicitNullSel;
    let nextState = setTabDoc(st, tab.id, next, {
      coalesce: merging,
      selectionId: opts.selectedId !== undefined ? opts.selectedId : keepEmptySel ? null : undefined,
      editingId: opts.editingId !== undefined ? opts.editingId : undefined,
    });
    /* `updateTab` normaliza `selectionId` al cambiar el doc (null → raíz): con
     * una relación, objeto flotante, nexos o sin selección explícita se restaura
     * `selectionId: null` para no perder esa selección ni re-seleccionar un nodo. */
    if (keepEmptySel) {
      const tSel = nextState.tabs.find((t) => t.id === tab.id);
      const keepNull = explicitNullSel || keepRelSel || keepMapElSel || (!!tSel && edgeSelectionIds(tSel).length > 0);
      if (tSel && keepNull && tSel.selectionId !== null) {
        nextState = {
          ...nextState,
          tabs: nextState.tabs.map((t) => (t.id === tab.id ? { ...t, selectionId: null } : t)),
        };
      }
    }
    commitTabs(opts.fitScene ? fitSceneIn(nextState, tab.id) : nextState);
  };

  /**
   * Aplica una operación pura del núcleo sobre el mapa FRESCO de la pestaña
   * activa; si cambia algo, lo envuelve en el documento y hace UN changeset.
   */
  const commitOp = (
    op: (fresh: EnramadaMap) => EnramadaMap | null | undefined,
    opts: { coalesceKey?: string; selectedId?: string | null; editingId?: string | null } = {},
  ): EnramadaMap | null => {
    const st = tabsState();
    const tab = activeTabOf(st);
    if (!tab) return null;
    /* Un Hub activo no tiene mapa editable: las ops de mapa no aplican. */
    if (false) return null;
    const fresh = docToMap(tab.doc);
    const nextMap = op(fresh);
    if (!nextMap || nextMap === fresh) return null;
    const nextDoc = withDocMap(tab.doc, nextMap);
    if (nextDoc === tab.doc) return null;
    commit(nextDoc, opts);
    return nextMap;
  };

  /**
   * Mapa con `analysis` reemplazado (o quitado si `undefined`). Devuelve el
   * mismo mapa si no cambia nada (comparación normalizada del núcleo).
   */
  const replaceAnalysis = (
    map: EnramadaMap,
    analysis: EnramadaAnalysis | undefined,
  ): EnramadaMap => {
    const cur = map.analysis;
    if (!analysis && !cur) return map;
    if (analysis && cur && sameEnramadaAnalysis(analysis, cur)) return map;
    const out: EnramadaMap = { ...map };
    if (analysis) out.analysis = analysis;
    else delete out.analysis;
    return out;
  };

  /**
   * Crea un CONTORNO visual alrededor de la selección actual en UN changeset
   * (Deshacer real): envuelve sólo lo seleccionado; con `includeDescendants`
   * añade también todos los hijos/nietos de lo seleccionado. La raíz nunca es
   * miembro del grupo (si es lo único seleccionado se envuelve su rama).
   */
  const createGroupContour = (includeDescendants: boolean): boolean => {
    const st = tabsState();
    const tab = activeTabOf(st);
    if (!tab) return false;
    const map = docToMap(tab.doc);
    const root = rootOf(map);
    const rootId = root?.id ?? null;
    const sel = selectedNodeIds(tab).filter((id) => !!nodeById(map, id));
    if (sel.length === 0) return false;
    const anchorNode = nodeById(map, sel[0]) ?? nodeById(map, sel.find((id) => id !== rootId) ?? "");
    const targetSet = new Set<string>();
    for (const id of sel) {
      if (id === rootId) {
        /* La raíz no pertenece al grupo: envolver su rama completa. */
        for (const sid of subtreeIds(map, id)) if (sid !== rootId) targetSet.add(sid);
        continue;
      }
      targetSet.add(id);
      if (includeDescendants) {
        for (const sid of subtreeIds(map, id)) targetSet.add(sid);
      }
    }
    const targets = [...targetSet].filter((id) => !!nodeById(map, id));
    if (targets.length === 0) return false;
    const fallback = langText(get().lang, "Contorno", "Contour", "Contorno", "Contour", "Kontur");
    const label = (anchorNode?.title || fallback).replace(/\s+/g, " ").trim().slice(0, 60) || fallback;
    const gid = `g-${Date.now().toString(36)}-${Math.floor(Math.random() * 46656).toString(36)}`;
    const group: EnramadaGroup = {
      id: gid,
      label,
      shape: "contour",
      line: "solid",
      finish: "vivo",
    };
    if (anchorNode?.color) group.color = anchorNode.color;
    commitOp((fresh) => {
      const withCluster = coreSetNodeCluster(fresh, targets, gid);
      return coreSetGroupMeta(withCluster, group);
    });
    /* Si lo seleccionado no quedó dentro (p. ej. sólo la raíz), enfoca el
     * primer miembro para que la Ficha muestre el editor del grupo. */
    if (!targets.some((id) => sel.includes(id))) {
      const now = tabsState();
      const focus = targets.find((id) => id !== rootId) ?? targets[0];
      if (focus) commitTabs(setTabSelection(now, now.activeTabId, focus));
    }
    return true;
  };

  const patchViewport = (patch: Partial<TabViewport>): void => {
    const st = tabsState();
    commitTabs(setTabViewport(st, st.activeTabId, patch));
  };

  /* ---- Auto-zoom: vuelo de cámara (cancelable por cualquier gesto manual) ---- */
  let autoZoomToken = 0;
  let lastAutoZoomKey = "";
  let lastAutoZoomAt = 0;
  const cancelAutoZoomAnim = (): void => {
    autoZoomToken += 1;
  };
  const animateViewportTo = (tabId: string, target: AutoZoomView): void => {
    const startTab = activeTabOf(tabsState());
    if (!startTab || startTab.id !== tabId) return;
    const from: AutoZoomView = { ...startTab.viewport };
    const token = ++autoZoomToken;
    const apply = (vp: AutoZoomView, final: boolean): void => {
      const stNow = tabsState();
      if (!stNow.tabs.some((x) => x.id === tabId)) return;
      commitTabs(
        setTabViewport(stNow, tabId, {
          zoom: clampZoom(vp.zoom),
          panX: vp.panX,
          panY: vp.panY,
          fitPending: false,
        }),
      );
      if (final) autoZoomToken = Math.max(autoZoomToken, token);
    };
    let reduced = false;
    try {
      reduced = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      reduced = false;
    }
    if (reduced || typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
      apply(target, true);
      return;
    }
    const dur = 560;
    const t0 = performance.now();
    const step = (): void => {
      if (token !== autoZoomToken) return;
      const stNow = tabsState();
      if (!stNow.tabs.some((x) => x.id === tabId)) return;
      const u = Math.min(1, Math.max(0, (performance.now() - t0) / dur));
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const vp: AutoZoomView = {
        zoom: from.zoom + (target.zoom - from.zoom) * e,
        panX: from.panX + (target.panX - from.panX) * e,
        panY: from.panY + (target.panY - from.panY) * e,
      };
      const st2 = tabsState();
      if (!st2.tabs.some((x) => x.id === tabId)) return;
      commitTabs(setTabViewport(st2, tabId, { zoom: clampZoom(vp.zoom), panX: vp.panX, panY: vp.panY, fitPending: false }));
      if (u < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  };
  /** Dispara el vuelo de Auto-zoom a los ids dados (vacío = vista general). */
  const triggerAutoZoom = (tabId: string, ids: string[]): void => {
    if (!get().autoZoom) return;
    const tab = activeTabOf(tabsState());
    if (!tab || tab.id !== tabId) return;
    const st = get();
    if (st.stageW < 80 || st.stageH < 80) return;
    const key = `${tabId}:${ids.length ? [...ids].sort().join(",") : "fit"}`;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (key === lastAutoZoomKey && now - lastAutoZoomAt < 450) return;
    lastAutoZoomKey = key;
    lastAutoZoomAt = now;
    const map = docToMap(tab.doc);
    if (ids.length === 0) {
      const all = autoZoomFitAll(map, st.stageW, st.stageH);
      if (all) animateViewportTo(tabId, all);
      return;
    }
    const box = autoZoomSelectionBox(map, ids);
    const target = autoZoomFitBox(box, st.stageW, st.stageH, ids.length > 1 ? "set" : "node");
    if (target) animateViewportTo(tabId, target);
  };

  /**
   * «Abrir rama» de una tarea completada (regla `openBranchOnDone`): despliega
   * los ancestros plegados del nodo y el propio nodo si estaba plegado, para
   * que se vea lo que desbloquea. Un solo mapa nuevo.
   */
  const openBranchIn = (map: EnramadaMap, id: string): EnramadaMap => {
    let out = expandAncestors(map, id);
    if (nodeById(out, id)?.collapsed === true) out = setNodeCollapsed(out, id, false);
    return out;
  };

  const S = (): Strings => STRINGS[get().lang];

  const notifyLimit = (): void => {
    get().notify(tf(S().msgs.limitNodes, { max: MAX_NODES }), "error");
  };

  /** Tras plegar: si la selección quedaba dentro del subárbol, pasa al nodo plegado. */
  const reselectAfterCollapse = (id: string): void => {
    const st = tabsState();
    const tab = activeTabOf(st);
    if (!tab) return;
    const map = docToMap(tab.doc);
    const node = nodeById(map, id);
    if (node?.collapsed === true && tab.selectionId && tab.selectionId !== id && subtreeIds(map, id).has(tab.selectionId)) {
      commitTabs(setTabSelection(st, tab.id, id));
    }
  };

  /** Historial de navegación entre mapas (Atrás/Adelante) de esta ventana. */
  const navState = (): NavHistory => ({ entries: get().navHistory, index: get().navIndex });

  const pushNav = (entry: { path?: string | null; tabId?: string | null; title?: string | null }): void => {
    const cur = navState();
    const next = pushNavEntry(cur, entry);
    if (next === cur) return;
    set({ navHistory: next.entries, navIndex: next.index });
  };

  /**
   * Salta a la entrada `index` del historial de navegación: si su pestaña sigue
   * abierta (mismo id y ruta, o misma ruta) la enfoca; si no, en Tauri la
   * reabre por ruta (y actualiza el tabId de la entrada). En web, sin pestaña
   * abierta, avisa y no cambia nada.
   */
  const navigateTo = async (index: number): Promise<boolean> => {
    const hist = navState();
    if (!Number.isInteger(index) || index < 0 || index >= hist.entries.length) return false;
    if (index === hist.index) return false;
    const entry = hist.entries[index];
    const st0 = tabsState();
    const focusTab = (target: Tab): boolean => {
      coalesce = null;
      const next = activateTab(st0, target.id);
      const patched = patchNavEntry(hist, index, { tabId: target.id, title: target.title || entry.title });
      const moved = setNavIndex(patched, index);
      set({ navHistory: moved.entries, navIndex: moved.index });
      commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
      return true;
    };
    const byId = entry.tabId ? findTab(st0, entry.tabId) : undefined;
    if (byId && byId.filePath && normalizePath(byId.filePath) === normalizePath(entry.path)) return focusTab(byId);
    const byPath = findTabByPath(st0, entry.path);
    if (byPath) return focusTab(byPath);
    if (!isTauri()) {
      get().notify(S().mapLink.navClosed, "error");
      return false;
    }
    try {
      const text = await readMapAtPath(entry.path);
      const parsed = parseDoc(text);
      if (parsed.life) get().adoptDocLife(parsed);
      const name = baseNameOf(entry.path);
      get().openDoc(parsed, entry.path, name);
      const st1 = get();
      const opened = findTabByPath({ tabs: st1.tabs, activeTabId: st1.activeTabId }, entry.path);
      const histNow = navState();
      const patched = patchNavEntry(histNow, index, {
        ...(opened ? { tabId: opened.id } : {}),
        title: opened?.title || parsed.meta.title || entry.title || name,
      });
      const moved = setNavIndex(patched, index);
      set({ navHistory: moved.entries, navIndex: moved.index });
      void rememberRecentMap(entry.path, parsed.meta.title || name)
        .then((list) => get().setRecents(list))
        .catch(() => {});
      get().notify(tf(S().mapLink.opened, { name }));
      return true;
    } catch (err) {
      const cur = get();
      const raw = err instanceof Error ? err.message : typeof err === "string" ? err : String(err);
      const detail =
        raw === "invalid-json"
          ? STRINGS[cur.lang].msgs.invalidJson
          : raw === "invalid-map"
            ? STRINGS[cur.lang].msgs.invalidMap
            : raw;
      cur.notify(tf(STRINGS[cur.lang].mapLink.openFailed, { err: detail }), "error");
      return false;
    }
  };

  return {
    lang: loadLang(),
    tabs: initialTabs.tabs,
    activeTabId: initialTabs.activeTabId,
    paneTabs: [initialTabs.activeTabId, null],
    activePane: 0,
    closedTabs: [],
    navHistory: [],
    navIndex: -1,
    chromeTheme: loadStudioTheme(),
    chromeLevel: loadChromeLevel(),
    outlineMode: loadOutlineMode(),
    prefs: initialPrefs,
    life: initialLife,
    perfProfile: initialPerfProfile,
    perfHud: initialPerfHud,
    autoZoom: initialAutoZoom,
    nodeSpacing: initialNodeSpacing,
    seedViva: initialSeedViva,
    seedVivaSec: initialSeedVivaSec,
    toolPanel: loadToolPanel(),
    actMode: false,
    effectSound: initialEffectSoundOn,
    replayFrames: null,
    reviewOpen: false,

    stageW: 0,
    stageH: 0,
    emphasisPreview: null,
    recents: [],
    contextMenu: null,
    notice: null,
    pendingCloseTabId: null,
    focusSearchTick: 0,
    dialog: null,
    numberingDialogOpen: false,
    ribbonFocus: null,
    panelFocus: null,
    preview: null,
    relatingFrom: null,
    selectedRelId: null,
    selectedMapElId: null,
    subtreeClipboard: null,

    setLang: (lang, opts) => {
      const next: Lang = normLang(lang);
      const persist = opts?.persist !== false;
      const syncHomePath = (): void => {
        try {
          if (typeof window === "undefined" || !window.history || !window.history.replaceState) return;
          const path = window.location.pathname;
          const isHome = path === "/" || path === "/index.html"
            || /^\/(en|pt|fr|de|ko|zh|ja|it|id|vi)(?:\/(?:index\.html)?)?$/.test(path);
          if (!isHome) return;
          const nextPath = next === "es" ? "/" : `/${next}/`;
          const qs = new URLSearchParams(window.location.search);
          qs.delete("lang");
          const rest = qs.toString();
          const nextUrl = nextPath + (rest ? `?${rest}` : "") + window.location.hash;
          const curUrl = path + window.location.search + window.location.hash;
          if (nextUrl !== curUrl) window.history.replaceState(null, "", nextUrl);
        } catch {
          // sin history o ruta ajena
        }
      };
      if (get().lang === next) {
        if (persist) {
          saveLangPreference(next);
          applyDocumentLang(next);
          syncHomePath();
        }
        return;
      }
      if (persist) {
        saveLangPreference(next);
        syncHomePath();
      }
      applyDocumentLang(next);
      set({ lang: next });
      if (persist && opts?.sync !== false) syncLangToServer(next);
    },

    // ------------------------------------------------------------ avisos
    notify: (text, kind = "info") =>
      set((s) => ({ notice: { id: (s.notice?.id ?? 0) + 1, kind, text } })),
    clearNotice: () => set({ notice: null }),

    // ------------------------------------------------------------ preview de formato (transitorio)
    setFormatPreview: (p) => {
      const clean = cleanFormatPreview(p);
      const cur = get().preview;
      if (clean === null && cur == null) return;
      if (
        clean &&
        cur &&
        clean.kind === cur.kind &&
        clean.value === cur.value &&
        (clean.nodeId ?? "") === (cur.nodeId ?? "")
      ) {
        return;
      }
      set({ preview: clean });
    },
    clearFormatPreview: () => {
      if (get().preview == null) return;
      set({ preview: null });
    },

    setEmphasisPreview: (ids, emphasis) => {
      if (!emphasis || !Array.isArray(ids) || ids.length === 0) {
        if (get().emphasisPreview == null) return;
        set({ emphasisPreview: null });
        return;
      }
      const cur = get().emphasisPreview;
      if (cur && cur.emphasis === emphasis && cur.ids.length === ids.length && cur.ids.every((id, i) => id === ids[i])) return;
      set({ emphasisPreview: { ids: ids.slice(), emphasis } });
    },

    // ------------------------------------------------------------ archivo / pestañas
    newTab: () => {
      coalesce = null;
      const s = get();
      const st = tabsState();
      /* Plan Gratis: 1 mapa total (en modo servicio en línea). */
      if (!canCreateMapWithTabs(ownMapTabCount(st.tabs))) {
        requestPlanLimit("new");
        return;
      }
      const doc = newStarterDoc(s.lang);
      const res = createTab(st, {
        doc,
        outlineOpen: s.prefs.outlineOpen,
        inspectorOpen: s.prefs.inspectorOpen,
        mode: "free",
        layout: ENRAMADA_DEFAULT_LAYOUT,
      });
      commitTabs(res.state, { contextMenu: null, pendingCloseTabId: null, preview: null });
      trackMapGenerated("editor-new");
      /* Proyecto nuevo: sin autofocus (auto-zoom) heredado de la sesión anterior. */
      if (get().autoZoom) get().setAutoZoom(false);
      get().notify(S().msgs.newDoc);
    },

    newTabFromTemplate: (templateId) => {
      coalesce = null;
      const s = get();
      const st = tabsState();
      if (!canCreateMapWithTabs(ownMapTabCount(st.tabs))) {
        requestPlanLimit("new");
        return;
      }
      let doc: EnramadaDoc;
      let title = "";
      let fromTemplate = false;
      if (templateId && isEnramadaTemplateId(templateId)) {
        const def = enramadaTemplateDef(templateId);
        const built = buildEnramadaTemplate(templateId, normLang(s.lang));
        title = cxFlat(def.name, s.lang);
        doc = { ...built, meta: { ...built.meta, title } };
        fromTemplate = true;
      } else {
        doc = newStarterDoc(s.lang);
      }
      const res = createTab(st, {
        doc,
        outlineOpen: s.prefs.outlineOpen,
        inspectorOpen: s.prefs.inspectorOpen,
        mode: "free",
        layout: ENRAMADA_DEFAULT_LAYOUT,
      });
      commitTabs(res.state, { contextMenu: null, pendingCloseTabId: null, dialog: null, preview: null });
      trackMapGenerated(fromTemplate ? "editor-template" : "editor-new");
      /* Proyecto nuevo (plantilla o en blanco): sin autofocus (auto-zoom). */
      if (get().autoZoom) get().setAutoZoom(false);
      get().notify(fromTemplate ? tf(S().templates.created, { name: title }) : S().msgs.newDoc);
    },

    newTabFromPreset: (presetId) => {
      coalesce = null;
      const s = get();
      const st = tabsState();
      if (!canCreateMapWithTabs(ownMapTabCount(st.tabs))) {
        requestPlanLimit("new");
        return;
      }
      const preset = findDesignPreset(presetId);
      if (!preset) return;
      /* Plantilla base según el nicho de la receta:
       * educativo → lesson · marketing → producto · empresa → empresa ·
       * general → project si la receta es «proyecto»; si no, idea. */
      const baseId: EnramadaTemplateId =
        preset.niche === "educativo"
          ? "lesson"
          : preset.niche === "marketing"
            ? "producto"
            : preset.niche === "empresa"
              ? "empresa"
              : preset.id === "proyecto"
                ? "project"
                : "idea";
      const presetName = cxFlatOpt(preset.name, s.lang) || preset.name.es;
      const built = buildEnramadaTemplate(baseId, normLang(s.lang));
      const applied = applyDesignPresetToDoc(built, preset, { layout: ENRAMADA_DEFAULT_LAYOUT });
      const doc: EnramadaDoc = { ...applied, meta: { ...applied.meta, title: presetName } };
      const res = createTab(st, {
        doc,
        outlineOpen: s.prefs.outlineOpen,
        inspectorOpen: s.prefs.inspectorOpen,
        mode: "free",
        layout: ENRAMADA_DEFAULT_LAYOUT,
      });
      commitTabs(res.state, { contextMenu: null, pendingCloseTabId: null, dialog: null, preview: null });
      trackMapGenerated("editor-template");
      /* Proyecto nuevo (receta): sin autofocus (auto-zoom) heredado de la sesión anterior. */
      if (get().autoZoom) get().setAutoZoom(false);
      get().notify(tf(S().templates.presetCreated, { name: presetName }));
    },

    openDialog: (dialog) => {
      coalesce = null;
      set({ dialog, contextMenu: null });
    },

    closeDialog: () => set({ dialog: null }),

    openDoc: (doc, path, name, opts) => {
      coalesce = null;
      const s = get();
      const st = tabsState();
      const cleanPath = path && path.trim() ? path.trim() : null;
      if (cleanPath) {
        const existing = findTabByPath(st, cleanPath);
        if (existing) {
          let next = activateTab(st, existing.id);
          if (!existing.dirty) {
            // Pestaña limpia ya abierta: se refresca con lo que hay en disco,
            // conservando la composición guardada salvo solapes reales.
            const refreshedDoc = placementModeOf(existing.ui.mode) === "structured" ? autoHealDoc(doc) : doc;
            next = updateTab(next, existing.id, {
              doc: refreshedDoc,
              fileName: name ?? existing.fileName,
              dirty: false,
              past: [],
              future: [],
              present: null,
              selectionId: validSelectionId(doc, null),
              viewport: { zoom: 1, panX: 0, panY: 0, fitPending: true },
              ui: { ...existing.ui, editingId: null },
            });
          }
          commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
          return "focused";
        }
      }
      const openMode = cleanPlacementMode(opts?.mode) ?? cleanPlacementMode(doc.placementMode) ?? "structured";
      const openLayout = structuredLayoutOf(null, opts?.layout ?? doc.layout);
      /* Los archivos, demos, borradores y proyectos abren con su composición
         guardada. Sólo los mapas nuevos/importados sin posiciones propias
         piden `arrange: true` para nacer con la disposición activa. */
      const openDocArranged =
        opts?.arrange === true && openMode !== "free" && !false
          ? arrangeStructuredDoc(doc, openLayout)
          : doc;
      /* Ordenado: autoHeal (sólo si hay solapes reales) como siempre.
         Estructurado: al abrir si ya estaba, la disposición activa se aplica
         UNA vez; después mandan las posiciones manuales. */
      const openDocFinal =
        openMode === "structured"
          ? autoHealDoc(openDocArranged)
          : openMode === "hybrid"
            ? false
              ? openDocArranged
              : arrangeStructuredDoc(openDocArranged, openLayout)
            : openDocArranged;
      if (opts?.replace) {
        const tab = makeTab({
          id: "tab-1",
          doc: openDocFinal,
          filePath: cleanPath,
          fileName: name,
          outlineOpen: s.prefs.outlineOpen,
          inspectorOpen: s.prefs.inspectorOpen,
          mode: openMode,
          layout: openLayout,
          title: opts?.title && opts.title.trim() ? opts.title.trim().slice(0, 160) : undefined,
        });
        commitTabs({ tabs: [tab], activeTabId: tab.id }, {
          contextMenu: null,
          pendingCloseTabId: null,
          preview: null,
        });
        return "opened";
      }
      if (!canCreateMapWithTabs(ownMapTabCount(st.tabs))) {
        requestPlanLimit("open");
        return "blocked";
      }
      const res = createTab(st, {
        doc: openDocFinal,
        filePath: cleanPath,
        fileName: name,
        outlineOpen: s.prefs.outlineOpen,
        inspectorOpen: s.prefs.inspectorOpen,
        mode: openMode,
        layout: openLayout,
        title: opts?.title && opts.title.trim() ? opts.title.trim().slice(0, 160) : undefined,
      });
      commitTabs(res.state, { contextMenu: null, pendingCloseTabId: null, preview: null });
      return "opened";
    },

    hydrateSession: (entries, activePath) => {
      coalesce = null;
      const s = get();
      const healedEntries = entries.map((e) => {
        const mode = cleanPlacementMode(e.mode) ?? cleanPlacementMode(e.doc.placementMode);
        const lay = cleanTabLayout(e.layout) ?? cleanTabLayout(e.doc.layout);
        const withPrefs = {
          ...e,
          ...(mode ? { mode } : {}),
          ...(lay ? { layout: lay } : {}),
        };
        if (mode === "structured") return { ...withPrefs, doc: autoHealDoc(e.doc) };
        if (mode === "hybrid") {
          /* Estructurado: al abrir/reabrir si ya estaba, disposición activa una vez. */
          if (false) return withPrefs;
          return { ...withPrefs, doc: arrangeStructuredDoc(e.doc, lay ?? ENRAMADA_DEFAULT_LAYOUT) };
        }
        return withPrefs;
      });
      const next = restoreTabs(healedEntries, activePath, {
        outlineOpen: s.prefs.outlineOpen,
        inspectorOpen: s.prefs.inspectorOpen,
      });
      commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
    },

    hydrateWebWorkspace: (entries, activeTabId) => {
      coalesce = null;
      const s = get();
      const tabs: Tab[] = [];
      for (const e of Array.isArray(entries) ? entries : []) {
        if (!e || !e.doc || tabs.length >= MAX_SESSION_TABS) continue;
        const wanted = typeof e.id === "string" && /^tab-\d+$/.test(e.id) ? e.id : undefined;
        const id = wanted && !tabs.some((t) => t.id === wanted) ? wanted : undefined;
        const healMode = cleanPlacementMode(e.mode) ?? cleanPlacementMode(e.doc.placementMode);
        const mode = healMode ?? "structured";
        const webLayout = cleanTabLayout(e.layout) ?? cleanTabLayout(e.doc.layout);
        const webDoc =
          healMode === "structured"
            ? autoHealDoc(e.doc)
            : healMode === "hybrid"
              ? false
                ? e.doc
                : arrangeStructuredDoc(e.doc, webLayout ?? ENRAMADA_DEFAULT_LAYOUT)
              : e.doc;
        tabs.push(
          makeTab({
            id,
            doc: webDoc,
            fileName: e.fileName ?? null,
            dirty: e.dirty === true,
            viewport: e.viewport,
            selectionId: e.selectionId !== undefined ? e.selectionId : undefined,
            outlineOpen: e.outlineOpen ?? s.prefs.outlineOpen,
            inspectorOpen: e.inspectorOpen ?? s.prefs.inspectorOpen,
            analysisOpen: e.analysisOpen,
            analysisLayerOn: e.analysisLayerOn,
            analysisPerspective: e.analysisPerspective,
            mode,
            layout: webLayout,
            taskFilter: cleanTaskFilter(e.taskFilter),
          }),
        );
      }
      if (tabs.length === 0) return;
      const active = activeTabId && tabs.some((t) => t.id === activeTabId) ? activeTabId : tabs[0].id;
      commitTabs({ tabs, activeTabId: active }, { contextMenu: null, pendingCloseTabId: null, preview: null });
    },

    markSaved: (tabId, path, name) => {
      const st = tabsState();
      const id = tabId ?? st.activeTabId;
      commitTabs(markTabSaved(st, id, path, name));
    },


    requestCloseTab: (tabId) => {
      const tab = findTab(tabsState(), tabId);
      if (!tab) return;
      if (tab.dirty) {
        set({ pendingCloseTabId: tabId, contextMenu: null });
        return;
      }
      get().closeTab(tabId);
    },

    closeTab: (tabId, decision) => {
      const s = get();
      const st = tabsState();
      const closing = findTab(st, tabId);
      if (!closing) return false;
      const res = closeTabPure(st, tabId, decision, {
        fallbackDoc: () => newStarterDoc(s.lang),
        outlineOpen: s.prefs.outlineOpen,
        inspectorOpen: s.prefs.inspectorOpen,
      });
      if (!res.closed) return false;
      coalesce = null;
      // Único punto donde se apila: el cierre real (limpia, Guardar o Descartar).
      // Cancelar no llega aquí y el diálogo Guardar/Descartar llama una sola vez.
      const closedTabs = pushClosedTab(s.closedTabs, snapshotClosedTab(closing));
      commitTabs(res.state, { contextMenu: null, pendingCloseTabId: null, closedTabs, preview: null });
      return true;
    },

    resolveClose: (tabId, decision) => {
      if (decision === "cancel") {
        set({ pendingCloseTabId: null });
        return false;
      }
      // "save": el llamador ya guardó la pestaña; "discard": se descarta.
      const ok = get().closeTab(tabId, decision);
      set({ pendingCloseTabId: null });
      return ok;
    },

    reopenClosedTab: () => {
      const s = get();
      const { snapshot, rest } = popClosedTab(s.closedTabs);
      if (!snapshot) return; // pila vacía: no hace nada
      if (!canCreateMapWithTabs(ownMapTabCount(tabsState().tabs))) {
        requestPlanLimit("new");
        return;
      }
      coalesce = null;
      const res = reopenTabPure(tabsState(), snapshot);
      // La pestaña nueva queda activa (y en el panel activo, vía commitTabs).
      // No se toca `pendingCloseTabId`: un diálogo de cierre abierto sigue vivo.
      commitTabs(res.state, { contextMenu: null, closedTabs: rest });
    },

    setActiveTab: (tabId) => {
      const st = tabsState();
      const next = activateTab(st, tabId);
      if (next === st) return;
      coalesce = null;
      commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
    },

    moveTab: (from, to) => {
      const st = tabsState();
      const next = moveTabPure(st, from, to);
      if (next !== st) commitTabs(next);
    },

    nextTab: () => {
      const st = tabsState();
      const next = nextTabPure(st, 1);
      if (next === st) return;
      coalesce = null;
      commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
    },

    prevTab: () => {
      const st = tabsState();
      const next = nextTabPure(st, -1);
      if (next === st) return;
      coalesce = null;
      commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
    },

    selectTabByIndex: (index) => {
      const st = tabsState();
      const next = selectTabByIndexPure(st, index);
      if (next === st) return;
      coalesce = null;
      commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
    },

    // ------------------------------------------------------------ F5: vista dividida (paneles)
    focusPane: (index) => {
      const idx: 0 | 1 = index === 1 ? 1 : 0;
      const s = get();
      if (s.activePane === idx) return;
      const target = s.paneTabs[idx];
      if (!target || !s.tabs.some((t) => t.id === target)) return;
      set({
        activePane: idx,
        activeTabId: target,
        contextMenu: null,
        pendingCloseTabId: null,
        preview: null,
        relatingFrom: null,
        selectedRelId: null,
      });
    },

    openBeside: (tabId) => {
      const s = get();
      const target = tabId && s.tabs.some((t) => t.id === tabId) ? tabId : s.activeTabId;
      if (!s.tabs.some((t) => t.id === target)) return;
      const other: 0 | 1 = s.activePane === 0 ? 1 : 0;
      if (s.paneTabs[other] === target) return;
      const panes: [string | null, string | null] = other === 1 ? [s.paneTabs[0], target] : [target, s.paneTabs[1]];
      set({ paneTabs: panes, contextMenu: null });
    },

    moveToOtherPane: (tabId) => {
      const s = get();
      const target = tabId && s.tabs.some((t) => t.id === tabId) ? tabId : s.activeTabId;
      if (!s.tabs.some((t) => t.id === target)) return;
      const other: 0 | 1 = s.activePane === 0 ? 1 : 0;
      const otherTab = s.paneTabs[other];
      if (otherTab === target) return;
      if (!otherTab || !s.tabs.some((t) => t.id === otherTab)) {
        get().openBeside(target);
        return;
      }
      const panes: [string | null, string | null] = other === 1 ? [otherTab, target] : [target, otherTab];
      set({ paneTabs: panes, activeTabId: otherTab, contextMenu: null, relatingFrom: null, selectedRelId: null });
    },

    closeSplit: () => {
      const s = get();
      if (!s.paneTabs[1] && s.activePane === 0) return;
      const left = s.paneTabs[0] ?? s.activeTabId;
      const valid = s.tabs.some((t) => t.id === left);
      set({
        paneTabs: [valid ? left : s.activeTabId, null],
        activePane: 0,
        activeTabId: valid ? left : s.activeTabId,
        contextMenu: null,
        relatingFrom: null,
        selectedRelId: null,
      });
    },

    toggleSplit: () => {
      const s = get();
      if (s.paneTabs[0] && s.paneTabs[1]) {
        get().closeSplit();
        return;
      }
      const other: 0 | 1 = s.activePane === 0 ? 1 : 0;
      const otherTab = s.tabs.find((t) => t.id !== s.activeTabId) ?? s.tabs.find((t) => t.id === s.activeTabId);
      if (!otherTab) return;
      const panes: [string | null, string | null] =
        other === 1 ? [s.paneTabs[0] ?? s.activeTabId, otherTab.id] : [otherTab.id, s.paneTabs[1] ?? s.activeTabId];
      set({ paneTabs: panes, contextMenu: null });
    },

    setRecents: (list) => set({ recents: list }),

    // ------------------------------------------------------------ piel Studio
    setChromeTheme: (theme) => {
      if (!isStudioThemeId(theme) || get().chromeTheme === theme) return;
      if (typeof document !== "undefined") {
        applyStudioThemeAttrs(document.documentElement, theme);
      }
      saveStudioTheme(theme);
      set({ chromeTheme: theme });
    },

    // ------------------------------------------------------------ vida (Savia)
    setLifeVivacity: (vivacity) => {
      if (get().life.vivacity === vivacity) return;
      const life: EnramadaLifeSettings = { ...get().life, vivacity };
      saveLife(life);
      set({ life });
    },

    setLifeWeather: (weather) => {
      if (get().life.weather === weather) return;
      const life: EnramadaLifeSettings = { ...get().life, weather };
      saveLife(life);
      set({ life });
    },

    setLifeWind: (wind) => {
      const clean = Math.max(0, Math.min(100, Math.round(Number.isFinite(wind) ? wind : 50)));
      if (get().life.wind === clean) return;
      const life: EnramadaLifeSettings = { ...get().life, wind: clean };
      saveLife(life);
      set({ life });
    },

    adoptDocLife: (doc) => {
      if (!doc.life) return;
      const life = cleanLifeSettings(doc.life);
      saveLife(life);
      set({ life });
    },

    // ------------------------------------------------------------ rendimiento
    setPerfProfile: (profile) => {
      const clean = cleanPerfProfile(profile);
      if (get().perfProfile === clean) return;
      savePerfProfile(clean);
      set({ perfProfile: clean });
    },

    togglePerfHud: () => {
      const next = !get().perfHud;
      savePerfHud(next);
      set({ perfHud: next });
    },

    // ------------------------------------------------------------ historial
    undo: () => {
      const st = tabsState();
      const keepRelId = get().selectedRelId;
      const keepMapElId = get().selectedMapElId;
      let next = undoTabPure(st, st.activeTabId);
      if (next === st) return;
      /* Con una relación u objeto flotante seleccionados, Deshacer/Rehacer no
       * debe re-seleccionar la raíz: si siguen existiendo en el doc resultante
       * se conserva su selección (tiradores + barra) en lugar de soltarla. */
      const tabN = next.tabs.find((t) => t.id === next.activeTabId);
      if (tabN && !false && tabN.selectionId !== null) {
        const mapN = docToMap(tabN.doc);
        const keepRel = !!keepRelId && (mapN.relationships ?? []).some((r) => r && r.id === keepRelId);
        const keepMapEl = !keepRel && !!keepMapElId && (mapN.mapElements ?? []).some((el) => el && el.id === keepMapElId);
        if (keepRel || keepMapEl) {
          next = {
            ...next,
            tabs: next.tabs.map((t) => (t.id === tabN.id ? { ...t, selectionId: null } : t)),
          };
        }
      }
      coalesce = null;
      commitTabs(next);
    },

    redo: () => {
      const st = tabsState();
      const keepRelId = get().selectedRelId;
      const keepMapElId = get().selectedMapElId;
      let next = redoTabPure(st, st.activeTabId);
      if (next === st) return;
      const tabN = next.tabs.find((t) => t.id === next.activeTabId);
      if (tabN && !false && tabN.selectionId !== null) {
        const mapN = docToMap(tabN.doc);
        const keepRel = !!keepRelId && (mapN.relationships ?? []).some((r) => r && r.id === keepRelId);
        const keepMapEl = !keepRel && !!keepMapElId && (mapN.mapElements ?? []).some((el) => el && el.id === keepMapElId);
        if (keepRel || keepMapEl) {
          next = {
            ...next,
            tabs: next.tabs.map((t) => (t.id === tabN.id ? { ...t, selectionId: null } : t)),
          };
        }
      }
      coalesce = null;
      commitTabs(next);
    },

    // ------------------------------------------------------------ selección y edición
    select: (id) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      const nextId = id && nodeById(docToMap(tab.doc), id) ? id : null;
      const hadSel = !!tab.selectionId || (tab.ui.multiSelection?.length ?? 0) > 0;
      /* `setTabSelection` limpia la selección múltiple: seleccionar normal (o Esc) sale del multi. */
      commitTabs(setTabSelection(st, st.activeTabId, nextId));
      /* Seleccionar (o deseleccionar) un nodo sale de la relación, del objeto
       * flotante seleccionado y del modo relacionar. */
      if (get().selectedRelId !== null || get().relatingFrom !== null || get().selectedMapElId !== null) {
        set({ selectedRelId: null, relatingFrom: null, selectedMapElId: null });
      }
      if (nextId) triggerAutoZoom(tab.id, [nextId]);
      else if (hadSel) triggerAutoZoom(tab.id, []);
    },

    setMultiSelection: (ids, focusId) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || !Array.isArray(ids)) return;
      const next = setTabMultiSelection(st, tab.id, ids, focusId);
      if (next !== st) commitTabs(next);
      if (get().selectedRelId !== null || get().relatingFrom !== null || get().selectedMapElId !== null) {
        set({ selectedRelId: null, relatingFrom: null, selectedMapElId: null });
      }
      const picked = selectedNodeIds(activeTabOf(next));
      if (picked.length > 0) triggerAutoZoom(tab.id, picked);
    },

    selectEdge: (edgeId) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      if (false) return;
      const next = setTabEdgeSelection(st, tab.id, edgeId);
      if (next === st) return;
      coalesce = null;
      commitTabs(next);
      if (get().selectedRelId !== null || get().relatingFrom !== null || get().selectedMapElId !== null) {
        set({ selectedRelId: null, relatingFrom: null, selectedMapElId: null });
      }
    },

    selectEdgeMulti: (edgeId, additive) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      if (false) return;
      const next = toggleTabEdgeSelection(st, tab.id, edgeId, additive);
      if (next === st) return;
      coalesce = null;
      commitTabs(next);
      if (get().selectedRelId !== null || get().relatingFrom !== null) {
        set({ selectedRelId: null, relatingFrom: null });
      }
    },

    startRelating: (nodeId) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      if (typeof nodeId !== "string" || !nodeId.trim()) return;
      const map = docToMap(tab.doc);
      const id = nodeId.trim();
      if (!nodeById(map, id)) return;
      /* Sólo UI: arranca el modo relacionar desde el nodo; sale de la relación
       * seleccionada y del objeto flotante seleccionado. */
      set({ relatingFrom: id, selectedRelId: null, selectedMapElId: null, contextMenu: null });
    },

    cancelRelating: () => {
      if (get().relatingFrom !== null) set({ relatingFrom: null });
    },

    selectRelationship: (id) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      const raw = typeof id === "string" ? id.trim() : "";
      const rels = tab && !false ? docToMap(tab.doc).relationships ?? [] : [];
      const rel = raw ? rels.find((r) => r && r.id === raw) ?? null : null;
      const nextRelId = rel ? rel.id : null;
      if (tab && nextRelId !== null) {
        /* Excluyente con nodo/arista/edición en curso: limpia esa selección. */
        const hasOther =
          tab.selectionId !== null ||
          (tab.ui.multiSelection?.length ?? 0) > 0 ||
          !!tab.ui.edgeSelectionId ||
          (tab.ui.multiEdgeSelection?.length ?? 0) > 0 ||
          tab.ui.editingId != null;
        if (hasOther) commitTabs(setTabSelection(st, tab.id, null));
      }
      if (
        get().selectedRelId !== nextRelId ||
        get().relatingFrom !== null ||
        (nextRelId !== null && get().selectedMapElId !== null)
      ) {
        set({ selectedRelId: nextRelId, relatingFrom: null, ...(nextRelId !== null ? { selectedMapElId: null } : {}) });
      }
    },

    selectMapElement: (id) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      const raw = typeof id === "string" ? id.trim() : "";
      const map = tab && !false ? docToMap(tab.doc) : null;
      const el = raw && map ? (map.mapElements ?? []).find((x) => x && x.id === raw) ?? null : null;
      const nextId = el ? el.id : null;
      if (!tab || nextId === null) {
        if (get().selectedMapElId !== null) set({ selectedMapElId: null });
        return;
      }
      if (get().selectedMapElId === nextId && get().selectedRelId === null && get().relatingFrom === null) return;
      const hasOther =
        tab.selectionId !== null ||
        (tab.ui.multiSelection?.length ?? 0) > 0 ||
        !!tab.ui.edgeSelectionId ||
        tab.ui.editingId != null;
      if (hasOther) {
        const cleared = setTabSelection(st, tab.id, null);
        commitTabs(cleared, { selectedMapElId: nextId, selectedRelId: null, relatingFrom: null });
      } else {
        set({ selectedMapElId: nextId, selectedRelId: null, relatingFrom: null });
      }
    },

    addMapTextArt: (options) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return null;
      let created = "";
      const next = commitOp((fresh) => {
        const res = addMapTextArtElement(fresh, options ?? {});
        if (!res) return null;
        created = res.elementId;
        return res.map;
      });
      if (!next || !created) {
        get().notify(
          langText(
            get().lang,
            "Límite de TextArt en el mapa alcanzado",
            "Map TextArt limit reached",
            "Limite de TextArt no mapa atingido",
            "Limite de TextArt sur la carte atteinte",
            "TextArt-Limit der Karte erreicht",
          ),
          "error",
        );
        return null;
      }
      coalesce = null;
      const st2 = tabsState();
      const tab2 = activeTabOf(st2);
      if (tab2) {
        const cleared = setTabSelection(st2, tab2.id, null);
        commitTabs(cleared, { selectedMapElId: created, selectedRelId: null, relatingFrom: null });
      }
      return created;
    },

    updateMapTextArt: (id, patch, coalesceKey) => {
      if (!id || !patch) return;
      commitOp((fresh) => updateMapTextArtElement(fresh, id, patch), {
        coalesceKey: coalesceKey ? `map-el:${id}:${coalesceKey}` : undefined,
      });
    },

    removeMapTextArt: (id) => {
      if (!id) return;
      const next = commitOp((fresh) => removeMapTextArtElement(fresh, id));
      if (!next) return;
      coalesce = null;
      if (get().selectedMapElId === id) set({ selectedMapElId: null });
    },

    moveMapTextArtLayer: (id, dir) => {
      if (!id) return;
      const next = commitOp((fresh) => moveMapTextArtLayerPure(fresh, id, dir));
      if (next) coalesce = null;
    },

    clearMultiSelection: () => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || !tab.ui.multiSelection) return;
      commitTabs(clearTabMultiSelection(st, tab.id));
    },

    selectNodeMulti: (id, additive) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || !nodeById(docToMap(tab.doc), id)) return;
      if (get().relatingFrom !== null) set({ relatingFrom: null });
      if (!additive) {
        commitTabs(setTabSelection(st, tab.id, id));
        triggerAutoZoom(tab.id, [id]);
        return;
      }
      const cur = selectedNodeIds(tab);
      let next: TabsState;
      if (cur.includes(id)) {
        /* Ya seleccionado: Shift/Ctrl+clic lo quita; si era el foco, otro pasa a foco. */
        const rest = cur.filter((x) => x !== id);
        if (rest.length === 0) return;
        next = setTabMultiSelection(st, tab.id, rest, rest[0]);
      } else {
        const focus = tab.selectionId && cur.includes(tab.selectionId) ? tab.selectionId : id;
        next = setTabMultiSelection(st, tab.id, [...cur, id], focus);
      }
      if (next !== st) {
        commitTabs(next);
        triggerAutoZoom(tab.id, selectedNodeIds(activeTabOf(next)));
      }
    },

    moveNodesBy: (ids, dx, dy) => {
      const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
      if (list.length === 0 || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
      if (dx === 0 && dy === 0) return;
      commitOp(
        (fresh) => {
          const out = coreMoveNodesBy(fresh, list, dx, dy);
          return out === fresh ? null : out;
        },
        { editingId: null },
      );
    },

    ensureNodeOnScreen: (x, y) => {
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const { zoom, panX, panY } = tab.viewport;
      if (s.stageW < 80 || s.stageH < 80) return;
      const sx = s.stageW / 2 + panX + x * zoom;
      const sy = s.stageH / 2 + panY + y * zoom;
      const insideX = sx > s.stageW * 0.16 && sx < s.stageW * 0.84;
      const insideY = sy > s.stageH * 0.18 && sy < s.stageH * 0.68;
      if (!insideX || !insideY) {
        commitTabs(setTabViewport(st, tab.id, { panX: -x * zoom, panY: -y * zoom }));
      }
    },

    revealNode: (id, opts) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      /* Hub activo: no hay nodos visibles que revelar/seleccionar (el espejo
         superior es la Enramada escondida; no se toca). */
      if (false) return;
      const map = docToMap(tab.doc);
      const node = nodeById(map, id);
      if (!node) return;
      const expanded = expandAncestors(map, id);
      let next = st;
      if (expanded !== map) {
        next = setTabDoc(st, tab.id, withDocMap(tab.doc, expanded), { selectionId: id, editingId: null });
        next = clearTabMultiSelection(next, tab.id);
      } else if (tab.selectionId !== id || (tab.ui.multiSelection?.length ?? 0) > 0) {
        next = setTabSelection(st, tab.id, id);
      }
      if (next !== st) commitTabs(next);
      if (get().relatingFrom !== null) set({ relatingFrom: null });
      if (opts?.keepCamera) return;
      if (get().autoZoom) {
        triggerAutoZoom(tab.id, [id]);
        return;
      }
      if (opts?.center) {
        patchViewport({ panX: -node.x * tab.viewport.zoom, panY: -node.y * tab.viewport.zoom });
      } else {
        get().ensureNodeOnScreen(node.x, node.y);
      }
    },

    beginRename: (id, opts) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false || !nodeById(docToMap(tab.doc), id)) return;
      get().revealNode(id, { keepCamera: opts?.keepCamera === true });
      const cur = tabsState();
      let next = setTabUi(cur, cur.activeTabId, { editingId: id });
      next = setTabSelection(next, cur.activeTabId, id);
      commitTabs(next, { contextMenu: null });
      if (get().relatingFrom !== null) set({ relatingFrom: null });
    },

    navigateItem: (action, opts) => {
      const st = tabsState();
      const wanted = typeof opts?.tabId === "string" ? opts.tabId : null;
      const tab = (wanted ? st.tabs.find((t) => t.id === wanted) : null) ?? activeTabOf(st);
      if (!tab) return false;
      /* Hub activo: el mapa espejo está oculto; no se navega ni se toca. */
      if (false) return false;
      const map = docToMap(tab.doc);
      const mode = itemNavModeOf(tab.ui.mode);
      const targetId = itemNavTarget(map, tab.selectionId ?? null, action, { mode });
      if (!targetId) return false;
      const target = nodeById(map, targetId);
      if (!target) return false;
      const already =
        targetId === tab.selectionId &&
        !(tab.ui.multiSelection?.length ?? 0) &&
        tab.ui.editingId == null;
      if (already) return true;
      /* Selección simple (limpia multiselección), sin edición en línea ni menús abiertos. */
      let next = setTabSelection(st, tab.id, targetId);
      const afterSel = next.tabs.find((t) => t.id === tab.id);
      if (afterSel?.ui.editingId) next = setTabUi(next, tab.id, { editingId: null });
      commitTabs(next, { contextMenu: null, preview: null });
      if (get().relatingFrom !== null) set({ relatingFrom: null });
      /* Cámara: sólo si el destino queda fuera del escenario (con margen); si
         ya se ve no se mueve. Vuelo suave (Auto-zoom si está activo; si no,
         pan mínimo conservando el zoom). */
      const s = get();
      const vp = tab.viewport;
      if (s.stageW < 80 || s.stageH < 80) return true;
      const root = rootOf(map);
      const reveal = itemNavRevealNode(target, !!root && root.id === target.id, vp, {
        w: s.stageW,
        h: s.stageH,
      });
      if (!reveal) return true;
      if (get().autoZoom) {
        triggerAutoZoom(tab.id, [targetId]);
      } else {
        animateViewportTo(tab.id, { zoom: vp.zoom, panX: reveal.panX, panY: reveal.panY });
      }
      return true;
    },

    endRename: () => {
      const st = tabsState();
      commitTabs(setTabUi(st, st.activeTabId, { editingId: null }));
    },

    renameNode: (id, title) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const node = nodeById(map, id);
      if (!node) {
        commitTabs(setTabUi(st, tab.id, { editingId: null }));
        return;
      }
      const clean = clampTitle(title) || node.title;
      if (clean === node.title) {
        commitTabs(setTabUi(st, tab.id, { editingId: null }));
        return;
      }
      const renamed = coreRenameNode(map, id, clean);
      coalesce = null;
      if (renamed === map) {
        commitTabs(setTabUi(st, tab.id, { editingId: null }));
        return;
      }
      /* Modo Ordenado: al confirmar se recompone el mapa para hacer sitio sin
       * solapes (un ÚNICO changeset con el renombrado); en Libre, tal cual. */
      const nextMap = autoArrangeFor(tab, renamed);
      commit(withDocMap(tab.doc, nextMap), { editingId: null, selectedId: id });
    },

    editNode: (id, patch, coalesceKey) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const node = nodeById(map, id);
      if (!node) return;
      let next = map;
      if (patch.title !== undefined) {
        const clean = cleanEnramadaTitle(patch.title);
        if (clean) next = coreRenameNode(next, id, clean);
      }
      if (patch.note !== undefined) {
        const clean = cleanEnramadaNote(patch.note);
        if (clean !== (node.note ?? "")) next = setNodeNote(next, id, patch.note);
      }
      if (patch.richNote !== undefined) {
        next = setNodeRichNote(next, id, patch.richNote);
      }
      if (patch.presenterNote !== undefined) {
        const clean = cleanEnramadaNote(patch.presenterNote);
        if (clean !== (node.presenterNote ?? "")) next = setNodePresenterNote(next, id, patch.presenterNote);
      }
      if (patch.style !== undefined && isNodeStyle(patch.style)) {
        next = setNodeStyle(next, id, patch.style);
      }
      if (patch.link !== undefined && isLinkStyle(patch.link)) {
        next = setNodeLink(next, id, patch.link);
      }
      if (patch.route !== undefined && (patch.route === null || isEnramadaRoute(patch.route))) {
        next = setNodeRoute(next, id, patch.route === "auto" ? null : patch.route);
      }
      if (next === map) return;
      commit(withDocMap(tab.doc, next), {
        coalesceKey: coalesceKey ? `edit:${id}:${coalesceKey}` : undefined,
      });
    },

    editNodes: (ids, patch) => {
      const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
      if (list.length === 0 || !patch) return;
      commitOp((fresh) => {
        let out = fresh;
        for (const id of list) {
          const node = nodeById(out, id);
          if (!node) continue;
          if (patch.title !== undefined) {
            const clean = cleanEnramadaTitle(patch.title);
            if (clean) out = coreRenameNode(out, id, clean);
          }
          if (patch.note !== undefined) {
            const clean = cleanEnramadaNote(patch.note);
            if (clean !== (node.note ?? "")) out = setNodeNote(out, id, patch.note);
          }
          if (patch.richNote !== undefined) out = setNodeRichNote(out, id, patch.richNote);
          if (patch.presenterNote !== undefined) {
            const clean = cleanEnramadaNote(patch.presenterNote);
            if (clean !== (node.presenterNote ?? "")) out = setNodePresenterNote(out, id, patch.presenterNote);
          }
          if (patch.style !== undefined && isNodeStyle(patch.style)) out = setNodeStyle(out, id, patch.style);
          if (patch.link !== undefined && isLinkStyle(patch.link)) out = setNodeLink(out, id, patch.link);
          if (patch.route !== undefined && (patch.route === null || isEnramadaRoute(patch.route))) {
            out = setNodeRoute(out, id, patch.route === "auto" ? null : patch.route);
          }
        }
        return out === fresh ? null : out;
      });
    },

    setNodeAct: (id, act) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const next = coreSetNodeAct(map, id, act);
      if (next === map) return;
      commit(withDocMap(tab.doc, next), { coalesceKey: `node-act:${id}` });
    },

    setNodeSensation: (id, sensation) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const next = coreSetNodeSensation(map, id, sensation);
      if (next === map) return;
      commit(withDocMap(tab.doc, next), { coalesceKey: `node-sensation:${id}` });
    },

    setNodeBreakdown: (id, items) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const next = coreSetNodeBreakdown(map, id, items);
      if (next === map) return;
      commit(withDocMap(tab.doc, next), { coalesceKey: `node-breakdown:${id}` });
    },

    setNodeBreakdownItem: (id, index, text) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const node = nodeById(map, id);
      const items = nodeBreakdownOf(node);
      if (!items || !Number.isInteger(index) || index < 0 || index >= items.length) return;
      const clean = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, ENRAMADA_BREAKDOWN_MAX_TEXT);
      if (!clean || clean === items[index].text) return;
      const nextItems = items.map((it, i) => (i === index ? { ...it, text: clean } : it));
      const next = coreSetNodeBreakdown(map, id, nextItems);
      if (next === map) return;
      coalesce = null;
      const arranged = autoArrangeFor(tab, next);
      commit(withDocMap(tab.doc, arranged), { selectedId: id });
    },

    setNodeContext: (id, items, coalesceKey) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const next = coreSetNodeContext(map, id, items);
      if (next === map) return;
      commit(withDocMap(tab.doc, next), {
        coalesceKey: coalesceKey ? `node-context:${id}:${coalesceKey}` : undefined,
      });
    },

    applyNodeSettings: (id, patch) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false || !patch) return;
      const map = docToMap(tab.doc);
      const node = nodeById(map, id);
      if (!node) return;
      let next = patch.details ? applyItemDetails(map, id, patch.details) : map;
      if (patch.relationships !== undefined) next = applyItemRelationships(next, id, patch.relationships);
      if (patch.title !== undefined) {
        const clean = cleanEnramadaTitle(patch.title);
        if (clean) next = coreRenameNode(next, id, clean);
      }
      if (patch.note !== undefined) {
        const clean = cleanEnramadaNote(patch.note);
        if (clean !== (node.note ?? "")) next = setNodeNote(next, id, patch.note);
      }
      if (patch.presenterNote !== undefined) {
        const clean = cleanEnramadaNote(patch.presenterNote);
        if (clean !== (node.presenterNote ?? "")) next = setNodePresenterNote(next, id, patch.presenterNote);
      }
      if (patch.style !== undefined && isNodeStyle(patch.style)) {
        next = setNodeStyle(next, id, patch.style);
      }
      if (patch.link !== undefined && isLinkStyle(patch.link)) {
        next = setNodeLink(next, id, patch.link);
      }
      if (patch.route !== undefined && (patch.route === null || isEnramadaRoute(patch.route))) {
        next = setNodeRoute(next, id, patch.route === "auto" ? null : patch.route);
      }
      if (patch.act !== undefined) {
        const clean = patch.act === null ? null : cleanEnramadaNodeAct(patch.act);
        next = coreSetNodeAct(next, id, clean ?? null);
      }
      if (patch.sensation !== undefined) {
        /* null (o inválido) limpia el override → automático; "none" y los ids persisten. */
        next = coreSetNodeSensation(next, id, patch.sensation);
      }
      if (patch.sensationStrength !== undefined) {
        const clean = cleanNodeSensationStrength(patch.sensationStrength);
        const curNode = nodeById(next, id);
        const prevStrength = cleanNodeSensationStrength(curNode?.sensationStrength);
        if (clean !== prevStrength) {
          next = {
            ...next,
            nodes: next.nodes.map((n) => {
              if (n.id !== id) return n;
              const copy = { ...n };
              if (clean) copy.sensationStrength = clean;
              else delete copy.sensationStrength;
              return copy;
            }),
          };
        }
      }
      if ("breakdown" in patch) {
        /* Lista saneada (2–6 ítems), o null/vacía para limpiar `node.breakdown`. */
        next = coreSetNodeBreakdown(next, id, patch.breakdown ?? null);
      }
      let pictureChanged = false;
      if (patch.picture !== undefined) {
        const picture = patch.picture === null ? null : cleanEnramadaPicture(patch.picture);
        if ((patch.picture === null || picture) &&
            JSON.stringify(picture ?? null) !== JSON.stringify(cleanEnramadaPicture(node.picture) ?? null)) {
          next = {
            ...next,
            nodes: next.nodes.map((n) => {
              if (n.id !== id) return n;
              const copy = { ...n };
              if (picture) copy.picture = picture;
              else delete copy.picture;
              return copy;
            }),
          };
          pictureChanged = true;
        }
      }
      if (next === map) return;
      if (patch.note !== undefined || patch.details) {
        const current = nodeById(next, id)!;
        if (current.content) {
          let content = current.content;
          if (patch.note !== undefined) {
            const index = content.findIndex((block) => block.type === "text");
            if (index >= 0) content = content.map((block, i) => i === index && block.type === "text" ? { ...block, text: current.note ?? "" } : block);
          }
          if (patch.details && patch.details.href !== node.href) {
            const index = content.findIndex((block) => block.type === "link");
            if (index >= 0) content = content.flatMap((block, i) => i !== index ? [block] : current.href ? [{ ...block, type: "link" as const, url: current.href }] : []);
          }
          if (content !== current.content) next = { ...next, nodes: next.nodes.map((n) => n.id === id ? { ...n, content } : n) };
        }
      }
      if (pictureChanged  || patch.details || (patch.title !== undefined && (node.picture ))) next = autoArrangeFor(tab, next);
      commit(withDocMap(tab.doc, next), {});
    },

    setNodesIcon: (ids, icon) => {
      const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
      if (list.length === 0) return;
      commitOp((fresh) => {
        let out = fresh;
        for (const id of list) out = coreSetNodeIcon(out, id, icon);
        return out === fresh ? null : out;
      });
    },

    setNodesTask: (ids, patch) => {
      const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
      if (list.length === 0) return;
      commitOp((fresh) => {
        let out = fresh;
        for (const id of list) {
          const before = nodeById(out, id)?.task ?? null;
          let step = coreSetNodeTask(out, id, patch);
          if (step === out) continue;
          const res = evaluateTaskRules(before, nodeById(step, id)?.task ?? null, { rules: fresh.rules });
          if (res.completed) {
            /* Regla «abrir rama»: desplegar ancestros y el propio nodo si estaban plegados. */
            if (res.openBranch) step = openBranchIn(step, id);
          }
          out = step;
        }
        return out === fresh ? null : out;
      });
    },

    duplicateNodes: (ids) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const map = docToMap(tab.doc);
      const root = rootOf(map);
      const list: string[] = [];
      for (const id of Array.isArray(ids) ? ids : []) {
        if (typeof id !== "string" || list.includes(id)) continue;
        const n = nodeById(map, id);
        if (!n || n.parentId === null || (root && n.id === root.id)) continue;
        list.push(id);
      }
      if (list.length === 0) return;
      let total = 0;
      for (const id of list) total += subtreeIds(map, id).size;
      if (map.nodes.length + total > MAX_NODES) {
        notifyLimit();
        return;
      }
      let lastId: string | null = null;
      const next = commitOp((fresh) => {
        let out = fresh;
        for (const id of list) {
          const res = duplicateAction(out, id);
          if (!res) continue;
          out = res.map;
          lastId = res.id;
        }
        if (out === fresh) return null;
        return autoArrangeFor(tab, out);
      });
      if (next && lastId) {
        const stt = tabsState();
        commitTabs(setTabSelection(stt, stt.activeTabId, lastId));
      }
    },

    moveSiblings: (ids, delta) => {
      const d = delta < 0 ? -1 : delta > 0 ? 1 : 0;
      const list = Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
      if (d === 0 || list.length === 0) return;
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      if (!tab0) return;
      const structured = placementModeOf(tab0.ui.mode) === "structured";
      let changed = false;
      /* Un solo changeset (Deshacer real): cada nodo sube/baja entre sus
       * hermanos; en Ordenado se reacomoda con el esquema activo. */
      const next = commitOp(
        (fresh) => {
          let out = fresh;
          for (const id of list) {
            const moved = moveSiblingNode(out, id, d, { swapPositions: !structured });
            if (moved && moved !== out) {
              out = moved;
              changed = true;
            }
          }
          if (!changed) return null;
          return structured ? autoArrangeFor(tab0, out) : out;
        },
        { editingId: null },
      );
      if (next && changed) {
        const focusId = tab0.selectionId && list.includes(tab0.selectionId) ? tab0.selectionId : list[0];
        const moved = focusId ? nodeById(next, focusId) : null;
        if (moved) get().ensureNodeOnScreen(moved.x, moved.y);
      }
    },

    focusRibbonTab: (tab, testId) => {
      if (!(RIBBON_TAB_IDS as readonly string[]).includes(tab)) return;
      const cur = get().ribbonFocus;
      const next: RibbonFocus = { tab, tick: (cur?.tick ?? 0) + 1 };
      if (typeof testId === "string" && testId.trim()) next.testId = testId.trim();
      set({ ribbonFocus: next, contextMenu: null });
    },

    focusToolPanel: (panel, testId) => {
      if (!(TOOL_PANEL_IDS as readonly string[]).includes(panel)) return;
      const cur = get().panelFocus;
      const next: PanelFocus = { panel, tick: (cur?.tick ?? 0) + 1 };
      if (typeof testId === "string" && testId.trim()) next.testId = testId.trim();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (tab && (tab.ui.edgeSelectionId || (tab.ui.multiEdgeSelection?.length ?? 0) > 0)) commitTabs(setTabEdgeSelection(st, tab.id, null));
      saveToolPanel(panel);
      set({ toolPanel: panel, panelFocus: next, contextMenu: null });
    },

    setChromeLevel: (level) => {
      if (level !== "full" && level !== "essential") return;
      if (get().chromeLevel === level) return;
      saveChromeLevel(level);
      set({ chromeLevel: level });
    },

    surprise: (kind) => {
      const k: SurpriseKind = kind === "theme" || kind === "backdrop" ? kind : "both";
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return null;
      const recent = readSurpriseRecent();
      /* Recientes históricos pueden traer ids de receta: se traducen a escena
       * (`tema|fondo`) para que el sorteo amplio los siga evitando. */
      const sceneRecent = cleanSurpriseRecent(
        recent.map((key) => {
          const pr = findDesignPreset(key);
          return pr ? surpriseKey(pr.theme, pr.backdrop) : key;
        }),
      );
      const curBackdrop = isEnramadaBackdrop(tab.doc.backdrop) ? tab.doc.backdrop : "none";


      /* «Sorpréndeme» (botón/atajo): escena aleatoria en TODO el catálogo
       * compatible (28 temas × 32 fondos, contraste válido, sin repetir la
       * escena actual ni las últimas 5), estilo aleatorio entre las recetas de
       * diseño y semilla nueva criptográfica. Se aplica SÓLO el aspecto (sin
       * recolocar ni tocar textos/tareas/contenido/estructura), se asignan
       * iconos ilustrados a los nodos sin icono; todo en UN changeset. */
      if (k === "both") {
        const pick = pickSurprise(
          { theme: tab.doc.theme, backdrop: curBackdrop, seed: tab.doc.seed },
          "both",
          sceneRecent,
        );
        if (!pick) return null;
        const recentLooks = recent
          .map((key) => {
            const byId = findDesignPreset(key);
            if (byId) return byId.id;
            const byScene = DESIGN_PRESETS.find((p) => surpriseKey(p.theme, p.backdrop) === key);
            return byScene ? byScene.id : "";
          })
          .filter((id) => id.length > 0);
        const look = pickSurprisePreset(recentLooks, Math.random);
        const preset: DesignPreset = { ...look, theme: pick.theme, backdrop: pick.backdrop };
        const nextSeed = pick.seed ?? randomEnramadaSeed(tab.doc.seed);
        const looked = applyPresetLookToDoc(tab.doc, preset);
        let styled: EnramadaDoc = looked;
        if (styled.theme !== pick.theme) styled = { ...styled, theme: pick.theme };
        if (pick.backdrop === "none") {
          if (styled.backdrop !== undefined) {
            const { backdrop: _drop, ...rest } = styled;
            styled = rest;
          }
        } else if (styled.backdrop !== pick.backdrop) {
          styled = { ...styled, backdrop: pick.backdrop };
        }
        const withIcons = assignSurpriseIcons(styled, preset, nextSeed);
        const next: EnramadaDoc = { ...withIcons, seed: nextSeed };
        coalesce = null;
        commit(next, {});
        writeSurpriseRecent(pushSurpriseRecent(recent, pick.key));
        const S2 = S();
        const lang = get().lang;
        const presetLabel = cxFlatOpt(look.name, lang) || look.name.es;
        const themeLabel = S2.themes[pick.theme];
        const backdropLabel = cxFlat(ENRAMADA_BACKDROP_LABELS[pick.backdrop], lang);
        const echo = tf(S2.surprise.presetEcho, {
          preset: presetLabel,
          theme: themeLabel,
          backdrop: backdropLabel,
          seed: nextSeed,
        });
        get().notify(echo);
        return {
          kind: "both",
          theme: pick.theme,
          backdrop: pick.backdrop,
          seed: nextSeed,
          themeChanged: pick.theme !== tab.doc.theme,
          backdropChanged: pick.backdrop !== curBackdrop,
          seedChanged: nextSeed !== tab.doc.seed,
          key: pick.key,
        };
      }

      /* Dados «Sólo tema» / «Sólo fondo»: sorteo inteligente de escena
       * (contraste tema ↔ fondo y recientes), conservando semilla y estilos. */
      const pick = pickSurprise(
        { theme: tab.doc.theme, backdrop: curBackdrop, seed: tab.doc.seed },
        k,
        sceneRecent,
      );
      if (!pick) return null;
      const applyTheme = k !== "backdrop" && pick.theme !== tab.doc.theme;
      const applyBackdrop = k !== "theme" && pick.backdrop !== curBackdrop;
      if (!applyTheme && !applyBackdrop) return null;
      coalesce = null;
      const next: EnramadaDoc = { ...tab.doc };
      if (applyTheme) next.theme = pick.theme;
      if (applyBackdrop) {
        if (pick.backdrop === "none") delete next.backdrop;
        else next.backdrop = pick.backdrop;
      }
      commit(next, {});
      writeSurpriseRecent(pushSurpriseRecent(recent, surpriseKey(pick.theme, pick.backdrop)));
      const S2 = S();
      const lang = get().lang;
      const themeLabel = S2.themes[pick.theme];
      const backdropLabel = cxFlat(ENRAMADA_BACKDROP_LABELS[pick.backdrop], lang);
      const echo =
        k === "theme"
          ? tf(S2.surprise.themeEcho, { theme: themeLabel })
          : tf(S2.surprise.backdropEcho, { backdrop: backdropLabel });
      get().notify(echo);
      return pick;
    },

    autoFormatGeneratedMap: (coalesceKey) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return false;
      const recent = readSurpriseRecent();
      const auto = autoFormatGeneratedDoc(tab.doc, { recent, spacing: get().nodeSpacing });
      if (!auto) return false;
      commit(auto.doc, { coalesceKey: coalesceKey || undefined });
      writeSurpriseRecent(pushSurpriseRecent(recent, auto.recentKey));
      const st2 = tabsState();
      commitTabs(setTabUi(st2, st2.activeTabId, { layout: "radial" }));
      syncDocLayoutPrefs(st2.activeTabId, "radial", placementModeOf(activeTabOf(st2)?.ui.mode));
      get().fitView();
      return true;
    },

    applyStyleToBranch: (id) => {
      const tab = activeTabOf(tabsState());
      commitOp((fresh) => {
        const n = nodeById(fresh, id);
        if (!n) return null;
        const out = coreSetSubtreeStyle(fresh, id, n.style);
        return out === fresh ? null : tab ? autoArrangeFor(tab, out) : out;
      });
    },

    setNodeWidth: (id, width) => {
      const tab = activeTabOf(tabsState());
      commitOp((fresh) => {
        const out = setNodeWidth(fresh, id, width);
        return out === fresh ? null : tab ? autoArrangeFor(tab, out) : out;
      });
    },

    setNodeBoxWidth: (id, width) => {
      const tab = activeTabOf(tabsState());
      commitOp(
        (fresh) => {
          const out = setNodeBoxWidth(fresh, id, width);
          return out === fresh ? null : tab ? autoArrangeFor(tab, out) : out;
        },
        { coalesceKey: `node-box-width:${id}` },
      );
    },

    setNodeBoxHeight: (id, height) => {
      const tab = activeTabOf(tabsState());
      commitOp(
        (fresh) => {
          const out = setNodeBoxHeight(fresh, id, height);
          return out === fresh ? null : tab ? autoArrangeFor(tab, out) : out;
        },
        { coalesceKey: `node-box-height:${id}` },
      );
    },

    setNodeKnots: (id, knots) => {
      commitOp((fresh) => setNodeKnots(fresh, id, knots));
    },

    setNodeRoute: (id, route) => {
      commitOp((fresh) => setNodeRoute(fresh, id, route === "auto" ? null : route));
    },

    setNodeLink: (id, link) => {
      commitOp((fresh) => setNodeLink(fresh, id, link));
    },

    setNodeLinkText: (id, text) => {
      commitOp((fresh) => coreSetNodeLinkText(fresh, id, text));
    },

    setNodeLinkTextArt: (id, art) => {
      commitOp((fresh) => coreSetNodeLinkTextArt(fresh, id, art));
    },

    setNodeLinkTextMode: (id, mode) => {
      commitOp((fresh) => coreSetNodeLinkTextMode(fresh, id, mode));
    },

    setNodeLinkTextT: (id, t) => {
      commitOp((fresh) => coreSetNodeLinkTextT(fresh, id, t));
    },

    setNodeLinkTextSize: (id, size) => {
      commitOp((fresh) => coreSetNodeLinkTextSize(fresh, id, size));
    },

    setNodeLinkTextGraphic: (id, graphic) => {
      commitOp((fresh) => coreSetNodeLinkTextGraphic(fresh, id, graphic));
    },

    setNodeLinkTextLayout: (id, layout) => {
      commitOp((fresh) => coreSetNodeLinkTextLayout(fresh, id, layout));
    },

    addRelationship: (from, to, opts) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      const before = new Set<string>(
        tab0 && !false ? (docToMap(tab0.doc).relationships ?? []).map((r) => r.id) : [],
      );
      let newId: string | null = null;
      const next = commitOp((fresh) => {
        const out = coreAddRelationship(fresh, from, to, opts);
        if (!out) return null;
        const rels = out.relationships ?? [];
        /* El alta añade al final: el id nuevo es el último que no existía antes. */
        for (let i = rels.length - 1; i >= 0; i--) {
          const r = rels[i];
          if (r && !before.has(r.id)) {
            newId = r.id;
            break;
          }
        }
        if (newId === null && rels.length > 0) {
          const last = rels[rels.length - 1];
          if (last && last.from === from.trim() && last.to === to.trim()) newId = last.id;
        }
        return out;
      });
      return next ? newId : null;
    },

    updateRelationship: (id, patch, coalesceKey) => {
      commitOp((fresh) => coreUpdateRelationship(fresh, id, patch), {
        coalesceKey: coalesceKey ? `rel:${id}:${coalesceKey}` : undefined,
      });
    },

    removeRelationship: (id) => {
      const next = commitOp((fresh) => coreRemoveRelationship(fresh, id));
      if (next && get().selectedRelId === id) set({ selectedRelId: null });
    },

    // ------------------------------------------------------------ análisis IA
    setAnalysisOpen: (open) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const nextOpen = open === true;
      if ((tab.ui.analysisOpen === true) === nextOpen) return;
      commitTabs(setTabUi(st, tab.id, { analysisOpen: nextOpen }));
    },

    setAnalysisLayerOn: (on) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const nextOn = on === true;
      if ((tab.ui.analysisLayerOn !== false) === nextOn) return;
      commitTabs(setTabUi(st, tab.id, { analysisLayerOn: nextOn }));
    },

    setAnalysisPerspective: (id) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const nextId = typeof id === "string" && id.trim() ? id.trim().slice(0, 80) : null;
      if ((tab.ui.analysisPerspective ?? null) === nextId) return;
      commitTabs(setTabUi(st, tab.id, { analysisPerspective: nextId }));
    },

    setEnramadaAnalysis: (analysis) => {
      commitOp((fresh) => {
        const ids = fresh.nodes.map((n) => n.id);
        const clean = analysis ? cleanEnramadaAnalysis(analysis, ids) : undefined;
        return replaceAnalysis(fresh, clean);
      });
    },

    setAnalysisReportMeta: (patch) => {
      commitOp((fresh) => {
        const cur = fresh.analysis;
        /* Sin análisis no se inventa uno: los metadatos de portada viven en él. */
        if (!cur) return null;
        const prev = cleanEnramadaAnalysisReportMeta(cur.report);
        const input = patch && typeof patch === "object" ? patch : {};
        const next = cleanEnramadaAnalysisReportMeta({ ...(prev ?? {}), ...input });
        if (JSON.stringify(prev ?? null) === JSON.stringify(next ?? null)) return null;
        const updated: EnramadaAnalysis = { ...cur };
        if (next) updated.report = next;
        else delete updated.report;
        return replaceAnalysis(fresh, updated);
      });
    },

    applyAnalysisJson: (text) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return { ok: false, error: "empty" };
      const nodeIds = Array.isArray(tab.doc.nodes) ? tab.doc.nodes.map((n) => n.id) : [];
      /* La IA puede referirse a nodos por título exacto: se resuelven a ids antes de parsear. */
      const resolved = resolveAnalysisImportText(typeof text === "string" ? text : "", tab.doc);
      const res = parseEnramadaAnalysisJson(resolved, nodeIds);
      if (!res.ok) return res;
      commitOp((fresh) => {
        const ids = fresh.nodes.map((n) => n.id);
        const clean = cleanEnramadaAnalysis(res.analysis, ids);
        return replaceAnalysis(fresh, clean);
      });
      return res;
    },

    acceptAnalysisBridge: (id) => {
      commitOp((fresh) => {
        const analysis = fresh.analysis;
        const bridge =
          analysis && Array.isArray(analysis.bridges)
            ? analysis.bridges.find((b) => b.id === id)
            : undefined;
        if (!analysis || !bridge) return null;
        const rels = Array.isArray(fresh.relationships) ? fresh.relationships : [];
        const exists = rels.some(
          (r) =>
            (r.from === bridge.from && r.to === bridge.to) ||
            (r.from === bridge.to && r.to === bridge.from),
        );
        let working = fresh;
        if (!exists) {
          const added = coreAddRelationship(fresh, bridge.from, bridge.to, {
            label: bridge.label,
            style: "arc",
            strength: bridge.strength ?? null,
            origin: "ai",
          });
          /* Tope de relaciones (40) o puente inválido: no-op, el puente se conserva. */
          if (!added) return null;
          working = added;
        }
        const cleaned = removeAnalysisBridge(working.analysis, bridge.id);
        if (cleaned === working.analysis) return null;
        return replaceAnalysis(working, cleaned);
      });
    },

    dismissAnalysisBridge: (id) => {
      commitOp((fresh) => {
        const cleaned = removeAnalysisBridge(fresh.analysis, id);
        if (cleaned === fresh.analysis) return null;
        return replaceAnalysis(fresh, cleaned);
      });
    },

    acceptAnalysisWeight: (id) => {
      commitOp((fresh) => {
        const analysis = fresh.analysis;
        const proposal =
          analysis && Array.isArray(analysis.weights)
            ? analysis.weights.find((w) => w.id === id)
            : undefined;
        if (!analysis || !proposal) return null;
        const weight = cleanEnramadaWeightValue(proposal.weight);
        if (weight === undefined) return null;
        let working = fresh;
        if (nodeById(working, proposal.nodeId)) {
          working = {
            ...working,
            nodes: working.nodes.map((n) => (n.id === proposal.nodeId ? { ...n, weight } : n)),
          };
        }
        const cleaned = removeAnalysisWeight(working.analysis, id);
        if (cleaned === working.analysis) return null;
        return replaceAnalysis(working, cleaned);
      });
    },

    dismissAnalysisWeight: (id) => {
      commitOp((fresh) => {
        const cleaned = removeAnalysisWeight(fresh.analysis, id);
        if (cleaned === fresh.analysis) return null;
        return replaceAnalysis(fresh, cleaned);
      });
    },

    updateAnalysisPin: (id, text) => {
      commitOp((fresh) => {
        const updated = updateAnalysisPinText(fresh.analysis, id, typeof text === "string" ? text : "");
        if (updated === fresh.analysis) return null;
        return replaceAnalysis(fresh, updated);
      });
    },

    dismissAnalysisPin: (id) => {
      commitOp((fresh) => {
        const cleaned = removeAnalysisPin(fresh.analysis, id);
        if (cleaned === fresh.analysis) return null;
        return replaceAnalysis(fresh, cleaned);
      });
    },

    pinAnalysisToNote: (id) => {
      commitOp((fresh) => {
        const pin =
          fresh.analysis && Array.isArray(fresh.analysis.pins)
            ? fresh.analysis.pins.find((p) => p.id === id)
            : undefined;
        if (!pin) return null;
        let working = fresh;
        const node = nodeById(fresh, pin.nodeId);
        if (node) {
          const prev = cleanEnramadaNote(node.note ?? "");
          const pinText = cleanEnramadaNote(pin.text);
          if (pinText) {
            let nextNote = prev ? `${prev}\n${pinText}` : pinText;
            if (nextNote.length > ENRAMADA_MAX_NOTE) {
              nextNote = nextNote.slice(0, ENRAMADA_MAX_NOTE).trimEnd();
            }
            working = setNodeNote(fresh, node.id, nextNote);
          }
        }
        const cleaned = removeAnalysisPin(working.analysis, pin.id);
        if (cleaned === working.analysis) return null;
        return replaceAnalysis(working, cleaned);
      });
    },

    setLinkTextArtCascade: (sourceId, art) => {
      commitOp((fresh) => coreSetLinkTextArtCascade(fresh, sourceId, art), { editingId: null });
    },

    setLinkTextSizeCascade: (sourceId, size) => {
      commitOp((fresh) => coreSetLinkTextSizeCascade(fresh, sourceId, size), { editingId: null });
    },

    setLinkTextGraphicCascade: (sourceId, graphic, layout) => {
      commitOp((fresh) => coreSetLinkTextGraphicCascade(fresh, sourceId, graphic, layout), { editingId: null });
    },

    setLinksCascade: (id, link) => {
      if (!isLinkStyle(link)) return;
      commitOp((fresh) => coreSetLinksCascade(fresh, id, link), { editingId: null });
    },

    applyLinkSelection: (link) => {
      if (!isLinkStyle(link)) return;
      commitOp(
        (fresh) => {
          const tabNow = activeTabOf(tabsState());
          if (!tabNow) return null;
          const plan = linkTargetsForSelection(fresh, edgeSelectionIds(tabNow), selectedNodeIds(tabNow));
          if (plan.ids.length === 0) return null;
          return setNodeLinks(fresh, plan.ids, link);
        },
        { editingId: null },
      );
    },

    setRouteCascade: (id, route) => {
      if (!isEnramadaRoute(route)) return;
      commitOp((fresh) => coreSetRouteCascade(fresh, id, route), { editingId: null });
    },

    setDocTitle: (title) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const raw = (typeof title === "string" ? title : "").replace(/[\r\n\t]+/g, " ").slice(0, 160);
      const cur = tab.doc;
      const sameDoc = cur.meta.title === raw && (!cur.project || cur.project.name === raw);
      if (sameDoc) return;
      const nextMeta = { ...cur.meta, title: raw };
      const next: EnramadaDoc = cur.project
        ? { ...cur, meta: nextMeta, project: { ...cur.project, name: raw } }
        : { ...cur, meta: nextMeta };
      commit(next, { coalesceKey: "meta:title" });
    },

    setProjectMeta: (patch, coalesceKey) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const next = withProjectMeta(tab.doc, patch);
      if (next === tab.doc) return;
      commit(next, { coalesceKey: coalesceKey ? `project:${coalesceKey}` : undefined });
    },

    addChild: (parentId) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const map = docToMap(tab.doc);
      const parent =
        (parentId ? nodeById(map, parentId) : null) ??
        (tab.selectionId ? nodeById(map, tab.selectionId) : null) ??
        rootOf(map);
      if (!parent) return;
      if (map.nodes.length >= MAX_NODES) {
        notifyLimit();
        return;
      }
      const style: NodeStyle = "card";
      let createdId: string | null = null;
      const next = commitOp((fresh) => {
        const p = nodeById(fresh, parent.id) ?? rootOf(fresh);
        if (!p) return null;
        const res = createChildAction(fresh, p.id, { title: S().stage.defaultNodeTitle, style });
        if (!res) return null;
        createdId = res.id;
        return autoArrangeFor(tab, res.map);
      });
      if (!next || !createdId) {
        if (map.nodes.length >= MAX_NODES) notifyLimit();
        return;
      }
      const stt = tabsState();
      const t2 = activeTabOf(stt);
      let nextState = setTabSelection(stt, t2.id, createdId);
      nextState = setTabUi(nextState, t2.id, { editingId: createdId });
      coalesce = null;
      commitTabs(nextState);
      /* Alta sin mover la cámara: el mapa se queda donde el usuario lo dejó aunque el hijo nazca fuera del encuadre. */
    },

    addPictureChildren: (parentId, pictures) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return 0;
      const pics: EnramadaPicture[] = [];
      for (const raw of pictures ?? []) {
        const clean = cleanEnramadaPicture(raw);
        if (clean) pics.push(clean);
      }
      if (pics.length === 0) return 0;
      const map = docToMap(tab.doc);
      const parent =
        (parentId ? nodeById(map, parentId) : null) ??
        (tab.selectionId ? nodeById(map, tab.selectionId) : null) ??
        rootOf(map);
      if (!parent) return 0;
      const room = Math.max(0, MAX_NODES - map.nodes.length);
      if (room <= 0) {
        notifyLimit();
        return 0;
      }
      const batch = pics.slice(0, room);
      const createdIds: string[] = [];
      let gotAll = batch.length === pics.length;
      const next = commitOp((fresh) => {
        const p = nodeById(fresh, parent.id) ?? rootOf(fresh);
        if (!p) return null;
        let out: EnramadaMap = fresh;
        for (const picture of batch) {
          const res = createChildAction(out, p.id, { title: "", style: "card", picture });
          if (!res) {
            gotAll = false;
            break;
          }
          createdIds.push(res.id);
          out = res.map;
        }
        if (createdIds.length === 0) return null;
        return autoArrangeFor(tab, out);
      }, { editingId: null });
      if (!next || createdIds.length === 0) return 0;
      const stt = tabsState();
      const t2 = activeTabOf(stt);
      commitTabs(setTabSelection(stt, t2.id, createdIds[createdIds.length - 1]));
      coalesce = null;
      const S2 = S();
      if (!gotAll) get().notify(S2.picture.limit, "error");
      else if (createdIds.length === 1) get().notify(S2.picture.addedOne, "info");
      else get().notify(tf(S2.picture.addedMany, { n: createdIds.length }), "info");
      return createdIds.length;
    },

    reorderCatalogPhoto: (dragId, targetId) => {
      let changed = false;
      const next = commitOp(
        (fresh) => {
          const out = reorderPhotoCatalogMap(fresh, dragId, targetId, "swap");
          if (!out || out === fresh) return null;
          changed = true;
          return out;
        },
        { editingId: null, selectedId: dragId },
      );
      if (next && changed) {
        const moved = nodeById(next, dragId);
        if (moved) get().ensureNodeOnScreen(moved.x, moved.y);
      }
      return changed;
    },

    addSibling: (id) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const map = docToMap(tab.doc);
      const target =
        (id ? nodeById(map, id) : null) ??
        (tab.selectionId ? nodeById(map, tab.selectionId) : null) ??
        rootOf(map);
      if (!target) return;
      if (target.parentId === null) {
        get().addChild(target.id);
        return;
      }
      if (map.nodes.length >= MAX_NODES) {
        notifyLimit();
        return;
      }
      /* Todo nodo nuevo nace rectángulo (card) por defecto; no hereda el estilo
       * del hermano de referencia (antes un nodo redondo engendraba redondos). */
      const style: NodeStyle = "card";
      let createdId: string | null = null;
      const next = commitOp((fresh) => {
        const res = createSiblingAction(fresh, target.id, {
          title: S().stage.defaultNodeTitle,
          style,
        });
        if (!res) return null;
        createdId = res.id;
        return autoArrangeFor(tab, res.map);
      });
      if (!next || !createdId) {
        if (map.nodes.length >= MAX_NODES) notifyLimit();
        return;
      }
      const stt = tabsState();
      const t2 = activeTabOf(stt);
      let nextState = setTabSelection(stt, t2.id, createdId);
      nextState = setTabUi(nextState, t2.id, { editingId: createdId });
      coalesce = null;
      commitTabs(nextState);
      /* Igual que addChild: crear un hermano no recentra ni desplaza el mapa. */
    },

    deleteNode: (id) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      if (!tab0) return;
      const selected = selectedNodeIds(tab0);
      const rootId = rootOf(docToMap(tab0.doc))?.id ?? null;
      /* Con selección múltiple activa: borra TODOS los seleccionados no raíz en
       * UN solo changeset (un único Deshacer); si un ancestro también cae, sus
       * descendientes seleccionados se saltan solos. */
      const group = (tab0.ui.multiSelection?.length ?? 0) > 0 && selected.includes(id);
      const targets = group ? selected.filter((sid) => sid !== rootId) : [id];
      if (targets.length === 0) return;
      let fallbackId: string | null = null;
      const next = commitOp(
        (fresh) => {
          if (!group) {
            const res = deleteAction(fresh, id);
            if (!res) return null;
            fallbackId = res.fallbackId;
            return tab0 ? autoArrangeFor(tab0, res.map) : res.map;
          }
          let out: EnramadaMap = fresh;
          let any = false;
          for (const tid of targets) {
            const res = deleteAction(out, tid);
            if (!res) continue;
            out = res.map;
            fallbackId = res.fallbackId;
            any = true;
          }
          if (!any) return null;
          return tab0 ? autoArrangeFor(tab0, out) : out;
        },
        { editingId: null },
      );
      if (next && fallbackId) {
        const st = tabsState();
        const tAfter = activeTabOf(st);
        /* Si tras la poda siguen vigentes algunos nexos seleccionados, se
         * conserva esa selección (excluyente con nodos); si no, foco al fallback. */
        if (!tAfter || edgeSelectionIds(tAfter).length === 0) {
          /* setTabSelection además limpia la selección múltiple. */
          commitTabs(setTabSelection(st, st.activeTabId, fallbackId));
        }
      }
    },

    duplicateNode: (id) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const map = docToMap(tab.doc);
      if (!nodeById(map, id) || nodeById(map, id)?.parentId === null) return;
      if (map.nodes.length + subtreeIds(map, id).size > MAX_NODES) {
        notifyLimit();
        return;
      }
      let createdId: string | null = null;
      const next = commitOp((fresh) => {
        const res = duplicateAction(fresh, id);
        if (!res) return null;
        createdId = res.id;
        return autoArrangeFor(tab, res.map);
      });
      if (next && createdId) {
        const stt = tabsState();
        commitTabs(setTabSelection(stt, stt.activeTabId, createdId));
      }
    },

    promoteNode: (id) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      commitOp(
        (fresh) => {
          const out = promoteAction(fresh, id);
          if (!out) return null;
          return tab0 ? autoArrangeFor(tab0, out) : out;
        },
        { selectedId: id },
      );
    },

    toggleCollapsed: (id) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      const next = commitOp((fresh) => {
        const out = toggleCollapseAction(fresh, id);
        if (!out) return null;
        /* Plegar/desplegar comprime o recupera el hueco en TODOS los modos y
           disposiciones (no sólo Ordenado): el layout ignora los descendientes
           ocultos y deja una composición compacta y sin solapes. */
        if (!tab0) return out;
        return coreRecolocar(out, structuredLayoutOf(tab0), { all: true, spacing: get().nodeSpacing });
      });
      if (next) reselectAfterCollapse(id);
    },

    setCollapsed: (id, collapsed) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      const next = commitOp((fresh) => {
        const out = setNodeCollapsed(fresh, id, collapsed);
        if (out === fresh) return null;
        if (!tab0) return out;
        return coreRecolocar(out, structuredLayoutOf(tab0), { all: true, spacing: get().nodeSpacing });
      });
      if (next && collapsed) reselectAfterCollapse(id);
    },

    dropNode: (id, x, y, targetId, place, ids) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      if (!tab0) return;
      const sel0 = selectedNodeIds(tab0);
      const group = (tab0.ui.multiSelection?.length ?? 0) > 0 && sel0.includes(id);
      const primary = group && tab0.selectionId === id;
      const dropMode = placementModeOf(tab0.ui.mode);
      const structured = dropMode === "structured";
      const hybrid = dropMode === "hybrid";
      let changed = false;
      const next = commitOp(
        (fresh) => {
          if (structured) {
            /* Estructurado (MindManager): soltar nunca deja el nodo donde cayó ni
             * lo fija a mano. Sobre la franja superior/inferior de otro nodo
             * se reordena como hermano ANTES/DESPUÉS de él (mismo padre) y se
             * renumera todo el sector; sobre el centro se reparenta como
             * ÚLTIMO hijo; sin destino válido se reacomoda y vuelve a su sitio
             * ordenado. */
            const curNode = nodeById(fresh, id);
            if (!curNode) return null;
            /* Bloque arrastrado: el foco + selección múltiple (o `ids` explícito);
             * se inserta contiguo conservando su orden relativo. */
            const rawIds = Array.isArray(ids) && ids.length > 0 ? ids : group ? selectedNodeIds(tab0) : [id];
            const dragIds = rawIds.includes(id) ? rawIds : [...rawIds, id];
            let base: EnramadaMap = fresh;
            let orderedRes: OrderedDropResult | null = null;
            if (targetId && !dragIds.includes(targetId)) {
              const target = nodeById(fresh, targetId);
              if (target) {
                if (place === "before" || place === "after") {
                  orderedRes = {
                    kind: place,
                    targetId: target.id,
                    parentId: target.parentId ?? target.id,
                    line: null,
                  };
                  const reordered = reorderNodesAt(fresh, dragIds, target.id, place);
                  if (reordered && reordered !== fresh) base = reordered;
                } else {
                  orderedRes = { kind: "child", targetId: target.id, parentId: target.id, line: null };
                  const movedMap = appendNodesAsChildren(fresh, dragIds, target.id);
                  if (movedMap && movedMap !== fresh) base = movedMap;
                }
              }
            }
            const lay: EnramadaLayout = structuredLayoutOf(tab0);
            /* Soltar sin destino válido (o en la misma zona) no reacomoda el
             * mapa: el nodo vuelve a su sitio. */
            if (!orderedRes || base === fresh) return null;
            /* Reordenar/reparentar: se coloca SÓLO el bloque arrastrado en el
             * hueco libre cercano al destino y el resto del mapa queda quieto
             * (reacomodar todo el lienzo resultaba incómodo al cambiar de rama). */
            const local = applyOrderedDropLocal(fresh, dragIds, orderedRes, {
              layout: lay,
              spacing: get().nodeSpacing,
            });
            if (!local || local === fresh) return null;
            changed = true;
            return local;
          }
          if (hybrid) {
            /* Estructurado: misma semántica de destino que Ordenado (bandas /
             * huecos / centro = reordenar o reparentar) pero SIN reacomodo
             * global: el nodo o bloque se queda donde se soltó (colocación
             * manual) y los nexos/orden se recalculan con la nueva jerarquía. */
            const rawIds = Array.isArray(ids) && ids.length > 0 ? ids : group ? selectedNodeIds(tab0) : [id];
            const dragIds = rawIds.includes(id) ? rawIds : [...rawIds, id];
            const out = applyOrderedDropManual(
              fresh,
              dragIds,
              id,
              x,
              y,
              targetId && !dragIds.includes(targetId) ? targetId : null,
              place,
            );
            if (!out) return null;
            changed = true;
            return out;
          }
          /* Modo Libre: arrastre manual / reparentar libre (comportamiento clásico). */
          if (group) {
            const curNode = nodeById(fresh, id);
            if (!curNode) return null;
            const dx = x - curNode.x;
            const dy = y - curNode.y;
            const ids = sel0.filter((sid) => !!nodeById(fresh, sid));
            if (!ids.includes(id)) ids.push(id);
            let out: EnramadaMap | null;
            if (primary) {
              out = dropAction(fresh, id, x, y, targetId);
              if (!out) return null;
              const others = ids.filter((sid) => sid !== id);
              if (others.length > 0 && (dx !== 0 || dy !== 0)) {
                out = coreMoveNodesBy(out, others, dx, dy);
              }
            } else {
              out = coreMoveNodesBy(fresh, ids, dx, dy);
              if (!out || out === fresh) return null;
            }
            changed = true;
            return out;
          }
          const out = dropAction(fresh, id, x, y, targetId);
          if (!out) return null;
          changed = true;
          return out;
        },
        { selectedId: group ? (tab0.selectionId ?? sel0[0] ?? id) : id, editingId: null },
      );
      if (next && changed) {
        if (!group) {
          /* Arrastre de un nodo suelto: vuelve a selección simple. */
          const st = tabsState();
          const t = activeTabOf(st);
          if (t && t.ui.multiSelection) commitTabs(clearTabMultiSelection(st, t.id));
        }
        if (structured) {
          const moved = nodeById(next, id);
          if (moved) get().ensureNodeOnScreen(moved.x, moved.y);
        }
      }
    },

    moveSibling: (id, delta) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      if (!tab0) return;
      const structured = placementModeOf(tab0.ui.mode) === "structured";
      let changed = false;
      /* Un solo changeset (Deshacer real): reordena en el documento; en
       * Ordenado reacomoda con el esquema activo y en Libre intercambia las
       * posiciones (x,y) de los dos hermanos si no crea solapes nuevos. */
      const next = commitOp(
        (fresh) => {
          const out = moveSiblingNode(fresh, id, delta, { swapPositions: !structured });
          if (!out || out === fresh) return null;
          changed = true;
          return structured ? autoArrangeFor(tab0, out) : out;
        },
        { editingId: null },
      );
      if (next && changed) {
        const moved = nodeById(next, id);
        if (moved) get().ensureNodeOnScreen(moved.x, moved.y);
      }
    },

    setOutlineText: (text) => {
      const st0 = tabsState();
      const tab0 = activeTabOf(st0);
      if (!tab0) return;
      const fresh0 = docToMap(tab0.doc);
      const preview = applyOutlineText(fresh0, String(text ?? ""));
      if (preview === fresh0) return;
      const structured = placementModeOf(tab0.ui.mode) === "structured";
      const sel =
        tab0.selectionId && nodeById(preview, tab0.selectionId)
          ? tab0.selectionId
          : rootOf(preview)?.id ?? null;
      const next = commitOp(
        (fresh) => {
          const out = applyOutlineText(fresh, String(text ?? ""));
          if (out === fresh) return null;
          return structured ? autoArrangeFor(tab0, out) : out;
        },
        { coalesceKey: "outlineText", selectedId: sel, editingId: null },
      );
      /* Crear desde texto: en cuanto aparecen o cambian ítems, se recentra la
       * vista general (mismo encuadre que «Centrar mapa») para seguir viendo
       * todo el mapa con cada ajuste. Un texto equivalente (no-op) no recentra. */
      if (next) get().fitView();
    },

    navigateSelection: (dir) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const map = docToMap(tab.doc);
      const sel = (tab.selectionId ? nodeById(map, tab.selectionId) : null) ?? rootOf(map);
      if (!sel) return;
      if (dir === "right" && sel.collapsed === true) {
        get().setCollapsed(sel.id, false);
        return;
      }
      const target = navigateEnramadaNode(map, sel.id, dir);
      if (target) get().revealNode(target.id);
    },

    setTheme: (theme) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || !isEnramadaTheme(theme)) return;
      if (tab.doc.theme === theme) return;
      coalesce = null;
      commit({ ...tab.doc, theme }, {});
    },

    setBackdrop: (kind) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const clean = isEnramadaBackdrop(kind) && kind !== "none" ? kind : undefined;
      if ((tab.doc.backdrop ?? undefined) === clean) return;
      coalesce = null;
      const next = { ...tab.doc };
      if (clean) next.backdrop = clean;
      else delete next.backdrop;
      commit(next, {});
    },

    setCritters: (kind) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false || !isEnramadaCritters(kind)) return;
      if ((tab.doc.critters ?? "sober") === kind) return;
      coalesce = null;
      const next = { ...tab.doc };
      /* "sober" es el valor por defecto (ausente en el .enramada). */
      if (kind === "sober") delete next.critters;
      else next.critters = kind;
      commit(next, {});
    },

    setAmbient: (on) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const active = (tab.doc.ambient ?? "on") !== "off";
      if (active === on) return;
      coalesce = null;
      const next = { ...tab.doc };
      /* "on" es el valor por defecto (ausente en el .enramada); sólo se guarda "off". */
      if (on) delete next.ambient;
      else next.ambient = "off";
      commit(next, {});
    },

    setRules: (patch) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false || typeof patch !== "object" || patch === null) return;
      /* Fusión tolerante: sólo booleanos conocidos; los valores por defecto se
       * omiten (ausente = defecto), así el .enramada sólo guarda lo distinto. */
      const raw: Record<string, unknown> = { ...(cleanRules(tab.doc.rules) ?? {}) };
      for (const k of ["openBranchOnDone", "celebrate", "soundOnDone"] as const) {
        if (typeof patch[k] === "boolean") raw[k] = patch[k];
      }
      const rules = cleanRules(raw);
      if (sameRules(tab.doc.rules, rules)) return;
      coalesce = null;
      const next: EnramadaDoc = { ...tab.doc };
      if (rules) next.rules = rules;
      else delete next.rules;
      commit(next, {});
    },

    setMotion: (motion) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false || !isEnramadaMotion(motion)) return;
      const clean = cleanMotion(motion);
      if (cleanMotion(tab.doc.motion) === clean) return;
      coalesce = null;
      const next: EnramadaDoc = { ...tab.doc };
      if (clean) next.motion = clean;
      else delete next.motion;
      commit(next, {});
    },

    setShowScript: (script) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const clean = script ? cleanShowScript(script) ?? null : null;
      if (sameShowScript(tab.doc.show, clean)) return;
      coalesce = null;
      const next: EnramadaDoc = { ...tab.doc };
      if (clean) next.show = clean;
      else delete next.show;
      commit(next, {});
    },

    setAutoZoom: (on) => {
      const next = on === true;
      saveAutoZoom(next);
      set({ autoZoom: next });
      lastAutoZoomKey = "";
      if (!next) {
        cancelAutoZoomAnim();
        return;
      }
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const ids = selectedNodeIds(tab);
      if (ids.length > 0) triggerAutoZoom(tab.id, ids);
    },

    setNodeSpacing: (value) => {
      const next = cleanEnramadaSpacing(value);
      if (next === get().nodeSpacing) return;
      saveNodeSpacing(next);
      set({ nodeSpacing: next });
      const st = tabsState();
      const tab = activeTabOf(st);
      /* Sólo Ordenado reacomoda al instante; Estructurado y Libre aplican la
       * nueva separación la próxima vez que se pulse Recolocar o se cambie de
       * disposición. */
      if (!tab || placementModeOf(tab.ui.mode) !== "structured") return;
      const lay: EnramadaLayout = structuredLayoutOf(tab);
      commitOp((fresh) => coreRecolocar(fresh, lay, { all: true, spacing: next }), {
        coalesceKey: "spacing",
        editingId: null,
      });
    },

    setSeedViva: (on) => {
      const next = on === true;
      saveSeedViva(next);
      set({ seedViva: next });
    },

    setToolPanel: (panel) => {
      if (get().toolPanel === panel) return;
      /* Cambio de herramienta/panel: se limpia la arista seleccionada. */
      const st = tabsState();
      const tab = activeTabOf(st);
      if (tab && (tab.ui.edgeSelectionId || (tab.ui.multiEdgeSelection?.length ?? 0) > 0)) commitTabs(setTabEdgeSelection(st, tab.id, null));
      saveToolPanel(panel);
      set({ toolPanel: panel, panelFocus: null });
    },

    setActMode: (on) => {
      set({ actMode: on === true });
    },

    setSeedVivaSec: (sec) => {
      const clean = cleanSeedVivaSec(sec);
      saveSeedVivaSec(clean);
      set({ seedVivaSec: clean });
    },

    setEffectSound: (on) => {
      const next = on === true;
      saveEffectSound(next);
      set({ effectSound: next });
    },

    setNumbering: (on) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const active = tab.doc.numbering === true;
      if (active === on) return;
      coalesce = null;
      const next = { ...tab.doc };
      if (on) next.numbering = true;
      else {
        delete next.numbering;
        delete next.numberingConfig;
      }
      commit(next, {});
    },

    setNumberingConfig: (config) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const clean = cleanEnramadaNumberingConfig(config);
      const wasOn = tab.doc.numbering === true;
      const prevCfg = cleanEnramadaNumberingConfig(tab.doc.numberingConfig);
      if (clean) saveNumberingLast(clean);
      else if (prevCfg) saveNumberingLast(prevCfg);
      if (clean) {
        if (wasOn && JSON.stringify(prevCfg ?? null) === JSON.stringify(clean)) return;
      } else if (!wasOn && !tab.doc.numberingConfig) {
        return;
      }
      coalesce = null;
      const next = { ...tab.doc };
      if (clean) {
        next.numbering = true;
        next.numberingConfig = clean;
      } else {
        delete next.numbering;
        delete next.numberingConfig;
      }
      commit(next, {});
    },

    openNumberingDialog: () => {
      coalesce = null;
      set({ numberingDialogOpen: true, contextMenu: null });
    },

    closeNumberingDialog: () => set({ numberingDialogOpen: false }),

    toggleNumbering: () => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      if (tab.doc.numbering === true) {
        const eff = enramadaNumberingConfigOf(tab.doc);
        if (eff) saveNumberingLast(eff);
        get().setNumberingConfig(null);
        return;
      }
      const cfg =
        loadNumberingLast() ??
        cleanEnramadaNumberingConfig(tab.doc.numberingConfig) ??
        cleanEnramadaNumberingConfig(ENRAMADA_NUMBERING_DEFAULT_CONFIG) ??
        ENRAMADA_NUMBERING_DEFAULT_CONFIG;
      get().setNumberingConfig(cfg);
    },

    setDocTyping: (on) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      /* Tecleo activado por defecto (solo se apaga con typing:false explícito). */
      const active = tab.doc.typing !== false;
      if (active === on) return;
      coalesce = null;
      const next = { ...tab.doc, typing: on };
      commit(next, {});
    },

    setDocLook: (look) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const clean = cleanLook(look);
      if (cleanLook(tab.doc.look) === clean) return;
      coalesce = null;
      const next = { ...tab.doc };
      if (clean === "normal") delete next.look;
      else next.look = clean;
      commit(next, {});
    },

    setDocLookPaper: (paper) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const on = paper === true;
      if ((tab.doc.lookPaper === true) === on) return;
      coalesce = null;
      const next = { ...tab.doc };
      if (on) next.lookPaper = true;
      else delete next.lookPaper;
      commit(next, {});
    },

    setDocPresentCamera: (pref) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const clean = cleanPresentCamera(pref);
      if (samePresentCamera(tab.doc.presentCamera, clean)) return;
      coalesce = null;
      const next = { ...tab.doc };
      if (clean) next.presentCamera = clean;
      else delete next.presentCamera;
      commit(next, {});
    },

    setDocPresentTrazado: (mode) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const clean = cleanPresentTraceMode(mode);
      if (samePresentTraceMode(tab.doc.presentTrazado, clean)) return;
      coalesce = null;
      const next = { ...tab.doc };
      if (clean) next.presentTrazado = clean;
      else delete next.presentTrazado;
      commit(next, {});
    },

    setTimelineOverrides: (overrides) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const clean = cleanTimelineOverrides(overrides);
      if (sameDurationMap(cleanTimelineOverrides(tab.doc.timeline), clean)) return;
      coalesce = null;
      const next: EnramadaDoc = { ...tab.doc };
      if (Object.keys(clean).length > 0) next.timeline = clean;
      else delete next.timeline;
      commit(next, {});
    },

    setNodeDuration: (nodeId, ms) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const id = typeof nodeId === "string" ? nodeId.trim() : "";
      if (!id || id === "__proto__" || id === "constructor" || id === "prototype") return;
      const before = cleanTimelineOverrides(tab.doc.timeline);
      const nextOv: Record<string, number> = { ...before };
      if (ms === null) {
        if (!Object.prototype.hasOwnProperty.call(nextOv, id)) return;
        delete nextOv[id];
      } else {
        if (typeof ms !== "number" || !Number.isFinite(ms)) return;
        nextOv[id] = clampTimelineMs(ms);
      }
      if (sameDurationMap(before, nextOv)) return;
      coalesce = null;
      const next: EnramadaDoc = { ...tab.doc };
      if (Object.keys(nextOv).length > 0) next.timeline = nextOv;
      else delete next.timeline;
      commit(next, {});
    },

    setSeedVariant: () => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const map = docToMap(tab.doc);
      const next = reseedEnramada(map);
      if (next === map) return;
      coalesce = null;
      commit(withDocMap(tab.doc, next), {});
    },

    setSeed: (seed) => {
      commitOp((fresh) => setEnramadaSeed(fresh, seed));
    },

    setIntro: (intro, coalesceKey) => {
      /* Editar la intro no cambia la selección: sin nodo seleccionado la Ficha
         de Proyecto sigue abierta (no re-selecciona la raíz). */
      const st = tabsState();
      const tab = activeTabOf(st);
      const keepSel = tab ? tab.selectionId : null;
      if (intro != null) {
        commitOp((fresh) => coreSetEnramadaIntro(fresh, intro), {
          coalesceKey: coalesceKey ? `intro:${coalesceKey}` : undefined,
          selectedId: keepSel,
        });
        return;
      }
      /* Quitar la intro (null): `withDocMap` usa `doc.intro` como reserva cuando
         el mapa no la trae, así que aquí se edita el documento directamente. */
      if (!tab || !tab.doc.intro) return;
      const next: EnramadaDoc = { ...tab.doc };
      delete next.intro;
      commit(next, { coalesceKey: coalesceKey ? `intro:${coalesceKey}` : undefined, selectedId: keepSel });
    },

    setCard: (card, coalesceKey) => {
      if (card != null) {
        commitOp((fresh) => coreSetEnramadaCard(fresh, card), {
          coalesceKey: coalesceKey ? `card:${coalesceKey}` : undefined,
        });
        return;
      }
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || !tab.doc.card) return;
      const next: EnramadaDoc = { ...tab.doc };
      delete next.card;
      commit(next, { coalesceKey: coalesceKey ? `card:${coalesceKey}` : undefined });
    },

    // ------------------------------------------------------------ F2: layouts (recolocar)
    recolocar: (layout, all = false, rootId = null) => {
      const mode: EnramadaLayout = isEnramadaLayout(layout) ? layout : ENRAMADA_DEFAULT_LAYOUT;
      const branch = typeof rootId === "string" && rootId.length > 0 ? rootId : null;
      const tabNow = activeTabOf(tabsState());
      /* En Ordenado y Estructurado se recompone TODO siempre (sin fijados) al
       * pulsar Recolocar o elegir disposición: en Estructurado es el único
       * momento (además de entrar/abrir) en que la disposición reacomoda. */
      const recolMode = placementModeOf(tabNow?.ui.mode);
      const effAll = recolMode === "structured" || recolMode === "hybrid" ? true : all;
      let moved = 0;
      const next = commitOp(
        (fresh) => {
          const resolved = mode === "auto" ? autoLayoutForMap(fresh) : mode;
          const out = coreRecolocar(fresh, resolved, { all: effAll, rootId: branch, spacing: get().nodeSpacing, curveEdges: resolved !== "radial" });
          if (out === fresh) return null;
          if (branch) {
            moved = 0;
            for (let i = 0; i < fresh.nodes.length; i++) {
              const a = fresh.nodes[i];
              const b = out.nodes[i];
              if (a && b && (a.x !== b.x || a.y !== b.y)) moved++;
            }
          } else {
            moved = out.nodes.length;
          }
          return out;
        },
        { editingId: null },
      );
      const st = tabsState();
      const tabIdAfter = st.activeTabId;
      commitTabs(setTabUi(st, tabIdAfter, { layout: mode }));
      if (tabIdAfter) syncDocLayoutPrefs(tabIdAfter, mode, recolMode);
      if (next && moved > 0) {
        if (branch) {
          get().notify(tf(S().layout.movedBranch, { n: moved }));
        } else {
          get().fitView();
          get().notify(tf(effAll ? S().layout.movedAll : S().layout.moved, { n: moved }));
        }
      }
    },

    setLayoutChoice: (layout) => {
      if (!isEnramadaLayout(layout)) return;
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      /* Elegir disposición la aplica al instante también en modo Libre
       * (all=false: en Estructurado se fuerza todo; en Libre respeta fijados). */
      get().recolocar(layout, false);
    },

    setPlacementMode: (mode) => {
      const next = cleanPlacementMode(mode);
      if (!next) return;
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      if (placementModeOf(tab.ui.mode) === next) return;
      if (next === "structured" || next === "hybrid") {
        const lay = structuredLayoutOf(tab);
        commitTabs(setTabUi(st, tab.id, { mode: next, layout: lay }));
        /* Al entrar en Ordenado o Estructurado se aplica la disposición activa
         * UNA vez (un solo changeset con Deshacer real); después, en
         * Estructurado, las posiciones manuales mandan. */
        const arranged = commitOp(
          (fresh) => {
            const out = coreRecolocar(fresh, lay, { all: true, spacing: get().nodeSpacing });
            return out === fresh ? null : out;
          },
          { editingId: null },
        );
        syncDocLayoutPrefs(tab.id, lay, next);
        if (arranged) get().fitView();
        return;
      }
      /* Volver a Libre conserva las posiciones actuales. Si el mapa traía un
         trazado de Presentar forzado a Estructurado (p. ej. importaciones
         antiguas), Libre manda y se limpia el override. */
      if (tab.doc.presentTrazado === "structured") {
        const nextDoc = { ...tab.doc };
        delete nextDoc.presentTrazado;
        commit(nextDoc, {});
        const st2 = tabsState();
        const t2 = activeTabOf(st2);
        if (t2) commitTabs(setTabUi(st2, t2.id, { mode: next }));
        syncDocLayoutPrefs(tab.id, null, next);
        return;
      }
      commitTabs(setTabUi(st, tab.id, { mode: next }));
      syncDocLayoutPrefs(tab.id, null, next);
    },

    startReplay: () => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const frames = historyFrames(tab);
      set({ replayFrames: frames.length > 0 ? frames : [tab.doc], contextMenu: null, dialog: null });
    },

    closeReplay: () => set({ replayFrames: null }),

    openReview: () => set({ reviewOpen: true, contextMenu: null, dialog: null }),
    closeReview: () => set({ reviewOpen: false }),

    // ------------------------------------------------------------ F2: marcas y tareas
    setNodeIcon: (id, icon) => {
      commitOp((fresh) => coreSetNodeIcon(fresh, id, icon));
    },

    setNodeIconArt: (id, iconArt) => {
      commitOp((fresh) => coreSetNodeIconArt(fresh, id, iconArt));
    },

    setNodeColor: (id, color) => {
      /* Color propio: un color válido cancela `colorOptOut`; null quita el color propio. */
      commitOp((fresh) => coreSetNodeColorOwn(fresh as BranchColorMap, id, color) as EnramadaMap);
    },

    setNodeColorTheme: (id) => {
      commitOp((fresh) => coreSetNodeColorTheme(fresh as BranchColorMap, id) as EnramadaMap);
    },

    setNodeColorInherit: (id) => {
      commitOp((fresh) => coreSetNodeColorInherit(fresh as BranchColorMap, id) as EnramadaMap);
    },

    setColorCascade: (enabled) => {
      commitOp((fresh) => coreSetColorCascade(fresh as BranchColorMap, enabled === true) as EnramadaMap);
    },

    setShowOnlyKeywords: (enabled) => {
      commitOp((fresh) => {
        const cur = fresh.showOnlyKeywords === true;
        if (cur === (enabled === true)) return null;
        const next: EnramadaMap = { ...fresh };
        if (enabled === true) next.showOnlyKeywords = true;
        else delete next.showOnlyKeywords;
        return next;
      });
    },

    setNodeKeyword: (id, keyword) => {
      commitOp((fresh) => {
        const node = nodeById(fresh, id);
        if (!node) return null;
        const clean = cleanEnramadaKeyword(keyword) ?? "";
        if (clean === (node.keyword ?? "")) return null;
        const nextNode: EnramadaNode = { ...node };
        if (clean) nextNode.keyword = clean;
        else delete nextNode.keyword;
        return { ...fresh, nodes: fresh.nodes.map((n) => (n.id === id ? nextNode : n)) };
      });
    },

    applyClassicStyle: (layout) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return;
      const lay: EnramadaLayout | null = layout && isEnramadaLayout(layout) ? layout : null;
      const styleMode = placementModeOf(tab.ui.mode);
      const effAll = styleMode === "structured" || styleMode === "hybrid";
      let changed = false;
      const next = commitOp(
        (fresh) => {
          /* Estilo clásico: un color por rama principal + cascada + solo palabras clave. */
          let out = coreSetColorCascade(corePaintRootBranches(fresh as BranchColorMap), true) as EnramadaMap;
          if (out.showOnlyKeywords !== true) out = { ...out, showOnlyKeywords: true };
          if (lay) {
            const placed = coreRecolocar(out, lay, { all: effAll, spacing: get().nodeSpacing, curveEdges: lay !== "radial" });
            if (placed !== out) out = placed;
          }
          if (out === fresh) return null;
          changed = true;
          return out;
        },
        { editingId: null },
      );
      if (lay) {
        commitTabs(setTabUi(tabsState(), tab.id, { layout: lay }));
        syncDocLayoutPrefs(tab.id, lay, placementModeOf(tab.ui.mode));
      }
      if (changed && next) {
        if (lay) get().fitView();
        get().notify(S().classicStyle.applied);
      }
    },

    setNodeHref: (id, href) => {
      commitOp((fresh) => coreSetNodeHref(fresh, id, href));
    },

    setNodeMapFile: (id, mapFile) => {
      commitOp((fresh) => coreSetNodeMapFile(fresh, id, mapFile));
    },

    setNodeMapLabel: (id, mapLabel) => {
      commitOp((fresh) => coreSetNodeMapLabel(fresh, id, mapLabel));
    },

    setNodeAttachments: (id, attachments) => {
      commitOp((fresh) => coreSetNodeAttachments(fresh, id, attachments));
    },

    addNodeAttachment: (id, att) => {
      let added = false;
      commitOp((fresh) => {
        const out = coreAddNodeAttachment(fresh, id, att);
        if (out === fresh) return null;
        added = true;
        return out;
      });
      return added;
    },

    removeNodeAttachment: (id, attachmentId) => {
      commitOp((fresh) => coreRemoveNodeAttachment(fresh, id, attachmentId));
    },

    openLinkedMap: async (tabId, nodeId, opts) => {
      coalesce = null;
      const st0 = tabsState();
      const source = findTab(st0, tabId);
      if (!source) return false;
      const node = nodeById(docToMap(source.doc), nodeId);
      const rel = cleanEnramadaMapFile(node?.mapFile);
      if (!node || !rel) {
        get().notify(S().mapLink.missing, "error");
        return false;
      }
      /* Web: no hay rutas locales → se pide abrir el archivo enlazado (puede
       * estar guardado en el navegador o en disco con File System Access).
       * «Ventana nueva» y entornos sin DOM mantienen el aviso claro. */
      if (!isTauri()) {
        if (opts?.newWindow === true || typeof document === "undefined") {
          get().notify(S().mapLink.webUnsupported, "error");
          return false;
        }
        try {
          const opened = await openMapDialog();
          if (!opened) return false;
          const parsed = parseDoc(opened.content);
          if (parsed.life) get().adoptDocLife(parsed);
          get().openDoc(parsed, null, opened.name);
          rememberWebFileHandle(get().activeTabId, opened.handle);
          const label = typeof node.mapLabel === "string" && node.mapLabel.trim() ? node.mapLabel.trim() : opened.name;
          const cur = get();
          cur.notify(tf(STRINGS[cur.lang].mapLink.opened, { name: label }));
          return true;
        } catch (err) {
          const cur = get();
          const raw = err instanceof Error ? err.message : typeof err === "string" ? err : String(err);
          const detail =
            raw === "invalid-json"
              ? STRINGS[cur.lang].msgs.invalidJson
              : raw === "invalid-map"
                ? STRINGS[cur.lang].msgs.invalidMap
                : raw;
          cur.notify(tf(STRINGS[cur.lang].mapLink.openFailed, { err: detail }), "error");
          return false;
        }
      }
      const basePath = (source.filePath ?? "").trim();
      if (!basePath) {
        get().notify(S().mapLink.noBase, "error");
        return false;
      }
      const targetPath = resolveMapRelativePath(basePath, rel);
      if (!targetPath) {
        get().notify(S().mapLink.invalid, "error");
        return false;
      }
      const label = typeof node.mapLabel === "string" ? node.mapLabel.trim() : "";
      const fallbackTitle = S().tabs.untitled;
      /* «Abrir en ventana nueva» (Tauri): ventana propia con el mapa destino. */
      if (opts?.newWindow === true) {
        const winTitle = label || node.title || baseNameOf(targetPath);
        const ok = await openMapInNewWindow(targetPath, winTitle);
        const cur = get();
        if (ok) cur.notify(tf(STRINGS[cur.lang].mapLink.windowOpened, { name: winTitle }));
        else cur.notify(STRINGS[cur.lang].mapLink.windowFailed, "error");
        return ok;
      }
      const crumbsFrom = (base: TabCrumb[], destId: string): TabCrumb[] => {
        if (!label || base.length === 0) return base;
        const last = base[base.length - 1];
        if (last.tabId !== destId) return base;
        const cleanLabel = label.slice(0, 160);
        return last.title === cleanLabel ? base : [...base.slice(0, -1), { ...last, title: cleanLabel }];
      };
      const recordSource = (): void => {
        if (normalizePath(basePath) !== normalizePath(targetPath)) {
          pushNav({ path: basePath, tabId: source.id, title: source.title || baseNameOf(basePath) });
        }
      };
      const existing = findTabByPath(st0, targetPath);
      if (existing) {
        let next = activateTab(st0, existing.id);
        const destTitle = label || existing.title || baseNameOf(targetPath);
        const baseCrumbs =
          existing.crumbs && existing.crumbs.length > 0
            ? existing.crumbs
            : linkedCrumbs(source, existing.id, destTitle, fallbackTitle);
        const crumbs = crumbsFrom(baseCrumbs, existing.id);
        next = updateTab(next, existing.id, { crumbs });
        recordSource();
        pushNav({ path: targetPath, tabId: existing.id, title: existing.title || destTitle });
        commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
        get().notify(tf(S().mapLink.alreadyOpen, { name: existing.title || baseNameOf(targetPath) }));
        return true;
      }
      try {
        const text = await readMapRelative(basePath, rel);
        const parsed = parseDoc(text);
        if (parsed.life) get().adoptDocLife(parsed);
        const name = baseNameOf(targetPath);
        get().openDoc(parsed, targetPath, name);
        const st1 = tabsState();
        const dest = findTabByPath(st1, targetPath);
        if (dest) {
          const src = findTab(st1, tabId) ?? source;
          const destTitle = label || dest.title || name;
          const crumbs = crumbsFrom(linkedCrumbs(src, dest.id, destTitle, fallbackTitle), dest.id);
          recordSource();
          pushNav({ path: targetPath, tabId: dest.id, title: dest.title || destTitle });
          commitTabs(updateTab(st1, dest.id, { crumbs }), { contextMenu: null, pendingCloseTabId: null, preview: null });
        }
        void rememberRecentMap(targetPath, parsed.meta.title || name)
          .then((list) => get().setRecents(list))
          .catch(() => {});
        const cur = get();
        cur.notify(tf(STRINGS[cur.lang].mapLink.opened, { name }));
        return true;
      } catch (err) {
        const cur = get();
        const raw = err instanceof Error ? err.message : typeof err === "string" ? err : String(err);
        const detail =
          raw === "invalid-json"
            ? STRINGS[cur.lang].msgs.invalidJson
            : raw === "invalid-map"
              ? STRINGS[cur.lang].msgs.invalidMap
              : raw;
        cur.notify(tf(STRINGS[cur.lang].mapLink.openFailed, { err: detail }), "error");
        return false;
      }
    },

    recordNav: (entry) => {
      pushNav(entry);
    },

    openNavTab: (tabId) => {
      const st = tabsState();
      const target = findTab(st, tabId);
      if (!target) return false;
      coalesce = null;
      const next = activateTab(st, tabId);
      if (target.filePath) {
        pushNav({ path: target.filePath, tabId: target.id, title: target.title || baseNameOf(target.filePath) });
      }
      commitTabs(next, { contextMenu: null, pendingCloseTabId: null, preview: null });
      return true;
    },

    navigateBack: async () => {
      const index = get().navIndex;
      if (index <= 0) return false;
      return navigateTo(index - 1);
    },

    navigateForward: async () => {
      const hist = navState();
      if (hist.index < 0 || hist.index >= hist.entries.length - 1) return false;
      return navigateTo(hist.index + 1);
    },

    setNodeImage: (id, image) => {
      commitOp((fresh) => coreSetNodeImage(fresh, id, image));
    },

    setNodeTask: (id, patch, coalesceKey) => {
      commitOp(
        (fresh) => {
          const before = nodeById(fresh, id)?.task ?? null;
          let out = coreSetNodeTask(fresh, id, patch);
          if (out === fresh) return out;
          const res = evaluateTaskRules(before, nodeById(out, id)?.task ?? null, { rules: fresh.rules });
          if (res.completed) {
            /* Regla «abrir rama»: desplegar ancestros y el propio nodo si estaban plegados. */
            if (res.openBranch) out = openBranchIn(out, id);
          }
          return out;
        },
        {
          coalesceKey: coalesceKey ? `task:${id}:${coalesceKey}` : undefined,
        },
      );
    },

    setNodeRole: (id, role) => {
      commitOp((fresh) => coreSetNodeRole(fresh, id, role));
    },

    setNodeCommerce: (id, commerce, coalesceKey) => {
      commitOp(
        (fresh) => coreSetNodeCommerce(fresh, id, commerce),
        { coalesceKey: coalesceKey ? `commerce:${id}:${coalesceKey}` : undefined },
      );
    },

    setNodeSmartArt: (id, smartArt, coalesceKey) => {
      const tab = activeTabOf(tabsState());
      commitOp(
        (fresh) => {
          const out = coreSetNodeSmartArt(fresh, id, smartArt);
          if (out === fresh) return null;
          return smartArt && tab ? fitPanelBox(tab, out, id) : out;
        },
        { coalesceKey: coalesceKey ? `smartart:${id}:${coalesceKey}` : undefined },
      );
    },

    setNodeTablero: (id, tablero, coalesceKey) => {
      const tab = activeTabOf(tabsState());
      commitOp(
        (fresh) => {
          const out = coreSetNodeTablero(fresh, id, tablero);
          if (out === fresh) return null;
          if (!tab) return out;
          return tablero ? fitPanelBox(tab, out, id) : out;
        },
        { coalesceKey: coalesceKey ? `tablero:${id}:${coalesceKey}` : undefined },
      );
    },

    setNodeContent: (id, blocks, coalesceKey) => {
      commitOp((fresh) => coreSetNodeContent(fresh, id, blocks), {
        coalesceKey: coalesceKey ? `content:${id}:${coalesceKey}` : undefined,
      });
    },

    setNodeEffect: (id, effect) => {
      commitOp((fresh) => coreSetNodeEffect(fresh, id, effect));
    },

    setNodeEffectMs: (id, ms, coalesceKey) => {
      commitOp(
        (fresh) => coreSetNodeEffectMs(fresh, id, ms),
        { coalesceKey: coalesceKey ? `effectms:${id}:${coalesceKey}` : undefined },
      );
    },

    applyAutoEffects: (opts) => {
      let count = 0;
      commitOp((fresh) => {
        const res = coreApplyAutoEffects(fresh, opts);
        count = res.assigned;
        return res.map;
      });
      if (count > 0) get().notify(tf(S().autoFx.applied, { n: count }));
      return count;
    },

    clearEffectsInScope: (opts) => {
      let cleared = 0;
      commitOp((fresh) => {
        const res = coreClearAutoEffects(fresh, opts);
        cleared = res.cleared;
        return res.map;
      });
      if (cleared > 0) get().notify(tf(S().autoFx.cleared, { n: cleared }));
      return cleared;
    },

    setWorld: (world) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      if (world && !isEnramadaWorld(world)) return;
      const next: EnramadaDoc = { ...tab.doc };
      if (world) {
        next.theme = world;
        const bd = WORLD_BACKDROP[world];
        if (bd && bd !== "none") next.backdrop = bd;
        next.critters = WORLD_CRITTERS[world];
      } else if (isEnramadaWorld(tab.doc.theme)) {
        next.theme = "neon";
      } else {
        return;
      }
      coalesce = null;
      commit(next, {});
    },

    applySmartArtTemplate: (layout, opts = {}) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return null;
      const map = docToMap(tab.doc);
      const root = rootOf(map);
      const multiSel = tab.ui.multiSelection;
      const sel: string[] = multiSel && multiSel.length > 0
        ? multiSel.slice()
        : tab.selectionId
          ? [tab.selectionId]
          : [];
      const targetId = opts.targetId ?? null;
      const lang = get().lang;
      let outId: string | null = null;
      const itemOf = (n: EnramadaNode) => {
        const it: { text: string; sub?: string } = { text: n.title.replace(/\s+/g, " ").trim().slice(0, 48) || "Idea" };
        const sub = (n.note ?? "").replace(/\s+/g, " ").trim().slice(0, 64);
        if (sub) it.sub = sub;
        return it;
      };
      /* Actividad interactiva nueva: 1 reto de ejemplo editable (no los 3 de
       * la galería), con sus ítems-resumen derivados. */
      const newActivityArt = (finish: SmartArt["finish"] = "vivo"): SmartArt => {
        const act = starterSmartArtActivity(lang);
        return { layout: "activity", finish, items: activitySummaryItems(act, lang), activity: act };
      };
      const finishArt = (next: EnramadaMap, id: string): EnramadaMap => fitPanelBox(tab, next, id);
      commitOp((fresh) => {
        /* Alta desde minibarra/menú ⋯: SIEMPRE hijo nuevo del padre con ejemplo
         * sembrado, en UN changeset, sin tocar ni convertir al padre. */
        if (opts.createUnder) {
          const parent = nodeById(fresh, opts.createUnder) ?? root ?? fresh.nodes[0];
          if (!parent) return null;
          const ex = smartArtExampleFor(layout, lang);
          const res = coreAddChildNode(fresh, parent.id, { title: ex.title || "SmartArt", style: "card" });
          if (!res) return null;
          const added = res.nodes[res.nodes.length - 1];
          outId = added.id;
          const art: SmartArt = layout === "activity" ? newActivityArt() : { layout, finish: "vivo", items: ex.items.map((it) => ({ ...it })) };
          return finishArt({
            ...res,
            nodes: res.nodes.map((n) => (n.id === added.id ? { ...n, smartArt: art } : n)),
          }, added.id);
        }
        /* Cambiar plantilla a un SmartArt existente conserva sus ítems; si el
         * nodo aún no era SmartArt, elegir plantilla lo convierte igual que el
         * botón «Convertir». */
        if (targetId) {
          const n = nodeById(fresh, targetId);
          if (!n) return null;
          outId = targetId;
          if (n.smartArt) {
            if (n.smartArt.layout === layout) return null;
            if (layout === "activity") {
              const act = n.smartArt.activity ?? starterSmartArtActivity(lang);
              const next: SmartArt = { ...n.smartArt, layout, items: activitySummaryItems(act, lang), activity: act };
              return finishArt({ ...fresh, nodes: fresh.nodes.map((x) => (x.id === targetId ? { ...x, smartArt: next } : x)) }, targetId);
            }
            return finishArt({
              ...fresh,
              nodes: fresh.nodes.map((x) => (x.id === targetId ? { ...x, smartArt: { ...n.smartArt!, layout } } : x)),
            }, targetId);
          }
          const kids = childrenOf(fresh, n.id);
          const art: SmartArt = layout === "activity"
            ? newActivityArt()
            : {
                layout,
                finish: "vivo",
                items: kids.length > 0
                  ? kids.slice(0, 8).map(itemOf)
                  : smartArtExampleFor(layout, lang).items.map((it) => ({ ...it })),
              };
          return finishArt({
            ...fresh,
            nodes: fresh.nodes.map((x) => (x.id === targetId ? { ...x, smartArt: art } : x)),
          }, targetId);
        }
        const selNodes = sel.map((id) => nodeById(map, id)).filter((n): n is EnramadaNode => !!n);
        if (selNodes.length >= 2) {
          /* Selección múltiple → nuevo bloque SmartArt con esos nodos como ítems. */
          const picks = selNodes.slice(0, 8);
          const parent = root ?? picks[0];
          const title = (picks[0]?.title || "SmartArt").slice(0, 48);
          const res = coreAddChildNode(fresh, parent.id, { title, style: "card" });
          if (!res) return null;
          const added = res.nodes[res.nodes.length - 1];
          outId = added.id;
          let maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const p of picks) {
            const b = enramadaNodeBox(p, p === root);
            maxX = Math.max(maxX, b.x + b.w);
            minY = Math.min(minY, b.y);
            maxY = Math.max(maxY, b.y + b.h);
          }
          const nx = Math.round(maxX + 250);
          const ny = Math.round((minY + maxY) / 2);
          const art: SmartArt = layout === "activity" ? newActivityArt() : { layout, finish: "vivo", items: picks.map(itemOf) };
          return finishArt({
            ...res,
            nodes: res.nodes.map((n) => (n.id === added.id ? { ...n, x: nx, y: ny, smartArt: art } : n)),
          }, added.id);
        }
        if (selNodes.length === 1) {
          /* Convertir el nodo seleccionado: hijos directos como ítems; si no hay, ejemplo. */
          const n = selNodes[0];
          outId = n.id;
          const kids = childrenOf(fresh, n.id);
          const art: SmartArt = layout === "activity"
            ? newActivityArt()
            : {
                layout,
                finish: "vivo",
                items: kids.length > 0
                  ? kids.slice(0, 8).map(itemOf)
                  : smartArtExampleFor(layout, lang).items.map((it) => ({ ...it })),
              };
          return finishArt({
            ...fresh,
            nodes: fresh.nodes.map((x) => (x.id === n.id ? { ...x, smartArt: art } : x)),
          }, n.id);
        }
        /* Sin selección → nuevo hijo SmartArt de la raíz con ítems de ejemplo. */
        const parent = root ?? fresh.nodes[0];
        if (!parent) return null;
        const ex = smartArtExampleFor(layout, lang);
        const res = coreAddChildNode(fresh, parent.id, { title: ex.title || "SmartArt", style: "card" });
        if (!res) return null;
        const added = res.nodes[res.nodes.length - 1];
        outId = added.id;
        const art: SmartArt = layout === "activity" ? newActivityArt() : { layout, finish: "vivo", items: ex.items.map((it) => ({ ...it })) };
        return finishArt({
          ...res,
          nodes: res.nodes.map((n) => (n.id === added.id ? { ...n, smartArt: art } : n)),
        }, added.id);
      });
      if (outId) {
        get().select(outId);
        const t2 = activeTabOf(tabsState());
        const n2 = t2 ? nodeById(docToMap(t2.doc), outId) : null;
        if (n2) get().ensureNodeOnScreen(n2.x, n2.y);
      }
      return outId;
    },

    resizeSmartArt: (id, x, y, w, h) => {
      const W = Math.round(Math.min(1600, Math.max(240, Number.isFinite(w) ? w : 430)));
      const H = Math.round(Math.min(1000, Math.max(150, Number.isFinite(h) ? h : 266)));
      const X = Number.isFinite(x) ? Math.round(x * 10) / 10 : 0;
      const Y = Number.isFinite(y) ? Math.round(y * 10) / 10 : 0;
      commitOp((fresh) => {
        const n = nodeById(fresh, id);
        if (!n || !n.smartArt) return null;
        if (n.x === X && n.y === Y && n.smartArt.w === W && n.smartArt.h === H && n.boxWidth == null && n.boxHeight == null) return null;
        const res = {
          ...fresh,
          nodes: fresh.nodes.map((it) => {
            if (it.id !== id || !it.smartArt) return it;
            /* Los tiradores SmartArt fijan w/h propios: sueltan un `boxWidth`/
             * `boxHeight` anterior para que el último gesto (el que el usuario
             * arrastra) mande. */
            const next: EnramadaNode = { ...it, x: X, y: Y, smartArt: { ...it.smartArt, w: W, h: H } };
            delete next.boxWidth;
            delete next.boxHeight;
            return next;
          }),
        };
        const tab = activeTabOf(tabsState());
        return tab ? fitPanelBox(tab, res, id) : res;
      });
    },

    applyTableroTemplate: (tipo, opts = {}) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return null;
      const map = docToMap(tab.doc);
      const root = rootOf(map);
      const multiSel = tab.ui.multiSelection;
      const sel: string[] = multiSel && multiSel.length > 0
        ? multiSel.slice()
        : tab.selectionId
          ? [tab.selectionId]
          : [];
      const targetId = opts.targetId ?? null;
      const lang = get().lang;
      const recipeTitle = TABLERO_LABELS[tipo];
      const titleFor = cxT(lang, recipeTitle.es, recipeTitle.en, recipeTitle.pt, recipeTitle.fr, recipeTitle.de);
      const buildFrom = (seeds: EnramadaNode[]): Tablero => {
        const texts: string[] = [];
        for (const n of seeds) {
          const t = (n.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
          if (t) texts.push(t);
        }
        if (tableroEsRejilla(tipo)) {
          if ((tipo === "comparador" || tipo === "decision") && texts.length >= 2) return defaultTablero(tipo, texts.slice(0, 10), lang);
          const base = emptyTablero(tipo);
          const cols = texts.slice(0, TABLERO_MAX_COLUMNAS).map((texto, i) => ({ id: `c${i + 1}`, texto }));
          if (cols.length > 0) {
            const rows = base.filas.map((f) => {
              const celdas: Record<string, { texto?: string; valor?: number; marca?: "si" | "no" | "parcial" | "na" }> = {};
              for (const c of cols) {
                if (tipo === "comparador") celdas[c.id] = { marca: "na" };
                else if (tipo === "decision") celdas[c.id] = { valor: 5 };
                else celdas[c.id] = { texto: "—" };
              }
              return { ...f, celdas };
            });
            return cleanTablero({ ...base, columnas: cols, filas: rows }) ?? base;
          }
          return texts.length > 0 ? (cleanTablero({ ...base, filas: texts.slice(0, TABLERO_MAX_FILAS).map((texto, i) => ({ ...base.filas[0], id: `r${i + 1}`, texto })) }) ?? base) : defaultTablero(tipo, [], lang);
        }
        if (texts.length === 0) return defaultTablero(tipo, [], lang);
        const base = emptyTablero(tipo);
        const rows = texts.slice(0, TABLERO_MAX_FILAS).map((texto, i) => {
          const row: { id: string; texto: string; lado?: "pro" | "contra"; grupo?: "f" | "d" | "o" | "a"; estado?: "pendiente" } = { id: `r${i + 1}`, texto };
          if (tipo === "pros") row.lado = "pro";
          else if (tipo === "foda") row.grupo = (["f", "d", "o", "a"] as const)[i % 4];
          else row.estado = "pendiente";
          return row;
        });
        return cleanTablero({ ...base, filas: rows }) ?? base;
      };
      let outId: string | null = null;
      const finishBoard = (next: EnramadaMap, id: string): EnramadaMap => fitPanelBox(tab, next, id);
      commitOp((fresh) => {
        if (opts.createUnder) {
          const parent = nodeById(fresh, opts.createUnder) ?? root ?? fresh.nodes[0];
          if (!parent) return null;
          const res = coreAddChildNode(fresh, parent.id, { title: titleFor, style: "card" });
          if (!res) return null;
          const added = res.nodes[res.nodes.length - 1];
          outId = added.id;
          const nextTab = defaultTablero(tipo, [], lang);
          return finishBoard({
            ...res,
            nodes: res.nodes.map((n) => (n.id === added.id ? { ...n, tablero: nextTab } : n)),
          }, added.id);
        }
        if (targetId) {
          const n = nodeById(fresh, targetId);
          if (!n) return null;
          outId = targetId;
          if (n.tablero) {
            if (n.tablero.tipo === tipo) return null;
            const next = tableroConvertir(n.tablero, tipo);
            return finishBoard({ ...fresh, nodes: fresh.nodes.map((x) => (x.id === targetId ? { ...x, tablero: next } : x)) }, targetId);
          }
          const kids = childrenOf(fresh, n.id);
          const nextTab = buildFrom(kids);
          return finishBoard({ ...fresh, nodes: fresh.nodes.map((x) => (x.id === targetId ? { ...x, tablero: nextTab } : x)) }, targetId);
        }
        const selNodes = sel.map((id) => nodeById(map, id)).filter((n): n is EnramadaNode => !!n);
        if (selNodes.length >= 2) {
          const picks = selNodes.slice(0, 10);
          const parent = root ?? picks[0];
          const res = coreAddChildNode(fresh, parent.id, { title: titleFor, style: "card" });
          if (!res) return null;
          const added = res.nodes[res.nodes.length - 1];
          outId = added.id;
          let maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const p of picks) {
            const b = enramadaNodeBox(p, p === root);
            maxX = Math.max(maxX, b.x + b.w);
            minY = Math.min(minY, b.y);
            maxY = Math.max(maxY, b.y + b.h);
          }
          const nx = Math.round(maxX + 250);
          const ny = Math.round((minY + maxY) / 2);
          const nextTab = buildFrom(picks);
          return finishBoard({
            ...res,
            nodes: res.nodes.map((n) => (n.id === added.id ? { ...n, x: nx, y: ny, tablero: nextTab } : n)),
          }, added.id);
        }
        if (selNodes.length === 1) {
          const n = selNodes[0];
          outId = n.id;
          if (n.tablero) {
            if (n.tablero.tipo === tipo) return null;
            const next = tableroConvertir(n.tablero, tipo);
            return finishBoard({ ...fresh, nodes: fresh.nodes.map((x) => (x.id === n.id ? { ...x, tablero: next } : x)) }, n.id);
          }
          const nextTab = buildFrom(childrenOf(fresh, n.id));
          return finishBoard({ ...fresh, nodes: fresh.nodes.map((x) => (x.id === n.id ? { ...x, tablero: nextTab } : x)) }, n.id);
        }
        const parent = root ?? fresh.nodes[0];
        if (!parent) return null;
        const res = coreAddChildNode(fresh, parent.id, { title: titleFor, style: "card" });
        if (!res) return null;
        const added = res.nodes[res.nodes.length - 1];
        outId = added.id;
        const nextTab = defaultTablero(tipo, [], lang);
        return finishBoard({
          ...res,
          nodes: res.nodes.map((n) => (n.id === added.id ? { ...n, tablero: nextTab } : n)),
        }, added.id);
      });
      if (outId) {
        get().select(outId);
        const t2 = activeTabOf(tabsState());
        const n2 = t2 ? nodeById(docToMap(t2.doc), outId) : null;
        if (n2) get().ensureNodeOnScreen(n2.x, n2.y);
      }
      return outId;
    },

    resizeTablero: (id, x, y, w, h) => {
      const W = Math.round(Math.min(1600, Math.max(320, Number.isFinite(w) ? w : 720)));
      const H = Math.round(Math.min(1100, Math.max(200, Number.isFinite(h) ? h : 460)));
      const X = Number.isFinite(x) ? Math.round(x * 10) / 10 : 0;
      const Y = Number.isFinite(y) ? Math.round(y * 10) / 10 : 0;
      const tab = activeTabOf(tabsState());
      commitOp((fresh) => {
        const n = nodeById(fresh, id);
        if (!n || !n.tablero) return null;
        if (n.x === X && n.y === Y && n.tablero.w === W && n.tablero.h === H && n.boxWidth == null && n.boxHeight == null) return null;
        const res = {
          ...fresh,
          nodes: fresh.nodes.map((it) => {
            if (it.id !== id || !it.tablero) return it;
            const next: EnramadaNode = { ...it, x: X, y: Y, tablero: { ...it.tablero, w: W, h: H } };
            delete next.boxWidth;
            delete next.boxHeight;
            return next;
          }),
        };
        return tab ? fitPanelBox(tab, res, id) : res;
      });
    },

    applyEmphasis: (emphasis, branch = false) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return 0;
      const multiSel = tab.ui.multiSelection;
      const sel: string[] = multiSel && multiSel.length > 0
        ? multiSel.slice()
        : tab.selectionId
          ? [tab.selectionId]
          : [];
      if (sel.length === 0) return 0;
      const map = docToMap(tab.doc);
      const ids = new Set<string>();
      if (branch) {
        /* Énfasis hacia abajo: solo hijos/descendencia, sin el nodo seleccionado. */
        for (const id of sel) for (const sid of subtreeIds(map, id)) if (sid !== id) ids.add(sid);
      } else {
        for (const id of sel) if (nodeById(map, id)) ids.add(id);
      }
      if (ids.size === 0) return 0;
      commitOp((fresh) => coreSetNodeEmphasis(fresh, Array.from(ids), emphasis));
      return ids.size;
    },

    groupSelected: () => createGroupContour(false),

    groupContour: (includeDescendants = false) => createGroupContour(includeDescendants === true),

    ungroupSelected: () => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return false;
      const map = docToMap(tab.doc);
      const multiSel = tab.ui.multiSelection;
      const sel: string[] = multiSel && multiSel.length > 0
        ? multiSel.slice()
        : tab.selectionId
          ? [tab.selectionId]
          : [];
      if (sel.length === 0) return false;
      const clusters = new Set<string>();
      for (const id of sel) {
        const n = nodeById(map, id);
        if (n?.cluster) clusters.add(n.cluster);
        if (map.nodes.some((x) => x.cluster === id)) clusters.add(id);
      }
      if (clusters.size === 0) return false;
      commitOp((fresh) => {
        let out = coreSetNodeCluster(fresh, sel, null);
        const alive = new Set(out.nodes.map((n) => n.cluster).filter((c): c is string => !!c));
        for (const gid of clusters) if (!alive.has(gid)) out = coreRemoveGroup(out, gid);
        return out;
      });
      return true;
    },

    updateGroup: (groupId, patch) => {
      commitOp((fresh) => {
        const cur = (fresh.groups ?? []).find((g) => g.id === groupId) ?? {
          id: groupId,
          label: nodeById(fresh, groupId)?.title?.slice(0, 60) || "Grupo",
        };
        const next = { ...cur, ...patch, id: groupId };
        return coreSetGroupMeta(fresh, next);
      });
    },

    toggleGroupCollapsed: (groupId) => {
      commitOp((fresh) => coreToggleGroupCollapsed(fresh, groupId));
    },

    addSelectionToGroup: (groupId) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return false;
      const map = docToMap(tab.doc);
      const multiSel = tab.ui.multiSelection;
      const sel: string[] = multiSel && multiSel.length > 0
        ? multiSel.slice()
        : tab.selectionId
          ? [tab.selectionId]
          : [];
      const ids = sel.filter((id) => !!nodeById(map, id));
      if (ids.length === 0) return false;
      commitOp((fresh) => coreSetNodeCluster(fresh, ids, groupId));
      return true;
    },

    dissolveGroup: (groupId) => {
      commitOp((fresh) => coreRemoveGroup(fresh, groupId));
    },

    reorganizarEscena: (layout) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const mode: EnramadaLayout = layout && isEnramadaLayout(layout)
        ? layout
        : isEnramadaLayout(tab.ui.layout)
          ? tab.ui.layout
          : ENRAMADA_DEFAULT_LAYOUT;
      const air = 1.12;
      const changed = commitOp((fresh) => {
        const out = coreRecolocar(fresh, mode, { all: true, spacing: get().nodeSpacing });
        const root = rootOf(out);
        if (!root) return null;
        const moved = out.nodes.map((n) => {
          if (n.id === root.id) return n;
          return {
            ...n,
            x: Math.round((root.x + (n.x - root.x) * air) * 10) / 10,
            y: Math.round((root.y + (n.y - root.y) * air) * 10) / 10,
          };
        });
        return { ...out, nodes: moved };
      });
      if (changed) {
        get().fitView();
        get().notify(S().msgs.staged);
      }
    },

    togglePinned: (id) => {
      commitOp((fresh) => {
        const n = nodeById(fresh, id);
        if (!n) return null;
        return coreSetNodePinned(fresh, id, n.pinned !== true);
      });
    },

    setTaskFilter: (filter) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const clean: EnramadaTaskFilter = {
        status: filter.status && filter.status.length > 0 ? filter.status : "",
        priority: filter.priority && filter.priority.length > 0 ? filter.priority : "",
      };
      commitTabs(setTabUi(st, tab.id, { taskFilter: clean }));
    },

    pasteList: (text, parentId) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return 0;
      const map = docToMap(tab.doc);
      const target =
        (parentId ? nodeById(map, parentId) : null) ??
        (tab.selectionId ? nodeById(map, tab.selectionId) : null) ??
        rootOf(map);
      if (!target) return 0;
      let added = 0;
      let ids: string[] = [];
      const next = commitOp(
        (fresh) => {
          const res = pasteOutlineIntoMap(fresh, target.id, text);
          if (!res) return null;
          added = res.added;
          ids = res.ids;
          return autoArrangeFor(tab, res.map);
        },
        { editingId: null },
      );
      if (!next || added === 0 || ids.length === 0) {
        get().notify(S().paste.empty, "error");
        return 0;
      }
      const st2 = tabsState();
      commitTabs(setTabSelection(st2, st2.activeTabId, ids[0]));
      const full = next.nodes.length >= MAX_NODES;
      get().notify(
        full
          ? tf(S().paste.limit, { n: added })
          : tf(S().paste.added, { n: added, target: target.title }),
      );
      return added;
    },

    createMapFromPastedOutline: (text) => {
      let imported: ReturnType<typeof importPastedOutline> | null = null;
      try {
        imported = importPastedOutline(text);
      } catch (err) {
        if (err instanceof ImportFileError) {
          return {
            ok: false,
            error: err.code,
            ...(err.count !== undefined ? { count: err.count } : {}),
            ...(err.limit !== undefined ? { limit: err.limit } : {}),
          };
        }
        return { ok: false, error: "invalid-text" as ImportFileErrorCode };
      }
      if (!imported) return { ok: false, error: "invalid-text" as ImportFileErrorCode };
      const opened = get().openDoc(imported.doc, null, null, {
        mode: "structured",
        layout: IMPORT_FILE_DRESS.layout,
      });
      if (opened === "blocked") return { ok: false, error: "blocked" as const };
      trackMapGenerated("editor-import");
      const cur = get();
      cur.notify(tf(STRINGS[cur.lang].msgs.imported, { name: imported.rootTitle, n: imported.nodes }));
      return { ok: true, nodes: imported.nodes, title: imported.rootTitle };
    },

    copySubtree: (id) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab || false) return false;
      const map = docToMap(tab.doc);
      const targetId = id ?? tab.selectionId;
      const snap = copySubtreeSnapshot(map, targetId);
      if (!snap || snap.nodes.length === 0) {
        get().notify(S().msgs.copiedNothing, "error");
        return false;
      }
      const clip: SubtreeClipboard = {
        nodes: snap.nodes,
        sourceTabTitle: tab.title || S().tabs.untitled,
        rootTitle: snap.rootTitle,
      };
      set({ subtreeClipboard: clip });
      get().notify(tf(S().clipboard.copied, { title: clip.rootTitle, n: clip.nodes.length }));
      return true;
    },

    pasteSubtree: (targetId, asSibling) => {
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return 0;
      const clip = s.subtreeClipboard;
      if (!clip || clip.nodes.length === 0) {
        get().notify(S().clipboard.empty, "error");
        return 0;
      }
      const map = docToMap(tab.doc);
      const target =
        (targetId ? nodeById(map, targetId) : null) ??
        (tab.selectionId ? nodeById(map, tab.selectionId) : null) ??
        rootOf(map);
      if (!target) return 0;
      if (map.nodes.length + clip.nodes.length > MAX_NODES) {
        notifyLimit();
        return 0;
      }
      let createdId: string | null = null;
      let added = 0;
      let sibling = false;
      /* Un solo changeset (Deshacer real): pega el subárbol con ids frescos y,
       * en modo Ordenado, recoloca con el esquema activo. */
      const next = commitOp(
        (fresh) => {
          const res = pasteSubtreeAction(fresh, clip, target.id, { asSibling: asSibling === true });
          if (!res) return null;
          createdId = res.id;
          added = res.added;
          sibling = res.asSibling;
          return autoArrangeFor(tab, res.map);
        },
        { editingId: null },
      );
      if (!next || !createdId) return 0;
      const st2 = tabsState();
      commitTabs(setTabSelection(st2, st2.activeTabId, createdId));
      const created = nodeById(next, createdId);
      if (created) get().ensureNodeOnScreen(created.x, created.y);
      get().notify(
        tf(sibling ? S().clipboard.pastedSibling : S().clipboard.pasted, { n: added, target: target.title }),
      );
      return added;
    },

    requestSearchFocus: () => set((s) => ({ focusSearchTick: s.focusSearchTick + 1 })),

    // ------------------------------------------------------------ vista
    setStageSize: (w, h) => {
      const s = get();
      if (s.stageW === w && s.stageH === h) return;
      set({ stageW: w, stageH: h });
    },

    zoomAt: (factor, cx, cy) => {
      cancelAutoZoomAnim();
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const { zoom, panX, panY } = tab.viewport;
      const z = clampZoom(zoom * factor);
      if (z === zoom) return;
      const ox = cx ?? s.stageW / 2;
      const oy = cy ?? s.stageH / 2;
      const wx = (ox - s.stageW / 2 - panX) / zoom;
      const wy = (oy - s.stageH / 2 - panY) / zoom;
      commitTabs(
        setTabViewport(st, tab.id, {
          zoom: z,
          panX: ox - s.stageW / 2 - wx * z,
          panY: oy - s.stageH / 2 - wy * z,
          fitPending: false,
        }),
      );
    },

    zoomIn: () => get().zoomAt(1.15),
    zoomOut: () => get().zoomAt(1 / 1.15),
    resetZoom: () => {
      cancelAutoZoomAnim();
      patchViewport({ zoom: 1, panX: 0, panY: 0, fitPending: false });
    },

    fitView: (opts) => {
      cancelAutoZoomAnim();
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return null;
      const map = docToMap(tab.doc);
      const vis = visibleNodes(map);
      if (!vis.length || s.stageW < 80 || s.stageH < 80) {
        patchViewport({ zoom: 1, panX: 0, panY: 0, fitPending: false });
        return null;
      }
      /* Visualizador (`?pub=`/demo/embed): encuadre al área segura real. */
      if (opts) {
        const target = autoZoomFitSafe(map, s.stageW, s.stageH, opts);
        if (!target) return null;
        const vp = { zoom: clampZoom(target.zoom), panX: target.panX, panY: target.panY };
        commitTabs(setTabViewport(st, tab.id, { ...vp, fitPending: false }));
        return vp;
      }
      const root = rootOf(map);
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const node of vis) {
        const box = enramadaNodeBox(node, node === root);
        minX = Math.min(minX, box.x);
        maxX = Math.max(maxX, box.x + box.w);
        minY = Math.min(minY, box.y);
        maxY = Math.max(maxY, box.y + box.h);
      }
      const pad = 44;
      const bw = Math.max(120, maxX - minX);
      const bh = Math.max(100, maxY - minY);
      const availW = Math.max(160, s.stageW - pad * 2);
      const availH = Math.max(160, s.stageH - pad * 2 - 70); // hueco para el HUD inferior
      const zoom = clampZoom(Math.min(availW / bw, availH / bh, 1.15));
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const vp = { zoom, panX: -cx * zoom, panY: -cy * zoom - 16 };
      commitTabs(
        setTabViewport(st, tab.id, {
          ...vp,
          fitPending: false,
        }),
      );
      return vp;
    },

    setPan: (x, y) => {
      cancelAutoZoomAnim();
      patchViewport({ panX: x, panY: y, fitPending: false });
    },

    setView: (zoom, panX, panY) => {
      cancelAutoZoomAnim();
      patchViewport({ zoom: clampZoom(zoom), panX, panY, fitPending: false });
    },

    // ------------------------------------------------------------ cromo
    toggleOutline: () => {
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const open = !tab.ui.outlineOpen;
      const narrow = typeof window !== "undefined" && window.innerWidth < 900;
      // En estrecho las hojas no se pisan entre sí y no pisan las prefs de escritorio.
      const insp = narrow && open ? false : tab.ui.inspectorOpen;
      const prefs: Prefs = { ...s.prefs };
      if (!narrow) {
        prefs.outlineOpen = open;
        prefs.inspectorOpen = insp;
        savePrefs(prefs);
      }
      /* «Esquema» abre siempre el árbol; «Texto» tiene su propia acción. */
      if (open) saveOutlineMode("tree");
      commitTabs(setTabUi(st, tab.id, { outlineOpen: open, inspectorOpen: insp }), {
        contextMenu: null,
        prefs,
        ...(open ? { outlineMode: "tree" as OutlineMode } : {}),
      });
    },

    setOutlineOpen: (open) => {
      const s = get();
      const st = tabsState();
      const prefs: Prefs = { ...s.prefs, outlineOpen: open };
      savePrefs(prefs);
      commitTabs(setTabUi(st, st.activeTabId, { outlineOpen: open }), { prefs });
    },

    setOutlineMode: (mode) => {
      const next: OutlineMode = mode === "text" ? "text" : "tree";
      saveOutlineMode(next);
      if (get().outlineMode !== next) set({ outlineMode: next });
    },

    toggleOutlineText: () => {
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      if (tab.ui.outlineOpen && s.outlineMode === "text") {
        const prefs = { ...s.prefs, outlineOpen: false };
        savePrefs(prefs);
        commitTabs(setTabUi(st, tab.id, { outlineOpen: false }), { prefs, contextMenu: null });
        return;
      }
      const narrow = typeof window !== "undefined" && window.innerWidth < 900;
      const prefs: Prefs = {
        ...s.prefs,
        outlineOpen: true,
        ...(narrow ? { inspectorOpen: false } : {}),
      };
      if (!narrow) savePrefs(prefs);
      saveOutlineMode("text");
      commitTabs(
        setTabUi(st, tab.id, {
          outlineOpen: true,
          ...(narrow ? { inspectorOpen: false, projectFicha: false } : {}),
        }),
        { prefs, outlineMode: "text", contextMenu: null },
      );
    },

    toggleInspector: () => {
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      const open = !tab.ui.inspectorOpen;
      const narrow = typeof window !== "undefined" && window.innerWidth < 900;
      const outl = narrow && open ? false : tab.ui.outlineOpen;
      const prefs: Prefs = { ...s.prefs };
      if (!narrow) {
        prefs.outlineOpen = outl;
        prefs.inspectorOpen = open;
        savePrefs(prefs);
      }
      commitTabs(
        setTabUi(st, tab.id, {
          outlineOpen: outl,
          inspectorOpen: open,
          ...(open ? {} : { projectFicha: false }),
        }),
        {
          contextMenu: null,
          prefs,
        },
      );
    },

    setInspectorOpen: (open) => {
      const s = get();
      const st = tabsState();
      const prefs: Prefs = { ...s.prefs, inspectorOpen: open };
      savePrefs(prefs);
      commitTabs(
        setTabUi(st, st.activeTabId, { inspectorOpen: open, ...(open ? {} : { projectFicha: false }) }),
        { prefs },
      );
    },

    setProjectFicha: (on) => {
      const s = get();
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      if (on) {
        if (tab.ui.inspectorOpen && tab.ui.projectFicha === true) return;
        const narrow = typeof window !== "undefined" && window.innerWidth < 900;
        const outl = narrow && tab.ui.outlineOpen ? false : tab.ui.outlineOpen;
        const prefs: Prefs = { ...s.prefs };
        if (!narrow) prefs.inspectorOpen = true;
        savePrefs(prefs);
        commitTabs(setTabUi(st, tab.id, { outlineOpen: outl, inspectorOpen: true, projectFicha: true }), {
          contextMenu: null,
          prefs,
        });
        return;
      }
      if (tab.ui.projectFicha !== true) return;
      commitTabs(setTabUi(st, tab.id, { projectFicha: false }));
    },

    toggleProjectFicha: () => {
      const st = tabsState();
      const tab = activeTabOf(st);
      if (!tab) return;
      if (tab.ui.inspectorOpen && tab.ui.projectFicha === true) get().setProjectFicha(false);
      else get().setProjectFicha(true);
    },

    openContextMenu: (x, y, nodeId) => {
      const st = tabsState();
      const tab = activeTabOf(st);
      /* Si el nodo ya está en la selección (multiselección), se conserva para
       * que el menú Organizar › Crear contorno envuelva toda la selección. */
      const keep = !!tab && selectedNodeIds(tab).includes(nodeId);
      if (keep) commitTabs(st, { contextMenu: { x, y, nodeId } });
      else commitTabs(setTabSelection(st, st.activeTabId, nodeId), {
        contextMenu: { x, y, nodeId },
      });
    },

    closeContextMenu: () => set({ contextMenu: null }),



  };
});

/** Pestaña activa reactiva (documento, historial, selección, cámara, paneles). */
/** Vista congelada para consumidores que no miran la cámara: evita que un pan/zoom
 *  re-renderice cinta, Esquema, Ficha, HUD… a 60 fps (el lienzo va aparte). */
const STABLE_VIEWPORT: TabViewport = { zoom: 1, panX: 0, panY: 0, fitPending: false };
const activeTabStable = (s: { tabs: Tab[]; activeTabId: string | null }): Tab => {
  const t = activeTabOf(s as TabsState);
  return t.viewport === STABLE_VIEWPORT ? t : { ...t, viewport: STABLE_VIEWPORT };
};

/** Pestaña activa sin suscribirse a la cámara (pan/zoom): doc, selección y UI. */
export function useActiveTab(): Tab {
  return useApp(useShallow(activeTabStable));
}

/** Pestaña activa con cámara viva (lienzo, minimapa). */
export function useActiveTabLive(): Tab {
  return useApp((s) => activeTabOf(s));
}

/** Textos del idioma activo. */
export function useStrings(): Strings {
  return STRINGS[useApp((s) => s.lang)];
}

export type { Tab, TabUi, TabViewport, TabsState, PresentState, CloseDecision, EnramadaDoc };
export { activeTabOf, buildIndex, clampNote, clampTitle };
