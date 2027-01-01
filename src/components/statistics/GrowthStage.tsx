import { memo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ArrowRight, CalendarDays } from "lucide-react";
import { CoverFace } from "./CoverFace";
import type { Panorama } from "./composition";
import type { GrowthCard, GrowthNode, GrowthPlan } from "./growth";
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

type Foreground = {
  node: GrowthNode;
  posters: Props["posters"];
  timeline: Panorama;
};

// The smaller group can have fewer places than the foreground. Keep a single
// snapshot of the departing day until its extra jackets have folded together.
// These copies never participate in focus order, hit testing or poster requests.
function useLanding(
  plan: GrowthPlan,
  timeline: Panorama,
  posters: Props["posters"],
  instant: boolean,
) {
  const node = plan.nodes.at(-1)!;
  const [from, remember] = useState<Foreground>({ node, timeline, posters });
  const [flight, setFlight] = useState<{ from: Foreground; to: GrowthNode }>();
  if (node !== from.node) {
    const to =
      !instant &&
      from.node.active &&
      from.timeline === timeline &&
      plan.nodes.find((n) => !n.active && n.id === from.node.id);
    setFlight(to ? { from, to } : undefined);
    remember({ node, timeline, posters });
  } else if (
    node.active &&
    posters !== from.posters &&
    node.cards.some((c) => posters.get(c.entry.work) !== from.posters.get(c.entry.work))
  ) {
    // A thumbnail can arrive after the day has begun.
    remember({ node, timeline, posters });
  }
  return {
    flight: !instant && from.node === node ? flight : undefined,
    landed: () => setFlight(undefined),
  };
}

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

function jacket(c: GrowthCard) {
  const scale = Math.min(c.w / 120, c.h / 180);
  return `translate3d(${c.x - 60}px,${c.y - 90}px,0) rotate(${c.tilt}deg) scale(${scale})`;
}

// Follow the retained card's own trajectory. Extra covers start at their old
// screen positions and close the gap early, without squashing any lettering.
function fold(c: GrowthCard, anchor: GrowthCard, dest: GrowthCard) {
  return {
    "--from": jacket(anchor),
    "--to": jacket(dest),
    "--offset":
      c === anchor
        ? "none"
        : `scale(${120 / anchor.w}) rotate(${-anchor.tilt}deg) translate(${c.x - anchor.x}px,${c.y - anchor.y}px) rotate(${c.tilt}deg) scale(${c.w / 120})`,
  } as CSSProperties;
}

function pose(c: GrowthCard, order: number) {
  return {
    width: c.label ? c.w : undefined,
    height: c.label ? c.h : undefined,
    transform: c.label
      ? `translate3d(${Math.round(c.x - c.w / 2)}px,${Math.round(c.y - c.h / 2)}px,0)`
      : jacket(c),
    "--delay": 125 + Math.min(order * 54, 200) + "ms",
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
  const { nodes, field: size, month, dialWidth, header } = plan;
  const mirror = edition === "scroll";
  const left = mirror ? 0 : dialWidth;
  const [tab, setTab] = useState<string>();
  const [hoverDay, setHoverDay] = useState<number>();
  const [tabDay, setTabDay] = useState<number>();
  const { days, titles } = timeline;
  const { flight, landed } = useLanding(plan, timeline, posters, instant);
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
        <Stems plan={plan} edition={edition} instant={instant} arriving={flight?.to} />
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
                key={(c.label ? "slip:" : "card:") + c.key}
                className="wall-cover growth-cover"
                ref={refocus}
                data-return={"stamp-" + c.key}
                tabIndex={tabKey === c.key ? 0 : -1}
                onKeyDown={(e) =>
                  moveFocus(e, index, cards.length, mirror ? -1 : 1, ".growth-cover")
                }
                data-current={n.active}
                data-landing={n === flight?.to}
                data-matched={related || (!hot && n.id === marked)}
                data-small={!n.active}
                data-label={!!c.label}
                style={pose(c, i)}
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

        {flight?.from.node.cards.map((c, i) => {
          const slots = flight.to.cards;
          const slot = Math.min(i, slots.length - 1);
          const dest = slots[slot];
          if (!dest.label && i < slots.length) return null;
          return (
            <span
              className="growth-fold"
              key={c.key}
              aria-hidden="true"
              style={fold(c, flight.from.node.cards[slot], dest)}
            >
              <CoverFace
                cover={titles.get(c.entry.work)!}
                entry={c.entry}
                image={showPosters ? flight.from.posters.get(c.entry.work) : null}
                visits={0}
              />
            </span>
          );
        })}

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
              data-landing={n === flight?.to}
              onAnimationEnd={n === flight?.to ? landed : undefined}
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
