/**
 * Fondos vivos · familia Luz y partículas:
 *   bokeh (discos desenfocados en 3 planos con aros de luz), golddust (polvo
 *   dorado entre haces de sol), fireflies (luciérnagas que parpadean sobre
 *   hierba) y sparks (chispas y ascuas que ascienden).
 */
import { TAU, bandV, dot, halo, line, tableOf, wrap01, type BackdropDraw } from "./backdropKit";

const TRANSPARENT = "rgba(0,0,0,0)";

/* ------------------------------------------------------------------ */
/* bokeh — discos de luz desenfocados con parallax y aros brillantes   */
/* ------------------------------------------------------------------ */
export const drawBokeh: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 48;
  const tb = tableOf("bokeh", seed, N);
  const minDim = Math.min(w, h);
  const sc = Math.max(0.42, minDim / 620);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Ambiente cálido y velo de luz diagonal */
  halo(ctx, w * 0.24, h * 0.26, w * 0.5, kit.a(kit.flower, 0.09), kit.a(kit.flower, 0.03), TRANSPARENT);
  halo(ctx, w * 0.8, h * 0.72, w * 0.52, kit.a(kit.accent, 0.07), kit.a(kit.accent, 0.02), TRANSPARENT);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.3);
  bandV(ctx, -w * 0.75, -h * 0.3, w * 1.5, h * 0.6, TRANSPARENT, kit.a(kit.pollen, 0.07), TRANSPARENT);
  ctx.restore();

  /* 3 planos: lejos (0-17), medio (18-33), cerca (34-47) */
  for (let i = 0; i < N; i++) {
    const plane = i < 18 ? 0 : i < 34 ? 1 : 2;
    const depth = plane === 0 ? 0.48 : plane === 1 ? 0.78 : 1.15;
    const col = i % 4 === 0 ? kit.flower : i % 4 === 1 ? kit.accent : i % 4 === 2 ? kit.boltGlow : kit.pollen;
    const r = Math.max(1.3, (6 + tb.c[i] * 22) * depth * sc);
    const y = wrap01(tb.b[i] - t * 0.0000075 * (0.45 + tb.d[i]) * depth) * (h + r * 2 + 40) - r - 20;
    const x = tb.a[i] * w + Math.sin(t * 0.00026 * (0.4 + tb.e[i]) + tb.f[i] * TAU) * w * 0.038 * depth;
    const al = (0.1 + 0.17 * tb.f[i]) * (plane === 2 ? 1.2 : 1);
    if (plane === 0) {
      dot(ctx, x, y, r * 0.92, kit.a(col, al * 0.72));
      dot(ctx, x, y, r * 0.45, kit.a(kit.textMain, al * 1.15));
    } else if (plane === 1) {
      halo(ctx, x, y, r, kit.a(col, al), kit.a(col, al * 0.42), kit.a(col, 0.015));
      dot(ctx, x, y, r * 0.32, kit.a(kit.textMain, al * 1.2));
    } else {
      halo(ctx, x, y, r, kit.a(col, al * 1.25), kit.a(col, al * 0.5), kit.a(col, 0.02));
      /* Aro clásico de bokeh */
      ctx.strokeStyle = kit.a(kit.textMain, Math.min(0.5, al * 1.5));
      ctx.lineWidth = Math.max(0.9, r * 0.045);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.9, 0, TAU);
      ctx.stroke();
      dot(ctx, x - r * 0.24, y - r * 0.26, r * 0.16, kit.a(kit.textMain, Math.min(0.7, al * 2.1)));
    }
  }
  /* Motas brillantes muy pequeñas */
  for (let i = 34; i < N; i++) {
    const x = wrap01(tb.a[i] + t * 0.000012) * w;
    const y = tb.b[i] * h + Math.sin(t * 0.0008 + i) * 5;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.0014 * (0.5 + tb.e[i]) + i));
    dot(ctx, x, y, 0.7 + tb.d[i] * 0.7, kit.a(kit.pollen, 0.16 + 0.3 * tw));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* golddust — polvo dorado flotando entre haces de luz                 */
/* ------------------------------------------------------------------ */
export const drawGolddust: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 112;
  const tb = tableOf("golddust", seed, N);
  const minDim = Math.min(w, h);
  const sc = Math.max(0.52, minDim / 560);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Haces de sol diagonales que oscilan lentamente */
  for (let k = 0; k < 3; k++) {
    const pulse = 0.82 + 0.18 * Math.sin(t * 0.00022 + k * 1.6);
    ctx.save();
    ctx.translate(w * (0.16 + 0.27 * k), -h * 0.08);
    ctx.rotate(0.42 + 0.035 * Math.sin(t * 0.00018 + k * 1.1));
    bandV(ctx, -w * 0.07, 0, w * 0.14, h * 1.3, kit.a(kit.pollen, 0.115 * pulse), TRANSPARENT, kit.a(kit.pollen, 0.045 * pulse));
    ctx.restore();
  }
  /* Resplandor cálido inferior */
  halo(ctx, w * 0.5, h * 1.05, w * 0.68, kit.a(kit.pollen, 0.14), kit.a(kit.flower, 0.05), TRANSPARENT);

  /* 96 motas de polvo en 3 profundidades */
  for (let i = 0; i < 96; i++) {
    const depth = tb.f[i];
    const r = Math.max(0.6, (0.6 + tb.c[i] * 1.7 * (0.6 + depth)) * sc);
    const x = wrap01(tb.a[i] + t * 0.00001 * (0.4 + depth) + 0.022 * Math.sin(t * 0.0007 + i * 1.3)) * (w + 20) - 10;
    const y = wrap01(tb.b[i] - t * 0.000014 * (0.4 + depth)) * (h + 20) - 10 + Math.sin(t * 0.0009 + i * 1.7) * 6;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0013 * (0.5 + tb.d[i]) + tb.e[i] * TAU));
    const col = i % 3 === 0 ? kit.textMain : i % 3 === 1 ? kit.pollen : kit.spark;
    const al = (0.2 + 0.5 * tb.e[i]) * tw;
    if (r > 1.55) halo(ctx, x, y, r * 4.2, kit.a(col, al * 0.36), kit.a(col, al * 0.12), TRANSPARENT);
    dot(ctx, x, y, r, kit.a(col, al));
  }
  /* 14 destellos grandes en cruz */
  for (let i = 96; i < 110; i++) {
    const x = wrap01(tb.a[i] + t * 0.000014) * w + Math.sin(t * 0.0006 + i) * 5;
    const y = wrap01(tb.b[i] - t * 0.000016) * h;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.0016 * (0.5 + tb.c[i]) + i * 2.1));
    const rad = (2.2 + tb.d[i] * 2.4) * sc * (0.55 + 0.45 * tw);
    halo(ctx, x, y, rad * 5, kit.a(kit.pollen, 0.3 * tw), kit.a(kit.pollen, 0.1 * tw), TRANSPARENT);
    line(ctx, x - rad * 2, y, x + rad * 2, y, kit.a(kit.textMain, 0.72 * tw), Math.max(0.8, rad * 0.22));
    line(ctx, x, y - rad * 2, x, y + rad * 2, kit.a(kit.textMain, 0.72 * tw), Math.max(0.8, rad * 0.22));
    dot(ctx, x, y, rad * 0.55, kit.a(kit.textMain, 0.85 * tw));
  }
  /* Calima baja */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.8, w, h * 0.2, TRANSPARENT, kit.a(kit.flower, 0.08), TRANSPARENT);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* fireflies — luciérnagas que vagan y parpadean sobre hierba oscura   */
/* ------------------------------------------------------------------ */
export const drawFireflies: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 62;
  const tb = tableOf("fireflies", seed, N);
  const minDim = Math.min(w, h);
  const sc = Math.max(0.55, minDim / 560);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Noche: resplandor lunar arriba y ambiente húmedo abajo */
  halo(ctx, w * 0.74, h * 0.12, w * 0.42, kit.a(kit.energyTail, 0.14), kit.a(kit.energyTail, 0.04), TRANSPARENT);
  halo(ctx, w * 0.5, h * 0.95, w * 0.62, kit.a(kit.energyGlow, 0.1), kit.a(kit.firefly, 0.04), TRANSPARENT);

  /* 38 luciérnagas: paseo de Lissajous determinista + parpadeo agudo */
  for (let i = 0; i < 38; i++) {
    const fx = tb.a[i] * w;
    const fy = h * (0.28 + 0.62 * tb.b[i]);
    const sx = w * (0.055 + 0.055 * tb.d[i]);
    const sy = h * (0.05 + 0.06 * tb.e[i]);
    const x = fx + Math.sin(t * 0.00034 * (0.5 + tb.c[i]) + tb.d[i] * TAU) * sx + Math.sin(t * 0.00095 + i * 1.7) * w * 0.012;
    const y = fy + Math.cos(t * 0.0004 * (0.5 + tb.e[i]) + tb.f[i] * TAU) * sy + Math.sin(t * 0.0012 + i * 2.3) * h * 0.012;
    const raw = Math.sin(t * 0.00115 * (0.42 + tb.c[i]) + tb.f[i] * TAU + 0.95);
    const blink = raw > 0 ? raw * raw * raw : 0;
    const al = 0.1 + 0.9 * blink;
    const col = i % 3 === 0 ? kit.energyGlow : i % 3 === 1 ? kit.firefly : kit.pollen;
    const r = Math.max(0.85, (1.1 + tb.d[i] * 1.1) * sc);
    halo(ctx, x, y, r * 7, kit.a(col, 0.3 * al), kit.a(col, 0.1 * al), TRANSPARENT);
    dot(ctx, x, y, r * 1.8, kit.a(col, 0.4 * al));
    dot(ctx, x, y, r * 0.8, kit.a(kit.textMain, 0.9 * al));
  }

  /* Hierba oscura en dos capas (silueta source-over) */
  ctx.globalCompositeOperation = "source-over";
  for (let layer = 0; layer < 2; layer++) {
    const blades = 12;
    const hMax = h * (0.1 + layer * 0.075);
    for (let b = 0; b < blades; b++) {
      const idx = 38 + layer * 12 + b;
      const bx = ((b + 0.15 + 0.7 * tb.a[idx]) / blades) * w;
      const bh = hMax * (0.45 + 0.75 * tb.b[idx]);
      const sway = Math.sin(t * 0.00075 * (0.6 + tb.c[idx]) + b * 1.3 + layer) * w * 0.022 * (0.5 + tb.d[idx]);
      const tipX = bx + sway + (tb.e[idx] - 0.5) * w * 0.03;
      ctx.strokeStyle = layer === 0 ? "rgba(4,10,7,0.5)" : "rgba(3,8,5,0.68)";
      ctx.lineWidth = Math.max(1.1, (layer === 0 ? 1.6 : 2.4) * sc);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx, h + 2);
      ctx.quadraticCurveTo(bx + sway * 0.35, h - bh * 0.55, tipX, h - bh);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "lighter";
  bandV(ctx, 0, h * 0.78, w, h * 0.22, TRANSPARENT, kit.a(kit.energyTail, 0.1), TRANSPARENT);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* sparks — chispas y ascuas que suben desde abajo                     */
/* ------------------------------------------------------------------ */
export const drawSparks: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 72;
  const tb = tableOf("sparks", seed, N);
  const minDim = Math.min(w, h);
  const sc = Math.max(0.55, minDim / 560);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Calor inferior y humo cálido */
  halo(ctx, w * 0.5, h * 1.05, w * 0.64, kit.a(kit.boltGlow, 0.2), kit.a(kit.flower, 0.07), TRANSPARENT);
  halo(ctx, w * 0.28, h * 1.02, w * 0.4, kit.a(kit.spark, 0.11), kit.a(kit.spark, 0.03), TRANSPARENT);
  halo(ctx, w * 0.62, h * 0.34, w * 0.5, kit.a(kit.energyTail, 0.07), kit.a(kit.energyTail, 0.02), TRANSPARENT);

  /* 54 chispas ascendentes con estela y desvanecido en los extremos */
  ctx.lineCap = "round";
  for (let i = 0; i < 54; i++) {
    const phase = tb.b[i];
    const u = wrap01(phase + t * 0.0001 * (0.5 + tb.d[i]));
    const fade = Math.sin(u * Math.PI);
    if (fade <= 0.01) continue;
    const y = h * (1.03 - u * 1.06);
    const x = tb.a[i] * w + Math.sin(u * 4.4 + tb.e[i] * TAU + t * 0.0004) * w * 0.075 * (0.35 + tb.f[i]);
    const al = (0.24 + 0.5 * tb.f[i]) * (0.22 + 0.78 * fade);
    const col = i % 3 === 0 ? kit.boltGlow : i % 3 === 1 ? kit.spark : kit.pollen;
    const len = Math.max(3, (5 + tb.c[i] * 12) * (0.45 + 0.55 * fade) * sc);
    line(ctx, x, y, x - len * 0.36, y + len, kit.a(col, al * 0.66), 1 + tb.d[i] * 0.9);
    dot(ctx, x, y, Math.max(0.7, (0.8 + tb.c[i] * 1.1) * sc), kit.a(kit.textMain, al));
  }
  /* 8 ascuas grandes que flotan y laten */
  for (let i = 54; i < 62; i++) {
    const y = wrap01(tb.b[i] - t * 0.000038 * (0.4 + tb.d[i])) * (h + 30) - 15;
    const x = tb.a[i] * w + Math.sin(t * 0.00055 * (0.5 + tb.c[i]) + i * 1.3) * w * 0.045;
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.0014 * (0.5 + tb.e[i]) + i * 1.9));
    const r = Math.max(1, (1.4 + tb.f[i] * 1.6) * sc);
    const col = i % 2 === 0 ? kit.boltGlow : kit.pollen;
    halo(ctx, x, y, r * 8, kit.a(col, 0.24 * pulse), kit.a(col, 0.08 * pulse), TRANSPARENT);
    dot(ctx, x, y, r, kit.a(kit.textMain, 0.55 + 0.4 * pulse));
  }
  /* Motas diminutas dispersas (índices 62..71) */
  for (let i = 62; i < N; i++) {
    const x = wrap01(tb.a[i] - t * 0.00001) * w;
    const y = wrap01(tb.b[i] - t * 0.00003) * h;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0018 * (0.5 + tb.c[i]) + i));
    dot(ctx, x, y, 0.65 + tb.d[i] * 0.7, kit.a(kit.pollen, 0.16 + 0.4 * tw));
  }
  bandV(ctx, 0, h * 0.84, w, h * 0.16, TRANSPARENT, kit.a(kit.boltGlow, 0.1), TRANSPARENT);
  ctx.restore();
};

export const LIGHT_DRAWS = {
  bokeh: drawBokeh,
  golddust: drawGolddust,
  fireflies: drawFireflies,
  sparks: drawSparks,
} as const;
