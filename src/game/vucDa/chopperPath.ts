import { room, toRoom, toWorld } from '../../world/kheVong/layout';
import { opening } from './opening';
import { REST, restSpot } from './rest';

/**
 * Đường bay của trực thăng cứu hộ (người dùng 2027-01-01): phim mở màn thả đội xuống sân đầu, và chuyến thả thang dây cạnh cổng sau mỗi boss.
 * Chỉ là số liệu theo thời gian, không cần trình duyệt nên kiểm được bằng test. Hình ở chopperModel.ts, rescue.ts.
 * Mốc bay ghi theo toạ độ sân: x sang phải, y đi sâu vào mỏ, h độ cao sàn khoang.
 */
export interface Fly { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }
/** [giây, x, y, h, hướng mũi (rad, 0 nhìn vào sâu, dương quay trái)] */
type Key = readonly [number, number, number, number, number];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Nội suy Hermite qua các mốc; đứng yên ở mốc đầu khoảng treo vì hai mốc trùng nhau cho vận tốc 0. */
function along(keys: readonly Key[], t: number, k: number): number {
  const n = keys.length; if (t <= keys[0][0]) return keys[0][k] + slope(keys, 0, k) * (t - keys[0][0]); if (t >= keys[n - 1][0]) return keys[n - 1][k] + slope(keys, n - 1, k) * (t - keys[n - 1][0]);
  let i = 0; while (keys[i + 1][0] < t) i++;
  const a = keys[i], b = keys[i + 1], d = b[0] - a[0], u = (t - a[0]) / d, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * d * slope(keys, i, k) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * d * slope(keys, i + 1, k);
}
/** Độ dốc ở một mốc: đang đổi chiều hoặc đang đứng thì bằng 0, để không vọt quá chỗ treo rồi giật lại. */
function slope(keys: readonly Key[], i: number, k: number): number {
  const a = keys[i - 1], b = keys[i], c = keys[i + 1]; if (!a) return (c[k] - b[k]) / (c[0] - b[0]); if (!c) return (b[k] - a[k]) / (b[0] - a[0]);
  const p = (b[k] - a[k]) / (b[0] - a[0]), q = (c[k] - b[k]) / (c[0] - b[0]); return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
}
/** Thân nghiêng theo gia tốc: chúi mũi khi lao đi, ngửa mũi khi hãm. */
function fly(stage: number, keys: readonly Key[], t: number): Fly {
  const at = (s: number) => toWorld(stage, along(keys, s, 1), along(keys, s, 2), along(keys, s, 3)), e = 0.22, p = at(t), a = at(t - e), b = at(t + e), yaw = along(keys, t, 4);
  const ax = (a.x + b.x - 2 * p.x) / (e * e), az = (a.z + b.z - 2 * p.z) / (e * e), ahead = -ax * Math.sin(yaw) - az * Math.cos(yaw), right = ax * Math.cos(yaw) - az * Math.sin(yaw);
  return { x: p.x, y: p.y + 0.09 * Math.sin(t * 1.7), z: p.z, yaw, pitch: clamp(-ahead * 0.02, -0.3, 0.22) + 0.012 * Math.sin(t * 1.3), roll: clamp(-right * 0.03, -0.32, 0.32) + 0.014 * Math.sin(t * 1.1 + 1) };
}

// ───────────────────────── Thả thang dây sau boss ─────────────────────────

/** Thang ở giữa cửa, lệch về đuôi chừng này so với tâm thân (m). */ const DOOR = 0.15;
/** Đường bay tới chỗ treo, theo giây từ lúc boss gục xong; `leave`: giây từ lúc bắt đầu bay đi (−1: chưa đi). */
export function rescuePath(stage: number, t: number, leave = -1): Fly {
  const p = restSpot(stage), r = room(stage), s = p.side, cx = r.width / 2 + s * (p.aside - DOOR), cy = r.depth - p.back + REST.off, h = REST.height, face = (s * Math.PI) / 2, C = REST.come;
  if (leave >= 0) return fly(stage, [[0, cx, cy, h, face], [1, cx, cy, h + 1.6, face], [2.6, cx + s * 5, cy + 3, h + 15, face * 0.7], [5, cx + s * 22, cy + 26, h + 32, 0]], leave);
  return t > C + 0.6 ? hang(stage, cx, cy, h, face, t) : fly(stage, [[0, cx + s * 16, cy + 50, h + 32, Math.PI * s], [C * 0.38, cx + s * 7, cy + 22, h + 26, Math.PI * s], [C * 0.66, cx + s * 1.5, cy + 4, h + 17.5, s * 2.35], [C, cx, cy, h, face], [C + 1, cx, cy, h, face]], t);
}
/** Treo tại chỗ, lắc nhẹ. */
function hang(stage: number, x: number, y: number, h: number, yaw: number, t: number): Fly { const p = toWorld(stage, x, y, h); return { x: p.x, y: p.y + 0.09 * Math.sin(t * 1.7), z: p.z, yaw, pitch: 0.012 * Math.sin(t * 1.3), roll: 0.014 * Math.sin(t * 1.1 + 1) }; }

// ───────────────────────── Phim mở màn ─────────────────────────

/** Người đứng ở (x, z) còn nghe được trực thăng lưu game của ải `stage` không: chỉ khi chưa qua cổng sang màn sau. */
export const liftHeard = (stage: number, x: number, z: number) => toRoom(stage, x, z).y < room(stage).depth;

/** Phim mở màn ở sân đầu: máy bay tới, từng người nhảy xuống, máy bay đi; giờ giấc theo số người ở opening.ts. `stage`: sân; `at`: chỗ treo (x, y, h); `line`: hàng đáp (y); `apart`: cách nhau. */
export const LAND = { stage: 1, at: [24, 6, 5.3], line: 10.2, apart: 1.9, /** Đà nhún lên lúc nhảy (m/s). */ hop: 1.5, fall: 9.8 } as const;
const [HX, HY, HH] = LAND.at, WEST = Math.PI / 2;
const COME: readonly Key[] = [[0, 58, -62, 42, 0.46], [1.5, 43, -34, 33, 0.48], [2.6, 32, -11, 27, 0.62], [3.5, 25.5, 3, 15.5, 1.15], [4.4, HX, HY, HH, WEST]], ways = new Map<number, readonly Key[]>();
/** Đường bay của phim với đội `n` người: treo tới khi người cuối nhảy xong mới đi. */
export function openPath(t: number, n: number): Fly {
  let keys = ways.get(n); const { leave: L, gone } = opening(n);
  if (!keys) ways.set(n, keys = [...COME, [L, HX, HY, HH, WEST], [L + 0.8, HX, HY - 0.5, HH + 2.2, WEST], [L + 1.9, HX - 5, HY - 3, HH + 13, WEST - 0.2], [L + 3.3, HX - 20, HY - 14, HH + 24, WEST - 0.4], [gone, HX - 60, HY - 44, HH + 36, WEST - 0.5]]);
  return fly(LAND.stage, keys, t);
}

/** Chỗ đáp của người thứ `i` trong đội `n` người: hàng ngang, người giữa nhích lên trước. Cũng là chỗ đứng lúc vào trận. */
export function landing(i: number, n: number) { const k = slotOf(i, n) - (n - 1) / 2; return toWorld(LAND.stage, HX + k * LAND.apart, LAND.line - Math.abs(k) * 0.4); }
/** Người đầu danh sách đứng giữa hàng, những người sau xen kẽ hai bên. */
const slotOf = (i: number, n: number) => { const mid = Math.floor((n - 1) / 2), d = Math.ceil(i / 2); return mid + (i % 2 ? d : -d); };
/** Người đầu danh sách nhảy sau cùng. */
export const jumpAt = (i: number, n: number) => opening(n).jumps[n - 1 - i].jump;
/** Chỗ ngồi trong khoang (x sang phải thân, z về đuôi): hai người ở cửa bên phải nhảy trước. */
const SEATS = [[0.72, -0.4], [0.72, 0.72], [0, -0.35], [0, 0.7], [-0.62, 0.2]] as const;
export interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; crouch: number; ground: boolean }
/** Tư thế của người thứ `i` ở giây `t` của phim; `floor`: độ cao đất chỗ đáp. */
export function dropPose(i: number, n: number, t: number, floor = 0): Drop {
  const go = jumpAt(i, n), end = landing(i, n), inside = (s: number, seat: readonly [number, number]) => { const f = openPath(s, n), c = Math.cos(f.yaw), q = Math.sin(f.yaw); return { x: f.x + seat[0] * c + seat[1] * q, y: f.y + Math.sin(f.roll) * seat[0] - Math.sin(f.pitch) * seat[1], z: f.z - seat[0] * q + seat[1] * c }; };
  const seat = SEATS[(n - 1 - i) % SEATS.length], step = clamp((t - (go - 0.42)) / 0.42, 0, 1), k = step * step * (3 - 2 * step), door: [number, number] = [seat[0] + (1.3 - seat[0]) * k, seat[1] + (clamp(seat[1], -0.5, 0.75) - seat[1]) * k];
  if (t < go) { const p = inside(t, door); return { ...p, vx: 0, vy: 0, vz: 0, crouch: 1 - 0.35 * k, ground: true }; }
  const a = inside(go, [1.3, clamp(seat[1], -0.5, 0.75)]), T = (LAND.hop + Math.sqrt(LAND.hop ** 2 + 2 * LAND.fall * Math.max(0, a.y - floor))) / LAND.fall, u = t - go;
  if (u < T) { const s = u / T, side = s * s * (1.6 - 0.6 * s), vx = ((end.x - a.x) * (3.2 * s - 1.8 * s * s)) / T, vz = (end.z - a.z) / T; return { x: a.x + (end.x - a.x) * side, y: a.y + LAND.hop * u - (LAND.fall * u * u) / 2, z: a.z + (end.z - a.z) * s, vx, vy: LAND.hop - LAND.fall * u, vz, crouch: clamp(0.65 - u * 2, 0, 1) + clamp((u - T + 0.18) / 0.18, 0, 0.5), ground: false }; }
  const w = u - T; return { x: end.x, y: floor, z: end.z, vx: 0, vy: 0, vz: 0, crouch: w < 0.28 ? 0.5 + (w / 0.28) * 0.5 : clamp(1 - (w - 0.28) / 0.55, 0, 1), ground: true };
}
/** Giây người thứ `i` chạm đất. */
export function landsAt(i: number, n: number): number { let a = jumpAt(i, n), b = a + 3; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (dropPose(i, n, m).ground && m > jumpAt(i, n)) b = m; else a = m; } return b; }
