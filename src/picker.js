// Floor picker over the Availability still (public/media/availability.jpg, 1280x720).
import { showFloor } from './ui.js';

const LEVELS = 31; // levels 2 to 32
// Where level 2 starts and level 32 ends at the tower's left edge, front corner and right edge,
// in the still's own pixels. Re-measure these if the still is replaced.
const FOOT = [[642, 625], [785, 652], [893, 628]];
const HEAD = [[642, 152], [785, 100], [893, 160]];
const TOWER_X = 768;

// Point on the facade `t` of the way up from level 2 (0) to the top of level 32 (1).
const up = (i, t) => FOOT[i][1] + (HEAD[i][1] - FOOT[i][1]) * t;

export function initPicker() {
  const svg = document.querySelector('#tower-still'), band = document.querySelector('#floor-band');
  const slider = document.querySelector('#floor');

  function pick(level) {
    const picked = Math.min(32, Math.max(2, level));
    slider.value = picked;
    const at = (t) => FOOT.map(([x], i) => `${x},${up(i, t)}`);
    band.setAttribute('points', [...at((picked - 1) / LEVELS), ...at((picked - 2) / LEVELS).reverse()].join(' '));
    showFloor(picked);
  }

  // Tall screens crop the sides, so centre the frame on the tower there.
  const frame = () => svg.setAttribute('viewBox', `${innerWidth < innerHeight ? TOWER_X - 640 : 0} 0 1280 720`);

  slider.addEventListener('input', () => pick(+slider.value));
  addEventListener('click', (e) => {
    if (!+svg.style.opacity || e.target.closest('.card, button, a, header, .solid')) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (p.x < FOOT[0][0] || p.x > FOOT[2][0]) return;
    const i = p.x < FOOT[1][0] ? 0 : 1;
    const k = (p.x - FOOT[i][0]) / (FOOT[i + 1][0] - FOOT[i][0]);
    const foot = up(i, 0) + (up(i + 1, 0) - up(i, 0)) * k, head = up(i, 1) + (up(i + 1, 1) - up(i, 1)) * k;
    const t = (foot - p.y) / (foot - head);
    if (t >= 0 && t <= 1) pick(2 + Math.floor(t * LEVELS));
  });
  addEventListener('resize', frame);
  frame();
  pick(+slider.value);
}
