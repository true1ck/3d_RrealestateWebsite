import '@fontsource-variable/manrope';
import '@fontsource/cormorant-garamond/latin-500.css';
import './style.css';
import { initUI } from './ui.js';
import { initMedia } from './media.js';
import { initPicker } from './picker.js';
import { initRotate } from './rotate.js';

const sections = [...document.querySelectorAll('[data-shot]')];
const rail = sections.map((el) => {
  const b = document.createElement('button');
  b.innerHTML = `<span>${el.dataset.shot}</span>`;
  b.addEventListener('click', () => scrollTo({ top: el.offsetTop + el.offsetHeight / 2 - innerHeight / 2 }));
  document.querySelector('#rail').append(b);
  return b;
});

initUI();
initPicker();
const media = initMedia(sections);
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
