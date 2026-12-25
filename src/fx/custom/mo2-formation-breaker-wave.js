import { PAL, fit, cycle, smooth, clamp, sparkle, TAU, WHITE } from "../../core/index.js";

const D = 0.8;

export const meta = {
  name: "Mo2 Formation Breaker Giant Wave",
  desc: "Towering cyan-steel crescent sword wave engineered to stretch cleanly across full battlefield height with wind streaks and sparkling crest.",
  tags: ["mo2", "slash", "wave", "knight", "loop"],
  size: [160, 320],
  origin: [88, 160],
  duration: D,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.cyber,
    seed: 1,
  },
};

// Local coords: x in [-88..71], y in [-160..159]
// Full-height sweeping crescent blade from y = -142 to +142, tapering smoothly with zero hard top/bottom cuts
export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const S = o.seed;
  const phase = (t / D) * TAU;
  const pulse = 0.9 + 0.1 * Math.sin(phase * 2);

  // Soft vertical luminous glow spine along the crescent curve (kept safely away from canvas edges)
  for (let k = -4; k <= 4; k++) {
    const v = k / 4;
    const gy = v * 108;
    const gx = 32 - v * v * 46;
    const falloff = 1 - Math.abs(v) * 0.55;
    p.glow(gx, gy, 24 * falloff + 8, C[4], 0.28 * falloff * pulse);
  }

  // 1) Main towering cyan-steel crescent sword wave + trailing echo crescent
  // Drawn row-by-row over exact active x-spans so it runs in ~1.5 ms/frame!
  for (let y = -144; y <= 144; y++) {
    const v = y / 142;
    const av = Math.abs(v);
    if (av > 1) continue;

    const env = Math.pow(1 - av * av, 0.62);
    const tipFade = smooth(1, 0.76, av);
    const sy1 = Math.sin(y * 0.055 - phase * 2);
    const sy2 = Math.sin(y * 0.14 + phase * 2);
    const ripple = sy1 * 1.1 + sy2 * 0.45;
    const leadX = 48 - v * v * 68 + ripple * env;
    const thick = (40 + 5 * Math.sin(y * 0.08 - phase * 2)) * env;

    // Echo crescent behind the main wave
    if (av < 0.96) {
      const eEnv = Math.pow(1 - (y / 136) * (y / 136), 0.72);
      const eLead = 12 - (y / 136) * (y / 136) * 44 + Math.sin(v * 7 - phase * 2) * 2.0 * eEnv;
      const eThick = 15 * eEnv;
      const ex0 = Math.max(-80, Math.floor(eLead - eThick));
      const ex1 = Math.min(30, Math.ceil(eLead));
      for (let x = ex0; x <= ex1; x++) {
        const u = (eLead - x) / Math.max(1, eThick);
        if (u < 0 || u > 1) continue;
        p.dot(x, y, u < 0.22 ? C[5] : u < 0.58 ? C[3] : C[1], (1 - u * 0.85) * tipFade * 0.75);
      }
    }

    // Main crescent wave
    const cutWave =
      Math.sin(y * 0.13 - phase * 2) * 0.14 +
      Math.sin(y * 0.31 + phase * 3) * 0.09 +
      Math.cos(y * 0.07 - phase) * 0.07;
    const tailLimit = clamp(0.96 - Math.abs(cutWave) * (0.45 + 0.55 * av), 0.55, 1.0);
    const x0 = Math.max(-76, Math.floor(leadX - thick * tailLimit));
    const x1 = Math.min(62, Math.ceil(leadX + 1));

    for (let x = x0; x <= x1; x++) {
      const dx = leadX - x;
      if (dx < -1.1) continue;
      const u = dx / Math.max(1, thick);
      if (u > tailLimit) continue;

      const shear =
        Math.sin(y * 0.17 + x * 0.09 - phase * 2) * 0.6 +
        Math.sin(y * 0.37 - x * 0.06 + phase * 3) * 0.4;
      const tailFade = u < 0.52 ? 1 : clamp((tailLimit - u) / Math.max(0.08, tailLimit - 0.52));
      const alpha = tipFade * tailFade;

      if (dx < 2.6 && av < 0.94) {
        p.dot(x, y, WHITE, alpha);
        if ((y & 1) === 0) p.light(x, y, WHITE, 0.34 * tipFade);
      } else if (u < 0.18 || (shear > 0.62 && u < 0.56)) {
        p.dot(x, y, C[6], alpha);
        if ((y & 1) === 0) p.light(x, y, C[6], 0.22 * tipFade);
      } else if (u < 0.40) {
        p.dot(x, y, shear > 0.1 ? C[5] : C[4], alpha);
      } else if (u < 0.66) {
        p.dot(x, y, shear > 0.22 ? C[4] : C[3], alpha);
      } else if (u < 0.85) {
        p.dot(x, y, C[2], alpha);
      } else {
        p.dot(x, y, C[1], alpha);
      }
    }
  }

  // 3) Luminous crest sparkles riding along the razor edge
  for (let i = 0; i < 5; i++) {
    const u = ((t / D) + i / 5) % 1;
    const v = -0.78 + u * 1.56;
    const sy = v * 136;
    const sx = 47 - v * v * 68;
    const k = Math.sin(u * Math.PI);
    sparkle(p, sx, sy, 4.5 * k + 1.5, WHITE, C[5], 0.48 * k);
  }

  // 4) High-velocity horizontal wind ribbons & trailing cyan sparks peeling off the wave
  cycle(t, D, 28, S + 37, (r) => r.range(0.18, 0.4), (age, life, r) => {
    const u = age / life;
    const v = r.range(-0.88, 0.88);
    const y0 = v * 138;
    const x0 = 44 - v * v * 66 - r.range(2, 18);
    const spd = r.range(120, 240);
    const x = x0 - spd * age;
    const y = y0 + r.range(-8, 8) * age;
    if (x < -78 || Math.abs(y) > 148) return;
    const L = r.range(7, 20) * (1 - u * 0.45);
    const alpha = smooth(0, 0.15, u) * (1 - smooth(0.55, 1, u));
    const col = u < 0.3 ? WHITE : u < 0.6 ? C[6] : C[4];
    p.line(x, y, Math.min(x0, x + L), y, col, alpha);
    if (u < 0.45) p.glow(x, y, 4, C[5], 0.22 * (1 - u));
  });

  // Fine trailing electric star-specks
  cycle(t, D, 22, S + 83, (r) => r.range(0.25, 0.55), (age, life, r) => {
    const u = age / life;
    const v = r.range(-0.92, 0.92);
    const y = v * 140 + Math.sin(u * TAU + r.range(0, TAU)) * 3;
    const x = 34 - v * v * 64 - r.range(10, 82) * u;
    if (x < -80 || Math.abs(y) > 150) return;
    const a = smooth(0, 0.12, u) * (1 - smooth(0.6, 1, u));
    p.dot(x, y, u < 0.35 ? WHITE : C[5], a);
  });
}
