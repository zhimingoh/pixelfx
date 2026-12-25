import { PAL, fit, cycle, smooth, clamp, hex, mix, sparkle, TAU, WHITE } from "../../core/index.js";

const D = 1.0;

export const meta = {
  name: "Mo2 Bronze Wall Wave",
  desc: "Heavy bronze-and-stone bastion shield wave pushing right across the lane with carved crest glow and churning ground dust wake.",
  tags: ["mo2", "earth", "shield", "wave", "loop"],
  size: [128, 176],
  origin: [64, 112],
  duration: D,
  loop: true,
  fps: 24,
  bg: "ground",
  options: {
    palette: PAL.earth,
    accent: PAL.gold,
    seed: 1,
  },
};

// Local coords: x in [-64..63], y in [-112..63], ground line around y = 0 (feet/base extends to +24 in 2.5D)
export function drawBack(p, t, o) {
  const C = fit(o.palette, 7);
  const G = fit(o.accent ?? PAL.gold, 8);
  const S = o.seed;
  const phase = (t / D) * TAU;
  const shakeX = Math.sin(phase * 4) * 0.9;
  const DUST_DARK = mix(C[2], hex("#4d443c"), 0.5);
  const DUST_MID = mix(C[4], hex("#8b7b66"), 0.5);

  // Heavy ground contact shadow beneath the advancing bronze bastion
  p.ellipse(shakeX + 2, 16, 36, 18, C[0], (d) => 0.48 * (1 - d * d));
  p.glow(shakeX + 12, -26, 42, G[4], 0.18 + 0.06 * Math.sin(phase * 2));

  // Trailing churning dust & displaced earth cloud rolling behind the wall (left side)
  cycle(t, D, 20, S + 13, (r) => r.range(0.45, 0.8), (age, life, r) => {
    const u = age / life;
    const x0 = r.range(-16, 8);
    const y0 = r.range(-48, 22);
    const x = x0 - r.range(24, 44) * u;
    const y = y0 - r.range(4, 14) * u + Math.sin(u * TAU + r.range(0, TAU)) * 2;
    if (x < -56 || y < -96 || y > 46) return;
    const rad = (4.5 + u * 6.5) * (1 - smooth(0.65, 1, u) * 0.4);
    const fade = smooth(0, 0.18, u) * (1 - smooth(0.55, 1, u));
    p.disc(x, y, rad, DUST_DARK, 0.38 * fade);
    p.disc(x - 1, y - 2, rad * 0.65, DUST_MID, 0.28 * fade);
  });
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7);
  const G = fit(o.accent ?? PAL.gold, 8);
  const S = o.seed;
  const phase = (t / D) * TAU;
  const shakeX = Math.sin(phase * 4) * 0.9;
  const shakeY = Math.cos(phase * 8) * 0.6;
  const runePulse = 0.72 + 0.28 * Math.sin(phase * 2);
  const DUST_HI = mix(C[5], hex("#c4b294"), 0.45);
  const DUST_MID = mix(C[3], hex("#7c6d58"), 0.5);

  // 1) Towering curved Bronze & Stone Bastion Shield Wall
  // Spans y: [-88..+22], front arched bastion face pushing right up to x = +30
  p.shade(-30, -92, 36, 28, (x, y, out) => {
    const lx = x - shakeX;
    const ly = y - shakeY;
    // Vertical normalized coordinate v in [-1 (top crest) .. +1 (bottom base)]
    const v = (ly + 34) / 56;
    if (Math.abs(v) > 1.04) return;

    // Arched shield front curve (bulges forward at center, sweeps back cleanly at top & bottom)
    const arch = Math.sqrt(Math.max(0, 1 - v * v * 0.88));
    // Crenellated battlement notches along top & bottom edges
    const notch = Math.abs(v) > 0.78 ? (Math.sin(v * 24) > 0 ? 2.5 : -1.5) : 0;
    const frontX = 12 + arch * 18 + notch;
    const thickness = 18 + arch * 12;
    const backX = frontX - thickness;

    if (lx > frontX + 1.4 || lx < backX - 1.4) return;
    if (Math.abs(v) > 0.99 || lx > frontX || lx < backX) {
      // Thick crisp dark bronze-stone outline so silhouette reads boldly without additive
      out.c = C[0];
      return;
    }

    const depth = (frontX - lx) / thickness; // 0 at leading bronze rim, 1 at trailing stone back

    // Beveled leading edge armor trim (0..0.18)
    if (depth < 0.16) {
      const shimmer = Math.sin(ly * 0.14 - phase * 2);
      out.c = shimmer > 0.55 ? G[6] : depth < 0.08 ? G[5] : C[6];
      if (shimmer > 0.65) out.k = 0.2;
      return;
    }

    // Carved ancient geometric rune channel running vertically down the shield face (depth 0.24..0.52)
    const inMidBand = Math.abs(v) < 0.74;
    const chevron = Math.abs(((ly + 120) % 24) - 12) / 12; // diamond fret pattern
    const runeLine =
      inMidBand &&
      ((Math.abs(depth - 0.34) < 0.06) ||
        (Math.abs(depth - (0.28 + chevron * 0.22)) < 0.048 && Math.abs(v) < 0.66) ||
        (Math.abs(ly + 34) < 3.2 && depth < 0.62));

    if (runeLine) {
      const wave = Math.sin(ly * 0.09 - phase * 2) * 0.5 + 0.5;
      out.c = wave > 0.6 ? G[7] : wave > 0.25 ? G[5] : G[4];
      out.l = G[5];
      out.k = 0.22 + 0.22 * wave * runePulse;
      return;
    }

    // Heavy stone-and-bronze masonry blocks with top-left directional bevel lighting
    const blockY = Math.floor((ly + 96) / 18);
    const seamY = ((ly + 96) % 18) < 1.3;
    const seamX = Math.abs(depth - 0.62) < 0.04;
    if (seamY || seamX) {
      out.c = C[1];
      return;
    }

    // Faceted bronze face vs darker shadowed rear stone bulk
    if (depth < 0.62) {
      const lit = v < -0.25 ? 1 : v > 0.45 ? -1 : 0;
      const idx = clamp(4 + lit + (blockY % 2 === 0 ? 0 : -1), 2, 6);
      out.c = C[idx];
    } else if (depth < 0.86) {
      out.c = C[2];
    } else {
      out.c = C[1];
    }
  });

  // 2) Central bronze emblem boss & bright crest highlight
  const cy = -34 + shakeY;
  const cx = 20 + shakeX;
  p.poly(
    [[cx + 7, cy], [cx, cy - 11], [cx - 7, cy], [cx, cy + 11]],
    (x, y) => {
      const d = Math.abs(x - cx) / 7 + Math.abs(y - cy) / 11;
      if (d > 0.85) return C[0];
      if (d < 0.38) return G[7];
      return y < cy ? G[5] : G[3];
    }
  );
  sparkle(p, cx + 1, cy, 4.5 + 1.5 * Math.sin(phase * 2), WHITE, G[5], 0.42 * runePulse);
  p.glow(cx, cy, 18, G[5], 0.34 * runePulse);

  // 3) Forward shockwave pressure arcs riding right in front of the pushing wall
  for (let i = 0; i < 3; i++) {
    const u = ((t / D) + i / 3) % 1;
    const pushX = shakeX + 26 + u * 18;
    const alpha = smooth(0, 0.2, u) * (1 - smooth(0.45, 1, u));
    for (let k = -10; k <= 10; k++) {
      const v = k / 10;
      const py = -34 + v * 52;
      const px = pushX - v * v * 12;
      if (px > 54) continue;
      p.dot(px, py, u < 0.4 ? G[6] : C[6], alpha * (1 - Math.abs(v) * 0.45));
    }
  }

  // 4) Plowing ground dust wave & flying rubble grit kicking up at the bottom leading edge
  cycle(t, D, 18, S + 47, (r) => r.range(0.32, 0.58), (age, life, r) => {
    const u = age / life;
    const x = 18 + shakeX - r.range(16, 46) * u + r.range(-4, 12);
    const y = 16 + r.range(-8, 12) - r.range(6, 22) * u;
    if (x < -54 || x > 54 || y > 46) return;
    const rad = (3.5 + u * 5.2) * (1 - smooth(0.65, 1, u) * 0.45);
    const fade = smooth(0, 0.16, u) * (1 - smooth(0.55, 1, u));
    p.disc(x, y, rad, DUST_MID, 0.42 * fade);
    p.disc(x + 1, y - 1.5, rad * 0.62, DUST_HI, 0.34 * fade);
  });

  // Crisp bouncing stone pebbles / grit kicked up along the floor
  cycle(t, D, 20, S + 89, (r) => r.range(0.28, 0.56), (age, life, r) => {
    const u = age / life;
    const vx = r.range(-55, 35);
    const vy = -r.range(38, 86);
    const x = 16 + r.range(-8, 10) + vx * age;
    const y = 18 + r.range(-6, 8) + vy * age + 180 * age * age;
    if (Math.abs(x) > 56 || y < -80 || y > 44) return;
    const fade = 1 - smooth(0.65, 1, u);
    const col = r.chance(0.28) ? G[5] : r.chance(0.5) ? C[5] : C[3];
    p.dot(x, y, col, fade);
    if (r.chance(0.45)) p.dot(x + 1, y, C[1], fade * 0.85);
  });
}
