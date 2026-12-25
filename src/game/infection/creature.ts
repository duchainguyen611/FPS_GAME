import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HeroId, ZombieId } from './config';
import { SKILL, ZOMBIES } from './config';

/**
 * Hình 8 chủng zombie và 3 Hero của Đại Dịch (đặc tả mục 4, 12), dựng bằng khối vát gắn thẳng vào xương nhân vật có sẵn:
 * giữ mọi hoạt ảnh chân của game, mỗi con một lệnh vẽ, không cần file mô hình ngoài. Không có máu me.
 *
 * Trục mô hình lúc nghỉ: mặt về +Z, trái là +X, mọi xương song song trục thế giới; tay chân duỗi theo −Y.
 */
export type FormId = ZombieId | HeroId;
export const FORMS: FormId[] = ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy', 'guardian', 'blade', 'thunder'];
export const isHeroForm = (f: FormId): f is HeroId => f === 'guardian' || f === 'blade' || f === 'thunder';

/** Xương dùng tới, thứ tự = chỉ số trong skinIndex. */
export const BONES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'UpperArm_R', 'LowerArm_R', 'Hand_R', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R'] as const;
export type Bone = (typeof BONES)[number];
type P3 = [number, number, number];
type Side = 'L' | 'R';
interface Part { bone: Bone; geo: THREE.BufferGeometry }

const _c = new THREE.Color(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4();
const rnd = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Bộ dựng: mỗi hàm thêm một khối vào một xương. `glow` = phần màu tự sáng (0–1). */
class Sculpt {
  parts: Part[] = [];
  private n = 0;
  private add(bone: Bone, g: THREE.BufferGeometry, hex: number, glow: number) {
    const f = g.index ? g.toNonIndexed() : g;
    f.computeVertexNormals();
    const pos = f.getAttribute('position'), nor = f.getAttribute('normal'), n = pos.count, col = new Float32Array(n * 3), gl = new Float32Array(n);
    f.computeBoundingBox();
    const b = f.boundingBox!, h = Math.max(1e-4, b.max.y - b.min.y), id = ++this.n;
    for (let i = 0; i < n; i++) {
      // Sáng tối nướng sẵn: mỗi mặt lệch chút màu, dưới tối hơn trên
      const k = glow > 0 ? 1 : (0.9 + 0.2 * rnd(Math.floor(i / 6), id)) * (0.8 + 0.2 * ((pos.getY(i) - b.min.y) / h)) * (nor.getY(i) < -0.6 ? 0.8 : 1);
      _c.setHex(hex); col[i * 3] = _c.r * k; col[i * 3 + 1] = _c.g * k; col[i * 3 + 2] = _c.b * k; gl[i] = glow;
    }
    for (const a of Object.keys(f.attributes)) if (a !== 'position' && a !== 'normal') f.deleteAttribute(a);
    f.setAttribute('color', new THREE.BufferAttribute(col, 3)); f.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
    this.parts.push({ bone, geo: f });
  }
  /** Khối vát tâm (x, y, z): đáy bw × bd, đỉnh tw × td, cao h, xoay r (độ). Cạnh đứng vát góc (8 mặt bên). */
  box(bone: Bone, [x, y, z]: P3, bw: number, bd: number, tw: number, td: number, h: number, hex: number, r: P3 = [0, 0, 0], glow = 0) {
    const g = new THREE.BufferGeometry(), v: number[] = [], c = 0.24;
    const ring = (w: number, d: number, yy: number): P3[] => { const a = w / 2, e = d / 2, k = Math.min(a, e) * c; return [[a - k, yy, e], [a, yy, e - k], [a, yy, -e + k], [a - k, yy, -e], [-a + k, yy, -e], [-a, yy, -e + k], [-a, yy, e - k], [-a + k, yy, e]]; };
    const lo = ring(bw, bd, -h / 2), hi = ring(tw, td, h / 2), t = (a: P3, b: P3, d: P3) => v.push(...a, ...b, ...d);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; t(lo[j], lo[i], hi[i]); t(lo[j], hi[i], hi[j]); }
    for (let i = 1; i < 7; i++) { t(hi[0], hi[i + 1], hi[i]); t(lo[0], lo[i], lo[i + 1]); }
    // Mặt bên phải quay ra ngoài: vòng đi theo chiều kim đồng hồ nhìn từ trên
    for (let i = 0; i < v.length; i += 9) for (let k = 0; k < 3; k++) { const s = v[i + 3 + k]; v[i + 3 + k] = v[i + 6 + k]; v[i + 6 + k] = s; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.applyMatrix4(_m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(r[0] * 0.01745, r[1] * 0.01745, r[2] * 0.01745)), new THREE.Vector3(1, 1, 1)));
    if (signedVolume(g) < 0) flip(g);
    this.add(bone, g, hex, glow);
  }
  /** Gai / vuốt / sừng / gân: ống từ a tới b, bán kính r0 → r1. */
  rod(bone: Bone, a: P3, b: P3, r0: number, r1: number, hex: number, glow = 0, seg = 5) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), g = new THREE.CylinderGeometry(Math.max(r1, 0.0006), r0, l, seg);
    g.applyMatrix4(_m.compose(A.add(B).multiplyScalar(0.5), _q.setFromUnitVectors(_y, d.normalize()), new THREE.Vector3(1, 1, 1)));
    this.add(bone, g, hex, glow);
  }
  /** Chuỗi ống cong qua các điểm. */
  path(bone: Bone, p: P3[], r0: number, r1: number, hex: number, glow = 0, seg = 5) { const n = p.length - 1; for (let i = 0; i < n; i++) this.rod(bone, p[i], p[i + 1], r0 + ((r1 - r0) * i) / n, r0 + ((r1 - r0) * (i + 1)) / n, hex, glow, seg); }
  /** Bọng, mắt, khớp tròn. */
  orb(bone: Bone, [x, y, z]: P3, r: number, hex: number, glow = 0, sy = 1, detail = 1) { const g = new THREE.IcosahedronGeometry(r, detail); g.scale(1, sy, 1); g.translate(x, y, z); this.add(bone, g, hex, glow); }
}
function signedVolume(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3().fromBufferAttribute(p, 0);
  let v = 0;
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i).sub(o); b.fromBufferAttribute(p, i + 1).sub(o); c.fromBufferAttribute(p, i + 2).sub(o); v += a.dot(b.cross(c)); }
  return v;
}
function flip(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array;
  for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const s = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = s; }
}

const BONEC = 0xcfc3a2, TOOTH = 0xd8ceb0;
const mix = (a: number, b: number, t: number) => { const A = new THREE.Color(a), B = new THREE.Color(b); return A.lerp(B, t).getHex(); };
const SIDES: [Side, number][] = [['L', 1], ['R', -1]];

// ───────────── Zombie ─────────────

interface Build { skin: number; dark: number; glow: number; /** Độ to: vai, ngực, bụng, tay, đùi. */ sh: number; ch: number; be: number; ar: number; le: number; claw: number; pants: number }

/** Thân xác cơ bản: cơ bắp khối vát, quần rách, mặt có hốc mắt sáng và hàm răng. */
function flesh(s: Sculpt, b: Build) {
  const { skin, dark, glow } = b, mid = mix(skin, dark, 0.35), deep = mix(skin, dark, 0.65);
  // Hông, bụng
  s.box('Hips', [0, 0.01, 0], 0.3 * b.be, 0.2, 0.31 * b.be, 0.21, 0.2, b.pants);
  s.box('Hips', [0, 0.1, 0], 0.32 * b.be, 0.215, 0.31 * b.be, 0.21, 0.04, dark);
  s.box('Spine', [0, 0.09, 0], 0.27 * b.be, 0.19, 0.3 * b.ch, 0.2, 0.22, mid);
  for (const y of [0.05, 0.12]) for (const x of [-1, 1]) s.box('Spine', [x * 0.055, y, 0.098], 0.09, 0.03, 0.085, 0.034, 0.06, skin);
  // Ngực, lưng gù
  s.box('Chest', [0, 0.1, -0.01], 0.33 * b.ch, 0.23, 0.42 * b.sh, 0.25, 0.26, skin);
  for (const x of [-1, 1]) { s.box('Chest', [x * 0.088 * b.ch, 0.13, 0.112], 0.16 * b.ch, 0.05, 0.15 * b.ch, 0.04, 0.13, mix(skin, 0xffffff, 0.06), [0, x * 6, x * -4]); s.box('Chest', [x * 0.1 * b.ch, 0.02, 0.085], 0.13 * b.ch, 0.07, 0.15 * b.ch, 0.06, 0.09, mid, [0, 0, x * 8]); }
  s.box('Chest', [0, 0.16, -0.115], 0.26 * b.ch, 0.1, 0.32 * b.sh, 0.08, 0.2, deep, [-8, 0, 0]);
  for (let i = 0; i < 4; i++) s.rod('Chest', [0, 0.02 + i * 0.065, -0.14], [0, 0.045 + i * 0.07, -0.2 - (i === 2 ? 0.02 : 0)], 0.022, 0.004, BONEC);
  // Cổ, đầu
  s.box('Neck', [0, 0.03, 0.005], 0.15, 0.14, 0.12, 0.13, 0.14, mid);
  s.box('Head', [0, 0.135, -0.005], 0.16, 0.19, 0.145, 0.17, 0.2, skin); s.box('Head', [0, 0.235, -0.015], 0.145, 0.165, 0.09, 0.11, 0.045, mid);
  s.box('Head', [0, 0.155, 0.092], 0.155, 0.04, 0.15, 0.03, 0.035, mid, [14, 0, 0]);      // gờ mày
  s.box('Head', [0, 0.105, 0.098], 0.036, 0.04, 0.026, 0.02, 0.06, mid);                   // sống mũi
  for (const x of [-1, 1]) { s.box('Head', [x * 0.04, 0.128, 0.089], 0.045, 0.02, 0.045, 0.02, 0.032, dark); s.box('Head', [x * 0.04, 0.128, 0.099], 0.028, 0.008, 0.03, 0.008, 0.013, glow, [0, 0, x * 14], 1); s.box('Head', [x * 0.065, 0.085, 0.07], 0.03, 0.06, 0.035, 0.05, 0.04, mid, [0, x * 20, 0]); s.box('Head', [x * 0.086, 0.13, -0.01], 0.014, 0.05, 0.02, 0.05, 0.06, mid, [0, 0, x * -10]); }
  s.box('Head', [0, 0.053, 0.082], 0.09, 0.04, 0.1, 0.04, 0.034, dark);                     // miệng
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.018; s.rod('Head', [x, 0.07, 0.103], [x, 0.051 - (i % 2 ? 0 : 0.006), 0.106], 0.007, 0.002, TOOTH, 0, 4); s.rod('Head', [x + 0.009, 0.03, 0.1], [x + 0.009, 0.05, 0.104], 0.007, 0.002, TOOTH, 0, 4); }
  s.box('Head', [0, 0.02, 0.05], 0.105, 0.1, 0.125, 0.12, 0.036, mid);                     // hàm dưới
  for (const [S, x] of SIDES) {
    const U: Bone = `UpperArm_${S}`, L: Bone = `LowerArm_${S}`, H: Bone = `Hand_${S}`, A = b.ar;
    s.box(U, [x * 0.015, -0.02, 0], 0.15 * A, 0.16 * A, 0.12 * A, 0.13 * A, 0.13, mid, [0, 0, x * -10]);
    s.box(U, [0, -0.17, 0.004], 0.092 * A, 0.1 * A, 0.12 * A, 0.13 * A, 0.24, skin); s.box(U, [0, -0.15, 0.045 * A], 0.06 * A, 0.04, 0.07 * A, 0.05, 0.14, mix(skin, 0xffffff, 0.05));
    s.orb(L, [0, 0, -0.004], 0.052 * A, mid);
    s.box(L, [0, -0.13, 0], 0.076 * A, 0.076 * A, 0.105 * A, 0.115 * A, 0.24, skin); s.rod(L, [0, -0.02, -0.05 * A], [0, -0.005, -0.12 * A], 0.02, 0.003, BONEC);
    s.path(L, [[x * 0.045 * A, -0.04, 0.02], [x * 0.047 * A, -0.11, 0.032], [x * 0.036 * A, -0.2, 0.026]], 0.006, 0.004, glow, 0.7, 4);
    hand(s, H, x, skin, mid, b.claw, A);
    // Chân
    const T: Bone = `UpperLeg_${S}`, K: Bone = `LowerLeg_${S}`, F: Bone = `Foot_${S}`, Q = b.le;
    s.box(T, [x * 0.008, -0.2, 0], 0.125 * Q, 0.14 * Q, 0.17 * Q, 0.185 * Q, 0.44, b.pants);
    s.box(K, [0, 0.01, 0.012], 0.115 * Q, 0.13 * Q, 0.125 * Q, 0.14 * Q, 0.1, b.pants);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + x, r = 0.052 * Q; s.rod(K, [Math.cos(a) * r, -0.03, Math.sin(a) * r * 1.1], [Math.cos(a) * r * 1.1, -0.1 - rnd(i, x) * 0.06, Math.sin(a) * r * 1.2], 0.026, 0.004, b.pants, 0, 4); }   // ống quần rách
    s.box(K, [0, -0.2, -0.008], 0.078 * Q, 0.085 * Q, 0.112 * Q, 0.13 * Q, 0.36, skin);
    s.box(F, [0, -0.02, 0.04], 0.1 * Q, 0.23, 0.085 * Q, 0.14, 0.1, mid);
    for (let i = -1; i <= 1; i++) s.rod(F, [i * 0.032 * Q, -0.045, 0.145], [i * 0.04 * Q, -0.062, 0.195], 0.017, 0.004, dark, 0, 5);
  }
}
/** Bàn tay 5 ngón có vuốt: lòng quay về −Z khi tay duỗi xuống (cùng hệ với fpHand.ts). */
function hand(s: Sculpt, H: Bone, x: number, skin: number, mid: number, claw: number, A: number) {
  const w = 0.088 * Math.min(1.25, A);
  s.box(H, [0, -0.045, 0], w, 0.036, w * 0.82, 0.042, 0.1, mid);
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * w * 0.27 * -x, l = [0.052, 0.058, 0.054, 0.044][i], y0 = -0.092, z1 = -0.01, y1 = y0 - l;
    s.rod(H, [fx, y0, 0], [fx * 1.18, y1, z1], 0.0115, 0.0105, skin); s.rod(H, [fx * 1.18, y1, z1], [fx * 1.24, y1 - 0.036, z1 - 0.022], 0.011, 0.009, skin);
    s.path(H, [[fx * 1.24, y1 - 0.034, z1 - 0.02], [fx * 1.3, y1 - 0.034 - 0.045 * claw, z1 - 0.036], [fx * 1.3, y1 - 0.034 - 0.08 * claw, z1 - 0.075]], 0.0105, 0.001, BONEC);
  }
  s.rod(H, [-x * w * 0.42, -0.03, 0], [-x * w * 0.78, -0.08, -0.022], 0.014, 0.011, skin); s.path(H, [[-x * w * 0.78, -0.08, -0.022], [-x * w * 0.84, -0.08 - 0.05 * claw, -0.045], [-x * w * 0.72, -0.08 - 0.075 * claw, -0.075]], 0.0105, 0.001, BONEC);
}
/** Tấm giáp xương / đá úp lên vai. */
function pauldron(s: Sculpt, x: number, w: number, hex: number, edge: number, spikes: number) {
  const U: Bone = x > 0 ? 'UpperArm_L' : 'UpperArm_R';
  s.box(U, [x * 0.03, 0.03, 0], w * 1.1, w * 1.15, w * 0.6, w * 0.7, 0.13, hex, [0, 0, x * -18]); s.box(U, [x * 0.05, -0.05, 0], w * 1.02, w * 1.1, w * 1.08, w * 1.14, 0.05, edge, [0, 0, x * -14]); s.box(U, [x * 0.045, -0.1, 0], w * 0.86, w * 0.94, w * 0.96, w * 1.02, 0.07, hex, [0, 0, x * -8]);
  for (let i = 0; i < spikes; i++) { const z = (i - (spikes - 1) / 2) * w * 0.4; s.path(U, [[x * 0.05, 0.07, z], [x * 0.1, 0.13, z * 1.1], [x * 0.115, 0.2, z * 1.15]], 0.026, 0.002, edge); }
}

const EXTRA: Record<ZombieId, (s: Sculpt, b: Build) => void> = {
  // Quái Trùm: giáp sinh học đỏ sẫm, vai rất rộng, sừng, lõi sáng giữa ngực
  boss: (s, b) => {
    const P = 0x3a1014, E = 0x7a2420;
    for (const x of [-1, 1]) {
      pauldron(s, x, 0.24, P, E, 3);
      s.box('Chest', [x * 0.1, 0.12, 0.14], 0.17, 0.05, 0.2, 0.05, 0.2, P, [-4, x * 14, x * -6]); s.path('Chest', [[x * 0.03, 0.02, 0.16], [x * 0.09, 0.08, 0.172], [x * 0.17, 0.16, 0.15]], 0.008, 0.005, b.glow, 0.9, 4);
      s.path('Head', [[x * 0.06, 0.2, 0.03], [x * 0.13, 0.27, 0.02], [x * 0.16, 0.36, 0.06], [x * 0.13, 0.43, 0.12]], 0.03, 0.002, 0x2a1410, 0, 6); s.path('Head', [[x * 0.075, 0.1, -0.02], [x * 0.12, 0.1, 0.02], [x * 0.13, 0.05, 0.09]], 0.018, 0.002, 0x2a1410);
      const S = x > 0 ? 'L' : 'R'; s.box(`LowerArm_${S}`, [x * 0.02, -0.11, 0], 0.12, 0.13, 0.15, 0.16, 0.2, P); for (let i = 0; i < 3; i++) s.rod(`LowerArm_${S}`, [x * 0.07, -0.04 - i * 0.06, -0.03], [x * 0.14, -0.02 - i * 0.06, -0.06], 0.02, 0.002, E);
      s.box(`LowerLeg_${S}`, [0, -0.16, 0.035], 0.11, 0.09, 0.15, 0.11, 0.32, P); s.rod(`LowerLeg_${S}`, [0, 0.02, 0.09], [0, 0.09, 0.15], 0.03, 0.003, E); s.box(`UpperLeg_${S}`, [x * 0.05, -0.12, 0.02], 0.14, 0.17, 0.17, 0.2, 0.24, P);
    }
    s.orb('Chest', [0, 0.1, 0.16], 0.045, b.glow, 1); s.box('Chest', [0, 0.1, 0.15], 0.12, 0.03, 0.12, 0.03, 0.13, 0x1a0808, [0, 0, 45]);
    s.box('Hips', [0, -0.06, 0.1], 0.1, 0.03, 0.2, 0.05, 0.26, P); s.box('Hips', [0, -0.05, -0.1], 0.14, 0.03, 0.22, 0.05, 0.26, P);
    for (let i = 0; i < 3; i++) s.path('Chest', [[0, 0.04 + i * 0.09, -0.16], [0, 0.1 + i * 0.1, -0.27], [0, 0.19 + i * 0.1, -0.32]], 0.032, 0.002, E);
    s.box('Head', [0, 0.215, 0.05], 0.15, 0.09, 0.09, 0.05, 0.05, P, [18, 0, 0]);
  },
  // Đột Biến: tay phải phình to, vuốt dài
  mutant: (s, b) => {
    s.orb('UpperArm_R', [-0.02, -0.03, 0], 0.115, mix(b.skin, b.dark, 0.2), 0, 1.05); s.box('LowerArm_R', [0, -0.12, 0], 0.12, 0.125, 0.155, 0.165, 0.22, b.skin);
    for (let i = 0; i < 3; i++) s.orb('UpperArm_R', [-0.09 + i * 0.03, 0.03 + (i % 2) * 0.03, -0.05 + i * 0.05], 0.03, b.glow, 0.55);
    for (let i = 0; i < 3; i++) s.path('LowerArm_R', [[-0.05, -0.05 - i * 0.07, -0.05], [-0.1, -0.07 - i * 0.07, -0.1], [-0.12, -0.13 - i * 0.07, -0.15]], 0.02, 0.002, BONEC);
    for (const x of [-1, 1]) s.path('Chest', [[x * 0.02, 0.23, 0.12], [x * 0.09, 0.15, 0.15], [x * 0.15, 0.04, 0.12]], 0.007, 0.004, b.glow, 0.8, 4);
    s.path('Chest', [[-0.1, 0.24, -0.05], [-0.15, 0.32, -0.09], [-0.15, 0.4, -0.06]], 0.032, 0.002, BONEC);
  },
  // Thiết Giáp: tấm đá xám phủ kín, mũ đá, khe sáng xanh
  armored: (s, b) => {
    const P = 0x83868a, E = 0x5c6066;
    for (const x of [-1, 1]) {
      pauldron(s, x, 0.23, P, E, 0); const S = x > 0 ? 'L' : 'R';
      s.box('Chest', [x * 0.1, 0.13, 0.14], 0.19, 0.06, 0.205, 0.05, 0.21, P, [-3, x * 10, 0]); s.box('Spine', [x * 0.075, 0.08, 0.11], 0.13, 0.05, 0.15, 0.06, 0.17, E, [0, x * 8, 0]);
      s.box(`LowerArm_${S}`, [0, -0.12, 0], 0.14, 0.15, 0.155, 0.165, 0.2, P); s.box(`LowerArm_${S}`, [0, -0.22, 0], 0.15, 0.16, 0.15, 0.16, 0.03, E); s.box(`UpperLeg_${S}`, [x * 0.02, -0.17, 0.02], 0.17, 0.2, 0.2, 0.23, 0.3, P); s.box(`LowerLeg_${S}`, [0, -0.18, 0.02], 0.15, 0.16, 0.15, 0.17, 0.32, P); s.box(`LowerLeg_${S}`, [0, 0.02, 0.08], 0.13, 0.05, 0.11, 0.05, 0.12, E); s.box(`Foot_${S}`, [0, -0.015, 0.05], 0.14, 0.26, 0.12, 0.17, 0.11, P);
      s.box('Chest', [x * 0.045, 0.02, 0.168], 0.012, 0.012, 0.012, 0.012, 0.09, b.glow, [0, 0, x * 24], 1);
    }
    s.box('Chest', [0, 0.14, -0.14], 0.36, 0.09, 0.4, 0.09, 0.26, P); s.box('Hips', [0, 0.02, 0.01], 0.38, 0.27, 0.36, 0.26, 0.14, E);
    s.box('Head', [0, 0.18, -0.01], 0.2, 0.225, 0.15, 0.17, 0.15, P); s.box('Head', [0, 0.03, 0.04], 0.15, 0.16, 0.18, 0.19, 0.075, E); s.box('Head', [0, 0.128, 0.108], 0.12, 0.01, 0.12, 0.01, 0.016, b.glow, [0, 0, 0], 1); s.box('Head', [0, 0.25, 0.0], 0.05, 0.2, 0.03, 0.14, 0.06, E);
  },
  // Ẩn Ảnh: gầy, trùm vải rách, lưỡi xương dọc cẳng tay
  shade: (s, b) => {
    const C = 0x1c1528;
    s.box('Head', [0, 0.17, -0.03], 0.2, 0.23, 0.12, 0.13, 0.21, C); s.rod('Head', [0, 0.26, -0.05], [0, 0.31, -0.17], 0.06, 0.004, C); s.box('Head', [0, 0.05, -0.05], 0.22, 0.2, 0.2, 0.2, 0.08, C);
    s.box('Chest', [0, 0.19, -0.02], 0.4, 0.27, 0.26, 0.2, 0.11, C);
    for (let i = 0; i < 7; i++) { const a = -2.75 + i * 0.39; s.rod('Chest', [Math.sin(a) * 0.17, 0.16, Math.cos(a) * 0.12 - 0.03], [Math.sin(a) * (0.2 + rnd(i) * 0.05), -0.22 - rnd(i, 3) * 0.24, Math.cos(a) * 0.18 - 0.06], 0.05, 0.004, i % 2 ? C : 0x2a2038, 0, 4); }
    for (const [S, x] of SIDES) { s.path(`LowerArm_${S}`, [[x * 0.03, -0.01, -0.03], [x * 0.05, 0.05, -0.12], [x * 0.05, 0.16, -0.2]], 0.024, 0.001, b.glow, 0.45, 4); for (let i = 0; i < 3; i++) s.rod(`LowerArm_${S}`, [0, -0.05 - i * 0.07, 0.03], [0, -0.07 - i * 0.07, -0.05], 0.045, 0.04, C, 0, 6); }
    s.path('Chest', [[0, 0.22, 0.13], [0, 0.1, 0.137], [0, -0.02, 0.12]], 0.006, 0.004, b.glow, 0.9, 4);
  },
  // Dược Thi: bụng phệ, túi độc xanh phát sáng trên lưng, vai
  healer: (s, b) => {
    s.orb('Spine', [0, 0.05, 0.05], 0.16, mix(b.skin, b.dark, 0.15), 0, 1); s.box('Spine', [0, 0.05, 0.19], 0.05, 0.04, 0.05, 0.03, 0.05, mix(b.skin, b.dark, 0.5));
    for (const [p, r] of [[[-0.1, 0.17, -0.19], 0.1], [[0.11, 0.11, -0.19], 0.115], [[0.02, 0.27, -0.16], 0.085], [[-0.06, 0.0, -0.18], 0.075], [[0.19, 0.24, -0.06], 0.07], [[-0.2, 0.22, -0.02], 0.055]] as [P3, number][]) { s.orb('Chest', p, r, b.glow, 0.5, 1.08); s.orb('Chest', [p[0] * 0.92, p[1] - r * 0.35, p[2] * 0.9], r * 0.98, mix(b.skin, b.dark, 0.45), 0, 0.9); }
    for (const x of [-1, 1]) { s.path('Chest', [[x * 0.1, 0.12, -0.18], [x * 0.2, 0.2, -0.05], [x * 0.14, 0.17, 0.12], [x * 0.05, 0.05, 0.14]], 0.014, 0.01, 0x3f5a30); s.orb(x > 0 ? 'LowerArm_L' : 'LowerArm_R', [x * 0.045, -0.1, 0], 0.042, b.glow, 0.5); }
    s.orb('Head', [0.05, 0.22, -0.04], 0.05, b.glow, 0.4);
  },
  // Hắc Vụ: áo choàng tro, ống khói xương trên vai, mặt nạ xương
  mist: (s, b) => {
    const C = 0x24272a;
    s.box('Head', [0, 0.12, 0.085], 0.13, 0.06, 0.15, 0.05, 0.17, 0xb9b6a8, [6, 0, 0]); for (const x of [-1, 1]) s.box('Head', [x * 0.036, 0.135, 0.117], 0.034, 0.008, 0.038, 0.008, 0.022, b.glow, [0, 0, x * -16], 1); s.box('Head', [0, 0.18, -0.03], 0.19, 0.2, 0.13, 0.14, 0.16, C);
    s.box('Chest', [0, 0.18, -0.01], 0.45, 0.31, 0.3, 0.22, 0.12, C);
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) { const p: P3 = [x * (0.13 + i * 0.05), 0.2, -0.1 + i * 0.05]; s.rod('Chest', p, [p[0] * 1.15, 0.36 - i * 0.05, p[2] - 0.06], 0.03, 0.036, 0x5d605c, 0, 7); s.rod('Chest', [p[0] * 1.14, 0.355 - i * 0.05, p[2] - 0.058], [p[0] * 1.15, 0.366 - i * 0.05, p[2] - 0.061], 0.025, 0.025, b.glow, 0.35, 7); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; s.rod('Hips', [Math.sin(a) * 0.15, 0.1, Math.cos(a) * 0.11], [Math.sin(a) * 0.22, -0.38 - rnd(i, 7) * 0.2, Math.cos(a) * 0.18], 0.055, 0.012, i % 2 ? C : 0x33373a, 0, 4); }
  },
  // Vượn Dịch: lông bờm, tay dài chống đất, nanh lớn
  ape: (s, b) => {
    const F = 0x2e2418;
    for (let i = 0; i < 26; i++) { const a = rnd(i, 1) * 4.2 - 2.1 + Math.PI, y = rnd(i, 2) * 0.24, r = 0.13; s.rod('Chest', [Math.sin(a) * r * 1.35, y, Math.cos(a) * r - 0.02], [Math.sin(a) * r * 2, y - 0.1, Math.cos(a) * r * 1.8 - 0.03], 0.034, 0.003, i % 3 ? F : 0x453722, 0, 4); }
    for (const [S, x] of SIDES) { for (let i = 0; i < 9; i++) { const a = i * 1.1; s.rod(`UpperArm_${S}`, [Math.sin(a) * 0.05, 0.04 - i * 0.028, Math.cos(a) * 0.05], [Math.sin(a) * 0.1, -0.06 - i * 0.03, Math.cos(a) * 0.1], 0.036, 0.003, i % 2 ? F : 0x453722, 0, 4); s.rod(`LowerArm_${S}`, [Math.sin(a) * 0.045, -0.02 - i * 0.022, Math.cos(a) * 0.045], [Math.sin(a) * 0.085, -0.1 - i * 0.022, Math.cos(a) * 0.085], 0.032, 0.003, i % 2 ? 0x453722 : F, 0, 4); } s.rod('Head', [x * 0.035, 0.03, 0.11], [x * 0.042, 0.095, 0.125], 0.013, 0.001, TOOTH); }
    s.box('Head', [0, 0.055, 0.09], 0.12, 0.09, 0.1, 0.06, 0.07, mix(b.skin, 0xffffff, 0.12)); s.box('Head', [0, 0.17, 0.095], 0.17, 0.05, 0.15, 0.03, 0.04, F, [12, 0, 0]);
    for (let i = 0; i < 7; i++) s.rod('Head', [0, 0.24 - i * 0.03, 0.02 - i * 0.02], [0, 0.31 - i * 0.045, -0.04 - i * 0.022], 0.04, 0.003, F, 0, 4);
  },
  // Cuồng Thi: gân cam đỏ chằng chịt, lưng gai cháy, hàm toác
  frenzy: (s, b) => {
    const V = (bone: Bone, p: P3[], r = 0.0085) => s.path(bone, p, r, r * 0.6, b.glow, 1, 4);
    for (const x of [-1, 1]) {
      const S = x > 0 ? 'L' : 'R';
      V('Chest', [[0, 0.09, 0.142], [x * 0.05, 0.14, 0.146], [x * 0.09, 0.12, 0.146], [x * 0.15, 0.2, 0.115]]); V('Chest', [[0, 0.09, 0.142], [x * 0.06, 0.05, 0.14], [x * 0.13, 0.03, 0.125]]); V('Spine', [[x * 0.02, 0.19, 0.118], [x * 0.06, 0.12, 0.122], [x * 0.03, 0.03, 0.12]]);
      V(`UpperArm_${S}`, [[x * 0.02, 0.02, 0.085], [x * 0.03, -0.08, 0.082], [0, -0.18, 0.075], [x * 0.02, -0.27, 0.06]]); V(`LowerArm_${S}`, [[x * 0.02, -0.02, 0.064], [0, -0.1, 0.063], [x * 0.02, -0.23, 0.045]]); V(`UpperLeg_${S}`, [[x * 0.06, -0.05, 0.1], [x * 0.03, -0.2, 0.09], [x * 0.04, -0.36, 0.08]], 0.007);
      V('Head', [[x * 0.045, 0.145, 0.095], [x * 0.06, 0.19, 0.082], [x * 0.03, 0.24, 0.05]], 0.005); s.path('Chest', [[x * 0.09, 0.1, -0.15], [x * 0.14, 0.2, -0.25], [x * 0.13, 0.32, -0.28]], 0.03, 0.002, 0x3a1810);
    }
    s.orb('Chest', [0, 0.09, 0.135], 0.03, b.glow, 1); for (let i = 0; i < 4; i++) s.path('Chest', [[0, i * 0.07, -0.16], [0, 0.06 + i * 0.08, -0.24]], 0.024, 0.002, b.glow, 0.6);
    s.box('Head', [0, 0.05, 0.1], 0.06, 0.01, 0.075, 0.01, 0.026, b.glow, [0, 0, 0], 0.8);
  },
};
const BUILD: Record<ZombieId, Omit<Build, 'skin' | 'dark' | 'glow'>> = {
  boss: { sh: 1.25, ch: 1.15, be: 1.05, ar: 1.2, le: 1.12, claw: 1.25, pants: 0x35181a }, mutant: { sh: 1.1, ch: 1.05, be: 0.95, ar: 1.05, le: 1, claw: 1.6, pants: 0x4a4236 },
  armored: { sh: 1.15, ch: 1.12, be: 1.1, ar: 1.15, le: 1.12, claw: 0.8, pants: 0x3c3f44 }, shade: { sh: 0.92, ch: 0.88, be: 0.8, ar: 0.78, le: 0.8, claw: 1.35, pants: 0x2a2238 },
  healer: { sh: 1, ch: 1.02, be: 1.15, ar: 0.92, le: 1, claw: 0.9, pants: 0x2c3626 }, mist: { sh: 1.02, ch: 0.98, be: 0.92, ar: 0.85, le: 0.88, claw: 1.1, pants: 0x2a2d30 },
  ape: { sh: 1.2, ch: 1.12, be: 0.98, ar: 1.12, le: 0.95, claw: 0.9, pants: 0x3a3022 }, frenzy: { sh: 1.15, ch: 1.1, be: 0.95, ar: 1.12, le: 1.02, claw: 1.2, pants: 0x382a26 },
};

// ───────────── Hero ─────────────

/** Mặt trống đồng thu nhỏ: ngôi sao và các vòng, nổi trên giáp ngực / khiên vai. */
function drumFace(s: Sculpt, bone: Bone, [x, y, z]: P3, R: number, hex: number, glow: number) {
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; s.rod(bone, [x, y, z], [x + Math.cos(a) * R * 0.45, y + Math.sin(a) * R * 0.45, z], R * 0.13, 0.001, hex, glow, 4); }
  for (const [r, w] of [[0.62, 0.05], [1, 0.08]]) for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, b = ((i + 1) / 16) * 6.283; s.rod(bone, [x + Math.cos(a) * R * r, y + Math.sin(a) * R * r, z - 0.002], [x + Math.cos(b) * R * r, y + Math.sin(b) * R * r, z - 0.002], R * w, R * w, hex, glow * 0.7, 4); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + 0.3; s.rod(bone, [x + Math.cos(a) * R * 0.74, y + Math.sin(a) * R * 0.74, z], [x + Math.cos(a + 0.35) * R * 0.86, y + Math.sin(a + 0.35) * R * 0.86, z], R * 0.07, 0.002, hex, glow * 0.7, 3); }
}
/** Lưỡi kiếm dọc +Z của bàn tay (tay gập khuỷu 90° thì mũi kiếm chỉ lên trời). */
function sword(s: Sculpt, H: Bone, len: number, w: number, hilt: number, steel: number, trim: number, glow: number) {
  const y = -0.075, h = len / 6;
  s.rod(H, [0, y, -hilt], [0, y, 0.09], 0.017, 0.017, 0x2a1c14, 0, 7); s.orb(H, [0, y, -hilt - 0.01], 0.03, trim); s.box(H, [0, y, 0.1], 0.05, w * 1.9, 0.05, w * 2.2, 0.04, trim, [90, 0, 0]);
  for (let i = 0; i < 6; i++) { const z = 0.12 + (i + 0.5) * h, k = i === 5 ? 0.12 : 1; s.box(H, [0, y, z], 0.022, w, 0.022 * (k < 1 ? 0.4 : 1), w * k, h, steel, [90, 0, 0]); if (i < 5) for (const x of [-1, 1]) s.box(H, [x * 0.0125, y, z], 0.004, w * 0.22, 0.004, w * 0.22, h * 0.86, glow, [90, 0, 0], 1); }
  for (const e of [-1, 1]) s.box(H, [0, y + (e * w) / 2, 0.12 + h * 2.5], 0.006, 0.012, 0.006, 0.012, h * 5, glow, [90, 0, 0], 0.8);
}
/** Rìu ngắn lưỡi cong: cán dọc +Z bàn tay, lưỡi trăng khuyết phía trước nắm tay, gai nhỏ phía sau. */
function axe(s: Sculpt, H: Bone, steel: number, trim: number, glow: number) {
  const y = -0.075, at = 0.34, R = 0.2, n = 7, half = 1.02;
  s.path(H, [[0, y + 0.012, -0.13], [0, y, 0.0], [0, y + 0.006, 0.2], [0, y, 0.44]], 0.019, 0.016, 0x2a1c14, 0, 7);
  s.orb(H, [0, y + 0.012, -0.14], 0.027, trim); for (const z of [0.09, 0.2]) s.rod(H, [0, y, z], [0, y, z + 0.025], 0.024, 0.024, trim, 0, 7);
  s.box(H, [0, y - 0.01, at], 0.05, 0.13, 0.046, 0.1, 0.075, trim); s.rod(H, [0, y, 0.43], [0, y, 0.49], 0.02, 0.003, steel);
  s.path(H, [[0, y + 0.03, at], [0, y + 0.085, at + 0.012], [0, y + 0.13, at - 0.02]], 0.026, 0.002, steel);
  const p = (a: number, r: number): P3 => [0, y - 0.015 - Math.cos(a) * r, at + Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a = -half + ((i + 0.5) * 2 * half) / n, w = (2 * half) / n, inner = 0.045 + 0.075 * Math.abs(a / half) ** 1.5, c = p(a, (R + inner) / 2);
    s.box(H, c, 0.006, R * w * 1.04, 0.03, inner * w * 1.04, R - inner, i % 2 ? steel : mix(steel, 0x5b4a3a, 0.16), [(-a * 180) / Math.PI, 0, 0]);
    s.rod(H, p(a - w / 2, R), p(a + w / 2, R), 0.0055, 0.0055, glow, 0.9, 4);
  }
  // Tia sét khắc trên hai mặt lưỡi
  for (const x of [-1, 1]) for (const [a, b] of [[[-0.5, 0.07], [-0.15, 0.13]], [[-0.15, 0.13], [0.12, 0.1]], [[0.12, 0.1], [0.55, 0.17]]]) { const u = p(a[0], a[1]), v = p(b[0], b[1]); s.rod(H, [x * 0.013, u[1], u[2]], [x * 0.01, v[1], v[2]], 0.0045, 0.0035, glow, 1, 4); }
}
/** Tia sét gãy khúc nổi trên giáp, đi từ (x, y) xuống. */
function bolt(s: Sculpt, bone: Bone, [x, y, z]: P3, h: number, hex: number, flip = 1) {
  const q: P3[] = [[0.3, 0.5], [-0.28, 0.08], [0.12, 0.05], [-0.3, -0.5]].map(([u, v]) => [x + u * h * 0.5 * flip, y + v * h, z]);
  s.path(bone, q, h * 0.075, h * 0.035, hex, 1, 4);
}
/** Màu của từng Hero: giáp, vải tối, viền, ánh sáng, thép, dải khố, độ to. */
const HERO_SKIN: Record<HeroId, { plate: number; dark: number; trim: number; glow: number; steel: number; sash: number; k: number }> = {
  guardian: { plate: 0x2b3f63, dark: 0x17202f, trim: 0xc99a3e, glow: 0xffc34a, steel: 0x8f9db0, sash: 0x7a1f1c, k: 1.12 },
  blade: { plate: 0xb4bac0, dark: 0x1f2226, trim: 0x59616a, glow: 0x35e6a4, steel: 0xd9dee2, sash: 0x2a5a4a, k: 0.96 },
  thunder: { plate: 0x86572b, dark: 0x1b1f45, trim: 0x4a2f1a, glow: 0xffa126, steel: 0xb9bcc2, sash: 0x2b3070, k: 1.06 },
};
/** Vết xước sáng trên giáp đồng. */
function scratches(s: Sculpt, k: number) {
  for (let i = 0; i < 9; i++) { const x = (rnd(i, 4) - 0.5) * 0.28 * k, y = 0.03 + rnd(i, 5) * 0.18, l = 0.03 + rnd(i, 6) * 0.045; s.rod('Chest', [x, y, 0.1485], [x + l, y + l * (rnd(i, 7) - 0.3), 0.1485], 0.0022, 0.001, 0xd9a565, 0, 3); }
}
function hero(s: Sculpt, id: HeroId) {
  const G = id === 'guardian', T1 = id === 'thunder', { plate, dark, trim, glow, steel, sash, k } = HERO_SKIN[id], skin = 0xc49a78;
  s.box('Hips', [0, 0.02, 0], 0.31 * k, 0.22, 0.3 * k, 0.21, 0.2, dark); s.box('Hips', [0, 0.09, 0], 0.34 * k, 0.24, 0.34 * k, 0.24, 0.05, trim); drumFace(s, 'Hips', [0, 0.09, 0.128], 0.04, glow, 0.8);
  s.box('Spine', [0, 0.09, 0], 0.27 * k, 0.2, 0.3 * k, 0.21, 0.22, dark); for (let i = 0; i < 3; i++) s.box('Spine', [0, 0.03 + i * 0.06, 0.02], 0.27 * k, 0.21, 0.29 * k, 0.215, 0.045, i % 2 ? plate : mix(plate, dark, 0.3));
  s.box('Chest', [0, 0.1, 0], 0.33 * k, 0.25, 0.42 * k, 0.27, 0.26, plate); s.box('Chest', [0, 0.11, 0.122], 0.26 * k, 0.05, 0.34 * k, 0.04, 0.2, mix(plate, 0xffffff, 0.1)); s.box('Chest', [0, 0.225, 0.01], 0.4 * k, 0.28, 0.3 * k, 0.22, 0.035, trim);
  if (T1) { bolt(s, 'Chest', [0, 0.12, 0.152], 0.17, glow); scratches(s, k); } else drumFace(s, 'Chest', [0, 0.115, 0.152], G ? 0.082 : 0.062, glow, 0.9); s.box('Chest', [0, 0.12, -0.13], 0.24 * k, 0.06, 0.3 * k, 0.05, 0.22, dark);
  // Khố giáp có dải trước sau
  s.box('Hips', [0, -0.12, 0.115], 0.09, 0.02, 0.13, 0.03, 0.3, sash); s.box('Hips', [0, -0.12, -0.115], 0.13, 0.02, 0.15, 0.03, 0.32, sash);
  s.box('Neck', [0, 0.03, 0], 0.13, 0.13, 0.12, 0.12, 0.12, dark); s.box('Head', [0, 0.12, 0], 0.145, 0.175, 0.15, 0.18, 0.2, skin);
  // Mũ
  s.box('Head', [0, 0.215, -0.005], 0.195, 0.225, 0.12, 0.14, 0.11, plate); s.box('Head', [0, 0.17, 0], 0.2, 0.235, 0.198, 0.23, 0.03, trim); s.box('Head', [0, 0.1, -0.07], 0.185, 0.09, 0.195, 0.1, 0.16, plate);
  for (const x of [-1, 1]) { s.box('Head', [x * 0.09, 0.085, 0.02], 0.02, 0.12, 0.024, 0.15, 0.15, plate, [0, 0, x * 4]); s.box('Head', [x * 0.036, 0.128, 0.092], 0.034, 0.01, 0.036, 0.01, 0.014, glow, [0, 0, x * 8], 0.9); }
  s.box('Head', [0, 0.055, 0.08], 0.12, 0.04, 0.14, 0.045, 0.085, dark);
  if (G) { s.rod('Head', [0, 0.26, 0], [0, 0.33, 0], 0.02, 0.012, trim); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.9; s.rod('Head', [0, 0.28, 0.02], [Math.sin(a) * 0.15, 0.28 + Math.cos(a) * 0.17, -0.01], 0.012, 0.004, i % 2 ? trim : 0x9a2a22, 0, 4); } }   // chùm lông chim Lạc
  else if (T1) {
    // Hai sừng đồng vuốt ra sau và sống mũ gãy khúc
    for (const x of [-1, 1]) s.path('Head', [[x * 0.085, 0.19, 0.03], [x * 0.14, 0.24, -0.02], [x * 0.15, 0.3, -0.1], [x * 0.11, 0.35, -0.17]], 0.028, 0.003, mix(plate, 0xffffff, 0.12), 0, 6);
    s.path('Head', [[0, 0.2, 0.115], [0, 0.265, 0.05], [0, 0.262, -0.04], [0, 0.235, -0.11]], 0.012, 0.006, glow, 0.8, 4);
  } else { s.path('Head', [[0, 0.24, 0.08], [0, 0.3, 0.02], [0, 0.29, -0.1], [0, 0.22, -0.19]], 0.018, 0.008, glow, 0.6); s.path('Head', [[0, 0.2, -0.1], [0, 0.12, -0.2], [0, -0.05, -0.23], [0, -0.2, -0.2]], 0.03, 0.01, 0x17181a); }
  for (const [S, x] of SIDES) {
    const U: Bone = `UpperArm_${S}`, L: Bone = `LowerArm_${S}`, H: Bone = `Hand_${S}`, T: Bone = `UpperLeg_${S}`, K: Bone = `LowerLeg_${S}`, F: Bone = `Foot_${S}`;
    if (G) { pauldron(s, x, 0.25, plate, trim, 0); s.path(U, [[x * 0.14, -0.03, 0.1], [x * 0.175, 0.02, 0], [x * 0.14, -0.03, -0.1]], 0.009, 0.009, glow, 1, 4); } else { pauldron(s, x, 0.17, plate, trim, 0); s.path(U, [[x * 0.09, -0.02, 0.07], [x * 0.13, 0.02, 0], [x * 0.09, -0.02, -0.07]], 0.006, 0.006, glow, 1, 4); }
    s.box(U, [0, -0.16, 0], 0.095 * k, 0.1 * k, 0.11 * k, 0.12 * k, 0.26, dark);
    s.box(L, [0, -0.13, 0], 0.085 * k, 0.09 * k, 0.12 * k, 0.13 * k, 0.25, plate); s.box(L, [0, -0.02, 0], 0.125 * k, 0.135 * k, 0.12 * k, 0.13 * k, 0.03, trim); s.box(L, [0, -0.24, 0], 0.095 * k, 0.1 * k, 0.095 * k, 0.1 * k, 0.025, trim); s.box(L, [x * 0.056 * k, -0.13, 0], 0.006, 0.02, 0.006, 0.03, 0.15, glow, [0, 0, x * 5], 1);
    // Găng nắm chuôi
    s.box(H, [0, -0.05, 0], 0.092, 0.075, 0.08, 0.06, 0.1, dark); s.box(H, [0, -0.045, 0.034], 0.09, 0.02, 0.08, 0.02, 0.07, plate);
    for (let i = 0; i < 4; i++) s.box(H, [x * (i - 1.5) * -0.0215, -0.105, -0.012], 0.02, 0.055, 0.02, 0.06, 0.03, i % 2 ? dark : mix(dark, plate, 0.25)); s.box(H, [-x * 0.05, -0.065, -0.02], 0.022, 0.05, 0.022, 0.04, 0.05, dark);
    s.box(T, [0, -0.2, 0], 0.13 * k, 0.145 * k, 0.165 * k, 0.18 * k, 0.44, dark); s.box(T, [x * 0.02, -0.17, 0.03], 0.13 * k, 0.13 * k, 0.16 * k, 0.16 * k, 0.28, plate); s.box(T, [x * 0.04, -0.03, 0], 0.17 * k, 0.21 * k, 0.15 * k, 0.19 * k, 0.12, mix(plate, dark, 0.25));
    s.box(K, [0, -0.2, 0], 0.095 * k, 0.11 * k, 0.12 * k, 0.14 * k, 0.4, dark); s.box(K, [0, -0.19, 0.03], 0.095 * k, 0.09 * k, 0.13 * k, 0.11 * k, 0.32, plate); s.box(K, [0, 0.0, 0.075], 0.1 * k, 0.05, 0.08 * k, 0.05, 0.12, trim); s.box(K, [0, -0.2, 0.09 * k], 0.01, 0.006, 0.014, 0.006, 0.2, glow, [0, 0, 0], 0.9);
    s.box(F, [0, -0.015, 0.04], 0.115 * k, 0.27, 0.095 * k, 0.16, 0.11, plate); s.box(F, [0, -0.055, 0.04], 0.12 * k, 0.28, 0.12 * k, 0.28, 0.025, trim);
    if (T1) { axe(s, H, steel, trim, glow); bolt(s, L, [x * 0.004, -0.13, 0.074], 0.15, glow, x); } else if (!G) sword(s, H, 0.82, 0.055, 0.08, steel, trim, glow);
  }
  if (G) { sword(s, 'Hand_R', 1.3, 0.13, 0.26, steel, trim, glow); drumFace(s, 'UpperArm_L', [0.05, 0.0, 0.14], 0.045, glow, 0.8); }
}

const partsCache = new Map<FormId, Part[]>();
function partsOf(id: FormId): Part[] {
  let p = partsCache.get(id);
  if (!p) {
    const s = new Sculpt();
    if (isHeroForm(id)) hero(s, id);
    else { const l = ZOMBIES[id].look, b: Build = { skin: l.skin, dark: l.dark, glow: l.glow, ...BUILD[id] }; flesh(s, b); EXTRA[id](s, b); }
    partsCache.set(id, (p = s.parts));
  }
  return p;
}
const geoCache = new Map<string, THREE.BufferGeometry>();
/** Hình khối gộp của một dạng, đỉnh nằm trong hệ xương của nó. `arms`: chỉ cẳng tay + bàn tay (góc nhìn thứ nhất). */
export function creatureGeometry(id: FormId, arms = false): THREE.BufferGeometry {
  const key = id + (arms ? ':fp' : '');
  let g = geoCache.get(key);
  if (!g) {
    g = mergeGeometries(partsOf(id).filter((p) => !arms || /^(LowerArm|Hand)_/.test(p.bone)).map((p) => {
      const c = p.geo.clone(), n = c.getAttribute('position').count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = BONES.indexOf(p.bone);
      for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
      c.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); c.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      return c;
    }))!;
    g.computeBoundingSphere();
    geoCache.set(key, g);
  }
  return g;
}

// ───────────── Vật liệu ─────────────

export type Finish = 'base' | 'active' | 'veil' | 'weak' | 'fp' | 'fpActive';
const mats = new Map<Finish, THREE.MeshStandardMaterial>();
/** Một vật liệu chung cho mọi con; `active`: kỹ năng đang bật (gân sáng hơn); `veil`: Ẩn Ảnh đang ẩn; `fp…`: cảnh tay góc nhìn thứ nhất (không gắn bóng nhiều tầng). */
export function creatureMaterial(f: Finish): THREE.MeshStandardMaterial {
  let m = mats.get(f);
  if (m && f === 'veil') m.opacity = SKILL.shadeOpacity;   // độ mờ theo bản luật của trận
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.08 });
    m.name = 'creature'; m.userData.surface = -1;
    if (f === 'weak') { m.emissive.setHex(0xff3418); m.emissiveIntensity = 1.1; }   // yếu tới mức dao kết liễu được: cả người loé đỏ
    if (f === 'veil') { m.transparent = true; m.opacity = SKILL.shadeOpacity; m.depthWrite = false; }
    const k = { value: { base: 1.5, active: 3.2, weak: 3.6, veil: 0.6, fp: 0.42, fpActive: 0.95 }[f] };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.glowK = k;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float glowK;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * glowK;');
    };
    m.customProgramCacheKey = () => 'creature';
    mats.set(f, m);
  }
  return m;
}

/** Lưới da của một dạng gắn vào xương cho sẵn (đỉnh ở hệ xương nên không cần tư thế gốc). */
export function creatureMesh(id: FormId, bone: (b: Bone) => THREE.Object3D, arms = false): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(creatureGeometry(id, arms), creatureMaterial('base'));
  mesh.name = 'creature';
  mesh.bind(new THREE.Skeleton(BONES.map(bone) as unknown as THREE.Bone[], BONES.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// ───────────── Dáng thân trên ─────────────

/** Đòn đang vung: k 0→1 trong cả động tác, hit = lúc trúng (phần của k); arm: tay vung (đòn nhẹ đổi bên). */
export interface SwingPose { k: number; hit: number; heavy: boolean; arm: Side }
export interface PoseIn { form: FormId; time: number; /** Pha bước chân (rad), độ chạy 0–1. */ step: number; run: number; air: boolean; pitch: number; swing: SwingPose | null; /** Kỹ năng vừa bật: 1 → 0. */ cast: number; guard: boolean; seed: number }
export type Pose = Partial<Record<Bone, P3>>;

/** Gù lưng, tay đưa ra trước, dang vai theo từng chủng. */
const STANCE: Record<ZombieId, { hunch: number; reach: number; elbow: number; wide: number; sway: number }> = {
  boss: { hunch: 0.16, reach: -0.35, elbow: -0.75, wide: 0.42, sway: 0.3 }, mutant: { hunch: 0.38, reach: -0.7, elbow: -0.8, wide: 0.28, sway: 0.45 }, armored: { hunch: 0.14, reach: -0.3, elbow: -0.95, wide: 0.36, sway: 0.22 },
  shade: { hunch: 0.52, reach: -0.35, elbow: -1.25, wide: 0.22, sway: 0.6 }, healer: { hunch: 0.26, reach: -0.95, elbow: -0.45, wide: 0.2, sway: 0.25 }, mist: { hunch: 0.1, reach: -0.5, elbow: -0.5, wide: 0.34, sway: 0.15 },
  ape: { hunch: 0.62, reach: -0.55, elbow: -0.35, wide: 0.24, sway: 0.75 }, frenzy: { hunch: 0.42, reach: -1.05, elbow: -0.75, wide: 0.3, sway: 0.7 },
};
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const out3 = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Nền → giơ → bổ → về nền theo nhịp đòn. */
function beat(sw: SwingPose, base: number, up: number, down: number) {
  const { k, hit } = sw;
  if (k < hit) return base + (up - base) * smooth(k / (hit * 0.72));
  const d = up + (down - up) * out3((k - hit * 0.86) / 0.2);
  return d + (base - d) * smooth((k - hit - 0.3) / (0.7 - hit));
}
/** Góc xoay (rad) các xương thân trên. θx âm = đưa tay ra trước; tay trái dạng ra là +z, tay phải −z. */
export function creaturePose(p: PoseIn): Pose {
  const o: Pose = {}, w = Math.sin(p.step), br = Math.sin(p.time * 1.9 + p.seed * 1.7), sw = p.swing;
  if (isHeroForm(p.form)) {
    const G = p.form === 'guardian', T = p.form === 'thunder', lean = (T ? 0.2 : 0.06) + p.run * 0.16;
    let twist = w * 0.07 * p.run, cx = lean + br * 0.012;
    let R: { u: P3; l: P3; h: P3 }, L: { u: P3; l: P3; h: P3 };
    if (G) { R = { u: [-0.25 + w * 0.12 * p.run, 0, -0.2], l: [-1.75, 0, 0], h: [0, 0, 0.12] }; L = { u: [-0.35 - w * 0.4 * p.run, 0, 0.22], l: [-0.9, 0, 0], h: [0, 0, 0] }; }
    // Lôi Kích: người chúi thấp, vai mở, rìu thủ hai bên
    else if (T) { R = { u: [-0.1 + w * 0.32 * p.run, 0, -0.62], l: [-1.3 + br * 0.03, 0, 0], h: [0.1, 0, 0.1] }; L = { u: [-0.1 - w * 0.32 * p.run, 0, 0.62], l: [-1.3 + br * 0.03, 0, 0], h: [0.1, 0, -0.1] }; if (p.air) { R.u[2] -= 0.35; L.u[2] += 0.35; } }
    else { R = { u: [0.15 + w * 0.35 * p.run, 0, -0.32], l: [-1.05, 0, 0], h: [0.35, 0, 0] }; L = { u: [0.15 - w * 0.35 * p.run, 0, 0.32], l: [-1.05, 0, 0], h: [0.35, 0, 0] }; }
    if (p.guard && G) { R = { u: [-1.0, 0.75, -0.1], l: [-1.0, 0, 0], h: [0, 0.2, 0.9] }; L = { u: [-1.15, -0.45, 0.1], l: [-0.7, 0, 0], h: [0, 0, 0] }; }
    if (p.guard && T) { R = { u: [-1.25, 0.75, -0.05], l: [-1.15, 0, 0], h: [0.1, 0, 0.5] }; L = { u: [-1.35, -0.75, 0.05], l: [-1.15, 0, 0], h: [0.1, 0, -0.5] }; }
    // Vừa biến hình: vươn hai tay đưa vũ khí lên cao rồi hạ về thế thủ
    if (p.cast > 0) { const q = Math.sin(Math.min(1, p.cast * 1.15) * Math.PI); for (const [A, m] of [[R, -1], [L, 1]] as const) { A.u[0] -= 2 * q; A.u[2] += m * 0.4 * q; A.l[0] += 0.55 * q; } cx -= 0.22 * q; }
    if (sw) {
      const b = (a: number, u: number, d: number) => beat(sw, a, u, d), arm = (A: typeof R, s: number, k: number) => { A.u = [b(A.u[0], sw.heavy ? -2.75 : -2.0, -0.65), b(0, s * 0.3 * k, s * -0.35 * k), b(A.u[2], s * -0.75, s * 0.35)]; A.l = [b(A.l[0], -1.2, -0.12), 0, 0]; A.h = [b(A.h[0], -0.2, 0.75), 0, b(A.h[2], 0, 0)]; };
      if (G) { arm(R, 1, 1); L.u = [b(L.u[0], -2.3, -0.75), b(0, -0.5, -0.5), 0.1]; L.l = [b(L.l[0], -1.2, -0.35), 0, 0]; twist += b(0, -0.55, 0.6); }
      else if (sw.heavy) { arm(R, 1, 1); arm(L, -1, 1); }
      else if (sw.arm === 'R') { arm(R, 1, 1); twist += b(0, -0.45, 0.5); } else { arm(L, -1, 1); twist += b(0, 0.45, -0.5); }
      cx += b(0, -0.12, 0.28);
    }
    o.Spine = [cx * 0.5, twist * 0.5, 0]; o.Chest = [cx * 0.5 - p.pitch * 0.5, twist * 0.6, 0]; o.Neck = [0, 0, 0]; o.Head = [-cx * 0.7 - p.pitch * 0.35, -twist * 0.8, 0];
    o.UpperArm_R = R.u; o.LowerArm_R = R.l; o.Hand_R = R.h; o.UpperArm_L = L.u; o.LowerArm_L = L.l; o.Hand_L = L.h;
    return o;
  }
  const S = STANCE[p.form], hunch = S.hunch * (0.75 + 0.4 * p.run) - p.cast * 0.5, tic = Math.sin(p.time * 7.3 + p.seed) * Math.sin(p.time * 1.13 + p.seed * 3) ** 8;
  let cx = hunch + br * 0.03, twist = w * 0.14 * p.run;
  const arm = (s: number): { u: P3; l: P3; h: P3 } => ({ u: [S.reach * (0.6 + 0.4 * p.run) + s * w * S.sway * p.run + br * 0.05 - (p.air ? 0.9 : 0) - p.cast * 0.5 - hunch * 0.5, 0, s * (S.wide + p.cast * 0.9 + (p.air ? 0.35 : 0) + br * 0.03)], l: [S.elbow - Math.max(0, -s * w) * 0.35 * p.run, 0, 0], h: [-0.25 + br * 0.08, 0, 0] });
  const L = arm(1), R = arm(-1);
  if (sw) {
    const b = (a: number, u: number, d: number) => beat(sw, a, u, d), slash = (A: typeof R, s: number) => { A.u = [b(A.u[0], sw.heavy ? -2.7 : -1.95, -0.75), b(0, 0, s * -0.55), b(A.u[2], s * 0.95, s * -0.35)]; A.l = [b(A.l[0], -1.25, -0.25), 0, 0]; A.h = [b(A.h[0], 0.35, -0.55), 0, 0]; };
    if (sw.heavy) { slash(R, -1); slash(L, 1); cx += b(0, -0.35, 0.3); } else if (sw.arm === 'R') { slash(R, -1); twist += b(0, -0.5, 0.45); } else { slash(L, 1); twist += b(0, 0.5, -0.45); }
  }
  o.Spine = [cx * 0.45, twist * 0.4, 0]; o.Chest = [cx * 0.55 - p.pitch * 0.4, twist * 0.6, w * 0.05 * p.run]; o.Neck = [cx * -0.25, 0, 0]; o.Head = [-cx * 0.6 - p.pitch * 0.4 - p.cast * 0.4, -twist * 0.7 + tic * 0.35, tic * 0.3 + br * 0.04];
  o.UpperArm_L = L.u; o.LowerArm_L = L.l; o.Hand_L = L.h; o.UpperArm_R = R.u; o.LowerArm_R = R.l; o.Hand_R = R.h;
  return o;
}
