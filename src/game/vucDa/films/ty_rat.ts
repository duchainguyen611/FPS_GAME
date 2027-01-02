import * as THREE from 'three';
import type { Brush, V3 } from '../art/kit';
import { C, crawl, face, HOLE, M, mark, seal, stand, WALL } from '../bosses/ty_rat_phim';
import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/** Ngọc lục dưới mộ; đá vách vàng đất; đất sân; lá khô. */
const HOT = 0x9dffd0, JADE = 0x16b07c, INK = 0x040806, ROCK = [0x5a4a22, 0x463a1e, 0x6a582c, 0x3a3222], DIRT = [0x57503f, 0x6a5a3c, 0x443c2e], LEAF = [0x6a5a34, 0x4e4630, 0x7c6a3a, 0x3e3a2c], BLACK = 0x070605;
/** Giây thật kể từ phần `c` của câu nói; cảnh hiện tên vẫn chạy tiếp để vết gạch còn nằm đó. */
const since = (r: Reel, c: number) => (r.say >= 0 ? (r.say - c) * r.secs : r.i >= M.hush - 0.01 ? (1 - c) * r.secs + r.i - M.hush : -1);
const Y = new THREE.Vector3(0, 1, 0), lie = (a: number) => WALL.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y, a)), up = (r: Reel, y: number, h: number, off = 0) => r.yard(...face(y, h, off)), L = Math.hypot(1, 0.304);

/** Ngả mảnh đá nhọn nằm dọc mặt vách. */ const TIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
/** Khe nứt toả từ miệng lỗ: từng khúc nằm trên mặt vách, `at` giờ phim nó nứt ra. */
const CRACKS: { y: number; h: number; len: number; w: number; at: number; q: THREE.Quaternion }[] = [];
for (let n = 0; n < 7; n++) {
  let a = (n / 7) * Math.PI * 2 + 0.5 * rnd(n, 1), y = HOLE.y, d = 0;
  for (let j = 0; j < 4; j++) { const len = 0.75 + 0.55 * rnd(n, 10 + j); a += (rnd(n, 20 + j) - 0.5) * 1.1; const dy = Math.sin(a) * len, dd = Math.cos(a) * len; if (HOLE.h - (d + dd) / L > 12.6) break; CRACKS.push({ y, h: HOLE.h - d / L, len: len * 1.2, w: 0.34 - j * 0.06, at: [-3.5, -2.7, M.paw, M.paw2][j] + 0.5 * rnd(n, 30 + j) * (j < 2 ? 1 : 0.3), q: lie(Math.atan2(-dy, dd)).multiply(TIP) }); y += dy; d += dd; }
}
/** Đá vỡ quanh miệng lỗ. */
const RIM = Array.from({ length: 18 }, (_, n) => { const a = (n / 18) * Math.PI * 2 + 0.2 * rnd(n, 41), R = HOLE.r * (0.94 + 0.2 * rnd(n, 42)); return { y: HOLE.y + Math.sin(a) * R, h: HOLE.h - (Math.cos(a) * R) / L, s: 0.3 + 0.34 * rnd(n, 43), q: lie(a * 3), hex: ROCK[n % 4] }; });
/** Vuốt cắm vào vách theo từng bước bò: giờ phim, chỗ, hướng. */
const BITES = [...Array.from({ length: 4 }, (_, n) => M.go + 0.06 + n * 0.08), ...Array.from({ length: 7 }, (_, n) => M.dash + 0.06 + n * 0.076)].map((at, n) => { const s = crawl.spot(at), e = n % 2 ? 1 : -1; return { at, y: s.y + e * 1.45 - 0.9, h: s.h - 1.3, q: lie(0.35 + 0.2 * e).multiply(TIP) }; });
const DISC = lie(0.7), PAWS = [{ at: M.paw, y: HOLE.y + 1, h: HOLE.h - 1.1 }, { at: M.paw2, y: HOLE.y - 1, h: HOLE.h - 0.95 }];

/** Mảnh bắn lên theo cung ném rồi rơi xuống nằm lại. `dir`: phần thêm theo hướng lao tới. */
const burst = (pen: Brush, at: V3, o: { n: number; hex: readonly number[]; speed: number; up: number; size: number; life: number; area: number; dir?: V3; floor?: number; grav?: number }) => { const p = { x: at.x, y: at.y, z: at.z }, fl = o.floor ?? 0.06; pen.play(o.life, (age) => {
  for (let j = 0; j < (pen.calm ? o.n / 2 : o.n); j++) {
    const a = j * 2.4, q = rnd(j, 21), v = o.speed * (0.4 + 0.8 * q), c = Math.cos(a), s = Math.sin(a), vy = o.up * (0.4 + 0.8 * rnd(j, 22)), g = o.grav ?? 9, y0 = p.y + o.area * 0.6 * (rnd(j, 24) - 0.5), fall = (vy + Math.sqrt(vy * vy + 4 * g * Math.max(0, y0 - fl))) / (2 * g), w = Math.min(age, fall), k = o.size * (0.45 + 0.95 * rnd(j, 23)) * (1 - span(age, o.life * 0.8, o.life)), d = o.dir, m = 0.5 + rnd(j, 25);
    pen.solid('rock', { x: p.x + c * (o.area * q * 0.4 + v * w) + (d?.x ?? 0) * m * w, y: Math.max(fl, y0 + vy * w - g * w * w), z: p.z + s * (o.area * q * 0.4 + v * w) + (d?.z ?? 0) * m * w, s: [k, k * 0.8, k * 1.3], rx: w * (5 + 6 * q) + j, ry: j + w * 3, rz: w * 4 * (q - 0.5), hex: o.hex[j % o.hex.length], tone: 0.75 + 0.5 * q });
  }
}); };
/** Lá khô lăn theo gió là là mặt sân. */
function leaves(pen: Brush, r: Reel) {
  const t = r.t, n = pen.calm ? 18 : 38;
  for (let j = 0; j < n; j++) { const v = 1.6 + 2.2 * rnd(j, 1), x = (rnd(j, 2) * 46 + v * t) % 46, hop = Math.abs(Math.sin(t * (1.5 + rnd(j, 6)) + j)), p = r.yard(49 - x, 8 + rnd(j, 5) * 34 + Math.sin(t * 0.8 + j * 2), 0.1 + (j % 3 ? 0.5 : 2.6) * hop * hop), e = Math.min(1, x, 46 - x); pen.solid('leaf', { ...p, s: (0.26 + 0.2 * rnd(j, 7)) * clamp(e, 0.01), rx: t * (2 + 3 * rnd(j, 8)) + j, ry: t * 1.1 + j, rz: 0.9 * Math.sin(t * 2.7 + j), hex: LEAF[j % 4], tone: 0.8 + 0.5 * rnd(j, 9) }); }
}
/** Vách đá: khe nứt lan, bụi và sỏi rỉ xuống, hai tay đâm ra, rồi cả mảng vỡ thành lỗ. */
function cliff(pen: Brush, r: Reel) {
  const { i } = r, open = span(i, M.burst - 0.03, M.burst + 0.07), heat = i < M.burst ? 0.35 * span(i, -3.2, -2) + 0.5 * span(i, M.paw, M.burst) * (0.7 + 0.3 * Math.sin(i * 23)) : 0.9 * Math.exp(-(i - M.burst) * 0.9);
  for (const c of CRACKS) { const k = span(i, c.at, c.at + 0.14); if (k > 0) pen.solid('blade', { ...up(r, c.y, c.h, 0.03), s: [c.w * (0.5 + 0.5 * k) * (1 + 0.5 * open), c.len * k, 0.5], q: c.q, hex: BLACK }); }
  if (open > 0) { const R = HOLE.r * open; pen.solid('rock', { ...up(r, HOLE.y, HOLE.h, 0.02), s: [R * 0.92, 0.12, R], q: DISC, hex: 0x020302, glow: 0x04140e, heat: 0.4 }); for (const c of RIM) pen.solid('rock', { ...up(r, c.y, c.h, 0.04), s: [c.s * open, c.s * 0.6, c.s * 1.3 * open], q: c.q, hex: c.hex, glow: JADE, heat: 0.5 * Math.max(0, heat - 0.25) }); }
  else for (const [n, c] of PAWS.entries()) { const k = span(i, c.at - 0.02, c.at + 0.05) * (1 + 0.35 * span(i, c.at + 0.1, M.burst)); if (k > 0) { pen.solid('rock', { ...up(r, c.y, c.h, 0.02), s: [0.62 * k, 0.1, 0.7 * k], q: DISC, hex: 0x020302 }); for (let j = 0; j < 6; j++) { const a = j * 1.05 + n; pen.solid('rock', { ...up(r, c.y + Math.sin(a) * 0.66 * k, c.h + Math.cos(a) * 0.72 * k, 0.03), s: [0.24, 0.16, 0.3], q: c ? RIM[(j * 3 + n) % 18].q : DISC, hex: ROCK[j % 4] }); } } }
  // Sỏi lăn dọc vách theo từng nhịp cào bên trong
  if (i < M.cling) for (let j = 0; j < 22; j++) { const T = 0.9 + 0.3 * rnd(j, 51), u = (i + 4 + rnd(j, 52) * 3) % (T + 0.5), on = span(i, -3.9 + 1.4 * rnd(j, 53), -3.6 + 1.4 * rnd(j, 53)); if (u < T && on > 0) { const h = HOLE.h - 0.6 - 9.4 * (u / T) ** 2, p = up(r, HOLE.y + 2.6 * (rnd(j, 54) - 0.5), h, 0.12 + 0.35 * Math.abs(Math.sin(u * 9 + j))); pen.solid('rock', { ...p, s: (0.07 + 0.13 * rnd(j, 55)) * on, rx: u * 14 + j, ry: j, hex: ROCK[j % 4] }); } }
  for (let n = i < M.burst ? pen.often(9 + 16 * span(i, M.paw - 0.1, M.burst)) : 0; n > 0; n--) { const p = up(r, HOLE.y + 2.2 * (Math.random() - 0.5), HOLE.h - Math.random() * 1.2, 0.25); pen.smoke('dust', p.x, p.y, p.z, 1, 0.5, 0.85, 1.5, { x: -0.3, y: -2.4, z: 0 }); }
  for (const c of BITES) if (i > c.at) for (let j = -1; j <= 1; j++) pen.solid('blade', { ...up(r, c.y + j * 0.24, c.h - (j ? 0 : 0.1), 0.02), s: [0.2, 0.85, 0.3], q: c.q, hex: BLACK });
}
/** Bốn bàn chân cày lúc trượt xoay: nối từng khúc theo đúng chỗ bàn chân. */
const FEET = [[-1.85, -2.5], [1.85, -2.5], [-1.65, 1.2], [1.65, 1.2]] as const, STEPS = 12, FP = new THREE.Vector3(), FQ = new THREE.Quaternion();
const TRACK = FEET.map(([x, z]) => Array.from({ length: STEPS + 1 }, (_, j) => { stand(mix(M.fall + 0.03, M.stop - 0.06, j / STEPS), FP, FQ); const e = new THREE.Euler().setFromQuaternion(FQ, 'YXZ').y; return { x: FP.x + Math.cos(e) * x + Math.sin(e) * z, z: FP.z - Math.sin(e) * x + Math.cos(e) * z }; }));
function furrows(pen: Brush, r: Reel) {
  if (r.i < M.fall) return; const u = clamp((r.i - M.fall - 0.03) / (M.stop - M.fall - 0.09)) * STEPS;
  for (const [n, l] of TRACK.entries()) for (let j = 1; j <= STEPS && j - 1 < u; j++) { const a = l[j - 1], c = l[j], dx = c.x - a.x, dz = c.z - a.z, len = Math.hypot(dx, dz), x = r.x + a.x - dx * 0.12, z = r.z + a.z - dz * 0.12; if (len > 0.04) pen.decal('claw', { x, y: r.floor(x, z) + 0.02, z, yaw: Math.atan2(-dx, -dz), r: n < 2 ? 0.58 : 0.42, len: len * 1.3, grow: 1.3 * clamp(u - j + 1), k: 0.9, hot: 0x2a2418, body: 0x0c0a07, heat: 0.15, n: 4, seed: n * 9 + 2 }); }
}

export const film: BossFilm = {
  scene: {
    follow: true, title: 6.1, open: 4, slow: [[3.06, 3.5, 0.3]], beats: [],
    shots: [
      { at: -4, yard: true, from: [19, 13.5, 2.9], to: [22.5, 15, 2.3], look: [45, 32, 4], lookTo: [49, 31, 6.4], fov: [54, 42] },
      { at: -2.35, yard: true, from: [42.3, 26.4, 1.2], to: [42.9, 26.8, 1.3], look: [54.8, 31.4, 10.5], lookTo: [54.8, 31.5, 10.7], fov: [22, 18] },
      { at: -1, yard: true, from: [46.4, 26.6, 0.9], to: [46.9, 26.9, 1.1], look: [52.4, 31.4, 11.3], lookTo: [52.8, 31.2, 9.3], fov: [54, 48] },
      { at: -0.27, yard: true, track: true, from: [47.2, 37, 2.6], to: [46.8, 35.8, 1.2], look: [-1, 0, 0.4], lookTo: [-1, 0, -0.3], fov: [54, 57] },
      { at: 0.94, yard: true, track: true, from: [38.9, 26.6, 0.6], to: [38.5, 26.5, 0.7], look: [-1, 0, 1], lookTo: [-1, 0, 1.5], fov: [44, 62] },
      { at: 1.28, yard: true, from: [17.4, 24, 0.8], to: [19.4, 23.6, 0.6], look: [44, 26, 2], lookTo: [29, 22.9, 1.6], fov: [19, 40] },
      { at: 2.76, yard: true, track: true, from: [21.8, 37.4, 0.5], to: [22.2, 38, 0.6], look: [0, 0, 2.7], lookTo: [0, 0.4, 3.1], fov: [26, 52], roll: [-0.05, 0.07] },
      { at: 3.58, yard: true, track: true, from: [18.6, 27.4, 1], to: [21.6, 25.4, 2.9], look: [0, 0, 1.9], lookTo: [0, 0, 1.3], fov: [52, 46] },
      { at: 4.32, yard: true, from: [28.8, 26.6, 0.6], to: [27.8, 27, 1], look: [26.2, 34, 1.7], lookTo: [26, 34, 2.4], fov: [44, 42] },
      { at: M.hush, yard: true, from: [30, 26.4, 0.7], to: [28.8, 25.6, 1.3], look: [26, 32.6, 1.5], lookTo: [26, 32.8, 1.8], fov: [46, 42] },
    ],
  },
  stood: M.stood, calm: [M.stood, 5.7],
  cues: [[-3.9, 'm'], [-2.95, 'k', 0.4, 1.15], [M.paw - 0.02, 'k', 0.85, 1.05], [M.paw2 - 0.02, 'k', 0.95, 0.95], [M.burst - 0.02, 'd', 1, 1.1], [-0.84, 'r', 1], [-0.18, 's', 0.65, 1.08], [0.02, 's', 0.65, 1], [0.41, 's', 0.75, 1.05], [0.57, 's', 0.8, 1.1], [0.76, 's', 0.85, 1], [M.kick - 0.02, 'v', 0.9, 1.05], [M.land - 0.01, 'd', 0.7, 1.15], [1.4, 's', 0.8, 1], [1.56, 's', 0.7, 1.1], [1.75, 's', 0.85, 0.96], [1.92, 's', 0.75, 1.06], [2.15, 's', 0.9, 0.98], [2.3, 's', 0.8, 1.1], [2.5, 's', 0.95, 0.95], [2.66, 's', 0.8, 1.06], [2.82, 's', 1, 0.92], [M.jump - 0.03, 'v', 1.1, 0.9], [M.fall - 0.02, 'd', 1.1, 0.95], [3.78, 'k', 0.8, 0.9], [4.6, 'r', 0.45, 1.15]],
  say: [[C.rear + 0.01, 't', 0.9], [C.jab[0] - 0.02, 's', 0.9, 1.15], [C.jab[1] - 0.02, 's', 0.9, 1.18], [C.jab[2] - 0.02, 's', 1, 1.1], [0.43, 's', 1, 0.85], [0.72, 'v', 0.6, 0.95], [C.seal - 0.01, 'u', 1.3]],
  hits: [...C.mark, C.seal],
  talk: { cuts: [
    { at: 0, from: 0.66, to: 0.46, far: [3, 3], up: [0.08, 0.16], aim: 0.8, fov: [47, 46], side: -1 },
    { at: 0.412, from: 0.28, to: 0.04, far: [2.55, 2.35], up: [0.8, 0.95], aim: 0.2, fov: [48, 46], side: 1 },
    { at: 0.715, from: 0.56, to: 0.34, far: [3.05, 2.5], up: [0.07, 0.24], aim: 0.84, fov: [50, 45], side: -1 },
  ], size: 4.7, top: 0.2 },
  draw(pen, r) {
    const { i } = r, root = r.view.root.position; leaves(pen, r); cliff(pen, r); furrows(pen, r);
    if (i < M.stood && pen.often(10)) { const p = r.yard(8 + 40 * Math.random(), 10 + 32 * Math.random(), 0.3); pen.smoke('dust', p.x, p.y, p.z, 1, 0.8, 1.8, 2.2, { x: -2, y: 0.15, z: 0 }); }
    for (const c of PAWS) if (r.at(c.at)) { const p = up(r, c.y, c.h, 0.3); r.shake(0.35, p); burst(pen, p, { n: 14, hex: ROCK, speed: 1.6, up: 1.5, size: 0.17, life: 1.9, area: 0.8, dir: { x: -2.6, y: 0, z: 0 }, floor: 0.1 }); pen.smoke('dust', p.x, p.y, p.z, 7, 2.2, 1, 1); }
    // Cả mảng vách nổ tung
    if (r.at(M.burst)) { const p = up(r, HOLE.y, HOLE.h, 0.6); r.shake(1.1, p); burst(pen, p, { n: 30, hex: ROCK, speed: 2.2, up: 2.4, size: 0.36, life: 1.9, area: 3, dir: { x: -1.5, y: 0, z: 0 }, floor: 0.2 }); burst(pen, p, { n: 34, hex: ROCK, speed: 3, up: 3.5, size: 0.17, life: 1.8, area: 3, dir: { x: -2.4, y: 0, z: 0 }, floor: 0.08 }); pen.smoke('dust', p.x - 0.5, p.y, p.z, 30, 6, 2.2, 1.5); pen.sparks(p.x, p.y, p.z, { n: 26, speed: 11, spread: 0.6, dir: { x: -1, y: 0.1, z: 0 }, hex: HOT, life: 0.6, trail: 0.07 }); }
    if (i > M.burst && i < M.burst + 1 && pen.often(20)) { const p = up(r, HOLE.y + 3 * (Math.random() - 0.5), HOLE.h - 1.8, 0.4); pen.smoke('dust', p.x, p.y, p.z, 1, 1, 1.3, 1.2, { x: -0.5, y: -3, z: 0 }); }
    // Móng cắm vách: đá vụn rơi theo từng bước
    for (const c of BITES) if (r.at(c.at)) { const p = up(r, c.y, c.h, 0.25); burst(pen, p, { n: 7, hex: ROCK, speed: 1.6, up: 1, size: 0.2, life: 1.3, area: 0.7, dir: { x: -1.6, y: 0, z: 0 }, floor: 0.08 }); pen.smoke('dust', p.x, p.y, p.z, 2, 1.4, 0.9, 0.8); pen.sparks(p.x, p.y, p.z, { n: 5, speed: 6, spread: 0.8, dir: { x: -1, y: 0.4, z: 0 }, hex: 0xffd9a0, life: 0.3, trail: 0.05 }); }
    if (r.at(M.kick)) { const s = crawl.spot(M.kick), p = up(r, s.y + 0.6, s.h + 1, 0.3); r.shake(0.7, p); burst(pen, p, { n: 20, hex: ROCK, speed: 3, up: 2.4, size: 0.24, life: 1.5, area: 1.6, dir: { x: -3, y: 0, z: 0 }, floor: 0.12 }); pen.smoke('dust', p.x - 0.4, p.y, p.z, 16, 5, 1.7, 1); }
    if (r.at(M.land)) { r.shake(0.8, root); pen.smoke('dust', root.x - 1.6, 0.3, root.z, 20, 6, 1.6, 0.9); burst(pen, { x: root.x - 1.8, y: 0.1, z: root.z }, { n: 12, hex: DIRT, speed: 4, up: 6, size: 0.32, life: 1, area: 1.4, dir: { x: -5, y: 0, z: 0 } }); }
    // Chạy: bụi dưới chân, mỗi lần cắt ngoặt thì đất văng ngược ra
    if (i > M.land && i < M.jump) { for (let n = pen.often(46); n > 0; n--) { const f = r.joint(n % 2 ? 'foL' : 'foR'); pen.smoke('dust', f.x, 0.25, f.z, 1, 1.6, 1.1, 0.8); } for (const [n, c] of [M.cut1, M.cut2, 2.82].entries()) if (r.at(c)) { const f = r.joint(n === 1 ? 'foR' : 'foL'), z = n === 1 ? -7 : 7; r.shake(0.4, root); burst(pen, { x: f.x, y: 0.1, z: f.z }, { n: 14, hex: DIRT, speed: 2, up: 6, size: 0.3, life: 1, area: 0.8, dir: { x: -3, y: 0, z } }); pen.smoke('dust', f.x, 0.3, f.z, 12, 4.5, 1.5, 0.9, { x: -2, y: 1, z: z * 0.5 }); } }
    if (r.at(M.jump)) { burst(pen, { x: root.x, y: 0.1, z: root.z + 1.4 }, { n: 16, hex: DIRT, speed: 3, up: 5, size: 0.34, life: 1.1, area: 1.3, dir: { x: 1, y: 0, z: 4 } }); pen.smoke('dust', root.x, 0.3, root.z + 1, 16, 5, 1.7, 1); }
    const leap = bump(i, M.jump + 0.06, M.jump + 0.2, M.fall - 0.16, M.fall - 0.04); if (leap > 0) for (const n of ['fiL', 'fiR']) for (let j = 0; j < 4; j++) { const p = r.joint(n, (j - 1.5) * 0.2, 0, -0.42); pen.sprite('glow', p.x, p.y, p.z, { size: 0.15, k: 0.5 * leap, hot: 0xfff0d0, body: 0xb08040, seed: j }); }
    // Chạm đất, trượt xoay
    if (r.at(M.fall)) { r.shake(1.1, root); pen.smoke('dust', root.x, 0.3, root.z - 1.6, 28, 6, 1.9, 1.1); burst(pen, { x: root.x, y: 0.1, z: root.z - 1.8 }, { n: 18, hex: DIRT, speed: 4.5, up: 7, size: 0.38, life: 1.2, area: 1.6, dir: { x: -1, y: 0, z: -5 } }); }
    const skid = bump(i, M.fall, M.fall + 0.04, M.stop - 0.2, M.stop - 0.02); if (skid > 0) for (const n of ['fiL', 'fiR', 'foL', 'foR']) { const p = r.joint(n), hand = n[1] === 'i' && n[0] === 'f'; for (let q = pen.often(50 * skid); q > 0; q--) pen.smoke('dust', p.x, 0.25, p.z, 1, 3, 1.4, 0.9, { x: 0, y: 1.3, z: -2 }); if (hand) pen.sparks(p.x, 0.14, p.z, { n: Math.ceil(4 * skid), speed: 8, spread: 0.6, dir: { x: 0, y: 0.6, z: -1 }, hex: 0xffc27a, life: 0.4, floor: 0.02, trail: 0.06 }); }
    // ── Lúc nói ──
    const stamp = since(r, C.seal), flare = stamp >= 0 ? 2.6 * Math.exp(-stamp * 1.1) : 0;
    for (const [n, c] of C.jab.entries()) if (r.on(c)) { const p = r.joint('fiR', 0, 0, -0.4); r.shake(0.22, p); pen.sparks(p.x, p.y, p.z, { n: 7, speed: 7, spread: 0.35, dir: { x: 0.35 * (1 - n), y: 0, z: 1 }, hex: HOT, life: 0.3, trail: 0.06 }); }
    if (r.on(0.438)) for (const n of ['haL', 'haR']) { const p = r.joint(n); pen.smoke('dust', p.x, 0.25, p.z, 8, 3.5, 1.3, 0.8); }
    for (const [n, c] of C.mark.entries()) {
      const age = since(r, c); if (age < 0) continue; const l = mark(n), a = r.near(l.x0, l.y0, 0), e = r.near(l.x1, l.y1, 0), dx = e.x - a.x, dz = e.z - a.z, len = Math.hypot(dx, dz), k = clamp(age / 0.13), x = a.x - dx * 0.06, z = a.z - dz * 0.06;
      pen.decal('claw', { x, y: r.floor(a.x, a.z) + 0.03, z, yaw: Math.atan2(-dx, -dz), r: 0.4, len: len * 1.15, grow: k * 1.25, k: 1, hot: HOT, body: INK, heat: 0.6 + 1.5 * Math.exp(-age * 2.6) + 0.6 * flare, n: 4, seed: 11 + n * 7 });
      if (k < 1) { const p = r.joint(n % 2 ? 'fiR' : 'fiL', 0, 0, -0.35); pen.sparks(p.x, 0.12, p.z, { n: 9, speed: 10, spread: 0.45, dir: { x: dx / len, y: 0.55, z: dz / len + 0.3 }, hex: n % 2 ? 0x7dffc8 : 0xffd9a0, life: 0.5, floor: 0.02, trail: 0.08 }); if (pen.often(40)) pen.smoke('dust', p.x, 0.2, p.z, 1, 2.4, 1, 0.7); }
      if (r.on(c)) burst(pen, { x: a.x, y: 0.1, z: a.z }, { n: 9, hex: DIRT, speed: 2, up: 4.5, size: 0.17, life: 0.9, area: 0.6, dir: { x: dx * 1.4, y: 0, z: dz * 1.4 } });
    }
    if (stamp >= 0) {
      const p = r.near(seal.x, seal.y, 0); p.y = r.floor(p.x, p.z) + 0.02; pen.decal('crack', { ...p, r: mix(1.4, 4.6, 1 - (1 - clamp(stamp / 0.16)) ** 2), k: 1, hot: HOT, body: INK, heat: 0.5 + 2.4 * Math.exp(-stamp * 1.3), seed: 8 });
      if (r.on(C.seal)) {
        r.shake(1.2, p); for (let j = 0; j < 12; j++) { const a = (j / 12) * Math.PI * 2; pen.smoke('dust', p.x + Math.sin(a) * 1.4, 0.3, p.z + Math.cos(a) * 1.4, 2, 1.5, 1.4, 1, { x: Math.sin(a) * 6, y: 0.8, z: Math.cos(a) * 6 }); } burst(pen, { ...p, y: 0.1 }, { n: 30, hex: DIRT, speed: 6.5, up: 4, size: 0.2, life: 1.2, area: 2.4 });
        pen.sparks(p.x, 0.3, p.z, { n: 46, speed: 9, spread: 0.75, hex: 0x7dffc8, life: 1.3, grav: 4, area: 1.4, floor: 0.02, trail: 0.06 }); pen.sparks(p.x, 0.3, p.z, { n: 30, speed: 7, spread: 0.7, hex: 0xffa04a, life: 1.5, grav: 2.5, area: 1.8, floor: 0.02 });
      }
      for (let n = pen.often(22 * (1 - span(stamp, 0.6, 2.2))); n > 0; n--) pen.sparks(p.x, 0.15, p.z, { n: 1, speed: 2.2, spread: 0.4, hex: Math.random() < 0.6 ? 0x7dffc8 : 0xffa04a, life: 1.5, grav: -0.8, area: 3, trail: 0.03 });
    }
  },
};
