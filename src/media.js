// Filmed or AI-generated footage per tour stop. A stop listed in
// public/media/manifest.json is covered by its clip or still, played by scrolling.
// Stops without media keep the live 3D scene.
const clamp = (v) => Math.min(1, Math.max(0, v));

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
      if (el.tagName === 'VIDEO') {
        const t = progress * (el.duration - 0.05);
        if (Number.isFinite(t) && !el.seeking && Math.abs(el.currentTime - t) > 0.03) el.currentTime = t;
      } else {
        el.style.transform = `scale(${1.04 + progress * 0.12})`;
      }
    }
    document.body.classList.toggle('filmed', cover > 0.5);
  }

  fetch('media/manifest.json')
    .then((r) => (r.ok ? r.json() : {}))
    .then((manifest) => {
      for (const section of sections) {
        const file = manifest[section.dataset.shot];
        if (!file) continue;
        const video = /\.(mp4|webm)$/i.test(file);
        const el = document.createElement(video ? 'video' : 'img');
        if (video) {
          Object.assign(el, { muted: true, playsInline: true, preload: 'auto' });
          el.addEventListener('loadeddata', () => update());
          el.addEventListener('seeked', () => update());
        }
        el.addEventListener('error', () => { slots.delete(section); el.remove(); update(); });
        el.src = `media/${file}`;
        layer.append(el);
        slots.set(section, el);
      }
      document.body.classList.toggle('has-media', slots.size > 0);
      update();
    })
    .catch(() => {}); // no manifest: 3D only

  return { update, covering: () => cover === 1 };
}
