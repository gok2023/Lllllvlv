import { useMemo, type PointerEvent } from "react";
import { pad, scrollStamp, type Axis, type Moment } from "./recap";

const cx = 220,
  cy = 170,
  radius = 123;
const angle = (minute: number) => (minute * Math.PI) / 720;
const point = (minute: number, r: number) => [
  cx + r * Math.sin(angle(minute)),
  cy - r * Math.cos(angle(minute)),
];
const dayTime = (m: Moment) => m.day + m.minute / 1440;
const trans = (x: number, y: number) => `translate(${x}px, ${y}px)`;

function plot(date: Moment[]) {
  const lo = dayTime(date[0]),
    hi = dayTime(date[date.length - 1]);
  const fraction = (m: Moment) => (hi === lo ? 0.5 : (dayTime(m) - lo) / (hi - lo));
  const x = (m: Moment) => 34 + 372 * fraction(m);
  const level = new Map<number, number>(),
    dial = new Map<number, number>();
  // Bound the animated SVG independently of the number of records in an imported archive.
  const step = Math.max(1, Math.ceil(date.length / 480));
  const marks = [];
  for (let i = 0; i < date.length; i += step) {
    const m = date[i];
    const column = Math.round(x(m) / 4);
    const tick = Math.round(m.minute / 8);
    const a = level.get(column) ?? 0,
      b = dial.get(tick) ?? 0;
    level.set(column, a + 1);
    dial.set(tick, b + 1);
    const [u, v] = point(m.minute, radius - 4.2 * Math.min(7, b));
    marks.push({
      key: m.key,
      minute: m.minute,
      date: trans(x(m), 258 - Math.min(a, 8) * 4.4),
      clock: trans(u, v),
    });
  }
  return { marks, x };
}

interface AxisProps {
  mode: Axis;
  scroll: boolean;
  date: Moment[];
  list: Moment[];
  index: number;
  select: (index: number) => void;
}

export function RecapAxis({ mode, scroll, date, list, index, select }: AxisProps) {
  const { marks, x } = useMemo(() => plot(date), [date]);
  const highlights = useMemo(
    () => (mode === "echo" ? new Set(list.map((m) => m.minute)) : null),
    [mode, list],
  );
  const current = list[index];
  const stamp = scroll ? scrollStamp(current) : undefined;
  const clock = mode !== "date";
  const [u, v] = point(current.minute, radius);
  const first = date[0],
    last = date[date.length - 1];
  const label = (m: Moment) =>
    first.day === last.day ? m.time : first.year === last.year ? m.monthDay : m.date;
  function seek(e: PointerEvent<SVGSVGElement>) {
    const transform = e.currentTarget.getScreenCTM();
    if (!transform || list.length < 2) return;
    const pointer = new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
    const dx = pointer.x - cx,
      dy = pointer.y - cy;
    if (clock && Math.hypot(dx, dy) < 62) return;
    const minutes = ((Math.atan2(dx, -dy) * 720) / Math.PI + 1440) % 1440;
    let best = index,
      distance = Infinity;
    list.forEach((m, i) => {
      const d = Math.abs(minutes - m.minute);
      const delta = clock ? Math.min(d, 1440 - d) : Math.abs(x(m) - pointer.x);
      if (delta < distance) {
        best = i;
        distance = delta;
      }
    });
    if (best !== index) select(best);
  }
  return (
    <svg
      className="recap-axis"
      viewBox="0 0 440 340"
      role="slider"
      tabIndex={list.length > 1 ? 0 : -1}
      aria-label={clock ? "按开播时刻选取" : "按日期选取"}
      aria-valuemin={1}
      aria-valuemax={list.length}
      aria-valuenow={index + 1}
      aria-valuetext={`${current.date} ${current.time} ${current.title}`}
      aria-disabled={list.length === 1}
      onKeyDown={(e) => {
        const move = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key];
        if (!move && e.key !== "Home" && e.key !== "End") return;
        e.stopPropagation();
        e.preventDefault();
        select(move ? index + move : e.key === "Home" ? 0 : list.length - 1);
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        seek(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e);
      }}
    >
      <g className="recap-date-face" aria-hidden="true">
        <path d="M34 263H406" className="recap-rule" />
        {Array.from({ length: 25 }, (_, i) => (
          <path key={i} d={`M${34 + i * 15.5} 263v${i % 4 === 0 ? 9 : 4}`} className="recap-rule" />
        ))}
        <text x="220" y="67" className="recap-year">
          {current.year}
        </text>
        <g key={current.date} className="recap-stamp">
          <text x="220" y="169" className="recap-day">
            {current.monthDay}
          </text>
        </g>
        <text x="220" y="210" className="recap-time">
          {stamp?.date ?? current.weekday}　{stamp?.hour ?? current.daypart} {current.time}
        </text>
        {first.at !== last.at && (
          <>
            <text x="34" y="295" textAnchor="start">
              {label(first)}
            </text>
            <text x="406" y="295" textAnchor="end">
              {label(last)}
            </text>
          </>
        )}
      </g>
      <g className="recap-clock-face" aria-hidden="true">
        <circle cx={cx} cy={cy} r={radius + 5} className="recap-rule" />
        {Array.from({ length: 96 }, (_, i) => {
          const [x1, y1] = point(i * 15, radius + 5);
          const [x2, y2] = point(i * 15, radius + (i % 4 === 0 ? 14 : 8));
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="recap-rule" />;
        })}
        {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => {
          const [tx, ty] = point(h * 60, 153);
          return (
            <text key={h} x={tx} y={ty + 5}>
              {pad(h)}
            </text>
          );
        })}
        <text x={cx} y="133" className="recap-dial-date">
          {current.date}
        </text>
        <g key={current.time} className="recap-stamp">
          <text x={cx} y="187" className="recap-dial-time">
            {current.time}
          </text>
        </g>
        <text x={cx} y="216" className="recap-dial-caption">
          {mode === "echo" ? "同一刻" : current.weekday} · {stamp?.hour ?? current.daypart}
        </text>
      </g>
      <g aria-hidden="true">
        {marks.map((p) => (
          <circle
            key={p.key}
            className={
              highlights && !highlights.has(p.minute) ? "recap-dot recap-dim" : "recap-dot"
            }
            r="1.65"
            style={{ transform: clock ? p.clock : p.date }}
          />
        ))}
        <g
          className="recap-hand"
          style={{ transform: clock ? trans(u, v) : trans(x(current), 258) }}
        >
          <circle r="9.5" stroke="currentColor" fill="none" />
          <circle r="5" fill="currentColor" />
        </g>
      </g>
    </svg>
  );
}
