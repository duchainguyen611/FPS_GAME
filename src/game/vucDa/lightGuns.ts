import * as THREE from 'three';
import { PREMULTIPLIED } from '../../world/flame';
import type { Character } from '../character';
import type { VucDaMode } from './mode';

/**
 * Súng được cường hóa của Vượt ải: súng chính đang cầm sáng lên theo ấn. Lớp sáng là lưới phủ dùng chung hình khối của khẩu súng,
 * trộn kiểu chỉ cộng sáng; vật liệu gốc của súng không bị đụng nên súng người khác, màu sơn và hình dáng giữ nguyên.
 */
export type SealGun = 'light_sun' | 'light_bolt' | 'light_moon';
/** Kiểu sáng trên súng: ba ấn cường hóa, và hai ấn chạy từng lúc (Nòng Liên Hỏa: nòng nung đỏ; Bật Khóa: luồng sáng chạy ra nòng). */
export type LightKind = SealGun | 'burst_coil' | 'hot_swap';
interface Look { /** Số kiểu trong shader. */ n: number; hot: number; body: number; /** Màu vệt đạn. */ tracer: number }
export const LIGHT_GUNS: Record<LightKind, Look> = {
  light_sun: { n: 0, hot: 0xfff0b8, body: 0xff9a1e, tracer: 0xffc04a },
  light_bolt: { n: 1, hot: 0xeae6ff, body: 0x6a5cff, tracer: 0xa08cff },
  light_moon: { n: 2, hot: 0xf4faff, body: 0x6cb4ff, tracer: 0xcfe6ff },
  burst_coil: { n: 3, hot: 0xffc070, body: 0xff2408, tracer: 0xff6a30 },
  hot_swap: { n: 4, hot: 0xfbffd0, body: 0xa8f020, tracer: 0xd0ff50 },
};
const KINDS = Object.keys(LIGHT_GUNS) as LightKind[], SEALS: SealGun[] = ['light_sun', 'light_bolt', 'light_moon'], BURSTS = ['burst_coil', 'hot_swap'] as const;

/** Kiểu sáng đang chạy trên súng của người này; null: không có, hoặc đang cầm thứ khác súng chính. Ấn chạy từng lúc đè lên ấn cường hóa tới khi hết giờ. */
export function lightOf(m: VucDaMode | null, c: Character): LightKind | null {
  if (!m || !c.alive || c.current !== 'primary') return null;
  const s = m.slots.get(c.id);
  return s?.took.length ? BURSTS.find((k) => m.gifts.on(s, k)) ?? SEALS.find((k) => s.took.includes(k)) ?? null : null;
}

const flashes = new Map<number, { kind: LightKind; from: number; until: number }>();
/** Khẩu súng của người `id` loé sáng một lúc ngắn (Băng Dự Phòng vừa nạp đầy). */
export function flashGun(id: number, kind: LightKind, from: number, until: number) { flashes.set(id, { kind, from, until }); }
/** Súng của người này đang loé không; chỉ cho hình khẩu súng, không đổi màu vệt đạn. */
export function flashOf(m: VucDaMode | null, c: Character): LightKind | null {
  const f = m && c.alive && c.current === 'primary' ? flashes.get(c.id) : undefined;
  return f && m!.time >= f.from && m!.time < f.until ? f.kind : null;
}

const clock = { value: 0 };
const VERT = /* glsl */ `
uniform vec4 uAxis; varying vec3 vP, vN, vV; varying float vH;
void main() {
  vH = dot(uAxis.xyz, position) + uAxis.w;   // 0: báng, 1: đầu nòng
  // Tính hoa văn theo mét thật của khẩu súng: lưới gốc có tỉ lệ khác nhau giữa tay mình và tay người khác
  vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
  vP = position * s; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.); vV = -v.xyz; gl_Position = projectionMatrix * v;
}`;
const FRAG = /* glsl */ `
uniform float uTime, uKind; uniform vec3 uHot, uBody; varying vec3 vP, vN, vV; varying float vH;
float h(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  // far: người khác cầm thì nhìn từ xa, hoa văn nhỏ quá không thấy nên thân súng sáng đều hơn
  float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.2), far = smoothstep(1.4, 7., length(vV)), t = uTime, line, k, soft;
  if (uKind < .5) {
    // Ánh Nhật: gân vàng uốn như chạm nổi, sóng nắng chạy dọc thân ra nòng
    float a = n3(vP * vec3(52., 52., 30.) + vec3(0., 0., -t * .5)); line = smoothstep(.07, .0, abs(a - .5)); float run = pow(.5 + .5 * sin(vP.z * 9. - t * 4.), 4.);
    k = line * (.55 + .45 * run); soft = .07 + .16 * run;
  } else if (uKind < 1.5) {
    // Ánh Lôi: tia điện nhảy từng nhịp, chỗ có chỗ không
    float j = floor(t * 15.); vec3 q = vP * 34. + vec3(h(vec3(j, 1., 2.)), h(vec3(j, 5., 3.)), h(vec3(j, 9., 4.))) * 9.; float a = n3(q) * .65 + n3(q * 2.3) * .35, on = smoothstep(.36, .52, n3(vP * 9. + j * .73)); line = smoothstep(.05, .0, abs(a - .5));
    k = min(1., line * on * 1.5); soft = .06 + .07 * h(vec3(j, 2., 7.));
  } else if (uKind < 2.5) {
    // Ánh Nguyệt: dải bạc trôi chậm như nước dưới trăng
    float a = n3(vP * vec3(44., 44., 22.) + vec3(0., t * .3, -t * .45)), b = n3(vP * 40. - t * .2); line = smoothstep(.065, .0, abs(a - .5)); k = line * (.45 + .35 * b); soft = .08 + .035 * sin(t * 2.2);
  } else if (uKind < 3.5) {
    // Nòng Liên Hỏa: nung đỏ từ đầu nòng lùi về thân, vân nóng trôi ra trước
    float g = smoothstep(.42, 1., vH), a = n3(vP * vec3(34., 34., 20.) + vec3(0., 0., -t * 1.6)); line = smoothstep(.2, .0, abs(a - .5)); k = g * g * (.4 + .5 * line); soft = .05 + .95 * g * (.8 + .2 * sin(t * 26.));
  } else {
    // Bật Khóa: các vòng sáng chạy từ báng ra đầu nòng
    float run = pow(.5 + .5 * sin(vH * 20. - t * 16.), 7.); float xa = mix(.3, 1., smoothstep(.1, .6, vH)); k = run * .62 * xa; line = run * xa; soft = .05 + .13 * run * xa;   // báng ở sát mắt: sáng ít hơn cho khỏi loá
  }
  // Gân sáng che bớt màu nền thay vì cộng chồng lên: không cháy trắng, súng vẫn giữ màu gốc giữa các gân
  vec3 c = uBody * (rim * .6 + soft + far * .5) + mix(uBody, uHot, .55) * k * (1.7 + .5 * far) + uHot * rim * rim * .3;
  gl_FragColor = vec4(c, k * .8);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let mats: Record<LightKind, THREE.ShaderMaterial> | null = null;
function materials() {
  return mats ??= Object.fromEntries(KINDS.map((k) => {
    const L = LIGHT_GUNS[k], m = new THREE.ShaderMaterial({ ...PREMULTIPLIED, vertexShader: VERT, fragmentShader: FRAG, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, uniforms: { uTime: clock, uKind: { value: L.n }, uHot: { value: new THREE.Color(L.hot) }, uBody: { value: new THREE.Color(L.body) }, uAxis: { value: new THREE.Vector4() } } });
    m.name = `sang-${k}`; return [k, m];
  })) as Record<LightKind, THREE.ShaderMaterial>;
}
/** Các vật liệu sáng, để dịch sẵn shader lúc màn chờ còn che. */
export const lightMaterials = (): THREE.Material[] => Object.values(materials());

interface Skin { host: THREE.Mesh; mesh: THREE.Mesh }
/** Trục dọc của khẩu súng nhìn từ từng lưới con: nhân với toạ độ đỉnh ra 0 ở báng, 1 ở đầu nòng. */
function axes(gun: THREE.Object3D, hosts: THREE.Mesh[]): THREE.Vector4[] {
  gun.updateWorldMatrix(true, true); const inv = gun.matrixWorld.clone().invert(), box = new THREE.Box3(), one = new THREE.Box3(), M = hosts.map((o) => new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
  hosts.forEach((o, i) => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(one.copy(o.geometry.boundingBox!).applyMatrix4(M[i])); });
  const tip = gun.getObjectByName('Muzzle') ?? gun.getObjectByName('Tip'), mid = (box.min.z + box.max.z) / 2, z = tip ? tip.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).z : box.min.z, front = z < mid ? box.min.z : box.max.z, back = z < mid ? box.max.z : box.min.z, L = front - back || 1;
  return M.map((m) => { const e = m.elements; return new THREE.Vector4(e[2] / L, e[6] / L, e[10] / L, (e[14] - back) / L); });
}
const skins = new WeakMap<THREE.Object3D, { kind: LightKind | null; list: Skin[] }>();

/** Bật, đổi hoặc tắt lớp sáng trên một khẩu súng. Gọi mỗi khung; lưới phủ dựng một lần cho mỗi khẩu, tắt thì chỉ ẩn đi. */
export function lightUp(gun: THREE.Object3D, kind: LightKind | null, time: number) {
  let s = skins.get(gun);
  if (!s) {
    if (!kind) return;
    const hosts: THREE.Mesh[] = [];
    gun.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !(m as THREE.InstancedMesh).isInstancedMesh && !m.name.startsWith('fp_arms') && !Array.isArray(m.material) && m.geometry.attributes.normal) hosts.push(m); });
    const axis = axes(gun, hosts), list = hosts.map((host, i) => { const mesh = new THREE.Mesh(host.geometry, materials()[kind]); mesh.name = 'lop-sang'; mesh.userData.noBulletHoles = true; mesh.renderOrder = host.renderOrder + 1; mesh.frustumCulled = host.frustumCulled; mesh.onBeforeRender = () => { const m = mesh.material as THREE.ShaderMaterial; (m.uniforms.uAxis.value as THREE.Vector4).copy(axis[i]); m.uniformsNeedUpdate = true; }; host.add(mesh); return { host, mesh }; });
    skins.set(gun, s = { kind: null, list });
  }
  if (!kind) { if (s.kind) { for (const q of s.list) q.mesh.visible = false; s.kind = null; } return; }
  clock.value = time % 600;
  const swap = s.kind !== kind; s.kind = kind;
  for (const { host, mesh } of s.list) {
    if (swap) { mesh.material = materials()[kind]; mesh.visible = true; }
    if (mesh.geometry !== host.geometry) mesh.geometry = host.geometry;   // tháo hoặc gắn giảm thanh thì lưới gốc đổi
    if (mesh.layers.mask !== gun.layers.mask) mesh.layers.mask = gun.layers.mask;   // theo cả khẩu: mảnh gốc có thể đang ẩn vì đã gộp (shadeMerge.ts)
  }
}
