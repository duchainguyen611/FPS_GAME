import * as THREE from 'three';
import { DEG } from '../../core/math';
import { HERO_LOOK, ZOMBIES, type HeroId, type ZombieId } from './config';
import type { FormId } from './creature';
import { COMBO, isDual, type DualCut } from './grip';
import { RAKE_STYLE } from './rake';

/**
 * Vệt cào của quái và vệt chém của Chiến Giáp, kiểu nét vẽ hoạt hình (người dùng 2026-12-27): đầu vệt quét theo cú vung, lõi trắng
 * nóng, rìa màu của từng dạng, đuôi tan thành sợi. Vệt dựng đúng đường lưỡi và đường đầu vuốt, một shader dùng chung cho người thứ ba
 * và góc nhìn thứ nhất, nên không phụ thuộc số khung hình. Chỉ là hình, không đụng luật.
 */

/** Dải vệt nhìn từ hai góc nhìn: phần cuối vệt còn sáng, thời gian tan (giây), độ sáng ở cảnh chính và ở cảnh tay góc nhìn thứ nhất. */
export const SLASH = { tail: 1.08, fade: 0.2, gain: { tp: 1.25, fp: 0.78 } } as const;
/** Chùm vệt vuốt: bốn nét, bề rộng một nét và khoảng cách các nét (m), độ nhọn hai đầu, phần nối dài hai đầu đường vuốt. */
export const RAKE_TRAIL = { tp: { width: 0.07, gap: 0.1, point: 0.8, ends: 0.04 }, fp: { width: 0.056, gap: 0.078, point: 1.05, ends: 0.05 } } as const;
/** Giảm độ sáng chùm vệt nhìn từ ngoài cho màu vẫn rõ, không cháy trắng. */
const RAKE_GAIN: Partial<Record<FormId, number>> = { boss: 0.78, mutant: 0.72, armored: 0.42, shade: 0.8, healer: 0.62, mist: 0.5, ape: 0.5, frenzy: 0.72 };
/** Vệt trước mắt mình mờ bao nhiêu ở đúng tâm ngắm [Chiến Giáp, quái vật] (0 không mờ, 1 trong suốt), và tan trong bao lâu sau khi vung hết đà (phần của đòn): để không rối mắt (người dùng 2026-12-29). */
const CLEAR_VIEW = [0.45, 0.72] as const;
export const FP_FADE = 0.2;
/** Chỉ số nét của lòng vệt (khói, sét, tia lửa…) nằm dưới bốn nét vuốt. */
const CORE = 9;

/** Vệt lưỡi: `position` là chỗ thật. Vệt vuốt: `position` là đường giữa hàng vuốt, `off` là khoảng dàn sang bên theo hướng `across`, xoay bớt về phía máy ảnh để đứng góc nào cũng thấy đủ bốn nét. */
const VERT = `attribute float strip, along, off; attribute vec3 across, dir; varying vec2 vUv; varying vec3 vAt; varying float vStrip, vAlong;
void main() {
  vUv = uv; vStrip = strip; vAlong = along;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  if (off != 0.0) {
    vec3 a = mat3(modelViewMatrix) * across, s = cross(normalize(mat3(modelViewMatrix) * dir), normalize(p.xyz));
    p.xyz += normalize(a + s * (1.6 * sign(dot(s, a)))) * length(a) * off;
  }
  gl_Position = projectionMatrix * p;
  vAt = vec3(gl_Position.x * projectionMatrix[1][1] / projectionMatrix[0][0], gl_Position.y, gl_Position.w);
}`;
const FRAG = `uniform float head, tail, fade, seed, gain, blade, style, open, away; uniform vec3 hex, core; varying vec2 vUv; varying vec3 vAt; varying float vStrip, vAlong;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float zig(float x, float s) { return mix(rnd(vec2(floor(x), s)), rnd(vec2(floor(x) + 1.0, s)), fract(x)); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rnd(i), rnd(i + vec2(1.0, 0.0)), f.x), mix(rnd(i + vec2(0.0, 1.0)), rnd(i + vec2(1.0, 1.0)), f.x), f.y); }
/** Lòng vệt giữa các vuốt, mỗi chủng một chất (RAKE_STYLE). x: phần sáng, y: phần che nền, z: độ trắng nóng. vAlong: quãng đường vuốt đã đi (m). */
vec3 inside(float d) {
  float v = vUv.y * 2.0 - 1.0, belly = 1.0 - v * v, age = clamp(d / tail, 0.0, 1.0), x = vAlong, lit = 0.0, cover = 0.0, hot = 0.0;
  float gone = max(fade, 0.55 * age * age);
  if (style < 1.5) {   // gió: sợi mảnh chạy song song
    float y = vUv.y * 13.0 + 0.5 * sin(x * 4.0 + seed), id = floor(y), r = rnd(vec2(id, seed));
    lit = (1.0 - smoothstep(0.02, 0.2, abs(fract(y) - 0.5))) * step(0.35, r) * (0.25 + 0.6 * r) * smoothstep(0.0, 0.2, fract(x * 0.6 + r)) * belly;
  } else if (style < 2.5) {   // sét nhảy giữa các vuốt
    float tick = floor((head + fade) * 14.0) + seed;
    for (int i = 0; i < 4; i++) { float f = float(i), at = 0.12 + 0.25 * f + 0.4 * (zig(x * (9.0 + 4.0 * f), tick + f * 7.0) - 0.5); lit += pow(0.012 / (abs(vUv.y - at) + 0.012), 1.3) * step(0.38, rnd(vec2(floor(x * 4.0), tick + f))); }
    lit = min(1.5, lit); hot = lit * 0.8; lit += 0.1 * belly;
  } else if (style < 3.5) {   // khói bụi: cụm cuộn, loãng dần
    float n = noise(vec2(x * 5.0 + seed, vUv.y * 3.0 - fade * 1.5)) * 0.6 + noise(vec2(x * 13.0 - seed, vUv.y * 8.0 + fade * 2.0)) * 0.4;
    cover = smoothstep(0.3 + 0.55 * gone, 0.75 + 0.3 * gone, n + 0.22 * belly) * belly * 0.62; lit = cover * (0.3 + 0.35 * n);
  } else if (style < 4.5) {   // nhớt: màng loang và giọt kéo đuôi
    float web = noise(vec2(x * 7.0 + seed, vUv.y * 6.0)), film = smoothstep(0.5, 0.58, web) * (1.0 - smoothstep(0.58, 0.72, web));
    vec2 g = vec2(x * 11.0, vUv.y * 9.0), id = floor(g), q = fract(g) - 0.5; float r = rnd(id + seed), s = 0.12 + 0.26 * r;
    float drop = 1.0 - smoothstep(s * 0.6, s, length(q * vec2(0.8, 1.0) + 0.2 * (r - 0.5)));
    lit = (film * 0.5 + drop * step(0.45, r) * 0.95) * belly; cover = lit * 0.75; hot = drop * step(0.45, r) * smoothstep(0.75, 0.9, r) * 0.5;
  } else if (style < 5.5) {   // tia lửa thép: hạt sáng kéo vệt ngắn
    for (int i = 0; i < 2; i++) { float f = float(i); vec2 g = vec2(x * (5.0 + 3.0 * f) - fade * 2.0, vUv.y * (15.0 + 8.0 * f)), id = floor(g), q = fract(g); float r = rnd(id + seed + f * 5.0); lit += step(0.72, r) * (1.0 - smoothstep(0.1, 0.42, abs(q.y - 0.5))) * smoothstep(0.0, 0.7, q.x) * (1.0 - smoothstep(0.82, 1.0, q.x)) * 1.5; }
    hot = lit; lit *= 0.3 + 0.7 * belly;
  } else {   // bóng tối: nét xé đen, viền sáng
    float n = noise(vec2(x * 6.0 + seed, vUv.y * 5.0 + fade)), edge = abs(v) + 0.5 * (n - 0.5);
    cover = (1.0 - smoothstep(0.45, 0.85, edge)) * 0.72; lit = exp(-pow((edge - 0.66) * 9.0, 2.0)) * 0.5;
  }
  float ends = smoothstep(0.0, 0.05, d) * (1.0 - smoothstep(tail * 0.4, tail, d)) * (1.0 - smoothstep(0.0, 1.0, fade));
  return vec3(lit, cover * smoothstep(0.0, 0.2, d), hot) * ends * smoothstep(0.04, 0.34, vUv.x) * smoothstep(0.0, 0.2, 1.0 - vUv.x);
}
void main() {
  // Trước mắt mình: quanh tâm ngắm vệt mờ đi để vẫn thấy rõ đối thủ, ra ngoài sáng đủ
  float see = mix(1.0, smoothstep(0.08, 0.72, length(vAt.xy / vAt.z)), open);
  // Vệt của người khác vung sát mặt mình: phần gần mắt mờ đi, vẫn thấy rõ ai đang đánh
  see *= mix(1.0, 0.16 + 0.84 * smoothstep(0.7, 1.9, vAt.z), away);
  float d = head - vUv.x - 0.03 * abs(vStrip - 1.4) * (1.0 - blade) * step(vStrip, 8.0);
  if (d <= 0.0) discard;
  if (vStrip > 8.0) {
    vec3 k = inside(d);
    k *= see;
    if (k.x + k.y < 0.004) discard;
    gl_FragColor = vec4(mix(hex, core, clamp(k.z, 0.0, 1.0)) * k.x * gain, min(0.9, max(k.y, k.x * 0.5)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  float lead = 1.0 - smoothstep(0.0, 0.16, d);
  // Lưỡi: mép ngoài sắc, trong nhạt dần. Vuốt: sáng nhất giữa nét
  float slim = 0.16 + 0.84 * smoothstep(0.0, 0.2, d);   // vuốt: đầu vệt vót nhọn như mũi móng
  float edge = mix(1.0 - min(1.0, abs(vUv.y * 2.0 - 1.0) / slim), 1.0 - vUv.y, blade), hot = mix(smoothstep(0.55, 1.0, edge), smoothstep(0.8, 0.97, edge), blade);
  float body = mix(smoothstep(0.0, 0.5, edge), 0.16 + 0.84 * edge * edge, blade) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(0.0, 0.03, 1.0 - vUv.y);
  // Sợi chạy dọc cú vung; tan từ đuôi lên và từ trong ra
  float fiber = noise(vec2(vUv.x * 5.0 + seed, vUv.y * mix(4.0, 15.0, blade) + vStrip * 9.0 + seed)) * 0.65 + noise(vec2(vUv.x * 17.0 - seed, vUv.y * mix(7.0, 34.0, blade) + vStrip * 5.0)) * 0.35;
  // Sợi sáng chạy dọc sống lưỡi khi quét.
  float thread = blade * (1.0 - smoothstep(0.0, 0.017, abs(vUv.y - 0.24 - 0.028 * fiber)));
  float a = (body + 0.45 * thread) * smoothstep(0.0, 0.02, d) * (1.0 - smoothstep(tail * 0.3, tail, d));
  a *= mix(1.0, 0.55 + 0.75 * fiber, blade) * smoothstep(fade * 1.35 - 0.32, fade * 1.35, fiber * 0.75 + 0.3 * edge + 0.2 * lead + 0.05);
  // Lưỡi Kiếm: chùm sợi gió chạy song song. Lôi Kích: tia sét gãy khúc nhảy trên vệt
  float more = 0.0;
  if (blade < 0.5) {} else if (style > 1.5) {
    float tick = floor((head + fade) * 10.0) + seed;
    for (int i = 0; i < 3; i++) { float f = float(i), at = 0.1 + 0.27 * f + 0.46 * (zig(vUv.x * (12.0 + 6.0 * f), tick + f * 7.0) - 0.5); more += pow(0.016 / (abs(vUv.y - at) + 0.016), 1.35) * step(0.3, rnd(vec2(floor(vUv.x * 7.0), tick + f))); }
    more = min(1.6, more * 1.25);
  } else if (style > 0.5) {
    float v = vUv.y * 8.0 + 0.35 * sin(vUv.x * 5.0 + seed), id = floor(v);
    more = (1.0 - smoothstep(0.03, 0.13, abs(fract(v) - 0.5))) * smoothstep(0.0, 0.25, vUv.x - 0.4 * rnd(vec2(id, seed))) * (0.35 + 0.65 * rnd(vec2(id, seed + 3.0))) * (1.0 - 0.6 * vUv.y);
  }
  more *= smoothstep(0.0, 0.03, d) * (1.0 - smoothstep(tail * 0.35, tail, d)) * (1.0 - fade) * smoothstep(0.0, 0.04, 1.0 - vUv.y);
  a = (a + more * 0.75) * see;
  hot = max(hot, more);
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
const NONE = new THREE.BufferGeometry();
for (const [n, k] of [['position', 3], ['uv', 2], ['strip', 1], ['along', 1], ['off', 1], ['across', 3], ['dir', 3]] as const) NONE.setAttribute(n, new THREE.Float32BufferAttribute(new Array(3 * k).fill(0), k));
export type SlashMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
/** Một vệt, dùng lại nhiều lần. */
export function slashMesh(): SlashMesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    // Cộng sáng nhưng vẫn che bớt nền, để vệt giữ màu cả trên nền trời sáng
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { head: { value: 0 }, tail: { value: SLASH.tail }, fade: { value: 0 }, seed: { value: 0 }, gain: { value: 1 }, blade: { value: 0 }, style: { value: 0 }, open: { value: 0 }, away: { value: 0 }, hex: { value: new THREE.Color() }, core: { value: new THREE.Color() } },
  });
  const o = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(NONE, mat);
  o.visible = false; o.renderOrder = 5; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.userData.noBulletHoles = true;
  return o;
}
export const slashHex = (form: FormId) => (form in HERO_LOOK ? HERO_LOOK[form as HeroId].glow : ZOMBIES[form as ZombieId].look.glow);

/** Kiểu vệt của một nhát: `roll` độ nghiêng mặt vung quanh hướng nhìn (rad): 0 quét ngang, π/2 bổ dọc. */
export interface Stroke { roll: number }
/** Độ nghiêng của từng nhát (Lưỡi Kiếm, Lôi Kích), đo trên đường mũi lưỡi thấy trước mắt; tests/clawMarks.test.ts giữ cho khớp. */
const CUT_DEG: Record<DualCut, number> = { slash: 40, wide: 1, rise: 32, scissor: 6, cross: 45, chop: 75 };
/** Mặt chém của nhát đang vung, để nghiêng sóng kiếm cho khớp (vết trên tường nằm ở wallMarks.ts): Hộ Vệ chém thường chéo đổi bên, chuột phải bổ dọc, Trấn môn quét ngang; Lưỡi Kiếm và Lôi Kích theo `COMBO`, `step` là nhát thứ mấy. */
export function strokesOf(form: HeroId, kind: 'light' | 'heavy' | 'e', left: boolean, step?: number): Stroke[] {
  const s = left ? -1 : 1, one = (deg: number, side = s): Stroke => ({ roll: (deg * Math.PI * side) / 180 });
  if (!isDual(form)) return kind === 'e' ? [one(1, 1)] : kind === 'heavy' ? [one(82, 1)] : [one(37)];
  const combo = COMBO[form][kind], st = combo[(step ?? (left ? 1 : 0)) % combo.length];
  return st.arms.map((arm) => one(form === 'thunder' && st.cut === 'slash' ? 48 : CUT_DEG[st.cut], arm === 'L' ? -1 : 1));
}

/** Tay cầm lưỡi nào để lại vệt trong nhát này (Chiến Giáp). */
export const bladeArms = (form: HeroId, kind: 'light' | 'heavy' | 'e', step: number): readonly ('L' | 'R')[] => (isDual(form) ? COMBO[form][kind][step % COMBO[form][kind].length].arms : ['R']);
/** Đường đi của vệt theo phần `t` (0 → 1); `part`: đoạn của cú giáng mà vệt được vẽ, để vệt chạy đúng lúc tay đi qua. */
export type Trail<T> = ((t: number) => T) & { part?: () => [number, number] };
/** Người đứng cuối tầm vẫn trúng khi tim lệch quá góc đòn chừng này (độ), do thân có bề ngang. */
export const BODY_ARC = 12;
/**
 * Nối dài mũi vệt theo hướng lưỡi để chỗ xa nhất trước mặt (+Z) vừa tới `reach` mét: nhìn từ ngoài, vệt tới đâu là trúng tới đó
 * (người dùng 2026-12-28). Gốc vệt giữ nguyên trên lưỡi; lưỡi đã dài hơn `reach` thì thôi. `arc`: nửa góc trúng của đòn (độ), vệt chỉ vẽ trong góc đó
 * cộng bề ngang thân người: phần vung ở hai bên hông, sau lưng không trúng ai thì không để vệt.
 */
export function reachOut(at: (t: number) => [THREE.Vector3, THREE.Vector3], reach: number, arc = 180): Trail<[THREE.Vector3, THREE.Vector3]> {
  // Chỉ tính khi dựng hình lần đầu; các nhát sau dùng lại hình đã có
  let made: { out: (t: number) => [THREE.Vector3, THREE.Vector3]; part: [number, number] } | null = null;
  const make = () => { if (!made) { const out = stretch(at, reach); made = { out, part: arc < 180 ? frontPart((t) => out(t)[1], (arc + BODY_ARC) * DEG) : [0, 1] }; } return made; };
  const f: Trail<[THREE.Vector3, THREE.Vector3]> = (t) => { const { out, part: [a, b] } = make(), pair = out(a + (b - a) * t); for (const p of pair) { const r = Math.hypot(p.x, p.z); if (r > reach) { p.x *= reach / r; p.z *= reach / r; } } return pair; };
  f.part = () => make().part;
  return f;
}
/** Đoạn [đầu, cuối] của nhát mà mũi vệt nằm trong góc `lim` (rad) trước mặt, lan ra từ chỗ vươn xa nhất. Lưỡi giơ thẳng trên đầu hay sát người không tính là lệch. */
export function frontPart(tip: (t: number) => THREE.Vector3, lim: number): [number, number] {
  const n = 60, ok = (t: number) => { const p = tip(t); return Math.abs(p.x) < 0.35 || Math.hypot(p.x, p.z) < 0.5 || Math.abs(Math.atan2(p.x, p.z)) <= lim; };
  let best = 0, z = -9;
  for (let i = 0; i <= n; i++) if (ok(i / n)) { const f = tip(i / n).z; if (f > z) { z = f; best = i; } }
  let a = best, b = best;
  while (a > 0 && ok((a - 1) / n)) a--;
  while (b < n && ok((b + 1) / n)) b++;
  return b > a ? [a / n, b / n] : [0, 1];
}
function stretch(at: (t: number) => [THREE.Vector3, THREE.Vector3], reach: number): (t: number) => [THREE.Vector3, THREE.Vector3] {
  const long = (e: number) => (t: number): [THREE.Vector3, THREE.Vector3] => { const [root, tip] = at(t), r = root.clone(), d = tip.clone().sub(r), l = d.length() || 1; return [r, r.clone().addScaledVector(d, (l + e) / l)]; };
  const far = (e: number) => { const f = long(e); let z = 0; for (let i = 0; i <= 20; i++) z = Math.max(z, f(i / 20)[1].z); return z; };
  let lo = 0, hi = 1.5;
  if (far(0) >= reach) return long(0);
  for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (far(mid) < reach) lo = mid; else hi = mid; }
  return long(hi);
}
const ribbons = new Map<string, THREE.BufferGeometry>();
/** Dải vệt đi đúng đường lưỡi: `at(t)` trả gốc và mũi lưỡi ở phần `t` (0 → 1) của cú giáng. */
export function ribbonGeometry(key: string, at: Trail<[THREE.Vector3, THREE.Vector3]>): THREE.BufferGeometry {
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
  for (const [name, k] of [['along', 1], ['off', 1], ['across', 3], ['dir', 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(new Array((n + 1) * 2 * k).fill(0), k));
  g.setIndex(idx);
  if (at.part) g.userData.part = at.part();
  ribbons.set(key, g);
  return g;
}
/**
 * Chùm vệt vuốt: `at(t)` trả giữa hàng vuốt và hướng dàn các vuốt (đơn vị) ở phần `t` (0 → 1) của cú giáng. Bốn nét song song đi đúng đường vuốt,
 * nhọn hai đầu theo quãng đường, nằm trên một dải lòng vệt; `big`: bề dày so với chuẩn. Hai đầu nối dài một đoạn để vệt chạy ra khỏi mép màn hình.
 */
export function rakeGeometry(key: string, view: 'tp' | 'fp', big: number, at: Trail<{ c: THREE.Vector3; across: THREE.Vector3 }>): THREE.BufferGeometry {
  let g = ribbons.get(key);
  if (g) return g;
  const T = RAKE_TRAIL[view], n = 56, ring = Array.from({ length: n + 1 }, (_, j) => at(j / n));
  const end = (i: number, k: number) => ring[i].c.clone().sub(ring[k].c).normalize().multiplyScalar(T.ends * big);
  ring[0].c.add(end(0, 4)); ring[n].c.add(end(n, n - 4));
  const run = [0];
  for (let j = 1; j <= n; j++) run.push(run[j - 1] + ring[j].c.distanceTo(ring[j - 1].c));
  const pos: number[] = [], uv: number[] = [], strip: number[] = [], along: number[] = [], offs: number[] = [], sides: number[] = [], dirs: number[] = [], idx: number[] = [], way = ring.map((_, j) => ring[Math.min(n, j + 1)].c.clone().sub(ring[Math.max(0, j - 1)].c).normalize());
  const lay = (id: number, off: number, width: number, point: number) => {
    const trim = id === CORE ? 0 : 0.055 * Math.abs(off) ** 1.4;   // nét ngoài ngắn hơn nét giữa
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      const s = (run[j] / (run[n] || 1) - trim) / (1 - 2 * trim), w = width * Math.sin(Math.PI * Math.min(1, Math.max(0, 0.02 + 0.96 * s)) ** 1.15) ** point;
      for (const e of [-0.5, 0.5]) { pos.push(...ring[j].c.toArray()); sides.push(...ring[j].across.toArray()); dirs.push(...way[j].toArray()); offs.push((off + w * e) * big); uv.push(j / n, e + 0.5); strip.push(id); along.push(run[j]); }
      if (j < n) { const q = base + j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
  };
  lay(CORE, 0, T.gap * 4.3, 0.55);
  for (let i = 0; i < 4; i++) { const off = i - 1.5; lay(i, off * T.gap, T.width * (1 - 0.13 * Math.abs(off)), T.point); }
  g = new THREE.BufferGeometry();
  for (const [name, a, k] of [['position', pos, 3], ['uv', uv, 2], ['strip', strip, 1], ['along', along, 1], ['off', offs, 1], ['across', sides, 3], ['dir', dirs, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
  g.setIndex(idx);
  if (at.part) g.userData.part = at.part();
  ribbons.set(key, g);
  return g;
}
/** Vẽ dải vệt lưỡi hoặc chùm vệt vuốt: `sweep` 0 → 1 theo cú giáng, `fade` 0 → 1 tan hết. */
export function drawRibbon(o: SlashMesh, g: THREE.BufferGeometry, form: FormId, view: 'tp' | 'fp', sweep: number, fade: number, seed: number) {
  o.visible = sweep > 0 && fade < 1;
  if (!o.visible) return;
  const u = o.material.uniforms;
  o.geometry = g; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
  u.away.value = view === 'tp' ? 1 : 0; u.open.value = view === 'tp' ? 0 : CLEAR_VIEW[form in HERO_LOOK ? 0 : 1];
  u.head.value = sweep * 1.02; u.fade.value = fade; u.seed.value = seed; u.gain.value = SLASH.gain[view] * (view === 'tp' ? RAKE_GAIN[form as ZombieId] ?? 1 : 1); u.blade.value = form in HERO_LOOK ? 1 : 0; u.style.value = form === 'blade' ? 1 : form === 'thunder' ? 2 : form in HERO_LOOK ? 0 : RAKE_STYLE[form as ZombieId];
  (u.hex.value as THREE.Color).setHex(slashHex(form)); (u.core.value as THREE.Color).setHex(slashHex(form)).lerp(white, 0.6);
}
