// Cybernetic Meadow: three.js renderer: terrain, plants, machines, secretions, fauna, weather, effects, picking.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ITEMS, MAX_R, SEASONS, FAUNA_IDS } from './data.js';
import { hexToXZ, hexDist, DIRS, SQ3 } from './sim.js';

const TAU = Math.PI * 2;
const HEX = [[0, 1], [0.866, 0.5], [0.866, -0.5], [0, -1], [-0.866, -0.5], [-0.866, 0.5]];
const col = (h) => new THREE.Color(h);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function hrand(a, b = 0, c = 0) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function mulberry(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function xzToAxial(x, z) {
  const q = (SQ3 / 3) * x - z / 3, r = (2 / 3) * z;
  let rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r);
  const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
  return [rx, rz];
}

// ---------------------------------------------------------------- shared materials
const U = { uTime: { value: 0 }, uWind: { value: 0.3 } };
function swayMat(params, amount = 1) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.uniforms.uSway = { value: amount };
    sh.vertexShader = 'uniform float uTime; uniform float uWind; uniform float uSway;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      float swh = max(transformed.y, 0.0) * uSway;
      float ph = uTime * (1.3 + uWind * 1.8) + mvPosition.x * 0.9 + mvPosition.z * 0.6;
      mvPosition.x += (sin(ph) * 0.6 + 0.4) * swh * (0.05 + uWind * 0.22);
      mvPosition.z += cos(ph * 0.8) * swh * (0.03 + uWind * 0.1);
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'sway';
  return m;
}

const M = {
  body: new THREE.MeshStandardMaterial({ color: '#2a312b', roughness: 0.62, metalness: 0.35 }),
  body2: new THREE.MeshStandardMaterial({ color: '#3b443c', roughness: 0.55, metalness: 0.3 }),
  metal: new THREE.MeshStandardMaterial({ color: '#97a197', roughness: 0.32, metalness: 0.75 }),
  dark: new THREE.MeshStandardMaterial({ color: '#141815', roughness: 0.8, metalness: 0.2 }),
  film: new THREE.MeshStandardMaterial({ color: '#a9cf86', roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.62, side: THREE.DoubleSide, emissive: '#22331a', emissiveIntensity: 0.6 }),
  net: new THREE.MeshBasicMaterial({ color: '#a7b8a6', wireframe: true, transparent: true, opacity: 0.55 }),
  resin: new THREE.MeshStandardMaterial({ color: '#d7cba0', roughness: 0.42, metalness: 0.02, emissive: '#3b2f12', emissiveIntensity: 0.25 }),
  resinDark: new THREE.MeshStandardMaterial({ color: '#5d4a30', roughness: 0.5, metalness: 0.05, emissive: '#1a1206', emissiveIntensity: 0.3 }),
  ghost: new THREE.MeshBasicMaterial({ color: '#a3c46c', transparent: true, opacity: 0.16, depthWrite: false }),
  hairLight: new THREE.LineBasicMaterial({ color: '#3a3020', transparent: true, opacity: 0.85 }),
  hairDark: new THREE.LineBasicMaterial({ color: '#c9b98d', transparent: true, opacity: 0.75 }),
  amber: new THREE.MeshStandardMaterial({ color: '#b98c3e', roughness: 0.5, metalness: 0.1 }),
  myco: new THREE.MeshStandardMaterial({ color: '#d7cfe2', roughness: 0.7, emissive: '#5b3f86', emissiveIntensity: 0.35 }),
  water: new THREE.MeshStandardMaterial({ color: '#28463f', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.88, emissive: '#0c1e1a', emissiveIntensity: 0.5 }),
};
function lightMat() { return new THREE.MeshStandardMaterial({ color: '#111', emissive: '#a6e36b', emissiveIntensity: 2.2, roughness: 0.4 }); }

// ---------------------------------------------------------------- point sprite particles
const SPRITE = (() => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
})();

class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 4); this.s = new Float32Array(max); this.life = new Float32Array(max); this.age = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.base = new Float32Array(max * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.s, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: SPRITE }, uScale: { value: 300 } },
      vertexShader: `attribute vec4 aColor; attribute float aSize; varying vec4 vC; uniform float uScale;
        void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); if (gl_FragColor.a < 0.01) discard; }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mat = mat;
    this.pts = new THREE.Points(g, mat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 5;
    scene.add(this.pts);
  }
  spawn(x, y, z, vx, vy, vz, color, life, size, grav = 0, drag = 0, alpha = 1) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.base[i * 4] = color.r; this.base[i * 4 + 1] = color.g; this.base[i * 4 + 2] = color.b; this.base[i * 4 + 3] = alpha;
    this.life[i] = life; this.age[i] = 0; this.s[i] = size; this.grav[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      const a = this.age[i] + dt;
      if (a >= this.life[i]) continue;
      if (w !== i) {
        for (let k = 0; k < 3; k++) { this.p[w * 3 + k] = this.p[i * 3 + k]; this.v[w * 3 + k] = this.v[i * 3 + k]; }
        for (let k = 0; k < 4; k++) this.base[w * 4 + k] = this.base[i * 4 + k];
        this.life[w] = this.life[i]; this.s[w] = this.s[i]; this.grav[w] = this.grav[i]; this.drag[w] = this.drag[i];
      }
      this.age[w] = a;
      const dr = Math.max(0, 1 - this.drag[w] * dt);
      this.v[w * 3 + 1] -= this.grav[w] * dt;
      for (let k = 0; k < 3; k++) { this.v[w * 3 + k] *= dr; this.p[w * 3 + k] += this.v[w * 3 + k] * dt; }
      const t = a / this.life[w];
      const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      this.c[w * 4] = this.base[w * 4]; this.c[w * 4 + 1] = this.base[w * 4 + 1]; this.c[w * 4 + 2] = this.base[w * 4 + 2];
      this.c[w * 4 + 3] = this.base[w * 4 + 3] * fade;
      w++;
    }
    this.n = w;
    this.geo.setDrawRange(0, w);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
  }
  clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------- instanced layer helper
class Layer {
  constructor(parent, geo, mat, max, shadow = false) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    this.max = max; this.n = 0;
    parent.add(this.mesh);
  }
  begin() { this.n = 0; }
  push(m, c) { if (this.n >= this.max) return; this.mesh.setMatrixAt(this.n, m); this.mesh.setColorAt(this.n, c); this.n++; }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}

// ---------------------------------------------------------------- geometry builders
function hexTileGeo() {
  const g = new THREE.CylinderGeometry(0.985, 1.0, 1, 6, 3);
  g.translate(0, -0.5, 0);
  const pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
  const nrm = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), ny = nrm.getY(i);
    let v;
    if (ny > 0.9) v = 1;
    else { const d = -y; v = 0.62 - d * 0.28 + Math.sin(d * 23) * 0.05; }
    colors[i * 3] = v; colors[i * 3 + 1] = v; colors[i * 3 + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}
function bentPlane(w, h, bend, segs = 6) {
  const g = new THREE.PlaneGeometry(w, h, 1, segs);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setZ(i, bend * y * y); p.setX(i, p.getX(i) * (1 - y * 0.75)); }
  g.computeVertexNormals();
  return g;
}

// stochastic hairy tubes for secretions; returns { mesh geometry, hair geometry } with bottom-up build order
function tubeFromPoints(pts, r, segs = 14) {
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segs, r, 4, false);
}
function secretionGeo(type, seed, conn = []) {
  const R = mulberry(seed * 977 + type.length * 131);
  const tubes = [];
  const hairs = [];
  const addHairs = (curve, n, len, down) => {
    for (let k = 0; k < n; k++) {
      const t = R();
      const p = curve.getPoint(t);
      const d = new THREE.Vector3(R() - 0.5, (R() - 0.5) - down, R() - 0.5).normalize();
      const l = len * (0.5 + R());
      hairs.push({ y: p.y, a: p, b: p.clone().addScaledVector(d, l) });
    }
  };
  const rp = (rad) => { const a = R() * TAU, r = Math.sqrt(R()) * rad; return [Math.cos(a) * r, Math.sin(a) * r]; };
  if (type === 'lattice') {
    for (let k = 0; k < 9; k++) {
      const [x0, z0] = rp(0.72), [x1, z1] = rp(0.72);
      const hgt = 0.45 + R() * 0.55;
      const pts = [new THREE.Vector3(x0, 0, z0)];
      for (let s = 1; s < 4; s++) {
        const t = s / 4;
        pts.push(new THREE.Vector3(lerp(x0, x1, t) + (R() - 0.5) * 0.25, Math.sin(Math.PI * t) * hgt + (R() - 0.5) * 0.1, lerp(z0, z1, t) + (R() - 0.5) * 0.25));
      }
      pts.push(new THREE.Vector3(x1, 0, z1));
      const curve = new THREE.CatmullRomCurve3(pts);
      tubes.push({ y: 0, geo: new THREE.TubeGeometry(curve, 16, 0.022 + R() * 0.018, 4, false) });
      addHairs(curve, 22, 0.1, 0.4);
    }
  } else if (type === 'shell') {
    for (let k = 0; k < 13; k++) {
      const a0 = (k / 13) * TAU + R() * 0.3;
      const a1 = a0 + Math.PI * (0.6 + R() * 0.6);
      const pts = [];
      for (let s = 0; s <= 6; s++) {
        const t = s / 6, a = lerp(a0, a1, t), lift = Math.sin(Math.PI * t);
        const rr = 0.58 - lift * 0.18;
        pts.push(new THREE.Vector3(Math.cos(a) * rr * (1 - lift * 0.35), lift * (0.5 + R() * 0.08), Math.sin(a) * rr * (1 - lift * 0.35)));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      tubes.push({ y: k * 0.01, geo: new THREE.TubeGeometry(curve, 18, 0.03 + R() * 0.02, 4, false) });
      addHairs(curve, 34, 0.14, 0.9);
    }
  } else if (type === 'gutter') {
    const dirs = conn.length ? conn : [R() * TAU];
    for (const a of dirs) {
      const ex = Math.cos(a) * 0.9, ez = Math.sin(a) * 0.9, nx = -Math.sin(a), nz = Math.cos(a);
      for (const side of [-1, 1]) {
        const pts = [];
        for (let s = 0; s <= 4; s++) { const t = s / 4; pts.push(new THREE.Vector3(ex * t + nx * side * 0.14 + (R() - 0.5) * 0.03, 0.06 + Math.sin(t * 7 + side) * 0.015, ez * t + nz * side * 0.14 + (R() - 0.5) * 0.03)); }
        const curve = new THREE.CatmullRomCurve3(pts);
        tubes.push({ y: 0, geo: new THREE.TubeGeometry(curve, 10, 0.035, 4, false) });
        addHairs(curve, 10, 0.07, 0.2);
      }
    }
    const ring = [];
    for (let s = 0; s <= 10; s++) { const a = (s / 10) * TAU; ring.push(new THREE.Vector3(Math.cos(a) * 0.2, 0.07, Math.sin(a) * 0.2)); }
    tubes.push({ y: 0, geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 18, 0.04, 4, true) });
  } else if (type === 'tower') {
    const H = 2.5;
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * TAU, turns = (R() > 0.5 ? 1 : -1) * (0.8 + R() * 0.6);
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10, rr = lerp(0.42, 0.1, t) + (R() - 0.5) * 0.06, a = a0 + turns * TAU * t;
        pts.push(new THREE.Vector3(Math.cos(a) * rr, t * H, Math.sin(a) * rr));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      tubes.push({ y: 0, geo: new THREE.TubeGeometry(curve, 40, 0.035 + R() * 0.015, 4, false) });
      addHairs(curve, 90, 0.22, 0.5);
    }
  }
  let skin = null;
  const arc = (pts, r, segs = 16) => { const curve = new THREE.CatmullRomCurve3(pts); return { curve, geo: new THREE.TubeGeometry(curve, segs, r, 4, false) }; };
  if (type === 'pavilion') {
    for (let k = 0; k < 18; k++) {
      const a0 = (k / 18) * TAU + R() * 0.2;
      if (Math.abs(Math.atan2(Math.sin(a0), Math.cos(a0))) < 0.35) continue; // doorway
      const a1 = a0 + Math.PI * (0.5 + R() * 0.5);
      const pts = [];
      for (let q = 0; q <= 7; q++) { const t = q / 7, a = lerp(a0, a1, t), lift = Math.sin(Math.PI * t), rr = 0.86 * (1 - lift * 0.45); pts.push(new THREE.Vector3(Math.cos(a) * rr, lift * (1.15 + R() * 0.15), Math.sin(a) * rr)); }
      const { curve, geo } = arc(pts, 0.035 + R() * 0.02, 20);
      tubes.push({ y: k * 0.01, geo }); addHairs(curve, 46, 0.2, 1);
    }
  } else if (type === 'greenhouse') {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + Math.PI / 6, pts = [];
      for (let q = 0; q <= 6; q++) { const t = q / 6, ang = Math.PI / 2 * t; pts.push(new THREE.Vector3(Math.cos(a) * 0.84 * Math.cos(ang), 0.95 * Math.sin(ang), Math.sin(a) * 0.84 * Math.cos(ang))); }
      const { curve, geo } = arc(pts, 0.03, 14); tubes.push({ y: 0, geo }); addHairs(curve, 8, 0.08, 0.5);
    }
    const ring = []; for (let q = 0; q <= 12; q++) { const a = (q / 12) * TAU; ring.push(new THREE.Vector3(Math.cos(a) * 0.84, 0.03, Math.sin(a) * 0.84)); }
    tubes.push({ y: 0, geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 24, 0.04, 4, true) });
    skin = new THREE.SphereGeometry(0.83, 20, 10, 0, TAU, 0, Math.PI / 2); skin.scale(1, 1.13, 1);
  } else if (type === 'reading') {
    const pts = [];
    for (let q = 0; q <= 40; q++) { const t = q / 40, a = t * TAU * 2.5; pts.push(new THREE.Vector3(Math.cos(a) * 0.58, 0.05 + t * 2.0, Math.sin(a) * 0.58)); }
    const { curve, geo } = arc(pts, 0.06, 80); tubes.push({ y: 0, geo }); addHairs(curve, 70, 0.16, 0.8);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; const { geo: g2 } = arc([new THREE.Vector3(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62), new THREE.Vector3(Math.cos(a) * 0.6, 1.0, Math.sin(a) * 0.6), new THREE.Vector3(Math.cos(a) * 0.58, 2.1, Math.sin(a) * 0.58)], 0.025, 8); tubes.push({ y: 0, geo: g2 }); }
    skin = new THREE.CylinderGeometry(0.66, 0.66, 0.04, 18); skin.translate(0, 2.1, 0);
  } else if (type === 'commons') {
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; const { geo } = arc([new THREE.Vector3(Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78), new THREE.Vector3(Math.cos(a) * 0.74, 0.8, Math.sin(a) * 0.74), new THREE.Vector3(Math.cos(a) * 0.7, 1.4, Math.sin(a) * 0.7)], 0.035, 8); tubes.push({ y: 0, geo }); }
    for (let k = 0; k < 12; k++) {
      const a0 = R() * TAU, a1 = a0 + Math.PI * (0.6 + R() * 0.8);
      const pts = [0, 0.33, 0.66, 1].map((t) => { const a = lerp(a0, a1, t); const rr = 0.75 - Math.sin(Math.PI * t) * 0.4; return new THREE.Vector3(Math.cos(a) * rr, 1.38 + Math.sin(Math.PI * t) * 0.3 + (R() - 0.5) * 0.08, Math.sin(a) * rr); });
      const { curve, geo } = arc(pts, 0.025, 14); tubes.push({ y: 1 + k * 0.01, geo }); addHairs(curve, 30, 0.35, 3);
    }
  } else if (type === 'hall') {
    for (let tw = 0; tw < 3; tw++) {
      const cx = Math.cos((tw / 3) * TAU) * 0.5, cz = Math.sin((tw / 3) * TAU) * 0.5;
      for (let k = 0; k < 5; k++) {
        const a0 = (k / 5) * TAU, pts = [];
        for (let q = 0; q <= 10; q++) { const t = q / 10, rr = lerp(0.24, 0.07, t), a = a0 + TAU * 1.1 * t; pts.push(new THREE.Vector3(cx + Math.cos(a) * rr, t * 2.9, cz + Math.sin(a) * rr)); }
        const { curve, geo } = arc(pts, 0.03, 30); tubes.push({ y: 0, geo }); addHairs(curve, 40, 0.24, 0.6);
      }
    }
    for (let tw = 0; tw < 3; tw++) {
      const a = (tw / 3) * TAU, b = ((tw + 1) / 3) * TAU;
      const p0 = new THREE.Vector3(Math.cos(a) * 0.5, 2.2, Math.sin(a) * 0.5), p2 = new THREE.Vector3(Math.cos(b) * 0.5, 2.2, Math.sin(b) * 0.5);
      const p1 = p0.clone().add(p2).multiplyScalar(0.5); p1.y = 2.75; p1.multiplyScalar(1); p1.x *= 1.5; p1.z *= 1.5;
      const { curve, geo } = arc([p0, p1, p2], 0.045, 16); tubes.push({ y: 2, geo }); addHairs(curve, 40, 0.3, 1.2);
    }
  }
  tubes.sort((a, b) => a.y - b.y);
  const geo = mergeGeometries(tubes.map((t) => t.geo));
  tubes.forEach((t) => t.geo.dispose());
  hairs.sort((a, b) => a.y - b.y);
  const hp = new Float32Array(hairs.length * 6);
  hairs.forEach((h, k) => { hp.set([h.a.x, h.a.y, h.a.z, h.b.x, h.b.y, h.b.z], k * 6); });
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.BufferAttribute(hp, 3));
  return { geo, hg, skin };
}
const DARK_STRUCT = ['shell', 'tower', 'pavilion', 'hall'];

// ---------------------------------------------------------------- machine models
function machineModel(type) {
  const g = new THREE.Group();
  const ud = g.userData;
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const lamp = lightMat();
  ud.lamp = lamp;
  switch (type) {
    case 'membrane': {
      add(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 8), M.body, 0, 0.06);
      add(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 6), M.metal, 0, 0.45);
      const piv = new THREE.Group(); piv.position.set(0, 0.82, 0); g.add(piv);
      const film = new THREE.PlaneGeometry(1.25, 0.82, 10, 4);
      const p = film.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.12 * Math.cos(x * 2.3) + 0.04 * Math.sin(y * 5 + x * 3)); }
      film.computeVertexNormals();
      const fm = add(film, M.film, 0, 0, 0, piv); fm.rotation.x = -Math.PI / 2;
      for (const x of [-0.6, 0, 0.6]) { const rib = add(new THREE.CylinderGeometry(0.012, 0.012, 0.84, 4), M.metal, x, 0.01, 0, piv); rib.rotation.x = Math.PI / 2; }
      add(new THREE.SphereGeometry(0.035, 8, 6), lamp, 0, 0.16, 0.2);
      ud.pivot = piv;
      break;
    }
    case 'condenser': {
      add(new THREE.CylinderGeometry(0.34, 0.27, 0.08, 14), M.body, 0, 0.04);
      add(new THREE.CylinderGeometry(0.035, 0.05, 1.85, 6), M.metal, 0, 0.92);
      for (const r of [0, Math.PI / 2]) {
        const n = add(new THREE.PlaneGeometry(0.95, 1.1, 10, 11), M.net, 0, 1.1, 0); n.rotation.y = r; n.castShadow = false;
      }
      add(new THREE.CylinderGeometry(0.5, 0.5, 0.02, 12, 1, true), M.metal, 0, 1.68, 0).scale.set(1, 1, 1);
      add(new THREE.SphereGeometry(0.045, 8, 6), lamp, 0, 1.88, 0);
      ud.drip = new THREE.Vector3(0, 0.55, 0);
      break;
    }
    case 'sensor': {
      add(new THREE.CylinderGeometry(0.14, 0.2, 0.1, 8), M.body, 0, 0.05);
      const R = mulberry(7);
      const pos = [], tips = [];
      for (let k = 0; k < 46; k++) {
        const a = R() * TAU, out = 0.05 + R() * 0.3, h = 0.7 + R() * 0.8;
        let x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, y = 0.1;
        for (let s = 1; s <= 5; s++) {
          const t = s / 5, nx = Math.cos(a) * (0.05 + out * t * t), nz = Math.sin(a) * (0.05 + out * t * t), ny = 0.1 + h * t;
          pos.push(x, y, z, nx, ny, nz); x = nx; y = ny; z = nz;
        }
        tips.push(x, y, z);
      }
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.add(new THREE.LineSegments(hg, new THREE.LineBasicMaterial({ color: '#8ea08c', transparent: true, opacity: 0.85 })));
      const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tips, 3));
      const tm = new THREE.PointsMaterial({ color: '#d4ff9a', size: 0.07, map: SPRITE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      g.add(new THREE.Points(tg, tm));
      ud.tips = tm;
      add(new THREE.SphereGeometry(0.035, 8, 6), lamp, 0.16, 0.1, 0);
      break;
    }
    case 'grazer': {
      const dome = add(new THREE.SphereGeometry(0.32, 14, 8, 0, TAU, 0, Math.PI / 2), M.body2, 0, 0);
      dome.scale.y = 0.55;
      add(new THREE.TorusGeometry(0.33, 0.03, 6, 20), M.metal, 0, 0.02).rotation.x = Math.PI / 2;
      add(new THREE.SphereGeometry(0.04, 8, 6), lamp, 0, 0.19, 0);
      const rover = new THREE.Group();
      const body = add(new THREE.CapsuleGeometry(0.08, 0.14, 4, 8), M.body, 0, 0.1, 0, rover); body.rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 12), M.metal, 0, 0.03, 0, rover);
      add(new THREE.SphereGeometry(0.025, 6, 6), lamp, 0.12, 0.13, 0, rover);
      ud.rover = rover;
      break;
    }
    case 'secretor': {
      add(new THREE.CylinderGeometry(0.3, 0.38, 0.26, 10), M.body, 0, 0.13);
      const tank = add(new THREE.SphereGeometry(0.2, 12, 10), M.resin, -0.12, 0.38, 0.12); tank.scale.y = 1.2;
      const turret = new THREE.Group(); turret.position.y = 0.3; g.add(turret);
      add(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 8), M.body2, 0, 0.04, 0, turret);
      const a1 = new THREE.Group(); a1.position.y = 0.1; turret.add(a1);
      add(new THREE.BoxGeometry(0.07, 0.07, 0.62), M.metal, 0, 0, 0.31, a1);
      const a2 = new THREE.Group(); a2.position.z = 0.62; a1.add(a2);
      add(new THREE.SphereGeometry(0.055, 8, 6), M.body2, 0, 0, 0, a2);
      add(new THREE.BoxGeometry(0.05, 0.05, 0.42), M.metal, 0, 0, 0.21, a2);
      const noz = add(new THREE.ConeGeometry(0.045, 0.14, 8), lamp, 0, 0, 0.45, a2); noz.rotation.x = Math.PI / 2;
      a1.rotation.x = -0.5; a2.rotation.x = 1.0;
      ud.turret = turret; ud.a1 = a1; ud.a2 = a2; ud.nozzle = noz;
      break;
    }
    case 'digester': {
      const tank = add(new THREE.SphereGeometry(0.36, 16, 12), M.body2, 0, 0.36); tank.scale.set(1, 0.85, 1);
      for (const y of [0.22, 0.42]) add(new THREE.TorusGeometry(0.35 - Math.abs(y - 0.32) * 0.3, 0.02, 6, 24), M.metal, 0, y).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), M.metal, 0.28, 0.6, 0);
      const win = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ff8a3c', emissiveIntensity: 0 });
      add(new THREE.CircleGeometry(0.1, 12), win, 0, 0.36, 0.31).rotation.y = 0;
      ud.window = win;
      add(new THREE.SphereGeometry(0.035, 8, 6), lamp, 0, 0.7, 0);
      ud.top = new THREE.Vector3(0.28, 0.92, 0);
      break;
    }
    case 'battery': {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        const r = add(new THREE.CylinderGeometry(0.04, 0.07, 0.6, 6), M.body, Math.cos(a) * 0.22, 0.14, Math.sin(a) * 0.22);
        r.rotation.z = Math.cos(a) * 0.6; r.rotation.x = -Math.sin(a) * 0.6;
      }
      add(new THREE.CylinderGeometry(0.13, 0.16, 0.62, 10), M.body2, 0, 0.31);
      ud.rings = [];
      for (let k = 0; k < 3; k++) {
        const m = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#7fe0c0', emissiveIntensity: 0 });
        add(new THREE.TorusGeometry(0.15, 0.018, 6, 20), m, 0, 0.18 + k * 0.16).rotation.x = Math.PI / 2;
        ud.rings.push(m);
      }
      add(new THREE.SphereGeometry(0.035, 8, 6), lamp, 0, 0.66, 0);
      break;
    }
    case 'scrubber': {
      add(new THREE.CylinderGeometry(0.36, 0.4, 0.05, 12), M.body, 0, 0.03);
      const R = mulberry(3);
      for (let k = 0; k < 6; k++) {
        const a = R() * TAU, r = R() * 0.24, h = 0.2 + R() * 0.45;
        add(new THREE.CylinderGeometry(0.025, 0.035, h, 6), M.myco, Math.cos(a) * r, h / 2, Math.sin(a) * r);
        const cap = add(new THREE.SphereGeometry(0.08 + R() * 0.08, 10, 6, 0, TAU, 0, Math.PI / 2), M.myco, Math.cos(a) * r, h, Math.sin(a) * r);
        cap.scale.y = 0.6;
      }
      add(new THREE.SphereGeometry(0.035, 8, 6), lamp, 0.3, 0.08, 0);
      break;
    }
    case 'spire': {
      add(new THREE.CylinderGeometry(0.22, 0.28, 0.1, 8), M.body, 0, 0.05);
      add(new THREE.CylinderGeometry(0.035, 0.07, 2.3, 6), M.metal, 0, 1.15);
      const rotor = new THREE.Group(); g.add(rotor);
      for (let k = 0; k < 3; k++) {
        const pts = [];
        for (let s = 0; s <= 12; s++) { const t = s / 12, a = (k / 3) * TAU + t * Math.PI * 1.2; pts.push(new THREE.Vector3(Math.cos(a) * 0.3, 0.8 + t * 1.3, Math.sin(a) * 0.3)); }
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.03, 4, false), M.film, 0, 0, 0, rotor);
      }
      add(new THREE.SphereGeometry(0.045, 8, 6), lamp, 0, 2.32, 0);
      ud.rotor = rotor;
      break;
    }
    case 'hive': {
      for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; const l = add(new THREE.CylinderGeometry(0.02, 0.025, 0.45, 5), M.metal, Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16); l.rotation.z = Math.cos(a) * 0.15; }
      add(new THREE.CylinderGeometry(0.28, 0.26, 0.34, 6), M.amber, 0, 0.6);
      add(new THREE.ConeGeometry(0.34, 0.16, 6), M.body2, 0, 0.85);
      add(new THREE.CircleGeometry(0.04, 8), M.dark, 0, 0.55, 0.245);
      add(new THREE.SphereGeometry(0.03, 8, 6), lamp, 0, 0.95, 0);
      break;
    }
    case 'seeder': {
      for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; const l = add(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 5), M.metal, Math.cos(a) * 0.18, 0.38, Math.sin(a) * 0.18); l.rotation.z = Math.cos(a) * 0.35; l.rotation.x = -Math.sin(a) * 0.35; }
      const hop = add(new THREE.ConeGeometry(0.22, 0.34, 10), M.body2, 0, 0.82); hop.rotation.x = Math.PI;
      add(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10), M.body, 0, 1.02);
      add(new THREE.SphereGeometry(0.035, 8, 6), lamp, 0, 1.1, 0);
      ud.top = new THREE.Vector3(0, 0.62, 0);
      break;
    }
    case 'shroud': {
      add(new THREE.CylinderGeometry(0.3, 0.34, 0.07, 10), M.body, 0, 0.035);
      const arch = add(new THREE.TorusGeometry(0.5, 0.035, 6, 20, Math.PI), M.metal, 0, 0.05); arch.rotation.y = 0;
      const arch2 = add(new THREE.TorusGeometry(0.5, 0.035, 6, 20, Math.PI), M.metal, 0, 0.05); arch2.rotation.y = Math.PI / 2;
      for (let k = 0; k < 5; k++) { const a = (k / 4) * Math.PI; add(new THREE.SphereGeometry(0.04, 6, 6), M.body2, Math.cos(a) * 0.5, 0.05 + Math.sin(a) * 0.5, 0); }
      add(new THREE.SphereGeometry(0.035, 8, 6), lamp, 0, 0.58, 0);
      ud.top = new THREE.Vector3(0, 0.55, 0);
      break;
    }
    case 'beacon':
    case 'relay': {
      const relay = type === 'relay';
      for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; const l = add(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 5), M.dark, Math.cos(a) * 0.2, 0.28, Math.sin(a) * 0.2); l.rotation.z = Math.cos(a) * 0.38; l.rotation.x = -Math.sin(a) * 0.38; }
      const red = new THREE.MeshStandardMaterial({ color: relay ? '#4f6a3a' : '#c4532f', roughness: 0.5 });
      const white = new THREE.MeshStandardMaterial({ color: relay ? '#9fb07a' : '#ece6d8', roughness: 0.5 });
      for (let k = 0; k < 8; k++) add(new THREE.CylinderGeometry(0.038, 0.042, 0.3, 8), k % 2 ? white : red, 0, 0.5 + k * 0.3);
      add(new THREE.BoxGeometry(0.2, 0.14, 0.14), relay ? M.body2 : M.metal, 0, 2.95);
      add(new THREE.SphereGeometry(0.06, 10, 8), lamp, 0, 3.1, 0);
      if (!relay) {
        const pts = [];
        const half = 2.2, step = 0.55;
        for (let v = -half; v <= half + 1e-6; v += step) { pts.push(-half, 0.05, v, half, 0.05, v, v, 0.05, -half, v, 0.05, half); }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const gm = new THREE.LineBasicMaterial({ color: '#ff6a44', transparent: true, opacity: 0.4, depthWrite: false });
        const grid = new THREE.LineSegments(gg, gm); grid.renderOrder = 6;
        g.add(grid);
        ud.grid = gm;
      } else {
        const R = mulberry(11), pos = [];
        for (let k = 0; k < 70; k++) {
          const y = 0.6 + R() * 2.2, a = R() * TAU, l = 0.15 + R() * 0.3;
          pos.push(0, y, 0, Math.cos(a) * l, y - 0.05 - R() * 0.15, Math.sin(a) * l);
        }
        const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.add(new THREE.LineSegments(hg, M.hairLight));
      }
      break;
    }
  }
  // attunement ring
  const ringMat = new THREE.MeshBasicMaterial({ color: '#7fe0c0', transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 6, 1), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 6; ring.position.y = 0.025;
  g.add(ring);
  ud.ringMat = ringMat;
  return g;
}

// ---------------------------------------------------------------- fauna models
function faunaModel(id) {
  const g = new THREE.Group();
  const mk = (geo, color, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85 })); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  switch (id) {
    case 'hare': {
      const b = mk(new THREE.SphereGeometry(0.1, 10, 8), '#8a7a62', 0, 0.1, 0); b.scale.set(1, 0.85, 1.35);
      mk(new THREE.SphereGeometry(0.065, 8, 6), '#8f7f66', 0, 0.17, 0.13);
      for (const s of [-1, 1]) { const e = mk(new THREE.CapsuleGeometry(0.018, 0.11, 2, 5), '#7a6a52', s * 0.03, 0.27, 0.11); e.rotation.x = -0.25; e.rotation.z = s * 0.2; }
      mk(new THREE.SphereGeometry(0.03, 6, 5), '#e8e2d6', 0, 0.12, -0.14);
      break;
    }
    case 'fox': {
      const b = mk(new THREE.CapsuleGeometry(0.07, 0.26, 4, 8), '#c0602a', 0, 0.17, 0); b.rotation.x = Math.PI / 2;
      const h = mk(new THREE.ConeGeometry(0.07, 0.16, 6), '#c86a30', 0, 0.22, 0.23); h.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) mk(new THREE.ConeGeometry(0.025, 0.06, 4), '#3a2416', s * 0.035, 0.28, 0.18);
      const t = mk(new THREE.CapsuleGeometry(0.045, 0.2, 3, 6), '#c0602a', 0, 0.17, -0.27); t.rotation.x = Math.PI / 2 + 0.4;
      mk(new THREE.SphereGeometry(0.035, 6, 5), '#efe6d8', 0, 0.12, -0.4);
      for (const [x, z] of [[-0.05, 0.1], [0.05, 0.1], [-0.05, -0.1], [0.05, -0.1]]) mk(new THREE.CylinderGeometry(0.014, 0.012, 0.12, 4), '#2a1a10', x, 0.06, z);
      break;
    }
    case 'deer': {
      const b = mk(new THREE.CapsuleGeometry(0.13, 0.42, 4, 10), '#8c6a46', 0, 0.62, 0); b.rotation.x = Math.PI / 2;
      for (const [x, z] of [[-0.08, 0.2], [0.08, 0.2], [-0.08, -0.2], [0.08, -0.2]]) mk(new THREE.CylinderGeometry(0.022, 0.016, 0.52, 5), '#6e5236', x, 0.27, z);
      const neck = mk(new THREE.CylinderGeometry(0.05, 0.07, 0.36, 6), '#8c6a46', 0, 0.86, 0.3); neck.rotation.x = 0.55;
      const head = new THREE.Group(); head.position.set(0, 1.0, 0.42); g.add(head);
      const hd = mk(new THREE.ConeGeometry(0.07, 0.22, 7), '#8c6a46', 0, 0, 0.06, head); hd.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) { const e = mk(new THREE.ConeGeometry(0.03, 0.1, 4), '#7a5a3a', s * 0.06, 0.06, -0.02, head); e.rotation.z = -s * 0.8; }
      mk(new THREE.SphereGeometry(0.05, 6, 5), '#efe6d8', 0, 0.68, -0.3);
      g.userData.head = head;
      break;
    }
    case 'frog': {
      const b = mk(new THREE.SphereGeometry(0.06, 8, 6), '#5d8a3a', 0, 0.05, 0); b.scale.set(1.2, 0.7, 1.3);
      for (const s of [-1, 1]) mk(new THREE.SphereGeometry(0.02, 6, 5), '#d7d36a', s * 0.03, 0.09, 0.05);
      break;
    }
    case 'bird': {
      const b = mk(new THREE.SphereGeometry(0.05, 8, 6), '#6b5440', 0, 0, 0); b.scale.set(0.9, 0.9, 1.4);
      const w = new THREE.Group(); g.add(w);
      for (const s of [-1, 1]) { const wing = mk(new THREE.PlaneGeometry(0.16, 0.08), '#5a4434', s * 0.08, 0.01, 0, w); wing.rotation.x = -Math.PI / 2; wing.material.side = THREE.DoubleSide; wing.userData.s = s; }
      const tail = mk(new THREE.ConeGeometry(0.025, 0.08, 4), '#4a3a2c', 0, 0.02, -0.08); tail.rotation.x = -Math.PI / 2 - 0.4;
      g.userData.wings = w.children;
      break;
    }
    case 'bee': {
      const b = mk(new THREE.SphereGeometry(0.03, 8, 6), '#e2b83a'); b.scale.set(1, 1, 1.4);
      for (const s of [-1, 1]) { const w = mk(new THREE.PlaneGeometry(0.04, 0.025), '#ffffff', s * 0.025, 0.02, 0); w.rotation.x = -Math.PI / 2; }
      break;
    }
    case 'moth': {
      mk(new THREE.SphereGeometry(0.02, 6, 5), '#c8c0a8');
      for (const s of [-1, 1]) { const w = mk(new THREE.PlaneGeometry(0.06, 0.05), '#d9d2bc', s * 0.03, 0, 0); w.rotation.x = -Math.PI / 2; w.material.side = THREE.DoubleSide; }
      break;
    }
  }
  return g;
}

// ---------------------------------------------------------------- plant visual specs
const PV = {};
function buildPlantSpecs() {
  const blade = new THREE.ConeGeometry(0.032, 0.42, 3, 1); blade.translate(0, 0.21, 0);
  const blob = new THREE.SphereGeometry(0.17, 7, 5);
  const leaf = new THREE.IcosahedronGeometry(0.075, 0);
  const dot = new THREE.SphereGeometry(0.03, 5, 4);
  const frond = bentPlane(0.17, 0.72, 0.38, 6);
  const stem = new THREE.CylinderGeometry(0.008, 0.012, 0.42, 3, 1); stem.translate(0, 0.21, 0);
  const head = new THREE.IcosahedronGeometry(0.055, 0);
  const reed = new THREE.CylinderGeometry(0.011, 0.018, 0.95, 4, 1); reed.translate(0, 0.475, 0);
  const cattail = new THREE.CylinderGeometry(0.028, 0.028, 0.13, 5); cattail.translate(0, 0.0, 0);
  const crust = new THREE.CylinderGeometry(0.06, 0.07, 0.016, 7);
  const trunk = new THREE.CylinderGeometry(0.035, 0.07, 1.7, 6, 1); trunk.translate(0, 0.85, 0);
  const crown = new THREE.IcosahedronGeometry(0.42, 1);
  const twig = new THREE.CylinderGeometry(0.008, 0.016, 0.6, 3); twig.translate(0, 0.3, 0);
  PV.geos = { blade, blob, leaf, dot, frond, stem, head, reed, cattail, crust, trunk, crown, twig };
  PV.mats = {
    grass: swayMat({ color: '#ffffff', roughness: 0.85 }, 1.0),
    moss: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, flatShading: true }),
    frond: swayMat({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide }, 0.7),
    stem: swayMat({ color: '#ffffff', roughness: 0.8 }, 1.1),
    reed: swayMat({ color: '#ffffff', roughness: 0.8 }, 0.9),
    crust: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }),
    bark: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 }),
    crown: swayMat({ color: '#ffffff', roughness: 0.8, flatShading: true }, 0.15),
  };
}

// ---------------------------------------------------------------- the renderer
export class Renderer {
  constructor(canvas, floatLayer) {
    this.canvas = canvas;
    this.floatLayer = floatLayer;
    this.sim = null;
    this.quality = 'high';
    this.reduceMotion = false;
    this.overlay = 'none';
    this.time = 0;
    this.shake = 0;
    this.flash = 0;
    this.mode = 'title';
    this.ghostCache = {};
    this.floats = [];
    this.anims = [];
    this.machObjs = new Map();
    this.structObjs = new Map();
    this.agents = Object.fromEntries(FAUNA_IDS.map((id) => [id, []]));
    this.plantDirty = true;
    this.plantT = 0;
    this.tileT = 0;
    this.hoverCell = -1;
    this.selCell = -1;
    this.listeners = [];

    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r = r;

    const scene = new THREE.Scene();
    this.scene = scene;
    scene.fog = new THREE.FogExp2('#7d8a7a', 0.012);
    const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
    cam.position.set(16, 19, 21);
    this.cam = cam;
    const ctl = new OrbitControls(cam, canvas);
    ctl.target.set(0, 0, 0);
    ctl.enableDamping = true; ctl.dampingFactor = 0.08;
    ctl.minDistance = 6; ctl.maxDistance = 64;
    ctl.maxPolarAngle = 1.3; ctl.minPolarAngle = 0.18;
    ctl.screenSpacePanning = false;
    ctl.rotateSpeed = 0.6; ctl.panSpeed = 0.9; ctl.zoomSpeed = 0.9;
    this.ctl = ctl;
    this.camHome = { pos: cam.position.clone(), target: new THREE.Vector3() };

    // lights
    this.hemi = new THREE.HemisphereLight('#c8d6c0', '#2b2a20', 0.9);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 1; sc.far = 100;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(sun); scene.add(sun.target);
    this.sun = sun;
    this.moon = new THREE.DirectionalLight('#9fb4d6', 0.0);
    this.moon.position.set(-20, 30, -10);
    scene.add(this.moon);

    // sky dome + stars
    this.skyU = { top: { value: col('#5d7a7a') }, hor: { value: col('#b9c4ad') }, bot: { value: col('#1d221c') } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(hor, bot, clamp(-h*4.0,0.0,1.0)); gl_FragColor = vec4(c,1.0); }',
    }));
    scene.add(sky);
    this.skyMesh = sky;
    const sp = [], R = mulberry(99);
    for (let k = 0; k < 900; k++) { const a = R() * TAU, y = 0.12 + R() * 0.88, rr = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * rr * 180, y * 180, Math.sin(a) * rr * 180); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#dfe8dc', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    scene.add(new THREE.Points(sg, this.starMat));

    // post
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(scene, cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // world groups
    this.world = new THREE.Group(); scene.add(this.world);
    this.fx = new Particles(scene, 2500, false);
    this.glow = new Particles(scene, 2000, true);
    buildPlantSpecs();
    this.initPrecip();
    this.initHelpers();
    this.initDecor();

    this.ray = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.tmpM = new THREE.Matrix4(); this.tmpQ = new THREE.Quaternion(); this.tmpV = new THREE.Vector3(); this.tmpS = new THREE.Vector3(); this.tmpE = new THREE.Euler(); this.tmpC = new THREE.Color();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(q) {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    this.r.setPixelRatio(q === 'low' ? 1 : q === 'medium' ? Math.min(1.5, dpr) : Math.min(2, dpr));
    this.r.shadowMap.enabled = q !== 'low';
    this.sun.castShadow = q !== 'low';
    const sz = q === 'high' ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x !== sz) { this.sun.shadow.mapSize.set(sz, sz); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.bloom.enabled = q !== 'low';
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.size = [w, h];
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    const pr = this.r.getPixelRatio();
    this.fx.mat.uniforms.uScale.value = (h * pr) / 2.2;
    this.glow.mat.uniforms.uScale.value = (h * pr) / 2.2;
  }

  // ---------------------------------------------------------------- static scene parts
  initDecor() {
    // base slab and quarry walls beyond the playable radius
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(38, 38, 1, 48), new THREE.MeshStandardMaterial({ color: '#191c17', roughness: 1 }));
    slab.position.y = -1.7; slab.receiveShadow = true;
    this.scene.add(slab);
    const wallGeo = hexTileGeo();
    const wallMat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95 });
    const cells = [];
    const RR = MAX_R + 4;
    for (let q = -RR; q <= RR; q++) for (let r = Math.max(-RR, -q - RR); r <= Math.min(RR, -q + RR); r++) {
      const d = hexDist(0, 0, q, r);
      if (d <= MAX_R) continue;
      cells.push([q, r, d]);
    }
    const wall = new THREE.InstancedMesh(wallGeo, wallMat, cells.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    cells.forEach(([q, r, d], k) => {
      const [x, z] = hexToXZ(q, r);
      const h = 1.2 + (d - MAX_R) * 0.55 + hrand(q, r, 5) * 0.5;
      m.compose(new THREE.Vector3(x, h, z), new THREE.Quaternion(), new THREE.Vector3(1, h + 1.7, 1));
      wall.setMatrixAt(k, m);
      const v = 0.2 + hrand(q, r, 9) * 0.06;
      wall.setColorAt(k, c.setRGB(v * 1.05, v, v * 0.88));
    });
    wall.receiveShadow = true; wall.castShadow = true;
    this.scene.add(wall);
    this.wall = wall;
  }

  initHelpers() {
    const line = (color, w = 1) => {
      const g = new THREE.BufferGeometry();
      const pts = [];
      for (let k = 0; k <= 6; k++) { const [x, z] = HEX[k % 6]; pts.push(x * 0.97, 0, z * 0.97); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false }));
      l.renderOrder = 10; l.visible = false;
      this.scene.add(l);
      return l;
    };
    this.hoverLine = line('#e8f2c8');
    this.selLine = line('#f0b347');
    // range highlight: instanced translucent hexes
    const hg = new THREE.CircleGeometry(0.93, 6); hg.rotateX(-Math.PI / 2); hg.rotateY(Math.PI / 6);
    this.rangeMesh = new THREE.InstancedMesh(hg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false }), 480);
    this.rangeMesh.count = 0; this.rangeMesh.renderOrder = 4; this.rangeMesh.frustumCulled = false;
    this.rangeMesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.scene.add(this.rangeMesh);
    // ring waves for juice
    this.ringGeo = new THREE.RingGeometry(0.8, 1, 6, 1); this.ringGeo.rotateX(-Math.PI / 2); this.ringGeo.rotateY(Math.PI / 6);
  }

  initPrecip() {
    const N = 1600;
    this.rainN = N;
    const rp = new Float32Array(N * 6);
    this.rainSeed = new Float32Array(N * 3);
    for (let k = 0; k < N; k++) { this.rainSeed[k * 3] = (Math.random() - 0.5) * 40; this.rainSeed[k * 3 + 1] = Math.random() * 16; this.rainSeed[k * 3 + 2] = (Math.random() - 0.5) * 40; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#c6d2d0', transparent: true, opacity: 0.35, depthWrite: false }));
    this.rain.frustumCulled = false; this.rain.visible = false;
    this.scene.add(this.rain);
    const sp = new Float32Array(N * 3);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#f2f5f0', size: 0.12, map: SPRITE, transparent: true, depthWrite: false, opacity: 0.9 }));
    this.snow.frustumCulled = false; this.snow.visible = false;
    this.scene.add(this.snow);
    this.bolt = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#eef6ff', transparent: true, opacity: 0 }));
    this.bolt.frustumCulled = false;
    this.scene.add(this.bolt);
  }

  // ---------------------------------------------------------------- binding a simulation
  setSim(sim) {
    this.sim = sim;
    // clear world
    for (const o of this.machObjs.values()) { this.world.remove(o.g); if (o.rover) this.world.remove(o.rover); }
    this.machObjs.clear();
    for (const o of this.structObjs.values()) this.world.remove(o.g);
    this.structObjs.clear();
    for (const id of FAUNA_IDS) { for (const a of this.agents[id]) this.world.remove(a.g); this.agents[id] = []; }
    if (this.tiles) { this.world.remove(this.tiles); this.tiles.dispose(); }
    if (this.waterMesh) { this.world.remove(this.waterMesh); }
    if (this.plantRoot) this.world.remove(this.plantRoot);
    if (this.border) { this.world.remove(this.border); }
    this.fx.clear(); this.glow.clear();
    for (const f of this.floats) f.el.remove();
    this.floats = []; this.anims = [];

    const cells = sim.s.cells;
    this.tiles = new THREE.InstancedMesh(hexTileGeo(), new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.92, metalness: 0 }), cells.length);
    this.tiles.receiveShadow = true;
    this.tiles.castShadow = true;
    this.world.add(this.tiles);
    this.updateTileMatrices();
    const wg = new THREE.CircleGeometry(0.97, 6); wg.rotateX(-Math.PI / 2); wg.rotateY(Math.PI / 6);
    this.waterMesh = new THREE.InstancedMesh(wg, M.water, cells.length);
    this.waterMesh.count = 0; this.waterMesh.receiveShadow = true;
    this.world.add(this.waterMesh);
    this.updateWater();
    if (!this.grooves) {
      const bars = [];
      for (const [z, len] of [[-0.48, 1.0], [-0.24, 1.45], [0, 1.62], [0.24, 1.45], [0.48, 1.0]]) { const b = new THREE.BoxGeometry(len, 0.014, 0.045); b.translate(0, 0, z); bars.push(b); }
      this.grooves = new THREE.InstancedMesh(mergeGeometries(bars), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), 480);
      this.grooves.setColorAt(0, new THREE.Color(1, 1, 1));
      this.grooves.count = 0; this.grooves.frustumCulled = false; this.grooves.receiveShadow = true;
      this.scene.add(this.grooves);
    }
    this.colorTiles(true);
    this.buildBorder();

    // plant layers
    const root = new THREE.Group(); this.plantRoot = root; this.world.add(root);
    const n = cells.length, G = PV.geos, Mt = PV.mats;
    this.L = {
      grass: new Layer(root, G.blade, Mt.grass, n * 13),
      moss: new Layer(root, G.blob, Mt.moss, n * 8),
      clover: new Layer(root, G.leaf, Mt.leaf, n * 12),
      cloverF: new Layer(root, G.dot, Mt.leaf, n * 3),
      fern: new Layer(root, G.frond, Mt.frond, n * 7, true),
      stem: new Layer(root, G.stem, Mt.stem, n * 8),
      head: new Layer(root, G.head, Mt.leaf, n * 8),
      reed: new Layer(root, G.reed, Mt.reed, n * 11),
      cattail: new Layer(root, G.cattail, Mt.reed, n * 4),
      crust: new Layer(root, G.crust, Mt.crust, n * 10),
      trunk: new Layer(root, G.trunk, Mt.bark, n, true),
      twig: new Layer(root, G.twig, Mt.bark, n * 5, true),
      crown: new Layer(root, G.crown, Mt.crown, n * 4, true),
    };
    for (const m of sim.s.machines) this.addMachine(m, false);
    for (const c of cells) if (c.struct) this.addStruct(c, false);
    this.plantDirty = true;
    this.rebuildPlants();

    // events
    const on = (ev, fn) => sim.on(ev, fn);
    on('placed', ({ item, i }) => this.onPlaced(item, i));
    on('removed', ({ i, kind }) => this.onRemoved(i, kind));
    on('structDone', ({ i }) => { this.burst(i, 0.4, '#e8dcae', 18, false); this.ringWave(i, '#e8dcae'); this.refreshGutters(i); });
    on('harvest', ({ i, amt, m }) => this.onHarvest(i, amt, m));
    on('attune', ({ i, lvl }) => { this.ringWave(i, '#7fe0c0', 2.2); this.float(i, `Attuned ${['', 'I', 'II', 'III'][lvl]}`, 'attune'); this.burst(i, 0.6, '#7fe0c0', 24, true); });
    on('signalFloat', ({ i, amt }) => this.float(i, `+${Math.round(amt)} signal`, 'signal'));
    on('strike', ({ i }) => this.strike(i));
    on('lightning', () => this.lightningFlash());
    on('land', () => { this.updateTileMatrices(); this.colorTiles(true); this.buildBorder(); this.plantDirty = true; });
    on('soil', () => { this.tileT = 1; });
    on('plantDied', ({ i }) => { this.burst(i, 0.15, '#8a7442', 10, false); this.plantDirty = true; });
    on('sprout', ({ i, why }) => { this.plantDirty = true; if (why === 'bird') this.burst(i, 0.3, '#d8e8a0', 6, true); });
    on('seeded', ({ i, m }) => { this.plantDirty = true; const o = this.machObjs.get(m); if (o) this.puff(o, '#e6ddb0'); this.burst(i, 0.2, '#e6ddb0', 8, false); });
    on('damage', ({ i }) => this.burst(i, 0.8, '#ffb35c', 30, true));
    on('destroyed', ({ i }) => { this.removeStruct(i); this.burst(i, 0.4, '#5d4a30', 30, false); });
    on('repaired', ({ i }) => { this.ringWave(i, '#a3c46c'); this.burst(i, 0.6, '#a3c46c', 16, true); });
    on('toggled', () => {});
    on('beacon', ({ i, m }) => this.dropBeacon(i, m));
    on('decoded', ({ i, m }) => { this.removeMachine(m); const mm = sim.machById.get(m); if (mm) { const o = this.addMachine(mm, true); this.anims.push({ t: 0, d: 0.6, fn: (k) => o.g.scale.setScalar(Math.max(0.001, easeOutBack(k))) }); } this.ringWave(i, '#7fe0c0', 3); this.burst(i, 1.5, '#7fe0c0', 40, true); this.float(i, 'Decoded', 'attune'); this.colorTiles(); });
    on('captured', ({ i }) => { this.float(i, 'Captured', 'royal'); this.ringWave(i, '#c9573a', 1.2); });
    on('overcoded', ({ i }) => { this.float(i, 'Overcoded', 'royal'); this.ringWave(i, '#c9573a', 1.6); this.burst(i, 0.6, '#ff8a5c', 16, true); });
    on('survey', () => { this.shakeIt(0.15); });
    on('word', ({ w, i }) => { this.float(i, w, 'word', 2.8); this.glow.spawn(this.cellPos(i, 0.6).x, this.cellPos(i, 0.6).y, this.cellPos(i, 0.6).z, 0, 0.6, 0, col('#f0e6c8'), 1.4, 0.18, 0, 0.5, 0.9); });
    on('species', () => {});
    on('grazed', () => { this.plantDirty = true; });
    on('mature', () => { this.plantDirty = true; });
  }

  updateTileMatrices() {
    const s = this.sim.s, m = this.tmpM, q = new THREE.Quaternion();
    for (const c of s.cells) {
      const locked = c.ring > s.radius;
      const h = c.h + (locked ? 0.0 : 0);
      m.compose(new THREE.Vector3(c.x, h, c.z), q, new THREE.Vector3(1, h + 1.7, 1));
      this.tiles.setMatrixAt(c.i, m);
    }
    this.tiles.instanceMatrix.needsUpdate = true;
    this.tiles.computeBoundingSphere();
  }
  updateWater() {
    const s = this.sim.s, m = this.tmpM;
    let n = 0;
    for (const c of s.cells) {
      if (c.base !== 'pond') continue;
      m.makeTranslation(c.x, c.h + 0.06, c.z);
      this.waterMesh.setMatrixAt(n++, m);
    }
    this.waterMesh.count = n;
    this.waterMesh.instanceMatrix.needsUpdate = true;
  }

  buildBorder() {
    if (this.border) this.world.remove(this.border);
    const s = this.sim.s, pts = [];
    for (const c of s.cells) {
      if (c.ring > s.radius) continue;
      DIRS.forEach(([dq, dr], k) => {
        const o = this.sim.cellAt(c.q + dq, c.r + dr);
        if (o && o.ring <= s.radius) return;
        // edge facing direction k: corners for pointy-top
        const ang = [[1, 2], [0, 1], [5, 0], [4, 5], [3, 4], [2, 3]][k];
        const a = HEX[ang[0]], b = HEX[ang[1]];
        const y = c.h + 0.04;
        pts.push(c.x + a[0], y, c.z + a[1], c.x + b[0], y, c.z + b[1]);
      });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.border = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b8d880', transparent: true, opacity: 0.85 }));
    this.world.add(this.border);
  }

  colorTiles() {
    const s = this.sim.s, c = this.tmpC, ov = this.overlay;
    const season = s.season;
    const rubble = col('#6b6455'), soil = col('#4a3a2a'), rock = col('#7c7b74'), pond = col('#2a3430');
    const toxC = col('#a39147'), wet = col('#2e2a22'), snow = col('#d9ddd6');
    const ramp = (t, a, b) => c.copy(a).lerp(b, Math.min(1, Math.max(0, t)));
    const OV = {
      moist: [col('#6b5a3a'), col('#2f6f9a')], fert: [col('#4a4a46'), col('#6fa34a')], tox: [col('#3d5a48'), col('#c9a83a')],
      noise: [col('#2c3a34'), col('#e0604f')], tend: [col('#3a3f3c'), col('#58d0b0')], shade: [col('#c9c39a'), col('#2a3a3a')],
      stri: [col('#4f6a4a'), col('#c06a48')],
    };
    for (const cell of s.cells) {
      const locked = cell.ring > s.radius;
      if (ov !== 'none' && !locked && OV[ov]) {
        const key = ov === 'moist' ? 'moist' : ov;
        ramp(cell[key], OV[ov][0], OV[ov][1]);
      } else {
        if (cell.base === 'rock') c.copy(rock);
        else if (cell.base === 'pond') c.copy(pond);
        else if (cell.base === 'soil') c.copy(soil);
        else c.copy(rubble);
        if (cell.base !== 'pond') {
          c.lerp(toxC, cell.tox * 0.32);
          c.lerp(wet, Math.min(0.6, cell.moist * 0.65));
          if (season === 3 && s.weather.cur === 'snow') c.lerp(snow, 0.25);
        }
        const v = 0.92 + hrand(cell.i, 3) * 0.16;
        c.multiplyScalar(v);
        if (locked) { const l = (c.r + c.g + c.b) / 3; c.setRGB(lerp(c.r, l, 0.6) * 0.32, lerp(c.g, l, 0.6) * 0.33, lerp(c.b, l, 0.6) * 0.36); }
      }
      this.tiles.setColorAt(cell.i, c);
    }
    this.tiles.instanceColor.needsUpdate = true;
    this.updateGrooves();
  }
  // striated ground is drawn as parallel grooves on a world-aligned grid; smooth ground has none
  updateGrooves() {
    const s = this.sim.s, m = this.tmpM, c = this.tmpC;
    if (!this.grooves) return;
    const dark = col('#1c2020'), light = col('#6a665a');
    let n = 0;
    for (const cell of s.cells) {
      if (cell.ring > s.radius || cell.base === 'pond' || cell.stri < 0.3) continue;
      m.makeTranslation(cell.x, cell.h + 0.006, cell.z);
      this.grooves.setMatrixAt(n, m);
      this.grooves.setColorAt(n, c.copy(light).lerp(dark, Math.min(1, (cell.stri - 0.3) / 0.5)));
      n++;
    }
    this.grooves.count = n;
    this.grooves.instanceMatrix.needsUpdate = true;
    if (this.grooves.instanceColor) this.grooves.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- plants
  rebuildPlants() {
    const s = this.sim.s, L = this.L, m = this.tmpM, q = this.tmpQ, v = this.tmpV, sc = this.tmpS, e = this.tmpE, c = this.tmpC;
    for (const k in L) L[k].begin();
    const season = s.season;
    const dry = col('#8a7442'), frostC = col('#cfe0ea');
    const put = (layer, x, y, z, rx, ry, rz, sx, sy, sz, color) => {
      v.set(x, y, z); e.set(rx, ry, rz); q.setFromEuler(e); sc.set(sx, sy, sz);
      m.compose(v, q, sc); layer.push(m, color);
    };
    const tint = (hex, p, extra) => {
      c.set(hex);
      if (extra) c.lerp(extra[0], extra[1]);
      c.lerp(dry, (1 - p.hp) * 0.75);
      if (p.fr) c.lerp(frostC, 0.35);
      return c;
    };
    const autumn = season === 2, winter = season === 3;
    for (const cell of s.cells) {
      const p = cell.plant;
      if (!p || cell.ring > s.radius) continue;
      const i = cell.i, x0 = cell.x, z0 = cell.z, y0 = cell.h;
      const gs = 0.3 + 0.7 * Math.min(1, p.g);
      const R = (k, salt) => hrand(i, k, salt);
      const rp = (k) => { const a = R(k, 1) * TAU, r = Math.sqrt(R(k, 2)) * 0.74; return [x0 + Math.cos(a) * r, z0 + Math.sin(a) * r]; };
      const sy = cell.struct && cell.struct.b >= 1 && cell.struct.type === 'lattice';
      switch (p.type) {
        case 'grass': {
          for (let k = 0; k < 13; k++) {
            const [x, z] = rp(k);
            const hh = (0.6 + R(k, 3) * 0.8) * gs;
            put(L.grass, x, y0, z, (R(k, 4) - 0.5) * 0.5, R(k, 5) * TAU, (R(k, 6) - 0.5) * 0.5, 1, hh, 1,
              tint(R(k, 7) > 0.5 ? '#6f9a3e' : '#86a84a', p, autumn ? [col('#b8a24a'), 0.55] : winter ? [col('#b9b9a0'), 0.55] : null));
          }
          break;
        }
        case 'moss': {
          for (let k = 0; k < 8; k++) {
            const [x, z] = rp(k);
            const s1 = (0.55 + R(k, 3) * 0.7) * gs;
            put(L.moss, x, y0 + 0.01, z, 0, R(k, 4) * TAU, 0, s1, s1 * 0.38, s1, tint(R(k, 5) > 0.5 ? '#6d8b38' : '#89a84a', p, winter ? [col('#7d8a6a'), 0.4] : null));
          }
          break;
        }
        case 'clover': {
          for (let k = 0; k < 12; k++) {
            const [x, z] = rp(k);
            const s1 = (0.7 + R(k, 3) * 0.5) * gs;
            put(L.clover, x, y0 + 0.05 * gs, z, R(k, 4), R(k, 5) * TAU, 0, s1, s1 * 0.45, s1, tint('#4f8a3c', p, R(k, 6) > 0.6 ? [col('#3d7232'), 0.6] : null));
          }
          if (p.g >= 1 && !winter) for (let k = 0; k < 3; k++) { const [x, z] = rp(k + 20); c.set(R(k, 8) > 0.5 ? '#efe9f0' : '#e7a8c8'); put(L.cloverF, x, y0 + 0.11, z, 0, 0, 0, 1, 1, 1, c); }
          break;
        }
        case 'fern': {
          const y = y0 + (sy ? 0.15 : 0);
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * TAU + R(k, 1) * 0.6;
            put(L.fern, x0 + Math.cos(a) * 0.08, y, z0 + Math.sin(a) * 0.08, 0, -a + Math.PI / 2, 0, gs, gs * (0.8 + R(k, 2) * 0.5), gs, tint('#3f7d3a', p, autumn ? [col('#a1702e'), 0.45] : winter ? [col('#6b5a3a'), 0.6] : null));
          }
          break;
        }
        case 'flower': {
          const pal = ['#c27bd6', '#e9c84b', '#f2efe6', '#d9634e', '#7aa7e0'];
          for (let k = 0; k < 8; k++) {
            const [x, z] = rp(k);
            const hh = (0.6 + R(k, 3) * 0.7) * gs;
            const rx = (R(k, 4) - 0.5) * 0.3, rz = (R(k, 5) - 0.5) * 0.3;
            put(L.stem, x, y0, z, rx, 0, rz, 1, hh, 1, tint('#5e8a3e', p));
            if (p.g > 0.55 && !winter) {
              c.set(pal[Math.floor(R(k, 6) * pal.length)]).lerp(dry, (1 - p.hp) * 0.6);
              if (autumn) c.lerp(dry, 0.3);
              const hs = 0.6 + Math.min(1, (p.g - 0.55) * 2.2) * 0.6;
              put(L.head, x - rz * 0.42 * hh, y0 + 0.42 * hh, z + rx * 0.42 * hh, 0, R(k, 7) * TAU, 0, hs, hs * 0.7, hs, c);
            }
          }
          break;
        }
        case 'reed': {
          for (let k = 0; k < 11; k++) {
            const [x, z] = rp(k);
            const hh = (0.6 + R(k, 3) * 0.6) * gs;
            put(L.reed, x, y0 + (cell.base === 'pond' ? 0.04 : 0), z, (R(k, 4) - 0.5) * 0.2, 0, (R(k, 5) - 0.5) * 0.2, 1, hh, 1, tint('#8fa055', p, autumn || winter ? [col('#b39a5a'), 0.5] : null));
            if (k < 4 && p.g >= 1) { c.set('#5a3d22'); put(L.cattail, x, y0 + 0.95 * hh * 0.86, z, 0, 0, 0, 1, 1, 1, c); }
          }
          break;
        }
        case 'lichen': {
          for (let k = 0; k < 10; k++) {
            const [x, z] = rp(k);
            const yy = sy ? y0 + 0.08 + R(k, 3) * 0.55 : y0 + 0.01;
            const s1 = (0.5 + R(k, 4) * 0.8) * gs;
            const pal = ['#b5c290', '#d2a24a', '#8ea48a', '#c9cbb4'];
            put(L.crust, x, yy, z, (R(k, 5) - 0.5) * (sy ? 1.6 : 0.2), 0, (R(k, 6) - 0.5) * (sy ? 1.6 : 0.2), s1, 1, s1, tint(pal[Math.floor(R(k, 7) * 4)], p));
          }
          break;
        }
        case 'birch': {
          const gg = 0.15 + 0.85 * Math.min(1, p.g);
          c.set('#e7e3d8').lerp(dry, (1 - p.hp) * 0.3);
          put(L.trunk, x0, y0, z0, 0, R(0, 1) * TAU, 0, gg, gg, gg, c);
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * TAU + R(k, 2);
            c.set('#cfc8b8');
            put(L.twig, x0, y0 + gg * (0.9 + k * 0.12), z0, Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, gg, gg, gg, c);
          }
          if (!winter) {
            for (let k = 0; k < 4; k++) {
              const a = (k / 4) * TAU + R(k, 3);
              const cs = gg * (0.7 + R(k, 4) * 0.5);
              const leafC = autumn ? (R(k, 5) > 0.5 ? '#d9b63a' : '#c98a2e') : R(k, 5) > 0.5 ? '#8cb04a' : '#a2c25a';
              put(L.crown, x0 + Math.cos(a) * 0.28 * gg, y0 + gg * (1.45 + R(k, 6) * 0.45), z0 + Math.sin(a) * 0.28 * gg, R(k, 7), R(k, 8), 0, cs, cs * 0.9, cs, tint(leafC, p));
            }
          }
          break;
        }
      }
    }
    for (const k in L) L[k].end();
  }

  // ---------------------------------------------------------------- machines & structures
  addMachine(m, animate = true) {
    const c = this.sim.s.cells[m.cell];
    const g = machineModel(m.type);
    g.position.set(c.x, c.h, c.z);
    g.rotation.y = m.type === 'beacon' || m.type === 'relay' ? 0 : hrand(m.id, 4) * TAU;
    this.world.add(g);
    const o = { g, m: m.id, type: m.type, pop: animate ? 0 : 1, cell: m.cell, phase: hrand(m.id) * 10 };
    if (g.userData.rover) {
      o.rover = g.userData.rover;
      g.remove(o.rover);
      o.rover.position.set(c.x, c.h, c.z);
      this.world.add(o.rover);
      o.roverTarget = new THREE.Vector3(c.x, c.h, c.z);
      o.roverHome = new THREE.Vector3(c.x, c.h, c.z);
    }
    if (m.type === 'secretor') {
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(2 * 3 * 12), 3));
      o.beam = new THREE.Line(bg, new THREE.LineBasicMaterial({ color: '#f2e2a6', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      o.beam.frustumCulled = false;
      this.world.add(o.beam);
    }
    if (animate) g.scale.setScalar(0.001);
    this.machObjs.set(m.id, o);
    return o;
  }
  dropBeacon(i, mid) {
    const mm = this.sim.machById.get(mid);
    if (!mm || this.machObjs.has(mid)) return;
    const o = this.addMachine(mm, false);
    const c = this.sim.s.cells[i];
    o.g.position.y = c.h + 9;
    this.anims.push({ t: 0, d: 0.9, fn: (k) => { o.g.position.y = c.h + 9 * (1 - k * k); }, end: () => { o.g.position.y = c.h; this.burst(i, 0.1, '#7a6a52', 30, false); this.burst(i, 0.3, '#ff6a44', 20, true); this.ringWave(i, '#ff6a44', 3.2); this.shakeIt(0.18); this.plantDirty = true; } });
  }
  removeMachine(id) {
    const o = this.machObjs.get(id);
    if (!o) return;
    this.world.remove(o.g);
    if (o.rover) this.world.remove(o.rover);
    if (o.beam) this.world.remove(o.beam);
    this.machObjs.delete(id);
  }
  gutterConn(cell) {
    const out = [];
    DIRS.forEach(([dq, dr]) => {
      const o = this.sim.cellAt(cell.q + dq, cell.r + dr);
      if (!o) return;
      if ((o.struct && o.struct.type === 'gutter') || o.base === 'pond') { const a = Math.atan2(o.z - cell.z, o.x - cell.x); out.push(a); }
    });
    return out;
  }
  addStruct(cell, animate = true) {
    const st = cell.struct;
    const { geo, hg, skin } = secretionGeo(st.type, cell.i + 1, st.type === 'gutter' ? this.gutterConn(cell) : []);
    const g = new THREE.Group();
    g.position.set(cell.x, cell.h, cell.z);
    const dark = DARK_STRUCT.includes(st.type);
    const mesh = new THREE.Mesh(geo, dark ? M.resinDark : M.resin);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const ghost = new THREE.Mesh(geo, M.ghost);
    const hair = new THREE.LineSegments(hg, dark ? M.hairDark : M.hairLight);
    g.add(ghost, mesh, hair);
    let skinMesh = null;
    if (skin) { skinMesh = new THREE.Mesh(skin, M.film); g.add(skinMesh); }
    this.world.add(g);
    const o = { g, mesh, ghost, hair, skin: skinMesh, idx: geo.index.count, hn: hg.attributes.position.count, cell: cell.i, type: st.type, shown: -1 };
    this.structObjs.set(cell.i, o);
    this.applyStructProgress(o, st.b);
    return o;
  }
  applyStructProgress(o, b) {
    if (Math.abs(o.shown - b) < 0.004) return;
    o.shown = b;
    const n = Math.floor((o.idx * b) / 3) * 3;
    o.mesh.geometry.setDrawRange(0, n);
    o.mesh.visible = n > 0;
    o.ghost.visible = b < 1;
    if (o.ghost.visible) { o.ghost.geometry = o.mesh.geometry; }
    const hn = Math.floor((o.hn * Math.max(0, (b - 0.3) / 0.7)) / 2) * 2;
    o.hair.geometry.setDrawRange(0, hn);
    if (o.skin) { o.skin.visible = b >= 0.6; o.skin.scale.setScalar(Math.max(0.01, (b - 0.6) / 0.4)); }
  }
  removeStruct(i) {
    const o = this.structObjs.get(i);
    if (!o) return;
    this.world.remove(o.g);
    o.mesh.geometry.dispose(); o.hair.geometry.dispose();
    this.structObjs.delete(i);
  }
  refreshGutters(i) {
    const cell = this.sim.s.cells[i];
    const todo = [i, ...this.sim.nbr[i]];
    for (const j of todo) {
      const c = this.sim.s.cells[j];
      if (c.struct && c.struct.type === 'gutter' && this.structObjs.has(j)) { this.removeStruct(j); this.addStruct(c, false); }
    }
    void cell;
  }

  onPlaced(item, i) {
    const def = ITEMS[item], s = this.sim.s, cell = s.cells[i];
    if (def.cat === 'machine') {
      const m = this.sim.machineAt(i);
      const o = this.addMachine(m, true);
      this.anims.push({ t: 0, d: 0.5, fn: (k) => o.g.scale.setScalar(Math.max(0.001, easeOutBack(k))) });
      this.burst(i, 0.1, '#9a9078', 22, false);
      this.ringWave(i, '#a3c46c');
      this.shakeIt(0.06);
    } else if (def.cat === 'struct' || def.cat === 'arch') {
      this.addStruct(cell, true);
      this.ringWave(i, '#e8dcae', 1.2);
      this.refreshGutters(i);
    } else if (def.cat === 'life') {
      this.plantDirty = true;
      this.burst(i, 0.15, '#b8d878', 10, false);
      this.ringWave(i, '#b8d878', 0.9);
    } else if (item === 'pond') {
      this.updateTileMatrices(); this.updateWater(); this.colorTiles(true);
      this.removeStruct(i);
      this.plantDirty = true;
      this.burst(i, 0.1, '#7a6a52', 30, false);
      this.burst(i, 0.2, '#8fc0d0', 16, true);
      this.refreshGutters(i);
      this.shakeIt(0.12);
    }
  }
  onRemoved(i, kind) {
    if (kind === 'machine') {
      for (const [id, o] of this.machObjs) if (o.cell === i) { this.removeMachine(id); break; }
    } else if (kind === 'struct') { this.removeStruct(i); this.refreshGutters(i); }
    this.plantDirty = true;
    this.burst(i, 0.2, '#8a8070', 18, false);
  }
  onHarvest(i, amt, mid) {
    const o = this.machObjs.get(mid);
    const c = this.sim.s.cells[i];
    if (o && o.rover) { o.roverTarget.set(c.x + (hrand(i, this.time * 10 | 0) - 0.5) * 0.4, c.h, c.z + (hrand(i, 3, this.time | 0) - 0.5) * 0.4); }
    this.plantDirty = true;
    this.burst(i, 0.2, '#a8c46a', 6, false);
    if (Math.random() < 0.6) this.float(i, `+${amt.toFixed(1)} biomass`, 'biomass');
  }

  // ---------------------------------------------------------------- fx
  cellPos(i, y = 0) { const c = this.sim.s.cells[i]; return new THREE.Vector3(c.x, c.h + y, c.z); }
  burst(i, y, color, n, glow) {
    const p = this.cellPos(i, y), C = col(color);
    const sys = glow ? this.glow : this.fx;
    const k = this.quality === 'low' ? Math.ceil(n / 2) : n;
    for (let j = 0; j < k; j++) {
      const a = Math.random() * TAU, sp = 0.6 + Math.random() * 1.4;
      sys.spawn(p.x + Math.cos(a) * 0.2, p.y, p.z + Math.sin(a) * 0.2, Math.cos(a) * sp, 0.8 + Math.random() * 1.6, Math.sin(a) * sp, C, 0.6 + Math.random() * 0.6, glow ? 0.12 : 0.09, 3.2, 1.8, glow ? 0.9 : 0.8);
    }
  }
  puff(o, color) {
    const top = o.g.userData.top || new THREE.Vector3(0, 0.6, 0);
    const p = o.g.localToWorld(top.clone()), C = col(color);
    for (let j = 0; j < 8; j++) this.fx.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 0.6, Math.random() * 0.5, (Math.random() - 0.5) * 0.6, C, 0.9, 0.12, -0.2, 1.5, 0.7);
  }
  ringWave(i, color, size = 1.5) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(this.ringGeo, mat);
    const p = this.cellPos(i, 0.06);
    ring.position.copy(p);
    this.scene.add(ring);
    this.anims.push({ t: 0, d: 0.75, fn: (k) => { ring.scale.setScalar(0.3 + k * size); mat.opacity = 0.8 * (1 - k); }, end: () => { this.scene.remove(ring); mat.dispose(); } });
  }
  float(i, text, kind, dur = 1.7) {
    if (!this.floatLayer || this.floats.length > 40) return;
    const el = document.createElement('div');
    el.className = 'float ' + (kind || '');
    el.textContent = text;
    this.floatLayer.appendChild(el);
    const p = this.cellPos(i, 1.0);
    p.x += (Math.random() - 0.5) * 0.4;
    this.floats.push({ el, p, t: 0, d: dur });
  }
  shakeIt(a) { if (!this.reduceMotion) this.shake = Math.max(this.shake, a); }
  lightningFlash() { this.flash = 1; this.onThunder && this.onThunder(); }
  strike(i) {
    const p = this.cellPos(i, 0.2);
    const pts = [];
    let x = p.x + (Math.random() - 0.5) * 6, z = p.z + (Math.random() - 0.5) * 6;
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      pts.push(lerp(x, p.x, t) + (k && k < 12 ? (Math.random() - 0.5) * 0.8 : 0), lerp(26, p.y, t), lerp(z, p.z, t) + (k && k < 12 ? (Math.random() - 0.5) * 0.8 : 0));
    }
    this.bolt.geometry.dispose();
    this.bolt.geometry = new THREE.BufferGeometry();
    this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.bolt.material.opacity = 1;
    this.flash = 1.3;
    this.burst(i, 0.4, '#dfefff', 26, true);
    this.shakeIt(0.35);
    this.onThunder && this.onThunder(true);
  }

  // ---------------------------------------------------------------- picking & helpers
  pick(clientX, clientY) {
    if (!this.tiles) return -1;
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.cam);
    const hit = this.ray.intersectObject(this.tiles, false)[0];
    return hit ? hit.instanceId : -1;
  }
  setHover(i, valid) {
    this.hoverCell = i;
    if (i < 0) { this.hoverLine.visible = false; return; }
    const c = this.sim.s.cells[i];
    this.hoverLine.visible = true;
    this.hoverLine.position.set(c.x, c.h + 0.03, c.z);
    this.hoverLine.material.color.set(valid === false ? '#f06b5f' : '#e8f2c8');
  }
  setSelected(i) {
    this.selCell = i;
    if (i < 0) { this.selLine.visible = false; return; }
    const c = this.sim.s.cells[i];
    this.selLine.visible = true;
    this.selLine.position.set(c.x, c.h + 0.035, c.z);
  }
  // cells: [{i, color?}]
  setRange(list, color = '#a3c46c') {
    const m = this.tmpM, c = this.tmpC.set(color);
    let n = 0;
    for (const it of list) {
      const cell = this.sim.s.cells[it.i];
      if (!cell) continue;
      m.makeTranslation(cell.x, cell.h + 0.025, cell.z);
      this.rangeMesh.setMatrixAt(n, m);
      this.rangeMesh.setColorAt(n, it.color ? this.tmpC.set(it.color) : c);
      n++;
      if (n >= 480) break;
    }
    this.rangeMesh.count = n;
    this.rangeMesh.instanceMatrix.needsUpdate = true;
    if (this.rangeMesh.instanceColor) this.rangeMesh.instanceColor.needsUpdate = true;
  }
  setGhost(item, i, valid) {
    if (this.ghost) { this.scene.remove(this.ghost); this.ghost = null; }
    if (!item || i < 0) return;
    const def = ITEMS[item];
    if (def.cat !== 'machine' && def.cat !== 'struct' && def.cat !== 'arch') return;
    let g = this.ghostCache[item];
    if (!g) {
      g = def.cat === 'machine' ? machineModel(item) : (() => { const { geo } = secretionGeo(item, 7, []); return new THREE.Mesh(geo, M.ghost); })();
      g.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints) { o.material = M.ghost; o.castShadow = false; } });
      this.ghostCache[item] = g;
    }
    const c = this.sim.s.cells[i];
    g.position.set(c.x, c.h, c.z);
    M.ghost.color.set(valid ? '#a3c46c' : '#f06b5f');
    M.ghost.opacity = valid ? 0.32 : 0.22;
    this.ghost = g;
    this.scene.add(g);
  }

  setOverlay(ov) { this.overlay = ov; this.colorTiles(true); }

  focus(i) {
    const p = this.cellPos(i);
    const d = this.cam.position.clone().sub(this.ctl.target);
    this.ctl.target.copy(p);
    this.cam.position.copy(p).add(d);
  }
  resetCamera() {
    this.cam.position.copy(this.camHome.pos);
    this.ctl.target.copy(this.camHome.target);
  }
  panBy(dx, dz) {
    const az = Math.atan2(this.cam.position.x - this.ctl.target.x, this.cam.position.z - this.ctl.target.z);
    const fx = -Math.sin(az), fz = -Math.cos(az), rx = Math.cos(az), rz = -Math.sin(az);
    const v = new THREE.Vector3(rx * dx + fx * dz, 0, rz * dx + fz * dz);
    this.ctl.target.add(v); this.cam.position.add(v);
  }
  rotateBy(a) {
    const off = this.cam.position.clone().sub(this.ctl.target);
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    this.cam.position.copy(this.ctl.target).add(off);
  }
  zoomBy(f) {
    const off = this.cam.position.clone().sub(this.ctl.target);
    const len = THREE.MathUtils.clamp(off.length() * f, this.ctl.minDistance, this.ctl.maxDistance);
    off.setLength(len);
    this.cam.position.copy(this.ctl.target).add(off);
  }

  // ---------------------------------------------------------------- per-frame
  update(dt, env) {
    if (!this.sim) return;
    this.time += dt;
    U.uTime.value = this.time;
    const s = this.sim.s;
    U.uWind.value += ((env.wind || 0.2) - U.uWind.value) * Math.min(1, dt);

    this.updateSky(dt, env);
    this.updateMachines(dt, env);
    this.updateStructs();
    this.updateFauna(dt, env);
    this.updatePrecip(dt, env);

    this.plantT += dt;
    if (this.plantT > 0.35 || this.plantDirty) { this.plantT = 0; this.plantDirty = false; this.rebuildPlants(); }
    this.tileT += dt;
    if (this.tileT > 0.6) { this.tileT = 0; this.colorTiles(); }
    M.water.emissiveIntensity = 0.45 + Math.sin(this.time * 1.7) * 0.08;

    // anims
    for (let k = this.anims.length - 1; k >= 0; k--) {
      const a = this.anims[k];
      a.t += dt;
      const t = Math.min(1, a.t / a.d);
      a.fn(t);
      if (t >= 1) { if (a.end) a.end(); this.anims.splice(k, 1); }
    }
    this.fx.update(dt);
    this.glow.update(dt);
    if (this.bolt.material.opacity > 0) this.bolt.material.opacity = Math.max(0, this.bolt.material.opacity - dt * 4);

    // camera
    if (this.mode === 'play') {
      const t = this.ctl.target, lim = (s.radius + 2) * 1.6;
      const len = Math.hypot(t.x, t.z);
      if (len > lim) { const k = lim / len; const dx = t.x * (k - 1), dz = t.z * (k - 1); t.x += dx; t.z += dz; this.cam.position.x += dx; this.cam.position.z += dz; }
    }
    this.ctl.update();
    let shook = false;
    if (this.shake > 0.001) {
      shook = true;
      this.shakeOff = new THREE.Vector3((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.cam.position.add(this.shakeOff);
      this.shake *= Math.pow(0.02, dt);
    }
    // float labels
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    for (let k = this.floats.length - 1; k >= 0; k--) {
      const f = this.floats[k];
      f.t += dt;
      const p = f.p.clone(); p.y += f.t * 0.6;
      p.project(this.cam);
      const t = f.t / f.d;
      f.el.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px) translate(-50%, -50%)`;
      f.el.style.opacity = t < 0.1 ? t * 10 : 1 - Math.max(0, (t - 0.55) / 0.45);
      if (p.z > 1 || t >= 1) { f.el.remove(); this.floats.splice(k, 1); }
    }
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight;
    if (!this.size || cw !== this.size[0] || ch !== this.size[1]) this.resize();
    if (cw && ch) { if (this.bloom.enabled) this.composer.render(dt); else this.r.render(this.scene, this.cam); }
    if (shook) this.cam.position.sub(this.shakeOff);
  }

  updateSky(dt, env) {
    const s = this.sim.s, tod = s.tod, se = SEASONS[s.season];
    const rise = 0.5 - se.dayFrac / 2, set = 0.5 + se.dayFrac / 2;
    const day = env.daylight || 0;
    // sun position follows the arc across the sky
    const u = (tod - rise) / se.dayFrac;
    const az = lerp(-1.9, 1.9, Math.min(1, Math.max(0, u)));
    const el = Math.max(0.05, Math.sin(Math.PI * Math.min(1, Math.max(0, u)))) * (0.55 + (se.sun - 0.6) * 0.5);
    const tgt = this.ctl.target;
    this.sun.position.set(tgt.x + Math.sin(az) * 30 * Math.cos(el), 4 + Math.sin(el) * 34, tgt.z + Math.cos(az) * 22 * Math.cos(el) - 8);
    this.sun.target.position.copy(tgt);
    this.sunDir = this.sun.position.clone().sub(tgt).normalize();
    const cloud = env.cloud || 0, fogW = env.fog || 0, storm = env.storm ? 1 : 0;
    const twilight = Math.max(0, 1 - Math.min(Math.abs(tod - rise), Math.abs(tod - set)) / 0.07);
    // palette
    const night = { top: col('#05090b'), hor: col('#121c19'), bot: col('#070908') };
    const dayP = { top: col(s.season === 3 ? '#8d9ea3' : '#6f8f92'), hor: col(s.season === 2 ? '#c9c2a2' : s.season === 3 ? '#cfd4cc' : '#bcc8b0'), bot: col('#2a2c24') };
    const dusk = { top: col('#2d3245'), hor: col('#d08458') };
    const grey = col('#8b948c');
    const top = night.top.clone().lerp(dayP.top, day);
    const hor = night.hor.clone().lerp(dayP.hor, day);
    top.lerp(dusk.top, twilight * 0.6); hor.lerp(dusk.hor, twilight * 0.7);
    const g = Math.min(1, cloud * 0.7 + fogW * 0.5);
    top.lerp(grey.clone().multiplyScalar(0.25 + day * 0.75), g * 0.8);
    hor.lerp(grey.clone().multiplyScalar(0.3 + day * 0.75), g * 0.7);
    if (storm) { top.multiplyScalar(0.55); hor.multiplyScalar(0.6); }
    if (this.flash > 0) { const f = Math.min(1, this.flash); top.lerp(col('#dfe8ff'), f * 0.6); hor.lerp(col('#dfe8ff'), f * 0.5); }
    this.skyU.top.value.copy(top); this.skyU.hor.value.copy(hor); this.skyU.bot.value.copy(night.bot).lerp(dayP.bot, day);
    this.scene.fog.color.copy(hor);
    const dens = 0.008 + fogW * 0.035 + (env.rain || 0) * 0.008 + (1 - day) * 0.004;
    this.scene.fog.density += (dens - this.scene.fog.density) * Math.min(1, dt * 2);
    // lights
    const sunI = day * (1 - cloud * 0.65) * 2.2 + twilight * 0.3;
    this.sun.intensity = sunI;
    this.sun.color.set('#fff1d6').lerp(col('#ffb070'), twilight * 0.7);
    this.hemi.intensity = 0.25 + day * 0.85 + (this.flash > 0 ? this.flash * 2.5 : 0);
    this.hemi.color.copy(hor).lerp(col('#ffffff'), 0.4);
    this.hemi.groundColor.set('#2b2a20').lerp(col('#0b0d10'), 1 - day);
    this.moon.intensity = (1 - day) * 0.55;
    this.starMat.opacity = Math.max(0, 1 - day * 3) * (1 - cloud * 0.8);
    this.r.toneMappingExposure = 0.95 + (1 - day) * 0.25;
    this.bloom.strength = 0.35 + (1 - day) * 0.55;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 5);
  }

  updateMachines(dt, env) {
    const s = this.sim.s;
    const night = 1 - (env.daylight || 0);
    for (const m of s.machines) {
      let o = this.machObjs.get(m.id);
      if (o && o.type !== m.type) { this.removeMachine(m.id); o = null; }
      if (!o) o = this.addMachine(m, false);
      const ud = o.g.userData;
      if (m.type === 'beacon' || m.type === 'relay') {
        const relay = m.type === 'relay';
        ud.lamp.emissive.set(relay ? '#7fe0c0' : '#ff4a2c');
        ud.lamp.emissiveIntensity = relay ? 1.4 + night : (Math.sin(this.time * 3 + o.phase) > 0.3 ? 3 : 0.4);
        if (ud.grid) ud.grid.opacity = 0.18 + (1 - (m.dec || 0)) * 0.3 + Math.sin(this.time * 2) * 0.06;
        ud.ringMat.opacity = relay ? 0.5 : 0;
        ud.ringMat.color.set('#7fe0c0');
        continue;
      }
      // status light
      let colr = '#a6e36b', inten = 1.2 + night * 1.5;
      if (!m.on) { colr = '#555b56'; inten = 0.3; }
      else if (m.dmg) { colr = '#ffae4a'; inten = Math.random() < 0.5 ? 2.5 : 0.4; }
      else if (!m.pow) { colr = '#f06b5f'; inten = (Math.sin(this.time * 8) > 0 ? 2.4 : 0.2); }
      else if (!m.active && !['membrane', 'spire', 'digester', 'battery'].includes(m.type)) { colr = '#6f8a58'; inten = 0.6; }
      ud.lamp.emissive.set(colr); ud.lamp.emissiveIntensity = inten;
      // attunement ring
      ud.ringMat.opacity = m.lvl ? 0.18 + m.lvl * 0.16 + Math.sin(this.time * 2 + o.phase) * 0.06 : 0.3;
      ud.ringMat.color.set(m.lvl >= 3 ? '#c8fff0' : m.lvl >= 2 ? '#8ff0d0' : m.lvl >= 1 ? '#5fbfa0' : '#c9573a');
      const work = m.on ? m.work || 0 : 0;
      switch (m.type) {
        case 'membrane': {
          if (this.sunDir) {
            const local = this.sunDir.clone();
            const yaw = Math.atan2(local.x, local.z) - o.g.rotation.y;
            const tilt = Math.max(0.15, Math.PI / 2 - Math.asin(Math.min(1, Math.max(-1, local.y))));
            ud.pivot.rotation.y += (yaw - ud.pivot.rotation.y) * Math.min(1, dt * 0.8);
            ud.pivot.rotation.x += (-tilt * 0.7 * (env.daylight > 0.05 ? 1 : 0.2) - ud.pivot.rotation.x) * Math.min(1, dt * 0.8);
          }
          break;
        }
        case 'condenser': {
          if (m.active && Math.random() < dt * 6 * (this.quality === 'low' ? 0.4 : 1)) {
            const p = o.g.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.6 + Math.random() * 1, (Math.random() - 0.5) * 0.1));
            this.glow.spawn(p.x, p.y, p.z, 0, -0.2, 0, col('#9fd4ff'), 1.2, 0.06, 1.6, 0, 0.7);
          }
          break;
        }
        case 'sensor': ud.tips.opacity = 0.35 + (m.active ? 0.5 + Math.sin(this.time * 3 + o.phase) * 0.3 : 0); ud.tips.size = 0.06 + night * 0.04; break;
        case 'grazer': {
          const rv = o.rover;
          if (!m.hasTarget || !m.active) o.roverTarget.lerp(o.roverHome, Math.min(1, dt * 0.5));
          const d = o.roverTarget.clone().sub(rv.position);
          d.y = 0;
          const L2 = d.length();
          if (L2 > 0.05) {
            rv.position.addScaledVector(d, Math.min(1, dt * 2.2));
            rv.rotation.y = Math.atan2(d.x, d.z) - Math.PI / 2;
          }
          const ax = xzToAxial(rv.position.x, rv.position.z), cc = this.sim.cellAt(ax[0], ax[1]);
          if (cc) rv.position.y += (cc.h - rv.position.y) * Math.min(1, dt * 8);
          break;
        }
        case 'secretor': {
          const tgt = m.target >= 0 ? s.cells[m.target] : null;
          const building = tgt && m.active;
          if (tgt) {
            const yaw = Math.atan2(tgt.x - o.g.position.x, tgt.z - o.g.position.z) - o.g.rotation.y;
            let dy = yaw - ud.turret.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
            ud.turret.rotation.y += dy * Math.min(1, dt * 2);
          } else ud.turret.rotation.y += dt * 0.15 * (m.active ? 1 : 0);
          ud.a1.rotation.x = -0.5 + Math.sin(this.time * (building ? 3 : 0.6) + o.phase) * (building ? 0.15 : 0.05);
          ud.a2.rotation.x = 1.0 + Math.sin(this.time * (building ? 4.2 : 0.8)) * (building ? 0.25 : 0.06);
          const beam = o.beam;
          if (building) {
            const a = ud.nozzle.getWorldPosition(new THREE.Vector3());
            const b = new THREE.Vector3(tgt.x + Math.sin(this.time * 3.1) * 0.3, tgt.h + 0.15 + (s.cells[m.target].struct?.b || 0) * (tgt.struct?.type === 'tower' ? 2.2 : 0.5), tgt.z + Math.cos(this.time * 2.3) * 0.3);
            const pos = beam.geometry.attributes.position;
            for (let k = 0; k < pos.count; k++) {
              const t = k / (pos.count - 1);
              const p = a.clone().lerp(b, t);
              p.y += Math.sin(Math.PI * t) * 0.6 + Math.sin(t * 20 + this.time * 12) * 0.02;
              pos.setXYZ(k, p.x, p.y, p.z);
            }
            pos.needsUpdate = true;
            beam.material.opacity = 0.55 + Math.sin(this.time * 20) * 0.2;
            if (Math.random() < dt * 14) this.glow.spawn(b.x, b.y, b.z, (Math.random() - 0.5) * 0.4, 0.2, (Math.random() - 0.5) * 0.4, col('#f2e2a6'), 0.6, 0.08, 1.5, 1, 0.8);
            ud.lamp.emissiveIntensity = 2.5 + Math.random();
          } else beam.material.opacity = 0;
          break;
        }
        case 'digester': {
          ud.window.emissiveIntensity = work * (1.5 + Math.sin(this.time * 6) * 0.4);
          if (work && Math.random() < dt * 2.5) { const p = o.g.localToWorld(ud.top.clone()); this.fx.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 0.15, 0.5, (Math.random() - 0.5) * 0.15, col('#c9c6b8'), 2.2, 0.22, -0.1, 0.4, 0.35); }
          break;
        }
        case 'battery': { const lv = s.res.energy / s.cap; ud.rings.forEach((r, k) => { r.emissiveIntensity = lv > (k + 0.5) / 3.2 ? 1.6 + night : 0.1; }); break; }
        case 'spire': ud.rotor.rotation.y += dt * (0.4 + (env.wind || 0) * 7) * (m.on ? 1 : 0); break;
        case 'shroud': {
          if (m.active && Math.random() < dt * 10 * (this.quality === 'low' ? 0.4 : 1)) {
            const a = Math.random() * Math.PI, p = o.g.localToWorld(new THREE.Vector3(Math.cos(a) * 0.5, 0.05 + Math.sin(a) * 0.5, 0));
            this.fx.spawn(p.x, p.y, p.z, (Math.random() - 0.5) * 0.8, 0.1, (Math.random() - 0.5) * 0.8, col('#f0f4f0'), 2.4, 0.5, -0.02, 0.8, 0.22);
          }
          break;
        }
        case 'hive': break;
        case 'scrubber': {
          if (m.active && Math.random() < dt * 3) { const p = o.g.position; this.glow.spawn(p.x + (Math.random() - 0.5) * 1.6, p.y + 0.05, p.z + (Math.random() - 0.5) * 1.6, 0, 0.25, 0, col('#b58cf0'), 1.4, 0.07, 0, 0, 0.7); }
          break;
        }
      }
    }
  }

  updateStructs() {
    const cells = this.sim.s.cells;
    for (const [i, o] of this.structObjs) {
      const st = cells[i].struct;
      if (!st) { this.removeStruct(i); continue; }
      this.applyStructProgress(o, st.b);
    }
    // structs created by load or other code paths
    for (const c of cells) if (c.struct && !this.structObjs.has(c.i)) this.addStruct(c, false);
  }

  // ---------------------------------------------------------------- fauna agents
  groundAt(x, z) { const [q, r] = xzToAxial(x, z); const c = this.sim.cellAt(q, r); return c ? c.h : 0; }
  pickCell(filter) {
    const cells = this.sim.s.cells, R = this.sim.s.radius, out = [];
    for (const c of cells) if (c.ring <= R && filter(c)) out.push(c);
    return out.length ? out[Math.floor(Math.random() * out.length)] : null;
  }
  agentTarget(id, a) {
    const s = this.sim.s;
    let c = null;
    const food = (c) => c.plant && (c.plant.type === 'grass' || c.plant.type === 'clover');
    if (id === 'hare') c = this.pickCell((x) => food(x) || (x.struct && x.struct.type === 'shell'));
    else if (id === 'fox') { const hs = this.agents.hare; if (hs.length && Math.random() < 0.5) { const h = hs[Math.floor(Math.random() * hs.length)]; return h.g.position.clone(); } c = this.pickCell((x) => food(x)); }
    else if (id === 'deer') c = this.pickCell((x) => food(x) && x.noise < 0.35);
    else if (id === 'frog') c = this.pickCell((x) => x.base === 'pond' || (x.plant && x.plant.type === 'reed'));
    else if (id === 'bird') c = this.pickCell((x) => (x.struct && x.struct.b >= 1 && (x.struct.type === 'lattice' || x.struct.type === 'tower')) || (x.plant && x.plant.type === 'birch' && x.plant.g > 0.4));
    else if (id === 'bee') c = this.pickCell((x) => x.plant && (x.plant.type === 'flower' || x.plant.type === 'clover'));
    else if (id === 'moth') { const ms = s.machines.filter((m) => m.on); if (ms.length) c = s.cells[ms[Math.floor(Math.random() * ms.length)].cell]; }
    if (!c) c = this.pickCell((x) => x.base !== 'pond' || id === 'frog');
    if (!c) return a.g.position.clone();
    const v = new THREE.Vector3(c.x + (Math.random() - 0.5) * 1.0, c.h, c.z + (Math.random() - 0.5) * 1.0);
    if (id === 'bird') {
      if (c.struct && c.struct.type === 'tower') v.y = c.h + 2.0 + Math.random() * 0.4;
      else if (c.plant && c.plant.type === 'birch') v.y = c.h + 1.6 * c.plant.g + 0.2;
      else v.y = c.h + 0.6;
      v.x = c.x + (Math.random() - 0.5) * 0.4; v.z = c.z + (Math.random() - 0.5) * 0.4;
    }
    if (id === 'bee' || id === 'moth') v.y = c.h + 0.4 + Math.random() * 0.5;
    return v;
  }
  updateFauna(dt, env) {
    const s = this.sim.s;
    for (const id of FAUNA_IDS) {
      const list = this.agents[id];
      let pop = s.fauna[id].pop;
      if (id === 'bee') pop = env.daylight > 0.1 ? Math.min(12, pop) : 0;
      if (id === 'moth') pop = env.night ? pop : 0;
      if (id === 'bird') pop = Math.min(10, pop);
      while (list.filter((a) => !a.leaving).length < pop) {
        const g = faunaModel(id);
        const spawn = this.spawnPoint(id);
        g.position.copy(spawn);
        g.scale.setScalar(0.001);
        this.world.add(g);
        const a = { g, id, t: 0, wait: Math.random() * 2, target: spawn.clone(), sc: 0, leaving: false, phase: Math.random() * 10, speed: { hare: 1.3, fox: 1.0, deer: 0.6, frog: 0.8, bird: 2.4, bee: 1.6, moth: 1.2 }[id] };
        a.target = this.agentTarget(id, a);
        list.push(a);
      }
      let excess = list.filter((a) => !a.leaving).length - pop;
      for (const a of list) { if (excess <= 0) break; if (!a.leaving) { a.leaving = true; excess--; } }
      for (let k = list.length - 1; k >= 0; k--) {
        const a = list[k];
        a.sc += ((a.leaving ? 0 : 1) - a.sc) * Math.min(1, dt * 3);
        const base = { hare: 1.15, fox: 1.1, deer: 1.1, frog: 1.1, bird: 1.2, bee: 1.4, moth: 1.4 }[id];
        a.g.scale.setScalar(Math.max(0.001, a.sc * base));
        if (a.leaving && a.sc < 0.02) { this.world.remove(a.g); list.splice(k, 1); continue; }
        this.moveAgent(a, dt);
      }
    }
  }
  spawnPoint(id) {
    const s = this.sim.s;
    if (id === 'bird' || id === 'bee' || id === 'moth') { const a = Math.random() * TAU; return new THREE.Vector3(Math.cos(a) * 14, 4, Math.sin(a) * 14); }
    const edge = this.pickCell((c) => c.ring === s.radius && c.base !== 'pond');
    return edge ? new THREE.Vector3(edge.x, edge.h, edge.z) : new THREE.Vector3();
  }
  moveAgent(a, dt) {
    const g = a.g, id = a.id;
    a.t += dt;
    const to = a.target.clone().sub(g.position);
    const flat = id !== 'bird' && id !== 'bee' && id !== 'moth';
    if (flat) to.y = 0;
    const dist = to.length();
    if (dist < 0.08 || a.t > 18) {
      a.wait -= dt;
      if (id === 'deer' && g.userData.head) g.userData.head.rotation.x = lerp(g.userData.head.rotation.x, 0.9, dt * 2);
      if (id === 'bird' && g.userData.wings) g.userData.wings.forEach((w) => { w.rotation.z = 0; });
      if (a.wait <= 0) { a.target = this.agentTarget(id, a); a.wait = id === 'bird' ? 2 + Math.random() * 5 : id === 'bee' || id === 'moth' ? 0.2 + Math.random() : 1 + Math.random() * 4; a.t = 0; }
    } else {
      if (id === 'deer' && g.userData.head) g.userData.head.rotation.x = lerp(g.userData.head.rotation.x, 0, dt * 2);
      const step = Math.min(dist, a.speed * dt * (id === 'hare' ? (Math.sin(a.t * 9) > -0.2 ? 1.4 : 0.2) : 1));
      to.normalize();
      g.position.addScaledVector(to, step);
      const yaw = Math.atan2(to.x, to.z);
      let dy = yaw - g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      g.rotation.y += dy * Math.min(1, dt * 6);
    }
    if (flat) {
      const gy = this.groundAt(g.position.x, g.position.z);
      let hop = 0;
      if (id === 'hare' && dist > 0.08) hop = Math.abs(Math.sin(a.t * 9)) * 0.14;
      if (id === 'frog' && dist > 0.08) hop = Math.abs(Math.sin(a.t * 7)) * 0.1;
      g.position.y = gy + hop + (id === 'frog' && this.sim.cellAt(...xzToAxial(g.position.x, g.position.z))?.base === 'pond' ? 0.04 : 0);
    } else {
      if (id === 'bird' && dist > 0.08) {
        g.position.y += Math.sin(Math.PI * Math.min(1, a.t / 2)) * dt * 0.8;
        if (g.userData.wings) g.userData.wings.forEach((w) => { w.rotation.z = Math.sin(this.time * 22 + a.phase) * 0.7 * w.userData.s; });
      }
      if (id === 'bee' || id === 'moth') g.position.y += Math.sin(this.time * 6 + a.phase) * dt * 0.4;
    }
  }

  updatePrecip(dt, env) {
    const rainI = env.snow ? 0 : Math.min(1, env.rain || 0);
    const snowI = env.snow ? 1 : 0;
    const t = this.ctl.target;
    const N = this.quality === 'low' ? this.rainN / 3 : this.rainN;
    this.rain.visible = rainI > 0.04;
    if (this.rain.visible) {
      const pos = this.rain.geometry.attributes.position.array, S = this.rainSeed;
      const n = Math.floor(N * rainI);
      const wind = (env.wind || 0) * 2.5;
      for (let k = 0; k < this.rainN; k++) {
        if (k >= n) { pos[k * 6 + 1] = -100; pos[k * 6 + 4] = -100; continue; }
        S[k * 3 + 1] -= dt * 16;
        if (S[k * 3 + 1] < -1) { S[k * 3 + 1] += 17; S[k * 3] = (Math.random() - 0.5) * 40; S[k * 3 + 2] = (Math.random() - 0.5) * 40; }
        const x = t.x + S[k * 3], y = S[k * 3 + 1], z = t.z + S[k * 3 + 2];
        pos[k * 6] = x; pos[k * 6 + 1] = y; pos[k * 6 + 2] = z;
        pos[k * 6 + 3] = x - wind * 0.06; pos[k * 6 + 4] = y + 0.45; pos[k * 6 + 5] = z;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      this.rain.material.opacity = 0.18 + rainI * 0.2;
    }
    this.snow.visible = snowI > 0;
    if (this.snow.visible) {
      const pos = this.snow.geometry.attributes.position.array, S = this.rainSeed;
      for (let k = 0; k < N; k++) {
        S[k * 3 + 1] -= dt * 1.2;
        if (S[k * 3 + 1] < -1) { S[k * 3 + 1] += 17; }
        pos[k * 3] = t.x + S[k * 3] + Math.sin(this.time * 0.7 + k) * 0.4;
        pos[k * 3 + 1] = S[k * 3 + 1];
        pos[k * 3 + 2] = t.z + S[k * 3 + 2] + Math.cos(this.time * 0.5 + k * 1.3) * 0.4;
      }
      this.snow.geometry.setDrawRange(0, N);
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- thumbnails for the UI
  makeThumbs(ids) {
    const size = 112;
    const tr = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    tr.setSize(size, size, false);
    tr.setPixelRatio(1);
    tr.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#e6efe0', '#2b2a20', 1.6));
    const dl = new THREE.DirectionalLight('#fff3dc', 2.4); dl.position.set(3, 5, 4); scene.add(dl);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    const out = {};
    for (const id of ids) {
      const g = this.thumbObject(id);
      if (!g) continue;
      scene.add(g);
      const box = new THREE.Box3().setFromObject(g);
      const ctr = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
      const r = Math.max(sz.x, sz.y, sz.z) * 0.62 + 0.05;
      cam.position.set(ctr.x + r * 1.9, ctr.y + r * 1.25, ctr.z + r * 2.3);
      cam.lookAt(ctr);
      tr.render(scene, cam);
      out[id] = tr.domElement.toDataURL('image/png');
      scene.remove(g);
    }
    tr.dispose();
    tr.forceContextLoss();
    return out;
  }
  thumbObject(id) {
    const def = ITEMS[id];
    if (def && def.cat === 'machine') return machineModel(id);
    if (def && (def.cat === 'struct' || def.cat === 'arch')) {
      const { geo, hg, skin } = secretionGeo(id, 3, id === 'gutter' ? [0, Math.PI] : []);
      const g = new THREE.Group();
      const dark = DARK_STRUCT.includes(id);
      g.add(new THREE.Mesh(geo, dark ? M.resinDark : M.resin), new THREE.LineSegments(hg, dark ? M.hairDark : M.hairLight));
      if (skin) g.add(new THREE.Mesh(skin, M.film));
      return g;
    }
    if (def && (def.cat === 'life')) return this.plantThumb(id);
    if (FAUNA_IDS.includes(id)) return faunaModel(id);
    if (id === 'pond') {
      const g = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1, 0.3, 6), new THREE.MeshStandardMaterial({ color: '#4a3a2a' }));
      t.position.y = -0.15; g.add(t);
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.8, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6), new THREE.MeshStandardMaterial({ color: '#3f6f66', roughness: 0.1, metalness: 0.3 }));
      w.position.y = 0.01; g.add(w);
      return g;
    }
    return null;
  }
  plantThumb(id) {
    const g = new THREE.Group();
    const G = PV.geos;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.18, 6), new THREE.MeshStandardMaterial({ color: id === 'lichen' ? '#7c7b74' : '#4a3a2a', roughness: 1 }));
    base.position.y = -0.09; g.add(base);
    const R = mulberry(id.length * 13);
    const mesh = (geo, color, x, y, z, rx, ry, rz, sx, sy, sz) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide, flatShading: true })); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); g.add(m); };
    const rp = () => { const a = R() * TAU, r = Math.sqrt(R()) * 0.65; return [Math.cos(a) * r, Math.sin(a) * r]; };
    if (id === 'moss') for (let k = 0; k < 9; k++) { const [x, z] = rp(); const s = 0.8 + R() * 0.5; mesh(G.blob, R() > 0.5 ? '#6d8b38' : '#89a84a', x, 0.01, z, 0, 0, 0, s, s * 0.4, s); }
    if (id === 'clover') { for (let k = 0; k < 14; k++) { const [x, z] = rp(); mesh(G.leaf, '#4f8a3c', x, 0.05, z, R(), R() * 6, 0, 1, 0.45, 1); } for (let k = 0; k < 3; k++) { const [x, z] = rp(); mesh(G.dot, '#efe9f0', x, 0.11, z, 0, 0, 0, 1, 1, 1); } }
    if (id === 'fern') for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; mesh(G.frond, '#3f7d3a', Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08, 0, -a + Math.PI / 2, 0, 1, 1, 1); }
    if (id === 'flower') { const pal = ['#c27bd6', '#e9c84b', '#f2efe6', '#d9634e']; for (let k = 0; k < 8; k++) { const [x, z] = rp(); const h = 0.8 + R() * 0.5; mesh(G.stem, '#5e8a3e', x, 0, z, 0, 0, 0, 1, h, 1); mesh(G.head, pal[k % 4], x, 0.42 * h, z, 0, 0, 0, 1.1, 0.8, 1.1); } }
    if (id === 'reed') for (let k = 0; k < 10; k++) { const [x, z] = rp(); const h = 0.7 + R() * 0.5; mesh(G.reed, '#8fa055', x, 0, z, 0, 0, 0, 1, h, 1); if (k < 4) mesh(G.cattail, '#5a3d22', x, 0.95 * h * 0.86, z, 0, 0, 0, 1, 1, 1); }
    if (id === 'lichen') for (let k = 0; k < 12; k++) { const [x, z] = rp(); const s = 0.9 + R() * 0.8; mesh(G.crust, ['#b5c290', '#d2a24a', '#8ea48a'][k % 3], x, 0.01, z, 0, 0, 0, s, 1, s); }
    if (id === 'birch') { mesh(G.trunk, '#e7e3d8', 0, 0, 0, 0, 0, 0, 1, 1, 1); for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; mesh(G.crown, k % 2 ? '#8cb04a' : '#a2c25a', Math.cos(a) * 0.28, 1.5 + R() * 0.4, Math.sin(a) * 0.28, 0, 0, 0, 0.9, 0.85, 0.9); } }
    return g;
  }
}
