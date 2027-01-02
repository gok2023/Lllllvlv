import type { CSSProperties } from "react";
import type { Edition } from "./recap";
import type { GrowthCard, GrowthNode, GrowthPlan } from "./growth";
import { MotifArt } from "./MotifArt";
import "./growth-art.css";

interface Props {
  plan: GrowthPlan;
  edition: Edition;
  instant: boolean;
  arriving?: GrowthNode;
}

const marks: Record<Edition, string> = {
  night: "M2 -5 A5.3 5.3 0 1 0 5.2 1 A4 4 0 0 1 2 -5",
  scroll: "M-5 -4.4 L4.8 -5 L5 4 L-4.8 4.8Z M-2 -2 V2 H1 V0 H2 V-2Z",
  premiere: "M-6 -3.2 L6 -5 L3 4.6 L-5 3Z",
  bloom: "M0 5 Q-3 -2 0 -7 Q3 -2 0 5 M-1 4 Q-6 3 -6 -4 Q-2 -2 -1 4 M1 4 Q6 3 6 -4 Q2 -2 1 4",
  court: "M0 -7L2 -3.5H6L4 0L6 3.5H2L0 7L-2 3.5H-6L-4 0L-6 -3.5H-2Z M0 -2L2 0L0 2L-2 0Z",
  paper: "M-7 1Q-3 -2 7 -1L-5 2Z",
};

const signals: Record<Edition, string> = {
  night: "M-30 3Q-26 10 0 10T30 3M-22 14Q0 20 22 14M-23 -5Q-20 -9 -14 -9M13 -9Q24 -8 25 -4",
  scroll: "M-20 -19L19 -21L20 18L-19 20L-20 -19M-16 -12V12M14 -13L15 9M-13 16H4",
  premiere:
    "M-24 -6V-21H-5M24 6V21H5M0 -30V-17M0 30V17M-30 0H-18M30 0H18M16 -21H24V-13M-15 21H-24V12",
  bloom:
    "M0 -15Q-15 -26 0 -31Q15 -26 0 -15M14 -6Q24 -24 29 -13Q30 1 14 -6M9 12Q31 12 19 24Q4 29 9 12M-9 12Q-29 12 -19 24Q-4 29 -9 12M-14 -6Q-24 -24 -29 -13Q-30 1 -14 -6",
  court:
    "M-23 0L-11.5 -20H11.5L23 0L11.5 20H-11.5ZM0 -20V-30M17 -10L26 -15M17 10L26 15M0 20V30M-17 10L-26 15M-17 -10L-26 -15",
  paper: "M-36 6L-21 5M-27 10H-17M14 -5L32 -8",
};

// The detail at the foot of a large poster uses the same material as its
// destination, from a printed wedge to two separate strokes of a folded leaf.
function branch(node: GrowthNode, card: GrowthCard, edition: Edition) {
  const angle = (card.tilt * Math.PI) / 180;
  const x = card.x - node.x - Math.sin(angle) * card.h * 0.48;
  const y = card.y - node.y + Math.cos(angle) * card.h * 0.48;
  const side = x < 0 ? -1 : 1;
  const p = (k: number, dx = 0, dy = 0) => k * x + dx * side + " " + (k * y + dy) + " ";
  switch (edition) {
    case "night":
      return (
        "M0 0C" + p(0.22, -47) + p(0.66, 58) + p(1) + "M" + p(0.3, -5) + "Q" + p(0.7, -18) + p(1)
      );
    case "scroll":
      return "M0 0Q" + p(0.35, -17) + p(1) + "Q" + p(0.5, 6) + p(0);
    case "premiere":
      return "M0 0L" + p(0.89, -36) + p(1, 24) + "Z";
    case "bloom":
      return (
        "M0 0Q" + p(0.45, -47) + p(1) + "M0 0Q" + p(0.4, 48) + p(0.76, 63) + "Q" + p(0.3, 10) + p(0)
      );
    case "court":
      return "M0 0L" + p(0.4, 16) + p(0.67, 16) + p(1) + p(0.65, -16) + p(0.38, -16) + "Z";
    case "paper":
      return "M" + p(0.1) + "Q" + p(0.44, 11) + p(0.8);
  }
}

const ornaments: Record<Edition, string> = {
  night:
    "M-100 -59Q-77 -3 0 0Q78 -1 100 -90Q63 -2 5 -6Q-59 -6 -100 -59ZM-94 -73Q-80 -15 -38 -12M50 -19Q89 -34 98 -74",
  scroll:
    "M100 -10Q79 -18 68 -33T51 -33Q22 -39 7 -19T-28 -33Q-52 -82 -67 -49T-100 -24Q-76 -16 -54 -22T-15 -12L-44 -8Q-13 -8 0 0Q28 -14 47 -12T100 -10Z",
  premiere: "M-97 -38L-81 -68L0 0ZM-73 -89L-56 -92L0 0ZM0 0L99 -93L91 -48ZM0 0L98 -23L98 -13Z",
  bloom:
    "M0 0Q-58 -5 -96 -64Q-49 -45 0 0M0 0Q-74 -46 -61 -100Q-54 -57 0 0M0 0Q59 -42 86 -98Q79 -37 0 0M0 0Q38 -28 100 -32Q52 -8 0 0",
  court:
    "M0 0L-40 -8L-48 -30L-79 -31L-96 -70L-63 -76L-40 -48L-16 -48ZM0 0L40 -8L48 -30L79 -31L96 -70L63 -76L40 -48L16 -48ZM-92 -72L-64 -38L-34 -38L0 0L34 -38L64 -38L92 -72",
  paper: "M-91 -21Q-43 -14 0 0Q-39 -8 -91 -21M0 0Q62 -1 86 -71Q55 -7 0 0",
};

function Foreground({
  node,
  width,
  edition,
}: {
  node: GrowthNode;
  width: number;
  edition: Edition;
}) {
  const w = width * 0.175;
  const h = Math.min(node.y * 0.6, w);
  return (
    <g transform={`translate(${node.x} ${node.y})`}>
      <g transform={`scale(${w / 100} ${h / 100})`}>
        <path
          className="growth-ornament"
          vectorEffect="non-scaling-stroke"
          d={ornaments[edition]}
        />
      </g>
      {node.cards.map((card, i) => (
        <path
          key={card.key}
          className="growth-branch"
          d={branch(node, card, edition)}
          pathLength="1"
          style={{ "--lag": Math.min(i, 5) * 38 + "ms" } as CSSProperties}
        />
      ))}
      <path className="growth-mark" d={marks[edition]} fillRule="evenodd" transform="scale(1.55)" />
    </g>
  );
}

export function GrowthArt({ plan, edition, instant, arriving }: Props) {
  const { field, motif, nodes, positions, canvas, overview } = plan;
  const active = nodes.at(-1)!;
  const index = plan.last - plan.start;
  const target = positions[index];
  const previous = arriving && positions[arriving.index - plan.start];
  const landing = previous?.sample;
  const near = previous && Math.hypot(previous.x - target.x, previous.y - target.y) < 29;
  const trail = {
    d: motif.route.d,
    pathLength: 1,
    strokeDasharray: target.sample.t - positions[0].sample.t + " 1",
    strokeDashoffset: -positions[0].sample.t,
  };
  const transform = `translate(${canvas.x}px, ${canvas.y}px) scale(${canvas.w / 1000}, ${canvas.h / 600})`;
  return (
    <svg
      aria-hidden="true"
      className="growth-art"
      viewBox={`0 0 ${field.w} ${field.h}`}
      data-edition={edition}
      data-overview={overview}
      data-instant={instant}
      data-transfer={!!arriving}
    >
      <g
        key={motif.name + "/" + plan.start}
        className="growth-canvas"
        style={
          {
            transform,
            "--unit": Math.sqrt(600000 / (canvas.w * canvas.h)),
            "--round": (canvas.h * 1000) / (canvas.w * 600),
            "--wash-in": overview ? 1 : (index + 0.4) / positions.length,
          } as CSSProperties
        }
      >
        <MotifArt motif={motif} edition={edition} />
        {positions.length > 1 && (
          <>
            <path className="motif-guide" d={motif.route.d} />
            <path className="motif-stroke motif-underlay" {...trail} />
            <path className="motif-stroke" {...trail} />
            {plan.strokes && <path className="motif-days" d={plan.strokes} />}
            {plan.arrows.map(
              ({ x, y, t, degrees }, i) =>
                t <= target.sample.t && (
                  <path
                    key={i}
                    className="motif-direction"
                    d="M-5 -5.5L5.5 0L-5 5.5L-2 0Z"
                    transform={`translate(${x} ${y}) scale(${1000 / canvas.w} ${600 / canvas.h}) rotate(${degrees})`}
                  />
                ),
            )}
          </>
        )}
        {landing && arriving && (
          <g
            key={arriving.id}
            transform={`translate(${landing.x} ${landing.y}) scale(${1000 / canvas.w} ${600 / canvas.h})`}
          >
            <path
              className="growth-mark growth-arrival"
              d={marks[edition]}
              fillRule="evenodd"
              transform={`scale(${1.65 + arriving.power})`}
            />
          </g>
        )}
      </g>
      {active.active && (
        <>
          <g
            className="growth-target"
            data-near={near}
            transform={`translate(${target.x} ${target.y})`}
            key={active.id}
          >
            <path
              className="growth-mark"
              d={marks[edition]}
              fillRule="evenodd"
              transform={`scale(${1.65 + active.power})`}
            />
            <g transform={`scale(${Math.max(0.51, Math.min(1.3, target.w / 72, target.h / 72))})`}>
              <path className="growth-signal" d={signals[edition]} pathLength="1" />
            </g>
          </g>
          <Foreground key={"focus-" + active.id} node={active} edition={edition} width={field.w} />
        </>
      )}
    </svg>
  );
}
