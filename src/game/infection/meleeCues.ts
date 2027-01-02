/** Canh tiếng chém, tiếng cào theo đúng lúc lưỡi hay vuốt quét tới, thay vì kêu ngay lúc bấm (người dùng 2027-01-02). */
import type { MeleeSound } from '../../audio/meleeSounds';
import { HEROES, clawOf, type HeroId, type ZombieId } from './config';

/** Gọi tiếng sớm hơn chừng này (giây) để phần lấy đà của nhát vung kịp nghe trước khi lưỡi tới. */
const LEAD = 0.2;
/** Một người đánh trúng nhiều kẻ trong cùng một nhát: chỉ một tiếng. */
const SAME = 0.06;

export type Striker = { hero: HeroId } | { beast: ZombieId };
export type Stroke = 'light' | 'heavy' | 'e';

/** Tiếng vung của đòn này và các lúc lưỡi tới, tính từ lúc bấm. */
export function strokeSound(who: Striker, stroke: Stroke): { name: MeleeSound; hits: readonly number[] } {
  if ('hero' in who) return { name: `${who.hero}_${stroke}`, hits: HEROES[who.hero][stroke].hits };
  const heavy = stroke !== 'light';
  return { name: `${who.beast}_${heavy ? 'heavy' : 'light'}`, hits: clawOf(who.beast === 'boss', heavy).hits };
}
/** Tiếng trúng: lưỡi vào thân quái vật, vuốt vào áo vải hay vào giáp thép. */
export const hitSound = (by: Striker, armoured: boolean): MeleeSound => ('hero' in by ? `${by.hero}_hit` : armoured ? 'claw_armour' : 'claw_body');
/** Tiếng quệt lên tường, theo chất của chỗ bị quệt; tán lá thì không có gì để kêu. */
export function wallSound(by: Striker, kind: string): MeleeSound | null {
  if (kind === 'foliage' || kind === 'water') return null;
  const on = ['wood', 'crate', 'stall'].includes(kind) ? 'wood' : ['car', 'truck', 'moto', 'metal'].includes(kind) ? 'metal' : 'stone';
  return 'beast' in by ? `claw_${on}` : on === 'stone' ? `${by.hero}_stone` : `sword_${on}`;
}

interface Cue<C> { c: C; at: number; name: MeleeSound }
/** Hàng chờ tiếng vung. `C`: người đánh. */
export class MeleeCues<C extends { id: number; alive: boolean }> {
  private cues: Cue<C>[] = [];
  private last = new Map<number, number>();
  constructor(private play: (c: C, name: MeleeSound, lead: number) => void) {}
  /** Vừa ra đòn: xếp một tiếng cho mỗi nhát. Đòn trước còn dở thì bỏ. */
  swing(c: C, who: Striker, stroke: Stroke, time: number) {
    this.drop(c);
    const s = strokeSound(who, stroke);
    for (const h of s.hits) this.cues.push({ c, at: time + h, name: s.name });
    this.tick(time);
  }
  /** Bỏ các nhát chưa ra của người này. */
  drop(c: C) { this.cues = this.cues.filter((q) => q.c !== c); }
  /** Nhát này của `id` đã có tiếng trúng chưa; chưa thì ghi lại. */
  fresh(id: number, time: number): boolean {
    const was = this.last.get(id);
    if (was !== undefined && time >= was && time - was < SAME) return false;
    this.last.set(id, time);
    return true;
  }
  /** Mỗi khung: tới giờ thì phát; gục giữa chừng thì các nhát sau im. */
  tick(time: number) {
    if (!this.cues.length) return;
    this.cues = this.cues.filter((q) => {
      if (!q.c.alive) return false;
      if (q.at - time > LEAD) return true;
      this.play(q.c, q.name, Math.max(0, q.at - time));
      return false;
    });
  }
  clear() { this.cues = []; this.last.clear(); }
}
