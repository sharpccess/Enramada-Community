/**
 * Dashboard de datos del mapa — núcleo puro (sin DOM).
 *
 * Deriva una foto de solo lectura de las tareas ligeras (`node.task`) usando
 * los helpers del modelo (`docToMap`, `taskRollupOf`, `subtreeIds`, …): KPIs
 * globales, reparto por estado/prioridad, avance por responsable, ramas con
 * más tareas y próximas tareas pendientes. Nunca muta el documento y es
 * tolerante: un mapa sin tareas (o incluso un doc nulo) devuelve ceros y
 * listas vacías, sin NaN.
 */
import {
  childrenOf,
  docToMap,
  isEnramadaTaskPriority,
  isEnramadaTaskStatus,
  rootOf,
  subtreeIds,
  taskRollupOf,
  type EnramadaDoc,
  type EnramadaMap,
  type EnramadaNode,
  type EnramadaTask,
  type EnramadaTaskPriority,
  type EnramadaTaskStatus,
} from "./model";

/** Nº máximo de ramas en `branches` (las que más tareas acumulan). */
export const DASHBOARD_BRANCHES_MAX = 5;
/** Nº máximo de tareas en `topPending`. */
export const DASHBOARD_TOP_PENDING_MAX = 8;

export interface DashboardOwnerRow {
  /** Responsable tal cual (recortado); `""` = tareas sin responsable. */
  name: string;
  total: number;
  done: number;
  doing: number;
  todo: number;
  blocked: number;
  /** % medio 0..100 (las hechas cuentan 100). */
  progress: number;
}

export interface DashboardPriorityCounts {
  high: number;
  medium: number;
  low: number;
  total: number;
}

export interface DashboardStatusCounts {
  todo: number;
  doing: number;
  done: number;
  blocked: number;
  total: number;
}

export interface DashboardBranchRow {
  id: string;
  title: string;
  total: number;
  done: number;
  /** % medio 0..100 de las tareas de la rama (incluida la propia rama). */
  progress: number;
}

export interface DashboardPendingItem {
  id: string;
  title: string;
  owner: string;
  priority: EnramadaTaskPriority;
  /** 0..100 (las tareas hechas no entran en la lista). */
  progress: number;
  status: EnramadaTaskStatus;
}

export interface DashboardData {
  totalNodes: number;
  totalTasks: number;
  done: number;
  doing: number;
  todo: number;
  blocked: number;
  /** % medio 0..100 de todas las tareas (las hechas cuentan 100). */
  progress: number;
  byOwner: DashboardOwnerRow[];
  byPriority: DashboardPriorityCounts;
  byStatus: DashboardStatusCounts;
  branches: DashboardBranchRow[];
  topPending: DashboardPendingItem[];
}

/* ------------------------------------------------------------------ */
/* Helpers de formato pct                                              */
/* ------------------------------------------------------------------ */

/** Redondea y acota un porcentaje a 0..100; cualquier valor no finito → 0. */
export function clampPct(value: unknown): number {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.max(0, Math.min(100, n)));
}

/** Porcentaje `part / total` (0..100, redondeado); si `total` ≤ 0 → 0. */
export function pctOf(part: unknown, total: unknown): number {
  const p = typeof part === "number" && Number.isFinite(part) ? part : 0;
  const t = typeof total === "number" && Number.isFinite(total) ? total : 0;
  if (t <= 0) return 0;
  return clampPct((p / t) * 100);
}

/** Formato de porcentaje para la UI: `formatPct(51.2)` → `"51%"`. */
export function formatPct(value: unknown): string {
  return `${clampPct(value)}%`;
}

/* ------------------------------------------------------------------ */
/* Agregación interna                                                  */
/* ------------------------------------------------------------------ */

interface TaskView {
  status: EnramadaTaskStatus;
  priority: EnramadaTaskPriority;
  owner: string;
  /** 0..100; una tarea hecha cuenta 100 aunque guarde otro avance. */
  pct: number;
}

/** Sanea una tarea (tolerante a basura) y la reduce a lo que pinta el panel. */
function viewOf(task: EnramadaTask | null | undefined): TaskView | null {
  if (!task || typeof task !== "object") return null;
  const status: EnramadaTaskStatus = isEnramadaTaskStatus(task.status) ? task.status : "todo";
  const priority: EnramadaTaskPriority = isEnramadaTaskPriority(task.priority) ? task.priority : "medium";
  const owner = typeof task.owner === "string" ? task.owner.replace(/\s+/g, " ").trim() : "";
  const pct = status === "done" ? 100 : clampPct(task.progress);
  return { status, priority, owner, pct };
}

interface Aggregate {
  total: number;
  done: number;
  doing: number;
  todo: number;
  blocked: number;
  progress: number;
}

/** Recuento + % medio (las hechas cuentan 100), igual que `taskRollupOf`. */
function aggregate(views: readonly TaskView[]): Aggregate {
  let done = 0;
  let doing = 0;
  let todo = 0;
  let blocked = 0;
  let sum = 0;
  for (const v of views) {
    if (v.status === "done") {
      done++;
      sum += 100;
    } else {
      if (v.status === "doing") doing++;
      else if (v.status === "blocked") blocked++;
      else todo++;
      sum += v.pct;
    }
  }
  const total = views.length;
  return { total, done, doing, todo, blocked, progress: total > 0 ? clampPct(sum / total) : 0 };
}

function titleOf(node: EnramadaNode): string {
  return typeof node.title === "string" ? node.title.replace(/\s+/g, " ").trim() : "";
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const PRIORITY_RANK: Record<EnramadaTaskPriority, number> = { high: 0, medium: 1, low: 2 };
const STATUS_RANK: Record<EnramadaTaskStatus, number> = { doing: 0, blocked: 1, todo: 2, done: 3 };

/** Dashboard vacío (mapa sin tareas / doc inválido): todo a 0 y listas []. */
export function emptyDashboard(): DashboardData {
  return {
    totalNodes: 0,
    totalTasks: 0,
    done: 0,
    doing: 0,
    todo: 0,
    blocked: 0,
    progress: 0,
    byOwner: [],
    byPriority: { high: 0, medium: 0, low: 0, total: 0 },
    byStatus: { todo: 0, doing: 0, done: 0, blocked: 0, total: 0 },
    branches: [],
    topPending: [],
  };
}

/* ------------------------------------------------------------------ */
/* buildDashboard                                                      */
/* ------------------------------------------------------------------ */

/**
 * Foto de datos del mapa derivada de `node.task`:
 *  - totales y estados (todas las tareas del doc, también en ramas plegadas);
 *  - `byOwner`: una fila por responsable (`""` = sin responsable), ordenadas
 *    por total ↓, avance ↓ y nombre;
 *  - `byPriority` / `byStatus`: recuentos por prioridad y por estado;
 *  - `branches`: hasta 5 ramas (hijas directas de la raíz) con más tareas;
 *    cada una suma su tarea propia (si la tiene) al roll-up de sus
 *    descendientes (`taskRollupOf`), con avance medio exacto;
 *  - `topPending`: hasta 8 tareas no hechas, ordenadas por prioridad
 *    (alta→baja), estado (en curso→bloqueada→pendiente), avance ↑ y título.
 */
export function buildDashboard(doc: EnramadaDoc | null | undefined): DashboardData {
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.nodes)) return emptyDashboard();
  let map: EnramadaMap | null = null;
  try {
    map = docToMap(doc);
  } catch {
    map = null;
  }
  if (!map) return emptyDashboard();
  const nodes: EnramadaNode[] = Array.isArray(map.nodes) ? map.nodes : [];
  const totalNodes = nodes.length;

  const entries: Array<{ node: EnramadaNode; view: TaskView }> = [];
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    const view = viewOf(node.task);
    if (view) entries.push({ node, view });
  }
  const views = entries.map((e) => e.view);
  const total = aggregate(views);

  const byPriority: DashboardPriorityCounts = { high: 0, medium: 0, low: 0, total: total.total };
  for (const v of views) byPriority[v.priority]++;

  const byStatus: DashboardStatusCounts = {
    todo: total.todo,
    doing: total.doing,
    done: total.done,
    blocked: total.blocked,
    total: total.total,
  };

  /* --- por responsable --- */
  const ownerGroups = new Map<string, TaskView[]>();
  for (const v of views) {
    const list = ownerGroups.get(v.owner);
    if (list) list.push(v);
    else ownerGroups.set(v.owner, [v]);
  }
  const byOwner: DashboardOwnerRow[] = [];
  for (const [name, list] of ownerGroups) {
    const a = aggregate(list);
    byOwner.push({
      name,
      total: a.total,
      done: a.done,
      doing: a.doing,
      todo: a.todo,
      blocked: a.blocked,
      progress: a.progress,
    });
  }
  byOwner.sort(
    (a, b) =>
      b.total - a.total ||
      b.progress - a.progress ||
      b.done - a.done ||
      (a.name === "" ? 1 : 0) - (b.name === "" ? 1 : 0) ||
      compareText(a.name, b.name),
  );

  /* --- ramas (hijas directas de la raíz) con más tareas --- */
  const branchesAll: DashboardBranchRow[] = [];
  const root = rootOf(map);
  if (root) {
    for (const branch of childrenOf(map, root.id)) {
      if (!branch || typeof branch !== "object" || branch.id === root.id) continue;
      const roll = taskRollupOf(map, branch.id);
      const own = viewOf(branch.task);
      const bTotal = (roll?.total ?? 0) + (own ? 1 : 0);
      if (bTotal <= 0) continue;
      const bDone = (roll?.done ?? 0) + (own && own.status === "done" ? 1 : 0);
      /* El roll-up redondea su media; para promediar con la tarea propia de la
       * rama sin perder precisión se acumula el avance exacto de los
       * descendientes con tarea (los mismos que cuenta `taskRollupOf`). */
      let sum = own ? own.pct : 0;
      if (roll) {
        const sub = subtreeIds(map, branch.id);
        sub.delete(branch.id);
        if (sub.size > 0) {
          for (const n of nodes) {
            if (!sub.has(n.id)) continue;
            const v = viewOf(n.task);
            if (v) sum += v.pct;
          }
        }
      }
      branchesAll.push({
        id: branch.id,
        title: titleOf(branch),
        total: bTotal,
        done: bDone,
        progress: clampPct(sum / bTotal),
      });
    }
  }
  branchesAll.sort(
    (a, b) =>
      b.total - a.total ||
      b.progress - a.progress ||
      b.done - a.done ||
      compareText(a.title, b.title) ||
      compareText(a.id, b.id),
  );
  const branches = branchesAll.slice(0, DASHBOARD_BRANCHES_MAX);

  /* --- próximas tareas pendientes (todas las no hechas) --- */
  const pending = entries.filter((e) => e.view.status !== "done");
  pending.sort(
    (a, b) =>
      PRIORITY_RANK[a.view.priority] - PRIORITY_RANK[b.view.priority] ||
      STATUS_RANK[a.view.status] - STATUS_RANK[b.view.status] ||
      a.view.pct - b.view.pct ||
      compareText(titleOf(a.node), titleOf(b.node)) ||
      compareText(String(a.node.id), String(b.node.id)),
  );
  const topPending: DashboardPendingItem[] = pending.slice(0, DASHBOARD_TOP_PENDING_MAX).map((e) => ({
    id: String(e.node.id),
    title: titleOf(e.node),
    owner: e.view.owner,
    priority: e.view.priority,
    progress: e.view.pct,
    status: e.view.status,
  }));

  return {
    totalNodes,
    totalTasks: total.total,
    done: total.done,
    doing: total.doing,
    todo: total.todo,
    blocked: total.blocked,
    progress: total.progress,
    byOwner,
    byPriority,
    byStatus,
    branches,
    topPending,
  };
}
