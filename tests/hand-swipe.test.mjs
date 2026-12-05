import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHandSwipe} from '../src/handSwipe.ts';

const aspect = 4 / 3;
function hand(x, y = .68, open = true) {
  const points = Array.from({length: 21}, () => ({x, y}));
  for (const [column, base] of [5, 9, 13, 17].entries()) {
    for (let joint = 0; joint < 4; joint++) {
      points[base + joint] = {
        x: x + (column - 1.5) * .028,
        y: y - .1 - (open ? joint * .044 : (joint % 2) * .022),
      };
    }
  }
  return points;
}

test('a mirrored swipe turns one page, and the return stroke stays locked until the hand retracts', () => {
  const swipe = createHandSwipe();
  const sweep = (xs, time) => xs.map((x, i) => swipe.sample(hand(x), time + i * 85, aspect)).filter(Boolean);
  assert.deepEqual(sweep([.25, .3, .37, .44, .51, .58], 0), [1]);
  assert.deepEqual(sweep([.58, .51, .44, .37, .3, .25], 560), []);
  swipe.sample(undefined, 1100, aspect);
  swipe.sample(undefined, 1390, aspect);
  assert.deepEqual(sweep([.58, .51, .44, .37, .3, .25], 1450), [-1]);
});

test('stationary, vertical, closed-hand and discontinuous motion do not turn pages', () => {
  for (const points of [
    Array.from({length: 6}, () => hand(.4)),
    Array.from({length: 6}, (_, i) => hand(.4, .68 - i * .055)),
    Array.from({length: 6}, (_, i) => hand(.25 + i * .065, .68, false)),
    [hand(.25), hand(.3), undefined, hand(.55), hand(.6), hand(.65)],
  ]) {
    const swipe = createHandSwipe();
    assert.deepEqual(points.map((pose, i) => swipe.sample(pose, i * 85, aspect)).filter(Boolean), []);
  }
});

test('a brief missed detection preserves a continuous swipe', () => {
  const swipe = createHandSwipe();
  const poses = [hand(.25), hand(.3), undefined, hand(.42), hand(.47), hand(.52)];
  assert.deepEqual(poses.map((pose, i) => swipe.sample(pose, i * 70, aspect)).filter(Boolean), [1]);
});

test('frames captured during a page turn do not seed the next swipe', () => {
  const swipe = createHandSwipe();
  const poses = [.25, .3, .38, .43, .48, .51];
  assert.deepEqual(poses.map((x, i) => swipe.sample(hand(x), i * 85, aspect, i >= 3)).filter(Boolean), []);
});

test('two clear frames can recognize a fast swipe in either direction', () => {
  for (const direction of [1, -1]) {
    const swipe = createHandSwipe();
    assert.equal(swipe.sample(hand(.5), 0, aspect), undefined);
    assert.equal(swipe.sample(hand(.5 + direction * .15), 70, aspect), direction);
    assert.equal(swipe.sample(hand(.5), 130, aspect), undefined, 'the immediate return stroke stays locked');
  }
});

test('a short horizontal sweep can trigger before 100 ms', () => {
  const swipe = createHandSwipe();
  assert.equal(swipe.sample(hand(.40), 0, aspect), undefined);
  assert.equal(swipe.sample(hand(.45), 39, aspect), undefined);
  assert.equal(swipe.sample(hand(.51), 78, aspect), 1);
});

test('a fast vertical movement or a large tracking jump is rejected', () => {
  for (const end of [hand(.4, .39), hand(.76), hand(.56, .43)]) {
    const swipe = createHandSwipe();
    swipe.sample(hand(.4), 0, aspect);
    assert.equal(swipe.sample(end, 60, aspect), undefined);
  }
});
