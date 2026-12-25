// "Meridian": a fictional 32-level residential tower, built entirely from code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import * as tex from './textures.js';

const { rand } = tex;

export const FLOORS = 32;
export const FLOOR_H = 3.2;
export const BASE = 7.4; // top of the double-height lobby
export const floorY = (level) => BASE + (level - 2) * FLOOR_H;
export const SKY_LEVEL = 24;
export const ROOF_Y = floorY(FLOORS + 1);

// Superellipse floor plate, the shape every storey is drawn from.
function plan(a, b, n = 96) {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    return new THREE.Vector2(a * Math.sign(c) * Math.abs(c) ** 0.6, b * Math.sign(s) * Math.abs(s) ** 0.6);
  });
}

function slabGeo(a, b, h) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(plan(a, b)), { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

// Open vertical band following the plan; u runs once around the perimeter.
function bandGeo(a, b, h, uOffset = 0, v0 = 0, v1 = 1) {
  const pts = plan(a, b);
  const pos = [], uv = [], index = [];
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length], u = i / pts.length + uOffset;
    pos.push(p.x, 0, -p.y, p.x, h, -p.y);
    uv.push(u, v0, u, v1);
    if (i < pts.length) { const k = i * 2; index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Night windows. Panes are grouped into rooms; most rooms are dark, and lit ones
// differ in colour, brightness, curtains and furniture, one row per storey.
function windowTexture(cols, rows, litShare, w = 32, h = 64) {
  const c = document.createElement('canvas');
  c.width = cols * w; c.height = rows * h;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  const tones = [[255, 176, 98], [255, 196, 128], [255, 214, 164], [236, 232, 220], [170, 198, 255]];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols;) {
    const span = Math.min(cols - x, 2 + Math.floor(rand() * 4));
    if (rand() < litShare) {
      const tone = tones[Math.floor(rand() ** 1.5 * tones.length)], k = 0.22 + rand() ** 1.6 * 0.7;
      const rgb = (m) => `rgb(${tone.map((v) => Math.round(v * k * m)).join()})`;
      const left = x * w, top = y * h, width = span * w;
      // Ceiling is brightest, floor falls into shadow.
      const fall = g.createLinearGradient(0, top, 0, top + h);
      fall.addColorStop(0, rgb(1)); fall.addColorStop(0.35, rgb(0.72)); fall.addColorStop(1, rgb(0.28));
      g.fillStyle = fall;
      g.fillRect(left + 1, top + h * 0.08, width - 2, h * 0.84);
      const lamp = left + rand() * width, glow = g.createRadialGradient(lamp, top + h * 0.3, 0, lamp, top + h * 0.3, h * 0.6);
      glow.addColorStop(0, 'rgba(255,224,180,0.45)'); glow.addColorStop(1, 'rgba(255,224,180,0)');
      g.fillStyle = glow;
      g.fillRect(left + 1, top + h * 0.08, width - 2, h * 0.84);
      for (let p = 0; p < span; p++) {
        if (rand() < 0.3) { // drawn curtain with soft folds
          for (let f = 0; f < w; f += 4) {
            g.fillStyle = `rgba(30,18,10,${0.25 + rand() * 0.45})`;
            g.fillRect(left + p * w + f, top + h * 0.08, 2 + rand() * 2, h * 0.84);
          }
        }
      }
      g.fillStyle = 'rgba(12,8,6,0.7)'; // furniture silhouettes
      for (let n = 0; n < span; n++) {
        const fh = h * (0.1 + rand() * 0.22);
        g.fillRect(left + rand() * (width - w * 0.7), top + h * 0.92 - fh, w * (0.2 + rand() * 0.7), fh);
      }
    }
    x += span;
  }
  return canvasTexture(c);
}

// Street grid seen from above: sodium lamps along every road between blocks.
function streetTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 1024);
  const step = 1024 / 10; // ten 26 m blocks per tile, streets on the tile edges
  const dot = (x, y, r, color) => {
    const glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color); glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i <= 10; i++) {
    const a = i * step;
    g.fillStyle = 'rgba(255,150,70,0.09)';
    g.fillRect(a - 9, 0, 18, 1024); g.fillRect(0, a - 9, 1024, 18);
    for (let b = 0; b < 1024; b += 34) {
      dot(a + (rand() - 0.5) * 14, b + rand() * 12, 11, `rgba(255,170,86,${0.45 + rand() * 0.5})`);
      dot(b + rand() * 12, a + (rand() - 0.5) * 14, 11, `rgba(255,170,86,${0.45 + rand() * 0.5})`);
    }
  }
  for (let i = 0; i < 900; i++) dot(rand() * 1024, rand() * 1024, 2 + rand() * 5, rand() > 0.25 ? 'rgba(255,190,120,0.8)' : 'rgba(180,210,255,0.8)');
  return canvasTexture(c);
}

export function buildScene(scene, { lowPower }) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    facade: std({ map: tex.concrete('#e9e4da'), roughness: 0.55 }),
    bronze: std({ color: 0x8a6a48, roughness: 0.35, metalness: 0.75 }),
    dark: std({ color: 0x1f2127, roughness: 0.4, metalness: 0.6 }),
    curtain: std({ color: 0x1b2a3c, roughness: 0.06, metalness: 0.85, emissive: 0xffffff, emissiveMap: windowTexture(64, FLOORS - 1, 0.52), envMapIntensity: 1.6 }),
    marble: std({ map: tex.tiles('#e4dccd', [6, 5], 3), roughness: 0.12, metalness: 0.1 }),
    wood: std({ map: tex.planks(), roughness: 0.5 }),
    deck: std({ map: tex.planks([140, 98, 66], [4, 4], 10), roughness: 0.6 }),
    stone: std({ map: tex.stone([3, 2]), roughness: 0.9 }),
    paving: std({ map: tex.tiles('#77746e', [24, 24]), roughness: 0.6 }),
    fabric: std({ color: 0xe6dccb, roughness: 1 }),
    accent: std({ color: 0x8d5236, roughness: 0.9 }),
    leaf: std({ color: 0x3f6b35, roughness: 1, flatShading: true }),
    pool: std({ map: tex.tiles('#2f8f92', [8, 4], 10), roughness: 0.3 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x9fc4d8, roughness: 0.02, metalness: 0.1, transparent: true,
      opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8,
    }),
    crown: std({ color: 0x8a6a48, roughness: 0.35, metalness: 0.7, emissive: 0xffa04a, emissiveIntensity: 0 }),
    lobby: std({ color: 0x6b5238, roughness: 0.8, emissive: 0xffb869, emissiveIntensity: 0, transparent: true, opacity: 0.55 }),
    glow: std({ color: 0x111111, emissive: 0xffc27a, emissiveIntensity: 1 }),
    edge: std({ color: 0x55504a, roughness: 0.5, emissive: 0xffc98a, emissiveIntensity: 0.1 }),
  };

  const tower = new THREE.Group();
  scene.add(tower);

  function mesh(geo, mat, x = 0, y = 0, z = 0, parent = tower) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = mat !== M.glass;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const box = (w, h, d, mat, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const soft = (w, h, d, mat, x, y, z, parent, r = 0.1) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, parent);
  const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 28) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent);
  const ring = (r, t, x, y, z) => { const m = mesh(new THREE.TorusGeometry(r, t, 8, 64), M.glow, x, y, z); m.rotation.x = Math.PI / 2; return m; };

  const dummy = new THREE.Object3D();
  function instanced(geo, mat, count, place, parent = tower) {
    const im = new THREE.InstancedMesh(geo, mat, count);
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      place(dummy, i);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.receiveShadow = true;
    parent.add(im);
    return im;
  }

  // ---------- Storeys ----------
  const slab = slabGeo(14, 9, 0.34), edge = bandGeo(14.02, 9.02, 0.07), rail = bandGeo(13.85, 8.85, 1.05);
  for (let level = 2; level <= FLOORS + 1; level++) {
    const y = floorY(level);
    mesh(slab, M.facade, 0, y - 0.34, 0);
    mesh(edge, M.edge, 0, y - 0.33, 0).castShadow = false;
    if (level > FLOORS) break;
    mesh(rail, M.glass, 0, y, 0);
    if (level !== SKY_LEVEL) mesh(bandGeo(12.3, 7.4, FLOOR_H - 0.34, rand(), (level - 2) / (FLOORS - 1), (level - 1) / (FLOORS - 1)), M.curtain, 0, y, 0);
  }
  // Mullions and bronze fins, skipping the show residence
  const outline = plan(12.36, 7.46, 48);
  const skyIndex = SKY_LEVEL - 2;
  instanced(new THREE.BoxGeometry(0.09, FLOOR_H - 0.34, 0.09), M.dark, outline.length * (FLOORS - 1), (d, i) => {
    const level = Math.floor(i / outline.length), p = outline[i % outline.length];
    d.position.set(p.x, floorY(level + 2) + (FLOOR_H - 0.34) / 2, -p.y);
    if (level === skyIndex) d.scale.setScalar(i % 3 ? 0 : 1);
  });
  for (const x of [-9.5, -3.2, 3.2, 9.5]) for (const z of [-9.1, 9.1]) {
    if (z > 0 && Math.abs(x) < 5) continue;
    box(0.35, ROOF_Y - BASE, 0.5, M.bronze, x, (ROOF_Y + BASE) / 2, z);
  }
  // Service core
  box(5, ROOF_Y, 3.2, M.stone, -2, ROOF_Y / 2, -4.4);

  // ---------- Lobby (levels G and 1) ----------
  box(27.4, 0.3, 17.4, M.marble, 0, 0.15, 0);
  mesh(bandGeo(12.6, 7.8, BASE - 0.64), M.glass, 0, 0.3, 0);
  const posts = plan(12.62, 7.82, 36);
  instanced(new THREE.BoxGeometry(0.1, BASE - 0.64, 0.1), M.dark, posts.length, (d, i) => d.position.set(posts[i].x, (BASE - 0.64) / 2 + 0.3, -posts[i].y));
  for (const [x, z] of [[-8.5, 4.6], [8.5, 4.6], [-8.5, -4], [8.5, -4]]) {
    cyl(0.55, 0.55, BASE - 0.64, M.facade, x, BASE / 2, z);
    ring(0.62, 0.035, x, 0.34, z);
  }
  box(9, 5.6, 0.3, M.wood, 2.5, 3.1, -5.6);
  for (let x = -1.6; x <= 6.8; x += 0.7) box(0.05, 5.6, 0.06, M.glow, x, 3.1, -5.42);
  soft(4.6, 1.15, 1.1, M.marble, 2.5, 0.87, -3.6);
  box(4.4, 0.05, 0.05, M.glow, 2.5, 0.42, -3.02);
  for (const [r, y, x] of [[2.3, 5.5, 0], [1.5, 4.8, 0.9], [0.9, 4.3, -0.6]]) {
    ring(r, 0.05, x, y, 0.4);
    cyl(0.01, 0.01, 6.7 - y, M.dark, x + r, (6.7 + y) / 2, 0.4);
  }
  function lounge(x, z, facing) {
    const g = new THREE.Group();
    g.position.set(x, 0.3, z);
    g.rotation.y = facing;
    tower.add(g);
    soft(3, 0.45, 1.1, M.fabric, 0, 0.35, 0, g, 0.2);
    soft(3, 0.7, 0.35, M.fabric, 0, 0.75, -0.45, g, 0.16);
    soft(0.7, 0.45, 0.2, M.accent, 0.8, 0.75, -0.2, g);
    cyl(0.75, 0.55, 0.38, M.dark, 0, 0.19, 1.5, g);
  }
  lounge(-6.5, -0.6, Math.PI / 2);
  lounge(6.8, 1, -Math.PI / 2);
  const bush = new THREE.IcosahedronGeometry(0.5, 1);
  for (const [x, z] of [[-10, 2.5], [-3.5, -4.8], [8, -3], [10, 3]]) {
    cyl(0.45, 0.32, 0.9, M.bronze, x, 0.75, z);
    for (let i = 0; i < 5; i++) mesh(bush, M.leaf, x + rand() * 0.6 - 0.3, 1.4 + i * 0.28, z + rand() * 0.6 - 0.3).scale.setScalar(1.1 - i * 0.16);
  }
  // Entrance canopy
  box(9, 0.3, 4.2, M.facade, 0, 4.2, 10.4);
  box(8.6, 0.04, 0.08, M.glow, 0, 4.03, 12.4);
  for (const x of [-4.2, 4.2]) cyl(0.09, 0.09, 4, M.bronze, x, 2.1, 12.2);

  // ---------- Show residence on SKY_LEVEL ----------
  const sy = floorY(SKY_LEVEL);
  mesh(slabGeo(12.3, 7.4, 0.03), M.deck, 0, sy, 0);
  mesh(bandGeo(12.3, 7.4, FLOOR_H - 0.34), M.glass, 0, sy, 0);
  box(5.4, 0.03, 3.6, M.fabric, 2.5, sy + 0.05, 2);
  const sofa = new THREE.Group();
  sofa.position.set(2.5, sy, 0.2);
  tower.add(sofa);
  soft(4.4, 0.42, 1.2, M.fabric, 0, 0.3, 0, sofa, 0.2);
  soft(4.4, 0.62, 0.34, M.fabric, 0, 0.62, -0.5, sofa, 0.16);
  soft(1.2, 0.42, 2, M.fabric, -2.2, 0.3, 1.2, sofa, 0.2);
  for (const x of [-1.2, 0.2, 1.5]) soft(0.65, 0.42, 0.2, x > 0 && x < 1 ? M.accent : M.facade, x, 0.72, -0.24, sofa);
  soft(1.7, 0.1, 0.9, M.wood, 2.6, sy + 0.45, 2.2);
  box(1.3, 0.36, 0.6, M.dark, 2.6, sy + 0.22, 2.2);
  cyl(0.1, 0.07, 0.3, M.bronze, 2.9, sy + 0.65, 2.2);
  cyl(1.0, 1.0, 0.08, M.marble, -6, sy + 0.82, 1.5);
  cyl(0.12, 0.4, 0.8, M.bronze, -6, sy + 0.4, 1.5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    soft(0.55, 0.5, 0.55, M.accent, -6 + Math.cos(a) * 1.45, sy + 0.28, 1.5 + Math.sin(a) * 1.45);
  }
  ring(0.8, 0.03, -6, sy + 2.2, 1.5);
  cyl(0.3, 0.22, 0.55, M.dark, 7.6, sy + 0.3, 3.4);
  for (let i = 0; i < 4; i++) mesh(bush, M.leaf, 7.6, sy + 0.8 + i * 0.3, 3.4).scale.setScalar(0.8 - i * 0.13);
  cyl(0.03, 0.03, 1.6, M.bronze, -0.8, sy + 0.8, 0);
  mesh(new THREE.SphereGeometry(0.22, 20, 14), M.glow, -0.8, sy + 1.7, 0);

  // ---------- Rooftop ----------
  const ry = ROOF_Y;
  mesh(slabGeo(13.6, 8.6, 0.05), M.deck, 0, ry, 0);
  mesh(rail, M.glass, 0, ry, 0);
  box(13.4, 0.4, 0.3, M.marble, 1, ry + 0.2, 0.85);
  box(13.4, 0.4, 0.3, M.marble, 1, ry + 0.2, 5.65);
  for (const x of [-5.55, 7.55]) box(0.3, 0.4, 5.1, M.marble, x, ry + 0.2, 3.25);
  box(12.8, 0.04, 4.5, M.pool, 1, ry + 0.08, 3.25);
  const water = new Water(new THREE.PlaneGeometry(12.8, 4.5), {
    textureWidth: lowPower ? 256 : 768,
    textureHeight: lowPower ? 256 : 768,
    waterNormals: tex.waterNormals(),
    sunColor: 0xffffff,
    waterColor: 0x0e6672,
    distortionScale: 0.25,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(1, ry + 0.3, 3.25);
  water.material.uniforms.size.value = 5;
  tower.add(water);
  for (const x of [-4, -1, 2, 5]) {
    soft(0.85, 0.18, 1.9, M.fabric, x, ry + 0.45, -1.2);
    soft(0.85, 0.14, 0.75, M.fabric, x, ry + 0.72, -2.25).rotation.x = 0.7;
    box(0.75, 0.3, 1.7, M.wood, x, ry + 0.2, -1.2);
  }
  // Crown: an open bronze pergola
  for (const x of [-11, -5.5, 0, 5.5, 11]) {
    for (const z of [-7, 7]) box(0.3, 4.6, 0.3, M.bronze, x, ry + 2.3, z);
    box(0.3, 0.3, 14.3, M.bronze, x, ry + 4.6, 0);
    box(0.06, 0.04, 14, M.glow, x, ry + 4.43, 0);
  }

  // Crown screen of slim bronze blades, washed with light at night
  const crown = plan(13.7, 8.7, 72);
  instanced(new THREE.BoxGeometry(0.16, 6.2, 0.16), M.crown, crown.length, (d, i) => d.position.set(crown[i].x, ry + 3.1, -crown[i].y));
  mesh(bandGeo(13.75, 8.75, 0.14), M.crown, 0, ry + 6.15, 0);
  // Vertical bronze fins screening the two narrow ends
  const ends = plan(14.05, 9.05, 144).filter((p) => Math.abs(p.x) > 12.6);
  instanced(new THREE.BoxGeometry(0.14, ROOF_Y - BASE, 0.14), M.bronze, ends.length, (d, i) => d.position.set(ends[i].x, (ROOF_Y + BASE) / 2, -ends[i].y));
  mesh(bandGeo(9, 5.2, BASE - 0.9), M.lobby, 0, 0.35, 0);

  // Highlight band for the floor picker
  const marker = new THREE.Mesh(bandGeo(14.25, 9.25, FLOOR_H - 0.34), new THREE.MeshBasicMaterial({
    color: 0x4fe3ff, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false,
  }));
  marker.visible = false;
  tower.add(marker);

  // ---------- Grounds and city ----------
  const streets = streetTexture();
  streets.repeat.setScalar(1400 / 260);
  streets.offset.setScalar(THREE.MathUtils.euclideanModulo(-713 / 260, 1));
  const ground = mesh(new THREE.CircleGeometry(700, 72), std({ color: 0x1c1e23, roughness: 0.92, emissive: 0xffffff, emissiveMap: streets, emissiveIntensity: 0 }), 0, -0.05, 0, scene);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  box(46, 0.1, 40, M.paving, 0, 0, 4, scene);
  for (const x of [-17, -13, 13, 17]) for (let z = -8; z <= 20; z += 7) {
    cyl(0.14, 0.2, 2.6, M.wood, x, 1.3, z, scene, 8);
    mesh(new THREE.IcosahedronGeometry(1.5, 2), M.leaf, x, 3.6, z, scene).scale.set(1, 1.2, 1);
  }
  for (let x = -9; x <= 9; x += 3) for (const z of [14, 19]) {
    cyl(0.1, 0.1, 0.7, M.dark, x, 0.35, z, scene);
    cyl(0.11, 0.11, 0.08, M.glow, x, 0.74, z, scene);
  }
  // Roads with vehicle light trails
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const cars = [];
  for (const [axis, offset] of [['x', 32], ['x', -46], ['z', 36], ['z', -40]]) {
    const road = box(axis === 'x' ? 800 : 9, 0.05, axis === 'x' ? 9 : 800, M.dark, axis === 'x' ? 0 : offset, 0.02, axis === 'x' ? offset : 0, scene);
    road.castShadow = false;
    for (let i = 0; i < 46; i++) {
      const dir = i % 2 ? 1 : -1;
      const car = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? 1.5 : 0.28, 0.14, axis === 'x' ? 0.28 : 1.5), dir > 0 ? headMat : tailMat);
      car.position.set(axis === 'x' ? 0 : offset + dir * 2, 0.3, axis === 'x' ? offset + dir * 2 : 0);
      car.userData = { axis, dir, at: rand() * 600 - 300, speed: 8 + rand() * 9 };
      car.position[axis] = car.userData.at;
      scene.add(car);
      cars.push(car);
    }
  }

  // City: a dense low-rise neighbourhood, four buildings to a block, with trees between
  const cityMats = [0x6a6258, 0x8b877f, 0x4a5568].map((color) => std({ color, roughness: 0.75, emissive: 0xffffff, emissiveMap: windowTexture(8, 5, 0.34, 24, 32) }));
  const roof = std({ color: 0x3a3d44, roughness: 0.95 });
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const lots = [], trees = [];
  const onRoad = (x, z) => Math.abs(z - 32) < 11 || Math.abs(z + 46) < 11 || Math.abs(x - 36) < 11 || Math.abs(x + 40) < 11;
  for (let bx = -520; bx <= 520; bx += 26) for (let bz = -520; bz <= 520; bz += 26) {
    for (const [ox, oz] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]]) {
      const x = bx + ox + rand() * 2 - 1, z = bz + oz + rand() * 2 - 1, r = Math.hypot(x, z);
      if (r < 40 || r > 520 || onRoad(x, z) || (Math.abs(x) < 26 && z > -20 && z < 26)) continue;
      if (rand() < 0.28) { for (let i = 0; i < 4; i++) trees.push([x + rand() * 9 - 4.5, z + rand() * 9 - 4.5, 1 + rand() * 1.4]); continue; }
      const tall = r > 110 && rand() < 0.035;
      lots.push({ x, z, w: 6 + rand() * 4, d: 6 + rand() * 4, h: tall ? 20 + rand() * 24 : 3.5 + rand() ** 2 * 9, m: Math.floor(rand() * 3) });
      trees.push([x + 5.3, z + rand() * 8 - 4, 0.7 + rand() * 0.9]);
    }
  }
  cityMats.forEach((mat, m) => {
    const mine = lots.filter((l) => l.m === m);
    instanced(cube, [mat, mat, roof, roof, mat, mat], mine.length, (d, i) => {
      const l = mine[i];
      d.position.set(l.x, l.h / 2, l.z);
      d.scale.set(l.w, l.h, l.d);
    }, scene);
  });
  instanced(cube, roof, lots.length, (d, i) => {
    const l = lots[i];
    d.position.set(l.x + rand() * 2 - 1, l.h + 0.5, l.z + rand() * 2 - 1);
    d.scale.set(l.w * 0.3, 1, l.d * 0.35);
  }, scene);
  instanced(new THREE.IcosahedronGeometry(1.4, 1), std({ color: 0x24382a, roughness: 1, flatShading: true }), trees.length, (d, i) => {
    const [x, z, s] = trees[i];
    d.position.set(x, s * 1.1, z);
    d.scale.set(s, s * 0.9, s);
  }, scene);

  const lamps = [[0, 5.6, 1, 60, 22], [-6, 4, -1, 16, 12], [2, sy + 2.3, 2, 9, 11], [-6, sy + 1.9, 1.5, 5, 7], [1, ry + 1.4, 3.2, 14, 12]]
    .map(([x, y, z, power, range]) => {
      const l = new THREE.PointLight(0xffbd7d, power, range, 1.7);
      l.position.set(x, y, z);
      l.userData.power = power;
      tower.add(l);
      return l;
    });

  return { tower, water, marker, cars, lamps, cityMats, ground: ground.material, materials: M };
}
