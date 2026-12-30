import * as THREE from 'three';
import { Forge } from './forge';
import { room, toWorld, type Room } from './layout';
import { localCavesOf, localRect, type LocalCave } from './local';
import type { Layer } from '../saPa/kit';
import type { Work } from './slice';
import { CRETE, IRON, kitWork, SOFT, SOIL, TIN } from './parts';

/** Khoảng chừa trống trước tâm miệng hang quái (m theo z) và khoảng cách tối thiểu của cột đèn. */
export const CAVE_CLEAR = 2.8, LAMP_CLEAR = 3.2;
/** Máy quay xa mép khúc sân hơn chừng này mét thì khỏi vẽ: đồ nhỏ (sỏi, bu lông, dụng cụ), đồ vừa (đồ mỏ dọc tường, ray, vết trên đất), lớp phụ của khung sân (sơn, biển, đèn…). */
const REACH = { small: 12, mid: 38, trim: 60 };
/** Lớp của khung sân vẽ ở mọi khoảng cách: đất, bê tông, tôn, thép. */
const CORE = new Set<Layer>([SOIL, CRETE, TIN, IRON]);

/**
 * Một sân đang dựng: chia theo chiều sâu thành vài khúc (khúc khuất thì khỏi vẽ), mỗi khúc có ba bộ gom:
 * khung sân luôn vẽ (`base`: nền, tường, nhà, cổng), đồ vừa (`big`), đồ nhỏ (`small`).
 * Toạ độ sân: x sang phải, y đi sâu; `wx`, `wz` đổi sang toạ độ dựng hình (trục khe ở x = 0, xem local.ts).
 */
export class Yard {
  readonly r: Room; readonly W: number; readonly D: number; readonly caves: LocalCave[];
  private readonly z0: number; private readonly bases: Forge[]; private readonly bigs: Forge[]; private readonly smalls: Forge[];
  constructor(readonly id: number, private readonly cuts = 1) {
    this.r = room(id); this.W = this.r.width; this.D = this.r.depth; this.caves = localCavesOf(id); this.z0 = toWorld(id, 0, 0).z;
    const kits = () => Array.from({ length: cuts }, () => new Forge(SOFT)); this.bases = kits(); this.bigs = kits(); this.smalls = kits();
  }
  wx(x: number) { return x - this.W / 2; }
  wz(y: number) { return this.z0 - y; }
  private part(y: number) { return Math.max(0, Math.min(this.cuts - 1, Math.floor((y / this.D) * this.cuts))); }
  base(y: number) { return this.bases[this.part(y)]; }
  big(y: number) { return this.bigs[this.part(y)]; }
  small(y: number) { return this.smalls[this.part(y)]; }
  /** Độ sâu y ở vách `side` có trống miệng hang không (cách tâm hang hơn `pad` mét). */
  clear(side: number, y: number, pad: number = CAVE_CLEAR) { return this.caves.every((c) => c.side !== side || Math.abs(c.z - this.wz(y)) >= pad); }
  /** Quanh (x, y) trong `pad` mét không có máy, chỗ đứng…; thùng đạn chừa thêm 1,8 m. */
  free(x: number, y: number, pad: number) { return this.r.marks.every((m) => Math.hypot(m.x - x, m.y - y) >= (m.id === 'A' ? Math.max(pad, 0) + 1.8 : pad)); }
  /** Chỗ (y ± h) sát vách `side` bị mỏm đá hay khối đặc của sân thêm chiếm. */
  buried(side: number, y: number, h: number) { return this.r.pieces.some((p) => p.kind === 'solid' && p.name !== 'edge' && p.name !== 'wall' && (side < 0 ? p.x - p.w / 2 < 1.2 : p.x + p.w / 2 > this.W - 1.2) && p.y - p.d / 2 < y + h && p.y + p.d / 2 > y - h); }
  /** Khoảng cách tới khối đặc gần nhất trong sân (0 = nằm trong khối). */
  toSolid(x: number, y: number) {
    let d = 99; const X = this.wx(x), Z = this.wz(y);
    for (const p of this.r.pieces) { if (p.kind !== 'solid' || p.name === 'edge' || p.name === 'wall') continue; const q = localRect(this.id, p); d = Math.min(d, Math.hypot(Math.max(q.minX - X, 0, X - q.maxX), Math.max(q.minZ - Z, 0, Z - q.maxZ))); }
    return d;
  }
  /** Tam giác theo lớp, để soát ngân sách. */
  tally() { const n = (l: Forge[]) => l.reduce((s, f) => s + f.count(), 0); return { base: n(this.bases), big: n(this.bigs), small: n(this.smalls), shadow: [...this.bases, ...this.bigs].reduce((s, f) => s + f.shadow.length / 9, 0) }; }
  /** Tam giác đổ bóng của cả sân (rooms.ts gộp năm sân thành một lưới). */
  shadow() { return [...this.bases, ...this.bigs].flatMap((f) => f.shadow); }
  /** Xuất lưới: mỗi khúc một nhóm; lớp phụ, đồ vừa, đồ nhỏ bọc trong LOD (ở xa thì không vẽ). */
  *build(): Work<THREE.Group> {
    const g = new THREE.Group(); g.name = `khevong-san${this.id}`;
    for (let i = 0; i < this.cuts; i++) {
      yield 'xuất lưới'; const id = `khevong-san${this.id}-${i}`, len = this.D / this.cuts, c = new THREE.Vector3(0, 1, this.wz((i + 0.5) * len)), core = yield* kitWork(this.bases[i], id, false, this.id), trim = new THREE.Group(); g.add(core);
      trim.name = `${id}-phu`; for (const m of [...core.children]) if (!CORE.has(m.name.slice(id.length + 1) as Layer)) trim.add(m);
      for (const [part, reach] of [[trim, REACH.trim], [yield* kitWork(this.bigs[i], `${id}-vua`, false, this.id), REACH.mid], [yield* kitWork(this.smalls[i], `${id}-nho`, false, this.id), REACH.small]] as const) {
        if (!part.children.length) continue; const lod = new THREE.LOD(); part.position.copy(c).negate(); if (reach === REACH.small) part.userData.noBulletHoles = true;
        lod.name = 'khevong-lod'; lod.position.copy(c); lod.addLevel(part, 0); lod.addLevel(new THREE.Object3D(), Math.hypot(this.W, len) / 2 + reach); g.add(lod);
      }
    }
    return g;
  }
}
