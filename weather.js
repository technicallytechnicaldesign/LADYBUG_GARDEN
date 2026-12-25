// Things in the air: rain, snow, petals, stars, a sleepy moon and fireflies.
import * as THREE from './vendor/three.module.js';
import { U } from './materials.js';
import { glowTexture, clamp } from './util.js';
import { groundHeight } from './world.js';

const GLOW = glowTexture();

// Endless falling bits in a box that travels with the camera; all the movement is on the graphics chip.
class Falling {
  constructor(scene, { n, kind, colours, speed, sway, size, box = [26, 16, 26] }) {
    const pos = new Float32Array(n * 3), r = new Float32Array(n), col = new Float32Array(n * 3);
    const cs = colours.map((h) => new THREE.Color(h));
    for (let i = 0; i < n; i++) {
      pos.set([Math.random(), Math.random(), Math.random()], i * 3);
      r[i] = Math.random();
      cs[i % cs.length].toArray(col, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.n = n;
    this.mat = new THREE.ShaderMaterial({
      defines: { KIND: kind }, vertexColors: true, transparent: true, depthWrite: false,
      uniforms: {
        uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) },
        uSpeed: { value: speed }, uSway: { value: sway }, uSize: { value: size }, uScale: { value: 500 }, uOpacity: { value: 0 },
      },
      vertexShader: `attribute float r; uniform vec3 uCam, uBox; uniform float uTime, uSpeed, uSway, uSize, uScale;
        varying vec3 vC; varying float vR; varying float vA;
        void main(){
          vC = color; vR = r;
          vec3 p = position * uBox;
          p.y -= uTime * uSpeed * (0.75 + 0.5 * r);
          p.x += sin(uTime * (0.6 + r) + r * 40.0) * uSway;
          p.z += cos(uTime * (0.5 + r * 0.8) + r * 70.0) * uSway;
          p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vA = smoothstep(0.7, 2.0, -mv.z) * (1.0 - smoothstep(uBox.x * 0.36, uBox.x * 0.5, -mv.z));
          gl_PointSize = uSize * (0.7 + 0.6 * r) * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uOpacity, uTime; varying vec3 vC; varying float vR; varying float vA;
        void main(){
          vec2 q = gl_PointCoord - 0.5; float a;
          #if KIND == 0
            a = smoothstep(0.035, 0.0, abs(q.x)) * smoothstep(-0.5, 0.4, q.y) * smoothstep(0.5, 0.44, q.y) * 0.6;
          #elif KIND == 1
            a = smoothstep(0.5, 0.18, length(q)) * 0.95;
          #else
            float s = uTime * (0.8 + vR * 1.6) + vR * 50.0;
            q = mat2(cos(s), -sin(s), sin(s), cos(s)) * q;
            q.x /= 0.35 + 0.65 * abs(cos(s * 0.7 + vR * 9.0));       // tumbling
            float notch = smoothstep(0.0, 0.05, length(q - vec2(0.0, 0.46)) - 0.1);
            a = smoothstep(0.46, 0.42, length(vec2(q.x * 1.35, q.y))) * notch;
          #endif
          a *= vA * uOpacity;
          if (a < 0.01) discard;
          #if KIND == 2
            gl_FragColor = vec4(vC * (0.8 + 0.35 * gl_PointCoord.y), a);
          #else
            gl_FragColor = vec4(vC, a);
          #endif
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    scene.add(this.points);
  }
  update(cam, scale, amount) {
    this.points.visible = amount > 0.01;
    this.mat.uniforms.uCam.value.copy(cam);
    this.mat.uniforms.uScale.value = scale;
    this.mat.uniforms.uOpacity.value = amount;
  }
  setDensity(k) { this.points.geometry.setDrawRange(0, Math.floor(this.n * k)); }
}

class Stars {
  constructor(scene, n = 700) {
    const pos = new Float32Array(n * 3), r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const y = 0.06 + Math.random() * 0.94, a = Math.random() * Math.PI * 2, q = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * q * 400, y * 400, Math.sin(a) * q * 400], i * 3);
      r[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uOpacity: { value: 0 }, uScale: { value: 500 } },
      vertexShader: `attribute float r; uniform float uTime, uScale; varying float vT; varying float vR;
        void main(){ vR = r; vT = 0.6 + 0.4 * sin(uTime * (0.8 + r * 2.0) + r * 90.0);
          gl_PointSize = (0.006 + 0.014 * r * r * r) * uScale;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uOpacity; varying float vT; varying float vR;
        void main(){ float d = length(gl_PointCoord - 0.5);
          vec3 c = mix(vec3(1.0, 0.86, 0.95), vec3(0.8, 0.9, 1.0), fract(vR * 7.0));
          gl_FragColor = vec4(c, smoothstep(0.5, 0.05, d) * vT * uOpacity);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = -9;
    scene.add(this.points);
  }
  update(cam, scale, amount) {
    this.points.visible = amount > 0.01;
    this.points.position.copy(cam);
    this.mat.uniforms.uOpacity.value = amount;
    this.mat.uniforms.uScale.value = scale;
  }
}

// A round moon, fast asleep and smiling.
function moonTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const halo = g.createRadialGradient(256, 256, 110, 256, 256, 256);
  halo.addColorStop(0, 'rgba(255,240,205,0.55)'); halo.addColorStop(0.4, 'rgba(255,225,235,0.16)'); halo.addColorStop(1, 'rgba(255,225,235,0)');
  g.fillStyle = halo; g.fillRect(0, 0, 512, 512);
  const face = g.createRadialGradient(222, 216, 20, 256, 256, 134);
  face.addColorStop(0, '#fffdf2'); face.addColorStop(1, '#ffe9b8');
  g.fillStyle = face; g.beginPath(); g.arc(256, 256, 128, 0, 7); g.fill();
  g.fillStyle = 'rgba(240,205,150,0.35)';
  for (const [x, y, r] of [[196, 180, 17], [326, 200, 12], [300, 342, 15], [214, 346, 9]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,140,175,0.55)';
  for (const x of [188, 324]) { g.beginPath(); g.ellipse(x, 284, 21, 13, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#8a5a6e'; g.lineWidth = 8; g.lineCap = 'round';
  for (const x of [212, 300]) { g.beginPath(); g.arc(x, 246, 18, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
  g.beginPath(); g.arc(256, 276, 24, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

class Fireflies {
  constructor(scene, n = 130) {
    const pos = new Float32Array(n * 3), r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, q = Math.sqrt(Math.random()) * 44;
      const x = Math.cos(a) * q, z = Math.sin(a) * q;
      pos.set([x, groundHeight(x, z) + 0.5 + Math.random() * 3.6, z], i * 3);
      r[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: U.uTime, uOpacity: { value: 0 }, uScale: { value: 500 } },
      vertexShader: `attribute float r; uniform float uTime, uScale; varying float vB;
        void main(){ vec3 p = position; float k = uTime * (0.25 + r * 0.3) + r * 100.0;
          p += vec3(sin(k) + sin(k * 2.3) * 0.4, sin(k * 1.7) * 0.5, cos(k * 0.9) + cos(k * 2.1) * 0.4);
          vB = 0.12 + 0.88 * pow(0.5 + 0.5 * sin(uTime * (0.9 + r * 0.8) + r * 60.0), 2.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vB *= smoothstep(1.2, 4.0, -mv.z);   // never a big blur right in front of her
          gl_PointSize = 0.5 * uScale / max(0.3, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uOpacity; varying float vB;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = smoothstep(0.2, 0.05, d), halo = pow(max(0.0, 1.0 - d), 2.5);
          gl_FragColor = vec4(mix(vec3(0.75, 1.0, 0.18), vec3(1.0, 1.0, 0.8), core), (core + halo * 0.6) * vB * uOpacity);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);

    // a few bigger ones come along when she flies close
    this.friends = [];
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#e6ff6a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const a = (i / 12) * Math.PI * 2 + 0.3, q = i < 3 ? 5 + i * 2 : 8 + Math.random() * 24;
      // the first three hover on the way from the start to the first flower
      const x = i < 3 ? (i - 1) * 1.4 : Math.cos(a) * q, z = i < 3 ? 15.5 - i * 1.1 : Math.sin(a) * q;
      this.friends.push({ s, home: new THREE.Vector3(x, groundHeight(x, z) + 3 + Math.random() * 0.6, z), with: false, ph: Math.random() * 9 });
      s.position.copy(this.friends[i].home);
      scene.add(s);
    }
  }
  get following() { return this.friends.filter((f) => f.with).length; }
  // onJoin(position, how many are along now)
  update(dt, t, scale, amount, lady, playing, onJoin) {
    this.points.visible = amount > 0.01;
    this.mat.uniforms.uOpacity.value = amount;
    this.mat.uniforms.uScale.value = scale;
    let k = 0;
    for (const f of this.friends) {
      f.s.visible = amount > 0.01;
      if (!f.s.visible) { f.with = false; continue; }
      if (!f.with && playing && amount > 0.5 && f.s.position.distanceTo(lady) < 2.4) { f.with = true; onJoin(f.s.position, this.following); }
      const a = t * (0.9 + (k % 3) * 0.2) + f.ph;
      const tx = f.with ? lady.x + Math.cos(a) * (0.75 + (k % 4) * 0.16) : f.home.x + Math.sin(a * 0.5) * 0.8;
      const ty = f.with ? lady.y + 0.3 + Math.sin(a * 1.7) * 0.35 : f.home.y + Math.sin(a * 0.8) * 0.4;
      const tz = f.with ? lady.z + Math.sin(a) * (0.75 + (k % 4) * 0.16) : f.home.z + Math.cos(a * 0.6) * 0.8;
      const e = 1 - Math.exp(-3 * dt);
      f.s.position.x += (tx - f.s.position.x) * e;
      f.s.position.y += (ty - f.s.position.y) * e;
      f.s.position.z += (tz - f.s.position.z) * e;
      f.s.scale.setScalar(0.42 + 0.12 * Math.sin(t * 3 + f.ph));
      f.s.material.opacity = amount * (0.75 + 0.25 * Math.sin(t * 2.2 + f.ph));
      if (f.with) k++;
    }
  }
}

export class Weather {
  constructor(scene) {
    this.rain = new Falling(scene, { n: 900, kind: 0, colours: ['#e4f3ff', '#ffffff', '#ffd9ee'], speed: 11, sway: 0, size: 0.75 });
    this.snow = new Falling(scene, { n: 900, kind: 1, colours: ['#ffffff', '#ffffff', '#eef4ff'], speed: 1.1, sway: 0.7, size: 0.11 });
    this.petals = new Falling(scene, { n: 260, kind: 2, colours: ['#ff9ccc', '#ffc2e0', '#ffdcec', '#ff7ab8'], speed: 0.9, sway: 1.2, size: 0.2 });
    this.stars = new Stars(scene);
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexture(), transparent: true, depthWrite: false, fog: false }));
    this.moon.scale.setScalar(120);
    this.moon.renderOrder = -8;
    scene.add(this.moon);
    this.fireflies = new Fireflies(scene);
  }
  setDensity(k) { for (const f of [this.rain, this.snow, this.petals]) f.setDensity(k); }
  update(dt, t, cam, scale, a, lady, playing, onJoin) {
    this.rain.update(cam, scale, a.rain);
    this.snow.update(cam, scale, a.snowing);
    this.petals.update(cam, scale, a.petals);
    this.stars.update(cam, scale, a.stars);
    this.moon.visible = a.stars > 0.01;
    this.moon.material.opacity = clamp(a.stars, 0, 1);
    this.moon.position.set(cam.x - 95, cam.y + 76, cam.z - 260);
    this.fireflies.update(dt, t, scale, a.fireflies, lady, playing, onJoin);
  }
}
