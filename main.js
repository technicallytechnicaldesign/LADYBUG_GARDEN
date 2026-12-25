// Ladybug Garden: fly where you look, land on flowers, collect seven spots.
import * as THREE from './vendor/three.module.js';
import { World, groundHeight, GRASS_COUNT } from './world.js';
import { Ladybug, SPOT_COUNT } from './ladybug.js';
import { Sfx, sayColour } from './audio.js';
import { HeadTracker, StereoRenderer } from './cardboard.js';
import { Sparkles, Confetti, Words, Hearts } from './effects.js';
import { Surprises } from './surprises.js';
import { DayCycle, DAYS, pickDay } from './days.js';
import { Weather } from './weather.js';
import { Guests, GUEST_WORDS, pickGuest } from './guests.js';
import { Crows } from './crows.js';
import { clamp, easeInOut, glowTexture } from './util.js';

const params = new URLSearchParams(location.search);
const BREAK_MINUTES = Number(params.get('break') || 10); // Cardboard sessions end with a rest screen
const SPEED = 2.3;      // units per second: slow and floaty
const FOLLOW = 2.1;     // how far ahead of the camera the ladybug flies
const BOUND = 40;       // soft edge of the garden

// ---------- setup ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let DPR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 700);
const world = new World(scene);
const bug = new Ladybug();
scene.add(bug.group);
bug.group.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#3b2b45', transparent: true, opacity: 0.4, depthWrite: false }),
);
scene.add(shadow);
const sparkles = new Sparkles(scene);
const confetti = new Confetti(scene);
const words = new Words(scene);
const hearts = new Hearts(scene);
const sfx = new Sfx();
const head = new HeadTracker();
const stereo = new StereoRenderer(renderer, { distort: !params.has('nodistort') });
const surprises = new Surprises(scene, world, { sparkles, words, sfx, hearts, say: sayColour });

// ---------- what kind of day is it? ----------
// ?day=night and ?guest=whale choose by hand, for showing somebody or for testing.
const recall = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
const weather = new Weather(scene);
const guests = new Guests(scene, world, { sparkles, sfx, hearts }, surprises);
const crows = new Crows(scene, { sparkles, sfx, hearts }, surprises);
const day = new DayCycle('sunny');
let entered = false; // the word for the day is said once, a moment after take-off
function openGarden() {
  const recent = recall('lg-days'), lastGuest = recall('lg-guest')[0];
  const name = DAYS[params.get('day')] ? params.get('day') : pickDay(recent);
  const guest = params.get('guest') || pickGuest(name, lastGuest);
  day.set(name, true);
  sfx.setDay(name);
  surprises.dress(name);
  guests.invite(guest);
  entered = false;
  try {
    localStorage.setItem('lg-days', JSON.stringify([name, ...recent].slice(0, 2)));
    localStorage.setItem('lg-guest', JSON.stringify([guest]));
  } catch (e) { /* private browsing: every visit is a fresh surprise */ }
}
openGarden();

// ---------- picture quality ----------
// Starts at the prettiest and steps down by itself if the device can't keep up.
const LEVELS = [
  { dpr: 2, grass: 1, shadows: true, air: 1 },
  { dpr: 1.5, grass: 0.6, shadows: true, air: 0.8 },
  { dpr: 1.25, grass: 0.35, shadows: false, air: 0.55 },
];
let level = 0;
function setQuality(i) {
  level = clamp(i, 0, LEVELS.length - 1);
  applyQuality();
  resize();
}
function applyQuality() {
  const q = LEVELS[level], cb = S.mode === 'cardboard'; // Cardboard draws everything twice
  DPR = Math.min(window.devicePixelRatio || 1, q.dpr);
  renderer.setPixelRatio(DPR);
  world.grass.count = Math.floor(GRASS_COUNT * q.grass * (cb ? 0.5 : 1));
  world.sun.castShadow = q.shadows && !cb;
  weather.setDensity(q.air * (cb ? 0.6 : 1));
}
const pace = { t: 0, n: 0, slow: 0 };
function watchPace(raw) {
  if (raw > 0.25 || document.hidden || S.mode === 'menu') { pace.t = pace.n = 0; return; } // a pause, not slowness
  pace.t += raw; pace.n++;
  if (pace.t < 2) return;
  pace.slow = pace.t / pace.n > 0.027 ? pace.slow + 1 : 0; // under about 37 frames a second
  pace.t = pace.n = 0;
  if (pace.slow >= 2 && level < LEVELS.length - 1) { pace.slow = 0; setQuality(level + 1); }
}

const S = {
  mode: 'menu',          // menu | flat | cardboard
  phase: 'fly',          // fly | landing | perched | takeoff | party
  phaseT: 0,
  rig: new THREE.Vector3(0, 4.2, 21),
  dir: new THREE.Vector3(0, -0.05, -1).normalize(),
  yaw: 0, pitch: -0.1, yawRate: 0, bank: 0,
  lady: new THREE.Vector3(),
  from: new THREE.Vector3(),
  perch: new THREE.Vector3(),
  flower: null, lastFlower: null, newVisit: false, spotGiven: false,
  spots: 0, dance: 0, partyMarks: new Set(),
  headOffset: new THREE.Quaternion(), headOffsetSet: false, cardboardStart: 0,
  hover: 0, lookAt: null, aside: 0, // a surprise can make her pause, step aside and look
};

// ---------- helpers ----------
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _qd = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const FWD = new THREE.Vector3(0, 0, -1);
const _px = new THREE.Vector2();

function formulaLady(out) {
  out.copy(S.rig).addScaledVector(S.dir, FOLLOW).add(_v2.set(0, -0.75, 0));
  // when she pauses for a surprise she moves to one side so it is not hidden behind her
  if (S.aside > 0.001) out.add(_v2.set(S.dir.z, 0, -S.dir.x).normalize().multiplyScalar(1.1 * S.aside)).add(_v2.set(0, 0.35 * S.aside, 0));
  return out;
}
function rigTargetFor(perch, out) {
  _v.set(S.dir.x, 0, S.dir.z).normalize();
  const k = S.flower?.giant ? 1.5 : 1; // stand further back from a giant
  return out.copy(perch).addScaledVector(_v, -2.6 * k).add(_v2.set(0, 1.6 * k, 0));
}
function updateHud() {
  document.querySelectorAll('#spots i').forEach((el, i) => el.classList.toggle('on', i < S.spots));
}

// ---------- input ----------
const steer = { active: false, x: 0, y: 0, downT: 0, downX: 0, downY: 0, moved: false };
const keys = new Set();

function flap() {
  bug.flap();
  sfx.flap();
  hearts.burst(_v.copy(S.lady).add(_v2.set(0, 0.2, 0)), 3, 0.9, 0.8);
}

canvas.addEventListener('pointerdown', (e) => {
  if (S.mode === 'menu') return;
  if (S.mode === 'cardboard') { flap(); return; } // the Cardboard button taps the screen
  steer.active = true;
  steer.downT = performance.now();
  steer.downX = e.clientX; steer.downY = e.clientY;
  steer.moved = false;
  setSteer(e);
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!steer.active) return;
  if (Math.hypot(e.clientX - steer.downX, e.clientY - steer.downY) > 14) steer.moved = true;
  setSteer(e);
});
const endSteer = () => {
  if (!steer.active) return;
  steer.active = false;
  if (!steer.moved && performance.now() - steer.downT < 260) flap();
};
canvas.addEventListener('pointerup', endSteer);
canvas.addEventListener('pointercancel', endSteer);
function setSteer(e) {
  steer.x = clamp((e.clientX - innerWidth / 2) / (innerWidth / 2), -1, 1);
  steer.y = clamp((e.clientY - innerHeight / 2) / (innerHeight / 2), -1, 1);
}
addEventListener('keydown', (e) => {
  keys.add(e.key);
  if (e.key === ' ' && S.mode !== 'menu') { flap(); e.preventDefault(); }
  if (e.key === 'Escape' && S.mode !== 'menu') toMenu();
});
addEventListener('keyup', (e) => keys.delete(e.key));

// Flat steering: hold a finger left/right/up/down of the middle (or use arrow keys).
function flatSteer(dt) {
  let tx = 0, ty = 0;
  const held = steer.active && (steer.moved || performance.now() - steer.downT > 160);
  if (held) {
    const dz = (v) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
    tx = dz(steer.x); ty = dz(steer.y);
  }
  if (keys.has('ArrowLeft') || keys.has('a')) tx = -1;
  if (keys.has('ArrowRight') || keys.has('d')) tx = 1;
  if (keys.has('ArrowUp') || keys.has('w')) ty = -1;
  if (keys.has('ArrowDown') || keys.has('s')) ty = 1;

  let target = -tx * 1.1;
  // near the edge, gently turn back toward the middle
  const r = Math.hypot(S.rig.x, S.rig.z);
  const push = THREE.MathUtils.smoothstep(r, BOUND - 6, BOUND + 2);
  if (push > 0 && tx === 0) {
    const toCenter = Math.atan2(S.rig.x, S.rig.z); // yaw that faces the centre
    let diff = toCenter - S.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    target += clamp(diff, -1, 1) * push * 0.9;
  }
  S.yawRate += (target - S.yawRate) * Math.min(1, dt * 4);
  S.yaw += S.yawRate * dt;
  let pitchTarget = ty !== 0 ? -ty * 0.42 : -0.1;
  if (ty === 0 && (S.phase === 'landing' || S.phase === 'perched')) {
    // on a flower, look down at the ladybug
    const dx = S.lady.x - S.rig.x, dz = S.lady.z - S.rig.z;
    pitchTarget = clamp(Math.atan2(S.lady.y - S.rig.y, Math.hypot(dx, dz)) + 0.05, -0.7, 0);
  } else if (ty === 0 && S.lookAt) {
    const dx = S.lookAt.x - S.rig.x, dz = S.lookAt.z - S.rig.z;
    pitchTarget = clamp(Math.atan2(S.lookAt.y + 0.6 - S.rig.y, Math.hypot(dx, dz)), -0.75, 0);
  }
  S.pitch += (pitchTarget - S.pitch) * Math.min(1, dt * 2.2);
  _e.set(S.pitch, S.yaw, -S.yawRate * 0.05, 'YXZ');
  camera.quaternion.setFromEuler(_e);
}

function cardboardLook(dt) {
  if (!head.ready) { flatSteer(dt); return; } // desktop testing: steer by mouse
  head.read(_qd);
  if (!S.headOffsetSet) {
    _v.copy(FWD).applyQuaternion(_qd);
    const devYaw = Math.atan2(-_v.x, -_v.z);
    S.headOffset.setFromAxisAngle(_v2.set(0, 1, 0), S.yaw - devYaw);
    S.headOffsetSet = true;
    camera.quaternion.copy(S.headOffset).multiply(_qd);
  }
  _q.copy(S.headOffset).multiply(_qd);
  camera.quaternion.slerp(_q, 0.75); // tiny bit of smoothing against sensor jitter
  _v.copy(FWD).applyQuaternion(camera.quaternion);
  S.yaw = Math.atan2(-_v.x, -_v.z);
}

// ---------- game flow ----------
function startLanding(f) {
  S.phase = 'landing';
  S.phaseT = 0;
  S.flower = f;
  S.newVisit = !f.visited;
  S.spotGiven = false;
  S.from.copy(S.lady);
}

function onPerch() {
  const f = S.flower;
  f.bloom();
  bug.wiggle();
  sfx.chime(S.spots);
  sparkles.burst(S.perch, f.colour.swatch, 45);
  words.show(f.colour, _v.copy(S.perch).add(_v2.set(0, 0.7, 0)));
  setTimeout(() => sayColour(f.colour), 420);
  if (S.newVisit) f.visited = true;
  if (f.giant) {
    hearts.burst(_v.copy(S.perch), 30, 2, 1.6);
    sfx.magic(0.3);
    surprises.after(2.9, () => surprises.greetAlong(GUEST_WORDS.giant, S.lady));
  }
  if (f.spec.colour === 'pink') hearts.burst(_v.copy(S.perch).add(_v2.set(0, 0.3, 0)), 14, 1.3); // her favourite
  if (f.spec.colour === 'gold') {
    sfx.magic(0.3);
    sparkles.burst(S.perch, '#ffd23f', 120, 3.5);
  }
}

function startParty() {
  S.phase = 'party';
  S.phaseT = 0;
  S.partyMarks.clear();
  sfx.party();
  confetti.start(S.rig);
  document.body.classList.add('party');
}

function step(dt, t) {
  S.phaseT += dt;
  const flatish = S.mode !== 'cardboard';
  if (S.mode === 'menu') {
    S.yaw += dt * 0.12;
    _e.set(-0.08, S.yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(_e);
  } else if (flatish) flatSteer(dt);
  else cardboardLook(dt);

  // flight direction follows the view, smoothly and with limited up/down
  _v.copy(FWD).applyQuaternion(camera.quaternion);
  const yaw = Math.atan2(-_v.x, -_v.z);
  // the flat camera looks slightly down at the ladybug; that tilt should not make her sink
  const pitch = clamp(Math.asin(clamp(_v.y, -1, 1)) + (flatish ? 0.1 : 0), -0.5, 0.42);
  const desired = _v2.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const prevYaw = Math.atan2(-S.dir.x, -S.dir.z);
  _q.setFromUnitVectors(S.dir, desired);
  _qi.identity().slerp(_q, 1 - Math.exp(-2.6 * dt));
  S.dir.applyQuaternion(_qi).normalize();
  let dyaw = Math.atan2(-S.dir.x, -S.dir.z) - prevYaw;
  dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
  S.bank += (clamp(-dyaw / Math.max(dt, 1e-3) * 0.5, -0.55, 0.55) - S.bank) * Math.min(1, dt * 5);

  const tmp = new THREE.Vector3();
  const ph = S.phase;
  if (S.mode === 'menu') {
    formulaLady(S.lady);
  } else if (ph === 'fly' || ph === 'party' || ph === 'takeoff') {
    let speed = SPEED * (ph === 'party' ? 0.7 : 1);
    if (ph === 'takeoff') speed *= 0.25 + 0.75 * easeInOut(Math.min(1, S.phaseT / 0.9));
    S.hover = Math.max(0, S.hover - dt);
    S.aside += ((S.hover > 0 ? 1 : 0) - S.aside) * Math.min(1, dt * 3);
    if (S.hover > 0) speed *= 0.15;
    const move = new THREE.Vector3().copy(S.dir);
    formulaLady(S.lady);

    // a gentle pull toward a flower she is heading for
    if (ph === 'fly') {
      let best = null, bestW = 0;
      for (const f of world.flowers) {
        if (f === S.lastFlower || f.grow) continue;
        f.landPoint(tmp).sub(S.lady);
        const d = tmp.length();
        if (d > 14 || d < 1e-3) continue;
        // judge only left/right: small children can't aim up and down well
        const ang = Math.abs(Math.atan2(Math.sin(Math.atan2(-tmp.x, -tmp.z) - Math.atan2(-S.dir.x, -S.dir.z)), Math.cos(Math.atan2(-tmp.x, -tmp.z) - Math.atan2(-S.dir.x, -S.dir.z))));
        if (ang > 0.75) continue;
        const w = (1 - ang / 0.75) * (1 - d / 14) * (f.visited ? 0.5 : 1);
        if (w > bestW) { bestW = w; best = f; }
      }
      if (best) move.lerp(best.landPoint(tmp).sub(S.lady).normalize(), Math.min(0.85, bestW * 1.3)).normalize();
    }
    // drift back to flower-head height when not deliberately climbing or diving
    const above = S.lady.y - groundHeight(S.lady.x, S.lady.z);
    move.y += clamp((3.3 - above) * 0.12, -0.3, 0.3);
    move.normalize();
    // soft edge
    const r = Math.hypot(S.rig.x, S.rig.z);
    const push = THREE.MathUtils.smoothstep(r, BOUND - 3, BOUND + 5);
    if (push > 0) { move.x -= (S.rig.x / r) * push * 1.3; move.z -= (S.rig.z / r) * push * 1.3; move.normalize(); }

    S.rig.addScaledVector(move, speed * dt);
    formulaLady(S.lady);
    const gh = groundHeight(S.lady.x, S.lady.z);
    if (S.lady.y < gh + 0.7) { S.rig.y += gh + 0.7 - S.lady.y; }
    if (S.lady.y > 10) { S.rig.y -= S.lady.y - 10; }
    formulaLady(S.lady);

    if (ph === 'takeoff') {
      const k = easeInOut(Math.min(1, S.phaseT / 0.9));
      S.lady.lerpVectors(S.from, S.lady, k);
      if (S.phaseT >= 0.9) {
        if (S.spots >= SPOT_COUNT) startParty();
        else { S.phase = 'fly'; S.phaseT = 0; }
      }
    }

    if (S.lastFlower && S.lastFlower.landPoint(tmp).distanceTo(S.lady) > 4) S.lastFlower = null;

    if (ph === 'fly') {
      for (const f of world.flowers) {
        if (f === S.lastFlower || f.grow) continue;
        if (f.landPoint(tmp).distanceTo(S.lady) < (f.giant ? 2.6 : 1.25 * f.size)) { startLanding(f); break; }
      }
    }

    if (ph === 'party') partyStep(t);
  } else if (ph === 'landing') {
    const k = Math.min(1, S.phaseT / 0.9);
    S.flower.landPoint(S.perch);
    S.perch.y += 0.08;
    S.lady.lerpVectors(S.from, S.perch, easeInOut(k));
    S.lady.y += Math.sin(k * Math.PI) * 0.3;
    S.rig.lerp(rigTargetFor(S.perch, tmp), 1 - Math.exp(-2.8 * dt));
    if (k >= 1) { S.phase = 'perched'; S.phaseT = 0; onPerch(); }
  } else if (ph === 'perched') {
    S.flower.landPoint(S.perch);
    S.perch.y += 0.08;
    S.lady.copy(S.perch);
    S.rig.lerp(rigTargetFor(S.perch, tmp), 1 - Math.exp(-2.8 * dt));
    if (S.newVisit && !S.spotGiven && S.phaseT > 0.55) {
      S.spotGiven = true;
      bug.addSpot();
      S.spots++;
      sfx.pop();
      sparkles.burst(_v.copy(S.lady).add(_v2.set(0, 0.25, 0)), '#ff8fc6', 18, 1.4);
      updateHud();
    }
    if (S.phaseT > (S.newVisit ? 2.3 : 1.5)) {
      S.phase = 'takeoff'; S.phaseT = 0;
      S.from.copy(S.lady);
      S.lastFlower = S.flower;
    }
  }

  // ladybug pose
  bug.group.position.copy(S.lady);
  const look = _v.set(S.dir.x, ph === 'perched' ? 0 : S.dir.y * 0.6, S.dir.z).normalize();
  bug.group.lookAt(_v2.copy(S.lady).add(look));
  bug.group.rotateZ(ph === 'perched' ? 0 : S.bank);
  const flying = !(ph === 'perched' || (ph === 'landing' && S.phaseT > 0.55)) || S.mode === 'menu';
  bug.update(dt, t, flying);

  const gh = groundHeight(S.lady.x, S.lady.z);
  shadow.position.set(S.lady.x, gh + 0.04, S.lady.z);
  const hgt = S.lady.y - gh;
  shadow.scale.setScalar(clamp(1.3 - hgt * 0.1, 0.5, 1.3));
  shadow.material.opacity = clamp(0.5 - hgt * 0.04, 0.12, 0.5);

  S.dance += ((ph === 'party' && S.phaseT < 8 ? 1 : 0) - S.dance) * Math.min(1, dt * 3);
  camera.position.copy(S.rig);
}

function partyStep(t) {
  const at = (sec, fn) => { if (S.phaseT >= sec && !S.partyMarks.has(sec)) { S.partyMarks.add(sec); fn(); } };
  at(0.4, () => bug.spin());
  at(2.8, () => bug.spin());
  at(5.2, () => bug.spin());
  for (const s of [0.2, 1.1, 2.0, 2.9, 3.8, 4.7, 5.6, 6.5]) {
    at(s, () => {
      const f = world.flowers[Math.floor(Math.random() * world.flowers.length)];
      sparkles.burst(f.landPoint(new THREE.Vector3()), f.colour.swatch, 50, 3);
      hearts.burst(_v.copy(S.lady).add(_v2.set((Math.random() - 0.5) * 3, 0.5, (Math.random() - 0.5) * 3)), 6, 1.6, 1.3);
    });
  }
  at(7.4, () => {
    bug.clearSpots(0.12);
    for (let i = 0; i < SPOT_COUNT; i++) sfx.unpop(i * 0.12);
    S.spots = 0;
    updateHud();
  });
  at(8.2, () => { world.newFlowers(); sfx.whoosh(); });
  at(9.0, () => surprises.rainbow(S.rig, S.dir, S.lady));
  at(10.5, () => {
    S.phase = 'fly'; S.phaseT = 0;
    confetti.stop();
    document.body.classList.remove('party');
  });
}

// ---------- modes ----------
const menu = document.getElementById('menu');
const hud = document.getElementById('hud');
const cbBar = document.getElementById('cbbar');
const rest = document.getElementById('rest');
let wakeLock = null;

function resize() {
  const w = innerWidth, h = innerHeight;
  applyQuality();
  renderer.setSize(w, h);
  if (S.mode === 'cardboard') {
    camera.fov = 90;
    camera.aspect = w / 2 / h;
    stereo.setSize(w, h, DPR);
  } else {
    camera.fov = w < h ? 80 : 68;
    camera.aspect = w / h;
  }
  camera.updateProjectionMatrix();
  document.body.classList.toggle('portrait', h > w);
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 200));

function startFlat() {
  sfx.start();
  S.mode = 'flat';
  document.body.dataset.mode = 'flat';
  menu.hidden = true;
  hud.hidden = false;
  cbBar.hidden = true;
  updateHud();
  resize();
}

async function startCardboard() {
  sfx.start();
  const el = document.documentElement;
  try { if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* not available */ }
  try { await screen.orientation?.lock?.('landscape'); } catch (e) { /* not available */ }
  const ok = await head.start();
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch (e) { wakeLock = null; }
  S.mode = 'cardboard';
  S.headOffsetSet = false;
  S.cardboardStart = performance.now();
  document.body.dataset.mode = 'cardboard';
  menu.hidden = true;
  hud.hidden = true;
  cbBar.hidden = false;
  document.getElementById('cbnote').textContent = ok ? '' : 'Ingen bevægelsessensor · No motion sensor: drag to steer';
  updateHud();
  resize();
}

function toMenu() {
  if (S.mode === 'menu') return;
  S.mode = 'menu';
  document.body.dataset.mode = 'menu';
  head.stop();
  wakeLock?.release?.().catch(() => {});
  wakeLock = null;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  try { screen.orientation?.unlock?.(); } catch (e) { /* ignore */ }
  menu.hidden = false;
  hud.hidden = true;
  cbBar.hidden = true;
  resize();
}

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && S.mode === 'cardboard') toMenu();
});
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); sfx.suspend(); return; }
  // left open on the tablet for a while? then coming back counts as opening it again
  if (S.mode === 'menu' && hiddenAt && Date.now() - hiddenAt > 20 * 60000) location.reload();
  if (S.mode !== 'menu') sfx.resume();
});

document.getElementById('play').addEventListener('click', startFlat);
document.getElementById('cardboard').addEventListener('click', startCardboard);
document.getElementById('home').addEventListener('click', toMenu);
document.getElementById('cbexit').addEventListener('click', toMenu);
document.getElementById('restok').addEventListener('click', () => { rest.hidden = true; });

// shell colour choice, remembered on this device
const saved = localStorage.getItem('lg-colour') || 'pink';
bug.setColour(saved);
document.querySelectorAll('#colours button').forEach((b) => {
  b.classList.toggle('on', b.dataset.c === saved);
  b.addEventListener('click', () => {
    bug.setColour(b.dataset.c);
    localStorage.setItem('lg-colour', b.dataset.c);
    document.querySelectorAll('#colours button').forEach((x) => x.classList.toggle('on', x === b));
    sfx.start();
    sfx.pop();
  });
});

// ---------- loop ----------
const clock = new THREE.Clock();
let t = 0;
resize();
formulaLady(S.lady);
function frame(dt) {
  t += dt;
  step(dt, t);
  const playing = S.mode !== 'menu';
  const pixels = renderer.getDrawingBufferSize(_px).y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)); // per unit at distance 1
  const turned = day.update(dt, playing);
  if (turned) {
    sfx.setDay(turned);
    surprises.dress(turned);
    if (turned === 'sunny') surprises.after(4, () => surprises.rainbow(S.rig, S.dir, S.lady)); // after rain
    else entered = false;
  }
  if (playing && !entered && day.t > 2.2 && S.phase === 'fly') {
    entered = true;
    if (day.day.word) surprises.greetAlong(day.day.word, S.lady);
  }
  bug.shellMat.emissive.copy(bug.shellMat.color).multiplyScalar(0.45 * day.now.glow); // still pink at night
  world.dress(day.now, camera.position, _v.copy(S.rig).addScaledVector(S.dir, 9));
  world.update(t, dt, camera.position, S.dance);
  surprises.update(dt, t, S);
  guests.update(dt, t, S, day.now.stars);
  if (guests.lookAt) S.lookAt = guests.lookAt;
  crows.update(dt, t, S);
  if (crows.lookAt) S.lookAt = crows.lookAt;
  weather.update(dt, t, camera.position, pixels, day.now, S.lady, playing, (p, n) => {
    sfx.bell(1046.5 * Math.pow(2, [0, 2, 4, 7, 9][n % 5] / 12), 0, 1.4, 0.1);
    sparkles.burst(p, '#e6ff6a', 14, 1);
    if (n === 1) surprises.greetAlong(GUEST_WORDS.firefly, S.lady);
  });
  sparkles.update(dt);
  confetti.update(dt, t);
  words.update(dt);
  hearts.update(dt, t, pixels);
  if (S.mode === 'cardboard' && performance.now() - S.cardboardStart > BREAK_MINUTES * 60000) {
    toMenu();
    rest.hidden = false;
  }
  if (S.mode === 'cardboard') stereo.render(scene, camera);
  else renderer.render(scene, camera);
}
renderer.setAnimationLoop(() => {
  const raw = clock.getDelta();
  watchPace(raw);
  frame(Math.min(raw, 0.05));
});

// Handles for testing from the console.
window.LG = {
  S, world, bug, camera, surprises, day, guests, crows, weather, renderer, setQuality,
  get level() { return level; },
  // Put the ladybug a few wingbeats from flower i, heading straight at it.
  aimAt(i) {
    const f = world.flowers[i];
    const p = f.landPoint(new THREE.Vector3());
    const d = new THREE.Vector3(p.x - S.rig.x, 0, p.z - S.rig.z).normalize();
    S.yaw = Math.atan2(-d.x, -d.z); S.yawRate = 0;
    S.dir.copy(d);
    S.rig.copy(p).addScaledVector(d, -(FOLLOW + 1.6)).add(new THREE.Vector3(0, 0.75, 0));
    S.lastFlower = null;
  },
  // Run the game forward by a fixed number of seconds (works even when the tab is not animating).
  advance(seconds, fps = 30) {
    const n = Math.round(seconds * fps);
    for (let i = 0; i < n; i++) frame(1 / fps);
    return { phase: S.phase, spots: S.spots };
  },
  start: startFlat,
  cardboard: startCardboard,
};
