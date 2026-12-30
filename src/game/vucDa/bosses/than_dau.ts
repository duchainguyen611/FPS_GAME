import * as THREE from 'three';
import type { XYZ } from '../sculpt';
import { clamp, Hull, lerpHex, mix, ramp, rnd, span, TAU, type Carve, type Clay, type Knot } from './ngo_khung';

const INK = 0x130f19, GOLD = 0xe1a24b, EDGE = 0xffda83, STEEL = 0x342334, BRONZE = 0x744029;
/** Da mặt trần: hồng nâu, sáng dần ở mõm, sẫm trong hốc mắt. Tông lạnh hơn vàng để shader không coi là kim loại. */
const SKIN = 0x8c5a4d, PALE = 0xb98a78, FLUSH = 0x8c4b41, SOCKET = 0x2c181c, LIP = 0x4a282c, GUM = 0x4a141d;
const SCALP = 0x4d331f, COAT = 0x6b4030;
const ivory = ramp(0x8f6f55, 0xdcc9a8, 0xf6ebd4);
/** Lông vàng từ gốc nâu sẫm tới ngọn sáng. */
const hair = [
  ramp(0x3f2117, 0x8e4d18, 0xd4933a, 0xffd980),
  ramp(0x2a1716, 0x6b341a, 0xb87326, 0xf4b455),
  ramp(0x4d2818, 0xb87122, 0xeeb04a, 0xffeaa8),
];

// ───────────── Nặn mặt bằng trường khoảng cách (gốc: ngay dưới giữa hai mắt, nhìn về −Z) ─────────────

type Field = (x: number, y: number, z: number) => number;
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
/** Khối bầu dục tâm c, bán trục r. */
const egg = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c);
  return (k * (k - 1)) / Math.max(1e-6, Math.hypot(a / rx, b / ry, c / rz));
};
/** Khúc tròn thon từ a (bán kính ra) tới b (rb). */
const bar = (x: number, y: number, z: number, a: XYZ, b: XYZ, ra: number, rb = ra) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(ra, rb, t);
};
/** Mép môi trên: cong lên ở hai khoé. */
const lipY = (x: number) => -0.315 + 0.5 * x * x;

/** Sọ, gờ mày liền một dải, hốc mắt sâu gần nhau, mũi tẹt, mõm dài phồng. */
const skull: Field = (sx, y, z) => {
  const x = Math.abs(sx);
  let d = egg(x, y, z, 0, 0.17, -0.06, 0.57, 0.5, 0.58);
  d = smin(d, egg(x, y, z, 0, -0.02, -0.4, 0.45, 0.32, 0.36), 0.16);
  d = smin(d, bar(x, y, z, [0, 0.215, -0.79], [0.2, 0.25, -0.77], 0.105, 0.115), 0.07);
  d = smin(d, bar(x, y, z, [0.2, 0.25, -0.77], [0.43, 0.37, -0.53], 0.115, 0.075), 0.07);
  d = smin(d, egg(x, y, z, 0.36, -0.01, -0.6, 0.15, 0.13, 0.16), 0.08);
  d = smax(d, -egg(x, y - 0.4 * (x - 0.21), z, 0.215, 0.1, -0.93, 0.15, 0.085, 0.215), 0.045);
  // Mõm: khối bầu gần vuông, bị cắt phẳng ở mép môi.
  let m = egg(x, y, z, 0, -0.19, -0.7, 0.36, 0.23, 0.385);
  m = smin(m, egg(x, y, z, 0.15, -0.215, -0.92, 0.17, 0.125, 0.155), 0.09);
  m = smin(m, bar(x, y, z, [0, -0.292, -1.06], [0.29, -0.262, -0.83], 0.036, 0.03), 0.035);
  m = smax(m, lipY(x) - y, 0.05);
  d = smin(d, m, 0.07);
  d = smin(d, bar(x, y, z, [0, 0.17, -0.79], [0, 0.03, -0.915], 0.05, 0.062), 0.06);
  d = smin(d, egg(x, y, z, 0.078, -0.018, -0.965, 0.09, 0.055, 0.078), 0.035);
  // Nếp nhăn: hai khía giữa trán, ba vệt gằn hai bên sống mũi.
  d = smax(d, 0.014 - bar(x, y, z, [0.05, 0.16, -0.93], [0.075, 0.31, -0.9], 0), 0.035);
  for (let i = 0; i < 2; i++) d = smax(d, 0.012 - bar(x, y, z, [0.075, 0.075 - i * 0.055, -0.93], [0.2, 0.015 - i * 0.06, -0.88 - i * 0.03], 0), 0.03);
  // Rãnh từ cánh mũi xuống khoé miệng, rãnh nhân trung.
  d = smax(d, 0.022 - bar(x, y, z, [0.17, 0.0, -0.93], [0.39, -0.17, -0.7], 0), 0.05);
  d = smax(d, 0.012 - bar(x, y, z, [0, -0.09, -1.1], [0, -0.26, -1.12], 0), 0.03);
  return smax(d, lipY(x) - 0.06 - y - Math.max(0, z + 0.45) * 1.2, 0.05);
};
/** Hàm dưới rộng, cằm vuông, môi dưới dày. */
const chin: Field = (sx, y, z) => {
  const x = Math.abs(sx);
  let d = egg(x, y, z, 0, -0.44, -0.55, 0.36, 0.2, 0.44);
  d = smin(d, egg(x, y, z, 0.1, -0.5, -0.83, 0.17, 0.13, 0.14), 0.1);
  d = smin(d, egg(x, y, z, 0.34, -0.36, -0.3, 0.13, 0.17, 0.22), 0.12);
  return smax(d, y + 0.35 - 0.42 * x * x, 0.05);
};
/** Phủ lưới lên trường quanh tâm c, cực nằm ở mặt trước nên mắt, mũi, môi có nhiều đỉnh nhất. Màu theo vị trí, sẫm trong khe. */
function drape(c: Carve, f: Field, o: XYZ, mid: XYZ, nu: number, nv: number, far: number, paint: (x: number, y: number, z: number) => number) {
  const pos = c['pos'], rgb = c['rgb'], idx = c['indices'], start = pos.length / 3, col = new THREE.Color(), e = 0.004, last = new Float32Array(nu).fill(far);
  const put = (th: number, ph: number, i: number) => {
    const dx = Math.sin(th) * Math.sin(ph), dy = Math.sin(th) * Math.cos(ph), dz = -Math.cos(th);
    let r = Math.min(far, last[i] + 0.12);
    for (let q = 0; q < 26; q++) { const d = f(mid[0] + dx * r, mid[1] + dy * r, mid[2] + dz * r); r -= d * 0.8; if (Math.abs(d) < 0.0008) break; }
    last[i] = r;
    const x = mid[0] + dx * r, y = mid[1] + dy * r, z = mid[2] + dz * r;
    const nx = f(x + e, y, z) - f(x - e, y, z), ny = f(x, y + e, z) - f(x, y - e, z), nz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(nx, ny, nz) || 1, s = 0.11;
    const open = clamp(f(x + (nx / l) * s, y + (ny / l) * s, z + (nz / l) * s) / s), k = 0.42 + 0.66 * open;
    col.setHex(paint(x, y, z)); pos.push(o[0] + x, o[1] + y, o[2] + z); rgb.push(col.r * k, col.g * k, col.b * k);
  };
  put(0, 0, 0); last.fill(last[0]);
  for (let j = 1; j < nv; j++) for (let i = 0; i < nu; i++) put(Math.PI * (j / nv) ** 1.35, (i / nu) * TAU, i);
  put(Math.PI, 0, 0);
  const at = (j: number, i: number) => (j === 0 ? start : j === nv ? start + 1 + (nv - 1) * nu : start + 1 + (j - 1) * nu + (i % nu));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at(j, i), b = at(j, i + 1), p = at(j + 1, i), q = at(j + 1, i + 1); if (j) idx.push(a, p, b); if (j < nv - 1) idx.push(b, p, q); }
}
/** 1 trong mặt trần hình trái tim, 0 ở phần có lông. */
const bare = (x: number, y: number, z: number) => {
  const a = Math.abs(x), eye = Math.hypot((a - 0.2) / 0.31, (y - 0.13) / 0.25), muz = Math.hypot(a / 0.45, (y + 0.17) / 0.27);
  return (1 - span(Math.min(eye, muz), 0.9, 1.08)) * (1 - span(z, -0.42, -0.3));
};

/** Mặt và hàm dùng chung gốc ngay dưới giữa hai mắt. Hướng nhìn là −Z. */
export function dauThan(skin: Clay, gold: Clay, light: Clay) {
  const h = skin.on('head'), j = skin.on('jaw'), O: XYZ = [0, 5.62, -0.72];
  const pt = (x: number, y: number, z: number): XYZ => [x, O[1] + y, O[2] + z];
  const p = (x: number, y: number, z: number, r: number, d = r): Knot => [...pt(x, y, z), r, d];
  drape(h, skull, O, [0, -0.03, -0.42], 60, 46, 1.25, (x, y, z) => {
    const a = Math.abs(x), m = bare(x, y, z); if (y < lipY(x) - 0.012 && z > -1.02 && z < -0.3) return GUM;
    let c = lerpHex(SKIN, FLUSH, 1 - span(Math.hypot((a - 0.3) / 0.2, (y + 0.0) / 0.12), 0.3, 1.2));
    c = lerpHex(c, PALE, (1 - span(Math.hypot(a / 0.34, (y + 0.2) / 0.17), 0.45, 1.15)) * (z < -0.7 ? 1 : 0.3));
    c = lerpHex(c, SOCKET, 1 - span(Math.hypot((a - 0.215) / 0.19, (y - 0.105) / 0.11), 0.65, 1.15));
    c = lerpHex(c, LIP, 1 - span(y - lipY(x), 0.02, 0.075));
    return lerpHex(z > -0.35 ? SCALP : COAT, c, m);
  });
  drape(j, chin, O, [0, -0.45, -0.52], 44, 26, 1.0, (x, y, z) => {
    if (y > -0.375 + 0.42 * x * x && z > -0.93) return GUM;
    const c = lerpHex(LIP, lerpHex(PALE, SKIN, span(Math.abs(x), 0.1, 0.34)), span(-0.36 - y, 0.0, 0.07));
    return lerpHex(c, COAT, Math.max(span(z, -0.5, -0.3), span(-y, 0.55, 0.66)));
  });
  // Khoang miệng và má co theo hàm dưới, không thấy xuyên qua lúc gầm.
  const cheek = skin.chain(['head', 'jaw'], 0.42);
  cheek.sweep(0x230e1c, [p(0, -0.16, -0.44, 0.28, 0.16), p(0, -0.3, -0.45, 0.31, 0.2), p(0, -0.46, -0.47, 0.26, 0.14)], [1, 0, 0], 12, 3);
  h.ball(0x1d0a14, pt(0, -0.31, -0.5), [0.29, 0.29, 0.25]);
  j.ball(0x8b2639, pt(0, -0.35, -0.66), [0.17, 0.06, 0.23]);
  for (const k of [-1, 1]) {
    const eye = k < 0 ? 'eyeL' : 'eyeR', side = (x: number, y: number, z: number, r: number, d = r) => p(k * x, y, z, r, d);
    cheek.sweep(ramp(0x7a4a42, 0x43191e, 0x7a4a42), [side(0.3, -0.1, -0.4, 0.05, 0.27), side(0.29, -0.27, -0.38, 0.04, 0.25), side(0.3, -0.45, -0.38, 0.05, 0.27)], [1, 0, 0], 10, 3);
    // Mắt cam xếch, sát nhau, mí trên chùng xuống.
    light.on(eye).sweep(0xffffff, [side(0.09, 0.048, -0.79, 0.003), side(0.155, 0.075, -0.8, 0.034, 0.03), side(0.24, 0.115, -0.785, 0.042, 0.03), side(0.34, 0.175, -0.7, 0.003)], [0, 1, 0], 9, 4);
    h.sweep(ramp(0x241317, 0x4b2a2a, 0x241317), [side(0.06, 0.075, -0.83, 0.02), side(0.15, 0.133, -0.862, 0.036), side(0.26, 0.187, -0.82, 0.036), side(0.385, 0.25, -0.69, 0.01)], [0, 1, 0], 7, 3);
    h.sweep(ramp(0x241317, 0x5d3532, 0x241317), [side(0.08, 0.02, -0.81, 0.008), side(0.16, 0.022, -0.825, 0.022), side(0.26, 0.055, -0.79, 0.022), side(0.36, 0.13, -0.7, 0.006)], [0, 1, 0], 6, 3);
    // Lông mày mảnh như lửa, hất lên phía thái dương.
    for (let i = 0; i < 3; i++) h.sweep(hair[(i + 2) % 3], [side(0.09 + i * 0.06, 0.2 + i * 0.03, -0.9 + i * 0.02, 0.012), side(0.2 + i * 0.05, 0.29 + i * 0.02, -0.89 + i * 0.03, 0.036, 0.028), side(0.36 + i * 0.05, 0.4 + i * 0.015, -0.76 + i * 0.05, 0.03, 0.024), side(0.55 + i * 0.05, 0.56 + i * 0.02, -0.52 + i * 0.08, 0.002)], [0, 1, 0], 6, 3);
    // Hai lỗ mũi xiên, sát môi trên.
    h.ball(INK, pt(k * 0.074, -0.036, -1.026), [0.047, 0.026, 0.026], [0.5, k * -0.25, k * 0.6], 9);
    // Tai khỉ: vành tròn dày, lòng tai lõm, quay ra trước.
    ear(h, (x, y, z) => new THREE.Vector3(...pt(k * x, y, z)), k);
    gold.on('head').tor(GOLD, 0.075, 0.018, pt(k * 0.7, -0.225, -0.13), [k * 0.4, 0, -1], 14);
  }
  // Răng khỉ: hàng đều, nanh nhô vừa phải.
  for (let i = -5; i <= 5; i++) {
    const s = Math.sign(i), n = Math.abs(i), fang = n === 3, a = s * [0, 0.2, 0.42, 0.68, 0.94, 1.18][n], at = (r: number, y: number) => pt(Math.sin(a) * 0.27 * r, y, -0.7 - Math.cos(a) * 0.29 * r);
    const w = n < 3 ? 0.032 : fang ? 0.042 : 0.034, y0 = lipY(at(1, 0)[0]) + 0.03, len = fang ? 0.25 : n > 3 ? 0.075 : 0.095, x: XYZ = [Math.cos(a), 0, Math.sin(a)];
    h.sweep(ivory, [[...at(1, y0), w, w * 0.7], [...at(1.01, y0 - len * 0.55), w * (fang ? 0.8 : 1), w * (fang ? 0.7 : 0.55)], [...at(fang ? 1.05 : 1, y0 - len), w * (fang ? 0.08 : 0.72), w * (fang ? 0.08 : 0.3)]], x, 7, 2);
    const b = s * [0, 0.21, 0.5, 0.72, 0.95, 1.18][n], low = n === 2, bt = (r: number, y: number) => pt(Math.sin(b) * 0.245 * r, y, -0.66 - Math.cos(b) * 0.275 * r), v = low ? 0.038 : 0.03, y1 = -0.385 + 0.3 * bt(1, 0)[0] ** 2, l = low ? 0.15 : 0.07;
    j.sweep(ivory, [[...bt(1, y1), v, v * 0.7], [...bt(1.01, y1 + l * 0.55), v * (low ? 0.8 : 1), v * 0.55], [...bt(1, y1 + l), v * (low ? 0.08 : 0.72), v * (low ? 0.08 : 0.3)]], [Math.cos(b), 0, Math.sin(b)], 6, 2);
  }
  mane(h, j, cheek, p);
  crown(gold, pt);
}

function ear(c: Carve, at: (x: number, y: number, z: number) => THREE.Vector3, k: number) {
  const N = 20, M = 7, pos = c['pos'], rgb = c['rgb'], idx = c['indices'], col = new THREE.Color();
  for (const face of [0, 1]) {
    const start = pos.length / 3;
    for (let m = 0; m <= M; m++) for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, u = m / M, R = 0.215 * (1 + 0.1 * Math.cos(a) + 0.1 * Math.cos(2 * a)), low = Math.sin(a) < -0.7 ? 1 - 0.18 * (-Math.sin(a) - 0.7) : 1, r = R * u * low;
      const rim = face ? 0.055 * Math.exp(-(((u - 0.86) / 0.13) ** 2)) - 0.055 * (1 - u) ** 0.7 + 0.03 * Math.exp(-((Math.hypot(u * Math.cos(a) + 0.05, u * Math.sin(a) - 0.12) - 0.42) ** 2) / 0.012) * (1 - u) : -0.07 * (1 - u * u);
      const out = 0.665 + r * Math.cos(a) * 0.82, y = 0.055 + r * Math.sin(a) * 1.12, z = -0.1 + r * Math.cos(a) * 0.5 - rim + (u > 0.98 ? 0.012 : 0), v = at(out, y, z);
      pos.push(v.x, v.y, v.z); col.setHex(face ? lerpHex(0x5d2f2f, 0xb98071, span(u, 0.35, 0.95)) : lerpHex(COAT, 0x7c4c44, u)); rgb.push(col.r, col.g, col.b);
    }
    for (let m = 0; m < M; m++) for (let i = 0; i < N; i++) { const a = start + m * N + i, b = start + m * N + ((i + 1) % N), d = a + N, e = b + N, q = (face === 1) !== (k > 0); if (q) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); }
  }
}

/** Lông: viền ngắn ôm mặt trái tim nằm rạp ra sau, tóc mai mỏng dọc hàm, bờm dày từ đỉnh và gáy bay ngược ra lưng. */
function mane(h: Carve, j: Carve, cheek: Carve, p: (x: number, y: number, z: number, r: number, d?: number) => Knot) {
  for (const k of [-1, 1]) {
    const s = (x: number, y: number, z: number, r: number, d = r) => p(k * x, y, z, r, d);
    // Viền trán và thái dương, lọn ngắn áp sát sọ.
    for (let i = 0; i < 9; i++) {
      const u = i / 8, x = mix(0.03, 0.49, u), y = mix(0.37, 0.24, u * u) + 0.05 * Math.sin(u * 3.1), z = mix(-0.76, -0.46, u * u), a = 0.1 * rnd(i, k, 3);
      h.sweep(hair[i % 3], [s(x * 0.9, y - 0.01, z, 0.016, 0.012), s(x + 0.07, y + 0.045, z + 0.02 + 0.05 * u, 0.034, 0.026), s(x + 0.17 - 0.06 * u, y + 0.06 + a * 0.4, z + 0.13 + 0.05 * u, 0.03, 0.022), s(x + 0.27 - 0.12 * u, y + 0.07 + a, z + 0.34, 0.003)], [1, 0, 0], 6, 2);
    }
    // Tóc mai: mỏng, rạp theo quai hàm, vuốt ra sau dưới tai.
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
      const u = i / 7, y = mix(0.16, -0.42, u), x = mix(0.47, 0.36, u) + 0.045 * r, z = mix(-0.55, -0.44, u) + 0.13 * r, a = rnd(i, r, k + 5), L = 0.46 + 0.22 * a + 0.12 * r;
      (i > 2 ? cheek : h).sweep(hair[(i + r) % 3], [s(x - 0.03, y, z, 0.02, 0.014), s(x + 0.03, y - 0.03, z + L * 0.35, 0.046, 0.026), s(x + 0.065, y - 0.09 - 0.05 * u, z + L * 0.7, 0.034, 0.02), s(x + 0.07 + 0.09 * a, y - 0.13 - 0.12 * u - 0.05 * a, z + L, 0.002)], [0, 1, 0], 6, 2);
    }
    // Bờm sau tai: mọc sau vành tai nên mặt vẫn hở, vuốt ra lưng rồi hất ngọn như gặp gió.
    for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) {
      const u = i / 10, a = rnd(i, r, k + 9), q = rnd(i, r, k + 21), y = mix(0.46, -0.42, u), x = 0.45 + 0.1 * Math.sin(u * 3) - 0.08 * r, z = 0.1 + 0.16 * r, L = 1.05 + 0.6 * a + 0.12 * r, d = mix(-0.16, 0.4, u) + 0.14 * q, w = 0.72 + 0.4 * q, o = 0.1 + 0.2 * a;
      h.sweep(hair[(i * 2 + r) % 3], [s(x - 0.1, y, z - 0.1, 0.06 * w, 0.045 * w), s(x + 0.07, y - d * 0.12, z + L * 0.18, 0.092 * w, 0.05 * w), s(x + 0.16 + o * 0.5, y - d * 0.5, z + L * 0.45, 0.076 * w, 0.04 * w), s(x + 0.17 + o * 0.8, y - d * 0.98, z + L * 0.75, 0.042 * w, 0.024 * w), s(x + 0.26 + o * 1.3, y - d * 0.8 + 0.1 * a, z + L * 1.02, 0.002)], [0, 1, 0], 7, 3, 0.1);
    }
  }
  // Đỉnh và gáy: ba lớp chồng, đổ ra lưng.
  for (let r = 0; r < 3; r++) for (let i = -6; i <= 6; i++) {
    const a = i * 0.17 + (r % 2) * 0.09, q = rnd(i + 9, r, 2), w = 0.75 + 0.4 * rnd(i + 9, r, 7), x = Math.sin(a) * 0.46, y = 0.55 - 0.17 * r - 0.12 * Math.abs(a), z = 0.02 + 0.2 * r, L = 1.2 + 0.6 * q;
    h.sweep(hair[(i + 6 + r) % 3], [p(x * 0.8, y - 0.06, z - 0.14, 0.07 * w, 0.045 * w), p(x * 1.1, y + 0.07, z + L * 0.2, 0.105 * w, 0.058 * w), p(x * 1.38, y - 0.08, z + L * 0.5, 0.085 * w, 0.046 * w), p(x * 1.55, y - 0.2, z + L * 0.78, 0.048 * w, 0.028 * w), p(x * 1.9, y - 0.12 + 0.2 * q, z + L * 1.05, 0.002)], [1, 0, 0], 7, 3, 0.1);
  }
  // Túm lông ngắn dưới cằm.
  for (let i = -3; i <= 3; i++) j.sweep(hair[(i + 3) % 3], [p(i * 0.045, -0.57, -0.74, 0.025), p(i * 0.055, -0.67, -0.76, 0.04, 0.03), p(i * 0.05, -0.8 + Math.abs(i) * 0.025, -0.7, 0.026), p(i * 0.04, -0.94 + Math.abs(i) * 0.05, -0.58, 0.002)], [1, 0, 0], 6, 2);
}

/** Kim cô vàng chạm: vòng ôm trán, cánh nhọn thấp, viên đỏ; ba đôi cánh sau bung khi đủ sáu tay. */
function crown(gold: Clay, pt: (x: number, y: number, z: number) => XYZ) {
  const cr = gold.on('head'), y0 = 5.62 + 0.44, cz = -0.8;
  cr.cuff(new Hull([[0, y0, cz, 0.505, 0.56], [0, y0 + 0.17, cz + 0.02, 0.47, 0.53]], [0, 0, -1]), 0, 1, 0.012, BRONZE, EDGE, { n: 24, rimR: 0.026 });
  for (let i = -6; i <= 6; i++) {
    const fan = Math.abs(i) > 3, a = fan ? Math.sign(i) * (0.58 + 0.31 * (Math.abs(i) - 4)) : i * 0.42;
    const L = fan ? 1.42 - 0.21 * (Math.abs(i) - 4) : 0.6 - Math.abs(i) * 0.1;
    const blade = gold.on(fan ? 'plume' : 'head'), base = fan ? 0.423 : 0.53;
    const point = (u: number, v: number) => {
      const w = (u - 0.5) * 2 * (0.01 + (0.15 + 0.1 * Number(fan)) * Math.sin((0.17 + v * 0.83) * Math.PI));
      const r = base + v * v * (fan ? 0.875 : 0.12) + (1 - Math.abs(u * 2 - 1)) * 0.05;
      return new THREE.Vector3(Math.sin(a) * r + Math.cos(a) * w, (fan ? 6.16 : y0 + 0.1) + L * v, cz + 0.02 - Math.cos(a) * r + Math.sin(a) * w + (fan ? 0.73 : 0.2) * v * v);
    };
    blade.patch(point, 4, 5, (u, v) => (fan ? (u < 0.5 ? BRONZE : STEEL) : v > 0.45 ? GOLD : 0x9a6428), { inside: [0, 6, -0.71], rim: fan ? GOLD : EDGE, rimR: 0.019, t: 0.031, back: BRONZE });
    blade.wire(Array.from({ length: 6 }, (_, q) => point(0.5, q / 5).add(new THREE.Vector3(Math.sin(a) * 0.038, 0, -Math.cos(a) * 0.038))), 0.019, EDGE, 5);
  }
  cr.put(new THREE.OctahedronGeometry(0.17), EDGE, [0, y0 + 0.13, cz - 0.61], [0, 0, 0], [0.72, 1.25, 0.37]);
  cr.put(new THREE.OctahedronGeometry(0.126), 0xe63814, [0, y0 + 0.135, cz - 0.645], [0, 0, 0], [0.66, 1.24, 0.46]);
  void pt;
}

/** Đôi lông trĩ khoanh đỏ trắng cắm sau kim cô, mỗi chiếc bốn khớp để đong đưa. */
export function plumes(skin: Clay, gold: Clay) {
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    const f = skin.chain([0, 1, 2, 3].map((i) => 'fea' + n + i), 0.25);
    const feather: Knot[] = [[0.2, 6.06, -0.8, 0.063], [0.3, 6.62, -0.65, 0.074], [0.53, 7.11, -0.3, 0.072],
      [0.89, 7.46, 0.12, 0.064], [1.29, 7.58, 0.62, 0.052], [1.61, 7.315, 1.16, 0.041],
      [1.79, 6.81, 1.62, 0.032], [2.09, 6.59, 2.09, 0.01]].map(([x, y, z, r]) => [k * x, y, z, r, r * 0.62]);
    f.sweep((t) => (Math.floor(t * 26) % 2 ? 0xffe3a3 : 0xc13813), feather, [1, 0, 0], 7, 6);
    gold.on('head').cyl(GOLD, 0.108, 0.081, 0.49, [k * 0.274, 6.414, -0.696], [k * 0.25, 1, 0.36], 10);
  }
}
