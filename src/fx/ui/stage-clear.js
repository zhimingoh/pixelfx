import {
  Particles,
  Lights,
  P,
  Rng,
  fit,
  sparkle,
  star,
  clamp,
  seg,
  smooth,
  ease,
  TAU,
  WHITE,
  hex,
} from "../../core/index.js";
import { drawWord, shake } from "./_lib.js";
import { getPhrase } from "./_stage-clear-glyphs.js";

export const meta = {
  name: "Stage Clear · 金红爆裂冲击 (多语言)",
  desc: "延续推箱子金红粗描边大字质感：锯齿金芒与冲击环炸开，文字逐字白闪砸入并微震，金属扫光掠过并在右侧绽放星芒，两侧礼花缓缓飘落。支持 zh/en/ja/ko 与 hold 定格模式。",
  tags: ["ui", "clear", "victory", "reward", "i18n", "text", "one-shot"],
  size: [320, 128],
  origin: [160, 64],
  duration: 2.8,
  loop: false,
  fps: 24,
  bg: "dark",
  options: {
    // 金红渐变色阶（深棕描边 -> 深红底 -> 朱红 -> 橙金 -> 明黄 -> 奶油高光 -> 纯白）
    palette: ["#2a0c04", "#6b1808", "#c82e0a", "#f06810", "#ffae18", "#ffdf48", "#fff5b0", "#ffffff"],
    lang: "zh",
    preset: "clear",
    hold: false,
    seed: 11,
  },
};

const DROP_START = 0.04;
const SHINE_START = 0.78;
const SHINE_END = 1.24;
const EXIT_START = 2.38;

export function create(o) {
  const C = fit(o.palette, 8);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[3]] });
  const lights = new Lights();

  const phrase = getPhrase(o.preset, o.lang);
  const maxW = 248;
  const baseScale = Math.min(phrase.scale ?? 2, maxW / Math.max(1, phrase.w));
  const totalW = phrase.w * baseScale;
  const totalH = phrase.h * baseScale;
  const x0 = -totalW / 2;
  const y0 = -totalH / 2 + 2;

  const visibleLetters = phrase.letters.filter((lt) => lt.g);
  const step = Math.min(0.055, 0.28 / Math.max(1, visibleLetters.length));
  const letters = visibleLetters.map((lt, idx) => ({
    ...lt,
    cx: x0 + (lt.x + lt.w / 2) * baseScale,
    cy: y0 + totalH / 2,
    born: DROP_START + idx * step,
    landed: false,
  }));
  const allLandedAt = DROP_START + (letters.length - 1) * step + 0.14;

  // 外围周期性星芒（避开文字正中心）
  const twinkles = Array.from({ length: 10 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * R.range(totalW * 0.22, Math.min(144, totalW * 0.56 + 24));
    const ty = (i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : R.sign()) * R.range(totalH * 0.42 + 6, 46);
    return {
      x: tx,
      y: ty,
      t0: allLandedAt + 0.08 + i * 0.15,
      dur: R.range(0.32, 0.48),
      arm: R.range(3.5, 6.2),
    };
  });

  // 两侧彩纸
  const confettiColors = [C[5], C[6], C[4], hex("#ff5a52"), hex("#5ce0ff"), hex("#96ff6b")];
  const confetti = Array.from({ length: 24 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const ang = side < 0 ? R.range(-2.45, -1.75) : R.range(-1.39, -0.69);
    const sp = R.range(72, 128);
    return {
      born: allLandedAt - 0.04 + R.range(0, 0.14),
      life: R.range(1.15, 1.85),
      x0: side * (Math.min(130, totalW * 0.46 + 10) + R.range(-2, 8)),
      y0: R.range(-4, 14),
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      c: confettiColors[i % confettiColors.length],
      phase: R.range(0, TAU),
      spin: R.range(7, 13),
    };
  });

  let t = 0;
  let burstDone = false;

  return {
    update(dt) {
      t += dt;
      for (const lt of letters) {
        if (!lt.landed && t >= lt.born + 0.09) {
          lt.landed = true;
          lights.add(lt.cx, lt.cy, 22, C[5], 0.45, 0.22);
          for (let k = 0; k < 3; k++) {
            const a = R.range(0, TAU);
            const sp = R.range(45, 100);
            ps.spawn(
              P.SPARK,
              lt.cx + R.range(-4, 4),
              lt.cy + R.range(-6, 6),
              Math.cos(a) * sp,
              Math.sin(a) * sp - 15,
              R.range(0.22, 0.42)
            );
          }
        }
      }
      if (!burstDone && t >= allLandedAt) {
        burstDone = true;
        lights.add(0, 0, 92, C[4], 0.65, 0.45);
        lights.add(0, 0, 48, WHITE, 0.55, 0.14);
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU + R.range(-0.15, 0.15);
          const sp = R.range(80, 160);
          ps.spawn(
            P.STAR,
            Math.cos(a) * (totalW * 0.26),
            Math.sin(a) * (totalH * 0.34),
            Math.cos(a) * sp,
            Math.sin(a) * sp * 0.62,
            R.range(0.3, 0.55),
            R.pick([WHITE, C[6], C[5]]),
            i % 3 === 0 ? R.range(1.4, 2.2) : 0.7
          );
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      if (t <= 0 || (!o.hold && t >= meta.duration)) return;
      const fade = o.hold ? 1 : 1 - smooth(EXIT_START, meta.duration - 0.04, t);
      if (fade <= 0.01) return;

      const [jx, jy] = shake(t, 2.2, allLandedAt - 0.02, 0.18, o.seed);

      // 底层柔光烘托（定格期带轻微呼吸）
      const breath = 0.9 + 0.1 * Math.sin(t * 4.2);
      const ambient = smooth(0.06, 0.42, t) * fade * breath;
      p.glow(0, 2, totalW * 0.62, C[3], 0.22 * ambient);
      p.glow(0, 0, totalW * 0.42, C[5], 0.14 * ambient);

      // 锯齿爆裂金芒底（实心三层色阶，在落定瞬间弹开随后利落收束）
      const burstIn = ease.outBack(seg(t, allLandedAt - 0.05, allLandedAt + 0.14), 1.6);
      const burstOut = 1 - smooth(allLandedAt + 0.34, allLandedAt + 0.72, t);
      if (burstIn > 0.01 && burstOut > 0.02) {
        const s = burstIn * (0.72 + 0.28 * burstOut);
        const rx = (totalW * 0.44 + 14) * s;
        const ry = (totalH * 0.62 + 12) * s;
        const hot = t >= allLandedAt - 0.02 && t < allLandedAt + 0.07;
        const outerPts = star(0, 0, 0.64, 1.0, 14).map(([px, py]) => [jx + px * (rx + 2), jy + 1 + py * (ry + 2)]);
        const midPts = star(0, 0, 0.64, 1.0, 14).map(([px, py]) => [jx + px * rx, jy + 1 + py * ry]);
        const innerPts = star(0, 0, 0.62, 0.82, 14).map(([px, py]) => [jx + px * rx, jy + 1 + py * ry]);
        const ba = fade * burstOut;
        p.poly(outerPts, C[0], ba);
        p.poly(midPts, hot ? WHITE : C[4], ba);
        p.poly(innerPts, hot ? C[6] : C[2], ba);
      }

      // 落定后的放射细金线
      const rayK = Math.sin(Math.PI * seg(t, allLandedAt - 0.04, allLandedAt + 0.92));
      if (rayK > 0.02) {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU + 0.1;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const r0x = totalW * 0.36;
          const r0y = totalH * 0.56;
          const len = (i % 2 === 0 ? 22 : 12) * rayK;
          p.line(
            jx + ca * r0x,
            jy + sa * r0y,
            jx + ca * (r0x + len),
            jy + sa * (r0y + len * 0.62),
            i % 2 === 0 ? C[6] : C[4],
            rayK * 0.85 * fade
          );
        }
      }

      // 爆发冲击椭圆环
      const rk = seg(t, allLandedAt - 0.02, allLandedAt + 0.32);
      if (rk > 0 && rk < 1) {
        const rx = Math.min(148, totalW * 0.36 + 44 * ease.outCubic(rk));
        const ry = Math.min(54, totalH * 0.44 + 26 * ease.outCubic(rk));
        p.ellipse(
          jx,
          jy,
          rx,
          ry,
          rk < 0.25 ? WHITE : C[5],
          (d) => (d > 1 - 2.2 / Math.max(rx, ry) ? (1 - rk) * 1.15 * fade : 0)
        );
      }

      // 两侧彩纸
      for (const cf of confetti) {
        const age = t - cf.born;
        if (age < 0 || age > cf.life) continue;
        const drag = 1 - Math.exp(-age * 2.4);
        const x = cf.x0 + (cf.vx / 2.6) * drag;
        const y = cf.y0 + (cf.vy / 2.6) * drag + 26 * age * age;
        if (Math.abs(x) > 152 || Math.abs(y) > 58) continue;
        const a = (1 - smooth(cf.life - 0.42, cf.life, age)) * fade;
        const w = 1 + Math.round(2 * Math.abs(Math.cos(age * cf.spin + cf.phase)));
        p.rect(x, y, w, 2, cf.c, a);
      }

      // 主标题大字：逐字从上方放大砸入 + 白闪 + 弹跳定格
      const items = [];
      for (const lt of letters) {
        const age = t - lt.born;
        if (age < 0) continue;
        const u = clamp(age / 0.16);
        const pop = ease.outBack(u, 2.2);
        const s = baseScale * (1.36 - 0.36 * pop);
        const w = lt.w * s;
        const h = lt.h * s;
        const dropOffset = (1 - ease.outQuad(u)) * -15;
        const flash = age < 0.08 ? 1 : age < 0.14 ? 0.45 : 0;
        items.push({
          g: lt.g,
          x: lt.cx - w / 2 + jx,
          y: lt.cy - h / 2 + dropOffset + jy,
          sx: s,
          sy: s,
          a: fade,
          flash,
        });
      }

      const sh = seg(t, SHINE_START, SHINE_END);
      const shine = sh > 0 && sh < 1 ? x0 - 16 + (totalW + 32) * ease.inOutSine(sh) : null;

      drawWord(p, items, {
        fill: [C[2], C[3], C[4], C[5], C[6]],
        edge: C[7],
        under: C[1],
        outline: C[0],
        ow: 2,
        shadow: hex("#160502"),
        shine,
        shineY: y0,
        glint: C[6],
      });

      if (shine !== null && shine > x0 && shine < x0 + totalW) {
        p.glowLine(shine, y0, shine + 12, y0 + totalH, 9, C[6], 0.25 * fade);
      }

      // 扫光离开右边缘时的星芒高光点
      const glintU = (t - (SHINE_END - 0.06)) / 0.28;
      if (glintU > 0 && glintU < 1) {
        sparkle(p, x0 + totalW - 2, y0 + 4, 8 * Math.sin(glintU * Math.PI), WHITE, C[5], 0.78 * fade);
      }

      // 下方双层金装饰细线
      const barK = ease.outCubic(seg(t, allLandedAt, allLandedAt + 0.32));
      if (barK > 0.01) {
        const halfBar = Math.min(110, totalW * 0.44) * barK;
        const by = y0 + totalH + 10;
        p.line(-halfBar, by + 1, halfBar, by + 1, C[0], fade);
        p.line(-halfBar, by, halfBar, by, C[3], fade);
        p.line(-halfBar + 6, by - 1, halfBar - 6, by - 1, C[6], fade);
        p.px(-halfBar - 2, by, C[5]);
        p.px(halfBar + 2, by, C[5]);
      }

      for (const tw of twinkles) {
        const u = (t - tw.t0) / tw.dur;
        if (u > 0 && u < 1) {
          sparkle(p, tw.x, tw.y, tw.arm * Math.pow(Math.sin(u * Math.PI), 0.75), WHITE, C[5], 0.65 * fade);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
