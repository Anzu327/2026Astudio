import {isNearBook, type BookRegion} from './bookRegion.ts';
import {PINCH_LOSS_MS, type PinchEvent} from './handPinch.ts';
import type {PageTurnEvent, Point} from './physicalPage';

type Drag = {direction: -1 | 1; progress: number};
const lift = .032;
const startTravel = .045;
const fullTravel = .30;

export function createHandPageTracker() {
  let anchor: Point | undefined;
  let pinchStart: number | undefined;
  let drag: Drag | undefined;
  let lastPalm: Point | undefined;
  let lastSeen = -Infinity;
  let outsidePinch = false;
  let lastCompleted: {direction: -1 | 1; time: number} | undefined;
  let blockedReturn = false;

  function finish(land: boolean): PageTurnEvent | undefined {
    const current = drag;
    drag = anchor = undefined;
    pinchStart = undefined;
    blockedReturn = false;
    if (current) return land ? {kind: 'land', complete: current.progress >= .5} : {kind: 'cancel'};
  }

  function follow(dx: number, time: number): PageTurnEvent | undefined {
    if (blockedReturn) return;
    if (!drag) {
      if (Math.abs(dx) < startTravel) return;
      // The camera in front of the book sees the reader's leftward turn moving right.
      const direction = dx > 0 ? 1 : -1;
      if (lastCompleted && direction !== lastCompleted.direction && time - lastCompleted.time < 850) {
        blockedReturn = true;
        return;
      }
      drag = {direction, progress: 0};
    }
    drag.progress = Math.max(0, Math.min(1, dx * drag.direction / fullTravel));
    return {kind: 'track', ...drag};
  }

  return {
    get active() {return pinchStart !== undefined || drag !== undefined;},
    resetHand() {
      finish(false);
      lastPalm = undefined;
      lastSeen = -Infinity;
      outsidePinch = false;
    },
    completed(direction: -1 | 1, time: number) {lastCompleted = {direction, time};},
    sample(grip: PinchEvent | undefined, palm: Point | undefined, time: number, enabled: boolean,
      region: BookRegion | undefined): PageTurnEvent | undefined {
      if (!enabled) {
        outsidePinch = false;
        return finish(false);
      }
      if (outsidePinch) {
        if (grip?.kind === 'release' || grip?.kind === 'cancel') outsidePinch = false;
        return;
      }
      if (!drag && anchor && (!region || !isNearBook(region, anchor, true))) anchor = undefined;
      if (pinchStart !== undefined) {
        if (grip?.kind === 'cancel') return finish(false);
        if (grip?.kind === 'release') return finish(true);
        if (grip?.kind === 'move') return follow(1 - grip.x - pinchStart, time);
        return;
      }
      if (grip?.kind === 'grab' && !drag) {
        const fingerX = 1 - grip.x;
        const liftOrigin = anchor && palm && anchor.y - palm.y >= lift &&
          Math.abs(palm.x - anchor.x) < .16 ? anchor : undefined;
        if (!region || (!isNearBook(region, {x: fingerX, y: grip.y}) && !liftOrigin)) {
          outsidePinch = true;
          anchor = undefined;
          return;
        }
        pinchStart = liftOrigin && palm ? fingerX - (palm.x - liftOrigin.x) : fingerX;
        anchor = undefined;
        return;
      }
      if (time - lastSeen >= PINCH_LOSS_MS) {
        const lost = finish(false);
        lastPalm = undefined;
        if (lost) return lost;
      }
      if (!palm || (lastPalm && Math.hypot(palm.x - lastPalm.x, palm.y - lastPalm.y) > .26)) return;
      lastSeen = time;
      lastPalm = palm;
      const palmNearBook = region && isNearBook(region, palm, true);
      if (!anchor) {
        if (!palmNearBook) return;
        anchor = palm;
      }
      const dx = palm.x - anchor.x;
      const rise = anchor.y - palm.y;
      if (blockedReturn && rise < lift / 2) {
        blockedReturn = false;
        anchor = palmNearBook ? palm : undefined;
        return;
      }
      if (drag) {
        const event = follow(dx, time);
        if (rise < lift / 2) {
          const landing = finish(true);
          if (palmNearBook) anchor = palm;
          return landing;
        }
        return event;
      }
      if (rise >= lift) return follow(dx, time);
      if (palm.y >= anchor.y || Math.abs(dx) >= startTravel) anchor = palmNearBook ? palm : undefined;
    },
  };
}
