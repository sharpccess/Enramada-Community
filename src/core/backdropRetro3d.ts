/**
 * Fondos vivos · familia Perspectiva 3D (retro-neón, avance continuo):
 *   highway (autopista neón al horizonte), ridge (cordillera wireframe),
 *   corridor (pasillo de marcos y columnas), dome (domo geodésico),
 *   cubes (cubos giratorios en perspectiva), mesh (malla ondulante 3D),
 *   circuit (placa de circuito en perspectiva) y datanet (red de datos 3D).
 *
 * Todos usan la paleta del tema activo, son deterministas por semilla y
 * avanzan hacia el espectador; `reduced` los fija en t = 0.
 */
import { TAU, dot, halo, line, tableOf, wrap01, type BackdropDraw, type BackdropKit } from "./backdropKit";

const TRANSPARENT = "rgba(0,0,0,0)";

/* Estrellas tenues reutilizables (índices altos de la tabla del fondo). */
function skyStars(
  ctx: CanvasRenderingContext2D,
  w: number,
  maxY: number,
  t: number,
  tb: ReturnType<typeof tableOf>,
  at: number,
  count: number,
  kit: BackdropKit,
): void {
  for (let i = 0; i < count; i++) {
    const idx = (at + i) % tb.n;
    const x = tb.a[idx] * w;
    const y = tb.b[idx] * maxY;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0011 * (0.5 + tb.c[idx]) + tb.d[idx] * TAU));
    dot(ctx, x, y, 0.5 + tb.e[idx] * 0.9, kit.a(i % 4 === 0 ? kit.accent : kit.textMain, 0.16 + 0.36 * tw));
  }
}

/* Sol retro con halo y franjas horizontales. */
function retroSun(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  kit: BackdropKit,
  stripes: number,
): void {
  if (!(r > 0)) return;
  halo(ctx, x, y, r * 2.1, kit.a(kit.flower, 0.24), kit.a(kit.energyGlow, 0.09), TRANSPARENT);
  halo(ctx, x, y, r * 1.02, kit.a(kit.pollen, 0.5), kit.a(kit.flower, 0.24), kit.a(kit.boltGlow, 0.03));
  if (stripes <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let k = 0; k < stripes; k++) {
    const dy = r * (0.16 + k * (0.68 / stripes));
    const half = Math.sqrt(Math.max(0, r * r - dy * dy));
    if (half <= 0) continue;
    const thick = Math.max(1, r * (0.024 + k * 0.009));
    ctx.fillStyle = `rgba(5,4,14,${(0.42 + k * 0.05).toFixed(2)})`;
    ctx.fillRect(x - half, y - r * 0.25 + dy, half * 2, thick);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* highway — autopista neón hacia el horizonte                          */
/* ------------------------------------------------------------------ */
export const drawHighway: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("highway", seed, 72);
  const horizon = h * 0.54;
  const vx = w * (0.5 + 0.014 * Math.sin(t * 0.00007));
  const minDim = Math.min(w, h);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  skyStars(ctx, w, horizon * 0.9, t, tb, 36, 26, kit);
  retroSun(ctx, vx, horizon - minDim * 0.035, minDim * 0.2, kit, 5);

  /* Montañas lejanas en silueta */
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let range = 0; range < 2; range++) {
    ctx.fillStyle = range === 0 ? "rgba(9,10,28,0.55)" : "rgba(5,6,18,0.78)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, horizon + 2);
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const peak = k === 0 || k === 8 ? 0 : (0.025 + 0.085 * tb.a[18 + range * 9 + k]) * h * (range === 0 ? 1 : 0.66);
      ctx.lineTo(-w * 0.05 + u * w * 1.1, horizon + 2 - peak);
    }
    ctx.lineTo(w * 1.05, horizon + 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  /* Base de la carretera */
  const halfAt = (f: number): number => w * (0.013 + 0.58 * f);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  const gnd = ctx.createLinearGradient(0, horizon, 0, h);
  gnd.addColorStop(0, "rgba(5,6,18,0.18)");
  gnd.addColorStop(0.35, "rgba(4,5,14,0.46)");
  gnd.addColorStop(1, "rgba(3,4,12,0.72)");
  ctx.fillStyle = gnd;
  ctx.beginPath();
  ctx.moveTo(vx - halfAt(0), horizon);
  ctx.lineTo(vx + halfAt(0), horizon);
  ctx.lineTo(vx + halfAt(1), h + 2);
  ctx.lineTo(vx - halfAt(1), h + 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, vx, horizon, w * 0.46, kit.a(kit.energyGlow, 0.14), kit.a(kit.energyGlow, 0.04), TRANSPARENT);

  /* Bordes luminosos de la calzada */
  const edgeGrad = ctx.createLinearGradient(0, horizon, 0, h);
  edgeGrad.addColorStop(0, kit.a(kit.accent, 0.16));
  edgeGrad.addColorStop(0.45, kit.a(kit.accent, 0.5));
  edgeGrad.addColorStop(1, kit.a(kit.energyGlow, 0.85));
  ctx.strokeStyle = edgeGrad;
  ctx.lineWidth = Math.max(1.1, minDim * 0.0042);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(vx + s * halfAt(0), horizon);
    ctx.lineTo(vx + s * halfAt(1), h + 2);
    ctx.stroke();
  }
  /* Línea central continua tenue y carriles discontinuos en movimiento */
  line(ctx, vx, horizon, vx, h + 2, kit.a(kit.pollen, 0.16), Math.max(0.7, minDim * 0.0022));
  const off = wrap01(t * 0.00017);
  const dashCount = 13;
  for (let j = 0; j < dashCount; j++) {
    const u = wrap01((j + off) / dashCount);
    const f1 = Math.pow(u, 1.85);
    const f2 = Math.pow(Math.min(1, u + 0.022 + 0.04 * u), 1.85);
    const y1 = horizon + f1 * (h - horizon);
    const y2 = horizon + f2 * (h - horizon);
    const al = 0.1 + 0.68 * u;
    const lw = Math.max(0.9, minDim * 0.0024 * (0.35 + 1.7 * u));
    for (const lf of [-0.34, 0.34]) {
      line(ctx, vx + lf * halfAt(f1), y1, vx + lf * halfAt(f2), y2, kit.a(kit.pollen, al), lw);
    }
    /* Postes reflectantes en los arcenes */
    for (const s of [-1, 1]) {
      const px = vx + s * halfAt(f1) * 1.09;
      const ph = h * (0.006 + 0.06 * f1);
      line(ctx, px, y1, px, y1 - ph, kit.a(kit.accent, 0.22 + 0.56 * u), Math.max(0.7, minDim * 0.002 * (0.3 + 1.5 * u)));
      dot(ctx, px, y1 - ph, Math.max(0.7, minDim * 0.004 * (0.3 + 1.4 * u)), kit.a(kit.spark, 0.24 + 0.64 * u));
    }
  }

  /* Línea de horizonte */
  line(ctx, 0, horizon, w, horizon, kit.a(kit.textMain, 0.44), 1.4);
  line(ctx, 0, horizon, w, horizon, kit.a(kit.energyGlow, 0.48), 3);
  ctx.restore();
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* ridge — cordillera wireframe en perspectiva                          */
/* ------------------------------------------------------------------ */
export const drawRidge: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const ROWS = 16;
  const COLS = 15;
  const tb = tableOf("ridge", seed, 96);
  const horizon = h * 0.47;
  const vx = w * 0.5;
  const minDim = Math.min(w, h);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  skyStars(ctx, w, horizon * 0.85, t, tb, 48, 22, kit);
  retroSun(ctx, vx + w * 0.03 * Math.sin(t * 0.00006), horizon - minDim * 0.3, minDim * 0.155, kit, 4);
  halo(ctx, vx, horizon, w * 0.48, kit.a(kit.energyGlow, 0.15), kit.a(kit.energyGlow, 0.04), TRANSPARENT);

  const off = wrap01(t * 0.00014);
  const baseYAt = (d: number): number => horizon + Math.pow(d, 1.9) * (h - horizon) * 1.05;
  const heightAt = (r: number, c: number, d: number): number => {
    const u = (c / (COLS - 1)) * 2 - 1;
    const valley = 0.22 + 0.78 * Math.pow(Math.abs(u), 1.35);
    const wz = r + off;
    const ridge = Math.abs(Math.sin(wz * 0.78 + c * 0.34 + tb.a[c] * 2.2));
    const ripple = 0.62 + 0.38 * Math.sin(wz * 1.9 + c * 0.7 + tb.b[c] * 3.1);
    return valley * (0.34 + 0.66 * ridge) * ripple * (0.015 + 0.235 * d) * h;
  };
  const sxAt = (c: number, d: number): number => {
    const u = (c / (COLS - 1)) * 2 - 1;
    return vx + u * (0.1 + 1.08 * d) * w * 0.55;
  };

  /* Filas transversales de la malla */
  for (let r = 0; r <= ROWS; r++) {
    const wz = r + off;
    const d = wz / ROWS;
    if (d <= 0.002 || d > 1) continue;
    const al = 0.05 + 0.44 * d;
    const y0 = baseYAt(d);
    ctx.strokeStyle = kit.a(r % 3 === 0 ? kit.accent : kit.energyGlow, al);
    ctx.lineWidth = Math.max(0.65, (0.65 + 1.6 * d) * Math.max(0.5, minDim / 620));
    ctx.beginPath();
    for (let c = 0; c < COLS; c++) {
      const x = sxAt(c, d);
      const y = y0 - heightAt(r, c, d);
      if (c === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  /* Columnas longitudinales que dibujan los pliegues de la cordillera */
  for (let c = 0; c < COLS; c++) {
    let px = 0;
    let py = 0;
    let has = false;
    for (let r = 0; r <= ROWS; r++) {
      const wz = r + off;
      const d = wz / ROWS;
      if (d > 1) break;
      if (d <= 0.002) {
        has = false;
        continue;
      }
      const x = sxAt(c, d);
      const y = baseYAt(d) - heightAt(r, c, d);
      if (has) {
        const al = (0.04 + 0.36 * d) * (c % 4 === 0 ? 1.1 : 0.82);
        line(ctx, px, py, x, y, kit.a(c % 3 === 0 ? kit.flower : kit.boltGlow, al), Math.max(0.55, 0.65 + 1.15 * d));
      }
      px = x;
      py = y;
      has = true;
    }
  }

  /* Crestas iluminadas en los puntos más altos cercanos */
  for (let r = 1; r <= ROWS; r++) {
    const wz = r + off;
    const d = wz / ROWS;
    if (d <= 0.12 || d > 1) continue;
    for (let c = 1; c < COLS - 1; c++) {
      const hh = heightAt(r, c, d);
      const maxH = h * (0.015 + 0.235 * d) * 0.82;
      if (hh > maxH * 0.86) {
        const x = sxAt(c, d);
        const y = baseYAt(d) - hh;
        dot(ctx, x, y, Math.max(0.65, minDim * 0.0035 * (0.4 + d)), kit.a(kit.textMain, 0.2 + 0.5 * d));
      }
    }
  }
  line(ctx, 0, horizon, w, horizon, kit.a(kit.energyGlow, 0.34), 2.2);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* corridor — pasillo de marcos rectangulares y luces                   */
/* ------------------------------------------------------------------ */
export const drawCorridor: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("corridor", seed, 64);
  const vx = w * (0.5 + 0.022 * Math.sin(t * 0.00011) + 0.012 * Math.sin(t * 0.00017 + 1));
  const vy = h * (0.5 + 0.016 * Math.cos(t * 0.00009));
  const minDim = Math.min(w, h);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, vx, vy, minDim * 0.25, kit.a(kit.textMain, 0.28), kit.a(kit.accent, 0.14), TRANSPARENT);
  halo(ctx, vx, vy, minDim * 0.7, kit.a(kit.energyGlow, 0.12), kit.a(kit.energyGlow, 0.03), TRANSPARENT);

  /* Aristas del recinto hacia las esquinas */
  const edgeGrad = ctx.createLinearGradient(vx, vy, 0, 0);
  edgeGrad.addColorStop(0, kit.a(kit.accent, 0.04));
  edgeGrad.addColorStop(1, kit.a(kit.accent, 0.26));
  ctx.strokeStyle = edgeGrad;
  ctx.lineWidth = Math.max(0.8, minDim * 0.0025);
  for (const [cx, cy] of [[-0.1 * w, -0.1 * h], [1.1 * w, -0.1 * h], [-0.1 * w, 1.1 * h], [1.1 * w, 1.1 * h]] as const) {
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(cx, cy);
    ctx.stroke();
  }

  /* Marcos que se acercan al espectador */
  const frames = 9;
  const off = wrap01(t * 0.00019);
  for (let k = 0; k < frames; k++) {
    const z = wrap01((k + off) / frames + tb.a[k] * 0.03);
    const zz = Math.pow(z, 2.0);
    const fade = z > 0.87 ? Math.max(0, (1 - z) / 0.13) : 1;
    const al = (0.08 + 0.58 * z) * fade;
    if (al <= 0.012) continue;
    const halfW = (0.03 + 0.56 * zz) * w * (0.94 + 0.1 * tb.b[k]);
    const halfH = (0.026 + 0.45 * zz) * h * (0.94 + 0.1 * tb.c[k]);
    const col = k % 3 === 0 ? kit.accent : k % 3 === 1 ? kit.energyGlow : kit.flower;
    const lw = Math.max(0.8, (1.0 + 3.2 * zz) * Math.max(0.5, minDim / 620));
    ctx.strokeStyle = kit.a(col, al * 0.86);
    ctx.lineWidth = lw;
    ctx.strokeRect(vx - halfW, vy - halfH, halfW * 2, halfH * 2);
    /* Segundo marco interior: da grosor de columna/pared */
    ctx.strokeStyle = kit.a(kit.textMain, al * 0.2);
    ctx.lineWidth = Math.max(0.65, lw * 0.42);
    ctx.strokeRect(vx - halfW * 0.93, vy - halfH * 0.93, halfW * 1.86, halfH * 1.86);
    /* Franja de luz cenital y pilotos laterales */
    const bar = halfW * (0.26 + 0.08 * tb.d[k]);
    line(ctx, vx - bar, vy - halfH, vx + bar, vy - halfH, kit.a(kit.textMain, Math.min(1, al * 1.45)), Math.max(0.8, 1.2 + 2.2 * zz));
    const pr = Math.max(0.75, 1.0 + 2.6 * zz);
    dot(ctx, vx - halfW, vy, pr, kit.a(kit.spark, al * 1.15));
    dot(ctx, vx + halfW, vy, pr, kit.a(kit.spark, al * 1.15));
    /* Zócalo inferior tenue */
    line(ctx, vx - halfW * 0.86, vy + halfH, vx + halfW * 0.86, vy + halfH, kit.a(kit.energyTail, al * 0.6), Math.max(0.7, lw * 0.6));
  }

  /* Líneas de fuga del suelo con guiones que avanzan */
  for (let k = 0; k < 8; k++) {
    const u = wrap01((k + off * 1.15) / 8);
    const f = Math.pow(u, 1.85);
    const y = vy + (0.05 + 0.5 * f) * h;
    line(ctx, vx - (0.06 + 0.62 * f) * w, y, vx + (0.06 + 0.62 * f) * w, y, kit.a(kit.accent, 0.05 + 0.28 * u), Math.max(0.6, 0.8 + 1.2 * u));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* dome — cúpula geodésica: arcos y costillas que se atraviesan         */
/* ------------------------------------------------------------------ */
export const drawDome: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("dome", seed, 64);
  const horizon = h * 0.62;
  const vx = w * (0.5 + 0.018 * Math.sin(t * 0.0001));
  const minDim = Math.min(w, h);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, vx, horizon * 0.62, w * 0.48, kit.a(kit.energyGlow, 0.14), kit.a(kit.accent, 0.05), TRANSPARENT);
  halo(ctx, vx, horizon, minDim * 0.22, kit.a(kit.textMain, 0.22), kit.a(kit.accent, 0.1), TRANSPARENT);
  skyStars(ctx, w, horizon * 0.8, t, tb, 40, 20, kit);

  /* Suelo de rejilla bajo la cúpula */
  const off = wrap01(t * 0.00016);
  const floorGrad = ctx.createLinearGradient(0, horizon, 0, h);
  floorGrad.addColorStop(0, kit.a(kit.accent, 0.06));
  floorGrad.addColorStop(1, kit.a(kit.energyGlow, 0.34));
  ctx.strokeStyle = floorGrad;
  ctx.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(vx + i * w * 0.012, horizon);
    ctx.lineTo(vx + i * w * 0.14, h + 2);
    ctx.stroke();
  }
  for (let j = 0; j < 9; j++) {
    const u = wrap01((j + off) / 9);
    const y = horizon + Math.pow(u, 1.9) * (h - horizon);
    line(ctx, 0, y, w, y, kit.a(kit.energyGlow, 0.05 + 0.28 * u), Math.max(0.6, 0.8 + 1.3 * u));
  }
  line(ctx, 0, horizon, w, horizon, kit.a(kit.textMain, 0.42), 1.3);
  line(ctx, 0, horizon, w, horizon, kit.a(kit.energyGlow, 0.45), 2.8);

  /* Cúpulas/arcos geodésicos que crecen hacia el espectador */
  const shells = 8;
  const shellOff = wrap01(t * 0.00017);
  for (let k = 0; k < shells; k++) {
    const z = wrap01((k + shellOff) / shells + tb.a[k] * 0.04);
    const zz = Math.pow(z, 1.95);
    const fade = z > 0.86 ? Math.max(0, (1 - z) / 0.14) : 1;
    const al = (0.07 + 0.55 * z) * fade;
    if (al <= 0.012) continue;
    const rx = (0.05 + 0.66 * zz) * w * (0.93 + 0.12 * tb.b[k]);
    const ry = (0.045 + 0.58 * zz) * h * (0.93 + 0.12 * tb.c[k]);
    const col = k % 3 === 0 ? kit.accent : k % 3 === 1 ? kit.energyGlow : kit.boltGlow;
    const lw = Math.max(0.8, (0.9 + 3.0 * zz) * Math.max(0.5, minDim / 620));
    /* Arco principal */
    ctx.strokeStyle = kit.a(col, al);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.ellipse(vx, horizon, rx, ry, 0, Math.PI, TAU);
    ctx.stroke();
    /* Costillas verticales geodésicas */
    ctx.strokeStyle = kit.a(kit.accent, al * 0.4);
    ctx.lineWidth = Math.max(0.6, lw * 0.45);
    for (const s of [-0.66, -0.33, 0, 0.33, 0.66]) {
      const x = vx + s * rx;
      const top = horizon - ry * Math.sqrt(Math.max(0, 1 - s * s));
      ctx.beginPath();
      ctx.moveTo(x, horizon);
      ctx.lineTo(x, top);
      ctx.stroke();
    }
    /* Segundo arco interior (nervio paralelo) */
    ctx.strokeStyle = kit.a(kit.flower, al * 0.34);
    ctx.beginPath();
    ctx.ellipse(vx, horizon, rx * 0.72, ry * 0.82, 0, Math.PI, TAU);
    ctx.stroke();
    dot(ctx, vx, horizon - ry, Math.max(0.75, 1.1 + 2.2 * zz), kit.a(kit.textMain, Math.min(1, al * 1.35)));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* cubes — cubos giratorios en perspectiva                              */
/* ------------------------------------------------------------------ */
const CUBE_EDGES: readonly [number, number][] = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export const drawCubes: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("cubes", seed, 96);
  const vx = w * (0.5 + 0.016 * Math.sin(t * 0.00008));
  const vy = h * (0.5 + 0.014 * Math.cos(t * 0.00007));
  const minDim = Math.min(w, h);
  const focal = minDim * 1.02;
  const layers = 6;
  const ring = 6;
  const off = wrap01(t * 0.00016);
  const px = new Float64Array(8);
  const py = new Float64Array(8);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, vx, vy, minDim * 0.28, kit.a(kit.energyGlow, 0.16), kit.a(kit.accent, 0.05), TRANSPARENT);
  halo(ctx, vx, vy, minDim * 0.08, kit.a(kit.textMain, 0.32), kit.a(kit.accent, 0.12), TRANSPARENT);

  for (let r = -1; r <= layers; r++) {
    const wz = r + off;
    const d = wz / layers;
    if (d <= 0.002 || d > 1) continue;
    const dist = 0.72 + 3.05 * (1 - d);
    const fade = d > 0.86 ? Math.max(0, (1 - d) / 0.14) : 1;
    const layerAl = (0.07 + 0.52 * d) * fade;
    if (layerAl <= 0.012) continue;
    const spread = 0.46 + 0.12 * Math.sin(wz * 0.7 + tb.a[0] * 3);
    for (let i = 0; i < ring; i++) {
      const idx = (i + Math.abs(r) * 7) % 64;
      const ang = (i / ring) * TAU + wz * 0.24 + tb.b[idx] * 0.7;
      const wx = Math.cos(ang) * spread;
      const wy = Math.sin(ang) * spread * 0.78;
      const size = 0.105 + 0.05 * tb.c[idx];
      const rotY = t * 0.00032 * (i % 2 === 0 ? 1 : -1) + i * 0.8 + wz * 0.3 + tb.d[idx] * TAU;
      const rotX = t * 0.00024 + i * 0.55 + tb.e[idx] * TAU;
      const cy = Math.cos(rotY);
      const sy = Math.sin(rotY);
      const cx = Math.cos(rotX);
      const sx = Math.sin(rotX);
      for (let v = 0; v < 8; v++) {
        const lx = (v & 1) === 0 ? -1 : 1;
        const ly = (v & 2) === 0 ? -1 : 1;
        const lz = (v & 4) === 0 ? -1 : 1;
        const x1 = lx * cy + lz * sy;
        const z1 = -lx * sy + lz * cy;
        const y1 = ly * cx - z1 * sx;
        const z2 = ly * sx + z1 * cx;
        const wzc = Math.max(0.2, dist + z2 * size);
        px[v] = vx + ((wx + x1 * size) / wzc) * focal;
        py[v] = vy + ((wy + y1 * size) / wzc) * focal;
      }
      const col = i % 3 === 0 ? kit.accent : i % 3 === 1 ? kit.energyGlow : kit.flower;
      const al = layerAl * (0.72 + 0.28 * tb.f[idx]);
      const lw = Math.max(0.7, (0.7 + 2.2 * (size / dist) * 3.2) * Math.max(0.5, minDim / 620));
      ctx.strokeStyle = kit.a(col, al);
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (const [a, b] of CUBE_EDGES) {
        ctx.moveTo(px[a], py[a]);
        ctx.lineTo(px[b], py[b]);
      }
      ctx.stroke();
      const cxm = vx + (wx / dist) * focal;
      const cym = vy + (wy / dist) * focal;
      dot(ctx, cxm, cym, Math.max(0.65, 1.2 + 5.2 * d * (size / dist)), kit.a(kit.spark, al * 0.9));
    }
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* mesh — malla ondulante 3D                                            */
/* ------------------------------------------------------------------ */
export const drawMesh: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const ROWS = 19;
  const COLS = 19;
  const tb = tableOf("mesh", seed, 96);
  const horizon = h * 0.43;
  const vx = w * 0.5;
  const minDim = Math.min(w, h);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, vx, horizon, w * 0.52, kit.a(kit.energyGlow, 0.16), kit.a(kit.accent, 0.05), TRANSPARENT);
  halo(ctx, vx, horizon, minDim * 0.12, kit.a(kit.textMain, 0.34), kit.a(kit.accent, 0.12), TRANSPARENT);
  skyStars(ctx, w, horizon * 0.82, t, tb, 50, 18, kit);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  const shade = ctx.createLinearGradient(0, horizon, 0, h);
  shade.addColorStop(0, "rgba(5,6,18,0.12)");
  shade.addColorStop(1, "rgba(3,4,12,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.restore();

  const off = wrap01(t * 0.00015);
  const baseYAt = (d: number): number => horizon + Math.pow(d, 1.88) * (h - horizon) * 1.04;
  const waveAt = (r: number, c: number, d: number): number => {
    const u = (c / (COLS - 1)) * 2 - 1;
    const wz = r + off;
    const w1 = Math.sin(u * 3.2 + wz * 0.75 + tb.a[c] * 1.5 + t * 0.0011);
    const w2 = Math.sin(u * 6.1 - wz * 0.52 + tb.b[c] * 2.2 - t * 0.0008);
    const w3 = 0.45 * Math.sin(u * 1.4 + wz * 1.35 + tb.c[r % 24] * 2);
    return (w1 * 0.55 + w2 * 0.25 + w3 * 0.35) * (0.014 + 0.115 * d) * h;
  };
  const sxAt = (c: number, d: number): number => {
    const u = (c / (COLS - 1)) * 2 - 1;
    return vx + u * (0.08 + 1.06 * d) * w * 0.55;
  };

  for (let r = 0; r <= ROWS; r++) {
    const wz = r + off;
    const d = wz / ROWS;
    if (d <= 0.002 || d > 1) continue;
    const y0 = baseYAt(d);
    ctx.strokeStyle = kit.a(r % 3 === 0 ? kit.flower : kit.accent, 0.05 + 0.46 * d);
    ctx.lineWidth = Math.max(0.65, (0.65 + 1.55 * d) * Math.max(0.5, minDim / 620));
    ctx.beginPath();
    for (let c = 0; c < COLS; c++) {
      const x = sxAt(c, d);
      const y = y0 - waveAt(r, c, d);
      if (c === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const colGradA = ctx.createLinearGradient(0, horizon, 0, h);
  colGradA.addColorStop(0, kit.a(kit.energyGlow, 0.04));
  colGradA.addColorStop(1, kit.a(kit.energyGlow, 0.34));
  const colGradB = ctx.createLinearGradient(0, horizon, 0, h);
  colGradB.addColorStop(0, kit.a(kit.boltGlow, 0.04));
  colGradB.addColorStop(1, kit.a(kit.boltGlow, 0.3));
  ctx.lineWidth = Math.max(0.6, 1.15 * Math.max(0.5, minDim / 620));
  for (let c = 0; c < COLS; c++) {
    let has = false;
    ctx.beginPath();
    for (let r = 0; r <= ROWS; r++) {
      const wz = r + off;
      const d = wz / ROWS;
      if (d > 1) break;
      if (d <= 0.002) continue;
      const x = sxAt(c, d);
      const y = baseYAt(d) - waveAt(r, c, d);
      if (!has) {
        ctx.moveTo(x, y);
        has = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    if (has) {
      ctx.strokeStyle = c % 3 === 0 ? colGradA : colGradB;
      ctx.stroke();
    }
  }
  /* Destellos en crestas de la malla */
  for (let r = 2; r <= ROWS - 1; r++) {
    const wz = r + off;
    const d = wz / ROWS;
    if (d <= 0.18 || d > 0.97) continue;
    for (let c = 2; c < COLS - 1; c += 3) {
      const wv = waveAt(r, c, d) / (h * (0.014 + 0.115 * d));
      if (wv > 0.62) {
        const x = sxAt(c, d);
        const y = baseYAt(d) - waveAt(r, c, d);
        dot(ctx, x, y, Math.max(0.6, minDim * 0.0032 * (0.35 + d)), kit.a(kit.textMain, 0.16 + 0.46 * d));
      }
    }
  }
  line(ctx, 0, horizon, w, horizon, kit.a(kit.energyGlow, 0.32), 2);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* circuit — placa de circuito en perspectiva                          */
/* ------------------------------------------------------------------ */
const CIRCUIT_LANES = [-0.82, -0.5, -0.17, 0.17, 0.5, 0.82] as const;

export const drawCircuit: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("circuit", seed, 96);
  const horizon = h * 0.5;
  const vx = w * 0.5;
  const minDim = Math.min(w, h);
  const yAt = (d: number): number => horizon + Math.pow(d, 1.9) * (h - horizon);
  const xAt = (x: number, d: number): number => vx + x * (0.035 + 1.0 * d) * w * 0.55;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, vx, horizon, w * 0.48, kit.a(kit.energyGlow, 0.15), kit.a(kit.accent, 0.04), TRANSPARENT);
  halo(ctx, vx, horizon, minDim * 0.1, kit.a(kit.textMain, 0.26), kit.a(kit.accent, 0.1), TRANSPARENT);

  /* Plano de la placa */
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  const board = ctx.createLinearGradient(0, horizon, 0, h);
  board.addColorStop(0, "rgba(5,8,18,0.12)");
  board.addColorStop(1, "rgba(3,6,14,0.58)");
  ctx.fillStyle = board;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.restore();

  /* Pistas longitudinales */
  const laneGrad = ctx.createLinearGradient(0, horizon, 0, h);
  laneGrad.addColorStop(0, kit.a(kit.accent, 0.08));
  laneGrad.addColorStop(0.5, kit.a(kit.accent, 0.26));
  laneGrad.addColorStop(1, kit.a(kit.energyGlow, 0.5));
  ctx.strokeStyle = laneGrad;
  for (let i = 0; i < CIRCUIT_LANES.length; i++) {
    ctx.lineWidth = Math.max(0.9, (1.0 + i % 2 * 1.3) * Math.max(0.55, minDim / 620));
    ctx.beginPath();
    ctx.moveTo(xAt(CIRCUIT_LANES[i], 0), horizon);
    ctx.lineTo(xAt(CIRCUIT_LANES[i], 1), h + 2);
    ctx.stroke();
  }

  /* Pistas transversales que avanzan con vías y almohadillas */
  const off = wrap01(t * 0.00017);
  const rows = 18;
  for (let r = -1; r <= rows; r++) {
    const wz = r + off;
    const d = wz / rows;
    if (d <= 0.012 || d > 1) continue;
    const fade = d > 0.9 ? Math.max(0, (1 - d) / 0.1) : 1;
    const al = (0.14 + 0.52 * d) * fade;
    if (al <= 0.012) continue;
    const y = yAt(d);
    const lw = Math.max(0.8, (0.85 + 2.1 * d) * Math.max(0.5, minDim / 620));
    for (let seg = 0; seg < 4; seg++) {
      const idx = (Math.abs(r) * 13 + seg * 7 + 5) % 92;
      if (tb.a[idx] < 0.16) continue;
      const a = Math.min(4, Math.floor(tb.b[idx] * 5));
      const len = 1 + (tb.c[idx] > 0.55 ? 1 : 0);
      const b = Math.min(5, a + len);
      const x1 = xAt(CIRCUIT_LANES[a], d);
      const x2 = xAt(CIRCUIT_LANES[b], d);
      line(ctx, x1, y, x2, y, kit.a(seg === 0 ? kit.energyGlow : kit.accent, al), lw);
      /* Almohadillas/vías en los extremos */
      const pr = Math.max(0.8, (1.0 + 2.6 * d) * Math.max(0.6, minDim / 620));
      for (const px of [x1, x2]) {
        ctx.strokeStyle = kit.a(kit.spark, al * 1.15);
        ctx.lineWidth = Math.max(0.65, lw * 0.55);
        ctx.beginPath();
        ctx.arc(px, y, pr, 0, TAU);
        ctx.stroke();
        dot(ctx, px, y, Math.max(0.55, pr * 0.35), kit.a(kit.textMain, al));
      }
    }
  }

  /* Pulsos de datos recorriendo las pistas hacia el espectador */
  for (let i = 0; i < CIRCUIT_LANES.length; i++) {
    for (let p = 0; p < 2; p++) {
      const idx = 40 + i * 2 + p;
      const speed = 0.00024 * (0.72 + 0.5 * tb.d[idx]);
      const z = wrap01(t * speed + tb.e[idx] * (0.7 + p * 0.5));
      if (z <= 0.02) continue;
      const fade = z > 0.9 ? Math.max(0, (1 - z) / 0.1) : 1;
      const x = xAt(CIRCUIT_LANES[i], z);
      const y = yAt(z);
      const r = Math.max(0.8, (1.1 + 3.4 * z) * Math.max(0.55, minDim / 620));
      halo(ctx, x, y, r * 4, kit.a(kit.spark, 0.3 * fade), kit.a(kit.energyGlow, 0.1 * fade), TRANSPARENT);
      dot(ctx, x, y, r * 0.7, kit.a(kit.textMain, 0.85 * fade));
    }
  }
  line(ctx, 0, horizon, w, horizon, kit.a(kit.energyGlow, 0.42), 2.4);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* datanet — red de datos 3D: anillos de nodos enlazados                */
/* ------------------------------------------------------------------ */
export const drawDatanet: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("datanet", seed, 96);
  const vx = w * (0.5 + 0.02 * Math.sin(t * 0.00009));
  const vy = h * (0.5 + 0.016 * Math.cos(t * 0.00008));
  const minDim = Math.min(w, h);
  const layers = 8;
  const nodes = 6;
  const off = wrap01(t * 0.00015);
  const prevX = new Float64Array(nodes);
  const prevY = new Float64Array(nodes);
  const curX = new Float64Array(nodes);
  const curY = new Float64Array(nodes);
  let hasPrev = false;
  let prevW = 0;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, vx, vy, minDim * 0.3, kit.a(kit.energyGlow, 0.16), kit.a(kit.accent, 0.05), TRANSPARENT);
  halo(ctx, vx, vy, minDim * 0.07, kit.a(kit.textMain, 0.34), kit.a(kit.accent, 0.12), TRANSPARENT);

  for (let r = -1; r <= layers; r++) {
    const wz = r + off;
    const d = wz / layers;
    if (d <= 0.002 || d > 1) {
      hasPrev = false;
      continue;
    }
    const scale = 0.05 + 1.15 * Math.pow(d, 1.86);
    const fade = d > 0.88 ? Math.max(0, (1 - d) / 0.12) : 1;
    const layerAl = (0.08 + 0.6 * d) * fade;
    for (let i = 0; i < nodes; i++) {
      const idx = (Math.abs(r) * 13 + i * 3) % 80;
      const ang = (i / nodes) * TAU + wz * 0.34 + tb.a[idx] * 0.55 + 0.18 * Math.sin(wz * 0.85 + i * 1.7);
      const radius = (0.38 + 0.2 * tb.b[idx] + 0.1 * Math.sin(wz * 1.05 + i * 2.3)) * scale * minDim;
      curX[i] = vx + Math.cos(ang) * radius * 1.16;
      curY[i] = vy + Math.sin(ang) * radius * 0.82;
    }
    /* Enlaces entre capas consecutivas */
    if (hasPrev && prevW < wz + 0.001) {
      for (let i = 0; i < nodes; i++) {
        const idx = (Math.abs(r) * 11 + i * 5) % 88;
        const j = (i + (tb.c[idx] > 0.55 ? 1 : 0)) % nodes;
        const pulse = 0.55 + 0.45 * Math.sin(wz * 1.6 - t * 0.0032 + i * 1.4 + tb.d[idx] * 2);
        const al = layerAl * (0.26 + 0.42 * pulse);
        const col = i % 3 === 0 ? kit.accent : i % 3 === 1 ? kit.energyGlow : kit.flower;
        if (tb.e[idx] > 0.18) {
          line(ctx, curX[i], curY[i], prevX[j], prevY[j], kit.a(col, al), Math.max(0.6, (0.65 + 1.6 * d) * Math.max(0.5, minDim / 620)));
        }
        if (pulse > 0.82) {
          const tt = 0.48 + 0.25 * tb.f[idx];
          const mx = curX[i] + (prevX[j] - curX[i]) * tt;
          const my = curY[i] + (prevY[j] - curY[i]) * tt;
          dot(ctx, mx, my, Math.max(0.65, (0.8 + 2.0 * d) * Math.max(0.5, minDim / 620)), kit.a(kit.textMain, Math.min(1, al * 1.7)));
        }
      }
    }
    /* Enlaces del anillo */
    for (let i = 0; i < nodes; i++) {
      const j = (i + 1) % nodes;
      const idx = (Math.abs(r) * 7 + i * 9) % 92;
      if (tb.a[idx] < 0.24) continue;
      const col = i % 2 === 0 ? kit.accent : kit.boltGlow;
      line(ctx, curX[i], curY[i], curX[j], curY[j], kit.a(col, layerAl * 0.65), Math.max(0.65, (0.7 + 1.7 * d) * Math.max(0.5, minDim / 620)));
    }
    /* Nodos brillantes */
    const nr = Math.max(0.75, (0.9 + 2.7 * d) * Math.max(0.55, minDim / 620));
    for (let i = 0; i < nodes; i++) {
      const idx = (Math.abs(r) * 13 + i * 3) % 80;
      const col = i % 3 === 0 ? kit.spark : i % 3 === 1 ? kit.energyGlow : kit.flower;
      const rn = nr * (0.82 + 0.36 * tb.f[idx]);
      halo(ctx, curX[i], curY[i], rn * 3.4, kit.a(col, 0.28 * fade), kit.a(col, 0.08 * fade), TRANSPARENT);
      dot(ctx, curX[i], curY[i], rn, kit.a(kit.textMain, Math.min(1, 0.35 + 0.55 * d) * fade));
    }
    prevX.set(curX);
    prevY.set(curY);
    prevW = wz;
    hasPrev = true;
  }
  ctx.restore();
};

export const RETRO3D_DRAWS = {
  highway: drawHighway,
  ridge: drawRidge,
  corridor: drawCorridor,
  dome: drawDome,
  cubes: drawCubes,
  mesh: drawMesh,
  circuit: drawCircuit,
  datanet: drawDatanet,
} as const;
