import {isNearBook, type BookRegion} from './bookRegion.ts';
import type {LumaFrame} from './pageEdge';
import type {PageTurnEvent, Point} from './physicalPage';

function handBounds(hand: Point[]) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const {x, y} of hand) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return {left: left - .022, top: top - .025, right: right + .022, bottom: bottom + .025};
}

function inside(region: BookRegion, x: number, y: number) {
  return x >= region.left && x <= region.right && y >= region.top && y <= region.bottom;
}

function pageMoved(rest: LumaFrame, frame: LumaFrame, region: BookRegion, hand: Point[], maskedHands: BookRegion[]) {
  const {width, height, pixels} = frame;
  if (rest.width !== width || rest.height !== height) return false;
  const activeHand = handBounds(hand);
  const masks = [activeHand, ...maskedHands];
  const covered = (x: number, y: number) => masks.some(mask => inside(mask, x, y));
  const spreadWidth = region.right - region.left;
  const minRow = Math.max(4, Math.round(spreadWidth * width * .10));
  const reach = Math.max(.14, spreadWidth * .32);
  const left = Math.max(0, Math.floor(Math.max(region.left - .035, activeHand.left - reach) * width));
  const right = Math.min(width, Math.ceil(Math.min(region.right + .035, activeHand.right + reach) * width));
  const top = Math.max(0, Math.floor((region.top - .27) * height));
  const bottom = Math.min(height, Math.ceil(region.bottom * height));
  const ref: number[] = [];
  for (const x of [.04, .13, .87, .96]) {
    if (x >= region.left - .06 && x <= region.right + .06) continue;
    for (const y of [.28, .49, .70, .89]) {
      if (covered(x, y)) continue;
      const i = Math.floor(y * height) * width + Math.floor(x * width);
      ref.push(pixels[i] - rest.pixels[i]);
    }
  }
  ref.sort((a, b) => a - b);
  const exposure = ref[Math.floor(ref.length / 2)] ?? 0;
  let raisedRows = 0, foldedRows = 0, darkened = 0, raisedStreak = 0, foldedStreak = 0;
  for (let y = top; y < bottom; y++) {
    const ny = y / height;
    const aboveBook = ny < region.top - .012;
    let bright = 0;
    for (let x = left; x < right; x++) {
      if (covered(x / width, ny)) continue;
      const i = y * width + x;
      const before = rest.pixels[i], after = pixels[i] - exposure;
      if (after >= 133 && after - before >= (aboveBook ? 23 : 21) && (!aboveBook || before < 136)) bright++;
      if (!aboveBook && before >= 140 && before - after >= 23) darkened++;
    }
    raisedStreak = aboveBook && bright >= minRow ? raisedStreak + 1 : 0;
    foldedStreak = !aboveBook && bright >= minRow ? foldedStreak + 1 : 0;
    raisedRows = Math.max(raisedRows, raisedStreak);
    foldedRows = Math.max(foldedRows, foldedStreak);
  }
  return raisedRows >= 3 || (foldedRows >= 4 && darkened >= minRow * 4);
}

export function createPaperTurnEvidence() {
  let rest: {frame: LumaFrame; region: BookRegion; masks: BookRegion[]} | undefined;
  let settling: {frame: LumaFrame; masks: BookRegion[]} | undefined;
  let needsSettling = false;
  let confirmed = false;

  return {
    get ready() {return !!rest;},
    observeRest(frame: LumaFrame, region: BookRegion | undefined, hand: Point[], otherHands: Point[][] = []) {
      if (!region) {
        rest = settling = undefined;
        return;
      }
      const hands = [hand, ...otherHands].filter(points => points.length);
      const masks = hands.map(handBounds);
      if (needsSettling) {
        const previous = settling;
        settling = {frame, masks};
        if (!previous || previous.frame.width !== frame.width || previous.frame.height !== frame.height) return;
        const {width, height, pixels} = frame;
        const ignored = [...masks, ...previous.masks];
        let visible = 0, changed = 0;
        for (let y = Math.floor(region.top * height); y < region.bottom * height; y += 3) {
          for (let x = Math.floor(region.left * width); x < region.right * width; x += 3) {
            if (ignored.some(mask => inside(mask, x / width, y / height))) continue;
            visible++;
            const i = y * width + x;
            if (Math.abs(pixels[i] - previous.frame.pixels[i]) >= 20) changed++;
          }
        }
        if (visible < 12 || changed > visible * .08) return;
        settling = undefined;
        needsSettling = false;
      }
      if (!rest || rest.frame.width !== frame.width || rest.frame.height !== frame.height ||
          Math.abs(region.top - rest.region.top) > .06 || Math.abs(region.left - rest.region.left) > .06 ||
          Math.abs(region.bottom - rest.region.bottom) > .06 || Math.abs(region.right - rest.region.right) > .06 ||
          !hands.some(points => points.some(point => isNearBook(region, point, true)))) {
        rest = {frame, region, masks};
      }
    },
    observeTurn(frame: LumaFrame, hand: Point[], otherHands: Point[][] = []) {
      if (!confirmed && rest && hand.length) {
        confirmed = pageMoved(rest.frame, frame, rest.region, hand, [...rest.masks, ...otherHands.map(handBounds)]);
      }
    },
    get confirmed() {return confirmed;},
    resolve(event: PageTurnEvent | undefined) {
      if (event?.kind !== 'land' && event?.kind !== 'cancel') return event;
      const accepted = confirmed;
      confirmed = false;
      if (event.kind === 'land' && event.complete && accepted) {
        rest = settling = undefined;
        needsSettling = true;
      }
      return event.kind === 'land' && event.complete && !accepted
        ? {kind: 'land', complete: false} as const
        : event;
    },
    resetTurn() {confirmed = false;},
  };
}
