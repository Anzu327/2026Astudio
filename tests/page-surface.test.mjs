import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createPageSurfaceTracker} from '../src/pageSurface.ts';

const width = 360, height = 270;
const left = 64, right = 296, top = 91, bottom = 228;

function image(angle = 0, bend = 0, blocked = false) {
  const pixels = new Uint8Array(width * height).fill(38);
  for (let y = top; y <= bottom; y++) pixels.fill(226, y * width + left, y * width + right);
  if (blocked) {
    for (let y = 10; y <= 245; y++) pixels.fill(72, y * width + 32, y * width + 333);
  } else if (angle > 0 && angle < 180) {
    // Integrate unit-length strips independently of the analytic model.
    const steps = 100;
    let x = (left + right) / 2, lift = 0;
    const upper = [{x, y: top}], lower = [{x, y: bottom}];
    for (let i = 0; i < steps; i++) {
      const direction = angle * Math.PI / 180 + bend * ((i + .5) / steps - .5);
      x -= Math.cos(direction) * (right - left) / (2 * steps);
      lift += Math.sin(direction) * (right - left) * .66 / (2 * steps);
      upper.push({x, y: top - lift});
      lower.push({x, y: bottom - lift});
    }
    const contour = [...upper, ...lower.reverse()];
    for (let y = 0; y < height; y++) {
      const intersections = [];
      for (let i = 0; i < contour.length; i++) {
        const a = contour[i], b = contour[(i + 1) % contour.length];
        if ((a.y <= y) !== (b.y <= y)) intersections.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y));
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        pixels.fill(168, y * width + Math.ceil(intersections[i]), y * width + Math.ceil(intersections[i + 1]));
      }
    }
  }
  return {width, height, pixels};
}

function session() {
  const tracker = createPageSurfaceTracker();
  let time = 0;
  function sample(angle, bend, blocked) {return tracker(image(angle, bend, blocked), time += 85, true);}
  for (let i = 0; i < 4; i++) assert.equal(sample(0).status, 'settling');
  assert.equal(sample(0).status, 'ready');
  const settle = angle => Array.from({length: 9}, () => sample(angle).event).filter(Boolean);
  function travel(from, to, bend) {
    for (let a = from; a !== to; a += 5 * Math.sign(to - from)) sample(a, bend);
    return sample(to, bend);
  }
  return {sample, settle, travel};
}

test('fits a bending sheet throughout a pause, reversal and turns in both directions', () => {
  const {sample, settle, travel} = session();
  const middle = travel(10, 90, -.6).event;
  assert.equal(middle?.kind, 'track');
  assert.equal(middle.direction, -1);
  assert.ok(Math.abs(middle.progress - .5) < .09, String(middle.progress));
  for (let i = 0; i < 13; i++) assert.deepEqual(sample(90, -.6).event, middle);
  travel(90, 10, -.6);
  assert.deepEqual(settle(0), [{kind: 'land', complete: false}]);
  travel(10, 170, -.6);
  assert.deepEqual(settle(180), [{kind: 'land', complete: true}]);
  const other = travel(170, 90, .6).event;
  assert.equal(other?.direction, 1);
  assert.ok(Math.abs(other.progress - .5) < .09, String(other.progress));
  travel(90, 10, .6);
  assert.deepEqual(settle(0), [{kind: 'land', complete: true}]);
});

test('holds a partially turned page through short loss and cancels sustained loss', () => {
  const {sample, travel} = session();
  assert.equal(travel(10, 85, -.6).event?.kind, 'track');
  assert.equal(sample(85, 0, true).status, 'occluded');
  assert.equal(sample(85, -.6).event?.kind, 'track');
  const events = Array.from({length: 10}, () => sample(85, 0, true).event).filter(Boolean);
  assert.deepEqual(events, [{kind: 'cancel'}]);
});

const sceneWidth = 420, sceneHeight = 340;

function notebook({angle = 0, bend = 0, from = -1, spread = 0, sleeve = false, blocked = false, light = 0, yaw = -.13,
  move = 0, stripedOnly = false, obscuredPrint = false} = {}) {
  const pixels = new Uint8Array(sceneWidth * sceneHeight).fill(71 + light);
  for (let y = 25; y < 305; y++) {
    pixels.fill(43 + light, y * sceneWidth + 23, y * sceneWidth + 54);
    pixels.fill(91 + light, y * sceneWidth + 372, y * sceneWidth + 392);
  }
  // A pinhole camera tilted toward the book, with yaw and a small roll.
  function project(x, h, z) {
    const horizontal = x * Math.cos(yaw) - z * Math.sin(yaw), along = x * Math.sin(yaw) + z * Math.cos(yaw);
    const distance = 4.8 - .58 * along - .81 * h;
    const vertical = .81 * along - .58 * h;
    return {x: 208 + move + (horizontal - .055 * vertical) * 475 / distance,
      y: 189 + (.055 * horizontal + vertical) * 475 / distance};
  }
  function paint(a, b, c, page, shade, hidePrint) {
    const det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(det) < .1) return;
    for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))); y <= Math.min(sceneHeight - 1, Math.ceil(Math.max(a.y, b.y, c.y))); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))); x <= Math.min(sceneWidth - 1, Math.ceil(Math.max(a.x, b.x, c.x))); x++) {
        const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / det;
        const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const s = a.u + u * (b.u - a.u) + v * (c.u - a.u);
        const t = a.v + u * (b.v - a.v) + v * (c.v - a.v);
        const rule = s > .12 && s < .97 && t > .09 && t < .87 && (t * 16) % 1 < .13;
        let ink = rule ? 29 : 0;
        // Textural corners in print and the small page labels.
        if (!stripedOnly && !hidePrint) for (let i = 0; i < 12; i++) {
          const cx = .24 + ((i * 97 + page * 131) % 599) / 1000;
          const cy = .09 + i * .068 + ((page * 7 + i * 13) % 9) / 1000;
          const dx = Math.abs(s - cx), dy = Math.abs(t - cy);
          if (dx < .048 && dy < .016) ink = dx > .024 || dy > .006 ? 79 : 43;
        }
        pixels[y * sceneWidth + x] = 230 + light - shade - ink;
      }
    }
  }
  function sheet(theta, curvature, page, shade, hidePrint = false) {
    const across = 22;
    let x = 0, h = 0;
    let distances = [project(x, h, -1.10), project(x, h, 1.10)];
    for (let i = 0; i < across; i++) {
      const a = theta + curvature * ((i + .5) / across - .5);
      x -= Math.cos(a) / across;
      h += Math.sin(a) / across;
      const next = [project(x, h, -1.10), project(x, h, 1.10)];
      const points = [...distances, ...next].map((p, j) => ({...p, u: (i + Number(j >= 2)) / across, v: j % 2}));
      paint(points[0], points[1], points[2], page, shade, hidePrint);
      paint(points[2], points[1], points[3], page, shade, hidePrint);
      distances = next;
    }
  }
  const [leftPage, rightPage] = Array.isArray(spread) ? spread : [spread, spread + 1];
  sheet(0, 0, leftPage, 4);
  sheet(Math.PI, 0, rightPage, 0);
  if (angle > 0 && angle < 180) {
    const theta = angle * Math.PI / 180;
    // The moving leaf occludes the stack on the far side; the visible face
    // changes near edge-on under a pitched camera.
    const front = from === -1 ? leftPage : rightPage;
    const face = (from === -1 ? angle < 55 : angle > 129) ? front : front + 3;
    sheet(theta, bend, face, Math.round(6 + 36 * Math.sin(theta)), obscuredPrint);
  }
  if (sleeve || blocked) {
    for (let y = 18; y < (blocked ? 315 : 126); y++) {
      const start = blocked ? 51 : 175 + Math.round((y - 18) * .95);
      pixels.fill(y % 12 < 5 ? 208 : 202, y * sceneWidth + start, y * sceneWidth + (blocked ? 380 : 413));
    }
  }
  return {width: sceneWidth, height: sceneHeight, pixels};
}

function texturedSession(yaw) {
  const tracker = createPageSurfaceTracker();
  let time = 0;
  function sample(input = {}) {return tracker(notebook({yaw, ...input}), time += 45, true);}
  function rest(input) {return Array.from({length: 13}, () => sample(input));}
  const ready = rest().find(result => result.status === 'ready');
  assert.ok(ready?.points?.length >= 15, 'finds distinct paper features in a perspective view');
  function travel(from, to, options) {
    const frames = [];
    for (let a = from; a !== to; a += 3 * Math.sign(to - from)) frames.push(sample({...options, angle: a}));
    return [...frames, sample({...options, angle: to})];
  }
  const tracks = frames => frames.filter(f => f.event?.kind === 'track');
  return {sample, rest, travel, tracks};
}

test('tracks a textured leaf under an oblique perspective, holds at a pause, then follows reversal and the new flat spread', () => {
  const {sample, travel, rest, tracks} = texturedSession(-.13);
  const first = tracks(travel(6, 42, {bend: .35}));
  assert.ok(first.length > 6, JSON.stringify(first.map(f => f.event.progress)));
  assert.equal(first.at(-1)?.event.direction, -1);
  assert.ok(first.at(-1)?.points.length >= 4);
  assert.ok(Math.abs(first.at(-1).event.progress - 42 / 180) < .09);
  const hold = Array.from({length: 12}, () => sample({angle: 42, bend: .35}));
  assert.ok(hold.every(f => f.status === 'tracking' && Math.abs(f.event.progress - 42 / 180) < .09));
  const backward = tracks(travel(39, 6, {bend: .33}));
  assert.ok(backward.at(-1)?.event.progress < .14);
  assert.deepEqual(rest().flatMap(f => f.event ? [f.event] : []), [{kind: 'land', complete: false}]);
  const forward = tracks(travel(6, 171, {bend: .18}));
  assert.ok(forward.at(-1)?.event.progress > .84, JSON.stringify(forward.map(f => f.event.progress)));
  assert.deepEqual(rest({spread: [4, 3]}).flatMap(f => f.event?.kind === 'land' ? [f.event] : []), [{kind: 'land', complete: true}]);
});

test('static ruling, moving background and a short sleeve occlusion cannot start a textured turn', () => {
  const {sample, rest, tracks} = texturedSession(.09);
  const clutter = [...rest({sleeve: true}), ...rest({light: 12}), ...rest({blocked: true}), ...rest()];
  assert.deepEqual(clutter.flatMap(f => f.event ? [f.event] : []), []);
  assert.deepEqual(tracks([sample({stripedOnly: true})]), []);
});

test('track loss cancels instead of committing a partly lifted textured page', () => {
  const {travel, tracks} = texturedSession(.07);
  const rising = tracks(travel(6, 42, {bend: .28, from: -1}));
  assert.ok(rising.at(-1)?.points.length >= 4);
  const {sample, rest} = texturedSession(.07);
  const events = [];
  for (let angle = 6; angle < 45; angle += 3) sample({angle});
  for (let i = 0; i < 18; i++) {
    const event = sample({angle: 42, blocked: true}).event;
    if (event) events.push(event);
  }
  assert.deepEqual(events, [{kind: 'cancel'}]);
  assert.ok(rest().every(f => f.event?.kind !== 'land'));
});

test('follows a right-to-left textured turn and prepares the next turn without skipping a spread', () => {
  const {travel, rest, tracks} = texturedSession(.09);
  const first = tracks(travel(174, 12, {bend: -.20, from: 1}));
  assert.ok(first.length > 26);
  assert.equal(first.at(-1)?.event.direction, 1);
  assert.ok(first.at(-1)?.event.progress > .84, JSON.stringify(first.map(f => f.event.progress)));
  const next = rest({spread: [4, 5]});
  assert.deepEqual(next.flatMap(f => f.event?.kind === 'land' ? [f.event] : []), [{kind: 'land', complete: true}]);
  assert.ok(next.at(-1)?.points?.length >= 15);
});

test('rejects the whole book moving and asks for a new flat reference', () => {
  const {sample, rest} = texturedSession(-.1);
  const shifted = [sample({move: 2}), sample({move: 4}), sample({move: 7}), ...rest({move: 9})];
  assert.ok(shifted.some(f => f.status === 'moved'), JSON.stringify(shifted.map(f => f.status)));
  assert.ok(shifted.every(f => !f.event));
});

test('keeps the same leaf through a brief obstruction and reverses after crossing the middle', () => {
  const {sample, rest, travel, tracks} = texturedSession(-.13);
  const initial = tracks(travel(6, 42, {bend: .18}));
  assert.ok(initial.at(-1)?.points.length >= 4);
  assert.ok([sample({blocked: true}), sample({blocked: true})].every(f => f.status === 'occluded' && !f.event));
  const resumed = sample({angle: 42, bend: .18});
  assert.equal(resumed.event?.kind, 'track');
  const beyond = tracks(travel(45, 126, {bend: .18}));
  assert.ok(beyond.at(-1)?.event.progress > .6);
  const reversed = tracks(travel(123, 9, {bend: .18}));
  assert.ok(reversed.at(-1)?.event.progress < .20);
  assert.deepEqual(rest().flatMap(f => f.event?.kind === 'land' ? [f.event] : []), [{kind: 'land', complete: false}]);
});

test('does not commit while a leaf is held just above the destination stack', () => {
  const {sample, rest, travel, tracks} = texturedSession(.09);
  const forward = tracks(travel(174, 18, {bend: -.20, from: 1}));
  assert.ok(forward.at(-1)?.event.progress > .81);
  const held = Array.from({length: 18}, () => sample({angle: 18, bend: -.20, from: 1}));
  assert.ok(held.every(f => f.event?.kind === 'track' && f.event.progress > .81));
  travel(15, 6, {bend: -.20, from: 1});
  assert.deepEqual(rest({spread: [4, 5]}).flatMap(f => f.event?.kind === 'land' ? [f.event] : []), [{kind: 'land', complete: true}]);
});

test('completes a camera-sized replay with repeated frames, a pause and a change of mind', () => {
  const tracker = createPageSurfaceTracker();
  function resize({width, height, pixels}) {
    const w = 480, h = Math.round(480 * height / width);
    const dst = new Uint8Array(w*h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = Math.max(0, (x + .5) * width / w - .5), v = Math.max(0, (y + .5) * height / h - .5);
        const i = Math.min(width - 2, Math.floor(u)), j = Math.min(height - 2, Math.floor(v));
        const a = u - i, b = v - j;
        const upper = pixels[j * width + i] * (1 - a) + pixels[j * width + i + 1] * a;
        const lower = pixels[(j + 1) * width + i] * (1 - a) + pixels[(j + 1) * width + i + 1] * a;
        dst[y * w + x] = Math.round((1 - b) * upper + b * lower);
      }
    }
    return {width: w, height: h, pixels: dst};
  }
  const route = (a, b) => Array.from({length: Math.abs(b - a) / 3 + 1}, (_, i) => a + i * 3 * Math.sign(b - a));
  const timeline = [174, ...route(171, 117), ...new Array(16).fill(117), ...route(120, 150), ...route(147, 6)];
  let time = 0;
  const outcomes = [];
  function sample(input, count) {
    const frame = resize(notebook({yaw: .09, ...input}));
    for (let i = 0; i < count; i++) {
      const event = tracker(frame, time += 33, true).event;
      if (event) outcomes.push(event);
    }
  }
  sample({}, 24);
  timeline.forEach((angle, i) => sample({angle, bend: -.20, from: 1}, i % 7 === 0 ? 1 : 2));
  sample({spread: [4, 5]}, 36);
  const progress = outcomes.filter(event => event.kind === 'track').map(event => event.progress);
  assert.ok(progress.some((value, i) => i && value < progress[i - 1] - .025));
  assert.ok(Math.max(...progress) > .88);
  assert.deepEqual(outcomes.filter(event => event.kind !== 'track'), [{kind: 'land', complete: true}]);
});

test('starts a ruled notebook turn when flat features disappear during the lift', () => {
  for (const side of [-1, 1]) {
    const {travel, rest, tracks} = texturedSession(-.13);
    const lifted = {bend: side === -1 ? .24 : -.20, from: side, obscuredPrint: true};
    // The original page has plentiful features. Only rules are legible on
    // the raised face, as when print falls in shadow or is foreshortened.
    const movement = side === -1 ? travel(6, 171, lifted) : travel(174, 9, lifted);
    const recorded = tracks(movement);
    assert.ok(recorded.some(f => f.points.length === 0 && f.event.progress < .35), 'outline can initiate an armed turn');
    assert.equal(recorded.at(-1)?.event.direction, side);
    assert.ok(recorded.at(-1)?.event.progress > .78, JSON.stringify(recorded.map(f => f.event.progress)));
    const landed = rest({stripedOnly: true}).flatMap(f => f.event?.kind === 'land' ? [f.event] : []);
    assert.deepEqual(landed, [{kind: 'land', complete: true}]);
  }
});

test('rearms with the book flat even when the background differs after a digital turn', () => {
  const tracker = createPageSurfaceTracker();
  for (let i = 0; i < 9; i++) tracker(notebook(), i * 90, true);
  assert.equal(tracker(notebook(), 820, false).status, 'busy');
  // Static cloth in the background was moved while the electronic book was busy.
  const background = notebook();
  for (let y = 20; y < 90; y++) background.pixels.fill(185, y * sceneWidth + 130, y * sceneWidth + 320);
  let result;
  for (let i = 0; i < 7; i++) result = tracker(background, 910 + i * 40, true);
  assert.equal(result.status, 'ready');
  assert.ok(result.counts.every(n => n > 0));
});
