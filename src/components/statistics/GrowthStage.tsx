import { memo, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowRight, CalendarDays } from "lucide-react";
import { CoverFace } from "./CoverFace";
import type { Panorama } from "./composition";
import type { GrowthCard, GrowthNode, GrowthPlan } from "./growth";
import { GrowthArt } from "./GrowthArt";
import { GatherPrints, PileList, type Gathering, type OpenPile } from "./DayPile";
import { pileDates } from "./dayPiles";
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
  hoverDay?: number;
  setHoverDay: (day?: number) => void;
  setFocus: (key?: string) => void;
  pause: () => void;
  inspect: (m: Moment) => void;
  refocus: (node: HTMLElement | null) => void;
}

// A poster resolving or a tooltip moving must not redraw the stems.
const Stems = memo(GrowthArt);

type Foreground = {
  plan: GrowthPlan;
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
  const [from, remember] = useState<Foreground>({ node, timeline, posters, plan });
  const [flight, setFlight] = useState<{ from: Foreground; to: GrowthNode }>();
  const [gather, setGather] = useState<Gathering>();
  if (node !== from.node) {
    let to: GrowthNode | undefined;
    if (
      !instant &&
      from.node.active &&
      from.timeline === timeline &&
      (from.node.index < node.index || (plan.overview && !plan.month))
    ) {
      to = plan.nodes.find((n) => !n.active && n.id === from.node.id);
      const slot = plan.positions[from.node.index - plan.start];
      if (!to && slot) {
        // Jumping to the full drawing may put this date inside a pile.
        // Its tick still receives the departing foreground.
        const { x, y, w, h } = slot;
        to = {
          ...from.node,
          active: false,
          compact: true,
          x,
          y,
          cards: [{ ...from.node.cards[0], x, y, w, h, tilt: 0 }],
        };
      }
    }
    const batch = plan.closing;
    const target =
      batch &&
      !instant &&
      from.node.active &&
      from.plan.positions === plan.positions &&
      from.node.index + 1 === node.index &&
      plan.nodes.find((n) => n.index === batch.first)?.cards[0];
    setGather(
      batch && target ? { origin: from.plan, target, batch, posters: from.posters } : undefined,
    );
    setFlight(to ? { from, to } : undefined);
    remember({ node, timeline, posters, plan });
  } else if (node.active && posters !== from.posters) {
    // A thumbnail can arrive after the day has begun.
    remember({ node, timeline, posters, plan });
  }
  return {
    flight: !instant && from.node === node ? flight : undefined,
    landed: () => setFlight(undefined),
    gather: !instant && from.node === node ? gather : undefined,
    gathered: () => setGather(undefined),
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
    "--pile-font": Math.max(23, Math.round(1320 / c.w)) + "px",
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
  hoverDay,
  setHoverDay,
  setFocus,
  pause,
  inspect,
  refocus,
}: Props) {
  const { nodes, field: size, month, dialWidth, header } = plan;
  const mirror = edition === "scroll";
  const left = mirror ? 0 : dialWidth;
  const [tab, setTab] = useState<string>();
  const [tabDay, setTabDay] = useState<number>();
  const { days, titles } = timeline;
  const [expanded, setExpanded] = useState<OpenPile>();
  const open =
    !playing && nodes.some((n) => n.pile && n.pile === expanded?.pile) ? expanded : undefined;
  function pick(n: GrowthNode, m: Moment, trigger: HTMLButtonElement) {
    if (!n.pile) return inspect(m);
    pause();
    gathered();
    setFocus(undefined);
    setHoverDay(n.id);
    setExpanded(open?.trigger === trigger ? undefined : { trigger, pile: n.pile });
  }
  const { flight, landed, gather, gathered } = useLanding(plan, timeline, posters, instant);
  // Keep the old dates and count until the travelling jackets actually arrive.
  const before = gather?.origin.nodes.find((n) => n.index === gather.batch.first)?.pile;
  const displayedPile = (n: GrowthNode) => (gather?.batch.first === n.index ? before : n.pile);
  const acrossYears = timeline.first.year !== timeline.last.year;
  const cards = nodes.flatMap((n) => n.cards);
  const current = nodes.find((n) => n.index === plan.selected) ?? nodes[0];
  const tabKey = cards.some((c) => c.key === tab) ? tab : current.cards[0].key;
  const labels = nodes.filter((n) => !n.compact);
  const dayStop = labels.some((d) => d.id === tabDay)
    ? tabDay
    : current.compact
      ? labels[0].id
      : current.id;
  const marked = !playing
    ? (previewDay ?? hoverDay ?? (hot ? hot.entry.day : undefined))
    : undefined;
  const visits = hot && titles.get(hot.entry.work)?.visits;
  const echoes = hot
    ? nodes.filter((n) =>
        n.pile
          ? visits?.some((i) => i >= n.index && i <= n.pile!.last)
          : days[n.index].works.has(hot.entry.work),
      )
    : [];
  const pointed = marked === undefined ? undefined : timeline.byDate.get(marked);
  const location = pointed === undefined ? null : plan.positions[pointed - plan.start];
  const detail =
    !open &&
    pointed !== undefined &&
    (plan.overview || pointed < plan.last) &&
    location &&
    previewDay === null &&
    location.kind !== "caption"
      ? days[pointed]
      : undefined;
  const preview = detail && showPosters ? posters.get(detail.first.work) : null;
  // Hit-test the same coordinates used for the single SVG path. Thousands
  // of viewing days need no extra buttons or focus stops. Keyboard and
  // touch users can always reach individual days on the linear scale.
  function nearest(e: MouseEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    const { left, top } = e.currentTarget.getBoundingClientRect();
    let distance = 13 * 13,
      picked: Moment | undefined;
    for (let i = plan.start; i <= plan.last; i++) {
      const slot = plan.positions[i - plan.start];
      if (slot.kind === "caption") continue;
      const d = (slot.x + left - e.clientX) ** 2 + (slot.y + top - e.clientY) ** 2;
      if (d < distance) {
        distance = d;
        picked = days[i].first;
      }
    }
    return picked;
  }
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
      <div
        className="growth-field"
        style={{
          left,
          top: header,
          width: size.w,
          height: size.h,
          cursor: detail ? "pointer" : undefined,
        }}
        onPointerMove={(e) => {
          if (!playing && e.target === e.currentTarget) setHoverDay(nearest(e)?.day);
        }}
        onPointerLeave={() => setHoverDay(undefined)}
        onClick={(e) => {
          const picked = nearest(e);
          if (picked) inspect(picked);
        }}
      >
        <Stems plan={plan} edition={edition} instant={instant} arriving={flight?.to} />
        {gather && (
          <GatherPrints
            gather={gather}
            timeline={timeline}
            showPosters={showPosters}
            done={gathered}
          />
        )}
        {open && (
          <PileList
            key={open.pile.first}
            open={open}
            timeline={timeline}
            close={() => setExpanded(undefined)}
            point={setHoverDay}
            inspect={inspect}
          />
        )}
        {location &&
          (location.kind !== "caption" ||
            (pointed !== undefined && pointed >= plan.last && !plan.overview)) && (
            <span
              className="growth-location"
              aria-hidden="true"
              style={{ left: location.x, top: location.y }}
            />
          )}
        {detail && location && (
          <div
            aria-hidden="true"
            className="growth-peek"
            style={{
              left: Math.max(0, Math.min(size.w - 224, location.x - 112)),
              top: location.y < size.h / 2 ? location.y + 26 : undefined,
              bottom: location.y < size.h / 2 ? undefined : size.h - location.y + 26,
            }}
          >
            {preview && <img src={preview} alt="" />}
            <div>
              <time>
                {detail.first.date} · 第 {pointed! + 1} 天
              </time>
              <bdi dir="auto">{detail.first.title}</bdi>
              <span>{daySummary(detail)}</span>
            </div>
          </div>
        )}
        {nodes.flatMap((n) =>
          n.cards.map((c, i) => {
            const index = ordinal++;
            const entry = c.entry;
            const cover = titles.get(entry.work)!;
            const pile = displayedPile(n);
            const backs = gather && pile === before ? gather.posters : posters;
            const caption = pile
              ? pileDates(days, pile, true) + "，展开 " + (pile.last - pile.first + 1) + " 个观影日"
              : entry.date + " · " + entry.title + "，查看这天的记录";
            const hover = () => {
              setHoverDay(pile ? n.id : undefined);
              setFocus(pile ? undefined : c.key);
            };
            const related =
              !!hot && (hot.entry.work === entry.work || (!!pile && echoes.includes(n)));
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
                data-compact={n.compact}
                data-pile={!!pile}
                aria-haspopup={pile ? "dialog" : undefined}
                aria-expanded={pile ? open?.pile === pile : undefined}
                title={pile ? caption : undefined}
                onAnimationEnd={n.compact && n === flight?.to ? landed : undefined}
                data-landing={n === flight?.to}
                data-matched={
                  related ||
                  (!hot &&
                    (n.id === marked ||
                      (!!pile &&
                        pointed !== undefined &&
                        pointed >= pile.first &&
                        pointed <= pile.last)))
                }
                data-small={!n.active}
                data-label={!!c.label}
                style={pose(c, i)}
                aria-label={caption}
                onPointerEnter={() => {
                  if (!playing) hover();
                }}
                onPointerLeave={() => {
                  setFocus(undefined);
                  if (pile) setHoverDay(undefined);
                }}
                onPointerMove={(e) => {
                  if (playing && e.pointerType === "mouse" && (e.movementX || e.movementY)) {
                    pause();
                    hover();
                  }
                }}
                onFocus={() => {
                  setTab(c.key);
                  hover();
                }}
                onBlur={() => {
                  setFocus(undefined);
                  if (pile) setHoverDay(undefined);
                }}
                onClick={(e) => pick(n, entry, e.currentTarget)}
              >
                {pile && (
                  <span className="pile-layers" aria-hidden="true">
                    {pile.backs.map((back, j) => (
                      <span key={j} className="pile-back">
                        {showPosters && backs.get(back.work) && (
                          <img alt="" draggable={false} src={backs.get(back.work)!} />
                        )}
                      </span>
                    ))}
                  </span>
                )}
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
                {pile && (
                  <span key={pile.last} aria-hidden="true" className="pile-count">
                    {pile.last - pile.first + 1} 天
                  </span>
                )}
              </button>
            );
          }),
        )}

        {flight?.from.node.cards.map((c, i) => {
          const slots = flight.to.cards;
          const slot = Math.min(i, slots.length - 1);
          const dest = slots[slot];
          const stroke = !nodes.includes(flight.to);
          if (!dest.label && i < slots.length && !stroke) return null;
          return (
            <span
              className="growth-fold"
              data-stroke={i === 0 && stroke}
              key={c.key}
              aria-hidden="true"
              style={fold(c, flight.from.node.cards[slot], dest)}
              onAnimationEnd={
                i === 0
                  ? (e) => {
                      if (e.animationName === "land-fold" || e.animationName === "land-day")
                        landed();
                    }
                  : undefined
              }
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

        {labels.map((n, i) => {
          const d = days[n.index];
          const m = d.first;
          const extra = d.works.size - n.cards.length;
          const text = [...d.works.values()].slice(0, 2);
          const summary =
            d.works.size === 1 && m.type === "Series" && d.episodes.size
              ? episodeLabel(d.entries, d.episodes.size) + " · " + duration(d.seconds)
              : daySummary(d);
          const pile = displayedPile(n);
          const date = pile
            ? pileDates(days, pile, false)
            : acrossYears
              ? m.date.slice(2)
              : m.monthDay;
          const endpoint =
            plan.positions.length === 1
              ? ""
              : n.index === plan.start
                ? "起"
                : n.index === plan.start + plan.positions.length - 1
                  ? "终"
                  : "";
          const cue = pile
            ? pileDates(days, pile, true) + "，展开 " + (pile.last - pile.first + 1) + " 个观影日"
            : (!n.active && endpoint ? endpoint + "点，" : "") +
              m.date +
              " " +
              m.weekday +
              " · " +
              summary +
              "，查看这一天";
          return (
            <button
              key={n.id}
              ref={refocus}
              className="growth-date"
              data-active={n.active}
              data-pile={!!pile}
              aria-haspopup={pile ? "dialog" : undefined}
              aria-expanded={pile ? open?.pile === pile : undefined}
              data-landing={n === flight?.to}
              onAnimationEnd={n === flight?.to ? landed : undefined}
              data-return={"date-" + m.day}
              data-matched={
                n.id === marked ||
                echoes.includes(n) ||
                (!!pile && pointed !== undefined && pointed >= pile.first && pointed <= pile.last)
              }
              aria-label={cue}
              title={cue}
              style={{ transform: `translate3d(${n.x}px,${n.y}px,0)` }}
              tabIndex={dayStop === n.id ? 0 : -1}
              onKeyDown={(e) => moveFocus(e, i, labels.length, mirror ? -1 : 1, ".growth-date")}
              onPointerEnter={() => {
                if (!playing) setHoverDay(n.id);
              }}
              onPointerLeave={() => setHoverDay(undefined)}
              onFocus={() => {
                setHoverDay(n.id);
                setTabDay(n.id);
              }}
              onBlur={() => setHoverDay(undefined)}
              onClick={(e) => pick(n, m, e.currentTarget)}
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
                  {endpoint && <b className="growth-endpoint">{endpoint}</b>}
                  <time>{date}</time>
                  {!pile && extra > 0 && <b>+{extra}</b>}
                </>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
