import { expect, it } from "vitest";
import type { WatchMedia, WatchStatisticsSnapshot } from "../../../src/shared/watch-statistics";
import {
  applyWatchIdentityDecision,
  buildWatchIdentityCases,
  previewWatchIdentityDecision,
  searchWatchIdentityTargets,
  isSafeAutomaticLink,
} from "../../../electron/core/watch-identity";

const media = (id: string, sourceId: string, tmdb?: string): WatchMedia => ({
  id,
  sourceId,
  name: id,
  type: "Movie",
  genres: [],
  directors: [],
  played: false,
  playCount: 0,
  providerIds: tmdb ? { Tmdb: tmdb } : undefined,
});
const snapshot = (): WatchStatisticsSnapshot => ({
  serverId: "current",
  refreshedAt: "2026-11-29T00:00:00.000Z",
  catalogItemIds: ["new", "other"],
  media: [
    media("legacy:old:film", "old", "7"),
    media("new", "current", "7"),
    media("other", "current", "8"),
  ],
  records: [
    {
      id: "event",
      itemId: "legacy:old:film",
      itemName: "old",
      itemType: "Movie",
      startAt: "2026-11-01T00:00:00.000Z",
      durationSec: 50,
    },
  ],
  backfill: [{ itemId: "legacy:old:film", durationSec: 100 }],
  confirmations: [
    { id: "confirm", itemId: "legacy:old:film", source: "initial", evidenceIds: ["event"] },
  ],
  candidates: [{ itemId: "legacy:old:film", status: "ignored", evidenceIds: ["event"] }],
  corrections: { records: { event: "library" }, items: { "legacy:old:film": "library" } },
  settings: { gapMinutes: 15, includeBackfill: true, excludeShort: false },
});

it("creates only asset-bearing old tickets and ranks strong identity before weak matches", () => {
  const data = snapshot();
  expect(buildWatchIdentityCases(data).map((ticket) => ticket.id)).toEqual(["legacy:old:film"]);
  const targets = searchWatchIdentityTargets(data, "legacy:old:film");
  expect(targets[0].media.id).toBe("new");
  expect(targets[0].reasons).toContain("外部标识一致");
  expect(
    searchWatchIdentityTargets(data, "legacy:old:film", "other").map((item) => item.media.id),
  ).toEqual(["other"]);
  expect(isSafeAutomaticLink(data, data.media[0], data.media[1])).toBe(true);
});

it("previews and migrates every owned asset without changing original evidence IDs", () => {
  const data = snapshot();
  const input = { action: "link" as const, fromItemId: "legacy:old:film", toItemId: "new" };
  const preview = previewWatchIdentityDecision(data, input);
  expect(preview.allowed).toBe(true);
  expect(preview.fromAssets).toEqual({
    records: 1,
    confirmations: 1,
    backfill: 1,
    candidates: 1,
    corrections: 2,
  });
  const result = applyWatchIdentityDecision(data, input, preview.token);
  expect(result.records[0]).toMatchObject({ id: "event", itemId: "new" });
  expect(result.confirmations?.[0]).toMatchObject({
    id: "confirm",
    itemId: "new",
    evidenceIds: ["event"],
  });
  expect(result.backfill[0].itemId).toBe("new");
  expect(result.candidates?.[0].itemId).toBe("new");
  expect(result.corrections).toEqual({ records: { event: "library" }, items: { new: "library" } });
  expect(data.records[0].itemId).toBe("legacy:old:film");
  expect(() => applyWatchIdentityDecision(data, input, "stale")).toThrow("预览已过期");
});

it("blocks contradictory identity and independent baselines", () => {
  const data = snapshot();
  data.media[1].providerIds = { Tmdb: "different" };
  data.backfill.push({ itemId: "new", durationSec: 200 });
  const input = { action: "link" as const, fromItemId: "legacy:old:film", toItemId: "new" };
  const preview = previewWatchIdentityDecision(data, input);
  expect(preview.allowed).toBe(false);
  expect(preview.reasons).toEqual(expect.arrayContaining(["外部身份矛盾", "双方已有独立历史估算"]));
});

it("keeps completed links visible and never invents a weak recommendation", () => {
  const data = snapshot();
  data.identityLinks = { "legacy:old:film": "new" };
  data.records = [];
  data.backfill = [];
  data.confirmations = [];
  data.candidates = [];
  data.corrections = { records: {}, items: {} };
  expect(
    buildWatchIdentityCases(data).find((ticket) => ticket.id === "legacy:old:film")?.status,
  ).toBe("linked-unknown");
  data.media[1].providerIds = undefined;
  expect(
    buildWatchIdentityCases(data).find((ticket) => ticket.id === "legacy:old:film")?.recommended
      ?.media.id,
  ).toBe("new");
  data.identityLinks = {};
  expect(buildWatchIdentityCases(data)).toHaveLength(0);
});

it("uses the latest symmetric dismissal or restore while evidence is unchanged", () => {
  const data = snapshot();
  const input = { action: "dismiss" as const, fromItemId: "legacy:old:film", toItemId: "new" };
  const dismissed = applyWatchIdentityDecision(
    data,
    input,
    previewWatchIdentityDecision(data, input).token,
  );
  expect(
    previewWatchIdentityDecision(dismissed, {
      action: "link",
      fromItemId: "legacy:old:film",
      toItemId: "new",
    }).reasons,
  ).toContain("这对作品已判定不是同一作品");
  expect(
    previewWatchIdentityDecision(dismissed, {
      action: "link",
      fromItemId: "new",
      toItemId: "legacy:old:film",
    }).reasons,
  ).toContain("这对作品已判定不是同一作品");
  const restore = { action: "restore" as const, fromItemId: "legacy:old:film", toItemId: "new" };
  const restored = applyWatchIdentityDecision(
    dismissed,
    restore,
    previewWatchIdentityDecision(dismissed, restore).token,
  );
  expect(
    previewWatchIdentityDecision(restored, {
      action: "link",
      fromItemId: "legacy:old:film",
      toItemId: "new",
    }).reasons,
  ).not.toContain("这对作品已判定不是同一作品");
});

it("rejects a target absent from the latest catalog and invalid actions", () => {
  const data = snapshot();
  data.catalogItemIds = [];
  expect(
    previewWatchIdentityDecision(data, {
      action: "link",
      fromItemId: "legacy:old:film",
      toItemId: "new",
    }).reasons,
  ).toContain("目标作品必须属于当前服务");
  expect(() =>
    previewWatchIdentityDecision(data, {
      action: "unknown" as "link",
      fromItemId: "legacy:old:film",
    }),
  ).toThrow("身份操作无效");
});

it("offers long similar titles only as weak candidates without selecting them", () => {
  const data = snapshot();
  data.media[0].name = "The Long Journey 2024";
  data.media[0].providerIds = undefined;
  data.media[1].name = "The Long Journey 2025";
  data.media[1].providerIds = undefined;
  const ticket = buildWatchIdentityCases(data)[0];
  expect(ticket.targets[0].media.id).toBe("new");
  expect(ticket.targets[0].reasons).toContain("名称接近，仅供人工核对");
  expect(ticket.recommended).toBeUndefined();
  expect(ticket.reasons).toContain("仅有名称等弱候选，请人工搜索并核对");
});

it("shows a historical conflict without catalog membership and keeps a dismissal across reordered sync evidence", () => {
  const data = snapshot();
  delete data.catalogItemIds;
  data.identityConflicts = [
    { fromItemId: "legacy:old:film", toItemId: "new", reason: "待核对" },
    { fromItemId: "legacy:old:film", toItemId: "other", reason: "另一个候选" },
  ];
  const ticket = buildWatchIdentityCases(data)[0];
  expect(ticket.recommended?.media.id).toBe("new");
  const input = { action: "dismiss" as const, fromItemId: "legacy:old:film", toItemId: "new" };
  const dismissed = applyWatchIdentityDecision(
    data,
    input,
    previewWatchIdentityDecision(data, input).token,
  );
  dismissed.identityConflicts?.reverse();
  expect(
    previewWatchIdentityDecision(dismissed, {
      action: "link",
      fromItemId: "legacy:old:film",
      toItemId: "new",
    }).reasons,
  ).toContain("这对作品已判定不是同一作品");
  expect(isSafeAutomaticLink(dismissed, dismissed.media[0], dismissed.media[1])).toBe(false);
});

it("collapses reverse conflict duplicates while leaving another target open", () => {
  const data = snapshot();
  delete data.catalogItemIds;
  data.media = [media("a", "current", "1"), media("b", "current", "1"), media("c", "current", "1")];
  data.records = [];
  data.backfill = [];
  data.confirmations = [];
  data.candidates = [];
  data.corrections = { records: {}, items: {} };
  data.identityConflicts = [
    { fromItemId: "a", toItemId: "b", reason: "待核对" },
    { fromItemId: "b", toItemId: "a", reason: "待核对" },
    { fromItemId: "a", toItemId: "c", reason: "另一个候选" },
  ];
  expect(buildWatchIdentityCases(data).map((ticket) => ticket.id)).toEqual(["a"]);
  const input = { action: "dismiss" as const, fromItemId: "b", toItemId: "a" };
  const dismissed = applyWatchIdentityDecision(
    data,
    input,
    previewWatchIdentityDecision(data, input).token,
  );
  const ticket = buildWatchIdentityCases(dismissed)[0];
  expect(buildWatchIdentityCases(dismissed)).toHaveLength(1);
  expect(ticket.id).toBe("a");
  expect(ticket.recommended?.media.id).toBe("c");
  expect(ticket.status).toBe("pending");
});

it("requires explicit review for episode numbering mismatch without weakening other blockers", () => {
  const data = snapshot();
  data.media[0].type = "Episode";
  data.media[1].type = "Episode";
  data.media[0].seasonNumber = data.media[1].seasonNumber = 1;
  data.media[0].episodeNumber = 6;
  data.media[1].episodeNumber = 7;
  const input = { action: "link" as const, fromItemId: "legacy:old:film", toItemId: "new" };
  const first = previewWatchIdentityDecision(data, input);
  expect(first.canConfirmEpisodeMismatch).toBe(true);
  expect(first.allowed).toBe(false);
  expect(
    previewWatchIdentityDecision(data, { ...input, confirmEpisodeMismatch: true }).allowed,
  ).toBe(true);
  data.media[1].providerIds = { Tmdb: "different" };
  const blocked = previewWatchIdentityDecision(data, { ...input, confirmEpisodeMismatch: true });
  expect(blocked.allowed).toBe(false);
  expect(blocked.canConfirmEpisodeMismatch).toBe(false);
});

it("deduplicates history reasons without showing an open-search prompt on completed links", () => {
  const data = snapshot();
  data.identityLinks = { "legacy:old:film": "new" };
  data.identityConflicts = [
    { fromItemId: "legacy:old:film", toItemId: "new", reason: "外部身份矛盾" },
    { fromItemId: "new", toItemId: "legacy:old:film", reason: "外部身份矛盾" },
  ];
  const ticket = buildWatchIdentityCases(data).find((item) => item.id === "legacy:old:film")!;
  expect(ticket.reasons.filter((reason) => reason === "外部身份矛盾")).toHaveLength(1);
  expect(ticket.reasons.some((reason) => reason.includes("请人工搜索"))).toBe(false);
});

it("never permits a manual alias return into a legacy or departed target", () => {
  const data = snapshot();
  data.identityLinks = { "legacy:old:film": "new" };
  data.records = [];
  data.backfill = [];
  data.confirmations = [];
  data.candidates = [];
  data.corrections = { records: {}, items: {} };
  const reversed = previewWatchIdentityDecision(data, {
    action: "link",
    fromItemId: "new",
    toItemId: "legacy:old:film",
  });
  expect(reversed.allowed).toBe(false);
  expect(reversed.reasons).toContain("目标作品必须属于当前服务");
  data.media[0].id = "retired";
  data.media[0].sourceId = "current";
  data.identityLinks = { retired: "new" };
  const departed = previewWatchIdentityDecision(data, {
    action: "link",
    fromItemId: "new",
    toItemId: "retired",
  });
  expect(departed.reasons).toContain("目标作品必须属于当前服务");
});

it("keeps a denied pair closed when another conflict appears or reverse evidence repeats", () => {
  const data = snapshot();
  data.identityConflicts = [{ fromItemId: "legacy:old:film", toItemId: "new", reason: "旧理由" }];
  const input = { action: "dismiss" as const, fromItemId: "legacy:old:film", toItemId: "new" };
  const dismissed = applyWatchIdentityDecision(
    data,
    input,
    previewWatchIdentityDecision(data, input).token,
  );
  dismissed.identityConflicts = [
    { fromItemId: "legacy:old:film", toItemId: "other", reason: "新增第三候选" },
    { fromItemId: "new", toItemId: "legacy:old:film", reason: "反向重复" },
    { fromItemId: "legacy:old:film", toItemId: "new", reason: "改变后的临时文案" },
  ];
  expect(
    previewWatchIdentityDecision(dismissed, {
      action: "link",
      fromItemId: "legacy:old:film",
      toItemId: "new",
    }).reasons,
  ).toContain("这对作品已判定不是同一作品");
  expect(isSafeAutomaticLink(dismissed, dismissed.media[0], dismissed.media[1])).toBe(false);
  dismissed.identityConflicts = [];
  const historical = buildWatchIdentityCases(dismissed).find(
    (item) => item.id === "legacy:old:film",
  );
  expect(historical?.status).toBe("dismissed");
});

it("blocks dismissing one ItemId as itself but permits deferring its identity review", () => {
  const data = snapshot();
  data.identityConflicts = [{ fromItemId: "new", toItemId: "new", reason: "同 ID 刮削改变" }];
  expect(
    previewWatchIdentityDecision(data, { action: "dismiss", fromItemId: "new", toItemId: "new" })
      .allowed,
  ).toBe(false);
  expect(previewWatchIdentityDecision(data, { action: "defer", fromItemId: "new" }).allowed).toBe(
    true,
  );
  expect(buildWatchIdentityCases(data).some((item) => item.id === "new")).toBe(true);
});
