import type {LumaFrame} from './pageEdge';
import type {Point} from './physicalPage';

export type BookRegion = {left: number; top: number; right: number; bottom: number};

export function bookPaperFrame({width, height, data}: ImageData): LumaFrame {
  const pixels = new Uint8Array(width * height);
  for (let i = 0; i < pixels.length; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const luma = (r * 77 + g * 150 + b * 29) >> 8;
    // Neutral and cream paper retain their brightness; cool backgrounds lose weight.
    pixels[i] = Math.max(0, luma - 2 * Math.max(0, b - g) - Math.max(0, b - r - 10));
  }
  return {width, height, pixels};
}

function overlap(a: BookRegion, b: BookRegion) {
  const intersection = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const area = (region: BookRegion) => (region.right - region.left) * (region.bottom - region.top);
  return intersection / (area(a) + area(b) - intersection);
}

export function bookStartTop(region: BookRegion, palm = false) {
  const readerMargin = Math.min(.12, Math.max(.065, (region.bottom - region.top) * .25));
  return Math.max(0, region.top - readerMargin - (palm ? .025 : 0));
}

export function isNearBook(region: BookRegion, point: Point, palm = false) {
  return point.x >= region.left - .02 && point.x <= region.right + .02 &&
    point.y >= bookStartTop(region, palm) && point.y <= region.bottom + (palm ? .045 : .025);
}

export function findBookRegion({pixels, width, height}: LumaFrame): BookRegion | undefined {
  const candidates: {rect: BookRegion; score: number}[] = [];
  const visited = new Uint8Array(pixels.length);
  const queue = new Int32Array(pixels.length);
  const rows = new Uint16Array(height);
  for (const threshold of [125, 136, 150, 160, 192]) {
    visited.fill(0);
    for (let i = 0; i < pixels.length; i++) {
      if (visited[i] || pixels[i] < threshold) continue;
      let count = 1, x0 = width, y0 = height, x1 = 0, y1 = 0;
      let rim = 0, outsideContrast = 0;
      queue[0] = i;
      visited[i] = 1;
      for (let k = 0; k < count; k++) {
        const index = queue[k], x = index % width, y = Math.floor(index / width);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (const next of [x > 0 ? index - 1 : -1, x + 1 < width ? index + 1 : -1,
          y > 0 ? index - width : -1, y + 1 < height ? index + width : -1]) {
          if (next < 0) continue;
          if (pixels[next] < threshold) {
            rim++;
            outsideContrast += pixels[index] - pixels[next];
          } else if (!visited[next]) {
            visited[next] = 1;
            queue[count++] = next;
          }
        }
      }
      if (x0 < 2 || y0 < 2 || x1 >= width - 2 || y1 >= height - 2 ||
          x1 - x0 + 1 < width * .17 || count < width * height * .006 || outsideContrast < rim * 15) continue;
      // Ignore narrow attachments where the segmented paper touches a highlight on the table.
      rows.fill(0);
      let widest = 0;
      for (let k = 0; k < count; k++) {
        const y = Math.floor(queue[k] / width);
        widest = Math.max(widest, ++rows[y]);
      }
      while (rows[y0] < widest * .53) y0++;
      while (rows[y1] < widest * .53) y1--;
      x0 = width;
      x1 = 0;
      let paperArea = 0;
      for (let k = 0; k < count; k++) {
        const index = queue[k], y = Math.floor(index / width);
        if (y < y0 || y > y1) continue;
        const x = index % width;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        paperArea++;
      }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const coverage = paperArea / (w * h);
      if (w < width * .17 || h < height * .04 || w < h * 1.15 || w > h * 13 || coverage < .62) continue;
      const rect = {left: x0 / width, top: y0 / height, right: (x1 + 1) / width, bottom: (y1 + 1) / height};
      const centerOffset = Math.abs((rect.left + rect.right) / 2 - .5);
      const score = w / width * coverage * (1 - centerOffset) * (rect.bottom >= .48 ? 1 : .55);
      candidates.push({rect, score});
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const distinct: typeof candidates = [];
  for (const candidate of candidates) {
    if (!distinct.some(other => overlap(candidate.rect, other.rect) >= .55)) distinct.push(candidate);
  }
  const paired = [...distinct];
  for (const {rect: a, score: aScore} of distinct) {
    for (const {rect: b, score: bScore} of distinct) {
      const gap = b.left - a.right;
      const aw = a.right - a.left, bw = b.right - b.left;
      if (gap < 0 || gap > .065 || Math.abs(a.top - b.top) > .045 || Math.abs(a.bottom - b.bottom) > .045 ||
          Math.min(aw, bw) < .58 * Math.max(aw, bw)) continue;
      paired.push({
        rect: {left: a.left, right: b.right, top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom)},
        score: aScore + bScore,
      });
    }
  }
  paired.sort((a, b) => b.score - a.score);
  const best = paired[0];
  if (!best || paired.some(c => c.score >= best.score * .85 && overlap(c.rect, best.rect) < .35)) return;
  return best.rect;
}

export function createBookRegionTracker() {
  let candidate: BookRegion | undefined, region: BookRegion | undefined;
  let observations = 0, lastConfirmed = -Infinity;
  return {
    sample(frame: LumaFrame, time: number) {
      let next = findBookRegion(frame);
      if (region && next && next.left >= region.left - .025 && next.right <= region.right + .025 &&
          next.top >= region.top - .025 && next.bottom <= region.bottom + .025 && overlap(region, next) < .65 &&
          time - lastConfirmed <= 620) next = undefined;
      if (!next) {
        candidate = undefined;
        observations = 0;
        if (time - lastConfirmed > 620) region = undefined;
      } else if (region && overlap(region, next) >= .65) {
        region = candidate = next;
        observations = 0;
        lastConfirmed = time;
      } else {
        region = undefined;
        observations = candidate && overlap(candidate, next) >= .65 ? observations + 1 : 1;
        candidate = next;
        if (observations >= 3) {
          region = next;
          lastConfirmed = time;
        }
      }
      return region;
    },
  };
}
