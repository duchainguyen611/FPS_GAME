import * as THREE from 'three';
import type { Brush, V3 } from '../art/kit';
import { C, M } from '../bosses/mao_phim';
import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/** Ánh trăng bạc ngả tím, đêm, cánh sen trong hai hồ, đá xanh xám của sân. */
const HOT = 0xe4dcff, VIOLET = 0x7a50f0, SILVER = 0xcfd2f4, NIGHT = 0x080414, HALF = Math.PI / 2, PETAL = [0xe8d4f4, 0xc79af0, 0xf4ecff], STONE = [0x5c5870, 0x77738c, 0x454158];
/** Giây thật kể từ phần `c` của câu nói; cảnh hiện tên vẫn chạy tiếp để rãnh rạch còn nằm đó. */
const since = (r: Reel, c: number) => (r.say >= 0 ? (r.say - c) * r.secs : r.i >= M.hush - 0.01 ? (1 - c) * r.secs + r.i - M.hush : -1);

/** Vầng trăng soi dưới hồ bên phải (toạ độ sân): tâm, nửa bề ngang, nửa bề dài theo hướng nhìn của cảnh mở màn. */
const POND = { x: 38.5, y: 23, h: 0.5, rx: 1.35, ry: 2.5, ux: 0.447, uy: 0.894 }, BARS = 34, BELL = -3.35;
/** Trăng dưới nước vẽ bằng từng vạch sáng ngang; chuông ngân thì mặt hồ rung, rồi một bóng mèo lộn ngược lướt qua. */
function mirror(pen: Brush, r: Reel) {
  const { i } = r; if (i > -2.6) return; const t = r.t, ring = Math.max(0, i - BELL), shake = i < BELL ? 0 : Math.exp(-ring * 2.2), dark = 1.9 - 3.8 * clamp((i + 3.15) / 0.5);
  for (let n = 0; n < BARS; n++) {
    const v = ((n + 0.5) / BARS) * 2 - 1, half = POND.rx * Math.sqrt(1 - v * v), sway = 0.05 * Math.sin(t * 2.4 + n * 1.1) + 0.3 * shake * Math.sin(ring * 15 - Math.abs(v) * 7 + n * 0.4), cx = POND.x + POND.ux * v * POND.ry, cy = POND.y + POND.uy * v * POND.ry, k = 0.95 - 0.25 * Math.abs(Math.sin(n * 2.7 + t * 1.7)) - 0.25 * shake;
    // Bóng mèo: thân dài, hai tai và đuôi là những khúc vạch bị che
    const body = Math.abs(v + 0.04) < 0.2 ? 0.62 : v > 0.16 && v < 0.5 ? 0.13 : 0, head = v > -0.5 && v <= -0.1 ? 0.24 : 0;
    const bar = (a: number, b: number) => { if (b - a < 0.04) return; pen.bolt(r.yard(cx + POND.uy * (a + sway), cy - POND.ux * (a + sway), POND.h), r.yard(cx + POND.uy * (b + sway), cy - POND.ux * (b + sway), POND.h), { w: 0.15, beam: true, k: k * 0.62, seed: n, hot: HOT, body: 0xa892ff }); };
    const mid = dark + (head ? -0.62 : body === 0.13 ? 0.45 : 0), wide = Math.max(body, head); if (!wide || mid + wide < -half || mid - wide > half) bar(-half, half); else { bar(-half, Math.min(half, mid - wide)); bar(Math.max(-half, mid + wide), half); }
  }
  for (let n = 0; n < 3; n++) { const age = ring - n * 0.2; if (i < BELL || age < 0 || age > 1.2) continue; const p = r.yard(POND.x, POND.y, POND.h); pen.slash('blade', { ...p, r: 0.4 + 3 * age, w: 0.16, from: 0, to: Math.PI * 2, yaw: n, head: 1.02, tail: 3, k: 0.5 * (1 - age / 1.2), seed: n, hot: HOT, body: VIOLET }); }
}

/** Sương thấp trên hai hồ và cánh sen trôi. Mèo đáp xuống thì sương bị thổi dạt ra, cánh sen tung lên. */
function air(pen: Brush, r: Reel) {
  const { i } = r, gone = span(i, M.go, M.go + 0.25) * (1 - span(i, M.stop, M.stood + 0.6)); if (pen.often(15 * (1 - gone))) { const side = Math.random() < 0.5 ? -1 : 1, p = r.yard(28 + side * (9 + 8 * Math.random()), 16.5 + 12 * Math.random(), 0.7); pen.smoke('snow', p.x, p.y, p.z, 1, 0.3, 1.6, 2.4, { x: 0.5, y: 0.02, z: 0.1 }); }
  const n = pen.calm ? 16 : 30, turn = since(r, C.spin), swirl = turn >= 0 ? bump(turn, 0, 0.3, 0.9, 2) : 0, burst = i >= M.go && i < M.stood + 1 ? bump(i, M.go, M.go + 0.16, M.pace + 0.2, M.stood + 1) : 0;
  if (i > -2.75 && i < 2.42) return;   // ống kính dài: cánh sen gần máy sẽ che mặt nó
  for (let j = 0; j < n; j++) {
    const q = rnd(j, 1), v = 0.5 + 0.6 * rnd(j, 2), x0 = (rnd(j, 3) * 34 + v * (i + 5) + Math.sin(i * 0.9 + j)) % 34 + 11, y0 = 14 + rnd(j, 4) * 25 + Math.sin(i * 0.7 + j * 2), h0 = (rnd(j, 5) * 7 + 9 - v * 0.6 * (i + 5)) % 7 + 0.2; let p = r.yard(x0, y0, h0);
    const a = j * 2.4 + (swirl ? 5.2 * (turn - 0.4 * turn * turn * 0.5) : 0), d = mix(3.6, 7, q) + 3.2 * burst, k = Math.max(swirl, burst) * (j % 3 ? 1 : 0); if (k > 0) { const o = { x: r.x + Math.sin(a) * d, y: r.y + 0.3 + (burst ? 2.4 * q : 1 + 4.4 * rnd(j, 6)), z: r.z + Math.cos(a) * d }; p = { x: mix(p.x, o.x, k), y: mix(p.y, o.y, k), z: mix(p.z, o.z, k) }; }
    pen.solid('leaf', { ...p, s: [0.34 + 0.16 * q, 0.34, 0.3 + 0.12 * q], rx: i * (1 + q) + j + 4 * swirl * turn, ry: j * 2 + i * 0.6, rz: 0.7 * Math.sin(i * 1.7 + j), hex: PETAL[j % 3], tone: 0.7 + 0.3 * q });
  }
}

// ── Vệt bạc theo đúng đường đi của chót đuôi ──
/** Chỗ chót đuôi từng khung: giây, x, y, z. */
const N = 320, past = [new Float32Array(N * 4), new Float32Array(N * 4)], mark = { n: 0, filled: 0 }, P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), W = new THREE.Vector3(), O = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), basis = new THREE.Matrix4(), turnE = new THREE.Euler(0, 0, 0, 'YXZ');
function remember(r: Reel) { if (r.was < M.walk - 1 || r.i < r.was) mark.filled = 0; mark.n = (mark.n + 1) % N; mark.filled = Math.min(N, mark.filled + 1); for (const n of [0, 1]) { const p = r.joint(n ? 'b8' : 'a8', 0, 0, 0.62), l = past[n], o = mark.n * 4; l[o] = r.t; l[o + 1] = p.x; l[o + 2] = p.y; l[o + 3] = p.z; } }
function spotAt(n: number, t: number, out: THREE.Vector3) { const l = past[n]; let o = mark.n * 4; for (let j = 0; j < mark.filled; j++) { const q = ((mark.n - j + N) % N) * 4; if (l[q] > l[o] + 1e-6) break; o = q; if (l[q] <= t) break; } return out.set(l[o + 1], l[o + 2], l[o + 3]); }
/** Cung tròn đi qua ba chỗ chót đuôi `n` đã qua, từ `len` giây trước tới giây `end`. */
function trail(pen: Brush, n: number, end: number, len: number, w: number, k: number, full = 1) { if (k <= 0.01 || mark.filled < 4) return; spotAt(n, end, P0); spotAt(n, end - len / 2, P1); spotAt(n, end - len, P2); arc(pen, n + 3, w, k, 1, full); }
/** Vệt chém đi từ P2 qua P1 tới P0. */
function arc(pen: Brush, seed: number, w: number, k: number, head: number, tail: number) {
  A.subVectors(P1, P2); B.subVectors(P0, P2); W.crossVectors(A, B); const q = W.lengthSq(); if (q < 0.02 || B.lengthSq() < 0.1) return;
  // Tâm đường tròn qua ba điểm
  O.copy(B).multiplyScalar(A.lengthSq()).sub(U.copy(A).multiplyScalar(B.lengthSq())).cross(W).divideScalar(2 * q).add(P2); const R = O.distanceTo(P2); if (R > 12) return;
  U.subVectors(P2, O).divideScalar(R); W.normalize(); X.crossVectors(W, U); Y.copy(W).negate(); Z.copy(U).negate(); turnE.setFromRotationMatrix(basis.makeBasis(X, Y, Z)); B.subVectors(P0, O); let to = Math.atan2(B.dot(X), B.dot(U)); if (to < 0) to += Math.PI * 2;
  pen.slash('blade', { x: O.x, y: O.y, z: O.z, r: R + 0.06, w, from: 0, to, pitch: turnE.x, yaw: turnE.y, roll: turnE.z, head, tail, k, seed, hot: HOT, body: VIOLET });
}

/** Mảnh văng lên theo cung ném rồi rơi. */
const chips = (pen: Brush, kind: 'rock' | 'leaf', at: V3, o: { n: number; hex: readonly number[]; speed: number; up: number; size: number; life: number; area: number; dir?: V3; floor: number }) => { const p = { x: at.x, y: at.y, z: at.z }; pen.play(o.life, (age) => {
  for (let j = 0; j < (pen.calm ? o.n / 2 : o.n); j++) {
    const a = j * 2.4, q = rnd(j, 21), v = o.speed * (0.4 + 0.8 * q), c = Math.cos(a), s = Math.sin(a), h = p.y + o.up * (0.5 + 0.7 * rnd(j, 22)) * age - 9 * age * age, k = o.size * (0.6 + 0.7 * rnd(j, 23)) * (1 - span(age, o.life * 0.75, o.life)), d = o.dir;
    pen.solid(kind, { x: p.x + c * (o.area * q + v * age) + (d?.x ?? 0) * age, y: Math.max(o.floor, h), z: p.z + s * (o.area * q + v * age) + (d?.z ?? 0) * age, s: k, rx: age * (5 + 6 * q) + j, ry: j + age * 3, rz: age * 4 * (q - 0.5), hex: o.hex[j % o.hex.length], tone: 0.75 + 0.5 * q });
  }
}); };
/** Rãnh lưỡi liềm trên mặt sân, toạ độ trước mặt boss; `e`: 1 từ bên phải nó sang trái, −1 ngược lại; `u` 0…1. */
const groove = (e: number, u: number) => ({ x: e * (4.3 - 8.6 * u), y: 2.5 + 5.6 * u + 1.3 * Math.sin(Math.PI * u) }), SEG = 9;

export const film: BossFilm = {
  scene: {
    follow: true, title: 5.85, open: 4, slow: [[0.24, 1.2, 0.42], [2.78, 3.3, 0.45], [3.95, 4.7, 0.62]], beats: [],
    shots: [
      { at: -4, yard: true, from: [33, 12, 5], to: [33.5, 13.3, 4.3], look: [38.6, 23.6, 0.4], lookTo: [38.9, 24.2, 0.8], fov: [44, 38] },
      { at: -2.74, yard: true, from: [35.5, 19.2, 1.2], to: [35.3, 19, 1.3], look: [51.8, 51.7, 17.1], lookTo: [51.5, 51.7, 17.1], fov: [22, 15.5] },
      { at: M.creep, yard: true, from: [43.4, 43.4, 13], to: [44.2, 43.6, 13.3], look: [49.1, 51.9, 15.7], lookTo: [48.5, 51.9, 15.5], fov: [44, 38] },
      { at: 0.04, yard: true, from: [25.5, 19.6, 4.9], to: [25.1, 19.7, 4.9], look: [39.3, 46, 16.6], lookTo: [35.9, 46.2, 16.7], fov: [22, 19] },
      { at: 1.1, yard: true, from: [14.3, 16, 1.3], to: [14.7, 16.6, 1.3], look: [30, 45.6, 15.9], lookTo: [28.5, 45.6, 15.9], fov: [17, 12.5] },
      { at: 2.42, yard: true, from: [17.6, 36.4, 2.8], to: [18.4, 35.6, 2.2], look: [29, 45.2, 15.6], lookTo: [28.5, 42.2, 13.7], fov: [36, 38], roll: [0.05, -0.02] },
      { at: 3.1, yard: true, from: [33, 31.6, 1], to: [32.4, 31, 0.9], look: [28.4, 42.2, 13.2], lookTo: [28, 40, 4.6], fov: [42, 48], roll: [-0.05, 0.03] },
      { at: 3.62, yard: true, from: [29, 27, 0.8], to: [28.6, 27.6, 0.9], look: [28, 39.4, 2.6], lookTo: [28, 38.6, 2.2], fov: [46, 42] },
      { at: 4.1, yard: true, from: [29.7, 26, 0.7], to: [29.2, 25.2, 0.9], look: [28, 37.5, 2.7], lookTo: [28, 36, 3.1], fov: [38, 39] },
      { at: 5.74, yard: true, from: [31.4, 23.4, 2.3], to: [30.2, 22.6, 2.5], look: [27.9, 34.4, 1.9], lookTo: [27.9, 34.6, 2.1], fov: [44, 39] },
    ],
  },
  stood: M.stood, calm: [M.stood, 5.7],
  gloom: (t) => 0.1 * (1 - span(t, M.perch, M.pads)),
  cues: [[-3.9, 'm', 0.8], [BELL, 'k', 0.9], [-2.47, 's', 0.4], [-1.95, 's', 0.45, 0.95], [-1.7, 's', 0.45], [M.look, 'r', 0.6], [M.jump, 'v', 0.8], [0.6, 'k', 0.35, 0.8], [M.perch, 's', 0.35], [1.55, 's', 0.3, 1.1], [1.96, 's', 0.3], [M.tip + 0.1, 'k', 0.5, 0.85], [M.off, 'v', 0.9, 0.9], [M.go, 'd', 0.6], [4.31, 's', 0.6], [4.55, 's', 0.6, 0.95], [4.84, 's', 0.6]],
  say: [[C.grab, 't', 0.9], [C.ring + 0.03, 'k', 0.8, 1.1], [C.spin, 'v', 0.9, 1.1], [C.cut[0] - 0.012, 'u', 1.2]],
  hits: [...C.cut],
  talk: { cuts: [
    { at: 0, from: 0.5, to: 0.41, far: [2.5, 2.4], up: [0.06, 0.03], aim: 0.66, fov: [46, 46], side: -1 },
    { at: C.grab - 0.008, from: 0.3, to: 0.1, far: [2.4, 2.3], up: [0.45, 1.05], aim: 0.6, fov: [46, 50], side: 1 },
    { at: C.spin + 0.014, from: 0.24, to: -0.1, far: [2.5, 2.35], up: [0.08, 0.12], aim: 0.58, fov: [48, 46], side: -1 },
    { at: 0.685, from: -0.62, to: -0.1, far: [2.5, 2.5], up: [0.2, 0.62], aim: 0.4, fov: [50, 48], side: -1 },
  ], size: 5, top: 0.4 },
  draw(pen, r) {
    const { i } = r, root = r.view.root.position, now = r.t; mirror(pen, r); air(pen, r); remember(r);
    // Sỏi lăn xuống mép vách dưới chân nó
    if (i > -2.7 && i < M.jump && r.every(-2.5, M.jump, 0.34) >= 0) chips(pen, 'rock', { x: root.x, y: root.y - 0.1, z: root.z + 1.2 }, { n: 4, hex: STONE, speed: 0.9, up: 0.8, size: 0.16, life: 1.3, area: 0.8, floor: -9 });
    if (r.at(M.jump)) chips(pen, 'rock', root, { n: 12, hex: STONE, speed: 2.5, up: 2.4, size: 0.24, life: 1.4, area: 1.2, dir: { x: 2, y: 0, z: 0 }, floor: -9 });
    // Hai đuôi kéo hai vệt bạc lúc lật người rơi xuống
    const fall = bump(i, M.off - 0.05, M.off + 0.08, M.go - 0.08, M.go + 0.12); for (const n of [0, 1]) trail(pen, n, now, 0.42, 0.95, 1.4 * fall);
    if (fall > 0.5) for (const n of ['a8', 'b8']) { const p = r.joint(n, 0, 0, 0.6); pen.sprite('flare', p.x, p.y, p.z, { size: 0.55 * fall, k: 0.8 * fall, hot: 0xffffff, body: SILVER, seed: 2 }); }
    // Chạm đất không tiếng động: vòng sương bị thổi dạt ra hai hồ
    if (r.at(M.go)) { r.shake(0.3, root); for (let j = 0; j < 22; j++) { const a = (j / 22) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pen.smoke('snow', root.x + c * 3.4, 0.35, root.z + s * 3.4, 1, 0.4, 1.3, 0.9, { x: c * 13, y: 0.2, z: s * 13 }); } }
    const ring = i - M.go; if (ring > 0 && ring < 0.8) { const q = ring / 0.8, e = 1 - (1 - q) ** 2; pen.wall('snow', { x: root.x, y: 0.03, z: r.z - 2.9, yaw: 0, r: 2 + 15 * e, h: 1.5 * (1 - 0.5 * q), lean: 0.9, k: 0.7 * (1 - q), seed: 4, hot: HOT, body: 0x9a8cd0 }); }
    // ── Lúc nói ──
    // Vuốt khép lại, kéo về ngực; hai đuôi quét trọn một vòng sáng rồi vòng ấy nằm lại một thoáng
    const grab = since(r, C.grab), q0 = since(r, C.ring), q1 = since(r, C.rung), turn = since(r, C.spin), done = since(r, C.spun);
    if (grab > -0.02 && grab < 0.3) { const p = r.joint('fiL', 0, -0.1, -0.5), k = bump(grab, -0.02, 0.05, 0.12, 0.3); pen.sprite('flare', p.x, p.y, p.z, { size: 1.3 * k, k, hot: 0xffffff, body: SILVER, seed: 5 }); if (r.on(C.grab)) pen.sparks(p.x, p.y, p.z, { n: 18, speed: 5, spread: 1, hex: SILVER, life: 0.6, grav: 3, trail: 0.05 }); }
    if (q0 > 0.02 && q1 < 0.34) { const k = 1.5 * (1 - span(q1, 0.04, 0.34)), len = (C.rung - C.ring) * r.secs; for (const n of [0, 1]) trail(pen, n, now - Math.max(0, q1), Math.min(q0, len), 1.2, k, 2.6); }
    if (turn > 0.08 && done < 0.25) for (const n of [0, 1]) trail(pen, n, now, Math.min(0.28, turn - 0.03), 1, 1.4 * (1 - span(done, -0.05, 0.25)));
    // Hai nhát đuôi: lưỡi bổ xuống, rãnh liềm cắt chéo nhau chạy về phía đội
    for (const [n, c] of C.cut.entries()) {
      const age = since(r, c); if (age < -0.14) continue; const e = n ? 1 : -1; if (age < 0.2) trail(pen, n, now - Math.max(0, age - 0.03), 0.17, 0.95, 1.3 * (1 - span(age, 0.05, 0.2))); if (age < 0) continue;
      const k = 1 - (1 - clamp(age / 0.3)) ** 2, heat = 2.4 * Math.exp(-age * 0.8); let was = groove(e, 0);
      for (let j = 1; j <= SEG; j++) { const u = j / SEG; if (u > k + 0.02) break; const q = groove(e, u), p = r.near(was.x, was.y, 0), o = r.near(q.x, q.y, 0), dx = o.x - p.x, dz = o.z - p.z, len = Math.hypot(dx, dz); pen.decal('claw', { x: p.x - dx * 0.5, y: r.floor(p.x, p.z) + 0.03, z: p.z - dz * 0.5, yaw: Math.atan2(-dx, -dz), r: 0.2 + 0.42 * Math.sin(Math.PI * u), len: len * 2, grow: 1.3, k: 1, hot: HOT, body: NIGHT, heat: heat * 0.3, n: 1, seed: 60 + n * 20 }); was = q; }
      if (age < 1.6) { for (const [u, o] of [[0, P2], [0.5, P1], [1, P0]] as const) { const q = groove(e, u), p = r.near(q.x, q.y, 0.1); o.set(p.x, p.y, p.z); } arc(pen, n + 30, 0.9, 1.5 * (1 - span(age, 0.25, 1.6)), 1.04 * k, 1.7); }
      if (k < 0.98) { const q = groove(e, k), q2 = groove(e, k - 0.06), p = r.near(q.x, q.y, 0), o = r.near(q2.x, q2.y, 0), dir = { x: p.x - o.x, y: 0.7, z: p.z - o.z }; pen.sparks(p.x, 0.15, p.z, { n: 5, speed: 9, spread: 0.5, dir, hex: SILVER, life: 0.5, floor: 0.02, trail: 0.08 }); pen.slash('blade', { x: p.x, y: 0.2, z: p.z, r: 2.1, w: 0.9, from: -1.25, to: 1.25, yaw: Math.atan2(-dir.x, -dir.z), roll: HALF, head: 1.1, tail: 2.2, k: 1.1 * (1 - k * 0.6), seed: n + 8, hot: HOT, body: VIOLET }); }
      if (r.on(c)) { const q = groove(e, 0.15), p = r.near(q.x, q.y, 0.1); r.shake(n ? 1.1 : 0.8, p); chips(pen, 'rock', p, { n: 10, hex: STONE, speed: 3, up: 5, size: 0.16, life: 0.8, area: 0.8, floor: 0.05 }); pen.sparks(p.x, 0.2, p.z, { n: 26, speed: 11, spread: 0.7, dir: { x: 0, y: 0.9, z: 0.6 }, hex: HOT, life: 0.55, floor: 0.02, trail: 0.08 }); }
    }
  },
};
