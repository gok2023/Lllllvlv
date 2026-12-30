import type { CSSProperties } from "react";
import type { Edition } from "./recap";
import type { GrowthCard, GrowthNode, GrowthPoint } from "./growth";
import "./growth-art.css";

interface Props {
  width: number;
  height: number;
  nodes: GrowthNode[];
  edition: Edition;
  overview: boolean;
  instant: boolean;
}

type Stroke = { line: string; echo?: string; wash?: string };

function xy(x: number, y: number) {
  return Math.round(x * 10) / 10 + " " + Math.round(y * 10) / 10 + " ";
}

// The card rotates around its centre. Bring the stem just under the actual lower edge.
function foot(card: GrowthCard) {
  const a = (card.tilt * Math.PI) / 180;
  const radius = card.h / 2 - 1;
  return { x: card.x - Math.sin(a) * radius, y: card.y + Math.cos(a) * radius };
}

// A horizontal day's growth bends up into the space above its label. On the way to
// a poster, turn that same coordinate system on its side and fan out from the root.
function stroke(
  start: GrowthNode,
  end: GrowthPoint,
  edition: Edition,
  branch: boolean,
  power: number,
): Stroke {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const side = Math.abs(dx) < 4 ? (start.id % 2 ? -1 : 1) : Math.sign(dx);
  const bow = branch
    ? Math.min(52, Math.abs(dy) * 0.29 + Math.abs(dx) * 0.16) * side
    : Math.min(25, Math.abs(dx) * 0.13) * (0.53 + power * 0.47);
  function p(t: number, offset = 0) {
    const x = start.x + t * dx;
    const y = start.y + t * dy;
    return branch ? xy(x + bow * offset, y) : xy(x, y - bow * offset);
  }

  const drift = Math.sin(start.id * 1.83) * 0.42;
  const m = "M" + p(0);
  const to = p(1);
  const long = branch ? -dy > 18 : Math.abs(dx) > 42;
  switch (edition) {
    case "night": {
      // A silver tide, with a separate, more eccentric orbit.
      const line = branch
        ? m + "C" + p(0.28, -0.94) + p(0.68, 0.56) + to
        : m + "C" + p(0.37, 1.6 + drift) + p(0.62, -0.3 - drift) + to;
      return {
        line,
        echo: long ? m + "Q" + p(0.52, branch ? -1.38 : 2.1 + drift) + to : undefined,
        wash: long ? line + "Q" + p(0.58, branch ? 0.68 : 1.27) + p(0) : undefined,
      };
    }
    case "scroll": {
      if (branch) {
        const line = m + "C" + p(0.38, -0.38) + p(0.66, 0.7 + drift) + to;
        return { line, wash: line + "Q" + p(0.33, 1.13) + p(0) };
      }
      // The broad ink mass pools against a narrower, broken edge.
      const line =
        m + "C" + p(0.17, 0.1) + p(0.32, 1.65) + p(0.53, 0.79) + "S" + p(0.89, -0.25) + to;
      return {
        line,
        wash: line + "Q" + p(0.67, 0.61) + p(0.54, 0.24) + "T" + p(0),
        echo: long
          ? "M" +
            p(0.14, 0.67) +
            "Q" +
            p(0.33, 1.69) +
            p(0.57, 1.03) +
            "M" +
            p(0.66, 0.75) +
            "L" +
            p(0.8, 0.49)
          : undefined,
      };
    }
    case "premiere":
      return {
        line: m + "L" + p(0.34, 1) + p(0.68, 1) + to,
        echo: "M" + p(0.14, 0.04) + "L" + p(0.4, 0.43) + p(0.8, 0.36),
        wash: long ? m + "L" + p(0.56, 1.47) + p(0.75, 0.8) + p(0.31, 0.68) + "Z" : undefined,
      };
    case "bloom": {
      const line = branch
        ? m + "C" + p(0.35, -0.82) + p(0.5, 0.92) + to
        : m + "C" + p(0.31, -0.42 + drift) + p(0.59, 1.43 + drift) + to;
      if (!branch || !long) return { line };
      // An iris leaf is a folded blade. A second stroke picks out the midrib.
      const tip = p(0.85, 1.43 + drift);
      return {
        line,
        wash: m + "Q" + p(0.23, 1.35) + tip + "Q" + p(0.58, 0.37) + p(0),
        echo: m + "Q" + p(0.4, 0.85) + tip,
      };
    }
    case "court":
      return {
        line: m + "L" + p(0.22) + p(0.37, 1) + p(0.63, 1) + p(0.78) + to,
        echo: "M" + p(0.22) + "L" + p(0.4, -0.18) + p(0.6, -0.18) + p(0.78),
        wash: long ? "M" + p(0.22) + "L" + p(0.37, 1) + p(0.63, 1) + p(0.78) + "Z" : undefined,
      };
    case "paper":
      return {
        line: m + "Q" + p(0.33, 0.35) + to,
        wash: long
          ? m + "Q" + p(0.32, 0.78) + p(0.68, 0.18) + "Q" + p(0.23, 0.23) + p(0)
          : undefined,
      };
  }
}

// Use the actual edge of the next crown for a row turn. A wide pair may
// extend considerably further from the root than a single narrow photograph.
function outerEdge(n: GrowthNode, direction: number) {
  let reach = 42;
  for (const c of n.cards) {
    const angle = (Math.abs(c.tilt) * Math.PI) / 180;
    const extent = (c.w * Math.cos(angle) + c.h * Math.sin(angle)) / 2;
    reach = Math.max(reach, (c.x - n.x) * direction + extent + 10);
  }
  return reach;
}

function connect(
  a: GrowthNode,
  b: GrowthNode,
  { width, height, edition, overview }: Props,
): Stroke {
  const d = a.direction;
  const power = (a.power + b.power) / 2;
  const angular = edition === "court" || edition === "premiere";

  // Collapse unused bends to a point, retaining the same commands so the SVG
  // path interpolates with its two roots when a day joins the archive.
  const reverse = b.active && (b.x - a.x) * d < 0;
  const fold = a.row !== b.row;
  // Weighted day widths can put the end of one row ahead of the next.
  const outside =
    reverse || fold
      ? a.x + d * (reverse ? 42 : Math.max(42, (b.x - a.x) * d + outerEdge(b, d)))
      : a.x;
  const edge = Math.max(5, Math.min(width - 5, outside));
  const bottom = reverse ? height - 7 : fold ? b.y : a.y;
  const drop = bottom - a.y;
  const radius = Math.min(15, drop / 2, Math.abs(edge - a.x));
  const start = edge - d * radius;
  let line = "M" + xy(a.x, a.y);
  if (angular) {
    line +=
      "L" +
      xy(start, a.y) +
      xy(edge, a.y + radius) +
      "L" +
      xy(edge, bottom - radius) +
      xy(start, bottom);
  } else {
    // Leave a shore around the next day's covers. The space available for a
    // tidal bend or an unfurling stem is smaller beside the large live posters.
    const inside = !overview && !reverse && d === (edition === "scroll" ? -1 : 1);
    const room = (d > 0 ? width - edge : edge) - (inside ? 0.513 * width : 7);
    const sweep = Math.max(0, Math.min(room, drop * (edition === "night" ? 0.25 : 0.16), 35));
    const waist = edge + d * sweep;
    const slope =
      d * Math.min(radius * 0.8, (sweep * radius * 0.8) / Math.max(1, drop * 0.35 - radius));
    line +=
      "C" +
      xy(start, a.y) +
      xy(edge - slope, a.y + radius * 0.2) +
      xy(edge, a.y + radius) +
      "C" +
      xy(waist, a.y + drop * 0.35) +
      xy(waist, a.y + drop * 0.65) +
      xy(edge, bottom - radius) +
      "C" +
      xy(edge - slope, bottom - radius * 0.2) +
      xy(start, bottom) +
      xy(start, bottom);
  }

  // Arrive level with the root before entering the width of the date/title.
  // A diagonal directly from the previous day would run through the caption.
  const sign = b.direction;
  let gate = b.active ? b.x - sign * (width * 0.23 + 6) : start;
  const y = b.active ? b.y : bottom;
  const span = Math.abs(gate - start);
  if (angular) {
    const r = Math.min(17, span * 0.45);
    const turnY = Math.sign(y - bottom) * Math.min(r, Math.abs(y - bottom) / 2);
    line +=
      "L" +
      xy(gate - sign * r, bottom) +
      xy(gate, bottom + turnY) +
      "L" +
      xy(gate, y - turnY) +
      xy(gate + sign * r, y);
    gate += sign * r;
  } else {
    const reach = Math.min(span, width * 0.08) * sign;
    line +=
      "L" +
      xy(reverse ? gate - reach : start, bottom) +
      "C" +
      xy(gate - reach * 0.22, bottom) +
      xy(gate - reach * 0.92, y) +
      xy(gate, y);
  }
  const tail = stroke({ ...a, x: gate, y }, b, edition, false, power);
  return { ...tail, line: line + "L" + tail.line.slice(1) };
}

// Each silhouette is anchored at the current day's root. It occupies the unused
// margin beside the covers, and recedes when that day is added to the archive.
const signatures: Record<Edition, [string, string]> = {
  night: [
    "M-100 -59 Q-77 -3 0 0 Q78 -1 100 -90 Q63 -2 5 -6 Q-59 -6 -100 -59Z",
    "M-95 -78 C-103 -6 -39 0 0 0 Q93 0 99 -64",
  ],
  scroll: [
    "M100 -10 Q79 -18 68 -33 T51 -33 Q22 -39 7 -19 T-28 -33 Q-52 -82 -67 -49 T-100 -24 Q-76 -16 -54 -22 T-15 -12 L-44 -8 Q-13 -8 0 0 Q28 -14 47 -12 T100 -10Z",
    "M98 -5 Q44 -8 24 -4 T-16 -6 M-24 -13 Q-65 -26 -91 -15 M-41 -9 L-73 -12 M75 -21 L54 -24",
  ],
  premiere: [
    "M-97 -38 L-81 -68 L0 0Z M-73 -89 L-56 -92 L0 0Z M0 0 L99 -93 L91 -48Z",
    "M-96 -23 L-48 -13 L0 0 L87 -27 M-62 -88 L-45 -55 M53 -57 L88 -92",
  ],
  bloom: [
    "M0 0 Q-58 -5 -96 -64 Q-49 -45 0 0 M0 0 Q-74 -46 -61 -100 Q-54 -57 0 0 M0 0 Q59 -42 86 -98 Q79 -37 0 0 M0 0 Q38 -28 100 -32 Q52 -8 0 0",
    "M-89 -58 Q-56 -28 0 0 Q57 -22 84 -89 M-58 -79 Q-40 -26 0 0 Q47 -18 80 -26",
  ],
  court: [
    "M0 0 L-40 -8 L-48 -30 L-79 -31 L-96 -70 L-63 -76 L-40 -48 L-16 -48 Z M0 0 L40 -8 L48 -30 L79 -31 L96 -70 L63 -76 L40 -48 L16 -48 Z",
    "M-92 -72 L-64 -38 L-34 -38 L0 0 L34 -38 L64 -38 L92 -72 M-63 -76 L-48 -30 L0 0 L48 -30 L63 -76 M-94 -56 L-75 -13 L-48 -13 M94 -56 L75 -13 L48 -13",
  ],
  paper: [
    "M-91 -21 Q-43 -14 0 0 Q-39 -8 -91 -21 M0 0 Q62 -1 86 -71 Q55 -7 0 0",
    "M-100 -28 Q-63 -22 -48 -16 M42 -12 Q64 -24 77 -57",
  ],
};

// Dates that have left the live page still deposit a faint trace. The sequence
// fills gaps outwards without reshuffling the earlier marks. It is a texture,
// capped by the available arc length, not a second scale to read or scrub.
function traces(edition: Edition, past: number, w: number, h: number) {
  const count = Math.min(past, 48, Math.floor(w / 6));
  let path = "";
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? -1 : 1;
    const u = (Math.floor(i / 2) * 0.618034 + 0.43) % 1;
    const x = side * (0.2 + 0.76 * u) * w;
    const s = 1 + 0.45 * Math.sin(i * 3.7);
    const y = -h * (0.065 + 0.47 * u * u);
    const at = (b: number) => "M" + xy(x, b);
    switch (edition) {
      case "night":
        path += at(y - 3 * s) + "l1.4 2.4 -1.4 2.4 -1.4 -2.4Z";
        break;
      case "scroll":
        path += at(-h * (0.07 + 0.08 * u) * s) + "q4 -3 6 -1 -3 2 -6 1";
        break;
      case "premiere":
        path += at(-h * (0.05 + 0.38 * u)) + "l-5 8 3 -1 4 -7Z";
        break;
      case "bloom":
        path += at(y) + "q" + xy(5 * side, -2) + xy(7 * side, -9) + "Q" + xy(x, y - 4) + xy(x, y);
        break;
      case "court":
        path += at(-h * (0.055 + 0.37 * u)) + "l3 -3 3 3 -3 3Z";
        break;
      case "paper":
        if (i % 3 === 0) path += at(-h * (0.035 + 0.1 * u)) + "l5 -1 -4 2Z";
    }
  }
  return path;
}

function Crown({
  node,
  width,
  edition,
  past,
}: {
  node: GrowthNode;
  width: number;
  edition: Edition;
  past: number;
}) {
  const [shape, edge] = signatures[edition];
  const reach = Math.max(...node.cards.map((c) => Math.abs(c.x - node.x) + c.w / 2));
  const rise = Math.max(...node.cards.map((c) => node.y - c.y));
  const w = Math.min(width * 0.23, node.x - 6, width - node.x - 6, reach * 1.12 + 63);
  const h = Math.min(node.y * 0.78, rise * 0.91, w * 0.85);
  return (
    <g transform={`translate(${node.x} ${node.y})`}>
      {past > 0 && <path className="growth-traces" d={traces(edition, past, w, h)} />}
      <g transform={`scale(${w / 100} ${h / 100})`}>
        <g className="growth-crown">
          {edition === "night" && (
            <g transform="translate(0 -57) rotate(-18)">
              <ellipse
                className="growth-orbit"
                rx="104"
                ry="32"
                vectorEffect="non-scaling-stroke"
              />
              <path
                className="growth-pilot"
                d="M104 -5 Q104 0 108 0 Q104 0 104 5 Q104 0 100 0 Q104 0 104 -5 M-93 12.3 l1.4 2 -1.4 2 -1.4 -2 Z"
              />
            </g>
          )}
          <path className="growth-wash" d={shape} />
          <path className="growth-echo" d={edge} vectorEffect="non-scaling-stroke" />
        </g>
      </g>
    </g>
  );
}

const marks: Record<Edition, string> = {
  night: "M2 -5 A5.3 5.3 0 1 0 5.2 1 A4 4 0 0 1 2 -5",
  scroll: "M-5 -4.4 L4.8 -5 L5 4 L-4.8 4.8Z M-2 -2 V2 H1 V0 H2 V-2Z",
  premiere: "M-6 -3.2 L6 -5 L3 4.6 L-5 3Z",
  bloom: "M0 5 Q-3 -2 0 -7 Q3 -2 0 5 M-1 4 Q-6 3 -6 -4 Q-2 -2 -1 4 M1 4 Q6 3 6 -4 Q2 -2 1 4",
  court:
    "M0 -6 L1.8 -3.9 L4.3 -4.3 L4 -1.7 L6 0 L4 1.7 L4.3 4.3 L1.8 4 L0 6 L-1.8 4 L-4.3 4.3 L-4 1.7 L-6 0 L-4 -1.7 L-4.3 -4.3 L-1.8 -4Z",
  paper: "M-4.5 1 C-4 -4 4 -5 4 -1 S-4 5 -4.5 1",
};

function Stem({
  path,
  weight,
  order = -1,
  live,
}: {
  path: Stroke;
  weight: number;
  order?: number;
  live: boolean;
}) {
  const style = {
    "--growth-weight": weight + "px",
    "--growth-start": order < 0 ? "0ms" : 150 + Math.min(order, 5) * 36 + "ms",
  } as CSSProperties;
  return (
    <g className="growth-stem" data-fork={order >= 0} style={style}>
      {path.wash && <path className="growth-wash" d={path.wash} />}
      <path className="growth-bank" d={path.line} pathLength={1} />
      <path className="growth-line" d={path.line} pathLength={1} />
      {path.echo && <path className="growth-echo" d={path.echo} pathLength={1} />}
      {live && <path className="growth-tip" d={path.line} pathLength={1} />}
    </g>
  );
}

export function GrowthArt(props: Props) {
  const { width, height, nodes, edition, overview, instant } = props;
  if (width <= 0 || height <= 0) return null;

  return (
    <svg
      aria-hidden="true"
      className="growth-art"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      data-edition={edition}
      data-overview={overview}
      data-instant={instant}
    >
      {nodes.map((node, index) => {
        const prev = nodes[index - 1];
        const current = node.active && !overview;
        const live = current && !instant;
        const weight = 1.35 + 1.7 * node.power;
        return (
          <g key={node.id} data-current={current}>
            {current && node.cards.length > 0 && (
              <Crown node={node} width={width} edition={edition} past={nodes[0].index} />
            )}
            {prev && <Stem path={connect(prev, node, props)} weight={weight + 0.7} live={live} />}
            {node.cards.map((card, i) => (
              <Stem
                key={card.key}
                order={i}
                path={stroke(node, foot(card), edition, true, node.power)}
                weight={current ? weight + 1.7 : weight}
                live={live}
              />
            ))}
          </g>
        );
      })}
      {nodes.map((node) => {
        const current = node.active && !overview;
        const scale = current ? 1.55 : 0.74 + node.power * 0.15;
        const transform = `translate(${node.x}px, ${node.y}px) scale(${scale})`;
        return (
          <g key={node.id} data-current={current} className="growth-root" style={{ transform }}>
            <path d={marks[edition]} fillRule="evenodd" />
          </g>
        );
      })}
    </svg>
  );
}
