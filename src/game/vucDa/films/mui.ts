import * as THREE from 'three';
import type { Brush, V3 } from '../art/kit';
import { C, LEDGES, M } from '../bosses/mui_phim';
import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/**
 * "Chúa núi": sân tuyết vắng, đâu đó đá nứt; trên đỉnh vách trái một bóng sừng đứng chắn nắng nhìn xuống. Nó nhảy từng gờ băng như dê núi, gờ nào đạp xong cũng vỡ, rồi bay vượt cả sân và cắm sừng xuống như thiên thạch: hố băng, một vòng gai băng bung lên.
 * Nói "Không ai rời núi của ta mà còn sống": đập tay trái, tay phải cho hai hàng gai chạy chặn hai bên, đứng thẳng dậy thành ngọn núi, rồi bổ xuống cho băng mọc thành vòng khoá cả sân. Gai là băng thật: mọc từ dưới đất, đứng tới cuối phim rồi lún xuống.
 */
const HOT = 0xe6f8ff, BLUE = 0x3f9fe0, ICE = 0x86c8ee, PALE = 0xc8e8fa, FLOOR = 0x7fb6d8, TAU = Math.PI * 2;
/** Mở màn trước giờ 0 mấy giây. */ const OPEN = 3.9; /** Lúc tảng băng rơi khỏi vách báo trước. */ const OMEN = -3.38; /** Gai lún xuống trong quãng này. */ const MELT = [6.85, 7.38] as const;
/** Đã mấy giây kể từ phần `c` của câu, tính tiếp sau khi nói xong; âm: chưa tới. */
const since = (r: Reel, c: number) => (r.say >= 0 ? (r.say - c) * r.secs : r.i >= M.hush - 0.01 ? (1 - c) * r.secs + r.i - M.hush : -1);
/** Băng mọc: vọt quá cỡ rồi rụt về. */
const grow = (q: number) => (q <= 0 ? 0 : q < 0.1 ? 1.22 * span(q, 0, 0.1) : 1 + 0.22 * Math.exp(-9 * (q - 0.1)) * Math.cos(20 * (q - 0.1)));
const gone = (i: number) => 1 - span(i, MELT[0], MELT[1]);
const _m = new THREE.Vector3(), mouth = (r: Reel) => r.view.mouth!(_m);

// ───────────────────────── Chỗ mọc của băng (toạ độ sân) ─────────────────────────

interface Spike { x: number; y: number; h: number; w: number; /** Mọc sau bao nhiêu giây. */ at: number; /** Ngả về hướng nào (rad quanh trục đứng), ngả bao nhiêu. */ to: number; lean: number; ry: number; tone: number }
const spike = (x: number, y: number, h: number, w: number, at: number, to: number, lean: number, seed: number): Spike => ({ x, y, h, w, at, to, lean, ry: rnd(seed, 3) * TAU, tone: 0.82 + 0.34 * rnd(seed, 4) });
/** Hai hàng gai chạy từ hai bàn tay ra sát hai mép sân. */
const ROWS = [1, -1].map((e) => Array.from({ length: 14 }, (_, n) => { const d = 1.3 + n * 1.22, u = n / 13; return spike(26 + e * (3.2 + d), 37.2 - 2.6 * Math.sin(u * 1.5) + (rnd(n, e + 5) - 0.5) * 0.9, 1.5 + 2.3 * u + 0.8 * rnd(n, e + 8), 2.1 + 1.5 * u, 0.03 + d / 38, e > 0 ? Math.PI / 2 : -Math.PI / 2, 0.24, n + e * 31); }));
/** Hai cánh cung băng lớn nối đầu hai hàng gai, vòng về phía đội rồi khép lại sau lưng đội. */
const LOCK = [1, -1].flatMap((e) => Array.from({ length: 17 }, (_, n) => { const u = (n + 0.5) / 17, a = mix(0.32, Math.PI - 0.06, u), R = 17.2 + (rnd(n, e) - 0.5) * 1.4; return spike(26 + e * Math.sin(a) * R * 1.02, 24 + Math.cos(a) * 14.6, 3.6 + 2.6 * rnd(n, e + 2) + (n % 3 === 0 ? 1.6 : 0), 4.2 + 1.8 * rnd(n, e + 3), 0.05 + 0.5 * u, e * a, 0.16 - 0.3 * rnd(n, 9), n + e * 57); }));
/** Vòng gai quanh hố: phía đội thấp để không che thân. */
const RING = Array.from({ length: 22 }, (_, n) => { const a = (n / 22) * TAU, R = n % 2 ? 5.1 : 4.1, front = span(-Math.cos(a), 0.1, 0.75); return spike(26 + Math.sin(a) * R * 1.08, 40 + Math.cos(a) * R, (n % 2 ? 2.5 : 1.7) * (0.8 + 0.5 * rnd(n, 2)) * (1 - 0.68 * front), 2.4 * (1 - 0.4 * front), 0.02 + 0.06 * (n % 2), a, 0.5, n + 90); });
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
/** Trục để ngả một tinh thể về hướng `to`. */
const tilt = (to: number, lean: number) => { _e.set(-lean * Math.cos(to), 0, -lean * Math.sin(to)); return _e; };
function stand(pen: Brush, r: Reel, s: Spike, age: number, heat = 0.7) {
  const k = grow(age - s.at); if (k <= 0) return; const sink = gone(r.i); if (sink <= 0.01) return; const p = r.yard(s.x, s.y, 0), t = tilt(s.to, s.lean);
  pen.solid('crystal', { x: p.x, y: r.floor(p.x, p.z) - 0.12 - 0.5 * s.h * (1 - sink), z: p.z, s: [s.w * (0.6 + 0.4 * Math.min(1, k)), s.h * k * (0.35 + 0.65 * sink), s.w * (0.6 + 0.4 * Math.min(1, k))], rx: t.x, ry: s.ry, rz: t.z, hex: ICE, tone: s.tone, glow: HOT, heat: heat * (0.35 + 1.3 * Math.exp(-(age - s.at) * 3)) });
}

// ───────────────────────── Mảnh vỡ ─────────────────────────

/** Mảnh băng bắn lên theo cung ném rồi nảy trên sàn; `dir`: phần thêm theo hướng lao. */
function shards(pen: Brush, r: Reel, at: V3, n: number, speed: number, up: number, size: number, life: number, dir: V3 = { x: 0, y: 0, z: 0 }, lump = 0.35) {
  const p = { ...at }, seed = p.x * 1.7 + up; pen.play(life, (q) => { for (let j = 0; j < (pen.calm ? n / 2 : n); j++) {
    const a = j * 2.4 + seed, e = rnd(j, seed), v = speed * (0.35 + 0.85 * e), x = p.x + (Math.cos(a) * v + dir.x) * q, z = p.z + (Math.sin(a) * v + dir.z) * q, y = p.y + (up * (0.45 + 0.75 * rnd(j, 5)) + dir.y) * q - 11 * q * q, g = r.floor(x, z) + 0.05, s = size * (0.45 + 0.9 * rnd(j, 6)) * (1 - span(q, life * 0.72, life));
    if (rnd(j, 7) < lump) pen.solid('rock', { x, y: Math.max(g, y), z, s: s * 0.5, rx: q * (5 + 6 * e) + j, ry: j, hex: j % 2 ? PALE : ICE, glow: HOT, heat: 0.3 }); else pen.solid('blade', { x, y: Math.max(g, y), z, s: [s * 1.1, s, s * 1.1], rx: q * (6 + 7 * e) + j, ry: j * 1.7, rz: y < g ? 1.45 : j + q * 5, hex: ICE, glow: HOT, heat: 0.6 });
  } });
}
const puff = (pen: Brush, p: V3, n: number, R: number, v: number, size: number, life: number, y = 0.3) => { for (let j = 0; j < n; j++) { const a = (j / n) * TAU; pen.smoke('snow', p.x + Math.cos(a) * R, p.y + y, p.z + Math.sin(a) * R, 1, 1, size, life, { x: v * Math.cos(a), y: 0.7, z: v * Math.sin(a) }); } };

// ───────────────────────── Gờ băng trên vách ─────────────────────────

/** Các khối của một gờ băng: lệch khỏi chỗ chân (x ra khỏi vách, y dọc vách, h), cỡ. Mặt trên bằng với móng. */
const SHELF: readonly (readonly [number, number, number, number, number, number])[] = [[-0.3, 0, -0.85, 2.5, 1, 2.7], [-1.3, -2.3, -1.15, 2.1, 1.25, 1.7], [-1.3, 2.3, -1.05, 2.1, 1.15, 1.7], [-1.6, 0.2, -2.3, 2.5, 1.7, 2.6], [-2.1, -1.5, -3.3, 2, 1.9, 1.8], [-2.1, 1.6, -3.5, 2, 1.9, 1.8], [-2.3, 0, -4.9, 1.8, 2.3, 1.9]];
function ledges(pen: Brush, r: Reel) {
  const i = r.i; for (const [n, l] of LEDGES.entries()) {
    const q = i - l.off, hit = i - l.on, sag = hit > 0 ? 0.03 * Math.exp(-hit * 9) * Math.sin(hit * 50) : 0; if (q > 1.9) continue;
    for (const [j, [x, y, h, a, b, c]] of SHELF.entries()) {
      const late = 0.05 * j + 0.1 * rnd(j, n), f = Math.max(0, q - late), p = r.yard(l.x + x + 2.6 * f * (0.5 + rnd(j, n + 3)), l.y + y + 1.2 * f * (rnd(j, n + 5) - 0.5), l.h + h + sag - 14 * f * f), g = p.y < r.y - 0.4; if (g) continue;
      pen.solid('rock', { x: p.x, y: p.y, z: p.z, s: [a, b, c], ry: 0.5 * rnd(j, n + 7) + 1.4 * f, rx: 2.4 * f * (rnd(j, n + 9) - 0.3), rz: -2.2 * f * rnd(j, n + 11), hex: j === 0 ? PALE : ICE, tone: 0.85 + 0.25 * rnd(j, n), glow: HOT, heat: 0.18 });
    }
    // Phiến băng phẳng nằm trên cùng: móng đặt sát mặt phiến, không lơ lửng trên khối đá gồ ghề
    { const f = Math.max(0, q), p = r.yard(l.x - 0.2 + 1.6 * f, l.y, l.h - 0.4 + sag - 14 * f * f); if (p.y > r.y) pen.solid('column', { x: p.x, y: p.y, z: p.z, s: [22, 0.8, 23], ry: 0.4 * n, rx: 0.9 * f, rz: -1.8 * f, hex: PALE, tone: 0.92, glow: HOT, heat: 0.14 });
      for (let j = 0; j < 11; j++) { const a = (j / 11) * TAU + 0.3 * rnd(j, n + 31), R = 2.75 + 0.3 * rnd(j, n + 32), e = r.yard(l.x - 0.2 + Math.sin(a) * R + 2 * f * rnd(j, n + 33), l.y + Math.cos(a) * R, l.h - 0.28 + sag - (12 + 4 * rnd(j, n + 34)) * f * f), k = 0.42 + 0.3 * rnd(j, n + 35); if (e.y > r.y) pen.solid('rock', { x: e.x, y: e.y, z: e.z, s: [1.5 * k, k, 1.4 * k], ry: a * 2 + 2 * f, rx: 3 * f, hex: j % 3 ? PALE : ICE, tone: 0.85 + 0.25 * rnd(j, n + 36), glow: HOT, heat: 0.16 }); } }
    // Thạch nhũ treo dưới gờ
    for (let j = 0; j < 7; j++) { const f = Math.max(0, q + 0.03 - 0.03 * j), h = l.h - 1.5 - 0.5 * (j % 3) - 15 * f * f, p = r.yard(l.x + 0.9 - 0.45 * (j % 4) + 1.6 * f, l.y - 2.7 + 0.9 * j, h); if (p.y < r.y) continue; pen.solid('crystal', { x: p.x, y: p.y, z: p.z, s: [1.1, -(1.3 + 1.3 * rnd(j, n + 2)), 1.1], ry: j, hex: ICE, glow: HOT, heat: 0.4 }); }
    // Chỗ đạp: nhũ băng bắn ra khỏi vách
    if (q > -0.02) for (let j = 0; j < 7; j++) { const k = grow(q + 0.03 - 0.02 * j) * (1 - span(q, 1.3, 1.8)); if (k <= 0) continue; const y = l.y - 3 + j, h = l.h - 0.4 + 1.5 * rnd(j, n + 20), p = r.yard(wallX(h) - 0.5, y, h); pen.solid('crystal', { x: p.x, y: p.y, z: p.z, s: [1.5, (1.9 + 1.6 * rnd(j, n + 21)) * k, 1.5], rz: -1.15 + 0.4 * rnd(j, n + 22), rx: 0.5 * (rnd(j, n + 23) - 0.5), ry: 0, hex: ICE, glow: HOT, heat: 0.5 + 1.2 * Math.exp(-4 * Math.max(0, q)) }); }
    if (r.at(l.on)) { const p = r.yard(l.x, l.y, l.h); r.shake(0.45, p); shards(pen, r, p, 16, 5, 5, 0.75, 1.4, { x: 3, y: 0, z: 0 }); puff(pen, p, 10, 1.4, 6, 1.1, 0.7); pen.sparks(p.x, p.y + 0.2, p.z, { n: 34, speed: 9, spread: 0.9, hex: 0xbfe8ff, grav: 6, life: 0.9, size: 0.035, area: 1.5, trail: 0.03 }); }
    if (r.at(l.off)) { const p = r.yard(l.x - 1, l.y, l.h); r.shake(0.35, p); shards(pen, r, p, 14, 4, 2, 0.9, 1.6, { x: 2, y: 0, z: 0 }, 0.6); puff(pen, p, 8, 1.6, 4, 1.3, 0.9, -0.3); }
  }
}
/** Mặt vách trái ở độ cao `h` (x sân), đo bằng doc-cao. */
const wallX = (h: number) => -0.3 - h * 0.31;

// ───────────────────────── Phim ─────────────────────────

/** Tảng băng rơi khỏi vách báo trước. */
function omen(pen: Brush, r: Reel) {
  const q = r.i - OMEN; if (q > 1.5) return; const at = [[0, 9.4, 1.5], [1.5, 10.2, 0.9], [-1.3, 10.6, 1.1]] as const;
  for (const [j, [y, h, s]] of at.entries()) { const f = Math.max(0, q - 0.06 * j), p = r.yard(-2.4 + 2.9 * f, 27 + y + 0.3 * f, h - 11 * f * f), g = r.floor(p.x, p.z); if (p.y > g - 0.2 && f < 1) pen.solid('rock', { x: p.x, y: p.y + (q < 0 ? 0 : 0.03 * Math.sin(q * 60) * Math.exp(-q * 4)), z: p.z, s: s * 0.9, rx: 4 * f, rz: -5 * f, ry: j, hex: ICE, glow: HOT, heat: 0.3 }); }
  if (r.at(OMEN)) { const p = r.yard(-2.2, 27.4, 9.6); pen.smoke('snow', p.x, p.y, p.z, 8, 2, 1.1, 1); shards(pen, r, p, 8, 2, 1, 0.5, 1.4, { x: 2, y: 0, z: 0 }); }
  if (r.at(OMEN + 0.9)) { const p = r.yard(0.6, 27.4, 0); r.shake(0.15, p); puff(pen, p, 9, 0.5, 3.5, 1.2, 1.1); shards(pen, r, p, 9, 3, 4, 0.5, 1); }
}
function draw(pen: Brush, r: Reel) {
  const i = r.i, body = r.view.root.position; omen(pen, r); if (i < M.k3 + 2) ledges(pen, r);
  // Tuyết bay là là trên sân vắng, rắc từ đỉnh vách xuống
  if (i < M.land) for (let n = pen.often(i < M.walk ? 22 : 9); n > 0; n--) { const p = r.yard(4 + 40 * Math.random(), 12 + 26 * Math.random(), 0.15); pen.smoke('snow', p.x, p.y, p.z, 1, 0.5, 1.5, 1.9, { x: 3.4, y: 0.15, z: -0.8 }); }
  if (i > M.walk && i < M.go + 0.2) for (let n = pen.often(16); n > 0; n--) { const p = r.yard(-7.5 + Math.random(), 8 + 12 * Math.random(), 19.3); pen.smoke('snow', p.x, p.y, p.z, 1, 0.6, 1.3, 1.5, { x: 2.6, y: -1.6, z: 0 }); }
  // Hơi thở trên đỉnh lạnh
  if (i > M.lip - 0.2 && i < M.go && pen.often(26 * bump(i, M.look, M.look + 0.12, M.look + 0.3, M.look + 0.45) + 5)) breath(pen, r, 0.95);
  if (r.at(M.lip - 0.02) || r.at(M.lip - 0.5)) { const p = r.yard(-8.4, 14, 20.4); shards(pen, r, p, 6, 2, 1.5, 0.4, 1.6, { x: 3, y: 0, z: 0 }, 0.5); pen.smoke('snow', p.x, p.y, p.z, 5, 1.6, 1, 1); }
  if (r.at(M.go)) { const p = r.yard(-8.2, 14.2, 20.5); r.shake(0.25, p); shards(pen, r, p, 16, 4, 2, 0.8, 1.8, { x: 4, y: 0, z: 0 }, 0.6); puff(pen, p, 10, 1.6, 4.5, 1.4, 1); }
  // Cú nhảy lớn: băng vụn còn bám rơi lại phía sau
  if (i > M.k3 && i < M.land - 0.1) { const p = r.joint('body'); if (pen.often(46)) pen.sparks(p.x, p.y, p.z, { n: 4, speed: 2, spread: 1, hex: 0xd8f2ff, grav: 7, life: 1, size: 0.04, area: 1.7, trail: 0.03 }); if (i > 2.78) { const h = r.joint('head', 0, 0.6, -0.8); pen.smoke('snow', h.x, h.y, h.z, 2, 0.8, 0.9, 0.5); } }
  // Bóng nó lướt qua sân theo đúng hướng nắng
  if (i > M.k3 && i < M.land) { const h = Math.max(0, body.y + 1.6 - r.y), x = body.x + 0.714 * h, z = body.z - 0.5 * h; pen.decal('shade', { x, y: r.floor(x, z) + 0.03, z, r: 3.6 + 0.1 * h, k: 0.8 * span(i, M.k3, M.k3 + 0.3) * (1 - span(i, M.land - 0.1, M.land)), heat: 0, grow: 1, hot: 0x000000, body: 0x06121e }); }
  crater(pen, r);
  // Rút sừng: tảng băng bật theo
  if (r.at(M.tug)) { const p = r.near(-2.6, 1, 0.1); shards(pen, r, p, 8, 2.5, 3, 0.5, 0.8); }
  if (r.at(M.free)) { const p = mouth(r), at = { x: p.x, y: Math.max(r.y + 0.3, p.y - 0.8), z: p.z }; r.shake(0.55, p); shards(pen, r, at, 20, 3.5, 8.5, 0.75, 1.3, { x: 3, y: 0, z: -2.5 }, 0.3); puff(pen, at, 8, 0.8, 4, 0.9, 0.6); pen.sparks(at.x, at.y, at.z, { n: 46, speed: 10, spread: 0.7, dir: { x: 0, y: 1, z: 0 }, hex: 0xd8f2ff, grav: 9, life: 1, size: 0.04, floor: r.y, trail: 0.04 }); }
  // Rũ tuyết
  if (i > M.shake && i < M.still) for (let n = pen.often(95); n > 0; n--) { const s = Math.random() < 0.5 ? -1 : 1, p = r.joint(Math.random() < 0.4 ? 'head' : 'chest', s * 1.1, 0.6 * Math.random(), 0); pen.smoke('snow', p.x, p.y, p.z, 2, 1.4, 0.8, 0.7, { x: -s * (4 + 5 * Math.random()), y: 1.5, z: 1 }); pen.sparks(p.x, p.y, p.z, { n: 4, speed: 8, spread: 0.6, dir: { x: -s, y: 0.5, z: 0.1 }, hex: 0xf0faff, grav: 8, life: 0.8, size: 0.045, floor: r.y, trail: 0.02 }); }
  if (r.at(M.still + 0.12)) for (let n = 0; n < 3; n++) breath(pen, r, 0.8);
  speak(pen, r);
}
/** Hơi lạnh xì ra hai bên mũi, chúc xuống để không che mặt. */
function breath(pen: Brush, r: Reel, size: number) { const p = mouth(r), a = r.view.root.rotation.y, s = Math.sin(a), c = Math.cos(a); for (const k of [-1, 1]) pen.smoke('steam', p.x + k * 0.55 * c - s * 0.3, p.y - 0.35, p.z - k * 0.55 * s - c * 0.3, 1, 0.3, size, 0.55, { x: k * 3.6 * c - s * 1.6, y: -1.7, z: -k * 3.6 * s - c * 1.6 }); }

/** Cú cắm sừng: hố băng, sàn nứt toả, vòng gai bung lên. */
function crater(pen: Brush, r: Reel) {
  const q = r.i - M.land; if (q < 0) return; const c = r.yard(26.4, 40, 0), y = r.y + 0.04, fade = gone(r.i);
  if (r.at(M.land)) {
    const p = r.yard(28.2, 40.5, 0.1); r.shake(1.5, c); shards(pen, r, p, 40, 7, 12, 1.05, 1.7, { x: 1, y: 0, z: -4.5 }, 0.3); puff(pen, p, 16, 1.6, 10, 1.3, 0.7);
    pen.sparks(p.x, p.y + 0.3, p.z, { n: 90, speed: 17, spread: 0.8, hex: 0xd8f2ff, grav: 11, life: 1.1, size: 0.05, floor: r.y, trail: 0.06 });
    pen.play(0.22, (a) => pen.sprite('flare', p.x, p.y + 0.5, p.z, { size: 4.2 * (1 - a / 0.22), k: 0.9 * (1 - a / 0.22), hot: 0xffffff, body: BLUE, seed: 2 }));
    pen.play(0.9, (a) => { const u = 1 - (1 - a / 0.9) ** 2, k = (1 - a / 0.9) ** 1.1; pen.wall('snow', { x: c.x, y: r.y, z: c.z, yaw: 0, r: 3 + 8 * u, arc: TAU, h: 1.5 * k + 0.1, lean: 1, k: 0.5 * k, seed: 2, hot: HOT, body: 0xbcdcf0 }); pen.decal('shock', { x: c.x, y: y + 0.02, z: c.z, r: 3 + 19 * u, k: 0.7 * k, seed: 4, hot: HOT, body: FLOOR }); });
  }
  if (r.at(M.down)) { const p = r.yard(24.4, 39.4, 0.1); r.shake(0.8, p); puff(pen, p, 9, 1, 6, 1.1, 0.6); shards(pen, r, p, 12, 4, 5, 0.6, 1, { x: -2, y: 0, z: -2 }); }
  pen.decal('frost', { x: c.x, y, z: c.z, r: 10 * (1 - (1 - clamp(q / 0.35)) ** 2), seed: 2, k: 0.85 * fade, hot: HOT, body: FLOOR, heat: 0.3 + 0.8 * Math.exp(-q * 2) });
  pen.decal('crack', { x: c.x, y: y + 0.01, z: c.z, r: 8.5, seed: 7, grow: clamp(q / 0.14), k: 0.95 * fade, hot: HOT, body: 0x1b4a72, heat: 0.25 + 1.4 * Math.exp(-q * 2.2) });
  // Miệng hố: tấm băng sàn bị hất vểnh ra ngoài
  const up = grow(q); for (let n = 0; n < 15; n++) { const a = (n / 15) * TAU + 0.2, R = 2.9 + 0.5 * rnd(n, 4), p = r.yard(26.4 + Math.sin(a) * R * 1.1, 40 + Math.cos(a) * R, 0), t = tilt(a, 0.55 + 0.3 * rnd(n, 5)); pen.solid('rock', { x: p.x, y: r.y - 0.1 - 0.5 * (1 - fade), z: p.z, s: [0.95 + 0.4 * rnd(n, 6), 0.34 * up * fade + 0.01, 0.85], rx: t.x, rz: t.z, ry: 0, hex: n % 2 ? PALE : ICE, glow: HOT, heat: 0.25 }); }
  for (const s of RING) stand(pen, r, s, q, 0.6);
}

/** Lúc nói: hai hàng gai chặn hai bên, sương tuôn khỏi ngọn núi sống, rồi vòng băng khoá sân. */
function speak(pen: Brush, r: Reel) {
  if (r.say < 0 && r.i < M.hush - 0.01) return; const s = r.say;
  for (const [n, c] of [C.hitL, C.hitR].entries()) {
    const q = since(r, c), e = n ? -1 : 1; if (q <= 0) continue; for (const o of ROWS[n]) stand(pen, r, o, q, 0.8);
    if (r.on(c)) { const p = r.yard(26 + e * 2.8, 37.3, 0.1); r.shake(0.7, p); shards(pen, r, p, 20, 5, 6.5, 0.8, 1.2, { x: e * 4, y: 0, z: 0 }); puff(pen, p, 10, 0.7, 6, 1.3, 0.8); pen.sparks(p.x, p.y + 0.2, p.z, { n: 40, speed: 11, spread: 0.8, hex: 0xd8f2ff, grav: 8, life: 0.8, size: 0.045, floor: r.y, trail: 0.05 }); }
    const d = clamp((q - 0.03) * 38, 0, 18); if (d < 18) { const p = r.yard(26 + e * (3.2 + d), 36.6, 0.3); pen.smoke('snow', p.x, p.y, p.z, 2, 2, 1.5, 0.8, { x: e * 5, y: 1.4, z: 0 }); pen.sparks(p.x, p.y, p.z, { n: 6, speed: 7, spread: 0.7, dir: { x: 0, y: 1, z: 0 }, hex: 0xbfe8ff, grav: 9, life: 0.7, size: 0.04, floor: r.y, trail: 0.04 }); }
    pen.decal('crack', { ...r.yard(26 + e * 10, 36.4, 0.05), yaw: -Math.PI / 2, r: 1.6, len: 17, grow: clamp(q / 0.45), k: 0.8 * gone(r.i), seed: 5 + n, hot: HOT, body: 0x1b4a72, heat: 0.2 + Math.exp(-q * 3) });
  }
  // "my mountain": sương lạnh đổ từ vai, sừng xuống như tuyết lở
  const tall = s < 0 ? 0 : bump(s, C.rise + 0.02, C.tall, C.crash - 0.04, C.crash);
  if (tall > 0.05) for (let n = pen.often(110 * tall); n > 0; n--) { const k = Math.random() < 0.5 ? -1 : 1, p = r.joint('chest', k * (1.2 + Math.random()), 1.2 + 0.6 * Math.random(), 0.6); pen.smoke('snow', p.x, p.y, p.z, 1, 0.6, 1, 1, { x: -k * 2.2, y: -3.4, z: -0.8 }); }
  if (s >= 0 && r.on(C.rise + 0.02)) { const p = { x: r.x, y: r.y, z: r.z }; r.shake(0.6); puff(pen, p, 20, 2, 9, 1.7, 1.2); shards(pen, r, p, 18, 5, 7, 0.7, 1.2); pen.play(1, (a) => pen.decal('shock', { x: p.x, y: p.y + 0.06, z: p.z, r: 2 + 12 * (1 - (1 - a) ** 2), k: 0.6 * (1 - a), seed: 3, hot: HOT, body: FLOOR })); }
  // "alive": băng lớn mọc thành vòng khoá sân
  const q = since(r, C.crash); if (q > 0) for (const o of LOCK) stand(pen, r, o, q, 0.9);
  if (s >= 0 && r.on(C.crash)) {
    const p = r.near(0, 2.9, 0.1); r.shake(1.5); for (const e of [-1, 1]) shards(pen, r, { x: p.x + e * 1.6, y: p.y, z: p.z }, 15, 3.5, 11, 0.95, 1.3, { x: e * 8, y: 0, z: -3 }, 0.25); puff(pen, p, 16, 1.4, 10, 1.3, 0.6); pen.sparks(p.x, p.y + 0.3, p.z, { n: 80, speed: 16, spread: 0.85, hex: 0xd8f2ff, grav: 10, life: 1, size: 0.05, floor: r.y, trail: 0.06 });
    pen.play(0.2, (a) => pen.sprite('flare', p.x, p.y + 0.6, p.z, { size: 3.4 * (1 - a / 0.2), k: 0.8 * (1 - a / 0.2), hot: 0xffffff, body: BLUE, seed: 6 })); pen.play(0.8, (a) => pen.decal('shock', { x: p.x, y: p.y, z: p.z, r: 3 + 20 * (1 - (1 - a / 0.8) ** 2), k: 0.7 * (1 - a / 0.8), seed: 5, hot: HOT, body: FLOOR }));
  }
  if (q > 0) pen.decal('crack', { ...r.near(0, 3, 0.07), r: 7, seed: 12, grow: clamp(q / 0.12), k: 0.9 * gone(r.i), hot: HOT, body: 0x1b4a72, heat: 0.3 + 1.4 * Math.exp(-q * 2) });
  // Hai cánh cung: bụi tuyết chạy theo mũi băng đang mọc
  if (q > 0 && q < 0.62) for (const e of [1, -1]) { const u = clamp((q - 0.05) / 0.5), a = mix(0.32, Math.PI - 0.06, u), p = r.yard(26 + e * Math.sin(a) * 17, 24 + Math.cos(a) * 14.6, 0.4); pen.smoke('snow', p.x, p.y, p.z, 2, 2.4, 2, 1, { x: 0, y: 2, z: 0 }); }
  if (q > 0.5 && r.i < 6.9 && pen.often(22 * bump((r.i * 1.9 + Math.max(0, r.say) * 3) % 1, 0, 0.1, 0.25, 0.4))) breath(pen, r, 0.62);
}


export const film: BossFilm = {
  scene: {
    follow: true, title: 5.9, open: OPEN, slow: [[2.4, 2.72, 0.55]], beats: [],
    shots: [
      { at: -OPEN, yard: true, from: [34, 13, 0.9], to: [32.4, 14.6, 1.2], look: [9, 30, 4.2], lookTo: [4, 27, 7], fov: [52, 46] },
      { at: M.walk + 0.04, yard: true, from: [19.7, 33, 1.3], to: [19.2, 32.4, 1.3], look: [-10.8, 14, 23.4], lookTo: [-10.3, 14.3, 22.8], fov: [25, 15] },
      { at: -0.66, yard: true, from: [5.4, 27.4, 17], to: [4.8, 27, 15.6], look: [-7.4, 14.6, 21], lookTo: [-3, 18, 15.6], fov: [44, 48] },
      { at: 0.1, yard: true, from: [19, 24.6, 14.6], to: [18, 28.4, 10.4], look: [-3, 19.4, 14.6], lookTo: [-1.4, 31.4, 9], fov: [36, 36] },
      { at: 1.56, yard: true, track: true, from: [10.6, 27.4, 9], to: [11.4, 27.6, 7.4], look: [0, 0.4, 2.5], lookTo: [0, 0.4, 4.3], fov: [35, 48] },
      { at: 2.26, yard: true, track: true, from: [13, 21.4, 2.4], to: [17.4, 22.6, 1.4], look: [0.3, 0, 2.6], lookTo: [0.5, 0, 2.1], fov: [38, 42] },
      { at: 2.8, yard: true, from: [32.4, 30.2, 0.5], to: [31.9, 30.8, 0.6], look: [24.8, 40, 4.6], lookTo: [27, 40, 2], fov: [56, 45] },
      { at: 3.42, yard: true, from: [33, 33.4, 0.8], to: [30.6, 31.4, 1.3], look: [27.8, 39.8, 2.7], lookTo: [26.4, 39, 3.1], fov: [50, 45] },
      { at: 4.2, yard: true, from: [22.6, 29.4, 0.9], to: [23.4, 29.8, 1.1], look: [26, 38.6, 2.9], fov: [43, 38] },
      { at: M.hush, yard: true, from: [30.6, 27.6, 0.8], to: [29.6, 28.4, 0.9], look: [26.2, 38.4, 2.7], lookTo: [26.1, 38.4, 2.8], fov: [50, 45] },
    ],
  },
  stood: M.stood, calm: [M.stood, 5.75], from: M.walk + 0.04,
  cues: [[-3.8, 'm', 0.8], [OMEN, 'k', 0.4, 1.1], [-2.07, 's', 0.4, 0.8], [-1.82, 's', 0.42, 0.84], [-1.65, 's', 0.46, 0.8], [-1.45, 's', 0.55, 0.78], [M.go, 'v', 0.7, 1], [M.l1, 's', 1.1, 0.9], [M.l2, 's', 1.15, 0.95], [M.l3, 's', 1.2, 0.85], [M.k3, 'v', 1.2, 0.9], [M.land - 0.01, 'd', 1.3, 0.95], [M.down, 's', 1, 0.75], [M.free, 'k', 0.9, 1.05], [4.06, 's', 0.5, 0.82], [4.22, 's', 0.5, 0.86], [4.32, 's', 0.45, 0.8], [M.shake + 0.1, 'r', 0.6, 1.1]],
  say: [[C.hitL - 0.01, 't', 1], [C.hitR - 0.01, 't', 1, 0.94], [C.rise, 'r', 0.9, 0.9], [C.crash - 0.011, 'u', 1.3]],
  hits: [C.hitL, C.hitR, C.crash],
  talk: { size: 6, top: 0.3, cuts: [
    { at: 0, from: 0.42, to: 0.2, far: [1.95, 2.1], up: [0.13, 0.2], aim: 0.55, fov: [46, 50], side: 1 },
    { at: 0.395, from: 0.5, to: 0.34, far: [1.75, 1.95], up: [0.07, 0.08], aim: 0.6, fov: [58, 50], side: -1 },
    { at: 0.745, from: 0.3, to: 0.16, far: [2.35, 2], up: [0.5, 0.2], aim: 0.5, fov: [58, 50], side: 1 },
  ] },
  gloom: (t) => 0.22 * bump(t, OMEN - 0.02, OMEN + 0.05, OMEN + 0.12, OMEN + 0.5),
  draw,
};
