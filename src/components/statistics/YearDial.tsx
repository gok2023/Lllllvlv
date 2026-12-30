import { useMemo, type KeyboardEvent } from "react";
import type { Panorama } from "./composition";
import { duration, pad, type Edition } from "./recap";
import "./year-dial.css";

interface Props {
  timeline: Panorama;
  edition: Edition;
  month: number;
  select: (month: number) => void;
  hoverDay?: number;
  work?: string;
}

// The dial's viewBox is centred at zero. One angular slot per civil day,
// beginning at twelve o'clock. Radii are independent of the window size.
const tau = 2 * Math.PI;
const root = 151;
const round = (x: number) => Math.round(x * 10) / 10;
const point = (a: number, r: number) => round(Math.sin(a) * r) + " " + round(-Math.cos(a) * r);
const arc = (a: number, b: number, r: number) =>
  "M" + point(a, r) + "A" + r + " " + r + " 0 0 1 " + point(b, r);

// Native buttons keep their full annular hit areas, including the month's
// tiny strokes, without pointer listeners competing for individual days.
function hitZone(a: number, b: number) {
  const edges = [];
  for (const r of [417, 144]) {
    for (let k = 0; k <= 6; k++) {
      const t = a + ((b - a) * (r === 417 ? k : 6 - k)) / 6;
      edges.push(
        round(50 + (Math.sin(t) * r) / 8) + "% " + round(50 - (Math.cos(t) * r) / 8) + "%",
      );
    }
  }
  return "polygon(" + edges.join(",") + ")";
}

function ray(a: number, tip: number, edition: Edition) {
  const base = point(a, root);
  const end = point(a, tip);
  const mid = (tip + root) / 2;
  switch (edition) {
    case "bloom":
      return `M${base} Q${point(a - 0.014, mid)} ${end} Q${point(a + 0.014, mid)} ${base}`;
    case "scroll":
      return `M${point(a - 0.006, root)} Q${point(a - 0.012, mid)} ${end} L${point(a + 0.004, root)}Z`;
    case "court":
      return `M${base} L${point(a - 0.007, mid)} ${end} ${point(a + 0.007, mid)}Z`;
    case "premiere":
      return `M${point(a - 0.005, root)} L${point(a - 0.006, tip - 4)} ${point(a + 0.006, tip)} ${point(a + 0.005, root)}Z`;
    default:
      return `M${base} L${end}`;
  }
}

const names = "一 二 三 四 五 六 七 八 九 十 十一 十二".split(" ");

function drawYear(timeline: Panorama, edition: Edition) {
  const calendar = timeline.calendar!;
  const year = calendar[0].year;
  const marks = Array.from({ length: 13 }, (_, i) => Date.UTC(year, i, 1) / 86400000);
  const step = tau / (marks[12] - marks[0]);
  const angle = (day: number) => (day - marks[0]) * step;
  const rays = timeline.days.map((d) => {
    const a = angle(d.first.day + 0.5);
    const tip = root + 9 + 128 * Math.sqrt(d.seconds / timeline.peak);
    return { a, tip, path: ray(a, tip, edition), dot: "M" + point(a, tip) + "h0.01" };
  });
  let ticks = "";
  const months = calendar.map((bucket, i) => {
    const a = angle(marks[i]);
    const b = angle(marks[i + 1]);
    const middle = (a + b) / 2;
    for (let day = marks[i]; day < marks[i + 1]; day++) {
      const t = angle(day + 0.5);
      const major = (day - marks[i] + 1) % 5 === 0;
      ticks += "M" + point(t, major ? 292 : 296) + "L" + point(t, 300);
    }
    const count = bucket.days.length;
    const label = count
      ? `${i + 1} 月 · ${count} 天 · ${duration(bucket.seconds)}`
      : `${i + 1} 月没有开播记录`;
    return {
      count,
      label,
      name: (edition === "scroll" ? names[i] : pad(i + 1)) + "月",
      clipPath: hitZone(a, b),
      position: {
        left: 50 + Math.sin(middle) * 44.25 + "%",
        top: 50 - Math.cos(middle) * 44.25 + "%",
      },
      rim: arc(a + 0.011, b - 0.011, 310),
      spoke: "M" + point(a, root) + "L" + point(a, 318),
      paths: bucket.days.map((j) => rays[j].path).join(""),
      dots: bucket.days.map((j) => rays[j].dot).join(""),
    };
  });
  return { year, months, ticks, rays };
}

// Fine construction lines belong to the frame. Only dated observations
// reach the foreground, so empty months never acquire artificial events.
const frames: Record<Edition, string> = {
  night:
    "M-242 113C-198 204 292 -13 239 -124C195 -217 -302 5 -242 113Z M-182 -161C-293 -45 72 256 180 163C288 70 -70 -277 -182 -161Z",
  scroll:
    "M-92 -235C-344 -114 -222 253 -54 232C-320 186 -304 -188 -51 -237M172 -179C250 -99 278 44 153 183M-158 215C-34 270 104 243 140 196",
  premiere: "M-225 114L-100 -231L238 -82L78 237Z M-233 82L-78 -237L232 -109L105 223Z",
  bloom: Array.from({ length: 12 }, (_, i) => {
    const a = ((i + 0.5) * tau) / 12;
    return (
      "M0 0Q" + point(a - 0.44, 238) + " " + point(a, 253) + "Q" + point(a + 0.44, 238) + " 0 0"
    );
  }).join(""),
  court:
    "M0 -253L253 0L0 253L-253 0Z M-179 -179H179V179H-179Z M0 -218L218 0L0 218L-218 0Z M-154 -154H154V154H-154Z",
  paper: "M-179 -135A224 224 0 0 1 161 -156M204 92A224 224 0 0 1 -219 48",
};

const emblems: Record<Edition, string> = {
  night:
    "M3 -11A12 12 0 1 0 12 2A10 10 0 0 1 3 -11 M11 -9L13 -5L17 -4L13 -3L11 1L10 -3L6 -4L10 -5Z",
  scroll: "M-11 -10L10 -11L11 10L-10 11Z M-7 -7V7H5V3H-3V-7Z M3 -6V-1H7V-6Z",
  premiere: "M-14 9L-4 -9H2L-8 9Z M-5 9L5 -9H14L4 9Z",
  bloom: "M0 10Q-6 -1 0 -15Q6 -1 0 10M-2 9Q-12 4 -13 -7Q-5 -5 -2 9M2 9Q12 4 13 -7Q5 -5 2 9",
  court:
    "M0 -15L5 -10L10 -10L10 -5L15 0L10 5L10 10L5 10L0 15L-5 10L-10 10L-10 5L-15 0L-10 -5L-10 -10L-5 -10Z M0 -7L7 0L0 7L-7 0Z",
  paper: "M-19 0L17 -2L21 1L-17 2Z",
};

export function YearDial({ timeline, edition, month, select, hoverDay, work }: Props) {
  const { year, months, rays, ticks } = useMemo(
    () => drawYear(timeline, edition),
    [timeline, edition],
  );
  const hits = work ? (timeline.titles.get(work)?.visits ?? []) : [];
  const pointed = hoverDay === undefined ? undefined : timeline.byDate.get(hoverDay);
  const spot = pointed === undefined ? null : rays[pointed];
  function move(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, Home: 1, End: -1 }[
      e.key
    ];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const from = e.key === "Home" ? -1 : e.key === "End" ? 12 : i;
    for (let n = 1; n <= 12; n++) {
      const to = (from + n * step + 12) % 12;
      if (!months[to].count) continue;
      e.currentTarget.parentElement
        ?.querySelectorAll<HTMLButtonElement>("button")
        [to]?.focus({ preventScroll: true });
      select(to);
      break;
    }
  }
  return (
    <div className="year-dial" data-edition={edition} data-tracing={hits.length > 0}>
      <div
        className="yd-face"
        role="group"
        aria-label={`${year} 年观影年轮，${timeline.days.length} 个观影日，共 ${duration(timeline.seconds)}。按方向键选择有记录的月份。`}
      >
        <svg viewBox="-400 -400 800 800" aria-hidden="true">
          <circle className="yd-guide" r="289" />
          <circle className="yd-guide" r="218" />
          <path className="yd-motif" d={frames[edition]} />
          <path className="yd-ticks" d={ticks} />
          <circle className="yd-center" r="141" />
          <circle className="yd-edge" r="150" />
          <path
            className="yd-emblem"
            d={emblems[edition]}
            fillRule="evenodd"
            transform="translate(0 -90)"
          />
          <g className="yd-year" key={edition}>
            {months.map((m, i) => (
              <g key={i} className="yd-month" data-active={i === month} data-empty={!m.count}>
                <path className="yd-spoke" d={m.spoke} />
                <path className="yd-rim" d={m.rim} />
                {m.count > 0 && (
                  <g className="yd-strokes" style={{ animationDelay: i * 27 + "ms" }}>
                    <path className="yd-beams" d={m.paths} />
                    <path className="yd-tips" d={m.dots} />
                  </g>
                )}
              </g>
            ))}
          </g>
          {hits.length > 0 && (
            <g className="yd-hits">
              <path className="yd-beams" d={hits.map((i) => rays[i].path).join("")} />
              <path className="yd-tips" d={hits.map((i) => rays[i].dot).join("")} />
            </g>
          )}
          {spot && (
            <g className="yd-pointer" transform={`rotate(${(spot.a * 360) / tau})`}>
              <path d={"M0 -151V-" + spot.tip} />
              <circle cy={-spot.tip} r="8" />
              <path d="M-7 -316L0 -303L7 -316Z" />
            </g>
          )}
        </svg>
        <div className="yd-summary" aria-hidden="true">
          <strong>{year}</strong>
          <span>{timeline.days.length} 个观影日</span>
          <small>
            {hits.length ? "这部看过 " + hits.length + " 天" : duration(timeline.seconds)}
          </small>
        </div>
        {months.map((m, i) => (
          <button
            type="button"
            key={i}
            className="yd-sector"
            disabled={!m.count}
            tabIndex={i === month ? 0 : -1}
            title={m.count ? m.label + "\n每天一笔，线越长，当天播放时间越长。" : m.label}
            aria-pressed={i === month}
            aria-label={m.label}
            style={{ clipPath: m.clipPath }}
            onClick={() => select(i)}
            onKeyDown={(e) => move(e, i)}
          >
            <span style={m.position}>{m.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
