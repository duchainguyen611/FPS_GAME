import { raycastWorld } from '../../world/collision';
import type { Character } from '../character';
import type { WeaponDef } from '../weapons';
import { GIFTS } from './an';
import { MOBS, pveMul } from './config';
import type { UnitRef, VucDaMode } from './mode';
import { dist } from './strikes';

type P3 = { x: number; y: number; z: number };
/** Nửa góc luồng lửa của Họng Lửa (radian), và mỗi bao nhiêu giây thì lửa bám đốt một nhịp. */
const FLAME = { half: 0.33, every: 0.5 };

/**
 * Luật bắn riêng của năm súng lò rèn (Ấn Kim Cương của Vượt ải, người dùng duyệt 2026-12-29). Phát trúng trực tiếp đi qua `VucDaMode.shot`
 * như mọi khẩu; ở đây chỉ thêm phần xuyên, nổ, phun, dội sóng. Số nằm ở `p` của ấn cùng mã trong data/an.json. Chỉ chạy ở máy chủ phòng.
 */
export class ForgeGuns {
  /** Boss đang cháy tới lúc này (Họng Lửa); máy khách nhận qua mạng để vẽ. */
  bossBurn = 0;
  private bossBy = 0; private bossDps = 0; private bossNext = 0;
  constructor(private m: VucDaMode) {}
  clear() { this.bossBurn = 0; }

  /**
   * Sau một viên của súng lò rèn. `ref`: thứ vừa trúng trực tiếp (null: tường, đất hoặc trượt); `end`: chỗ viên đạn dừng.
   * Trả về chỗ dừng thật sau khi xuyên qua quái, để vẽ vệt đạn cho đúng; null: vẫn là `end`.
   */
  shot(c: Character, def: WeaponDef, ref: UnitRef | null, dir: P3, end: P3): P3 | null {
    const p = GIFTS[def.id]?.p;
    if (!p) return null;
    switch (def.id) {
      case 'forge_crossbow': case 'forge_ray': return this.pierce(c, def, ref, dir, end, p.pierce);
      case 'forge_cannon': this.shell(c, def, ref, dir, end, p); return null;
      case 'forge_flame': this.flame(c, def, ref, dir, p); return null;
      case 'forge_drum': this.beat(c, def, ref, end, p); return null;
    }
    return null;
  }
  /** Sát thương phụ của súng lớn theo ấn đã qua và ấn tăng súng, như viên đạn thường. */
  private scaled(c: Character, def: WeaponDef, dmg: number) { return dmg * this.m.gunScale(c, def, { kind: 'mob', id: -1, part: 'body', t: 0 }); }

  /**
   * Xuyên qua quái, trúng thêm tối đa `more` con phía sau; gặp boss, máy, vách hoặc tường thì dừng. Ngắm chúi xuống con đứng gần thì sau khi
   * xuyên nó viên đạn bay ngang mặt đất: đi tiếp đường cũ là cắm ngay xuống sàn, không bao giờ tới con sau.
   */
  private pierce(c: Character, def: WeaponDef, ref: UnitRef | null, dir: P3, end: P3, more: number): P3 | null {
    if (ref?.kind !== 'mob') return null;
    const l = Math.hypot(dir.x, dir.z), d = dir.y < 0 && l > 0.2 ? { x: dir.x / l, y: 0, z: dir.z / l } : dir;
    const m = this.m, reach = Math.max(0, def.range - ref.t), wall = raycastWorld(m.host.boxes, end, d, reach)?.t ?? reach, seen = new Set([ref.id]), at = (t: number) => ({ x: end.x + d.x * t, y: end.y + d.y * t, z: end.z + d.z * t });
    for (let i = 0; i < more; i++) {
      const next = m.trace(end, d, wall, seen);
      if (!next) return at(wall);
      m.shot(c, { ...next, t: ref.t + next.t }, def, 1, d);
      if (next.kind !== 'mob' || i === more - 1) return at(next.t);
      seen.add(next.id);
    }
    return null;
  }
  /** Đạn nổ ở chỗ dừng; thứ trúng trực tiếp đã nhận sát thương của viên đạn nên không tính nổ nữa. */
  private shell(c: Character, def: WeaponDef, ref: UnitRef | null, dir: P3, end: P3, p: Record<string, number>) {
    const m = this.m, at = { x: end.x - dir.x * 0.25, y: Math.max(0, end.y - dir.y * 0.25 - 0.35), z: end.z - dir.z * 0.25 }, dmg = this.scaled(c, def, p.damage);
    const direct = ref?.kind === 'mob' || ref?.kind === 'boss', hp = direct ? null : new Map(m.mobs.list.map((o) => [o, o.hp]));
    m.gifts.burst(c, at, dmg, p.radius, ref, true);
    if (!hp) return;
    // Bắn xuống đất mà nổ trúng quái: vẫn là một phát trúng, để các ấn "đang bắn trúng địch" chạy
    const o = [...hp].filter(([q, was]) => q.hp < was).map(([q]) => q).sort((a, b) => dist(a, at) - dist(b, at))[0];
    if (o) m.gifts.hit(c, m.slot(c), { kind: 'mob', id: o.id, part: 'body', t: dist(o, c.pos), impact: { x: o.x, y: o.y + 1, z: o.z, head: false, rank: 'mob' } }, def, this.scaled(c, def, def.damage * pveMul(def)), dir, o, { killed: false, cut: false });
  }
  /** Luồng lửa: mọi quái trong góc phun trúng như con đứng đầu, và cháy tiếp vài giây. */
  private flame(c: Character, def: WeaponDef, ref: UnitRef | null, dir: P3, p: Record<string, number>) {
    const m = this.m, t = m.time, l = Math.hypot(dir.x, dir.z) || 1, f = { x: dir.x / l, z: dir.z / l }, eye = { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z };
    const caught = (o: { x: number; z: number }, pad: number) => { const x = o.x - c.pos.x, z = o.z - c.pos.z, d = Math.hypot(x, z); return d - pad <= p.range && (d < pad + 0.5 || Math.acos(Math.min(1, (x * f.x + z * f.z) / d)) <= FLAME.half + Math.atan2(pad, d)); };
    const dps = this.scaled(c, def, p.burnDps);
    for (const o of [...m.mobs.list]) {
      const direct = ref?.kind === 'mob' && ref.id === o.id;
      if (!direct && (!caught(o, MOBS[o.kind].radius) || !m.seesFrom(eye, { x: o.x, y: o.y + MOBS[o.kind].fly + MOBS[o.kind].height * 0.6, z: o.z }))) continue;
      if (!direct) m.shot(c, { kind: 'mob', id: o.id, part: 'body', t: dist(o, c.pos) }, def, 1, dir);
      if (o.hp > 0) { if (!(o.burn! > t)) o.burnNext = t + FLAME.every; o.burn = t + p.burn; o.burnBy = c.id; o.burnDps = dps; }
    }
    const b = m.boss;
    if (!b?.vulnerable) return;
    const direct = ref?.kind === 'boss';
    if (!direct && (!caught(b, b.solid || 1) || !m.seesFrom(eye, { x: b.x, y: b.y + 1.5, z: b.z }))) return;
    if (!direct) m.shot(c, { kind: 'boss', id: 0, part: 'body', t: dist(b, c.pos) }, def, 1, dir);
    if (this.bossBurn <= t) this.bossNext = t + FLAME.every;
    this.bossBurn = t + p.burn; this.bossBy = c.id; this.bossDps = dps;
  }
  /** Rền Vang: đủ số viên trúng thì dội một sóng quanh chỗ trúng. */
  private beat(c: Character, def: WeaponDef, ref: UnitRef | null, end: P3, p: Record<string, number>) {
    if (ref?.kind !== 'mob' && ref?.kind !== 'boss') return;
    const m = this.m, g = m.gifts.of(m.slot(c), def.id);
    if (++g.n < p.hits) return;
    g.n = 0;
    const at = { x: end.x, y: m.floorAt(end.x, end.z), z: end.z };
    m.fx({ k: 'wave', id: def.id, ...at, r: p.radius });
    m.gifts.burst(c, at, this.scaled(c, def, p.damage), p.radius, null, true);
    for (const o of m.mobs.list) if (o.hp > 0 && o.lair < 0 && MOBS[o.kind].size === 'small' && dist(o, at) <= p.radius + MOBS[o.kind].radius) m.gifts.daze(c, o, p.stun);
  }
  /** Mỗi nhịp: lửa bám đốt quái và boss. */
  tick() {
    const m = this.m, t = m.time;
    for (const o of [...m.mobs.list]) if ((o.burn ?? 0) > t && t >= (o.burnNext ?? 0)) { o.burnNext = (o.burnNext ?? t) + FLAME.every; const c = m.char(o.burnBy ?? -1); if (c) m.direct(c, o, (o.burnDps ?? 0) * FLAME.every, true); }
    if (this.bossBurn > t && t >= this.bossNext) { this.bossNext += FLAME.every; const c = m.char(this.bossBy); if (c && m.boss?.vulnerable) m.directBoss(c, this.bossDps * FLAME.every); }
  }
}
