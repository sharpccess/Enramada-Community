/**
 * Fondos vivos · familia Abstracto y tech:
 *   grid (rejilla synthwave en perspectiva con sol, montañas y estrellas),
 *   plasma (cintas ondulantes y orbes de energía), tunnel (túnel warp de
 *   anillos y estelas) y hex (panal hexagonal con ondas de pulso).
 */
import { TAU, dot, halo, line, smooth01, tableOf, wrap01, type BackdropDraw } from "./backdropKit";

const TRANSPARENT = "rgba(0,0,0,0)";

/* ------------------------------------------------------------------ */
/* grid — horizonte synthwave: sol, montañas, estrellas y rejilla       */
/* ------------------------------------------------------------------ */
export const drawGrid: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 60;
  const tb = tableOf("grid", seed, N);
  const minDim = Math.min(w, h);
  const horizon = h * 0.56;
  const vx = w * 0.5;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Estrellas sobre el horizonte */
  for (let i = 0; i < 34; i++) {
    const x = tb.a[i] * w;
    const y = tb.b[i] * horizon * 0.92;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0012 * (0.5 + tb.c[i]) + tb.d[i] * TAU));
    dot(ctx, x, y, 0.55 + tb.e[i] * 0.95, kit.a(i % 4 === 0 ? kit.accent : kit.textMain, 0.18 + 0.4 * tw));
  }
  /* Sol con halo en el horizonte */
  const sunX = w * (0.5 + 0.025 * Math.sin(t * 0.00008));
  const sunR = Math.max(6, minDim * 0.27);
  halo(ctx, sunX, horizon, sunR * 1.9, kit.a(kit.flower, 0.26), kit.a(kit.energyGlow, 0.1), TRANSPARENT);
  halo(ctx, sunX, horizon - sunR * 0.3, sunR * 1.02, kit.a(kit.pollen, 0.52), kit.a(kit.flower, 0.24), kit.a(kit.boltGlow, 0.03));
  /* Franjas retro que cortan el sol (source-over) */
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let k = 0; k < 5; k++) {
    const dy = sunR * (0.16 + k * 0.17);
    const half = Math.sqrt(Math.max(0, sunR * sunR - dy * dy));
    if (half <= 0) continue;
    const thick = Math.max(1, sunR * (0.025 + k * 0.012));
    ctx.fillStyle = `rgba(5,4,14,${(0.42 + k * 0.06).toFixed(2)})`;
    ctx.fillRect(sunX - half, horizon - sunR * 0.3 + dy, half * 2, thick);
  }
  ctx.restore();

  /* Montañas en dos rangos (parallax lento) */
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let range = 0; range < 2; range++) {
    const shift = ((t * (range === 0 ? 0.000008 : 0.000016)) % 1) * w * 0.1;
    ctx.fillStyle = range === 0 ? "rgba(8,8,26,0.62)" : "rgba(4,5,14,0.78)";
    ctx.beginPath();
    ctx.moveTo(-w * 0.1, horizon + 2);
    const pts = 9;
    for (let k = 0; k <= pts; k++) {
      const u = k / pts;
      const px = -w * 0.1 + u * w * 1.2 - shift;
      const peak = k === 0 || k === pts ? 0 : (0.03 + 0.1 * tb.a[34 + range * 9 + (k % 9)]) * h * (range === 0 ? 1 : 0.72);
      ctx.lineTo(px, horizon + 2 - peak);
    }
    ctx.lineTo(w * 1.1, horizon + 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  /* Rejilla en perspectiva */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Brillo del horizonte */
  halo(ctx, vx, horizon, w * 0.52, kit.a(kit.energyGlow, 0.16), kit.a(kit.energyGlow, 0.05), TRANSPARENT);
  const lineGrad = ctx.createLinearGradient(0, horizon, 0, h);
  lineGrad.addColorStop(0, kit.a(kit.accent, 0.08));
  lineGrad.addColorStop(0.45, kit.a(kit.accent, 0.24));
  lineGrad.addColorStop(1, kit.a(kit.energyGlow, 0.44));
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.15;
  /* Verticales que convergen en el punto de fuga */
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(vx + (i / 8) * w * 0.075, horizon);
    ctx.lineTo(vx + (i / 8) * w * 1.22, h + 2);
    ctx.stroke();
  }
  /* Horizontales que bajan acelerando hacia el espectador */
  const off = wrap01(t * 0.000085);
  for (let j = 0; j < 12; j++) {
    const u = wrap01((j + off) / 12);
    const y = horizon + Math.pow(u, 2.05) * (h - horizon);
    ctx.strokeStyle = kit.a(kit.energyGlow, 0.06 + 0.34 * u);
    ctx.lineWidth = 0.9 + 1.3 * u;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  /* Línea de horizonte */
  line(ctx, 0, horizon, w, horizon, kit.a(kit.textMain, 0.5), 1.5);
  line(ctx, 0, horizon, w, horizon, kit.a(kit.energyGlow, 0.5), 3.2);
  ctx.restore();
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* plasma — cintas ondulantes de energía y orbes pulsantes              */
/* ------------------------------------------------------------------ */
export const drawPlasma: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 56;
  const tb = tableOf("plasma", seed, N);
  const minDim = Math.min(w, h);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Resplandores de fondo */
  halo(ctx, w * 0.2, h * 0.16, w * 0.48, kit.a(kit.flower, 0.12), kit.a(kit.flower, 0.035), TRANSPARENT);
  halo(ctx, w * 0.82, h * 0.8, w * 0.5, kit.a(kit.energyGlow, 0.12), kit.a(kit.energyGlow, 0.035), TRANSPARENT);

  /* 6 cintas de plasma con núcleo brillante */
  const steps = 30;
  for (let k = 0; k < 6; k++) {
    const baseY = h * (0.19 + k * 0.132);
    const amp = h * (0.034 + 0.013 * k + 0.012 * tb.a[k]);
    const speed = (0.0005 + 0.00012 * (k % 3)) * (k % 2 === 0 ? 1 : -0.85);
    const ph = k * 1.3 + tb.b[k] * 4 + t * speed;
    const thick = amp * (1.15 + 0.5 * tb.c[k]);
    const c1 = k % 2 === 0 ? kit.energyGlow : kit.flower;
    const c2 = k % 2 === 0 ? kit.energyTail : kit.boltGlow;
    const core = k % 2 === 0 ? kit.spark : kit.textMain;
    const yAt = (u: number): number =>
      baseY +
      Math.sin(u * 7.4 + ph) * amp * (0.62 + 0.38 * Math.sin(u * 3.1 + t * 0.0004 + k)) +
      Math.sin(u * 15.5 - ph * 1.4) * amp * 0.22;
    const g = ctx.createLinearGradient(0, baseY - thick * 1.8, 0, baseY + thick * 1.8);
    g.addColorStop(0, kit.a(c1, 0.025));
    g.addColorStop(0.5, kit.a(c2, 0.16));
    g.addColorStop(1, kit.a(c1, 0.025));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, yAt(0) - thick);
    for (let s = 1; s <= steps; s++) ctx.lineTo((s / steps) * w, yAt(s / steps) - thick);
    for (let s = steps; s >= 0; s--) ctx.lineTo((s / steps) * w, yAt(s / steps) + thick);
    ctx.closePath();
    ctx.fill();
    /* Núcleo */
    ctx.strokeStyle = kit.a(core, 0.34 + 0.06 * (k % 3));
    ctx.lineWidth = 1.1 + 0.35 * (k % 2);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, yAt(0));
    for (let s = 1; s <= steps; s++) ctx.lineTo((s / steps) * w, yAt(s / steps));
    ctx.stroke();
  }

  /* 4 orbes de plasma que derivan y laten */
  for (let k = 0; k < 4; k++) {
    const idx = 36 + k;
    const cx = w * (0.18 + 0.21 * k) + Math.sin(t * 0.00033 * (0.6 + tb.a[idx]) + k * 1.7) * w * 0.08;
    const cy = h * (0.32 + 0.13 * Math.sin(k * 2 + tb.b[idx] * 5)) + Math.cos(t * 0.0004 + k) * h * 0.07;
    const r = minDim * (0.09 + 0.07 * tb.c[idx]) * (0.86 + 0.22 * Math.sin(t * 0.0009 + k * 1.4));
    const col = k === 0 ? kit.flower : k === 1 ? kit.accent : k === 2 ? kit.boltGlow : kit.pollen;
    const col2 = k === 0 ? kit.energyGlow : k === 1 ? kit.energyTail : k === 2 ? kit.flower : kit.accent;
    halo(ctx, cx, cy, r, kit.a(col, 0.28), kit.a(col2, 0.11), TRANSPARENT);
    halo(ctx, cx, cy, r * 0.42, kit.a(kit.textMain, 0.3), kit.a(col, 0.12), TRANSPARENT);
  }

  /* 16 partículas de plasma flotando */
  for (let i = 16; i < 32; i++) {
    const x = wrap01(tb.a[i] + Math.sin(t * 0.0003 + i * 1.4) * 0.025) * w;
    const y = wrap01(tb.b[i] - t * 0.00003 * (0.5 + tb.c[i])) * h;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.0013 * (0.5 + tb.d[i]) + i));
    dot(ctx, x, y, 0.65 + tb.d[i] * 1.3, kit.a(i % 3 === 0 ? kit.spark : kit.textMain, 0.16 + 0.42 * tw));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* tunnel — túnel warp: anillos en perspectiva, radios y estelas        */
/* ------------------------------------------------------------------ */
export const drawTunnel: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const N = 48;
  const tb = tableOf("tunnel", seed, N);
  const minDim = Math.min(w, h);
  const maxDim = Math.max(w, h);
  const cx = w * 0.5 + Math.sin(t * 0.00024) * w * 0.042;
  const cy = h * 0.5 + Math.cos(t * 0.00021) * h * 0.032;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Brillo del fondo del túnel */
  halo(ctx, cx, cy, minDim * 0.36, kit.a(kit.energyGlow, 0.18), kit.a(kit.accent, 0.07), TRANSPARENT);
  halo(ctx, cx, cy, minDim * 0.1, kit.a(kit.textMain, 0.5), kit.a(kit.accent, 0.24), TRANSPARENT);

  /* Radios del túnel (18) que giran muy despacio */
  for (let k = 0; k < 18; k++) {
    const ang = (k / 18) * TAU + t * 0.00007;
    const cs = Math.cos(ang);
    const sn = Math.sin(ang);
    line(ctx, cx + cs * minDim * 0.06, cy + sn * minDim * 0.06, cx + cs * maxDim * 1.05, cy + sn * maxDim * 1.05, kit.a(kit.energyGlow, 0.09), 1);
  }

  /* 14 anillos que emergen del centro y crecen hacia el espectador */
  for (let k = 0; k < 14; k++) {
    const p = tb.a[30 + (k % 18)];
    const z = wrap01(k / 14 + t * 0.00015 * (0.85 + 0.3 * p) + p * 0.07);
    const r = (0.035 + 1.18 * Math.pow(z, 2.15)) * minDim * (0.92 + 0.16 * tb.b[30 + (k % 18)]);
    const fade = z > 0.86 ? (1 - z) / 0.14 : 1;
    const al = (0.06 + 0.48 * z) * fade;
    if (al <= 0.01 || r <= 0.05) continue;
    const col = k % 4 === 0 ? kit.accent : k % 4 === 1 ? kit.energyGlow : k % 4 === 2 ? kit.flower : kit.boltGlow;
    ctx.strokeStyle = kit.a(col, al);
    ctx.lineWidth = Math.max(0.7, (0.7 + 3.2 * z) * Math.max(0.5, minDim / 620));
    if (k % 3 === 0) {
      /* Anillo cuadrado giratorio (sensación tech) */
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(z * 1.4 + k * 0.45 + t * 0.00012);
      ctx.strokeRect(-r * 0.74, -r * 0.74, r * 1.48, r * 1.48);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
    }
  }

  /* 30 estelas warp que salen disparadas del centro */
  ctx.lineCap = "round";
  for (let i = 0; i < 30; i++) {
    const ang = tb.a[i] * TAU + t * 0.00009 * (tb.c[i] > 0.5 ? 1 : -1);
    const z = wrap01(tb.b[i] + t * 0.00046 * (0.5 + tb.c[i]));
    const r0 = minDim * (0.05 + 0.78 * Math.pow(z, 2.1));
    const len = minDim * (0.012 + 0.1 * z * tb.d[i]);
    const cs = Math.cos(ang);
    const sn = Math.sin(ang) * 0.92;
    const al = 0.1 + 0.52 * z;
    const col = i % 3 === 0 ? kit.textMain : i % 3 === 1 ? kit.accent : kit.spark;
    line(ctx, cx + cs * r0, cy + sn * r0, cx + cs * (r0 + len), cy + sn * (r0 + len), kit.a(col, al), Math.max(0.7, (0.8 + 1.1 * z) * Math.max(0.5, minDim / 620)));
    dot(ctx, cx + cs * (r0 + len), cy + sn * (r0 + len), Math.max(0.7, 1 + z * 1.4 * Math.max(0.5, minDim / 620)), kit.a(kit.textMain, al));
  }
  ctx.restore();
};

/* ------------------------------------------------------------------ */
/* hex — panal hexagonal con ondas de pulso y nodos encendidos          */
/* ------------------------------------------------------------------ */
const HEX_X = [0.866, 0, -0.866, -0.866, 0, 0.866];
const HEX_Y = [0.5, 1, 0.5, -0.5, -1, -0.5];

export const drawHex: BackdropDraw = (ctx, w, h, t, seed, kit) => {
  const tb = tableOf("hex", seed, 24);
  const minDim = Math.min(w, h);
  const hs = Math.max(15, Math.min(64, minDim / 10));
  const dx = hs * 1.732;
  const dy = hs * 1.5;
  const cols = Math.ceil(w / dx) + 2;
  const rows = Math.ceil(h / dy) + 2;
  const c1x = w * (0.5 + 0.24 * Math.sin(t * 0.00016));
  const c1y = h * (0.5 + 0.22 * Math.cos(t * 0.00014));
  const c2x = w * (0.3 + 0.18 * Math.cos(t * 0.00019 + 1.2));
  const c2y = h * (0.42 + 0.18 * Math.sin(t * 0.00017 + 2.1));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Resplandor que sigue a los focos de pulso */
  halo(ctx, c1x, c1y, hs * 4.6, kit.a(kit.accent, 0.15), kit.a(kit.energyGlow, 0.05), TRANSPARENT);
  halo(ctx, c2x, c2y, hs * 3.6, kit.a(kit.energyGlow, 0.11), kit.a(kit.energyTail, 0.04), TRANSPARENT);

  const baseCols = [kit.accent, kit.energyGlow, kit.boltGlow, kit.flower];
  for (let r = -1; r < rows; r++) {
    const oy = r * dy;
    const ox = (r & 1) === 0 ? 0 : dx * 0.5;
    for (let c = -1; c < cols; c++) {
      const cx = c * dx + ox;
      const cy = oy;
      if (cx < -hs || cx > w + hs || cy < -hs || cy > h + hs) continue;
      const idx = Math.abs(((r + 2) * 13 + (c + 2) * 7) % 24);
      const d1 = Math.hypot(cx - c1x, cy - c1y);
      const d2 = Math.hypot(cx - c2x, cy - c2y);
      const w1 = 0.5 + 0.5 * Math.sin(d1 * 0.014 - t * 0.0021 + tb.a[idx] * 1.4);
      const w2 = 0.5 + 0.5 * Math.sin(d2 * 0.012 - t * 0.0016 + tb.b[idx] * 1.4 + 1.6);
      const wave = Math.max(w1, w2 * 0.86);
      const col = baseCols[(r + c + 8) % baseCols.length];
      /* Celda encendida (relleno tenue) cuando el pulso es alto */
      if (wave > 0.72) {
        ctx.fillStyle = col;
        ctx.globalAlpha = (wave - 0.72) * 0.5;
        ctx.beginPath();
        for (let v = 0; v < 6; v++) {
          const px = cx + HEX_X[v] * hs;
          const py = cy + HEX_Y[v] * hs;
          if (v === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
      /* Contorno con brillo según la onda */
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.045 + 0.24 * wave;
      ctx.lineWidth = 0.8 + 1.1 * wave;
      ctx.beginPath();
      for (let v = 0; v < 6; v++) {
        const px = cx + HEX_X[v] * hs;
        const py = cy + HEX_Y[v] * hs;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      /* Nodo brillante en el centro de celdas muy activas */
      if (wave > 0.9) {
        const a2 = smooth01((wave - 0.9) / 0.1);
        ctx.globalAlpha = a2 * 0.85;
        ctx.fillStyle = kit.textMain;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(0.8, hs * 0.07), 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
};

export const TECH_DRAWS = {
  grid: drawGrid,
  plasma: drawPlasma,
  tunnel: drawTunnel,
  hex: drawHex,
} as const;
