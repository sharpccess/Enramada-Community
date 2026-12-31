import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";import { createPortal } from "react-dom";import { ENRAMADA_TASK_PRIORITIES, ENRAMADA_TASK_PRIORITY_LABELS, ENRAMADA_TASK_STATUSES, ENRAMADA_TASK_STATUS_COLORS, ENRAMADA_TASK_STATUS_LABELS, docToMap, rootOf, type EnramadaDoc, type EnramadaTaskPriority, type EnramadaTaskStatus } from "../../core/model";
import type { Lang } from "../../strings";import { DASHBOARD_BRANCHES_MAX, DASHBOARD_TOP_PENDING_MAX, buildDashboard, formatPct, pctOf, type DashboardOwnerRow } from "../../core/dashboard";import { enterFullscreen, exitFullscreen, fullscreenElement, isFullscreenSupported, onFullscreenChange } from "../../platform";import { Icon } from "./Icon";
import "../dashboard.css";import { type Lang5, cxT, cxPick } from "../../i18n/cx";import { cxFlat } from "../i18nText";

export interface DashboardPanelProps {
  open: boolean;
  doc: EnramadaDoc;
  lang: Lang;
  onClose: () => void;
}

/* ------------------------------------------------------------------ */
/* Textos internos ES / EN (no tocan strings.ts)                       */
/* ------------------------------------------------------------------ */

interface DashTexts {
  kicker: string;
  dialogAria: string;
  bodyAria: string;
  untitled: string;
  metaNodes: string;
  metaTasks: string;
  nodes: string;
  tasks: string;
  done: string;
  doing: string;
  todo: string;
  blocked: string;
  progress: string;
  kpiNodesSub: string;
  kpiTasksSub: string;
  kpiDoneSub: string;
  kpiDoingSub: string;
  kpiTodoSub: string;
  kpiBlockedSub: string;
  kpiProgressSub: string;
  close: string;
  fullscreen: string;
  exitFullscreen: string;
  exitFullscreenShort: string;
  byStatus: string;
  byPriority: string;
  byOwner: string;
  branches: string;
  topPending: string;
  topN: string;
  unassigned: string;
  noTitle: string;
  noTasks: string;
  noTasksHint: string;
  noOwners: string;
  noBranches: string;
  noPending: string;
  unitDone: string;
  unitDoing: string;
  unitTodo: string;
  unitBlocked: string;
  priorityTitle: string;
  statusTitle: string;
}

const TEXTS: Record<Lang5, DashTexts> = {
  fr: {
    kicker: "Tableau de bord",
    dialogAria: "Tableau de bord de {title}",
    bodyAria: "Indicateurs de la carte",
    untitled: "Carte sans titre",
    metaNodes: "{n} nœuds",
    metaTasks: "{n} tâches",
    nodes: "Nœuds",
    tasks: "Tâches",
    done: "Terminées",
    doing: "En cours",
    todo: "À faire",
    blocked: "Bloquées",
    progress: "Avancement moyen",
    kpiNodesSub: "sur la carte",
    kpiTasksSub: "avec tâche",
    kpiDoneSub: "{pct} du total",
    kpiDoingSub: "en cours",
    kpiTodoSub: "pas encore commencées",
    kpiBlockedSub: "ont besoin d'aide",
    kpiProgressSub: "moyenne de toutes les tâches",
    close: "Fermer",
    fullscreen: "Plein écran",
    exitFullscreen: "Quitter le plein écran",
    exitFullscreenShort: "Quitter",
    byStatus: "Tâches par état",
    byPriority: "Tâches par priorité",
    byOwner: "Avancement par responsable",
    branches: "Branches avec le plus de tâches",
    topPending: "Prochaines tâches à faire",
    topN: "Top {n}",
    unassigned: "Sans responsable",
    noTitle: "Sans titre",
    noTasks: "Cette carte n'a pas encore de tâches.",
    noTasksHint: "Ajoutez des tâches aux nœuds depuis l'Inspecteur pour voir les indicateurs ici.",
    noOwners: "Aucun responsable avec des tâches pour l'instant.",
    noBranches: "Aucune branche avec des tâches pour l'instant.",
    noPending: "Tout est fait : aucune tâche en attente.",
    unitDone: "{n} terminées",
    unitDoing: "{n} en cours",
    unitTodo: "{n} à faire",
    unitBlocked: "{n} bloquées",
    priorityTitle: "Priorité {p}",
    statusTitle: "État : {s}",
  },
  de: {
    kicker: "Daten-Dashboard",
    dialogAria: "Daten-Dashboard für {title}",
    bodyAria: "Kartenkennzahlen",
    untitled: "Unbenannte Karte",
    metaNodes: "{n} Knoten",
    metaTasks: "{n} Aufgaben",
    nodes: "Knoten",
    tasks: "Aufgaben",
    done: "Erledigt",
    doing: "In Arbeit",
    todo: "Offen",
    blocked: "Blockiert",
    progress: "Durchschnittlicher Fortschritt",
    kpiNodesSub: "auf der Karte",
    kpiTasksSub: "mit Aufgabe",
    kpiDoneSub: "{pct} der Gesamtzahl",
    kpiDoingSub: "in Bearbeitung",
    kpiTodoSub: "noch nicht begonnen",
    kpiBlockedSub: "brauchen Hilfe",
    kpiProgressSub: "Mittel aller Aufgaben",
    close: "Schließen",
    fullscreen: "Vollbild",
    exitFullscreen: "Vollbild beenden",
    exitFullscreenShort: "Beenden",
    byStatus: "Aufgaben nach Status",
    byPriority: "Aufgaben nach Priorität",
    byOwner: "Fortschritt nach Verantwortlichem",
    branches: "Zweige mit den meisten Aufgaben",
    topPending: "Nächste offene Aufgaben",
    topN: "Top {n}",
    unassigned: "Ohne Verantwortlichen",
    noTitle: "Ohne Titel",
    noTasks: "Diese Karte hat noch keine Aufgaben.",
    noTasksHint: "Füge Knoten im Inspektor Aufgaben hinzu, um hier Kennzahlen zu sehen.",
    noOwners: "Noch keine Verantwortlichen mit Aufgaben.",
    noBranches: "Noch keine Zweige mit Aufgaben.",
    noPending: "Alles erledigt: keine offenen Aufgaben.",
    unitDone: "{n} erledigt",
    unitDoing: "{n} in Arbeit",
    unitTodo: "{n} offen",
    unitBlocked: "{n} blockiert",
    priorityTitle: "Priorität {p}",
    statusTitle: "Status: {s}",
  },
  es: {
    kicker: "Dashboard de datos",
    dialogAria: "Dashboard de datos de {title}",
    bodyAria: "Métricas del mapa",
    untitled: "Mapa sin título",
    metaNodes: "{n} nodos",
    metaTasks: "{n} tareas",
    nodes: "Nodos",
    tasks: "Tareas",
    done: "Hechas",
    doing: "En curso",
    todo: "Pendientes",
    blocked: "Bloqueadas",
    progress: "Avance medio",
    kpiNodesSub: "en el mapa",
    kpiTasksSub: "con tarea ligera",
    kpiDoneSub: "{pct} del total",
    kpiDoingSub: "en progreso",
    kpiTodoSub: "por empezar",
    kpiBlockedSub: "necesitan ayuda",
    kpiProgressSub: "media de todas las tareas",
    close: "Cerrar",
    fullscreen: "Pantalla completa",
    exitFullscreen: "Salir de pantalla completa",
    exitFullscreenShort: "Salir",
    byStatus: "Tareas por estado",
    byPriority: "Tareas por prioridad",
    byOwner: "Avance por responsable",
    branches: "Ramas con más tareas",
    topPending: "Próximas tareas pendientes",
    topN: "Top {n}",
    unassigned: "Sin responsable",
    noTitle: "Sin título",
    noTasks: "Este mapa aún no tiene tareas.",
    noTasksHint: "Añade tareas a los nodos desde el Inspector para ver métricas aquí.",
    noOwners: "Ningún responsable con tareas todavía.",
    noBranches: "Ninguna rama con tareas todavía.",
    noPending: "Todo hecho: no hay tareas pendientes.",
    unitDone: "{n} hechas",
    unitDoing: "{n} en curso",
    unitTodo: "{n} pendientes",
    unitBlocked: "{n} bloqueadas",
    priorityTitle: "Prioridad {p}",
    statusTitle: "Estado: {s}",
  },
  pt: {
    kicker: "Dashboard de dados",
    dialogAria: "Dashboard de dados de {title}",
    bodyAria: "Métricas do mapa",
    untitled: "Mapa sem título",
    metaNodes: "{n} nós",
    metaTasks: "{n} tarefas",
    nodes: "Nós",
    tasks: "Tarefas",
    done: "Feitas",
    doing: "Em andamento",
    todo: "Pendentes",
    blocked: "Bloqueadas",
    progress: "Avanço médio",
    kpiNodesSub: "no mapa",
    kpiTasksSub: "com tarefa",
    kpiDoneSub: "{pct} do total",
    kpiDoingSub: "em progresso",
    kpiTodoSub: "por começar",
    kpiBlockedSub: "precisam de ajuda",
    kpiProgressSub: "média de todas as tarefas",
    close: "Fechar",
    fullscreen: "Tela cheia",
    exitFullscreen: "Sair da tela cheia",
    exitFullscreenShort: "Sair",
    byStatus: "Tarefas por status",
    byPriority: "Tarefas por prioridade",
    byOwner: "Avanço por responsável",
    branches: "Ramos com mais tarefas",
    topPending: "Próximas tarefas pendentes",
    topN: "Top {n}",
    unassigned: "Sem responsável",
    noTitle: "Sem título",
    noTasks: "Este mapa ainda não tem tarefas.",
    noTasksHint: "Adicione tarefas aos nós pelo Inspector para ver métricas aqui.",
    noOwners: "Nenhum responsável com tarefas ainda.",
    noBranches: "Nenhum ramo com tarefas ainda.",
    noPending: "Tudo feito: não há tarefas pendentes.",
    unitDone: "{n} feitas",
    unitDoing: "{n} em andamento",
    unitTodo: "{n} pendentes",
    unitBlocked: "{n} bloqueadas",
    priorityTitle: "Prioridade {p}",
    statusTitle: "Status: {s}",
  },
  en: {
    kicker: "Data dashboard",
    dialogAria: "Data dashboard for {title}",
    bodyAria: "Map metrics",
    untitled: "Untitled map",
    metaNodes: "{n} nodes",
    metaTasks: "{n} tasks",
    nodes: "Nodes",
    tasks: "Tasks",
    done: "Done",
    doing: "In progress",
    todo: "To do",
    blocked: "Blocked",
    progress: "Average progress",
    kpiNodesSub: "in the map",
    kpiTasksSub: "with a task",
    kpiDoneSub: "{pct} of total",
    kpiDoingSub: "in progress",
    kpiTodoSub: "not started",
    kpiBlockedSub: "need attention",
    kpiProgressSub: "mean of all tasks",
    close: "Close",
    fullscreen: "Fullscreen",
    exitFullscreen: "Exit fullscreen",
    exitFullscreenShort: "Exit",
    byStatus: "Tasks by status",
    byPriority: "Tasks by priority",
    byOwner: "Progress by owner",
    branches: "Branches with most tasks",
    topPending: "Upcoming pending tasks",
    topN: "Top {n}",
    unassigned: "Unassigned",
    noTitle: "Untitled",
    noTasks: "This map has no tasks yet.",
    noTasksHint: "Add tasks to nodes from the Inspector to see metrics here.",
    noOwners: "No owners with tasks yet.",
    noBranches: "No branches with tasks yet.",
    noPending: "All done: no pending tasks.",
    unitDone: "{n} done",
    unitDoing: "{n} doing",
    unitTodo: "{n} to do",
    unitBlocked: "{n} blocked",
    priorityTitle: "Priority {p}",
    statusTitle: "Status: {s}",
  },
};

const STATUS_LABELS_PT: Record<EnramadaTaskStatus, string> = {
  todo: "Pendente",
  doing: "Em andamento",
  done: "Feito",
  blocked: "Bloqueado",
};

const STATUS_LABELS_FR: Record<EnramadaTaskStatus, string> = {
  todo: "À faire",
  doing: "En cours",
  done: "Terminé",
  blocked: "Bloqué",
};

const STATUS_LABELS_DE: Record<EnramadaTaskStatus, string> = {
  todo: "Offen",
  doing: "In Arbeit",
  done: "Erledigt",
  blocked: "Blockiert",
};

const PRIORITY_LABELS_PT: Record<EnramadaTaskPriority, string> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

const PRIORITY_LABELS_FR: Record<EnramadaTaskPriority, string> = {
  high: "Haute",
  medium: "Moyenne",
  low: "Basse",
};

const PRIORITY_LABELS_DE: Record<EnramadaTaskPriority, string> = {
  high: "Hoch",
  medium: "Mittel",
  low: "Niedrig",
};

function statusLabelOf(lang: Lang, st: EnramadaTaskStatus): string {
  return cxT(lang, cxFlat(ENRAMADA_TASK_STATUS_LABELS[st], lang), cxFlat(ENRAMADA_TASK_STATUS_LABELS[st], lang), STATUS_LABELS_PT[st], STATUS_LABELS_FR[st], STATUS_LABELS_DE[st]);
}

function priorityLabelOf(lang: Lang, pr: EnramadaTaskPriority): string {
  return cxT(lang, cxFlat(ENRAMADA_TASK_PRIORITY_LABELS[pr], lang), cxFlat(ENRAMADA_TASK_PRIORITY_LABELS[pr], lang), PRIORITY_LABELS_PT[pr], PRIORITY_LABELS_FR[pr], PRIORITY_LABELS_DE[pr]);
}

const PRIORITY_COLORS: Record<EnramadaTaskPriority, string> = {
  high: "var(--danger, #f87171)",
  medium: "var(--warn, #f5b544)",
  low: "var(--info, #58b8ff)",
};

function fill(template: string, vars: Record<string, string | number>): string {
  let out = template;
  for (const key of Object.keys(vars)) out = out.split(`{${key}}`).join(String(vars[key]));
  return out;
}

function ownerLabel(name: string, L: DashTexts): string {
  return name.trim() !== "" ? name : L.unassigned;
}

function ownerInitial(name: string): string {
  const t = name.trim();
  return t !== "" ? t.charAt(0).toUpperCase() : "?";
}

function ownerBreakdown(o: DashboardOwnerRow, L: DashTexts): string {
  const parts: string[] = [];
  if (o.done > 0) parts.push(fill(L.unitDone, { n: o.done }));
  if (o.doing > 0) parts.push(fill(L.unitDoing, { n: o.doing }));
  if (o.todo > 0) parts.push(fill(L.unitTodo, { n: o.todo }));
  if (o.blocked > 0) parts.push(fill(L.unitBlocked, { n: o.blocked }));
  return parts.join(" · ");
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

/** Dashboard del mapa: sólo se monta con `open`; con `!open` devuelve null. */
export function DashboardPanel({ open, doc, lang, onClose }: DashboardPanelProps): JSX.Element | null {
  if (!open) return null;
  return <DashboardOverlay doc={doc} lang={lang} onClose={onClose} />;
}

function DashboardOverlay({
  doc,
  lang,
  onClose,
}: {
  doc: EnramadaDoc;
  lang: Lang;
  onClose: () => void;
}): JSX.Element {
  const L = cxPick<DashTexts>(TEXTS, lang);
  const data = useMemo(() => buildDashboard(doc), [doc]);
  const title = useMemo(() => {
    let mapTitle = "";
    try {
      mapTitle = (doc?.meta?.title ?? "").trim();
      if (!mapTitle) mapTitle = (rootOf(docToMap(doc))?.title ?? "").trim();
    } catch {
      mapTitle = "";
    }
    return mapTitle || L.untitled;
  }, [doc, L]);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const veilDown = useRef(false);
  const [fsOn, setFsOn] = useState(false);
  const fsSupported = useMemo(() => {
    try {
      return isFullscreenSupported();
    } catch {
      return false;
    }
  }, []);

  /* --- pantalla completa nativa (además del overlay fijo) --- */
  const syncFs = useCallback((): void => {
    const el = overlayRef.current;
    try {
      setFsOn(!!el && fullscreenElement() === el);
    } catch {
      setFsOn(false);
    }
  }, []);

  useEffect(() => {
    syncFs();
    return onFullscreenChange(syncFs);
  }, [syncFs]);

  /* Si el panel se cierra estando en pantalla completa nativa, sale limpio. */
  useEffect(() => {
    const el = overlayRef.current;
    return () => {
      try {
        if (el && fullscreenElement() === el) void exitFullscreen();
      } catch {
        // sin Fullscreen API: nada que restaurar
      }
    };
  }, []);

  const toggleFs = useCallback((): void => {
    const el = overlayRef.current;
    void (async () => {
      try {
        if (el && fullscreenElement() === el) await exitFullscreen();
        else await enterFullscreen(el);
      } catch {
        // rechazado o sin soporte: el overlay fijo ya ocupa toda la pantalla
      }
      syncFs();
    })();
  }, [syncFs]);

  /* --- Esc cierra (captura, sin que App u otros diálogos lo vean) --- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  /* --- foco: al cuerpo desplazable al abrir; se devuelve al cerrar --- */
  useEffect(() => {
    const prev = typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;
    try {
      bodyRef.current?.focus({ preventScroll: true });
    } catch {
      bodyRef.current?.focus();
    }
    return () => {
      try {
        if (prev && typeof prev.focus === "function") prev.focus({ preventScroll: true });
      } catch {
        // el elemento previo pudo desaparecer
      }
    };
  }, []);

  /* --- clic en el velo (fuera del panel) cierra --- */
  const onOverlayPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    veilDown.current = e.target === e.currentTarget;
  };
  const onOverlayClick = (e: ReactMouseEvent<HTMLDivElement>): void => {
    const started = veilDown.current;
    veilDown.current = false;
    if (started && e.target === e.currentTarget) onClose();
  };

  const pendingTotal = data.totalTasks - data.done;
  const donePct = pctOf(data.done, data.totalTasks);

  return createPortal(
    <div
      ref={overlayRef}
      className="dash-overlay"
      data-testid="dashboard"
      data-lang={lang}
      data-fs={fsSupported ? "api" : "overlay"}
      onPointerDown={onOverlayPointerDown}
      onClick={onOverlayClick}
    >
      <section className="dash-panel" role="dialog" aria-modal="true" aria-label={fill(L.dialogAria, { title })}>
        <header className="dash-head">
          <div className="dash-head-titles">
            <span className="dash-kicker">{L.kicker}</span>
            <h2 className="dash-title" data-testid="dashboard-title" title={title}>
              {title}
            </h2>
            <p className="dash-meta" data-testid="dashboard-meta">
              <span>{fill(L.metaNodes, { n: data.totalNodes })}</span>
              <span className="dash-meta-dot" aria-hidden="true">
                ·
              </span>
              <span>{fill(L.metaTasks, { n: data.totalTasks })}</span>
            </p>
          </div>
          <div className="dash-head-actions">
            <button
              type="button"
              className={`dash-btn dash-btn-fs${fsOn ? " is-on" : ""}`}
              data-testid="dashboard-fullscreen"
              aria-pressed={fsOn}
              title={fsOn ? L.exitFullscreen : L.fullscreen}
              onClick={toggleFs}
            >
              <Icon name="fit" size={16} />
              <span>{fsOn ? L.exitFullscreenShort : L.fullscreen}</span>
            </button>
            <button
              type="button"
              className="dash-btn dash-btn-close"
              data-testid="dashboard-close"
              title={L.close}
              onClick={onClose}
            >
              <Icon name="close" size={16} />
              <span>{L.close}</span>
            </button>
          </div>
        </header>

        <div
          ref={bodyRef}
          className="dash-body"
          role="region"
          aria-label={L.bodyAria}
          tabIndex={0}
          data-testid="dashboard-body"
        >
          {/* KPIs grandes */}
          <div className="dash-kpis">
            <div className="dash-kpi is-nodes">
              <span className="dash-kpi-strip" style={{ background: "var(--accent, #2dd4bf)" }} aria-hidden="true" />
              <span className="dash-kpi-label">{L.nodes}</span>
              <strong className="dash-kpi-value" data-testid="dashboard-kpi-nodes">
                {data.totalNodes}
              </strong>
              <span className="dash-kpi-sub">{L.kpiNodesSub}</span>
            </div>
            <div className="dash-kpi is-tasks">
              <span className="dash-kpi-strip" style={{ background: "var(--accent-2, #f5b544)" }} aria-hidden="true" />
              <span className="dash-kpi-label">{L.tasks}</span>
              <strong className="dash-kpi-value" data-testid="dashboard-kpi-tasks">
                {data.totalTasks}
              </strong>
              <span className="dash-kpi-sub">{L.kpiTasksSub}</span>
            </div>
            <div className="dash-kpi is-done">
              <span
                className="dash-kpi-strip"
                style={{ background: ENRAMADA_TASK_STATUS_COLORS.done }}
                aria-hidden="true"
              />
              <span className="dash-kpi-label">{L.done}</span>
              <strong className="dash-kpi-value" data-testid="dashboard-kpi-done">
                {data.done}
              </strong>
              <span className="dash-kpi-sub">{fill(L.kpiDoneSub, { pct: formatPct(donePct) })}</span>
            </div>
            <div className="dash-kpi is-doing">
              <span
                className="dash-kpi-strip"
                style={{ background: ENRAMADA_TASK_STATUS_COLORS.doing }}
                aria-hidden="true"
              />
              <span className="dash-kpi-label">{L.doing}</span>
              <strong className="dash-kpi-value" data-testid="dashboard-kpi-doing">
                {data.doing}
              </strong>
              <span className="dash-kpi-sub">{L.kpiDoingSub}</span>
            </div>
            <div className="dash-kpi is-todo">
              <span
                className="dash-kpi-strip"
                style={{ background: ENRAMADA_TASK_STATUS_COLORS.todo }}
                aria-hidden="true"
              />
              <span className="dash-kpi-label">{L.todo}</span>
              <strong className="dash-kpi-value" data-testid="dashboard-kpi-todo">
                {data.todo}
              </strong>
              <span className="dash-kpi-sub">{L.kpiTodoSub}</span>
            </div>
            <div className="dash-kpi is-blocked">
              <span
                className="dash-kpi-strip"
                style={{ background: ENRAMADA_TASK_STATUS_COLORS.blocked }}
                aria-hidden="true"
              />
              <span className="dash-kpi-label">{L.blocked}</span>
              <strong className="dash-kpi-value" data-testid="dashboard-kpi-blocked">
                {data.blocked}
              </strong>
              <span className="dash-kpi-sub">{L.kpiBlockedSub}</span>
            </div>
            <div className="dash-kpi is-progress">
              <span className="dash-kpi-strip" style={{ background: "var(--accent, #2dd4bf)" }} aria-hidden="true" />
              <div
                className="dash-ring"
                style={{ "--dash-pct": data.progress } as CSSProperties}
                aria-hidden="true"
              >
                <span className="dash-ring-hole" />
              </div>
              <div className="dash-kpi-col">
                <span className="dash-kpi-label">{L.progress}</span>
                <strong className="dash-kpi-value" data-testid="dashboard-kpi-progress">
                  {formatPct(data.progress)}
                </strong>
                <span className="dash-kpi-sub">{L.kpiProgressSub}</span>
              </div>
            </div>
          </div>

          {/* Tarjetas de datos */}
          <div className="dash-sections">
            <section className="dash-card" data-testid="dashboard-by-status" aria-labelledby="dash-h-status">
              <div className="dash-card-head">
                <h3 className="dash-card-title" id="dash-h-status">
                  <Icon name="task" size={15} />
                  <span>{L.byStatus}</span>
                </h3>
                <span className="dash-card-count">{data.totalTasks}</span>
              </div>
              {data.totalTasks === 0 ? (
                <p className="dash-empty">
                  <strong>{L.noTasks}</strong>
                  <span className="dash-empty-hint">{L.noTasksHint}</span>
                </p>
              ) : (
                <ul className="dash-rows">
                  {ENRAMADA_TASK_STATUSES.map((st) => {
                    const count = data.byStatus[st];
                    const pct = pctOf(count, data.totalTasks);
                    const color = ENRAMADA_TASK_STATUS_COLORS[st];
                    return (
                      <li className="dash-row" key={st} data-testid={`dashboard-status-${st}`}>
                        <div className="dash-row-head">
                          <span className="dash-row-label">
                            <i className="dash-dot" style={{ background: color }} aria-hidden="true" />
                            <span>{statusLabelOf(lang, st)}</span>
                          </span>
                          <span className="dash-row-val">
                            <strong>{count}</strong>
                            <span className="dash-row-pct">{formatPct(pct)}</span>
                          </span>
                        </div>
                        <span className="dash-bar" aria-hidden="true">
                          <span className="dash-bar-fill" style={{ width: `${pct}%`, background: color }} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="dash-card" data-testid="dashboard-by-priority" aria-labelledby="dash-h-priority">
              <div className="dash-card-head">
                <h3 className="dash-card-title" id="dash-h-priority">
                  <Icon name="filter" size={15} />
                  <span>{L.byPriority}</span>
                </h3>
                <span className="dash-card-count">{data.byPriority.total}</span>
              </div>
              {data.totalTasks === 0 ? (
                <p className="dash-empty">{L.noTasks}</p>
              ) : (
                <ul className="dash-rows">
                  {ENRAMADA_TASK_PRIORITIES.map((pr) => {
                    const count = data.byPriority[pr];
                    const pct = pctOf(count, data.totalTasks);
                    const color = PRIORITY_COLORS[pr];
                    return (
                      <li className="dash-row" key={pr} data-testid={`dashboard-priority-${pr}`}>
                        <div className="dash-row-head">
                          <span className="dash-row-label">
                            <i className="dash-dot" style={{ background: color }} aria-hidden="true" />
                            <span>{priorityLabelOf(lang, pr)}</span>
                          </span>
                          <span className="dash-row-val">
                            <strong>{count}</strong>
                            <span className="dash-row-pct">{formatPct(pct)}</span>
                          </span>
                        </div>
                        <span className="dash-bar" aria-hidden="true">
                          <span className="dash-bar-fill" style={{ width: `${pct}%`, background: color }} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="dash-card" data-testid="dashboard-by-owner" aria-labelledby="dash-h-owner">
              <div className="dash-card-head">
                <h3 className="dash-card-title" id="dash-h-owner">
                  <Icon name="outline" size={15} />
                  <span>{L.byOwner}</span>
                </h3>
                <span className="dash-card-count">{data.byOwner.length}</span>
              </div>
              {data.byOwner.length === 0 ? (
                <p className="dash-empty">{L.noOwners}</p>
              ) : (
                <ul className="dash-rows">
                  {data.byOwner.map((o) => {
                    const note = ownerBreakdown(o, L);
                    const shown = ownerLabel(o.name, L);
                    return (
                      <li className="dash-row" key={o.name === "" ? "__unassigned" : o.name} data-owner={o.name}>
                        <div className="dash-row-head">
                          <span className="dash-row-label">
                            <span className="dash-avatar" aria-hidden="true">
                              {ownerInitial(o.name)}
                            </span>
                            <span className="dash-ellipsis" title={shown}>
                              {shown}
                            </span>
                          </span>
                          <span className="dash-row-val">
                            <span className="dash-row-sub">
                              {o.done}/{o.total}
                            </span>
                            <strong>{formatPct(o.progress)}</strong>
                          </span>
                        </div>
                        <span className="dash-bar" aria-hidden="true">
                          <span className="dash-bar-fill dash-bar-accent" style={{ width: `${o.progress}%` }} />
                        </span>
                        {note ? <span className="dash-row-note">{note}</span> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="dash-card" data-testid="dashboard-branches" aria-labelledby="dash-h-branches">
              <div className="dash-card-head">
                <h3 className="dash-card-title" id="dash-h-branches">
                  <Icon name="layout" size={15} />
                  <span>{L.branches}</span>
                </h3>
                <span className="dash-card-count">{fill(L.topN, { n: DASHBOARD_BRANCHES_MAX })}</span>
              </div>
              {data.branches.length === 0 ? (
                <p className="dash-empty">{L.noBranches}</p>
              ) : (
                <ul className="dash-rows">
                  {data.branches.map((b) => {
                    const shown = b.title || L.noTitle;
                    return (
                      <li className="dash-row" key={b.id} data-testid={`dashboard-branch-${b.id}`}>
                        <div className="dash-row-head">
                          <span className="dash-row-label">
                            <span className="dash-ellipsis" title={shown}>
                              {shown}
                            </span>
                          </span>
                          <span className="dash-row-val">
                            <span className="dash-row-sub">
                              {b.done}/{b.total}
                            </span>
                            <strong>{formatPct(b.progress)}</strong>
                          </span>
                        </div>
                        <span className="dash-bar" aria-hidden="true">
                          <span className="dash-bar-fill dash-bar-branch" style={{ width: `${b.progress}%` }} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section
              className="dash-card is-wide"
              data-testid="dashboard-top-pending"
              aria-labelledby="dash-h-pending"
            >
              <div className="dash-card-head">
                <h3 className="dash-card-title" id="dash-h-pending">
                  <Icon name="check" size={15} />
                  <span>{L.topPending}</span>
                </h3>
                <span className="dash-card-count">
                  {pendingTotal > DASHBOARD_TOP_PENDING_MAX
                    ? `${data.topPending.length} / ${pendingTotal}`
                    : String(pendingTotal)}
                </span>
              </div>
              {data.topPending.length === 0 ? (
                <p className="dash-empty">{data.totalTasks === 0 ? L.noTasks : L.noPending}</p>
              ) : (
                <ol className="dash-pending">
                  {data.topPending.map((p) => {
                    const color = ENRAMADA_TASK_STATUS_COLORS[p.status];
                    const statusLabel = statusLabelOf(lang, p.status);
                    const priorityLabel = priorityLabelOf(lang, p.priority);
                    const shown = p.title || L.noTitle;
                    return (
                      <li
                        className="dash-pending-item"
                        key={p.id}
                        data-testid={`dashboard-pending-${p.id}`}
                        data-status={p.status}
                      >
                        <span className="dash-pending-status" style={{ background: color }} aria-hidden="true" />
                        <div className="dash-pending-main">
                          <span className="dash-pending-title" title={shown}>
                            {shown}
                          </span>
                          <span className="dash-pending-meta">
                            <span className="dash-pending-owner">{ownerLabel(p.owner, L)}</span>
                            <span
                              className="dash-chip"
                              style={{ color, borderColor: color }}
                              title={fill(L.statusTitle, { s: statusLabel })}
                            >
                              {statusLabel}
                            </span>
                            <span
                              className="dash-chip"
                              style={{ color: PRIORITY_COLORS[p.priority], borderColor: PRIORITY_COLORS[p.priority] }}
                              title={fill(L.priorityTitle, { p: priorityLabel })}
                            >
                              {priorityLabel}
                            </span>
                          </span>
                        </div>
                        <div className="dash-pending-progress">
                          <span className="dash-bar" aria-hidden="true">
                            <span className="dash-bar-fill" style={{ width: `${p.progress}%`, background: color }} />
                          </span>
                          <span className="dash-pending-pct">{formatPct(p.progress)}</span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
