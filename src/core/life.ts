/**
 * Tropikal Enramada — SAVIA: motor de vida semántica (núcleo portable).
 *
 * «El dinamismo es significado»: este módulo puro traduce el documento en
 * drives con causa que el renderer pinta — respiración por prioridad/estado,
 * savia que fluye por la ruta activa y las tareas en curso, y clima derivado
 * de la salud de las tareas del mapa. Determinista: mismo mapa ⇒ mismos
 * drives; no usa DOM, React, store ni relojes.
 *
 * Ajustes (`EnramadaLifeSettings`): vivacidad (`calma` · `sobria` · `viva` ·
 * `explosiva`) y clima (`auto` o forzado). El host los persiste; el núcleo no.
 */
import {
  ENRAMADA_TASK_STATUS_COLORS,
  taskRollupOf,
  type EnramadaMap,
  type EnramadaNode,
  type EnramadaTaskPriority,
  type EnramadaTaskStatus,
} from "./model";

export type LifeVivacity = "calma" | "sobria" | "viva" | "explosiva";
export type LifeWeatherName = "despejado" | "brisa" | "aurora" | "tormenta" | "niebla";
export type LifeWeatherSetting = "auto" | LifeWeatherName;

export interface EnramadaLifeSettings {
  vivacity: LifeVivacity;
  weather: LifeWeatherSetting;
  /** Viento 0..100 (50 = brisa normal, 0 = calma, 100 = ráfaga). */
  wind: number;
  /** Sonido opcional sintetizado (WebAudio); apagado por defecto. */
  sound: boolean;
}

/** Por defecto: Viva + clima automático (el que dicten las tareas del mapa). */
export const DEFAULT_LIFE: EnramadaLifeSettings = { vivacity: "viva", weather: "auto", wind: 50, sound: false };

export const LIFE_VIVACITY_IDS: readonly LifeVivacity[] = ["calma", "sobria", "viva", "explosiva"] as const;
export const LIFE_WEATHER_IDS: readonly LifeWeatherName[] = ["despejado", "brisa", "aurora", "tormenta", "niebla"] as const;
export const LIFE_WEATHER_SETTINGS: readonly LifeWeatherSetting[] = [
  "auto",
  "despejado",
  "brisa",
  "aurora",
  "tormenta",
  "niebla",
] as const;

export interface LifeVivacityProfile {
  /** Escala de halos y respiración (0 = sin vida nueva). */
  breath: number;
  /** Intensidad de los pulsos de savia (0 = apagados). */
  sap: number;
  /** Intensidad del clima (0 = sin clima). */
  climate: number;
  /** Multiplicador del presupuesto de partículas ambientales. */
  particles: number;
  /** Multiplicador de tempo (velocidad de latidos y pulsos). */
  speed: number;
  /** Motas de los nodos hechos. */
  motes: number;
}

export const LIFE_VIVACITY: Record<LifeVivacity, LifeVivacityProfile> = {
  calma: { breath: 0, sap: 0, climate: 0, particles: 0.55, speed: 0, motes: 0 },
  sobria: { breath: 0.6, sap: 0.65, climate: 0.6, particles: 0.85, speed: 0.8, motes: 0.5 },
  viva: { breath: 1, sap: 1, climate: 1, particles: 1, speed: 1, motes: 1 },
  explosiva: { breath: 1.35, sap: 1.4, climate: 1.35, particles: 1.25, speed: 1.3, motes: 1.8 },
};

export function isLifeVivacity(v: unknown): v is LifeVivacity {
  return typeof v === "string" && (LIFE_VIVACITY_IDS as readonly string[]).includes(v);
}

export function isLifeWeatherSetting(v: unknown): v is LifeWeatherSetting {
  return typeof v === "string" && (LIFE_WEATHER_SETTINGS as readonly string[]).includes(v);
}

/** Ajustes tolerantes: basura o ausencias caen a los valores por defecto. */
export function cleanLifeSettings(raw: unknown): EnramadaLifeSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as { vivacity?: unknown; weather?: unknown; sound?: unknown; wind?: unknown };
  const windRaw = typeof r.wind === "number" && Number.isFinite(r.wind) ? Math.round(r.wind) : DEFAULT_LIFE.wind;
  return {
    vivacity: isLifeVivacity(r.vivacity) ? r.vivacity : DEFAULT_LIFE.vivacity,
    weather: isLifeWeatherSetting(r.weather) ? r.weather : DEFAULT_LIFE.weather,
    wind: Math.max(0, Math.min(100, windRaw)),
    sound: typeof r.sound === "boolean" ? r.sound : DEFAULT_LIFE.sound,
  };
}

export type LifeNodeState = "none" | EnramadaTaskStatus;

/** Drive de vida de un nodo (todo derivado de sus datos; nunca inventa). */
export interface LifeNodeDrive {
  state: LifeNodeState;
  /** true = tarea propia; false = estado heredado del roll-up de hijos. */
  own: boolean;
  /** 0..1 (propio o roll-up). */
  progress: number;
  /** 0..1 (alta 1 · media 0.6 · baja 0.32). */
  priority: number;
  /** Prioridad alta y no terminado: latido con «golpe». */
  urgent: boolean;
}

const PRIORITY_WEIGHT: Record<EnramadaTaskPriority, number> = { high: 1, medium: 0.6, low: 0.32 };
const STATE_COLOR_FALLBACK = "#9aa4b2";

/** Color de estado para la vida (mismo mapa de colores que la UI de tareas). */
export function lifeStateColor(state: LifeNodeState): string {
  if (state === "none") return STATE_COLOR_FALLBACK;
  return ENRAMADA_TASK_STATUS_COLORS[state];
}

/** Drives de todos los nodos del mapa (propio o heredado del roll-up). */
export function lifeDrivesOf(map: EnramadaMap): Map<string, LifeNodeDrive> {
  const out = new Map<string, LifeNodeDrive>();
  for (const node of map.nodes) {
    const own = node.task;
    if (own) {
      const done = own.status === "done";
      const pct = done ? 100 : Math.max(0, Math.min(100, own.progress));
      out.set(node.id, {
        state: own.status,
        own: true,
        progress: pct / 100,
        priority: PRIORITY_WEIGHT[own.priority] ?? PRIORITY_WEIGHT.medium,
        urgent: own.priority === "high" && !done,
      });
      continue;
    }
    const roll = taskRollupOf(map, node.id);
    if (roll && roll.total > 0) {
      out.set(node.id, {
        state: roll.status,
        own: false,
        progress: Math.max(0, Math.min(100, roll.progress)) / 100,
        priority: PRIORITY_WEIGHT[roll.priority] ?? PRIORITY_WEIGHT.low,
        urgent: roll.priority === "high" && roll.status !== "done",
      });
    } else {
      out.set(node.id, { state: "none", own: false, progress: 0, priority: 0, urgent: false });
    }
  }
  return out;
}

export interface LifeSummary {
  total: number;
  done: number;
  doing: number;
  blocked: number;
  todo: number;
  /** 0..1: proporción de tareas propias terminadas. */
  doneRatio: number;
  /** 0..1: proporción de tareas propias bloqueadas. */
  blockedRatio: number;
}

/** Salud del mapa: cuenta sólo tareas propias (sin doble contar roll-ups). */
export function lifeSummaryOf(map: EnramadaMap): LifeSummary {
  let total = 0;
  let done = 0;
  let doing = 0;
  let blocked = 0;
  let todo = 0;
  for (const n of map.nodes) {
    const t = n.task;
    if (!t) continue;
    total++;
    if (t.status === "done") done++;
    else if (t.status === "doing") doing++;
    else if (t.status === "blocked") blocked++;
    else todo++;
  }
  return {
    total,
    done,
    doing,
    blocked,
    todo,
    doneRatio: total > 0 ? done / total : 0,
    blockedRatio: total > 0 ? blocked / total : 0,
  };
}

/**
 * Clima del mapa. `auto` lo deriva de la salud de las tareas:
 *  - sin tareas → `brisa`;
 *  - bloqueos (≥ 2 o ≥ 20 %) → `tormenta`;
 *  - mayoría hecha (≥ 55 % y al menos 2) → `aurora`;
 *  - todo pendiente sin empezar → `niebla` (incertidumbre);
 *  - resto → `brisa`.
 */
export function resolveLifeWeather(summary: LifeSummary, setting: LifeWeatherSetting): LifeWeatherName {
  if (setting !== "auto") return setting;
  if (summary.total <= 0) return "brisa";
  if (summary.blocked > 0 && (summary.blocked >= 2 || summary.blockedRatio >= 0.2)) return "tormenta";
  if (summary.done >= 2 && summary.doneRatio >= 0.55) return "aurora";
  if (summary.todo === summary.total) return "niebla";
  return "brisa";
}

/** ¿El mapa pide animación continua de vida? (con Calma o reducción, nunca). */
export function lifeHasActivity(map: EnramadaMap, settings: EnramadaLifeSettings = DEFAULT_LIFE): boolean {
  if (settings.vivacity === "calma") return false;
  const summary = lifeSummaryOf(map);
  if (summary.total > 0) return true;
  return resolveLifeWeather(summary, settings.weather) !== "brisa";
}

/**
 * Ruta de aristas (ids de nodo hijo, de la raíz hacia el foco) para la savia
 * que viaja al nodo seleccionado/en foco. Sin ciclos; vacía si no hay foco.
 */
export function lifeRouteEdgeIds(map: EnramadaMap, focusId: string | null | undefined): string[] {
  if (!focusId) return [];
  const byId = new Map<string, EnramadaNode>();
  for (const n of map.nodes) byId.set(n.id, n);
  const out: string[] = [];
  const seen = new Set<string>();
  let cur = byId.get(focusId) ?? null;
  let hops = 0;
  while (cur && cur.parentId != null && hops++ < map.nodes.length + 2) {
    if (seen.has(cur.id)) break;
    seen.add(cur.id);
    out.unshift(cur.id);
    cur = byId.get(cur.parentId) ?? null;
  }
  return out;
}
