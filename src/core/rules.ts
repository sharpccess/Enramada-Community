/**
 * Tropikal Enramada — REGLAS DE JUEGO al completar tareas y MOVIMIENTO de nodos
 * (núcleo puro, sin DOM, sin React, sin estado).
 *
 * Dos campos tolerantes del documento `.enramada` (y de `EnramadaMap`):
 *   - `rules?: { openBranchOnDone?: boolean; celebrate?: boolean; soundOnDone?: boolean }`
 *     Qué ocurre al marcar una tarea como «hecho» (transición ≠ done → done):
 *       · openBranchOnDone (por defecto true): «abrir rama» — desplegar el nodo
 *         y sus ancestros plegados para ver lo que desbloquea.
 *       · celebrate (por defecto true): micro-celebración (florecer + brillo)
 *         que pinta el renderer.
 *       · soundOnDone (por defecto false): campanita de «hecho» aunque el
 *         sonido de Savia esté apagado (fuerza el cue).
 *     Sólo se guardan los valores que DIFIEREN del defecto (ausente = defecto),
 *     igual que `critters`/`ambient`: el `.enramada` queda limpio y canónico.
 *   - `motion?: "none" | "pop" | "pulse" | "float"` — animación de los nodos.
 *     Ausente = "none" (sin animación; no altera mapas existentes).
 *
 * `evaluateTaskRules(prevTask, nextTask, opts)` es la única fuente de verdad
 * de la transición a «hecho»: devuelve `{ completed, openBranch, celebrate, sound }`.
 */

export type EnramadaMotion = "none" | "pop" | "pulse" | "float";

export const ENRAMADA_MOTIONS: readonly EnramadaMotion[] = ["none", "pop", "pulse", "float"] as const;

/** Movimiento por defecto: "none" (sobrio; no altera el mapa de siempre). */
export const ENRAMADA_DEFAULT_MOTION: EnramadaMotion = "none";

export function isEnramadaMotion(v: unknown): v is EnramadaMotion {
  return typeof v === "string" && (ENRAMADA_MOTIONS as readonly string[]).includes(v);
}

/**
 * Normaliza `motion` de forma tolerante: valores inválidos y "none" (defecto)
 * → `undefined` (el campo no se guarda).
 */
export function cleanMotion(raw: unknown): EnramadaMotion | undefined {
  return isEnramadaMotion(raw) && raw !== ENRAMADA_DEFAULT_MOTION ? raw : undefined;
}

export interface EnramadaRules {
  /** Al completar una tarea, desplegar su rama (nodo + ancestros). Defecto: true. */
  openBranchOnDone?: boolean;
  /** Al completar una tarea, micro-celebración en el nodo. Defecto: true. */
  celebrate?: boolean;
  /** Al completar una tarea, sonar la campanita de «hecho». Defecto: false. */
  soundOnDone?: boolean;
}

export const ENRAMADA_RULE_KEYS = ["openBranchOnDone", "celebrate", "soundOnDone"] as const;

export type EnramadaRuleKey = (typeof ENRAMADA_RULE_KEYS)[number];

/** Valores efectivos cuando el campo `rules` está ausente o incompleto. */
export const ENRAMADA_DEFAULT_RULES: Readonly<Required<EnramadaRules>> = {
  openBranchOnDone: true,
  celebrate: true,
  soundOnDone: false,
};

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Reglas efectivas (siempre completas) a partir de un `rules` crudo o parcial. */
export function resolveRules(raw: unknown): Required<EnramadaRules> {
  const out: Required<EnramadaRules> = { ...ENRAMADA_DEFAULT_RULES };
  if (!isRec(raw)) return out;
  for (const k of ENRAMADA_RULE_KEYS) {
    const v = raw[k];
    if (typeof v === "boolean") out[k] = v;
  }
  return out;
}

/**
 * Sanea reglas tolerantes: sólo booleanos conocidos y sólo los que DIFIEREN del
 * defecto (los demás se omiten). Devuelve `undefined` si no queda nada que
 * guardar (todo por defecto o basura).
 */
export function cleanRules(raw: unknown): EnramadaRules | undefined {
  if (!isRec(raw)) return undefined;
  const out: EnramadaRules = {};
  if (typeof raw.openBranchOnDone === "boolean" && raw.openBranchOnDone !== ENRAMADA_DEFAULT_RULES.openBranchOnDone) {
    out.openBranchOnDone = raw.openBranchOnDone;
  }
  if (typeof raw.celebrate === "boolean" && raw.celebrate !== ENRAMADA_DEFAULT_RULES.celebrate) {
    out.celebrate = raw.celebrate;
  }
  if (typeof raw.soundOnDone === "boolean" && raw.soundOnDone !== ENRAMADA_DEFAULT_RULES.soundOnDone) {
    out.soundOnDone = raw.soundOnDone;
  }
  return out.openBranchOnDone === undefined && out.celebrate === undefined && out.soundOnDone === undefined
    ? undefined
    : out;
}

/** ¿Dos `rules` (posiblemente ausentes) producen las mismas reglas efectivas? */
export function sameRules(a: EnramadaRules | null | undefined, b: EnramadaRules | null | undefined): boolean {
  const ra = resolveRules(a);
  const rb = resolveRules(b);
  return ra.openBranchOnDone === rb.openBranchOnDone && ra.celebrate === rb.celebrate && ra.soundOnDone === rb.soundOnDone;
}

/** Forma mínima de tarea que necesita la evaluación (evita importar el modelo). */
export interface TaskRuleLike {
  status?: string | null;
}

export interface TaskRuleOptions {
  /** Reglas del mapa/documento (crudas o parciales; ausente = defectos). */
  rules?: EnramadaRules | null;
}

export interface TaskRuleResult {
  /** La tarea pasó a «hecho» en este cambio (antes no lo estaba). */
  completed: boolean;
  /** Desplegar la rama (nodo + ancestros plegados). */
  openBranch: boolean;
  /** Celebrar en el renderer (florecer + brillo). */
  celebrate: boolean;
  /** Forzar el cue de sonido «done». */
  sound: boolean;
}

/**
 * Evalúa las reglas al cambiar una tarea. Sólo hay `completed` cuando
 * `nextTask.status === "done"` y `prevTask?.status !== "done"` (la primera vez
 * que se marca hecha; volver a ponerla o editarla ya hecha no dispara nada).
 * Cada bandera de salida es `completed && regla efectiva`.
 */
export function evaluateTaskRules(
  prevTask: TaskRuleLike | null | undefined,
  nextTask: TaskRuleLike | null | undefined,
  opts: TaskRuleOptions = {},
): TaskRuleResult {
  const completed = !!nextTask && nextTask.status === "done" && prevTask?.status !== "done";
  const r = resolveRules(opts ? opts.rules : undefined);
  return {
    completed,
    openBranch: completed && r.openBranchOnDone,
    celebrate: completed && r.celebrate,
    sound: completed && r.soundOnDone,
  };
}
