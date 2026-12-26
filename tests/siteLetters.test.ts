import { describe, expect, it } from 'vitest';
import { supportBelow } from '../src/world/collision';
import { buildMapData, inRect, type MapId, type SiteId } from '../src/world/mapData';
import { SITE_LETTER, SITE_PAINT, siteLetterGeometry } from '../src/world/sitePaint';

/**
 * Người dùng 2026-12-13: chữ A, B, C nằm giữa ô viền đỏ của khu đặt bom, ở cả 4 map (Hà Nội, Sài Gòn từng có chữ vẽ
 * sẵn lệch hẳn ra ngoài ô sau lần thu nhỏ khu; Huế không có chữ). Đà Nẵng: bỏ tô đỏ cả tấm khu, kéo khu vào trong.
 */
const MAPS: MapId[] = ['hue', 'ha_noi', 'sai_gon', 'da_nang'];

describe('chữ khu đặt bom', () => {
  for (const id of MAPS) {
    const map = buildMapData(id);
    it(`${id}: mỗi khu có một chữ, nằm trên nền khu, ở giữa ô viền (nền giữa ô là nước thì giữa phần nền đi được)`, () => {
      const pos = siteLetterGeometry(map).getAttribute('position');
      expect(pos.count, id).toBe(map.sites.length * 6);
      map.sites.forEach((s, i) => {
        const r = map.bombsites[s];
        let x = 0, z = 0, y = 0;
        for (let k = i * 6; k < i * 6 + 6; k++) { x += pos.getX(k) / 6; z += pos.getZ(k) / 6; y = pos.getY(k); }
        expect(inRect(r, x, z), `${id} ${s}`).toBe(true);
        // Khu có vật che thấp ở giữa (Huế A) ghi riêng chỗ sơn chữ trước vật che
        const cx = map.letterAt?.[s]?.x ?? (r.minX + r.maxX) / 2, cz = map.letterAt?.[s]?.z ?? (r.minZ + r.maxZ) / 2;
        const base = map.siteCenters[s].y ?? 0;
        const mid = supportBelow(map.boxes, cx, base + SITE_PAINT.reach, cz, 0.05, 4);
        // giữa ô có vật cao đứng (chòi giữa đảo hồ Hà Nội) thì không sơn được ở đó
        const covered = map.boxes.some((b) => cx > b.minX && cx < b.maxX && cz > b.minZ && cz < b.maxZ && b.maxY > mid + 2 && b.minY < mid + 0.5);
        // hồ giữa khu B Hà Nội: chữ ở dải bờ phía bắc (test riêng bên dưới)
        // vật che cao đặt thêm (mapProps) đè lên ô chữ ở tâm, như đống bao gạo khu C Sài Gòn: chữ dời ra chỗ trống gần nhất
        const half = Math.min(r.maxX - r.minX, r.maxZ - r.minZ) * SITE_LETTER.size / 2;
        const propped = (map.props ?? []).some((p) => p.max[1] > mid + 2 && p.max[0] > cx - half && p.min[0] < cx + half && p.max[2] > cz - half && p.min[2] < cz + half);
        if (propped) expect(Math.hypot(x - cx, z - cz), `${id} ${s} chữ vẫn gần tâm ô`).toBeLessThan(half);
        if (mid >= base - 0.2 && !covered && !propped && !(id === 'ha_noi' && s === 'B')) {
          expect(Math.hypot(x - cx, z - cz), `${id} ${s} lệch khỏi tâm ô`).toBeLessThan(0.5);
        }
        const ground = supportBelow(map.boxes, x, base + SITE_PAINT.reach, z, 0.05, 4);
        expect(y - ground, `${id} ${s} chữ nằm trên nền`).toBeGreaterThan(0);
        expect(y - ground, `${id} ${s} chữ nằm trên nền`).toBeLessThan(0.1);
        expect(ground, `${id} ${s} nền khu, không phải đáy nước`).toBeGreaterThan(base - 0.2);
        // cả bốn góc chữ trên nền khu (không thò ra hồ, kênh)
        for (let k = i * 6; k < i * 6 + 6; k++) {
          const gy = supportBelow(map.boxes, pos.getX(k), base + SITE_PAINT.reach, pos.getZ(k), 0.05, 4);
          expect(gy, `${id} ${s} góc chữ (${pos.getX(k).toFixed(1)}, ${pos.getZ(k).toFixed(1)}) trên nước`).toBeGreaterThan(base - 0.2);
        }
      });
    });

    it(`${id}: chữ đọc xuôi (không ngược gương) khi đứng phía +z nhìn về −z`, () => {
      // nhìn về −z thì bên phải là +x: mép trái chữ (u nhỏ) ở phía −x, mép dưới chữ (v = 0) ở phía +z
      const g = siteLetterGeometry(map), pos = g.getAttribute('position'), uv = g.getAttribute('uv');
      map.sites.forEach((s, i) => {
        let minX = Infinity, maxX = -Infinity;
        for (let k = i * 6; k < i * 6 + 6; k++) { minX = Math.min(minX, pos.getX(k)); maxX = Math.max(maxX, pos.getX(k)); }
        const u0 = i / map.sites.length;
        for (let k = i * 6; k < i * 6 + 6; k++) {
          const left = Math.abs(pos.getX(k) - minX) < 1e-4;
          expect(Math.abs(uv.getX(k) - u0) < 1e-6, `${id} ${s} đỉnh ${k}: mép trái chữ phải ở phía −x`).toBe(left);
        }
        // mặt chữ hướng lên
        for (let k = i * 6; k < i * 6 + 6; k += 3) {
          const ax = pos.getX(k + 1) - pos.getX(k), az = pos.getZ(k + 1) - pos.getZ(k), bx = pos.getX(k + 2) - pos.getX(k), bz = pos.getZ(k + 2) - pos.getZ(k);
          expect(az * bx - ax * bz, `${id} ${s} mặt chữ hướng lên`).toBeGreaterThan(0);
        }
      });
    });
  }

  it('hà nội: chữ B sơn trên dải bờ phía bắc hồ (người dùng 2026-12-13: "kéo vùng đặt bom lên trên nữa và vẽ chữ B trên đó")', () => {
    const map = buildMapData('ha_noi'), pos = siteLetterGeometry(map).getAttribute('position');
    const i = map.sites.indexOf('B');
    for (let k = i * 6; k < i * 6 + 6; k++) expect(pos.getZ(k), 'chữ B ở bắc mép hồ (z −8)').toBeLessThan(-8);
    expect(map.bombsites.B.minZ).toBeLessThanOrEqual(-15.5);
  });

  it('đà nẵng: hai khu kéo vào phía giữa map (so với tấm lát khu trong mô hình)', () => {
    const map = buildMapData('da_nang');
    const mid = (s: SiteId) => (map.bombsites[s].minX + map.bombsites[s].maxX) / 2;
    // tấm lát khu trong mô hình: A x 42…60 (tâm 51), B x −60…−44 (tâm −52)
    expect(mid('A')).toBeLessThanOrEqual(51 - 2);
    expect(mid('B')).toBeGreaterThanOrEqual(-52 + 2);
  });

  it('đà nẵng: không còn tấm tô đỏ khu bom (plant_zone) trong hình map', async () => {
    // tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
    const fs = 'node:fs';
    const { readFileSync } = await import(/* @vite-ignore */ fs);
    const b = readFileSync('public/assets/map/map_da_nang.glb');
    const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    const used = new Set<number>();
    for (const m of j.meshes) for (const p of m.primitives) used.add(p.material);
    const names = [...used].map((i) => j.materials[i]?.name);
    expect(names).not.toContain('plant_zone');
  });
});
