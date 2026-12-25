import {
  PAL, fit, cycle, smooth, clamp, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Guild PVP Rotten Egg",
  desc: "Comedic tumbling cracked rotten egg trailing noxious green stink fumes and buzzing pixel flies for Guild PVP Buff #13.",
  tags: ["mo2", "pvp", "guild", "projectile", "poison", "loop"],
  size: [80, 56],
  origin: [52, 28],
  duration: 0.6,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.poison,
    shell: ["#262418", "#5a5436", "#8c8658", "#bdb884", "#e4e0b8", "#f7f5dc"],
    seed: 247,
  },
};

const D = 0.6;

// Tumbling cracked rotten egg rendered via rotated egg-oval SDF
function drawRottenEgg(p, cx, cy, angle, C, S) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const rx = 10.5, ry = 13.5;

  p.shade(cx - 16, cy - 16, cx + 16, cy + 16, (x, y, out) => {
    const dx = x - cx, dy = y - cy;
    // Rotate into egg local coordinates (narrower pointy end at -ly, wider bottom at +ly)
    const lx = dx * ca + dy * sa;
    const ly = -dx * sa + dy * ca;
    const ny = ly / ry;
    if (Math.abs(ny) > 1.15) return;
    // Egg taper: slightly narrower at top (-ny) and fuller at bottom (+ny)
    const widthScale = 1 + 0.16 * clamp(ny, -1, 1);
    const nx = lx / (rx * widthScale);
    const d = Math.hypot(nx, ny);
    if (d > 1.12) return;

    // Crisp 1px dark cartoonish outline for strong silhouette when useAdditive=false
    if (d > 0.96) {
      out.c = S[0];
      return;
    }

    // Screen-space top-left directional lighting so the egg stays clearly shaded as it tumbles
    const shade = (-dx * 0.65 - dy * 0.75) / 13;

    // Zigzag crack across egg middle oozing bright toxic green goo
    const crackY = Math.sin(lx * 0.65) * 1.9;
    const crackDist = Math.abs(ly - crackY);
    if (crackDist < 1.15 && Math.abs(lx) < rx * 0.72) {
      out.c = crackDist < 0.55 ? C[5] : S[0];
      if (crackDist < 0.55) {
        out.l = C[5];
        out.k = 0.4;
      }
      return;
    }

    // Rotten olive-green mold spots rotating with the shell
    const spot1 = Math.hypot(lx - 3.6, ly + 4.8) < 2.9;
    const spot2 = Math.hypot(lx + 4.0, ly - 5.2) < 3.4;
    const spot3 = Math.hypot(lx + 1.5, ly + 6.5) < 2.0;
    if (spot1 || spot2 || spot3) {
      out.c = shade > 0.15 ? C[4] : C[2];
      return;
    }

    // Eggshell ramp (warm sickly beige-olive cream with crisp specular dot)
    if (shade > 0.58 && d < 0.72) out.c = S[5];
    else if (shade > 0.25) out.c = S[4];
    else if (shade > -0.15) out.c = S[3];
    else if (shade > -0.5) out.c = S[2];
    else out.c = S[1];
  });
}

// Comedic tiny buzzing pixel fly (1px dark body + fluttering pale wings)
function drawFly(p, x, y, flap, C) {
  p.px(x, y, C[0]);
  p.px(x + 1, y, C[1]);
  const wy = flap ? -1 : 1;
  p.px(x, y + wy, WHITE);
  p.px(x + 1, y - wy, C[6]);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 7);
  const S = fit(o.shell ?? meta.options.shell, 6);
  const ph = (t / D) % 1;
  const spin = ph * TAU; // full 360-degree tumble per loop
  const bob = Math.sin(ph * TAU * 2) * 1.6;
  const eggX = 6, eggY = bob;

  // Noxious green ambient aura around the egg & wake
  p.glow(eggX - 4, eggY, 24, C[4], 0.28);
  p.glow(-18, 0, 26, C[3], 0.18);

  // Billowing translucent noxious stink puffs trailing behind to the left
  cycle(t, D, 18, o.seed + 5, (r) => r.range(0.28, 0.48), (age, life, r) => {
    const q = age / life;
    const x = eggX - 6 - q * r.range(30, 46);
    const y = eggY + r.range(-8, 8) + Math.sin(q * TAU * 2 + r.range(0, TAU)) * 3.5 - q * 4;
    if (x < -46 || Math.abs(y) > 22) return;
    const fade = smooth(0, 0.18, q) * (1 - smooth(0.55, 1, q));
    const rad = r.range(3.2, 5.8) * (0.65 + q * 0.75);
    p.disc(x, y, rad, C[2], 0.36 * fade);
    p.disc(x + 0.8, y - 1.2, rad * 0.7, C[4], 0.3 * fade);
    p.disc(x + 1.2, y - 2.0, rad * 0.42, C[5], 0.22 * fade);
  });

  // Two comedic wavy stink lines streaming behind the egg
  for (const s of [-1, 1]) {
    const baseY = eggY + s * 6;
    for (let i = 0; i < 24; i++) {
      const u = i / 23;
      const x = eggX - 11 - u * 30;
      const y = baseY + Math.sin(u * 10 - ph * TAU * 2 + s * 1.4) * 2.8 - u * 2.5;
      const a = smooth(0, 0.15, u) * (1 - smooth(0.65, 1, u));
      p.dot(x, y, u < 0.45 ? C[5] : C[4], a * 0.9);
    }
  }

  // Toxic green droplets flying off the spinning crack
  cycle(t, D, 10, o.seed + 19, (r) => r.range(0.22, 0.36), (age, life, r) => {
    const q = age / life;
    const x = eggX - 4 - q * r.range(24, 38);
    const y = eggY + r.range(-10, 10) + q * q * 8;
    if (x < -46 || Math.abs(y) > 23) return;
    const fade = 1 - smooth(0.6, 1, q);
    p.dot(x, y, q < 0.4 ? C[6] : C[4], fade);
  });

  // The tumbling cracked rotten egg at the head
  drawRottenEgg(p, eggX, eggY, spin, C, S);

  // Two buzzing pixel flies jittering in figure-8 orbits behind the egg
  const flap = Math.floor(ph * 12) % 2 === 0;
  const f1x = -14 + Math.cos(ph * TAU) * 6;
  const f1y = -11 + Math.sin(ph * TAU * 2) * 3.5;
  const f2x = -24 + Math.sin(ph * TAU + 1.2) * 7;
  const f2y = 9 + Math.cos(ph * TAU * 2 + 0.5) * 3.5;
  drawFly(p, f1x, f1y, flap, C);
  drawFly(p, f2x, f2y, !flap, C);
}
