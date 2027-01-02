import type * as THREE from 'three';
import type { Character } from '../../character';
import type { WeaponDef } from '../../weapons';
import { GIFTS, keyed } from '../an';
import { MOBS, type MobKind } from '../config';
import { flashGun } from '../lightGuns';
import type { Slot, UnitRef, VucFx } from '../mode';
import { debris, go, ripple, TAU } from './acts';
import { WEIGHT } from './crowd';
import { ease, fade, rnd, span, type Brush, type RGB, type V3 } from './kit';
import type { SealFrame } from './seals';

/**
 * Hình của 25 ấn cộng chỉ số (người dùng 2026-12-30: "tất cả đều có hiệu ứng", thấy ở cả hai góc nhìn).
 * Ấn loại này chạy ngầm nên hình chỉ loé đúng lúc chỉ số đang có ích: đạn trúng, đỡ đòn, bước chạy, nạp xong, ấn vừa hồi, đầu hiệp.
 * Mọi thứ suy từ dữ liệu máy nào cũng có (ấn đang giữ, phát bắn, sự kiện của trận), không gửi thêm gì qua mạng.
 * Mắt mình: hình nằm quanh chỗ trúng, hai bên hoặc sát sàn, cách mắt hơn 2,2 m (bộ bút tự làm mờ thứ ở gần hơn); vùng tâm ngắm luôn thoáng.
 */
export const STAT_ART = ['quake_lens', 'guard_round', 'fog_scope', 'hunt_mark', 'sealbreaker', 'gamble', 'miner_guide', 'padding', 'anchor', 'tether', 'east_spirit', 'drum', 'thousand_mile', 'iron_horse',
  'loader', 'belt', 'winch_glove', 'rapid_aid', 'incense', 'time_seal', 'twin_seal', 'piggy', 'dragon_grow', 'war_flag', 'sky_hammer'] as const;
export type StatArt = (typeof STAT_ART)[number];

/** Màu từng ấn: nóng, thân. */
const HUE: Record<StatArt, readonly [RGB, RGB]> = {
  quake_lens: [0xfff0c0, 0xffa030], guard_round: [0xe8fdff, 0x40d0ff], fog_scope: [0xffffff, 0xa8d0e8], hunt_mark: [0xfff0d0, 0xff7040], sealbreaker: [0xffffff, 0xffd040], gamble: [0xffd0c0, 0xff2818], miner_guide: [0xfff4c0, 0xffc020],
  padding: [0xf0f6ff, 0x90b0d0], anchor: [0xffe0b0, 0xc88040], tether: [0xe0fff0, 0x40e0a0], east_spirit: [0xffe8b0, 0xff8c28], drum: [0xffe8c0, 0xc89050], thousand_mile: [0xffffff, 0xa0e8ff], iron_horse: [0xf0f4ff, 0x5aa0ff],
  loader: [0xfff8d0, 0xffd050], belt: [0xfff0c0, 0xe0a040], winch_glove: [0xfff0d0, 0xff9a30], rapid_aid: [0xf0fff0, 0x60e880], incense: [0xf4ecff, 0xb090e0], time_seal: [0xf0ffff, 0x60d8e8], twin_seal: [0xfbe8ff, 0xc060ff],
  piggy: [0xfff4c8, 0xffc84a], dragon_grow: [0xe8fff4, 0x30d0a0], war_flag: [0xfff0c0, 0xff6038], sky_hammer: [0xffffff, 0xffd870],
};
/** Nhịp tối thiểu (giây) giữa hai lần loé của cùng một ấn trên cùng một người: cầm nhiều ấn vẫn không rối. */
export const GAP: Partial<Record<StatArt, number>> = {
  quake_lens: 0.45, guard_round: 0.15, fog_scope: 0.35, hunt_mark: 0.8, sealbreaker: 0.35, gamble: 0.3, miner_guide: 0.5, padding: 0.5, anchor: 0.6, tether: 0.6, east_spirit: 0.6, iron_horse: 0.3, winch_glove: 0.28, war_flag: 6,
};
const HITS: readonly StatArt[] = ['quake_lens', 'guard_round', 'fog_scope', 'hunt_mark', 'sealbreaker', 'gamble'];
const STEPS: readonly StatArt[] = ['drum', 'thousand_mile', 'iron_horse'];
const BACK: readonly StatArt[] = ['incense', 'time_seal', 'twin_seal'];
/** Sải của một bước vẽ (m): mắt mình thưa hơn vì vệt nằm ngay trước mặt. */
const STRIDE = { own: 3.4, other: 1.9, min: 3.2 };

/** Hình gắn vào súng, tay ở mắt mình đặt cách chừng này mét, đúng hướng của khẩu súng trên màn hình. */
const NEAR = 2.3;

/** Điều cần nhớ giữa hai khung của một người. */
interface Seen { x: number; z: number; went: number; step: number; loading: boolean; /** Khẩu cầm ở khung trước: đổi súng giữa lúc nạp không phải là nạp xong. */ gun: string; stock: Map<string, number>; back: number; inFlag: Set<number> }

export class SealStats {
  private v: SealFrame | null = null; private next = new Map<string, number>(); private seen = new Map<number, Seen>();
  constructor(private readonly a: Brush) {}
  reset() { this.next.clear(); this.seen.clear(); this.v = null; }

  private slot(c: Character): Slot | undefined { return this.v?.m.slots.get(c.id); }
  private has(c: Character, id: StatArt) { return !!this.slot(c)?.took.includes(id); }
  private anyone(id: StatArt) { return !!this.v && this.v.chars.some((c) => this.has(c, id)); }
  private char(id: number) { return this.v?.chars.find((c) => c.id === id); }
  private up(c: Character) { return c.alive && this.slot(c)?.state === 'up'; }
  private own(c: Character) { return this.v?.view === c; }
  private foot(p: { x: number; z: number }): V3 { return { x: p.x, y: this.v!.ground(p.x, p.z) + 0.03, z: p.z }; }
  /** Tới nhịp loé chưa; tới thì tính là đã loé. */
  private due(c: Character, id: StatArt) { const k = `${c.id}:${id}`, t = this.a.t; if (t < (this.next.get(k) ?? -1)) return false; this.next.set(k, t + (GAP[id] ?? 0)); this.mark(c, id); return true; }
  /** Hình vẽ tiếp theo là của ấn này; ở mắt mình thì chia sáng với các ấn khác đang chạy. */
  private mark(c: Character, id: StatArt) { this.a.focus(this.own(c) ? id : null, WEIGHT.stat, id === 'miner_guide' || HITS.includes(id) ? 'hit' : 'me'); }
  /** Chỗ khẩu súng: mắt mình thì chếch dưới tâm ngắm, người khác thì trước ngực. */
  private gun(c: Character, ahead = 0): V3 {
    const k = Math.cos(c.pitch), eye = c.pos.y + c.eyeHeight();
    if (!this.own(c)) return { ...go(c.pos, c.yaw, 0.6 + ahead, 0.12), y: c.pos.y + 1.28 };
    const f = NEAR + ahead, w = 1 / (1 + Math.max(0, ahead)); return { ...go(c.pos, c.yaw, f * k, 0.52 * w), y: eye - 0.6 * w + Math.sin(c.pitch) * f };
  }
  /** Hai mặt phẳng ngang và dọc của mắt người bắn khi nhìn theo `d`. */
  private plane(d: V3) { const l = Math.hypot(d.x, d.z) || 1, r = { x: -d.z / l, y: 0, z: d.x / l }; return { r, u: { x: -r.z * d.y, y: r.z * d.x - r.x * d.z, z: r.x * d.y } }; }

  // ───────────── Phát bắn trúng ─────────────

  /** Một phát của súng chính vừa bắn tới `end`; gọi ở máy nào thì vẽ ở máy đó. */
  shot(c: Character, def: WeaponDef, end: THREE.Vector3) {
    const v = this.v, s = this.slot(c); if (!v || !s || def.slot !== 'primary') return;
    if (this.has(c, 'iron_horse') && this.due(c, 'iron_horse')) this.muzzle(c);
    const guide = this.anyone('miner_guide'); if (!guide && !HITS.some((id) => s.took.includes(id))) return;
    const eye = { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z }, L = Math.hypot(end.x - eye.x, end.y - eye.y, end.z - eye.z); if (L < 0.3) return;
    const d = { x: (end.x - eye.x) / L, y: (end.y - eye.y) / L, z: (end.z - eye.z) / L }, ref = v.m.trace(eye, d, L + 0.6);
    if (ref && (ref.kind === 'mob' || ref.kind === 'boss')) this.hit(c, ref, d, guide);
  }
  private hit(c: Character, ref: UnitRef, d: V3, guide: boolean) {
    const v = this.v!, o = ref.kind === 'mob' ? v.m.mobs.get(ref.id) : null, i = ref.impact; if (!i) return;
    const p = { x: i.x - d.x * 0.12, y: i.y - d.y * 0.12, z: i.z - d.z * 0.12 }, boss = ref.kind === 'boss', size = o ? MOBS[o.kind].size : '', go1 = (id: StatArt, ok: boolean) => ok && this.has(c, id) && this.due(c, id);
    const z = 1 + 1.3 * span(ref.t, 4, 18);   // càng xa hình càng to, để trên màn hình lúc nào cũng nhìn ra
    if (go1('quake_lens', boss)) this.quake(p, z);
    if (go1('sealbreaker', boss && ref.part === 'weak')) this.crackle(p, d, z);
    if (go1('guard_round', !!o && ref.part === 'cut')) this.shatter(p, z);
    if (go1('hunt_mark', !!o && (size === 'mid' || i.rank === 'elite'))) this.lock(o!.id, o!.kind, d, z);
    if (go1('fog_scope', ref.part !== 'weak' && ref.t >= GIFTS.fog_scope.p.rangeMin)) this.mist(p, d, z);
    if (go1('gamble', true)) { const [hot, body] = HUE.gamble; this.a.sparks(p.x, p.y, p.z, { n: 12, speed: 5.5, spread: 1, hex: body, size: 0.036 * z, life: 0.45, floor: v.ground(p.x, p.z) }); this.a.play(0.22, (q) => this.a.sprite('flare', p.x, p.y, p.z, { size: 0.75 * z, k: 1 - q / 0.22, spin: p.x, hot, body })); }
    if (guide && this.due(c, 'miner_guide')) {
      const [hot, body] = HUE.miner_guide, done = (v.m.side?.done ?? 0) > 0; this.a.sparks(p.x, p.y, p.z, { n: done ? 11 : 6, speed: done ? 5 : 3.4, spread: 0.9, hex: body, size: (done ? 0.04 : 0.032) * z, life: 0.5, grav: 5, floor: v.ground(p.x, p.z) });
      const T = done ? 0.26 : 0.2; this.a.play(T, (q) => this.a.sprite('flare', p.x, p.y, p.z, { size: (done ? 0.8 : 0.55) * z, k: 0.9 * (1 - q / T), spin: 0.4, hot, body }));
    }
  }
  /** Kính Địa Chấn: hai vòng chấn nhỏ loang trên thân boss. */
  private quake(p: V3, z: number) { const [hot, body] = HUE.quake_lens; for (const w of [0, 0.07]) this.a.play(0.32, (q) => this.a.sprite('ring', p.x, p.y, p.z, { size: (0.25 + 0.8 * ease(q / 0.32)) * z, k: 0.75 * (1 - span(q, 0.12, 0.32)), hot, body }), w); this.a.sparks(p.x, p.y, p.z, { n: 5, speed: 4, spread: 1, hex: body, size: 0.026, life: 0.35 }); }
  /** Súng Phá Ấn: vết nứt sáng toả từ điểm yếu. */
  private crackle(at: V3, d: V3, z: number) {
    const p = { x: at.x - d.x * 0.35, y: at.y - d.y * 0.35, z: at.z - d.z * 0.35 }, [hot, body] = HUE.sealbreaker, { r, u } = this.plane(d), seed = p.x * 7 + p.y * 3 + this.a.t;
    this.a.play(0.3, (q) => { const k = 1 - span(q, 0.12, 0.3); for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU + rnd(seed, i) * 0.7, L = (0.45 + 0.4 * rnd(seed, i + 9)) * z, x = Math.cos(an) * L, y = Math.sin(an) * L; this.a.bolt(p, { x: p.x + r.x * x + u.x * y, y: p.y + u.y * y, z: p.z + r.z * x + u.z * y }, { w: 0.09 * z, jag: 0.22, k, seed: i + 1, reach: Math.min(1, q / 0.05), hot, body }); } this.a.sprite('flare', p.x, p.y, p.z, { size: 0.7 * z, k: 0.9 * k, spin: seed, hot, body }); });
    this.a.sparks(p.x, p.y, p.z, { n: 7, speed: 5, spread: 1, hex: body, size: 0.032 * z, life: 0.4 });
  }
  /** Đạn Phá Mạch: mảnh xanh lơ vỡ ra ở chỗ ngắt chiêu. */
  private shatter(p: V3, z: number) { const [hot, body] = HUE.guard_round; debris(this.a, p, { n: 5, kind: 'crystal', hex: 0xbff0ff, glow: body, heat: 1.3, speed: 2.6, up: 2.4, size: 0.14 * z, area: 0.1, life: 0.6, floor: this.v!.ground(p.x, p.z) }); this.a.sparks(p.x, p.y, p.z, { n: 8, speed: 4.5, spread: 1, hex: body, size: 0.026, life: 0.35 }); this.a.play(0.2, (q) => this.a.sprite('ring', p.x, p.y, p.z, { size: (0.25 + 3 * q) * z, k: 0.85 * (1 - q / 0.2), hot, body })); }
  /** Dấu Săn: bốn vạch góc khép lại quanh con mồi. */
  private lock(id: number, kind: MobKind, d: V3, z: number) {
    const [hot, body] = HUE.hunt_mark, { r } = this.plane(d), S = MOBS[kind];
    this.a.play(0.42, (q) => {
      const o = this.v?.mobAt(id); if (!o) return; const e = ease(q / 0.16), w = (S.radius + 0.25) * (1.7 - 0.7 * e), h = (S.height * 0.5 + 0.2) * (1.4 - 0.4 * e), y = o.y + S.fly + S.height * 0.5, k = 1 - span(q, 0.28, 0.42), n = 0.4, line = 0.05 * z;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const x = o.x + r.x * w * sx, zz = o.z + r.z * w * sx, c = { x, y: y + h * sy, z: zz }; this.a.bolt(c, { x: x - r.x * w * sx * n, y: c.y, z: o.z + r.z * w * sx * (1 - n) }, { w: line, beam: true, k, hot, body }); this.a.bolt(c, { x, y: c.y - h * sy * n, z: zz }, { w: line, beam: true, k, hot, body }); }
    });
  }
  /** Ống Ngắm Sương Mai: đuôi sương trắng kéo sau viên đạn trúng xa. */
  private mist(p: V3, d: V3, z: number) { const [hot, body] = HUE.fog_scope, L = 3.2, from = { x: p.x - d.x * L, y: p.y - d.y * L, z: p.z - d.z * L }; this.a.play(0.34, (q) => { const u = q / 0.34; this.a.bolt(from, p, { w: (0.05 + 0.08 * u) * z, beam: true, k: 0.6 * (1 - u), hot, body }); for (let i = 0; i < 3; i++) { const f = 0.35 + 0.3 * i; this.a.sprite('glow', from.x + d.x * L * f, from.y + d.y * L * f + 0.12 * u, from.z + d.z * L * f, { size: (0.3 + 0.35 * u) * z, k: 0.45 * (1 - u), hot, body }); } }); }
  /** Nhanh Như Chớp: tia chớp nhỏ chạy dọc nòng khi bắn. */
  private muzzle(c: Character) { const [hot, body] = HUE.iron_horse; this.a.play(0.12, (q) => { const p = this.gun(c), e = this.gun(c, this.own(c) ? 1.3 : 0.35); this.a.bolt(p, e, { w: 0.075, jag: 0.08, k: 1 - q / 0.12, seed: q * 90, hot, body }); }); }

  // ───────────── Sự kiện của trận ─────────────

  /** Nghe sự kiện, không giữ lại: các bộ hình khác vẫn vẽ phần của mình. */
  event(e: VucFx) {
    const v = this.v; if (!v) return; this.a.focus(null);
    switch (e.k) {
      case 'took': { const c = this.char(e.c); if (c && e.src !== 'fall') this.guarded(c, e.src); return; }
      case 'gift': { const c = this.char(e.c); if (c && e.id === 'belt') this.share(c); return; }
      case 'revive': { const by = this.char(e.by), c = this.char(e.c); if (by && c && this.has(by, 'rapid_aid')) this.rescue(by, c); return; }
      case 'expose': if (this.anyone('sky_hammer')) this.hammer({ x: e.x, y: Math.max(e.y ?? 0, v.ground(e.x, e.z)) + 0.03, z: e.z }); return;
      case 'state': if (e.p === 'wave' || e.p === 'boss') this.roundStart(e.p === 'wave' && !e.w, e.f ?? 1); return;
    }
  }
  /** Vừa bị đánh: ấn đỡ đòn nào có phần thì loé, đúng hướng kẻ đánh. */
  private guarded(c: Character, src: string) {
    const v = this.v!, boss = src.includes(':'), foe = boss ? v.m.boss : v.m.mobs.list.filter((o) => o.kind === src).sort((p, q) => Math.hypot(p.x - c.pos.x, p.z - c.pos.z) - Math.hypot(q.x - c.pos.x, q.z - c.pos.z))[0];
    const yaw = foe ? Math.atan2(c.pos.x - foe.x, c.pos.z - foe.z) : c.yaw, own = this.own(c), a = this.a;
    if (!boss && this.has(c, 'padding') && this.due(c, 'padding')) {
      const [, body] = HUE.padding;
      a.play(0.36, (q) => { const k = fade(q, 0.05, 0.12, 0.19); for (const [i, off] of [-0.42, 0, 0.42].entries()) { const an = yaw + off * (own ? 1.5 : 1), R = own ? 2.4 : 0.72, p = go(c.pos, an, R); a.solid('plate', { x: p.x, y: c.pos.y + (own ? 0.7 : 1.05) + (i === 1 ? 0.12 : 0), z: p.z, s: (own ? 0.42 : 0.5) * k, ry: an, rx: -Math.PI / 2, hex: 0xd4e0ee, glow: body, heat: (own ? 1.8 : 1.1) * k }); } });
    }
    if (boss && this.has(c, 'anchor') && this.due(c, 'anchor')) {
      const [hot, body] = HUE.anchor, g = this.foot(c.pos), R = own ? 2.7 : 0.62, mid = own ? this.foot(go(c.pos, c.yaw, 2.8, -0.35)) : g;
      a.play(0.5, (q) => { const u = ease(q / 0.1), k = 1 - span(q, 0.32, 0.5); a.decal('crack', { ...mid, r: own ? 1.35 : 1.1, grow: u, k: 0.8 * k, seed: 5, hot, body, heat: 0.9 }); for (let i = 0; i < 3; i++) { const an = c.yaw + (own ? (i - 1) * 0.62 : (i / 3) * TAU), p = go(c.pos, an, R); a.solid('fang', { x: p.x, y: g.y + 0.42 * k + 0.9 * (1 - u), z: p.z, s: 0.55 * k, ry: an, rx: Math.PI, hex: 0x9a7048, glow: body, heat: 0.7 * k }); } });
    }
    if (!boss && this.has(c, 'tether') && this.due(c, 'tether')) {
      const pal = v.chars.filter((o) => o !== c && this.up(o)).map((o) => ({ o, d: Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) })).filter((o) => o.d <= GIFTS.tether.p.far).sort((p, q) => p.d - q.d)[0]?.o;
      if (pal) { const [hot, body] = HUE.tether; a.play(0.45, (q) => { const k = fade(q, 0.04, 0.2, 0.2), p = own ? { ...go(c.pos, c.yaw, NEAR, -0.7), y: c.pos.y + 0.4 } : { ...c.pos, y: c.pos.y + 1.1 }, e = this.own(pal) ? { ...go(pal.pos, pal.yaw, NEAR, -0.7), y: pal.pos.y + 0.4 } : { x: pal.pos.x, y: pal.pos.y + 1.1, z: pal.pos.z }; a.bolt({ x: p.x, y: p.y, z: p.z }, e, { w: 0.045, beam: true, k, hot, body }); a.bolt({ x: p.x, y: p.y, z: p.z }, e, { w: 0.05, jag: 0.12, k: 0.6 * k, seed: 4, hot, body }); }); for (const o of [c, pal]) ripple(a, this.foot(o.pos), this.own(o) ? 2.8 : 0.9, hot, body, { secs: 0.35, heat: 0.8 }); }
    }
    if (this.anyone('east_spirit') && this.due(c, 'east_spirit')) { const [hot, body] = HUE.east_spirit; a.play(0.34, (q) => a.wall('light', { x: c.pos.x, y: this.foot(c.pos).y, z: c.pos.z, yaw, r: own ? 2.6 : 0.85, arc: own ? 1.3 : 1.7, h: own ? 0.6 : 1.5, k: 0.75 * fade(q, 0.04, 0.12, 0.18), seed: 2, hot, body })); }
  }
  /** Đai Tiếp Đạn: các viên đạn sáng chạy từ người lấy đạn sang đồng đội đứng gần. */
  private share(c: Character) {
    this.mark(c, 'belt');
    const a = this.a, [hot, body] = HUE.belt, g = this.gun(c); a.sparks(g.x, g.y, g.z, { n: 8, speed: 2.6, spread: 0.8, hex: body, size: 0.026, life: 0.45 }); ripple(a, this.foot(c.pos), this.own(c) ? 2.6 : 1.1, hot, body, { secs: 0.45, heat: 0.8 });
    for (const o of this.v!.chars) if (o !== c && this.up(o) && Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) <= GIFTS.belt.p.radius) a.play(0.62, (q) => {
      const p = { x: c.pos.x, y: c.pos.y + 0.95, z: c.pos.z }, e = { x: o.pos.x, y: o.pos.y + 1, z: o.pos.z }; a.bolt(p, e, { w: 0.025, beam: true, k: 0.4 * fade(q, 0.08, 0.3, 0.24), hot, body });
      for (let i = 0; i < 6; i++) { const u = q / 0.42 - i * 0.09; if (u > 0 && u < 1) a.sprite('glow', p.x + (e.x - p.x) * u, p.y + (e.y - p.y) * u + 0.7 * u * (1 - u), p.z + (e.z - p.z) * u, { size: 0.16, k: 0.95, hot, body }); }
    });
  }
  /** Túi Cứu Viện: luồng sáng xanh lá từ người cứu sang người vừa đứng dậy. */
  private rescue(by: Character, c: Character) {
    this.mark(this.own(c) ? c : by, 'rapid_aid');
    const a = this.a, [hot, body] = HUE.rapid_aid, g = this.foot(c.pos);
    a.play(0.55, (q) => { const k = fade(q, 0.05, 0.25, 0.25), p = this.own(by) ? { ...go(by.pos, by.yaw, NEAR, -0.9), y: by.pos.y + 0.3 } : { x: by.pos.x, y: by.pos.y + 1.1, z: by.pos.z }; a.bolt(p, { x: c.pos.x, y: c.pos.y + 0.9, z: c.pos.z }, { w: 0.07, beam: true, k, hot, body }); if (!this.own(c)) a.wall('light', { ...g, yaw: 0, r: 0.7, arc: TAU, h: 2 * ease(q / 0.3), k: 0.6 * k, seed: 3, hot, body }); });
    ripple(a, g, this.own(c) || this.own(by) ? 3.2 : 1.5, hot, body, { secs: 0.55 }); a.sparks(g.x, g.y + 0.1, g.z, { n: 18, speed: 2.8, spread: 0.3, hex: body, size: 0.028, life: 0.9, grav: -1, area: this.own(c) ? 1.8 : 0.6 });
  }
  /** Búa Trời: đầu búa sáng giáng thẳng xuống chỗ boss vừa bật giáp, chạm đất là tan. */
  private hammer(p: V3) {
    const a = this.a, [hot, body] = HUE.sky_hammer, T = 0.16, up = 6, eye = this.v!.view?.pos, face = eye ? Math.atan2(eye.x - p.x, eye.z - p.z) : 0;   // mặt búa luôn quay ngang với người nhìn
    a.play(0.42, (q) => {
      const u = Math.min(1, q / T), y = p.y + up + 11 * (1 - u * u), k = 1 - span(q, T + 0.04, 0.42);
      a.bolt({ x: p.x, y: y + 9, z: p.z }, { x: p.x, y: q < T ? y : p.y, z: p.z }, { w: 0.9, beam: true, k: 0.55 * k, hot, body });
      a.solid('hammer', { x: p.x, y, z: p.z, s: 2.5 * k, ry: face, rz: 0.3 * (1 - u), hex: 0xffdf98, glow: body, heat: 1 });
    });
    ripple(a, p, 5.2, hot, body, { secs: 0.55, wait: T, heat: 1.2 }); a.play(0.9, (q) => a.decal('crack', { ...p, r: 3.4, grow: ease(q / 0.12), k: 0.9 * (1 - span(q, 0.4, 0.9)), seed: 11, hot, body, heat: 1.1 }), T);
    a.play(0.05, () => { for (let i = 0; i < 2; i++) a.sparks(p.x, p.y + 0.3, p.z, { n: 9, speed: 11, spread: 0.85, hex: body, size: 0.036, life: 0.7, area: 1.4, floor: p.y }); }, T);
  }
  /** Đầu hiệp: ấn cả đội hiện vùng của mình; đầu ải (`first`) thêm các ấn lớn dần. */
  private roundStart(first: boolean, floor: number) {
    const a = this.a;
    for (const c of this.v!.chars) {
      if (!this.up(c)) continue; const own = this.own(c);
      if (this.anyone('east_spirit')) { this.mark(c, 'east_spirit'); const [hot, body] = HUE.east_spirit; ripple(a, this.foot(c.pos), own ? 3.4 : 1.7, hot, body, { secs: 0.7, wait: 0.35, heat: 1.1 }); if (!own) a.play(0.6, (q) => a.wall('light', { ...this.foot(c.pos), yaw: 0, r: 0.75, arc: TAU, h: 2.2 * (1 - q), k: 0.7 * fade(q, 0.08, 0.2, 0.32), seed: 6, hot, body }), 0.35); }
      if (this.has(c, 'war_flag')) { this.mark(c, 'war_flag'); const [hot, body] = HUE.war_flag; a.play(0.85, (q) => { const u = ease(q / 0.5), g = this.foot(c.pos); a.decal('shock', { ...g, r: GIFTS.war_flag.p.radius, grow: u, k: 0.7 * (1 - span(q, 0.5, 0.85)), seed: 4, hot, body, n: 0.5 }); }); }
      if (!first) continue;
      if (this.has(c, 'piggy')) this.savings(c);
      if (this.has(c, 'dragon_grow')) this.grow(c, floor);
    }
  }
  /** Heo Đất: chùm đốm vàng dâng lên quanh người, hai bên tầm mắt của mình. */
  private savings(c: Character) {
    this.mark(c, 'piggy');
    const a = this.a, [hot, body] = HUE.piggy, own = this.own(c);
    a.play(0.95, (q) => { const g = this.foot(c.pos); for (let i = 0; i < 8; i++) { const an = own ? c.yaw + (i % 2 ? 1 : -1) * (0.5 + 0.09 * i) : (i / 8) * TAU, R = own ? 2.6 : 0.6, w = 0.05 * i, k = fade(q - w, 0.1, 0.25, 0.25), p = go(g, an, R); a.sprite('glow', p.x, g.y + 0.1 + (own ? 1 : 1.7) * Math.max(0, q - w) * 1.4, p.z, { size: 0.2, k, hot, body }); } });
    ripple(a, this.foot(c.pos), own ? 2.8 : 1, hot, body, { secs: 0.5 });
  }
  /** Rồng Lớn Dần: hai dải sáng cuộn lên, càng nhiều ải cuộn càng cao. */
  private grow(c: Character, floor: number) {
    this.mark(c, 'dragon_grow');
    const a = this.a, [hot, body] = HUE.dragon_grow, own = this.own(c), R = own ? 2.9 : 0.8, top = own ? 0.95 : 1.2 + 0.17 * Math.min(12, floor), N = 11;
    a.play(0.95, (q) => {
      const g = this.foot(c.pos), head = ease(q / 0.6), k = 1 - span(q, 0.6, 0.95);
      for (const side of [0, Math.PI]) { let p: V3 | null = null; for (let i = 0; i <= N; i++) { const f = i / N; if (f > head) break; const an = side + f * 4.4 + q * 1.2, e = { ...go(g, an, R * (1 - 0.25 * f)), y: g.y + 0.08 + top * f }; if (p) a.bolt(p, e, { w: 0.05 + 0.05 * f, beam: true, k: k * (0.35 + 0.65 * f), hot, body }); p = e; } if (p && k > 0.05) a.sprite('flare', p.x, p.y, p.z, { size: 0.34, k, spin: q * 5, hot, body }); }
    });
    ripple(a, this.foot(c.pos), own ? 3 : 1.4, hot, body, { secs: 0.6 });
  }

  // ───────────── Mỗi khung ─────────────

  /** Theo bước chạy, lúc nạp xong, giữ F và lúc ấn hồi xong. Gọi giữa `begin` và `end` của bộ bút. */
  frame(v: SealFrame) {
    this.v = v;
    for (const c of v.chars) {
      const s = v.m.slots.get(c.id); if (!s) continue;
      let q = this.seen.get(c.id); if (!q) this.seen.set(c.id, q = { x: c.pos.x, z: c.pos.z, went: 0, step: 0, loading: false, gun: c.weapon.def.id, stock: new Map(), back: 0, inFlag: new Set() });
      const moved = Math.hypot(c.pos.x - q.x, c.pos.z - q.z), loading = c.current === 'primary' && c.reloadEnd > v.m.host.time; q.x = c.pos.x; q.z = c.pos.z;
      if (!this.up(c) || !s.took.length) { q.went = 0; q.loading = false; q.stock.clear(); continue; }
      this.run(c, s, q, moved, v.dt);
      if (q.loading && !loading && q.gun === c.weapon.def.id && c.current === 'primary' && s.took.includes('loader') && c.weapon.mag > 0) this.loaded(c);
      q.loading = loading; q.gun = c.weapon.def.id;
      if (s.use && s.took.includes('winch_glove') && this.due(c, 'winch_glove')) this.crank(c);
      this.recovered(c, s, q);
      if (s.took.includes('war_flag')) this.rally(c, q);
    }
  }
  private run(c: Character, s: Slot, q: Seen, moved: number, dt: number) {
    const list = STEPS.filter((id) => s.took.includes(id)); if (!list.length) return;
    if (moved > 1.5 || moved < STRIDE.min * dt) { q.went = Math.min(q.went, 0.5); return; }   // đứng yên, đi chậm hoặc vừa được đưa sang chỗ khác
    const own = this.own(c); if ((q.went += moved) < (own ? STRIDE.own : STRIDE.other)) return;
    q.went = 0; q.step++; this.step(list[q.step % list.length], c, q.step % 2 ? 1 : -1, own);
  }
  /** Một bước chạy: mắt mình thấy vệt ở hai mép phía trước, người khác thấy ở chân. */
  private step(id: StatArt, c: Character, side: number, own: boolean) {
    this.mark(c, id);
    const a = this.a, [hot, body] = HUE[id], yaw = c.yaw;
    if (id === 'drum') { const g = this.foot(go(c.pos, yaw, own ? 2.7 : 0.1, side * (own ? 1 : 0.16))); a.play(0.34, (q) => a.decal('shock', { ...g, r: own ? 0.8 : 0.72, grow: ease(q / 0.34), k: (1 - span(q, 0.12, 0.34)), seed: 2, hot, body, n: 0.8, heat: 1.7 })); a.smoke('dust', g.x, g.y + 0.08, g.z, 1, 0.5, 0.32, 0.45); return; }
    if (id === 'thousand_mile') {
      if (own) { a.play(0.3, (q) => { const f = 5 - 9 * q; for (const s of [-1, 1]) for (const [b, y] of [[2.1, 0.2], [2.7, 0.75]]) { const p = go(c.pos, yaw, f, s * b), e = go(c.pos, yaw, f + 2, s * b); a.bolt({ ...p, y: c.pos.y + y }, { ...e, y: c.pos.y + y }, { w: 0.075, beam: true, k: fade(q, 0.05, 0.12, 0.13), hot, body }); } }); return; }
      const g = { x: c.pos.x, z: c.pos.z }; a.play(0.36, (q) => { for (const [b, y, l] of [[0.24, 0.25, 1.5], [-0.24, 0.75, 1.2], [0.1, 1.25, 1]]) { const p = go(g, yaw, 0.1, b), e = go(g, yaw, -l, b); a.bolt({ ...p, y: c.pos.y + y }, { ...e, y: c.pos.y + y }, { w: 0.045, beam: true, k: 0.75 * (1 - q / 0.36), hot, body }); } }); return;
    }
    const g = this.foot(go(c.pos, yaw, own ? 2.7 : 0, side * (own ? 1.05 : 0.18))), e = this.foot(go(c.pos, yaw, own ? 3.8 : -1.1, side * (own ? 1.35 : 0.1)));
    a.play(0.26, (q) => { const k = 1 - span(q, 0.08, 0.26); a.decal('volt', { ...g, r: own ? 0.55 : 0.5, grow: ease(q / 0.08), k: 0.85 * k, seed: g.x, hot, body }); a.bolt({ ...g, y: g.y + 0.06 }, { ...e, y: e.y + 0.1 }, { w: 0.06, jag: 0.16, k, seed: g.z, hot, body }); });
  }
  /** Găng Nạp Nhanh: nạp xong thì cả khẩu súng sáng lên một nhịp, tia nhỏ bật ra. */
  private loaded(c: Character) { this.mark(c, 'loader'); const a = this.a, [hot, body] = HUE.loader, p = this.gun(c); a.sparks(p.x, p.y, p.z, { n: 9, speed: 2.6, spread: 0.8, hex: body, size: 0.022, life: 0.35 }); flashGun(c.id, 'light_sun', a.t, a.t + 0.24); if (!this.own(c)) a.play(0.14, (q) => a.sprite('flare', p.x, p.y, p.z, { size: 0.26, k: 0.7 * (1 - q / 0.14), spin: 0.6, hot, body })); }
  /** Găng Tời: tia ở bàn tay đang giữ F. */
  private crank(c: Character) { const a = this.a, [hot, body] = HUE.winch_glove, own = this.own(c), p = own ? { ...go(c.pos, c.yaw, NEAR), y: c.pos.y + c.eyeHeight() - 0.95 } : { ...go(c.pos, c.yaw, 0.55), y: c.pos.y + 1.05 }; a.sparks(p.x, p.y, p.z, { n: 6, speed: 2.8, spread: 0.7, hex: body, size: 0.022, life: 0.35 }); a.play(0.2, (q) => a.sprite('ring', p.x, p.y, p.z, { size: (own ? 0.38 : 0.3) * (0.5 + 2.5 * q), k: 0.7 * (1 - q / 0.2), hot, body })); }
  /** Một ấn bấm phím vừa hồi thêm một lượt dùng: các ấn giảm hồi thay nhau báo. */
  private recovered(c: Character, s: Slot, q: Seen) {
    const list = BACK.filter((id) => s.took.includes(id)); if (!list.length) return;
    for (const id of keyed(s)) { const now = this.v!.m.gifts.stock(s, id), was = q.stock.get(id) ?? now; q.stock.set(id, now); if (now > was) this.ready(list[q.back++ % list.length], c); }
  }
  private ready(id: StatArt, c: Character) {
    this.mark(c, id);
    const a = this.a, [hot, body] = HUE[id], own = this.own(c);
    if (id === 'incense') { a.play(0.95, (q) => { const g = this.foot(c.pos), rise = ease(q / 0.7), k = 1 - span(q, 0.5, 0.95); for (let n = 0; n < 3; n++) { const an = own ? c.yaw + [-0.75, 0.75, 1.05][n] : (n / 3) * TAU; let p: V3 | null = null; for (let i = 0; i <= 8; i++) { const f = i / 8; if (f > rise) break; const b = go(g, an, own ? 2.8 : 0.6), w = 0.16 * Math.sin(f * 7 + n * 2 + q * 5) * f, e = { x: b.x + w * Math.cos(an), y: g.y + 0.05 + f * (own ? 0.95 : 1.9), z: b.z - w * Math.sin(an) }; if (p) a.bolt(p, e, { w: 0.05 + 0.05 * f, beam: true, k: 0.6 * k * (1 - 0.6 * f), hot, body }); p = e; } } }); return; }
    if (id === 'time_seal') { a.play(0.7, (q) => { const g = own ? this.foot(go(c.pos, c.yaw, 3.1, -0.45)) : this.foot(c.pos), R = 0.95, turn = ease(q / 0.55) * 1.6, k = 1 - span(q, 0.4, 0.7); for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU + turn, p = go(g, an, R), e = go(g, an, R * (i % 3 ? 1.12 : 1.24)); a.bolt({ ...p, y: g.y + 0.04 }, { ...e, y: g.y + 0.04 }, { w: 0.05, beam: true, k, hot, body }); } a.decal('shock', { ...g, r: R, grow: 1, k: 0.45 * k, seed: 7, hot, body, n: 0.3 }); }); return; }
    a.play(0.6, (q) => { const u = ease(q / 0.25), k = 1 - span(q, 0.3, 0.6); for (const b of [-1, 1]) { const g = this.foot(go(c.pos, c.yaw, own ? 2.8 : 0, b * (own ? 0.55 : 0.4))); a.decal('shock', { ...g, r: (own ? 0.95 : 0.8) * u, grow: 1, k: 0.9 * k, seed: 3 + b, hot, body, n: 0.4 }); } });
  }
  /** Cờ Lệnh: đồng đội vừa bước vào vùng thì vành sáng loé ở chân người đó. */
  private rally(c: Character, q: Seen) {
    const a = this.a, r = GIFTS.war_flag.p.radius, [hot, body] = HUE.war_flag;
    for (const o of this.v!.chars) {
      if (o === c) continue; const d = Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z), was = q.inFlag.has(o.id);
      if (!this.up(o) || d > r + (was ? 1 : 0)) { q.inFlag.delete(o.id); continue; }
      if (was) continue; q.inFlag.add(o.id);
      if (this.due(o, 'war_flag')) { const own = this.own(o), g = this.foot(o.pos); ripple(a, g, own ? 2.8 : 1.3, hot, body, { secs: 0.5 }); a.sparks(g.x, g.y + 0.05, g.z, { n: 10, speed: 2.4, spread: 0.3, hex: body, size: 0.024, life: 0.6, grav: -1, area: own ? 1.8 : 0.5 }); }
    }
  }
}
