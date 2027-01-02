import { ripple } from '../art/acts';
import type { Brush, V3 } from '../art/kit';
import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/**
 * Tỵ · Xà Hậu. Sân lặng, chỉ có nước nhỏ giọt. Trên mép vách trái, vương miện lướt qua nền trời rồi thân dài đổ xuống đá như thác, quấn quanh cầu ống, buông mình xuống kênh.
 * Mặt nước phẳng lại… rồi một lằn nước lao thẳng tới, nó trồi lên thật chậm trước mặt đội. Đường bò ở bosses/ti_snake_duong.ts, dáng lúc nói ở `noi` trong bosses/ti_snake.ts.
 */
const TAU = Math.PI * 2, NUOC = 0xbfeef0, SAU = 0x3f6f6a, HOT = 0xd8ff70, BODY = 0x54b818, POOL = 0x1f4a0c, GIOT = 0x9af03a;
/** Đầu chạm nước, chót đuôi chìm hẳn, lằn nước bắt đầu lao, trồi lên; lúc nói: nọc bắt đầu chảy, tung cú mổ. */
const LAO = 1.66, CHIM = 2.44, LAN = 2.55, TROI = 3.5, CHAY = 0.5, MO = 0.785;
/** Chỗ thân buông xuống nước, và chỗ nó trồi lên (toạ độ sân). */ const KENH = [16.7, 29.1] as const, LEN = [25, 38.9] as const;
/** Giọt rơi từ cầu ống xuống kênh: lúc chạm nước, chỗ rơi. */
const ROI = [[-3.1, 14.6, 29.8], [-2.62, 15.9, 30.9]] as const;
const vong = (a: Brush, p: V3, r: number, secs: number, k = 1) => ripple(a, { ...p, y: p.y + 0.06 }, r, NUOC, SAU, { secs, heat: 0.12 * k, n: 0.7 * k });
const toe = (a: Brush, p: V3, n: number, speed: number, o: Partial<Parameters<Brush['sparks']>[3]> = {}) => a.sparks(p.x, p.y, p.z, { n, speed, spread: 0.7, hex: NUOC, life: 0.8, size: 0.05, grav: 11, drag: 0.5, floor: 0, trail: 0.03, ...o });

function draw(a: Brush, r: Reel) {
  const i = r.i;
  for (let n = 0; n < ROI.length; n++) { const [at, x, y] = ROI[n], f = i - at; if (f > -0.55 && f < 0) { const h = 7.2 * (1 - ((f + 0.55) / 0.55) ** 2), p = r.yard(x, y, h); a.sprite('glow', p.x, p.y, p.z, { size: 0.13, k: 0.9, hot: 0xffffff, body: NUOC }); } if (r.at(at)) { const p = r.yard(x, y, 0); vong(a, p, 2.1, 1.1); ripple(a, { ...p, y: 0.07 }, 1.1, NUOC, SAU, { secs: 0.8, heat: 0.1, n: 0.5, wait: 0.16 }); toe(a, p, 5, 1.6, { spread: 0.3, size: 0.03, life: 0.4 }); } }
  if (i < -0.9) soi(a, r, i);
  if (i > -2.9 && i < 1) bo(a, r, i);
  if (i > LAO - 0.1 && i < CHIM + 0.3) lan(a, r);
  if (i > LAN && i < TROI + 0.1) xe(a, r, i);
  if (i > TROI - 0.02) troi(a, r, i);
  if (r.say >= 0) noi(a, r, r.say);
}
/** Điềm báo: sỏi và cát tuột khỏi mép vách, lúc đầu chỉ một chỗ, sau rải dần theo đầu nó trườn. */
function soi(a: Brush, r: Reel, i: number) {
  const y = mix(18, 25, span(i, -3.1, -1.2)); for (let n = a.often(i < -2.3 ? 16 : 8); n > 0; n--) { const p = r.yard(-4.3 + Math.random() * 0.4, y + (Math.random() - 0.5) * 3, 15.9); a.sparks(p.x, p.y, p.z, { n: 2, speed: 3.4, spread: 0.35, dir: { x: 1, y: 0.25, z: 0 }, hex: 0x6f6a58, life: 1.9, size: 0.075, grav: 10, drag: 0.1, floor: 0.1, trail: 0.03 }); if (Math.random() < (i < -2.3 ? 0.6 : 0.3)) a.smoke('dust', p.x + 1, p.y - 1.5, p.z, 1, 0.6, i < -2.3 ? 1.4 : 0.7, 1.5, { x: 0.7, y: -2.4, z: 0 }); }
}
/** Bò trên đá: bụi mỏng và sỏi rơi ở mép vách. */
function bo(a: Brush, r: Reel, i: number) {
  if (i < -0.3) for (let n = a.often(16); n > 0; n--) { const p = r.joint('c' + Math.floor(Math.random() * 26), 0, -0.5, 0); a.smoke('dust', p.x, p.y, p.z, 1, 0.7, 1.1, 1, { x: 0.6, y: -1, z: 0 }); }
  if (i > -1.9 && i < 0.3) for (let n = a.often(9); n > 0; n--) { const p = r.joint('c' + (4 + Math.floor(Math.random() * 20)), 0, -0.6, 0); a.sparks(p.x, p.y, p.z, { n: 2, speed: 1.6, spread: 0.8, hex: 0x6f6a58, life: 1.3, size: 0.06, grav: 12, floor: 0 }); }
}
/** Lọt xuống kênh: gần như không có tiếng nước, chỉ các vòng sóng mỏng quanh thân. */
function lan(a: Brush, r: Reel) {
  const p = r.yard(KENH[0], KENH[1], 0);
  if (r.at(LAO)) { toe(a, p, 16, 3, { spread: 0.35 }); vong(a, p, 4.4, 1.5, 1.3); r.shake(0.12, p); }
  if (r.every(LAO + 0.12, CHIM - 0.05, 0.13) >= 0) { vong(a, p, 2.6 + Math.random(), 1); toe(a, { ...p, x: p.x + Math.random() - 0.5 }, 3, 1.8, { spread: 0.5, size: 0.035 }); }
  if (r.at(CHIM)) { vong(a, p, 3.4, 1.5, 1.2); toe(a, p, 8, 2.2, { spread: 0.3 }); }
}
/** Lằn nước: hai cánh sóng toé sang bên đầu, hai vạt sóng chữ V kéo dài phía sau, lưng rẽ nước lượn sang hai bên, vòng sóng nở theo thân. */
function xe(a: Brush, r: Reel, i: number) {
  const gan = span(i, LAN, TROI), on = bump(i, LAN, LAN + 0.12, TROI - 0.02, TROI + 0.1), h = r.joint('head', 0, 0, -1.2), q = r.joint('c6'), yaw = Math.atan2(q.x - h.x, q.z - h.z);
  for (const d of [-1, 1]) for (let j = 0; j < 2; j++) { const g = yaw + d * (0.95 + 0.35 * j), b = 1.5 + 1.5 * j; a.wall('wave', { x: h.x + Math.sin(yaw) * b, y: 0, z: h.z + Math.cos(yaw) * b, yaw: g, r: 1.25 + 0.5 * j, arc: 1.25, h: (0.6 + 0.55 * gan - 0.15 * j) * on, lean: 1.05 + 0.3 * j, k: (0.62 - 0.2 * j) * on, seed: 3 + j * 4 + d, hot: NUOC, body: SAU, heat: 0.15 }); }
  for (const d of [-1, 1]) { const g = yaw + d * 0.42, L = 7; a.wall('wave', { x: h.x + Math.sin(g) * (L + 0.7), y: 0, z: h.z + Math.cos(g) * (L + 0.7), yaw: g, len: L, h: 0.34 * on, lean: d * 0.5, k: 0.42 * on, seed: 8 + d, hot: NUOC, body: SAU, heat: 0.1 }); }
  for (const d of [-1, 1]) toe(a, { x: h.x + Math.cos(yaw) * d * 0.7, y: 0.25, z: h.z - Math.sin(yaw) * d * 0.7 }, Math.min(7, a.often(190 * on)), 5, { spread: 0.45, dir: { x: Math.cos(yaw) * d * 0.9, y: 0.9, z: -Math.sin(yaw) * d * 0.9 } });
  if (r.every(LAN, TROI, 0.055) >= 0) for (const c of ['c8', 'c18']) { const p = r.joint(c); vong(a, { x: p.x, y: 0, z: p.z }, 2.5, 1, 1.3); }
  for (let n = Math.min(4, a.often(90 * on)); n > 0; n--) { const p = r.joint('c' + (6 + Math.floor(Math.random() * 20)), (Math.random() - 0.5) * 1.2, 0, 0); a.sparks(p.x, 0.15, p.z, { n: 1, speed: 1.8, spread: 0.6, hex: NUOC, life: 0.7, size: 0.05, grav: 9, floor: 0 }); }
}
/** Trồi lên: nước vỡ thành vành, rồi nước chảy ròng ròng từ viền mang và dọc thân. */
function troi(a: Brush, r: Reel, i: number) {
  const p = r.yard(LEN[0], LEN[1], 0), f = i - TROI;
  if (r.at(TROI)) { toe(a, p, 90, 9, { spread: 0.4, area: 1.2, life: 1.5, size: 0.07, trail: 0.05 }); toe(a, p, 60, 5, { spread: 0.9, area: 1.4, life: 1, size: 0.05 }); vong(a, p, 8, 1.5, 1.5); a.smoke('steam', p.x, 0.5, p.z, 10, 2.6, 1.9, 1.3); r.shake(0.7, p); }
  if (r.at(TROI + 0.14)) { toe(a, p, 50, 6, { spread: 0.4, area: 1.3, life: 1.2, size: 0.06 }); vong(a, p, 6, 1.4, 1.2); }
  for (let j = 0; j < 3; j++) { const u = (f - j * 0.07) / (0.42 + 0.1 * j); if (u <= 0 || u >= 1) continue; a.wall('wave', { ...p, yaw: j * 2.1, r: 0.8 + (1.5 + 1.5 * j) * u ** 0.6, arc: TAU, h: (2.7 - 0.8 * j) * Math.sin(Math.PI * u ** 0.6), lean: 0.35 + 0.4 * j, k: 0.5 * (1 - span(u, 0.45, 1)), seed: 5 + 7 * j, hot: NUOC, body: SAU, heat: 0.1 }); }
  // Nước chảy từ viền mang, hàm và lưng
  const uot = 1 - span(i, 4.1, 5.5); if (uot > 0.02 && r.say < 0) for (let n = Math.min(10, a.often(230 * uot)); n > 0; n--) {
    const u = Math.random(), d = Math.random() < 0.5 ? 'L' : 'R', q = u < 0.55 ? r.joint('b' + d + Math.floor(Math.random() * 6), (d === 'L' ? -1 : 1) * (0.7 + Math.random() * 0.9), 0, Math.random() * 0.3) : u < 0.7 ? r.joint('jaw', (Math.random() - 0.5) * 0.6, -0.1, -1.2 * Math.random()) : r.joint('c' + (3 + Math.floor(Math.random() * 9)), Math.random() - 0.5, -0.3, 0);
    a.sparks(q.x, q.y, q.z, { n: 1, speed: 0.5, spread: 1, hex: NUOC, life: 1.2, size: 0.05, grav: 10, drag: 0.1, floor: 0, trail: 0.07 });
  }
  if (r.every(TROI + 0.25, 5.2, 0.16) >= 0) vong(a, { x: p.x + Math.random() * 2 - 1, y: 0, z: p.z + Math.random() * 2 }, 2 + Math.random() * 1.5, 1, 0.7);
}
/** Lúc nói: "venom" nọc chảy từ hai nanh thành vũng sủi; "waiting" mổ xuống, quét một quạt nọc trước mặt đội. */
function noi(a: Brush, r: Reel, s: number) {
  const chay = bump(s, CHAY, CHAY + 0.03, 0.665, 0.69), lan = clamp((s - CHAY - 0.025) / 0.2) ** 0.6, khep = 1 - span(s, 0.95, 1);
  for (const d of [-1, 1]) {
    const q = r.joint('head', d * 0.282, -0.9, -1.22), v = r.near(d * 0.55 + 0.1, 3.1, 0.06);
    if (chay > 0.02) { const day = clamp((s - CHAY) / 0.03); a.bolt(q, { x: mix(q.x, v.x, 0.35 * day), y: mix(q.y, v.y, day), z: mix(q.z, v.z, 0.35 * day) }, { w: 0.1, beam: true, k: 0.95 * chay, seed: 4 + d, hot: HOT, body: BODY, solid: 0.85 }); a.sparks(q.x, q.y, q.z, { n: a.often(40), speed: 0.4, spread: 1, hex: GIOT, life: 1.1, size: 0.06, grav: 11, floor: 0.05, trail: 0.05 }); }
  }
  if (lan > 0) {
    const c = r.near(0, 2.5, 0.07); a.decal('acid', { ...c, r: 2.5, seed: 6, grow: lan, k: khep, hot: HOT, body: POOL, heat: 0.55 + 0.35 * chay });
    for (let j = 0; j < 12; j++) { const u = (a.t * (0.6 + 0.5 * rnd(3, j)) + j * 0.37) % 1, g = rnd(5, j) * TAU, R = 2.1 * Math.sqrt(rnd(7, j)) * lan; a.sprite('bubble', c.x + Math.cos(g) * R, 0.12 + 0.35 * u, c.z + Math.sin(g) * R, { size: (0.14 + 0.2 * rnd(9, j)) * (0.3 + u), k: u < 0.9 ? khep : 0, hot: HOT, body: BODY }); }
    for (let n = a.often(13 * khep); n > 0; n--) a.smoke('ti_snake', c.x + (Math.random() - 0.5) * 3, 0.25, c.z + (Math.random() - 0.5) * 3, 1, 0.7, 1.1, 1.5, { x: 0, y: 1.1, z: 0 });
  }
  // Quạt nọc
  const qu = clamp((s - MO) / 0.075); if (qu <= 0) return; const m = r.joint('head', 0, -0.6, -1.5), phun = bump(s, MO, MO + 0.01, MO + 0.07, MO + 0.085);
  if (r.on(MO)) { const c = r.near(-1, 4.6, 0.1); ripple(a, c, 4.5, HOT, POOL, { secs: 0.5, heat: 0.5 }); a.sparks(c.x, 0.2, c.z, { n: 40, speed: 7, spread: 0.6, hex: GIOT, life: 0.9, size: 0.06, grav: 13, floor: 0.05, trail: 0.03 }); }
  for (let j = 0; j < 9; j++) {
    const u = j / 8, g = clamp((qu - u * 0.88) / 0.12), an = mix(-0.76, 0.76, u); if (g <= 0) continue; const L = 7.2 + 1.5 * rnd(11, j), R = 1.5 + 0.5 * rnd(13, j), c = r.near(Math.sin(an) * L, Math.cos(an) * L, 0.07 + j * 0.002), on = khep * (1 - 0.4 * span(s, 0.92, 1));
    a.decal('acid', { ...c, y: Math.max(c.y, r.floor(c.x, c.z) + 0.06), r: R, seed: 20 + j, grow: g, k: on, hot: HOT, body: POOL, heat: 0.5 + 0.4 * phun });
    if (r.on(MO + 0.075 * u)) { a.sparks(c.x, c.y + 0.15, c.z, { n: 16, speed: 5, spread: 0.55, hex: GIOT, life: 0.8, size: 0.055, grav: 13, floor: c.y, trail: 0.03 }); a.smoke('ti_snake', c.x, c.y + 0.3, c.z, 3, 1.6, 1.2, 1.4); }
  }
  if (phun > 0.02) { const an = mix(-0.76, 0.76, qu), c = r.near(Math.sin(an) * 7.6, Math.cos(an) * 7.6, 0.3); for (let j = -1; j <= 1; j++) { const e = r.near(Math.sin(an + j * 0.1) * (7.6 - Math.abs(j)), Math.cos(an + j * 0.1) * (7.6 - Math.abs(j)), 0.2); a.bolt(m, e, { w: 0.3 - 0.08 * Math.abs(j), beam: true, k: 0.9 * phun, seed: 7 + j, hot: HOT, body: BODY, solid: 0.7 }); } a.sparks(c.x, c.y, c.z, { n: a.often(150), speed: 6, spread: 0.6, hex: GIOT, life: 0.7, size: 0.05, grav: 12, floor: 0.05 }); }
}

export const film: BossFilm = {
  scene: {
    follow: true, title: 6.03, open: 3.5, slow: [[-2.3, -1.15, 0.75], [1.05, 3.4, 0.6], [3.54, 4.35, 0.33]],
    beats: [{ at: -3.2, k: 'tease' }, { at: -1.2, k: 'step' }, { at: 1.66, k: 'tease' }, { at: 3.5, k: 'leap' }, { at: 4.05, k: 'roar' }],
    shots: [
      { at: -3.5, yard: true, from: [22.8, 24.4, 0.85], to: [20.9, 24.2, 0.95], look: [-5, 24.4, 7.2], lookTo: [-5, 22.6, 9.6], fov: [60, 54] },
      { at: -2.3, yard: true, from: [14.2, 25.4, 1.3], to: [13.4, 25.8, 1.4], look: [-6.2, 19, 17.7], lookTo: [-4.7, 27.4, 15.6], fov: [22, 24] },
      { at: -1.15, yard: true, from: [3.4, 22.6, 7.6], to: [5.4, 22, 7], look: [-4, 28.2, 12.8], lookTo: [1.6, 30, 9], fov: [48, 52] },
      { at: -0.1, yard: true, from: [17.6, 20.6, 4.2], to: [20, 22.4, 4.4], look: [5, 30.6, 8.2], lookTo: [13.6, 30.6, 7.4], fov: [50, 46] },
      { at: 1.2, yard: true, from: [20.4, 24, 1.3], to: [19.4, 24.6, 1.1], look: [16.6, 29.2, 4.4], lookTo: [16.6, 29.2, 1.4], fov: [56, 50] },
      { at: 2.48, yard: true, from: [28.9, 39.5, 2.2], to: [28.2, 40.4, 0.85], look: [8, 39.9, 0], lookTo: [21.8, 41.2, 0.95], fov: [30, 50] },
      { at: 3.52, yard: true, from: [21.2, 29.6, 1.3], to: [22.2, 28.6, 1.6], look: [25, 38.6, 1.4], lookTo: [25, 36.8, 4.4], fov: [46, 58] },
      { at: 4.45, yard: true, from: [22.2, 28.6, 1.6], to: [22.8, 27.6, 1.7], look: [25, 36.8, 4.4], lookTo: [25, 36.8, 3.4], fov: [58, 52] },
      { at: 5.72, from: [3.6, 9.6, 1.9], to: [2.2, 10.8, 1.3], look: [0, 1, 3], lookTo: [0, 0.93, 2.6], fov: [46, 42] },
    ],
  },
  stood: 4.86, calm: [4.91, 5.6], from: -2.95, draw,
  cues: [[-3.2, 'm'], [-2.1, 's', 0.6, 0.85], [-1.3, 's', 0.8, 0.95], [-0.5, 's', 0.9, 0.9], [0.3, 's', 0.9, 1.05], [1.05, 's', 0.8, 0.8], [LAO, 'd', 0.35, 1.15], [LAN, 'v', 0.8, 1.1], [TROI, 'd', 1.1, 0.9], [3.95, 'k', 0.9], [4.1, 'r', 0.7]],
  say: [[0.1, 't'], [0.3, 's', 0.7, 0.9], [0.43, 'b', 0.8], [CHAY + 0.02, 'm', 0.6, 1.15], [0.7, 's', 0.8, 1.1], [MO - 0.01, 'u']],
  hits: [MO + 0.01],
  talk: {
    cuts: [
      { at: 0, from: 0.5, to: 0.28, far: [1.9, 1.7], up: [0.42, 0.3], aim: 0.66, fov: [48, 45] },
      { at: 0.42, from: 0.26, to: 0.1, far: [1.5, 1.75], up: [0.1, 0.12], aim: 0.8, fov: [50, 52] },
      { at: 0.69, from: 0.62, to: 0.5, far: [1.95, 2.05], up: [0.44, 0.5], aim: 0.46, fov: [50, 48] },
    ],
  },
};
