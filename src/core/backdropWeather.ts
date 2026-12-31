/**
 * Fondos vivos · familia Clima:
 *   rain (lluvia en capas con salpicaduras y bruma), snow (copos por capas,
 *   ventisca y nieve acumulada), storm (nubes, cortinas de agua y rayos con
 *   doble destello) y ash (ceniza a la deriva con ascuas cálidas).
 */
import { TAU, bandV, dot, halo, line, tableOf, wrap01, type BackdropDraw } from "./backdropKit";

const TRANSPARENT = "rgba(0,0,0,0)";

/* ------------------------------------------------------------------ */
/* rain — lluvia con profundidad (lejos/medio/cerca), salpicaduras y bruma */
/* ------------------------------------------------------------------ */
export const drawRain: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 122;
  const tb = tableOf("rain", seed, N);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Nubes cargadas arriba (deriva lenta) */
  halo(ctx, w * (0.28 + 0.05 * Math.sin(t * 0.00008)), h * 0.04, w * 0.5, kit.a(kit.energyTail, 0.16), kit.a(kit.energyTail, 0.05), TRANSPARENT);
  halo(ctx, w * (0.76 + 0.04 * Math.cos(t * 0.00007)), h * 0.02, w * 0.46, kit.a(kit.energyGlow, 0.09), kit.a(kit.energyGlow, 0.03), TRANSPARENT);
  ctx.lineCap = "round";

  /* Lluvia lejana (40 trazos finos y cortos) */
  for (let i = 0; i < 40; i++) {
    const u = wrap01(tb.b[i] + t * 0.00034 * (0.55 + tb.c[i]));
    const x = wrap01(tb.a[i] + u * 0.2) * w;
    const y = u * (h + 30) - 15;
    const len = 8 + tb.d[i] * 12;
    line(ctx, x, y, x - len * 0.24, y + len, kit.a(kit.textMain, 0.06 + 0.08 * tb.e[i]), 0.8);
  }
  /* Lluvia media y cercana (70 trazos) */
  for (let i = 40; i < 110; i++) {
    const near = i >= 86;
    const u = wrap01(tb.b[i] + t * (near ? 0.00062 : 0.00046) * (0.55 + tb.c[i]));
    const x = wrap01(tb.a[i] + u * 0.26) * w;
    const y = u * (h + 50) - 25;
    const len = (near ? 22 : 13) + tb.d[i] * (near ? 26 : 16);
    const al = (near ? 0.16 : 0.09) + 0.2 * tb.e[i] * (near ? 1.15 : 0.8);
    const col = i % 5 === 0 ? kit.accent : i % 3 === 0 ? kit.energyGlow : kit.textMain;
    line(ctx, x, y, x - len * 0.26, y + len, kit.a(col, al), near ? 1 + tb.f[i] * 0.8 : 0.9);
    if (near && tb.f[i] > 0.72) dot(ctx, x, y, 0.9, kit.a(kit.textMain, al * 1.6));
  }
  /* Salpicaduras: anillos que se abren al caer las gotas */
  for (let j = 0; j < 10; j++) {
    const idx = 110 + j;
    const period = 1300 + 900 * tb.c[idx];
    const u = wrap01(t / period + tb.a[idx]);
    if (u > 0.42) continue;
    const v = u / 0.42;
    const cx = tb.b[idx] * w + Math.sin(t * 0.0007 + j) * 4;
    const cy = h * (0.88 + 0.1 * tb.d[idx]);
    const rx = 2.5 + 17 * v;
    const al = (1 - v) * 0.42;
    ctx.strokeStyle = kit.a(j % 2 === 0 ? kit.accent : kit.textMain, al);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 0.32, 0, 0, TAU);
    ctx.stroke();
    dot(ctx, cx, cy - 1 - v * 4, 0.9, kit.a(kit.textMain, al));
  }
  /* Bruma baja azulada */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.62, w, h * 0.38, TRANSPARENT, kit.a(kit.energyGlow, 0.1), kit.a(kit.energyGlow, 0.035));
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* snow — copos en 3 capas, ventisca suave y montículos de nieve       */
/* ------------------------------------------------------------------ */
export const drawSnow: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 122;
  const tb = tableOf("snow", seed, N);
  const minDim = Math.min(w, h);
  const sc = Math.max(0.5, minDim / 560);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Resplandor frío del cielo */
  halo(ctx, w * 0.22, h * 0.08, w * 0.52, kit.a(kit.energyGlow, 0.13), kit.a(kit.energyGlow, 0.04), TRANSPARENT);
  halo(ctx, w * 0.82, h * 0.12, w * 0.42, kit.a(kit.energyTail, 0.1), kit.a(kit.energyTail, 0.03), TRANSPARENT);

  /* Copos lejanos (60): puntos pequeños y lentos */
  for (let i = 0; i < 60; i++) {
    const fall = t * 0.000022 * (0.45 + tb.c[i]);
    const x = wrap01(tb.a[i] + Math.sin(t * 0.00045 * (0.5 + tb.d[i]) + tb.e[i] * TAU) * 0.018 + t * 0.000004) * w;
    const y = wrap01(tb.b[i] + fall) * (h + 20) - 10;
    const tw = 0.55 + 0.45 * Math.abs(Math.sin(t * 0.0011 * (0.5 + tb.f[i]) + i));
    dot(ctx, x, y, (0.55 + tb.e[i] * 0.85) * sc, kit.a(kit.textMain, (0.18 + 0.28 * tb.f[i]) * tw));
  }
  /* Copos medios (35) */
  for (let i = 60; i < 95; i++) {
    const fall = t * 0.00004 * (0.45 + tb.c[i]);
    const x = wrap01(tb.a[i] + Math.sin(t * 0.00055 * (0.5 + tb.d[i]) + tb.e[i] * TAU) * 0.03 + t * 0.000008) * (w + 30) - 15;
    const y = wrap01(tb.b[i] + fall) * (h + 30) - 15;
    const r = (1.05 + tb.e[i] * 1.15) * sc;
    const al = 0.26 + 0.3 * tb.f[i];
    dot(ctx, x, y, r, kit.a(kit.textMain, al));
    if (tb.f[i] > 0.62) halo(ctx, x, y, r * 3.2, kit.a(kit.energyGlow, al * 0.28), kit.a(kit.energyGlow, al * 0.1), TRANSPARENT);
  }
  /* Copos cercanos (15): cristales de 6 brazos */
  for (let i = 95; i < 110; i++) {
    const fall = t * 0.00007 * (0.45 + tb.c[i]);
    const x = wrap01(tb.a[i] + Math.sin(t * 0.0007 * (0.5 + tb.d[i]) + tb.e[i] * TAU) * 0.04 + t * 0.000013) * (w + 60) - 30;
    const y = wrap01(tb.b[i] + fall) * (h + 60) - 30;
    const r = (2.5 + tb.e[i] * 2.2) * sc;
    const al = 0.5 + 0.32 * tb.f[i];
    const rot = t * 0.00035 * (0.4 + tb.d[i]) * (i % 2 === 0 ? 1 : -1) + i;
    halo(ctx, x, y, r * 3, kit.a(kit.textMain, al * 0.22), kit.a(kit.accent, al * 0.08), TRANSPARENT);
    for (let arm = 0; arm < 3; arm++) {
      const ang = rot + (arm * Math.PI) / 3;
      const dx = Math.cos(ang) * r;
      const dy = Math.sin(ang) * r;
      line(ctx, x - dx, y - dy, x + dx, y + dy, kit.a(kit.textMain, al), Math.max(0.8, r * 0.22));
    }
    dot(ctx, x, y, r * 0.3, kit.a(kit.textMain, Math.min(0.95, al * 1.3)));
  }

  /* Montículos de nieve acumulada (2 capas) */
  for (let layer = 0; layer < 2; layer++) {
    const baseY = h * (0.9 + layer * 0.055);
    const amp = h * (0.035 + 0.015 * layer);
    const ph = (layer + 1) * 1.4 + t * 0.00012;
    ctx.fillStyle = kit.a(kit.textMain, layer === 0 ? 0.075 : 0.11);
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let s = 0; s <= 16; s++) {
      const u = s / 16;
      const y = baseY + Math.sin(u * (5.5 - layer * 1.4) + ph) * amp + Math.sin(u * 2.3 + ph * 0.7) * amp * 0.4;
      ctx.lineTo(u * w, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
  /* Ventisca baja */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.74, w, h * 0.26, TRANSPARENT, kit.a(kit.textMain, 0.07), kit.a(kit.energyGlow, 0.03));
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* storm — nubes oscuras, cortinas de agua y rayos con doble destello  */
/* ------------------------------------------------------------------ */
export const drawStorm: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 112;
  const tb = tableOf("storm", seed, N);
  const maxDim = Math.max(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  /* Nubes oscuras (siluetas suaves que se desplazan) */
  for (let k = 0; k < 5; k++) {
    const cx = w * (0.12 + 0.2 * k + 0.04 * Math.sin(t * 0.00009 + k * 1.4)) + tb.a[50 + k] * w * 0.06;
    const cy = h * (0.02 + 0.07 * tb.b[50 + k]);
    const r = w * (0.2 + 0.08 * tb.c[50 + k]);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.55);
    halo(ctx, 0, 0, r, "rgba(4,6,14,0.5)", "rgba(4,6,14,0.24)", "rgba(0,0,0,0)");
    ctx.restore();
  }
  ctx.globalCompositeOperation = "lighter";
  /* Tinte eléctrico en las nubes */
  halo(ctx, w * 0.3, h * 0.02, w * 0.5, kit.a(kit.energyTail, 0.14), kit.a(kit.energyTail, 0.04), TRANSPARENT);
  halo(ctx, w * 0.74, h * 0.05, w * 0.4, kit.a(kit.energyGlow, 0.08), kit.a(kit.energyGlow, 0.03), TRANSPARENT);

  /* Rayo determinista con ciclo y doble destello (visible también en t=0) */
  const period = 5200 + 1400 * tb.a[60];
  const u = wrap01(t / period + 0.022);
  const life = u / 0.17;
  let flash = 0;
  let boltX = 0;
  if (life < 1) {
    flash = (1 - life) * (0.5 + 0.5 * Math.abs(Math.sin(life * 15 + 0.6)));
    /* Destello ambiental (ilumina nubes y lluvia) */
    halo(ctx, w * 0.5, h * 0.28, maxDim * 0.95, kit.a(kit.energyGlow, 0.19 * flash), kit.a(kit.textMain, 0.06 * flash), TRANSPARENT);
    halo(ctx, w * 0.5, h * 0.05, w * 0.62, kit.a(kit.energyGlow, 0.22 * flash), kit.a(kit.energyGlow, 0.07 * flash), TRANSPARENT);
    /* Trazado del rayo (misma fórmula para halo y núcleo, sin asignar arrays) */
    boltX = w * (0.24 + 0.52 * tb.a[61]);
    const topY = h * 0.05;
    const botY = h * (0.6 + 0.2 * tb.b[61]);
    const segs = 10;
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? kit.a(kit.energyGlow, 0.26 * flash) : kit.a(kit.textMain, 0.92 * flash);
      ctx.lineWidth = pass === 0 ? Math.max(3, w * 0.008) : Math.max(1.1, w * 0.0022);
      ctx.lineJoin = pass === 0 ? "round" : "miter";
      ctx.lineCap = "round";
      ctx.beginPath();
      let x = boltX;
      ctx.moveTo(x, topY);
      for (let s = 1; s <= segs; s++) {
        x += (tb.c[62 + s] - 0.5) * w * 0.085;
        x = Math.max(w * 0.04, Math.min(w * 0.96, x));
        const y = topY + ((botY - topY) * s) / segs;
        ctx.lineTo(x + (s % 2 === 0 ? 1 : -1) * w * 0.012 * tb.d[62 + s], y);
      }
      const bx0 = boltX + (tb.c[62 + 3] - 0.5) * w * 0.085 + (tb.c[62 + 4] - 0.5) * w * 0.085;
      const by0 = topY + ((botY - topY) * 3) / segs;
      ctx.moveTo(bx0, by0);
      ctx.lineTo(bx0 + w * 0.07 * (tb.e[70] - 0.3), by0 + h * 0.12);
      ctx.lineTo(bx0 + w * 0.1 * (tb.e[71] - 0.3), by0 + h * 0.2);
      ctx.stroke();
    }
    halo(ctx, boltX, topY + (botY - topY) * 0.3, w * 0.1, kit.a(kit.textMain, 0.3 * flash), kit.a(kit.energyGlow, 0.12 * flash), TRANSPARENT);
  }

  /* Cortinas de agua inclinadas que barren la escena */
  for (let k = 0; k < 3; k++) {
    const sweep = wrap01(t * 0.000055 * (0.7 + 0.2 * k) + k * 0.37 + tb.a[80 + k]);
    const cx = (sweep * 1.5 - 0.25) * w;
    ctx.save();
    ctx.translate(cx, h * 0.55);
    ctx.rotate(0.24);
    bandV(ctx, -w * 0.1, -h * 0.8, w * 0.2, h * 1.6, TRANSPARENT, TRANSPARENT, kit.a(kit.energyGlow, 0.06 + 0.02 * k));
    ctx.restore();
  }

  /* Lluvia intensa (50 trazos) + lluvia lejana (30) */
  ctx.lineCap = "round";
  for (let i = 0; i < 30; i++) {
    const uu = wrap01(tb.b[82 + (i % 18)] + t * 0.0004 * (0.55 + tb.c[82 + (i % 18)]));
    const x = wrap01(tb.a[82 + (i % 18)] + uu * 0.24) * w;
    const y = uu * (h + 40) - 20;
    const len = 10 + tb.d[82 + (i % 18)] * 14;
    line(ctx, x, y, x - len * 0.28, y + len, kit.a(kit.textMain, 0.07 + 0.05 * tb.e[82 + (i % 18)]), 0.85);
  }
  for (let i = 0; i < 50; i++) {
    const uu = wrap01(tb.b[i] + t * 0.0006 * (0.55 + tb.c[i]));
    const x = wrap01(tb.a[i] + uu * 0.3) * w;
    const y = uu * (h + 60) - 30;
    const len = 16 + tb.d[i] * 28;
    const al = 0.11 + 0.18 * tb.e[i] + 0.12 * flash;
    const col = i % 5 === 0 ? kit.accent : i % 3 === 0 ? kit.energyGlow : kit.textMain;
    line(ctx, x, y, x - len * 0.3, y + len, kit.a(col, al), 0.9 + tb.f[i] * 0.7);
  }

  /* Bruma baja */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.68, w, h * 0.32, TRANSPARENT, kit.a(kit.energyGlow, 0.09), kit.a(kit.energyGlow, 0.025));
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* ash — ceniza a la deriva entre neblina cálida y ascuas              */
/* ------------------------------------------------------------------ */
export const drawAsh: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 100;
  const tb = tableOf("ash", seed, N);
  const minDim = Math.min(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Neblina cálida y resplandor de brasas al fondo */
  halo(ctx, w * (0.3 + 0.05 * Math.sin(t * 0.00007)), h * 0.32, w * 0.52, kit.a(kit.flower, 0.12), kit.a(kit.flower, 0.035), TRANSPARENT);
  halo(ctx, w * (0.76 + 0.04 * Math.cos(t * 0.00008)), h * 0.68, w * 0.54, kit.a(kit.boltGlow, 0.1), kit.a(kit.boltGlow, 0.03), TRANSPARENT);
  bandV(ctx, 0, h * 0.7, w, h * 0.3, TRANSPARENT, kit.a(kit.boltGlow, 0.12), kit.a(kit.flower, 0.04));

  /* Ceniza fina (43 motas) */
  for (let i = 0; i < 43; i++) {
    const x = wrap01(tb.a[i] + t * 0.000012 * (0.5 + tb.d[i]) + 0.022 * Math.sin(t * 0.0005 + i * 1.3)) * (w + 20) - 10;
    const y = wrap01(tb.b[i] + t * 0.000017 * (0.4 + tb.c[i])) * (h + 20) - 10;
    const r = Math.max(0.6, (0.6 + tb.e[i] * 1.5) * Math.max(0.6, minDim / 560));
    const col = i % 4 === 0 ? kit.pollen : i % 3 === 0 ? kit.textMain : kit.energyTail;
    dot(ctx, x, y, r, kit.a(col, 0.13 + 0.22 * tb.f[i]));
  }
  /* Copos de ceniza cercanos (12): pequeñas lascas inclinadas */
  for (let i = 43; i < 55; i++) {
    const x = wrap01(tb.a[i] + t * 0.000022 * (0.5 + tb.d[i]) + 0.03 * Math.sin(t * 0.0007 + i)) * (w + 30) - 15;
    const y = wrap01(tb.b[i] + t * 0.00003 * (0.4 + tb.c[i])) * (h + 30) - 15;
    const s = (3 + tb.e[i] * 4) * Math.max(0.55, minDim / 560);
    const ang = t * 0.0005 * (i % 2 === 0 ? 1 : -1) + tb.f[i] * TAU;
    const dx = Math.cos(ang) * s;
    const dy = Math.sin(ang) * s;
    line(ctx, x - dx, y - dy, x + dx, y + dy, kit.a(kit.textMain, 0.22 + 0.26 * tb.f[i]), 1 + tb.e[i] * 0.8);
  }
  /* Ascuas (16): brillan con pulso lento y halo */
  for (let i = 55; i < 71; i++) {
    const x = wrap01(tb.a[i] + t * 0.00002 * (0.5 + tb.d[i]) + 0.03 * Math.sin(t * 0.0008 + i * 1.1)) * (w + 20) - 10;
    const y = wrap01(tb.b[i] - t * 0.000028 * (0.4 + tb.c[i])) * (h + 20) - 10;
    const pulse = 0.42 + 0.58 * Math.abs(Math.sin(t * 0.0015 * (0.5 + tb.e[i]) + i * 1.7));
    const r = Math.max(0.9, (1.1 + tb.f[i] * 1.5) * Math.max(0.6, minDim / 560));
    const col = i % 2 === 0 ? kit.boltGlow : kit.spark;
    halo(ctx, x, y, r * 6.5, kit.a(col, 0.26 * pulse), kit.a(col, 0.09 * pulse), TRANSPARENT);
    dot(ctx, x, y, r, kit.a(kit.textMain, 0.72 * pulse + 0.18));
  }
  /* Humo tenue arrastrado */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.06, w, h * 0.34, "rgba(6,5,8,0.22)", TRANSPARENT, TRANSPARENT);
  ctx.restore();
};

export const WEATHER_DRAWS = {
  rain: drawRain,
  snow: drawSnow,
  storm: drawStorm,
  ash: drawAsh,
} as const;
