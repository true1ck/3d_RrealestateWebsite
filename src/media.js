// Filmed or AI-generated footage per tour stop. A stop listed in
// public/media/manifest.json is covered by its clip or still, played by scrolling.
// The Availability stop is drawn in the page itself, for the floor picker (picker.js).
const clamp = (v) => Math.min(1, Math.max(0, v));
// A stop with a sharp still stays on it for the first part of its scroll, while its card is read.
const HOLD = 0.22;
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
  let lastMid = 0;

  function update(mid = lastMid) {
    lastMid = mid;
    let raised = 0;
    for (const [section, el] of slots) {
      const { offsetTop: top, offsetHeight: height } = section;
      const first = section === sections[0];
      // The page opens on the first stop, so its clip starts at the top of the page, not halfway through.
      const scrolled = clamp(first ? (mid - innerHeight / 2) / (top + height - innerHeight / 2) : (mid - top) / height);
      const progress = el.sequence?.sharp ? clamp((scrolled - HOLD) / (1 - HOLD)) : scrolled;
      // Fade across the boundary between neighbouring stops.
      const fade = innerHeight * 0.25;
      const opacity = Math.min(first ? 1 : clamp((mid - top + fade / 2) / fade), clamp((top + height - mid + fade / 2) / fade));
      el.style.opacity = opacity;
      if (!opacity) continue;
      const { focus, raise } = section.dataset;
      if (raise !== undefined) raised = Math.max(raised, opacity);
      if (focus) aim(el, along(focus.split(' ').map(Number), progress) / 100);
      if (el.sequence) {
        el.sequence.draw(progress);
      } else if (el.tagName === 'IMG') {
        el.style.transform = `scale(${1.04 + progress * 0.12})`;
      }
    }
    // Darken what the shortened frames leave uncovered on phones.
    layer.style.setProperty('--raised', raised);
  }

  const manifest = fetch('media/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  manifest.then((list) => {
    for (const section of sections) {
      const file = list[section.dataset.shot];
      let el = section.dataset.shot === 'Availability' ? document.querySelector('#tower-still') : null;
      if (!el && !file) continue;
      if (!el) {
        el = document.createElement(typeof file === 'string' ? 'img' : 'canvas');
        if (typeof file !== 'string') el.sequence = frameSequence(el, file, () => update());
        el.addEventListener('error', () => { slots.delete(section); el.remove(); update(); });
        if (typeof file === 'string') el.src = `media/${file}`;
      }
      el.classList.toggle('raised', 'raise' in section.dataset);
      layer.append(el);
      slots.set(section, el);
    }
    update();
    document.body.classList.add('ready');
  });

  return { update, manifest };
}

// A clip cut into numbered stills, drawn to a canvas. Scrolling picks the frame,
// which stays smooth in every browser, unlike seeking a video.
// `loop` marks a clip that ends where it began, so progress 1 is the first frame again.
// `still` is the picture the clip was made from: the same view as its first frame, much sharper.
export function frameSequence(canvas, { dir, frames, ext = 'jpg', loop = false, still }, onReady) {
  const images = [];
  const context = canvas.getContext('2d');
  let wanted = 0, shown = '', fetching = false, sharp;

  // naturalWidth alone is set mid-download, when drawImage can still draw nothing.
  const arrived = (image) => image?.complete && image.naturalWidth;
  const at = (i) => (loop ? ((i % frames) + frames) % frames : i);

  // How much of the still to lay over the frame: all of it on the first frame, none three frames on.
  function cover() {
    if (!arrived(sharp)) return 0;
    const away = loop ? Math.min(wanted, frames - wanted) : wanted;
    return Math.max(0, 1 - away / 3);
  }

  function paint() {
    const over = cover();
    // Nearest frame that has arrived, either side, so early scrolling never shows a blank.
    for (let gap = 0; gap < frames; gap++) {
      const i = [at(wanted - gap), at(wanted + gap)].find((n) => arrived(images[n]));
      if (i === undefined) continue;
      const key = `${i}/${over}`;
      if (key === shown) return;
      const image = images[i], size = over ? sharp : image;
      if (canvas.width !== size.naturalWidth) [canvas.width, canvas.height] = [size.naturalWidth, size.naturalHeight];
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      if (over) {
        context.globalAlpha = over;
        context.drawImage(sharp, 0, 0, canvas.width, canvas.height);
        context.globalAlpha = 1;
      }
      shown = key;
      return;
    }
  }

  function load(i) {
    if (images[i]) return;
    images[i] = new Image();
    images[i].onload = () => { paint(); if (i === 0) onReady(); };
    images[i].src = `media/${dir}${String(i + 1).padStart(4, '0')}.${ext}`;
  }
  load(0);

  return {
    sharp: Boolean(still),
    draw(progress) {
      wanted = loop ? at(Math.round(progress * frames)) : Math.round(progress * (frames - 1));
      // Fetch the rest only once this stop is on screen: every eighth frame first,
      // so the whole move works roughly while the frames between are still coming.
      if (!fetching) {
        fetching = true;
        if (still) {
          sharp = new Image();
          sharp.onload = paint;
          sharp.src = `media/${dir}${still}`;
        }
        for (const step of [8, 4, 2, 1]) for (let i = 0; i < frames; i += step) load(i);
      }
      paint();
    },
  };
}
