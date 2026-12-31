/**
 * Tropikal Enramada — ESQUEMA DE TEXTO (edición en vivo del mapa, núcleo puro).
 *
 * Sin DOM ni React: convierte el mapa a texto indentado (2 espacios por nivel,
 * preorden, todas las ramas aunque estén plegadas), parsea texto indentado
 * (Tab = 1 nivel; espacios tolerantes por nivel) y aplica los cambios al mapa
 * preservando los datos de los nodos existentes.
 *
 * Coincidencia (`applyOutlineText`):
 *   1. La raíz siempre reutiliza el nodo raíz actual (se actualiza su título).
 *   2. LCS sobre títulos normalizados (trim + colapsar espacios + minúsculas)
 *      entre el preorden actual (sin raíz) y las líneas nuevas (sin raíz):
 *      los nodos emparejados conservan TODOS sus campos y solo se actualizan
 *      `title` y `parentId`.
 *   3. En cada hueco entre anclas LCS se emparejan por orden las líneas viejas
 *      y nuevas sobrantes cuando hay correspondencia 1:1 (renombrado en el
 *      sitio) o cuando solo sobra UNA línea vieja (renombrada + líneas nuevas):
 *      así renombrar conserva la metadata del nodo y un reemplazo masivo no
 *      hereda metadata de nodos ajenos.
 *   4. Los sobrantes que aún casen por título (reordenar/mover) se emparejan
 *      también; el resto son nodos nuevos (`n<k>` libre, `style: "card"`,
 *      colocados a la derecha del padre y apilados bajo sus hermanos) o se
 *      eliminan (con su subárbol si ninguna de sus líneas existe ya).
 *   5. Si nada cambia (mismos títulos, padres, orden y nodos) devuelve el
 *      MISMO mapa (no-op).
 *
 * Contenido rico en el texto (`@`):
 *   - Una línea bajo un nodo (indentada como hija) que empieza por `@` (con o
 *     sin espacio después) es contenido del nodo padre, NO un nodo hijo. Cada
 *     línea `@` añade un párrafo/bloque al texto rico del padre; varias líneas
 *     `@` se acumulan en orden.
 *   - El texto tras `@` admite Markdown ligero (negritas, cursivas, listas,
 *     enlaces…) y se convierte a HTML saneado (`plainToRichHtml`), guardado en
 *     `node.richNote` con la nota plana espejo en `node.note`. Sin líneas `@`
 *     para un nodo, su contenido y su nota se conservan tal cual.
 *   - `outlineTextFromMap` emite las notas ricas como líneas `@` (vía
 *     `richToMarkdown`), de modo que el texto del panel refleja y permite
 *     editar también el contenido rico.
 *   - El tablero analítico (`node.tablero`) se emite como líneas informativas
 *     `@tablero …` (esquema legible de `tableroToEsquema`); al aplicar el
 *     texto se ignoran, de modo que el roundtrip no altera el tablero.
 *
 * Helpers de edición para el `<textarea>` del panel Esquema:
 *   - `indentOutlineSelection`: Tab / Shift+Tab (caret o selección multilínea).
 *   - `outlineEnterIndent`: Enter copia la indentación de la línea actual.
 */
import {
  ENRAMADA_CARD_H,
  ENRAMADA_DEFAULT_TITLE,
  ENRAMADA_MAX_NODES,
  cleanEnramadaNote,
  cleanEnramadaTitle,
  enramadaNodeBox,
  enramadaNumberedOrder,
  rootOf,
  type EnramadaMap,
  type EnramadaNode,
} from "./model";
import {
  ENRAMADA_BREAKDOWN_MAX_ITEMS,
  ENRAMADA_BREAKDOWN_MAX_TEXT,
  cleanEnramadaBreakdown,
  cleanEnramadaBreakdownItem,
  sameEnramadaBreakdown,
  type EnramadaBreakdownItem,
} from "./breakdownModel";
import { htmlToPlain, plainToRichHtml, richToMarkdown, sanitizeRichHtml } from "./richtext";
import { TABLERO_LABELS, cleanTablero, tableroToEsquema, type Tablero } from "./tablero";

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

/**
 * Línea del esquema de texto ya parseada.
 *  - `title`: texto de la línea (sin espacios al borde).
 *  - `depth`: profundidad lógica (raíz = 0; hijos de la raíz = 1; …).
 *  - `parent`: índice (en el array devuelto) de la línea padre; `null` en la raíz.
 */
export interface OutlineTextLine {
  title: string;
  depth: number;
  parent: number | null;
}

/** Línea de desglose rápido (`- ítem`) bajo un concepto del esquema. */
export interface OutlineBreakdownLine {
  /** Índice (en `OutlineTextDocument.lines`) del concepto dueño. */
  owner: number;
  text: string;
}

/** Línea de contenido rico (`@ texto`) bajo un nodo del esquema. */
export interface OutlineContentLine {
  /** Índice (en `OutlineTextDocument.lines`) del nodo dueño. */
  owner: number;
  /** Markdown ligero de un párrafo/bloque (sin el `@` inicial). */
  text: string;
}

/** Resultado completo del parseo: nodos + desgloses + contenidos ricos. */
export interface OutlineTextDocument {
  lines: OutlineTextLine[];
  breakdowns: OutlineBreakdownLine[];
  contents: OutlineContentLine[];
}

/** Resultado de indentar/desindentar una selección de texto. */
export interface OutlineSelectionEdit {
  text: string;
  selStart: number;
  selEnd: number;
}

/** Resultado de calcular la inserción de Enter (salto + indentación actual). */
export interface OutlineEnterEdit {
  /** Texto a insertar en el caret: `"\n"` + indentación de la línea actual. */
  insert: string;
  /** Avance del caret tras insertar (`insert.length`). */
  caretOffset: number;
}

/* ------------------------------------------------------------------ */
/* Utilidades internas                                                 */
/* ------------------------------------------------------------------ */

/** Título para una línea de texto: tal cual, limpio de saltos de línea y bordes. */
function lineTitleOf(title: unknown): string {
  return String(title ?? "").replace(/[\r\n]+/g, " ").trim();
}

/** Clave de coincidencia: minúsculas, espacios colapsados y sin bordes. */
function matchKey(title: string): string {
  return String(title ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

const round1 = (v: number): number => Math.round(v * 10) / 10;

function clampPos(pos: number, len: number): number {
  if (!Number.isFinite(pos)) return 0;
  return Math.min(len, Math.max(0, Math.floor(pos)));
}

/* ------------------------------------------------------------------ */
/* Mapa → texto                                                        */
/* ------------------------------------------------------------------ */

/** Bloque legible del tablero analítico (cabecera de receta + esquema `tableroToEsquema`). */
function outlineTableroBlock(t: Tablero): { header: string; lines: string[] } {
  const label = TABLERO_LABELS[t.tipo]?.es ?? t.tipo;
  const lines = tableroToEsquema(t)
    .split(/\r?\n/)
    .map((ln) => ln.trim())
    .filter(Boolean);
  return { header: `Tablero · ${label} (${t.tipo})`, lines };
}

/**
 * Genera el esquema de texto del mapa: preorden, 2 espacios por nivel, raíz
 * sin indentar y TODAS las ramas (aunque estén plegadas). Títulos tal cual
 * (limpios de saltos de línea); el desglose va como líneas `- ítem`, la nota
 * rica como líneas `@ markdown` y el tablero analítico como un bloque
 * `@tablero …` con el esquema legible debajo (solo lectura), un nivel más
 * indentado que su nodo. Las notas planas sin `richNote` no se emiten
 * (comportamiento histórico).
 * `""` si el mapa no tiene nodos.
 */
export function outlineTextFromMap(map: EnramadaMap): string {
  const root = rootOf(map);
  if (!root) return "";
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.parentId === null || n.id === root.id) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n);
    else kids.set(n.parentId, [n]);
  }
  const lines: string[] = [];
  const visited = new Set<string>([root.id]);
  const label = (n: EnramadaNode): string => lineTitleOf(n.title) || ENRAMADA_DEFAULT_TITLE;
  const walk = (n: EnramadaNode, depth: number): void => {
    lines.push(`${"  ".repeat(depth)}${label(n)}`);
    /* Desglose rápido del concepto: líneas `- ítem` un nivel más indentadas;
       el guión las distingue de los nodos hijos (van antes de los hijos). */
    for (const it of cleanEnramadaBreakdown(n.breakdown) ?? []) {
      const t = lineTitleOf(it.text);
      if (t) lines.push(`${"  ".repeat(depth + 1)}- ${t}`);
    }
    /* Contenido rico: líneas `@ markdown` un nivel más indentadas (del nodo,
       no hijas). Así el panel muestra y permite editar la nota rica. */
    const rich = typeof n.richNote === "string" ? sanitizeRichHtml(n.richNote) : "";
    if (rich) {
      const indent = "  ".repeat(depth + 1);
      for (const rawLine of richToMarkdown(rich).split(/\r?\n/)) {
        const ln = rawLine.trim();
        if (ln) lines.push(`${indent}@ ${ln}`);
      }
    }
    /* Tablero analítico: cabecera `@tablero …` (un nivel más indentada que el
       nodo) con su esquema legible debajo un nivel más; el parser ignora el
       bloque completo al aplicar el texto. */
    const tablero = cleanTablero(n.tablero);
    if (tablero) {
      const block = outlineTableroBlock(tablero);
      lines.push(`${"  ".repeat(depth + 1)}@tablero ${block.header}`);
      for (const ln of block.lines) lines.push(`${"  ".repeat(depth + 2)}${ln}`);
    }
    for (const kid of kids.get(n.id) ?? []) {
      if (visited.has(kid.id)) continue;
      visited.add(kid.id);
      walk(kid, depth + 1);
    }
  };
  walk(root, 0);
  /* Tolerancia: nodos huérfanos (mapa corrupto) como ramas hijas de la raíz. */
  for (const n of map.nodes) {
    if (visited.has(n.id)) continue;
    visited.add(n.id);
    lines.push(`  ${label(n)}`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Texto → líneas                                                      */
/* ------------------------------------------------------------------ */

/**
 * Parsea texto de esquema a líneas con profundidad y padre, separando las
 * líneas de desglose rápido (`- ítem`) y las de contenido rico (`@ texto`):
 *  - CRLF/CR normalizados, líneas vacías ignoradas.
 *  - Tab = 1 nivel (2 columnas); espacios: 2 por nivel, tolerando estilos
 *    consistentes de 1–3 espacios por nivel.
 *  - La primera línea no vacía es la raíz (depth 0, parent null).
 *  - Un salto de más de un nivel se cuelga del ancestro válido más cercano
 *    (la línea inmediatamente anterior con menor indentación), y una línea
 *    posterior con depth 0 se trata como rama hija de la raíz (depth 1).
 *  - Una línea posterior que empieza con guión (`- ` o `-texto`, no `-5`)
 *    es un ítem de desglose rápido del concepto dueño (el ancestro válido más
 *    cercano según su indentación); NO crea nodo ni altera la jerarquía.
 *  - Una línea posterior que empieza con `@` (con o sin espacio) es contenido
 *    rico del concepto dueño (mismo ancestro válido); tampoco crea nodo. El
 *    texto tras `@` se guarda como Markdown ligero para `plainToRichHtml`.
 */
export function parseOutlineTextDocument(text: string): OutlineTextDocument {
  const src = typeof text === "string" ? text.replace(/\r\n?/g, "\n") : "";
  if (!src.trim()) return { lines: [], breakdowns: [], contents: [] };
  const out: OutlineTextLine[] = [];
  const breakdowns: OutlineBreakdownLine[] = [];
  const contents: OutlineContentLine[] = [];
  const stack: Array<{ indent: number; index: number; depth: number }> = [];
  /** Si no es null, se está dentro de un bloque `@tablero` (líneas más indentadas). */
  let tableroIndent: number | null = null;
  for (const raw of src.split("\n")) {
    if (!raw.trim()) continue;
    const ws = (/^[ \t]*/.exec(raw) ?? [""])[0];
    let indent = 0;
    for (let i = 0; i < ws.length; i++) indent += ws[i] === "\t" ? 2 : 1;
    const body = raw.slice(ws.length).trim();
    if (!body) continue;
    /* Tablero analítico en el esquema (`@tablero …`, solo lectura): su
       cabecera y las líneas más indentadas debajo se ignoran; no son
       contenido rico ni crean nodo, así el roundtrip no lo toca. */
    if (tableroIndent !== null) {
      if (indent > tableroIndent) continue;
      tableroIndent = null;
    }
    if (/^@tablero(?:\s|$)/.test(body)) {
      tableroIndent = indent;
      continue;
    }
    /* Contenido rico del concepto dueño: `@texto` o `@ texto` (no crea nodo). */
    const at = /^@[ \t]*(.*)$/.exec(body);
    if (at) {
      if (out.length === 0) continue;
      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
      const owner = stack.length > 0 ? stack[stack.length - 1].index : 0;
      const contentText = at[1].trim();
      if (contentText) contents.push({ owner, text: contentText });
      continue;
    }
    if (out.length === 0) {
      out.push({ title: body, depth: 0, parent: null });
      stack.push({ indent, index: 0, depth: 0 });
      continue;
    }
    /* Línea de desglose rápido: `- elemento` / `-elemento` (no `-5 grados`). */
    const bd = /^-(?!\d)\s*(.*)$/.exec(body);
    if (bd && bd[1].trim() !== "") {
      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
      const owner = stack.length > 0 ? stack[stack.length - 1].index : 0;
      breakdowns.push({ owner, text: bd[1].trim() });
      continue;
    }
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const top = stack[stack.length - 1];
    const index = out.length;
    const parent = top.index;
    const depth = stack.length === 1 ? 1 : top.depth + 1;
    out.push({ title: body, depth, parent });
    stack.push({ indent, index, depth });
  }
  return { lines: out, breakdowns, contents };
}

/** Solo las líneas de nodo (sin las líneas `- ítem` de desglose rápido). */
export function parseOutlineTextLines(text: string): OutlineTextLine[] {
  return parseOutlineTextDocument(text).lines;
}

/* ------------------------------------------------------------------ */
/* Texto → mapa (preservando nodos)                                    */
/* ------------------------------------------------------------------ */




















export function applyOutlineText(map: EnramadaMap, text: string): EnramadaMap {
  const parsed = parseOutlineTextDocument(text);
  const parsedAll = parsed.lines;
  if (parsedAll.length === 0) return map;
  /* Preorden: cada línea solo puede colgar de una anterior → truncar mantiene padres válidos. */
  const lines = parsedAll.slice(0, ENRAMADA_MAX_NODES);
  /* Desgloses rápidos por índice de línea (dueños dentro del tope de nodos). */
  const breakdownTexts = new Map<number, string[]>();
  for (const b of parsed.breakdowns) {
    if (b.owner < 0 || b.owner >= lines.length) continue;
    const clean = b.text.replace(/\s+/g, " ").trim().slice(0, ENRAMADA_BREAKDOWN_MAX_TEXT);
    if (!clean) continue;
    const list = breakdownTexts.get(b.owner) ?? [];
    if (list.length >= ENRAMADA_BREAKDOWN_MAX_ITEMS) continue;
    list.push(clean);
    breakdownTexts.set(b.owner, list);
  }
  /* Contenidos ricos por índice de línea (`@ markdown`); varias líneas se
     acumulan en orden como bloques Markdown del mismo dueño. */
  const contentTexts = new Map<number, string[]>();
  for (const c of parsed.contents) {
    if (c.owner < 0 || c.owner >= lines.length) continue;
    const clean = c.text.trim();
    if (!clean) continue;
    const list = contentTexts.get(c.owner) ?? [];
    list.push(clean);
    contentTexts.set(c.owner, list);
  }
  const root = rootOf(map);
  const existing = root ? enramadaNumberedOrder(map).filter((n) => n.id !== root.id) : [];
  const newSeq = lines.slice(1);
  const M = existing.length;
  const N = newSeq.length;
  const aKeys = existing.map((n) => matchKey(n.title));
  const bKeys = newSeq.map((l) => matchKey(l.title));

  /* --- 1) LCS sobre títulos normalizados (preorden actual vs líneas nuevas) --- */
  const dp: number[][] = Array.from({ length: M + 1 }, () => new Array<number>(N + 1).fill(0));
  for (let i = M - 1; i >= 0; i--) {
    for (let j = N - 1; j >= 0; j--) {
      dp[i][j] =
        aKeys[i] === bKeys[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const anchors: Array<[number, number]> = [];
  {
    let i = 0;
    let j = 0;
    while (i < M && j < N) {
      if (aKeys[i] === bKeys[j]) {
        anchors.push([i, j]);
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i++;
      } else {
        j++;
      }
    }
  }

  /* --- 2) Emparejamiento: anclas LCS + huecos por orden + sobrantes --- */
  const lineMatch: number[] = new Array<number>(N).fill(-1);
  const usedOld = new Set<number>();
  const link = (oldIdx: number, newIdx: number): void => {
    lineMatch[newIdx] = oldIdx;
    usedOld.add(oldIdx);
  };
  let oi = 0;
  let nj = 0;
  /** En un hueco entre anclas solo se empareja por orden si es 1:1 (renombrado
   *  en el sitio) o si solo hay UNA línea vieja (renombrada + líneas nuevas);
   *  así un reemplazo masivo no hereda metadata de nodos ajenos. */
  const pairGap = (oldGap: number[], newGap: number[]): void => {
    if (oldGap.length === 0 || newGap.length === 0) return;
    if (oldGap.length !== newGap.length && oldGap.length !== 1) return;
    const pairs = Math.min(oldGap.length, newGap.length);
    for (let k = 0; k < pairs; k++) link(oldGap[k], newGap[k]);
  };
  for (const [ai, bj] of anchors) {
    const oldGap: number[] = [];
    for (let k = oi; k < ai; k++) oldGap.push(k);
    const newGap: number[] = [];
    for (let k = nj; k < bj; k++) newGap.push(k);
    pairGap(oldGap, newGap);
    link(ai, bj);
    oi = ai + 1;
    nj = bj + 1;
  }
  {
    const oldGap: number[] = [];
    for (let k = oi; k < M; k++) oldGap.push(k);
    const newGap: number[] = [];
    for (let k = nj; k < N; k++) newGap.push(k);
    pairGap(oldGap, newGap);
  }
  /* Sobrantes que casan por título (reordenar / mover ramas): mismo nodo. */
  {
    const freeOld: number[] = [];
    for (let k = 0; k < M; k++) if (!usedOld.has(k)) freeOld.push(k);
    const freeNew: number[] = [];
    for (let k = 0; k < N; k++) if (lineMatch[k] < 0) freeNew.push(k);
    for (const k of freeNew) {
      const hit = freeOld.find((o) => !usedOld.has(o) && aKeys[o] === bKeys[k]);
      if (hit !== undefined) link(hit, k);
    }
  }

  /* --- 3) Construir nodos en preorden del texto --- */
  const usedIds = new Set(map.nodes.map((n) => n.id));
  let nextK = map.nodes.length + 1;
  const allocId = (): string => {
    while (usedIds.has(`n${nextK}`)) nextK++;
    const id = `n${nextK}`;
    nextK++;
    usedIds.add(id);
    return id;
  };
  /** Título resultante: conserva el actual si ya equivale; si no, limpio/canonizado. */
  const resolveTitle = (current: string | undefined, raw: string): string => {
    const cleaned = cleanEnramadaTitle(raw) || ENRAMADA_DEFAULT_TITLE;
    if (current !== undefined && (current === cleaned || current === raw)) return current;
    return cleaned;
  };

  const lineNodes: EnramadaNode[] = new Array<EnramadaNode>(lines.length);
  const finalNodes: EnramadaNode[] = [];
  const isNewLine: boolean[] = new Array<boolean>(lines.length).fill(false);

  const rootTitle = resolveTitle(root?.title, lines[0].title);
  let rootNode: EnramadaNode;
  if (root) {
    rootNode =
      root.title === rootTitle && root.parentId === null
        ? root
        : { ...root, title: rootTitle, parentId: null };
  } else {
    rootNode = { id: allocId(), parentId: null, title: rootTitle, style: "card", x: 0, y: 0 };
  }
  lineNodes[0] = rootNode;
  finalNodes.push(rootNode);

  for (let k = 1; k < lines.length; k++) {
    const line = lines[k];
    const parentIdx = line.parent === null ? 0 : Math.min(Math.max(line.parent, 0), k - 1);
    const parentNode = lineNodes[parentIdx] ?? rootNode;
    const mIdx = lineMatch[k - 1] ?? -1;
    if (mIdx >= 0 && existing[mIdx]) {
      const ex = existing[mIdx];
      const title = resolveTitle(ex.title, line.title);
      const node: EnramadaNode =
        ex.title === title && ex.parentId === parentNode.id
          ? ex
          : { ...ex, title, parentId: parentNode.id };
      lineNodes[k] = node;
    } else {
      isNewLine[k] = true;
      lineNodes[k] = {
        id: allocId(),
        parentId: parentNode.id,
        title: cleanEnramadaTitle(line.title) || ENRAMADA_DEFAULT_TITLE,
        style: "card",
        x: parentNode.x,
        y: parentNode.y,
      };
    }
    finalNodes.push(lineNodes[k]);
  }

  /* --- 3b) Desglose rápido: refleja las líneas `- ítem` del texto; conserva el
   * icono existente cuando el texto del ítem no cambia y sugiere uno semántico
   * para los nuevos. Sin líneas `-` para un nodo ⇒ se quita su desglose. --- */
  const applyBreakdown = (node: EnramadaNode, ownerIdx: number): EnramadaNode => {
    const texts = breakdownTexts.get(ownerIdx);
    const old = cleanEnramadaBreakdown(node.breakdown) ?? [];
    const desired = texts && texts.length > 0 ? (() => {
      const out: EnramadaBreakdownItem[] = [];
      for (const txt of texts) {
        const key = matchKey(txt);
        const prev = old.find((o) => matchKey(o.text) === key);
        const item = cleanEnramadaBreakdownItem(prev ? { text: txt, icon: prev.icon } : txt);
        if (item && !out.some((o) => matchKey(o.text) === matchKey(item.text))) out.push(item);
      }
      return out.length > 0 ? out : undefined;
    })() : undefined;
    const current = cleanEnramadaBreakdown(node.breakdown);
    if (!desired && !current) return node;
    if (desired && current && sameEnramadaBreakdown(desired, current)) return node;
    if (!desired) {
      const { breakdown: _drop, ...rest } = node;
      return rest as EnramadaNode;
    }
    return { ...node, breakdown: desired };
  };
  for (let k = 0; k < finalNodes.length; k++) {
    const before = lineNodes[k];
    if (!before) continue;
    const after = applyBreakdown(before, k);
    if (after !== before) {
      lineNodes[k] = after;
      finalNodes[k] = after;
    }
  }

  /* --- 3c) Contenido rico: las líneas `@` actualizan el `richNote` del nodo
   * (y su nota plana espejo). Un nodo sin líneas `@` conserva su contenido y
   * su nota tal cual (metadata preservada). --- */
  const mdLinesKey = (s: string): string =>
    s
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((ln) => ln.replace(/[ \t]+$/g, ""))
      .filter((ln) => ln.trim() !== "")
      .join("\n");
  const applyContent = (node: EnramadaNode, ownerIdx: number): EnramadaNode => {
    const texts = contentTexts.get(ownerIdx);
    const desiredMd = texts && texts.length > 0 ? texts.join("\n") : "";
    if (!desiredMd) return node;
    const currentRich = typeof node.richNote === "string" ? sanitizeRichHtml(node.richNote) : "";
    if (currentRich && mdLinesKey(richToMarkdown(currentRich)) === mdLinesKey(desiredMd)) return node;
    const rich = sanitizeRichHtml(plainToRichHtml(desiredMd));
    const plain = cleanEnramadaNote(htmlToPlain(rich));
    if (!rich) return node;
    if ((node.richNote ?? "") === rich && (node.note ?? "") === plain) return node;
    const next: EnramadaNode = { ...node, richNote: rich };
    if (plain) next.note = plain;
    else delete next.note;
    return next;
  };
  for (let k = 0; k < finalNodes.length; k++) {
    const before = lineNodes[k];
    if (!before) continue;
    const after = applyContent(before, k);
    if (after !== before) {
      lineNodes[k] = after;
      finalNodes[k] = after;
    }
  }

  /* --- 4) Posición de nodos nuevos: a la derecha del padre, bajo sus hermanos --- */
  const childBox = enramadaNodeBox({ style: "card", x: 0, y: 0 }, false);
  for (let k = 1; k < lines.length; k++) {
    if (!isNewLine[k]) continue;
    const node = lineNodes[k];
    const parentIdx = lines[k].parent === null ? 0 : Math.min(Math.max(lines[k].parent as number, 0), k - 1);
    const parentNode = lineNodes[parentIdx] ?? rootNode;
    const pbox = enramadaNodeBox(parentNode, parentNode.parentId === null);
    let lastSiblingY: number | null = null;
    for (let j = 1; j < k; j++) {
      const pj = lines[j].parent === null ? 0 : lines[j].parent;
      if (pj !== parentIdx) continue;
      const sib = lineNodes[j];
      if (!sib) continue;
      lastSiblingY = lastSiblingY === null ? sib.y : Math.max(lastSiblingY, sib.y);
    }
    node.x = round1(parentNode.x + pbox.w / 2 + 90 + childBox.w / 2);
    node.y = round1(lastSiblingY === null ? parentNode.y : lastSiblingY + ENRAMADA_CARD_H + 26);
  }

  /* --- 5) ¿Cambió algo? Si no, mismo mapa (no-op) --- */
  const unchanged =
    finalNodes.length === map.nodes.length && finalNodes.every((n, i) => n === map.nodes[i]);
  if (unchanged) return map;
  return { ...map, nodes: finalNodes };
}

/* ------------------------------------------------------------------ */
/* Helpers de edición para el textarea (Tab / Shift+Tab / Enter)       */
/* ------------------------------------------------------------------ */

/**
 * Indenta (Tab: +2 espacios) o desindenta (Shift+Tab: quita 1 tab o hasta 2
 * espacios) la línea del caret o todas las líneas tocadas por la selección.
 *  - Sin selección: actúa sobre la línea actual; el caret avanza/retrocede.
 *  - Con selección multilínea: conserva la selección ajustada a los cambios.
 *  - Al desindentar se ignoran las líneas vacías.
 */
export function indentOutlineSelection(
  text: string,
  selStart: number,
  selEnd: number,
  outdent: boolean,
): OutlineSelectionEdit {
  const src = typeof text === "string" ? text : "";
  const len = src.length;
  let start = clampPos(selStart, len);
  let end = clampPos(selEnd, len);
  if (start > end) {
    const tmp = start;
    start = end;
    end = tmp;
  }

  const firstLineStart = src.lastIndexOf("\n", start - 1) + 1;
  /* Última línea tocada: la del último carácter seleccionado [start, end). */
  let lastLineStart = end > start ? src.lastIndexOf("\n", end - 2) + 1 : firstLineStart;
  if (lastLineStart < firstLineStart) lastLineStart = firstLineStart;
  /* La primera línea con contenido es la raíz: nunca se indenta ni se
     desindenta (solo existe un concepto raíz en el esquema). */
  let rootLineStart = -1;
  {
    let at = 0;
    for (const ln of src.split("\n")) {
      if (ln.trim() !== "") {
        rootLineStart = at;
        break;
      }
      at += ln.length + 1;
    }
  }

  interface LineEdit {
    start: number;
    end: number;
    newText: string;
    delta: number;
    removed: number;
  }
  const edits: LineEdit[] = [];
  let cursor = firstLineStart;
  for (let guard = 0; guard <= len + 1; guard++) {
    const nl = src.indexOf("\n", cursor);
    const lineEnd = nl === -1 ? len : nl;
    const lineText = src.slice(cursor, lineEnd);
    let newText = lineText;
    let removed = 0;
    const isRootLine = cursor === rootLineStart;
    if (outdent) {
      if (lineText.trim() !== "" && !isRootLine) {
        const lead = /^[ \t]*/.exec(lineText)?.[0] ?? "";
        let cols = 0;
        for (let i = 0; i < lead.length; i++) cols += lead[i] === "\t" ? 2 : 1;
        /* Protege el nivel hijo: una línea no raíz conserva al menos 2
           columnas de sangría (no se puede “volver raíz” con Backspace). */
        if (cols > 2) {
          if (lead.startsWith("\t") && cols - 2 >= 2) {
            removed = 1;
          } else {
            removed = Math.min(2, cols - 2);
            while (removed > 0 && lineText[removed - 1] !== " ") removed--;
          }
          newText = lineText.slice(removed);
        }
      }
    } else if (!isRootLine) {
      newText = `  ${lineText}`;
    }
    edits.push({
      start: cursor,
      end: lineEnd,
      newText,
      delta: newText.length - lineText.length,
      removed,
    });
    if (cursor === lastLineStart || nl === -1) break;
    cursor = nl + 1;
  }

  let out = "";
  let prev = 0;
  for (const e of edits) {
    out += src.slice(prev, e.start) + e.newText;
    prev = e.end;
  }
  out += src.slice(prev);

  const mapPos = (pos: number): number => {
    let np = pos;
    for (const e of edits) {
      if (outdent) {
        if (pos <= e.start) continue;
        if (pos >= e.end) np += e.delta;
        else np -= Math.min(e.removed, pos - e.start);
      } else if (pos >= e.start) {
        /* Tab: todo lo que está en la línea o después se desplaza +2 (caret incluido). */
        np += e.delta;
      }
    }
    return Math.min(out.length, Math.max(0, np));
  };

  return { text: out, selStart: mapPos(start), selEnd: mapPos(end) };
}

/**
 * Backspace en el esquema de texto: si el caret está al inicio de una línea
 * no raíz o dentro de su sangría, desindenta un nivel completo (como
 * Shift+Tab) y devuelve la edición; en el nivel hijo mínimo no cambia nada
 * (devuelve la misma edición para bloquear el borrado nativo). Devuelve null
 * cuando debe actuar el Backspace normal (texto, selección o raíz).
 */
export function outlineBackspaceIndent(text: string, selStart: number, selEnd: number): OutlineSelectionEdit | null {
  const src = typeof text === "string" ? text : "";
  if (selStart !== selEnd) return null;
  const len = src.length;
  const pos = clampPos(selStart, len);
  const lineStart = src.lastIndexOf("\n", pos - 1) + 1;
  const nl = src.indexOf("\n", lineStart);
  const lineEnd = nl === -1 ? len : nl;
  const lineText = src.slice(lineStart, lineEnd);
  const leadLen = (/^[ \t]*/.exec(lineText) ?? [""])[0].length;
  const firstContent = lineStart + leadLen;
  if (pos < lineStart || pos > firstContent) return null;
  let rootLineStart = -1;
  let at = 0;
  for (const ln of src.split("\n")) {
    if (ln.trim() !== "") {
      rootLineStart = at;
      break;
    }
    at += ln.length + 1;
  }
  if (lineStart === rootLineStart) return null;
  return indentOutlineSelection(src, pos, pos, true);
}

/**
 * Enter en el esquema de texto: inserta un salto de línea seguido de la
 * indentación (espacios/tabs iniciales) de la línea donde está el caret.
 */
export function outlineEnterIndent(text: string, caret: number): OutlineEnterEdit {
  const src = typeof text === "string" ? text : "";
  const pos = clampPos(caret, src.length);
  const lineStart = src.lastIndexOf("\n", pos - 1) + 1;
  const line = src.slice(lineStart);
  const ws = /^[ \t]*/.exec(line);
  const insert = `\n${ws ? ws[0] : ""}`;
  return { insert, caretOffset: insert.length };
}
