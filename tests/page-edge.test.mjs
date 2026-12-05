import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPageAutoCalibrator} from '../src/pageAutoCalibration.ts';
import {calibratePageGeometry} from '../src/physicalPage.ts';
import {createPageEdgeScanner, createPageEdgeTracker} from '../src/pageEdge.ts';

const width = 480, height = 360;

// The oblique projection makes the long edge double back near the right
// stack. Its short edges distinguish the two angles at that overlap.
function project(x, elevation) {
  return [-1, 1].map(z => {
    const depth = 1 + .074 * x - .16 * elevation + .11 * z;
    return {x: .51 + (.235 * x + .115 * elevation + .022 * z) / depth,
      y: .49 + (.20 * z - .07 * elevation + .008 * x) / depth};
  });
}
function corners(degrees) {
  const radians = degrees * Math.PI / 180;
  return project(-Math.cos(radians), Math.sin(radians));
}
function frame(degrees) {
  const pixels = new Uint8Array(width * height).fill(37);
  const hinge = project(0, 0);
  function fillLeaf([top, bottom], color) {
    const points = [top, ...hinge, bottom];
    const edges = points.map((p, i) => [p, points[(i + 1) % points.length]]);
    for (let y = 0; y < height; y++) {
      const v = y / height;
      const cuts = edges.filter(([p, q]) => (p.y > v) !== (q.y > v))
        .map(([p, q]) => p.x + (q.x - p.x) * (v - p.y) / (q.y - p.y));
      if (cuts.length === 2) {
        pixels.fill(color, y * width + Math.ceil(Math.min(...cuts) * width),
          y * width + Math.ceil(Math.max(...cuts) * width));
      }
    }
  }
  fillLeaf(corners(0), 226);
  fillLeaf(corners(180), 226);
  if (degrees > 0 && degrees < 180) {
    fillLeaf(corners(degrees), Math.round(226 - 55 * Math.sin(degrees * Math.PI / 180)));
  }
  return {width, height, pixels};
}

test('finds both flat paper edges on a bright table beside a parallel dark object', () => {
  const scene = frame(0);
  const paperShades = [200, 163];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      if (scene.pixels[index] === 226) {
        scene.pixels[index] = paperShades[Number(x > width / 2)] - (y % 8 === 0 ? 9 : 0);
      } else {
        scene.pixels[index] = x > 395 && y > 65 && y < 293 ? 49 : 134;
      }
    }
  }

  const auto = createPageAutoCalibrator();
  assert.equal(auto(scene, 0).status, 'steady');
  let result;
  for (let i = 1; i <= 5; i++) result = auto(scene, i * 70);
  assert.equal(result.status, 'ready');
  const expected = [corners(0), corners(180)];
  assert.equal(result.guides.length, 2);
  for (const [side, pair] of result.guides.entries()) {
    for (const [corner, point] of pair.entries()) {
      assert.ok(Math.abs(point.x - expected[side][corner].x) < .025, JSON.stringify(pair));
      assert.ok(Math.abs(point.y - expected[side][corner].y) < .045, JSON.stringify(pair));
    }
  }
});

test('tracks a blank paper edge past its oblique projection overlap and holds or reverses', () => {
  const geometry = calibratePageGeometry([0, 90, 180].map(corners));
  assert.ok(geometry);
  const scan = createPageEdgeScanner({...geometry, flatFrames: [frame(0), frame(180)]});
  const tracker = createPageEdgeTracker();
  let time = 0;
  const sample = angle => tracker.sample(scan(frame(angle)), time += 34, true);
  const rest = angle => Array.from({length: 8}, () => sample(angle)).filter(Boolean);
  function travel(from, to) {
    const sign = Math.sign(to - from);
    for (let angle = from; angle !== to; angle += 5 * sign) sample(angle);
    return sample(to);
  }
  assert.deepEqual(rest(180), []);
  const middle = travel(180, 90);
  assert.equal(middle.kind, 'track');
  assert.equal(middle.direction, 1);
  assert.ok(Math.abs(middle.progress - .5) < .03);
  for (let i = 0; i < 35; i++) assert.deepEqual(sample(90), middle);
  travel(90, 180);
  assert.deepEqual(rest(180), [{kind: 'land', complete: false}]);
  travel(180, 0);
  assert.deepEqual(rest(0), [{kind: 'land', complete: true}]);
  travel(0, 180);
  assert.deepEqual(rest(180), [{kind: 'land', complete: true}]);

  assert.equal(travel(180, 90).kind, 'track');
  const missing = {scores: new Float32Array(181), flat: false};
  assert.equal(tracker.sample(missing, time + 200, true), undefined);
  assert.deepEqual(tracker.sample(missing, time + 900, true), {kind: 'cancel'});
});

test('learns from one continuous flip in either direction without manual capture', () => {
  for (const direction of [-1, 1]) {
    const auto = createPageAutoCalibrator();
    const start = direction === 1 ? 0 : 180;
    const end = 180 - start;
    let time = 0;
    const sample = degrees => auto(frame(degrees), time += 70);
    const rest = degrees => Array.from({length: 8}, () => sample(degrees));
    assert.equal(rest(start).at(-1).status, 'ready');
    for (let i = 4; i <= 65; i += 4) assert.equal(sample(start + i * direction).calibration, undefined);
    for (let i = 64; i >= 0; i -= 4) sample(start + i * direction);
    assert.ok(rest(start).every(result => !result.calibration));
    for (let i = 6; i < 180; i += 6) sample(start + i * direction);
    const result = rest(end).find(result => result.calibration);
    assert.ok(result?.calibration, 'the whole turn should complete calibration');
    const scan = createPageEdgeScanner(result.calibration);
    const tracker = createPageEdgeTracker();
    const track = degrees => tracker.sample(scan(frame(degrees)), time += 70, true);
    for (let i = 0; i < 8; i++) track(end);
    let event;
    for (let i = 4; i <= 90; i += 2) event = track(end - i * direction);
    event = track(90);
    assert.equal(event?.kind, 'track');
    assert.ok(Math.abs(event.progress - .5) < .08, String(event.progress));
    for (let i = 0; i < 5; i++) assert.deepEqual(track(90), event);
    const finish = [];
    for (let i = 92; i < 180; i += 2) finish.push(track(end - i * direction));
    finish.push(...Array.from({length: 8}, () => track(start)));
    assert.deepEqual(finish.filter(event => event?.kind === 'land'), [{kind: 'land', complete: true}]);
  }
});
