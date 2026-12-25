const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

const TYPES = [
  { name: '2 BHK Skyline', area: 1280, base: 1.85 },
  { name: '3 BHK Panorama', area: 1940, base: 2.9 },
  { name: '4 BHK Sky Residence', area: 3150, base: 5.1 },
];

// Illustrative inventory, fixed per level so it never changes between visits.
export function showFloor(level) {
  const type = TYPES[level >= 26 ? 2 : level >= 13 ? 1 : 0];
  const status = level === 24 ? 'Show residence' : (level * 7) % 11 < 3 ? 'Sold' : (level * 5) % 13 < 3 ? 'On hold' : 'Available';
  $('#floor-name').textContent = `Level ${level}`;
  $('#floor-type').textContent = type.name;
  $('#floor-area').textContent = `${type.area.toLocaleString('en-IN')} ft²`;
  $('#floor-price').textContent = `₹${(type.base + level * 0.035).toFixed(2)} Cr`;
  $('#floor-status').textContent = status;
  $('#floor-status').dataset.state = status;
}

export function initUI(world) {
  const press = (buttons, active) => buttons.forEach((b) => b.setAttribute('aria-pressed', b === active));

  const times = $$('[data-time]');
  times.forEach((b) => b.addEventListener('click', () => { world.setTime(+b.dataset.time); press(times, b); }));

  const finishes = $$('[data-finish]');
  finishes.forEach((b) => b.addEventListener('click', () => { world.setFinish(b.dataset.finish); press(finishes, b); }));

  const explore = $('#explore');
  const setExplore = (on) => {
    document.body.classList.toggle('exploring', on);
    explore.setAttribute('aria-pressed', on);
    explore.textContent = on ? 'Exit 3D explore' : 'Explore in 3D';
    world.setExplore(on);
  };
  explore.addEventListener('click', () => setExplore(!document.body.classList.contains('exploring')));
  addEventListener('keydown', (e) => e.key === 'Escape' && document.body.classList.contains('exploring') && setExplore(false));

  const price = $('#price'), down = $('#down'), rate = $('#rate'), years = $('#years');
  function emi() {
    const loan = price.value * 1e5 * (1 - down.value / 100);
    const r = rate.value / 1200, n = years.value * 12;
    const monthly = (loan * r * (1 + r) ** n) / ((1 + r) ** n - 1);
    $('#price-out').textContent = `₹${(price.value / 100).toFixed(2)} Cr`;
    $('#down-out').textContent = `${down.value}%`;
    $('#rate-out').textContent = `${(+rate.value).toFixed(2)}%`;
    $('#years-out').textContent = `${years.value} years`;
    $('#emi').textContent = inr(monthly);
    $('#loan').textContent = inr(loan);
    $('#interest').textContent = inr(monthly * n - loan);
  }
  [price, down, rate, years].forEach((el) => el.addEventListener('input', emi));
  emi();

  $('#enquiry').addEventListener('submit', (e) => {
    e.preventDefault();
    $('#sent').textContent = `Thank you, ${new FormData(e.target).get('name')}. This is a demo, so nothing was sent.`;
    e.target.reset();
  });
}

// Hide the scene controls once the visitor scrolls past the 3D tour, and note
// when a card is underneath them (phones hide them then; see style.css).
function placeControls() {
  const homes = document.querySelector('#homes');
  document.body.classList.toggle('past-tour', homes.getBoundingClientRect().top < innerHeight * 0.6);
  const dock = document.querySelector('.dock').getBoundingClientRect();
  document.body.classList.toggle('dock-covered', $$('.shot .card, .shot .hero').some((card) => {
    const box = card.getBoundingClientRect();
    return box.top < dock.bottom && box.bottom > dock.top && box.left < dock.right && box.right > dock.left;
  }));
}
addEventListener('scroll', placeControls, { passive: true });
addEventListener('resize', placeControls);
