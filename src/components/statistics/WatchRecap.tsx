import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CalendarDays,
  GalleryVerticalEnd,
  Image as ImageIcon,
  Pause,
  Play,
  Type,
  X,
} from "lucide-react";
import type { DesktopAPI } from "../../shared/types";
import type { WatchRecapData } from "../../shared/watch-recap";
import {
  arrange,
  description,
  editions,
  loadChoice,
  saveChoice,
  type Axis,
  type Edition,
} from "./recap";
import { RecapArt } from "./RecapArt";
import { RecapAxis } from "./RecapAxis";
import { usePoster } from "./usePoster";
import "./watch-recap.css";

interface Props {
  data: WatchRecapData;
  watchItem: DesktopAPI["watchItem"];
  onClose: (restoreFocus?: boolean) => void;
}

const modes = [
  { id: "date", name: "按日期", icon: CalendarDays, hint: "沿日期线回看每场开播" },
  { id: "clock", name: "折成一天", icon: Clock3, hint: "把不同日期的开播放在同一张 24 小时表盘上" },
  {
    id: "echo",
    name: "同一刻",
    icon: GalleryVerticalEnd,
    hint: "不同日期，开播时刻相同，精确到分钟",
  },
] as const;
const formats = [
  { id: "poster", name: "海报", icon: ImageIcon },
  { id: "type", name: "片名", icon: Type },
] as const;

export default function WatchRecap({ data, watchItem, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const reel = useMemo(() => arrange(data.scenes), [data.scenes]);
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
  const [axis, setAxis] = useState<Axis>("date");
  const [selected, setSelected] = useState(reel.date[0].key);
  const [playing, setPlaying] = useState(false);
  const [opening, setOpening] = useState(false);
  const pendingOpen = useRef<string | undefined>(undefined);
  const [error, setError] = useState("");
  const [broken, setBroken] = useState("");
  const mode = axis === "echo" && !reel.echo.length ? "date" : axis;
  const list = reel[mode];
  const index = Math.max(
    0,
    list.findIndex((m) => m.key === selected),
  );
  const current = list[index];
  const partner = (mode === "echo" ? reel.sameMinute : reel.anotherDay).get(current.key);
  const poster = usePoster(watchItem, data.scope, current, format === "poster");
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
  }, [current.work, data.scope, watchItem]);
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    modal.focus({ preventScroll: true });
    const pause = () => setPlaying(false);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", pause);
    return () => {
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", pause);
      modal.close();
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      const next = list[index + 1];
      if (next) setSelected(next.key);
      else setPlaying(false);
    }, 4800);
    return () => window.clearTimeout(timer);
  }, [playing, list, index]);

  function pick(key: string) {
    setPlaying(false);
    setError("");
    setSelected(key);
  }
  function step(to: number) {
    if (list[to]) pick(list[to].key);
  }
  function changeAxis(next: Axis) {
    if (next === "echo" && !reel.sameMinute.has(current.key)) {
      const nearest = reel.echo.reduce((best, m) =>
        Math.abs(m.at - current.at) < Math.abs(best.at - current.at) ? m : best,
      );
      pick(nearest.key);
    } else pick(current.key);
    setAxis(next);
  }
  function play() {
    if (!playing && index === list.length - 1) pick(list[0].key);
    setError("");
    setPlaying(!playing);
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

  const playName = playing ? "暂停回顾" : index === list.length - 1 ? "从头自动翻页" : "自动翻页";
  return (
    <dialog
      ref={dialog}
      className="watch-recap"
      data-edition={edition}
      data-axis={mode}
      aria-label="观影回顾"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(index + (e.key === "ArrowLeft" ? -1 : 1));
        }
        if (e.key === " " && !(e.target instanceof HTMLButtonElement) && list.length > 1) {
          e.preventDefault();
          play();
        }
      }}
    >
      <header className="recap-head">
        <div className="recap-identity">
          <strong>观影回顾</strong>
          <span title={data.period}>
            {data.period}　{reel.days} 天 · {reel.works} 部
          </span>
        </div>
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
        <div className="recap-tools">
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
                        : "仅按需读取当前作品的海报"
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
          <button
            className="recap-close"
            onClick={() => onClose()}
            aria-label="关闭回顾"
            title="关闭回顾 (Esc)"
          >
            <X size={19} />
          </button>
        </div>
      </header>

      <div className="recap-stage">
        <RecapArt key={edition} edition={edition} />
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
                title={`${partner.date} ${partner.time}　${partner.title}`}
                onClick={() => pick(partner.key)}
              >
                <span>
                  {mode === "echo" ? "同一刻" : "再相逢"} · 相隔{" "}
                  {Math.abs(partner.day - current.day)} 天
                </span>
                <span>
                  {partner.date}　{mode === "echo" ? <bdi>{partner.title}</bdi> : partner.time}
                  <ArrowRight size={15} />
                </span>
              </button>
            )}
          </div>
        </section>

        <section className="recap-work" aria-label="当前作品">
          <div
            className="recap-folio"
            key={`${edition}/${current.key}/${format}`}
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
          {current.linked && (
            <button className="recap-details" disabled={opening} onClick={() => void details()}>
              {opening ? "正在打开" : "Jellyfin 详情"}
              <ArrowUpRight size={14} />
            </button>
          )}
          {error && (
            <div role="status" className="recap-error">
              {error}
            </div>
          )}
        </section>
        <span className="recap-sr" aria-live={playing ? "off" : "polite"} aria-atomic="true">
          {current.date} {current.time}，{current.title}，{description(current)}
        </span>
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
        <div className="recap-transport">
          <span className="recap-count">
            {index + 1} <span>/ {list.length}</span>
          </span>
          <button
            onClick={() => step(index - 1)}
            disabled={!index}
            aria-label="上一幕"
            title="上一幕 (←)"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="recap-play"
            disabled={list.length < 2}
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
            onClick={() => step(index + 1)}
            disabled={index === list.length - 1}
            aria-label="下一幕"
            title="下一幕 (→)"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </footer>
    </dialog>
  );
}
