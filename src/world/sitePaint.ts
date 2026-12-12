import * as THREE from 'three';
import { supportBelow } from './collision';
import type { MapData } from './mapData';

/** Vạch sơn đỏ quanh khu đặt bom: bề rộng vạch, bước lấy mẫu độ cao nền, màu. */
export const SITE_PAINT = { width: 0.3, step: 0.5, lift: 0.025, color: 0xb02a1e, reach: 0.35 };

/**
 * Viền sơn đỏ trên nền quanh hình chữ nhật đặt bom của từng khu (`map.bombsites`), dùng chung cho cả 3 bản đồ.
 * Vạch đi theo độ cao nền thật: mỗi đoạn ngắn lấy mặt đỡ cao nhất không quá `reach` trên nền khu (bậc thềm thấp,
 * mép đá vẫn có vạch; thùng, sạp cao hơn thì vạch nằm dưới chân, bị đồ che như sơn thật). Chỗ không có nền
 * (nước, hố) thì bỏ trống.
 */
export function buildSitePaint(map: MapData): THREE.Mesh {
  const P = SITE_PAINT, pos: number[] = [];
  const quad = (x0: number, z0: number, x1: number, z1: number, y: number) =>
    pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
  for (const s of map.sites) {
    const r = map.bombsites[s], base = map.siteCenters[s].y ?? 0, h = P.width / 2;
    const ground = (x: number, z: number) => supportBelow(map.boxes, x, base + P.reach, z, 0.05, 4);
    // Bốn cạnh, mỗi cạnh chia đoạn `step`; vạch nằm phía trong mép hình chữ nhật
    const edges: [number, number, number, number][] = [
      [r.minX, r.minZ, r.maxX, r.minZ], [r.maxX, r.minZ, r.maxX, r.maxZ],
      [r.maxX, r.maxZ, r.minX, r.maxZ], [r.minX, r.maxZ, r.minX, r.minZ],
    ];
    for (const [ax, az, bx, bz] of edges) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / P.step));
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      // pháp tuyến hướng vào trong hình chữ nhật (các cạnh đi theo chiều kim đồng hồ nhìn từ trên)
      const nx = -uz, nz = ux;
      for (let k = 0; k < n; k++) {
        const t0 = (k / n) * L, t1 = ((k + 1) / n) * L;
        const mx = ax + ux * (t0 + t1) / 2 + nx * h, mz = az + uz * (t0 + t1) / 2 + nz * h;
        const y = ground(mx, mz);
        if (!Number.isFinite(y)) continue;
        const p0x = ax + ux * t0, p0z = az + uz * t0, p1x = ax + ux * t1 + nx * P.width, p1z = az + uz * t1 + nz * P.width;
        quad(Math.min(p0x, p1x), Math.min(p0z, p1z), Math.max(p0x, p1x), Math.max(p0z, p1z), y + P.lift);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: P.color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.name = 'site-paint';
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'site-paint';
  mesh.receiveShadow = true;
  return mesh;
}
