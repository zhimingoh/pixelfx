import { Particles, Lights, P, Rng, PAL, fit, band, flare, sparkle, clamp, smooth, ease, TAU, WHITE } from "../../core/index.js";

const D = 1.2;
const HIT = 0.35;
const SQUASH = 0.65;
const START_X = -52;
const START_Y = -158;

export const meta = {
  name: "Mo2 Falling Star Kill",
  desc: "Blazing starlight blade plummets diagonally from above and detonates on impact in a crisp 4-point star cross burst and ground shockwave.",
  tags: ["mo2", "assassin", "star", "impact", "one-shot"],
  size: [192, 224],
  origin: [96, 176],
  duration: D,
  loop: false,
  fps: 24,
  bg: "ground",
  options: {
    palette: PAL.holy,
    seed: 1,
  },
};

function starPos(tt) {
  const q = clamp(tt / HIT);
  const e = q * (0.22 + 0.78 * q);
  return [START_X * (1 - e), START_Y * (1 - e), q];
}

// Tapered 4-point star cross arm helper
function drawStarArm(p, cx, cy, dx, dy, len, maxW, C, alpha, hot) {
  if (len < 1.5 || alpha <= 0.02) return;
  const nx = -dy, ny = dx;
  const tipX = cx + dx * len, tipY = cy + dy * len;
  const midX = cx + dx * len * 0.22, midY = cy + dy * len * 0.22;
  const polyOuter = [
    [cx + nx * maxW * 0.55, cy + ny * maxW * 0.55],
    [midX + nx * maxW, midY + ny * maxW],
    [tipX, tipY],
    [midX - nx * maxW, midY - ny * maxW],
    [cx - nx * maxW * 0.55, cy - ny * maxW * 0.55],
  ];
  p.poly(polyOuter, hot ? C[6] : C[4], alpha);
  const wIn = maxW * 0.52;
  const polyInner = [
    [cx + nx * wIn * 0.5, cy + ny * wIn * 0.5],
    [midX + nx * wIn, midY + ny * wIn],
    [cx + dx * len * 0.85, cy + dy * len * 0.85],
    [midX - nx * wIn, midY - ny * wIn],
    [cx - nx * wIn * 0.5, cy - ny * wIn * 0.5],
  ];
  p.poly(polyInner, hot ? WHITE : C[6], alpha);
  p.line(cx, cy, tipX, tipY, WHITE, alpha);
}

export function create(o) {
  const C = fit(o.palette, 8);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 18, sparks: [WHITE, C[6], C[5], C[3]] });
  const lights = new Lights();

  let t = 0;
  let impacted = false;

  // Direction unit vector of the plummeting starlight blade
  const dist0 = Math.hypot(START_X, START_Y);
  const dirX = -START_X / dist0;
  const dirY = -START_Y / dist0;
  const perpX = -dirY;
  const perpY = dirX;

  return {
    update(dt) {
      t += dt;

      // Phase 1: Falling starlight blade sheds crisp star-sparks along trajectory (0.00 - 0.35s)
      if (t < HIT) {
        const [bx, by] = starPos(t);
        if (R.chance(dt * 48)) {
          ps.spawn(
            P.STAR,
            bx + R.range(-4, 4),
            by + R.range(-4, 4),
            R.range(-18, 18),
            R.range(-24, 6),
            R.range(0.18, 0.38),
            R.pick([WHITE, C[6], C[5]]),
            R.range(0.6, 1.6)
          );
        }
      }

      // Exact impact burst at t = 0.35s
      if (!impacted && t >= HIT) {
        impacted = true;
        lights.add(0, -6, 68, WHITE, 1.0, 0.14);
        lights.add(0, -4, 78, C[5], 0.85, 0.42);
        lights.add(0, 0, 58, C[4], 0.48, 0.65);

        // Explosive golden star sparks radiating outward & upward
        for (let i = 0; i < 34; i++) {
          const a = R.range(-Math.PI * 0.96, -0.04) + R.range(-0.35, 0.35);
          const sp = R.range(75, 240);
          ps.spawn(
            P.SPARK,
            R.range(-4, 4),
            -R.range(1, 8),
            Math.cos(a) * sp,
            Math.sin(a) * sp * 0.85,
            R.range(0.22, 0.56)
          );
        }
        // Drifting luminous star motes lingering until ~1.08s
        for (let i = 0; i < 20; i++) {
          const a = R.range(0, TAU);
          const rad = R.range(8, 38);
          ps.spawn(
            P.STAR,
            Math.cos(a) * rad,
            Math.sin(a) * rad * SQUASH - R.range(4, 24),
            Math.cos(a) * R.range(12, 34),
            -R.range(14, 48),
            R.range(0.32, 0.68),
            R.pick([WHITE, C[6], C[5]]),
            R.range(0.7, 1.9)
          );
        }
      }

      ps.update(dt);
      // Strictly keep particles inside 192x224 canvas and clear before t = D
      for (let i = ps.list.length - 1; i >= 0; i--) {
        const q = ps.list[i];
        if (Math.abs(q.x) > 88 || q.y < -168 || q.y > 40 || t > D - 0.04) {
          ps.list.splice(i, 1);
        }
      }
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= D - 0.01) return;

      // Phase 1 (0.00 - 0.35s): Ground target reticle & glowing cross telegraph at (0, 0)
      if (t < HIT) {
        const q = clamp(t / HIT);
        const r = 24 - 16 * ease.inQuad(q);
        const a = smooth(0, 0.12, q);
        for (let i = 0; i < 64; i++) {
          const ang = (i / 64) * TAU;
          if (i % 4 === 0) continue;
          p.dot(Math.cos(ang) * r, Math.sin(ang) * r * SQUASH, q > 0.72 ? WHITE : C[5], a * 0.8);
        }
        const arm = 7 + 5 * (1 - q);
        p.line(-arm, 0, arm, 0, C[6], a);
        p.line(0, -arm * SQUASH, 0, arm * SQUASH, C[6], a);
        p.glow(0, 0, 22, C[5], 0.32 * q);
      }

      // Phase 2-3 (0.35 - 1.05s): Ground shockwave far half + cooling impact star-scar
      if (t >= HIT) {
        const dtHit = t - HIT;
        const uRing = dtHit / 0.42;
        if (uRing < 1) {
          const r1 = 10 + 54 * ease.outCubic(uRing);
          band(
            p,
            0,
            0,
            r1,
            SQUASH,
            Math.max(1, 3.2 * (1 - uRing)),
            1.1 - uRing,
            [C[3], C[5], C[6], WHITE],
            (g) => Math.sin(g) < 0,
            uRing < 0.22
          );
        }
        const uRing2 = (dtHit - 0.06) / 0.48;
        if (uRing2 > 0 && uRing2 < 1) {
          const r2 = 8 + 46 * ease.outCubic(uRing2);
          band(
            p,
            0,
            0,
            r2,
            SQUASH,
            Math.max(1, 2 * (1 - uRing2)),
            0.9 - uRing2 * 0.9,
            [C[2], C[4], C[5], C[6]],
            (g) => Math.sin(g) < 0,
            false
          );
        }

        // Cooling golden ground scar cross
        const scarFade = 1 - smooth(0.18, 0.68, dtHit);
        if (scarFade > 0.02) {
          const sLen = 28 * (0.85 + 0.15 * ease.outCubic(clamp(dtHit / 0.12)));
          p.line(-sLen, 0, sLen, 0, scarFade > 0.55 ? C[6] : C[4], scarFade);
          p.line(0, -sLen * SQUASH, 0, sLen * SQUASH, scarFade > 0.55 ? C[6] : C[4], scarFade);
          p.line(-sLen * 0.65, -sLen * 0.42, sLen * 0.65, sLen * 0.42, C[4], scarFade * 0.75);
          p.line(-sLen * 0.65, sLen * 0.42, sLen * 0.65, -sLen * 0.42, C[4], scarFade * 0.75);
          p.glow(0, 0, 34, C[4], 0.28 * scarFade);
        }
      }
      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= D - 0.01) return;

      // Phase 1 (0.00 - 0.35s): Plummeting Starlight Rapier/Blade + long radiant trail
      if (t < HIT) {
        const [bx, by, q] = starPos(t);
        const tailLen = 36 + 52 * q;
        const steps = 22;
        for (let i = steps; i >= 1; i--) {
          const u = i / steps;
          const x0 = bx - dirX * tailLen * u;
          const y0 = by - dirY * tailLen * u;
          const x1 = bx - dirX * tailLen * ((i - 1) / steps);
          const y1 = by - dirY * tailLen * ((i - 1) / steps);
          if (y0 < -170 || Math.abs(x0) > 90) continue;
          const col = u < 0.2 ? WHITE : u < 0.45 ? C[6] : u < 0.72 ? C[5] : C[3];
          const a = 1 - u * 0.85;
          p.line(x0, y0, x1, y1, col, a);
          if (u < 0.55) {
            p.line(x0 + perpX, y0 + perpY, x1 + perpX, y1 + perpY, u < 0.25 ? C[6] : C[4], a * 0.85);
            p.line(x0 - perpX, y0 - perpY, x1 - perpX, y1 - perpY, u < 0.25 ? C[6] : C[4], a * 0.85);
          }
          if (i % 4 === 0) p.glow(x0, y0, 9 * (1 - u) + 3, C[5], 0.26 * (1 - u));
        }

        // Crisp starlight blade head + winged star crossguard
        const tipX = bx + dirX * 14, tipY = by + dirY * 14;
        const hiltX = bx - dirX * 12, hiltY = by - dirY * 12;
        p.poly(
          [
            [tipX, tipY],
            [hiltX + perpX * 4.5, hiltY + perpY * 4.5],
            [hiltX - dirX * 5, hiltY - dirY * 5],
            [hiltX - perpX * 4.5, hiltY - perpY * 4.5],
          ],
          (x, y) => {
            const d = Math.abs((x - bx) * perpX + (y - by) * perpY);
            return d < 1.6 ? WHITE : d < 3.0 ? C[6] : C[4];
          }
        );
        // Starlight crossguard wings
        p.line(hiltX - perpX * 9, hiltY - perpY * 9, hiltX + perpX * 9, hiltY + perpY * 9, C[6]);
        p.line(hiltX - perpX * 6, hiltY - perpY * 6, hiltX + perpX * 6, hiltY + perpY * 6, WHITE);
        sparkle(p, hiltX, hiltY, 6 + 3 * q, WHITE, C[5], 0.55);
        p.glow(bx, by, 18, C[5], 0.52);
        p.glow(tipX, tipY, 8, WHITE, 0.45);
      }

      // Phase 2-3 (0.35 - 1.20s): Blazing 4-point Star Cross Detonation + Ground Shockwave Near Half
      if (t >= HIT) {
        const dtHit = t - HIT;

        // Near half of ground shockwave rings
        const uRing = dtHit / 0.42;
        if (uRing < 1) {
          const r1 = 10 + 54 * ease.outCubic(uRing);
          band(
            p,
            0,
            0,
            r1,
            SQUASH,
            Math.max(1, 3.4 * (1 - uRing)),
            1.15 - uRing,
            [C[3], C[5], C[6], WHITE],
            (g) => Math.sin(g) >= 0,
            uRing < 0.22
          );
          p.glow(0, 0, r1 * 0.65, C[4], 0.24 * (1 - uRing));
        }

        // Giant 4-point Star Cross Slash Burst (0.35 - 0.65s)
        const uBurst = dtHit / 0.34;
        if (uBurst < 1) {
          const grow = ease.outExpo(clamp(dtHit / 0.06));
          const fade = 1 - smooth(0.28, 1.0, uBurst);
          const hot = dtHit < 0.14;
          const hLen = (68 * grow) * (1 - uBurst * 0.22);
          const vUp = (118 * grow) * (1 - uBurst * 0.25);
          const vDn = (34 * grow) * (1 - uBurst * 0.25);
          const wMain = (8.5 * (1 - uBurst * 0.72));

          // Horizontal & Vertical razor star-cross arms
          drawStarArm(p, 0, -2, 1, 0, hLen, wMain, C, fade, hot);
          drawStarArm(p, 0, -2, -1, 0, hLen, wMain, C, fade, hot);
          drawStarArm(p, 0, -2, 0, -1, vUp, wMain * 1.15, C, fade, hot);
          drawStarArm(p, 0, -2, 0, 1, vDn, wMain * 0.85, C, fade, hot);

          // Crisp diagonal secondary star rays
          const dLen = 42 * grow * (1 - uBurst * 0.35);
          const dw = 4.2 * (1 - uBurst * 0.75);
          const invS2 = 0.7071;
          drawStarArm(p, 0, -2, invS2, -invS2, dLen, dw, C, fade * 0.85, hot);
          drawStarArm(p, 0, -2, -invS2, -invS2, dLen, dw, C, fade * 0.85, hot);
          drawStarArm(p, 0, -2, invS2, invS2 * 0.7, dLen * 0.65, dw * 0.8, C, fade * 0.85, hot);
          drawStarArm(p, 0, -2, -invS2, invS2 * 0.7, dLen * 0.65, dw * 0.8, C, fade * 0.85, hot);
        }

        // Hero flash & 8-ray impact flare
        if (dtHit < 0.10) {
          const fk = 1 - dtHit / 0.10;
          p.circle(0, -2, 14 * fk + 3, WHITE);
        }
        if (dtHit < 0.26) {
          const fk = 1 - dtHit / 0.26;
          flare(p, 0, -2, 48 * Math.pow(fk, 1.3), fk, C);
        }
      }

      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
