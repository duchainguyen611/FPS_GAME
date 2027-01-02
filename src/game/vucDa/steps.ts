import type { Object3D } from 'three';
import type { BossKind, BossPose } from './zodiac';

/** Xương bàn chân của một loài; `down`: từ gốc khúc xương xuống đế chân (m), dùng khi cả cái chân là một khối. */
interface Feet { names: readonly string[]; down?: number }
const CLAWED: Feet = { names: ['haL', 'haR', 'foL', 'foR'] }, HOOFED: Feet = { names: ['aF', 'bF', 'cF', 'dF'] };
/** Những con chạy bằng chân. Chim sà bằng cánh, rắn trườn, rồng lượn thì không có tiếng bước. */
const WALKERS: Partial<Record<BossKind, Feet>> = {
  ty_rat: CLAWED, suu: CLAWED, dan: CLAWED, mao: CLAWED, ngo: HOOFED, mui: HOOFED, than: { names: ['aF', 'bF'] }, tuat: HOOFED,
  thiet_giac: { names: ['chan0', 'chan1', 'chan2', 'chan3'], down: 2.45 },
};
/**
 * Tiếng bước lúc đánh nhau. `gap`: hai bước gần nhau nhất (giây), hai chân chạm gần như cùng lúc thì nghe một cú; `slow`, `fast`: tốc độ (m/s) bắt đầu
 * có tiếng và kêu to nhất; `low`: độ to lúc đi chậm; `lift`, `land`: chân phải nhấc quá mức này rồi về sát đất hơn mức kia mới tính một bước.
 */
export const TREAD = { gap: 0.13, slow: 1, fast: 7, low: 0.45, level: 1.15, ref: 14, lift: 0.16, land: 0.07, tones: 3 } as const;
const QUIET: readonly BossPose['state'][] = ['intro', 'dead', 'shift'];

/** Các tiếng bước của boss, rỗng với con không chạy bằng chân. */
export const stepFiles = (k: BossKind) => (WALKERS[k] ? Array.from({ length: TREAD.tones }, (_, i) => `buoc/${k}_${i}`) : []);

/** Theo bàn chân của hình đang vẽ nên tiếng kêu đúng lúc chân chạm đất, máy chủ và máy khách nghe như nhau. */
export class Tread {
  private root: Object3D | null = null;
  private feet: { o: Object3D; low: number; top: number }[] = [];
  private x = 0; private z = 0; private speed = 0; private wait = 0; private down = 0; private n = 0;

  /** Khung này có bàn chân nào vừa nện xuống không: tên tiếng và độ to, không thì null. `dt` giây từ khung trước. */
  step(root: Object3D | undefined, b: BossPose | null, dt: number): { file: string; gain: number } | null {
    const w = b && WALKERS[b.kind]; if (!root || !w || dt <= 0) { this.root = null; return null; }
    if (root !== this.root) {
      this.root = root; this.down = w.down ?? 0; this.speed = 0; this.x = b.x; this.z = b.z;
      this.feet = w.names.flatMap((name) => { const o = root.getObjectByName(name); return o ? [{ o, low: Infinity, top: -Infinity }] : []; });
    }
    const gone = Math.hypot(b.x - this.x, b.z - this.z); this.x = b.x; this.z = b.z; this.wait -= dt;
    if (gone < 2) this.speed += (gone / dt - this.speed) * (1 - Math.exp(-dt / 0.12));
    const go = this.speed > TREAD.slow && !QUIET.includes(b.state); let hit = false;
    for (const f of this.feet) {
      // Ma trận của lần vẽ trước: không phải tính lại xương, trễ đúng một khung hình
      const e = f.o.matrixWorld.elements, y = e[13] - this.down * e[5] - b.y;
      f.low = Math.min(y, f.low + 0.25 * dt); f.top = Math.max(f.top, y);
      if (y - f.low < TREAD.land && f.top - f.low > TREAD.lift) { f.top = y; hit = true; }
    }
    if (!hit || !go || this.wait > 0) return null;
    this.wait = TREAD.gap; const files = stepFiles(b.kind), k = Math.min(1, (this.speed - TREAD.slow) / (TREAD.fast - TREAD.slow));
    return { file: files[this.n++ % files.length], gain: TREAD.level * (TREAD.low + (1 - TREAD.low) * k) * (this.n % 2 ? 1 : 0.85) };
  }
}
