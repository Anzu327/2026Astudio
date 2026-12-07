type Point = {x: number; y: number};
type Sample = Point & {time: number; scale: number; open: boolean};

function locateHand(points: Point[], aspect: number) {
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) / aspect);
  const wrist = points[0];
  const scale = distance(wrist, points[9]);
  if (scale < .027) return null;

  let extended = 0;
  let curled = 0;
  for (const base of [5, 9, 13, 17]) {
    const joint = points[base + 1], tip = points[base + 3];
    const length = distance(points[base], joint) + distance(joint, points[base + 2]) + distance(points[base + 2], tip);
    if (distance(points[base], tip) >= length * .82 && distance(wrist, tip) >= distance(wrist, joint) * 1.14) extended++;
    const mcpDist = distance(wrist, points[base]);
    const pipDist = distance(wrist, joint);
    const tipDist = distance(wrist, tip);
    if (pipDist > 0 && tipDist < pipDist * .85 && (mcpDist <= 0 || tipDist <= mcpDist * 1.05)) curled++;
  }
  if (curled === 4) return null;

  // Accept either an open palm or a loose pinch pose so pinch-like flicks
  // and open-hand waves reinforce each other without a dead zone between them.
  const thumbIndexGap = distance(points[4], points[8]) / scale;
  const loosePinch = thumbIndexGap <= .55;
  if (extended < 2 && !loosePinch) return null;

  const palm = [0, 5, 9, 13, 17].map(i => points[i]);
  return {
    x: 1 - palm.reduce((sum, point) => sum + point.x, 0) / palm.length,
    y: palm.reduce((sum, point) => sum + point.y, 0) / palm.length,
    scale,
    open: extended >= 3 || (loosePinch && thumbIndexGap <= .44),
  };
}

export function createHandSwipe() {
  let samples: Sample[] = [];
  let locked = false, absentSince: number | undefined;
  let blockedReturnDir: -1 | 1 | undefined;
  let blockedReturnUntil = -Infinity;
  return {
    reset() {
      samples = [];
    },
    suppressReturn(turnDir: -1 | 1, time: number) {
      samples = [];
      blockedReturnDir = -turnDir as -1 | 1;
      blockedReturnUntil = time + 900;
    },
    sample(points: Point[] | undefined, time: number, aspect: number, enabled = true): -1 | 1 | undefined {
      const palm = points && locateHand(points, aspect);
      if (!palm) {
        absentSince ??= time;
        if (!enabled || time - absentSince >= 140) samples = [];
        if (time - absentSince >= 250) {
          locked = false;
          blockedReturnDir = undefined;
        }
        return;
      }
      const missedFrame = absentSince !== undefined;
      absentSince = undefined;
      if (time >= blockedReturnUntil) blockedReturnDir = undefined;
      if (!enabled) {samples = []; return;}
      if (locked) return;
      const last = samples.at(-1);
      if (last) {
        const distance = Math.abs(palm.x - last.x);
        const scaleRatio = Math.min(palm.scale, last.scale) / Math.max(palm.scale, last.scale);
        if (time - last.time > 200 || distance > (missedFrame ? .16 : .28) || scaleRatio < .58) samples = [];
      }
      samples = samples.filter(s => time - s.time <= 520);
      samples.push({...palm, time});

      for (let i = 0; i < samples.length - 1; i++) {
        const start = samples[i], elapsed = time - start.time;
        const dx = palm.x - start.x, distance = Math.abs(dx);
        const path = samples.slice(i);
        // A quick sweep can fit between two frames. Require two clear hands
        // and a stronger displacement before accepting this shorter path.
        const fast = path.length === 2;
        if (fast && (missedFrame || elapsed < 28 || elapsed > 135 || !start.open || !palm.open)) continue;
        if (!fast && (elapsed < 60 || path.filter(point => point.open).length < 2)) continue;
        const minimumDistance = fast ? Math.max(.115, start.scale * .9) : Math.max(.105, start.scale * .7);
        if (distance < minimumDistance || distance / elapsed < (fast ? .0009 : .00038)) continue;

        let horizontalTravel = 0, verticalTravel = 0;
        for (let j = 1; j < path.length; j++) {
          horizontalTravel += Math.abs(path[j].x - path[j - 1].x);
          verticalTravel += Math.abs(path[j].y - path[j - 1].y) / aspect;
        }
        if (horizontalTravel > distance * 1.35 || verticalTravel > distance * .65) continue;
        const dir: -1 | 1 = dx < 0 ? 1 : -1;
        if (blockedReturnDir === dir && time < blockedReturnUntil) {
          samples = [];
          return;
        }
        samples = [];
        locked = true;
        blockedReturnDir = undefined;
        return dir;
      }
    },
  };
}
