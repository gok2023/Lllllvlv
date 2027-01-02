import type { Panorama } from "./composition";
import type { Moment } from "./recap";

export interface DayPile {
  first: number;
  last: number;
  backs: Moment[];
}

export interface Batch {
  first: number;
  from: number;
  last: number;
}

// Each interval keeps its own fixed root. Leave the final three days
// out of the last batch so the last part of the path stays readable.
export function pileSchedule(captions: number[]) {
  const span = captions.at(-1)! + 1;
  const batches: Batch[] = [];
  if (span < 21 || (span < 40 && span < 2.6 * captions.length)) return batches;
  for (let i = 1; i < captions.length; i++) {
    const first = captions[i - 1];
    const length = Math.min(captions[i], span - 3) - first;
    if (length < 3) continue;
    const count = Math.max(1, Math.round(length / 5));
    for (let j = 0; j < count; j++) {
      const from = first + Math.round((length * j) / count);
      const last = first + Math.round((length * (j + 1)) / count) - 1;
      batches.push({ first, from, last });
    }
  }
  return batches;
}

// Two settled days and today's foreground are protected. A seek reconstructs
// the same stacks without queuing animations or moving earlier captions.
export function pilesAt(days: Panorama["days"], start: number, cursor: number, batches: Batch[]) {
  const piles = new Map<number, DayPile>();
  let closing: Batch | undefined;
  for (const [i, batch] of batches.entries()) {
    if (batch.last + start + 3 > cursor) break;
    const next = batches[i + 1];
    if (next?.first === batch.first && next.last + start + 3 <= cursor) continue;
    const first = start + batch.first;
    const last = start + batch.last;
    if (last + 3 === cursor) closing = { first, from: batch.from + start, last };
    piles.set(first, {
      first,
      last,
      backs: [days[Math.floor((first + last) / 2)].first, days[last].first],
    });
  }
  return { piles, closing };
}

export function pileDates(days: Panorama["days"], pile: DayPile, wide: boolean) {
  const a = days[pile.first].first,
    b = days[pile.last].first;
  if (wide) return a.date + " — " + b.date;
  if (days[0].first.year !== days.at(-1)!.first.year && a.year === b.year && a.month === b.month)
    return a.date.slice(2) + "–" + b.monthDay.slice(-2);
  if (days[0].first.year !== days.at(-1)!.first.year)
    return a.date.slice(2, 7) + "–" + b.date.slice(2, 7);
  if (a.month === b.month) return a.monthDay + "–" + b.monthDay.slice(-2);
  return a.monthDay + "–" + b.monthDay;
}
