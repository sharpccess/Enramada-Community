














import { enramadaNodeBox, nodeById, type EnramadaMap, type EnramadaNode } from "./model";
import { isIconArtId } from "./iconLibrary";

/** Clave de preferencia (localStorage) de la modalidad en Presentar. */
export const ENRAMADA_TRAZO_KEY = "enramada.present.trazo";

/** Familia de la fuente manuscrita empaquetada (`public/fonts/trazo-mano.woff2`). */
export const TRAZO_FONT_FAMILY = "Enramada Trazo";
export const TRAZO_FONT_STACK = `"Enramada Trazo", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive`;
export const TRAZO_FONT_SPEC = `700 24px "Enramada Trazo"`;
export const TRAZO_FONT_URL = "/fonts/trazo-mano.woff2";
/** Sprite de la mano con rotulador (`public/trazo/mano.png`, líneas negras con alfa). */
export const TRAZO_HAND_URL = "/trazo/mano.png";
/** Punta del rotulador dentro del sprite (fracción 0..1 de ancho/alto). */
export const TRAZO_HAND_TIP = { ax: 0.0108, ay: 0.9913 } as const;
/** Alto del sprite en píxeles de pantalla (el renderer lo divide por el zoom). */
export const TRAZO_HAND_PX = 144;
/** Inclinación base de la mano (rad): más vertical para no tapar lo que se escribe. */
export const TRAZO_HAND_ROT = -0.24;

/** Fracción de la fase `edge` que crece el nexo (el resto es respiro). */
export const TRAZO_APPROACH = { edge: 0.2 } as const;
/** Fracciones de la fase `text` en que la mano entra (fundido) y se retira. */
export const TRAZO_HAND_FADE_IN = 0.08;
export const TRAZO_HAND_FADE_OUT = 0.1;





export const TRAZO_SLOWDOWN = 1 / 0.7;

export interface TrazoNodePhase {
  /** Fases crudas 0..1 (0 = sin empezar, 1 = terminada). */
  edge: number;
  body: number;
  plate: number;
  text: number;
  icon: number;
}

export const TRAZO_PHASE_ZERO: TrazoNodePhase = { edge: 0, body: 0, plate: 0, text: 0, icon: 0 };
export const TRAZO_PHASE_DONE: TrazoNodePhase = { edge: 1, body: 1, plate: 1, text: 1, icon: 1 };

export function cloneTrazoPhase(p: TrazoNodePhase): TrazoNodePhase {
  return { edge: p.edge, body: p.body, plate: p.plate, text: p.text, icon: p.icon };
}

export interface TrazoPlanInput {
  hasParent: boolean;
  /** Distancia mundo padre→hijo en px (0 en la raíz). */
  edgeLen: number;
  boxW: number;
  boxH: number;
  titleChars: number;
  noteChars: number;
  /** Hay icono/imagen/pegatina que entra con un pop al final del trazo. */
  hasIcon: boolean;
  
  hasText: boolean;
  
  speed?: number;
}

export interface TrazoPlan {
  edgeMs: number;
  bodyMs: number;
  plateMs: number;
  textMs: number;
  iconMs: number;
  totalMs: number;
  hasEdge: boolean;
  hasBody: boolean;
  hasText: boolean;
  hasIcon: boolean;
}

const clampN = (v: number, lo: number, hi: number): number => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo);

/**
 * Plan de tiempos de un paso: la placa y el icono aparecen solos (pop suave) y
 * la mano escribe despacio el texto (~83 ms por letra de título y ~49 ms por
 * letra de nota tras TRAZO_SLOWDOWN, es decir 58 y 34 ms base × 1/0,7; ritmo
 * pausado y con encanto). La velocidad divide todo.
 */
export function planTrazoInput(i: TrazoPlanInput): TrazoPlan {
  const speed = clampN(i.speed ?? 1, 0.25, 4);
  const hasEdge = !!i.hasParent;
  const edgeBase = hasEdge ? clampN(280 + Math.max(0, i.edgeLen) * 0.42, 360, 660) : 0;
  const bodyBase = clampN(240 + (Math.max(0, i.boxW) + Math.max(0, i.boxH)) * 0.16, 280, 420);
  const titleChars = Math.max(0, Math.floor(i.titleChars || 0));
  const noteChars = Math.max(0, Math.floor(i.noteChars || 0));
  const hasText = !!i.hasText && titleChars + noteChars > 0;
  const plateBase = hasText ? 240 : 0;
  const textBase = hasText ? clampN(titleChars * 58 + noteChars * 34, 520, 3400) : 0;
  const hasIcon = !!i.hasIcon;
  const iconBase = hasIcon ? 280 : 0;
  /* Escala común (ralentización × velocidad) y redondeo por fase: el total es
   * siempre la suma de las fases ya redondeadas. */
  const scale = TRAZO_SLOWDOWN / speed;
  const edgeMs = Math.round(edgeBase * scale);
  const bodyMs = Math.round(bodyBase * scale);
  const plateMs = Math.round(plateBase * scale);
  const textMs = Math.round(textBase * scale);
  const iconMs = Math.round(iconBase * scale);
  const totalMs = edgeMs + bodyMs + plateMs + textMs + iconMs;
  return {
    edgeMs,
    bodyMs,
    plateMs,
    textMs,
    iconMs,
    totalMs,
    hasEdge,
    hasBody: true,
    hasText,
    hasIcon,
  };
}

/** Plan de un nodo del mapa (usa su caja real, título, nota y decoración). */
export function planTrazoForNode(node: EnramadaNode, map: EnramadaMap, speed = 1): TrazoPlan {
  const isRoot = !node.parentId;
  const parent = node.parentId ? nodeById(map, node.parentId) : null;
  const edgeLen = parent ? Math.hypot(node.x - parent.x, node.y - parent.y) : 0;
  let boxW = 120;
  let boxH = 70;
  try {
    const box = enramadaNodeBox(node, isRoot);
    boxW = box.w;
    boxH = box.h;
  } catch {
    // nodo raro: caja por defecto
  }
  const custom = !!(node.smartArt || node.tablero  || node.picture);
  const titleChars = custom ? 0 : String(node.title ?? "").length;
  const noteChars = custom ? 0 : Math.min(190, String(node.note ?? "").length);
  const hasIcon = !custom && !!(isIconArtId(node.iconArt) || node.icon || node.image || node.href);
  return planTrazoInput({
    hasParent: !!parent,
    edgeLen,
    boxW,
    boxH,
    titleChars,
    noteChars,
    hasIcon,
    hasText: !custom,
    speed,
  });
}

/** Fases crudas 0..1 en `elapsedMs` desde el inicio del paso. */
export function trazoPhaseAt(plan: TrazoPlan, elapsedMs: number): TrazoNodePhase {
  const el = Number.isFinite(elapsedMs) ? elapsedMs : 0;
  const eMs = Math.max(0, plan.edgeMs);
  const bMs = Math.max(0, plan.bodyMs);
  const pMs = Math.max(0, plan.plateMs ?? 0);
  const tMs = Math.max(0, plan.textMs);
  const iMs = Math.max(0, plan.iconMs);
  const bStart = eMs;
  const pStart = bStart + bMs;
  const tStart = pStart + pMs;
  const iStart = tStart + tMs;
  const ramp = (start: number, ms: number): number => {
    if (ms <= 0) return el >= start ? 1 : 0;
    return clampN((el - start) / ms, 0, 1);
  };
  return {
    edge: ramp(0, eMs),
    body: ramp(bStart, bMs),
    plate: ramp(pStart, pMs),
    text: ramp(tStart, tMs),
    icon: ramp(iStart, iMs),
  };
}

/** Fracción de TRAZO visible (0..1) a partir de la fase cruda y su aproximación. */
export function trazoStrokeFrac(raw: number, approach: number): number {
  const r = clampN(raw, 0, 1);
  if (r <= 0) return 0;
  if (r >= 1) return 1;
  const a = clampN(approach, 0, 0.9);
  if (a <= 0) return r;
  return clampN((r - a) / (1 - a), 0, 1);
}

/** ¿La fase sigue en curso (queda algo por trazar)? */
export function trazoPhaseActive(p: TrazoNodePhase | null | undefined): boolean {
  if (!p) return false;
  return p.edge < 1 || p.body < 1 || p.plate < 1 || p.text < 1 || p.icon < 1;
}

/** ¿Alguna fase ha empezado ya (aunque sea aproximación)? */
export function trazoPhaseStarted(p: TrazoNodePhase | null | undefined): boolean {
  if (!p) return false;
  return p.edge > 0 || p.body > 0 || p.plate > 0 || p.text > 0 || p.icon > 0 || p.edge >= 1 || p.body >= 1 || p.plate >= 1 || p.text >= 1 || p.icon >= 1;
}

/** Preferencia persistida de la modalidad (off por defecto). */
export function readTrazoMode(): boolean {
  try {
    return localStorage.getItem(ENRAMADA_TRAZO_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeTrazoMode(on: boolean): void {
  try {
    localStorage.setItem(ENRAMADA_TRAZO_KEY, on ? "1" : "0");
  } catch {
    // sin almacenamiento
  }
}

export function cleanTrazoMode(v: unknown): boolean {
  return v === true || v === 1 || v === "1" || v === "on";
}

/** Luminancia relativa aproximada (0..1) de un color #rrggbb. */
export function colorLuminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(typeof hex === "string" ? hex.trim() : "");
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Tinta del rotulador para un fondo: clara sobre oscuro, oscura sobre claro. */
export function trazoInkFor(bgHex: string, lightInk = "#fff7ea", darkInk = "#1d1a17"): string {
  return colorLuminance(bgHex) > 0.56 ? darkInk : lightInk;
}
