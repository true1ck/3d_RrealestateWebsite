// Every texture is generated at runtime, so the site ships no image assets.
import * as THREE from 'three';

let seed = 7;
export const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function canvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}

function speckle(g, s, count, alpha) {
  for (let i = 0; i < count; i++) {
    const v = rand() > 0.5 ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${rand() * alpha})`;
    const r = rand() * 2.2 + 0.4;
    g.fillRect(rand() * s, rand() * s, r, r);
  }
}

function blotches(g, s, count, alpha) {
  for (let i = 0; i < count; i++) {
    const x = rand() * s, y = rand() * s, r = 20 + rand() * 90;
    const v = rand() > 0.5 ? 255 : 0;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${v},${v},${v},${alpha})`);
    grd.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function toTexture(c, repeat, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function concrete(base = '#cfc9bf', repeat = [2, 2]) {
  return toTexture(canvas(512, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    blotches(g, s, 90, 0.05);
    speckle(g, s, 9000, 0.12);
  }), repeat);
}

export function planks(base = [128, 84, 52], repeat = [3, 3], rows = 8) {
  return toTexture(canvas(512, (g, s) => {
    const h = s / rows;
    for (let i = 0; i < rows; i++) {
      const k = 0.82 + rand() * 0.36;
      g.fillStyle = `rgb(${base.map((v) => Math.round(v * k)).join()})`;
      g.fillRect(0, i * h, s, h);
      for (let j = 0; j < 40; j++) {
        g.strokeStyle = `rgba(40,20,8,${rand() * 0.22})`;
        g.lineWidth = rand() * 1.6;
        const y = i * h + rand() * h;
        g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(s * 0.3, y + rand() * 6 - 3, s * 0.6, y + rand() * 6 - 3, s, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(20,10,5,0.55)';
      g.fillRect(0, i * h, s, 2);
      g.fillRect(rand() * s, i * h, 2, h);
    }
  }), repeat);
}

export function tiles(base = '#b9b2a6', repeat = [4, 4], n = 4) {
  return toTexture(canvas(512, (g, s) => {
    const w = s / n;
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
      g.fillStyle = base; g.fillRect(x * w, y * w, w, w);
      g.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${rand() * 0.09})`;
      g.fillRect(x * w, y * w, w, w);
    }
    blotches(g, s, 50, 0.05);
    speckle(g, s, 6000, 0.1);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    for (let i = 0; i < n; i++) { g.fillRect(i * w, 0, 2, s); g.fillRect(0, i * w, s, 2); }
  }), repeat);
}

export function stone(repeat = [2, 1]) {
  return toTexture(canvas(512, (g, s) => {
    g.fillStyle = '#3f3a34'; g.fillRect(0, 0, s, s);
    let y = 0;
    while (y < s) {
      const h = Math.min(18 + rand() * 30, s - y);
      let x = -rand() * 80;
      while (x < s) {
        const w = 50 + rand() * 120;
        const l = 90 + rand() * 70;
        g.fillStyle = `rgb(${l + 12},${l},${l - 16})`;
        g.fillRect(x + 2, y + 2, w - 3, h - 3);
        x += w;
      }
      y += h;
    }
    speckle(g, s, 12000, 0.22);
  }), repeat);
}

export function ground(repeat = [40, 40]) {
  return toTexture(canvas(512, (g, s) => {
    g.fillStyle = '#48582c'; g.fillRect(0, 0, s, s);
    blotches(g, s, 120, 0.09);
    for (let i = 0; i < 9000; i++) {
      g.strokeStyle = `hsla(${75 + rand() * 30},${30 + rand() * 30}%,${18 + rand() * 28}%,0.7)`;
      const x = rand() * s, y = rand() * s;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand() * 4 - 2, y - 3 - rand() * 6); g.stroke();
    }
  }), repeat);
}

export function leaf() {
  const t = toTexture(canvas(256, (g, s) => {
    for (let i = 0; i < 90; i++) {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * s * 0.4;
      g.save();
      g.translate(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d);
      g.rotate(rand() * Math.PI * 2);
      g.fillStyle = `hsl(${80 + rand() * 35},${35 + rand() * 30}%,${18 + rand() * 24}%)`;
      g.beginPath(); g.ellipse(0, 0, 18, 8, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }), [1, 1]);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// Tileable ripple normal map: integer wave numbers make the edges match.
export function waterNormals(size = 256) {
  const waves = Array.from({ length: 24 }, () => {
    const kx = Math.round(rand() * 14 - 7), ky = Math.round(rand() * 14 - 7);
    return [kx, ky, rand() * 6.283, 1 / (1 + Math.hypot(kx, ky))];
  });
  const data = new Uint8Array(size * size * 4);
  const n = new THREE.Vector3();
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, p, a] of waves) {
      const c = Math.cos(((kx * x + ky * y) / size) * 6.283 + p) * a;
      dx += c * kx; dy += c * ky;
    }
    n.set(-dx * 0.16, -dy * 0.16, 1).normalize();
    data.set([(n.x * 0.5 + 0.5) * 255, (n.y * 0.5 + 0.5) * 255, (n.z * 0.5 + 0.5) * 255, 255], (y * size + x) * 4);
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
