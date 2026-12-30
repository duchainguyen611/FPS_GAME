import { describe, expect, it } from 'vitest';
import type { Brush } from '../../src/game/vucDa/art/kit';
import { metamorph, SHIFT, showOf } from '../../src/game/vucDa/art/shift';
import { SHIFT_SECS } from '../../src/game/vucDa/art/shiftKit';
import { SOLIDS, type SolidKind } from '../../src/game/vucDa/art/solids';
import { BOSS_RULES as BR } from '../../src/game/vucDa/config';
import { BOSS_IDS, type BossKind } from '../../src/game/vucDa/zodiac';

/** Người dùng 2026-12-30: "check lại cả 12 boss có hiệu ứng khi chuyển pha không, không có thì thêm vào"; "mỗi boss 2 pha đều có 2 hiệu ứng chứ kiểu pha cuối sẽ biến ngầu hơn pha trước". */
class Pen {
  t = 0; dt = 1 / 30; calm = false; kinds = new Set<string>(); peak = new Map<string, number>(); now = new Map<string, number>(); floor = 0; high = 0; /** Hạt đã phun còn bay tới lúc này. */ flying = 0;
  private plays: { at: number; life: number; draw(age: number): void }[] = [];
  play(life: number, draw: (age: number) => void, wait = 0) { this.plays.push({ at: this.t + wait, life, draw }); }
  step() { this.t += this.dt; this.now.clear(); const l = this.plays; this.plays = []; for (const p of l) { const age = this.t - p.at; if (age > p.life) continue; this.plays.push(p); if (age >= 0) p.draw(age); } this.peakArea = Math.max(this.peakArea, this.area); this.sum += this.area * this.dt; this.area = 0; let n = 0; for (const [k, v] of this.now) { this.peak.set(k, Math.max(this.peak.get(k) ?? 0, v)); n += v; } return n || (this.t < this.flying ? 1 : 0); }
  /** Tổng diện tích hình (m²) ở khung lớn nhất và cộng dồn cả màn (m²·giây): màn đồ sộ hay không là ở đây, không phải ở mảnh vụn văng xa. */ peakArea = 0; sum = 0; private area = 0;
  private put(k: string, ...v: number[]) { for (const q of v) expect(Number.isFinite(q), k).toBe(true); this.kinds.add(k); this.now.set(k, (this.now.get(k) ?? 0) + 1); this.high = Math.max(this.high, v[1]); }
  decal(k: string) { this.floor++; this.put(`sàn ${k}`, AT.x, AT.y, AT.z); }
  wall(k: string, o: any) { this.put(`màn ${k}`, o.x, o.y + o.h, o.z); this.area += o.h * (o.len ?? (o.r ?? 1) * (o.arc ?? 6.28)); }
  slash(k: string, o: any) { if (o.k > 0.004) { this.put(`chém ${k}`, o.x, o.y, o.z, o.head, o.r); this.area += Math.min(1, o.k) * o.r * o.w * Math.abs(o.to - o.from) * 0.5; } }
  bolt(p: any, q: any, o: any) { this.put(o.beam ? 'luồng' : 'sét', p.x, p.y, p.z, q.x, q.y, q.z); this.area += Math.min(1, o.k ?? 1) * o.w * Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) * (o.beam ? 1 : 0.4); }
  sprite(k: string, x: number, y: number, z: number, o: any) { if (o.k > 0.004) { this.put(`hình ${k}`, x, y, z, o.size); this.area += Math.min(1, o.k ?? 1) * 4 * o.size ** 2; } }
  solid(k: string, o: any) { this.put(`khối ${k}`, o.x, o.y, o.z, ...(typeof o.s === 'number' ? [o.s] : o.s)); const [p, q] = (typeof o.s === 'number' ? [o.s, o.s] : [...o.s].sort((m: number, n: number) => n - m)); this.area += p * q; }
  sparks(x: number, y: number, z: number, o: any) { this.put('tia', x, y, z, o.speed); this.flying = Math.max(this.flying, this.t + (o.life ?? 0) * 0.6); }
  smoke(k: string, x: number, y: number, z: number, n = 1, _speed = 1, _size = 1, life = 0) { this.put(`khói ${k}`, x, y, z); if (n > 0) this.flying = Math.max(this.flying, this.t + life * 0.6); }
  often(rate: number) { return Math.floor(rate * this.dt * 2) + 1 > 0 ? Math.max(rate > 0 ? 1 : 0, Math.round(rate * this.dt)) : 0; }
}
const AT = { x: 12, y: 1, z: -30 };
const run = (b: BossKind, p: number) => {
  const pen = new Pen(), own = metamorph(pen as unknown as Brush, b, { ...AT, yaw: 0.7, p, seed: 11 }), empty: number[] = [];
  for (let n = 0; n < Math.ceil((SHIFT_SECS + 2) * 30); n++) { const drawn = pen.step(); if (own && pen.t > 0.1 && pen.t < BR.shift - 0.35 && !drawn) empty.push(+pen.t.toFixed(2)); }
  return { pen, own, empty };
};
const drawn = BOSS_IDS.filter((k) => SHIFT[k]);

describe('màn chuyển pha của boss', () => {
  it('cả mười hai boss đều có màn sang pha cuối; sang pha 2 chỉ rồng tự lột vảy trong hình của nó', () => { expect(BOSS_IDS.filter((k) => !showOf(k, 1))).toEqual(['hac_long_dia_tam']); expect(BOSS_IDS.filter((k) => !showOf(k, 2))).toEqual([]); });
  it.each(drawn)('%s: sang pha 2 và pha 3 đều diễn liền mạch suốt lúc biến hình, cao ngang thân boss', (b) => {
    for (const p of [1, 2]) { const { pen, own, empty } = run(b, p); expect(own).toBe(true); expect(empty, `pha ${p + 1} trống`).toEqual([]); expect(pen.high).toBeGreaterThan(1 + 3.5); }
    expect(SHIFT[b]!.at).toBeGreaterThan(0.5); expect(SHIFT[b]!.at).toBeLessThan(BR.shift - 0.5);
  });
  it.each(drawn)('%s: không vẽ hình tròn dưới sàn (dễ lẫn với vùng báo đòn), không quá số khối cho phép', (b) => {
    for (const p of [1, 2]) { const { pen } = run(b, p); expect(pen.floor).toBe(0); for (const [k, n] of pen.peak) if (k.startsWith('khối ')) expect(n, k).toBeLessThanOrEqual(SOLIDS[k.slice(5) as SolidKind].max); }
  });
  const mark = (b: BossKind, p: number) => [...run(b, p).pen.kinds].filter((k) => k !== 'tia').sort();
  it('mỗi boss một bộ nét riêng, không con nào trùng con nào, ở cả hai lần chuyển pha', () => {
    for (const p of [1, 2]) { const l = p === 1 ? drawn : [...BOSS_IDS]; expect(new Set(l.map((b) => mark(b, p).join('|'))).size, `pha ${p + 1}`).toBe(l.length); }
  });
  it.each(drawn)('%s: màn cuối có nét mà màn sang pha 2 không có, và đồ sộ hơn', (b) => {
    const a = run(b, 1).pen, z = run(b, 2).pen; expect([...z.kinds].filter((k) => !a.kinds.has(k)).length).toBeGreaterThan(0); expect(z.sum, `${b}: cả màn ${a.sum.toFixed(0)} → ${z.sum.toFixed(0)}, lớn nhất ${a.peakArea.toFixed(0)} → ${z.peakArea.toFixed(0)}`).toBeGreaterThan(a.sum * 1.3);
  });
  it('màn cuối của rồng cũng liền mạch và không vẽ vòng dưới sàn', () => { const { pen, own, empty } = run('hac_long_dia_tam', 2); expect(own).toBe(true); expect(empty).toEqual([]); expect(pen.floor).toBe(0); expect(pen.peak.get('khối scale')!).toBeLessThanOrEqual(SOLIDS.scale.max); });
  it('màn cuối tan hết trước khi boss kịp đánh đòn đầu của pha mới', () => { for (const b of BOSS_IDS) expect(showOf(b, 2)!.secs!).toBeLessThan(BR.shift + BR.wait + 0.5); });
});
