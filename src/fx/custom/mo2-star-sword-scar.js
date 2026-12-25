import { PAL, fit, cycle, smooth, clamp, sparkle, TAU, WHITE } from "../../core/index.js";

const D = 1.6;

export const meta = {
  name: "Mo2 Star Sword Scar Mark",
  desc: "Luminous glowing star-cross sword scar etched onto an enemy target, pulsing with crisp metallic glints and drifting star motes.",
  tags: ["mo2", "assassin", "mark", "debuff", "loop"],
  size: [96, 96],
  origin: [48, 48],
  duration: D,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.gold,
    seed: 1,
  },
};

// Draw one crisp curved etched sword-scar incision rotated by `ang`
function drawScarBlade(p, ang, len, maxW, C, breathe, sweepPos) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const B = Math.ceil(len + 6);

  p.shade(-B, -B, B, B, (x, y, out) => {
    // Rotate into scar local frame (lx along scar, ly perpendicular)
    const lx = x * ca + y * sa;
    const ly = -x * sa + y * ca;
    const u = lx / len; // -1..+1
    const au = Math.abs(u);
    if (au > 1) return;

    // Slight razor-blade curve for authentic sword-slash character
    const curve = (1 - u * u) * 2.2;
    const dy = Math.abs(ly - curve);
    const halfW = maxW * Math.pow(1 - au, 1.35) * (0.9 + 0.1 * breathe);
    if (dy > halfW + 1.1) return;

    // Crisp dark gold outer etched border for readability on any enemy sprite
    if (dy > halfW) {
      out.c = C[1];
      out.a = smooth(1, 0.72, au) * 0.9;
      return;
    }

    const v = dy / Math.max(0.4, halfW); // 0 center slit, 1 edge
    // Traveling metallic glint sweeping along the scar
    const glint = Math.max(0, 1 - Math.abs(u - sweepPos) / 0.24);

    if (v < 0.34 || glint > 0.65) {
      out.c = WHITE;
      out.k = 0.28 + 0.22 * glint;
    } else if (v < 0.62 || glint > 0.25) {
      out.c = C[6];
      out.k = 0.18;
    } else if (v < 0.84) {
      out.c = C[5];
    } else {
      out.c = C[3];
    }
  });
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const S = o.seed;
  const phase = (t / D) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(phase);
  // Central 4-point star flares sharply every 0.8s (twice per 1.6s loop!)
  const starPulse = Math.pow(0.5 + 0.5 * Math.cos(phase * 2), 2.6);

  // Subtle etched ring halo around the mark (keeps focal point tight, never muddy)
  const rRing = 18 + 1.5 * breathe;
  p.glow(0, 0, 26, C[4], 0.26 + 0.18 * starPulse);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU + phase * 0.5;
    // 4 clean broken quadrant arcs
    const q = ((i % 16) / 16);
    if (q < 0.2 || q > 0.8) continue;
    p.dot(Math.cos(a) * rRing, Math.sin(a) * rRing, C[4], 0.45 + 0.25 * breathe);
  }

  // Traveling glint positions along the two crossed sword scars
  const sweep1 = -1.3 + (((t / D) * 2) % 1) * 2.6;
  const sweep2 = -1.3 + (((t / D) * 2 + 0.5) % 1) * 2.6;

  // Dual crossed razor sword scars (+42 deg and -42 deg)
  drawScarBlade(p, 0.74, 33, 3.6, C, breathe, sweep1);
  drawScarBlade(p, -0.74, 33, 3.6, C, breathe, sweep2);

  // Crisp central 4-point star flare (pulsing every 0.8s)
  const armH = 9 + 13 * starPulse;
  const armV = 11 + 15 * starPulse;
  // Horizontal & Vertical star needles
  p.line(-armH, 0, armH, 0, (u) => (Math.abs(u - 0.5) < 0.22 ? WHITE : C[6]), 0.72 + 0.28 * starPulse);
  p.line(0, -armV, 0, armV, (u) => (Math.abs(u - 0.5) < 0.22 ? WHITE : C[6]), 0.72 + 0.28 * starPulse);
  // Diamond star core
  const cr = 3.2 + 2.4 * starPulse;
  p.poly(
    [[0, -cr], [cr, 0], [0, cr], [-cr, 0]],
    (x, y) => {
      const d = (Math.abs(x) + Math.abs(y)) / cr;
      return d < 0.55 ? WHITE : C[6];
    }
  );
  sparkle(p, 0, 0, 5 + 6 * starPulse, WHITE, C[5], 0.45 + 0.35 * starPulse);
  p.glow(0, 0, 12 + 8 * starPulse, WHITE, 0.22 + 0.3 * starPulse);

  // Tip metallic glints winking at the 4 ends of the X-scar
  for (let i = 0; i < 4; i++) {
    const ang = (i % 2 === 0 ? 0.74 : -0.74) + (i >= 2 ? Math.PI : 0);
    const k = Math.pow(0.5 + 0.5 * Math.sin(phase * 2 + i * 1.57), 3);
    if (k > 0.25) {
      const tx = Math.cos(ang) * 28;
      const ty = Math.sin(ang) * 28;
      sparkle(p, tx, ty, 2.5 * k + 1, WHITE, C[5], 0.35 * k);
    }
  }

  // Fine drifting golden star-dust motes peeling off the scar (seamless loop)
  cycle(t, D, 14, S + 43, (r) => r.range(0.55, 1.05), (age, life, r) => {
    const u = age / life;
    const ang = r.range(0, TAU);
    const rad0 = r.range(5, 18);
    const x = Math.cos(ang) * (rad0 + u * 15) + Math.sin(u * TAU + ang) * 2;
    const y = Math.sin(ang) * (rad0 + u * 15) - u * 10;
    if (Math.abs(x) > 41 || Math.abs(y) > 41) return;
    const a = smooth(0, 0.18, u) * (1 - smooth(0.6, 1, u));
    const col = u < 0.35 ? WHITE : u < 0.7 ? C[6] : C[4];
    p.dot(x, y, col, a);
    if (u < 0.5 && r.chance(0.4)) p.glow(x, y, 3.5, C[5], 0.24 * a);
  });
}
