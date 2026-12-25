import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import '@fontsource-variable/manrope';
import '@fontsource/cormorant-garamond/latin-500.css';
import './style.css';
import { buildScene, floorY, BASE, FLOOR_H, FLOORS, SKY_LEVEL, ROOF_Y } from './scene.js';
import { createSky } from './sky.js';
import { initUI, showFloor } from './ui.js';
import { initMedia } from './media.js';

const $ = (s) => document.querySelector(s);

function start() {
  const canvas = $('#stage');
  const lowPower = matchMedia('(max-width: 800px), (pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.3 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x5d5070, 130, 620);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.3, 1800);

  const world = buildScene(scene, { lowPower });
  let time = 2, wantedTime = 2, envTime = -1;
  // Redraw once the night panorama arrives.
  const sky = createSky(scene, renderer, () => { envTime = -1; applyTime(); });

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(lowPower ? 1024 : 4096);
  sun.target.position.set(0, 50, 0);
  scene.add(sun.target);
  Object.assign(sun.shadow.camera, { left: -68, right: 68, top: 68, bottom: -68, near: 1, far: 320 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.08;
  sun.shadow.radius = 3;
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x54462f, 0.7);
  scene.add(hemi);

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lowPower ? 0 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.45, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function applyTime() {
    const s = sky.sample(time);
    sun.position.copy(s.sunDir).multiplyScalar(150).add(sun.target.position);
    sun.color.copy(s.sunColor);
    sun.intensity = s.sunI;
    hemi.intensity = s.hemi;
    scene.fog.color.copy(s.fog);
    // City haze closes in at night, softening the edge between the streets and the skyline.
    scene.fog.near = 130 + Math.max(0, time - 2) * 40;
    scene.fog.far = 620 + Math.max(0, time - 2) * 80;
    renderer.toneMappingExposure = s.exp;
    bloom.strength = s.bloom;
    for (const l of world.lamps) l.intensity = l.userData.power * s.lamp * 0.8;
    world.materials.glow.emissiveIntensity = 0.2 + s.lamp * 0.8;
    world.materials.edge.emissiveIntensity = 0.05 + s.lamp * 0.65;
    const dusk = Math.max(0, time - 1.5) / 1.5;
    world.materials.crown.emissiveIntensity = dusk * 0.45;
    world.materials.lobby.emissiveIntensity = dusk * 0.8;
    const lit = Math.max(0, s.lamp - 0.25);
    world.materials.curtain.emissiveIntensity = lit * (1.05 + Math.max(0, time - 2) * 0.75);
    for (const m of world.cityMats) m.emissiveIntensity = lit * 1.3;
    world.ground.emissiveIntensity = Math.max(0, time - 2) * 1.3;
    world.water.material.uniforms.sunDirection.value.copy(s.sunDir);
    world.water.material.uniforms.sunColor.value.copy(s.sunColor).multiplyScalar(Math.min(1, s.sunI / 3));
    // Regenerating reflections is costly, so only do it after a visible change.
    if (Math.abs(time - envTime) > 0.12 || (time === wantedTime && envTime !== time)) {
      sky.refreshEnvironment();
      scene.environmentIntensity = 0.75 - Math.max(0, time - 2) * 0.35;
      envTime = time;
    }
  }

  // Camera stops, one per story section: position, look-at, and whether it is indoors.
  const sy = floorY(SKY_LEVEL);
  const SHOTS = [
    { p: [-92, 38, 138], t: [-30, 52, 0] },
    { p: [19, 2.6, 38], t: [-3, 8.5, 0] },
    { p: [-3, 2.5, 6.6], t: [2.6, 2.7, -4], inside: true },
    { p: [52, 46, 62], t: [-7, 58, 0] },
    { p: [-3.6, sy + 1.85, -2.3], t: [4.5, sy + 0.9, 5], inside: true },
    { p: [-30, ROOF_Y + 17, 30], t: [3, ROOF_Y - 1, 0] },
    { p: [34, 62, 150], t: [-22, 55, 0] },
  ];
  const V = (a) => new THREE.Vector3(...a);
  const sections = [...document.querySelectorAll('[data-shot]')];
  const camPos = V(SHOTS[0].p), camTarget = V(SHOTS[0].t);
  const goalPos = V(SHOTS[0].p), goalTarget = V(SHOTS[0].t);
  const tmp = new THREE.Vector3();
  let active = 0, lastSide = 0, jump = false;
  const rail = sections.map((el) => {
    const b = document.createElement('button');
    b.innerHTML = `<span>${el.dataset.shot}</span>`;
    b.addEventListener('click', () => scrollTo({ top: el.offsetTop + el.offsetHeight / 2 - innerHeight / 2 }));
    $('#rail').append(b);
    return b;
  });

  const media = initMedia(sections);

  function readScroll() {
    const mid = scrollY + innerHeight / 2;
    const centres = sections.map((el) => el.offsetTop + el.offsetHeight / 2);
    let i = 0;
    while (i < centres.length - 2 && mid > centres[i + 1]) i++;
    const raw = THREE.MathUtils.clamp((mid - centres[i]) / (centres[i + 1] - centres[i]), 0, 1);
    // Hold each shot briefly, then glide to the next.
    const k = THREE.MathUtils.smootherstep(raw, 0.12, 0.88);
    const a = SHOTS[i], b = SHOTS[i + 1];
    goalPos.copy(V(a.p)).lerp(tmp.set(...b.p), k);
    goalTarget.copy(V(a.t)).lerp(tmp.set(...b.t), k);
    // Moving in or out of a room passes through walls, so dip to black and cut.
    const cut = a.inside || b.inside;
    if (cut) {
      const s = raw < 0.5 ? a : b;
      goalPos.set(...s.p);
      goalTarget.set(...s.t);
    }
    $('#veil').style.opacity = cut ? THREE.MathUtils.clamp(1 - Math.abs(raw - 0.5) / 0.22, 0, 1) : 0;
    const side = cut ? (raw < 0.5 ? 0 : 1) : Math.round(k);
    if (cut && side !== lastSide) jump = true;
    lastSide = side;
    active = i + Math.round(raw);
    $('#meter').style.visibility = active ? 'visible' : 'hidden';
    media.update(mid);
    rail.forEach((el, n) => el.classList.toggle('on', n === active));
  }

  const orbit = new OrbitControls(camera, canvas);
  Object.assign(orbit, { enabled: false, enableDamping: true, minDistance: 3, maxDistance: 260, maxPolarAngle: 1.56, enablePan: false });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w < h ? 64 : 42;
    camera.updateProjectionMatrix();
    readScroll();
  }
  addEventListener('resize', resize);
  addEventListener('scroll', readScroll, { passive: true });
  resize();

  // Hotspot labels pinned to the model, grouped by camera stop.
  const labels = [
    [2, 'Concierge', [2.5, 2.1, -3.6]], [2, 'Residents’ lounge', [-6.5, 2.1, -0.6]], [2, 'Ring chandelier', [1.6, 5.6, 1.4]],
    [4, 'Italian-finish lounge', [2.5, sy + 1.4, 0.2]], [4, 'City-view dining', [-6, sy + 1.4, 1.5]],
    [5, 'Infinity pool · level 33', [1, ROOF_Y + 0.8, 3.2]], [5, 'Sun deck', [-4, ROOF_Y + 1.4, -1.5]],
  ].map(([shot, text, at]) => {
    const el = document.createElement('span');
    el.className = 'label';
    el.textContent = text;
    $('#labels').append(el);
    return { el, shot, at: new THREE.Vector3(...at) };
  });

  // Floor picker
  const slider = $('#floor');
  let picked = +slider.value;
  function pick(level) {
    picked = THREE.MathUtils.clamp(level, 2, FLOORS);
    slider.value = picked;
    world.marker.position.y = floorY(picked);
    showFloor(picked);
  }
  slider.addEventListener('input', () => pick(+slider.value));
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const shaft = new THREE.Box3(new THREE.Vector3(-14, BASE, -9), new THREE.Vector3(14, floorY(FLOORS + 1), 9));
  addEventListener('click', (e) => {
    if (active !== 6 || e.target.closest('.card, button, a, header, .dock')) return;
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    const hit = ray.ray.intersectBox(shaft, new THREE.Vector3());
    if (hit) pick(2 + Math.floor((hit.y - BASE) / FLOOR_H));
  });
  pick(picked);

  // Portfolio thumbnails are photographed from the live scene.
  function snapshots() {
    const shots = [...document.querySelectorAll('img[data-view]')];
    const keep = time;
    for (const img of shots) {
      const [shot, when] = img.dataset.view.split(',').map(Number);
      world.marker.visible = false;
      time = wantedTime = when;
      envTime = -1;
      applyTime();
      const s = SHOTS[shot];
      camera.position.set(...s.p);
      camera.fov = 42;
      camera.lookAt(...s.t);
      camera.updateProjectionMatrix();
      composer.render();
      const c = document.createElement('canvas');
      c.width = 720; c.height = 480;
      const scale = Math.max(c.width / canvas.width, c.height / canvas.height);
      const sw = c.width / scale, sh = c.height / scale;
      c.getContext('2d').drawImage(canvas, (canvas.width - sw) / 2, (canvas.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      img.src = c.toDataURL('image/jpeg', 0.86);
    }
    time = wantedTime = keep;
    envTime = -1;
    resize();
  }

  const exploring = () => orbit.enabled;
  initUI({
    setTime: (t) => (wantedTime = t),
    setFinish(name) {
      const colours = { ivory: 0xffffff, sand: 0xd9b48c, slate: 0x7d858f };
      world.materials.facade.color.set(colours[name]);
    },
    setExplore(on) {
      orbit.enabled = on;
      if (on) orbit.target.copy(camTarget);
      else readScroll();
    },
  });

  applyTime();
  snapshots();

  const clock = new THREE.Timer();
  renderer.setAnimationLoop((stamp) => {
    clock.update(stamp);
    const dt = Math.min(clock.getDelta(), 0.05);
    const ease = calm ? 1 : 1 - Math.exp(-dt * 3.2);
    if (time !== wantedTime) {
      time += (wantedTime - time) * ease;
      if (Math.abs(wantedTime - time) < 0.005) time = wantedTime;
      applyTime();
    }
    if (jump) {
      camPos.copy(goalPos);
      camTarget.copy(goalTarget);
      jump = false;
    }
    if (exploring()) {
      orbit.update();
      camTarget.copy(orbit.target);
      camPos.copy(camera.position);
    } else {
      camPos.lerp(goalPos, ease);
      camTarget.lerp(goalTarget, ease);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);
    }
    if (!calm) world.water.material.uniforms.time.value += dt * 0.5;

    for (const car of world.cars) {
      const u = car.userData;
      if (!calm) u.at = ((u.at + u.dir * u.speed * dt + 900) % 600) - 300;
      car.position[u.axis] = u.at;
    }
    world.marker.visible = !exploring() && active === 6;
    const settled = camPos.distanceToSquared(goalPos) < 4;
    for (const { el, shot, at } of labels) {
      tmp.copy(at).project(camera);
      el.style.opacity = !exploring() && active === shot && settled && tmp.z < 1 ? 1 : 0;
      el.style.transform = `translate(${((tmp.x + 1) / 2) * innerWidth}px, ${((1 - tmp.y) / 2) * innerHeight}px) translate(-50%,-50%)`;
    }
    const level = Math.round((camTarget.y - BASE) / FLOOR_H) + 2;
    $('#level').textContent = active === 5 ? 'Rooftop' : level < 2 ? 'Ground' : `Level ${Math.min(level, FLOORS)}`;
    // Skip the 3D draw while filmed footage fully covers it.
    if (!media.covering() || exploring()) composer.render();
  });
  document.body.classList.add('ready');
}

// Let the loading screen paint before the scene is built.
requestAnimationFrame(() => setTimeout(() => {
  try {
    start();
  } catch (err) {
    console.error(err);
    document.body.classList.add('ready', 'no-webgl');
    initUI({ setTime() {}, setFinish() {}, setExplore() {} });
  }
}, 30));
