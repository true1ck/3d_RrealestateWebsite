// Drag to go all the way round the tower: scrubs a looping clip of the camera circling it,
// listed as "Orbit" in public/media/manifest.json. The button stays hidden until there is one.
import { frameSequence } from './media.js';
import { crop, position, wrap } from './tower.js';

export function initRotate(manifest) {
  const button = document.querySelector('#explore'), view = document.querySelector('#rotate');
  const canvas = view.querySelector('canvas');
  let sequence, turn = 0, from = null;

  const draw = () => {
    canvas.style.objectPosition = position(crop(canvas, turn));
    sequence.draw(turn);
  };
  const setOpen = (on) => {
    document.body.classList.toggle('exploring', on);
    view.hidden = !on;
    button.setAttribute('aria-pressed', on);
    button.textContent = on ? 'Close' : 'Rotate the tower';
    if (on) draw();
  };
  const go = (by) => {
    turn = wrap(turn + by);
    draw();
  };

  manifest.then((m) => {
    if (!m.Orbit) return;
    sequence = frameSequence(canvas, m.Orbit, () => {});
    button.hidden = false;
  });
  button.addEventListener('click', () => setOpen(view.hidden));
  view.addEventListener('pointerdown', (e) => {
    from = e.clientX;
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', (e) => {
    if (from === null) return;
    go((from - e.clientX) / innerWidth);
    from = e.clientX;
  });
  for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, () => (from = null));
  addEventListener('resize', () => { if (!view.hidden) draw(); });
  addEventListener('keydown', (e) => {
    if (view.hidden) return;
    if (e.key === 'Escape') setOpen(false);
    if (e.key === 'ArrowLeft') go(-0.02);
    if (e.key === 'ArrowRight') go(0.02);
  });
}
