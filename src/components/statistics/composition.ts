import type { Edition, Moment } from "./recap";

export const sheetSize = 96;

export interface Cover {
  first: Moment;
  at: number;
  // Index into the ordered list of active local days, once per distinct date.
  visits: number[];
}

export interface ViewingDay {
  first: Moment;
  entries: Moment[];
  works: Map<string, Moment>;
  standalone: number;
  episodes: Set<number>;
  seconds: number;
  bands: { name: string; seconds: number; entries: Moment[] }[];
}

export interface DiaryMonth {
  year: number;
  month: number;
  days: number[];
  works: Set<string>;
  hasStandalone: boolean;
  seconds: number;
}

const monthId = (year: number, month: number) => year * 12 + month;

export function panorama(date: Moment[], year?: number) {
  const covers: Cover[] = [];
  const titles = new Map<string, Cover>();
  const days: ViewingDay[] = [];
  const byDate = new Map<number, number>();
  const months = new Map<number, DiaryMonth>();
  function monthOf(y: number, m: number) {
    const key = monthId(y, m);
    let bucket = months.get(key);
    if (!bucket) {
      bucket = { year: y, month: m, days: [], works: new Set(), hasStandalone: false, seconds: 0 };
      months.set(key, bucket);
    }
    return bucket;
  }
  for (const m of date) {
    const month = monthOf(m.year, m.month);
    let day = days.at(-1);
    if (!day || day.first.day !== m.day) {
      day = {
        first: m,
        entries: [],
        works: new Map(),
        standalone: 0,
        episodes: new Set(),
        seconds: 0,
        bands: [],
      };
      byDate.set(m.day, days.length);
      month.days.push(days.length);
      days.push(day);
    }
    let band = day.bands.at(-1);
    if (!band || band.name !== m.daypart) {
      band = { name: m.daypart, seconds: 0, entries: [] };
      day.bands.push(band);
    }
    band.entries.push(m);
    band.seconds += m.seconds;
    day.entries.push(m);
    day.seconds += m.seconds;
    month.seconds += m.seconds;
    if (m.episode !== undefined) day.episodes.add(m.episode);
    if (day.works.has(m.work)) continue;
    if (m.type === "Episode") {
      day.standalone++;
      month.hasStandalone = true;
    }
    day.works.set(m.work, m);
    month.works.add(m.work);
    let cover = titles.get(m.work);
    if (!cover) {
      cover = { first: m, at: days.length - 1, visits: [] };
      titles.set(m.work, cover);
      covers.push(cover);
    }
    cover.visits.push(days.length - 1);
  }
  // A tie links to its earliest example. An episode opened twice on one day only counts once.
  const highlights: { label: string; entry: Moment }[] = [];
  if (days.length > 1) {
    for (const episode of [false, true]) {
      const value = (d: ViewingDay) => (episode ? d.episodes.size : d.works.size - d.standalone);
      const peak = days.reduce((best, day) => (value(day) > value(best) ? day : best));
      const count = value(peak);
      if (count <= 1) continue;
      highlights.push({
        label: "单日最多 " + count + (episode ? " 集" : " 部"),
        entry: peak.entries.find((m) =>
          episode ? m.episode !== undefined : m.type !== "Episode",
        )!,
      });
    }
  }
  const seconds = days.reduce((total, day) => total + day.seconds, 0);
  const calendar =
    year === undefined ? null : Array.from({ length: 12 }, (_, i) => monthOf(year, i));
  const activeMonths = [...months.values()].filter((m) => m.days.length);
  const monthIndex = new Map(activeMonths.map((m, i) => [monthId(m.year, m.month), i]));
  function monthFor(day: number) {
    const { year: y, month } = days[day].first;
    return monthIndex.get(monthId(y, month))!;
  }
  function closestDay(date: number) {
    return (
      byDate.get(date) ??
      days.reduce(
        (best, d, i) =>
          Math.abs(d.first.day - date) < Math.abs(days[best].first.day - date) ? i : best,
        0,
      )
    );
  }
  function adjacentWeek(i: number, direction: number) {
    // The first Thursday of 1970 was day zero. Each row begins on Monday.
    const weekday = (d: number) => (((d + 3) % 7) + 7) % 7;
    const source = days[i].first.day;
    const column = weekday(source);
    let row: number | undefined;
    let next: number | undefined;
    let best = 7;
    for (let j = i + direction; days[j]; j += direction) {
      const d = days[j].first.day,
        col = weekday(d);
      if (d - col === source - column) continue;
      row ??= d - col;
      if (d - col !== row) break;
      if (Math.abs(col - column) < best) {
        best = Math.abs(col - column);
        next = j;
      }
    }
    return next;
  }
  function onDay(day: number) {
    return [...days[day].works.keys()].slice(0, 3).map((k) => titles.get(k)!);
  }
  // Earlier titles contract to the lower row. A returning title uses the same keyed card.
  function recent(frame: number) {
    const seen = new Set<string>();
    for (let i = frame; i >= 0 && seen.size < sheetSize; i--) {
      for (const key of [...days[i].works.keys()].reverse()) {
        seen.add(key);
        if (seen.size === sheetSize) break;
      }
    }
    return [...seen].reverse().map((key) => titles.get(key)!);
  }
  const first = days[0].first,
    last = days[days.length - 1].first;
  // Equal spacing gives every active day the same width, even for long series.
  const position = (i: number) => (days.length > 1 ? i / (days.length - 1) : 0.5);
  const ticks = new Set<number>();
  for (let i = 0; i < days.length; i++) ticks.add(Math.round(position(i) * 366) / 366);
  const labels = [];
  const count = first.year === last.year ? 5 : 3;
  for (let i = 0; i < Math.min(days.length, count); i++) {
    const ix = Math.round(((days.length - 1) * i) / Math.max(1, Math.min(days.length, count) - 1));
    const m = days[ix].first;
    labels.push({ x: position(ix), label: first.year === last.year ? m.monthDay : m.date });
  }
  return {
    days,
    highlights,
    hasStandalone: covers.some((c) => c.first.type === "Episode"),
    seconds,
    calendar,
    activeMonths,
    monthFor,
    closestDay,
    adjacentWeek,
    byDate,
    covers,
    titles,
    onDay,
    recent,
    first,
    last,
    position,
    labels,
    marks: [...ticks],
  };
}
export type Panorama = ReturnType<typeof panorama>;

// Shift each poster as a single plane, using the same key for the daily arrangement
// and the contact sheet. The artwork itself is never stretched to make it move.
export function composition(
  width: number,
  height: number,
  count: number,
  complete: boolean,
  edition: Edition,
  textOnly: boolean,
) {
  const mirrored = edition === "scroll";
  const start = width * (complete ? 0.248 : 0.295);
  const space = width - start - width * 0.034;
  const center = start + space / 2;
  const pose = (x: number, y: number, size: number, tilt = 0, delay = 0) => ({
    transform: `translate3d(${(mirrored ? width - x : x) - 60}px,${y - 90}px,0) rotate(${mirrored ? -tilt : tilt}deg) scale(${size / 120})`,
    "--delay": Math.round(delay) + "ms",
  });
  if (complete) {
    let columns = 1,
      size = 0;
    for (let c = 1; c <= count; c++) {
      const cell = Math.min(space / c, (height * 0.9) / Math.ceil(count / c) / 1.5, height * 0.48);
      if (cell > size) {
        size = cell;
        columns = c;
      }
    }
    const rows = Math.ceil(count / columns);
    const w = Math.max(0, Math.min(size * (edition === "paper" ? 0.88 : 0.93), size - 2));
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / columns),
        cols = Math.min(count - row * columns, columns);
      const x = (i % columns) - (cols - 1) / 2,
        y = row - (rows - 1) / 2;
      const order = i / Math.max(1, count - 1);
      const delay = {
        night: order * 220,
        scroll: order * 360,
        premiere: (i % columns) * 12 + row * 10,
        bloom: (Math.abs(x) / columns) * 350 + row * 26,
        court: Math.hypot(x / columns, y / rows) * 490,
        paper: 0,
      }[edition];
      return pose(center + x * size, height / 2 + y * size * 1.5, w, 0, delay);
    });
  }
  const front = Math.min(count, 5);
  const back = count - front;
  const rows = Math.max(1, Math.ceil(back / Math.max(10, Math.floor(space / 26))));
  const cols = Math.ceil(back / rows);
  const small = Math.min((height * 0.137) / rows, (space / Math.max(1, cols)) * 0.94);
  const main = height * (back ? 0.73 : 0.95);
  const mid = height * (back ? 0.385 : 0.49);
  const stagger = { night: 66, scroll: 92, premiere: 42, bloom: 82, court: 64, paper: 35 }[edition];
  return Array.from({ length: count }, (_, i) => {
    if (i < back) {
      const pitch = Math.min(small * 1.12, space / cols);
      const row = Math.floor(i / cols);
      return pose(
        center + ((i % cols) - (Math.min(cols, back - row * cols) - 1) / 2) * pitch,
        height * 0.855 + (row - (rows - 1) / 2) * small * 1.62,
        small,
      );
    }
    const k = i - back,
      n = k - (front - 1) / 2,
      latest = i === count - 1;
    const delay = k * stagger;
    // Blank paper around one large subject, with the other impressions kept in the margin.
    if (edition === "paper" && front > 1) {
      const w = Math.min(main * 0.55, space * 0.39);
      if (latest) return pose(center + space * 0.19, mid, w, 0, delay);
      const across = front > 2 ? 2 : 1,
        levels = Math.ceil((front - 1) / across);
      const mini = Math.min(w * 0.62, (space * 0.42) / across, main * (levels === 2 ? 0.26 : 0.4));
      return pose(
        center - space * 0.24 + ((k % across) - (across - 1) / 2) * mini * 1.13,
        mid + (Math.floor(k / across) - (levels - 1) / 2) * mini * 1.67,
        mini,
        0,
        delay,
      );
    }
    // A symmetrical centre and interlocking side pairs keep the reading plane upright.
    if (edition === "court" && front > 2) {
      const w = Math.min(main * 0.51, space * 0.31);
      if (latest) return pose(center, mid, w, 0, 0);
      const side = k % 2 === 0 ? -1 : 1;
      const paired = k + 2 < front - 1 || k >= 2;
      return pose(
        center + side * w * 0.99,
        mid + (paired ? (k < 2 ? -0.48 : 0.48) : 0) * w,
        w * 0.59,
        0,
        stagger * (1 + Math.floor(k / 2)),
      );
    }
    // A poster can overlap its neighbour. A film title must keep its last character.
    const spacing = {
      night: 0.84,
      scroll: 1.04,
      premiere: 0.76,
      bloom: 0.77,
      court: 1.06,
      paper: 1.12,
    }[edition];
    const pitch = textOnly ? Math.max(spacing, 1.09) : spacing;
    const w = Math.min(main * (front === 1 ? 0.54 : 0.485), space / (1.19 + (front - 1) * pitch));
    const x = center + n * w * pitch;
    switch (edition) {
      case "scroll":
        return pose(x, mid, w, 0, delay);
      case "premiere":
        return pose(x, mid - n * main * 0.049, w * (latest ? 1 : 0.91), -6, delay);
      case "bloom":
        return pose(
          x,
          mid + main * (0.042 * Math.abs(n) - 0.03),
          w * (latest ? 1 : 0.91),
          n * 6.2,
          delay,
        );
      case "night":
        return pose(
          x,
          mid + main * (0.017 * n * n - 0.026),
          w * (latest ? 1 : 0.9),
          n * 1.75,
          delay,
        );
      default:
        return pose(x, mid, w, 0, delay);
    }
  });
}
