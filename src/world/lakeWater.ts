import * as THREE from 'three';
import { LIGHTING } from '../game/graphics';

/**
 * Mặt hồ (Hà Nội: hồ có đảo và cầu đỏ giữa bản đồ). Trong .glb mặt hồ chỉ là mặt phẳng tô màu xanh ngọc nên trông
 * như sàn sơn / thảm cỏ. Thay vật liệu "water" của .glb bằng shader nước: gợn sóng theo gió, phản chiếu trời và
 * phố quanh hồ theo Fresnel (nhìn xiên sáng như gương, nhìn gần thấy nước sẫm), ánh nắng lấp lánh, lốm đốm sáng tối
 * chậm như mặt hồ thật. Tính hết trong shader, giữ nguyên hình mặt hồ của .glb.
 */
export const LAKE = {
  /** Màu nước sâu (nhìn thẳng xuống), màu chân trời / đỉnh trời phản chiếu, màu phố quanh hồ phản chiếu. */
  deep: 0x23403c, horizon: 0xe6d2ac, zenith: 0x7fa6cc, street: 0x6a5e4e, sun: 0xffe2b0,
  /** Độ mạnh gợn sóng (độ dốc mặt nước) và tốc độ. */
  wave: 1, speed: 1,
};

const VS = `
varying vec3 vW;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const FS = `
uniform float uTime, uWave;
uniform vec3 uSun, uDeep, uHorizon, uZenith, uSunCol, uStreet;
varying vec3 vW;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vW.xz;
  float t = uTime;
  // Độ dốc mặt nước: vài lớp sóng gió chéo nhau (dài → ngắn) + nhiễu nhỏ cho đỡ đều
  vec2 g = vec2(0.0);
  g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 1.6 + t * 1.3) * 0.05;
  g += vec2(-0.6, 0.8) * cos(dot(p, vec2(-0.6, 0.8)) * 2.9 + t * 1.9) * 0.035;
  g += vec2(0.3, -0.95) * cos(dot(p, vec2(0.3, -0.95)) * 5.3 + t * 2.6) * 0.022;
  g += vec2(-0.9, -0.4) * cos(dot(p, vec2(-0.9, -0.4)) * 9.1 + t * 3.4) * 0.014;
  g += (vec2(n(p * 1.7 + t * 0.35), n(p * 1.7 - t * 0.3 + 7.0)) - 0.5) * 0.05;
  g *= uWave;
  vec3 nrm = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = normalize(cameraPosition - vW);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(nrm, v), 0.0), 5.0);
  vec3 rd = reflect(-v, nrm);
  // Phản chiếu: sát chân trời là phố quanh hồ (tối, ấm), cao hơn là trời
  vec3 sky = mix(uHorizon, uZenith, clamp((rd.y - 0.2) * 1.5, 0.0, 1.0));
  vec3 refl = mix(uStreet, sky, smoothstep(0.08, 0.3, rd.y));
  // Nước sâu lốm đốm sáng tối chậm (rong, bóng mây)
  vec3 deep = uDeep * (0.85 + 0.3 * n(p * 0.18 + t * 0.02));
  vec3 col = mix(deep, refl, clamp(fres, 0.0, 0.85));
  col += uSunCol * pow(max(dot(rd, uSun), 0.0), 300.0) * 4.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Vật liệu nước hồ (dùng chung, đồng hồ chạy theo khung hình). */
export function lakeWaterMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uWave: { value: LAKE.wave },
      uSun: { value: new THREE.Vector3(...LIGHTING.sunPosition).normalize() },
      uDeep: { value: new THREE.Color(LAKE.deep) }, uHorizon: { value: new THREE.Color(LAKE.horizon) },
      uZenith: { value: new THREE.Color(LAKE.zenith) }, uSunCol: { value: new THREE.Color(LAKE.sun) },
      uStreet: { value: new THREE.Color(LAKE.street) },
    },
    vertexShader: VS, fragmentShader: FS,
  });
  mat.name = 'lake_water';
  return mat;
}

/**
 * Thay vật liệu "water" của .glb bản đồ bằng nước hồ. Trả về số mảnh đã thay.
 * Gọi lại nhiều lần không sao (mảnh đã thay thì bỏ qua).
 */
export function applyLakeWater(glb: THREE.Object3D): number {
  let mat: THREE.ShaderMaterial | null = null;
  let count = 0;
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (!mats.some((x) => x.name === 'water')) return;
    mat ??= lakeWaterMaterial();
    const water = mat;
    m.material = Array.isArray(m.material) ? m.material.map((x) => (x.name === 'water' ? water : x)) : water;
    m.receiveShadow = false;
    const prev = m.onBeforeRender;
    m.onBeforeRender = function (...args) {
      water.uniforms.uTime.value = performance.now() / 1000 * LAKE.speed;
      prev.apply(this, args);
    };
    count++;
  });
  return count;
}
