import * as THREE from 'three';
import type { MapData } from '../mapData';
import { inFill } from './houseRows';

/** Chân tường từ đáy kênh lên ngang nền nhà (m), nhô ra mặt nước một chút để không trùng mặt tường nhà. */
const FOOT = { low: -0.72, top: 0.02, out: 0.015, color: 0x8c8474 };

/** Cạnh nước giáp thẳng nhà [x0, z0, x1, z1, nx, nz]: (nx, nz) chỉ ra phía nước. Ô nhà kéo thêm vào sân đã có bờ kè riêng nên bỏ qua. */
export function quayEdges(map: Pick<MapData, 'id' | 'grid' | 'origin' | 'size'>): [number, number, number, number, number, number][] {
  const g = map.grid, cell = map.size / g.length, at = (i: number) => map.origin + i * cell, out: [number, number, number, number, number, number][] = [];
  const wall = (r: number, c: number) => (g[r]?.[c] ?? '#') === '#' && !inFill(map.id, at(c) + cell / 2, at(r) + cell / 2);
  for (let r = 0; r < g.length; r++) for (let c = 0; c < g.length; c++) {
    if (g[r][c] !== 'w') continue;
    const [x0, z0, x1, z1] = [at(c), at(r), at(c + 1), at(r + 1)];
    if (wall(r - 1, c)) out.push([x0, z0, x1, z0, 0, 1]);
    if (wall(r + 1, c)) out.push([x1, z1, x0, z1, 0, -1]);
    if (wall(r, c - 1)) out.push([x0, z1, x0, z0, 1, 0]);
    if (wall(r, c + 1)) out.push([x1, z0, x1, z1, -1, 0]);
  }
  return out;
}

/** Dải đá bịt khe giữa mặt nước và chân nhà dọc kênh Thành Phố (không có thì nhìn lọt ra ngoài map, thành vệt trắng). Chỉ là hình: thân nhà đã chặn người. */
export function buildQuayFoot(map: MapData): THREE.Mesh | null {
  const pos: number[] = [], nor: number[] = [], { low, top, out } = FOOT;
  for (const [x0, z0, x1, z1, nx, nz] of quayEdges(map)) {
    const [ax, az, bx, bz] = [x0 + nx * out, z0 + nz * out, x1 + nx * out, z1 + nz * out];
    pos.push(ax, low, az, bx, low, bz, bx, top, bz, ax, low, az, bx, top, bz, ax, top, az);
    for (let i = 0; i < 6; i++) nor.push(nx, 0, nz);
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: FOOT.color, side: THREE.DoubleSide }));
  m.name = 'chan_tuong_kenh'; m.receiveShadow = true;
  return m;
}
