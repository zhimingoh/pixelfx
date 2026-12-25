import {
  Particles, Lights, P, PF, Rng, PAL, fit, sparkle, clamp, smooth, seg, ease, rand, mix, hex, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Soul Reap Nightmare Domain",
  desc: "Crimson-violet spectral sword vortex churning on the battlefield floor with phantom blade slashes and rising soul wisps.",
  tags: ["mo2", "shadow", "blood", "aoe", "one-shot"],
  size: [224, 176],
  origin: [112, 96],
  duration: 1.5,
  loop: false,
  fps: 12,
  bg: "ground",
  options: {
    palette: PAL.blood,
    accent: PAL.shadow,
    seed: 190,
  },
};

const D = 1.5;
const SY = 0.68;
const R_MAX = 82;
const HIT = 0.58;
const COLLAPSE = 1.15;

// Draw a 1px elliptical ring in top-down perspective, split into far/near halves
function ellipRing(p, rx, ry, colFn, alpha, keep) {
  const steps = Math.max(48, Math.ceil(rx * 5.2));
  for (let i = 0; i < steps; i++) {
    const g = (i / steps) * TAU;
    if (keep && !keep(g)) continue;
    const c = typeof colFn === "function" ? colFn(g) : colFn;
    if (!c) continue;
    p.dot(Math.cos(g) * rx, Math.sin(g) * ry, c, alpha);
  }
}

// Draw a faceted spectral sword jutting up from a ground point
function drawSword(p, bx, by, len, w, lean, C, V, alpha, hot) {
  if (len < 2 || alpha <= 0.02) return;
  const tx = bx + lean, ty = by - len;
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const gx = bx + dx * 0.22, gy = by + dy * 0.22; // crossguard position
  const hw = w * 0.5;
  // Blade polygon (split left lit half & right dark half for crisp pixel contrast)
  const leftPoly = [
    [bx - nx * hw, by - ny * hw],
    [tx, ty],
    [bx, by],
  ];
  const rightPoly = [
    [bx, by],
    [tx, ty],
    [bx + nx * hw, by + ny * hw],
  ];
  p.poly(rightPoly, hot ? C[5] : V[3], alpha);
  p.poly(leftPoly, hot ? WHITE : C[5], alpha);
  // Dark outer outline & white spine ridge
  p.line(bx - nx * hw, by - ny * hw, tx, ty, hot ? WHITE : C[6], alpha);
  p.line(bx + nx * hw, by + ny * hw, tx, ty, V[1], alpha);
  p.line(bx, by, tx, ty, hot ? WHITE : C[6], alpha * 0.85);
  // Crossguard bar
  const gw = w * 1.35;
  p.line(gx - nx * gw, gy - ny * gw, gx + nx * gw, gy + ny * gw, hot ? WHITE : C[4], alpha);
  p.dot(tx, ty, WHITE, alpha);
}

// Curved spectral slash smear around the domain vortex
function vortexSlash(p, r, a0, span, width, spin, C, V, alpha, hot) {
  if (alpha <= 0.03 || width < 0.6) return;
  const rx = r, ry = r * SY;
  const B = rx + width + 4, By = ry + width + 4;
  p.shade(-B, -By, B, By, (x, y, out) => {
    const lx = x, ly = y / SY;
    const rad = Math.hypot(lx, ly);
    if (rad > r + 1 || rad < r - width - 1) return;
    let u = (Math.atan2(ly, lx) - (a0 + spin)) % TAU;
    if (u < 0) u += TAU;
    if (u > span) return;
    const v = u / span;
    const w = width * Math.pow(Math.sin(Math.PI * Math.pow(v, 1.6)), 0.65);
    if (w < 0.4) return;
    const q = (r - rad) / w;
    if (q < 0 || q > 1) return;
    const col = q < 0.22 && v > 0.45
      ? (hot ? WHITE : C[6])
      : q < 0.45
        ? C[5]
        : q < 0.72
          ? C[3]
          : V[4];
    out.c = col;
    out.a = alpha * Math.min(1, v / 0.3);
    if (q < 0.25 && v > 0.5) {
      out.l = C[5];
      out.k = 0.28 * alpha;
    }
  });
}

export function create(o) {
  const C = fit(o.palette, 7);
  const V = fit(o.accent ?? PAL.shadow, 7);
  const R = new Rng(o.seed);
  const ps = new Particles({
    rng: R,
    ground: () => 56,
    sparks: [WHITE, C[6], C[4], V[4]],
    haze: V[4],
  });
  const lights = new Lights();

  // Pre-generated ground fissure cracks radiating from center
  const cracks = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + R.range(-0.18, 0.18);
    const len = R.range(48, R_MAX * 0.94);
    const pts = [[0, 0]];
    for (let s = 1; s <= 4; s++) {
      const f = s / 4;
      const jit = R.range(-0.16, 0.16) * (1 - f * 0.4);
      pts.push([Math.cos(a + jit) * len * f, Math.sin(a + jit) * len * f * SY]);
    }
    return { pts, delay: R.range(0, 0.12) };
  });

  // Ring of 8 spectral blades erupting around the domain perimeter
  const swords = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + 0.22;
    const r = R.range(46, 68);
    return {
      a,
      r,
      len: R.range(24, 38),
      w: R.range(4.5, 6.5),
      lean: Math.cos(a) * R.range(6, 13),
      delay: 0.08 + (i % 4) * 0.06 + R.range(0, 0.04),
      far: Math.sin(a) < 0,
    };
  });

  // Swirling phantom slash arcs during active vortex phase
  const slashes = [
    { r: 74, a0: 0.0, span: 2.3, w: 9, speed: 6.2, t0: 0.45 },
    { r: 58, a0: 2.1, span: 2.1, w: 7, speed: 7.5, t0: 0.52 },
    { r: 42, a0: 4.2, span: 2.0, w: 6, speed: 8.8, t0: 0.58 },
    { r: 68, a0: 3.14, span: 1.9, w: 7, speed: 6.6, t0: 0.64 },
  ];

  // Rising ghostly soul wisps
  const wisps = Array.from({ length: 14 }, (_, i) => ({
    a0: (i / 14) * TAU + R.range(-0.2, 0.2),
    r0: R.range(18, 66),
    t0: 0.32 + R.range(0, 0.62),
    life: R.range(0.32, 0.48),
    rise: R.range(38, 64),
    swirl: R.range(1.2, 2.4),
    col: i % 3 === 0 ? V[6] : C[5],
  }));

  let t = 0;
  let hitFired = false;
  let collapseFired = false;

  const domainScale = (tt) => {
    if (tt >= D - 0.02) return 0;
    const open = ease.outBack(seg(tt, -0.05, 0.42), 1.35);
    const shut = 1 - ease.inCubic(seg(tt, COLLAPSE, D - 0.04));
    return clamp(open * shut);
  };

  return {
    update(dt) {
      t += dt;
      // Phase 1: Eruption sparks as blades pierce the floor
      if (t < HIT && R.chance(0.45)) {
        const g = R.range(0, TAU), r = R.range(20, 68);
        const x = Math.cos(g) * r, y = Math.sin(g) * r * SY;
        ps.spawn(
          P.SPARK, x, y,
          Math.cos(g) * R.range(20, 60), -R.range(35, 95),
          Math.min(R.range(0.18, 0.34), Math.max(0.05, D - 0.08 - t)),
        );
      }

      // Phase 2 trigger at HIT (0.58s): Nightmare Vortex爆发!
      if (!hitFired && t >= HIT) {
        hitFired = true;
        lights.add(0, -6, 92, C[4], 0.85, 0.45);
        lights.add(0, -10, 42, WHITE, 0.7, 0.16);
        for (let i = 0; i < 24; i++) {
          const g = R.range(0, TAU), sp = R.range(50, 145);
          ps.spawn(
            P.SPARK, Math.cos(g) * 14, Math.sin(g) * 14 * SY - 4,
            Math.cos(g) * sp, Math.sin(g) * sp * SY - R.range(20, 75),
            R.range(0.22, 0.46),
          );
        }
        for (let i = 0; i < 10; i++) {
          const g = R.range(0, TAU), r = R.range(22, 58);
          ps.spawn(
            P.MOTE, Math.cos(g) * r, Math.sin(g) * r * SY,
            -Math.sin(g) * 45, -R.range(25, 60),
            R.range(0.25, 0.5), i % 2 ? V[6] : C[5], 1.1,
          );
        }
      }

      // Phase 2 continuous vortex embers
      if (t >= HIT && t < COLLAPSE - 0.08 && R.chance(0.55)) {
        const g = R.range(0, TAU), r = R.range(16, 66);
        const rem = Math.max(0.06, D - 0.1 - t);
        ps.spawn(
          P.EMBER, Math.cos(g) * r, Math.sin(g) * r * SY,
          -Math.sin(g) * 32, -R.range(24, 58),
          Math.min(R.range(0.22, 0.38), rem),
          R.chance(0.4) ? V[6] : C[5], 1, 0, Math.sin(g) < 0 ? PF.BACK : 0,
        );
      }

      // Phase 3 trigger at COLLAPSE (1.15s): implosion burst of dying embers
      if (!collapseFired && t >= COLLAPSE) {
        collapseFired = true;
        lights.add(0, -6, 60, C[5], 0.65, 0.22);
        for (let i = 0; i < 14; i++) {
          const g = R.range(0, TAU), r = R.range(24, 62);
          const x = Math.cos(g) * r, y = Math.sin(g) * r * SY;
          ps.spawn(
            P.MOTE, x, y, -x * 2.2, -y * 2.2 - 18,
            Math.min(R.range(0.16, 0.26), Math.max(0.05, D - 0.06 - t)),
            i % 2 ? C[5] : V[5], 0.9,
          );
        }
      }

      ps.update(dt);
      lights.update(dt);

      // Guarantee strictly empty final frame at t >= D - 0.02
      if (t >= D - 0.03) {
        ps.list.length = 0;
        lights.list.length = 0;
      }
    },

    drawBack(p) {
      const sc = domainScale(t);
      if (sc <= 0.01) return;
      const rx = R_MAX * sc, ry = rx * SY;
      const active = seg(t, HIT - 0.08, HIT + 0.1);
      const fadeOut = 1 - smooth(COLLAPSE + 0.08, D - 0.04, t);

      // Deep dark-violet nightmare floor pool
      p.ellipse(0, 0, rx * 0.94, ry * 0.94, (d) => (d < 0.35 ? V[0] : d < 0.72 ? V[1] : C[1]), (d) => {
        if (d > 0.95) return 0;
        return (0.62 - d * 0.38) * fadeOut;
      });
      // Soft ambient crimson-violet ground light
      p.glow(0, 0, rx * 1.05, mix(C[3], V[4], 0.45), (0.28 + 0.22 * active) * fadeOut);

      // Ground fissure cracks radiating outward
      for (const cr of cracks) {
        const u = ease.outQuad(seg(t, cr.delay, cr.delay + 0.28));
        if (u <= 0) continue;
        const pts = cr.pts.map(([x, y]) => [x * sc * u, y * sc * u]);
        p.polyline(pts, t < HIT + 0.1 ? C[5] : C[3], 0.85 * fadeOut);
      }

      // Far half of concentric crimson-violet sigil rings
      const spin = t * (2.6 + active * 2.4);
      const keepFar = (g) => Math.sin(g) < 0;
      ellipRing(p, rx, ry, (g) => (Math.sin(g * 4 - spin * 2) > 0.5 ? C[5] : C[3]), 0.9 * fadeOut, keepFar);
      ellipRing(p, rx * 0.72, ry * 0.72, V[5], 0.75 * fadeOut, keepFar);
      ellipRing(p, rx * 0.38, ry * 0.38, (g) => (Math.sin(g * 3 + spin * 3) > 0.3 ? C[6] : C[4]), 0.85 * fadeOut, keepFar);

      // Far spectral swords thrusting out of the ground
      for (const s of swords) {
        if (!s.far) continue;
        const grow = ease.outBack(seg(t, s.delay, s.delay + 0.16), 1.6);
        const sink = 1 - ease.inQuad(seg(t, COLLAPSE - 0.06, D - 0.08));
        const k = clamp(grow * sink);
        if (k <= 0.02) continue;
        const ga = s.a + active * (t - HIT) * 1.4;
        const bx = Math.cos(ga) * s.r * sc, by = Math.sin(ga) * s.r * sc * SY;
        const hot = t - s.delay < 0.08 || (t >= HIT && t < HIT + 0.1);
        drawSword(p, bx, by, s.len * k, s.w, s.lean * k, C, V, 0.85 * fadeOut, hot);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      const sc = domainScale(t);
      if (sc <= 0.01) return;
      const rx = R_MAX * sc, ry = rx * SY;
      const active = seg(t, HIT - 0.08, HIT + 0.1);
      const fadeOut = 1 - smooth(COLLAPSE + 0.08, D - 0.04, t);
      const spin = t * (2.6 + active * 2.4);
      const keepNear = (g) => Math.sin(g) >= 0;

      // Near half of concentric rings
      ellipRing(p, rx, ry, (g) => (Math.sin(g * 4 - spin * 2) > 0.4 ? C[6] : C[4]), 0.95 * fadeOut, keepNear);
      ellipRing(p, rx * 0.72, ry * 0.72, (g) => (Math.sin(g * 6 + spin * 2) > 0.6 ? C[5] : V[5]), 0.8 * fadeOut, keepNear);
      ellipRing(p, rx * 0.38, ry * 0.38, C[5], 0.9 * fadeOut, keepNear);

      // Swirling phantom crimson-violet blade slashes during active reap phase
      for (const sl of slashes) {
        if (t < sl.t0) continue;
        const lifeIn = smooth(sl.t0, sl.t0 + 0.1, t);
        const a = lifeIn * fadeOut;
        const hot = t >= HIT && t < HIT + 0.14;
        vortexSlash(p, sl.r * sc, sl.a0, sl.span, sl.w * (0.65 + 0.35 * sc), (t - sl.t0) * sl.speed, C, V, a, hot);
      }

      // Near spectral swords
      for (const s of swords) {
        if (s.far) continue;
        const grow = ease.outBack(seg(t, s.delay, s.delay + 0.16), 1.6);
        const sink = 1 - ease.inQuad(seg(t, COLLAPSE - 0.06, D - 0.08));
        const k = clamp(grow * sink);
        if (k <= 0.02) continue;
        const ga = s.a + active * (t - HIT) * 1.4;
        const bx = Math.cos(ga) * s.r * sc, by = Math.sin(ga) * s.r * sc * SY;
        const hot = t - s.delay < 0.08 || (t >= HIT && t < HIT + 0.1);
        drawSword(p, bx, by, s.len * k, s.w, s.lean * k, C, V, fadeOut, hot);
      }

      // Central nightmare vortex eye & impact star flash
      if (t >= HIT - 0.05 && t < D - 0.06) {
        const coreR = (8 + 5 * Math.sin(t * 24)) * sc;
        p.ellipse(0, 0, coreR, coreR * SY, (d) => (d < 0.4 ? WHITE : d < 0.75 ? C[5] : V[4]), fadeOut);
        p.glow(0, -4, coreR * 2.6, C[4], 0.45 * fadeOut);
      }
      if (t >= HIT && t < HIT + 0.24) {
        const k = 1 - (t - HIT) / 0.24;
        sparkle(p, 0, -6, 18 * k, WHITE, C[5], 0.75 * k);
      }

      // Rising swirling soul wisps
      for (const w of wisps) {
        const age = t - w.t0;
        if (age < 0 || age > w.life || t >= D - 0.04) continue;
        const u = age / w.life;
        const ang = w.a0 + u * w.swirl;
        const rad = w.r0 * (1 - u * 0.45) * sc;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad * SY - ease.outQuad(u) * w.rise;
        const a = Math.sin(u * Math.PI) * fadeOut;
        // Wisp flame head + trailing tail
        p.circle(x, y, 2.2 * (1 - u * 0.4), w.col, a);
        p.px(x, y, WHITE);
        p.dot(x - Math.cos(ang) * 2, y + 3, V[5], a * 0.75);
        p.dot(x - Math.cos(ang) * 3.5, y + 6, V[3], a * 0.45);
        p.glow(x, y, 8, w.col, 0.35 * a);
      }

      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
