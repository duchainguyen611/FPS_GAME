import { describe, expect, it } from 'vitest';
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { ShellEjector } from '../src/game/shellEject';
import { WEAPONS } from '../src/game/weapons';

const shown = (s: ShellEjector) => {
  let n = 0;
  const m = new Matrix4();
  for (const mesh of s.group.children as InstancedMesh[]) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 1e-6) n++; }
  return n;
};

describe('vỏ đạn trên tay', () => {
  it('dọn là mất hết ngay (chết, hoá quái vật), không vỏ nào đứng lại giữa màn hình, bắn tiếp vẫn văng', () => {
    const s = new ShellEjector();
    for (const id of ['ak47', 'nova'] as const) s.ejectAt(WEAPONS[id], new Vector3());
    s.update(0.05);
    expect(shown(s)).toBe(2);
    s.clear();
    expect(shown(s)).toBe(0);
    s.update(0.05);
    expect(shown(s)).toBe(0);
    s.ejectAt(WEAPONS.ak47, new Vector3());
    s.update(0.05);
    expect(shown(s)).toBe(1);
  });
});
