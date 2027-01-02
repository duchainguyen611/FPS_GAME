import * as THREE from 'three';
import { carveCrest } from '../crestCarve';
import { glow, type XYZ } from '../sculpt';
import { carver, Clay, coreDisc, Hull, Limb, lit, mix, ramp, Rig, rnd, shade, TAU, v3, type Carve } from './ngo_khung';
import { handBones, sculptHand } from './ngo_nguoi';

/** Dậu · Kim Kê Phá Nhật: gà chọi thiết giáp, chiến tướng cầm trường đao lưỡi ngọc, thần điểu trắng vàng ba cặp cánh. Nặn ở thế đứng thẳng của pha hai. */
const RED = 0x9c1a12, RED2 = 0xcc3a1c, GOLD = 0xc18437, GILT = 0xf3cb70, BRONZE = 0x593024, BRONZE2 = 0xa8743a, STEEL = 0x142738, STEEL2 = 0x264b63, DARK = 0x33251c, TEAL = 0x007e8c, TEAL2 = 0x063044, CREAM = 0xf2e7cf, HORN = 0xdc8d20, JADE = 0x58cfae;
export const SOLE = 0.3, HAND = 0.95;
/** Tâm mặt trời đồng trước ngực (tư thế gốc) và nửa chiều dài cán đao tới hai chỗ nắm. */
export const SUN: XYZ = [0, 3.65, -1.26], GRIP = 1.04;
export const FLOCK = 10, SHOTS = 9;
type Tone = (t: number) => number;
const NIGHT: Tone[] = [ramp(0x0d101c,0x203142,0x995634), ramp(0x101424,0x162833,0x92623b), ramp(0x1a1925,0x2b1621,0xa17540)];
const PLATE: Tone[] = [ramp(0x0b141f,0x1c3e48,0x39766c,0xb6753b),ramp(0x2b1320,0x142136,0x2c5667,0xd1903d),ramp(0x0a1320,0x22343f,0x25463d,0xed9939)];
const DAWN: Tone[] = [ramp(0xefe4cd, 0xf0dcb2, 0xe6a440), ramp(0xe2d5ba, 0xeccf98, 0xdb9232)];
const FLAME: Tone[] = [ramp(0xfffbeb,0xffe39b,0xff9715,0xff3705,0x990721),ramp(0xffdda2,0xffae3b,0xff6f05,0xe61807,0x9f060b)];
const HACKLE: Tone[] = [ramp(0xf4ead6, 0xefdcb4, 0xd9a652), ramp(0xe6d8bd, 0xe4c890, 0xc98f3e)];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
/** Lông vũ: phiến nhọn có sống giữa, mặt trước quay về `out`; `bend`: độ cong ở ngọn. 15 mặt tam giác khi `n` = 3. */
export function quill(c: Carve, at: XYZ, dir: XYZ, len: number, w: number, out: XYZ, tone: Tone, bend: XYZ = [0, 0, 0], n = 3, seed = 0) {
  const d = v3(dir).normalize(), o = v3(out).addScaledVector(d, -v3(out).dot(d)).normalize(), s = d.clone().cross(o), p = v3(at), e = v3(bend), L: THREE.Vector3[] = [], R: THREE.Vector3[] = [], M: THREE.Vector3[] = [], k0 = 0.93 + 0.14 * rnd(seed, len * 10, w * 9);
  for (let i = 0; i <= n; i++) { const t = i / n, h = w * (i === n ? 0 : 0.55 + 0.75 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.86)), m = p.clone().addScaledVector(d, len * t).addScaledVector(e, len * t * t); L.push(m.clone().addScaledVector(s, -h * 0.5)); R.push(m.clone().addScaledVector(s, h * 0.5)); M.push(m.addScaledVector(o, h * 0.2)); }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, q: THREE.Vector3, hex: number, k: number) => { _a.copy(b).sub(a); _b.copy(q).sub(a); _c.crossVectors(_a, _b); if (_c.dot(o) * k < 0) c.triangle(a, q, b, hex); else c.triangle(a, b, q, hex); };
  for (let i = 0; i < n; i++) {
    const h = tone((i + 0.5) / n), l = shade(h, k0 * 1.07), r = shade(h, k0 * 0.9), z = shade(h, 0.72), last = i === n - 1, j = i + 1;
    tri(L[i], M[i], M[j], l, 1); tri(M[i], R[i], M[j], r, 1); tri(L[i], R[i], L[j], z, -1);
    if (!last) { tri(L[i], M[j], L[j], l, 1); tri(R[i], R[j], M[j], r, 1); tri(R[i], R[j], L[j], z, -1); }
  }
}

export function dauModel() {
  const rig = new Rig(), C = carver('dau', false), /* lông đuôi mềm, không bóng như thép: bóng thì nắng hắt thành đốm trắng nhảy từ lông này sang lông kia lúc bay (người dùng 2027-01-02) */ S = carver('dau-duoi', false), sides = [['L', -1], ['R', 1]] as const;
  rig.bone('body', [0, 2.4, 0.25]); rig.bone('chest', [0, 3.2, 0.05], 'body'); rig.bone('neck', [0, 4.55, -0.12], 'chest'); rig.bone('nec1', [0, 4.95, -0.3], 'neck'); rig.bone('head', [0, 5.3, -0.5], 'nec1'); rig.bone('jaw', [0, 5.24, -0.78], 'head'); rig.bone('comb', [0, 5.7, -0.55], 'head'); rig.bone('com1', [0, 6.0, 0.0], 'comb');
  for (const [n, k] of sides) {
    rig.bone('wat' + n, [k * 0.13, 5.12, -0.9], 'jaw'); rig.bone('gate' + n, [k * 0.6, SUN[1], SUN[2]], 'chest'); rig.bone('pad' + n, [k * 1.0, 4.55, 0], 'chest');
    for (let i = 0; i < 3; i++) { rig.bone('ir' + i + n, [k * 0.98, 4.3, 0.32], 'chest'); rig.bone('wa' + i + n, [k * 0.62, [4.5, 4.05, 3.5][i], 0.62], 'chest'); rig.bone('wb' + i + n, [k * 1.9, [4.5, 4.05, 3.5][i], 0.62], 'wa' + i + n); rig.bone('hot' + i + n, [k * 1.9, [4.5, 4.05, 3.5][i], 0.62], 'wb' + i + n); }
  }
  rig.bone('bp', [0, 3.7, -0.9], 'chest'); rig.bone('ray', SUN, 'chest'); rig.bone('hub', SUN, 'chest'); rig.bone('halo', [0, 4.7, 1.0], 'chest');
  rig.bone('belt', [0, 2.75, 0], 'body'); for (const [n, k] of sides) { rig.bone('sk' + n, [k * 0.75, 2.6, -0.1], 'belt'); rig.bone('sas' + n, [k * 0.25, 2.55, -0.8], 'belt'); rig.bone('sab' + n, [k * 0.45, 1.7, -0.95], 'sas' + n); } rig.bone('skM', [0, 2.6, -0.75], 'belt');
  const TAIL: XYZ[] = [[0, 2.15, 0.85], [0, 1.95, 1.75], [0, 1.7, 2.7], [0, 1.4, 3.7]]; TAIL.forEach((p, i) => rig.bone('tail' + i, p, i ? 'tail' + (i - 1) : 'body'));
  const legs = sides.map(([, k]) => new Limb(rig, k < 0 ? 'c' : 'd', 'body', [[k * 0.6, 2.3, 0.2], [k * 0.82, 1.6, -0.42], [k * 0.78, 0.95, 0.3], [k * 0.8, SOLE, -0.02]], [0, 0, -1]));
  const WR = (k: number): XYZ => [k * 1.62, 2.35, -0.25], arms = sides.map(([, k]) => new Limb(rig, k < 0 ? 'a' : 'b', 'chest', [[k * 1.12, 4.4, -0.08], [k * 1.52, 3.4, 0.12], WR(k)], [0, 0, 1])); arms.forEach((l, i) => handBones(rig, l, WR(i ? 1 : -1), i ? 1 : -1, HAND));
  rig.bone('dao', [0, 0, 0]); rig.bone('dao2', [0, 0, 0]); rig.bone('ring', [0, 0, 0]); rig.bone('knot', [-1, 0, 0], 'ring'); rig.bone('long', [0, 0, 0]); for (let i = 0; i < SHOTS; i++) rig.bone('phi' + i, [0, 0, 0]); for (let i = 0; i < FLOCK; i++) rig.bone('chim' + i, [0, 0, 0]);
  const both = new Clay(rig, C), night = new Clay(rig, C), dawn = new Clay(rig, C), fan = new Clay(rig, S), comet = new Clay(rig, S), iron = new Clay(rig, C), mail = new Clay(rig, C), war = new Clay(rig, C), dao = new Clay(rig, C), edge = new Clay(rig, C), hot = new Clay(rig, C), eye = new Clay(rig, C), weak = new Clay(rig, C), ring = new Clay(rig, C), knot = new Clay(rig, C), shot = new Clay(rig, C), flock = new Clay(rig, C), relic = new Clay(rig, C);

  // ── Thân lông: bản đồng tối (pha 1, 2) và bản trắng vàng (pha 3)
  const T = new Hull([[0, 1.7, 0.42, 0.1], [0, 1.9, 0.38, 0.55, 0.52], [0, 2.45, 0.2, 0.84, 0.78], [0, 3.15, 0.04, 1.02, 0.94], [0, 3.85, -0.06, 1.1, 0.98], [0, 4.4, -0.06, 0.9, 0.78], [0, 4.8, -0.16, 0.5, 0.5], [0, 4.92, -0.2, 0.08]], [0, 0, -1]);
  for (const [clay, base, tones] of [[night, 0x1f2030, NIGHT], [dawn, 0xf6ead2, DAWN]] as const) {
    clay.chain(['body', 'chest'], 0.4, true).sweep(base, T.knots, [1, 0, 0], 12, 2, 0.04);
    const f = clay.chain(['body', 'chest'], 0.4, true);
    for (let r = 0; r < 10; r++) { const N = r > 7 ? 12 : 17; for (let i = 0; i < N; i++) { const t = 0.87 - r * 0.083, a = ((i + (r % 2) * 0.5) / N) * TAU; if (clay === night && t > 0.4 && t < 0.8 && Math.abs(Math.sin(a / 2)) < 0.52) continue; const p = T.at(t, a, 0.02), n = T.out(t, a); quill(f, [p.x, p.y, p.z], [n.x * 0.32, -1, n.z * 0.32 + 0.12], 0.72 + 0.16 * rnd(r, i), 0.33, [n.x, 0.25, n.z], tones[(r * 2 + i) % tones.length], [n.x * 0.1, 0, n.z * 0.1], 3, r * 20 + i); } }
    // Đùi phủ lông
    legs.forEach((l, i) => { const k = i ? 1 : -1, c = clay.chain(l.names.slice(0, 2), 0.18, true), H = new Hull([[k * 0.5, 2.55, 0.25, 0.42], [k * 0.62, 2.2, 0.1, 0.5, 0.56], [k * 0.78, 1.72, -0.3, 0.36, 0.4], [k * 0.82, 1.42, -0.2, 0.24, 0.26], [k * 0.8, 1.25, -0.02, 0.1]], [0, 0, -1]); c.sweep(base, H.knots, [1, 0, 0], 9, 1, 0.04); for (let r = 0; r < 4; r++) for (let q = 0; q < 8; q++) { const t = 0.24 + r * 0.15, a = ((q + (r % 2) * 0.5) / 8) * TAU, p = H.at(t, a, 0.01), n = H.out(t, a); quill(c, [p.x, p.y, p.z], [n.x * 0.35, -1, n.z * 0.35 - 0.25], 0.56, 0.32, [n.x, 0.2, n.z], tones[(r + q) % tones.length], [n.x * 0.12, 0, n.z * 0.12], 3, q + r * 9); } });
  }
  // Đuôi: chùm lông liềm (pha 1, 2) và đuôi sao chổi (pha 3)
  S.metal.roughness = 0.86; S.metal.metalness = 0.02; const tn = fan.chain(['tail0', 'tail1', 'tail2'], 0.4, true); for (let i = -6; i <= 6; i++) { const u = i / 6, big = 1 - Math.abs(u) * 0.35; for (const s of [0, 1]) quill(tn, [u * 0.32, 2.15 - s * 0.12, 0.7 + s * 0.05], [u * (0.55 + s * 0.35), -0.02 - s * 0.32 - Math.abs(u) * 0.25, 1], (3.7 - s * 1.2) * big, 0.46, [u * 0.4, 1, 0.1], s ? ramp(0x6a2a1c, RED, 0xe8a04a) : i % 2 ? ramp(0x2f4a42, 0x4c7a62, 0xd9b45c) : ramp(0x2b3b3c, 0x3f6458, 0xb8924a), [u * 0.12, -0.42, 0], 5, i + s * 20); }
  const td = comet.chain(['tail0', 'tail1', 'tail2', 'tail3'], 0.45, true); for (let i = -6; i <= 6; i++) { const u = i / 6, L = 4.5 - Math.abs(u) * 1.5 - (i % 2 ? 0.6 : 0); quill(td, [u * 0.35, 2.1 + 0.08 * (i % 2), 0.7], [u * 0.42, -0.2 - 0.08 * (i % 2), 1], L, 0.44, [u * 0.4, 1, 0.1], FLAME[Math.abs(i) % 2], [u * 0.1 + 0.06 * (i % 2 ? 1 : -1), -0.12, 0], 6, i); }

  // ── Cổ, đầu: dùng chung cả ba pha (mỏ vàng, mào đỏ)
  const N = new Hull([[0, 4.3, 0, 0.62, 0.6], [0, 4.75, -0.18, 0.5, 0.5], [0, 5.1, -0.38, 0.4, 0.4], [0, 5.4, -0.52, 0.34, 0.34]], [0, 0, -1]), nk = both.chain(['chest', 'neck', 'nec1', 'head'], 0.2, true); nk.sweep(0xe9dabb, N.knots, [1, 0, 0], 10, 2, 0.04);
  for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) { const t = 0.94 - r * 0.15, a = ((i + (r % 2) * 0.5) / 12) * TAU, p = N.at(t, a, 0.02), n = N.out(t, a); quill(nk, [p.x, p.y, p.z], [n.x * 0.5, -1, n.z * 0.5 + 0.18], 0.62 + r * 0.07 + 0.14 * rnd(i, r), 0.27, [n.x, 0.3, n.z], HACKLE[(i + r) % 2], [n.x * 0.16, 0, n.z * 0.16], 3, i + r * 13); }
  const h = both.on('head', true), j = both.on('jaw', true), c0 = both.chain(['head', 'comb', 'com1'], 0.22, true);
  h.sweep(RED, [[0, 5.5, -0.02, 0.1], [0, 5.52, -0.16, 0.36, 0.34], [0, 5.52, -0.5, 0.41, 0.4], [0, 5.48, -0.84, 0.33, 0.31], [0, 5.44, -1.02, 0.24, 0.22], [0, 5.43, -1.08, 0.04]], [1, 0, 0], 11, 2, 0.05);
  h.sweep(ramp(0x663514, HORN, HORN, 0x632318), [[0, 5.39, -0.9, 0.3, 0.19], [0, 5.41, -1.12, 0.27, 0.16], [0, 5.37, -1.42, 0.15, 0.14], [0, 5.26, -1.66, 0.075, 0.08], [0, 4.99, -1.69, 0.01]], [1, 0, 0], 8, 2);
  j.sweep(ramp(0xa3682a, HORN, 0xf6dc98), [[0, 5.25, -0.7, 0.2, 0.1], [0, 5.22, -1.0, 0.2, 0.09], [0, 5.19, -1.3, 0.12, 0.06], [0, 5.18, -1.5, 0.01]], [1, 0, 0], 7, 2); j.sweep(0x7c1f1a, [[0, 5.3, -0.75, 0.12, 0.03], [0, 5.3, -1.1, 0.1, 0.03], [0, 5.31, -1.32, 0.01]], [1, 0, 0], 5, 1);
  for (const [n, k] of sides) {
    // Hốc mắt sâu, mi xếch dưới mày và mỏ quặp.
    h.sweep(0x240f16, [[k*.18,5.53,-1.15,.02],[k*.325,5.58,-1.02,.14,.095],[k*.44,5.63,-.8,.155,.092],[k*.41,5.74,-.47,.01]], [0,1,0],8,2);
    eye.on('head').sweep(0xffffff, [[k*.235,5.54,-1.14,.007],[k*.34,5.58,-1.065,.058,.05],[k*.459,5.63,-.92,.077,.052],[k*.49,5.7,-.73,.004]], [0,1,0],7,2);
    h.sweep(ramp(0x57051a,0xdb1722,0x8d0719,0x380914), [[k*.09,5.61,-1.14,.06],[k*.28,5.68,-1.11,.11,.12],[k*.45,5.79,-.83,.14,.12],[k*.56,5.92,-.52,.11],[k*.62,6.17,.03,.004]], [0,1,0],7,2);
    h.lock([k*.2,5.71,-1.18],[k*.53,.42,1],.75,.054,[0,.15,0],ramp(GOLD,CREAM,GILT),[0,1,0],.63,6);
    night.on('head').ball(0x220918,[k*.407,5.61,-1.047],[.033,.058,.038],[-.2,-k*.44,-k*.13],8);
    h.ball(0x371210,[k*.196,5.435,-1.31],[.032,.041,.092],[.13,k*.37,0],7);
    h.lock([k*.24,5.42,-1.07],[k*.58,-.04,1],.72,.085,[0,.04,.05],ramp(0x360815,RED,RED2),[0,1,0]);
    both.on('wat'+n, true).sweep(ramp(0x5c0614, RED2, RED), [[k*.13,5.2,-.92,.06,.09],[k*.15,5.02,-.96,.09,.14],[k*.17,4.76,-.9,.1,.17],[k*.2,4.54,-.75,.006]], [1,0,0],7,2);
    // Từng lọn bờm cong quét ngược, trùm xuống giáp cổ.
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      h.lock([k*(.34-.14*u),5.54-u*.39,-.56-u*.22], [k*(.51+.22*u),.12-1.22*u,.92-.47*u],
        1.16+.24*Math.sin(i*1.3), .157, [k*.16,.56-.24*u,.38], HACKLE[i%2], [0,.8,u], .54);
    }
    for (let i = 0; i < 5; i++) {
      h.lock([k*.26,5.83-i*.075,-.58], [k*(.38+i*.06),.61-.19*i,1],
        1.42+.38*Math.sin(i), .18, [k*.14,.42,.13], ramp(0x430919,RED,RED2,0x650623), [0,1,0], .6);
    }
  }
  // Mào hình lưỡi liềm, các chóp ngoài tách nhau ở góc chính diện.
  for (let i = 0; i < 8; i++) {
    const u = i/7, z = -1.07+.94*u, x = Math.sin(i*2.4)*.135, H = .46+Math.sin(u*2.12)*.98;
    const y = 5.64+.12*u, d = .21+1.82*u*u;
    c0.sweep(ramp(0x5c0416,0xa2081b,0xed2027,0x8a071c,0xfd4630), [
      [0,y,z,.13,.18],[x*.45,y+.44*H,z+.08*d,.165,.2],
      [x,y+.85*H,z+.32*d,.093,.13],[x*1.3,y+H,z+.68*d,.048,.066],
      [x*1.4,y+H+.14-.47*u*u,z+d,.003]], [1,0,0],7,3,.16);
  }

  // Dải gấm đỏ gắn vào khóa vai, thu lại khi khoác chiến bào.
  for (const [n,k] of sides) {
    rig.bone('gam'+n,[k*.96,4.14,-.61],'chest');
    const tassel = night.on('gam'+n);
    tassel.tor(GOLD,.168,.036,[k*.96,4.14,-.62],[k*.41,.28,-1],14,5);
    for(let i=0;i<2;i++) tassel.patch((u,v)=>new THREE.Vector3(
      k*(.96+v*(1.12+.34*i)+.3*Math.sin(v*4)),4.14-v*(3.41-.44*i)+.31*Math.sin(v*6)+u*.27,
      -.62+1.47*v+.36*Math.sin(v*7)+u*.2), 4,12,(u,v)=>u<.28?0x720720:v>.8?0x8c0c21:RED2,
    {t:.02,back:0x790e1a,inside:[0,2,1]});
  }

  // ── Chân vảy vàng, cựa và vuốt lớn
  legs.forEach((l, i) => {
    const k = i ? 1 : -1, c = both.chain(l.names, 0.12, true), f = both.on(l.names[3], true), y = SOLE; c.sweep(ramp(0xb07c36, 0xd8a24a, 0xc18a3a), [[k * 0.82, 1.5, -0.32, 0.2], [k * 0.8, 1.2, 0.05, 0.16, 0.18], [k * 0.78, 0.96, 0.28, 0.19, 0.2], [k * 0.79, 0.65, 0.14, 0.14, 0.15], [k * 0.8, 0.32, -0.01, 0.17, 0.17], [k * 0.8, 0.2, -0.02, 0.05]], [1, 0, 0], 8, 2);
    for (let q = 0; q < 4; q++) both.on(l.names[2]).tor(q % 2 ? GOLD : BRONZE, 0.17, 0.035, [k * (0.785 + q * 0.004), 0.82 - q * 0.12, 0.215 - q * 0.05], [0, 1, 0.42], 9, 4); both.on(l.names[2], true).sweep(ramp(0xcaa25a, CREAM), [[k * 0.7, 0.72, 0.3, 0.09], [k * 0.62, 0.8, 0.5, 0.07], [k * 0.58, 0.96, 0.7, 0.005]], [1, 0, 0], 5, 1);
    const guard = night.on(l.names[2]);
    guard.sweep(ramp(GOLD, STEEL, STEEL2, BRONZE),[[k*.78,1,.27,.255],[k*.79,.92,.25,.263],[k*.8,.63,.14,.194],[k*.8,.51,.09,.205]], [1,0,0],10,2);
    guard.tor(GOLD,.21,.03,[k*.8,.53,.095],[0,1,.42],12,4);
    guard.lock([k*.79,.94,-.038],[0,-1,-.36],.4,.09,[0,0,-.018],ramp(GOLD,GILT,GOLD));
    for (let q = -1; q <= 2; q++) { const back = q === 2, a = back ? Math.PI : q * 0.52, L = back ? 0.55 : q ? 0.97 : 1.06, s = Math.sin(a) + (back ? k * -0.2 : 0), z = -Math.cos(a), P = (r: number, h: number): XYZ => [k * 0.8 + s * L * r, h, -0.02 + z * L * r]; f.sweep(ramp(0x77321a, 0xd59439, 0x945823), [[...P(0, y - 0.05), 0.162], [...P(0.35, 0.21), 0.155], [...P(0.6, 0.16), 0.13], [...P(0.95, 0.12), 0.1], [...P(1.02, 0.12), 0.03]], [z, 0, -s], 6, 1); f.sweep(ramp(0x2e1721, 0x562d23, 0xffc878), [[...P(0.9, 0.185), 0.13], [...P(1.14, 0.24), 0.097], [...P(1.36, 0.1), 0.04], [...P(1.42, 0.01), 0.004]], [z, 0, -s], 5, 1); }
  });

  // ── Cánh thép (pha 1 ép sườn, pha 2 thành áo choàng): ba lớp quạt quay quanh khớp vai
  for (const [n, k] of sides) {
    // Phiến giáp cánh xếp vảy, sống đồng và viền chạm nổi.
    for (let r = 0; r < 3; r++) {
      const c = iron.on('ir'+r+n, true);
      for (let i = 0; i < 7; i++) {
        const u = i/6, len = [3.6,2.63,1.74][r] * (1-.25*Math.abs(u-.55));
        const pt = (v: number, side: number) => {
          const w = Math.sin((v*.83+.17)*Math.PI)*side;
          return new THREE.Vector3(k*(1.06+.099*r+.175*Math.sin(v*3.3)+v*(.37+.15*r)-w*.12),
            4.48-.14*u-len*v, -.56+1.35*u+v*(.24+u*.95)+w*.328);
        };
        c.patch((s,v)=>pt(v,s*2-1), 2,5, (s,v)=>shade(PLATE[(i+r)%3](v),s<.5?1:.72),
          { t:.042, back:0x142433, inside:[0,3,0], rim:GOLD, rimR:.016 });
        c.wire([.1,.34,.55,.87].map(v=>pt(v,0).add(new THREE.Vector3(k*.046,0,0))), .017, GILT, 4);
      }
    }
    const s = iron.on('ir2' + n, true), m = iron.on('ir2' + n); s.rock(BRONZE, [k * 1.08, 4.34, 0.14], [0.34, 0.42, 0.62], [0, 0, k * -0.3], 5, 0.05); for (let i = 0; i < 5; i++) { const a = -1.15 + i * 0.58; quill(s, [k * 1.26, 4.5 + Math.cos(a) * 0.1, 0.12 + Math.sin(a) * 0.3], [k * 0.55, -0.75, Math.sin(a) * 1.1], 0.75, 0.44, [k, 0.65, Math.sin(a) * 0.4], ramp(BRONZE, BRONZE2, GILT), [0, -0.15, 0], 3, i); }
    m.tor(GOLD, 0.25, 0.05, [k * 1.42, 4.42, 0.12], [k, 0.45, 0], 14); m.ball(RED2, [k * 1.42, 4.42, 0.12], 0.13, [0, 0, 0], 8);
  }
  // ── Ba cặp cánh trắng vàng: xương cánh, lông cánh sơ cấp, thứ cấp, lông phủ
  for (const [n, k] of sides) for (let p = 0; p < 3; p++) {
    const y = [4.5, 4.05, 3.5][p], z = 0.62, S = [1.08, 1, 0.86][p], c = dawn.chain(['wa' + p + n, 'wb' + p + n], 0.3, true), X = (d: number) => k * (0.62 + d * S);
    c.sweep(0xfff3dc, [[X(-0.3), y, z, 0.16, 0.2], [X(0.3), y + 0.05, z, 0.2, 0.22], [X(1.25), y + 0.16, z, 0.15, 0.16], [X(2.1), y + 0.06, z, 0.08], [X(2.3), y, z, 0.01]], [0, 0, 1], 7, 2);
    // Lông bay cong, dải lửa chạy dọc sống lông.
    for (let i=0;i<11;i++) {
      const u=i/10, a=mix(-1.29,.03,u), L=(1.33+2.02*u+.22*Math.sin(i*2.7))*S;
      const at: XYZ=[X(1.13+u),y+.12-.16*u,z+.035*(i%2)];
      const dir: XYZ=[k*Math.cos(a),Math.sin(a),.14];
      const bend: XYZ=[k*.11,.04+.15*u,.07];
      quill(c,at,dir,L,.435*S,[0,.1,-1],FLAME[i%2],bend,8,i+p*30);
      const fil = hot.on('wb'+p+n,true);
      quill(fil,[at[0],at[1],at[2]-.068],dir,L*1.05,.065,[0,.1,-1],ramp(0xffeb9f,0xffa200,0xff4003),bend,6,i);
    }
    for (let i = 0; i < 7; i++) quill(c, [X(0.05 + i * 0.19), y + 0.04, z + 0.02 * (i % 2)], [k * (0.05 + i * 0.03), -1, 0.08], (0.91 + 0.05 * i) * S, 0.36 * S, [0, 0, -1], FLAME[i % 2], [k * 0.08, 0, 0], 4, i + p * 41);
    for (let i = 0; i < 11; i++) { const u = i / 10, a = mix(-1.5, -0.35, u * u); quill(c, [X(0.05 + u * 2.0), y + 0.12 - 0.08 * u, z - 0.13], [k * Math.cos(a), Math.sin(a), 0.02], 0.78 * S, 0.3 * S, [0, 0.2, -1], DAWN[i % 2], [0, 0, 0.05], 3, i + p * 52); }
    const g = hot.on('hot' + p + n, true); for (let i = 0; i < 6; i++) { const u = i / 5, a = mix(-1.25, 0.1, u); quill(g, [X(1.4 + u * 0.75), y + 0.05, z - 0.06], [k * Math.cos(a), Math.sin(a), 0.02], 2.3 * S, 0.2 * S, [0, 0.1, -1], ramp(0xfff0b0, 0xffb638, 0xff5a14), [0, -0.14, 0.04], 4, i); }
  }

  // ── Giáp ngực và mặt trời đồng hai cánh nắp
  const bp = mail.on('bp'); bp.plate(T, 0.4, 0.8, -1.38, 1.38, 0.05, 9, 4, (u, v) => (Math.floor(u * 9) % 2 === Math.floor(v * 4) % 2 ? STEEL : 0x202030), { rim: GOLD, rimR: 0.045, t: 0.06, back: DARK }); for (const k of [-1, 1]) bp.wire([[0.72, 4.05, -0.86], [0.8, 4.4, -0.62], [0.84, 4.66, -0.18], [0.7, 4.62, 0.35]].map(([x, y, z]) => v3([k * x, y, z])), 0.075, RED, 5);
  const [, sy, sz] = SUN, ch = both.on('chest'), axis: XYZ = [0, 0, -1]; ch.cyl(DARK, 0.6, 0.6, 0.34, [0, sy, sz + 0.12], axis, 18); ch.tor(GOLD, 0.62, 0.085, [0, sy, sz - 0.02], axis, 22, 6); for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; ch.bolt(GILT, [Math.cos(a) * 0.62, sy + Math.sin(a) * 0.62, sz - 0.1], axis, 0.04); }
  coreDisc(weak.on('hub'), 0.54, [0, sy, sz - 0.05], axis);
  for (const [n, k] of sides) {
    const g = both.on('gate' + n);
    g.patch((u, v) => {
      const a = v*Math.PI, r = u*.57;
      return new THREE.Vector3(k*Math.sin(a)*r, sy+Math.cos(a)*r, sz-.24+u*u*.1);
    }, 5,16, (u,v)=>u>.81 ? Math.floor(v*16)%2 ? GOLD : BRONZE : 0x172634,
    {rim:GILT,rimR:.024,t:.05,inside:[0,sy,0],back:DARK});
    // Mỗi nắp chạm nổi một nửa huy hiệu Mắt Khe, không che lõi khi mở.
    const half = night.on('gate'+n);
    carveCrest((a,b,c,h)=>half.triangle(a,b,c,h),[0,sy,sz-.25],[0,0,-1],.43,{ hex:GILT, side:k > 0 ? -1 : 1, th:.16 });
    half.put(new THREE.OctahedronGeometry(.11),GILT,[k*.03,sy,sz-.29],[0,0,0],[.4,1.7,.4]);
  }
  const ry = dawn.on('ray', true); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, L = i % 2 ? 0.42 : 0.72; ry.lock([Math.cos(a) * 0.64, sy + Math.sin(a) * 0.64, sz + 0.02], [Math.cos(a), Math.sin(a), 0.12], L, 0.12, [0, 0, 0], ramp(GOLD, GILT, 0xfff2c0), [-Math.sin(a), Math.cos(a), 0], 0.4, 4); }
  // Nhật thực sau gáy. Lưỡi lửa cuộn chạy quanh vành (người dùng 2026-12-29: không dùng đàn chim kiểu chim Lạc).
  const ha = hot.on('halo'), disk = dawn.on('halo'), center: XYZ = [0, 4.7, 1];
  disk.cyl(0x170f1b, 1.64, 1.64, .035, center, axis, 64);
  for (const r of [1.64,2.22]) ha.tor(r===1.64?0xfff6ac:0xff8b13,r,r===1.64?.049:.03,center,axis,72,5);
  for (let i=0; i<48; i++) {
    const a=i*TAU/48, x=Math.cos(a), y=Math.sin(a);
    const mark = (d:number, t:number):XYZ=>[x*d-y*t,4.7+y*d+x*t,.94];
    if (i%3===0) {
      // Ba lưỡi lửa một cụm: gốc bám vành trong, thân phình rồi ngả đuôi theo cùng một chiều.
      for (const [t,H,w] of [[-.34,.3,.078],[-.04,.44,.118],[.27,.34,.088]]) ha.sweep(ramp(0xffe28a,0xffa028,0xff4a06),
        [[...mark(2.24,t),w*.7],[...mark(2.24+H*.38,t-.035),w],[...mark(2.24+H*.72,t+.02),w*.6],[...mark(2.24+H,t+.13),.003]],[0,0,1],5,2);
    }
  }
  // Mắt lửa trên hai nắp khóa, đi cùng chúng khi để lộ điểm yếu.
  for(const [n,k] of sides) {
    const gate = hot.on('gate'+n);
    carveCrest((a,b,c,h)=>gate.triangle(a,b,c,h),[0,sy,sz-.33],[0,0,-1],.5,{ hex:0xffc23c, side:k > 0 ? -1 : 1, th:.12 });
    gate.put(new THREE.OctahedronGeometry(.12),0xfffea2,[k*.03,sy,sz-.36],[0,0,0],[.4,1.8,.4]);
  }

  // ── Chiến tướng: giáp vai, đai, váy giáp, dải lụa, hai tay thiết giáp
  for (const [n, k] of sides) {
    const p = war.on('pad' + n); for (let r = 0; r < 3; r++) p.patch((u, v) => { const a = (u - 0.5) * 2.5, d = 0.05 + v * 0.75 + r * 0.32, R = 0.72 + r * 0.07; return new THREE.Vector3(k * (0.9 + Math.sin(d) * R), 4.42 + Math.cos(d) * R * 0.75 - r * 0.07, -0.05 + Math.sin(a) * R * 0.95); }, 6, 2, (u) => (Math.floor(u * 6 + r) % 2 ? STEEL : STEEL2), { inside: [k * 0.8, 4.2, 0], rim: GOLD, rimR: 0.035, t: 0.06, back: DARK });
    for (let i = 0; i < 3; i++) p.lock([k * (1.15 + i * 0.12), 4.98 - i * 0.12, -0.2 + i * 0.2], [k * 1, 0.8, 0.25 * i], 0.5, 0.12, [0, 0.14, 0], ramp(GOLD, GILT), [0, 0, 1], 0.6, 4);
    const sk = war.on('sk' + n); for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) { const a = 0.55 + i * 0.62; sk.patch((u, v) => { const g = a + (u - 0.5) * 0.66, R = 1.08 + r * 0.05 + v * 0.34; return new THREE.Vector3(k * Math.sin(g) * R, 2.72 - r * 0.42 - v * 0.62 - 0.1 * Math.sin(u * Math.PI) * v, 0.06 - Math.cos(g) * R * 0.92); }, 2, 2, (_, v) => (v > 0.5 ? STEEL : STEEL2), { inside: [0, 2.3, 0], rim: GOLD, rimR: 0.025, t: 0.04, back: DARK }); }
    const silk = war.chain(['sas' + n, 'sab' + n], 0.35), L = k < 0 ? 1.55 : 1.25; silk.patch((u, v) => new THREE.Vector3(k * (0.12 + u * (0.3 + v * 0.22) + v * 0.28), 2.6 - v * L, -1.13 - v * 0.12 + 0.05 * Math.sin(u * 8 + v * 5)), 3, 6, (u, v) => (v > 0.9 ? GILT : u < 0.34 ? TEAL2 : TEAL), { t: 0.02, inside: [0, 2, 1], back: TEAL2 });
    // Giáp vai xòe nhọn, ba tầng vảy và ngọc lam ở chốt áo.
    for (let i = 0; i < 4; i++) {
      const y = 4.87-.21*i;
      p.lock([k*1.02,y,-.45], [k,.28-i*.27,.22], 1.1+i*.11, .324, [k*.12,.26,.01], ramp(STEEL2,STEEL,0x112036,GOLD), [0,.89,.35], .68);
      p.lock([k*1.04,y+.05,-.634], [k,.28-i*.27,.22], 1.18+i*.085,.047,[k*.12,.26,.01],ramp(GOLD,GILT,GOLD),[0,1,0]);
    }
    p.tor(GOLD,.23,.043,[k*1.27,4.59,-.69],[k*.21,.2,-1],14);
    p.ball(TEAL,[k*1.27,4.59,-.71],[.17,.17,.11],[0,0,0],8);
    // Hai dải lụa kéo dài theo chuyển động của đai.
    for (let i=0; i<2; i++) {
      silk.patch((u,v)=>new THREE.Vector3(k*(.43+v*(2.76-i*.48)),2.65-v*(.56+i*.82)+.26*Math.sin(v*8+k)+(.5-u)*(.42-.18*v)+.28*u*v**5,
        -.89+v*1.91+.33*Math.sin(10*v+i)+.08*Math.sin(u*4)), 5,13,
        (u,v)=>u<.15||u>.85?GOLD:Math.sin(10*v+i)>0?TEAL:TEAL2,{t:.026,inside:[0,2,2],back:TEAL2});
    }
  }
  const bt = war.on('belt'); bt.cuff(T, 0.25, 0.37, 0.2, BRONZE, GOLD, { n: 16, rimR: 0.045, studs: 0 }); const sm = war.on('skM'); for (let r = 0; r < 2; r++) sm.patch((u, v) => new THREE.Vector3((u - 0.5) * (0.62 - r * 0.1), 2.7 - r * 0.5 - v * 0.68 - 0.12 * v * (1 - Math.abs(u - 0.5) * 2), -1.08 - r * 0.02 - v * 0.14), 2, 2, r ? STEEL : STEEL2, { inside: [0, 2, 1], rim: GOLD, rimR: 0.028, t: 0.05, back: DARK });
  bt.cyl(BRONZE, 0.27, 0.24, 0.14, [0, 2.76, -1.08], axis, 14); bt.tor(GILT, 0.25, 0.04, [0, 2.76, -1.16], axis, 14); bt.ball(JADE, [0, 2.76, -1.18], 0.13, [0, 0, 0], 8);
  arms.forEach((l, i) => {
    const k = i ? 1 : -1, W = WR(k), U = new Hull([[k * 1.0, 4.55, -0.05, 0.3], [k * 1.15, 4.3, -0.05, 0.37], [k * 1.36, 3.8, 0.04, 0.29], [k * 1.52, 3.4, 0.12, 0.23], [k * 1.56, 3.1, 0.02, 0.28], [k * 1.6, 2.65, -0.14, 0.2], [W[0], W[1], W[2], 0.16]], [0, 0, -1]); war.chain(l.names, 0.16, true).sweep(0x4a3c33, U.knots, [1, 0, 0], 8, 2, 0.04);
    const a = war.on(l.names[0]), b = war.on(l.names[1]); a.cuff(U, 0.2, 0.42, 0.05, STEEL, GOLD, { n: 10, rimR: 0.035, studs: 0 }); b.cuff(U, 0.62, 0.92, 0.05, STEEL2, GOLD, { n: 10, rimR: 0.04, studs: 4, stud: GILT }); b.lock([k * 1.56, 3.35, 0.32], [0, 0.55, 1], 0.42, 0.13, [0, 0.1, 0], ramp(GOLD, GILT), [1, 0, 0], 0.6, 4);
    sculptHand(war, l, W, k, HAND, { fur: 0x6d5a45, pad: 0x4a382c, claw: ramp(0x8a6a3c, 0xe2c184, 0xfff2d6), nail: 0.12 });
  });
  legs.forEach((l, i) => { const k = i ? 1 : -1, F = new Hull([[k * 0.78, 0.98, 0.3, 0.2], [k * 0.79, 0.65, 0.14, 0.2], [k * 0.8, 0.4, 0.02, 0.19]], [0, 0, -1]); war.on(l.names[2]).cuff(F, 0.08, 0.92, 0.05, STEEL, GOLD, { n: 9, rimR: 0.035, studs: 0 }); war.on(l.names[1]).cyl(GOLD, 0.24, 0.12, 0.14, [k * 0.83, 1.62, -0.62], [0, 0.3, -1], 8); });

  // ── Trường đao lưỡi ngọc: nửa trên (dao), nửa cuối cán (dao2). Trục +Y, sống đao +Z, lưỡi −Z
  const d1 = dao.on('dao', true), d1s = dao.on('dao'), d2 = dao.on('dao2'); d1s.cyl(0x5b6a70, 0.075, 0.075, 1.75, [0, 0.87, 0], [0, 1, 0], 8); d2.cyl(0x5b6a70, 0.075, 0.075, 1.75, [0, -0.87, 0], [0, 1, 0], 8);
  for (const y of [0.15, 1.05, 1.45]) d1s.tor(GOLD, 0.09, 0.03, [0, y, 0], [0, 1, 0], 9, 4); for (const y of [-0.25, -1.2]) d2.tor(GOLD, 0.09, 0.03, [0, y, 0], [0, 1, 0], 9, 4); d2.ball(GOLD, [0, -1.8, 0], [0.13, 0.17, 0.13], [0, 0, 0], 8); for (let i = 0; i < 5; i++) quill(dao.on('dao2', true), [0, -1.85, 0], [Math.sin(i * 1.26) * 0.25, -1, Math.cos(i * 1.26) * 0.25], 0.75, 0.12, [Math.sin(i * 1.26), 0, Math.cos(i * 1.26)], ramp(TEAL2, TEAL, 0x5cd0c0));
  d1s.cyl(BRONZE2, 0.12, 0.19, 0.4, [0, 1.8, 0], [0, 1, 0], 8); d1s.tor(GILT, 0.19, 0.05, [0, 2.0, 0], [0, 1, 0], 12, 5); for (const k of [-1, 1]) d1.lock([k * 0.1, 1.85, 0.1], [k * 0.25, 0.6, 0.9], 0.55, 0.1, [0, 0.15, 0], ramp(GOLD, GILT), [1, 0, 0], 0.6, 4);
  // Hai cạnh sắc hội tại một mũi cong. Mặt cắt bốn sống và họa tiết lửa bám theo độ cong.
  const jade = (t: number, v: number, k: number) => {
    const w = (1-t)*.42+Math.sin(Math.PI*t)*.82;
    return new THREE.Vector3(k*.115*Math.sin(Math.PI*v)*(1-t**7),2+t*2.42, -.23+.8*t**3-.6*Math.sin(t*Math.PI)+w*v);
  };
  for (const k of [-1,1]) {
    d1.patch((u,v)=>jade(v,u,k),6,16,(u,v)=>u<.17?0xbffdf3:u>.75?0x0e4c60:lerpJade(.13+.51*v+.12*Math.sin(v*14+u*5)),{inside:[0,3,.05]});
    d1s.wire(Array.from({length:17},(_,i)=>jade(i/16,.88,k)),.025,GILT,5);
    for (let i=0; i<3; i++) {
      d1s.lock([k*.13,1.71+i*.17,.03],[k*.1,.94,.65-i*.39],.77+i*.16,.142,[0,.05,.28],ramp(BRONZE,GOLD,GILT),[0,0,1],.55);
      d1s.tor(GOLD,.103,.023,[k*.02,2.37+i*.33,.31+i*.015],[1,0,0],10,4);
    }
    d1s.ball(GOLD,[k*.145,2.11,-.112],[.061,.194,.114],[.64,0,0],8);
    edge.on('dao').ball(0xffffff,[k*.188,2.14,-.133],[.04,.106,.068],[.64,0,0],7);
  }
  edge.on('dao').wire(Array.from({length:17},(_,i)=>jade(i/16,0,1)),.034,0xffffff,5);

  // ── Vòng đồng khoá trước ngực (k1), lông bắn, đàn chim lửa, chiếc lông đồng đỏ
  const rg = ring.on('ring'); rg.tor(BRONZE2, 1.0, 0.1, [0, 0, 0], axis, 30, 6); rg.tor(GILT, 1.0, 0.045, [0, 0, -0.1], axis, 30, 4); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; rg.box(GOLD, [0.16, 0.26, 0.26], [Math.cos(a), Math.sin(a), 0], [0, 0, a]); } rg.box(BRONZE, [0.5, 0.56, 0.24], [-1, 0, 0]);
  { const b = knot.on('knot'); b.ball(0xffffff, [-1, 0, -0.14], [0.21, 0.24, 0.12], [0, 0, 0], 10); b.tor(0xffffff, 0.29, 0.03, [-1, 0, -0.13], axis, 14, 4); }
  for (let i = 0; i < SHOTS; i++) for (const k of [-1, 1]) quill(shot.on('phi' + i, true), [0, 0, 0.6], [0, 0, -1], 1.5, 0.34, [0, k, 0], ramp(0xffdc84, 0xffb040, 0xfff3cc), [0, 0, 0], 3, i);
  for (let i = 0; i < FLOCK; i++) { const c = flock.on('chim' + i, true), f = ramp(0xfff0b4, 0xffa52e, 0xff4a12); quill(c, [0, 0, -0.35], [0, 0, 1], 1.1, 0.26, [0, 1, 0], f); for (const k of [-1, 1]) for (let q = 0; q < 3; q++) quill(c, [k * 0.05, 0, -0.1 + q * 0.12], [k, 0.32, 0.25 + q * 0.35], 0.85 - q * 0.12, 0.24, [0, 1, 0], f, [0, -0.2, 0.2]); }
  // Lông lưu niệm cong theo sống vàng, từng nhánh nhỏ có độ vênh và sắc riêng.
  const plume = relic.on('long'), spine = (t: number): XYZ => [.14*t*t, .03+.16*t*t, 1.27-2.52*t];
  plume.sweep(ramp(0x883916, GILT, 0xffd045), [[...spine(0),.032],[...spine(.15),.045],[...spine(.49),.028],[...spine(.8),.018],[...spine(1),.002]], [1,0,0], 6,4);
  for (const k of [-1,1]) for (let i=0; i<26; i++) {
    const u = i/26, base = .13+.85*u, p = spine(base);
    const size = (.115+.29*Math.sin(u*Math.PI))*(.79+.24*rnd(i,k))*(1-u**6);
    const dir: XYZ = [k*size, -.057+.21*u, -Math.min(.63,.28+.37*u,2.52*(1-base))];
    quill(plume, p, dir, Math.hypot(...dir), .105, [0,1,0], ramp(i%2?0x611026:0x9d1121,0xc5280e, i%3?0xf27618:GILT), [k*.08,.07,-.23], 5, i);
  }

  const mats = { eyes: glow(0xff8308), weak: lit(0.4), hot: lit(1.2), edge: glow(0x33fff2, 1), knot: glow(0xff9a2a), fly: lit(1.5) };
  const m = { both: both.skin(), night: night.skin(), dawn: dawn.skin(), fan: fan.skin(), comet: comet.skin(), iron: iron.skin(), mail: mail.skin(), war: war.skin(), dao: dao.skin(), edge: edge.skin(mats.edge), hot: hot.skin(mats.hot), eye: eye.skin(mats.eyes), weak: weak.skin(mats.weak), ring: ring.skin(), knot: knot.skin(mats.knot), shot: shot.skin(mats.fly), flock: flock.skin(mats.fly), relic: relic.skin() };
  m.dao.name = 'truongDao';
  m.edge.name = 'luoiNgoc';
  return { rig, legs, arms, mats, m };
}
const lerpJade = ramp(0x2f8f7c, JADE, 0x9af0d4, 0xd8fff0);
