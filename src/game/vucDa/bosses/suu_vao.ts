/**
 * Phim ra mắt Sửu, phần thân: đường đi, nhịp chân, dáng. Mọi thứ là hàm của giờ phim `i` và phần câu nói `s`, không nhớ gì giữa hai khung hình.
 * Ngọn núi sau vách tưởng là cảnh vật → bước từng bước lên mép → nhìn xuống → thả mình rơi → bò dậy trong bụi, đi tới chỗ đứng.
 */
import { Rock } from '../films/rock';
import { ROCKS } from '../films/rockData';
import { Way } from '../films/way';
import { bump, clamp, mix, span } from '../films/film';
import type { BossPose } from '../zodiac';
import type { The, Thu } from './ty_rat_khung';

/** Mốc giờ phim: núi cựa mình, lên tới mép, rời mép, chạm đất, ló sừng, cất bước, tới chỗ. */
export const WAKE = -3.35, GO = -3.05, RIM = 0.5, OFF = 1.2, LAND = 2.3, RISE = 2.78, OUT = 3, HERE = 4.44;
/** Mặt vách sau sân: sống đá rộng chừng ba mét, nó đi dọc giữa sống. */ const LEDGE = new Rock(ROCKS.suu);
export const WAY = new Way([
  { t: -4, x: 56.1, y: 55.1 }, { t: GO, x: 56.1, y: 55.1, by: 'stay' }, { t: -1.95, x: 52.4, y: 53.1 }, { t: -0.7, x: 47.2, y: 53 }, { t: RIM, x: 42.9, y: 52.6 }, { t: OFF, x: 42.9, y: 52.6, by: 'stay' },
  { t: LAND, x: 32.6, y: 43.2, h: 0, by: 'leap', up: 4.7 }, { t: OUT, x: 32.6, y: 43.2, h: 0, by: 'stay' }, { t: 3.8, x: 29.7, y: 41.7, h: 0 }, { t: HERE, x: 28, y: 40, h: 0 },
], LEDGE);
/** Giờ từng cặp móng chéo nện xuống: bảy nhịp trèo lên mép, bốn nhịp từ hố đi ra. */
export const CLIMB = [-2.62, -2.1, -1.58, -1.06, -0.54, -0.02, 0.46], WALK = [3.26, 3.64, 4.02, 4.38], /** Xoay người trên mép vách. */ TURN = [0.84, 0.98];
/** Phần câu nói: hai móng trước rời đất, chạm lại nhẹ, quét sừng, vung lên lần nữa, nện xuống, mài móng. */
export const LIFT = 0.25, SET = 0.575, SWEEP = [0.6, 0.745] as const, SWING = 0.76, SMASH = 0.86, GRIND = [0.905, 0.985] as const;

type Key = readonly (readonly [number, number])[];
/** Giá trị trơn đi qua các mốc [giờ, trị]; đứng yên ở hai đầu mỗi chặng nên không có chỗ gãy. */
export function qua(t: number, k: Key) {
  const n = k.length - 1; if (t <= k[0][0]) return k[0][1]; if (t >= k[n][0]) return k[n][1];
  let j = 1; while (k[j][0] < t) j++;
  return mix(k[j - 1][1], k[j][1], span(t, k[j - 1][0], k[j][0]));
}
/** Hướng mặt: góc lệch khỏi hướng nhìn đội, dương là quay sang trái sân. */
const HEAD: Key = [[GO, 1.05], [-2.1, 1.3], [-1.2, 1.55], [0.1, 1.48], [0.6, 1.45], [1, 0.42], [OFF, 0.42], [LAND, 0.5], [OUT, 0.5], [3.5, 0.95], [HERE, 0]];
export const heading = (t: number) => qua(t, HEAD);

const SIZE = 0.92, SWINGS = 0.34, STAND = [[-1.45, 1.36], [1.45, 1.36], [-1.18, -1.74], [1.18, -1.74]] as const;
/** Chỗ đặt móng vững nhất quanh (x, y): mép đá thì nhích vào trong sống cho cả móng nằm trên đá. */
function firm(x: number, y: number) {
  let best = 99, gx = x, gy = y, h = 0;
  for (let j = -6; j <= 6; j++) for (let i = -1; i <= 1; i++) {
    const u = x + i * 0.15, v = y + j * 0.15, c = LEDGE.at(u, v); let tilt = 0, low = c; for (let n = 0; n < 16; n++) { const r = n < 8 ? 0.35 : 0.62, e = LEDGE.at(u + r * Math.cos(n * Math.PI / 4), v + r * Math.sin(n * Math.PI / 4)); tilt = Math.max(tilt, Math.abs(e - c)); low = Math.min(low, e); }
    const cost = Math.max(0, tilt - 0.22) + 0.3 * Math.hypot(i, j) * 0.15; if (cost < best) { best = cost; gx = u; gy = v; h = c - 0.3 * Math.min(0.6, c - low); }
  }
  return [gx, gy, h] as const;
}
/** Chỗ đặt móng `f` (0, 1 trước; 2, 3 sau; chẵn là trái) khi thân ở giờ `t`, toạ độ sân. */
function mark(f: number, t: number, at: number) {
  const up = t <= OFF, p = WAY.spot(t), a = heading(t), [X, Z] = STAND[f], s = Math.sin(a), c = Math.cos(a);
  // Trên sống đá hẹp thì bốn móng chụm vào; lúc quay ra mép hai chân sau thu sát dưới bụng
  const x = X * (up ? 0.6 : 1), z = !up ? Z : f < 2 ? 1.18 : a < 0.9 ? -1.15 : Z, wx = p.x + SIZE * (-c * x - s * z), wy = p.y + SIZE * (s * x - c * z), [gx, gy, h] = up ? firm(wx, wy) : [wx, wy, p.h]; return { t: at, x: gx, y: gy, h, a };
}
/** Mọi dấu móng của bốn chân: tính sẵn một lần. Móng đặt đón đầu để giữa lúc chống thì thân đi ngang qua nó. */
export const HOOF = STAND.map((_, f) => {
  const own = (_b: number, j: number) => (j % 2 === 0) === (f === 0 || f === 3), early = f > 1 ? 0.07 : 0, out = [mark(f, -4, -9)];
  for (const [list, end] of [[CLIMB, RIM], [WALK, HERE]] as const) {
    if (list === WALK) out.push(mark(f, LAND, LAND));
    const mine = list.filter(own); mine.forEach((b, j) => { const next = mine[j + 1]; out.push(mark(f, next === undefined ? end : Math.min(end, (b + next - SWINGS) / 2 + 0.06), b - early)); });
    if (mine[mine.length - 1] < list[list.length - 1]) out.push(mark(f, end, end + 0.06 - early));
    if (list === CLIMB) out.push(mark(f, OFF, TURN[own(0, 0) ? 0 : 1]));
  }
  return out;
});
/** Mỗi cú chân chạm đất làm thân trĩu xuống rồi nảy lên: −1…0. */
function sag(t: number) { let v = 0; for (const b of CLIMB) v += bump(t, b - 0.07, b + 0.06, b + 0.07, b + 0.36); for (const b of WALK) v += bump(t, b - 0.07, b + 0.05, b + 0.06, b + 0.2); for (const b of TURN) v += 0.6 * bump(t, b - 0.07, b + 0.04, b + 0.05, b + 0.2); return v; }
/** Nghiêng theo cặp chân đang chống; núi trên lưng lắc theo. */
function lean(t: number) { let v = 0; CLIMB.forEach((b, j) => { v += (j % 2 ? 1 : -1) * bump(t, b - 0.26, b + 0.08, b + 0.1, b + 0.5); }); WALK.forEach((b, j) => { v += (j % 2 ? 1 : -1) * bump(t, b - 0.2, b + 0.06, b + 0.08, b + 0.38); }); return v * (1 - span(t, 4.4, 4.58) * +(t > 4)); }
/** Đền rung bần bật sau mỗi cú nện rồi tắt. */
function rattle(t: number) { let v = 0; for (const b of CLIMB) if (t > b && t < b + 0.6) v += Math.sin((t - b) * 42) * Math.exp((b - t) * 7); for (const b of WALK) if (t > b && t < b + 0.5) v += Math.sin((t - b) * 42) * Math.exp((b - t) * 8); if (t > LAND && t < LAND + 1) v += 3 * Math.sin((t - LAND) * 36) * Math.exp((LAND - t) * 5); return t > 4 ? v * (1 - span(t, 4.38, 4.58)) : v; }

// Dáng lúc vào sân: chênh so với thế đứng sẵn sàng.
const PIT: Key = [[GO, 0], [-2.6, 0.12], [-0.2, 0.13], [RIM, 0.06], [0.74, 0.1], [1.06, -0.36], [OFF, -0.4], [1.5, -0.4], [2.02, -0.3], [LAND, 0.04], [2.37, -0.1], [RISE, -0.1], [3.02, 0.04], [3.3, 0]];
/** Nằm phục, chỉ lộ nóc đền như một phần của vách; rồi trồi cả thân dậy. */
const LOW: Key = [[WAKE, -2], [-2.34, -2], [-1.72, -0.3], [-1.5, -0.2], [-0.2, -0.15], [RIM, 0], [0.72, 0.06], [1.05, -0.45], [1.14, -0.45], [1.3, 0.08], [LAND - 0.02, 0.05], [2.38, -1.12], [2.66, -1.1], [3.04, 0]];
const NEC: Key = [[-2.1, -0.6], [-1.6, 0.06], [-0.1, -0.06], [0.68, 0.26], [0.78, 0.26], [1.02, -0.34], [1.2, -0.3], [1.6, -0.05], [2.2, 0.12], [2.38, -0.42], [2.62, -0.42], [2.95, 0.14], [3.3, -0.06], [HERE, 0]];
const HPI: Key = [[-2.1, -0.6], [-1.6, 0.1], [-0.1, -0.05], [0.68, 0.34], [0.78, 0.34], [1.02, -0.42], [1.2, -0.38], [1.7, -0.1], [2.2, 0.1], [2.38, -0.4], [2.62, -0.4], [2.95, 0.26], [3.35, -0.1], [HERE, 0]];
const EYE: Key = [[0.4, 0], [0.7, 1.4], [1.3, 1.4], [2.3, 0.6], [2.6, 2.6], [3.6, 2.6], [HERE, 0.5], [5.75, 0.5], [6.1, 2.2], [6.9, 1], [7.4, 0]];
// Cảnh hiện tên: gõ móng phải, hất sừng, thở phì.
const PAW: Key = [[5.76, 0], [6, 0.7], [6.08, 0.72], [6.2, 0]], TOSS: Key = [[5.78, 0], [6.06, 0.24], [6.2, -0.2], [6.34, -0.16], [6.85, 0]];

// Dáng lúc nói, theo phần câu.
const SINK: Key = [[0.03, 0], [0.09, -0.1], [0.155, -0.92], [0.18, -0.86], [0.235, -1.06], [0.3, -0.3], [0.345, 0.12], [0.37, 0], [0.545, 0], [SET + 0.006, -0.3], [0.61, -0.26], [0.74, -0.3], [0.77, -0.5], [0.81, 0.1], [0.842, 0.14], [SMASH + 0.006, -0.86], [0.888, -0.8], [0.94, -0.16], [0.985, 0]];
/** 0: bốn chân, 1: dựng đứng hai chân sau. */
export const REAR: Key = [[0.235, 0], [0.335, 1.05], [0.355, 1], [0.54, 1], [SET + 0.004, 0.02], [SWING, 0], [0.815, 0.8], [0.838, 0.8], [SMASH + 0.002, 0]];
/** Núi được hất lên vai rồi sụp về lưng. */
const HEAVE: Key = [[0.27, 0], [0.37, 1.1], [0.4, 1], [0.545, 1], [0.58, 0], [0.77, 0], [0.82, 0.6], [0.842, 0.6], [SMASH + 0.01, -0.12], [0.89, 0]];
const HOLD: Key = [[LIFT, 1], [0.275, 0], [0.55, 0], [SET, 1], [SWING + 0.005, 1], [0.785, 0], [0.846, 0], [SMASH, 1]];
const SIDE: Key = [[SET, 0], [SWEEP[0] + 0.01, 1], [SWEEP[0] + 0.03, 1], [SWEEP[1] - 0.005, -1], [SWEEP[1] + 0.012, -1], [0.8, 0]];
const DIP: Key = [[0.03, 0], [0.14, 0.5], [0.235, 0.7], [0.3, 0], [0.56, 0], [0.605, 1], [0.745, 1], [0.79, 0], [0.84, 0], [SMASH + 0.01, 1], [0.89, 0.9], [0.93, 0.45], [0.965, 0.4], [0.99, 0]];
/** Chân sau bước vào dưới mình để gánh, xong thì bước về: trái, phải. */
const STEPL: Key = [[0.1, 0], [0.135, 1], [0.935, 1], [0.958, 0]], STEPR: Key = [[0.16, 0], [0.195, 1], [0.96, 1], [0.984, 0]];

/** Đặt dáng cho giờ phim hiện tại vào `g`; trả lại độ rung. `x`: mắt, đền. */
export function pose(b: BossPose, g: The, x: { mat: number; lo: number; dr: number; dp: number; nang: number }, t: number) {
  const i = b.introT, s = b.boast; g.hp = -0.188; g.y -= 0.093; g.jaw = 0.24 + 0.03 * Math.sin(t * 2.423);
  const a = sag(i), l = lean(i); let shake = 0;
  g.pit += qua(i, PIT); g.y += qua(i, LOW) - 0.17 * a; g.nec += qua(i, NEC) - 0.05 * a; g.hp += qua(i, HPI) - 0.05 * a; g.rol = 0.055 * l; g.hr = -0.05 * l;
  g.hy = 0.16 * (bump(i, 0.5, 0.68, 0.74, 0.9) - bump(i, 0.78, 0.94, 1, 1.15)); x.mat = 1.8 + qua(i, EYE); x.dr = 0.035 * rattle(i) + 0.03 * l; x.dp = -0.25 * bump(i, OFF, 1.5, 2.1, LAND); x.lo = 0.7;
  shake = bump(i, WAKE, WAKE + 0.1, GO, -2.8) * 0.5 + bump(i, LAND, LAND + 0.04, LAND + 0.1, LAND + 0.5) * 1.5;
  if (i > 5.7) { const p = qua(i, TOSS); g.ru = qua(i, PAW); g.rgz += 0.5 * g.ru; g.nec += p; g.hp += 0.8 * p; g.y -= 0.14 * bump(i, 6.16, 6.22, 6.26, 6.6); }
  if (s === undefined) return shake;
  const up = qua(s, REAR), dip = qua(s, DIP), side = qua(s, SIDE), sw = s * 7.5, tired = bump(s, 0.3, 0.4, 0.53, 0.55), L = qua(s, STEPL), R = qua(s, STEPR), c = clamp(up);
  // Dựng đứng: mông hạ về sau, ngực ưỡn, hai móng trước co giơ cao như đang đỡ tạ.
  g.y = mix(g.y, 2.86, c) + qua(s, SINK); g.z = mix(g.z, 1.05, c); g.pit += 0.94 * up; g.ben += 0.2 * up; g.nec += -0.26 * up - 0.46 * dip; g.hp += -0.62 * up + 0.3 * dip; x.nang = qua(s, HEAVE);
  g.lg = g.rg = qua(s, HOLD); g.lx = 1.5; g.rx = 1.62; g.ly = mix(-1.9, 0.28, c); g.ry = mix(-1.9, 0.05, c); g.lz = 1.5 + 0.35 * c; g.rz = 1.4 + 0.3 * c; g.lo = mix(g.lo, 0.8, c); g.ro = mix(g.ro, 0.9, c); g.la = g.ra = -0.9 * c;
  g.nyw = 0.42 * side; g.hy = 0.46 * side; g.twi = 0.16 * side; g.yaw = 0.1 * side; g.hr = 0.22 * side; g.rol = 0.07 * side;
  g.lfx += 0.26 * L; g.rfx += 0.26 * R; g.lfz += 1.15 * L; g.rfz += 0.72 * R; g.lfy = 0.34 * bump(s, 0.098, 0.113, 0.12, 0.137) + 0.3 * bump(s, 0.933, 0.944, 0.948, 0.96); g.rfy = 0.34 * bump(s, 0.158, 0.173, 0.18, 0.197) + 0.3 * bump(s, 0.958, 0.969, 0.974, 0.986);
  // Mài móng phải: dí vụn xuống đất.
  const m = bump(s, GRIND[0], GRIND[0] + 0.012, 0.965, GRIND[1]), z = 0.3 * bump(s, 0.84, SMASH, 0.9, 0.96); g.rgz += 0.34 * m * Math.sin(sw * 11) + z; g.lgz += z; g.rgx -= 0.35 * m; g.rol -= 0.05 * m; g.hr -= 0.12 * m; g.y -= 0.1 * m;
  // Chân run dưới sức nặng.
  g.rol += 0.018 * tired * Math.sin(sw * 23); g.pit += 0.02 * tired * Math.sin(sw * 5.1); x.dr += 0.025 * tired * Math.sin(sw * 27) + 0.1 * bump(s, SMASH, SMASH + 0.01, SMASH + 0.015, SMASH + 0.07) * Math.sin(sw * 30);
  x.mat += 1.9 * Math.max(c, bump(s, 0.58, 0.62, 0.9, 0.97)); return shake + tired * 0.9 + bump(s, 0.17, 0.2, 0.23, 0.26) * 0.7 + bump(s, SMASH, SMASH + 0.005, SMASH + 0.02, SMASH + 0.06) * 1.4;
}

/** Bốn móng ghim đúng dấu đã tính; gọi sau `m.steps` để bước chân chung nối tiếp được khi phim hết. `x`, `z`, `yaw`: gốc thân trong thế giới. */
export function hooves(b: BossPose, m: Thu, x: number, z: number, yaw: number) {
  const i = b.introT, p = WAY.spot(i), a = heading(i), s = Math.sin(a), c = Math.cos(a), q = m.q, cy = Math.cos(yaw), sy = Math.sin(yaw), fly = i > OFF && i < LAND ? (i - OFF) / (LAND - OFF) : -1;
  m.move = m.run = m.spin = 0;
  for (let f = 0; f < 4; f++) {
    const o = m.feet[f], left = f % 2 === 0, e = left ? -1 : 1; let lx, lz, lh = 0, turn = 0, arc = 0;
    if (b.boast !== undefined || i >= 4.58) { const h = f < 2; lx = e * (h ? (left ? q.lgx : q.rgx) : left ? q.lfx : q.rfx); lz = h ? (left ? q.lgz : q.rgz) : left ? q.lfz : q.rfz; }
    else {
      const l = HOOF[f]; let n = l.length - 1; while (n > 0 && l[n].t > i) n--;
      const A = l[n], B = l[n + 1], u = B && fly < 0 ? clamp((i - (B.t - SWINGS)) / SWINGS) : 0, v = u * u * (3 - 2 * u), dx = mix(A.x, B ? B.x : A.x, v) - p.x, dy = mix(A.y, B ? B.y : A.y, v) - p.y, dh = mix(A.h, B ? B.h : A.h, v) - p.h;
      lx = (-c * dx + s * dy) / SIZE; lz = (-s * dx - c * dy) / SIZE; lh = dh / SIZE; turn = a - mix(A.a, B ? B.a : A.a, v); arc = (i < 1 ? 0.62 : 0.5) * Math.sin(Math.PI * u) ** 0.8 * +(u > 0 && u < 1);
      if (fly >= 0) {
        // Rơi: chân sau đạp mép vách rồi duỗi theo sau, cuối cùng cả bốn móng vươn xuống đón đất.
        const go = span(fly, f < 2 ? 0 : 0.1, f < 2 ? 0.22 : 0.36), down = span(fly, 0.62, 1), [X, Z] = STAND[f];
        lx = mix(lx, mix(X * 1.05, X, down), go); lz = mix(lz, mix(f < 2 ? 2.05 : -2.75, Z, down), go); lh = mix(lh, mix(f < 2 ? 0.75 : 0.55, 0, down), go); turn *= 1 - go; arc = 0.3 * go * (1 - down);
      }
    }
    o.p.set(lx, lh + arc / SIZE, -lz); o.up = arc; o.turn = turn; o.swing = false; o.left = 0;
    o.x = x + SIZE * (lx * cy - lz * sy); o.z = z + SIZE * (-lx * sy - lz * cy); o.yaw = yaw + turn;
  }
}
