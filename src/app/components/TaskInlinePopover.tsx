import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";import { ENRAMADA_MAX_OWNER, ENRAMADA_TASK_PRIORITIES, ENRAMADA_TASK_STATUSES, ENRAMADA_TASK_STATUS_COLORS, cleanEnramadaDue, docToMap, enramadaDueStatus, enramadaTodayYmd, nodeById, type EnramadaMap, type EnramadaNode, type EnramadaTask, type EnramadaTaskPriority, type EnramadaTaskStatus } from "../../core/model";import { useActiveTab, useApp, useStrings } from "../store";import { Icon } from "./Icon";

/** Anclaje en px locales del escenario (`.stage`). */
export interface TaskPopAnchor {
  /** Centro X del pie de tarea del nodo. */
  cx: number;
  /** Borde superior de la caja del nodo. */
  top: number;
  /** Borde inferior de la caja del nodo. */
  bottom: number;
}

export interface TaskInlinePopoverProps {
  nodeId: string;
  anchor: TaskPopAnchor;
  /** Tamaño del escenario (px CSS) para acotar el popover dentro de él. */
  stageW: number;
  stageH: number;
  onClose: () => void;
}

interface PopPos {
  left: number;
  top: number;
  placement: "top" | "bottom";
  arrowX: number;
  maxH: number;
}

const POP_MARGIN = 8;
const POP_GAP = 10;
const PRESETS = [0, 25, 50, 75, 100] as const;

/** Colores de prioridad (chips): alta rojo, media ámbar, baja cielo. */
const PRIORITY_COLORS: Record<EnramadaTaskPriority, string> = {
  high: "#f87171",
  medium: "#fbbf24",
  low: "#7dd3fc",
};

const clampNum = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Suma días a una fecha local `YYYY-MM-DD` (mediodía local: sin sustos de DST). */
function addDaysYmd(ymd: string, days: number): string {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  const dt = new Date(y, m - 1, d + days, 12, 0, 0, 0);
  return `${String(dt.getFullYear()).padStart(4, "0")}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate(),
  ).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ */

export function TaskInlinePopover(props: TaskInlinePopoverProps): JSX.Element | null {
  const { nodeId, onClose } = props;
  const tab = useActiveTab();
  const map = useMemo(() => docToMap(tab.doc), [tab.doc]);
  const node = nodeById(map, nodeId);
  const task = node?.task;
  const missing = !node || !task;

  /* Nodo o tarea desaparecen (borrado, plegado, deshacer…): cerrar solo. */
  useEffect(() => {
    if (missing) onClose();
  }, [missing, onClose]);

  if (!node || !task) return null;
  return <TaskInlineForm key={nodeId} {...props} node={node} task={task} map={map} />;
}

/* ------------------------------------------------------------------ */

function TaskInlineForm({
  nodeId,
  anchor,
  stageW,
  stageH,
  onClose,
  node,
  task,
  map,
}: TaskInlinePopoverProps & { node: EnramadaNode; task: EnramadaTask; map: EnramadaMap }): JSX.Element {
  const S = useStrings();
  const setNodeTask = useApp((s) => s.setNodeTask);

  const panelRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const ownerRef = useRef<HTMLInputElement>(null);
  const [pos, setPos] = useState<PopPos | null>(null);

  const [ownerDraft, setOwnerDraft] = useState(task.owner);
  const lastOwnerRef = useRef(task.owner);

  const done = task.status === "done";
  const pct = done ? 100 : task.progress;
  const statusColor = ENRAMADA_TASK_STATUS_COLORS[task.status];
  const todayYmd = enramadaTodayYmd();
  const tomorrowYmd = addDaysYmd(todayYmd, 1);
  const weekYmd = addDaysYmd(todayYmd, 7);
  const dueStatus = task.due ? enramadaDueStatus(task.due, todayYmd) : "";
  const overdue = dueStatus === "overdue" && !done;
  const dueToday = dueStatus === "today" && !done;

  /* Responsables existentes del mapa (únicos, máx. 8) para el datalist. */
  const owners = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const n of map.nodes) {
      const o = (n.task?.owner ?? "").trim();
      if (!o || seen.has(o)) continue;
      seen.add(o);
      out.push(o);
      if (out.length >= 8) break;
    }
    return out;
  }, [map]);
  const listId = `task-pop-owners-${nodeId}`;

  /* Borrador del responsable: sincroniza cambios externos salvo mientras se escribe. */
  useEffect(() => {
    if (document.activeElement === ownerRef.current) return;
    if (lastOwnerRef.current === task.owner) return;
    lastOwnerRef.current = task.owner;
    setOwnerDraft(task.owner);
  }, [task.owner]);

  /* Foco inicial en el panel (sin scroll): teclado y lector de pantalla dentro. */
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }, []);

  /* La rueda dentro del popover no debe hacer zoom del lienzo (listener nativo
   * del Stage sobre `.stage`, ancestro del popover). */
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent): void => {
      e.stopPropagation();
    };
    el.addEventListener("wheel", onWheel, { passive: true });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /* Esc cierra (captura). Sólo si el foco está dentro del popover: si otro
   * overlay (Presentar, diálogo, paleta) tiene el foco, su Esc sigue siendo suyo. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape" && e.key !== "Esc") return;
      const panel = panelRef.current;
      if (!panel) return;
      const t = e.target as Node | null;
      const active = typeof document !== "undefined" ? document.activeElement : null;
      const inside = (t !== null && panel.contains(t)) || (active !== null && panel.contains(active));
      if (!inside) return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  /* Posición: encima del nodo con 10 px (o debajo si no cabe), acotada al
   * escenario; la flecha sigue al pie. Se mide el alto natural del contenido. */
  useLayoutEffect(() => {
    const el = panelRef.current;
    const inner = innerRef.current;
    if (!el || !inner) return;
    const w = el.offsetWidth;
    const natural = inner.scrollHeight + 2; /* + borde del panel */
    const maxAll = Math.max(140, stageH - POP_MARGIN * 2);
    const availTop = anchor.top - POP_GAP - POP_MARGIN;
    const availBottom = stageH - anchor.bottom - POP_GAP - POP_MARGIN;
    let placement: "top" | "bottom" = "top";
    let top: number;
    let maxH = maxAll;
    if (natural <= availTop) {
      top = anchor.top - POP_GAP - natural;
    } else if (natural <= availBottom) {
      placement = "bottom";
      top = anchor.bottom + POP_GAP;
    } else {
      /* No cabe entero ni arriba ni abajo: lado con más aire + scroll interno. */
      const below = availBottom >= availTop;
      placement = below ? "bottom" : "top";
      const room = Math.max(140, below ? availBottom : availTop);
      maxH = Math.max(140, Math.min(natural, room, maxAll));
      top = below ? anchor.bottom + POP_GAP : anchor.top - POP_GAP - maxH;
      if (top + maxH > stageH - POP_MARGIN) top = Math.max(POP_MARGIN, stageH - POP_MARGIN - maxH);
      if (top < POP_MARGIN) {
        top = POP_MARGIN;
        maxH = Math.min(maxAll, Math.max(140, stageH - POP_MARGIN * 2));
      }
    }
    const left = clampNum(anchor.cx - w / 2, POP_MARGIN, Math.max(POP_MARGIN, stageW - w - POP_MARGIN));
    const arrowX = clampNum(anchor.cx - left, 22, Math.max(22, w - 22));
    setPos((prev) =>
      prev &&
      Math.abs(prev.left - left) < 0.5 &&
      Math.abs(prev.top - top) < 0.5 &&
      prev.placement === placement &&
      Math.abs(prev.arrowX - arrowX) < 0.5 &&
      prev.maxH === maxH
        ? prev
        : { left, top, placement, arrowX, maxH },
    );
  }, [
    nodeId,
    anchor.cx,
    anchor.top,
    anchor.bottom,
    stageW,
    stageH,
    task.status,
    task.priority,
    task.due,
    overdue,
    dueToday,
  ]);

  /* ---------------------------------------------------------- acciones */

  const complete = (): void => {
    /* Chispas DOM en Stage + cierre; reglas/sonido/ramas ya los hace el store. */
    window.dispatchEvent(new CustomEvent("enr-task-done", { detail: { nodeId } }));
    onClose();
  };

  const pickStatus = (st: EnramadaTaskStatus): void => {
    if (st === "done") {
      if (task.status !== "done" || task.progress < 100) setNodeTask(nodeId, { status: "done" }, "pop-status");
      complete();
      return;
    }
    if (task.status === st) return;
    setNodeTask(nodeId, { status: st }, "pop-status");
  };

  const applyProgress = (raw: number): void => {
    if (!Number.isFinite(raw)) return;
    const v = clampNum(Math.round(raw), 0, 100);
    if (v >= 100) {
      if (!done || task.progress < 100) setNodeTask(nodeId, { progress: 100 }, "pop-progress");
      complete();
      return;
    }
    if (v === pct) return;
    setNodeTask(nodeId, { progress: v }, "pop-progress");
  };

  const applyDue = (v: string): void => {
    const clean = cleanEnramadaDue(v) ?? "";
    if ((task.due ?? "") === clean) return;
    /* `due: ""` borra la fecha (el modelo la omite). */
    setNodeTask(nodeId, { due: clean }, "pop-due");
  };

  const onDoneBtn = (): void => {
    if (done) {
      onClose();
      return;
    }
    setNodeTask(nodeId, { status: "done" }, "pop-status");
    complete();
  };

  const onRemove = (): void => {
    setNodeTask(nodeId, null);
    onClose();
  };

  const stop = (e: { stopPropagation: () => void }): void => {
    e.stopPropagation();
  };

  /* Dentro del panel, un clic en zona muerta mantiene el foco dentro (así Esc
   * sigue cerrando el popover y no se pierde el borrador del responsable). */
  const onPanelPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    e.stopPropagation();
    const t = e.target as HTMLElement | null;
    /* El arrastre de la barra de scroll interno (si la hay) no se toca. */
    const inner = innerRef.current;
    if (inner && t === inner) {
      const ne = e.nativeEvent as MouseEvent;
      if (typeof ne.offsetX === "number" && ne.offsetX >= inner.clientWidth) return;
    }
    const focusable = t && t.closest ? t.closest("input,button,select,textarea,a,[tabindex]") : null;
    if (!focusable && panelRef.current) {
      e.preventDefault();
      panelRef.current.focus({ preventScroll: true });
    }
  };

  const placement = pos?.placement ?? "top";
  const panelStyle = {
    left: pos ? pos.left : 0,
    top: pos ? pos.top : 0,
    maxHeight: pos ? pos.maxH : undefined,
    maxWidth: Math.max(220, stageW - POP_MARGIN * 2),
    visibility: pos ? "visible" : "hidden",
    "--arrow-x": `${pos ? pos.arrowX : 60}px`,
    "--range-col": statusColor,
  } as CSSProperties;

  return (
    <div
      ref={panelRef}
      className={`task-pop task-pop-${placement}${pos ? " is-ready" : ""}`}
      role="dialog"
      aria-label={S.tasks.popLabel.replace("{title}", node.title || S.tasks.title)}
      aria-modal="false"
      tabIndex={-1}
      data-testid="task-popover"
      data-node-id={nodeId}
      data-placement={placement}
      data-status={task.status}
      style={panelStyle}
      onPointerDown={onPanelPointerDown}
      onMouseDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
      onKeyDown={(e) => {
        /* Los atajos globales con Ctrl/Cmd (Ctrl+Z, Ctrl+S, Ctrl+K…) siguen vivos. */
        if (e.ctrlKey || e.metaKey) return;
        /* Ninguna tecla suelta del formulario llega a los atajos globales del
           lienzo (Supr borraría el nodo, Enter añadiría hermano, Tab añadiría hijo…). */
        e.stopPropagation();
      }}
    >
      <div ref={innerRef} className="task-pop-in">
        {/* Cabecera: kicker + título truncado + cerrar */}
        <div className="task-pop-head">
          <div className="task-pop-heading">
            <span className="task-pop-kicker">
              <i className="task-pop-kdot" aria-hidden="true" />
              {S.tasks.popKicker}
            </span>
            <strong className="task-pop-title" title={node.title}>
              {node.title || S.tasks.title}
            </strong>
          </div>
          <button
            type="button"
            className="task-pop-x"
            data-testid="task-pop-close"
            aria-label={S.tasks.popClose}
            title={S.tasks.popClose}
            onClick={onClose}
          >
            <Icon name="close" size={14} />
          </button>
        </div>

        {/* Estado */}
        <div className="task-pop-row">
          <span className="task-pop-label" id={`tp-lbl-status-${nodeId}`}>
            {S.tasks.popStatus}
          </span>
          <div className="task-pop-ctl">
            <div className="task-pop-chips is-grid" role="group" aria-labelledby={`tp-lbl-status-${nodeId}`}>
              {ENRAMADA_TASK_STATUSES.map((st) => {
                const on = task.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`task-pop-chip task-pop-st${on ? " is-on" : ""}`}
                    data-testid={`task-pop-status-${st}`}
                    data-status={st}
                    aria-pressed={on}
                    style={{ "--chip-col": ENRAMADA_TASK_STATUS_COLORS[st] } as CSSProperties}
                    onClick={() => pickStatus(st)}
                  >
                    <i className="task-pop-dot" aria-hidden="true" />
                    <span>{S.tasks.statuses[st]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Avance: % grande + slider + presets */}
        <div className="task-pop-row">
          <span className="task-pop-label" id={`tp-lbl-prog-${nodeId}`}>
            {S.tasks.popProgress}
          </span>
          <div className="task-pop-ctl">
            <div className="task-pop-prog-row">
              <span className="task-pop-pct" data-testid="task-pop-pct" data-status={task.status}>
                {pct}
                <small>%</small>
              </span>
              <input
                type="range"
                className="task-pop-range"
                data-testid="task-pop-progress"
                min={0}
                max={100}
                step={1}
                value={pct}
                aria-label={S.tasks.popProgress}
                aria-valuetext={`${pct}%`}
                style={{ "--fill": `${pct}%` } as CSSProperties}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) applyProgress(v);
                }}
              />
            </div>
            <div className="task-pop-presets" role="group" aria-labelledby={`tp-lbl-prog-${nodeId}`}>
              {PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`task-pop-preset${pct === n ? " is-on" : ""}`}
                  data-testid={`task-pop-preset-${n}`}
                  aria-pressed={pct === n}
                  onClick={() => applyProgress(n)}
                >
                  {n}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Prioridad */}
        <div className="task-pop-row">
          <span className="task-pop-label" id={`tp-lbl-prio-${nodeId}`}>
            {S.tasks.popPriority}
          </span>
          <div className="task-pop-ctl">
            <div className="task-pop-chips" role="group" aria-labelledby={`tp-lbl-prio-${nodeId}`}>
              {ENRAMADA_TASK_PRIORITIES.map((pr) => {
                const on = task.priority === pr;
                return (
                  <button
                    key={pr}
                    type="button"
                    className={`task-pop-chip task-pop-pr${on ? " is-on" : ""}`}
                    data-testid={`task-pop-priority-${pr}`}
                    data-priority={pr}
                    aria-pressed={on}
                    style={{ "--chip-col": PRIORITY_COLORS[pr] } as CSSProperties}
                    onClick={() => {
                      if (task.priority !== pr) setNodeTask(nodeId, { priority: pr }, "pop-priority");
                    }}
                  >
                    <i className="task-pop-dot" aria-hidden="true" />
                    <span>{S.tasks.priorities[pr]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Responsable */}
        <label className="task-pop-row">
          <span className="task-pop-label">{S.tasks.popOwner}</span>
          <span className="task-pop-ctl">
            <input
              ref={ownerRef}
              type="text"
              className="task-pop-input"
              data-testid="task-pop-owner"
              list={listId}
              value={ownerDraft}
              maxLength={ENRAMADA_MAX_OWNER}
              placeholder={S.tasks.ownerPlaceholder}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                const v = e.target.value.slice(0, ENRAMADA_MAX_OWNER);
                setOwnerDraft(v);
                setNodeTask(nodeId, { owner: v }, "pop-owner");
              }}
              onBlur={() => {
                const v = ownerDraft.replace(/\s+/g, " ").trim();
                setOwnerDraft(v);
                lastOwnerRef.current = v;
                if ((task.owner ?? "") !== v) setNodeTask(nodeId, { owner: v }, "pop-owner");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
            />
            <datalist id={listId}>
              {owners.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </span>
        </label>

        {/* Fecha límite */}
        <div className="task-pop-row">
          <label className="task-pop-label" htmlFor={`tp-due-${nodeId}`}>
            {S.tasks.popDue}
          </label>
          <div className="task-pop-ctl">
            <div className="task-pop-due-row">
              <input
                id={`tp-due-${nodeId}`}
                type="date"
                className="task-pop-input task-pop-date"
                data-testid="task-pop-due"
                value={task.due ?? ""}
                aria-label={S.tasks.popDue}
                data-overdue={overdue ? "true" : undefined}
                onChange={(e) => applyDue(e.target.value)}
              />
              <button
                type="button"
                className="task-pop-iconbtn"
                data-testid="task-pop-due-clear"
                disabled={!task.due}
                aria-label={S.tasks.popDueClear}
                title={S.tasks.popDueClear}
                onClick={() => applyDue("")}
              >
                <Icon name="close" size={12} />
              </button>
            </div>
            <div className="task-pop-quick" role="group" aria-label={S.tasks.popDue}>
              <button
                type="button"
                className={`task-pop-quickbtn${task.due === todayYmd ? " is-on" : ""}`}
                data-testid="task-pop-due-today"
                aria-pressed={task.due === todayYmd}
                onClick={() => applyDue(todayYmd)}
              >
                {S.tasks.popDueToday}
              </button>
              <button
                type="button"
                className={`task-pop-quickbtn${task.due === tomorrowYmd ? " is-on" : ""}`}
                data-testid="task-pop-due-tomorrow"
                aria-pressed={task.due === tomorrowYmd}
                onClick={() => applyDue(tomorrowYmd)}
              >
                {S.tasks.popDueTomorrow}
              </button>
              <button
                type="button"
                className={`task-pop-quickbtn${task.due === weekYmd ? " is-on" : ""}`}
                data-testid="task-pop-due-week"
                aria-pressed={task.due === weekYmd}
                onClick={() => applyDue(weekYmd)}
              >
                {S.tasks.popDueWeek}
              </button>
            </div>
            {overdue ? (
              <span className="task-pop-due-note is-overdue" data-testid="task-pop-overdue" role="status">
                {S.tasks.popDueOverdue}
              </span>
            ) : dueToday ? (
              <span className="task-pop-due-note is-today" data-testid="task-pop-due-today-note" role="status">
                {S.tasks.popDueTodayShort}
              </span>
            ) : null}
          </div>
        </div>

        {/* Pie: quitar (izquierda) + listo / marcar hecha (derecha) */}
        <div className="task-pop-foot">
          <button
            type="button"
            className="task-pop-btn task-pop-remove"
            data-testid="task-pop-remove"
            title={S.tasks.popRemoveTitle}
            onClick={onRemove}
          >
            <Icon name="trash" size={14} />
            <span>{S.tasks.popRemove}</span>
          </button>
          <button
            type="button"
            className="task-pop-btn task-pop-done"
            data-testid="task-pop-done"
            data-done={done ? "true" : "false"}
            title={done ? S.tasks.popClose : S.tasks.popMarkDone}
            onClick={onDoneBtn}
          >
            <Icon name={done ? "check" : "task"} size={14} />
            <span>{done ? S.tasks.popDone : S.tasks.popMarkDone}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
