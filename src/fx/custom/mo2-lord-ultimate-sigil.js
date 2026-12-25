import {
  Particles, Lights, P, PF, Rng, PAL, fit, sparkle, clamp, smooth, seg, ease, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Lord PVP Ultimate Sigil Burst",
  desc: "Majestic lord emblem sigil slams onto the PVP target with converging light shafts, concentric shockwave rings, and soaring energy sparks; recolorable for all 13 Lord skins.",
  tags: ["mo2", "lord", "pvp", "ultimate", "aoe", "one-shot"],
  size: [224, 224],
  origin: [112, 124],
  duration: 1.1,
  loop: false,
  fps: 24,
  bg: "ground",
  options: {
    palette: PAL.ice,
    seed: 118,
  },
};

const D = 1.1;
const SY = 0.65;
const HIT = 0.12;
const FADE_START = 0.48;
const R_SIGIL = 62;

// 1px elliptical ring split into far/near halves
function ellipRing(p, rx, ry, colFn, alpha, far) {
  if (rx < 1 || alpha <= 0.02) return;
  const steps = Math.max(48, Math.ceil(rx * 5.2));
  for (let i = 0; i < steps; i++) {
    const g = (i / steps) * TAU;
    if (far !== undefined && (Math.sin(g) < 0) !== far) continue;
    const c = typeof colFn === "function" ? colFn(g) : colFn;
    if (c) p.dot(Math.cos(g) * rx, Math.sin(g) * ry, c, alpha);
  }
}

// Majestic 8-pointed Royal Lord star-crest sigil projected onto the floor
function drawLordSigil(p, r, spin, C, alpha, hot, far) {
  if (r < 4 || alpha <= 0.02) return;
  const keep = (y) => (far ? y < 0 : y >= 0);

  // Outer & inner concentric sigil rings
  ellipRing(p, r, r * SY, (g) => (hot ? WHITE : Math.sin(g * 4 - spin * 2) > 0.4 ? C[6] : C[4]), alpha, far);
  ellipRing(p, r * 0.78, r * 0.78 * SY, hot ? C[7] : C[5], alpha * 0.9, far);
  ellipRing(p, r * 0.34, r * 0.34 * SY, hot ? WHITE : C[6], alpha * 0.95, far);

  // 2 interlaced rotated squares forming an 8-point royal emblem star
  for (let sq = 0; sq < 2; sq++) {
    const baseA = spin + sq * (Math.PI / 4);
    const pts = [0, 1, 2, 3].map((k) => {
      const a = baseA + (k * TAU) / 4;
      return [Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78 * SY];
    });
    for (let k = 0; k < 4; k++) {
      let [ax, ay] = pts[k], [bx, by] = pts[(k + 1) % 4];
      if ((ay < 0) !== (by < 0)) {
        const u = ay / (ay - by), mx = ax + (bx - ax) * u;
        if ((ay < 0) === far) { bx = mx; by = 0; } else { ax = mx; ay = 0; }
      } else if (!keep(ay)) continue;
      p.line(ax, ay, bx, by, hot ? WHITE : sq === 0 ? C[6] : C[4], alpha * 0.92);
    }
  }

  // 8 royal crown spikes radiating between inner and outer rings
  for (let i = 0; i < 8; i++) {
    const a = spin + (i / 8) * TAU;
    const x0 = Math.cos(a) * r * 0.8, y0 = Math.sin(a) * r * 0.8 * SY;
    const x1 = Math.cos(a) * r * 1.1, y1 = Math.sin(a) * r * 1.1 * SY;
    if ((y0 < 0) !== far) continue;
    p.line(x0, y0, x1, y1, hot ? WHITE : i % 2 === 0 ? C[7] : C[5], alpha);
    p.px(x1, y1, WHITE);
  }
}

// Towering translucent energy pillar with bright vertical filaments
function drawPillar(p, t, C) {
  if (t < HIT - 0.04 || t >= D - 0.05) return;
  const burst = ease.outExpo(seg(t, HIT - 0.02, HIT + 0.14));
  const shrink = 1 - ease.inCubic(seg(t, FADE_START, D - 0.08));
  const k = clamp(burst * shrink);
  if (k <= 0.02) return;

  const halfW = (26 * burst) * (0.28 + 0.72 * shrink);
  const topY = -114;
  const hot = t < HIT + 0.12;

  for (let y = topY; y <= 6; y++) {
    const hFade = smooth(topY, topY + 34, y) * (1 - smooth(-2, 7, y));
    if (hFade <= 0.01) continue;
    const w = Math.ceil(halfW * (1 + Math.max(0, (y - topY) / 140) * 0.18));
    for (let x = -w; x <= w; x++) {
      const v = Math.abs(x) / Math.max(1, halfW);
      if (v >= 1) continue;
      const core = 1 - v * v;
      const col = hot && v < 0.55 ? WHITE : v < 0.3 ? C[7] : v < 0.65 ? C[5] : C[3];
      p.blend(x, y, col, core * 0.52 * k * hFade);
      if (v < 0.45 && (y & 1) === 0) p.light(x, y, C[4], core * 0.24 * k * hFade);
    }
  }

  // Sharp vertical energy filaments racing upward inside the pillar
  for (let i = -2; i <= 2; i++) {
    const fx = i * halfW * 0.34;
    const pulse = 0.55 + 0.45 * Math.sin(t * 28 + i * 2.1);
    p.line(fx, topY + 12, fx, 2, (u) => (u > 0.7 ? WHITE : C[6]), 0.78 * k * pulse);
  }
}

export function create(o) {
  const C = fit(o.palette, 8);
  const R = new Rng(o.seed);
  const ps = new Particles({
    rng: R,
    ground: () => 56,
    sparks: [WHITE, C[7], C[5], C[3]],
    haze: C[4],
  });
  const lights = new Lights();

  // Converging angled sky shafts slamming into (0, 0) during 0.00..0.24s
  const shafts = [
    { angle: -0.34, delay: 0.0 },
    { angle: -0.17, delay: 0.02 },
    { angle: 0.0, delay: 0.0 },
    { angle: 0.17, delay: 0.02 },
    { angle: 0.34, delay: 0.0 },
  ];

  // Soaring radial rune shards flung outward at HIT
  const shards = Array.from({ length: 16 }, (_, i) => {
    const g = (i / 16) * TAU + R.range(-0.12, 0.12);
    return {
      g,
      r0: R.range(14, 24),
      speed: R.range(68, 132),
      rise: R.range(36, 84),
      life: R.range(0.45, 0.78),
      sz: R.range(2.2, 4.2),
    };
  });

  // Drifting upward stardust motes during 0.35..1.05s
  const stardust = Array.from({ length: 24 }, () => ({
    x0: R.range(-56, 56),
    y0: R.range(-24, 34),
    t0: 0.25 + R.range(0, 0.34),
    life: R.range(0.32, 0.46),
    rise: R.range(36, 72),
    sway: R.range(2, 5),
    ph: R.range(0, TAU),
  }));

  let t = 0;
  let hitFired = false;

  return {
    update(dt) {
      t += dt;

      if (!hitFired && t >= HIT) {
        hitFired = true;
        lights.add(0, -16, 102, C[5], 0.9, 0.48);
        lights.add(0, -6, 52, WHITE, 0.85, 0.18);
        for (let i = 0; i < 32; i++) {
          const g = R.range(0, TAU);
          const sp = R.range(55, 165);
          ps.spawn(
            P.SPARK, Math.cos(g) * 10, Math.sin(g) * 10 * SY - 4,
            Math.cos(g) * sp, Math.sin(g) * sp * SY - R.range(45, 130),
            Math.min(R.range(0.24, 0.56), D - 0.12 - t),
          );
        }
        for (let i = 0; i < 14; i++) {
          const g = R.range(0, TAU);
          ps.spawn(
            P.STAR, Math.cos(g) * R.range(16, 48), Math.sin(g) * R.range(16, 48) * SY - R.range(8, 56),
            Math.cos(g) * 20, -R.range(28, 65),
            Math.min(R.range(0.28, 0.52), D - 0.1 - t),
            i % 2 ? WHITE : C[6], R.range(1.2, 2.4),
          );
        }
      }

      if (t > HIT + 0.05 && t < FADE_START + 0.12 && R.chance(0.45)) {
        const g = R.range(0, TAU), rad = R.range(12, 48);
        const rem = Math.max(0.06, D - 0.12 - t);
        ps.spawn(
          P.MOTE, Math.cos(g) * rad, Math.sin(g) * rad * SY - 4,
          Math.cos(g) * 18, -R.range(45, 105),
          Math.min(R.range(0.22, 0.42), rem),
          R.chance(0.4) ? WHITE : C[6], 1.1, 0, Math.sin(g) < 0 ? PF.BACK : 0,
        );
      }

      ps.update(dt);
      lights.update(dt);

      if (t >= D - 0.03) {
        ps.list.length = 0;
        lights.list.length = 0;
      }
    },

    drawBack(p) {
      if (t >= D - 0.02) return;
      const open = ease.outBack(seg(t, -0.02, HIT + 0.08), 1.4);
      const fade = 1 - smooth(FADE_START + 0.12, D - 0.05, t);
      const hot = t >= HIT - 0.02 && t < HIT + 0.1;
      const spin = t * 0.85;

      // Ground energy pool glow
      p.glow(0, 0, 84 * open, C[4], (0.28 + (hot ? 0.35 : 0)) * fade);
      // Far half of royal Lord sigil
      drawLordSigil(p, R_SIGIL * open, spin, C, fade * 0.95, hot, true);

      // Double concentric expanding shockwave rings (far half)
      if (t >= HIT) {
        for (const [dt0, dur, rMax, col] of [[0, 0.42, 98, C[6]], [0.07, 0.46, 86, C[4]]]) {
          const u = seg(t, HIT + dt0, HIT + dt0 + dur);
          if (u <= 0 || u >= 1) continue;
          const r = 16 + ease.outQuart(u) * (rMax - 16);
          const a = (1 - smooth(0.55, 1, u));
          ellipRing(p, r, r * SY, u < 0.25 ? WHITE : col, a, true);
        }
      }

      // Towering energy pillar behind foreground elements
      drawPillar(p, t, C);
      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= D - 0.02) return;
      const open = ease.outBack(seg(t, -0.02, HIT + 0.08), 1.4);
      const fade = 1 - smooth(FADE_START + 0.12, D - 0.05, t);
      const hot = t >= HIT - 0.02 && t < HIT + 0.1;
      const spin = t * 0.85;

      // Converging light shafts slamming onto the target during 0.00..0.28s
      if (t < 0.28) {
        for (const s of shafts) {
          const u = seg(t, s.delay, HIT + 0.04);
          const out = 1 - smooth(HIT + 0.02, 0.28, t);
          if (u <= 0 || out <= 0) continue;
          const len = 114;
          const startD = len * (1 - ease.outQuad(u));
          const sx = Math.sin(s.angle) * len, sy = -Math.cos(s.angle) * len;
          const ex = Math.sin(s.angle) * startD, ey = -Math.cos(s.angle) * startD;
          p.line(sx, sy, ex, ey, (v) => (v > 0.65 ? WHITE : C[6]), out);
          p.glowLine(sx, sy, ex, ey, 6, C[5], 0.38 * out);
        }
      }

      // Near half of royal Lord sigil
      drawLordSigil(p, R_SIGIL * open, spin, C, fade, hot, false);

      // Double concentric expanding shockwave rings (near half)
      if (t >= HIT) {
        for (const [dt0, dur, rMax, col] of [[0, 0.42, 98, C[7]], [0.07, 0.46, 86, C[5]]]) {
          const u = seg(t, HIT + dt0, HIT + dt0 + dur);
          if (u <= 0 || u >= 1) continue;
          const r = 16 + ease.outQuart(u) * (rMax - 16);
          const a = (1 - smooth(0.55, 1, u));
          ellipRing(p, r, r * SY, u < 0.22 ? WHITE : col, a, false);
          ellipRing(p, r - 2, (r - 2) * SY, C[4], a * 0.6, false);
        }
      }

      // Impact hero flash star at t = HIT
      if (t >= HIT - 0.02 && t < HIT + 0.26) {
        const k = 1 - clamp((t - HIT) / 0.26);
        sparkle(p, 0, -4, 24 * k, WHITE, C[6], 0.8 * k);
        p.circle(0, -2, 8 * k, WHITE, k);
      }

      // Flying radiant rune shards flung outward & upward at HIT
      if (t >= HIT) {
        for (const sh of shards) {
          const age = t - HIT;
          if (age > sh.life || t >= D - 0.04) continue;
          const u = age / sh.life;
          const rad = sh.r0 + ease.outCubic(u) * sh.speed * 0.65;
          const x = Math.cos(sh.g) * rad;
          const y = Math.sin(sh.g) * rad * SY - ease.outQuad(u) * sh.rise;
          if (Math.abs(x) > 106 || y < -118 || y > 92) continue;
          const a = 1 - smooth(0.55, 1, u);
          const sz = sh.sz * (1 - u * 0.4);
          // Diamond shard silhouette
          p.poly([[x, y - sz], [x + sz * 0.6, y], [x, y + sz], [x - sz * 0.6, y]], u < 0.25 ? WHITE : C[6], a);
          p.glow(x, y, 6, C[5], 0.3 * a);
        }
      }

      // Drifting ascending stardust during decay
      for (const st of stardust) {
        const age = t - st.t0;
        if (age < 0 || age > st.life || t >= D - 0.04) continue;
        const u = age / st.life;
        const x = st.x0 + Math.sin(u * TAU + st.ph) * st.sway;
        const y = st.y0 - ease.outQuad(u) * st.rise;
        if (Math.abs(x) > 106 || y < -118 || y > 92) continue;
        const a = Math.sin(u * Math.PI);
        if (a > 0.55) sparkle(p, x, y, 2.2 * a, WHITE, C[5], 0.35 * a);
        else p.dot(x, y, C[6], a);
      }

      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
