import {
  PAL, fit, cycle, sparkle, smooth, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Demon Hunter Target Mark",
  desc: "Spinning crimson-violet hunter reticle with four inward-locking arrowheads and a pulsing demonic eye core over the marked enemy.",
  tags: ["mo2", "archer", "mark", "debuff", "loop"],
  size: [80, 80],
  origin: [40, 40],
  duration: 1.6,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.blood,
    seed: 197,
  },
};

const D = 1.6;

// Draw an inward-pointing razor arrowhead at angle `a` and radial distance `dist`
function arrowhead(p, a, dist, C, hot) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const nx = -sa, ny = ca;
  // Tip points inward toward center
  const tipX = ca * dist, tipY = sa * dist;
  const baseX = ca * (dist + 11), baseY = sa * (dist + 11);
  const wingL = [ca * (dist + 9) + nx * 5.2, sa * (dist + 9) + ny * 5.2];
  const wingR = [ca * (dist + 9) - nx * 5.2, sa * (dist + 9) - ny * 5.2];
  const notch = [ca * (dist + 6.5), sa * (dist + 6.5)];
  const outer = [
    [tipX - ca * 1.2, tipY - sa * 1.2],
    [wingL[0] + nx * 1.2 + ca * 1.0, wingL[1] + ny * 1.2 + sa * 1.0],
    [baseX + ca * 0.8, baseY + sa * 0.8],
    [wingR[0] - nx * 1.2 + ca * 1.0, wingR[1] - ny * 1.2 + sa * 1.0],
  ];
  const body = [[tipX, tipY], wingL, notch, wingR];
  p.poly(outer, C[0], 0.95);
  p.poly(body, hot ? C[5] : C[4], 1);
  p.line(tipX, tipY, notch[0], notch[1], hot ? WHITE : C[6]);
  p.px(tipX, tipY, WHITE);
  p.glow(tipX, tipY, 7, C[4], hot ? 0.55 : 0.35);
}

// Pulsing demonic eye core centered at (0, 0)
function demonEye(p, C, ph) {
  const pulse = 0.5 + 0.5 * Math.sin(ph * TAU * 4);
  const flash = Math.pow(Math.max(0, Math.sin(ph * TAU * 4)), 6);
  const rx = 8.5, ry = 5.2 + pulse * 1.1;

  // Eye almond silhouette via per-pixel shade
  p.shade(-11, -9, 11, 9, (x, y, out) => {
    const ux = Math.abs(x) / rx;
    if (ux > 1) return;
    const h = ry * Math.pow(1 - ux * ux, 0.85);
    const ay = Math.abs(y);
    if (ay > h + 1.1) return;
    if (ay > h) {
      out.c = C[0];
      return;
    }
    const r = Math.hypot(x / 3.4, y / 3.6);
    if (Math.abs(x) < 1.1 && ay < h * 0.82) {
      // Dark vertical demonic slit pupil with hot-white center glint
      out.c = ay < 1.3 && flash > 0.35 ? WHITE : C[0];
      return;
    }
    if (r < 1.05) {
      out.c = flash > 0.4 ? WHITE : C[6];
      out.l = C[5];
      out.k = 0.45;
    } else if (ay < h * 0.55) {
      out.c = C[4];
    } else {
      out.c = C[2];
    }
  });
  p.glow(0, 0, 14, C[4], 0.36 + 0.25 * flash);
  if (flash > 0.35) sparkle(p, 0, 0, 3 + 3.5 * flash, WHITE, C[5], 0.55 * flash);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7);
  const ph = (t / D) % 1;
  // Quarter turn per loop = exact 4-fold symmetry wrap with zero seam!
  const spin = ph * (TAU / 4);
  const breathe = 0.5 - 0.5 * Math.cos(ph * TAU * 2); // 0..1..0 twice a loop
  const lockPulse = Math.pow(breathe, 2);

  // Subtle dark contrast backing glow
  p.glow(0, 0, 34, C[3], 0.22 + 0.1 * lockPulse);

  // Outer segmented reticle ring (4 crisp curved arcs with gaps for arrowheads)
  const rOut = 26 - lockPulse * 2.2;
  for (let i = 0; i < 4; i++) {
    const aStart = spin + i * (Math.PI / 2) + 0.26;
    const aEnd = spin + (i + 1) * (Math.PI / 2) - 0.26;
    p.arc(0, 0, rOut + 1.2, 3.2, aStart, aEnd, C[0], 0.9);
    p.arc(0, 0, rOut + 0.4, 1.8, aStart + 0.04, aEnd - 0.04, (u) => {
      const mid = Math.sin(u * Math.PI);
      return mid > 0.85 && lockPulse > 0.65 ? WHITE : mid > 0.4 ? C[5] : C[3];
    }, 1);
  }

  // Counter-rotating inner precision diamond ring
  const rIn = 14.5 + breathe * 1.2;
  const pts = [0, 1, 2, 3].map((k) => {
    const a = -spin + k * (Math.PI / 2) + Math.PI / 4;
    return [Math.cos(a) * rIn, Math.sin(a) * rIn];
  });
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % 4];
    p.line(ax, ay, bx, by, (u) => (Math.abs(u - 0.5) > 0.35 ? C[6] : C[3]), 0.9);
  }
  for (const [vx, vy] of pts) {
    p.px(vx, vy, WHITE);
    p.glow(vx, vy, 5, C[5], 0.3);
  }

  // Four inward-locking sharp arrowheads breathing inward on lock pulse
  const arrowDist = 20.5 - lockPulse * 4.2;
  for (let i = 0; i < 4; i++) {
    const a = spin + i * (Math.PI / 2);
    arrowhead(p, a, arrowDist, C, lockPulse > 0.7);
  }

  // Orbiting hunter lock motes
  cycle(t, D, 10, o.seed + 7, (r) => r.range(0.55, 0.85), (age, life, r) => {
    const q = age / life;
    const a = r.range(0, TAU) + q * 1.6;
    const rad = r.range(29, 34) * (1 - q * 0.35);
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    const fade = smooth(0, 0.2, q) * (1 - smooth(0.65, 1, q));
    p.dot(x, y, q > 0.5 ? C[6] : C[4], fade);
    p.glow(x, y, 4, C[4], 0.25 * fade);
  });

  // Central demonic eye lock-on core
  demonEye(p, C, ph);
}
