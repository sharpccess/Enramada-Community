/**
 * Tropikal Enramada — runner WebGL2 de un solo pase para los looks «gl»
 * (pictóricos, gráficos, CRT fósforo y cinta/película). Toma la escena ya
 * pintada en el canvas 2D del renderer, la sube como textura, ejecuta el
 * fragment shader del look en un quad fullscreen y devuelve el resultado al
 * mismo canvas 2D.
 *
 * - Un canvas GL oculto y un programa por look, compilados y cacheados.
 * - Determinista: el shader recibe `uTime` (segundos), `uSeed` y `uAccent`;
 *   nunca Math.random.
 * - Degradación silenciosa: si WebGL2 no está, el shader no compila o el
 *   canvas está tainted, devuelve `false` y el llamador aplica el fallback 2D.
 * - Sin DOM al importar (todo se crea dentro de `ensureState`).
 */
import type { EnramadaLookId } from "./look";
import { LOOK_SHADERS_PAINT } from "./lookShadersPaint";
import { LOOK_SHADERS_GRAPHIC } from "./lookShadersGraphic";
import { LOOK_SHADERS_RETRO } from "./lookShadersRetro";
import { LOOK_SHADERS_TAPE } from "./lookShadersTape";

export interface LookGlInput {
  /** Tamaño de salida en píxeles físicos (normalmente canvas.width×height). */
  width: number;
  height: number;
  timeMs?: number;
  seed?: number;
  /** Color de acento del tema (hex/rgb) para paletas del shader. */
  accent?: string;
  accent2?: string;
  /** false → congela la animación (uTime = 0). */
  animate?: boolean;
  /** true → looks con papel (acuarela/boceto/tinta) pintan sobre lienzo crema;
   *  false/ausente → sobre el fondo real del tema. */
  paper?: boolean;
}

const VERT_SRC = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const SHADERS: Record<string, string> = {
  ...LOOK_SHADERS_PAINT,
  ...LOOK_SHADERS_GRAPHIC,
  ...LOOK_SHADERS_RETRO,
  ...LOOK_SHADERS_TAPE,
};

function isGlLookImplemented(look: string): boolean {
  return Object.prototype.hasOwnProperty.call(SHADERS, look);
}

interface LookProgram {
  program: WebGLProgram;
  uTex: WebGLUniformLocation | null;
  uRes: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uSeed: WebGLUniformLocation | null;
  uAccent: WebGLUniformLocation | null;
  uPaper: WebGLUniformLocation | null;
}

interface GlState {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  tex: WebGLTexture;
  vao: WebGLVertexArrayObject | null;
  programs: Map<string, LookProgram>;
  /** Looks cuyo shader falló al compilar: no se reintenta. */
  broken: Set<string>;
  width: number;
  height: number;
}

let state: GlState | null = null;
let glUnavailable = false;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function buildProgram(gl: WebGL2RenderingContext, fragSrc: string): LookProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc.replace("void main()", "void lookMain()") + "\nvoid main() { lookMain(); outColor.a = texture(uTex, vUv).a; }\n");
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return {
    program,
    uTex: gl.getUniformLocation(program, "uTex"),
    uRes: gl.getUniformLocation(program, "uRes"),
    uTime: gl.getUniformLocation(program, "uTime"),
    uSeed: gl.getUniformLocation(program, "uSeed"),
    uAccent: gl.getUniformLocation(program, "uAccent"),
    uPaper: gl.getUniformLocation(program, "uPaper"),
  };
}

function ensureState(): GlState | null {
  if (state) return state;
  if (glUnavailable) return null;
  if (typeof document === "undefined") {
    glUnavailable = true;
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) {
      glUnavailable = true;
      return null;
    }
    const tex = gl.createTexture();
    if (!tex) {
      glUnavailable = true;
      return null;
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const vao = gl.createVertexArray();
    state = { canvas, gl, tex, vao, programs: new Map(), broken: new Set(), width: 1, height: 1 };
    return state;
  } catch {
    glUnavailable = true;
    return null;
  }
}

/** "#rrggbb" / "#rgb" / "rgb(r,g,b)" → [r,g,b] en 0..1; fallback cálido. */
export function parseLookColor(raw: unknown, fallback: [number, number, number] = [1, 0.7, 0.28]): [number, number, number] {
  if (typeof raw !== "string") return fallback;
  const s = raw.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
  if (hex) {
    const h = hex[1];
    if (h.length === 3) {
      return [parseInt(h[0] + h[0], 16) / 255, parseInt(h[1] + h[1], 16) / 255, parseInt(h[2] + h[2], 16) / 255];
    }
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }
  const rgb = /^rgba?\(\s*([0-9.]+)\s*[, ]\s*([0-9.]+)\s*[, ]\s*([0-9.]+)/.exec(s);
  if (rgb) {
    const r = Number(rgb[1]), g = Number(rgb[2]), b = Number(rgb[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [Math.max(0, Math.min(1, r / 255)), Math.max(0, Math.min(1, g / 255)), Math.max(0, Math.min(1, b / 255))];
    }
  }
  return fallback;
}

/**
 * Aplica un look «gl» sobre `ctx` (canvas 2D que ya contiene la escena).
 * Devuelve `true` si el pase WebGL se ejecutó; `false` → usar fallback 2D.
 */
export function applyLookGl(ctx: CanvasRenderingContext2D, look: EnramadaLookId, input: LookGlInput): boolean {
  if (typeof look !== "string" || !isGlLookImplemented(look)) return false;
  const st = ensureState();
  if (!st) return false;
  if (st.broken.has(look)) return false;
  try {
    const { gl } = st;
    let entry: LookProgram | null = st.programs.get(look) ?? null;
    if (!entry) {
      entry = buildProgram(gl, SHADERS[look]);
      if (!entry) {
        st.broken.add(look);
        return false;
      }
      st.programs.set(look, entry);
    }
    if (gl.isContextLost && gl.isContextLost()) return false;
    const source = ctx.canvas as HTMLCanvasElement | undefined;
    if (!source || typeof source.width !== "number" || source.width <= 0 || source.height <= 0) return false;
    const W = Math.max(1, Math.round(input.width || source.width));
    const H = Math.max(1, Math.round(input.height || source.height));
    if (st.canvas.width !== W || st.canvas.height !== H) {
      st.canvas.width = W;
      st.canvas.height = H;
      st.width = W;
      st.height = H;
    }
    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindTexture(gl.TEXTURE_2D, st.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.useProgram(entry.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, st.tex);
    if (entry.uTex) gl.uniform1i(entry.uTex, 0);
    if (entry.uRes) gl.uniform2f(entry.uRes, W, H);
    const animate = input.animate !== false;
    const t = animate && Number.isFinite(input.timeMs) ? Math.max(0, input.timeMs as number) / 1000 : 0;
    if (entry.uTime) gl.uniform1f(entry.uTime, t);
    const seed = Number.isFinite(input.seed) ? Math.abs(input.seed as number) % 997 : 1;
    if (entry.uSeed) gl.uniform1f(entry.uSeed, seed + 0.37);
    const acc = parseLookColor(input.accent);
    if (entry.uAccent) gl.uniform3f(entry.uAccent, acc[0], acc[1], acc[2]);
    if (entry.uPaper) gl.uniform1f(entry.uPaper, input.paper === true ? 1 : 0);
    gl.bindVertexArray(st.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    gl.flush();
    /* Devolver el resultado al canvas 2D de la escena (1:1 px físicos). */
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(st.canvas, 0, 0, W, H);
    ctx.restore();
    return true;
  } catch {
    /* Canvas tainted, contexto perdido o driver raro: degradar al fallback 2D. */
    return false;
  }
}

/** Solo para sondas: olvida el estado GL (fuerza recrear canvas/programas). */
export function __resetLookGlForTests(): void {
  state = null;
  glUnavailable = false;
}
