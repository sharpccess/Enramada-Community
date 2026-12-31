/**
 * Tropikal Enramada — MÉTRICAS DETERMINISTAS DEL MAPA (análisis IA).
 *
 * Módulo PURO y determinista (sin DOM, sin store). Construye un grafo no
 * dirigido con las aristas del árbol (`parentId`), las relaciones cruzadas
 * (`doc.relationships`) y los puentes propuestos (`doc.analysis.bridges`), y
 * calcula:
 *   - centralidad = grado ponderado normalizado 0..1,
 *   - comunidades = label propagation determinista (grupos >= 2, máx 6),
 *   - aristas puente = Tarjan low-link sobre multigrafo no dirigido (máx 12).
 * También deriva perspectivas estructurales bilingües (ES/EN) y compone las
 * perspectivas efectivas (IA + estructurales).
 *
 * Sólo importa TIPOS de `model.ts` (sin ciclos en runtime).
 */
import type { EnramadaDoc } from "./model";
import { cxT } from "../i18n/cx";
import { tf } from "../strings";
import { cxTf, isNewSixLang, normLang, type Lang } from "./i18nLocal";


export interface EnramadaAnalysisMetrics {
  /** Grado ponderado normalizado 0..1 por id de nodo ({} si no hay aristas). */
  centrality: Record<string, number>;
  /** Ids de nodo por comunidad (sólo tamaño >= 2; máx 6; por tamaño). */
  communities: string[][];
  /** Aristas puente (Tarjan) en orientación original (máx 12). */
  bridgeEdges: Array<{ from: string; to: string }>;
}

export interface EnramadaPerspective {
  id: string;
  title: string;
  idea: string;
  nodes: string[];
  source: "ai" | "metrics";
}

const MAX_COMMUNITIES = 6;
const MAX_BRIDGE_EDGES = 12;
const MAX_PERSPECTIVE_NODES = 24;
const MAX_LP_ITERATIONS = 30;

interface GraphEdge {
  /** Id interno único (para distinguir aristas paralelas en Tarjan). */
  id: number;
  /** Extremos canónicos ordenados (a < b). */
  a: string;
  b: string;
  /** Orientación original de la arista (para reportar puentes). */
  from: string;
  to: string;
  weight: number;
}

interface Graph {
  /** Ids válidos en orden estable (orden del documento, sin duplicados). */
  ids: string[];
  edges: GraphEdge[];
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function positiveWeight(raw: unknown, fallback: number): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : fallback;
}

/** Grafo no dirigido: árbol (peso 1) + relaciones (`strength ?? 1`) + puentes
 *  propuestos (`strength ?? 0.5`). Ignora ids inválidos, autobucles y
 *  duplicados exactos (mismo par no dirigido y mismo peso). */
function buildGraph(doc: EnramadaDoc): Graph {
  const rawNodes: unknown[] = Array.isArray(doc?.nodes) ? (doc.nodes as unknown[]) : [];
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const n of rawNodes) {
    if (!isRec(n)) continue;
    const id = typeof n.id === "string" ? n.id : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }

  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();
  let nextEdgeId = 1;
  const addEdge = (fromRaw: unknown, toRaw: unknown, weight: number): void => {
    const from = typeof fromRaw === "string" ? fromRaw.trim() : "";
    const to = typeof toRaw === "string" ? toRaw.trim() : "";
    if (!from || !to || from === to || !seen.has(from) || !seen.has(to)) return;
    const a = from < to ? from : to;
    const b = from < to ? to : from;
    const key = `${a}\u0000${b}\u0000${weight}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ id: nextEdgeId++, a, b, from, to, weight });
  };

  /* Árbol: arista padre → hijo con peso 1. */
  for (const n of rawNodes) {
    if (!isRec(n)) continue;
    const parentId = typeof n.parentId === "string" ? n.parentId.trim() : "";
    if (!parentId) continue;
    addEdge(parentId, typeof n.id === "string" ? n.id : "", 1);
  }

  /* Relaciones cruzadas: `strength ?? 1`. */
  const rawRels: unknown[] = Array.isArray(doc?.relationships) ? (doc.relationships as unknown[]) : [];
  for (const r of rawRels) {
    if (!isRec(r)) continue;
    addEdge(r.from, r.to, positiveWeight(r.strength, 1));
  }

  /* Puentes propuestos: `strength ?? 0.5`. */
  const analysis = isRec(doc?.analysis) ? doc.analysis : null;
  const rawBridges: unknown[] = analysis && Array.isArray(analysis.bridges) ? (analysis.bridges as unknown[]) : [];
  for (const br of rawBridges) {
    if (!isRec(br)) continue;
    addEdge(br.from, br.to, positiveWeight(br.strength, 0.5));
  }

  return { ids, edges };
}

/* ------------------------------------------------------------------ */
/* Centralidad (grado ponderado normalizado)                           */
/* ------------------------------------------------------------------ */

function computeCentrality(ids: string[], edges: GraphEdge[]): Record<string, number> {
  const degree = new Map<string, number>();
  for (const id of ids) degree.set(id, 0);
  for (const e of edges) {
    degree.set(e.a, (degree.get(e.a) ?? 0) + e.weight);
    degree.set(e.b, (degree.get(e.b) ?? 0) + e.weight);
  }
  let maxDeg = 0;
  for (const id of ids) maxDeg = Math.max(maxDeg, degree.get(id) ?? 0);
  const out: Record<string, number> = {};
  if (maxDeg <= 0) return out;
  for (const id of ids) {
    const d = degree.get(id) ?? 0;
    out[id] = Math.round((d / maxDeg) * 10000) / 10000;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Comunidades (label propagation determinista)                        */
/* ------------------------------------------------------------------ */

function computeCommunities(ids: string[], edges: GraphEdge[]): string[][] {
  if (ids.length < 2) return [];
  const order = [...ids].sort(cmpStr);
  const adj = new Map<string, Array<{ to: string; w: number }>>();
  for (const id of order) adj.set(id, []);
  for (const e of edges) {
    adj.get(e.a)!.push({ to: e.b, w: e.weight });
    adj.get(e.b)!.push({ to: e.a, w: e.weight });
  }
  const label = new Map<string, string>();
  for (const id of order) label.set(id, id);
  const EPS = 1e-9;
  for (let iter = 0; iter < MAX_LP_ITERATIONS; iter++) {
    let changed = false;
    for (const id of order) {
      const neigh = adj.get(id)!;
      if (neigh.length === 0) continue;
      const totals = new Map<string, number>();
      for (const nb of neigh) {
        const lab = label.get(nb.to)!;
        totals.set(lab, (totals.get(lab) ?? 0) + nb.w);
      }
      let bestLabel = "";
      let bestWeight = -Infinity;
      for (const [lab, w] of totals) {
        if (w > bestWeight + EPS) {
          bestLabel = lab;
          bestWeight = w;
        } else if (Math.abs(w - bestWeight) <= EPS && (bestLabel === "" || cmpStr(lab, bestLabel) < 0)) {
          bestLabel = lab;
        }
      }
      if (bestLabel && label.get(id) !== bestLabel) {
        label.set(id, bestLabel);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const groups = new Map<string, string[]>();
  for (const id of order) {
    const lab = label.get(id)!;
    const g = groups.get(lab);
    if (g) g.push(id);
    else groups.set(lab, [id]);
  }
  return [...groups.values()]
    .filter((g) => g.length >= 2)
    .sort((x, y) => y.length - x.length || cmpStr(x[0], y[0]))
    .slice(0, MAX_COMMUNITIES)
    .map((g) => [...g]);
}

/* ------------------------------------------------------------------ */
/* Aristas puente (Tarjan low-link sobre multigrafo no dirigido)       */
/* ------------------------------------------------------------------ */

function computeBridgeEdges(ids: string[], edges: GraphEdge[]): Array<{ from: string; to: string }> {
  if (edges.length === 0) return [];
  const order = [...ids].sort(cmpStr);
  const adj = new Map<string, Array<{ to: string; edge: GraphEdge }>>();
  for (const id of order) adj.set(id, []);
  for (const e of edges) {
    adj.get(e.a)!.push({ to: e.b, edge: e });
    adj.get(e.b)!.push({ to: e.a, edge: e });
  }
  const disc = new Map<string, number>();
  const low = new Map<string, number>();
  let timer = 0;
  const found: GraphEdge[] = [];
  const dfs = (u: string, parentEdgeId: number): void => {
    disc.set(u, ++timer);
    low.set(u, timer);
    for (const { to, edge } of adj.get(u) ?? []) {
      /* Sólo se ignora la MISMA arista de vuelta: otra arista paralela hacia
       * el padre cuenta como camino alternativo (no es puente). */
      if (edge.id === parentEdgeId) continue;
      if (!disc.has(to)) {
        dfs(to, edge.id);
        low.set(u, Math.min(low.get(u)!, low.get(to)!));
        if (low.get(to)! > disc.get(u)!) found.push(edge);
      } else {
        low.set(u, Math.min(low.get(u)!, disc.get(to)!));
      }
    }
  };
  for (const id of order) {
    if (!disc.has(id)) dfs(id, -1);
  }
  return found.slice(0, MAX_BRIDGE_EDGES).map((e) => ({ from: e.from, to: e.to }));
}

/** Calcula centralidad, comunidades y aristas puente del mapa. */
export function computeAnalysisMetrics(doc: EnramadaDoc): EnramadaAnalysisMetrics {
  const { ids, edges } = buildGraph(doc);
  return {
    centrality: computeCentrality(ids, edges),
    communities: computeCommunities(ids, edges),
    bridgeEdges: computeBridgeEdges(ids, edges),
  };
}

/* ------------------------------------------------------------------ */
/* Perspectivas estructurales y efectivas                              */
/* ------------------------------------------------------------------ */

function nodeTitleOf(doc: EnramadaDoc, id: string): string {
  const nodes: unknown[] = Array.isArray(doc?.nodes) ? (doc.nodes as unknown[]) : [];
  for (const n of nodes) {
    if (!isRec(n) || n.id !== id) continue;
    if (typeof n.title === "string" && n.title.trim()) return n.title;
  }
  return id;
}

function shortTitle(raw: string, max = 32): string {
  const s = raw.replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

function joinList(items: string[], lang: Lang): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  const last = items[items.length - 1];
  const n = normLang(lang);
  const conj = cxT(lang, " y ", " and ", " e ", " et ", " und ");
  if (items.length === 2) return `${items[0]}${conj}${last}`;
  const head = items.slice(0, -1).join(n === "zh" || n === "ja" ? "、" : ", ");
  return `${head}${conj}${last}`;
}

/** Hasta 3 lentes estructurales (peso/centralidad, comunidades, puentes) con
 *  textos bilingües ES/EN. Si una lente no tiene datos, no se emite. */
export function buildStructuralPerspectives(doc: EnramadaDoc, lang: Lang): EnramadaPerspective[] {
  const metrics = computeAnalysisMetrics(doc);
  const out: EnramadaPerspective[] = [];

  /* Peso y centralidad: top nodos con centralidad > 0 (máx 24). */
  const central = Object.entries(metrics.centrality)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1] || cmpStr(a[0], b[0]));
  if (central.length > 0) {
    const nodes = central.slice(0, MAX_PERSPECTIVE_NODES).map(([id]) => id);
    const names = nodes.slice(0, 3).map((id) => shortTitle(nodeTitleOf(doc, id)));
    const quoted = names.map((s) => {
      if (isNewSixLang(lang)) return normLang(lang) === "ja" || normLang(lang) === "zh" ? `「${s}」` : `“${s}”`;
      return normLang(lang) === "en" || normLang(lang) === "pt" ? `"${s}"` : normLang(lang) === "de" ? `„${s}“` : `«${s}»`;
    });
    const idea = cxTf(lang, "Los nodos más centrales son {v}; su peso concentra la mayoría de conexiones.", "The most central nodes are {v}; their weight concentrates most connections.", { v: joinList(quoted, lang) }, "Os nós mais centrais são {v}; seu peso concentra a maioria das conexões.", "Les nœuds les plus centraux sont {v} ; leur poids concentre la majorité des connexions.", "Die zentralsten Knoten sind {v}; ihr Gewicht bündelt den Großteil der Verbindungen.");
    out.push({
      id: "metrics:weight",
      title: cxT(lang, "Peso y centralidad", "Weight and centrality", "Peso e centralidade", "Poids et centralité", "Gewicht und Zentralität"),
      idea,
      nodes,
      source: "metrics",
    });
  }

  /* Comunidades: unión de grupos (mayores primero, máx 24 nodos). */
  if (metrics.communities.length > 0) {
    const nodes: string[] = [];
    const seen = new Set<string>();
    for (const group of metrics.communities) {
      for (const id of group) {
        if (nodes.length >= MAX_PERSPECTIVE_NODES) break;
        if (seen.has(id)) continue;
        seen.add(id);
        nodes.push(id);
      }
      if (nodes.length >= MAX_PERSPECTIVE_NODES) break;
    }
    const n = metrics.communities.length;
    out.push({
      id: "metrics:communities",
      title: cxT(lang, "Comunidades", "Communities", "Comunidades", "Communautés", "Gemeinschaften"),
      idea: tf(cxT(lang, "El mapa se agrupa en {b_n} comunidades de nodos muy conectados.", "The map groups into {b_n} communities of closely connected nodes.", "O mapa se agrupa em {b_n} comunidades de nós muito conectados.", "La carte se regroupe en {b_n} communautés de nœuds très connectés.", "Die Karte gliedert sich in {b_n} Gemeinschaften eng verbundener Knoten."), { b_n: n }),
      nodes,
      source: "metrics",
    });
  }

  /* Conexiones puente: extremos de las aristas puente (máx 24 nodos). */
  if (metrics.bridgeEdges.length > 0) {
    const nodes: string[] = [];
    const seen = new Set<string>();
    for (const e of metrics.bridgeEdges) {
      for (const id of [e.from, e.to]) {
        if (nodes.length >= MAX_PERSPECTIVE_NODES) break;
        if (seen.has(id)) continue;
        seen.add(id);
        nodes.push(id);
      }
      if (nodes.length >= MAX_PERSPECTIVE_NODES) break;
    }
    const n = metrics.bridgeEdges.length;
    out.push({
      id: "metrics:bridges",
      title: cxT(lang, "Conexiones puente", "Bridge connections", "Conexões ponte", "Connexions ponts", "Brückenverbindungen"),
      idea: tf(cxT(lang, "{b_n} conexiones son puentes: al eliminar cualquiera, el mapa se parte en dos.", "{b_n} connections are bridges: removing any of them splits the map in two.", "{b_n} conexões são pontes: ao remover qualquer uma, o mapa se parte em dois.", "{b_n} connexions sont des ponts : en retirer une seule coupe la carte en deux.", "{b_n} Verbindungen sind Brücken: Wird auch nur eine entfernt, zerfällt die Karte in zwei Teile."), { b_n: n }),
      nodes,
      source: "metrics",
    });
  }

  return out;
}

/** Perspectivas efectivas: primero las de la IA (`id: "ai:" + p.id`) y luego
 *  las estructurales deterministas. */
export function effectiveAnalysisPerspectives(
  doc: EnramadaDoc,
  lang: Lang,
): EnramadaPerspective[] {
  const out: EnramadaPerspective[] = [];
  const analysis = isRec(doc?.analysis) ? doc.analysis : null;
  const rawPerspectives: unknown[] =
    analysis && Array.isArray(analysis.perspectives) ? (analysis.perspectives as unknown[]) : [];
  for (const p of rawPerspectives) {
    if (!isRec(p)) continue;
    const id = typeof p.id === "string" ? p.id : "";
    const title = typeof p.title === "string" ? p.title : "";
    const idea = typeof p.idea === "string" ? p.idea : "";
    const nodes = Array.isArray(p.nodes)
      ? p.nodes.filter((n): n is string => typeof n === "string")
      : [];
    if (!id || !title || !idea || nodes.length === 0) continue;
    out.push({ id: `ai:${id}`, title, idea, nodes: [...nodes], source: "ai" });
  }
  out.push(...buildStructuralPerspectives(doc, lang));
  return out;
}
