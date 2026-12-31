





















export const TABLERO_TIPOS = ["pros", "foda", "comparador", "decision", "tabla", "checklist"] as const;
export type TableroTipo = (typeof TABLERO_TIPOS)[number];

export const TABLERO_MARCAS = ["si", "no", "parcial", "na"] as const;
export type TableroMarca = (typeof TABLERO_MARCAS)[number];

export const TABLERO_ESTADOS = ["pendiente", "hecho", "riesgo", "bloqueado"] as const;
export type TableroEstado = (typeof TABLERO_ESTADOS)[number];

export const TABLERO_FODA_GRUPOS = ["f", "d", "o", "a"] as const;
export type TableroFodaGrupo = (typeof TABLERO_FODA_GRUPOS)[number];

export const TABLERO_LADOS = ["pro", "contra"] as const;
export type TableroLado = (typeof TABLERO_LADOS)[number];

export const TABLERO_ACABADOS = ["vivo", "sobrio"] as const;
export type TableroAcabado = (typeof TABLERO_ACABADOS)[number];

export interface TableroCelda {
  marca?: TableroMarca;
  valor?: number;
  texto?: string;
}

export interface TableroColumna {
  id: string;
  texto: string;
}

export interface TableroFila {
  id: string;
  texto: string;
  nota?: string;
  /** Sólo `decision`: peso del criterio (1..100; por defecto 10). */
  peso?: number;
  /** Sólo `pros`: a favor o en contra. */
  lado?: TableroLado;
  /** Sólo `foda`: cuadrante. */
  grupo?: TableroFodaGrupo;
  /** Sólo `checklist`: estado de la tarea. */
  estado?: TableroEstado;
  /** Sólo recetas de rejilla: celdas por id de columna. */
  celdas?: Record<string, TableroCelda>;
}

export interface Tablero {
  tipo: TableroTipo;
  columnas: TableroColumna[];
  filas: TableroFila[];
  /** Conclusión breve (pros/contras y decisión); opcional. */
  veredicto?: string;
  /** Sólo `tabla`: muestra la fila de totales numéricos. */
  totales?: boolean;
  acabado?: TableroAcabado;
  /** Escala del texto de los ítems en % (entero 70..150); ausente o 100 = automático (diseño actual). */
  textoEscala?: number;
  /** Tamaño lógico guardado; ausente = default por rol. */
  w?: number;
  h?: number;
}

export const TABLERO_MAX_FILAS = 24;
export const TABLERO_MAX_COLUMNAS = 10;
export const TABLERO_MAX_TEXTO = 120;
export const TABLERO_MAX_NOTA = 160;
export const TABLERO_MAX_CELDA_TEXTO = 80;
export const TABLERO_MAX_VEREDICTO = 200;
export const TABLERO_PESO_DEFECTO = 10;
export const TABLERO_PESO_MIN = 1;
export const TABLERO_PESO_MAX = 100;
export const TABLERO_VALOR_MAX = 10;
/** Tope numérico de celdas en recetas de tabla (precios, cantidades, etc.). */
export const TABLERO_VALOR_TABLA_MAX = 50000;

/** Escala del texto de los ítems (porcentaje entero): 100 = automático (diseño actual). */
export const TABLERO_TEXTO_ESCALA_DEFECTO = 100;
export const TABLERO_TEXTO_ESCALA_MIN = 70;
export const TABLERO_TEXTO_ESCALA_MAX = 150;
export const TABLERO_TEXTO_ESCALA_PASO = 5;

export const TABLERO_W = 720;
export const TABLERO_H = 460;
export const TABLERO_ROOT_W = 780;
export const TABLERO_ROOT_H = 500;
export const TABLERO_MIN_W = 320;
export const TABLERO_MIN_H = 200;
export const TABLERO_MAX_W = 1600;
export const TABLERO_MAX_H = 1100;

/** ¿La receta usa columnas (rejilla elementos × criterios/atributos)? */
export function tableroEsRejilla(tipo: TableroTipo): boolean {
  return tipo === "comparador" || tipo === "decision" || tipo === "tabla";
}

export function isTableroTipo(v: unknown): v is TableroTipo {
  return typeof v === "string" && (TABLERO_TIPOS as readonly string[]).includes(v);
}

export function isTableroMarca(v: unknown): v is TableroMarca {
  return typeof v === "string" && (TABLERO_MARCAS as readonly string[]).includes(v);
}

export function isTableroEstado(v: unknown): v is TableroEstado {
  return typeof v === "string" && (TABLERO_ESTADOS as readonly string[]).includes(v);
}

export function isTableroFodaGrupo(v: unknown): v is TableroFodaGrupo {
  return typeof v === "string" && (TABLERO_FODA_GRUPOS as readonly string[]).includes(v);
}

export function isTableroLado(v: unknown): v is TableroLado {
  return typeof v === "string" && (TABLERO_LADOS as readonly string[]).includes(v);
}

export function isTableroAcabado(v: unknown): v is TableroAcabado {
  return typeof v === "string" && (TABLERO_ACABADOS as readonly string[]).includes(v);
}

/* ------------------------------------------------------------------ */
/* Etiquetas localizadas (es/en/pt-BR/fr-FR/de-DE)                     */
/* ------------------------------------------------------------------ */

import { cxPick, type Lang } from "./i18nLocal";
import { localizarTableroEjemplo } from "./tableroEjemplosI18n";

export type TableroLang = Lang;

export interface TableroLabels5 {
  es: string;
  en: string;
  pt: string;
  fr: string;
  de: string;
}

export const TABLERO_LABELS: Record<TableroTipo, TableroLabels5> = {
  pros: { es: "Pros y contras", en: "Pros & cons", pt: "Prós e contras", fr: "Pour et contre", de: "Pro & Contra" },
  foda: { es: "FODA", en: "SWOT", pt: "FOFA", fr: "FFOM", de: "SWOT" },
  comparador: { es: "Comparador", en: "Comparison", pt: "Comparador", fr: "Comparateur", de: "Vergleich" },
  decision: { es: "Decisión ponderada", en: "Weighted decision", pt: "Decisão ponderada", fr: "Décision pondérée", de: "Gewichtete Entscheidung" },
  tabla: { es: "Tabla de características", en: "Feature table", pt: "Tabela de características", fr: "Tableau de caractéristiques", de: "Merkmaltabelle" },
  checklist: { es: "Checklist", en: "Checklist", pt: "Checklist", fr: "Checklist", de: "Checkliste" },
};

export const TABLERO_DESCS: Record<TableroTipo, TableroLabels5> = {
  pros: {
    es: "Argumentos a favor y en contra con un veredicto breve.",
    en: "Arguments for and against with a short verdict.",
    pt: "Argumentos a favor e contra com um veredicto breve.",
    fr: "Arguments pour et contre avec un court verdict.",
    de: "Argumente dafür und dagegen mit kurzem Fazit.",
  },
  foda: {
    es: "Cuatro cuadrantes: fortalezas, debilidades, oportunidades y amenazas.",
    en: "Four quadrants: strengths, weaknesses, opportunities and threats.",
    pt: "Quatro quadrantes: forças, fraquezas, oportunidades e ameaças.",
    fr: "Quatre quadrants : forces, faiblesses, opportunités et menaces.",
    de: "Vier Quadranten: Stärken, Schwächen, Chancen und Risiken.",
  },
  comparador: {
    es: "Varios elementos frente a criterios, con marcas ✓ ✗ ~ y notas por celda.",
    en: "Several options against criteria, with ✓ ✗ ~ marks and notes per cell.",
    pt: "Várias opções contra critérios, com marcas ✓ ✗ ~ e notas por célula.",
    fr: "Plusieurs options face à des critères, avec marques ✓ ✗ ~ et notes par cellule.",
    de: "Mehrere Optionen gegen Kriterien, mit ✓ ✗ ~ Marken und Notiz pro Zelle.",
  },
  decision: {
    es: "Criterios con peso, puntaje por opción y ganador calculado en vivo.",
    en: "Weighted criteria, scores per option and a live-calculated winner.",
    pt: "Critérios com peso, pontuação por opção e vencedor calculado ao vivo.",
    fr: "Critères pondérés, score par option et gagnant calculé en direct.",
    de: "Gewichtete Kriterien, Punkte pro Option und live berechneter Sieger.",
  },
  tabla: {
    es: "Características o valores por elemento, con marcas, números y totales.",
    en: "Features or values per item, with marks, numbers and totals.",
    pt: "Características ou valores por item, com marcas, números e totais.",
    fr: "Caractéristiques ou valeurs par élément, avec marques, nombres et totaux.",
    de: "Merkmale oder Werte pro Element, mit Marken, Zahlen und Summen.",
  },
  checklist: {
    es: "Lista de verificación con estado por fila y progreso.",
    en: "Checklist with per-row status and progress.",
    pt: "Lista de verificação com status por linha e progresso.",
    fr: "Liste de vérification avec statut par ligne et progression.",
    de: "Checkliste mit Status pro Zeile und Fortschritt.",
  },
};

export const TABLERO_MARCA_SIMBOLO: Record<TableroMarca, string> = {
  si: "✓",
  no: "✗",
  parcial: "~",
  na: "–",
};

export const TABLERO_MARCA_LABELS: Record<TableroMarca, TableroLabels5> = {
  si: { es: "Sí", en: "Yes", pt: "Sim", fr: "Oui", de: "Ja" },
  no: { es: "No", en: "No", pt: "Não", fr: "Non", de: "Nein" },
  parcial: { es: "Parcial", en: "Partial", pt: "Parcial", fr: "Partiel", de: "Teilweise" },
  na: { es: "No aplica", en: "N/A", pt: "Não se aplica", fr: "Sans objet", de: "Entfällt" },
};

export const TABLERO_ESTADO_SIMBOLO: Record<TableroEstado, string> = {
  hecho: "✓",
  pendiente: "○",
  riesgo: "!",
  bloqueado: "⊘",
};

export const TABLERO_ESTADO_LABELS: Record<TableroEstado, TableroLabels5> = {
  hecho: { es: "Hecho", en: "Done", pt: "Feito", fr: "Fait", de: "Erledigt" },
  pendiente: { es: "Pendiente", en: "To do", pt: "Pendente", fr: "À faire", de: "Offen" },
  riesgo: { es: "En riesgo", en: "At risk", pt: "Em risco", fr: "À risque", de: "Gefährdet" },
  bloqueado: { es: "Bloqueado", en: "Blocked", pt: "Bloqueado", fr: "Bloqué", de: "Blockiert" },
};

export const TABLERO_FODA_LABELS: Record<TableroFodaGrupo, TableroLabels5> = {
  f: { es: "Fortalezas", en: "Strengths", pt: "Forças", fr: "Forces", de: "Stärken" },
  d: { es: "Debilidades", en: "Weaknesses", pt: "Fraquezas", fr: "Faiblesses", de: "Schwächen" },
  o: { es: "Oportunidades", en: "Opportunities", pt: "Oportunidades", fr: "Opportunités", de: "Chancen" },
  a: { es: "Amenazas", en: "Threats", pt: "Ameaças", fr: "Menaces", de: "Risiken" },
};

export const TABLERO_LADO_LABELS: Record<TableroLado, TableroLabels5> = {
  pro: { es: "Pros", en: "Pros", pt: "Prós", fr: "Pour", de: "Dafür" },
  contra: { es: "Contras", en: "Cons", pt: "Contras", fr: "Contre", de: "Dagegen" },
};

export const TABLERO_UI_LABELS = {
  badge: "TABLERO",
  corner: { es: "Criterio", en: "Criterion", pt: "Critério", fr: "Critère", de: "Kriterium" },
  total: { es: "Total", en: "Total", pt: "Total", fr: "Total", de: "Summe" },
  weight: { es: "Peso", en: "Weight", pt: "Peso", fr: "Poids", de: "Gewicht" },
  winner: { es: "Ganador", en: "Winner", pt: "Vencedor", fr: "Gagnant", de: "Sieger" },
  progress: { es: "Avance", en: "Progress", pt: "Progresso", fr: "Avancement", de: "Fortschritt" },
  verdict: { es: "Veredicto", en: "Verdict", pt: "Veredicto", fr: "Verdict", de: "Fazit" },
  empty: {
    es: "Añade filas y criterios en la Ficha",
    en: "Add rows and criteria in the Inspector",
    pt: "Adicione linhas e critérios no Inspetor",
    fr: "Ajoutez des lignes et des critères dans l'Inspecteur",
    de: "Zeilen und Kriterien im Inspektor hinzufügen",
  },
} as const;

export function tableroLabel(labels: TableroLabels5, lang: string): string {
  return cxPick<string>(labels, lang);
}

/* ------------------------------------------------------------------ */
/* Saneamiento y tamaños                                               */
/* ------------------------------------------------------------------ */

function finiteOr(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Mapa sin prototipo para ids arbitrarios (evita `__proto__`/`constructor`). */
function emptyMap<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

/** Lee una celda por id aunque el mapa venga de JSON con claves reservadas. */
function celdaDe(fila: TableroFila | null | undefined, colId: string): TableroCelda | undefined {
  const map = fila?.celdas;
  if (!map || typeof map !== "object") return undefined;
  return Object.prototype.hasOwnProperty.call(map, colId) ? map[colId] : undefined;
}

function cleanStr(raw: unknown, max: number): string {
  if (typeof raw !== "string" && typeof raw !== "number") return "";
  return String(raw).replace(/\s+/g, " ").trim().slice(0, max).trim();
}

export function clampTableroSize(w: number, h: number): { w: number; h: number } {
  return {
    w: typeof w === "number" && Number.isFinite(w) ? Math.round(clamp(w, TABLERO_MIN_W, TABLERO_MAX_W)) : TABLERO_W,
    h: typeof h === "number" && Number.isFinite(h) ? Math.round(clamp(h, TABLERO_MIN_H, TABLERO_MAX_H)) : TABLERO_H,
  };
}

/**
 * Normaliza la escala del texto de los ítems: entero 70..150 (%). Ausente,
 * inválida o 100 → `undefined` (automático, igual que el diseño clásico).
 */
export function cleanTableroTextoEscala(v: unknown): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) return undefined;
  const n = Math.round(clamp(v, TABLERO_TEXTO_ESCALA_MIN, TABLERO_TEXTO_ESCALA_MAX));
  return n === TABLERO_TEXTO_ESCALA_DEFECTO ? undefined : n;
}

/** Escala efectiva del texto de los ítems en % (70..150; ausente/inválida → 100). */
export function tableroTextoEscalaDe(t: Tablero | null | undefined): number {
  const raw = t && typeof t === "object" ? (t as Tablero).textoEscala : undefined;
  return cleanTableroTextoEscala(raw) ?? TABLERO_TEXTO_ESCALA_DEFECTO;
}

/** Factor multiplicador del texto de los ítems (0.7..1.5; 1 = diseño clásico). */
export function tableroTextoFactor(t: Tablero | null | undefined): number {
  return tableroTextoEscalaDe(t) / 100;
}

/** Fija la escala del texto de los ítems (o vuelve a Auto con `null`/100); devuelve un Tablero saneado. */
export function tableroSetTextoEscala(t: Tablero, escala: number | null): Tablero {
  if (!t || typeof t !== "object") return t;
  const next = cleanTableroTextoEscala(escala);
  const prev = cleanTableroTextoEscala(t.textoEscala);
  if (prev === next) return t;
  const copy: Tablero = { ...t };
  if (next === undefined) delete copy.textoEscala;
  else copy.textoEscala = next;
  return cleanTablero(copy) ?? t;
}

function nextAutoId(prefix: string, used: Set<string>): string {
  let i = used.size + 1;
  let id = `${prefix}${i}`;
  while (used.has(id)) {
    i++;
    id = `${prefix}${i}`;
  }
  used.add(id);
  return id;
}

function cleanCelda(raw: unknown, allowMark: boolean, allowValue: boolean, allowText: boolean, maxVal = TABLERO_VALOR_MAX): TableroCelda | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const out: TableroCelda = {};
  if (allowMark && isTableroMarca(r.marca)) out.marca = r.marca;
  if (allowValue && typeof r.valor === "number" && Number.isFinite(r.valor)) {
    out.valor = round1(clamp(r.valor, 0, maxVal));
  }
  if (allowText) {
    const texto = cleanStr(r.texto, TABLERO_MAX_CELDA_TEXTO);
    if (texto) out.texto = texto;
  }
  if (out.marca === undefined && out.valor === undefined && out.texto === undefined) return null;
  return out;
}

/**
 * Sanea un Tablero crudo. Tolerante con borradores (filas/columnas vacías):
 * sólo devuelve `undefined` si no es un objeto o el `tipo` no es válido.
 * Garantiza ids únicos y no vacíos, quita campos que no aplican a la receta y
 * acota textos/números. Determinista: no usa reloj ni aleatoriedad.
 */
export function cleanTablero(raw: unknown): Tablero | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  if (!isTableroTipo(r.tipo)) return undefined;
  const tipo = r.tipo;
  const rejilla = tableroEsRejilla(tipo);

  const columnas: TableroColumna[] = [];
  if (rejilla && Array.isArray(r.columnas)) {
    const used = new Set<string>();
    for (const c of r.columnas) {
      if (columnas.length >= TABLERO_MAX_COLUMNAS) break;
      const rc = c && typeof c === "object" ? (c as Record<string, unknown>) : {};
      let id = cleanStr(rc.id, 40).replace(/[^A-Za-z0-9_-]/g, "");
      if (!id || used.has(id)) id = nextAutoId("c", used);
      else used.add(id);
      columnas.push({ id, texto: cleanStr(rc.texto, TABLERO_MAX_TEXTO) });
    }
  }
  const colIds = new Set(columnas.map((c) => c.id));

  const filas: TableroFila[] = [];
  const usedRows = new Set<string>();
  if (Array.isArray(r.filas)) {
    for (const f of r.filas) {
      if (filas.length >= TABLERO_MAX_FILAS) break;
      if (!f || typeof f !== "object" || Array.isArray(f)) continue;
      const rf = f as Record<string, unknown>;
      let id = cleanStr(rf.id, 40).replace(/[^A-Za-z0-9_-]/g, "");
      if (!id || usedRows.has(id)) id = nextAutoId("r", usedRows);
      else usedRows.add(id);
      const texto = cleanStr(rf.texto, TABLERO_MAX_TEXTO);
      const nota = cleanStr(rf.nota, TABLERO_MAX_NOTA);
      const fila: TableroFila = { id, texto };
      if (nota) fila.nota = nota;
      if (tipo === "pros") {
        fila.lado = isTableroLado(rf.lado) ? rf.lado : "pro";
      } else if (tipo === "foda") {
        fila.grupo = isTableroFodaGrupo(rf.grupo) ? rf.grupo : "f";
      } else if (tipo === "checklist") {
        fila.estado = isTableroEstado(rf.estado) ? rf.estado : "pendiente";
      } else {
        if (tipo === "decision") {
          const peso = finiteOr(rf.peso, TABLERO_PESO_DEFECTO);
          fila.peso = Math.round(clamp(peso, TABLERO_PESO_MIN, TABLERO_PESO_MAX));
        }
        const celdas: Record<string, TableroCelda> = emptyMap();
        if (rf.celdas && typeof rf.celdas === "object" && !Array.isArray(rf.celdas)) {
          for (const [cid, rawCell] of Object.entries(rf.celdas as Record<string, unknown>)) {
            if (!colIds.has(cid)) continue;
            if (tipo === "decision") {
              const cell = cleanCelda(rawCell, false, true, false, TABLERO_VALOR_MAX);
              if (cell) celdas[cid] = cell;
            } else if (tipo === "comparador") {
              const cell = cleanCelda(rawCell, true, false, true);
              if (cell) celdas[cid] = cell;
            } else {
              const cell = cleanCelda(rawCell, true, true, true, TABLERO_VALOR_TABLA_MAX);
              if (cell) celdas[cid] = cell;
            }
          }
        }
        fila.celdas = celdas;
      }
      filas.push(fila);
    }
  }

  const out: Tablero = { tipo, columnas, filas };
  const veredicto = cleanStr(r.veredicto, TABLERO_MAX_VEREDICTO);
  if (veredicto && (tipo === "pros" || tipo === "decision")) out.veredicto = veredicto;
  if (tipo === "tabla" && r.totales === true) out.totales = true;
  out.acabado = isTableroAcabado(r.acabado) ? r.acabado : "vivo";
  if (typeof r.w === "number" && Number.isFinite(r.w)) out.w = Math.round(clamp(r.w, TABLERO_MIN_W, TABLERO_MAX_W));
  if (typeof r.h === "number" && Number.isFinite(r.h)) out.h = Math.round(clamp(r.h, TABLERO_MIN_H, TABLERO_MAX_H));
  const textoEscala = cleanTableroTextoEscala(r.textoEscala);
  if (textoEscala !== undefined) out.textoEscala = textoEscala;
  return out;
}

export function tableroSize(t: Tablero | undefined, isRoot = false): { w: number; h: number } {
  if (!t) return { w: 208, h: 86 };
  const dw = isRoot ? TABLERO_ROOT_W : TABLERO_W;
  const dh = isRoot ? TABLERO_ROOT_H : TABLERO_H;
  const w = typeof t.w === "number" && Number.isFinite(t.w) ? Math.round(clamp(t.w, TABLERO_MIN_W, TABLERO_MAX_W)) : dw;
  const h = typeof t.h === "number" && Number.isFinite(t.h) ? Math.round(clamp(t.h, TABLERO_MIN_H, TABLERO_MAX_H)) : dh;
  return { w, h };
}

/** Plantilla vacía mínima de una receta (para editar desde cero). */
export function emptyTablero(tipo: TableroTipo): Tablero {
  if (tipo === "pros") {
    return {
      tipo,
      columnas: [],
      filas: [
        { id: "r1", texto: "", lado: "pro" },
        { id: "r2", texto: "", lado: "contra" },
      ],
      acabado: "vivo",
    };
  }
  if (tipo === "foda") {
    return {
      tipo,
      columnas: [],
      filas: [
        { id: "r1", texto: "", grupo: "f" },
        { id: "r2", texto: "", grupo: "d" },
        { id: "r3", texto: "", grupo: "o" },
        { id: "r4", texto: "", grupo: "a" },
      ],
      acabado: "vivo",
    };
  }
  if (tipo === "checklist") {
    return {
      tipo,
      columnas: [],
      filas: [
        { id: "r1", texto: "", estado: "pendiente" },
        { id: "r2", texto: "", estado: "pendiente" },
      ],
      acabado: "vivo",
    };
  }
  const columnas: TableroColumna[] =
    tipo === "decision" || tipo === "comparador"
      ? [
          { id: "c1", texto: "" },
          { id: "c2", texto: "" },
        ]
      : [
          { id: "c1", texto: "" },
          { id: "c2", texto: "" },
        ];
  const filas: TableroFila[] = [{ id: "r1", texto: "", celdas: {} }];
  if (tipo === "decision") filas[0].peso = TABLERO_PESO_DEFECTO;
  return { tipo, columnas, filas, ...(tipo === "tabla" ? { totales: false } : {}), acabado: "vivo" };
}

/* ------------------------------------------------------------------ */
/* Ejemplos curados (recetas)                                          */
/* ------------------------------------------------------------------ */

function ejemplo(tipo: TableroTipo, tablero: Omit<Tablero, "tipo" | "acabado">): Tablero {
  return { tipo, acabado: "vivo", ...tablero };
}

export const TABLERO_EJEMPLOS: Record<TableroTipo, Tablero> = {
  pros: ejemplo("pros", {
    columnas: [],
    filas: [
      { id: "r1", texto: "Control del horario", nota: "Sin traslados ni interrupciones", lado: "pro" },
      { id: "r2", texto: "Ahorro en transporte", nota: "Menos gastos fijos al mes", lado: "pro" },
      { id: "r3", texto: "Menos contacto con el equipo", nota: "Reuniones más formales", lado: "contra" },
      { id: "r4", texto: "Horarios difusos", nota: "Cuesta desconectar al final", lado: "contra" },
    ],
    veredicto: "Funciona mejor con días de oficina fijos",
  }),
  foda: ejemplo("foda", {
    columnas: [],
    filas: [
      { id: "r1", texto: "Marca local reconocida", grupo: "f" },
      { id: "r2", texto: "Equipo pequeño y rápido", grupo: "f" },
      { id: "r3", texto: "Poco presupuesto de mercadeo", grupo: "d" },
      { id: "r4", texto: "Depende de un solo proveedor", grupo: "d" },
      { id: "r5", texto: "Auge del comercio en línea", grupo: "o" },
      { id: "r6", texto: "Alianzas con tiendas locales", grupo: "o" },
      { id: "r7", texto: "Competidores con envío gratis", grupo: "a" },
      { id: "r8", texto: "Subida de costos logísticos", grupo: "a" },
    ],
  }),
  comparador: ejemplo("comparador", {
    columnas: [
      { id: "c1", texto: "Básico" },
      { id: "c2", texto: "Pro" },
      { id: "c3", texto: "Equipo" },
    ],
    filas: [
      { id: "r1", texto: "Precio mensual", celdas: { c1: { texto: "$0" }, c2: { texto: "$12" }, c3: { texto: "$24" } } },
      { id: "r2", texto: "Mapas ilimitados", celdas: { c1: { marca: "si" }, c2: { marca: "si" }, c3: { marca: "si" } } },
      { id: "r3", texto: "Presentaciones", celdas: { c1: { marca: "parcial" }, c2: { marca: "si" }, c3: { marca: "si" } } },
      { id: "r4", texto: "Exportar PNG", celdas: { c1: { marca: "no" }, c2: { marca: "si" }, c3: { marca: "si" } } },
      { id: "r5", texto: "Soporte prioritario", celdas: { c1: { marca: "no" }, c2: { marca: "parcial" }, c3: { marca: "si" } } },
    ],
  }),
  decision: ejemplo("decision", {
    columnas: [
      { id: "c1", texto: "Proveedor A" },
      { id: "c2", texto: "Proveedor B" },
      { id: "c3", texto: "Proveedor C" },
    ],
    filas: [
      { id: "r1", texto: "Precio", peso: 30, celdas: { c1: { valor: 8 }, c2: { valor: 6 }, c3: { valor: 9 } } },
      { id: "r2", texto: "Soporte", peso: 25, celdas: { c1: { valor: 7 }, c2: { valor: 9 }, c3: { valor: 6 } } },
      { id: "r3", texto: "Tiempo de entrega", peso: 20, celdas: { c1: { valor: 6 }, c2: { valor: 8 }, c3: { valor: 7 } } },
      { id: "r4", texto: "Seguridad", peso: 25, celdas: { c1: { valor: 9 }, c2: { valor: 8 }, c3: { valor: 7 } } },
    ],
  }),
  tabla: ejemplo("tabla", {
    columnas: [
      { id: "c1", texto: "Libre" },
      { id: "c2", texto: "Pro" },
      { id: "c3", texto: "Equipo" },
    ],
    filas: [
      { id: "r1", texto: "Mapas por cuenta", celdas: { c1: { texto: "Ilimitados" }, c2: { texto: "Ilimitados" }, c3: { texto: "Ilimitados" } } },
      { id: "r2", texto: "Presentar", celdas: { c1: { marca: "si" }, c2: { marca: "si" }, c3: { marca: "si" } } },
      { id: "r3", texto: "Exportar PNG", celdas: { c1: { marca: "na" }, c2: { marca: "si" }, c3: { marca: "si" } } },
      { id: "r4", texto: "Miembros", celdas: { c1: { valor: 1 }, c2: { valor: 1 }, c3: { valor: 10 } } },
      { id: "r5", texto: "Precio (USD)", celdas: { c1: { valor: 0 }, c2: { valor: 9 }, c3: { valor: 19 } } },
    ],
    totales: false,
  }),
  checklist: ejemplo("checklist", {
    columnas: [],
    filas: [
      { id: "r1", texto: "Investigación de usuarios", estado: "hecho" },
      { id: "r2", texto: "Prototipo navegable", estado: "hecho" },
      { id: "r3", texto: "Pruebas con 5 personas", estado: "pendiente" },
      { id: "r4", texto: "Ajustes de accesibilidad", estado: "riesgo" },
      { id: "r5", texto: "Lanzamiento", estado: "pendiente" },
    ],
  }),
};

/** Tablero por defecto al insertar una receta (ejemplo curado, o filas sembradas). */
export function defaultTablero(tipo: TableroTipo = "comparador", seeds: string[] = [], lang?: string): Tablero {
  const ej = TABLERO_EJEMPLOS[tipo] ? localizarTableroEjemplo(TABLERO_EJEMPLOS[tipo], lang) : undefined;
  const base = ej ? cleanTablero(ej) : undefined;
  const out: Tablero = base ?? emptyTablero(tipo);
  if (!rejillaSeedable(tipo)) return out;
  const cleanSeeds = (Array.isArray(seeds) ? seeds : [])
    .map((s) => cleanStr(s, TABLERO_MAX_TEXTO))
    .filter(Boolean)
    .slice(0, TABLERO_MAX_COLUMNAS);
  if (cleanSeeds.length === 0) return out;
  const used = new Set<string>();
  const columnas = cleanSeeds.map((texto) => ({ id: nextAutoId("c", used), texto }));
  const filas = out.filas.slice(0, TABLERO_MAX_FILAS).map((f) => ({
    ...f,
    celdas: Object.fromEntries(columnas.map((c) => [c.id, f.celdas?.[Object.keys(f.celdas ?? {})[0] ?? ""] ?? {}])),
  }));
  /* Con 4+ opciones el tablero se ensancha para que las columnas no se aplasten
   * (si el usuario ya fijó un tamaño propio, se respeta). */
  const extraW = columnas.length > 3 && out.w === undefined ? Math.round(clamp(TABLERO_W + (columnas.length - 3) * 110, TABLERO_W, TABLERO_MAX_W)) : undefined;
  return cleanTablero({ ...out, columnas, filas, ...(extraW !== undefined ? { w: extraW } : {}) }) ?? out;
}

function rejillaSeedable(tipo: TableroTipo): boolean {
  return tipo === "comparador" || tipo === "decision";
}

/* ------------------------------------------------------------------ */
/* Operaciones inmutables (editor y recetas)                           */
/* ------------------------------------------------------------------ */

function withFilas(t: Tablero, filas: TableroFila[]): Tablero {
  return { ...t, filas };
}

function withColumnas(t: Tablero, columnas: TableroColumna[]): Tablero {
  return { ...t, columnas };
}

export function tableroAddFila(t: Tablero, init: Partial<TableroFila> = {}): Tablero {
  if (t.filas.length >= TABLERO_MAX_FILAS) return t;
  const used = new Set(t.filas.map((f) => f.id));
  const id = cleanStr(init.id, 40).replace(/[^A-Za-z0-9_-]/g, "") || nextAutoId("r", used);
  const fila: TableroFila = { id, texto: init.texto ?? "" };
  if (t.tipo === "pros") fila.lado = init.lado === "contra" ? "contra" : "pro";
  else if (t.tipo === "foda") fila.grupo = isTableroFodaGrupo(init.grupo) ? init.grupo : "f";
  else if (t.tipo === "checklist") fila.estado = isTableroEstado(init.estado) ? init.estado : "pendiente";
  else {
    if (t.tipo === "decision") fila.peso = TABLERO_PESO_DEFECTO;
    fila.celdas = {};
  }
  const clean = cleanTablero(withFilas(t, [...t.filas, fila]));
  return clean ?? t;
}

export function tableroRemoveFila(t: Tablero, filaId: string): Tablero {
  return withFilas(t, t.filas.filter((f) => f.id !== filaId));
}

export function tableroUpdateFila(t: Tablero, filaId: string, patch: Partial<TableroFila>): Tablero {
  return cleanTablero(
    withFilas(
      t,
      t.filas.map((f) => {
        if (f.id !== filaId) return f;
        const next: TableroFila = { ...f, ...patch, id: f.id };
        if (t.tipo === "pros") next.lado = patch.lado === "contra" ? "contra" : patch.lado === "pro" ? "pro" : f.lado ?? "pro";
        if (t.tipo === "decision") {
          next.peso = Math.round(clamp(finiteOr(patch.peso, f.peso ?? TABLERO_PESO_DEFECTO), TABLERO_PESO_MIN, TABLERO_PESO_MAX));
        }
        return next;
      }),
    ),
  ) ?? t;
}

export function tableroMoveFila(t: Tablero, filaId: string, delta: number): Tablero {
  const i = t.filas.findIndex((f) => f.id === filaId);
  if (i < 0) return t;
  const j = clamp(i + Math.round(delta), 0, t.filas.length - 1);
  if (i === j) return t;
  const filas = t.filas.slice();
  const [it] = filas.splice(i, 1);
  filas.splice(j, 0, it);
  return withFilas(t, filas);
}

export function tableroAddColumna(t: Tablero, texto = ""): Tablero {
  if (!tableroEsRejilla(t.tipo) || t.columnas.length >= TABLERO_MAX_COLUMNAS) return t;
  const used = new Set(t.columnas.map((c) => c.id));
  const col: TableroColumna = { id: nextAutoId("c", used), texto: cleanStr(texto, TABLERO_MAX_TEXTO) };
  return withColumnas(t, [...t.columnas, col]);
}

export function tableroRemoveColumna(t: Tablero, colId: string): Tablero {
  if (!tableroEsRejilla(t.tipo)) return t;
  const columnas = t.columnas.filter((c) => c.id !== colId);
  const clean = cleanTablero({
    ...t,
    columnas,
    filas: t.filas.map((f) => {
      if (!f.celdas || !Object.prototype.hasOwnProperty.call(f.celdas, colId)) return f;
      const celdas = emptyMap<TableroCelda>();
      for (const k of Object.keys(f.celdas)) if (k !== colId) celdas[k] = f.celdas[k];
      return { ...f, celdas };
    }),
  });
  return clean ?? t;
}

export function tableroUpdateColumna(t: Tablero, colId: string, patch: Partial<TableroColumna>): Tablero {
  return cleanTablero(
    withColumnas(
      t,
      t.columnas.map((c) => (c.id === colId ? { ...c, texto: patch.texto !== undefined ? cleanStr(patch.texto, TABLERO_MAX_TEXTO) : c.texto } : c)),
    ),
  ) ?? t;
}

export function tableroMoveColumna(t: Tablero, colId: string, delta: number): Tablero {
  const i = t.columnas.findIndex((c) => c.id === colId);
  if (i < 0) return t;
  const j = clamp(i + Math.round(delta), 0, t.columnas.length - 1);
  if (i === j) return t;
  const columnas = t.columnas.slice();
  const [it] = columnas.splice(i, 1);
  columnas.splice(j, 0, it);
  return withColumnas(t, columnas);
}

export function tableroSetCelda(t: Tablero, filaId: string, colId: string, celda: TableroCelda | null): Tablero {
  if (!tableroEsRejilla(t.tipo)) return t;
  if (!t.columnas.some((c) => c.id === colId)) return t;
  return cleanTablero(
    withFilas(
      t,
      t.filas.map((f) => {
        if (f.id !== filaId) return f;
        const celdas = emptyMap<TableroCelda>();
        const prev = f.celdas ?? {};
        for (const k of Object.keys(prev)) celdas[k] = prev[k];
        if (!celda) delete celdas[colId];
        else celdas[colId] = celda;
        return { ...f, celdas };
      }),
    ),
  ) ?? t;
}

/** Cambia de receta conservando lo convertible (misma fila por índice/texto). */
export function tableroConvertir(t: Tablero, tipo: TableroTipo): Tablero {
  if (t.tipo === tipo) return t;
  const columnas = tableroEsRejilla(tipo)
    ? t.columnas.length > 0
      ? t.columnas.map((c) => ({ ...c }))
      : emptyTablero(tipo).columnas
    : [];
  const filas = t.filas.map((f, i) => {
    const base: TableroFila = { id: f.id || `r${i + 1}`, texto: f.texto };
    if (f.nota) base.nota = f.nota;
    if (tipo === "pros") {
      base.lado = t.tipo === "pros" ? f.lado ?? "pro" : i % 2 === 0 ? "pro" : "contra";
    } else if (tipo === "foda") {
      base.grupo = t.tipo === "foda" ? f.grupo ?? "f" : TABLERO_FODA_GRUPOS[i % 4];
    } else if (tipo === "checklist") {
      base.estado = t.tipo === "checklist" ? f.estado ?? "pendiente" : "pendiente";
    } else {
      if (tipo === "decision") {
        base.peso = t.tipo === "decision" ? f.peso ?? TABLERO_PESO_DEFECTO : TABLERO_PESO_DEFECTO;
      }
      const celdas: Record<string, TableroCelda> = emptyMap();
      for (const c of columnas) {
        const prev = celdaDe(f, c.id);
        if (!prev) continue;
        if (tipo === "decision") {
          const valor = prev.valor ?? (prev.marca === "si" ? 8 : prev.marca === "parcial" ? 5 : prev.marca === "no" ? 2 : undefined);
          if (valor !== undefined) celdas[c.id] = { valor };
        } else if (tipo === "comparador") {
          const cell: TableroCelda = {};
          if (prev.marca) cell.marca = prev.marca;
          if (prev.texto) cell.texto = prev.texto;
          else if (prev.valor !== undefined) cell.texto = String(prev.valor);
          if (cell.marca || cell.texto) celdas[c.id] = cell;
        } else if (prev.marca || prev.valor !== undefined || prev.texto) {
          celdas[c.id] = { ...prev };
        }
      }
      base.celdas = celdas;
    }
    return base;
  });
  const out: Tablero = {
    tipo,
    columnas,
    filas,
    acabado: t.acabado ?? "vivo",
    ...((tipo === "pros" || tipo === "decision") && t.veredicto ? { veredicto: t.veredicto } : {}),
    ...(t.textoEscala !== undefined ? { textoEscala: t.textoEscala } : {}),
    ...(t.w !== undefined ? { w: t.w } : {}),
    ...(t.h !== undefined ? { h: t.h } : {}),
  };
  return cleanTablero(out) ?? emptyTablero(tipo);
}

/* ------------------------------------------------------------------ */
/* Derivados: decisión ponderada, comparador, totales, resumen         */
/* ------------------------------------------------------------------ */

export interface TableroScoreColumna {
  id: string;
  texto: string;
  puntos: number;
  porcentaje: number;
}

export interface TableroDecisionScores {
  pesoTotal: number;
  columnas: TableroScoreColumna[];
  ganadorId: string | null;
  empate: string[];
}

/** Puntajes ponderados de una decisión: Σ(valor × peso); % sobre (Σpesos × 10). */
export function tableroDecisionScores(t: Tablero): TableroDecisionScores {
  if (!t || t.tipo !== "decision") return { pesoTotal: 0, columnas: [], ganadorId: null, empate: [] };
  let pesoTotal = 0;
  const puntos: Record<string, number> = emptyMap();
  for (const c of t.columnas) puntos[c.id] = 0;
  for (const f of t.filas) {
    const peso = clamp(finiteOr(f.peso, TABLERO_PESO_DEFECTO), TABLERO_PESO_MIN, TABLERO_PESO_MAX);
    pesoTotal += peso;
    for (const c of t.columnas) {
      const v = celdaDe(f, c.id)?.valor;
      if (typeof v === "number" && Number.isFinite(v)) puntos[c.id] += clamp(v, 0, TABLERO_VALOR_MAX) * peso;
    }
  }
  const maxPosible = pesoTotal * TABLERO_VALOR_MAX;
  const columnas: TableroScoreColumna[] = t.columnas.map((c) => {
    const p = round1(puntos[c.id] ?? 0);
    return { id: c.id, texto: c.texto, puntos: p, porcentaje: maxPosible > 0 ? round1(((puntos[c.id] ?? 0) / maxPosible) * 100) : 0 };
  });
  let max = 0;
  for (const c of columnas) if (c.puntos > max) max = c.puntos;
  const empate = max > 0 ? columnas.filter((c) => Math.abs(c.puntos - max) < 0.05).map((c) => c.id) : [];
  const ganadorId = empate.length === 1 ? empate[0] : null;
  return { pesoTotal, columnas, ganadorId, empate };
}

export interface TableroConteoMarca {
  si: number;
  no: number;
  parcial: number;
  na: number;
}

/** Conteo de marcas por columna (comparador/tabla). */
export function tableroMarcasPorColumna(t: Tablero): Record<string, TableroConteoMarca> {
  const out: Record<string, TableroConteoMarca> = emptyMap();
  for (const c of t.columnas) out[c.id] = { si: 0, no: 0, parcial: 0, na: 0 };
  for (const f of t.filas) {
    for (const c of t.columnas) {
      const m = celdaDe(f, c.id)?.marca;
      if (m) out[c.id][m]++;
    }
  }
  return out;
}

/** Líder del comparador: columna con más ✓ (y menos ✗ como desempate). */
export function tableroComparadorLider(t: Tablero): { liderId: string | null; conteos: Record<string, TableroConteoMarca> } {
  const conteos = tableroMarcasPorColumna(t);
  let best = -Infinity;
  let liderId: string | null = null;
  let ties = 0;
  for (const c of t.columnas) {
    const k = conteos[c.id];
    const score = k.si * 2 + k.parcial - k.no;
    if (score > best) {
      best = score;
      liderId = c.id;
      ties = 1;
    } else if (score === best && score > 0) {
      ties++;
    }
  }
  if (ties !== 1 || best <= 0) liderId = null;
  return { liderId, conteos };
}

export interface TableroColumnaTotales {
  id: string;
  texto: string;
  suma: number;
  numeros: number;
  marcas: TableroConteoMarca;
}

/** Totales numéricos y conteo de marcas por columna (tabla). */
export function tableroColumnaTotales(t: Tablero): TableroColumnaTotales[] {
  const marcas = tableroMarcasPorColumna(t);
  return t.columnas.map((c) => {
    let suma = 0;
    let numeros = 0;
    for (const f of t.filas) {
      const v = celdaDe(f, c.id)?.valor;
      if (typeof v === "number" && Number.isFinite(v)) {
        suma += v;
        numeros++;
      }
    }
    return { id: c.id, texto: c.texto, suma: round1(suma), numeros, marcas: marcas[c.id] };
  });
}

export interface TableroResumen {
  filas: number;
  columnas: number;
  hechas: number;
  pendientes: number;
  riesgo: number;
  bloqueadas: number;
  progreso: number;
  marcas: TableroConteoMarca;
}

export function tableroResumen(t: Tablero | null | undefined): TableroResumen {
  const empty: TableroResumen = { filas: 0, columnas: 0, hechas: 0, pendientes: 0, riesgo: 0, bloqueadas: 0, progreso: 0, marcas: { si: 0, no: 0, parcial: 0, na: 0 } };
  if (!t) return empty;
  const out = { ...empty, filas: t.filas.length, columnas: t.columnas.length, marcas: { ...empty.marcas } };
  if (t.tipo === "checklist") {
    for (const f of t.filas) {
      const e = f.estado ?? "pendiente";
      if (e === "hecho") out.hechas++;
      else if (e === "riesgo") out.riesgo++;
      else if (e === "bloqueado") out.bloqueadas++;
      else out.pendientes++;
    }
    out.progreso = t.filas.length > 0 ? Math.round((out.hechas / t.filas.length) * 100) : 0;
  }
  for (const f of t.filas) {
    for (const c of t.columnas) {
      const m = celdaDe(f, c.id)?.marca;
      if (m) out.marcas[m]++;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

/** Pasos de revelado: una fila por paso; en pros/FODA un paso revela un ítem por lado/cuadrante. */
export function tableroRevealSteps(t: Tablero | null | undefined): number {
  if (!t) return 0;
  if (t.tipo === "pros") {
    let p = 0;
    let c = 0;
    for (const f of t.filas) if (f.lado === "contra") c++;
    else p++;
    return Math.max(p, c);
  }
  if (t.tipo === "foda") {
    const counts: Record<TableroFodaGrupo, number> = { f: 0, d: 0, o: 0, a: 0 };
    for (const f of t.filas) counts[f.grupo ?? "f"]++;
    return Math.max(counts.f, counts.d, counts.o, counts.a);
  }
  return t.filas.length;
}

/** Orden de revelado por id de fila: primer ítem de cada lado/grupo, luego el segundo… */
export function tableroRevealOrder(t: Tablero): TableroFila[] {
  if (t.tipo === "pros") {
    const pros = t.filas.filter((f) => f.lado !== "contra");
    const contras = t.filas.filter((f) => f.lado === "contra");
    const out: TableroFila[] = [];
    for (let i = 0; i < Math.max(pros.length, contras.length); i++) {
      if (pros[i]) out.push(pros[i]);
      if (contras[i]) out.push(contras[i]);
    }
    return out;
  }
  if (t.tipo === "foda") {
    const groups = TABLERO_FODA_GRUPOS.map((g) => t.filas.filter((f) => (f.grupo ?? "f") === g));
    const out: TableroFila[] = [];
    const max = Math.max(...groups.map((g) => g.length));
    for (let i = 0; i < max; i++) for (const g of groups) if (g[i]) out.push(g[i]);
    return out;
  }
  return t.filas.slice();
}

export function tableroVisibleFilaIds(t: Tablero, revealed: number): string[] {
  const order = tableroRevealOrder(t);
  const n = clamp(Math.round(revealed), 0, tableroRevealSteps(t));
  const ids: string[] = [];
  for (let step = 0; step < n; step++) {
    if (t.tipo === "pros") {
      for (const side of TABLERO_LADOS) {
        const item = order.filter((f) => (f.lado ?? "pro") === side)[step];
        if (item) ids.push(item.id);
      }
    } else if (t.tipo === "foda") {
      for (const g of TABLERO_FODA_GRUPOS) {
        const item = order.filter((f) => (f.grupo ?? "f") === g)[step];
        if (item) ids.push(item.id);
      }
    } else {
      const item = order[step];
      if (item) ids.push(item.id);
    }
  }
  return ids;
}

export interface TableroRevealState {
  revealed: number;
  steps: number;
  active: number | null;
  settle: number;
  done: boolean;
}





export function tableroRevealAt(t: Tablero | null | undefined, elapsedMs: number, opts: { rowMs?: number; startMs?: number } = {}): TableroRevealState {
  const steps = tableroRevealSteps(t);
  if (steps <= 0) return { revealed: 0, steps: 0, active: null, settle: 0, done: true };
  const rowMs = Math.max(60, opts.rowMs ?? 420);
  const startMs = Math.max(0, opts.startMs ?? 0);
  const e = Math.max(0, elapsedMs - startMs);
  const raw = e / rowMs;
  const revealed = clamp(Math.floor(raw) + 1, 0, steps);
  const active = revealed > 0 ? revealed - 1 : null;
  const settleRaw = e - steps * rowMs;
  const settle = clamp(settleRaw <= 0 ? 0 : settleRaw / 320, 0, 1);
  return { revealed, steps, active, settle, done: revealed >= steps && settle >= 1 };
}

/** Milisegundos que tarda el tablero en revelarse completo (filas + asiento). */
export function tableroRevealTotalMs(t: Tablero | null | undefined, opts: { rowMs?: number } = {}): number {
  const rowMs = Math.max(60, opts.rowMs ?? 420);
  return tableroRevealSteps(t) * rowMs + 360;
}

/* ------------------------------------------------------------------ */
/* Esquema de texto y pegado tipo hoja                                 */
/* ------------------------------------------------------------------ */

const MARCA_TOKENS: Record<string, TableroMarca> = {
  "✓": "si",
  "✔": "si",
  "☑": "si",
  y: "si",
  yes: "si",
  si: "si",
  sí: "si",
  true: "si",
  ok: "si",
  "✗": "no",
  "✘": "no",
  "×": "no",
  "✕": "no",
  x: "no",
  no: "no",
  false: "no",
  "~": "parcial",
  "≈": "parcial",
  "◐": "parcial",
  parcial: "parcial",
  parcialmente: "parcial",
  partial: "parcial",
  "–": "na",
  "—": "na",
  na: "na",
  "n/a": "na",
  "no aplica": "na",
  "-": "na",
};

function normToken(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function parseMarcaToken(raw: string): TableroMarca | null {
  const t = raw.trim();
  if (!t) return null;
  if (MARCA_TOKENS[t]) return MARCA_TOKENS[t];
  return MARCA_TOKENS[normToken(t)] ?? null;
}

function parseNumero(raw: string): number | null {
  const t = raw.trim().replace(",", ".");
  if (!/^-?\d+(?:\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function parseCelda(raw: string, tipo: TableroTipo): TableroCelda | null {
  const t = raw.trim();
  if (!t) return null;
  if (tipo === "decision") {
    const n = parseNumero(t);
    return n === null ? null : { valor: round1(clamp(n, 0, TABLERO_VALOR_MAX)) };
  }
  const lead = /^([✓✔☑✗✘×✕~≈–—])\s*(.*)$/.exec(t);
  if (lead) {
    const marca = parseMarcaToken(lead[1]);
    const rest = lead[2].trim();
    if (marca) return rest ? { marca, texto: cleanStr(rest, TABLERO_MAX_CELDA_TEXTO) } : { marca };
  }
  const n = parseNumero(t);
  if (n !== null && tipo === "tabla") return { valor: round1(clamp(n, 0, TABLERO_VALOR_TABLA_MAX)) };
  const m = parseMarcaToken(t);
  if (m) return { marca: m };
  return { texto: cleanStr(t, TABLERO_MAX_CELDA_TEXTO) };
}

function splitLoose(line: string): string[] {
  if (line.includes("|")) return line.split("|").map((s) => s.trim());
  if (line.includes("\t")) return line.split("\t").map((s) => s.trim());
  return [line.trim()];
}

export interface TableroParseResult {
  tablero: Tablero;
  tipo: TableroTipo;
  avisos: string[];
}

/**
 * Detecta el tipo de un esquema de texto si no se indica:
 * `+`/`-` o PROS/CONTRAS → pros; `F:`/`O:`/`D:`/`A:` → foda; `[ ]`/`[x]` → checklist;
 * líneas con `|`/TAB: decision si la 1.ª cabecera es «criterio»/«peso» o hay
 * pesos `(n)`; comparador si hay marcas; tabla en el resto.
 */
export function detectTableroTipo(texto: string): TableroTipo {
  const lines = String(texto ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
  if (lines.length === 0) return "comparador";
  if (lines.some((l) => /^(\s*[-*]?\s*\[[ xX✓✗~!bB]?\]\s+)/.test(l))) return "checklist";
  if (lines.some((l) => /^([+\-])\s+/.test(l) || /^(veredicto|pros?|contras?)\s*:/i.test(l))) return "pros";
  if (lines.some((l) => /^[fdoa]\s*:/i.test(l))) return "foda";
  const rows = lines.filter((l) => l.includes("|") || l.includes("\t"));
  if (rows.length >= 2) {
    const body = rows.slice(1);
    if (body.some((l) => /\((\d{1,3})\)\s*$/.test(splitLoose(l)[0] ?? ""))) return "decision";
    const cells = body.flatMap((l) => splitLoose(l).slice(1));
    if (cells.some((c) => parseMarcaToken(c) !== null || /^[✓✔☑✗✘×✕~≈–—]/.test(c.trim()))) return "comparador";
    return "tabla";
  }
  return "tabla";
}

/**
 * Parsea un esquema de texto a Tablero. Acepta `|` o TAB como separadores.
 *  - pros: `+ texto | nota`, `- texto | nota`, `Veredicto: …` (o secciones `PROS:`/`CONTRAS:`).
 *  - foda: `F: texto | nota`, `O:`, `D:`, `A:`.
 *  - checklist: `[x] texto | nota`, `[ ]`, `[!]` riesgo, `[b]` bloqueado.
 *  - rejilla: cabecera `Criterio | Opción A | Opción B` y filas `Criterio | ✓ | ✗` o
 *    números; en decision el peso va al final del criterio: `Precio (30) | 8 | 6`.
 */
export function parseTableroEsquema(texto: string, tipoSugerido?: TableroTipo | null): TableroParseResult {
  const tipo = isTableroTipo(tipoSugerido) ? tipoSugerido : detectTableroTipo(texto);
  const avisos: string[] = [];
  const lines = String(texto ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("//"));
  if (lines.length === 0) return { tablero: emptyTablero(tipo), tipo, avisos: ["Sin líneas"] };

  if (tipo === "pros") {
    const filas: TableroFila[] = [];
    let lado: TableroLado = "pro";
    let veredicto = "";
    let used = new Set<string>();
    for (const raw of lines) {
      const line = raw.replace(/^[-*]\s+/, "");
      const v = /^(veredicto|fazit|verdict)\s*:\s*(.+)$/i.exec(line);
      if (v) {
        veredicto = v[2];
        continue;
      }
      if (/^(pros?|a favor)\s*:?$/i.test(line)) {
        lado = "pro";
        continue;
      }
      if (/^(contras?|en contra)\s*:?$/i.test(line)) {
        lado = "contra";
        continue;
      }
      const pm = /^([+\-])\s*(.+)$/.exec(raw);
      const sm = /^(pro|contra|en contra|a favor)\s*:\s*(.+)$/i.exec(raw);
      if (!pm && !sm) continue;
      if (pm) lado = pm[1] === "+" ? "pro" : "contra";
      else lado = /contra/i.test(sm![1]) ? "contra" : "pro";
      const body = pm ? pm[2] : sm![2];
      const parts = splitLoose(body);
      const texto = parts[0];
      if (!texto) continue;
      const fila: TableroFila = { id: nextAutoId("r", used), texto, lado };
      if (parts[1]) fila.nota = parts[1];
      filas.push(fila);
    }
    if (filas.length === 0) avisos.push("No se encontraron líneas + / -");
    return { tablero: cleanTablero({ tipo, columnas: [], filas, veredicto }) ?? emptyTablero(tipo), tipo, avisos };
  }

  if (tipo === "foda") {
    const filas: TableroFila[] = [];
    const used = new Set<string>();
    let grupo: TableroFodaGrupo = "f";
    const heads: Record<string, TableroFodaGrupo> = {
      f: "f",
      fortalezas: "f",
      strengths: "f",
      d: "d",
      debilidades: "d",
      weaknesses: "d",
      o: "o",
      oportunidades: "o",
      opportunities: "o",
      a: "a",
      amenazas: "a",
      threats: "a",
    };
    for (const raw of lines) {
      const m = /^([fdoa]|fortalezas?|debilidades?|oportunidades?|amenazas?|strengths?|weaknesses?|opportunities?|threats?)\s*:\s*(.*)$/i.exec(raw);
      if (m) {
        const g = heads[normToken(m[1])];
        if (!g) continue;
        grupo = g;
        if (!m[2].trim()) continue;
        const parts = splitLoose(m[2]);
        if (!parts[0]) continue;
        const fila: TableroFila = { id: nextAutoId("r", used), texto: parts[0], grupo };
        if (parts[1]) fila.nota = parts[1];
        filas.push(fila);
        continue;
      }
      if (/^(fortalezas|debilidades|oportunidades|amenazas)\s*:?$/i.test(raw)) {
        grupo = heads[normToken(raw.replace(/:$/, ""))] ?? grupo;
      }
    }
    if (filas.length === 0) avisos.push("No se encontraron líneas F:/D:/O:/A:");
    return { tablero: cleanTablero({ tipo, columnas: [], filas }) ?? emptyTablero(tipo), tipo, avisos };
  }

  if (tipo === "checklist") {
    const filas: TableroFila[] = [];
    const used = new Set<string>();
    for (const raw of lines) {
      const m = /^(?:[-*]\s*)?\[([ xX✓✗~!bB]?)\]\s*(.+)$/.exec(raw);
      let estado: TableroEstado = "pendiente";
      let body = raw;
      if (m) {
        const mark = m[1];
        body = m[2];
        estado = mark === "x" || mark === "X" || mark === "✓" ? "hecho" : mark === "!" || mark === "~" ? "riesgo" : mark === "b" || mark === "B" ? "bloqueado" : "pendiente";
      } else {
        const hm = /^(hecho|done|feito|fait|erledigt|riesgo|risk|bloqueado|blocked|pendiente|todo)\s*:\s*(.+)$/i.exec(raw);
        if (!hm) continue;
        const key = normToken(hm[1]);
        estado = key === "hecho" || key === "done" || key === "feito" || key === "fait" || key === "erledigt" ? "hecho" : key === "riesgo" || key === "risk" ? "riesgo" : key === "bloqueado" || key === "blocked" ? "bloqueado" : "pendiente";
        body = hm[2];
      }
      const parts = splitLoose(body);
      const texto = parts[0];
      if (!texto) continue;
      const fila: TableroFila = { id: nextAutoId("r", used), texto, estado };
      if (parts[1]) fila.nota = parts[1];
      filas.push(fila);
    }
    if (filas.length === 0) avisos.push("No se encontraron líneas [ ] / [x]");
    return { tablero: cleanTablero({ tipo, columnas: [], filas }) ?? emptyTablero(tipo), tipo, avisos };
  }

  /* Rejilla: comparador / decision / tabla */
  const rows = lines.filter((l) => l.includes("|") || l.includes("\t"));
  if (rows.length === 0) {
    avisos.push("Usa líneas con | o TAB: Criterio | Opción A | Opción B");
    return { tablero: emptyTablero(tipo), tipo, avisos };
  }
  const header = splitLoose(rows[0]);
  const used = new Set<string>();
  const columnas: TableroColumna[] = [];
  for (let i = 1; i < header.length && columnas.length < TABLERO_MAX_COLUMNAS; i++) {
    columnas.push({ id: nextAutoId("c", used), texto: cleanStr(header[i], TABLERO_MAX_TEXTO) });
  }
  if (columnas.length === 0) avisos.push("La cabecera necesita al menos una columna");
  const filas: TableroFila[] = [];
  const usedRows = new Set<string>();
  for (const line of rows.slice(1)) {
    if (filas.length >= TABLERO_MAX_FILAS) break;
    const parts = splitLoose(line);
    let label = parts[0] ?? "";
    let peso: number | undefined;
    if (tipo === "decision") {
      const wm = /^(.*?)\s*[\(\[]\s*(\d{1,3})\s*[\)\]]\s*$/.exec(label);
      if (wm) {
        label = wm[1].trim();
        peso = clamp(Number(wm[2]), TABLERO_PESO_MIN, TABLERO_PESO_MAX);
      } else {
        peso = TABLERO_PESO_DEFECTO;
      }
    }
    const celdas: Record<string, TableroCelda> = {};
    for (let i = 0; i < columnas.length; i++) {
      const rawCell = parts[i + 1] ?? "";
      const c = parseCelda(rawCell, tipo);
      if (c) celdas[columnas[i].id] = c;
    }
    const fila: TableroFila = { id: nextAutoId("r", usedRows), texto: cleanStr(label, TABLERO_MAX_TEXTO), celdas };
    if (tipo === "decision") fila.peso = peso ?? TABLERO_PESO_DEFECTO;
    if (!fila.texto && Object.keys(celdas).length === 0) continue;
    filas.push(fila);
  }
  const tablero = cleanTablero({ tipo, columnas, filas }) ?? emptyTablero(tipo);
  return { tablero, tipo, avisos };
}

/** Serializa el tablero a esquema de texto editable (ida y vuelta con `parseTableroEsquema`). */
export function tableroToEsquema(t: Tablero): string {
  const lines: string[] = [];
  if (t.tipo === "pros") {
    for (const f of t.filas) {
      const body = f.nota ? `${f.texto} | ${f.nota}` : f.texto;
      lines.push(`${f.lado === "contra" ? "-" : "+"} ${body}`);
    }
    if (t.veredicto) lines.push(`Veredicto: ${t.veredicto}`);
    return lines.join("\n");
  }
  if (t.tipo === "foda") {
    for (const g of TABLERO_FODA_GRUPOS) {
      for (const f of t.filas) {
        if ((f.grupo ?? "f") !== g) continue;
        lines.push(`${g.toUpperCase()}: ${f.nota ? `${f.texto} | ${f.nota}` : f.texto}`);
      }
    }
    return lines.join("\n");
  }
  if (t.tipo === "checklist") {
    for (const f of t.filas) {
      const mark = f.estado === "hecho" ? "x" : f.estado === "riesgo" ? "!" : f.estado === "bloqueado" ? "b" : " ";
      lines.push(`[${mark}] ${f.nota ? `${f.texto} | ${f.nota}` : f.texto}`);
    }
    return lines.join("\n");
  }
  lines.push([TABLERO_UI_LABELS.corner.es, ...t.columnas.map((c) => c.texto || "—")].join(" | "));
  for (const f of t.filas) {
    const label = t.tipo === "decision" ? `${f.texto || "—"} (${f.peso ?? TABLERO_PESO_DEFECTO})` : f.texto || "—";
    const cells = t.columnas.map((c) => {
      const cell = celdaDe(f, c.id);
      if (!cell) return "";
      if (cell.marca && cell.texto) return `${TABLERO_MARCA_SIMBOLO[cell.marca]} ${cell.texto}`;
      if (cell.marca) return TABLERO_MARCA_SIMBOLO[cell.marca];
      if (cell.valor !== undefined) return String(cell.valor);
      return cell.texto ?? "";
    });
    lines.push([label, ...cells].join(" | "));
  }
  return lines.join("\n");
}

/** Exporta a TSV (para pegar en Excel/Sheets) desde recetas de rejilla. */
export function tableroToTSV(t: Tablero): string {
  if (!tableroEsRejilla(t.tipo)) return tableroToEsquema(t);
  const rows: string[] = [];
  const head: string[] = [TABLERO_UI_LABELS.corner.es];
  if (t.tipo === "decision") head.push(TABLERO_UI_LABELS.weight.es);
  head.push(...t.columnas.map((c) => c.texto));
  rows.push(head.join("\t"));
  for (const f of t.filas) {
    const cells = t.columnas.map((c) => {
      const cell = celdaDe(f, c.id);
      if (!cell) return "";
      if (cell.marca) return cell.texto ? `${TABLERO_MARCA_SIMBOLO[cell.marca]} ${cell.texto}` : TABLERO_MARCA_SIMBOLO[cell.marca];
      if (cell.valor !== undefined) return String(cell.valor);
      return cell.texto ?? "";
    });
    if (t.tipo === "decision") rows.push([f.texto, String(f.peso ?? TABLERO_PESO_DEFECTO), ...cells].join("\t"));
    else rows.push([f.texto, ...cells].join("\t"));
  }
  return rows.join("\n");
}

/** Importa una matriz TSV/CSV pegada desde una hoja; conserva el tipo actual. */
export function parseTableroTSV(texto: string, tipo: TableroTipo): TableroParseResult {
  const lines = String(texto ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!tableroEsRejilla(tipo) || lines.length === 0) {
    return { tablero: emptyTablero(tipo), tipo, avisos: ["Pega una tabla en una receta de rejilla"] };
  }
  const rows = lines.map((l) => (l.includes("\t") ? l.split("\t") : l.split("|")).map((s) => s.trim()));
  const header = rows[0];
  const used = new Set<string>();
  const hasWeightCol = tipo === "decision" && header.length > 1 && /^(peso|weight|poids|gewicht)$/i.test(header[1].trim());
  const colStart = hasWeightCol ? 2 : 1;
  const columnas: TableroColumna[] = [];
  for (let i = colStart; i < header.length && columnas.length < TABLERO_MAX_COLUMNAS; i++) {
    columnas.push({ id: nextAutoId("c", used), texto: cleanStr(header[i], TABLERO_MAX_TEXTO) });
  }
  const filas: TableroFila[] = [];
  const usedRows = new Set<string>();
  for (const parts of rows.slice(1)) {
    if (filas.length >= TABLERO_MAX_FILAS) break;
    const label = parts[0] ?? "";
    if (!label && parts.length <= 1) continue;
    const celdas: Record<string, TableroCelda> = emptyMap();
    for (let i = 0; i < columnas.length; i++) {
      const c = parseCelda(parts[i + colStart] ?? "", tipo);
      if (c) celdas[columnas[i].id] = c;
    }
    const fila: TableroFila = { id: nextAutoId("r", usedRows), texto: cleanStr(label, TABLERO_MAX_TEXTO), celdas };
    if (tipo === "decision") {
      let peso = TABLERO_PESO_DEFECTO;
      if (hasWeightCol) {
        const wn = parseNumero(parts[1] ?? "");
        if (wn !== null) peso = Math.round(clamp(wn, TABLERO_PESO_MIN, TABLERO_PESO_MAX));
      } else {
        const wm = /^(.*?)\s*[\(\[]\s*(\d{1,3})\s*[\)\]]\s*$/.exec(fila.texto);
        if (wm) {
          fila.texto = cleanStr(wm[1], TABLERO_MAX_TEXTO);
          peso = Math.round(clamp(Number(wm[2]), TABLERO_PESO_MIN, TABLERO_PESO_MAX));
        }
      }
      fila.peso = peso;
    }
    filas.push(fila);
  }
  return { tablero: cleanTablero({ tipo, columnas, filas }) ?? emptyTablero(tipo), tipo, avisos: [] };
}

/* ------------------------------------------------------------------ */
/* Utilidades de dibujo/medida compartidas                             */
/* ------------------------------------------------------------------ */

/** Colores por marca (roles semánticos, independientes del tema). */
export const TABLERO_MARCA_COLOR: Record<TableroMarca, string> = {
  si: "#3ddc97",
  no: "#ff5d73",
  parcial: "#ffb347",
  na: "#8b88a3",
};

export const TABLERO_ESTADO_COLOR: Record<TableroEstado, string> = {
  hecho: "#3ddc97",
  pendiente: "#8b88a3",
  riesgo: "#ffb347",
  bloqueado: "#ff5d73",
};

export const TABLERO_FODA_COLOR: Record<TableroFodaGrupo, string> = {
  f: "#3ddc97",
  d: "#ff8a5c",
  o: "#4fc3f7",
  a: "#c084fc",
};

