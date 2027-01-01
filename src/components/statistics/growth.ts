import type { Cover, DiaryMonth, Panorama } from "./composition";
import { motifs, type Point } from "./motifs";
import { foregroundLimit, placement } from "./placement";
import type { Edition, Moment } from "./recap";

export type GrowthCard = Point & {
  key: string;
  entry: Moment;
  w: number;
  h: number;
  tilt: number;
  label?: boolean;
};
export type GrowthNode = Point & {
  id: number;
  index: number;
  active: boolean;
  power: number;
  cards: GrowthCard[];
};

export interface BoardSize {
  w: number;
  h: number;
}

function card(entry: Moment, x: number, y: number, w: number, tilt = 0): GrowthCard {
  return { key: entry.day + "/" + entry.work, entry, x, y, w, h: w * 1.5, tilt };
}

const lean = { night: 4, scroll: 0, premiere: -7, bloom: 8, court: 0, paper: 0 };
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

// The large foreground belongs to one day. Its posters keep their React keys
// and move to the day's smaller positions when the next day appears.
function foreground(node: GrowthNode, works: Moment[], space: number, edition: Edition) {
  const height = node.y * 0.83;
  const mirror = edition === "scroll" ? -1 : 1;
  const n = works.length;
  const rows = n > 5 || (n > 2 && space / height < 1.32) ? 2 : 1;
  const cols = Math.ceil(n / rows);
  const pitch = { night: 0.92, scroll: 1.09, premiere: 0.87, bloom: 0.91, court: 1.12, paper: 1.1 }[
    edition
  ];
  const size = Math.min(height / (rows * 1.82), space / (1.25 + (cols - 1) * pitch));
  node.cards = works.map((m, i) => {
    const row = Math.floor(i / cols);
    const dx = (i % cols) - (Math.min(n - row * cols, cols) - 1) / 2;
    const x = node.x + mirror * dx * size * pitch;
    const mid = node.y * 0.48 + (row - (rows - 1) / 2) * 1.78 * size;
    const a = rows === 1 ? dx : 0;
    switch (edition) {
      case "premiere":
        return card(m, x, mid - a * size * 0.14, size * (i === n - 1 ? 1 : 0.92), -7);
      case "bloom":
        return card(m, x, mid + size * Math.abs(a) * 0.13, size * (1 - Math.abs(a) * 0.09), dx * 9);
      case "night":
        return card(
          m,
          x,
          mid + Math.sin(i * 1.6) * size * 0.065,
          size * (1 - Math.abs(a) * 0.055),
          dx * 4,
        );
      case "court":
        return card(m, x, mid, size * (a ? 0.85 : 1));
      case "paper": {
        const scale = i === n - 1 ? 1 : 0.71;
        return card(m, x, mid + size * 0.75 * (1 - scale), size * scale);
      }
      default:
        return card(m, x, mid, size);
    }
  });
}

function group(
  node: GrowthNode,
  works: Moment[],
  w: number,
  h: number,
  edition: Edition,
  type: boolean,
  limit: number,
) {
  const gap = Math.min(10, w * 0.08);
  const room = Math.max(12, w - gap);
  const height = Math.max(20, h - 23 - gap);
  if (type) {
    const count = Math.min(works.length, Math.max(1, Math.floor(height / 26)));
    const row = Math.min(44, height / count);
    const shown = works.slice(0, count);
    const titleWidth = Math.max(104, ...shown.map((m) => 22 + 17 * Array.from(m.title).length));
    node.y += (row * count) / 2 - 10;
    node.cards = shown.map((m, i) => ({
      ...card(m, node.x, node.y - (count - i - 0.5) * row, Math.min(room, titleWidth, 230)),
      h: row - 3,
      label: true,
    }));
    return;
  }
  const pitch = edition === "paper" || edition === "scroll" ? 0.96 : 0.69;
  const count = Math.min(works.length, Math.max(1, 1 + Math.floor((room - 46) / (40 * pitch))));
  const edge =
    (Math.abs(lean[edition]) * (edition === "premiere" ? 1 : (count - 1) / 2 + 0.58) * Math.PI) /
    180;
  const width = Math.cos(edge) + 1.5 * Math.sin(edge);
  const size = Math.min(room / (width + pitch * (count - 1)), height / 1.94, limit);
  const direction = edition === "scroll" ? -1 : 1;
  const center = node.y - 10;
  node.cards = works.slice(0, count).map((m, i) => {
    const dx = i - (count - 1) / 2;
    const tilt =
      lean[edition] * (edition === "premiere" ? 1 : dx + 0.58 * Math.sin(node.index * 2.1));
    const offset = edition === "premiere" ? -dx : edition === "bloom" ? Math.abs(dx) : 0;
    return card(
      m,
      node.x + direction * dx * size * pitch,
      center + offset * size * 0.045,
      size,
      tilt,
    );
  });
  node.y = center + size * (0.8 + Math.sin(edge) * 0.48);
}

export function growth(
  timeline: Panorama,
  board: BoardSize,
  edition: Edition,
  variation: number,
  type: boolean,
  month?: DiaryMonth,
) {
  const { days, titles } = timeline;
  const motif = motifs[edition][variation];
  const dialWidth = month ? Math.min(board.w * 0.435, board.h * 1.07) : 0;
  const header = month ? clamp(board.h * 0.11, 48, 77) : 0;
  const field = { w: board.w - dialWidth, h: board.h - header };
  const mirror = edition === "scroll";
  const from = month?.days[0] ?? 0;
  const span = month?.days.length ?? days.length;
  const until = from + span;
  const multiYear = timeline.first.year !== timeline.last.year;
  const { pageCount, perDay, liveWidth, sheet } = placement(
    motif,
    field,
    mirror,
    type,
    multiYear,
    !!month,
    span,
  );
  // A long history should not end with a nearly empty page. Round each
  // boundary separately so all page lengths differ by at most one day.
  const pages = Array.from(
    { length: pageCount },
    (_, i) => from + Math.ceil((i * span) / pageCount),
  );

  // Both playback and the finished picture traverse the very same points.
  // Decide the complete page before the first day lands.
  return (frame: number, anchor: number | null, resting: boolean) => {
    const complete = frame === days.length || !!month;
    const target = !complete ? frame : anchor === null ? until - 1 : timeline.closestDay(anchor);
    const selected = clamp(target, from, until - 1);
    const page = Math.floor(((selected - from) * pageCount) / span);
    const start = pages[page];
    const end = pages[page + 1] ?? until;
    const overview = complete || (resting && selected === end - 1);
    const last = overview ? end - 1 : selected;
    const { positions, frame: canvas, limit } = sheet(end - start, overview);
    const nodes: GrowthNode[] = [];
    const visible = new Map<string, Cover>();
    for (let index = start; index <= last; index++) {
      const day = days[index];
      const active = !overview && index === selected;
      const slot = positions[index - start];
      const node: GrowthNode = {
        id: day.first.day,
        index,
        active,
        power: Math.sqrt(day.seconds / timeline.peak),
        cards: [],
        x: slot.x,
        y: slot.y,
      };
      const works = [...day.works.values()];
      if (active) {
        const space = field.w - liveWidth;
        node.x = mirror ? space / 2 : field.w - space / 2;
        node.y = field.h - clamp(field.h * 0.22, 94, 160) - 8;
        foreground(node, works.slice(0, foregroundLimit), space * 0.94, edition);
      } else {
        // Keep the illustrated title cover when it is the only work on the page.
        const solo = end - start === 1 && works.length === 1;
        group(node, works.slice(0, perDay), slot.w, slot.h, edition, type && !solo, limit);
      }
      nodes.push(node);
      for (const { entry } of node.cards) {
        visible.delete(entry.work);
        visible.set(entry.work, titles.get(entry.work)!);
      }
    }
    return {
      nodes,
      covers: [...visible.values()],
      overview,
      pages,
      page,
      start,
      month,
      selected,
      field,
      dialWidth,
      header,
      last,
      motif,
      canvas,
      positions,
      pageEnd: end - 1,
    };
  };
}
export type GrowthPlan = ReturnType<ReturnType<typeof growth>>;
