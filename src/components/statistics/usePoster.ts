import { useEffect, useRef, useState } from "react";
import type { DesktopAPI } from "../../shared/types";
import type { WatchItemResult } from "../../shared/watch-statistics";
import type { Moment } from "./recap";

type Poster = Extract<WatchItemResult, { status: "poster" }> | null;

export function usePoster(
  watchItem: DesktopAPI["watchItem"],
  scope: string | undefined,
  scene: Moment,
  enabled: boolean,
) {
  // Owned by this open dialog. No image data is sent to the stats iframe or localStorage.
  const cache = useRef(new Map<string, Poster>());
  const [loaded, setLoaded] = useState<{ key: string; poster: Poster }>();
  const work = enabled && scope && scene.linked ? scene.work : "";
  const season = scene.seasonNumber;
  const key = work + "/" + (season ?? "");
  useEffect(() => {
    if (!work || !scope) return;
    const entries = cache.current;
    const cachedKey = entries.has(work) ? work : key;
    if (entries.has(cachedKey)) {
      const hit = entries.get(cachedKey) ?? null;
      entries.delete(cachedKey);
      entries.set(cachedKey, hit);
      setLoaded({ key, poster: hit });
      return;
    }
    let active = true;
    let requestId: string | undefined;
    const timer = window.setTimeout(async () => {
      try {
        requestId = crypto.randomUUID();
        const result = await watchItem({
          action: "poster",
          scope,
          itemId: work,
          seasonNumber: season,
          requestId,
        });
        if (!active) return;
        const poster = result.status === "poster" ? result : null;
        if (poster || result.status === "missing") {
          entries.set(poster && !poster.season ? work : key, poster);
          if (entries.size > 8) entries.delete(entries.keys().next().value!);
        }
        setLoaded({ key, poster });
      } catch {
        if (active) setLoaded({ key, poster: null });
      } finally {
        requestId = undefined;
      }
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
      if (requestId)
        void watchItem({ action: "cancel", scope, itemId: work, requestId }).catch(() => {});
    };
  }, [key, scope, season, watchItem, work]);
  if (!work) return null;
  return loaded?.key === key ? loaded.poster : undefined;
}
