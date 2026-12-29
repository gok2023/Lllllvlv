export interface WatchMedia {
  id: string;
  name: string;
  type: string;
  seriesId?: string;
  seriesName?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  libraryId?: string;
  libraryName?: string;
  runtimeSec?: number;
  year?: number;
  genres: string[];
  directors: string[];
  played: boolean;
  playCount: number;
  lastPlayedAt?: string;
  positionSec?: number;
  providerIds?: Record<string, string>;
  sourceId?: string;
}
export interface WatchRecord {
  id: string;
  itemId: string;
  itemName: string;
  itemType: string;
  startAt: string;
  durationSec: number;
  clientName?: string;
  deviceName?: string;
  playbackMethod?: string;
  userId?: string;
  rawDate?: string;
  sourceKey?: string;
}
export interface WatchBackfill {
  itemId: string;
  durationSec: number;
  watchedAt?: string;
  /** Records already known when this estimate was created remain separate actual minutes. */
  baselineRecordIds?: string[];
  baselineAt?: string;
}
export interface WatchConfirmation {
  id: string;
  itemId: string;
  source: "initial" | "confirmed" | "rewatch" | "manual";
  confirmedAt?: string;
  evidenceIds: string[];
  estimatedDurationSec?: number;
  baselineAt?: string;
}
export interface WatchCandidate {
  itemId: string;
  evidenceIds: string[];
  status: "accumulating" | "pending" | "later" | "ignored";
}
export type WatchIdentityStatus =
  | "pending"
  | "linked-auto"
  | "linked-manual"
  | "linked-unknown"
  | "dismissed"
  | "deferred"
  | "asset-conflict"
  | "archived"
  | "confirmed";
export interface WatchIdentityAssetCounts {
  records: number;
  confirmations: number;
  backfill: number;
  candidates: number;
  corrections: number;
}
export interface WatchIdentityTarget {
  media: WatchMedia;
  score: number;
  reasons: string[];
  blockedReasons: string[];
  assets: WatchIdentityAssetCounts;
}
export interface WatchIdentityTicket {
  id: string;
  evidenceKey: string;
  status: WatchIdentityStatus;
  from: WatchMedia;
  fromAssets: WatchIdentityAssetCounts;
  recommended?: WatchIdentityTarget;
  targets: WatchIdentityTarget[];
  reasons: string[];
  history: WatchIdentityDecision[];
}
export interface WatchIdentityDecision {
  fromItemId: string;
  toItemId?: string;
  action: "dismiss" | "defer" | "archive" | "restore" | "link";
  /** Pair-specific archive: same work, independent watch histories. */
  confirmedSame?: true;
  evidenceKey: string;
  decidedAt: string;
  operationId?: string;
}
export interface WatchIdentityAutoLink {
  fromItemId: string;
  toItemId: string;
  evidenceKey: string;
  linkedAt: string;
}
export interface WatchIdentityDecisionInput {
  fromItemId: string;
  toItemId?: string;
  action: WatchIdentityDecision["action"];
  confirmedSame?: true;
  operationId?: string;
  confirmEpisodeMismatch?: boolean;
}
export interface WatchIdentityDecisionPreview {
  token: string;
  allowed: boolean;
  reasons: string[];
  nextStep?: string;
  canConfirmEpisodeMismatch?: boolean;
  canConfirmSeparately?: boolean;
  from: WatchMedia;
  to?: WatchMedia;
  fromAssets: WatchIdentityAssetCounts;
  toAssets?: WatchIdentityAssetCounts;
  evidenceKey: string;
}
export type WatchReviewAction =
  | { action: "confirm" | "ignore" | "later"; itemIds: string[] }
  | { action: "confirmDirect"; itemIds: string[] }
  | { action: "manual"; itemIds: string[]; totalCount: number; estimate: boolean }
  | { action: "revoke"; confirmationId: string }
  | (WatchBatchReviewInput & { token: string; operationId: string });
export interface WatchBatchReviewInput {
  action: "batch";
  itemIds: string[];
  mode: "set" | "increase" | "decrease" | "estimate";
  totalCount?: number;
  estimate?: boolean;
  estimated?: boolean;
}
export interface WatchBatchReviewPreview {
  token: string;
  itemCount: number;
  changedCount: number;
  countBefore: number;
  countAfter: number;
  countDelta: number;
  estimateBeforeSec: number;
  estimateAfterSec: number;
  estimateDeltaSec: number;
  actualDurationDeltaSec: 0;
  items: {
    itemId: string;
    beforeCount: number;
    afterCount: number;
    estimateDeltaSec: number;
    estimateBeforeSec: number;
    estimateAfterSec: number;
    estimatedBeforeCount: number;
    estimatedAfterCount: number;
    estimateUnavailable: boolean;
    changed: boolean;
  }[];
}
export interface WatchStatisticsSettings {
  gapMinutes: number;
  includeBackfill: boolean;
  excludeShort: boolean;
  rewatchMinutes?: number;
}
/** Renderer-only capabilities. Never stored in a watch archive. */
export interface WatchItemRequest {
  scope: string;
  itemId: string;
  action: "open" | "poster" | "cancel";
  size?: "wall";
  requestId?: string;
  seasonNumber?: number;
}
export type WatchItemResult =
  | { status: "opened" | "missing" | "session" | "offline" | "busy" | "cancelled" }
  | { status: "poster"; src: string; season: boolean };

export interface WatchStatisticsView extends WatchStatisticsSnapshot {
  /** Added by the main process only when presenting the current catalog. */
  itemLinks?: { scope: string; ids: string[] };
}
export interface WatchStatisticsSnapshot {
  serverId: string;
  refreshedAt: string;
  catalogRefreshedAt?: string;
  media: WatchMedia[];
  records: WatchRecord[];
  backfill: WatchBackfill[];
  settings: WatchStatisticsSettings;
  cursor?: string;
  libraries?: { id: string; name: string }[];
  corrections?: { records: Record<string, string>; items: Record<string, string> };
  confirmations?: WatchConfirmation[];
  candidates?: WatchCandidate[];
  appliedReviewIds?: string[];
  revokedConfirmationIds?: string[];
  identityLinks?: Record<string, string>;
  identityConflicts?: { fromItemId: string; toItemId: string; reason: string }[];
  identityDecisions?: WatchIdentityDecision[];
  /** Provenance for automatic links created after identity tickets were introduced. */
  identityAutoLinks?: WatchIdentityAutoLink[];
  /** IDs observed in the latest complete catalog scan; absent in older archives. */
  catalogItemIds?: string[];
}
export interface WatchStatisticsImportPreview {
  version: number;
  records: number;
  backfill: number;
  media: number;
  confirmations?: number;
  candidates?: number;
  corrections?: number;
  identityLinks?: number;
  conflicts?: number;
  missingLibraryCorrections?: number;
  added?: number;
  duplicates?: number;
  linked?: number;
  unlinked?: number;
  earliestAt?: string;
  latestAt?: string;
  exportedAt?: string;
}
