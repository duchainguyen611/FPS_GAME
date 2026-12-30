import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COAST } from '../outside/coast';
import { hash, Palms, type V3 } from '../outside/common';
import { cellUv, leafSheet } from '../outside/leaves';
import type { Drop } from './glbEdit';
import { OLD_SPOTS, PALM_Y as Y, STREET_PALMS, trunkAt } from './palmSpots';
import { buildBeds } from '../trees/beds';

/**
 * 16 cây dừa trong phố của Phố Biển, dựng lại cho giống dừa ngoài bãi (người dùng 2026-12-30: "sửa các cây dừa trong map sao cho
 * giống ngoài map"): cùng tàu lá, cùng ánh sáng, cùng đung đưa. Gốc, chiều cao đo từ .glb, hướng ngả ở palmSpots.ts;
 * bồn đá quanh gốc giữ của .glb, hai cây không có bồn thì dựng bồn cùng kiểu.
 */
const BARK: V3 = [0.30, 0.235, 0.165];

/** Hình cây cũ phải bỏ: thân, tàu lá, chùm quả. */
export const OLD_PALMS: readonly Drop[] = [
  { zone: [-80, 3.9, -80, 80, 20, 80], mats: /^palm_trunk$/ },
  { zone: [-18.8, 3.98, 9.2, -17.2, 4.45, 10.8], mats: /^sandstone$/ },   // bồn cũ nằm trong tường, dựng bồn mới ở chỗ đã nhích
  ...OLD_SPOTS.flatMap((p): Drop[] => {
    const x = p.x + p.dx, z = p.z + p.dz, top = Y + p.h;
    return [{ zone: [x - 4, top - 0.75, z - 4, x + 4, top + 0.6, z + 4], mats: /^vc_ds_/ }, { zone: [x - 0.9, top - 1.1, z - 0.9, x + 0.9, top + 0.6, z + 0.9], mats: /^vc_/ }];
  }),
];

/** Thân dừa có ngấn, phình ở gốc, cong dần về phía ngọn như dừa ngoài bãi. */
export function trunkGeometry(p: (typeof STREET_PALMS)[number], seed: number): THREE.BufferGeometry {
  const S = 9, K = Math.round(p.h / 0.11), pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  const low = Math.max(0, (p.soil - 0.12 - Y) / p.h);   // thân bắt đầu ngay dưới mặt đất trong bồn
  for (let k = 0; k <= K; k++) {
    const t = low + (1 - low) * (k / K), [x0, z0, r] = trunkAt(p, t), ring = (k % 2 ? 0.8 : 1.08) * (0.9 + 0.2 * hash(seed, k));
    for (let s = 0; s < S; s++) { const a = (s / S) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), v = ring * (0.92 + 0.16 * hash(seed, k >> 1, s)); pos.push(x0 + c * r, Y + p.h * t, z0 + d * r); nor.push(c, 0, d); col.push(BARK[0] * v, BARK[1] * v, BARK[2] * v); }
  }
  for (let k = 0; k < K; k++) for (let s = 0; s < S; s++) { const a = k * S + s, b = k * S + ((s + 1) % S); idx.push(a, a + S, b, b, a + S, b + S); }
  const g = new THREE.BufferGeometry(), A = (q: number[]) => new THREE.Float32BufferAttribute(q, 3);
  g.setAttribute('position', A(pos)); g.setAttribute('normal', A(nor)); g.setAttribute('color', A(col)); g.setIndex(idx);
  return g;
}

/** Bồn đá tám cạnh như bồn của .glb, cho cây trên bậc thang và cây đã nhích khỏi tường: [x, z, đáy, mặt]. */
export const NEW_PLANTERS = STREET_PALMS.flatMap((p): (readonly [number, number, number, number])[] => (p.x === 69 ? [[p.x, p.z, 5.7, p.soil]] : p.x === -17.2 ? [[p.x, p.z, 3.98, p.soil]] : []));
function planterGeometry([x, z, y0, y1]: readonly [number, number, number, number]): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], rows = Math.max(2, Math.round((y1 - y0) / 0.17)), A = (k: number, r: number): [number, number] => { const a = ((k + 0.5) / 8) * 6.28319; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; };
  const quad = (p: number[][], v: number) => { const b = pos.length / 3; for (const q of p) { pos.push(...q); col.push(0.56 * v, 0.335 * v, 0.155 * v); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (let k = 0; k < 8; k++) {
    const R = 0.7, r = 0.56, e = 0.012;
    for (let i = 0; i < rows; i++) for (const h of [0, 1]) {   // từng viên đá, mạch lõm sẫm
      const at = (t: number, y: number, d: number) => { const p = A(k, R - d), q = A(k + 1, R - d); return [p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t]; }, o = i % 2 ? 0.25 : 0, t0 = Math.max(0, h * 0.5 + o - 0.25), t1 = Math.min(1, t0 + 0.5), a = y0 + ((y1 - y0) * i) / rows, b = y0 + ((y1 - y0) * (i + 1)) / rows;
      quad([at(t0, a, 0.015), at(t0, b, 0.015), at(t1, b, 0.015), at(t1, a, 0.015)], 0.5); quad([at(t0 + 0.02, a + e, 0), at(t0 + 0.02, b - e, 0), at(t1 - 0.02, b - e, 0), at(t1 - 0.02, a + e, 0)], 0.86 + 0.24 * hash(k, i, h));
    }
    const p = A(k, R), q = A(k + 1, R), u = A(k, r), w = A(k + 1, r); quad([[p[0], y1, p[1]], [u[0], y1, u[1]], [w[0], y1, w[1]], [q[0], y1, q[1]]], 0.98 + 0.12 * hash(k, 9));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Thân, bồn dựng thêm (nhận và đổ bóng), tàu lá (một lưới, đổ bóng), đất trong bồn của mọi cây trong phố. */
export function buildStreetPalms(): THREE.Mesh[] {
  const palms = new Palms(), uv = cellUv('da_nang', 'frond');
  STREET_PALMS.forEach((p, i) => palms.crown([p.x + p.dx, Y + p.h, p.z + p.dz], 60 + i, uv, p.size));
  const trunk = new THREE.Mesh(mergeGeometries(STREET_PALMS.map((p, i) => trunkGeometry(p, i)))!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  const pots = new THREE.Mesh(mergeGeometries(NEW_PLANTERS.map(planterGeometry))!, trunk.material); pots.name = 'bon-dua';
  trunk.name = 'dua-pho-than'; trunk.castShadow = trunk.receiveShadow = pots.castShadow = pots.receiveShadow = true;
  const sheet = leafSheet('da_nang'), leaves = palms.mesh('da_nang', COAST.haze, sheet, 'dua-pho-la');
  leaves.castShadow = true;
  leaves.customDepthMaterial = new THREE.MeshDepthMaterial({ map: sheet, alphaTest: 0.42, side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking });
  const soil = buildBeds(STREET_PALMS.map((p) => ({ x: p.x, z: p.z, y: p.soil, r: 0.57, stem: 0.4 })))!;   // bồn đá tám cạnh, đổ đất lên mặt
  return [trunk, pots, leaves, soil];
}
