import { Particles, Lights, P, Rng, PAL, fit, flare, sparkle, clamp, smooth, ease, TAU, WHITE } from "../../core/index.js";

const D = 2.0;
const T_APPEAR = 0.30;
const T_DROP = 1.10;
const T_HIT = 1.15;
const T_FADE = 1.60;

export const meta = {
  name: "Mo2 Conviction Blade Mark & Detonation",
  desc: "Dual light-and-dark judgment blade hovers above enemy, locks in, and detonates into a blazing violet-gold execution cross slash.",
  tags: ["mo2", "blade", "mark", "judgment", "one-shot"],
  size: [144, 160],
  origin: [72, 104],
  duration: D,
  loop: false,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.arcane,
    gold: PAL.holy,
    seed: 1,
  },
};

// Draw the dual light-and-dark Conviction Judgment Sword pointing straight down,
// anchored at its tip `(cx, tipY)` with height ~56px
function drawJudgmentSword(p, cx, tipY, C, G, alpha, charge, flash) {
  if (alpha <= 0.02) return;
  const guardY = tipY - 40;
  const pommelY = tipY - 54;

  // Dual-tone tapered sword blade (left half golden light, right half arcane violet dark)
  p.shade(cx - 10, guardY - 1, cx + 10, tipY + 2, (x, y, out) => {
    const dy = tipY - y; // 0 at blade tip, 40 at crossguard
    if (dy < 0 || dy > 40) return;
    const u = dy / 40; // 0 tip .. 1 guard
    const halfW = u < 0.22 ? (u / 0.22) * 4.8 : 4.8 + (u - 0.22) * 1.4;
    const dx = x - cx;
    const adx = Math.abs(dx);
    if (adx > halfW + 1.1) return;

    out.a = alpha;
    if (flash) {
      out.c = WHITE;
      out.k = 0.35;
      return;
    }
    if (adx > halfW) {
      // Crisp outer dark contour
      out.c = dx < 0 ? G[1] : C[1];
      return;
    }
    if (adx < 1.1) {
      // Blazing central fuller spine
      out.c = WHITE;
      out.k = 0.25 + 0.2 * charge;
      return;
    }
    // Left half = Holy Gold Light, Right half = Arcane Violet Shadow
    if (dx < 0) {
      out.c = adx < halfW * 0.55 ? G[6] : G[4];
      out.k = 0.16 * charge;
    } else {
      out.c = adx < halfW * 0.55 ? C[6] : C[4];
      out.k = 0.16 * charge;
    }
  });

  // Ornate winged light-and-dark crossguard
  const gw = 16;
  p.poly(
    [
      [cx - gw, guardY - 4],
      [cx - 6, guardY - 2],
      [cx, guardY - 6],
      [cx + 6, guardY - 2],
      [cx + gw, guardY - 4],
      [cx + 11, guardY + 3],
      [cx, guardY + 4],
      [cx - 11, guardY + 3],
    ],
    (x, y) => {
      if (flash) return WHITE;
      const dx = x - cx;
      if (Math.abs(dx) < 2.2) return WHITE;
      if (dx < 0) return y < guardY ? G[6] : G[4];
      return y < guardY ? C[6] : C[4];
    },
    alpha
  );

  // Hilt & glowing judgment pommel gem
  p.rect(cx - 1.5, pommelY + 2, 3, 10, flash ? WHITE : C[2], alpha);
  p.line(cx, pommelY + 2, cx, guardY - 4, flash ? WHITE : G[5], alpha);
  p.circle(cx, pommelY, 3.2, (d) => (d < 0.5 ? WHITE : G[5]), alpha);

  // Core gem glint at crossguard center
  sparkle(p, cx, guardY - 1, 3.5 + 3.5 * charge, WHITE, C[5], (0.38 + 0.32 * charge) * alpha);
}

// Draw a tapered execution cross-slash arm
function drawExecSlash(p, cx, cy, ang, len, maxW, ramp, alpha, hot) {
  if (len < 2 || alpha <= 0.02) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const B = Math.ceil(len + 6);
  p.shade(cx - B, cy - B, cx + B, cy + B, (x, y, out) => {
    const lx = (x - cx) * ca + (y - cy) * sa;
    const ly = -(x - cx) * sa + (y - cy) * ca;
    const u = lx / len; // -1..+1
    const au = Math.abs(u);
    if (au > 1) return;
    const halfW = maxW * Math.pow(1 - au, 1.25);
    const ady = Math.abs(ly);
    if (ady > halfW) return;
    const v = ady / Math.max(0.5, halfW);
    out.a = alpha * smooth(1, 0.65, au);
    if (hot || v < 0.34) {
      out.c = WHITE;
      out.k = 0.32 * alpha;
    } else if (v < 0.64) {
      out.c = ramp[6];
      out.k = 0.2 * alpha;
    } else if (v < 0.86) {
      out.c = ramp[5];
    } else {
      out.c = ramp[3];
    }
  });
}

export function create(o) {
  const C = fit(o.palette, 8);
  const G = fit(o.gold ?? PAL.holy, 8);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [WHITE, G[6], C[5], C[3]] });
  const lights = new Lights();

  let t = 0;
  let detonated = false;

  return {
    update(dt) {
      t += dt;

      // Phase 1 (0.00 - 0.30s): Converging charge motes forming the blade
      if (t < T_APPEAR && R.chance(dt * 42)) {
        const a = R.range(0, TAU);
        const rad = R.range(24, 42);
        const col = R.chance(0.5) ? G[6] : C[5];
        ps.spawn(
          P.MOTE,
          Math.cos(a) * rad,
          -46 + Math.sin(a) * rad * 0.7,
          -Math.cos(a) * rad * 3.2,
          -Math.sin(a) * rad * 2.2,
          0.22,
          col,
          0.75
        );
      }

      // Phase 2 (0.30 - 1.10s): Hovering charge sparks rising around the hovering blade
      if (t >= T_APPEAR && t < T_DROP && R.chance(dt * 24)) {
        const side = R.sign();
        ps.spawn(
          P.STAR,
          side * R.range(6, 22),
          R.range(-78, -22),
          side * R.range(-8, 12),
          -R.range(16, 40),
          R.range(0.28, 0.52),
          side < 0 ? G[6] : C[5],
          R.range(0.6, 1.4)
        );
      }

      // Phase 3 (t = 1.15s): Execution Cross-Slash Detonation!
      if (!detonated && t >= T_HIT) {
        detonated = true;
        lights.add(0, -6, 62, WHITE, 1.0, 0.14);
        lights.add(0, -4, 68, C[5], 0.85, 0.45);
        lights.add(0, -4, 54, G[5], 0.7, 0.38);

        for (let i = 0; i < 36; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(85, 220);
          ps.spawn(
            P.MOTE,
            R.range(-3, 3),
            -4 + R.range(-3, 3),
            Math.cos(a) * sp,
            Math.sin(a) * sp,
            R.range(0.24, 0.58),
            i % 2 === 0 ? G[6] : C[5],
            R.range(0.7, 1.2)
          );
        }
        for (let i = 0; i < 20; i++) {
          const a = R.range(0, TAU);
          const rad = R.range(8, 42);
          ps.spawn(
            P.STAR,
            Math.cos(a) * rad,
            -4 + Math.sin(a) * rad,
            Math.cos(a) * R.range(10, 32),
            Math.sin(a) * R.range(10, 32) - 18,
            R.range(0.35, 0.72),
            R.pick([WHITE, G[6], C[6], C[5]]),
            R.range(0.7, 1.8)
          );
        }
      }

      ps.update(dt);
      // Keep strictly inside 144x160 canvas (x in [-72..71], y in [-104..55]) and clear before D
      for (let i = ps.list.length - 1; i >= 0; i--) {
        const q = ps.list[i];
        if (Math.abs(q.x) > 66 || q.y < -98 || q.y > 49 || t > D - 0.04) {
          ps.list.splice(i, 1);
        }
      }
      lights.update(dt);
    },

    draw(p) {
      if (t >= D - 0.01) return;

      // ===== PHASE 1 (0.00-0.30s) & PHASE 2 (0.30-1.10s) & PLUNGE (1.10-1.15s) =====
      if (t < T_HIT + 0.12) {
        const appear = ease.outBack(clamp(t / T_APPEAR), 1.4);
        const charge = smooth(T_APPEAR, T_DROP, t);
        const plunge = clamp((t - T_DROP) / (T_HIT - T_DROP));

        // Vertical position of sword tip: settles to y = -26, trembles while charging, then plunges to y = +22!
        let tipY = -44 + 18 * appear;
        let vibX = 0;
        if (t >= T_APPEAR && t < T_DROP) {
          tipY = -26 + Math.sin((t - T_APPEAR) * 7) * 2.2;
          // Escalating charge tremor before execution drop
          const shakeAmp = smooth(0.72, T_DROP, t) * 2.2;
          vibX = Math.sin(t * 90) * shakeAmp;
        } else if (t >= T_DROP) {
          tipY = -26 + 48 * ease.inCubic(plunge);
        }

        // Rotating dual light-and-dark runic ring around the sword's crossguard (0.10 - 1.15s)
        if (t < T_HIT) {
          const ringA = smooth(0.08, T_APPEAR, t) * (1 - plunge * 0.7);
          const ryCenter = tipY - 40;
          const rRing = (16 + 4 * (1 - appear)) * (1 + 0.1 * Math.sin(t * 10));
          const rot = t * 3.8;
          for (let i = 0; i < 72; i++) {
            const a = (i / 72) * TAU + rot;
            const isLight = Math.cos(a - rot) < 0;
            if (i % 6 === 0) continue;
            const rx = vibX + Math.cos(a) * rRing;
            const ry = ryCenter + Math.sin(a) * rRing * 0.42;
            p.dot(rx, ry, isLight ? G[6] : C[5], ringA * (Math.sin(a) > 0 ? 0.95 : 0.55));
          }
          p.glow(vibX, ryCenter, 22, C[5], 0.25 * ringA);
          p.glow(vibX, ryCenter, 16, G[5], 0.22 * ringA);
        }

        // Vertical motion smear trail during the lightning plunge (1.10 - 1.24s)
        if (t >= T_DROP) {
          const trailA = 1 - smooth(T_HIT, T_HIT + 0.14, t);
          p.beam(0, -82, 0, Math.min(26, tipY), 10 * trailA, (u, v) =>
            v < 0.35 ? WHITE : u < 0.5 ? C[5] : G[5]
          , trailA);
          p.glowLine(0, -80, 0, Math.min(24, tipY), 12, C[5], 0.45 * trailA);
        }

        const bladeFade = t < T_HIT ? 0.25 + 0.75 * smooth(0, 0.16, t) : 1 - clamp((t - T_HIT) / 0.12);
        drawJudgmentSword(p, vibX, tipY, C, G, bladeFade, charge, t >= T_HIT);

        // Lock-on target reticle pulsing at (0, 0) beneath the hovering blade
        if (t < T_HIT) {
          const lockA = smooth(0.15, 0.4, t) * (0.45 + 0.45 * charge);
          const lr = 16 - 5 * charge;
          for (let i = 0; i < 48; i++) {
            const a = (i / 48) * TAU - t * 2.5;
            if (i % 4 === 0) continue;
            p.dot(Math.cos(a) * lr, Math.sin(a) * lr * 0.65, i % 2 === 0 ? G[5] : C[5], lockA);
          }
        }
      }

      // ===== PHASE 3 (1.15-1.60s) & PHASE 4 (1.60-2.00s): EXECUTION CROSS-SLASH DETONATION =====
      if (t >= T_HIT) {
        const dtHit = t - T_HIT;
        const uExp = dtHit / (D - T_HIT); // 0..1 across 0.85s

        // Expanding arcane-gold shockwave ring (stays strictly inside y <= 52)
        const uRing = dtHit / 0.42;
        if (uRing < 1) {
          const rr = 8 + 46 * ease.outCubic(uRing);
          const ra = 1 - uRing;
          p.ring(0, -4, rr, Math.max(1, 3 * (1 - uRing)), (v, a) =>
            uRing < 0.25 ? WHITE : Math.cos(a * 2) > 0 ? G[6] : C[5]
          , ra);
          p.glowRing(0, -4, rr, 6, C[4], 0.3 * ra);
        }

        // Giant Violet & Gold Execution Cross Slash + Vertical Judgment Pillar
        const slashFade = 1 - smooth(T_FADE - T_HIT, D - T_HIT - 0.04, dtHit);
        if (slashFade > 0.02) {
          const grow = ease.outExpo(clamp(dtHit / 0.07));
          const hot = dtHit < 0.10;
          const diagLen = 58 * grow * (1 - uExp * 0.18);
          const diagW = 7.5 * (1 - uExp * 0.65);

          // Left-to-right diagonal = Holy Gold; Right-to-left diagonal = Arcane Violet
          drawExecSlash(p, 0, -4, 0.76, diagLen, diagW, G, slashFade, hot);
          drawExecSlash(p, 0, -4, -0.76, diagLen, diagW, C, slashFade, hot);

          // Blazing vertical judgment pillar splitting the center
          const pillarFade = 1 - smooth(0.18, 0.56, dtHit);
          if (pillarFade > 0.02) {
            drawExecSlash(p, 0, -24, Math.PI / 2, 66 * grow, 6.2 * pillarFade, C, pillarFade, hot);
          }

          // Horizontal execution cut needle
          const horzFade = 1 - smooth(0.22, 0.62, dtHit);
          if (horzFade > 0.02) {
            drawExecSlash(p, 0, -4, 0, 56 * grow, 4.2 * horzFade, G, horzFade, hot);
          }
        }

        // White hero impact flash & 8-ray flare
        if (dtHit < 0.09) {
          const fk = 1 - dtHit / 0.09;
          p.circle(0, -4, 15 * fk + 3, WHITE);
        }
        if (dtHit < 0.28) {
          const fk = 1 - dtHit / 0.28;
          flare(p, 0, -4, 46 * Math.pow(fk, 1.3), fk, C);
          sparkle(p, 0, -4, 18 * fk, WHITE, G[5], 0.6 * fk);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
