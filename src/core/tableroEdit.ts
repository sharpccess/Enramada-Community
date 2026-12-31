/**
 * Tablero analítico — lógica pura del editor (sin React ni DOM).
 *
 * Complementa `tablero.ts` con lo que necesita la Ficha (`TableroBlock`) y la
 * galería (`TableroGalleryDialog`): ciclos de marcas/estados, parseo de lo que
 * el usuario escribe en celdas/pesos/valores, aplicación de un texto de celda
 * conservando marca, inicialización rápida de recetas, presets de tamaño,
 * claves de coalescencia para Deshacer y el prompt de IA.
 *
 * Todas las funciones son deterministas y no mutan sus entradas.
 */
import {
  TABLERO_ESTADOS,
  TABLERO_ESTADO_SIMBOLO,
  TABLERO_FODA_GRUPOS,
  TABLERO_LABELS,
  TABLERO_LADOS,
  TABLERO_MARCAS,
  TABLERO_MAX_CELDA_TEXTO,
  TABLERO_MAX_COLUMNAS,
  TABLERO_MAX_FILAS,
  TABLERO_MAX_TEXTO,
  TABLERO_MARCA_LABELS,
  TABLERO_MARCA_SIMBOLO,
  TABLERO_PESO_DEFECTO,
  TABLERO_PESO_MAX,
  TABLERO_PESO_MIN,
  TABLERO_TEXTO_ESCALA_DEFECTO,
  TABLERO_TEXTO_ESCALA_MAX,
  TABLERO_TEXTO_ESCALA_MIN,
  TABLERO_TEXTO_ESCALA_PASO,
  TABLERO_TIPOS,
  TABLERO_UI_LABELS,
  TABLERO_VALOR_MAX,
  cleanTableroTextoEscala,
  defaultTablero,
  tableroEsRejilla,
  tableroLabel,
  tableroSetCelda,
  tableroUpdateFila,
  type Tablero,
  type TableroAcabado,
  type TableroCelda,
  type TableroEstado,
  type TableroFodaGrupo,
  type TableroLado,
  type TableroLang,
  type TableroLabels5,
  type TableroMarca,
  type TableroTipo,
} from "./tablero";
import { cxLabels, cxTf, isNewSixLang, normLang, type Lang5 } from "./i18nLocal";

/* ------------------------------------------------------------------ */
/* Tamaños S / M / L / XL / Pantalla                                   */
/* ------------------------------------------------------------------ */

export type TableroSizePresetId = "s" | "m" | "l" | "xl" | "full";

export interface TableroSizePreset {
  id: TableroSizePresetId;
  w: number;
  h: number;
  label: TableroLabels5;
}

const SAME = (s: string): TableroLabels5 => ({ es: s, en: s, pt: s, fr: s, de: s });

export const TABLERO_SIZE_PRESETS: readonly TableroSizePreset[] = [
  { id: "s", w: 420, h: 300, label: SAME("S") },
  { id: "m", w: 600, h: 400, label: SAME("M") },
  { id: "l", w: 720, h: 460, label: SAME("L") },
  { id: "xl", w: 960, h: 620, label: SAME("XL") },
  { id: "full", w: 1280, h: 760, label: { es: "Pantalla", en: "Screen", pt: "Tela", fr: "Écran", de: "Bildschirm" } },
];

export function tableroSizePresetLabel(preset: TableroSizePreset, lang: string): string {
  return tableroLabel(preset.label, lang);
}

/** Preset que coincide exactamente con el tamaño actual (o null si es libre). */
export function tableroActiveSizePreset(size: { w: number; h: number }): TableroSizePresetId | null {
  const hit = TABLERO_SIZE_PRESETS.find((p) => p.w === size.w && p.h === size.h);
  return hit ? hit.id : null;
}

/* ------------------------------------------------------------------ */
/* Tamaño del texto de los ítems (%)                                  */
/* ------------------------------------------------------------------ */

/**
 * Siguiente valor de escala al pulsar A+ / A−: avanza/decrementa en
 * `TABLERO_TEXTO_ESCALA_PASO` (5 %), respeta 70..150 y parte de 100 (Auto).
 * Devuelve 100 cuando toca el valor automático (el llamador lo guarda como
 * `textoEscala` ausente).
 */
export function tableroPasoTextoEscala(current: number | undefined | null, delta: number): number {
  const cur = cleanTableroTextoEscala(current) ?? TABLERO_TEXTO_ESCALA_DEFECTO;
  const dir = delta < 0 ? -1 : 1;
  const next = cur + dir * TABLERO_TEXTO_ESCALA_PASO;
  return Math.max(TABLERO_TEXTO_ESCALA_MIN, Math.min(TABLERO_TEXTO_ESCALA_MAX, next));
}

/* ------------------------------------------------------------------ */
/* Ciclos de controles                                                 */
/* ------------------------------------------------------------------ */

/** Ciclo de marca de celda: undefined → si → parcial → no → na → undefined. */
export const TABLERO_MARCA_CICLO: readonly TableroMarca[] = ["si", "parcial", "no", "na"];

export function nextTableroMarca(current: TableroMarca | undefined | null): TableroMarca | undefined {
  if (!current) return TABLERO_MARCA_CICLO[0];
  const i = TABLERO_MARCA_CICLO.indexOf(current);
  if (i < 0) return TABLERO_MARCA_CICLO[0];
  return i + 1 < TABLERO_MARCA_CICLO.length ? TABLERO_MARCA_CICLO[i + 1] : undefined;
}

/** Símbolo visible de una marca; `undefined` = sin marca (punto neutro). */
export function tableroMarcaSimbolo(marca: TableroMarca | undefined | null): string {
  return marca ? TABLERO_MARCA_SIMBOLO[marca] : "·";
}

/** Ciclo de estado de checklist: pendiente → hecho → riesgo → bloqueado → pendiente. */
export const TABLERO_ESTADO_CICLO: readonly TableroEstado[] = ["pendiente", "hecho", "riesgo", "bloqueado"];

export function nextTableroEstado(current: TableroEstado | undefined | null): TableroEstado {
  const cur = current ?? "pendiente";
  const i = TABLERO_ESTADO_CICLO.indexOf(cur);
  return TABLERO_ESTADO_CICLO[(i + 1) % TABLERO_ESTADO_CICLO.length];
}

/** Pros ↔ contras. */
export function otherTableroLado(lado: TableroLado | undefined | null): TableroLado {
  return lado === "contra" ? "pro" : "contra";
}

/** Valida que un texto sea una receta conocida (para selects). */
export function asTableroTipo(v: unknown): TableroTipo | null {
  return typeof v === "string" && (TABLERO_TIPOS as readonly string[]).includes(v) ? (v as TableroTipo) : null;
}

/* ------------------------------------------------------------------ */
/* Parseo de entradas de celda / peso / valor                          */
/* ------------------------------------------------------------------ */

export type TableroTableInput = { kind: "empty" } | { kind: "number"; valor: number } | { kind: "text"; texto: string };

/**
 * Interpreta lo escrito en la celda de una `tabla`: vacío; número puro (con
 * coma o punto decimal) → `valor`; cualquier otra cosa → `texto`.
 */
export function parseTableroTableInput(raw: string): TableroTableInput {
  const t = String(raw ?? "").trim();
  if (!t) return { kind: "empty" };
  const normalized = t.replace(",", ".");
  if (/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    const n = Number(normalized);
    if (Number.isFinite(n)) return { kind: "number", valor: n };
  }
  return { kind: "text", texto: t };
}

export interface TableroDecisionValorParse {
  ok: boolean;
  /** null = campo vacío (borrar valor). Sólo válido cuando `ok` es true. */
  valor: number | null;
}

/** Valor de celda de `decision`: vacío → null; número acotado 0..10 (1 decimal). */
export function parseTableroDecisionValor(raw: string): TableroDecisionValorParse {
  const t = String(raw ?? "").trim().replace(",", ".");
  if (!t) return { ok: true, valor: null };
  if (!/^-?\d+(?:\.\d+)?$/.test(t)) return { ok: false, valor: null };
  const n = Number(t);
  if (!Number.isFinite(n)) return { ok: false, valor: null };
  const clamped = Math.max(0, Math.min(TABLERO_VALOR_MAX, n));
  return { ok: true, valor: Math.round(clamped * 10) / 10 };
}

export interface TableroPesoParse {
  ok: boolean;
  peso: number;
}

/** Peso de criterio (1..100, entero); vacío/inválido → `ok: false` y fallback. */
export function parseTableroPeso(raw: string, fallback: number = TABLERO_PESO_DEFECTO): TableroPesoParse {
  const t = String(raw ?? "").trim();
  if (!t) return { ok: false, peso: fallback };
  if (!/^-?\d+(?:[.,]\d+)?$/.test(t)) return { ok: false, peso: fallback };
  const n = Number(t.replace(",", "."));
  if (!Number.isFinite(n)) return { ok: false, peso: fallback };
  return { ok: true, peso: Math.round(Math.max(TABLERO_PESO_MIN, Math.min(TABLERO_PESO_MAX, n))) };
}

/* ------------------------------------------------------------------ */
/* Aplicación de cambios sobre el tablero                              */
/* ------------------------------------------------------------------ */

function celdaVacia(c: TableroCelda): boolean {
  return c.marca === undefined && c.valor === undefined && c.texto === undefined;
}

function celdaDe(t: Tablero, filaId: string, colId: string): TableroCelda {
  return t.filas.find((f) => f.id === filaId)?.celdas?.[colId] ?? {};
}

/** Texto visible en el input de texto de una celda de rejilla. */
export function tableroCellInputText(cell: TableroCelda | undefined | null): string {
  if (!cell) return "";
  if (typeof cell.texto === "string" && cell.texto) return cell.texto;
  if (typeof cell.valor === "number" && Number.isFinite(cell.valor)) return String(cell.valor);
  return "";
}

/** Pone o quita la marca de una celda conservando su texto/valor. */
export function tableroAplicarMarca(t: Tablero, filaId: string, colId: string, marca: TableroMarca | undefined): Tablero {
  if (!tableroEsRejilla(t.tipo) || t.tipo === "decision") return t;
  const fila = t.filas.find((f) => f.id === filaId);
  if (!fila || !t.columnas.some((c) => c.id === colId)) return t;
  const next: TableroCelda = { ...celdaDe(t, filaId, colId) };
  if (marca) next.marca = marca;
  else delete next.marca;
  return tableroSetCelda(t, filaId, colId, celdaVacia(next) ? null : next);
}

/** Avanza la marca de una celda en el ciclo undefined → si → parcial → no → na → undefined. */
export function tableroCiclarMarca(t: Tablero, filaId: string, colId: string): Tablero {
  if (t.tipo !== "comparador" && t.tipo !== "tabla") return t;
  const fila = t.filas.find((f) => f.id === filaId);
  if (!fila) return t;
  const cur = fila.celdas?.[colId]?.marca;
  return tableroAplicarMarca(t, filaId, colId, nextTableroMarca(cur));
}

/**
 * Escribe el texto de una celda de `comparador` o `tabla`.
 *  - `comparador`: siempre `texto`.
 *  - `tabla`: número puro → `valor` (limpia `texto`); resto → `texto` (limpia `valor`).
 * Conserva la marca existente. Si la celda queda vacía, la elimina.
 */
export function tableroAplicarCellText(t: Tablero, filaId: string, colId: string, raw: string): Tablero {
  if (t.tipo !== "comparador" && t.tipo !== "tabla") return t;
  const fila = t.filas.find((f) => f.id === filaId);
  if (!fila || !t.columnas.some((c) => c.id === colId)) return t;
  const next: TableroCelda = { ...celdaDe(t, filaId, colId) };
  delete next.texto;
  delete next.valor;
  if (t.tipo === "comparador") {
    const texto = String(raw ?? "").slice(0, TABLERO_MAX_CELDA_TEXTO);
    if (texto.trim()) next.texto = texto;
  } else {
    const parsed = parseTableroTableInput(raw);
    if (parsed.kind === "number") next.valor = parsed.valor;
    else if (parsed.kind === "text") next.texto = parsed.texto.slice(0, TABLERO_MAX_CELDA_TEXTO);
  }
  return tableroSetCelda(t, filaId, colId, celdaVacia(next) ? null : next);
}

/** Texto del input numérico de una celda de `decision` (vacío si no hay valor). */
export function tableroDecisionInputText(cell: TableroCelda | undefined | null): string {
  return cell && typeof cell.valor === "number" && Number.isFinite(cell.valor) ? String(cell.valor) : "";
}

/** Aplica lo escrito en el input de valor de `decision` (vacío borra; inválido no toca). */
export function tableroAplicarDecisionValor(t: Tablero, filaId: string, colId: string, raw: string): Tablero {
  if (t.tipo !== "decision") return t;
  const fila = t.filas.find((f) => f.id === filaId);
  if (!fila || !t.columnas.some((c) => c.id === colId)) return t;
  const parsed = parseTableroDecisionValor(raw);
  if (!parsed.ok) return t;
  if (parsed.valor === null) return tableroSetCelda(t, filaId, colId, null);
  return tableroSetCelda(t, filaId, colId, { valor: parsed.valor });
}

/** Aplica el peso de un criterio de `decision` (vacío/inválido no toca). */
export function tableroAplicarPeso(t: Tablero, filaId: string, raw: string): Tablero {
  if (t.tipo !== "decision") return t;
  const parsed = parseTableroPeso(raw, TABLERO_PESO_DEFECTO);
  if (!parsed.ok) return t;
  return tableroUpdateFila(t, filaId, { peso: parsed.peso });
}

/** Texto visible del peso de una fila de `decision`. */
export function tableroPesoInputText(peso: number | undefined): string {
  return typeof peso === "number" && Number.isFinite(peso) ? String(peso) : String(TABLERO_PESO_DEFECTO);
}

/* ------------------------------------------------------------------ */
/* Inicialización rápida y galería                                     */
/* ------------------------------------------------------------------ */

/**
 * Tablero inicial de una receta rápida: usa el ejemplo curado (`defaultTablero`)
 * y sólo siembra columnas con los hijos del nodo cuando hay ≥2 semillas
 * (en comparador/decision; el resto de recetas lo ignora).
 */
export function tableroQuickInit(tipo: TableroTipo, seeds: string[] = [], lang?: string): Tablero {
  const clean = (Array.isArray(seeds) ? seeds : [])
    .map((s) => String(s ?? "").trim())
    .filter(Boolean);
  return defaultTablero(tipo, clean.length >= 2 ? clean : [], lang);
}

/** Orden de tarjetas de la galería de recetas. */
export function tableroGalleryOrder(): readonly TableroTipo[] {
  return TABLERO_TIPOS;
}

/**
 * Valor visible de un input controlado: borrador local mientras se edita
 * (conserva espacios intermedios que `cleanTablero` recortaría) y, si no hay
 * borrador, el valor saneado del store.
 */
export function tableroDraftValue(drafts: Record<string, string>, key: string, fallback: string): string {
  return Object.prototype.hasOwnProperty.call(drafts, key) ? drafts[key] : fallback;
}

/** Clave de coalescencia estable para el historial (Deshacer). */
export function tableroCoalesceKey(action: string, ...parts: Array<string | number>): string {
  return ["tboard", action, ...parts.map((p) => String(p))].join(":");
}

/* ------------------------------------------------------------------ */
/* Avisos / estructura para la barra de estado                         */
/* ------------------------------------------------------------------ */

export function tableroMarcaResumen(lang: string): string {
  return (TABLERO_MARCAS as readonly TableroMarca[])
    .map((m) => `${TABLERO_MARCA_SIMBOLO[m]} ${tableroLabel(TABLERO_MARCA_LABELS[m], lang)}`)
    .join(" · ");
}

/** Estados disponibles en el aria-label del botón de estado de checklist. */
export function tableroEstadosOrden(): readonly TableroEstado[] {
  return TABLERO_ESTADOS;
}

/** Lados disponibles en pros/contras. */
export function tableroLadosOrden(): readonly TableroLado[] {
  return TABLERO_LADOS;
}

/** Cuadrantes FODA en orden de lectura. */
export function tableroFodaOrden(): readonly TableroFodaGrupo[] {
  return TABLERO_FODA_GRUPOS;
}

export function tableroEstadoSimbolo(estado: TableroEstado | undefined | null): string {
  return TABLERO_ESTADO_SIMBOLO[estado ?? "pendiente"] ?? "○";
}

export function tableroAcabadoDe(t: Tablero): TableroAcabado {
  return t.acabado ?? "vivo";
}

/* ------------------------------------------------------------------ */
/* Esquema de texto: pista de formato                                  */
/* ------------------------------------------------------------------ */

/** Pista breve del formato de texto según la receta. */
export function tableroEsquemaHint(tipo: TableroTipo, lang: string): string {
  const corner = tableroLabel(TABLERO_UI_LABELS.corner, lang);
  if (tipo === "pros") return "+ texto | nota\n- texto | nota\nVeredicto: conclusión breve";
  if (tipo === "foda") return "F: texto | nota\nD: texto | nota\nO: texto | nota\nA: texto | nota";
  if (tipo === "checklist") return "[x] hecho | nota\n[ ] pendiente | nota\n[!] riesgo | nota\n[b] bloqueado | nota";
  if (tipo === "comparador") return `${corner} | Opción A | Opción B\nPrecio | $0 | $12\nEnvío | ✓ | ✗`;
  if (tipo === "decision") return `${corner} (30) | 8 | 6\n${corner} (20) | 7 | 9`;
  return `${corner} | Opción A | Opción B\nMiembros | 1 | 10\nPrecio | 0 | 9`;
}

/* ------------------------------------------------------------------ */
/* Prompt de IA (texto para pegar en cualquier chat)                   */
/* ------------------------------------------------------------------ */

/** Ejemplo JSON mínimo y válido para cada receta (se incrusta en el prompt). */
export function tableroPromptExample(tipo: TableroTipo): Record<string, unknown> {
  if (tipo === "pros") {
    return {
      tipo: "pros",
      columnas: [],
      filas: [
        { id: "r1", texto: "Idea a favor", nota: "Detalle breve", lado: "pro" },
        { id: "r2", texto: "Idea en contra", nota: "Detalle breve", lado: "contra" },
      ],
      veredicto: "Conclusión breve",
      acabado: "vivo",
    };
  }
  if (tipo === "foda") {
    return {
      tipo: "foda",
      columnas: [],
      filas: [
        { id: "r1", texto: "Fortaleza", nota: "", grupo: "f" },
        { id: "r2", texto: "Debilidad", nota: "", grupo: "d" },
        { id: "r3", texto: "Oportunidad", nota: "", grupo: "o" },
        { id: "r4", texto: "Amenaza", nota: "", grupo: "a" },
      ],
      acabado: "vivo",
    };
  }
  if (tipo === "checklist") {
    return {
      tipo: "checklist",
      columnas: [],
      filas: [
        { id: "r1", texto: "Tarea hecha", nota: "", estado: "hecho" },
        { id: "r2", texto: "Tarea pendiente", nota: "", estado: "pendiente" },
        { id: "r3", texto: "Tarea en riesgo", nota: "", estado: "riesgo" },
        { id: "r4", texto: "Tarea bloqueada", nota: "", estado: "bloqueado" },
      ],
      acabado: "vivo",
    };
  }
  if (tipo === "comparador") {
    return {
      tipo: "comparador",
      columnas: [
        { id: "c1", texto: "Opción A" },
        { id: "c2", texto: "Opción B" },
      ],
      filas: [
        { id: "r1", texto: "Criterio 1", celdas: { c1: { marca: "si" }, c2: { marca: "no" } } },
        { id: "r2", texto: "Criterio 2", celdas: { c1: { marca: "parcial", texto: "Con matiz" }, c2: { texto: "Texto breve" } } },
      ],
      acabado: "vivo",
    };
  }
  if (tipo === "decision") {
    return {
      tipo: "decision",
      columnas: [
        { id: "c1", texto: "Opción A" },
        { id: "c2", texto: "Opción B" },
      ],
      filas: [
        { id: "r1", texto: "Criterio 1", peso: 30, celdas: { c1: { valor: 8 }, c2: { valor: 6 } } },
        { id: "r2", texto: "Criterio 2", peso: 20, celdas: { c1: { valor: 7 }, c2: { valor: 9 } } },
      ],
      veredicto: "Conclusión breve",
      acabado: "vivo",
    };
  }
  return {
    tipo: "tabla",
    columnas: [
      { id: "c1", texto: "Opción A" },
      { id: "c2", texto: "Opción B" },
    ],
    filas: [
      { id: "r1", texto: "Atributo", celdas: { c1: { texto: "Texto breve" }, c2: { texto: "Texto breve" } } },
      { id: "r2", texto: "Incluye", celdas: { c1: { marca: "si" }, c2: { marca: "no" } } },
      { id: "r3", texto: "Cantidad", celdas: { c1: { valor: 3 }, c2: { valor: 5 } } },
    ],
    totales: true,
    acabado: "vivo",
  };
}

interface PromptCopy {
  recipe: (name: string, title: string) => string;
  untitled: string;
  intro: string;
  rulesHead: string;
  tipo: (tipo: string) => string;
  limits: (filas: number, columnas: number, texto: number) => string;
  ids: string;
  acabado: string;
  perTipo: Record<TableroTipo, string>;
  notJson: string;
}

const PROMPT_COPY: Record<Lang5, PromptCopy> = {
  es: {
    recipe: (name, title) => `Receta: "${name}". Nodo: "${title}".`,
    untitled: "Nodo sin título",
    intro: "Completa este tablero analítico de Enramada con datos concretos y breves.",
    rulesHead: "Reglas:",
    tipo: (tipo) => `"tipo" debe ser "${tipo}".`,
    limits: (filas, columnas, texto) => `Máximo ${filas} filas y ${columnas} columnas; textos de hasta ${texto} caracteres.`,
    ids: 'Usa ids únicos y simples ("c1", "c2"… para columnas; "r1", "r2"… para filas).',
    acabado: '"acabado" es "vivo" o "sobrio" (opcional).',
    perTipo: {
      pros: 'Cada fila usa "lado": "pro" o "contra"; "nota" es opcional. "veredicto" es una conclusión breve opcional.',
      foda: 'Cada fila usa "grupo": "f" (fortalezas), "d" (debilidades), "o" (oportunidades) o "a" (amenazas); "nota" es opcional.',
      comparador:
        'Cada fila tiene "celdas" por id de columna; cada celda acepta "marca" ("si", "no", "parcial", "na") y/o "texto" breve. "nota" es opcional.',
      decision:
        'Cada fila tiene "peso" (entero 1..100) y "celdas" por id de columna con "valor" numérico de 0 a 10. "veredicto" es opcional.',
      tabla:
        'Cada fila tiene "celdas" por id de columna; cada celda acepta "texto", "marca" ("si", "no", "parcial", "na") o "valor" numérico. "totales": true muestra la suma.',
      checklist: 'Cada fila usa "estado": "pendiente", "hecho", "riesgo" o "bloqueado"; "nota" es opcional.',
    },
    notJson: "Responde SOLO con el objeto JSON, sin markdown ni comentarios.",
  },
  en: {
    recipe: (name, title) => `Recipe: "${name}". Node: "${title}".`,
    untitled: "Untitled node",
    intro: "Fill in this Enramada analytical board with concrete, concise data.",
    rulesHead: "Rules:",
    tipo: (tipo) => `"tipo" must be "${tipo}".`,
    limits: (filas, columnas, texto) => `At most ${filas} rows and ${columnas} columns; texts up to ${texto} characters.`,
    ids: 'Use simple unique ids ("c1", "c2"… for columns; "r1", "r2"… for rows).',
    acabado: '"acabado" is "vivo" or "sobrio" (optional).',
    perTipo: {
      pros: 'Each row uses "lado": "pro" or "contra"; "nota" is optional. "veredicto" is an optional short conclusion.',
      foda: 'Each row uses "grupo": "f" (strengths), "d" (weaknesses), "o" (opportunities) or "a" (threats); "nota" is optional.',
      comparador:
        'Each row has "celdas" keyed by column id; each cell accepts "marca" ("si", "no", "parcial", "na") and/or a short "texto". "nota" is optional.',
      decision: 'Each row has "peso" (integer 1..100) and "celdas" keyed by column id with a numeric "valor" from 0 to 10. "veredicto" is optional.',
      tabla:
        'Each row has "celdas" keyed by column id; each cell accepts "texto", "marca" ("si", "no", "parcial", "na") or a numeric "valor". "totales": true shows the sum.',
      checklist: 'Each row uses "estado": "pendiente", "hecho", "riesgo" or "bloqueado"; "nota" is optional.',
    },
    notJson: "Reply with the JSON object ONLY, no markdown or comments.",
  },
  pt: {
    recipe: (name, title) => `Receita: "${name}". Nó: "${title}".`,
    untitled: "Nó sem título",
    intro: "Complete este painel analítico do Enramada com dados concretos e breves.",
    rulesHead: "Regras:",
    tipo: (tipo) => `"tipo" deve ser "${tipo}".`,
    limits: (filas, columnas, texto) => `No máximo ${filas} linhas e ${columnas} colunas; textos de até ${texto} caracteres.`,
    ids: 'Use ids únicos e simples ("c1", "c2"… para colunas; "r1", "r2"… para linhas).',
    acabado: '"acabado" é "vivo" ou "sobrio" (opcional).',
    perTipo: {
      pros: 'Cada linha usa "lado": "pro" ou "contra"; "nota" é opcional. "veredicto" é uma conclusão breve opcional.',
      foda: 'Cada linha usa "grupo": "f" (forças), "d" (fraquezas), "o" (oportunidades) ou "a" (ameaças); "nota" é opcional.',
      comparador:
        'Cada linha tem "celdas" por id de coluna; cada célula aceita "marca" ("si", "no", "parcial", "na") e/ou "texto" breve. "nota" é opcional.',
      decision:
        'Cada linha tem "peso" (inteiro 1..100) e "celdas" por id de coluna com "valor" numérico de 0 a 10. "veredicto" é opcional.',
      tabla:
        'Cada linha tem "celdas" por id de coluna; cada célula aceita "texto", "marca" ("si", "no", "parcial", "na") ou "valor" numérico. "totales": true mostra a soma.',
      checklist: 'Cada linha usa "estado": "pendiente", "hecho", "riesgo" ou "bloqueado"; "nota" é opcional.',
    },
    notJson: "Responda SOMENTE com o objeto JSON, sem markdown nem comentários.",
  },
  fr: {
    recipe: (name, title) => `Recette : « ${name} ». Nœud : « ${title} ».`,
    untitled: "Nœud sans titre",
    intro: "Complétez ce tableau analytique Enramada avec des données concrètes et brèves.",
    rulesHead: "Règles :",
    tipo: (tipo) => `"tipo" doit être "${tipo}".`,
    limits: (filas, columnas, texto) => `Au plus ${filas} lignes et ${columnas} colonnes ; textes de ${texto} caractères maximum.`,
    ids: 'Utilisez des ids simples et uniques ("c1", "c2"… pour les colonnes ; "r1", "r2"… pour les lignes).',
    acabado: '"acabado" vaut "vivo" ou "sobrio" (facultatif).',
    perTipo: {
      pros: 'Chaque ligne utilise "lado" : "pro" ou "contra" ; "nota" est facultatif. "veredicto" est une conclusion brève facultative.',
      foda: 'Chaque ligne utilise "grupo" : "f" (forces), "d" (faiblesses), "o" (opportunités) ou "a" (menaces) ; "nota" est facultatif.',
      comparador:
        'Chaque ligne a "celdas" indexées par id de colonne ; chaque cellule accepte "marca" ("si", "no", "parcial", "na") et/ou un court "texto". "nota" est facultatif.',
      decision:
        'Chaque ligne a "peso" (entier 1..100) et "celdas" indexées par id de colonne avec un "valor" numérique de 0 à 10. "veredicto" est facultatif.',
      tabla:
        'Chaque ligne a "celdas" indexées par id de colonne ; chaque cellule accepte "texto", "marca" ("si", "no", "parcial", "na") ou un "valor" numérique. "totales": true affiche la somme.',
      checklist: 'Chaque ligne utilise "estado" : "pendiente", "hecho", "riesgo" ou "bloqueado" ; "nota" est facultatif.',
    },
    notJson: "Répondez UNIQUEMENT avec l'objet JSON, sans markdown ni commentaires.",
  },
  de: {
    recipe: (name, title) => `Rezept: "${name}". Knoten: "${title}".`,
    untitled: "Knoten ohne Titel",
    intro: "Fülle dieses analytische Enramada-Board mit konkreten, kurzen Daten.",
    rulesHead: "Regeln:",
    tipo: (tipo) => `"tipo" muss "${tipo}" sein.`,
    limits: (filas, columnas, texto) => `Höchstens ${filas} Zeilen und ${columnas} Spalten; Texte bis ${texto} Zeichen.`,
    ids: 'Nutze einfache, eindeutige ids ("c1", "c2"… für Spalten; "r1", "r2"… für Zeilen).',
    acabado: '"acabado" ist "vivo" oder "sobrio" (optional).',
    perTipo: {
      pros: 'Jede Zeile nutzt "lado": "pro" oder "contra"; "nota" ist optional. "veredicto" ist eine optionale kurze Schlussfolgerung.',
      foda: 'Jede Zeile nutzt "grupo": "f" (Stärken), "d" (Schwächen), "o" (Chancen) oder "a" (Risiken); "nota" ist optional.',
      comparador:
        'Jede Zeile hat "celdas" nach Spalten-id; jede Zelle akzeptiert "marca" ("si", "no", "parcial", "na") und/oder kurzen "texto". "nota" ist optional.',
      decision: 'Jede Zeile hat "peso" (Ganzzahl 1..100) und "celdas" nach Spalten-id mit numerischem "valor" von 0 bis 10. "veredicto" ist optional.',
      tabla:
        'Jede Zeile hat "celdas" nach Spalten-id; jede Zelle akzeptiert "texto", "marca" ("si", "no", "parcial", "na") oder numerischen "valor". "totales": true zeigt die Summe.',
      checklist: 'Jede Zeile nutzt "estado": "pendiente", "hecho", "riesgo" oder "bloqueado"; "nota" ist optional.',
    },
    notJson: "Antworte NUR mit dem JSON-Objekt, ohne Markdown oder Kommentare.",
  },
};

/** Prompt listo para pegar en cualquier chat de IA y obtener un Tablero JSON. */
function promptCopyOf(lang: TableroLang | string): PromptCopy {
  const n = normLang(typeof lang === "string" ? lang : undefined);
  if (!isNewSixLang(n)) return PROMPT_COPY[n];
  const base = cxLabels(PROMPT_COPY, n);
  return {
    ...base,
    recipe: (name, title) =>
      cxTf(n, 'Receta: "{name}". Nodo: "{title}".', 'Recipe: "{name}". Node: "{title}".', { name, title }, 'Receita: "{name}". Nó: "{title}".', 'Recette : « {name} ». Nœud : « {title} ».', 'Rezept: "{name}". Knoten: "{title}".'),
    tipo: (tipo) =>
      cxTf(n, '"tipo" debe ser "{tipo}".', '"tipo" must be "{tipo}".', { tipo }, '"tipo" deve ser "{tipo}".', '"tipo" doit être "{tipo}".', '"tipo" muss "{tipo}" sein.'),
    limits: (filas, columnas, texto) =>
      cxTf(n, "Máximo {filas} filas y {columnas} columnas; textos de hasta {texto} caracteres.", "At most {filas} rows and {columnas} columns; texts up to {texto} characters.", { filas, columnas, texto }, "No máximo {filas} linhas e {columnas} colunas; textos de até {texto} caracteres.", "Au plus {filas} lignes et {columnas} colonnes ; textes de {texto} caractères maximum.", "Höchstens {filas} Zeilen und {columnas} Spalten; Texte bis {texto} Zeichen."),
  };
}

export function buildTableroAiPrompt(tipo: TableroTipo, lang: TableroLang | string, nodeTitle?: string): string {
  const copy = promptCopyOf(lang);
  const recipe = tableroLabel(TABLERO_LABELS[tipo], normLang(typeof lang === "string" ? lang : undefined));
  const title = (nodeTitle ?? "").trim() || copy.untitled;
  const example = JSON.stringify(tableroPromptExample(tipo), null, 2);
  return [
    copy.intro,
    copy.recipe(recipe, title),
    copy.notJson,
    "",
    "```json",
    example,
    "```",
    "",
    copy.rulesHead,
    `- ${copy.tipo(tipo)}`,
    `- ${copy.limits(TABLERO_MAX_FILAS, TABLERO_MAX_COLUMNAS, TABLERO_MAX_TEXTO)}`,
    `- ${copy.perTipo[tipo]}`,
    `- ${copy.ids}`,
    `- ${copy.acabado}`,
  ].join("\n");
}
