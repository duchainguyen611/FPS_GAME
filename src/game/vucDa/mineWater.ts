import * as THREE from 'three';
import { CAVE, cavesOf, LINK, pieceRect, room, toWorld } from '../../world/kheVong/layout';
import { kheVongAir } from '../../world/kheVong/air';
import { LIGHTING, moodOf } from '../graphics';

/**
 * Nước ải Nhà bơm số 6: nước bơm mỏ đục xanh rêu, tràn vào lòng hang và chảy mỏng dần ra hai cổng nên không có mép hở.
 * Độ cao đỉnh lưới là phần của mực nước (0..1): chỉ cần đổi `scale.y` theo luật. Phản chiếu trời và bóng vách đá tính bằng
 * hộp bao quanh sân (không vẽ lại cảnh), nên mọi mức đồ họa đều dùng được.
 */
const PAD = 1.6, SPILL = 3.2;
function surface(): THREE.BufferGeometry {
  const r = room(3), a = toWorld(3, 0, 0), b = toWorld(3, r.width, r.depth), P: number[] = [], K: number[] = [];
  /** Tấm nằm từ (x0, z0) tới (x1, z1); `y0`, `y1`: mực nước ở hai đầu theo z. */
  const sheet = (x0: number, z0: number, x1: number, z1: number, y0 = 1, y1 = 1) => { for (const [x, z, y] of [[x0, z1, y1], [x1, z1, y1], [x1, z0, y0], [x0, z1, y1], [x1, z0, y0], [x0, z0, y0]]) { P.push(x, y, z); K.push(y); } };
  sheet(a.x - PAD, b.z, b.x + PAD, a.z);
  // Hai cổng: tràn qua ngưỡng, mỏng dần rồi hết trên sàn hành lang
  const w = LINK.half; sheet(-w, a.z, w, a.z + SPILL, 1, 0); sheet(-w, b.z - SPILL, w, b.z, 0, 1);
  for (const c of cavesOf(3)) { const x0 = c.wall + c.side * PAD, x1 = c.wall + c.side * (CAVE.depth + 1); sheet(Math.min(x0, x1), c.minZ - 0.8, Math.max(x0, x1), c.maxZ + 0.8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); return g;
}

const VS = /* glsl */ `
attribute float aK;
varying vec3 vW; varying float vK;
#include <fog_pars_vertex>
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vK = aK; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FS = /* glsl */ `
uniform float uTime, uLevel;
uniform vec3 uSun, uSunCol, uTop, uMid, uCloud, uDeep, uSilt, uRock, uFoam;
uniform vec4 uBox, uIsl[3]; uniform vec3 uCav[CAVES]; uniform float uGate;   // uCav: phía vách, z đầu, z cuối miệng hang; uGate: nửa rộng cổng
varying vec3 vW; varying float vK;
#include <fog_pars_fragment>
float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float rect(vec2 p, vec4 r) { vec2 d = max(r.xy - p, p - r.zw); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  vec2 p = vW.xz; float t = uTime;
  // Gợn nhẹ: hai lớp nhiễu trôi ngược nhau và ba con sóng ngắn
  vec2 a = p * 1.3 + vec2(t * 0.22, -t * 0.13), b = p * 3.4 - vec2(t * 0.17, t * 0.29);
  vec2 g = (vec2(n(a), n(a + 17.3)) - 0.5) * 0.13 + (vec2(n(b), n(b + 9.1)) - 0.5) * 0.1;
  g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 2.1 + t * 1.1) * 0.012 + vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 4.7 + t * 1.8) * 0.01;
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y)), V = normalize(cameraPosition - vW), R = reflect(-V, N); R.y = abs(R.y) + 0.004;
  float fres = 0.025 + 0.975 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  // Phản chiếu: tia tới vách bao quanh sân; dưới đỉnh vách là đá, trên là trời
  vec2 o = clamp(p, uBox.xy + 0.2, uBox.zw - 0.2);   // ngoài sân (cổng, lòng hang): coi như đứng ở mép sân cho liền bóng
  vec2 q = vec2(R.x > 0.0 ? uBox.z - o.x : uBox.x - o.x, R.z > 0.0 ? uBox.w - o.y : uBox.y - o.y) / (abs(R.xz) + 1e-4) * sign(R.xz + 1e-6);
  float s = max(min(q.x, q.y), 0.0), hy = s * R.y; vec2 at = o + R.xz * s; float along = at.x + at.y;
  float top = 12.0 + 6.0 * n(vec2(along * 0.11, 3.0)), rk = n(vec2(along * 0.9, hy * 1.7));
  vec3 cliff = uRock * (0.45 + 0.75 * rk) * (0.55 + 0.6 * smoothstep(0.0, 14.0, hy));
  float el = R.y / length(R); vec3 sky = mix(uMid, uTop, clamp((el - 0.12) / 0.6, 0.0, 1.0));
  sky = mix(sky, uCloud, smoothstep(0.45, 0.8, n(R.xz / (R.y + 0.2) * 2.2 + t * 0.01)) * 0.45);
  vec3 refl = mix(cliff, sky, smoothstep(top - 1.2, top + 1.2, hy));
  // Trong lòng hang: chỉ tia hướng ra miệng còn thấy trời, còn lại là vòm đá tối
  float cave = max(uBox.x - p.x, p.x - uBox.z), up = R.y / max(1e-3, abs(R.x)); if (cave > 0.0) refl = mix(uRock * 0.12 * (0.5 + rk), refl, smoothstep(3.4, 2.4, cave * up + max(0.0, sign(R.x) * (p.x > uBox.z ? 1.0 : -1.0)) * 9.0));
  // Thân nước đục: bùn than loang chậm, nhìn thẳng xuống còn lờ mờ thấy đáy
  float silt = n(p * 0.35 + vec2(t * 0.03, -t * 0.02)) * 0.6 + n(p * 1.1 - t * 0.05) * 0.4;
  vec3 body = mix(uDeep, uSilt, smoothstep(0.25, 0.85, silt));
  // Dốc lên đảo (cao 0,6 m, dài 3 m): nước cạn dần tới mép
  float bed = 0.0; for (int i = 0; i < 3; i++) { vec4 q4 = uIsl[i]; if (p.y > q4.y && p.y < q4.w) bed = max(bed, 0.6 * (1.0 - max(max(q4.x - p.x, p.x - q4.z), 0.0) / 3.0)); }
  float depth = max(uLevel * vK - bed, 0.0), alpha = 1.0 - exp(-depth * 4.2 / max(V.y, 0.16));
  // Bọt và váng than bám quanh đảo, chân vách
  float e = min(depth * 5.0, 9.0); for (int i = 0; i < 3; i++) e = min(e, abs(p.x - clamp(p.x, uIsl[i].x, uIsl[i].z)) < 0.01 ? max(rect(p, uIsl[i]), 0.0) : 9.0);
  vec2 wall = min(p - uBox.xy, uBox.zw - p) - vec2(1.6, 0.0);
  // Trước cổng và miệng hang không có chân vách: không có váng
  if (abs(p.x) < uGate) wall.y = 9.0; for (int i = 0; i < CAVES; i++) if (p.x * uCav[i].x > 0.0 && p.y > uCav[i].y && p.y < uCav[i].z) wall.x = 9.0;
  if (wall.x > 0.0 && wall.y > 0.0) e = min(e, min(wall.x, wall.y));
  float lap = 0.1 + 0.05 * sin(t * 1.3 + along), foam = smoothstep(0.16 + lap, 0.0, e + (n(p * 5.0 + t * 0.15) - 0.45) * 0.34) * 0.55 + smoothstep(0.7, 0.78, n(p * 0.8 + vec2(t * 0.04, 0.0))) * smoothstep(0.45, 0.8, n(p * 7.0)) * 0.3;
  vec3 col = mix(body, refl, clamp(fres * 1.25 + 0.03, 0.0, 0.94));
  col = mix(col, uFoam, foam * (1.0 - fres * 0.7));
  float sp = max(dot(R / length(R), uSun), 0.0); col += uSunCol * (pow(sp, 420.0) * 5.0 + pow(sp, 26.0) * 0.12);
  gl_FragColor = vec4(col, clamp(max(alpha, foam * smoothstep(0.0, 0.1, depth)) + fres * 0.6 * smoothstep(0.0, 0.05, depth), 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** Mặt nước ải 3; gọi {@link setWater} mỗi khung. */
export function mineWater(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const r = room(3), a = toWorld(3, 0, 0), b = toWorld(3, r.width, r.depth), m = moodOf('khe_vong'), C = (hex: number, k = 1) => ({ value: new THREE.Color(hex).multiplyScalar(k) });
  const isl = r.pieces.filter((p) => p.kind === 'floor' && p.top > 0).slice(0, 3).map((p) => { const q = pieceRect(3, p); return new THREE.Vector4(q.minX, q.minZ, q.maxX, q.maxZ); });
  const caves = cavesOf(3).map((c) => new THREE.Vector3(c.side, c.minZ, c.maxZ));
  const mat = new THREE.ShaderMaterial({
    defines: { CAVES: caves.length },
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uLevel: { value: 0.46 }, uSun: { value: new THREE.Vector3(...LIGHTING.sunPosition).normalize() }, uSunCol: C(m.sun), uTop: C(m.top), uMid: C(m.mid), uCloud: C(m.cloud),
      uDeep: C(0x363c30), uSilt: C(0x565743), uRock: C(0x5d5f5e), uFoam: C(0x8e8f7e), uBox: { value: new THREE.Vector4(a.x - PAD, b.z, b.x + PAD, a.z) }, uIsl: { value: isl }, uCav: { value: caves }, uGate: { value: LINK.half },
    },
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
  });
  mat.name = 'vucda-water';
  const w = new THREE.Mesh(surface(), mat); w.renderOrder = 1; w.userData.noBulletHoles = true; return w;
}
/** Màu nước tĩnh của các bể: sân 9 nước hồ tím sẫm, sân 11 mặt băng xanh; `edge`: bề rộng bờ bể trong relics.ts. */
const STILL: Record<number, { deep: number; silt: number; foam: number; edge: number }> = { 9: { deep: 0x1d2038, silt: 0x343560, foam: 0x6f6a94, edge: 0.42 }, 11: { deep: 0x55798a, silt: 0x84a6b4, foam: 0x9fb8c2, edge: 0.22 } };
/**
 * Mặt nước tĩnh trong các bể thấp (khối `pool` của yards.json) của sân `stage`; null nếu sân không có bể. Cùng chương trình tô với nước ải 3
 * nên không biên dịch thêm; tự chạy gợn, không cần gọi gì mỗi khung.
 */
export function stillWater(stage: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null {
  const c = STILL[stage], r = room(stage), pools = r.pieces.filter((p) => p.name === 'pool'); if (!c || !pools.length) return null;
  const P: number[] = [], K: number[] = []; for (const p of pools) { const q = pieceRect(stage, p), y = p.top - 0.07, x0 = q.minX + c.edge, x1 = q.maxX - c.edge, z0 = q.minZ + c.edge, z1 = q.maxZ - c.edge; for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { P.push(x, y, z); K.push(1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
  const w = mineWater(), u = w.material.uniforms, m = kheVongAir(stage).mood, a = toWorld(stage, 0, 0), b = toWorld(stage, r.width, r.depth); w.geometry.dispose(); w.geometry = g; w.name = `vucda-be-${stage}`;
  u.uLevel.value = 0.6; u.uBox.value.set(a.x - PAD, b.z, b.x + PAD, a.z); for (const v of u.uIsl.value as THREE.Vector4[]) v.set(0, -9e3, 0, -9e3); for (const v of u.uCav.value as THREE.Vector3[]) v.set(0, 0, 0); u.uGate.value = 0;
  for (const [k, hex] of [['uSunCol', m.sun], ['uTop', m.top], ['uMid', m.mid], ['uCloud', m.cloud], ['uDeep', c.deep], ['uSilt', c.silt], ['uFoam', c.foam]] as const) u[k].value.setHex(hex);
  w.onBeforeRender = () => { u.uTime.value = performance.now() / 1000; }; return w;
}
/** Mực nước `y` (m) so với sàn và giờ chạy của gợn. */
export function setWater(w: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, y: number, t: number) { w.scale.y = Math.max(0.001, y); w.material.uniforms.uLevel.value = y; w.material.uniforms.uTime.value = t; }
