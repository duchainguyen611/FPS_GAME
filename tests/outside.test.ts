import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapId } from '../src/world/mapData';
import { HUE_MAP } from '../src/world/hue/layout';
import { bareOutside, buildOutside, hasOutside, outsideSteps } from '../src/world/outside';
import { COAST } from '../src/world/outside/coast';
import { rimDist, type Rim } from '../src/world/outside/common';
import { DELTA } from '../src/world/outside/delta';
import { PADDY } from '../src/world/outside/paddies';

// Cảnh thiên nhiên quanh 4 map đặt bom thay di tích ngoài map (người dùng 2026-12-30): chỉ để nhìn, không lấn chỗ chơi,
// đất và nước trải kín tới chân trời.
const F = HUE_MAP.fill;
const MAPS: [MapId, Rim, number][] = [['hue', [F.minX, F.minZ, F.maxX, F.maxZ], 0], ['ha_noi', PADDY.rim, 0], ['sai_gon', DELTA.rim, 0], ['da_nang', COAST.rim, COAST.street]];

describe('cảnh ngoài 4 map đặt bom', () => {
  for (const [id, rim, street] of MAPS) {
    const meshes = buildOutside(id)!.children as THREE.Mesh[];

    it(`${id}: a handful of draw calls, no shadows, no bullet holes except on the beach palm trunks`, () => {
      expect(meshes.length).toBeLessThanOrEqual(6);
      for (const m of meshes) { expect(m.castShadow || m.receiveShadow).toBe(false); expect(m.userData.noBulletHoles, m.name).toBe(m.name !== 'ngoai-dua-than'); }
    });

    it(`${id}: nothing stands inside the play area (palm fronds may lean over the roofs)`, () => {
      for (const m of meshes) {
        const g = m.geometry, feet = g.getAttribute('aAt') as THREE.BufferAttribute | undefined, p = feet ?? g.getAttribute('position');
        let bad = 0; for (let i = 0; i < p.count; i++) if (rimDist(rim, p.getX(i), p.getZ(i)) < -1.5 && p.getY(i) > street - 0.02 && !(m.name === 'ngoai-dua' && p.getY(i) > street + 9)) bad++;
        expect(bad, m.name).toBe(0);
      }
    });

    it(`${id}: land or water covers every direction from the map edge past 1500 m`, () => {
      const near = new Array(24).fill(1e9), far = new Array(24).fill(0);
      for (const m of meshes) {
        if (m.geometry.getAttribute('aAt') || !/^ngoai-(nui|dong|con|song|bai|bien)$/.test(m.name)) continue;
        const p = m.geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), s = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 24) % 24, d = rimDist(rim, x, z); near[s] = Math.min(near[s], d); far[s] = Math.max(far[s], d); }
      }
      expect(Math.max(...near)).toBeLessThanOrEqual(0.5);
      expect(Math.min(...far)).toBeGreaterThan(1500);
    });
  }

  it('is built once and reused, step by step under the loading screen', () => {
    expect(buildOutside('hue')).toBe(buildOutside('hue'));
    for (const [id] of MAPS) expect(outsideSteps(id).length).toBeGreaterThan(5);
  });

  it('is tagged so the Low graphics level can skip it, with a cheap flat sea only on the seaside map', () => {
    for (const [id] of MAPS) expect(buildOutside(id)!.userData.far, id).toBe(true);
    for (const id of ['hue', 'ha_noi', 'sai_gon', 'sa_pa', 'co_lang'] as MapId[]) expect(bareOutside(id), id).toBeNull();
    const sea = bareOutside('da_nang')!, p = sea.geometry.getAttribute('position');
    expect(sea.userData.bare).toBe(true); expect(sea.visible).toBe(false); expect(sea.geometry.index!.count / 3).toBeLessThan(1000);
    for (let i = 0; i < p.count; i++) { const inside = rimDist(COAST.rim, p.getX(i), p.getZ(i)) < 0; expect(p.getY(i)).toBeLessThan(inside ? 1.8 : COAST.sea); }   // trong phố phải chìm dưới mặt kênh 1,8 m
  });

  it('leaves the other maps alone', () => {
    for (const id of ['co_lang', 'sa_pa', 'khe_vong', 'truong_ban'] as MapId[]) { expect(hasOutside(id)).toBe(false); expect(buildOutside(id)).toBeNull(); expect(outsideSteps(id)).toEqual([]); }
  });
});
