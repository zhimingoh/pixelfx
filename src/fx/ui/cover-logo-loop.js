import {
  fit,
  rand,
  seg,
  ease,
  sparkle,
  cycle,
  TAU,
  WHITE,
  hex,
} from "../../core/index.js";
import { drawWord } from "./_lib.js";
import { getPhrase } from "./_stage-clear-glyphs.js";

export const meta = {
  name: "Cover Logo Loop · 想下班就下100层 (多语言无缝循环)",
  desc: "复刻《想下班就下100层》封面双行招牌配色与双层香槟金描边：上行金红暖光大字 + 下行深紫香槟金边重磅数字，带柔和呼吸悬浮、上下错峰金属扫光、四角星芒闪烁、左侧疾速金线与飘升金尘，3秒无缝循环。支持 zh/en/ja/ko。",
  tags: ["ui", "cover", "logo", "title", "loop", "i18n", "text"],
  size: [320, 168],
  origin: [160, 84],
  duration: 3.0,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    // 上行：金橙到洋红渐变（对照原封面「想下班就下」）
    palette: ["#2c0610", "#8a1026", "#d82238", "#f66816", "#ffae22", "#ffe25c", "#fff7c4", "#ffffff"],
    // 下行：深紫砖石金属 + 香槟粉金高光（对照原封面「100层」）
    subPalette: ["#1b0724", "#3d1452", "#5a1e75", "#7a3099", "#9f52be", "#d89c80", "#ffead2", "#ffffff"],
    lang: "zh",
    seed: 42,
  },
};

// 按 (preset + lang + scale) 缓存双层外框像素偏移表，将逐帧绘制耗时压到 < 0.6 ms
const bezelCache = new Map();

function getBezelData(cacheKey, layout) {
  if (bezelCache.has(cacheKey)) return bezelCache.get(cacheKey);
  const { phrase, scale, x0 } = layout;
  const items = phrase.letters
    .filter((lt) => lt.g)
    .map((lt) => ({ g: lt.g, x: x0 + lt.x * scale, y: 0, sx: scale, sy: scale }));

  let rx0 = Infinity;
  let ry0 = Infinity;
  let rx1 = -Infinity;
  let ry1 = -Infinity;
  for (const it of items) {
    rx0 = Math.min(rx0, it.x);
    ry0 = Math.min(ry0, it.y);
    rx1 = Math.max(rx1, it.x + it.g.w * it.sx);
    ry1 = Math.max(ry1, it.y + it.g.rows.length * it.sy);
  }
  const pad = 5;
  rx0 = Math.floor(rx0) - pad;
  ry0 = Math.floor(ry0) - pad;
  rx1 = Math.ceil(rx1) + pad;
  ry1 = Math.ceil(ry1) + pad + 2;
  const W = rx1 - rx0;
  const H = ry1 - ry0;
  const mask = new Uint8Array(W * H);

  for (const it of items) {
    const g = it.g;
    const gh = g.rows.length;
    const bot = it.y + gh * it.sy;
    for (let py = Math.floor(it.y); py < Math.ceil(bot); py++) {
      const gy = Math.floor((py + 0.5 - it.y) / it.sy);
      if (gy < 0 || gy >= gh) continue;
      const row = g.rows[gy];
      for (let px = Math.floor(it.x); px < Math.ceil(it.x + g.w * it.sx); px++) {
        const gx = Math.floor((px + 0.5 - it.x) / it.sx);
        if (gx < 0 || gx >= g.w || !row[gx]) continue;
        const idx = (py - ry0) * W + (px - rx0);
        if (idx >= 0 && idx < W * H) mask[idx] = 1;
      }
    }
  }

  const has = (x, y) => (x < rx0 || y < ry0 || x >= rx1 || y >= ry1 ? 0 : mask[(y - ry0) * W + (x - rx0)]);
  const midY = (ry0 + ry1) * 0.5;
  // type: 1=上亮框, 2=下亮框, 3=最外暗描边, 4=底部投影
  const pixels = [];
  for (let y = ry0; y < ry1; y++) {
    for (let x = rx0; x < rx1; x++) {
      if (has(x, y)) continue;
      let minD2 = 99;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const d2 = dx * dx + dy * dy;
          if (d2 >= minD2 || d2 > 18) continue;
          if (has(x + dx, y + dy)) minD2 = d2;
        }
      }
      if (minD2 <= 10) {
        pixels.push(x, y, y < midY ? 1 : 2);
      } else if (minD2 <= 17) {
        pixels.push(x, y, 3);
      } else if (has(x - 1, y - 5) || has(x, y - 5)) {
        pixels.push(x, y, 4);
      }
    }
  }
  const data = new Int16Array(pixels);
  bezelCache.set(cacheKey, data);
  return data;
}

function drawCachedBezel(p, data, offsetY, { rimTop, rimBot, outer, shadow }) {
  const oy = Math.round(offsetY);
  for (let i = 0; i < data.length; i += 3) {
    const x = data[i];
    const y = data[i + 1] + oy;
    const kind = data[i + 2];
    if (kind === 1) p.px(x, y, rimTop);
    else if (kind === 2) p.px(x, y, rimBot);
    else if (kind === 3) p.px(x, y, outer);
    else if (shadow) p.dot(x, y, shadow, 0.72);
  }
}

function layoutLine(phrase, maxW, maxH) {
  const sW = maxW / Math.max(1, phrase.w);
  const sH = maxH / Math.max(1, phrase.h);
  const scale = Math.min(phrase.scale ?? 2, sW, sH);
  const w = phrase.w * scale;
  const h = phrase.h * scale;
  const x0 = -w / 2;
  return { phrase, scale, w, h, x0 };
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const P2 = fit(o.subPalette, 8);
  const phase = (((t % meta.duration) + meta.duration) % meta.duration) / meta.duration;

  const top = layoutLine(getPhrase("cover_top", o.lang), 252, 46);
  const bot = layoutLine(getPhrase("cover_bottom", o.lang), 260, 62);

  const gapY = 12;
  const stackH = top.h + gapY + bot.h;
  const topBaseY = -stackH / 2 + 1;
  const botBaseY = topBaseY + top.h + gapY;

  // 双行柔和呼吸悬浮（带微小相位差，轻盈且不晃眼）
  const floatTop = Math.sin(phase * TAU) * 1.8;
  const floatBot = Math.sin(phase * TAU - 0.65) * 2.0;
  const topY = topBaseY + floatTop;
  const botY = botBaseY + floatBot;

  // 双色背景氛围呼吸光晕
  const glowPulse = 0.84 + 0.16 * Math.sin(phase * TAU);
  p.glow(0, topY + top.h * 0.5, top.w * 0.56, C[3], 0.24 * glowPulse);
  p.glow(0, botY + bot.h * 0.5, bot.w * 0.58, P2[3], 0.28 * glowPulse);
  p.glow(0, botY + bot.h * 0.5, bot.w * 0.36, P2[6], 0.12 * glowPulse);

  // 左侧疾速金线（呼应原封面「100」左侧的金黄速度线，3秒严格无缝循环）
  for (let i = 0; i < 4; i++) {
    const u = cycle(phase, i / 4 + 0.12);
    const k = Math.sin(u * Math.PI);
    if (k <= 0.04) continue;
    const ly = botY + (0.18 + i * 0.21) * bot.h;
    const len = 18 + 26 * k;
    const rightX = bot.x0 - 8 - (1 - u) * 12;
    const leftX = Math.max(-150, rightX - len);
    if (rightX > leftX + 2) {
      p.line(leftX, ly, rightX, ly, (v) => (v > 0.65 ? WHITE : v > 0.3 ? C[5] : C[4]), (v) => k * (0.35 + 0.85 * v));
      p.line(leftX + 3, ly + 1, rightX - 1, ly + 1, (v) => (v > 0.55 ? C[6] : C[4]), (v) => k * 0.85 * v);
      p.glow(rightX, ly, 7, C[5], 0.42 * k);
    }
  }

  // 四周缓缓上升的金色星尘与小十字星（避开文字中心）
  for (let i = 0; i < 20; i++) {
    const u = cycle(phase, rand(o.seed, i, 0));
    const side = i % 2 === 0 ? -1 : 1;
    const bandX = i < 12
      ? side * (Math.max(top.w, bot.w) * 0.46 + 10 + rand(o.seed, i, 1) * 26)
      : (rand(o.seed, i, 2) - 0.5) * Math.min(270, Math.max(top.w, bot.w) + 40);
    const startY = i < 12 ? 56 - rand(o.seed, i, 3) * 46 : (i % 3 === 0 ? -58 : 62);
    const x = bandX + Math.sin(u * TAU + i) * 3.5;
    const y = startY - u * (i < 12 ? 64 : 24);
    if (Math.abs(x) > 152 || Math.abs(y) > 77) continue;
    const a = Math.sin(u * Math.PI);
    const c = i % 3 === 0 ? WHITE : i % 3 === 1 ? C[5] : P2[6];
    p.dot(x, y, c, a);
    if (i % 3 === 0 && a > 0.35) {
      p.dot(x - 1, y, C[5], a * 0.8);
      p.dot(x + 1, y, C[5], a * 0.8);
      p.dot(x, y - 1, C[5], a * 0.8);
      p.dot(x, y + 1, C[5], a * 0.8);
      p.glow(x, y, 7, C[5], 0.34 * a);
    }
  }

  // 上行文字 + 缓存双层香槟金框 + 斜向扫光（0.06..0.34）
  const shTop = seg(phase, 0.06, 0.34);
  const shineTop = shTop > 0 && shTop < 1 ? top.x0 - 16 + (top.w + 32) * ease.inOutSine(shTop) : null;

  const topItems = top.phrase.letters
    .filter((lt) => lt.g)
    .map((lt) => ({
      g: lt.g,
      x: top.x0 + lt.x * top.scale,
      y: topY,
      sx: top.scale,
      sy: top.scale,
      a: 1,
    }));

  const topBezel = getBezelData(`top:${o.lang}:${top.scale}`, top);
  drawCachedBezel(p, topBezel, topY, {
    rimTop: C[6],
    rimBot: hex("#f0c696"),
    outer: C[0],
    shadow: hex("#170308"),
  });
  drawWord(p, topItems, {
    fill: [C[2], C[3], C[4], C[5], C[6]],
    edge: C[7],
    under: C[1],
    outline: C[0],
    ow: 1,
    shadow: 0,
    shine: shineTop,
    shineY: topY,
    glint: C[6],
  });
  if (shineTop !== null && shineTop > top.x0 && shineTop < top.x0 + top.w) {
    p.glowLine(shineTop, topY, shineTop + 11, topY + top.h, 9, C[6], 0.28);
  }

  // 下行深紫重磅数字 + 缓存双层香槟金框 + 斜向扫光（0.46..0.76）
  const shBot = seg(phase, 0.46, 0.76);
  const shineBot = shBot > 0 && shBot < 1 ? bot.x0 - 18 + (bot.w + 36) * ease.inOutSine(shBot) : null;

  const botItems = bot.phrase.letters
    .filter((lt) => lt.g)
    .map((lt) => ({
      g: lt.g,
      x: bot.x0 + lt.x * bot.scale,
      y: botY,
      sx: bot.scale,
      sy: bot.scale,
      a: 1,
    }));

  const botBezel = getBezelData(`bot:${o.lang}:${bot.scale}`, bot);
  drawCachedBezel(p, botBezel, botY, {
    rimTop: P2[6],
    rimBot: P2[5],
    outer: P2[0],
    shadow: hex("#120418"),
  });
  drawWord(p, botItems, {
    fill: [P2[1], P2[2], P2[3], P2[4], P2[3]],
    edge: P2[6],
    under: P2[1],
    outline: P2[0],
    ow: 1,
    shadow: 0,
    shine: shineBot,
    shineY: botY,
    glint: P2[6],
  });
  if (shineBot !== null && shineBot > bot.x0 && shineBot < bot.x0 + bot.w) {
    p.glowLine(shineBot, botY, shineBot + 15, botY + bot.h, 11, P2[6], 0.3);
  }

  // 关键边角 4 芒星闪光（错峰触发，呼应原封面「下」右上角和「100层」边角高光）
  const cornerGlints = [
    { x: top.x0 + top.w + 1, y: topY + 1, t0: 0.3, dur: 0.24, arm: 10, c: WHITE, tip: C[5] },
    { x: bot.x0 + bot.w - 1, y: botY + 2, t0: 0.72, dur: 0.24, arm: 9.5, c: WHITE, tip: P2[6] },
    { x: top.x0 + 2, y: topY + top.h - 1, t0: 0.56, dur: 0.22, arm: 7, c: C[7], tip: C[5] },
    { x: bot.x0 + bot.w * 0.52, y: botY + bot.h - 2, t0: 0.14, dur: 0.22, arm: 7.5, c: WHITE, tip: C[6] },
    { x: bot.x0 + 3, y: botY + 4, t0: 0.84, dur: 0.2, arm: 6.5, c: C[7], tip: P2[6] },
  ];

  for (const g of cornerGlints) {
    const d = (phase - g.t0 + 1) % 1;
    if (d < g.dur) {
      const k = Math.sin((d / g.dur) * Math.PI);
      sparkle(p, g.x, g.y, g.arm * k, g.c, g.tip, 0.88 * k);
    }
  }
}
