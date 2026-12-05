import {calibratePageGeometry, type MarkerPair} from './physicalPage.ts';
import {createPageEdgeScanner, createPageEdgeTracker, type EdgeCalibration, type LumaFrame} from './pageEdge.ts';

type EdgePoint = {x: number; y: number};
type CalibrationSample = {
  calibration?: EdgeCalibration;
  guides?: readonly MarkerPair[];
  status: 'steady' | 'flat' | 'ready' | 'turning' | 'retry';
};

const stationaryFrames = 4;
const maxTurnMs = 8500;
const slopes = Array.from({length: 41}, (_, i) => (i - 20) * .04);

// Vote for a long, nearly vertical edge, then fit it to its supporting pixels.
function fitEdge(points: EdgePoint[], width: number, height: number): MarkerPair | undefined {
  const center = height / 2;
  const bins = Math.ceil(width / 2) + Math.ceil(height / 2) + 1;
  const offset = Math.ceil(height / 4);
  const votes = new Uint16Array(bins);
  const lastRow = new Int32Array(bins);
  let best = 0, slope = 0, intercept = 0;
  for (const candidate of slopes) {
    votes.fill(0);
    lastRow.fill(-1);
    for (const {x, y} of points) {
      const bin = Math.round((x - candidate * (y - center)) / 2) + offset;
      if (lastRow[bin] === y) continue;
      lastRow[bin] = y;
      const count = ++votes[bin];
      if (count > best) {
        best = count;
        slope = candidate;
        intercept = (bin - offset) * 2;
      }
    }
  }
  if (best < height * .08) return;
  const support = points.filter(({x, y}) => Math.abs(x - intercept - slope * (y - center)) <= 2.5);
  let first = 0, last = 0, runStart = 0;
  for (let i = 1; i <= support.length; i++) {
    if (i < support.length && support[i].y - support[i - 1].y <= 14) continue;
    if (support[i - 1].y - support[runStart].y > support[last].y - support[first].y) {
      first = runStart;
      last = i - 1;
    }
    runStart = i;
  }
  const lo = support[first].y, hi = support[last].y;
  if (hi - lo < height * .18) return;
  let sy = 0, sx = 0, syy = 0, sxy = 0;
  for (let i = first; i <= last; i++) {
    const {x, y} = support[i];
    sy += y;
    sx += x;
    syy += y * y;
    sxy += x * y;
  }
  const n = last - first + 1;
  if (n < (hi - lo) * .30) return;
  const fittedSlope = (sxy - sx * sy / n) / (syy - sy * sy / n);
  return [lo, hi].map(y => ({x: (sx / n + fittedSlope * (y - sy / n)) / width, y: y / height})) as MarkerPair;
}

function flatEdgeCandidates(points: EdgePoint[], {pixels, width, height}: LumaFrame, inward: number) {
  const candidates: {pair: MarkerPair; score: number}[] = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    const pair = fitEdge(points, width, height);
    if (!pair) break;
    const [top, bottom] = pair;
    const slope = (bottom.x - top.x) * width / ((bottom.y - top.y) * height);
    points = points.filter(({x, y}) => Math.abs(x - top.x * width - slope * (y - top.y * height)) > 6);

    // A paper edge should have a top and bottom. Probe just inside the
    // fitted line to separate it from longer parallel objects nearby.
    const ends = pair.map(({x, y}, i) => {
      let strongest = 0, offset = 0;
      const vertical = i === 0 ? 1 : -1;
      const contrastCap = 24;
      for (let distance = -12; distance <= height * .12; distance += 2) {
        const dy = -distance * vertical;
        const row = Math.round(y * height) + dy;
        if (row < 6 || row >= height - 6) continue;
        let contrast = 0;
        for (const dx of [10, 16, 22]) {
          const column = Math.round(x * width + slope * dy) + dx * inward;
          if (column < 0 || column >= width) continue;
          const paper = pixels[(row + 6 * vertical) * width + column];
          const outside = pixels[(row - 6 * vertical) * width + column];
          contrast += Math.min(contrastCap, Math.max(0, paper - outside));
        }
        const strength = contrast / (3 * contrastCap) - Math.abs(dy) / height;
        if (strength <= strongest) continue;
        strongest = strength;
        offset = dy;
      }
      const corner = strongest >= .40 ? {x: x + slope * offset / width, y: y + offset / height} : {x, y};
      return {strength: strongest, corner};
    });
    const [first, last] = ends;
    const score = bottom.y - top.y + .6 * Math.min(first.strength, last.strength);
    candidates.push({pair: [first.corner, last.corner], score});
  }
  return candidates;
}

export function findFlatPageEdges(frame: LumaFrame) {
  const {pixels, width, height} = frame;
  const left: EdgePoint[] = [], right: EdgePoint[] = [];
  for (let y = 4; y < height - 4; y += 2) {
    const row = y * width;
    for (let x = 16; x < width - 16; x++) {
      const i = row + x;
      const gradient = pixels[i] - pixels[i - 1];
      if (Math.abs(gradient) < 8) continue;
      const inside = gradient > 0 ? 1 : -1;
      const paper = (pixels[i + 4 * inside] + pixels[i + 8 * inside] + pixels[i + 16 * inside]) / 3;
      const outside = (pixels[i - 2 * inside] + pixels[i - 4 * inside]) / 2;
      // The page and the tabletop can both be bright. Look for a sustained
      // local transition into the paper instead of the first bright pixel.
      if (paper < 105 || paper - outside < 17) continue;
      (inside > 0 ? left : right).push({x, y});
    }
  }
  const leftCandidates = flatEdgeCandidates(left, frame, 1);
  const rightCandidates = flatEdgeCandidates(right, frame, -1);
  let best: readonly [MarkerPair, MarkerPair] | undefined, bestScore = 0;
  for (const {pair: a, score: leftScore} of leftCandidates) {
    for (const {pair: b, score: rightScore} of rightCandidates) {
      if (!b.every((point, i) => point.x - a[i].x >= .18 && Math.abs(point.y - a[i].y) < .18)) continue;
      // Favor the outer spread over a narrow pair that terminates at the spine.
      const spreadWidth = (b[0].x - a[0].x + b[1].x - a[1].x) / 2;
      const score = leftScore + rightScore + .8 * spreadWidth;
      if (score <= bestScore) continue;
      best = [a, b];
      bestScore = score;
    }
  }
  return best;
}

function movingEdge({pixels, width, height}: LumaFrame, base: Uint8Array) {
  const points: EdgePoint[] = [];
  for (let y = 4; y < height - 4; y += 2) {
    const row = y * width;
    for (let x = 5; x < width - 5; x++) {
      const i = row + x;
      const gradient = Math.abs(pixels[i] - pixels[i - 1]);
      if (gradient < 14) continue;
      const a = i - 3, b = i + 3;
      const contrast = Math.abs(pixels[a] - pixels[b]);
      const fixed = Math.abs(base[a] - base[b]);
      if (contrast - fixed < 27 || Math.max(pixels[a], pixels[b]) < 105) continue;
      points.push({x, y});
    }
  }
  return fitEdge(points, width, height);
}

function changed(a: LumaFrame, b: LumaFrame, threshold = 18) {
  let count = 0;
  for (let i = 0; i < a.pixels.length; i += 5) {
    if (Math.abs(a.pixels[i] - b.pixels[i]) > threshold) count++;
  }
  return count * 5 / a.pixels.length;
}

function pairError(a: MarkerPair, b: MarkerPair) {
  return Math.hypot(a[0].x - b[0].x, a[0].y - b[0].y, a[1].x - b[1].x, a[1].y - b[1].y);
}

function lift(pair: MarkerPair, left: MarkerPair, right: MarkerPair) {
  return pair.reduce((sum, p, i) => {
    const a = left[i], b = right[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    return sum + Math.abs(dx * (p.y - a.y) - dy * (p.x - a.x)) / Math.hypot(dx, dy);
  }, 0);
}

function playbackScore(scan: ReturnType<typeof createPageEdgeScanner>, motion: LumaFrame[], start: LumaFrame, end: LumaFrame) {
  const tracker = createPageEdgeTracker();
  const frames = [...Array<LumaFrame>(5).fill(start), ...motion, ...Array<LumaFrame>(6).fill(end)];
  let maximum = 0, total = 0, landed = false;
  let phases = 0;
  for (const [i, frame] of frames.entries()) {
    const data = scan(frame);
    if (!data) return 0;
    const event = tracker.sample(data, i * 68, true);
    if (event?.kind === 'track') {
      total++;
      const progress = event.progress;
      if (phases === 0 && progress < .35) phases++;
      if (phases === 1 && progress > .40 && progress < .60) phases++;
      if (phases === 2 && progress > .65) phases++;
      maximum = Math.max(maximum, progress);
    }
    if (event?.kind === 'land') landed = event.complete;
  }
  return phases === 3 && landed && maximum > .74 ? total : 0;
}

function fitTurn(samples: {pair: MarkerPair; index: number}[], frames: LumaFrame[], edges: readonly [MarkerPair, MarkerPair],
  start: LumaFrame, end: LumaFrame): EdgeCalibration | undefined {
  if (samples.length < 7) return;
  const [left, right] = edges;
  const peak = samples.map(({pair}) => lift(pair, left, right));
  const maximum = Math.max(...peak);
  if (maximum < .035) return;
  const ranked = samples.filter(({index}, i) => peak[i] >= maximum * .67 &&
    index > frames.length * .18 && index < frames.length * .83)
    .sort((a, b) => Math.abs(a.index - frames.length / 2) - Math.abs(b.index - frames.length / 2));
  const reverseFrames = [...frames].reverse();
  let best: EdgeCalibration | undefined, bestScore = 0;
  for (const {pair, index} of ranked.slice(0, 14)) {
    const geometry = calibratePageGeometry([left, pair, right]);
    if (!geometry) continue;
    // Replay the observed turn and its reverse through the regular tracker.
    const calibration: EdgeCalibration = {...geometry, flatFrames: [start, end]};
    const scan = createPageEdgeScanner(calibration);
    const forward = playbackScore(scan, frames, start, end);
    if (!forward) continue;
    const backward = playbackScore(scan, reverseFrames, end, start);
    if (!backward) continue;
    const score = forward + backward - Math.abs(index - frames.length / 2) * .28;
    if (score <= bestScore) continue;
    best = calibration;
    bestScore = score;
  }
  return best;
}

export function createPageAutoCalibrator() {
  let previous: LumaFrame | undefined;
  let baseline: LumaFrame | undefined;
  let edges: ReturnType<typeof findFlatPageEdges>;
  let still = 0, lastTime = -Infinity, started = 0;
  let samples: {pair: MarkerPair; index: number}[] = [];
  let motion: LumaFrame[] = [];
  let retry = false, waitingForFlat = false;

  return (frame: LumaFrame, time: number): CalibrationSample | undefined => {
    if (time - lastTime < 65) return;
    lastTime = time;
    if (previous?.width !== frame.width || previous?.height !== frame.height) {
      baseline = edges = undefined;
      still = started = 0;
      samples = [];
      motion = [];
      retry = waitingForFlat = false;
    }
    still = previous && (baseline
      ? changed(frame, previous, 9) < .0025
      : changed(frame, previous, 14) < .015) ? still + 1 : 0;
    previous = frame;
    if (!baseline || !edges) {
      if (still < stationaryFrames) return {status: 'steady'};
      edges = findFlatPageEdges(frame);
      if (!edges) return {status: 'flat'};
      baseline = frame;
      return {status: 'ready', guides: edges};
    }

    const change = changed(frame, baseline);
    if (waitingForFlat) {
      waitingForFlat = still < stationaryFrames || change >= .010;
      return {status: 'retry'};
    }
    if (!started && change < .009) return {status: retry ? 'retry' : 'ready', guides: edges};
    if (!started) started = time;
    if ((still >= stationaryFrames && change < .010) || time - started > maxTurnMs) {
      const landed = still >= stationaryFrames && change < .010;
      const calibration = landed ? fitTurn(samples, motion, edges, baseline, frame) : undefined;
      if (landed) baseline = frame;
      waitingForFlat = !landed;
      started = 0;
      samples = [];
      motion = [];
      retry = true;
      if (calibration) return {status: 'ready', calibration};
      return {status: 'retry'};
    }

    const guide = movingEdge(frame, baseline.pixels);
    if (guide && (!samples.length || pairError(guide, samples[samples.length - 1].pair) > .007)) {
      samples.push({pair: guide, index: motion.length});
    }
    motion.push(frame);
    return {status: 'turning', guides: guide && [guide]};
  };
}
