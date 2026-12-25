import { PAL, fit, cycle, smooth, clamp, sparkle, TAU, WHITE } from "../../core/index.js";

const D = 2.0;
const SQUASH = 0.58;
const ORBIT_RX = 34;
const ORBIT_RY = ORBIT_RX * SQUASH;
const ORBIT_CY = -17;
const NUM_SLABS = 5;

export const meta = {
  name: "Mo2 Rock Shield Aura",
  desc: "Orbiting jagged stone slabs and warm amber energy bands wrapping around a hero in 2.5D perspective with depth-sorted back and front layers.",
  tags: ["mo2", "earth", "shield", "aura", "loop"],
  size: [128, 128],
  origin: [64, 80],
  duration: D,
  loop: true,
  fps: 24,
  bg: "ground",
  actor: 2,
  options: {
    palette: PAL.stone,
    amber: PAL.gold,
    seed: 1,
  },
};

// Faceted jagged rock slab polygons (local unit coords)
const SHAPES = [
  [[-6, -8], [1, -11], [7, -5], [6, 6], [-1, 10], [-7, 4]],
  [[-5, -10], [3, -9], [7, -2], [4, 8], [-3, 9], [-7, 1]],
  [[-6, -7], [0, -10], [6, -6], [7, 4], [1, 9], [-5, 7]],
  [[-5, -9], [4, -10], [7, -3], [5, 7], [-2, 10], [-6, 3]],
  [[-6, -8], [2, -10], [6, -4], [6, 5], [0, 9], [-7, 5]],
];

function drawStoneSlab(p, x, y, sc, shapeIdx, C, A, phase, back) {
  const pts = SHAPES[shapeIdx % SHAPES.length].map(([px, py]) => [x + px * sc, y + py * sc]);
  const pulse = 0.72 + 0.28 * Math.sin(phase * 2 + shapeIdx * 1.3);

  // Outer crisp dark outline (slightly offset +1px shadow for depth)
  const outPts = SHAPES[shapeIdx % SHAPES.length].map(([px, py]) => [x + px * (sc + 0.14), y + py * (sc + 0.14)]);
  p.poly(outPts, C[0], back ? 0.85 : 1);

  // Faceted rock shading with top-left highlight & glowing amber fracture seam
  p.poly(pts, (px, py) => {
    const lx = (px - x) / Math.max(1, sc);
    const ly = (py - y) / Math.max(1, sc);
    // Diagonal glowing amber rune crack across the middle of the stone slab
    const crack = Math.abs(ly - lx * 0.45 + Math.sin(lx * 0.9 + shapeIdx) * 0.8);
    if (crack < 0.72 && Math.abs(lx) < 4.5) {
      return back ? A[3] : pulse > 0.85 ? A[6] : A[5];
    }
    if (back) {
      return ly < -2 ? C[4] : lx < 0 ? C[3] : C[2];
    }
    if (ly < -5 || (lx < -2 && ly < 0)) return C[7];
    if (ly < 1 && lx < 2.5) return C[5];
    if (ly < 4) return C[4];
    return C[2];
  });

  // Crisp top-left bevel glint & warm amber glow along the crack
  if (!back) {
    p.px(x - 2 * sc, y - 6 * sc, WHITE);
    p.glow(x, y, 10 * sc, A[4], 0.28 * pulse);
  } else {
    p.glow(x, y, 8 * sc, A[3], 0.14 * pulse);
  }
}

function drawOrbitBands(p, phase, C, A, back) {
  const pulse = 0.8 + 0.2 * Math.sin(phase * 2);
  // Tilted warm amber orbital energy ribbons connecting the stone slabs
  const steps = 120;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const isBack = Math.sin(a) < 0;
    if (isBack !== back) continue;

    // Main orbit band
    const rx = ORBIT_RX;
    const ry = ORBIT_RY;
    const tiltY = Math.cos(a) * 3.5;
    const x = Math.cos(a) * rx;
    const y = ORBIT_CY + Math.sin(a) * ry + tiltY;
    const wave = Math.sin(a * 3 - phase * 2) * 0.5 + 0.5;
    const alpha = back ? 0.48 : 0.72 + 0.24 * wave;
    p.dot(x, y, back ? A[3] : wave > 0.65 ? A[6] : A[4], alpha);

    // Secondary thinner stone-echo ring slightly below
    if (i % 2 === 0) {
      const y2 = ORBIT_CY + 7 + Math.sin(a) * (ry * 0.92) - tiltY * 0.5;
      p.dot(x * 0.96, y2, back ? C[3] : C[5], back ? 0.35 : 0.55);
    }
  }

  // Ground anchoring earth rune ring at y = 0 (far half in drawBack, near half in draw)
  const gSteps = 100;
  for (let i = 0; i < gSteps; i++) {
    const a = (i / gSteps) * TAU;
    const isBack = Math.sin(a) < 0;
    if (isBack !== back) continue;
    const gx = Math.cos(a) * 28;
    const gy = Math.sin(a) * 11;
    const segOn = (i % 8) < 5;
    if (segOn) {
      p.dot(gx, gy, back ? A[3] : A[5], (back ? 0.42 : 0.68) * pulse);
    }
  }
}

function drawOrbitDust(p, t, C, A, seed, back) {
  cycle(t, D, 18, seed + 61, (r) => r.range(0.7, 1.3), (age, life, r) => {
    const u = age / life;
    const a0 = r.range(0, TAU);
    const a = a0 + age * r.range(1.6, 2.8);
    const isBack = Math.sin(a) < 0;
    if (isBack !== back) return;
    const rad = ORBIT_RX + r.range(-6, 7);
    const x = Math.cos(a) * rad;
    const y = ORBIT_CY + Math.sin(a) * rad * SQUASH + r.range(-8, 10) - u * 6;
    if (Math.abs(x) > 58 || y < -68 || y > 36) return;
    const fade = smooth(0, 0.2, u) * (1 - smooth(0.65, 1, u));
    const isAmber = r.chance(0.45);
    p.dot(x, y, isAmber ? (back ? A[4] : A[6]) : (back ? C[4] : C[6]), fade);
    if (isAmber && !back && u < 0.7) p.glow(x, y, 4, A[4], 0.22 * fade);
  });
}

function drawSlabsLayer(p, phase, C, A, back) {
  const list = [];
  for (let i = 0; i < NUM_SLABS; i++) {
    const a = phase + (i * TAU) / NUM_SLABS;
    const sinA = Math.sin(a);
    const isBack = sinA < 0;
    if (isBack !== back) continue;
    const x = Math.cos(a) * ORBIT_RX;
    // Slight vertical dip at front so hero's head (y ≈ -32) remains unobstructed!
    const bob = Math.sin(phase * 2 + i * 1.4) * 2.2;
    const y = ORBIT_CY + sinA * ORBIT_RY + (sinA > 0 ? sinA * 4 : -2) + bob;
    const sc = 0.82 + 0.26 * ((sinA + 1) * 0.5);
    list.push({ x, y, sinA, sc, i });
  }
  // Painter's depth order (back-to-front by sinA)
  list.sort((a, b) => a.sinA - b.sinA);
  for (const s of list) {
    drawStoneSlab(p, s.x, s.y, s.sc, s.i, C, A, phase, back);
  }
}

export function drawBack(p, t, o) {
  const C = fit(o.palette, 8);
  const A = fit(o.amber ?? PAL.gold, 8);
  const phase = (t / D) * TAU;

  p.glow(0, ORBIT_CY, 38, A[3], 0.16);
  drawOrbitBands(p, phase, C, A, true);
  drawOrbitDust(p, t, C, A, o.seed, true);
  drawSlabsLayer(p, phase, C, A, true);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const A = fit(o.amber ?? PAL.gold, 8);
  const phase = (t / D) * TAU;

  drawOrbitBands(p, phase, C, A, false);
  drawSlabsLayer(p, phase, C, A, false);
  drawOrbitDust(p, t, C, A, o.seed, false);

  // Subtle glints chasing along the front orbit edge
  for (let i = 0; i < 2; i++) {
    const a = (phase * 2 + i * Math.PI) % TAU;
    if (Math.sin(a) > 0.2) {
      const gx = Math.cos(a) * ORBIT_RX;
      const gy = ORBIT_CY + Math.sin(a) * ORBIT_RY + Math.cos(a) * 3.5;
      sparkle(p, gx, gy, 3.2, WHITE, A[5], 0.36);
    }
  }
}
