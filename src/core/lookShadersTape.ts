/**
 * Tropikal Enramada — fragment shaders GLSL ES 3.00 (WebGL2) de los looks de
 * cinta y película casera: `vhs`, `vhs-danado` y `super8`.
 *
 * - VHS clásico: cinta doméstica (croma que sangra a la derecha, luma blanda con
 *   ringing, jitter por línea, «wow», banda de tracking lenta, ruido de
 *   conmutación de cabeza, dropouts, nieve y color lavado/cálido). Lleva OSD de
 *   videocámara quemado en la señal: «REC» + punto rojo parpadeante + contador
 *   H:MM:SS.
 * - VHS dañado: el mismo camino con daño por oleadas (tramos tranquilos y
 *   rachas de tracking ancho y rasgado, tearing, saltos verticales, más nieve y
 *   dropouts; el OSD también se sacude con la cinta).
 * - Super 8: película casera en color: grano grueso animado a 18 fps, gate
 *   weave (encuadre tembloroso), parpadeo de exposición, halación cálida,
 *   polvo/pelusa, arañazos verticales, luces filtradas, color desvaído y
 *   ventanilla de cuadro con esquinas redondeadas.
 *
 * Contrato del runner (ver `lookGl.ts`): triángulo fullscreen con `vUv = uv`
 * (0,0 = abajo-izquierda; la textura llega upright por UNPACK_FLIP_Y_WEBGL),
 * `uTex` = escena original, `uRes` = píxeles físicos, `uTime` = segundos,
 * `uSeed` 0..1000. Salida opaca por `outColor`. Determinista: sin Math.random;
 * `uTime = 0` (animate:false / movimiento reducido) deja un cuadro fijo.
 */
export type TapeLookId = "vhs" | "vhs-danado" | "super8";

/* ------------------------------------------------------------------ */
/* Fuente 5×7 en píxeles para el OSD (REC + contador)                 */
/* ------------------------------------------------------------------ */

const OSD_GLYPHS: Record<string, readonly string[]> = {
  "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  ":": [".....", "..#..", "..#..", ".....", "..#..", "..#..", "....."],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
};

/** Empaqueta filas 0..3 en `lo` (bits 0..19) y filas 4..6 en `hi` (bits 0..14). */
function packGlyph(rows: readonly string[]): { lo: number; hi: number } {
  let lo = 0;
  let hi = 0;
  for (let r = 0; r < 7; r++) {
    const row = rows[r] ?? "";
    for (let c = 0; c < 5; c++) {
      if (row[c] !== "#") continue;
      if (r < 4) lo |= 1 << (r * 5 + c);
      else hi |= 1 << ((r - 4) * 5 + c);
    }
  }
  return { lo, hi };
}

function osdGlyphChain(): string {
  const entries = Object.entries(OSD_GLYPHS).map(([ch, rows]) => {
    const { lo, hi } = packGlyph(rows);
    return { code: ch.charCodeAt(0), lo, hi };
  });
  return entries
    .map((e, i) => `${i === 0 ? "" : " else "}if (code == ${e.code}) { lo = ${e.lo}; hi = ${e.hi}; }`)
    .join("");
}

const OSD_GLSL = `
float lt_glyph(int code, vec2 c) {
  int col = int(floor(clamp(c.x, 0.0, 0.9999) * 5.0));
  int row = 6 - int(floor(clamp(c.y, 0.0, 0.9999) * 7.0));
  int lo = 0;
  int hi = 0;
  ${osdGlyphChain()}
  int bit = 0;
  int v = 0;
  if (row < 4) {
    bit = row * 5 + col;
    v = (lo >> bit) & 1;
  } else {
    bit = (row - 4) * 5 + col;
    v = (hi >> bit) & 1;
  }
  return float(v);
}

// OSD de videocámara en píxeles físicos (q ya compensada por el desplazamiento
// de la línea/salto para que viaje con la señal). Devuelve color y alfa.
vec4 lt_osd(vec2 q, float t) {
  float lh = 0.030 * uRes.y;
  float cell = lh / 7.0;
  float top = uRes.y - 0.050 * uRes.y;
  float bot = top - lh;
  float x0 = 0.050 * uRes.y;
  float my = (q.y - bot) / lh;
  float textM = 0.0;
  float dotM = 0.0;
  if (my >= 0.0 && my < 1.0) {
    float cx = x0 + 0.42 * lh;
    float cy = bot + 0.5 * lh;
    float dd = length(vec2(q.x - cx, q.y - cy)) / (0.36 * lh);
    dotM = 1.0 - smoothstep(0.88, 1.0, dd);
    float ph = fract(t * 0.9 + 0.25);
    float blink = smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.52, 0.58, ph));
    dotM *= blink;
    float tx0 = x0 + 1.05 * lh;
    float xc = (q.x - tx0) / cell;
    if (xc >= 0.0 && xc < 66.0) {
      float ci = floor(xc / 6.0);
      float within = xc - ci * 6.0;
      int code = 0;
      if (ci < 0.5) code = 82;
      else if (ci < 1.5) code = 69;
      else if (ci < 2.5) code = 67;
      else if (ci > 3.5) {
        int sec = int(max(t, 0.0));
        int hh = min(sec / 3600, 9);
        int mm = (sec / 60) % 60;
        int ss = sec % 60;
        int k = int(ci) - 4;
        if (k == 0) code = 48 + hh;
        else if (k == 1) code = 58;
        else if (k == 2) code = 48 + mm / 10;
        else if (k == 3) code = 48 + (mm % 10);
        else if (k == 4) code = 58;
        else if (k == 5) code = 48 + ss / 10;
        else code = 48 + (ss % 10);
      }
      if (within < 5.0) {
        textM = lt_glyph(code, vec2(within / 5.0, my));
      }
    }
  }
  vec3 col = vec3(0.97, 0.96, 0.92) * textM;
  col = mix(col, vec3(1.0, 0.10, 0.08), dotM);
  return vec4(col, clamp(textM + dotM, 0.0, 1.0));
}
`;

const TAPE_HELPERS = `
float lt_hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float lt_hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 lt_tex(vec2 p) {
  return texture(uTex, clamp(p, vec2(0.0), vec2(1.0))).rgb;
}

float lt_lum(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float lt_sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, vec2(0.0))) - r;
}
`;

/* ------------------------------------------------------------------ */
/* VHS (clásico y dañado)                                              */
/* ------------------------------------------------------------------ */

function vhsShader(damaged: boolean): string {
  return `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;

in vec2 vUv;
out vec4 outColor;

const float LT_DMG = ${damaged ? "1.0" : "0.0"};
${TAPE_HELPERS}
vec3 lt_yiq(vec3 c) {
  return vec3(
    dot(c, vec3(0.299, 0.587, 0.114)),
    dot(c, vec3(0.595716, -0.274453, -0.321263)),
    dot(c, vec3(0.211456, -0.522591, 0.311135))
  );
}

vec3 lt_rgb(vec3 y) {
  return vec3(
    y.x + 0.9563 * y.y + 0.6210 * y.z,
    y.x - 0.2721 * y.y - 0.6474 * y.z,
    y.x - 1.1070 * y.y + 1.7046 * y.z
  );
}
${OSD_GLSL}
void main() {
  vec2 P = gl_FragCoord.xy;
  vec2 tx = 1.0 / uRes;
  float sc = min(uRes.x, uRes.y) / 900.0;
  float t = max(uTime, 0.0);
  float fr = floor(t * 24.0);

  // Oleadas de daño (solo VHS dañado): ráfagas separadas por tramos tranquilos.
  float w1 = 0.5 + 0.5 * sin(t * 0.43 + uSeed * 2.3);
  float w2 = 0.5 + 0.5 * sin(t * 0.19 + 1.7 + uSeed * 0.7);
  float wave = smoothstep(0.60, 0.93, w1 * 0.62 + w2 * 0.48);
  float dmg = LT_DMG * (0.35 + 0.65 * wave);

  float line = floor(P.y);
  float hLine = lt_hash21(vec2(line, fr * 0.37 + uSeed * 7.0));
  float hLine2 = lt_hash21(vec2(line * 1.37 + 3.0, fr + uSeed * 3.0));
  float hLine3 = lt_hash21(vec2(line * 0.71 + 9.0, fr * 1.3 + uSeed * 5.0));

  // «Wow» lento: ondulación horizontal global.
  float wow = sin(vUv.y * 17.0 + t * 1.31 + uSeed) * 0.55 + sin(vUv.y * 43.0 - t * 2.1 + uSeed * 1.7) * 0.25;

  // Banda de tracking rodante.
  float bandSpeed = 0.055 + 0.02 * sin(t * 0.37 + uSeed);
  float bandY = fract(uSeed * 0.37 + t * bandSpeed);
  float dyB = fract(vUv.y - bandY + 0.5) - 0.5;
  float bandW = 0.045 + 0.075 * dmg;
  float band = exp(-(dyB * dyB) / (bandW * bandW));

  // Ruido de conmutación de cabeza (franja inferior sucia).
  float hsH = 0.018 + 0.020 * dmg;
  float hs = 1.0 - smoothstep(0.0, hsH, vUv.y);

  // Desplazamiento horizontal de la señal (px físicos, escala 900).
  float dxPx = 0.0;
  dxPx += wow * (1.1 + 1.4 * dmg) * sc;
  dxPx += (hLine - 0.5) * (0.8 + 3.2 * dmg) * sc;
  dxPx += (hLine2 - 0.5) * band * (5.0 + 58.0 * dmg) * sc;
  dxPx += (hLine3 - 0.5) * hs * (5.0 + 24.0 * dmg) * sc;

  // Rasgado por franjas (solo dañado): bloques horizontales que se desplazan
  // de golpe a 10 fps, como cinta estirada o mal grabada.
  float tearRow = floor(vUv.y * 32.0);
  float tearT = floor(t * 10.0);
  float tearSel = lt_hash21(vec2(tearRow * 1.7 + 5.0, tearT + uSeed * 3.0));
  float tearOn = step(0.80, tearSel) * dmg;
  dxPx += tearOn * (lt_hash21(vec2(tearRow, tearT + 11.0 + uSeed)) - 0.5) * 110.0 * sc;

  // Saltos verticales ocasionales en oleadas (solo dañado) + arrastre suave.
  float jn = lt_hash11(floor(t * 8.0) + uSeed * 5.0);
  float jump = step(0.90, jn) * dmg * (0.05 + 0.09 * lt_hash11(floor(t * 8.0) + 2.0 + uSeed));
  float vShift = jump + dmg * 0.006 * sin(t * 2.7 + uSeed);

  vec2 suv = vec2(vUv.x - dxPx * tx.x, vUv.y - vShift);

  // Muestras: luma estrecha + croma desplazada a la derecha y ancha (sangrado).
  vec3 cM2 = lt_tex(suv - vec2(tx.x * 2.0 * sc, 0.0));
  vec3 cM1 = lt_tex(suv - vec2(tx.x * 1.0 * sc, 0.0));
  vec3 c0 = lt_tex(suv);
  vec3 c1 = lt_tex(suv + vec2(tx.x * 1.5 * sc, 0.0));
  vec3 c2 = lt_tex(suv + vec2(tx.x * 3.0 * sc, 0.0));
  vec3 c3 = lt_tex(suv + vec2(tx.x * 5.0 * sc, 0.0));
  vec3 c4 = lt_tex(suv + vec2(tx.x * 7.5 * sc, 0.0));

  vec3 yM2 = lt_yiq(cM2);
  vec3 yM1 = lt_yiq(cM1);
  vec3 y0 = lt_yiq(c0);
  vec3 y1 = lt_yiq(c1);
  vec3 y2 = lt_yiq(c2);
  vec3 y3 = lt_yiq(c3);
  vec3 y4 = lt_yiq(c4);

  // Luma con leve desenfoque y algo de «ringing» VHS en los bordes.
  float Y = yM1.x * 0.25 + y0.x * 0.5 + y1.x * 0.25;
  Y += (y0.x - 0.5 * (yM2.x + y2.x)) * 0.20;
  // Croma más ancha y retrasada (sangrado); algo menos de saturación de cinta.
  float I = y1.y * 0.18 + y2.y * 0.30 + y3.y * 0.30 + y4.y * 0.22;
  float Q = y2.z * 0.32 + y3.z * 0.36 + y4.z * 0.32;

  // Ruido de croma por línea (manchas de color que hierven a 12 fps).
  float cf = floor(t * 12.0);
  float cna = lt_hash21(vec2(line * 0.91 + 2.0, cf + uSeed * 9.0)) - 0.5;
  float cnb = lt_hash21(vec2(line * 0.43 + 7.0, cf + 5.0 + uSeed * 9.0)) - 0.5;
  I += cna * (0.018 + 0.045 * dmg);
  Q += cnb * (0.014 + 0.035 * dmg);

  vec3 col = lt_rgb(vec3(Y, I * 0.84, Q * 0.84));
  col = max(col, vec3(0.0));

  // Color de cinta doméstica: negros levantados, contraste suave y tinte
  // electrónico ligeramente frío (el calor de película queda para Super 8).
  col = col * vec3(0.985, 1.0, 1.035) + vec3(0.030, 0.034, 0.042);
  col = mix(vec3(lt_lum(col)), col, 0.91);

  // OSD quemado en la señal: viaja con el jitter y los saltos de la cinta.
  vec4 osd = lt_osd(vec2(P.x - dxPx, P.y - vShift * uRes.y), t);
  col = mix(col, osd.rgb, osd.a);

  // Nieve / grano de señal.
  float nLine = lt_hash21(vec2(line, fr + uSeed * 5.0)) - 0.5;
  float nPix = lt_hash21(floor(P.xy * 0.62) + vec2(fr * 7.1, fr * 3.3 + uSeed)) - 0.5;
  col += nPix * (0.05 + 0.05 * dmg);
  col *= 1.0 + nLine * (0.035 + 0.05 * dmg);

  // Estática de la banda de tracking: rayas, brillo y pérdida de color.
  float bn = lt_hash21(vec2(line, fr * 1.7 + 7.0 + uSeed)) - 0.5;
  col += vec3(0.95) * bn * band * (0.20 + 0.30 * dmg);
  col = mix(col, vec3(lt_lum(col)), band * (0.18 + 0.45 * dmg));

  // Destellos de nieve sueltos.
  float sn = lt_hash21(floor(P.xy) + vec2(fr * 7.1, fr * 3.3 + uSeed * 2.0));
  col += vec3(step(0.9992 - 0.0016 * dmg, sn));

  // Dropouts: rayitas blancas horizontales breves.
  float dropTh = 0.006 + 0.035 * dmg;
  float dh = lt_hash21(vec2(line * 1.31 + 3.0, fr * 0.9 + uSeed * 4.0));
  float dxh = lt_hash21(vec2(line * 0.73 + 17.0, fr * 1.1 + uSeed));
  float dw = 0.016 + 0.055 * lt_hash21(vec2(line, fr + 31.0 + uSeed));
  float drop = step(dh, dropTh) * (1.0 - smoothstep(dw * 0.35, dw, abs(vUv.x - dxh)));
  col = mix(col, vec3(1.0, 0.98, 0.93), drop * (0.55 + 0.3 * dmg));

  // Franja inferior de conmutación de cabeza: nieve y basura.
  float hsn = lt_hash21(vec2(floor(P.x * 0.55), fr + 13.0 + uSeed));
  col = mix(col, vec3(0.08 + 0.85 * hsn), hs * (0.55 + 0.3 * dmg));

  // Si un salto vertical deja ver fuera de cuadro por abajo: nieve.
  float outY = step(0.001, vShift) * (1.0 - smoothstep(vShift - 0.004, vShift + 0.002, vUv.y));
  col = mix(col, vec3(0.10 + 0.75 * lt_hash21(floor(P.xy * 0.8) + vec2(fr, fr * 0.5))), outY * 0.9);

  // Líneas de barrido entrelazadas de señal doméstica (más marcadas al dañar).
  float scanV = 0.5 + 0.5 * sin(P.y * 3.14159265);
  col *= 1.0 - (0.045 + 0.040 * dmg) * scanV;

  // Viñeta suave y bordes.
  vec2 q = vUv * 2.0 - 1.0;
  col *= 1.0 - 0.12 * dot(q, q);
  col *= 1.0 - 0.10 * smoothstep(0.72, 1.0, max(abs(q.x), abs(q.y)));

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
}

/* ------------------------------------------------------------------ */
/* Super 8                                                             */
/* ------------------------------------------------------------------ */

function super8Shader(): string {
  return `#version 300 es
precision highp float;

uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;

in vec2 vUv;
out vec4 outColor;

${TAPE_HELPERS}
void main() {
  vec2 P = gl_FragCoord.xy;
  vec2 tx = 1.0 / uRes;
  float sc = min(uRes.x, uRes.y) / 900.0;
  float t = max(uTime, 0.0);
  float fr = floor(t * 18.0);

  // Gate weave: la ventanilla respira y el cuadro tiembla (por cuadro de cine).
  float wn1 = lt_hash11(fr * 0.37 + uSeed * 2.3);
  float wn2 = lt_hash11(fr * 0.73 + 7.1 + uSeed);
  float wn3 = lt_hash11(fr * 0.29 + 3.3 + uSeed * 1.7);
  vec2 weavePx = (vec2(wn1, wn2) - 0.5) * vec2(2.6, 1.9) * sc;
  weavePx += vec2(sin(t * 1.7 + uSeed), cos(t * 1.3 + uSeed * 1.9)) * 0.75 * sc;
  float zoom = 1.0 + (wn3 - 0.5) * 0.018;
  vec2 suv = (vUv - 0.5) / zoom + 0.5 - weavePx * tx;
  // Empalme ocasional: salto de un cuadro.
  float splice = step(0.992, lt_hash11(fr * 0.53 + uSeed * 3.0));
  suv.y += splice * 0.018;

  // Muestra base algo blanda (lente casera).
  vec3 c0 = lt_tex(suv);
  vec3 cS = (
    lt_tex(suv + vec2(tx.x * 2.2, 0.0)) +
    lt_tex(suv - vec2(tx.x * 2.2, 0.0)) +
    lt_tex(suv + vec2(0.0, tx.y * 2.2)) +
    lt_tex(suv - vec2(0.0, tx.y * 2.2))
  ) * 0.25;
  vec3 c = mix(c0, cS, 0.38);

  // Halación de película: anillo de zonas brillantes teñido cálido.
  float bNear = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982 + 0.3926991;
    vec3 s = lt_tex(suv + vec2(cos(a), sin(a)) * tx * 6.0 * sc);
    bNear += max(0.0, lt_lum(s) - 0.60);
  }
  bNear /= 8.0;
  float bWide = 0.0;
  for (int j = 0; j < 4; j++) {
    float a2 = float(j) * 1.5707963 + 0.4;
    vec3 s2 = lt_tex(suv + vec2(cos(a2), sin(a2)) * tx * 16.0 * sc);
    bWide += max(0.0, lt_lum(s2) - 0.52);
  }
  bWide /= 4.0;
  vec3 halo = vec3(1.0, 0.45, 0.18) * (bNear * 0.58 + bWide * 0.64);

  // Color de película casera: negros levantados, altas luces cálidas, color lavado.
  c = max(c, vec3(0.0));
  c = pow(c, vec3(0.95));
  c = mix(vec3(lt_lum(c)), c, 0.82);
  c = c * vec3(1.075, 1.0, 0.855) + vec3(0.056, 0.045, 0.030);
  c += halo;

  // Luces filtradas: fogonazo cálido que entra por el borde (pulso lento).
  float leak1 = smoothstep(0.55, 1.0, vUv.x) * (0.68 + 0.32 * sin(t * 0.31 + uSeed * 1.7));
  leak1 = leak1 * leak1 * (0.62 + 0.38 * sin(t * 0.23 + 1.0 + uSeed));
  float leak2 = smoothstep(0.62, 1.0, 1.0 - vUv.y) * (0.65 + 0.35 * sin(t * 0.19 + 2.0 + uSeed * 0.7));
  leak2 = leak2 * leak2;
  c += vec3(1.0, 0.38, 0.12) * (leak1 * 0.58 + leak2 * 0.40);

  // Exposición: parpadeo a 18 fps + respiración lenta.
  float flick = 1.0 + (lt_hash11(fr * 0.71 + uSeed) - 0.5) * 0.11 + 0.024 * sin(t * 0.83 + uSeed);
  c *= flick;

  // Grano grueso animado (celdas de ~1.6 px) con algo de grano de color.
  vec2 gp = floor(P / max(1.0, 1.6 * sc));
  float g1 = lt_hash21(gp + vec2(fr * 13.1, fr * 7.7 + uSeed));
  float g2 = lt_hash21(gp + vec2(fr * 5.3 + 11.0, fr * 9.1 + 3.0 + uSeed));
  float g3 = lt_hash21(gp + vec2(fr * 3.7 + 7.0, fr * 4.3 + 5.0 + uSeed));
  c += (vec3(g1, g2, g3) - 0.5) * 0.085;
  c *= 1.0 + (g1 - 0.5) * 0.14;

  // Arañazos verticales ocasionales (duran unos cuadros).
  float srun = floor(fr / 3.0);
  float sg = lt_hash21(vec2(srun, uSeed + 9.0));
  if (sg < 0.42) {
    float sx = lt_hash21(vec2(srun + 3.0, uSeed + 21.0)) * uRes.x;
    float sw = max(1.0, 1.0 * sc);
    float sxMask = 1.0 - smoothstep(sw * 0.35, sw, abs(P.x - sx));
    float sy0 = lt_hash21(vec2(srun + 7.0, uSeed + 31.0)) * uRes.y * 0.5;
    float sy1 = sy0 + uRes.y * (0.35 + 0.5 * lt_hash21(vec2(srun + 13.0, uSeed + 41.0)));
    float syMask = smoothstep(sy0, sy0 + uRes.y * 0.03, P.y) * (1.0 - smoothstep(sy1, sy1 + uRes.y * 0.04, P.y));
    c += vec3(0.95, 0.90, 0.78) * sxMask * syMask * 0.30;
  }

  // Polvo y pelusa: motas oscuras que cambian cada 2 cuadros.
  float dstep = floor(fr / 2.0);
  float dust = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 pos = vec2(
      lt_hash21(vec2(dstep * 1.7 + fi * 23.1, uSeed + fi)),
      lt_hash21(vec2(dstep * 2.3 + fi * 11.7, uSeed + 7.0 + fi))
    ) * uRes * 0.94 + uRes * 0.03;
    float r = (1.3 + 2.8 * lt_hash21(vec2(dstep * 0.9 + fi, uSeed + 3.0 + fi))) * sc;
    float dd = length(P - pos);
    dust = max(dust, 1.0 - smoothstep(r * 0.45, r, dd));
  }
  c = mix(c, c * 0.22 + vec3(0.025, 0.02, 0.016), dust * 0.72);

  // Motas claras de polvo (visibles sobre fondos oscuros) y pelusa corta.
  for (int i = 0; i < 2; i++) {
    float fi2 = float(i);
    vec2 pos2 = vec2(
      lt_hash21(vec2(dstep * 1.9 + fi2 * 31.7 + 5.0, uSeed + 19.0 + fi2)),
      lt_hash21(vec2(dstep * 2.7 + fi2 * 17.3 + 9.0, uSeed + 29.0 + fi2))
    ) * uRes * 0.88 + uRes * 0.06;
    float r2 = (1.0 + 1.8 * lt_hash21(vec2(dstep * 1.1 + fi2 + 4.0, uSeed + 13.0 + fi2))) * sc;
    float d2 = length(P - pos2) / r2;
    float lightDust = (1.0 - smoothstep(0.35, 1.0, d2)) * (0.55 + 0.25 * sin(t * 1.2 + fi2));
    c = mix(c, vec3(0.94, 0.90, 0.80), clamp(lightDust, 0.0, 1.0) * 0.55);
  }

  // Ventanilla de cuadro: esquinas redondeadas, viñeta y sombra del peine.
  vec2 q = vUv * 2.0 - 1.0;
  float sd = lt_sdRoundBox(q, vec2(0.992), 0.035);
  float aa = 5.0 * max(tx.x, tx.y) * 2.0;
  float inside = 1.0 - smoothstep(-aa, aa, sd);
  c *= 1.0 - 0.26 * dot(q, q);
  c *= 1.0 - 0.46 * smoothstep(-0.16, -0.004, sd);
  vec3 black = vec3(0.012, 0.010, 0.008);
  outColor = vec4(clamp(mix(black, c, inside), 0.0, 1.0), 1.0);
}
`;
}

export const LOOK_SHADERS_TAPE: Record<TapeLookId, string> = {
  vhs: vhsShader(false),
  "vhs-danado": vhsShader(true),
  super8: super8Shader(),
};
