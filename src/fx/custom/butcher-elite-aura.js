import { cycle, fit, rng, smooth, clamp, lerp, TAU, WHITE, bolt } from "../../core/index.js";

export const meta = {
  name: "Butcher Elite Aura",
  desc: "Restrained amber-gold wind bands and violet-electric micro-sparks spiraling smoothly around an elite monster, split cleanly into back and front depth layers.",
  tags: ["butcher", "elite", "aura", "wind", "gold", "electric", "actor", "loop"],
  size: [112, 104],
  origin: [56, 92],
  duration: 1.5,
  loop: true,
  fps: 24,
  bg: "ground",
  actor: 2,
  options: {
    // Deep bronze -> warm amber -> bright gold -> pale cream
    palette: ["#2b1606", "#5e320a", "#9c580e", "#d88a18", "#ffbe3b", "#ffe98a"],
    // Violet-electric accent ramp for crisp elite sparks
    spark: ["#241046", "#56249a", "#964cff", "#d6a4ff", "#ffffff"],
    seed: 17,
  },
};

const D = meta.duration;
const SY = 0.3;
const TOP = 56;
const ringR = (y) => 17 + 8 * clamp(-y / TOP);

// Ground amber ring + subtle swirling dust motes at feet
function groundRing(p, C, S, t, seed, back) {
  const ph = (t / D) % 1;
  const chase = ph * TAU * 2;
  const steps = 160;
  const rx = 21;
  const ry = rx * SY;

  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const sn = Math.sin(a);
    if (sn > 0 === back) continue;
    const x = Math.cos(a) * rx;
    const y = 1 + sn * ry;
    const wave = 0.5 + 0.5 * Math.sin(a * 2 - chase);
    const col = back
      ? (wave > 0.65 ? C[3] : C[2])
      : (wave > 0.82 ? C[5] : wave > 0.45 ? C[4] : C[3]);
    p.dot(x, y, col, back ? 0.48 : 0.78);
  }

  // Foot-level wind streaks
  for (let j = 0; j < 5; j++) {
    const R = rng(seed + 11, j);
    const rr = R.range(14, 24);
    const th0 = R.range(0, TAU) + (TAU * 2 * t) / D;
    const span = R.range(0.55, 1.05);
    for (let s = 0; s < span; s += 0.6 / rr) {
      const th = th0 - s;
      const sn = Math.sin(th);
      if (sn > 0 === back) continue;
      const k = s / span;
      p.dot(
        Math.cos(th) * rr,
        0.5 + sn * rr * 0.24,
        back ? C[2] : (k < 0.28 ? C[5] : C[3]),
        (1 - k) * (back ? 0.55 : 0.85),
      );
    }
  }
}

// Crisp tilted amber-gold wind bands wrapping behind and in front of the elite
function windBands(p, C, t, seed, back) {
  for (let j = 0; j < 11; j++) {
    const R = rng(seed, j);
    const y0 = -R.range(5, TOP - 4);
    const r = ringR(y0) * R.range(0.98, 1.2);
    const K = R.int(1, 2);
    const span = R.range(1.15, 2.25);
    const head = R.range(0, TAU) + (TAU * K * t) / D;
    const rise = R.range(-0.14, 0.16);

    for (let s = 0; s <= span; s += 0.45 / r) {
      const th = head - s;
      const sn = Math.sin(th);
      if (sn > 0 === back) continue;
      const k = s / span;
      const x = Math.cos(th) * r;
      const y = y0 + sn * r * SY + (th - head) * rise * 3.5;
      const col = back
        ? (k < 0.28 ? C[3] : C[2])
        : (k < 0.08 ? WHITE : k < 0.22 ? C[5] : k < 0.52 ? C[4] : C[3]);
      if (k < 0.5) p.dot(x, y, col, back ? 0.72 : 1);
      else p.blend(x, y, col, (1 - k) * (back ? 1.1 : 1.7));
    }

    if (!back && Math.sin(head) > 0) {
      const hx = Math.cos(head) * r;
      const hy = y0 + Math.sin(head) * r * SY;
      p.glow(hx, hy, 5, C[4], 0.26);
    }
  }
}

// Rising amber embers and violet-electric diamond motes
function sparks(p, C, S, t, seed, back) {
  cycle(t, D, 16, seed, (g) => g.range(0.85, 1.45), (age, life, R, idx) => {
    const k = age / life;
    const turns = R.range(1.0, 1.7);
    const th = R.range(0, TAU) + turns * TAU * k;
    const sn = Math.sin(th);
    if (sn > 0 === back) return;

    const y = -lerp(3, TOP + 4, Math.pow(k, 0.92));
    const fling = smooth(0.75, 1, k);
    const rr = ringR(y) * R.range(0.92, 1.18) + fling * 11;
    const x = Math.cos(th) * rr;
    const yy = y + sn * rr * SY;
    const a = Math.min(1, k * 7) * (1 - smooth(0.78, 1, k));
    const isViolet = idx % 3 === 0;

    if (isViolet) {
      const cCore = back ? S[2] : S[4];
      const cRim = back ? S[1] : S[2];
      p.dot(x, yy, cCore, a);
      if (!back && a > 0.45) {
        p.px(x - 1, yy, cRim, a * 0.8);
        p.px(x + 1, yy, cRim, a * 0.8);
        p.px(x, yy - 1, cRim, a * 0.8);
        p.px(x, yy + 1, cRim, a * 0.8);
        p.glow(x, yy, 5, S[2], 0.32 * a);
      }
    } else {
      const c = back ? C[3] : (k < 0.35 ? C[5] : C[4]);
      p.dot(x, yy, c, a);
      if (!back && a > 0.5) {
        p.px(x, yy - 1, WHITE, a * 0.75);
        p.glow(x, yy, 4, C[4], 0.24 * a);
      }
    }
  });
}

// Brief restrained violet-gold micro-arcs crackling along the spiral
function microArcs(p, S, t, seed, back) {
  cycle(t, D, 6, seed + 41, (g) => g.range(0.28, 0.44), (age, life, R, i) => {
    const k = age / life;
    const th0 = R.range(0, TAU) + (TAU * t) / D;
    const th1 = th0 + R.range(0.5, 0.85);
    const midSn = Math.sin((th0 + th1) * 0.5);
    if (midSn > 0 === back) return;

    const y0 = -R.range(10, TOP - 8);
    const y1 = y0 - R.range(6, 12);
    const r0 = ringR(y0) * 1.08;
    const r1 = ringR(y1) * 1.1;
    const x0 = Math.cos(th0) * r0;
    const yy0 = y0 + Math.sin(th0) * r0 * SY;
    const x1 = Math.cos(th1) * r1;
    const yy1 = y1 + Math.sin(th1) * r1 * SY;
    const a = Math.sin(k * Math.PI);
    if (a < 0.18) return;

    const pts = bolt(rng(seed, i * 19 + Math.floor(k * 3)), x0, yy0, x1, yy1, { jag: 0.24, depth: 3 });
    for (let n = 0; n < pts.length - 1; n++) {
      p.line(pts[n][0], pts[n][1], pts[n + 1][0], pts[n + 1][1], back ? S[2] : (n === 1 ? S[4] : S[3]), a * (back ? 0.65 : 0.96));
    }
    if (!back) {
      p.glow((x0 + x1) * 0.5, (yy0 + yy1) * 0.5, 6, S[2], 0.34 * a);
    }
  });
}

export function drawBack(p, t, o) {
  const C = fit(o.palette, 6);
  const S = fit(o.spark, 5);
  const pulse = 0.85 + 0.15 * Math.sin((t / D) * TAU * 2);
  p.glow(0, -26, 38, C[3], 0.11 * pulse);
  p.glow(0, -2, 24, C[4], 0.13 * pulse);
  groundRing(p, C, S, t, o.seed * 3 + 1, true);
  windBands(p, C, t, o.seed * 5 + 2, true);
  sparks(p, C, S, t, o.seed * 7 + 3, true);
  microArcs(p, S, t, o.seed * 11 + 4, true);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 6);
  const S = fit(o.spark, 5);
  groundRing(p, C, S, t, o.seed * 3 + 1, false);
  windBands(p, C, t, o.seed * 5 + 2, false);
  sparks(p, C, S, t, o.seed * 7 + 3, false);
  microArcs(p, S, t, o.seed * 11 + 4, false);
}
