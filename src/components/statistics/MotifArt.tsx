import { memo, type CSSProperties, type ReactNode } from "react";
import { dancers, motifs, pairedRadius, tileRadius, type Motif } from "./motifs";
import type { Edition } from "./recap";

interface Illustration {
  motif: Motif;
  alternate: boolean;
}

// These accents follow the dated strokes. Scrubbing, going back one day and
// jumping to the finished image all reveal the same details at the same point.
function Detail({ start, children }: { start: number; children: ReactNode }) {
  return (
    <g className="motif-detail" style={{ "--start": start } as CSSProperties}>
      {children}
    </g>
  );
}

function Moonlight({ motif, alternate }: Illustration) {
  return (
    <>
      <defs>
        <linearGradient id="sail-light" x1="0" y1="0" x2=".8" y2="1">
          <stop stopColor="#e9efc9" stopOpacity=".54" />
          <stop offset=".45" stopColor="#70c5c2" stopOpacity=".32" />
          <stop offset="1" stopColor="#3f9898" stopOpacity=".06" />
        </linearGradient>
        <radialGradient id="sail-halo">
          <stop stopColor="#f3d898" stopOpacity=".66" />
          <stop offset="1" stopColor="#edc680" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={alternate ? "translate(181 123)" : "translate(766 118)"}>
        <g className="motif-round motif-moon">
          <circle r="189" fill="url(#sail-halo)" />
          <circle r="48" fill="#ffebbb" />
          <circle r="62" stroke="#ffecbd" strokeWidth="1.4" strokeDasharray="2 5" />
          <path
            d="M-79 18h91m-124 10h71m59 0h73m-158 39h101m-66 9h70"
            stroke="#ffe4a4"
            strokeWidth="2"
          />
        </g>
      </g>
      {alternate ? (
        <>
          <path d={motif.paths[0].d + "Q774 563 45 492"} fill="url(#sail-light)" />
          <path
            d="M10 455C291 457 272 58 558 31Q797 3 887 230M42 521C296 418 280 165 482 160C350 362 658 591 863 354M488 227C451 383 720 488 804 305"
            stroke="#a9dfd4"
            strokeWidth="3"
          />
          <path
            d="M235 293C332 93 423 26 592 40Q372 75 235 293M590 279Q616 142 783 170Q600 123 590 279M228 506Q386 409 402 299Q414 441 228 506"
            fill="#e6f5d7"
            opacity=".78"
          />
          {motif.paths[0].samples
            .filter(
              ({ x, y, distance }, i) =>
                i % 4 === 0 && x > 300 && y < 190 && distance < motif.paths[0].length * 0.62,
            )
            .map(({ x, y, distance }, i) => (
              <Detail key={i} start={(distance / motif.paths[0].length) * 0.85}>
                <circle
                  cx={x + Math.sin(i * 3.5) * 15}
                  cy={y - 14 - 25 * Math.cos(i * 2.2)}
                  r={1.5 + (i % 4)}
                  fill="#d2e8da"
                />
              </Detail>
            ))}
        </>
      ) : (
        <>
          <path
            d={motif.paths[0].d}
            fill="#133b40"
            stroke="#9bbbae"
            strokeOpacity=".52"
            strokeWidth="1.6"
          />
          <path d={motif.paths[1].d + "Z" + motif.paths[2].d} fill="url(#sail-light)" />
          <path
            d="M492 9V493M479 19L67 430M506 58L937 412M88 421Q311 389 450 453M526 436Q730 365 918 393M123 491Q580 564 920 451"
            stroke="#f2d196"
            strokeOpacity=".59"
            strokeWidth="2"
          />
          <path
            className="motif-flag"
            d="M488 5Q437 25 335 8L404 35L331 55Q441 69 488 39Z"
            fill="#f6c170"
          />
          <path
            d="M441 130Q312 366 186 359Q344 388 441 130M552 176Q708 350 828 334Q661 337 552 176"
            fill="#deedcc"
            opacity=".5"
          />
        </>
      )}
      <g className="motif-reflection" stroke="#9ad6ce" strokeLinecap="round" opacity=".46">
        {Array.from({ length: 25 }, (_, i) => (
          <path
            key={i}
            d={`M${29 + ((i * 217) % 868)} ${534 + ((i * 17) % 66)}h${18 + ((i * 83) % 147)}`}
            strokeWidth={1 + (i % 3)}
          />
        ))}
      </g>
    </>
  );
}

function Ink({ motif, alternate }: Illustration) {
  const [ridge, shore] = motif.paths;
  return (
    <>
      <defs>
        <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#2b554d" stopOpacity=".69" />
          <stop offset=".62" stopColor="#557463" stopOpacity=".3" />
          <stop offset="1" stopColor="#b4b79b" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M4 401Q36 258 113 317Q193 46 309 215Q358 250 432 186Q543 31 590 258Q714 23 750 176Q809 49 845 120C902 225 923 153 965 276Q973 357 1000 417L990 489H14Z"
        fill="url(#mist)"
        opacity=".52"
      />
      <g transform={alternate ? "translate(805 115)" : "translate(172 115)"}>
        <circle className="motif-round" r="48" fill="#ab422d" opacity=".68" />
      </g>
      {alternate ? (
        <>
          <path
            d={ridge.d + "L54 431Q290 431 327 310Q500 99 688 327Q799 447 952 429Z"}
            fill="url(#mist)"
          />
          <path
            d="M42 309C203 266 304 30 512 30S803 272 966 307M37 320C216 286 298 41 512 41S785 276 977 321M72 399L216 389Q305 376 361 260Q506 97 659 253Q741 393 783 387L936 394"
            stroke="#28483c"
            strokeWidth="4"
          />
          <Detail start={0}>
            {ridge.samples
              .filter((_, i) => i % 10 === 0)
              .map(({ x, y }, i) => (
                <path key={i} d={`M${x} ${y - 54}v56`} stroke="#243d34" strokeWidth="6" />
              ))}
          </Detail>
        </>
      ) : (
        <>
          <path d={ridge.d + "V517H966Z"} fill="url(#mist)" />
          <path d={shore.d + "V597H962Z"} fill="url(#mist)" />
          {motif.paths.map(({ samples, d }, part) => (
            <Detail key={d} start={part * 0.45}>
              <g fill="#365447">
                {samples
                  .filter((_, i) => i % 2 === 0)
                  .map(({ x, y }, i) => (
                    <ellipse
                      key={i}
                      cx={x + 9 * Math.sin(i)}
                      cy={y + 15 * Math.cos(8 * i) + 17}
                      rx={6 + ((i * 7) % 13)}
                      ry={2 + ((i * 5) % 9)}
                      opacity={0.24 + 0.16 * Math.cos(5 * i)}
                    />
                  ))}
              </g>
            </Detail>
          ))}
        </>
      )}
      <path
        d="M27 475Q124 459 248 466T462 450Q308 478 271 474T27 475M653 474Q896 451 981 478L694 482Z"
        fill="#eee6d7"
      />
      <path
        d="M92 519h158m-120 14h145m53 42h254m114 -49h228M43 550h99"
        stroke="#46665c"
        strokeWidth="1.8"
        opacity=".66"
      />
      <g transform={alternate ? "translate(0 -96)" : undefined}>
        <g className="motif-skiff" fill="#253b33">
          <path d="M381 485Q469 499 601 479Q573 498 558 502H419ZM465 491Q467 455 506 458Q542 459 546 491Z" />
          <path d="M425 493L436 465L456 467L460 492L450 476L437 477L433 494ZM434 467L428 455L441 443L453 451L459 469M435 449L416 471L428 465Z" />
          <circle cx="438" cy="438" r="7" />
          <path d="M422 439L438 428L455 438Z" />
          <path
            d="M457 427L391 519M377 510H424M438 515H532M532 509H596"
            fill="none"
            stroke="#28483c"
            strokeWidth="2.8"
          />
          <path
            d="M478 489Q480 456 503 463M535 488Q534 465 514 461"
            stroke="#e5dbc6"
            strokeWidth="2.4"
            fill="none"
          />
        </g>
      </g>
    </>
  );
}

const skirt =
  "M52 -192Q6 -174 -37 -132Q-16 -108 8 -119Q27 -77 58 -107Q98 -78 115 -120Q168 -97 171 -154L149 -203L98 -180Z";

function Playbill({ motif, alternate }: Illustration) {
  return (
    <g strokeLinejoin="miter">
      <defs>
        <pattern id="print-grain" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle r="2.2" cx="5" cy="5" fill="#261d1d" />
        </pattern>
      </defs>
      {alternate ? (
        dancers.map(({ x, y, lift }, i) => (
          <Detail key={i} start={i * 0.23}>
            <g transform={`translate(${x} ${y})`} fill="#1b141c">
              <path
                d={`M67 -158Q142 -110 209 ${31 - lift}L220 ${41 - lift}Q144 -76 63 -118Z`}
                fill="#f7cf83"
              />
              <path
                transform={`translate(217 ${-lift})`}
                d="M-38 70L-11 21L-19 10L-13 4L-1 12Q25 -25 26 -3L16 22L-19 70Z"
              />
              <path d="M47 -158Q56 -73 2 -19Q-32 -1 -12 4L12 -3L19 1L28 -8L24 -19L73 -140Z" />
              <path d="M65 -153L11 -24Q32 -58 30 -83Z" fill="#edbd57" />
              <path
                d="M-32 -215Q41 -165 83 -241L99 -266L107 -252L104 -234Q146 -257 178 -335L186 -324Q164 -240 111 -216L88 -173L38 -158L57 -207Q4 -166 -32 -215Z"
                fill="#f8d18b"
              />
              <path d="M65 -294L102 -298L109 -273L99 -252L75 -264Z" fill="#ffe6b2" />
              <path d="M64 -304Q75 -349 108 -326Q73 -320 87 -289Z" fill="#e9512a" />
              <path d="M49 -276L65 -291L58 -313L101 -319L104 -299L129 -294L88 -283Q83 -259 60 -266Z" />
              <path d="M55 -228Q68 -245 89 -218L110 -246L119 -229L91 -184L48 -175Z" />
              <path d={skirt} fill="#df4426" transform="translate(12 4)" />
              <path d={skirt} fill={i % 2 ? "#f7bb4e" : "#fff0c6"} />
              <path
                d="M-33 -137L57 -188L7 -123L83 -182L59 -111L103 -179L115 -127L141 -191L165 -154Q121 -88 73 -116Q8 -88 -33 -137Z"
                fill="url(#print-grain)"
              />
              <path d="M9 -121L56 -182L27 -123ZM63 -110L82 -178L82 -121ZM116 -124L133 -173L129 -129Z" />
            </g>
          </Detail>
        ))
      ) : (
        <>
          <path d={motif.paths[0].d} fill="#e24a28" transform="translate(-9 -5)" />
          <path d={motif.paths[0].d} fill="#f3cb70" />
          <Detail start={0.1}>
            <path
              d="M497 558L55 265L195 167ZM497 558L343 99L496 65ZM497 558L649 104L796 176Z"
              fill="#c83621"
            />
          </Detail>
          <Detail start={0.35}>
            <path
              d="M497 558L197 167L343 99ZM497 558L496 65L649 104ZM497 558L796 176L953 272Z"
              fill="url(#print-grain)"
            />
          </Detail>
          <path d="M24 294Q522 -21 975 293M45 309Q515 4 955 307" stroke="#fff2cf" strokeWidth="8" />
          <Detail start={0.64}>
            <path d="M201 382Q501 161 816 376L502 569Z" fill="#1f191b" opacity=".72" />
            <path d="M375 494L501 570L620 484L515 427Z" fill="#d93621" />
          </Detail>
          <circle cx="498" cy="553" r="27" fill="#f4c769" stroke="#1b1919" strokeWidth="9" />
        </>
      )}
      <g stroke="#ffe7ac" strokeWidth="3">
        <path d="M13 67h66m-33-33v66M916 528h66m-33-33v66" />
        <circle className="motif-round" cx="46" cy="67" r="19" />
        <circle className="motif-round" cx="949" cy="528" r="19" />
      </g>
    </g>
  );
}

const irisVeins = [
  "M500 306Q401 179 455 95M509 272Q535 188 531 92M488 263Q470 172 501 150",
  "M499 306Q226 106 118 155M445 270Q280 149 200 132M413 279Q290 214 130 223",
  "M500 306Q728 132 911 215M544 299Q762 221 886 271M610 277Q790 191 834 202",
  "M500 306Q277 316 199 467M485 327Q357 377 305 481M381 392Q287 453 241 497",
  "M500 306Q688 339 789 466M534 336Q621 421 655 510M617 371Q728 452 732 484",
];

function Iris({ motif, alternate }: Illustration) {
  return (
    <>
      <defs>
        <linearGradient id="iris-violet" x1="0" y1="0" x2=".36" y2=".95">
          <stop stopColor="#64508a" />
          <stop offset=".7" stopColor="#687fb4" />
          <stop offset="1" stopColor="#9381af" stopOpacity=".56" />
        </linearGradient>
        <g id="painted-iris">
          <path
            d="M0 0C-86 -110 -17 -175 22 -111C69 -118 70 -66 11 -4C100 -96 163 -77 116 -32Q85 -7 12 2Q130 4 70 70Q32 87 4 13Q-39 104 -87 51Q-115 -1 -12 -2C-132 -20 -178 -107 -91 -88Q-53 -80 0 0Z"
            fill="url(#iris-violet)"
            stroke="#364f79"
            strokeWidth="5"
          />
          <path
            d="M-121 -77Q-53 -62 4 0Q98 -70 119 -59M-76 43Q-16 3 0 4Q35 48 72 43M5 -6Q-20 -41 5 -113"
            stroke="#ccc2dc"
            strokeWidth="5"
          />
          <path d="M-51 20L-5 -5L39 30L-3 6Z" fill="#ebc45e" />
        </g>
      </defs>
      {alternate ? (
        <>
          <path
            d="M122 582Q226 334 460 359Q188 448 122 582M863 582Q726 406 511 351Q751 365 863 582"
            fill="#668d70"
          />
          <path d={motif.paths[5].d} stroke="#588360" strokeWidth="15" />
          <g className="iris-petals">
            {motif.paths.slice(0, 5).map((p, i) => (
              <Detail key={i} start={[0.35, 0.13, 0.52, 0, 0.72][i]}>
                <path d={p.d} fill="url(#iris-violet)" stroke="#4d5a83" strokeWidth="5" />
                <path d={irisVeins[i]} stroke="#f3e9d1" strokeWidth="4" />
                {i >= 3 && (
                  <g transform={i === 3 ? "translate(1000 0) scale(-1 1)" : undefined}>
                    <path d="M500 305Q587 303 674 423Q552 346 500 305Z" fill="#f7c543" />
                    <path
                      d="M536 316L552 332M557 319L578 345M593 344L606 362M617 364L632 384"
                      stroke="#aa732e"
                      strokeWidth="5"
                    />
                  </g>
                )}
              </Detail>
            ))}
          </g>
        </>
      ) : (
        <>
          <path
            d="M510 447Q450 363 88 338Q357 316 510 447M521 474Q275 376 314 60Q349 327 521 474M499 448Q671 323 713 47Q744 295 499 448M552 421Q763 305 972 469Q755 338 552 421"
            fill="#5b8664"
            stroke="#346451"
            strokeWidth="4"
          />
          <path
            d="M448 435Q423 240 209 160M543 421Q650 195 866 183M527 437Q510 261 458 104"
            stroke="#366553"
            strokeWidth="10"
          />
          <path d={motif.paths[0].d} fill="#efe8c9" stroke="#69745a" strokeWidth="7" />
          <path
            d="M435 409Q363 559 550 547Q426 563 435 409M617 445Q567 563 433 517Q530 594 617 511"
            fill="#a8b4a0"
          />
          <Detail start={0.12}>
            <use href="#painted-iris" transform="translate(196 208) rotate(-19)" />
          </Detail>
          <Detail start={0.31}>
            <use href="#painted-iris" transform="translate(490 165) rotate(8) scale(1.22)" />
          </Detail>
          <Detail start={0.47}>
            <use href="#painted-iris" transform="translate(810 224) rotate(22) scale(1.1)" />
          </Detail>
          <Detail start={0.61}>
            <use href="#painted-iris" transform="translate(349 311) rotate(-40) scale(.74)" />
          </Detail>
          <Detail start={0.7}>
            <use href="#painted-iris" transform="translate(634 280) rotate(35) scale(.86)" />
          </Detail>
        </>
      )}
    </>
  );
}

function Mosaic({ alternate }: Illustration) {
  const side = tileRadius / Math.sqrt(3);
  const scale = alternate ? pairedRadius / tileRadius : 1;
  return (
    <>
      <defs>
        <linearGradient id="recap-glaze" x2=".9" y2=".96">
          <stop stopColor="#309285" />
          <stop offset=".45" stopColor="#1e706d" />
          <stop offset="1" stopColor="#145756" />
        </linearGradient>
        <g id="recap-hex">
          <path
            d="M-149 0L-74.5 -129H74.5L149 0L74.5 129H-74.5Z"
            fill="url(#recap-glaze)"
            stroke="#ceaf77"
            strokeWidth="3"
          />
          <path
            d="M-137 0L-68.5 -119H68.5L137 0L68.5 119H-68.5Z"
            stroke="#63c1af"
            strokeWidth="3"
          />
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${60 * i})`}
              d="M0 -103C-7 -53 -54 -74 -35 -29Q-25 -7 0 -4Q24 -16 17 -44Q-6 -38 0 -103ZM0 -72L-8 -46L0 -21"
              fill="#13535c"
              stroke="#6cbaa8"
              strokeWidth="3"
            />
          ))}
          <circle r="12" fill="#c4daca" />
        </g>
        <g id="recap-lotus">
          <path d="M-152.4 0L-76.2 -132H76.2L152.4 0L76.2 132H-76.2Z" fill="#143665" />
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 60})`}>
              <path
                d="M0 -264L76 -132H-76Z"
                fill="#214881"
                stroke="#d6bf86"
                strokeOpacity=".52"
                strokeWidth="2.5"
              />
              <path d="M0 -250L64 -141H-64Z" stroke="#5bc1b0" strokeWidth="3" />
              <path
                d="M0 -4Q-73 -55 0 -116Q73 -55 0 -4ZM0 -146Q-34 -164 0 -213Q34 -164 0 -146Z"
                fill="#257f83"
                stroke="#81cbbc"
                strokeWidth="4"
              />
              <path
                d="M0 -106L11 -61L0 -13L-11 -61ZM0 -150L8 -171L0 -196L-8 -171Z"
                fill="#d6c48e"
              />
            </g>
          ))}
          <circle r="19" stroke="#efd69a" strokeWidth="3" fill="#154b53" />
        </g>
      </defs>
      {(alternate ? [264, 736] : [500]).map((x, index) => (
        <g transform={`translate(${x} 300) scale(${scale})`} key={x}>
          {Array.from({ length: 6 }, (_, i) =>
            index && i === 3 ? null : (
              <Detail
                key={i}
                start={(alternate ? index * 0.36 : 0) + ((i + 1) % 6) * (alternate ? 0.066 : 0.137)}
              >
                <use
                  href="#recap-hex"
                  transform={`rotate(${i * 60}) translate(${2 * side} 0)`}
                  opacity={i % 3 ? 0.38 : 0.54}
                />
              </Detail>
            ),
          )}
          <use href="#recap-lotus" />
        </g>
      ))}
    </>
  );
}

// Let the ground come through the bird. Only the bill, eye, feet, and a
// few folds of feather are inked, leaving gaps in the outline.
function Heron({ alternate }: Illustration) {
  return (
    <>
      <defs>
        <radialGradient id="egret-fog">
          <stop stopColor="#6e7c7b" stopOpacity=".5" />
          <stop offset=".61" stopColor="#909b96" stopOpacity=".32" />
          <stop offset="1" stopColor="#bcc8bc" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="motif-mist" cx="496" cy="283" rx="640" ry="353" fill="url(#egret-fog)" />
      {alternate ? (
        <>
          <path
            d="M523 343L543 506H501L537 501L508 352M635 348L651 442L604 517L569 516L598 509L642 441L618 355"
            fill="#3b403e"
          />
          <path
            d="M192 139L266 100C393 -27 515 72 400 205C337 276 399 305 448 256C570 171 785 169 941 351C801 310 772 409 581 397C391 399 320 277 364 194Q457 61 296 128Z"
            fill="#fafaf5"
          />
          <path d="M77 184L257 99L263 125Z" fill="#373c39" />
          <circle cx="300" cy="90" r="6" fill="#171a19" />
          <path
            d="M489 302Q680 200 904 339Q726 243 489 302M649 311Q816 355 941 351Q789 368 649 311M510 320Q586 359 787 345Q607 374 510 320"
            fill="#b5b9b3"
          />
          <path
            d="M121 536Q387 491 800 535M286 552Q625 533 908 553M55 515H264M696 489H905"
            stroke="#545e59"
            strokeOpacity=".46"
            strokeWidth="1.5"
          />
        </>
      ) : (
        <>
          <path
            d="M459 374Q636 513 865 548L803 536Q844 531 891 543Q595 484 495 363M567 381L801 478L823 478L800 487L557 394"
            fill="#313934"
          />
          <path
            d="M43 66C170 63 378 102 492 305C598 132 837 66 954 62Q865 124 795 164L858 144Q788 228 671 244L721 238Q638 317 574 380Q558 407 622 429Q585 438 532 427Q472 447 361 408Q271 345 199 387Q247 329 331 352Q164 230 43 66"
            fill="#fdfdf8"
          />
          <path d="M99 396L216 363L201 384Z" fill="#1c2722" />
          <circle cx="236" cy="365" r="5.5" fill="#1c2722" />
          <path
            d="M109 107Q306 193 369 319M202 140Q354 209 413 312M785 152Q633 209 551 333M729 200Q650 234 576 322M662 245Q611 290 606 304"
            stroke="#919890"
            strokeWidth="2"
          />
        </>
      )}
    </>
  );
}

const illustrators = {
  night: Moonlight,
  scroll: Ink,
  premiere: Playbill,
  bloom: Iris,
  court: Mosaic,
  paper: Heron,
};
export const MotifArt = memo(function MotifArt({
  edition,
  motif,
}: {
  edition: Edition;
  motif: Motif;
}) {
  const Drawing = illustrators[edition];
  return (
    <g className="motif-drawing">
      <Drawing motif={motif} alternate={motif === motifs[edition][1]} />
    </g>
  );
});
