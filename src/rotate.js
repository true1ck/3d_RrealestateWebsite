// Drag to look around the tower: scrubs a clip of the camera circling it, listed
// as "Orbit" in public/media/manifest.json. The button stays hidden until there is one.
import { frameSequence } from './media.js';

export function initRotate(manifest) {
  const button = document.querySelector('#explore'), view = document.querySelector('#rotate');
  const canvas = view.querySelector('canvas');
  let sequence, progress = 0.5, from = null;

  const setOpen = (on) => {
    document.body.classList.toggle('exploring', on);
    view.hidden = !on;
    button.setAttribute('aria-pressed', on);
    button.textContent = on ? 'Close' : 'Rotate the tower';
    if (on) sequence.draw(progress);
  };
  const turn = (by) => {
    progress = Math.min(1, Math.max(0, progress + by));
    sequence.draw(progress);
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
    turn((from - e.clientX) / innerWidth);
    from = e.clientX;
  });
  for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, () => (from = null));
  addEventListener('keydown', (e) => {
    if (view.hidden) return;
    if (e.key === 'Escape') setOpen(false);
    if (e.key === 'ArrowLeft') turn(-0.03);
    if (e.key === 'ArrowRight') turn(0.03);
  });
}
