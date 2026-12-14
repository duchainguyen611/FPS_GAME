import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit } from './landmarks';

/**
 * Cầu thang do game dựng thay hình của mô hình ở map Đà Nẵng (người dùng 2026-12-13). Va chạm tương ứng: `stairs`
 * (manual: ramps / boxes / lips) trong scripts/import-mesh-map.mjs — cùng số đo như dưới đây.
 *
 * 1. Nhà 2 tầng Sân Chợ (khu B), theo ảnh mẫu: chữ L — đợt dưới 3 bậc khối gỗ leo về +x từ giữa nhà vào chiếu nghỉ
 *    góc đông nam, rẽ lên đợt trên 10 bậc treo hẫng (tấm gỗ trên thép đen gấp chữ Z) leo về −z lên sàn tầng 2;
 *    dây cáp phía hở, chậu cây dưới gầm.
 * 2. Cầu thang đá CẦU MÁI: chữ L — đợt bên hông 4 bậc đá rộng leo về +x từ phố lên chiếu nghỉ ngang bậc 5 của thang,
 *    rồi rẽ lên thang (về −z). Vách đá chắn mép bắc đợt hông.
 */

/** Một đợt thang. Trục leo `axis`; a = toạ độ dọc trục leo, c = toạ độ ngang. */
export interface Flight {
  axis: 'x' | 'z';
  /** Bề ngang c0…c1; phía c0 là phía hở (dải thép mép, dây cáp). */
  c0: number; c1: number;
  /** Mép chân đợt (a) và hướng leo. */
  aFoot: number; up: 1 | -1;
  /** Mặt chân đợt (bậc 0), số bậc, cao / sâu mỗi bậc. */
  base: number; n: number; rise: number; run: number;
  /** Số bậc dưới cùng là khối gỗ đặc xuống tới mặt nhà (y 4). */
  solid: number;
  /** Dây cáp từ mặt bậc lên trần y, tới a = cableEnd (lỗ cầu thang ở sàn trên). */
  ceiling?: number; cableEnd?: number;
  /** Chậu cây dưới gầm: [x, z, cỡ]. */
  plants?: [number, number, number][];
}

const FLOOR = 4;

/** Nhà 2 tầng Sân Chợ: hai đợt + chiếu nghỉ (x −43,85…−42,35, z −7,74…−6,3, mặt y 4,98). */
export const DN_HOUSE_STAIR = {
  lower: { axis: 'x', c0: -7.74, c1: -6.3, aFoot: -44.93, up: 1, base: FLOOR, n: 3, rise: 0.245, run: 0.36, solid: 3 } as Flight,
  landing: { x0: -43.85, x1: -42.35, z0: -7.74, z1: -6.3, y: FLOOR + 4 * 0.245 },
  upper: { axis: 'z', c0: -43.85, c1: -42.35, aFoot: -7.74, up: -1, base: FLOOR + 4 * 0.245, n: 10, rise: 0.245, run: 0.36, solid: 0,
    ceiling: 10.2, cableEnd: -10.75,
    plants: [[-43.3, -9.0, 0.9], [-42.85, -9.8, 1.15], [-43.35, -10.6, 1.0], [-42.8, -11.0, 0.8]] } as Flight,
};

/**
 * Cầu thang đá CẦU MÁI (thang x 60…66 leo −z, 17 bậc 0,235 × 0,47 từ z 36 lên z 28, y 8): chiếu nghỉ phủ 4 bậc
 * dưới, mặt ngang bậc 5 (y 5,175, z 33,65…36); đợt hông 4 bậc từ x 58,12 lên tới x 60 trong z 33,65…35,4 (sạp bánh mì
 * từ z 35,45); vách đá z 33,45…33,65 dọc mép bắc đợt hông.
 */
export const DN_CAU_MAI_STAIR = {
  landing: { x0: 60, x1: 66, z0: 33.65, z1: 36, y: 4 + 5 * 0.235 },
  side: { x0: 58.12, x1: 60, z0: 33.65, z1: 35.4, n: 4, rise: 0.235, run: 0.47 },
  wall: { x0: 57.65, x1: 60, z0: 33.45, z1: 33.65, h: 0.9 },
  /** Lan can đá dọc mép hở của thang (phía phố) từ chiếu nghỉ lên đỉnh: x0…x1 trên mặt thang, z từ zLow lên zTop. */
  rail: { x0: 60, x1: 60.12, zLow: 33.65, zTop: 28.15, h: 0.9 },
};

/**
 * Lan can đá dọc hông hở của ba đợt thang đá quanh khu A (người dùng 2026-12-14: chỗ đã có vách vô hình chặn thì phải
 * thấy lan can). Mỗi cái đứng trên mép bậc x0…x1, ngay trong vách vô hình `lips` của `stairs` trong
 * scripts/import-mesh-map.mjs; chạy từ zLow (chân, chừa lối vào hông như vách) tới zTop (đỉnh). Độ cao theo mặt dốc va
 * chạm của đợt thang: chân zFoot ở y 4, đoạn đầu 0,8 m nâng 0,3 m, rồi thẳng lên (zTop, yTop).
 */
export const DN_A_RAILS = [
  // đợt thang tây (sân Tháp Chăm, x 34…40): hông đông giáp phố
  { x0: 39.85, x1: 40, zLow: -34.5, zTop: -42.25, zFoot: -34, yTop: 7.25 },
  // đợt trái cạnh khu A (x 64…70, leo −z lên lối y 7): hông tây
  { x0: 64, x1: 64.15, zLow: -34.5, zTop: -42.25, zFoot: -34, yTop: 7.25 },
  // đợt phải (x 66…72, leo +z lên sàn gỗ y 8): hông tây
  { x0: 66, x1: 66.15, zLow: -34.9, zTop: -28, zFoot: -36, yTop: 8.25 },
];
const RAIL_H = 0.9;

/** Độ cao mặt dốc va chạm của một đợt thang khu A tại z (như C.stairs của importer: foot 0,8 m nâng 0,3 m). */
function aRampY(r: (typeof DN_A_RAILS)[number], z: number): number {
  const up = Math.sign(r.zTop - r.zFoot), u = (z - r.zFoot) * up, mid = 0.8, total = (r.zTop - r.zFoot) * up;
  if (u <= mid) return 4 + 0.3 * Math.max(0, u) / mid;
  return 4.3 + (r.yTop - 4.3) * Math.min(1, (u - mid) / (total - mid));
}

/** Mặt mũi bậc thang CẦU MÁI tại z (bậc 0,235 × 0,47 từ chân z 36, y 4). */
const cauMaiLine = (z: number) => 4 + (36 - z) * 0.5;

const STEEL = 0x1d1e20, CABLE = 0x9a9ea3, POT = [0xd8d4cc, 0x8a8178, 0xc9c2b6], LEAF = [0x3f7a35, 0x2f6a2c, 0x4d8a3a];
/** Gỗ dày, thép tấm dày (đủ thấy từ xa như dải đen trong ảnh). */
const TREAD = 0.06, PLATE = 0.035, NOSE = 0.025;
/** Mét mỗi lần lặp ảnh gỗ / đá (đá như bậc của mô hình: toạ độ / 2,4). */
const WOOD_M = 1.2, STONE_M = 2.4;

/** Số giả ngẫu nhiên cố định theo (i, j) trong [0, 1). */
const h = (i: number, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

/** UV chiếu theo toạ độ thế giới (mỗi mặt theo pháp tuyến), `m` mét một lần lặp ảnh. */
function worldUV(g: THREE.BufferGeometry, m: number): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [u, v] = ay > 0.5 ? [p.getX(i), p.getZ(i)] : ax > 0.5 ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv.setXY(i, u / m, v / m);
  }
  return g;
}

/** Hộp [x0..x1, y0..y1, z0..z1], UV theo toạ độ thế giới. */
function uvBox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return worldUV(g, m);
}

/** Chậu xi măng + bụi lá to (kiểu trầu bà / môn) như dưới gầm thang trong ảnh. */
function plant(k: Kit, x: number, y: number, z: number, s: number, i: number) {
  const r = 0.2 * s, ph = 0.38 * s;
  k.cyl(x, y, z, r, r * 0.78, ph, POT[i % POT.length], 14);
  k.cyl(x, y + ph - 0.02, z, r * 0.92, r * 0.92, 0.03, 0x3b2c22, 14);                // đất
  const leaves = 7 + (i % 3);
  for (let j = 0; j < leaves; j++) {
    const a = j * 2.39996 + h(i, j) * 0.6, len = (0.45 + h(i, j + 9) * 0.5) * s, tilt = 0.35 + h(i, j + 19) * 0.55;
    const sx = x + Math.cos(a) * r * 0.3, sz = z + Math.sin(a) * r * 0.3, sy = y + ph;
    const ex = sx + Math.cos(a) * Math.sin(tilt) * len, ez = sz + Math.sin(a) * Math.sin(tilt) * len, ey = sy + Math.cos(tilt) * len;
    k.rod(sx, sy, sz, ex, ey, ez, 0.012 * s, 0x4b6b30);                                // cuống
    const g = new THREE.SphereGeometry(1, 8, 5);                                        // phiến lá: elip dẹt nghiêng theo cuống
    g.scale(0.16 * s, 0.025 * s, 0.28 * s);
    g.rotateX(-0.5);
    g.rotateY(Math.PI / 2 - a);
    k.add(g, LEAF[(i + j) % LEAF.length], ex, ey, ez);
  }
}

/** Dựng một đợt thép + gỗ: hình gỗ vào `woods`, thép / cáp vào `k`, cây vào `green`. */
function flight(f: Flight, woods: THREE.BufferGeometry[], k: Kit, green: Kit, seed: number) {
  const { axis, c0, c1, aFoot, up, base, n, rise, run, solid } = f;
  const cLo = Math.min(c0, c1), cHi = Math.max(c0, c1), cm = (c0 + c1) / 2, W = cHi - cLo, inward = Math.sign(c1 - c0);
  const aAt = (i: number) => aFoot + up * i * run;                                     // mép bậc thứ i (0 = chân)
  const top = (i: number) => base + i * rise;                                          // mặt bậc thứ i
  /** Hộp gỗ theo (a, c) → toạ độ thế giới. */
  const wood = (a0: number, a1: number, y0: number, y1: number) => woods.push(axis === 'z'
    ? uvBox(cLo, cHi, y0, y1, Math.min(a0, a1), Math.max(a0, a1), WOOD_M)
    : uvBox(Math.min(a0, a1), Math.max(a0, a1), y0, y1, cLo, cHi, WOOD_M));
  /** Hộp thép: tâm (a, c), chân y, cỡ dọc / ngang / cao. */
  const steel = (a: number, c: number, y: number, la: number, lc: number, hy: number) =>
    axis === 'z' ? k.box(c, y, a, lc, hy, la, STEEL) : k.box(a, y, c, la, hy, lc, STEEL);
  for (let i = 1; i <= n; i++) {
    const a0 = aAt(i - 1) - up * NOSE, a1 = aAt(i), am = (a0 + a1) / 2, la = Math.abs(a1 - a0), y = top(i);
    if (i <= solid) {
      // khối gỗ đặc tới mặt nhà; dải thép mép phía hở chạy theo mặt bậc và cổ bậc
      wood(a0, a1, FLOOR, y);
      steel(am, c0 - inward * 0.006, y - 0.07, la, 0.012, 0.07);
      steel(aAt(i - 1), c0 - inward * 0.006, top(i - 1) - 0.07, 0.06, 0.012, rise + 0.07);
    } else {
      // tấm gỗ + tấm thép gấp chữ Z dưới bậc (mặt nằm dưới bậc, cổ bậc đứng ở mép trước)
      wood(a0, a1, y - TREAD, y);
      steel(am, cm, y - TREAD - PLATE, la, W, PLATE);
      steel(aAt(i - 1) + up * PLATE / 2, cm, top(i - 1) - TREAD - PLATE, PLATE, W, rise + PLATE);
    }
  }
  const lineY = (a: number) => base + Math.abs(a - aFoot) * rise / run;                // đường mũi bậc
  if (f.ceiling !== undefined) {
    // dây cáp phía hở trên phần treo, ~0,16 m một sợi, từ mặt bậc lên trần; thanh thép giữ đầu cáp trên trần
    const aS = aAt(solid), aE = f.cableEnd ?? aAt(n), len = Math.abs(aE - aS), cc = c0 + inward * 0.035;
    const count = Math.max(2, Math.round(len / 0.16));
    for (let j = 0; j <= count; j++) {
      const a = aS + (aE - aS) * (j / count), step = Math.min(n, Math.floor(Math.abs(a - aFoot) / run + 1e-6) + 1);
      const [x, z] = axis === 'z' ? [cc, a] : [a, cc];
      k.rod(x, top(step), z, x, f.ceiling, z, 0.006, CABLE);
    }
    steel((aS + aE) / 2, cc, f.ceiling - 0.03, len, 0.04, 0.03);
  }
  // cây cao ~1,3 × cỡ: thu nhỏ cho lá không chọc qua bậc phía trên (gầm thấp dần về chân thang)
  f.plants?.forEach(([px, pz, sc], j) => {
    const a = axis === 'z' ? pz : px;
    plant(green, px, FLOOR, pz, Math.min(sc, (lineY(a) - TREAD - PLATE - FLOOR - 0.15) / 1.3), seed + j);
  });
}

/** Vách đá mặt cắt hình thang (đáy x0…x1 ở y0, đỉnh từ yA ở x0 lên yB ở x1), dày z0…z1. */
function slopedWall(x0: number, x1: number, y0: number, yA: number, yB: number, z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, yB), new THREE.Vector2(x0, yA)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).toNonIndexed();
  g.translate(0, 0, z0);
  g.computeVertexNormals();
  return worldUV(g, STONE_M);
}

/** Tay vịn nghiêng: tiết diện rộng x0…x1 × dày t, mặt dưới từ (zA, yA) tới (zB, yB). */
function slopedRail(x0: number, x1: number, zA: number, zB: number, yA: number, yB: number, t: number): THREE.BufferGeometry {
  const s = new THREE.Shape([new THREE.Vector2(zA, yA), new THREE.Vector2(zB, yB), new THREE.Vector2(zB, yB + t), new THREE.Vector2(zA, yA + t)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false });
  // hình dựng trong mặt (z, y), đùn theo trục z cục bộ; xoay −90° quanh y: x cục bộ → z, z cục bộ → −x
  g.rotateY(-Math.PI / 2);
  g.translate(x1, 0, 0);
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  return worldUV(ng, STONE_M);
}

/**
 * Dựng cầu thang nhà B (gỗ: vật liệu `wood` của mô hình) và phần chữ L của thang CẦU MÁI (đá: `sandstone` của mô
 * hình, cùng vân với bậc thang).
 */
export function buildDnStairs(wood: THREE.Material, stone: THREE.Material | null): THREE.Group {
  const group = new THREE.Group();
  group.name = 'dn_stairs';
  const woods: THREE.BufferGeometry[] = [], stones: THREE.BufferGeometry[] = [];
  const k = new Kit(), green = new Kit();                                            // thép / cáp (kim loại) · chậu, cây
  k.place(0, 0, 1, 0, 0); green.place(0, 0, 1, 0, 0);

  // ── Nhà B: đợt dưới, chiếu nghỉ, đợt trên
  const H = DN_HOUSE_STAIR, L = H.landing;
  flight(H.lower, woods, k, green, 0);
  woods.push(uvBox(L.x0, L.x1, FLOOR, L.y, L.z0, L.z1, WOOD_M));
  k.box((L.x0 + L.x1) / 2, L.y - 0.07, L.z0 - 0.006, L.x1 - L.x0, 0.07, 0.012, STEEL);   // dải thép mép bắc chiếu nghỉ
  flight(H.upper, woods, k, green, 10);

  // ── CẦU MÁI: chiếu nghỉ (nhô 5 mm khỏi mặt bậc / hông thang của mô hình cho khỏi chớp hình), đợt hông, vách
  const C = DN_CAU_MAI_STAIR, CL = C.landing, S = C.side, CW = C.wall;
  stones.push(uvBox(CL.x0 - 0.005, CL.x1, FLOOR, CL.y + 0.005, CL.z0, CL.z1, STONE_M));
  for (let j = 1; j <= S.n; j++) stones.push(uvBox(S.x0 + (j - 1) * S.run, CL.x0 - 0.005, FLOOR, FLOOR + j * S.rise, S.z0, S.z1, STONE_M));
  stones.push(slopedWall(CW.x0, CW.x1, FLOOR, FLOOR + CW.h, CL.y + CW.h, CW.z0, CW.z1));
  // lan can: trụ hai đầu + mỗi ~1,4 m, con tiện mỗi 0,3 m (đứng trên bậc), tay vịn nghiêng theo dốc
  const R = C.rail, rx = (R.x0 + R.x1) / 2;
  const stepTop = (z: number) => 4 + 0.235 * Math.min(17, Math.floor((36 - z) / 0.47 + 1e-6) + 1);
  const span = R.zLow - R.zTop, posts = Math.ceil(span / 1.4), bal = Math.round(span / 0.3);
  for (let j = 0; j <= posts; j++) {
    const z = R.zLow - span * (j / posts), yb = stepTop(z + 0.01);
    stones.push(uvBox(rx - 0.09, rx + 0.09, yb, cauMaiLine(z) + R.h + 0.08, z - 0.09, z + 0.09, STONE_M));
  }
  for (let j = 1; j < bal; j++) {
    const z = R.zLow - span * (j / bal), yb = stepTop(z);
    stones.push(uvBox(rx - 0.035, rx + 0.035, yb, cauMaiLine(z) + R.h, z - 0.035, z + 0.035, STONE_M));
  }
  stones.push(slopedRail(R.x0, R.x1, R.zLow, R.zTop, cauMaiLine(R.zLow) + R.h, cauMaiLine(R.zTop) + R.h, 0.1));

  // ── Khu A: lan can đá dọc hông hở ba đợt thang (trụ, con tiện cắm xuống mặt bậc dưới mặt dốc 0,35 m)
  for (const A of DN_A_RAILS) {
    const ax = (A.x0 + A.x1) / 2, span = A.zTop - A.zLow, len = Math.abs(span);
    const posts = Math.ceil(len / 1.4), bal = Math.round(len / 0.3);
    for (let j = 0; j <= posts; j++) {
      const z = A.zLow + span * (j / posts), y = aRampY(A, z);
      stones.push(uvBox(ax - 0.09, ax + 0.09, y - 0.35, y + RAIL_H + 0.08, z - 0.09, z + 0.09, STONE_M));
    }
    for (let j = 1; j < bal; j++) {
      const z = A.zLow + span * (j / bal), y = aRampY(A, z);
      stones.push(uvBox(ax - 0.035, ax + 0.035, y - 0.35, y + RAIL_H, z - 0.035, z + 0.035, STONE_M));
    }
    // tay vịn nghiêng: chia theo hai đoạn dốc (đoạn chân 0,8 m dốc khác)
    const zMid = A.zFoot + Math.sign(A.zTop - A.zFoot) * 0.8;
    const zs = (zMid - A.zLow) * Math.sign(span) > 0 ? [A.zLow, zMid, A.zTop] : [A.zLow, A.zTop];
    for (let j = 0; j + 1 < zs.length; j++) {
      const za = zs[j], zb = zs[j + 1];
      stones.push(slopedRail(A.x0, A.x1, za, zb, aRampY(A, za) + RAIL_H, aRampY(A, zb) + RAIL_H, 0.1));
    }
  }

  const woodMesh = new THREE.Mesh(mergeGeometries(woods)!, wood);
  woodMesh.name = 'dn_stairs_wood';
  const steel = new THREE.Mesh(mergeGeometries(k.geos)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.5 }));
  const plants = new THREE.Mesh(mergeGeometries(green.geos)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }));
  const meshes = [woodMesh, steel, plants];
  if (stone) meshes.push(new THREE.Mesh(mergeGeometries(stones)!, stone));
  for (const m of meshes) { m.castShadow = m.receiveShadow = true; group.add(m); }
  return group;
}
