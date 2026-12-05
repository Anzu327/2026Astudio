import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandPinch, pinchDragDirection, pinchDragProgress} from '../src/handPinch.ts';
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

test('grab and release need two frames with hysteresis and suppress swipes', () => {
  const pinch = createHandPinch();
  const sample = (time, gap) => pinch.sample(hand(.5, gap), time, aspect, true);
  assert.equal(sample(0, .2), undefined);
  assert.equal(pinch.blocksSwipe(0), true);
  assert.equal(sample(33, .35), undefined);
  assert.equal(pinch.blocksSwipe(33), false);
  assert.equal(sample(66, .22), undefined);
  assert.deepEqual(sample(99, .22), {kind:'grab', x:.5, y:.5});
  assert.equal(sample(132, .38)?.kind, 'move');
  assert.equal(sample(165, .5), undefined);
  assert.equal(sample(198, .38)?.kind, 'move');
  assert.equal(sample(231, .5), undefined);
  assert.deepEqual(sample(264, .5), {kind:'release'});
  assert.equal(pinch.blocksSwipe(563), true);
  assert.equal(pinch.blocksSwipe(564), false);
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
      for (let i = 0; i < 12; i++) event = sample(x);
      return event.x - start.x;
    };
    assert.equal(pinchDragDirection(travel(.5 - dir * .03)), undefined);
    const mid = travel(.5 - dir * .215);
    assert.equal(pinchDragDirection(mid), dir);
    assert.ok(Math.abs(pinchDragProgress(mid, dir) - .5) < .01);
    assert.equal(travel(.5 - dir * .215), mid);
    assert.equal(pinchDragProgress(travel(.5), dir), 0);
    travel(.5 - dir * .2);
    assert.equal(pinchDragProgress(travel(.5 - dir * .41), dir), 1);
  }
});

test('short occlusion holds the grip and loss or a jump cancels without release', () => {
  const pinch = createHandPinch();
  const sample = (time, pose) => pinch.sample(pose, time, aspect, true);
  sample(0, hand());
  assert.equal(sample(33, hand()).kind, 'grab');
  assert.equal(sample(65, undefined), undefined);
  assert.equal(sample(125, hand(.47)).kind, 'move');
  assert.equal(sample(155, hand(.88, .9)), undefined);
  assert.equal(sample(374, undefined), undefined);
  assert.deepEqual(sample(375, hand(.46, .9)), {kind:'cancel'});
  assert.equal(pinch.blocksSwipe(400), true);
  assert.equal(sample(410, hand()), undefined);
  assert.equal(sample(440, hand()), undefined);
});

test('a pinch started while the book is busy requires reopening before it can grab', () => {
  const pinch = createHandPinch();
  const sample = (time, gap, enabled = true) => pinch.sample(hand(.5, gap), time, aspect, enabled);
  assert.equal(sample(0, .2, false), undefined);
  assert.equal(sample(35, .2), undefined);
  assert.equal(sample(70, .2), undefined);
  sample(105, .7);
  sample(140, .7);
  assert.equal(sample(175, .2), undefined);
  assert.equal(sample(210, .2).kind, 'grab');
});


test('physical page accepts a loose pinch while isolated gestures retain their threshold', () => {
  const regular = createHandPinch();
  const paper = createHandPinch(true);
  for (const pinch of [regular, paper]) assert.equal(pinch.sample(hand(.5, .4), 0, aspect, true), undefined);
  assert.equal(regular.sample(hand(.5, .4), 33, aspect, true), undefined);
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
  assert.deepEqual(tracker.sample(undefined, undefined, 550, true, bookRegion), {kind: 'cancel'});
  assert.equal(tracker.sample(undefined, {x: .31, y: .60}, 580, false, bookRegion), undefined);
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
  time += 250;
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
