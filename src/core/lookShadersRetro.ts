














export type RetroLookId = "fosforo-verde" | "fosforo-ambar" | "fosforo-gris";

type Rgb = readonly [number, number, number];

interface PhosphorPalette {
  /** Brillo residual de la pantalla encendida (x = 0 de la rampa). */
  dark: Rgb;
  /** Fósforo tenue (medios bajos). */
  low: Rgb;
  /** Fósforo pleno. */
  mid: Rgb;
  /** Fósforo caliente. */
  hot: Rgb;
  /** Pico casi blanco (texto/brillos fuertes). */
  peak: Rgb;
  /** Tinte de la halación, banda rodante y reflejo. */
  glow: Rgb;
  /** Plástico oscuro del bisel fuera del tubo. */
  bezel: Rgb;
}

const PALETTES: Record<RetroLookId, PhosphorPalette> = {
  "fosforo-verde": {
    dark: [0.012, 0.045, 0.024],
    low: [0.025, 0.24, 0.09],
    mid: [0.09, 0.76, 0.27],
    hot: [0.42, 1.0, 0.54],
    peak: [0.84, 1.0, 0.88],
    glow: [0.2, 0.9, 0.42],
    bezel: [0.01, 0.014, 0.012],
  },
  "fosforo-ambar": {
    dark: [0.035, 0.02, 0.006],
    low: [0.3, 0.15, 0.02],
    mid: [0.9, 0.52, 0.045],
    hot: [1.0, 0.78, 0.3],
    peak: [1.0, 0.95, 0.78],
    glow: [1.0, 0.62, 0.12],
    bezel: [0.014, 0.011, 0.009],
  },
  "fosforo-gris": {
    dark: [0.028, 0.032, 0.032],
    low: [0.23, 0.255, 0.25],
    mid: [0.64, 0.69, 0.675],
    hot: [0.9, 0.94, 0.925],
    peak: [1.0, 1.0, 0.99],
    glow: [0.76, 0.82, 0.8],
    bezel: [0.012, 0.013, 0.014],
  },
};

function vec3(c: Rgb): string {
  return `vec3(${c[0].toFixed(4)}, ${c[1].toFixed(4)}, ${c[2].toFixed(4)})`;
}

function crtPhosphorShader(p: PhosphorPalette): string {
  return `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;

in vec2 vUv;
out vec4 outColor;

const vec3 LR_LUMA = vec3(0.2126, 0.7152, 0.0722);
const vec3 LR_DARK = ${vec3(p.dark)};
const vec3 LR_LOW = ${vec3(p.low)};
const vec3 LR_MID = ${vec3(p.mid)};
const vec3 LR_HOT = ${vec3(p.hot)};
const vec3 LR_PEAK = ${vec3(p.peak)};
const vec3 LR_GLOW = ${vec3(p.glow)};
const vec3 LR_BEZEL = ${vec3(p.bezel)};

float lr_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float lr_lum(vec3 c) {
  return dot(c, LR_LUMA);
}

vec3 lr_tex(vec2 p) {
  return texture(uTex, clamp(p, vec2(0.0), vec2(1.0))).rgb;
}

// Rampa de fósforo: negro-verde/ámbar/gris → color pleno → pico casi blanco.
vec3 lr_ramp(float x) {
  x = clamp(x, 0.0, 1.0);
  vec3 c = mix(LR_DARK, LR_LOW, smoothstep(0.0, 0.32, x));
  c = mix(c, LR_MID, smoothstep(0.26, 0.64, x));
  c = mix(c, LR_HOT, smoothstep(0.58, 0.88, x));
  c = mix(c, LR_PEAK, smoothstep(0.84, 1.0, x));
  return c;
}

// Luminancia → intensidad de fósforo (contraste tipo terminal). Con \`inv\`=1
// se invierte para pantallas de tema claro (texto oscuro sobre fósforo).
float lr_sig(float lum, float inv) {
  float s = mix(lum, 1.0 - lum, inv);
  s = pow(clamp(s, 0.0, 1.0), 1.22);
  return smoothstep(0.0, 1.0, s);
}

// Rectángulo redondeado con signo (< 0 dentro): máscara del tubo.
float lr_sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - r;
}

void main() {
  vec2 tc = vUv * 2.0 - 1.0;
  float r2 = dot(tc, tc);
  // Curvatura suave de tubo (barrel): el contenido se comprime hacia dentro
  // en los bordes y las esquinas entran al bisel.
  vec2 warped = tc * (1.0 + 0.022 * r2 + 0.010 * r2 * r2);
  vec2 uv = warped * 0.5 + 0.5;
  vec2 tx = 1.0 / uRes;

  float sd = lr_sdRoundBox(warped, vec2(0.985), 0.085);
  float aa = 5.0 * max(tx.x, tx.y);
  float inside = 1.0 - smoothstep(-aa, aa, sd);

  // Muestra base + leve desenfoque hacia los bordes (foco del tubo).
  vec3 cBase = lr_tex(uv);
  vec3 cBlur = (
    lr_tex(uv + vec2(tx.x * 1.6, 0.0)) +
    lr_tex(uv - vec2(tx.x * 1.6, 0.0)) +
    lr_tex(uv + vec2(0.0, tx.y * 1.6)) +
    lr_tex(uv - vec2(0.0, tx.y * 1.6))
  ) * 0.25;
  vec3 c0 = mix(cBase, cBlur, 0.18 + 0.30 * smoothstep(0.5, 1.6, r2));

  // Pantalla clara del tema → vídeo inverso (muestreo 3x3 de la escena).
  float avg = 0.0;
  for (int gy = 0; gy < 3; gy++) {
    for (int gx = 0; gx < 3; gx++) {
      vec2 g = (vec2(float(gx), float(gy)) + 0.5) * 0.3333333;
      avg += lr_lum(lr_tex(g));
    }
  }
  avg /= 9.0;
  float inv = smoothstep(0.55, 0.68, avg);

  float lum = lr_lum(c0);
  float sig = lr_sig(lum, inv);

  // Halación de fósforo: dos anillos de muestras brillantes alrededor.
  float bNear = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982 + 0.3926991;
    vec2 o = vec2(cos(a), sin(a)) * tx * 5.0;
    float s = lr_sig(lr_lum(lr_tex(uv + o)), inv);
    bNear += max(0.0, s - 0.62);
  }
  bNear /= 8.0;
  float bWide = 0.0;
  for (int j = 0; j < 4; j++) {
    float a2 = float(j) * 1.5707963 + 0.4;
    vec2 o2 = vec2(cos(a2), sin(a2)) * tx * 14.0;
    float s2 = lr_sig(lr_lum(lr_tex(uv + o2)), inv);
    bWide += max(0.0, s2 - 0.55);
  }
  bWide /= 4.0;
  float halo = bNear * 0.80 + bWide * 0.55;

  // Scanlines: periodo en px físicos (≥ 3) ⇒ ~240–360 líneas, sin moiré.
  float period = max(3.0, floor(uRes.y / 330.0));
  float scanPhase = gl_FragCoord.y / period + uTime * 0.35;
  float scan = 0.5 + 0.5 * cos(6.2831853 * scanPhase);
  scan = smoothstep(0.10, 0.92, scan);
  float scanMul = mix(0.78, 1.0, scan);

  float grain = lr_hash21(floor(gl_FragCoord.xy) + vec2(floor(uTime * 24.0) * 17.0, uSeed * 31.0));
  float flick = 1.0 + 0.012 * sin(uTime * 5.7 + uSeed) + 0.006 * sin(uTime * 11.3 + uSeed * 2.1);

  // Rampa de fósforo con scanlines (la halación va encima y las suaviza).
  vec3 col = lr_ramp(sig) * scanMul;

  // Halación + banda rodante lenta + reflejo tenue de cristal.
  col += LR_GLOW * halo * 0.85;
  float rollY = fract(uSeed * 0.137 + uTime * 0.045);
  float dy = abs(fract(vUv.y - rollY + 0.5) - 0.5);
  float band = exp(-dy * dy * 130.0);
  float core = exp(-dy * dy * 14000.0);
  col += LR_GLOW * (band * 0.030 + core * 0.040);
  float gl = pow(clamp(1.0 - (tc.x + tc.y) * 0.5 - 0.35, 0.0, 1.0), 6.0);
  col += (LR_GLOW * 0.5 + vec3(0.45)) * gl * 0.05;

  // Respiración, grano, viñeta y sombra interna del bisel.
  col *= flick * (1.0 + (grain - 0.5) * 0.06);
  col *= 1.0 - 0.22 * smoothstep(0.55, 1.9, r2);
  col *= 1.0 - 0.32 * smoothstep(-0.16, -0.005, sd);

  // Bisel exterior: plástico oscuro con filo tenue de fósforo.
  vec3 bezel = LR_BEZEL + LR_GLOW * 0.020 * exp(-max(sd, 0.0) * 220.0);
  bezel *= 1.0 - 0.45 * smoothstep(0.0, 0.28, sd);
  outColor = vec4(clamp(mix(bezel, col, inside), 0.0, 1.0), 1.0);
}
`;
}

export const LOOK_SHADERS_RETRO: Record<RetroLookId, string> = {
  "fosforo-verde": crtPhosphorShader(PALETTES["fosforo-verde"]),
  "fosforo-ambar": crtPhosphorShader(PALETTES["fosforo-ambar"]),
  "fosforo-gris": crtPhosphorShader(PALETTES["fosforo-gris"]),
};
