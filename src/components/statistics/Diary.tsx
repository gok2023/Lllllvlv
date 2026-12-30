import { useLayoutEffect, useRef } from "react";
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { CoverFace } from "./CoverFace";
import type { Cover, Panorama as Timeline, ViewingDay } from "./composition";
import {
  dayLabel,
  daySummary,
  description,
  duration,
  installment,
  scrollStamp,
  type Moment,
} from "./recap";

const attribution =
  "以本地开播日期归类，时长是这些记录在所选范围内的播放时长。同一集当天只计一集，不代表看完。";
const week = "一二三四五六日".split("");

export function Calendar({
  timeline,
  active,
  select,
  open,
  start,
  covers,
  posters,
  showPosters,
}: {
  timeline: Timeline;
  active: number;
  select: (index: number) => void;
  open: (entry: Moment) => void;
  start: () => void;
  covers: Cover[];
  posters: Map<string, string | null>;
  showPosters: boolean;
}) {
  const { activeMonths, days, byDate } = timeline;
  const selected = days[active];
  const index = timeline.monthFor(active);
  const { year, month, works, days: monthDays, seconds } = activeMonths[index];
  const firstDate = Date.UTC(year, month, 1);
  const offset = (new Date(firstDate).getUTCDay() + 6) % 7;
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const rows = Math.ceil((offset + length) / 7);
  const cursor = useRef<HTMLButtonElement>(null);
  const follow = useRef(false);
  // A quick pass across the grid on the way to a poster should not change its date.
  const preview = useRef<number | undefined>(undefined);
  function stopPreview() {
    window.clearTimeout(preview.current);
    preview.current = undefined;
  }
  useLayoutEffect(() => {
    if (follow.current) cursor.current?.focus({ preventScroll: true });
    follow.current = false;
    return stopPreview;
  }, [active, timeline]);
  function pickMonth(i: number) {
    select(activeMonths[i].days[0]);
  }
  return (
    <section className="recap-calendar" aria-label="观影日历">
      <div className="diary-panel calendar-book">
        <div className="calendar-month">
          <button
            title="上一个有记录的月份"
            aria-label="上一个有记录的月份"
            disabled={!index}
            onClick={() => pickMonth(index - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <label>
            {year} 年 {month + 1} 月 <ChevronDown size={15} />
            <select
              aria-label="跳到有记录的月份"
              value={index}
              onChange={(e) => pickMonth(Number(e.currentTarget.value))}
            >
              {activeMonths.map((m, i) => (
                <option value={i} key={m.year + "-" + m.month}>
                  {m.year} 年 {m.month + 1} 月
                </option>
              ))}
            </select>
          </label>
          <button
            title="下一个有记录的月份"
            aria-label="下一个有记录的月份"
            disabled={index === activeMonths.length - 1}
            onClick={() => pickMonth(index + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="calendar-summary" title={attribution}>
          {monthDays.length} 个观影日 · {works.size}{" "}
          {activeMonths[index].hasStandalone ? "个条目" : "部"} · {duration(seconds)}
        </div>
        <div className="calendar-week" aria-hidden="true">
          {week.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div
          key={year + "-" + month}
          className="calendar-grid"
          style={{ gridTemplateRows: `repeat(${rows}, minmax(0,1fr))` }}
        >
          {Array.from({ length }, (_, i) => {
            const ix = byDate.get(firstDate / 86400000 + i);
            const style = i === 0 ? { gridColumnStart: offset + 1 } : undefined;
            if (ix === undefined)
              return (
                <span key={i} style={style}>
                  {i + 1}
                </span>
              );
            const day = days[ix];
            const label = dayLabel(day.first) + " · " + daySummary(day);
            return (
              <button
                key={i}
                style={style}
                ref={ix === active ? cursor : null}
                tabIndex={ix === active ? 0 : -1}
                aria-label={"查看 " + label}
                aria-current={ix === active ? "date" : undefined}
                title={label}
                onPointerMove={(e) => {
                  if (e.pointerType !== "mouse" || ix === active || preview.current !== undefined)
                    return;
                  preview.current = window.setTimeout(() => select(ix), 130);
                }}
                onPointerLeave={stopPreview}
                onFocus={() => select(ix)}
                onKeyDown={(e) => {
                  if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
                  const move = {
                    ArrowLeft: ix - 1,
                    ArrowRight: ix + 1,
                    ArrowUp: timeline.adjacentWeek(ix, -1),
                    ArrowDown: timeline.adjacentWeek(ix, 1),
                    PageUp: activeMonths[index - 1]?.days[0],
                    PageDown: activeMonths[index + 1]?.days[0],
                    Home: monthDays[0],
                    End: monthDays[monthDays.length - 1],
                  }[e.key];
                  if (move === undefined) return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (days[move] && move !== ix) {
                    follow.current = true;
                    if (move === active) cursor.current?.focus({ preventScroll: true });
                    else select(move);
                  }
                }}
                onClick={() => {
                  select(ix);
                  open(day.first);
                }}
              >
                {i + 1}
                <span className="calendar-dots" aria-hidden="true">
                  {Array.from({ length: Math.min(3, day.works.size) }, (_, n) => (
                    <i key={n} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <div className="calendar-hint">
          点亮的日期可以打开 · 圆点表示{activeMonths[index].hasStandalone ? "条目" : "作品"}
          数，最多三点
        </div>
      </div>
      <div className="calendar-print">
        <div className="calendar-caption">
          <strong>{selected.first.monthDay}</strong>
          <span>{selected.first.weekday}</span>
        </div>
        <div
          className="calendar-covers"
          data-count={covers.length}
          data-format={showPosters ? "poster" : "type"}
        >
          {covers.map((c) => {
            const m = selected.works.get(c.first.work)!;
            return (
              <button
                className="calendar-cover"
                key={m.work}
                title={m.title}
                aria-label={"查看当天的" + m.title}
                onClick={() => open(m)}
              >
                <CoverFace
                  cover={c}
                  entry={m}
                  image={showPosters ? posters.get(m.work) : null}
                  visits={1}
                />
              </button>
            );
          })}
        </div>
        <div className="calendar-movies">
          {[...selected.works.values()].slice(0, 2).map((m) => (
            <bdi dir="auto" key={m.work}>
              {m.title}
            </bdi>
          ))}
          {selected.works.size > 2 && (
            <span>
              {" "}
              等 {selected.works.size} {selected.standalone ? "个条目" : "部"}
            </span>
          )}
        </div>
        <div className="calendar-summary" title={attribution}>
          {daySummary(selected)}
        </div>
        <div className="diary-actions">
          <button className="wall-detail" onClick={() => open(selected.first)}>
            查看这一天
            <ArrowRight size={14} />
          </button>
          {days.length > 1 && (
            <button
              className="wall-detail"
              title={"从 " + selected.first.date + " 开始，按天回顾到最后一天"}
              onClick={start}
            >
              <Play size={13} /> 从这天回顾
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function DayBook({
  day,
  current,
  pick,
  scroll,
}: {
  day: ViewingDay;
  current: Moment;
  pick: (m: Moment) => void;
  scroll: boolean;
}) {
  const active = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const button = active.current;
    const box = list.current;
    if (!button || !box) return;
    const reveal = () => {
      const rect = button.getBoundingClientRect();
      const bounds = box.getBoundingClientRect();
      const inset = (button.parentElement?.firstElementChild?.clientHeight ?? 0) + 2;
      if (rect.top < bounds.top + inset || rect.bottom > bounds.bottom)
        box.scrollTop += rect.top - bounds.top - inset;
    };
    const resize = new ResizeObserver(reveal);
    resize.observe(box);
    reveal();
    return () => resize.disconnect();
  }, [current.key]);
  const stamp = scroll ? scrollStamp(current) : null;
  return (
    <section className="diary-panel day-book" aria-label="按开播时段浏览">
      <div className="book-heading" title={attribution}>
        <strong>{daySummary(day)}</strong>
        <span>{stamp ? stamp.date + " · " + stamp.hour : "按开播时间分组"}</span>
      </div>
      {day.bands.length > 1 && (
        <div className="book-parts" role="group" aria-label="跳到当天的时段">
          {day.bands.map((band) => (
            <button
              key={band.entries[0].key}
              aria-pressed={current.daypart === band.name}
              onClick={() => pick(band.entries[0])}
            >
              {band.name}
            </button>
          ))}
        </div>
      )}
      <div className="book-list" ref={list}>
        {day.bands.map((band) => (
          <section className="book-band" key={band.entries[0].key}>
            <h3>
              <span>{band.name}</span>
              <span>{duration(band.seconds)}</span>
            </h3>
            {band.entries.map((m, i) => {
              const prev = band.entries[i - 1];
              const sameRun =
                prev?.activity === m.activity &&
                prev.work === m.work &&
                prev.seasonNumber === m.seasonNumber;
              const chosen = m.key === current.key;
              const label = `${m.time} · ${m.title} · ${description(m)}`;
              return (
                <button
                  className="book-entry"
                  key={m.key}
                  ref={chosen ? active : null}
                  tabIndex={chosen ? 0 : -1}
                  aria-label={label}
                  aria-current={chosen ? "true" : undefined}
                  title={label}
                  data-together={sameRun}
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                    e.stopPropagation();
                    e.preventDefault();
                    const next =
                      day.entries[day.entries.indexOf(m) + (e.key === "ArrowUp" ? -1 : 1)];
                    if (next) {
                      pick(next);
                      window.requestAnimationFrame(() =>
                        active.current?.focus({ preventScroll: true }),
                      );
                    }
                  }}
                  onClick={() => pick(m)}
                >
                  <time>{m.time}</time>
                  <span className="book-name">
                    <bdi dir="auto">{m.title}</bdi>
                    <small>{installment(m)}</small>
                  </span>
                  <span>{duration(m.seconds)}</span>
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </section>
  );
}
