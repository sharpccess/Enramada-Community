/**
 * Efecto «Bloque» (`bloque`): muro de bloques voxel de pasto y tierra con
 * textura de píxeles procedural determinista, bisel y luz; tiembla anticipando
 * el estallido, se agrieta por etapas con luz saliendo por las grietas y
 * revienta en cubitos voxel (3 caras sombreadas, giro, gravedad y rebote) con
 * polvo de píxeles y una cola residual de motas. Funciones puras, sin estado de
 * módulo; el RNG solo se consume al construir las partículas.
 */
import {
  TAU,
  clamp01,
  easeOutExpo,
  easeOutQuad,
  makeParticles,
  particleAt,
  phase,
  pulseBell,
  lerp,
  type EffectParticle,
} from "../effectMotion";
import {
  drawSparkle,
  drawTailMotes,
  glow,
  mixHex,
  rr,
  type EffectDrawCtx,
  type EffectDrawFn,
} from "../effectKit";

const GRASS_DK = "#2c5f28";
const GRASS_MD = "#4c8f38";
const GRASS_HI = "#7fc04a";
const GRASS_TOP = "#b6e36c";
const DIRT_DK = "#3e2718";
const DIRT_MD = "#6a4326";
const DIRT_HI = "#8c5c35";
const STONE_MD = "#7b776d";
const STONE_HI = "#9c978a";
const PIXEL_LIGHT = "#ffe58a";
const PIXEL_WHITE = "#fffbe0";
const GROUT = "rgba(18,10,5,0.55)";
const EDGE_DARK = "rgba(18,10,5,0.62)";
const HI_SOFT = "rgba(255,255,255,0.2)";
const SH_SOFT = "rgba(0,0,0,0.26)";

const DIRT_TONES: readonly string[] = ["#5d3b22", "#684326", "#6f4829", "#57361f"];
const GRASS_TONES: readonly string[] = [GRASS_DK, GRASS_MD, GRASS_MD, GRASS_HI];

/** Hash entero determinista 0..1 (no consume rng). */
function h01(a: number, b = 0, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface BlockGeom {
  bs: number;
  cols: number;
  rows: number;
  sx: number;
  sy: number;
  cell: number;
  k: number;
}

function geomOf(d: EffectDrawCtx): BlockGeom {
  const k = Math.max(0.75, Math.min(1.55, Math.max(d.W / 242, d.H / 120)));
  const bs = Math.max(24, Math.min(52, Math.min(d.W, d.H) * 0.34));
  const cols = Math.max(2, Math.ceil(d.W / bs));
  const rows = Math.max(2, Math.ceil(d.H / bs));
  const remX = cols * bs - d.W;
  const remY = rows * bs - d.H;
  return { bs, cols, rows, sx: -d.W * 0.5 - remX * 0.5, sy: -d.H * 0.5 - remY * 0.5, cell: bs / 8, k };
}

interface CrackBranch {
  pts: Array<[number, number]>;
  start: number;
}

/** Red de grietas ramificadas en escalera (coordenadas locales del muro). */
function buildCracks(seed: number, W: number, H: number, cell: number): CrackBranch[] {
  const starts = [0.05, 0.075, 0.105, 0.135, 0.165, 0.195];
  const out: CrackBranch[] = [];
  const step = (x: number, y: number, ang: number, len: number): [number, number] => {
    const nx = Math.round((x + Math.cos(ang) * len) / cell) * cell;
    const ny = Math.round((y + Math.sin(ang) * len) / cell) * cell;
    if (nx === x && ny === y) return [x + Math.cos(ang) * cell, y + Math.sin(ang) * cell];
    return [nx, ny];
  };
  for (let i = 0; i < 6; i++) {
    const nearCenter = i < 2;
    const ox = nearCenter
      ? Math.round(((h01(seed, i, 50) - 0.5) * 0.24 * W) / cell) * cell
      : Math.round(((h01(seed, i, 50) * 2 - 1) * 0.34 * W) / cell) * cell;
    const oy = nearCenter
      ? Math.round(((h01(seed, i, 51) - 0.5) * 0.2 * H) / cell) * cell
      : Math.round(((h01(seed, i, 51) * 2 - 1) * 0.28 * H) / cell) * cell;
    let ang =
      ox === 0 && oy === 0
        ? (i / 6) * TAU + (h01(seed, i, 52) - 0.5) * 0.5
        : Math.atan2(oy / Math.max(1, H * 0.5), ox / Math.max(1, W * 0.5)) + (h01(seed, i, 52) - 0.5) * 0.85;
    const pts: Array<[number, number]> = [[ox, oy]];
    let cx = ox;
    let cy = oy;
    for (let s = 0; s < 6; s++) {
      ang += (h01(seed, i * 13 + s, 61) - 0.5) * 0.72;
      const len = cell * (1.4 + h01(seed, i * 17 + s, 62) * 1.4);
      const np = step(cx, cy, ang, len);
      cx = np[0];
      cy = np[1];
      pts.push(np);
    }
    out.push({ pts, start: starts[i] });
    if (i === 0 || i === 2) {
      const forkAt = i === 0 ? 3 : 2;
      const base = pts[forkAt];
      let fang = ang + (i === 0 ? 1 : -1) * 0.95;
      const fpts: Array<[number, number]> = [[base[0], base[1]]];
      let fx = base[0];
      let fy = base[1];
      for (let s = 0; s < 3; s++) {
        fang += (h01(seed, 300 + i * 11 + s, 63) - 0.5) * 0.6;
        const np = step(fx, fy, fang, cell * (1.2 + h01(seed, 320 + i * 13 + s, 64) * 0.9));
        fx = np[0];
        fy = np[1];
        fpts.push(np);
      }
      out.push({ pts: fpts, start: starts[i] + 0.04 });
    }
  }
  return out;
}

/** Trazo de una grieta escalonada: halo cálido, surco oscuro y núcleo de luz. */
function strokeCrack(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>,
  nVis: number,
  leak: number,
  cell: number,
): void {
  if (nVis < 2 || !(leak >= 0)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < nVis; k++) ctx.lineTo(pts[k][0], pts[k][1]);
  ctx.lineJoin = "miter";
  ctx.lineCap = "square";
  if (leak > 0.01) {
    ctx.strokeStyle = `rgba(255,224,120,${(0.28 * leak).toFixed(3)})`;
    ctx.lineWidth = Math.max(3, cell * 1.6 * (0.7 + 0.6 * leak));
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(16,9,4,0.9)";
  ctx.lineWidth = Math.max(1.6, cell * 0.85);
  ctx.stroke();
  if (leak > 0.01) {
    ctx.strokeStyle = mixHex(PIXEL_LIGHT, "#ffffff", 0.35 + 0.35 * leak);
    ctx.lineWidth = Math.max(1, cell * 0.4 * (0.7 + 0.5 * leak));
    ctx.stroke();
    const tip = pts[nVis - 1];
    glow(ctx, tip[0], tip[1], cell * (2.2 + 2.2 * leak), PIXEL_LIGHT, 0.32 * leak);
  }
}

/**
 * Muro de bloques voxel: mosaico de pasto/tierra con píxeles procedurales,
 * bisel por bloque, luz superior izquierda, sombra inferior derecha y grietas
 * con luz cuando `crackU > 0`. Cubre exactamente x±W/2, y±H/2 (con `bulge ≥ 1`
 * sigue cubriendo la caja durante la vibración).
 */
function drawWall(d: EffectDrawCtx, alpha: number, bulge: number, shx: number, shy: number, crackU: number): void {
  const { ctx, x, y, W, H, seed } = d;
  const a = clamp01(alpha);
  if (!(a > 0.004)) return;
  const g = geomOf(d);
  const rad = Math.max(5, Math.min(14, Math.min(W, H) * 0.12));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(x + shx, y + shy);
  if (bulge !== 1) ctx.scale(bulge, bulge);

  // Base opaca (mortero/tierra) que garantiza cobertura total de la caja.
  rr(ctx, -W * 0.5, -H * 0.5, W, H, rad);
  const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
  bg.addColorStop(0, "#35461f");
  bg.addColorStop(0.32, "#2a2315");
  bg.addColorStop(1, "#19110a");
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.save();
  rr(ctx, -W * 0.5, -H * 0.5, W, H, rad);
  ctx.clip();

  // Mosaico de bloques.
  const { bs, cols, rows, sx, sy } = g;
  const px8 = bs / 8;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const bx = sx + col * bs;
      const by = sy + row * bs;
      const bid = col * 97 + row * 131 + 11;
      const hv = h01(seed, bid, 1);
      const tj = h01(seed, bid, 2);
      const isStone = row > 0 && hv > 0.9;
      const isGrass = !isStone && (row === 0 || (row === 1 && hv > 0.42));

      ctx.fillStyle = isStone
        ? STONE_MD
        : DIRT_TONES[Math.min(DIRT_TONES.length - 1, Math.floor(tj * DIRT_TONES.length))];
      ctx.fillRect(bx, by, bs, bs);

      if (isGrass) {
        for (let c8 = 0; c8 < 8; c8++) {
          const hc = h01(seed, bid, 20 + c8);
          const depth = 1.6 + hc * 2.2;
          const tone = Math.min(GRASS_TONES.length - 1, Math.floor(h01(seed, bid, 40 + c8) * GRASS_TONES.length));
          ctx.fillStyle = GRASS_TONES[tone];
          ctx.fillRect(bx + c8 * px8, by, px8 + 0.6, depth * px8);
        }
        ctx.fillStyle = "rgba(214,246,156,0.5)";
        ctx.fillRect(bx + px8 * 0.4, by + 0.5, bs - px8 * 0.8, Math.max(1, px8 * 0.4));
        ctx.fillStyle = "rgba(24,48,18,0.35)";
        for (let c8 = 0; c8 < 8; c8++) {
          if (h01(seed, bid, 60 + c8) < 0.45) continue;
          const depth = 2.4 + h01(seed, bid, 70 + c8) * 1.2;
          ctx.fillRect(bx + c8 * px8, by + depth * px8, px8 * 0.8, Math.max(1, px8 * 0.5));
        }
      }

      // Píxeles de textura (solo ~30% de la rejilla 8×8 para mantener riqueza sin ruido).
      for (let pyi = 0; pyi < 8; pyi++) {
        if (isGrass && pyi < 3) continue;
        for (let pxi = 0; pxi < 8; pxi++) {
          const hp = h01(seed, bid, 100 + pxi + pyi * 8);
          if (hp > 0.3) continue;
          let pc: string;
          if (isStone) pc = hp < 0.1 ? STONE_HI : "#565248";
          else if (isGrass && pyi === 3) pc = hp < 0.12 ? GRASS_HI : DIRT_DK;
          else pc = hp < 0.09 ? DIRT_DK : hp < 0.18 ? DIRT_HI : "#4d311d";
          ctx.fillStyle = pc;
          ctx.fillRect(bx + pxi * px8, by + pyi * px8, px8 + 0.5, px8 + 0.5);
        }
      }

      // Bisel y luz por bloque.
      ctx.fillStyle = HI_SOFT;
      ctx.fillRect(bx, by, bs, Math.max(1, px8 * 0.5));
      ctx.fillRect(bx, by, Math.max(1, px8 * 0.5), bs);
      ctx.fillStyle = SH_SOFT;
      ctx.fillRect(bx, by + bs - Math.max(1, px8 * 0.6), bs, Math.max(1, px8 * 0.6));
      ctx.fillRect(bx + bs - Math.max(1, px8 * 0.6), by, Math.max(1, px8 * 0.6), bs);
      ctx.strokeStyle = GROUT;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, bs, bs);
    }
  }

  // Luz cenital + sombra inferior derecha + resplandor cálido de las grietas.
  const shade = ctx.createLinearGradient(-W * 0.5, -H * 0.5, W * 0.5, H * 0.5);
  shade.addColorStop(0, "rgba(255,255,255,0.16)");
  shade.addColorStop(0.42, "rgba(255,255,255,0)");
  shade.addColorStop(0.58, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.3)");
  ctx.fillStyle = shade;
  ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
  if (crackU > 0.01) {
    const heat = phase(crackU, 0.04, 0.27);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(W, H) * 0.66);
    cg.addColorStop(0, `rgba(255,235,150,${(0.36 * heat).toFixed(3)})`);
    cg.addColorStop(0.55, `rgba(255,220,110,${(0.15 * heat).toFixed(3)})`);
    cg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cg;
    ctx.fillRect(-W * 0.5, -H * 0.5, W, H);
  }

  // Grietas ramificadas por etapas.
  if (crackU > 0.03) {
    const cracks = buildCracks(seed, W, H, g.cell);
    for (let i = 0; i < cracks.length; i++) {
      const br = cracks[i];
      const grow = phase(crackU, br.start, br.start + 0.075);
      if (grow <= 0) continue;
      const nVis = Math.max(2, Math.min(br.pts.length, 1 + Math.ceil(grow * (br.pts.length - 1))));
      const leak = phase(crackU, br.start + 0.03, br.start + 0.15);
      strokeCrack(ctx, br.pts, nVis, leak, g.cell);
    }
  }
  ctx.restore(); // fin del clip

  // Marco biselado con luz de pasto arriba y tierra oscura abajo.
  rr(ctx, -W * 0.5, -H * 0.5, W, H, rad);
  const bd = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
  bd.addColorStop(0, mixHex(GRASS_HI, "#ffffff", 0.28));
  bd.addColorStop(0.45, DIRT_HI);
  bd.addColorStop(1, "#1b110a");
  ctx.strokeStyle = bd;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  rr(ctx, -W * 0.5 + 2.4, -H * 0.5 + 2.4, W - 4.8, H - 4.8, Math.max(2, rad - 2));
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/* ── Cubitos voxel ───────────────────────────────────────────────────── */

interface CubeSpec {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  size: number;
  rot0: number;
  spin: number;
  kind: number;
  shade: number;
  delay: number;
}

function buildCubes(d: EffectDrawCtx, g: BlockGeom): CubeSpec[] {
  const out: CubeSpec[] = [];
  const count = 20;
  for (let i = 0; i < count; i++) {
    const col = Math.floor(h01(d.seed, i, 201) * g.cols);
    const row = Math.floor(h01(d.seed, i, 202) * g.rows);
    const ox = g.sx + (col + 0.18 + 0.64 * h01(d.seed, i, 203)) * g.bs;
    const oy = g.sy + (row + 0.18 + 0.64 * h01(d.seed, i, 204)) * g.bs;
    const ang = Math.atan2((oy + d.H * 0.04) / d.H, ox / d.W) + (h01(d.seed, i, 205) - 0.5) * 0.9;
    const spd = (140 + 160 * h01(d.seed, i, 206)) * g.k;
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd - (110 + 100 * h01(d.seed, i, 207)) * g.k;
    const hv = h01(d.seed, col * 53 + row * 71 + i, 208);
    const kind = row === 0 || (row === 1 && hv > 0.42) ? 0 : hv > 0.88 ? 2 : 1;
    out.push({
      ox,
      oy,
      vx,
      vy,
      size: Math.max(7, Math.min(26, g.bs * (0.34 + 0.16 * h01(d.seed, i, 209)))),
      rot0: h01(d.seed, i, 210) * TAU,
      spin: (h01(d.seed, i, 211) * 2 - 1) * (3.2 + 4.6 * h01(d.seed, i, 212)),
      kind,
      shade: h01(d.seed, i, 213),
      delay: h01(d.seed, i, 214) * 0.05,
    });
  }
  return out;
}

/** Posición con rozamiento horizontal, gravedad y hasta 2 rebotes en el suelo. */
function cubePos(c: CubeSpec, t: number, floorY: number, gravity: number): [number, number] {
  if (!(t > 0)) return [c.ox, c.oy];
  const drag = 1.9;
  const px = c.ox + (c.vx * (1 - Math.exp(-drag * t))) / drag;
  const g = Math.max(1, gravity);
  const a = 0.5 * g;
  let py = c.oy + c.vy * t + a * t * t;
  if (py <= floorY) return [px, py];
  // Primer impacto contra el suelo.
  const cc = c.oy - floorY;
  const disc = c.vy * c.vy - 4 * a * cc;
  if (!(disc > 0)) return [px, Math.min(py, floorY)];
  const tHit = (-c.vy + Math.sqrt(disc)) / (2 * a);
  if (!(tHit > 0) || tHit >= t) return [px, Math.min(py, floorY)];
  let rem = t - tHit;
  let vImpact = c.vy + g * tHit;
  for (let b = 0; b < 2 && rem > 0; b++) {
    const up = vImpact * 0.44;
    if (!(up > 0.5)) break;
    const flight = (2 * up) / g;
    if (rem <= flight) {
      py = floorY - up * rem + a * rem * rem;
      return [px, Math.min(py, floorY)];
    }
    rem -= flight;
    vImpact = up;
  }
  return [px, floorY];
}

function quad(
  ctx: CanvasRenderingContext2D,
  p1: readonly [number, number],
  p2: readonly [number, number],
  p3: readonly [number, number],
  p4: readonly [number, number],
  color: string,
): void {
  ctx.beginPath();
  ctx.moveTo(p1[0], p1[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.lineTo(p3[0], p3[1]);
  ctx.lineTo(p4[0], p4[1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** Cubito voxel: 3 caras sombreadas con franja de pasto, píxeles y bisel. */
function drawCube(ctx: CanvasRenderingContext2D, px: number, py: number, s: number, rot: number, kind: number, shade: number, alpha: number): void {
  if (!(alpha > 0.004) || !(s > 0.8)) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(px, py);
  ctx.rotate(rot);
  const T: [number, number] = [0, -s * 0.62];
  const TL: [number, number] = [-s * 0.62, -s * 0.3];
  const TR: [number, number] = [s * 0.62, -s * 0.3];
  const I: [number, number] = [0, s * 0.04];
  const BL: [number, number] = [-s * 0.62, s * 0.38];
  const BR: [number, number] = [s * 0.62, s * 0.38];
  const B: [number, number] = [0, s * 0.72];

  let cTop: string;
  let cL: string;
  let cR: string;
  if (kind === 0) {
    cTop = mixHex(GRASS_HI, GRASS_TOP, 0.25 + 0.5 * shade);
    cL = mixHex(DIRT_HI, DIRT_MD, 0.25 + 0.3 * shade);
    cR = mixHex(DIRT_MD, DIRT_DK, 0.2 + 0.35 * shade);
  } else if (kind === 2) {
    cTop = mixHex(STONE_HI, "#ffffff", 0.08 + 0.1 * shade);
    cL = mixHex(STONE_MD, STONE_HI, 0.2);
    cR = mixHex(STONE_MD, "#2e2c27", 0.35 + 0.25 * shade);
  } else {
    cTop = mixHex(DIRT_HI, "#c98d55", 0.15 + 0.3 * shade);
    cL = mixHex(DIRT_MD, DIRT_HI, 0.2 + 0.25 * shade);
    cR = mixHex(DIRT_DK, "#1a100a", 0.15 + 0.35 * shade);
  }

  // Caras: izquierda, derecha y tapa.
  quad(ctx, TL, I, B, BL, cL);
  quad(ctx, I, TR, BR, B, cR);
  quad(ctx, TL, T, TR, I, cTop);

  // Franja de pasto en los cantos (bloques de pasto).
  if (kind === 0) {
    const gy = s * 0.14;
    quad(ctx, TL, I, [I[0], I[1] + gy], [TL[0], TL[1] + gy], mixHex(GRASS_MD, GRASS_HI, 0.25 + 0.4 * shade));
    quad(ctx, I, TR, [TR[0], TR[1] + gy], [I[0], I[1] + gy], mixHex(GRASS_DK, GRASS_MD, 0.25 + 0.4 * shade));
  }

  // Píxeles de textura en las caras laterales y la tapa.
  const pk = s * 0.16;
  const facePt = (
    o: readonly [number, number],
    ax: readonly [number, number],
    ay: readonly [number, number],
    u: number,
    v: number,
  ): [number, number] => [o[0] + ax[0] * u + ay[0] * v, o[1] + ax[1] * u + ay[1] * v];
  const axL: [number, number] = [I[0] - TL[0], I[1] - TL[1]];
  const ayL: [number, number] = [BL[0] - TL[0], BL[1] - TL[1]];
  const axR: [number, number] = [TR[0] - I[0], TR[1] - I[1]];
  const ayR: [number, number] = [B[0] - I[0], B[1] - I[1]];
  if (shade < 0.62) {
    const p = facePt(TL, axL, ayL, 0.58, 0.66);
    quad(ctx, p, [p[0] + pk, p[1] - pk * 0.3], [p[0] + pk, p[1] + pk * 0.6], [p[0] - pk * 0.2, p[1] + pk * 0.8], "rgba(255,255,255,0.16)");
  }
  if (shade > 0.32) {
    const p = facePt(I, axR, ayR, 0.28, 0.6);
    quad(ctx, p, [p[0] + pk, p[1] - pk * 0.2], [p[0] + pk, p[1] + pk * 0.7], [p[0] - pk * 0.2, p[1] + pk * 0.8], "rgba(0,0,0,0.2)");
  }
  const topC: [number, number] = [(TL[0] + T[0] + TR[0] + I[0]) / 4, (TL[1] + T[1] + TR[1] + I[1]) / 4];
  const hs = s * (0.12 + 0.06 * shade);
  quad(ctx, [topC[0], topC[1] - hs], [topC[0] + hs, topC[1]], [topC[0], topC[1] + hs * 0.6], [topC[0] - hs, topC[1]], "rgba(255,255,255,0.22)");

  // Contorno de caras y aristas de luz.
  ctx.strokeStyle = EDGE_DARK;
  ctx.lineWidth = Math.max(0.7, s * 0.055);
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(TL[0], TL[1]);
  ctx.lineTo(I[0], I[1]);
  ctx.lineTo(TR[0], TR[1]);
  ctx.moveTo(TL[0], TL[1]);
  ctx.lineTo(T[0], T[1]);
  ctx.lineTo(TR[0], TR[1]);
  ctx.moveTo(TL[0], TL[1]);
  ctx.lineTo(BL[0], BL[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.lineTo(BR[0], BR[1]);
  ctx.lineTo(TR[0], TR[1]);
  ctx.moveTo(I[0], I[1]);
  ctx.lineTo(B[0], B[1]);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.32)";
  ctx.lineWidth = Math.max(0.6, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(TL[0] * 0.86, TL[1] * 0.86);
  ctx.lineTo(T[0] * 0.86, T[1] * 0.86);
  ctx.lineTo(TR[0] * 0.86, TR[1] * 0.86);
  ctx.stroke();
  ctx.restore();
}

/* ── Ramas del efecto ─────────────────────────────────────────────────── */

const DUST_COLS: readonly string[] = [GRASS_TOP, GRASS_HI, DIRT_HI, "#c99562", PIXEL_LIGHT];
const SPARK_COLS: readonly string[] = [PIXEL_WHITE, PIXEL_LIGHT, GRASS_TOP, "#ffffff"];
const U_BURST = 0.275;

function bloqueClosed(d: EffectDrawCtx): void {
  const sh = 0.5 + 0.5 * Math.sin(d.t * 0.002);
  glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.72, GRASS_HI, 0.18 + 0.06 * sh);
  drawWall(d, 1, 1, 0, 0, 0);
}

function bloqueSettle(d: EffectDrawCtx): void {
  const { ctx, x, y, W, H, t, seed, w, h } = d;
  const sh = 0.5 + 0.5 * Math.sin(t * 0.004 + (seed % 7));
  glow(ctx, x, y, Math.max(W, H) * 0.62, GRASS_HI, 0.045 + 0.02 * sh);
  for (let i = 0; i < 4; i++) {
    const sx = i % 2 === 0 ? -1 : 1;
    const sy = i < 2 ? -1 : 1;
    const px = x + sx * (w * 0.5 + 13 + 6 * h01(seed, i, 301));
    const py = y + sy * (h * 0.5 + 11 + 6 * h01(seed, i, 302));
    const tw = 0.5 + 0.5 * Math.sin(t * 0.0035 + i * 1.7 + sh * 2);
    const col = i % 2 === 0 ? GRASS_TOP : PIXEL_LIGHT;
    const sz = 2.4 + 1.4 * h01(seed, i, 303);
    ctx.save();
    ctx.globalAlpha = clamp01(0.18 + 0.26 * tw);
    ctx.fillStyle = col;
    ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
    ctx.restore();
    if (i === 0 || i === 3) {
      drawSparkle(ctx, px, py, 3.6 + 2.2 * tw, 0.3 + i * 0.6, col, 0.22 + 0.22 * tw);
    }
  }
}

function bloqueTail(d: EffectDrawCtx, dust: readonly EffectParticle[], sparks: readonly EffectParticle[]): void {
  const accentCol = mixHex(GRASS_HI, d.accent, 0.22);
  const cols = [GRASS_TOP, GRASS_HI, DIRT_HI, PIXEL_LIGHT, accentCol];
  drawTailMotes(d, dust, cols, 1.06);
  drawTailMotes(d, sparks, cols, 1.22);
  const fade = (1 - clamp01(d.tail01)) ** 2;
  const { ctx, x, y, w, h, t, tailAge, tail01 } = d;
  if (ctx && tail01 < 1) {
    const age = Math.max(0, d.durationMs) * 0.72 + Math.max(0, tailAge);
    const dist = Math.max(d.W, d.H) * 0.7;
    ctx.save();
    for (let i = 0; i < dust.length + sparks.length; i++) {
      const p = i < dust.length ? dust[i] : sparks[i - dust.length];
      const s = particleAt(p, age, dist);
      if (!s || s.alpha <= 0.01) continue;
      const px = x + s.x;
      const py = y + s.y;
      if (Math.abs(px - x) < w * 0.5 + 6 && Math.abs(py - y) < h * 0.5 + 6) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * 0.006 + i * 1.9);
      const al = clamp01(s.alpha * fade * tw);
      const col = cols[i % cols.length] || GRASS_HI;
      const sz = Math.max(1.8, s.scale * 1.25);
      ctx.globalAlpha = al;
      ctx.fillStyle = col;
      ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
    }
    ctx.restore();
  }
  glow(d.ctx, d.x, d.y, Math.max(d.W, d.H) * 0.56, accentCol, 0.09 * fade);
}

function bloqueSparks(d: EffectDrawCtx, sparks: readonly EffectParticle[], u: number): void {
  const { ctx, x, y, W, H, durationMs } = d;
  const age = phase(u, 0.285, 1) * durationMs;
  if (!(age > 0)) return;
  const dist = Math.max(W, H) * 0.78;
  const fade = 1 - phase(u, 0.86, 1);
  if (!(fade > 0.01)) return;
  ctx.save();
  for (let i = 0; i < sparks.length; i++) {
    const s = particleAt(sparks[i], age, dist);
    if (!s || s.alpha <= 0.01) continue;
    const px = x + s.x;
    const py = y + s.y;
    const al = clamp01(s.alpha * fade);
    const col = SPARK_COLS[i % SPARK_COLS.length] || PIXEL_WHITE;
    if (i % 3 === 0) {
      drawSparkle(ctx, px, py, Math.max(2.4, s.scale * 1.7), s.rot, col, al * 0.9);
    } else {
      const sz = Math.max(1.6, s.scale * 1.1);
      ctx.globalAlpha = al;
      ctx.fillStyle = col;
      ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
    }
  }
  ctx.restore();
}

/* ── Dibujante ───────────────────────────────────────────────────────── */

export const drawBloque: EffectDrawFn = (d) => {
  const dust = makeParticles(d.rng, 28, {
    speedMin: 0.32,
    speedMax: 1.05,
    sizeMin: 2.2,
    sizeMax: 5.2,
    delayMax: 150,
    drag: 2.1,
    gravity: 0.62,
    lifeMin: 0.65,
    lifeMax: 1.35,
    spinMax: 6,
  });
  const sparks = makeParticles(d.rng, 16, {
    speedMin: 0.42,
    speedMax: 1.2,
    sizeMin: 1.8,
    sizeMax: 4.2,
    delayMax: 190,
    drag: 1.8,
    gravity: 0.22,
    lifeMin: 0.6,
    lifeMax: 1.35,
    spinMax: 7,
  });

  if (d.closed) {
    bloqueClosed(d);
    return;
  }
  if (d.inTail) {
    bloqueTail(d, dust, sparks);
    return;
  }
  if (d.final) {
    bloqueSettle(d);
    return;
  }

  const { ctx, x, y, W, H, u, accent } = d;
  const g = geomOf(d);
  const kIn = easeOutQuad(phase(u, 0, U_BURST));
  const openA = 1 - phase(u, 0.27, 0.31);
  const heat = phase(u, 0.06, 0.27);

  // 1) Resplandor ambiental que carga durante la anticipación.
  glow(
    ctx,
    x,
    y,
    Math.max(W, H) * (0.52 + 0.14 * heat),
    mixHex(PIXEL_LIGHT, accent, 0.16),
    0.08 + 0.26 * heat + 0.18 * pulseBell(u, 0.265, 0.03),
  );

  // 2) Muro voxel: tiembla y abomba; se agrieta en etapas y se apaga al estallar.
  if (openA > 0.004) {
    const trem = (0.55 + 1.75 * kIn) * (1 - phase(u, 0.25, 0.3));
    const amp = Math.min(3.2, Math.max(W, H) * 0.012) * trem;
    const shx = Math.sin(u * 380 + 0.7) * amp;
    const shy = Math.cos(u * 460 + 1.3) * amp * 0.8;
    const bulge = 1.02 + 0.032 * kIn + 0.022 * pulseBell(u, 0.255, 0.03);
    drawWall(d, openA, bulge, shx, shy, u);
    // Luz que se escapa por el perímetro del muro.
    if (heat > 0.02) {
      glow(ctx, x, y, Math.max(W, H) * (0.34 + 0.3 * heat), PIXEL_LIGHT, 0.24 * heat * openA);
      glow(ctx, x, y, Math.max(W, H) * (0.18 + 0.16 * heat), PIXEL_WHITE, 0.2 * heat * openA);
    }
  }

  // 3) Onda de choque del estallido.
  const burstK = phase(u, U_BURST, 0.56);
  if (burstK > 0 && burstK < 1) {
    const e = easeOutExpo(burstK);
    ctx.save();
    ctx.globalAlpha = clamp01((1 - burstK) * 0.85);
    ctx.strokeStyle = PIXEL_WHITE;
    ctx.lineWidth = Math.max(0.6, 3.2 * (1 - burstK));
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, W * (0.16 + 0.62 * e)), Math.max(0.5, H * (0.16 + 0.62 * e)), 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = clamp01((1 - burstK) * 0.55);
    ctx.strokeStyle = GRASS_TOP;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, W * (0.1 + 0.42 * e)), Math.max(0.5, H * (0.1 + 0.42 * e)), 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = clamp01((1 - burstK) * 0.4);
    ctx.strokeStyle = "#c99562";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, W * (0.06 + 0.26 * e)), Math.max(0.5, H * (0.06 + 0.26 * e)), 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 4) Fogonazo del estallido.
  const flash = pulseBell(u, 0.285, 0.032);
  if (flash > 0.01) {
    glow(ctx, x, y, Math.max(W, H) * 0.88, PIXEL_WHITE, 0.82 * flash);
    glow(ctx, x, y, Math.max(W, H) * 0.56, PIXEL_LIGHT, 0.7 * flash);
    drawSparkle(ctx, x, y, Math.min(W, H) * 0.42 * flash, 0.25, PIXEL_WHITE, 0.9 * flash);
  }

  // 5) Polvo de píxeles.
  const dustAge = phase(u, 0.27, 1) * d.durationMs;
  const dustFade = phase(u, 0.27, 0.31) * (1 - phase(u, 0.86, 1));
  if (dustFade > 0.01) {
    const dist = Math.max(W, H) * 0.72;
    for (let i = 0; i < dust.length; i++) {
      const s = particleAt(dust[i], dustAge, dist);
      if (!s || s.alpha <= 0.01) continue;
      const al = clamp01(s.alpha * dustFade);
      const px = x + s.x;
      const py = y + s.y;
      const sz = Math.max(1.6, s.scale);
      ctx.save();
      ctx.globalAlpha = al;
      ctx.translate(px, py);
      ctx.rotate(s.rot * 0.35);
      ctx.fillStyle = DUST_COLS[i % DUST_COLS.length] || DIRT_HI;
      ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
      if (i % 5 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.fillRect(-sz * 0.5, -sz * 0.5, Math.max(1, sz * 0.4), Math.max(1, sz * 0.4));
      }
      ctx.restore();
      if (i % 6 === 0) glow(ctx, px, py, sz * 2.2, PIXEL_LIGHT, al * 0.42);
    }
  }

  // 6) Cubitos voxel: salen disparados del muro, giran, caen y rebotan.
  const cubeFade = phase(u, U_BURST - 0.004, U_BURST + 0.025) * (1 - phase(u, 0.77, 0.975));
  if (cubeFade > 0.01) {
    const cubes = buildCubes(d, g);
    const tSec = phase(u, U_BURST, 0.98) * 1.18;
    const gravity = 560 * g.k;
    const floorY = H * 0.56;
    const shrink = 1 - 0.42 * phase(u, 0.8, 1);
    for (let i = 0; i < cubes.length; i++) {
      const c = cubes[i];
      const t = Math.max(0, tSec - c.delay);
      const pos = cubePos(c, t, floorY, gravity);
      const px = x + pos[0];
      const py = y + pos[1];
      const rot = c.rot0 + c.spin * t;
      const s = c.size * shrink * (0.86 + 0.14 * Math.cos(c.spin * t * 0.6));
      if (i % 5 === 0) glow(ctx, px, py - s * 0.2, s * 1.8, i % 10 === 0 ? PIXEL_LIGHT : GRASS_HI, 0.18 * cubeFade);
      drawCube(ctx, px, py, s, rot, c.kind, c.shade, cubeFade * (0.86 + 0.14 * c.shade));
      if (i % 4 === 0 && t < 0.5) {
        const px0 = lerp(x + c.ox, px, 0.62);
        const py0 = lerp(y + c.oy, py, 0.62);
        ctx.save();
        ctx.globalAlpha = clamp01(0.2 * cubeFade * (1 - t * 2));
        ctx.fillStyle = PIXEL_WHITE;
        const ts = Math.max(1.5, s * 0.22);
        ctx.fillRect(px0 - ts * 0.5, py0 - ts * 0.5, ts, ts);
        ctx.restore();
      }
    }
  }

  // 7) Chispas y motas de luz.
  bloqueSparks(d, sparks, u);

  // 8) Asentamiento: resplandor y destellos de píxeles que se apagan.
  const setA = phase(u, 0.7, 0.88) * (1 - phase(u, 0.94, 1));
  if (setA > 0.01) {
    glow(ctx, x, y, Math.max(W, H) * 0.56, mixHex(GRASS_HI, accent, 0.2), 0.1 * setA);
    for (let i = 0; i < 5; i++) {
      const ang = 0.4 + i * 1.26 + (d.seed % 5) * 0.2;
      const radX = d.w * (0.44 + 0.1 * h01(d.seed, i, 401));
      const radY = d.h * (0.42 + 0.12 * h01(d.seed, i, 402));
      const gx = x + Math.cos(ang) * radX;
      const gy = y + Math.sin(ang) * radY;
      const tw = 0.55 + 0.45 * Math.sin(u * 46 + i * 1.9);
      const col = i % 2 === 0 ? GRASS_TOP : PIXEL_LIGHT;
      drawSparkle(ctx, gx, gy, (3.2 + 2.4 * tw) * setA, ang * 2, col, 0.55 * setA);
      ctx.save();
      ctx.globalAlpha = clamp01(0.4 * setA);
      ctx.fillStyle = col;
      const ps = 2 + (i % 3);
      ctx.fillRect(gx - ps * 0.5, gy - ps * 0.5, ps, ps);
      ctx.restore();
    }
  }
};
