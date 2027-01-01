import { useRef, useState } from "react";
import { CalendarRange, Check, ChevronDown, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Popover } from "radix-ui";
import type { RecapPeriod, RecapPeriods } from "./recap";
import "./recap-range.css";

interface Props {
  archive: RecapPeriods;
  current: RecapPeriod;
  activeYear: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  select: (period: RecapPeriod) => void;
  empty: boolean;
}

export function RecapRange({
  archive,
  current,
  activeYear,
  open,
  onOpenChange,
  select,
  empty,
}: Props) {
  const { years, periods, all } = archive;
  const [browsing, setBrowsing] = useState(activeYear);
  const year = years.includes(browsing) ? browsing : activeYear;
  const index = years.indexOf(year);
  const annual = periods.get(String(year))!;
  const page = periods.get("page");
  const selectYear = useRef<HTMLSelectElement>(null);

  function browse(next: number) {
    // Keep focus in the picker when the arrow we just used becomes disabled.
    if (next === 0 || next === years.length - 1) selectYear.current?.focus({ preventScroll: true });
    setBrowsing(years[next]);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setBrowsing(activeYear);
        onOpenChange(next);
      }}
    >
      <Popover.Trigger
        className="recap-period"
        aria-label={"选择回顾年份或月份，当前为" + current.label}
        title="选择回顾年份或月份"
      >
        <CalendarRange size={15} />
        {current.label}
        <ChevronDown size={14} />
      </Popover.Trigger>
      {/* Keep content inside the native modal, above the illustration. */}
      <Popover.Content
        className="recap-range"
        aria-label="选择回顾范围"
        align="start"
        sideOffset={10}
        collisionPadding={18}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {empty && <p role="status">原时段没有开播记录，请选择其他时段。</p>}
        <div className="range-head">
          <button
            aria-label="上一个有记录的年份"
            disabled={!index}
            onClick={() => browse(index - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <label>
            {year} 年 <ChevronDown size={15} />
            <select
              ref={selectYear}
              aria-label="选择年份"
              value={year}
              onChange={(e) => setBrowsing(Number(e.currentTarget.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y} 年
                </option>
              ))}
            </select>
          </label>
          <button
            aria-label="下一个有记录的年份"
            disabled={index === years.length - 1}
            onClick={() => browse(index + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="range-months" role="group" aria-label={year + " 年各月的观影天数"}>
          {Array.from({ length: 12 }, (_, month) => {
            const item = periods.get(year + "/" + month);
            return (
              <button
                key={month}
                aria-label={
                  year +
                  " 年 " +
                  (month + 1) +
                  " 月" +
                  (item ? "，" + item.days + " 个观影日" : "，没有开播记录")
                }
                aria-pressed={current === item}
                disabled={!item}
                onClick={() => item && select(item)}
              >
                {month + 1} 月<small>{item ? item.days + " 天" : "—"}</small>
              </button>
            );
          })}
        </div>
        <button className="range-year" onClick={() => select(annual)}>
          {current === annual ? <Check size={15} /> : <Play size={13} />}
          回顾 {year} 全年 · {annual.days} 天
        </button>
        <div className="range-shortcuts">
          {page && (
            <button onClick={() => select(page)} aria-pressed={page === current}>
              {page.label}
            </button>
          )}
          <button onClick={() => select(all)} aria-pressed={all === current}>
            全部记录 · {all.days} 天
          </button>
        </div>
      </Popover.Content>
    </Popover.Root>
  );
}
