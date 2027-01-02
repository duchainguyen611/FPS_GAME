import { CLOUDS, type LocalFill, type Mood } from '../../game/graphics';
import { kheVongAir } from './air';
import { crosses, LINK, room, toRoom } from './layout';

/**
 * Đổi thời tiết từ từ khi đi bộ sang sân kế (người dùng 2027-01-01: "đi qua cổng mỗi màn mượt mà không bị thay đổi thời tiết đột ngột").
 * Mỗi máy tính theo chỗ đứng của người đang xem trên lối đi, nên ai còn ở sau thì trời của người đó chưa đổi. Chỉ là số, không đụng luật, không cần trình duyệt.
 */
export const PASS = {
  /** Bắt đầu đổi trước cổng ra và đổi xong sau cửa vào sân mới (m). */ before: 8, after: 14,
  /** Hết chặng đi thì phần còn lại trôi nốt, cả quãng mất chừng này giây. */ settle: 5,
  /** Trong lúc đi, nhanh nhất cũng mất chừng này giây cho cả quãng: đổi người đang xem hoặc bị kéo theo đội thì trời vẫn không nhảy. */ least: 1.4,
} as const;
const clamp = (k: number) => Math.min(1, Math.max(0, k)), ease = (k: number) => k * k * (3 - 2 * k), mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Số mét đã qua cổng ra của sân `from` tính dọc lối đi (âm: còn trong sân). Sang khe khác thì cả đội được chuyển giữa hai hầm giống hệt nhau, đứng đúng chỗ cũ trong hầm, nên số này không đổi. */
export function walkedPast(from: number, to: number, x: number, z: number): number {
  if (crosses(from, 'exit') && Math.abs(x - room(to).cx) < Math.abs(x - room(from).cx)) return LINK.len + toRoom(to, x, z).y;
  return toRoom(from, x, z).y - room(from).depth;
}
/** Phần thời tiết đã đổi (0 sân cũ … 1 sân mới) của người đứng ở (x, z). */
export function airAt(from: number, to: number, x: number, z: number): number {
  return ease(clamp((walkedPast(from, to, x, z) + PASS.before) / (PASS.before + LINK.len + PASS.after)));
}

const HEX = ['sun', 'sky', 'ground', 'fog', 'top', 'mid', 'low', 'glow', 'cloud'] as const, NUM = ['sunK', 'skyK', 'env', 'visibility'] as const;
/** Trộn hai màu 0xRRGGBB theo từng kênh. */
export const mixHex = (a: number, b: number, k: number) => (Math.round(mix(a >> 16, b >> 16, k)) << 16) | (Math.round(mix((a >> 8) & 255, (b >> 8) & 255, k)) << 8) | Math.round(mix(a & 255, b & 255, k));

/** Thời tiết đang hiện trên máy này. `step` mỗi khung; số chỉ tính lại khi gọi `paint`. */
export class AirMix {
  from = 0; to = 0; /** Phần đã đổi, 0…1. */ k = 1;
  /** Số đã trộn, dùng lại một vật cho mọi khung. */ readonly mood: Mood = { ...kheVongAir(1).mood }; readonly fill: LocalFill = { ...kheVongAir(1).fill };
  /** Hai lớp mây chồng nhau và phần của lớp sau; trăng của sân nào có trăng, và độ rõ. */ clouds = CLOUDS as readonly [number, number, number, number, number]; next = this.clouds; moon: NonNullable<Mood['moon']> = [0, 1, 0, 0]; moonK = 1;
  private last = 0;
  /** Đang đổi từ sân này sang sân kia. */
  get mixing() { return this.from !== this.to && this.k < 1; }
  /** Phần của lớp mây sau; 0 thì shader chỉ tính một lớp. */
  get cloudK() { return this.mixing ? this.k : 0; }
  /** Đặt thẳng thời tiết của sân `stage`, trừ khi đang đi bộ tới chính sân đó. */
  settle(stage: number) { if (this.mixing && this.to === stage) return; this.from = this.to = stage; this.k = 1; }
  /** Một nhịp ở giờ `time`; true khi số có đổi. `x`, `z`: chỗ người đang xem. */
  step(stage: number, march: { from: number; to: number } | null, x: number, z: number, time: number): boolean {
    const dt = Math.min(0.1, Math.max(0, time - this.last)), was = this.k, to = this.to; this.last = time;
    if (march) {
      if (this.to !== march.to) { this.from = march.from; this.to = march.to; this.k = 0; }
      if (this.from === this.to) return this.to !== to;   // vào giữa chừng, đã ở trời của sân mới
      const want = airAt(march.from, march.to, x, z), most = dt / PASS.least; this.k += Math.min(most, Math.max(-most, want - this.k));
    } else if (this.to !== stage) this.settle(stage);
    else if (this.k < 1) this.k = Math.min(1, this.k + dt / PASS.settle);
    if (!march && this.k >= 1) this.from = this.to;
    return this.k !== was || this.to !== to;
  }
  /** Tính lại các số theo `k`; `shown`: sân đang hiện, để lấy đúng chỗ của vùng bù sáng. */
  paint(shown: number) {
    const a = kheVongAir(this.from || shown), b = kheVongAir(this.to || shown), k = this.k, m = this.mood, f = this.fill, box = kheVongAir(shown).fill;
    for (const c of HEX) m[c] = mixHex(a.mood[c], b.mood[c], k); for (const c of NUM) m[c] = mix(a.mood[c], b.mood[c], k);
    f.min = box.min; f.max = box.max; f.soft = box.soft; f.ceil = box.ceil; f.color = mixHex(a.fill.color, b.fill.color, k); f.strength = mix(a.fill.strength, b.fill.strength, k);
    this.next = b.mood.clouds ?? CLOUDS; this.clouds = this.mixing ? a.mood.clouds ?? CLOUDS : this.next;
    const p = a.mood.moon, q = b.mood.moon, late = q && (!p || k >= 0.5); this.moon = (late ? q : p) ?? [0, 1, 0, 0]; this.moonK = p && q ? (this.from === this.to ? 1 : Math.abs(2 * k - 1)) : q ? k : 1 - k;
  }
  /** Thứ bay trong không khí: cái cũ mờ hết ở giữa đường rồi mới tới cái mới. */
  get grain(): { stage: number; fade: number } { return this.mixing ? { stage: this.k < 0.5 ? this.from : this.to, fade: ease(Math.abs(2 * this.k - 1)) } : { stage: this.to, fade: 1 }; }
  /** Sân này là một đầu của lối đang đi, nên vật của nó phải hiện sẵn. */
  near(stage: number) { return this.mixing && (stage === this.from || stage === this.to); }
}
/** Thời tiết của trận đang chơi: game.ts tính mỗi khung, phần hình của Vượt ải đọc theo. */
export const yardAir = new AirMix();
