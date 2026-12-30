import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Kit } from './landmarks';

/**
 * Từ 2026-12-30 game chỉ còn dùng đồ bãi biển ở đây ({@link buildBeachProps}, đặt bởi outside/coast.ts): Phố Biển ngoài phố toàn
 * biển, không còn tượng, chùa, cầu. Phần di tích giữ lại để tra cứu.
 *
 * Cảnh nền riêng của map Đà Nẵng (ngoài vùng chơi, không va chạm), dựng thay phần tương ứng trong DaNang.glb
 * (importer bỏ node QuanAm_LinhUng, Chua_LinhUng_Thap, BaNa_CauVang — người dùng 2026-12-13):
 * - tượng Quan Âm trên đồi Sơn Trà (phía bắc, sau phe Thủ), đứng riêng;
 * - chùa Linh Ứng (tam quan, chính điện mái hai tầng đao cong, tháp Xá Lợi) trên đồi riêng, cách xa tượng;
 * - Cầu Vàng Bà Nà: cầu vàng uốn vòng trên sườn núi rừng, hai bàn tay đá rêu đỡ từ dưới lên;
 * - bãi biển Mỹ Khê sau chỗ xuất phát phe Công: sóng, dừa, ghế nằm, dù, phao bơi, chòi cứu hộ.
 *
 * Toạ độ thế giới của map (mặt phố y = 4, bãi cát y = 4 từ z 76 tới 107, mặt biển y = 3 từ z 107).
 * Mọi vị trí lấy theo dãy số cố định (không ngẫu nhiên): lần nào dựng cũng như nhau.
 */
export function daNangScenery(k: Kit) {
  k.place(DN_SCENE.quanAm.x, DN_SCENE.quanAm.z, DN_SCENE.quanAm.s, undefined, DN_SCENE.quanAm.y); quanAm(k);
  k.place(DN_SCENE.linhUng.x, DN_SCENE.linhUng.z, DN_SCENE.linhUng.s, undefined, DN_SCENE.linhUng.y); linhUng(k);
  k.place(DN_SCENE.cauVang.x, DN_SCENE.cauVang.z, DN_SCENE.cauVang.s, undefined, 4); cauVang(k);
  k.place(0, 0, 1, 0, 0); beach(k);
}

/**
 * Ô che cho các sạp trái cây ngoài phố: mô hình gốc chỉ có cột thép trơ (đỉnh y 6,4) mà không có tán (người dùng
 * 2026-12-20). Toạ độ đỉnh cột tính từ DaNang.glb (nút Stall: cột steel x 1,005 z 0,35 cục bộ, cao 2,4 m) + dời gốc của
 * importer (−80, +4, −68). 12 sạp trong Chợ Hàn (khu B) đã bỏ cột từ 2026-12-13 nên không có ô.
 * Chỉ là hình (không va chạm): tán cao ~2,2 m trên mặt phố, trên đầu người; đạn / lựu đi qua như vải.
 */
export const STALL_UMBRELLAS: { x: number; y: number; z: number; col: number }[] = [
  { x: 31.0, y: 6.4, z: 54.35, col: 0xc8322a },    // TSpawnRow_Stall_E (dãy sạp gần chỗ xuất phát phe Công)
  { x: -1.0, y: 6.4, z: -35.65, col: 0x2f6fb8 },   // Auto_Street_15
  { x: -6.5, y: 6.4, z: 35.35, col: 0xc8322a },    // Auto_Street_16
  { x: 36.5, y: 6.4, z: -27.15, col: 0x2e8a4a },   // HemA_SapHang (hẻm A)
];

/** Ô chợ trên các sạp (trong vùng chơi nên dựng riêng, không gộp vào cảnh nền): một mesh, mapBuilder gắn vào map. */
export function buildStallUmbrellas(): THREE.Mesh {
  const k = new Kit();
  k.place(0, 0, 1, 0, 0);
  stallUmbrellas(k);
  const m = new THREE.Mesh(mergeGeometries(k.geos)!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.name = 'dn-stall-umbrellas';
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Ô chợ: nối cán thép lên, tán 8 múi xen màu / trắng, núm đỉnh. */
function stallUmbrellas(k: Kit) {
  const R = 1.35, H = 0.5, lift = 0.25;
  for (const u of STALL_UMBRELLAS) {
    k.cyl(u.x, u.y, u.z, 0.025, 0.025, lift + H, 0x6c6f73, 6);
    for (let i = 0; i < 8; i++) {
      const g = new THREE.ConeGeometry(R, H, 1, 1, false, i * Math.PI / 4, Math.PI / 4);
      k.add(g, i % 2 ? 0xf2efe6 : u.col, u.x, u.y + lift + H / 2, u.z);
    }
    k.sph(u.x, u.y + lift + H + 0.03, u.z, 0.06, 0xe8e8e0);
  }
}

/** Đồ bãi biển của cảnh ngoài Phố Biển (outside/coast.ts): một mesh, chịu nắng và bóng như đồ trong phố. */
export function buildBeachProps(): THREE.Mesh {
  const k = new Kit();
  k.place(0, 0, 1, 0, 0);
  beachProps(k);
  k.place(0, 8, 1, 180, 0);   // bãi trước đầu phố bắc: cùng bộ dù, ghế, chòi, quay mặt ra biển bắc, chỉ lấy đoạn |x| ≤ 44
  beachProps(k, 44);
  const m = new THREE.Mesh(mergeGeometries(k.geos)!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.name = 'dn-beach'; m.userData.noBulletHoles = true;
  return m;
}

/** Chỗ đặt (thế giới) và độ phóng to các công trình — chỉnh ở đây. */
export const DN_SCENE = {
  /** Tượng Quan Âm: đỉnh đồi Sơn Trà của mô hình (Doi_SonTra, cao tới y ≈ 24). */
  quanAm: { x: 53, z: -111, y: 22, s: 1.25 },
  /** Chùa Linh Ứng: đồi riêng phía tây bắc, cách tượng ~100 m. */
  linhUng: { x: -48, z: -122, y: 4, s: 1.0 },
  /** Cầu Vàng: núi Bà Nà xa phía tây bắc. */
  cauVang: { x: -150, z: -205, s: 1.15 },
  /** Bãi biển: dải cát z0…z1 (mép nước), dựng đồ trong |x| ≤ xMax. */
  beach: { z0: 77, z1: 107, xMax: 92, sand: 4, sea: 3 },
};

/** Số giả ngẫu nhiên cố định theo (i, j) trong [0, 1). */
const h = (i: number, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

// ─────────────────────────── tượng Quan Âm ───────────────────────────
const MARBLE = 0xf1eee6, MARBLE2 = 0xdedad0, STONE = 0xc9c3b4;

/** Tượng Quan Âm Sơn Trà: đế bát giác ba tầng, đài sen hai lớp cánh, tượng áo dài phủ chân, tay cầm bình cam lồ. */
function quanAm(k: Kit) {
  k.cyl(0, 0, 0, 15, 16, 2, STONE, 8);
  k.cyl(0, 2, 0, 11.5, 12.5, 2, MARBLE2, 8);
  k.cyl(0, 4, 0, 8.6, 9.2, 3.2, MARBLE2, 8);
  for (let i = 0; i < 8; i++) {                                                           // ô cửa bệ (bên trong là điện thờ)
    const a = (i + 0.5) * Math.PI / 4;
    k.box(Math.sin(a) * 8.5, 4.3, Math.cos(a) * 8.5, 2.2, 2.4, 0.3, 0x5a5048, a);
  }
  for (let i = 0; i < 6; i++) k.box(0, i * 0.33, 16 + i * 0.7, 6, 0.33, 0.7, STONE);     // bậc lên
  // đài sen: hai lớp cánh hướng ra ngoài, lớp trong cao hơn
  for (const [n, r, y, sc, col] of [[18, 6.6, 7.2, 1, MARBLE2], [14, 5.0, 8.4, 0.85, MARBLE]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r < 6 ? Math.PI / n : 0);
      const g = new THREE.SphereGeometry(1, 8, 6);
      g.scale(1.25 * sc, 2.3 * sc, 0.55 * sc);
      g.rotateX(-0.45);
      g.rotateY(a);
      k.add(g, col, Math.sin(a) * r, y + 1.4 * sc, Math.cos(a) * r);
    }
  }
  k.cyl(0, 7.5, 0, 5.2, 4.6, 3.6, MARBLE, 20);
  // thân: áo dài phủ chân, eo thon, vai xuôi (mặt cắt elip)
  k.lathe([[0, 10.8], [5.0, 10.8], [5.3, 11.6], [4.7, 14], [4.0, 18], [3.55, 23], [3.35, 27], [3.5, 31], [3.75, 33.6], [3.2, 35], [1.6, 35.9], [1.05, 36.6], [0, 36.8]],
    MARBLE, 0, 0, 0, 24, 0.72);
  k.lathe([[0, 11], [5.15, 11], [5.15, 11.7], [0, 11.7]], MARBLE2, 0, 0, 0, 24, 0.75);   // gấu áo
  // cánh tay áo: bắp tay xuôi theo thân, cẳng tay gập ra trước ngực; tay áo rộng rủ xuống dưới cẳng tay
  for (const sx of [-1, 1]) {
    k.rod(sx * 3.55, 33.4, 0.1, sx * 3.75, 27.6, 0.9, 1.05, MARBLE);
    k.sph(sx * 3.75, 27.6, 0.9, 1.05, MARBLE);
    const drape = new THREE.CylinderGeometry(0.9, 1.5, 7.5, 12, 1, true);
    drape.scale(0.55, 1, 1);
    k.add(drape, MARBLE2, sx * 3.3, 24.2, 1.5);
    k.cyl(sx * 3.3, 20.45, 1.5, 0.83, 0.83, 0.05, MARBLE2, 12, 0.55, 1);
  }
  // cẳng tay ra trước ngực; tay trái nâng bình cam lồ, tay phải bắt ấn
  k.rod(-3.75, 27.6, 0.9, -1.3, 27.6, 3.0, 0.72, MARBLE);
  k.rod(3.75, 27.6, 0.9, 1.6, 29.6, 2.8, 0.72, MARBLE);
  k.sph(-1.2, 27.75, 3.15, 0.6, MARBLE);
  k.sph(1.5, 30.0, 2.85, 0.5, MARBLE, 1.3);
  k.sph(-1.2, 28.85, 3.25, 0.75, 0xe6e2d6, 1.15);                                        // bình cam lồ
  k.cyl(-1.2, 29.55, 3.25, 0.16, 0.26, 1.0, 0xe6e2d6, 8);
  k.rod(-1.2, 30.4, 3.25, -0.7, 32, 3.35, 0.06, 0x3f6a3a);                              // cành dương liễu
  // đầu, khăn trùm rủ sau vai, búi tóc và mũ hoa
  k.lathe([[0, 33.8], [2.9, 33.8], [2.4, 35.4], [1.7, 37.8], [1.35, 39.8], [0, 40.6]], MARBLE2, 0, 0, -1.0, 18, 0.7);   // khăn trùm sau đầu, rủ xuống vai
  k.cyl(0, 36.2, 0.2, 0.75, 0.85, 1.2, MARBLE, 10);                                      // cổ
  k.sph(0, 38.6, 0.45, 1.45, MARBLE, 1.25, 16);                                          // mặt
  k.cyl(0, 39.9, 0.2, 1.3, 1.5, 0.55, MARBLE2, 16);                                      // mũ hoa
  k.sph(0, 40.9, 0.0, 0.85, MARBLE, 1.15, 12);                                           // búi tóc
  k.sph(0, 40.2, 1.6, 0.26, 0xc8a24a);                                                 // tượng Phật nhỏ trên mũ
}

// ─────────────────────────── chùa Linh Ứng ───────────────────────────
const L_WALL = 0xe9cf8c, L_PILLAR = 0x8e2a1e, L_ROOF = 0x9a4a2c, L_RIDGE = 0x6e3420, L_GOLD = 0xd2a93c, L_STONE = 0xd2c9b4, TOWER = 0xf0ebe0;

/** Mái chùa: mái bốn dốc, bờ nóc, đầu đao cong vút ở bốn góc, đôi rồng chầu mặt nguyệt trên nóc. */
function chuaRoof(k: Kit, x: number, y: number, z: number, w: number, d: number, hh: number, dragons = true) {
  k.pyr(x, y, z, w, d, hh, L_ROOF);
  k.box(x, y + hh * 0.78, z, w * 0.5, hh * 0.24, 0.6, L_RIDGE);                          // bờ nóc
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    // đầu đao: hai đoạn, vểnh mạnh ở mút
    const x1 = x + a * w * 0.47, z1 = z + b * d * 0.47, x2 = x + a * (w * 0.5 + 1.1), z2 = z + b * (d * 0.5 + 1.1);
    k.rod(x + a * w * 0.33, y + hh * 0.3, z + b * d * 0.33, x1, y + 0.15, z1, 0.25, L_RIDGE);
    k.rod(x1, y + 0.15, z1, x2, y + 1.9, z2, 0.22, L_RIDGE);
    k.sph(x2, y + 2.0, z2, 0.3, L_GOLD);
  }
  for (const a of [-1, 1]) k.rod(x + a * w * 0.25, y + hh * 0.9, z, x + a * w * 0.16, y + hh * 1.25, z, 0.22, L_RIDGE);   // hai đầu bờ nóc vểnh
  if (dragons) {
    for (const a of [-1, 1]) {
      k.rod(x + a * w * 0.2, y + hh * 1.02, z, x + a * w * 0.07, y + hh * 1.32, z, 0.28, L_GOLD);
      k.rod(x + a * w * 0.07, y + hh * 1.32, z, x + a * w * 0.03, y + hh * 1.12, z, 0.22, L_GOLD);
    }
    k.disk(x, y + hh * 1.32, z, 0.65, L_GOLD);                                           // mặt nguyệt
  }
}

/** Cây cảnh: thân, tán tròn hai tầng. */
function bonsai(k: Kit, x: number, y: number, z: number, s: number, col = 0x3f6e34) {
  k.cyl(x, y, z, 0.25 * s, 0.35 * s, 2.2 * s, 0x5a4030, 5);
  k.sph(x, y + 2.6 * s, z, 1.6 * s, col, 0.75, 8);
  k.sph(x + 0.6 * s, y + 3.6 * s, z - 0.3 * s, 1.0 * s, col, 0.8, 8);
}

/**
 * Chùa Linh Ứng (Bãi Bụt, Sơn Trà): nền đá trên đồi thấp, tam quan ba cửa vòm, sân có lầu chuông / lầu trống,
 * chính điện tường vàng cột đỏ mái ngói nâu đỏ hai tầng đao cong, tháp Xá Lợi trắng chín tầng bên cạnh.
 */
function linhUng(k: Kit) {
  k.cyl(0, 0, 0, 34, 52, 7, 0x5f7f45, 24);                                                // đồi
  k.cyl(0, 7, 0, 33, 34, 0.6, 0x6a8a4a, 24);
  for (let i = 0; i < 46; i++) {                                                          // rừng quanh sườn
    const a = (i * 0.7548777 % 1) * Math.PI * 2, r = 36 + 13 * ((i * 0.5698 + 0.3) % 1);
    const y = 7 * (52 - r) / 18 - 0.8, s = 0.9 + h(i, 4) * 0.6;
    k.sph(Math.cos(a) * r, y + 2.4 * s, Math.sin(a) * r, 2.6 * s, i % 3 ? 0x3f6a34 : 0x335c2e, 0.85, 7);
  }
  const Y = 7.6;
  k.box(0, Y, 0, 46, 1.4, 42, L_STONE);                                                   // nền chùa
  for (let i = 0; i < 9; i++) k.box(0, Y - 7 + i * 0.85, 30.5 - i * 1.0, 8, 0.85, 1.0, L_STONE);   // bậc đá lên chùa
  // tam quan
  const gz = 19;
  k.box(0, Y + 1.4, gz, 18, 6, 1.6, L_WALL);
  for (const gx of [-6, 0, 6]) {
    const ww = gx ? 2.4 : 3.2;
    k.box(gx, Y + 1.4, gz + 0.85, ww, gx ? 3.2 : 4.0, 0.1, 0x2c221c);
    k.arch(gx, Y + 1.4 + (gx ? 3.2 : 4.0), gz + 0.85, ww / 2, 0.18, L_PILLAR);
  }
  for (const gx of [-9.2, -3, 3, 9.2]) k.box(gx, Y + 1.4, gz + 0.9, 0.9, 6.2, 0.9, L_PILLAR);
  chuaRoof(k, 0, Y + 7.4, gz, 20, 4.4, 2.2, false);
  chuaRoof(k, 0, Y + 9.8, gz, 8, 3.2, 1.8);
  // lầu chuông, lầu trống hai bên sân
  for (const sx of [-1, 1]) {
    const x = sx * 15, z = 9;
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * 2, Y + 1.4, z + b * 2, 0.5, 4.2, 0.5, L_PILLAR);
    k.box(x, Y + 3.2, z, 4.6, 0.3, 4.6, L_WALL);
    sx < 0 ? k.cyl(x, Y + 3.5, z, 0.7, 1.0, 1.4, 0x7a6a3a, 10) : k.cyl(x, Y + 3.5, z, 1.0, 1.0, 1.2, 0x8e2a1e, 10);
    chuaRoof(k, x, Y + 5.6, z, 6, 6, 2.2, false);
    chuaRoof(k, x, Y + 7.6, z, 3.8, 3.8, 1.6, false);
  }
  // chính điện
  const cz = -4;
  k.box(0, Y + 1.4, cz, 22, 1.2, 15, L_STONE);
  k.box(0, Y + 2.6, cz - 0.8, 19, 6.4, 11, L_WALL);
  for (let i = 0; i < 8; i++) k.cyl(-9.1 + i * 2.6, Y + 2.6, cz + 5.6, 0.32, 0.36, 6.4, L_PILLAR, 8);   // hàng cột hiên
  for (const dx of [-5.2, -2.6, 0, 2.6, 5.2]) k.box(dx, Y + 2.6, cz + 4.75, dx ? 1.6 : 2.0, 3.6, 0.15, 0x6a2a1a);   // cửa bức bàn
  k.box(0, Y + 7.6, cz + 4.9, 6, 1.0, 0.2, 0x2a2420);                                     // hoành phi
  k.box(0, Y + 7.75, cz + 5.0, 4.6, 0.7, 0.1, L_GOLD);
  chuaRoof(k, 0, Y + 9, cz, 26, 17, 3.0, false);                                          // mái dưới
  k.box(0, Y + 11.2, cz, 14, 2.8, 8.5, L_WALL);                                           // cổ diêm
  for (let i = 0; i < 6; i++) k.box(-5 + i * 2, Y + 11.7, cz + 4.3, 1.0, 1.4, 0.1, 0x6a2a1a);
  chuaRoof(k, 0, Y + 14, cz, 18, 11.5, 3.6);                                              // mái trên, rồng chầu
  // tháp Xá Lợi: chín tầng bát giác, mỗi tầng một mái đua ngói, chóp đồng
  const tx = 16, tz = -10;
  k.cyl(tx, Y + 1.4, tz, 5.2, 5.6, 1.6, L_STONE, 8);
  let r = 3.9, y = Y + 3;
  for (let i = 0; i < 9; i++) {
    const hh = 3.4 - i * 0.16;
    k.cyl(tx, y, tz, r * 0.96, r, hh, TOWER, 8);
    for (let j = 0; j < 8; j++) {
      const a = (j + 0.5) * Math.PI / 4;
      k.box(tx + Math.sin(a) * r * 0.95, y + hh * 0.25, tz + Math.cos(a) * r * 0.95, r * 0.3, hh * 0.45, 0.15, 0x5a4a3a, a);   // ô cửa vòm
    }
    k.cyl(tx, y + hh, tz, r * 1.02, r * 1.42, 0.55, L_ROOF, 8);                          // mái đua cong ra
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      k.rod(tx + Math.sin(a) * r * 1.38, y + hh + 0.05, tz + Math.cos(a) * r * 1.38, tx + Math.sin(a) * r * 1.62, y + hh + 0.7, tz + Math.cos(a) * r * 1.62, 0.1, L_ROOF);
    }
    y += hh + 0.55; r *= 0.9;
  }
  k.cyl(tx, y, tz, 0.4, 1.1, 1.6, L_GOLD, 8);
  k.sph(tx, y + 2.2, tz, 0.7, L_GOLD);
  k.cyl(tx, y + 2.7, tz, 0.06, 0.22, 3.2, L_GOLD, 6);
  // cây cảnh trong sân, tượng Di Lặc nhỏ giữa sân
  for (const [x, z] of [[-18, 16], [18, 16], [-19, -12], [-8, 13], [8, 13], [19, 2], [-19, 2]]) bonsai(k, x, Y + 1.4, z, 1.1);
  k.cyl(0, Y + 1.4, 9, 1.4, 1.6, 1, L_STONE, 10);
  k.sph(0, Y + 3.1, 9, 1.1, L_GOLD, 1.1, 10);
}

// ─────────────────────────── Cầu Vàng – Bà Nà ───────────────────────────
const ROCK = 0x8c8a80, ROCK2 = 0x77756b, MOSS = 0x6a7458, BRIDGE_GOLD = 0xc9a23a, DECK = 0x8a7a64, FOREST = [0x2f5a2c, 0x3a6a32, 0x284f28, 0x47713a];

/** Cầu Vàng: tham số cung cầu trong khung núi. */
const CV = { cx: 0, cz: -6, r: 48, a0: -1.25, a1: 1.15, deck: 47, width: 3.2 };
/** Mặt sườn núi (khung núi) ở bán kính rr: nón cụt đỉnh r 26 cao 60, chân r 100. */
const slope = (rr: number) => Math.max(0, Math.min(60, 60 * (100 - rr) / 74));

/** Điểm trên cung cầu theo góc a (0 = giữa, mặt núi nhìn về +z): vị trí, hướng ra ngoài, hướng dọc cầu. */
function arcAt(a: number) {
  const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
  const p = new THREE.Vector3(CV.cx, 0, CV.cz).addScaledVector(out, CV.r);
  const along = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  // cầu dốc nhẹ hai đầu (như ảnh: lượn lên xuống theo sườn)
  p.y = CV.deck + 2.2 * Math.sin(a * 1.7);
  return { p, out, along };
}

/** Một bàn tay đá khổng lồ mọc từ sườn núi, lòng bàn tay đỡ mặt cầu, bốn ngón dựng phía ngoài, ngón cái phía trong. */
function hand(k: Kit, a: number, mirror: number) {
  const { p, out, along } = arcAt(a);
  const up = new THREE.Vector3(0, 1, 0);
  const P = (o: number, u: number, al: number) => p.clone().addScaledVector(out, o).addScaledVector(up, u).addScaledVector(along, al * mirror);
  // (ống tròn 10 cạnh, không dùng k.rod 4 cạnh: ngón tay vuông thành cột)
  const rod = (A: THREE.Vector3, B: THREE.Vector3, r: number, col: number) => {
    const g = new THREE.CylinderGeometry(r * 0.94, r, A.distanceTo(B), 10);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, B.clone().sub(A).normalize()));
    const m = A.clone().lerp(B, 0.5);
    k.add(g, col, m.x, m.y, m.z);
  };
  const sph = (A: THREE.Vector3, r: number, col: number, sy = 1) => k.sph(A.x, A.y, A.z, r, col, sy, 9);
  // cẳng tay mọc từ đống đá trên sườn, nghiêng lên tới cổ tay dưới mép ngoài mặt cầu
  const ground = P(4.5, 0, -1); ground.y = slope(Math.hypot(ground.x - CV.cx, ground.z - CV.cz)) - 2;
  const wrist = P(1.2, -6.5, 0);
  rod(ground, wrist, 3.0, ROCK2);
  rod(ground.clone().lerp(wrist, 0.35), wrist, 2.7, ROCK);
  for (let i = 0; i < 9; i++) sph(ground.clone().add(new THREE.Vector3((h(i, a * 10) - 0.5) * 9, (h(i, 7) - 0.3) * 3, (h(i, 9) - 0.5) * 9)), 1.8 + h(i, 3) * 2.2, i % 3 ? ROCK2 : MOSS, 0.7);
  // lòng bàn tay: khối dẹt nằm ngửa ngay dưới mặt cầu
  const palm = P(0, -3.2, 0);
  const g = new THREE.SphereGeometry(1, 12, 8);
  g.scale(4.2, 2.6, 5.2);
  g.applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(out, up, along)));
  k.add(g, ROCK, palm.x, palm.y, palm.z);
  sph(P(-0.5, -4.2, 0), 3.2, MOSS, 0.6);
  // bốn ngón dài thon: gốc ở mép ngoài lòng bàn tay, ba đốt, hơi xoè, đốt trên cong nhẹ vào phía cầu; ngón giữa dài nhất
  const len = [9.5, 11.5, 11, 8.5], spread = [-0.16, -0.05, 0.06, 0.17];
  for (let f = 0; f < 4; f++) {
    const al = -3.3 + f * 2.2;
    let A = P(3.3, -2.2, al), r = 1.05 - f * 0.05;
    for (let s2 = 0; s2 < 3; s2++) {
      const seg = len[f] * [0.42, 0.33, 0.25][s2], lean = [0.15, 0.0, -0.32][s2];
      const B = A.clone().addScaledVector(up, seg).addScaledVector(out, seg * lean).addScaledVector(along, seg * spread[f] * mirror);
      rod(A, B, r, (f + s2) % 3 ? ROCK : ROCK2);
      sph(B, r * 0.92, s2 === 2 && f % 2 ? MOSS : ROCK);
      A = B; r *= 0.86;
    }
    sph(A, r * 1.05, ROCK, 1.35);
  }
  // ngón cái: phía trong cầu, chĩa lên chéo
  const tb = P(-3.6, -3.2, 3.4), tm = P(-4.8, 0.2, 4.6), tt = P(-4.2, 3.4, 4.2);
  rod(tb, tm, 1.35, ROCK2); rod(tm, tt, 1.15, ROCK); sph(tm, 1.3, ROCK); sph(tt, 1.15, ROCK, 1.2);
}

/** Núi Bà Nà phủ rừng, Cầu Vàng uốn cong trên sườn, hai bàn tay đá đỡ cầu. */
function cauVang(k: Kit) {
  k.cyl(0, 0, 0, 26, 100, 60, 0x3d6634, 24, 1, 0.85);
  k.cyl(-60, 0, -40, 20, 70, 48, 0x37602f, 20);                                           // núi phụ phía sau
  for (let i = 0; i < 160; i++) {                                                         // rừng rậm phủ sườn (dãy R2)
    const a = (i * 0.7548777 % 1) * Math.PI * 2, f = (i * 0.5698403 + 0.5) % 1;
    const rr = 24 + 74 * f, x = Math.sin(a) * rr, z = Math.cos(a) * rr * 0.85;
    const s = 2.2 + h(i, 2) * 2.6;
    k.sph(x, slope(rr) + s * 0.5, z, s, FOREST[i % 4], 0.8, 7);
  }
  // mặt cầu: các đoạn nối nhau theo cung, mặt gỗ, hai bên lan can vàng ánh kim
  const N = 34;
  let prev: ReturnType<typeof arcAt> | null = null;
  for (let i = 0; i <= N; i++) {
    const c = arcAt(CV.a0 + (CV.a1 - CV.a0) * (i / N));
    if (prev) {
      const m = prev.p.clone().lerp(c.p, 0.5), seg = prev.p.distanceTo(c.p) + 0.1;
      const g = new THREE.BoxGeometry(CV.width, 0.7, seg);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), c.p.clone().sub(prev.p).normalize()));
      k.add(g, DECK, m.x, m.y - 0.35, m.z);
      const g2 = new THREE.BoxGeometry(CV.width + 0.5, 0.5, seg);
      g2.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), c.p.clone().sub(prev.p).normalize()));
      k.add(g2, BRIDGE_GOLD, m.x, m.y - 0.95, m.z);                                       // dầm vàng hai mép
      for (const sd of [-1, 1]) {
        const A = prev.p.clone().addScaledVector(prev.out, sd * CV.width / 2), B = c.p.clone().addScaledVector(c.out, sd * CV.width / 2);
        k.rod(A.x, A.y + 1.15, A.z, B.x, B.y + 1.15, B.z, 0.09, BRIDGE_GOLD);            // tay vịn
        k.rod(A.x, A.y + 0.55, A.z, B.x, B.y + 0.55, B.z, 0.05, BRIDGE_GOLD);
        k.rod(A.x, A.y, A.z, A.x, A.y + 1.15, A.z, 0.07, BRIDGE_GOLD);                   // cột lan can
      }
    }
    // trụ thép xanh đỡ cầu xuống sườn (thưa)
    if (i % 6 === 3) {
      const rr = Math.hypot(c.p.x - CV.cx, c.p.z - CV.cz) - 1;
      k.rod(c.p.x, c.p.y - 1, c.p.z, c.p.x - c.out.x, slope(rr) - 1, c.p.z - c.out.z, 0.35, 0x3f6a3a);
    }
    prev = c;
  }
  // hai bàn tay (như ảnh: một tay giữa nhịp, một tay gần đầu cầu)
  hand(k, -0.3, 1);
  hand(k, 0.62, -1);
  // ga cáp treo kính mái đỏ ở đầu cầu
  const e = arcAt(CV.a1);
  k.cyl(e.p.x - e.along.x * 8, slope(Math.hypot(e.p.x, e.p.z)) - 2, e.p.z - e.along.z * 8, 9, 10, 14, 0x6f8aa0, 16);
  k.cyl(e.p.x - e.along.x * 8, slope(Math.hypot(e.p.x, e.p.z)) + 12, e.p.z - e.along.z * 8, 6, 9.6, 3, 0xb8402e, 16);
}

// ─────────────────────────── bãi biển Mỹ Khê ───────────────────────────
const UMB = [0xe0453a, 0x2f86d0, 0xf0c030, 0xf4f4f0, 0x2fa07a];
const RING = [0xe8402f, 0xf28a1c, 0xf04f9a, 0xf2d21e, 0x31a5e0];

/** Cây dừa: thân cong nghiêng ra biển từng đoạn, tàu lá xoè rủ, chùm quả. */
function coconut(k: Kit, x: number, y: number, z: number, hh: number, lean: number, i: number) {
  let px = x, py = y, pz = z;
  const dir = h(i, 5) * 1.2 - 0.6;                                                        // nghiêng chếch trái / phải
  for (let s = 1; s <= 6; s++) {
    const t = s / 6, nx = x + Math.sin(dir) * lean * t * t, nz = z + Math.cos(dir) * lean * t * t, ny = y + hh * t;
    k.rod(px, py, pz, nx, ny, nz, 0.32 - 0.1 * t, 0x8a6c4a);
    px = nx; py = ny; pz = nz;
  }
  for (let f = 0; f < 9; f++) {                                                           // tàu lá: hai đoạn, đoạn ngoài rủ
    const a = (f / 9) * Math.PI * 2 + h(i, f) * 0.4, c = Math.cos(a), sn = Math.sin(a);
    const mx = px + sn * 2.4, mz = pz + c * 2.4, my = py + 0.6;
    const ex = px + sn * 4.4, ez = pz + c * 4.4, ey = py - 1.3;
    k.rod(px, py, pz, mx, my, mz, 0.42, f % 2 ? 0x3d7a2c : 0x4a8a34);
    k.rod(mx, my, mz, ex, ey, ez, 0.32, f % 2 ? 0x3d7a2c : 0x4a8a34);
  }
  for (let c = 0; c < 4; c++) k.sph(px + Math.sin(c * 1.6) * 0.45, py - 0.45, pz + Math.cos(c * 1.6) * 0.45, 0.28, 0x6a5a28, 1, 6);
}

/** Ghế nằm phơi nắng (tựa nâng), quay về phía biển (+z). */
function lounger(k: Kit, x: number, y: number, z: number, col: number) {
  k.box(x, y + 0.3, z, 0.75, 0.12, 1.5, col);
  const back = new THREE.BoxGeometry(0.75, 0.12, 0.8);
  back.rotateX(0.75);
  back.translate(0, 0.28, -0.25);
  k.add(back, col, x, y + 0.36, z - 0.72);
  for (const sx of [-0.3, 0.3]) for (const sz of [-0.6, 0.6]) k.box(x + sx, y, z + sz, 0.06, 0.3, 0.06, 0xd8d8d0);
}

/** Dù che nắng: cán, tán nón 8 múi (dù lá: tán tranh nâu). */
function umbrella(k: Kit, x: number, y: number, z: number, col: number) {
  k.cyl(x, y, z, 0.05, 0.05, 2.5, 0xe8e8e0, 5);
  const g = new THREE.ConeGeometry(1.7, 0.7, 8);
  k.add(g, col, x, y + 2.75, z);
  k.sph(x, y + 3.15, z, 0.08, 0xe8e8e0);
}

function beach(k: Kit) {
  const B = DN_SCENE.beach, S = B.sand + 0.01, W = B.sea;
  // cát ướt sát mép nước, vệt cát sẫm
  k.flat(-380, B.z1 - 4, 380, B.z1, S, 0xcdb58a);
  k.flat(-380, B.z1 - 4.4, 380, B.z1 - 4, S + 0.005, 0xd9c49a);
  // sóng: bọt trắng vỗ bờ và các ngọn sóng song song bờ, đứt khúc so le
  for (const [z, ww, col, gap] of [[B.z1 + 0.6, 1.1, 0xf6faf8, 0.15], [B.z1 + 2.2, 0.7, 0xe8f4f2, 0.3], [B.z1 + 6, 0.9, 0xd8eeee, 0.35],
    [B.z1 + 11, 0.8, 0xd0eaea, 0.4], [B.z1 + 18, 0.7, 0xc8e4e6, 0.45], [B.z1 + 27, 0.6, 0xc4e0e4, 0.5]] as const) {
    for (let x = -360, j = 0; x < 360; j++) {
      const len = 8 + h(j, z) * 22;
      if (h(j, z + 1) > gap) {
        k.box(x + len / 2, W - 0.05, z + (h(j, z + 2) - 0.5) * 1.2, len, 0.16, ww, col);
        k.box(x + len / 2, W - 0.12, z + ww * 0.8, len * 0.9, 0.12, ww * 0.9, 0x9cc8cc);   // sườn sóng xanh nhạt phía sau
      }
      x += len + 1 + h(j, z + 3) * 6;
    }
  }
  // hàng dừa dọc bãi (sát phố) và rải rác giữa bãi
  for (let i = 0; i < 26; i++) {
    const x = -B.xMax + (2 * B.xMax) * (i / 25) + (h(i, 1) - 0.5) * 4;
    const z = B.z0 + 2 + h(i, 2) * 6;
    coconut(k, x, B.sand, z, 7 + h(i, 3) * 4, 2 + h(i, 4) * 2.5, i);
  }
  for (let i = 0; i < 8; i++) coconut(k, -70 + i * 20 + h(i, 9) * 6, B.sand, B.z0 + 15 + h(i, 8) * 5, 6 + h(i, 7) * 3, 3, i + 40);
  beachProps(k);
}

/** Đồ trên bãi cát: ghế nằm, dù, khăn tắm, phao, chòi cứu hộ. */
/** `half`: chỉ dựng đồ trong |x| ≤ half. */
function beachProps(k: Kit, half = Infinity) {
  const B = DN_SCENE.beach, W = B.sea;
  // dãy ghế nằm + dù, mỗi dù hai ghế; khăn tắm, phao bơi trên cát
  for (let i = 0; i < 18; i++) {
    const x = -B.xMax + 6 + i * ((2 * B.xMax - 12) / 17), z = B.z0 + 13 + (i % 2) * 1.5;
    if ((x > 60 && z > 88) || Math.abs(x) > half) continue;                                                       // chân núi Ngũ Hành Sơn
    const col = i % 4 === 3 ? 0xb08a50 : UMB[i % UMB.length];
    umbrella(k, x, B.sand, z, col);
    lounger(k, x - 0.9, B.sand, z + 0.6, i % 3 ? 0xf4f2ea : 0x2f86d0);
    lounger(k, x + 0.9, B.sand, z + 0.6, i % 3 ? 0xf4f2ea : 0x2f86d0);
    if (i % 3 === 1) k.box(x + 2.6, B.sand, z + 2.4, 0.9, 0.02, 1.8, UMB[(i + 2) % UMB.length]);   // khăn tắm
    if (i % 2 === 0) k.torus(x + 2.2 + h(i, 6), B.sand + 0.14, z + 4.5, 0.45, 0.15, RING[i % RING.length]);
  }
  // phao bơi nổi trên mặt nước gần bờ, phao tiêu bơi đỏ trắng
  for (let i = 0; i < 16; i++) {
    const x = -80 + i * 10.5 + (h(i, 11) - 0.5) * 5, z = B.z1 + 4 + h(i, 12) * 16; if (Math.abs(x) > half) continue;
    k.torus(x, W + 0.04, z, 0.5, 0.17, RING[i % RING.length]);
  }
  for (let i = 0; i < 12; i++) {
    const x = -88 + i * 16, z = B.z1 + 34; if (Math.abs(x) > half) continue;
    k.sph(x, W, z, 0.45, i % 2 ? 0xe8402f : 0xf4f4f0, 0.8, 8);
  }
  // chòi cứu hộ: bốn chân, sàn, mái đỏ, thang
  for (const x of [-48, 30]) {
    if (Math.abs(x) > half) continue;
    const z = B.z1 - 7, y = B.sand;
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(x + a * 1.2, y, z + b * 1.2, x + a * 0.9, y + 3, z + b * 0.9, 0.09, 0xf4f4f0);
    k.box(x, y + 3, z, 2.4, 0.2, 2.4, 0xc8a070);
    k.box(x, y + 3.2, z - 1.1, 2.2, 0.8, 0.1, 0xe8402f);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.rod(x + a, y + 3.2, z + b, x + a, y + 5, z + b, 0.06, 0xf4f4f0);
    k.pyr(x, y + 5, z, 3, 3, 1, 0xe8402f);
    k.rod(x, y, z + 3, x, y + 3, z + 1.2, 0.08, 0xc8a070);
  }
}

/** Xe ba gác chở hàng (mesh có cột lái, nút CauRong_HangHoa, Auto_Street_21, Auto_Street_13): toạ độ thế giới. */
export const DN_TRIKES: { x: number; z: number; yaw: number }[] = [
  { x: -1.5, z: 1, yaw: Math.PI / 2 },   // CauRong_HangHoa
  { x: 1.6, z: -40, yaw: 0 },            // Auto_Street_21
  { x: 18.8, z: 56, yaw: Math.PI / 2 },  // Auto_Street_13
];

/** Ghi đông cho xe ba gác chở hàng (DN_TRIKES), người dùng 2026-12-20. Chỉ là hình, không va chạm. */
export function buildCartHandles(): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: number, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z).applyMatrix4(m);
    const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    geos.push(g);
  };
  // Xe ba gác chở hàng: cột lái thép đứng ở x −1,3 cục bộ, đỉnh y 1,8 → gắn ghi đông ngang chụp lên đỉnh cột
  for (const c of DN_TRIKES) {
    m.makeRotationY(c.yaw).setPosition(c.x, 4, c.z);
    box(0.08, 0.08, 0.08, -1.3, 1.78, 0, 0x8a8f96);                  // khớp ở đỉnh cột (lấn vào cột)
    box(0.04, 0.04, 0.8, -1.3, 1.8, 0, 0x8a8f96);                    // ghi đông
    for (const sz of [-0.34, 0.34]) box(0.055, 0.055, 0.14, -1.3, 1.8, sz, 0x1c1c1c);   // tay nắm cao su
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'dn-cart-handles';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
