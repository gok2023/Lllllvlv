import type { Edition } from "./recap";

export type Point = { x: number; y: number };
type Segment = [number, number] | [number, number, number, number, number, number];

// One drawing, in a 1000 × 600 viewBox. Sample the same strokes we paint so
// placement works before the SVG is mounted and never needs a layout read.
function stroke(x: number, y: number, ...segments: Segment[]) {
  const samples = [{ x, y, distance: 0, joint: true }];
  let d = "M" + x + " " + y;
  for (const segment of segments) {
    const curve = segment.length === 6;
    d += (curve ? "C" : "L") + segment.join(" ");
    const [ax, ay] = segment;
    const bx = curve ? segment[2] : ax;
    const by = curve ? segment[3] : ay;
    const cx = curve ? segment[4] : ax;
    const cy = curve ? segment[5] : ay;
    const length =
      Math.hypot(ax - x, ay - y) + Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by);
    const steps = Math.max(1, Math.ceil(length / 6));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const px = curve
        ? u ** 3 * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t ** 3 * cx
        : x + t * (cx - x);
      const py = curve
        ? u ** 3 * y + 3 * u * u * t * ay + 3 * u * t * t * by + t ** 3 * cy
        : y + t * (cy - y);
      const prev = samples.at(-1)!;
      samples.push({
        x: px,
        y: py,
        distance: prev.distance + Math.hypot(px - prev.x, py - prev.y),
        joint: i === steps,
      });
    }
    x = cx;
    y = cy;
  }
  return { d, samples, length: samples.at(-1)!.distance };
}

// Insets of the illustration which carry its identity, e.g. the bird's eye
// or the print's pivot. Strokes can cross them, but a day cannot land there.
type Landmark = [left: number, top: number, right: number, bottom: number];
function motif(
  name: string,
  focus: [number, number],
  landmarks: Landmark[],
  ...paths: ReturnType<typeof stroke>[]
) {
  const samples = paths.flatMap((path, part) =>
    path.samples.map(({ x, y, distance, joint }) => ({
      x,
      y,
      part,
      t: distance / path.length,
      joint,
    })),
  );
  return { name, focus: { x: focus[0], y: focus[1] }, landmarks, paths, samples };
}

function polygon(cx: number, cy: number, r: number, star: boolean) {
  const steps = star ? 12 : 6;
  const edges: Segment[] = [];
  for (let i = 1; i <= steps; i++) {
    const angle = (i * Math.PI * 2) / steps + (star ? 0 : Math.PI / 2);
    const radius = star && i % 2 ? r / Math.sqrt(3) : r;
    edges.push([cx + Math.sin(angle) * radius, cy - Math.cos(angle) * radius]);
  }
  return star ? stroke(cx, cy - r, ...edges) : stroke(cx + r, cy, ...edges);
}

// Adjacent stars share the flat-topped hexagon in between.
export const tileRadius = 264;
export const pairedRadius = ((736 - 264) * Math.sqrt(3)) / 4;
function outerTile(side: -1 | 1) {
  const unit = (side * tileRadius) / Math.sqrt(3);
  const x = 500 + unit * 2.5;
  return stroke(x, 168, [500 + unit * 3, 300], [x, 432]);
}

// The four kicks share a bill, but each boot strikes a different height.
export const dancers = [201, 245, 213, 272].map((lift, i) => ({
  x: 54 + i * 218,
  y: 552 - i * 57,
  lift,
}));

export const motifs = {
  night: [
    motif(
      "月下帆船",
      [466, 292],
      [
        [696, 56, 838, 181],
        [339, 8, 414, 48],
      ],
      stroke(42, 449, [265, 493, 652, 493, 955, 419], [823, 548], [223, 566, 215, 552, 42, 449]),
      stroke(469, 467, [469, 43], [424, 151, 258, 328, 105, 384], [341, 382, 432, 414, 469, 430]),
      stroke(517, 91, [629, 258, 825, 340, 897, 359], [773, 346, 634, 370, 515, 414], [517, 91]),
    ),
    motif(
      "卷浪",
      [537, 273],
      [[109, 60, 254, 192]],
      stroke(
        45,
        492,
        [311, 433, 261, 64, 579, 51],
        [749, 38, 868, 130, 883, 246],
        [781, 116, 547, 133, 555, 295],
        [559, 409, 730, 411, 739, 304],
      ),
      stroke(61, 546, [282, 528, 309, 367, 414, 240], [343, 493, 702, 616, 959, 351]),
      stroke(277, 551, [509, 461, 673, 646, 945, 509]),
    ),
  ],
  scroll: [
    motif(
      "云山",
      [552, 217],
      [
        [115, 64, 225, 167],
        [411, 416, 570, 507],
      ],
      stroke(
        964,
        443,
        [886, 475, 897, 239, 805, 236],
        [725, 204, 744, 335, 654, 301],
        [604, 253, 650, 89, 540, 55],
        [398, 4, 408, 373, 313, 309],
        [204, 124, 198, 412, 42, 435],
      ),
      stroke(
        946,
        532,
        [749, 553, 791, 377, 634, 429],
        [544, 457, 537, 258, 458, 358],
        [393, 520, 316, 418, 231, 507],
        [186, 543, 95, 546, 56, 546],
      ),
    ),
    motif(
      "烟雨拱桥",
      [503, 179],
      [
        [746, 64, 862, 167],
        [406, 320, 579, 414],
      ],
      stroke(956, 348, [792, 323, 725, 72, 512, 72], [291, 72, 178, 340, 43, 348]),
      stroke(
        954,
        430,
        [799, 426],
        [691, 406, 703, 211, 512, 211],
        [326, 211, 330, 415, 195, 427],
        [54, 431],
      ),
      stroke(815, 480, [711, 477, 697, 551, 503, 551], [319, 551, 288, 476, 186, 478]),
    ),
  ],
  premiere: [
    motif(
      "舞裙折扇",
      [503, 265],
      [[473, 531, 521, 577]],
      stroke(
        497,
        558,
        [48, 271],
        [87, 160, 99, 156, 197, 167],
        [211, 75, 239, 72, 343, 99],
        [389, 8, 439, 20, 496, 65],
        [572, 14, 620, 25, 649, 104],
        [752, 57, 790, 110, 796, 176],
        [892, 158, 929, 186, 953, 272],
        [497, 558],
      ),
      stroke(197, 167, [497, 558], [343, 99]),
      stroke(496, 65, [497, 558], [649, 104]),
      stroke(796, 176, [497, 558]),
    ),
    motif(
      "四拍舞步",
      [485, 303],
      dancers.map(({ x, y }) => [x + 61, y - 306, x + 115, y - 249]),
      ...dancers.flatMap(({ x, y, lift }) => [
        stroke(
          x,
          y,
          [x + 42, y - 46, x + 19, y - 104, x + 69, y - 139],
          [x + 137, y - 116, x + 196, y - lift + 70, x + 236, y - lift],
        ),
        stroke(x - 23, y - 203, [x + 37, y - 178, x + 102, y - 171, x + 179, y - 325]),
      ]),
    ),
  ],
  bloom: [
    motif(
      "瓶中花束",
      [507, 238],
      [],
      stroke(413, 389, [380, 445, 350, 546, 475, 549], [652, 571, 658, 469, 598, 389], [413, 389]),
      stroke(492, 392, [473, 315, 345, 179, 196, 175], [90, 146, 81, 273, 44, 308]),
      stroke(503, 382, [551, 256, 387, 91, 475, 46], [598, 9, 659, 164, 566, 230]),
      stroke(576, 381, [624, 237, 797, 110, 880, 151], [1004, 187, 939, 356, 775, 298]),
      stroke(415, 382, [318, 273, 228, 412, 114, 454]),
      stroke(603, 401, [723, 430, 859, 351, 947, 419]),
    ),
    motif(
      "鸢尾",
      [504, 277],
      [[450, 280, 550, 342]],
      stroke(
        500,
        306,
        [443, 247, 298, 112, 407, 80],
        [435, -1, 500, 84, 536, 39],
        [625, 34, 625, 149, 565, 197],
        [578, 237, 536, 263, 500, 306],
      ),
      stroke(
        500,
        306,
        [346, 160, 340, 78, 156, 85],
        [128, 141, 35, 83, 65, 175],
        [-11, 249, 138, 276, 211, 253],
        [328, 303, 357, 255, 500, 306],
      ),
      stroke(
        500,
        306,
        [640, 163, 811, 74, 882, 165],
        [945, 157, 1007, 221, 929, 262],
        [947, 330, 819, 347, 761, 303],
        [633, 352, 600, 313, 500, 306],
      ),
      stroke(
        500,
        306,
        [346, 271, 207, 346, 171, 449],
        [100, 521, 219, 564, 283, 520],
        [373, 541, 440, 392, 500, 306],
      ),
      stroke(
        500,
        306,
        [626, 308, 788, 354, 820, 483],
        [803, 560, 731, 503, 708, 550],
        [583, 587, 591, 396, 500, 306],
      ),
      stroke(500, 306, [514, 416, 469, 488, 514, 553]),
    ),
  ],
  court: [
    motif(
      "六芒星",
      [500, 300],
      [[449, 249, 551, 351]],
      polygon(500, 300, tileRadius, true),
      outerTile(1),
      outerTile(-1),
      polygon(500, 300, 125, false),
    ),
    motif(
      "连星砖",
      [500, 300],
      [
        [235, 271, 293, 329],
        [707, 271, 765, 329],
      ],
      polygon(500, 300, 102, false),
      polygon(264, 300, pairedRadius, true),
      polygon(736, 300, pairedRadius, true),
    ),
  ],
  paper: [
    motif(
      "展翼",
      [504, 287],
      [[96, 343, 275, 404]],
      stroke(43, 66, [170, 63, 378, 102, 492, 305], [598, 132, 837, 66, 954, 62]),
      stroke(857, 163, [762, 294, 691, 260, 574, 380], [471, 485, 299, 351, 199, 203]),
      stroke(124, 393, [275, 305, 285, 425, 412, 415], [566, 404, 647, 536, 855, 543]),
    ),
    motif(
      "临水",
      [557, 304],
      [
        [78, 70, 349, 185],
        [310, 53, 450, 150],
      ],
      stroke(
        77,
        184,
        [266, 100],
        [393, -27, 515, 72, 400, 205],
        [320, 277, 391, 399, 581, 397],
        [772, 409, 801, 310, 942, 351],
      ),
      stroke(417, 261, [570, 171, 785, 169, 941, 351]),
      stroke(745, 524, [590, 476, 323, 488, 165, 541]),
    ),
  ],
} as const satisfies Record<Edition, ReturnType<typeof motif>[]>;
export type Motif = ReturnType<typeof motif>;
export type Sample = Motif["samples"][number];
