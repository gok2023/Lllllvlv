import { createHash } from "node:crypto";
import type {
  WatchIdentityAssetCounts,
  WatchIdentityDecisionInput,
  WatchIdentityDecisionPreview,
  WatchIdentityTarget,
  WatchIdentityTicket,
  WatchMedia,
  WatchStatisticsSnapshot,
} from "../../src/shared/watch-statistics";

const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const normalized = (value: string) =>
  value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}\s]+/gu, "");
export const providerKeys = (media: WatchMedia) =>
  Object.entries(media.providerIds ?? {})
    .filter(([key, value]) => /^(tmdb|imdb|tvdb)$/i.test(key) && value)
    .map(([key, value]) => `${media.type}:${key.toLowerCase()}:${value.toLowerCase()}`);
// Ignore placeholder IDs in suggestions without changing the saved pair fingerprints.
const candidateKeys = (media: WatchMedia) =>
  providerKeys(media).filter((key) => !/:\s*(?:none|null)?\s*$/.test(key));
const movieAndEpisode = (a: WatchMedia, b: WatchMedia) =>
  (a.type === "Movie" && b.type === "Episode") || (a.type === "Episode" && b.type === "Movie");
export const providerCompatible = (left: WatchMedia, right: WatchMedia) => {
  const ids = (media: WatchMedia) =>
    new Map(
      Object.entries(media.providerIds ?? {})
        .filter(([key, value]) => /^(tmdb|imdb|tvdb)$/i.test(key) && value)
        .map(([key, value]) => [key.toLowerCase(), value.toLowerCase()]),
    );
  const a = ids(left),
    b = ids(right);
  return [...a].every(([key, value]) => !b.has(key) || b.get(key) === value);
};
export const canAutoLink = (from: WatchMedia, to: WatchMedia) =>
  from.type === to.type &&
  providerCompatible(from, to) &&
  candidateKeys(from).some((key) => candidateKeys(to).includes(key)) &&
  (from.type !== "Episode" ||
    (from.seasonNumber != null &&
      from.episodeNumber != null &&
      from.seasonNumber === to.seasonNumber &&
      from.episodeNumber === to.episodeNumber));

export function isSafeAutomaticLink(
  snapshot: WatchStatisticsSnapshot,
  from: WatchMedia,
  to: WatchMedia,
  seriesMatched = false,
): boolean {
  if (from.type !== to.type || !providerCompatible(from, to)) return false;
  const strong =
    from.type === "Episode"
      ? seriesMatched &&
        from.seasonNumber != null &&
        from.episodeNumber != null &&
        from.seasonNumber === to.seasonNumber &&
        from.episodeNumber === to.episodeNumber
      : providerKeys(from).some((key) => providerKeys(to).includes(key));
  return strong && blocked(snapshot, from, to).length === 0;
}

export const identityAssets = (
  snapshot: WatchStatisticsSnapshot,
  id: string,
): WatchIdentityAssetCounts => ({
  records: snapshot.records.filter((item) => item.itemId === id).length,
  confirmations: (snapshot.confirmations ?? []).filter((item) => item.itemId === id).length,
  backfill: snapshot.backfill.filter((item) => item.itemId === id).length,
  candidates: (snapshot.candidates ?? []).filter((item) => item.itemId === id).length,
  corrections:
    Number(Boolean(snapshot.corrections?.items[id])) +
    snapshot.records.filter((item) => item.itemId === id && snapshot.corrections?.records[item.id])
      .length,
});
const assetIndex = (snapshot: WatchStatisticsSnapshot) => {
  const map = new Map<string, WatchIdentityAssetCounts>();
  const at = (id: string) => {
    let value = map.get(id);
    if (!value) {
      value = { records: 0, confirmations: 0, backfill: 0, candidates: 0, corrections: 0 };
      map.set(id, value);
    }
    return value;
  };
  for (const item of snapshot.records) {
    at(item.itemId).records++;
    if (snapshot.corrections?.records[item.id]) at(item.itemId).corrections++;
  }
  for (const item of snapshot.confirmations ?? []) at(item.itemId).confirmations++;
  for (const item of snapshot.backfill) at(item.itemId).backfill++;
  for (const item of snapshot.candidates ?? []) at(item.itemId).candidates++;
  for (const id of Object.keys(snapshot.corrections?.items ?? {})) at(id).corrections++;
  return map;
};
const nameSimilarity = (a: string, b: string) => {
  const left = normalized(a),
    right = normalized(b);
  if (left.length < 4 || right.length < 4) return 0;
  if (left === right) return 1;
  let common = 0;
  while (common < Math.min(left.length, right.length) && left[common] === right[common]) common++;
  return common / Math.max(left.length, right.length);
};
const substantive = (media: WatchMedia) => [
  media.id,
  media.type,
  normalized(media.name),
  media.year,
  media.runtimeSec && Math.round(media.runtimeSec / 60),
  media.seriesId,
  media.seasonNumber,
  media.episodeNumber,
  providerKeys(media).sort(),
];
const pairKey = (snapshot: WatchStatisticsSnapshot, from: WatchMedia, to?: WatchMedia) =>
  hash([
    snapshot.serverId,
    ...(to
      ? [from, to].sort((a, b) => a.id.localeCompare(b.id)).map(substantive)
      : [substantive(from)]),
  ]);
const pairId = (a: string, b: string) => [a, b].sort().join("\u0000");
export const identityEvidenceKey = (
  snapshot: WatchStatisticsSnapshot,
  from: WatchMedia,
  to: WatchMedia,
) => pairKey(snapshot, from, to);
const blocked = (
  snapshot: WatchStatisticsSnapshot,
  from: WatchMedia,
  to: WatchMedia,
  assets = assetIndex(snapshot),
  initial = new Set(
    (snapshot.confirmations ?? [])
      .filter((item) => item.source === "initial")
      .map((item) => item.itemId),
  ),
  confirmEpisodeMismatch = false,
) => {
  const reasons: string[] = [];
  const returningToAlias =
    snapshot.identityLinks?.[to.id] === from.id &&
    !Object.values(assets.get(to.id) ?? {}).some(Boolean);
  if (from.id === to.id) reasons.push("作品类别或目标无效");
  else if (movieAndEpisode(from, to)) reasons.push("一边是电影，另一边是单集");
  else if (from.type !== to.type) reasons.push("作品类别或目标无效");
  if (
    to.id.startsWith("legacy:") ||
    (to.sourceId && to.sourceId !== snapshot.serverId) ||
    (snapshot.catalogItemIds && !snapshot.catalogItemIds.includes(to.id))
  )
    reasons.push("目标作品必须属于当前服务");
  if (!providerCompatible(from, to)) reasons.push("外部身份矛盾");
  if (
    !confirmEpisodeMismatch &&
    from.type === "Episode" &&
    ((from.seasonNumber != null &&
      to.seasonNumber != null &&
      from.seasonNumber !== to.seasonNumber) ||
      (from.episodeNumber != null &&
        to.episodeNumber != null &&
        from.episodeNumber !== to.episodeNumber))
  )
    reasons.push("单集季集序号矛盾");
  if (assets.get(from.id)?.backfill && assets.get(to.id)?.backfill)
    reasons.push("双方已有独立历史估算");
  if (initial.has(from.id) && initial.has(to.id)) reasons.push("双方已有独立首次观看确认");
  if (assets.get(from.id)?.candidates && assets.get(to.id)?.candidates)
    reasons.push("双方已有独立待处理证据");
  const a = snapshot.corrections?.items[from.id],
    b = snapshot.corrections?.items[to.id];
  if (a && b && a !== b) reasons.push("双方媒体库修正矛盾");
  if (snapshot.identityLinks?.[from.id] && snapshot.identityLinks[from.id] !== to.id)
    reasons.push("旧作品已有不同关联");
  const seen = new Set<string>();
  let cursor: string | undefined = to.id;
  while (cursor && !seen.has(cursor)) {
    if (cursor === from.id) {
      if (!returningToAlias) reasons.push("作品关联形成循环");
      break;
    }
    seen.add(cursor);
    cursor = snapshot.identityLinks?.[cursor];
  }
  const latest = (snapshot.identityDecisions ?? [])
    .filter(
      (entry) =>
        entry.toItemId &&
        pairId(entry.fromItemId, entry.toItemId) === pairId(from.id, to.id) &&
        entry.evidenceKey === pairKey(snapshot, from, to),
    )
    .at(-1);
  if (latest?.action === "dismiss") reasons.push("这对作品已判定不是同一作品");
  if (latest?.confirmedSame) reasons.push("已确认是同一作品，观看记录分开保留");
  return reasons;
};
// These differences prevent moving history, but do not invalidate the selected pair.
const reviewable = new Set([
  "一边是电影，另一边是单集",
  "外部身份矛盾",
  "单集季集序号矛盾",
  "双方已有独立历史估算",
  "双方已有独立首次观看确认",
  "双方已有独立待处理证据",
  "双方媒体库修正矛盾",
]);
const rank = (
  snapshot: WatchStatisticsSnapshot,
  from: WatchMedia,
  to: WatchMedia,
  assets = { records: 0, confirmations: 0, backfill: 0, candidates: 0, corrections: 0 },
  allAssets = assetIndex(snapshot),
  initial?: Set<string>,
): WatchIdentityTarget => {
  let score = 0;
  const reasons: string[] = [];
  if (canAutoLink(from, to)) {
    score += 100;
    reasons.push("外部标识一致");
  } else if (candidateKeys(from).some((key) => candidateKeys(to).includes(key))) {
    score += 65;
    reasons.push("部分外部标识一致");
  }
  if (
    from.type === "Episode" &&
    from.seasonNumber === to.seasonNumber &&
    from.episodeNumber === to.episodeNumber &&
    from.seasonNumber != null
  ) {
    score += 25;
    reasons.push("季集号一致");
  }
  const similarity = nameSimilarity(from.name, to.name);
  if (similarity === 1) {
    score += 15;
    reasons.push("名称一致，仅供人工核对");
  } else if (similarity >= 0.8) {
    score += 10;
    reasons.push("名称接近，仅供人工核对");
  }
  if (from.year && from.year === to.year) {
    score += 5;
    reasons.push("年份一致");
  }
  if (from.runtimeSec && to.runtimeSec && Math.abs(from.runtimeSec - to.runtimeSec) <= 120) {
    score += 5;
    reasons.push("片长接近");
  }
  return {
    media: to,
    score,
    reasons,
    blockedReasons: blocked(snapshot, from, to, allAssets, initial),
    assets,
  };
};
export function searchWatchIdentityTargets(
  snapshot: WatchStatisticsSnapshot,
  fromItemId: string,
  query = "",
  prebuiltAssets = assetIndex(snapshot),
  explicit = new Set<string>(),
  pool = snapshot.media,
  initial = new Set(
    (snapshot.confirmations ?? [])
      .filter((item) => item.source === "initial")
      .map((item) => item.itemId),
  ),
) {
  const from = snapshot.media.find((item) => item.id === fromItemId);
  if (!from) return [];
  const term = normalized(query);
  if (query.trim() && !term) return [];
  const fromKeys = candidateKeys(from);
  const catalog = snapshot.catalogItemIds && new Set(snapshot.catalogItemIds);
  return pool
    .filter(
      (to) =>
        to.id !== from.id &&
        (to.type === from.type || (term && movieAndEpisode(from, to))) &&
        !to.id.startsWith("legacy:") &&
        (!to.sourceId || to.sourceId === snapshot.serverId) &&
        (!catalog || catalog.has(to.id)) &&
        (term
          ? [
              to.id,
              to.name,
              to.seriesName ?? "",
              String(to.year ?? ""),
              ...(to.type === "Episode" && to.seasonNumber != null && to.episodeNumber != null
                ? [`${to.seriesName ?? ""} S${to.seasonNumber}E${to.episodeNumber}`]
                : []),
              ...candidateKeys(to),
            ].some((value) => normalized(value).includes(term))
          : explicit.has(to.id) ||
            fromKeys.some((key) => candidateKeys(to).includes(key)) ||
            (from.type === "Episode" &&
              from.seriesId === to.seriesId &&
              from.seriesId != null &&
              from.seasonNumber === to.seasonNumber &&
              from.episodeNumber === to.episodeNumber) ||
            nameSimilarity(from.name, to.name) >= 0.8),
    )
    .map((to) => {
      const target = rank(snapshot, from, to, prebuiltAssets.get(to.id), prebuiltAssets, initial);
      if (term) {
        const title = normalized(to.name);
        if (title === term) target.score += 100;
        else if (title.includes(term)) target.score += 15;
      }
      if (explicit.has(to.id)) {
        target.score += 200;
        target.reasons.unshift("已有身份冲突记录或关联");
      }
      return target;
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.media.name.localeCompare(b.media.name) ||
        a.media.id.localeCompare(b.media.id),
    )
    .slice(0, 30);
}
export function buildWatchIdentityCases(snapshot: WatchStatisticsSnapshot): WatchIdentityTicket[] {
  const ids = new Set<string>();
  const catalog = snapshot.catalogItemIds && new Set(snapshot.catalogItemIds);
  const assets = assetIndex(snapshot);
  const initial = new Set(
    (snapshot.confirmations ?? [])
      .filter((item) => item.source === "initial")
      .map((item) => item.itemId),
  );
  const byProvider = new Map<string, WatchMedia[]>();
  const byEpisode = new Map<string, WatchMedia[]>();
  const byNamePrefix = new Map<string, WatchMedia[]>();
  const byId = new Map(snapshot.media.map((item) => [item.id, item]));
  for (const item of snapshot.media) {
    for (const key of candidateKeys(item))
      byProvider.set(key, [...(byProvider.get(key) ?? []), item]);
    const name = normalized(item.name);
    if (name.length >= 4)
      byNamePrefix.set(name.slice(0, 4), [...(byNamePrefix.get(name.slice(0, 4)) ?? []), item]);
    if (
      item.type === "Episode" &&
      item.seriesId &&
      item.seasonNumber != null &&
      item.episodeNumber != null
    ) {
      const key = `${item.seriesId}:${item.seasonNumber}:${item.episodeNumber}`;
      byEpisode.set(key, [...(byEpisode.get(key) ?? []), item]);
    }
  }
  for (const item of snapshot.media) {
    const counts = assets.get(item.id);
    if (
      (item.id.startsWith("legacy:") ||
        (item.sourceId && item.sourceId !== snapshot.serverId) ||
        (catalog && !catalog.has(item.id))) &&
      counts &&
      Object.values(counts).some(Boolean)
    )
      ids.add(item.id);
  }
  const conflictTargets = new Map<string, Set<string>>();
  const preferOld = (id: string) => {
    const item = byId.get(id);
    return (
      Number(id.startsWith("legacy:")) * 4 +
      Number(Boolean(item?.sourceId && item.sourceId !== snapshot.serverId)) * 2 +
      Number(Boolean(catalog && !catalog.has(id)))
    );
  };
  const pairs = new Map<string, { from: string; to: string }>();
  for (const conflict of snapshot.identityConflicts ?? []) {
    const key = pairId(conflict.fromItemId, conflict.toItemId);
    const prior = pairs.get(key);
    if (!prior || preferOld(conflict.fromItemId) > preferOld(prior.from))
      pairs.set(key, { from: conflict.fromItemId, to: conflict.toItemId });
  }
  for (const { from, to } of pairs.values()) {
    ids.add(from);
    const targets = conflictTargets.get(from) ?? new Set<string>();
    if (from !== to) targets.add(to);
    conflictTargets.set(from, targets);
  }
  for (const id of Object.keys(snapshot.identityLinks ?? {})) ids.add(id);
  for (const decision of snapshot.identityDecisions ?? [])
    ids.add(
      decision.toItemId
        ? (pairs.get(pairId(decision.fromItemId, decision.toItemId))?.from ?? decision.fromItemId)
        : decision.fromItemId,
    );
  return [...ids]
    .flatMap((id) => {
      const from: WatchMedia | undefined =
        byId.get(id) ??
        ((): WatchMedia | undefined => {
          if (!snapshot.identityLinks?.[id] && !conflictTargets.has(id)) return undefined;
          return {
            id,
            name: `源作品已不在档案：${id}`,
            type: "Unknown",
            genres: [],
            directors: [],
            played: false,
            playCount: 0,
          } satisfies WatchMedia;
        })();
      if (!from) return [];
      const explicit = new Set(conflictTargets.get(id) ?? []);
      if (snapshot.identityLinks?.[id]) explicit.add(snapshot.identityLinks[id]);
      const history = (snapshot.identityDecisions ?? []).filter(
        (entry) =>
          entry.fromItemId === id ||
          (entry.toItemId === id && conflictTargets.get(id)?.has(entry.fromItemId)),
      );
      const last = history.at(-1);
      const partner = last?.fromItemId === id ? last.toItemId : last?.fromItemId;
      const lastTarget = partner ? byId.get(partner) : undefined;
      const remembered =
        lastTarget && last?.evidenceKey === pairKey(snapshot, from, lastTarget)
          ? lastTarget
          : undefined;
      const confirmed = last?.confirmedSame ? remembered : undefined;
      if (remembered) explicit.add(remembered.id);
      const candidateIds = new Set<string>();
      for (const key of candidateKeys(from))
        for (const item of byProvider.get(key) ?? []) candidateIds.add(item.id);
      const name = normalized(from.name);
      if (name.length >= 4)
        for (const item of byNamePrefix.get(name.slice(0, 4)) ?? []) candidateIds.add(item.id);
      if (
        from.type === "Episode" &&
        from.seriesId &&
        from.seasonNumber != null &&
        from.episodeNumber != null
      )
        for (const item of byEpisode.get(
          `${from.seriesId}:${from.seasonNumber}:${from.episodeNumber}`,
        ) ?? [])
          candidateIds.add(item.id);
      for (const targetId of explicit) candidateIds.add(targetId);
      const pool = [...candidateIds]
        .map((key) => byId.get(key))
        .filter((item): item is WatchMedia => !!item);
      const targets = byId.has(id)
        ? searchWatchIdentityTargets(snapshot, id, "", assets, explicit, pool, initial)
        : pool
            .filter((item) => explicit.has(item.id))
            .map((item) => rank(snapshot, from, item, assets.get(item.id), assets, initial));
      const linked = snapshot.identityLinks?.[id];
      const suggested = targets.find(
        (item) =>
          !item.blockedReasons.includes("这对作品已判定不是同一作品") &&
          (item.score >= 65 || explicit.has(item.media.id)),
      );
      const chosen = linked
        ? byId.get(linked)
        : (confirmed ?? (last?.action === "dismiss" && !suggested ? remembered : undefined));
      const target = chosen
        ? (targets.find((item) => item.media.id === chosen.id) ??
          rank(snapshot, from, chosen, assets.get(chosen.id), assets, initial))
        : linked
          ? undefined
          : suggested;
      const evidenceKey = pairKey(snapshot, from, target?.media);
      const current =
        (!target || lastTarget?.id === target.media.id || !lastTarget) &&
        last?.evidenceKey === pairKey(snapshot, from, lastTarget || undefined)
          ? last
          : undefined;
      const reasons = (snapshot.identityConflicts ?? [])
        .filter(
          (entry) =>
            entry.fromItemId === id ||
            (entry.toItemId === id && conflictTargets.get(id)?.has(entry.fromItemId)),
        )
        .map((entry) => entry.reason);
      if (!byId.has(id)) reasons.push("源作品元数据缺失，仅保留旧 ID；请先恢复或核对原档案");
      const status = linked
        ? history.some((entry) => entry.action === "link")
          ? "linked-manual"
          : (snapshot.identityAutoLinks ?? []).some(
                (entry) => entry.fromItemId === id && entry.toItemId === linked,
              )
            ? "linked-auto"
            : "linked-unknown"
        : confirmed
          ? "confirmed"
          : current?.action === "dismiss"
            ? "dismissed"
            : current?.action === "defer"
              ? "deferred"
              : current?.action === "archive" && !current.confirmedSame
                ? "archived"
                : target?.blockedReasons.length
                  ? "asset-conflict"
                  : "pending";
      if (!target && (status === "pending" || status === "asset-conflict"))
        reasons.push(
          targets.length ? "仅有名称等弱候选，请人工搜索并核对" : "没有推荐候选，请搜索当前作品",
        );
      return [
        {
          id,
          evidenceKey,
          status,
          from,
          fromAssets: assets.get(id) ?? identityAssets(snapshot, id),
          recommended: target,
          targets,
          reasons: [...new Set(reasons)],
          history,
        } satisfies WatchIdentityTicket,
      ];
    })
    .sort((a, b) => {
      const priority = (ticket: WatchIdentityTicket) =>
        (ticket.status === "asset-conflict" ? 1000 : 0) +
        Object.values(ticket.fromAssets).reduce((sum, count) => sum + count, 0) * 10 +
        (ticket.recommended?.score ?? 0);
      return priority(b) - priority(a) || a.id.localeCompare(b.id);
    });
}
export function previewWatchIdentityDecision(
  snapshot: WatchStatisticsSnapshot,
  input: WatchIdentityDecisionInput,
): WatchIdentityDecisionPreview {
  if (!["link", "dismiss", "defer", "archive", "restore"].includes(input.action))
    throw new Error("身份操作无效");
  const from = snapshot.media.find((item) => item.id === input.fromItemId);
  if (!from) throw new Error("旧作品不存在");
  const to = input.toItemId ? snapshot.media.find((item) => item.id === input.toItemId) : undefined;
  const sameCommitted =
    input.action === "link" &&
    to &&
    snapshot.identityLinks?.[from.id] === to.id &&
    !Object.values(identityAssets(snapshot, from.id)).some(Boolean);
  const unconfirmed =
    (input.action === "link" || input.confirmedSame) && to && !sameCommitted
      ? blocked(snapshot, from, to)
      : [];
  const canConfirmSeparately =
    !!to &&
    unconfirmed.length > 0 &&
    unconfirmed.every((reason) => reviewable.has(reason)) &&
    !snapshot.identityLinks?.[from.id] &&
    !snapshot.identityLinks?.[to.id];
  let reasons: string[] = [];
  if (input.confirmedSame) {
    if (input.action !== "archive" || !canConfirmSeparately) reasons.push("请重新选择要确认的作品");
  } else if (input.action === "link") {
    if (!to) reasons.push("请选择当前作品");
    else if (!sameCommitted)
      reasons = input.confirmEpisodeMismatch
        ? blocked(snapshot, from, to, undefined, undefined, true)
        : unconfirmed;
  } else if (input.action === "dismiss") {
    if (!to) reasons.push("请选择要否定的候选作品");
    else if (to.id === from.id)
      reasons.push("同一 ItemId 不能判定为两部作品，请核对刮削身份或暂存");
  }
  const canConfirmEpisodeMismatch =
    unconfirmed.length === 1 && unconfirmed[0] === "单集季集序号矛盾";
  const evidenceKey = pairKey(snapshot, from, to);
  const nextStep = reasons.some((reason) => /估算|确认|待处理|修正/.test(reason))
    ? "可以只确认作品，观看记录分开保留。"
    : reasons.some((reason) => /外部身份|季集|类别/.test(reason))
      ? "请核对 Jellyfin 里的片名和季集号。"
      : reasons.length
        ? "请选择媒体库里的其他作品，或稍后处理。"
        : undefined;
  const { operationId: _operationId, ...decision } = input;
  return {
    token: hash([
      decision,
      evidenceKey,
      identityAssets(snapshot, from.id),
      to && identityAssets(snapshot, to.id),
      reasons,
      snapshot.identityLinks,
    ]),
    allowed: !reasons.length,
    reasons,
    nextStep,
    canConfirmEpisodeMismatch,
    canConfirmSeparately,
    from,
    to,
    fromAssets: identityAssets(snapshot, from.id),
    toAssets: to && identityAssets(snapshot, to.id),
    evidenceKey,
  };
}
export function applyWatchIdentityDecision(
  snapshot: WatchStatisticsSnapshot,
  input: WatchIdentityDecisionInput,
  token: string,
): WatchStatisticsSnapshot {
  const preview = previewWatchIdentityDecision(snapshot, input);
  if (preview.token !== token) throw new Error("身份预览已过期，请重新核对");
  if (!preview.allowed) throw new Error(preview.reasons.join("；"));
  if (
    input.action === "link" &&
    input.toItemId &&
    snapshot.identityLinks?.[input.fromItemId] === input.toItemId &&
    !Object.values(identityAssets(snapshot, input.fromItemId)).some(Boolean)
  )
    return snapshot;
  const result = structuredClone(snapshot);
  const now = new Date().toISOString();
  result.identityDecisions = [
    ...(result.identityDecisions ?? []),
    {
      ...input,
      evidenceKey: preview.evidenceKey,
      decidedAt: now,
    },
  ];
  if (input.action !== "link" || !input.toItemId) return result;
  const from = input.fromItemId,
    to = input.toItemId;
  result.identityLinks = { ...result.identityLinks, [from]: to };
  for (const [alias, target] of Object.entries(result.identityLinks))
    if (target === from) result.identityLinks[alias] = to;
  result.identityConflicts = result.identityConflicts?.filter(
    (entry) => entry.fromItemId !== from && entry.toItemId !== from,
  );
  result.records = result.records.map((item) =>
    item.itemId === from ? { ...item, itemId: to } : item,
  );
  result.backfill = result.backfill.map((item) =>
    item.itemId === from ? { ...item, itemId: to } : item,
  );
  result.confirmations = result.confirmations?.map((item) =>
    item.itemId === from ? { ...item, itemId: to } : item,
  );
  result.candidates = result.candidates?.map((item) =>
    item.itemId === from ? { ...item, itemId: to } : item,
  );
  if (result.corrections?.items[from]) {
    result.corrections.items[to] = result.corrections.items[from];
    delete result.corrections.items[from];
  }
  result.refreshedAt = now;
  return result;
}

export function mapIdentityDecisionForImport(
  snapshot: WatchStatisticsSnapshot,
  decision: NonNullable<WatchStatisticsSnapshot["identityDecisions"]>[number],
  mapId: (id: string) => string,
) {
  const fromItemId = mapId(decision.fromItemId);
  const toItemId = decision.toItemId && mapId(decision.toItemId);
  const from = snapshot.media.find((item) => item.id === fromItemId);
  const to = toItemId && snapshot.media.find((item) => item.id === toItemId);
  return {
    ...decision,
    fromItemId,
    toItemId,
    evidenceKey: from ? pairKey(snapshot, from, to || undefined) : decision.evidenceKey,
  };
}
