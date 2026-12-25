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
  if (colour.draw) colour.draw(g);
  else if (colour.icon) {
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
  if (g.measureText(colour.da).width > 270) g.font = `700 ${Math.floor(70 * 270 / g.measureText(colour.da).width)}px ui-rounded, "Nunito", "Trebuchet MS", sans-serif`;
  g.fillText(colour.da, 200, 98);
  g.font = '600 52px ui-rounded, "Nunito", "Trebuchet MS", sans-serif';
  g.fillStyle = '#9b6390';
  if (g.measureText(colour.en).width > 264) g.font = `600 ${Math.floor(52 * 264 / g.measureText(colour.en).width)}px ui-rounded, "Nunito", "Trebuchet MS", sans-serif`;
  g.fillText(colour.en, 202, 170);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  wordCache.set(key, t);
  return t;
}

export class Words {
  constructor(scene) { this.scene = scene; this.items = []; }
  // along: a moving point (the ladybug) to travel with, so she never flies into the card
  show(colour, at, size = 1, along = null) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wordTexture(colour), transparent: true, depthTest: false, depthWrite: false, fog: false }));
    s.renderOrder = 20;
    s.position.copy(at);
    s.scale.set(1.1 * size, 0.55 * size, 1);
    this.scene.add(s);
    this.items.push({ s, t: 0, y: at.y, rise: size, along, off: along ? at.clone().sub(along) : null });
  }
  update(dt) {
    for (const it of this.items) {
      it.t += dt;
      const k = it.t / 2.8;
      if (it.along) { it.s.position.copy(it.along).add(it.off); it.y = it.s.position.y; }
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

// Little hearts that float up and fade: on pink flowers, when she flaps, at parties.
function heartTexture(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.scale(size / 64, size / 64);
  g.beginPath();
  g.moveTo(32, 56);
  g.bezierCurveTo(6, 38, 2, 22, 12, 13);
  g.bezierCurveTo(21, 5, 30, 10, 32, 18);
  g.bezierCurveTo(34, 10, 43, 5, 52, 13);
  g.bezierCurveTo(62, 22, 58, 38, 32, 56);
  g.closePath();
  g.fillStyle = '#ffffff';
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const HEART_PINKS = ['#ff4f9e', '#ff7ab8', '#ff3d7f', '#ff9ccc', '#ff6fb1'].map((h) => new THREE.Color(h));

export class Hearts {
  constructor(scene, max = 240) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.alpha = new Float32Array(max);
    this.size = new Float32Array(max);
    this.life = new Float32Array(max);
    this.base = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: heartTexture() }, scale: { value: 500 } },
      vertexColors: true, transparent: true, depthWrite: false,
      vertexShader: `attribute float alpha; attribute float size; uniform float scale; varying float vA; varying vec3 vC;
        void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying float vA; varying vec3 vC;
        void main(){ vec4 t = texture2D(map, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y));
          if (t.a * vA < 0.01) discard;
          gl_FragColor = vec4(vC * t.rgb, t.a * vA);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    scene.add(this.points);
    this.next = 0;
  }
  burst(at, n = 10, speed = 1.2, big = 1) {
    for (let i = 0; i < n; i++) {
      const k = this.next; this.next = (this.next + 1) % this.max;
      const a = Math.random() * Math.PI * 2, r = Math.random() * speed * 0.6;
      this.pos.set([at.x, at.y, at.z], k * 3);
      this.vel.set([Math.cos(a) * r, speed * (0.5 + Math.random() * 0.6), Math.sin(a) * r], k * 3);
      HEART_PINKS[Math.floor(Math.random() * HEART_PINKS.length)].toArray(this.col, k * 3);
      this.base[k] = (0.15 + Math.random() * 0.12) * big;
      this.life[k] = 1;
    }
  }
  // scale: pixels per world unit at distance 1 (drawing-buffer height / (2 tan(fov/2)))
  update(dt, t, scale) {
    this.material.uniforms.scale.value = scale;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt / 2.4;
      const k = i * 3;
      this.vel[k] *= 1 - dt * 1.2; this.vel[k + 2] *= 1 - dt * 1.2;
      this.vel[k + 1] = this.vel[k + 1] * (1 - dt * 0.8) + dt * 0.15;
      this.pos[k] += (this.vel[k] + Math.sin(t * 3 + i) * 0.25) * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      const l = Math.max(0, this.life[i]), age = 1 - l;
      this.alpha[i] = Math.min(1, l * 2.5);
      this.size[i] = this.base[i] * Math.min(1, age * 8) * (1 + 0.08 * Math.sin(t * 9 + i));
    }
    const at = this.points.geometry.attributes;
    at.position.needsUpdate = at.alpha.needsUpdate = at.size.needsUpdate = at.color.needsUpdate = true;
  }
}
