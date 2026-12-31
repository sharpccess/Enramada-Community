/**
 * Fondos vivos · familia Escenas:
 *   forest (bosque en capas con niebla, rayos de luz y motas) y ocean
 *   (fondo marino con rayos, peces, mantas, burbujas y algas).
 */
import { TAU, bandV, dot, halo, line, tableOf, wrap01, type BackdropDraw } from "./backdropKit";

const TRANSPARENT = "rgba(0,0,0,0)";

/* ------------------------------------------------------------------ */
/* forest — bosque en 3 planos con niebla entre capas                  */
/* ------------------------------------------------------------------ */
export const drawForest: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 86;
  const tb = tableOf("forest", seed, N);
  const minDim = Math.min(w, h);
  ctx.save();
  /* Luz que se filtra por el dosel */
  ctx.globalCompositeOperation = "lighter";
  halo(ctx, w * 0.5, h * 0.02, w * 0.52, kit.a(kit.pollen, 0.15), kit.a(kit.firefly, 0.055), TRANSPARENT);
  halo(ctx, w * 0.7, h * 0.16, w * 0.32, kit.a(kit.firefly, 0.1), kit.a(kit.firefly, 0.03), TRANSPARENT);

  /* Planos de árboles: lejos (8), medio (10), cerca (8) */
  const layers = [
    { count: 8, start: 0, col: "rgba(8,17,14,0.36)", hMin: 0.48, hMax: 0.68, wMin: 0.012, wMax: 0.02, par: 0.008 },
    { count: 10, start: 8, col: "rgba(6,12,10,0.52)", hMin: 0.6, hMax: 0.82, wMin: 0.018, wMax: 0.028, par: 0.014 },
    { count: 8, start: 18, col: "rgba(3,7,6,0.74)", hMin: 0.8, hMax: 1.02, wMin: 0.026, wMax: 0.042, par: 0.022 },
  ];
  for (let ly = 0; ly < layers.length; ly++) {
    const L = layers[ly];
    const shift = Math.sin(t * 0.00005 + ly * 1.4) * w * L.par;
    ctx.globalCompositeOperation = "source-over";
    for (let j = 0; j < L.count; j++) {
      const idx = L.start + j;
      const tx = ((j + 0.2 + 0.62 * tb.a[idx]) / L.count) * w + shift;
      const th = h * (L.hMin + (L.hMax - L.hMin) * tb.b[idx]);
      const tw = w * (L.wMin + (L.wMax - L.wMin) * tb.c[idx]);
      const topY = h - th;
      ctx.fillStyle = L.col;
      /* Tronco ligeramente inclinado */
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.5, h + 2);
      ctx.lineTo(tx - tw * 0.28, topY);
      ctx.lineTo(tx + tw * 0.28, topY);
      ctx.lineTo(tx + tw * 0.5, h + 2);
      ctx.closePath();
      ctx.fill();
      /* Ramas */
      const brY = topY + th * (0.18 + 0.12 * tb.d[idx]);
      line(ctx, tx, brY, tx - tw * (1.6 + tb.e[idx] * 1.4), brY - th * 0.08, L.col, Math.max(1, tw * 0.28));
      line(ctx, tx, brY + th * 0.06, tx + tw * (1.4 + tb.f[idx] * 1.5), brY + th * 0.01, L.col, Math.max(1, tw * 0.24));
      /* Copas: 3 masas elípticas */
      for (let b = 0; b < 3; b++) {
        const ex = tx + (b - 1) * tw * (1.6 + 0.6 * tb.a[(idx + b) % 26]);
        const ey = topY - tw * (0.2 + 0.9 * tb.b[(idx + b * 3) % 26]) + (b === 1 ? -th * 0.04 : 0);
        const erx = tw * (2.4 + 1.3 * tb.c[(idx + b * 5) % 26]);
        const ery = tw * (1.7 + 0.9 * tb.d[(idx + b * 7) % 26]);
        ctx.beginPath();
        ctx.ellipse(ex, ey, erx, ery, 0, 0, TAU);
        ctx.fill();
      }
    }
    /* Niebla entre planos (más densa al fondo) */
    ctx.globalCompositeOperation = "lighter";
    const mx = w * (0.3 + 0.4 * Math.sin(t * 0.00007 + ly * 2.1));
    const my = h * (0.56 + 0.1 * ly);
    halo(ctx, mx, my, w * 0.55, kit.a(kit.textMain, ly === 0 ? 0.1 : 0.075), kit.a(kit.energyGlow, 0.035), TRANSPARENT);
    halo(ctx, w - mx, my + h * 0.06, w * 0.42, kit.a(kit.textMain, 0.06), kit.a(kit.textMain, 0.02), TRANSPARENT);
  }

  /* Rayos de luz diagonales entre los troncos */
  for (let k = 0; k < 3; k++) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(w * (0.4 + 0.11 * k), -h * 0.06);
    ctx.rotate(0.2 + 0.03 * Math.sin(t * 0.00018 + k * 1.5) + k * 0.03);
    bandV(ctx, -w * 0.042, 0, w * 0.084, h * 0.96, kit.a(kit.pollen, 0.13 - 0.02 * k), TRANSPARENT, kit.a(kit.pollen, 0.035));
    ctx.restore();
  }

  /* Motas de polvo flotando en la luz */
  ctx.globalCompositeOperation = "lighter";
  for (let i = 34; i < 64; i++) {
    const x = wrap01(tb.a[i] + Math.sin(t * 0.0004 + i * 1.3) * 0.02 + t * 0.000008) * w;
    const y = wrap01(tb.b[i] - t * 0.000012 * (0.5 + tb.c[i])) * h * 0.86 + h * 0.05;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0012 * (0.5 + tb.d[i]) + i));
    dot(ctx, x, y, Math.max(0.6, (0.6 + tb.e[i] * 1.1) * Math.max(0.55, minDim / 560)), kit.a(i % 3 === 0 ? kit.firefly : kit.pollen, 0.16 + 0.4 * tw));
  }
  /* Niebla baja */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.72, w, h * 0.28, TRANSPARENT, kit.a(kit.textMain, 0.085), kit.a(kit.energyGlow, 0.025));
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* ocean — fondo marino: haces, peces, mantas, burbujas, algas         */
/* ------------------------------------------------------------------ */
export const drawOcean: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 92;
  const tb = tableOf("ocean", seed, N);
  const minDim = Math.min(w, h);
  const sc = Math.max(0.5, minDim / 560);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Luz del agua desde la superficie */
  bandV(ctx, 0, 0, w, h * 0.6, kit.a(kit.energyGlow, 0.16), TRANSPARENT, kit.a(kit.energyGlow, 0.06));
  halo(ctx, w * 0.5, -h * 0.08, w * 0.62, kit.a(kit.textMain, 0.13), kit.a(kit.energyGlow, 0.06), TRANSPARENT);

  /* Haces de luz diagonales que se mecen */
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.translate(w * (0.14 + 0.23 * k), -h * 0.06);
    ctx.rotate(0.17 + 0.045 * Math.sin(t * 0.00017 + k * 1.3) + (k - 1.5) * 0.045);
    bandV(ctx, -w * 0.046, 0, w * 0.092, h * 0.96, kit.a(kit.energyGlow, 0.14 - 0.018 * k), TRANSPARENT, kit.a(kit.energyGlow, 0.04));
    ctx.restore();
  }

  /* Banco de 24 peces pequeños cruzando en cardumen */
  for (let i = 18; i < 42; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const speed = 0.00004 + 0.000035 * tb.c[i];
    const u = wrap01(tb.a[i] + t * speed * dir);
    const x = (dir > 0 ? u : 1 - u) * (w + 80) - 40;
    const y = h * (0.24 + 0.3 * tb.b[i]) + Math.sin(t * 0.001 * (0.5 + tb.d[i]) + i * 1.4) * h * 0.03;
    const size = (2.4 + tb.e[i] * 4.2) * sc;
    const al = 0.2 + 0.22 * tb.f[i];
    const col = i % 3 === 0 ? kit.accent : i % 3 === 1 ? kit.spark : kit.textMain;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 0.003 * (0.5 + tb.d[i]) + i) * 0.2);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.fillStyle = kit.a(col, al);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 1.5, size * 0.58, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-size * 1.35, 0);
    ctx.lineTo(-size * 2.25, -size * 0.55);
    ctx.lineTo(-size * 2.25, size * 0.55);
    ctx.closePath();
    ctx.fill();
    dot(ctx, size * 0.6, -size * 0.12, Math.max(0.45, size * 0.14), kit.a(kit.textMain, Math.min(0.9, al * 2.2)));
    ctx.restore();
  }

  /* Mantas silenciosas (source-over) */
  ctx.globalCompositeOperation = "source-over";
  for (let k = 0; k < 2; k++) {
    const idx = 70 + k;
    const u = wrap01(t * 0.000028 * (0.8 + 0.3 * k) + (k === 0 ? 0.18 : 0.62));
    const dir = k === 0 ? 1 : -1;
    const x = (dir > 0 ? u : 1 - u) * (w + 240) - 120;
    const y = h * (0.34 + 0.16 * tb.a[idx]) + Math.sin(t * 0.0007 + k * 1.6) * h * 0.035;
    const s = minDim * (0.15 + 0.05 * tb.b[idx]);
    const flap = Math.sin(t * 0.0013 + k * 1.9) * 0.32;
    ctx.save();
    ctx.translate(x, y);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.fillStyle = "rgba(4,12,16,0.56)";
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(-s * 0.4, -s * (0.5 + flap), 0, -s * (0.16 + flap * 0.3));
    ctx.quadraticCurveTo(s * 0.4, -s * (0.5 + flap), s, 0);
    ctx.quadraticCurveTo(s * 0.4, s * (0.34 - flap * 0.5), 0, s * 0.16);
    ctx.quadraticCurveTo(-s * 0.4, s * (0.34 - flap * 0.5), -s, 0);
    ctx.closePath();
    ctx.fill();
    line(ctx, 0, s * 0.1, -s * 0.9, s * 0.3, "rgba(4,12,16,0.5)", Math.max(1, s * 0.05));
    ctx.restore();
  }

  /* Burbujas (18) y plancton (28) */
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 18; i++) {
    const y = wrap01(tb.b[i] - t * 0.000028 * (0.5 + tb.c[i])) * (h + 30) - 15;
    const x = tb.a[i] * w + Math.sin(t * 0.0008 * (0.6 + tb.d[i]) + i * 1.7 + y * 0.012) * 11 * sc;
    const r = Math.max(1.1, (1.6 + tb.d[i] * 3.6) * sc);
    const al = 0.18 + 0.26 * tb.e[i];
    ctx.strokeStyle = kit.a(i % 3 === 0 ? kit.accent : kit.energyGlow, al * 1.4);
    ctx.lineWidth = Math.max(0.7, r * 0.14);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    dot(ctx, x, y, r, kit.a(kit.accent, al * 0.28));
    dot(ctx, x - r * 0.32, y - r * 0.32, Math.max(0.5, r * 0.22), kit.a(kit.textMain, Math.min(0.85, al * 2.1)));
  }
  for (let i = 42; i < 70; i++) {
    const x = wrap01(tb.a[i] + Math.sin(t * 0.0003 + i) * 0.012) * w;
    const y = wrap01(tb.b[i] - t * 0.00001 * (0.5 + tb.c[i])) * h;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0012 * (0.5 + tb.d[i]) + i));
    dot(ctx, x, y, Math.max(0.55, (0.6 + tb.e[i] * 1.0) * sc), kit.a(i % 3 === 0 ? kit.spark : kit.energyGlow, 0.14 + 0.34 * tw));
  }

  /* Fondo marino: rocas y algas que se mecen */
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(3,8,11,0.62)";
  ctx.beginPath();
  ctx.moveTo(0, h + 2);
  for (let s = 0; s <= 14; s++) {
    const u = s / 14;
    const y = h * (0.9 + 0.028 * Math.sin(u * 6.2 + 0.6) + 0.016 * Math.sin(u * 13.5 + 1.7));
    ctx.lineTo(u * w, y);
  }
  ctx.lineTo(w, h + 2);
  ctx.closePath();
  ctx.fill();
  for (let k = 0; k < 12; k++) {
    const idx = 74 + k;
    const bx = ((k + 0.15 + 0.7 * tb.a[idx]) / 12) * w;
    const bh = h * (0.1 + 0.17 * tb.b[idx]);
    const sway = Math.sin(t * 0.00085 * (0.6 + tb.c[idx]) + k * 1.2) * w * 0.022;
    const tipX = bx + sway + (tb.d[idx] - 0.5) * w * 0.02;
    ctx.strokeStyle = "rgba(6,22,20,0.66)";
    ctx.lineWidth = Math.max(1.4, (2 + tb.e[idx] * 1.6) * sc);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx, h * 0.93);
    ctx.quadraticCurveTo(bx + sway * 0.3, h * 0.93 - bh * 0.55, tipX, h * 0.93 - bh);
    ctx.stroke();
    ctx.strokeStyle = kit.a(kit.energyTail, 0.26);
    ctx.lineWidth = Math.max(0.6, 0.9 * sc);
    ctx.beginPath();
    ctx.moveTo(bx, h * 0.92);
    ctx.quadraticCurveTo(bx + sway * 0.3, h * 0.92 - bh * 0.55, tipX, h * 0.92 - bh);
    ctx.stroke();
  }
  /* Bruma abisal inferior */
  ctx.globalCompositeOperation = "lighter";
  bandV(ctx, 0, h * 0.72, w, h * 0.28, TRANSPARENT, kit.a(kit.energyTail, 0.12), TRANSPARENT);
  ctx.restore();
};

export const SCENE_DRAWS = {
  forest: drawForest,
  ocean: drawOcean,
} as const;
