import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Clock3,
  CalendarDays,
  GalleryHorizontalEnd,
  GalleryVerticalEnd,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Frame,
  Pause,
  Play,
  Shuffle,
  Type,
  X,
} from "lucide-react";
import type { DesktopAPI } from "../../shared/types";
import type { WatchRecapData } from "../../shared/watch-recap";
import {
  arrange,
  description,
  dayLabel,
  editions,
  loadChoice,
  recapPeriods,
  saveChoice,
  type Axis,
  type Edition,
  type Moment,
  type RecapPeriod,
} from "./recap";
import { Calendar, DayBook } from "./Diary";
import { MuseumArt } from "./MuseumArt";
import { Panorama } from "./Panorama";
import { panorama, sheetSize } from "./composition";
import { growth, type BoardSize } from "./growth";
import { motifs } from "./motifs";
import { RecapArt } from "./RecapArt";
import { RecapAxis } from "./RecapAxis";
import { RecapRange } from "./RecapRange";
import { usePoster } from "./usePoster";
import { useWallPosters } from "./useWallPosters";
import "./watch-recap.css";
import "./panorama.css";
import "./growth.css";
import "./diary.css";

interface Props {
  data: WatchRecapData;
  watchItem: DesktopAPI["watchItem"];
  onClose: (restoreFocus?: boolean) => void;
}

const modes = [
  {
    id: "panorama",
    name: "按天回顾",
    icon: GalleryHorizontalEnd,
    hint: "海报在观看日期上展开，最后汇成完整轨迹",
  },
  {
    id: "calendar",
    name: "观影日历",
    icon: CalendarDays,
    hint: "选月份和日期，按时段查看播放记录",
  },
  { id: "clock", name: "开播表盘", icon: Clock3, hint: "在 24 小时表盘上比较不同日期的开播时刻" },
  {
    id: "echo",
    name: "同一时刻",
    icon: GalleryVerticalEnd,
    hint: "不同日期，开播时刻相同，精确到分钟",
  },
] as const;
const speeds = [
  { id: "standard", label: "标准", ms: 1800 },
  { id: "quick", label: "快速", ms: 950 },
  { id: "gentle", label: "舒缓", ms: 3200 },
] as const;
const formats = [
  { id: "poster", name: "海报", icon: ImageIcon },
  { id: "type", name: "片名", icon: Type },
] as const;

export default function WatchRecap({ data, watchItem, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnControl = useRef<string | null>(null);
  // Covers are mounted after the board is measured. A ref also covers that delayed mount.
  const refocus = useCallback((node: HTMLElement | null) => {
    if (node && returnControl.current && node.dataset.return === returnControl.current) {
      returnControl.current = null;
      node.focus({ preventScroll: true });
    }
  }, []);
  const archive = useMemo(() => recapPeriods(data), [data]);
  const [periodId, setPeriodId] = useState(archive.initial?.id);
  const requested = periodId ? archive.periods.get(periodId) : undefined;
  const period = requested ?? archive.all;
  const [rangeOpen, setRangeOpen] = useState(!requested);
  const reel = useMemo(() => arrange(archive.dates, period), [archive, period]);
  const annual = period.month === undefined ? period.year : undefined;
  const timeline = useMemo(() => panorama(reel.date, annual), [reel.date, annual]);
  const { days, covers: titles, byDate } = timeline;
  const end = days.length;
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [edition, setEdition] = useState<Edition>(() =>
    loadChoice(
      "edition",
      editions.map((e) => e.id),
    ),
  );
  const [preference, setFormat] = useState(() =>
    loadChoice(
      "format",
      formats.map((f) => f.id),
    ),
  );
  const format = reel.hasPosters ? preference : "type";
  const direct = data.daySelected && !!requested && end === 1;
  const [axis, setAxis] = useState<Axis>(direct ? "day" : "panorama");
  const [speed, setSpeed] = useState(() =>
    loadChoice(
      "speed",
      speeds.map((s) => s.id),
    ),
  );
  const pace = speeds.find((s) => s.id === speed)!.ms;

  // Keep navigation anchors as dates, not row offsets. A live refresh can insert older days.
  const [cursor, setCursor] = useState<number | null>(
    reduced || !requested ? null : days[0].first.day,
  );
  const [gridDate, setGridDate] = useState(timeline.last.day);
  const [sheet, setSheet] = useState(0);
  const [boardSize, setBoardSize] = useState<BoardSize>({ w: 0, h: 0 });
  const [anchor, setAnchor] = useState<number | null>(null);
  const [dialDate, setDialDate] = useState<number | null>(null);
  const [collection, setCollection] = useState(false);
  const [variation, setVariation] = useState(0);
  // Fix the hold duration when a page lands. Changing speed applies to the next day.
  const [pageHold, setPageHold] = useState(0);
  const resting = pageHold > 0;
  const [filled, setFilled] = useState(false);
  const [instant, setInstant] = useState(false);
  const [viewArt, setViewArt] = useState(false);
  const [selected, setSelected] = useState(reel.date[0]);
  const [origin, setOrigin] = useState<{ mode: Exclude<Axis, "day">; scene: Moment }>({
    mode: "panorama",
    scene: selected,
  });
  const [playing, setPlaying] = useState(!reduced && !direct && !!requested);
  const [opening, setOpening] = useState(false);
  const pendingOpen = useRef<string | undefined>(undefined);
  const [error, setError] = useState("");
  const [broken, setBroken] = useState("");
  // A refresh can remove the last start in the selected month. Stop and let
  // the viewer pick a range before continuing into unrelated dates.
  if (periodId && !requested) {
    setPeriodId(undefined);
    setRangeOpen(true);
    setPlaying(false);
    setPageHold(0);
    setCursor(null);
    setAnchor(null);
    setAxis("panorama");
    setCollection(false);
    setViewArt(false);
    setDialDate(null);
  }
  const mode = axis === "echo" && !reel.echo.length ? "clock" : axis;
  const wide = mode === "panorama";
  const grid = mode === "calendar";
  const inDay = mode === "day";
  const complete = cursor === null;
  const frame = complete ? end : timeline.closestDay(cursor);
  const dialIndex =
    timeline.calendar && dialDate !== null && !collection
      ? timeline.closestDay(dialDate)
      : undefined;
  const dialMonth =
    dialIndex !== undefined ? timeline.calendar?.[days[dialIndex].first.month] : undefined;
  const dial = dialMonth?.days.length ? dialMonth : undefined;
  const gridIndex = timeline.closestDay(gridDate);
  const selectedDay = timeline.closestDay(selected.day);
  const list = inDay ? days[selectedDay].entries : mode === "echo" ? reel.echo : reel.clock;
  // Library refreshes can replace an orphan's item ID with its series ID.
  // Prefer the same start, then the nearest remaining record on this viewing day.
  const index = useMemo(() => {
    if (wide || grid) return 0;
    const hit = list.findIndex((m) => m.key === selected.key);
    if (hit >= 0) return hit;
    return list.reduce(
      (best, m, i) =>
        Math.abs(m.at - selected.at) < Math.abs(list[best].at - selected.at) ? i : best,
      0,
    );
  }, [wide, grid, list, selected]);
  const compose = useMemo(
    () =>
      wide && !collection && boardSize.w && boardSize.h
        ? growth(timeline, boardSize, edition, variation, format === "type", dial)
        : null,
    [wide, collection, timeline, boardSize, edition, variation, format, dial],
  );
  const plan = useMemo(
    () => compose?.(frame, dial ? dialDate : anchor, resting) ?? null,
    [compose, frame, dial, dialDate, anchor, resting],
  );
  const pageTurn = frame === plan?.pageEnd && frame + 1 < end;
  const interval = wide ? pageHold || pace : 4800;
  const current = wide
    ? days[plan?.selected ?? dialIndex ?? Math.min(frame, end - 1)].first
    : grid
      ? days[gridIndex].first
      : list[index];
  const at = byDate.get(current.day)!;
  const page = Math.min(sheet, Math.ceil(titles.length / sheetSize) - 1);
  const covers = useMemo(() => {
    if (grid) return timeline.onDay(gridIndex);
    if (!wide) return [];
    return collection
      ? titles.slice(page * sheetSize, (page + 1) * sheetSize)
      : (plan?.covers ?? []);
  }, [grid, gridIndex, wide, collection, titles, timeline, plan, page]);
  const showPosters = format === "poster" && !viewArt;
  const wall = useWallPosters(
    watchItem,
    data.scope,
    covers,
    (wide || grid) && showPosters,
    wide && !collection && !complete && !dial,
  );
  const partner = (mode === "echo" ? reel.sameMinute : reel.anotherDay).get(current.key);
  const poster = usePoster(watchItem, data.scope, current, !wide && !grid && showPosters);
  const dates = timeline.titles.get(current.work)!.visits;
  const visitIndex = dates.indexOf(at);
  const image = poster && broken !== current.key ? poster.src : undefined;
  const loading = poster === undefined;
  const length = Array.from(current.title).length;
  const vertical =
    edition === "scroll" &&
    length <= 10 &&
    /^[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}！？、。，・「」]+$/u.test(
      current.title,
    );

  useEffect(() => {
    const scope = data.scope;
    const itemId = current.work;
    return () => {
      const requestId = pendingOpen.current;
      if (!scope || !requestId) return;
      pendingOpen.current = undefined;
      void watchItem({ action: "cancel", scope, itemId, requestId }).catch(() => {});
    };
  }, [current.work, data.scope, watchItem, viewArt, mode]);
  // Establish native dialog focus before the empty-period picker installs
  // its outside-focus listener. Otherwise showModal can dismiss it on open.
  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    modal.focus({ preventScroll: true });
    return () => modal.close();
  }, []);
  useEffect(() => {
    const pause = () => setPlaying(false);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      pause();
      setReduced(motion.matches);
    };
    motion.addEventListener("change", updateMotion);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", pause);
    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", pause);
      motion.removeEventListener("change", updateMotion);
    };
  }, []);

  useEffect(() => {
    // A view change can remove its trigger. At the first/last month Chromium
    // can also keep focus on a newly disabled arrow until after this effect.
    const modal = dialog.current;
    if (playing || !document.hasFocus() || !modal?.open) return;
    const target = document.activeElement;
    if (target && modal.contains(target) && !target.matches(":disabled")) return;
    const active = modal.querySelector<HTMLElement>(
      ".book-entry[aria-current], .calendar-grid [aria-current], .recap-axis",
    );
    (active ?? modal).focus({ preventScroll: true });
  }, [mode, viewArt, at, complete, playing, collection, dial]);

  useEffect(() => {
    if (!playing || viewArt || grid) return;
    const timer = window.setTimeout(() => {
      if (wide) {
        setInstant(false);
        // Let the last group land and hold the whole picture before turning.
        if (pageTurn && !resting) {
          setPageHold(Math.min(1900, interval + 150));
          return;
        }
        setPageHold(0);
        setCursor(days[frame + 1]?.first.day ?? null);
        if (frame + 1 >= end) setPlaying(false);
      } else if (list[index + 1]) {
        setSelected(list[index + 1]);
        if (index + 2 === list.length) setPlaying(false);
      } else setPlaying(false);
    }, interval);
    return () => window.clearTimeout(timer);
  }, [playing, viewArt, grid, wide, days, frame, end, interval, list, index, pageTurn, resting]);

  function pause() {
    setPlaying(false);
  }
  function choosePeriod(next: RecapPeriod) {
    const first = archive.dates[next.first];
    setRangeOpen(false);
    returnControl.current = null;
    if (next === requested) setVariation((v) => 1 - v);
    setPeriodId(next.id);
    setPageHold(0);
    setCursor(reduced ? null : first.day);
    setGridDate(first.day);
    setSelected(first);
    setCollection(false);
    setSheet(0);
    setAnchor(null);
    setDialDate(null);
    setInstant(false);
    setError("");
    setPlaying(!reduced);
  }
  function choose(m: Moment) {
    pause();
    setError("");
    setSelected(m);
  }
  function seek(to: number, immediate = false) {
    pause();
    setPageHold(0);
    setCollection(false);
    setDialDate(null);
    setInstant(immediate);
    setAnchor(null);
    returnControl.current = null;
    setSheet(0);
    setCursor(to >= end ? null : days[Math.max(0, to)].first.day);
  }
  function toggleDial() {
    pause();
    returnControl.current = null;
    setInstant(false);
    setDialDate(dial ? null : current.day);
  }
  function selectMonth(month: number) {
    const bucket = timeline.calendar?.[month];
    if (bucket?.days.length) setDialDate(days[bucket.days[0]].first.day);
  }
  function toggleCollection() {
    pause();
    returnControl.current = null;
    setInstant(false);
    setCollection(!collection);
  }
  function selectGrid(i: number) {
    if (days[i]) setGridDate(days[i].first.day);
  }
  function enterCalendar(i: number) {
    pause();
    if (wide) returnControl.current = document.activeElement?.getAttribute("data-return") ?? null;
    selectGrid(i);
    setAxis("calendar");
  }
  function inspect(m: Moment) {
    if (wide) returnControl.current = document.activeElement?.getAttribute("data-return") ?? null;
    if (mode !== "day") setOrigin({ mode, scene: current });
    choose(m);
    setAxis("day");
  }
  function back() {
    pause();
    setError("");
    if (viewArt) {
      setViewArt(false);
      return;
    }
    if (inDay) {
      setAxis(origin.mode);
      setSelected(origin.scene);
    } else if (grid) setAxis("panorama");
    else if (wide && collection) toggleCollection();
    else if (wide && dial) toggleDial();
    else if (filled) setFilled(false);
    else onClose();
  }
  // A second native dialog cancel can be non-cancelable. Handle a key press
  // once, even in the gap while the previous view's focus is being restored.
  const escape = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.isComposing || e.defaultPrevented || !dialog.current?.open) return;
    e.preventDefault();
    if (!e.repeat) back();
  });
  useEffect(() => {
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  function step(to: number) {
    if (wide && dial) {
      const next = timeline.activeMonths[to];
      if (next) selectMonth(next.month);
    } else if (wide) seek(to);
    else if (grid) selectGrid(to);
    else if (list[to]) choose(list[to]);
  }
  function changeAxis(next: Exclude<Axis, "day">) {
    if (next === mode) {
      if (wide && collection) toggleCollection();
      else if (wide && dial) toggleDial();
      return;
    }
    if (next === "calendar") {
      enterCalendar(at);
      return;
    }
    if (next === "echo" && !reel.sameMinute.has(current.key)) {
      choose(
        reel.echo.reduce((best, m) =>
          Math.abs(m.at - current.at) < Math.abs(best.at - current.at) ? m : best,
        ),
      );
    } else choose(current);
    setAxis(next);
  }
  function replay(from = 0) {
    returnControl.current = null;
    if (complete && !from && wide && !dial && !collection) setVariation((v) => 1 - v);
    setPageHold(0);
    setCollection(false);
    setDialDate(null);
    setAnchor(null);
    setInstant(false);
    setSheet(0);
    setCursor(days[from].first.day);
    setAxis("panorama");
    setPlaying(true);
  }
  function play() {
    if (wide && dial) return replay(dial.days[0]);
    if (wide && complete) return replay();
    if (wide && collection) {
      setCollection(false);
      setDialDate(null);
    }
    if (!wide && !playing && index === list.length - 1) choose(list[0]);
    setError("");
    setPlaying(!playing);
  }
  function anotherDate(direction: number) {
    const day = days[dates[visitIndex + direction]];
    if (!day) return null;
    const m = day.works.get(current.work)!;
    const prev = direction < 0;
    return (
      <button
        title={(prev ? "上一次观看日期" : "下一次观看日期") + " · " + m.date}
        onClick={() => choose(m)}
      >
        {prev && <ChevronLeft size={14} />}
        {m.year === current.year ? m.monthDay : m.date}
        {!prev && <ChevronRight size={14} />}
      </button>
    );
  }
  async function details() {
    if (!data.scope || !current.linked || opening) return;
    setPlaying(false);
    setError("");
    setOpening(true);
    const requestId = crypto.randomUUID();
    pendingOpen.current = requestId;
    try {
      const result = await watchItem({
        action: "open",
        scope: data.scope,
        itemId: current.work,
        requestId,
      });
      if (pendingOpen.current !== requestId) return;
      if (result.status === "opened") onClose(false);
      else if (result.status === "missing") setError("Jellyfin 中已找不到这部作品。");
      else if (result.status === "session") setError("请确认当前 Jellyfin 登录。");
      else setError("暂时无法打开详情，请稍后再试。");
    } catch {
      if (pendingOpen.current === requestId) setError("暂时无法打开详情，请稍后再试。");
    } finally {
      if (pendingOpen.current === requestId) pendingOpen.current = undefined;
      setOpening(false);
    }
  }

  const browsingMonths = wide && !!dial;
  const position = browsingMonths
    ? timeline.monthFor(at)
    : wide
      ? complete && plan
        ? plan.last + 1
        : frame
      : grid
        ? gridIndex
        : index;
  const finished = browsingMonths
    ? position === timeline.activeMonths.length - 1
    : wide
      ? complete
      : index === list.length - 1;
  const playName = browsingMonths
    ? "从这个月开始回顾"
    : playing
      ? "暂停回顾"
      : finished
        ? "从头播放"
        : "播放回顾";
  const canPlay = !grid && (wide || list.length > 1);
  const label = browsingMonths ? "个有记录的月份" : wide ? "个观影日" : "条记录";
  const previous = modes.find((item) => item.id === origin.mode)!.name;
  const picking = wide && !viewArt;
  const summary = [
    !picking && period.label,
    data.filter,
    end + " 天",
    titles.length + (timeline.hasStandalone ? " 个条目" : " 部"),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <dialog
      ref={dialog}
      className="watch-recap"
      data-edition={edition}
      data-axis={mode}
      data-filled={filled}
      data-quick={speed === "quick"}
      style={{ "--page-hold": pageHold + "ms" } as CSSProperties}
      data-growth={wide && !collection && !viewArt}
      aria-label="观影回顾"
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
      onKeyDown={(e) => {
        if (e.key === "Tab") pause();
        if (viewArt || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLSelectElement)
          return;
        const move = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        if (move) {
          e.preventDefault();
          if (e.shiftKey && !browsingMonths && (inDay || wide || grid)) {
            const month = timeline.activeMonths[timeline.monthFor(at) + move];
            if (month) {
              const next = month.days[0];
              if (inDay) choose(days[next].first);
              else step(next);
            }
            return;
          }
          if (inDay) {
            if (days[at + move]) choose(days[at + move].first);
          } else step(position + move);
        }
        if ((e.key === "Home" || e.key === "End") && !grid) {
          e.preventDefault();
          step(
            e.key === "Home"
              ? 0
              : (browsingMonths ? timeline.activeMonths.length : wide ? end : list.length) - 1,
          );
        }
        if (inDay && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          e.preventDefault();
          step(index + (e.key === "ArrowUp" ? -1 : 1));
        }
        if (e.key === " " && !(e.target instanceof HTMLButtonElement) && canPlay) {
          e.preventDefault();
          play();
        }
      }}
    >
      <header className="recap-head">
        <div className="recap-identity">
          {inDay && !viewArt ? (
            <button className="diary-return" title={"返回" + previous + " (Esc)"} onClick={back}>
              <ArrowLeft size={16} />
              返回{previous}
            </button>
          ) : (
            <div className="recap-heading">
              <strong>{viewArt ? "赏画" : "观影回顾"}</strong>
              {picking && (
                <RecapRange
                  archive={archive}
                  current={period}
                  activeYear={current.year}
                  open={rangeOpen}
                  onOpenChange={(open) => {
                    if (open) pause();
                    else if (!requested) setPeriodId(archive.all.id);
                    setRangeOpen(open);
                  }}
                  select={choosePeriod}
                  empty={!requested}
                />
              )}
            </div>
          )}
          <span title={summary}>{summary}</span>
        </div>
        {!viewArt &&
          (inDay ? (
            <div className="diary-date">
              <button
                disabled={!at}
                title="上一个观影日 (←)"
                aria-label="上一个观影日"
                onClick={() => choose(days[at - 1].first)}
              >
                <ChevronLeft size={17} />
              </button>
              <strong>
                {dayLabel(current)}　{current.weekday}
              </strong>
              <button
                disabled={at === end - 1}
                title="下一个观影日 (→)"
                aria-label="下一个观影日"
                onClick={() => choose(days[at + 1].first)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          ) : (
            <div className="recap-group" role="group" aria-label="时间轴">
              {modes.map(({ id, name, icon: Icon, hint }) => {
                if (id === "echo" && !reel.echo.length) return null;
                return (
                  <button
                    key={id}
                    aria-pressed={id === mode}
                    title={hint}
                    onClick={() => changeAxis(id)}
                  >
                    <Icon size={15} />
                    {name}
                  </button>
                );
              })}
            </div>
          ))}
        <div className="recap-tools">
          {!viewArt && (
            <div className="recap-group" role="group" aria-label="作品呈现">
              {formats.map(({ id, name, icon: Icon }) => (
                <button
                  key={id}
                  disabled={id === "poster" && !reel.hasPosters}
                  title={
                    id === "type"
                      ? "纯片名，不请求海报"
                      : !data.scope
                        ? "请先登录当前 Jellyfin 服务"
                        : !reel.hasPosters
                          ? "当前范围没有匹配到可用的 Jellyfin 条目"
                          : "仅按需读取画面中的海报"
                  }
                  aria-pressed={id === format}
                  onClick={() => {
                    setFormat(id);
                    saveChoice("format", id);
                  }}
                >
                  <Icon size={15} />
                  {name}
                </button>
              ))}
            </div>
          )}
          <button
            className="recap-expand"
            aria-label={filled ? "还原回顾窗口" : "铺满窗口"}
            title={filled ? "还原回顾窗口" : "铺满窗口"}
            onClick={() => setFilled(!filled)}
          >
            {filled ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
          <button
            className="recap-close"
            onClick={() => (viewArt ? setViewArt(false) : onClose())}
            aria-label={viewArt ? "返回回顾" : "关闭回顾"}
            title={viewArt ? "返回回顾 (Esc)" : "关闭回顾"}
          >
            <X size={19} />
          </button>
        </div>
      </header>

      <div className="recap-stage">
        <RecapArt key={edition} edition={edition} />

        <MuseumArt
          key={"museum/" + edition}
          edition={edition}
          full={viewArt}
          progress={wide && (complete || collection) ? 1 : timeline.position(at)}
          back={() => setViewArt(false)}
        />
        {!viewArt &&
          (wide ? (
            <Panorama
              timeline={timeline}
              frame={frame}
              size={boardSize}
              resize={setBoardSize}
              plan={plan}
              collection={collection}
              toggleCollection={toggleCollection}
              turnTo={dial ? setDialDate : setAnchor}
              toggleDial={toggleDial}
              selectMonth={selectMonth}
              instant={reduced || instant}
              playing={playing}
              edition={edition}
              covers={covers}
              posters={wall}
              showPosters={showPosters}
              page={page}
              turnPage={setSheet}
              seek={seek}
              inspect={inspect}
              openCalendar={enterCalendar}
              pause={pause}
              replay={replay}
              refocus={refocus}
            />
          ) : grid ? (
            <Calendar
              timeline={timeline}
              active={gridIndex}
              select={selectGrid}
              open={inspect}
              start={() => replay(gridIndex)}
              covers={covers}
              posters={wall}
              showPosters={showPosters}
            />
          ) : (
            <>
              {inDay ? (
                <DayBook
                  day={days[at]}
                  current={current}
                  pick={choose}
                  scroll={edition === "scroll"}
                />
              ) : (
                <section className="recap-chronology" aria-label="开播时间">
                  <RecapAxis
                    mode={mode}
                    scroll={edition === "scroll"}
                    list={list}
                    date={reel.date}
                    index={index}
                    select={step}
                  />
                  <div className="recap-link-slot">
                    {partner && (
                      <button
                        key={partner.key}
                        className="recap-link"
                        title={partner.date + " " + partner.time + "　" + partner.title}
                        onClick={() => choose(partner)}
                      >
                        <span>
                          {mode === "echo" ? "同一时刻" : "这部作品还在这天看过"} · 相隔{" "}
                          {Math.abs(partner.day - current.day)} 天
                        </span>
                        <span>
                          {partner.date}
                          {" · "}
                          {mode === "echo" ? <bdi>{partner.title}</bdi> : partner.time}
                          <ArrowRight size={15} />
                        </span>
                      </button>
                    )}
                  </div>
                </section>
              )}
              <section className="recap-work" aria-label="当前作品">
                <div
                  className="recap-folio"
                  key={`${edition}/${current.work}/${format}`}
                  aria-busy={loading}
                  data-has-poster={!!image || loading}
                  data-vertical={!image && !loading && vertical}
                >
                  {loading && <div className="recap-poster recap-matte" aria-hidden="true" />}
                  {image && (
                    <img
                      src={image}
                      alt=""
                      className="recap-poster"
                      draggable={false}
                      onError={() => setBroken(current.key)}
                    />
                  )}
                  <h2
                    className="recap-title"
                    title={current.title}
                    data-size={length > 36 ? "long" : length > 16 ? "medium" : "short"}
                  >
                    <bdi dir="auto">{current.title}</bdi>
                  </h2>
                  <div className="recap-meta">
                    {description(current)}
                    {poster?.season && image && <span> · 季海报</span>}
                  </div>
                </div>

                {inDay && dates.length > 1 && (
                  <div className="diary-related" aria-label="这部作品的其他观看日期">
                    {anotherDate(-1)}
                    <label className="diary-dates" title="查看这部作品在所选范围内的全部观看日期">
                      看过 {dates.length} 天 <ChevronDown size={14} />
                      <select
                        aria-label={"跳到《" + current.title + "》的观看日期"}
                        value={at}
                        onChange={(e) =>
                          choose(days[Number(e.currentTarget.value)].works.get(current.work)!)
                        }
                      >
                        {dates.map((d) => {
                          const m = days[d].works.get(current.work)!;
                          return (
                            <option key={m.day} value={d}>
                              {m.date}　{m.weekday}　{m.time}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    {anotherDate(1)}
                  </div>
                )}
                <div className="diary-actions">
                  {!inDay && (
                    <button className="recap-details" onClick={() => inspect(current)}>
                      查看这一天
                      <ArrowRight size={14} />
                    </button>
                  )}
                  {current.linked && (
                    <button
                      className="recap-details"
                      disabled={opening}
                      onClick={() => void details()}
                    >
                      {opening ? "正在打开" : "Jellyfin 详情"}
                      <ArrowUpRight size={14} />
                    </button>
                  )}
                </div>
                {error && (
                  <div role="status" className="recap-error">
                    {error}
                  </div>
                )}
              </section>
              <span className="recap-sr" aria-live={playing ? "off" : "polite"} aria-atomic="true">
                {current.date} {current.time}，{current.title}，{description(current)}
              </span>
            </>
          ))}
      </div>

      <footer className="recap-foot">
        <div className="recap-editions" role="group" aria-label="选择回顾风格">
          {editions.map(({ id, name, cue }) => (
            <button
              key={id}
              aria-pressed={edition === id}
              title={cue}
              onClick={() => {
                setEdition(id);
                saveChoice("edition", id);
              }}
            >
              <span data-swatch={id} aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
        <button
          className="recap-appreciate"
          aria-pressed={viewArt}
          title={viewArt ? "返回原来的观看位置" : "暂时收起作品，欣赏馆藏原作"}
          onClick={() => {
            setPlaying(false);
            setViewArt(!viewArt);
          }}
        >
          <Frame size={16} />
          {viewArt ? "回顾" : "赏画"}
        </button>

        {picking && !collection && (
          <button
            className="recap-motif"
            aria-label={"换构图，当前为" + motifs[edition][variation].name}
            title={"换构图 · " + motifs[edition][1 - variation].name}
            onClick={() => {
              setPageHold(0);
              setVariation(1 - variation);
            }}
          >
            <Shuffle size={15} />
            <span>换构图</span>
            {motifs[edition][variation].name}
          </button>
        )}

        {!viewArt &&
          (grid ? (
            <button className="diary-return" onClick={back}>
              <ArrowLeft size={15} />
              返回按天回顾
            </button>
          ) : (
            <div className="recap-transport">
              {wide ? (
                <label className="recap-speed" title="自动回顾速度">
                  <select
                    aria-label="按天回顾的播放速度"
                    value={speed}
                    onChange={(e) => {
                      const next = speeds.find((s) => s.id === e.currentTarget.value)!;
                      setSpeed(next.id);
                      saveChoice("speed", next.id);
                    }}
                  >
                    {speeds.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="recap-count">
                  {index + 1} <span>/ {list.length} 条</span>
                </span>
              )}
              <button
                onClick={() => step(position - 1)}
                disabled={!position}
                aria-label={"上一" + label}
                title={"上一" + label + (inDay ? " (↑)" : " (←)")}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="recap-play"
                disabled={!canPlay}
                onClick={play}
                aria-label={playName}
                title={playName}
              >
                {playing ? (
                  <Pause size={15} fill="currentColor" />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
              </button>
              <button
                onClick={() => step(position + 1)}
                disabled={finished}
                aria-label={wide && !dial && frame === end - 1 ? "查看完整轨迹" : "下一" + label}
                title={
                  wide && !dial && frame === end - 1
                    ? "查看完整轨迹 (→)"
                    : "下一" + label + (inDay ? " (↓)" : " (→)")
                }
              >
                <ChevronRight size={18} />
              </button>
            </div>
          ))}
      </footer>
    </dialog>
  );
}
