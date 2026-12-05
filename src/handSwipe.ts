type Point = {x: number; y: number};
type Sample = Point & {time: number; scale: number; open: boolean};

function locatePalm(points: Point[], aspect: number) {
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) / aspect);
  const wrist = points[0];
  const scale = distance(wrist, points[9]);
  if (scale < .027) return null;

  let extended = 0;
  for (const base of [5, 9, 13, 17]) {
    const joint = points[base + 1], tip = points[base + 3];
    const length = distance(points[base], joint) + distance(joint, points[base + 2]) + distance(points[base + 2], tip);
    if (distance(points[base], tip) >= length * .82 && distance(wrist, tip) >= distance(wrist, joint) * 1.14) extended++;
  }
  if (extended < 2) return null;
  const palm = [0, 5, 9, 13, 17].map(i => points[i]);
  return {
    x: 1 - palm.reduce((sum, point) => sum + point.x, 0) / palm.length,
    y: palm.reduce((sum, point) => sum + point.y, 0) / palm.length,
    scale,
    open: extended >= 3,
  };
}

export function createHandSwipe() {
  let samples: Sample[] = [];
  let locked = false, absentSince: number | undefined;
  return {
    sample(points: Point[] | undefined, time: number, aspect: number, enabled = true): -1 | 1 | undefined {
      const palm = points && locatePalm(points, aspect);
      if (!palm) {
        absentSince ??= time;
        if (!enabled || time - absentSince >= 140) samples = [];
        if (time - absentSince >= 250) locked = false;
        return;
      }
      const missedFrame = absentSince !== undefined;
      absentSince = undefined;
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
        // A quick sweep can fit between two frames. Require two clear palms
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
        samples = [];
        locked = true;
        return dx < 0 ? 1 : -1;
      }
    },
  };
}
