// Where the tower sits in the Orbit frames (public/media/orbit/), measured at nineteen points
// round the circle: frame number (of 176), then [x, y] of the left edge, front corner and
// right edge where level 2 starts, then where level 32 ends, in the frames' 1280x720 pixels.
// Re-measure these if the footage is replaced.
const FRAMES = 176;
const KEYS = [
  [0, [643, 625], [785, 652], [890, 628], [643, 150], [785, 105], [890, 160]],
  [8, [635, 628], [755, 652], [888, 625], [635, 145], [755, 100], [888, 150]],
  [17, [638, 640], [738, 652], [880, 640], [638, 115], [738, 100], [880, 125]],
  [27, [620, 640], [725, 650], [857, 640], [620, 100], [725, 92], [857, 110]],
  [37, [595, 615], [733, 645], [850, 612], [595, 112], [733, 90], [850, 120]],
  [47, [573, 610], [728, 640], [833, 610], [573, 115], [728, 90], [833, 115]],
  [56, [564, 612], [656, 640], [815, 612], [564, 115], [656, 95], [815, 115]],
  [66, [574, 615], [615, 635], [802, 615], [574, 100], [615, 95], [802, 105]],
  [76, [589, 635], [690, 645], [791, 635], [589, 100], [690, 98], [791, 100]],
  [87, [589, 635], [690, 645], [792, 635], [589, 100], [690, 98], [792, 100]],
  [97, [600, 630], [791, 650], [830, 620], [600, 115], [791, 92], [830, 120]],
  [106, [583, 632], [772, 650], [835, 625], [583, 118], [772, 90], [835, 125]],
  [115, [570, 635], [740, 650], [832, 628], [570, 130], [740, 88], [832, 135]],
  [124, [570, 628], [660, 648], [838, 622], [570, 140], [660, 92], [838, 140]],
  [134, [582, 628], [672, 648], [847, 625], [582, 145], [672, 92], [847, 122]],
  [144, [598, 625], [720, 640], [849, 625], [598, 120], [720, 88], [849, 108]],
  [154, [593, 625], [720, 640], [842, 625], [593, 118], [720, 85], [842, 100]],
  [160, [593, 625], [720, 640], [852, 625], [593, 118], [720, 90], [852, 95]],
  [169, [632, 625], [780, 652], [878, 628], [632, 148], [780, 105], [878, 160]],
];

export const wrap = (turn) => ((turn % 1) + 1) % 1;

// The six points at `turn` (0 to 1, once round), blended between the two nearest measurements.
export function outline(turn) {
  const at = wrap(turn) * FRAMES;
  const next = KEYS.findIndex((key) => key[0] > at);
  const i = (next === -1 ? KEYS.length : next) - 1;
  const a = KEYS[i], b = KEYS[(i + 1) % KEYS.length];
  const t = (at - a[0]) / (((b[0] - a[0] + FRAMES) % FRAMES) || FRAMES);
  return a.slice(1).map(([x, y], n) => [x + (b[n + 1][0] - x) * t, y + (b[n + 1][1] - y) * t]);
}

// On a box narrower than 16:9 the frame's sides are cut off: how far in from the left
// (in frame pixels) the visible window starts so the tower stays in the middle of it.
export function crop(box, turn) {
  const visible = Math.min(1, box.clientWidth / (box.clientHeight * 16 / 9));
  const points = outline(turn), centre = (points[0][0] + points[2][0]) / 2;
  const spare = 1280 * (1 - visible);
  const left = Math.min(spare, Math.max(0, centre - 640 * visible));
  return { left, spare };
}

// The same window as a CSS object-position, for a canvas with object-fit: cover.
export const position = ({ left, spare }) => (spare > 1 ? `${(left / spare) * 100}% 50%` : '');
