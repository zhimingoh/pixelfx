import {
  PAL, fit, cycle, smooth, sparkle, clamp, TAU, WHITE,
} from "../../core/index.js";

export const meta = {
  name: "Mo2 Frozen Ice Block (Top-Down Crystal)",
  desc: "Translucent faceted pixel ice prison block with sharp diagonal specular glints and frosty rim crystals, scaling cleanly over any enemy collider.",
  tags: ["mo2", "ice", "status", "frozen", "loop"],
  size: [96, 96],
  origin: [48, 48],
  duration: 2.0,
  loop: true,
  fps: 12,
  bg: "ground",
  options: {
    palette: PAL.ice,
    seed: 223,
  },
};

const D = 2.0;

// Outer octagonal-crystal silhouette polygon (top-down faceted ice prison)
const OUTER = [
  [-18, -34], [14, -36], [33, -17], [35, 14],
  [17, 34], [-15, 36], [-34, 17], [-35, -15],
];

// Inner raised top-facet polygon (kept ~42% translucent so trapped enemy silhouette remains readable!)
const INNER = [
  [-11, -21], [9, -22], [20, -10], [21, 9],
  [10, 20], [-9, 21], [-21, 10], [-21, -9],
];

// Corner jutting frost crystal shards: [baseX, baseY, tipX, tipY, width]
const SHARDS = [
  [-24, -24, -36, -35, 7],
  [23, -25, 35, -36, 6.5],
  [27, 22, 39, 32, 7],
  [-25, 25, -37, 35, 6.5],
  [2, -35, 5, -43, 6],
  [-34, 0, -42, -3, 5.5],
  [34, -2, 42, 2, 5.5],
];

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function drawFrostShard(p, bx, by, tx, ty, w, C, lit) {
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L, hw = w * 0.5;
  const left = [[bx - nx * hw, by - ny * hw], [tx, ty], [bx, by]];
  const right = [[bx, by], [tx, ty], [bx + nx * hw, by + ny * hw]];
  p.poly(right, lit ? C[4] : C[2], 0.9);
  p.poly(left, lit ? C[6] : C[5], 0.95);
  p.line(bx - nx * hw, by - ny * hw, tx, ty, C[7], 0.95);
  p.line(bx + nx * hw, by + ny * hw, tx, ty, C[1], 0.9);
  p.px(tx, ty, WHITE);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const ph = (t / D) % 1;
  const breathe = 0.5 + 0.5 * Math.sin(ph * TAU);

  // Cold ambient frost aura around the prison block
  p.glow(0, 0, 44, C[4], 0.24 + 0.08 * breathe);

  // Sweeping diagonal white specular sheen band once per loop
  // Sweeps cleanly across (-52..+52) during ph in [0.15..0.65]
  const sweepPos = -58 + smooth(0.12, 0.68, ph) * 116;
  const sweepActive = ph > 0.12 && ph < 0.68 ? Math.sin(((ph - 0.12) / 0.56) * Math.PI) : 0;

  // Render translucent faceted crystal body pixel-by-pixel with true alpha blending
  for (let y = -37; y <= 37; y++) {
    for (let x = -37; x <= 37; x++) {
      if (!pointInPoly(x + 0.5, y + 0.5, OUTER)) continue;
      const inCore = pointInPoly(x + 0.5, y + 0.5, INNER);
      // Diagonal light vector from top-left (-0.7, -0.7)
      const lightDir = (-x * 0.72 - y * 0.72) / 36;
      const diagCoord = x * 0.72 + y * 0.72;
      const sheenDist = Math.abs(diagCoord - sweepPos);
      const sheen = sweepActive * Math.max(0, 1 - sheenDist / 7.5);

      if (inCore) {
        // Center face: ~40-48% translucent so the frozen monster underneath stays clearly visible!
        let col = lightDir > 0.18 ? C[5] : lightDir > -0.2 ? C[4] : C[3];
        let a = 0.42;
        if (sheen > 0.45) {
          col = sheen > 0.78 ? WHITE : C[6];
          a = 0.48 + 0.34 * sheen;
        }
        p.blend(x, y, col, a);
      } else {
        // Outer bevel facets: crisper and slightly more opaque for strong crystal silhouette
        let col;
        if (lightDir > 0.38) col = C[6];
        else if (lightDir > 0.05) col = C[5];
        else if (lightDir > -0.35) col = C[3];
        else col = C[2];
        let a = 0.68;
        if (sheen > 0.38) {
          col = sheen > 0.72 ? WHITE : C[7];
          a = 0.78 + 0.2 * sheen;
        }
        p.blend(x, y, col, a);
      }
    }
  }

  // Sharp beveled facet ridges connecting INNER to OUTER vertices
  for (let i = 0; i < OUTER.length; i++) {
    const next = (i + 1) % OUTER.length;
    const [ox, oy] = OUTER[i], [ox2, oy2] = OUTER[next];
    const [ix, iy] = INNER[i], [ix2, iy2] = INNER[next];
    const topLeft = (ox + oy) < 0;
    // Outer crystal rim (dark outline + bright inner edge)
    p.line(ox, oy, ox2, oy2, topLeft ? C[6] : C[1], 0.95);
    // Inner top-face bevel ridge
    p.line(ix, iy, ix2, iy2, topLeft ? WHITE : C[5], 0.9);
    // Radial facet bevel edge
    p.line(ix, iy, ox, oy, topLeft ? C[7] : C[4], 0.85);
  }

  // Crisp internal ice fracture lines near corners (keeping center clear)
  p.line(-19, -12, -10, -7, C[7], 0.75);
  p.line(-10, -7, -14, -2, C[5], 0.55);
  p.line(18, 11, 10, 15, C[6], 0.7);
  p.line(13, -18, 8, -11, C[7], 0.65);

  // Jutting corner frost crystal spikes
  for (let i = 0; i < SHARDS.length; i++) {
    const [bx, by, tx, ty, w] = SHARDS[i];
    drawFrostShard(p, bx, by, tx, ty, w, C, (tx + ty) < 10);
  }

  // Corner specular star glints twinkling periodically
  const glintVerts = [OUTER[0], OUTER[1], OUTER[2], OUTER[4], INNER[0], INNER[2]];
  for (let i = 0; i < glintVerts.length; i++) {
    const [gx, gy] = glintVerts[i];
    const u = (ph + i * 0.17) % 1;
    if (u < 0.24) {
      const k = Math.sin((u / 0.24) * Math.PI);
      sparkle(p, gx, gy, 2.0 + 3.5 * k, WHITE, C[5], 0.55 * k);
    }
  }

  // Tiny frosty snow motes drifting around the crystal perimeter
  cycle(t, D, 12, o.seed + 5, (r) => r.range(0.9, 1.5), (age, life, r) => {
    const q = age / life;
    const a = r.range(0, TAU);
    const rad = r.range(31, 40) + q * 4;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad - q * 5;
    if (Math.abs(x) > 45 || Math.abs(y) > 45) return;
    const fade = smooth(0, 0.22, q) * (1 - smooth(0.68, 1, q));
    p.dot(x, y, q < 0.5 ? WHITE : C[6], fade * 0.9);
  });
}
