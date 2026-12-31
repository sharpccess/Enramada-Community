


















import { ENRAMADA_DEFAULT_LAYOUT, autoLayoutForMap, isEnramadaLayout, type EnramadaLayout } from "./layout";
import type { EnramadaMap } from "./model";
import type { TreeSkeletonOrientation } from "./edgeLanes";
import type { GroupContourMode } from "./render";

export type PresentTraceMode = "free" | "structured";

export type PresentTraceEditorMode = "free" | "hybrid" | "structured";

/** Sanea un valor crudo: sólo "free" | "structured"; resto → undefined. */
export function cleanPresentTraceMode(raw: unknown): PresentTraceMode | undefined {
  return raw === "free" || raw === "structured" ? raw : undefined;
}

/** Igualdad de dos modos (limpios; undefined = ausente). */
export function samePresentTraceMode(a: unknown, b: unknown): boolean {
  return cleanPresentTraceMode(a) === cleanPresentTraceMode(b);
}

/**
 * Modo efectivo: la elección explícita guardada gana; si no hay, sigue al
 * editor: `editorMode === "free"` → "free"; cualquier otro (hybrid, structured,
 * ausente/legado) → "structured".
 */
export function presentTraceModeOf(
  stored: unknown,
  editorMode?: PresentTraceEditorMode | string | null,
): PresentTraceMode {
  const explicit = cleanPresentTraceMode(stored);
  if (explicit) return explicit;
  return editorMode === "free" ? "free" : "structured";
}

/** Lo que viaja a exports/HTML: modo + disposición activa (opcional). */
export interface PresentTraceSpec {
  mode: PresentTraceMode;
  layout?: EnramadaLayout | null;
}

/** Configuración concreta del renderer (mismos campos que `EnramadaRenderer`). */
export interface PresentRenderTrace {
  treeSkeleton: TreeSkeletonOrientation | null;
  groupContour: GroupContourMode;
}

/**
 * Traduce modo + disposición + mapa a la configuración del renderer siguiendo
 * la tabla del editor (`Stage.tsx`). En `free` (o cualquier modo no
 * estructurado) devuelve el aspecto orgánico actual.
 */
export function traceRenderOf(
  mode: unknown,
  layout?: EnramadaLayout | null,
  map?: EnramadaMap | null,
): PresentRenderTrace {
  if (cleanPresentTraceMode(mode) !== "structured") {
    return { treeSkeleton: null, groupContour: "organic" };
  }
  const raw = isEnramadaLayout(layout) ? layout : ENRAMADA_DEFAULT_LAYOUT;
  const resolved: EnramadaLayout =
    raw === "auto" ? (map ? autoLayoutForMap(map) : ENRAMADA_DEFAULT_LAYOUT) : raw;
  const treeSkeleton: TreeSkeletonOrientation | null =
    resolved === "right" || resolved === "left" || resolved === "both"
      ? "horizontal"
      : resolved === "org" || resolved === "tree"
        ? "vertical"
        : resolved === "radial"
          ? "radial"
          : null;
  return { treeSkeleton, groupContour: "mind" };
}

/**
 * Resuelve una spec de export (tolerante: null/basura → libre/orgánico) para
 * un mapa concreto (el `auto` depende de la forma del mapa de cada escena).
 */
export function resolvePresentTraceForMap(
  spec: PresentTraceSpec | null | undefined,
  map?: EnramadaMap | null,
): PresentRenderTrace {
  const s = spec && typeof spec === "object" ? spec : null;
  const mode: PresentTraceMode = cleanPresentTraceMode(s?.mode) ?? "free";
  const layout = s?.layout && isEnramadaLayout(s.layout) ? s.layout : null;
  return traceRenderOf(mode, layout, map);
}
