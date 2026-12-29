import { useState } from "react";
import { recapArt } from "../../shared/recap-art";
import type { Edition } from "./recap";

export function MuseumArt({
  edition,
  full,
  progress,
  back,
}: {
  edition: Edition;
  full: boolean;
  progress: number;
  back: () => void;
}) {
  const art = recapArt[edition];
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  return (
    <figure className="recap-original" data-status={status} aria-hidden={!full} data-full={full}>
      <img
        key={attempt}
        src={`elysium-art://recap/${art.sha256}.jpg`}
        alt={full ? art.title : ""}
        draggable={false}
        style={
          edition === "scroll" && !full
            ? { objectPosition: `${100 - progress * 100}% center` }
            : undefined
        }
        onLoad={() => setStatus("ready")}
        onError={() => setStatus("failed")}
      />
      {full && (
        <>
          {status !== "ready" && (
            <div className="recap-original-status" role="status">
              {status === "loading" ? (
                "正在读取馆藏原作…"
              ) : (
                <>
                  暂时无法读取馆藏图
                  <button
                    onClick={() => {
                      setStatus("loading");
                      setAttempt((n) => n + 1);
                    }}
                  >
                    重试
                  </button>
                </>
              )}
            </div>
          )}
          <figcaption>
            <div>
              <strong>《{art.title}》</strong>　{art.artist} · {art.year}
            </div>
            <span>
              {art.museum}　{art.record}　{art.width} × {art.height}
            </span>
            <button onClick={back}>返回回顾</button>
          </figcaption>
        </>
      )}
    </figure>
  );
}
