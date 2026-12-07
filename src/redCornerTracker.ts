import type {Marker, Point} from './physicalPage';

type Direction = -1 | 1;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export type RedCornerSettings = {minS: number; minV: number; radius: number};
export const defaultRedCornerSettings: RedCornerSettings = {minS: 95, minV: 75, radius: 26};

const FLIGHT_U_MIN = -0.12;
const FLIGHT_U_MAX = 1.12;
const FLIGHT_V_MIN = -0.45;
const FLIGHT_V_MAX = 1.15;
// Corner red dots only travel along the top or bottom edge corridors, never across the middle band where hands rest.
const FLIGHT_TOP_BAND_MAX = 0.28;
const FLIGHT_BOTTOM_BAND_MIN = 0.72;

export function redCornerRadii(points: Point[], width: number, height: number, requested: number) {
  return points.map((point, index) => Math.min(requested, ...points.map((other, otherIndex) =>
    otherIndex === index ? Infinity : .45 * Math.hypot((other.x - point.x) * width, (other.y - point.y) * height))));
}

function findCorners(markers: Marker[]): Marker[] {
  const byX = [...markers].sort((a, b) => a.x - b.x);
  let best: Marker[] = [];
  let bestScore = 0;
  for (let a = 0; a < byX.length - 3; a++) {
    for (let b = a + 1; b < byX.length - 2; b++) {
      const [lt, lb] = [byX[a], byX[b]].sort((p, q) => p.y - q.y);
      for (let c = b + 1; c < byX.length - 1; c++) {
        if (byX[c].x - byX[b].x < .08) continue;
        for (let d = c + 1; d < byX.length; d++) {
          const [rt, rb] = [byX[c], byX[d]].sort((p, q) => p.y - q.y);
          const width = (rt.x - lt.x + rb.x - lb.x) / 2;
          const height = (lb.y - lt.y + rb.y - rt.y) / 2;
          const skew = (Math.abs(rt.y - lt.y) + Math.abs(rb.y - lb.y)) / width
            + (Math.abs(lb.x - lt.x) + Math.abs(rb.x - rt.x)) / height;
          if (Math.min(lb.y - lt.y, rb.y - rt.y) < .12 || skew > .9) continue;
          const score = width * height / (1 + 2 * skew) ** 2;
          if (score <= bestScore) continue;
          best = [lt, lb, rt, rb];
          bestScore = score;
        }
      }
    }
  }
  return best;
}

type Matrix3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
];

function solveLinear8(rows: number[][], rhs: number[]): number[] | undefined {
  const n = 8;
  const a = rows.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    }
    if (Math.abs(a[pivot][col]) < 1e-9) return undefined;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const scale = a[col][col];
    for (let j = col; j <= n; j++) a[col][j] /= scale;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = a[r][col];
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) a[r][j] -= factor * a[col][j];
    }
  }
  return a.map(row => row[n]);
}

function computeHomography(src: Point[], dst: Point[]): Matrix3 | undefined {
  const rows: number[][] = [];
  const rhs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const {x, y} = src[i];
    const {x: u, y: v} = dst[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    rhs.push(u);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    rhs.push(v);
  }
  const sol = solveLinear8(rows, rhs);
  if (!sol) return undefined;
  return [
    [sol[0], sol[1], sol[2]],
    [sol[3], sol[4], sol[5]],
    [sol[6], sol[7], 1],
  ];
}

function applyHomography(h: Matrix3, p: Point): Point | undefined {
  const w = h[2][0] * p.x + h[2][1] * p.y + h[2][2];
  if (Math.abs(w) < 1e-6) return undefined;
  return {
    x: (h[0][0] * p.x + h[0][1] * p.y + h[0][2]) / w,
    y: (h[1][0] * p.x + h[1][1] * p.y + h[1][2]) / w,
  };
}

const UNIT_CORNERS: Point[] = [{x: 0, y: 0}, {x: 0, y: 1}, {x: 1, y: 0}, {x: 1, y: 1}];

export type BookHomography = {
  project: (point: Point) => Point | undefined;
  unproject: (uv: Point) => Point | undefined;
  inFlightRoi: (uv: Point) => boolean;
  flightPolygon: () => Point[] | undefined;
};

export function createBookHomography(anchors: Point[]): BookHomography | undefined {
  if (anchors.length !== 4) return undefined;
  const imgToBook = computeHomography(anchors, UNIT_CORNERS);
  const bookToImg = computeHomography(UNIT_CORNERS, anchors);
  if (!imgToBook || !bookToImg) return undefined;
  const project = (point: Point) => applyHomography(imgToBook, point);
  const unproject = (uv: Point) => applyHomography(bookToImg, uv);
  const inFlightRoi = (uv: Point) =>
    uv.x >= FLIGHT_U_MIN && uv.x <= FLIGHT_U_MAX
    && uv.y >= FLIGHT_V_MIN && uv.y <= FLIGHT_V_MAX
    && (uv.y <= FLIGHT_TOP_BAND_MAX || uv.y >= FLIGHT_BOTTOM_BAND_MIN);
  const flightPolygon = () => {
    const corners = [
      unproject({x: FLIGHT_U_MIN, y: FLIGHT_V_MIN}),
      unproject({x: FLIGHT_U_MAX, y: FLIGHT_V_MIN}),
      unproject({x: FLIGHT_U_MAX, y: FLIGHT_V_MAX}),
      unproject({x: FLIGHT_U_MIN, y: FLIGHT_V_MAX}),
    ];
    return corners.every(Boolean) ? (corners as Point[]) : undefined;
  };
  return {project, unproject, inFlightRoi, flightPolygon};
}

type FlightSignal = {
  direction: Direction;
  crossedSpine: boolean;
  travel: number;
  frames: number;
};

type DotTrack = {
  startU: number;
  startV: number;
  lastU: number;
  lastV: number;
  minU: number;
  maxU: number;
  updatedAt: number;
  frames: number;
  consumed: boolean;
  trail: Point[];
};

function createFlyingDotTracker() {
  let tracks: DotTrack[] = [];
  const MAX_MATCH_DIST = 0.68;
  const TRACK_TTL_MS = 240;
  const SPINE_LEFT = 0.46;
  const SPINE_RIGHT = 0.54;
  const MIN_CROSS_TRAVEL = 0.18;
  const MIN_FLIGHT_TRAVEL = 0.16;

  return {
    reset() {
      tracks = [];
    },
    trails(): Point[][] {
      return tracks.map(t => t.trail);
    },
    consumeAll() {
      for (const track of tracks) track.consumed = true;
    },
    update(observations: {uv: Point; xy: Point}[], time: number): FlightSignal | undefined {
      tracks = tracks.filter(t => time - t.updatedAt <= TRACK_TTL_MS);
      const pairs: {consumed: number; dist: number; ti: number; oi: number}[] = [];
      for (let ti = 0; ti < tracks.length; ti++) {
        const limit = tracks[ti].consumed ? 0.16 : MAX_MATCH_DIST;
        for (let oi = 0; oi < observations.length; oi++) {
          const {uv} = observations[oi];
          const dist = Math.hypot(uv.x - tracks[ti].lastU, (uv.y - tracks[ti].lastV) * 0.75);
          if (dist <= limit) pairs.push({consumed: tracks[ti].consumed ? 1 : 0, dist, ti, oi});
        }
      }
      pairs.sort((a, b) => a.consumed - b.consumed || a.dist - b.dist);
      const usedTracks = new Set<number>();
      const usedObs = new Set<number>();
      for (const {ti, oi} of pairs) {
        if (usedTracks.has(ti) || usedObs.has(oi)) continue;
        usedTracks.add(ti);
        usedObs.add(oi);
        const {uv, xy} = observations[oi];
        const track = tracks[ti];
        track.lastU = uv.x;
        track.lastV = uv.y;
        track.minU = Math.min(track.minU, uv.x);
        track.maxU = Math.max(track.maxU, uv.x);
        track.updatedAt = time;
        track.frames += 1;
        track.trail.push(xy);
        if (track.trail.length > 12) track.trail.shift();
      }
      for (let oi = 0; oi < observations.length; oi++) {
        if (usedObs.has(oi)) continue;
        const {uv, xy} = observations[oi];
        tracks.push({
          startU: uv.x, startV: uv.y, lastU: uv.x, lastV: uv.y,
          minU: uv.x, maxU: uv.x, updatedAt: time, frames: 1, consumed: false, trail: [xy],
        });
      }

      let best: FlightSignal | undefined;
      for (const track of tracks) {
        if (track.consumed || track.frames < 2) continue;
        const du = track.lastU - track.startU;
        const dv = track.lastV - track.startV;
        const travel = Math.abs(du);
        if (travel < MIN_FLIGHT_TRAVEL || travel < Math.abs(dv) * 0.65) continue;
        const direction: Direction = du < 0 ? 1 : -1;
        const crossedSpine = (
          (direction === 1 && track.maxU >= SPINE_RIGHT && track.lastU <= SPINE_LEFT)
          || (direction === -1 && track.minU <= SPINE_LEFT && track.lastU >= SPINE_RIGHT)
        ) && travel >= MIN_CROSS_TRAVEL;
        const signal: FlightSignal = {direction, crossedSpine, travel, frames: track.frames};
        if (
          !best
          || (signal.crossedSpine && !best.crossedSpine)
          || (signal.crossedSpine === best.crossedSpine && signal.travel > best.travel)
        ) {
          best = signal;
        }
      }
      return best;
    },
  };
}

function bookSpan(points: Point[]) {
  const [lt, lb, rt, rb] = points;
  return {
    width: (distance(lt, rt) + distance(lb, rb)) / 2,
    height: (distance(lt, lb) + distance(rt, rb)) / 2,
  };
}

export type RedCornerSampleOptions = {
  width: number;
  height: number;
  radius: number;
  editing: boolean;
  flightMarkers?: Marker[];
  motionDir?: Direction;
  motionEnergy?: number;
  allowSingleSideFallback?: boolean;
};

export function createRedCornerTracker(initial: Marker[] = []) {
  let anchors = initial, occupied = initial.map(() => false);
  let homography = createBookHomography(anchors);
  const flying = createFlyingDotTracker();
  let phase: 'idle' | 'turn' | 'post' = 'idle';
  let direction: Direction = 1, candidate: Direction | undefined;
  let armed = false, flatFrames = 0, startFrames = 0, crossFrames = 0;
  let began = 0, missingSince: number | undefined;
  let sourceDropped = false, targetDropped = false, sawFlight = false;
  let lastTurn = -Infinity, lastDirection: Direction | undefined;
  let lastTrigger: 'flight' | 'early' | 'settle' | undefined;
  let restingCorner: number | undefined, restingSince: number | undefined;
  let lostSince: number | undefined;
  let recenterCandidate: Marker[] | undefined, recenterSince: number | undefined;

  function reset(ready = false) {
    phase = 'idle';
    armed = ready;
    flatFrames = startFrames = crossFrames = 0;
    candidate = missingSince = undefined;
    sourceDropped = targetDropped = sawFlight = false;
  }

  function begin(next: Direction, source: number, time: number) {
    reset();
    phase = 'turn';
    direction = next;
    began = time;
    sourceDropped = source === 0;
  }

  function emit(next: Direction, time: number, trigger: 'flight' | 'early' | 'settle') {
    direction = next;
    lastTurn = time;
    lastDirection = next;
    lastTrigger = trigger;
    flying.consumeAll();
    const early = trigger !== 'settle';
    reset(!early);
    if (early) phase = 'post';
    return next;
  }

  function cooldownOk(next: Direction, time: number, isFlight = false) {
    const limit = next === lastDirection
      ? (isFlight ? 420 : 250)
      : (isFlight ? 750 : 650);
    return time - lastTurn >= limit;
  }

  function updateRestingCorner(occ: boolean[], time: number, motionEnergy: number) {
    const missing = occ.reduce<number[]>((list, present, i) => (present ? list : [...list, i]), []);
    if (missing.length === 1 && motionEnergy < 0.025) {
      if (restingCorner !== missing[0]) {
        restingCorner = missing[0];
        restingSince = time;
      }
    } else {
      restingCorner = restingSince = undefined;
    }
  }

  function track(
    left: number, right: number, time: number,
    flight?: FlightSignal, motionDir?: Direction, motionEnergy = 0, allowSingleSideFallback = true,
  ) {
    updateRestingCorner(occupied, time, motionEnergy);
    if (flight?.crossedSpine && cooldownOk(flight.direction, time, true)) {
      return emit(flight.direction, time, 'flight');
    }

    const visible = left + right > 0;
    missingSince = visible ? undefined : missingSince ?? time;
    if (missingSince !== undefined && time - missingSince >= 1500) return reset();
    flatFrames = left === 2 && right === 2 ? flatFrames + 1 : 0;

    if (phase === 'idle') {
      if (flatFrames >= 2) armed = true;

      // Veto landing/retraction occlusions whose motion opposes the apparent corner drop,
      // without ever emitting a turn from hand motion alone.
      if (left < 2 && right === 2 && (motionDir === 1 || flight?.direction === 1)) {
        candidate = undefined;
        startFrames = 0;
        return;
      }
      if (right < 2 && left === 2 && (motionDir === -1 || flight?.direction === -1)) {
        candidate = undefined;
        startFrames = 0;
        return;
      }

      const isResting = restingCorner !== undefined && restingSince !== undefined && time - restingSince >= 650;
      const next: Direction | undefined = left > right ? 1 : right > left ? -1 : undefined;
      if (isResting && !motionDir && !flight) {
        candidate = undefined;
        startFrames = 0;
        return;
      }
      const sameCooldown = lastTrigger === 'flight' && next === lastDirection ? 420 : 250;
      const neededCooldown = next === lastDirection ? sameCooldown : 650;
      if (!armed || !next || time - lastTurn < neededCooldown) {
        candidate = undefined;
        startFrames = 0;
        return;
      }
      startFrames = next === candidate ? startFrames + 1 : 1;
      candidate = next;
      if (startFrames >= 2) begin(next, Math.min(left, right), time);
      return;
    }

    const [source, target] = direction === 1 ? [right, left] : [left, right];
    if (phase === 'post') {
      if (time - lastTurn >= 2500) return reset();
      if (flatFrames >= 2) return reset(true);
      const minGap = lastTrigger === 'flight' ? 420 : 250;
      startFrames = visible && source < 2 && time - lastTurn >= minGap ? startFrames + 1 : 0;
      if (startFrames >= 2) begin(direction, source, time);
      return;
    }

    const elapsed = time - began;
    if (elapsed >= 4000) return reset();
    if (flight?.direction === direction) sawFlight = true;
    if (visible) {
      sourceDropped ||= source === 0;
      targetDropped ||= target < 2;
    }
    crossFrames = source === 2 && target < 2 ? crossFrames + 1 : 0;
    if (crossFrames >= 2 && elapsed >= 100) return emit(direction, time, 'early');
    if (flatFrames >= 2) {
      if (targetDropped || (sawFlight && elapsed >= 100) || (allowSingleSideFallback && sourceDropped && elapsed >= 220)) {
        return emit(direction, time, 'settle');
      }
      reset(true);
    }
  }

  function tryRecenter(markers: Marker[], time: number) {
    if (occupied.filter(Boolean).length >= 3) {
      lostSince = recenterCandidate = recenterSince = undefined;
      return false;
    }
    lostSince ??= time;
    if (time - lostSince < 850) return false;
    const found = findCorners(markers);
    if (found.length !== 4) {
      recenterCandidate = recenterSince = undefined;
      return false;
    }
    const ref = bookSpan(anchors);
    const cand = bookSpan(found);
    if (
      ref.width <= 0 || ref.height <= 0
      || Math.abs(cand.width - ref.width) / ref.width > 0.28
      || Math.abs(cand.height - ref.height) / ref.height > 0.28
    ) {
      recenterCandidate = recenterSince = undefined;
      return false;
    }
    if (!recenterCandidate || recenterCandidate.some((p, i) => distance(p, found[i]) > 0.025)) {
      recenterCandidate = found;
      recenterSince = time;
      return false;
    }
    if (recenterSince === undefined || time - recenterSince < 650) return false;
    anchors = found;
    homography = createBookHomography(anchors);
    occupied = [true, true, true, true];
    lostSince = recenterCandidate = recenterSince = undefined;
    flying.reset();
    reset(true);
    return true;
  }

  return {
    resetTracking: () => {
      reset();
      flying.reset();
    },
    sample(markers: Marker[], time: number, calibration: boolean | Point[], options: RedCornerSampleOptions = {
      width: 480, height: 480, radius: defaultRedCornerSettings.radius, editing: false,
    }) {
      const {width, height, radius, editing, flightMarkers, motionDir, motionEnergy = 0, allowSingleSideFallback = true} = options;
      const nativeDistance = (a: Point, b: Point) => Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
      const match = (points: Point[], minimumAreas: number[]) => {
        const radii = redCornerRadii(points, width, height, radius);
        return points.map((point, index) => markers.find(marker => marker.area >= minimumAreas[index]
          && nativeDistance(point, marker) < radii[index]));
      };
      let calibrationSucceeded = false;
      if (calibration) {
        let corners: Marker[] = [];
        if (calibration === true) corners = findCorners(markers);
        else if (calibration.length === 4) {
          const [lt, lb, rt, rb] = calibration;
          if (Math.max(lt.x, lb.x) < Math.min(rt.x, rb.x) && lt.y < lb.y && rt.y < rb.y) {
            const matches = match(calibration, [7, 7, 7, 7]);
            if (matches.every(Boolean)) corners = calibration.map((point, index) => ({...point, area: matches[index]!.area}));
          }
        }
        if (corners.length) {
          anchors = corners;
          homography = createBookHomography(anchors);
          occupied = [true, true, true, true];
          lastTurn = -Infinity;
          lostSince = recenterCandidate = recenterSince = undefined;
          flying.reset();
          reset();
          calibrationSucceeded = true;
        }
      }
      const previewPoints = Array.isArray(calibration) && !calibrationSucceeded ? calibration : anchors;
      const previewMatches = match(previewPoints, previewPoints.map(() => 7));
      const counts = previewMatches.map(mark => mark?.area ?? 0);
      if (editing) {
        reset();
        flying.reset();
      }
      if (!anchors.length) {
        return {
          anchors, occupied, ready: false, direction: undefined, calibrationSucceeded, counts,
          trails: [] as Point[][], flightPolygon: undefined as Point[] | undefined, motionDir,
        };
      }
      let matches = match(anchors, anchors.map((anchor, index) => anchor.area * (occupied[index] ? .20 : .35)));
      occupied = matches.map(Boolean);
      if (!editing && phase === 'idle' && tryRecenter(markers, time)) {
        matches = match(anchors, anchors.map(anchor => anchor.area * .20));
        occupied = matches.map(Boolean);
      }

      let flightSignal: FlightSignal | undefined;
      if (!editing && homography) {
        const radii = redCornerRadii(anchors, width, height, radius);
        const maxAnchorArea = Math.max(40, ...anchors.map(a => a.area));
        const sourceMarkers = flightMarkers ?? markers;
        const obs: {uv: Point; xy: Point}[] = [];
        for (const m of sourceMarkers) {
          if (m.area > maxAnchorArea * 4) continue;
          if (anchors.some((a, i) => nativeDistance(a, m) <= radii[i] * 1.08)) continue;
          const uv = homography.project(m);
          if (uv && homography.inFlightRoi(uv)) obs.push({uv, xy: {x: m.x, y: m.y}});
        }
        // Too many simultaneous blobs indicates skin/glare noise rather than 1-2 flying corner dots.
        flightSignal = obs.length <= 5 ? flying.update(obs, time) : flying.update([], time);
      }

      const left = occupied.slice(0, 2).filter(Boolean).length;
      const right = occupied.slice(2).filter(Boolean).length;
      const turn = editing ? undefined : track(left, right, time, flightSignal, motionDir, motionEnergy, allowSingleSideFallback);
      if (!editing && left === 2 && right === 2 && phase === 'idle') {
        anchors = anchors.map((anchor, index) => {
          const mark = matches[index]!;
          if (distance(anchor, mark) > .018) return anchor;
          return {...anchor, x: anchor.x + (mark.x - anchor.x) * .06, y: anchor.y + (mark.y - anchor.y) * .06};
        });
        homography = createBookHomography(anchors);
      }
      return {
        anchors, occupied, ready: true, phase, direction: turn, calibrationSucceeded, counts,
        trails: flying.trails(),
        flightPolygon: homography?.flightPolygon(),
        motionDir,
      };
    },
  };
}
