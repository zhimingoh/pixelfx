// 环绕层次沿用 Leaf storm；风雪分层参考 Sprite Fusion 的 black hole：https://www.spritefusion.com/pixel-art-vfx/black-hole
// MIT License, Copyright (c) 2026 Hugo Duprez.
import { fit, cycle, rng, clamp, smooth, lerp, TAU, WHITE } from "../../core/index.js";
import { meta as original } from "./blizzard-vortex.js";

export const meta = {
  name: "Blizzard vortex · Top-down",
  desc: "环绕角色上升的冰龙卷：宽阔底部包住双脚，冰蓝风带从身后绕到身前，雪花与碎冰盘旋升起，顶部向外散成雪雾。人物仅为预览参照，不导出。",
  tags: ["ice", "snow", "blizzard", "tornado", "vortex", "top-down", "aura", "actor", "loop", "冰龙卷"],
  size: [128, 120],
  origin: [64, 100],
  duration: 3,
  loop: true,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: original.options.palette, height: 63, squash: 0.4, seed: 17 },
};

const D = meta.duration;
const radius = (h, H) => 17 + 12 * clamp(h / H) ** 1.2;
const axis = (h, H, ph) => 1.8 * Math.sin(ph * TAU + h * 0.06) * h / H;
const envelope = (u) => smooth(0, 0.12, u) * (1 - smooth(0.8, 1, u));

function wind(p, C, t, o, back) {
  const H = o.height, ph = t / D;
  for (let i = 0; i < 17; i++) {
    const g = rng(o.seed + 9, i), h0 = g.range(5, H - 3);
    const h = h0 + 2 * Math.sin(TAU * ph + i), R = radius(h, H) * g.range(0.95, 1.16);
    const head = g.range(0, TAU) + TAU * g.int(2, 3) * ph, span = g.range(1.2, 2.8);
    for (let s = span; s >= 0; s -= 0.45 / R) {
      const a = head - s, sn = Math.sin(a), u = s / span;
      if ((sn < 0) !== back) continue;
      const x = axis(h, H, ph) + Math.cos(a) * R, y = -h + sn * R * o.squash + s * 1.2;
      const c = back ? (u < 0.18 ? C[5] : u < 0.6 ? C[4] : C[3]) : (u < 0.05 ? WHITE : u < 0.23 ? C[6] : u < 0.55 ? C[5] : C[4]);
      if (u < 0.2) p.px(x, y, c);
      else p.blend(x, y, c, 0.8 * (1 - smooth(0.2, 1, u)));
      p.blend(x, y + 1, C[4], 0.13 * (1 - u));
    }
    if (!back && Math.sin(head) > 0) {
      p.glow(axis(h, H, ph) + Math.cos(head) * R, -h + Math.sin(head) * R * o.squash, 5, C[5], 0.22);
    }
  }
}

function snow(p, C, t, o, back) {
  const H = o.height, ph = t / D;
  cycle(t, D, 86, o.seed, g => g.range(1.8, 2.7), (age, life, g, i) => {
    const u = age / life, h = lerp(1, H + 3, u ** 0.9), a = g.range(0, TAU) + TAU * g.range(1.4, 2.2) * u;
    const sn = Math.sin(a);
    if ((sn < 0) !== back) return;
    const R = radius(h, H) * g.range(0.9, 1.18) + smooth(0.75, 1, u) * 13;
    const x = axis(h, H, ph) + Math.cos(a) * R, y = -h + sn * R * o.squash;
    const fade = envelope(u), col = back ? C[5] : C[6];
    p.line(x + Math.sin(a) * 2, y + 2 - Math.cos(a), x, y, back ? C[3] : C[4], k => k * fade);
    if (i % 6 === 0) {
      // 翻转的双面冰片替代树叶，保持可辨识的实体轮廓。
      const spin = a + age * g.range(-5, 5), len = g.range(2.5, 4.5), wide = 1 + Math.abs(Math.cos(age * 7));
      const dx = Math.cos(spin) * len, dy = Math.sin(spin) * len;
      const nx = -Math.sin(spin) * wide, ny = Math.cos(spin) * wide;
      p.tri(x - dx, y - dy, x + nx, y + ny, x + dx, y + dy, back ? C[3] : C[4], fade);
      p.tri(x - dx, y - dy, x - nx, y - ny, x + dx, y + dy, col, fade);
      p.line(x - dx, y - dy, x + dx, y + dy, back ? C[5] : WHITE, fade * 0.8);
    } else if (i % 5 === 0) {
      p.line(x - 1, y, x + 1, y, col, fade);
      p.line(x, y - 2, x, y + 2, col, fade);
      p.dot(x, y, WHITE, fade);
      p.glow(x, y, 4, C[5], 0.18 * fade);
    } else {
      p.dot(x, y, col, fade);
      if (i % 3 === 0) p.dot(x + 1, y, back ? C[4] : WHITE, fade);
    }
  });
}

function mist(p, C, t, o, back) {
  const H = o.height, ph = t / D;
  cycle(t, D, 20, o.seed + 5, g => g.range(1.3, 2), (age, life, g) => {
    const u = age / life, h = g.range(0, H * 0.85) + 12 * u, a = g.range(0, TAU) + age * 3;
    const sn = Math.sin(a);
    if ((sn < 0) !== back) return;
    const R = radius(h, H) * g.range(0.95, 1.1), rad = 3 + u * 4, alpha = envelope(u) * (back ? 0.1 : 0.14);
    const x = axis(h, H, ph) + Math.cos(a) * R, y = -h + sn * R * o.squash;
    p.disc(x, y, rad, C[5], d => alpha * (1 - d * d));
    p.disc(x - 1, y - 1, rad * 0.55, C[6], d => alpha * 0.4 * (1 - d * d));
  });
}

function foot(p, C, t, o, back) {
  cycle(t, D, 13, o.seed + 21, g => g.range(0.8, 1.4), (age, life, g) => {
    const u = age / life, a = g.range(0, TAU) + age * 4, sn = Math.sin(a);
    if ((sn < 0) !== back) return;
    const R = g.range(16, 24) + u * 5, x = Math.cos(a) * R, y = sn * R * 0.32 - u * 4;
    const fade = envelope(u);
    p.disc(x, y, 3 + 3 * u, C[5], d => (1 - d * d) * 0.2 * fade);
    p.dot(x, y, back ? C[4] : C[6], fade);
  });
}

function veil(p, C, t, o) {
  const H = o.height, ph = t / D;
  // 雪幕集中在龙卷边缘，角色所在的中心仍然通透。
  p.shade(-36, -H - 4, 36, 1, (x, y) => {
    const h = -y;
    if (h < 0 || h > H) return;
    const R = radius(h, H), u = (x - axis(h, H, ph)) / R;
    if (Math.abs(u) > 1) return;
    const edge = Math.abs(u) ** 3, flow = 0.5 + 0.5 * Math.sin(Math.asin(u) * 3 + h * 0.25 - ph * TAU * 3);
    const fade = smooth(0, 6, h) * (1 - smooth(H - 15, H, h));
    p.blend(x, y, flow > 0.6 ? C[5] : C[4], fade * (0.025 + edge * 0.16 + flow * 0.035));
  });
}

function gusts(p, C, t, o, back) {
  cycle(t, D, 24, o.seed + 37, g => g.range(0.7, 1.3), (age, life, g) => {
    const u = age / life, h = g.range(3, o.height - 14) + age * 12;
    const a = g.range(0, TAU) + age * 6, fade = envelope(u);
    for (let j = 0; j < 9; j++) {
      const th = a - j * 0.045, hh = h - j * 0.35, sn = Math.sin(th);
      if ((sn < 0) !== back) continue;
      const R = radius(hh, o.height) * 1.05;
      const x = axis(hh, o.height, t / D) + Math.cos(th) * R, y = -hh + sn * R * o.squash;
      p.dot(x, y, back ? C[4] : j < 2 ? C[6] : C[5], fade * (1 - j / 9));
    }
  });
}

export function drawBack(p, t, o) {
  const C = fit(o.palette, 8);
  p.glow(0, -30, 42, C[4], 0.15);
  p.glow(0, -2, 27, C[5], 0.2);
  veil(p, C, t, o);
  foot(p, C, t, o, true);
  mist(p, C, t, o, true);
  wind(p, C, t, o, true);
  gusts(p, C, t, o, true);
  snow(p, C, t, o, true);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  foot(p, C, t, o, false);
  mist(p, C, t, o, false);
  wind(p, C, t, o, false);
  gusts(p, C, t, o, false);
  snow(p, C, t, o, false);
}
