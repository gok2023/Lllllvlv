import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
// @ts-expect-error The test runtime includes jsdom without its declaration package.
import { JSDOM } from "jsdom";
import { expect, it, vi } from "vitest";

const source = readFileSync(resolve("web/watch-statistics.js"), "utf8");
const start = source.indexOf("  let identityCases = [];");
const end = source.indexOf('  $("printBtn").onclick', start);
if (start < 0 || end < 0) throw new Error("Identity center block missing");
const block = source.slice(start, end);

it("renders server recommendations and history, previews impact, then submits a token-bound decision", async () => {
  const ids = [
    "linkMediaBtn",
    "linkMediaDialog",
    "linkCancel",
    "identitySearch",
    "identityStatus",
    "identityStatusPills",
    "identityCount",
    "identityList",
    "identityDetail",
    "identityTitle",
    "identityReasons",
    "identityFrom",
    "identityFromName",
    "identityFromAssets",
    "identityRecommendation",
    "identityRecommendations",
    "identityTargetSearchWrap",
    "identityMoreDetails",
    "identityAllReasons",
    "identityTargetSearch",
    "identityTarget",
    "identityTargetInfo",
    "identityTargetName",
    "identityTargetAssets",
    "identityHistory",
    "identityPreviewLink",
    "identityPreviewDismiss",
    "identityPreviewDefer",
    "identityPreviewArchive",
    "identityPreviewRestore",
    "identityImpact",
    "identityCommit",
    "identityEpisodeReview",
    "identityEpisodeReviewCheck",
    "identityError",
  ];
  const dom = new JSDOM(
    `<body>${ids
      .map((id) =>
        id === "identityStatus"
          ? `<select id="${id}"><option value="active">active</option><option value="all">all</option></select>`
          : id === "identityTarget"
            ? `<select id="${id}"></select>`
            : id === "identitySearch" || id === "identityTargetSearch"
              ? `<input id="${id}">`
              : `<div id="${id}"></div>`,
      )
      .join("")}</body>`,
  );
  const document = dom.window.document;
  const $ = (id: string) => document.getElementById(id)!;
  (
    document.getElementById("linkMediaDialog") as HTMLElement & {
      showModal: () => void;
      close: () => void;
    }
  ).showModal = vi.fn();
  (document.getElementById("linkMediaDialog") as HTMLElement & { close: () => void }).close =
    vi.fn();
  const media = (id: string, name: string) => ({
    id,
    name,
    type: "Movie",
    genres: [],
    directors: [],
    played: false,
    playCount: 0,
  });
  const assets = { records: 1, confirmations: 1, backfill: 1, candidates: 0, corrections: 0 };
  const ticket = {
    id: "ticket-1",
    evidenceKey: "evidence-1",
    status: "pending",
    from: media("old", "旧片"),
    fromAssets: assets,
    recommended: {
      media: media("new", "新片"),
      score: 90,
      reasons: ["同一 TMDb"],
      blockedReasons: [],
      assets,
    },
    targets: [
      {
        media: media("new", "新片"),
        score: 90,
        reasons: ["同一 TMDb"],
        blockedReasons: [],
        assets,
      },
    ],
    reasons: ["换源待确认"],
    history: [{ decidedAt: "2026-11-29", action: "defer" }],
  };
  const api = {
    listWatchIdentityCases: vi.fn(async () => [ticket]),
    searchWatchIdentityTargets: vi.fn(async () => ticket.targets),
    previewWatchIdentityDecision: vi.fn(async (_input?: { confirmEpisodeMismatch?: boolean }) => ({
      token: "preview-token",
      allowed: true,
      reasons: ["资产将归入目标"],
      from: ticket.from,
      to: ticket.recommended.media,
      fromAssets: assets,
      toAssets: assets,
      evidenceKey: ticket.evidenceKey,
    })),
    decideWatchIdentity: vi.fn(async () => ({ media: [] })),
  };
  const applySnapshot = vi.fn();
  const center = runInNewContext(`${block}\n({loadIdentityCases,selectIdentityCase})`, {
    document,
    $,
    api,
    applySnapshot,
    crypto: { randomUUID: () => "operation-1" },
  }) as { loadIdentityCases: () => Promise<void>; selectIdentityCase: (ticket: unknown) => void };
  await center.loadIdentityCases();
  expect($("identityCount").textContent).toContain("1 / 1");
  expect($("identityList").firstElementChild?.classList.contains("is-selected")).toBe(true);
  expect($("identityList").firstElementChild?.children).toHaveLength(3);
  expect($("identityRecommendations").querySelectorAll(".identity-recommendation")).toHaveLength(1);
  expect($("identityStatusPills").querySelectorAll(".identity-pill").length).toBeGreaterThan(1);
  ($("identityStatusPills").querySelector('[data-status="all"]') as HTMLButtonElement).click();
  expect(($("identityStatus") as HTMLSelectElement).value).toBe("all");
  expect($("identityList").firstElementChild?.classList.contains("is-selected")).toBe(true);
  expect($("identityTargetSearchWrap").hidden).toBe(true);
  (
    $("identityRecommendations").querySelector(".identity-search-other") as HTMLButtonElement
  ).click();
  expect($("identityTargetSearchWrap").hidden).toBe(false);
  center.selectIdentityCase(ticket);
  expect($("identityTitle").textContent).not.toContain("ticket-1");
  expect($("identityFromName").textContent).toContain("旧片");
  expect($("identityTargetName").textContent).toContain("新片");
  expect($("identityFromAssets").textContent).toContain("播放 1");
  expect($("identityFrom").textContent).toContain("ticket-1");
  expect($("identityRecommendation").textContent).toContain("同一 TMDb");
  expect($("identityHistory").textContent).toContain("稍后处理");
  ($("identityPreviewLink") as HTMLElement).click();
  await vi.waitFor(() => expect($("identityImpact").textContent).toContain("资产将归入目标"));
  ($("identityCommit") as HTMLElement).click();
  await vi.waitFor(() => expect(api.decideWatchIdentity).toHaveBeenCalledOnce());
  expect(api.decideWatchIdentity).toHaveBeenCalledWith({
    decision: { fromItemId: "old", toItemId: "new", action: "link", operationId: "operation-1" },
    previewToken: "preview-token",
  });
  await vi.waitFor(() => expect(applySnapshot).toHaveBeenCalledOnce());
  api.previewWatchIdentityDecision.mockImplementation(
    async (input?: { confirmEpisodeMismatch?: boolean }) => ({
      token: "episode-preview",
      allowed: !!input?.confirmEpisodeMismatch,
      reasons: ["季集序号不同"],
      nextStep: "核对 Jellyfin 中的季集号",
      canConfirmEpisodeMismatch: !input?.confirmEpisodeMismatch,
      from: ticket.from,
      to: ticket.recommended.media,
      fromAssets: assets,
      toAssets: assets,
      evidenceKey: ticket.evidenceKey,
    }),
  );
  center.selectIdentityCase(ticket);
  ($("identityPreviewLink") as HTMLElement).click();
  await vi.waitFor(() => expect($("identityImpact").textContent).toContain("核对 Jellyfin"));
  expect($("identityEpisodeReview").hidden).toBe(false);
  ($("identityEpisodeReviewCheck") as HTMLInputElement).checked = true;
  ($("identityEpisodeReviewCheck") as HTMLInputElement).dispatchEvent(
    new dom.window.Event("change"),
  );
  await vi.waitFor(() =>
    expect(api.previewWatchIdentityDecision).toHaveBeenLastCalledWith({
      fromItemId: "old",
      toItemId: "new",
      action: "link",
      operationId: "operation-1",
      confirmEpisodeMismatch: true,
    }),
  );
  center.selectIdentityCase(ticket);
  ($("identityPreviewDismiss") as HTMLElement).click();
  await vi.waitFor(() => expect(api.previewWatchIdentityDecision).toHaveBeenCalledTimes(4));
  expect(api.previewWatchIdentityDecision).toHaveBeenLastCalledWith({
    fromItemId: "old",
    toItemId: "new",
    action: "dismiss",
    operationId: "operation-1",
  });
  ($("identitySearch") as HTMLInputElement).value = "unmatched";
  ($("identitySearch") as HTMLInputElement).dispatchEvent(new dom.window.Event("input"));
  expect($("identityDetail").hidden).toBe(true);
  expect(($(`identityCommit`) as HTMLButtonElement).disabled).toBe(true);
  const dismissed = {
    ...ticket,
    status: "dismissed",
    history: [{ decidedAt: "2026-11-29", action: "dismiss", toItemId: "new" }],
    targets: [
      ...ticket.targets,
      { media: media("other", "另一部"), score: 10, reasons: [], blockedReasons: [], assets },
    ],
  };
  center.selectIdentityCase(dismissed);
  ($("identityTarget") as HTMLSelectElement).value = "other";
  ($("identityPreviewRestore") as HTMLElement).click();
  await vi.waitFor(() =>
    expect(api.previewWatchIdentityDecision).toHaveBeenLastCalledWith({
      fromItemId: "old",
      toItemId: "new",
      action: "restore",
      operationId: "operation-1",
    }),
  );
  center.selectIdentityCase({
    ...ticket,
    status: "deferred",
    history: [{ decidedAt: "2026-11-29", action: "defer" }],
  });
  ($("identityPreviewRestore") as HTMLElement).click();
  await vi.waitFor(() =>
    expect(api.previewWatchIdentityDecision).toHaveBeenLastCalledWith({
      fromItemId: "old",
      action: "restore",
      operationId: "operation-1",
    }),
  );
  center.selectIdentityCase({ ...ticket, status: "linked-unknown" });
  expect($("identityPreviewLink").hidden).toBe(true);
  expect($("identityPreviewRestore").hidden).toBe(true);
});
