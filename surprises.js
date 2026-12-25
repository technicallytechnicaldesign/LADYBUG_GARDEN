// Little surprises: a bunny family hopping through, a frog in the pond, rainbows, golden flowers.
import * as THREE from './vendor/three.module.js';
import { groundHeight, POND } from './world.js';
import { gardenMat } from './materials.js';
import { mergeColored, M, clamp, easeInOut } from './util.js';

const SPHERE = new THREE.SphereGeometry(1, 16, 12);
const WORDS = {
  bunny:   { da: 'kanin',   en: 'bunny',   swatch: '#ffb3cf', icon: '\u{1F430}' },
  bunnies: { da: 'kaniner', en: 'bunnies', swatch: '#ffb3cf', icon: '\u{1F430}' },
  frog:    { da: 'frø',     en: 'frog',    swatch: '#6fd36a', icon: '\u{1F438}' },
  rainbow: { da: 'regnbue', en: 'rainbow', swatch: '#b48cff', icon: '\u{1F308}' },
};
const flat = (v) => Math.hypot(v.x, v.z);
const _v = new THREE.Vector3();
const _c = new THREE.Color();
const _a = new THREE.Vector3();
const _l = new THREE.Vector3();

// ---------- bunny ----------
// A mum leads; babies (with a leader set) hop along in a line behind her.
class Bunny {
  constructor(furHex = '#f6ece4', shadeHex = '#e6d3c6', size = 1.25, leader = null, gap = 0) {
    this.group = new THREE.Group();
    this.size = size;
    this.leader = leader;
    this.gap = gap;
    const fur = new THREE.Color(furHex), shade = new THREE.Color(shadeHex), pink = new THREE.Color('#ffaec9');
    const dark = new THREE.Color('#3a2b40'), white = new THREE.Color('#ffffff');
    const furGrad = (v) => _c.copy(shade).lerp(fur, clamp(v.y * 0.5 + 0.6, 0, 1));
    this.body = new THREE.Group();
    this.group.add(this.body);
    const body = mergeColored([
      { geo: SPHERE, matrix: M(0, 0.45, -0.05, 0, 0, 0, 0.42, 0.4, 0.52), color: furGrad },      // body
      { geo: SPHERE, matrix: M(0, 0.82, 0.38, 0, 0, 0, 0.3, 0.28, 0.3), color: furGrad },        // head
      { geo: SPHERE, matrix: M(0.12, 0.74, 0.6, 0, 0, 0, 0.12, 0.1, 0.1), color: fur },          // cheeks
      { geo: SPHERE, matrix: M(-0.12, 0.74, 0.6, 0, 0, 0, 0.12, 0.1, 0.1), color: fur },
      { geo: SPHERE, matrix: M(0, 0.8, 0.67, 0, 0, 0, 0.045, 0.035, 0.035), color: pink },       // nose
      { geo: SPHERE, matrix: M(0.14, 0.9, 0.6, 0, 0, 0, 0.05, 0.06, 0.04), color: dark },        // eyes
      { geo: SPHERE, matrix: M(-0.14, 0.9, 0.6, 0, 0, 0, 0.05, 0.06, 0.04), color: dark },
      { geo: SPHERE, matrix: M(0.155, 0.92, 0.63, 0, 0, 0, 0.015), color: white },
      { geo: SPHERE, matrix: M(-0.125, 0.92, 0.63, 0, 0, 0, 0.015), color: white },
      { geo: SPHERE, matrix: M(0.2, 0.75, 0.52, 0, 0, 0, 0.06, 0.03, 0.03), color: pink },       // blush
      { geo: SPHERE, matrix: M(-0.2, 0.75, 0.52, 0, 0, 0, 0.06, 0.03, 0.03), color: pink },
      { geo: SPHERE, matrix: M(0, 0.55, -0.58, 0, 0, 0, 0.16), color: white },                    // tail
      { geo: SPHERE, matrix: M(0.2, 0.1, 0.25, 0, 0, 0, 0.09, 0.08, 0.14), color: fur },          // front paws
      { geo: SPHERE, matrix: M(-0.2, 0.1, 0.25, 0, 0, 0, 0.09, 0.08, 0.14), color: fur },
      { geo: SPHERE, matrix: M(0.27, 0.12, -0.2, 0, 0, 0, 0.12, 0.1, 0.26), color: shade },       // back feet
      { geo: SPHERE, matrix: M(-0.27, 0.12, -0.2, 0, 0, 0, 0.12, 0.1, 0.26), color: shade },
    ]);
    const mat = gardenMat({}, { self: 0.12, glow: 0.2 });
    this.body.add(new THREE.Mesh(body, mat));
    // a scarf for snowy days
    this.scarf = new THREE.Mesh(mergeColored([
      { geo: new THREE.TorusGeometry(0.25, 0.075, 8, 22), matrix: M(0, 0.64, 0.27, 1.15, 0, 0, 1), color: new THREE.Color('#ff5fa8') },
      { geo: SPHERE, matrix: M(0.13, 0.47, 0.5, -0.2, 0, 0.1, 0.07, 0.17, 0.035), color: new THREE.Color('#ff8fc6') },
    ]), mat);
    this.scarf.visible = false;
    this.body.add(this.scarf);
    const earGeo = mergeColored([
      { geo: SPHERE, matrix: M(0, 0.3, 0, 0, 0, 0, 0.09, 0.32, 0.05), color: fur },
      { geo: SPHERE, matrix: M(0, 0.3, 0.03, 0, 0, 0, 0.055, 0.25, 0.03), color: pink },
    ]);
    this.ears = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.12, 1.02, 0.34);
      pivot.add(new THREE.Mesh(earGeo, mat));
      this.body.add(pivot);
      this.ears.push([pivot, s]);
    }
    this.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.group.scale.setScalar(size);
    this.group.visible = false;
    this.state = 'away';
    this.wait = 15;          // seconds of play before the first visit
    this.pos = new THREE.Vector3();
    this.from = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.end = new THREE.Vector3();
    this.heading = 0;
    this.hopT = 0; this.hops = 0; this.stateT = 0;
  }

  // Hop across the garden, crossing a little way in front of the ladybug.
  appear(rig, dir) {
    const f = _v.set(dir.x, 0, dir.z).normalize();
    const side = Math.random() < 0.5 ? 1 : -1;
    const cx = rig.x + f.x * 11, cz = rig.z + f.z * 11;
    const inside = (x, z) => { const r = Math.hypot(x, z); return r > 50 ? [x * 50 / r, z * 50 / r] : [x, z]; };
    const [ax, az] = inside(cx + f.z * 24 * side, cz - f.x * 24 * side);
    const [bx, bz] = inside(cx - f.z * 24 * side, cz + f.x * 24 * side);
    this.pos.set(ax, groundHeight(ax, az), az);
    this.end.set(bx, 0, bz);
    this.met = false;
    this.hops = 0;
    this.startHop();
    this.group.visible = true;
    this.group.scale.setScalar(this.size);
  }

  // A baby joins in, in its place in the line behind mum.
  tagAlong(delay) {
    const L = this.leader;
    this.slot(this.pos);
    this.pos.y = groundHeight(this.pos.x, this.pos.z);
    this.heading = L.heading;
    this.met = false;
    this.delay = delay;
    this.state = 'sit'; this.stateT = 0; this.sitFor = 0.2;
    this.group.visible = true;
    this.group.scale.setScalar(this.size);
  }

  // where this baby should be: a little way behind mum, in the direction she came from
  slot(out) {
    const L = this.leader;
    const sx = Math.sin(L.heading), sz = Math.cos(L.heading);
    return out.set(L.pos.x - sx * this.gap + sz * this.side, 0, L.pos.z - sz * this.gap - sx * this.side);
  }

  // what a baby does next, after a hop or while sitting
  followNext(toLady, onMeet) {
    const L = this.leader;
    if (L.state === 'leave' || L.state === 'away') { this.state = 'leave'; this.stateT = 0; return; }
    if (!this.met && L.met && (L.state !== 'greet' || L.stateT > this.delay)) {
      this.state = 'greet'; this.stateT = 0;
      this.heading = Math.atan2(toLady.x, toLady.z);
      this.met = true;
      onMeet(this.pos, true);
      return;
    }
    const target = this.slot(_a);
    if (Math.hypot(target.x - this.pos.x, target.z - this.pos.z) > 0.6) this.startHop(target);
    else { this.state = 'sit'; this.stateT = 0; this.sitFor = 0.15; }
  }

  startHop(target = this.end) {
    this.state = 'hop';
    this.hopT = 0;
    this.from.copy(this.pos);
    _v.set(target.x - this.pos.x, 0, target.z - this.pos.z);
    const d = flat(_v);
    const len = Math.min(1.7, d);
    this.heading = Math.atan2(_v.x, _v.z);
    this.to.set(this.pos.x + (_v.x / Math.max(d, 1e-3)) * len, 0, this.pos.z + (_v.z / Math.max(d, 1e-3)) * len);
  }

  update(dt, t, lady, dir, onMeet) {
    this.stateT += dt;
    if (this.state === 'away') return;
    let lift = 0, tilt = 0, ear = 0;
    // the spot a few steps in front of the ladybug, where she can see the bunny
    const ahead = _a.set(lady.x + dir.x * 4.5 - dir.z * 1.8, 0, lady.z + dir.z * 4.5 + dir.x * 1.8);
    const toLady = _l.set(lady.x - this.pos.x, 0, lady.z - this.pos.z);
    const near = Math.hypot(ahead.x - this.pos.x, ahead.z - this.pos.z);

    if (this.state === 'hop') {
      this.hopT += dt;
      const k = Math.min(1, this.hopT / 0.42);
      this.pos.x = THREE.MathUtils.lerp(this.from.x, this.to.x, k);
      this.pos.z = THREE.MathUtils.lerp(this.from.z, this.to.z, k);
      lift = Math.sin(k * Math.PI) * 0.6;
      tilt = -Math.cos(k * Math.PI) * 0.25;
      ear = -0.5 * Math.sin(k * Math.PI);
      if (this.hopT >= 0.6) {
        this.hops++;
        if (this.leader) this.followNext(toLady, onMeet);
        else if (!this.met && near < 2.5 && lady.y - groundHeight(lady.x, lady.z) < 7) {
          this.state = 'greet'; this.stateT = 0;
          this.heading = Math.atan2(toLady.x, toLady.z);
          this.met = true;
          onMeet(this.pos);
        } else if (flat(_v.set(this.end.x - this.pos.x, 0, this.end.z - this.pos.z)) < 0.5) {
          this.state = 'leave'; this.stateT = 0;
        } else if (!this.met && near < 12) {
          this.startHop(ahead); // curious: hop over to say hello
        } else if (this.hops % 6 === 5 && Math.random() < 0.5) {
          this.state = 'sit'; this.stateT = 0; this.sitFor = 1.2 + Math.random();
        } else this.startHop();
      }
    } else if (this.state === 'sit') {
      ear = Math.sin(t * 9) * 0.15 * (Math.sin(t * 1.7) > 0.3 ? 1 : 0);
      if (this.stateT > this.sitFor) { if (this.leader) this.followNext(toLady, onMeet); else this.startHop(); }
    } else if (this.state === 'greet') {
      // a happy twirl-jump, then a wiggle of the ears
      const k = Math.min(1, this.stateT / 0.9);
      lift = Math.sin(k * Math.PI) * 1.3;
      this.group.rotation.y = this.heading + easeInOut(k) * Math.PI * 2;
      ear = this.stateT < 0.9 ? -0.7 * Math.sin(k * Math.PI) : Math.sin(this.stateT * 14) * 0.35;
      if (this.stateT > 2.6) { if (this.leader) this.followNext(toLady, onMeet); else this.startHop(); }
    } else if (this.state === 'leave') {
      const k = Math.min(1, this.stateT / 0.5);
      this.group.scale.setScalar(this.size * (1 - easeInOut(k)) + 0.001);
      if (k >= 1) {
        this.state = 'away';
        this.group.visible = false;
        this.wait = 25 + Math.random() * 20;
      }
    }

    this.pos.y = groundHeight(this.pos.x, this.pos.z);
    this.group.position.set(this.pos.x, this.pos.y + lift, this.pos.z);
    if (this.state !== 'greet') this.group.rotation.y = this.heading;
    this.body.rotation.x = tilt;
    const squash = this.state === 'hop' && this.hopT > 0.42 ? 1 - 0.12 * Math.sin(((this.hopT - 0.42) / 0.18) * Math.PI) : 1;
    this.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    for (const [p, s] of this.ears) { p.rotation.x = ear; p.rotation.z = -s * (0.15 + (this.state === 'sit' ? Math.max(0, ear) : 0)); }
  }
}
// ---------- frog ----------
class Frog {
  constructor() {
    this.group = new THREE.Group();
    const green = new THREE.Color('#5ccf5a'), belly = new THREE.Color('#c9f29a'), dark = new THREE.Color('#2f2a3a');
    const white = new THREE.Color('#ffffff'), pink = new THREE.Color('#ff9cc4'), leg = new THREE.Color('#48b84a');
    const geo = mergeColored([
      { geo: SPHERE, matrix: M(0, 0.2, 0, 0, 0, 0, 0.32, 0.22, 0.36), color: (v) => (v.y < -0.35 ? belly : green) },
      { geo: SPHERE, matrix: M(0.15, 0.4, 0.17, 0, 0, 0, 0.11), color: green },
      { geo: SPHERE, matrix: M(-0.15, 0.4, 0.17, 0, 0, 0, 0.11), color: green },
      { geo: SPHERE, matrix: M(0.16, 0.43, 0.24, 0, 0, 0, 0.07), color: white },
      { geo: SPHERE, matrix: M(-0.16, 0.43, 0.24, 0, 0, 0, 0.07), color: white },
      { geo: SPHERE, matrix: M(0.165, 0.44, 0.29, 0, 0, 0, 0.04), color: dark },
      { geo: SPHERE, matrix: M(-0.165, 0.44, 0.29, 0, 0, 0, 0.04), color: dark },
      { geo: SPHERE, matrix: M(0.2, 0.24, 0.27, 0, 0, 0, 0.05, 0.03, 0.03), color: pink },
      { geo: SPHERE, matrix: M(-0.2, 0.24, 0.27, 0, 0, 0, 0.05, 0.03, 0.03), color: pink },
      { geo: SPHERE, matrix: M(0, 0.22, 0.33, 0, 0, 0, 0.12, 0.02, 0.04), color: dark },          // smile
      { geo: SPHERE, matrix: M(0.28, 0.08, -0.12, 0, 0.4, 0, 0.12, 0.08, 0.24), color: leg },
      { geo: SPHERE, matrix: M(-0.28, 0.08, -0.12, 0, -0.4, 0, 0.12, 0.08, 0.24), color: leg },
      { geo: SPHERE, matrix: M(0.16, 0.04, 0.24, 0, 0, 0, 0.07, 0.04, 0.09), color: leg },
      { geo: SPHERE, matrix: M(-0.16, 0.04, 0.24, 0, 0, 0, 0.07, 0.04, 0.09), color: leg },
    ]);
    this.body = new THREE.Mesh(geo, gardenMat({}, { self: 0.1, glow: 0.2 }));
    this.body.castShadow = true;
    this.group.add(this.body);
    this.throat = new THREE.Mesh(SPHERE, new THREE.MeshLambertMaterial({ color: '#d9f7b0' }));
    this.throat.position.set(0, 0.13, 0.26);
    this.throat.scale.setScalar(0.001);
    this.group.add(this.throat);
    // when it rains he holds a leaf over his head
    this.leaf = new THREE.Mesh(mergeColored([
      { geo: SPHERE, matrix: M(0.3, 0.55, 0.05, 0, 0, -0.12, 0.022, 0.5, 0.022), color: new THREE.Color('#4c9c3f') },
      { geo: new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), matrix: M(0.16, 0.92, 0.05, 0, 0, 0.12, 0.62, 0.2, 0.56), color: (v) => _c.set('#c4f27a').lerp(leg, Math.abs(Math.sin(Math.atan2(v.z, v.x) * 4)) * 0.45) },
    ]), gardenMat({ side: THREE.DoubleSide }, { trans: 0.6, self: 0.1 }));
    this.leaf.castShadow = true;
    this.leaf.visible = false;
    this.group.add(this.leaf);
    this.group.scale.setScalar(1.3);
    this.pad = 0;
    this.pos = POND.pads[0].clone();
    this.from = new THREE.Vector3(); this.to = new THREE.Vector3();
    this.state = 'sit'; this.stateT = 0; this.rest = 0;
    this.croakIn = 4; this.croakT = 9;
    this.heading = 2.3;
  }

  update(dt, t, lady, cb) {
    this.stateT += dt;
    this.rest -= dt;
    let lift = 0;
    const d = Math.hypot(lady.x - this.pos.x, lady.z - this.pos.z);
    if (this.state === 'sit') {
      // croak now and then, louder when the ladybug is close: a clue to come and look
      this.croakIn -= dt;
      if (this.croakIn <= 0) {
        this.croakIn = 6 + Math.random() * 6;
        this.croakT = 0;
        cb.croak(clamp(1 - d / 26, 0, 1) * 0.22);
      }
      if (d < 7 && this.rest <= 0) {
        // jump to another lily pad
        const choices = [0, 1, 2].filter((i) => i !== this.pad);
        this.pad = choices[Math.floor(Math.random() * choices.length)];
        this.from.copy(this.pos);
        this.to.copy(POND.pads[this.pad]);
        this.heading = Math.atan2(this.to.x - this.from.x, this.to.z - this.from.z);
        this.state = 'jump'; this.stateT = 0;
        this.croakT = 0;
        cb.jump(this.pos);
      }
    } else if (this.state === 'jump') {
      const k = Math.min(1, this.stateT / 0.7);
      this.pos.lerpVectors(this.from, this.to, k);
      lift = Math.sin(k * Math.PI) * 1.1;
      if (k >= 1) {
        this.state = 'sit'; this.stateT = 0; this.rest = 2.5;
        this.heading = Math.atan2(lady.x - this.pos.x, lady.z - this.pos.z);
        cb.land(this.pos);
      }
    }
    this.croakT += dt;
    const puff = this.croakT < 0.45 ? Math.sin((this.croakT / 0.45) * Math.PI * 2) ** 2 : 0;
    this.throat.scale.set(0.13, 0.1, 0.1).multiplyScalar(0.3 + puff * 0.9);
    this.group.position.set(this.pos.x, this.pos.y + lift, this.pos.z);
    this.group.rotation.y = this.heading;
    this.body.rotation.x = this.state === 'jump' ? -0.4 * Math.cos(Math.min(1, this.stateT / 0.7) * Math.PI) : 0;
    this.body.scale.y = this.state === 'sit' ? 1 + Math.sin(t * 3) * 0.02 : 1;
  }
}

// ---------- rainbow ----------
function makeRainbow(radius, width, alpha, reverse) {
  const inner = radius - width / 2, outer = radius + width / 2;
  const geo = new THREE.RingGeometry(inner, outer, 96, 1, 0, Math.PI);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uOpacity: { value: 0 }, uInner: { value: inner }, uOuter: { value: outer }, uAlpha: { value: alpha }, uRev: { value: reverse ? 1 : 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uOpacity, uInner, uOuter, uAlpha, uRev; varying vec2 vP;
      vec3 hsv(float h){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return k; }
      void main(){
        float b = (length(vP) - uInner) / (uOuter - uInner);   // 0 inside edge, 1 outside edge
        float h = mix(0.78, 0.0, mix(b, 1.0 - b, uRev));        // violet inside, red outside
        vec3 c = mix(hsv(h), vec3(1.0), 0.28);
        float a = smoothstep(0.0, 0.12, b) * smoothstep(1.0, 0.88, b) * smoothstep(0.0, 7.0, vP.y);
        gl_FragColor = vec4(pow(c, vec3(2.2)), a * uOpacity * uAlpha);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -5;
  return m;
}

class Rainbow {
  constructor(scene) {
    this.group = new THREE.Group();
    this.arcs = [makeRainbow(21, 3.8, 0.75, false), makeRainbow(27, 2.2, 0.3, true)];
    for (const a of this.arcs) this.group.add(a);
    this.group.visible = false;
    this.t = 0; this.life = 0;
    scene.add(this.group);
  }
  get showing() { return this.group.visible; }
  show(rig, dir) {
    this.yaw = Math.atan2(dir.x, dir.z);
    this.t = 0; this.life = 45;
    this.group.visible = true;
    this.place(rig);
  }
  place(rig) {
    const x = rig.x + Math.sin(this.yaw) * 78, z = rig.z + Math.cos(this.yaw) * 78;
    const y = groundHeight(x, z) - 1.5; // feet on the hills, wherever it stands
    this.group.position.set(x, y, z);
    this.group.lookAt(rig.x, y, rig.z);
  }
  // It drifts slowly round to stay in front of her, so it is never lost behind her back.
  update(dt, rig, dir) {
    if (!this.group.visible) return;
    let d = Math.atan2(dir.x, dir.z) - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * (1 - Math.exp(-0.9 * dt));
    this.place(rig);
    this.t += dt;
    const o = Math.min(1, this.t / 3) * clamp((this.life - this.t) / 4, 0, 1);
    for (const a of this.arcs) a.material.uniforms.uOpacity.value = o;
    if (this.t > this.life) this.group.visible = false;
  }
}

// ---------- the director ----------
export class Surprises {
  // fx: { sparkles, words, sfx, say }
  constructor(scene, world, fx) {
    this.world = world;
    this.fx = fx;
    // the bunny family: mum, and up to three babies in white, caramel and grey
    this.bunny = new Bunny();
    this.babies = [
      new Bunny('#ffffff', '#ece4ee', 0.75, this.bunny, 1.1),
      new Bunny('#efd2b2', '#d8b38e', 0.7, this.bunny, 1.3),
      new Bunny('#e2dce8', '#c6bccf', 0.65, this.bunny, 2.4),
    ];
    [-1.1, 1.1, 0].forEach((side, i) => { this.babies[i].side = side; }); // either side of mum, one behind
    this.frog = new Frog();
    this.rainbowArc = new Rainbow(scene);
    scene.add(this.bunny.group, this.frog.group, ...this.babies.map((b) => b.group));
    this.playT = 0;
    this.nextRainbow = 150 + Math.random() * 90;
    this.frogWordAt = -1e9;
    this.later = [];
    this.goldT = 0;
  }

  // dress everybody for the weather
  dress(day) {
    for (const b of [this.bunny, ...this.babies]) b.scarf.visible = day === 'snow';
    this.frog.leaf.visible = day === 'rain';
  }

  after(sec, fn) { this.later.push({ at: this.playT + sec, fn }); }

  greet(word, at, size = 1.4) {
    this.fx.words.show(word, at, size);
    this.fx.say(word);
  }

  // The same for something up in the sky or all around: the card flies along above the ladybug.
  greetAlong(word, lady) {
    this.fx.words.show(word, _v.copy(lady).add(_a.set(0, 0.35, 0)), 0.9, lady);
    this.fx.say(word);
  }

  rainbow(rig, dir, lady) {
    this.rainbowArc.show(rig, dir);
    this.fx.sfx.magic(0.4);
    this.after(1.6, () => this.greetAlong(WORDS.rainbow, lady));
  }

  update(dt, t, S) {
    const playing = S.mode !== 'menu';
    if (playing) this.playT += dt;
    this.later = this.later.filter((l) => (this.playT >= l.at ? (l.fn(), false) : true));
    const { sparkles, sfx } = this.fx;

    // bunny
    const b = this.bunny;
    if (b.state === 'away' && playing) {
      b.wait -= dt;
      if (b.wait <= 0 && S.phase !== 'party') {
        b.appear(S.rig, S.dir);
        const n = 2 + (Math.random() < 0.5 ? 1 : 0); // two or three babies
        this.babies.forEach((baby, i) => { if (i < n) baby.tagAlong(0.25 + i * 0.3); });
        this.familySize = n + 1;
      }
    }
    b.update(dt, t, S.lady, S.dir, (p) => {
      S.hover = 3.6; // stop and say hello to the whole family
      sfx.boing();
      sfx.boing(0.35);
      sparkles.burst(_v.copy(p).add(new THREE.Vector3(0, 1, 0)), '#ffb3cf', 50, 2.4);
      this.fx.hearts.burst(_v.copy(p).add(new THREE.Vector3(0, 1.2, 0)), 12, 1.4, 1.2);
      this.after(0.5, () => this.greet(this.familySize > 1 ? WORDS.bunnies : WORDS.bunny, b.group.position.clone().add(new THREE.Vector3(0, 1.5, 0))));
    });

    for (const baby of this.babies) {
      baby.update(dt, t, S.lady, S.dir, (p) => {
        sfx.boing();
        this.fx.hearts.burst(_v.copy(p).add(new THREE.Vector3(0, 0.8, 0)), 6, 1.1, 0.9);
      });
    }
    S.lookAt = b.state === 'greet' ? b.group.position : null;

    // frog
    this.frog.update(dt, t, S.lady, {
      croak: (vol) => sfx.ribbit(vol),
      jump: (p) => {
        this.world.ripple(p.x, p.z);
        sfx.ribbit(0.25);
        if (this.playT - this.frogWordAt > 20) {
          this.frogWordAt = this.playT;
          S.hover = 2.5;
          this.after(0.9, () => this.greet(WORDS.frog, this.frog.pos.clone().add(new THREE.Vector3(0, 1.4, 0))));
        }
      },
      land: (p) => { sfx.splash(); this.world.ripple(p.x, p.z); sparkles.burst(_v.copy(p).add(new THREE.Vector3(0, 0.1, 0)), '#bfeaff', 30, 1.8); },
    });

    // rainbow now and then, all by itself
    this.rainbowArc.update(dt, S.rig, S.dir);
    if (playing && this.playT > this.nextRainbow && !this.rainbowArc.showing && S.phase === 'fly') {
      this.nextRainbow = this.playT + 180 + Math.random() * 120;
      this.rainbow(S.rig, S.dir, S.lady);
    }

    // golden flowers twinkle
    this.goldT += dt;
    if (this.goldT > 0.35) {
      this.goldT = 0;
      for (const f of this.world.flowers) {
        if (f.spec.colour === 'gold' && !f.grow) sparkles.burst(f.landPoint(_v).add(new THREE.Vector3(0, 0.15, 0)), '#ffe680', 3, 0.9);
      }
    }
  }
}
