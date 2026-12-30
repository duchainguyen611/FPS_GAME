import * as THREE from 'three';
import type { Character } from '../../character';
import { GIFTS } from '../an';
import { MOBS } from '../config';
import { flashGun } from '../lightGuns';
import type { VucDaMode, VucFx } from '../mode';
import { boom, debris, ripple, TAU, type Tone } from './acts';
import { ease, fade, rnd, span, type Brush, type RGB, type V3 } from './kit';

/**
 * Hiệu ứng trên sân của các ấn: lựu tự ném, vụ nổ, sóng, sét, giáp, bùa, đèn sen, mưa tên, lửa cháy trên quái, phát bắn của súng lò rèn.
 * Vẽ bằng bộ bút của chiêu boss ({@link Brush}) nên không sinh lưới hay vật liệu mới giữa trận. Chỉ đọc luật, máy chủ và máy khách vẽ như nhau.
 * Mắt mình: mọi thứ nằm sát sàn hoặc cách mặt vài mét, vùng tâm ngắm luôn thoáng.
 */

/** Màu của từng ấn: nóng, thân. */
const HUE = {
  sun: [0xfff2c0, 0xffa82a], bolt: [0xf0eaff, 0x7a6cff], moon: [0xffffff, 0x8fc4ff], quake: [0xfff0b8, 0xe0a030], roar: [0xd8ffe8, 0x3fb890],
  lotus: [0xffe8d8, 0xff8aa8], iron: [0xf4f8ff, 0xb8c4d0], ward: [0xfff0b0, 0xffb82e], scale: [0xe8fff0, 0x2ec8a0], herb: [0xe8ffd0, 0x6ad85a], ray: [0xf4ffff, 0x66ccff], arrow: [0xffe8b0, 0xd89a40], horn: [0xfff2cc, 0xf0a040], ice: [0xf2fcff, 0x86ccf0], gust: [0xeafff6, 0x78e0c0], wind: [0xf6ffff, 0x9cc8dc], warm: [0xfff0c0, 0xff8c30], ammo: [0xeaf6ff, 0x58b4ff], mend: [0xeaffe8, 0x38e070], pure: [0xffffff, 0xa8ecff], skill: [0xfff0c8, 0xffc85a],
} as const satisfies Record<string, readonly [RGB, RGB]>;
const FIRE: Tone = { hot: 0xfff0c0, body: 0xff8a2a, dirt: 0x8f7a58, puff: 'dust', bit: 'rock', bitHex: 0x6a6258 };
const KEG: Tone = { hot: 0xfff4d0, body: 0xff6a18, dirt: 0x7a5a40, puff: 'smoke', bit: 'blade', bitHex: 0x7a4a26 };
const SHELL: Tone = { hot: 0xfff0b0, body: 0xff7a20, dirt: 0xa08a68, puff: 'coal', bit: 'rock', bitHex: 0x5c554c };
/** Mưa tên: số mũi mỗi giây, giây rơi, giây cắm lại rồi co mất, độ cao thả. */
const RAIN = { rate: 58, drop: 0.34, stay: 0.75, gone: 0.2, h: 11, lean: 0.24 };
/** Tên của Nỏ Năm Tên: m/s, giây cắm trên tường. */
const DART = { speed: 95, stay: 1.1 };
/** Luồng lửa của Họng Lửa còn giữ bao lâu sau viên cuối (giây), và mất bao lâu để vươn hết tầm. */
const FLAME = { hold: 0.14, grow: 0.22 };

/** Những thứ một khung vẽ cần đọc. */
export interface SealFrame { m: VucDaMode; t: number; dt: number; chars: readonly Character[]; view: Character; ground(x: number, z: number): number; /** Chỗ đang vẽ của một con quái. */ mobAt(id: number): V3 | null; jet(from: THREE.Vector3, to: V3, thin: boolean): void }
/** Chỗ các viên đạn của một phát chạm: x, y, z, và có trúng tường (tên cắm lại) hay trúng thân. */
export interface Hit { x: number; y: number; z: number; wall: boolean }

interface Arrow { x: number; y: number; z: number; at: number; yaw: number }
/** Phần kéo dài của một kỹ năng vừa bấm. */
interface Lasting { id: string; c: Character; from: number; until: number; ids?: number[] }
interface Stream { c: Character; muzzle: THREE.Vector3; yaw: number; reach: number; from: number; until: number }

const NOSE = new THREE.Vector3(0, 0, -1), _d = new THREE.Vector3(), _m = new THREE.Vector3(), _q = new THREE.Quaternion();
const aimed = (p: V3, q: V3) => new THREE.Quaternion().setFromUnitVectors(NOSE, _d.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize());

export class SealArt {
  private view: Character | null = null; private chars: readonly Character[] = [];
  private arrows: Arrow[] = []; private lasting: Lasting[] = []; private streams = new Map<number, Stream>();
  /** Lúc vùng (đèn sen, mưa tên) hiện ra trên máy này. */ private born = new Map<number, number>();
  /** Chỗ rơi của các thùng thuốc súng do chính mình ném: sự kiện nổ không ghi người ném. */ private kegs: { x: number; z: number; t: number }[] = [];
  constructor(private readonly a: Brush) {}
  reset() { this.arrows.length = 0; this.streams.clear(); this.born.clear(); this.kegs.length = 0; this.lasting.length = 0; }

  // ───────────── Sự kiện một lần ─────────────

  /** Vẽ sự kiện của ấn; false: không phải của mình. */
  event(e: VucFx, shake: (at: { x: number; z: number }, k: number) => void): boolean {
    const p: V3 = { x: e.x ?? 0, y: (e.y ?? 0) + 0.05, z: e.z ?? 0 };
    switch (e.k) {
      case 'lob': this.lob(e.id, e.c, p, e.secs ?? 0.45); return true;
      // Đạn Pháo Rung Núi nổ được vẽ ngay ở phát bắn, khỏi vẽ hai lần
      case 'boom': if (e.id !== 'forge_cannon') { this.boom(e.id, p, e.r ?? 3); if (e.id === 'powder_keg') shake(p, 0.7); else if (e.id !== 'firecracker') shake(p, 0.25); } return true;
      case 'wave': this.wave(e.id, p, e.r ?? 5); if (e.id === 'gong') shake(p, 0.35); return true;
      case 'smite': this.smite(p); return true;
      case 'petal': this.petal(p); return true;
      case 'gift': this.gift(e, p); return true;
    }
    return false;
  }
  private mine(id: number) { return !!this.view && this.view.id === id; }
  /** Gọi `fn` một lần sau `wait` giây. */
  private later(wait: number, fn: () => void) { let done = false; this.a.play(0.4, () => { if (!done) { done = true; fn(); } }, wait); }

  /** Quả lựu bay vòng cung từ tay trái tới chỗ nổ: tay phải vẫn giữ súng. */
  private lob(id: string, who: number, to: V3, secs: number) {
    const a = this.a, c = this.chars.find((o) => o.id === who); if (!c) return;
    if (id === 'powder_keg' && this.mine(who)) this.kegs.push({ x: to.x, z: to.z, t: a.t + secs });
    const own = this.mine(who), f = own ? 0.5 : 0.35, s = own ? 0.3 : 0.38, sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), eye = c.pos.y + c.eyeHeight();
    const from = { x: c.pos.x - sin * f - cos * s, y: eye - (own ? 0.28 : 0.2), z: c.pos.z - cos * f + sin * s }, L = Math.hypot(to.x - from.x, to.z - from.z), top = 0.7 + L * 0.09, keg = id === 'powder_keg', bud = id === 'bloom', hue = bud ? 0xff9a60 : 0xffb040;
    const size = keg ? 0.5 : bud ? 0.42 : 0.3, at = (u: number): V3 => ({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y + size * 0.4 - from.y) * u + top * 4 * u * (1 - u), z: from.z + (to.z - from.z) * u });
    a.play(secs, (age) => {
      const u = Math.min(1, age / secs), p = at(u), spin = age * 13;
      if (keg) a.solid('keg', { ...p, s: size, rx: spin * 0.7, ry: c.yaw, hex: 0xffffff }); else if (bud) a.solid('lotus', { ...p, s: size, rx: spin * 0.4, ry: spin, hex: 0xffffff, glow: 0xff7a50, heat: 0.7 }); else a.solid('nade', { ...p, s: size, rx: spin, ry: c.yaw, hex: 0x6a7a42 });
      // Vệt ngòi cháy mảnh phía sau, đủ để mắt bám theo quả lựu
      a.bolt(at(Math.max(0, u - 0.24)), p, { w: keg ? 0.075 : 0.05, k: 0.75 * span(age, 0, 0.08), beam: true, hot: 0xfff0c8, body: hue });
      if (u > 0.12) a.sprite('flare', p.x, p.y + size * 0.5, p.z, { size: size * 0.55, k: 0.6, spin: age * 20, hot: 0xfff4d8, body: hue });
    });
  }

  private boom(id: string, p: V3, r: number) {
    const a = this.a;
    if (id === 'firecracker') { this.crackers(p, r); return; }
    if (id === 'bloom') { this.bloom(p, r); return; }
    if (id === 'powder_keg') {
      this.kegs = this.kegs.filter((o) => a.t - o.t < 1 && o.t - a.t < 3); const i = this.kegs.findIndex((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.5);
      if (i >= 0) {
        // Mắt người ném: lửa nằm sát sàn, mở ra quanh con quái rồi tan trong 0,25 giây; to nhỏ nhìn bằng sóng, vệt cháy và mảnh gỗ
        this.kegs.splice(i, 1); boom(a, p, r * 0.8, KEG, { bits: 14, sparks: 40, smoke: 0, flash: 0, size: 0.36, up: 8 });
        a.play(0.12, (q) => a.sprite('flare', p.x, p.y + 0.12, p.z, { size: r * 0.3, k: 0.7 * (1 - q / 0.12), spin: p.x, hot: KEG.hot, body: KEG.body }));
        for (let n = 0; n < 9; n++) { const an = (n / 9) * TAU + rnd(p.x, n), cos = Math.cos(an), sin = Math.sin(an); a.smoke('fire', p.x + cos * r * 0.34, p.y + 0.08, p.z + sin * r * 0.34, 1, 0.3, r * 0.17, 0.19, { x: cos * r * 1.7, y: -0.2, z: sin * r * 1.7 }); }
      } else { boom(a, p, r * 0.8, KEG, { bits: 10, sparks: 46, smoke: 8, flash: 0.85, size: 0.36, up: 8 }); a.smoke('fire', p.x, p.y + 0.5, p.z, 12, r * 1.5, r * 0.36, 0.55); }
      ripple(a, p, r, FIRE.hot, FIRE.body, { secs: 0.32, heat: 1.2 }); a.play(1.1, (q) => a.decal('burn', { ...p, r: r * 0.62, seed: p.x, grow: ease(q / 0.2), k: 0.85 * (1 - span(q, 0.5, 1.1)), hot: 0xffb050, body: 0xff5a14, heat: 1 - span(q, 0.1, 0.8) }));
      return;
    }
    boom(a, p, r * 0.72, FIRE, { bits: 5, sparks: 24, smoke: 5, flash: 0.75, size: 0.2, up: 5 }); a.smoke('fire', p.x, p.y + 0.3, p.z, 5, r, r * 0.26, 0.4);
  }
  /** Pháo tép: từng viên nổ lách tách chạy quanh chân, xác pháo đỏ bay. */
  private crackers(p: V3, r: number) {
    const a = this.a, n = a.calm ? 9 : 20;
    for (let i = 0; i < n; i++) {
      const an = i * 2.399963, d = r * (0.32 + 0.62 * rnd(p.x + i, 3)), q = { x: p.x + Math.cos(an) * d, y: p.y + 0.12 + 0.3 * rnd(i, 7), z: p.z + Math.sin(an) * d }, hue = i % 3 ? 0xffa030 : 0xff4a28, wait = 0.42 * (i / n) + 0.05 * rnd(i, 9);
      this.later(wait, () => { a.sparks(q.x, q.y, q.z, { n: 5, speed: 4.2, spread: 0.9, hex: hue, size: 0.024, life: 0.35, floor: p.y }); a.sparks(q.x, q.y, q.z, { n: 3, speed: 3, spread: 0.7, hex: 0xc81818, size: 0.03, life: 1, grav: 4, drag: 2.4, trail: 0.02, floor: p.y }); });
      a.play(0.11, (age) => a.sprite('flare', q.x, q.y, q.z, { size: 0.55 * (0.6 + age * 6), k: 1 - age / 0.11, spin: i, hot: 0xfff6d8, body: hue }), wait);
    }
    debris(a, p, { n: 16, kind: 'leaf', hex: 0xc0201c, speed: 3.4, up: 4.4, size: 0.11, area: r * 0.7, life: 1.5 }); ripple(a, p, r, 0xffe0a0, 0xe04a24, { secs: 0.4, heat: 0.8 });
  }
  /** Lựu Sen Lửa: đóa sen nở bung từ chỗ nổ rồi tan. */
  private bloom(p: V3, r: number) {
    const a = this.a, T = 0.85;
    a.play(T, (q) => {
      const o = ease(q / 0.24), k = 1 - span(q, 0.42, T);
      for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) { const yaw = (i / 8) * TAU + ring * 0.39, s = r * (ring ? 0.42 : 0.62) * o * (0.35 + 0.65 * k); a.solid('petal', { x: p.x, y: p.y + 0.05 + (1 - k) * 0.25, z: p.z, s: [s, s, s * 1.15], ry: yaw, rx: (ring ? 1.25 : 0.85) - o * 0.55, hex: ring ? 0xffc08a : 0xff7a6a, glow: ring ? 0xffa040 : 0xff4a30, heat: 1.3 * k }); }
      a.decal('sun', { ...p, r: r * 0.95, n: 8, grow: o, k: 0.85 * k, seed: 2, hot: 0xffe0a8, body: 0xff6a4a, heat: 1 });
    });
    a.play(0.16, (q) => a.sprite('flare', p.x, p.y + 0.4, p.z, { size: r * 0.55, k: 1 - q / 0.16, hot: 0xfff0d0, body: 0xff8a50 }));
    a.sparks(p.x, p.y + 0.3, p.z, { n: 26, speed: 7, spread: 0.75, hex: 0xff9a50, size: 0.032, life: 0.7, floor: p.y }); a.smoke('fire', p.x, p.y + 0.3, p.z, 4, r * 0.8, r * 0.24, 0.4); ripple(a, p, r * 1.1, 0xffe0b0, 0xff6a4a, { secs: 0.42 });
  }

  /** Một cánh lửa của Lựu Sen Lửa: vệt cháy hình cánh hoa dưới đất, lửa bốc thấp. */
  private petal(p: V3) {
    const a = this.a, r = 1.8, yaw = rnd(p.x, p.z) * TAU;
    a.play(1, (q) => { a.decal('burn', { ...p, r, yaw, seed: p.x + p.z, grow: ease(q / 0.2), k: 0.9 * (1 - span(q, 0.45, 1)), hot: 0xffc070, body: 0xff4a28, heat: 1 - 0.7 * span(q, 0.2, 0.9) }); a.decal('sun', { ...p, r: r * 0.9, n: 5, yaw, seed: p.z, grow: ease(q / 0.25), k: 0.6 * (1 - span(q, 0.3, 0.8)), hot: 0xffe0a8, body: 0xff7a5a, heat: 0.9 }); });
    a.smoke('fire', p.x, p.y + 0.2, p.z, 5, 1.1, 0.55, 0.6); a.sparks(p.x, p.y + 0.1, p.z, { n: 12, speed: 4, spread: 0.6, hex: 0xff9a50, size: 0.028, life: 0.7, floor: p.y, area: 0.9 });
  }

  /** Sóng tròn trơn: Chấn Động ba vành vàng kèm bụi đất, Rền Vang hai vành xanh chạy nhanh. */
  private wave(id: string, p: V3, r: number) {
    const a = this.a;
    if (id === 'gong') {
      const [hot, body] = HUE.quake;
      for (let i = 0; i < 3; i++) ripple(a, p, r * (1 - i * 0.16), hot, body, { secs: 0.8, heat: 1.1 - i * 0.2, n: 0.7, wait: i * 0.15 });
      a.play(0.62, (q) => { const u = ease(q / 0.62); a.wall('wave', { ...p, yaw: 0, r: 0.6 + (r - 0.6) * u, arc: TAU, h: 0.55 * (1 - u * 0.5), lean: 0.2, k: 0.8 * (1 - span(q, 0.3, 0.62)), seed: 3, hot, body }); });
      a.sparks(p.x, p.y + 0.15, p.z, { n: 30, speed: 9, spread: 0.95, hex: body, size: 0.03, life: 0.6, floor: p.y, area: 1 });
      for (let i = 0; i < 10; i++) { const an = (i / 10) * TAU + rnd(i, 2); a.smoke('dust', p.x + Math.cos(an) * 1.6, p.y + 0.15, p.z + Math.sin(an) * 1.6, 1, 0.6, 0.6, 0.7, { x: Math.cos(an) * r * 0.9, y: 0.4, z: Math.sin(an) * r * 0.9 }); } return;
    }
    const [hot, body] = HUE.roar;
    ripple(a, p, r, hot, body, { secs: 0.55, heat: 1.2 }); ripple(a, p, r * 0.8, hot, body, { secs: 0.55, wait: 0.12, heat: 0.8 });
    a.play(0.4, (q) => { const u = ease(q / 0.4); a.wall('wave', { ...p, yaw: 0, r: 0.5 + (r - 0.5) * u, arc: TAU, h: 0.4 * (1 - u * 0.5), lean: 0.2, k: 0.7 * (1 - span(q, 0.18, 0.4)), seed: 5, hot, body }); });
    a.sparks(p.x, p.y + 0.15, p.z, { n: 18, speed: 7, spread: 0.95, hex: body, size: 0.03, life: 0.5, floor: p.y, area: 0.6 });
  }
  /** Sét đánh thẳng xuống. */
  private smite(p: V3) {
    const a = this.a, [hot, body] = HUE.bolt, top = { x: p.x + 1.4 * (rnd(p.x, 1) - 0.5), y: p.y + 14, z: p.z + 1.4 * (rnd(p.z, 2) - 0.5) }, fork = { x: p.x + 1.6 * (rnd(p.x, 3) - 0.5), y: p.y + 4.6, z: p.z + 1.6 * (rnd(p.z, 4) - 0.5) };
    a.play(0.26, (q) => {
      const k = (1 - span(q, 0.08, 0.26)) * (Math.floor(q * 40) % 3 === 1 ? 0.55 : 1);
      a.bolt(top, p, { w: 0.42, jag: 1.1, k, seed: p.x, reach: Math.min(1, 0.4 + q / 0.05), hot, body }); a.bolt(top, p, { w: 0.2, jag: 1.6, k: k * 0.7, seed: p.z, hot, body: 0xb48aff }); a.bolt(fork, { x: p.x + (fork.x - p.x) * 1.7, y: p.y + 1.6, z: p.z + (fork.z - p.z) * 1.7 }, { w: 0.14, jag: 0.6, k: k * 0.7, seed: 7, hot, body });
      a.sprite('flare', p.x, p.y + 0.1, p.z, { size: 0.95, k: k * 0.75, spin: q * 9, hot, body });
    });
    a.sparks(p.x, p.y, p.z, { n: 16, speed: 7, spread: 0.85, hex: 0xb8a8ff, size: 0.028, life: 0.45, floor: p.y - 1.2 });
    const g = this.view ? this.foot(p) : p.y; a.play(0.5, (q) => a.decal('volt', { x: p.x, y: g, z: p.z, r: 1.3, seed: p.z, grow: ease(q / 0.12), k: 0.9 * (1 - span(q, 0.15, 0.5)), hot, body }));
  }
  private ground: (x: number, z: number) => number = () => 0;
  private foot(p: { x: number; z: number }) { return this.ground(p.x, p.z); }

  /** Dấu hiệu cho mắt mình: vành sáng quét qua sàn trước mặt và tia bay lên ở hai bên, chừa trống vùng tâm ngắm. */
  private self(p: V3, hot: RGB, body: RGB, k = 1) {
    const a = this.a, yaw = this.view?.yaw ?? 0; ripple(a, p, 4.6, hot, body, { secs: 0.75, heat: 1.1 * k });
    for (let i = 0; i < 10; i++) { const an = yaw + (i % 2 ? 1 : -1) * (0.42 + 0.075 * i), R = 2.6 + 0.35 * (i % 3); a.sparks(p.x - Math.sin(an) * R, p.y + 0.05, p.z - Math.cos(an) * R, { n: 3, speed: 2.4, spread: 0.25, hex: body, size: 0.026, life: 0.85, grav: -0.6, area: 0.35 }); }
  }
  /** Mắt mình: tấm giáp sáu cạnh trượt từ ngoài vào hai mép màn hình rồi tan. */
  private panels(c: Character, hex: RGB, glow: RGB) {
    this.a.play(0.95, (q) => { const u = ease(q / 0.25), k = 1 - span(q, 0.6, 0.95); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const at = this.by(c, 2.75, s * (3.1 - 0.95 * u + 0.12 * (i % 2)), 0.55 + 0.5 * i); this.a.solid('plate', { ...at, s: 0.52 * k, ry: c.yaw + s * 0.5, rx: -Math.PI / 2, hex, glow, heat: 1 }); } });
  }
  /** Dấu hiệu lúc một ấn vừa chạy trên người. Ấn tự chạy liên tục (bắn vọng, lựu…) đã có hình riêng ở chỗ trúng nên không báo thêm trên người. */
  private gift(e: VucFx, p: V3) {
    const id: string = e.id, who: number = e.c, a = this.a, c = this.chars.find((o) => o.id === who), own = this.mine(who), chest = (): V3 => ({ x: c?.pos.x ?? p.x, y: (c?.pos.y ?? p.y) + 1.15, z: c?.pos.z ?? p.z });
    if (this.key(e, p, c, own)) return;
    switch (id) {
      case 'iron_armour': {
        const [hot, body] = HUE.iron; if (own) { this.self(p, 0xffe8b0, 0xd8b060); this.panels(c!, 0xa8b2bc, 0xffb850); } else ripple(a, p, 1.9, hot, body, { secs: 0.5 }); a.sparks(p.x, p.y + (own ? 0.1 : 1), p.z, { n: 22, speed: 4.5, spread: 0.9, hex: 0xffd890, size: 0.026, life: 0.5, floor: p.y, area: 0.5 }); return;
      }
      case 'death_ward': {
        const [hot, body] = HUE.ward; if (own) { this.self(p, hot, body, 1.2); a.play(1.1, (q) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const b = this.by(c!, 2.7, s * (1.95 + 0.36 * i), 0.05); a.bolt(b, { x: b.x, y: b.y + (2.3 - 0.45 * i) * ease(q / 0.3), z: b.z }, { w: 0.075 - 0.015 * i, k: 0.9 * (1 - span(q, 0.5, 1.1)), beam: true, hot, body }); } }); } else ripple(a, p, 3, hot, body, { secs: 0.7, heat: 1.2 }); ripple(a, p, 1.7, hot, body, { secs: 0.7, wait: 0.12 });
        a.sparks(p.x, p.y + 0.1, p.z, { n: 34, speed: 3.6, spread: 0.35, hex: body, size: 0.028, life: 1, grav: -1, area: 0.9 });
        if (!own) a.play(0.7, (q) => a.wall('light', { ...p, yaw: 0, r: 0.7 + q * 0.5, arc: TAU, h: 3.4 * (1 - q * 0.6), k: 0.8 * (1 - q / 0.7), seed: 1, hot, body })); return;
      }
      case 'dragon_scale': {
        const [hot, body] = HUE.scale; if (own) { this.self(p, hot, body); this.panels(c!, 0x4fe0b0, hot); } else ripple(a, p, 1.5, hot, body, { secs: 0.5, heat: 0.9 }); a.sparks(p.x, p.y + 0.15, p.z, { n: 12, speed: 2.6, spread: 0.4, hex: body, size: 0.024, life: 0.7, grav: -1, area: 0.6 });
        // Các tấm giáp sáu cạnh áp vào người từ ngoài
        if (!own) a.play(0.75, (q) => { const m = chest(), u = ease(q / 0.4), k = 1 - span(q, 0.5, 0.75); for (let i = 0; i < 10; i++) { const an = (i / 10) * TAU + 0.3 * (i % 2), R = 1.7 - 1.18 * u; a.solid('plate', { x: m.x - Math.sin(an) * R, y: m.y - 0.35 + (i % 2) * 0.55, z: m.z - Math.cos(an) * R, s: 0.34 * k, ry: an, rx: -Math.PI / 2, hex: i % 2 ? 0x3fd0a0 : 0xe0b040, glow: hot, heat: 0.9 }); } }); return;
      }
      case 'herb': {
        const [hot, body] = HUE.herb; if (own) this.self(p, hot, body); else ripple(a, p, 1.2, hot, body, { secs: 0.5, heat: 0.8 }); a.sparks(p.x, p.y + 0.1, p.z, { n: 14, speed: 2.2, spread: 0.35, hex: body, size: 0.026, life: 0.9, grav: -1.2, area: 0.55 });
        // Lá thuốc xoay lên quanh người; mắt mình thì lá bay lên ở hai bên, không qua tâm ngắm
        const yaw = c?.yaw ?? 0;
        if (own) { a.play(1.05, (q) => { for (let i = 0; i < 10; i++) { const an = yaw + (i % 2 ? 1 : -1) * (0.52 + 0.05 * i), R = 2.9 + 0.35 * (i % 3), y = p.y + 0.2 + ((i * 0.37) % 1) * 0.7 + q * 1.3; a.solid('leaf', { x: p.x - Math.sin(an) * R, y, z: p.z - Math.cos(an) * R, s: 0.36 * fade(q, 0.12, 0.5, 0.4), rx: 0.7 + i, ry: an + q * 3, rz: q * 3, hex: i % 2 ? 0x5ac04a : 0x8ad860, glow: 0x9aff70, heat: 0.6 }); } }); return; }
        a.play(0.95, (q) => { const u = q / 0.95; for (let i = 0; i < 9; i++) { const an = i * 0.7 + q * 4, R = 0.5 + 0.2 * (i % 3), y = p.y + 0.1 + ((i * 0.37) % 1) * 0.4 + u * 1.5; a.solid('leaf', { x: p.x + Math.cos(an) * R, y, z: p.z + Math.sin(an) * R, s: 0.2 * fade(q, 0.1, 0.5, 0.35), rx: 0.7 + i, ry: an, rz: q * 3, hex: i % 2 ? 0x5ac04a : 0x8ad860, glow: 0x9aff70, heat: 0.6 }); } }); return;
      }
      // Kỹ năng đã có hình riêng: khỏi báo thêm
      case 'firecracker': case 'gong': case 'arrow_rain': case 'lotus_lamp': case 'hunter': return;
    }
    if (!GIFTS[id]?.manual) return;
    const [hot, body] = HUE.skill; if (own) { this.self(p, hot, body, 0.8); return; } ripple(a, p, 1.3, hot, body, { secs: 0.45, heat: 0.9 }); a.sparks(p.x, p.y + 0.9, p.z, { n: 14, speed: 2.8, spread: 0.6, hex: body, size: 0.026, life: 0.7, grav: -1, area: 0.4 });
  }

  // ───────────── Kỹ năng bấm phím ─────────────

  /** Điểm quanh người này: `f` mét phía trước, `s` mét bên phải, `y` mét trên sàn. */
  private by(c: Character, f: number, s: number, y: number): V3 { const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw); return { x: c.pos.x - sin * f + cos * s, y: c.pos.y + y, z: c.pos.z - cos * f - sin * s }; }
  /** Dấu cộng sáng, luôn quay mặt về người xem. */
  private plus(p: V3, size: number, k: number, hot: RGB, body: RGB) {
    const v = this.view?.yaw ?? 0, x = Math.cos(v) * size, z = -Math.sin(v) * size, o = { w: size * 0.42, k, beam: true, hot, body };
    this.a.bolt({ x: p.x, y: p.y - size, z: p.z }, { x: p.x, y: p.y + size, z: p.z }, o); this.a.bolt({ x: p.x - x, y: p.y, z: p.z - z }, { x: p.x + x, y: p.y, z: p.z + z }, o);
  }
  /** Hình riêng của một kỹ năng vừa bấm; false: không phải một trong tám kỹ năng này. Mắt mình: hình đứng ở hai mép và sát sàn. */
  private key(e: VucFx, p: V3, c: Character | undefined, own: boolean): boolean {
    const a = this.a, id: string = e.id, S = [-1, 1]; if (!c) return false;
    switch (id) {
      case 'bull_horn': {
        // Hai mũi sáng cong dựng lên hai bên; vành quanh chân suốt lúc chạy vẽ ở `worn`
        const [hot, body] = HUE.horn; if (own) this.self(p, hot, body, 0.8); else ripple(a, p, 1.9, hot, body, { secs: 0.45 });
        a.play(1.3, (q) => { const up = ease(q / 0.2), k = 1 - span(q, 0.95, 1.3), H = own ? 1.5 : 1.25; for (const s of S) { const at = this.by(c, own ? 2.7 : 0.05, s * (own ? 2.35 : 0.62), own ? 0.1 : 0.45), cos = Math.cos(c.yaw), sin = Math.sin(c.yaw); a.solid('fang', { ...at, s: [H * 0.72 * k, H * up * k, H * 1.15 * k], ry: Math.atan2(-s * cos, s * sin), hex: 0xffc870, glow: 0xffd88a, heat: 2.2 }); const T = H * up * k, inn = -s * 0.3 * H * k, tip = { x: at.x + cos * inn, y: at.y + T, z: at.z - sin * inn }; a.sprite('flare', tip.x, tip.y, tip.z, { size: 0.3, k: 0.9 * k, spin: q * 2, hot, body }); a.sprite('glow', at.x, at.y + T * 0.35, at.z, { size: H * 0.5, k: 0.35 * k, hot, body }); } });
        for (const s of S) { const q = this.by(c, own ? 2.7 : 0.05, s * (own ? 2.35 : 0.62), 0.1); a.sparks(q.x, q.y, q.z, { n: 12, speed: 4.5, spread: 0.3, hex: body, size: 0.03, life: 0.7, grav: 3, area: 0.25 }); } return true;
      }
      case 'goat_ice': {
        const [hot, body] = HUE.ice, R = GIFTS[id].p.radius; this.lasting.push({ id, c, from: a.t, until: a.t + GIFTS[id].p.duration, ids: e.ids ?? [] });
        a.play(1.7, (q) => a.decal('frost', { ...p, r: R, seed: p.x, grow: ease(q / 0.45), k: (own ? 0.55 : 0.62) * (1 - span(q, 0.8, 1.7)), hot, body })); ripple(a, p, R, hot, body, { secs: 0.6, heat: 1.2 });
        a.play(0.5, (q) => { const u = ease(q / 0.5); a.wall('snow', { ...p, yaw: 0, r: 0.8 + (R - 0.8) * u, arc: TAU, h: 0.7 * (1 - u * 0.4), k: 0.8 * (1 - span(q, 0.25, 0.5)), seed: 4, hot, body }); });
        for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU, d = 2.4 + 1.6 * rnd(i, 5); if (own && Math.abs(((an + Math.PI) % TAU) - Math.PI) < 0.4) continue; const q = this.by(c, Math.cos(an) * d, Math.sin(an) * d, 0.15); a.smoke('snow', q.x, q.y, q.z, 1, 1, 0.8, 0.9); }
        if (own) a.play(1.5, (q) => { for (const s of S) for (let i = 0; i < 3; i++) { const at = this.by(c, 2.5 + 0.35 * i, s * (1.85 + 0.42 * i), 0), k = ease((q - 0.06 * i) / 0.2) * (1 - span(q, 1, 1.5)); a.solid('crystal', { ...at, s: [0.75 * k, (0.75 - 0.12 * i) * k, 0.75 * k], ry: i * 2 + s, rz: -s * 0.25, hex: 0xc8ecff, glow: hot, heat: 0.7 }); } });
        else a.sparks(p.x, p.y + 1, p.z, { n: 22, speed: 5, spread: 0.95, hex: body, size: 0.028, life: 0.7, floor: p.y }); return true;
      }
      case 'spring_boots': {
        // `p` là chỗ dừng; gió bật ở chỗ xuất phát, vệt lướt nằm dọc theo hướng đi
        const [hot, body] = HUE.gust, L = GIFTS[id].p.distance, dx = e.dx ?? -Math.sin(c.yaw), dz = e.dz ?? -Math.cos(c.yaw), from = { x: p.x - dx * L, y: p.y, z: p.z - dz * L }, yaw = Math.atan2(-dx, -dz);
        a.play(0.42, (q) => { const u = ease(q / 0.42), k = 1 - span(q, 0.12, 0.42);
          if (own) for (const s of S) for (let i = 0; i < 5; i++) { const m = this.by(c, 2.7 + 0.25 * (i % 2), s * (1.9 + 0.28 * i), 0.25 + 0.42 * i), h = 1.5 - 0.15 * i, b = 1.4 - 2.8 * u; a.bolt({ x: m.x + dx * (b - h), y: m.y, z: m.z + dz * (b - h) }, { x: m.x + dx * b, y: m.y, z: m.z + dz * b }, { w: 0.1 - 0.008 * i, k, beam: true, hot, body }); }
          else { for (let i = 0; i < 7; i++) { const s = (i / 6 - 0.5) * 0.9, y = 0.25 + 1.35 * rnd(i, 3), t0 = u * 0.6; a.bolt({ x: from.x + dx * L * t0 - dz * s, y: p.y + y, z: from.z + dz * L * t0 + dx * s }, { x: p.x - dz * s, y: p.y + y, z: p.z + dx * s }, { w: 0.045, k: 0.9 * k, beam: true, hot, body }); } }
          for (let i = 0; i < 2; i++) a.slash('gust', { x: from.x, y: p.y + 0.25 + i * 0.55, z: from.z, r: 0.6 + u * (0.9 - 0.2 * i), w: 0.4, from: -1.5, to: 1.5, yaw: yaw + Math.PI, head: 1.4, tail: 1.4, k, seed: i + 2, hot, body }); });
        a.smoke('dust', from.x, from.y + 0.12, from.z, 6, 2.2, 0.55, 0.6, { x: -dx * 2.4, y: 0.4, z: -dz * 2.4 }); ripple(a, from, 1.5, hot, body, { secs: 0.35 }); return true;
      }
      case 'whirlwind': {
        const [hot, body] = HUE.wind; this.lasting.push({ id, c, from: a.t, until: a.t + GIFTS[id].p.duration }); if (own) this.self(p, hot, body, 0.7); else ripple(a, p, 1.9, hot, body, { secs: 0.45 });
        a.smoke('dust', p.x, p.y + 0.1, p.z, 7, 2.6, 0.6, 0.6); return true;
      }
      case 'ginger_tea': {
        const [hot, body] = HUE.warm; if (own) this.self(p, hot, body, 0.8); else { ripple(a, p, 1.3, hot, body, { secs: 0.5 }); a.play(0.8, (q) => a.wall('light', { ...p, yaw: 0, r: 0.52, arc: TAU, h: 2 * ease(q / 0.35), k: 0.2 * (1 - span(q, 0.25, 0.7)), seed: 2, hot, body })); }
        // Hơi ấm: các sợi sáng uốn bốc lên quanh người, kèm hơi mỏng
        a.play(1.2, (q) => { const n = own ? 8 : 6; for (let i = 0; i < n; i++) { const s = S[i % 2], an = (i / n) * TAU, b = own ? this.by(c, 2.5 + 0.2 * (i >> 1), s * (1.85 + 0.3 * (i >> 1)), 0) : this.by(c, Math.cos(an) * 0.5, Math.sin(an) * 0.5, 0.1), u = q * 1.5 - 0.06 * i, k = fade(q - 0.04 * i, 0.12, 0.45, 0.5); const cos = Math.cos(this.view?.yaw ?? 0), sin = Math.sin(this.view?.yaw ?? 0), pt = (j: number): V3 => { const y = Math.max(0, u - 0.2) + 0.11 * j, w = 0.09 * Math.sin(y * 5 + i * 1.7 + q * 3); return { x: b.x + cos * w, y: b.y + y, z: b.z - sin * w }; }; for (let j = 0; j < 7; j++) a.bolt(pt(j), pt(j + 1.15), { w: 0.03 + 0.012 * j, k: k * (0.35 + 0.1 * j), beam: true, hot, body }); } });
        for (const s of S) { const q = own ? this.by(c, 2.7, s * 2.2, 0.2) : this.by(c, 0, s * 0.3, 0.6); a.smoke('dau', q.x, q.y, q.z, 4, 0.5, own ? 0.55 : 0.42, 0.9, { x: 0, y: 1.2, z: 0 }); a.sparks(q.x, q.y, q.z, { n: 9, speed: 1.8, spread: 0.3, hex: body, size: 0.03, life: 1, grav: -1.2, area: 0.4 }); } return true;
      }
      case 'spare_mag': {
        const [hot, body] = HUE.ammo, T = 0.34; flashGun(c.id, 'light_moon', a.t + T * 0.8, a.t + T + 0.45);
        // Băng đạn sáng bay một vòng cung vào chỗ hộp đạn; khẩu súng loé theo (lightGuns.flashOf)
        const at = (u: number): V3 => { const o = own ? this.by(c, 2.9 - 0.4 * u, -2.3 + 2.95 * u, 0.35 + 0.35 * u + 0.35 * Math.sin(u * Math.PI)) : this.by(c, -0.15 + 0.6 * u, -0.75 + 0.9 * u, 0.7 + 0.5 * u + 0.35 * Math.sin(u * Math.PI)); return o; };
        a.play(T, (q) => { const u = q / T, o = at(u); a.solid('mag', { ...o, s: own ? 0.5 : 0.42, ry: c.yaw + 1.2 - u, rz: 1.4 * (1 - u), hex: 0x5aa8e8, glow: hot, heat: 1 }); for (let i = 0; i < 6; i++) { const w = u - 0.06 * i; if (w < 0) break; const g = at(w); a.sprite('glow', g.x, g.y, g.z, { size: (own ? 0.4 : 0.36) * (1 - 0.13 * i), k: 0.55 * (1 - i / 7), hot, body }); } });
        this.later(T, () => { const o = at(1); a.sparks(o.x, o.y, o.z, { n: 16, speed: 3.4, spread: 0.9, hex: body, size: 0.026, life: 0.45 }); a.play(0.16, (q) => a.sprite('flare', o.x, o.y, o.z, { size: 0.5, k: 0.9 * (1 - q / 0.16), spin: q * 6, hot, body })); });
        if (!own) ripple(a, p, 1.2, hot, body, { secs: 0.4, heat: 0.8 }); return true;
      }
      case 'field_kit': {
        const [hot, body] = HUE.mend, o = this.chars.find((q) => q.id === e.to) ?? c, me = this.mine(o.id), far = o !== c, chest = (q: Character, mine: boolean): V3 => (mine ? this.by(q, 1.3, -0.62, 0.3) : { x: q.pos.x, y: q.pos.y + 1.2, z: q.pos.z });
        if (far) a.play(0.95, (q) => { const A = chest(c, own), B = chest(o, me), k = 1 - span(q, 0.5, 0.95), r = Math.min(1, q / 0.14); a.bolt(A, B, { w: 0.07, k: 0.9 * k, beam: true, reach: r, hot, body }); a.bolt(A, B, { w: 0.13, jag: 0.22, k: 0.55 * k, reach: r, seed: 6, hot, body }); for (let i = 0; i < 4; i++) { const u = (q * 1.9 + i / 4) % 1; if (u < r) a.sprite('glow', A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, A.z + (B.z - A.z) * u, { size: 0.16, k: 0.9 * k, hot, body }); } });
        // Đồng đội được cứu có thể ở sau lưng: người bấm luôn thấy hai dấu cộng ở hai mép màn hình
        if (far && own) a.play(0.9, (q) => { const k = fade(q, 0.08, 0.4, 0.42); for (const s of S) this.plus(this.by(c, 2.8, s * 2.1, 0.75 + q * 0.4), 0.15, k * 0.85, hot, body); });
        const g = { x: o.pos.x, y: o.pos.y + 0.05, z: o.pos.z }; if (me) this.self(g, hot, body, 0.9); else ripple(a, g, 1.4, hot, body, { secs: 0.5 });
        a.play(1.15, (q) => { const k = fade(q, 0.1, 0.55, 0.5); if (me) for (const s of S) for (let i = 0; i < 2; i++) this.plus(this.by(o, 2.7, s * (2.05 + 0.5 * i), 0.7 + 0.5 * i + q * 0.5), 0.17 - 0.04 * i, k, hot, body); else { this.plus({ x: o.pos.x, y: o.pos.y + 2.12 + q * 0.12, z: o.pos.z }, 0.2, k, hot, body); for (const s of S) this.plus(this.by(o, 0.1, s * 0.55, 0.8 + q * 0.7), 0.1, k * 0.8, hot, body); } });
        if (!me) a.sparks(g.x, g.y + 0.3, g.z, { n: 16, speed: 2.2, spread: 0.3, hex: body, size: 0.028, life: 0.9, grav: -1.2, area: 0.45 }); return true;
      }
      case 'cleanser': {
        const [hot, body] = HUE.pure, R = GIFTS[id].p.radius; ripple(a, p, R, hot, body, { secs: 0.65, heat: 1.3 }); ripple(a, p, R * 0.7, hot, body, { secs: 0.6, wait: 0.12, heat: 0.7 });
        a.play(0.55, (q) => { const u = ease(q / 0.55); a.wall('wave', { ...p, yaw: 0, r: 0.6 + (R - 0.6) * u, arc: TAU, h: 0.5 * (1 - u * 0.5), lean: 0.15, k: 0.8 * (1 - span(q, 0.28, 0.55)), seed: 7, hot, body }); });
        // Bụi đen rời khỏi từng đồng đội được tẩy, để lại vệt trong
        for (const o of this.chars) if ((e.ids ?? [c.id]).includes(o.id)) {
          const me = this.mine(o.id);
          for (const s of S) { const q = me ? this.by(o, 2.6, s * 2.1, 0.5) : this.by(o, 0, s * 0.25, 0.9), cos = Math.cos(o.yaw) * s, sin = -Math.sin(o.yaw) * s; a.smoke('smoke', q.x, q.y, q.z, me ? 3 : 5, 0.8, me ? 0.42 : 0.5, 0.75, { x: cos * 1.8, y: 1, z: sin * 1.8 }); a.sparks(q.x, q.y, q.z, { n: 10, speed: 2.8, spread: 0.4, hex: body, size: 0.026, life: 0.8, grav: -1, area: 0.35 }); }
          a.play(0.75, (q) => { const k = fade(q, 0.08, 0.3, 0.35); if (me) for (const s of S) for (let i = 0; i < 2; i++) { const b = this.by(o, 2.7, s * (2 + 0.5 * i), 0.05); a.bolt(b, { x: b.x, y: b.y + (2 - 0.5 * i) * ease(q / 0.3), z: b.z }, { w: 0.05, k: 0.75 * k, beam: true, hot, body }); } else a.wall('light', { x: o.pos.x, y: o.pos.y + 0.03, z: o.pos.z, yaw: 0, r: 0.6, arc: TAU, h: 2.1 * ease(q / 0.3), k: 0.6 * k, seed: 3, hot, body }); });
        } return true;
      }
    }
    return false;
  }
  /** Phần kéo dài của kỹ năng: băng dưới chân các con bị chậm, gió quanh người đang chạy nhanh. */
  private linger(v: SealFrame) {
    if (!this.lasting.length) return;
    const a = this.a, t = v.t; this.lasting = this.lasting.filter((l) => t < l.until && t >= l.from - 0.1);
    for (const l of this.lasting) {
      const c = l.c, own = c === v.view, age = t - l.from, k = Math.min(1, age / 0.15) * span(l.until - t, 0, 0.4);
      if (l.id === 'goat_ice') {
        const [hot] = HUE.ice; let n = 0;
        for (const o of v.m.mobs.list) if (l.ids!.includes(o.id) && o.hp > 0 && n++ < 14) { const p = v.mobAt(o.id) ?? o, B = MOBS[o.kind], y = v.ground(p.x, p.z) - 0.03; a.decal('frost', { x: p.x, y: y + 0.03, z: p.z, r: B.radius * 2, seed: o.id, k: 0.6 * k, hot, body: HUE.ice[1] }); for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU + o.id, R = B.radius * 1.15, h = (0.62 + 0.26 * rnd(o.id, i)) * k; a.solid('crystal', { x: p.x + Math.cos(an) * R, y, z: p.z + Math.sin(an) * R, s: [h * 1.1, h, h * 1.1], ry: an, hex: 0x8fd4ff, glow: hot, heat: 1.1 }); } }
        continue;
      }
      if (!c.alive) continue; const [hot, body] = HUE.wind;
      if (!own) { for (let i = 0; i < 3; i++) { const an = t * (10 - i) + i * 2.1; a.slash('gust', { x: c.pos.x, y: c.pos.y + 0.12 + i * 0.42, z: c.pos.z, r: 0.95 - i * 0.14, w: 0.34, from: an, to: an + 4.6, yaw: 0, roll: 0.12 * Math.sin(t * 5 + i), head: 1, tail: 1, k: 0.95 * k, seed: i + 1, hot, body }); } if (a.often(14)) a.smoke('dust', c.pos.x, c.pos.y + 0.08, c.pos.z, 1, 1.4, 0.4, 0.45); continue; }
      const s0 = Math.hypot(c.vel.x, c.vel.z), dx = s0 > 1 ? c.vel.x / s0 : -Math.sin(c.yaw), dz = s0 > 1 ? c.vel.z / s0 : -Math.cos(c.yaw), go = 0.45 + 0.55 * span(s0, 1, 4);
      for (let i = 0; i < 10; i++) { const u = (t * 2.3 + i * 0.137) % 1, s = i % 2 ? 1 : -1, m = this.by(c, 2.7, s * (1.95 + 0.26 * (i % 4)), 0.2 + ((i * 0.41) % 1) * 1.9), b = 1.6 - 3.2 * u; a.bolt({ x: m.x + dx * (b - 0.9), y: m.y, z: m.z + dz * (b - 0.9) }, { x: m.x + dx * b, y: m.y, z: m.z + dz * b }, { w: 0.075, k: 0.9 * k * go * Math.sin(Math.PI * u), beam: true, hot, body }); }
      for (let i = 0; i < 2; i++) { const an = t * 7 + i * Math.PI; a.slash('gust', { x: c.pos.x, y: c.pos.y + 0.1, z: c.pos.z, r: 3, w: 0.9, from: an, to: an + 2.6, yaw: 0, head: 1, tail: 1, k: 1.1 * k, seed: i + 3, hot, body }); }
    }
  }

  // ───────────── Phát bắn ─────────────

  /** Một phát của súng lò rèn, từ đầu nòng `from` tới `end`. `hits`: chỗ từng viên chạm. */
  shot(id: string, c: Character, from: THREE.Vector3, end: V3, hits: readonly Hit[]) {
    const a = this.a, own = this.mine(c.id), t = a.t;
    switch (id) {
      case 'forge_flame': {
        const s = this.streams.get(c.id), reach = Math.min(10.5, Math.hypot(end.x - from.x, end.y - from.y, end.z - from.z)), rel = from.clone().sub(c.pos);
        if (s && t < s.until && s.until - t < 1) Object.assign(s, { muzzle: rel, yaw: c.yaw, reach, until: t + FLAME.hold }); else this.streams.set(c.id, { c, muzzle: rel, yaw: c.yaw, reach, from: t, until: t + FLAME.hold });
        return;
      }
      case 'forge_cannon': {
        const p = { x: end.x, y: Math.max(this.foot(end) + 0.03, end.y - 0.2), z: end.z }, low = end.y - p.y < 1.2 && end.y - this.foot(end) < 1.4;
        boom(a, p, 2.5, SHELL, { bits: 7, sparks: 34, smoke: 6, flash: 0.8, size: 0.24, up: 6, ring: low }); a.smoke('fire', p.x, p.y + 0.3, p.z, 8, 3.6, 0.95, 0.42);
        if (low) ripple(a, p, 3.5, SHELL.hot, SHELL.body, { secs: 0.3, heat: 1.2 });
        const q = from.clone(); a.play(0.14, (age) => a.bolt(q, end, { w: 0.1, k: 0.7 * (1 - age / 0.14), beam: true, hot: 0xffe0a0, body: 0xff8a30 })); return;
      }
      case 'forge_ray': {
        const [hot, body] = HUE.ray, q = from.clone(), z = { x: end.x, y: end.y, z: end.z };
        a.play(0.17, (age) => { const k = 1 - age / 0.17; a.bolt(q, z, { w: 0.075 * (0.4 + 0.6 * k), k, beam: true, hot, body }); a.bolt(q, z, { w: 0.24 * (0.6 + 0.4 * k), k: 0.32 * k, beam: true, hot: body, body }); if (!own) a.sprite('flare', q.x, q.y, q.z, { size: 0.34, k: 0.8 * k, spin: q.x, hot, body }); a.sprite('flare', z.x, z.y, z.z, { size: 0.42, k: 0.8 * k, spin: z.x, hot, body }); });
        a.sparks(z.x, z.y, z.z, { n: 8, speed: 5, spread: 0.9, hex: body, size: 0.024, life: 0.35 }); return;
      }
      case 'forge_crossbow': for (const h of hits.length ? hits : [{ ...end, wall: false }]) this.dart(from, h); return;
    }
  }
  /** Một mũi tên bay tới chỗ chạm; trúng tường thì cắm lại một lúc. */
  private dart(from: THREE.Vector3, h: Hit) {
    const a = this.a, p = { x: from.x, y: from.y, z: from.z }, L = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z), fly = Math.max(0.03, L / DART.speed), q = aimed(p, h), at = (u: number): V3 => ({ x: p.x + (h.x - p.x) * u, y: p.y + (h.y - p.y) * u, z: p.z + (h.z - p.z) * u }), [hot, body] = HUE.arrow;
    a.play(fly + (h.wall ? DART.stay : 0.05), (age) => {
      const u = Math.min(1, age / fly), back = Math.min(1, 0.36 / Math.max(L, 0.4)), tail = at(Math.max(0, u - 2.4 / Math.max(L, 2.4)));
      if (u < 1 || h.wall) { const o = at(Math.max(0, u - back)), s = 0.72 * (1 - span(age, fly + DART.stay - 0.25, fly + DART.stay)); a.solid('arrow', { ...o, s, q, hex: 0xffffff, glow: body, heat: 0.5 }); }
      const k = 1 - span(age, fly, fly + 0.1); if (k > 0) a.bolt(tail, at(u), { w: 0.026, k: 0.45 * k, beam: true, hot, body });
    });
  }
  /** Vệt đạn dày của súng được cường hóa, mỗi ấn một màu. */
  lightShot(kind: 'light_sun' | 'light_bolt' | 'light_moon', from: THREE.Vector3, end: V3) {
    const a = this.a, [hot, body] = HUE[kind === 'light_sun' ? 'sun' : kind === 'light_bolt' ? 'bolt' : 'moon'], p = from.clone(), q = { x: end.x, y: end.y, z: end.z };
    a.play(0.1, (age) => { const k = 1 - age / 0.1; a.bolt(p, q, kind === 'light_bolt' ? { w: 0.085, jag: 0.16, k, seed: p.x + p.z, hot, body } : { w: 0.042, k: 0.85 * k, beam: true, hot, body }); });
    if (Math.random() < 0.5) a.sparks(q.x, q.y, q.z, { n: 3, speed: 3.4, spread: 0.9, hex: body, size: 0.022, life: 0.3 });
  }

  // ───────────── Mỗi khung ─────────────

  /** Phần vẽ lại mỗi khung; gọi giữa `begin` và `end` của bộ bút. */
  frame(v: SealFrame) {
    this.view = v.view; this.chars = v.chars; this.ground = v.ground;
    const live = new Set<number>();
    for (const f of v.m.fields) if (f.k === 'lotus' || f.k === 'rain') {
      live.add(f.id); if (!this.born.has(f.id)) this.born.set(f.id, v.t); const age = v.t - this.born.get(f.id)!, left = f.until - v.t, y = v.ground(f.x, f.z);
      if (f.k === 'lotus') this.lamp(f.x, y, f.z, f.r, age, left); else this.rain(f.x, y, f.z, f.r, age, left);
    }
    for (const id of this.born.keys()) if (!live.has(id)) this.born.delete(id);
    this.fallen(v.t); this.flames(v); this.burning(v); this.worn(v); this.linger(v);
  }
  /** Đèn sen giữa vùng hồi máu: sen nở, viền sáng quanh vùng, đốm sáng bay lên. */
  private lamp(x: number, y: number, z: number, r: number, age: number, left: number) {
    const a = this.a, o = ease(age / 0.5) * span(left, 0, 0.5), [hot, body] = HUE.lotus, beat = 0.85 + 0.15 * Math.sin(a.t * 2.6);
    a.solid('lotus', { x, y: y - 0.02, z, s: 1.05 * Math.max(0.01, o), ry: a.t * 0.35, hex: 0xffffff, glow: 0xffb070, heat: 0.8 * beat });
    a.sprite('glow', x, y + 0.38, z, { size: 0.85 * o, k: 0.5 * beat, hot: 0xfff0c0, body: 0xff9a5a });
    a.decal('sun', { x, y, z, r: 1.5 * o, n: 8, yaw: a.t * 0.2, k: 0.45 * beat * o, seed: 6, hot, body, heat: 0.7 });
    a.decal('shock', { x, y, z, r, k: 0.55 * o, grow: 1, seed: 8, hot: 0xffe0c0, body, heat: 0.7, n: 0.35 });
    for (let n = a.often(11); n > 0; n--) { const u = Math.random() * TAU, R = r * Math.sqrt(Math.random()) * 0.92; a.sparks(x + Math.cos(u) * R, y + 0.08, z + Math.sin(u) * R, { n: 1, speed: 0.9, spread: 0.2, hex: Math.random() < 0.5 ? 0x9affa0 : 0xffb48a, size: 0.03, life: 1.2, grav: -0.5, trail: 0.03 }); }
  }
  /** Mưa tên: thả từng mũi, mũi cuối chạm đất đúng lúc vùng hết. */
  private rain(x: number, y: number, z: number, r: number, age: number, left: number) {
    const a = this.a, [hot, body] = HUE.arrow, k = Math.min(1, age / 0.2) * span(left, 0, 0.35);
    a.decal('shock', { x, y, z, r, k: 0.6 * k, grow: 1, seed: 9, hot, body, heat: 0.8, n: 0.4 });
    if (left > RAIN.drop) for (let n = a.often(RAIN.rate); n > 0 && this.arrows.length < 140; n--) { const u = Math.random() * TAU, R = r * Math.sqrt(Math.random()) * 0.95, p = { x: x + Math.cos(u) * R, z: z + Math.sin(u) * R }; this.arrows.push({ ...p, y: this.foot(p), at: a.t, yaw: 0.6 + (Math.random() - 0.5) * 0.3 }); }
  }
  /** Các mũi tên đang rơi hoặc đang cắm dưới đất. */
  private fallen(t: number) {
    if (!this.arrows.length) return;
    const a = this.a, all = RAIN.drop + RAIN.stay + RAIN.gone, sin = Math.sin(RAIN.lean), cos = Math.cos(RAIN.lean);
    this.arrows = this.arrows.filter((o) => t >= o.at && t - o.at < all);
    for (const o of this.arrows) {
      const age = t - o.at, u = Math.min(1, age / RAIN.drop), far = (1 - u) * RAIN.h, dx = Math.sin(o.yaw) * sin, dz = Math.cos(o.yaw) * sin, p = { x: o.x + dx * (far + 0.34), y: o.y + cos * (far + 0.34), z: o.z + dz * (far + 0.34) }, s = 0.95 * (1 - span(age, RAIN.drop + RAIN.stay, all));
      a.solid('arrow', { ...p, s: [s * 1.25, s * 1.25, s], q: _q.setFromUnitVectors(NOSE, _d.set(-dx, -cos, -dz)), hex: 0xffffff, glow: 0xffc060, heat: u < 1 ? 0.7 : 0.05 });
      if (u < 1) a.bolt({ x: p.x + dx * 2, y: p.y + cos * 2, z: p.z + dz * 2 }, p, { w: 0.05, k: 0.55, beam: true, hot: 0xfff0c8, body: 0xd89a40 });
      else if (age - a.dt < RAIN.drop) { a.sparks(o.x, o.y + 0.05, o.z, { n: 3, speed: 3, spread: 0.6, hex: 0xffc870, size: 0.022, life: 0.3, floor: o.y }); if (Math.random() < 0.3) a.smoke('dust', o.x, o.y + 0.1, o.z, 1, 0.8, 0.5, 0.5); }
    }
  }
  /** Luồng lửa của Họng Lửa: nối các viên liền nhau thành một luồng, bám theo nòng súng. */
  private flames(v: SealFrame) {
    if (!this.streams.size) return;
    const many = this.streams.size > 2;
    for (const [id, s] of this.streams) {
      if (v.t >= s.until || s.until - v.t > 1 || !s.c.alive) { this.streams.delete(id); continue; }
      const own = this.mine(id), c = s.c, turn = c.yaw - s.yaw, cos = Math.cos(turn), sin = Math.sin(turn), k = Math.cos(c.pitch), L = s.reach * Math.min(1, 0.25 + (v.t - s.from) / FLAME.grow);
      const from = _m.set(c.pos.x + s.muzzle.x * cos + s.muzzle.z * sin, c.pos.y + s.muzzle.y, c.pos.z + s.muzzle.z * cos - s.muzzle.x * sin), eye = c.pos.y + c.eyeHeight();
      const to = { x: c.pos.x - Math.sin(c.yaw) * k * L, y: eye + Math.sin(c.pitch) * L - (own ? 0.75 : 0.25), z: c.pos.z - Math.cos(c.yaw) * k * L };
      if (own) this.trough(from, to); else if (!many || this.a.often(30)) v.jet(from, to, true);
      for (let n = this.a.often(26); n > 0; n--) this.a.sparks(from.x, from.y, from.z, { n: 1, speed: 13, spread: 0.12, dir: { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, hex: 0xffa040, size: 0.026, life: 0.55, grav: -1, drag: 1.6 });
    }
  }
  /** Luồng lửa dưới mắt mình: gần nòng là lòng máng hở phía trên, xa dần thì tách làm hai mép, giữa chỉ còn sợi lửa mảnh để vẫn thấy con quái đang bị đốt. */
  private trough(from: V3, to: V3) {
    const a = this.a, dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, L = Math.hypot(dx, dy, dz) || 1, l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l;
    // Đoạn sát nòng: hạt lửa mềm tan khi gần mắt nên nối bằng luồng sáng mảnh và các đốm lửa nhỏ chạy ra
    a.bolt(from, { x: from.x + dx * 0.5, y: from.y + dy * 0.5, z: from.z + dz * 0.5 }, { w: 0.2, beam: true, k: 0.9, seed: 3, hot: 0xffd890, body: 0xff7a1a });
    for (let i = 0; i < 12; i++) { const u = (a.t * 3.4 + i / 12) % 1, f = u * Math.min(1, 3.4 / L), j = 0.05 + 0.1 * u; a.sprite('glow', from.x + dx * f + rx * j * Math.sin(i * 5 + a.t * 9), from.y + dy * f + j * Math.cos(i * 7 + a.t * 11), from.z + dz * f + rz * j * Math.sin(i * 5 + a.t * 9), { size: 0.07 + 0.2 * u, k: 0.75 * (1 - 0.6 * u), hot: 0xffe0a0, body: 0xff6a14 }); }
    a.bolt({ x: from.x + dx * 0.4, y: from.y + dy * 0.4, z: from.z + dz * 0.4 }, to, { w: 0.06, beam: true, k: 0.4, seed: 5, hot: 0xffd890, body: 0xff7a1a });
    for (let n = a.often(105); n > 0; n--) {
      const f = 0.1 + 0.8 * Math.random(), open = span(f, 0.25, 0.5), an = Math.random() < 0.5 ? 0.6 - (0.75 + 0.82 * (1 - open)) * Math.random() : Math.PI - 0.6 + (0.75 + 0.82 * (1 - open)) * Math.random(), w = 0.13 + (0.1 + 0.05 * open) * f * L, side = Math.cos(an) * w, up = -Math.abs(Math.sin(an)) * w * 0.55, v = 7 + 5 * Math.random();
      a.smoke('fire', from.x + dx * f + rx * side, from.y + dy * f + up, from.z + dz * f + rz * side, 1, 0.3, 0.28 + 0.3 * f, 0.32, { x: (dx / L) * v, y: (dy / L) * v, z: (dz / L) * v });
    }
  }
  /** Lửa bám trên quái và boss đang cháy. */
  private burning(v: SealFrame) {
    const a = this.a, hot = v.m.mobs.list.filter((o) => (o.burn ?? 0) > v.t && o.hp > 0), rate = Math.min(9, 60 / Math.max(1, hot.length));
    for (const o of hot) {
      const p = v.mobAt(o.id); if (!p) continue; const S = MOBS[o.kind], h = S.height, r = S.radius;
      for (let n = a.often(rate); n > 0; n--) { const u = Math.random() * TAU; a.smoke('fire', p.x + Math.cos(u) * r * 0.7, p.y + S.fly + h * (0.2 + 0.75 * Math.random()), p.z + Math.sin(u) * r * 0.7, 1, 0.3, 0.26 + h * 0.16, 0.5); }
      for (let n = a.often(rate * 0.8); n > 0; n--) a.sparks(p.x, p.y + S.fly + h * 0.6, p.z, { n: 1, speed: 2.4, spread: 0.5, hex: 0xffa040, size: 0.024, life: 0.6, grav: -2, area: r });
    }
    const b = v.m.boss; if (!b || !(v.m.forge.bossBurn > v.t)) return;
    for (let n = a.often(16); n > 0; n--) { const u = Math.random() * TAU, r = (b.solid || 1.2) * 0.85; a.smoke('fire', b.x + Math.cos(u) * r, b.y + 0.4 + Math.random() * 2.2, b.z + Math.sin(u) * r, 1, 0.5, 0.75, 0.55); }
  }
  /** Áo Giáp Sắt và Bùa Bất Tử đang chạy trên người: người khác thấy tấm giáp hoặc đốm sáng xoay quanh, mắt mình chỉ thấy vòng ở chân. */
  private worn(v: SealFrame) {
    const a = this.a, t = v.t;
    for (const c of v.chars) {
      const s = v.m.slots.get(c.id); if (!s || !c.alive || !s.took.length) continue;
      const own = c === v.view, x = c.pos.x, z = c.pos.z, y = c.pos.y + 0.04;
      if (v.m.gifts.on(s, 'bull_horn')) {
        const [hot, body] = HUE.horn, k = Math.min(1, (s.g.bull_horn.until - t) * 2), R = own ? 3 : 0.98; for (const f of [1, 0.86]) a.decal('shock', { x, y, z, r: R * f, grow: 1, k: (own ? 0.6 : 0.85) * k, seed: 6, hot, body, n: 0.5 });
        if (!own) a.wall('light', { x, y, z, yaw: 0, r: 0.92, arc: TAU, h: 0.42, k: 0.6 * k, seed: 5, hot, body });
      }
      if (v.m.gifts.on(s, 'iron_armour')) {
        const k = Math.min(1, (s.g.iron_armour.until - t) * 2); a.decal('shock', { x, y, z, r: own ? 3 : 0.95, grow: 1, k: (own ? 0.5 : 0.75) * k, seed: 3, hot: 0xffe0a0, body: 0xc8a050, heat: 0.7, n: 0.4 });
        if (!own) for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU + t * 1.1; a.solid('plate', { x: x - Math.sin(an) * 0.66, y: y + 1.02 + (i % 2) * 0.3, z: z - Math.cos(an) * 0.66, s: 0.42 * k, ry: an, rx: -Math.PI / 2, hex: 0x8a949e, glow: 0xffb850, heat: 0.35 }); }
      }
      if (v.m.gifts.on(s, 'death_ward')) {
        const [hot, body] = HUE.ward, k = Math.min(1, (s.g.death_ward.until - t) * 2); a.decal('shock', { x, y, z, r: own ? 3.3 : 1.25, grow: 1, k: (own ? 0.55 : 0.8) * k, seed: 4, hot, body, n: 0.4 });
        if (!own) for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU + t * 2; a.sprite('glow', x + Math.cos(an) * 0.78, y + 1.25 + 0.12 * Math.sin(t * 4 + i), z + Math.sin(an) * 0.78, { size: 0.26, k, hot, body }); }
        if (own) for (let i = 0; i < 4; i++) { const q = this.by(c, 2.7, (i % 2 ? 1 : -1) * (2.1 + 0.35 * (i >> 1)), 0.75 + 0.55 * (i >> 1) + 0.12 * Math.sin(t * 4 + i)); a.sprite('glow', q.x, q.y, q.z, { size: 0.24, k: 0.8 * k, hot, body }); }
        for (let n = a.often(own ? 10 : 16); n > 0; n--) a.sparks(x, y + 0.05, z, { n: 1, speed: 1.6, spread: 0.2, hex: body, size: 0.026, life: 0.9, grav: -1, area: 0.95 });
      }
    }
  }
}
