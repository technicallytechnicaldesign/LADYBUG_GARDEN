// Sparkle bursts, party confetti and the floating colour words.
import * as THREE from './vendor/three.module.js';
import { starTexture, dotTexture } from './util.js';

export class Sparkles {
  constructor(scene, max = 500) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.base = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.35, map: starTexture(), vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.next = 0;
  }
  burst(at, color, n = 40, speed = 2.2) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (this.next + 1) % this.max;
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      this.pos.set([at.x, at.y, at.z], k * 3);
      this.vel.set([v.x, v.y, v.z], k * 3);
      const mix = Math.random() < 0.4 ? new THREE.Color('#ffffff') : c;
      this.base.set([mix.r, mix.g, mix.b], k * 3);
      this.life[k] = 1;
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; continue; }
      this.life[i] -= dt * 0.8;
      const k = i * 3;
      this.vel[k + 1] -= dt * 1.2;
      for (let a = 0; a < 3; a++) { this.vel[k + a] *= 1 - dt * 1.5; this.pos[k + a] += this.vel[k + a] * dt; }
      const l = Math.max(0, this.life[i]);
      const tw = 0.6 + 0.4 * Math.sin(i * 7.3 + l * 30);
      for (let a = 0; a < 3; a++) this.col[k + a] = this.base[k + a] * l * tw;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

export class Confetti {
  constructor(scene, n = 350) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const palette = ['#ff8fc6', '#ffd23f', '#9ad8ff', '#b48cff', '#ffffff', '#ff5fa8', '#8fe38a'].map((h) => new THREE.Color(h));
    for (let i = 0; i < n; i++) palette[i % palette.length].toArray(col, i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.28, map: dotTexture(), vertexColors: true, alphaTest: 0.5 }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }
  start(center) {
    for (let i = 0; i < this.n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 9;
      this.pos.set([center.x + Math.cos(a) * r, center.y + 2 + Math.random() * 9, center.z + Math.sin(a) * r], i * 3);
      this.vel.set([(Math.random() - 0.5) * 0.6, -(0.6 + Math.random() * 0.8), (Math.random() - 0.5) * 0.6], i * 3);
    }
    this.points.visible = true;
  }
  stop() { this.points.visible = false; }
  update(dt, t) {
    if (!this.points.visible) return;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      this.pos[k] += (this.vel[k] + Math.sin(t * 2 + i) * 0.5) * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += (this.vel[k + 2] + Math.cos(t * 1.7 + i) * 0.5) * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

// The colour word as a little card: "lyserød · pink" with a swatch.
const wordCache = new Map();
function wordTexture(colour) {
  const key = colour.da + colour.en + (colour.icon || '');
  if (wordCache.has(key)) return wordCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.94)';
  g.beginPath();
  g.roundRect(16, 16, 480, 224, 110);
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = colour.swatch === '#ffffff' ? '#e9d8ee' : colour.swatch;
  g.stroke();
  if (colour.icon) {
    // a picture instead of a colour dot: bunny, frog, rainbow
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '104px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    g.fillText(colour.icon, 118, 136);
  } else {
    g.fillStyle = colour.swatch;
    g.beginPath(); g.arc(118, 128, 62, 0, Math.PI * 2); g.fill();
    if (colour.swatch === '#ffffff') { g.lineWidth = 6; g.strokeStyle = '#e1cfe8'; g.stroke(); }
  }
  g.fillStyle = '#5a2d52';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.font = '700 70px ui-rounded, "Nunito", "Trebuchet MS", sans-serif';
  g.fillText(colour.da, 200, 98);
  g.font = '600 52px ui-rounded, "Nunito", "Trebuchet MS", sans-serif';
  g.fillStyle = '#9b6390';
  g.fillText(colour.en, 202, 170);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  wordCache.set(key, t);
  return t;
}

export class Words {
  constructor(scene) { this.scene = scene; this.items = []; }
  show(colour, at, size = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wordTexture(colour), transparent: true, depthTest: false, depthWrite: false, fog: false }));
    s.renderOrder = 20;
    s.position.copy(at);
    s.scale.set(1.1 * size, 0.55 * size, 1);
    this.scene.add(s);
    this.items.push({ s, t: 0, y: at.y, rise: size });
  }
  update(dt) {
    for (const it of this.items) {
      it.t += dt;
      const k = it.t / 2.8;
      it.s.position.y = it.y + (0.5 + k * 0.8) * it.rise;
      it.s.material.opacity = k < 0.1 ? k * 10 : k > 0.75 ? Math.max(0, (1 - k) * 4) : 1;
    }
    this.items = this.items.filter((it) => {
      if (it.t < 2.8) return true;
      this.scene.remove(it.s); it.s.material.dispose();
      return false;
    });
  }
}
