import * as THREE from 'three';
import type { Character } from '../../character';
import { GIFTS } from '../an';
import { MOBS } from '../config';
import type { VucFx } from '../mode';
import { go, ripple, TAU } from './acts';
import { ease, fade, rnd, span, type Brush, type RGB, type V3 } from './kit';
import type { SealFrame } from './seals';

/**
 * Hình của các ấn đặt vùng xuống sân (đèn, khói, bóng, vệt lửa) và các ấn nối thêm đòn vào phát bắn (mảnh văng, điện, đạn xuyên, nỏ).
 * Trước đây chúng dùng chung một tia xanh mảnh và các hạt vuông; giờ mỗi ấn một màu, một dáng (người dùng 2026-12-30: thấy ở cả hai góc nhìn).
 * Vẽ bằng bộ bút của chiêu boss ({@link Brush}), chỉ đọc sự kiện và vùng đã gửi cho mọi máy, nên máy khách thấy như chủ phòng.
 */
export const FIELD_ART = ['med_beacon', 'fog_bomb', 'cat_bell', 'hunter', 'iron_fan', 'hound_coil', 'horse_hoof', 'line_bore', 'echo_shot', 'thunder_pin', 'chain_thunder'] as const;

/** Màu của từng ấn: nóng, thân. `bolt`: điện nảy của Ánh Lôi. */
const HUE = {
  lamp: [0xf2ffe8, 0x52dc84], fog: [0xeaf6ff, 0x6cb0ea], bell: [0xfaf2ff, 0xb08cff], dart: [0xfff0c8, 0xff9c38], steel: [0xffffff, 0xffc890], hoof: [0xffe8a8, 0xff6a18], bore: [0xfff8dc, 0xffb840],
  coil: [0xf0ffff, 0x30d8ff], echo: [0xf0fff8, 0x40f0b8], pin: [0xfffbe0, 0xffcc20], chain: [0xf4f8ff, 0x3f74ff], bolt: [0xf0eaff, 0x7a6cff],
} as const satisfies Record<string, readonly [RGB, RGB]>;
type Hue = readonly [RGB, RGB];
const S = [-1, 1] as const;
/** Đèn Trạm Xá đứng chếch trước mặt người đặt chừng này mét (trước, phải): đặt đúng giữa vùng thì mắt mình không thấy đèn. */
const LAMP = { f: 1.7, s: -1.25 };
/** Mắt mình: hình đứng cách mắt chừng này mét, lệch ít nhất chừng này mét sang bên. */
const AHEAD = 2.7, ASIDE = 1.9;
/** Tên của Nỏ Săn Đêm bay (m/s), lâu nhất chừng này giây. */
const DART = { speed: 42, most: 0.4 };
const NOSE = new THREE.Vector3(0, 0, -1), _d = new THREE.Vector3();
const mix = (p: V3, q: V3, u: number): V3 => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u });

export class SealFields {
  private v: SealFrame | null = null;
  /** Mục tiêu bị Nỏ Săn Đêm đánh dấu (−1: boss). */ private marks = new Map<number, { from: number; until: number }>();
  /** Lúc mũi tên gần nhất tới nơi: dấu chỉ hiện từ lúc đó. */ private landing = 0;
  /** Quái đang bị Chuông Ảo Ảnh lừa. */ private fooled: { ids: number[]; from: number; until: number }[] = [];
  /** Lúc một vùng hiện ra trên máy này. */ private born = new Map<number, number>();
  constructor(private readonly a: Brush) {}

  // ───────────── Chỗ đứng ─────────────

  private own(c: Character) { return this.v?.view === c; }
  /** Điểm quanh người này: `f` mét phía trước, `s` mét bên phải, `y` mét trên sàn. */
  private by(c: Character, f: number, s: number, y: number): V3 { return { ...go(c.pos, c.yaw, f, s), y: c.pos.y + y }; }
  private floor(p: { x: number; z: number }): V3 { return { x: p.x, y: this.v!.ground(p.x, p.z), z: p.z }; }
  /** Càng xa người xem hình càng to, để trên màn hình lúc nào cũng nhìn ra. */
  private zoom(p: V3) { const o = this.v!.view.pos; return 1 + 1.2 * span(Math.hypot(p.x - o.x, p.z - o.z), 4, 20); }
  /** Đỉnh đầu của mục tiêu bị đánh dấu. */
  private crown(id: number): V3 | null {
    const m = this.v!.m, b = m.boss; if (id < 0) return b ? { x: b.x, y: b.y + b.body.height, z: b.z } : null;
    const o = m.mobs.get(id), p = o && this.v!.mobAt(id); if (!o || !p || o.hp <= 0) return null; const k = MOBS[o.kind]; return { x: p.x, y: p.y + k.fly + k.height, z: p.z };
  }

  // ───────────── Sự kiện một lần ─────────────

  /** Vẽ sự kiện của ấn; false: để nơi khác vẽ tiếp. */
  event(e: VucFx): boolean {
    if (!this.v) return false;
    const p: V3 = { x: e.x ?? 0, y: e.y ?? 0, z: e.z ?? 0 };
    switch (e.k) {
      case 'gift': if (!(FIELD_ART as readonly string[]).includes(e.id)) return false; this.cast(e); return true;
      case 'arc': this.arc(e.id, p, { x: e.tx, y: e.ty, z: e.tz }); return true;
      case 'shards': this.fan(p, e.yaw ?? 0); return true;
      case 'bore': this.bore(p, { x: e.tx, y: p.y, z: e.tz }); return true;
      case 'bolt': this.dart(e.c, p, { x: e.tx, y: e.ty, z: e.tz }); return true;
      case 'tagged': this.marks.set(e.id, { from: Math.max(this.a.t, this.landing), until: this.a.t + e.secs }); return false;   // visuals.ts còn cho con quái sáng lên
    }
    return false;
  }

  /** Lúc bấm phím, hoặc lúc Móng Lưu Hỏa chạy. */
  private cast(e: VucFx) {
    const a = this.a, c = this.v!.chars.find((o) => o.id === e.c); if (!c) return;
    const own = this.own(c), g = this.floor(c.pos);
    switch (e.id as (typeof FIELD_ART)[number]) {
      case 'med_beacon': { const [hot, body] = HUE.lamp, l = this.floor(go(c.pos, c.yaw, LAMP.f, LAMP.s)); ripple(a, l, 2.2, hot, body, { secs: 0.5 }); a.sparks(l.x, l.y + 0.9, l.z, { n: 18, speed: 2.6, spread: 0.9, hex: body, size: 0.026, life: 0.7, grav: 1 }); return; }
      case 'fog_bomb': {
        const [hot, body] = HUE.fog, R = GIFTS.fog_bomb.p.radius; ripple(a, g, R, hot, body, { secs: 0.45, heat: 1.1 });
        // Vỏ lựu khói lăn trước chân, khói phụt ra từ đó rồi loang tới mép
        const n = { ...go(c.pos, c.yaw, 2.4, -1.5), y: g.y }; a.play(GIFTS.fog_bomb.p.duration, (q) => { a.solid('nade', { x: n.x, y: n.y + 0.12, z: n.z, s: 0.3 * ease(q / 0.1), rx: Math.PI / 2, ry: 0.8, hex: 0x5a86a8 }); if (a.often(5)) a.smoke('mui', n.x, n.y + 0.15, n.z, 1, 0.9, 0.35, 0.9); });
        for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU, x = Math.cos(an), z = Math.sin(an); a.smoke('mui', g.x + x * 1.4, g.y + 0.2, g.z + z * 1.4, 1, 0.4, 0.8, 1.5, { x: x * 4.5, y: 0.2, z: z * 4.5 }); } return;
      }
      case 'cat_bell': {
        const [hot, body] = HUE.bell, R = GIFTS.cat_bell.p.radius, ids: number[] = e.ids ?? []; for (const w of [0, 0.16, 0.32]) ripple(a, g, R, hot, body, { secs: 0.75, wait: w, heat: 1 - w });
        this.fooled.push({ ids, from: a.t, until: a.t + GIFTS.cat_bell.p.duration });
        // Tia gọi quái đi từ cái bóng; mắt mình đang đứng ngay chỗ bóng nên chỉ vẽ nửa sau, khỏi chắn tâm ngắm
        const from = { x: g.x, y: g.y + 1.1, z: g.z }, cut = own ? 0.72 : 0;
        a.play(0.6, (q) => { for (const id of ids) { const o = this.crown(id); if (o) a.bolt(mix(from, o, cut), { ...o, y: o.y - 0.3 }, { w: 0.09 * this.zoom(o), k: 0.8 * (1 - span(q, 0.2, 0.6)), beam: true, reach: ease(q / 0.22), hot, body }); } }); return;
      }
      case 'hunter': { const [hot, body] = HUE.dart; ripple(a, g, own ? 4.2 : 1.3, hot, body, { secs: own ? 0.5 : 0.4, heat: 0.9 }); return; }
      case 'horse_hoof': {
        const [hot, body] = HUE.hoof, sp = c.hSpeed(), yaw = sp > 1 ? Math.atan2(-c.vel.x, -c.vel.z) : c.yaw; ripple(a, g, own ? 4.4 : 1.6, hot, body, { secs: 0.5, heat: 1.1 });
        // Vệt lửa nằm sau lưng: mắt mình thấy hai dải lửa vụt qua hai bên chân
        if (own) a.play(0.8, (q) => { const k = fade(q, 0.08, 0.3, 0.4); for (const s of S) { const b = this.by(c, 5.2, s * (ASIDE + 0.1), 0.02); a.wall('flame', { ...b, yaw: c.yaw + Math.PI, len: 4.4, h: 0.62, k: 0.95 * k, seed: 3 + s, hot, body }); } });
        for (const s of S) { const b = own ? this.by(c, AHEAD, s * ASIDE, 0.1) : this.by(c, 0, s * 0.18, 0.1); a.sparks(b.x, b.y, b.z, { n: 12, speed: 4, spread: 0.6, dir: { x: Math.sin(yaw), y: 0.9, z: Math.cos(yaw) }, hex: body, size: 0.03, life: 0.5, floor: g.y }); } return;
      }
    }
  }

  /** Điện (hoặc đạn nảy) từ con quái này sang con kia; mỗi ấn một dáng. */
  private arc(id: string | undefined, p: V3, q: V3) {
    const z = this.zoom(q);
    if (id === 'echo_shot') this.echo(p, q, z); else if (id === 'thunder_pin') this.nail(q, z);
    else if (id === 'chain_thunder') this.zap(p, q, z, HUE.chain, true); else this.zap(p, q, z, id === 'light_bolt' ? HUE.bolt : HUE.coil, false);
  }
  /** Tia điện nhảy; `big`: tia đôi to hơn, giật lâu hơn (Sấm Dây Chuyền). */
  private zap(p: V3, q: V3, z: number, [hot, body]: Hue, big: boolean) {
    const a = this.a, T = big ? 0.4 : 0.28, w = (big ? 0.62 : 0.42) * z, seed = p.x * 3 + q.z;
    a.play(T, (age) => {
      const n = a.calm ? 0 : Math.floor(age * 22), k = (1 - span(age, T * 0.45, T)) * (n % 3 === 1 ? 0.6 : 1), reach = Math.min(1, 0.35 + age / 0.06);
      a.bolt(p, q, { w, jag: big ? 0.6 : 0.42, k, seed: seed + n, reach, hot, body }); if (big) a.bolt(p, q, { w: w * 0.5, jag: 1.1, k: k * 0.8, seed: seed + n + 9, reach, hot, body });
      a.sprite('flare', q.x, q.y, q.z, { size: (big ? 0.55 : 0.36) * z, k: 0.6 * k, spin: n * 0.7, hot, body }); a.sprite('flare', p.x, p.y, p.z, { size: (big ? 0.5 : 0.3) * z, k: 0.5 * k, spin: n, hot, body });
    });
    const g = this.floor(q); a.play(T + 0.2, (age) => a.decal('volt', { ...g, r: (big ? 1.2 : 0.8) * Math.sqrt(z), seed: q.x, grow: ease(age / 0.1), k: 0.85 * (1 - span(age, 0.15, T + 0.2)), hot, body }));
    a.sparks(q.x, q.y, q.z, { n: big ? 12 : 7, speed: 4.5, spread: 0.95, hex: body, size: 0.028 * z, life: 0.4, floor: g.y });
  }
  /** Song Thanh: một vệt thẳng nảy từ đầu con này sang con kia, hai vòng âm mở ra ở chỗ tới. */
  private echo(p: V3, q: V3, z: number) {
    const a = this.a, [hot, body] = HUE.echo, fly = 0.09;
    a.play(0.26, (age) => { const u = Math.min(1, age / fly), k = 1 - span(age, 0.1, 0.26); a.bolt(p, mix(p, q, u), { w: 0.13 * z, k, beam: true, hot, body }); if (u < 1) { const o = mix(p, q, u); a.sprite('glow', o.x, o.y, o.z, { size: 0.42 * z, hot, body }); } });
    for (const [o, w, r] of [[p, 0, 0.4], [q, fly, 0.55], [q, fly + 0.1, 0.85]] as const) a.play(0.3, (age) => a.sprite('ring', o.x, o.y, o.z, { size: r * z * (0.35 + 0.65 * ease(age / 0.3)), k: 0.95 * (1 - span(age, 0.1, 0.3)), hot, body }), w);
  }
  /** Đinh Lôi: cây đinh sáng đóng thẳng xuống lưng con quái, sét vàng chạy dọc theo. */
  private nail(q: V3, z: number) {
    const a = this.a, [hot, body] = HUE.pin, y = q.y + 1, down = 0.07, T = 0.55, L = 1.5 + 0.3 * z, top = { x: q.x, y: y + 9, z: q.z }, g = this.floor(q);
    a.play(T, (age) => {
      const u = Math.min(1, age / down), at = y + 5 * (1 - u) ** 2, k = 1 - span(age, 0.3, T), n = a.calm ? 0 : Math.floor(age * 22);
      a.solid('column', { x: q.x, y: at + L / 2, z: q.z, s: [1.05 * z * k, L, 1.05 * z * k], hex: 0xffe08a, glow: body, heat: 1.6 * k }); a.solid('plate', { x: q.x, y: at + L, z: q.z, s: [0.62 * z * k, 1.6 * k, 0.62 * z * k], hex: 0xfff0b0, glow: body, heat: 1.4 * k });
      if (age < 0.3) { a.bolt(top, { x: q.x, y: at, z: q.z }, { w: 0.34 * z, jag: 0.5, k: (1 - span(age, 0.12, 0.3)) * (n % 3 === 1 ? 0.6 : 1), seed: q.x + n, hot, body }); a.sprite('flare', q.x, y, q.z, { size: 0.85 * z, k: (1 - age / 0.3) * u, spin: n, hot, body }); }
    });
    a.play(0.6, (age) => a.decal('volt', { ...g, r: 1.5, seed: q.z, grow: ease(age / 0.12), k: 0.95 * (1 - span(age, 0.25, 0.6)), hot, body }), down); ripple(a, g, 2, hot, body, { secs: 0.4, wait: down });
    a.sparks(q.x, y, q.z, { n: 20, speed: 6, spread: 0.9, hex: body, size: 0.03 * z, life: 0.5, floor: g.y });
  }
  /** Đạn Xuyên Hàng: vệt đạn đi tiếp qua con thứ hai; nhìn dọc nòng thì thấy hai vòng xuyên ở hai con quái. */
  private bore(p: V3, q: V3) {
    const a = this.a, [hot, body] = HUE.bore, L = Math.hypot(q.x - p.x, q.z - p.z) || 1, d = { x: (q.x - p.x) / L, y: 0, z: (q.z - p.z) / L }, from = { x: p.x - d.x * 0.7, y: p.y, z: p.z - d.z * 0.7 }, end = { x: q.x + d.x * 2, y: q.y, z: q.z + d.z * 2 }, z = this.zoom(q);
    a.play(0.2, (age) => a.bolt(mix(from, end, 0.4 * ease(age / 0.2)), end, { w: 0.2 * z, k: 1 - span(age, 0.05, 0.2), beam: true, hot, body }));
    for (const [i, o] of [p, q].entries()) {
      a.play(0.24, (age) => { const u = ease(age / 0.24), k = 1 - span(age, 0.08, 0.24); a.sprite('ring', o.x, o.y, o.z, { size: (0.12 + 0.2 * u) * z, k: 0.85 * k, hot, body }); if (age < 0.1) a.sprite('flare', o.x, o.y, o.z, { size: 0.32 * z, k: 0.8 * (1 - age / 0.1), spin: i, hot, body }); }, 0.03 * i);
      a.sparks(o.x + d.x * 0.3, o.y, o.z + d.z * 0.3, { n: 6, speed: 6, spread: 0.5, dir: { ...d, y: 0.25 }, hex: body, size: 0.028 * z, life: 0.3 });
    }
  }
  /** Tản Đạn Thiết Phiến: các mảnh thép xoè đúng góc và tầm của luật ra sau con quái. */
  private fan(p: V3, yaw: number) {
    const a = this.a, [hot, body] = HUE.steel, { arc, length } = GIFTS.iron_fan.p, wide = (arc * Math.PI) / 180, n = 9, z = this.zoom(p), T = 0.36;
    a.play(T, (age) => {
      const k = 1 - span(age, 0.2, T);
      for (let i = 0; i < n; i++) { const an = yaw + (i / (n - 1) - 0.5) * wide, R = 0.3 + (length - 0.3) * ease(age / 0.26) * (0.8 + 0.2 * rnd(i, 3)), y = p.y + 0.35 * (rnd(i, 5) - 0.4) - 0.3 * age, o = go(p, an, R), b = go(p, an, Math.max(0.2, R - 1.6)); a.solid('blade', { ...o, y, s: 0.36 * z * k, rx: -Math.PI / 2, ry: an, rz: age * 24 + i, hex: 0xe4ecf4, glow: body, heat: 0.9 }); a.bolt({ ...b, y }, { ...o, y }, { w: 0.075 * z, k: 0.85 * k, beam: true, hot, body }); }
    });
    a.play(0.13, (age) => a.sprite('flare', p.x, p.y, p.z, { size: 0.8 * z, k: 1 - age / 0.13, spin: 0.6, hot, body })); ripple(a, this.floor(p), length, hot, body, { arc: wide, yaw, secs: 0.36, heat: 0.9 });
    a.sparks(p.x, p.y, p.z, { n: 16, speed: 9, spread: 0.4, dir: { x: -Math.sin(yaw), y: 0.2, z: -Math.cos(yaw) }, hex: 0xffe0b0, size: 0.03, life: 0.4 });
  }
  /** Nỏ Săn Đêm: mũi tên lửa bay từ bên trái khẩu súng tới chỗ ngắm. */
  private dart(who: number | undefined, eye: V3, to: V3) {
    const a = this.a, c = this.v!.chars.find((o) => o.id === who), [hot, body] = HUE.dart, own = !!c && this.own(c), from = c ? (own ? { ...go(eye, c.yaw, 1.1, -0.5), y: eye.y - 0.25 } : this.by(c, 0.7, -0.1, 1.3)) : eye;
    const L = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), T = Math.max(0.05, Math.min(DART.most, L / DART.speed)), q = new THREE.Quaternion().setFromUnitVectors(NOSE, _d.set(to.x - from.x, to.y - from.y, to.z - from.z).normalize()), z = this.zoom(to);
    this.landing = a.t + T;
    a.play(T + 0.16, (age) => { const u = Math.min(1, age / T), o = mix(from, to, u); if (u < 1) a.solid('arrow', { ...o, s: 1.3 * (1 + (z - 1) * u), q, hex: 0xffffff, glow: body, heat: 1.2 }); a.bolt(mix(from, to, Math.max(0, u - 0.45)), o, { w: 0.11 * (1 + (z - 1) * u), k: 1 - span(age, T, T + 0.16), beam: true, hot, body }); });
    // Chỗ trúng nằm ngay tâm ngắm: loé nhỏ và tắt nhanh cho khỏi che con quái
    a.play(0.14, (age) => a.sprite('flare', to.x, to.y, to.z, { size: 0.42 * z, k: 1 - age / 0.14, spin: 0.4, hot, body }), T);
    let hit = false; a.play(0.3, () => { if (!hit) { hit = true; a.sparks(to.x, to.y, to.z, { n: 16, speed: 6, spread: 0.95, hex: body, size: 0.026 * z, life: 0.4 }); } }, T);
  }

  // ───────────── Mỗi khung ─────────────

  /** Phần vẽ mỗi khung; gọi giữa `begin` và `end` của bộ bút. */
  frame(v: SealFrame) {
    this.v = v; const { m, t } = v, live = new Set<number>();
    for (const f of m.fields) {
      if (f.k !== 'med' && f.k !== 'smoke' && f.k !== 'trail') continue;
      live.add(f.id); if (!this.born.has(f.id)) this.born.set(f.id, t); const age = t - this.born.get(f.id)!, k = Math.min(1, age / 0.25) * span(f.until - t, 0, 0.45);
      if (f.k === 'med') this.lamp(f, age, k); else if (f.k === 'smoke') this.fog(f, k); else this.trail(f, k);
    }
    for (const id of this.born.keys()) if (!live.has(id)) this.born.delete(id);
    if (m.decoy) this.ghost(m.decoy, span(m.decoy.until - t, 0, 0.4));
    this.fooled = this.fooled.filter((o) => t < o.until && t >= o.from);
    for (const o of this.fooled) for (const id of o.ids) {
      const p = this.crown(id); if (!p) continue; const z = this.zoom(p), k = Math.min(1, (t - o.from) / 0.3) * span(o.until - t, 0, 0.3), [hot, body] = HUE.bell;
      for (let i = 0; i < 3; i++) { const an = t * 5 + (i / 3) * TAU, r = 0.3 * z; this.a.sprite('flare', p.x + Math.cos(an) * r, p.y + 0.2 * z, p.z + Math.sin(an) * r, { size: 0.36 * z, k, spin: an, hot, body }); }
    }
    for (const [id, o] of this.marks) { if (t >= o.until || t < o.from - 1) { this.marks.delete(id); continue; } if (t < o.from) continue; const p = this.crown(id); if (p) this.target(p, t - o.from, span(o.until - t, 0, 0.3)); }
  }
  /** Dấu của Nỏ Săn Đêm trên đầu mục tiêu: mũi nhọn cam chỉ xuống, lúc vừa trúng có vòng nhỏ thu vào quanh mũi nhọn. */
  private target(p: V3, age: number, k: number) {
    const a = this.a, [hot, body] = HUE.dart, z = this.zoom(p), y = p.y + (0.28 + 0.06 * Math.sin(age * 6)) * z, yaw = this.v!.view.yaw, x = Math.cos(yaw) * 0.24 * z, w = -Math.sin(yaw) * 0.24 * z, tip = { x: p.x, y, z: p.z }, o = { w: 0.085 * z, k, beam: true, hot, body };
    const l = { x: p.x - x, y: y + 0.3 * z, z: p.z - w }, r = { x: p.x + x, y: y + 0.3 * z, z: p.z + w }; a.bolt(l, tip, o); a.bolt(r, tip, o); a.bolt(l, r, o);
    const u = ease(age / 0.35); if (u < 1) a.sprite('ring', p.x, y + 0.18 * z, p.z, { size: (0.8 - 0.4 * u) * z, k: 0.8 * k, hot, body });
  }
  /** Đèn Trạm Xá: cây đèn, mép vùng, nhịp sáng loang mỗi giây, đốm sáng bay lên. */
  private lamp(f: { x: number; z: number; yaw: number; r: number }, age: number, k: number) {
    const a = this.a, [hot, body] = HUE.lamp, g = this.floor(f), p = this.floor(go(f, f.yaw, LAMP.f, LAMP.s)), up = ease(age / 0.3), beat = age % 1;
    a.solid('plate', { ...p, y: p.y + 0.05, s: 0.62 * up, hex: 0x4a5a50 }); a.solid('column', { ...p, y: p.y + 0.45 * up, s: [0.42, 0.9 * up, 0.42], hex: 0x6a7a68 }); a.solid('column', { ...p, y: p.y + 1.05 * up, s: [1.25 * up, 0.3, 1.25 * up], hex: 0xc8ffd8, glow: body, heat: 2.4 * k }); a.solid('plate', { ...p, y: p.y + 1.24 * up, s: 0.46 * up, hex: 0x4a5a50 });
    a.sprite('glow', p.x, p.y + 1.05 * up, p.z, { size: 0.95 + 0.25 * (1 - beat), k: 0.75 * k, hot, body });
    a.decal('shock', { ...g, r: f.r, grow: ease(beat), k: 0.75 * k * (1 - span(beat, 0.45, 1)), seed: 4, hot, body, heat: 0.9, n: 0.8 }); a.wall('light', { ...g, yaw: 0, r: f.r, arc: TAU, h: 0.42, k: 0.75 * k, seed: 5, hot, body });
    for (let i = 0; i < 12; i++) { const an = i * 2.4, R = f.r * (0.72 + 0.26 * rnd(i, 2)), u = (age * 0.45 + rnd(i, 4)) % 1; a.sprite('glow', g.x + Math.cos(an) * R, g.y + 0.1 + 1.5 * u, g.z + Math.sin(an) * R, { size: 0.13, k: k * Math.sin(Math.PI * u), hot, body }); }
    // Ai đang được hồi máu thì có đốm sáng bay lên quanh người; mắt mình thấy ở hai mép
    const m = this.v!.m;
    for (const c of this.v!.chars) {
      if (!c.alive || Math.hypot(c.pos.x - f.x, c.pos.z - f.z) > f.r || c.health >= m.hpMax(c) || !a.often(7)) continue;
      const own = this.own(c), s = S[Math.random() < 0.5 ? 0 : 1], q = own ? this.by(c, AHEAD, s * (ASIDE + 0.3 * Math.random()), 0.2) : this.by(c, 0.3 * (Math.random() - 0.5), s * 0.38, 0.3); a.sparks(q.x, q.y, q.z, { n: 2, speed: 1.5, spread: 0.15, hex: body, size: 0.032, life: 0.9, grav: -0.6 });
    }
  }
  /** Lựu Khói Lam: người đứng trong khói thấy khói thấp quanh chân và vòng khói ở mép, vẫn ngắm bắn được; người ngoài thấy đám khói cao kín người. */
  private fog(f: { x: number; z: number; r: number }, k: number) {
    const a = this.a, [hot, body] = HUE.fog, g = this.floor(f), o = this.v!.view, inside = Math.hypot(o.pos.x - f.x, o.pos.z - f.z) < f.r + 0.8;
    a.wall('light', { ...g, yaw: 0, r: f.r, arc: TAU, h: 0.55, k: 0.8 * k, seed: 6, hot, body }); if (k < 0.4) return;
    for (let i = a.often(inside ? 34 : 46); i > 0; i--) { const an = Math.random() * TAU, R = f.r * (inside ? 0.78 + 0.24 * Math.random() : 0.9 * Math.sqrt(Math.random())); a.smoke('mui', g.x + Math.cos(an) * R, g.y + (inside ? 0.12 : 0.3 + 1.1 * Math.random()), g.z + Math.sin(an) * R, 1, 0.35, inside ? 0.62 : 1.15, inside ? 1.5 : 1.8); }
  }
  /** Móng Lưu Hỏa: hai dải lửa thấp dọc vệt cháy. */
  private trail(f: { x: number; z: number; yaw: number; len: number; r: number }, k: number) {
    const a = this.a, [hot, body] = HUE.hoof, g = this.floor(f); a.decal('burn', { ...g, yaw: f.yaw, r: f.r, len: f.len, seed: f.x, k: 0.95 * k, hot, body });
    for (const s of S) a.wall('flame', { ...go(f, f.yaw, 0, s * 0.34), y: g.y, yaw: f.yaw, len: f.len, h: 0.72, lean: s * 0.12, k: 0.95 * k, seed: f.z + s, hot, body });
    if (k > 0.5) for (let i = a.often(9); i > 0; i--) { const p = go(f, f.yaw, Math.random() * f.len, (Math.random() - 0.5) * 0.7); a.sparks(p.x, g.y + 0.2, p.z, { n: 1, speed: 2, spread: 0.3, hex: body, size: 0.028, life: 0.7, grav: -1 }); }
  }
  /** Chuông Ảo Ảnh: bóng đứng trong cột sáng, vòng âm chạy ra đều đều. */
  private ghost(d: { x: number; z: number }, k: number) {
    const a = this.a, [hot, body] = HUE.bell, g = this.floor(d), t = this.v!.t; a.wall('light', { ...g, yaw: 0, r: 0.62, arc: TAU, h: 2.1, k: 0.6 * k, seed: 8, hot, body });
    for (let i = 0; i < 2; i++) { const u = (t * 0.8 + i * 0.5) % 1; a.decal('shock', { ...g, r: 3.8, grow: ease(u), k: 0.6 * k * (1 - span(u, 0.4, 1)), seed: 3 + i, hot, body, heat: 0.9, n: 0.8 }); }
    for (let i = 0; i < 4; i++) { const an = t * 2 + (i / 4) * TAU; a.sprite('glow', g.x + Math.cos(an) * 0.75, g.y + 1.1 + 0.5 * Math.sin(t * 2.4 + i * 1.6), g.z + Math.sin(an) * 0.75, { size: 0.2, k: 0.9 * k, hot, body }); }
  }
}
