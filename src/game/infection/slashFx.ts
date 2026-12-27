import * as THREE from 'three';
import { HEROES, HERO_LOOK, ZOMBIES, type HeroId, type ZombieId } from './config';
import type { FormId } from './creature';

/**
 * Vệt cào của quái và vệt chém của Chiến Giáp, kiểu nét vẽ hoạt hình (người dùng 2026-12-27): đầu vệt quét theo cú vung, lõi trắng
 * nóng, rìa màu của từng dạng, đuôi tan thành sợi. Một lưới cung + một shader dùng chung cho người thứ ba và góc nhìn thứ nhất,
 * nên không phụ thuộc số khung hình. Chỉ là hình, không đụng luật.
 */

/** Dáng vệt: số nét song song, bề rộng một nét, khoảng cách các nét, nửa góc quét (độ), bán kính (m), độ nghiêng mặt vệt về phía mắt (độ). */
export interface SlashShape { strips: number; width: number; gap: number; half: number; radius: number; tilt: number; /** Độ nhọn hai đầu nét. */ point: number; /** Tâm cung lệch khỏi mắt (m): nét nhìn từ trong ra mới cong. */ bow: number }
/** Vệt vuốt và vệt lưỡi cho từng góc nhìn. */
export const SLASH = {
  claw: { tp: { strips: 4, width: 0.093, gap: 0.108, half: 76, radius: 0.95, tilt: 62, point: 1.14, bow: 0 }, fp: { strips: 4, width: 0.052, gap: 0.065, half: 49, radius: 0.76, tilt: 78, point: 1.28, bow: 0.46 } },
  blade: { tp: { strips: 1, width: 0.62, gap: 0, half: 80, radius: 1.5, tilt: 24, point: 0.75, bow: 0 }, fp: { strips: 1, width: 0.26, gap: 0, half: 54, radius: 0.86, tilt: 70, point: 0.9, bow: 0.4 } },
  /** Phần cuối vệt còn sáng và thời gian tan (giây). Thời gian quét theo nhịp tay. */
  tail: 1.08, fade: 0.2,
  /** Độ sáng ở cảnh chính và ở cảnh tay góc nhìn thứ nhất. */
  gain: { tp: 1.25, fp: 0.78 },
} as const;

const geos = new Map<string, THREE.BufferGeometry>();
/** Các nét cong trên cung nằm ngang trước mặt (−Z), quét từ trái (u = 0) sang phải (u = 1), nhọn hai đầu. */
export function slashGeometry(s: SlashShape): THREE.BufferGeometry {
  const key = Object.values(s).join(':');
  let g = geos.get(key);
  if (g) return g;
  const n = 40, pos: number[] = [], uv: number[] = [], strip: number[] = [], idx: number[] = [], mid = (s.strips - 1) / 2, ct = Math.cos(s.tilt * THREE.MathUtils.DEG2RAD), st = Math.sin(s.tilt * THREE.MathUtils.DEG2RAD);
  for (let i = 0; i < s.strips; i++) {
    const off = i - mid, h = s.half * (1 - 0.1 * Math.abs(off)) * THREE.MathUtils.DEG2RAD, base = pos.length / 3, size = s.width * (1 - 0.14 * Math.abs(off));
    for (let j = 0; j <= n; j++) {
      const t = j / n, a = -h + 2 * h * t, w = size * Math.max(0, Math.sin(Math.PI * t ** 1.25)) ** s.point, sx = Math.sin(a), sz = -Math.cos(a);
      for (const e of [-0.5, 0.5]) {
        const d = off * s.gap + w * e, r = s.radius - d * ct;
        pos.push(sx * r, -d * st, sz * r); uv.push(t, e + 0.5); strip.push(i);
      }
      if (j < n) { const q = base + j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('strip', new THREE.Float32BufferAttribute(strip, 1));
  g.setIndex(idx);
  geos.set(key, g);
  return g;
}

const VERT = `attribute float strip; varying vec2 vUv; varying float vStrip;
void main() { vUv = uv; vStrip = strip; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `uniform float head, tail, fade, seed, gain, blade; uniform vec3 hex, core; varying vec2 vUv; varying float vStrip;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rnd(i), rnd(i + vec2(1.0, 0.0)), f.x), mix(rnd(i + vec2(0.0, 1.0)), rnd(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float d = head - vUv.x - 0.04 * abs(vStrip - 1.4) * (1.0 - blade);
  if (d <= 0.0) discard;
  float lead = 1.0 - smoothstep(0.0, 0.16, d);
  // Lưỡi: mép ngoài sắc, trong nhạt dần. Vuốt: sáng nhất giữa nét
  float edge = mix(1.0 - abs(vUv.y * 2.0 - 1.0), 1.0 - vUv.y, blade), hot = mix(smoothstep(0.55, 1.0, edge), smoothstep(0.8, 0.97, edge), blade);
  float body = mix(smoothstep(0.0, 0.5, edge), 0.16 + 0.84 * edge * edge, blade) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(0.0, 0.03, 1.0 - vUv.y);
  // Sợi chạy dọc cú vung; tan từ đuôi lên và từ trong ra
  float fiber = noise(vec2(vUv.x * 5.0 + seed, vUv.y * mix(4.0, 15.0, blade) + vStrip * 9.0 + seed)) * 0.65 + noise(vec2(vUv.x * 17.0 - seed, vUv.y * mix(7.0, 34.0, blade) + vStrip * 5.0)) * 0.35;
  // Sợi sáng chạy dọc sống lưỡi khi quét.
  float thread = blade * (1.0 - smoothstep(0.0, 0.017, abs(vUv.y - 0.24 - 0.028 * fiber)));
  float a = (body + 0.45 * thread) * smoothstep(0.0, 0.02, d) * (1.0 - smoothstep(tail * 0.3, tail, d));
  a *= mix(1.0, 0.55 + 0.75 * fiber, blade) * smoothstep(fade * 1.35 - 0.32, fade * 1.35, fiber * 0.75 + 0.3 * edge + 0.2 * lead + 0.05);
  vec3 c = mix(hex, core, clamp(hot * (0.7 - 0.5 * fade) + lead * 0.3, 0.0, 1.0)) * (1.0 + 0.8 * lead + 0.5 * hot);
  gl_FragColor = vec4(c * a * gain, a * 0.6);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Chớp trúng đòn: ngôi sao nhọn và vòng loé, luôn quay về máy ảnh. */
const HIT_VERT = `uniform float size; varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * size; gl_Position = projectionMatrix * c; }`;
const HIT_FRAG = `uniform float k, turn; uniform vec3 hex, core; varying vec2 vUv;
float star(vec2 p, float thin) { return clamp(thin / (abs(p.x * p.y) + thin * 0.5) - 0.35, 0.0, 2.0); }
void main() {
  float r = length(vUv), cs = cos(turn), sn = sin(turn), out1 = 1.0 - smoothstep(0.25, 1.0, r);
  vec2 p = mat2(cs, -sn, sn, cs) * vUv, q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p;
  float s = star(p, 0.006 * (1.0 - k) + 0.0004) * out1 + star(q * 1.7, 0.005 * (1.0 - k) + 0.0004) * out1 * 0.7;
  float ring = smoothstep(0.1, 0.0, abs(r - 0.18 - 0.7 * k)) * (1.0 - k) * 0.7, ball = smoothstep(0.3 * (1.0 - k) + 0.02, 0.0, r);
  float a = clamp((s + ring + ball * 1.4) * (1.0 - k * k), 0.0, 1.6);
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(hex, core, clamp(ball * 1.2 + s * 0.35, 0.0, 1.0)) * a * 1.5, min(a, 1.0) * 0.5);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let quad: THREE.BufferGeometry | null = null;
export function impactMesh(): SlashMesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: HIT_VERT, fragmentShader: HIT_FRAG, transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { k: { value: 0 }, turn: { value: 0 }, size: { value: 1 }, hex: { value: new THREE.Color() }, core: { value: new THREE.Color() } },
  });
  const o = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>((quad ??= new THREE.PlaneGeometry(2, 2)), mat);
  o.visible = false; o.renderOrder = 6; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.userData.noBulletHoles = true;
  return o;
}
export function paintImpact(o: SlashMesh, form: FormId, size: number, turn: number) {
  const u = o.material.uniforms;
  u.size.value = size; u.turn.value = turn;
  (u.hex.value as THREE.Color).setHex(slashHex(form)); (u.core.value as THREE.Color).setHex(slashHex(form)).lerp(white, 0.8);
}

const white = new THREE.Color(0xffffff);
export type SlashMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
/** Một vệt, dùng lại nhiều lần. */
export function slashMesh(): SlashMesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    // Cộng sáng nhưng vẫn che bớt nền, để vệt giữ màu cả trên nền trời sáng
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { head: { value: 0 }, tail: { value: SLASH.tail }, fade: { value: 0 }, seed: { value: 0 }, gain: { value: 1 }, blade: { value: 0 }, hex: { value: new THREE.Color() }, core: { value: new THREE.Color() } },
  });
  const o = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(slashGeometry(SLASH.claw.tp), mat);
  o.visible = false; o.renderOrder = 5; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.userData.noBulletHoles = true;
  return o;
}
export const slashHex = (form: FormId) => (form in HERO_LOOK ? HERO_LOOK[form as HeroId].glow : ZOMBIES[form as ZombieId].look.glow);

/** Kiểu vệt của một nhát: `roll` độ nghiêng mặt vung quanh hướng nhìn (rad): 0 quét ngang, π/2 bổ dọc; `flip`: quét từ phải sang trái. */
export interface Stroke { blade: boolean; roll: number; flip: boolean; size: number; /** Dời sang bên (phần bán kính), âm là trái. */ side: number }
/** Vệt của nhát đang vung: cào phải chéo từ trên phải xuống trái, cào trái ngược lại, hai tay thì hai chùm vệt xé từ hai bên khép xuống; Chiến Giáp bổ gần dọc, Trấn môn quét ngang. */
export function strokesOf(form: FormId, kind: 'light' | 'heavy' | 'e', left: boolean): Stroke[] {
  const hero = form in HERO_LOOK, s = left ? -1 : 1, one = (deg: number, side = s, size = 1, dx = 0): Stroke => ({ blade: hero, roll: (deg * Math.PI * side) / 180, flip: side > 0, size, side: dx * side });
  if (!hero) return kind === 'heavy' ? [one(76, 1, 1.08, 0.31), one(76, -1, 1.08, 0.31)] : [one(form === 'ape' ? 54 : 60)];
  if (form === 'guardian') return kind === 'e' ? [one(6, 1, 1.25)] : [one(kind === 'heavy' ? 84 : 58, 1, kind === 'heavy' ? 1.18 : 1.05)];
  if (paired(form as HeroId, kind)) return [one(74, 1, 1.05, 0.2), one(74, -1, 1.05, 0.2)];
  return [one(form === 'thunder' ? 65 : 56, s, 0.92)];
}

/** Tay cầm lưỡi nào để lại vệt trong nhát này (Chiến Giáp). */
const paired = (form: HeroId, kind: 'light' | 'heavy' | 'e') => form !== 'guardian' && kind !== 'light' && HEROES[form][kind].hits.length === 1;
export const bladeArms = (form: HeroId, kind: 'light' | 'heavy' | 'e', left: boolean): ('L' | 'R')[] => (form === 'guardian' ? ['R'] : paired(form, kind) ? ['R', 'L'] : [left ? 'L' : 'R']);
const ribbons = new Map<string, THREE.BufferGeometry>();
/** Dải vệt đi đúng đường lưỡi: `at(t)` trả gốc và mũi lưỡi ở phần `t` (0 → 1) của cú giáng. */
export function ribbonGeometry(key: string, at: (t: number) => [THREE.Vector3, THREE.Vector3]): THREE.BufferGeometry {
  let g = ribbons.get(key);
  if (g) return g;
  const n = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= n; j++) {
    const [root, tip] = at(j / n);
    pos.push(...tip.toArray(), ...root.toArray()); uv.push(j / n, 0, j / n, 1);
    if (j < n) { const q = j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('strip', new THREE.Float32BufferAttribute(new Array((n + 1) * 2).fill(0), 1));
  g.setIndex(idx);
  ribbons.set(key, g);
  return g;
}
/** Vẽ dải vệt lưỡi: `sweep` 0 → 1 theo cú giáng, `fade` 0 → 1 tan hết. */
export function drawRibbon(o: SlashMesh, g: THREE.BufferGeometry, form: FormId, view: 'tp' | 'fp', sweep: number, fade: number, seed: number) {
  o.visible = sweep > 0 && fade < 1;
  if (!o.visible) return;
  const u = o.material.uniforms;
  o.geometry = g; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
  u.head.value = sweep * 1.02; u.fade.value = fade; u.seed.value = seed; u.gain.value = SLASH.gain[view]; u.blade.value = 1;
  (u.hex.value as THREE.Color).setHex(slashHex(form)); (u.core.value as THREE.Color).setHex(slashHex(form)).lerp(white, 0.6);
}

/** Đặt vệt vào thời điểm `sweep` (0 → 1 lưỡi quét hết cung) và `fade` (0 → 1 tan hết). */
export function drawSlash(o: SlashMesh, st: Stroke, form: FormId, view: 'tp' | 'fp', sweep: number, fade: number, seed: number) {
  o.visible = sweep > 0 && fade < 1;
  if (!o.visible) return;
  const u = o.material.uniforms, shape = SLASH[st.blade ? 'blade' : 'claw'][view];
  o.geometry = slashGeometry(shape);
  const pitch = Math.atan2(shape.bow, shape.radius);   // giữa vệt vẫn đi ngang tâm nhìn dù tâm cung lệch
  o.rotation.set(pitch, 0, st.roll, 'ZXY');
  o.scale.set((st.flip ? -1 : 1) * st.size, st.size, st.size);
  o.position.set(0, -shape.bow * st.size, 0).applyEuler(o.rotation);
  o.position.x += st.side * shape.radius;
  u.head.value = sweep * 1.12; u.fade.value = fade; u.seed.value = seed; u.gain.value = SLASH.gain[view]; u.blade.value = st.blade ? 1 : 0;
  (u.hex.value as THREE.Color).setHex(slashHex(form)); (u.core.value as THREE.Color).setHex(slashHex(form)).lerp(white, 0.6);
}
