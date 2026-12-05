import {isNearBook, type BookRegion} from './bookRegion.ts';
import type {Point} from './physicalPage';

type Hand = {points: Point[]; side?: string};
const palmIndices = [0, 5, 9, 13, 17];

export function paperPalm(points: Point[]) {
  const center = {x: 0, y: 0};
  for (const index of palmIndices) {
    center.x += points[index].x / palmIndices.length;
    center.y += points[index].y / palmIndices.length;
  }
  return center;
}

export function createPaperHandSelection() {
  let previous: (Hand & {center: Point}) | undefined;
  return {
    select(hands: Hand[], region: BookRegion | undefined, locked: boolean) {
      const candidates = hands.filter(hand => hand.points.length === 21)
        .map(hand => ({...hand, center: paperPalm(hand.points)}));
      const eligible = region ? candidates.filter(({points, center}) =>
        isNearBook(region, points[4]) || isNearBook(region, points[8]) || isNearBook(region, center, true)) : [];
      const prior = previous;
      const matches = prior ? candidates.flatMap(candidate => {
        const distance = Math.hypot(prior.center.x - candidate.center.x, prior.center.y - candidate.center.y);
        const differentSide = prior.side && candidate.side && prior.side !== candidate.side;
        if (locked && differentSide) return [];
        return [{candidate, cost: distance + (differentSide ? .09 : 0)}];
      }).filter(match => match.cost <= .15).sort((a, b) => a.cost - b.cost) : [];
      const match = matches[0];
      if (match && (locked || eligible.length === 0 || eligible.includes(match.candidate)) &&
          (!matches[1] || matches[1].cost - match.cost > .028)) {
        previous = match.candidate;
        return {hand: previous, switched: false};
      }
      // Keep the old identity through occlusion; a second hand must never inherit its grip.
      if (locked) return {hand: undefined, switched: false};

      const hand = eligible.length === 1 ? eligible[0] : undefined;
      const switched = hand !== previous;
      previous = hand;
      return {hand, switched};
    },
  };
}
