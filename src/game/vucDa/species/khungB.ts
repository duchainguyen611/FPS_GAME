import { DA_CAO, DA_MAU, DA_VAN, DOI_DA, HAT_MIN, noiKhoi } from './matNet';
import { muotLuoi } from './muotLuoi';
import { cungMau, nanBung, type Bung } from './bungNguoi';
import { hanMat } from '../bosses/muot';
import { CREST_FACETS_LOW } from '../../../world/kheVong/crest';
import * as THREE from 'three';
import { SWING } from '../mobPose';
import { glow, setGlow } from '../sculpt';
import type { Down, MobNodes, MobPose, SpeciesDef } from '../zodiac';

/**
 * Khung nặn quái đi cùng boss Ngọ, Mùi, Thân, Dậu, Tuất, Hợi. Cùng cách nặn và ánh sáng với con lợn, con rồng (armorCarving trong models.ts):
 * thân là các ống đổi tiết diện, giáp là phiến than vát cạnh, màu nằm ở đỉnh, lõi nóng tự sáng ngay trên lưới.
 * Mỗi con chỉ có HAI lưới có xương (thân và phần sáng riêng từng con) nên khớp không hở và chỉ tốn hai lượt vẽ.
 * Mọi toạ độ nặn là toạ độ con vật lúc đứng nghỉ (mét, mặt nhìn −Z, đất y = 0). Chân tính ngược từ bàn chân nên không trượt, không chìm.
 */
export type P3 = [number, number, number];
/** Tâm ống, bán trục ngang và dày. */
export type Knot = [number, number, number, number, number?];
export type Paint = number | ((t: number) => number);
const TAU = Math.PI * 2, X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0];
export const rnd = (a: number, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Màu tự sáng (kênh thứ tư của màu đỉnh) nướng sẵn trên lưới (vết nứt than hồng, than cháy); k tối đa 6,3. */
export const hot = (hex: number, k = 1.6) => Math.round(k * 10) * 0x1000000 + hex;
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Bậc mềm từ a tới b. */
export const span = (x: number, a: number, b: number) => { const k = sat((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

let skin: THREE.MeshStandardMaterial | null = null;
/** Một vật liệu cho cả 30 loài: biên dịch một lần. Vân đá, vết sứt rỉ, ánh lạnh ở mép lấy đúng công thức armorCarving của boss; đã có viền sáng của quái (mobRim) nên rimMob bỏ qua. */
function stone(): THREE.MeshStandardMaterial {
  if (skin) return skin;
  skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.32 });
  skin.name = 'vucda-dan-quai'; skin.userData.surface = -1; skin.defines = { ...skin.defines, VUCDA_RIM: 1 };
  skin.customProgramCacheKey = () => 'vucda-dan-quai';
  skin.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vStone;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = position;');
    sh.fragmentShader = `varying vec3 vStone;
      float grain(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    ` + sh.fragmentShader.replace('#include <color_fragment>', 'vec3 heat = vColor.rgb * vColor.a; diffuseColor.rgb *= vColor.rgb * (1.0 - vColor.a);').replace('#include <opaque_fragment>', `
      { vec3 eye = normalize(vViewPosition);
      float edge = 1.0 - abs(dot(normal, eye)), sky = smoothstep(-0.55, 0.86, normal.y);
      float fleck = grain(floor(vStone * 95.0)) - 0.5, patina = grain(floor(vStone * 32.0)) - 0.5;
      vec3 rim = mix(vec3(0.51, 0.17, 0.06), vec3(0.56, 0.76, 1.0), sky);
      float shine = pow(max(dot(normalize(eye + vec3(-0.5, 0.8, 0.25)), normal), 0.0), 32.0);
      outgoingLight += diffuseColor.rgb * (0.29 + sky * 0.38) + rim * (0.42 * edge * edge * edge + 0.15 * shine);
      outgoingLight *= 1.0 + fleck * 0.2 + patina * 0.16;
      float grit = grain(floor(vStone * 41.0)) * 0.42 + grain(floor(vStone * 13.0)) * 0.58, chips = smoothstep(0.76, 0.97, grit + fleck * 0.18);
      outgoingLight = mix(outgoingLight, mix(vec3(0.12, 0.074, 0.051) * (0.65 + sky), outgoingLight * 0.62, smoothstep(0.1, 0.3, diffuseColor.b)), chips * 0.8);
      outgoingLight *= 0.76 + grit * 0.51;
      outgoingLight = mix(outgoingLight, heat, vColor.a); }
      #include <opaque_fragment>`);
  };
  return skin;
}

const skinNet = new Map<string, THREE.MeshStandardMaterial>();
/** Bản mặt sạch của {@link stone}: cùng màu, cùng ánh viền, thay hạt vuông bằng loang mượt và vân da mảnh. Loài nào khai `net` thì dùng. */
/** `da`: con tạc bằng đá, chỗ màu đất đá có hốc sứt và sần nổi khối; vải, vàng, sừng thì không. `lo`: độ rõ của lỗ chân lông 0…1 (kim loại, thân sứa là 0). */
/** `tat`: độ sáng còn lại của lửa sơn trên thân (1 đang sống, 0 đã tắt). Con nào có lửa trên thân thì có vật liệu riêng để tắt riêng; cùng một shader nên không biên dịch thêm. */
function stoneNet(da = false, lo = 1, tat?: { value: number }): THREE.MeshStandardMaterial {
  const ten = `${da} ${lo}`, co = tat ? undefined : skinNet.get(ten); if (co) return co;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
  if (!tat) skinNet.set(ten, m); m.name = 'vucda-dan-quai-net'; m.userData.surface = -1; m.defines = { ...m.defines, VUCDA_RIM: 1 }; m.customProgramCacheKey = () => 'vucda-dan-quai-net';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vStone;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvStone = position;'); sh.uniforms.uDa = { value: da ? 1 : 0 }; sh.uniforms.uLo = { value: lo }; sh.uniforms.uTat = tat ?? { value: 1 };
    sh.fragmentShader = `varying vec3 vStone; uniform float uDa, uLo, uTat;
      ${HAT_MIN}
    ` + sh.fragmentShader.replace('#include <color_fragment>', 'vec3 heat = mix(vec3(0.03, 0.025, 0.022), vColor.rgb * vColor.a, uTat); diffuseColor.rgb *= vColor.rgb * (1.0 - vColor.a);\nfloat hoc = 0.0, san = 0.0, tho = 0.0; if (uDa > 0.0) { float lon = max(vColor.r, max(vColor.g, vColor.b)); tho = (1.0 - smoothstep(0.62, 0.74, 1.0 - min(vColor.g, vColor.b) / max(lon, 0.001))) * (1.0 - smoothstep(0.16, 0.26, lon)) * (1.0 - vColor.a); ' + DA_VAN.replace('float hoc', 'hoc') + ' diffuseColor.rgb *= mix(1.0, ' + DA_MAU + ', tho * 0.6); }').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${noiKhoi('tho * (' + DA_CAO + ')', 'uLo * (1.0 - vColor.a)')}`).replace('#include <opaque_fragment>', `
      { vec3 eye = normalize(vViewPosition);
      float edge = 1.0 - abs(dot(normal, eye)), sky = smoothstep(-0.55, 0.86, normal.y);
      ${DOI_DA}
      vec3 rim = mix(vec3(0.51, 0.17, 0.06), vec3(0.56, 0.76, 1.0), sky);
      float shine = pow(max(dot(normalize(eye + vec3(-0.5, 0.8, 0.25)), normal), 0.0), 32.0);
      outgoingLight += diffuseColor.rgb * (0.29 + sky * 0.38) + rim * (0.42 * edge * edge * edge + 0.15 * shine);
      outgoingLight *= 1.0 + patina * 0.26;
      outgoingLight = mix(outgoingLight, heat, vColor.a); }
      #include <opaque_fragment>`);
  };
  return m;
}

// ───────────────────────── Bộ nặn ─────────────────────────

/** Ba tông của phiến giáp: mặt phiến (chọn theo hạt), mép vát, sườn. */
export interface Tone { face: number[]; edge: number[]; side: number }
export const COAL: Tone = { face: [0x25252b, 0x41424b, 0x53545e], edge: [0x938575, 0x707a82, 0x707a82], side: 0x1b1b20 };
/** Màu chung của nhà boss (cùng số với bosses/*_hinh.ts): than, sắt, vàng cũ, vàng sáng, sọc cảnh báo. */
export const ROCK = 0x41424b, IRON = 0x53535a, WORN = 0x938575, BLACK = 0x141318, OCHRE = 0xe79715, GOLD = 0xb8833f, GILT = 0xf0b45e;
/** Phiến đồng nâu viền vàng như giáp ngực của boss. */
export const GILDED: Tone = { face: [0x5c3a22, 0x6e4526, 0x4c3020], edge: [GILT, GOLD, GOLD], side: 0x2a1b14 };
/** Phiến than viền vàng. */
export const NOBLE: Tone = { face: [0x25252b, 0x33343c, 0x41424b], edge: [GOLD, GILT, WORN], side: 0x1b1b20 };
export interface SweepOpt { side?: P3; n?: number; steps?: number; flute?: number; flat?: boolean; /** Không sẫm ở gốc. */ even?: boolean; open?: boolean; /** [xương, t0, t1, xương kế, …]: trộn dần từ t0 tới t1. */ skin?: (string | number)[]; twist?: number }
const _c = new THREE.Color(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _o = new THREE.Object3D();

export class Carve {
  private p: number[] = []; private c: number[] = []; private idx: number[] = []; private s: number[] = []; private w: number[] = [];
  private m = new THREE.Matrix4(); private inv = false; private suffix = ''; private cur = 0;
  /** 1 bên phải (+X), −1 bên trái khi đang nặn đối xứng. */ k: 1 | -1 = 1;
  constructor(private names: string[], private rest: THREE.Vector3[]) {}
  get tris() { return this.idx.length / 3; }
  private find(n: string): number { let i = this.suffix ? this.names.indexOf(n + this.suffix) : -1; if (i < 0) i = this.names.indexOf(n); if (i < 0) throw new Error(`thiếu khớp ${n}${this.suffix}`); return i; }
  /** Các khối sau đây gắn vào khớp này (đang nặn đối xứng thì tự thêm R / L). */
  on(n: string): this { this.cur = this.find(n); return this; }
  /** Lưới sáng đi kèm: soi gương cùng lúc. */ twin: Carve | null = null;
  /** Nặn nửa phải rồi soi gương sang trái (cả lưới sáng đi kèm). */
  both(f: (k: 1 | -1) => void): this {
    const all: Carve[] = this.twin ? [this, this.twin] : [this], was = all.map((c) => ({ m: c.m.clone(), inv: c.inv, cur: c.cur }));
    for (const k of [1, -1] as const) { all.forEach((c, i) => { c.k = k; c.cur = was[i].cur; c.suffix = k > 0 ? 'R' : 'L'; if (k < 0) { c.m.copy(was[i].m).multiply(_o.matrix.makeScale(-1, 1, 1)); c.inv = !was[i].inv; } }); f(k); }
    all.forEach((c, i) => { c.m.copy(was[i].m); c.inv = was[i].inv; c.cur = was[i].cur; c.suffix = ''; c.k = 1; }); return this;
  }
  /** Nặn trong hệ con đặt tại `at`, xoay `rot` (XYZ), phóng `k`. */
  at(at: P3, rot: P3, f: () => void, k: number | P3 = 1): this {
    const m = this.m.clone(), was = this.inv; _o.position.set(...at); _o.rotation.set(...rot); if (typeof k === 'number') _o.scale.setScalar(k); else _o.scale.set(...k); _o.updateMatrix();
    this.m.multiply(_o.matrix); if (_o.matrix.determinant() < 0) this.inv = !this.inv; f(); this.m.copy(m); this.inv = was; return this;
  }
  private v(x: number, y: number, z: number, hex: number, val: number, a = this.cur, b = a, wb = 0): number {
    const q = _v.set(x, y, z).applyMatrix4(this.m), h = hex > 0xffffff, k = h ? Math.floor(hex / 0x1000000) / 10 : val, c = _c.setHex(hex % 0x1000000), e = h ? 1 : 0;
    this.p.push(q.x, q.y, q.z); this.c.push(c.r * k, c.g * k, c.b * k, e); this.s.push(a, b, 0, 0); this.w.push(1 - wb, wb, 0, 0); return this.p.length / 3 - 1;
  }
  private f(a: number, b: number, c: number) { if (this.inv) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  /** Tam giác phẳng rời. */
  tri(a: P3, b: P3, c: P3, hex: number, val = 1): this { this.f(this.v(...a, hex, val), this.v(...b, hex, val), this.v(...c, hex, val)); return this; }
  quad(a: P3, b: P3, c: P3, d: P3, hex: number, val = 1): this { const i = this.v(...a, hex, val), j = this.v(...b, hex, val), k = this.v(...c, hex, val), l = this.v(...d, hex, val); this.f(i, j, k); this.f(i, k, l); return this; }
  /** Ống đổi tiết diện dọc đường cong (thân, chân, sừng, lông, dây). Tự bịt hai đầu nếu đầu không nhọn. */
  sweep(hex: Paint, knots: Knot[], o: SweepOpt = {}): this {
    const n = o.n ?? 8, steps = o.steps ?? 2, last = knots.length - 1, N = last * steps, flute = o.flute ?? 0;
    const path = new THREE.CatmullRomCurve3(knots.map((q) => new THREE.Vector3(q[0], q[1], q[2]))), wide = new THREE.Vector3(...(o.side ?? X)), across = new THREE.Vector3(), at = new THREE.Vector3(), tan = new THREE.Vector3(), rows: number[][] = [], rowHex: number[] = [];
    const sk = o.skin, bone = (t: number): [number, number, number] => { if (!sk) return [this.cur, this.cur, 0]; let a = this.find(sk[0] as string); for (let i = 1; i < sk.length; i += 3) { const t0 = sk[i] as number, t1 = sk[i + 1] as number, b = this.find(sk[i + 2] as string); if (t < t1) return [a, b, t <= t0 ? 0 : (t - t0) / (t1 - t0)]; a = b; } return [a, a, 0]; };
    const V: number[][] = [], S: [number, number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, j = Math.min(last - 1, Math.floor(i / steps)), f = i / steps - j, A = knots[j], B = knots[j + 1], w = mix(A[3], B[3], f), h = mix(A[4] ?? A[3], B[4] ?? B[3], f);
      path.getPoint(t, at); path.getTangent(t, tan); if (Math.abs(tan.dot(wide)) > 0.995) wide.set(...(Math.abs(tan.y) > 0.9 ? X : Y));
      across.crossVectors(tan, wide).normalize(); wide.crossVectors(across, tan);
      const r: number[] = [];
      for (let q = 0; q < n; q++) { const a = (TAU * (q + (o.twist ?? 0) * t)) / n, g = q % 2 ? 1 - flute : 1, x = Math.cos(a) * w * g, y = Math.sin(a) * h * g; r.push(at.x + wide.x * x + across.x * y, at.y + wide.y * x + across.y * y, at.z + wide.z * x + across.z * y); }
      V.push(r); S.push(bone(t)); rowHex.push(typeof hex === 'number' ? hex : hex(t));
    }
    const lit = (t: number, q: number) => (o.even ? 1 : 0.56 + 0.64 * Math.min(1, t * 3)) * (q % 2 ? (1 - flute) ** 3 : 1);
    if (!o.flat) {
      for (let i = 0; i <= N; i++) { const r: number[] = []; for (let q = 0; q < n; q++) r.push(this.v(V[i][q * 3], V[i][q * 3 + 1], V[i][q * 3 + 2], rowHex[i], lit(i / N, q), ...S[i])); rows.push(r); }
      for (let i = 1; i <= N; i++) for (let q = 0; q < n; q++) { const r = (q + 1) % n, a = rows[i - 1][q], b = rows[i - 1][r], c = rows[i][q], d = rows[i][r]; this.f(a, b, c); this.f(c, b, d); }
    } else for (let i = 1; i <= N; i++) for (let q = 0; q < n; q++) {
      const r = (q + 1) % n, e = lit(i / N, 0) * (0.86 + 0.28 * rnd(i, q, n)), P = (row: number, z: number) => this.v(V[row][z * 3], V[row][z * 3 + 1], V[row][z * 3 + 2], rowHex[row], e, ...S[row]);
      const a = P(i - 1, q), b = P(i - 1, r), c = P(i, q), d = P(i, r); this.f(a, b, c); this.f(c, b, d);
    }
    if (!o.open) for (const i of [0, N]) { const K = knots[i ? last : 0]; if (Math.max(K[3], K[4] ?? K[3]) < 0.012) continue; const r: number[] = []; for (let q = 0; q < n; q++) r.push(this.v(V[i][q * 3], V[i][q * 3 + 1], V[i][q * 3 + 2], rowHex[i], lit(i / N, 0) * 0.9, ...S[i])); for (let q = 1; q < n - 1; q++) if (i) this.f(r[0], r[q], r[q + 1]); else this.f(r[0], r[q + 1], r[q]); }
    return this;
  }
  /** Vị trí nghỉ của khớp (bên phải nếu là cặp). */
  pos(n: string): P3 { let i = this.names.indexOf(n); if (i < 0) i = this.names.indexOf(n + 'R'); const q = this.rest[i]; return [q.x, q.y, q.z]; }
  /** Chi hai đoạn liền da qua ba khớp; `r`: bán kính ở gốc, giữa đùi, gối, giữa cẳng, cổ (ngang, dày). `bow`: đẩy bắp ra trước / sau. */
  limb(hex: Paint, a: string, b: string, c: string, r: (number | [number, number])[], o: SweepOpt = {}, bow = 0): this {
    const A = this.pos(a), B = this.pos(b), C = this.pos(c), m = (p: P3, q: P3, d: number): P3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + d], K = [A, m(A, B, bow), B, m(B, C, -bow), C].map((p, i): Knot => { const q = r[i]; return typeof q === 'number' ? [...p, q] : [...p, ...q]; });
    return this.sweep(hex, K, { n: 7, steps: 2, skin: [a, 0.4, 0.6, b], ...o });
  }
  /** Phiến than vát cạnh, mép sứt, đầu phiến chồng lên phiến sau: gốc `at`, chạy theo `along`, mặt quay ra `out`. */
  slab(at: P3, along: P3, out: P3, w: number, thick: number, seed: number, tone: Tone = COAL, cut = 0.12): this {
    const n = new THREE.Vector3(...out).normalize(), d = new THREE.Vector3(...along), u = d.clone().cross(n).normalize(), p = new THREE.Vector3(...at), L = d.length(), pick = (l: number[], q: number) => l[Math.min(l.length - 1, Math.floor(q * l.length))];
    const face = pick(tone.face, rnd(seed, 17)), O = [[-0.44, 0], [-0.55, 0.52], [-0.24, 0.9], [0.1, 1], [0.5, 0.62], [0.42, 0]];
    const C = O.map(([x, y], i) => p.clone().addScaledVector(u, w * (x + (rnd(i, seed) - 0.5) * 0.15)).addScaledVector(d, y + (rnd(seed, i, 4) - 0.5) * 0.14).addScaledVector(n, thick * (0.45 + 0.4 * rnd(seed, i, 5))));
    const mid = p.clone().addScaledVector(d, 0.5).addScaledVector(n, thick * 1.3), I = C.map((a) => a.clone().lerp(mid, cut + 0.02 * Math.min(1, L)).addScaledVector(n, thick * 0.22)), B = C.map((a) => a.clone().addScaledVector(n, -thick)), T = (q: THREE.Vector3): P3 => [q.x, q.y, q.z];
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6, bevel = pick(tone.edge, rnd(seed, i, 8)), k = 0.86 + 0.3 * rnd(seed, i, 3);
      this.tri(T(mid), T(I[j]), T(I[i]), face, k); this.quad(T(I[i]), T(I[j]), T(C[j]), T(C[i]), bevel, k); this.quad(T(C[i]), T(C[j]), T(B[j]), T(B[i]), tone.side);
    }
    return this;
  }
  /** Vảy / lông dẹt có sống giữa, hai mặt kín; `axis` là chiều dài, `out` mặt ngoài. */
  leaf(hex: number, at: P3, axis: P3, out: P3, w: number, thick: number, tip = hex, blunt = 0.25): this {
    const o = new THREE.Vector3(...at), d = new THREE.Vector3(...axis), n = new THREE.Vector3(...out).normalize(), u = d.clone().cross(n).normalize(), P = (t: number, x: number, y: number): P3 => { _a.copy(o).addScaledVector(d, t).addScaledVector(u, x * w).addScaledVector(n, y * thick); return [_a.x, _a.y, _a.z]; };
    const r0 = [P(0, -0.34, 0), P(0, 0, 0.5), P(0, 0.34, 0)], r1 = [P(0.5, -0.5, 0.05), P(0.5, 0, 0.8), P(0.5, 0.5, 0.05)], r2 = [P(1 - blunt * 0.4, -0.5 * blunt, 0.2), P(1, 0, 0.45), P(1 - blunt * 0.4, 0.5 * blunt, 0.2)], b0 = P(0, 0, -0.5), b1 = P(0.5, 0, -0.5);
    for (const [a, b, h, v] of [[r0, r1, hex, 0.8], [r1, r2, tip, 1.1]] as const) { this.quad(a[0], a[1], b[1], b[0], h, v * 0.84); this.quad(a[1], a[2], b[2], b[1], h, v * 1.12); }
    this.quad(r0[0], r1[0], b1, b0, hex, 0.55); this.quad(r0[2], b0, b1, r1[2], hex, 0.55); this.tri(r1[0], r2[0], b1, tip, 0.6); this.tri(r2[2], r1[2], b1, tip, 0.6); this.quad(b1, r2[0], r2[1], r2[2], tip, 0.6);
    return this;
  }
  /** Tấm cắt theo đường viền lồi (đơn vị mét, mặt trước +Z của hệ con, ngược chiều kim đồng hồ), có mép vát. */
  panel(outline: [number, number][], thick: number, at: P3, rot: P3, hex: number, edge = hex, inset = 0.12, back = true, dish = 0): this {
    return this.at(at, rot, () => {
      const n = outline.length, cx = outline.reduce((s, q) => s + q[0], 0) / n, cy = outline.reduce((s, q) => s + q[1], 0) / n, t = thick / 2, I = outline.map(([x, y]): P3 => [mix(x, cx, inset), mix(y, cy, inset), t]), F = outline.map(([x, y]): P3 => [x, y, t * 0.35]), B = outline.map(([x, y]): P3 => [x, y, -t]), c: P3 = [cx, cy, t + dish], q: P3 = [cx, cy, -t + dish * 0.6];
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = 0.9 + 0.2 * rnd(i, n, 7); this.tri(c, I[i], I[j], hex, k); this.quad(I[i], F[i], F[j], I[j], edge, k); this.quad(F[i], B[i], B[j], F[j], edge, 0.7); if (back) this.tri(q, B[j], B[i], hex, 0.6); }
    });
  }
  /** Nẹp viền chạy theo mép của tấm {@link panel} (hai mặt); `from`…`to`: chỉ vài cạnh. */
  trim(outline: [number, number][], width: number, lift: number, at: P3, rot: P3, hex: number, from = 0, to = outline.length): this {
    return this.at(at, rot, () => { const n = outline.length, cx = outline.reduce((s, q) => s + q[0], 0) / n, cy = outline.reduce((s, q) => s + q[1], 0) / n, I = (i: number, z: number): P3 => { const [x, y] = outline[i % n], l = Math.hypot(x - cx, y - cy); return [x - ((x - cx) / l) * width, y - ((y - cy) / l) * width, z]; }, O = (i: number, z: number): P3 => { const [x, y] = outline[i % n], l = Math.hypot(x - cx, y - cy); return [x + ((x - cx) / l) * 0.006, y + ((y - cy) / l) * 0.006, z]; }; for (let i = from; i < to; i++) { this.quad(O(i, lift), O(i + 1, lift), I(i + 1, lift * 1.3), I(i, lift * 1.3), hex); this.quad(O(i + 1, -lift), O(i, -lift), I(i, -lift * 1.3), I(i + 1, -lift * 1.3), hex); this.quad(O(i, -lift), O(i + 1, -lift), O(i + 1, lift), O(i, lift), hex); } });
  }
  /** Khối tròn xoay quanh trục +Y của hệ con; biên dạng [bán kính, cao] từ dưới lên. */
  lathe(profile: [number, number][], seg: number, hex: number | number[], at: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], flat = true, scale: number | P3 = 1): this {
    return this.at(at, rot, () => {
      for (let i = 1; i < profile.length; i++) {
        const [r0, y0] = profile[i - 1], [r1, y1] = profile[i], h = typeof hex === 'number' ? hex : hex[(i - 1) % hex.length]; let ring: number[][] = [];
        for (let j = 0; j < seg; j++) {
          const a = (j / seg) * TAU, b = ((j + 1) / seg) * TAU, k = flat ? 0.9 + 0.2 * rnd(i, j, seg) : 1;
          if (flat) { const A: P3 = [Math.sin(a) * r0, y0, Math.cos(a) * r0], B: P3 = [Math.sin(b) * r0, y0, Math.cos(b) * r0], C: P3 = [Math.sin(b) * r1, y1, Math.cos(b) * r1], D: P3 = [Math.sin(a) * r1, y1, Math.cos(a) * r1]; if (r0 < 1e-4) this.tri(A, C, D, h, k); else if (r1 < 1e-4) this.tri(A, B, C, h, k); else this.quad(A, B, C, D, h, k); }
          else ring.push([this.v(Math.sin(a) * r0, y0, Math.cos(a) * r0, h, 1), this.v(Math.sin(a) * r1, y1, Math.cos(a) * r1, h, 1)]);
        }
        if (!flat) { for (let j = 0; j < seg; j++) { const a = ring[j], b = ring[(j + 1) % seg]; if (r0 > 1e-4) this.f(a[0], b[0], b[1]); if (r1 > 1e-4) this.f(a[0], b[1], a[1]); } ring = []; }
      }
    }, scale);
  }
  /** Trụ kín có mép vát nhỏ, trục +Y. */
  drum(hex: number, r: number, h: number, at: P3, rot: P3 = [0, 0, 0], seg = 10, edge = hex, r1 = r): this { const b = Math.min(r, h) * 0.14; return this.lathe([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r1, h / 2 - b], [r1 - b, h / 2], [0, h / 2]], seg, [hex, edge, hex, edge, hex], at, rot); }
  /** Trụ trơn hai đầu bịt, trục +Y (rẻ hơn {@link drum}). */
  rod(hex: number, r: number, h: number, at: P3, rot: P3 = [0, 0, 0], seg = 7, cap = hex, r1 = r): this { return this.lathe([[0, -h / 2], [r, -h / 2], [r1, h / 2], [0, h / 2]], seg, [cap, hex, cap], at, rot); }
  /** Đai: vòng tiết diện chữ nhật quanh trục +Y. */
  band(hex: number, r: number, w: number, t: number, at: P3, rot: P3 = [0, 0, 0], seg = 12, scale: number | P3 = 1): this { return this.lathe([[r, -w / 2], [r + t, -w / 2 + t * 0.3], [r + t, w / 2 - t * 0.3], [r, w / 2]], seg, hex, at, rot, true, scale); }
  /** Vành kín (cả mặt trong), trục +Y. */
  hoop(hex: number, r: number, w: number, t: number, at: P3, rot: P3 = [0, 0, 0], seg = 14, scale: number | P3 = 1): this { return this.lathe([[r, -w / 2], [r + t, -w / 2], [r + t, w / 2], [r, w / 2], [r, -w / 2]], seg, hex, at, rot, true, scale); }
  box(hex: number, w: number, h: number, d: number, at: P3, rot: P3 = [0, 0, 0], top = hex): this {
    return this.at(at, rot, () => { const x = w / 2, y = h / 2, z = d / 2; this.quad([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], hex); this.quad([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], hex); this.quad([x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], hex, 0.92); this.quad([-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], hex, 0.92); this.quad([-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], top, 1.1); this.quad([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], hex, 0.7); });
  }
  /** Đầu bu lông năm cạnh, trục +Z của hệ con. */
  bolt(hex: number, r: number, h: number, at: P3, rot: P3 = [0, 0, 0]): this {
    return this.at(at, rot, () => { const T: P3[] = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, b = ((i + 1) / 5) * TAU, A: P3 = [Math.cos(a) * r, Math.sin(a) * r, 0], B: P3 = [Math.cos(b) * r, Math.sin(b) * r, 0], C: P3 = [B[0] * 0.8, B[1] * 0.8, h], D: P3 = [A[0] * 0.8, A[1] * 0.8, h]; this.quad(A, B, C, D, hex, 0.8); T.push(D); } this.tri(T[0], T[1], T[2], hex, 1.15); this.quad(T[0], T[2], T[3], T[4], hex, 1.15); });
  }
  /** Cục đá / bắp thịt: khối 20 mặt (detail 1: 80 mặt) méo nhẹ. */
  lump(hex: number, at: P3, r: P3, rot: P3 = [0, 0, 0], rough = 0.1, detail = 1, flat = true, seed = 1): this {
    const g = new THREE.IcosahedronGeometry(1, detail), q = g.attributes.position;
    this.at(at, rot, () => {
      const seen = new Map<string, number>();
      for (let i = 0; i < q.count; i += 3) {
        const id: number[] = [];
        for (let j = i; j < i + 3; j++) { const x = q.getX(j), y = q.getY(j), z = q.getZ(j), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`, k = 1 + (rnd(Math.round(x * 50) + seed, Math.round(y * 50), Math.round(z * 50)) - 0.5) * 2 * rough; if (flat) id.push(this.v(x * k, y * k, z * k, hex, 0.88 + 0.24 * rnd(i, seed))); else { let v = seen.get(key); if (v === undefined) seen.set(key, v = this.v(x * k, y * k, z * k, hex, 1)); id.push(v); } }
        this.f(id[0], id[1], id[2]);
      }
    }, r); g.dispose(); return this;
  }
  /** Mắt / đèn: thấu kính dẹt sáng, mặt quay −Z của hệ con. */
  gem(hex: number, w: number, h: number, d: number, at: P3, rot: P3 = [0, 0, 0], seg = 6): this {
    return this.at(at, rot, () => { for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, b = ((i + 1) / seg) * TAU, A: P3 = [Math.cos(a) * w, Math.sin(a) * h, 0], B: P3 = [Math.cos(b) * w, Math.sin(b) * h, 0]; this.tri([0, 0, -d], B, A, hex); this.tri([0, 0, d], A, B, hex); } });
  }
  /** Xích: các mắt lục giác xoay so le chạy theo đường cong. */
  chain(hex: number, pts: P3[], r: number, count: number, wire = r * 0.3): this {
    const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < count; i++) { const t = (i + 0.5) / count; c.getPointAt(t, _a); c.getTangentAt(t, _b); q.setFromUnitVectors(_v.set(0, 1, 0), _b); q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i % 2 ? Math.PI / 2 : 0)); e.setFromQuaternion(q); const at: P3 = [_a.x, _a.y, _a.z]; this.at(at, [e.x, e.y, e.z], () => { const O: P3[] = [], I: P3[] = []; for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + Math.PI / 6; O.push([Math.cos(a) * r, Math.sin(a) * r * 1.45, 0]); I.push([Math.cos(a) * (r - wire), Math.sin(a) * (r * 1.45 - wire), 0]); } for (let j = 0; j < 6; j++) { const l = (j + 1) % 6, z = (a: P3, d: number): P3 => [a[0], a[1], d]; this.quad(z(O[j], wire / 2), z(O[l], wire / 2), z(I[l], wire / 2), z(I[j], wire / 2), hex, 1.1); this.quad(z(O[l], -wire / 2), z(O[j], -wire / 2), z(I[j], -wire / 2), z(I[l], -wire / 2), hex, 0.8); this.quad(z(O[j], -wire / 2), z(O[l], -wire / 2), z(O[l], wire / 2), z(O[j], wire / 2), hex, 0.9); } }); }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.s, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.w, 4)); g.setIndex(this.idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

// ───────────────────────── Khớp, chân, hoạt ảnh ─────────────────────────

/** Mục tiêu một bàn chân: lệch so với lúc đứng (m), gập bàn chân, `air` 1 = treo theo thân, không bám đất. */
export interface Foot { x: number; y: number; z: number; pitch: number; air: number; /** Chỉ lúc gục riêng: 1 buông hẳn xuống mặt đất. */ lie: number }
/** Nhịp chung đã làm mềm, mọi loài dùng. */
export interface Beat {
  t: number; seed: number; /** Đang di chuyển 0…1, chạy nhanh 0…1. */ move: number; run: number; /** Pha bước (radian). */ ph: number; /** Nhịp thở −1…1. */ br: number;
  /** Lấy đà đòn đặc biệt 0…1 (tan nhanh khi đòn nổ), bung đòn 0…1, rung khi sắp nổ. */ W: number; X: number; shake: number;
  /** Vung thường: co tay, giáng xuống. */ B: number; H: number; stun: number; dead: number;
  /** Giây từ lúc chiêu riêng nổ ra (Infinity: lâu rồi). */ since: number;
}
export interface Limb { a: string; b: string; c: string }
interface LimbData extends Limb { up: string[]; la: number; lb: number; qa: THREE.Quaternion; qb: THREE.Quaternion; pole: THREE.Vector3; foot: THREE.Vector3; phase: number }
export interface Gait { /** Quãng đường một chu kỳ bước (m): phần chung cộng gait += dt × speed / stride thì chân không trượt. */ stride: number; /** Phần chu kỳ chân chạm đất. */ duty: number; lift: number; bob?: number; lean?: number; sway?: number; toe?: number }
export interface Recipe {
  hex: number; /** Độ sáng lúc thường. */ idle?: number; /** Màu lúc sắp nổ đòn. */ alert?: number;
  /** Khớp: [cha, x, y, z]; tên có dấu * là cặp phải / trái. Khớp đầu tiên là thân (gốc). */ bones: Record<string, [string, number, number, number]>;
  carve(s: Carve, g: Carve): void;
  /** Chân: [khớp hông, gối, cổ chân, pha chân phải, pha chân trái]. */ legs?: [string, string, string, number, number][]; gait?: Gait;
  /** Tay đặt theo điểm nắm: [vai, khuỷu, cổ tay]. */ arms?: [string, string, string][];
  /** Con bay (gốc ở độ cao fly). */ fly?: boolean; /** Cho phép bộ phận cắm xuống đất bao nhiêu khi ra đòn (m). */ dig?: number; /** Đổ về bên nào (1 phải), góc đổ. */ fall?: number; fallPitch?: number;
  pose(n: MobNodes, b: Beat, F: Foot[], r: Rig): void;
  /**
   * Cú gục riêng: đặt thân, đầu, chân cho phần `k` 0…1 của cú gục, ngã lệch bên `s` (1 phải, −1 trái); trả về độ cao còn bay (m).
   * Khung tự nối mượt từ thế đang đứng, hạ thân cho bộ phận đỡ vừa chạm đất và kê bàn chân theo mặt đất. Không có: đổ nghiêng kiểu chung.
   */
  die?(n: MobNodes, k: number, s: 1 | -1, F: Foot[], r: Rig): number; down?: Down;
  /** Tay buông theo cú gục, gọi khi thân đã nằm đúng độ cao nên đích của bàn tay tính thẳng từ mặt đất. */ limp?(n: MobNodes, k: number, s: 1 | -1, r: Rig): void;
  /** Việc làm sau cùng, khi mọi khớp đã yên (kéo dây cáp tới móc…). */ late?(n: MobNodes, r: Rig): void;
  light?(b: Beat): number;
  /** Tầm bao để không bị cắt khung hình (m). */ reach?: number;
  /** Bo mịn lưới và dùng mặt da sạch (muotLuoi.ts, matNet.ts). */ net?: boolean; /** Con tạc bằng đá: mặt sần, sứt. */ da?: boolean;
  /** Hàn các mặt gãy của cùng một khối thành mặt cong trước khi bo (cần `net`); băng luôn giữ cạnh, con `da` thì đá xám cũng giữ. */ han?: boolean; /** Độ rõ của lỗ chân lông 0…1; bỏ trống là 1. */ lo?: number;
  /** Bụng người nặn thêm (bungNguoi.ts). */ bung?: Bung; /** Các màu phải giữ cạnh sắc khi hàn (vảy thép). */ cung?: number[];
}
const Q = () => new THREE.Quaternion(), V3 = () => new THREE.Vector3();
const _P = V3(), _H = V3(), _T = V3(), _D = V3(), _N = V3(), _K = V3(), _y = V3(), _z = V3(), _Q = Q(), _Qa = Q(), _Qb = Q(), _Qi = Q(), _e = new THREE.Euler(), _M = new THREE.Matrix4();
function frame(dir: THREE.Vector3, pole: THREE.Vector3, out: THREE.Quaternion) { _z.crossVectors(dir, pole).normalize(); _y.crossVectors(_z, dir); _M.makeBasis(dir, _y, _z); return out.setFromRotationMatrix(_M); }

/** Hàn mặt cho quái con: mặt gãy dưới 57° và cùng màu là một mặt cong. */
const HAN_QUAI = { goc: 0.54, mau: 0.72, sac: 0.2 };
/** Đỉnh phải giữ cạnh đẽo: băng (xanh lam rõ), và đá xám khi con vật tạc bằng đá. */
function giuCanh(g: THREE.BufferGeometry, da: boolean, cung?: number[]) { const C = g.attributes.color.array, sac = cung && cungMau(C, cung); return (v: number) => { if (sac?.(v)) return true; const r = C[v * 4], n = C[v * 4 + 1], b = C[v * 4 + 2], lon = Math.max(r, n, b); if (C[v * 4 + 3] > 0.5) return false; return (b > r * 2.2 && b > 0.1 && n > r) || (da && lon < 0.3 && Math.min(r, n, b) > lon * 0.5); }; }

export class Rig {
  names: string[] = []; up: number[] = []; rest: THREE.Vector3[] = []; local: THREE.Vector3[] = []; legs: LimbData[] = []; arms: Record<string, LimbData> = {}; feet: Foot[] = [];
  /** Cú gục riêng: độ hạ thân theo từng nấc, ngã phải và ngã trái; chỗ nhớ tạm thế đang đứng. */
  private sink: [number[], number[]] = [[0, 0], [0, 0]]; private keepQ: THREE.Quaternion[] = []; private keepP: THREE.Vector3[] = []; private keepS: THREE.Vector3[] = []; private keepF: Foot[] = []; private weighing = false;
  /** Các đỉnh của từng bàn chân, tính từ cổ chân. */ private soles: THREE.Vector3[][] = [];
  /** Các đỉnh nhô ra của từng món trong `down.nam`, tính từ khớp của nó. */ private tips: [string, THREE.Vector3[]][] = [];
  /** Thân có chỗ sơn lửa tự sáng. */ private lua = false;
  geo!: THREE.BufferGeometry; lamp!: THREE.BufferGeometry; drop = [0, 0, 0, 0, 0, 0, 0, 0, 0]; liftW = [...this.drop]; liftX = [...this.drop]; liftH = [...this.drop];
  constructor(public r: Recipe) {
    const add = (n: string, up: string, x: number, y: number, z: number) => { this.names.push(n); const i = up ? this.names.indexOf(up) : -1; if (up && i < 0) throw new Error(`khớp ${n} thiếu cha ${up}`); this.up.push(i); const p = new THREE.Vector3(x, y, z); this.rest.push(p); this.local.push(i < 0 ? p.clone() : p.clone().sub(this.rest[i])); };
    for (const [k, [up, x, y, z]] of Object.entries(r.bones)) if (k.endsWith('*')) for (const [s, q] of [['R', 1], ['L', -1]] as const) add(k.slice(0, -1) + s, up.endsWith('*') ? up.slice(0, -1) + s : up, x * q, y, z); else add(k, up, x, y, z);
    const limb = (a: string, b: string, c: string, phase: number): LimbData => {
      const at = (n: string) => this.rest[this.names.indexOf(n)], A = at(a), B = at(b), C = at(c), up: string[] = []; for (let i = this.up[this.names.indexOf(a)]; i >= 0; i = this.up[i]) up.unshift(this.names[i]);
      const u = B.clone().sub(A), l = C.clone().sub(B), d = C.clone().sub(A).normalize(), pole = u.clone().addScaledVector(d, -u.dot(d)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); pole.normalize();
      const la = u.length(), lb = l.length(); return { a, b, c, up, la, lb, qa: frame(u.normalize(), pole, Q()).invert(), qb: frame(l.normalize(), pole, Q()).invert(), pole, foot: C.clone(), phase };
    };
    for (const [a, b, c, pr, pl] of r.legs ?? []) for (const [s, p] of [['R', pr], ['L', pl]] as const) { this.legs.push(limb(a + s, b + s, c + s, p)); this.feet.push({ x: 0, y: 0, z: 0, pitch: 0, air: 0, lie: 0 }); }
    for (const [a, b, c] of r.arms ?? []) { const pair = this.names.includes(a + 'R'); for (const s of pair ? ['R', 'L'] : ['']) this.arms[a + s] = limb(a + s, b + s, c + s, 0); }
    const s = new Carve(this.names, this.rest), g = new Carve(this.names, this.rest); s.twin = g; r.carve(s, g); this.geo = s.build(); this.lamp = g.build(); if (r.han) { this.geo.userData.da = giuCanh(this.geo, !!r.da, r.cung); this.geo = hanMat(this.geo, HAN_QUAI); this.lamp = hanMat(this.lamp, HAN_QUAI); }
    if (r.net) { const thu = r.han ? 0.92 : undefined; this.geo = muotLuoi(this.geo, undefined, undefined, thu); this.lamp = muotLuoi(this.lamp, undefined, undefined, thu); }
    if (r.bung) this.geo = nanBung(this.geo, this.lamp, r.bung);
    const mau = this.geo.attributes.color; if (mau.itemSize > 3) for (let i = 0; i < mau.count && !this.lua; i++) this.lua = mau.getW(i) > 0.05;
  }
  /** Vị trí và hướng của khớp cha trong hệ con vật → _P, _Q. */
  private parent(n: MobNodes, up: string[]) { _P.set(0, 0, 0); _Q.identity(); for (const k of up) { const o = n[k]; _P.add(_D.copy(o.position).applyQuaternion(_Q)); _Q.multiply(o.quaternion); } }
  /** Đặt chi hai đoạn sao cho đầu mút tới (x, y, z) trong hệ con vật; `hand`: hướng bàn (null: giữ theo cẳng). */
  private solve(n: MobNodes, L: LimbData, x: number, y: number, z: number, hand: THREE.Quaternion | null, px?: number, py?: number, pz?: number) {
    this.parent(n, L.up); _H.copy(n[L.a].position).applyQuaternion(_Q).add(_P); _T.set(x, y, z); _D.subVectors(_T, _H);
    const d = Math.max(Math.abs(L.la - L.lb) + 0.004, Math.min(L.la + L.lb - 0.002, _D.length())); _D.normalize();
    if (px === undefined) _N.copy(L.pole).applyQuaternion(_Q); else _N.set(px, py!, pz!); _N.addScaledVector(_D, -_N.dot(_D)); if (_N.lengthSq() < 1e-6) _N.set(0, 0, 1).addScaledVector(_D, -_D.z); _N.normalize();
    const c = (L.la * L.la + d * d - L.lb * L.lb) / (2 * L.la * d), s = Math.sqrt(Math.max(0, 1 - c * c));
    _K.copy(_D).multiplyScalar(L.la * c).addScaledVector(_N, L.la * s); _T.copy(_D).multiplyScalar(d).sub(_K); _K.normalize(); _T.normalize();
    frame(_K, _N, _Qa).multiply(L.qa); frame(_T, _N, _Qb).multiply(L.qb);
    n[L.a].quaternion.copy(_Qi.copy(_Q).invert()).multiply(_Qa); n[L.b].quaternion.copy(_Qi.copy(_Qa).invert()).multiply(_Qb); if (hand) n[L.c].quaternion.copy(_Qi.copy(_Qb).invert()).multiply(hand);
  }
  /** Đưa bàn tay tới một điểm trong hệ con vật (khuỷu hướng về px, py, pz). Gọi sau khi đã xoay thân, vai. */
  reach(n: MobNodes, arm: string, x: number, y: number, z: number, px?: number, py?: number, pz?: number, hand: THREE.Quaternion | null = null) { this.solve(n, this.arms[arm], x, y, z, hand, px, py, pz); }
  /** Vị trí trong hệ con vật của một điểm gắn trên khớp `bone` (toạ độ lúc nghỉ) → out. */
  point(n: MobNodes, bone: string, at: P3, out: THREE.Vector3): THREE.Vector3 { out.set(...at).sub(this.rest[this.names.indexOf(bone)]); for (let i = this.names.indexOf(bone); i >= 0; i = this.up[i]) out.applyQuaternion(n[this.names[i]].quaternion).add(n[this.names[i]].position); return out; }
  spin(n: MobNodes, bone: string, out: THREE.Quaternion): THREE.Quaternion { out.identity(); for (let i = this.names.indexOf(bone); i >= 0; i = this.up[i]) out.premultiply(n[this.names[i]].quaternion); return out; }
  reset(n: MobNodes) { for (let i = 0; i < this.names.length; i++) { const o = n[this.names[i]]; o.position.copy(this.local[i]); o.quaternion.identity(); o.scale.set(1, 1, 1); } }
  private along(l: number[], k: number) { const m = l.length - 1, i = Math.min(m - 0.001, k * m), j = Math.floor(i); return mix(l[j], l[j + 1], i - j); }
  /** Cú gục riêng của loài, nối từ thế đang có trong `n`. */
  private collapse(n: MobNodes, p: MobPose) {
    const s = p.seed < 0.5 ? 1 : -1, k = p.dead, w = span(k, 0, 0.14), body = n[this.names[0]], D = this.r.down!;
    if (w < 1) { for (let i = 0; i < this.names.length; i++) { const o = n[this.names[i]]; (this.keepQ[i] ??= Q()).copy(o.quaternion); (this.keepP[i] ??= V3()).copy(o.position); (this.keepS[i] ??= V3()).copy(o.scale); } this.feet.forEach((F, i) => { this.keepF[i] = { ...F }; }); }
    this.reset(n); for (const F of this.feet) F.x = F.y = F.z = F.pitch = F.air = F.lie = 0;
    const air = this.r.die!(n, k, s, this.feet, this), lift = this.along(this.sink[s > 0 ? 0 : 1], k);
    // Lún thì nâng ngay; còn hở thì rơi nhanh dần cho tới lúc chạm đất
    if (!this.weighing) { body.position.y += air + (lift < 0 ? lift * plunge(k, D.from, D.hit) : lift); this.r.limp?.(n, k, s, this); }
    if (w < 1) {
      for (let i = 0; i < this.names.length; i++) { const o = n[this.names[i]]; o.quaternion.copy(_Qi.copy(this.keepQ[i]).slerp(o.quaternion, w)); o.position.lerpVectors(this.keepP[i], o.position, w); o.scale.lerpVectors(this.keepS[i], o.scale, w); }
      this.feet.forEach((F, i) => { const o = this.keepF[i]; F.x = mix(o.x, F.x, w); F.y = mix(o.y, F.y, w); F.z = mix(o.z, F.z, w); F.pitch = mix(o.pitch, F.pitch, w); F.air = mix(o.air, F.air, w); F.lie *= w; });
    }
    if (!this.weighing && !(this.r.fly && k < D.hit)) for (const [b, l] of this.tips) this.lay(n, b, l);
  }
  /** Đầu món thò xuống dưới mặt đất thì xoay món quanh khớp cho tới khi nó nằm trên mặt; khớp cũng ở dưới đất thì nhấc cả khớp lên. */
  private lay(n: MobNodes, b: string, tips: THREE.Vector3[]) {
    const o = n[b], at = this.rest[this.names.indexOf(b)], up = this.up[this.names.indexOf(b)], cha = up < 0 ? _Q3.identity() : this.spin(n, this.names[up], _Q3);
    for (let lap = 0; lap < 4; lap++) {
      const goc = this.point(n, b, [at.x, at.y, at.z], _P3), y0 = goc.y; if (y0 < 0.03) { o.position.add(_P2.set(0, 0.03 - y0, 0).applyQuaternion(_Q2.copy(cha).invert())); }
      const y = Math.max(y0, 0.03); _Qi2.copy(cha).multiply(o.quaternion); let low = -0.012; _d.set(0, 0, 0);
      for (const q of tips) { _P2.copy(q).applyQuaternion(_Qi2); if (_P2.y + y < low) { low = _P2.y + y; _d.copy(_P2); } }
      const L = _d.length(), h = Math.hypot(_d.x, _d.z); if (L < 1e-4) return;
      _P2.set(h > 1e-4 ? -_d.z / h : 1, 0, h > 1e-4 ? _d.x / h : 0); _Q2.setFromAxisAngle(_P2, Math.asin(Math.max(-1, -y / L)) - Math.asin(Math.max(-1, Math.min(1, _d.y / L))));
      o.quaternion.copy(cha).invert().multiply(_Q2).multiply(_Qi2);
    }
  }
  animate(n: MobNodes, p: MobPose, g: THREE.MeshBasicMaterial) {
    const r = this.r, b = BEAT, G = r.gait, body = n[this.names[0]], h0 = this.local[0].y; this.reset(n);
    const u = 1 - p.strike, live = 1 - span(p.dead, 0, 0.25);
    b.t = p.t; b.seed = p.seed; b.move = span(p.speed, 0.05, 1) * live; b.run = span(p.speed, 2.6, 5) * live; b.ph = p.gait * TAU; b.br = Math.sin(p.t * 2.1 + p.seed * 9);
    b.stun = p.stun * live; b.dead = p.dead; b.since = p.since ?? Infinity;
    b.W = (p.strike > 0 ? 1 - span(u, 0, 0.16) : span(p.wind, 0, 0.8)) * live * (1 - p.stun); b.X = p.strike > 0 ? span(u, 0.02, 0.18) * (1 - span(u, 0.4, 1)) * live : 0; b.shake = p.wind > 0.55 ? Math.sin(p.t * 58) * (p.wind - 0.55) * 2 * live : 0;
    b.B = p.swing > 0 ? span(p.swing, 0, SWING.back) * (1 - span(p.swing, SWING.go, 1)) * live : 0; b.H = p.swing > 0 ? span(p.swing, SWING.go, 1) * (1 - span(p.swing, SWING.hold, SWING.end)) * live : 0;
    body.position.y += b.br * 0.006 * h0;
    for (let i = 0; i < this.feet.length; i++) {
      const F = this.feet[i], L = this.legs[i]; F.x = F.y = F.z = F.pitch = F.air = F.lie = 0; if (!G) continue;
      const k = p.gait + L.phase, f = k - Math.floor(k), S = G.stride * G.duty * b.move;
      if (f < G.duty) F.z = (f / G.duty - 0.5) * S; else { const w = (f - G.duty) / (1 - G.duty), e = w * w * (3 - 2 * w); F.z = (0.5 - e) * S; F.y = Math.sin(w * Math.PI) * G.lift * b.move; F.pitch = -Math.sin(w * Math.PI * 1.5) * (G.toe ?? 0.6) * b.move; }
    }
    if (G) { body.position.y -= (G.bob ?? 0.05) * h0 * b.move * (0.5 + 0.5 * Math.cos(b.ph * 2)); body.rotation.set(-(G.lean ?? 0.1) * b.run, 0, Math.sin(b.ph) * (G.sway ?? 0.04) * b.move); }
    r.pose(n, b, this.feet, this);
    body.position.y += this.along(this.liftW, b.W) + this.along(this.liftX, b.X) + this.along(this.liftH, b.H);
    if (b.stun > 0) { const q = b.stun * (this.legs.length || r.fly ? 1 : 0.2); body.rotation.z += Math.sin(p.t * 7.3) * 0.1 * q; body.rotation.x += (Math.sin(p.t * 5.1) * 0.05 - 0.07) * q; body.position.x += Math.sin(p.t * 7.3 + 0.7) * 0.05 * h0 * q; body.position.y -= 0.07 * h0 * (this.legs.length ? q : 0); if (n.head) { n.head.rotation.x -= 0.32 * b.stun; n.head.rotation.z += Math.sin(p.t * 6.1) * 0.24 * b.stun; } }
    const own = p.dead > 0 && !!r.die, tip = own ? 0 : p.dead;
    if (own) this.collapse(n, p);
    if (tip > 0) {
      const k = tip, side = r.fall ?? 1, a = Math.min(1, (k / 0.78) ** 2) - Math.sin(sat((k - 0.78) / 0.22) * Math.PI) * 0.05;
      _e.set((r.fallPitch ?? 0) * a, 0, -side * 1.5 * a); body.quaternion.premultiply(_Qa.setFromEuler(_e)); body.position.y += this.along(this.drop, k); body.position.x -= side * h0 * 0.35 * a;
      if (n.head) n.head.rotation.z += side * 0.18 * a;
    }
    for (let i = 0; i < this.legs.length; i++) {
      const L = this.legs[i], F = this.feet[i], air = Math.max(F.air, span(tip, 0, 0.35)); let x = L.foot.x + F.x, y = L.foot.y + F.y, z = L.foot.z + F.z;
      _e.set(F.pitch, 0, 0); _Qi2.setFromEuler(_e);
      if (air > 0) { _P2.copy(L.foot); _P2.x += F.x; _P2.y += F.y + tip * 0.1 * h0; _P2.z += F.z + tip * 0.12 * h0 * (i % 4 < 2 ? 1 : -1); _P2.sub(this.local[0]).applyQuaternion(body.quaternion).add(body.position); x = mix(x, _P2.x, air); y = mix(y, _P2.y, air); z = mix(z, _P2.z, air); _Qi2.slerp(_Q2.copy(body.quaternion).multiply(_Qa.setFromEuler(_e)), air); }
      if (own) { let g = 0; for (const q of this.soles[i] ?? []) g = Math.max(g, -_P2.copy(q).applyQuaternion(_Qi2).y); y = mix(y, Math.max(mix(y, g, F.lie), g), span(p.dead, 0, 0.1)); }
      this.solve(n, L, x, y, z, _Qi2);
    }
    r.late?.(n, this);
    const base = r.idle ?? 1.25, lit = r.light ? r.light(b) : base * (1 + 0.08 * b.br) + b.W * 2 + b.X * 1.6 + b.H * 0.6 + Math.abs(b.shake) * 0.4;
    if (g.userData.tat) g.userData.tat.value = 1 - span(p.dead, 0.1, 0.75);
    setGlow(g, mix(b.stun > 0 ? mix(lit, base * (Math.sin(p.t * 31) > 0.2 ? 0.75 : 0.12), sat(b.stun * 2)) : lit, 0.05, span(p.dead, 0.1, 0.75)), g.userData.hex as number);
  }
  spawn(): { root: THREE.Group; glow: THREE.MeshBasicMaterial; nodes: MobNodes } {
    const nodes: MobNodes = {}, bones = this.names.map((k, i) => { const o = new THREE.Bone(); o.name = k; o.position.copy(this.local[i]); nodes[k] = o; return o; }), root = new THREE.Group(), g = glow(this.r.hex, this.r.idle ?? 1.25); g.vertexColors = true; if (this.r.net && this.lua) g.userData.tat = { value: 1 };
    bones.forEach((o, i) => { if (this.up[i] < 0) root.add(o); else bones[this.up[i]].add(o); });
    const sk = new THREE.Skeleton(bones, this.rest.map((q) => new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z))), S = this.geo.boundingSphere!, ball = new THREE.Sphere(S.center.clone(), S.radius + (this.r.reach ?? S.radius * 0.6));
    for (const [geo, m] of [[this.geo, this.r.net ? stoneNet(this.r.da, this.r.lo, g.userData.tat) : stone()], [this.lamp, g]] as const) { const o = new THREE.SkinnedMesh(geo, m); o.bind(sk, IDENTITY); o.boundingSphere = ball; o.userData.noBulletHoles = true; o.castShadow = o.receiveShadow = m !== g; root.add(o); }
    return { root, glow: g, nodes };
  }
  /** Đo thử lúc đổ và lúc ra đòn để con vật nằm đúng mặt đất, không lún. */
  settle() {
    const m = this.spawn(), v = new THREE.Vector3(), t = new THREE.Vector3(), M = this.names.map(() => new THREE.Matrix4()), P = this.geo.attributes.position, S = this.geo.attributes.skinIndex, W = this.geo.attributes.skinWeight, inv = this.rest.map((q) => new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z)), base = { t: 0, seed: 0, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, stun: 0, dead: 0 };
    const low = (p: Partial<MobPose>, on?: Set<number>) => { this.animate(m.nodes, { ...base, ...p }, m.glow); m.root.updateMatrixWorld(true); this.names.forEach((q, i) => M[i].multiplyMatrices(m.nodes[q].matrixWorld, inv[i])); let y = 1e9; for (let i = 0; i < P.count; i++) { if (on && !on.has(S.getX(i))) continue; v.fromBufferAttribute(P, i); const a = t.copy(v).applyMatrix4(M[S.getX(i)]).y * W.getX(i), w = W.getY(i); y = Math.min(y, w ? a + t.copy(v).applyMatrix4(M[S.getY(i)]).y * w : a); } return y; };
    const drop = [0], pull = (f: (k: number) => Partial<MobPose>) => { const l = [0]; for (let k = 1; k <= 8; k++) l.push(Math.max(0, -(this.r.dig ?? 0.01) - low(f(k / 8)))); return l; };
    if (!this.r.die) for (let k = 1; k <= 8; k++) { const y = low({ dead: k / 8 }); drop.push(this.r.fly ? -y * sat(k / 6) : -y); }
    if (!this.r.fly) { this.liftW = pull((k) => ({ wind: ramp(k) * 0.8 })); this.liftX = pull((k) => ({ strike: 0.98 - 0.16 * ramp(k) })); this.liftH = pull((k) => ({ swing: SWING.go + (1 - SWING.go) * ramp(k) })); }
    this.drop = drop;
    if (this.r.die && this.r.down) {
      this.legs.forEach((L, k) => { const c = this.names.indexOf(L.c), pts: THREE.Vector3[] = []; for (let i = 0; i < P.count; i++) if (S.getX(i) === c) pts.push(new THREE.Vector3().fromBufferAttribute(P, i).sub(this.rest[c])); this.soles[k] = rim(pts); });
      this.tips = (this.r.down.nam ?? []).map((q) => { const c = this.names.indexOf(q), pts: THREE.Vector3[] = []; for (const e of [this.geo, this.lamp]) for (let i = 0; i < e.attributes.position.count; i++) if (e.attributes.skinIndex.getX(i) === c) pts.push(new THREE.Vector3().fromBufferAttribute(e.attributes.position, i).sub(this.rest[c])); return [q, rim(pts)]; });
      const N = 24, on = new Set(this.r.down.on.map((q) => this.names.indexOf(q))), side = (seed: number) => Array.from({ length: N + 1 }, (_, k) => (k ? -low({ dead: k / N, seed }, on) : 0));
      this.weighing = true; this.sink = [side(0.2), side(0.8)]; this.weighing = false;
    }
    m.glow.dispose();
  }
}
/** Lọc lấy các đỉnh nhô ra xa nhất theo 26 hướng: đủ để biết khối chạm đất ở đâu dù xoay thế nào. */
const rim = (pts: THREE.Vector3[]) => { const out = new Set<THREE.Vector3>(); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { let top = -Infinity, best: THREE.Vector3 | undefined; for (const p of pts) { const d = p.x * x + p.y * y + p.z * z; if (d > top) { top = d; best = p; } } if (best) out.add(best); } return [...out]; };
/** Ngược của bậc mềm 3x² − 2x³: tham số cho ra giá trị k. */
const ramp = (k: number) => 0.5 - Math.sin(Math.asin(1 - 2 * k) / 3);
const _Qi2 = Q(), _Q2 = Q(), _P2 = V3(), _Q3 = Q(), _P3 = V3(), _d = V3(), IDENTITY = new THREE.Matrix4();
const BEAT: Beat = { t: 0, seed: 0, move: 0, run: 0, ph: 0, br: 0, W: 0, X: 0, shake: 0, B: 0, H: 0, stun: 0, dead: 0, since: Infinity };

/** Loài quái từ một công thức: khuôn nặn một lần ở con đầu tiên. `stride`: quãng đường một chu kỳ bước (m). */
export function species(r: Recipe): SpeciesDef & { stride: number } {
  let rig: Rig | null = null; const get = () => { if (!rig) { rig = new Rig(r); rig.settle(); } return rig; };
  return { stride: r.gait?.stride ?? 1.5, down: r.down, build: () => get().spawn(), animate: (n, p, g) => get().animate(n, p, g) };
}
/** Rơi: nhanh dần từ a tới b. */
export const plunge = (x: number, a: number, b: number) => sat((x - a) / (b - a)) ** 2;
/** Nhô lên rồi về 0 trong khoảng a…b. */
export const bump = (x: number, a: number, b: number) => Math.sin(Math.PI * sat((x - a) / (b - a)));
/** Xoay nối tiếp một khớp quanh ba trục (không cấp phát). */
export const turn = (o: THREE.Object3D, x: number, y = 0, z = 0) => { o.rotation.set(o.rotation.x + x, o.rotation.y + y, o.rotation.z + z); };

// ───────────────────────── Chi tiết dùng lại ─────────────────────────

/** Vân dung nham / tia điện chạy trên da. */
export const vein = (s: Carve, pts: P3[], r: number, hex: number) => s.sweep(hex, pts.map((p, i): Knot => [...p, i === 0 || i === pts.length - 1 ? r * 0.25 : r]), { n: 4, steps: 1, open: true });
/** Ngọn lửa đẽo cạnh: gốc `at`, vươn theo `dir`, uốn nhẹ; ba màu gốc, thân, ngọn. */
export function flame(s: Carve, at: P3, dir: P3, w: number, c: [number, number, number], seed = 1, bend = 0.22): Carve {
  const L = Math.hypot(...dir), j = (i: number) => (rnd(seed, i) - 0.5) * 2 * bend * L, P = (t: number, i: number, k: number): Knot => [at[0] + dir[0] * t + j(i) * (i ? 1 : 0), at[1] + dir[1] * t, at[2] + dir[2] * t + j(i + 5) * (i ? 1 : 0), w * k, w * k * 0.6];
  return s.sweep((t) => (t < 0.3 ? c[0] : t < 0.8 ? c[1] : c[2]), [P(0, 0, 0.75), P(0.33, 1, 1), P(0.68, 2, 0.6), [at[0] + dir[0], at[1] + dir[1], at[2] + dir[2], w * 0.05]], { n: 4, steps: 1, even: true, flat: true });
}
/** Vải rách treo: dải phẳng hai mặt đi qua các điểm, bề ngang `w`. */
export function cloth(s: Carve, hex: Paint, pts: P3[], w: (t: number) => number, side: P3 = [1, 0, 0], skin?: (string | number)[]): Carve {
  return s.sweep(hex, pts.map((p, i): Knot => [...p, Math.max(0.012, w(i / (pts.length - 1))), 0.012]), { n: 4, steps: 1, even: true, flat: true, side, skin });
}
/** Vạt áo quanh hông: các dải lá xếp vòng, chừa bước chân. */
export function skirt(s: Carve, at: P3, r: number, len: number, n: number, colors: number[], rz = r, a0 = 0, a1 = TAU, flare = 0.3): Carve {
  for (let i = 0; i < n; i++) { const a = a0 + ((i + 0.5) / n) * (a1 - a0), x = Math.sin(a), z = -Math.cos(a), l = len * (0.86 + 0.28 * rnd(i, n)); s.leaf(colors[i % colors.length], [at[0] + x * r, at[1], at[2] + z * rz], [x * l * flare, -l, z * l * flare], [x, 0.15, z], ((a1 - a0) * r) / n * 1.7, 0.045, colors[(i + 1) % colors.length], 0.55); }
  return s;
}
/** Đai vàng đen của mỏ, hai mép viền vàng, ôm quanh trục +Y (dấu chung với giáp boss). */
export function checker(s: Carve, r: number, w: number, t: number, at: P3, rot: P3 = [0, 0, 0], seg = 12, scale: number | P3 = 1, a = OCHRE, b = BLACK): Carve {
  return s.at(at, rot, () => { for (let i = 0; i < seg; i++) { const u = (i / seg) * TAU, v = ((i + 1) / seg) * TAU, p = (q: number, y: number, l: number): P3 => [Math.sin(q) * l, y, Math.cos(q) * l], h = w / 2; s.quad(p(u, -h * 0.72, r + t), p(v, -h * 0.72, r + t), p(v, h * 0.72, r + t), p(u, h * 0.72, r + t), i % 2 ? a : b); s.quad(p(u, h * 0.72, r + t), p(v, h * 0.72, r + t), p(v, h, r), p(u, h, r), GILT); s.quad(p(u, -h, r), p(v, -h, r), p(v, -h * 0.72, r + t), p(u, -h * 0.72, r + t), GOLD); } }, scale);
}
/** Huy hiệu Mắt Khe vàng chạm nổi, mặt quay −Z của hệ con: bán kính `r`, con ngươi `core`, lưỡi `ray`. */
export function crest(s: Carve, r: number, at: P3, rot: P3 = [0, 0, 0], core = GILT, ray = GOLD): Carve {
  const k = r * 0.96;
  return s.at(at, rot, () => { for (const q of CREST_FACETS_LOW) { const p = q.p.map(([x, y, h]): P3 => [-x * k, y * k, -h * r * 0.16]); s.quad(p[0], p[1], p[2], p[3], q.glow ? core : q.lit ? GILT : ray, q.glow ? 1 : q.lit ? 1.05 : 0.8); } });
}
