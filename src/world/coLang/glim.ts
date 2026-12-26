import * as THREE from 'three';
import { hash } from '../saPa/kit';

/** Vũng sáng ấm hắt xuống sàn dưới đèn: tâm, bán kính (m), màu, độ mạnh, `flick` 0 đứng yên … 1 bập bùng. */
export interface Pool { x: number; y: number; z: number; r: number; hex: number; k: number; flick?: number }
/** Đàn đom đóm lượn quanh một chỗ. */
export interface Swarm { x: number; y: number; z: number; r: number; n: number }

const VS = /* glsl */ `
attribute vec2 aUv; attribute vec4 aInfo; attribute vec3 aTint;
uniform float uTime; varying vec2 vUv; varying vec4 vTint;
void main() {
  float s = aInfo.y, t = uTime; vec3 p = position; vUv = aUv; vTint = vec4(aTint, 1.0);
  if (aInfo.x < 0.5) {
    p += vec3(aUv.x, 0.0, aUv.y) * aInfo.z;
    vTint.a = mix(1.0, 1.0 + 0.12 * sin(t * 7.3 + s * 11.0) + 0.09 * sin(t * 12.7 + s * 5.0) + 0.08 * sin(t * 1.9 + s * 17.0), aInfo.w);
  } else {
    // Đom đóm: lượn chậm theo đường cong riêng, sáng lên rồi tắt lâu
    float q = s * 91.0;
    p += vec3(sin(t * 0.31 + q) + 0.5 * sin(t * 0.83 + q * 1.7), 0.45 * sin(t * 0.47 + q * 2.3), cos(t * 0.27 + q * 1.3) + 0.5 * cos(t * 0.71 + q)) * aInfo.z;
    vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    p += (r * aUv.x + u * aUv.y) * (0.035 + 0.0012 * length(cameraPosition - p));
    vTint.a = smoothstep(0.35, 0.95, sin(t * (0.9 + fract(q) * 0.7) + q * 3.0));
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FS = /* glsl */ `
varying vec2 vUv; varying vec4 vTint;
void main() {
  float q = 1.0 - length(vUv); if (q <= 0.0 || vTint.a <= 0.0) discard;
  gl_FragColor = vec4(vTint.rgb * vTint.a * (q * q * (0.35 + 0.65 * q)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Vũng sáng và đom đóm của cả bản đồ trong một lưới cộng sáng (một lệnh vẽ); chuyển động tính trên card đồ họa. */
export function buildGlims(pools: Pool[], swarms: Swarm[]): THREE.Mesh {
  const P: number[] = [], U: number[] = [], I: number[] = [], C: number[] = [], c = new THREE.Color();
  const quad = (x: number, y: number, z: number, info: number[], k: number) => { for (const [u, v] of [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) { P.push(x, y, z); U.push(u, v); I.push(...info); C.push(c.r * k, c.g * k, c.b * k); } };
  pools.forEach((q, i) => { c.set(q.hex); quad(q.x, q.y, q.z, [0, i * 0.77 + 0.2, q.r, q.flick ?? 0.4], q.k); });
  for (const s of swarms) for (let i = 0; i < s.n; i++) { c.set(hash(i, s.x) < 0.7 ? 0xc8ff7a : 0xffe08a); quad(s.x + (hash(i, s.z, 2) - 0.5) * 2 * s.r, s.y + hash(i, s.z, 3) * 1.4, s.z + (hash(i, s.x, 4) - 0.5) * 2 * s.r, [1, hash(i, s.x + s.z, 5), 0.8, 0], 1.9); }
  const g = new THREE.BufferGeometry(), A = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
  A('position', P, 3); A('aUv', U, 2); A('aInfo', I, 4); A('aTint', C, 3);
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'colang-glim';
  const o = new THREE.Mesh(g, m); o.name = 'colang-glim'; o.frustumCulled = false; o.renderOrder = 2; o.userData.noBulletHoles = true;
  o.onBeforeRender = () => { m.uniforms.uTime.value = (performance.now() / 1000) % 3600; };
  return o;
}
