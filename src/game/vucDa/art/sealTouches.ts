import { Quaternion, Vector3 } from 'three';
import type { Character } from '../../character';
import { GIFTS } from '../an';
import { flashGun, LIGHT_GUNS, type LightKind } from '../lightGuns';
import type { VucFx } from '../mode';
import { ripple, TAU } from './acts';
import { clamp, ease, fade, rnd, span, type Brush, type RGB, type V3 } from './kit';
import type { SealFrame } from './seals';

/**
 * Hiệu ứng của các ấn tự chạy: hình hiện đúng lúc ấn vừa giúp người mang nó, ngắn rồi tắt hẳn (người dùng 2026-12-29).
 * Mỗi ấn có hai bản: người ngoài thấy trên thân người mang ấn; mắt mình thấy sát sàn, ở hai mép hoặc trên súng, tâm ngắm luôn thoáng.
 * Vẽ bằng bộ bút của chiêu boss ({@link Brush}), chỉ đọc sự kiện `gift` và trạng thái mà máy nào cũng có, nên máy khách thấy như chủ phòng.
 */
export const TOUCH_ART = ['ward', 'pearl_shield', 'sun_crest', 'boar_arm', 'snake_shed', 'tiger_fang', 'rat_coin', 'monkey_hook', 'burst_coil', 'hot_swap', 'return_mag'] as const;

/** Màu của từng ấn: nóng, thân. */
const HUE = {
  ward: [0xfff4c8, 0xffc24a], pearl: [0xffffff, 0xffc4dc], crest: [0xfff0c4, 0xff9436], boar: [0xd8b8ff, 0x5a2a9a], shed: [0xf4ffd0, 0x86dc4a], fang: [0xffe6c0, 0xff7a22], coin: [0xfff2b8, 0xffbe2e], rope: [0xffecc0, 0xc08a48],
} as const satisfies Record<string, readonly [RGB, RGB]>;
const S = [-1, 1] as const;
/** Mắt mình: hình đứng cách mắt chừng này mét (gần hơn thì nét vẽ tự mờ), lệch ít nhất chừng này mét sang bên. */
const AHEAD = 2.7, ASIDE = 1.85;
/** Lửa ở đầu nòng của người khác còn giữ bao lâu sau phát cuối (giây). */
const MUZZLE_STAY = 0.35;

const ALONG = new Vector3(1, 0, 0), _d = new Vector3();
const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
const mix = (p: V3, q: V3, u: number): V3 => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u });

export class SealTouches {
  private view: Character | null = null; private chars: readonly Character[] = []; private alpha = 1;
  /** Giáp Ngọc Trai chạy lúc phim ra mắt boss: chờ hết phim mới diễn. */ private waiting = new Set<number>();
  /** Nanh Lâm Vương: đang chạy nhanh, từ lúc nào tới lúc nào. */ private swift = new Map<number, { from: number; until: number }>();
  /** Đầu nòng của người khác ở phát gần nhất, tính từ chân người đó. */ private muzzles = new Map<number, { x: number; y: number; z: number; yaw: number; at: number }>();
  constructor(private readonly a: Brush) {}

  // ───────────── Chỗ đứng ─────────────

  private mine(c: Character) { return c === this.view; }
  /** Chân người này ở đúng khung đang vẽ. */
  private foot(c: Character): V3 { const p = c.prevPos, q = c.pos, k = this.alpha; return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k + 0.04, z: p.z + (q.z - p.z) * k }; }
  /** Điểm quanh người này: `f` mét phía trước, `s` mét bên phải, `y` mét trên sàn. */
  private by(c: Character, f: number, s: number, y: number): V3 { const o = this.foot(c), sin = Math.sin(c.yaw), cos = Math.cos(c.yaw); return { x: o.x - sin * f + cos * s, y: o.y + y, z: o.z - cos * f - sin * s }; }
  /** Điểm bám theo mắt mình: `r` phải, `u` lên, `f` trước mắt (m). */
  private eye(c: Character, r: number, u: number, f: number): V3 {
    const o = this.foot(c), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), sp = Math.sin(c.pitch), cp = Math.cos(c.pitch);
    return { x: o.x - sy * cp * f + cy * r + sy * sp * u, y: o.y - 0.04 + c.eyeHeight() + sp * f + cp * u, z: o.z - cy * cp * f - sy * r + cy * sp * u };
  }
  /** Vành sáng quét qua sàn quanh chân. */
  private ring(c: Character, own: boolean, r: number, hot: RGB, body: RGB, heat = 1) { ripple(this.a, this.foot(c), own ? 4.4 : r, hot, body, { secs: own ? 0.6 : 0.45, heat }); }

  // ───────────── Sự kiện một lần ─────────────

  /** Vẽ sự kiện của ấn tự chạy; false: không phải của mình. */
  event(e: VucFx): boolean {
    if (e.k !== 'gift' || !(TOUCH_ART as readonly string[]).includes(e.id)) return false;
    const c = this.chars.find((o) => o.id === e.c); if (!c) return true;
    const own = this.mine(c), at: V3 | null = e.tx === undefined ? null : { x: e.tx, y: e.ty ?? 0, z: e.tz };
    switch (e.id as (typeof TOUCH_ART)[number]) {
      case 'ward': this.ward(c, own, e.yaw ?? c.yaw); break;
      case 'pearl_shield': this.waiting.add(c.id); break;
      case 'sun_crest': { this.crest(c, own); const o = this.chars.find((q) => q.id === e.to); if (o && o !== c) this.crest(o, this.mine(o)); break; }
      case 'boar_arm': this.boar(c); break;
      case 'snake_shed': this.shed(c, own); break;
      case 'tiger_fang': this.claw(c, own, at); break;
      case 'rat_coin': if (at) this.coins(c, own, at); break;
      case 'monkey_hook': if (at) this.hook(c, own, at); break;
      case 'burst_coil': case 'hot_swap': this.kick(c, own, e.id); break;
      case 'return_mag': this.rounds(c, own); break;
    }
    return true;
  }

  /** Bùa Bình An: tấm chắn cong mỏng dựng đúng phía đòn tới; đòn từ sau lưng thì mắt mình thấy ở mép màn hình phía đó. */
  private ward(c: Character, own: boolean, yaw: number) {
    const a = this.a, [hot, body] = HUE.ward, rel = wrap(yaw - c.yaw), turn = own ? clamp(rel, -0.66, 0.66) : rel, R = own ? 2.7 : 0.95, arc = own ? 0.6 : 1.7, H = own ? 1.05 : 1.55, base = own ? 0.05 : 0.2;
    a.play(0.55, (q) => {
      const p = this.foot(c), y = c.yaw + turn, k = fade(q, 0.03, 0.2, 0.32), w = y - arc / 2, n = 7;
      a.wall('light', { x: p.x, y: p.y + base, z: p.z, yaw: y, r: R, arc, h: H, k: 1.1 * k, seed: 2, hot, body });
      // Viền sáng quanh tấm chắn để nhìn ra hình dáng: thấp ở hai đầu, cao ở giữa
      const top = (i: number) => H * (0.7 + 0.3 * Math.sin((Math.PI * i) / n)), pt = (i: number, h: number): V3 => { const an = w + (arc * i) / n; return { x: p.x - Math.sin(an) * R, y: p.y + base + h, z: p.z - Math.cos(an) * R }; }, o = { w: 0.045, k, beam: true, hot, body };
      for (let i = 0; i < n; i++) a.bolt(pt(i, top(i)), pt(i + 1, top(i + 1)), o);
      a.bolt(pt(0, 0), pt(0, top(0)), o); a.bolt(pt(n, 0), pt(n, top(n)), o);
      // Hình thoi giữa tấm chắn, bung ra lúc đỡ đòn
      const s = (own ? 0.2 : 0.26) * ease(q / 0.12), mid = H * (own ? 0.45 : 0.6), side = (s * 0.7 * n) / (arc * R), gem = [pt(n / 2, mid + s), pt(n / 2 + side, mid), pt(n / 2, mid - s), pt(n / 2 - side, mid)];
      gem.forEach((g, i) => a.bolt(g, gem[(i + 1) % 4], o));
    });
    const p = this.foot(c), y = c.yaw + turn, d = { x: -Math.sin(y), y: 0.35, z: -Math.cos(y) }; a.sparks(p.x + d.x * R, p.y + base + H * 0.55, p.z + d.z * R, { n: 14, speed: 4, spread: 0.7, dir: d, hex: body, size: 0.026, life: 0.4 });
  }

  /** Giáp Ngọc Trai: các hạt ngọc bay lên quanh người, khép lại thành một lớp bọc bóng. */
  private pearl(c: Character, own: boolean) {
    const a = this.a, [hot, body] = HUE.pearl; this.ring(c, own, 1.5, hot, body, 0.9);
    if (own) {
      a.play(0.95, (q) => { for (let i = 0; i < 12; i++) { const s = S[i % 2], w = 0.045 * (i >> 1), k = fade(q - w, 0.1, 0.35, 0.3), p = this.by(c, AHEAD + 0.25 * (i % 3), s * (ASIDE + 0.27 * (i >> 1)), 0.15 + 0.2 * rnd(i, 3) + 1.5 * ease((q - w) / 0.7)); a.sprite('bubble', p.x, p.y, p.z, { size: 0.15 + 0.07 * rnd(i, 5), k, hot, body }); a.sprite('glow', p.x, p.y, p.z, { size: 0.26, k: 0.45 * k, hot, body }); } });
      return;
    }
    a.play(1, (q) => {
      const p = this.foot(c), shut = ease((q - 0.25) / 0.3), k = 1 - span(q, 0.65, 1);
      for (let i = 0; i < 12; i++) { const u = clamp(q / 0.5 - 0.03 * i), an = i * 2.399963 + q * 5, y = 0.15 + 1.6 * (i / 11) * ease(u), R = 0.95 - 0.3 * shut; a.sprite('bubble', p.x + Math.cos(an) * R, p.y + y, p.z + Math.sin(an) * R, { size: 0.11, k: fade(q, 0.08, 0.5, 0.3), hot, body }); }
      if (shut > 0) a.sprite('bubble', p.x, p.y + 0.95, p.z, { size: 0.75 + 0.4 * shut, k: 0.85 * k * shut, hot, body });
      if (q > 0.4) a.sprite('ring', p.x, p.y + 0.95, p.z, { size: 1.15 + 0.35 * ease((q - 0.4) / 0.4), k: 0.55 * k, hot, body });
    });
  }

  /** Mào Bình Minh: vành nắng ấm mọc dưới chân rồi dâng lên khỏi đầu; người được cứu cũng có. */
  private crest(c: Character, own: boolean) {
    const a = this.a, [hot, body] = HUE.crest, T = 0.95;
    a.play(T, (q) => {
      const p = this.foot(c), R = own ? 3 : 0.8, top = own ? 0.75 : 1.95;
      a.decal('sun', { ...p, r: own ? 3.8 : 1.35, n: 12, seed: 4, grow: ease(q / 0.25), k: (own ? 0.7 : 0.9) * (1 - span(q, 0.45, T)), hot, body, heat: 1.1 });
      for (let i = 0; i < 2; i++) { const u = clamp((q - 0.13 * i) / 0.65); if (u > 0) a.wall('light', { x: p.x, y: p.y + top * ease(u), z: p.z, yaw: 0, r: R * (1 - 0.12 * u), arc: TAU, h: own ? 0.42 : 0.34, k: (1.1 - 0.35 * i) * (1 - span(u, 0.55, 1)), seed: 5 + i, hot, body }); }
      if (own) for (const s of S) for (let i = 0; i < 3; i++) { const b = this.by(c, AHEAD, s * (ASIDE + 0.42 * i), 0.05); a.bolt(b, { x: b.x, y: b.y + (1.9 - 0.4 * i) * ease(q / 0.35), z: b.z }, { w: 0.07, k: 0.75 * (1 - span(q, 0.35, 0.85)), beam: true, hot, body }); }
    });
    for (const s of S) { const p = own ? this.by(c, AHEAD, s * 2.2, 0.1) : this.by(c, 0, s * 0.35, 0.1); a.sparks(p.x, p.y, p.z, { n: 10, speed: 2.6, spread: 0.3, hex: body, size: 0.028, life: 0.85, grav: -1, area: 0.45 }); }
  }

  /** Giáp Nanh Đen: vòng nanh đen bật khỏi đất, sóng tối chạy ra đúng tầm hất rồi tan. */
  private boar(c: Character) {
    const a = this.a, [hot, body] = HUE.boar, R = GIFTS.boar_arm.p.radius, p = this.foot(c), n = 10;
    ripple(a, p, R, hot, body, { secs: 0.42, heat: 1.2 });
    a.play(0.62, (q) => {
      const u = ease(q / 0.34), r = 0.7 + (R - 0.7) * u, k = 1 - span(q, 0.26, 0.6);
      a.wall('earth', { ...p, yaw: 0, r, arc: TAU, h: 0.72 * (1 - 0.35 * u), lean: 0.3, k: 0.95 * k, seed: 6, hot, heat: 0.9, body: 0x1c1226 }); a.wall('wave', { ...p, yaw: 0, r: Math.min(R, r + 0.12), arc: TAU, h: 0.4 * (1 - 0.4 * u), lean: 0.2, k: 0.55 * k, seed: 8, hot, body });
      a.decal('shade', { ...p, r: r * 0.95, grow: 0.8, k: 0.6 * k, hot, body: 0x0c0614, heat: 0.4 });
      for (let i = 0; i < n; i++) { const an = c.yaw + ((i + 0.5) / n) * TAU, up = ease(q / 0.12) * (1 - span(q, 0.34, 0.6)), d = r * 0.86; a.solid('fang', { x: p.x - Math.sin(an) * d, y: p.y - 0.05, z: p.z - Math.cos(an) * d, s: [0.62 * up, 0.85 * up, 0.62 * up], ry: an + Math.PI, rx: 0.5, hex: 0x2a2033, glow: hot, heat: 0.45 }); }
    });
    for (let i = 0; i < 9; i++) { const an = c.yaw + ((i + 0.5) / 9) * TAU, x = -Math.sin(an), z = -Math.cos(an); a.smoke('smoke', p.x + x * 1.5, p.y + 0.15, p.z + z * 1.5, 1, 0.5, 0.5, 0.5, { x: x * R * 1.3, y: 0.3, z: z * R * 1.3 }); }
    a.sparks(p.x, p.y + 0.12, p.z, { n: 20, speed: 8, spread: 0.95, hex: 0xa070ff, size: 0.03, life: 0.45, floor: p.y, area: 0.8 });
  }

  /** Da Rắn Tái Sinh: lớp da sáng nứt ra, từng vảy bong khỏi người rồi rơi. */
  private shed(c: Character, own: boolean) {
    const a = this.a, [hot, body] = HUE.shed, T = 1, n = own ? 8 : 15; this.ring(c, own, 1.4, hot, body, 0.8);
    a.play(T, (q) => {
      const o = ease(q / 0.6), k = fade(q, 0.1, 0.45, 0.45), drop = 1.5 * span(q, 0.25, T), g = this.foot(c).y + 0.06;
      if (!own) a.wall('light', { ...this.foot(c), yaw: 0, r: 0.42 + 0.4 * o, arc: TAU, h: 1.95 * (1 - 0.35 * o), k: 0.8 * (1 - span(q, 0.2, 0.6)), seed: 3, hot, body });
      // Lớp da cũ: một dải vảy trắng ngà quấn quanh người, nới ra rồi tuột xuống đất; mắt mình thấy một dải ở mỗi mép màn hình
      const at = (s: number, e: number): V3 => {
        const p = own ? this.by(c, 3 + 0.18 * Math.sin(e * 0.9 + s), s * (ASIDE + 0.35 + 0.3 * o + 0.2 * Math.sin(e * 0.8 + q * 3)), 2.15 - 0.27 * e - drop) : this.by(c, Math.cos(e * 0.72 + 0.8 * o) * (0.38 + 0.34 * o), Math.sin(e * 0.72 + 0.8 * o) * (0.38 + 0.34 * o), 1.72 - 0.11 * e - drop);
        return { ...p, y: Math.max(g, p.y) };
      };
      for (const s of own ? S : [1]) for (let e = 0; e < n; e++) {
        const p = at(s, e), d = at(s, e + 1), L = Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z), r = (own ? 0.2 : 0.15) * k * (0.45 + 0.55 * Math.sin((Math.PI * (e + 0.7)) / (n + 0.4)));
        a.solid('coil', { ...mix(p, d, 0.5), s: [L, r, r], q: new Quaternion().setFromUnitVectors(ALONG, _d.set(d.x - p.x, d.y - p.y, d.z - p.z).normalize()), hex: 0xf4eed0, tone: 1.15, glow: body, heat: 0.55 });
      }
    });
    for (const s of S) { const p = own ? this.by(c, AHEAD, s * 2.2, 0.3) : this.by(c, 0, s * 0.25, 0.7); a.sparks(p.x, p.y, p.z, { n: 9, speed: 2, spread: 0.35, hex: body, size: 0.026, life: 0.9, grav: -1.1, area: 0.4 }); }
  }

  /** Nanh Lâm Vương: ba vệt vuốt xé chéo chỗ con quái vừa gục; chân người mang ấn kéo vệt lửa trong lúc chạy nhanh. */
  private claw(c: Character, own: boolean, at: V3 | null) {
    const a = this.a, [hot, body] = HUE.fang; this.swift.set(c.id, { from: a.t, until: a.t + GIFTS.tiger_fang.p.duration }); this.ring(c, own, 1.2, hot, body, 0.8);
    if (!at) return;
    const o = this.foot(c), yaw = Math.atan2(o.x - at.x, o.z - at.z), sin = Math.sin(yaw), cos = Math.cos(yaw), y = this.ground(at.x, at.z);
    // Mắt mình đang ngắm đúng chỗ này: vệt nằm thấp và tan nhanh hơn
    const T = own ? 0.34 : 0.46, h = own ? 0.5 : 0.85, pt = (d: number, u: number): V3 => ({ x: at.x + cos * (0.7 * (1 - 2 * u) + d) + sin * 0.35, y: y + h + 0.5 * (1 - 2 * u), z: at.z - sin * (0.7 * (1 - 2 * u) + d) + cos * 0.35 });
    a.play(T, (q) => { for (let i = 0; i < 3; i++) { const u = ease((q - 0.025 * i) / 0.13), k = (own ? 0.8 : 1) * (1 - span(q, 0.14, T)); if (u <= 0) continue; const p = pt((i - 1) * 0.3, 0), e = pt((i - 1) * 0.3, u); a.bolt(p, e, { w: 0.13, k, beam: true, solid: 0.5, seed: i, hot, body }); a.bolt(p, e, { w: 0.05, k, beam: true, seed: i, hot: 0xffffff, body: hot }); } });
    const g = { x: at.x + sin * 0.8, y, z: at.z + cos * 0.8 }; a.play(0.9, (q) => a.decal('claw', { ...g, yaw, r: 0.5, len: 1.7, n: 3, seed: at.x, grow: ease(q / 0.12), k: 0.9 * (1 - span(q, 0.45, 0.9)), hot, body, heat: 1 - span(q, 0.1, 0.7) }));
    a.sparks(at.x, y + h, at.z, { n: 14, speed: 5, spread: 0.7, dir: { x: -cos, y: -0.2, z: sin }, hex: body, size: 0.028, life: 0.4, floor: y });
  }

  /** Đồng Xu Đổi Đạn: các đồng vàng sáu cạnh bật khỏi xác quái, bay vòng về tay người mang ấn. */
  private coins(c: Character, own: boolean, at: V3) {
    const a = this.a, [hot, body] = HUE.coin, y = this.ground(at.x, at.z) + 0.5, fly = 0.52, n = 6, from = { x: at.x, y, z: at.z };
    const path = (i: number, u: number): V3 => { const to = own ? this.eye(c, -1.05, -1.05, 1.7) : this.by(c, 0.25, 0, 1.1), p = mix(from, to, u), b = Math.sin(Math.PI * u), side = own ? -1 : (i % 2 ? 1 : -1) * 0.35; return { x: p.x + Math.cos(c.yaw) * side * b * 0.9, y: p.y + b * (own ? 0.05 : 0.7 + 0.1 * i), z: p.z - Math.sin(c.yaw) * side * b * 0.9 }; };
    a.play(0.18, (q) => a.sprite('ring', at.x, y - 0.1, at.z, { size: 0.25 + q * 3, k: 0.8 * (1 - q / 0.18), hot, body })); a.sparks(at.x, y, at.z, { n: 12, speed: 4, spread: 0.6, hex: body, size: 0.026, life: 0.45, floor: y - 0.5 });
    for (let i = 0; i < n; i++) a.play(fly, (q) => { const u = (q / fly) ** 1.25, p = path(i, u); a.solid('plate', { ...p, s: [0.24, 0.42, 0.24], rx: q * 15 + i, ry: i * 1.3 + q * 4, hex: 0xffcf40, glow: 0xffa820, heat: 0.8 }); a.bolt(path(i, Math.max(0, u - 0.16)), p, { w: 0.06, k: 0.7, beam: true, hot, body }); }, 0.055 * i);
    a.play(0.3, (q) => { const p = own ? this.by(c, AHEAD, -ASIDE, 0.35) : this.by(c, 0.25, 0, 1.1); a.sprite('flare', p.x, p.y, p.z, { size: 0.5, k: 0.85 * (1 - q / 0.3), spin: q * 5, hot, body }); }, fly + 0.1);
    this.ring(c, own, 1.1, hot, body, 0.7);
  }

  /** Móc Thu Hồi: dây xích sáng phóng từ tay tới thùng đạn, móc vào rồi kéo mấy viên đạn về. */
  private hook(c: Character, own: boolean, at: V3) {
    const a = this.a, [hot, body] = HUE.rope, box = { x: at.x, y: at.y + 0.6, z: at.z }, out = 0.16, stop = 0.26, T = 0.56;
    const hand = (): V3 => (own ? this.eye(c, -0.62, -0.6, 1) : this.by(c, 0.42, -0.24, 1.15));
    a.play(T, (q) => {
      const h = hand(), reach = q < stop ? ease(q / out) : 1 - ease((q - stop) / (T - stop)), tip = mix(h, box, reach), L = Math.hypot(tip.x - h.x, tip.y - h.y, tip.z - h.z), n = Math.min(26, Math.floor(L / 0.26)), yaw = Math.atan2(h.x - box.x, h.z - box.z), pitch = Math.atan2(box.y - h.y, Math.hypot(box.x - h.x, box.z - h.z));
      a.bolt(h, tip, { w: 0.05, k: 0.85, beam: true, hot, body });
      for (let i = 1; i <= n; i++) { const p = mix(h, tip, i / (n + 1)); a.solid('link', { ...p, s: 0.13, ry: yaw, rx: pitch + Math.PI / 2, rz: i % 2 ? 0 : Math.PI / 2, hex: 0xe0b878, glow: body, heat: 0.5 }); }
      for (let i = 0; i < 3; i++) a.solid('fang', { ...tip, s: [0.4, 0.34, 0.4], ry: yaw + (i / 3) * TAU, rx: -1.1, hex: 0xd8dde2, glow: body, heat: 0.4 });
      if (q >= stop) for (let i = 0; i < 4; i++) { const p = mix(h, box, clamp(reach + 0.05 * i)); a.solid('column', { x: p.x + 0.07 * (i % 2 ? 1 : -1), y: p.y - 0.08, z: p.z, s: [0.36, 0.17, 0.36], rx: q * 14 + i, rz: i, hex: 0xf0c050, glow: 0xffb030, heat: 0.9 }); }
    });
    a.play(0.3, (q) => a.sprite('flare', box.x, box.y, box.z, { size: 0.75, k: 0.9 * (1 - q / 0.3), spin: q * 4, hot, body }), out);
    a.play(0.45, (q) => a.decal('shock', { x: at.x, y: this.ground(at.x, at.z), z: at.z, r: 1.4, seed: 2, grow: ease(q / 0.45), k: 1 - span(q, 0.2, 0.45), hot, body, n: 0.7 }), out);
    this.ring(c, own, 1.1, hot, body, 0.7);
  }

  /** Nòng Liên Hỏa, Bật Khóa vừa bật: chớp ở súng. Lớp sáng trên súng trong lúc còn chạy nằm ở lightGuns.ts. */
  private kick(c: Character, own: boolean, id: LightKind) {
    const a = this.a, { hot, body } = LIGHT_GUNS[id]; this.ring(c, own, 1.2, hot, body, 0.8);
    a.play(0.26, (q) => {
      const k = 1 - q / 0.26, u = ease(q / 0.26);
      if (own) { for (const s of S) { const p = this.by(c, AHEAD, s * (ASIDE + 0.5 * u), 0.05); a.bolt(p, { x: p.x, y: p.y + 1.5 * u, z: p.z }, { w: 0.07, k, beam: true, hot, body }); } return; }
      const p = this.by(c, 0.75, 0.12, 1.3); a.sprite('flare', p.x, p.y, p.z, { size: 0.7, k, spin: q * 6, hot, body }); a.sprite('ring', p.x, p.y, p.z, { size: 0.15 + 0.6 * u, k: 0.9 * k, hot, body });
    });
    const p = own ? this.eye(c, 0.75, -0.75, 2.1) : this.by(c, 0.75, 0.12, 1.3); a.sparks(p.x, p.y, p.z, { n: 16, speed: 3.6, spread: 0.9, hex: body, size: 0.024, life: 0.45 });
  }

  /** Băng Đạn Hồi Lưu: hai viên đạn sáng bay vòng rồi chui vào hộp đạn. */
  private rounds(c: Character, own: boolean) {
    const a = this.a, fly = 0.34, hot = 0xfff2c0, body = 0xffb43a;
    // Mắt mình: bộ bút làm mờ mọi thứ gần hơn 2,5 m, nên đường bay nằm xa hơn thế rồi khuất sau khẩu súng, đúng chỗ hộp đạn
    const path = (i: number, u: number): V3 => {
      const b = Math.sin(Math.PI * u);
      if (own) { const v = mix({ x: -1.75 + 0.3 * i, y: -1.5, z: 3 }, { x: 0.85, y: -1.25, z: 3 }, u); return this.eye(c, v.x, v.y + 0.55 * b, v.z); }
      const v = mix({ x: -0.1, y: 0.85, z: 0.5 - 0.95 * i }, { x: 0.38, y: 1.2, z: 0.12 }, u); return this.by(c, v.x + 0.25 * b, v.z, v.y + 0.3 * b);
    };
    for (let i = 0; i < 2; i++) a.play(fly, (q) => {
      const u = (q / fly) ** 1.3, p = path(i, u), d = path(i, Math.min(1, u + 0.08)), yaw = Math.atan2(p.x - d.x, p.z - d.z), rx = Math.atan2(d.y - p.y, Math.hypot(d.x - p.x, d.z - p.z)) - Math.PI / 2, w = own ? 3 : 2;
      a.solid('column', { ...p, s: [0.2 * w, 0.085 * w, 0.2 * w], ry: yaw, rx, hex: 0xffd070, glow: body, heat: 1.1 });
      for (let j = 1; j < 6; j++) { const g = u - 0.05 * j; if (g < 0) break; const t = path(i, g), n = 1 - j / 7; a.sprite('glow', t.x, t.y, t.z, { size: (own ? 0.42 : 0.2) * n, k: (own ? 1 : 0.8) * n, hot, body }); }
    }, 0.09 * i);
    if (own) flashGun(c.id, 'light_sun', a.t + fly * 0.9, a.t + fly + 0.3);
    if (!own) a.play(0.2, (q) => { const p = this.by(c, 0.38, 0.12, 1.2); a.sprite('flare', p.x, p.y, p.z, { size: 0.42, k: 0.9 * (1 - q / 0.2), spin: q * 7, hot, body }); }, fly + 0.06);
  }

  // ───────────── Phát bắn và mỗi khung ─────────────

  /** Một phát bắn lúc Nòng Liên Hỏa hoặc Bật Khóa đang chạy: vệt đạn đổi màu. */
  shot(kind: 'burst_coil' | 'hot_swap', c: Character, from: Vector3, end: V3) {
    const a = this.a, { hot, body } = LIGHT_GUNS[kind], p = { x: from.x, y: from.y, z: from.z }, q = { x: end.x, y: end.y, z: end.z }, wide = kind === 'hot_swap';
    a.play(0.1, (age) => a.bolt(p, q, { w: wide ? 0.06 : 0.045, k: 0.95 * (1 - age / 0.1), beam: true, hot, body }));
    if (!this.mine(c)) this.muzzles.set(c.id, { x: p.x - c.pos.x, y: p.y - c.pos.y, z: p.z - c.pos.z, yaw: c.yaw, at: a.t });
    a.sparks(q.x, q.y, q.z, { n: wide ? 4 : 2, speed: 3.6, spread: 0.9, hex: body, size: 0.024, life: 0.3 });
  }

  private ground: (x: number, z: number) => number = () => 0;
  /** Phần vẽ mỗi khung; gọi giữa `begin` và `end` của bộ bút. `alpha`: phần của nhịp luật đã trôi, để hình bám đúng chỗ camera đang đứng. */
  frame(v: SealFrame, alpha = 1) {
    this.view = v.view; this.chars = v.chars; this.ground = v.ground; this.alpha = alpha; const a = this.a, t = v.t;
    if (this.waiting.size && v.m.boss?.state !== 'intro') { for (const c of v.chars) if (this.waiting.has(c.id) && c.alive) { a.focus(c === v.view ? 'pearl_shield' : null); this.pearl(c, c === v.view); } a.focus(null); this.waiting.clear(); }
    for (const [id, m] of this.muzzles) {
      const c = v.chars.find((o) => o.id === id), s = v.m.slots.get(id), kind = s && (v.m.gifts.on(s, 'burst_coil') ? 'burst_coil' : v.m.gifts.on(s, 'hot_swap') ? 'hot_swap' : null);
      if (!c || !kind || t - m.at > MUZZLE_STAY || t < m.at) { this.muzzles.delete(id); continue; }
      const o = this.foot(c), sin = Math.sin(c.yaw - m.yaw), cos = Math.cos(c.yaw - m.yaw), { hot, body } = LIGHT_GUNS[kind], k = 1 - (t - m.at) / MUZZLE_STAY, x = o.x + m.x * cos + m.z * sin, y = o.y - 0.04 + m.y, z = o.z + m.z * cos - m.x * sin;
      a.sprite('glow', x, y, z, { size: 0.42, k: 0.85 * k, hot, body }); if (kind === 'burst_coil' && a.often(12)) a.smoke('coal', x, y + 0.05, z, 1, 0.3, 0.2, 0.4);
    }
    for (const [id, w] of this.swift) {
      const c = v.chars.find((o) => o.id === id); if (!c || !c.alive || t >= w.until || t < w.from) { this.swift.delete(id); continue; }
      const sp = c.hSpeed(); if (sp < 2.5) continue;
      const own = c === v.view, dx = c.vel.x / sp, dz = c.vel.z / sp, [hot, body] = HUE.fang, k = Math.min(1, (t - w.from) / 0.1) * span(w.until - t, 0, 0.4) * (own ? 1 - 0.75 * span(t - w.from, 0.5, 1) : 1);
      // Vệt lửa sát đất kéo ngược hướng chạy: mắt mình thấy ở hai mép, người ngoài thấy dưới chân
      for (let i = 0; i < 6; i++) {
        const u = (t * 3 + i * 0.29) % 1, s = S[i % 2], p = own ? this.by(c, AHEAD, s * (ASIDE + 0.25 * (i >> 1)), 0.08 + 0.12 * (i >> 1)) : this.by(c, 0, s * 0.16, 0.08 + 0.14 * (i >> 1)), b = own ? 1.4 - 2.8 * u : -0.15 - 0.9 * u, L = own ? 0.9 : 0.6;
        a.bolt({ x: p.x + dx * (b - L), y: p.y, z: p.z + dz * (b - L) }, { x: p.x + dx * b, y: p.y, z: p.z + dz * b }, { w: own ? 0.07 : 0.06, k: 0.85 * k * Math.sin(Math.PI * u), beam: true, hot, body });
      }
    }
  }
}
