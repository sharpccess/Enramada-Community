/**
 * Fondos vivos · familia Cielo y espacio:
 *   starfield (estrellas por capas + fugaces), aurora (cortinas + brillo),
 *   nebula (gases + polvo + estrellas), galaxy (espiral rotando) y
 *   planets (planeta con anillos, luna y campo estelar).
 */
import { TAU, bandH, bandV, bell, dot, halo, line, tableOf, wrap01, type BackdropDraw } from "./backdropKit";

const TRANSPARENT = "rgba(0,0,0,0)";

/* ------------------------------------------------------------------ */
/* starfield — campo estelar con parallax, destellos y estrellas fugaces */
/* ------------------------------------------------------------------ */
export const drawStarfield: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 140;
  const tb = tableOf("starfield", seed, N);
  const minDim = Math.min(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Vía láctea: banda diagonal muy tenue */
  ctx.save();
  ctx.translate(w * 0.5, h * 0.44);
  ctx.rotate(-0.36);
  bandH(ctx, -w, -h * 0.2, w * 2, h * 0.4, TRANSPARENT, TRANSPARENT, kit.a(kit.energyTail, 0.085));
  bandH(ctx, -w, -h * 0.09, w * 2, h * 0.18, TRANSPARENT, TRANSPARENT, kit.a(kit.flower, 0.05));
  ctx.restore();

  /* 3 capas de parallax: lejos (0-79), medio (80-119), cerca (120-139) */
  for (let i = 0; i < N; i++) {
    const depth = i < 80 ? 0 : i < 120 ? 1 : 2;
    const bx = tb.a[i];
    const by = tb.b[i];
    const size = tb.c[i];
    const speed = tb.d[i];
    const phase = tb.e[i];
    const hue = tb.f[i];
    const drift = t * (0.0000035 + depth * 0.000006) * (0.45 + speed);
    const x = wrap01(bx + drift) * w;
    const y = by * h;
    const tw = 0.42 + 0.58 * Math.abs(Math.sin(t * 0.0011 * (0.55 + speed) + phase * TAU));
    const r = depth === 0 ? 0.5 + size * 0.75 : depth === 1 ? 0.85 + size * 1.05 : 1.45 + size * 1.4;
    const al = (depth === 0 ? 0.22 + 0.3 * tw : depth === 1 ? 0.34 + 0.42 * tw : 0.48 + 0.44 * tw) * (0.7 + 0.3 * (1 - by * 0.4));
    const col = hue < 0.56 ? kit.textMain : hue < 0.78 ? kit.pollen : hue < 0.9 ? kit.accent : kit.spark;
    if (depth === 2) {
      halo(ctx, x, y, r * 4.2, kit.a(col, al * 0.34), kit.a(col, al * 0.12), TRANSPARENT);
    }
    dot(ctx, x, y, r, kit.a(col, al));
    if (depth === 2 && size > 0.72) {
      /* destello en cruz de las más brillantes */
      const gl = r * 3.6;
      line(ctx, x - gl, y, x + gl, y, kit.a(col, al * 0.34), 1);
      line(ctx, x, y - gl, x, y + gl, kit.a(col, al * 0.28), 1);
    }
  }

  /* Estrellas fugaces deterministas (3, con cola degradada) */
  for (let k = 0; k < 3; k++) {
    const cyc = 4400 + k * 1900;
    const off = k === 0 ? 0.07 : 0.3 + k * 0.27;
    const u = wrap01((t + off * cyc) / cyc);
    const life = u / 0.2;
    if (life >= 1) continue;
    const sx = w * (0.1 + 0.27 * k + 0.22 * tb.a[10 + k]);
    const sy = h * (0.06 + 0.11 * k + 0.08 * tb.b[10 + k]);
    const ang = 0.38 + 0.18 * tb.c[10 + k];
    const travel = minDim * (0.5 + 0.16 * k);
    const dirX = Math.cos(ang);
    const dirY = Math.sin(ang);
    const hx = sx + dirX * travel * life;
    const hy = sy + dirY * travel * life;
    const len = minDim * (0.12 + 0.05 * tb.d[10 + k]) * (0.3 + 0.7 * life);
    const tx = hx - dirX * len;
    const ty = hy - dirY * len;
    const al = (0.25 + 0.75 * bell(life * 0.86 + 0.07)) * 0.9;
    const grad = ctx.createLinearGradient(tx, ty, hx, hy);
    grad.addColorStop(0, kit.a(kit.textMain, 0));
    grad.addColorStop(0.65, kit.a(kit.accent, al * 0.45));
    grad.addColorStop(1, kit.a(kit.textMain, al));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.5 + k * 0.35;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    halo(ctx, hx, hy, Math.max(4, minDim * 0.022), kit.a(kit.textMain, al * 0.55), kit.a(kit.accent, al * 0.2), TRANSPARENT);
    dot(ctx, hx, hy, Math.max(0.9, minDim * 0.004), kit.a(kit.textMain, al));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* aurora — cortinas ondulantes con capa exterior + núcleo brillante   */
/* ------------------------------------------------------------------ */
export const drawAurora: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("aurora", seed, 64);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Resplandor de horizonte */
  halo(ctx, w * 0.5, h * 1.04, w * 0.72, kit.a(kit.energyTail, 0.17), kit.a(kit.energyTail, 0.07), TRANSPARENT);
  halo(ctx, w * 0.28, h * 1.02, w * 0.42, kit.a(kit.firefly, 0.09), kit.a(kit.firefly, 0.03), TRANSPARENT);

  const steps = 18;
  for (let k = 0; k < 5; k++) {
    const bx = w * (0.08 + k * 0.2 + 0.05 * (tb.a[k] - 0.5));
    const amp = w * (0.048 + 0.018 * tb.b[k]);
    const top = -h * 0.08;
    const bottom = h * (0.52 + 0.14 * tb.c[k] + 0.05 * (k % 2));
    const speed = 0.00013 + k * 0.000045 + 0.00004 * tb.d[k];
    const t0 = t * speed + k * 1.7 + tb.e[k] * 6;
    const c1 = k % 2 === 0 ? kit.energyGlow : kit.firefly;
    const c2 = k % 2 === 0 ? kit.flower : kit.energyTail;
    const peak = 0.13 + 0.05 * tb.f[k];
    /* Capa exterior ancha (velo) */
    let g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, kit.a(c1, 0));
    g.addColorStop(0.3, kit.a(c1, peak));
    g.addColorStop(0.72, kit.a(c2, peak * 0.55));
    g.addColorStop(1, kit.a(c2, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - amp * 1.7, top);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const y = top + (bottom - top) * u;
      const x = bx - amp * 0.65 + Math.sin(u * 4.2 + t0) * amp * (0.4 + 0.65 * u);
      ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const y = top + (bottom - top) * u;
      const x = bx + amp * 1.35 + Math.sin(u * 3.1 + t0 + 1.2) * amp * (0.3 + 0.7 * u);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    /* Núcleo estrecho y brillante con shimmer */
    const coreW = amp * (0.42 + 0.2 * Math.sin(t * 0.0009 + k * 1.9));
    g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, kit.a(kit.spark, 0));
    g.addColorStop(0.38, kit.a(kit.spark, peak * 1.25));
    g.addColorStop(0.7, kit.a(kit.textMain, peak * 0.75));
    g.addColorStop(1, kit.a(c2, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    const cx0 = bx + amp * 0.28 * Math.sin(t0 * 0.7);
    ctx.moveTo(cx0 - coreW * 1.2, top);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const y = top + (bottom - top) * u;
      ctx.lineTo(cx0 - coreW * 0.55 + Math.sin(u * 4.6 + t0 + 0.6) * coreW * 0.9, y);
    }
    for (let i = steps; i >= 0; i--) {
      const u = i / steps;
      const y = top + (bottom - top) * u;
      ctx.lineTo(cx0 + coreW * 0.55 + Math.sin(u * 3.6 + t0 + 1.5) * coreW * 0.9, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  /* Estrellas que asoman tras las cortinas */
  for (let i = 0; i < 40; i++) {
    const x = tb.a[i] * w;
    const y = tb.b[i] * h * 0.6;
    const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.0013 * (0.5 + tb.c[i]) + tb.d[i] * TAU));
    dot(ctx, x, y, 0.55 + tb.e[i] * 0.9, kit.a(i % 4 === 0 ? kit.accent : kit.textMain, 0.18 + 0.4 * tw));
  }

  /* Niebla baja */
  ctx.globalCompositeOperation = "source-over";
  bandV(ctx, 0, h * 0.74, w, h * 0.26, TRANSPARENT, kit.a(kit.energyTail, 0.11), kit.a(kit.energyGlow, 0.035));
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* nebula — gases a varias escalas, polvo oscuro y estrellas           */
/* ------------------------------------------------------------------ */
export const drawNebula: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("nebula", seed, 96);
  const maxDim = Math.max(w, h);
  const cols = [kit.flower, kit.energyGlow, kit.boltGlow, kit.accent, kit.pollen, kit.firefly, kit.energyTail];
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Capa de gas principal (7 nubes con parallax lento) */
  for (let k = 0; k < 7; k++) {
    const cx = w * (0.08 + 0.14 * k) + Math.sin(t * 0.0001 + k * 1.3 + tb.a[k] * 5) * w * 0.035;
    const cy = h * (0.34 + 0.16 * Math.sin(k * 2.1 + tb.b[k] * 6)) + Math.cos(t * 0.00008 + k * 0.9) * h * 0.03;
    const R = maxDim * (0.19 + 0.1 * tb.c[k]);
    const c1 = cols[k % cols.length];
    const c2 = cols[(k + 3) % cols.length];
    halo(ctx, cx, cy, R, kit.a(c1, 0.21), kit.a(c2, 0.095), TRANSPARENT);
  }
  /* Núcleo brillante de la nebulosa */
  const coreX = w * (0.42 + 0.08 * tb.a[40]);
  const coreY = h * (0.42 + 0.08 * tb.b[40]);
  halo(ctx, coreX, coreY, maxDim * 0.2, kit.a(kit.textMain, 0.16), kit.a(kit.pollen, 0.08), TRANSPARENT);
  halo(ctx, coreX, coreY, maxDim * 0.07, kit.a(kit.textMain, 0.24), kit.a(kit.spark, 0.1), TRANSPARENT);

  /* Bandas de polvo oscuro (source-over) para dar profundidad */
  ctx.globalCompositeOperation = "source-over";
  for (let k = 0; k < 3; k++) {
    const dx = w * (0.3 + 0.2 * k) + Math.sin(t * 0.00007 + k * 2) * w * 0.02;
    const dy = h * (0.46 + 0.1 * Math.sin(k * 1.7 + tb.d[k] * 4));
    const dr = maxDim * (0.18 + 0.06 * tb.e[k]);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(-0.32 + 0.2 * k);
    ctx.scale(1, 0.42);
    halo(ctx, 0, 0, dr, "rgba(5,4,12,0.34)", "rgba(5,4,12,0.16)", TRANSPARENT);
    ctx.restore();
  }

  /* Estrellas y polvo estelar */
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 64; i++) {
    const x = tb.a[30 + (i % 26)] * w + (i >= 26 ? w * 0.37 : 0);
    const px = wrap01(x / w) * w;
    const py = tb.b[30 + (i % 26)] * h;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.0012 * (0.5 + tb.c[30 + (i % 26)]) + i));
    const col = i % 5 === 0 ? kit.spark : i % 3 === 0 ? kit.pollen : kit.textMain;
    dot(ctx, px, py, 0.55 + tb.d[30 + (i % 26)] * 1.25, kit.a(col, 0.2 + 0.42 * tw));
  }
  for (let i = 0; i < 12; i++) {
    const x = tb.a[60 + i] * w;
    const y = tb.b[60 + i] * h;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.0015 + tb.c[60 + i] * TAU));
    const gl = 2.2 + tb.d[60 + i] * 2.6;
    line(ctx, x - gl, y, x + gl, y, kit.a(kit.textMain, 0.28 * tw), 1);
    line(ctx, x, y - gl, x, y + gl, kit.a(kit.textMain, 0.28 * tw), 1);
    dot(ctx, x, y, 1.1, kit.a(kit.textMain, 0.55 * tw));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* galaxy — espiral de brazos giratorios con núcleo cálido             */
/* ------------------------------------------------------------------ */
export const drawGalaxy: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 120;
  const tb = tableOf("galaxy", seed, N);
  const minDim = Math.min(w, h);
  const cx = w * 0.5 + Math.sin(t * 0.00006) * w * 0.008;
  const cy = h * 0.5 + Math.cos(t * 0.00005) * h * 0.01;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  /* Estrellas de fondo */
  for (let i = 90; i < N; i++) {
    const x = tb.a[i] * w;
    const y = tb.b[i] * h;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 * (0.5 + tb.c[i]) + i * 1.7));
    dot(ctx, x, y, 0.5 + tb.d[i] * 0.9, kit.a(i % 4 === 0 ? kit.accent : kit.textMain, 0.2 + 0.4 * tw));
  }

  /* Halos externos de la galaxia (inclinada) */
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.55 + 0.04 * Math.sin(t * 0.0002));
  halo(ctx, 0, 0, minDim * 0.62, kit.a(kit.energyTail, 0.13), kit.a(kit.flower, 0.06), TRANSPARENT);
  halo(ctx, 0, 0, minDim * 0.34, kit.a(kit.accent, 0.14), kit.a(kit.energyGlow, 0.07), TRANSPARENT);
  ctx.restore();

  /* Brazos espirales: 3 brazos × 30 grumos de luz */
  const rot = t * 0.000055 + 0.35;
  const rMax = Math.min(w * 0.45, h * 0.86);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(1, 0.54);
  for (let i = 0; i < 90; i++) {
    const arm = i % 3;
    const j = (i - arm) / 3;
    const u = (j + 1) / 30;
    const rr = rMax * (0.07 + 0.93 * Math.pow(u, 0.86));
    const ang = (arm * TAU) / 3 + u * 3.7 + (tb.a[i] - 0.5) * 0.42;
    const x = Math.cos(ang) * rr;
    const y = Math.sin(ang) * rr;
    const base = (0.006 + 0.016 * (1 - u)) * Math.max(260, minDim) * (0.62 + 0.72 * tb.b[i]);
    const size = Math.max(0.7, base * 0.55);
    const cA = arm === 1 ? kit.flower : arm === 2 ? kit.energyGlow : kit.pollen;
    const cB = arm === 1 ? kit.boltGlow : arm === 2 ? kit.accent : kit.energyTail;
    const col = u < 0.28 ? kit.textMain : u < 0.56 ? cA : cB;
    const al = (0.34 - 0.2 * u) * (0.6 + 0.4 * tb.c[i]);
    halo(ctx, x, y, size * 2.5, kit.a(col, al * 0.42), kit.a(col, al * 0.18), TRANSPARENT);
    dot(ctx, x, y, size * 0.8, kit.a(col, al));
  }
  ctx.restore();

  /* Núcleo galáctico */
  halo(ctx, cx, cy, minDim * 0.2, kit.a(kit.textMain, 0.34), kit.a(kit.pollen, 0.15), TRANSPARENT);
  halo(ctx, cx, cy, minDim * 0.085, kit.a(kit.textMain, 0.5), kit.a(kit.pollen, 0.24), TRANSPARENT);
  halo(ctx, cx, cy, minDim * 0.03, kit.a(kit.textMain, 0.7), kit.a(kit.spark, 0.35), TRANSPARENT);
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* planets — planeta con anillos, luna cercana y polvo estelar         */
/* ------------------------------------------------------------------ */
export const drawPlanets: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("planets", seed, 80);
  const minDim = Math.min(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Halo lejano y campo de estrellas */
  halo(ctx, w * 0.24, h * 0.3, minDim * 0.7, kit.a(kit.energyTail, 0.13), kit.a(kit.energyTail, 0.04), TRANSPARENT);
  halo(ctx, w * 0.82, h * 0.2, minDim * 0.42, kit.a(kit.flower, 0.09), kit.a(kit.flower, 0.03), TRANSPARENT);
  for (let i = 0; i < 56; i++) {
    const x = tb.a[i] * w;
    const y = tb.b[i] * h;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.0011 * (0.5 + tb.c[i]) + tb.d[i] * TAU));
    const col = i % 5 === 0 ? kit.accent : i % 3 === 0 ? kit.pollen : kit.textMain;
    dot(ctx, x, y, 0.5 + tb.e[i] * 1.0, kit.a(col, 0.2 + 0.45 * tw));
  }

  /* Planeta principal con anillos */
  const R = Math.max(7, minDim * 0.225);
  const px = w * 0.67 + Math.sin(t * 0.00007) * w * 0.012;
  const py = h * 0.6 + Math.cos(t * 0.00009) * h * 0.014;
  const tilt = -0.36;
  const ringR = R * 1.72;
  const drawRings = (front: boolean): void => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    ctx.scale(1, 0.3);
    const a0 = front ? 0 : Math.PI;
    const a1 = front ? Math.PI : TAU;
    ctx.lineCap = "butt";
    ctx.strokeStyle = kit.a(kit.pollen, front ? 0.34 : 0.2);
    ctx.lineWidth = Math.max(1.2, R * 0.2);
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 0.86, a0, a1);
    ctx.stroke();
    ctx.strokeStyle = kit.a(kit.accent, front ? 0.3 : 0.16);
    ctx.lineWidth = Math.max(0.8, R * 0.08);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, a0, a1);
    ctx.stroke();
    ctx.strokeStyle = kit.a(kit.textMain, front ? 0.22 : 0.1);
    ctx.lineWidth = Math.max(0.6, R * 0.04);
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 1.16, a0, a1);
    ctx.stroke();
    ctx.restore();
  };
  drawRings(false);
  /* Esfera del planeta (source-over con sombreado radial) */
  ctx.globalCompositeOperation = "source-over";
  const sg = ctx.createRadialGradient(px - R * 0.36, py - R * 0.38, R * 0.08, px, py, R * 1.12);
  sg.addColorStop(0, kit.a(kit.textMain, 0.95));
  sg.addColorStop(0.32, kit.a(kit.pollen, 0.86));
  sg.addColorStop(0.62, kit.a(kit.energyGlow, 0.74));
  sg.addColorStop(0.88, kit.a(kit.energyTail, 0.62));
  sg.addColorStop(1, kit.a(kit.bgBottom, 0.88));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(px, py, R, 0, TAU);
  ctx.fill();
  /* Bandas suaves recortadas al disco */
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, R * 0.985, 0, TAU);
  ctx.clip();
  ctx.translate(px, py);
  ctx.rotate(tilt);
  for (let k = -1; k <= 1; k++) {
    const by = k * R * 0.36 + Math.sin(t * 0.0002 + k) * R * 0.02;
    ctx.fillStyle = k === 0 ? kit.a(kit.energyTail, 0.24) : kit.a(kit.flower, 0.16);
    ctx.beginPath();
    ctx.ellipse(0, by, R * 1.08, R * 0.09, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalCompositeOperation = "lighter";
  drawRings(true);

  /* Luna orbitando el planeta */
  const oa = t * 0.00024 + 1.1;
  const mx = px + Math.cos(oa) * R * 2.45;
  const my = py + Math.sin(oa) * R * 2.45 * 0.34 - R * 0.2;
  halo(ctx, mx, my, R * 0.32, kit.a(kit.textMain, 0.5), kit.a(kit.pollen, 0.2), TRANSPARENT);
  dot(ctx, mx, my, Math.max(1.1, R * 0.11), kit.a(kit.textMain, 0.92));

  /* Planeta lejano arriba a la izquierda */
  const r2 = Math.max(4, R * 0.34);
  const qx = w * 0.2 + Math.sin(t * 0.00005 + 0.8) * w * 0.007;
  const qy = h * 0.27 + Math.cos(t * 0.00007) * h * 0.008;
  halo(ctx, qx, qy, r2 * 3.4, kit.a(kit.flower, 0.2), kit.a(kit.flower, 0.06), TRANSPARENT);
  ctx.globalCompositeOperation = "source-over";
  const mg = ctx.createRadialGradient(qx - r2 * 0.35, qy - r2 * 0.35, r2 * 0.1, qx, qy, r2 * 1.1);
  mg.addColorStop(0, kit.a(kit.textMain, 0.92));
  mg.addColorStop(0.45, kit.a(kit.flower, 0.8));
  mg.addColorStop(0.82, kit.a(kit.boltGlow, 0.6));
  mg.addColorStop(1, kit.a(kit.bgBottom, 0.86));
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(qx, qy, r2, 0, TAU);
  ctx.fill();
  ctx.restore();
};

export const SKY_DRAWS = {
  starfield: drawStarfield,
  aurora: drawAurora,
  nebula: drawNebula,
  galaxy: drawGalaxy,
  planets: drawPlanets,
} as const;
