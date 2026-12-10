// The ladybug: built facing +z, about half a unit long.
import * as THREE from './vendor/three.module.js';
import { easeOutBack } from './util.js';

export const SHELL_COLOURS = {
  pink: '#ff5fa8',
  red: '#e8322b',
  purple: '#a46bff',
  yellow: '#ffc21f',
};

const SHELL = { x: 0.24, y: 0.19, z: 0.29 };
// Spot directions on the shell, in the order they are earned.
const SPOT_DIRS = [
  [-0.45, 0.8, 0.38, -1], [0.45, 0.8, 0.38, 1],
  [-0.78, 0.55, -0.05, -1], [0.78, 0.55, -0.05, 1],
  [-0.42, 0.72, -0.56, -1], [0.42, 0.72, -0.56, 1],
  [0, 0.75, 0.66, 0],
];
export const SPOT_COUNT = SPOT_DIRS.length;

export class Ladybug {
  constructor() {
    this.group = new THREE.Group();
    this.inner = new THREE.Group();
    this.group.add(this.inner);
    const sphere = new THREE.SphereGeometry(1, 24, 16);
    const black = new THREE.MeshLambertMaterial({ color: '#2b2433' });
    const white = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    this.shellMat = new THREE.MeshPhongMaterial({ color: SHELL_COLOURS.pink, shininess: 70, specular: '#8a7a82', side: THREE.DoubleSide });

    const body = new THREE.Mesh(sphere, black);
    body.scale.set(0.2, 0.12, 0.26);
    body.position.y = -0.03;
    this.inner.add(body);

    const head = new THREE.Mesh(sphere, black);
    head.scale.setScalar(0.13);
    head.position.set(0, -0.01, 0.27);
    this.inner.add(head);

    this.eyes = new THREE.Group();
    this.inner.add(this.eyes);
    const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff8fc0' });
    const shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(sphere, white);
      eye.scale.setScalar(0.055);
      eye.position.set(s * 0.063, 0.035, 0.36);
      this.eyes.add(eye);
      const pupil = new THREE.Mesh(sphere, black);
      pupil.scale.setScalar(0.03);
      pupil.position.set(s * 0.066, 0.04, 0.405);
      this.eyes.add(pupil);
      const hl = new THREE.Mesh(sphere, shine);
      hl.scale.setScalar(0.011);
      hl.position.set(s * 0.074, 0.056, 0.432);
      this.eyes.add(hl);
      const cheek = new THREE.Mesh(sphere, cheekMat);
      cheek.scale.set(0.028, 0.017, 0.01);
      cheek.position.set(s * 0.1, -0.03, 0.37);
      cheek.lookAt(new THREE.Vector3(s * 0.4, -0.03, 0.9));
      this.inner.add(cheek);

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s * 0.04, 0.08, 0.33),
        new THREE.Vector3(s * 0.06, 0.2, 0.36),
        new THREE.Vector3(s * 0.14, 0.23, 0.45),
      );
      const ant = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.009, 5), black);
      this.inner.add(ant);
      const tip = new THREE.Mesh(sphere, black);
      tip.scale.setScalar(0.024);
      tip.position.copy(curve.getPoint(1));
      this.inner.add(tip);

      for (let i = 0; i < 3; i++) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.16, 5), black);
        leg.position.set(s * 0.15, -0.1, 0.1 - i * 0.1);
        leg.rotation.z = s * 0.9;
        this.inner.add(leg);
      }
    }

    // Shell halves hinge along the spine; translucent wings sit underneath.
    this.halves = [];
    const wingShape = new THREE.Shape();
    wingShape.absellipse(0.2, 0.12, 0.2, 0.08, 0, Math.PI * 2, false, -0.5);
    const wingGeo = new THREE.ShapeGeometry(wingShape, 20);
    wingGeo.rotateX(-Math.PI / 2);
    const wingMat = new THREE.MeshBasicMaterial({ color: '#eaf6ff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    this.spots = [];
    const spotMat = new THREE.MeshPhongMaterial({ color: '#1e1824', shininess: 60 });
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.02, 0);
      const geo = new THREE.SphereGeometry(1, 24, 12, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI, 0, Math.PI / 2);
      const half = new THREE.Mesh(geo, this.shellMat);
      half.scale.set(SHELL.x, SHELL.y, SHELL.z);
      half.position.x = s * 0.004;
      pivot.add(half);
      this.inner.add(pivot);

      const wingPivot = new THREE.Group();
      wingPivot.position.set(s * 0.02, 0.06, 0.05);
      const wing = new THREE.Mesh(wingGeo, wingMat);
      wing.scale.set(s, 1, 1);
      wingPivot.add(wing);
      wingPivot.visible = false;
      this.inner.add(wingPivot);
      this.halves.push({ s, pivot, wingPivot });
    }

    for (const [dx, dy, dz, side] of SPOT_DIRS) {
      const d = new THREE.Vector3(dx, dy, dz).normalize();
      const p = new THREE.Vector3(d.x * SHELL.x, d.y * SHELL.y, d.z * SHELL.z).multiplyScalar(1.01);
      const nrm = new THREE.Vector3(d.x / SHELL.x, d.y / SHELL.y, d.z / SHELL.z).normalize();
      const spot = new THREE.Mesh(sphere, spotMat);
      spot.position.copy(p);
      spot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
      spot.visible = false;
      spot.userData = { t: -1, out: false };
      const parent = side === 0 ? this.inner : this.halves[side < 0 ? 0 : 1].pivot;
      if (side === 0) spot.position.y += 0.02;
      parent.add(spot);
      this.spots.push(spot);
    }

    this.open = 0;        // how far the shell is open, 0..1
    this.openTarget = 0.18;
    this.flapT = 9;       // time since tap-flap
    this.wiggleT = 9;     // time since happy wiggle
    this.spinT = 9;       // time since a celebration roll
    this.blinkT = 2;
    this.count = 0;
  }

  setColour(name) { this.shellMat.color.set(SHELL_COLOURS[name] || SHELL_COLOURS.pink); }

  flap() { this.flapT = 0; }
  wiggle() { this.wiggleT = 0; }
  spin() { this.spinT = 0; }

  addSpot() {
    if (this.count >= SPOT_COUNT) return;
    const s = this.spots[this.count++];
    s.visible = true;
    s.userData.t = 0;
    s.userData.out = false;
  }

  clearSpots(stagger = 0.15) {
    this.spots.forEach((s, i) => {
      if (!s.visible) return;
      s.userData.out = true;
      s.userData.t = -i * stagger;
    });
    this.count = 0;
  }

  update(dt, t, flying) {
    this.flapT += dt; this.wiggleT += dt; this.spinT += dt;
    const flapping = this.flapT < 0.7;
    const target = flapping ? 1 : flying ? this.openTarget : 0;
    this.open += (target - this.open) * Math.min(1, dt * 8);
    const showWings = this.open > 0.12;
    for (const h of this.halves) {
      h.pivot.rotation.z = h.s * this.open * 0.95;
      h.pivot.rotation.x = this.open * 0.25;
      h.wingPivot.visible = showWings;
      h.wingPivot.rotation.z = h.s * (0.15 + Math.sin(t * (flapping ? 55 : 40)) * 0.55) * Math.min(1, this.open * 2);
    }

    // hop on tap, wiggle on landing, roll in the party
    const hop = flapping ? Math.sin((this.flapT / 0.7) * Math.PI) * 0.25 : 0;
    this.inner.position.y = hop + (flying ? Math.sin(t * 3) * 0.035 : 0);
    this.inner.rotation.y = this.wiggleT < 1.4 ? Math.sin(this.wiggleT * 16) * 0.3 * (1 - this.wiggleT / 1.4) : 0;
    this.inner.rotation.z = this.spinT < 1.2 ? (this.spinT / 1.2) * Math.PI * 2 : 0;

    // blink
    this.blinkT -= dt;
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3;
    this.eyes.scale.y = this.blinkT < 0.12 ? 0.15 : 1;

    for (const s of this.spots) {
      const u = s.userData;
      if (!s.visible) continue;
      u.t += dt;
      if (u.out) {
        const k = Math.min(1, Math.max(0, u.t) / 0.3);
        const sc = 1 - k;
        s.scale.set(0.066 * sc, 0.066 * sc, 0.018 * sc);
        if (k >= 1) s.visible = false;
      } else {
        const k = Math.min(1, u.t / 0.45);
        const sc = Math.max(0.001, easeOutBack(k));
        s.scale.set(0.066 * sc, 0.066 * sc, 0.018 * sc);
      }
    }
  }
}
