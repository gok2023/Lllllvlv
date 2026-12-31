import type { Fetcher } from "../types";
export type Still = {
  bytes: Buffer;
  crop?: { x: number; y: number; width: number; height: number };
};
type Tile = {
  Width: number;
  Height: number;
  TileWidth: number;
  TileHeight: number;
  Interval: number;
};
type Segment = { Type: string; StartTicks: number; EndTicks: number };
type Chapter = { MarkerType?: string; StartPositionTicks: number };
export class PreviewReader {
  private last?: { key: string; data: Promise<Buffer | undefined> };
  private tiles?: { id: string; data: Promise<Tile | undefined> };
  constructor(
    private fetcher: Fetcher,
    private base: string,
    private headers: Record<string, string>,
    private user: string,
    private jellyfin: boolean,
  ) {}
  private async read(path: string, limit: number) {
    const response = await this.fetcher(this.base.replace(/\/$/, "") + "/" + path, {
      headers: this.headers,
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    const reader = response.body?.getReader();
    if (!reader) return;
    const parts: Uint8Array[] = [];
    let size = 0;
    try {
      if (!response.ok || Number(response.headers.get("content-length")) > limit) return;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return Buffer.concat(parts, size);
        size += value.length;
        if (size > limit) return;
        parts.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
  }
  private cached(key: string, limit: number) {
    if (this.last?.key !== key) this.last = { key, data: this.read(key, limit) };
    return this.last.data;
  }
  async still(item: string, source: string, seconds?: number): Promise<Still | undefined> {
    const id = encodeURIComponent(item);
    if (seconds === undefined) {
      const bytes = await this.read(
        "Items/" + id + "/Images/Primary?maxWidth=240&maxHeight=135&format=jpg",
        512 * 1024,
      );
      return bytes ? { bytes } : undefined;
    }
    const query = "?mediaSourceId=" + encodeURIComponent(source);
    if (!this.jellyfin) {
      const data = await this.cached("Videos/" + id + "/index.bif" + query, 16 * 1024 * 1024);
      if (
        !data ||
        data.length < 80 ||
        data.toString("hex", 0, 8) !== "894249460d0a1a0a" ||
        data.readUInt32LE(8) !== 0
      )
        return;
      const count = data.readUInt32LE(12),
        step = data.readUInt32LE(16) || 1000;
      const floor = 64 + (count + 1) * 8;
      if (!count || floor > data.length) return;
      let lo = 0,
        hi = count;
      while (lo + 1 < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (data.readUInt32LE(64 + mid * 8) * step <= seconds * 1000) lo = mid;
        else hi = mid;
      }
      const start = data.readUInt32LE(68 + lo * 8),
        end = data.readUInt32LE(76 + lo * 8);
      if (start < floor || end <= start || end > data.length || end - start > 1024 * 1024) return;
      return { bytes: data.subarray(start, end) };
    }
    if (this.tiles?.id !== id) {
      this.tiles = {
        id,
        data: this.read(
          "Users/" + encodeURIComponent(this.user) + "/Items/" + id + "?Fields=Trickplay",
          1024 * 1024,
        ).then((data) => {
          const info = data
            ? (JSON.parse(data.toString()) as { Trickplay?: Record<string, Tile> })
            : {};
          return Object.values(info.Trickplay ?? {}).sort((a, b) => a.Width - b.Width)[0];
        }),
      };
    }
    const tile = await this.tiles.data;
    if (!tile) return;
    const { Width: width, Height: height, TileWidth: cols, TileHeight: rows, Interval: ms } = tile;
    if (
      ![width, height, cols, rows, ms].every((n) => Number.isSafeInteger(n) && n > 0) ||
      width * height * cols * rows > 16000000
    )
      return;
    const n = Math.floor((seconds * 1000) / ms);
    const key =
      "Videos/" + id + "/Trickplay/" + width + "/" + Math.floor(n / (cols * rows)) + ".jpg" + query;
    const bytes = await this.cached(key, 5 * 1024 * 1024);
    return bytes
      ? {
          bytes,
          crop: { x: (n % cols) * width, y: (Math.floor(n / cols) % rows) * height, width, height },
        }
      : undefined;
  }
  async segments(item: string) {
    const id = encodeURIComponent(item);
    const data = await this.read(
      this.jellyfin
        ? "MediaSegments/" + id
        : "Users/" + encodeURIComponent(this.user) + "/Items/" + id + "?Fields=Chapters",
      512 * 1024,
    );
    if (!data) return [];
    const result = JSON.parse(data.toString()) as { Items?: Segment[]; Chapters?: Chapter[] };
    const spans = (result.Items ?? []).map((i) => ({
      kind: i.Type,
      start: i.StartTicks / 1e7,
      end: i.EndTicks / 1e7,
    }));
    const chapters = result.Chapters ?? [];
    for (const [kind, prefix] of [
      ["Intro", "Intro"],
      ["Outro", "Credits"],
    ]) {
      const start = chapters.find((c) => c.MarkerType === prefix + "Start");
      const end = chapters.find((c) => c.MarkerType === prefix + "End");
      if (start && end)
        spans.push({
          kind,
          start: start.StartPositionTicks / 1e7,
          end: end.StartPositionTicks / 1e7,
        });
    }
    return spans
      .filter(
        (s) =>
          ["Intro", "Outro"].includes(s.kind) &&
          Number.isFinite(s.start) &&
          s.start >= 0 &&
          s.end > s.start &&
          s.end <= 86400,
      )
      .slice(0, 10);
  }
}
