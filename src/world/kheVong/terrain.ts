import { LINK, ROOMS, toWorld } from './layout';

/**
 * Địa hình quanh mỏ Khe Vọng: nhiễu cố định theo toạ độ, đường viền khép kín của vùng chơi (năm sân + hành lang nối)
 * và độ cao núi. Vách đá (cliffs.ts) kéo lên từ đường viền này rồi nối vào đúng độ cao núi, nên kín theo cấu tạo.
 */

const RND = new Float32Array(4096);
{ let s = 20261226; for (let i = 0; i < RND.length; i++) { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; RND[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }
/** Số giả ngẫu nhiên 0..1 theo ba số nguyên (nhanh hơn hash() của Kit, dùng cho hàng trăm nghìn đỉnh). */
export const rnd = (i: number, j = 0, k = 0) => { let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791); h ^= h >>> 13; return RND[(h ^ (h >>> 7)) & 4095]; };
const fade = (t: number) => t * t * (3 - 2 * t);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 dưới `a`, 1 trên `b`, mượt ở giữa. */
export const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Nhiễu mượt 0..1 một, hai, ba chiều. */
export function n1(x: number, seed: number) { const i = Math.floor(x); return mix(rnd(i, seed, 7), rnd(i + 1, seed, 7), fade(x - i)); }
export function n2(x: number, y: number, seed: number) {
  const i = Math.floor(x), j = Math.floor(y), u = fade(x - i), v = fade(y - j);
  return mix(mix(rnd(i, j, seed), rnd(i + 1, j, seed), u), mix(rnd(i, j + 1, seed), rnd(i + 1, j + 1, seed), u), v);
}
export function n3(x: number, y: number, z: number, seed: number) { const k = Math.floor(z); return mix(n2(x, y, seed + k * 131), n2(x, y, seed + (k + 1) * 131), fade(z - k)); }
/** Sống núi: 0..1, nhọn ở đỉnh, thoải ở chân. */
const ridge = (x: number, y: number, seed: number) => { const a = 1 - Math.abs(n2(x, y, seed) * 2 - 1), b = 1 - Math.abs(n2(x * 2.1 + 5, y * 2.1, seed + 1) * 2 - 1); return a * 0.68 + b * a * 0.32; };

/** Một đoạn thẳng của đường viền: (dx, dz) hướng chạy, (nx, nz) hướng ra ngoài (vào trong đá). `c0`, `c1`: góc ở đầu / cuối (1: góc sân, đá loe ra; −1: góc cổng, đá nhô vào). */
export interface Seg { ax: number; az: number; dx: number; dz: number; nx: number; nz: number; len: number; s: number; room: number; side: -1 | 0 | 1; kind: 'side' | 'end' | 'link'; c0: number; c1: number }

const areas = ROOMS.map((r) => { const a = toWorld(r.id, 0, 0), b = toWorld(r.id, r.width, r.depth); return { w: r.width / 2, za: a.z, zb: b.z, id: r.id }; });

/** Đường viền khép kín, chạy xuống theo vách phải (+X) rồi ngược lên theo vách trái. */
export const CONTOUR: Seg[] = (() => {
  const right: [number, number, number][] = [];   // [x, z, ải]
  for (const r of areas) { right.push([r.w, r.za, r.id], [r.w, r.zb, r.id]); if (r.id < areas.length) right.push([LINK.half, r.zb, r.id], [LINK.half, r.zb - LINK.len, r.id]); }
  const pts = [...right, ...[...right].reverse().map(([x, z, id]) => [-x, z, id] as [number, number, number])], out: Seg[] = [];
  let s = 0;
  pts.forEach(([ax, az], i) => {
    const [bx, bz] = pts[(i + 1) % pts.length], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, mz = (az + bz) / 2;
    const link = dz !== 0 && Math.abs(ax) === LINK.half, room = (areas.find((r) => mz <= r.za + 1e-6 && mz >= r.zb - (link ? LINK.len : 0) - 1e-6) ?? areas[0]).id;
    out.push({ ax, az, dx, dz, nx: -dz, nz: dx, len, s, room, side: dz === 0 ? 0 : ax < 0 ? -1 : 1, kind: link ? 'link' : dz === 0 ? 'end' : 'side', c0: 0, c1: 0 }); s += len;
  });
  out.forEach((a, i) => { const b = out[(i + 1) % out.length], turn = a.dx * b.dz - a.dz * b.dx; a.c1 = b.c0 = turn < 0 ? 1 : -1; });
  return out;
})();
export const CONTOUR_LEN = CONTOUR.reduce((t, g) => t + g.len, 0);

/** Điểm có nằm trong vùng chơi (sân hoặc hành lang nối) không. */
export const inPlay = (x: number, z: number) => { const a = Math.abs(x); return areas.some((r) => (a < r.w && z < r.za && z > r.zb) || (r.id < areas.length && a < LINK.half && z <= r.zb && z >= r.zb - LINK.len)); };
/** Chỗ gần nhất trên đường viền: `d` khoảng cách (âm: trong vùng chơi), `s` vị trí dọc viền. Dùng chung một ô nhớ. */
export const near = { d: 0, s: 0 };
export function nearest(x: number, z: number) {
  let best = 1e9;
  for (const g of CONTOUR) { const t = Math.min(g.len, Math.max(0, (x - g.ax) * g.dx + (z - g.az) * g.dz)), px = x - g.ax - g.dx * t, pz = z - g.az - g.dz * t, q = px * px + pz * pz; if (q < best) { best = q; near.s = g.s + t; } }
  near.d = Math.sqrt(best) * (inPlay(x, z) ? -1 : 1);
  return near;
}

/** Độ cao vách trung bình của từng sân (m): xuống sâu dần, sân 5 là giếng nên cao nhất. */
export const TOP = [12.4, 13.6, 15, 16.4, 25] as const;
const top = (z: number) => {
  for (let i = 0; i < areas.length; i++) { const r = areas[i]; if (z >= r.zb) return TOP[i]; if (i + 1 < areas.length && z > r.zb - LINK.len) return mix(TOP[i], TOP[i + 1], sm(0, 1, (r.zb - z) / LINK.len)); }
  return TOP[4];
};
/** 1 ở dải đá mỏng giữa hai sân, 0 ở xa. */
export const between = (z: number) => { let k = 0; for (const r of areas) if (r.id < areas.length) k = Math.max(k, 1 - sm(5, 13, Math.abs(z - (r.zb - LINK.len / 2)))); return k; };

/** Gò đất vùi hai đầu cầu băng tải bắc ngang trời (rooms.ts, `over`): [ải, y, cao đầu trái, cao đầu phải], đầu cầu cách mép sân 9 m. */
const MOUNDS = ([[1, 25, 10.6, 14.2], [4, 29.6, 9.8, 12.4], [4, 78, 12.2, 9.8]] as const).flatMap(([s, y, l, r]) => { const p = toWorld(s, 0, y), w = -p.x + 8.5; return [{ x: -w, z: p.z, h: l + 3 }, { x: w, z: p.z, h: r + 3 }]; });

/** Độ cao mặt núi tại (x, z), `d` là khoảng cách tới vùng chơi: đỉnh, yên ngựa quanh miệng mỏ rồi đồi sau lưng, xuống tới vịnh. */
export function height(x: number, z: number, d: number) {
  const t = top(z), b = between(z), notch = 1 - b * 0.24 * (1 - sm(5, 17, Math.abs(x)));
  const big = n2(x / 21 + 3.1, z / 21, 11) * 2 - 1, mid = n2(x / 8.5, z / 8.5 + 9, 12) * 2 - 1, small = n2(x / 3.1, z / 3.1, 13) * 2 - 1;
  const tor = n2(x / 12 + 7, z / 12, 14); let rim = t * notch * (0.86 + 0.14 * sm(0, 8, d)) + (big * 4.3 + mid * 1.9 + sm(0.55, 0.85, tor) * 3.4) * (1 - 0.6 * b) * (t > 20 ? 1.35 : 1) + small * 0.5;
  if (rim < 8.6) rim = 8.6 - (8.6 - rim) * 0.3;
  for (const m of MOUNDS) { const q = (x - m.x) ** 2 + (z - m.z) ** 2; if (q < 144) rim = mix(rim, Math.max(rim, m.h), Math.exp(-q / 34) * (1 - sm(9, 12, Math.sqrt(q)))); }
  // Đồi: sống núi lớn, khe rãnh vừa chẻ sườn, bướu nhỏ
  const hill = sm(7, 58, d) * (4 + 25 * ridge(x / 46, z / 46, 17) + 6.5 * ridge(x / 18, z / 18, 19) + 2.2 * mid) * (t > 20 ? 0.7 : 1);
  return mix(rim + hill, -4, sm(74, 116, d));
}
/** Sân (1..5) gần nhất theo z. */
export const areaOf = (z: number) => { for (const r of areas) if (z >= r.zb - LINK.len / 2) return r.id; return areas.length; };
