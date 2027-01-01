import { motifs, tileRadius, type Motif, type Point, type Sample } from "./motifs";
import { sheetSize } from "./composition";
import type { BoardSize } from "./growth";

type Area = BoardSize & Point;
export const foregroundLimit = 8;
// Leave at least two poster slots per historical day, even on a large screen.
const maxPageDays = 1 + Math.floor((sheetSize - foregroundLimit) / 2);
const project = ({ x, y, w, h }: Area, p: Point) => ({
  x: x + (p.x * w) / 1000,
  y: y + (p.y * h) / 600,
});

// Reserve space around the outside of the actual silhouette. A single star has
// generous margins in the original drawing and needs a different fit than a pair.
function canvas(area: Area, motif: Motif, cell: number, aspect: number) {
  const xs = motif.samples.map((p) => p.x);
  const ys = motif.samples.map((p) => p.y);
  const xmin = Math.min(...xs),
    xmax = Math.max(...xs);
  // The bridge railing rises 54 units above the walking surface.
  const ymin = Math.min(...ys) - (motif === motifs.scroll[1] ? 54 : 0),
    ymax = Math.max(...ys);
  const roomX = Math.max(1, area.w - cell - 22);
  const roomY = Math.max(1, area.h - cell * aspect - 22);
  const tiled = motifs.court.includes(motif);
  const maxWidth = (roomX * 1000) / (xmax - xmin);
  const h = Math.min((roomY * 600) / (ymax - ymin), maxWidth * (tiled ? 0.6 : 0.8));
  const w = Math.min(maxWidth, h * (tiled ? 5 / 3 : 2.26));
  return {
    x: area.x + area.w / 2 - ((xmin + xmax) * w) / 2000,
    y: area.y + area.h / 2 - ((ymin + ymax) * h) / 1200,
    w,
    h,
  };
}

// A centred date group may pass a landmark either above/below or beside it.
// Measure in screen pixels, including nonuniform scaling of the drawing.
function clearance(motif: Motif, frame: Area, p: Point) {
  return motif.landmarks.map(([l, t, r, b]) => ({
    w: (2 * Math.max(l - p.x, p.x - r) * frame.w) / 1000,
    h: (2 * Math.max(t - p.y, p.y - b) * frame.h) / 600,
  }));
}

function fits(motif: Motif, frame: Area, p: Point, aspect: number, minimum: number) {
  return clearance(motif, frame, p).every((box) => box.w >= minimum || box.h >= minimum * aspect);
}

// Place important bends first, then fill the longest remaining gaps. Distances
// are measured between axis-aligned day boxes, so even at a crossing or between
// two different strokes the date and its posters retain a separate hit area.
function distribute(motif: Motif, frame: Area, aspect: number, minimum: number) {
  const singleStar = motif === motifs.court[0];
  const candidates = motif.samples
    .filter((p) => fits(motif, frame, p, aspect, minimum))
    .map((p) => ({
      ...project(frame, p),
      sample: p,
      tip: singleStar && !p.part && p.joint && Math.hypot(p.x - 500, p.y - 300) > tileRadius - 1,
      room: Infinity,
    }));
  if (!candidates.length) return [motif.samples[0]];
  const focus = project(frame, motif.focus);
  const distance = (a: Point, b: Point) =>
    Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y) / aspect);
  let next =
    candidates.find((c) => c.tip) ??
    candidates.reduce((a, b) => (distance(a, focus) <= distance(b, focus) ? a : b));
  const chosen: Sample[] = [];
  while (next.room >= minimum && chosen.length < maxPageDays) {
    const last = next;
    chosen.push(last.sample);
    let high = -1;
    for (const q of candidates) {
      q.room = Math.min(q.room, distance(q, last));
      const weight = q.tip ? 4 : q.sample.joint ? 1.12 : 1;
      const score = q.room * (q.room >= minimum ? weight : 1);
      if (score > high) {
        next = q;
        high = score;
      }
    }
  }
  return chosen;
}

function fit(area: Area, motif: Motif, points: Sample[], aspect: number, minimum: number) {
  const count = points.length;
  const ideal = Math.sqrt((area.w * area.h) / (count * aspect));
  const inset = Math.min(
    Math.max(minimum, ideal * 0.57),
    Math.max(minimum, (area.h * (count === 1 ? 0.12 : 0.34)) / aspect),
  );
  let frame = canvas(area, motif, inset, aspect);
  // Larger margins give small groups room for larger posters. Don't buy that
  // space at the expense of two neighbours in the middle of the drawing.
  const crowded = points.some((p, i) =>
    points.some(
      (q, j) =>
        j < i &&
        (Math.abs(p.x - q.x) * frame.w) / 1000 < minimum &&
        (Math.abs(p.y - q.y) * frame.h) / 600 < minimum * aspect,
    ),
  );
  if (crowded || points.some((p) => !fits(motif, frame, p, aspect, minimum)))
    frame = canvas(area, motif, minimum, aspect);
  const positions = points.map((sample) => {
    const { x, y } = project(frame, count === 1 ? motif.focus : sample);
    const edgeX = Math.min(x - area.x, area.x + area.w - x);
    const edgeY = Math.min(y - area.y, area.y + area.h - y);
    return {
      x,
      y,
      sample,
      w: Math.min(ideal * 1.2, 2 * edgeX - 12),
      h: Math.min(ideal * aspect, 2 * edgeY - 10),
    };
  });
  // Two neighbours only need separation on one axis. Keep the full height
  // beside another day and the full width above it for multi-work groups.
  for (const a of positions) {
    if (count > 1) {
      for (const box of clearance(motif, frame, a.sample)) {
        if (box.w > box.h / aspect) a.w = Math.min(a.w, box.w);
        else a.h = Math.min(a.h, box.h);
      }
    }
    for (const b of positions) {
      if (a === b) continue;
      const dx = Math.abs(a.x - b.x);
      const dy = Math.abs(a.y - b.y);
      if (dx > dy / aspect) a.w = Math.min(a.w, dx);
      else a.h = Math.min(a.h, dy);
    }
  }
  // An isolated bend should not make one date look like a viewing peak.
  // Use the whole page ahead of time so its earlier covers stay still.
  const widths = positions
    .map(({ w, h }) => Math.min(w - 6, (h - 30) / 1.94))
    .sort((a, b) => a - b);
  const limit = count < 4 ? 277 : Math.min(277, area.h / 4, widths[Math.floor(count / 2)] * 1.4);
  return { positions, frame, limit };
}

export function placement(
  motif: Motif,
  field: BoardSize,
  mirror: boolean,
  type: boolean,
  multiYear: boolean,
  dial: boolean,
  span: number,
) {
  const liveWidth = dial ? field.w : field.w * 0.62;
  const area = { x: mirror ? field.w - liveWidth : 0, y: 0, w: liveWidth, h: field.h };
  const minimum = type ? 96 : multiYear ? 84 : 64;
  const aspect = type ? 0.68 : multiYear ? 1.14 : 1.5;
  const largest = canvas(area, motif, minimum, aspect);
  const choices = distribute(motif, largest, aspect, minimum);
  // The widest live group uses up to eight covers. Leave its request slots
  // free even if every other visible day has completely different works.
  const pageCount = Math.ceil(span / choices.length);
  const pageSize = Math.ceil(span / pageCount);
  const perDay = Math.min(5, Math.floor((sheetSize - foregroundLimit) / Math.max(1, pageSize - 1)));
  const cache = new Map<number, ReturnType<typeof fit>>();
  function sheet(count: number, overview: boolean) {
    const key = overview ? count : -count;
    let layout = cache.get(key);
    if (layout) return layout;
    const points =
      count === 2 && choices.length > 2 ? choices.slice(1, 3) : choices.slice(0, count);
    points.sort((a, b) => a.part - b.part || a.t - b.t);
    const box = overview ? { ...field, x: 0, y: 0 } : area;
    layout = fit(box, motif, points, aspect, minimum);
    cache.set(key, layout);
    return layout;
  }
  return { sheet, pageCount, perDay, liveWidth };
}
