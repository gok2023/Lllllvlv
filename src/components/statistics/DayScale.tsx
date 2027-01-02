import { useEffect, useEffectEvent, useMemo, useState, type PointerEvent } from "react";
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
  overview?: boolean;
  trace?: Moment;
  linked?: number;
  /** Inclusive indices of the hovered pile or the month on the year dial. */
  range?: readonly [number, number];
  onPreview?: (day: number | null) => void;
}

// Bound the artwork, never the dates available for selection. Preserve a long day's peak
// when more than one date shares a column. Isolated days have distinct, narrow summits.
function ridge({ days, peak, position }: Timeline) {
  const count = Math.min(days.length, 768);
  const heights = new Float64Array(count);
  days.forEach((day, i) => {
    const col = Math.round(position(i) * (count - 1));
    heights[col] = Math.max(heights[col], day.seconds);
  });
  let bars = "",
    area = "M0 24";
  for (let i = 0; i < count; i++) {
    const x = count === 1 ? 500 : Math.round((10000 * i) / (count - 1)) / 10;
    const y = 24 - Math.max(2, Math.round(21 * Math.sqrt(heights[i] / peak)));
    bars += `M${x} 24V${y}`;
    if (count < 18) area += `L${Math.max(0, x - 27)} 24L${x} ${y}L${Math.min(1000, x + 27)} 24`;
    else area += `L${x} ${y}`;
  }
  return (
    <g>
      <path d={area + "L1000 24Z"} fill="currentColor" opacity="0.3" />
      <path
        d={bars}
        stroke="currentColor"
        vectorEffect="non-scaling-stroke"
        style={{ strokeWidth: `clamp(1px, ${53 / count}cqw, 4px)` }}
      />
      <path d="M0 24H1000" stroke="currentColor" strokeWidth="1.5" />
    </g>
  );
}

export function DayScale({
  timeline,
  index,
  seek,
  pause,
  inspect,
  refocus,
  overview = false,
  range,
  onPreview,
  trace,
  linked,
}: Props) {
  const { days, position } = timeline;
  const day = days[index];
  const visits = trace ? timeline.titles.get(trace.work)?.visits : undefined;
  const marks = useMemo(() => {
    if (!visits) return "";
    const columns = new Set(visits.map((i) => Math.round(position(i) * 1000)));
    return [...columns].map((x) => "M" + x + " 24v-22").join("");
  }, [visits, position]);
  const waveform = useMemo(() => ridge(timeline), [timeline]);
  const [hover, setHover] = useState<number | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const target = hover === null ? (keyboard ? index : undefined) : timeline.byDate.get(hover);
  const peek = target === undefined ? null : days[target];
  const previewDay = peek?.first.day ?? null;
  const pct = position(target ?? index) * 100 + "%";
  const traced = trace ? timeline.byDate.get(trace.day) : linked;
  const progress = overview || days.length === 1 ? 1 : position(index);
  const windowRange = range && (range[0] > 0 || range[1] < days.length - 1) ? range : null;

  // A preview supplies only the civil date. It never selects an item or requests an image.
  const report = useEffectEvent((date: number | null) => onPreview?.(date));
  useEffect(() => {
    report(previewDay);
  }, [previewDay]);
  useEffect(() => {
    function clear() {
      setHover(null);
      setKeyboard(false);
    }
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("blur", clear);
      report(null);
    };
  }, []);

  function point(e: PointerEvent<HTMLInputElement>) {
    if (!e.isPrimary || (e.type === "pointerdown" && e.button !== 0)) return;
    const { left, width } = e.currentTarget.getBoundingClientRect();
    if (!width) return;
    const fraction = Math.min(1, Math.max(0, (e.clientX - left) / width));
    const next = Math.round(fraction * (days.length - 1));
    setKeyboard(false);
    setHover(days[next].first.day);
    pause();
    // Native range inputs do not emit a change on their current value, including the last day
    // beneath an overview. Keep native dragging for all other positions.
    if (e.type === "pointerdown" && next === index) seek(index);
  }
  return (
    <div className="wall-scale">
      <div className="day-profile" aria-hidden="true">
        {windowRange && (
          <span
            className="day-window"
            style={{
              left: Math.max(0, position(windowRange[0] - 0.5)) * 100 + "%",
              right: Math.max(0, 1 - position(windowRange[1] + 0.5)) * 100 + "%",
            }}
          />
        )}
        <svg viewBox="0 0 1000 25" preserveAspectRatio="none">
          <g opacity="0.25">{waveform}</g>
          <g
            className="day-progress"
            style={{ clipPath: `inset(-3px calc(${100 - progress * 100}% - 2px) -3px -3px)` }}
          >
            {waveform}
          </g>
          {marks && <path className="day-hits" d={marks} vectorEffect="non-scaling-stroke" />}
        </svg>
        {!overview && <span className="day-needle" style={{ left: position(index) * 100 + "%" }} />}
        {peek && <span className="day-peek-mark" style={{ left: pct }} />}
        {traced !== undefined && (
          <span className="day-needle day-traced" style={{ left: position(traced) * 100 + "%" }} />
        )}
        {trace && visits ? (
          <div className="day-trace">
            <bdi dir="auto">{trace.title}</bdi>
            <span>
              {trace.date}　{trace.time}
            </span>
            <span>共看过 {visits.length} 天</span>
          </div>
        ) : (
          <div className="day-labels">
            {timeline.labels.map((l) => (
              <span
                key={l.x}
                style={{ left: l.x * 100 + "%", transform: `translateX(${-100 * l.x}%)` }}
              >
                {l.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {peek && (
        <div
          aria-hidden="true"
          className="day-peek"
          style={{ left: pct, transform: `translateX(-${pct})` }}
        >
          <div>
            <strong>{peek.first.date}</strong> {peek.first.weekday} · 第 {target! + 1} 个观影日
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
      <input
        type="range"
        min={0}
        max={days.length - 1}
        step={1}
        value={index}
        aria-label="按观影日选择，高度表示当日播放时长。左右键换日，按住 Shift 换月，回车查看当天"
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
