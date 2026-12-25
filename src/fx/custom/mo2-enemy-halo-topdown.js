import {
  fit, cycle, smooth, sparkle, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Enemy Ground Halo (Grayscale Tintable)",
  desc: "Pure neutral white-and-grayscale top-down energy ring with chasing rune arcs, authored for clean Unity runtime tinting (Elite, Boss, GoldenBunny).",
  tags: ["mo2", "halo", "aura", "enemy", "loop"],
  size: [128, 104],
  origin: [64, 52],
  duration: 2.0,
  loop: true,
  fps: 24,
  bg: "ground",
  options: {
    // Strictly neutral 0-saturation grayscale ramp so Unity SpriteRenderer.color tinting stays pure
    palette: ["#262626", "#444444", "#666666", "#8a8a8a", "#b0b0b0", "#d4d4d4", "#efefef", "#ffffff"],
    seed: 222,
  },
};

const D = 2.0;
const SY = 0.72;
const R_OUT = 48;
const R_MID = 40;
const R_IN = 30;

const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// Crisp 1-2px elliptical ring with angular color/alpha modulation
function ringBand(p, rx, ry, thick, colFn, alphaFn) {
  const B = rx + thick + 2, By = ry + thick + 2;
  p.shade(-B, -By, B, By, (x, y, out) => {
    const lx = x, ly = y / SY;
    const r = Math.hypot(lx, ly);
    if (r > rx + 0.5 || r < rx - thick - 0.5) return;
    const g = Math.atan2(ly, lx);
    const v = 1 - Math.abs((rx - thick * 0.5) - r) / (thick * 0.5 + 0.5);
    const a = typeof alphaFn === "function" ? alphaFn(g, v) : alphaFn;
    if (a <= 0.02) return;
    const c = typeof colFn === "function" ? colFn(g, v) : colFn;
    if (!c) return;
    out.c = c;
    out.a = a;
  });
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const ph = (t / D) % 1;
  const breathe = 0.5 + 0.5 * Math.sin(ph * TAU * 2);
  const chase = ph * TAU * 2; // 2 full sweeps per loop
  const runeSpin = ph * (TAU / 4); // quarter turn per loop (8-fold symmetric = 0 seam)

  // Soft neutral radial floor light pool
  p.glow(0, 0, 56, C[5], 0.16 + 0.06 * breathe);
  p.glow(0, 0, 34, C[6], 0.11 + 0.05 * breathe);

  // Smooth truly-translucent inner ring haze (zero dither stipple for clean Unity tinting)
  for (let y = -Math.ceil(R_OUT * SY); y <= Math.ceil(R_OUT * SY); y++) {
    for (let x = -R_OUT; x <= R_OUT; x++) {
      const d = Math.hypot(x / R_OUT, y / (R_OUT * SY));
      if (d < 0.62 || d > 0.99) continue;
      const band = Math.sin(((d - 0.62) / 0.37) * Math.PI);
      p.blend(x, y, d > 0.8 ? C[6] : C[5], 0.18 * band * (0.8 + 0.2 * breathe));
    }
  }

  // Outer energy ring with 2 bright chasing arcs
  ringBand(
    p, R_OUT, R_OUT * SY, 2.2,
    (g, v) => {
      const d1 = angDiff(g, chase);
      const d2 = angDiff(g, chase + Math.PI);
      const d = Math.min(d1, d2);
      if (d < 0.24) return C[7];
      if (d < 0.58) return C[6];
      return v > 0.55 ? C[5] : C[3];
    },
    (g) => {
      const d = Math.min(angDiff(g, chase), angDiff(g, chase + Math.PI));
      return d < 0.65 ? 1 : 0.72 + 0.18 * Math.cos(g * 4 - chase);
    },
  );

  // Middle segmented arcane rune arc ticks rotating gently
  for (let i = 0; i < 8; i++) {
    const g0 = runeSpin + (i / 8) * TAU;
    const d = Math.min(angDiff(g0, chase), angDiff(g0, chase + Math.PI));
    const hot = d < 0.35;
    // Small chevron/tick mark straddling R_MID
    const x1 = Math.cos(g0) * (R_MID - 3), y1 = Math.sin(g0) * (R_MID - 3) * SY;
    const x2 = Math.cos(g0) * (R_MID + 3), y2 = Math.sin(g0) * (R_MID + 3) * SY;
    p.line(x1, y1, x2, y2, hot ? C[7] : C[5], hot ? 1 : 0.85);
    // Flanking arc pips
    for (const s of [-0.14, 0.14]) {
      const x = Math.cos(g0 + s) * R_MID, y = Math.sin(g0 + s) * R_MID * SY;
      p.dot(x, y, hot ? C[6] : C[4], 0.8);
    }
    if (hot) p.glow(x2, y2, 7, C[6], 0.35);
  }

  // Inner soft breathing ring
  ringBand(
    p, R_IN, R_IN * SY, 1.4,
    (g) => (Math.sin(g * 2 + chase) > 0.35 ? C[6] : C[4]),
    0.58 + 0.22 * breathe,
  );

  // Two bright chasing comet heads on the outer ring
  for (const g of [chase, chase + Math.PI]) {
    const cx = Math.cos(g) * R_OUT, cy = Math.sin(g) * R_OUT * SY;
    sparkle(p, cx, cy, 3.0 + 0.8 * breathe, C[7], C[5], 0.45);
    p.glow(cx, cy, 12, C[6], 0.35);
    // Comet tail trailing behind
    for (let k = 1; k <= 6; k++) {
      const tg = g - k * 0.08;
      p.dot(Math.cos(tg) * R_OUT, Math.sin(tg) * R_OUT * SY, k < 3 ? C[7] : C[5], 1 - k / 7);
    }
  }

  // Delicate floating neutral micro-sparkles rising slightly off the ring
  cycle(t, D, 16, o.seed + 13, (r) => r.range(0.7, 1.25), (age, life, r) => {
    const q = age / life;
    const g = r.range(0, TAU) + q * 0.5;
    const rad = r.range(R_IN + 2, R_OUT + 2);
    const x = Math.cos(g) * rad;
    const y = Math.sin(g) * rad * SY - q * r.range(4, 11);
    const fade = smooth(0, 0.2, q) * (1 - smooth(0.65, 1, q));
    p.dot(x, y, q < 0.4 ? C[7] : C[5], fade * 0.9);
    p.glow(x, y, 4, C[6], 0.22 * fade);
  });
}
