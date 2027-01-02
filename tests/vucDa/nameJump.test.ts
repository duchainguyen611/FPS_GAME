import { Vector3, type Object3D } from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { posed } from '../../src/game/vucDa/boast';
import { filmTime, hushed, poseTime, realAt, standAt } from '../../src/game/vucDa/entrance';
import { BOSS_IDS, type BossKind, type BossPose, type BossView } from '../../src/game/vucDa/zodiac';

const VIEWS = import.meta.glob<{ view(): BossView }>('../../src/game/vucDa/bosses/*.ts'), DT = 1 / 60;
/** Chiếu phim của boss từ giây thật `from` tới `to` như trong game; mỗi khung gọi `see` với chỗ đứng của mọi khúc thân. */
async function play(kind: BossKind, from: number, to: number, see: (r: number, at: (name?: string) => Vector3) => void) {
  const v = (await VIEWS[`../../src/game/vucDa/bosses/${kind}.ts`]()).view(), b = { kind, x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'intro', at: 0, until: 99, action: '', beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, weak: null, locks: {}, ghosts: [], introT: 0, frac: 1 } as unknown as BossPose & { introT: number };
  const parts: Object3D[] = []; v.root.traverse((o) => { if ((o as { isBone?: boolean }).isBone) parts.push(o); });
  for (let r = from - 0.6; r < to; r += DT) {
    const f = filmTime(kind, r); b.introT = poseTime(kind, f); v.update(posed(b, f, 100 + r), 100 + r, DT); if (r < from) continue; v.root.updateMatrixWorld(true);
    see(r, (name) => (name ? v.root.getObjectByName(name)! : v.root).getWorldPosition(new Vector3()));
  }
}

describe('Dáng boss không giật lúc nói xong rồi hiện tên (người dùng 2027-01-02: "chuột vẫn thấy giật sau khi xong cutscreen rồi hiện tên")', () => {
  const blank: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(1 << 20) : k === 'width' || k === 'height' ? 256 : blank), set: () => true, apply: () => blank });
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => blank, createElementNS: () => blank }); });
  it.each(BOSS_IDS)('%s · thân không nhảy chỗ từ cuối câu nói tới lúc tên hiện hẳn', async (k) => {
    const l: Vector3[] = []; await play(k, hushed(k) - 0.1, hushed(k) + 0.8, (_r, at) => l.push(at()));
    for (let i = 1; i < l.length - 1; i++) expect(l[i + 1].clone().sub(l[i]).sub(l[i].clone().sub(l[i - 1])).length()).toBeLessThan(0.12);
  });
  it('Khỉ giơ tay lên rồi đi thẳng vào ngực, không hạ xuống giữa chừng', async () => {
    const start = realAt('than', standAt('than')), y: number[] = []; await play('than', start - 0.05, start + 0.45, (_r, at) => y.push(Math.min(at('aF').y, at('bF').y)));
    expect(y[0]).toBeGreaterThan(2); expect(Math.min(...y)).toBeGreaterThan(y[0] - 0.35);
  });
});
