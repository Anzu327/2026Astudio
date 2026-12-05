type Point = {x: number; y: number};
export type PinchEvent =
  | {kind: 'grab' | 'move'; x: number; y: number}
  | {kind: 'release' | 'cancel'};

export const PINCH_LOSS_MS = 250;
const SWIPE_PAUSE_MS = 300;
const CLOSE_RATIO = .28;
const OPEN_RATIO = .43;
const MIN_HORIZONTAL_TRAVEL = .04;
const FULL_DRAG_TRAVEL = .35;

export function pinchDragDirection(dx: number): -1 | 1 | undefined {
  if (dx <= -MIN_HORIZONTAL_TRAVEL) return 1;
  if (dx >= MIN_HORIZONTAL_TRAVEL) return -1;
}

export function pinchDragProgress(dx: number, direction: -1 | 1): number {
  return Math.max(0, Math.min(1, (-dx * direction - MIN_HORIZONTAL_TRAVEL) / FULL_DRAG_TRAVEL));
}

function measurePinch(points: Point[] | undefined, aspect: number, minimumPalm: number) {
  if (!points || points.length < 21) return;
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) / aspect);
  const palm = distance(points[0], points[9]);
  if (!Number.isFinite(palm) || palm < minimumPalm) return;
  const thumb = points[4], index = points[8];
  const gap = distance(thumb, index) / palm;
  const x = 1 - (thumb.x + index.x) / 2, y = (thumb.y + index.y) / 2;
  if (Number.isFinite(gap) && Number.isFinite(x) && Number.isFinite(y)) return {x, y, gap};
}

export function createHandPinch(paper = false) {
  const closeRatio = paper ? .44 : CLOSE_RATIO;
  const openRatio = paper ? .62 : OPEN_RATIO;
  const minimumPalm = paper ? .018 : .027;
  let held = false, armed = true;
  let closeFrames = 0, openFrames = 0;
  let lastSeen = -Infinity, blockSwipeUntil = -Infinity;
  let position: Point = {x: 0, y: 0};
  let previousPose: Point | undefined;

  return {
    get pinching() {return held;},

    blocksSwipe(time: number) {
      return held || closeFrames > 0 || !armed || time < blockSwipeUntil;
    },

    sample(points: Point[] | undefined, time: number, aspect: number, canGrab: boolean): PinchEvent | undefined {
      const pose = measurePinch(points, aspect, minimumPalm);

      if (held && time - lastSeen >= PINCH_LOSS_MS) {
        held = false;
        armed = false;
        openFrames = 0;
        previousPose = undefined;
        blockSwipeUntil = time + SWIPE_PAUSE_MS;
        return {kind: 'cancel'};
      }
      if (!pose) {
        closeFrames = openFrames = 0;
        if (time - lastSeen >= PINCH_LOSS_MS) armed = true;
        return;
      }

      // Reject a jump to a different hand or a discontinuous track.
      if (held && previousPose && Math.hypot(pose.x - previousPose.x, (pose.y - previousPose.y) / aspect) > .28) {
        openFrames = 0;
        return;
      }
      const dt = time - lastSeen;
      if (dt >= PINCH_LOSS_MS) closeFrames = openFrames = 0;
      lastSeen = time;
      previousPose = pose;

      if (held) {
        if (pose.gap >= openRatio) {
          if (++openFrames < 2) return;
          held = false;
          openFrames = 0;
          blockSwipeUntil = time + SWIPE_PAUSE_MS;
          return {kind: 'release'};
        }
        openFrames = 0;
        const gain = 1 - Math.exp(-dt / 32);
        position = {
          x: Math.abs(pose.x - position.x) < .002 ? position.x : position.x + (pose.x - position.x) * gain,
          y: Math.abs(pose.y - position.y) < .002 ? position.y : position.y + (pose.y - position.y) * gain,
        };
        return {kind: 'move', ...position};
      }

      if (pose.gap >= openRatio) {
        if (++openFrames >= 2) armed = true;
      } else {
        openFrames = 0;
      }
      if (pose.gap > closeRatio) {
        closeFrames = 0;
        return;
      }
      if (!canGrab) armed = false;
      if (!armed || ++closeFrames < 2) return;

      held = true;
      closeFrames = 0;
      position = {x: pose.x, y: pose.y};
      return {kind: 'grab', ...position};
    },
  };
}
