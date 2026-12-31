/**
 * Reglas puras de la edición inline de Tablero analítico sobre el lienzo.
 *
 * Sin React ni DOM: decide qué objetivos son chips (botón transparente que
 * cicla o abre selector) y cuáles son campos de texto (input opaco), el orden
 * visual de Tab/Enter, la prioridad de hit-test, los testids estables, los
 * valores actuales de cada campo, los reductores sobre `Tablero` y los límites
 * de filas/columnas idénticos a la Ficha (`TableroBlock`).
 */
import {
  TABLERO_FODA_GRUPOS,
  TABLERO_MAX_CELDA_TEXTO,
  TABLERO_MAX_COLUMNAS,
  TABLERO_MAX_FILAS,
  TABLERO_MAX_TEXTO,
  TABLERO_MAX_VEREDICTO,
  cleanTablero,
  isTableroFodaGrupo,
  tableroAddColumna,
  tableroAddFila,
  tableroEsRejilla,
  tableroRemoveColumna,
  tableroRemoveFila,
  tableroUpdateColumna,
  tableroUpdateFila,
  type Tablero,
  type TableroFila,
  type TableroFodaGrupo,
} from "./tablero";
import {
  nextTableroEstado,
  nextTableroMarca,
  otherTableroLado,
  tableroAplicarCellText,
  tableroAplicarDecisionValor,
  tableroAplicarPeso,
  tableroCellInputText,
  tableroCoalesceKey,
  tableroCiclarMarca,
  tableroDecisionInputText,
  tableroPesoInputText,
} from "./tableroEdit";
import type { TableroInlineTarget, TableroInlineTargetKind } from "./tableroLayout";

export type TableroInlineChipKind = "cellMark" | "estado" | "lado" | "grupo";
export type TableroInlineTextKind = Exclude<TableroInlineTargetKind, TableroInlineChipKind>;

export const TABLERO_INLINE_CHIP_KINDS: readonly TableroInlineChipKind[] = ["cellMark", "estado", "lado", "grupo"];

export const TABLERO_FODA_GRUPO_CICLO: readonly TableroFodaGrupo[] = TABLERO_FODA_GRUPOS;

/** Ciclo F → D → O → A → F para grupos FODA. */
export function nextTableroFodaGrupo(current: TableroFodaGrupo | undefined | null): TableroFodaGrupo {
  const cur: TableroFodaGrupo = current && TABLERO_FODA_GRUPO_CICLO.includes(current) ? current : "f";
  const i = TABLERO_FODA_GRUPO_CICLO.indexOf(cur);
  return TABLERO_FODA_GRUPO_CICLO[(i + 1) % TABLERO_FODA_GRUPO_CICLO.length];
}

export function isTableroInlineChipKind(kind: TableroInlineTargetKind | string): kind is TableroInlineChipKind {
  return kind === "cellMark" || kind === "estado" || kind === "lado" || kind === "grupo";
}

export function isTableroInlineTextKind(kind: TableroInlineTargetKind | string): boolean {
  return (
    kind === "title" ||
    kind === "note" ||
    kind === "colHeader" ||
    kind === "rowText" ||
    kind === "cellText" ||
    kind === "cellValue" ||
    kind === "peso" ||
    kind === "veredicto"
  );
}

/** `data-testid` determinista por tipo y (fila, columna). */
export function tableroInlineTargetTestId(t: Pick<TableroInlineTarget, "kind" | "filaId" | "colId">): string {
  switch (t.kind) {
    case "title":
      return "tablero-inline-title";
    case "note":
      return "tablero-inline-note";
    case "colHeader":
      return `tablero-inline-col-${t.colId ?? ""}`;
    case "rowText":
      return `tablero-inline-row-${t.filaId ?? ""}`;
    case "cellMark":
      return `tablero-inline-mark-${t.filaId ?? ""}-${t.colId ?? ""}`;
    case "cellText":
    case "cellValue":
      return `tablero-inline-cell-${t.filaId ?? ""}-${t.colId ?? ""}`;
    case "peso":
      return `tablero-inline-peso-${t.filaId ?? ""}`;
    case "veredicto":
      return "tablero-inline-veredicto";
    case "estado":
      return `tablero-inline-estado-${t.filaId ?? ""}`;
    case "lado":
      return `tablero-inline-lado-${t.filaId ?? ""}`;
    case "grupo":
      return `tablero-inline-grupo-${t.filaId ?? ""}`;
    default:
      return "tablero-inline-field";
  }
}

interface BandItem {
  t: TableroInlineTarget;
  cx: number;
  cy: number;
}

/**
 * Orden visual de Tab/Enter: agrupa por bandas horizontales (centro y cercano
 * al centro de anclaje de la banda) y dentro de cada banda ordena de izquierda
 * a derecha. Determinista, no muta la entrada y admite `textOnly`.
 */
export function tableroInlineTabOrder(
  targets: readonly TableroInlineTarget[],
  opts: { textOnly?: boolean } = {},
): TableroInlineTarget[] {
  const src: readonly TableroInlineTarget[] = targets && typeof (targets as { length?: unknown }).length === "number" ? targets : [];
  const list = src.filter(
    (t) => t && Number.isFinite(t.x) && Number.isFinite(t.y) && t.w > 0 && t.h > 0 && (!opts.textOnly || isTableroInlineTextKind(t.kind)),
  );
  const items: BandItem[] = list.map((t) => ({ t, cx: t.x + t.w / 2, cy: t.y + t.h / 2 }));
  items.sort((a, b) => a.cy - b.cy || a.cx - b.cx || a.t.key.localeCompare(b.t.key));

  const bands: BandItem[][] = [];
  let curBand: BandItem[] = [];
  let bandCy0 = 0;
  let bandH0 = 0;
  for (const it of items) {
    if (curBand.length === 0) {
      curBand = [it];
      bandCy0 = it.cy;
      bandH0 = it.t.h;
      continue;
    }
    if (Math.abs(it.cy - bandCy0) <= Math.max(4, bandH0 * 0.55)) {
      curBand.push(it);
    } else {
      bands.push(curBand);
      curBand = [it];
      bandCy0 = it.cy;
      bandH0 = it.t.h;
    }
  }
  if (curBand.length) bands.push(curBand);

  const out: TableroInlineTarget[] = [];
  for (const b of bands) {
    b.sort((a, b2) => a.t.x - b2.t.x || a.cx - b2.cx || a.t.key.localeCompare(b2.t.key));
    for (const it of b) out.push(it.t);
  }
  return out;
}

/** Siguiente tecla en orden visual cíclico (null si no hay objetivos). */
export function tableroInlineNextTabKey(
  targets: readonly TableroInlineTarget[],
  currentKey: string,
  backwards: boolean,
  textOnly = false,
): string | null {
  const order = tableroInlineTabOrder(targets, { textOnly });
  if (!order.length) return null;
  const keys = order.map((t) => t.key);
  const idx = keys.indexOf(currentKey);
  if (idx < 0) return backwards ? keys[keys.length - 1] : keys[0];
  const next = (idx + (backwards ? -1 : 1) + keys.length) % keys.length;
  return keys[next];
}

const HIT_PRIORITY: Record<TableroInlineTargetKind, number> = {
  cellMark: 100,
  estado: 100,
  lado: 100,
  grupo: 100,
  peso: 90,
  veredicto: 85,
  colHeader: 80,
  cellValue: 75,
  cellText: 70,
  rowText: 60,
  title: 50,
  note: 50,
};

/**
 * Hit-test en coordenadas locales del tablero (0..w, 0..h).
 * Prioridad: chips > peso > veredicto/cabecera > celda valor/texto > texto de
 * fila > título/nota; desempate por menor área y luego `key` (independiente del
 * orden del array de entrada).
 */
export function tableroInlineHitTest(
  targets: readonly TableroInlineTarget[],
  lx: number,
  ly: number,
): TableroInlineTarget | null {
  if (!Number.isFinite(lx) || !Number.isFinite(ly) || !targets) return null;
  const hits: TableroInlineTarget[] = targets.filter(
    (t) =>
      !!t &&
      Number.isFinite(t.x) &&
      Number.isFinite(t.y) &&
      t.w > 0 &&
      t.h > 0 &&
      lx >= t.x &&
      lx < t.x + t.w &&
      ly >= t.y &&
      ly < t.y + t.h,
  );
  if (!hits.length) return null;
  hits.sort((a, b) => {
    const pa = HIT_PRIORITY[a.kind] ?? 0;
    const pb = HIT_PRIORITY[b.kind] ?? 0;
    if (pa !== pb) return pb - pa;
    const areaA = a.w * a.h;
    const areaB = b.w * b.h;
    if (areaA !== areaB) return areaA - areaB;
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  });
  return hits[0];
}

function cellOf(t: Tablero, filaId?: string, colId?: string) {
  if (!filaId || !colId) return undefined;
  return t.filas.find((f) => f.id === filaId)?.celdas?.[colId];
}

/** Texto actual del campo en el tablero del store (para `title`/`note` usar el nodo). */
export function tableroInlineTargetValue(t: Tablero, target: Pick<TableroInlineTarget, "kind" | "filaId" | "colId" | "valorActual">): string {
  switch (target.kind) {
    case "rowText":
      return t.filas.find((f) => f.id === target.filaId)?.texto ?? "";
    case "colHeader":
      return t.columnas.find((c) => c.id === target.colId)?.texto ?? "";
    case "cellText":
      return tableroCellInputText(cellOf(t, target.filaId, target.colId));
    case "cellValue":
      return tableroDecisionInputText(cellOf(t, target.filaId, target.colId));
    case "peso": {
      const f = t.filas.find((x) => x.id === target.filaId);
      return f ? tableroPesoInputText(f.peso) : "";
    }
    case "veredicto":
      return t.veredicto ?? "";
    default:
      return typeof target.valorActual === "string" ? target.valorActual : "";
  }
}

/** Valor visible de un chip (marca/estado/lado/grupo saneados del store). */
export function tableroInlineChipValue(t: Tablero, target: Pick<TableroInlineTarget, "kind" | "filaId" | "colId" | "valorActual">): string {
  switch (target.kind) {
    case "cellMark":
      return cellOf(t, target.filaId, target.colId)?.marca ?? "";
    case "estado":
      return t.filas.find((f) => f.id === target.filaId)?.estado ?? "pendiente";
    case "lado":
      return t.filas.find((f) => f.id === target.filaId)?.lado ?? "pro";
    case "grupo":
      return t.filas.find((f) => f.id === target.filaId)?.grupo ?? "f";
    default:
      return target.valorActual ?? "";
  }
}

/** Aplica texto de un objetivo de texto de tablero (puro, saneado por cleanTablero). */
export function tableroInlineApplyTargetValue(t: Tablero, target: Pick<TableroInlineTarget, "kind" | "filaId" | "colId">, raw: string): Tablero {
  if (!t || !target) return t;
  const value = String(raw ?? "");
  switch (target.kind) {
    case "rowText":
      return target.filaId ? tableroUpdateFila(t, target.filaId, { texto: value }) : t;
    case "colHeader":
      return target.colId ? tableroUpdateColumna(t, target.colId, { texto: value }) : t;
    case "cellText":
      return target.filaId && target.colId ? tableroAplicarCellText(t, target.filaId, target.colId, value) : t;
    case "cellValue":
      return target.filaId && target.colId ? tableroAplicarDecisionValor(t, target.filaId, target.colId, value) : t;
    case "peso":
      return target.filaId ? tableroAplicarPeso(t, target.filaId, value) : t;
    case "veredicto":
      if (t.tipo !== "pros" && t.tipo !== "decision") return t;
      return cleanTablero({ ...t, veredicto: value }) ?? t;
    default:
      return t;
  }
}

/** Cicla el chip correspondiente desde el lienzo (marca, estado, lado o grupo). */
export function tableroInlineCycleChip(t: Tablero, target: Pick<TableroInlineTarget, "kind" | "filaId" | "colId">): Tablero {
  if (!t || !target) return t;
  switch (target.kind) {
    case "cellMark":
      return target.filaId && target.colId ? tableroCiclarMarca(t, target.filaId, target.colId) : t;
    case "estado": {
      if (t.tipo !== "checklist" || !target.filaId) return t;
      const f = t.filas.find((x) => x.id === target.filaId);
      return f ? tableroUpdateFila(t, f.id, { estado: nextTableroEstado(f.estado) }) : t;
    }
    case "lado": {
      if (t.tipo !== "pros" || !target.filaId) return t;
      const f = t.filas.find((x) => x.id === target.filaId);
      return f ? tableroUpdateFila(t, f.id, { lado: otherTableroLado(f.lado) }) : t;
    }
    case "grupo": {
      if (t.tipo !== "foda" || !target.filaId) return t;
      const f = t.filas.find((x) => x.id === target.filaId);
      return f ? tableroUpdateFila(t, f.id, { grupo: nextTableroFodaGrupo(f.grupo) }) : t;
    }
    default:
      return t;
  }
}

/** Fija un grupo FODA concreto (selector F/D/O/A inline). */
export function tableroInlineSetGrupo(t: Tablero, filaId: string, grupo: TableroFodaGrupo): Tablero {
  if (!t || t.tipo !== "foda" || !isTableroFodaGrupo(grupo)) return t;
  return tableroUpdateFila(t, filaId, { grupo });
}

export function tableroInlineFieldCoalesceKey(kind: string, filaId?: string, colId?: string): string {
  return tableroCoalesceKey("inline", kind, filaId ?? "", colId ?? "");
}

export function tableroInlineChipCoalesceKey(kind: string, filaId?: string, colId?: string): string {
  return tableroCoalesceKey("chip", kind, filaId ?? "", colId ?? "");
}

/* --- Límites idénticos a la Ficha (`TableroBlock`) --- */

export function tableroInlineCanAddRow(t: Tablero): boolean {
  return t.filas.length < TABLERO_MAX_FILAS;
}

export function tableroInlineCanRemoveRow(t: Tablero): boolean {
  return t.filas.length > 0;
}

export function tableroInlineCanAddCol(t: Tablero): boolean {
  return tableroEsRejilla(t.tipo) && t.columnas.length < TABLERO_MAX_COLUMNAS;
}

export function tableroInlineCanRemoveCol(t: Tablero): boolean {
  return tableroEsRejilla(t.tipo) && t.columnas.length > 0;
}

export function tableroInlineAddRow(t: Tablero): Tablero {
  return tableroInlineCanAddRow(t) ? tableroAddFila(t) : t;
}

export function tableroInlineRemoveRow(t: Tablero, filaId: string): Tablero {
  return tableroRemoveFila(t, filaId);
}

export function tableroInlineAddCol(t: Tablero, texto = ""): Tablero {
  return tableroInlineCanAddCol(t) ? tableroAddColumna(t, texto) : t;
}

export function tableroInlineRemoveCol(t: Tablero, colId: string): Tablero {
  return tableroRemoveColumna(t, colId);
}

export function tableroInlineMaxLength(kind: TableroInlineTargetKind): number | undefined {
  switch (kind) {
    case "title":
      return 200;
    case "colHeader":
    case "rowText":
      return TABLERO_MAX_TEXTO;
    case "cellText":
      return TABLERO_MAX_CELDA_TEXTO;
    case "veredicto":
      return TABLERO_MAX_VEREDICTO;
    case "peso":
      return 3;
    case "cellValue":
      return 6;
    default:
      return undefined;
  }
}

export { nextTableroMarca };

export interface TableroInlineClipBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Divide una polilínea en tramos continuos que NO entran en ninguna caja dada
 * (expandidas `pad`). Interpola el punto exacto de entrada/salida en el borde
 * para que realces pintados sobre los nodos terminen limpios en el filo del
 * tablero en vez de cruzar su interior.
 */
export function trimPolylineOutsideBoxes(
  pts: ReadonlyArray<{ x: number; y: number }>,
  boxes: ReadonlyArray<TableroInlineClipBox>,
  pad = 0,
): Array<Array<{ x: number; y: number }>> {
  if (!Array.isArray(pts) || pts.length < 2) return [];
  const safePad = Number.isFinite(pad) ? Math.max(0, pad) : 0;
  const rects = (Array.isArray(boxes) ? boxes : [])
    .filter((b) => b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.w) && Number.isFinite(b.h) && b.w > 0 && b.h > 0)
    .map((b) => ({ x0: b.x - safePad, y0: b.y - safePad, x1: b.x + b.w + safePad, y1: b.y + b.h + safePad }));
  if (rects.length === 0) return [pts.map((p) => ({ x: p.x, y: p.y }))];

  const insideInterval = (
    ax: number,
    ay: number,
    dx: number,
    dy: number,
    r: { x0: number; y0: number; x1: number; y1: number },
  ): [number, number] | null => {
    let t0 = 0;
    let t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [ax - r.x0, r.x1 - ax, ay - r.y0, r.y1 - ay];
    for (let k = 0; k < 4; k++) {
      if (Math.abs(p[k]) < 1e-12) {
        if (q[k] < 0) return null;
      } else {
        const ratio = q[k] / p[k];
        if (p[k] < 0) {
          if (ratio > t1) return null;
          if (ratio > t0) t0 = ratio;
        } else {
          if (ratio < t0) return null;
          if (ratio < t1) t1 = ratio;
        }
      }
    }
    return t0 <= t1 ? [t0, t1] : null;
  };

  const runs: Array<Array<{ x: number; y: number }>> = [];
  let cur: Array<{ x: number; y: number }> = [];
  const pushPt = (x: number, y: number): void => {
    const last = cur[cur.length - 1];
    if (!last || Math.hypot(last.x - x, last.y - y) > 1e-4) cur.push({ x, y });
  };
  const flush = (): void => {
    if (cur.length >= 2) runs.push(cur);
    cur = [];
  };

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) {
      flush();
      continue;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const cuts: Array<[number, number]> = [];
    for (const r of rects) {
      const iv = insideInterval(a.x, a.y, dx, dy, r);
      if (iv) cuts.push(iv);
    }
    cuts.sort((u, v) => u[0] - v[0] || u[1] - v[1]);
    const merged: Array<[number, number]> = [];
    for (const [s, e] of cuts) {
      const last = merged[merged.length - 1];
      if (last && s <= last[1] + 1e-9) last[1] = Math.max(last[1], e);
      else merged.push([s, e]);
    }
    let pos = 0;
    for (const [s, e] of merged) {
      if (s > pos + 1e-6) {
        pushPt(a.x + dx * pos, a.y + dy * pos);
        pushPt(a.x + dx * s, a.y + dy * s);
      }
      flush();
      if (e > pos) pos = e;
    }
    if (pos < 1 - 1e-6) {
      pushPt(a.x + dx * pos, a.y + dy * pos);
      pushPt(b.x, b.y);
    }
  }
  flush();
  return runs;
}

/* ------------------------------------------------------------------ */
/* Zonas de inserción (FODA / Pros-Contras / filas simples) y orden     */
/* estructural dentro de cada zona para la edición inline en lienzo.    */
/* ------------------------------------------------------------------ */

export interface TableroInlineInsertRowInit {
  grupo?: TableroFodaGrupo;
  lado?: "pro" | "contra";
  texto?: string;
  estado?: TableroFila["estado"];
}

export interface TableroInlineMoveTarget {
  grupo?: TableroFodaGrupo;
  lado?: "pro" | "contra";
}

/** Clave de zona canónica de una fila según el tipo de tablero. */
export function tableroInlineZoneKey(t: Tablero, fila: TableroFila): string {
  if (!t || !fila) return "rows";
  if (t.tipo === "foda") return isTableroFodaGrupo(fila.grupo) ? fila.grupo : "f";
  if (t.tipo === "pros") return fila.lado === "contra" ? "contra" : "pro";
  return "rows";
}

/** Orden canónico de zonas del tablero. */
export function tableroInlineZoneOrder(t: Tablero): string[] {
  if (t && t.tipo === "foda") return [...TABLERO_FODA_GRUPOS];
  if (t && t.tipo === "pros") return ["pro", "contra"];
  return ["rows"];
}

/** Ids de las filas de `zone` en su orden actual dentro de `filas`. */
export function tableroInlineZoneFilaIds(t: Tablero, zone: string): string[] {
  if (!t || !Array.isArray(t.filas)) return [];
  return t.filas.filter((f) => tableroInlineZoneKey(t, f) === zone).map((f) => f.id);
}

function canonicalZoneInsertIndex(
  order: ReadonlyArray<string>,
  zone: string,
  rows: ReadonlyArray<TableroFila>,
  zoneOf: (row: TableroFila) => string,
): number {
  const zi = order.indexOf(zone);
  if (zi < 0) return rows.length;
  for (let i = 0; i < rows.length; i++) {
    if (order.indexOf(zoneOf(rows[i])) > zi) return i;
  }
  return rows.length;
}

/**
 * Inserta una fila nueva en `zone` (derivada de `init` y `t.tipo`):
 * - antes de `beforeFilaId` si existe y pertenece a esa misma zona;
 * - si no, tras la última fila de la zona (aunque haya filas de otras zonas detrás);
 * - si la zona está vacía, en el índice canónico según `tableroInlineZoneOrder`.
 */
export function tableroInlineInsertInZone(
  t: Tablero,
  init: TableroInlineInsertRowInit = {},
  beforeFilaId?: string | null,
): Tablero {
  if (!t || !Array.isArray(t.filas) || t.filas.length >= TABLERO_MAX_FILAS) return t;
  const safeInit = init ?? {};
  const zone =
    t.tipo === "foda"
      ? isTableroFodaGrupo(safeInit.grupo)
        ? safeInit.grupo
        : "f"
      : t.tipo === "pros"
        ? safeInit.lado === "contra"
          ? "contra"
          : "pro"
        : "rows";

  const addInit: Partial<TableroFila> = {};
  if (t.tipo === "foda") addInit.grupo = zone as TableroFodaGrupo;
  if (t.tipo === "pros") addInit.lado = zone === "contra" ? "contra" : "pro";
  if (typeof safeInit.texto === "string") addInit.texto = safeInit.texto;
  if (safeInit.estado !== undefined) addInit.estado = safeInit.estado;

  const prevIds = new Set(t.filas.map((f) => f.id));
  const added = tableroAddFila(t, addInit);
  if (added === t || added.filas.length !== t.filas.length + 1) return t;
  const created = added.filas.find((f) => !prevIds.has(f.id));
  if (!created) return t;

  const rest = t.filas.slice();
  let idx = -1;
  if (beforeFilaId) {
    const bi = rest.findIndex((f) => f.id === beforeFilaId);
    if (bi >= 0 && tableroInlineZoneKey(t, rest[bi]) === zone) idx = bi;
  }
  if (idx < 0) {
    let last = -1;
    for (let i = 0; i < rest.length; i++) {
      if (tableroInlineZoneKey(t, rest[i]) === zone) last = i;
    }
    idx =
      last >= 0
        ? last + 1
        : canonicalZoneInsertIndex(tableroInlineZoneOrder(t), zone, rest, (r) => tableroInlineZoneKey(t, r));
  }

  const filas = rest.slice();
  filas.splice(idx, 0, created);
  return cleanTablero({ ...t, filas }) ?? t;
}

/**
 * Mueve una fila arriba (`delta < 0`) o abajo (`delta > 0`) dentro de su zona:
 * intercambia posiciones con la fila vecina DE ESA ZONA, dejando intactas las
 * demás filas (de otras zonas) en sus índices exactos.
 */
export function tableroInlineMoveFilaWithinZone(t: Tablero, filaId: string, delta: number): Tablero {
  if (!t || !Array.isArray(t.filas) || !filaId || !Number.isFinite(delta)) return t;
  const steps = Math.trunc(delta);
  if (steps === 0) return t;
  const dir = steps > 0 ? 1 : -1;
  const count = Math.abs(steps);
  const work = t.filas.slice();
  let moved = false;

  for (let s = 0; s < count; s++) {
    const i = work.findIndex((f) => f.id === filaId);
    if (i < 0) return t;
    const zone = tableroInlineZoneKey(t, work[i]);
    let j = -1;
    for (let k = i + dir; k >= 0 && k < work.length; k += dir) {
      if (tableroInlineZoneKey(t, work[k]) === zone) {
        j = k;
        break;
      }
    }
    if (j < 0) break;
    const tmp = work[i];
    work[i] = work[j];
    work[j] = tmp;
    moved = true;
  }

  if (!moved) return t;
  return cleanTablero({ ...t, filas: work }) ?? t;
}

/**
 * Mueve una fila existente a otra zona (`target.grupo` en FODA, `target.lado`
 * en Pros/Contras) y posición (`beforeFilaId` o final de la zona destino).
 * Excluye la propia fila ANTES de calcular el índice de inserción.
 */
export function tableroInlineMoveFilaTo(
  t: Tablero,
  filaId: string,
  target: TableroInlineMoveTarget = {},
  beforeFilaId?: string | null,
): Tablero {
  if (!t || !Array.isArray(t.filas)) return t;
  const src = t.filas.find((f) => f.id === filaId);
  if (!src) return t;
  const srcIndex = t.filas.findIndex((f) => f.id === filaId);
  const srcZone = tableroInlineZoneKey(t, src);
  const safeTarget = target ?? {};
  const rest = t.filas.filter((f) => f.id !== filaId);

  let movedRow: TableroFila;
  if (t.tipo === "foda") {
    const grupo: TableroFodaGrupo = isTableroFodaGrupo(safeTarget.grupo)
      ? safeTarget.grupo
      : isTableroFodaGrupo(src.grupo)
        ? src.grupo
        : "f";
    movedRow = { ...src, grupo };
    delete movedRow.lado;
  } else if (t.tipo === "pros") {
    const lado = safeTarget.lado === "contra" || safeTarget.lado === "pro" ? safeTarget.lado : src.lado === "contra" ? "contra" : "pro";
    movedRow = { ...src, lado };
    delete movedRow.grupo;
  } else {
    movedRow = { ...src };
  }

  const targetZone = tableroInlineZoneKey(t, movedRow);
  let idx = -1;
  if (beforeFilaId && beforeFilaId !== filaId) {
    const k = rest.findIndex((f) => f.id === beforeFilaId);
    if (k >= 0 && tableroInlineZoneKey(t, rest[k]) === targetZone) idx = k;
  }
  if (idx < 0) {
    let last = -1;
    for (let i = 0; i < rest.length; i++) {
      if (tableroInlineZoneKey(t, rest[i]) === targetZone) last = i;
    }
    idx =
      last >= 0
        ? last + 1
        : srcZone === targetZone && srcIndex >= 0
          ? srcIndex
          : canonicalZoneInsertIndex(tableroInlineZoneOrder(t), targetZone, rest, (r) => tableroInlineZoneKey(t, r));
  }

  const nextFilas = rest.slice();
  nextFilas.splice(idx, 0, movedRow);
  const unchanged =
    nextFilas.length === t.filas.length &&
    nextFilas.every((f, i) => {
      const orig = t.filas[i];
      return f.id === orig.id && (f.grupo ?? "") === (orig.grupo ?? "") && (f.lado ?? "") === (orig.lado ?? "");
    });
  if (unchanged) return t;
  return cleanTablero({ ...t, filas: nextFilas }) ?? t;
}

/** Inserta una columna en `colIndex` (`0..columnas.length`), conservando celdas por id. */
export function tableroInlineInsertColAt(t: Tablero, colIndex: number, texto = ""): Tablero {
  if (!t || !tableroInlineCanAddCol(t)) return t;
  const prevIds = new Set(t.columnas.map((c) => c.id));
  const added = tableroAddColumna(t, texto);
  if (added === t || added.columnas.length !== t.columnas.length + 1) return t;
  const newCol = added.columnas.find((c) => !prevIds.has(c.id));
  if (!newCol) return t;
  if (!Number.isFinite(colIndex) || colIndex >= t.columnas.length) return added;
  const clamped = Math.max(0, Math.min(t.columnas.length, Math.trunc(colIndex)));
  if (clamped >= t.columnas.length) return added;
  const columnas = t.columnas.slice();
  columnas.splice(clamped, 0, newCol);
  return cleanTablero({ ...added, columnas }) ?? added;
}

/** Mueve una columna `delta` posiciones (habitual `±1`) conservando sus celdas. */
export function tableroInlineMoveColStep(t: Tablero, colId: string, delta: number): Tablero {
  if (!t || !Array.isArray(t.columnas) || !colId || !Number.isFinite(delta)) return t;
  const steps = Math.trunc(delta);
  if (steps === 0) return t;
  const i = t.columnas.findIndex((c) => c.id === colId);
  if (i < 0) return t;
  const j = Math.max(0, Math.min(t.columnas.length - 1, i + steps));
  if (i === j) return t;
  const columnas = t.columnas.slice();
  const [col] = columnas.splice(i, 1);
  columnas.splice(j, 0, col);
  return cleanTablero({ ...t, columnas }) ?? t;
}
