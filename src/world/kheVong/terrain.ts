import { crosses, GORGES, LINK, toWorld, type Gorge } from './layout';

/**
 * Địa hình quanh mỏ: nhiễu cố định theo toạ độ, đường viền khép kín của vùng chơi (dãy sân + hành lang nối của MỘT khe)
 * và độ cao núi. Vách đá (cliffs.ts) kéo lên từ đường viền này rồi nối vào đúng độ cao núi, nên kín theo cấu tạo.
 * Mỗi khe có đường viền, độ cao và bộ nhiễu riêng: gọi {@link enterGorge} trước khi dựng hay tra địa hình của khe đó.
 */

const RND = new Float32Array(4096);
{ let s = 20261226; for (let i = 0; i < RND.length; i++) { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; RND[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }
/** Lệch hạt giống theo khe: cùng một toạ độ dựng hình mà ba khe ra ba dáng đá khác nhau (khe 0: 0). */
let salt = 0;
/** Số giả ngẫu nhiên 0..1 theo ba số nguyên (nhanh hơn hash() của Kit, dùng cho hàng trăm nghìn đỉnh). */
export const rnd = (i: number, j = 0, k = 0) => { let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k + salt, 83492791); h ^= h >>> 13; return RND[(h ^ (h >>> 7)) & 4095]; };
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

interface Area { w: number; za: number; zb: number; id: number; /** Còn sân sau trong khe (có hành lang nối). */ more: boolean; /** Có hầm nối trước sân đầu khe. */ pre: boolean; /** Độ cao vách trung bình (m). */ top: number }
/** Độ cao vách trung bình của từng sân (m). Khe 0 xuống sâu dần, sân 5 là giếng nên cao nhất; hai khe sau: 12 đến 17 m. */
const TOP = [12.4, 13.6, 15, 16.4, 25, 13.2, 14.6, 15.4, 14, 13, 15.6, 16.2, 17] as const;

/** Đường viền khép kín, chạy xuống theo vách phải (+X) rồi ngược lên theo vách trái. */
function contourOf(areas: Area[]): Seg[] {
  const right: [number, number, number][] = [];   // [x, z, ải]
  for (const r of areas) { if (r.pre) right.push([LINK.half, r.za + LINK.len, r.id], [LINK.half, r.za, r.id]); right.push([r.w, r.za, r.id], [r.w, r.zb, r.id]); if (r.more) right.push([LINK.half, r.zb, r.id], [LINK.half, r.zb - LINK.len, r.id]); }
  const pts = [...right, ...[...right].reverse().map(([x, z, id]) => [-x, z, id] as [number, number, number])], out: Seg[] = [];
  let s = 0;
  pts.forEach(([ax, az], i) => {
    const [bx, bz] = pts[(i + 1) % pts.length], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, mz = (az + bz) / 2;
    const link = dz !== 0 && Math.abs(ax) === LINK.half, room = (areas.find((r) => mz <= r.za + 1e-6 && mz >= r.zb - (link ? LINK.len : 0) - 1e-6) ?? areas[0]).id;
    out.push({ ax, az, dx, dz, nx: -dz, nz: dx, len, s, room, side: dz === 0 ? 0 : ax < 0 ? -1 : 1, kind: link ? 'link' : dz === 0 ? 'end' : 'side', c0: 0, c1: 0 }); s += len;
  });
  out.forEach((a, i) => { const b = out[(i + 1) % out.length], turn = a.dx * b.dz - a.dz * b.dx; a.c1 = b.c0 = turn < 0 ? 1 : -1; });
  return out;
}
/** Gò đất vùi hai đầu cầu băng tải bắc ngang trời (rooms.ts, `over`): [ải, y, cao đầu trái, cao đầu phải], đầu cầu cách mép sân 9 m. */
const MOUNDS: readonly (readonly [number, number, number, number])[] = [[1, 25, 10.6, 14.2], [4, 29.6, 9.8, 12.4], [4, 78, 12.2, 9.8]];
interface Site { salt: number; areas: Area[]; contour: Seg[]; len: number; mounds: { x: number; z: number; h: number }[] }
const sites = GORGES.map((g: Gorge): Site => {
  const areas = g.rooms.map((r, i) => ({ w: r.width / 2, za: toWorld(r.id, 0, 0).z, zb: toWorld(r.id, r.width, r.depth).z, id: r.id, more: i + 1 < g.rooms.length || crosses(r.id, 'exit'), pre: crosses(r.id, 'entry'), top: TOP[r.id - 1] })), contour = contourOf(areas);
  const mounds = MOUNDS.filter(([s]) => g.rooms.some((r) => r.id === s)).flatMap(([s, y, l, r]) => { const w = areas.find((a) => a.id === s)!.w + 8.5, z = toWorld(s, 0, y).z; return [{ x: -w, z, h: l + 3 }, { x: w, z, h: r + 3 }]; });
  return { salt: g.id * 5003, areas, contour, len: contour.reduce((t, q) => t + q.len, 0), mounds };
});
let areas = sites[0].areas, mounds = sites[0].mounds;
/** Đường viền và chu vi của khe đang dựng. */
export let CONTOUR: Seg[] = sites[0].contour;
export let CONTOUR_LEN = sites[0].len;
/** Chuyển mọi hàm địa hình (nhiễu, đường viền, độ cao) sang khe `id`. Việc dựng chia lát nên phải gọi lại đầu mỗi lát. */
export function enterGorge(id: number) { const s = sites[id]; salt = s.salt; areas = s.areas; mounds = s.mounds; CONTOUR = s.contour; CONTOUR_LEN = s.len; }

/** Điểm có nằm trong vùng chơi (sân hoặc hành lang nối) không. */
export const inPlay = (x: number, z: number) => { const a = Math.abs(x); return areas.some((r) => (a < r.w && z < r.za && z > r.zb) || (r.more && a < LINK.half && z <= r.zb && z >= r.zb - LINK.len) || (r.pre && a < LINK.half && z >= r.za && z <= r.za + LINK.len)); };
/** Chỗ gần nhất trên đường viền: `d` khoảng cách (âm: trong vùng chơi), `s` vị trí dọc viền. Dùng chung một ô nhớ. */
export const near = { d: 0, s: 0 };
export function nearest(x: number, z: number) {
  let best = 1e9;
  for (const g of CONTOUR) { const t = Math.min(g.len, Math.max(0, (x - g.ax) * g.dx + (z - g.az) * g.dz)), px = x - g.ax - g.dx * t, pz = z - g.az - g.dz * t, q = px * px + pz * pz; if (q < best) { best = q; near.s = g.s + t; } }
  near.d = Math.sqrt(best) * (inPlay(x, z) ? -1 : 1);
  return near;
}

const top = (z: number) => {
  for (let i = 0; i < areas.length; i++) { const r = areas[i]; if (z >= r.zb) return r.top; if (r.more && z > r.zb - LINK.len) return mix(r.top, (areas[i + 1] ?? r).top, sm(0, 1, (r.zb - z) / LINK.len)); }
  return areas[areas.length - 1].top;
};
/** 1 ở dải đá mỏng giữa hai sân, 0 ở xa. */
export const between = (z: number) => { let k = 0; for (const r of areas) if (r.more) k = Math.max(k, 1 - sm(5, 13, Math.abs(z - (r.zb - LINK.len / 2)))); return k; };

/** Độ cao mặt núi tại (x, z), `d` là khoảng cách tới vùng chơi: đỉnh, yên ngựa quanh miệng mỏ rồi đồi sau lưng, xuống tới vịnh. */
export function height(x: number, z: number, d: number) {
  const t = top(z), b = between(z), notch = 1 - b * 0.24 * (1 - sm(5, 17, Math.abs(x)));
  const big = n2(x / 21 + 3.1, z / 21, 11) * 2 - 1, mid = n2(x / 8.5, z / 8.5 + 9, 12) * 2 - 1, small = n2(x / 3.1, z / 3.1, 13) * 2 - 1;
  const tor = n2(x / 12 + 7, z / 12, 14); let rim = t * notch * (0.86 + 0.14 * sm(0, 8, d)) + (big * 4.3 + mid * 1.9 + sm(0.55, 0.85, tor) * 3.4) * (1 - 0.6 * b) * (t > 20 ? 1.35 : 1) + small * 0.5;
  if (rim < 8.6) rim = 8.6 - (8.6 - rim) * 0.3;
  for (const m of mounds) { const q = (x - m.x) ** 2 + (z - m.z) ** 2; if (q < 144) rim = mix(rim, Math.max(rim, m.h), Math.exp(-q / 34) * (1 - sm(9, 12, Math.sqrt(q)))); }
  // Đồi: sống núi lớn, khe rãnh vừa chẻ sườn, bướu nhỏ
  const hill = sm(7, 58, d) * (4 + 25 * ridge(x / 46, z / 46, 17) + 6.5 * ridge(x / 18, z / 18, 19) + 2.2 * mid) * (t > 20 ? 0.7 : 1);
  return mix(rim + hill, -4, sm(74, 116, d));
}
/**
 * Sắc riêng của vách đá, cây cỏ quanh tám sân thêm (năm sân gốc không có): `rock` nhân vào màu đá, `top` phủ mặt ngửa
 * đậm `k` (tro, lá rụng, tuyết, cát), `leaf` màu lá và cỏ. Giữa hai sân màu chuyển dần dọc hành lang nối.
 */
export interface Cast { rock: number[]; top: number[]; k: number; leaf: number[][]; mix: number }
const rgb = (hex: number) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255].map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const CASTS: Record<number, Cast> = Object.fromEntries(([
  [6, [0.84, 0.93, 0.86], 0x59655a, 0.55, [0x465a3a, 0x54683f, 0x5e6844, 0x3f5140], 0.8],   // tro lạnh, rêu sẫm
  [7, [1.0, 0.95, 0.9], 0x6d6660, 0.4, [0x6a7a3c, 0x7a843d, 0x8a8648, 0x5c6f38], 0.35],   // bụi than
  [8, [0.98, 0.84, 0.78], 0x7d3a2c, 0.6, [0xa23a28, 0xb84c2c, 0x8c2f26, 0xc26a34], 1],   // lá đỏ phủ đá
  [9, [0.92, 0.9, 1.04], 0x8d86a4, 0.45, [0x6e5a92, 0x8a70ae, 0x4c5c5c, 0x5a6e58], 0.85],   // hoa tím
  [10, [1.0, 0.85, 0.72], 0x5e4438, 0.55, [0x8a6a30, 0x9c7636, 0x74502c, 0x6e6a38], 0.85],   // đá nung, cỏ cháy
  [11, [0.9, 0.99, 1.1], 0xe6eef6, 0.96, [0xb8c8cc, 0x8fa6a4, 0xd4dee4, 0x6f8a84], 0.85],   // tuyết phủ
  [12, [0.82, 0.86, 0.98], 0x5c6070, 0.45, [0x4c5a48, 0x59664e, 0x646a50, 0x3e4c48], 0.8],   // đá ướt giông
  [13, [1.1, 0.99, 0.84], 0xcaa873, 0.4, [0xa08c3c, 0x8a8a3e, 0xb89a44, 0x748044], 0.75],   // nắng vàng
] as [number, number[], number, number, number[], number][]).map(([id, rock, top, k, leaf, m]) => [id, { rock, top: rgb(top).map((c) => c * (k > 0.9 ? 1.7 : 1)), k, leaf: leaf.map(rgb), mix: m }]));
const blend: Cast = { rock: [1, 1, 1], top: [0, 0, 0], k: 0, leaf: [], mix: 0 };
/** Sắc của vách ở độ sâu `z` trong khe đang dựng; null ở khe 0. */
export function castAt(z: number): Cast | null {
  const i = areaOf(z), a = areas[i], c = CASTS[a.id]; if (!c) return null;
  const far: Area | undefined | null = z < a.zb ? areas[i + 1] : z > a.za && i ? areas[i - 1] : null, o = far && CASTS[far.id]; if (!o) return c;
  const t = 0.5 * sm(0, LINK.len / 2, z < a.zb ? a.zb - z : z - a.za);
  for (let v = 0; v < 3; v++) { blend.rock[v] = mix(c.rock[v], o.rock[v], t); blend.top[v] = mix(c.top[v], o.top[v], t); } blend.k = mix(c.k, o.k, t); blend.leaf = c.leaf; blend.mix = c.mix; return blend;
}
/** Sân gần nhất theo z: số thứ tự trong khe, từ 0. */
export const areaOf = (z: number) => { for (let i = 0; i < areas.length; i++) if (z >= areas[i].zb - LINK.len / 2) return i; return areas.length - 1; };
