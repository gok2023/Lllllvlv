import { motifs, type Motif, type Point } from "./motifs";
import { pileSchedule, type Batch } from "./dayPiles";
import type { Moment } from "./recap";
import { sheetSize } from "./composition";
import type { BoardSize } from "./growth";

type Area = BoardSize & Point;
export const foregroundLimit = 8;
const budget = sheetSize - foregroundLimit;
const project = ({ x, y, w, h }: Area, p: Point) => ({
  x: x + (p.x * w) / 1000,
  y: y + (p.y * h) / 600,
});

// Artwork and posters share one coordinate system. Fit the full silhouette
// once, including the edges of the first and last covers.
function canvas(area: Area, motif: Motif, inset: BoardSize) {
  const xs = motif.route.samples.map((p) => p.x);
  const ys = motif.route.samples.map((p) => p.y);
  const dx = Math.max(500 - Math.min(...xs), Math.max(...xs) - 500);
  const dy = Math.max(300 - Math.min(...ys), Math.max(...ys) - 300);
  const tiled = motifs.court.includes(motif);
  const maxWidth = Math.max(1, Math.min(area.w, ((area.w - inset.w - 16) * 500) / dx));
  const maxHeight = Math.max(1, Math.min(area.h, ((area.h - inset.h - 16) * 300) / dy));
  const h = Math.min(maxHeight, maxWidth * (tiled ? 0.6 : 0.8));
  const w = Math.min(maxWidth, h * (tiled ? 5 / 3 : 2.18));
  return {
    x: area.x + (area.w - w) / 2,
    y: area.y + (area.h - h) / 2,
    w,
    h,
  };
}

function along({ route }: Motif, t: number) {
  const d = t * route.length;
  const points = route.samples;
  let lo = 0,
    hi = points.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].distance <= d) lo = mid;
    else hi = mid;
  }
  const a = points[lo],
    b = points[hi];
  const fraction = (d - a.distance) / (b.distance - a.distance || 1);
  return {
    x: a.x + (b.x - a.x) * fraction,
    y: a.y + (b.y - a.y) * fraction,
    t,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

function distance(a: Point, b: Point, aspect: number) {
  return Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y) / aspect);
}

// Each caption is independent. First try a label on every day. When a
// turn is crowded, keep the other labels and fill the longest gaps first.
function stops(motif: Motif, frame: Area, span: number, minimum: BoardSize) {
  const { w, h } = minimum;
  const aspect = h / w;
  const between = (a: Point, b: Point) => distance(project(frame, a), project(frame, b), aspect);
  // On an almost closed shape the ends can be nearest neighbours. Move
  // sparse groups onto opposite shoulders to give both room to breathe.
  const target = span < 6 ? Math.max(w + 10, frame.w * 0.52) : w + 8;
  if (motif === motifs.court[0] && span <= 5) {
    // The ten equal edges put the five exposed tips at odd tenths.
    const tips = [0.1, 0.3, 0.5, 0.7, 0.9]
      .filter((_, i) => i === 0 || i === 4 || (i === 2 ? span % 2 !== 0 : span >= 4))
      .map((t) => along(motif, t));
    if (tips.every((p, i) => tips.slice(0, i).every((q) => between(p, q) >= w))) return tips;
  }
  let inset = 0;
  while (inset < 0.14 && between(along(motif, inset), along(motif, 1 - inset)) < target)
    inset += 0.02;
  const ends = [along(motif, inset), along(motif, 1 - inset)];
  const fits = (p: Stop, selected: Stop[], gap: number) =>
    selected.every((q) => between(p, q) >= gap) &&
    motif.landmarks.every(
      ([l, t, r, b]) =>
        (Math.max(l - p.x, p.x - r) * frame.w) / 1000 >= w / 2 ||
        (Math.max(t - p.y, p.y - b) * frame.h) / 600 >= h / 2,
    );
  const count = Math.min(span, span >= 200 ? 13 : 18);
  const chosen = [...ends];
  for (let i = 1; i < count - 1; i++) {
    const step = (1 - 2 * inset) / (count - 1);
    const p = [0, -0.1, 0.1, -0.2, 0.2, -0.29, 0.29]
      .map((k) => along(motif, inset + step * (i + k)))
      .find((p) => fits(p, chosen, w * (count === span ? 1 : 1.4)));
    if (p) chosen.push(p);
  }
  chosen.sort((a, b) => a.t - b.t);
  if (chosen.length === count) return chosen;
  // A turn on another part of the same contour can be closer than its
  // chronological neighbours. Try both sides of the gap before skipping it.
  for (const room of [1.36, 1.08]) {
    while (chosen.length < count) {
      const gaps = chosen
        .slice(1)
        .map((p, i) => ({ i, t: chosen[i].t, dt: p.t - chosen[i].t }))
        .sort((a, b) => b.dt - a.dt);
      const before = chosen.length;
      for (const { i, t, dt } of gaps) {
        const p = [0.5, 0.42, 0.58, 0.32, 0.68, 0.24, 0.76]
          .map((k) => along(motif, t + dt * k))
          .find((p) => fits(p, chosen, w * room));
        if (p) {
          chosen.splice(i + 1, 0, p);
          break;
        }
      }
      if (chosen.length === before) break;
    }
  }
  return chosen;
}

type Stop = ReturnType<typeof along>;
type Position = Area & {
  sample: Stop;
  mark?: string;
  tick?: number;
  lift?: Point;
  kind: "caption" | "cover" | "stroke";
};

function captions(area: Area, frame: Area, pins: Stop[], minimum: BoardSize, dense: boolean) {
  const ratio = minimum.h / minimum.w;
  const spots = pins.map((p) => project(frame, p));
  return spots.map(({ x, y }, i): Position => {
    let w = Math.min(
      2 * Math.min(x - area.x, area.x + area.w - x) - 10,
      dense ? minimum.w : area.w * 0.62,
    );
    let h = Math.min(
      2 * Math.min(y - area.y, area.y + area.h - y) - 10,
      dense ? minimum.h : area.h * (spots.length < 5 ? 0.54 : 0.33),
    );
    for (const other of spots) {
      if (other === spots[i]) continue;
      const dx = Math.abs(x - other.x),
        dy = Math.abs(y - other.y);
      if (dx * ratio > dy) w = Math.min(w, dx);
      else h = Math.min(h, dy);
    }
    return { x, y, w, h, sample: pins[i], kind: "caption" };
  });
}
// Available half-width of an upright 2:3 thumbnail. The single cover
// of a crowded date is centred ten pixels above its point. Its wider
// caption sits directly underneath the cover.
function clearance(p: Point, pin: Position) {
  const dx = Math.abs(p.x - pin.x),
    dy = p.y - pin.y;
  const size = (pin.h - 28) / 1.94;
  const jacket = Math.max(dx - size * 0.63, (Math.abs(dy + 10) - size * 0.89) / 1.5);
  const label = Math.max(dx - pin.w / 2, (Math.abs(dy - size * 0.84) - 13) / 1.5);
  return Math.min(jacket, label);
}

// One route through the entire period. Project the route onto the display
// first: the narrow side of an upright jacket uses less arc than its height.
function interval(motif: Motif, frame: Area, a: Position, b: Position, type: boolean) {
  const start = a.sample.t,
    end = b.sample.t;
  const count = Math.max(12, Math.ceil(((end - start) * motif.route.length) / 3));
  let previous: Point = a;
  let length = 0;
  const samples = Array.from({ length: count + 1 }, (_, i) => {
    const t = start + ((end - start) * i) / count;
    const p = project(frame, along(motif, t));
    length += distance(p, previous, 1.5);
    previous = p;
    return { ...p, t, length };
  });
  // At the height of a portrait we can pass closer to it than to the
  // wider date printed underneath it. Leave a narrow gutter around both.
  function outside(p: Point, pin: Position) {
    const dx = Math.abs(p.x - pin.x),
      dy = p.y - pin.y;
    if (type) return dx > pin.w / 2 + 2 || Math.abs(dy) > pin.h / 2 + 2;
    return clearance(p, pin) > 1;
  }
  const lo = Math.min(length * 0.46, samples.find((p) => outside(p, a))?.length ?? length);
  const hi = Math.max(
    length * 0.54,
    [...samples].reverse().find((p) => outside(p, b))?.length ?? 0,
  );
  let index = 0;
  function at(offset: number) {
    const d = lo + offset;
    while (index < count - 1 && samples[index + 1].length < d) index++;
    const p = samples[index],
      q = samples[index + 1];
    return along(
      motif,
      p.t + (q.t - p.t) * Math.min(1, (d - p.length) / (q.length - p.length || 1)),
    );
  }
  return { at, space: hi - lo };
}

// Each selected day gets an address. Short intervals use a jacket per day.
// For a crowd, interleave small jackets with strokes that cost no requests.
function fill(
  motif: Motif,
  frame: Area,
  pins: Position[],
  dates: number[],
  type: boolean,
  batches: Batch[],
) {
  const through = new Map(batches.map((b) => [b.first, b.last]));
  const positions: Position[] = [pins[0]];
  const arrows: Stop[] = [];
  const available = budget - pins.length;
  const total = dates.at(-1)! + 1 - pins.length;
  const quota = (n: number) => Math.round((available * n) / Math.max(1, total));
  // Use tighter spacing for a month or other short selection. Over a
  // long period keep enough unoccupied line to read the individual ticks.
  const pitch = total <= available ? 20 : 35;
  for (let i = 1; i < pins.length; i++) {
    const a = pins[i - 1],
      b = pins[i];
    const count = dates[i] - positions.length;
    const { at, space } = interval(motif, frame, a, b, type);
    // Leave a gap for the direction of travel, including on busy segments.
    const gap = space > 31 && (space > count * 14 + 15 || count > 3) ? 15 : 0;
    const room = space - gap;
    const before = positions.length - i;
    const capacity = quota(before + count) - quota(before);
    const fitAll = room >= count * 7.5 && capacity >= count;
    // Only reserve permanent miniature slots for ungrouped dates. Regular
    // spacing keeps an archived run legible even at a few pixels per day.
    const lastInPile = through.get(dates[i - 1]);
    const tail = lastInPile === undefined ? 0 : dates[i] - 1 - lastInPile;
    const spaced = !fitAll && lastInPile !== undefined;
    const small = type
      ? 0
      : fitAll
        ? count
        : spaced
          ? Math.min(tail, Math.floor(room / 22))
          : Math.min(capacity, Math.floor((room + 5) / pitch), count);
    const width = Math.min(29, (room / Math.max(1, small)) * (fitAll ? 1 : spaced ? 0.4 : 0.52));
    const step = (room - small * width) / Math.max(1, count);
    const spacing = room / Math.max(1, count);
    const major = spacing < 3.2 ? Math.max(5, Math.ceil(10 / Math.max(0.1, spacing))) : 1;
    let cursor = 0;
    for (let j = 0; j <= count; j++) {
      if (j === Math.floor(count / 2)) {
        if (gap || !count) arrows.push(at(count ? cursor + gap / 2 : space / 2));
        cursor += gap;
      }
      if (j === count) break;
      const cover = spaced
        ? j >= count - small
        : Math.round(((j + 1) * small) / count) > Math.round((j * small) / count);
      const size = step + (cover ? width : 0);
      const sample = at(cursor + size / 2);
      const w = cover ? Math.min(30, size * 0.85) : 3;
      positions.push({
        ...project(frame, sample),
        sample,
        // Keep a fine line through a crowded run with a longer notch
        // every few days, instead of fusing into a thick solid band.
        tick: j % major ? 2 : 3.7,
        w,
        h: w * 1.5,
        kind: cover ? "cover" : "stroke",
      });
      cursor += size;
    }
    positions.push(b);
  }
  return { positions, arrows };
}

function fitCovers(
  positions: Position[],
  pins: Position[],
  frame: Area,
  arrows: Stop[],
  enlarge: boolean,
) {
  const covers = positions.filter((p) => p.kind === "cover");
  const direction = arrows.map((arrow) => project(frame, arrow));
  for (const [i, p] of positions.entries()) {
    if (p.kind !== "cover") continue;
    // On the last beat, allow a small picture to grow into available space.
    // Preserve the same set of pictures and days throughout the transition.
    const width = p.w;
    if (enlarge) p.w = Math.min(29, p.w * 2);
    for (const q of [positions[i - 1], positions[i + 1]]) {
      if (q?.kind === "stroke") p.w = Math.min(p.w, 2 * distance(p, q, 1.5) - 1);
    }
    for (const arrow of direction) p.w = Math.min(p.w, 2 * distance(p, arrow, 1.5) - 10);
    // Compare both sides of bends, even if several days lie between them.
    for (const q of covers) {
      if (q !== p) p.w = Math.min(p.w, distance(p, q, 1.5) - 1.5);
    }
    for (const q of pins) p.w = Math.min(p.w, 2 * clearance(p, q));
    if (enlarge) p.w = Math.max(width, p.w);
    if (p.w < 6) {
      p.w = 3;
      p.kind = "stroke";
    }
    p.h = p.w * 1.5;
  }
}

// Reserve short-lived prints for crowded stretches. They sit beside their
// tick, clear of captions, arrows and prints still waiting to be filed.
// Alternate sides between batches. If the bend is full, keep the tick.
function freshPrints(
  positions: Position[],
  pins: Position[],
  frame: Area,
  area: Area,
  arrows: Stop[],
  batches: Batch[],
) {
  const direction = arrows.map((p) => project(frame, p));
  let sign = 1;
  for (const batch of batches) {
    sign = -sign;
    for (let i = batch.from; i <= batch.last; i++) {
      const p = positions[i];
      if (p.kind !== "stroke") continue;
      const angle = tangent(p.sample.angle, frame);
      // At most seven prints per batch plus two in the following batch.
      // Using fixed neighbours also prevents shifts as the earlier batch closes.
      const near = positions
        .slice(Math.max(0, i - 8), i + 4)
        .filter((q) => q.kind === "cover" || q.lift);
      for (const offset of [0, 14, 26, -14, -26]) {
        const q = {
          x: p.x - sign * Math.sin(angle) * offset,
          y: p.y + sign * Math.cos(angle) * offset,
        };
        if (q.x < area.x + 9 || q.x > area.x + area.w - 9 || q.y < 13 || q.y > area.h - 13)
          continue;
        if (
          pins.some((pin) => clearance(q, pin) < 13) ||
          direction.some((a) => distance(q, a, 1.5) < 10)
        )
          continue;
        if (near.some((n) => distance(q, n.lift ?? n, 1.5) < (n.lift ? 9 : 7 + n.w / 2))) continue;
        p.lift = q;
        break;
      }
    }
  }
}

function tangent(angle: number, frame: BoardSize) {
  return Math.atan2((Math.sin(angle) * frame.h) / 600, (Math.cos(angle) * frame.w) / 1000);
}

function stamp(p: Position, frame: Area) {
  // Draw the intervening days as a single path. Keep mark size independent
  // of the drawing's aspect ratio and use the actual screen tangent.
  const { x, y, angle } = p.sample;
  const a = tangent(angle, frame);
  const dx = (-Math.sin(a) * p.tick! * 1000) / frame.w;
  const dy = (Math.cos(a) * p.tick! * 600) / frame.h;
  return (
    "M" +
    (x - dx).toFixed(2) +
    " " +
    (y - dy).toFixed(2) +
    "l" +
    (2 * dx).toFixed(2) +
    " " +
    (2 * dy).toFixed(2)
  );
}

export function placement(
  motif: Motif,
  field: BoardSize,
  mirror: boolean,
  type: boolean,
  multiYear: boolean,
  dial: boolean,
  days: Moment[],
) {
  const span = days.length;
  const liveWidth = dial ? field.w : field.w * 0.62;
  const area = { x: mirror ? field.w - liveWidth : 0, y: 0, w: liveWidth, h: field.h };
  const scale = Math.max(1, Math.min(1.5, area.h / 610, area.w / 750));
  const minimum = type
    ? { w: 112 * scale, h: 60 }
    : { w: Math.max(multiYear ? 99 : span >= 21 ? 85 : 69, 58 * scale), h: 28 + 68 * scale };
  const inset =
    span < 6 ? { w: Math.min(area.w * 0.26, 151), h: Math.min(area.h * 0.36, 225) } : minimum;
  const frame = canvas(area, motif, inset);
  const chosen =
    span === 1 ? [{ ...motif.focus, t: 1, angle: 0 }] : stops(motif, frame, span, minimum);
  const dense = chosen.length < span;
  const perDay = dense ? 1 : Math.min(5, Math.floor(budget / span));
  const stride = (span - 1) / Math.max(1, chosen.length - 1);
  const dates = [0];
  // Keep dates in order even around an unevenly spaced turn. Use the first
  // viewing day of a nearby month when there is one in the middle third.
  for (let i = 1; i < chosen.length - 1; i++) {
    const progress = (chosen[i].t - chosen[0].t) / (chosen.at(-1)!.t - chosen[0].t);
    const low = dates[i - 1] + 1,
      high = span - chosen.length + i;
    const ideal = Math.round(progress * (span - 1));
    let date = Math.min(high, Math.max(low, ideal));
    if (dense) {
      for (let k = 0; k <= stride * 0.32; k++) {
        const month = [ideal - k, ideal + k].find(
          (j) =>
            j >= low &&
            j <= high &&
            (days[j].month !== days[j - 1].month || days[j].year !== days[j - 1].year),
        );
        if (month !== undefined) {
          date = month;
          break;
        }
      }
    }
    dates.push(date);
  }
  if (span > 1) dates.push(span - 1);
  const pins = captions(area, frame, chosen, minimum, dense);
  const batches = pileSchedule(dates);
  const { positions, arrows } = fill(motif, frame, pins, dates, type, batches);
  fitCovers(positions, pins, frame, arrows, false);
  if (!type && !dial) freshPrints(positions, pins, frame, area, arrows, batches);
  const limit = Math.min(245, area.h * (span <= 3 ? 0.29 : span <= 8 ? 0.18 : 0.13));
  for (const p of positions) if (p.kind !== "caption") p.mark = stamp(p, frame);
  const directions = (f: Area) =>
    arrows.map((p) => ({ ...p, degrees: (tangent(p.angle, f) * 180) / Math.PI }));
  const live = { frame, positions, arrows: directions(frame), limit };

  // Reframe the very same drawing on the last beat. Keep every small
  // jacket, stroke and date at its original position on the contour.
  const whole = { ...field, x: 0, y: 0 };
  const full = canvas(whole, motif, inset);
  const extra = !type && batches.length ? Math.min(0.34, Math.max(0, (field.w - 850) / 1350)) : 0;
  const large = captions(
    whole,
    full,
    chosen,
    { w: minimum.w * (1 + extra * 0.55), h: minimum.h * (1 + extra) },
    dense,
  );
  let caption = 0;
  const overview = dial
    ? live
    : {
        frame: full,
        arrows: directions(full),
        limit,
        positions: positions.map((p) =>
          p.kind === "caption"
            ? large[caption++]
            : {
                ...p,
                ...project(full, p.sample),
                lift: undefined,
                mark: stamp(p, full),
              },
        ),
      };
  if (!dial) {
    // A tight bend can bring the last two prints very close to the end
    // caption. Only let a caption grow into genuinely empty space.
    if (extra) {
      const singles = overview.positions.filter(
        (q, i) => q.kind === "cover" && !batches.some((b) => i >= b.from && i <= b.last),
      );
      for (const pin of large) {
        while (pin.h > minimum.h && singles.some((q) => clearance(q, pin) < q.w / 2 + 2)) {
          pin.h = Math.max(minimum.h, pin.h - 4);
        }
      }
    }
    fitCovers(overview.positions, large, full, arrows, true);
  }
  return { live, overview, perDay, liveWidth, batches };
}
