/**
 * Fondos vivos · familia Agua y aire:
 *   bubbles (burbujas con profundidad y brillos), waves (olas en capas con
 *   espuma), ripples (reflejos y ondas concéntricas) y petals (pétalos
 *   arrastrados por el viento).
 */
import { TAU, bandV, dot, halo, line, tableOf, wrap01, type BackdropDraw } from "./backdropKit";

const TRANSPARENT = "rgba(0,0,0,0)";

/* ------------------------------------------------------------------ */
/* bubbles — burbujas ascendentes con parallax, brillo y reflejo        */
/* ------------------------------------------------------------------ */
export const drawBubbles: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 40;
  const tb = tableOf("bubbles", seed, N);
  const minDim = Math.min(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Haz de luz superior y resplandor del fondo */
  for (let k = 0; k < 3; k++) {
    ctx.save();
    ctx.translate(w * (0.2 + 0.3 * k), -h * 0.05);
    ctx.rotate(0.2 + 0.05 * Math.sin(t * 0.00018 + k * 1.7) + k * 0.04);
    bandV(ctx, -w * 0.07, 0, w * 0.14, h * 1.02, kit.a(kit.energyGlow, 0.085), TRANSPARENT, kit.a(kit.energyGlow, 0.03));
    ctx.restore();
  }
  halo(ctx, w * 0.5, h * 1.06, w * 0.64, kit.a(kit.energyTail, 0.14), kit.a(kit.energyTail, 0.05), TRANSPARENT);

  for (let i = 0; i < 34; i++) {
    const near = i >= 20;
    const depth = near ? 1.25 : 0.72;
    const baseR = (2.2 + tb.c[i] * 12) * depth;
    const span = h + 60;
    const y = wrap01(tb.b[i] - t * 0.000013 * (0.45 + tb.d[i]) * depth) * span - 30;
    const sway = Math.sin(t * 0.0007 * (0.6 + tb.e[i]) + tb.f[i] * TAU + y * 0.013) * (8 + 12 * tb.f[i]) * depth;
    const x = tb.a[i] * w + sway;
    const r = Math.max(1.2, baseR * Math.max(0.35, minDim / 620));
    const al = 0.16 + 0.24 * tb.e[i];
    const ring = i % 3 === 0 ? kit.accent : i % 3 === 1 ? kit.energyGlow : kit.textMain;
    /* Cuerpo translúcido, aro, brillo superior izquierdo y punto de luz */
    dot(ctx, x, y, r, kit.a(kit.accent, al * 0.32));
    ctx.strokeStyle = kit.a(ring, al * 1.45);
    ctx.lineWidth = Math.max(0.7, r * 0.09);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    if (near) {
      halo(ctx, x - r * 0.28, y - r * 0.3, r * 0.72, kit.a(kit.textMain, al * 0.95), kit.a(kit.accent, al * 0.3), TRANSPARENT);
      ctx.strokeStyle = kit.a(kit.textMain, Math.min(0.85, al * 2.2));
      ctx.lineWidth = Math.max(0.7, r * 0.1);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, -2.55, -1.05);
      ctx.stroke();
    }
    dot(ctx, x - r * 0.34, y - r * 0.34, Math.max(0.6, r * 0.15), kit.a(kit.textMain, Math.min(0.9, al * 2.4)));
  }
  /* Motas en suspensión */
  for (let i = 34; i < N; i++) {
    const x = tb.a[i] * w + Math.sin(t * 0.0004 + i) * 10;
    const y = wrap01(tb.b[i] - t * 0.00002) * h;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0014 + tb.c[i] * TAU));
    dot(ctx, x, y, 0.7 + tb.d[i] * 1.1, kit.a(kit.spark, 0.15 + 0.35 * tw));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* waves — olas apiladas con perspectiva, cresta luminosa y espuma     */
/* ------------------------------------------------------------------ */
export const drawWaves: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 46;
  const tb = tableOf("waves", seed, N);
  const minDim = Math.min(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Resplandor de luna/horizonte */
  halo(ctx, w * 0.5 + Math.sin(t * 0.0001) * w * 0.02, h * 0.13, w * 0.5, kit.a(kit.pollen, 0.15), kit.a(kit.flower, 0.06), TRANSPARENT);
  halo(ctx, w * 0.5, h * 0.16, minDim * 0.16, kit.a(kit.textMain, 0.2), kit.a(kit.pollen, 0.09), TRANSPARENT);

  /* Columna de reflejo lunar */
  bandV(ctx, w * 0.5 - w * 0.045, h * 0.15, w * 0.09, h * 0.4, kit.a(kit.pollen, 0.12), TRANSPARENT, kit.a(kit.pollen, 0.05));

  /* 5 bandas de olas: de lejos (arriba) a cerca (abajo) */
  for (let k = 0; k < 5; k++) {
    const baseY = h * (0.4 + k * 0.108);
    const amp = h * (0.02 + 0.013 * k + 0.01 * tb.a[k]);
    const speed = 0.00042 + 0.00016 * k;
    const phase = k * 1.35 + tb.b[k] * 5 + t * speed * (k % 2 === 0 ? 1 : -0.82);
    const freq = 5.4 + k * 0.75;
    const c1 = k === 0 ? kit.energyTail : k < 3 ? kit.energyGlow : kit.accent;
    const c2 = k < 2 ? kit.energyTail : k < 4 ? kit.energyGlow : kit.flower;
    const waveAt = (u: number): number =>
      baseY +
      Math.sin(u * freq + phase) * amp +
      Math.sin(u * (freq * 2.27) + phase * 1.6 + k) * amp * 0.36;
    const g = ctx.createLinearGradient(0, baseY - amp * 2.2, 0, h);
    g.addColorStop(0, kit.a(c1, 0.2));
    g.addColorStop(0.45, kit.a(c2, 0.1));
    g.addColorStop(1, kit.a(c2, 0.035));
    ctx.fillStyle = g;
    ctx.beginPath();
    const steps = 28;
    ctx.moveTo(0, waveAt(0));
    for (let s = 1; s <= steps; s++) ctx.lineTo((s / steps) * w, waveAt(s / steps));
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    /* Cresta luminosa */
    ctx.strokeStyle = kit.a(kit.textMain, 0.15 + 0.045 * k);
    ctx.lineWidth = 1 + k * 0.28;
    ctx.beginPath();
    ctx.moveTo(0, waveAt(0));
    for (let s = 1; s <= steps; s++) ctx.lineTo((s / steps) * w, waveAt(s / steps));
    ctx.stroke();
    /* Espuma: motas sobre la cresta que parpadean con el vaivén */
    for (let j = 0; j < 6; j++) {
      const idx = 10 + k * 6 + j;
      const u = tb.a[idx];
      const shim = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0011 * (0.6 + tb.b[idx]) + idx * 1.9));
      const fx = u * w;
      const fy = waveAt(u) + (1.5 + tb.c[idx] * 4) * Math.max(0.4, minDim / 500);
      dot(ctx, fx, fy, 0.7 + tb.d[idx] * 1.5, kit.a(kit.textMain, (0.16 + 0.42 * tb.e[idx]) * shim));
    }
  }
  /* Bruma baja */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.8, w, h * 0.2, TRANSPARENT, kit.a(kit.energyTail, 0.09), kit.a(kit.energyGlow, 0.025));
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* ripples — reflejos brillantes sobre agua tranquila y ondas          */
/* ------------------------------------------------------------------ */
export const drawRipples: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 66;
  const tb = tableOf("ripples", seed, N);
  const minDim = Math.min(w, h);
  const maxDim = Math.max(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Franja cálida de luz reflejada */
  bandV(ctx, 0, h * 0.12, w, h * 0.5, TRANSPARENT, TRANSPARENT, kit.a(kit.pollen, 0.11));
  /* Orbes de luz reflejados */
  const o1x = w * (0.38 + 0.24 * tb.a[40]);
  const o1y = h * (0.24 + 0.1 * tb.b[40]);
  halo(ctx, o1x, o1y, minDim * 0.2, kit.a(kit.textMain, 0.26), kit.a(kit.pollen, 0.12), TRANSPARENT);
  halo(ctx, o1x, o1y, minDim * 0.07, kit.a(kit.textMain, 0.42), kit.a(kit.pollen, 0.2), TRANSPARENT);
  const o2x = w * (0.16 + 0.12 * tb.c[41]);
  const o2y = h * (0.2 + 0.08 * tb.d[41]);
  halo(ctx, o2x, o2y, minDim * 0.12, kit.a(kit.flower, 0.22), kit.a(kit.flower, 0.08), TRANSPARENT);

  /* Reflejos horizontales: 36 trazos con perspectiva y vaivén */
  for (let i = 0; i < 36; i++) {
    const depth = 0.35 + 0.65 * (i / 36);
    const y = h * (0.17 + 0.6 * (i / 36) + 0.012 * (tb.b[i] - 0.5)) + Math.sin(t * 0.0009 + i * 1.7) * 1.6 * depth;
    const len = w * (0.025 + 0.105 * tb.c[i]) * (0.4 + depth);
    const x = wrap01(tb.a[i] + Math.sin(t * 0.00038 * (0.5 + tb.d[i]) + i) * 0.03) * w;
    const al = (0.07 + 0.23 * tb.e[i]) * depth;
    const col = i % 3 === 0 ? kit.textMain : i % 3 === 1 ? kit.pollen : kit.accent;
    line(ctx, x - len * 0.5, y, x + len * 0.5, y, kit.a(col, al), 0.8 + 1.7 * depth);
  }

  /* Ondas concéntricas: 4 centros con 3 anillos expansivos */
  for (let k = 0; k < 4; k++) {
    const idx = 36 + k;
    const cx = w * (0.14 + 0.72 * tb.a[idx]);
    const cy = h * (0.42 + 0.34 * tb.b[idx]);
    const period = 3200 + 1900 * tb.c[idx];
    const u0 = wrap01(t / period + tb.d[idx]);
    for (let r = 0; r < 3; r++) {
      const v = wrap01(u0 + r * 0.2);
      const rx = maxDim * (0.018 + 0.115 * v) * (0.55 + 0.5 * tb.e[idx]);
      const ry = rx * 0.32;
      if (!(rx > 0.01)) continue;
      const al = (1 - v) * 0.36;
      ctx.strokeStyle = kit.a(r === 0 ? kit.accent : kit.energyGlow, al);
      ctx.lineWidth = 1.1 + (1 - v) * 0.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      ctx.stroke();
    }
  }

  /* Chispas sobre el agua */
  for (let i = 50; i < N; i++) {
    const x = tb.a[i] * w + Math.sin(t * 0.0005 + i) * 8;
    const y = h * (0.24 + 0.5 * tb.b[i]);
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.0015 * (0.5 + tb.c[i]) + i));
    dot(ctx, x, y, 0.7 + tb.d[i] * 1.2, kit.a(i % 2 === 0 ? kit.textMain : kit.pollen, 0.2 + 0.42 * tw));
  }
  /* Niebla baja */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.76, w, h * 0.24, TRANSPARENT, kit.a(kit.energyTail, 0.1), kit.a(kit.accent, 0.025));
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* petals — pétalos al viento con profundidad y estelas suaves         */
/* ------------------------------------------------------------------ */
export const drawPetals: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 44;
  const tb = tableOf("petals", seed, N);
  const minDim = Math.min(w, h);
  const sc = Math.max(0.42, minDim / 520);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Resplandores de ambiente */
  halo(ctx, w * 0.18, h * 0.16, w * 0.42, kit.a(kit.pollen, 0.12), kit.a(kit.pollen, 0.04), TRANSPARENT);
  halo(ctx, w * 0.84, h * 0.76, w * 0.46, kit.a(kit.flower, 0.1), kit.a(kit.flower, 0.03), TRANSPARENT);

  /* Estelas de viento (3 curvas sinusoidales muy tenues) */
  ctx.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const y0 = h * (0.2 + 0.28 * k + 0.07 * tb.a[k]);
    const amp = h * (0.035 + 0.03 * tb.b[k]);
    const ph = t * (0.00035 + 0.00012 * k) + k * 1.9 + tb.c[k] * 4;
    ctx.strokeStyle = kit.a(kit.textMain, 0.055 + 0.02 * k);
    ctx.lineWidth = 1.1 + k * 0.35;
    ctx.beginPath();
    for (let s = 0; s <= 22; s++) {
      const u = s / 22;
      const x = -w * 0.05 + u * w * 1.1;
      const y = y0 + Math.sin(u * 5.2 + ph) * amp + Math.sin(u * 2.1 - ph * 0.6) * amp * 0.5;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  /* Pétalos: 18 lejanos + 16 cercanos */
  for (let i = 0; i < 34; i++) {
    const near = i >= 18;
    const size = (near ? 9.2 : 4.8) * (0.55 + 0.75 * tb.c[i]) * sc;
    const x = wrap01(tb.a[i] + t * (near ? 0.00003 : 0.000016) * (0.5 + tb.d[i]) + 0.018 * Math.sin(t * 0.0006 + i)) * (w + 80) - 40;
    const y = wrap01(tb.b[i] + t * (near ? 0.000013 : 0.000006) * (0.5 + tb.e[i])) * (h + 60) - 30 + Math.sin(t * 0.0011 + i * 1.3) * 13 * sc;
    const rot = t * (near ? 0.00048 : 0.0003) * (0.5 + tb.f[i]) * (i % 2 === 0 ? 1 : -1) + tb.e[i] * TAU;
    const col = i % 5 === 0 ? kit.flower : i % 5 === 1 ? kit.pollen : i % 5 === 2 ? kit.accent : i % 5 === 3 ? kit.textMain : kit.firefly;
    const al = (near ? 0.35 : 0.22) + 0.3 * tb.d[i];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = kit.a(col, al);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.95, -size * 0.22, 0, size);
    ctx.quadraticCurveTo(-size * 0.95, -size * 0.22, 0, -size);
    ctx.fill();
    line(ctx, 0, -size * 0.62, 0, size * 0.58, kit.a(kit.textMain, al * 0.6), Math.max(0.45, size * 0.09));
    ctx.restore();
  }
  /* Motas de polvo suspendidas */
  for (let i = 34; i < N; i++) {
    const x = wrap01(tb.a[i] + t * 0.000012) * w;
    const y = tb.b[i] * h + Math.sin(t * 0.0007 + i) * 8;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0012 * (0.5 + tb.c[i]) + i));
    dot(ctx, x, y, 0.6 + tb.d[i], kit.a(kit.pollen, 0.14 + 0.32 * tw));
  }
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.8, w, h * 0.2, TRANSPARENT, kit.a(kit.energyTail, 0.08), TRANSPARENT);
  ctx.restore();
};

export const WATER_DRAWS = {
  bubbles: drawBubbles,
  waves: drawWaves,
  ripples: drawRipples,
  petals: drawPetals,
} as const;
