















export type EnramadaSensationId =
  | "hiperespacio"
  | "salto"
  | "revelacion"
  | "apertura"
  | "tension"
  | "climax"
  | "calma"
  | "cierre";

export type EnramadaSensationChoice = EnramadaSensationId | "auto" | "none";


export type EnramadaSensationIntensity = "off" | "soft" | "medium" | "strong";
/** Fuerza efectiva de una llegada (sin `off`: eso apaga la sensación). */
export type EnramadaSensationStrength = "soft" | "medium" | "strong";
/** Override de fuerza por nodo; ausente/auto = hereda la global. */
export type EnramadaSensationNodeStrength = "auto" | "soft" | "strong";

export const ENRAMADA_SENSATION_INTENSITIES: readonly { id: EnramadaSensationIntensity; labelEs: string; labelEn: string; labelPt: string }[] = [
  { id: "off", labelEs: "Apagadas", labelEn: "Off", labelPt: "Desligadas" },
  { id: "soft", labelEs: "Suave", labelEn: "Soft", labelPt: "Suave" },
  { id: "medium", labelEs: "Media", labelEn: "Medium", labelPt: "Média" },
  { id: "strong", labelEs: "Intensa", labelEn: "Strong", labelPt: "Intensa" },
] as const;

export const ENRAMADA_SENSATION_INTENSITY_KEY = "enramada.present.sensationIntensity";
/* Apagadas por defecto: las sensaciones cinematográficas son opt-in manual. */
export const ENRAMADA_SENSATION_INTENSITY_DEFAULT: EnramadaSensationIntensity = "off";

export function cleanSensationIntensity(raw: unknown): EnramadaSensationIntensity {
  return raw === "off" || raw === "soft" || raw === "medium" || raw === "strong" ? raw : ENRAMADA_SENSATION_INTENSITY_DEFAULT;
}

export function cleanNodeSensationStrength(raw: unknown): "soft" | "strong" | undefined {
  return raw === "soft" || raw === "strong" ? raw : undefined;
}

/** Fuerza efectiva: override del nodo > global; `off` global apaga todo. */
export function resolveSensationStrength(
  node: { sensationStrength?: unknown } | null | undefined,
  intensity: unknown,
): EnramadaSensationStrength | null {
  const g = cleanSensationIntensity(intensity);
  if (g === "off") return null;
  const own = cleanNodeSensationStrength(node?.sensationStrength);
  return own ?? (g as EnramadaSensationStrength);
}

export function sensationStrengthFactor(s: EnramadaSensationStrength | string | null | undefined): number {
  return s === "soft" ? 0.55 : s === "strong" ? 1.15 : s === "medium" ? 0.85 : 0.85;
}

/** Color de la estela/aura de nexos para una sensación (hex; fallback accent). */
export function sensationGlowColors(id: unknown, accent?: unknown, accent2?: unknown): { main: string; core: string } {
  const a = typeof accent === "string" && /^#[0-9a-f]{6}$/i.test(accent) ? accent.toLowerCase() : "#ffb347";
  const a2 = typeof accent2 === "string" && /^#[0-9a-f]{6}$/i.test(accent2) ? accent2.toLowerCase() : "#61e8ff";
  switch (id) {
    case "hiperespacio":
      return { main: a2, core: "#ffffff" };
    case "salto":
      return { main: mix(a2, "#ffffff", 0.35), core: "#ffffff" };
    case "revelacion":
      return { main: a, core: "#fff6dc" };
    case "apertura":
      return { main: a2, core: "#ffffff" };
    case "tension":
      return { main: mix(a, "#ff4d4d", 0.35), core: "#ffe9e0" };
    case "climax":
      return { main: a, core: "#ffffff" };
    case "calma":
      return { main: a2, core: mix(a, "#ffffff", 0.5) };
    case "cierre":
      return { main: a, core: "#fff1d6" };
    default:
      return { main: a, core: "#ffffff" };
  }
}

export type EnramadaSensationFamily = "viaje" | "revelacion" | "tension" | "calma";

export interface EnramadaSensationDef {
  id: EnramadaSensationId;
  family: EnramadaSensationFamily;
  labelEs: string;
  labelEn: string;
  labelPt: string;
  descEs: string;
  descEn: string;
  descPt: string;
  /** Duración típica de la receta (ms). */
  durationMs: number;
}

export interface EnramadaSensationFamilyDef {
  id: EnramadaSensationFamily;
  labelEs: string;
  labelEn: string;
  labelPt: string;
}

export const ENRAMADA_SENSATION_FAMILIES: readonly EnramadaSensationFamilyDef[] = [
  { id: "viaje", labelEs: "Viaje hiperespacio", labelEn: "Hyperspace travel", labelPt: "Viagem hiperespaço" },
  { id: "revelacion", labelEs: "Revelación y descubrimiento", labelEn: "Reveal & discovery", labelPt: "Revelação e descoberta" },
  { id: "tension", labelEs: "Tensión y clímax", labelEn: "Tension & climax", labelPt: "Tensão e clímax" },
  { id: "calma", labelEs: "Calma y cierre", labelEn: "Calm & closing", labelPt: "Calma e encerramento" },
] as const;

export const ENRAMADA_SENSATIONS: readonly EnramadaSensationDef[] = [
  {
    id: "hiperespacio",
    family: "viaje",
    labelEs: "Hiperespacio",
    labelEn: "Hyperspace",
    labelPt: "Hiperespaço",
    descEs: "Túnel de estrellas y líneas de velocidad: la escena acelera y atraviesa el espacio.",
    descEn: "Star tunnel and speed streaks: the scene accelerates through space.",
    descPt: "Túnel de estrelas e linhas de velocidade: a cena acelera e atravessa o espaço.",
    durationMs: 2200,
  },
  {
    id: "salto",
    family: "viaje",
    labelEs: "Salto de luz",
    labelEn: "Light jump",
    labelPt: "Salto de luz",
    descEs: "Impulso instantáneo con destello, estelas y golpe de cámara.",
    descEn: "Instant boost with flash, streaks and a camera punch.",
    descPt: "Impulso instantâneo com flash, rastros e impacto de câmera.",
    durationMs: 1400,
  },
  {
    id: "revelacion",
    family: "revelacion",
    labelEs: "Revelación",
    labelEn: "Reveal",
    labelPt: "Revelação",
    descEs: "Rayos de luz que se abren desde el centro con acercamiento suave.",
    descEn: "Rays of light opening from the center with a gentle push-in.",
    descPt: "Raios de luz que se abrem a partir do centro com aproximação suave.",
    durationMs: 1900,
  },
  {
    id: "apertura",
    family: "revelacion",
    labelEs: "Apertura",
    labelEn: "Opening",
    labelPt: "Abertura",
    descEs: "Iris luminoso que se despliega y hace florecer la escena.",
    descEn: "Luminous iris unfolding and letting the scene bloom.",
    descPt: "Íris luminosa que se desdobra e faz a cena florescer.",
    durationMs: 1800,
  },
  {
    id: "tension",
    family: "tension",
    labelEs: "Tensión",
    labelEn: "Tension",
    labelPt: "Tensão",
    descEs: "Viñeta que late y líneas que convergen: expectativa antes del siguiente paso.",
    descEn: "Pulsing vignette and converging lines: anticipation before the next step.",
    descPt: "Vinheta que pulsa e linhas que convergem: expectativa antes do próximo passo.",
    durationMs: 2000,
  },
  {
    id: "climax",
    family: "tension",
    labelEs: "Clímax",
    labelEn: "Climax",
    labelPt: "Clímax",
    descEs: "Onda de choque, destello y sacudida breve para el momento cumbre.",
    descEn: "Shockwave, flash and a brief shake for the peak moment.",
    descPt: "Onda de choque, flash e tremor breve para o momento culminante.",
    durationMs: 1500,
  },
  {
    id: "calma",
    family: "calma",
    labelEs: "Calma",
    labelEn: "Calm",
    labelPt: "Calma",
    descEs: "Luz que respira y bokeh flotante: pausa para asimilar.",
    descEn: "Breathing light and floating bokeh: a pause to absorb.",
    descPt: "Luz que respira e bokeh flutuante: pausa para assimilar.",
    durationMs: 2200,
  },
  {
    id: "cierre",
    family: "calma",
    labelEs: "Cierre",
    labelEn: "Closing",
    labelPt: "Encerramento",
    descEs: "Halo cálido, bokeh que asciende y cámara que se retira despacio.",
    descEn: "Warm halo, rising bokeh and camera gently pulling back.",
    descPt: "Halo quente, bokeh que sobe e câmera que recua devagar.",
    durationMs: 2200,
  },
] as const;

export function isEnramadaSensationId(raw: unknown): raw is EnramadaSensationId {
  return typeof raw === "string" && ENRAMADA_SENSATIONS.some((s) => s.id === raw);
}

/** Valida el valor guardado en `node.sensation` (undefined = automático). */
export function cleanNodeSensation(raw: unknown): EnramadaSensationChoice | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (raw === "auto" || raw === "none") return raw;
  if (isEnramadaSensationId(raw)) return raw;
  return undefined;
}

export function enramadaSensation(id: unknown): EnramadaSensationDef | null {
  for (const s of ENRAMADA_SENSATIONS) if (s.id === id) return s;
  return null;
}

export function sensationDurationMs(id: unknown): number {
  const def = enramadaSensation(id);
  return def ? def.durationMs : 1800;
}

/* ------------------------------------------------------------------ */
/* Resolución automática por nodo                                      */
/* ------------------------------------------------------------------ */

export interface SensationResolveContext {
  index: number;
  total: number;
  depth?: number;
}

interface SensationNodeLike {
  sensation?: unknown;
  sensationStrength?: unknown;
  act?: unknown;
  effect?: unknown;
  title?: unknown;
  note?: unknown;
  content?: unknown;
  href?: unknown;
}

const EFFECT_SENSATION: Record<string, EnramadaSensationId> = {
  assembly: "apertura",
  bloom: "revelacion",
  fireworks: "climax",
  confetti: "climax",
  chest: "salto",
  rocket: "salto",
  stars: "calma",
  snow: "calma",
  petals: "calma",
  leaves: "calma",
  aurora: "hiperespacio",
  portal: "hiperespacio",
  blackhole: "hiperespacio",
  galaxy: "hiperespacio",
  hammer: "salto",
  gears: "apertura",
  bulb: "revelacion",
  scales: "tension",
  key: "apertura",
  flag: "climax",
  shield: "tension",
  beacon: "revelacion",
  bridge: "apertura",
  hourglass: "tension",
  bloque: "salto",
};

/**
 * Resuelve la sensación de un nodo: override explícito (`none`/id) o
 * sugerencia automática SOLO en momentos clave (actos, raíz, cierre y nodos
 * con efecto especial). Los nodos normales no llevan sensación automática.
 */
export function resolveNodeSensation(
  node: SensationNodeLike | null | undefined,
  ctx: SensationResolveContext = { index: 0, total: 1 },
): EnramadaSensationId | null {
  if (!node || typeof node !== "object") return null;
  const raw = node.sensation;
  if (raw === "none") return null;
  if (isEnramadaSensationId(raw)) return raw;

  const act = node.act && typeof node.act === "object" ? (node.act as { kind?: unknown; title?: unknown; subtitle?: unknown }) : null;
  const actKind = typeof act?.kind === "string" ? act.kind : "";
  if (actKind === "opening") return "revelacion";
  if (actKind === "climax") return "climax";
  if (actKind === "closing") return "cierre";
  if (actKind === "act") return "tension";

  if (typeof node.effect === "string" && EFFECT_SENSATION[node.effect]) return EFFECT_SENSATION[node.effect];

  if (ctx.total > 1 && ctx.index === 0) return "revelacion";
  if (ctx.total > 1 && ctx.index === ctx.total - 1) return "cierre";
  return null;
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

export interface SensationCameraImpulse {
  zoomMul: number;
  /** Desplazamiento horizontal como fracción del ancho del viewport. */
  dxFrac: number;
  /** Desplazamiento vertical como fracción del alto del viewport. */
  dyFrac: number;
}

export function sensationCameraImpulse(id: unknown, uRaw: number): SensationCameraImpulse {
  const u = clamp01(uRaw);
  const none = { zoomMul: 1, dxFrac: 0, dyFrac: 0 };
  if (!isEnramadaSensationId(id)) return none;
  const env = Math.sin(Math.PI * u);
  switch (id) {
    case "hiperespacio": {
      const warp = u < 0.7 ? easeInCubic(u / 0.7) : 1 - easeOutCubic((u - 0.7) / 0.3);
      const settle = u > 0.7 ? easeOutCubic((u - 0.7) / 0.3) : 0;
      return { zoomMul: 1 + 0.2 * warp - 0.05 * settle, dxFrac: 0, dyFrac: 0 };
    }
    case "salto": {
      const punch = u < 0.35 ? easeOutCubic(u / 0.35) : 1 - easeOutCubic((u - 0.35) / 0.65);
      return { zoomMul: 1 + 0.11 * punch, dxFrac: 0, dyFrac: 0 };
    }
    case "revelacion":
      return { zoomMul: 1 + 0.07 * easeOutCubic(u), dxFrac: 0, dyFrac: 0 };
    case "apertura":
      return { zoomMul: 1 + 0.055 * easeOutCubic(u), dxFrac: 0, dyFrac: 0 };
    case "tension":
      return { zoomMul: 1 + 0.045 * easeInOutCubic(u), dxFrac: 0, dyFrac: 0 };
    case "climax": {
      const hit = Math.max(0, 1 - u * 2.2);
      const osc = Math.sin(u * 46);
      return {
        zoomMul: 1 + 0.085 * (1 - easeOutCubic(u)),
        dxFrac: 0.014 * hit * osc,
        dyFrac: 0.011 * hit * Math.cos(u * 39),
      };
    }
    case "calma":
      return { zoomMul: 1 + 0.018 * env, dxFrac: 0, dyFrac: 0 };
    case "cierre": {
      const back = easeOutCubic(u);
      return { zoomMul: 1 - 0.03 * back, dxFrac: 0, dyFrac: 0 };
    }
    default:
      return none;
  }
}

/* ------------------------------------------------------------------ */
/* Dibujo procedural (Canvas 2D puro)                                  */
/* ------------------------------------------------------------------ */

export interface SensationPalette {
  accent?: string;
  accent2?: string;
}

export interface SensationDrawOptions {
  reduced?: boolean;
}

function clamp01(v: number): number {
  return !Number.isFinite(v) ? 0 : v < 0 ? 0 : v > 1 ? 1 : v;
}

function fin(v: unknown, fb = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fb;
}

function easeOutCubic(u: number): number {
  const x = clamp01(u);
  return 1 - Math.pow(1 - x, 3);
}

function easeInCubic(u: number): number {
  const x = clamp01(u);
  return x * x * x;
}

function easeInOutCubic(u: number): number {
  const x = clamp01(u);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smoothstep(a: number, b: number, x: number): number {
  if (a === b) return x >= b ? 1 : 0;
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return [255, 179, 71];
  let h = m[1];
  if (h.length === 3) h = `${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp01(a).toFixed(3)})`;
}

function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const k = clamp01(t);
  const ch = (i: number): number => Math.round(ca[i] + (cb[i] - ca[i]) * k);
  return `rgb(${ch(0)},${ch(1)},${ch(2)})`;
}

function fadeEnvelope(u: number, inEnd = 0.14, outStart = 0.78): number {
  return smoothstep(0, inEnd, u) * (1 - smoothstep(outStart, 1, u));
}

function drawHiperespacio(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.hypot(W, H) * 0.55;
  const warp = u < 0.7 ? easeInCubic(u / 0.7) : 1 - easeOutCubic((u - 0.7) / 0.3);
  const fade = fadeEnvelope(u, 0.1, 0.84);
  if (fade <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = fade;
  /* Velocidad: líneas radiales que se disparan hacia afuera. */
  const streaks = 84;
  for (let i = 0; i < streaks; i++) {
    const ang = hash(i + 3) * Math.PI * 2;
    const seed = hash(i * 3.17 + 11);
    const phase = (seed + u * (0.55 + warp * 1.5)) % 1;
    const r0 = R * (0.04 + phase * phase * 0.95);
    const len = R * (0.02 + 0.12 * warp * phase);
    const r1 = Math.min(R * 1.1, r0 + len);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const mixT = (i % 5) / 4;
    ctx.strokeStyle = mix(p.accent2, i % 4 === 0 ? "#ffffff" : p.accent, mixT);
    ctx.globalAlpha = fade * (0.18 + 0.62 * warp) * (0.35 + 0.65 * phase);
    ctx.lineWidth = Math.max(1, Math.min(W, H) * (0.0009 + 0.0022 * warp * phase));
    ctx.beginPath();
    ctx.moveTo(cx + ca * r0, cy + sa * r0);
    ctx.lineTo(cx + ca * r1, cy + sa * r1);
    ctx.stroke();
  }
  /* Anillos del túnel en perspectiva. */
  for (let j = 0; j < 5; j++) {
    const pr = (hash(j * 9.1 + 2) + u * (0.5 + warp * 0.9)) % 1;
    const rad = R * (0.06 + pr * pr * 0.72);
    ctx.globalAlpha = fade * 0.28 * (1 - pr) * warp;
    ctx.strokeStyle = rgba(j % 2 === 0 ? p.accent2 : p.accent, 0.8);
    ctx.lineWidth = Math.max(1.5, Math.min(W, H) * 0.0022 * (1 - pr * 0.5));
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad, rad * 1.28, Math.sin(u * 6 + j) * 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  /* Halo central y flash de salida. */
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.18 + warp * 0.24));
  glow.addColorStop(0, rgba("#ffffff", 0.35 + 0.25 * warp));
  glow.addColorStop(0.35, rgba(p.accent2, 0.22 * warp));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  if (u > 0.72) {
    const out = smoothstep(0.72, 0.9, u) * (1 - smoothstep(0.9, 1, u));
    ctx.globalAlpha = out * 0.36;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function drawSalto(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.hypot(W, H) * 0.56;
  const fade = fadeEnvelope(u, 0.08, 0.72);
  if (fade <= 0.002) return;
  const punch = u < 0.3 ? easeOutCubic(u / 0.3) : 1 - easeOutCubic((u - 0.3) / 0.7);
  ctx.save();
  ctx.globalAlpha = fade;
  /* Estelas horizontales sesgadas + radiales. */
  for (let i = 0; i < 46; i++) {
    const ang = hash(i + 5) * Math.PI * 2;
    const bias = i % 3 === 0 ? 0.35 : 1;
    const dirX = Math.cos(ang);
    const dirY = Math.sin(ang) * bias;
    const dist = (0.12 + hash(i * 2.3 + 7) * 0.7) * R * (0.3 + punch * 0.85);
    const len = R * (0.08 + 0.2 * punch) * (0.4 + hash(i * 5.1));
    ctx.strokeStyle = i % 4 === 0 ? "#ffffff" : i % 2 === 0 ? p.accent2 : p.accent;
    ctx.globalAlpha = fade * (0.35 + 0.55 * punch);
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0026 * (0.5 + hash(i + 9)));
    ctx.beginPath();
    ctx.moveTo(cx + dirX * dist, cy + dirY * dist);
    ctx.lineTo(cx + dirX * (dist + len), cy + dirY * (dist + len));
    ctx.stroke();
  }
  /* Anillo de impulso y destello. */
  const ring = easeOutCubic(clamp01(u / 0.55));
  ctx.globalAlpha = fade * 0.55 * (1 - ring * 0.6);
  ctx.strokeStyle = rgba(p.accent2, 0.9);
  ctx.lineWidth = Math.max(2, Math.min(W, H) * 0.006 * (1 - ring * 0.6));
  ctx.beginPath();
  ctx.arc(cx, cy, R * (0.04 + ring * 0.42), 0, Math.PI * 2);
  ctx.stroke();
  const flash = smoothstep(0.02, 0.16, u) * (1 - smoothstep(0.16, 0.46, u));
  if (flash > 0.002) {
    ctx.globalAlpha = flash * 0.42;
    ctx.fillStyle = mix(p.accent2, "#ffffff", 0.6);
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function drawRevelacion(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.hypot(W, H) * 0.6;
  const fade = fadeEnvelope(u, 0.14, 0.76);
  if (fade <= 0.002) return;
  const open = easeOutCubic(u);
  ctx.save();
  ctx.globalAlpha = fade;
  /* Rayos de luz que se abren. */
  const rays = 18;
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2 + u * 0.22 + hash(i + 2) * 0.08;
    const long = i % 2 === 0;
    const r0 = R * 0.06;
    const r1 = R * (0.2 + (long ? 0.78 : 0.5) * open) * (0.82 + hash(i * 4.7) * 0.25);
    const w = Math.max(2, R * (long ? 0.028 : 0.016) * (0.5 + open * 0.7));
    ctx.strokeStyle = i % 3 === 0 ? "rgba(255,255,255,0.65)" : i % 2 === 0 ? rgba(p.accent, 0.5) : rgba(p.accent2, 0.38);
    ctx.lineCap = "round";
    ctx.lineWidth = w;
    ctx.globalAlpha = fade * (long ? 0.34 : 0.22) * (0.4 + 0.6 * open);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.lineCap = "butt";
  /* Halo central y anillo de luz. */
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.15 + 0.25 * open));
  glow.addColorStop(0, rgba("#ffffff", 0.42 * (1 - u * 0.45)));
  glow.addColorStop(0.4, rgba(p.accent, 0.22 * (1 - u * 0.4)));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const ring = easeOutCubic(clamp01(u / 0.7));
  ctx.globalAlpha = fade * 0.5 * (1 - ring * 0.7);
  ctx.strokeStyle = rgba(p.accent, 0.85);
  ctx.lineWidth = Math.max(1.5, Math.min(W, H) * 0.0032);
  ctx.beginPath();
  ctx.arc(cx, cy, R * (0.05 + ring * 0.32), 0, Math.PI * 2);
  ctx.stroke();
  /* Chispas. */
  for (let i = 0; i < 26; i++) {
    const ang = hash(i * 3.3 + 1) * Math.PI * 2;
    const pr = (hash(i * 7.7) + u * 0.7) % 1;
    const rr = R * (0.06 + pr * 0.42 * open);
    ctx.globalAlpha = fade * (1 - pr) * 0.75;
    ctx.fillStyle = i % 2 === 0 ? "#ffffff" : p.accent;
    const sz = Math.max(1.2, Math.min(W, H) * 0.0032 * (1 - pr * 0.6));
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawApertura(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.hypot(W, H) * 0.55;
  const fade = fadeEnvelope(u, 0.12, 0.74);
  if (fade <= 0.002) return;
  const open = easeOutCubic(u);
  ctx.save();
  ctx.globalAlpha = fade;
  /* Iris: anillos luminosos que se despliegan. */
  for (let k = 0; k < 3; k++) {
    const rr = R * (0.06 + (0.16 + k * 0.13) * open);
    ctx.strokeStyle = rgba(k === 0 ? p.accent : k === 1 ? p.accent2 : "#ffffff", 0.42 - k * 0.09);
    ctx.lineWidth = Math.max(1.5, Math.min(W, H) * (0.004 - k * 0.0008));
    ctx.setLineDash(k === 1 ? [R * 0.05, R * 0.028] : k === 2 ? [R * 0.018, R * 0.018] : []);
    ctx.lineDashOffset = -u * R * (k === 1 ? 0.25 : -0.08);
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  /* Pétalos / motas que florecen hacia afuera. */
  for (let i = 0; i < 34; i++) {
    const ang = (i / 34) * Math.PI * 2 + hash(i + 4) * 0.18;
    const pr = (hash(i * 2.9 + 6) + u * 0.55) % 1;
    const rr = R * (0.05 + pr * 0.5 * (0.4 + open));
    ctx.globalAlpha = fade * (1 - pr) * 0.62;
    ctx.fillStyle = i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? p.accent : p.accent2;
    const sz = Math.max(1.2, Math.min(W, H) * 0.0038 * (1 - pr * 0.7));
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.92, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.12 + 0.28 * open));
  glow.addColorStop(0, rgba(p.accent2, 0.24 * (1 - u * 0.5)));
  glow.addColorStop(0.5, rgba(p.accent, 0.15 * (1 - u * 0.5)));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawTension(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H / 2;
  const fade = fadeEnvelope(u, 0.16, 0.18); /* fade-in y luego se mantiene hasta u≈0.82 */
  const alive = smoothstep(0, 0.16, u) * (1 - smoothstep(0.82, 1, u));
  if (alive <= 0.002) return;
  const beat = 0.5 + 0.5 * Math.pow(Math.max(0, Math.sin(u * Math.PI * 4)), 2);
  ctx.save();
  ctx.globalAlpha = 1;
  /* Viñeta oscura que late. */
  const g = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.28, cx, cy, Math.hypot(W, H) * 0.56);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.72, `rgba(0,0,0,${(0.16 + 0.14 * beat) * alive})`);
  g.addColorStop(1, `rgba(0,0,0,${(0.46 + 0.18 * beat) * alive})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  /* Líneas que convergen lentamente hacia el centro. */
  const conv = easeInOutCubic(u);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.12;
    const side = i % 2 === 0 ? 1 : -1;
    const outer = Math.hypot(W, H) * 0.56;
    const inner = outer * (0.72 - 0.16 * conv);
    ctx.strokeStyle = i % 3 === 0 ? rgba(p.accent, 0.5) : "rgba(255,255,255,0.16)";
    ctx.globalAlpha = alive * (0.28 + 0.3 * beat);
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0018);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * outer * side, cy + Math.sin(ang) * outer * side * 0.82);
    ctx.lineTo(cx + Math.cos(ang) * inner * side, cy + Math.sin(ang) * inner * side * 0.82);
    ctx.stroke();
  }
  /* Dos anillos de pulso. */
  for (let k = 0; k < 2; k++) {
    const pr = (u * (1.1 + k * 0.3) + k * 0.35) % 1;
    const rr = Math.min(W, H) * (0.12 + pr * 0.42);
    ctx.globalAlpha = alive * (1 - pr) * 0.3;
    ctx.strokeStyle = rgba(k === 0 ? p.accent : "#ffffff", 0.75);
    ctx.lineWidth = Math.max(1.2, Math.min(W, H) * 0.0022);
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  void fade;
  ctx.restore();
}

function drawClimax(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H / 2;
  const R = Math.hypot(W, H) * 0.58;
  const fade = fadeEnvelope(u, 0.05, 0.7);
  if (fade <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = 1;
  /* Destello inicial. */
  const flash = (1 - smoothstep(0, 0.34, u)) * 0.5;
  if (flash > 0.002) {
    ctx.globalAlpha = flash;
    ctx.fillStyle = mix(p.accent, "#ffffff", 0.72);
    ctx.fillRect(0, 0, W, H);
  }
  /* Dos ondas de choque expansivas. */
  for (let k = 0; k < 2; k++) {
    const u2 = clamp01((u - k * 0.1) / 0.72);
    if (u2 <= 0.001) continue;
    const rr = R * (0.03 + easeOutCubic(u2) * 0.62);
    const alpha = fade * (1 - u2) * (k === 0 ? 0.85 : 0.5);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = k === 0 ? rgba(p.accent, 0.95) : mix(p.accent2, "#ffffff", 0.35);
    ctx.lineWidth = Math.max(2, Math.min(W, H) * (k === 0 ? 0.011 : 0.006) * (1 - u2 * 0.65));
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  /* Rayos de impacto. */
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2 + hash(i + 3) * 0.1;
    const pr = easeOutCubic(clamp01(u / 0.55));
    const r0 = R * (0.08 + pr * 0.36);
    const r1 = r0 + R * (0.05 + hash(i * 4.3) * 0.12) * (1 - pr * 0.5);
    ctx.globalAlpha = fade * (1 - clamp01(u / 0.62)) * 0.7;
    ctx.strokeStyle = i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? p.accent : p.accent2;
    ctx.lineWidth = Math.max(1, Math.min(W, H) * 0.0022);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }
  /* Halo central que se disipa. */
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.35);
  glow.addColorStop(0, rgba(p.accent, 0.32 * (1 - u * 0.7)));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawCalma(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H * 0.52;
  const R = Math.hypot(W, H) * 0.5;
  const fade = fadeEnvelope(u, 0.24, 0.7);
  if (fade <= 0.002) return;
  const breath = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  ctx.save();
  /* Órbita de luz suave. */
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * (0.34 + 0.06 * breath));
  glow.addColorStop(0, rgba(p.accent2, 0.14 * (0.6 + 0.4 * breath)));
  glow.addColorStop(0.45, rgba(p.accent, 0.08 * (0.5 + 0.5 * breath)));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  /* Bokeh flotante que asciende muy despacio. */
  for (let i = 0; i < 20; i++) {
    const bx = hash(i * 2.7 + 1) * W;
    const speed = 0.06 + hash(i * 5.3) * 0.08;
    const by = H * (1.06 - ((hash(i * 3.1 + 4) + u * speed) % 1) * 1.12);
    const rad = Math.min(W, H) * (0.008 + hash(i * 7.9) * 0.022);
    ctx.globalAlpha = fade * (0.1 + 0.16 * hash(i + 13)) * (0.6 + 0.4 * breath);
    ctx.fillStyle = i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? p.accent2 : p.accent;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(u * 4 + i) * Math.min(W, H) * 0.012, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  /* Viñeta muy leve. */
  const v = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.34, cx, cy, R * 1.1);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, `rgba(0,0,0,${0.22 * fade})`);
  ctx.globalAlpha = 1;
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function drawCierre(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, p: Required<SensationPalette>): void {
  const cx = W / 2;
  const cy = H * 0.5;
  const R = Math.hypot(W, H) * 0.52;
  const fade = fadeEnvelope(u, 0.2, 0.62);
  if (fade <= 0.002) return;
  const open = easeOutCubic(u);
  ctx.save();
  /* Halo cálido que respira y se recoge. */
  const haloR = R * (0.42 + 0.1 * open);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
  glow.addColorStop(0, rgba(p.accent, 0.2 * (1 - u * 0.35)));
  glow.addColorStop(0.5, rgba(p.accent2, 0.1 * (1 - u * 0.5)));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = fade;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  /* Iris suave y bokeh que asciende. */
  for (let k = 0; k < 2; k++) {
    const rr = Math.min(W, H) * (k === 0 ? 0.42 : 0.31) * (1 - open * 0.12 + k * 0.06);
    ctx.globalAlpha = fade * (k === 0 ? 0.2 : 0.14);
    ctx.strokeStyle = rgba(k === 0 ? p.accent : "#ffffff", 0.6);
    ctx.lineWidth = Math.max(1.2, Math.min(W, H) * 0.0022);
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const bx = hash(i * 4.1 + 2) * W;
    const speed = 0.12 + hash(i * 6.7) * 0.14;
    const by = H * (1.05 - ((hash(i * 2.3 + 9) + u * speed) % 1) * 1.1);
    const rad = Math.min(W, H) * (0.007 + hash(i * 8.3) * 0.02);
    ctx.globalAlpha = fade * (0.12 + 0.2 * hash(i + 17));
    ctx.fillStyle = i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? p.accent : p.accent2;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(u * 5 + i) * Math.min(W, H) * 0.014, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  /* Viñeta que abraza el cierre. */
  const v = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, R * 1.12);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, `rgba(0,0,0,${0.32 * fade})`);
  ctx.globalAlpha = 1;
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/**
 * Pinta un fotograma de sensación sobre el canvas (encima de la escena).
 * `u` es el progreso lineal 0..1 de la duración de la sensación.
 */
export function drawSensationFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  id: unknown,
  uRaw: number,
  palette?: SensationPalette | null,
  opts?: SensationDrawOptions | null,
): void {
  if (opts && opts.reduced) return;
  if (!ctx || !(fin(W) > 0) || !(fin(H) > 0) || !isEnramadaSensationId(id)) return;
  const u = clamp01(uRaw);
  if (u <= 0.001 || u >= 0.999) return;
  const p: Required<SensationPalette> = {
    accent: typeof palette?.accent === "string" && /^#[0-9a-f]{6}$/i.test(palette.accent) ? palette.accent : "#ffb347",
    accent2: typeof palette?.accent2 === "string" && /^#[0-9a-f]{6}$/i.test(palette.accent2) ? palette.accent2 : "#61e8ff",
  };
  ctx.save();
  try {
    switch (id) {
      case "hiperespacio":
        drawHiperespacio(ctx, W, H, u, p);
        break;
      case "salto":
        drawSalto(ctx, W, H, u, p);
        break;
      case "revelacion":
        drawRevelacion(ctx, W, H, u, p);
        break;
      case "apertura":
        drawApertura(ctx, W, H, u, p);
        break;
      case "tension":
        drawTension(ctx, W, H, u, p);
        break;
      case "climax":
        drawClimax(ctx, W, H, u, p);
        break;
      case "calma":
        drawCalma(ctx, W, H, u, p);
        break;
      case "cierre":
        drawCierre(ctx, W, H, u, p);
        break;
      default:
        break;
    }
  } finally {
    ctx.restore();
  }
}
