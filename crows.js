// Hooded crows, the grey and black ones: they stroll, peck, say hello, and now and then bring a shiny present.
import * as THREE from './vendor/three.module.js';
import { groundHeight, POND } from './world.js';
import { gardenMat } from './materials.js';
import { mergeColored, M, clamp, easeInOut } from './util.js';

const SPHERE = new THREE.SphereGeometry(1, 16, 11);
const C = (h) => new THREE.Color(h);
const _v = new THREE.Vector3(), _c = new THREE.Color();
const BLACK = C('#34304a'), SHEEN = C('#4d4a78'), GREY = C('#b9b6c6'), BEAK = C('#4a4658');

// There is no crow picture in every device's emoji, so the word card gets a drawn one.
function drawCrow(g) {
  const dot = (x, y, rx, ry, c, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); };
  g.fillStyle = '#34304a'; g.beginPath(); g.moveTo(74, 160); g.lineTo(42, 192); g.lineTo(98, 180); g.fill();
  dot(112, 150, 46, 34, '#b9b6c6', -0.35);
  dot(96, 156, 34, 20, '#34304a', -0.5);
  dot(142, 100, 30, 28, '#34304a');
  g.fillStyle = '#5b5670'; g.beginPath(); g.moveTo(166, 90); g.lineTo(194, 106); g.lineTo(164, 114); g.fill();
  dot(150, 94, 8, 8, '#ffffff'); dot(152, 94, 4.5, 4.5, '#1e1824');
  g.strokeStyle = '#5b5670'; g.lineWidth = 6; g.lineCap = 'round';
  for (const x of [108, 126]) { g.beginPath(); g.moveTo(x, 180); g.lineTo(x, 200); g.stroke(); }
}
const WORD = { da: 'krage', en: 'crow', swatch: '#8d88b0', draw: drawCrow };
const GIFT = { da: 'gave', en: 'present', swatch: '#ff8cc6', icon: '\u{1F381}' };

class Crow {
  constructor(x, z, size, bow) {
    this.group = new THREE.Group();
    this.size = size;
    const mat = gardenMat({}, { self: 0.16, glow: 0.3 });
    const gloss = (v) => _c.copy(BLACK).lerp(SHEEN, clamp(v.y, 0, 1));
    const add = (parent, parts) => { const m = new THREE.Mesh(mergeColored(parts), mat); m.castShadow = true; parent.add(m); return m; };

    this.body = new THREE.Group();
    this.body.position.y = 0.42;
    this.group.add(this.body);
    add(this.body, [
      { geo: SPHERE, matrix: M(0, 0.08, 0, -0.28, 0, 0, 0.25, 0.25, 0.4), color: GREY },
      { geo: SPHERE, matrix: M(0, 0.2, 0.25, 0, 0, 0, 0.19, 0.17, 0.16), color: gloss },       // black bib
      { geo: SPHERE, matrix: M(0, 0, -0.52, 0.16, 0, 0, 0.13, 0.035, 0.27), color: gloss },     // tail
    ]);
    this.legs = [-1, 1].map((s) => add(this.group, [
      { geo: SPHERE, matrix: M(s * 0.1, -0.17, 0, 0, 0, 0, 0.024, 0.19, 0.024), color: BEAK },
      { geo: SPHERE, matrix: M(s * 0.1, -0.325, 0.05, 0, 0, 0, 0.05, 0.015, 0.1), color: BEAK },
    ]));
    for (const l of this.legs) l.position.y = 0.34; // they swing from the hip

    this.head = new THREE.Group();
    this.head.position.set(0, 0.32, 0.3);
    this.body.add(this.head);
    const cone = new THREE.ConeGeometry(0.075, 0.3, 10);
    const face = [
      { geo: SPHERE, matrix: M(0, 0.09, 0.03, 0, 0, 0, 0.2, 0.19, 0.2), color: gloss },
      { geo: cone, matrix: M(0, 0.05, 0.32, Math.PI / 2 + 0.12, 0, 0, 1), color: BEAK },
    ];
    for (const s of [-1, 1]) {
      face.push({ geo: SPHERE, matrix: M(s * 0.115, 0.14, 0.155, 0, 0, 0, 0.058), color: C('#ffffff') });
      face.push({ geo: SPHERE, matrix: M(s * 0.128, 0.145, 0.195, 0, 0, 0, 0.034), color: C('#1e1824') });
      face.push({ geo: SPHERE, matrix: M(s * 0.14, 0.16, 0.222, 0, 0, 0, 0.011), color: C('#ffffff') });
      face.push({ geo: SPHERE, matrix: M(s * 0.15, 0.045, 0.155, 0, 0, 0, 0.035, 0.022, 0.02), color: C('#ff8fb4') });
      if (bow) face.push({ geo: SPHERE, matrix: M(s * 0.085, 0.3, 0, 0, 0, s * 0.45, 0.09, 0.06, 0.035), color: C('#ff5fa8') });
    }
    if (bow) face.push({ geo: SPHERE, matrix: M(0, 0.29, 0.01, 0, 0, 0, 0.035), color: C('#ff9ccc') });
    add(this.head, face);

    const wing = mergeColored([
      { geo: SPHERE, matrix: M(0.24, 0, -0.03, 0, 0, 0, 0.28, 0.035, 0.2), color: gloss },
      { geo: SPHERE, matrix: M(0.55, 0, -0.1, 0, 0.3, 0, 0.27, 0.025, 0.14), color: gloss },
    ]);
    this.wings = [-1, 1].map((s) => {
      const p = new THREE.Group();
      p.position.set(s * 0.21, 0.2, 0.1);
      p.rotation.order = 'YZX';
      const m = new THREE.Mesh(wing, mat);
      m.castShadow = true;
      if (s < 0) m.rotation.z = Math.PI; // the wing is flat, so half a turn makes the other one
      p.add(m);
      this.body.add(p);
      return [p, s];
    });

    this.pos = new THREE.Vector3(x, groundHeight(x, z), z);
    this.from = new THREE.Vector3(); this.to = new THREE.Vector3();
    this.heading = Math.random() * 6; this.aim = this.heading;
    this.state = 'peck'; this.t = 0; this.len = 1 + Math.random() * 3; this.open = 0; this.shy = 0;
    this.group.scale.setScalar(size);
  }
  go(state, len) { this.state = state; this.t = 0; this.len = len; }

  // somewhere on the grass, not in the pond
  flyOff(lady, dir) {
    let x, z, n = 0;
    do {
      // often somewhere ahead of her, so she meets them again
      const a = Math.atan2(dir.x, dir.z) + (Math.random() - 0.5) * 2.4, r = 10 + Math.random() * 12;
      x = lady.x + Math.sin(a) * r; z = lady.z + Math.cos(a) * r;
      const q = Math.hypot(x, z);
      if (q > 34) { x *= 34 / q; z *= 34 / q; }
    } while (Math.hypot(x - POND.x, z - POND.z) < 5.5 && ++n < 8);
    this.from.copy(this.pos);
    this.to.set(x, groundHeight(x, z), z);
    this.aim = Math.atan2(x - this.pos.x, z - this.pos.z);
    this.go('fly', 1.2 + this.from.distanceTo(this.to) / 6);
  }

  update(dt, t, S, canMeet, meet) {
    this.t += dt; this.shy -= dt;
    let lift = 0, nod = 0, lean = 0, step = 0, open = 0, flap = 0;
    const k = Math.min(1, this.t / this.len), dx = S.lady.x - this.pos.x, dz = S.lady.z - this.pos.z, d = Math.hypot(dx, dz);
    if (this.state === 'peck') {
      nod = Math.max(0, Math.sin(this.t * 5)) * 1.1; lean = nod * 0.35;
      if (k >= 1) { this.aim = this.heading + (Math.random() - 0.5) * 2.4; this.go('walk', 1 + Math.random() * 2); }
    } else if (this.state === 'walk') {
      const v = 0.55 * dt, x = this.pos.x + Math.sin(this.heading) * v, z = this.pos.z + Math.cos(this.heading) * v;
      if (Math.hypot(x - POND.x, z - POND.z) > 4.6 && Math.hypot(x, z) < 38) { this.pos.x = x; this.pos.z = z; } else this.aim += dt * 3;
      step = Math.sin(t * 11); nod = 0.12 * Math.sin(t * 11);
      if (k >= 1) this.go('peck', 1.2 + Math.random() * 2.5);
    } else if (this.state === 'hello') {
      this.aim = Math.atan2(dx, dz);
      lift = Math.abs(Math.sin(Math.min(this.t, 1.2) / 0.4 * Math.PI)) * (this.t < 1.2 ? 0.3 : 0);
      open = this.t < 1.3 ? 0.7 : 0; flap = 14;
      nod = this.t > 1.3 ? 0.35 * Math.sin(this.t * 6) : -0.35;
      if (k >= 1) this.flyOff(S.lady, S.dir);
    } else if (this.state === 'fly') {
      this.pos.lerpVectors(this.from, this.to, easeInOut(k));
      lift = Math.sin(k * Math.PI) * 4.2;
      open = Math.min(1, this.t * 5) * clamp((1 - k) * 8, 0, 1); flap = k > 0.6 ? 7 : 12; // glide in to land
      lean = 0.12;
      if (k >= 1) this.go('peck', 2);
    }
    if (canMeet && this.shy < 0 && d < 5 && this.state !== 'fly' && this.state !== 'hello') { this.shy = 22; this.go('hello', 3.4); meet(this); }

    this.heading += Math.atan2(Math.sin(this.aim - this.heading), Math.cos(this.aim - this.heading)) * Math.min(1, dt * 5);
    if (this.state !== 'fly') this.pos.y = groundHeight(this.pos.x, this.pos.z);
    this.open += (open - this.open) * Math.min(1, dt * 9);
    this.group.position.set(this.pos.x, Math.max(this.pos.y, groundHeight(this.pos.x, this.pos.z)) + 0.06 + lift, this.pos.z);
    if (this.state === 'fly') { // swing wide of her: never a big bird right in her face
      _v.copy(this.group.position).sub(S.rig);
      const near = _v.length();
      if (near < 4.5) this.group.position.addScaledVector(_v.divideScalar(Math.max(near, 0.01)), 4.5 - near);
    }
    this.group.rotation.y = this.heading;
    this.body.rotation.x = lean;
    this.head.rotation.x = nod;
    this.legs[0].rotation.x = this.state === 'fly' ? 0.9 : step * 0.4;
    this.legs[1].rotation.x = this.state === 'fly' ? 0.9 : -step * 0.4;
    for (const [p, s] of this.wings) {
      // folded down along the body, or spread and beating
      const shut = 1 - this.open;
      p.rotation.x = -1.25 * shut;                  // turned on edge against her side
      p.rotation.y = s * 1.5 * shut;                // pointing back
      p.rotation.z = s * (-0.3 * shut + this.open * Math.sin(t * flap) * 0.75);
      p.scale.setScalar(0.8 + 0.32 * this.open);
    }
  }
}

export class Crows {
  constructor(scene, fx, director) {
    this.fx = fx; this.director = director;
    this.list = [[3.6, 12.5, 1.25, true], [-6, 3, 1.35, false], [8, -4, 1.3, false], [-12, -10, 1.2, false]].map((a) => new Crow(...a));
    for (const c of this.list) scene.add(c.group);
    this.hellos = 0; this.clock = 0; this.nextHello = 0;
    this.lookAt = null;
    // the present: a little shiny heart
    const s = new THREE.Shape();
    s.moveTo(0, -0.5); s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.32); s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
    this.gift = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 10 }).center().scale(0.42, 0.42, 0.42),
      new THREE.MeshPhongMaterial({ color: '#ff5fa8', specular: '#ffffff', shininess: 90, emissive: '#ff2f86', emissiveIntensity: 0.3 }),
    );
    this.gift.visible = false;
    this.giftT = 9;
    this.giftFrom = new THREE.Vector3();
    scene.add(this.gift);
  }

  update(dt, t, S) {
    const playing = S.mode !== 'menu', { sfx, sparkles, hearts } = this.fx;
    if (playing) this.clock += dt;
    const canMeet = playing && S.phase === 'fly' && this.clock > this.nextHello && !S.lookAt;
    this.lookAt = null;
    for (const c of this.list) {
      c.update(dt, t, S, canMeet && this.clock > this.nextHello, (crow) => {
        this.nextHello = this.clock + 9;
        S.hover = Math.max(S.hover, 4.2);
        sfx.caw(); sfx.caw(0.42);
        this.director.after(0.4, () => this.director.greet(WORD, crow.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 1.2));
        if (this.hellos++ % 3 === 1) this.director.after(2.5, () => { // the second hello, then every third, brings a present
          this.giftFrom.copy(crow.group.position).y += 0.8;
          this.giftT = 0;
        });
      });
      if (c.state === 'hello') this.lookAt = c.group.position;
    }
    this.giftT += dt;
    this.gift.visible = this.giftT < 1.3;
    if (this.gift.visible) {
      const k = easeInOut(this.giftT / 1.3);
      this.gift.position.lerpVectors(this.giftFrom, S.lady, k);
      this.gift.position.y += Math.sin(k * Math.PI) * 0.9;
      this.gift.rotation.y = this.giftT * 7;
      this.given = false;
    } else if (this.given === false) {
      this.given = true;
      sfx.magic(0);
      sparkles.burst(S.lady, '#ff8fc6', 60, 2.6);
      hearts.burst(_v.copy(S.lady), 16, 1.6, 1.2);
      this.director.greetAlong(GIFT, S.lady);
    }
  }
}
