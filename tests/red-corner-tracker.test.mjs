import test from 'node:test';
import assert from 'node:assert/strict';
import {createRedCornerTracker} from '../src/redCornerTracker.ts';
import {findPageMarkers} from '../src/physicalPage.ts';

const marks = [
  {x: .18, y: .22, area: 40}, {x: .19, y: .78, area: 40},
  {x: .82, y: .24, area: 40}, {x: .81, y: .76, area: 40},
];

test('calibrates a flat red-corner spread and recognizes a crossing in both directions', () => {
  for (const direction of [1, -1]) {
    const tracker = createRedCornerTracker();
    const stationary = direction === 1 ? marks.slice(0, 2) : marks.slice(2);
    const source = direction === 1 ? marks.slice(2) : marks.slice(0, 2);
    assert.equal(tracker.sample(marks.slice(0, 3), 0, true).ready, false);
    assert.deepEqual(tracker.sample([...marks].reverse(), 30, true).anchors, marks);
    tracker.sample(marks, 65, false);
    tracker.sample(stationary, 100, false);
    tracker.sample(stationary, 135, false);
    assert.equal(tracker.sample(source, 240, false).direction, undefined);
    assert.equal(tracker.sample(source, 275, false).direction, direction);
    assert.equal(tracker.sample(source, 310, false).direction, undefined);
    tracker.sample(marks, 345, false);
    assert.equal(tracker.sample(marks, 380, false).direction, undefined);
  }
});

test('ignores a briefly obscured single red corner and accepts a full lift followed by landing', () => {
  const tracker = createRedCornerTracker(marks);
  for (const [time, frame] of [[0, marks], [35, marks], [70, marks.slice(0, 3)], [105, marks.slice(0, 3)], [400, marks], [435, marks]]) {
    assert.equal(tracker.sample(frame, time, false).direction, undefined);
  }
  tracker.sample(marks.slice(0, 2), 500, false);
  tracker.sample(marks.slice(0, 2), 535, false);
  tracker.sample(marks, 800, false);
  assert.equal(tracker.sample(marks, 835, false).direction, 1);
});

test('red scanning recognizes red marks while rejecting magenta in the same frame', () => {
  const width = 80, height = 60;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const square = (x, y, rgb) => {
    for (let row = y; row < y + 5; row++) {
      for (let col = x; col < x + 5; col++) data.set(rgb, (row * width + col) * 4);
    }
  };
  square(10, 10, [196, 40, 52]);
  square(60, 40, [199, 29, 162]);
  const image = {data, width, height};
  assert.deepEqual(findPageMarkers(image, 'red'), [{x: .15, y: .2, area: 25}]);
  assert.equal(findPageMarkers(image).length, 1);
  assert.equal(findPageMarkers(image, 'red', 95, 220).length, 0);
});

test('applies manually positioned detection circles only when all four contain distinct marks', () => {
  const tracker = createRedCornerTracker(marks);
  const points = marks.map(mark => ({x: mark.x + .025, y: mark.y}));
  const options = {width: 480, height: 360, radius: 20, editing: true};
  const failed = tracker.sample(marks.slice(0, 3), 0, points, options);
  assert.equal(failed.calibrationSucceeded, false);
  assert.deepEqual(failed.anchors, marks);
  assert.equal(tracker.sample(marks, 30, points, {...options, radius: 5}).calibrationSucceeded, false);
  const result = tracker.sample(marks, 60, points, options);
  assert.equal(result.calibrationSucceeded, true);
  assert.deepEqual(result.anchors.map(({x, y}) => ({x, y})), points);
  assert.deepEqual(result.counts, [40, 40, 40, 40]);
  const crossed = [points[2], points[3], points[0], points[1]];
  assert.equal(tracker.sample(marks, 90, crossed, options).calibrationSucceeded, false);
});

test('adjusting the four corners pauses turn detection until a fresh flat spread', () => {
  const tracker = createRedCornerTracker(marks);
  const editing = {width: 480, height: 360, radius: 26, editing: true};
  tracker.sample(marks, 0, false);
  tracker.sample(marks, 40, false);
  for (const [time, frame] of [[80, marks.slice(0, 2)], [120, marks.slice(0, 2)], [290, marks.slice(2)], [330, marks.slice(2)]]) {
    assert.equal(tracker.sample(frame, time, false, editing).direction, undefined);
  }
  assert.equal(tracker.sample(marks.slice(2), 370, false).direction, undefined);
  assert.equal(tracker.sample(marks.slice(2), 410, false).direction, undefined);
});
