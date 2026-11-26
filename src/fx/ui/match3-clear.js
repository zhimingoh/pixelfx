import { fit, hex, rand, seg, smooth, ease, star, sparkle, TAU } from '../../core/index.js';
import { drawWord } from './_lib.js';
import { glyphs } from './_match3-clear-glyphs.js';

export const meta = {
  name: '恭喜通关 · Golden Clear',
  desc: '金黄色「恭喜通关」逐字弹出，三颗胜利星依次点亮，文字扫光后伴随金色纸片缓缓收尾。',
  tags: ['ui', 'match3', 'victory', 'clear', 'gold', 'chinese', 'text', '通关', '恭喜'],
  size: [320, 160],
  origin: [160, 80],
  duration: 3.6,
  loop: false,
  fps: 30,
  bg: 'dark',
  options: {
    palette: ['#442006', '#8c4208', '#cc790b', '#f2ab16', '#ffd233', '#ffe96c', '#fff5b5', '#fffef0'],
    seed: 23,
  },
};

export function draw(p, t, o) {
  if (t <= 0 || t >= meta.duration) return;
  const C = fit(o.palette, 8);
  const fade = 1 - smooth(2.9, 3.5, t);
  const enter = ease.outCubic(seg(t, 0.02, 0.4));
  const glow = enter * fade;
  p.glow(0, -8, 68, C[4], 0.13 * glow);
  p.glow(0, 6, 42, C[5], 0.09 * glow);

  // 背后的短金芒在文字落定时展开，始终让出中央阅读区。
  const rays = Math.sin(Math.PI * seg(t, 0.12, 1.15));
  if (t < 1.15) {
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU;
      const r0 = 36 + 12 * enter, r1 = r0 + 20 * rays;
      p.line(Math.cos(a) * r0, Math.sin(a) * r0 * 0.65,
        Math.cos(a) * r1, Math.sin(a) * r1 * 0.65, C[4], rays * 0.45);
    }
  }

  // 左右两侧的金纸向上抛出，再回落；避开文字中心。
  for (let i = 0; i < 28; i++) {
    const age = t - 0.18 - rand(o.seed, i, 0) * 0.28;
    const life = 1.4 + rand(o.seed, i, 1) * 1.05;
    if (age < 0 || age > life) continue;
    const side = i % 2 ? 1 : -1;
    const x = side * (108 + rand(o.seed, i, 2) * 10 + age * (5 + rand(o.seed, i, 3) * 7));
    const y = 21 - age * (54 + rand(o.seed, i, 4) * 36) + 29 * age * age;
    const width = 1 + 2 * Math.abs(Math.cos(age * 9 + i));
    const a = (1 - smooth(life - 0.5, life, age)) * fade;
    p.rect(x, y, width, 2 + i % 2, C[3 + i % 4], a);
  }

  const items = glyphs.map((g, i) => {
    const u = seg(t, 0.08 + i * 0.075, 0.42 + i * 0.075);
    const s = 2 * (0.65 + 0.35 * ease.outBack(u));
    const x = (i - 1.5) * 52 - g.w * s / 2;
    const y = -g.rows.length * s / 2 + 17 * (1 - ease.outCubic(u)) - 5 * smooth(2.9, 3.5, t);
    return { g, x, y, sx: s, sy: s, a: smooth(0, 0.2, u) * fade };
  });
  const shine = t > 0.85 && t < 1.5 ? -125 + seg(t, 0.85, 1.5) * 250 : null;
  drawWord(p, items, {
    fill: [C[2], C[3], C[4], C[5], C[6]],
    edge: C[7], under: C[1], outline: C[0], ow: 2,
    shadow: hex('#241006'), shine, shineY: -18, glint: C[6],
  });

  for (let i = 0; i < 3; i++) {
    const u = seg(t, 0.46 + i * 0.14, 0.76 + i * 0.14);
    if (u <= 0) continue;
    const s = ease.outBack(u), x = (i - 1) * 24, y = i === 1 ? -49 : -44;
    const r = (i === 1 ? 9 : 7) * s;
    p.poly(star(x, y + 2, r * 0.48, r + 1.3, 5), C[0], fade);
    p.poly(star(x, y, r * 0.43, r, 5), C[4], fade);
    p.line(x - r * 0.3, y - 1, x, y - r * 0.65, C[7], fade);
    if (u < 1) p.glow(x, y, 16, C[5], Math.sin(u * Math.PI) * 0.25 * fade);
  }

  const line = ease.outCubic(seg(t, 0.4, 0.85)) * 64;
  p.line(-line, 34, line, 34, C[2], fade);
  p.line(-line + 3, 33, line - 3, 33, C[5], fade);
  for (let i = 0; i < 10; i++) {
    const start = 0.65 + rand(o.seed, i, 8) * 1.7;
    const u = (t - start) / 0.45;
    if (u <= 0 || u >= 1) continue;
    const x = (rand(o.seed, i, 9) - 0.5) * 194;
    const y = -28 + rand(o.seed, i, 10) * 58;
    sparkle(p, x, y, (3 + i % 3) * Math.sin(u * Math.PI), C[7], C[4], fade * 0.7);
  }
}
