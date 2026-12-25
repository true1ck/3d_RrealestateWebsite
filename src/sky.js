import * as THREE from 'three';

// Time of day runs 0..3: morning, noon, golden hour, night.
const KEYS = [
  { elev: 14, azim: 70, top: '#4d79b5', hor: '#efc9ae', sun: '#ffd2a1', sunI: 2.6, hemi: 0.7, exp: 0.85, lamp: 0.3, fog: '#c9b3ab', bloom: 0.2 },
  { elev: 56, azim: 25, top: '#2560b4', hor: '#bcd8ee', sun: '#fff4e2', sunI: 3.2, hemi: 0.8, exp: 0.75, lamp: 0.12, fog: '#adc4da', bloom: 0.08 },
  { elev: 7, azim: -28, top: '#3b62a8', hor: '#ffad74', sun: '#ff9a55', sunI: 3.2, hemi: 1.1, exp: 1.05, lamp: 0.62, fog: '#a57b86', bloom: 0.26 },
  { elev: 34, azim: -35, top: '#030818', hor: '#1c2b52', sun: '#8fb0ff', sunI: 0.45, hemi: 0.35, exp: 1.05, lamp: 1.2, fog: '#111a33', bloom: 0.55 },
];

export function createSky(scene, renderer) {
  const uniforms = {
    top: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3() },
    night: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top, horizon, sunColor, sunDir; uniform float night; varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(vec3(i,1.)),hash(vec3(i+vec2(1,0),1.)),f.x), mix(hash(vec3(i+vec2(0,1),1.)),hash(vec3(i+1.,1.)),f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(horizon, top, pow(h, 0.55));
        vec2 uv = d.xz / (d.y + 0.18);
        float n = noise(uv*1.6)*0.55 + noise(uv*3.7)*0.3 + noise(uv*9.0)*0.15;
        float cloud = smoothstep(0.52, 0.85, n) * smoothstep(0.02, 0.2, d.y);
        c = mix(c, mix(horizon, sunColor, 0.5) * (1.0 - night*0.75), cloud * 0.6);
        float s = max(dot(d, sunDir), 0.0);
        c += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.28) * (1.0 - night*0.6);
        vec3 cell = floor(d * 260.0);
        c += step(0.9975, hash(cell)) * night * smoothstep(0.05, 0.3, d.y) * 0.9;
        if (d.y < 0.0) c = mix(horizon, horizon*0.35, min(-d.y*4.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geo = new THREE.SphereGeometry(800, 48, 24);
  scene.add(new THREE.Mesh(geo, material));

  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(geo, material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  let env = null;

  const ca = new THREE.Color(), cb = new THREE.Color();
  const lerpColor = (out, a, b, t) => out.copy(ca.set(a)).lerp(cb.set(b), t);

  return {
    sample(time) {
      const i = Math.min(2, Math.floor(time)), t = time - i;
      const a = KEYS[i], b = KEYS[i + 1];
      const num = (k) => a[k] + (b[k] - a[k]) * t;
      const elev = THREE.MathUtils.degToRad(num('elev')), azim = THREE.MathUtils.degToRad(num('azim'));
      uniforms.sunDir.value.set(Math.sin(azim) * Math.cos(elev), Math.sin(elev), Math.cos(azim) * Math.cos(elev));
      lerpColor(uniforms.top.value, a.top, b.top, t);
      lerpColor(uniforms.horizon.value, a.hor, b.hor, t);
      lerpColor(uniforms.sunColor.value, a.sun, b.sun, t);
      uniforms.night.value = Math.max(0, time - 2);
      return {
        sunDir: uniforms.sunDir.value,
        sunColor: uniforms.sunColor.value,
        fog: lerpColor(new THREE.Color(), a.fog, b.fog, t),
        sunI: num('sunI'), hemi: num('hemi'), exp: num('exp'), lamp: num('lamp'), bloom: num('bloom'),
      };
    },
    refreshEnvironment() {
      const next = pmrem.fromScene(envScene, 0, 1, 2000);
      scene.environment = next.texture;
      env?.dispose();
      env = next;
    },
  };
}
