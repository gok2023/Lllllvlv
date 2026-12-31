import { useAppTranslation } from "../../i18n";
import { serverLabel } from "../../shared/servers";
import { Slider } from "../ui/slider";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { useRuntime } from "../../runtime/context";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Tabs } from "radix-ui";
import { Input } from "../ui/input";
import { MpvPanel } from "./MpvPanel";
import {
  AlertCircle,
  LocateFixed,
  ListVideo,
  LoaderCircle,
  Pause,
  Play,
  SlidersHorizontal,
  SkipBack,
  SkipForward,
  Square,
  X,
} from "lucide-react";
import type { AppState } from "../../shared/types";
import { localizeError } from "../../shared/i18n";
import { formatTime, type RunAction } from "../../ui";
import { ServerIcon } from "../shared/IntegrationIcon";
import { PopupSurface } from "../shared/PopupSurface";

function Preview({ file, index, seconds }: { file: string; index: number; seconds?: number }) {
  const { api } = useRuntime();
  const [url, setUrl] = useState<string | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const timeline = seconds !== undefined;
  useEffect(() => {
    let live = true;
    let pending: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      pending = setTimeout(
        () => {
          void api
            .playbackStill?.(file, index, seconds)
            .then((image) => {
              if (live) setUrl(image);
            })
            .catch(() => {});
        },
        timeline ? 180 : 260,
      );
    };
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(pending);
      if (entry.isIntersecting) {
        load();
        observer.disconnect();
      }
    });
    if (ref.current) observer.observe(ref.current);
    return () => {
      live = false;
      observer.disconnect();
      clearTimeout(pending);
    };
  }, [api, file, index, seconds, timeline]);
  return (
    <span
      ref={ref}
      className={
        timeline
          ? "pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2 overflow-hidden rounded-md bg-popover shadow-lg"
          : "block h-10 w-16 shrink-0 overflow-hidden rounded-md bg-muted"
      }
    >
      {url && (
        <img className={timeline ? "w-40 max-w-none" : "size-full object-cover"} src={url} alt="" />
      )}
      {timeline && (
        <span className="block px-2 py-1 text-center text-xs tabular-nums">
          {formatTime(seconds)}
        </span>
      )}
    </span>
  );
}

export function PlaybackPanel({
  state,
  run,
  error,
}: {
  state: AppState;
  run: RunAction;
  error: string;
}) {
  const { t } = useAppTranslation();
  const [seekPosition, setSeekPosition] = useState<number | null>(null);
  const playback = state.playback;
  const [point, updatePoint] = useState<{ file?: string; value: number } | null>(null);
  const setHover = (value: number | null) =>
    updatePoint(value === null ? null : { file: playback.mpvFile, value });
  const hover = point && point.file === playback.mpvFile ? point.value : null;
  const server = state.settings.servers.find(
    (server) => server.id === state.playbackSource?.serverId,
  );
  const playable = playback.status === "playing" || playback.status === "paused";
  const problem = error || playback.error || playback.syncError;
  return (
    <PopupSurface className="overflow-y-auto bg-card">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b py-3 pr-4 pl-5 [&>h1]:flex [&>h1]:items-center [&>h1]:gap-2.5 [&>h1]:text-[15px]">
        <h1>
          <ListVideo size={18} />
          {t("playbackInfo")}
        </h1>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("closePlayback")}
          onClick={() => void run("close-popup", (desktop) => desktop.hidePlaybackPopup())}
        >
          <X size={17} />
        </Button>
      </header>
      {problem && (
        <div
          className="flex gap-2.5 border-b px-5 py-3.5 text-destructive [&_p]:text-xs [&_p]:text-inherit [&_p]:wrap-anywhere [&_button]:mt-1 [&_button]:text-xs"
          role="alert"
        >
          <AlertCircle size={17} />
          <div>
            <p>{localizeError(state.locale, problem)}</p>
            <Button
              variant="link"
              onClick={() =>
                void run("settings", (desktop) => desktop.showPage("settings", "players"))
              }
            >
              {t("checkSettings")}
            </Button>
          </div>
        </div>
      )}
      {playback.queue.length || playback.status === "preparing" ? (
        <>
          <section className="shrink-0 px-5 py-4 [&>p]:mt-1.5 [&>p]:text-xs">
            <div className="flex items-start justify-between gap-3">
              <h2 className="line-clamp-2 min-w-0 flex-1 wrap-anywhere" title={playback.title}>
                {playback.title ?? t("preparing")}
              </h2>
              {server && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mt-1.5 shrink-0"
                  aria-label={t("openPlayingItem")}
                  title={`${t("openPlayingItem")} · ${serverLabel(server)}`}
                  onClick={() => void run("playing-item", (desktop) => desktop.openPlaybackItem())}
                >
                  <ServerIcon providerId={server.providerId} className="size-6" />
                </Button>
              )}
            </div>
            <p role="status">
              {playback.playerName ? `${playback.playerName} · ` : ""}
              {t(
                playback.status === "preparing"
                  ? "preparing"
                  : playback.status === "external"
                    ? "openedExternally"
                    : playback.status === "paused"
                      ? "paused"
                      : playback.status === "idle"
                        ? "ended"
                        : playback.status === "error"
                          ? "playbackError"
                          : "playing",
              )}
            </p>
            {playback.status === "external" ? (
              <p>{t("externalPlaybackDescription")}</p>
            ) : (
              <>
                <div className="my-4 flex items-center justify-center gap-2.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("previous")}
                    disabled={!playable || playback.index === 0}
                    onClick={() =>
                      void run("previous", (desktop) => desktop.control({ action: "previous" }))
                    }
                  >
                    <SkipBack size={18} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 rounded-full bg-accent text-primary"
                    aria-label={t(playback.status === "paused" ? "resume" : "pause")}
                    disabled={!playable}
                    onClick={() =>
                      void run("pause", (desktop) => desktop.control({ action: "pause" }))
                    }
                  >
                    {playback.status === "preparing" ? (
                      <LoaderCircle className="animate-spin" size={23} />
                    ) : playback.status === "paused" ? (
                      <Play size={23} />
                    ) : (
                      <Pause size={23} />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("next")}
                    disabled={!playable || playback.index >= playback.queue.length - 1}
                    onClick={() =>
                      void run("next", (desktop) => desktop.control({ action: "next" }))
                    }
                  >
                    <SkipForward size={18} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("stop")}
                    disabled={playback.status === "idle"}
                    onClick={() =>
                      void run("stop", (desktop) => desktop.control({ action: "stop" }))
                    }
                  >
                    <Square size={16} />
                  </Button>
                </div>
                <div className="flex flex-1 items-center gap-2.5 [&>span]:text-[11px] [&>span]:text-muted-foreground [&>span]:tabular-nums">
                  <span>{formatTime(seekPosition ?? playback.position)}</span>
                  <div
                    className="relative min-w-0 flex-1"
                    onPointerLeave={() => setHover(null)}
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHover(
                        Math.round(
                          Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) *
                            playback.duration,
                        ),
                      );
                    }}
                  >
                    {playable && state.playbackPopupOpen && playback.mpvFile && hover !== null && (
                      <Preview
                        key={playback.mpvFile + hover}
                        index={playback.index}
                        file={playback.mpvFile}
                        seconds={hover}
                      />
                    )}
                    <Slider
                      aria-label={t("position")}
                      min={0}
                      max={playback.duration || 1}
                      value={[seekPosition ?? Math.min(playback.position, playback.duration || 1)]}
                      disabled={!playable || !playback.duration}
                      onValueChange={([seconds]) => setSeekPosition(seconds)}
                      onValueCommit={([seconds]) => {
                        setSeekPosition(null);
                        void run("seek", (desktop) => desktop.control({ action: "seek", seconds }));
                      }}
                    />
                  </div>
                  <span>{formatTime(playback.duration)}</span>
                </div>
              </>
            )}
          </section>
          {playback.status !== "external" && (
            <Tabs.Root
              key={playable && playback.mpvFile ? "mpv" : "basic"}
              defaultValue="queue"
              className="playback-sections flex min-h-36 flex-1 flex-col border-t"
            >
              <Tabs.List
                className="flex shrink-0 items-center gap-4 border-b px-5 text-xs font-medium text-muted-foreground [&>button]:flex [&>button]:items-center [&>button]:gap-1.5 [&>button]:border-b-2 [&>button]:border-transparent [&>button]:py-2.5 [&>button]:hover:text-foreground [&>button[data-state=active]]:border-primary [&>button[data-state=active]]:text-primary"
                aria-label={t("playbackInfo")}
              >
                <Tabs.Trigger value="queue">
                  <ListVideo size={15} />
                  {t("queue")}
                  {!!playback.queue.length && (
                    <span className="text-muted-foreground tabular-nums">
                      {playback.index + 1} / {playback.queue.length}
                    </span>
                  )}
                </Tabs.Trigger>
                {playable && playback.mpvFile && (
                  <Tabs.Trigger value="mpv">
                    <SlidersHorizontal size={15} />
                    {t("mpvPanel")}
                  </Tabs.Trigger>
                )}
              </Tabs.List>
              <Tabs.Content
                value="queue"
                className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
              >
                <PlayQueue
                  key={playback.queue[0]?.id}
                  playback={playback}
                  run={run}
                  open={state.playbackPopupOpen}
                />
              </Tabs.Content>
              <Tabs.Content
                value="mpv"
                className="min-h-0 flex-1 overflow-auto data-[state=inactive]:hidden"
              >
                {state.playbackPopupOpen && playable && playback.mpvFile && (
                  <MpvPanel key={playback.mpvFile} file={playback.mpvFile} />
                )}
              </Tabs.Content>
            </Tabs.Root>
          )}
        </>
      ) : (
        <section className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center [&>svg]:text-muted-foreground">
          <MonitorPlaceholder />
          <h2>{t("noPlayback")}</h2>
          <p>{t("noPlaybackDescription")}</p>
        </section>
      )}
    </PopupSurface>
  );
}

function PlayQueue({
  playback,
  run,
  open,
}: {
  playback: AppState["playback"];
  run: RunAction;
  open: boolean;
}) {
  const { t } = useAppTranslation();
  const [hide, setHide] = useState(false);
  const [search, setSearch] = useState("");
  const current = useRef<HTMLButtonElement>(null);
  const playable = playback.status === "playing" || playback.status === "paused";
  const searchable = playback.queue.length > 8;
  const query = searchable ? search.trim().toLowerCase() : "";
  const rows = playback.queue
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item, index }) =>
        !query || String(index + 1) === query || item.title.toLowerCase().includes(query),
    );
  function locate() {
    current.current?.scrollIntoView({ block: "center" });
  }
  useLayoutEffect(() => {
    if (open && !query) locate();
  }, [open, query, playback.index]);
  return (
    <>
      {playback.mpvFile && playback.queue.length > 1 && (
        <label className="flex items-center gap-2 px-5 pt-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />
          {t("mpvNoSpoilers")}
        </label>
      )}
      {searchable && (
        <div className="flex items-center gap-2 px-5 pt-2">
          <Input
            type="search"
            className="h-8 text-xs"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("queueSearch")}
            aria-label={t("queueSearch")}
          />
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={t("queueCurrent")}
            title={t("queueCurrent")}
            onClick={() => {
              setSearch("");
              if (!query) locate();
            }}
          >
            <LocateFixed />
          </Button>
        </div>
      )}
      {query && !rows.length && (
        <p className="p-5 text-center text-xs text-muted-foreground">{t("queueNoResults")}</p>
      )}
      <ol className="min-h-0 flex-1 overflow-auto px-3 py-2">
        {rows.map(({ item, index }) => (
          <li key={`${item.id}-${index}`}>
            <Button
              variant="ghost"
              className={cn(
                "h-auto w-full justify-start gap-3 px-2 py-3 text-left whitespace-normal [&>span]:min-w-5 [&>span]:text-[11px] [&>span]:text-muted-foreground [&>span]:tabular-nums [&>strong]:flex-1 [&>strong]:font-medium [&>strong]:wrap-anywhere",
                index === playback.index && "bg-accent text-primary",
              )}
              aria-current={index === playback.index ? "true" : undefined}
              ref={index === playback.index ? current : undefined}
              disabled={!playable}
              onClick={() =>
                void run("jump", (desktop) => desktop.control({ action: "jump", index }))
              }
            >
              <span>{index + 1}</span>
              {open &&
                playback.mpvFile &&
                playback.queue.length > 1 &&
                (!hide || index <= playback.index) && (
                  <Preview key={playback.mpvFile} file={playback.mpvFile} index={index} />
                )}
              <strong>
                {hide && index > playback.index ? t("mpvEpisode", { n: index + 1 }) : item.title}
                {!!item.duration && (
                  <small className="mt-1 block text-muted-foreground tabular-nums">
                    {formatTime(
                      index === playback.index ? playback.position : (item.position ?? 0),
                    )}{" "}
                    / {formatTime(item.duration)}
                  </small>
                )}
              </strong>
              {index === playback.index && <Play size={13} />}
            </Button>
          </li>
        ))}
      </ol>
    </>
  );
}
function MonitorPlaceholder() {
  return <ListVideo size={32} />;
}
