/**
 * Tropikal Enramada — SEMÁNTICA DE EFECTOS DE REVELADO (núcleo puro).
 *
 * Cada efecto de `ENRAMADA_EFFECTS` tiene un significado de acción: familia
 * semántica (arranque, trabajo, proceso, idea, decisión, riesgo, logro, cierre
 * o temático), etiqueta ES/EN, roles, palabras clave ES/EN, tono, intensidad y
 * resumen. Con eso el auto-vestido elige efectos que refuerzan el mensaje del
 * nodo (no decoración) y la galería los agrupa por familias semánticas.
 *
 * `suggestEffectsForText` es determinista (sin Math.random): puntúa palabras
 * clave y roles del texto y desempata por el orden de `ENRAMADA_EFFECTS`. El
 * efecto legado `typewriter` (oculto en la UI) nunca se sugiere.
 */
import { ENRAMADA_EFFECTS, type EnramadaEffectId } from "./model";

export type EffectFamilyId =
  | "arranque"
  | "trabajo"
  | "proceso"
  | "idea"
  | "decision"
  | "riesgo"
  | "logro"
  | "cierre"
  | "tematico";

export interface EffectFamilyDef {
  id: EffectFamilyId;
  labelEs: string;
  labelEn: string;
  descEs: string;
  descEn: string;
}

/** Familias semánticas en orden de presentación (catálogo y galería). */
export const EFFECT_FAMILIES: readonly EffectFamilyDef[] = [
  {
    id: "arranque",
    labelEs: "Arranque",
    labelEn: "Kickoff",
    descEs: "Inicios, lanzamientos y primeros pasos.",
    descEn: "Starts, launches and first steps.",
  },
  {
    id: "trabajo",
    labelEs: "Trabajo",
    labelEn: "Work",
    descEs: "Esfuerzo, ejecución y manos a la obra.",
    descEn: "Effort, execution and hands-on work.",
  },
  {
    id: "proceso",
    labelEs: "Proceso",
    labelEn: "Process",
    descEs: "Operación, plazos, construcción y alianzas.",
    descEn: "Operation, deadlines, construction and alliances.",
  },
  {
    id: "idea",
    labelEs: "Idea",
    labelEn: "Idea",
    descEs: "Hallazgos, innovación, transformación y visión.",
    descEn: "Insights, innovation, transformation and vision.",
  },
  {
    id: "decision",
    labelEs: "Decisión",
    labelEn: "Decision",
    descEs: "Evaluación, criterio, solución y azar.",
    descEn: "Evaluation, judgment, solutions and chance.",
  },
  {
    id: "riesgo",
    labelEs: "Riesgo",
    labelEn: "Risk",
    descEs: "Protección, mitigación e impacto.",
    descEn: "Protection, mitigation and impact.",
  },
  {
    id: "logro",
    labelEs: "Logro",
    labelEn: "Achievement",
    descEs: "Metas, hitos, recompensas y valor.",
    descEn: "Goals, milestones, rewards and value.",
  },
  {
    id: "cierre",
    labelEs: "Cierre",
    labelEn: "Closing",
    descEs: "Entrega, celebración y agradecimiento.",
    descEn: "Delivery, celebration and gratitude.",
  },
  {
    id: "tematico",
    labelEs: "Temático",
    labelEn: "Themed",
    descEs: "Estacional, lúdico o de ambiente.",
    descEn: "Seasonal, playful or atmospheric.",
  },
] as const;

export type EffectTone = "energico" | "sobrio" | "calido" | "ludico";
export type EffectIntensity = "suave" | "media" | "fuerte";

export interface EffectMeaning {
  family: EffectFamilyId;
  labelEs: string;
  labelEn: string;
  roles: readonly string[];
  keywords: readonly string[];
  keywordsEs?: readonly string[];
  keywordsEn?: readonly string[];
  tone: EffectTone;
  intensity: EffectIntensity;
  summaryEs: string;
  summaryEn: string;
}

/**
 * Significado de los 33 ids de `ENRAMADA_EFFECTS` (32 seleccionables +
 * `typewriter` legado). `Record<EnramadaEffectId, …>` garantiza cobertura
 * exhaustiva en tiempo de compilación.
 */
export const EFFECT_MEANING: Record<EnramadaEffectId, EffectMeaning> = {
  /* ── arranque ─────────────────────────────────────────────────────── */
  rocket: {
    family: "arranque",
    labelEs: "Inicio y lanzamiento",
    labelEn: "Start & launch",
    roles: ["inicio", "lanzamiento", "despegue", "fuerza"],
    keywords: [
      "lanzamiento", "lanzar", "inicio", "iniciar", "despegue", "despegar", "arranque", "arrancar",
      "fuerza", "impulso", "producto", "mercado", "salida", "launch", "start", "kickoff", "takeoff", "boost",
      "product", "market", "go-to-market",
    ],
    keywordsEs: ["lanzamiento", "lanzar", "inicio", "despegue", "arranque", "impulso", "producto", "mercado"],
    keywordsEn: ["launch", "start", "kickoff", "takeoff", "boost", "product", "market"],
    tone: "energico",
    intensity: "fuerte",
    summaryEs: "Arranque con impulso: lanzar o poner en marcha.",
    summaryEn: "High-energy kickoff: launching or starting something.",
  },
  seed: {
    family: "arranque",
    labelEs: "Comienzo y origen",
    labelEn: "Beginning & origin",
    roles: ["inicio", "origen", "crecimiento", "comienzo"],
    keywords: [
      "semilla", "comienzo", "comenzar", "inicio", "iniciar", "origen", "germinar", "sembrar", "brote",
      "crecer", "crecimiento", "primer", "primeros pasos", "seed", "begin", "beginning", "origin", "sprout", "growth",
    ],
    keywordsEs: ["semilla", "comienzo", "comenzar", "origen", "germinar", "sembrar", "brote", "primeros pasos"],
    keywordsEn: ["seed", "begin", "beginning", "origin", "sprout", "growth"],
    tone: "calido",
    intensity: "suave",
    summaryEs: "Comienzo orgánico que crece desde la raíz.",
    summaryEn: "Organic beginning that grows from the root.",
  },
  portal: {
    family: "arranque",
    labelEs: "Apertura y acceso",
    labelEn: "Opening & gateway",
    roles: ["apertura", "acceso", "transición", "umbral"],
    keywords: [
      "portal", "umbral", "apertura", "abrir", "acceso", "entrada", "puerta", "transición", "gateway",
      "opening", "threshold", "access", "entry", "portal",
    ],
    keywordsEs: ["portal", "umbral", "apertura", "abrir", "acceso", "puerta", "transición"],
    keywordsEn: ["portal", "gateway", "opening", "threshold", "access"],
    tone: "energico",
    intensity: "fuerte",
    summaryEs: "Brecha que se abre: umbral, transición y acceso.",
    summaryEn: "Rift tearing open: threshold, transition and access.",
  },
  teleport: {
    family: "arranque",
    labelEs: "Salto y cambio",
    labelEn: "Jump & shift",
    roles: ["salto", "cambio", "reubicación", "rapidez"],
    keywords: [
      "teletransporte", "salto", "saltar", "cambio", "cambiar", "mover", "mudanza", "reubicar", "rápido",
      "instantáneo", "teleport", "jump", "shift", "instant", "relocate",
    ],
    keywordsEs: ["teletransporte", "salto", "saltar", "reubicar", "mudanza", "rápido", "instantáneo"],
    keywordsEn: ["teleport", "jump", "shift", "instant", "relocate"],
    tone: "energico",
    intensity: "media",
    summaryEs: "Salto instantáneo: cambio de lugar o de enfoque.",
    summaryEn: "Instant jump: a change of place or focus.",
  },

  /* ── trabajo ──────────────────────────────────────────────────────── */
  hammer: {
    family: "trabajo",
    labelEs: "Trabajo y ejecución",
    labelEn: "Work & execution",
    roles: ["trabajo", "ejecución", "esfuerzo", "tarea", "manos a la obra"],
    keywords: [
      "trabajo", "trabajar", "esfuerzo", "ejecutar", "ejecución", "hacer", "manos a la obra", "forjar",
      "martillo", "yunque", "construir", "obra", "tarea", "tareas", "equipo", "work", "effort", "execute",
      "execution", "hammer", "forge", "grind", "build", "task", "team",
    ],
    keywordsEs: ["trabajo", "trabajar", "esfuerzo", "ejecución", "ejecutar", "manos a la obra", "martillo", "yunque", "tarea", "equipo"],
    keywordsEn: ["work", "effort", "execution", "execute", "hammer", "forge", "build", "task", "team"],
    tone: "energico",
    intensity: "fuerte",
    summaryEs: "Manos a la obra: esfuerzo y ejecución que da forma.",
    summaryEn: "Hands on: effort and execution that shape the outcome.",
  },

  /* ── proceso ──────────────────────────────────────────────────────── */
  gears: {
    family: "proceso",
    labelEs: "Proceso y operación",
    labelEn: "Process & operation",
    roles: ["proceso", "operación", "maquinaria", "equipo", "flujo"],
    keywords: [
      "proceso", "procesos", "operación", "operar", "operativo", "maquinaria", "mecanismo", "engranaje",
      "engranajes", "equipo", "funcionamiento", "flujo", "producción", "sistema", "método", "process",
      "operation", "machinery", "gears", "workflow", "teamwork", "engine", "system", "pipeline",
    ],
    keywordsEs: ["proceso", "operación", "maquinaria", "engranaje", "equipo", "flujo", "producción", "método"],
    keywordsEn: ["process", "operation", "machinery", "gears", "workflow", "engine", "system", "pipeline"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "Maquinaria que encaja: proceso, operación y equipo.",
    summaryEn: "Meshing machinery: process, operation and teamwork.",
  },
  assembly: {
    family: "proceso",
    labelEs: "Construcción y ensamblaje",
    labelEn: "Build & assembly",
    roles: ["construcción", "ensamblaje", "armado", "integración"],
    keywords: [
      "ensamblar", "ensamblaje", "construir", "construcción", "armar", "armado", "montaje", "piezas",
      "integrar", "integración", "módulo", "módulos", "assembly", "assemble", "build", "construction", "integration",
    ],
    keywordsEs: ["ensamblar", "ensamblaje", "construir", "construcción", "armar", "montaje", "piezas", "integración"],
    keywordsEn: ["assembly", "assemble", "build", "construction", "integration"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "Piezas que encajan: construcción e integración.",
    summaryEn: "Pieces snapping together: construction and integration.",
  },
  hourglass: {
    family: "proceso",
    labelEs: "Plazo y tiempo",
    labelEn: "Deadline & time",
    roles: ["plazo", "tiempo", "urgencia", "deadline", "fecha límite"],
    keywords: [
      "plazo", "plazos", "tiempo", "urgencia", "urgente", "deadline", "fecha límite", "fecha", "retraso",
      "demora", "minutos", "días", "semanas", "reloj de arena", "hourglass", "time", "urgency", "delay",
      "schedule", "due", "countdown",
    ],
    keywordsEs: ["plazo", "plazos", "tiempo", "urgencia", "urgente", "fecha límite", "retraso", "demora", "reloj de arena"],
    keywordsEn: ["deadline", "time", "urgency", "urgent", "delay", "schedule", "due", "hourglass", "countdown"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "El tiempo corre: plazo, urgencia y fecha límite.",
    summaryEn: "Time is running: deadline, urgency and cutoff.",
  },
  bridge: {
    family: "proceso",
    labelEs: "Alianza y conexión",
    labelEn: "Alliance & connection",
    roles: ["alianza", "integración", "conexión", "dependencia", "acuerdo"],
    keywords: [
      "puente", "alianza", "alianzas", "integrar", "integración", "conectar", "conexión", "unir", "unión",
      "vínculo", "dependencia", "acuerdo", "socio", "socios", "colaboración", "bridge", "alliance",
      "connection", "link", "partnership", "agreement",
    ],
    keywordsEs: ["puente", "alianza", "integrar", "integración", "conectar", "conexión", "unir", "vínculo", "acuerdo", "colaboración"],
    keywordsEn: ["bridge", "alliance", "integration", "connection", "link", "partnership", "agreement"],
    tone: "calido",
    intensity: "media",
    summaryEs: "Dos orillas que se unen: alianza e integración.",
    summaryEn: "Two shores joined: alliance and integration.",
  },

  /* ── idea ─────────────────────────────────────────────────────────── */
  bulb: {
    family: "idea",
    labelEs: "Idea e innovación",
    labelEn: "Idea & innovation",
    roles: ["idea", "innovación", "hipótesis", "insight", "hallazgo"],
    keywords: [
      "idea", "ideas", "innovación", "innovacion", "innovar", "innovador", "innovadora", "hipótesis",
      "hipotesis", "insight", "hallazgo", "descubrir", "descubrimiento", "inventar", "invento", "ocurrencia",
      "bombilla", "creatividad", "creativo", "creativa", "propuesta", "nuevo", "nueva", "novedad", "producto",
      "brainstorm", "ideation", "innovation", "innovative", "insight", "discovery", "aha", "product",
    ],
    keywordsEs: ["idea", "ideas", "innovación", "innovar", "innovador", "innovadora", "hipótesis", "hallazgo", "descubrimiento", "bombilla", "creatividad", "propuesta", "producto", "nueva", "nuevo"],
    keywordsEn: ["idea", "innovation", "innovative", "insight", "discovery", "brainstorm", "ideation", "product"],
    tone: "energico",
    intensity: "media",
    summaryEs: "Chispa de idea: hallazgo, hipótesis e innovación.",
    summaryEn: "Spark of an idea: insight, hypothesis and innovation.",
  },
  bloom: {
    family: "idea",
    labelEs: "Florecer y resultado",
    labelEn: "Bloom & outcome",
    roles: ["florecer", "resultado", "crecimiento", "fruto"],
    keywords: [
      "flor", "florecer", "floración", "brotar", "brote", "resultado", "resultados", "crecer", "crecimiento",
      "madurar", "evolucionar", "fruto", "florece", "bloom", "flower", "flourish", "result", "growth", "thrive", "outcome",
    ],
    keywordsEs: ["flor", "florecer", "florece", "brotar", "resultado", "resultados", "crecer", "madurar", "fruto"],
    keywordsEn: ["bloom", "flower", "flourish", "result", "growth", "thrive", "outcome"],
    tone: "calido",
    intensity: "suave",
    summaryEs: "Florecer: resultados que maduran y dan fruto.",
    summaryEn: "Blooming: outcomes that ripen and bear fruit.",
  },
  butterfly: {
    family: "idea",
    labelEs: "Cambio y transformación",
    labelEn: "Change & transformation",
    roles: ["cambio", "transformación", "metamorfosis", "evolución"],
    keywords: [
      "mariposa", "cambio", "cambiar", "transformación", "transformar", "metamorfosis", "evolución",
      "evolucionar", "renovar", "renovación", "liberar", "butterfly", "change", "transformation", "metamorphosis", "shift",
    ],
    keywordsEs: ["mariposa", "cambio", "cambiar", "transformación", "transformar", "metamorfosis", "evolución", "renovar"],
    keywordsEn: ["butterfly", "change", "transformation", "metamorphosis", "shift"],
    tone: "ludico",
    intensity: "suave",
    summaryEs: "Transformación: un cambio que echa a volar.",
    summaryEn: "Transformation: a change that takes flight.",
  },
  holo: {
    family: "idea",
    labelEs: "Presentación y visual",
    labelEn: "Presentation & visual",
    roles: ["presentación", "digital", "visualización", "demo"],
    keywords: [
      "holograma", "presentación", "presentar", "digital", "visualizar", "visual", "interfaz", "proyección",
      "demo", "pantalla", "lanzamiento", "producto", "holo", "presentation", "display", "projection", "visualize",
    ],
    keywordsEs: ["holograma", "presentación", "presentar", "digital", "visualizar", "interfaz", "proyección", "demo", "pantalla", "lanzamiento", "producto"],
    keywordsEn: ["holo", "presentation", "display", "projection", "digital", "visualize", "demo"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "Proyección digital: presentar y visualizar.",
    summaryEn: "Digital projection: presenting and visualizing.",
  },
  beacon: {
    family: "idea",
    labelEs: "Visión y dirección",
    labelEn: "Vision & direction",
    roles: ["visión", "dirección", "liderazgo", "guía"],
    keywords: [
      "faro", "visión", "vision", "dirección", "dirigir", "liderazgo", "liderar", "líder", "guía", "guiar",
      "norte", "rumbo", "referente", "estrategia", "beacon", "direction", "leadership", "guide", "guidance",
      "north star", "strategy",
    ],
    keywordsEs: ["faro", "visión", "dirección", "dirigir", "liderazgo", "liderar", "líder", "guía", "guiar", "norte", "rumbo", "estrategia"],
    keywordsEn: ["beacon", "vision", "direction", "leadership", "leader", "guide", "guidance", "north star", "strategy"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "Faro que orienta: visión, dirección y liderazgo.",
    summaryEn: "Guiding beacon: vision, direction and leadership.",
  },

  /* ── decision ─────────────────────────────────────────────────────── */
  scales: {
    family: "decision",
    labelEs: "Decisión y equilibrio",
    labelEn: "Decision & balance",
    roles: ["decisión", "evaluación", "equilibrio", "tradeoff", "criterio", "coste-beneficio"],
    keywords: [
      "decisión", "decision", "decisiones", "decidir", "evaluación", "evaluar", "equilibrio", "equilibrar",
      "tradeoff", "trade-off", "coste", "costo", "costes", "costos", "beneficio", "beneficios", "criterio",
      "criterios", "comparar", "comparación", "ponderar", "balanza", "pesar", "priorizar", "prioridad",
      "evaluate", "evaluation", "balance", "criteria", "compare", "cost", "benefit",
    ],
    keywordsEs: ["decisión", "decidir", "evaluación", "evaluar", "equilibrio", "equilibrar", "coste", "costo", "beneficio", "criterio", "comparar", "balanza", "priorizar"],
    keywordsEn: ["decision", "evaluate", "evaluation", "balance", "tradeoff", "trade-off", "criteria", "cost", "benefit", "compare"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "Balanza que pesa: decisión, evaluación y equilibrio.",
    summaryEn: "Weighing scales: decision, evaluation and balance.",
  },
  key: {
    family: "decision",
    labelEs: "Solución y desbloqueo",
    labelEn: "Solution & unlock",
    roles: ["solución", "desbloqueo", "acceso", "clave"],
    keywords: [
      "llave", "clave", "claves", "solución", "solucion", "soluciones", "solucionar", "resolver", "desbloquear",
      "desbloqueo", "desbloquea", "acceso", "candado", "cerradura", "abrir", "key", "solution", "solve",
      "unlock", "access", "unblock",
    ],
    keywordsEs: ["llave", "clave", "solución", "solucionar", "resolver", "desbloquear", "desbloqueo", "acceso", "candado", "cerradura"],
    keywordsEn: ["key", "solution", "solve", "unlock", "access", "unblock"],
    tone: "energico",
    intensity: "media",
    summaryEs: "La llave que abre: solución, desbloqueo y acceso.",
    summaryEn: "The key that opens: solution, unlock and access.",
  },
  dice: {
    family: "decision",
    labelEs: "Azar y opciones",
    labelEn: "Chance & options",
    roles: ["azar", "opción", "riesgo", "apuesta"],
    keywords: [
      "dado", "dados", "azar", "suerte", "opción", "opciones", "alternativa", "alternativas", "apuesta",
      "apostar", "aleatorio", "sorteo", "elegir", "elección", "dice", "chance", "luck", "option", "options",
      "bet", "random", "choice",
    ],
    keywordsEs: ["dado", "azar", "suerte", "opción", "opciones", "alternativa", "apuesta", "apostar", "aleatorio", "sorteo", "elegir"],
    keywordsEn: ["dice", "chance", "luck", "option", "options", "bet", "random", "choice"],
    tone: "ludico",
    intensity: "suave",
    summaryEs: "Un golpe de azar: opciones y apuestas.",
    summaryEn: "A roll of the dice: options and bets.",
  },

  /* ── riesgo ───────────────────────────────────────────────────────── */
  shield: {
    family: "riesgo",
    labelEs: "Riesgo y protección",
    labelEn: "Risk & protection",
    roles: ["riesgo", "mitigación", "seguridad", "protección", "bloqueo"],
    keywords: [
      "riesgo", "riesgos", "mitigar", "mitigación", "seguridad", "seguro", "proteger", "protección", "escudo",
      "defensa", "defender", "salvaguarda", "bloqueo", "bloqueado", "bloquear", "obstáculo", "amenaza",
      "shield", "risk", "risks", "mitigation", "security", "protection", "defense", "safeguard", "blocker",
    ],
    keywordsEs: ["riesgo", "riesgos", "mitigar", "mitigación", "seguridad", "proteger", "protección", "escudo", "defensa", "bloqueo", "bloqueado", "obstáculo", "amenaza"],
    keywordsEn: ["shield", "risk", "mitigation", "security", "protection", "defense", "safeguard", "blocker"],
    tone: "sobrio",
    intensity: "fuerte",
    summaryEs: "Escudo firme: riesgo, mitigación y protección.",
    summaryEn: "Steady shield: risk, mitigation and protection.",
  },
  blast: {
    family: "riesgo",
    labelEs: "Impacto y ruptura",
    labelEn: "Impact & rupture",
    roles: ["impacto", "ruptura", "explosión", "crisis"],
    keywords: [
      "explosión", "explosion", "explotar", "estallido", "estallar", "impacto", "ruptura", "romper",
      "crisis", "caos", "colapso", "fallo", "falla", "blast", "impact", "break", "burst", "rupture", "failure",
    ],
    keywordsEs: ["explosión", "explotar", "estallido", "impacto", "ruptura", "romper", "crisis", "caos", "colapso", "fallo"],
    keywordsEn: ["blast", "explosion", "impact", "break", "burst", "rupture", "crisis", "failure"],
    tone: "energico",
    intensity: "fuerte",
    summaryEs: "Fogonazo y ruptura: impacto fuerte o crisis.",
    summaryEn: "Flash and rupture: heavy impact or crisis.",
  },

  /* ── logro ────────────────────────────────────────────────────────── */
  flag: {
    family: "logro",
    labelEs: "Meta e hito",
    labelEn: "Goal & milestone",
    roles: ["meta", "hito", "logro", "objetivo"],
    keywords: [
      "meta", "metas", "objetivo", "objetivos", "hito", "hitos", "logro", "logros", "lograr", "logrado",
      "lograda", "logrados", "logradas", "bandera", "alcanzar", "alcanzado", "alcanzada", "conquistar",
      "victoria", "completar", "completado", "lanzamiento", "flag", "goal", "milestone", "achievement",
      "target", "objective", "win", "reached",
    ],
    keywordsEs: ["meta", "metas", "objetivo", "objetivos", "hito", "hitos", "logro", "logros", "lograr", "logrado", "lograda", "bandera", "alcanzar", "alcanzado", "lanzamiento"],
    keywordsEn: ["flag", "goal", "milestone", "achievement", "target", "objective", "reached", "win"],
    tone: "energico",
    intensity: "fuerte",
    summaryEs: "Bandera clavada: meta, hito y logro.",
    summaryEn: "Flag planted: goal, milestone and achievement.",
  },
  chest: {
    family: "logro",
    labelEs: "Recompensa y tesoro",
    labelEn: "Reward & treasure",
    roles: ["recompensa", "tesoro", "botín", "premio"],
    keywords: [
      "cofre", "tesoro", "recompensa", "recompensas", "premio", "premios", "botín", "botin", "ganancia",
      "riqueza", "valioso", "chest", "treasure", "reward", "prize", "loot",
    ],
    keywordsEs: ["cofre", "tesoro", "recompensa", "premio", "botín", "ganancia", "riqueza"],
    keywordsEn: ["chest", "treasure", "reward", "prize", "loot"],
    tone: "calido",
    intensity: "media",
    summaryEs: "Cofre abierto: recompensa y tesoro.",
    summaryEn: "Open chest: reward and treasure.",
  },
  relic: {
    family: "logro",
    labelEs: "Valor y legado",
    labelEn: "Value & legacy",
    roles: ["valor", "legado", "hito", "herencia"],
    keywords: [
      "reliquia", "valor", "legado", "mérito", "merito", "herencia", "antiguo", "amuleto", "distinción",
      "distincion", "relic", "legacy", "value", "merit", "heritage",
    ],
    keywordsEs: ["reliquia", "valor", "legado", "mérito", "herencia", "antiguo", "amuleto", "distinción"],
    keywordsEn: ["relic", "legacy", "value", "merit", "heritage"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "Reliquia valiosa: legado y valor.",
    summaryEn: "Precious relic: legacy and value.",
  },

  /* ── cierre ───────────────────────────────────────────────────────── */
  gift: {
    family: "cierre",
    labelEs: "Entrega y regalo",
    labelEn: "Delivery & gift",
    roles: ["entrega", "regalo", "cierre", "agradecimiento"],
    keywords: [
      "regalo", "regalos", "entrega", "entregar", "entrega final", "cerrar", "cierre", "obsequio",
      "dedicatoria", "agradecer", "agradecimiento", "gift", "delivery", "deliver", "closing", "present", "handoff",
    ],
    keywordsEs: ["regalo", "entrega", "entregar", "cerrar", "cierre", "obsequio", "dedicatoria", "agradecer"],
    keywordsEn: ["gift", "delivery", "deliver", "closing", "present", "handoff"],
    tone: "calido",
    intensity: "media",
    summaryEs: "Entrega envuelta: regalo y cierre.",
    summaryEn: "Wrapped delivery: gift and closing.",
  },
  cake: {
    family: "cierre",
    labelEs: "Celebración y cierre",
    labelEn: "Celebration & closing",
    roles: ["celebración", "cierre", "cumpleaños", "aniversario"],
    keywords: [
      "pastel", "tarta", "celebración", "celebracion", "celebrar", "cierre", "cumpleaños", "cumpleanos",
      "aniversario", "brindar", "festejar", "cake", "celebration", "celebrate", "birthday", "anniversary", "closing",
    ],
    keywordsEs: ["pastel", "tarta", "celebración", "celebrar", "cierre", "cumpleaños", "aniversario", "brindar"],
    keywordsEn: ["cake", "celebration", "celebrate", "birthday", "anniversary", "closing"],
    tone: "calido",
    intensity: "media",
    summaryEs: "Pastel y velas: celebración y cierre.",
    summaryEn: "Cake and candles: celebration and closing.",
  },
  confetti: {
    family: "cierre",
    labelEs: "Celebración y éxito",
    labelEn: "Celebration & success",
    roles: ["celebración", "logro", "fiesta", "éxito"],
    keywords: [
      "confeti", "celebración", "celebracion", "celebrar", "fiesta", "logro", "éxito", "exito", "victoria",
      "aplauso", "felicidad", "felicitaciones", "lanzamiento", "confetti", "celebration", "success", "party", "win",
      "congrats", "launch",
    ],
    keywordsEs: ["confeti", "celebración", "celebrar", "fiesta", "logro", "éxito", "victoria", "aplauso", "felicitaciones", "lanzamiento"],
    keywordsEn: ["confetti", "celebration", "success", "party", "win", "congrats", "launch"],
    tone: "ludico",
    intensity: "fuerte",
    summaryEs: "Confeti al aire: celebración y éxito.",
    summaryEn: "Confetti in the air: celebration and success.",
  },
  "heart-bloom": {
    family: "cierre",
    labelEs: "Amor y agradecimiento",
    labelEn: "Love & gratitude",
    roles: ["amor", "agradecimiento", "cariño", "amistad"],
    keywords: [
      "corazón", "corazon", "amor", "gracias", "agradecimiento", "agradecer", "cariño", "carino", "afecto",
      "amistad", "querer", "heart", "love", "thanks", "thank", "gratitude", "friendship", "care",
    ],
    keywordsEs: ["corazón", "amor", "gracias", "agradecimiento", "agradecer", "cariño", "afecto", "amistad"],
    keywordsEn: ["heart", "love", "thanks", "thank", "gratitude", "friendship", "care"],
    tone: "calido",
    intensity: "suave",
    summaryEs: "Corazón en flor: amor y agradecimiento.",
    summaryEn: "Heart in bloom: love and gratitude.",
  },

  /* ── temático ─────────────────────────────────────────────────────── */
  pumpkin: {
    family: "tematico",
    labelEs: "Halloween",
    labelEn: "Halloween",
    roles: ["halloween", "calabaza", "terror"],
    keywords: ["halloween", "calabaza", "calabazas", "pumpkin", "terror", "miedo", "espanto", "embrujado", "embrujada", "monstruo", "brujas"],
    keywordsEs: ["halloween", "calabaza", "terror", "miedo", "espanto", "embrujado", "monstruo", "brujas"],
    keywordsEn: ["halloween", "pumpkin", "spooky", "haunted", "monster", "witches"],
    tone: "ludico",
    intensity: "media",
    summaryEs: "Calabaza de Halloween: noche embrujada.",
    summaryEn: "Halloween pumpkin: haunted night.",
  },
  crypt: {
    family: "tematico",
    labelEs: "Terror y misterio",
    labelEn: "Horror & mystery",
    roles: ["terror", "cripta", "misterio"],
    keywords: ["cripta", "terror", "miedo", "misterio", "fantasma", "espectral", "tumba", "panteón", "panteon", "crypt", "horror", "mystery", "ghost", "tomb"],
    keywordsEs: ["cripta", "terror", "miedo", "misterio", "fantasma", "espectral", "tumba", "panteón", "ultratumba"],
    keywordsEn: ["crypt", "horror", "mystery", "ghost", "tomb", "haunted"],
    tone: "sobrio",
    intensity: "media",
    summaryEs: "Cripta que se abre: terror y misterio.",
    summaryEn: "Crypt sliding open: horror and mystery.",
  },
  candle: {
    family: "tematico",
    labelEs: "Memoria y luz",
    labelEn: "Remembrance & light",
    roles: ["vela", "memoria", "muertos", "luz"],
    keywords: ["vela", "velas", "muertos", "memoria", "recordar", "cempasúchil", "cempasuchil", "difuntos", "candle", "remembrance", "memorial", "light", "dead"],
    keywordsEs: ["vela", "velas", "muertos", "memoria", "recordar", "cempasúchil", "difuntos"],
    keywordsEn: ["candle", "remembrance", "memorial", "light", "dead"],
    tone: "calido",
    intensity: "suave",
    summaryEs: "Vela cálida: memoria y luz.",
    summaryEn: "Warm candle: remembrance and light.",
  },
  potion: {
    family: "tematico",
    labelEs: "Magia y experimento",
    labelEn: "Magic & experiment",
    roles: ["poción", "magia", "remedio", "experimento"],
    keywords: ["poción", "pocion", "magia", "mágico", "magico", "mágica", "magica", "remedio", "brebaje", "alquimia", "experimento", "potion", "magic", "brew", "remedy", "alchemy", "experiment"],
    keywordsEs: ["poción", "magia", "mágico", "mágica", "remedio", "brebaje", "alquimia", "experimento"],
    keywordsEn: ["potion", "magic", "brew", "remedy", "alchemy", "experiment"],
    tone: "ludico",
    intensity: "media",
    summaryEs: "Frasco burbujeante: magia y experimento.",
    summaryEn: "Bubbling flask: magic and experiment.",
  },
  "alien-egg": {
    family: "tematico",
    labelEs: "Espacio y misterio",
    labelEn: "Space & mystery",
    roles: ["alien", "espacio", "origen"],
    keywords: ["alien", "extraterrestre", "espacio", "ovni", "huevo", "galaxia", "alienígena", "alienigena", "egg", "space", "sci-fi", "galaxy"],
    keywordsEs: ["alien", "extraterrestre", "espacio", "ovni", "huevo", "galaxia", "alienígena", "ciencia ficción"],
    keywordsEn: ["alien", "egg", "space", "sci-fi", "galaxy", "extraterrestrial"],
    tone: "ludico",
    intensity: "media",
    summaryEs: "Huevo alien: misterio espacial.",
    summaryEn: "Alien egg: outer-space mystery.",
  },
  typewriter: {
    family: "tematico",
    labelEs: "Texto y redacción",
    labelEn: "Writing & copy",
    roles: ["escritura", "texto", "redacción"],
    keywords: ["escribir", "máquina de escribir", "maquina de escribir", "texto", "redactar", "redacción", "redaccion", "manuscrito", "typewriter", "writing", "draft", "manuscript"],
    keywordsEs: ["escribir", "máquina de escribir", "texto", "redactar", "redacción", "manuscrito"],
    keywordsEn: ["typewriter", "writing", "type", "draft", "manuscript"],
    tone: "sobrio",
    intensity: "suave",
    summaryEs: "Máquina de escribir: texto y redacción.",
    summaryEn: "Typewriter: text and copywriting.",
  },
  bloque: {
    family: "tematico",
    labelEs: "Construcción y bloques",
    labelEn: "Building blocks",
    roles: ["bloque", "cubo", "voxel", "construcción", "juego", "pieza", "ladrillo"],
    keywords: [
      "bloque", "bloques", "cubo", "cubos", "voxel", "construir", "construcción", "construccion", "pieza",
      "piezas", "ladrillo", "ladrillos", "juego", "jugar", "minar", "mina", "mundo", "píxel", "pixel",
      "píxeles", "retro", "block", "blocks", "cube", "cubes", "build", "brick", "bricks", "mine", "mining",
      "game", "world", "worlds", "pixel", "pixels",
    ],
    keywordsEs: ["bloque", "bloques", "cubo", "cubos", "voxel", "construir", "construcción", "pieza", "ladrillo", "juego", "jugar", "minar", "mina", "mundo", "píxel", "retro"],
    keywordsEn: ["block", "cube", "voxel", "build", "brick", "mine", "game", "world", "pixel"],
    tone: "ludico",
    intensity: "media",
    summaryEs: "Bloque voxel que se agrieta y estalla: construcción, piezas y juego.",
    summaryEn: "Voxel block cracking and bursting: building, pieces and play.",
  },
};

/** Familias con al menos un efecto (orden de `EFFECT_FAMILIES`). */
const FAMILY_IDS: readonly EffectFamilyId[] = EFFECT_FAMILIES.map((f) => f.id);

/** Normaliza texto: minúsculas, sin diacríticos, sólo letras/dígitos y espacios simples. */
function normalizeText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanRoles(roles: readonly string[] | undefined): string[] {
  const out: string[] = [];
  if (!Array.isArray(roles)) return out;
  for (const r of roles) {
    if (typeof r !== "string") continue;
    const n = normalizeText(r);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

export interface EffectTextRank {
  id: EnramadaEffectId;
  score: number;
}

/**
 * Ranking determinista de efectos para un texto + roles (puntuación > 0).
 * Empate ⇒ orden de `ENRAMADA_EFFECTS`. Excluye el legado `typewriter`.
 */
export function rankEffectsForText(text: string, roles?: readonly string[]): EffectTextRank[] {
  const hay = normalizeText(typeof text === "string" ? text : "");
  const roleList = cleanRoles(roles);
  if (!hay && roleList.length === 0) return [];
  const tokens = hay ? hay.split(" ") : [];
  const tokenSet = new Set(tokens);
  const ranked: Array<{ id: EnramadaEffectId; score: number; order: number }> = [];
  for (let order = 0; order < ENRAMADA_EFFECTS.length; order++) {
    const id = ENRAMADA_EFFECTS[order];
    if (id === "typewriter") continue;
    const m = EFFECT_MEANING[id];
    if (!m) continue;
    let score = 0;
    const seen = new Set<string>();
    const kws = [...(m.keywords ?? []), ...(m.keywordsEs ?? []), ...(m.keywordsEn ?? [])];
    for (const kw of kws) {
      const nk = normalizeText(kw);
      if (!nk || seen.has(nk)) continue;
      seen.add(nk);
      if (nk.includes(" ")) {
        if (hay && hay.includes(nk)) score += 3;
      } else if (tokenSet.has(nk)) {
        score += 2;
      } else if (nk.length >= 5 && tokens.some((t) => t.length >= nk.length && t.startsWith(nk))) {
        score += 2;
      }
    }
    if (roleList.length > 0) {
      const ownRoles = m.roles.map(normalizeText);
      for (const r of roleList) {
        if (ownRoles.includes(r)) score += 4;
        if (FAMILY_IDS.includes(r as EffectFamilyId) && m.family === r) score += 3;
      }
    }
    if (score > 0) ranked.push({ id, score, order });
  }
  ranked.sort((a, b) => b.score - a.score || a.order - b.order);
  return ranked.map((r) => ({ id: r.id, score: r.score }));
}

/** Familia semántica de un id (desconocido o basura ⇒ "tematico"). */
export function effectFamilyOf(id: unknown): EffectFamilyId {
  if (typeof id !== "string") return "tematico";
  const m = (EFFECT_MEANING as Record<string, EffectMeaning | undefined>)[id];
  return m ? m.family : "tematico";
}

/** Significado completo de un id (null si no es un efecto conocido). */
export function effectMeaningOf(id: unknown): EffectMeaning | null {
  if (typeof id !== "string") return null;
  const m = (EFFECT_MEANING as Record<string, EffectMeaning | undefined>)[id];
  return m ?? null;
}

/**
 * Sugiere hasta `limit` efectos (por defecto 5) para un texto y roles dados.
 * Determinista: puntúa palabras clave/roles y desempata por orden de catálogo.
 * Nunca devuelve `typewriter` ni duplicados; sin coincidencias ⇒ [].
 */
export function suggestEffectsForText(
  text: string,
  roles?: readonly string[],
  limit = 5,
): EnramadaEffectId[] {
  const ranked = rankEffectsForText(text, roles);
  if (ranked.length === 0) return [];
  const n =
    typeof limit === "number" && Number.isFinite(limit)
      ? Math.max(0, Math.min(64, Math.floor(limit)))
      : 5;
  return ranked.slice(0, n).map((r) => r.id);
}
