import {
  PAL, fit, cycle, sparkle, clamp, smooth, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Starburst Dual-Blade Slash",
  desc: "Razor-sharp starlight crescent blade wave streaking right with diamond star trails; recolorable for Light (PAL.holy) and Dark (PAL.arcane) combo hits.",
  tags: ["mo2", "slash", "starburst", "projectile", "loop"],
  size: [144, 128],
  origin: [72, 64],
  duration: 0.5,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.holy,
    seed: 140,
  },
};

const D = 0.5;

// Draw a 4-point diamond star glint
function diamondStar(p, x, y, r, C, alpha) {
  if (r < 0.7 || alpha <= 0.05) return;
  const R = Math.round(r);
  for (let i = -R; i <= R; i++) {
    const k = 1 - Math.abs(i) / (R + 0.5);
    p.dot(x + i, y, k > 0.55 ? WHITE : C[5], alpha * k);
    p.dot(x, y + i, k > 0.55 ? WHITE : C[5], alpha * k);
  }
  if (R >= 2) {
    p.dot(x - 1, y - 1, C[6], alpha * 0.85);
    p.dot(x + 1, y - 1, C[6], alpha * 0.85);
    p.dot(x - 1, y + 1, C[6], alpha * 0.85);
    p.dot(x + 1, y + 1, C[6], alpha * 0.85);
  }
  p.px(x, y, WHITE);
  p.glow(x, y, r * 2.4, C[5], 0.35 * alpha);
}

// Swept crescent energy blade wave facing right (+x)
function drawCrescent(p, cx, rx, ry, maxW, C, ph, secondary) {
  const pulse = Math.sin(ph * TAU * 2);
  const x0 = cx - rx - 6, x1 = cx + rx + 6;
  const y0 = -ry - 6, y1 = ry + 6;
  const span = 2.15; // radians half-span around 0 (facing right)

  p.shade(x0, y0, x1, y1, (x, y, out) => {
    const lx = (x - cx) / rx;
    const ly = y / ry;
    const r = Math.hypot(lx, ly);
    if (r > 1.03 || r < 0.25) return;
    const a = Math.atan2(ly, lx);
    const aa = Math.abs(a);
    if (aa > span * 0.5) return;

    const u = 1 - aa / (span * 0.5); // 1 at nose, 0 at tips
    // Smooth sleek taper along the trailing edge
    const flutter = 0.025 * Math.sin(a * 5 - ph * TAU * 2);
    const thickness = (maxW / rx) * Math.pow(u, 0.8) + flutter * u;
    const outerR = 1.0 + 0.015 * pulse * u;
    const q = (outerR - r) / Math.max(0.02, thickness);
    if (q < 0 || q > 1) return;

    // Fine energy wisps peeling off the trailing edge
    if (q > 0.74) {
      const streak = Math.sin(y * 0.7 + ph * TAU * 2) * 0.5 + 0.5;
      if (q > 0.74 + streak * 0.26) return;
    }

    if (secondary) {
      out.c = q < 0.28 ? C[6] : q < 0.6 ? C[4] : C[2];
      out.a = Math.min(1, u * 1.4) * (1 - q * 0.45);
      return;
    }

    // Main razor crescent: pure white-hot leading bevel, stepped 4-tone body, dark rim at rear
    if (q < 0.16 && u > 0.22) {
      out.c = WHITE;
      out.l = C[6];
      out.k = 0.45;
    } else if (q < 0.36) {
      out.c = C[6];
      out.l = C[5];
      out.k = 0.25;
    } else if (q < 0.62) {
      out.c = C[4];
    } else if (q < 0.84) {
      out.c = C[3];
    } else {
      out.c = C[1];
    }
    out.a = clamp(u * 2.2) * (q > 0.85 ? 0.8 : 1);
  });
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const ph = (t / D) % 1;
  const jitter = Math.sin(ph * TAU * 2) * 1.4;

  // Ambient directional blade glow
  p.glow(12, 0, 56, C[4], 0.32);
  p.glow(36, 0, 28, C[6], 0.35);

  // Horizontal high-speed energy ribbons peeling leftward off the crescent
  cycle(t, D, 28, o.seed + 11, (r) => r.range(0.2, 0.38), (age, life, r) => {
    const q = age / life;
    const ang = r.range(-0.95, 0.95);
    const sx = -8 + Math.cos(ang) * 52;
    const sy = Math.sin(ang) * 50;
    const travel = q * r.range(48, 86);
    const x1 = sx - travel;
    const len = r.range(14, 30) * (1 - q * 0.45);
    if (x1 - len < -69 || x1 > 64) return;
    const a = smooth(0, 0.14, q) * (1 - smooth(0.55, 1, q));
    p.line(x1 - len, sy, x1, sy, (u) => (u > 0.72 ? C[6] : u > 0.35 ? C[4] : C[2]), a * 0.92);
  });

  // Secondary echo crescent slightly behind the primary wave
  drawCrescent(p, -22 + jitter * 0.7, 48, 46, 12, C, ph, true);

  // Primary razor starlight crescent wave
  drawCrescent(p, -4 + jitter, 58, 54, 24, C, ph, false);

  // Crisp leading-edge highlight glints riding up/down the blade spine
  for (let i = 0; i < 3; i++) {
    const u = ((ph * 2 + i / 3) % 1) * 2 - 1; // -1..1
    const a = u * 0.95;
    const x = -4 + jitter + Math.cos(a) * 57;
    const y = Math.sin(a) * 53;
    const k = 1 - Math.abs(u);
    sparkle(p, x, y, 2.5 + 4.5 * k, WHITE, C[5], 0.55 * k);
  }

  // Nose hero starburst glint
  const nosePulse = 0.75 + 0.25 * Math.sin(ph * TAU * 4);
  diamondStar(p, 53 + jitter, 0, 6.0 * nosePulse, C, 0.95);

  // Trailing diamond stars spinning/streaming leftward behind the blade
  cycle(t, D, 20, o.seed + 31, (r) => r.range(0.24, 0.44), (age, life, r) => {
    const q = age / life;
    const ang = r.range(-0.98, 0.98);
    const sx = -8 + Math.cos(ang) * 48;
    const sy = Math.sin(ang) * 50;
    const x = sx - q * r.range(42, 76);
    const y = sy + Math.sin(q * TAU + ang * 3) * 2.5;
    if (x < -66 || Math.abs(y) > 58) return;
    const fade = smooth(0, 0.14, q) * (1 - smooth(0.58, 1, q));
    const sz = r.range(1.8, 4.0) * (1 - q * 0.42);
    diamondStar(p, x, y, sz, C, fade);
  });
}
