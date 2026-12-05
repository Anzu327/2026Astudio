import type {LumaFrame} from './pageEdge.ts';
import type {Point} from './physicalPage.ts';

type ImageLevel = {width: number; height: number; pixels: Uint8Array};

export function paperPyramid(frame: LumaFrame) {
  const levels: ImageLevel[] = [frame];
  for (let i = 1; i < 3; i++) {
    const parent = levels[i - 1];
    const width = parent.width >> 1, height = parent.height >> 1;
    if (Math.min(width, height) < 18) break;
    const pixels = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = 2 * (y * parent.width + x);
        pixels[y * width + x] = (parent.pixels[p] + parent.pixels[p + 1] +
          parent.pixels[p + parent.width] + parent.pixels[p + parent.width + 1]) >> 2;
      }
    }
    levels.push({width, height, pixels});
  }
  return levels;
}

function intensity({pixels, width}: ImageLevel, x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const u = x - ix, v = y - iy, i = iy * width + ix;
  return (1 - v) * ((1 - u) * pixels[i] + u * pixels[i + 1]) +
    v * ((1 - u) * pixels[i + width] + u * pixels[i + width + 1]);
}

function inBounds({width, height}: ImageLevel, x: number, y: number, margin: number) {
  return x >= margin && y >= margin && x < width - margin - 1 && y < height - margin - 1;
}

function minEigen(xx: number, xy: number, yy: number) {
  return (xx + yy - Math.hypot(xx - yy, 2 * xy)) / 2;
}

export function findPaperFeatures(frame: LumaFrame, bounds: {left: number; top: number; right: number; bottom: number},
  accept: (point: Point) => boolean, maximum: number) {
  const {width, height, pixels} = frame;
  const choices: {point: Point; score: number}[] = [];
  for (let y = Math.max(6, Math.ceil(bounds.top)); y < Math.min(height - 6, bounds.bottom); y += 2) {
    for (let x = Math.max(6, Math.ceil(bounds.left)); x < Math.min(width - 6, bounds.right); x += 2) {
      let xx = 0, xy = 0, yy = 0;
      for (let dy = -2; dy <= 2; dy += 2) {
        for (let dx = -2; dx <= 2; dx += 2) {
          const i = (y + dy) * width + x + dx;
          const gx = pixels[i + 1] - pixels[i - 1], gy = pixels[i + width] - pixels[i - width];
          xx += gx * gx;
          xy += gx * gy;
          yy += gy * gy;
        }
      }
      const score = minEigen(xx, xy, yy);
      const point = {x, y};
      if (score >= 170 && accept(point)) choices.push({point, score});
    }
  }
  choices.sort((a, b) => b.score - a.score);
  const selected: Point[] = [];
  for (const {point} of choices) {
    if (selected.some(p => Math.hypot(p.x - point.x, p.y - point.y) < 9)) continue;
    selected.push(point);
    if (selected.length >= maximum) break;
  }
  return selected;
}

const radius = 3, count = (2 * radius + 1) ** 2;

// Inverse-compositional Lucas–Kanade with a local brightness offset.
function follow(from: ImageLevel[], to: ImageLevel[], start: Point, guess: Point, firstLevel: number) {
  let u = guess.x - start.x, v = guess.y - start.y;
  for (let level = firstLevel; level >= 0; level--) {
    const scale = 2 ** level, src = from[level], dst = to[level];
    const x = start.x / scale, y = start.y / scale;
    if (!inBounds(src, x, y, radius + 1)) {
      if (level) continue;
      return;
    }
    const reference = new Float32Array(count), gx = new Float32Array(count), gy = new Float32Array(count);
    let i = 0, mean = 0, mx = 0, my = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++, i++) {
        const a = x + dx, b = y + dy;
        mean += reference[i] = intensity(src, a, b);
        mx += gx[i] = (intensity(src, a + 1, b) - intensity(src, a - 1, b)) / 2;
        my += gy[i] = (intensity(src, a, b + 1) - intensity(src, a, b - 1)) / 2;
      }
    }
    let xx = 0, xy = 0, yy = 0;
    for (i = 0; i < count; i++) {
      reference[i] -= mean / count;
      gx[i] -= mx / count;
      gy[i] -= my / count;
      xx += gx[i] ** 2;
      xy += gx[i] * gy[i];
      yy += gy[i] ** 2;
    }
    const det = xx * yy - xy * xy;
    if (minEigen(xx, xy, yy) < 85) {
      if (level) continue;
      return;
    }
    let px = x + u / scale, py = y + v / scale, residual = Infinity;
    for (let iteration = 0; iteration < 8; iteration++) {
      if (!inBounds(dst, px, py, radius)) break;
      let bx = 0, by = 0, sum = 0, squares = 0;
      i = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++, i++) {
          const error = intensity(dst, px + dx, py + dy) - reference[i];
          bx += error * gx[i];
          by += error * gy[i];
          sum += error;
          squares += error * error;
        }
      }
      residual = Math.sqrt(Math.max(0, squares / count - (sum / count) ** 2));
      const dx = (yy * bx - xy * by) / det, dy = (xx * by - xy * bx) / det;
      const distance = Math.hypot(dx, dy);
      if (distance > 3.5) break;
      if (distance < .08 || iteration === 7) break;
      px -= dx;
      py -= dy;
    }
    if (!Number.isFinite(residual)) {
      if (level) continue;
      return;
    }
    if (!level && residual > 17) return;
    u = (px - x) * scale;
    v = (py - y) * scale;
  }
  if (Math.hypot(u, v) > 42) return;
  return {x: start.x + u, y: start.y + v};
}

export function followPaperFeature(from: ImageLevel[], to: ImageLevel[], point: Point, velocity?: Point) {
  const guess = velocity ? {x: point.x + velocity.x, y: point.y + velocity.y} : point;
  // A local solve preserves identity on repeated lines. Use the pyramid
  // when the local solve cannot span the motion in this frame.
  for (const level of [0, from.length - 1]) {
    const next = follow(from, to, point, guess, level);
    if (!next) continue;
    const reverse = follow(to, from, next, point, level);
    if (reverse && Math.hypot(reverse.x - point.x, reverse.y - point.y) <= 1.25) return next;
  }
}
