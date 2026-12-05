import {findFlatPageEdges} from './pageAutoCalibration.ts';
import {findPaperFeatures, followPaperFeature, paperPyramid} from './paperFeatures.ts';
import {createPaperPerspective} from './paperProjection.ts';
import type {LumaFrame} from './pageEdge.ts';
import type {MarkerPair, PageTurnEvent, Point} from './physicalPage.ts';

type SurfaceFrame = {
  status: 'settling' | 'locating' | 'ready' | 'tracking' | 'occluded' | 'landed' | 'returned' | 'lost' | 'moved' | 'arming' | 'unsupported' | 'rearming' | 'busy';
  outlines?: Point[][];
  points?: Point[];
  counts?: [number, number];
  event?: PageTurnEvent;
};

const angleSteps = 60;
const bendAngles = [-1.2, -.6, 0, .6, 1.2];
const heightScales = [.45, .64, .83, 1];
const offsets = [0, -3, 3, -6, 6];
const probesPerSide = 10;
const minimumScore = 15;
const minTracked = 4;
type Side = -1 | 1;
type MaterialPoint = {u: number; v: number};
type Anchor = MaterialPoint & {side: Side; origin: Point; point: Point; velocity?: Point; next?: Point};
const sides = [-1, 1] as const;
const noTexture: ReadonlySet<Side> = new Set();
const distanceBetween = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function motionFraction(a: LumaFrame, b: LumaFrame, indices: number[], threshold: number) {
  let changed = 0;
  for (const i of indices) if (Math.abs(a.pixels[i] - b.pixels[i]) > threshold) changed++;
  return changed / indices.length;
}

function bothStacksMoved(anchors: Anchor[]) {
  const motions = sides.map(side => anchors.filter(a => a.side === side && a.next)
    .map(a => ({x: a.next!.x - a.origin.x, y: a.next!.y - a.origin.y})));
  if (motions.some(points => points.length < 5)) return false;
  function median(points: Point[], axis: keyof Point) {
    return points.map(p => p[axis]).sort((a, b) => a - b)[points.length >> 1];
  }
  const [left, right] = motions.map(points => ({x: median(points, 'x'), y: median(points, 'y')}));
  return Math.hypot(left.x, left.y) > 4 && Math.hypot(right.x, right.y) > 4 &&
    distanceBetween(left, right) < 3.5 &&
    motions.every((points, i) => points.filter(p => distanceBetween(p, i ? right : left) < 3).length >= points.length * .65);
}

// The sheet is an inextensible circular arc extruded along the spine.
// Angle refers to the tangent at mid-width. Each sampled cross-section has
// unit arc length, so a change in bend does not stretch the sheet.
function crossSection(u: number, angle: number, bend: number) {
  const halfSweep = bend * u / 2;
  const radius = u * (halfSweep ? Math.sin(halfSweep) / halfSweep : 1);
  const heading = angle + bend * (u - 1) / 2;
  return {across: -radius * Math.cos(heading), lift: radius * Math.sin(heading)};
}

function createSurfaceModel(frame: LumaFrame, [left, right]: readonly [MarkerPair, MarkerPair]) {
  const {width, height, pixels: flat} = frame;
  const ends = [0, 1].map(i => ({
    x: (left[i].x + right[i].x) * width / 2,
    y: (left[i].y + right[i].y) * height / 2,
    dx: (right[i].x - left[i].x) * width / 2,
    dy: (right[i].y - left[i].y) * height / 2,
  }));
  const perspective = createPaperPerspective(frame, [left, right]);
  function project(end: typeof ends[number], across: number, lift: number) {
    return {x: end.x + end.dx * across + end.dy * lift, y: end.y + end.dy * across - end.dx * lift};
  }
  function position(across: number, lift: number, along: number, scale: number, calibrated: boolean): Point | undefined {
    if (calibrated) return perspective?.(across, lift * scale, along);
    const a = project(ends[0], across, lift * scale), b = project(ends[1], across, lift * scale);
    return {x: a.x + along * (b.x - a.x), y: a.y + along * (b.y - a.y)};
  }
  function index(x: number, y: number) {
    const px = Math.round(x), py = Math.round(y);
    return px >= 0 && px < width && py >= 0 && py < height ? py * width + px : -1;
  }
  function probes(line: Point[]) {
    return line.slice(1, -1).map(({x, y}, i) => {
      const dx = line[i + 2].x - line[i].x, dy = line[i + 2].y - line[i].y;
      const length = Math.hypot(dx, dy);
      if (length < 1) return [];
      const nx = dy / length, ny = -dx / length;
      return offsets.flatMap(offset => {
        const a = index(x + (offset - 2) * nx, y + (offset - 2) * ny);
        const b = index(x + (offset + 2) * nx, y + (offset + 2) * ny);
        if (a < 0 || b < 0) return [];
        const backgroundContrast = Math.abs(flat[a] - flat[b]);
        return backgroundContrast > 32 ? [] : [{a, b, backgroundContrast, penalty: Math.abs(offset) * 2.4}];
      });
    });
  }
  const candidates = Array.from({length: angleSteps + 1}, (_, step) => {
    const angle = step * Math.PI / angleSteps;
    return bendAngles.flatMap((bend, bendIndex) => {
      if (Math.abs(bend / 2) > Math.min(angle, Math.PI - angle)) return [];
      const projections = [
        ...heightScales.map(scale => ({scale, calibrated: false})),
        ...(perspective ? [.86, 1, 1.14].map(scale => ({scale, calibrated: true})) : []),
      ];
      return projections.flatMap(({scale, calibrated}, projectionIndex) => {
        function at(u: number, v: number) {
          const {across, lift} = crossSection(u, angle, bend);
          return position(across, lift, v, scale, calibrated);
        }
        const curves = [0, 1].map(v => Array.from({length: probesPerSide + 2}, (_, i) =>
          at(i / (probesPerSide + 1), v)));
        const outside = Array.from({length: probesPerSide + 2}, (_, i) =>
          at(1, i / (probesPerSide + 1)));
        if (curves.some(line => line.some(p => !p)) || outside.some(p => !p)) return [];
        const [top, bottom] = curves as [Point[], Point[]];
        const lines = [top, bottom, outside as Point[]];
        const boundary = [...top, ...[...bottom].reverse()];
        const area = Math.abs(boundary.reduce((sum, p, i) => {
          const q = boundary[(i + 1) % boundary.length];
          return sum + p.x * q.y - p.y * q.x;
        }, 0)) / 2;
        return [{
          step, bendIndex, projectionIndex, at, area,
          interior: [.21, .38, .57, .76, .90].flatMap(u => [.18, .34, .50, .66, .82].map(v => {
            const p = at(u, v);
            return p ? index(p.x, p.y) : -1;
          })).filter(i => i >= 0),
          probes: lines.map(probes),
          outlines: [top, [top.at(-1)!, bottom.at(-1)!], [...bottom].reverse()]
            .map(line => line.map(({x, y}) => ({x: x / width, y: y / height}))),
        }];
      });
    });
  }).flat();
  type Candidate = typeof candidates[number];

  function scoreSide(pixels: Uint8Array, side: Candidate['probes'][number]) {
    let positive = 0, negative = 0, posCount = 0, negCount = 0;
    for (const sample of side) {
      let pos = 0, neg = 0;
      for (const {a, b, backgroundContrast, penalty} of sample) {
        if (Math.max(pixels[a], pixels[b]) < 105) continue;
        const delta = pixels[a] - pixels[b];
        const strength = Math.min(65, Math.abs(delta) - backgroundContrast) - penalty;
        if (strength < 12) continue;
        if (delta > 0) pos = Math.max(pos, strength);
        else neg = Math.max(neg, strength);
      }
      positive += pos;
      negative += neg;
      if (pos) posCount++;
      if (neg) negCount++;
    }
    return Math.max(posCount >= 4 ? positive : 0, negCount >= 4 ? negative : 0) / probesPerSide;
  }

  function invertSheet(at: (u: number, v: number) => Point | undefined) {
    const steps = 20;
    const rulings = Array.from({length: steps + 1}, (_, i) => [at(i / steps, 0), at(i / steps, 1)]);
    return (point: Point) => {
      let best: MaterialPoint | undefined;
      // Invert each projected strip. If two separated regions project to the
      // same location near a fold, neither is a safe tracking anchor.
      for (let i = 0; i < steps; i++) {
        const [a, c] = rulings[i], [b, d] = rulings[i + 1];
        if (!a || !b || !c || !d) continue;
        for (const [p, q, r, other] of [[a, b, c, false], [d, c, b, true]] as const) {
          const ex = q.x - p.x, ey = q.y - p.y, fx = r.x - p.x, fy = r.y - p.y;
          const det = ex * fy - ey * fx;
          if (Math.abs(det) < 2) continue;
          const x = point.x - p.x, y = point.y - p.y;
          const a = (x * fy - y * fx) / det, b = (ex * y - ey * x) / det;
          if (a < -.03 || b < -.03 || a + b > 1.03) continue;
          let u = (i + (other ? 1 - a : a)) / steps, v = other ? 1 - b : b;
          // Barycentric coordinates initialize the solve. Perspective alters
          // their spacing along the physical sheet, so refine in image space.
          let error = Infinity;
          for (let step = 0; step < 4; step++) {
            const projected = at(u, v);
            if (!projected) break;
            error = distanceBetween(projected, point);
            if (error < .2) break;
            const pu = at(u + .004, v), pv = at(u, v + .004);
            if (!pu || !pv) break;
            const ux = pu.x - projected.x, uy = pu.y - projected.y;
            const vx = pv.x - projected.x, vy = pv.y - projected.y;
            const j = ux * vy - uy * vx;
            if (Math.abs(j) < .001) break;
            const dx = point.x - projected.x, dy = point.y - projected.y;
            u += .004 * (dx * vy - dy * vx) / j;
            v += .004 * (ux * dy - uy * dx) / j;
          }
          if (error > 1 || u < (i - .25) / steps || u > (i + 1.25) / steps || v < 0 || v > 1) continue;
          if (best && Math.abs(best.u - u) >= .12) return;
          best = {u, v};
        }
      }
      return best;
    };
  }

  const xs = [...left, ...right].map(p => p.x * width);
  const ys = [...left, ...right].map(p => p.y * height);
  const rise = Math.max(...ends.map(end => Math.hypot(end.dx, end.dy)));
  const region: number[] = [], exterior: number[] = [], footprint: number[] = [];
  const minX = Math.max(0, Math.floor(Math.min(...xs) - 10)), maxX = Math.min(width, Math.ceil(Math.max(...xs) + 10));
  const minY = Math.max(0, Math.floor(Math.min(...ys) - rise * 1.55)), maxY = Math.min(height, Math.ceil(Math.max(...ys) + 10));
  const perimeter = [left[0], right[0], right[1], left[1]].map(p => ({x: p.x * width, y: p.y * height}));
  const borders = perimeter.map((p, i) => {
    const q = perimeter[(i + 1) % perimeter.length], dx = q.x - p.x, dy = q.y - p.y;
    return {x: p.x, y: p.y, dx, dy, length: Math.hypot(dx, dy)};
  });
  for (let y = minY; y < maxY; y += 3) {
    for (let x = minX; x < maxX; x += 3) {
      const i = y * width + x;
      region.push(i);
      if (borders.some(({x: px, y: py, dx, dy, length}) => dx * (y - py) - dy * (x - px) < -4 * length)) exterior.push(i);
      else footprint.push(i);
    }
  }
  const sample = footprint.filter((_, i) => i % 5 === 0).map(i => flat[i]).sort((a, b) => a - b);
  const minPaper = Math.max(105, (sample[sample.length >> 1] ?? 190) - 78);
  const insideBook = (i: number) => {
    const x = i % width, y = Math.floor(i / width);
    return borders.every(({x: px, y: py, dx, dy}) => dx * (y - py) - dy * (x - px) >= 0);
  };
  function observedLift(pixels: Uint8Array, reference: Uint8Array, shape: Candidate) {
    let body = 0, overBook = 0;
    for (const i of shape.interior) {
      if (pixels[i] < minPaper || Math.abs(pixels[i] - reference[i]) < 19) continue;
      body++;
      if (insideBook(i)) overBook++;
    }
    return body >= 7 && overBook >= 3;
  }
  function seed(image: LumaFrame, side: Side, shape?: Candidate) {
    const at = shape?.at ?? ((u: number, v: number) => position(side * u, 0, v, 1, !!perspective));
    const outline = shape?.outlines.flat().map(p => ({x: p.x * width, y: p.y * height})) ??
      [at(0, 0)!, at(1, 0)!, at(1, 1)!, at(0, 1)!];
    const bounds = {left: Math.min(...outline.map(p => p.x)), right: Math.max(...outline.map(p => p.x)),
      top: Math.min(...outline.map(p => p.y)), bottom: Math.max(...outline.map(p => p.y))};
    const inverse = invertSheet(at);
    const material = new Map<Point, MaterialPoint>();
    const points = findPaperFeatures(image, bounds, p => {
      const uv = inverse(p);
      if (!uv || uv.u < .13 || uv.u > .98 || uv.v < .045 || uv.v > .965) return false;
      material.set(p, uv);
      return true;
    }, 32);
    return points.map(point => ({...material.get(point)!, point, origin: point, side}));
  }

  function geometricSupport(pixels: Uint8Array, shape: Candidate) {
    const [top, bottom, outer] = shape.probes.map(side => scoreSide(pixels, side));
    if (Math.max(top, bottom) < 9 || Math.max(Math.min(top, bottom), outer) < 10) return 0;
    return outer * .42 + Math.max(top, bottom) * .41 + Math.min(top, bottom) * .30;
  }

  function hasSpread(points: Anchor[]) {
    let uMin = 1, uMax = 0, vMin = 1, vMax = 0;
    for (const p of points) {
      uMin = Math.min(uMin, p.u);
      uMax = Math.max(uMax, p.u);
      vMin = Math.min(vMin, p.v);
      vMax = Math.max(vMax, p.v);
    }
    return uMax - uMin >= .13 && vMax - vMin >= .16;
  }
  function motionSupport(points: Anchor[], shape: Candidate, previous?: Candidate) {
    let error = 0;
    const supported = points.filter(anchor => {
      const projected = shape.at(anchor.u, anchor.v), prior = previous?.at(anchor.u, anchor.v);
      if (!projected || !anchor.next) return false;
      const absolute = distanceBetween(projected, anchor.next);
      const incremental = prior ? Math.hypot(projected.x - prior.x - (anchor.next.x - anchor.point.x),
        projected.y - prior.y - (anchor.next.y - anchor.point.y)) : absolute;
      if (absolute > 12 || incremental > 6.5) return false;
      error += absolute * .65 + incremental * .35;
      return true;
    });
    if (supported.length >= minTracked && hasSpread(supported)) return {supported, error: error / supported.length};
  }

  return {
    seed,
    hasSpread,
    flat: (image: LumaFrame, reference: LumaFrame) =>
      motionFraction(image, reference, region, 25) < .009,
    resting: (image: LumaFrame, previous: LumaFrame, reference: LumaFrame) =>
      motionFraction(image, reference, footprint, 25) < .020 && motionFraction(image, previous, footprint, 18) < .009,
    settled: (image: LumaFrame, previous: LumaFrame, reference: LumaFrame) =>
      exterior.length > 40 && motionFraction(image, reference, exterior, 30) < .023 &&
      motionFraction(image, previous, region, 18) < .006,
    fit(pixels: Uint8Array, time: number, anchors: Anchor[], texturedSides: ReadonlySet<Side>,
      previous?: {time: number; shape: Candidate; direction: Side; progress: number}, starting?: Candidate, reacquire = false,
      guardedContour?: Uint8Array) {
      let best: {shape: Candidate; supported: Anchor[]; geometry: number} | undefined;
      let bestScore = -Infinity;
      const moved = anchors.filter(a => a.next && (previous || distanceBetween(a.next, a.origin) >= 3.2));
      for (const shape of candidates) {
        const side = previous?.direction ?? (shape.step > angleSteps / 2 ? 1 : -1);
        const distance = Math.abs(shape.step - (previous?.shape.step ?? starting?.step ?? shape.step));
        if (!previous && Math.min(shape.step, angleSteps - shape.step) > 17) continue;
        if (starting && !previous && distance > 8) continue;
        if (previous && distance > Math.min(21, 6 + (time - previous.time) * .17)) continue;
        const textureRequired = texturedSides.has(side);
        if (Math.min(shape.step, angleSteps - shape.step) < 3 && (!previous || !textureRequired || reacquire)) continue;
        const sideAnchors = moved.filter(a => a.side === side);
        const motion = motionSupport(sideAnchors, shape, previous?.shape);
        const geometry = geometricSupport(pixels, shape);
        // With texture present, a strong edge alone cannot start or steer the turn.
        if (textureRequired && !motion && !reacquire) continue;
        if (!motion && geometry < (reacquire ? minimumScore + 9 : minimumScore)) continue;
        if ((reacquire || guardedContour) && (distance > 17 || shape.area < region.length * 9 * .075)) continue;
        if (guardedContour && (geometry < minimumScore + 9 || !observedLift(pixels, guardedContour, shape))) continue;
        const continuity = previous ? distance * .42 +
          (shape.projectionIndex === previous.shape.projectionIndex ? 0 : 1.4) +
          Math.abs(shape.bendIndex - previous.shape.bendIndex) * .6 : 0;
        const score = (motion ? Math.min(motion.supported.length, 18) * 3 - motion.error * 4 + geometry * .28
          : geometry) - continuity;
        if (score <= bestScore) continue;
        best = {shape, supported: motion?.supported ?? [], geometry};
        bestScore = score;
      }
      return best;
    },
  };

}

type Shape = NonNullable<ReturnType<ReturnType<typeof createSurfaceModel>['fit']>>['shape'];

export function createPageSurfaceTracker() {
  let baseline: LumaFrame | undefined;
  let lastSetupFrame: LumaFrame | undefined;
  let previousFrame: LumaFrame | undefined;
  let model: ReturnType<typeof createSurfaceModel> | undefined;
  let flatOutlines: Point[][] | undefined;
  let setupTime = -Infinity, stable = 0;
  let armed = false, flatCount = 0;
  let starting: Shape | undefined;
  let contourStart: {shape: Shape; time: number} | undefined;
  let tracking: {direction: Side; time: number; shape: Shape; progress: number; contour: boolean} | undefined;
  let anchors: Anchor[] = [];
  let featureReference: ReturnType<typeof paperPyramid> | undefined;
  let textured = new Set<Side>();
  let reseed: {shape: Shape; anchors: Anchor[]; reference: ReturnType<typeof paperPyramid>; time: number} | undefined;
  let needsNewReference = false;
  let lastRefresh = -Infinity;
  let moved = false;

  function resetTurn() {
    tracking = starting = contourStart = reseed = undefined;
    armed = false;
    flatCount = 0;
    anchors = [];
    featureReference = undefined;
    lastRefresh = -Infinity;
  }

  function observed(frame: LumaFrame, points: Anchor[]) {
    return points.map(a => ({x: (a.next ?? a.point).x / frame.width, y: (a.next ?? a.point).y / frame.height}));
  }

  function advance(points: Anchor[]) {
    return points.flatMap(({next, point, ...anchor}): Anchor[] => next ? [{
      ...anchor, point: next, velocity: {x: (next.x - point.x) * .65, y: (next.y - point.y) * .65},
    }] : []);
  }

  function match(reference: ReturnType<typeof paperPyramid>, current: ReturnType<typeof paperPyramid>, points: Anchor[]) {
    return points.map(anchor => ({...anchor, next: followPaperFeature(reference, current, anchor.point, anchor.velocity)}));
  }

  function seedMoving(image: LumaFrame, reference: LumaFrame, side: Side, shape: Shape) {
    return model!.seed(image, side, shape).filter(a => {
      const index = a.point.y * image.width + a.point.x;
      return Math.abs(image.pixels[index] - reference.pixels[index]) > 18;
    });
  }

  function seedFlat(image: LumaFrame) {
    if (!model) return;
    const left = model.seed(image, -1), right = model.seed(image, 1);
    textured = new Set<Side>();
    if (left.length >= minTracked && model.hasSpread(left)) textured.add(-1);
    if (right.length >= minTracked && model.hasSpread(right)) textured.add(1);
    anchors = [...left, ...right];
    featureReference = anchors.length ? paperPyramid(image) : undefined;
    needsNewReference = false;
  }

  function ready(frame: LumaFrame, status: 'ready' | 'arming' | 'unsupported' | 'rearming', points = anchors): SurfaceFrame {
    return {status, outlines: flatOutlines, points: observed(frame, points),
      counts: [points.filter(a => a.side === -1).length, points.filter(a => a.side === 1).length]};
  }

  return (frame: LumaFrame, time: number, enabled: boolean): SurfaceFrame => {
    const priorFrame = previousFrame;
    previousFrame = frame;
    if (lastSetupFrame && (lastSetupFrame.width !== frame.width || lastSetupFrame.height !== frame.height)) {
      const wasTracking = !!tracking;
      baseline = lastSetupFrame = model = undefined;
      stable = 0;
      moved = false;
      setupTime = -Infinity;
      resetTurn();
      if (wasTracking) return {status: 'lost', event: {kind: 'cancel'}};
    }
    if (moved) return {status: 'moved'};
    if (!model || !baseline) {
      if (time - setupTime < 80) return {status: 'settling'};
      setupTime = time;
      const previous = lastSetupFrame;
      lastSetupFrame = frame;
      let changed = 0;
      if (previous) {
        for (let i = 0; i < frame.pixels.length; i += 8) {
          if (Math.abs(previous.pixels[i] - frame.pixels[i]) > 16) changed++;
        }
      }
      stable = previous && changed * 8 < frame.pixels.length * .012 ? stable + 1 : 0;
      if (stable < 4) return {status: 'settling'};
      const edges = findFlatPageEdges(frame);
      if (!edges) return {status: 'locating'};
      baseline = frame;
      model = createSurfaceModel(frame, edges);
      const [left, right] = edges;
      flatOutlines = [[left[0], right[0], right[1], left[1], left[0]]];
      armed = enabled;
      if (enabled) seedFlat(frame);
      return enabled ? ready(frame, 'ready') : {status: 'busy', outlines: flatOutlines};
    }
    if (!enabled) {
      resetTurn();
      return {status: 'busy', outlines: flatOutlines};
    }
    const flat = model.flat(frame, baseline);
    const resting = priorFrame && model.resting(frame, priorFrame, baseline);
    if (!armed) {
      flatCount = flat || resting ? flatCount + 1 : 0;
      if (flatCount >= 4) {
        armed = true;
        baseline = frame;
        seedFlat(frame);
      }
      return ready(frame, armed ? 'ready' : 'rearming');
    }
    if ((flat || resting) && !tracking) {
      starting = contourStart = undefined;
      if (needsNewReference) seedFlat(frame);
      return ready(frame, 'ready');
    }

    const pyramid = featureReference || reseed ? paperPyramid(frame) : undefined;
    const matches = featureReference && pyramid ? match(featureReference, pyramid, anchors) : [];
    if (!tracking && bothStacksMoved(matches)) {
      moved = true;
      resetTurn();
      return {status: 'moved'};
    }
    const activeTexture = tracking && textured.has(tracking.direction) && tracking.progress > .24 && tracking.progress < .76;
    let fit = !flat || activeTexture ? model.fit(frame.pixels, time, matches, textured, tracking, starting) : undefined;
    let confirmedFlat = false;
    const movedPoints = fit?.supported.filter(a => a.next && distanceBetween(a.point, a.next) > 1).length ?? 0;
    if (!flat && tracking && textured.has(tracking.direction) && (!fit || movedPoints < 4)) {
      const proposal = model.fit(frame.pixels, time, [], textured, tracking, undefined, true);
      // Tracks can briefly stick to the resting stack where the leaf overlaps
      // it. A conflicting wider silhouette invalidates those stationary tracks.
      if (proposal && fit && Math.abs(proposal.shape.step - fit.shape.step) >= 4 &&
          proposal.geometry - fit.geometry >= 9 && proposal.shape.area > fit.shape.area * 1.20) fit = undefined;
      const nearStack = tracking.progress >= .76 || tracking.progress <= .24;
      confirmedFlat = nearStack && !proposal && !!priorFrame && model.settled(frame, priorFrame, baseline);

      if (!fit && !confirmedFlat && tracking.progress >= .16 && tracking.progress <= .84) {
        if (reseed && pyramid) {
          const reobserved = match(reseed.reference, pyramid, reseed.anchors).filter(a =>
            a.next && distanceBetween(a.next, a.origin) >= 2.8);
          const recovered = model.fit(frame.pixels, time, reobserved, textured, {...tracking, shape: reseed.shape});
          if (recovered && recovered.geometry > 12) fit = recovered;
        }
        if (!fit && proposal && (!reseed || time - reseed.time >= 120)) {
          const newPoints = seedMoving(frame, baseline, tracking.direction, proposal.shape);
          if (newPoints.length >= minTracked) reseed = {
            shape: proposal.shape, anchors: newPoints, reference: pyramid ?? paperPyramid(frame), time,
          };
        }
      }
    }

    if (!fit && !confirmedFlat && !flat && (!tracking || tracking.contour)) {
      const outline = model.fit(frame.pixels, time, [], noTexture, tracking, contourStart?.shape, false, baseline.pixels);
      if (outline && !tracking) {
        const first = contourStart;
        const step = outline.shape.step, fromLeft = step < angleSteps / 2;
        if (!first || time - first.time > 310) {
          contourStart = {shape: outline.shape, time};
        } else if ((fromLeft ? step - first.shape.step : first.shape.step - step) >= 2 &&
          time - first.time >= 45) {
          starting = outline.shape;
          fit = outline;
        }
      } else if (outline) fit = outline;
      else if (contourStart && time - contourStart.time > 120) contourStart = undefined;
    }

    const atFlatEndpoint = !!(fit && tracking && Math.min(fit.shape.step, angleSteps - fit.shape.step) <= 1 &&
      Math.abs(fit.shape.step - tracking.shape.step) <= 8 && priorFrame && model.settled(frame, priorFrame, baseline));
    if (fit && !atFlatEndpoint && !confirmedFlat) {
      const {shape, supported} = fit;
      flatCount = 0;
      if (!tracking && !starting) {
        starting = shape;
        if (matches.length && pyramid) {
          anchors = advance(matches);
          featureReference = pyramid;
        }
        return ready(frame, 'arming', supported);
      }
      const direction = tracking?.direction ?? (shape.step > angleSteps / 2 ? 1 : -1);
      const measured = direction === 1 ? 1 - shape.step / angleSteps : shape.step / angleSteps;
      const progress = tracking && Math.abs(tracking.progress - measured) <= .024 ? tracking.progress : measured;
      const contour = supported.length === 0;
      tracking = {direction, time, shape, progress, contour};
      contourStart = undefined;
      reseed = undefined;
      if (pyramid) {
        anchors = advance(supported);
        const steering = supported.filter(a => a.next && distanceBetween(a.point, a.next) > .7).length;
        if (textured.has(direction) && anchors.length < 19 && steering >= 3 && time - lastRefresh >= 90) {
          const replenish = seedMoving(frame, baseline, direction, shape)
            .filter(a => anchors.every(existing => distanceBetween(existing.point, a.point) >= 9));
          anchors.push(...replenish.slice(0, 30 - anchors.length));
          lastRefresh = time;
        }
        featureReference = pyramid;
      }
      return {status: 'tracking', outlines: shape.outlines, points: observed(frame, supported),
        event: {kind: 'track', direction, progress}};
    }

    starting = undefined;
    if (!tracking) {
      if (matches.length && pyramid) {
        anchors = advance(matches);
        featureReference = pyramid;
        needsNewReference = sides.some(side => textured.has(side) &&
          anchors.filter(a => a.side === side).length < minTracked);
      }
      return ready(frame, contourStart ? 'arming' : 'unsupported');
    }
    const nearEndpoint = tracking.progress >= .90 || tracking.progress <= .10;
    const observedEnd = tracking.progress >= .76 || tracking.progress <= .24;
    const nowSettled = (flat && observedEnd) || atFlatEndpoint || confirmedFlat || (nearEndpoint && textured.has(tracking.direction) && priorFrame &&
      model.settled(frame, priorFrame, baseline));
    if (nowSettled) {
      if (++flatCount >= 5) {
        const complete = tracking.progress >= .76;
        const returned = tracking.progress <= .24;
        resetTurn();
        if (complete || returned) {
          baseline = frame;
          return {status: complete ? 'landed' : 'returned', event: {kind: 'land', complete}};
        }
        return {status: 'lost', event: {kind: 'cancel'}};
      }
      return {status: 'tracking', outlines: tracking.shape.outlines};
    }
    flatCount = 0;
    if (time - tracking.time < 680) return {status: 'occluded', outlines: tracking.shape.outlines};
    resetTurn();
    return {status: 'lost', event: {kind: 'cancel'}};
  };
}
