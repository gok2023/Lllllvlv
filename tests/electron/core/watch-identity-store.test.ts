import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { WatchStatisticsStore } from "../../../electron/core/watch-statistics";
import { playbackActivityColumns } from "../../../electron/core/watch-statistics-playback-reporting";
import type { WatchStatisticsSnapshot } from "../../../src/shared/watch-statistics";

const directories: string[] = [];
afterEach(async () => {
  for (const directory of directories.splice(0)) await rm(directory, { recursive: true, force: true });
});

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "freebo-identity-store-"));
  directories.push(directory);
  const path = join(directory, "watch-statistics", "server-user.json");
  await mkdir(join(directory, "watch-statistics"));
  const snapshot: WatchStatisticsSnapshot = {
    serverId: "server", refreshedAt: "2026-11-29T00:00:00Z",
    media: [
      { id: "old", name: "Old", type: "Movie", sourceId: "server", genres: [], directors: [], played: true, playCount: 1, providerIds: { Tmdb: "1" } },
      { id: "new", name: "New", type: "Movie", sourceId: "server", genres: [], directors: [], played: false, playCount: 0, providerIds: { Tmdb: "1" } },
    ],
    catalogItemIds: ["new"], records: [], backfill: [{ itemId: "old", durationSec: 100 }],
    settings: { gapMinutes: 15, includeBackfill: true, excludeShort: false },
  };
  await writeFile(path, JSON.stringify(snapshot));
  return { directory, path, snapshot, store: new WatchStatisticsStore(directory) };
}

it("serializes a negative identity decision and keeps retries idempotent across restart", async () => {
  const { directory, path, store } = await fixture();
  const input = { action: "dismiss" as const, fromItemId: "old", toItemId: "new", operationId: "one" };
  const preview = await store.previewWatchIdentityDecision("server", "user", input);
  await store.decideWatchIdentity("server", "user", input, preview.token);
  const bytes = await readFile(path, "utf8");
  await new WatchStatisticsStore(directory).decideWatchIdentity("server", "user", input, preview.token);
  expect(await readFile(path, "utf8")).toBe(bytes);
  const reopened = await new WatchStatisticsStore(directory).listWatchIdentityCases("server", "user");
  expect(reopened.find((ticket) => ticket.id === "old")?.status).toBe("dismissed");
  expect(JSON.parse(bytes).backfill).toEqual([{ itemId: "old", durationSec: 100 }]);
});

it("rejects a stale preview after archive assets change without writing a decision", async () => {
  const { path, snapshot, store } = await fixture();
  const input = { action: "link" as const, fromItemId: "old", toItemId: "new" };
  const preview = await store.previewWatchIdentityDecision("server", "user", input);
  snapshot.backfill[0].durationSec = 200;
  await writeFile(path, JSON.stringify(snapshot));
  const before = await readFile(path, "utf8");
  await expect(store.decideWatchIdentity("server", "user", input, preview.token))
    .rejects.toThrow("身份预览已过期");
  expect(await readFile(path, "utf8")).toBe(before);
});

it("serializes competing decisions so a second preview cannot overwrite the first", async () => {
  const { store } = await fixture();
  const first = { action: "defer" as const, fromItemId: "old", operationId: "first" };
  const second = { action: "archive" as const, fromItemId: "old", operationId: "second" };
  const [a, b] = await Promise.all([
    store.previewWatchIdentityDecision("server", "user", first),
    store.previewWatchIdentityDecision("server", "user", second),
  ]);
  const outcomes = await Promise.allSettled([
    store.decideWatchIdentity("server", "user", first, a.token),
    store.decideWatchIdentity("server", "user", second, b.token),
  ]);
  expect(outcomes.map((outcome) => outcome.status)).toEqual(["fulfilled", "rejected"]);
  expect((await store.get("server", "user"))?.identityDecisions).toHaveLength(1);
});

it("exports and imports the decision history with the archive", async () => {
  const { directory, store } = await fixture();
  const input = { action: "defer" as const, fromItemId: "old", operationId: "defer-one" };
  const preview = await store.previewWatchIdentityDecision("server", "user", input);
  await store.decideWatchIdentity("server", "user", input, preview.token);
  const exportPath = join(directory, "export.json");
  await store.exportData("server", "user", exportPath);
  const target = await mkdtemp(join(tmpdir(), "freebo-identity-import-"));
  directories.push(target);
  const imported = await new WatchStatisticsStore(target).importData("other", "user", exportPath);
  expect(imported.identityDecisions).toEqual([
    expect.objectContaining({ action: "defer", fromItemId: "legacy:server:old", operationId: "defer-one" }),
  ]);
  expect(imported.backfill[0].itemId).toBe("legacy:server:old");
});

it("keeps a dismissed pair closed across full, incremental, and restarted sync", async () => {
  const directory = await mkdtemp(join(tmpdir(), "freebo-identity-refresh-"));
  directories.push(directory);
  const user = "a".repeat(32), oldId = "1".repeat(32), newId = "2".repeat(32);
  const libraryId = "3".repeat(32), path = join(directory, "watch-statistics", `server-${user}.json`);
  await mkdir(join(directory, "watch-statistics"));
  const original: WatchStatisticsSnapshot = {
    serverId: "server", refreshedAt: "2026-11-29T00:00:00.000Z",
    catalogRefreshedAt: "2026-11-29T00:00:00.000Z",
    cursor: "2026-11-29T00:00:00.000Z",
    libraries: [{ id: libraryId, name: "Library" }], catalogItemIds: [newId],
    media: [
      { id: oldId, name: "Old", type: "Movie", sourceId: "server", libraryId,
        genres: [], directors: [], played: true, playCount: 1, providerIds: { Tmdb: "same" } },
      { id: newId, name: "New", type: "Movie", sourceId: "server", libraryId,
        genres: [], directors: [], played: false, playCount: 0, providerIds: { Tmdb: "same" } },
    ],
    records: [{ id: "original-event", itemId: oldId, itemName: "Old", itemType: "Movie",
      startAt: "2026-11-28T00:00:00.000Z", durationSec: 60 }],
    backfill: [{ itemId: oldId, durationSec: 120, baselineAt: "2026-11-28T00:00:00.000Z" }],
    confirmations: [{ id: "original-confirmation", itemId: oldId, source: "initial",
      evidenceIds: ["original-event"], baselineAt: "2026-11-28T00:00:00.000Z" }],
    settings: { gapMinutes: 15, includeBackfill: true, excludeShort: false },
  };
  await writeFile(path, JSON.stringify(original));
  const store = new WatchStatisticsStore(directory);
  const input = { action: "dismiss" as const, fromItemId: oldId, toItemId: newId, operationId: "negative" };
  const preview = await store.previewWatchIdentityDecision("server", user, input);
  await store.decideWatchIdentity("server", user, input, preview.token);
  let provider = "same";
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    let body: unknown;
    if (url.pathname.endsWith("/Views")) body = { Items: [{ Id: libraryId, Name: "Library" }] };
    else if (url.pathname.endsWith("/submit_custom_query"))
      body = { colums: [...playbackActivityColumns], results: [] };
    else if (url.pathname.endsWith("/Items"))
      body = { Items: [{ Id: newId, Name: "New", Type: "Movie", ParentId: libraryId,
        ProviderIds: { Tmdb: provider }, UserData: { Played: false, PlayCount: 0 } }],
        TotalRecordCount: 1 };
    else throw new Error(`Unexpected request: ${url.pathname}`);
    return { ok: true, json: async () => body } as Response;
  };
  const auth = { baseUrl: "http://localhost:12345", userId: user, token: "synthetic" };
  await store.refresh("server", auth, fetcher, "full");
  await store.refresh("server", auth, fetcher, "full");
  await store.refresh("server", auth, fetcher, "incremental");
  const restarted = new WatchStatisticsStore(directory);
  const saved = await restarted.get("server", user);
  expect(saved?.identityLinks?.[oldId]).toBeUndefined();
  expect(saved?.identityDecisions).toHaveLength(1);
  expect(saved?.records.find((record) => record.id === "original-event")?.itemId).toBe(oldId);
  expect(saved?.backfill).toEqual(original.backfill);
  expect(saved?.confirmations).toEqual(original.confirmations);
  expect((await restarted.listWatchIdentityCases("server", user))
    .find((ticket) => ticket.id === oldId)?.status).toBe("dismissed");
  provider = "different";
  await restarted.refresh("server", auth, fetcher, "full");
  expect((await restarted.listWatchIdentityCases("server", user))
    .find((ticket) => ticket.id === oldId)?.status).not.toBe("dismissed");
});
