import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type ClipboardEvent as ReactClipboardEvent, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";import { ENRAMADA_TASK_STATUS_COLORS, nodeMatchesTaskFilter, taskFilterActive, taskRollupOf, type EnramadaIcon } from "../doc";import { descendantCount, docToMap, enramadaNumbering, rootOf, visibleTreeRows } from "../../core/model";import { applyOutlineText, indentOutlineSelection, outlineBackspaceIndent, outlineEnterIndent, outlineTextFromMap, parseOutlineTextLines } from "../../core/outlineText";import { extractOutlineFromAi } from "../../core/outlinePrompt";import { useActiveTab, useApp, useStrings } from "../store";
import type { Lang } from "../../strings";import { Icon } from "./Icon";import { Minimap } from "./Minimap";import { OutlinePromptBox } from "./OutlinePromptBox";import { cxT } from "../../i18n/cx";import { cxFmt } from "../i18nText";

/** Texto en los 5 idiomas activos (es, en, pt, fr, de). */
function tr(lang: Lang, es: string, en: string, pt: string, fr: string, de: string): string { return cxT(lang, es, en, pt, fr, de); }

const ICON_GLYPH: Record<EnramadaIcon, string> = {
  idea: "✦",
  question: "?",
  alert: "!",
  check: "✓",
  flag: "⚑",
  star: "★",
  priority1: "1",
  priority2: "2",
  priority3: "3",
  heart: "♥",
};

/** Debounce del modo texto antes de aplicar al mapa (ms). */
const OUTLINE_TEXT_DEBOUNCE_MS = 350;

/* Divisor manual del panel: cada modo (árbol / texto) recuerda su ancho. */
const OUTLINE_W_KEY = "enramada.outline.width.v2";
const OUTLINE_LEGACY_W_KEY = "enramada.outline.width.v1";
const OUTLINE_LIMITS: Record<"tree" | "text", { min: number; max: number; def: number }> = {
  tree: { min: 200, max: 560, def: 264 },
  text: { min: 300, max: 760, def: 440 },
};
type OutlineWidths = Record<"tree" | "text", number>;
function clampOutlineW(w: number, mode: "tree" | "text"): number {
  const l = OUTLINE_LIMITS[mode];
  return Math.min(l.max, Math.max(l.min, Math.round(w)));
}
function readOutlineWidths(): OutlineWidths {
  const out: OutlineWidths = { tree: OUTLINE_LIMITS.tree.def, text: OUTLINE_LIMITS.text.def };
  try {
    const raw = localStorage.getItem(OUTLINE_W_KEY);
    if (raw) {
      const p = JSON.parse(raw) as { tree?: unknown; text?: unknown };
      if (typeof p.tree === "number") out.tree = clampOutlineW(p.tree, "tree");
      if (typeof p.text === "number") out.text = clampOutlineW(p.text, "text");
      return out;
    }
    const legacy = localStorage.getItem(OUTLINE_LEGACY_W_KEY);
    const n = legacy != null ? Number(legacy) : NaN;
    if (Number.isFinite(n)) out.tree = clampOutlineW(n, "tree");
  } catch {
    // sin almacenamiento
  }
  return out;
}

export function Outline(): JSX.Element | null {
  const S = useStrings();
  const tab = useActiveTab();
  const doc = tab.doc;
  const selectedId = tab.selectionId;
  const revealNode = useApp((s) => s.revealNode);
  const toggleCollapsed = useApp((s) => s.toggleCollapsed);
  const moveSibling = useApp((s) => s.moveSibling);
  const setOutlineOpen = useApp((s) => s.setOutlineOpen);
  const lang = useApp((s) => s.lang);
  const mode = useApp((s) => s.outlineMode);
  const setMode = useApp((s) => s.setOutlineMode);
  const [hoverId, setHoverId] = useState<string | null>(null);

  /* Divisor manual del ancho (ratón/táctil y teclado): ancho propio por modo. */
  const [widths, setWidths] = useState<OutlineWidths>(readOutlineWidths);
  const outlineW = widths[mode];
  const widthLimit = OUTLINE_LIMITS[mode];
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const outlineWRef = useRef(outlineW);
  outlineWRef.current = outlineW;
  const setOutlineW = (next: number | ((w: number) => number)): void => {
    setWidths((prev) => {
      const m = modeRef.current;
      const cur = prev[m];
      const value = typeof next === "function" ? next(cur) : next;
      return { ...prev, [m]: clampOutlineW(value, m) };
    });
  };
  const [resizing, setResizing] = useState(false);
  const resizeDragRef = useRef<{ startX: number; startW: number } | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(OUTLINE_W_KEY, JSON.stringify(widths));
    } catch {
      // sin almacenamiento
    }
  }, [widths]);
  useEffect(() => {
    if (!resizing) return undefined;
    const onMove = (ev: PointerEvent): void => {
      const d = resizeDragRef.current;
      if (!d) return;
      setOutlineW(d.startW + ev.clientX - d.startX);
    };
    const onUp = (): void => {
      resizeDragRef.current = null;
      setResizing(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    try {
      document.body.classList.add("outline-resizing");
    } catch {
      // sin body
    }
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      try {
        document.body.classList.remove("outline-resizing");
      } catch {
        // sin body
      }
    };
  }, [resizing]);
  const onResizeDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    resizeDragRef.current = { startX: e.clientX, startW: outlineWRef.current };
    setResizing(true);
  };
  const onResizeKey = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setOutlineW((w) => w - (e.shiftKey ? 48 : 24));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setOutlineW((w) => w + (e.shiftKey ? 48 : 24));
    } else if (e.key === "Home") {
      e.preventDefault();
      setOutlineW(OUTLINE_LIMITS[modeRef.current].def);
    }
  };

  const map = useMemo(() => docToMap(doc), [doc]);
  const [text, setText] = useState(() => (mode === "text" ? outlineTextFromMap(map) : ""));
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const textRef = useRef(text);
  const prevTabRef = useRef(tab.id);
  const prevModeRef = useRef(mode);
  /** Cambios pendientes del textarea (debounce) ligados a su pestaña. */
  const pendingRef = useRef<{ tabId: string; text: string } | null>(null);
  const timerRef = useRef<number | null>(null);
  /** Selección/caret a restaurar tras una edición estructural (Tab/Enter). */
  const selectionRef = useRef<{ start: number; end: number } | null>(null);

  const root = useMemo(() => rootOf(map), [map]);
  const rows = useMemo(() => visibleTreeRows(map), [map]);
  const numbers = useMemo(() => (map.numbering === true ? enramadaNumbering(map) : null), [map]);
  const filter = tab.ui.taskFilter;
  const filterOn = taskFilterActive(filter);
  const kidCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of doc.nodes) {
      if (!n.parentId) continue;
      counts.set(n.parentId, (counts.get(n.parentId) ?? 0) + 1);
    }
    return counts;
  }, [doc]);
  /* Posición de cada nodo entre sus hermanos (orden del documento): habilita
   * los botones subir/bajar sólo si hay hermano en esa dirección. */
  const siblingPos = useMemo(() => {
    const totals = new Map<string, number>();
    for (const n of doc.nodes) {
      if (n.parentId) totals.set(n.parentId, (totals.get(n.parentId) ?? 0) + 1);
    }
    const seen = new Map<string, number>();
    const out = new Map<string, { index: number; total: number }>();
    for (const n of doc.nodes) {
      if (!n.parentId) continue;
      const index = (seen.get(n.parentId) ?? 0) + 1;
      seen.set(n.parentId, index);
      out.set(n.id, { index, total: totals.get(n.parentId) ?? 1 });
    }
    return out;
  }, [doc]);
  /* En táctil/tableta los botones de reordenar tienen blanco de 44 px. */
  const coarse =
    typeof window !== "undefined"
    && typeof window.matchMedia === "function"
    && window.matchMedia("(pointer: coarse)").matches;
  const moveBtnStyle = (visible: boolean, enabled: boolean): CSSProperties => ({
    visibility: visible ? "visible" : "hidden",
    opacity: enabled ? 1 : 0.35,
    width: coarse ? 44 : 22,
    height: coarse ? 44 : 26,
    minWidth: coarse ? 44 : undefined,
    minHeight: coarse ? 44 : undefined,
    padding: 0,
    flex: "none",
    cursor: enabled ? "pointer" : "default",
  });

  /* ---- Modo texto: debounce + flush (aplica al mapa fresco vía store) ---- */
  const clearTimer = (): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  const flushPending = (): void => {
    clearTimer();
    const p = pendingRef.current;
    pendingRef.current = null;
    if (!p) return;
    /* Sólo a la pestaña dueña del texto (si se cambió de pestaña, se descarta). */
    if (useApp.getState().activeTabId === p.tabId) useApp.getState().setOutlineText(p.text);
  };
  const queueApply = (value: string, tabId: string): void => {
    pendingRef.current = { tabId, text: value };
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      flushPending();
    }, OUTLINE_TEXT_DEBOUNCE_MS);
  };
  /* Al desmontar el panel (cerrar Esquema): aplica lo pendiente sin perder datos. */
  useEffect(() => {
    return () => {
      flushPending();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Sincroniza el textarea con el mapa cuando cambia FUERA (otra acción, undo,
   * cambio de pestaña…) y el textarea no tiene el foco; si el mapa ya tiene
   * los mismos títulos/estructura que el texto local, no lo reescribe. */
  useEffect(() => {
    const tabChanged = prevTabRef.current !== tab.id;
    prevTabRef.current = tab.id;
    const modeChanged = prevModeRef.current !== mode;
    prevModeRef.current = mode;
    if (tabChanged && pendingRef.current && pendingRef.current.tabId !== tab.id) {
      pendingRef.current = null;
      clearTimer();
    }
    if (mode !== "text") return;
    if (!tabChanged && !modeChanged) {
      const ta = taRef.current;
      if (ta && document.activeElement === ta) return;
      const local = textRef.current;
      if (local && applyOutlineText(map, local) === map) return;
    }
    const next = outlineTextFromMap(map);
    textRef.current = next;
    setText(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, map, tab.id]);
  /* Restaura caret/selección tras Tab/Shift+Tab/Enter (el valor es controlado). */
  useLayoutEffect(() => {
    if (mode !== "text") return;
    const ta = taRef.current;
    const sel = selectionRef.current;
    if (!ta || !sel) return;
    selectionRef.current = null;
    ta.focus();
    try {
      ta.setSelectionRange(sel.start, sel.end);
    } catch {
      /* algunos WebView limitan setSelectionRange; el foco ya está puesto */
    }
  }, [text, mode]);

  const switchMode = (next: "tree" | "text"): void => {
    if (next === mode) return;
    if (mode === "text") flushPending();
    selectionRef.current = null;
    if (next === "text") {
      flushPending();
      const initial = outlineTextFromMap(map);
      textRef.current = initial;
      pendingRef.current = null;
      setText(initial);
    }
    setMode(next);
  };

  const commitText = (value: string, sel: { start: number; end: number }): void => {
    selectionRef.current = sel;
    textRef.current = value;
    setText(value);
    queueApply(value, tab.id);
  };

  const onTextChange = (e: ChangeEvent<HTMLTextAreaElement>): void => {
    const value = e.target.value;
    textRef.current = value;
    setText(value);
    queueApply(value, tab.id);
  };

  const onTextKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>): void => {
    const ta = e.currentTarget;
    if (e.key === "Backspace" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const res = outlineBackspaceIndent(ta.value, ta.selectionStart, ta.selectionEnd);
      if (res) {
        e.preventDefault();
        if (res.text !== ta.value || res.selStart !== ta.selectionStart || res.selEnd !== ta.selectionEnd) {
          commitText(res.text, { start: res.selStart, end: res.selEnd });
        }
        return;
      }
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const res = indentOutlineSelection(ta.value, ta.selectionStart, ta.selectionEnd, e.shiftKey);
      if (res.text === ta.value && res.selStart === ta.selectionStart && res.selEnd === ta.selectionEnd) return;
      commitText(res.text, { start: res.selStart, end: res.selEnd });
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const { insert } = outlineEnterIndent(ta.value, start);
      const nextText = ta.value.slice(0, start) + insert + ta.value.slice(end);
      const caret = start + insert.length;
      commitText(nextText, { start: caret, end: caret });
    }
  };

  /* Cualquier texto pegado (plano o respuesta de IA) pasa el mapa a modo
   * Ordenado para que la estructura se vea colocada automáticamente; después
   * puede volver a Libre. La respuesta de una IA (bloque cercado ``` o ~~~)
   * se limpia y REEMPLAZA todo el esquema en un solo paso. Un pegado que solo
   * retoca el esquema actual (p. ej. re-pegar el texto tras cambiar un nodo)
   * se aplica como edición normal: sin sorpresa visual ni aviso de IA. */
  const onTextPaste = (e: ReactClipboardEvent<HTMLTextAreaElement>): void => {
    const raw = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
    if (!raw) return;
    const st = useApp.getState();
    if (st.tabs.some((t) => t.id === tab.id)) st.setPlacementMode("structured");
    const { text: cleaned, looksLikeOutline, fenced } = extractOutlineFromAi(raw);
    if (!looksLikeOutline || !cleaned) return;
    e.preventDefault();
    if (cleaned === textRef.current) return;
    const beforeLines = parseOutlineTextLines(textRef.current);
    const afterLines = parseOutlineTextLines(cleaned);
    let sameLines = 0;
    if (beforeLines.length > 0 && beforeLines.length === afterLines.length) {
      for (let i = 0; i < beforeLines.length; i++) {
        if (beforeLines[i].title.trim().toLowerCase() === afterLines[i].title.trim().toLowerCase()) sameLines++;
      }
    }
    const inPlaceEdit = beforeLines.length > 0 && beforeLines.length === afterLines.length && sameLines / beforeLines.length >= 0.6;
    const fromAi = fenced && !inPlaceEdit;
    clearTimer();
    pendingRef.current = null;
    commitText(cleaned, { start: cleaned.length, end: cleaned.length });
    flushPending();
    if (!fromAi) return;
    useApp.getState().autoFormatGeneratedMap("outlineText");
    useApp
      .getState()
      .notify(
        tr(
          lang,
          "Esquema creado desde la respuesta de la IA",
          "Outline created from the AI answer",
          "Esquema criado a partir da resposta da IA",
          "Plan créé à partir de la réponse de l’IA",
          "Gliederung aus der KI-Antwort erstellt",
        ),
      );
  };

  /* Al perder el foco, sincroniza el textarea con el mapa real: si mientras
   * tanto se deshizo/rehizo o cambió la escena, el texto no queda obsoleto. */
  const syncTextFromMap = (): void => {
    const st = useApp.getState();
    const cur = st.tabs.find((t) => t.id === st.activeTabId);
    if (!cur) return;
    const next = outlineTextFromMap(docToMap(cur.doc));
    if (next === textRef.current) return;
    clearTimer();
    pendingRef.current = null;
    textRef.current = next;
    setText(next);
  };
  const onTextBlur = (): void => {
    flushPending();
    window.setTimeout(syncTextFromMap, 0);
  };



  const panelTitle = mode === "text" ? S.outline.textPanelTitle : S.outline.title;

  return (
    <aside
      className={`outline panel${mode === "text" ? " is-text" : ""}${resizing ? " is-resizing" : ""}`}
      aria-label={panelTitle}
      data-testid="outline"
      data-mode={mode}
      style={{ "--outline-w": `${outlineW}px` } as CSSProperties}
    >
      <div className="panel-head">
        <h2 className="panel-title">{panelTitle}</h2>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setOutlineOpen(false)}
          aria-label={S.actions.close}
          title={S.actions.close}
        >
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="outline-mode" role="group" aria-label={S.outline.title}>
        <button
          type="button"
          className={`outline-mode-btn${mode === "tree" ? " is-active" : ""}`}
          data-testid="outline-mode-tree"
          aria-pressed={mode === "tree"}
          onClick={() => switchMode("tree")}
        >
          {S.outline.modeTree}
        </button>
        <button
          type="button"
          className={`outline-mode-btn${mode === "text" ? " is-active" : ""}`}
          data-testid="outline-mode-text"
          aria-pressed={mode === "text"}
          onClick={() => switchMode("text")}
        >
          {S.outline.modeText}
        </button>
      </div>
      {mode === "tree" ? (
        <>
          {/* Vista general del mapa dentro del propio panel (no es un panel flotante). */}
          <Minimap />
          <div className="outline-body" data-testid="outline-list">
            {rows.length === 0 ? (
              <p className="panel-empty">{S.outline.empty}</p>
            ) : (
              rows.map(({ node, depth }) => {
                const isRoot = !!root && node.id === root.id;
                const kids = kidCount.get(node.id) ?? 0;
                const hidden = node.collapsed ? descendantCount(map, node.id) : 0;
                const selected = node.id === selectedId;
                const rollup = node.task ? null : taskRollupOf(map, node.id);
                const dimmed = filterOn && !nodeMatchesTaskFilter(node, filter);
                const pct = node.task ? (node.task.status === "done" ? 100 : node.task.progress) : null;
                const statusColor = node.task ? ENRAMADA_TASK_STATUS_COLORS[node.task.status] : null;
                const sp = siblingPos.get(node.id);
                const canUp = !!sp && sp.index > 1;
                const canDown = !!sp && sp.index < sp.total;
                /* Botones discretos de reordenar: sólo visibles en la fila elegida o bajo el ratón. */
                const showMove = !isRoot && (selected || hoverId === node.id);
                return (
                  <div
                    key={node.id}
                    className={`outline-row${selected ? " is-selected" : ""}${dimmed ? " is-dimmed" : ""}`}
                    data-testid={`outline-row-${node.id}`}
                    data-status={node.task?.status ?? undefined}
                    style={{ paddingLeft: 6 + depth * 15 }}
                    onMouseEnter={() => setHoverId(node.id)}
                    onMouseLeave={() => setHoverId((cur) => (cur === node.id ? null : cur))}
                  >
                    {kids > 0 ? (
                      <button
                        type="button"
                        className="outline-chev"
                        data-testid={`outline-toggle-${node.id}`}
                        onClick={() => toggleCollapsed(node.id)}
                        aria-label={node.collapsed ? S.outline.expand : S.outline.collapse}
                        aria-expanded={!node.collapsed}
                        title={node.collapsed ? S.outline.expand : S.outline.collapse}
                      >
                        <Icon name={node.collapsed ? "chevronRight" : "chevronDown"} size={14} />
                      </button>
                    ) : (
                      <span className="outline-chev outline-chev-void" aria-hidden="true">
                        <span className="outline-dot" />
                      </span>
                    )}
                    <button
                      type="button"
                      className="outline-title"
                      data-testid={`outline-node-${node.id}`}
                      onClick={() => {
                        revealNode(node.id, { center: true });
                        // En pantalla estrecha el esquema es una hoja: al elegir, se cierra.
                        if (window.matchMedia("(max-width: 899px)").matches) setOutlineOpen(false);
                      }}
                      aria-current={selected ? "true" : undefined}
                      title={
                        node.note
                          ? `${node.title}${node.linkText ? ` — ${node.linkText}` : ""} — ${node.note}`
                          : `${node.title}${node.linkText ? ` — ${node.linkText}` : ""}`
                      }
                    >
                      <span className={`outline-label${node.title.includes("\n") ? " outline-label-multi" : ""}`}>
                        {numbers && numbers.get(node.id) ? (
                          <span className="outline-num" data-testid={`outline-num-${node.id}`}>
                            {numbers.get(node.id)}
                          </span>
                        ) : null}
                        {node.icon ? (
                          <span className="outline-icon" data-icon={node.icon} title={S.marks.icons[node.icon]} aria-hidden="true">
                            {ICON_GLYPH[node.icon]}
                          </span>
                        ) : null}
                        {node.color ? (
                          <span className="outline-color" style={{ background: node.color }} aria-hidden="true" />
                        ) : null}
                        {node.title || "…"}
                        {isRoot ? <span className="outline-root"> · {S.inspector.rootTag}</span> : null}
                        {!isRoot && node.linkText ? (
                          <span
                            className="outline-edge-text"
                            data-testid={`outline-edge-text-${node.id}`}
                            title={cxFmt(lang, "Texto del nexo: {v0}", "Link text: {v0}", { v0: node.linkText }, "Texto do nexo: {v0}", "Texte du lien : {v0}", "Linktext: {v0}")}
                          >
                            {" — "}
                            {node.linkText}
                          </span>
                        ) : null}
                      </span>
                      {node.task ? (
                        <span
                          className="outline-task"
                          data-status={node.task.status}
                          title={`${S.tasks.statuses[node.task.status]} · ${pct}%${node.task.owner ? ` · ${node.task.owner}` : ""}`}
                        >
                          <i className="task-dot" style={{ background: statusColor ?? undefined }} aria-hidden="true" />
                          <span className="outline-task-pct">{pct}%</span>
                        </span>
                      ) : rollup ? (
                        <span
                          className="outline-task outline-rollup"
                          title={S.tasks.rollupText
                            .replace("{done}", String(rollup.done))
                            .replace("{total}", String(rollup.total))
                            .replace("{pct}", String(rollup.progress))}
                        >
                          <i className="task-dot" style={{ background: ENRAMADA_TASK_STATUS_COLORS[rollup.status] }} aria-hidden="true" />
                          <span className="outline-task-pct">
                            {rollup.done}/{rollup.total}
                          </span>
                        </span>
                      ) : null}
                      {node.pinned === true ? (
                        <span className="outline-pin" title={S.layout.pinned} aria-hidden="true">
                          <Icon name="pin" size={12} />
                        </span>
                      ) : null}
                      {hidden > 0 && <span className="outline-count">+{hidden}</span>}
                      {node.note?.trim() ? <span className="outline-note" aria-hidden="true" /> : null}
                    </button>
                    {!isRoot && (
                      <>
                        <button
                          type="button"
                          className="outline-chev"
                          data-testid={`outline-up-${node.id}`}
                          onClick={() => moveSibling(node.id, -1)}
                          disabled={!canUp}
                          tabIndex={showMove ? 0 : -1}
                          aria-label={S.outline.moveUp}
                          title={S.outline.moveUp}
                          style={moveBtnStyle(showMove, canUp)}
                        >
                          <Icon name="collapse" size={13} />
                        </button>
                        <button
                          type="button"
                          className="outline-chev"
                          data-testid={`outline-down-${node.id}`}
                          onClick={() => moveSibling(node.id, 1)}
                          disabled={!canDown}
                          tabIndex={showMove ? 0 : -1}
                          aria-label={S.outline.moveDown}
                          title={S.outline.moveDown}
                          style={moveBtnStyle(showMove, canDown)}
                        >
                          <Icon name="expand" size={13} />
                        </button>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="outline-text-mode" data-testid="outline-text-mode">
          <OutlinePromptBox />
          <p className="outline-text-hint">{S.outline.textHint}</p>
          <textarea
            ref={taRef}
            className="outline-text"
            data-testid="outline-text"
            aria-label={S.outline.textAria}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
            autoFocus
            value={text}
            onChange={onTextChange}
            onKeyDown={onTextKeyDown}
            onPaste={onTextPaste}
            onBlur={onTextBlur}
          />
        </div>
      )}
      <div
        className="outline-resizer"
        data-testid="outline-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={tr(lang, "Ajustar ancho del esquema", "Resize outline width", "Ajustar largura do esquema", "Ajuster la largeur du plan", "Breite der Gliederung anpassen")}
        aria-valuemin={widthLimit.min}
        aria-valuemax={widthLimit.max}
        aria-valuenow={outlineW}
        title={tr(
          lang,
          "Arrastra para ajustar el ancho del esquema · doble clic para restablecer",
          "Drag to resize the outline · double-click to reset",
          "Arraste para ajustar a largura do esquema · duplo clique para restaurar",
          "Glissez pour ajuster la largeur du plan · double-clic pour réinitialiser",
          "Ziehen, um die Breite der Gliederung anzupassen · Doppelklick zum Zurücksetzen",
        )}
        tabIndex={0}
        onPointerDown={onResizeDown}
        onDoubleClick={() => setOutlineW(OUTLINE_LIMITS[mode].def)}
        onKeyDown={onResizeKey}
      />
    </aside>
  );
}
