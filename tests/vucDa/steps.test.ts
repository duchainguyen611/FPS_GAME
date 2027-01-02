import { describe, expect, it } from 'vitest';
import { stepFiles, Tread, TREAD } from '../../src/game/vucDa/steps';
import { BOSS_IDS, type BossKind, type BossPose, type BossView } from '../../src/game/vucDa/zodiac';

const ON_DISK = Object.keys(import.meta.glob('../../public/assets/audio/creatures/buoc/*.wav', { query: '?url' })).map((f) => f.replace(/.*\/(buoc\/.+)\.wav$/, '$1'));
const VIEWS = import.meta.glob<{ view(): BossView }>('../../src/game/vucDa/bosses/*.ts');
const WALK = BOSS_IDS.filter((k) => stepFiles(k).length), FPS = 60;
const boss = (kind: BossKind, state: BossPose['state']) => ({ kind, x: 0, y: 0, z: 0, yaw: 0, phase: 0, state, at: 0, until: 99, action: '', beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, weak: null, locks: {}, ghosts: [], introT: 0, frac: 1 }) as unknown as BossPose;

/** Cho boss đi thẳng `secs` giây với tốc độ `speed`; trả về giờ và độ to của từng bước nghe được. */
async function march(kind: BossKind, speed: number, secs = 4, state: BossPose['state'] = 'track') {
  const v = (await VIEWS[`../../src/game/vucDa/bosses/${kind}.ts`]()).view(), b = boss(kind, state), ear = new Tread(), heard: { t: number; file: string; gain: number }[] = [];
  for (let i = 0; i < secs * FPS; i++) {
    b.z = (i / FPS) * speed; v.update({ ...b }, 10 + i / FPS, 1 / FPS); v.root.updateMatrixWorld(true);
    const s = ear.step(v.root, b, 1 / FPS); if (s) heard.push({ t: i / FPS, ...s });
  }
  return heard;
}

describe('Bước chân boss trong trận (người dùng 2027-01-02: "tiếng bước chân của các con mà chạy nghe rõ và uỳnh uỵch nghe ngầu hơn nhé")', () => {
  it('con nào cũng đủ tệp tiếng, không tệp thừa; chim, rắn, rồng không có tiếng bước', () => {
    expect([...ON_DISK].sort()).toEqual(BOSS_IDS.flatMap(stepFiles).sort()); expect(BOSS_IDS.filter((k) => !stepFiles(k).length).sort()).toEqual(['dau', 'hac_long_dia_tam', 'ti_snake']);
  });
  it.each(WALK)('%s · chạy thì nghe từng bước đều, chạy nhanh to hơn đi chậm, hai bước liền không cùng một tiếng', async (k) => {
    const run = await march(k, 6), walk = await march(k, 2), rate = run.length / 4;
    expect(rate).toBeGreaterThan(1.2); expect(rate).toBeLessThan(6); expect(walk.length).toBeGreaterThan(1);
    const late = run.filter((s) => s.t > 1); for (let i = 1; i < late.length; i++) { expect(late[i].t - late[i - 1].t).toBeGreaterThanOrEqual(TREAD.gap - 1e-6); expect(late[i].t - late[i - 1].t).toBeLessThan(1.2); expect(late[i].file).not.toBe(late[i - 1].file); }
    expect(Math.max(...run.map((s) => s.gain))).toBeGreaterThan(Math.max(...walk.map((s) => s.gain)) * 1.2);
  });
  it.each(WALK)('%s · đứng yên, đã chết hoặc đang ở phim ra mắt thì không có tiếng bước', async (k) => {
    expect(await march(k, 0, 3)).toHaveLength(0); expect(await march(k, 5, 1.5, 'dead')).toHaveLength(0);
  });
});
