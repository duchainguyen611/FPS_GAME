import { describe, expect, it } from 'vitest';
import { suppressorOf, WEAPONS, type WeaponId } from '../src/game/weapons';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
type Bytes = { readUInt32LE(at: number): number; subarray(from: number, to: number): { toString(e: string): string } };
const { existsSync, readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { existsSync: (p: string) => boolean; readFileSync: (p: string) => Bytes };

/** Khẩu có mảng 'glass' mà không phải kính để nhòm: ống điện sáng của Lươn Điện; mặt kính P90 chìm trong khối đặc, nhìn từ đâu cũng không thấy. */
const GLASS_NOT_SIGHT = new Set<WeaponId>(['m240_tesla', 'p90']);

/** Mọi bản mô hình của một khẩu (gốc, v2, v3) có kính ngắm trên thân hay không. */
function sightsOnModels(id: WeaponId): boolean[] {
  return ['', '_v2', '_v3'].map((v) => `public/assets/weapons/${id}${v}.glb`).filter(existsSync).map((file) => {
    const raw = readFileSync(file), json = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString('utf8')) as { materials?: { name?: string }[] };
    return !GLASS_NOT_SIGHT.has(id) && !!json.materials?.some((m) => m.name === 'glass');
  });
}

describe('nhòm được đúng khi trên súng có kính', () => {
  const guns = (Object.keys(WEAPONS) as WeaponId[]).filter((id) => ['primary', 'secondary'].includes(WEAPONS[id].slot));
  it.each(guns)('%s', (id) => {
    const seen = sightsOnModels(id);
    expect(seen.length).toBeGreaterThan(0);
    for (const sight of seen) expect(!!WEAPONS[id].scope).toBe(sight);
  });
  it('súng tháo được giảm thanh hoặc bắn loạt 3 viên thì không nhòm', () => {
    const special = guns.filter((id) => WEAPONS[id].burst || suppressorOf(id));
    expect(special.length).toBeGreaterThan(0);
    expect(special.filter((id) => WEAPONS[id].scope)).toEqual([]);
  });
});
