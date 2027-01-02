import * as THREE from 'three';
import type { Breath } from '../breath';
import { MOBS, type MobKind } from '../config';
import type { VucDaMode } from '../mode';
import { BODIES } from '../species/bodies';
import type { Strike } from '../strikes';
import { type BossKind, type BossView, type Skill } from '../zodiac';
import { BOSS_ART } from './boss';
import { boom, clamp, debris, ripple, type Cue, type Show } from './acts';
import { Brush } from './kit';
import { mobGone, mobShow, TRICKS } from './mobs';
import { metamorph } from './shift';
import { aura, flourish } from './signs';

/** Một vùng đánh đang được diễn. */
interface Live { c: Cue; show: Show; fire: number; until: number; fired: boolean }
const MOUTH = new THREE.Vector3();

/** Cầm nhịp cho hiệu ứng chiêu: đọc vùng đánh của luật mỗi khung, gọi đúng màn diễn của boss (hoặc loài quái) ra chiêu đó. Chỉ đọc, không sửa luật. */
export class SkillArt {
  readonly brush: Brush; private live = new Map<number, Live>(); private casts = new Map<string, { n: number; until: number }>(); private last = 0; private winding = new Map<number, true>();
  constructor(breath: Breath) { this.brush = new Brush(breath); }
  /** Màn diễn của một nguồn đòn: `dan:A` là chiêu boss, còn lại là tên loài quái. */
  static of(s: Strike): Show | undefined { const [b, a] = s.src.split(':'); return a ? BOSS_ART[b as BossKind]?.kit[a as Skill] : mobShow(b, s); }

  update(m: VucDaMode, t: number, dt: number, o: { calm: boolean; warm: boolean; view: BossView | null; ground(x: number, z: number): number; /** Vẽ thêm trong cùng khung (hiệu ứng của ấn). */ more?(): void }) {
    if (t < this.last - 1 || t > this.last + 5) this.reset(); this.last = t;
    const a = this.brush, b = m.boss; a.begin(t, dt, o.calm); const seen = new Set<number>();
    const mouth = b && o.view?.mouth ? o.view.mouth(MOUTH) : null;
    for (const s of m.strikes) {
      seen.add(s.id); let l = this.live.get(s.id);
      if (!l) { const show = SkillArt.of(s); if (!show || t > s.until) continue; l = { c: this.cue(s, t, o.ground), show, fire: s.fire, until: s.until, fired: false }; this.live.set(s.id, l); }
      l.fire = s.fire; l.until = s.until; const c = l.c;
      if (s.owner === -1) { if (b) { const w = c.who; w.x = b.x; w.y = b.y; w.z = b.z; w.yaw = b.yaw; w.h = 6; const p = c.mouth; if (mouth) { p.x = mouth.x; p.y = mouth.y; p.z = mouth.z; } else { p.x = b.x - Math.sin(b.yaw) * 2; p.y = b.y + 3.4; p.z = b.z - Math.cos(b.yaw) * 2; } } }
      else { const q = m.mobs.list.find((v) => v.id === s.owner); if (q) { const w = c.who, S = MOBS[q.kind as MobKind]; w.x = q.x; w.y = q.y + S.fly; w.z = q.z; w.yaw = q.yaw; w.h = S.height; const [x, y, z] = BODIES[q.kind].spark ?? [0, S.height * 0.7, -S.radius], cy = Math.cos(q.yaw), sy = Math.sin(q.yaw); c.mouth.x = q.x + x * cy + z * sy; c.mouth.y = w.y + y; c.mouth.z = q.z - x * sy + z * cy; } }
    }
    for (const [id, l] of this.live) {
      const { c, show } = l, was = l.fired; c.age = t - l.fire; c.life = Math.max(0.05, l.until - l.fire); c.f = clamp((t - c.s.start) / Math.max(0.05, l.fire - c.s.start));
      if (c.age < 0) { if (!seen.has(id) && c.age < -0.05) { this.live.delete(id); continue; } if (seen.has(id)) show.warn?.(a, c); continue; }
      if (!was) { l.fired = true; show.fire?.(a, c); }
      if (c.age > Math.max(c.life, show.hold ?? 1.4)) { if (!seen.has(id)) this.live.delete(id); continue; }
      show.run?.(a, c);
    }
    // Chiêu không có vùng đánh: đọc thẳng trạng thái gồng của quái
    for (const q of m.mobs.list) {
      const k = q.state === 'wind' ? TRICKS[q.kind] : undefined, p = { x: q.x, y: q.y + 0.03, z: q.z }; if (!k) { const w = this.winding.get(q.id); if (w && q.state === 'act') { TRICKS[q.kind]?.done(a, p, q.yaw, MOBS[q.kind].height); flourish(a, MOBS[q.kind].boss, p, 1.7); } if (w) this.winding.delete(q.id); continue; }
      const f = clamp((t - q.at) / Math.max(0.05, q.until - q.at)); this.winding.set(q.id, true); aura(a, MOBS[q.kind].boss, p, q.yaw, MOBS[q.kind].height, f); k.wind?.(a, p, q.yaw, MOBS[q.kind].height, f);
    }
    if (this.winding.size > 40) this.winding.clear();
    if (b?.fin && b.state !== 'dead') this.rage(b.kind, { x: b.x, y: o.ground(b.x, b.z), z: b.z }, b.girth, b.body.height, t);
    o.more?.(); a.end(o.warm);
  }
  /** Boss hoá điên: lửa theo màu riêng của nó bốc quanh thân, vành sáng đập dưới chân từng nhịp; nhìn là biết đạn không còn ăn nữa. */
  private rage(k: BossKind, p: { x: number; y: number; z: number }, girth: number, tall: number, t: number) {
    const T = BOSS_ART[k]?.tone; if (!T) return; const a = this.brush, r = girth + 0.9, beat = (t * 1.1) % 1;
    a.wall('light', { x: p.x, y: p.y, z: p.z, yaw: 0, r, arc: Math.PI * 2, h: Math.min(3.4, tall * 0.55) * (0.85 + 0.15 * Math.sin(t * 9)), k: 0.3 + 0.12 * Math.sin(t * 11), seed: 3, up: 1.5, hot: T.hot, body: T.body });
    a.decal('shock', { x: p.x, y: p.y, z: p.z, r: r + 1.8, seed: 5, grow: 0.35 + beat * 0.65, k: 0.55 * (1 - beat), hot: T.hot, body: T.body, heat: 0.8, n: 0.8 });
    for (let i = a.often(20); i > 0; i--) { const q = Math.random() * Math.PI * 2; a.sparks(p.x + Math.sin(q) * r, p.y + 0.3, p.z + Math.cos(q) * r, { n: 2, speed: 3.6, spread: 0.3, dir: { x: 0, y: 1, z: 0 }, grav: -1.5, hex: T.hot, life: 0.9, area: 0.3 }); }
    if (a.often(3)) { const q = Math.random() * Math.PI * 2; a.smoke(T.puff, p.x + Math.sin(q) * r, p.y + 0.6, p.z + Math.cos(q) * r, 1, 1.2, 1.4, 1.1); }
  }
  /** Quái con gục. */
  mobGone(kind: MobKind, p: { x: number; y: number; z: number }) { mobGone(this.brush, kind, p); }
  /** Giáp boss bật mở, qua pha, gục: mảnh theo chất của chính nó. Qua pha thì mỗi con một màn riêng (shift.ts); `o`: hướng boss và pha vừa sang. */
  moment(b: BossKind, k: 'expose' | 'phase' | 'bossDie' | 'land', p: { x: number; y: number; z: number }, o: { yaw: number; p: number } = { yaw: 0, p: 1 }) {
    const T = BOSS_ART[b]?.tone; if (!T) return; const a = this.brush, at = { x: p.x, y: p.y + 0.05, z: p.z }, up = { x: p.x, y: p.y + 2.6, z: p.z };
    if (k === 'land') { ripple(a, at, 4, T.hot, T.dirt); a.smoke(T.puff, at.x, at.y + 0.3, at.z, 8, 4, 1.6, 1); return; }
    if (k === 'phase' && metamorph(a, b, { x: p.x, y: p.y, z: p.z, yaw: o.yaw, p: o.p, seed: (p.x * 3.7 + p.z * 1.9 + o.p) % 97 })) {
      // Giáp cũ nứt ngay khung đầu, trước khi màn riêng tụ lực
      debris(a, up, { n: 8, kind: T.bit, hex: T.bitHex, glow: T.body, heat: 1, speed: 6, up: 5, size: 0.36, area: 1.2, floor: at.y, life: 1.6 }); a.sparks(up.x, up.y, up.z, { n: 34, speed: 11, spread: 1, hex: T.body, life: 0.8, floor: at.y, area: 0.8 }); return;
    }
    const big = k === 'expose' ? 1 : k === 'phase' ? 1.4 : 1.7;
    boom(a, at, 2.6 * big, T, { bits: 6, smoke: 8, flash: 0 }); debris(a, up, { n: Math.round(9 * big), kind: T.bit, hex: T.bitHex, glow: T.body, heat: 1, speed: 6 * big, up: 6, size: 0.42, area: 1.2, floor: at.y, life: 2.2 });
    a.sparks(up.x, up.y, up.z, { n: Math.round(40 * big), speed: 11 * big, spread: 1, hex: T.body, life: 1, floor: at.y, area: 0.8 }); a.smoke(T.puff, up.x, up.y, up.z, Math.round(7 * big), 4, 1.8, 1.2);
    if (k !== 'expose') a.play(0.6, (q) => a.wall('light', { x: at.x, y: at.y, z: at.z, yaw: 0, r: 1.4 + q * 3, arc: Math.PI * 2, h: 6 * (1 - q / 0.6 * 0.5), k: 0.7 * (1 - q / 0.6), seed: 1, hot: T.hot, body: T.body }));
  }
  private cue(s: Strike, t: number, ground: (x: number, z: number) => number): Cue {
    const k = s.shape, g = this.casts.get(s.src), i = g && s.start < g.until + 2 ? g.n : 0; this.casts.set(s.src, { n: i + 1, until: Math.max(s.until, i ? g!.until : 0) });
    const p = 'x' in k ? k : { x: s.from?.x ?? 0, z: s.from?.z ?? 0 }; void t;
    return {
      id: s.id, s, k, i, seed: (s.id * 37.713) % 997, f: 0, age: -1, life: s.until - s.fire, y: ground(p.x, p.z), x: p.x, z: p.z, yaw: 'yaw' in k ? k.yaw : 0,
      r: k.k === 'circle' || k.k === 'fan' ? k.r : k.k === 'ring' ? k.r1 : k.k === 'wave' ? Math.max(k.a, k.b) : 0, r0: k.k === 'ring' ? k.r0 : 0, arc: k.k === 'fan' || k.k === 'ring' ? k.arc : 0, len: k.k === 'strip' ? k.len : 0, w: k.k === 'strip' || k.k === 'wave' ? k.w : 0,
      who: { x: p.x, y: 0, z: p.z, yaw: 0, h: 2 }, mouth: { x: p.x, y: 1.5, z: p.z },
    };
  }
  reset() { this.live.clear(); this.casts.clear(); this.winding.clear(); this.brush.clear(); }
  dispose() { this.brush.dispose(); }
}
