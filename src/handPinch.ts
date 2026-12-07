type Point = {x: number; y: number; z?: number};
export type HandCandidate = {points: Point[]; side?: string};
export type PinchEvent =
  | {kind: 'grab'; x: number; y: number; palm: number; anchorX?: number; anchorY?: number}
  | {kind: 'move'; x: number; y: number; palm: number; opening?: boolean}
  | {kind: 'release'; x?: number; y?: number; assistDir?: -1 | 1; assistVel?: number}
  | {kind: 'cancel'; assistDir?: -1 | 1; assistVel?: number};

export const PINCH_LOSS_MS = 300;
export const HAND_PINCH_LOSS_MS = 550;
const CLOSE_RATIO = .36;
const OPEN_RATIO = .50;
const REARM_OPEN_RATIO = .46;
const MOTION_OPEN_BOOST = .09;
const MOTION_SPEED_THRESHOLD = .32;
const MIN_HORIZONTAL_TRAVEL = .022;
const FULL_DRAG_TRAVEL = .18;
const Z_NOISE_FLOOR_RATIO = .26;

function createOneEuro(minCutoff = 2.6, beta = 22, dCutoff = 1.2) {
  let xHat: number | undefined;
  let dxHat = 0;
  const alpha = (cutoff: number, dtSec: number) => {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / Math.max(dtSec, 1 / 120));
  };
  return {
    reset(value: number) {
      xHat = value;
      dxHat = 0;
    },
    filter(value: number, dtMs: number) {
      if (xHat === undefined) {
        xHat = value;
        dxHat = 0;
        return value;
      }
      const dtSec = Math.max(dtMs / 1000, 1 / 120);
      const dx = (value - xHat) / dtSec;
      const aD = alpha(dCutoff, dtSec);
      dxHat += (dx - dxHat) * aD;
      const cutoff = minCutoff + beta * Math.abs(dxHat);
      const a = alpha(cutoff, dtSec);
      xHat += (value - xHat) * a;
      return xHat;
    },
  };
}

export function pinchMinTravel(palm?: number): number {
  return palm && Number.isFinite(palm)
    ? Math.max(.010, Math.min(.028, palm * .18))
    : MIN_HORIZONTAL_TRAVEL;
}

export function pinchFullTravel(palm?: number): number {
  return palm && Number.isFinite(palm)
    ? Math.max(.08, Math.min(.20, palm * 1.35))
    : FULL_DRAG_TRAVEL;
}

export function pinchDragDirection(dx: number, dy = 0, palm?: number): -1 | 1 | undefined {
  const minTravel = pinchMinTravel(palm);
  if (Math.abs(dx) < minTravel) return;
  if (Math.abs(dy) > Math.abs(dx) * 1.5) return;
  if (dx <= -minTravel) return 1;
  if (dx >= minTravel) return -1;
}

export function pinchDragProgress(dx: number, direction: -1 | 1, palm?: number): number {
  const minTravel = pinchMinTravel(palm);
  const fullTravel = pinchFullTravel(palm);
  const startOffset = minTravel * .35;
  return Math.max(0, Math.min(1, (-dx * direction - startOffset) / fullTravel));
}

function isClosedFist(points: Point[], distance2D: (a: Point, b: Point) => number): boolean {
  const wrist = points[0];
  let curled = 0;
  for (const [mcp, pip, tip] of [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]] as const) {
    const mcpDist = distance2D(wrist, points[mcp]);
    const pipDist = distance2D(wrist, points[pip]);
    const tipDist = distance2D(wrist, points[tip]);
    // Require the index finger to be deeply tucked into the palm so a foreshortened
    // camera-facing pinch from standing distance is never misclassified as a fist.
    const isIndex = mcp === 5;
    const pipLimit = isIndex ? .80 : .85;
    const mcpLimit = isIndex ? .90 : 1.05;
    if (pipDist > 0 && tipDist < pipDist * pipLimit && (mcpDist <= 0 || tipDist <= mcpDist * mcpLimit)) curled++;
  }
  return curled === 4;
}

function measurePinch(points: Point[] | undefined, aspect: number, minimumPalm: number) {
  if (!points || points.length < 21) return;
  const distance2D = (a: Point, b: Point) => Math.hypot(a.x - b.x, (a.y - b.y) / aspect);
  const distance3D = (a: Point, b: Point) => {
    const dz = a.z !== undefined && b.z !== undefined ? a.z - b.z : 0;
    return Math.hypot(a.x - b.x, (a.y - b.y) / aspect, dz);
  };
  const palmLength = distance3D(points[0], points[9]);
  const palmIndex = distance3D(points[0], points[5]);
  const palmWidth = distance3D(points[5], points[17]);
  const palm = Math.max(palmLength, palmIndex, palmWidth * 1.15);
  if (!Number.isFinite(palm) || palm < minimumPalm) return;

  // Monocular Z has noticeable noise when thumb and index overlap facing the camera;
  // tolerate small Z jitter while still rejecting true depth-separated fingers.
  const zFloor = palm * Z_NOISE_FLOOR_RATIO;
  const pinchDistance = (a: Point, b: Point) => {
    const rawDz = a.z !== undefined && b.z !== undefined ? Math.abs(a.z - b.z) : 0;
    const dz = Math.max(0, rawDz - zFloor);
    return Math.hypot(a.x - b.x, (a.y - b.y) / aspect, dz);
  };

  const thumb = points[4], index = points[8], indexDip = points[7];
  let gap = pinchDistance(thumb, index) / palm;
  if (distance2D(points[6], indexDip) > .005 && distance2D(indexDip, index) > .012 && (indexDip.z !== undefined || index.z === undefined)) {
    const pad: Point = {
      x: indexDip.x * .35 + index.x * .65,
      y: indexDip.y * .35 + index.y * .65,
      z: indexDip.z !== undefined && index.z !== undefined ? indexDip.z * .35 + index.z * .65 : index.z,
    };
    const padGap = (pinchDistance(thumb, pad) / palm) * 1.02;
    if (padGap < gap) gap = padGap;
  }

  const tipX = 1 - (thumb.x + index.x) / 2;
  const palmCenterX = 1 - (points[0].x + points[5].x + points[9].x + points[13].x + points[17].x) / 5;
  // Blend palm center with fingertip midpoint on X so low-res webcam fingertip jitter
  // and motion blur never cause erratic horizontal spikes or false reverse locks.
  const x = tipX + (palmCenterX - tipX) * .55;
  const y = (thumb.y + index.y) / 2;
  const mcpY = (points[5].y + points[9].y + points[13].y + points[17].y) / 4;
  const palmY = (points[0].y + points[5].y + points[9].y + points[13].y + points[17].y) / 5;
  // Positive when knuckles/fingers rise above the wrist; negative when hanging downward.
  const upward = (points[0].y - mcpY) / (aspect * palm);
  const fist = isClosedFist(points, distance2D);
  if (Number.isFinite(gap) && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(upward)) {
    return {x, y, palmY, upward, gap, palm, fist};
  }
}

function isRestingHand(pose: {palmY: number; upward: number}): boolean {
  // Ignore hands hanging downward at the user's side or resting low near the bottom edge.
  if (pose.upward < -0.25) return true;
  if (pose.palmY > 0.76 && pose.upward < 0.28) return true;
  return false;
}

export function createPinchHandSelector() {
  let tracked: {x: number; y: number; side?: string; time: number} | undefined;
  let switched = false;

  return {
    get switched() {return switched;},
    reset() {
      tracked = undefined;
      switched = false;
    },
    select(candidates: HandCandidate[], aspect: number, time: number, locked: boolean): HandCandidate | undefined {
      switched = false;
      if (!candidates.length) {
        if (tracked && time - tracked.time >= PINCH_LOSS_MS) tracked = undefined;
        return;
      }
      const measured = candidates
        .map(candidate => {
          const pose = measurePinch(candidate.points, aspect, .027);
          return pose ? {candidate, pose} : undefined;
        })
        .filter((item): item is {candidate: HandCandidate; pose: NonNullable<ReturnType<typeof measurePinch>>} => !!item);
      const scored = locked ? measured : measured.filter(item => !isRestingHand(item.pose));
      if (!scored.length) {
        if (tracked && time - tracked.time >= PINCH_LOSS_MS) tracked = undefined;
        return;
      }

      let chosen = scored[0];
      if (scored.length > 1) {
        if (locked && tracked) {
          chosen = scored.reduce((best, item) => {
            const distBest = Math.hypot(best.pose.x - tracked!.x, (best.pose.y - tracked!.y) / aspect) -
              (tracked!.side && best.candidate.side === tracked!.side ? .06 : 0);
            const distItem = Math.hypot(item.pose.x - tracked!.x, (item.pose.y - tracked!.y) / aspect) -
              (tracked!.side && item.candidate.side === tracked!.side ? .06 : 0);
            return distItem < distBest ? item : best;
          });
        } else {
          const score = (item: typeof scored[number]) => {
            const raised = item.pose.upward >= 0.05 && item.pose.palmY <= 0.76;
            const pinchingBonus = raised && !item.pose.fist && item.pose.gap <= CLOSE_RATIO * 1.15 ? 0.90 : 0;
            const nearPinchBonus = raised && !item.pose.fist && item.pose.gap <= OPEN_RATIO ? 0.20 : 0;
            const elevation = (1 - item.pose.palmY) * 1.8;
            const orientation = Math.max(-0.5, Math.min(1, item.pose.upward)) * 0.9;
            const continuity = tracked && time - tracked.time < PINCH_LOSS_MS
              ? Math.max(0, .30 - Math.hypot(item.pose.x - tracked.x, (item.pose.y - tracked.y) / aspect))
              : 0;
            return pinchingBonus + nearPinchBonus + elevation + orientation + item.pose.palm * 2.5 + continuity;
          };
          chosen = scored.reduce((best, item) => score(item) > score(best) ? item : best);
        }
      }

      if (tracked && time - tracked.time < PINCH_LOSS_MS) {
        const differentSide = Boolean(tracked.side && chosen.candidate.side && tracked.side !== chosen.candidate.side);
        const jumpDist = Math.hypot(chosen.pose.x - tracked.x, (chosen.pose.y - tracked.y) / aspect);
        switched = differentSide || jumpDist > .24;
      }
      tracked = {x: chosen.pose.x, y: chosen.pose.y, side: chosen.candidate.side, time};
      return chosen.candidate;
    },
  };
}

export function createHandPinch(paper = false) {
  const closeRatio = paper ? .44 : CLOSE_RATIO;
  const openRatio = paper ? .62 : OPEN_RATIO;
  const rearmRatio = paper ? .62 : REARM_OPEN_RATIO;
  const lossMs = paper ? PINCH_LOSS_MS : HAND_PINCH_LOSS_MS;
  const minimumPalm = paper ? .018 : .027;
  const requiredCloseFrames = 2;
  let held = false, armed = true;
  let closeFrames = 0, openFrames = 0;
  let lastSeen = -Infinity;
  let smoothGap: number | undefined;
  let smoothPalm = .14;
  let previousPose: Point | undefined;
  let pendingAnchor: Point | undefined;
  let lastFilteredX: number | undefined;
  let lastFilteredY: number | undefined;
  const filterX = createOneEuro();
  const filterY = createOneEuro();

  return {
    get pinching() {return held;},

    reset() {
      held = false;
      armed = true;
      closeFrames = 0;
      openFrames = 0;
      smoothGap = undefined;
      previousPose = undefined;
      pendingAnchor = undefined;
      lastFilteredX = undefined;
      lastFilteredY = undefined;
    },

    sample(points: Point[] | undefined, time: number, aspect: number, canGrab: boolean): PinchEvent | undefined {
      const pose = measurePinch(points, aspect, minimumPalm);

      if (held && time - lastSeen >= lossMs) {
        held = false;
        armed = false;
        openFrames = 0;
        smoothGap = undefined;
        previousPose = undefined;
        pendingAnchor = undefined;
        lastFilteredX = undefined;
        lastFilteredY = undefined;
        return {kind: 'cancel'};
      }
      if (!pose) {
        closeFrames = openFrames = 0;
        pendingAnchor = undefined;
        if (time - lastSeen >= lossMs) {
          armed = true;
          smoothGap = undefined;
        }
        return;
      }

      // Reject an instant jump to a different hand while allowing fast movement across dropped frames.
      const dt = Number.isFinite(lastSeen) ? Math.max(1, time - lastSeen) : 33;
      const maxJump = Math.min(.62, .28 + Math.max(0, dt - 50) * .0016);
      if (held && previousPose && Math.hypot(pose.x - previousPose.x, (pose.y - previousPose.y) / aspect) > maxJump) {
        openFrames = 0;
        return;
      }
      if (time - lastSeen >= lossMs) {
        closeFrames = openFrames = 0;
        smoothGap = undefined;
        pendingAnchor = undefined;
      }
      const prevX = previousPose?.x;
      lastSeen = time;
      previousPose = pose;

      const gapAlpha = 1 - Math.exp(-dt / 16);
      smoothGap = smoothGap === undefined ? pose.gap : smoothGap + (pose.gap - smoothGap) * gapAlpha;
      smoothPalm = smoothPalm + (pose.palm - smoothPalm) * (1 - Math.exp(-dt / 90));

      // Standing further from the webcam shrinks palm size so fixed pixel blur
      // inflates normalized fingertip gap; add a modest distance-adaptive margin.
      const farBoost = !paper && pose.palm < .12 ? Math.min(.08, (.12 - pose.palm) * 1.0) : 0;
      const effectiveClose = closeRatio + farBoost;
      const effectiveRearm = rearmRatio + farBoost * .5;

      if (held) {
        const speedX = prevX !== undefined ? Math.abs(pose.x - prevX) / Math.max(dt / 1000, 1 / 120) : 0;
        const movingFast = !paper && speedX > MOTION_SPEED_THRESHOLD;
        const effectiveOpen = openRatio + farBoost + (movingFast ? MOTION_OPEN_BOOST : 0);
        // Require one extra open frame during fast horizontal motion so 1–2 frames of
        // low-res webcam motion blur do not prematurely drop an active pinch drag.
        const requiredOpenFrames = movingFast ? 3 : 2;
        const x = filterX.filter(pose.x, dt);
        const y = filterY.filter(pose.y, dt);
        if (smoothGap >= effectiveOpen) {
          if (++openFrames >= requiredOpenFrames) {
            held = false;
            openFrames = 0;
            const releaseX = lastFilteredX ?? x;
            const releaseY = lastFilteredY ?? y;
            lastFilteredX = undefined;
            lastFilteredY = undefined;
            return {kind: 'release', x: releaseX, y: releaseY};
          }
          lastFilteredX = x;
          lastFilteredY = y;
          return {kind: 'move', x, y, palm: smoothPalm, opening: true};
        }
        openFrames = 0;
        lastFilteredX = x;
        lastFilteredY = y;
        return {kind: 'move', x, y, palm: smoothPalm};
      }

      if (smoothGap >= effectiveRearm) {
        if (++openFrames >= 2) armed = true;
      } else {
        openFrames = 0;
      }
      if (pose.fist || pose.gap > effectiveClose) {
        closeFrames = 0;
        pendingAnchor = undefined;
        return;
      }
      if (!canGrab) {
        armed = false;
        pendingAnchor = undefined;
      }
      if (!armed) return;
      if (closeFrames === 0) pendingAnchor = {x: pose.x, y: pose.y};
      if (++closeFrames < requiredCloseFrames) return;

      held = true;
      closeFrames = 0;
      smoothPalm = pose.palm;
      const anchor = pendingAnchor ?? {x: pose.x, y: pose.y};
      pendingAnchor = undefined;
      filterX.reset(pose.x);
      filterY.reset(pose.y);
      lastFilteredX = pose.x;
      lastFilteredY = pose.y;
      return {kind: 'grab', x: pose.x, y: pose.y, palm: smoothPalm, anchorX: anchor.x, anchorY: anchor.y};
    },
  };
}
