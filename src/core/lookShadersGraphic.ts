/**
 * Tropikal Enramada — fragment shaders GLSL ES 3.00 (WebGL2) de los looks
 * gráficos: `wireframe` (bordes y curvas de nivel luminosas), `comic`
 * (cel-shading, contorno negro y trama de puntos) y `poster` (serigrafía pop
 * de 5 tintas con desregistro y semitonos).
 *
 * Contrato del runner: `vUv` (0,0 = abajo-izquierda, imagen ya upright por
 * UNPACK_FLIP_Y_WEBGL), `uRes` en píxeles físicos, `uTime` en segundos,
 * `uSeed` 0..1000 y `uAccent` RGB 0..1. Salida opaca por `outColor`.
 * Los shaders son autocontenidos (hash/noise propios con prefijo `lg_`).
 */
export const LOOK_SHADERS_GRAPHIC: Record<"wireframe" | "comic" | "poster", string> = {
  wireframe: `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;

in vec2 vUv;
out vec4 outColor;

const vec3 LG_LUMA = vec3(0.2126, 0.7152, 0.0722);

float lg_lum(vec3 c) {
  return dot(c, LG_LUMA);
}

float lg_hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float lg_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float lg_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lg_hash21(i);
  float b = lg_hash21(i + vec2(1.0, 0.0));
  float c = lg_hash21(i + vec2(0.0, 1.0));
  float d = lg_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

vec3 lg_tex(vec2 p) {
  return texture(uTex, clamp(p, vec2(0.0), vec2(1.0))).rgb;
}

// Gradiente amplio de luminancia en un anillo de radio "rad" (halo barato).
float lg_ring(vec2 uv, vec2 texel, float rad) {
  vec2 o = texel * rad;
  float lr = lg_lum(lg_tex(uv + vec2(o.x, 0.0)));
  float ll = lg_lum(lg_tex(uv - vec2(o.x, 0.0)));
  float lu = lg_lum(lg_tex(uv + vec2(0.0, o.y)));
  float ld = lg_lum(lg_tex(uv - vec2(0.0, o.y)));
  return clamp(length(vec2(lr - ll, lu - ld)) * 2.4, 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  vec2 texel = 1.0 / uRes;
  float aspect = uRes.x / uRes.y;

  // Muestras 3x3: Sobel (bordes) y luminancia suavizada (curvas de nivel).
  vec2 d = texel * 1.0;
  vec3 cTL = lg_tex(uv + vec2(-d.x, d.y));
  vec3 cTC = lg_tex(uv + vec2(0.0, d.y));
  vec3 cTR = lg_tex(uv + vec2(d.x, d.y));
  vec3 cML = lg_tex(uv + vec2(-d.x, 0.0));
  vec3 cMC = lg_tex(uv);
  vec3 cMR = lg_tex(uv + vec2(d.x, 0.0));
  vec3 cBL = lg_tex(uv + vec2(-d.x, -d.y));
  vec3 cBC = lg_tex(uv + vec2(0.0, -d.y));
  vec3 cBR = lg_tex(uv + vec2(d.x, -d.y));

  float lTL = lg_lum(cTL);
  float lTC = lg_lum(cTC);
  float lTR = lg_lum(cTR);
  float lML = lg_lum(cML);
  float lMC = lg_lum(cMC);
  float lMR = lg_lum(cMR);
  float lBL = lg_lum(cBL);
  float lBC = lg_lum(cBC);
  float lBR = lg_lum(cBR);

  float gx = (lTR + 2.0 * lMR + lBR) - (lTL + 2.0 * lML + lBL);
  float gy = (lTL + 2.0 * lTC + lTR) - (lBL + 2.0 * lBC + lBR);
  vec3 rgx = (cTR + 2.0 * cMR + cBR) - (cTL + 2.0 * cML + cBL);
  vec3 rgy = (cTL + 2.0 * cTC + cTR) - (cBL + 2.0 * cBC + cBR);
  float eLum = length(vec2(gx, gy));
  float eChr = length(vec2(length(rgx), length(rgy)));
  float e0 = max(eLum, eChr * 0.55);

  float lumS = (lTL + 2.0 * lTC + lTR + 2.0 * lML + 4.0 * lMC + 2.0 * lMR + lBL + 2.0 * lBC + lBR) / 16.0;
  vec3 cS = (cTL + 2.0 * cTC + cTR + 2.0 * cML + 4.0 * cMC + 2.0 * cMR + cBL + 2.0 * cBC + cBR) / 16.0;

  // Fondo: azul noche con degradado, tinte de acento y fantasma suave de la escena.
  float bgT = clamp(uv.y * 0.70 + (1.0 - uv.x) * 0.30, 0.0, 1.0);
  vec3 col = mix(vec3(0.010, 0.015, 0.034), vec3(0.022, 0.043, 0.088), bgT);
  float rAcc = length((uv - vec2(0.5, 0.56)) * vec2(aspect, 1.0));
  col += uAccent * 0.030 * (1.0 - smoothstep(0.1, 1.0, rAcc));
  col += cS * vec3(0.050, 0.062, 0.088);

  // Rejilla de puntos muy tenue.
  vec2 gcf = fract(gl_FragCoord.xy / 26.0) - 0.5;
  float gdot = 1.0 - smoothstep(0.055, 0.090, length(gcf));
  float gtw = 0.55 + 0.45 * lg_vnoise(uv * 5.0 + 1.7);
  col += vec3(0.32, 0.60, 0.95) * gdot * 0.105 * gtw;

  // Línea de barrido horizontal que baja despacio (banda + núcleo fino).
  float sweepY = 1.0 - fract(uTime * 0.045 + uSeed * 0.137);
  float dpx = abs(uv.y - sweepY) * uRes.y;
  float sweepCore = exp(-dpx * 0.70);
  float sweepBand = exp(-dpx * 0.011);
  float sweepBoost = 0.22 * sweepBand + 0.65 * sweepCore;
  col += vec3(0.45, 0.75, 1.0) * sweepBand * 0.050;
  col += vec3(0.70, 0.92, 1.0) * sweepCore * 0.16;

  // Curvas de nivel topográficas: luminancia muy suavizada (media en anillo de
  // 7 px) y bandas suaves tipo isolínea, solo sobre zonas con luz (no en el
  // fondo oscuro) y sin alias donde el gradiente es tan fuerte como un borde.
  float lW = lumS * 4.0;
  for (int i = 0; i < 8; i++) {
    float ang = float(i) * 0.78539816 + 0.39269908;
    lW += lg_lum(lg_tex(uv + vec2(cos(ang), sin(ang)) * texel * 7.0));
  }
  lW /= 12.0;
  float iv = lW * 6.0;
  float idv = fwidth(iv);
  float band = 0.5 + 0.5 * cos(iv * 6.2831853);
  float iso = pow(band, 30.0);
  iso *= smoothstep(0.07, 0.16, lW);
  iso *= 1.0 - smoothstep(0.10, 0.30, idv);
  vec3 isoCol = mix(uAccent, vec3(0.22, 0.72, 1.0), 0.55);
  col += isoCol * iso * (0.36 + 0.55 * sweepBoost + 0.10 * smoothstep(0.10, 0.60, lumS));

  // Halo (glow) alrededor de los bordes.
  float halo = lg_ring(uv, texel, 3.2) * 0.55 + lg_ring(uv, texel, 6.5) * 0.30;
  vec3 haloCol = mix(vec3(0.14, 0.52, 1.0), uAccent, 0.35);
  col += haloCol * halo * (0.34 + 0.55 * sweepBand);

  // Bordes Sobel luminosos (acento ↔ cian según dirección, núcleo blanco).
  float line = smoothstep(0.50, 1.40, e0);
  float hot = smoothstep(2.50, 4.20, e0);
  float dirT = abs(gx) / (abs(gx) + abs(gy) + 0.01);
  vec3 lineCol = mix(vec3(0.24, 0.80, 1.0), uAccent, 0.15 + 0.75 * dirT);
  lineCol = mix(lineCol, vec3(0.95, 0.98, 1.0), hot * 0.75);
  col += lineCol * line * (0.92 + 0.70 * sweepBoost);

  // Scanlines finas, parpadeo mínimo y grano.
  float sl = 0.5 + 0.5 * cos(gl_FragCoord.y * 2.0943951);
  col *= 1.0 - 0.085 * sl;
  float tq = floor(uTime * 24.0);
  float flick = 0.985 + 0.015 * lg_hash11(tq + uSeed * 7.13);
  float grain = lg_hash21(gl_FragCoord.xy + vec2(tq * 13.1, tq * 7.7)) - 0.5;
  col = col * flick + grain * 0.016;

  // Viñeta suave.
  vec2 vq = (uv - 0.5) * vec2(aspect, 1.0);
  col *= 1.0 - 0.36 * smoothstep(0.45, 1.05, length(vq));

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,

  comic: `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;

in vec2 vUv;
out vec4 outColor;

const vec3 LG_LUMA = vec3(0.2126, 0.7152, 0.0722);

float lg_lum(vec3 c) {
  return dot(c, LG_LUMA);
}

float lg_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float lg_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lg_hash21(i);
  float b = lg_hash21(i + vec2(1.0, 0.0));
  float c = lg_hash21(i + vec2(0.0, 1.0));
  float d = lg_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float lg_fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * lg_vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s * 1.0666667;
}

vec3 lg_tex(vec2 p) {
  return texture(uTex, clamp(p, vec2(0.0), vec2(1.0))).rgb;
}

// Cuantiza v (0..1) en n bandas con transición suave solo donde hay gradiente
// (borde anti-aliased de ~1 px).
float lg_steps(float v, float n) {
  float x = clamp(v, 0.0, 1.0) * n + 0.5;
  float i = floor(x);
  float f = x - i;
  float aa = clamp(fwidth(x), 0.0008, 0.30);
  return clamp((i + smoothstep(1.0 - aa, 1.0, f)) / n, 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  vec2 texel = 1.0 / uRes;
  vec2 px = gl_FragCoord.xy;

  vec3 c = lg_tex(uv);

  // Contorno: Sobel 3x3 sobre luminancia y croma (líneas gruesas y limpias).
  vec2 d = texel * 1.15;
  vec3 cTL = lg_tex(uv + vec2(-d.x, d.y));
  vec3 cTC = lg_tex(uv + vec2(0.0, d.y));
  vec3 cTR = lg_tex(uv + vec2(d.x, d.y));
  vec3 cML = lg_tex(uv + vec2(-d.x, 0.0));
  vec3 cMR = lg_tex(uv + vec2(d.x, 0.0));
  vec3 cBL = lg_tex(uv + vec2(-d.x, -d.y));
  vec3 cBC = lg_tex(uv + vec2(0.0, -d.y));
  vec3 cBR = lg_tex(uv + vec2(d.x, -d.y));

  float lTL = lg_lum(cTL);
  float lTC = lg_lum(cTC);
  float lTR = lg_lum(cTR);
  float lML = lg_lum(cML);
  float lMR = lg_lum(cMR);
  float lBL = lg_lum(cBL);
  float lBC = lg_lum(cBC);
  float lBR = lg_lum(cBR);

  float gx = (lTR + 2.0 * lMR + lBR) - (lTL + 2.0 * lML + lBL);
  float gy = (lTL + 2.0 * lTC + lTR) - (lBL + 2.0 * lBC + lBR);
  vec3 rgx = (cTR + 2.0 * cMR + cBR) - (cTL + 2.0 * cML + cBL);
  vec3 rgy = (cTL + 2.0 * cTC + cTR) - (cBL + 2.0 * cBC + cBR);
  float eL = length(vec2(gx, gy));
  float eC = length(vec2(length(rgx), length(rgy)));
  float e = max(eL, eC * 0.50);

  // Serpenteo orgánico del trazo (bordes de tinta dibujada a mano).
  e += (lg_vnoise(px * 0.045 + uSeed * 3.1) - 0.5) * 0.10;
  e += (lg_vnoise(px * 0.27 + 7.7) - 0.5) * 0.07;
  float ink = smoothstep(0.28, 0.62, e);

  // Color plano: saturación subida y cuantización de luminancia en 4 bandas.
  vec3 hc = c;
  float hl = lg_lum(hc);
  hc = clamp(mix(vec3(hl), hc, 1.5), 0.0, 1.0);
  float l1 = clamp(lg_lum(hc), 0.0, 1.0);
  float q = lg_steps(l1, 4.0);
  float qq = max(q, 0.02);
  // Cada banda lleva su luminancia al nivel plano q (sin reventar los oscuros).
  vec3 flatCol = clamp(hc * (qq / max(l1, qq * 0.78)), 0.0, 1.0);
  vec3 shadowInk = mix(vec3(0.105, 0.085, 0.27), hc, 0.25);
  flatCol = mix(shadowInk, flatCol, smoothstep(0.08, 0.20, q));
  flatCol = mix(flatCol, vec3(1.0, 0.975, 0.91), smoothstep(0.86, 1.0, q) * 0.16);

  // Trama de puntos (Ben-Day) a 45° en las sombras; el punto crece con la oscuridad.
  float shade = 1.0 - smoothstep(0.02, 0.42, l1);
  vec2 sp = vec2(px.x - px.y, px.x + px.y) * 0.70710678 / 7.8 + vec2(uSeed * 0.17, uSeed * 0.29);
  vec2 cf = fract(sp) - 0.5;
  float sd = length(cf) * 1.41421356;
  float rr = sqrt(shade) * 0.56;
  float daa = fwidth(sd) * 0.9 + 0.03;
  float dots = (1.0 - smoothstep(rr - daa, rr + daa, sd)) * step(0.02, shade);
  vec3 dotInk = vec3(0.035, 0.028, 0.085);
  flatCol = mix(flatCol, mix(dotInk, hc * 0.28, 0.18), dots * 0.88);

  // Tinta negra del contorno.
  flatCol = mix(flatCol, vec3(0.030, 0.026, 0.070), ink);

  // Papel de impresión: fibra, grano y motas.
  float fib = lg_fbm(px * 0.085 + uSeed * 2.3);
  float grain = lg_hash21(floor(px) + vec2(uSeed * 13.7, 5.1));
  float fleck = lg_hash21(floor(px * 0.5) + 7.3);
  vec3 col = flatCol;
  col *= 0.945 + 0.075 * fib;
  col *= vec3(1.0, 0.992, 0.972);
  col += (grain - 0.5) * 0.040;
  col -= step(0.988, fleck) * 0.040;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,

  poster: `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;

in vec2 vUv;
out vec4 outColor;

const vec3 LG_LUMA = vec3(0.2126, 0.7152, 0.0722);

float lg_lum(vec3 c) {
  return dot(c, LG_LUMA);
}

float lg_hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float lg_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float lg_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lg_hash21(i);
  float b = lg_hash21(i + vec2(1.0, 0.0));
  float c = lg_hash21(i + vec2(0.0, 1.0));
  float d = lg_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float lg_fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * lg_vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s * 1.0666667;
}

vec3 lg_tex(vec2 p) {
  return texture(uTex, clamp(p, vec2(0.0), vec2(1.0))).rgb;
}

vec3 lg_sat(vec3 c, float s) {
  float l = lg_lum(c);
  return clamp(mix(vec3(l), c, s), 0.0, 1.0);
}

// Cobertura de la tinta "superior" en una zona de transición [t - w/2, t + w/2]:
// 0 fuera de la zona, 1 pasada la zona y trama de puntos gruesa dentro.
float lg_inkMask(float L, float t, float w, float ang, float k, vec2 px) {
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 cell = mat2(ca, -sa, sa, ca) * px / 10.2 + vec2(k * 0.37, k * 0.61);
  vec2 cf = fract(cell) - 0.5;
  float s = length(cf) * 1.41421356;
  float e = fwidth(s) * 0.85 + 0.016;
  float rough = (lg_vnoise(px * 0.55 + k * 9.1) - 0.5) * 0.08;
  float a = clamp((L - (t - 0.5 * w)) / w + rough, 0.0, 1.0);
  float m = 1.0 - smoothstep(a * 1.07 - e, a * 1.07 + e, s);
  return m * step(0.0005, a);
}

void main() {
  vec2 uv = vUv;
  vec2 texel = 1.0 / uRes;
  vec2 px = gl_FragCoord.xy;

  // Desregistro de serigrafía: rojo y azul desplazados ~2 px en sentidos opuestos.
  float regPx = 1.55 + 0.45 * lg_hash11(uSeed + 3.7);
  vec2 reg = texel * regPx * vec2(1.0, 0.3);
  vec3 src;
  src.r = lg_tex(uv + reg).r;
  src.g = lg_tex(uv).g;
  src.b = lg_tex(uv - reg).b;

  // Paleta de 5 tintas planas derivada de uAccent.
  vec3 acc = clamp(uAccent, 0.0, 1.0);
  vec3 vivid = lg_sat(acc, 1.45);
  float vl = max(lg_lum(vivid), 0.06);
  vivid = clamp(vivid * (0.50 / vl), 0.0, 1.0);
  vec3 c0 = mix(vec3(0.030, 0.024, 0.065), vivid * 0.26, 0.42);
  vec3 c1 = mix(vivid * 0.42, vec3(0.135, 0.090, 0.265), 0.42);
  vec3 c2 = vivid;
  vec3 c3 = mix(vivid, vec3(1.0, 0.71, 0.35), 0.78);
  vec3 c4 = vec3(0.985, 0.945, 0.845);

  // Bandas de luminancia con transiciones por trama de semitonos gruesa.
  float L = clamp(lg_lum(src), 0.0, 1.0);
  L = clamp((L - 0.015) * 1.06, 0.0, 1.0);
  vec3 col = c0;
  col = mix(col, c1, lg_inkMask(L, 0.080, 0.060, 0.62, 0.0, px));
  col = mix(col, c2, lg_inkMask(L, 0.250, 0.095, 0.95, 1.0, px));
  col = mix(col, c3, lg_inkMask(L, 0.455, 0.105, 1.28, 2.0, px));
  col = mix(col, c4, lg_inkMask(L, 0.705, 0.115, 1.60, 3.0, px));

  // Papel y grano de tinta.
  float mott = lg_fbm(px * 0.016 + uSeed * 0.53);
  float grain = lg_hash21(floor(px) + vec2(uSeed * 9.1, 2.3));
  float fleck = lg_hash21(floor(px * 0.45) + 3.3);
  col *= 0.925 + 0.12 * mott;
  col += (grain - 0.5) * 0.050;
  col -= step(0.986, fleck) * 0.05;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
};
