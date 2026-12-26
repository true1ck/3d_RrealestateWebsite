import '@fontsource-variable/manrope';
import '@fontsource/cormorant-garamond/latin-500.css';
import './style.css';
import { initUI } from './ui.js';
import { initMedia } from './media.js';
import { initPicker } from './picker.js';
import { initRotate } from './rotate.js';

const sections = [...document.querySelectorAll('[data-shot]')];
const rail = sections.map((el, n) => {
  const b = document.createElement('button');
  b.innerHTML = `<span>${el.dataset.shot}</span>`;
  b.addEventListener('click', () => {
    // Where the stop's card rests: mid-screen, or at the foot of a phone screen, under the footage.
    const card = el.querySelector('.card, .hero').getBoundingClientRect();
    const middle = card.top + card.height / 2 + scrollY - innerHeight / 2;
    const foot = card.bottom + scrollY + 16 - innerHeight;
    scrollTo({ top: n === 0 ? 0 : matchMedia('(max-width:800px)').matches ? foot : Math.max(middle, foot) });
  });
  document.querySelector('#rail').append(b);
  return b;
});

initUI();
const media = initMedia(sections);
initPicker(media.manifest);
initRotate(media.manifest);

function readScroll() {
  const mid = scrollY + innerHeight / 2;
  const active = sections.findLastIndex((el) => el.offsetTop <= mid);
  rail.forEach((el, n) => el.classList.toggle('on', n === Math.max(0, active)));
  media.update(mid);
}
addEventListener('scroll', readScroll, { passive: true });
addEventListener('resize', readScroll);
readScroll();
