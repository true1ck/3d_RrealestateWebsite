// Filmed or AI-generated footage per tour stop. A stop listed in
// public/media/manifest.json is covered by its clip or still, played by scrolling.
// Stops without media keep the live 3D scene.
const clamp = (v) => Math.min(1, Math.max(0, v));
// Value at `progress` (0 to 1) along evenly spaced keyframes.
const along = (keys, progress) => {
  const at = progress * (keys.length - 1), i = Math.floor(at);
  return keys[i] + ((keys[i + 1] ?? keys[i]) - keys[i]) * (at - i);
};

// On a tall box, slide the 16:9 frame sideways so the subject stays in view.
// Wide screens keep the plain centre crop.
function aim(el, subject) {
  const { clientWidth: width, clientHeight: height } = el;
  const visible = width / (height * 16 / 9);
  el.style.objectPosition = width < height ? `${clamp((subject - visible / 2) / (1 - visible)) * 100}% 50%` : '';
}

export function initMedia(sections) {
  const layer = document.querySelector('#cinema');
  const slots = new Map();
  let lastMid = 0, cover = 0, enabled = true;
  const toggle = document.querySelector('#photo');
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    toggle.setAttribute('aria-pressed', enabled);
    update();
  });

  function update(mid = lastMid) {
    lastMid = mid;
    cover = 0;
    let raised = 0;
    for (const [section, el] of slots) {
      const { offsetTop: top, offsetHeight: height } = section;
      const progress = clamp((mid - top) / height);
      // Fade across the boundary between neighbouring stops.
      const fade = innerHeight * 0.25;
      const first = section === sections[0];
      const opacity = Math.min(first ? 1 : clamp((mid - top + fade / 2) / fade), clamp((top + height - mid + fade / 2) / fade));
      el.style.opacity = enabled ? opacity : 0;
      if (!enabled || !opacity) continue;
      cover = Math.max(cover, opacity);
      const { focus, raise } = section.dataset;
      if (raise !== undefined) raised = Math.max(raised, opacity);
      if (focus) aim(el, along(focus.split(' ').map(Number), progress) / 100);
      if (el.sequence) {
        el.sequence.draw(progress);
      } else {
        el.style.transform = `scale(${1.04 + progress * 0.12})`;
      }
    }
    // Backdrop behind the shortened frames, so the 3D canvas doesn't show under them.
    layer.style.setProperty('--raised', raised);
    document.body.classList.toggle('filmed', cover > 0.5);
  }

  fetch('media/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .then((manifest) => {
      for (const section of sections) {
        const file = manifest[section.dataset.shot];
        if (!file) continue;
        const el = typeof file === 'string' ? document.createElement('img') : document.createElement('canvas');
        el.classList.toggle('raised', 'raise' in section.dataset);
        if (typeof file !== 'string') el.sequence = frameSequence(el, file, () => update());
        el.addEventListener('error', () => { slots.delete(section); el.remove(); update(); });
        if (typeof file === 'string') el.src = `media/${file}`;
        layer.append(el);
        slots.set(section, el);
      }
      document.body.classList.toggle('has-media', slots.size > 0);
      update();
    })
    .catch(() => {}); // no manifest: 3D only

  return { update, covering: () => cover === 1 };
}

// A clip cut into numbered stills, drawn to a canvas. Scrolling picks the frame,
// which stays smooth in every browser, unlike seeking a video.
function frameSequence(canvas, { dir, frames }, onReady) {
  const images = [];
  const context = canvas.getContext('2d');
  let wanted = 0, shown = -1;

  function paint() {
    // Nearest frame that has arrived, so early scrolling never shows a blank.
    let i = wanted;
    while (i > 0 && !images[i]?.naturalWidth) i--;
    const image = images[i];
    if (!image?.naturalWidth || i === shown) return;
    if (canvas.width !== image.naturalWidth) [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
    context.drawImage(image, 0, 0);
    shown = i;
  }

  function load(i) {
    if (images[i]) return;
    images[i] = new Image();
    images[i].onload = () => { paint(); if (i === 0) onReady(); };
    images[i].src = `media/${dir}${String(i + 1).padStart(4, '0')}.jpg`;
  }
  load(0);

  return {
    draw(progress) {
      wanted = Math.round(progress * (frames - 1));
      // Fetch the rest only once this stop is on screen.
      for (let i = 0; i < frames; i++) load(i);
      paint();
    },
  };
}
