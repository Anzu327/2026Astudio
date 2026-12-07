export type Point = {x: number; y: number};
export type Marker = Point & {area: number};
export type MarkerPair = [Point, Point];
export type PageTurnEvent =
  | {kind: 'track'; direction: -1 | 1; progress: number}
  | {kind: 'land'; complete: boolean}
  | {kind: 'cancel'};

const STEPS = 180;
const FLAT = 8;
const MAX_STEP = 38;
const MATCH_RADIUS = .028;
const REST_RADIUS = .011;
const LOST_MS = 500;

export function findPageMarkers({data, width, height}: ImageData, color: 'magenta' | 'red' = 'magenta', minS = 95, minV = 75): Marker[] {
  const size = width * height;
  const mask = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    if (color === 'red') {
      const minGB = Math.min(g, b), maxGB = Math.max(g, b);
      const chroma = r - minGB;
      const redDominance = r - maxGB;
      // Strict crimson ratio (R >= 1.9 * max(G, B), R - max(G, B) >= 48) eliminates skin/fingertip shadows completely.
      const hueOk = g > b ? (g - b) * 5 <= chroma : (b - g) * 3 <= chroma;
      if (chroma > 0 && redDominance >= 48 && r * 10 >= maxGB * 19 && r >= minV && chroma * 255 >= minS * r && hueOk) mask[i] = 1;
    } else if (r > 105 && b > 55 && r - g > 55 && b - g > 24) mask[i] = 1;
  }
  const queue = new Int32Array(size);
  const markers: Marker[] = [];
  for (let i = 0; i < size; i++) {
    if (!mask[i]) continue;
    let count = 1, sx = 0, sy = 0, minX = width, maxX = 0, minY = height, maxY = 0;
    queue[0] = i;
    mask[i] = 0;
    for (let j = 0; j < count; j++) {
      const pixel = queue[j], x = pixel % width, y = Math.floor(pixel / width);
      sx += x;
      sy += y;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
          const neighbor = pixel + dx + dy * width;
          if (!mask[neighbor]) continue;
          mask[neighbor] = 0;
          queue[count++] = neighbor;
        }
      }
    }
    const w = maxX - minX + 1, h = maxY - minY + 1;
    if (count < 7 || count > size * .025 || Math.max(w / h, h / w) > 8) continue;
    markers.push({x: sx / count / width, y: sy / count / height, area: count});
  }
  return markers.sort((a, b) => b.area - a.area).slice(0, 12);
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Fit a projective camera to the six observations of the rotating edge.
// The two marks have fixed coordinates along the hinge. Their actual spacing
// and distance from the hinge set the coordinate scale and need no measurement.
export function calibratePageGeometry(poses: MarkerPair[]): {path: MarkerPair[]; hinge: MarkerPair} | undefined {
  if (poses.length !== 3) return;
  const [left, upright, right] = poses;
  if (left.some((p, i) => right[i].x - p.x < .18) ||
      poses.some(([top, bottom]) => bottom.y - top.y < .15) ||
      upright.some((p, i) => distance(p, left[i]) < .055 || distance(p, right[i]) < .055)) return;

  const rows: number[][] = [];
  for (const [pose, pair] of poses.entries()) {
    const x = pose - 1, height = pose === 1 ? 1 : 0;
    for (const [dot, point] of pair.entries()) {
      const z = dot ? 1 : -1;
      const f = [x, height, z, 1];
      const denominator = [x, height, z];
      rows.push([...f, 0, 0, 0, 0, ...denominator.map(v => -v * point.x), point.x]);
      rows.push([0, 0, 0, 0, ...f, ...denominator.map(v => -v * point.y), point.y]);
    }
  }
  const n = 11;
  // Eliminate the overdetermined system with partial pivots.
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let i = col + 1; i < rows.length; i++) {
      if (Math.abs(rows[i][col]) > Math.abs(rows[pivot][col])) pivot = i;
    }
    if (Math.abs(rows[pivot][col]) < 1e-6) return;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    const scale = rows[col][col];
    rows[col] = rows[col].map(v => v / scale);
    for (let i = 0; i < rows.length; i++) {
      if (i === col) continue;
      const factor = rows[i][col];
      rows[i] = rows[i].map((v, j) => v - factor * rows[col][j]);
    }
  }
  const c = rows.slice(0, n).map(row => row[n]);
  function project(x: number, h: number, z: number) {
    const depth = 1 + c[8] * x + c[9] * h + c[10] * z;
    const px = (c[0] * x + c[1] * h + c[2] * z + c[3]) / depth;
    const py = (c[4] * x + c[5] * h + c[6] * z + c[7]) / depth;
    if (depth < .25 || px < .01 || px > .99 || py < .01 || py > .99) return;
    return {x: px, y: py};
  }
  const path: MarkerPair[] = [];
  for (let step = 0; step <= STEPS; step++) {
    const theta = step * Math.PI / STEPS;
    const x = -Math.cos(theta), h = Math.sin(theta);
    const top = project(x, h, -1), bottom = project(x, h, 1);
    if (!top || !bottom) return;
    path.push([top, bottom]);
  }
  if (poses.some((pair, i) => pair.some((p, j) => distance(p, path[i * STEPS / 2][j]) > .023))) return;
  const top = project(0, 0, -1), bottom = project(0, 0, 1);
  if (top && bottom) return {path, hinge: [top, bottom]};
}

export function createPhysicalPageTracker() {
  let path: MarkerPair[] | undefined;
  let direction: -1 | 1 | undefined;
  let step = 0, lastSeen = 0, pending = 0, landing = 0;
  let armed = false;

  function reset() {
    direction = undefined;
    pending = landing = 0;
    armed = false;
  }

  return {
    configure(next?: MarkerPair[]) {
      path = next;
      reset();
    },
    reset,
    sample(markers: Point[], time: number, enabled: boolean): PageTurnEvent | undefined {
      if (!enabled || !path) {
        reset();
        return;
      }
      // Discard the markers on resting stacks when estimating mid-turn motion.
      // At the end of a tracked turn, those regions are eligible for landing.
      const resting = [path[0], path[STEPS]];
      const moving = markers.filter(p => !resting
        .some(pair => pair.some(rest => distance(p, rest) < REST_RADIUS)));
      if (!armed) {
        if (!moving.length && markers.length >= 2) armed = true;
        return;
      }
      let best: number | undefined;
      let bestScore = Infinity;
      const min = direction ? Math.max(0, step - MAX_STEP) : FLAT + 1;
      const max = direction ? Math.min(STEPS, step + MAX_STEP) : STEPS - FLAT - 1;
      for (let i = min; i <= max; i++) {
        if (!direction && i > MAX_STEP && i < STEPS - MAX_STEP) continue;
        const endpoint = i <= FLAT || i >= STEPS - FLAT;
        const [top, bottom] = path[i];
        const pool = endpoint ? markers : moving;
        const topError = Math.min(...pool.map(p => distance(p, top)));
        const bottomError = Math.min(...pool.map(p => distance(p, bottom)));
        if (Math.max(topError, bottomError) > MATCH_RADIUS) continue;
        const score = topError + bottomError + (direction ? .00027 * Math.abs(i - step) : 0);
        // Prefer an observed lifted pair over the stationary pile dots.
        const adjusted = score + (endpoint && moving.length >= 2 ? .013 : 0);
        if (adjusted < bestScore) {
          bestScore = adjusted;
          best = i;
        }
      }

      if (best === undefined) {
        pending = landing = 0;
        if (direction && time - lastSeen > LOST_MS) {
          reset();
          return {kind: 'cancel'};
        }
        return;
      }
      if (!direction) {
        const nextDirection = best > STEPS / 2 ? 1 : -1;
        if (Math.sign(pending) !== nextDirection) pending = 0;
        pending += nextDirection;
        if (Math.abs(pending) < 2) return;
        direction = nextDirection;
        step = best;
      }

      lastSeen = time;
      if (best <= FLAT || best >= STEPS - FLAT) {
        const side = best <= FLAT ? -1 : 1;
        if (Math.sign(landing) !== side) landing = 0;
        landing += side;
        if (Math.abs(landing) < 3) return;
        const complete = side !== direction;
        reset();
        return {kind: 'land', complete};
      }
      landing = 0;
      // Deadband absorbs sub-degree camera jitter while preserving a held angle.
      if (Math.abs(best - step) > 1) step = best;
      return {kind: 'track', direction, progress: (direction === 1 ? STEPS - step : step) / STEPS};
    },
  };
}
