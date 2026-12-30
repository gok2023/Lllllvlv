import { useEffect, useMemo, useRef, useState } from "react";
import type { DesktopAPI } from "../../shared/types";
import type { WatchItemResult } from "../../shared/watch-statistics";
import { sheetSize, type Cover } from "./composition";

type Thumbnail = { src: string | null; primary: boolean; season?: number };
type Pending = { requestId: string; season?: number };

export function useWallPosters(
  watchItem: DesktopAPI["watchItem"],
  scope: string | undefined,
  visible: Cover[],
  enabled: boolean,
  newestFirst: boolean,
) {
  // The containing dialog is scoped to one account. Series art can span seasons.
  // A season fallback or a confirmed miss only describes the season we asked for.
  const [cache, setCache] = useState(new Map<string, Thumbnail>());
  const pending = useRef(new Map<string, Pending>());
  const failed = useRef(new Map<string, number | undefined>());
  const wanted = useMemo(() => {
    const requests = new Map<string, number | undefined>();
    if (enabled && scope) {
      for (const { first } of visible)
        if (first.linked) requests.set(first.work, first.seasonNumber);
    }
    return requests;
  }, [enabled, scope, visible]);
  const posters = useMemo(() => {
    const result = new Map<string, string | null>();
    for (const [itemId, season] of wanted) {
      const hit = cache.get(itemId);
      if (hit && (hit.primary || hit.season === season)) result.set(itemId, hit.src);
    }
    return result;
  }, [cache, wanted]);

  useEffect(() => {
    const jobs = pending.current;
    const skipped = failed.current;
    return () => {
      if (scope) {
        for (const [itemId, { requestId }] of jobs)
          void watchItem({ scope, itemId, requestId, action: "cancel" }).catch(() => {});
      }
      jobs.clear();
      skipped.clear();
    };
  }, [scope, watchItem]);

  const current = useRef(wanted);
  const started = useRef<typeof wanted | null>(null);
  useEffect(() => {
    current.current = wanted;
    if (!scope) return;
    const jobs = pending.current;
    const skipped = failed.current;
    const needed = (id: string, season?: number) => wanted.has(id) && wanted.get(id) === season;
    for (const [itemId, { requestId, season }] of jobs) {
      if (needed(itemId, season)) continue;
      jobs.delete(itemId);
      void watchItem({ scope, itemId, requestId, action: "cancel" }).catch(() => {});
    }
    // Transient failures suppress retries only for this uninterrupted appearance.
    for (const [id, season] of skipped) if (!needed(id, season)) skipped.delete(id);
    if (!wanted.size || wanted.size === posters.size + skipped.size) return;
    // Debounce navigation once. A wall of 96 jackets should not pay that delay
    // again every time one of its three request slots becomes available.
    const delay = started.current === wanted ? 16 : 80;
    const timer = window.setTimeout(() => {
      started.current = wanted;
      // Load today's foreground first while playing, then follow reading order on the wall.
      for (let i = 0; i < visible.length && jobs.size < 3; i++) {
        const { work: itemId, seasonNumber } =
          visible[newestFirst ? visible.length - 1 - i : i].first;
        if (!wanted.has(itemId) || jobs.has(itemId) || posters.has(itemId) || skipped.has(itemId))
          continue;
        const requestId = crypto.randomUUID();
        jobs.set(itemId, { requestId, season: seasonNumber });
        const received = (result: WatchItemResult) => {
          if (jobs.get(itemId)?.requestId !== requestId) return;
          jobs.delete(itemId);
          if (result.status !== "poster" && result.status !== "missing") {
            skipped.set(itemId, seasonNumber);
            // Release the slot for the next visible cover without caching a network error.
            setCache((previous) => new Map(previous));
            return;
          }
          const src = result.status === "poster" ? result.src : null;
          const primary = result.status === "poster" && !result.season;
          const showing = current.current;
          setCache((previous) => {
            const next = new Map(previous);
            next.set(itemId, { src, primary, season: seasonNumber });
            if (next.size > sheetSize) {
              for (const key of next.keys()) {
                if (!showing.has(key)) {
                  next.delete(key);
                  break;
                }
              }
            }
            return next;
          });
        };
        void watchItem({
          action: "poster",
          size: "wall",
          scope,
          itemId,
          seasonNumber,
          requestId,
        }).then(received, () => received({ status: "offline" }));
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [scope, visible, wanted, watchItem, posters, newestFirst]);
  return posters;
}
