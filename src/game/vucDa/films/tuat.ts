import * as THREE from 'three';
import type { Brush, V3 } from '../art/kit';
import { T, WAY } from '../bosses/tuat_duong';
import { clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/**
 * "Cơn giông có bốn chân": sân tối, cuộn sét nổ; xa sau dãy núi sét bổ từng nhịp, mỗi lúc một gần, rồi bóng chó săn vọt qua đỉnh núi lao xuống sườn, phi dọc gờ đá, mỗi bước một tia sét, kéo theo hai dây xích đứt;
 * khựng ở mép khe cổng nuốt trọn tia sét, vọt qua khe, đạp đầu cột sứ rồi bổ xuống như sấm, rũ văng xích. Nói "Ba cái đầu": hai đầu bóng xé chụp giáp chui ra, cả bầy đớp theo nhịp rồi cùng cắn xé.
 */
const HOT = 0xeaf7ff, BLUE = 0x2f86ff, VIOLET = 0x7a4cff, SPARK = 0x8ad0ff;
/** Đầu các cột sét trong sân (x, sâu, cao); cột thứ ba nổ cuộn. */ const TOPS: readonly [number, number, number][] = [[27.5, 34, 8.2], [32.2, 47.6, 8.9], [14, 23.5, 8.2], [23, 47.6, 8.9], [41.5, 23.5, 8.2]], POP = -3.4, /** Sang cảnh đỉnh núi: lúc này nó còn khuất hẳn sau yên ngựa. */ SEEN = -2.96;
/** Chớp: giờ phim, mạnh, tắt nhanh chậm. */ const FLASH: readonly [number, number, number][] = [[POP, 0.5, 9], [-2.74, 0.5, 8], [-2.38, 1, 5], [-2.2, 0.8, 6], [-1.86, 0.6, 7], [-1.5, 0.9, 7], [-1.2, 0.6, 7], [-0.9, 0.5, 8], [-0.62, 0.6, 8], [-0.36, 0.6, 8], [T.bolt, 1, 3.2], [T.leap, 0.5, 4], [1.38, 0.8, 5], [1.62, 1, 5], [T.post, 0.8, 7], [T.land, 1, 3]];
const flash = (t: number) => { let k = 0; for (const [at, a, s] of FLASH) if (t >= at) k = Math.max(k, a * Math.exp(-s * (t - at))); return k; };
const zap = (pen: Brush, p: V3, q: V3, w: number, k: number, seed: number, jag = 0.7, body = BLUE) => pen.bolt(p, q, { w, jag, k, seed, hot: HOT, body });
/** Sét từ trời bổ xuống một điểm: giật `n` lần. */
function strike(pen: Brush, p: V3, w: number, n: number, high = 22, lean = 5) {
  for (let j = 0; j < n; j++) { const s = pen.t * 7 + j * 31, a = { x: p.x + (rnd(s) - 0.5) * lean, y: p.y + high, z: p.z + (rnd(s, 1) - 0.5) * lean }, u = 0.45 + 0.2 * rnd(s, 2), m = { x: mix(a.x, p.x, u), y: mix(a.y, p.y, u), z: mix(a.z, p.z, u) }, e = { x: m.x + (rnd(s, 3) - 0.5) * 9, y: m.y - 4 - 3 * rnd(s, 4), z: m.z + (rnd(s, 5) - 0.5) * 6 };
    pen.play(0.17, (q) => { const k = 1 - q / 0.17; zap(pen, a, p, w, k, s, 1.6); zap(pen, m, e, w * 0.45, k * 0.8, s + 3, 1, VIOLET); pen.sprite('flare', p.x, p.y + 0.35, p.z, { size: w * 4.2, k: 0.8 * k, hot: HOT, body: BLUE }); }, j * 0.085); }
}

// ── Hai dây xích đứt buộc ở vòng cổ: thả theo trọng lực, giật theo thân, rũ mình thì văng đi ──
const N = 19, SEG = 0.3, P = new Float32Array(2 * N * 3), W = new Float32Array(2 * N * 3), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _k = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), low = [0, 0, 0, 0], FEET = ['aF', 'bF', 'cF', 'dF'];
let last = -99, loose = false;
function chains(pen: Brush, r: Reel) {
  const root = r.view.root.position, fresh = r.i < last || r.i > last + 0.3 || last < -50, h = clamp(r.i - last, 0, 0.05) / 3, hung = [r.joint('neckM', -0.86, 0.42, 0.2), r.joint('neckM', 0.86, 0.42, 0.2)], chest = r.joint('chest', 0, 0.1, -0.8), hip = r.joint('body', 0, 0.1, 0.7), soil = r.i < T.leap, ground = soil ? root.y : r.i < T.land ? -99 : r.y, bed = (x: number, z: number) => (soil ? WAY.under(r, x, z) : ground) + 0.07; last = r.i;
  if (fresh) { loose = r.i > T.free; for (let c = 0; c < 2; c++) for (let j = 0; j < N; j++) { const o = (c * N + j) * 3, a = loose ? r.near((c ? -1 : 1) * (3.4 + 0.24 * j), 1 - 0.1 * j, 0.1) : hung[c]; P[o] = W[o] = a.x; P[o + 1] = W[o + 1] = loose ? a.y : Math.max(ground + 0.1, a.y - j * SEG); P[o + 2] = W[o + 2] = a.z + (loose ? 0 : j * 0.02); } }
  if (!loose && r.i >= T.free) { loose = true; for (let c = 0; c < 2; c++) { const a = r.near(c ? -1 : 1, 0.25, 0), b = r.near(0, 0, 0), v = h * 7.5; for (let j = 0; j < N; j++) { const o = (c * N + j) * 3, e = 0.7 + 0.5 * (1 - j / N); W[o] = P[o] - (a.x - b.x) * v * e; W[o + 1] = P[o + 1] - v * 0.62 * e; W[o + 2] = P[o + 2] - (a.z - b.z) * v * e; } } }
  if (h > 1e-5) for (let n = 0; n < 3; n++) {
    for (let o = 0; o < P.length; o += 3) { const rest = bed(P[o], P[o + 2]), wet = P[o + 1] <= rest + 0.02 ? 0.8 : 0.985; for (let e = 0; e < 3; e++) { const v = clamp((P[o + e] - W[o + e]) * wet, -0.5, 0.5); W[o + e] = P[o + e]; P[o + e] += v - (e === 1 ? 24 * h * h : 0); } }
    for (let c = 0; c < 2; c++) for (let it = 0; it < 7; it++) {
      const s = c * N * 3; if (!loose) { P[s] = hung[c].x; P[s + 1] = hung[c].y; P[s + 2] = hung[c].z; }
      for (let j = 1; j < N; j++) { const o = s + j * 3, a = o - 3, x = P[o] - P[a], y = P[o + 1] - P[a + 1], z = P[o + 2] - P[a + 2], d = Math.hypot(x, y, z) || 1e-4, f = (d - SEG) / d, pin = j === 1 && !loose ? 1 : 0.5; P[o] -= x * f * pin; P[o + 1] -= y * f * pin; P[o + 2] -= z * f * pin; if (pin < 1) { P[a] += x * f * 0.5; P[a + 1] += y * f * 0.5; P[a + 2] += z * f * 0.5; } }
      for (let j = 1; j < N; j++) {   // xích không chui vào thân: đẩy ra khỏi ống từ ức tới hông
        const o = s + j * 3, dx = hip.x - chest.x, dy = hip.y - chest.y, dz = hip.z - chest.z, u = clamp(((P[o] - chest.x) * dx + (P[o + 1] - chest.y) * dy + (P[o + 2] - chest.z) * dz) / (dx * dx + dy * dy + dz * dz)), x = P[o] - chest.x - dx * u, y = P[o + 1] - chest.y - dy * u, z = P[o + 2] - chest.z - dz * u, d = Math.hypot(x, y, z) || 1e-4, R = mix(1.35, 1.05, u); if (!loose && d < R) { const f = (R - d) / d; P[o] += x * f; P[o + 1] += y * f; P[o + 2] += z * f; } P[o + 1] = Math.max(P[o + 1], bed(P[o], P[o + 2]));
      }
    }
  }
  const hot = 1.1 * span(r.i, T.bolt, T.bolt + 0.05) * (1 - span(r.i, 2.9, 3.6)) + 0.25 * (1 - span(r.i, 2.9, 3.6));
  for (let c = 0; c < 2; c++) for (let j = 1; j < N; j++) { const o = (c * N + j) * 3, a = o - 3; _a.set(P[o] - P[a], P[o + 1] - P[a + 1], P[o + 2] - P[a + 2]).normalize(); _q.setFromUnitVectors(UP, _a).multiply(_k.setFromAxisAngle(UP, j % 2 ? 0.2 : 1.77)); pen.solid('link', { x: (P[o] + P[a]) / 2, y: (P[o + 1] + P[a + 1]) / 2, z: (P[o + 2] + P[a + 2]) / 2, s: 0.23, hex: 0x3c424e, glow: BLUE, heat: hot, q: _q }); }
  if (r.i < 3.2 && pen.often(hot > 0.5 ? 16 : 7)) { const c = Math.random() < 0.5 ? 0 : N, o = (c + N - 1) * 3; pen.sparks(P[o], P[o + 1], P[o + 2], { n: 5, speed: 5, spread: 0.9, hex: SPARK, life: 0.45, size: 0.035 }); }
}

function draw(pen: Brush, r: Reel) {
  const i = r.i, t = pen.t, tick = Math.floor(t * 15), body = r.view.root.position;
  // Các cột ù điện: tia liếm quanh đầu cột, càng về sau càng dày; cuộn của một cột nổ tung, tàn lửa rơi
  if (i < T.leap) for (let c = 0; c < TOPS.length; c++) {
    const [x, y, h] = TOPS[c], p = r.yard(x, y, h), on = rnd(tick, c) < 0.34 + 0.3 * span(i, -3.4, POP) ? 1 : 0, dead = c === 2 && i > POP; if (dead) continue;
    for (let e = 0; e < 2; e++) { const a = rnd(tick + e, c + 9) * 6.28; zap(pen, { x: p.x, y: p.y + 0.5, z: p.z }, { x: p.x + Math.cos(a) * 1.3, y: p.y - 0.6 - 1.5 * rnd(tick, c + e), z: p.z + Math.sin(a) * 1.3 }, 0.16, 0.9 * on, tick + c * 3 + e, 0.6); }
    pen.sprite('glow', p.x, p.y + 0.3, p.z, { size: 1.1 + 0.5 * on, k: 0.35 + 0.35 * on, hot: HOT, body: BLUE });
  }
  if (r.at(POP)) {
    const p = r.yard(...TOPS[2]), s = t; r.shake(0.25, p); pen.sparks(p.x, p.y, p.z, { n: 70, speed: 9, spread: 0.95, hex: 0xffc27a, life: 1.1, size: 0.05, floor: body.y - 99 }); pen.sparks(p.x, p.y, p.z, { n: 40, speed: 6, spread: 1, hex: SPARK, life: 0.8 }); pen.smoke('dust', p.x, p.y, p.z, 8, 1.6, 1.3, 1.8);
    pen.play(0.3, (q) => pen.sprite('flare', p.x, p.y, p.z, { size: 4.2 * (1 - q), k: 1 - q / 0.3, hot: HOT, body: BLUE, seed: s }));
  }
  // Chớp xa sau dãy núi
  for (const [at, x, y] of [[-2.74, -44, 92], [-2.38, -24, 84], [-2.2, -8, 88], [-1.5, 4, 82], [-1.2, 20, 84], [1.38, 2, 88], [1.62, 30, 92]] as const) if (r.at(at)) { const p = r.yard(x, y, 20), s = at * 9; pen.play(0.24, (q) => { const k = 1 - q / 0.24; zap(pen, { x: p.x + 9 * rnd(s), y: 72, z: p.z }, p, 1.5, k, s, 5); zap(pen, { x: p.x + 4, y: 48, z: p.z }, { x: p.x - 12, y: 30, z: p.z }, 0.7, k, s + 2, 4, VIOLET); pen.sprite('glow', p.x, 34, p.z, { size: 30, k: 0.5 * k, hot: 0xbcd8ff, body: BLUE }); }); }
  if (i > SEEN) chains(pen, r);
  // Mỗi bước chạy trên gờ đá: một tia sét đúng bàn chân vừa chạm
  if (i > T.go && i < T.edge + 0.1) for (let f = 0; f < 4; f++) {
    const p = r.joint(FEET[f]), h = p.y - WAY.under(r, p.x, p.z); if (h > 0.66) low[f] = 1; else if (low[f] && h < 0.5) { low[f] = 0; strike(pen, { x: p.x, y: p.y - 0.3, z: p.z }, 0.42, f % 2 ? 1 : 2, 18); r.shake(0.1); pen.sparks(p.x, p.y, p.z, { n: 26, speed: 9, spread: 0.85, hex: SPARK, life: 0.5, size: 0.04 }); pen.smoke('dust', p.x, p.y - 0.2, p.z, 5, 2.4, 1, 0.9); const s = t; pen.play(0.8, (q) => { for (let n = 0; n < 4; n++) { const a = rnd(s, n) * 6.28, v = 2 + 3 * rnd(s, n + 5); pen.solid('rock', { x: p.x + Math.cos(a) * v * q, y: p.y - 0.2 + (4 + 3 * rnd(s, n + 9)) * q - 11 * q * q, z: p.z + Math.sin(a) * v * q, s: (0.09 + 0.12 * rnd(s, n + 2)) * (1 - q / 0.8), rx: q * 9, ry: n, hex: 0x6a5f50 }); } }); }
  }
  // Khựng ở mép: đá vụn rơi khỏi mép; sét khổng lồ đổ vào miệng, chạy khắp thân
  if (r.at(-0.05)) for (const f of [0, 1]) { const p = r.joint(FEET[f]), s = t + f; pen.smoke('dust', p.x, p.y, p.z, 10, 3, 1.3, 1.2); pen.play(1.1, (q) => { for (let n = 0; n < 7; n++) pen.solid('rock', { x: p.x + 0.8 + (1.5 + 2.5 * rnd(s, n)) * q, y: p.y - 0.3 + (1.4 * rnd(s, n + 4)) * q - 9 * q * q, z: p.z + (rnd(s, n + 7) - 0.5) * 3.4, s: 0.13 + 0.24 * rnd(s, n + 2), rx: q * 7, ry: n, hex: 0x6a5f50 }); }); }
  if (i > T.bolt && i < T.gulp + 0.05) {
    const p = r.joint('headM', 0, -0.25, -0.75), k = 1 - span(i, T.gulp - 0.06, T.gulp + 0.05), s = Math.floor(t * 24);
    for (let n = 0; n < 3; n++) zap(pen, { x: p.x + (rnd(s, n) - 0.5) * (4 + 5 * n), y: p.y + 30, z: p.z + (rnd(s, n + 3) - 0.5) * 6 }, p, n ? 0.5 : 1.25, k, s + n * 5, 1.9 + n * 0.5, n === 2 ? VIOLET : BLUE);
    pen.sprite('flare', p.x, p.y, p.z, { size: 3.4 + 0.8 * rnd(s), k: 0.85 * k, hot: HOT, body: BLUE });
  }
  if (r.at(T.bolt)) { r.shake(0.7); const p = r.joint('headM', 0, 0, -0.7); pen.sparks(p.x, p.y, p.z, { n: 60, speed: 11, spread: 1, hex: SPARK, life: 0.7, size: 0.05 }); }
  const full = span(i, T.bolt + 0.04, T.bolt + 0.16) * (1 - span(i, 3.1, 3.6));
  if (full > 0) { const b = Math.floor(t * 18), J = ['headM', 'chest', 'body', 'a1', 'b1', 'c1', 'd1', 'tail2', 'tail4']; for (let n = 0; n < 7; n++) { const a = r.joint(J[Math.floor(rnd(b, n) * 9)]), q = r.joint(J[Math.floor(rnd(b, n + 20) * 9)]), e = 1.1 * (rnd(b, n + 5) - 0.5); if (Math.hypot(a.x - q.x, a.y - q.y, a.z - q.z) < 0.5) continue; zap(pen, { x: a.x + e, y: a.y + 0.9 * rnd(b, n + 6), z: a.z + e }, { x: q.x - e, y: q.y + 0.9 * rnd(b, n + 7), z: q.z - e }, 0.22, full, b + n * 3, 0.9, n % 3 ? BLUE : VIOLET); } }
  // Lúc bay: dải sét kéo sau bốn chân và đuôi, đúng đường vừa bay qua
  if (i > T.leap && i < T.land + 0.12) for (let n = 0; n < 9; n++) {
    const a = WAY.at(r, Math.max(T.leap - 0.03, Math.min(T.land, i) - n * 0.055)), c = WAY.at(r, Math.max(T.leap - 0.03, Math.min(T.land, i) - (n + 1) * 0.055)), k = (1 - n / 9) ** 1.5; if (Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) < 0.05) break;
    for (let e = 0; e < 3; e++) { const o = (e - 1) * 1.1, u = [2.4, 3.6, 1.4][e]; zap(pen, { x: a.x, y: a.y + u, z: a.z + o }, { x: c.x, y: c.y + u + 0.3 * (rnd(tick, n + e) - 0.5), z: c.z + o }, 0.42 - 0.03 * n, k, tick + n * 3 + e, 0.9, e === 1 ? VIOLET : BLUE); }
  }
  if (r.at(T.leap)) { r.shake(0.4); pen.smoke('dust', body.x, body.y + 0.3, body.z, 18, 4, 1.7, 1.3); strike(pen, { x: body.x, y: body.y, z: body.z }, 0.5, 2); }
  // Đạp đầu cột sứ: hoa lửa toé, tia chạy quanh cuộn
  if (r.at(T.post - 0.01)) { const p = r.yard(32.2, 47.6, 9), s = t; r.shake(0.45); pen.sparks(p.x, p.y, p.z, { n: 90, speed: 12, spread: 0.95, hex: 0xffd9a0, life: 0.9, size: 0.05 }); pen.sparks(p.x, p.y, p.z, { n: 60, speed: 10, spread: 1, hex: SPARK, life: 0.7, size: 0.05 });
    pen.play(0.55, (q) => { const k = 1 - q / 0.55, b = Math.floor(pen.t * 20); pen.sprite('flare', p.x, p.y, p.z, { size: 5 * k, k, hot: HOT, body: BLUE, seed: s }); for (let n = 0; n < 6; n++) { const a = rnd(b, n) * 6.28; zap(pen, p, { x: p.x + Math.cos(a) * 3, y: p.y - 2.5 * rnd(b, n + 3), z: p.z + Math.sin(a) * 3 }, 0.3, k, b + n, 0.8); } for (let n = 0; n < 2; n++) zap(pen, p, r.yard(n ? 23 : 27.5, n ? 47.6 : 34, 8.6), 0.34, k * (rnd(b, n + 8) > 0.3 ? 1 : 0), b + n * 9, 1.2); }); }
  // Đáp như sấm: ba tia trời, đất nứt, vành sét và mạng điện lan khắp sân về phía đội
  if (r.at(T.land)) {
    const p = { x: r.x, y: r.y + 0.03, z: r.z }, s = t; r.shake(1.3); strike(pen, p, 1.1, 3, 32, 9); pen.smoke('dust', p.x, p.y + 0.2, p.z, 24, 12, 2, 1); pen.sparks(p.x, p.y + 0.3, p.z, { n: 110, speed: 15, spread: 0.8, hex: SPARK, life: 0.9, size: 0.06, floor: p.y, area: 1.6 });
    pen.play(1.5, (q) => {
      const R = 2 + 21 * (1 - (1 - q / 1.5) ** 2), k = (1 - q / 1.5) ** 1.3, b = Math.floor(pen.t * 16); pen.wall('volt', { x: p.x, y: p.y, z: p.z, yaw: 0, r: R, h: 1.5 * k + 0.2, k, seed: 3, hot: HOT, body: BLUE }); pen.decal('volt', { x: p.x, y: p.y, z: p.z, r: R, seed: 5, k: 0.8 * k, grow: 1, hot: HOT, body: BLUE, heat: 1.1 }); pen.decal('shock', { x: p.x, y: p.y, z: p.z, r: R * 1.05, seed: 2, k: 0.8 * k, hot: HOT, body: BLUE });
      for (let n = 0; n < 9; n++) { const a = (n / 9) * 6.28 + rnd(s, n), e = R * (0.45 + 0.5 * rnd(b, n)); zap(pen, { x: p.x + Math.cos(a) * e * 0.35, y: p.y + 0.15, z: p.z + Math.sin(a) * e * 0.35 }, { x: p.x + Math.cos(a + 0.3 * rnd(b, n + 3)) * e, y: p.y + 0.1, z: p.z + Math.sin(a + 0.3 * rnd(b, n + 3)) * e }, 0.3, k, b + n, 0.8, n % 3 ? BLUE : VIOLET); }
    });
    pen.play(1, (q) => { for (let n = 0; n < 26; n++) { const a = rnd(s, n) * 6.28, v = 3 + 7 * rnd(s, n + 5); pen.solid('rock', { x: p.x + Math.cos(a) * (1.4 + v * q), y: p.y + Math.max(0.05, (5 + 5 * rnd(s, n + 9)) * q - 12 * q * q), z: p.z + Math.sin(a) * (1.4 + v * q), s: (0.07 + 0.19 * rnd(s, n + 2)) * (1 - span(q, 0.7, 1)), rx: q * 9, ry: n, hex: 0x55524c }); } });
  }
  if (i > T.land) pen.decal('crack', { x: r.x, y: r.y + 0.02, z: r.z, r: 4.6, seed: 8, grow: span(i, T.land, T.land + 0.12), k: 0.9 * (1 - span(i, 6.8, 7.4)), hot: BLUE, body: 0x10151f, heat: 1.6 * (1 - span(i, 3.2, 4.6)) });
  // Rũ mình: điện thừa bắn tung như nước, xích rơi loảng xoảng
  if (i > T.shake + 0.1 && i < 4.3) { const p = r.joint('chest', 0, 0.5, 0), h = r.joint('headM'); for (let n = pen.often(40); n > 0; n--) pen.sparks(p.x, p.y, p.z, { n: 5, speed: 9, spread: 1, hex: SPARK, life: 0.5, size: 0.045, area: 1.3, floor: r.y }); if (rnd(tick) > 0.4) zap(pen, h, { x: h.x + (rnd(tick, 1) - 0.5) * 5, y: h.y + 1.5 * rnd(tick, 2), z: h.z + (rnd(tick, 3) - 0.5) * 5 }, 0.2, 0.9, tick, 0.8); }
  if (r.at(T.free)) { r.shake(0.25); for (const k of [-1, 1]) { const p = r.joint('neckM', k * 0.86, 0.4, 0.1); pen.sparks(p.x, p.y, p.z, { n: 30, speed: 9, spread: 0.8, hex: 0xffd9a0, life: 0.5, size: 0.04 }); } }
  if (r.at(T.free + 0.38)) for (const k of [-1, 1]) { const p = r.near(k * 4, 0.5, 0.1); pen.smoke('dust', p.x, p.y, p.z, 5, 1.6, 0.8, 0.8); }
  if (r.say >= 0) speak(pen, r, r.say, tick);
}

/** Lúc nói: chụp giáp bật ra, chân giậm nứt đất, sét nhảy từ hàm này sang hàm kia và bị ba đầu giằng đứt. */
function speak(pen: Brush, r: Reel, s: number, tick: number) {
  for (const [at, n, k] of [[0.155, 'L', 1], [0.255, 'R', 1]] as const) {
    if (r.on(at)) { const p = r.joint('neck' + n); pen.sparks(p.x, p.y + 0.3, p.z, { n: 60, speed: 9, spread: 0.9, hex: SPARK, life: 0.7, size: 0.05 }); pen.sparks(p.x, p.y + 0.3, p.z, { n: 22, speed: 7, spread: 0.9, hex: 0xffd9a0, life: 0.6, size: 0.04 }); r.shake(0.3); }
    const q = (s - at) / 0.09; if (q > 0 && q < 1) { const p = r.joint('neck' + n), h = r.joint('head' + n); for (let e = 0; e < 4; e++) { const a = rnd(tick, e) * 6.28; zap(pen, { x: p.x + Math.cos(a) * 0.7, y: p.y - 0.3, z: p.z + Math.sin(a) * 0.7 }, { x: h.x - Math.cos(a) * 0.8, y: h.y + 0.5, z: h.z - Math.sin(a) * 0.8 }, 0.26, k * (1 - q), tick + e * 3, 0.9); } pen.sprite('flare', h.x, h.y, h.z, { size: 3.6 * (1 - q), k: 0.7 * (1 - q), hot: HOT, body: BLUE }); }
  }
  for (const [at, f, big] of [[0.18, 0, 1], [0.28, 1, 1], [0.47, 0, 1], [0.53, 1, 1], [0.61, 0, 1], [0.79, 0, 1.7], [0.79, 1, 1.7]] as const) if (r.on(at)) {
    const p = r.joint(FEET[f]), y = r.y + 0.03, m = pen.t; pen.smoke('dust', p.x, y + 0.1, p.z, 9 * big, 3.2 * big, 1.1, 1); pen.sparks(p.x, y + 0.1, p.z, { n: 24 * big, speed: 8, spread: 0.7, hex: SPARK, life: 0.5, floor: y });
    pen.play(1.5, (q) => { const k = 1 - span(q, 0.8, 1.5); pen.decal('crack', { x: p.x, y, z: p.z, r: 1.5 * big, seed: f + at * 9, grow: span(q, 0, 0.07), k, hot: BLUE, body: 0x10151f, heat: 2.2 * Math.exp(-3 * q) }); pen.decal('volt', { x: p.x, y, z: p.z, r: (0.8 + 4.2 * q) * big, seed: 4, k: 0.8 * Math.max(0, 1 - q * 2.4), hot: HOT, body: BLUE }); });
    pen.play(0.7, (q) => { for (let n = 0; n < 5 * big; n++) { const a = rnd(m, n + f) * 6.28, v = 1.6 + 2.6 * rnd(m, n + 5); pen.solid('rock', { x: p.x + Math.cos(a) * (0.5 + v * q), y: y + Math.max(0, (3 + 3 * rnd(m, n + 9)) * q - 10 * q * q), z: p.z + Math.sin(a) * (0.5 + v * q), s: (0.08 + 0.16 * rnd(m, n + 2)) * (1 - q / 0.7), rx: q * 9, ry: n, hex: 0x55524c }); } });
  }
  // Nhịp đớp: tia loé giữa hai hàm vừa khép; cú chung: gân sét căng giữa ba miệng rồi đứt
  const mouth = (n: string) => r.joint('jaw' + n, 0, -0.12, n === 'M' ? -1.15 : -0.95), M = mouth('M'), L = mouth('L'), R = mouth('R');
  for (const [at, p] of [[0.47, L], [0.53, M], [0.61, R]] as const) { const q = (s - at) / 0.05; if (r.on(at)) pen.sparks(p.x, p.y, p.z, { n: 34, speed: 9, spread: 0.9, hex: SPARK, life: 0.45, size: 0.045 }); if (q > 0 && q < 1) pen.sprite('flare', p.x, p.y, p.z, { size: 2.6 * (1 - q), k: 1 - q, hot: HOT, body: BLUE }); }
  const leap = clamp(span(s, 0.33, 0.37) * (1 - span(s, 0.43, 0.46)) + span(s, 0.68, 0.73) * (1 - span(s, 0.9, 0.915)));
  if (leap > 0) for (let n = 0; n < 2; n++) for (const [a, b] of [[L, M], [M, R]]) if (rnd(tick, n + 4) > 0.22) zap(pen, a, b, 0.34 - 0.12 * n, leap, tick + n * 7 + a.x, 0.55 + 0.4 * n, n ? VIOLET : BLUE);
  if (r.on(0.788)) { r.shake(0.6); for (const p of [L, M, R]) pen.sparks(p.x, p.y, p.z, { n: 34, speed: 11, spread: 0.9, hex: SPARK, life: 0.6, size: 0.05 }); }
  if (s > 0.8 && s < 0.9) for (const p of [L, M, R]) if (pen.often(20)) pen.sparks(p.x, p.y, p.z, { n: 5, speed: 6, spread: 1, hex: SPARK, life: 0.4, size: 0.04, floor: r.y });
  if (r.on(0.905)) for (const p of [L, R]) pen.sparks((p.x + M.x) / 2, (p.y + M.y) / 2, (p.z + M.z) / 2, { n: 40, speed: 10, spread: 1, hex: SPARK, life: 0.6, size: 0.05 });
}

export const film: BossFilm = {
  scene: {
    follow: true, title: 6.25, open: 4, slow: [[0.72, 1, 0.6], [1.2, 1.93, 0.28], [2.88, 3.08, 0.55]], beats: [{ at: T.crest, k: 'step' }],
    shots: [
      { at: -4, yard: true, from: [37, 9.5, 1.5], to: [35, 12.5, 2.1], look: [22, 40, 7.5], lookTo: [17, 44, 11.5], fov: [54, 46] },
      { at: SEEN, yard: true, from: [31, 19, 1.8], to: [29.8, 19.9, 2], look: [-21, 59.8, 30.5], lookTo: [-15.5, 56, 26.5], fov: [25, 21] },
      { at: -1.74, yard: true, track: true, from: [0.3, 42.6, 22.4], to: [16.6, 44.8, 21.4], look: [-0.6, 0, 2.1], lookTo: [-0.8, 0, 2.3], fov: [40, 46] },
      { at: -0.06, yard: true, track: true, from: [24.5, 41.5, 12.5], to: [23.4, 42.8, 14], look: [0, 0, 4.4], lookTo: [0, 0, 4.9], fov: [48, 42] },
      { at: 0.68, yard: true, track: true, from: [25.8, 46.6, 21.6], to: [25, 47.4, 20.4], look: [-3.2, 0, 3.6], lookTo: [-3, 0, 2.5], fov: [38, 32] },
      { at: 1.06, yard: true, track: true, from: [22.6, 42.4, 9.5], to: [28, 41.6, 6.2], look: [0, 0, 2.5], fov: [38, 42], roll: [0.05, -0.05] },
      { at: 2.1, yard: true, track: true, from: [37.5, 37.5, 1.1], to: [35.8, 36.2, 1.3], look: [0, 0, 2.2], fov: [44, 52] },
      { at: 2.8, yard: true, from: [21.6, 35.4, 0.7], to: [20.6, 34.4, 1.3], look: [27.4, 41, 2.3], fov: [54, 46] },
      { at: 3.56, yard: true, from: [36.6, 34.2, 1.5], to: [37.2, 35.2, 2.2], look: [28.6, 40.8, 3.1], lookTo: [28.6, 40.4, 3.5], fov: [44, 36] },
      { at: 6.2, yard: true, from: [34.6, 34.6, 2.4], to: [33.6, 33.8, 1.3], look: [28.2, 40.2, 3.4], lookTo: [28, 40.2, 3.1], fov: [46, 40] },
    ],
  },
  stood: 4.95, calm: [4.95, 5.9], from: SEEN,
  // 's': từng đôi chân chạm đá (sau, trước, sau, trước…) từ lúc nó ló ra khỏi yên núi; tiếng cuối là bốn chân ghì lại ở mép
  cues: [[-3.8, 'm'], [POP, 'k', 0.6, 1.16], [-2.62, 's', 0.42, 0.9], [-2.46, 's', 0.42, 1.05], [-2.36, 'm', 0.8, 0.9], [-2.28, 's', 0.42, 0.92], [-2.04, 's', 0.42, 1.06], [-1.8, 's', 0.42, 0.9], [-1.58, 's', 0.42, 1.05], [-1.34, 's', 0.42, 0.92], [-1.11, 's', 0.42, 1.08], [-0.88, 's', 0.42, 0.9], [-0.66, 's', 0.42, 1.04], [-0.46, 's', 0.42, 0.94], [-0.26, 's', 0.42, 1.06], [-0.02, 's', 0.55, 0.85], [T.bolt - 0.02, 'r', 1.1], [T.leap - 0.03, 'v'], [T.post - 0.02, 'k', 0.9, 1.1], [T.land - 0.03, 'd', 1.2], [3.66, 'k', 0.7], [T.free, 'k', 0.8, 1.15]],
  say: [[0.14, 't'], [0.24, 't', 0.9, 0.94], [0.78, 'u']], hits: [0.18, 0.28, 0.47, 0.53, 0.61, 0.79],
  talk: { top: 0.34, cuts: [
    { at: 0, from: 1, to: 0.8, far: [2.1, 1.85], up: [0.12, 0.2], aim: 0.64, fov: [42, 39], side: -1 },
    { at: 0.435, from: 0.74, to: 0.88, far: [1.55, 1.5], up: [0.3, 0.34], aim: 0.82, fov: [45, 43], side: -1 },
    { at: 0.655, from: 0.98, to: 0.84, far: [1.85, 1.6], up: [0.09, 0.15], aim: 0.58, fov: [47, 42], side: 1 },   // cùng bên với cảnh hiện tên để máy đi liền một mạch
  ] },
  gloom: (t) => (0.34 * span(t, -3.6, -3) + 0.2 * span(t, POP, POP + 0.1) - 0.28 * span(t, -1.9, -1.6) - 0.06 * span(t, 1, 1.8) - 0.1 * span(t, 2.9, 4) - 0.1 * span(t, 5.9, 6.3)) * (1 - 0.95 * flash(t)),
  draw,
};
