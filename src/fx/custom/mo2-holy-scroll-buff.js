import {
  PAL, fit, cycle, smooth, sparkle, clamp, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Holy Scroll Ally Buff",
  desc: "Golden sacred parchment runes unfurl around an allied hero in a radiant ribbon ring with floating holy sparkles and gentle warm aura.",
  tags: ["mo2", "holy", "buff", "scroll", "loop"],
  size: [112, 128],
  origin: [56, 84],
  duration: 2.0,
  loop: true,
  fps: 24,
  bg: "ground",
  actor: 2,
  options: {
    palette: PAL.holy,
    seed: 176,
  },
};

const D = 2.0;
const SY = 0.62;
const R_RING = 36;
const R_RIBBON = 30;
const RIBBON_Y = -20;

// Draw a 1px elliptical ring split into back/front halves
function ringHalf(p, cx, cy, rx, ry, colFn, alpha, far) {
  const steps = Math.max(48, Math.ceil(rx * 5.2));
  for (let i = 0; i < steps; i++) {
    const g = (i / steps) * TAU;
    if ((Math.sin(g) < 0) !== far) continue;
    const c = typeof colFn === "function" ? colFn(g) : colFn;
    if (c) p.dot(cx + Math.cos(g) * rx, cy + Math.sin(g) * ry, c, alpha);
  }
}

// Golden unfurled sacred parchment ribbon orbiting the hero
function drawRibbon(p, C, ph, far) {
  const spin = ph * TAU;
  const steps = 240;
  for (let i = 0; i < steps; i++) {
    const g = (i / steps) * TAU;
    const s = Math.sin(g);
    if ((s < 0) !== far) continue;
    const x = Math.cos(g) * R_RIBBON;
    const wave = Math.sin(g * 2 - spin * 2) * 3.5;
    const y = Math.round(RIBBON_Y + s * R_RIBBON * 0.34 + wave);
    // Crisp continuous parchment strip with dark-gold border & glowing pixel runes
    const frontAlpha = far ? 0.52 : 0.92;
    const u = ((g - spin) / TAU + 10) % 1;
    const glyphCell = Math.floor(u * 24);
    const glyphSub = (u * 24) - glyphCell;
    const isRuneCol = glyphSub > 0.25 && glyphSub < 0.72;
    const runeRow = (glyphCell % 3) - 1;
    for (let dy = -3; dy <= 3; dy++) {
      const edge = Math.abs(dy) === 3;
      const isRune = isRuneCol && (dy === 0 || dy === runeRow);
      let col;
      if (edge) col = far ? C[2] : C[3];
      else if (isRune) col = far ? C[6] : WHITE;
      else col = far ? C[3] : C[5];
      p.blend(x, y + dy, col, edge ? 0.85 * frontAlpha : 0.62 * frontAlpha);
    }
    if (!far && i % 24 === 0) {
      p.glow(x, y, 7, C[4], 0.16);
    }
  }
}

// Small sacred golden scroll emblem bobbing overhead
function drawScrollCrest(p, x, y, C, ph) {
  const pulse = 0.85 + 0.15 * Math.sin(ph * TAU * 2);
  p.glow(x, y, 18, C[4], 0.32 * pulse);
  // Parchment unfurled body (13x10 px)
  p.rect(x - 6, y - 5, 13, 10, C[1]);
  p.rect(x - 5, y - 4, 11, 8, C[5]);
  p.rect(x - 4, y - 3, 9, 6, C[6]);
  // Top and bottom rolled golden rods
  p.rect(x - 8, y - 6, 17, 2, C[3]);
  p.rect(x - 7, y - 6, 15, 1, C[6]);
  p.rect(x - 8, y + 4, 17, 2, C[3]);
  p.rect(x - 7, y + 4, 15, 1, C[5]);
  // Rod endcaps
  p.px(x - 9, y - 6, C[2]); p.px(x + 9, y - 6, C[2]);
  p.px(x - 9, y + 5, C[2]); p.px(x + 9, y + 5, C[2]);
  // Tiny glowing holy cross / glyph lines inside the scroll
  p.line(x, y - 2, x, y + 2, C[2]);
  p.line(x - 2, y - 1, x + 2, y - 1, C[2]);
  p.px(x, y - 1, WHITE);
  // Glint on upper-left corner
  sparkle(p, x - 6, y - 6, 2.2 + 1.4 * pulse, WHITE, C[5], 0.45);
}

function drawMotes(p, C, t, seed, far) {
  cycle(t, D, 24, seed + 19, (g) => g.range(0.9, 1.5), (age, life, r) => {
    const q = age / life;
    const g0 = r.range(0, TAU);
    const g = g0 + q * r.range(0.7, 1.3);
    if ((Math.sin(g) < 0) !== far) return;
    const rad = r.range(20, R_RING + 3) * (1 - q * 0.15);
    const x = Math.cos(g) * rad;
    const y = Math.sin(g) * rad * SY - q * r.range(38, 66);
    const fade = smooth(0, 0.18, q) * (1 - smooth(0.68, 1, q));
    if (fade <= 0.04) return;
    const big = r.chance(0.28);
    if (big) {
      sparkle(p, x, y, 1.4 + 1.6 * fade, WHITE, C[5], 0.32 * fade);
    } else {
      p.dot(x, y, q < 0.4 ? WHITE : C[6], fade);
      p.glow(x, y, 4, C[4], 0.22 * fade);
    }
  });
}

export function drawBack(p, t, o) {
  const C = fit(o.palette, 8);
  const ph = (t / D) % 1;
  const breathe = 0.5 + 0.5 * Math.sin(ph * TAU * 2);
  const chase = ph * TAU * 2;

  // Gentle golden floor aura (keeps center hero unobstructed)
  p.glow(0, -4, 44, C[4], 0.18 + 0.06 * breathe);
  p.glow(0, -28, 28, C[5], 0.11 + 0.04 * breathe);

  // Far half of ground sacred rune rings
  ringHalf(p, 0, 2, R_RING, R_RING * SY, (g) => {
    const d = Math.abs(Math.atan2(Math.sin(g - chase), Math.cos(g - chase)));
    return d < 0.35 ? WHITE : C[5];
  }, 0.85, true);
  ringHalf(p, 0, 2, R_RING - 5, (R_RING - 5) * SY, C[3], 0.65, true);

  // Far rune pips around ring
  for (let i = 0; i < 12; i++) {
    const g = ph * (TAU / 3) + (i / 12) * TAU;
    if (Math.sin(g) >= 0) continue;
    const x = Math.cos(g) * (R_RING - 2.5);
    const y = 2 + Math.sin(g) * (R_RING - 2.5) * SY;
    p.dot(x, y, i % 2 ? C[5] : C[6], 0.75);
  }

  // Far half of orbiting parchment ribbon
  drawRibbon(p, C, ph, true);
  drawMotes(p, C, t, o.seed, true);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const ph = (t / D) % 1;
  const chase = ph * TAU * 2;
  const bob = Math.sin(ph * TAU) * 2.5;

  // Front half of ground sacred rune rings
  ringHalf(p, 0, 2, R_RING, R_RING * SY, (g) => {
    const d = Math.abs(Math.atan2(Math.sin(g - chase), Math.cos(g - chase)));
    const d2 = Math.abs(Math.atan2(Math.sin(g - (chase + Math.PI)), Math.cos(g - (chase + Math.PI))));
    return d < 0.32 || d2 < 0.32 ? WHITE : C[6];
  }, 0.95, false);
  ringHalf(p, 0, 2, R_RING - 5, (R_RING - 5) * SY, C[4], 0.75, false);

  // Front rune pips
  for (let i = 0; i < 12; i++) {
    const g = ph * (TAU / 3) + (i / 12) * TAU;
    if (Math.sin(g) < 0) continue;
    const x = Math.cos(g) * (R_RING - 2.5);
    const y = 2 + Math.sin(g) * (R_RING - 2.5) * SY;
    p.px(x, y, i % 3 === 0 ? WHITE : C[6]);
  }

  // Two chasing sparkles on the outer ground ring
  for (const g of [chase, chase + Math.PI]) {
    if (Math.sin(g) < -0.15) continue;
    const x = Math.cos(g) * R_RING;
    const y = 2 + Math.sin(g) * R_RING * SY;
    sparkle(p, x, y, 2.5, WHITE, C[5], 0.45);
  }

  // Front half of orbiting golden parchment ribbon (passes cleanly below chest/waist)
  drawRibbon(p, C, ph, false);
  drawMotes(p, C, t, o.seed, false);

  // Floating miniature sacred scroll crest above hero's head
  drawScrollCrest(p, 0, -58 + bob, C, ph);
}
