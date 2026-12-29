import type { Edition, Moment } from "./recap";

export const sheetSize = 96;

export interface Cover {
  first: Moment;
  at: number;
  visits: number[];
}

export function panorama(date: Moment[], year?: number) {
  const covers: Cover[] = [];
  const byWork = new Map<string, Cover>();
  const days = new Set<number>();
  const months = new Set<string>();
  const calendar =
    year === undefined
      ? null
      : Array.from({ length: 12 }, (_, month) => ({
          number: month + 1,
          start: -1,
          days: new Set<number>(),
          works: new Set<string>(),
          scenes: 0,
        }));
  const stops: number[] = [];
  const frames = date.map((m, i) => {
    let cover = byWork.get(m.work);
    if (calendar && m.year === year) {
      const bucket = calendar[m.month];
      if (!bucket.scenes) bucket.start = i;
      bucket.works.add(m.work);
      bucket.days.add(m.day);
      bucket.scenes++;
    }
    const month = m.date.slice(0, 7);
    if (!cover || !months.has(month) || i === date.length - 1) stops.push(i);
    if (!cover) {
      cover = { first: m, at: i, visits: [] };
      byWork.set(m.work, cover);
      covers.push(cover);
    }
    cover.visits.push(i);
    days.add(m.day);
    months.add(month);
    return { works: covers.length, days: days.size };
  });
  // Each work gets a close-up on ordinary years. For very large collections,
  // bring in small chronological groups without stretching playback to hours.
  const stride = Math.max(1, Math.ceil(stops.length / 100));
  const cues = stops.filter((_, i) => i % stride === 0 || i === stops.length - 1);
  cues.push(date.length);
  const first = date[0],
    last = date[date.length - 1];
  const span = last.at - first.at;
  const position = (m: Moment) => (span ? (m.at - first.at) / span : 0.5);
  const marks = new Set<number>();
  for (const m of date) marks.add(Math.round(position(m) * 360) / 360);
  const labels = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(first.at + (span * i) / 4);
    if (i !== 0 && i !== 4 && (span < 4 * 86400000 || first.year !== last.year)) continue;
    if (!span && i === 4) continue;
    labels.push({
      x: span ? i / 4 : 0.5,
      label:
        first.day === last.day
          ? i
            ? last.time
            : first.time
          : (first.year === last.year ? "" : d.getFullYear() + ".") +
            String(d.getMonth() + 1).padStart(2, "0") +
            "." +
            String(d.getDate()).padStart(2, "0"),
    });
  }
  // A familiar work can come back to the front without getting a duplicate card.
  function recent(frame: number) {
    const seen = new Set<string>();
    for (let i = frame; i >= 0 && seen.size < sheetSize; i--) seen.add(date[i].work);
    return [...seen].reverse().map((work) => byWork.get(work)!);
  }
  return {
    covers,
    recent,
    calendar,
    frames,
    cues,
    first,
    last,
    span,
    position,
    labels,
    marks: [...marks],
  };
}
export type Panorama = ReturnType<typeof panorama>;

// Measured in CSS pixels. All phases use the same keyed elements and transform
// origin, including the final pull back from the fan to the ordered contact sheet.
export function composition(
  width: number,
  height: number,
  count: number,
  complete: boolean,
  edition: Edition,
) {
  const fromRight = edition === "scroll";
  const left = width * (complete ? 0.235 : 0.287);
  const available = width - left - width * 0.032;
  const center = left + available / 2;
  const layout = (x: number, y: number, size: number, tilt = 0) => ({
    transform: `translate3d(${(fromRight ? width - x : x) - 60}px,${y - 90}px,0) rotate(${fromRight ? -tilt : tilt}deg) scale(${size / 120})`,
  });
  if (complete) {
    let columns = 1,
      size = 0;
    for (let c = 1; c <= count; c++) {
      const cell = Math.min(
        available / c,
        (height * 0.9) / Math.ceil(count / c) / 1.5,
        height * 0.48,
      );
      if (cell > size) {
        size = cell;
        columns = c;
      }
    }
    const rows = Math.ceil(count / columns);
    const w = Math.min(size * 0.93, size - 2);
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / columns);
      const cols = Math.min(count - row * columns, columns);
      return layout(
        center + ((i % columns) - (cols - 1) / 2) * size,
        height / 2 + (row - (rows - 1) / 2) * size * 1.5,
        w,
      );
    });
  }
  const front = Math.min(count, 5);
  const back = count - front;
  const card = Math.min(height * (back ? 0.39 : 0.465), available / (1 + (front - 1) * 0.775));
  const spacing = Math.min(card * 0.96, (available - card * 1.11) / Math.max(1, front - 1));
  const rows = Math.max(1, Math.ceil(back / Math.max(10, Math.floor(available / 26))));
  const cols = Math.ceil(back / rows);
  const small = Math.min(
    (height * 0.137) / rows,
    (available / Math.max(cols, 1)) * 0.94,
    card * 0.48,
  );
  const lean = { night: 2.5, scroll: 0, premiere: -2, bloom: 4.3, court: 1.6, paper: 0 }[edition];
  return Array.from({ length: count }, (_, i) => {
    if (i < back) {
      const pitch = Math.min(small * 1.12, available / cols);
      const row = Math.floor(i / cols);
      return layout(
        center + ((i % cols) - (Math.min(cols, back - row * cols) - 1) / 2) * pitch,
        height * 0.855 + (row - (rows - 1) / 2) * small * 1.62,
        small,
      );
    }
    const n = i - back - (front - 1) / 2;
    const lift = edition === "paper" || edition === "scroll" ? 0 : Math.abs(n) * 0.027;
    const tilt = edition === "premiere" ? -5 : n * lean;
    return layout(
      center + n * spacing,
      height * ((back ? 0.38 : 0.48) + lift),
      card * (i === count - 1 ? 1 : 0.9),
      tilt,
    );
  });
}
