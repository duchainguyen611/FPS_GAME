/**
 * Đại Dịch — cho bot nhảy tới mọi chỗ người chơi đứng được (nóc vật nấp, tường thấp, hòm, lan can đá…).
 * Lưới đi bộ không có các nóc này. Ở đây dò từng nóc, thử nhảy tới bằng đúng vật lý của Character (không dịch chuyển),
 * chỗ nào thử được mới thành một `Perch` có sẵn lối lên và lối xuống. Bệ dựng tay nằm ở world/coLang/layout.ts.
 */
import { blockedAt, supportBelow, type AABB } from '../../world/collision';
import type { NavGrid } from '../../world/nav';
import { landing, LEAP_ROUTES, PERCHES, SOLIDS, type At, type Perch } from '../../world/coLang/layout';
import { Character, GRAVITY, JUMP_V, newWeapon } from '../character';
import { AI } from './config';
import baked from './hops.data.json';

export interface Step { x: number; z: number; jump: boolean }
/** Đã đứng lên mốc `w` chưa. */
export const landed = (c: Character, w: At) => c.onGround && Math.abs(c.pos.y - w.y) < 0.12 && Math.hypot(w.x - c.pos.x, w.z - c.pos.z) < 0.35;

/**
 * Lái một bước nhảy tới `w`: đi thẳng về bục, chỉ bật khi đã đủ đà và không còn trôi ngang; trên không thì chỉnh vận
 * tốc để rơi đúng giữa bục (chỉnh gió có hạn như người chơi, luật trong Character.move).
 */
export function steerJump(c: Character, w: At, boxes: AABB[]): Step {
  const dx = w.x - c.pos.x, dz = w.z - c.pos.z, d = Math.hypot(dx, dz), nx = dx / (d || 1), nz = dz / (d || 1), J = AI.jumpSteer;
  const along = c.vel.x * nx + c.vel.z * nz, sx = c.vel.x - nx * along, sz = c.vel.z - nz * along;
  // Bục cao hơn, hoặc ngang tầm mà ở giữa là khe hở: phải bật, bước qua là rơi
  const up = w.y > c.pos.y + 0.3 || (c.onGround && w.y > c.pos.y - J.level && d > J.gap && supportBelow(boxes, c.pos.x + dx / 2, c.pos.y + 0.05, c.pos.z + dz / 2, 0.1, 0.65) === -Infinity);
  const g = GRAVITY * c.gravityMul, vy = c.onGround ? (up ? JUMP_V * c.jumpMul : 0) : c.vel.y;
  // Còn bao lâu thì rơi xuống ngang mặt bục
  const air = c.onGround && !up ? 0 : (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (c.pos.y - w.y)))) / g, need = air > 0.05 ? d / air : d * J.brake;
  if (!c.onGround) {
    const ax = nx * need - c.vel.x, az = nz * need - c.vel.z, l = Math.hypot(ax, az);
    return l < 0.05 ? { x: 0, z: 0, jump: false } : { x: ax / l, z: az / l, jump: false };
  }
  const max = Math.max(0.1, c.maxSpeed()), want = up ? Math.min(max, Math.max(need, J.run)) : Math.min(max, d * J.brake);
  const x = nx * want - sx * J.straighten, z = nz * want - sz * J.straighten, l = Math.max(max, Math.hypot(x, z));
  const ready = along >= Math.min(need, max) * J.speed && Math.hypot(sx, sz) < J.drift, wall = d < J.wall && along < 0.5;   // áp sát thành bục: bật thẳng rồi trườn lên
  // Khe rộng: chạy tới sát mép rồi mới bật
  const edge = up && ready && d >= J.reach && d < AI.hop.reach && supportBelow(boxes, c.pos.x + nx * J.edge, c.pos.y + 0.05, c.pos.z + nz * J.edge, 0.4, 0.3) === -Infinity;
  return { x: x / l, z: z / l, jump: up && ((d < J.reach && (ready || wall)) || edge) };
}

const DT = 1 / 60, R = 0.42, H = 1.8;
let dummy: Character | null = null;
/** Nhảy được chắc tay: thử với tốc độ chậm (súng nặng), thường, nhanh (Quái Trùm nổi giận), đứng lệch hai phía. */
const works = (boxes: AABB[], a: At, b: At) => AI.hop.speeds.every((k, i) => attempt(boxes, { ...a, x: a.x + (i - 1) * 0.2, z: a.z + (1 - i) * 0.2 }, b, k));
/** Đi / nhảy thử từ `a` tới `b` bằng vật lý thật. */
function attempt(boxes: AABB[], a: At, b: At, speed: number): boolean {
  const c = dummy ??= Object.assign(new Character('', 'blue', false, -1), { slots: { knife: newWeapon('dao') }, current: 'knife' });
  c.pos.set(a.x, a.y + 0.01, a.z); c.vel.set(0, 0, 0); c.onGround = true; c.crouchAmt = 0; c.speedMul = speed;
  for (let t = 0; t < AI.hop.trySeconds; t += DT) {
    const s = steerJump(c, b, boxes);
    c.move(s.x, s.z, s.jump, DT, boxes);
    if (landed(c, b)) return true;
    if (c.pos.y < Math.min(a.y, b.y) - 0.3) return false;
  }
  return false;
}

/** Bục của các tuyến nhảy: lưới chỉ tới được bằng cách thả mình từ sàn trên xuống, nên vẫn phải dò lối nhảy lên. */
const LEAPS = SOLIDS.filter((s) => s.shape === 'leap');
const onLeap = (x: number, y: number, z: number) => LEAPS.some((s) => Math.abs(s.y1 - y) < 0.1 && x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R);   // kể cả đứng chênh ngoài mép
/** Các điểm đứng được trên nóc một khối. Rỗng nếu lưới đi bộ đã phủ mặt đó (sàn lầu, mặt đài): chỉ là mép lưới bỏ trống. */
function points(boxes: AABB[], nav: NavGrid, s: (typeof SOLIDS)[number]): At[] {
  const axis = (lo: number, hi: number) => { const n = Math.max(1, Math.round((hi - lo) / AI.hop.spacing)); const a = Array.from({ length: n }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / n); return hi - lo > 1 ? [...a, lo + 0.2, hi - 0.2] : a; };   // thêm hai mép: bồn cây có thân ở giữa
  const out: At[] = [];
  for (const x of axis(s.x0, s.x1)) for (const z of axis(s.z0, s.z1)) {
    if (blockedAt(boxes, x, s.y1 + 0.02, z, R, H) || Math.abs(supportBelow(boxes, x, s.y1 + 0.02, z, 0.4, 0.1) - s.y1) > 0.05) continue;
    if (s.shape !== 'leap' && nav.heightsAt(x, z).some((y) => Math.abs(y - s.y1) < 0.3)) return [];
    out.push({ x, y: s.y1, z });
  }
  return out;
}

/** Mọi nóc nhảy tới được trên Di Tích Cổ, ngoài các bệ dựng tay. Dò sẵn bằng `npm run gen:hops`: dò lúc vào trận làm khựng tới hơn 1 giây. */
export const HOPS = baked as unknown as Perch[];
/** Dò lại từ đầu (chỉ cho gen-hops.mjs và test). */
export function scanHops(nav: NavGrid, boxes: AABB[]): Perch[] {
  interface Node { p: At; at: number; chain: At[] | null }   // chain: chỗ đứng trên lưới rồi các mốc nhảy tới đây
  const tops = SOLIDS.filter((s) => !s.stairs && s.shape !== 'rail' && s.y1 >= 0.5 && s.y1 <= AI.hop.maxY && !PERCHES.some((p) => p.y === s.y1 && p.x0 === s.x0 && p.z0 === s.z0));
  const nodes: Node[] = tops.flatMap((s, at) => points(boxes, nav, s).map((p) => ({ p, at, chain: null }))), ways = new Map<number, At[][]>();
  const far = (a: At, b: At) => Math.hypot(a.x - b.x, a.z - b.z), rise = AI.hop.rise;
  const add = (n: Node, chain: At[]) => {
    n.chain ??= chain;
    const w = ways.get(n.at) ?? ways.set(n.at, []).get(n.at)!;
    if (w.length < AI.hop.ways && w.every((o) => far(o.at(-1)!, chain.at(-1)!) > 0.9)) w.push(chain);
  };
  /** Chỗ đứng trên lưới quanh một điểm, gần trước. */
  const ground = function* (p: At, lo: number, hi: number) {
    for (const r of [1.1, 1.5, 1.9, 2.4]) for (let i = 0; i < 8; i++) {
      const x = p.x + Math.sin((i * Math.PI) / 4) * r, z = p.z + Math.cos((i * Math.PI) / 4) * r;
      for (const h of nav.heightsAt(x, z)) if (h - p.y >= lo && h - p.y <= hi && nav.isFree(x, z, h) && !blockedAt(boxes, x, h + 0.02, z, R, H)) {
        // Lưới ghi mặt hồ là 0 m, chân người lội thì ở đáy hồ: lấy đúng chỗ đặt chân thật, không thì bot đứng chờ mãi ở mốc đầu
        const y = supportBelow(boxes, x, h + 0.05, z, 0.1, 0.6);
        if (y === -Infinity) continue;
        const path = nav.findPath(0, -9.6, Math.round(x * 2) / 2, Math.round(z * 2) / 2, 0, y), end = path?.at(-1);   // lưới phải dẫn được tới tận nơi
        if (end && Math.hypot(end.x - x, end.z - z) < 0.8 && Math.abs(end.y - y) < 0.5 && !onLeap(x, y, z) && !path!.some((q) => onLeap(q.x, q.y, q.z))) yield { x, y, z };   // chỉ tới được bằng cách thả mình qua bục thì không tính là chân bậc
      }
    }
  };
  let front: Node[] = [];
  for (const n of nodes) {
    for (const g of ground(n.p, -rise, 1)) if ((ways.get(n.at)?.length ?? 0) < AI.hop.ways || !n.chain) { if (works(boxes, g, n.p)) add(n, [g, n.p]); if (n.chain) break; }
    if (n.chain) front.push(n);
  }
  // Từ bệ dựng tay cũng nhảy tiếp được
  for (const p of PERCHES) for (const c of p.climbs) { const l = landing(p, c.via.at(-1)!); front.push({ p: l, at: -1, chain: [c.from, ...c.via, l] }); }
  while (front.length) {
    const next: Node[] = [];
    for (const n of nodes) {
      if (n.chain) continue;
      const from = front.find((f) => f.chain!.length < AI.hop.steps && far(f.p, n.p) < AI.hop.reach && n.p.y - f.p.y <= rise && n.p.y - f.p.y > -1.5 && works(boxes, f.p, n.p));
      if (from) { add(n, [...from.chain!, n.p]); next.push(n); }
    }
    front = next;
  }
  // Chín tuyến nhảy dựng sẵn: lên được từ cả hai đầu, miễn đầu đó là chỗ đi bộ tới
  for (const { nodes: way } of LEAP_ROUTES) for (const r of [way, [...way].reverse()]) {
    if (onLeap(r[0].x, r[0].y, r[0].z)) continue;
    r.forEach((p, i) => {
      const at = i ? tops.findIndex((s) => s.shape === 'leap' && Math.abs(s.y1 - p.y) < 0.05 && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) : -1, w = ways.get(at);
      if (w && i < AI.hop.steps && w.every((o) => far(o[0], r[0]) > 2)) w.push(r.slice(0, i + 1));
    });
  }
  const out: Perch[] = [];
  for (const [at, chains] of ways) {
    const s = tops[at], mine = nodes.filter((n) => n.at === at && n.chain).map((n) => n.p);
    const exits: At[] = [];
    for (const p of mine) for (const g of ground(p, -3, 0.3)) if (works(boxes, p, g)) { exits.push(g); break; }
    out.push({ id: `hop${at}`, name: '', cap: 2, near: '', posts: mine.map((p) => [p.x, p.z]), x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1, base: s.y0, y: s.y1, leap: s.shape === 'leap', top: mine[0], exit: exits[0] ?? chains[0].at(-2)!, exits,
      climbs: chains.map((c) => ({ from: c[0], via: c.slice(1, -1), land: c.at(-1)! })) });
  }
  return out;
}
