import * as THREE from 'three';
import { HUE_MAP } from '../hue/layout';
import type { MapId } from '../mapData';
import { buildCoast, flatSea } from './coast';
import { reliefMap } from './common';
import { buildDelta } from './delta';
import { leafSteps, type SheetId } from './leaves';
import { buildMountains } from './mountains';
import { buildPaddies } from './paddies';

/**
 * Cảnh thiên nhiên bao quanh 4 map đặt bom (người dùng 2026-12-30: bỏ di tích ngoài map, mỗi map một cảnh thống nhất):
 * Cung Đình toàn núi, Ngõ Nhỏ đồng lúa và luỹ tre, Thành Phố sông nước dừa nước, Phố Biển bốn bề là biển.
 */
const F = HUE_MAP.fill;
const BUILD: Record<SheetId, () => THREE.Object3D[]> = {
  hue: () => buildMountains({ map: 'hue', rim: [F.minX, F.minZ, F.maxX, F.maxZ] }),
  ha_noi: buildPaddies, sai_gon: buildDelta, da_nang: buildCoast,
};
export const hasOutside = (id: MapId): id is SheetId => id in BUILD;

const made = new Map<SheetId, THREE.Group>();
/** Cảnh ngoài của map (dựng một lần, dùng lại); map khác: null. */
export function buildOutside(id: MapId): THREE.Group | null {
  if (!hasOutside(id)) return null;
  let g = made.get(id);
  if (!g) { g = new THREE.Group(); g.name = 'canh-ngoai'; g.userData.far = true; g.add(...BUILD[id]()); made.set(id, g); }
  return g;
}
/** Nền thay cảnh ngoài ở mức đồ họa Thấp: chỉ Phố Biển cần (nhìn thẳng ra biển); map khác có tường và mái che hết, chỉ thấy trời. */
export const bareOutside = (id: MapId): THREE.Mesh | null => (id === 'da_nang' ? flatSea() : null);
/** Việc làm sẵn dưới màn hình chờ, mỗi bước một ảnh, bước cuối dựng hình. */
export const outsideSteps = (id: MapId): readonly (() => unknown)[] => (hasOutside(id) ? [reliefMap, ...leafSteps(id), () => buildOutside(id)] : []);
