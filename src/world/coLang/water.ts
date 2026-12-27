import * as THREE from 'three';
import { LIGHTING } from '../../game/graphics';
import { LAKE } from '../lakeWater';
import { POND, POND_BRIDGE } from './layout';

/**
 * Nước hồ sen Di Tích Cổ: ao lặng lúc chạng vạng. Soi trời hoàng hôn và viền rừng, gợn lăn tăn, nước cạn ở mép nhìn mờ thấy bùn.
 * Giữ tên vật liệu và các tham số mà `WaterReflection` (lakeWater.ts) gán: mức Cao trở lên soi cảnh thật, mức thấp hơn soi trời tính sẵn.
 */
const VS = /* glsl */ `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = /* glsl */ `
uniform float uTime, uReflOn, uReflMin, uReflMax, uReflCap, uDistort, uPlane;
uniform vec3 uSun, uDeep, uShallow, uHorizon, uMid, uZenith, uCloud, uWood, uSunCol;
uniform vec4 uBox; uniform vec2 uBridge;
uniform sampler2D uRefl; uniform mat4 uTexMat; uniform vec4 uRip[${LAKE.ripple.max}];
varying vec3 vW;
float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vW.xz; float t = uTime, far = length(cameraPosition - vW);
  // Gợn: hai lượt gió chéo nhau, từng mảng lăn tăn xen mảng lặng
  float calm = smoothstep(0.35, 0.7, n(p * 0.22 + t * 0.03));
  vec2 g = vec2(0.86, 0.5) * cos(dot(p, vec2(0.86, 0.5)) * 2.3 + t * 0.9) * 0.016 + vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 4.1 + t * 1.3) * 0.011;
  g += (vec2(n(p * 3.1 + t * 0.42), n(p * 3.1 - t * 0.37 + 9.0)) - 0.5) * 0.06 * (0.3 + calm);
  g += (vec2(n(p * 8.7 - t * 0.7 + 3.0), n(p * 8.7 + t * 0.6 + 17.0)) - 0.5) * 0.045 * calm * smoothstep(26.0, 6.0, far);
  for (int i = 0; i < ${LAKE.ripple.max}; i++) {
    vec4 r = uRip[i]; if (r.z <= 0.0) continue;
    vec2 d = p - r.xy; float L = length(d) + 1e-3;
    g += d / L * sin(L * 13.0 - t * 7.5 + r.w) * exp(-L * 1.6) * smoothstep(0.0, 0.35, L) * r.z * 0.16;
  }
  vec3 nrm = normalize(vec3(-g.x, 1.0, -g.y)), v = normalize(cameraPosition - vW), rd = reflect(-v, nrm); rd.y = abs(rd.y);
  float F = mix(uReflMin, uReflMax, pow(1.0 - max(dot(nrm, v), 0.0), 2.6));
  // Bờ: nước cạn dần, thấy bùn; giữa hồ xanh rêu đục
  float e = min(min(p.x - uBox.x, uBox.z - p.x), min(p.y - uBox.y, uBox.w - p.y));
  e = min(e, max(uBridge.x - p.x, p.x - uBridge.y)) + (n(p * 1.7) - 0.5) * 0.5;
  float deep = smoothstep(0.0, 1.7, e);
  vec3 body = mix(uShallow, uDeep, deep) * (0.72 + 0.56 * n(p * 0.42 + t * 0.012));
  // Trời soi trong nước: chân trời cam, giữa tím hồng, đỉnh xanh; mây trôi, viền rừng nhấp nhô
  vec3 sky = mix(mix(uHorizon, uMid, smoothstep(0.1, 0.42, rd.y)), uZenith, smoothstep(0.36, 0.95, rd.y));
  vec2 cl = rd.xz / (rd.y + 0.22);
  sky = mix(sky, uCloud, 0.55 * smoothstep(0.5, 0.76, n(cl * 1.5 + 4.0) * 0.65 + n(cl * 4.3 + 1.0) * 0.35));
  float az = atan(rd.z, rd.x), tr = 0.2 + 0.1 * n(vec2(az * 7.0 + 30.0, 3.0)) + 0.06 * n(vec2(az * 26.0 + 90.0, 7.0));
  vec3 refl = mix(uWood, sky, smoothstep(tr - 0.03, tr + 0.05, rd.y));
  if (uReflOn > 0.0 && abs(vW.y - uPlane) < 0.3) {
    vec4 c = uTexMat * vec4(vW, 1.0);
    vec3 r = texture2D(uRefl, c.xy / c.w + g * uDistort).rgb;
    r /= max(1.0, max(max(r.r, r.g), r.b) / uReflCap);
    refl = mix(refl, r, uReflOn);
  }
  float s = max(dot(rd, uSun), 0.0);
  refl += uSunCol * (pow(s, 40.0) * 0.1 + pow(s, 500.0) * 0.9);
  // Phần trong suốt chỉ là thân nước ở mép; ánh soi luôn đủ độ đậm
  float a = mix(0.34, 0.965, deep), A = 1.0 - (1.0 - a) * (1.0 - F);
  gl_FragColor = vec4((body * a * (1.0 - F) + refl * F) / A, A);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Vật liệu nước dùng chung cho hai nửa hồ sen. */
export function pondWater(): THREE.ShaderMaterial {
  const C = (hex: number, k = 1) => ({ value: new THREE.Color(hex).multiplyScalar(k) });
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uSun: { value: new THREE.Vector3(...LIGHTING.sunPosition).normalize() },
      uDeep: C(0x2c3b30), uShallow: C(0x5c5a40), uHorizon: C(0xe8a070, 0.95), uMid: C(0xa9899c, 0.9), uZenith: C(0x4a689c, 0.9), uCloud: C(0xe0a596, 0.9), uWood: C(0x1d2622), uSunCol: C(0xffb070),
      uBox: { value: new THREE.Vector4(POND.x0, POND.z0, POND.x1, POND.z1) }, uBridge: { value: new THREE.Vector2(POND_BRIDGE.x0, POND_BRIDGE.x1) },
      uReflOn: { value: 0 }, uPlane: { value: 0 }, uRefl: { value: null }, uTexMat: { value: new THREE.Matrix4() },
      uReflMin: { value: 0.3 }, uReflMax: { value: 0.94 }, uReflCap: { value: 0.95 }, uDistort: { value: 0.32 },
      uRip: { value: Array.from({ length: LAKE.ripple.max }, () => new THREE.Vector4()) },
    },
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,   // ngang mặt bậc đá mép ao
  });
  m.name = 'lake_water';
  return m;
}
