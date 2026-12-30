import { memo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowRight, CalendarDays } from "lucide-react";
import { CoverFace } from "./CoverFace";
import type { Panorama } from "./composition";
import type { GrowthCard, GrowthPlan } from "./growth";
import { GrowthArt } from "./GrowthArt";
import { YearDial } from "./YearDial";
import {
  daySummary,
  duration,
  episodeLabel,
  scrollStamp,
  type Edition,
  type Moment,
} from "./recap";

interface Props {
  selectMonth: (month: number) => void;
  openCalendar: (i: number) => void;
  timeline: Panorama;
  plan: GrowthPlan;
  playing: boolean;
  edition: Edition;
  posters: Map<string, string | null>;
  showPosters: boolean;
  instant: boolean;
  previewDay: number | null;
  hot?: GrowthCard;
  setFocus: (key?: string) => void;
  pause: () => void;
  inspect: (m: Moment) => void;
  refocus: (node: HTMLElement | null) => void;
}

// A poster resolving or a tooltip moving must not redraw the stems.
const Stems = memo(GrowthArt);

function moveFocus(
  e: KeyboardEvent<HTMLButtonElement>,
  index: number,
  length: number,
  dir: number,
  selector: string,
) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const next = { ArrowLeft: index - dir, ArrowRight: index + dir, Home: 0, End: length - 1 }[e.key];
  if (next === undefined) return;
  e.stopPropagation();
  e.preventDefault();
  e.currentTarget.parentElement
    ?.querySelectorAll<HTMLButtonElement>(selector)
    [next]?.focus({ preventScroll: true });
}

function pose(c: GrowthCard, order: number, active: boolean, overview: boolean) {
  return {
    width: c.label ? c.w : undefined,
    height: c.label ? c.h : undefined,
    transform: c.label
      ? `translate3d(${Math.round(c.x - c.w / 2)}px,${Math.round(c.y - c.h / 2)}px,0)`
      : `translate3d(${c.x - 60}px,${c.y - 90}px,0) rotate(${c.tilt}deg) scale(${c.w / 120})`,
    "--delay":
      (active ? 125 + Math.min(order * 54, 200) : overview ? Math.min(order * 5, 290) : 0) + "ms",
    "--origin": c.y < c.h * 0.79 ? "50% 0%" : "50% 52%",
  } as CSSProperties;
}

export function GrowthStage({
  selectMonth,
  openCalendar,
  timeline,
  plan,
  playing,
  edition,
  posters,
  showPosters,
  instant,
  previewDay,
  hot,
  setFocus,
  pause,
  inspect,
  refocus,
}: Props) {
  const { nodes, overview, field: size, month, dialWidth, header } = plan;
  const mirror = edition === "scroll";
  const left = mirror ? 0 : dialWidth;
  const [tab, setTab] = useState<string>();
  const [hoverDay, setHoverDay] = useState<number>();
  const [tabDay, setTabDay] = useState<number>();
  const { days, titles } = timeline;
  const acrossYears = timeline.first.year !== timeline.last.year;
  const cards = nodes.flatMap((n) => n.cards);
  const current = nodes.find((n) => n.index === plan.selected) ?? nodes[0];
  const tabKey = cards.some((c) => c.key === tab) ? tab : current.cards[0].key;
  const dayStop = nodes.some((d) => d.id === tabDay) ? tabDay : current.id;
  const marked = !playing
    ? (previewDay ?? hoverDay ?? (hot ? hot.entry.day : undefined))
    : undefined;
  const echoes = hot ? nodes.filter((n) => days[n.index].works.has(hot.entry.work)) : [];
  let ordinal = 0;

  return (
    <>
      {month && (
        <>
          <div className="growth-year" style={{ width: dialWidth, left: mirror ? size.w : 0 }}>
            <YearDial
              timeline={timeline}
              edition={edition}
              month={month.month}
              select={selectMonth}
              hoverDay={marked}
              work={hot ? hot.entry.work : undefined}
            />
          </div>
          <div className="growth-month" style={{ height: header, left, width: size.w }}>
            <strong>{month.month + 1} 月</strong>
            <span>
              {month.days.length} 天 · {month.works.size} {month.hasStandalone ? "个条目" : "部"} ·{" "}
              {duration(month.seconds)}
            </span>
            <button
              data-return="dial-calendar"
              ref={refocus}
              title={"在日历中查看 " + (month.month + 1) + " 月"}
              onClick={() => openCalendar(plan.start)}
            >
              <CalendarDays size={15} />
              月历
              <ArrowRight size={13} />
            </button>
          </div>
        </>
      )}
      <div className="growth-field" style={{ left, top: header, width: size.w, height: size.h }}>
        <Stems
          width={size.w}
          height={size.h}
          nodes={nodes}
          overview={overview}
          edition={edition}
          instant={instant}
        />
        {echoes.length > 1 && (
          <svg className="growth-reprise" aria-hidden="true">
            <polyline points={echoes.map((n) => n.x + "," + n.y).join(" ")} />
            {echoes.map((n) => (
              <circle key={n.id} cx={n.x} cy={n.y} r={n.active ? 13 : 8} />
            ))}
          </svg>
        )}
        {nodes.flatMap((n) =>
          n.cards.map((c, i) => {
            const index = ordinal++;
            const entry = c.entry;
            const cover = titles.get(entry.work)!;
            const caption = entry.date + " · " + entry.title + "，查看这天的记录";
            const related = !!hot && hot.entry.work === entry.work;
            return (
              <button
                key={c.key}
                className="wall-cover growth-cover"
                ref={refocus}
                data-return={"stamp-" + c.key}
                tabIndex={tabKey === c.key ? 0 : -1}
                onKeyDown={(e) =>
                  moveFocus(e, index, cards.length, mirror ? -1 : 1, ".growth-cover")
                }
                data-current={n.active}
                data-matched={related || (!hot && n.id === marked)}
                data-small={!n.active}
                data-label={!!c.label}
                style={pose(c, n.active ? i : index, n.active, overview)}
                aria-label={caption}
                onPointerEnter={() => {
                  if (!playing) setFocus(c.key);
                }}
                onPointerLeave={() => setFocus(undefined)}
                onPointerMove={(e) => {
                  if (playing && e.pointerType === "mouse" && (e.movementX || e.movementY)) {
                    pause();
                    setFocus(c.key);
                  }
                }}
                onFocus={() => {
                  setTab(c.key);
                  setFocus(c.key);
                }}
                onBlur={() => setFocus(undefined)}
                onClick={() => inspect(entry)}
              >
                {c.label ? (
                  <span className="wall-face">
                    <bdi dir="auto">{entry.title}</bdi>
                  </span>
                ) : (
                  <CoverFace
                    cover={cover}
                    entry={entry}
                    image={showPosters ? posters.get(entry.work) : null}
                    visits={0}
                  />
                )}
              </button>
            );
          }),
        )}

        {nodes.map((n, i) => {
          const d = days[n.index];
          const m = d.first;
          const extra = d.works.size - n.cards.length;
          const text = [...d.works.values()].slice(0, 2);
          const summary =
            d.works.size === 1 && m.type === "Series" && d.episodes.size
              ? episodeLabel(d.entries, d.episodes.size) + " · " + duration(d.seconds)
              : daySummary(d);
          const date = acrossYears ? m.date.slice(2) : m.monthDay;
          const cue = m.date + " " + m.weekday + " · " + summary + "，查看这一天";
          return (
            <button
              key={n.id}
              ref={refocus}
              className="growth-date"
              data-active={n.active}
              data-return={"date-" + m.day}
              data-matched={n.id === marked || echoes.includes(n)}
              aria-label={cue}
              title={cue}
              style={{ transform: `translate3d(${n.x}px,${n.y}px,0)` }}
              tabIndex={dayStop === n.id ? 0 : -1}
              onKeyDown={(e) => moveFocus(e, i, nodes.length, mirror ? -1 : 1, ".growth-date")}
              onPointerEnter={() => {
                if (!playing) setHoverDay(n.id);
              }}
              onPointerLeave={() => setHoverDay(undefined)}
              onFocus={() => {
                setHoverDay(n.id);
                setTabDay(n.id);
              }}
              onBlur={() => setHoverDay(undefined)}
              onClick={() => inspect(m)}
            >
              {n.active ? (
                <>
                  <span className="growth-stamp">
                    <time>{m.monthDay}</time>
                    <span>
                      {acrossYears && m.year + " 年 · "}
                      {m.weekday}
                      {edition === "scroll" && " · " + scrollStamp(m).date}
                    </span>
                  </span>
                  <span className="growth-title">
                    <strong>
                      {text.map((item) => (
                        <bdi key={item.work} dir="auto">
                          {item.title}
                        </bdi>
                      ))}
                      {d.works.size > 2 &&
                        " 等 " + d.works.size + (d.standalone ? " 个条目" : " 部")}
                    </strong>
                    <span>{summary}</span>
                    <span className="growth-open">
                      {extra
                        ? "另有 " + extra + (d.standalone ? " 个条目" : " 部") + "，查看这一天"
                        : "查看这一天"}{" "}
                      <ArrowRight size={14} />
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <time>{date}</time>
                  {extra > 0 && <b>+{extra}</b>}
                </>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
