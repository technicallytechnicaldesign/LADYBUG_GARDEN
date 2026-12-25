// The garden: sky, hills, grass, trees, clouds, flowers, butterflies and bees.
import * as THREE from './vendor/three.module.js';
import { gardenMat, U } from './materials.js';
import { mergeColored, rng, M, glowTexture, easeOutBack } from './util.js';

// Each flower colour carries its spoken word in Danish and English.
export const FLOWER_COLOURS = {
  pink:   { da: 'lyserød', en: 'pink',   swatch: '#ff8cc6', petal: '#ff9ccc', tip: '#ffd6ea', deep: '#ff4f9e', center: '#ffd23f' },
  white:  { da: 'hvid',    en: 'white',  swatch: '#ffffff', petal: '#ffffff', tip: '#ffffff', deep: '#f1e4f4', center: '#ffc93c' },
  yellow: { da: 'gul',     en: 'yellow', swatch: '#ffd93b', petal: '#ffe14d', tip: '#fff4b0', deep: '#ffb81f', center: '#e8841a' },
  purple: { da: 'lilla',   en: 'purple', swatch: '#b48cff', petal: '#bb8fff', tip: '#e6d6ff', deep: '#8452e6', center: '#ffd23f' },
  orange: { da: 'orange',  en: 'orange', swatch: '#ff9a40', petal: '#ffa04d', tip: '#ffd3a6', deep: '#ff751f', center: '#ffd23f' },
  red:    { da: 'rød',     en: 'red',    swatch: '#ff4d5a', petal: '#ff5a64', tip: '#ffa3a8', deep: '#dc2840', center: '#ffd23f' },
  gold:   { da: 'guld',    en: 'gold',   swatch: '#ffc21f', petal: '#ffc93d', tip: '#fff1b0', deep: '#e39200', center: '#fff0a0' },
  sunflower: { da: 'solsikke', en: 'sunflower', swatch: '#ffcf1f', petal: '#ffcf1f', tip: '#ffe66b', deep: '#f0a000', center: '#6b3c1c', icon: '\u{1F33B}' },
  blue:   { da: 'blå',     en: 'blue',   swatch: '#73a9ff', petal: '#80b4ff', tip: '#cfe2ff', deep: '#4c80ee', center: '#ffd23f' },
};
// Pink turns up most.
const COLOUR_BAG = ['pink', 'pink', 'pink', 'pink', 'white', 'yellow', 'purple', 'orange', 'red', 'blue'];

// A little pond with a frog, tucked away from the start.
export const POND = { x: 13, z: -14, r: 3 };
function naturalHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = 0.5 * Math.sin(x * 0.09) * Math.cos(z * 0.08) + 0.35 * Math.sin((x + z) * 0.045 + 1.3);
  const t = THREE.MathUtils.smoothstep(r, 48, 115);
  h += t * t * 18;
  return h;
}
POND.level = naturalHeight(POND.x, POND.z) - 0.25;
export function groundHeight(x, z) {
  const d = Math.hypot(x - POND.x, z - POND.z);
  return naturalHeight(x, z) - 0.7 * (1 - THREE.MathUtils.smoothstep(d, 1.5, 4.5));
}
// Keep grass and mushrooms out of the water.
function besidePond(x, z, gap = 3.7) {
  const dx = x - POND.x, dz = z - POND.z, d = Math.hypot(dx, dz);
  if (d >= gap) return [x, z];
  const k = gap / Math.max(d, 1e-3);
  return [POND.x + dx * k, POND.z + dz * k];
}

// ---------- petal geometry (shared) ----------
// A petal is a squashed sphere pointing along +z; `point` narrows the tip, `cup` curls it upward.
function makePetalGeo(point, cup) {
  const g = new THREE.SphereGeometry(1, 9, 7);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    x *= 1 - point * Math.max(0, z);
    y += cup * z * z;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
const DAISY_PETAL = makePetalGeo(0.25, 0.06);
const DAHLIA_PETAL = makePetalGeo(0.55, 0.45);
const UNIT_SPHERE = new THREE.SphereGeometry(1, 16, 10);

const _c = new THREE.Color();
function gradient(a, b, c) {
  const A = new THREE.Color(a), B = new THREE.Color(b), C = new THREE.Color(c);
  // local z runs -1 (base) to 1 (tip)
  return (v) => {
    const t = (v.z + 1) / 2;
    return t < 0.5 ? _c.copy(A).lerp(B, t * 2) : _c.copy(B).lerp(C, (t - 0.5) * 2);
  };
}

function daisyHead(col, rnd) {
  const parts = [];
  const n = 16 + Math.floor(rnd() * 5);
  for (let layer = 0; layer < 2; layer++) {
    const len = layer ? 0.42 : 0.55;
    const tilt = layer ? 0.32 : 0.14;
    for (let i = 0; i < n; i++) {
      const a = ((i + layer * 0.5) / n) * Math.PI * 2 + (rnd() - 0.5) * 0.08;
      const m = new THREE.Matrix4()
        .multiply(M(0, layer * 0.03, 0, 0, a, 0))
        .multiply(M(0, 0, 0, -tilt, 0, 0))
        .multiply(M(0, 0, 0.2 + len, 0, 0, 0, 0.12, 0.035, len));
      parts.push({ geo: DAISY_PETAL, matrix: m, color: gradient(col.deep, col.petal, col.tip) });
    }
  }
  const cc = new THREE.Color(col.center), dark = new THREE.Color(col.center).multiplyScalar(0.7);
  parts.push({
    geo: UNIT_SPHERE, matrix: M(0, 0.05, 0, 0, 0, 0, 0.3, 0.17, 0.3),
    color: (v) => _c.copy(cc).lerp(dark, 0.5 + 0.5 * Math.sin(v.x * 23) * Math.sin(v.z * 23)),
  });
  return { geo: mergeColored(parts), land: new THREE.Vector3(0, 0.22, 0) };
}

function dahliaHead(col, rnd) {
  const parts = [];
  const rings = 6;
  const deep = new THREE.Color(col.deep), mid = new THREE.Color(col.petal), tip = new THREE.Color(col.tip);
  for (let r = 0; r < rings; r++) {
    const f = r / (rings - 1); // 0 outer, 1 inner
    const count = Math.round(15 - f * 7);
    const len = 0.5 - f * 0.3;
    const r0 = 0.08 + (1 - f) * 0.22;
    const tilt = 0.1 + f * 1.15;
    const base = deep.clone().lerp(mid, f * 0.6);
    const top = mid.clone().lerp(tip, 0.3 + f * 0.5);
    for (let i = 0; i < count; i++) {
      const a = ((i + (r % 2) * 0.5) / count) * Math.PI * 2 + (rnd() - 0.5) * 0.1;
      const m = new THREE.Matrix4()
        .multiply(M(0, f * 0.12, 0, 0, a, 0))
        .multiply(M(0, 0, 0, -tilt, 0, 0))
        .multiply(M(0, 0, r0 + len, 0, 0, 0, 0.13 - f * 0.03, 0.05, len));
      parts.push({ geo: DAHLIA_PETAL, matrix: m, color: gradient(base, top, tip) });
    }
  }
  parts.push({ geo: UNIT_SPHERE, matrix: M(0, 0.2, 0, 0, 0, 0, 0.12, 0.1, 0.12), color: tip });
  return { geo: mergeColored(parts), land: new THREE.Vector3(0, 0.56, 0) };
}

// Sunflower: two rings of long golden petals round a big seedy middle.
function sunflowerHead(col, rnd) {
  const parts = [];
  for (let layer = 0; layer < 2; layer++) {
    const n = 22, len = layer ? 0.5 : 0.62, tilt = layer ? 0.24 : 0.08;
    for (let i = 0; i < n; i++) {
      const a = ((i + layer * 0.5) / n) * Math.PI * 2 + (rnd() - 0.5) * 0.06;
      const m = new THREE.Matrix4()
        .multiply(M(0, layer * 0.02, 0, 0, a, 0))
        .multiply(M(0, 0, 0, -tilt, 0, 0))
        .multiply(M(0, 0, 0.4 + len * 0.9, 0, 0, 0, 0.11, 0.03, len));
      parts.push({ geo: DAISY_PETAL, matrix: m, color: gradient(col.deep, col.petal, col.tip) });
    }
  }
  const dark = new THREE.Color('#4a2a12'), light = new THREE.Color('#8a5626');
  parts.push({
    geo: UNIT_SPHERE, matrix: M(0, 0.04, 0, 0, 0, 0, 0.5, 0.12, 0.5),
    color: (v) => {
      const r = Math.hypot(v.x, v.z);
      return _c.copy(dark).lerp(light, 0.5 + 0.5 * Math.sin(Math.atan2(v.z, v.x) * 13 + r * 22) * Math.sin(r * 9));
    },
  });
  return { geo: mergeColored(parts), land: new THREE.Vector3(0, 0.15, 0) };
}

const PETAL = { trans: 1.0, self: 0.2, glow: 0.5 }; // sun shines through; at night they glow a little
const flowerMat = gardenMat({ side: THREE.DoubleSide }, PETAL);
const goldMat = gardenMat({ side: THREE.DoubleSide, emissive: '#ffb000', emissiveIntensity: 0.3 }, PETAL);
const greenMat = gardenMat({}, { trans: 0.35, self: 0.08, glow: 0.12 });
const GLOW = glowTexture();

export function randomSpec(rnd) {
  if (rnd() < 0.14) return { type: 'sunflower', colour: 'sunflower', seed: Math.floor(rnd() * 1e9) };
  return {
    type: rnd() < 0.5 ? 'daisy' : 'dahlia',
    colour: COLOUR_BAG[Math.floor(rnd() * COLOUR_BAG.length)],
    seed: Math.floor(rnd() * 1e9),
  };
}

export class Flower {
  constructor(x, z, spec, rnd, giant = false) {
    this.giant = giant;
    this.group = new THREE.Group();
    this.base = new THREE.Vector3(x, groundHeight(x, z) - 0.05, z);
    this.group.position.copy(this.base);
    this.stemH = giant ? 3.6 : 1.9 + rnd() * 1.7;
    this.size = giant ? 3.6 : 1.4 + rnd() * 0.45;
    this.phase = rnd() * Math.PI * 2;
    const bx = (rnd() - 0.5) * 0.7, bz = (rnd() - 0.5) * 0.7;
    const h = this.stemH;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(bx * 0.2, h * 0.35, bz * 0.2),
      new THREE.Vector3(bx, h * 0.72, bz),
      new THREE.Vector3(bx * 0.85, h, bz * 0.85),
    ]);
    const stem = new THREE.TubeGeometry(curve, 14, giant ? 0.17 : 0.065, 7, false);
    const green = new THREE.Color('#4fae4a'), leafG = new THREE.Color('#62c457');
    const parts = [{ geo: stem, matrix: new THREE.Matrix4(), color: green }];
    for (let i = 0; i < 2; i++) {
      const p = curve.getPoint(0.2 + i * 0.2);
      const a = rnd() * Math.PI * 2;
      parts.push({
        geo: UNIT_SPHERE,
        matrix: new THREE.Matrix4().multiply(M(p.x, p.y, p.z, 0, a, 0)).multiply(M(0.33, 0.06, 0, 0, 0, 0.35, 0.36, 0.035, 0.13)),
        color: leafG,
      });
    }
    this.stem = new THREE.Mesh(mergeColored(parts), greenMat);
    this.stem.castShadow = true;
    stem.dispose();
    this.group.add(this.stem);

    this.headPivot = new THREE.Group();
    this.headPivot.position.copy(curve.getPoint(1));
    this.headPivot.rotation.set((rnd() - 0.5) * (giant ? 0.1 : 0.4), rnd() * 6.28, (rnd() - 0.5) * (giant ? 0.1 : 0.4));
    this.group.add(this.headPivot);

    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: GLOW, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4,
    }));
    this.glow.scale.setScalar(3.4 * this.size);
    this.glow.position.y = 0.1;
    this.headPivot.add(this.glow);

    this.head = null;
    this.visited = false;
    this.pop = 1e9;   // time since bloom
    this.spin = 0;
    this.grow = null; // regrow animation state
    this.growScale = 1;
    this.setSpec(spec);
  }

  setSpec(spec) {
    if (this.head) { this.head.geometry.dispose(); this.headPivot.remove(this.head); }
    const rnd = rng(spec.seed);
    if (this.giant) spec = { ...spec, type: 'daisy', colour: spec.colour === 'sunflower' ? 'pink' : spec.colour }; // flat enough to sit on
    this.spec = spec;
    this.colour = FLOWER_COLOURS[spec.colour];
    const build = spec.type === 'daisy' ? daisyHead : spec.type === 'sunflower' ? sunflowerHead : dahliaHead;
    const built = build(this.colour, rnd);
    this.typeScale = spec.type === 'sunflower' ? 1.25 : 1; // sunflowers are big
    this.head = new THREE.Mesh(built.geo, spec.colour === 'gold' ? goldMat : flowerMat);
    this.head.castShadow = true;
    this.landLocal = built.land;
    this.headPivot.add(this.head);
    this.glow.material.color.set(this.colour.swatch).lerp(new THREE.Color('#ffffff'), 0.5);
  }

  // Where the ladybug sits, in world space.
  landPoint(out) {
    out.copy(this.landLocal).multiplyScalar(this.headScale || this.size);
    out.applyEuler(this.headPivot.rotation);
    out.add(this.headPivot.position);
    out.multiply(this.group.scale);
    out.applyEuler(this.group.rotation);
    return out.add(this.group.position);
  }

  bloom() { this.pop = 0; this.spin = 2.5; }

  regrow(spec, delay) { this.grow = { t: -delay, spec, swapped: false }; }

  update(t, dt, dance, halo = 1) {
    this.group.rotation.z = Math.sin(t * 0.7 + this.phase) * (0.03 + dance * 0.14);
    this.group.rotation.x = Math.cos(t * 0.53 + this.phase) * (0.02 + dance * 0.1);

    if (this.grow) {
      const g = this.grow;
      g.t += dt;
      if (g.t < 0) { /* waiting */ }
      else if (g.t < 0.6) this.growScale = Math.max(0.001, 1 - g.t / 0.6);
      else {
        if (!g.swapped) { this.setSpec(g.spec); this.visited = false; g.swapped = true; }
        const k = Math.min(1, (g.t - 0.6) / 1.0);
        this.growScale = Math.max(0.001, easeOutBack(k));
        if (k >= 1) { this.grow = null; this.growScale = 1; }
      }
      this.group.scale.set(1, this.growScale, 1).multiplyScalar(Math.max(0.3, this.growScale));
    }

    this.pop += dt;
    const popScale = 1 + 0.4 * Math.exp(-3.5 * this.pop) * Math.sin(this.pop * 13);
    const danceScale = 1 + dance * 0.12 * Math.sin(t * 7 + this.phase);
    this.headScale = this.size * (this.typeScale || 1) * popScale * danceScale * (this.visited ? 1.1 : 1);
    this.head.scale.setScalar(this.headScale);
    this.spin *= Math.exp(-2.2 * dt);
    this.head.rotation.y += this.spin * dt;

    this.glow.visible = !this.visited;
    this.glow.material.opacity = halo * (0.32 + 0.2 * Math.sin(t * 2.4 + this.phase));
  }
}

// ---------- the rest of the garden ----------
function makeSky() {
  const g = new THREE.SphereGeometry(450, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color('#6fbfff') },
      mid: { value: new THREE.Color('#bfe5ff') },
      horizon: { value: new THREE.Color('#ffe2f0') },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP;
      void main(){ float h = vP.y;
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.16, h));
        c = mix(c, top, smoothstep(0.12, 0.7, h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(g, m);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}

// One soft patchwork of greens, shared by the ground and the grass so they melt together.
const GREENS = ['#93d85f', '#63bd55', '#b5e06c'].map((h) => new THREE.Color(h));
function meadowColour(x, z, out) {
  const n = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.19);
  const m = 0.5 + 0.5 * Math.sin(x * 0.07 - z * 0.11 + 2);
  return out.copy(GREENS[0]).lerp(GREENS[1], n * 0.8).lerp(GREENS[2], m * m * 0.45);
}

function makeGround() {
  const geo = new THREE.PlaneGeometry(300, 300, 150, 150);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const cols = new Float32Array(p.count * 3);
  const far = new THREE.Color('#a4dba0'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, groundHeight(x, z));
    meadowColour(x, z, c).multiplyScalar(0.86).lerp(far, THREE.MathUtils.smoothstep(Math.hypot(x, z), 60, 140) * 0.5);
    c.toArray(cols, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, gardenMat({}, { self: 0.04, snow: 1 }));
  m.receiveShadow = true;
  return m;
}

// Tufts of curved blades, dark at the root and light at the tip, that lean in the wind.
export const GRASS_COUNT = 11000;
function makeGrass(rnd) {
  const pos = [], col = [], nor = [];
  const root = 0.62, tip = 1.22;
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + rnd(), h = 0.34 + rnd() * 0.3, w = 0.035 + rnd() * 0.015, lean = 0.1 + rnd() * 0.16;
    const bx = Math.cos(a) * 0.09 * (0.5 + rnd()), bz = Math.sin(a) * 0.09 * (0.5 + rnd());
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz * w, sz = dx * w; // lean direction, blade width
    const at = (k, side) => [bx + dx * lean * k * k + sx * side * (1 - k * 0.45), h * k, bz + dz * lean * k * k + sz * side * (1 - k * 0.45)];
    const A = at(0, -1), B = at(0, 1), Cc = at(0.55, 1), D = at(0.55, -1), T = [bx + dx * lean, h, bz + dz * lean];
    const mid = root + (tip - root) * 0.55;
    for (const [v, s] of [[A, root], [B, root], [Cc, mid], [A, root], [Cc, mid], [D, mid], [D, mid], [Cc, mid], [T, tip]]) {
      pos.push(...v); col.push(s, s, s * 0.95); nor.push(0, 1, 0); // lit like the ground it grows from
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // DoubleSide would flip the upward normal on the backs of blades, so draw both faces by hand
  const flip = geo.clone(), fp = flip.attributes.position;
  const both = new Float32Array(pos.length * 2); both.set(pos);
  for (let i = 0; i < fp.count; i += 3) for (let k = 0; k < 3; k++) { const s = [0, 2, 1][k]; both.set([fp.getX(i + s), fp.getY(i + s), fp.getZ(i + s)], pos.length + (i + k) * 3); }
  const colB = new Float32Array(col.length * 2); colB.set(col);
  for (let i = 0; i < fp.count; i += 3) for (let k = 0; k < 3; k++) { const s = i + [0, 2, 1][k]; colB.set(col.slice(s * 3, s * 3 + 3), col.length + (i + k) * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(both, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colB, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([...nor, ...nor], 3));

  const mesh = new THREE.InstancedMesh(geo, gardenMat({}, { sway: 0.16, self: 0.04, snow: 0.8 }), GRASS_COUNT);
  const c = new THREE.Color();
  for (let i = 0; i < GRASS_COUNT; i++) {
    const r = Math.pow(rnd(), 0.62) * 58, a = rnd() * Math.PI * 2; // thickest where she plays
    const [x, z] = besidePond(Math.cos(a) * r, Math.sin(a) * r, 3.9);
    const s = 0.75 + rnd() * 0.75;
    mesh.setMatrixAt(i, M(x, groundHeight(x, z) - 0.03, z, 0, rnd() * 6.28, 0, s * 1.25, s, s * 1.25));
    mesh.setColorAt(i, meadowColour(x, z, c).multiplyScalar(0.92 + rnd() * 0.2));
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function makeTinyFlowers(rnd) {
  const parts = [], leaf = new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), bead = new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push({ geo: leaf, matrix: new THREE.Matrix4().multiply(M(0, 0, 0, 0, a, 0)).multiply(M(0, 0.01, 0.12, -0.18, 0, 0, 0.065, 1, 0.1)), color: new THREE.Color('#ffffff') });
  }
  parts.push({ geo: bead, matrix: M(0, 0.01, 0, 0, 0, 0, 0.06, 0.04, 0.06), color: new THREE.Color('#ffd23f') });
  const geo = mergeColored(parts);
  const n = 900;
  const mesh = new THREE.InstancedMesh(geo, gardenMat({ side: THREE.DoubleSide }, { self: 0.12, glow: 0.2 }), n);
  const tints = ['#ffffff', '#ffffff', '#ffc2e0', '#ff9ccc', '#fff2a8', '#e3d4ff'].map((h) => new THREE.Color(h));
  for (let i = 0; i < n; i++) {
    const r = 3 + Math.sqrt(rnd()) * 55, a = rnd() * Math.PI * 2;
    const [x, z] = besidePond(Math.cos(a) * r, Math.sin(a) * r);
    const s = 0.9 + rnd() * 1.2;
    mesh.setMatrixAt(i, M(x, groundHeight(x, z) + 0.2 + rnd() * 0.16, z, (rnd() - 0.5) * 0.3, rnd() * 6, 0, s));
    mesh.setColorAt(i, tints[Math.floor(rnd() * tints.length)]);
  }
  return mesh;
}

// Round leafy crowns built from many soft lumps; every third tree is a pink cherry.
const LEAF = (() => {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.09 * Math.sin(v.x * 6 + v.y * 3) * Math.sin(v.y * 7 + 1) + 0.07 * Math.sin(v.z * 8 + v.x * 4);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  return g;
})();
function makeTrees(rnd) {
  const trunks = [], crowns = [];
  const trunk = new THREE.CylinderGeometry(0.38, 0.75, 5, 8);
  const brown = new THREE.Color('#a5744f'), dark = new THREE.Color('#7d5238');
  const greens = [['#4f9f4c', '#a6dc6e'], ['#3f9350', '#8fd272'], ['#5fae4d', '#c0e57c'], ['#4aa062', '#9adf90']];
  const pinks = [['#e86fa6', '#ffd0e4'], ['#f58ab8', '#ffe3ef']];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    const r = 56 + rnd() * 28;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = groundHeight(x, z);
    const s = 0.9 + rnd() * 0.7;
    trunks.push({ geo: trunk, matrix: M(x, y + 2.3 * s, z, 0, rnd() * 6, (rnd() - 0.5) * 0.1, s), color: (v) => _c.copy(dark).lerp(brown, v.y / 5 + 0.5) });
    const set = i % 3 === 1 ? pinks : greens;
    const [lo, hi] = set[Math.floor(rnd() * set.length)].map((h) => new THREE.Color(h));
    const cy = 7 * s, R = 2.9 * s, n = 9;
    for (let k = 0; k < n; k++) {
      // lumps spread evenly round a flattened ball, plus one in the middle
      const u = k === 0 ? 0 : 1 - (2 * (k - 0.5)) / (n - 1), q = Math.sqrt(Math.max(0, 1 - u * u)), th = k * 2.4 + i;
      const ox = k ? Math.cos(th) * q * R * 0.8 : 0, oy = k ? u * R * 0.66 : 0, oz = k ? Math.sin(th) * q * R * 0.8 : 0;
      const cr = (k ? 1.5 + rnd() * 0.55 : 2.6) * s;
      crowns.push({
        geo: LEAF, matrix: M(x + ox, y + cy + oy, z + oz, rnd() * 6, rnd() * 6, 0, cr),
        color: lo.clone().lerp(hi, THREE.MathUtils.clamp(0.5 + (oy / R) * 0.75 + (rnd() - 0.5) * 0.2, 0, 1)),
      });
    }
  }
  trunk.dispose();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(mergeColored(trunks), gardenMat({}, { self: 0.05, snow: 0.3 })));
  g.add(new THREE.Mesh(mergeColored(crowns), gardenMat({}, { trans: 0.45, self: 0.06, snow: 0.95, leafy: true })));
  return g;
}

// Soft dark patches that sit things on the ground.
function makeContactShadows(list) {
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: GLOW, color: '#1f4a35', transparent: true, opacity: 0.55, depthWrite: false }), list.length);
  list.forEach(([x, z, r], i) => mesh.setMatrixAt(i, M(x, groundHeight(x, z) + 0.05, z, 0, 0, 0, r, 1, r)));
  mesh.frustumCulled = false;
  return mesh;
}

function makeMushrooms(rnd) {
  const parts = [];
  const stem = new THREE.CylinderGeometry(0.12, 0.16, 0.5, 8);
  const cap = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const capCols = ['#ff5a7a', '#ff6fb1', '#ff4d5a'].map((h) => new THREE.Color(h));
  const white = new THREE.Color('#fff8f0');
  for (let i = 0; i < 14; i++) {
    const r = 6 + rnd() * 40, a = rnd() * Math.PI * 2;
    const [x, z] = besidePond(Math.cos(a) * r, Math.sin(a) * r, 4.5);
    const y = groundHeight(x, z);
    const s = 0.7 + rnd() * 0.8;
    parts.push({ geo: stem, matrix: M(x, y + 0.25 * s, z, 0, 0, 0, s), color: white });
    parts.push({ geo: cap, matrix: M(x, y + 0.45 * s, z, 0, 0, 0, 0.42 * s, 0.3 * s, 0.42 * s), color: capCols[i % 3] });
    for (let d = 0; d < 5; d++) {
      const da = rnd() * Math.PI * 2, dr = 0.15 + rnd() * 0.17;
      const dy = Math.sqrt(Math.max(0, 1 - (dr / 0.42) ** 2)) * 0.3;
      parts.push({ geo: UNIT_SPHERE, matrix: M(x + Math.cos(da) * dr * s, y + (0.45 + dy) * s, z + Math.sin(da) * dr * s, 0, 0, 0, 0.05 * s, 0.02 * s, 0.05 * s), color: white });
    }
  }
  stem.dispose(); cap.dispose();
  const m = new THREE.Mesh(mergeColored(parts), gardenMat({}, { self: 0.1, glow: 0.35, snow: 0.8 }));
  m.castShadow = true;
  return m;
}

function makeClouds(rnd) {
  const parts = [];
  const white = new THREE.Color('#ffffff'), under = new THREE.Color('#eaf0ff');
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, r = 50 + rnd() * 110;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 34 + rnd() * 22;
    const n = 4 + Math.floor(rnd() * 4);
    for (let k = 0; k < n; k++) {
      const s = 3 + rnd() * 4;
      parts.push({
        geo: UNIT_SPHERE, matrix: M(x + (k - n / 2) * 3.6 + rnd() * 2, y + rnd() * 2, z + (rnd() - 0.5) * 4, 0, 0, 0, s, s * 0.7, s),
        color: (v) => _c.copy(under).lerp(white, THREE.MathUtils.clamp(v.y + 0.6, 0, 1)),
      });
    }
  }
  // one cloud is a heart, if you look for it
  const pinkish = new THREE.Color('#ffa8d0');
  const hx = -70, hz = 60, hy = 44, face = Math.atan2(-hx, -hz);
  const heartAt = (u) => [16 * Math.sin(u) ** 3, 13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)];
  const pts = [];
  for (let i = 0; i < 26; i++) pts.push([...heartAt((i / 26) * Math.PI * 2), 3.2]);
  for (const [x, y] of [[0, 2], [-6, 5], [6, 5], [0, -5], [-4, -1], [4, -1]]) pts.push([x, y, 4.6]);
  for (const [x, y, r] of pts) {
    const k = 0.58; // heart units to world
    const lx = x * k, ly = y * k;
    parts.push({
      geo: UNIT_SPHERE,
      matrix: M(hx + Math.cos(face) * lx, hy + ly, hz - Math.sin(face) * lx, 0, 0, 0, r, r, r * 0.8),
      color: pinkish,
    });
  }
  const m = new THREE.Mesh(mergeColored(parts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.42, fog: false }));
  return m;
}

// Water that mirrors the sky, with rings from the frog, from rain, and ice in winter.
function makeWater(sky) {
  const rings = Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, -99)); // x, z, start time
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: U.uTime, uIce: U.uSnow, top: sky.top, mid: sky.mid, horizon: sky.horizon,
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uRain: { value: 0 },
      uRings: { value: rings }, uCentre: { value: new THREE.Vector2(POND.x, POND.z) },
    },
    vertexShader: `varying vec3 vP;
      #include <fog_pars_vertex>
      void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; vec4 mvPosition = viewMatrix * vec4(vP, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 top, mid, horizon, uSun, uSunCol, uRings[6]; uniform vec2 uCentre; uniform float uTime, uRain, uIce; varying vec3 vP;
      #include <common>
      #include <fog_pars_fragment>
      vec2 ring(vec2 p, vec2 c, float age, float life, float speed){
        vec2 d = p - c; float r = length(d) + 1e-4;
        float w = (r - age * speed) * 9.0;
        return d / r * cos(w) * exp(-w * w * 0.09) * max(0.0, 1.0 - age / life) * step(0.0, age);
      }
      vec3 skyAt(float h){ vec3 c = mix(horizon, mid, smoothstep(0.0, 0.16, h)); return mix(c, top, smoothstep(0.12, 0.7, h)); }
      void main(){
        vec2 p = vP.xz;
        vec2 n = vec2(sin(p.x * 2.3 + uTime * 1.1) + sin(p.y * 3.7 - uTime * 0.9 + p.x), cos(p.y * 2.6 + uTime) + sin(p.x * 3.1 + p.y * 1.7 - uTime * 1.3)) * 0.022;
        for (int i = 0; i < 6; i++) n += ring(p, uRings[i].xy, uTime - uRings[i].z, 2.6, 1.25) * 0.4;
        if (uRain > 0.01) for (int k = 0; k < 2; k++) {              // little rain rings, two layers of cells
          vec2 q = p * 1.25 + float(k) * 3.7, cell = floor(q);
          float h = rand(cell), life = 0.9, age = mod(uTime + h * 5.0, life + 0.5);
          vec2 c = cell + 0.3 + 0.4 * vec2(rand(cell + 3.1 + floor((uTime + h * 5.0) / 1.4)), rand(cell + 7.7));
          n += ring(q, c, age, life, 0.42) * 0.4 * uRain;
        }
        n *= 1.0 - uIce;
        vec3 N = normalize(vec3(-n.x, 1.0, -n.y)), V = normalize(cameraPosition - vP), R = reflect(-V, N);
        float f = 0.22 + 0.78 * pow(1.0 - saturate(dot(N, V)), 2.5);
        float light = 0.35 + 0.65 * saturate(dot(mid, vec3(0.4)));    // water darkens with the sky
        float edge = smoothstep(1.9, 3.2, length(p - uCentre));
        vec3 deep = mix(vec3(0.05, 0.36, 0.62), vec3(0.22, 0.68, 0.78), edge) * light;
        vec3 c = mix(deep, skyAt(max(0.02, R.y)), f);
        c += uSunCol * pow(saturate(dot(R, uSun)), 260.0) * 1.2;
        vec3 ice = mix(vec3(0.74, 0.87, 0.98), vec3(0.93, 0.97, 1.0), 0.5 + 0.5 * sin(p.x * 1.7 + sin(p.y * 2.9) * 1.4)) * light;
        c = mix(c, mix(ice, skyAt(max(0.02, R.y)), f * 0.4), uIce);
        gl_FragColor = vec4(c, 0.96);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 0.3, 48).rotateX(-Math.PI / 2), mat);
  water.userData.rings = rings;
  return water;
}

function makePond(rnd, sky) {
  const g = new THREE.Group();
  const y = POND.level;
  const water = makeWater(sky);
  g.userData.water = water;
  water.position.set(POND.x, y, POND.z);
  g.add(water);
  const parts = [];
  const stones = ['#c9c2cf', '#b8b0bf', '#ddd6e2'].map((h) => new THREE.Color(h));
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.15;
    const r = POND.r + 0.25 + rnd() * 0.2;
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r;
    const s = 0.3 + rnd() * 0.18;
    parts.push({ geo: UNIT_SPHERE, matrix: M(x, Math.max(groundHeight(x, z), y) + 0.02, z, 0, rnd() * 6, 0, s * 1.3, s * 0.7, s), color: stones[i % 3] });
  }
  // reeds on one side
  const reed = new THREE.Color('#5aa84f'), top = new THREE.Color('#8a5a3c');
  for (let i = 0; i < 7; i++) {
    const a = 2.2 + i * 0.22 + rnd() * 0.1;
    const r = POND.r + 0.7 + rnd() * 0.5;
    const x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r, gy = groundHeight(x, z);
    const h = 1.3 + rnd() * 0.8, lean = (rnd() - 0.5) * 0.2;
    parts.push({ geo: UNIT_SPHERE, matrix: M(x, gy + h / 2, z, lean, 0, lean, 0.04, h / 2, 0.04), color: reed });
    parts.push({ geo: UNIT_SPHERE, matrix: M(x + lean * h * 0.5, gy + h, z - lean * h * 0.5, lean, 0, lean, 0.08, 0.22, 0.08), color: top });
  }
  const rim = new THREE.Mesh(mergeColored(parts), gardenMat({}, { self: 0.05, snow: 0.9 }));
  rim.castShadow = rim.receiveShadow = true;
  g.add(rim);
  // lily pads, where the frog sits
  POND.pads = [[-1.2, 0.5], [1.0, 1.0], [0.4, -1.3], [-0.5, -0.4]].map(([dx, dz]) => new THREE.Vector3(POND.x + dx, y + 0.03, POND.z + dz));
  const padGeo = new THREE.CircleGeometry(0.55, 20, 0.3, Math.PI * 2 - 0.6).rotateX(-Math.PI / 2);
  const padMat = gardenMat({ vertexColors: false, color: '#6fce5c', side: THREE.DoubleSide }, { self: 0.08, snow: 0.5 });
  for (const p of POND.pads) {
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.copy(p);
    pad.rotation.y = rnd() * 6.28;
    g.add(pad);
  }
  // one pink water lily
  const lily = [];
  for (let i = 0; i < 8; i++) {
    lily.push({ geo: DAISY_PETAL, matrix: new THREE.Matrix4().multiply(M(0, 0, 0, 0, (i / 8) * Math.PI * 2, 0)).multiply(M(0, 0, 0.2, -0.5, 0, 0, 0.09, 0.04, 0.2)), color: new THREE.Color('#ffb3d6') });
  }
  lily.push({ geo: UNIT_SPHERE, matrix: M(0, 0.05, 0, 0, 0, 0, 0.08), color: new THREE.Color('#ffd23f') });
  const l = new THREE.Mesh(mergeColored(lily), flowerMat);
  l.position.copy(POND.pads[3]).add(new THREE.Vector3(0.1, 0.02, 0.1));
  g.add(l);
  return g;
}

// Flutter-wing creatures that drift around the garden.
class Butterfly {
  constructor(rnd, colour) {
    this.group = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.25, 0.35, 0.6, 0.35, 0.55, 0.05);
    shape.bezierCurveTo(0.6, -0.2, 0.35, -0.35, 0, -0.05);
    const wg = new THREE.ShapeGeometry(shape, 10);
    wg.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide, emissive: colour, emissiveIntensity: 0.25 });
    this.wings = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      const w = new THREE.Mesh(wg, mat);
      w.scale.set(s, 1, 1);
      pivot.add(w);
      this.group.add(pivot);
      this.wings.push([pivot, s]);
    }
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.3, 4, 6), new THREE.MeshLambertMaterial({ color: '#3a2b40' }));
    body.rotation.x = Math.PI / 2;
    this.group.add(body);
    this.c = new THREE.Vector3((rnd() - 0.5) * 50, 0, (rnd() - 0.5) * 50);
    this.r = 4 + rnd() * 8;
    this.sp = 0.15 + rnd() * 0.15;
    this.ph = rnd() * 10;
    this.h = 2.5 + rnd() * 3;
    this.flap = 9 + rnd() * 4;
    this.prev = new THREE.Vector3();
  }
  update(t) {
    const k = t * this.sp + this.ph;
    const x = this.c.x + Math.sin(k) * this.r + Math.sin(k * 2.3) * 1.5;
    const z = this.c.z + Math.cos(k * 0.8) * this.r;
    const y = groundHeight(x, z) + this.h + Math.sin(k * 3.1) * 0.8 + Math.sin(t * this.flap) * 0.05;
    this.prev.copy(this.group.position);
    this.group.position.set(x, y, z);
    const d = this.group.position.clone().sub(this.prev);
    if (d.lengthSq() > 1e-8) this.group.lookAt(this.group.position.clone().add(d));
    const a = Math.sin(t * this.flap) * 1.0 + 0.2;
    for (const [p, s] of this.wings) p.rotation.z = -s * a;
  }
}

class Bee {
  constructor(rnd) {
    this.group = new THREE.Group();
    const yellow = new THREE.Color('#ffcf2e'), black = new THREE.Color('#2c2433');
    const body = mergeColored([
      { geo: UNIT_SPHERE, matrix: M(0, 0, 0, 0, 0, 0, 0.16, 0.14, 0.22), color: (v) => (Math.sin(v.z * 9) > 0.35 ? black : yellow) },
      { geo: UNIT_SPHERE, matrix: M(0, 0.02, 0.22, 0, 0, 0, 0.1), color: black },
      { geo: UNIT_SPHERE, matrix: M(0.04, 0.05, 0.3, 0, 0, 0, 0.025), color: new THREE.Color('#ffffff') },
      { geo: UNIT_SPHERE, matrix: M(-0.04, 0.05, 0.3, 0, 0, 0, 0.025), color: new THREE.Color('#ffffff') },
    ]);
    this.group.add(new THREE.Mesh(body, new THREE.MeshLambertMaterial({ vertexColors: true })));
    const wg = new THREE.CircleGeometry(0.14, 12);
    wg.rotateX(-Math.PI / 2);
    const wm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    this.wings = [];
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(0, 0.12, 0);
      const w = new THREE.Mesh(wg, wm);
      w.position.x = s * 0.14;
      p.add(w);
      this.group.add(p);
      this.wings.push([p, s]);
    }
    this.c = new THREE.Vector3((rnd() - 0.5) * 30, 0, (rnd() - 0.5) * 30);
    this.r = 3 + rnd() * 5; this.sp = 0.35 + rnd() * 0.2; this.ph = rnd() * 10; this.h = 1.5 + rnd() * 2.5;
    this.prev = new THREE.Vector3();
  }
  update(t) {
    const k = t * this.sp + this.ph;
    const x = this.c.x + Math.sin(k) * this.r + Math.sin(k * 3.7) * 0.6;
    const z = this.c.z + Math.cos(k * 1.3) * this.r;
    const y = groundHeight(x, z) + this.h + Math.sin(k * 5) * 0.4;
    this.prev.copy(this.group.position);
    this.group.position.set(x, y, z);
    const d = this.group.position.clone().sub(this.prev);
    if (d.lengthSq() > 1e-8) this.group.lookAt(this.group.position.clone().add(d));
    for (const [p, s] of this.wings) p.rotation.z = s * Math.sin(t * 60) * 0.6;
  }
}

export class World {
  constructor(scene, seed = 7) {
    this.scene = scene;
    this.rnd = rng(seed);
    const rnd = this.rnd;
    this.horizon = new THREE.Color('#ffe2f0');
    scene.background = this.horizon;
    scene.fog = new THREE.Fog(this.horizon, 35, 130);

    this.hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.6);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffffff', 1.6);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -16; cam.right = cam.top = 16; cam.near = 10; cam.far = 130;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.intensity = 0.62;
    scene.add(this.sun, this.sun.target);

    this.sky = makeSky();
    scene.add(this.sky);
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, fog: false, depthWrite: false, transparent: true }));
    sunGlow.renderOrder = -9;
    this.sunGlow = sunGlow;
    scene.add(sunGlow);

    scene.add(makeGround());
    this.grass = makeGrass(rnd);
    scene.add(this.grass);
    scene.add(makeTinyFlowers(rnd));
    scene.add(makeTrees(rnd));
    scene.add(makeMushrooms(rnd));
    this.clouds = makeClouds(rnd);
    scene.add(this.clouds);
    this.pond = makePond(rnd, this.sky.material.uniforms);
    this.water = this.pond.userData.water;
    this.nextRing = 0;
    scene.add(this.pond);

    // Flowers: the first one sits straight ahead of the start, so success comes quickly.
    this.flowers = [];
    const spots = [[0, 10]];
    let tries = 0;
    while (spots.length < 24 && tries < 6000) {
      tries++;
      const r = 5 + Math.sqrt(rnd()) * 32, a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x, z - 20) < 6) continue; // keep the start clear
      if (Math.hypot(x - POND.x, z - POND.z) < 5.5) continue;
      if (spots.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 5.5)) spots.push([x, z]);
    }
    for (const [x, z] of spots) {
      const f = new Flower(x, z, randomSpec(rnd), rnd);
      this.flowers.push(f);
      scene.add(f.group);
    }
    // Make sure the first flower is pink.
    this.flowers[0].setSpec({ type: 'dahlia', colour: 'pink', seed: 11 });
    // and that a few sunflowers stand about from the start
    for (const i of [3, 16]) if (this.flowers[i]) this.flowers[i].setSpec({ type: 'sunflower', colour: 'sunflower', seed: 100 + i });

    scene.add(makeContactShadows(this.flowers.map((f) => [f.base.x, f.base.z, 1.5])));

    this.critters = [];
    const bcols = ['#ffb3d9', '#b9e3ff', '#fff0a0', '#d9c2ff', '#ff9ccc'];
    for (let i = 0; i < 6; i++) this.critters.push(new Butterfly(rnd, bcols[i % bcols.length]));
    for (let i = 0; i < 3; i++) this.critters.push(new Bee(rnd));
    for (const c of this.critters) scene.add(c.group);
  }

  // One enormous daisy, big enough to dance on.
  addGiant(x, z) {
    if (this.giant) return;
    // the ordinary flowers right beside it step back so it has room
    for (const f of this.flowers) {
      const dx = f.base.x - x, dz = f.base.z - z, d = Math.hypot(dx, dz);
      if (d < 6.5) { f.base.x = x + (dx / d) * 6.5; f.base.z = z + (dz / d) * 6.5; f.base.y = groundHeight(f.base.x, f.base.z) - 0.05; f.group.position.copy(f.base); }
    }
    this.giant = new Flower(x, z, { type: 'daisy', colour: 'pink', seed: 5 }, this.rnd, true);
    this.flowers.push(this.giant);
    this.scene.add(this.giant.group);
  }

  ripple(x, z) {
    this.water.userData.rings[this.nextRing].set(x, z, U.uTime.value);
    this.nextRing = (this.nextRing + 1) % 6;
  }

  // Dress the garden for the day: sky, light, fog and clouds.
  dress(look, camPos, focus) {
    const s = this.sky.material.uniforms;
    s.top.value.copy(look.top); s.mid.value.copy(look.mid); s.horizon.value.copy(look.horizon);
    this.horizon.copy(look.horizon);
    this.scene.fog.color.copy(look.horizon);
    this.scene.fog.near = look.fogNear; this.scene.fog.far = look.fogFar;
    this.hemi.color.copy(look.sky); this.hemi.groundColor.copy(look.ground); this.hemi.intensity = look.hemi;
    this.sun.color.copy(look.sunCol); this.sun.intensity = look.sun;
    // shadows follow her, in whole steps so their edges don't shimmer
    const step = 0.5;
    this.sun.target.position.set(Math.round(focus.x / step) * step, 0, Math.round(focus.z / step) * step);
    this.sun.position.copy(this.sun.target.position).addScaledVector(look.sunDir, 70);
    this.sunGlow.material.color.copy(look.halo);
    this.sunGlow.scale.setScalar(Math.max(0.001, look.haloSize));
    this.sunGlow.position.copy(camPos).addScaledVector(look.sunDir, 260);
    this.halos = look.halos; this.busy = look.critters;
    this.clouds.material.color.copy(look.cloud);
    this.clouds.material.emissive.copy(look.cloud);
    this.clouds.material.emissiveIntensity = look.cloudLift;
    const u = this.water.material.uniforms;
    u.uSun.value.copy(look.sunDir); u.uSunCol.value.copy(look.sunCol); u.uRain.value = look.rain;
  }

  // After a party the garden regrows; now and then one flower comes back golden.
  newFlowers() {
    const specs = this.flowers.map(() => randomSpec(this.rnd));
    if (this.rnd() < 0.5) {
      const g = specs[Math.floor(this.rnd() * specs.length)];
      g.colour = 'gold';
      if (g.type === 'sunflower') g.type = 'dahlia';
    }
    this.flowers.forEach((f, i) => f.regrow(specs[i], i * 0.08));
  }

  update(t, dt, camPos, dance) {
    U.uTime.value = t;
    this.sky.position.copy(camPos);
    this.clouds.rotation.y = t * 0.004;
    for (const f of this.flowers) f.update(t, dt, dance, this.halos);
    for (const c of this.critters) {
      c.update(t);
      c.group.scale.setScalar(Math.max(0.001, this.busy)); // butterflies and bees stay home in rain, snow and at night
      c.group.visible = this.busy > 0.05;
    }
  }
}
