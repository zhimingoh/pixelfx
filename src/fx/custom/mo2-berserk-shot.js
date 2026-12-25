import { PAL, fit, cycle, smooth, clamp, rng, sparkle, TAU, WHITE } from "../../core/index.js";

const D = 0.6;

export const meta = {
  name: "Mo2 Berserk Gun Shot",
  desc: "High-energy pixel energy shell with bright core, trailing sparks, and aerodynamic wake; recolorable for Naughty/Spell/Bounce.",
  tags: ["mo2", "projectile", "gun", "berserk", "loop"],
  size: [96, 48],
  origin: [72, 24],
  duration: D,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.gold,
    seed: 1,
  },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const S = o.seed;
  const phase = (t / D) * TAU;
  const pulse = 0.88 + 0.12 * Math.sin(phase * 2);

  // Soft outer energy wake glow (kept well inside 96x48 canvas)
  p.glow(-4, 0, 18, C[4], 0.36 * pulse);
  p.glow(4, 0, 11, C[6], 0.42 * pulse);
  p.glowLine(8, 0, -34, 0, 7, C[3], 0.32 * pulse);

  // Aerodynamic shock wake chevrons flaring back from nose
  for (const side of [-1, 1]) {
    const wave = Math.sin(phase * 2 + side * 0.8) * 0.7;
    const x0 = 11, y0 = side * 1.5;
    const x1 = -12, y1 = side * (9.5 + wave);
    const x2 = -22, y2 = side * (11.5 + wave);
    p.line(x0, y0, x1, y1, (u) => (u < 0.35 ? C[6] : u < 0.72 ? C[4] : C[2]), (u) => 1 - u * 0.45);
    p.line(x1, y1, x2, y2, C[2], (u) => 0.6 * (1 - u));
  }

  // Tapered energy tail plume with 4x4 Bayer dithered falloff and undulating spine
  p.shade(-52, -13, 16, 13, (x, y, out) => {
    // Nose capsule / warhead shell region: x in [-10..13]
    const wag = x < -4 ? Math.sin(x * 0.24 + phase * 2) * clamp((-4 - x) / 36) * 2.4 : 0;
    const yc = y - wag;

    if (x >= -10 && x <= 14) {
      // Aerodynamic ogive warhead
      const nx = (x - 2) / 11.5;
      const halfH = nx >= 0
        ? 6.2 * Math.sqrt(Math.max(0, 1 - nx * nx * 0.92))
        : 6.2 * (1 - Math.abs(nx) * 0.28);
      if (halfH > 0.35) {
        const v = Math.abs(yc) / halfH;
        if (v <= 1) {
          // Dual rotating helical energy bands wrapping over the shell
          const helix1 = Math.sin(x * 0.42 - phase * 2 + (yc / Math.max(1, halfH)) * 2.1);
          const helix2 = Math.sin(x * 0.42 - phase * 2 - (yc / Math.max(1, halfH)) * 2.1 + Math.PI);
          const band = Math.max(helix1, helix2);
          const noseHot = clamp((x - 3) / 10);
          if (v < 0.24 || (v < 0.42 && noseHot > 0.55)) {
            out.c = WHITE;
            out.k = 0.26;
            return;
          }
          if (v < 0.52 || (band > 0.58 && v < 0.78)) {
            out.c = C[6];
            out.k = 0.16;
            return;
          }
          if (v < 0.80) {
            out.c = band > 0.18 ? C[5] : C[3];
            return;
          }
          out.c = x > 5 ? C[4] : C[1];
          return;
        }
      }
    }

    // Trailing energy jet: x in [-50..-6]
    if (x < -5 && x > -51) {
      const u = (-5 - x) / 46; // 0 near shell, 1 at tail tip
      const halfW = (5.2 * (1 - u * 0.82)) + Math.sin(x * 0.35 + phase * 3) * 0.7 * (1 - u);
      const ay = Math.abs(yc);
      if (ay <= halfW) {
        const v = ay / Math.max(0.5, halfW);
        const coreHeat = (1 - u) * (1 - v * 0.85);
        out.a = u < 0.45 ? 1 : clamp((1 - u) / 0.55) * (1 - v * 0.35);
        if (coreHeat > 0.72) out.c = WHITE;
        else if (coreHeat > 0.5) out.c = C[6];
        else if (coreHeat > 0.32) out.c = C[5];
        else if (coreHeat > 0.16) out.c = C[4];
        else out.c = C[3];
        if (coreHeat > 0.4) out.k = 0.14 * (1 - u);
        return;
      }
    }
  });

  // Crisp bright nose glint & front shock cap
  p.px(13, 0, WHITE);
  p.px(12, -1, C[6]);
  p.px(12, 1, C[6]);
  sparkle(p, 8, 0, 3.2 + 0.8 * Math.sin(phase * 3), WHITE, C[5], 0.35);

  // Rotating orbital energy ring ticks around the mid-body
  for (let i = 0; i < 4; i++) {
    const a = phase * 2 + (i * TAU) / 4;
    const ry = Math.sin(a) * 7.2;
    const depth = Math.cos(a);
    const rx = -3 + depth * 2.2;
    if (depth >= -0.2) {
      p.dot(rx, ry, depth > 0.45 ? WHITE : C[6], 0.85);
      if (depth > 0.5) p.px(rx - 1, ry, C[5]);
    }
  }

  // Stripping sparks & embers streaming off the shell into the wake (seamless loop)
  cycle(t, D, 18, S + 31, (r) => r.range(0.18, 0.34), (age, life, r) => {
    const u = age / life;
    const y0 = r.range(-6.5, 6.5);
    const x0 = r.range(-4, 6);
    const speed = r.range(95, 165);
    const x = x0 - speed * age;
    const y = y0 + r.range(-18, 18) * age + Math.sin(u * TAU + r.range(0, TAU)) * 1.4;
    if (x < -58 || Math.abs(y) > 16) return;
    const len = 2 + 4 * (1 - u);
    const col = u < 0.25 ? WHITE : u < 0.55 ? C[6] : u < 0.8 ? C[4] : C[2];
    const alpha = smooth(0, 0.12, u) * (1 - smooth(0.55, 1, u));
    p.line(x, y, x + len, y, col, alpha);
    if (u < 0.5) p.glow(x, y, 4, C[5], 0.24 * (1 - u));
  });

  // Fine trailing micro-motes
  cycle(t, D, 12, S + 79, (r) => r.range(0.24, 0.42), (age, life, r) => {
    const u = age / life;
    const x = r.range(-12, -2) - r.range(70, 125) * age;
    const y = r.range(-9, 9) + r.range(-14, 14) * age;
    if (x < -60 || Math.abs(y) > 17) return;
    p.dot(x, y, u < 0.4 ? C[6] : C[4], 1 - u);
  });
}
