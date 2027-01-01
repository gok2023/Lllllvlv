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
        <circle className="recap-orb" cx="1158" cy="112" r="16" />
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
      <circle className="recap-orb" cx="1130" cy="111" r="43" fill="#aa4029" opacity=".85" />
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
    </>
  );
}

// Muted strokes keep the fallback in the same register as the museum image.
function Bloom() {
  return (
    <g opacity=".72">
      <defs>
        <path
          id="wr-iris"
          d="M0 3C-21-21-44-70-21-81Q-5-90 8-77C31-95 42-57 0 3ZM1-8Q41-66 67-58C95-40 72-20 37-20L3 2Q48-18 54 20T28 46C14 31 26 14 1 5Q-6 37-36 47C-61 52-61 0-18-6Q-91-12-82-46C-75-73-35-31 1-8Z"
        />
      </defs>
      <path d="M436 600Q717 409 739 0H1280V600Z" fill="#e9d7e7" opacity=".64" />
      <g fill="#63826c" opacity=".6">
        <path d="M437 600Q622 399 591 96Q540 443 437 600ZM569 600Q493 435 322 344Q520 419 569 600Z" />
        <path d="M1106 600Q1243 421 1256 178Q1169 525 1106 600ZM1101 578Q1132 246 1002 41Q1165 215 1101 578Z" />
      </g>
      <path
        d="M432 600Q455 335 661 143M543 600Q504 428 433 345M1145 600Q1068 367 1188 177"
        stroke="#476653"
        strokeWidth="4"
        fill="none"
      />
      <use href="#wr-iris" transform="translate(661 143) rotate(26) scale(1.3)" fill="#6c729e" />
      <use href="#wr-iris" transform="translate(433 345) rotate(-30) scale(.72)" fill="#9697b7" />
      <use href="#wr-iris" transform="translate(1188 177) rotate(15) scale(1.1)" fill="#71668b" />
    </g>
  );
}

function Court() {
  return (
    <>
      <defs>
        {/* Six-point stars occupy the gaps between rows of turquoise hexagons. */}
        <pattern id="wr-stars" width="84" height="48.5" patternUnits="userSpaceOnUse">
          <path
            d="M14 0L21 12.125H35L42 0L49 12.125H63L70 0 M14 48.5L21 36.375H35L42 48.5L49 36.375H63L70 48.5 M0 24.25L7 12.125H21L28 24.25L21 36.375H7Z M56 24.25L63 12.125H77L84 24.25L77 36.375H63Z"
            fill="#267971"
            stroke="#e2ca92"
            strokeWidth="1"
          />
        </pattern>
        <linearGradient id="wr-niche" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#16594f" />
          <stop offset="1" stopColor="#0e3936" />
        </linearGradient>
      </defs>
      <path d="M0 0H1280V600H0Z" fill="#142b46" />
      <path d="M560 0H1280V600H560Z M0 0H18V600H0Z" fill="url(#wr-stars)" opacity=".28" />
      <g stroke="#d4ad6a" strokeWidth="1.7">
        <g className="recap-niche">
          <path d="M654 600V269Q654 92 913 12Q1172 92 1172 269V600" fill="url(#wr-niche)" />
          <path d="M668 600V269Q668 104 913 26Q1158 104 1158 269V600" fill="none" opacity=".7" />
        </g>
        <path d="M24 0V600M551 0V600" opacity=".62" />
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
