import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AABB } from '../collision';
import type { Goods, Solid } from './layout';
import { paint } from './temple';

/**
 * Hàng bày trên sạp Chợ Mái (khu B), như chợ bản Huế cũ: chồng nón lá, cuộn lụa, hũ có nắp, hộp bánh xếp tầng.
 * Mỗi sạp chia đều theo cạnh dài cho các món ghi ở `goods` (layout.ts). Món nào cũng có hộp va chạm 'stall'
 * (đạn xuyên được như sạp) để người không đi xuyên qua hàng.
 */
export const GOODS = {
  margin: 0.25,
  non: { r: 0.38, h: 0.28, layers: 7, step: 0.055, pitch: 0.95, color: 0xe6d8ae },
  silk: { r: 0.14, pitch: 0.32, max: 6, colors: [0xb3202a, 0xd8a12a, 0x1f5fa8, 0x2e7d4f, 0x7a2f8c, 0xc8506e] },
  jars: { r: 0.13, h: 0.34, pitch: 0.36, colors: [0x9a4a22, 0x7a3a1a, 0xb0602a], lid: 0x3a2a1a },
  boxes: { w: 0.4, h: 0.16, d: 0.28, pitch: 0.45, colors: [0xb32a24, 0xd09a2a, 0x2e6a3a] },
} as const;

interface Seg { x0: number; z0: number; x1: number; z1: number; y: number; alongX: boolean }

/** Chia mặt sạp thành các ô cho từng món, theo cạnh dài. */
function segments(s: Solid): [Goods, Seg][] {
  const list = s.goods ?? [];
  const m = GOODS.margin, alongX = s.x1 - s.x0 >= s.z1 - s.z0;
  const lo = (alongX ? s.x0 : s.z0) + m, hi = (alongX ? s.x1 : s.z1) - m, n = list.length;
  return list.map((g, i) => {
    const a = lo + ((hi - lo) * i) / n, e = lo + ((hi - lo) * (i + 1)) / n;
    return [g, alongX
      ? { x0: a, x1: e, z0: s.z0 + m, z1: s.z1 - m, y: s.y1, alongX }
      : { x0: s.x0 + m, x1: s.x1 - m, z0: a, z1: e, y: s.y1, alongX }];
  });
}

/** Điểm thứ i trong n điểm chia đều một đoạn (tâm các ô). */
const spread = (a: number, e: number, n: number, i: number) => a + ((e - a) * (i + 0.5)) / n;

/** Hình và hộp va chạm của một ô hàng. */
function goodsIn(g: Goods, s: Seg): { geos: THREE.BufferGeometry[]; boxes: AABB[] } {
  const geos: THREE.BufferGeometry[] = [], boxes: AABB[] = [];
  const long = s.alongX ? s.x1 - s.x0 : s.z1 - s.z0, short = s.alongX ? s.z1 - s.z0 : s.x1 - s.x0;
  const at = (u: number, v: number): [number, number] => s.alongX
    ? [s.x0 + u, (s.z0 + s.z1) / 2 + v] : [(s.x0 + s.x1) / 2 + v, s.z0 + u];
  const bbox = (h: number) => boxes.push({ minX: s.x0, minY: s.y, minZ: s.z0, maxX: s.x1, maxY: s.y + h, maxZ: s.z1, kind: 'stall' });
  if (g === 'non') {
    const N = GOODS.non, n = Math.max(1, Math.min(3, Math.floor(long / N.pitch)));
    for (let i = 0; i < n; i++) {
      const [x, z] = at(spread(0, long, n, i), 0);
      for (let k = 0; k < N.layers; k++) {
        const c = new THREE.ConeGeometry(N.r, N.h, 18, 1, true);
        c.translate(x, s.y + N.h / 2 + k * N.step, z);
        geos.push(paint(c, k % 2 ? N.color : 0xdccb9c, N.color));
      }
      const top = N.h + (N.layers - 1) * N.step;
      boxes.push({ minX: x - N.r, minY: s.y, minZ: z - N.r, maxX: x + N.r, maxY: s.y + top, maxZ: z + N.r, kind: 'stall' });
    }
  } else if (g === 'silk') {
    const S = GOODS.silk, n = Math.max(1, Math.min(S.max, Math.floor(long / S.pitch))), len = short - 0.2;
    for (let i = 0; i < n; i++) {
      const [x, z] = at(spread(0, long, n, i), 0);
      const c = new THREE.CylinderGeometry(S.r, S.r, len, 14);
      if (s.alongX) c.rotateX(Math.PI / 2); else c.rotateZ(Math.PI / 2);
      c.translate(x, s.y + S.r, z);
      geos.push(paint(c, S.colors[i % S.colors.length]));
      // Lõi cuộn hai đầu
      for (const e of [-1, 1]) {
        const core = new THREE.CylinderGeometry(S.r * 0.35, S.r * 0.35, 0.03, 8);
        if (s.alongX) core.rotateX(Math.PI / 2); else core.rotateZ(Math.PI / 2);
        core.translate(x + (s.alongX ? 0 : e * len / 2), s.y + S.r, z + (s.alongX ? e * len / 2 : 0));
        geos.push(paint(core, 0xe8dcc0));
      }
    }
    bbox(S.r * 2);
  } else if (g === 'jars') {
    const J = GOODS.jars, n = Math.max(1, Math.floor(long / J.pitch)), rows = short >= 1.6 ? 2 : 1;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const [x, z] = at(spread(0, long, n, i), rows === 1 ? 0 : (r - 0.5) * 0.5);
      const body = new THREE.CylinderGeometry(J.r * 0.82, J.r, J.h, 12);
      body.translate(x, s.y + J.h / 2, z);
      geos.push(paint(body, J.colors[(i + r) % J.colors.length]));
      const lid = new THREE.CylinderGeometry(J.r * 0.8, J.r * 0.8, 0.05, 12);
      lid.translate(x, s.y + J.h + 0.025, z);
      geos.push(paint(lid, J.lid));
      const knob = new THREE.CylinderGeometry(0.025, 0.035, 0.05, 6);
      knob.translate(x, s.y + J.h + 0.075, z);
      geos.push(paint(knob, J.lid));
    }
    bbox(J.h + 0.1);
  } else {
    const B = GOODS.boxes, n = Math.max(1, Math.floor(long / B.pitch)), rows = short >= 1.6 ? 2 : 1;
    let tallest = 0;
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const [x, z] = at(spread(0, long, n, i), rows === 1 ? 0 : (r - 0.5) * 0.45);
      const tiers = (i + r) % 2 ? 2 : 3;
      tallest = Math.max(tallest, tiers * B.h);
      for (let k = 0; k < tiers; k++) {
        const b = new THREE.BoxGeometry(s.alongX ? B.w : B.d, B.h - 0.01, s.alongX ? B.d : B.w);
        b.translate(x, s.y + B.h * (k + 0.5), z);
        geos.push(paint(b, B.colors[(i + k) % B.colors.length]));
      }
    }
    bbox(tallest);
  }
  return { geos, boxes };
}

/** Hộp va chạm hàng bày của các sạp. */
export function goodsBoxes(solids: Solid[]): AABB[] {
  return solids.flatMap((s) => segments(s).flatMap(([g, seg]) => goodsIn(g, seg).boxes));
}

/** Hình hàng bày của các sạp (một lệnh vẽ); null nếu không có sạp nào bày hàng. */
export function buildStallGoods(solids: Solid[]): THREE.Mesh | null {
  const geos = solids.flatMap((s) => segments(s).flatMap(([g, seg]) => goodsIn(g, seg).geos));
  if (!geos.length) return null;
  const mesh = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'hue-stall-goods';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
