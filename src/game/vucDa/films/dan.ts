import type { Brush, V3 } from '../art/kit';
import { C, M, pace, where } from '../bosses/dan_phim';
import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/** Vuốt đỏ lõi đen như chiêu của Dần; lá trúc đỏ; rơm lợp mái cổng; đất đỏ. */
const HOT = 0xff5a40, RED = 0xe01020, INK = 0x0d0204, LEAF = [0xd8481c, 0xb8301a, 0xe8862a, 0x8e2416], STRAW = [0xc79a4e, 0xa97c3a, 0xdcb468], DIRT = 0x5a2f22;
const fade = (age: number, up: number, hold: number, down: number) => (age < 0 ? 0 : Math.min(1, age / up) * (1 - span(age, up + hold, up + hold + down)));
/** Giây thật kể từ phần `c` của câu nói; cảnh hiện tên vẫn chạy tiếp để rãnh vuốt còn nằm đó. */
const since = (r: Reel, c: number) => (r.say >= 0 ? (r.say - c) * r.secs : r.i >= M.hush - 0.01 ? (1 - c) * r.secs + r.i - M.hush : -1);

/** Lá trúc đỏ bay theo gió ngang sân; gió mạnh lên lúc nó lướt qua. */
function leaves(pen: Brush, r: Reel) {
  const n = pen.calm ? 22 : 44, t = r.i, near = t < M.glide, W = near ? 24 : 46, L = near ? 20 : 40, X0 = near ? 16 : 3, Y0 = near ? 20 : 9;   // mở màn: gió cuốn lá ngay trước máy
  for (let j = 0; j < n; j++) {
    const v = 3.2 + 3.4 * rnd(j, 1), x = (rnd(j, 2) * W + v * (t + 5) + 1.3 * Math.sin(t * 1.6 + j)) % W + X0, h = (rnd(j, 3) * 9 + 20 - (0.55 + 0.5 * rnd(j, 4)) * (t + 5)) % 9, y = Y0 + rnd(j, 5) * L + 1.6 * Math.sin(t * 1.1 + j * 2), p = r.yard(x, y, h + 0.15), e = Math.min(1, Math.min(h, 9 - h) * 1.2, Math.min(x - X0, X0 + W - x));
    pen.solid('leaf', { ...p, s: (0.3 + 0.24 * rnd(j, 6)) * clamp(e, 0.01), rx: t * (2 + 3 * rnd(j, 7)) + j, ry: t * 1.3 + j * 2, rz: 0.9 * Math.sin(t * 3.1 + j), hex: LEAF[j % 4], tone: 0.8 + 0.4 * rnd(j, 8) });
  }
}
/** Lá cuộn xoáy quanh một chỗ rồi tung ra. */
function whirl(pen: Brush, p: V3, age: number, life: number, n: number, R: number, seed: number) {
  if (age < 0 || age > life) return; const u = age / life;
  for (let j = 0; j < (pen.calm ? n / 2 : n); j++) {
    const q = rnd(j, seed), a = j * 2.4 + (7 - 3 * u) * age, d = R * (0.45 + 0.6 * q) * (0.5 + 1.1 * u), h = 0.2 + (1.2 + 4.2 * rnd(j, seed + 1)) * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62);
    pen.solid('leaf', { x: p.x + Math.cos(a) * d, y: p.y + h, z: p.z + Math.sin(a) * d, s: 0.46 * bump(u, 0, 0.08, 0.72, 1), rx: age * 7 + j, ry: -a, rz: Math.sin(age * 6 + j), hex: LEAF[j % 4], tone: 0.8 + 0.4 * q });
  }
}
/** Mảnh bắn lên theo cung ném rồi rơi. `dir`: phần thêm theo hướng lao tới. */
const burst = (pen: Brush, kind: 'rock' | 'leaf', at: V3, o: { n: number; hex: readonly number[]; speed: number; up: number; size: number; life: number; area: number; dir?: V3; flat?: number; floor: number }) => { const p = { x: at.x, y: at.y, z: at.z }; pen.play(o.life, (age) => {
  for (let j = 0; j < (pen.calm ? o.n / 2 : o.n); j++) {
    const a = j * 2.4, q = rnd(j, 21), v = o.speed * (0.4 + 0.8 * q), c = Math.cos(a), s = Math.sin(a), h = p.y + o.up * (0.5 + 0.7 * rnd(j, 22)) * age - 9 * age * age, k = o.size * (0.6 + 0.7 * rnd(j, 23)) * (1 - span(age, o.life * 0.75, o.life)), d = o.dir;
    pen.solid(kind, { x: p.x + c * (o.area * q + v * age) + (d?.x ?? 0) * age, y: Math.max(o.floor, h), z: p.z + s * (o.area * q + v * age) + (d?.z ?? 0) * age, s: [k, k * (o.flat ?? 1), k * 1.35], rx: age * (5 + 6 * q) + j, ry: j + age * 3, rz: age * 4 * (q - 0.5), hex: o.hex[j % o.hex.length], tone: 0.75 + 0.5 * q });
  }
}); };
/** Bốn móng xé không khí thành bốn vệt song song. */
function claws(pen: Brush, r: Reel, h: number, age: number, side: 1 | -1, R: number, seed: number, stay = 0.12) {
  // Mặt chém dựng đứng trước ngực cho đội nhìn thấy trọn: từ vai bên `side` (1: phải của nó) bổ chéo xuống bên kia
  const k = fade(age, 0.02, stay, stay * 1.8), head = (1 - (1 - clamp(age / 0.13)) ** 3) * 1.12, mid = -side * 0.82; if (k <= 0) return; const p = r.near(R * Math.sin(mid), 3.1, h - R * Math.cos(mid));
  for (let i = 0; i < 4; i++) { const f = (i - 1.5) * 0.7, half = (0.62 - Math.abs(i - 1.5) * 0.05) * side; pen.slash('blade', { ...p, r: R + f, w: 1.25, from: mid + half, to: mid - half, yaw: r.yaw, pitch: 1.3, head, tail: 0.85, k: k * (i === 1 || i === 2 ? 1 : 0.8), seed: seed + i, hot: HOT, body: RED }); }
}
/** Bốn rãnh dài bốn bàn chân cày lúc trượt: nối từng khúc theo đúng chỗ bàn chân. */
const PAWS = [[-1.85, -2.5], [1.85, -2.5], [-1.7, 1.35], [1.7, 1.35]] as const, STEPS = 9;
function furrows(pen: Brush, r: Reel) {
  if (r.i < M.land) return; const end = M.stop - 0.03, heat = 1.5 * (1 - span(r.i, M.stop, M.stood + 0.2));
  for (const [n, [px, pz]] of PAWS.entries()) {
    let was: { x: number; z: number } | null = null;
    for (let j = 0; j <= STEPS; j++) {
      const at = M.land + 0.02 + ((end - M.land - 0.02) * j) / STEPS; if (at > r.i) break; const w = where(r, at), s = Math.sin(w.yaw), c = Math.cos(w.yaw), p = { x: w.x + c * px + s * pz, z: w.z - s * px + c * pz };
      if (was) { const dx = p.x - was.x, dz = p.z - was.z, len = Math.hypot(dx, dz); if (len > 0.05) pen.decal('claw', { x: was.x - dx * 0.12, y: r.floor(p.x, p.z) + 0.02, z: was.z - dz * 0.12, yaw: Math.atan2(-dx, -dz), r: n < 2 ? 0.62 : 0.45, len: len * 1.3, grow: 1.3, k: 0.95, hot: HOT, body: INK, heat: heat * (0.4 + 0.6 * (j / STEPS)), n: 3, seed: n * 9 + 2 }); }
      was = p;
    }
  }
}

export const film: BossFilm = {
  scene: {
    follow: true, title: 5.92, open: 4, slow: [[2.98, 3.3, 0.5]], beats: [],
    shots: [
      { at: -4, yard: true, from: [30, 16, 1.2], to: [28.4, 21, 1.5], look: [25, 50, 6.5], lookTo: [13, 55, 11.5], fov: [58, 48] },
      { at: -2.78, yard: true, from: [25.6, 26, 1.5], to: [25, 26.6, 1.6], look: [-3.1, 54.8, 17.2], lookTo: [-3, 54.8, 17.5], fov: [13, 10.5] },
      { at: -1.84, yard: true, track: true, from: [23.4, 28, 1.4], to: [29, 29, 1.3], look: [0.6, 0, 2.1], lookTo: [1, 0, 2.2], fov: [17, 16] },
      { at: -0.5, yard: true, track: true, from: [35, 33, 1.3], to: [34, 36, 1], look: [1.5, 0, 2.3], lookTo: [1, 0, 2], fov: [21, 30] },
      { at: 0.6, yard: true, track: true, from: [32.6, 42.4, 0.7], to: [31.6, 43, 0.9], look: [0.4, 0, 1.2], lookTo: [0, 0, 1.6], fov: [58, 48] },
      { at: 1.24, yard: true, track: true, from: [23.5, 41.6, 0.9], to: [24.6, 41.2, 1.4], look: [0, 0, 2], lookTo: [0, 0, 2.2], fov: [50, 21] },
      { at: 1.82, yard: true, from: [32, 45.8, 1.3], to: [30.8, 46, 1.2], look: [58.8, 40.4, 16.5], lookTo: [59.2, 40.3, 16.4], fov: [20, 13] },
      { at: 2.78, yard: true, track: true, from: [21.6, 47.5, 1.3], to: [22.9, 47.1, 0.8], look: [0, 0, 2.9], lookTo: [0, 0, 2.6], fov: [14, 22], roll: [-0.06, 0.09] },
      { at: 3.52, yard: true, track: true, from: [20.4, 37, 0.6], to: [21.2, 35.8, 3.6], look: [0.6, 0, 1.6], lookTo: [1, 0.6, 1.1], fov: [42, 47] },
      { at: 4.42, yard: true, from: [29.4, 33.8, 0.7], to: [28, 33.6, 1.2], look: [26.2, 42, 1.7], lookTo: [26, 42, 2.3], fov: [44, 40] },
      { at: 5.64, yard: true, from: [31.2, 34.6, 0.7], to: [30, 33.4, 1.1], look: [24.6, 42.6, 2.3], lookTo: [24.8, 42.6, 2.6], fov: [46, 42] },
    ],
  },
  stood: M.stood, calm: [M.stood, 5.6],
  cues: [[-3.85, 'm'], [-2.52, 'k', 0.45, 1.1], [-1.4, 's', 0.6, 0.9], [-1.2, 's', 0.64, 1], [-0.98, 's', 0.68, 0.95], [-0.53, 's', 0.76, 1.05], [-0.36, 's', 0.82, 0.96], [-0.2, 's', 0.9, 1], [0.05, 's', 1, 1.08], [0.27, 's', 1, 0.94], [0.32, 'v', 0.9], [M.roof - 0.02, 'd', 0.8, 1.15], [M.off - 0.02, 'v', 1, 0.95], [M.rock - 0.02, 'd', 0.6, 1.12], [2.16, 's', 0.6, 1], [2.38, 's', 0.64, 0.95], [2.48, 'k', 0.7], [M.dive - 0.02, 'v', 1.1, 0.9], [M.land - 0.03, 'd', 1.1], [M.land + 0.08, 'k', 0.9, 0.9], [4.6, 'r', 0.7]],
  say: [[0.11, 's', 0.9, 0.95], [0.19, 's', 0.8, 1.05], [0.265, 's', 0.8, 1], [C.rake - 0.012, 't', 1.1], [0.52, 's', 0.8, 1.05], [0.6, 's', 0.9, 0.95], [C.spring - 0.01, 'v', 0.9, 1.1], [C.cut[2] - 0.012, 'u', 1.3]],
  hits: [...C.cut],
  talk: { cuts: [
    { at: 0, from: 0.5, to: 0.2, far: [2.5, 2.3], up: [0.1, 0.16], aim: 0.55, fov: [44, 42], side: 1 },
    { at: 0.32, from: -0.1, to: 0.25, far: [2.35, 2.25], up: [0.1, 0.16], aim: 0.5, fov: [44, 42], side: 1 },
    { at: 0.63, from: 0.28, to: 0.12, far: [2, 1.75], up: [0.12, 0.1], aim: 0.6, fov: [43, 39], side: -1 },
    { at: 0.787, from: 0.36, to: 0.16, far: [2.55, 2.25], up: [0.16, 0.24], aim: 0.7, fov: [56, 50], side: 1 },
  ], size: 4.9, top: 0.3 },
  draw(pen, r) {
    const { i } = r, root = r.view.root.position; leaves(pen, r); if (i < M.glide && pen.often(16)) { const p = r.yard(12 + 26 * Math.random(), 24 + 20 * Math.random(), 0.3); pen.smoke('dust', p.x, p.y, p.z, 1, 1, 1.5, 1.6, { x: 5, y: 0.3, z: 0 }); }
    // Mắt loé giữa thân trúc trên nóc vách
    const eye = bump(i, -2.56, -2.48, -2.14, -2.06) + bump(i, 2.42, 2.5, 2.7, 2.8); if (eye > 0) for (const e of [-1, 1]) { const p = r.joint('head', e * 0.5, 0.28, -1.4); pen.sprite('flare', p.x, p.y, p.z, { size: 0.85 * eye, k: eye, hot: 0xfff0b0, body: 0xff8a1e, seed: e + 3 }); }
    // Đá vụn lăn xuống mép vách theo từng bước
    if (i < M.jump && i > M.glide && r.every(M.glide + 0.2, M.jump, 0.2) >= 0) { pen.smoke('dust', root.x, root.y + 0.2, root.z, i > M.burst ? 7 : 2, 2, 1.3, 1); burst(pen, 'rock', { x: root.x, y: root.y, z: root.z + 2.4 }, { n: i > M.burst ? 6 : 3, hex: [0x9a6040, 0x7a4630], speed: 2, up: 2.5, size: 0.2, life: 1.4, area: 1.2, floor: -9 }); }
    if (r.at(M.jump + 0.02)) { burst(pen, 'rock', root, { n: 14, hex: [0x7a4630, 0x5c3526], speed: 5, up: 5, size: 0.42, life: 1.5, area: 1.4, floor: -9 }); pen.smoke('dust', root.x, root.y + 0.3, root.z, 16, 4, 1.8, 1.2); }
    // Nóc cổng: rơm và phên trúc tung lên
    if (r.at(M.roof)) { r.shake(0.9, root); const p = { x: root.x, y: root.y + 0.1, z: root.z + 0.6 }, dir = { x: 5, y: 0, z: -3 }; burst(pen, 'rock', p, { n: 26, hex: STRAW, speed: 5, up: 11, size: 0.4, life: 1.5, area: 2.6, dir, flat: 0.16, floor: 0.05 }); burst(pen, 'leaf', p, { n: 36, hex: STRAW, speed: 7, up: 9, size: 0.8, life: 1.6, area: 3, dir, floor: 0.05 }); pen.smoke('dust', p.x, p.y, p.z, 24, 6, 1.7, 1.1); }
    if (r.at(M.off + 0.02)) { burst(pen, 'leaf', root, { n: 16, hex: STRAW, speed: 5, up: 7, size: 0.7, life: 1.3, area: 2, dir: { x: -2, y: 0, z: -4 }, floor: 0.05 }); pen.smoke('dust', root.x, root.y + 0.2, root.z, 10, 5, 1.5, 0.9); }
    if (r.at(M.rock)) { r.shake(0.7, root); burst(pen, 'rock', { x: root.x - 2.6, y: root.y - 1, z: root.z }, { n: 12, hex: [0x9a6040, 0x7a4630, 0xa87048], speed: 3, up: 0.6, size: 0.24, life: 1.1, area: 1.6, dir: { x: -3, y: 0, z: 0 }, floor: -9 }); pen.smoke('dust', root.x, root.y, root.z, 10, 5, 1.5, 0.7); }
    if (r.at(M.dive + 0.03)) { burst(pen, 'rock', root, { n: 12, hex: [0x9a6040, 0x7a4630], speed: 5, up: 1.5, size: 0.28, life: 1.2, area: 1.5, floor: -9 }); pen.smoke('dust', root.x + 1, root.y + 0.3, root.z, 16, 6, 1.8, 0.9); }
    // Giữa cú vồ quay chậm: móng ánh lên, lá bị gió cuốn theo
    const dive = bump(i, 2.95, 3.1, 3.5, 3.68); if (dive > 0) for (const n of ['fiL', 'fiR']) for (let j = 0; j < 4; j++) { const p = r.joint(n, (j - 1.5) * 0.28, 0.02, -0.62); pen.sprite('glow', p.x, p.y, p.z, { size: 0.17, k: 0.5 * dive, hot: 0xffe0b0, body: RED, seed: j }); }
    // Chạm đất, trượt, cày bốn rãnh
    if (r.at(M.land)) { r.shake(1.1, root); pen.smoke('dust', root.x - 1.5, 0.3, root.z, 30, 6, 2, 1.2); burst(pen, 'rock', { x: root.x - 1.6, y: 0.1, z: root.z }, { n: 16, hex: [DIRT, 0x7a4630], speed: 5, up: 7, size: 0.4, life: 1.2, area: 1.6, dir: { x: -6, y: 0, z: 0 }, floor: 0.05 }); }
    const skid = bump(i, M.land, M.land + 0.04, M.stop - 0.16, M.stop); furrows(pen, r);
    if (skid > 0) for (const n of ['fiL', 'fiR', 'foL', 'foR']) { const p = r.joint(n), hand = n[0] === 'f' && n[1] === 'i'; if (pen.often(60 * skid)) pen.smoke('dust', p.x, 0.25, p.z, 2, 3.5, 1.5, 0.9, { x: -3, y: 1.6, z: -1 }); if (hand) pen.sparks(p.x, 0.15, p.z, { n: Math.ceil(5 * skid), speed: 9, spread: 0.45, dir: { x: -1, y: 0.6, z: 0.1 }, hex: 0xff8a3a, life: 0.45, floor: 0.02, trail: 0.07 }); }
    whirl(pen, { x: r.x, y: 0, z: r.z }, i - (M.stop - 0.25), 1.25, 20, 4, 31);
    // ── Lúc nói ──
    const p0 = pace(C.rake), rake = since(r, C.rake);
    if (rake >= 0) {
      const at = r.near(p0.x - 1.75, -p0.y + 3.1, 0), k = clamp(rake / ((C.raked - C.rake) * r.secs)); pen.decal('claw', { x: at.x, y: r.floor(at.x, at.z) + 0.03, z: at.z, yaw: r.yaw + Math.PI - 0.42, r: 0.95, len: 2.7, grow: k * 1.2, k: 1, hot: HOT, body: INK, heat: 2.3 * Math.exp(-rake * 0.55), n: 4, seed: 5 });
      if (k < 1) { const c = r.joint('fiR', 0, 0, -0.5); pen.sparks(c.x, 0.12, c.z, { n: 7, speed: 9, spread: 0.5, dir: { x: 0, y: 0.7, z: -1 }, hex: 0xff7a3a, life: 0.5, floor: 0.02, trail: 0.08 }); if (pen.often(50)) pen.smoke('dust', c.x, 0.2, c.z, 2, 2.6, 1.2, 0.8); }
      if (r.on(C.rake)) { r.shake(0.35, at); burst(pen, 'rock', { ...at, y: 0.1 }, { n: 10, hex: [DIRT, 0x7a4630], speed: 2.2, up: 5, size: 0.15, life: 0.8, area: 0.8, floor: 0.05 }); }
      whirl(pen, { x: r.x + p0.x * 0.5, y: 0, z: r.z }, rake - 0.1, 1.5, 34, 4.6, 12);
    }
    for (const [n, c] of C.cut.entries()) {
      const age = since(r, c); if (age < -0.01) continue;
      if (n < 2) claws(pen, r, 4.3, age + 0.03, n ? -1 : 1, 6.5, n * 7); else for (const e of [1, -1] as const) claws(pen, r, 3.2, age + 0.05, e, 7.2, 20 + e * 5, 0.07);
      if (r.on(c)) for (const q of n === 0 ? ['fiR'] : n === 1 ? ['fiL'] : ['fiL', 'fiR']) { const p = r.joint(q, 0, 0, -0.5); pen.sparks(p.x, p.y, p.z, { n: 22, speed: 13, spread: 0.55, dir: { x: 0, y: n < 2 ? 0.1 : 0.6, z: 1 }, hex: 0xff6a3a, life: 0.5, floor: 0.02, trail: 0.08 }); }
    }
    // Cú cuối nện xuống: ba đường vuốt xé sân chạy về phía đội
    const tear = since(r, C.cut[2]);
    if (tear >= 0) {
      const k = 1 - (1 - clamp(tear / 0.5)) ** 2; for (const e of [-1, 0, 1]) { const at = r.near(e * 1.5, 2.6, 0); pen.decal('claw', { x: at.x, y: r.floor(at.x, at.z) + 0.03, z: at.z, yaw: r.yaw - e * 0.2, r: e ? 0.95 : 1.25, len: e ? 13 : 17, grow: k, k: 1, hot: HOT, body: INK, heat: 2.6 * Math.exp(-tear * 0.9), n: e ? 3 : 4, seed: 40 + e }); if (k < 0.97) { const a = r.yaw - e * 0.2, d = k * (e ? 13 : 17), q = { x: at.x - Math.sin(a) * d, z: at.z - Math.cos(a) * d }; pen.sparks(q.x, 0.2, q.z, { n: 6, speed: 8, spread: 0.6, dir: { x: -Math.sin(a), y: 0.9, z: -Math.cos(a) }, hex: 0xff6a3a, life: 0.5, floor: 0.02, trail: 0.07 }); if (pen.often(22)) pen.smoke('dust', q.x, 0.25, q.z, 1, 2.5, 1.2, 0.7); } }
      const mid = r.near(0, 2.4, 0.03); pen.decal('crack', { ...mid, y: r.floor(mid.x, mid.z) + 0.02, r: mix(1.5, 3.9, clamp(tear / 0.12)), k: 1, hot: HOT, body: INK, heat: 1.8 * Math.exp(-tear * 1.6), seed: 8 });
      if (r.on(C.cut[2])) { r.shake(1.2, mid); for (const e of [-3.4, 3.4]) { const q = r.near(e, 0.6, 0); pen.smoke('dust', q.x, 0.25, q.z, 7, 3.5, 1.4, 0.7); } burst(pen, 'rock', { ...mid, y: 0.1 }, { n: 14, hex: [DIRT, 0x7a4630], speed: 3.5, up: 4, size: 0.24, life: 0.8, area: 1.8, floor: 0.05 }); }
      whirl(pen, { x: r.x, y: 0, z: r.z }, tear, 1.4, 24, 5, 50);
    }
  },
};
