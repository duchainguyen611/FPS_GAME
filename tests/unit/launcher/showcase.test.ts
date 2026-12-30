import { describe, expect, it } from 'vitest';
import { firstShow, LAUNCHER_MAPS, playerNotes, SHOWS, Speed, timeLeft } from '../../../src/app/showcase';
import { buildMapData, MAPS } from '../../../src/world/mapData';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
const { existsSync } = (await import(nodeFs)) as { existsSync(p: string): boolean };

describe('launcher', () => {
  it('tên bản đồ và số khu đặt lõi khớp với game', () => {
    expect(LAUNCHER_MAPS.map(([id, name]) => [id, name])).toEqual(MAPS.map((m) => [m.id, m.name]));
    for (const [id, , sites] of LAUNCHER_MAPS) expect(buildMapData(id).sites.length, id).toBe(sites);
  });
  it('thẻ nào cũng có ảnh nền nhẹ và ảnh sảnh', () => {
    for (const s of SHOWS) for (const f of [`public/assets/lobby/${s.id}.webp`, `public/app/art/${s.id}.webp`]) expect(existsSync(f), f).toBe(true);
  });
  it('ghi chú bản mới: bỏ nhãn, bỏ việc người chơi không thấy, không quá số dòng', () => {
    expect(playerNotes(['feat: vượt ải có boss mới', 'docs: sửa tài liệu', 'fix(map): Phố Biển hết nháy', 'Merge branch x', 'chore: dọn'])).toEqual(['Vượt ải có boss mới', 'Phố Biển hết nháy']);
    expect(playerNotes(Array.from({ length: 9 }, (_, i) => `feat: a${i}`), 3)).toHaveLength(3);
    expect(playerNotes(undefined)).toEqual([]);
  });
  it('tốc độ tải tính trên vài giây gần nhất', () => {
    const v = new Speed();
    expect(v.add(0, 0)).toBeNull();
    expect(v.add(0.5, 100)).toBeNull();   // chưa đủ một giây thì chưa báo
    expect(v.add(2, 400)).toBeCloseTo(200, 5);
    for (let t = 3; t <= 20; t++) v.add(t, 400 + (t - 2) * 1000);
    expect(v.add(21, 19400)).toBeCloseTo(1000, 5);   // đoạn chậm lúc đầu không còn kéo số xuống
  });
  it('mở launcher: hiện lại thứ chơi lần trước', () => {
    const id = (last: string | null, map?: string) => SHOWS[firstShow(last, map)].id;
    expect(id(null)).toBe('hue');
    expect(id('infection', 'da_nang')).toBe('infection');
    expect(id('hue', 'da_nang')).toBe('da_nang');   // vào sảnh đổi bản đồ rồi thì theo sảnh
    expect(id(null, 'sai_gon')).toBe('sai_gon');
    expect(id('khong-co', 'khong-co')).toBe('hue');
  });
  it('thời gian còn lại', () => { expect([timeLeft(0.2), timeLeft(39.1), timeLeft(61)]).toEqual(['còn 1 giây', 'còn 40 giây', 'còn 2 phút']); });
});
