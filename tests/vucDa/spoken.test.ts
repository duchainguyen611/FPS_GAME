import { describe, expect, it } from 'vitest';
import { RULES, spokenSecond } from '../../src/game/vucDa/config';

/** Các số được đọc khi đồng hồ chạy từ `secs` về 0, mỗi bước 1/30 giây, mỗi số một lần. */
const read = (phase: string, secs: number) => { const out: number[] = []; for (let t = secs; t > -1; t -= 1 / 30) { const n = spokenSecond(phase, t); if (n && n !== out.at(-1)) out.push(n); } return out; };
const down = (n: number) => Array.from({ length: n }, (_, i) => n - i);

const files = Object.keys(import.meta.glob('/public/assets/audio/announcer_v2/*.wav', { query: '?url' })).map((f) => f.split('/').at(-1));

describe('giọng đếm lùi của Vượt ải', () => {
  it('trước hiệp quái đọc hết đồng hồ, trước boss 10 giây cuối, chọn ấn 5 giây cuối', () => {
    expect(read('prep', RULES.ready)).toEqual(down(20));
    expect(read('prep', RULES.arrive)).toEqual(down(8));
    expect(read('gap', RULES.waveGap)).toEqual(down(8));
    expect(read('station', RULES.station)).toEqual(down(10));
    expect(read('gift', RULES.gift)).toEqual(down(5));
  });
  it('đang đánh, đang xem phim, đang đi thì im', () => { for (const p of ['wave', 'boss', 'slain', 'march', 'victory', 'over']) expect(read(p, 20)).toEqual([]); });
  it('số nào cũng có file giọng', () => { for (const n of down(Math.max(...Object.values(RULES.spoken).map(Number)))) expect(files).toContain(`num_${n}.wav`); expect(files).toContain('go.wav'); });
});
