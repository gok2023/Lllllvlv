import { sheetSize, type Cover, type DiaryMonth, type Panorama } from "./composition";
import type { Edition, Moment } from "./recap";

export type GrowthPoint = { x: number; y: number };
export type GrowthCard = GrowthPoint & {
  key: string;
  entry: Moment;
  w: number;
  h: number;
  tilt: number;
  label?: boolean;
};
export type GrowthNode = GrowthPoint & {
  id: number;
  index: number;
  row: number;
  direction: number;
  active: boolean;
  power: number;
  cards: GrowthCard[];
};

export interface BoardSize {
  w: number;
  h: number;
}

function card(entry: Moment, x: number, y: number, w: number, tilt = 0): GrowthCard {
  // Each local day keeps its own impression. Only the decoded image is shared.
  return { key: entry.day + "/" + entry.work, entry, x, y, w, h: w * 1.5, tilt };
}

const angles = { night: 3.4, scroll: 0, premiere: -5, bloom: 6, court: 0, paper: 0 };
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

// The large crown contains only films actually watched on this day. A second row
// keeps a busy Saturday legible without pushing its posters into adjacent dates.
function crown(node: GrowthNode, works: Moment[], space: number, edition: Edition, type: boolean) {
  const top = node.y * 0.065;
  const area = node.y - top - clamp(node.y * 0.21, 38, 115);
  const mid = top + area / 2;
  const n = works.length;
  const rows = n > 5 || (n > 3 && space / area < 1.35) ? 2 : 1;
  const cols = Math.ceil(n / rows);
  const gap = type
    ? 1.1
    : { night: 0.98, scroll: 1.1, premiere: 0.9, bloom: 0.96, court: 1.09, paper: 1.15 }[edition];
  const size = Math.min((area * 0.61) / rows, space / (1.24 + (cols - 1) * gap));
  node.cards = works.map((m, i) => {
    const row = Math.floor(i / cols);
    const dx = (i % cols) - (Math.min(n - row * cols, cols) - 1) / 2;
    const center = mid + (row - (rows - 1) / 2) * 1.68 * size;
    const tilt = type ? 0 : angles[edition];
    const x = node.x + node.direction * dx * size * gap;
    const a = rows === 1 ? dx : 0;
    if (edition === "premiere")
      return card(m, x, center - a * size * 0.087, size * (i === n - 1 ? 1 : 0.95), tilt);
    if (edition === "bloom" || edition === "night") {
      const rise = edition === "night" ? 0.05 * a * a : 0.105 * Math.abs(a);
      return card(m, x, center + rise * size, size * (1 - Math.abs(a) * 0.055), a * tilt);
    }
    if (edition === "court" && n === 3)
      return card(m, x, center + Math.abs(a) * size * 0.1, size * (a ? 0.78 : 1));
    if (edition === "paper" && n > 1 && rows === 1 && i < n - 1)
      return card(m, x, center + size * 0.18, size * 0.76);
    return card(m, x, center, size);
  });
}

// Give adjacent days separate space. Duration influences both the length of the
// stems and the skyline. The bends use absolute day indices so they never jitter.
function cluster(
  node: GrowthNode,
  works: Moment[],
  slot: number,
  band: number,
  edition: Edition,
  type: boolean,
) {
  const n = works.length;
  if (type) {
    // Printed titles need real text size even when the same cell could fit
    // several tiny photos. Stack legible slips over their shared date.
    const stem = clamp(band * (0.15 + node.power * 0.06), 14, 44);
    const space = Math.max(18, band - stem - 3);
    const count = Math.min(n, Math.max(1, Math.floor(space / 21)));
    const h = clamp(space / count - 4, 17, 36);
    const w = Math.min(slot * 0.92, 226);
    node.cards = works.slice(0, count).map((entry, i) => ({
      ...card(entry, node.x, node.y - stem - (count - 1 - i) * (h + 4) - h / 2, w),
      h,
      label: true,
    }));
    return;
  }
  const lean = Math.sin(node.id * 2.4);
  const breath = edition === "paper" ? 0.78 : 1;
  const pitch = edition === "scroll" || edition === "paper" ? 1.05 : 0.82;
  const stem = clamp(band * (0.082 + node.power * 0.245), 14, 76);
  const available = Math.max(18, band - stem - 8);
  const size =
    Math.min(available / (1.72 + n * 0.036), (slot * 0.93) / (1.14 + pitch * (n - 1)), 144) *
    breath;
  node.cards = works.map((m, i) => {
    const offset = i - (n - 1) / 2;
    const angle = angles[edition] * (edition === "premiere" ? 1 : offset + lean * 0.7);
    const x = node.x + node.direction * offset * size * pitch;
    const contour = (edition === "premiere" ? offset : -Math.abs(offset)) * 0.12;
    const y = node.y - stem - size * (0.75 + (n - 1) * 0.085 + contour);
    return card(m, x, y, size, angle);
  });
}

// Never request more than one wall's worth of distinct thumbnails. Split only
// between whole days, including when a densely watched month hits that limit.
function pageStarts(
  timeline: Panorama,
  capacity: number,
  perDay: number,
  from: number,
  until: number,
) {
  const starts = [from];
  const shown = new Set<string>();
  let cards = 0;
  for (let i = from; i < until; i++) {
    const d = timeline.days[i];
    const keys = [...d.works.keys()].slice(0, perDay);
    const extra = keys.reduce((sum, key) => sum + Number(!shown.has(key)), 0);
    if (
      i - starts.at(-1)! >= capacity ||
      cards + keys.length > 160 ||
      shown.size + extra > sheetSize
    ) {
      starts.push(i);
      shown.clear();
      cards = 0;
    }
    cards += keys.length;
    for (const key of keys) shown.add(key);
  }
  return starts;
}

// Allocate room for a group before placing it. Consecutive crowded days share
// surplus width without taking away the minimum space for a readable date.
function rowSlots(timeline: Panorama, start: number, columns: number, width: number) {
  const minimum = Math.min(width / columns, timeline.first.year === timeline.last.year ? 58 : 83);
  const weights = Array.from({ length: columns }, (_, i) =>
    Math.pow(Math.min(timeline.days[start + i]?.works.size ?? 2, 5), 0.82),
  );
  const unit = (width - columns * minimum) / weights.reduce((a, b) => a + b, 0);
  let left = 0;
  return weights.map((weight) => {
    const slot = minimum + weight * unit;
    const center = left + slot / 2;
    left += slot;
    return { slot, center };
  });
}

// Use the actual number of entries on the reached rows for the request bound.
// A week of one series should not evict the previous week of a different one.
function historyStart(
  timeline: Panorama,
  frame: number,
  cols: number,
  rows: number,
  limit: number,
) {
  let start = Math.max(0, Math.ceil(frame / cols) - rows) * cols;
  let count = Math.min(timeline.days[frame].works.size, 8);
  for (let i = frame - 1; i >= start; i--) {
    count += Math.min(timeline.days[i].works.size, limit);
    if (count > sheetSize) {
      start = (Math.floor(i / cols) + 1) * cols;
      break;
    }
  }
  return start;
}

function profile(n: GrowthNode, edition: Edition, col: number, cols: number) {
  const u = (col + 0.5) / cols;
  const t = n.index;
  const contour = {
    night: 0.52 + 0.43 * Math.sin(t * 1.03 + 1.24),
    bloom: 0.42 + 0.21 * Math.cos(t * 1.81) + 0.22 * Math.sin(t * 3.37),
    scroll: 0.48 + 0.27 * Math.sin(t * 1.04) + 0.18 * Math.sin(t * 2.61),
    premiere: 0.16 + 0.7 * (n.direction === 1 ? u : 1 - u),
    court: 0.13 + 0.74 * (1 - Math.abs(2 * u - 1)),
    paper: 0.15 + 0.1 * Math.sin(t * 1.81),
  }[edition];
  return clamp(contour * 0.86 + n.power * 0.14, 0, 1);
}

export function growth(
  timeline: Panorama,
  frame: number,
  board: BoardSize,
  edition: Edition,
  type: boolean,
  anchor: number | null,
  month?: DiaryMonth,
) {
  const { days, titles } = timeline;
  const overview = frame === days.length || !!month;
  // The calendar ring always includes quiet days. Only its adjoining poster
  // field is scoped to the current month, in the same local day coordinates.
  const dialWidth = month ? Math.min(board.w * 0.435, board.h * 1.07) : 0;
  const header = month ? clamp(board.h * 0.11, 48, 77) : 0;
  const w = board.w - dialWidth;
  const h = board.h - header;
  const mirror = edition === "scroll" ? -1 : 1;
  const historyWidth = w * (overview ? 0.94 : 0.445);
  const maxCols = Math.max(1, Math.floor(historyWidth / (overview ? 83 : 95)));
  const maxRows = Math.max(1, Math.floor(h / (overview ? 117 : 139)));
  const limit = Math.min(64, maxCols * maxRows);
  const perDay = 5;
  // Distribute long years evenly. A nearly empty last sheet would hide the
  // accumulation at the very instant the final day settles.
  const from = month?.days[0] ?? 0;
  const until = from + (month?.days.length ?? days.length);
  const span = until - from;
  const capacity = Math.ceil(span / Math.ceil(span / limit));
  const pages = overview ? pageStarts(timeline, capacity, perDay, from, until) : [0];
  const target = anchor === null ? until - 1 : timeline.closestDay(anchor);
  const page = pages.reduce((current, offset, i) => (offset <= target ? i : current), 0);
  const end = overview ? (pages[page + 1] ?? until) : frame;
  const historyCols = Math.min(7, maxCols);
  const historyRows = Math.min(maxRows, 4);
  // Advance a whole row at a time. Earlier posters stay fixed while a row fills.
  const start = overview
    ? pages[page]
    : historyStart(timeline, frame, historyCols, historyRows, perDay);
  const skipRows = overview ? 0 : start / historyCols;
  const count = end - start;
  const rows = overview
    ? clamp(
        Math.round(Math.sqrt((count * h) / (historyWidth * 1.4))),
        Math.ceil(count / maxCols),
        Math.min(count, maxRows),
      )
    : Math.max(1, Math.ceil(count / historyCols));
  const columns = overview ? Math.ceil(count / rows) : Math.min(historyCols, Math.max(count, 1));
  let slots: ReturnType<typeof rowSlots> = [];
  const band = (h - 9) / rows;
  const nodes: GrowthNode[] = [];
  const visible = new Map<string, Cover>();
  function root(index: number, row: number, direction: number, active: boolean): GrowthNode {
    const d = days[index];
    return {
      id: d.first.day,
      index,
      row,
      direction,
      active,
      cards: [],
      x: 0,
      y: 0,
      power: Math.sqrt(d.seconds / timeline.peak),
    };
  }
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / columns);
    const direction = ((row + skipRows) % 2 ? -1 : 1) * mirror;
    const index = start + i;
    const n = root(index, row, direction, false);
    const col = i % columns;
    if (!col) slots = rowSlots(timeline, index, columns, historyWidth);
    const { slot: pitch, center: u } = slots[col];
    const lift =
      Math.min(84, Math.max(0, band - 108) * 0.72, band * 0.36) * profile(n, edition, col, columns);
    const x = direction === mirror ? u : historyWidth - u;
    n.x = mirror > 0 ? w * 0.03 + x : w * 0.97 - x;
    const ceiling = 6 + row * band;
    n.y = ceiling + band - (row === rows - 1 ? 38 : 29) - lift;
    if (rows === 1 && count < 4 && !overview) n.y -= h * 0.13;
    cluster(
      n,
      [...days[index].works.values()].slice(0, perDay),
      pitch,
      n.y - ceiling,
      edition,
      type,
    );
    nodes.push(n);
  }
  if (!overview) {
    const n = root(frame, rows - 1, mirror, true);
    n.x = w * (count === 0 ? 0.5 : mirror > 0 ? 0.735 : 0.265);
    n.y = h - clamp(h * 0.245, 94, 158) - 8;
    crown(
      n,
      [...days[frame].works.values()].slice(0, 8),
      w * (count === 0 ? 0.84 : 0.49),
      edition,
      type,
    );
    nodes.push(n);
  }
  for (const n of nodes) {
    for (const { entry } of n.cards) {
      // Keep a returning series near the end for newest-first poster loading.
      visible.delete(entry.work);
      visible.set(entry.work, titles.get(entry.work)!);
    }
  }
  const last = overview ? end - 1 : frame;
  const selected = overview ? clamp(target, start, last) : frame;
  return {
    nodes,
    covers: [...visible.values()],
    overview,
    pages,
    page,
    start,
    month,
    selected,
    field: { w, h },
    dialWidth,
    header,
    last,
  };
}
export type GrowthPlan = ReturnType<typeof growth>;
