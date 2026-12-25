import { PAL, fit, cycle, smooth, clamp, tileNoise, sparkle, TAU, WHITE } from "../../core/index.js";

const D = 0.4167;

export const meta = {
  name: "Mo2 Solar Dragon Breath",
  desc: "Compact roaring solar flame jet spraying right from the dragon snout, tuned for 5-frame seamless loop playback by YangYanZhen stepper.",
  tags: ["mo2", "dragon", "fire", "breath", "loop"],
  size: [192, 112],
  origin: [16, 56],
  duration: D,
  loop: true,
  fps: 12,
  bg: "dark",
  options: {
    palette: PAL.lava,
    seed: 1,
  },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7);
  const S = o.seed;
  const uLoop = (t / D) % 1;
  const phase = uLoop * TAU;
  const roar = 0.9 + 0.1 * Math.sin(phase * 2);

  // Nozzle and cone additive glow (strictly inside x: [-16..175], y: [-56..55])
  p.glow(8, 0, 22, WHITE, 0.42 * roar);
  p.glow(16, 0, 34, C[5], 0.52 * roar);
  for (let d = 32; d <= 128; d += 24) {
    const k = 1 - d / 165;
    p.glow(d, 0, 20 + d * 0.14, C[4], 0.34 * k * roar);
  }

  // Soft outer rolling heat-smoke billows along the cone flanks (drawn first, behind core)
  cycle(t, D, 16, S + 17, (r) => r.range(0.24, 0.38), (age, life, r) => {
    const u = age / life;
    const side = r.sign();
    const x = 18 + u * r.range(110, 138);
    const spread = 6 + x * 0.24;
    const y = side * spread * r.range(0.75, 1.05) + Math.sin(u * TAU + r.range(0, TAU)) * 3;
    if (x > 162 || Math.abs(y) > 46) return;
    const rad = (4 + u * 8) * (1 - smooth(0.7, 1, u) * 0.5);
    const a = smooth(0, 0.18, u) * (1 - smooth(0.55, 1, u));
    p.disc(x, y, rad, C[1], 0.34 * a);
    p.disc(x - 1, y - side * 1.5, rad * 0.65, C[2], 0.26 * a);
  });

  // Main roaring solar lava jet cone via fast seamless scrolling tileNoise shader
  // x spans [-6..164], y spans [-44..44]
  p.shade(-6, -44, 164, 44, (x, y, out) => {
    if (x < -4) return;
    const u = clamp((x + 4) / 166); // 0 at nozzle, 1 at far tip
    // Cone half-width expands briskly then tears into tongues at the far end
    const baseW = (5.0 + Math.pow(u, 0.76) * 33) * (1 - smooth(0.72, 1.0, u) * 0.58) * roar;
    const sway = Math.sin(x * 0.055 - phase) * (1.2 + u * 4.2);
    const yc = y - sway;
    const ay = Math.abs(yc);
    // Fast bounding reject BEFORE any noise evaluation
    if (ay > baseW * 1.38) return;

    // Seamless scrolling turbulence moving right at 4 / 8 cells per loop
    const n1 = tileNoise(x * 0.052 - uLoop * 4, yc * 0.072, 4, 4, S + 7);
    const n2 = tileNoise(x * 0.104 - uLoop * 8, yc * 0.144, 8, 8, S + 29) * 0.5;
    const turb = n1 * 0.72 + n2 * 0.5;

    // Sculpt roaring flame tongues along the edges & far tip
    const edgeW = baseW * (0.78 + 0.44 * turb);
    if (ay > edgeW) return;

    const v = ay / Math.max(0.8, edgeW);
    // Break far end organically into licking flame tongues rather than a flat line
    const tongueCut = smooth(0.56, 1.0, u) * (0.78 - turb * 0.85);
    if (v + tongueCut > 0.96) return;

    // Temperature field: white-hot at nozzle & inner core stream, cooling to gold, orange, crimson at edges
    const heat =
      (1 - u * 0.66) * (1 - v * v * 0.76) +
      0.26 * turb * (0.3 + u * 0.7) -
      tongueCut * 0.5;

    out.a = u < 0.78 ? 1 : clamp((1 - u) / 0.22 + turb * 0.45);

    if (heat > 0.84 || (u < 0.16 && v < 0.55)) {
      out.c = WHITE;
      out.k = 0.28;
    } else if (heat > 0.66) {
      out.c = C[6];
      out.k = 0.22;
    } else if (heat > 0.50) {
      out.c = C[5];
      out.k = 0.14;
    } else if (heat > 0.36) {
      out.c = C[4];
    } else if (heat > 0.23) {
      out.c = C[3];
    } else if (heat > 0.12) {
      out.c = C[2];
    } else {
      out.c = C[1];
    }
  });

  // High-speed pressurized white-gold plasma streaks blasting down the core
  cycle(t, D, 18, S + 41, (r) => r.range(0.14, 0.28), (age, life, r) => {
    const u = age / life;
    const ang = r.range(-0.24, 0.24);
    const spd = r.range(280, 440);
    const x = 4 + Math.cos(ang) * spd * age;
    const y = Math.sin(ang) * spd * age;
    if (x > 158 || Math.abs(y) > 38) return;
    const L = r.range(7, 16) * (1 - u * 0.4);
    const col = u < 0.45 ? WHITE : C[6];
    p.line(x - L, y - Math.sin(ang) * L, x, y, col, 1 - u * 0.6);
  });

  // Roaring outer crimson/orange sparks & embers thrown forward
  cycle(t, D, 24, S + 97, (r) => r.range(0.18, 0.36), (age, life, r) => {
    const u = age / life;
    const ang = r.range(-0.36, 0.36);
    const spd = r.range(240, 420);
    const x = 14 + Math.cos(ang) * spd * age;
    const y = Math.sin(ang) * spd * age + Math.sin(u * TAU * 2 + r.range(0, TAU)) * 2.5;
    if (x > 168 || Math.abs(y) > 48) return;
    const L = 3 + 5 * (1 - u);
    const col = u < 0.25 ? WHITE : u < 0.55 ? C[6] : u < 0.8 ? C[4] : C[3];
    const a = smooth(0, 0.1, u) * (1 - smooth(0.65, 1, u));
    p.line(x - L, y, x, y, col, a);
    if (u < 0.5) p.glow(x, y, 4, C[5], 0.26 * (1 - u));
  });

  // Intense nozzle flare right at dragon snout origin (0, 0)
  p.circle(2, 0, 5.5 * roar, WHITE);
  sparkle(p, 3, 0, 7.5 * roar, WHITE, C[6], 0.5);
}
