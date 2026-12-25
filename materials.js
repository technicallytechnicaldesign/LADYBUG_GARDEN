// One soft garden material: light through petals, wind, snow on top, and a gentle glow at night.
import * as THREE from './vendor/three.module.js';

// Shared by everything in the garden; days.js drives them.
export const U = {
  uTime: { value: 0 },
  uSnow: { value: 0 },    // 0 bare, 1 snow lying on everything that faces up
  uGlow: { value: 0 },    // 0 day, 1 night: flowers light up a little by themselves
  uBlossom: { value: 0 }, // 0 green trees, 1 every tree in pink blossom
};

// trans: how much sun shines through (petals, leaves); self: light it always has, so undersides stay
// colourful; glow: extra light at night; sway: wind; snow: how much snow it catches; leafy: tree crowns.
export function gardenMat(params = {}, { trans = 0, self = 0, glow = 0, sway = 0, snow = 0, leafy = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...params });
  const own = {
    uTrans: { value: trans }, uSelf: { value: self }, uGlowK: { value: glow },
    uSway: { value: sway }, uSnowK: { value: snow },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uSway; varying vec3 vGW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 gp = instanceMatrix[3].xyz;
          float gust = sin(uTime * 1.5 + gp.x * 0.35 + gp.z * 0.22) + 0.45 * sin(uTime * 3.7 + gp.x * 1.3 - gp.z);
          transformed.x += gust * uSway * position.y * position.y;
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gw = instanceMatrix * gw;
        #endif
        vGW = (modelMatrix * gw).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTrans, uSelf, uGlowK, uSnowK, uSnow, uGlow, uBlossom; varying vec3 vGW;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${leafy ? `
        float lf = sin(vGW.x * 1.9 + sin(vGW.y * 2.3) * 1.4) * sin(vGW.y * 2.6 + sin(vGW.z * 1.7) * 1.5) + 0.5 * sin(vGW.z * 3.3 + sin(vGW.x * 2.9 + vGW.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.42, 0.68) * (0.45 + 1.1 * dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), uBlossom);
        diffuseColor.rgb *= 1.0 + lf * 0.09;` : ''}
        float up = inverseTransformDirection(normal, viewMatrix).y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.93, 1.0), uSnow * uSnowK * smoothstep(-0.1, 0.65, up));`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          float through = saturate(dot(-normal, directionalLights[0].direction));
          outgoingLight += diffuseColor.rgb * directionalLights[0].color * (through * uTrans * RECIPROCAL_PI);
        #endif
        outgoingLight += diffuseColor.rgb * (uSelf * (1.0 - 0.6 * uGlow) + uGlowK * uGlow);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => (leafy ? 'garden-leafy' : 'garden');
  return m;
}
