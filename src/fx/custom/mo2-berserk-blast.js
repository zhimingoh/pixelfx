import { Particles, Lights, P, Rng, PAL, fit, flare, sparkle, clamp, smooth, ease, noise, TAU, WHITE, mix, hex } from "../../core/index.js";

const D = 0.75;
const SQUASH = 0.78;
const AOE_R = 72;

export const meta = {
  name: "Mo2 Berserk AoE Blast",
  desc: "Top-down explosive blast with crisp outer AoE perimeter ring, white impact flash, billowing pixel fire core, and flying sparks.",
  tags: ["mo2", "explosion", "aoe", "berserk", "one-shot"],
  size: [192, 160],
  origin: [96, 80],
  duration: D,
  loop: false,
  fps: 24,
  bg: "ground",
  options: {
    palette: PAL.fire,
    seed: 1,
  },
};

export function create(o) {
  const C = fit(o.palette, 8);
  const R = new Rng(o.seed);
  const SMOKE_COL = mix(C[1], hex("#4a4452"), 0.55);
  const SMOKE_HI = mix(C[3], hex("#7c7282"), 0.5);

  const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[3]] });
  const lights = new Lights();

  // Impact light burst (expires well before D = 0.75s)
  lights.add(0, 0, 56, WHITE, 0.95, 0.12);
  lights.add(0, 0, 74, C[5], 0.75, 0.36);
  lights.add(0, 0, 64, C[3], 0.42, 0.56);

  // Radial flying sparks & hot shrapnel (all die before 0.68s)
  const sparks = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU + R.range(-0.1, 0.1);
    const sp = R.range(120, 260);
    const life = R.range(0.24, 0.54);
    sparks.push({
      a,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * SQUASH,
      delay: R.range(0.02, 0.09),
      life,
      len: R.range(3, 8),
      drag: R.range(3.2, 5.2),
      hot: R.chance(0.45),
    });
  }

  // Billowing fire/smoke puffs arranged in an explosive crown
  const puffs = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + R.range(-0.16, 0.16);
    const dist = R.range(16, 48);
    puffs.push({
      x: Math.cos(a) * dist,
      y: Math.sin(a) * dist * SQUASH,
      r0: R.range(6, 13),
      delay: R.range(0.06, 0.18),
      life: R.range(0.32, 0.50),
      phase: R.range(0, TAU),
    });
  }

  // Initial inner motes
  for (let i = 0; i < 24; i++) {
    const a = R.range(0, TAU);
    const sp = R.range(90, 210);
    ps.spawn(
      P.MOTE,
      Math.cos(a) * 6,
      Math.sin(a) * 6 * SQUASH,
      Math.cos(a) * sp,
      Math.sin(a) * sp * SQUASH,
      R.range(0.18, 0.42),
      R.pick([WHITE, C[6], C[5], C[4]]),
      R.range(0.7, 1.2)
    );
  }

  let t = 0;

  function drawPerimeter(p) {
    // 0.00-0.08s: crisp outer AoE perimeter ring snaps in; 0.30-0.58s: dashes & fades cleanly
    if (t >= 0.62) return;
    const appear = ease.outCubic(clamp(t / 0.07));
    const fade = 1 - smooth(0.28, 0.58, t);
    if (fade <= 0.01) return;

    const r = AOE_R * (0.86 + 0.14 * appear);
    const rx = r;
    const ry = r * SQUASH;
    const steps = 280;
    const dashBreak = smooth(0.26, 0.54, t);

    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU;
      // Break into clean tactical dashes as it decays
      if (dashBreak > 0.05) {
        const seg = (i % 16) / 16;
        if (seg > 1 - dashBreak * 0.72) continue;
      }
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      const flash = t < 0.09;
      const cOuter = flash ? WHITE : t < 0.24 ? C[6] : t < 0.4 ? C[5] : C[3];
      p.dot(x, y, cOuter, fade);
      // 1px dark rim outside for crisp silhouette on bright ground
      if (fade > 0.35) p.dot(x + Math.cos(a), y + Math.sin(a), C[1], fade * 0.7);
      // Inner subtle accent line
      if (i % 2 === 0 && t < 0.34) {
        p.dot(Math.cos(a) * (rx - 2.5), Math.sin(a) * (ry - 2.5 * SQUASH), C[4], fade * 0.55);
      }
    }

    // 4 cardinal range ticks on the perimeter
    if (t < 0.42) {
      const tk = 1 - smooth(0.18, 0.42, t);
      for (let k = 0; k < 4; k++) {
        const a = (k * TAU) / 4;
        const cx = Math.cos(a), sy = Math.sin(a);
        p.line(cx * (rx - 5), sy * (ry - 5 * SQUASH), cx * (rx + 2), sy * (ry + 2 * SQUASH), t < 0.1 ? WHITE : C[6], tk);
      }
    }

    // Inner rapid shockwave ring expanding to perimeter
    const uWave = clamp((t - 0.02) / 0.28);
    if (uWave > 0 && uWave < 1) {
      const wr = 10 + (AOE_R - 10) * ease.outCubic(uWave);
      const wa = 1 - uWave;
      for (let i = 0; i < 110; i++) {
        const a = (i / 110) * TAU;
        p.dot(Math.cos(a) * wr, Math.sin(a) * wr * SQUASH, uWave < 0.35 ? WHITE : C[5], wa);
      }
    }
  }

  return {
    update(dt) {
      t += dt;
      ps.update(dt);
      // Cull particles strictly inside canvas bounds
      for (let i = ps.list.length - 1; i >= 0; i--) {
        const q = ps.list[i];
        if (Math.abs(q.x) > 86 || Math.abs(q.y) > 70 || t > D - 0.03) ps.list.splice(i, 1);
      }
      lights.update(dt);
    },
    drawBack(p) {
      if (t >= D - 0.01) return;
      // Ground scorch / warm heat pool
      if (t < 0.56) {
        const k = smooth(0, 0.06, t) * (1 - smooth(0.24, 0.56, t));
        p.glow(0, 0, 56, C[3], 0.28 * k);
      }
      drawPerimeter(p);
    },
    draw(p) {
      if (t >= D - 0.01) return;

      // Phase 1-2: Billowing pixel fire/energy core (0.00 - 0.44s)
      if (t < 0.44) {
        const u = t / 0.44;
        const maxR = 14 + 44 * ease.outCubic(clamp(t / 0.26));
        const hollow = smooth(0.36, 0.96, u);
        const boil = Math.floor(t * 24);
        const rx = maxR, ry = maxR * SQUASH;
        p.shade(-rx - 4, -ry - 4, rx + 4, ry + 4, (x, y, out) => {
          const ex = x / rx, ey = y / ry;
          const d = Math.hypot(ex, ey);
          const a = Math.atan2(ey, ex);
          const edge = 1 + 0.16 * noise(a * 3.5 + boil * 0.6, o.seed + 5) + 0.08 * Math.cos(a * 7 + boil);
          if (d > edge) return;
          const v = d / edge;
          if (v < hollow * 0.94) return;

          const n = noise(x * 0.16 + boil * 0.5, y * 0.16 + o.seed) * 0.18;
          const w = v + n + u * 0.55;
          out.a = u < 0.6 ? 1 : clamp((1 - u) / 0.4);
          if (t < 0.08 && v < 0.65) {
            out.c = WHITE;
            out.k = 0.3;
          } else if (w < 0.36) {
            out.c = WHITE;
            out.k = 0.24 * (1 - u);
          } else if (w < 0.56) {
            out.c = C[6];
            out.k = 0.18 * (1 - u);
          } else if (w < 0.78) {
            out.c = C[5];
          } else if (w < 0.98) {
            out.c = C[4];
          } else if (w < 1.15) {
            out.c = C[3];
          } else {
            out.c = C[1];
          }
        });
      }

      // Phase 2-3: Translucent billowing smoke/ember ring puffs (0.06 - 0.68s)
      for (const pf of puffs) {
        const age = t - pf.delay;
        if (age <= 0 || age >= pf.life) continue;
        const u = age / pf.life;
        const spread = 0.65 + 0.55 * ease.outCubic(u);
        const px = pf.x * spread;
        const py = pf.y * spread - u * 7;
        const rad = pf.r0 * (0.65 + 0.7 * ease.outQuad(u)) * (1 - smooth(0.75, 1, u) * 0.35);
        const fade = smooth(0, 0.15, u) * (1 - smooth(0.5, 1, u));
        if (u < 0.38) {
          // Still fiery
          p.disc(px, py, rad, u < 0.18 ? C[5] : C[4], 0.42 * fade);
          p.disc(px - 1.5, py - 1.5, rad * 0.6, C[6], 0.35 * fade);
        } else {
          // Cools into soft translucent smoke
          p.disc(px, py, rad, SMOKE_COL, 0.34 * fade);
          p.disc(px - 1.5, py - 2, rad * 0.62, SMOKE_HI, 0.24 * fade);
        }
      }

      // Hero flash & 8-ray flare (0.00 - 0.18s)
      if (t < 0.08) {
        const fk = 1 - t / 0.08;
        p.ellipse(0, 0, 18 * fk + 4, 14 * fk + 3, WHITE);
      }
      if (t < 0.20) {
        const fk = 1 - t / 0.20;
        flare(p, 0, 0, 42 * Math.pow(fk, 1.3), fk, C);
      }

      // Flying radial sparks & streaks (all vanish before 0.65s)
      for (const sp of sparks) {
        const age = t - sp.delay;
        if (age <= 0 || age >= sp.life) continue;
        const u = age / sp.life;
        const f = (1 - Math.exp(-sp.drag * age)) / sp.drag;
        const x = sp.vx * f;
        const y = sp.vy * f;
        if (Math.abs(x) > 84 || Math.abs(y) > 68) continue;
        const e = Math.exp(-sp.drag * age);
        const vx = sp.vx * e, vy = sp.vy * e;
        const spd = Math.hypot(vx, vy) || 1;
        const L = sp.len * (0.4 + 0.6 * (1 - u));
        const col = u < 0.28 && sp.hot ? WHITE : u < 0.55 ? C[6] : u < 0.8 ? C[4] : C[2];
        const a = 1 - smooth(0.55, 1, u);
        p.line(x - (vx / spd) * L, y - (vy / spd) * L, x, y, col, a);
        if (u < 0.45) p.glow(x, y, 4, C[5], 0.25 * (1 - u));
      }

      // Crisp twinkles on impact rim
      if (t > 0.08 && t < 0.36) {
        const k = 1 - (t - 0.08) / 0.28;
        for (let i = 0; i < 4; i++) {
          const a = (i * TAU) / 4 + 0.6;
          sparkle(p, Math.cos(a) * 34, Math.sin(a) * 34 * SQUASH, 4.5 * k, WHITE, C[5], 0.4 * k);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
