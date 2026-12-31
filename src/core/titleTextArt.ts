/**
 * TextArt del TÍTULO del nodo (A7): acabado gráfico + tamaño S/M/L.
 * Reutiliza los estilos y paletas del TextArt de nexos; la fuente de verdad
 * vive en `node.titleTextArt`. Un nodo con imagen (`node.image`) tiene
 * prioridad de imagen: el renderer/póster omiten el TextArt del título.
 */
import {
  ENRAMADA_LINK_TEXT_ART_IDS,
  cleanEnramadaLinkTextArt,
  type EnramadaLinkTextArt,
} from "./linkText";

export type TitleTextArtSize = "S" | "M" | "L";
export const TITLE_TEXT_ART_SIZES: readonly TitleTextArtSize[] = ["S", "M", "L"] as const;
export const TITLE_TEXT_ART_SCALE: Record<TitleTextArtSize, number> = { S: 1, M: 1.15, L: 1.35 };
export const TITLE_TEXT_ART_DEFAULT_SIZE: TitleTextArtSize = "M";

export interface TitleTextArt {
  style: EnramadaLinkTextArt;
  size: TitleTextArtSize;
}

export function isTitleTextArtStyle(v: unknown): v is EnramadaLinkTextArt {
  return typeof v === "string" && (ENRAMADA_LINK_TEXT_ART_IDS as readonly string[]).includes(v);
}

export function cleanTitleTextArtSize(raw: unknown): TitleTextArtSize | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  if (s === "s" || s === "small" || s === "chico" || s === "pequeno") return "S";
  if (s === "m" || s === "medium" || s === "medio") return "M";
  if (s === "l" || s === "large" || s === "grande") return "L";
  return undefined;
}

export function cleanTitleTextArt(raw: unknown): TitleTextArt | undefined {
  if (typeof raw === "string") {
    const style = cleanEnramadaLinkTextArt(raw);
    return style ? { style, size: TITLE_TEXT_ART_DEFAULT_SIZE } : undefined;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const style = cleanEnramadaLinkTextArt(r.style ?? r.art ?? r.finish);
  if (!style) return undefined;
  const size = cleanTitleTextArtSize(r.size) ?? TITLE_TEXT_ART_DEFAULT_SIZE;
  return { style, size };
}

export function sameTitleTextArt(a: unknown, b: unknown): boolean {
  const ca = cleanTitleTextArt(a);
  const cb = cleanTitleTextArt(b);
  if (!ca && !cb) return true;
  if (!ca || !cb) return false;
  return ca.style === cb.style && ca.size === cb.size;
}
