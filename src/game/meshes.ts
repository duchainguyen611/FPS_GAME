import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WeaponId } from './weapons';

/** [màu, rộng, cao, sâu, x, y, z] */
export type Part = [number, number, number, number, number, number, number];

export const SHARED_VC = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Gộp nhiều khối màu thành 1 mesh (màu theo đỉnh) → 1 lệnh vẽ. */
export function merged(parts: Part[], material: THREE.Material = SHARED_VC): THREE.Mesh {
  const col = new THREE.Color();
  const geos = parts.map(([color, sx, sy, sz, x, y, z]) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed();
    g.translate(x, y, z);
    col.set(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  });
  const m = new THREE.Mesh(mergeGeometries(geos)!, material);
  m.castShadow = true;
  return m;
}

const METAL = 0x2b2b2b, DARK = 0x1c1d20, WOOD = 0x6b4426, OLIVE = 0x4f5a34;

export const GRENADE_COLOR: Record<string, number> = { luuNo: 0x4c5a2a, luuKhoi: 0x8d9299, luuChop: 0xd8dde3, luuChay: 0x7a4a1f };

/** Hình súng góc nhìn thứ ba / nằm dưới đất. Nòng hướng về -Z, gốc ở tay cầm. */
export function weaponParts(id: WeaponId): Part[] {
  switch (id) {
    case 'daiBang': return [[METAL, 0.07, 0.11, 0.62, 0, 0, -0.12], [WOOD, 0.075, 0.08, 0.22, 0, 0, -0.34], [WOOD, 0.06, 0.1, 0.22, 0, -0.02, 0.27], [METAL, 0.05, 0.16, 0.07, 0, -0.12, -0.14], [METAL, 0.03, 0.03, 0.22, 0, 0.02, -0.52]];
    case 'kimUng': return [[DARK, 0.07, 0.11, 0.6, 0, 0, -0.1], [DARK, 0.06, 0.09, 0.2, 0, -0.01, 0.28], [DARK, 0.05, 0.16, 0.07, 0, -0.12, -0.12], [METAL, 0.03, 0.03, 0.26, 0, 0.02, -0.52], [DARK, 0.03, 0.05, 0.14, 0, 0.08, -0.05]];
    case 'chimSe': return [[DARK, 0.06, 0.1, 0.36, 0, 0, -0.06], [DARK, 0.04, 0.18, 0.05, 0, -0.12, -0.08], [METAL, 0.03, 0.03, 0.12, 0, 0.01, -0.3], [DARK, 0.03, 0.05, 0.16, 0, 0, 0.18]];
    case 'buaTa': return [[METAL, 0.07, 0.09, 0.5, 0, 0, -0.18], [WOOD, 0.08, 0.08, 0.2, 0, -0.04, -0.3], [WOOD, 0.06, 0.12, 0.26, 0, -0.03, 0.26], [METAL, 0.04, 0.04, 0.3, 0, -0.05, -0.42]];
    case 'dieuHau': return [[OLIVE, 0.08, 0.11, 0.62, 0, 0, -0.08], [METAL, 0.035, 0.035, 0.42, 0, 0.02, -0.6], [DARK, 0.06, 0.06, 0.3, 0, 0.1, -0.08], [OLIVE, 0.07, 0.14, 0.24, 0, -0.03, 0.32], [DARK, 0.045, 0.12, 0.06, 0, -0.1, -0.06]];
    case 'hoMang': return [[0x9a9ea4, 0.07, 0.11, 0.3, 0, 0.02, -0.1], [DARK, 0.05, 0.13, 0.07, 0, -0.08, 0.02]];
    case 'ongVoVe': return [[METAL, 0.06, 0.1, 0.24, 0, 0.02, -0.08], [DARK, 0.05, 0.12, 0.06, 0, -0.07, 0.02]];
    case 'sonCa': return [[METAL, 0.06, 0.1, 0.24, 0, 0.02, -0.08], [DARK, 0.05, 0.12, 0.06, 0, -0.07, 0.02], [DARK, 0.045, 0.045, 0.16, 0, 0.04, -0.28]];
    case 'dao': return [[0xb8bcc2, 0.02, 0.05, 0.28, 0, 0.02, -0.1], [DARK, 0.03, 0.04, 0.1, 0, 0, 0.06]];
    case 'bom': return bombParts();
    default: {
      const c = GRENADE_COLOR[id] ?? OLIVE;
      return [[c, 0.09, 0.12, 0.09, 0, 0, 0], [0x999999, 0.05, 0.04, 0.05, 0, 0.08, 0]];
    }
  }
}

/** Quả bom: khối thuốc nổ + bàn phím + đồng hồ. */
export function bombParts(): Part[] {
  return [
    [0xb08a52, 0.34, 0.12, 0.22, 0, 0.06, 0],
    [0x3a3a3a, 0.18, 0.04, 0.14, -0.04, 0.14, 0],
    [0x1a1a1a, 0.08, 0.03, 0.05, 0.1, 0.14, -0.04],
    [0xc23b2e, 0.36, 0.02, 0.03, 0, 0.1, 0.08],
    [0xc23b2e, 0.36, 0.02, 0.03, 0, 0.1, -0.08],
  ];
}
