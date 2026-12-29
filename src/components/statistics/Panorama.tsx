import { useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, RotateCcw } from "lucide-react";
import { composition, sheetSize, type Cover, type Panorama as Timeline } from "./composition";
import { pad, scrollStamp, type Edition, type Moment } from "./recap";

interface Props {
  timeline: Timeline;
  date: Moment[];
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
}

function CoverFace({
  cover,
  image,
  visits,
}: {
  cover: Cover;
  image: string | null | undefined;
  visits: number;
}) {
  const [failed, setFailed] = useState(false);
  const m = cover.first;
  return (
    <span className="wall-face" data-tone={cover.at % 5}>
      <span className="wall-type">
        <small>{m.monthDay}</small>
        <bdi dir="auto" data-length={Array.from(m.title).length > 15 ? "long" : "short"}>
          {m.title}
        </bdi>
        <small>{m.type === "Movie" ? "电影" : "剧集"}</small>
      </span>
      {image && !failed && (
        <img src={image} alt="" draggable={false} onError={() => setFailed(true)} />
      )}
      {visits > 1 && <span className="wall-visits">{visits} 幕</span>}
    </span>
  );
}

export function Panorama({
  timeline,
  date,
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
  replay,
}: Props) {
  const board = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [focused, setFocused] = useState<string>();
  const [month, setMonth] = useState<number>();
  const complete = frame === date.length;
  const index = Math.min(frame, date.length - 1);
  const current = date[index];
  const { first, last, frames, calendar } = timeline;
  const pages = Math.ceil(timeline.covers.length / sheetSize);
  const preview = complete && covers.find((c) => c.first.work === focused);
  const highlighted = complete && month !== undefined ? calendar?.[month] : undefined;
  const position = complete ? 1 : timeline.position(current);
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
  const poses = composition(size.w, size.h, covers.length, complete, edition);
  function scrub(ratio: number) {
    if (ratio >= 1) {
      seek(date.length);
      return;
    }
    const stamp = first.at + ratio * timeline.span;
    let low = 0,
      high = date.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (date[mid].at <= stamp) low = mid;
      else high = mid - 1;
    }
    seek(low);
  }
  return (
    <section className="recap-panorama" data-complete={complete} aria-label="观影全景">
      <div className="wall-board" ref={board}>
        <div className="wall-copy" aria-live={playing ? "off" : "polite"}>
          <span className="wall-overline">
            {complete
              ? calendar
                ? "观影年鉴"
                : "观影全景"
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
              {lunar ? lunar.date + " · " + lunar.hour : current.daypart}　{current.time}
            </div>
          )}
          <div className="wall-separator" />
          {complete ? (
            <>
              <div className="wall-total">
                {timeline.covers.length}
                <span> 部作品</span>
              </div>
              <div className="wall-small">
                {frames[index].days} 天 · {date.length} 幕
              </div>
              {pages > 1 && (
                <div className="wall-pages">
                  <button
                    aria-label="上一组海报"
                    disabled={!page}
                    onClick={() => turnPage(page - 1)}
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <span>
                    {page + 1} / {pages}
                  </span>
                  <button
                    aria-label="下一组海报"
                    disabled={page === pages - 1}
                    onClick={() => turnPage(page + 1)}
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              )}
              <div className="wall-instruction">
                {highlighted ? (
                  <>
                    <strong>
                      {highlighted.number} 月 · {highlighted.works.size} 部作品
                    </strong>
                    {highlighted.days.size} 天 · {highlighted.scenes} 幕
                  </>
                ) : preview ? (
                  <>
                    <strong>
                      <bdi dir="auto">{preview.first.title}</bdi>
                    </strong>
                    {preview.first.date} · {preview.visits.length} 幕
                  </>
                ) : (
                  <>
                    {pages > 1 && (
                      <strong>
                        {pageStart.monthDay} — {pageLast.monthDay}
                      </strong>
                    )}
                    选择作品，回到那一天
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <h2 key={current.key} className="wall-name" title={current.title}>
                <bdi dir="auto">{current.title}</bdi>
              </h2>
              <div className="wall-small">
                {frames[index].days} 天 · {frames[index].works} 部作品
              </div>
              <button className="wall-detail" onClick={() => inspect(current)}>
                看这一幕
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
            const m = complete ? cover.first : date[cover.visits[visits - 1]];
            const caption = `${m.title} · ${m.date} ${m.time} · ${visits} 幕`;
            return (
              <button
                key={m.work}
                type="button"
                className="wall-cover"
                data-current={!complete && current.work === m.work}
                data-dimmed={!!highlighted && !highlighted.works.has(m.work)}
                data-small={!complete && i < covers.length - 5}
                style={poses[i]}
                title={caption}
                aria-label={`查看《${m.title}》 · ${m.date} · ${visits} 幕`}
                onMouseEnter={() => {
                  if (!playing) setFocused(m.work);
                }}
                onMouseLeave={() => setFocused(undefined)}
                onFocus={() => setFocused(m.work)}
                onBlur={() => setFocused(undefined)}
                onClick={() => inspect(m)}
              >
                <CoverFace
                  cover={cover}
                  image={showPosters ? posters.get(m.work) : null}
                  visits={visits}
                />
              </button>
            );
          })}
      </div>
      <div className="wall-track">
        <span className="wall-counter">
          {complete ? "终章" : pad(index + 1) + " / " + pad(date.length)}
        </span>
        {complete && calendar ? (
          <div className="wall-months" role="group" aria-label="按月份回看，短线代表当月的观影天数">
            {calendar.map((bucket, i) => {
              const label = bucket.scenes
                ? `${bucket.number} 月 · ${bucket.days.size} 天 · ${bucket.works.size} 部 · ${bucket.scenes} 幕，回到本月第一幕`
                : `${bucket.number} 月没有开播记录`;
              return (
                <button
                  key={bucket.number}
                  disabled={!bucket.scenes}
                  title={label}
                  aria-label={label}
                  onMouseEnter={() => {
                    if (bucket.scenes) setMonth(i);
                  }}
                  onMouseLeave={() => setMonth(undefined)}
                  onFocus={() => setMonth(i)}
                  onBlur={() => setMonth(undefined)}
                  onClick={() => {
                    setMonth(undefined);
                    seek(bucket.start);
                  }}
                >
                  <span aria-hidden="true">
                    <i
                      style={{
                        height: bucket.scenes ? 2 + (bucket.days.size / 31) * 15 + "px" : "1px",
                      }}
                    />
                  </span>
                  {pad(bucket.number)} 月
                </button>
              );
            })}
          </div>
        ) : (
          <div className="wall-scale">
            <div className="wall-line" aria-hidden="true">
              <span className="wall-fill" style={{ width: position * 100 + "%" }} />
              {timeline.marks.map((x) => (
                <i key={x} style={{ left: x * 100 + "%" }} data-passed={x <= position} />
              ))}
              <span className="wall-needle" style={{ left: position * 100 + "%" }} />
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
            <input
              type="range"
              min={0}
              max={10000}
              value={Math.round(position * 10000)}
              aria-label="按开播时间浏览"
              aria-valuetext={
                complete ? "全部作品" : current.date + " " + current.time + " " + current.title
              }
              onChange={(e) => scrub(Number(e.currentTarget.value) / 10000)}
              onKeyDown={(e) => {
                const keys: Record<string, number> = {
                  ArrowLeft: frame - 1,
                  ArrowRight: frame + 1,
                  ArrowDown: frame - 1,
                  ArrowUp: frame + 1,
                  Home: 0,
                  End: date.length,
                };
                if (!(e.key in keys)) return;
                e.preventDefault();
                e.stopPropagation();
                seek(Math.max(0, Math.min(date.length, keys[e.key])));
              }}
            />
          </div>
        )}
        <button className="wall-finish" onClick={() => (complete ? replay() : seek(date.length))}>
          {complete ? <RotateCcw size={15} /> : <LayoutGrid size={15} />}
          {complete ? "重新铺展" : "看全貌"}
        </button>
      </div>
    </section>
  );
}
