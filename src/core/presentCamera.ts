











export interface PresentCameraPref {
  mode: "fixed";
  /** Fracción visible del mapa (0.08..1; 1 = todo el mapa encaja). */
  framing: number;
}

export type PresentCameraLevelId = "cerca" | "medio" | "amplio" | "muy-amplio" | "completo";
export type PresentCameraLevelState = PresentCameraLevelId | "personalizado";

export interface PresentCameraLevel {
  id: PresentCameraLevelId;
  framing: number;
  nameEs: string;
  nameEn: string;
}

/** Niveles predefinidos de encuadre fijo (de más cerca a todo el mapa). */
export const PRESENT_CAMERA_LEVELS: readonly PresentCameraLevel[] = [
  { id: "cerca", framing: 0.2, nameEs: "Cerca", nameEn: "Close" },
  { id: "medio", framing: 0.34, nameEs: "Medio", nameEn: "Medium" },
  { id: "amplio", framing: 0.5, nameEs: "Amplio", nameEn: "Wide" },
  { id: "muy-amplio", framing: 0.7, nameEs: "Muy amplio", nameEn: "Very wide" },
  { id: "completo", framing: 1, nameEs: "Completo", nameEn: "Full" },
];

export const PRESENT_CAMERA_FRAMING_MIN = 0.08;
export const PRESENT_CAMERA_FRAMING_MAX = 1;
export const PRESENT_CAMERA_FRAMING_STEP = 0.02;
export const PRESENT_CAMERA_FRAMING_NUDGE = 0.04;
export const PRESENT_CAMERA_FRAMING_DEFAULT = 0.34;

/** Número finito a partir de número o cadena numérica; resto → NaN. */
function cameraNumber(v: unknown): number {
  return typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
}

/**
 * Fracción visible sana: finita, acotada a 0.08..1 y redondeada a 2 decimales;
 * basura/ausente/NaN → 0.34 (nivel «medio»).
 */
export function cleanPresentCameraFraming(v: unknown): number {
  const n = cameraNumber(v);
  if (!Number.isFinite(n)) return PRESENT_CAMERA_FRAMING_DEFAULT;
  const clamped = Math.max(PRESENT_CAMERA_FRAMING_MIN, Math.min(PRESENT_CAMERA_FRAMING_MAX, n));
  return Math.round(clamped * 100) / 100;
}

/**
 * Nivel que corresponde a un `framing` limpio: preset si coincide (diferencia
 * ≤ 0.005); si no, "personalizado".
 */
export function presentCameraLevelOf(framing: unknown): PresentCameraLevelState {
  const f = cleanPresentCameraFraming(framing);
  const hit = PRESENT_CAMERA_LEVELS.find((lvl) => Math.abs(lvl.framing - f) <= 0.005);
  return hit ? hit.id : "personalizado";
}

/** Nivel por id (fallback al de «medio» si el id no existe). */
export function presentCameraLevel(id: PresentCameraLevelId): PresentCameraLevel {
  return (
    PRESENT_CAMERA_LEVELS.find((lvl) => lvl.id === id) ??
    PRESENT_CAMERA_LEVELS.find((lvl) => lvl.id === "medio") ??
    PRESENT_CAMERA_LEVELS[0]
  );
}

/**
 * Ajuste fino con teclas + / −: `dir` 1 acerca (framing − 0.04), -1 aleja
 * (framing + 0.04); limpia, acota y redondea a 2 decimales.
 */
export function presentCameraNudgeFraming(framing: unknown, dir: 1 | -1): number {
  const delta = dir === 1 ? -PRESENT_CAMERA_FRAMING_NUDGE : PRESENT_CAMERA_FRAMING_NUDGE;
  return cleanPresentCameraFraming(cleanPresentCameraFraming(framing) + delta);
}

/**
 * Preferencia saneada; null si no es una preferencia válida de cámara fija.
 * Acepta el formato nuevo `{ mode: "fixed"|true, framing }` y migra el LEGADO
 * `{ mode: "fixed"|true, zoom }` (sin framing) con `framing = 1 / zoom`
 * (zoom 1→1, 1.5→0.67, 2→0.5, 3→0.33, 0.7→1 por tope).
 */
export function cleanPresentCamera(v: unknown): PresentCameraPref | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { mode?: unknown; framing?: unknown; zoom?: unknown };
  if (o.mode !== "fixed" && o.mode !== true) return null;
  if (o.framing !== undefined) {
    return { mode: "fixed", framing: cleanPresentCameraFraming(o.framing) };
  }
  if ("zoom" in o) {
    return { mode: "fixed", framing: cleanPresentCameraFraming(1 / cameraNumber(o.zoom)) };
  }
  return { mode: "fixed", framing: PRESENT_CAMERA_FRAMING_DEFAULT };
}

/** Fracción visible (0.08..1) si la preferencia pide encuadre fijo; null = dinámica. */
export function presentCameraFixedFraming(pref: PresentCameraPref | null | undefined): number | null {
  const clean = cleanPresentCamera(pref);
  return clean ? clean.framing : null;
}

/** Igualdad estructural de dos preferencias (null = ausente). */
export function samePresentCamera(a: unknown, b: unknown): boolean {
  const ca = cleanPresentCamera(a);
  const cb = cleanPresentCamera(b);
  if (!ca || !cb) return ca === cb;
  return ca.mode === cb.mode && ca.framing === cb.framing;
}
