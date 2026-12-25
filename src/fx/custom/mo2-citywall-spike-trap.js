import {
  Particles, Bits, Lights, P, B, Rng, PAL, fit, sparkle, clamp, smooth, seg, ease, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Ground Spike Trap Eruption",
  desc: "Cluster of razor steel or molten ground spikes snaps up from cracked floor tiles with dust puffs and metallic glints.",
  tags: ["mo2", "trap", "wall", "spikes", "one-shot"],
  size: [96, 80],
  origin: [48, 56],
  duration: 0.85,
  loop: false,
  fps: 24,
  bg: "ground",
  options: {
    palette: PAL.metal,
    seed: 9,
  },
};

const D = 0.85;
const SY = 0.65;
const ERUPT = 0.10;
const RETRACT = 0.64;

// Faceted pixel-art metallic/molten spike with sharp left-lit / right-shaded planes & dark 1px outline
function drawSpike(p, bx, by, h, w, lean, C, { back, hot, glint }) {
  if (h < 1.5) return;
  const tx = bx + lean, ty = by - h;
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L, hw = w * 0.5;
  const bl = [bx - nx * hw, by - ny * hw];
  const br = [bx + nx * hw, by + ny * hw];
  const mid = [bx + nx * hw * 0.08, by + ny * hw * 0.08];

  const dim = back ? 1 : 0;
  const colRight = hot ? C[6] : C[Math.max(1, 3 - dim)];
  const colLeft = hot ? WHITE : C[Math.max(2, 6 - dim)];
  const colRimL = hot ? WHITE : C[Math.max(3, 7 - dim)];
  const colRimR = C[0];

  // Crisp 1px dark outer silhouette behind both sides for useAdditive=false readability
  p.poly([[bl[0] - nx, bl[1] - ny], [tx, ty - 1], [br[0] + nx, br[1] + ny]], C[0], 0.95);
  // Shaded right facet & sunlit left facet
  p.poly([mid, [tx, ty], br], colRight, 1);
  p.poly([bl, [tx, ty], mid], colLeft, 1);
  // Sharp left bevel highlight + center ridge + dark right edge
  p.line(bl[0], bl[1], tx, ty, colRimL, 1);
  p.line(mid[0], mid[1], tx, ty, hot ? WHITE : C[Math.max(2, 5 - dim)], 0.9);
  p.line(br[0], br[1], tx, ty, colRimR, 0.95);
  // Base shadow socket grounding the spike into the floor crack
  p.line(bl[0], bl[1] + 1, br[0], br[1] + 1, C[0], 0.9);

  // Travelling metallic specular sheen sweeping up the blade
  if (glint >= 0 && glint <= 1) {
    const gx = bx + dx * glint, gy = by + dy * glint;
    const gw = hw * (1 - glint) * 0.9;
    p.line(gx - nx * gw, gy - ny * gw, gx + nx * gw * 0.4, gy + ny * gw * 0.4, WHITE, 1);
    p.glow(gx, gy, 5, C[7], 0.45);
  }
  p.px(tx, ty, WHITE);
}

export function create(o) {
  const C = fit(o.palette, 8);
  const R = new Rng(o.seed);
  const ps = new Particles({
    rng: R,
    ground: () => 12,
    sparks: [WHITE, C[7], C[5], C[3]],
    haze: C[4],
  });
  const bits = new Bits({ ground: () => 12 });
  const lights = new Lights();

  // 7 clustered spikes (back row + hero center + front splayed flanks)
  const spikes = [
    { bx: -14, by: -6, h: 28, w: 8, lean: -7, delay: 0.02, back: true },
    { bx: 0, by: -8, h: 34, w: 9, lean: 1, delay: 0.01, back: true },
    { bx: 15, by: -5, h: 26, w: 8, lean: 8, delay: 0.03, back: true },
    { bx: -21, by: 2, h: 24, w: 8, lean: -10, delay: 0.03, back: false },
    { bx: -8, by: 5, h: 36, w: 10, lean: -4, delay: 0.01, back: false },
    { bx: 9, by: 4, h: 34, w: 10, lean: 5, delay: 0.015, back: false },
    { bx: 0, by: 7, h: 46, w: 12, lean: 0, delay: 0.0, back: false, hero: true },
    { bx: 22, by: 2, h: 23, w: 7.5, lean: 10, delay: 0.04, back: false },
  ];

  // Floor fissure cracks around the trap pit
  const cracks = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + R.range(-0.2, 0.2);
    const len = R.range(22, 34);
    return [
      [Math.cos(a) * 8, Math.sin(a) * 8 * SY],
      [Math.cos(a + 0.14) * len * 0.55, Math.sin(a + 0.14) * len * 0.55 * SY],
      [Math.cos(a) * len, Math.sin(a) * len * SY],
    ];
  });

  let t = 0;
  let erupted = false;
  let warned = false;

  return {
    update(dt) {
      t += dt;

      // Phase 1 (0.00..0.10s): Warning crack dust & glint
      if (!warned && t >= 0.02) {
        warned = true;
        lights.add(0, 0, 22, C[6], 0.4, 0.1);
        for (let i = 0; i < 6; i++) {
          const g = R.range(0, TAU);
          ps.spawn(P.DUST, Math.cos(g) * 14, Math.sin(g) * 14 * SY, Math.cos(g) * 18, -R.range(8, 22), 0.28, C[4], 2.2);
        }
      }

      // Phase 2 (0.10s): Violent spike eruption!
      if (!erupted && t >= ERUPT) {
        erupted = true;
        lights.add(0, -16, 44, C[6], 0.72, 0.24);
        lights.add(0, -24, 24, WHITE, 0.65, 0.12);
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI / 2 + R.range(-1.1, 1.1), sp = R.range(45, 130);
          ps.spawn(P.SPARK, R.range(-16, 16), R.range(-4, 6), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.34));
        }
        for (let i = 0; i < 10; i++) {
          bits.add({
            kind: B.CHUNK, x: R.range(-18, 18), y: R.range(-2, 6),
            vx: R.range(-48, 48), vy: -R.range(38, 95),
            g: 0.9, drag: 0.5, bounce: 0.25, life: R.range(0.28, 0.46),
            a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1.4, 2.5), c: C[R.int(2, 5)],
          });
        }
        for (let i = 0; i < 8; i++) {
          const s = R.sign();
          ps.spawn(P.DUST, s * R.range(6, 22), R.range(-2, 6), s * R.range(18, 42), -R.range(6, 20), R.range(0.28, 0.46), C[4], R.range(2.4, 3.8));
        }
      }

      ps.update(dt);
      bits.update(dt);
      lights.update(dt);

      // Strictly empty end frame at t >= D - 0.02
      if (t >= D - 0.03) {
        ps.list.length = 0;
        bits.list.length = 0;
        lights.list.length = 0;
      }
    },

    draw(p) {
      if (t >= D - 0.02) return;

      const pitOpen = ease.outQuad(seg(t, -0.01, ERUPT + 0.06));
      const pitShut = 1 - ease.inQuad(seg(t, RETRACT + 0.06, D - 0.04));
      const pit = clamp(pitOpen * pitShut);

      // Cracked ground trap pit ellipse in top-down perspective
      if (pit > 0.02) {
        const rx = 28 * pit, ry = 18 * pit * SY;
        p.ellipse(0, 4, rx, ry, (d) => (d < 0.72 ? C[0] : C[2]), 0.92 * pit);
        p.ellipse(0, 4, rx + 2, ry + 1.5, (d) => (d > 0.85 ? C[3] : 0), 0.75 * pit);
        for (const cr of cracks) {
          const pts = cr.map(([x, y]) => [x * pit, 4 + y * pit]);
          p.polyline(pts, t < ERUPT + 0.06 ? C[6] : C[1], 0.9 * pit);
        }
      }

      // Warning shimmer glint at center before eruption
      if (t < ERUPT + 0.04) {
        const k = Math.sin(clamp(t / (ERUPT + 0.04)) * Math.PI);
        sparkle(p, 0, 2, 7 * k, WHITE, C[6], 0.6 * k);
      }

      // Draw spikes: back row first, then foreground cluster
      const shudder = t >= 0.24 && t < 0.42 ? (Math.floor(t * 48) % 2 ? 0.8 : -0.8) : 0;
      for (const pass of [true, false]) {
        for (const sp of spikes) {
          if (sp.back !== pass) continue;
          const t0 = ERUPT + sp.delay;
          if (t < t0) continue;
          const up = ease.outBack(seg(t, t0, t0 + 0.11), 1.65);
          const down = 1 - ease.inCubic(seg(t, RETRACT - sp.delay * 0.4, D - 0.06));
          const k = clamp(up * down);
          if (k <= 0.02) continue;

          const hot = t - t0 < 0.055;
          const glint = (t - (0.30 + sp.delay * 2)) / 0.18;
          drawSpike(p, sp.bx + shudder, sp.by + 2, sp.h * k, sp.w, sp.lean * k, C, {
            back: sp.back,
            hot,
            glint: glint >= 0 && glint <= 1 ? glint : -1,
          });
        }
      }

      // Hero tip star glint right after full snap-out
      if (t >= ERUPT + 0.08 && t < ERUPT + 0.32) {
        const k = Math.sin(clamp((t - (ERUPT + 0.08)) / 0.24) * Math.PI);
        sparkle(p, 0, -37, 8.5 * k, WHITE, C[6], 0.65 * k);
      }

      bits.draw(p);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
