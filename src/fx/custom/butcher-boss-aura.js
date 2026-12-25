import { cycle, fit, rng, smooth, clamp, lerp, TAU, WHITE } from "../../core/index.js";

export const meta = {
  name: "Butcher Boss Aura",
  desc: "Imposing crimson and dark-violet hellfire cyclone aura with wider radius, layered blazing wind ribbons, rising demonic flame wisps, and a pulsing dread ring at the feet.",
  tags: ["butcher", "boss", "aura", "fire", "shadow", "wind", "actor", "loop"],
  size: [144, 128],
  origin: [72, 112],
  duration: 1.5,
  loop: true,
  fps: 24,
  bg: "ground",
  actor: 2,
  options: {
    // Deep crimson -> arterial red -> blazing scarlet -> molten orange -> hot core
    flame: ["#1c040c", "#4d0a1a", "#8f1224", "#d6242c", "#ff5c2e", "#ffad42", "#fff0a8"],
    // Abyssal shadow-violet secondary ramp for menacing Boss contrast
    void: ["#0d0518", "#240d3d", "#4a1978", "#7c2cb8", "#b85cff", "#e6b8ff"],
    seed: 29,
  },
};

const D = meta.duration;
const SY = 0.3;
const TOP = 72;
const ringR = (y) => 27 + 14 * clamp(-y / TOP);

// Wide pulsing crimson-violet dread ring + boiling floor ember swirls
function dreadGround(p, F, V, t, seed, back) {
  const ph = (t / D) % 1;
  const chase = ph * TAU * 2;
  const pulse = 0.82 + 0.18 * Math.sin(ph * TAU * 2);

  // Outer menacing ring (rx = 36) + inner dark-violet echo (rx = 28)
  const steps = 220;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const sn = Math.sin(a);
    if (sn > 0 === back) continue;

    const wave = 0.5 + 0.5 * Math.sin(a * 3 - chase);
    const x1 = Math.cos(a) * 36;
    const y1 = 1 + sn * 36 * SY;
    const c1 = back
      ? (wave > 0.58 ? F[3] : V[2])
      : (wave > 0.72 ? F[5] : wave > 0.36 ? F[4] : F[3]);
    p.dot(x1, y1, c1, back ? 0.68 : 0.95);
    if (wave > 0.55) {
      p.dot(x1, y1 - 1, back ? V[2] : (wave > 0.8 ? F[6] : F[4]), back ? 0.52 : 0.88);
    }

    if (i % 2 === 0) {
      const x2 = Math.cos(a) * 27;
      const y2 = 1.5 + sn * 27 * SY;
      p.dot(x2, y2, back ? V[1] : V[3], back ? 0.55 : 0.82);
    }
  }

  // Boiling floor smoke-flame puffs sweeping around the feet
  cycle(t, D, 18, seed, (g) => g.range(0.55, 0.95), (age, life, R, idx) => {
    const k = age / life;
    const th = R.range(0, TAU) + R.range(5.5, 8.5) * age;
    const sn = Math.sin(th);
    if (sn > 0 === back) return;
    const rr = R.range(20, 36) + k * 9;
    const x = Math.cos(th) * rr;
    const y = -1 - k * R.range(3, 9) + sn * rr * 0.27;
    const sz = R.range(2.2, 4.2) * (0.65 + k * 0.7);
    const col = idx % 2 === 0 ? (back ? V[1] : V[3]) : (back ? F[2] : F[3]);
    p.disc(x, y, sz, col, (1 - k) * Math.min(1, k * 6) * (back ? 0.34 : 0.44) * pulse);
  });
}

// Heavy crimson & dark-violet hellfire cyclone ribbons (thicker & wider than elite)
function cycloneRibbons(p, F, V, t, seed, back) {
  for (let j = 0; j < 19; j++) {
    const R = rng(seed, j);
    const y0 = -R.range(4, TOP - 4);
    const r = ringR(y0) * R.range(0.95, 1.24);
    const K = R.int(1, 2);
    const span = R.range(1.25, 2.55);
    const head = R.range(0, TAU) + (TAU * K * t) / D;
    const rise = R.range(-0.22, 0.24);
    const isVoidBand = j % 3 === 0;
    const thick = j % 2 === 0;

    for (let s = 0; s <= span; s += 0.45 / r) {
      const th = head - s;
      const sn = Math.sin(th);
      if (sn > 0 === back) continue;
      const k = s / span;
      const x = Math.cos(th) * r;
      const y = y0 + sn * r * SY + (th - head) * rise * 4.5;

      let col;
      if (isVoidBand) {
        col = back
          ? (k < 0.35 ? V[3] : V[2])
          : (k < 0.14 ? V[5] : k < 0.45 ? V[4] : V[3]);
      } else {
        col = back
          ? (k < 0.3 ? F[3] : F[2])
          : (k < 0.08 ? F[6] : k < 0.24 ? F[5] : k < 0.55 ? F[4] : F[3]);
      }

      if (k < 0.55) {
        p.dot(x, y, col, back ? 0.78 : 1);
        if (thick && k < 0.35) {
          p.dot(x, y - 1, isVoidBand ? (back ? V[2] : V[4]) : (back ? F[2] : F[4]), back ? 0.55 : 0.85);
        }
      } else {
        p.blend(x, y, col, (1 - k) * (back ? 1.2 : 1.9));
      }
    }

    if (!back && Math.sin(head) > 0) {
      const hx = Math.cos(head) * r;
      const hy = y0 + Math.sin(head) * r * SY;
      p.glow(hx, hy, 7, isVoidBand ? V[4] : F[4], 0.32);
    }
  }
}

// Rising pixel flame tongues & glowing embers spiraling up the Boss vortex
function flameWisps(p, F, V, t, seed, back) {
  cycle(t, D, 24, seed, (g) => g.range(0.95, 1.48), (age, life, R, idx) => {
    const k = age / life;
    const turns = R.range(1.1, 1.9);
    const th = R.range(0, TAU) + turns * TAU * k;
    const sn = Math.sin(th);
    if (sn > 0 === back) return;

    const y = -lerp(2, TOP + 6, Math.pow(k, 0.88));
    const fling = smooth(0.74, 1, k);
    const rr = ringR(y) * R.range(0.88, 1.18) + fling * 16;
    const x = Math.cos(th) * rr;
    const yy = y + sn * rr * SY;
    const a = Math.min(1, k * 7) * (1 - smooth(0.76, 1, k));
    const isVoid = idx % 4 === 0;
    const sz = R.range(2.2, 3.8) * (1 - 0.32 * k);

    // Teardrop pixel flame wisp (base disc + rising tip pixel)
    const cOuter = isVoid ? (back ? V[2] : V[3]) : (back ? F[2] : F[4]);
    const cMid = isVoid ? (back ? V[3] : V[4]) : (back ? F[3] : F[5]);
    const cCore = isVoid ? V[5] : F[6];

    p.disc(x, yy, sz, cOuter, a * (back ? 0.72 : 0.95));
    p.disc(x, yy - sz * 0.55, sz * 0.62, cMid, a);
    p.px(x, yy - sz * 1.1, isVoid ? V[4] : F[5], a * 0.9);

    if (!back && a > 0.45) {
      p.px(x, yy, cCore, a);
      if (idx % 3 === 0) p.px(x, yy + 0.5, WHITE, a * 0.65);
      p.glow(x, yy, 6, isVoid ? V[4] : F[4], 0.3 * a);
    }
  });
}

export function drawBack(p, t, o) {
  const F = fit(o.flame, 7);
  const V = fit(o.void, 6);
  const pulse = 0.84 + 0.16 * Math.sin((t / D) * TAU * 2);
  // Menacing crimson + dark-violet core aura behind the Boss
  p.glow(0, -38, 56, V[3], 0.18 * pulse);
  p.glow(0, -30, 44, F[3], 0.15 * pulse);
  p.glow(0, -2, 38, F[4], 0.2 * pulse);
  dreadGround(p, F, V, t, o.seed * 3 + 1, true);
  cycloneRibbons(p, F, V, t, o.seed * 5 + 2, true);
  flameWisps(p, F, V, t, o.seed * 7 + 3, true);
}

export function draw(p, t, o) {
  const F = fit(o.flame, 7);
  const V = fit(o.void, 6);
  dreadGround(p, F, V, t, o.seed * 3 + 1, false);
  cycloneRibbons(p, F, V, t, o.seed * 5 + 2, false);
  flameWisps(p, F, V, t, o.seed * 7 + 3, false);
}
