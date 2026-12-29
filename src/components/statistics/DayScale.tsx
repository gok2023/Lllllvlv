import { useState, type PointerEvent } from "react";
import type { Panorama as Timeline } from "./composition";
import { daySummary, type Moment } from "./recap";
import "./day-scale.css";

interface Props {
  timeline: Timeline;
  index: number;
  seek: (i: number) => void;
  pause: () => void;
  inspect: (record: Moment) => void;
  refocus: (node: HTMLElement | null) => void;
}

// A preview is intentionally local. Passing over a date must not select it or load any art.
export function DayScale({ timeline, index, seek, pause, inspect, refocus }: Props) {
  const { days, position } = timeline;
  const day = days[index];
  const [hover, setHover] = useState<number | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const target = hover === null ? (keyboard ? index : undefined) : timeline.byDate.get(hover);
  const peek = target === undefined ? null : days[target];
  const x = position(target ?? index);
  const pct = x * 100 + "%";
  const progress = position(index);
  function point(e: PointerEvent<HTMLInputElement>) {
    if (days.length < 2) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    if (!width) return;
    const fraction = Math.min(1, Math.max(0, (e.clientX - left) / width));
    const next = days[Math.round(fraction * (days.length - 1))];
    setKeyboard(false);
    setHover(next.first.day);
    pause();
  }
  return (
    <div className="wall-scale">
      <div className="wall-line" aria-hidden="true">
        <span className="wall-fill" style={{ width: progress * 100 + "%" }} />
        {timeline.marks.map((x) => (
          <i key={x} style={{ left: x * 100 + "%" }} data-passed={x <= progress} />
        ))}
        <span className="wall-needle" style={{ left: progress * 100 + "%" }} />
        {timeline.labels.map((l) => (
          <span
            className="wall-label"
            key={l.x}
            style={{ left: l.x * 100 + "%", transform: `translateX(${-100 * l.x}%)` }}
          >
            {l.label}
          </span>
        ))}
      </div>

      {peek && (
        <div
          aria-hidden="true"
          className="day-peek"
          style={{ left: pct, transform: `translateX(-${pct})` }}
        >
          <div>
            <strong>{peek.first.date}</strong> {peek.first.weekday}
          </div>
          <div className="peek-titles" dir="auto">
            {[...peek.works.values()].slice(0, 2).map((m) => (
              <bdi dir="auto" key={m.work}>
                {m.title}
              </bdi>
            ))}
            {peek.works.size > 2 && (
              <span>
                {" "}
                等 {peek.works.size} {peek.standalone ? "个条目" : "部"}
              </span>
            )}
          </div>
          <div>{daySummary(peek)}</div>
        </div>
      )}
      {peek && <span className="day-peek-mark" style={{ left: pct }} aria-hidden="true" />}
      <input
        type="range"
        min={0}
        max={Math.max(1, days.length - 1)}
        step={days.length === 1 ? 0.5 : 1}
        disabled={days.length === 1}
        value={days.length === 1 ? 0.5 : index}
        aria-label="选择观影日，左右键切换，按住 Shift 换月，回车查看当天"
        aria-valuetext={day.first.date + " " + daySummary(day)}
        data-return="day-scale"
        ref={refocus}
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={() => setHover(null)}
        onPointerCancel={() => setHover(null)}
        onPointerUp={(e) => {
          if (e.pointerType !== "mouse") setHover(null);
        }}
        onFocus={(e) => setKeyboard(e.currentTarget.matches(":focus-visible"))}
        onBlur={() => {
          setKeyboard(false);
          setHover(null);
        }}
        onChange={(e) => {
          const i = Number(e.currentTarget.value);
          if (hover !== null) setHover(days[i].first.day);
          seek(i);
        }}
        onKeyDown={(e) => {
          if (e.key === "Tab") return;
          setKeyboard(true);
          setHover(null);
          if (e.key === "Enter") {
            e.preventDefault();
            inspect(day.first);
          }
          if (!e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) e.stopPropagation();
        }}
      />
    </div>
  );
}
