import { useState } from "react";
import type { Cover } from "./composition";
import type { Moment } from "./recap";

export function CoverFace({
  cover,
  image,
  visits,
  entry,
}: {
  cover: Cover;
  image: string | null | undefined;
  visits: number;
  entry: Moment;
}) {
  const [broken, setBroken] = useState<string>();
  const m = entry;
  return (
    <span className="wall-face" data-tone={cover.at % 5}>
      <span className="wall-type">
        <small>{m.monthDay}</small>
        <bdi dir="auto" data-length={Array.from(m.title).length > 15 ? "long" : "short"}>
          {m.title}
        </bdi>
        <small>
          {visits > 1
            ? "看过 " + visits + " 天"
            : m.type === "Movie"
              ? "电影"
              : m.type === "Episode"
                ? "未关联剧集"
                : "剧集"}
        </small>
      </span>
      {image && image !== broken && (
        <img src={image} alt="" draggable={false} onError={() => setBroken(image)} />
      )}
      {image && image !== broken && visits > 1 && (
        <span className="wall-visits">看过 {visits} 天</span>
      )}
    </span>
  );
}
