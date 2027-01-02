import type { Edition } from "./recap";

export type Point = { x: number; y: number };
type Segment = [number, number] | [number, number, number, number, number, number];

// One drawing, in a 1000 × 600 viewBox. Sample the same strokes we paint so
// placement works before the SVG is mounted and never needs a layout read.
function stroke(x: number, y: number, ...segments: Segment[]) {
  const samples = [{ x, y, distance: 0 }];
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
  route: ReturnType<typeof stroke>,
  ...art: ReturnType<typeof stroke>[]
) {
  // Only this uninterrupted contour carries dates. Other strokes paint the
  // object but never send time back across a junction or to a second origin.
  return {
    name,
    focus: { x: focus[0], y: focus[1] },
    landmarks,
    route,
    paths: art.length ? art : [route],
  };
}

// Adjacent stars share the flat-topped hexagon in between.
export const tileRadius = 264;
export const pairedRadius = ((736 - 264) * Math.sqrt(3)) / 4;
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
      stroke(
        317,
        546,
        [157, 529, 105, 477, 49, 424],
        [253, 370, 392, 170, 481, 61],
        [597, 215, 753, 333, 945, 406],
        [894, 511, 817, 545, 650, 548],
      ),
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
        [760, 39, 926, 120, 911, 314],
        [889, 551, 480, 556, 493, 296],
        [503, 156, 699, 132, 744, 292],
      ),
      stroke(
        45,
        492,
        [311, 433, 261, 64, 579, 51],
        [749, 38, 868, 130, 883, 246],
        [781, 116, 547, 133, 555, 295],
        [559, 409, 730, 411, 739, 304],
      ),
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
        944,
        459,
        [870, 440, 926, 229, 802, 231],
        [745, 226, 712, 346, 656, 300],
        [603, 249, 645, 83, 540, 56],
        [412, 22, 395, 366, 313, 309],
        [194, 171, 177, 389, 52, 437],
      ),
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
      stroke(948, 422, [813, 371, 760, 72, 512, 72], [281, 72, 181, 391, 53, 422]),
      stroke(956, 348, [792, 323, 725, 72, 512, 72], [291, 72, 178, 340, 43, 348]),
      stroke(
        954,
        430,
        [799, 426],
        [691, 406, 703, 211, 512, 211],
        [326, 211, 330, 415, 195, 427],
        [54, 431],
      ),
    ),
  ],
  premiere: [
    motif(
      "舞裙折扇",
      [503, 265],
      [[473, 531, 521, 577]],
      stroke(
        325,
        460,
        [56, 269],
        [79, 179, 116, 156, 197, 167],
        [236, 85, 270, 73, 343, 99],
        [371, 23, 430, 20, 496, 65],
        [580, 24, 629, 42, 649, 104],
        [729, 71, 787, 96, 796, 176],
        [881, 166, 918, 192, 944, 270],
        [672, 460],
      ),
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
    ),
    motif(
      "四拍舞步",
      [485, 303],
      dancers.map(({ x, y }) => [x + 61, y - 306, x + 115, y - 249]),
      stroke(
        49,
        527,
        [78, 357, 167, 313, 255, 409],
        [304, 461, 359, 171, 472, 337],
        [549, 431, 572, 108, 687, 277],
        [765, 389, 811, 128, 951, 117],
      ),
    ),
  ],
  bloom: [
    motif(
      "瓶中花束",
      [507, 238],
      [],
      stroke(
        374,
        510,
        [365, 326, 53, 433, 67, 225],
        [83, 71, 268, 135, 322, 177],
        [399, 234, 322, 39, 485, 38],
        [655, 39, 619, 245, 708, 174],
        [803, 72, 981, 157, 913, 288],
        [864, 386, 629, 329, 615, 510],
      ),
      stroke(413, 389, [380, 445, 350, 546, 475, 549], [652, 571, 658, 469, 598, 389], [413, 389]),
    ),
    motif(
      "鸢尾",
      [504, 277],
      [[450, 280, 550, 342]],
      stroke(
        320,
        526,
        [146, 589, 108, 421, 245, 333],
        [310, 289, 6, 311, 64, 164],
        [137, 3, 301, 106, 367, 177],
        [398, 210, 329, 42, 490, 47],
        [651, 50, 570, 236, 642, 188],
        [756, 112, 927, 92, 949, 221],
        [963, 336, 832, 331, 755, 329],
        [737, 330, 932, 551, 667, 533],
      ),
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
      stroke(
        423.8,
        432,
        [271.4, 432],
        [347.6, 300],
        [271.4, 168],
        [423.8, 168],
        [500, 36],
        [576.2, 168],
        [728.6, 168],
        [652.4, 300],
        [728.6, 432],
        [576.2, 432],
      ),
    ),
    motif(
      "连星砖",
      [500, 300],
      [
        [235, 271, 293, 329],
        [707, 271, 765, 329],
      ],
      stroke(
        264,
        504,
        [205, 402],
        [87, 402],
        [146, 300],
        [87, 198],
        [205, 198],
        [264, 96],
        [323, 198],
        [441, 198],
        [500, 300],
        [559, 198],
        [677, 198],
        [736, 96],
        [795, 198],
        [913, 198],
        [854, 300],
        [913, 402],
        [795, 402],
        [736, 504],
      ),
    ),
  ],
  paper: [
    motif(
      "展翼",
      [504, 287],
      [[96, 343, 275, 404]],
      stroke(72, 80, [229, 76, 371, 121, 491, 322], [616, 139, 759, 86, 927, 77]),
    ),
    motif(
      "临水",
      [557, 304],
      [
        [78, 70, 349, 185],
        [310, 53, 450, 150],
      ],
      stroke(
        344,
        281,
        [480, 278, 493, 195, 672, 212],
        [763, 219, 856, 261, 917, 354],
        [962, 420, 892, 508, 766, 517],
        [610, 527, 391, 459, 140, 538],
      ),
    ),
  ],
} as const satisfies Record<Edition, ReturnType<typeof motif>[]>;
export type Motif = ReturnType<typeof motif>;
