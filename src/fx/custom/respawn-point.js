import { fit, cycle, smooth, TAU, WHITE } from "../../core/index.js";

const DURATION = 2.4;
const RADIUS = 35;
const FLATNESS = 0.78;

export const meta = {
  name: "Respawn point",
  desc: "A green floor circle marks the respawn point; a luminous plus bobs above it while soft mist drifts upward.",
  tags: ["spawn", "respawn", "heal", "ground", "green", "loop"],
  size: [128, 128],
  origin: [64, 88],
  duration: DURATION,
  loop: true,
  fps: 24,
  bg: "ground",
  options: {
    palette: ["#102b24", "#1c5140", "#287751", "#329e60", "#4fc776", "#8be99a", "#c5ffc2", "#f2ffdc"],
    seed: 7,
  },
};

function ellipseOutline(p, rx, ry, color, alpha, phase = 0) {
  p.ellipse(0, 0, rx, ry, color, (d, a) => {
    if (d < 0.9) return 0;
    return alpha * (0.82 + 0.18 * Math.cos(a * 3 - phase));
  });
}

function plus(p, x, y, C, phase) {
  const pulse = 0.88 + 0.12 * Math.cos(phase * 2);
  p.glow(x, y, 19, C[5], 0.34 * pulse);
  p.rect(x - 3, y - 9, 7, 19, C[1]);
  p.rect(x - 9, y - 3, 19, 7, C[1]);
  p.rect(x - 2, y - 8, 5, 17, C[4]);
  p.rect(x - 8, y - 2, 17, 5, C[4]);
  p.rect(x - 1, y - 7, 3, 15, C[6]);
  p.rect(x - 7, y - 1, 15, 3, C[6]);
  p.rect(x - 1, y - 6, 2, 5, WHITE);
  p.rect(x - 6, y - 1, 5, 2, WHITE);
  p.dot(x + 5, y + 1, C[3], 0.8);
}

function mist(p, C, t, seed) {
  cycle(t, DURATION, 20, seed + 71, (rng) => rng.range(1.15, 1.85), (age, life, rng) => {
    const q = age / life;
    const angle = rng.range(0, TAU);
    const radius = rng.range(5, 25);
    const x0 = Math.cos(angle) * radius;
    const y0 = Math.sin(angle) * radius * FLATNESS - 4;
    const drift = rng.range(-8, 8);
    const x = x0 + drift * q + Math.sin(q * TAU + angle) * 2.5 * q;
    const y = y0 - rng.range(30, 51) * q;
    const fade = smooth(0, 0.16, q) * (1 - smooth(0.68, 1, q));
    const size = rng.range(2.8, 4.5) * (1 + q * 0.4);
    p.disc(x, y, size, C[4], 0.14 * fade);
    p.disc(x + 1.1, y - 2.5, size * 0.85, C[5], 0.11 * fade);
    p.disc(x + 1.7, y - 5, size * 0.62, C[6], 0.075 * fade);
  });
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const phase = (t / DURATION) * TAU;
  const breathe = 0.5 - 0.5 * Math.cos(phase);
  const bob = Math.round(2.5 * Math.cos(phase));

  p.glow(0, -1, 47, C[3], 0.16 + breathe * 0.07);
  p.glow(0, 0, 28, C[4], 0.12 + breathe * 0.04);
  ellipseOutline(p, RADIUS, RADIUS * FLATNESS, C[5], 1, phase);
  ellipseOutline(p, RADIUS - 3, (RADIUS - 3) * FLATNESS, C[3], 0.65, -phase);
  ellipseOutline(p, 14, 11, C[4], 0.5 + breathe * 0.22, phase);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const x = Math.cos(a) * RADIUS;
    const y = Math.sin(a) * RADIUS * FLATNESS;
    p.dot(x, y, i % 3 === 0 ? C[7] : C[5]);
    if (i % 3 === 0) p.glow(x, y, 8, C[5], 0.15);
  }

  mist(p, C, t, o.seed);
  p.glow(0, -41 + bob, 28, C[4], 0.13 + breathe * 0.06);
  plus(p, 0, -45 + bob, C, phase);
  p.dot(-11, -47 + bob, C[6], 0.55 + breathe * 0.3);
  p.dot(12, -40 + bob, C[5], 0.55);
}
