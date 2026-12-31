import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { cinemaModes, type MpvAdjustment, type MpvDetails } from "../../src/shared/mpv-playback";
import { UserFacingError } from "../../src/shared/i18n";
import type { MpvIPC } from "./mpv-ipc";

const mode = z.enum(cinemaModes);
const label = z
  .string()
  .min(1)
  .max(110)
  .regex(/^[\p{L}\p{N}\p{P}\p{Zs}×→∶+·]+$/u)
  .refine((v) => !v.includes("://"));
const inspection = z.object({
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  summary: label,
  detail: label,
  state: label,
  scale: label,
  motion: label,
  ai: label,
  tier: z.number().int().min(0).max(20),
  ms: z.number().min(0).max(10000),
  limited: z.boolean(),
});
const properties = [
  "estimated-vf-fps",
  "user-data/cinema-version",
  "video-params",
  "video-format",
  "current-tracks/video/dolby-vision-profile",
  "video-target-params/gamma",
  "container-fps",
  "hwdec-current",
  "audio-codec-name",
  "current-tracks/audio/lang",
  "audio-params/channel-count",
  "audio-out-params/channel-count",
  "current-tracks/sub/codec",
  "current-tracks/sub/lang",
  "sub-visibility",
  "speed",
  "audio-delay",
  "sub-delay",
  "demuxer-cache-duration",
  "frame-drop-count",
  "paused-for-cache",
  "user-data/cinema/selected",
  "user-data/cinema/marked",
] as const;

export const mpvRequest = z.strictObject({
  file: z.uuid(),
  change: z
    .discriminatedUnion("option", [
      z.strictObject({ option: z.literal("speed"), value: z.number().min(0.25).max(3) }),
      z.strictObject({ option: z.literal("audio-delay"), value: z.number().min(-10).max(10) }),
      z.strictObject({ option: z.literal("sub-delay"), value: z.number().min(-60).max(60) }),
      z.strictObject({ option: z.literal("sub-visibility"), value: z.boolean() }),
      z.strictObject({
        option: z.literal("cinema-panel"),
        value: z.enum(["picture", "info", "history", "queue"]),
      }),
      z.strictObject({ option: z.literal("cinema-mode"), value: mode }),
    ])
    .optional(),
});

function number(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function code(value: unknown) {
  return typeof value === "string" && /^[a-z0-9_.-]{1,32}$/i.test(value) ? value : undefined;
}

function transfer(gamma: unknown) {
  if (gamma === "pq" || gamma === "hlg") return gamma.toUpperCase();
  if (gamma === "bt.1886" || gamma === "srgb" || /^gamma[12]\.\d$/.test(code(gamma) ?? ""))
    return "SDR";
  return code(gamma);
}

// Ephemeral capability for a single loaded file, independent of progress polling.
// Never send full track objects, paths, titles or script data to the renderer.
export class MpvPlayback {
  readonly id = randomUUID();
  private cinema = false;
  private supportsPanel = false;
  constructor(private readonly ipc: MpvIPC) {}

  async buffering() {
    return (await this.ipc.command(["get_property", "paused-for-cache"])) === true;
  }
  async publishSegments(load: () => Promise<{ start: number; end: number; kind: string }[]>) {
    if ((await this.ipc.command(["get_property", "user-data/cinema-version"])) !== 1) return;
    const token = await this.ipc.command(["get_property", "user-data/cinema-session"]);
    if (typeof token !== "string") return;
    const spans = await load();
    if (spans.length)
      await this.ipc.command([
        "script-message-to",
        "cinema",
        "segments",
        token,
        JSON.stringify(spans),
      ]);
  }
  async details(change?: MpvAdjustment): Promise<MpvDetails | null> {
    // Unavailable properties are common on older builds and audio-only files.
    const read = (name: string) => this.ipc.command(["get_property", name]).catch(() => undefined);
    if (change?.option === "cinema-panel") {
      if (!this.supportsPanel) throw new UserFacingError("mpvFailed");
      await this.ipc.command(["script-message-to", "cinema", change.value]);
    } else if (change?.option === "cinema-mode") {
      if (!this.cinema) throw new UserFacingError("mpvFailed");
      await this.ipc.command(["script-message-to", "cinema", "preset", change.value]);
      // Script messages are asynchronous. Give Lua a chance to publish its decision.
      for (let i = 0; i < 6; i++) {
        await delay(50);
        const selected = await read("user-data/cinema/selected");
        if (!selected || selected === change.value) break;
      }
    } else if (change) {
      await this.ipc.command(["set_property", "file-local-options/" + change.option, change.value]);
    }
    const data = new Map(
      await Promise.all(properties.map(async (name) => [name, await read(name)] as const)),
    );
    const video = data.get("video-params");
    if (data.get("speed") === undefined && !video && !data.get("audio-codec-name")) return null;
    const v = (video ?? {}) as Record<string, unknown>;
    const profile = number(data.get("current-tracks/video/dolby-vision-profile"));
    const dolby = v.colormatrix === "dolbyvision" || (profile ?? 0) > 0;
    const selected = mode.safeParse(data.get("user-data/cinema/selected"));
    const marked = data.get("user-data/cinema/marked");
    const visible = data.get("sub-visibility");
    const cinema: MpvDetails["cinema"] =
      selected.success && typeof marked === "boolean"
        ? { selected: selected.data, detected: marked ? "anime" : "film" }
        : undefined;
    this.cinema = !!cinema;
    if (change?.option === "cinema-mode" && cinema?.selected !== change.value)
      throw new UserFacingError("mpvFailed");
    this.supportsPanel = !!cinema && data.get("user-data/cinema-version") === 1;
    if (this.supportsPanel) {
      await this.ipc.command(["script-message-to", "cinema", "inspect"]);
      await delay(45);
    }
    const result = this.supportsPanel
      ? inspection.safeParse(await read("user-data/cinema-inspect"))
      : null;
    return {
      cinema,
      processing: result?.success
        ? { ...result.data, fps: number(data.get("estimated-vf-fps")) }
        : undefined,
      width: number(v.w),
      height: number(v.h),
      fps: number(data.get("container-fps")),
      video: code(data.get("video-format")),
      source: dolby
        ? "Dolby Vision"
        : v.gamma === "pq" && v.primaries === "bt.2020"
          ? "HDR (PQ)"
          : transfer(v.gamma),
      target: transfer(data.get("video-target-params/gamma")),
      decoder: code(data.get("hwdec-current")),
      audio: code(data.get("audio-codec-name")),
      audioLanguage: code(data.get("current-tracks/audio/lang")),
      channels: number(data.get("audio-params/channel-count")),
      outputChannels: number(data.get("audio-out-params/channel-count")),
      subtitles: code(data.get("current-tracks/sub/codec")),
      subtitleLanguage: code(data.get("current-tracks/sub/lang")),
      visible: typeof visible === "boolean" ? visible : undefined,
      speed: number(data.get("speed")),
      audioDelay: number(data.get("audio-delay")),
      subDelay: number(data.get("sub-delay")),
      cache: number(data.get("demuxer-cache-duration")),
      dropped: number(data.get("frame-drop-count")),
      buffering: data.get("paused-for-cache") === true,
    };
  }
}
