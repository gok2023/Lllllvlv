import { randomUUID } from "node:crypto";
import type { Server } from "../../src/shared/types";
import type {
  WatchItemRequest,
  WatchItemResult,
  WatchStatisticsSnapshot,
  WatchStatisticsView,
} from "../../src/shared/watch-statistics";
import { mediaBrowserItemUrl, type Fetcher } from "../providers/emby/client";
import { jellyfinAuthorization } from "./jellyfin-authorization";

const itemId = /^[a-f0-9]{32}$/i;
type Target = { type: "Series" | "Movie"; seasons: Map<number, string> };
type Connection = { server: Server; userId: string; token: string; fetcher: Fetcher };

async function thumbnail(response: Response, maxPosterBytes: number): Promise<string | undefined> {
  const mime = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (
    !response.ok ||
    !response.body ||
    !mime ||
    !/^image\/(jpeg|webp|png|avif)$/.test(mime) ||
    Number(response.headers.get("content-length")) > maxPosterBytes
  ) {
    await response.body?.cancel();
    return;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxPosterBytes) {
      await reader.cancel();
      return;
    }
    chunks.push(value);
  }
  if (size) return `data:${mime};base64,${Buffer.concat(chunks, size).toString("base64")}`;
}

// A projection of the current statistics view only. A renderer cannot supply a server,
// a user, an image URL or an arbitrary season ID. Nothing here is written to the archive.
export class WatchItems {
  private key = "";
  private scope = "";
  private targets = new Map<string, Target>();
  private pending = new Map<string, { id?: string; controller: AbortController }>();

  private identity(server: Server, userId: string) {
    return JSON.stringify([server.id, server.url, userId]);
  }

  cancelPending() {
    for (const { controller } of this.pending.values()) controller.abort();
    this.pending.clear();
  }

  reset() {
    this.cancelPending();
    this.key = "";
    this.scope = "";
    this.targets.clear();
  }

  present(snapshot: WatchStatisticsSnapshot, server: Server, userId: string): WatchStatisticsView {
    const key = this.identity(server, userId);
    if (this.key !== key) {
      this.reset();
      this.key = key;
      this.scope = randomUUID();
    }
    const catalog = new Set(snapshot.catalogItemIds);
    const targets = new Map<string, Target>();
    const seasons = [];
    for (const media of snapshot.media) {
      if (!itemId.test(media.id) || !catalog.has(media.id) || media.sourceId !== server.id)
        continue;
      if (media.type === "Series" || media.type === "Movie")
        targets.set(media.id, { type: media.type, seasons: new Map() });
      if (media.type === "Season") seasons.push(media);
    }
    // Jellyfin maps Season.IndexNumber and Episode.ParentIndexNumber to these two fields.
    for (const season of seasons) {
      const series = season.seriesId && targets.get(season.seriesId);
      if (series && series.type === "Series" && season.episodeNumber !== undefined)
        series.seasons.set(season.episodeNumber, season.id);
    }
    this.targets = targets;
    return { ...snapshot, itemLinks: { scope: this.scope, ids: [...targets.keys()] } };
  }

  async request(
    input: WatchItemRequest,
    connection: Connection,
    stillCurrent: () => boolean,
    open: (destination: string) => Promise<void>,
  ): Promise<WatchItemResult> {
    const { server, userId, token, fetcher } = connection;
    const { action, requestId, seasonNumber } = input;
    const target = this.targets.get(input.itemId);
    const controller = new AbortController();
    const current = () =>
      !controller.signal.aborted &&
      this.scope === input.scope &&
      this.key === this.identity(server, userId) &&
      this.targets.get(input.itemId)?.type === target?.type &&
      stillCurrent();
    if (!target || !current()) return { status: "session" };
    if (action === "cancel") {
      for (const active of this.pending.values())
        if (requestId && requestId === active.id) active.controller.abort();
      return { status: "cancelled" };
    }
    const wall = action === "poster" && input.size === "wall";
    const slot = wall ? "wall/" + input.itemId : action;
    if (wall && !this.pending.has(slot)) {
      let count = 0;
      for (const [key, job] of this.pending)
        if (key.startsWith("wall/") && !job.controller.signal.aborted) count++;
      if (count >= 3) return { status: "busy" };
    }
    const active = this.pending.get(slot);
    if (action === "open" && active && !active.controller.signal.aborted) return { status: "busy" };
    active?.controller.abort();
    this.pending.set(slot, { id: requestId, controller });
    const base = server.url.replace(/\/$/, "");
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    const read = (path: string) =>
      fetcher(`${base}/${path}`, {
        headers: { Authorization: jellyfinAuthorization(token) },
        cache: wall ? "no-store" : "default",
        redirect: "error",
        signal,
      });
    try {
      if (action === "poster") {
        const dimensions = wall
          ? "maxWidth=192&maxHeight=288&quality=80"
          : "maxWidth=440&maxHeight=660&quality=85";
        const image = (id: string) => read(`Items/${id}/Images/Primary?${dimensions}`);
        let response = await image(input.itemId);
        let season = false;
        const fallback = seasonNumber === undefined ? undefined : target.seasons.get(seasonNumber);
        if (
          response.status === 404 &&
          seasonNumber !== undefined &&
          fallback &&
          current() &&
          this.targets.get(input.itemId)?.seasons.get(seasonNumber) === fallback
        ) {
          await response.body?.cancel();
          response = await image(fallback);
          season = true;
        }
        const src = await thumbnail(response, wall ? 192 * 1024 : 1024 * 1024);
        if (!current()) return { status: "session" };
        if (src) return { status: "poster", src, season };
        return { status: response.status === 404 ? "missing" : "offline" };
      }

      // Only probe the clicked item. Do not reuse the app's local service UUID in Jellyfin Web.
      const response = await read(`Items/${input.itemId}?userId=${encodeURIComponent(userId)}`);
      if (response.status === 401 || response.status === 403) return { status: "session" };
      if (response.status === 404) return { status: "missing" };
      if (!response.ok) return { status: "offline" };
      const item = (await response.json()) as { Id?: string; Type?: string; ServerId?: string };
      if (
        item.Id?.replaceAll("-", "").toLowerCase() !== input.itemId.toLowerCase() ||
        item.Type !== target.type
      )
        return { status: "missing" };
      let remoteId = item.ServerId;
      if (!remoteId && current()) {
        const info = await read("System/Info/Public");
        if (info.ok) remoteId = ((await info.json()) as { Id?: string }).Id;
      }
      if (!remoteId || !itemId.test(remoteId.replaceAll("-", ""))) return { status: "offline" };
      if (!current()) return { status: "session" };
      await open(mediaBrowserItemUrl(base, "jellyfin", input.itemId, remoteId));
      return { status: "opened" };
    } finally {
      if (this.pending.get(slot)?.controller === controller) this.pending.delete(slot);
    }
  }
}
