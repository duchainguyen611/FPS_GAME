import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { weaponModel } from './assets';
import type { WeaponId } from './weapons';

/** [màu, rộng, cao, sâu, x, y, z] */
export type Part = [number, number, number, number, number, number, number];

/** Súng, bom, đồ dưới đất: PBR bán kim loại (thép xám có ánh phản chiếu môi trường). */
export const SHARED_VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });

/** Mô hình vũ khí để đặt trong cảnh (rơi dưới đất, lựu đang bay, bom): .glb nếu có, không thì dựng bằng khối. */
export function weaponObject(id: WeaponId): THREE.Object3D {
  return weaponModel(id) ?? merged(weaponParts(id));
}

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
const TAN = 0x8a7a5a, SAND = 0xb59a6a, GREY = 0x6c7076, STEEL = 0x9a9ea4, GREEN = 0x3d4a3a;

/** Hình dáng tham số cho các súng dựng tự động (không cần vẽ tay từng khẩu). */
export interface GunLook {
  body: number;          // màu thân
  furn?: number;         // màu báng / tay cầm
  len: number;           // chiều dài thân (m)
  barrel: number;        // chiều dài nòng lộ ra
  thick?: number;        // độ dày thân
  /** belt: hộp đạn dây treo bên hông, dây đạn đồng chạy vào thân. */
  mag?: 'box' | 'curved' | 'long' | 'drum' | 'top' | 'tube' | 'belt' | 'none';
  stock?: boolean;
  scope?: boolean;
  supp?: boolean;
  bipod?: boolean;
  shroud?: boolean;      // ống tản nhiệt có lỗ bọc quanh nòng
  handle?: boolean;      // quai xách trên thân
}

const MP5SD_LOOK: GunLook = { body: METAL, len: 0.42, barrel: 0 };

export const GUN_LOOK: Partial<Record<WeaponId, GunLook>> = {
  m4a1s: { body: DARK, furn: DARK, len: 0.6, barrel: 0.2, mag: 'box', stock: true, supp: true },
  ump45: { body: DARK, furn: DARK, len: 0.4, barrel: 0.08, mag: 'box', stock: true },
  p2000: { body: METAL, furn: DARK, len: 0.22, barrel: 0, mag: 'none' },
  tec9: { body: METAL, furn: DARK, len: 0.28, barrel: 0.04, mag: 'long' },
  r8: { body: GREY, furn: WOOD, len: 0.28, barrel: 0.06, mag: 'none' },
  galil: { body: METAL, furn: TAN, len: 0.58, barrel: 0.2, mag: 'curved', stock: true },
  famas: { body: GREY, furn: DARK, len: 0.5, barrel: 0.2, mag: 'box', stock: true },
  sg553: { body: SAND, furn: SAND, len: 0.6, barrel: 0.22, mag: 'curved', stock: true, scope: true },
  aug: { body: DARK, furn: GREY, len: 0.6, barrel: 0.24, mag: 'box', stock: true, scope: true },
  mp9: { body: DARK, furn: DARK, len: 0.32, barrel: 0.1, mag: 'long', stock: true },
  mac10: { body: METAL, furn: DARK, len: 0.26, barrel: 0.08, mag: 'long' },
  bizon: { body: METAL, furn: WOOD, len: 0.42, barrel: 0.12, mag: 'tube', stock: true },
  mp5sd: MP5SD_LOOK,
  p90: { body: GREEN, furn: DARK, len: 0.46, barrel: 0.06, thick: 0.13, mag: 'top' },
  sawedoff: { body: METAL, furn: WOOD, len: 0.46, barrel: 0.32, mag: 'tube', stock: true },
  mag7: { body: DARK, furn: DARK, len: 0.44, barrel: 0.3, mag: 'tube', stock: true },
  xm1014: { body: GREY, furn: DARK, len: 0.5, barrel: 0.3, mag: 'tube', stock: true },
  m249: { body: METAL, furn: DARK, len: 0.66, barrel: 0.3, thick: 0.13, mag: 'drum', stock: true, bipod: true },
  negev: { body: OLIVE, furn: DARK, len: 0.62, barrel: 0.28, thick: 0.12, mag: 'drum', stock: true, bipod: true },
  ssg08: { body: GREY, furn: DARK, len: 0.6, barrel: 0.34, mag: 'box', stock: true, scope: true },
  g3sg1: { body: TAN, furn: DARK, len: 0.66, barrel: 0.36, mag: 'box', stock: true, scope: true },
  scar20: { body: DARK, furn: GREY, len: 0.66, barrel: 0.36, mag: 'box', stock: true, scope: true },
  barrett: { body: GREY, furn: DARK, len: 0.7, barrel: 0.5, mag: 'box', stock: true, scope: true, bipod: true },
  m200: { body: METAL, furn: DARK, len: 0.66, barrel: 0.46, mag: 'box', stock: true, scope: true },
  kar98k: { body: METAL, furn: WOOD, len: 0.6, barrel: 0.4, mag: 'none', stock: true, scope: true },
  vsk94: { body: SAND, furn: DARK, len: 0.46, barrel: 0.24, mag: 'box', stock: true, scope: true, supp: true },
  scar_l: { body: SAND, furn: DARK, len: 0.56, barrel: 0.2, mag: 'box', stock: true },
  scar_h: { body: DARK, furn: DARK, len: 0.58, barrel: 0.24, mag: 'box', stock: true },
  xm8: { body: GREY, furn: DARK, len: 0.56, barrel: 0.18, mag: 'curved', stock: true, scope: true },
  ktr08: { body: METAL, furn: DARK, len: 0.56, barrel: 0.2, mag: 'curved', stock: true },
  ar70: { body: STEEL, furn: DARK, len: 0.58, barrel: 0.24, mag: 'curved', stock: true },
  kriss: { body: SAND, furn: DARK, len: 0.36, barrel: 0.1, thick: 0.13, mag: 'long', stock: true },
  kriss_mk5: { body: SAND, furn: DARK, len: 0.38, barrel: 0.12, thick: 0.13, mag: 'long', stock: true },
  kriss_dual: { body: SAND, furn: DARK, len: 0.34, barrel: 0.06, thick: 0.13, mag: 'long' },
  thompson: { body: METAL, furn: WOOD, len: 0.46, barrel: 0.22, mag: 'drum', stock: true },
  gatling: { body: GREEN, furn: DARK, len: 0.5, barrel: 0.5, thick: 0.15, mag: 'drum' },
  m240b: { body: METAL, furn: DARK, len: 0.7, barrel: 0.34, thick: 0.12, mag: 'belt', stock: true, bipod: true },
  m240_tesla: { body: METAL, furn: DARK, len: 0.7, barrel: 0.34, thick: 0.12, mag: 'belt', stock: true, bipod: true },
  rpk: { body: METAL, furn: WOOD, len: 0.58, barrel: 0.36, mag: 'drum', stock: true, bipod: true },
  forge_crossbow: { body: WOOD, furn: WOOD, len: 0.6, barrel: 0.1, mag: 'box', stock: true },
  forge_cannon: { body: DARK, furn: WOOD, len: 0.56, barrel: 0.26, thick: 0.13, mag: 'drum', stock: true, handle: true },
  forge_flame: { body: DARK, furn: DARK, len: 0.62, barrel: 0.2, thick: 0.14, mag: 'drum', stock: true, handle: true },
  forge_drum: { body: GREEN, furn: DARK, len: 0.56, barrel: 0.26, mag: 'drum', stock: true },
  forge_ray: { body: DARK, furn: DARK, len: 0.52, barrel: 0.5, mag: 'box', stock: true },
  p250: { body: METAL, furn: DARK, len: 0.24, barrel: 0, mag: 'none' },
  cz75: { body: GREY, furn: DARK, len: 0.24, barrel: 0.03, mag: 'none' },
  dual_berettas: { body: STEEL, furn: DARK, len: 0.25, barrel: 0, mag: 'none' },
  five_seven: { body: DARK, furn: SAND, len: 0.25, barrel: 0, mag: 'none' },
};

/** Dựng các khối của súng từ GunLook. Trả về các khối và vị trí đầu nòng (z). */
export function lookParts(L: GunLook): { parts: Part[]; muzzleZ: number } {
  if (L === MP5SD_LOOK) {
    const metal = 0x8a7ac8, polymer = 0x6a5a9a, magazine = 0x3e3460;
    const parts: Part[] = [
      [metal, 0.046, 0.066, 0.29, 0, 0.003, -0.071],
      [metal, 0.038, 0.035, 0.29, 0, 0.031, -0.097],
      [polymer, 0.050, 0.042, 0.16, 0, -0.017, -0.20],
      [metal, 0.023, 0.023, 0.09, 0, 0.02, -0.317],
      [polymer, 0.037, 0.095, 0.058, 0, -0.075, 0.043],
      [polymer, 0.014, 0.009, 0.065, 0, -0.073, -0.012],
      [magazine, 0.020, 0.070, 0.036, 0, -0.055, -0.102],
      [magazine, 0.020, 0.067, 0.036, 0, -0.111, -0.116],
      [magazine, 0.020, 0.053, 0.036, 0, -0.164, -0.137],
      [metal, 0.042, 0.024, 0.085, 0, 0.008, 0.085],
      [polymer, 0.047, 0.099, 0.024, 0, -0.023, 0.117],
      [metal, 0.030, 0.020, 0.030, 0, 0.058, 0.032],
      [metal, 0.033, 0.009, 0.012, 0, 0.081, -0.286],
      [metal, 0.007, 0.030, 0.012, -0.014, 0.065, -0.286],
      [metal, 0.007, 0.030, 0.012, 0.014, 0.065, -0.286],
    ];
    return { parts, muzzleZ: -0.362 };
  }
  const furn = L.furn ?? DARK, t = L.thick ?? (L.len < 0.3 ? 0.1 : 0.11);
  const back = L.len < 0.3 ? 0.04 : 0.15;
  const front = back - L.len;
  const parts: Part[] = [[L.body, L.len < 0.3 ? 0.06 : 0.07, t, L.len, 0, 0.02 - (L.len < 0.3 ? 0 : 0.02), back - L.len / 2]];
  let end = front;
  if (L.barrel > 0) { parts.push([METAL, 0.03, 0.03, L.barrel, 0, 0.02, front - L.barrel / 2]); end = front - L.barrel; }
  if (L.supp) { parts.push([DARK, 0.045, 0.045, 0.18, 0, 0.02, end - 0.09]); end -= 0.18; }
  const mz = back - Math.min(0.3, L.len * 0.45);
  switch (L.mag) {
    case 'box': parts.push([DARK, 0.05, 0.12, 0.07, 0, -0.1, mz]); break;
    case 'curved': parts.push([furn === WOOD ? METAL : DARK, 0.05, 0.16, 0.07, 0, -0.12, mz - 0.02]); break;
    case 'long': parts.push([DARK, 0.04, 0.2, 0.05, 0, -0.12, back - 0.06]); break;
    case 'drum': parts.push([DARK, 0.1, 0.14, 0.14, 0, -0.13, mz]); break;
    case 'top': parts.push([0x3b3b3b, 0.06, 0.04, L.len * 0.7, 0, 0.09, back - L.len * 0.45]); break;
    case 'tube': parts.push([METAL, 0.035, 0.035, L.len * 0.7 + L.barrel * 0.6, 0, -0.05, front + L.len * 0.25 - L.barrel * 0.3]); break;
    case 'belt':
      parts.push([OLIVE, 0.09, 0.13, 0.15, -0.06, -0.09, mz]);           // hộp đạn
      parts.push([0x2f3522, 0.092, 0.02, 0.152, -0.06, -0.025, mz]);     // nắp hộp
      parts.push([0xb08a3e, 0.02, 0.025, 0.09, -0.03, -0.02, mz]);       // dây đạn đồng
      parts.push([0xb08a3e, 0.03, 0.02, 0.03, -0.012, 0.0, mz]);
      break;
    default: break;
  }
  // Tay cầm, ốp tay (súng dài), báng
  parts.push([furn, 0.045, 0.13, 0.06, 0, -0.09, back - 0.04]);
  if (L.len >= 0.3) parts.push([furn, 0.075, 0.08, Math.min(0.24, L.len * 0.4), 0, -0.01, front + Math.min(0.14, L.len * 0.25)]);
  if (L.stock) parts.push([furn, 0.06, 0.11, 0.24, 0, -0.03, back + 0.12]);
  if (L.scope) {
    parts.push([DARK, 0.055, 0.055, 0.28, 0, 0.11, back - L.len * 0.4]);
    parts.push([DARK, 0.07, 0.07, 0.04, 0, 0.11, back - L.len * 0.4 - 0.15]);
  }
  if (L.bipod) parts.push([METAL, 0.08, 0.02, 0.03, 0, -0.06, front + 0.05]);
  if (L.shroud && L.barrel > 0) {
    const sl = L.barrel * 0.85;
    parts.push([DARK, 0.058, 0.058, sl, 0, 0.02, front - sl / 2]);
    for (let i = 0; i < 5; i++) parts.push([0x0a0a0a, 0.06, 0.014, 0.026, 0, 0.02, front - 0.035 - i * sl * 0.19]);
  }
  if (L.handle) {
    const top0 = 0.02 + (L.thick ?? 0.11) / 2 - 0.02;
    parts.push([DARK, 0.014, 0.045, 0.016, 0, top0 + 0.025, back - L.len * 0.28]);
    parts.push([DARK, 0.014, 0.045, 0.016, 0, top0 + 0.025, back - L.len * 0.56]);
    parts.push([DARK, 0.022, 0.016, L.len * 0.3, 0, top0 + 0.05, back - L.len * 0.42]);
  }
  // Chi tiết nhỏ: vòng cò, cò, khe đẩy vỏ, tay kéo khóa nòng, thước ngắm, ray, đầu nòng
  const top = 0.02 + t / 2 - (L.len < 0.3 ? 0 : 0.02);
  parts.push([DARK, 0.012, 0.012, 0.075, 0, -0.075, back - 0.115]);
  parts.push([DARK, 0.012, 0.04, 0.012, 0, -0.055, back - 0.15]);
  parts.push([METAL, 0.008, 0.03, 0.012, 0, -0.05, back - 0.1]);
  parts.push([0x0c0c0c, 0.072, 0.028, 0.07, 0.003, top - 0.03, back - Math.min(0.18, L.len * 0.35)]);
  if (L.len >= 0.3) {
    parts.push([METAL, 0.02, 0.018, 0.03, 0.045, top - 0.02, back - 0.06]);
    if (!L.scope && L.mag !== 'top') {
      parts.push([DARK, 0.04, 0.012, L.len * 0.55, 0, top + 0.006, back - L.len * 0.42]);
      for (let i = 0; i < 6; i++) parts.push([METAL, 0.042, 0.008, 0.012, 0, top + 0.014, back - L.len * 0.18 - i * L.len * 0.09]);
      parts.push([DARK, 0.03, 0.04, 0.03, 0, top + 0.02, back - 0.03]);
      parts.push([DARK, 0.01, 0.05, 0.012, 0, top + 0.022, front + 0.03]);
    }
  } else {
    parts.push([DARK, 0.03, 0.015, 0.015, 0, top + 0.007, back - 0.01]);
    parts.push([DARK, 0.008, 0.015, 0.01, 0, top + 0.007, front + 0.015]);
    parts.push([0x111111, 0.062, 0.006, L.len * 0.8, 0, top - 0.035, back - L.len * 0.5]);
  }
  if (L.barrel > 0.08 && !L.supp) {
    parts.push([DARK, 0.042, 0.042, 0.05, 0, 0.02, end - 0.025]);
    parts.push([0x0a0a0a, 0.044, 0.01, 0.03, 0, 0.02, end - 0.025]);
    end -= 0.05;
  }
  if (L.stock) parts.push([0x111111, 0.062, 0.12, 0.02, 0, -0.03, back + 0.24]);
  return { parts, muzzleZ: end };
}

export const GRENADE_COLOR: Record<string, number> = { luuNo: 0x4c5a2a, luuKhoi: 0x8d9299, luuChop: 0xd8dde3, luuChay: 0x7a4a1f, luuMoi: 0xc9a774 };

/** Hình súng góc nhìn thứ ba / nằm dưới đất. Nòng hướng về -Z, gốc ở tay cầm. */
export function weaponParts(id: WeaponId): Part[] {
  const look = GUN_LOOK[id];
  if (look) return lookParts(look).parts;
  switch (id) {
    case 'ak47': return [[METAL, 0.07, 0.11, 0.62, 0, 0, -0.12], [WOOD, 0.075, 0.08, 0.22, 0, 0, -0.34], [WOOD, 0.06, 0.1, 0.22, 0, -0.02, 0.27], [METAL, 0.05, 0.16, 0.07, 0, -0.12, -0.14], [METAL, 0.03, 0.03, 0.22, 0, 0.02, -0.52]];
    case 'm4a4': return [[DARK, 0.07, 0.11, 0.6, 0, 0, -0.1], [DARK, 0.06, 0.09, 0.2, 0, -0.01, 0.28], [DARK, 0.05, 0.16, 0.07, 0, -0.12, -0.12], [METAL, 0.03, 0.03, 0.26, 0, 0.02, -0.52], [DARK, 0.03, 0.05, 0.14, 0, 0.08, -0.05]];
    case 'mp7': return [[DARK, 0.06, 0.1, 0.36, 0, 0, -0.06], [DARK, 0.04, 0.18, 0.05, 0, -0.12, -0.08], [METAL, 0.03, 0.03, 0.12, 0, 0.01, -0.3], [DARK, 0.03, 0.05, 0.16, 0, 0, 0.18]];
    case 'nova': return [[METAL, 0.07, 0.09, 0.5, 0, 0, -0.18], [WOOD, 0.08, 0.08, 0.2, 0, -0.04, -0.3], [WOOD, 0.06, 0.12, 0.26, 0, -0.03, 0.26], [METAL, 0.04, 0.04, 0.3, 0, -0.05, -0.42]];
    case 'awp': return [[OLIVE, 0.08, 0.11, 0.62, 0, 0, -0.08], [METAL, 0.035, 0.035, 0.42, 0, 0.02, -0.6], [DARK, 0.06, 0.06, 0.3, 0, 0.1, -0.08], [OLIVE, 0.07, 0.14, 0.24, 0, -0.03, 0.32], [DARK, 0.045, 0.12, 0.06, 0, -0.1, -0.06]];
    case 'deagle': return [[0x9a9ea4, 0.07, 0.11, 0.3, 0, 0.02, -0.1], [DARK, 0.05, 0.13, 0.07, 0, -0.08, 0.02]];
    case 'glock18': return [[METAL, 0.06, 0.1, 0.24, 0, 0.02, -0.08], [DARK, 0.05, 0.12, 0.06, 0, -0.07, 0.02]];
    case 'usp_s': return [[0x829ab5, 0.06, 0.1, 0.24, 0, 0.02, -0.08], [0x29374b, 0.05, 0.12, 0.06, 0, -0.07, 0.02], [0x829ab5, 0.045, 0.045, 0.16, 0, 0.04, -0.28]];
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
