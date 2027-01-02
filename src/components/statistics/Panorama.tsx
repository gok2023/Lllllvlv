import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  RotateCcw,
  Route,
  ArrowLeft,
  Orbit,
} from "lucide-react";
import { DayScale } from "./DayScale";
import { contactSheet, sheetSize, type Cover, type Panorama as Timeline } from "./composition";
import { CoverFace } from "./CoverFace";
import { GrowthStage } from "./GrowthStage";
import type { BoardSize, GrowthPlan } from "./growth";
import { daySummary, duration, pad, type Edition, type Moment } from "./recap";

interface Props {
  plan: GrowthPlan | null;
  collection: boolean;
  toggleCollection: () => void;
  toggleDial: () => void;
  selectMonth: (month: number) => void;
  size: BoardSize;
  resize: (size: BoardSize) => void;
  instant: boolean;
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
  seek: (n: number, immediate?: boolean) => void;
  inspect: (scene: Moment) => void;
  replay: () => void;
  refocus: (node: HTMLElement | null) => void;
}

export function Panorama({
  plan,
  collection,
  toggleCollection,
  toggleDial,
  selectMonth,
  size,
  resize,
  instant,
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
  const [focus, setFocus] = useState<string>();
  const [previewDay, setPreviewDay] = useState<number | null>(null);
  const [hoverDay, setHoverDay] = useState<number>();
  const [focused, setFocused] = useState<string>();
  const [month, setMonth] = useState<number>();
  const [tabStop, setTabStop] = useState<string>();
  const { days, first, last, calendar } = timeline;
  const hot =
    focus && !playing
      ? plan?.nodes.flatMap((n) => n.cards).find((c) => c.key === focus)
      : undefined;
  const linked =
    !playing && plan && hoverDay !== undefined ? timeline.byDate.get(hoverDay) : undefined;
  const dial = plan?.month;
  const pile =
    linked === undefined
      ? undefined
      : plan?.nodes.find((n) => n.pile && linked >= n.index && linked <= n.pile.last)?.pile;
  const complete = frame === days.length || !!dial;
  const index = plan?.selected ?? Math.min(frame, days.length - 1);
  const pages = collection ? Math.ceil(timeline.covers.length / sheetSize) : 1;
  const preview = collection && covers.find((c) => c.first.work === focused);
  const highlighted = collection && month !== undefined ? calendar?.[month] : undefined;
  const sameYear = first.year === last.year;
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w && h) resize({ w, h });
    });
    observer.observe(board.current!);
    return () => observer.disconnect();
  }, [resize]);
  const poses = collection ? contactSheet(size.w, size.h, covers.length, edition) : [];
  const format = showPosters ? "海报" : "片名";
  const tabCard = covers.find((c) => c.first.work === tabStop) ?? covers[0];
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
    <section
      className="recap-panorama"
      data-complete={collection || complete}
      data-instant={instant && !collection}
      data-overview={plan?.overview}
      aria-label="按天回顾"
    >
      <div className="wall-board" ref={board}>
        {plan && (
          <GrowthStage
            plan={plan}
            selectMonth={selectMonth}
            openCalendar={openCalendar}
            timeline={timeline}
            playing={playing}
            edition={edition}
            posters={posters}
            showPosters={showPosters}
            previewDay={previewDay}
            hoverDay={hoverDay}
            setHoverDay={setHoverDay}
            hot={hot}
            setFocus={setFocus}
            pause={pause}
            instant={instant}
            inspect={inspect}
            refocus={refocus}
          />
        )}
        {collection && (
          <>
            <div className="wall-copy" aria-live="polite">
              <span className="wall-overline">{(calendar ? "年度" : "") + format + "墙"}</span>
              <strong className="wall-date" data-wide={!sameYear}>
                {sameYear ? first.year : first.year + "–" + last.year}
              </strong>
              <div className="wall-dates">
                {first.monthDay}
                {first.day !== last.day && " — " + last.monthDay}
              </div>
              <div className="wall-separator" />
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
                        {covers[0].first.monthDay} — {covers[covers.length - 1].first.monthDay}
                      </strong>
                    )}
                    {calendar
                      ? "点月份看日历，点" + format + "看记录"
                      : "点" + format + "看首次观看记录"}
                  </>
                )}
              </div>
            </div>
            {size.w > 0 &&
              size.h > 0 &&
              covers.map((cover, i) => {
                const m = cover.first;
                const visits = cover.visits.length;
                const caption = `${m.title} · 看过 ${visits} 天 · 回到 ${m.date}`;
                return (
                  <button
                    key={m.work}
                    type="button"
                    className="wall-cover"
                    ref={refocus}
                    data-return={"cover-" + m.work}
                    tabIndex={tabCard === cover ? 0 : -1}
                    onKeyDown={(e) => navigate(e, i)}
                    data-dimmed={!!highlighted && !highlighted.works.has(m.work)}
                    style={poses[i]}
                    title={caption}
                    aria-label={caption}
                    onMouseEnter={() => setFocused(m.work)}
                    onMouseLeave={() => setFocused(undefined)}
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
                      visits={visits}
                    />
                  </button>
                );
              })}
          </>
        )}
      </div>
      <div className="wall-track">
        {pages > 1 ? (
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
            title={
              dial
                ? "选择年轮上的月份查看记录"
                : complete || collection
                  ? "这些开播记录在所选范围内的播放时长"
                  : "第几个观影日"
            }
          >
            {dial
              ? "观影年轮"
              : collection || complete
                ? duration(timeline.seconds)
                : pad(index + 1) + " / " + pad(days.length) + " 天"}
          </span>
        )}
        {collection && calendar ? (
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
            seek={(i) => seek(i, true)}
            overview={complete || collection}
            range={
              pile ? [pile.first, pile.last] : dial ? [dial.days[0], dial.days.at(-1)!] : undefined
            }
            onPreview={setPreviewDay}
            trace={hot?.entry}
            linked={linked}
            inspect={inspect}
            pause={pause}
            refocus={refocus}
          />
        )}
        <div className="wall-actions">
          {dial ? (
            <button className="wall-finish" onClick={toggleDial}>
              <ArrowLeft size={15} /> 返回轨迹
            </button>
          ) : (
            !collection && (
              <button
                className="wall-finish"
                title={complete ? "换一幅构图，从头回顾" : "直接看完成的构图"}
                onClick={() => (complete ? replay() : seek(days.length))}
              >
                {complete ? <RotateCcw size={15} /> : <Route size={16} />}
                {complete ? "重新回顾" : calendar ? "全年轨迹" : "完整轨迹"}
              </button>
            )
          )}
          {calendar && !collection && !dial && (
            <button
              className="wall-ring"
              title="看整年每一天的播放时长，按月展开海报或片名"
              onClick={toggleDial}
            >
              <Orbit size={16} />
              观影年轮
            </button>
          )}
          <button
            className="wall-collection"
            title={collection ? "返回上次回顾的位置" : "每部作品只出现一次"}
            onClick={toggleCollection}
          >
            {collection ? <ArrowLeft size={15} /> : <LayoutGrid size={15} />}
            {collection ? "返回回顾" : format + "墙"}
          </button>
        </div>
      </div>
    </section>
  );
}
