import { useEffect, useRef, useState } from "react";
import type { DesktopAPI } from "../../shared/types";
import { sheetSize, type Cover } from "./composition";

export function useWallPosters(
  watchItem: DesktopAPI["watchItem"],
  scope: string | undefined,
  visible: Cover[],
  enabled: boolean,
  newestFirst: boolean,
) {
  // Keep only the open dialog's recent thumbnails. A second visit to the same
  // series, changing editions or a pause must not re-request its cover.
  const [posters, setPosters] = useState(new Map<string, string | null>());
  const pending = useRef(new Map<string, string>());

  useEffect(() => {
    const jobs = pending.current;
    return () => {
      if (scope) {
        for (const [itemId, requestId] of jobs)
          void watchItem({ scope, itemId, requestId, action: "cancel" }).catch(() => {});
      }
      jobs.clear();
    };
  }, [scope, watchItem]);

  useEffect(() => {
    if (!scope) return;
    const jobs = pending.current;
    const wanted = new Set(enabled ? visible.map((c) => c.first.work) : []);
    for (const [itemId, requestId] of jobs) {
      if (wanted.has(itemId)) continue;
      jobs.delete(itemId);
      void watchItem({ scope, itemId, requestId, action: "cancel" }).catch(() => {});
    }
    if (!enabled) return;
    const timer = window.setTimeout(() => {
      // Load today's foreground first while playing, then follow reading order on the wall.
      for (let i = 0; i < visible.length && jobs.size < 3; i++) {
        const {
          work: itemId,
          seasonNumber,
          linked,
        } = visible[newestFirst ? visible.length - 1 - i : i].first;
        if (!linked || jobs.has(itemId) || posters.has(itemId)) continue;
        const requestId = crypto.randomUUID();
        jobs.set(itemId, requestId);
        const received = (src: string | null) => {
          if (jobs.get(itemId) !== requestId) return;
          jobs.delete(itemId);
          setPosters((previous) => {
            const next = new Map(previous);
            next.set(itemId, src);
            if (next.size > sheetSize) {
              for (const key of next.keys()) {
                if (!wanted.has(key)) {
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
        }).then(
          (result) => received(result.status === "poster" ? result.src : null),
          () => received(null),
        );
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [scope, visible, enabled, watchItem, posters, newestFirst]);
  return posters;
}
