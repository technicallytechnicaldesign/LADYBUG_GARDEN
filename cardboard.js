// Google Cardboard support without WebXR: phone orientation for the head,
// side-by-side stereo, and a gentle barrel distortion to suit the lenses.
import * as THREE from './vendor/three.module.js';

const zee = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // camera looks out the back of the phone
const _e = new THREE.Euler();
const _q0 = new THREE.Quaternion();
const D2R = Math.PI / 180;

export class HeadTracker {
  constructor() {
    this.data = null;
    this.onEvent = (e) => { if (e.alpha !== null && e.alpha !== undefined) this.data = { a: e.alpha, b: e.beta, g: e.gamma }; };
  }
  // Must be called from a tap (iOS asks permission).
  async start() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== 'granted') return false;
      }
    } catch (err) { return false; }
    window.addEventListener('deviceorientation', this.onEvent);
    return true;
  }
  stop() { window.removeEventListener('deviceorientation', this.onEvent); this.data = null; }
  get ready() { return !!this.data; }
  read(out) {
    const d = this.data;
    const orient = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * D2R;
    _e.set(d.b * D2R, d.a * D2R, -d.g * D2R, 'YXZ');
    out.setFromEuler(_e);
    out.multiply(q1);
    out.multiply(_q0.setFromAxisAngle(zee, -orient));
    return out;
  }
}

export class StereoRenderer {
  constructor(renderer, { distort = true } = {}) {
    this.renderer = renderer;
    this.stereo = new THREE.StereoCamera();
    this.stereo.eyeSep = 0.035; // smaller than a person's eyes: the garden feels ladybug-sized
    this.distort = distort;
    // three writes linear colour into render targets; the final pass converts to the screen.
    const opts = { type: THREE.HalfFloatType };
    this.rtL = new THREE.WebGLRenderTarget(16, 16, opts);
    this.rtR = new THREE.WebGLRenderTarget(16, 16, opts);
    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tL: { value: this.rtL.texture }, tR: { value: this.rtR.texture }, k: { value: new THREE.Vector2(0.22, 0.24) }, aspect: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tL; uniform sampler2D tR; uniform vec2 k; uniform float aspect; varying vec2 vUv;
        void main(){
          float right = step(0.5, vUv.x);
          vec2 local = vec2(vUv.x * 2.0 - right, vUv.y);
          vec2 p = local * 2.0 - 1.0;
          vec2 q = vec2(p.x * aspect, p.y);
          float r2 = dot(q, q);
          float scale = (1.0 + k.x * r2 + k.y * r2 * r2) / (1.0 + k.x + k.y);
          vec2 src = p * scale;
          float edge = max(abs(src.x), abs(src.y));
          vec2 uv = src * 0.5 + 0.5;
          vec4 c = right > 0.5 ? texture2D(tR, uv) : texture2D(tL, uv);
          c.rgb *= 1.0 - smoothstep(0.93, 1.0, edge);
          if (edge > 1.0) c = vec4(0.0, 0.0, 0.0, 1.0);
          // thin divider between the eyes
          if (abs(vUv.x - 0.5) < 0.0015) c = vec4(0.0, 0.0, 0.0, 1.0);
          gl_FragColor = c;
          #include <colorspace_fragment>
        }`,
      depthTest: false, depthWrite: false,
    });
    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }

  setSize(w, h, dpr) {
    const ew = Math.min(1400, Math.floor((w / 2) * dpr)), eh = Math.min(1400, Math.floor(h * dpr));
    this.rtL.setSize(ew, eh);
    this.rtR.setSize(ew, eh);
    this.eyeAspect = w / 2 / h;
    this.mat.uniforms.aspect.value = this.eyeAspect;
  }

  render(scene, camera) {
    const r = this.renderer;
    camera.updateMatrixWorld();
    this.stereo.aspect = 1;
    this.stereo.update(camera);
    if (!this.distort) {
      const size = r.getSize(new THREE.Vector2());
      r.setScissorTest(true);
      r.setScissor(0, 0, size.x / 2, size.y); r.setViewport(0, 0, size.x / 2, size.y);
      r.render(scene, this.stereo.cameraL);
      r.setScissor(size.x / 2, 0, size.x / 2, size.y); r.setViewport(size.x / 2, 0, size.x / 2, size.y);
      r.render(scene, this.stereo.cameraR);
      r.setScissorTest(false);
      r.setViewport(0, 0, size.x, size.y);
      return;
    }
    r.setRenderTarget(this.rtL); r.render(scene, this.stereo.cameraL);
    r.setRenderTarget(this.rtR); r.render(scene, this.stereo.cameraR);
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);
  }
}
