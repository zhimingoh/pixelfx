import {
  PAL, fit, cycle, rng, clamp, smooth, loopNoise, tileNoise, sparkle, mix, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Nature Wrath Stormcloud Zone",
  desc: "Brooding top-down tempest cloud canopy flickering with internal cyan lightning discharges and slanted electric rain curtains.",
  tags: ["mo2", "lightning", "weather", "storm", "loop"],
  size: [256, 176],
  origin: [128, 64],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.electric,
    cloud: ["#070914", "#0e1328", "#172042", "#223160", "#324982", "#4d6ea8", "#789ed4"],
    seed: 205,
  },
};

const D = 2.4;
const SY = 0.65;

// Cloud canopy billows centered around y = -24..+6 (fits cleanly inside y = -64..+111)
// [x, y, radius, squash]
const BILLOWS = [
  [-62, -16, 22, 0.72], [-34, -28, 28, 0.76], [0, -34, 32, 0.78],
  [36, -27, 27, 0.75], [66, -15, 22, 0.72], [-84, -6, 18, 0.68],
  [86, -5, 18, 0.68], [-46, -4, 24, 0.64], [-10, -8, 28, 0.65],
  [26, -6, 26, 0.64], [58, -3, 21, 0.62], [0, -18, 30, 0.72],
];

// Internal discharge schedule: [startPhase, durationPhase, billowIdx, strength]
const FLASHES = [
  [0.08, 0.09, 2, 1.0],
  [0.14, 0.07, 1, 0.75],
  [0.38, 0.09, 3, 0.95],
  [0.44, 0.06, 9, 0.7],
  [0.68, 0.11, 8, 1.0],
  [0.74, 0.08, 0, 0.8],
  [0.90, 0.07, 4, 0.75],
];

const GW = 224, GH = 80, W0 = -112, H0 = -60;
const FIELD = new Float32Array(GW * GH);
const GX = new Float32Array(GW * GH);
const GY = new Float32Array(GW * GH);
const LIT = new Float32Array(GW * GH);

function getFlashes(ph) {
  const map = new Map();
  for (const [p0, dur, idx, str] of FLASHES) {
    let dt = (ph - p0 + 1) % 1;
    if (dt < dur) {
      const u = dt / dur;
      const flick = u < 0.25 ? 1 : u < 0.5 ? 0.45 : u < 0.75 ? 0.9 : 0.35;
      map.set(idx, Math.max(map.get(idx) ?? 0, str * flick));
    }
  }
  return map;
}

function activeBillows(seed, ph) {
  return BILLOWS.map(([x, y, r, sq], i) => {
    const boil = 1 + 0.07 * Math.sin((ph + i * 0.23) * TAU);
    return {
      x: x + 3.2 * loopNoise(ph, 0.6, seed + i * 3),
      y: y + 1.8 * loopNoise(ph, 0.6, seed + i * 3 + 17),
      r: r * boil * 1.45,
      sq,
    };
  });
}

// Draw a forked crackling cyan lightning arc across the cloud belly
function drawBolt(p, x0, y0, x1, y1, r, C, k) {
  const segs = 7;
  let px = x0, py = y0;
  for (let i = 1; i <= segs; i++) {
    const u = i / segs;
    const nx = x0 + (x1 - x0) * u + (i < segs ? r.range(-5, 5) : 0);
    const ny = y0 + (y1 - y0) * u + (i < segs ? r.range(-4, 4) : 0);
    p.line(px, py, nx, ny, k > 0.65 ? WHITE : C[5], Math.min(1, k * 1.2));
    p.glowLine(px, py, nx, ny, 7, C[4], 0.42 * k);
    if (i === 3 || i === 5) {
      const bx = nx + r.range(-12, 12), by = ny + r.range(6, 14);
      p.line(nx, ny, bx, by, C[5], k * 0.85);
    }
    px = nx;
    py = ny;
  }
}

// Slanted -74 deg electric rain curtains (vx / vy ≈ -0.287)
function drawRain(p, C, t, seed, flash, backLayer) {
  const count = backLayer ? 105 : 54;
  const seedOff = backLayer ? 37 : 89;
  cycle(t, D, count, seed + seedOff, (g) => g.range(0.36, 0.56), (age, life, r) => {
    const x0 = r.range(-84, 96);
    const yStart = r.range(-2, 10);
    const yLand = r.range(72, 102);
    const vy = (yLand - yStart) / (life * 0.8);
    const vx = -vy * 0.287; // -74 degrees slant
    const tf = (yLand - yStart) / vy;

    if (age < tf) {
      const x = x0 + vx * age;
      const y = yStart + vy * age;
      if (x < -120 || x > 120 || y > 106) return;
      const len = backLayer ? r.range(6, 11) : r.range(9, 15);
      const dx = -0.287 * len;
      const headCol = flash > 0.5 ? WHITE : backLayer ? C[4] : C[5];
      const tailCol = backLayer ? C[2] : C[3];
      const alpha = (backLayer ? 0.55 : 0.85) * smooth(0, 0.06, age);
      p.line(x - dx, y - len, x, y, (u) => (u > 0.72 ? headCol : tailCol), alpha);
      if (!backLayer && r.chance(0.25)) p.glow(x, y, 4, C[4], 0.25);
    } else {
      const sx = x0 + vx * tf;
      if (sx < -118 || sx > 118) return;
      const u = clamp((age - tf) / (life * 0.2));
      const rx = 2 + u * 6;
      const ry = rx * SY * 0.7;
      const a = (1 - u) * (backLayer ? 0.5 : 0.8);
      p.ellipse(sx, yLand, rx, ry, (d) => (d > 0.72 ? (flash > 0.4 ? WHITE : C[5]) : 0), a);
      if (!backLayer && u < 0.4) p.dot(sx, yLand - 2, WHITE, 1 - u * 2);
    }
  });
}

function drawCloudMass(p, B, ph, seed, K, C, flashes) {
  FIELD.fill(0);
  GX.fill(0);
  GY.fill(0);
  LIT.fill(0);
  const TH = 0.38;

  for (let bi = 0; bi < B.length; bi++) {
    const b = B[bi];
    const fk = flashes.get(bi) ?? 0;
    const r2 = b.r * b.r, ry = b.r * b.sq;
    const yMin = Math.max(0, Math.floor(b.y - ry - H0));
    const yMax = Math.min(GH, Math.ceil(b.y + ry - H0));
    const xMin = Math.max(0, Math.floor(b.x - b.r - W0));
    const xMax = Math.min(GW, Math.ceil(b.x + b.r - W0));
    for (let y = yMin; y < yMax; y++) {
      const cy = y + H0 + 0.5;
      const dy = (cy - b.y) / b.sq;
      const dy2 = dy * dy;
      const row = y * GW;
      for (let x = xMin; x < xMax; x++) {
        const dx = x + W0 + 0.5 - b.x;
        const d2 = (dx * dx + dy2) / r2;
        if (d2 >= 1) continue;
        const j = row + x;
        const u = 1 - d2;
        const c = u * u;
        FIELD[j] += c;
        GX[j] += (-4 * u * dx) / r2;
        GY[j] += (-4 * u * dy) / (r2 * b.sq);
        if (fk > 0) LIT[j] += fk * (0.3 + 0.7 * c);
      }
    }
  }

  const ramp = [...K, C[3], C[4], C[5], WHITE];
  const kn = K.length;
  for (let y = 0; y < GH; y++) {
    const cy = y + H0 + 0.5;
    const row = y * GW;
    for (let x = 0; x < GW; x++) {
      const j = row + x;
      const fv = FIELD[j];
      if (fv < TH - 0.08) continue;
      const cx = x + W0 + 0.5;
      const n1 = tileNoise(cx * 0.14 + 6 * ph, cy * 0.14, 6, 0, seed + 5);
      const F = fv + 0.06 * n1;
      if (F < TH) continue;
      // Top-left rim light + brooding dark storm belly
      const gl = Math.hypot(GX[j], GY[j]) || 1;
      const lam = -(GX[j] * 0.38 + GY[j] * 0.92) / gl;
      const h = clamp((-cy + 14) / 68);
      let idx = 1.6 + 2.6 * h + 1.4 * lam + 0.45 * n1;
      if (F < TH + 0.06 && lam > 0.35) idx += 1;
      if (cy > 2) idx -= 1.1;
      idx = clamp(Math.round(idx), 0, kn - 1);

      // Internal lightning discharge illuminating billows from inside
      const L = LIT[j] * (0.65 + 0.55 * n1);
      if (L > 0.15) idx = Math.min(ramp.length - 1, idx + Math.round(L * 4.8));
      p.px(cx, cy, ramp[idx]);
    }
  }
}

export function drawBack(p, t, o) {
  const C = fit(o.palette, 7);
  const ph = (t / D) % 1;
  const flashes = getFlashes(ph);
  let flashMax = 0;
  for (const v of flashes.values()) if (v > flashMax) flashMax = v;

  // Ambient electric ground zone glow under rain curtain
  p.glow(0, 84, 86, C[2], 0.14 + 0.14 * flashMax);
  // Subtle storm-zone elliptical ground border
  p.ellipse(0, 86, 84, 84 * SY * 0.35, (d) => (d > 0.92 ? C[3] : 0), 0.35 + 0.25 * flashMax);

  // Back rain curtain
  drawRain(p, C, t, o.seed, flashMax, true);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7);
  const K = fit(o.cloud ?? meta.options.cloud, 7).map((c, i) => mix(c, C[Math.min(i, 3)], 0.22));
  const ph = (t / D) % 1;
  const flashes = getFlashes(ph);
  let flashMax = 0;
  for (const v of flashes.values()) if (v > flashMax) flashMax = v;
  const B = activeBillows(o.seed, ph);

  // Foreground slanted electric rain streaks
  drawRain(p, C, t, o.seed, flashMax, false);

  // Volumetric brooding storm cloud canopy
  drawCloudMass(p, B, ph, o.seed, K, C, flashes);

  // Internal flash glows & crackling belly arcs
  for (const [bi, k] of flashes.entries()) {
    const b = B[bi];
    p.glow(b.x, b.y, b.r * 1.15, C[4], 0.45 * k);
    if (k > 0.55) {
      const r = rng(o.seed, bi + 11, Math.floor(ph * 24));
      drawBolt(p, b.x - 16, b.y + 8, b.x + 18, b.y + 18, r, C, k);
    }
  }

  // Soft storm canopy rim glow + occasional downward micro-fork strike
  p.glow(0, -16, 94, C[3], 0.1 + 0.22 * flashMax);
  if (ph >= 0.68 && ph < 0.78) {
    const u = (ph - 0.68) / 0.1;
    const k = Math.sin(u * Math.PI);
    const r = rng(o.seed, 99, Math.floor(ph * 48));
    drawBolt(p, -8, 4, -22, 84, r, C, k);
    sparkle(p, -22, 84, 5 * k, WHITE, C[5], 0.65 * k);
  }
}
