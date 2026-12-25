// What kind of day is it in the garden? Picked each time the game opens, and it can change along the way.
import * as THREE from './vendor/three.module.js';
import { U } from './materials.js';

const base = {
  top: '#4aa3f5', mid: '#a5dafc', horizon: '#ffe6f2', fogNear: 45, fogFar: 150,
  sky: '#f2f6ff', ground: '#c4dca4', hemi: 1.75, sunCol: '#fff0d2', sun: 2.1, sunDir: [26, 46, -14],
  halo: '#fff3bf', haloSize: 90, cloud: '#ffffff', cloudLift: 0.6, halos: 1, critters: 1,
  rain: 0, snowing: 0, snow: 0, petals: 0, stars: 0, fireflies: 0, glow: 0, blossom: 0,
};
export const DAYS = {
  sunny: { ...base, weight: 38 },
  blossom: {
    ...base, weight: 14, word: { da: 'forår', en: 'spring', swatch: '#ff9ccc', icon: '\u{1F338}' },
    top: '#6db4f7', mid: '#cfe6ff', horizon: '#ffd3e8', petals: 1, blossom: 1, sunCol: '#fff0e4',
  },
  sunset: {
    ...base, weight: 14, word: { da: 'solnedgang', en: 'sunset', swatch: '#ff9a40', icon: '\u{1F307}' },
    top: '#6a78d8', mid: '#ff9fbd', horizon: '#ffd08a', sky: '#ffe3ea', ground: '#e9cf9c', hemi: 1.75,
    sunCol: '#ffc48a', sun: 2.7, sunDir: [-14, 21, -44], halo: '#ffdf94', haloSize: 170, cloud: '#ffb9cf', cloudLift: 0.55,
    next: ['night', 200],
  },
  night: {
    ...base, weight: 17, word: { da: 'nat', en: 'night', swatch: '#8f86ff', icon: '\u{1F319}' },
    top: '#1b2260', mid: '#3a3f92', horizon: '#8a6fb8', sky: '#a9b2ff', ground: '#4a5a86', hemi: 1.15,
    sunCol: '#c3ccff', sun: 0.95, sunDir: [-20, 34, -36], halo: '#c9c4ff', haloSize: 0, cloud: '#6a69b4', cloudLift: 0.22, halos: 0.75, critters: 0,
    stars: 1, fireflies: 1, glow: 1,
  },
  rain: {
    ...base, weight: 13, word: { da: 'regn', en: 'rain', swatch: '#73a9ff', icon: '\u{1F327}\u{FE0F}' },
    top: '#8aa4cf', mid: '#b4c6e2', horizon: '#dcd6ec', fogNear: 28, fogFar: 125, sky: '#e6ecff', ground: '#a9c49a',
    hemi: 1.95, sunCol: '#e9efff', sun: 0.8, halo: '#ffffff', haloSize: 0, cloud: '#b9c1da', cloudLift: 0.45, rain: 1, halos: 0.5, critters: 0,
    next: ['sunny', 130],   // it always clears up, and a rainbow comes
  },
  snow: {
    ...base, weight: 5, word: { da: 'sne', en: 'snow', swatch: '#a9cdf5', icon: '\u{2744}\u{FE0F}' },
    top: '#8fc0f0', mid: '#d3e6fb', horizon: '#fbe4f1', fogNear: 30, fogFar: 130, sky: '#f4f7ff', ground: '#dbe4f5',
    hemi: 1.75, sunCol: '#fff1e6', sun: 1.35, snowing: 1, snow: 1, halos: 0.12, critters: 0,
  },
};
const COLOURS = ['top', 'mid', 'horizon', 'sky', 'ground', 'sunCol', 'halo', 'cloud'];
const NUMBERS = ['fogNear', 'fogFar', 'hemi', 'sun', 'haloSize', 'cloudLift', 'rain', 'snowing', 'snow', 'petals', 'stars', 'fireflies', 'glow', 'blossom', 'halos', 'critters'];

// Something different from last time, except that plain sunshine may come twice.
export function pickDay(recent = [], month = new Date().getMonth(), rand = Math.random) {
  const [last, before] = recent;
  const pool = Object.entries(DAYS).filter(([name]) => name !== last || (name === 'sunny' && before !== 'sunny'));
  const weight = ([name, d]) => (name === 'snow' && (month === 11 || month < 2) ? 14 : d.weight); // snow is likelier in winter
  let r = rand() * pool.reduce((s, e) => s + weight(e), 0);
  for (const e of pool) { r -= weight(e); if (r <= 0) return e[0]; }
  return 'sunny';
}

// Holds the current look and eases it toward the day's look.
export class DayCycle {
  constructor(name) {
    this.now = { sunDir: new THREE.Vector3() };
    for (const k of COLOURS) this.now[k] = new THREE.Color();
    for (const k of NUMBERS) this.now[k] = 0;
    this.set(name, true);
  }
  set(name, instant = false) {
    this.name = DAYS[name] ? name : 'sunny';
    const d = DAYS[this.name];
    this.to = { sunDir: new THREE.Vector3(...d.sunDir).normalize() };
    for (const k of COLOURS) this.to[k] = new THREE.Color(d[k]);
    for (const k of NUMBERS) this.to[k] = d[k];
    this.t = 0;
    if (instant) this.ease(1);
  }
  get day() { return DAYS[this.name]; }
  ease(k) {
    for (const c of COLOURS) this.now[c].lerp(this.to[c], k);
    for (const n of NUMBERS) this.now[n] += (this.to[n] - this.now[n]) * k;
    this.now.sunDir.lerp(this.to.sunDir, k).normalize();
  }
  // returns the name of a new day when the weather turns
  update(dt, playing) {
    this.ease(1 - Math.exp(-0.45 * dt));
    U.uSnow.value = this.now.snow;
    U.uGlow.value = this.now.glow;
    U.uBlossom.value = this.now.blossom;
    if (playing) this.t += dt;
    const next = this.day.next;
    if (next && this.t > next[1]) { this.set(next[0]); return next[0]; }
    return null;
  }
}
