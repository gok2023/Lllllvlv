import { useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronRight, X } from "lucide-react";
import { Popover } from "radix-ui";
import type { Panorama } from "./composition";
import { CoverFace } from "./CoverFace";
import type { GrowthCard, GrowthPlan } from "./growth";
import { pileDates, type DayPile } from "./dayPiles";
import { duration, type Moment } from "./recap";
import "./day-pile.css";

export interface OpenPile {
  trigger: HTMLButtonElement;
  pile: DayPile;
}

// Anchor to either the print or the date, inside the native modal. The list
// uses the original ordered viewing days, even when many marks share a pixel.
export function PileList({
  open,
  timeline,
  close,
  point,
  inspect,
}: {
  open: OpenPile;
  timeline: Panorama;
  close: () => void;
  point: (day?: number) => void;
  inspect: (m: Moment) => void;
}) {
  const { trigger, pile } = open;
  const { days } = timeline;
  const count = pile.last - pile.first + 1;
  const years = days[pile.first].first.year !== days[pile.last].first.year;
  const [month, setMonth] = useState(0);
  // Long histories can put years of viewing in a single stack. Offer
  // direct access by month without creating thousands of focus targets.
  const months = useMemo(() => {
    const starts = [pile.first];
    if (count > 62)
      for (let i = pile.first + 1; i <= pile.last; i++) {
        const prev = days[i - 1].first,
          day = days[i].first;
        if (prev.year !== day.year || prev.month !== day.month) starts.push(i);
      }
    return starts;
  }, [days, pile, count]);
  const rows = days.slice(months[month], months[month + 1] ?? pile.last + 1);
  const anchor = useRef(trigger);
  const title = pileDates(days, pile, true);
  const end = () => {
    point(undefined);
    close();
    trigger.focus({ preventScroll: true });
  };
  return (
    <Popover.Root
      open
      onOpenChange={(value) => {
        if (!value) {
          point(undefined);
          close();
        }
      }}
    >
      <Popover.Anchor virtualRef={anchor} />
      <Popover.Portal container={trigger.closest("dialog")}>
        <Popover.Content
          className="pile-list"
          side="right"
          align="center"
          collisionBoundary={trigger.closest(".wall-board")}
          collisionPadding={10}
          sideOffset={trigger.classList.contains("growth-cover") ? 36 : 16}
          aria-label={title + "，" + count + " 个观影日"}
          onInteractOutside={(e) => {
            if (trigger.contains(e.target as Node)) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            end();
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement)
              .querySelector<HTMLButtonElement>(".pile-row")
              ?.focus({ preventScroll: true });
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.target instanceof HTMLSelectElement) return;
            const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
            if (!step && e.key !== "Home" && e.key !== "End") return;
            e.preventDefault();
            const list = Array.from(
              e.currentTarget.querySelectorAll<HTMLButtonElement>(".pile-row"),
            );
            const i = list.indexOf(e.target as HTMLButtonElement);
            const next = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : i + step;
            list[next]?.focus();
          }}
        >
          <div className="pile-head">
            <div>
              <strong>{count} 个观影日</strong>
              <time>{title}</time>
            </div>
            <button type="button" aria-label="收起观影日" onClick={end}>
              <X size={16} />
            </button>
          </div>
          {months.length > 1 && (
            <select
              className="pile-month"
              aria-label="查看这叠中的月份"
              value={month}
              onChange={(e) => {
                const i = Number(e.currentTarget.value);
                setMonth(i);
                point(days[months[i]].first.day);
              }}
            >
              {months.map((start, i) => {
                const d = days[start].first;
                return (
                  <option value={i} key={start}>
                    {d.year} 年 {d.month + 1} 月 · {(months[i + 1] ?? pile.last + 1) - start} 天
                  </option>
                );
              })}
            </select>
          )}
          <div key={month} className="pile-days" data-years={years}>
            {rows.map((d) => (
              <button
                type="button"
                className="pile-row"
                key={d.first.day}
                onFocus={() => point(d.first.day)}
                onPointerEnter={() => point(d.first.day)}
                onClick={() => {
                  end();
                  inspect(d.first);
                }}
              >
                <time>{years ? d.first.date.slice(2) : d.first.monthDay}</time>
                <span>
                  <bdi dir="auto">{d.first.title}</bdi>
                  <small>
                    {d.first.weekday} · {d.works.size} {d.standalone ? "个条目" : "部"} ·{" "}
                    {duration(d.seconds)}
                  </small>
                </span>
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export interface Gathering {
  origin: GrowthPlan;
  batch: NonNullable<GrowthPlan["closing"]>;
  posters: Map<string, string | null>;
  target: GrowthCard;
}

// Follow the same curve backwards into this interval's first print. Using
// viewport coordinates keeps each jacket upright, including on the bends.
function travel(
  c: { x: number; y: number; w: number; tilt?: number },
  index: number,
  { origin, target, batch }: Gathering,
) {
  const { canvas, positions, motif, start } = origin;
  const end = positions[batch.first - start];
  const from = positions[index - start].sample.t;
  const until = end.sample.t;
  let path = "M" + c.x + " " + c.y;
  for (let i = motif.route.samples.length - 1; i >= 0; i--) {
    const p = motif.route.samples[i];
    if (p.distance > from * motif.route.length) continue;
    if (p.distance < until * motif.route.length) break;
    path +=
      "L" +
      (canvas.x + (p.x * canvas.w) / 1000).toFixed(1) +
      " " +
      (canvas.y + (p.y * canvas.h) / 600).toFixed(1);
  }
  path += "L" + target.x + " " + target.y;
  return {
    offsetPath: 'path("' + path + '")',
    "--start-size": c.w / 120,
    "--tilt": (c.tilt ?? 0) + "deg",
    "--end-size": Math.min(target.w, target.h / 1.5, c.tilt === undefined ? 7 : 34) / 120,
  } as CSSProperties;
}

export function GatherPrints({
  gather,
  timeline,
  showPosters,
  done,
}: {
  gather: Gathering;
  timeline: Panorama;
  showPosters: boolean;
  done: () => void;
}) {
  const { origin, batch, posters } = gather;
  const first = Math.max(batch.first + 1, batch.from);
  return Array.from({ length: batch.last - first + 1 }, (_, i) => {
    const index = first + i;
    const c = origin.nodes.find((n) => n.index === index)?.cards[0];
    return (
      <span
        key={index}
        data-tick={!c}
        aria-hidden="true"
        className="pile-travel"
        style={travel(c ?? origin.positions[index - origin.start], index, gather)}
        onAnimationEnd={
          i === 0
            ? (e) => {
                if (e.animationName === "pile-in") done();
              }
            : undefined
        }
      >
        {c && (
          <CoverFace
            cover={timeline.titles.get(c.entry.work)!}
            entry={c.entry}
            image={showPosters ? posters.get(c.entry.work) : null}
            visits={0}
          />
        )}
      </span>
    );
  });
}
