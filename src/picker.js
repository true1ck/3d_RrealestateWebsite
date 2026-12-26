// Floor picker on the turning tower: drag sideways to go round it, tap a floor to pick it.
// The highlight follows the tower using the measurements in tower.js.
import { frameSequence } from './media.js';
import { crop, outline, position, wrap } from './tower.js';
import { showFloor } from './ui.js';

const LEVELS = 31; // levels 2 to 32
// On first arrival the view swings round to the front, to show that the tower turns.
const SWEEP = 0.18, SWEEP_MS = 2400;

export function initPicker(manifest) {
  const stop = document.querySelector('[data-shot="Availability"]');
  const box = document.querySelector('#tower-still');
  const canvas = box.querySelector('canvas'), svg = box.querySelector('svg');
  const band = document.querySelector('#floor-band'), slider = document.querySelector('#floor');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let sequence, level = +slider.value, from = null, travelled = 0;
  let onScreen = false, swept = calm.matches, touched = false, turn = swept ? 0 : 1 - SWEEP;

  // Point `t` of the way up the facade at corner i (0 left, 1 front, 2 right).
  const up = (points, i, t) => [points[i][0] + (points[i + 3][0] - points[i][0]) * t, points[i][1] + (points[i + 3][1] - points[i][1]) * t];

  function draw() {
    const points = outline(turn);
    const at = (t) => [0, 1, 2].map((i) => up(points, i, t).join(','));
    band.setAttribute('points', [...at((level - 1) / LEVELS), ...at((level - 2) / LEVELS).reverse()].join(' '));
    if (box.clientWidth) {
      const window = crop(box, turn);
      canvas.style.objectPosition = position(window);
      // The SVG centres its viewBox; shift it to the same window the canvas shows.
      svg.setAttribute('viewBox', `${window.left - window.spare / 2} 0 1280 720`);
    }
    if (onScreen) sequence?.draw(turn);
  }

  function pick(value) {
    level = Math.min(32, Math.max(2, value));
    slider.value = level;
    showFloor(level);
    draw();
  }

  // Which floor is under a tap, if it landed on the tower.
  function tap(x, y) {
    const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM().inverse());
    const points = outline(turn);
    const i = p.x < points[1][0] ? 0 : 1;
    const k = (p.x - points[i][0]) / (points[i + 1][0] - points[i][0]);
    if (p.x < points[0][0] || p.x > points[2][0]) return;
    const foot = points[i][1] + (points[i + 1][1] - points[i][1]) * k;
    const head = points[i + 3][1] + (points[i + 4][1] - points[i + 3][1]) * k;
    const t = (foot - p.y) / (foot - head);
    if (t >= 0 && t <= 1) pick(2 + Math.floor(t * LEVELS));
  }

  function sweep() {
    if (swept) return;
    swept = true;
    const start = performance.now();
    requestAnimationFrame(function step(now) {
      if (touched) return; // the visitor has taken over
      const left = 1 - Math.min(1, Math.max(0, now - start) / SWEEP_MS);
      turn = wrap(1 - SWEEP * left ** 3);
      draw();
      if (left) requestAnimationFrame(step);
    });
  }

  stop.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.card') || !e.isPrimary || e.button) return;
    from = e.clientX;
    travelled = 0;
    swept = touched = true;
    stop.setPointerCapture(e.pointerId);
  });
  stop.addEventListener('pointermove', (e) => {
    if (from === null) return;
    turn = wrap(turn + (from - e.clientX) / innerWidth);
    travelled += Math.abs(e.clientX - from);
    from = e.clientX;
    draw();
  });
  stop.addEventListener('pointerup', (e) => {
    if (from !== null && travelled < 8) tap(e.clientX, e.clientY);
    from = null;
  });
  // A vertical swipe scrolls the page instead (touch-action: pan-y).
  stop.addEventListener('pointercancel', () => (from = null));
  slider.addEventListener('input', () => pick(+slider.value));
  addEventListener('resize', draw);

  manifest.then((list) => {
    if (!list.Orbit) return;
    sequence = frameSequence(canvas, list.Orbit, () => {});
    // Fetch the other views only as the visitor gets close to this stop.
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      draw();
    }, { rootMargin: '50% 0px' }).observe(stop);
    // Sweep once the stop reaches the middle of the screen.
    new IntersectionObserver(([entry]) => entry.isIntersecting && sweep(), { rootMargin: '-45% 0px' }).observe(stop);
  });
  pick(level);
}
