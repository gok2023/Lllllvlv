import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, RotateCcw } from "lucide-react";
import { DayScale } from "./DayScale";
import { composition, sheetSize, type Cover, type Panorama as Timeline } from "./composition";
import {
  daySummary,
  duration,
  episodeLabel,
  pad,
  scrollStamp,
  type Edition,
  type Moment,
} from "./recap";

interface Props {
  timeline: Timeline;
  openCalendar: (day: number) => void;
  pause: () => void;
  frame: number;
  playing: boolean;
  edition: Edition;
  covers: Cover[];
  posters: Map<string, string | null>;
  showPosters: boolean;
  page: number;
  turnPage: (n: number) => void;
  seek: (n: number) => void;
  inspect: (scene: Moment) => void;
  replay: () => void;
  refocus: (node: HTMLElement | null) => void;
}

export function CoverFace({
  cover,
  image,
  visits,
  entry,
}: {
  cover: Cover;
  image: string | null | undefined;
  visits: number;
  entry: Moment;
}) {
  const [broken, setBroken] = useState<string>();
  const m = entry;
  return (
    <span className="wall-face" data-tone={cover.at % 5}>
      <span className="wall-type">
        <small>{m.monthDay}</small>
        <bdi dir="auto" data-length={Array.from(m.title).length > 15 ? "long" : "short"}>
          {m.title}
        </bdi>
        <small>
          {visits > 1
            ? "看过 " + visits + " 天"
            : m.type === "Movie"
              ? "电影"
              : m.type === "Episode"
                ? "未关联剧集"
                : "剧集"}
        </small>
      </span>
      {image && image !== broken && (
        <img src={image} alt="" draggable={false} onError={() => setBroken(image)} />
      )}
      {image && image !== broken && visits > 1 && (
        <span className="wall-visits">看过 {visits} 天</span>
      )}
    </span>
  );
}

export function Panorama({
  timeline,
  frame,
  playing,
  edition,
  covers,
  posters,
  showPosters,
  page,
  turnPage,
  seek,
  inspect,
  openCalendar,
  replay,
  refocus,
  pause,
}: Props) {
  const board = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [focused, setFocused] = useState<string>();
  const [month, setMonth] = useState<number>();
  const [tabStop, setTabStop] = useState<string>();
  const { days, first, last, calendar } = timeline;
  const complete = frame === days.length;
  const index = Math.min(frame, days.length - 1);
  const day = days[index];
  const current = day.first;
  const pages = Math.ceil(timeline.covers.length / sheetSize);
  const preview = complete && covers.find((c) => c.first.work === focused);
  const highlighted = complete && month !== undefined ? calendar?.[month] : undefined;
  const sameYear = first.year === last.year;
  const lunar = edition === "scroll" && !complete ? scrollStamp(current) : null;
  const pageStart = covers[0].first;
  const pageLast = covers[covers.length - 1].first;
  useLayoutEffect(() => {
    const observer = new ResizeObserver((entries) => {
      const { width: w, height: h } = entries[0].contentRect;
      setSize({ w, h });
    });
    observer.observe(board.current!);
    return () => observer.disconnect();
  }, []);
  const poses = composition(size.w, size.h, covers.length, complete, edition, !showPosters);
  const format = showPosters ? "海报" : "片名";
  const tabCard =
    covers.find((c) => c.first.work === tabStop) ?? covers[complete ? 0 : covers.length - 1];
  function navigate(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const dir = edition === "scroll" ? -1 : 1;
    const next = { ArrowLeft: i - dir, ArrowRight: i + dir, Home: 0, End: covers.length - 1 }[
      e.key
    ];
    if (next === undefined) return;
    e.stopPropagation();
    e.preventDefault();
    board.current
      ?.querySelectorAll<HTMLButtonElement>(".wall-cover")
      [next]?.focus({ preventScroll: true });
  }
  return (
    <section className="recap-panorama" data-complete={complete} aria-label="按天回顾">
      <div className="wall-board" ref={board}>
        <div className="wall-copy" aria-live={playing ? "off" : "polite"}>
          <span className="wall-overline">
            {complete
              ? (calendar ? "年度" : "") + format + "墙"
              : current.year + "　/　" + current.weekday}
          </span>
          <strong className="wall-date" data-wide={complete && !sameYear}>
            {complete ? (sameYear ? first.year : first.year + "–" + last.year) : current.monthDay}
          </strong>
          {complete ? (
            <div className="wall-dates">
              {first.monthDay}
              {first.day !== last.day && " — " + last.monthDay}
            </div>
          ) : (
            <div className="wall-dates">
              {lunar && <span>{lunar.date} · </span>}
              {day.works.size} {day.standalone ? "个条目" : "部作品"}
            </div>
          )}
          <div className="wall-separator" />
          {complete ? (
            <>
              <div className="wall-total">
                {timeline.covers.length}
                <span>{timeline.hasStandalone ? " 个条目" : " 部作品"}</span>
              </div>
              <div className="wall-small">{days.length} 个观影日</div>
              {timeline.highlights.map(({ label, entry }) => (
                <button
                  key={label}
                  className="wall-detail wall-highlight"
                  data-return={label}
                  ref={refocus}
                  title={entry.date + " · " + daySummary(days[timeline.byDate.get(entry.day)!])}
                  aria-label={label + "，查看 " + entry.date + " 的记录"}
                  onClick={() => inspect(entry)}
                >
                  {label} <time>{entry.monthDay}</time>
                  <ArrowRight size={13} />
                </button>
              ))}
              <div className="wall-instruction">
                {highlighted ? (
                  <>
                    <strong>
                      {highlighted.month + 1} 月 · {highlighted.works.size}{" "}
                      {highlighted.hasStandalone ? "个条目" : "部作品"}
                    </strong>
                    {highlighted.days.length} 天 · {duration(highlighted.seconds)}
                  </>
                ) : preview ? (
                  <>
                    <strong>
                      <bdi dir="auto">{preview.first.title}</bdi>
                    </strong>
                    看过 {preview.visits.length} 天 · 首次{" "}
                    {sameYear ? preview.first.monthDay : preview.first.date}
                  </>
                ) : (
                  <>
                    {pages > 1 && (
                      <strong>
                        {pageStart.monthDay} — {pageLast.monthDay}
                      </strong>
                    )}
                    {calendar
                      ? "点月份看日历，点" + format + "看记录"
                      : "点" + format + "看首次观看记录"}
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="wall-names" key={current.day}>
                {[...day.works.values()].slice(0, 2).map((m) => (
                  <h2 className="wall-name" key={m.work} title={m.title}>
                    <bdi dir="auto">{m.title}</bdi>
                  </h2>
                ))}
                {day.works.size > 2 && (
                  <span>
                    还有 {day.works.size - 2} {day.standalone ? "个条目" : "部"}
                  </span>
                )}
              </div>
              <div className="wall-small" title={daySummary(day)}>
                {day.episodes.size > 0 && (
                  <span className="wall-episodes" key={current.day}>
                    {episodeLabel(day.entries, day.episodes.size)}
                  </span>
                )}
                播放 {duration(day.seconds)}
              </div>
              <button
                className="wall-detail"
                ref={refocus}
                data-return="day"
                onClick={() => inspect(current)}
              >
                查看这一天
                <ArrowRight size={14} />
              </button>
            </>
          )}
        </div>
        {size.w > 0 &&
          size.h > 0 &&
          covers.map((cover, i) => {
            const upcoming = complete ? -1 : cover.visits.findIndex((v) => v > index);
            const visits = upcoming < 0 ? cover.visits.length : upcoming;
            const when = complete ? cover.at : cover.visits[visits - 1];
            const m = days[when].works.get(cover.first.work)!;
            const caption = complete
              ? `${m.title} · 看过 ${visits} 天 · 回到 ${m.date}`
              : `${m.title} · 查看 ${m.date} 的记录`;
            return (
              <button
                key={m.work}
                type="button"
                className="wall-cover"
                ref={refocus}
                data-return={"cover-" + m.work}
                tabIndex={tabCard === cover ? 0 : -1}
                onKeyDown={(e) => navigate(e, i)}
                data-current={!complete && day.works.has(m.work)}
                data-dimmed={!!highlighted && !highlighted.works.has(m.work)}
                data-small={!complete && i < covers.length - 5}
                style={poses[i]}
                title={caption}
                aria-label={caption}
                onMouseEnter={() => {
                  if (!playing) setFocused(m.work);
                }}
                onMouseLeave={() => setFocused(undefined)}
                onPointerMove={(e) => {
                  if (playing && e.pointerType === "mouse" && (e.movementX || e.movementY)) pause();
                }}
                onFocus={() => {
                  setTabStop(m.work);
                  setFocused(m.work);
                }}
                onBlur={() => setFocused(undefined)}
                onClick={() => inspect(m)}
              >
                <CoverFace
                  cover={cover}
                  entry={m}
                  image={showPosters ? posters.get(m.work) : null}
                  visits={complete ? visits : 0}
                />
              </button>
            );
          })}
      </div>
      <div className="wall-track">
        {complete && pages > 1 ? (
          <div className="wall-pages">
            <button
              aria-label={"上一页" + format}
              disabled={!page}
              onClick={() => turnPage(page - 1)}
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              {page + 1} / {pages}
            </span>
            <button
              aria-label={"下一页" + format}
              disabled={page === pages - 1}
              onClick={() => turnPage(page + 1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        ) : (
          <span
            className="wall-counter"
            title={complete ? "这些开播记录在所选范围内的播放时长" : undefined}
          >
            {complete
              ? duration(timeline.seconds)
              : pad(index + 1) + " / " + pad(days.length) + " 天"}
          </span>
        )}
        {complete && calendar ? (
          <div className="wall-months" role="group" aria-label="打开月历，短线代表当月的观影天数">
            {calendar.map((bucket, i) => {
              const label = bucket.days.length
                ? `${i + 1} 月 · ${bucket.days.length} 天 · ${bucket.works.size} ${bucket.hasStandalone ? "个条目" : "部"}，打开月历`
                : `${i + 1} 月没有开播记录`;
              return (
                <button
                  key={bucket.month}
                  ref={refocus}
                  data-return={"month-" + i}
                  disabled={!bucket.days.length}
                  onKeyDown={(e) => {
                    if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
                    const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
                    if (!d) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const months =
                      e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>("button");
                    for (let j = i + d; months[j]; j += d)
                      if (!months[j].disabled) {
                        months[j].focus({ preventScroll: true });
                        break;
                      }
                  }}
                  title={label}
                  aria-label={label}
                  onMouseEnter={() => {
                    if (bucket.days.length) setMonth(i);
                  }}
                  onMouseLeave={() => setMonth(undefined)}
                  onFocus={() => setMonth(i)}
                  onBlur={() => setMonth(undefined)}
                  onClick={() => openCalendar(bucket.days[0])}
                >
                  <span aria-hidden="true">
                    <i
                      style={{
                        height: bucket.days.length
                          ? 2 + (bucket.days.length / 31) * 15 + "px"
                          : "1px",
                      }}
                    />
                  </span>
                  {pad(i + 1)} 月
                </button>
              );
            })}
          </div>
        ) : (
          <DayScale
            timeline={timeline}
            index={index}
            seek={seek}
            inspect={inspect}
            pause={pause}
            refocus={refocus}
          />
        )}
        <button className="wall-finish" onClick={() => (complete ? replay() : seek(days.length))}>
          {complete ? <RotateCcw size={15} /> : <LayoutGrid size={15} />}
          {complete ? "重新回顾" : "看" + format + "墙"}
        </button>
      </div>
    </section>
  );
}
