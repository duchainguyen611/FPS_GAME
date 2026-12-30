import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InstancedMesh, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { giveBoss, takeBoss } from '../../src/game/vucDa/bosses';
import { BOSS_IDS, INTRO, type BossKind, type BossPose, type BossState, type BossView } from '../../src/game/vucDa/zodiac';

/** Vải vẽ giả: chỉ để dựng được hình, không xem màu. */
const blank: unknown = new Proxy(function () { /* rỗng */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(1 << 22) : k === 'width' || k === 'height' ? 256 : blank), set: () => true, apply: () => blank });
const STEP = 1 / 30;
const pose = (kind: BossKind, state: BossState, t: number): BossPose => ({ kind, x: 0, y: 0, z: 0, yaw: 0, phase: 0, state, at: 0, until: INTRO, action: '', beat: 0, beatAt: 0, beatFire: 0, beatEnd: 0, look: null, weak: null, locks: {}, ghosts: [], introT: state === 'intro' ? t : INTRO, frac: 1 });

/** Chạy một đoạn đời của boss: từng trạng thái theo thứ tự, mỗi trạng thái `secs` giây. */
function live(v: BossView, kind: BossKind, script: [BossState, number, number, BossPose['action']][], t0: number, seen: (t: number) => void = () => {}) {
  let t = t0;
  for (const [state, secs, phase, action] of script) {
    const at = t, end = t + secs;
    while (t < end) {
      t += STEP;
      const b = { ...pose(kind, state, t - at), state, at, until: end, phase, action, beatAt: at, beatFire: at + secs * 0.5, beatEnd: end, introT: state === 'intro' ? t - at : INTRO, x: phase * 3, yaw: phase };
      v.update(b, t, STEP, () => 0);
      seen(t);
    }
  }
}
/** Mọi khớp đang hiện và độ mờ của vật liệu trên thân. Món đang ẩn nằm đâu cũng được: lúc bật lên nó tự đặt chỗ, và khi đó sẽ bị so. */
const look = (root: Object3D) => {
  const out = new Map<string, number[]>();
  const walk = (o: Object3D, path: string) => {
    const m = (o as Mesh).material as MeshStandardMaterial | undefined, solo = m && !Array.isArray(m) ? m : null;
    if (!o.visible || (solo && (!solo.visible || (solo.transparent && solo.opacity < 0.004)))) return;
    out.set(path, [...o.position, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, ...o.scale, solo?.opacity ?? 1, ...(solo?.color ?? []), ...(solo?.emissive ?? []), solo?.emissiveIntensity ?? 0]);
    const many = o as InstancedMesh;
    if (many.isInstancedMesh) out.set(`${path}/hạt`, [many.count, ...many.instanceMatrix.array.slice(0, many.count * 16)]);
    o.children.forEach((c, i) => walk(c, `${path}/${c.name || i}`));
  };
  walk(root, '');
  return out;
};
/** Khớp đầu tiên khác nhau quá 2 mm (hoặc 0,002 rad), '' nếu giống hết. */
const differ = (got: Map<string, number[]>, want: Map<string, number[]>) => {
  for (const [k, w] of want) { const g = got.get(k); if (!g) return `thiếu ${k}`; const i = w.findIndex((x, n) => Math.abs(x - g[n]) > 0.002); if (i >= 0) return `${k} [${i}] ${g[i].toFixed(3)} thay vì ${w[i].toFixed(3)}`; }
  for (const k of got.keys()) if (!want.has(k)) return `thừa ${k}`;
  return '';
};
/** Trọn đời: phim ra mắt, đủ tám chiêu ở cả ba hình thái, hở điểm yếu, rồi gục. */
const LIFE: Parameters<typeof live>[2] = [['intro', INTRO, 0, ''],
  ...([0, 1, 2] as const).flatMap((ph) => [...(ph ? [['shift', 2, ph, '']] : []), ...(['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y'] as const).flatMap((k) => [['warn', 0.6, ph, k], ['active', 0.6, ph, k], ['recover', 0.3, ph, k]]), ['exposed', 0.8, ph, '']] as Parameters<typeof live>[2]),
  ['dead', 6, 2, '']];
const AGAIN: Parameters<typeof live>[2] = [['intro', 2, 0, ''], ['ready', 1, 0, ''], ['warn', 0.8, 0, 'A'], ['active', 0.8, 0, 'A']];

describe('boss dùng lại sau khi rời trận', () => {
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => blank, createElementNS: () => blank }); });
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0.37); });

  it.each(BOSS_IDS)('%s: đã sống trọn đời rồi chết, lấy ra lại thì y như con mới nặn', (kind) => {
    const run = (v: BossView) => { const shots: ReturnType<typeof look>[] = []; let n = 0; live(v, kind, AGAIN, 100, () => { if (n++ % 15 === 0) shots.push(look(v.root)); }); return shots; };
    const fresh = takeBoss(kind);
    fresh.reset();
    const want = run(fresh), used = takeBoss(kind);
    expect(used).not.toBe(fresh);   // con kia chưa trả về kho: phải là con khác
    live(used, kind, LIFE, 5);
    giveBoss(kind, used);
    expect(used.root.parent).toBeNull();
    const again = takeBoss(kind);
    expect(again).toBe(used);
    const got = run(again);
    expect(got.map((shot, i) => differ(shot, want[i])).map((d, i) => d && `khung ${i}: ${d}`).filter(Boolean)).toEqual([]);
  });
});
