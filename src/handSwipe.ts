type Point = {x: number; y: number};
type Sample = Point & {time: number; scale: number; pinchIntent: boolean};
export type HandMotion = {dir?: -1 | 1; speed: number};

function locateHand(points: Point[], aspect: number) {
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) / aspect);
  const wrist = points[0];
  const palmLength = distance(wrist, points[9]);
  const palmWidth = distance(points[5], points[17]);
  const scale = Math.max(palmLength, palmWidth * 1.15);
  if (!Number.isFinite(scale) || scale < .027) return null;

  let curled = 0;
  for (const [mcp, pip, tip] of [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]] as const) {
    const mcpDist = distance(wrist, points[mcp]);
    const pipDist = distance(wrist, points[pip]);
    const tipDist = distance(wrist, points[tip]);
    const isIndex = mcp === 5;
    if (pipDist > 0 && tipDist < pipDist * (isIndex ? .80 : .85) && (mcpDist <= 0 || tipDist <= mcpDist * (isIndex ? .90 : 1.05))) curled++;
  }
  const fist = curled === 4;

  // Distance-adaptive pinch-intent gate: only pinch or near-pinch hand poses can
  // trigger an assist flick; independent open-palm waves are completely disabled.
  const farBoost = scale < .12 ? Math.min(.09, (.12 - scale) * 1.1) : 0;
  const thumbIndexGap = distance(points[4], points[8]) / scale;
  const pinchIntent = !fist && thumbIndexGap <= .52 + farBoost;

  const palm = [0, 5, 9, 13, 17].map(i => points[i]);
  return {
    x: 1 - palm.reduce((sum, point) => sum + point.x, 0) / palm.length,
    y: palm.reduce((sum, point) => sum + point.y, 0) / palm.length,
    scale,
    pinchIntent,
  };
}

export function createHandSwipe() {
  let samples: Sample[] = [];
  let locked = false, absentSince: number | undefined;
  let blockedReturnDir: -1 | 1 | undefined;
  let blockedReturnUntil = -Infinity;

  function record(points: Point[] | undefined, time: number, aspect: number): {palm: ReturnType<typeof locateHand>; missedFrame: boolean} {
    const palm = points ? locateHand(points, aspect) : null;
    if (!palm) {
      absentSince ??= time;
      if (time - absentSince >= 160) samples = [];
      if (time - absentSince >= 280) {
        locked = false;
        blockedReturnDir = undefined;
      }
      return {palm: null, missedFrame: false};
    }
    const missedFrame = absentSince !== undefined;
    absentSince = undefined;
    if (time >= blockedReturnUntil) blockedReturnDir = undefined;
    const last = samples.at(-1);
    if (last) {
      const distance = Math.abs(palm.x - last.x);
      const scaleRatio = Math.min(palm.scale, last.scale) / Math.max(palm.scale, last.scale);
      if (time - last.time > 240 || distance > (missedFrame ? .20 : .32) || scaleRatio < .52) samples = [];
    }
    samples = samples.filter(s => time - s.time <= 460);
    samples.push({...palm, time});
    return {palm, missedFrame};
  }

  return {
    reset() {
      samples = [];
    },
    suppressReturn(turnDir: -1 | 1, time: number) {
      samples = [];
      blockedReturnDir = -turnDir as -1 | 1;
      blockedReturnUntil = time + 1800;
    },
    // Observe palm trajectory without triggering an assist turn (used during active pinch drags
    // so momentum is available immediately if motion blur drops the pinch mid-turn).
    observe(points: Point[] | undefined, time: number, aspect: number) {
      record(points, time, aspect);
    },
    // Return recent clean horizontal palm velocity (screen-widths / sec) for pinch-drop relay.
    getMotion(time: number): HandMotion {
      const recent = samples.filter(s => time - s.time <= 220);
      if (recent.length < 2) return {speed: 0};
      const first = recent[0];
      const last = recent[recent.length - 1];
      const elapsedSec = (last.time - first.time) / 1000;
      if (elapsedSec < .025) return {speed: 0};
      const dx = last.x - first.x;
      const dist = Math.abs(dx);
      if (dist < Math.max(.025, first.scale * .28)) return {speed: 0};
      let hTravel = 0, vTravel = 0;
      for (let i = 1; i < recent.length; i++) {
        hTravel += Math.abs(recent[i].x - recent[i - 1].x);
        vTravel += Math.abs(recent[i].y - recent[i - 1].y);
      }
      if (hTravel > dist * 1.35 || vTravel > dist * .85) return {speed: 0};
      return {dir: dx < 0 ? 1 : -1, speed: dist / elapsedSec};
    },
    sample(points: Point[] | undefined, time: number, aspect: number, enabled = true): -1 | 1 | undefined {
      const {palm, missedFrame} = record(points, time, aspect);
      if (!palm) return;
      if (!enabled) return;
      if (locked) return;

      for (let i = 0; i < samples.length - 1; i++) {
        const start = samples[i], elapsed = time - start.time;
        const dx = palm.x - start.x, distance = Math.abs(dx);
        const path = samples.slice(i);
        const pinchFrames = path.filter(point => point.pinchIntent).length;
        // Assist flicks require a pinch / near-pinch hand pose — never open-palm waves.
        const fast = path.length === 2;
        if (fast && (missedFrame || elapsed < 28 || elapsed > 145 || pinchFrames < 2)) continue;
        if (!fast && (elapsed < 55 || pinchFrames < 2)) continue;

        const minimumDistance = fast
          ? Math.max(.095, Math.min(.16, start.scale * 1.05))
          : Math.max(.085, Math.min(.145, start.scale * .95));
        // Scale speed threshold gently for small standing-distance palms while staying
        // well above casual hand-repositioning speed.
        const distScale = Math.max(.72, Math.min(1, start.scale / .12));
        const minSpeed = (fast ? .00105 : .00056) * distScale;
        if (distance < minimumDistance || distance / elapsed < minSpeed) continue;

        let horizontalTravel = 0, verticalTravel = 0;
        for (let j = 1; j < path.length; j++) {
          horizontalTravel += Math.abs(path[j].x - path[j - 1].x);
          verticalTravel += Math.abs(path[j].y - path[j - 1].y) / aspect;
        }
        if (horizontalTravel > distance * 1.28 || verticalTravel > distance * .65) continue;

        const dir: -1 | 1 = dx < 0 ? 1 : -1;
        if (blockedReturnDir === dir && time < blockedReturnUntil) {
          samples = [];
          return;
        }
        samples = [];
        locked = true;
        blockedReturnDir = -dir as -1 | 1;
        blockedReturnUntil = time + 1800;
        return dir;
      }
    },
  };
}
