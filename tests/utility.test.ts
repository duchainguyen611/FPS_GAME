import { describe, expect, it } from 'vitest';
import { solveThrow } from '../src/ai/utility';
import { simulateGrenade } from '../src/game/grenades';
import { buildMapData } from '../src/world/mapData';

const map = buildMapData();
const eyeAt = (p: { x: number; z: number }) => ({ x: p.x, y: 1.65, z: p.z });

describe('bot tính đường ném lựu', () => {
  it('ném khói qua chỗ trống rơi đúng chỗ', () => {
    const eye = { x: -9, y: 1.65, z: 22 };
    const target = { x: -9, y: 0, z: 10 }; // khoảng trống trước mặt (Huế: Đường giữa, giữa hai thùng gỗ)
    const s = solveThrow(map.boxes, eye, target, 'luuKhoi');
    expect(s).not.toBeNull();
    expect(s!.err).toBeLessThan(1.5);
  });

  it('mô phỏng khớp với kết quả trả về', () => {
    const eye = { x: -9, y: 1.65, z: 22 };
    const s = solveThrow(map.boxes, eye, { x: -12, y: 0, z: 6 }, 'luuNo')!;
    expect(s).not.toBeNull();
    const cp = Math.cos(s.pitch);
    const d = { x: -Math.sin(s.yaw) * cp, y: Math.sin(s.pitch), z: -Math.cos(s.yaw) * cp };
    const v = 4 + 15 * s.strength;
    const r = simulateGrenade('luuNo', { x: eye.x + d.x * 0.35, y: eye.y + d.y * 0.35, z: eye.z + d.z * 0.35 }, { x: d.x * v, y: d.y * v, z: d.z * v }, map.boxes)!;
    expect(Math.hypot(r.pos.x - s.land.x, r.pos.z - s.land.z)).toBeLessThan(0.01);
  });

  it('từ mỗi điểm tập kết, ít nhất 2 quả lựu của khu đó ném được', () => {
    const report: string[] = [];
    for (const site of ['A', 'B'] as const) {
      for (const route of map.routes[site]) {
        const st = route[route.length - 1];
        let ok = 0;
        for (const u of map.utility[site]) {
          const s = solveThrow(map.boxes, eyeAt(st), { x: u.at.x, y: u.y, z: u.at.z }, u.type);
          if (s) ok++;
          report.push(`${site} (${st.x.toFixed(0)},${st.z.toFixed(0)}) ${u.name}: ${s ? s.err.toFixed(2) : '—'}`);
        }
        expect(ok, report.join('\n')).toBeGreaterThanOrEqual(2);
      }
    }
    console.log(report.join('\n'));
  });
});
