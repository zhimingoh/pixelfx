import { PAL, fit, cycle, smooth, clamp, tileFbm, sparkle, TAU, WHITE } from "../../core/index.js";

const D = 1.0;

export const meta = {
  name: "Mo2 Solar Dragon Rig Kit",
  desc: "Blazing solar dragon head, fiery scale body segment, and trailing flame tail sprites authored at PPU=100 proportions for spline rig.",
  tags: ["mo2", "dragon", "fire", "summon", "loop"],
  size: [192, 128],
  origin: [96, 64],
  duration: D,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: PAL.fire,
    seed: 1,
  },
};

// Draw a sculpted pixel-art blazing solar dragon head facing right, with armored fiery neck scales,
// twin swept horns, glowing furnace maw, radiant eye, fluttering mane flames and undulating solar whiskers.
export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const S = o.seed;
  const phase = (t / D) * TAU;
  const uLoop = t / D;
  const bob = Math.sin(phase) * 2.0;
  const jawOpen = 1.5 + Math.sin(phase * 2) * 1.2;

  // Ambient solar heat halo behind the dragon head
  p.glow(12, bob, 50, C[3], 0.34);
  p.glow(42, 4 + bob, 26, C[5], 0.42);
  p.glow(-32, bob, 36, C[3], 0.24);

  // 1) Blazing fiery mane tongues streaming backward behind head and horns
  p.shade(-84, -46, 30, 46, (x, y, out) => {
    const yc = y - bob;
    if (x > 24) return;
    const distBack = 24 - x; // 0..108
    const u = clamp(distBack / 100);
    const sway = Math.sin(x * 0.09 + phase * 2) * (3 + u * 5);
    const spread = 16 + u * 24;
    const ay = Math.abs(yc - sway * 0.45);
    if (ay > spread) return;

    const n = tileFbm(x * 0.075 + uLoop * 4, yc * 0.085, 4, 4, S + 11, 2);
    const edge = spread * (0.76 + 0.36 * n) * (1 - u * 0.25);
    if (ay > edge) return;
    const rib = Math.sin((yc - sway * 0.35) * 0.38 + x * 0.07) * 0.32;
    const heat = (1 - u * 0.72) * (1 - (ay / Math.max(1, edge)) * 0.65) + n * 0.24 + rib * 0.2;
    if (heat < 0.18) return;
    out.a = smooth(0.18, 0.38, heat) * (1 - smooth(0.76, 1, u));
    out.c = heat > 0.72 ? C[6] : heat > 0.52 ? C[5] : heat > 0.36 ? C[4] : heat > 0.26 ? C[3] : C[2];
    if (heat > 0.55) out.k = 0.2;
  });

  // 2) Armored solar-scale neck segment extending left (matches spline body connection)
  p.shade(-66, -24, 16, 26, (x, y, out) => {
    const yc = y - bob - Math.sin((x + 12) * 0.07 + phase) * 2.5;
    const nx = (x + 64) / 76; // 0 at back neck, 1 at head base
    const halfH = 11 + 8 * smooth(0, 1, nx);
    const v = Math.abs(yc) / halfH;
    if (v > 1.06) return;
    if (v > 0.94) {
      out.c = C[0];
      return;
    }
    // Overlapping diamond dragon scales + traveling solar vein pulse
    const sx = (x + 64) * 0.16;
    const sy = yc * 0.18 + (Math.floor(sx) % 2) * 0.5;
    const fx = sx - Math.floor(sx) - 0.5;
    const fy = sy - Math.floor(sy) - 0.5;
    const scaleEdge = Math.abs(fx) + Math.abs(fy);
    const pulseWave = Math.sin(x * 0.14 - phase * 2) * 0.5 + 0.5;

    if (scaleEdge > 0.68) {
      // Glowing molten scale seams
      out.c = pulseWave > 0.55 ? C[6] : C[4];
      if (pulseWave > 0.6) out.k = 0.15;
    } else if (yc < -halfH * 0.45) {
      // Sunlit dorsal ridge
      out.c = scaleEdge < 0.3 ? C[6] : C[5];
    } else if (yc > halfH * 0.52) {
      // Segmented golden belly plates
      out.c = Math.floor(x * 0.25) % 2 === 0 ? C[5] : C[4];
    } else {
      // Mid armor scale plates
      out.c = scaleEdge < 0.35 ? C[4] : C[3];
    }
  });

  // Dorsal spine spikes along the neck
  for (let i = 0; i < 4; i++) {
    const sx = -52 + i * 16;
    const sy = -14 - i * 1.4 + bob + Math.sin((sx + 12) * 0.07 + phase) * 2.5;
    p.poly(
      [[sx - 4, sy + 2], [sx - 9, sy - 9], [sx + 3, sy + 1]],
      (x, y) => (y < sy - 4 ? C[6] : x < sx - 4 ? C[5] : C[2])
    );
    p.line(sx - 9, sy - 9, sx + 3, sy + 1, C[6]);
  }

  // 3) Sweeping twin solar dragon horns (back horn darker, front horn golden-hot)
  const drawHorn = (ox, oy, scale, front) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const hx = ox - u * 44 * scale;
      const hy = oy - u * 24 * scale - Math.sin(u * Math.PI) * 7 * scale;
      pts.push([hx, hy]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const u = i / (pts.length - 1);
      const w = (1 - u * 0.85) * 6.5 * scale;
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      p.beam(x0, y0, x1, y1, w + 2, C[0]);
      p.beam(x0, y0, x1, y1, w, (_, v) => {
        if (u > 0.72) return front ? C[7] : C[5];
        return v < 0.4 ? (front ? C[6] : C[4]) : front ? C[4] : C[2];
      });
    }
  };
  drawHorn(8, -14 + bob, 0.88, false);

  // 4) Lower Jaw (animated slight roar)
  const jy = 8 + bob + jawOpen;
  const jawPoly = [
    [6, jy - 3],
    [48, jy - 2],
    [54, jy + 3],
    [42, jy + 10],
    [12, jy + 11],
    [-4, jy + 5],
  ];
  p.poly(jawPoly, (x, y) => {
    if (y > jy + 8) return C[1];
    if (y < jy + 1 && x > 18) return C[5];
    return x > 32 ? C[4] : C[3];
  });
  p.polyline([...jawPoly, jawPoly[0]], C[0]);

  // Glowing solar furnace inside open mouth!
  p.poly(
    [[14, 1 + bob], [50, 2 + bob], [48, jy - 1], [14, jy - 2]],
    (x, y) => {
      const hot = clamp((x - 14) / 34);
      const cy = (2 + bob + jy - 1) * 0.5;
      const d = Math.abs(y - cy) / Math.max(1.5, jawOpen + 3);
      return d < 0.45 && hot > 0.25 ? WHITE : d < 0.75 ? C[6] : C[5];
    }
  );
  p.glow(44, 4 + bob + jawOpen * 0.4, 18, C[6], 0.52);

  // 5) Upper Skull & Snout (sculpted aggressive dragon cranium)
  const skullPoly = [
    [-12, -16 + bob],
    [16, -24 + bob],
    [34, -15 + bob],
    [62, -10 + bob],
    [68, -2 + bob],
    [62, 5 + bob],
    [34, 4 + bob],
    [10, 7 + bob],
    [-10, 2 + bob],
  ];
  p.poly(skullPoly, (x, y) => {
    const yc = y - bob;
    if (yc < -17) return C[6]; // lit top brow crest
    if (x > 52 && yc < -3) return C[6]; // snout ridge highlight
    if (yc < -7) return C[5];
    if (yc < 0) return C[4];
    return C[3];
  });
  p.polyline([...skullPoly, skullPoly[0]], C[0]);

  // Snout flaring ridge & glowing nostril
  p.poly(
    [[54, -10 + bob], [64, -14 + bob], [67, -6 + bob], [58, -5 + bob]],
    (x, y) => (y < -10 + bob ? C[7] : C[5])
  );
  p.px(57, -6 + bob, WHITE);
  p.px(58, -6 + bob, C[6]);
  p.glow(58, -6 + bob, 6, C[6], 0.4);

  // Sharp pixel fangs (upper and lower)
  const drawFang = (x, y, dir) => {
    p.line(x, y, x + 1, y + dir * 5, WHITE);
    p.line(x - 1, y, x, y + dir * 3, C[6]);
  };
  drawFang(56, 4 + bob, 1);
  drawFang(45, 4 + bob, 1);
  drawFang(35, 4 + bob, 1);
  drawFang(48, jy - 2, -1);
  drawFang(37, jy - 2, -1);

  // Cheek armor flare & fiery brow crest
  p.poly(
    [[2, -4 + bob], [16, -10 + bob], [22, 1 + bob], [8, 9 + bob], [-6, 5 + bob]],
    (x, y) => (y < -2 + bob ? C[5] : y < 4 + bob ? C[4] : C[2])
  );
  p.line(2, -4 + bob, 16, -10 + bob, C[6]);

  // Front horn drawn over skull base
  drawHorn(14, -19 + bob, 1.0, true);

  // 6) Blazing White-Gold Dragon Eye + fiery eye-trail streak
  const ex = 26, ey = -9 + bob;
  p.poly([[ex - 6, ey - 3], [ex + 7, ey - 1], [ex + 5, ey + 3], [ex - 5, ey + 2]], C[0]);
  p.line(ex - 4, ey - 1, ex + 5, ey, C[6]);
  p.line(ex - 2, ey, ex + 4, ey + 1, WHITE);
  p.px(ex + 2, ey, WHITE);
  // Fierce luminous eye-flare streaming backward
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    const fx = ex - 4 - i * 1.6;
    const fy = ey - 1 - u * 4 + Math.sin(phase * 2 - u * 4) * 1.4;
    p.dot(fx, fy, u < 0.35 ? WHITE : u < 0.7 ? C[6] : C[4], 1 - u * 0.75);
  }
  sparkle(p, ex + 2, ey, 4.5 + 1.2 * Math.sin(phase * 2), WHITE, C[6], 0.55);

  // 7) Flowing golden solar whiskers (undulating seamlessly from snout)
  for (const wCfg of [
    { sx: 54, sy: -2, amp: 5.5, freq: 0.11, len: 56, dir: -1, ph: 0 },
    { sx: 46, sy: 6, amp: 4.5, freq: 0.13, len: 46, dir: 1, ph: 1.7 },
  ]) {
    let px0 = wCfg.sx, py0 = wCfg.sy + bob;
    for (let i = 1; i <= 14; i++) {
      const u = i / 14;
      const wx = wCfg.sx - u * wCfg.len;
      const wy = wCfg.sy + bob + wCfg.dir * (6 + u * 16) + Math.sin(phase * 2 - u * 4.5 + wCfg.ph) * wCfg.amp * u;
      p.line(px0, py0, wx, wy, u < 0.3 ? WHITE : u < 0.7 ? C[6] : C[5], 1 - u * 0.35);
      if (i % 4 === 0) p.glow(wx, wy, 5, C[5], 0.22 * (1 - u));
      px0 = wx;
      py0 = wy;
    }
  }

  // 8) Drifting solar embers & flame sparks stripping off the dragon head
  cycle(t, D, 20, S + 53, (r) => r.range(0.35, 0.75), (age, life, r) => {
    const u = age / life;
    const x0 = r.range(-20, 62);
    const y0 = r.range(-24, 18) + bob;
    const x = x0 - r.range(32, 74) * age;
    const y = y0 + r.range(-22, 16) * age + Math.sin(u * TAU + r.range(0, TAU)) * 2.5;
    if (x < -86 || x > 86 || Math.abs(y) > 54) return;
    const col = u < 0.25 ? WHITE : u < 0.55 ? C[6] : u < 0.8 ? C[4] : C[2];
    const a = smooth(0, 0.12, u) * (1 - smooth(0.6, 1, u));
    p.line(x, y, x + 2.5 * (1 - u), y, col, a);
    if (u < 0.4) p.glow(x, y, 4, C[5], 0.24 * (1 - u));
  });
}
