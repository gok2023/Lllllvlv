import { memo } from "react";
import type { Edition } from "./recap";

// Fixed geometry keeps the scenery still while the user scrubs through the archive.
function noise(n: number) {
  const seed = Math.sin(n * 109.73) * 1387.945;
  return seed - Math.floor(seed);
}

function Night() {
  return (
    <>
      <defs>
        <linearGradient id="wr-sea" x1="0" y1="0" x2="0.7" y2="1">
          <stop stopColor="#061820" />
          <stop offset=".72" stopColor="#103237" />
          <stop offset="1" stopColor="#1d4847" />
        </linearGradient>
        <radialGradient id="wr-moonlight">
          <stop stopColor="#69aa9b" stopOpacity=".38" />
          <stop offset="1" stopColor="#599c8e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M0 0H1280V600H0Z" fill="url(#wr-sea)" />
      <ellipse cx="990" cy="279" rx="420" ry="405" fill="url(#wr-moonlight)" />
      {Array.from({ length: 128 }, (_, i) => (
        <circle
          key={i}
          cx={1280 * noise(i + 5)}
          cy={433 * noise(i + 455)}
          r={0.4 + noise(i + 247) * 1.25}
          fill="#f1edd6"
          opacity={0.16 + 0.55 * noise(i + 82)}
        />
      ))}
      <g fill="none" stroke="#c8dec3" strokeWidth=".8">
        <ellipse cx="937" cy="235" rx="422" ry="196" transform="rotate(-28 937 235)" opacity=".3" />
        <ellipse
          cx="937"
          cy="235"
          rx="398"
          ry="176"
          transform="rotate(-28 937 235)"
          opacity=".13"
        />
        <path d="M26 448Q673 488 886 20" strokeDasharray="2 8" opacity=".28" />
      </g>
      <g fill="#e3cc99">
        <path d="M79 82l2 10 10 2-10 2-2 10-2-10-10-2 10-2ZM597 146l1.5 7 7 1.5-7 1.5-1.5 7-1.5-7-7-1.5 7-1.5Z" />
        <circle cx="1158" cy="112" r="16" />
      </g>
      <path
        d="M0 497L155 503 269 495 403 507 602 502 791 496 893 503 1128 485 1280 463V600H0Z"
        fill="#041a20"
        opacity=".34"
      />
      {Array.from({ length: 78 }, (_, i) => (
        <path
          key={i}
          d={`M${noise(i + 18) * 1290 - 70} ${514 + 83 * noise(i + 48)}h${noise(i + 135) * 139}`}
          stroke="#9bd4b5"
          opacity={0.05 + noise(i + 721) * 0.15}
        />
      ))}
    </>
  );
}

function hills(layer: number) {
  const points = [];
  for (let x = 0; x <= 1280; x += 3) {
    const scale = (1 + Math.cos((x + layer * 80) / 175)) * 0.5;
    const y =
      488 +
      layer * 48 -
      scale * (186 + 41 * Math.sin(x / 59 + layer) + 30 * Math.cos(x / 26)) -
      22 * Math.cos(x / 74 + layer) -
      10 * Math.sin(x / 16 + layer) -
      6 * Math.cos(x / 8 + layer) -
      11 * noise(x + layer);
    points.push(`${x},${y.toFixed(1)}`);
  }
  return "M0,600L" + points.join(" ") + " L1280,600Z";
}

function Scroll() {
  return (
    <>
      <defs>
        <linearGradient id="wr-wash" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#2b4d4b" />
          <stop offset="1" stopColor="#a6b5a4" stopOpacity=".01" />
        </linearGradient>
      </defs>
      <circle cx="1130" cy="111" r="43" fill="#aa4029" opacity=".85" />
      <path
        d="M0 104Q188 46 327 66T792 83Q920 84 1053 55T1280 32V0H0Z"
        fill="#d4c7a7"
        opacity=".17"
      />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={hills(i)} fill="url(#wr-wash)" opacity={0.18 + i * 0.13} />
      ))}
      <g stroke="#273f3a" strokeWidth="1.65" strokeLinecap="round" fill="none">
        <path d="M584 139q8-1 14 6 4-9 13-11M546 150q6-2 10 3 3-7 10-7M596 115q5 0 7 3 1-5 7-7M626 134q3 0 6 3 2-4 6-6" />
      </g>
      <g fill="#153830" opacity=".75">
        <path d="M75 538l58-2q-11 9-36 6l-13-1Z M100 535v-8q6-5 12-3 8 1 8 11Z" />
        <path d="M95 533l-10-22 4 20v5h5Z" />
      </g>
      <path d="M15 548h142m-88 5h120m-79 7h64" stroke="#718378" opacity=".52" />
    </>
  );
}

function Premiere() {
  return (
    <>
      <path d="M0 0H1280V600H0Z" fill="#bd3929" />
      <path d="M778 0h502v600H574L781 319 630 186Z" fill="#221e20" />
      <path d="M529 0h131l224 205-211 273H551l209-266Z" fill="#f6e8ca" />
      <path d="M595 0h21l211 206-215 272h-20l211-271Z" fill="#bd3929" />
      <path d="M1247 0h33v430l-138 170h-34l139-175Z" fill="#f6e8ca" />
      <path d="M0 484h218l-16 21H0Zm0 34h194l-7 9H0Z" fill="#241d1e" />
    </>
  );
}

function Blossom({
  x,
  y,
  scale,
  color,
  center,
}: {
  x: number;
  y: number;
  scale: number;
  color: string;
  center: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${45 * i}) scale(1 ${0.88 + noise(i + 3) * 0.19})`}
          d="M-9 9C-24-22-49-69-32-88Q-19-104 5-97Q32-80 31-66L10 8Z"
          fill={color}
        />
      ))}
      <path d="M-21-8Q-17-30 6-24T26-1Q17 26-10 23Q-26 17-21-8Z" fill={center} />
      <circle cx="-4" cy="2" r="7" fill="#2f392b" />
    </g>
  );
}

function Bloom() {
  return (
    <>
      <path d="M1280 84C1064 38 939 46 838 180S741 444 568 600h712Z" fill="#f2c09a" />
      <path
        d="M739 600Q632 339 726 98M24 600Q41 499 21 394M1241 600Q1157 483 1232 292"
        stroke="#365445"
        strokeWidth="5"
        fill="none"
      />
      <path
        d="M722 549Q577 530 535 362Q688 376 722 549ZM690 379Q815 346 838 206Q707 216 690 379ZM12 511Q37 473 126 465Q86 551 12 511ZM1193 472Q1284 356 1274 274Q1163 325 1193 472ZM1178 549Q1056 531 1068 416Q1179 441 1178 549Z"
        fill="#486c50"
      />
      <Blossom x={729} y={100} scale={1.32} color="#c65640" center="#f2bb60" />
      <Blossom x={1250} y={191} scale={1.25} color="#fdf2d9" center="#cc6447" />
      <Blossom x={32} y={555} scale={1.03} color="#e29a44" center="#fff0c9" />
      <Blossom x={1226} y={538} scale={1.5} color="#b94735" center="#edb751" />
      <Blossom x={513} y={70} scale={0.46} color="#f1b665" center="#ffeed0" />
    </>
  );
}

function Court() {
  return (
    <>
      <defs>
        <pattern id="wr-stars" width="66" height="66" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#d5ae69" strokeWidth=".92">
            <path d="M33 0L66 33 33 66 0 33Z M10 10H56V56H10Z" />
            <path d="M33 10L40 26 56 33 40 40 33 56 26 40 10 33 26 26Z" />
            <path d="M0 10L10 0M56 0L66 10M66 56L56 66M10 66L0 56" />
          </g>
        </pattern>
        <linearGradient id="wr-niche" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#16594f" />
          <stop offset="1" stopColor="#0e3936" />
        </linearGradient>
      </defs>
      <path d="M0 0H1280V600H0Z" fill="#0a302e" />
      <path d="M560 0H1280V600H560Z M0 0H64V600H0Z" fill="url(#wr-stars)" opacity=".28" />
      <g stroke="#d4ad6a" strokeWidth="1.7">
        <path d="M654 600V269Q654 92 913 12Q1172 92 1172 269V600" fill="url(#wr-niche)" />
        <path d="M668 600V269Q668 104 913 26Q1158 104 1158 269V600" fill="none" opacity=".7" />
        <path d="M73 0V600M551 0V600" opacity=".62" />
      </g>
    </>
  );
}

export const RecapArt = memo(function RecapArt({ edition }: { edition: Edition }) {
  const Scene = {
    night: Night,
    scroll: Scroll,
    premiere: Premiere,
    bloom: Bloom,
    court: Court,
    paper: null,
  }[edition];
  return Scene ? (
    <svg className="recap-art" viewBox="0 0 1280 600" preserveAspectRatio="none" aria-hidden="true">
      <Scene />
    </svg>
  ) : null;
});
