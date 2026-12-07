import {test} from 'node:test';
import assert from 'node:assert/strict';
import {HAND_PINCH_LOSS_MS, createHandPinch, createPinchHandSelector, pinchDragDirection, pinchDragProgress} from '../src/handPinch.ts';
import {createHandSwipe} from '../src/handSwipe.ts';
import {createHandPageTracker} from '../src/handPage.ts';
import {bookPaperFrame, createBookRegionTracker, findBookRegion} from '../src/bookRegion.ts';
import {createPaperTurnEvidence} from '../src/paperTurnEvidence.ts';
import {createPaperHandSelection} from '../src/paperHandSelection.ts';

const bookRegion = {left: .25, top: .54, right: .75, bottom: .69};

const aspect = 4 / 3;
function hand(x = .5, gap = .15, y = .5) {
  const points = Array.from({length: 21}, () => ({x: 1 - x, y}));
  points[0].y += .16;
  points[4].x -= .06 * gap;
  points[8].x += .06 * gap;
  return points;
}

test('grab needs two stable frames with hysteresis and release keeps moving on transition frame', () => {
  const pinch = createHandPinch();
  const sample = (time, gap) => pinch.sample(hand(.5, gap), time, aspect, true);
  // Partially closed fingers (not fully pinched) must not trigger grab.
  assert.equal(sample(0, .44), undefined);
  assert.equal(sample(33, .44), undefined);
  assert.equal(sample(66, .44), undefined);
  // Full pinch triggers promptly after two consecutive stable frames even from wide open.
  assert.equal(sample(99, .65), undefined);
  assert.equal(sample(132, .20), undefined);
  const grab = sample(165, .20);
  assert.equal(grab?.kind, 'grab');
  assert.equal(grab?.x, .5);
  assert.equal(grab?.y, .5);
  // Slight jitter within hysteresis band stays held.
  assert.equal(sample(198, .44)?.kind, 'move');
  // Single open-threshold frame keeps emitting move (flagged opening) instead of freezing.
  const opening = sample(231, .58);
  assert.equal(opening?.kind, 'move');
  assert.equal(opening?.opening, true);
  assert.equal(sample(264, .24)?.kind, 'move');
  // Clearly separating fingers releases cleanly on the second open frame with final coordinates.
  assert.equal(sample(297, .58)?.kind, 'move');
  const release = sample(330, .58);
  assert.equal(release?.kind, 'release');
  assert.ok(Number.isFinite(release?.x) && Number.isFinite(release?.y));
});

test('both mirrored directions can stop halfway, pull back and reach the full turn', () => {
  for (const dir of [1, -1]) {
    const pinch = createHandPinch();
    let time = 0;
    const sample = x => pinch.sample(hand(x), time += 35, aspect, true);
    sample(.5);
    const start = sample(.5);
    const travel = x => {
      let event;
      for (let i = 0; i < 16; i++) event = sample(x);
      return event.x - start.x;
    };
    assert.equal(pinchDragDirection(travel(.5 - dir * .014)), undefined);
    const mid = travel(.5 - dir * .098);
    assert.equal(pinchDragDirection(mid), dir);
    assert.ok(Math.abs(pinchDragProgress(mid, dir) - .5) < .04);
    assert.ok(Math.abs(travel(.5 - dir * .098) - mid) < .002);
    assert.equal(pinchDragProgress(travel(.5), dir), 0);
    travel(.5 - dir * .11);
    assert.equal(pinchDragProgress(travel(.5 - dir * .20), dir), 1);
  }
});

test('short occlusion holds the grip and loss or a jump cancels without release', () => {
  const pinch = createHandPinch();
  const sample = (time, pose) => pinch.sample(pose, time, aspect, true);
  sample(0, hand());
  assert.equal(sample(33, hand()).kind, 'grab');
  assert.equal(sample(66, undefined), undefined);
  assert.equal(sample(160, hand(.47)).kind, 'move');
  assert.equal(sample(190, hand(.88, .9)), undefined);
  assert.equal(sample(160 + HAND_PINCH_LOSS_MS - 1, undefined), undefined);
  assert.deepEqual(sample(160 + HAND_PINCH_LOSS_MS, hand(.46, .9)), {kind:'cancel'});
  assert.equal(sample(160 + HAND_PINCH_LOSS_MS + 35, hand()), undefined);
  assert.equal(sample(160 + HAND_PINCH_LOSS_MS + 70, hand()), undefined);
  assert.equal(sample(160 + HAND_PINCH_LOSS_MS + 105, hand()), undefined);
});

test('a pinch started while the book is busy requires reopening before it can grab', () => {
  const pinch = createHandPinch();
  const sample = (time, gap, enabled = true) => pinch.sample(hand(.5, gap), time, aspect, enabled);
  assert.equal(sample(0, .18, false), undefined);
  assert.equal(sample(35, .18), undefined);
  assert.equal(sample(70, .18), undefined);
  assert.equal(sample(105, .18), undefined);
  sample(140, .54);
  sample(175, .54);
  assert.equal(sample(210, .18), undefined);
  assert.equal(sample(245, .18).kind, 'grab');
});

test('closed fist, 3D depth separation and vertical motion do not falsely trigger a turn', () => {
  const pinch = createHandPinch();
  // Closed fist: all four fingertips curled closer to wrist than their PIP joints.
  const fist = hand(.5, .15);
  for (const [pip, tip] of [[6, 8], [10, 12], [14, 16], [18, 20]]) {
    fist[pip] = {x: .5, y: .46};
    fist[tip] = {x: .5, y: .56};
  }
  assert.equal(pinch.sample(fist, 0, aspect, true), undefined);
  assert.equal(pinch.sample(fist, 33, aspect, true), undefined);
  assert.equal(pinch.sample(fist, 66, aspect, true), undefined);

  // 2D-close thumb/index separated in Z depth must not falsely trigger pinch.
  const depthOpen = hand(.5, .1);
  depthOpen[4] = {...depthOpen[4], z: -.08};
  depthOpen[8] = {...depthOpen[8], z: .08};
  assert.equal(pinch.sample(depthOpen, 200, aspect, true), undefined);
  assert.equal(pinch.sample(depthOpen, 233, aspect, true), undefined);
  assert.equal(pinch.sample(depthOpen, 266, aspect, true), undefined);

  // Camera-facing pinch with naturally curled other fingers still grabs when index tip is above its MCP.
  const cameraPinch = hand(.5, .15);
  cameraPinch[5] = {x: .5, y: .52};
  cameraPinch[6] = {x: .5, y: .42};
  cameraPinch[8] = {x: .5 + .06 * .15, y: .46};
  cameraPinch[4] = {x: .5 - .06 * .15, y: .46};
  for (const [mcp, pip, tip] of [[9, 10, 12], [13, 14, 16], [17, 18, 20]]) {
    cameraPinch[mcp] = {x: .5, y: .50};
    cameraPinch[pip] = {x: .5, y: .46};
    cameraPinch[tip] = {x: .5, y: .55};
  }
  assert.equal(pinch.sample(cameraPinch, 400, aspect, true), undefined);
  assert.equal(pinch.sample(cameraPinch, 433, aspect, true)?.kind, 'grab');

  // Purely vertical drag does not start a horizontal page turn.
  assert.equal(pinchDragDirection(-.06, .12), undefined);
  assert.equal(pinchDragDirection(-.06, .02), 1);

  // Adaptive drag progress scales with palm size.
  assert.ok(pinchDragProgress(-.18, 1, .09) > pinchDragProgress(-.18, 1, .16));
});

test('camera-facing pinch tolerates monocular Z jitter, captures pre-grab motion and holds through fast leftward swipes', () => {
  const pinch = createHandPinch();
  // Small monocular Z jitter while thumb and index touch facing the camera still grabs.
  const jitter = (x, gap = .16) => {
    const pts = hand(x, gap);
    pts[4] = {...pts[4], z: -.012};
    pts[8] = {...pts[8], z: .012};
    return pts;
  };
  // User starts moving left as fingers close: frame 1 anchor is preserved on frame 2 grab.
  assert.equal(pinch.sample(jitter(.60), 0, aspect, true), undefined);
  const grab = pinch.sample(jitter(.56), 33, aspect, true);
  assert.equal(grab?.kind, 'grab');
  assert.equal(grab?.anchorX, .60);
  assert.equal(grab?.x, .56);
  // Fast leftward swipe with slight motion-blur gap widening stays held instead of dropping mid-turn.
  const fastMove1 = pinch.sample(jitter(.50, .50), 66, aspect, true);
  assert.equal(fastMove1?.kind, 'move');
  const fastMove2 = pinch.sample(jitter(.44, .50), 99, aspect, true);
  assert.equal(fastMove2?.kind, 'move');
  // Fast drag across a 160ms dropped-frame gap (travel > 0.28) continues smoothly instead of deadlocking.
  const afterDrop = pinch.sample(jitter(.12, .20), 259, aspect, true);
  assert.equal(afterDrop?.kind, 'move');
  // Clear finger separation releases cleanly in 2 frames instead of staying stuck in pinching.
  assert.equal(pinch.sample(jitter(.12, .56), 292, aspect, true)?.kind, 'move');
  assert.equal(pinch.sample(jitter(.12, .56), 325, aspect, true)?.kind, 'release');
});

test('standing-distance small palm grabs reliably and reaches full turn with compact movement', () => {
  const pinch = createHandPinch();
  const farHand = (x, gap = .38) => {
    const pts = Array.from({length: 21}, () => ({x: 1 - x, y: .5}));
    // Standing ~2m away: palm height ~0.08 -> palm ~0.06 in 4:3
    pts[0].y += .08;
    const halfGap = .03 * gap;
    pts[4].x -= halfGap;
    pts[8].x += halfGap;
    return pts;
  };
  assert.equal(pinch.sample(farHand(.55, .38), 0, aspect, true), undefined);
  const grab = pinch.sample(farHand(.55, .38), 33, aspect, true);
  assert.equal(grab?.kind, 'grab');
  assert.ok(grab && grab.palm < .08);
  // Compact 0.095 leftward sweep at standing distance reaches full progress.
  assert.equal(pinchDragDirection(-.095, 0, grab.palm), 1);
  assert.equal(pinchDragProgress(-.095, 1, grab.palm), 1);
});

test('hand motion strictly assists pinch-intent flicks, disables open-palm waves, and blocks return strokes', () => {
  const openPalm = x => {
    const pts = Array.from({length: 21}, () => ({x: 1 - x, y: .55}));
    pts[0] = {x: 1 - x, y: .72};
    pts[4] = {x: 1 - x - .10, y: .54};
    for (const [idx, base] of [5, 9, 13, 17].entries()) {
      const ox = (idx - 1.5) * .025;
      pts[base] = {x: 1 - x + ox, y: .56};
      pts[base + 1] = {x: 1 - x + ox, y: .48};
      pts[base + 2] = {x: 1 - x + ox, y: .41};
      pts[base + 3] = {x: 1 - x + ox, y: .34};
    }
    return pts;
  };
  const pinchFlickHand = x => {
    const pts = hand(x, .34, .52);
    pts[5] = {x: 1 - x, y: .52};
    pts[6] = {x: 1 - x, y: .44};
    pts[8] = {x: 1 - x + .02, y: .46};
    pts[4] = {x: 1 - x - .02, y: .46};
    for (const [mcp, pip, tip] of [[9, 10, 12], [13, 14, 16], [17, 18, 20]]) {
      pts[mcp] = {x: 1 - x, y: .52};
      pts[pip] = {x: 1 - x, y: .48};
      pts[tip] = {x: 1 - x, y: .56};
    }
    return pts;
  };

  const swipe = createHandSwipe();
  // Independent open-palm waves are completely disabled.
  assert.equal(swipe.sample(openPalm(.72), 0, aspect, true), undefined);
  assert.equal(swipe.sample(openPalm(.60), 40, aspect, true), undefined);
  assert.equal(swipe.sample(openPalm(.42), 80, aspect, true), undefined);

  // Pinch-intent leftward flick assists turning forward (+1).
  assert.equal(swipe.sample(pinchFlickHand(.70), 200, aspect, true), undefined);
  assert.equal(swipe.sample(pinchFlickHand(.62), 240, aspect, true), undefined);
  assert.equal(swipe.sample(pinchFlickHand(.48), 280, aspect, true), 1);

  // Immediate return stroke is rejected while hand remains raised.
  assert.equal(swipe.sample(pinchFlickHand(.60), 320, aspect, true), undefined);
  assert.equal(swipe.sample(pinchFlickHand(.74), 360, aspect, true), undefined);

  // Lowering hand for >= 280ms unlocks next pinch-intent assist flick.
  assert.equal(swipe.sample(undefined, 400, aspect, true), undefined);
  assert.equal(swipe.sample(undefined, 700, aspect, true), undefined);

  // Deliberate rightward pinch-intent flick turns backward (-1).
  assert.equal(swipe.sample(pinchFlickHand(.30), 740, aspect, true), undefined);
  assert.equal(swipe.sample(pinchFlickHand(.38), 780, aspect, true), undefined);
  assert.equal(swipe.sample(pinchFlickHand(.54), 820, aspect, true), -1);

  // Post-pinch return suppression blocks reverse assist for 1.8s without blocking same-direction.
  const swipe2 = createHandSwipe();
  swipe2.suppressReturn(1, 1000);
  assert.equal(swipe2.sample(pinchFlickHand(.30), 1040, aspect, true), undefined);
  assert.equal(swipe2.sample(pinchFlickHand(.38), 1080, aspect, true), undefined);
  assert.equal(swipe2.sample(pinchFlickHand(.56), 1120, aspect, true), undefined);

  // Observing palm during an active pinch drag exposes forward momentum for blur-drop relay.
  const swipe3 = createHandSwipe();
  swipe3.observe(pinchFlickHand(.68), 0, aspect);
  swipe3.observe(pinchFlickHand(.58), 40, aspect);
  swipe3.observe(pinchFlickHand(.46), 80, aspect);
  const motion = swipe3.getMotion(80);
  assert.equal(motion.dir, 1);
  assert.ok(motion.speed > 2.0);

  // Closed fist sweep is rejected.
  const fistAt = x => {
    const pts = hand(x, .15, .52);
    for (const [pip, tip] of [[6, 8], [10, 12], [14, 16], [18, 20]]) {
      pts[pip] = {x: 1 - x, y: .46};
      pts[tip] = {x: 1 - x, y: .56};
    }
    return pts;
  };
  assert.equal(swipe2.sample(fistAt(.70), 3000, aspect, true), undefined);
  assert.equal(swipe2.sample(fistAt(.60), 3040, aspect, true), undefined);
  assert.equal(swipe2.sample(fistAt(.42), 3080, aspect, true), undefined);
});

test('multi-hand selector prefers actively pinching hand and stays locked during turns', () => {
  const selector = createPinchHandSelector();
  const resting = {points: hand(.25, .75, .60), side: 'Left'};
  const pinching = {points: hand(.65, .18, .50), side: 'Right'};
  // When idle, prefer the pinching hand over a resting second hand.
  assert.equal(selector.select([resting, pinching], aspect, 0, false)?.side, 'Right');
  // Once locked in a turn, stay with the active hand even if the other hand pinches nearby.
  const activeMoved = {points: hand(.52, .22, .50), side: 'Right'};
  const bystanderPinch = {points: hand(.20, .15, .60), side: 'Left'};
  assert.equal(selector.select([bystanderPinch, activeMoved], aspect, 33, true)?.side, 'Right');
});

test('selector ignores standing hanging/low resting hands and prefers a raised hand over a low relaxed hand', () => {
  const hangingHand = (x = .35, gap = .18, y = .72) => {
    const pts = Array.from({length: 21}, () => ({x: 1 - x, y}));
    // Wrist above knuckles (hand hanging downward while standing).
    pts[0].y = y - .16;
    pts[4].x -= .06 * gap;
    pts[8].x += .06 * gap;
    return pts;
  };
  const lowSidewaysHand = (x = .30, gap = .18, y = .82) => {
    const pts = Array.from({length: 21}, () => ({x: 1 - x, y}));
    // Resting horizontally near bottom edge.
    pts[0].x = (1 - x) - .12;
    pts[0].y = y + .01;
    pts[4].x -= .06 * gap;
    pts[8].x += .06 * gap;
    return pts;
  };
  const selector = createPinchHandSelector();
  // Standing with both hands hanging or resting low should not detect any active hand.
  assert.equal(selector.select([{points: hangingHand(.30, .15, .70), side: 'Left'}], aspect, 0, false), undefined);
  assert.equal(selector.select([{points: lowSidewaysHand(.70, .15, .82), side: 'Right'}], aspect, 33, false), undefined);

  // Raising one open hand while the other hangs downward selects the raised hand immediately.
  const raisedOpen = {points: hand(.68, .75, .42), side: 'Right'};
  const hanging = {points: hangingHand(.28, .15, .72), side: 'Left'};
  assert.equal(selector.select([hanging, raisedOpen], aspect, 66, false)?.side, 'Right');

  // Even when a lower relaxed hand is above the bottom cutoff and has fingers close together,
  // a clearly raised upright hand wins and reports switched=true when taking over.
  const lowerRelaxed = {
    points: (() => {
      const pts = Array.from({length: 21}, () => ({x: .72, y: .70}));
      pts[0].x = .60;
      pts[0].y = .70;
      pts[4].x -= .01;
      pts[8].x += .01;
      return pts;
    })(),
    side: 'Left',
  };
  const selector2 = createPinchHandSelector();
  assert.equal(selector2.select([lowerRelaxed], aspect, 0, false)?.side, 'Left');
  assert.equal(selector2.select([lowerRelaxed, raisedOpen], aspect, 33, false)?.side, 'Right');
  assert.equal(selector2.switched, true);
});


test('physical page accepts a loose pinch while isolated gestures retain their threshold', () => {
  const regular = createHandPinch();
  const paper = createHandPinch(true);
  for (const pinch of [regular, paper]) assert.equal(pinch.sample(hand(.5, .4), 0, aspect, true), undefined);
  assert.equal(regular.sample(hand(.5, .4), 33, aspect, true), undefined);
  assert.equal(regular.sample(hand(.5, .4), 66, aspect, true), undefined);
  assert.equal(paper.sample(hand(.5, .4), 33, aspect, true)?.kind, 'grab');
});

test('front camera maps pinches to the correct direction and slower travel in either direction', () => {
  for (const direction of [-1, 1]) {
    const tracker = createHandPageTracker();
    const start = direction === 1 ? .31 : .63;
    let time = 0;
    const send = (kind, travel = 0) => tracker.sample({kind, x: 1 - (start + direction * travel), y: .65}, undefined, time += 33, true, bookRegion);
    send('grab');
    assert.equal(send('move', .02), undefined);
    assert.ok(Math.abs(send('move', .105).progress - .35) < 1e-8);
    const half = send('move', .15);
    assert.equal(half.direction, direction);
    assert.ok(Math.abs(half.progress - .5) < 1e-8);
    assert.deepEqual(send('move', .15), half);
    assert.ok(send('move', .06).progress < .5);
    assert.deepEqual(send('release'), {kind: 'land', complete: false});
    send('grab');
    assert.ok(send('move', .19).progress > .5);
    assert.deepEqual(send('release'), {kind: 'land', complete: true});
  }
});

test('visible palm can lift, turn, hold and land a page without a pinch', () => {
  for (const direction of [-1, 1]) {
    const tracker = createHandPageTracker();
    let time = 0;
    const send = (travel, y) => tracker.sample(undefined, {x: .5 + direction * travel, y}, time += 40, true, bookRegion);
    send(0, .60);
    assert.equal(send(.01, .55), undefined);
    const half = send(.15, .49);
    assert.equal(half.direction, direction);
    assert.ok(Math.abs(half.progress - .5) < 1e-8);
    assert.deepEqual(send(.15, .49), half);
    assert.deepEqual(send(.20, .59), {kind: 'land', complete: true});
    assert.equal(send(.04, .60), undefined);
  }
});

test('uncalibrated palm ignores flat passes and cancels on sustained tracking loss', () => {
  const tracker = createHandPageTracker();
  tracker.sample(undefined, {x: .70, y: .60}, 0, true, bookRegion);
  assert.equal(tracker.sample(undefined, {x: .60, y: .60}, 40, true, bookRegion), undefined);
  assert.equal(tracker.sample(undefined, {x: .50, y: .60}, 80, true, bookRegion), undefined);
  assert.equal(tracker.sample(undefined, {x: .48, y: .55}, 120, true, bookRegion), undefined);
  assert.equal(tracker.sample(undefined, {x: .41, y: .50}, 160, true, bookRegion).kind, 'track');
  assert.equal(tracker.sample(undefined, undefined, 250, true, bookRegion), undefined);
  assert.equal(tracker.sample(undefined, {x: .41, y: .50}, 300, true, bookRegion).kind, 'track');
  assert.deepEqual(tracker.sample(undefined, undefined, 600, true, bookRegion), {kind: 'cancel'});
  assert.equal(tracker.sample(undefined, {x: .31, y: .60}, 630, false, bookRegion), undefined);
});

function bookScene(rects) {
  const width = 160, height = 120;
  const pixels = new Uint8Array(width * height).fill(52);
  for (const [x, y, w, h] of rects) {
    for (let row = y; row < y + h; row++) pixels.fill(214, row * width + x, row * width + x + w);
  }
  return {pixels, width, height};
}

test('locator finds the shallow split spread and waits for a stable position when the book moves', () => {
  const tracker = createBookRegionTracker();
  const spread = bookScene([[33, 66, 42, 13], [79, 66, 46, 13], [5, 7, 40, 18]]);
  const expected = {left: 33 / 160, right: 125 / 160, top: 66 / 120, bottom: 79 / 120};
  assert.deepEqual(findBookRegion(spread), expected);
  assert.equal(tracker.sample(spread, 0), undefined);
  assert.equal(tracker.sample(spread, 130), undefined);
  assert.deepEqual(tracker.sample(spread, 260), expected);
  assert.deepEqual(tracker.sample(bookScene([]), 390), expected);
  const moved = bookScene([[50, 88, 75, 11]]);
  assert.equal(tracker.sample(moved, 520), undefined);
  assert.equal(tracker.sample(moved, 650), undefined);
  assert.equal(tracker.sample(moved, 780)?.top, 88 / 120);
  assert.equal(tracker.sample(bookScene([]), 1430), undefined);
});

test('locator abstains when there is no paper or two comparable separate objects', () => {
  assert.equal(findBookRegion(bookScene([])), undefined);
  assert.equal(findBookRegion(bookScene([[8, 66, 58, 12], [94, 66, 58, 12]])), undefined);
});

test('paper color separates a white or yellow spread from a similarly bright blue tabletop', () => {
  const width = 160, height = 120;
  for (const paper of [[185, 185, 185, 255], [179, 192, 160, 255], [167, 187, 173, 255]]) {
    const data = new Uint8ClampedArray(width * height * 4);
    const table = [159, 192, 206, 255];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const edge = Math.max(0, Math.floor((95 - y) / 7));
        const onPaper = y >= 47 && y < 95 && x >= 28 + edge && x < 128 - edge;
        data.set(onPaper ? paper : table, (y * width + x) * 4);
      }
    }
    assert.deepEqual(findBookRegion(bookPaperFrame({data, width, height})),
      {left: 28 / 160, right: 128 / 160, top: 47 / 120, bottom: 95 / 120});
  }
});

test('hand-page rejects off-book starts and does not arm an outside pinch moved over paper', () => {
  const tracker = createHandPageTracker();
  let time = 0;
  const sample = (grip, palm, region = bookRegion) => tracker.sample(grip, palm, time += 35, true, region);
  assert.equal(sample({kind: 'grab', x: .94, y: .3}), undefined);
  assert.equal(sample({kind: 'move', x: .58, y: .62}, {x: .42, y: .62}), undefined);
  assert.equal(sample({kind: 'move', x: .39, y: .44}, {x: .61, y: .44}), undefined);
  sample({kind: 'release'});
  assert.equal(sample(undefined, {x: .15, y: .61}), undefined);
  assert.equal(sample(undefined, {x: .35, y: .43}), undefined);
  assert.equal(sample(undefined, {x: .58, y: .37}), undefined);
  sample(undefined, undefined);
  time += 310;
  sample(undefined, {x: .43, y: .63});
  assert.equal(sample(undefined, {x: .52, y: .51})?.kind, 'track');
});

test('hand-page cannot begin when the book has not been found', () => {
  const tracker = createHandPageTracker();
  assert.equal(tracker.sample({kind: 'grab', x: .69, y: .65}, undefined, 0, true, undefined), undefined);
  assert.equal(tracker.sample({kind: 'move', x: .49, y: .48}, undefined, 35, true, undefined), undefined);
});

test('hand-page extends toward the reader on the upper side of the front camera image', () => {
  const pinch = createHandPageTracker();
  const grip = (kind, x, y, time) => pinch.sample({kind, x: 1 - x, y}, undefined, time, true, bookRegion);
  grip('grab', .30, .48, 0);
  assert.equal(grip('move', .47, .37, 33)?.kind, 'track');

  const palm = createHandPageTracker();
  const hand = (x, y, time) => palm.sample(undefined, {x, y}, time, true, bookRegion);
  assert.equal(hand(.33, .41, 0), undefined);
  assert.equal(hand(.50, .46, 33), undefined);
  assert.equal(hand(.61, .37, 66)?.kind, 'track');

  const outside = createHandPageTracker();
  outside.sample({kind: 'grab', x: .69, y: .75}, undefined, 0, true, bookRegion);
  assert.equal(outside.sample({kind: 'move', x: .52, y: .65}, undefined, 33, true, bookRegion), undefined);
});

test('paper confirmation preserves live hand progress and refuses to commit a hand-only turn', () => {
  const evidence = createPaperTurnEvidence();
  const rest = bookScene([[40, 65, 80, 18]]);
  const nearbyHand = [{x: .32, y: .59}, {x: .40, y: .66}];
  evidence.observeRest(rest, bookRegion, []);
  const track = {kind: 'track', direction: 1, progress: .72};
  assert.equal(evidence.resolve(track), track);
  evidence.observeTurn(bookScene([[40, 65, 80, 18], [52, 68, 10, 5]]), nearbyHand);
  assert.deepEqual(evidence.resolve({kind: 'land', complete: true}), {kind: 'land', complete: false});
});

test('paper confirmation accepts a visible raised leaf and clears between gestures', () => {
  const evidence = createPaperTurnEvidence();
  const rest = bookScene([[40, 65, 80, 18]]);
  const raised = bookScene([[40, 65, 80, 18], [68, 40, 31, 25]]);
  const hand = [{x: .34, y: .43}, {x: .46, y: .56}];
  evidence.observeRest(rest, bookRegion, []);
  evidence.observeTurn(raised, hand);
  assert.equal(evidence.confirmed, true);
  assert.deepEqual(evidence.resolve({kind: 'land', complete: false}), {kind: 'land', complete: false});
  evidence.observeTurn(raised, hand);
  assert.deepEqual(evidence.resolve({kind: 'land', complete: true}), {kind: 'land', complete: true});
  assert.deepEqual(evidence.resolve({kind: 'land', complete: true}), {kind: 'land', complete: false});
});

test('paper confirmation ignores hand overlap, missing landmarks and uniform exposure changes', () => {
  const evidence = createPaperTurnEvidence();
  const rest = bookScene([[40, 65, 80, 18]]);
  const raised = bookScene([[40, 65, 80, 18], [68, 40, 31, 25]]);
  const hand = [{x: .41, y: .31}, {x: .63, y: .55}];
  evidence.observeRest(rest, bookRegion, []);
  evidence.observeTurn(raised, hand);
  assert.equal(evidence.confirmed, false);
  evidence.observeTurn(raised, []);
  assert.equal(evidence.confirmed, false);
  evidence.observeTurn({...rest, pixels: rest.pixels.map(pixel => Math.min(255, pixel + 88))}, hand);
  assert.equal(evidence.confirmed, false);
});

test('active paper hand survives detection order changes without transferring to a spectator', () => {
  const selector = createPaperHandSelection();
  const active = {points: hand(.66, .2, .62), side: 'Left'};
  const spectator = {points: hand(.12, .2, .55), side: 'Right'};
  assert.equal(selector.select([spectator, active], bookRegion, false).hand?.points, active.points);
  const moved = {points: hand(.58, .2, .60), side: 'Left'};
  assert.equal(selector.select([moved, spectator], bookRegion, true).hand?.points, moved.points);
  const overlap = {points: hand(.57, .2, .60), side: 'Right'};
  assert.equal(selector.select([overlap], bookRegion, true).hand, undefined);
  assert.equal(selector.select([spectator, moved], bookRegion, true).hand?.points, moved.points);
  const otherReader = {points: hand(.41, .2, .66), side: 'Right'};
  assert.equal(createPaperHandSelection().select([active, otherReader], bookRegion, false).hand, undefined);
});

test('a return stroke cannot reverse the previous turn and a fresh deliberate reverse still works', () => {
  const tracker = createHandPageTracker();
  const send = (kind, x, at) => tracker.sample({kind, x: 1 - x, y: .62}, undefined, at, true, bookRegion);
  tracker.completed(1, 100);
  send('grab', .64, 530);
  assert.equal(send('move', .50, 610), undefined);
  assert.equal(send('move', .36, 1010), undefined);
  assert.equal(send('release', .36, 1070), undefined);
  send('grab', .64, 1140);
  assert.equal(send('move', .46, 1240)?.direction, -1);
  assert.deepEqual(send('release', .46, 1320), {kind: 'land', complete: true});
});

test('a completed turn requires a fresh stable paper baseline and ignores movement from the other hand', () => {
  const evidence = createPaperTurnEvidence();
  const rest = bookScene([[40, 65, 80, 18]]);
  const raised = bookScene([[40, 65, 80, 18], [68, 40, 31, 25]]);
  const active = [{x: .34, y: .43}, {x: .46, y: .56}];
  const bystander = [{x: .42, y: .32}, {x: .64, y: .54}];
  evidence.observeRest(rest, bookRegion, []);
  evidence.observeTurn(raised, active, [bystander]);
  assert.equal(evidence.confirmed, false);
  evidence.observeTurn(raised, active);
  assert.deepEqual(evidence.resolve({kind: 'land', complete: true}), {kind: 'land', complete: true});
  assert.equal(evidence.ready, false);
  evidence.observeRest(rest, bookRegion, []);
  assert.equal(evidence.ready, false);
  evidence.observeRest(rest, bookRegion, []);
  assert.equal(evidence.ready, true);
});
