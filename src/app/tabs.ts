import { ENRAMADA_DEFAULT_LAYOUT, buildIndex, demoDoc, isEnramadaLayout, newDoc, nowIso, type EnramadaDoc, type EnramadaLayout, type EnramadaTaskFilter } from "./doc";import { isEnramadaTaskPriority, isEnramadaTaskStatus, type EnramadaSceneEnd } from "../core/model";

export const HISTORY_LIMIT = 50;
export const MAX_SESSION_TABS = 16;
export const SESSION_KEY = "enramada.session";

export interface TabViewport {
  zoom: number;
  panX: number;
  panY: number;
  fitPending: boolean;
}

/**
 * Modo de colocación por mapa (en orden visual):
 *  - "free": Libre (manual puro).
 *  - "hybrid": Estructurado (lógica/nexos ordenados, pero los nodos se mueven
 *    libremente y la disposición sólo se aplica al entrar o al pulsar Recolocar).
 *  - "structured": Ordenado (MindManager; recompone todo al crear/borrar/etc.).
 */
export type PlacementMode = "free" | "hybrid" | "structured";

/** Orden visual de los modos (selector, atajo Alt+Shift+M). */
export const PLACEMENT_MODES: readonly PlacementMode[] = ["free", "hybrid", "structured"];

export interface TabUi {
  outlineOpen: boolean;
  inspectorOpen: boolean;
  /**
   * Panel acoplado «Análisis IA» abierto (sólo UI; nunca altera el documento).
   * Se auto-abre 1 vez por documento con análisis (ver `AnalysisPanel`/App).
   */
  analysisOpen: boolean;
  /**
   * Capa de análisis visible en el mapa (pins, puentes punteados y pesos IA;
   * sólo UI; por defecto encendida).
   */
  analysisLayerOn: boolean;
  /**
   * Lente activa de la ruleta de Perspectivas (`ai:<id>` | `metrics:<id>`) o
   * `null` = sin lente / todas. Fuente de verdad compartida con el render.
   */
  analysisPerspective: string | null;
  editingId: string | null;
  /** Filtro de tareas activo (solo UI: atenúa nodos, no altera el documento). */
  taskFilter?: EnramadaTaskFilter;
  /** Disposición persistente: por defecto "right" (Derecha); "auto" (según forma) o un esquema concreto. */
  layout?: EnramadaLayout;
  /** Libre = manual; Estructurado = manual con lógica/nexos ordenados; Ordenado = MindManager (reacomoda todo). */
  mode?: PlacementMode;
  /**
   * Selección múltiple (marquee / Shift+clic): ids EXTRA seleccionados además
   * del foco `Tab.selectionId` (nunca lo repite ni guarda ids inválidos). Sólo
   * UI: no altera el documento; se limpia al seleccionar normal, con Esc o al
   * borrar. Ausente = selección simple.
   */
  multiSelection?: string[];
  /**
   * Arista seleccionada: id del nodo HIJO cuya arista entrante está
   * seleccionada (la raíz no tiene arista entrante). Sólo UI: nunca altera el
   * documento; es excluyente con la selección de nodos y se limpia al cambiar
   * de escena/pestaña/herramienta, al pulsar fuera, al borrar el nodo hijo o
   * al seleccionar un nodo. Ausente = sin arista seleccionada.
   */
  edgeSelectionId?: string | null;
  /**
   * Selección múltiple de nexos (aristas): ids EXTRA de nodos hijos además
   * del foco `edgeSelectionId` (nunca lo repite ni guarda ids inválidos).
   * Sólo UI; excluyente con la selección de nodos. Ausente = un solo nexo.
   */
  multiEdgeSelection?: string[];
  /**
   * Ficha de Proyecto abierta (sólo UI): el panel lateral muestra la ficha del
   * proyecto en lugar de la del nodo/Hub. Se limpia al seleccionar un nodo o
   * al cerrar la Ficha; el botón/chip «Proyecto» la vuelve a abrir.
   */
  projectFicha?: boolean;
}

export interface PresentState {
  index: number;
  /** Hubs cuya intro de bienvenida ya se mostró en esta sesión de Presentar. */
  seenHubs?: string[];
  /** Override «al terminar» heredado del goto que entró a la escena activa. */
  endOverride?: EnramadaSceneEnd | null;
}

/** Miga de pan de un mapa abierto desde otro mapa enlazado (`mapFile`). */
export interface TabCrumb {
  title: string;
  /** Pestaña a la que vuelve el clic (si sigue abierta). */
  tabId?: string;
  /** Ruta del archivo de la miga (para persistir la sesión y remapear pestañas al restaurar). */
  path?: string;
}


export interface Tab {
  id: string;
  /** Título visible: meta.title del doc o, si falta, nombre de archivo ("" = sin título). */
  title: string;
  filePath?: string;
  fileName?: string | null;
  dirty: boolean;
  doc: EnramadaDoc;
  past: EnramadaDoc[];
  future: EnramadaDoc[];
  selectionId: string | null;
  viewport: TabViewport;
  present?: PresentState | null;
  ui: TabUi;
  /** «Mapa de mapas»: cadena de migas (origen › … › esta pestaña) si se abrió enlazada. */
  crumbs?: TabCrumb[];
}

export interface TabsState {
  tabs: Tab[];
  activeTabId: string;
}

export type CloseDecision = "save" | "discard" | "cancel";

// ------------------------------------------------------------------ utilidades

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}









export function cleanPlacementMode(raw: unknown): PlacementMode | undefined {
  if (raw === "free") return "free";
  if (raw === "hybrid") return "hybrid";
  if (raw === "structured" || raw === "ordered") return "structured";
  return undefined;
}

/** Modo efectivo de una pestaña (ausente/legado → Ordenado). */
export function placementModeOf(raw: unknown): PlacementMode {
  return cleanPlacementMode(raw) ?? "structured";
}

/** Siguiente modo en orden visual (Libre → Estructurado → Ordenado → Libre). */
export function nextPlacementMode(raw: unknown): PlacementMode {
  const cur = placementModeOf(raw);
  const i = PLACEMENT_MODES.indexOf(cur);
  return PLACEMENT_MODES[(i + 1) % PLACEMENT_MODES.length];
}

/** ¿Modo con lógica/nexos ordenados en el editor (Ordenado y Estructurado)? */
export function isOrderedPlacementMode(raw: unknown): boolean {
  const mode = placementModeOf(raw);
  return mode === "structured" || mode === "hybrid";
}

export function cleanTabLayout(raw: unknown): EnramadaLayout | undefined {
  return isEnramadaLayout(raw) ? raw : undefined;
}

/** Lente activa de Perspectivas: texto no vacío o `null` (sin lente). */
export function cleanAnalysisPerspective(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  return s ? s.slice(0, 80) : null;
}

/** Clona/valida el filtro de tareas; sin campos válidos → `undefined` (inactivo). */
export function cleanTaskFilter(raw: unknown): EnramadaTaskFilter | undefined {
  if (!isObj(raw)) return undefined;
  const out: EnramadaTaskFilter = {};
  if (typeof raw.status === "string" && isEnramadaTaskStatus(raw.status)) out.status = raw.status;
  if (typeof raw.priority === "string" && isEnramadaTaskPriority(raw.priority)) out.priority = raw.priority;
  return out.status || out.priority ? out : undefined;
}

/** Último segmento de una ruta Windows o POSIX. */
export function baseNameOf(path: string): string {
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

/** Clave de comparación de rutas: Windows sin distinguir mayúsculas ni separador. */
export function normalizePath(path: string): string {
  const p = path.trim().replace(/\\/g, "/");
  const win = /^[a-zA-Z]:\//.test(p) || p.startsWith("//");
  return win ? p.toLowerCase() : p;
}

/** Título visible derivado del documento y del nombre de archivo. */
export function tabTitle(doc: EnramadaDoc, fileName?: string | null): string {
  const t = (doc.meta?.title ?? "").trim();
  if (t) return t.slice(0, 160);
  const f = (fileName ?? "").trim();
  return f;
}

export function touchDoc(doc: EnramadaDoc): EnramadaDoc {
  return { ...doc, meta: { ...doc.meta, modified: nowIso() } };
}

/** Id único y predecible (`tab-N`) para una pestaña nueva. */
export function newTabId(tabs: Tab[]): string {
  let max = 0;
  for (const t of tabs) {
    const m = /^tab-(\d+)$/.exec(t.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `tab-${max + 1}`;
}

export function rootSelection(doc: EnramadaDoc): string | null {
  if (!doc.nodes.length) return null;
  return buildIndex(doc).root.id;
}

export function validSelectionId(doc: EnramadaDoc, id: string | null): string | null {
  if (id && doc.nodes.some((n) => n.id === id)) return id;
  return rootSelection(doc);
}

/** ¿`id` identifica una arista seleccionable del doc? (nodo existente con
 *  padre existente; la raíz no tiene arista entrante). */
export function isValidEdgeId(doc: EnramadaDoc, id: string | null | undefined): boolean {
  if (typeof id !== "string" || !id) return false;
  const node = doc.nodes.find((n) => n.id === id);
  if (!node || !node.parentId) return false;
  return doc.nodes.some((n) => n.id === node.parentId);
}

/** Id de arista válido del doc o `null` si no existe / es la raíz. */
export function validEdgeSelectionId(doc: EnramadaDoc, id: string | null | undefined): string | null {
  return isValidEdgeId(doc, id) ? (id as string) : null;
}

/** Arista seleccionada vigente de una pestaña (o `null`). */
export function edgeSelectionOf(tab: Pick<Tab, "doc" | "ui">): string | null {
  return validEdgeSelectionId(tab.doc, tab.ui.edgeSelectionId);
}

/**
 * Todos los nexos (aristas) seleccionados de una pestaña: el foco
 * (`edgeSelectionId`) primero y luego los extras de `ui.multiEdgeSelection`,
 * sin duplicados e ignorando ids que ya no son aristas vigentes del documento.
 */
export function edgeSelectionIds(tab: Pick<Tab, "doc" | "ui">): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (id: string | null | undefined): void => {
    if (!id || seen.has(id) || !isValidEdgeId(tab.doc, id)) return;
    seen.add(id);
    out.push(id);
  };
  push(tab.ui.edgeSelectionId);
  for (const id of tab.ui.multiEdgeSelection ?? []) push(id);
  return out;
}

/** Copia de `ui` sin selección de aristas (si no había, devuelve la misma). */
function clearEdgeSelectionUi(ui: TabUi): TabUi {
  const hasMulti = Array.isArray(ui.multiEdgeSelection) && ui.multiEdgeSelection.length > 0;
  if (!ui.edgeSelectionId && !hasMulti && ui.multiEdgeSelection === undefined) return ui;
  const out: TabUi = { ...ui };
  delete out.edgeSelectionId;
  delete out.multiEdgeSelection;
  return out;
}

/** Deja la selección de aristas (foco + extras) sólo con aristas vigentes y,
 *  si el foco desapareció pero quedan extras válidos, promueve el primero. */
function pruneEdgeSelection(doc: EnramadaDoc, ui: TabUi): TabUi {
  const rawFocus = ui.edgeSelectionId;
  const rawMulti = ui.multiEdgeSelection;
  if (!rawFocus && (!rawMulti || rawMulti.length === 0)) return ui;
  const seen = new Set<string>();
  let focus = validEdgeSelectionId(doc, rawFocus);
  if (focus) seen.add(focus);
  const extras: string[] = [];
  for (const id of rawMulti ?? []) {
    if (typeof id !== "string" || seen.has(id) || !isValidEdgeId(doc, id)) continue;
    if (!focus) {
      focus = id;
      seen.add(id);
      continue;
    }
    seen.add(id);
    extras.push(id);
  }
  const sameFocus = (ui.edgeSelectionId ?? null) === (focus ?? null);
  const curMulti = Array.isArray(rawMulti) ? rawMulti : [];
  const sameMulti = extras.length === curMulti.length && extras.every((id, i) => id === curMulti[i]);
  if (sameFocus && sameMulti) return ui;
  const out: TabUi = { ...ui };
  if (focus) out.edgeSelectionId = focus;
  else delete out.edgeSelectionId;
  if (extras.length > 0) out.multiEdgeSelection = extras;
  else delete out.multiEdgeSelection;
  return out;
}

/**
 * Todos los nodos seleccionados de una pestaña: el foco (`selectionId`) primero
 * y luego los extras de `ui.multiSelection`, sin duplicados e ignorando ids que
 * ya no existen en el documento. Sin selección devuelve [].
 */
export function selectedNodeIds(tab: Pick<Tab, "doc" | "selectionId" | "ui">): string[] {
  const valid = new Set(tab.doc.nodes.map((n) => n.id));
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (id: string | null | undefined): void => {
    if (!id || seen.has(id) || !valid.has(id)) return;
    seen.add(id);
    out.push(id);
  };
  push(tab.selectionId);
  for (const id of tab.ui.multiSelection ?? []) push(id);
  return out;
}

/** Deja `ui.multiSelection` sólo con ids vigentes, sin duplicados ni el foco. */
function pruneMultiSelection(doc: EnramadaDoc, ui: TabUi, focusId: string | null): TabUi {
  const raw = ui.multiSelection;
  if (!raw || raw.length === 0) return ui;
  const valid = new Set(doc.nodes.map((n) => n.id));
  const seen = new Set<string>();
  const next: string[] = [];
  for (const id of raw) {
    if (typeof id !== "string" || id === focusId || seen.has(id) || !valid.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  if (next.length === raw.length && next.every((id, i) => id === raw[i])) return ui;
  const out: TabUi = { ...ui };
  if (next.length > 0) out.multiSelection = next;
  else delete out.multiSelection;
  return out;
}

// ------------------------------------------------------------------ construcción

export interface MakeTabOptions {
  id?: string;
  doc: EnramadaDoc;
  filePath?: string | null;
  fileName?: string | null;
  dirty?: boolean;
  title?: string;
  selectionId?: string | null;
  past?: EnramadaDoc[];
  future?: EnramadaDoc[];
  outlineOpen?: boolean;
  inspectorOpen?: boolean;
  /** Panel «Análisis» abierto al nacer la pestaña (por defecto false). */
  analysisOpen?: boolean;
  /** Capa de análisis visible al nacer la pestaña (por defecto true). */
  analysisLayerOn?: boolean;
  /** Lente activa de Perspectivas al nacer la pestaña (por defecto null). */
  analysisPerspective?: string | null;
  mode?: PlacementMode;
  layout?: EnramadaLayout;
  /** Filtro de tareas activo de la pestaña (solo UI). */
  taskFilter?: EnramadaTaskFilter;
  /** Cámara/zoom iniciales (p. ej. al reabrir una pestaña cerrada). */
  viewport?: Partial<TabViewport>;
  /** «Mapa de mapas»: migas de pan iniciales (se copian). */
  crumbs?: TabCrumb[];
}

export function makeTab(opts: MakeTabOptions, existing: Tab[] = []): Tab {
  const fileName = opts.fileName ?? null;
  const filePath = opts.filePath && opts.filePath.trim() ? opts.filePath.trim() : undefined;
  const tab: Tab = {
    id: opts.id ?? newTabId(existing),
    title: opts.title ?? tabTitle(opts.doc, fileName),
    fileName,
    dirty: opts.dirty === true,
    doc: opts.doc,
    past: opts.past ? [...opts.past] : [],
    future: opts.future ? [...opts.future] : [],
    selectionId: opts.selectionId !== undefined ? opts.selectionId : rootSelection(opts.doc),
    viewport: { zoom: 1, panX: 0, panY: 0, fitPending: true, ...(opts.viewport ?? {}) },
    present: null,
    ui: {
      outlineOpen: opts.outlineOpen !== false,
      inspectorOpen: opts.inspectorOpen !== false,
      analysisOpen: opts.analysisOpen === true,
      analysisLayerOn: opts.analysisLayerOn !== false,
      analysisPerspective: cleanAnalysisPerspective(opts.analysisPerspective),
      editingId: null,
      /* Por defecto: modo Ordenado (MindManager, interno "structured") con disposición Derecha; Libre y Estructurado son opt-in. */
      layout: cleanTabLayout(opts.layout) ?? cleanTabLayout(opts.doc.layout) ?? ENRAMADA_DEFAULT_LAYOUT,
      mode: cleanPlacementMode(opts.mode) ?? cleanPlacementMode(opts.doc.placementMode) ?? "structured",
      ...(opts.taskFilter ? { taskFilter: { ...opts.taskFilter } } : {}),
    },
  };
  if (filePath) tab.filePath = filePath;
  if (opts.crumbs && opts.crumbs.length > 0) tab.crumbs = opts.crumbs.map((c) => ({ ...c }));
  return tab;
}

/** Número de mapas propios abiertos (Community: todas las pestañas cuentan). */
export function ownMapTabCount(tabs: ReadonlyArray<Tab>): number {
  let n = 0;
  for (const t of tabs) if (t) n++;
  return n;
}

/**
 * «Mapa de mapas»: cadena de migas al abrir un mapa enlazado desde `source`
 * hasta la pestaña destino `destTabId`/`destTitle`. Si `source` ya trae migas
 * (fue abierta enlazada) se extiende su cadena; si no, empieza en `source`.
 * Si la última miga ya es el destino, se reemplaza en vez de duplicarla.
 */
export function linkedCrumbs(
  source: Pick<Tab, "id" | "title" | "crumbs">,
  destTabId: string,
  destTitle: string,
  fallbackTitle = "Mapa",
): TabCrumb[] {
  const chain: TabCrumb[] =
    source.crumbs && source.crumbs.length > 0
      ? source.crumbs.map((c) => ({ ...c }))
      : [{ title: (source.title || fallbackTitle).slice(0, 160), tabId: source.id }];
  const title = (destTitle || fallbackTitle).slice(0, 160);
  if (chain.length > 0 && chain[chain.length - 1].tabId === destTabId) {
    return [...chain.slice(0, -1), { title, tabId: destTabId }];
  }
  return [...chain, { title, tabId: destTabId }];
}

export interface InitialTabsOptions {
  id?: string;
  outlineOpen?: boolean;
  inspectorOpen?: boolean;
  analysisOpen?: boolean;
  analysisLayerOn?: boolean;
  analysisPerspective?: string | null;
}

export function initialState(doc: EnramadaDoc, opts: InitialTabsOptions = {}): TabsState {
  const tab = makeTab({
    id: opts.id ?? "tab-1",
    doc,
    outlineOpen: opts.outlineOpen,
    inspectorOpen: opts.inspectorOpen,
    analysisOpen: opts.analysisOpen,
    analysisLayerOn: opts.analysisLayerOn,
    analysisPerspective: opts.analysisPerspective,
  });
  return { tabs: [tab], activeTabId: tab.id };
}

export function findTab(state: TabsState, tabId: string): Tab | undefined {
  return state.tabs.find((t) => t.id === tabId);
}

/** Pestaña activa (con respaldo en la primera si el id no existe). */
export function activeTab(state: TabsState): Tab {
  return state.tabs.find((t) => t.id === state.activeTabId) ?? (state.tabs[0] as Tab);
}

export function findTabByPath(state: TabsState, path: string): Tab | undefined {
  const key = normalizePath(path);
  if (!key) return undefined;
  return state.tabs.find((t) => !!t.filePath && normalizePath(t.filePath) === key);
}

export function tabIndex(state: TabsState, tabId: string): number {
  return state.tabs.findIndex((t) => t.id === tabId);
}

// ------------------------------------------------------------------ comandos

export interface CreateTabOptions {
  doc?: EnramadaDoc;
  filePath?: string | null;
  fileName?: string | null;
  id?: string;
  title?: string;
  outlineOpen?: boolean;
  inspectorOpen?: boolean;
  analysisOpen?: boolean;
  analysisLayerOn?: boolean;
  analysisPerspective?: string | null;
  activate?: boolean;
  /** F3.1: modo de colocación y disposición inicial de la pestaña nueva. */
  mode?: PlacementMode;
  layout?: EnramadaLayout;
  /** Filtro de tareas activo de la pestaña (solo UI). */
  taskFilter?: EnramadaTaskFilter;
}

/** Crea una pestaña nueva (doc nuevo por defecto) y la activa. */
export function createTab(
  state: TabsState,
  opts: CreateTabOptions = {},
): { state: TabsState; tab: Tab } {
  const doc = opts.doc ?? newDoc();
  const tab = makeTab(
    {
      id: opts.id ?? newTabId(state.tabs),
      doc,
      filePath: opts.filePath,
      fileName: opts.fileName,
      title: opts.title,
      outlineOpen: opts.outlineOpen,
      inspectorOpen: opts.inspectorOpen,
      analysisOpen: opts.analysisOpen,
      analysisLayerOn: opts.analysisLayerOn,
      analysisPerspective: opts.analysisPerspective,
      mode: opts.mode,
      layout: opts.layout,
      taskFilter: opts.taskFilter,
    },
    state.tabs,
  );
  const tabs = [...state.tabs, tab];
  const activeTabId = opts.activate === false ? state.activeTabId : tab.id;
  return { state: { tabs, activeTabId }, tab };
}

export interface OpenTabInput {
  doc: EnramadaDoc;
  path?: string | null;
  fileName?: string | null;
}

export interface OpenTabOptions {
  activate?: boolean;
  outlineOpen?: boolean;
  inspectorOpen?: boolean;
  analysisOpen?: boolean;
  analysisLayerOn?: boolean;
  analysisPerspective?: string | null;
  /** Estado de UI persistente (modo, layout, filtro de tareas) al restaurar. */
  mode?: PlacementMode;
  layout?: EnramadaLayout;
  taskFilter?: EnramadaTaskFilter;
}

/**
 * Abre un mapa en pestaña: si la ruta ya está abierta (dedupe por `filePath`),
 * enfoca la existente en vez de duplicarla.
 */
export function openTab(
  state: TabsState,
  input: OpenTabInput,
  opts: OpenTabOptions = {},
): { state: TabsState; tab: Tab; focused: boolean } {
  const path = input.path && input.path.trim() ? input.path.trim() : null;
  if (path) {
    const existing = findTabByPath(state, path);
    if (existing) {
      const next = opts.activate === false ? state : activateTab(state, existing.id);
      return { state: next, tab: existing, focused: true };
    }
  }
  const res = createTab(state, {
    doc: input.doc,
    filePath: path,
    fileName: input.fileName ?? (path ? baseNameOf(path) : null),
    outlineOpen: opts.outlineOpen,
    inspectorOpen: opts.inspectorOpen,
    analysisOpen: opts.analysisOpen,
    analysisLayerOn: opts.analysisLayerOn,
    analysisPerspective: opts.analysisPerspective,
    mode: opts.mode,
    layout: opts.layout,
    taskFilter: opts.taskFilter,
    activate: opts.activate,
  });
  return { state: res.state, tab: res.tab, focused: false };
}

export interface CloseTabOptions {
  /** Documento para la pestaña de reemplazo si se cierra la última. */
  fallbackDoc?: () => EnramadaDoc;
  outlineOpen?: boolean;
  inspectorOpen?: boolean;
  analysisOpen?: boolean;
  analysisLayerOn?: boolean;
  analysisPerspective?: string | null;
}

/**
 * Cierra una pestaña. Si tiene cambios sin guardar exige decisión explícita:
 * "discard" o "save" cierran; "cancel" (u omitir) no cierra. Si se cierra la
 * última, queda una pestaña nueva para no dejar la ventana vacía.
 */
export function closeTab(
  state: TabsState,
  tabId: string,
  decision?: CloseDecision,
  opts: CloseTabOptions = {},
): { state: TabsState; closed: boolean } {
  const idx = state.tabs.findIndex((t) => t.id === tabId);
  if (idx < 0) return { state, closed: false };
  const tab = state.tabs[idx];
  if (tab.dirty && decision !== "discard" && decision !== "save") {
    return { state, closed: false };
  }
  let tabs = state.tabs.filter((t) => t.id !== tabId);
  let activeTabId = state.activeTabId;
  if (tabs.length === 0) {
    const fresh = makeTab({
      id: "tab-1",
      doc: (opts.fallbackDoc ?? newDoc)(),
      outlineOpen: opts.outlineOpen,
      inspectorOpen: opts.inspectorOpen,
      analysisOpen: opts.analysisOpen,
      analysisLayerOn: opts.analysisLayerOn,
      analysisPerspective: opts.analysisPerspective,
    });
    tabs = [fresh];
    activeTabId = fresh.id;
  } else if (activeTabId === tabId) {
    const neighbor = tabs[Math.min(idx, tabs.length - 1)] ?? tabs[tabs.length - 1];
    activeTabId = neighbor.id;
  }
  return { state: { tabs, activeTabId }, closed: true };
}

// ------------------------------------------------------------------ pestañas cerradas (reabrir)

/** Tope de la pila de pestañas cerradas reabribles (Ctrl/Cmd+Shift+T). */
export const CLOSED_TAB_LIMIT = 10;

/**
 * Instantánea suficiente para reabrir una pestaña cerrada: el documento que
 * tenía al cerrar, su archivo, su interfaz (paneles, layout, modo, filtro de
 * tareas), selección, cámara/zoom y si estaba sucia. No guarda el historial
 * Deshacer/Rehacer: la pestaña reabierta arranca con él limpio.
 */
export interface ClosedTabSnapshot {
  doc: EnramadaDoc;
  title: string;
  filePath?: string;
  fileName: string | null;
  dirty: boolean;
  selectionId: string | null;
  viewport: TabViewport;
  ui: TabUi;
  /** «Mapa de mapas»: migas de pan de la pestaña al cerrarla (se reabren con ella). */
  crumbs?: TabCrumb[];
}

/** Retrata una pestaña que se va a cerrar (el doc se comparte: es inmutable). */
export function snapshotClosedTab(tab: Tab): ClosedTabSnapshot {
  const snap: ClosedTabSnapshot = {
    doc: tab.doc,
    title: tab.title,
    fileName: tab.fileName ?? null,
    dirty: tab.dirty === true,
    selectionId: tab.selectionId,
    viewport: { ...tab.viewport },
    ui: { ...tab.ui, editingId: null },
  };
  if (tab.filePath) snap.filePath = tab.filePath;
  if (tab.crumbs && tab.crumbs.length > 0) snap.crumbs = tab.crumbs.map((c) => ({ ...c }));
  return snap;
}

/** Apila una instantánea al final (la más reciente arriba); recorta al tope. */
export function pushClosedTab(
  stack: readonly ClosedTabSnapshot[],
  snap: ClosedTabSnapshot,
  limit: number = CLOSED_TAB_LIMIT,
): ClosedTabSnapshot[] {
  const top = Math.max(1, Math.floor(limit));
  const next = [...stack, snap];
  return next.length > top ? next.slice(next.length - top) : next;
}

/** Saca la instantánea más reciente de la pila (inmutable: no altera `stack`). */
export function popClosedTab(stack: readonly ClosedTabSnapshot[]): {
  snapshot: ClosedTabSnapshot | null;
  rest: ClosedTabSnapshot[];
} {
  const n = stack.length;
  if (n === 0) return { snapshot: null, rest: [] };
  return { snapshot: stack[n - 1], rest: stack.slice(0, n - 1) };
}

/**
 * Reabre una instantánea como pestaña NUEVA (id nuevo) y la activa. Conserva
 * documento, archivo, título, dirty, selección, cámara/zoom y ui (paneles,
 * layout, modo, filtro); la edición en línea y la presentación no se restauran.
 */
export function reopenTab(
  state: TabsState,
  snap: ClosedTabSnapshot,
): { state: TabsState; tab: Tab } {
  const fileName = snap.fileName ?? (snap.filePath ? baseNameOf(snap.filePath) : null);
  const selectionId =
    snap.selectionId === null ? null : validSelectionId(snap.doc, snap.selectionId);
  const tab = makeTab(
    {
      id: newTabId(state.tabs),
      doc: snap.doc,
      filePath: snap.filePath,
      fileName,
      title: snap.title,
      dirty: snap.dirty === true,
      selectionId,
      outlineOpen: snap.ui.outlineOpen,
      inspectorOpen: snap.ui.inspectorOpen,
      analysisOpen: snap.ui.analysisOpen === true,
      analysisLayerOn: snap.ui.analysisLayerOn !== false,
      analysisPerspective: cleanAnalysisPerspective(snap.ui.analysisPerspective),
      mode: snap.ui.mode,
      layout: snap.ui.layout,
      taskFilter: snap.ui.taskFilter,
      viewport: snap.viewport,
      crumbs: snap.crumbs,
    },
    state.tabs,
  );
  const tabs = [...state.tabs, tab];
  return { state: { tabs, activeTabId: tab.id }, tab };
}

/** Copia el estado limpiando la arista seleccionada de `tabId` (si la tenía). */
function clearEdgeOnTab(state: TabsState, tabId: string): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const hasEdges = !!tab.ui.edgeSelectionId || (tab.ui.multiEdgeSelection?.length ?? 0) > 0;
  if (!hasEdges) return state;
  const ui: TabUi = { ...tab.ui };
  delete ui.edgeSelectionId;
  delete ui.multiEdgeSelection;
  return { ...state, tabs: state.tabs.map((t) => (t.id === tabId ? { ...t, ui } : t)) };
}

export function activateTab(state: TabsState, tabId: string): TabsState {
  if (state.activeTabId === tabId) return state;
  if (!state.tabs.some((t) => t.id === tabId)) return state;
  /* Cambio de pestaña: la arista seleccionada de la pestaña que se deja se
   * limpia (la nueva pestaña conserva su propio estado de UI). */
  const left = clearEdgeOnTab(state, state.activeTabId);
  return left === state ? { ...state, activeTabId: tabId } : { ...left, activeTabId: tabId };
}

/** Mueve una pestaña de posición (reordenar arrastrando); conserva la activa. */
export function moveTab(state: TabsState, from: number, to: number): TabsState {
  const n = state.tabs.length;
  if (!Number.isInteger(from) || !Number.isInteger(to) || n < 2) return state;
  const a = Math.max(0, Math.min(n - 1, from));
  const b = Math.max(0, Math.min(n - 1, to));
  if (a === b) return state;
  const tabs = state.tabs.slice();
  const moved = tabs.splice(a, 1)[0];
  tabs.splice(b, 0, moved);
  return { ...state, tabs };
}

/** Siguiente/anterior circular (`dir`: 1 | -1). */
export function nextTab(state: TabsState, dir: 1 | -1 = 1): TabsState {
  const n = state.tabs.length;
  if (n < 2) return state;
  const cur = state.tabs.findIndex((t) => t.id === state.activeTabId);
  if (cur < 0) return state;
  const next = (cur + dir + n) % n;
  const left = clearEdgeOnTab(state, state.activeTabId);
  return { ...left, activeTabId: state.tabs[next].id };
}

export function prevTab(state: TabsState): TabsState {
  return nextTab(state, -1);
}

/** Salta a la pestaña N (índice 1..9); fuera de rango no cambia nada. */
export function selectTabByIndex(state: TabsState, index: number): TabsState {
  if (!Number.isInteger(index) || index < 1 || index > 9) return state;
  const tab = state.tabs[index - 1];
  if (!tab) return state;
  if (state.activeTabId === tab.id) return state;
  const left = clearEdgeOnTab(state, state.activeTabId);
  return { ...left, activeTabId: tab.id };
}

// ------------------------------------------------------------------ paneles (vista dividida)

/** Pestaña visible en cada panel: [izquierdo, derecho | null si no hay vista dividida]. */
export type PaneTabs = readonly [string | null, string | null];

/** Panel (0 | 1) que muestra la pestaña; -1 si no está en ningún panel. */
export function paneOfTab(paneTabs: PaneTabs, tabId: string | null | undefined): -1 | 0 | 1 {
  if (!tabId) return -1;
  if (paneTabs[0] === tabId) return 0;
  if (paneTabs[1] === tabId) return 1;
  return -1;
}

/**
 * ¿Tiene sentido «Mover al otro panel» para `tabId`? Sólo con la vista
 * dividida activa (los dos paneles con pestaña), si la pestaña está en un
 * panel y el otro panel muestra OTRA pestaña (si ambos muestran la misma,
 * mover no cambiaría nada; una pestaña fuera de paneles no se toca, y en
 * vista normal no hay «otro panel»).
 */
export function canMoveToOtherPane(paneTabs: PaneTabs, tabId: string | null | undefined): boolean {
  if (!paneTabs[0] || !paneTabs[1]) return false;
  const idx = paneOfTab(paneTabs, tabId);
  if (idx < 0) return false;
  const other = idx === 0 ? 1 : 0;
  return paneTabs[other] !== null && paneTabs[other] !== tabId;
}

// ------------------------------------------------------------------ estado de pestaña

/** Aplica un parche a una pestaña; si cambia el doc o el archivo refresca el título. */
export function updateTab(state: TabsState, tabId: string, patch: Partial<Tab>): TabsState {
  const idx = state.tabs.findIndex((t) => t.id === tabId);
  if (idx < 0) return state;
  const prev = state.tabs[idx];
  const next: Tab = { ...prev, ...patch };
  if ((patch.doc !== undefined || patch.fileName !== undefined) && patch.title === undefined) {
    next.title = tabTitle(next.doc, next.fileName);
  }
  if (next.doc !== prev.doc) {
    next.selectionId = validSelectionId(next.doc, next.selectionId);
    next.ui = pruneEdgeSelection(next.doc, pruneMultiSelection(next.doc, next.ui, next.selectionId));
  }
  const tabs = state.tabs.slice();
  tabs[idx] = next;
  return { ...state, tabs };
}

export interface SetTabDocOptions {
  /** Empuja el doc actual a `past` (por defecto sí). */
  pushHistory?: boolean;
  /** Coalescencia de tecleo: no empuja historial ni limpia `future`. */
  coalesce?: boolean;
  dirty?: boolean;
  historyLimit?: number;
  selectionId?: string | null;
  editingId?: string | null;
  /** Actualiza meta.modified (por defecto sí). */
  touch?: boolean;
}

/** Actualiza documento/historial/dirty/título de una pestaña (un changeset). */
export function setTabDoc(
  state: TabsState,
  tabId: string,
  nextDoc: EnramadaDoc,
  opts: SetTabDocOptions = {},
): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const limit = opts.historyLimit ?? HISTORY_LIMIT;
  const doc = opts.touch === false ? nextDoc : touchDoc(nextDoc);
  const push = opts.pushHistory !== false && opts.coalesce !== true;
  const past = push ? [...tab.past, tab.doc].slice(-limit) : tab.past;
  const future: EnramadaDoc[] = [];
  const selectionId =
    opts.selectionId !== undefined ? opts.selectionId : validSelectionId(doc, tab.selectionId);
  const ui = opts.editingId !== undefined ? { ...tab.ui, editingId: opts.editingId } : tab.ui;
  return updateTab(state, tabId, {
    doc,
    past,
    future,
    dirty: opts.dirty === false ? false : true,
    selectionId,
    ui,
  });
}

/**
 * Cambia la escena activa (u otra transición de escena) SIN empujar historial
 * ni marcar sucio: conserva `past`/`future` y el estado de guardado. Sólo
 * actualiza el documento y valida la selección (la raíz de la escena nueva).
 */
export function setTabScene(
  state: TabsState,
  tabId: string,
  nextDoc: EnramadaDoc,
  opts: { selectionId?: string | null } = {},
): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab || nextDoc === tab.doc) return state;
  const selectionId =
    opts.selectionId !== undefined ? opts.selectionId : validSelectionId(nextDoc, tab.selectionId);
  return updateTab(state, tabId, {
    doc: nextDoc,
    selectionId,
    ui: { ...clearEdgeSelectionUi(tab.ui), editingId: null },
  });
}

export function undoTab(state: TabsState, tabId: string): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab || tab.past.length === 0) return state;
  const prev = tab.past[tab.past.length - 1];
  const past = tab.past.slice(0, -1);
  const future = [tab.doc, ...tab.future].slice(0, HISTORY_LIMIT);
  return updateTab(state, tabId, {
    doc: prev,
    past,
    future,
    dirty: true,
    selectionId: validSelectionId(prev, tab.selectionId),
    ui: { ...tab.ui, editingId: null },
  });
}

export function redoTab(state: TabsState, tabId: string): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab || tab.future.length === 0) return state;
  const next = tab.future[0];
  const past = [...tab.past, tab.doc].slice(-HISTORY_LIMIT);
  const future = tab.future.slice(1);
  return updateTab(state, tabId, {
    doc: next,
    past,
    future,
    dirty: true,
    selectionId: validSelectionId(next, tab.selectionId),
    ui: { ...tab.ui, editingId: null },
  });
}

/** Marca la pestaña como guardada (ruta/nombre nuevos o los que ya tenía). */
export function markTabSaved(
  state: TabsState,
  tabId: string,
  path?: string | null,
  fileName?: string | null,
): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const nextPath = path && path.trim() ? path.trim() : tab.filePath;
  const nextName =
    fileName && fileName.trim()
      ? fileName.trim()
      : nextPath
        ? baseNameOf(nextPath)
        : (tab.fileName ?? null);
  return updateTab(state, tabId, { filePath: nextPath, fileName: nextName, dirty: false });
}

export function setTabTitle(state: TabsState, tabId: string, title: string): TabsState {
  return updateTab(state, tabId, { title: title.slice(0, 160) });
}

/** Selección normal (un solo nodo): fija el foco y LIMPIA la selección múltiple. */
export function setTabSelection(state: TabsState, tabId: string, id: string | null): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const editingId = tab.ui.editingId && tab.ui.editingId !== id ? null : tab.ui.editingId;
  const ui: TabUi = { ...clearEdgeSelectionUi(tab.ui), editingId };
  delete ui.multiSelection;
  /* Seleccionar un nodo devuelve la Ficha al nodo (sale de la Ficha de Proyecto). */
  if (id !== null) delete ui.projectFicha;
  return updateTab(state, tabId, { selectionId: id, ui });
}

/**
 * Selecciona la arista entrante de `edgeId` (id del nodo hijo) o la limpia
 * (`null`). Excluyente con la selección de nodos: al seleccionar una arista se
 * limpian `selectionId`, `ui.multiSelection` y `ui.editingId`; un id inválido
 * (raíz, inexistente o sin padre) equivale a limpiar. Puro y sin efectos.
 */
export function setTabEdgeSelection(state: TabsState, tabId: string, edgeId: string | null): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const nextId = validEdgeSelectionId(tab.doc, edgeId);
  if (nextId === null) {
    const hasAny = !!tab.ui.edgeSelectionId || (tab.ui.multiEdgeSelection?.length ?? 0) > 0;
    if (!hasAny) return state;
    const ui: TabUi = { ...tab.ui };
    delete ui.edgeSelectionId;
    delete ui.multiEdgeSelection;
    return updateTab(state, tabId, { ui });
  }
  const curId = validEdgeSelectionId(tab.doc, tab.ui.edgeSelectionId);
  const curMulti = tab.ui.multiEdgeSelection ?? [];
  const unchanged =
    nextId === curId &&
    curMulti.length === 0 &&
    tab.ui.multiEdgeSelection === undefined &&
    tab.selectionId === null &&
    !(tab.ui.multiSelection && tab.ui.multiSelection.length > 0) &&
    !tab.ui.projectFicha &&
    tab.ui.editingId == null;
  if (unchanged) return state;
  const ui: TabUi = { ...tab.ui, edgeSelectionId: nextId, editingId: null };
  delete ui.multiSelection;
  delete ui.multiEdgeSelection;
  delete ui.projectFicha;
  return updateTab(state, tabId, { selectionId: null, ui });
}

/**
 * Fija la selección múltiple de aristas (ids saneados: válidos como arista,
 * sin duplicados). El foco (`edgeSelectionId`) va primero y el resto se guarda
 * como extras en `ui.multiEdgeSelection`; lista vacía = limpiar. Excluyente
 * con la selección de nodos. Puro y sin efectos.
 */
export function setTabMultiEdgeSelection(
  state: TabsState,
  tabId: string,
  edgeIds: readonly string[],
  focusId?: string | null,
): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const uniq: string[] = [];
  const seen = new Set<string>();
  for (const raw of edgeIds) {
    if (typeof raw !== "string" || seen.has(raw) || !isValidEdgeId(tab.doc, raw)) continue;
    seen.add(raw);
    uniq.push(raw);
  }
  if (uniq.length === 0) return setTabEdgeSelection(state, tabId, null);
  const focus =
    typeof focusId === "string" && isValidEdgeId(tab.doc, focusId) ? focusId : uniq[0];
  const extras = uniq.filter((id) => id !== focus);
  const curExtras = tab.ui.multiEdgeSelection ?? [];
  const unchanged =
    tab.ui.edgeSelectionId === focus &&
    extras.length === curExtras.length &&
    extras.every((id, i) => id === curExtras[i]) &&
    tab.selectionId === null &&
    !(tab.ui.multiSelection && tab.ui.multiSelection.length > 0) &&
    !tab.ui.projectFicha &&
    tab.ui.editingId == null &&
    (extras.length > 0) === (tab.ui.multiEdgeSelection !== undefined);
  if (unchanged) return state;
  const ui: TabUi = { ...tab.ui, edgeSelectionId: focus, editingId: null };
  delete ui.multiSelection;
  delete ui.projectFicha;
  if (extras.length > 0) ui.multiEdgeSelection = extras;
  else delete ui.multiEdgeSelection;
  return updateTab(state, tabId, { selectionId: null, ui });
}

/**
 * Clic normal + Ctrl/Cmd/Shift+clic en un nexo:
 *  - sin `additive` → selecciona SÓLO ese nexo (vía `setTabEdgeSelection`);
 *  - con `additive` → lo AÑADE o QUITA de la selección múltiple de nexos; si
 *    no había ninguno, selecciona sólo ese. El foco pasa al primer restante
 *    si se quita el actual. Un id inválido no cambia nada. Puro.
 */
export function toggleTabEdgeSelection(
  state: TabsState,
  tabId: string,
  edgeId: string,
  additive = true,
): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const id = validEdgeSelectionId(tab.doc, edgeId);
  if (!id) return state;
  if (!additive) return setTabEdgeSelection(state, tabId, id);
  const cur = edgeSelectionIds(tab);
  if (cur.length === 0) return setTabEdgeSelection(state, tabId, id);
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  if (next.length === 0) return setTabEdgeSelection(state, tabId, null);
  return setTabMultiEdgeSelection(state, tabId, next, next[0]);
}

/**
 * Fija la selección múltiple de una pestaña (ids saneados: válidos, sin
 * duplicados). `focusId` es el foco principal (`selectionId`):
 *  - string válido → ese foco (aunque no esté en `ids`);
 *  - null → sin foco (todo queda como extras);
 *  - omitido → el primer id válido de `ids` o, si `ids` está vacío, el foco actual.
 * `ui.multiSelection` guarda sólo los extras (sin el foco); si no queda ninguno
 * se elimina (vuelve a selección simple).
 */
export function setTabMultiSelection(
  state: TabsState,
  tabId: string,
  ids: readonly string[],
  focusId?: string | null,
): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  const valid = new Set(tab.doc.nodes.map((n) => n.id));
  const uniq: string[] = [];
  const seen = new Set<string>();
  for (const raw of ids) {
    if (typeof raw !== "string" || seen.has(raw) || !valid.has(raw)) continue;
    seen.add(raw);
    uniq.push(raw);
  }
  let focus: string | null;
  if (focusId === null) focus = null;
  else if (typeof focusId === "string" && valid.has(focusId)) focus = focusId;
  else if (uniq.length > 0) focus = uniq[0];
  else focus = tab.selectionId && valid.has(tab.selectionId) ? tab.selectionId : null;
  const multi = uniq.filter((id) => id !== focus);
  const ui: TabUi = { ...clearEdgeSelectionUi(tab.ui) };
  if (multi.length > 0) ui.multiSelection = multi;
  else delete ui.multiSelection;
  if (focus === null && tab.ui.editingId) ui.editingId = null;
  if (focus !== null || multi.length > 0) delete ui.projectFicha;
  return updateTab(state, tabId, { selectionId: focus, ui });
}

/** Quita sólo la selección múltiple; el foco (`selectionId`) se conserva. */
export function clearTabMultiSelection(state: TabsState, tabId: string): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab || !tab.ui.multiSelection) return state;
  const ui: TabUi = { ...tab.ui };
  delete ui.multiSelection;
  return updateTab(state, tabId, { ui });
}

export function setTabViewport(
  state: TabsState,
  tabId: string,
  patch: Partial<TabViewport>,
): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  return updateTab(state, tabId, { viewport: { ...tab.viewport, ...patch } });
}

export function setTabUi(state: TabsState, tabId: string, patch: Partial<TabUi>): TabsState {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab) return state;
  return updateTab(state, tabId, { ui: { ...tab.ui, ...patch } });
}

export function setTabPresent(
  state: TabsState,
  tabId: string,
  present: PresentState | null,
): TabsState {
  return updateTab(state, tabId, { present });
}

// ------------------------------------------------------------------ sesión

/** Miga persistente de la sesión: título visible + ruta del archivo (sin ids efímeros). */
export interface SessionCrumb {
  title: string;
  path?: string;
}

export interface SessionTab {
  path: string;
  title: string;
  /** «Mapa de mapas»: migas de pan persistentes de la pestaña (si se abrió enlazada). */
  crumbs?: SessionCrumb[];
  /** Estado de UI persistente de la pestaña (modo, layout, filtro de tareas). */
  mode?: PlacementMode;
  layout?: EnramadaLayout;
  taskFilter?: EnramadaTaskFilter;
}

/** Tope de migas persistidas por pestaña. */
export const MAX_SESSION_CRUMBS = 16;

export interface SessionData {
  version: 1;
  tabs: SessionTab[];
  activePath: string | null;
}

/** Migas persistentes de una pestaña: título visible + ruta de archivo de cada miga (sin ids efímeros). */
export function sessionCrumbsOf(
  tab: Tab,
  allTabs: readonly Tab[],
): SessionCrumb[] {
  if (!tab.crumbs || tab.crumbs.length === 0) return [];
  const out: SessionCrumb[] = [];
  const total = tab.crumbs.length;
  for (let i = 0; i < total && out.length < MAX_SESSION_CRUMBS; i++) {
    const c = tab.crumbs[i];
    const title = typeof c.title === "string" ? c.title.trim().slice(0, 160) : "";
    if (!title) continue;
    const ref = c.tabId ? allTabs.find((t) => t.id === c.tabId) : undefined;
    const path =
      typeof c.path === "string" && c.path.trim()
        ? c.path.trim()
        : i === total - 1
          ? tab.filePath
          : ref?.filePath;
    const crumb: SessionCrumb = { title };
    if (path) crumb.path = path;
    out.push(crumb);
  }
  return out;
}

/**
 * Sesión serializable: sólo pestañas respaldadas por archivo (los borradores
 * sin guardar no se restauran a ciegas) más la ruta activa si la tiene. Cada
 * pestaña conserva sus migas de pan (`crumbs`) con la ruta de cada miga.
 */
export function sessionFromState(state: TabsState): SessionData {
  const active = activeTab(state);
  const seen = new Set<string>();
  const tabs: SessionTab[] = [];
  for (const t of state.tabs) {
    if (!t.filePath || false) continue;
    const key = normalizePath(t.filePath);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const entry: SessionTab = { path: t.filePath, title: t.title.slice(0, 160) };
    const crumbs = sessionCrumbsOf(t, state.tabs);
    if (crumbs.length > 0) entry.crumbs = crumbs;
    const mode = cleanPlacementMode(t.ui.mode);
    if (mode) entry.mode = mode;
    const layout = cleanTabLayout(t.ui.layout);
    if (layout) entry.layout = layout;
    const taskFilter = cleanTaskFilter(t.ui.taskFilter);
    if (taskFilter) entry.taskFilter = taskFilter;
    tabs.push(entry);
    if (tabs.length >= MAX_SESSION_TABS) break;
  }
  const activeKey = active?.filePath ? normalizePath(active.filePath) : "";
  const activePath = active?.filePath && seen.has(activeKey) ? active.filePath : null;
  return { version: 1, tabs, activePath };
}

export function serializeSession(state: TabsState): string {
  return JSON.stringify(sessionFromState(state));
}

/** Parseo tolerante de la sesión guardada; basura → sesión vacía. */
export function parseSession(raw: string | null | undefined): SessionData {
  const empty: SessionData = { version: 1, tabs: [], activePath: null };
  if (!raw || typeof raw !== "string") return empty;
  let data: unknown;
  try {
    data = JSON.parse(raw) as unknown;
  } catch {
    return empty;
  }
  if (!isObj(data)) return empty;
  const rawTabs = Array.isArray(data.tabs) ? data.tabs : [];
  const seen = new Set<string>();
  const tabs: SessionTab[] = [];
  for (const item of rawTabs) {
    const path =
      typeof item === "string"
        ? item.trim()
        : isObj(item) && typeof item.path === "string"
          ? item.path.trim()
          : "";
    if (!path) continue;
    const key = normalizePath(path);
    if (seen.has(key)) continue;
    seen.add(key);
    const title = isObj(item) && typeof item.title === "string" ? item.title.trim().slice(0, 160) : "";
    const tab: SessionTab = { path, title };
    const rawCrumbs = isObj(item) && Array.isArray(item.crumbs) ? item.crumbs : [];
    const crumbs: SessionCrumb[] = [];
    for (const c of rawCrumbs) {
      if (crumbs.length >= MAX_SESSION_CRUMBS) break;
      if (!isObj(c)) continue;
      const cTitle = typeof c.title === "string" ? c.title.trim().slice(0, 160) : "";
      if (!cTitle) continue;
      const cPath = typeof c.path === "string" && c.path.trim() ? c.path.trim() : undefined;
      crumbs.push(cPath ? { title: cTitle, path: cPath } : { title: cTitle });
    }
    if (crumbs.length > 0) tab.crumbs = crumbs;
    if (isObj(item)) {
      const mode = cleanPlacementMode(item.mode);
      if (mode) tab.mode = mode;
      const layout = cleanTabLayout(item.layout);
      if (layout) tab.layout = layout;
      const taskFilter = cleanTaskFilter(item.taskFilter);
      if (taskFilter) tab.taskFilter = taskFilter;
    }
    tabs.push(tab);
    if (tabs.length >= MAX_SESSION_TABS) break;
  }
  const ap = typeof data.activePath === "string" ? data.activePath.trim() : "";
  const activePath = ap && seen.has(normalizePath(ap)) ? ap : null;
  return { version: 1, tabs, activePath };
}

export interface RestoreEntry {
  doc: EnramadaDoc;
  path: string;
  fileName?: string | null;
  /** «Mapa de mapas»: migas persistentes de la pestaña (se remapean por ruta al restaurar). */
  crumbs?: SessionCrumb[];
  /** Estado de UI persistente (modo, layout, filtro de tareas). */
  mode?: PlacementMode;
  layout?: EnramadaLayout;
  taskFilter?: EnramadaTaskFilter;
}

export interface RestoreOptions {
  fallbackDoc?: () => EnramadaDoc;
  outlineOpen?: boolean;
  inspectorOpen?: boolean;
  analysisOpen?: boolean;
  analysisLayerOn?: boolean;
  analysisPerspective?: string | null;
}

/** Reconstruye el estado de pestañas al arrancar (sesión); si no hay nada, demo. */
export function restoreTabs(
  entries: RestoreEntry[],
  activePath?: string | null,
  opts: RestoreOptions = {},
): TabsState {
  let state: TabsState = { tabs: [], activeTabId: "" };
  for (const e of entries) {
    if (!e.path || !e.path.trim()) continue;
    const res = openTab(
      state,
      { doc: e.doc, path: e.path, fileName: e.fileName ?? baseNameOf(e.path) },
      {
        outlineOpen: opts.outlineOpen,
        inspectorOpen: opts.inspectorOpen,
        analysisOpen: opts.analysisOpen,
        analysisLayerOn: opts.analysisLayerOn,
        analysisPerspective: opts.analysisPerspective,
        mode: cleanPlacementMode(e.mode) ?? cleanPlacementMode(e.doc.placementMode),
        layout: cleanTabLayout(e.layout) ?? cleanTabLayout(e.doc.layout),
        taskFilter: cleanTaskFilter(e.taskFilter),
      },
    );
    state = res.state;
  }
  if (state.tabs.length === 0) {
    const tab = makeTab({
      id: "tab-1",
      doc: (opts.fallbackDoc ?? demoDoc)(),
      outlineOpen: opts.outlineOpen,
      inspectorOpen: opts.inspectorOpen,
      analysisOpen: opts.analysisOpen,
      analysisLayerOn: opts.analysisLayerOn,
      analysisPerspective: opts.analysisPerspective,
    });
    return { tabs: [tab], activeTabId: tab.id };
  }
  /* «Mapa de mapas»: rehidrata las migas persistentes enlazando tabIds por ruta. */
  for (const e of entries) {
    if (!e.crumbs || e.crumbs.length === 0) continue;
    const owner = findTabByPath(state, e.path);
    if (!owner) continue;
    const total = Math.min(e.crumbs.length, MAX_SESSION_CRUMBS);
    const restoredCrumbs: TabCrumb[] = [];
    for (let i = 0; i < total; i++) {
      const c = e.crumbs[i];
      const title = typeof c.title === "string" ? c.title.trim().slice(0, 160) : "";
      if (!title) continue;
      const isLast = i === total - 1;
      const path = isLast ? owner.filePath : c.path;
      const ref = path ? findTabByPath(state, path) : undefined;
      const crumb: TabCrumb = { title };
      if (isLast) crumb.tabId = owner.id;
      else if (ref) crumb.tabId = ref.id;
      if (path) crumb.path = path;
      restoredCrumbs.push(crumb);
    }
    if (restoredCrumbs.length > 0) state = updateTab(state, owner.id, { crumbs: restoredCrumbs });
  }
  const want = activePath ? findTabByPath(state, activePath) : undefined;
  return { ...state, activeTabId: want ? want.id : state.tabs[0].id };
}

// ------------------------------------------------------------------ historial de navegación (Atrás/Adelante)

/** Entrada del historial de navegación entre mapas (por ventana). */
export interface NavEntry {
  /** Ruta del `.enramada` (clave de la entrada). */
  path: string;
  /** Pestaña abierta que la mostraba (puede quedar obsoleta si se cerró). */
  tabId?: string;
  title: string;
}

/** Pila de navegación + índice actual (-1 = vacía). */
export interface NavHistory {
  entries: NavEntry[];
  index: number;
}

/** Tope de entradas del historial de navegación. */
export const NAV_HISTORY_LIMIT = 40;

function cleanNavTitle(raw: unknown, path: string): string {
  const s = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  return (s || baseNameOf(path)).slice(0, 160);
}

/**
 * Apila una entrada en el historial de navegación (inmutable): si el destino
 * es el mismo que la entrada actual (misma ruta normalizada) la actualiza en
 * sitio; si no, recorta el futuro (Adelante) y apila al final respetando el
 * tope. Ruta vacía o inválida → no cambia nada.
 */
export function pushNavEntry(
  history: NavHistory,
  entry: { path?: unknown; tabId?: unknown; title?: unknown },
  limit: number = NAV_HISTORY_LIMIT,
): NavHistory {
  if (!isObj(entry)) return history;
  const path = typeof entry.path === "string" ? entry.path.trim() : "";
  if (!path) return history;
  const tabId = typeof entry.tabId === "string" && entry.tabId.trim() ? entry.tabId.trim() : undefined;
  const next: NavEntry = tabId
    ? { path, tabId, title: cleanNavTitle(entry.title, path) }
    : { path, title: cleanNavTitle(entry.title, path) };
  const len = history.entries.length;
  const index = Math.min(Math.max(history.index, -1), len - 1);
  const cur = index >= 0 ? history.entries[index] : undefined;
  if (cur && normalizePath(cur.path) === normalizePath(path)) {
    if (cur.path === next.path && cur.title === next.title && (cur.tabId ?? "") === (next.tabId ?? "")) {
      return history;
    }
    const entries = history.entries.slice();
    entries[index] = next;
    return { entries, index };
  }
  const kept = index >= 0 ? history.entries.slice(0, index + 1) : [];
  let entries = [...kept, next];
  const top = Math.max(1, Math.floor(Number.isFinite(limit) ? limit : NAV_HISTORY_LIMIT));
  if (entries.length > top) entries = entries.slice(entries.length - top);
  return { entries, index: entries.length - 1 };
}

/** Entrada anterior (Atrás) o null si no hay pila. */
export function navBackEntry(history: NavHistory): NavEntry | null {
  const index = history.index;
  if (!Number.isInteger(index) || index <= 0 || index > history.entries.length) return null;
  return history.entries[index - 1] ?? null;
}

/** Entrada siguiente (Adelante) o null si no hay pila. */
export function navForwardEntry(history: NavHistory): NavEntry | null {
  const index = history.index;
  if (!Number.isInteger(index) || index < 0 || index >= history.entries.length - 1) return null;
  return history.entries[index + 1] ?? null;
}

export function canNavBack(history: NavHistory): boolean {
  return navBackEntry(history) !== null;
}

export function canNavForward(history: NavHistory): boolean {
  return navForwardEntry(history) !== null;
}

/** Mueve el índice actual (inmutable); fuera de rango o igual → no cambia. */
export function setNavIndex(history: NavHistory, index: number): NavHistory {
  if (!Number.isInteger(index) || index < 0 || index >= history.entries.length || index === history.index) {
    return history;
  }
  return { ...history, index };
}

/** Parchea una entrada del historial (p. ej. fijar el tabId al reabrir); inmutable. */
export function patchNavEntry(history: NavHistory, index: number, patch: Partial<NavEntry>): NavHistory {
  if (!Number.isInteger(index) || index < 0 || index >= history.entries.length) return history;
  const cur = history.entries[index];
  const path = typeof patch.path === "string" && patch.path.trim() ? patch.path.trim() : cur.path;
  const tabId =
    patch.tabId !== undefined
      ? typeof patch.tabId === "string" && patch.tabId.trim()
        ? patch.tabId.trim()
        : undefined
      : cur.tabId;
  const title = cleanNavTitle(patch.title !== undefined ? patch.title : cur.title, path);
  if (path === cur.path && title === cur.title && (tabId ?? "") === (cur.tabId ?? "")) return history;
  const next: NavEntry = tabId ? { path, tabId, title } : { path, title };
  const entries = history.entries.slice();
  entries[index] = next;
  return { entries, index: history.index };
}

/** Frames para «Cómo creció»: pasado + presente, recortado a los últimos `max`. */
export function historyFrames(tab: Pick<Tab, "past" | "doc">, max = 40): EnramadaDoc[] {
  const frames = [...tab.past, tab.doc];
  return frames.length > max ? frames.slice(frames.length - max) : frames;
}
