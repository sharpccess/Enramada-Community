/**
 * Tropikal Enramada — fragment shaders GLSL ES 3.00 (WebGL2) de los looks
 * pictóricos: `oleo` (Kuwahara + empaste y lino), `acuarela` (lavado húmedo
 * sobre papel con bordes de pigmento), `boceto` (grafito y rayado a lápiz
 * sobre papel crema) y `tinta` (líneas negras, manchas planas, punteado y
 * acento de color).
 *
 * Contrato del runner (ver `lookGl.ts`): triángulo fullscreen con
 * `vUv = uv` (0,0 = abajo-izquierda; la textura llega upright por
 * UNPACK_FLIP_Y_WEBGL), `uTex` = escena original, `uRes` = píxeles físicos,
 * `uTime` = segundos, `uSeed` 0..1000, `uAccent` = color de acento RGB 0..1.
 * Salida opaca por `outColor`. Shaders autocontenidos: cada uno define su
 * propio hash/noise con prefijo `lp_` (sin texturas externas ni includes).
 */
export const LOOK_SHADERS_PAINT: Record<"oleo" | "acuarela" | "boceto" | "tinta", string> = {
  oleo: `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;

in vec2 vUv;
out vec4 outColor;

float lp_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float lp_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lp_hash21(i);
  float b = lp_hash21(i + vec2(1.0, 0.0));
  float c = lp_hash21(i + vec2(0.0, 1.0));
  float d = lp_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float lp_fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * lp_vnoise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v * 1.142857;
}

float lp_luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 lp_sat(vec3 c, float s) {
  float l = lp_luma(c);
  return clamp(mix(vec3(l), c, s), 0.0, 1.0);
}

vec3 lp_src(vec2 uv) {
  return texture(uTex, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
}

// Un cuadrante 3x3 del filtro Kuwahara: media coloreada ponderada por 1/(1+varianza).
vec3 lp_kquad(vec2 uv, vec2 dir, vec2 t, inout float wsum) {
  vec3 sc = vec3(0.0);
  float sl = 0.0;
  float sl2 = 0.0;
  for (int j = 0; j < 3; j++) {
    for (int i = 0; i < 3; i++) {
      vec2 o = (vec2(float(i), float(j)) * 0.5) * dir * t;
      vec3 c = lp_src(uv + o);
      float l = lp_luma(c);
      sc += c;
      sl += l;
      sl2 += l * l;
    }
  }
  vec3 m = sc / 9.0;
  float ml = sl / 9.0;
  float var = max(sl2 / 9.0 - ml * ml, 0.0);
  float w = 1.0 / (0.002 + var * 40.0 + var * var * 60000.0);
  wsum += w;
  return m * w;
}

vec3 lp_kuwahara(vec2 uv, float r) {
  vec2 t = vec2(r) / uRes;
  float wsum = 0.0;
  vec3 acc = vec3(0.0);
  acc += lp_kquad(uv, vec2( 1.0,  1.0), t, wsum);
  acc += lp_kquad(uv, vec2(-1.0,  1.0), t, wsum);
  acc += lp_kquad(uv, vec2(-1.0, -1.0), t, wsum);
  acc += lp_kquad(uv, vec2( 1.0, -1.0), t, wsum);
  return acc / max(wsum, 0.00001);
}

// Coordenadas alineadas con la pincelada: x a lo largo del trazo, y a lo ancho.
vec2 lp_strokeCoords(vec2 q, float sd) {
  float ang = -0.62 + (lp_vnoise(q * 0.38 + sd) - 0.5) * 0.75 + (lp_vnoise(q * 1.05 + sd + 3.0) - 0.5) * 0.55;
  float ca = cos(ang);
  float sa = sin(ang);
  return vec2(q.x * ca + q.y * sa, -q.x * sa + q.y * ca);
}

// Campo de altura del empaste: pinceladas (dabs) con volumen y principio/final irregulares.
float lp_brushH(vec2 s, float sd) {
  float h = lp_vnoise(s * vec2(4.0, 17.0) + sd);
  h += 0.45 * lp_vnoise(s * vec2(7.5, 38.0) + sd * 2.0 + 4.0);
  h *= 0.72 + 0.28 * lp_vnoise(s * vec2(2.6, 4.2) + 9.0);
  return h;
}

void main() {
  vec2 uv = clamp(vUv, vec2(0.0), vec2(1.0));
  float aspect = uRes.x / uRes.y;
  float sd = uSeed * 0.173;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 q = p * 3.2 + sd;
  float px = uRes.y / 720.0;

  // temblor de pincel contenido: contornos dibujados a mano (~1 px)
  vec2 wob = (vec2(lp_fbm3(p * 5.5 + sd + 1.0), lp_fbm3(p * 5.5 + sd + 7.7)) - 0.5) * (2.0 * px) / uRes;

  // filtro Kuwahara de 4 cuadrantes: pinceladas limpias que preservan bordes y texto
  float r = clamp(uRes.y / 520.0, 1.3, 2.6);
  vec3 col = lp_kuwahara(uv + wob, r);

  // color de óleo: más saturado y con contraste suave en S
  col = lp_sat(col, 1.16);
  col = clamp(mix(col, col * col * (3.0 - 2.0 * col), 0.14), 0.0, 1.0);

  // pinceladas: empaste con relieve + carga de pigmento por trazo
  vec2 s = lp_strokeCoords(q, sd);
  float e = 0.016;
  float h0 = lp_brushH(s, sd);
  vec2 sx = lp_strokeCoords(q + vec2(e, 0.0), sd);
  vec2 sy = lp_strokeCoords(q + vec2(0.0, e), sd);
  float hx = lp_brushH(sx, sd) - h0;
  float hy = lp_brushH(sy, sd) - h0;
  vec2 ld = normalize(vec2(-0.55, 0.83));
  float relief = clamp(-(hx * ld.x + hy * ld.y) * 2.6, -1.0, 1.0);

  // valor y carga de pigmento a lo largo de cada pincelada (visible en zonas planas;
  // en zonas muy claras el relieve y las rachas se atenúan para no ensuciar el blanco)
  float streak = lp_vnoise(s * vec2(3.6, 21.0) + 17.0);
  float streak2 = lp_vnoise(s * vec2(2.4, 13.0) + 31.0);
  float lumC = lp_luma(col);
  float lightAmt = smoothstep(0.62, 0.95, lumC);
  col *= 1.0 + (streak - 0.5) * mix(0.34, 0.18, lightAmt);
  col *= 1.0 + relief * mix(0.13, 0.085, lightAmt);
  col += (0.045 * max(relief, 0.0)) * mix(vec3(1.0), uAccent, 0.5) * (0.3 + 0.7 * lumC);

  // deriva cálida/fría según la pincelada
  col *= mix(vec3(0.97, 0.985, 1.03), vec3(1.035, 1.0, 0.96), streak2);

  // trama de lino muy sutil (0.97..1.03)
  vec2 fc = gl_FragCoord.xy;
  float weave = (sin(fc.x * 1.9) + sin(fc.y * 1.9)) * 0.5;
  float linen = 1.0 + 0.025 * weave + 0.018 * (lp_hash21(fc + 3.7) - 0.5);
  col *= linen;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,

  acuarela: `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;
uniform float uPaper;

in vec2 vUv;
out vec4 outColor;

const vec3 LP_PAPER = vec3(0.975, 0.952, 0.905);

float lp_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float lp_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lp_hash21(i);
  float b = lp_hash21(i + vec2(1.0, 0.0));
  float c = lp_hash21(i + vec2(0.0, 1.0));
  float d = lp_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float lp_fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * lp_vnoise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v * 1.032258;
}

float lp_fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * lp_vnoise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v * 1.142857;
}

float lp_luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 lp_sat(vec3 c, float s) {
  float l = lp_luma(c);
  return clamp(mix(vec3(l), c, s), 0.0, 1.0);
}

vec3 lp_src(vec2 uv) {
  return texture(uTex, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
}

// Sobel de luminancia sobre la escena original (magnitud 0..~1.5).
float lp_sobel(vec2 uv, float pxs) {
  vec2 t = vec2(pxs) / uRes;
  float tl = lp_luma(lp_src(uv + vec2(-t.x,  t.y)));
  float tc = lp_luma(lp_src(uv + vec2( 0.0,  t.y)));
  float tr = lp_luma(lp_src(uv + vec2( t.x,  t.y)));
  float ml = lp_luma(lp_src(uv + vec2(-t.x,  0.0)));
  float mr = lp_luma(lp_src(uv + vec2( t.x,  0.0)));
  float bl = lp_luma(lp_src(uv + vec2(-t.x, -t.y)));
  float bc = lp_luma(lp_src(uv + vec2( 0.0, -t.y)));
  float br = lp_luma(lp_src(uv + vec2( t.x, -t.y)));
  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
  float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
  return length(vec2(gx, gy)) * 0.25;
}

// Lavado: blur gaussiano de 13 muestras (centro + 2 anillos).
vec3 lp_wash(vec2 uv, float rad) {
  vec2 t = vec2(rad) / uRes;
  vec3 acc = lp_src(uv);
  float ws = 1.0;
  vec2 a1 = t * 0.62;
  acc += lp_src(uv + vec2(a1.x, 0.0)) * 0.62;
  acc += lp_src(uv - vec2(a1.x, 0.0)) * 0.62;
  acc += lp_src(uv + vec2(0.0, a1.y)) * 0.62;
  acc += lp_src(uv - vec2(0.0, a1.y)) * 0.62;
  vec2 d1 = t * 0.44;
  acc += lp_src(uv + d1) * 0.46;
  acc += lp_src(uv - d1) * 0.46;
  acc += lp_src(uv + vec2(d1.x, -d1.y)) * 0.46;
  acc += lp_src(uv + vec2(-d1.x, d1.y)) * 0.46;
  ws += 4.0 * 0.62 + 4.0 * 0.46;
  vec2 a2 = t * 1.25;
  acc += lp_src(uv + vec2(a2.x, 0.0)) * 0.20;
  acc += lp_src(uv - vec2(a2.x, 0.0)) * 0.20;
  acc += lp_src(uv + vec2(0.0, a2.y)) * 0.20;
  acc += lp_src(uv - vec2(0.0, a2.y)) * 0.20;
  ws += 0.80;
  return acc / ws;
}

// Papel de acuarela: crema con moteado, grano fino y fibras.
vec3 lp_paper(vec2 p) {
  float mott = lp_fbm(p * 3.6 + uSeed * 0.131 + 2.0);
  float fine = lp_vnoise(p * uRes.y * 0.42 + 7.0);
  float fibA = lp_vnoise(vec2(p.x * 150.0, p.y * 7.0) + 3.1);
  float fibB = lp_vnoise(vec2(p.x * 7.0 + 11.0, p.y * 150.0) + 5.7);
  float fiber = smoothstep(0.70, 0.93, max(fibA, fibB));
  float shade = 0.952 + 0.055 * mott + 0.018 * (fine - 0.5) - 0.030 * fiber;
  vec3 tint = vec3(1.0 + 0.014 * (mott - 0.5), 1.0, 1.0 - 0.022 * (mott - 0.5));
  return clamp(LP_PAPER * tint * shade, 0.0, 1.0);
}

void main() {
  vec2 uv = clamp(vUv, vec2(0.0), vec2(1.0));
  float aspect = uRes.x / uRes.y;
  float sd = uSeed * 0.173;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float px = uRes.y / 720.0;

  // lavado húmedo: blur suave con dominio deformado por ruido
  vec2 wob = (vec2(lp_fbm3(p * 4.2 + sd + 1.3), lp_fbm3(p * 4.2 + sd + 6.9)) - 0.5) * (2.4 * px) / uRes;
  vec2 wuv = uv + wob;
  vec3 c = lp_wash(wuv, 2.4 * px);

  // bordes húmedos: el pigmento se acumula donde el gradiente es fuerte y
  // deja un cerco más ancho alrededor de las formas (orilla de secado).
  float grad = lp_sobel(wuv, 2.2 * px);
  float gradWide = lp_sobel(wuv, 5.0 * px);
  float pool = 0.55 + 0.45 * lp_fbm(p * 9.0 + sd + 3.3);
  float wet = clamp(smoothstep(0.07, 0.68, grad) * pool + 0.50 * smoothstep(0.05, 0.48, gradWide), 0.0, 1.0);
  // floraciones húmedas (wet-in-wet): zonas grandes donde el pigmento se
  // concentra o se aclara, como agua que aún no seca.
  float bloomA = lp_fbm(p * 3.1 + sd * 0.7 + 4.0);
  float bloomB = lp_fbm(p * 6.4 - sd + 9.0);
  float bloom = smoothstep(0.32, 0.76, bloomA * 0.68 + bloomB * 0.32);

  // granulación de pigmento (más densa en lavados oscuros) + moteado del lavado
  vec2 gp = p * uRes.y * 0.36;
  float gran = lp_vnoise(gp) * 0.60 + lp_vnoise(gp * 2.3 + 5.0) * 0.40;
  float mott = lp_fbm(p * 5.2 + sd + 8.0);

  if (uPaper < 0.5) {
    // Sobre el fondo REAL del tema: el lavado tiñe la escena sin taparla con
    // papel (ni margen crema ni lifting de sombras: el tema manda).
    c = lp_sat(c, 1.42);
    c = pow(clamp(c, 0.0, 1.0), vec3(0.92));
    vec3 deepT = lp_sat(c * 0.58, 1.46);
    c = mix(c, deepT, wet * 0.90);
    // los blancos se levantan hacia un marfil de papel mojado (reserva)
    float noteT = smoothstep(0.74, 0.98, lp_luma(c));
    c = mix(c, mix(c, vec3(0.975, 0.945, 0.885), 0.34), noteT);
    // floración: zonas de agua densa más oscuras y saturadas, otras lavadas
    c *= 0.88 + 0.20 * bloom;
    // granulación fuerte del pigmento (el diente del papel se ve en el lavado)
    float gAmtT = mix(0.10, 0.34, 1.0 - smoothstep(0.22, 0.94, lp_luma(c)));
    c *= 1.0 + (gran - 0.5) * gAmtT;
    c *= 0.87 + 0.25 * mott;
    float toothT = lp_vnoise(p * uRes.y * 0.55 + 1.0) - 0.5;
    c *= 1.0 + toothT * 0.09;
    outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    return;
  }

  vec3 paper = lp_paper(p);

  // margen de papel con borde ondulado irregular (~1.2 % exterior del cuadro)
  float nEdge = (lp_fbm(p * 22.0 + sd) - 0.5) * 0.020 + (lp_vnoise(p * 90.0 + 4.0) - 0.5) * 0.007;
  float dEdge = min(min(p.x, aspect - p.x), min(p.y, 1.0 - p.y));
  float field = dEdge + nEdge - 0.014;
  float inside = smoothstep(-0.003, 0.003, field);

  // color luminoso de acuarela: satura y levanta las sombras hacia el papel
  c = lp_sat(c, 1.52);
  c = pow(clamp(c, 0.0, 1.0), vec3(0.78));
  c = lp_sat(c, 1.06);

  vec3 deep = lp_sat(c * 0.56, 1.48);
  c = mix(c, deep, wet * 0.92);
  c *= 0.86 + 0.22 * bloom;

  float gAmt = mix(0.12, 0.36, 1.0 - smoothstep(0.24, 0.94, lp_luma(c)));
  c *= 1.0 + (gran - 0.5) * gAmt;
  c *= 0.87 + 0.26 * mott;

  // acumulación de pigmento junto al borde del cuadro
  c *= mix(0.87, 1.0, smoothstep(-0.004, 0.012, field));

  c *= paper;
  // reserva de papel: las luces altas quedan como papel limpio sin pintar
  float paperShow = smoothstep(0.60, 0.98, lp_luma(clamp(c, 0.0, 1.0)));
  c = mix(c, paper, paperShow * 0.60);

  // fuera del margen: papel limpio con leve sombra en el canto
  float rim = 1.0 - smoothstep(0.0, 0.012, dEdge);
  vec3 paperOut = paper * (1.0 - 0.05 * rim);

  vec3 col = mix(paperOut, c, inside);
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,

  boceto: `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;
uniform float uPaper;

in vec2 vUv;
out vec4 outColor;

float lp_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float lp_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lp_hash21(i);
  float b = lp_hash21(i + vec2(1.0, 0.0));
  float c = lp_hash21(i + vec2(0.0, 1.0));
  float d = lp_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float lp_fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * lp_vnoise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v * 1.032258;
}

float lp_fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * lp_vnoise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v * 1.142857;
}

float lp_luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 lp_src(vec2 uv) {
  return texture(uTex, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
}

// Papel de dibujo: crema cálido con moteado, diente y fibras.
vec3 lp_paper(vec2 p) {
  float mott = lp_fbm(p * 3.2 + uSeed * 0.171 + 5.0);
  float tooth = lp_vnoise(p * uRes.y * 0.55 + 1.0);
  float tooth2 = lp_vnoise(p * uRes.y * 0.21 + 9.0);
  float fibA = lp_vnoise(vec2(p.x * 130.0, p.y * 7.0) + 2.0);
  float fibB = lp_vnoise(vec2(p.x * 7.0 + 7.0, p.y * 130.0) + 3.0);
  float fiber = smoothstep(0.72, 0.94, max(fibA, fibB));
  float sh = 0.925 + 0.065 * mott + 0.05 * (tooth - 0.5) + 0.035 * (tooth2 - 0.5) - 0.035 * fiber;
  return clamp(vec3(0.962, 0.936, 0.872) * sh, 0.0, 1.0);
}

// Luma 3x3, luma suavizada y Sobel en coordenadas con temblor de mano.
void lp_sketchSample(vec2 uv, float pxs, out float grad, out float lsoft, out float lcen) {
  vec2 t = vec2(pxs) / uRes;
  float tl = lp_luma(lp_src(uv + vec2(-t.x,  t.y)));
  float tc = lp_luma(lp_src(uv + vec2( 0.0,  t.y)));
  float tr = lp_luma(lp_src(uv + vec2( t.x,  t.y)));
  float ml = lp_luma(lp_src(uv + vec2(-t.x,  0.0)));
  lcen = lp_luma(lp_src(uv));
  float mr = lp_luma(lp_src(uv + vec2( t.x,  0.0)));
  float bl = lp_luma(lp_src(uv + vec2(-t.x, -t.y)));
  float bc = lp_luma(lp_src(uv + vec2( 0.0, -t.y)));
  float br = lp_luma(lp_src(uv + vec2( t.x, -t.y)));
  lsoft = (tl + tc + tr + ml + lcen + mr + bl + bc + br) / 9.0;
  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
  float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
  grad = length(vec2(gx, gy)) * 0.25;
}

// Una familia de rayado direccional (w = grosor 0..1) con temblor y presión variables.
float lp_hatch(vec2 p, float freq, float ang, float w, float sd) {
  float ca = cos(ang);
  float sa = sin(ang);
  float a = (p.y * ca - p.x * sa) * freq;   // coordenada a través de las líneas
  float b = (p.x * ca + p.y * sa) * freq;   // coordenada a lo largo de las líneas
  a += (lp_fbm3(p * 3.8 + sd) - 0.5) * 1.30;
  a += (lp_vnoise(vec2(b * 0.22, a * 1.7) + sd + 4.0) - 0.5) * 0.45;
  float dist = abs(fract(a) - 0.5);
  float aa = max(fwidth(a) * 0.75, 0.012);
  float halfW = w * 0.15;
  float stroke = 1.0 - smoothstep(halfW - aa, halfW + aa, dist);
  // presión del lápiz: el trazo se aclara y se corta a lo largo de la línea
  float pr1 = lp_vnoise(vec2(b * 0.30, a * 1.9) + sd + 9.0);
  float pr2 = lp_vnoise(vec2(b * 0.11 + 5.0, a * 0.9) + sd + 13.0);
  float press = smoothstep(0.22, 0.60, pr1) * (0.55 + 0.45 * smoothstep(0.25, 0.70, pr2));
  return clamp(stroke * (0.30 + 0.70 * press) * smoothstep(0.0, 0.12, w), 0.0, 1.0);
}

void main() {
  vec2 uv = clamp(vUv, vec2(0.0), vec2(1.0));
  float aspect = uRes.x / uRes.y;
  float sd = uSeed * 0.173;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float px = uRes.y / 720.0;

  // temblor de mano: perturba las coordenadas de muestreo (~1.5 px)
  vec2 wob = (vec2(lp_fbm3(p * 4.6 + sd + 1.1), lp_fbm3(p * 4.6 + sd + 8.3)) - 0.5) * (3.0 * px) / uRes;
  wob += (vec2(lp_vnoise(p * 26.0 + 3.0), lp_vnoise(p * 26.0 + 7.0)) - 0.5) * (1.1 * px) / uRes;
  vec2 wuv = uv + wob;

  float grad = 0.0;
  float lsoft = 0.0;
  float lcen = 0.0;
  lp_sketchSample(wuv, 1.35 * px, grad, lsoft, lcen);

  // sombreado: con papel, denso en lo oscuro; sobre el tema, marca el CONTENIDO
  // (zonas claras) con rayado claro para no rayar el fondo del tema.
  float tonePaper = clamp((0.50 - lsoft) * 1.05, 0.0, 1.0);
  float toneTema = clamp((lsoft - 0.24) * 1.55, 0.0, 1.0);
  float tone = uPaper > 0.5 ? tonePaper : toneTema;
  float w1 = smoothstep(0.03, 0.50, tone) * 0.94;
  float w2 = smoothstep(0.38, 0.82, tone) * 0.94;
  float w3 = smoothstep(0.68, 1.00, tone) * 0.90;

  float h1 = lp_hatch(p, 92.0, 0.785, w1, sd);
  float h2 = lp_hatch(p, 84.0, -0.785, w2, sd + 3.0);
  float h3 = lp_hatch(p, 104.0, 0.12, w3, sd + 6.0);
  float ink = 1.0 - (1.0 - h1) * (1.0 - h2) * (1.0 - h3);

  // grano de grafito: el diente del papel se ve a través del trazo
  float tooth = lp_vnoise(p * uRes.y * 0.85 + 3.0);
  float tooth2 = lp_vnoise(p * uRes.y * 0.38 + 11.0);
  float toothMix = clamp(0.60 * tooth + 0.40 * tooth2, 0.0, 1.0);
  ink = smoothstep(0.78 - ink, 1.13 - ink, toothMix) * step(0.002, ink);

  // contorno: Sobel + halo suave
  float contour = smoothstep(0.12, 0.46, grad);
  float halo = smoothstep(0.04, 0.30, grad) * 0.42;
  float lineK = max(contour, halo) * (0.80 + 0.20 * toothMix);
  float k = clamp(max(ink, lineK) + 0.18 * ink * lineK, 0.0, 1.0);

  vec3 paper = lp_paper(p);
  if (uPaper < 0.5) {
    // Sobre el fondo REAL del tema: creta/lápiz claro sobre la escena atenuada.
    vec3 sc = lp_src(wuv);
    vec3 base = mix(sc, vec3(lp_luma(sc)), 0.62) * 0.68;
    base *= 1.0 - 0.08 * (toothMix - 0.5);
    vec3 chalk = vec3(0.952, 0.922, 0.854);
    vec3 colT = mix(base, chalk, clamp(k * 0.97, 0.0, 1.0));
    vec2 vqT = (p - vec2(aspect * 0.5, 0.5)) / vec2(aspect * 0.5, 0.5);
    colT *= 1.0 - 0.08 * smoothstep(0.55, 1.35, length(vqT));
    outColor = vec4(clamp(colT, 0.0, 1.0), 1.0);
    return;
  }
  vec3 col = paper * mix(vec3(1.0), vec3(0.160, 0.166, 0.191), k);

  // viñeta de papel muy leve
  vec2 vq = (p - vec2(aspect * 0.5, 0.5)) / vec2(aspect * 0.5, 0.5);
  col *= 1.0 - 0.06 * smoothstep(0.55, 1.35, length(vq));

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,

  tinta: `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec3 uAccent;
uniform float uPaper;

in vec2 vUv;
out vec4 outColor;

const vec3 LP_INK = vec3(0.060, 0.055, 0.068);

float lp_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 lp_hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float lp_vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lp_hash21(i);
  float b = lp_hash21(i + vec2(1.0, 0.0));
  float c = lp_hash21(i + vec2(0.0, 1.0));
  float d = lp_hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float lp_fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * lp_vnoise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v * 1.032258;
}

float lp_fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * lp_vnoise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v * 1.142857;
}

float lp_luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 lp_sat(vec3 c, float s) {
  float l = lp_luma(c);
  return clamp(mix(vec3(l), c, s), 0.0, 1.0);
}

vec3 lp_src(vec2 uv) {
  return texture(uTex, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
}

// Escena original con un blur mínimo de 5 muestras (tono y color estables).
vec3 lp_srcSoft(vec2 uv, float pxs) {
  vec2 t = vec2(pxs) / uRes;
  vec3 c = lp_src(uv) * 2.0;
  c += lp_src(uv + vec2(t.x, 0.0));
  c += lp_src(uv - vec2(t.x, 0.0));
  c += lp_src(uv + vec2(0.0, t.y));
  c += lp_src(uv - vec2(0.0, t.y));
  return c / 6.0;
}

// Sobel de luminancia sobre la escena original.
float lp_sobel(vec2 uv, float pxs) {
  vec2 t = vec2(pxs) / uRes;
  float tl = lp_luma(lp_src(uv + vec2(-t.x,  t.y)));
  float tc = lp_luma(lp_src(uv + vec2( 0.0,  t.y)));
  float tr = lp_luma(lp_src(uv + vec2( t.x,  t.y)));
  float ml = lp_luma(lp_src(uv + vec2(-t.x,  0.0)));
  float mr = lp_luma(lp_src(uv + vec2( t.x,  0.0)));
  float bl = lp_luma(lp_src(uv + vec2(-t.x, -t.y)));
  float bc = lp_luma(lp_src(uv + vec2( 0.0, -t.y)));
  float br = lp_luma(lp_src(uv + vec2( t.x, -t.y)));
  float gx = (tr + 2.0 * mr + br) - (tl + 2.0 * ml + bl);
  float gy = (tl + 2.0 * tc + tr) - (bl + 2.0 * bc + br);
  return length(vec2(gx, gy)) * 0.25;
}

// Papel de tinta: crema claro con moteado, grano y fibras.
vec3 lp_paper(vec2 p) {
  float mott = lp_fbm(p * 3.4 + uSeed * 0.157 + 4.0);
  float fine = lp_vnoise(p * uRes.y * 0.40 + 2.0);
  float fibA = lp_vnoise(vec2(p.x * 140.0, p.y * 7.0) + 1.0);
  float fibB = lp_vnoise(vec2(p.x * 7.0 + 9.0, p.y * 140.0) + 6.0);
  float fiber = smoothstep(0.72, 0.94, max(fibA, fibB));
  float shade = 0.958 + 0.05 * mott + 0.028 * (fine - 0.5) - 0.032 * fiber;
  return clamp(vec3(0.972, 0.952, 0.905) * shade, 0.0, 1.0);
}

// Rumbo de pincel seco: ruido muy estirado (frecuente a lo ancho, largo a lo largo).
float lp_streak(vec2 p, float sd) {
  float u = p.x * 0.866 + p.y * 0.5;
  float v = -p.x * 0.5 + p.y * 0.866;
  float n = lp_vnoise(vec2(v * 190.0, u * 6.0) + sd);
  n += 0.5 * lp_vnoise(vec2(v * 420.0, u * 14.0) + sd + 5.0);
  return n / 1.5;
}

// Punteado (stippling): rejilla de puntos con jitter y radio variable.
float lp_dots(vec2 p, float radius) {
  vec2 g = floor(p);
  vec2 f = fract(p);
  float m = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 h = lp_hash22(g + o);
      vec2 ctr = o + 0.15 + 0.70 * h;
      float rr = radius * (0.70 + 0.60 * fract(h.x * 7.3 + h.y * 3.1));
      float d = length(ctr - f);
      m = max(m, 1.0 - smoothstep(rr - 0.07, rr + 0.07, d));
    }
  }
  return m;
}

void main() {
  vec2 uv = clamp(vUv, vec2(0.0), vec2(1.0));
  float aspect = uRes.x / uRes.y;
  float sd = uSeed * 0.173;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float px = uRes.y / 720.0;

  vec3 paper = lp_paper(p);

  // temblor de mano para el trazo (borde de pincel)
  vec2 wob = (vec2(lp_fbm3(p * 4.0 + sd + 1.7), lp_fbm3(p * 4.0 + sd + 7.9)) - 0.5) * (3.6 * px) / uRes;
  wob += (vec2(lp_vnoise(p * 24.0 + 2.0), lp_vnoise(p * 24.0 + 6.0)) - 0.5) * (1.4 * px) / uRes;
  vec2 wuv = uv + wob;

  // ---- información tonal de la escena ----
  vec3 srcS = lp_srcSoft(uv, 1.2 * px);
  vec3 srcB = lp_srcSoft(uv, 2.4 * px);
  float lumS = lp_luma(srcS);
  float lumB = lp_luma(srcB);
  // Papel: las manchas van donde la escena es oscura. Tema: donde hay CONTENIDO
  // claro (para no embadurnar el fondo del tema con tinta).
  float dark = uPaper > 0.5 ? 1.0 - lumS : smoothstep(0.30, 0.62, lumS);
  float darkB = uPaper > 0.5 ? 1.0 - lumB : smoothstep(0.16, 0.55, lumB);

  // ---- líneas a partir de bordes: finas en detalle, gruesas en contornos grandes ----
  float g1 = lp_sobel(wuv, 1.15 * px);
  float g2 = lp_sobel(wuv, 2.3 * px);
  float thickW = mix(0.66, 0.24, smoothstep(0.42, 0.70, darkB));
  float g = max(g1, g2 * thickW);
  float lineNoise = (lp_fbm(p * 34.0 + sd) - 0.5) * 0.14 + (lp_streak(p, sd + 2.0) - 0.5) * 0.08;
  float lineMask = smoothstep(0.36, 0.46, g + lineNoise);

  // ---- manchas planas (sólo con papel) y punteado en grises medios ----
  float n1 = lp_fbm(p * 5.5 + sd + 2.0) - 0.5;
  float n2 = lp_fbm(p * 19.0 + sd + 5.0) - 0.5;
  float field = dark + n1 * 0.14 + n2 * 0.06;
  float fs = lp_streak(p, sd + 7.0);
  float streakAmt = 0.30 * (1.0 - smoothstep(0.84, 0.93, field));
  float fill = smoothstep(0.74, 0.90, field + (fs - 0.5) * streakAmt) * step(0.5, uPaper);
  float dotR = 0.05 + 0.16 * clamp((field - 0.34) / 0.32, 0.0, 1.0);
  float dots = lp_dots(p * 72.0 + 3.0, dotR);
  dots *= smoothstep(0.34, 0.44, field) * (1.0 - fill);

  // ---- acento: lavado plano contenido donde la escena original tiene color vivo ----
  float mx = max(srcS.r, max(srcS.g, srcS.b));
  float mn = min(srcS.r, min(srcS.g, srcS.b));
  float chroma = mx - mn;
  float vivid = smoothstep(0.28, 0.52, chroma) * smoothstep(0.16, 0.34, mx);
  float vm = smoothstep(0.20, 0.40, vivid + (lp_fbm(p * 18.0 + sd + 6.0) - 0.5) * 0.25);
  float wgran = lp_vnoise(p * uRes.y * 0.36 + 4.0);
  vec3 washC = lp_sat(mix(srcS, uAccent, 0.30), 1.22);
  washC *= 0.93 + 0.12 * wgran;
  washC *= 0.96 + 0.08 * lp_fbm(p * 8.0 + sd + 4.0);
  washC = clamp(washC * 1.03, 0.0, 1.0);

  vec3 col;
  vec3 inkCol;
  vec3 sealBase;
  if (uPaper < 0.5) {
    // Sobre el fondo REAL del tema: tinta clara (marfil) + lavados de color
    // sobre la escena suavizada; nada de papel crema tapando el tema.
    vec3 ground = mix(srcB, vec3(lumB), 0.40) * 0.64;
    col = ground;
    col = mix(col, washC, vm * 0.86);
    inkCol = vec3(0.952, 0.932, 0.874) * (0.88 + 0.24 * lp_vnoise(p * uRes.y * 0.45 + 3.0));
    sealBase = ground;
  } else {
    vec3 wash = washC * paper;
    col = paper;
    col = mix(col, wash, vm * 0.92);
    inkCol = LP_INK * (0.88 + 0.24 * lp_vnoise(p * uRes.y * 0.45 + 3.0));
    sealBase = paper * 0.985;
  }

  // tinta: líneas + manchas + puntos (con leve pérdida de densidad tipo pincel seco)
  float ink = max(max(lineMask * 0.97, fill), dots * 0.95);
  ink *= 0.92 + 0.08 * lp_vnoise(p * uRes.y * 0.50 + 8.0);
  col = mix(col, inkCol, ink);

  // ---- sello de acento (detalle decorativo muy contenido, abajo a la derecha) ----
  vec2 sq = (p - vec2(aspect - 0.075, 0.075)) / 0.030;
  sq *= 1.0 + (lp_fbm(p * 40.0 + 2.0) - 0.5) * 0.12;
  sq += (vec2(lp_vnoise(p * 290.0 + 1.0), lp_vnoise(p * 290.0 + 6.0)) - 0.5) * 0.09;
  float seal = 1.0 - smoothstep(0.880, 0.955, max(abs(sq.x), abs(sq.y)));
  float sun = 1.0 - smoothstep(0.0, 0.10, length(sq - vec2(0.0, 0.24)) - 0.22);
  float wy = 0.12 * sin(sq.x * 4.6 + 0.7);
  float wv1 = 1.0 - smoothstep(0.0, 0.10, abs(sq.y + 0.22 - wy) - 0.085);
  float wv2 = 1.0 - smoothstep(0.0, 0.10, abs(sq.y + 0.58 - wy) - 0.085);
  float glyph = max(sun, max(wv1, wv2)) * seal;
  vec3 accInk = clamp(uAccent, 0.0, 1.0);
  accInk *= 0.90 + 0.16 * lp_fbm(p * 30.0 + sd + 3.0);
  col = mix(col, accInk, seal * 0.94);
  col = mix(col, sealBase, glyph * 0.95);

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
};
