import { useMutation, useQuery } from "@tanstack/react-query";
import { Captions, Gauge, Minus, Plus, RotateCcw, Volume2 } from "lucide-react";
import { useAppTranslation } from "../../i18n";
import { useRuntime } from "../../runtime/context";
import { cinemaModes, type MpvAdjustment } from "../../shared/mpv-playback";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";

function join(...parts: (string | undefined)[]) {
  return parts.filter(Boolean).join(" · ");
}

function language(tag: string | undefined, locale: string) {
  if (!tag || tag === "und") return;
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(tag);
  } catch {
    return tag;
  }
}

export function MpvPanel({ file }: { file: string }) {
  const { t, locale } = useAppTranslation();
  const { api, queryClient } = useRuntime();
  const key = ["mpv-playback", file];
  const update = useMutation({
    mutationFn: (change: MpvAdjustment) => api.mpvPlayback(file, change),
    onMutate: () => queryClient.cancelQueries({ queryKey: key }),
    onSuccess: (data) => queryClient.setQueryData(key, data),
  });
  const query = useQuery({
    queryKey: key,
    queryFn: () => api.mpvPlayback(file),
    enabled: !update.isPending,
    refetchInterval: 2000,
    staleTime: 1000,
    gcTime: 0,
  });
  const d = query.data;
  if (!d)
    return (
      <p role="status" className="p-5 text-center text-xs text-muted-foreground">
        {t(query.isPending ? "mpvReading" : "mpvUnavailable")}
      </p>
    );

  const channelInfo = d.channels
    ? t("mpvChannels", { count: d.channels }) +
      (d.outputChannels && d.channels !== d.outputChannels
        ? " → " + t("mpvChannels", { count: d.outputChannels })
        : "")
    : undefined;
  const video = join(
    d.width && d.height ? d.width + "×" + d.height : undefined,
    d.video?.toUpperCase(),
    d.fps ? Number(d.fps.toFixed(3)) + " fps" : undefined,
  );
  const audio = join(language(d.audioLanguage, locale), d.audio?.toUpperCase(), channelInfo);
  const sub = join(language(d.subtitleLanguage, locale), d.subtitles?.toUpperCase());
  const busy = update.isPending;
  function adjust(option: "speed" | "audio-delay" | "sub-delay", value: number, label: string) {
    const speed = option === "speed";
    const base = speed ? 1 : 0;
    const delta = option === "audio-delay" ? 0.05 : 0.1;
    const max = speed ? 3 : option === "audio-delay" ? 10 : 60;
    const min = speed ? 0.25 : -max;
    const shift = (sign: number) => {
      const next = Number((value + sign * delta).toFixed(3));
      return (
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={busy || (sign < 0 ? value <= min || next > max : value >= max || next < min)}
          aria-label={
            label + " " + (sign < 0 ? "−" : "+") + (speed ? "0.1×" : delta * 1000 + " ms")
          }
          onClick={() => update.mutate({ option, value: Math.min(max, Math.max(min, next)) })}
        >
          {sign < 0 ? <Minus /> : <Plus />}
        </Button>
      );
    };
    const Icon = speed ? Gauge : option === "audio-delay" ? Volume2 : Captions;
    const ms = Math.round(value * 1000);
    return (
      <div className="flex items-center gap-1 py-0.5">
        <span className="flex flex-1 items-center gap-2 text-xs font-medium">
          <Icon className="size-4 text-muted-foreground" />
          {label}
        </span>
        <div className="flex items-center rounded-md bg-muted/60">
          {shift(-1)}
          <output className="w-20 text-center text-xs font-medium tabular-nums" aria-label={label}>
            {speed ? Number(value.toFixed(3)) + "×" : (ms > 0 ? "+" : "") + ms + " ms"}
          </output>
          {shift(1)}
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          disabled={busy || value === base}
          aria-label={t("mpvReset", { label })}
          title={t("mpvReset", { label })}
          onClick={() => update.mutate({ option, value: base })}
        >
          <RotateCcw />
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-2.5 px-5 py-3 text-xs">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 wrap-anywhere [&_dt]:text-muted-foreground">
        {video && (
          <>
            <dt>{t("mpvVideo")}</dt>
            <dd>{video}</dd>
            <dt>{t("mpvSignal")}</dt>
            <dd>
              {join(
                (d.source ?? "—") + " → " + (d.target ?? "—"),
                d.decoder === "no" ? t("mpvSoftware") : d.decoder?.toUpperCase(),
              ) || "—"}
            </dd>
          </>
        )}
        {audio && (
          <>
            <dt>{t("mpvAudio")}</dt>
            <dd>{audio}</dd>
          </>
        )}
        <dt>{t("mpvSub")}</dt>
        <dd className="flex items-center justify-between gap-2">
          {sub || t("mpvNoSub")}
          {sub && d.visible !== undefined && (
            <Switch
              size="sm"
              aria-label={t("mpvShowSub")}
              checked={d.visible}
              disabled={busy}
              onCheckedChange={(value) => update.mutate({ option: "sub-visibility", value })}
            />
          )}
        </dd>
        {(d.buffering || d.cache !== undefined || d.dropped !== undefined) && (
          <>
            <dt>{t("mpvStatus")}</dt>
            <dd className="tabular-nums">
              {join(
                d.buffering ? t("mpvBuffering") : undefined,
                d.cache !== undefined ? t("mpvCache", { seconds: d.cache.toFixed(1) }) : undefined,
                d.dropped !== undefined ? t("mpvDrops", { count: d.dropped }) : undefined,
              )}
            </dd>
          </>
        )}
      </dl>
      {d.processing && (
        <section className="space-y-1.5 rounded-lg bg-muted/60 p-3 text-xs leading-relaxed">
          <div className="flex justify-between gap-2">
            <strong>{d.processing.summary}</strong>
            <span className="shrink-0 tabular-nums">
              {d.processing.w}×{d.processing.h}
            </span>
          </div>
          <p>
            {join(
              d.processing.state,
              d.processing.scale,
              d.processing.motion,
              d.processing.fps ? d.processing.fps.toFixed(2) + " fps" : undefined,
            )}
          </p>
          <p className="text-muted-foreground">{d.processing.detail}</p>
          <p className="tabular-nums">
            {join(
              d.processing.ai,
              d.processing.ms > 0 ? t("mpvGpuTime", { ms: d.processing.ms.toFixed(1) }) : undefined,
            )}
          </p>
          <div className="flex flex-wrap gap-1 pt-1">
            {(["picture", "info", "history", "queue"] as const).map((value, i) => (
              <Button
                key={value}
                variant="outline"
                size="xs"
                disabled={busy}
                onClick={() => update.mutate({ option: "cinema-panel", value })}
              >
                {["P", "F9", "Ctrl+F9", "L"][i]} ·{" "}
                {[t("mpvPicture"), t("playbackInfo"), t("mpvTrends"), t("queue")][i]}
              </Button>
            ))}
          </div>
        </section>
      )}
      {d.cinema && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
          <span className="font-medium">{t("mpvMode")}</span>
          <div
            role="group"
            aria-label={t("mpvMode")}
            className="flex gap-0.5 rounded-lg bg-muted/60 p-0.5"
          >
            {cinemaModes.map((mode) => {
              const selected = mode === d.cinema?.selected;
              return (
                <Button
                  key={mode}
                  size="xs"
                  variant={selected ? "default" : "ghost"}
                  aria-pressed={selected}
                  disabled={busy}
                  onClick={() => {
                    if (!selected) update.mutate({ option: "cinema-mode", value: mode });
                  }}
                >
                  {mode === "auto"
                    ? join(
                        t("mpvAuto"),
                        selected
                          ? t(d.cinema?.detected === "anime" ? "mpvAnime" : "mpvFilm")
                          : undefined,
                      )
                    : t(mode === "anime" ? "mpvAnime" : "mpvFilm")}
                </Button>
              );
            })}
          </div>
        </div>
      )}
      <div className="space-y-1 border-t pt-2">
        {d.speed !== undefined && adjust("speed", d.speed, t("mpvSpeed"))}
        {audio &&
          d.audioDelay !== undefined &&
          adjust("audio-delay", d.audioDelay, t("mpvAudioDelay"))}
        {sub && d.subDelay !== undefined && adjust("sub-delay", d.subDelay, t("mpvSubDelay"))}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t(d.cinema ? "mpvCinemaTemporary" : "mpvTemporary")}
      </p>
      {update.isError && (
        <p role="alert" className="text-destructive">
          {t("mpvFailed")}
        </p>
      )}
    </div>
  );
}
