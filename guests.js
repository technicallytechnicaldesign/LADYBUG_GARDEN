// Rare visitors: a cloud whale, a hot-air balloon, a giant flower, a snail, a snowman, shooting stars.
import * as THREE from './vendor/three.module.js';
import { groundHeight } from './world.js';
import { gardenMat } from './materials.js';
import { mergeColored, M, clamp } from './util.js';

const SPHERE = new THREE.SphereGeometry(1, 18, 12);
const C = (h) => new THREE.Color(h);
const _c = new THREE.Color(), _v = new THREE.Vector3(), _d = new THREE.Vector3();
export const GUEST_WORDS = {
  whale:   { da: 'hval', en: 'whale', swatch: '#8fc4ff', icon: '\u{1F433}' },
  balloon: { da: 'varmluftsballon', en: 'hot-air balloon', swatch: '#ff8fc6', icon: '\u{1F388}' },
  giant:   { da: 'kæmpeblomst', en: 'giant flower', swatch: '#ff8cc6', icon: '\u{1F33A}' },
  snail:   { da: 'snegl', en: 'snail', swatch: '#ffb37a', icon: '\u{1F40C}' },
  snowman: { da: 'snemand', en: 'snowman', swatch: '#a9cdf5', icon: '\u{26C4}' },
  star:    { da: 'stjerneskud', en: 'shooting star', swatch: '#ffd93b', icon: '\u{1F320}' },
  firefly: { da: 'ildflue', en: 'firefly', swatch: '#cdea3c', icon: '\u{2728}' },
};

// Now and then somebody visits. Two openings in five have a guest; the whale is the rarest.
export function pickGuest(day, last, rand = Math.random) {
  if (day === 'rain') return 'snail';
  if (day === 'snow') return 'snowman';
  if (rand() > 0.4) return null;
  const pool = [['balloon', 4], ['giant', 4], ['snail', 3], ['whale', 2]].filter(([n]) => n !== last);
  let r = rand() * pool.reduce((s, p) => s + p[1], 0);
  for (const [n, w] of pool) { r -= w; if (r <= 0) return n; }
  return null;
}

const shadows = (o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return o; };
const soft = (o = {}) => gardenMat({}, { self: 0.14, glow: 0.22, ...o });

function makeSnail() {
  const g = new THREE.Group();
  const skin = C('#ffdcb8'), belly = C('#ffc79a'), dark = C('#3a2b40'), white = C('#ffffff'), pink = C('#ff8fb4');
  const body = [
    { geo: SPHERE, matrix: M(0, 0.13, 0, 0, 0, 0, 0.2, 0.14, 0.62), color: (v) => (v.y < -0.3 ? belly : skin) },
    { geo: SPHERE, matrix: M(0, 0.34, 0.52, -0.35, 0, 0, 0.17, 0.3, 0.17), color: skin },
    { geo: SPHERE, matrix: M(0, 0.56, 0.6, 0, 0, 0, 0.2, 0.18, 0.2), color: skin },
    { geo: SPHERE, matrix: M(0, 0.5, 0.79, 0, 0, 0, 0.06, 0.016, 0.02), color: dark },
  ];
  for (const s of [-1, 1]) {
    body.push({ geo: SPHERE, matrix: M(s * 0.1, 0.8, 0.64, 0.1, 0, -s * 0.2, 0.025, 0.17, 0.025), color: skin });
    body.push({ geo: SPHERE, matrix: M(s * 0.14, 0.97, 0.67, 0, 0, 0, 0.08), color: white });
    body.push({ geo: SPHERE, matrix: M(s * 0.145, 0.98, 0.735, 0, 0, 0, 0.042), color: dark });
    body.push({ geo: SPHERE, matrix: M(s * 0.13, 0.52, 0.75, 0, 0, 0, 0.04, 0.025, 0.02), color: pink });
  }
  g.add(new THREE.Mesh(mergeColored(body), soft()));
  // the shell is a string of beads curling inward, pink to yellow
  const shell = [], a0 = C('#ff6fae'), a1 = C('#ffd76a');
  for (let i = 0; i < 46; i++) {
    const k = i / 45, a = k * Math.PI * 4.6 - 0.6, r = 0.33 * (1 - k * 0.88), s = 0.2 * (1 - k * 0.55);
    for (const side of k > 0.05 ? [-1, 1] : [0]) {
      shell.push({ geo: SPHERE, matrix: M(side * (0.05 + k * 0.17), 0.55 + Math.sin(a) * r, -0.12 - Math.cos(a) * r, 0, 0, 0, s * 0.9, s, s), color: a0.clone().lerp(a1, k) });
    }
  }
  g.add(new THREE.Mesh(mergeColored(shell), soft()));
  g.scale.setScalar(1.15);
  return shadows(g);
}

function makeSnowman() {
  const g = new THREE.Group();
  const snow = (v) => _c.set('#d9e6fb').lerp(C('#ffffff'), clamp(v.y * 0.6 + 0.6, 0, 1));
  const dark = C('#3a2b40'), pink = C('#ff5fa8'), hot = C('#d93b85');
  const parts = [
    { geo: SPHERE, matrix: M(0, 0.75, 0, 0, 0, 0, 0.95, 0.85, 0.95), color: snow },
    { geo: SPHERE, matrix: M(0, 1.85, 0, 0, 0, 0, 0.68, 0.62, 0.68), color: snow },
    { geo: SPHERE, matrix: M(0, 2.75, 0, 0, 0, 0, 0.5, 0.48, 0.5), color: snow },
    { geo: new THREE.ConeGeometry(0.09, 0.5, 10), matrix: M(0, 2.72, 0.68, Math.PI / 2, 0, 0, 1), color: C('#ff8a2b') },
    { geo: new THREE.TorusGeometry(0.47, 0.13, 10, 28), matrix: M(0, 2.33, 0, Math.PI / 2, 0, 0, 1), color: pink },
    { geo: SPHERE, matrix: M(0.28, 2.0, 0.6, 0.15, 0, -0.1, 0.13, 0.38, 0.06), color: hot },
    { geo: new THREE.CylinderGeometry(0.36, 0.42, 0.5, 20), matrix: M(0, 3.38, 0, 0, 0, 0.08, 1), color: pink },
    { geo: new THREE.CylinderGeometry(0.62, 0.62, 0.07, 24), matrix: M(0, 3.13, 0, 0, 0, 0.08, 1), color: hot },
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: SPHERE, matrix: M(s * 0.17, 2.87, 0.44, 0, 0, 0, 0.065, 0.075, 0.04), color: dark });
    parts.push({ geo: SPHERE, matrix: M(s * 0.29, 2.68, 0.41, 0, 0, 0, 0.08, 0.05, 0.03), color: C('#ffb3cf') });
    parts.push({ geo: SPHERE, matrix: M(s * 1.02, 2.12, 0, 0, 0, -s * 0.95, 0.045, 0.5, 0.045), color: C('#8a5a3c') });
  }
  for (let i = -2; i <= 2; i++) parts.push({ geo: SPHERE, matrix: M(i * 0.075, 2.53 + i * i * 0.014, 0.455, 0, 0, 0, 0.028), color: dark });
  for (const y of [1.65, 1.95]) parts.push({ geo: SPHERE, matrix: M(0, y, 0.67, 0, 0, 0, 0.06), color: hot });
  g.add(new THREE.Mesh(mergeColored(parts), soft({ self: 0.1 })));
  return shadows(g);
}

function makeBalloon() {
  const g = new THREE.Group();
  const stripes = ['#ff6fb1', '#fff3f8', '#ffb3d6', '#fff3f8'].map(C), brown = C('#c98d55'), rope = C('#a87546');
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI, y = -Math.cos(a);
    pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(a) * (y < 0 ? 1 - 0.32 * y * y : 1) * 2.7) + (i === 0 ? 0.55 : 0), y * (y < 0 ? 3.5 : 2.6)));
  }
  const env = new THREE.LatheGeometry(pts, 48);
  const parts = [
    { geo: env, matrix: M(0, 5.4, 0), color: (v) => stripes[Math.floor(((Math.atan2(v.z, v.x) + Math.PI) / (Math.PI * 2)) * 16 + 0.01) % 4] },
    { geo: new THREE.CylinderGeometry(0.72, 0.58, 0.85, 18, 1, true), matrix: M(0, 0.45, 0), color: (v) => (Math.sin(v.y * 40) > 0 ? brown : rope) },
    { geo: new THREE.TorusGeometry(0.72, 0.075, 8, 26), matrix: M(0, 0.88, 0, Math.PI / 2), color: rope },
    { geo: new THREE.CircleGeometry(0.6, 18), matrix: M(0, 0.05, 0, Math.PI / 2), color: rope },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push({ geo: SPHERE, matrix: M(Math.cos(a) * 0.67, 1.5, Math.sin(a) * 0.67, 0, 0, 0, 0.022, 0.72, 0.022), color: rope });
  }
  g.add(new THREE.Mesh(mergeColored(parts), gardenMat({ side: THREE.DoubleSide }, { trans: 0.7, self: 0.2, glow: 0.5 })));
  // a bunny is the pilot
  const fur = C('#ffffff'), pink = C('#ffaec9'), dark = C('#3a2b40');
  const p = [
    { geo: SPHERE, matrix: M(0, 0.75, 0, 0, 0, 0, 0.33, 0.4, 0.3), color: fur },
    { geo: SPHERE, matrix: M(0, 1.28, 0, 0, 0, 0, 0.32, 0.3, 0.3), color: fur },
    { geo: SPHERE, matrix: M(0, 1.25, 0.3, 0, 0, 0, 0.045), color: pink },
  ];
  for (const s of [-1, 1]) {
    p.push({ geo: SPHERE, matrix: M(s * 0.13, 1.72, 0, 0, 0, -s * 0.16, 0.085, 0.3, 0.05), color: fur });
    p.push({ geo: SPHERE, matrix: M(s * 0.13, 1.72, 0.03, 0, 0, -s * 0.16, 0.05, 0.23, 0.035), color: pink });
    p.push({ geo: SPHERE, matrix: M(s * 0.13, 1.36, 0.26, 0, 0, 0, 0.045, 0.055, 0.035), color: dark });
    p.push({ geo: SPHERE, matrix: M(s * 0.42, 1.02, 0.22, 0.4, 0, -s * 0.7, 0.07, 0.22, 0.07), color: fur });
  }
  const pilot = new THREE.Mesh(mergeColored(p), soft());
  g.add(pilot);
  g.userData.pilot = pilot;
  return shadows(g);
}

function makeWhale() {
  const g = new THREE.Group();
  const back = C('#9cc9ff'), top = C('#c6dfff'), belly = C('#ffffff'), pink = C('#ff9ccc'), dark = C('#4a4a7a');
  const geo = new THREE.SphereGeometry(1, 40, 24), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { // taper toward the tail and lift it
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const k = Math.max(0, -z);
    const s = 1 - 0.8 * Math.pow(k, 1.3);
    P.setXYZ(i, x * s, y * s + k * k * 0.42, z * (z < 0 ? 1.5 : 1));
  }
  geo.computeVertexNormals();
  const body = [{ geo, matrix: M(0, 0, 0, 0, 0, 0, 4.4, 3.6, 6.4), color: (v) => (v.y < -0.12 + 0.05 * Math.sin(v.z * 26) - Math.min(0, v.z) * 0.5 ? belly : _c.copy(back).lerp(top, clamp(v.y, 0, 1))) }];
  for (const s of [-1, 1]) {
    body.push({ geo: SPHERE, matrix: M(s * 3.55, 0.5, 3.6, 0, 0, 0, 0.42, 0.5, 0.42), color: dark });
    body.push({ geo: SPHERE, matrix: M(s * 3.86, 0.7, 3.82, 0, 0, 0, 0.14), color: belly });
    body.push({ geo: SPHERE, matrix: M(s * 3.4, -0.55, 4.0, 0, s * 0.6, 0, 0.55, 0.3, 0.3), color: pink });
  }
  g.add(new THREE.Mesh(mergeColored(body), gardenMat({ fog: false }, { self: 0.3, glow: 0.12 })));
  const finMat = gardenMat({ fog: false }, { self: 0.3, glow: 0.12 });
  const fin = mergeColored([{ geo: SPHERE, matrix: M(1.7, 0, 0, 0, 0.35, 0, 2, 0.24, 0.9), color: back }]);
  g.userData.fins = [-1, 1].map((s) => {
    const f = new THREE.Group(); f.position.set(s * 3.3, -1.6, 1.2);
    const m = new THREE.Mesh(fin, finMat); m.rotation.y = s < 0 ? Math.PI : 0; f.add(m); g.add(f); return [f, s];
  });
  const tail = new THREE.Group(); tail.position.set(0, 1.4, -9.1);
  tail.add(new THREE.Mesh(mergeColored([
    { geo: SPHERE, matrix: M(1.6, 0, -0.9, 0, 0.55, 0, 2.1, 0.28, 0.95), color: back },
    { geo: SPHERE, matrix: M(-1.6, 0, -0.9, 0, -0.55, 0, 2.1, 0.28, 0.95), color: back },
  ]), finMat));
  g.add(tail); g.userData.tail = tail;
  return g;
}

function streakTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32;
  const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 240, 0);
  l.addColorStop(0, 'rgba(255,220,240,0)'); l.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = l;
  g.beginPath(); g.moveTo(0, 16); g.lineTo(236, 7); g.arc(238, 16, 9, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Guests {
  constructor(scene, world, fx, director) {
    this.scene = scene; this.world = world; this.fx = fx; this.director = director;
    this.name = null; this.obj = null; this.t = 0; this.nextHello = 0; this.jump = 9;
    this.streak = new THREE.Sprite(new THREE.SpriteMaterial({ map: streakTexture(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.streak.visible = false;
    scene.add(this.streak);
    this.nextStar = 9; this.starT = 9; this.stars = 0;
    this.lookAt = null;
  }

  invite(name) {
    if (this.obj) this.scene.remove(this.obj);
    this.name = name; this.obj = null; this.t = 0; this.nextHello = 0;
    if (name === 'giant') { this.world.addGiant(-9, 4); return; }
    const make = { snail: makeSnail, snowman: makeSnowman, balloon: makeBalloon, whale: makeWhale }[name];
    if (!make) return;
    this.obj = make();
    if (name === 'snowman') this.obj.position.set(5, groundHeight(5, 9) - 0.1, 9);
    this.scene.add(this.obj);
  }

  hello(S, at, up, size = 1.4) {
    this.nextHello = this.t + 45;
    this.jump = 0;
    S.hover = Math.max(S.hover, 3);
    this.lookUntil = this.t + 3;
    this.fx.hearts.burst(_v.copy(at).add(_d.set(0, up * 0.7, 0)), 12, 1.4, 1.2);
    this.fx.sparkles.burst(_v, '#ffb3cf', 36, 2.2);
    this.fx.sfx.magic(0);
    this.director.after(0.5, () => this.director.greet(GUEST_WORDS[this.name], at.clone().add(new THREE.Vector3(0, up, 0)), size));
  }

  update(dt, t, S, night) {
    const playing = S.mode !== 'menu', o = this.obj;
    if (playing) this.t += dt;
    this.jump += dt;
    const hop = this.jump < 0.8 ? Math.sin((this.jump / 0.8) * Math.PI) : 0;
    const free = playing && S.phase === 'fly' && this.t > this.nextHello;
    const near = (r) => o && Math.hypot(o.position.x - S.lady.x, o.position.z - S.lady.z) < r;
    this.lookAt = o && this.t < (this.lookUntil || 0) && this.name !== 'whale' && this.name !== 'balloon' ? o.position : null;

    if (this.name === 'snail') {
      const a = t * 0.045 + 1.9, x = -2 + Math.cos(a) * 5.5, z = 10 + Math.sin(a) * 4.5;
      o.position.set(x, groundHeight(x, z) + 0.12 + hop * 0.15, z);
      if (this.t < (this.lookUntil || 0)) o.rotation.y = Math.atan2(S.lady.x - x, S.lady.z - z);
      else o.rotation.y = Math.atan2(-Math.sin(a) * 5.5, Math.cos(a) * 4.5);
      o.scale.set(1.15, 1.15 * (1 + hop * 0.2), 1.15 * (1 + 0.05 * Math.sin(t * 2.4)));
      if (free && near(4.2)) this.hello(S, o.position, 1.5);
    } else if (this.name === 'snowman') {
      o.rotation.y = Math.atan2(S.lady.x - o.position.x, S.lady.z - o.position.z);
      o.rotation.z = hop * 0.12 * Math.sin(t * 20);
      o.scale.y = 1 + hop * 0.12;
      if (free && near(6)) this.hello(S, o.position, 0.2, 1.6); // low, so his face shows
    } else if (this.name === 'balloon') {
      const a = t * 0.035 - 1.9, x = Math.cos(a) * 17, z = -2 + Math.sin(a) * 15;
      o.position.set(x, groundHeight(x, z) + 5 + Math.sin(t * 0.5) * 0.5, z);
      o.rotation.z = Math.sin(t * 0.7) * 0.03;
      o.rotation.y = Math.atan2(S.lady.x - x, S.lady.z - z);
      o.userData.pilot.position.y = hop * 0.5;
      if (free && near(9)) this.hello(S, o.position, 2.4, 2);
    } else if (this.name === 'whale') {
      // swims across the sky in front of her, then comes back a while later
      const period = 95, k = (this.t % period) / 48;
      if (this.t % period < dt * 1.5 || this.yaw === undefined) this.yaw = Math.atan2(S.dir.x, S.dir.z);
      o.visible = k < 1;
      const a = this.yaw + 0.95 - k * 1.9, R = 62;
      o.position.set(S.rig.x + Math.sin(a) * R, 17 + Math.sin(k * Math.PI) * 4 + Math.sin(t * 0.8) * 0.7, S.rig.z + Math.cos(a) * R);
      o.rotation.set(Math.sin(t * 0.8) * 0.06, a - Math.PI / 2 - 0.25, 0, 'YXZ');
      const s = clamp(k * 9, 0.001, 1) * clamp((1 - k) * 9, 0.001, 1);
      o.scale.setScalar(s * 1.15);
      for (const [f, side] of o.userData.fins) f.rotation.z = side * (-0.45 + Math.sin(t * 1.3) * 0.3);
      o.userData.tail.rotation.x = Math.sin(t * 1.3 - 0.8) * 0.35;
      this.spout = (this.spout || 0) - dt;
      if (o.visible && playing && this.spout < 0 && k > 0.15 && k < 0.85) {
        this.spout = 2.4;
        this.fx.hearts.burst(_v.copy(o.position).add(_d.set(0, 5, 0)), 14, 5, 9);
      }
      if (free && k > 0.38 && k < 0.7) {
        this.nextHello = this.t + 80;
        this.fx.sfx.whale();
        this.director.after(1.2, () => this.director.greetAlong(GUEST_WORDS.whale, S.lady));
      }
    }

    // shooting stars on clear nights
    if (night > 0.6 && playing) this.nextStar -= dt;
    if (this.nextStar < 0 && S.phase !== 'party') {
      this.nextStar = 14 + Math.random() * 16;
      this.starT = 0; this.starDir = Math.random() < 0.5 ? 1 : -1;
      this.starYaw = Math.atan2(S.dir.x, S.dir.z) + this.starDir * (0.15 + Math.random() * 0.3);
      this.starUp = 0.3 + Math.random() * 0.06;
      this.fx.sfx.twinkle();
      if (this.stars++ % 4 === 0) this.director.after(1.1, () => this.director.greetAlong(GUEST_WORDS.star, S.lady));
    }
    this.starT += dt;
    this.streak.visible = this.starT < 1.3;
    if (this.streak.visible) {
      const k = this.starT / 1.3, a = this.starYaw - this.starDir * k * 0.55, up = this.starUp - k * 0.14;
      this.streak.position.set(S.rig.x + Math.sin(a) * 200, S.rig.y + up * 200, S.rig.z + Math.cos(a) * 200);
      this.streak.material.rotation = this.starDir > 0 ? -0.25 : Math.PI + 0.25;
      this.streak.material.opacity = Math.sin(k * Math.PI);
      this.streak.scale.set(46, 4, 1);
    }
  }
}
