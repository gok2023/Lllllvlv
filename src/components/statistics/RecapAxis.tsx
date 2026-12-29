import { useMemo, type PointerEvent } from "react";
import { pad, scrollStamp, type Moment } from "./recap";

const cx = 220,
  cy = 170,
  radius = 123;
const angle = (minute: number) => (minute * Math.PI) / 720;
const point = (minute: number, r: number) => [
  cx + r * Math.sin(angle(minute)),
  cy - r * Math.cos(angle(minute)),
];
const trans = (x: number, y: number) => `translate(${x}px, ${y}px)`;

function plot(list: Moment[], background: Moment[] | undefined) {
  const dial = new Map<number, number>();
  const marks: { key: string; index: number; x: number; y: number }[] = [];
  const limit = 480;
  function add(entries: Moment[], active: boolean) {
    const count = Math.min(entries.length, limit - marks.length);
    const step = (entries.length - 1) / Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const index = Math.round(i * step);
      const m = entries[index];
      const tick = Math.round(m.minute / 8) % 180;
      const layer = dial.get(tick) ?? 0;
      dial.set(tick, layer + 1);
      const [x, y] = point(m.minute, radius - 4.2 * Math.min(7, layer));
      marks.push({ key: m.key, index: active ? index : -1, x, y });
    }
  }
  // Sample selectable records first. A rare same-minute pair must not be displaced by context.
  add(list, true);
  if (background && marks.length < limit) {
    const minutes = new Set(list.map((m) => m.minute));
    add(
      background.filter((m) => !minutes.has(m.minute)),
      false,
    );
  }
  return marks;
}

interface AxisProps {
  mode: "clock" | "echo";
  scroll: boolean;
  date: Moment[];
  list: Moment[];
  index: number;
  select: (index: number) => void;
}

export function RecapAxis({ mode, scroll, date, list, index, select }: AxisProps) {
  const marks = useMemo(() => plot(list, mode === "echo" ? date : undefined), [date, list, mode]);
  const current = list[index];
  const stamp = scroll ? scrollStamp(current) : undefined;
  const selected = marks.find((m) => m.index === index);
  const [u, v] = selected ? [selected.x, selected.y] : point(current.minute, radius);
  function seek(e: PointerEvent<SVGSVGElement>) {
    const transform = e.currentTarget.getScreenCTM();
    if (!transform || list.length < 2) return;
    const pointer = new DOMPoint(e.clientX, e.clientY).matrixTransform(transform.inverse());
    const dx = pointer.x - cx,
      dy = pointer.y - cy;
    if (Math.hypot(dx, dy) < 62) return;
    // Points for a repeated minute share an angle, but sit on different rings.
    let hit: (typeof marks)[number] | undefined;
    let reach = e.pointerType === "touch" ? 9 : 4;
    for (const mark of marks) {
      if (mark.index < 0) continue;
      const d = Math.hypot(pointer.x - mark.x, pointer.y - mark.y);
      if (d < reach || (d === reach && mark.index === index)) {
        hit = mark;
        reach = d;
      }
    }
    if (hit) {
      if (hit.index !== index) select(hit.index);
      else if (e.type === "pointerdown") {
        // Cycle a stack on deliberate clicks only, never on a stationary drag.
        const { x, y } = hit;
        const stack = marks.filter((m) => m.index >= 0 && m.x === x && m.y === y);
        select(stack[(stack.indexOf(hit) + 1) % stack.length].index);
      }
      return;
    }
    // Between dots, keep the full unsampled timeline available by angle.
    const minutes = ((Math.atan2(dx, -dy) * 720) / Math.PI + 1440) % 1440;
    let best = index,
      distance = Infinity;
    list.forEach((m, i) => {
      const d = Math.abs(minutes - m.minute);
      const delta = Math.min(d, 1440 - d);
      if (delta < distance || (delta === distance && i === index)) {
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
      aria-label="按开播时刻选取"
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
          {mode === "echo" ? "同一时刻" : current.weekday} · {stamp?.hour ?? current.daypart}
        </text>
      </g>
      <g aria-hidden="true">
        {marks.map((p) => (
          <circle
            key={p.key}
            className={p.index < 0 ? "recap-dot recap-dim" : "recap-dot"}
            r="1.65"
            style={{ transform: trans(p.x, p.y) }}
          >
            {p.index >= 0 && <title>{list[p.index].date + " · " + list[p.index].time}</title>}
          </circle>
        ))}
        <g className="recap-hand" style={{ transform: trans(u, v) }} pointerEvents="none">
          <circle r="6.5" stroke="currentColor" fill="none" />
          <circle r="2.5" fill="currentColor" />
        </g>
      </g>
    </svg>
  );
}
