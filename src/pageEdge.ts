import type {MarkerPair, PageTurnEvent, Point} from './physicalPage';

export type LumaFrame = {width: number; height: number; pixels: Uint8Array};
export type EdgeCalibration = {path: MarkerPair[]; hinge: MarkerPair; flatFrames: [LumaFrame, LumaFrame]};
export type EdgeScan = {scores: Float32Array; flat: boolean};

export function pageLuma({width, height, data}: ImageData): LumaFrame {
  const pixels = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < pixels.length; i++, j += 4) {
    pixels[i] = (77 * data[j] + 150 * data[j + 1] + 29 * data[j + 2]) >> 8;
  }
  return {width, height, pixels};
}

export function createPageEdgeScanner({path, hinge, flatFrames}: EdgeCalibration) {
  const {width, height} = flatFrames[0];
  const points = path.flat();
  const x0 = Math.max(0, Math.floor(Math.min(...points.map(p => p.x)) * width) - 5);
  const x1 = Math.min(width - 1, Math.ceil(Math.max(...points.map(p => p.x)) * width) + 5);
  const y0 = Math.max(0, Math.floor(Math.min(...points.map(p => p.y)) * height) - 5);
  const y1 = Math.min(height - 1, Math.ceil(Math.max(...points.map(p => p.y)) * height) + 5);
  const references = flatFrames.map(frame => frame.pixels);
  const offsets = [-6, -4, -2, 0, 2, 4, 6];
  const sampleCount = 14;

  // Precompute oriented contrast probes along each possible projection.
  // Flat references suppress edges from the stationary book and the table.
  function index(x: number, y: number) {
    const ix = Math.round(x), iy = Math.round(y);
    return ix >= 0 && ix < width && iy >= 0 && iy < height ? iy * width + ix : -1;
  }
  function lineProbes(start: Point, end: Point, count: number, span: [number, number]) {
    const dx = (end.x - start.x) * width, dy = (end.y - start.y) * height;
    const length = Math.hypot(dx, dy);
    if (length < count * 2) return [];
    const nx = dy / length, ny = -dx / length;
    return offsets.map(offset => Array.from({length: count}, (_, i) => {
      const fraction = span[0] + i * (span[1] - span[0]) / (count - 1);
      const x = start.x * width + dx * fraction + offset * nx;
      const y = start.y * height + dy * fraction + offset * ny;
      const a = index(x - 2 * nx, y - 2 * ny), b = index(x + 2 * nx, y + 2 * ny);
      if (a < 0 || b < 0) return;
      const staticContrast = Math.max(...references.map(p => Math.abs(p[a] - p[b])));
      if (staticContrast > 25) return;
      return {a, b, threshold: Math.max(10, staticContrast + 7)};
    }).filter(p => p !== undefined));
  }
  const probes = path.map(([top, bottom]) => ({
    outside: lineProbes(top, bottom, sampleCount, [.09, .91]),
    top: lineProbes(top, hinge[0], 6, [.08, .7]),
    bottom: lineProbes(bottom, hinge[1], 6, [.08, .7]),
  }));

  return ({width: w, height: h, pixels}: LumaFrame): EdgeScan | undefined => {
    if (w !== width || h !== height) return;
    const scores = new Float32Array(path.length);
    function contrastScore(strips: ReturnType<typeof lineProbes>, minimum: number, total: number, offsetCost: number) {
      let best = 0;
      for (const [strip, samples] of strips.entries()) {
        let positive = 0, negative = 0, positiveCount = 0, negativeCount = 0;
        for (const {a, b, threshold} of samples) {
          const contrast = pixels[a] - pixels[b];
          if (contrast > threshold) {
            positive += Math.min(55, contrast);
            positiveCount++;
          } else if (contrast < -threshold) {
            negative += Math.min(55, -contrast);
            negativeCount++;
          }
        }
        const strength = Math.max(positiveCount >= minimum ? positive : 0, negativeCount >= minimum ? negative : 0);
        best = Math.max(best, strength / total - Math.abs(offsets[strip]) * offsetCost);
      }
      return best;
    }
    for (const [step, strips] of probes.entries()) {
      // The two short sides help disambiguate oblique views where the
      // projection of the long outer edge doubles back on itself.
      const outer = contrastScore(strips.outside, 8, sampleCount, 1);
      if (outer < 7) continue;
      const top = contrastScore(strips.top, 3, 6, 1.4);
      const bottom = contrastScore(strips.bottom, 3, 6, 1.4);
      scores[step] = outer + (top + bottom) * .42;
    }

    let count = 0, leftChanged = 0, rightChanged = 0;
    for (let y = y0; y <= y1; y += 5) {
      for (let x = x0; x <= x1; x += 5) {
        const i = y * width + x;
        if (Math.abs(pixels[i] - references[0][i]) >= 28) leftChanged++;
        if (Math.abs(pixels[i] - references[1][i]) >= 28) rightChanged++;
        count++;
      }
    }
    return {scores, flat: Math.min(leftChanged, rightChanged) <= count * .065};
  };
}

export function createPageEdgeTracker() {
  let direction: -1 | 1 | undefined;
  let step = 0, lastSeen = 0, candidate: number | undefined;
  let flatFrames = 0, armed = false;
  const landingRange = 30;
  const startRange = 52;

  function reset() {
    direction = candidate = undefined;
    flatFrames = 0;
    armed = false;
  }

  return {
    reset,
    sample({scores, flat}: EdgeScan, time: number, enabled: boolean): PageTurnEvent | undefined {
      if (!enabled) {
        reset();
        return;
      }
      const end = scores.length - 1;
      let best: number | undefined, strength = 13;
      let lifted = false;
      for (let i = 8; i < end - 7; i++) {
        const score = scores[i];
        if (score <= 13) continue;
        lifted = true;
        if (direction ? Math.abs(i - step) > 42 : Math.min(i, end - i) > startRange) continue;
        const adjusted = score - (direction ? Math.abs(i - step) * .15 : 0);
        if (adjusted > strength) {
          best = i;
          strength = adjusted;
        }
      }
      if (!armed) {
        flatFrames = flat && !lifted ? flatFrames + 1 : 0;
        if (flatFrames >= 3) {
          armed = true;
          flatFrames = 0;
        }
        return;
      }
      if (direction === undefined) {
        if (best === undefined || (flat && Math.min(best, end - best) > 30)) {
          candidate = undefined;
          return;
        }
        if (candidate === undefined || Math.abs(best - candidate) > 24) {
          candidate = best;
          return;
        }
        direction = best > end / 2 ? 1 : -1;
        step = best;
      }

      if (best !== undefined) {
        flatFrames = 0;
        lastSeen = time;
        if (Math.abs(best - step) > 2) step = best;
        return {kind: 'track', direction, progress: (direction === 1 ? end - step : step) / end};
      }
      const nearLeft = step <= landingRange, nearRight = step >= end - landingRange;
      flatFrames = flat && !lifted && (nearLeft || nearRight) ? flatFrames + 1 : 0;
      if (flatFrames >= 5) {
        const complete = direction === 1 ? nearLeft : nearRight;
        reset();
        armed = true;
        return {kind: 'land', complete};
      }
      if (time - lastSeen > 720) {
        reset();
        return {kind: 'cancel'};
      }
    },
  };
}
