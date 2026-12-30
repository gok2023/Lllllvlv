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
  const first = days[0].first,
    last = days[days.length - 1].first;
  // Equal spacing gives every active day the same width, even for long series.
  const position = (i: number) => (days.length > 1 ? i / (days.length - 1) : 0.5);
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
    first,
    last,
    position,
    labels,
    peak: days.reduce((peak, day) => Math.max(peak, day.seconds), 1),
  };
}
export type Panorama = ReturnType<typeof panorama>;

// The optional collection displays one thumbnail per work in first-viewing order.
export function contactSheet(width: number, height: number, count: number, edition: Edition) {
  const mirrored = edition === "scroll";
  const start = width * 0.248;
  const space = width - start - width * 0.034;
  const center = start + space / 2;
  const pose = (x: number, y: number, size: number, tilt = 0, delay = 0) => ({
    transform: `translate3d(${(mirrored ? width - x : x) - 60}px,${y - 90}px,0) rotate(${mirrored ? -tilt : tilt}deg) scale(${size / 120})`,
    "--delay": Math.round(delay) + "ms",
  });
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
