import type {Marker, Point} from './physicalPage';

type Direction = -1 | 1;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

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

export function createRedCornerTracker(initial: Marker[] = []) {
  let anchors = initial, occupied = initial.map(() => false);
  let phase: 'idle' | 'turn' | 'post' = 'idle';
  let direction: Direction = 1, candidate: Direction | undefined;
  let armed = false, flatFrames = 0, startFrames = 0, crossFrames = 0;
  let began = 0, missingSince: number | undefined;
  let sourceDropped = false, targetDropped = false;
  let lastTurn = -Infinity, lastDirection: Direction | undefined;

  function reset(ready = false) {
    phase = 'idle';
    armed = ready;
    flatFrames = startFrames = crossFrames = 0;
    candidate = missingSince = undefined;
    sourceDropped = targetDropped = false;
  }

  function begin(next: Direction, source: number, time: number) {
    reset();
    phase = 'turn';
    direction = next;
    began = time;
    sourceDropped = source === 0;
  }

  function emit(time: number, early: boolean) {
    lastTurn = time;
    lastDirection = direction;
    reset(!early);
    if (early) phase = 'post';
    return direction;
  }

  function track(left: number, right: number, time: number) {
    const visible = left + right > 0;
    missingSince = visible ? undefined : missingSince ?? time;
    if (missingSince !== undefined && time - missingSince >= 1500) return reset();
    flatFrames = left === 2 && right === 2 ? flatFrames + 1 : 0;

    if (phase === 'idle') {
      if (flatFrames >= 2) armed = true;
      const next = left > right ? 1 : right > left ? -1 : undefined;
      const cooldown = next === lastDirection ? 250 : 650;
      if (!armed || !next || time - lastTurn < cooldown) {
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
      startFrames = visible && source < 2 && time - lastTurn >= 250 ? startFrames + 1 : 0;
      if (startFrames >= 2) begin(direction, source, time);
      return;
    }

    const elapsed = time - began;
    if (elapsed >= 4000) return reset();
    if (visible) {
      sourceDropped ||= source === 0;
      targetDropped ||= target < 2;
    }
    crossFrames = source === 2 && target < 2 ? crossFrames + 1 : 0;
    if (crossFrames >= 2 && elapsed >= 100) return emit(time, true);
    if (flatFrames >= 2) {
      if (targetDropped || (sourceDropped && elapsed >= 220)) return emit(time, false);
      reset(true);
    }
  }

  return {
    sample(markers: Marker[], time: number, calibrate: boolean) {
      let calibrationSucceeded = false;
      if (calibrate) {
        const corners = findCorners(markers);
        if (corners.length) {
          anchors = corners;
          occupied = [true, true, true, true];
          lastTurn = -Infinity;
          reset();
          calibrationSucceeded = true;
        }
      }
      if (!anchors.length) return {anchors, occupied, ready: false, direction: undefined, calibrationSucceeded};
      const matches = anchors.map((anchor, index) => {
        const radius = Math.min(.055, ...anchors.filter(other => other !== anchor).map(other => .45 * distance(anchor, other)));
        return markers.find(mark => mark.area >= anchor.area * (occupied[index] ? .20 : .35)
          && distance(anchor, mark) < radius);
      });
      occupied = matches.map(Boolean);
      const left = occupied.slice(0, 2).filter(Boolean).length;
      const right = occupied.slice(2).filter(Boolean).length;
      const turn = track(left, right, time);
      if (left === 2 && right === 2 && phase === 'idle') {
        anchors = anchors.map((anchor, index) => {
          const mark = matches[index]!;
          if (distance(anchor, mark) > .018) return anchor;
          return {...anchor, x: anchor.x + (mark.x - anchor.x) * .06, y: anchor.y + (mark.y - anchor.y) * .06};
        });
      }
      return {anchors, occupied, ready: true, phase, direction: turn, calibrationSucceeded};
    },
  };
}
