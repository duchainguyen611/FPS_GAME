import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MapId } from './mapData';

/**
 * Cảnh nền ngoài bản đồ: các công trình, khu du lịch nổi tiếng của Hà Nội / Sài Gòn dựng bằng khối đơn giản
 * (không va chạm, chịu sương chiều như dãy nhà phía xa). Bản đồ bị bao kín bởi nhà 10–14 m nên công trình
 * được phóng to vừa phải để nhô lên khỏi mái nhà khi nhìn từ trong trận.
 *
 * Mỗi công trình dựng trong khung cục bộ: gốc ở chân công trình, mặt chính nhìn về +Z
 * (khi đặt sẽ tự quay mặt chính về giữa bản đồ).
 */

/** Vùng không đặt nhà cao tầng chung chung (đã có công trình / mặt nước): tâm x, z, bán kính. */
export interface Keepout { x: number; z: number; r: number }

class Kit {
  geos: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4();

  /** Đặt công trình tiếp theo tại (x, z), quay mặt chính về giữa bản đồ (hoặc theo `face` độ), phóng to `s`. */
  place(x: number, z: number, s: number, face?: number) {
    const ry = face !== undefined ? THREE.MathUtils.degToRad(face) : Math.atan2(-x, -z);
    this.m.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
  }

  private push(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, ry = 0) {
    let geo = g.index ? g.toNonIndexed() : g;
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    geo.applyMatrix4(this.m);
    const c = new THREE.Color(color);
    const n = geo.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.geos.push(geo);
  }

  /** Hộp, chân ở y. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, ry = 0) {
    this.push(new THREE.BoxGeometry(w, h, d), col, x, y + h / 2, z, ry);
  }
  /** Trụ / nón cụt, chân ở y; sx, sz kéo dẹt mặt cắt (trụ elip). */
  cyl(x: number, y: number, z: number, rTop: number, rBot: number, h: number, col: number, seg = 12, sx = 1, sz = 1) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    this.push(g, col, x, y + h / 2, z);
  }
  /** Mái chóp 4 mặt (đáy w × d, cao h), chân ở y. */
  pyr(x: number, y: number, z: number, w: number, d: number, h: number, col: number) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
    g.rotateY(Math.PI / 4);
    g.scale(w, h, d);
    this.push(g, col, x, y + h / 2, z);
  }
  /** Mái hai dốc (dọc trục x dài w, sâu d, cao h), chân ở y. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, col: number) {
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    g.rotateY(Math.PI / 2);
    this.push(g, col, x, y, z);
  }
  sph(x: number, y: number, z: number, r: number, col: number, sy = 1, seg = 10) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1));
    if (sy !== 1) g.scale(1, sy, 1);
    this.push(g, col, x, y, z);
  }
  /** Thanh mảnh nối hai điểm (dây văng, giằng). */
  rod(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, col: number) {
    const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1);
    const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 4);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    this.push(g, col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  }
  /** Đĩa tròn dựng đứng (mặt đồng hồ, cửa sổ hoa hồng) nhìn về +Z. */
  disk(x: number, y: number, z: number, r: number, col: number) {
    const g = new THREE.CylinderGeometry(r, r, 0.3, 16);
    g.rotateX(Math.PI / 2);
    this.push(g, col, x, y, z);
  }
  /** Ngôi sao 5 cánh dựng đứng nhìn về +Z (một đỉnh hướng lên), tâm (x, y, z), bán kính đỉnh r, dày d. */
  star(x: number, y: number, z: number, r: number, d: number, col: number) {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.382 : r;
      pts.push(new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
    }
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    this.push(g, col, x, y, z);
  }
  /** Vòm nửa vòng (cầu, cổng): bán kính r, ống dày t, nằm trong mặt phẳng x–y. */
  arch(x: number, y: number, z: number, r: number, t: number, col: number, ry = 0) {
    this.push(new THREE.TorusGeometry(r, t, 5, 14, Math.PI), col, x, y, z, ry);
  }
  /** Mặt nước / bãi cỏ phẳng (không theo khung công trình). */
  flat(x0: number, z0: number, x1: number, z1: number, y: number, col: number) {
    const save = this.m.clone();
    this.m.identity();
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-Math.PI / 2);
    this.push(g, col, (x0 + x1) / 2, y, (z0 + z1) / 2);
    this.m.copy(save);
  }
  disc(x: number, z: number, r: number, y: number, col: number) {
    const save = this.m.clone();
    this.m.identity();
    const g = new THREE.CircleGeometry(r, 28);
    g.rotateX(-Math.PI / 2);
    this.push(g, col, x, y, z);
    this.m.copy(save);
  }
}

// ─────────────────────────── màu ───────────────────────────
const RED_FLAG = 0xda251d, STAR = 0xffde00;
const TILE = 0x7a3a2a, DARKWOOD = 0x4a2e22, WATER = 0x6f8f8c, RIVER = 0x8a7c5e, GRASS = 0x6a8a4a;

function flag(k: Kit, x: number, y: number, z: number, pole: number, size = 1) {
  k.cyl(x, y, z, 0.12 * size, 0.18 * size, pole, 0xd8d8d8, 6);
  k.box(x + 1.6 * size, y + pole - 2.2 * size, z, 3.0 * size, 2.0 * size, 0.1, RED_FLAG);
  // cờ đỏ sao vàng: sao 5 cánh giữa lá cờ, bán kính = 1/5 chiều dài cờ, dày hơn lá cờ để hiện cả hai mặt
  k.star(x + 1.6 * size, y + pole - 1.2 * size, z, 0.6 * size, 0.16, STAR);
}

// ─────────────────────────── Hà Nội ───────────────────────────

/** Cột cờ Hà Nội: ba tầng đế vuông xây gạch + thân bát giác + vọng canh + cờ đỏ sao vàng. */
function cotCo(k: Kit) {
  const B = 0xc8a46a, B2 = 0xb8935a;
  k.box(0, 0, 0, 42, 3.1, 42, B2);
  k.box(0, 3.1, 0, 30, 5.1, 30, B);
  k.box(0, 8.2, 0, 18, 5.3, 18, B2);
  for (const sx of [-1, 1]) k.box(sx * 9.5, 3.1, 0, 2.2, 3.2, 3, 0x3a2e24);         // cửa vòm
  k.cyl(0, 13.5, 0, 3.0, 3.5, 18.2, B, 8);
  for (let i = 0; i < 4; i++) k.box(0, 16 + i * 4, 0, 7.2, 0.8, 0.8, 0x3a2e24, i * Math.PI / 4);  // ô cửa sổ
  k.cyl(0, 31.7, 0, 4.4, 4.0, 2.6, B2, 8);
  k.cyl(0, 34.3, 0, 2.2, 2.2, 1.4, B, 8);
  flag(k, 0, 35.7, 0, 9, 1.2);
}

/** Nhà thờ Lớn Hà Nội: tường đá xám, hai tháp chuông vuông, cửa sổ hoa hồng. */
function nhaThoLon(k: Kit) {
  const S = 0x8e8a84, D = 0x5e5a56;
  k.box(0, 0, -12, 22, 20, 40, S);
  k.gable(0, 20, -12, 40, 22, 8, D);
  for (const sx of [-1, 1]) {
    k.box(sx * 8.5, 0, 9, 9, 32, 9, S);
    k.box(sx * 8.5, 32, 9, 9.6, 1.2, 9.6, D);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.pyr(sx * 8.5 + a * 3.6, 33.2, 9 + b * 3.6, 1.6, 1.6, 3, D);   // tháp nhọn nhỏ ở góc
    k.box(sx * 8.5, 22, 13.55, 3, 6, 0.3, 0x2a2624);                                  // ô cửa chuông
  }
  k.box(0, 0, 8, 8, 24, 7, S);
  k.pyr(0, 24, 8, 8, 7, 5, D);
  k.disk(0, 16, 11.6, 3, 0x3a3f58);
  for (const sx of [-3, 0, 3]) k.box(sx, 0, 11.6, 2.2, 7, 0.4, 0x2a2624);              // ba cửa chính
}

/** Nhà hát Lớn Hà Nội: khối kiểu Pháp màu kem, mái vòm xám giữa, hai cánh. */
function nhaHatLon(k: Kit) {
  const W = 0xe8dcc0, T = 0xc9b98e, R = 0x6a7078;
  k.box(0, 0, 0, 56, 18, 34, W);
  k.box(0, 18, 0, 56, 1.4, 34, T);
  k.box(0, 0, 18, 26, 22, 4, W);                                                       // tiền sảnh
  for (let i = 0; i < 7; i++) k.cyl(-10.5 + i * 3.5, 4, 20.5, 0.7, 0.7, 13, 0xf3ecd8, 8);   // hàng cột
  k.box(0, 0, 20, 24, 4, 3, T);                                                        // bậc thềm
  k.pyr(0, 22, 18, 26, 4, 5, T);
  k.cyl(0, 19.4, -2, 10, 12, 8, R, 16); k.sph(0, 27.4, -2, 10, R, 0.6, 16);            // mái vòm
  k.cyl(0, 33, -2, 1.2, 1.6, 4, 0xd8c070, 8);
  for (const sx of [-1, 1]) { k.box(sx * 22, 19.4, 0, 12, 4, 30, R); k.pyr(sx * 22, 23.4, 0, 12, 30, 3, R); }
}

/** Hồ Gươm: mặt hồ, đảo nhỏ có Tháp Rùa, cầu Thê Húc đỏ dẫn ra Đền Ngọc Sơn. */
function hoGuom(k: Kit, x: number, z: number) {
  k.disc(x, z, 60, 0.05, WATER);
  k.place(x, z + 6, 4.2);
  // Tháp Rùa trên gò đất
  k.sph(0, -0.4, 0, 6, GRASS, 0.25, 12);
  const T = 0xd7cdb0, Dk = 0x3a342a;
  k.box(0, 0.8, 0, 8, 5, 6, T); k.box(0, 5.8, 0, 6, 4, 4.6, T); k.box(0, 9.8, 0, 4.2, 3, 3.4, T);
  for (const sx of [-2.4, 0, 2.4]) k.box(sx, 1.4, 3.05, 1.4, 2.6, 0.2, Dk);
  for (const sx of [-1.4, 1.4]) k.box(sx, 6.4, 2.35, 1.1, 2.2, 0.2, Dk);
  k.box(0, 10.4, 1.75, 1.2, 1.6, 0.2, Dk);
  k.pyr(0, 12.8, 0, 3.6, 3, 2.2, T);
  // Cầu Thê Húc (cong, đỏ) + Đền Ngọc Sơn
  k.place(x - 30, z - 30, 3.0);
  for (let i = 0; i < 5; i++) k.arch(-8 + i * 4, 0, 0, 2.2, 0.35, 0xb0221a);
  k.box(0, 1.8, 0, 20, 0.4, 2.4, 0xb0221a);
  for (let i = 0; i < 9; i++) k.box(-8 + i * 2, 2.2, 1.1, 0.2, 1, 0.2, 0xb0221a);
  k.box(16, 0, 0, 10, 4, 8, 0x9a6a3a); k.pyr(16, 4, 0, 13, 10, 3.5, TILE);             // Đền Ngọc Sơn
  k.box(8, 0, 0, 3, 6, 3, 0xd8c8a0); k.pyr(8, 6, 0, 3.4, 3.4, 1.8, TILE);              // Đài Nghiên, Tháp Bút
}

/** Chùa Một Cột trên hồ vuông. */
function chuaMotCot(k: Kit) {
  k.box(0, -0.2, 0, 22, 0.4, 22, 0x9a9a92);
  k.box(0, 0.05, 0, 19, 0.2, 19, WATER);
  k.cyl(0, 0, 0, 1.1, 1.2, 4.2, 0x8a8478, 10);
  k.box(0, 4.2, 0, 5.6, 0.5, 5.6, DARKWOOD);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 2.6, 4.2, b * 2.6, 0.3, 2.4, 0.3, DARKWOOD);
  k.box(0, 4.7, 0, 4.4, 2, 4.4, 0xa0522d);
  k.pyr(0, 6.4, 0, 7.6, 7.6, 2.6, TILE); k.pyr(0, 8.2, 0, 3.2, 3.2, 1.6, TILE);
  k.cyl(0, 9.6, 0, 0.25, 0.4, 1, 0xd8c070, 6);
  k.box(0, 0, 11.8, 6, 0.5, 1.6, 0x9a9a92);                                            // bậc lên
  for (let i = 0; i < 4; i++) k.box(0, 0.5 + i * 0.5, 9.6 - i * 0.7, 3, 0.5, 0.8, 0x9a9a92);
}

/** Khuê Văn Các (Văn Miếu): bệ gạch bốn cửa vòm + gác gỗ cửa sổ tròn + mái hai tầng. */
function khueVanCac(k: Kit) {
  const Br = 0xb47a52;
  k.box(0, 0, 0, 9, 3.6, 9, Br);
  for (const r of [0, Math.PI / 2]) k.box(0, 0, 0, 9.2, 2.4, 2.2, 0x3a2e24, r);
  k.box(0, 3.6, 0, 10, 0.4, 10, 0xc9b88a);
  k.box(0, 4.0, 0, 6.4, 3.2, 6.4, 0x7a2a1e);
  for (const [dx, dz] of [[0, 3.25], [0, -3.25], [3.25, 0], [-3.25, 0]] as const) {
    const s = 1.1;
    k.box(dx, 5.0, dz, dz ? 2.6 : 0.3, 1.2, dx ? 2.6 : 0.3, 0xd9b84a);                  // cửa sổ tròn (khung)
    k.box(dx * 1.01, 5.25, dz * 1.01, dz ? s : 0.32, s * 0.7, dx ? s : 0.32, 0x2a2420);
  }
  k.pyr(0, 7.2, 0, 10.4, 10.4, 1.8, TILE);
  k.box(0, 8.4, 0, 4.4, 1.2, 4.4, 0x7a2a1e);
  k.pyr(0, 9.6, 0, 7.6, 7.6, 2.2, TILE);
  k.box(0, 0, 6, 26, 0.2, 2, 0x9a9a92);
}

/** Cầu Long Biên vắt qua sông Hồng: trụ đá, dầm thép với các vòm giàn nối tiếp. */
function longBien(k: Kit, z: number, sc: number) {
  k.flat(-320, z - 60, 320, z + 50, 0.04, RIVER);
  k.place(0, z, sc, 0);
  const STEEL = 0x4a3e36;
  const span = 38, n = 11, x0 = -span * (n - 1) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * span;
    k.cyl(x - span / 2, 0, 0, 2.4, 3, 14, 0x8a8278, 8);                                 // trụ cầu
    k.box(x, 14, 0, span, 1.2, 9, STEEL);                                              // mặt cầu
    for (const sz of [-4.2, 4.2]) {
      k.arch(x, 15.2, sz, span / 2 - 0.5, 0.45, STEEL);
      k.arch(x, 15.2, sz, span / 2 - 6, 0.3, STEEL);
      for (let j = -3; j <= 3; j++) k.box(x + j * 5, 15.2, sz, 0.35, Math.max(1, 13.5 * Math.cos((j * 5) / (span / 2) * Math.PI / 2) ** 0.6), 0.35, STEEL);
    }
  }
}

/** Lotte Center Hà Nội: tòa kính cao, đế khối, đỉnh khung hở. */
function lotte(k: Kit) {
  const G = 0x7f97a8, G2 = 0x6a8292, F = 0xb8c0c4;
  k.box(0, 0, 0, 70, 26, 52, 0xb8b6ae);
  k.box(0, 26, 0, 40, 150, 30, G);
  for (let i = -3; i <= 3; i++) k.box(i * 5.6, 26, 15.1, 0.6, 150, 0.4, F);            // gờ đứng
  k.box(0, 176, 0, 36, 34, 27, G2);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * 16, 210, b * 11.5, 3, 14, 3, F);   // khung đỉnh
  k.box(0, 222, 0, 36, 2.5, 27, F);
}

/** Keangnam: tháp chính 72 tầng + hai tháp phụ, mặt cắt bo tròn. */
function keangnam(k: Kit) {
  const G = 0x8aa0b0, F = 0xc8d0d4;
  k.box(0, 0, 0, 110, 22, 50, 0xb4b2ac);
  k.cyl(0, 22, 0, 1, 1, 230, G, 8, 26, 17);
  k.cyl(0, 252, 0, 0.7, 1, 12, F, 8, 26, 17);
  for (const sx of [-1, 1]) { k.cyl(sx * 40, 22, 4, 1, 1, 150, G, 8, 20, 14); k.cyl(sx * 40, 172, 4, 0.8, 1, 6, F, 8, 20, 14); }
}

// ─────────────────────────── Sài Gòn ───────────────────────────

/** Landmark 81: chùm khối kính vuông cao thấp như bó tre, đỉnh có chóp. */
function landmark81(k: Kit) {
  const G = 0x8fa6b8, G2 = 0x7a94a8, F = 0xd0d8dc;
  const hs = [[150, 135, 120], [165, 190, 140], [110, 128, 100]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const h = hs[i][j], x = (j - 1) * 11, z = (i - 1) * 11;
    k.box(x, 0, z, 10.6, h, 10.6, (i + j) % 2 ? G : G2);
    k.box(x, h, z, 11, 1.2, 11, F);
  }
  k.cyl(0, 191, 0, 0.6, 3.5, 22, F, 8);
  k.box(0, 0, 0, 60, 14, 60, 0xb8b6b0);
}

/** Bitexco: tháp búp sen thon dần, sân đáp trực thăng chìa ra. */
function bitexco(k: Kit) {
  const G = 0x7e9cb4, S = 0xc8d0d8;
  k.box(0, 0, 0, 44, 12, 34, 0xb8b6b0);
  k.cyl(0, 12, 0, 13, 15, 60, G, 16, 1, 0.68);
  k.cyl(0, 72, 0, 9.5, 13, 50, G, 16, 1, 0.68);
  k.cyl(0, 122, 0, 3, 9.5, 18, G, 16, 1, 0.68);
  for (let i = 0; i < 6; i++) k.box(Math.cos(i) * 2, 12, 0, 0.5, 110, 0.5, S);
  k.cyl(13, 98, 0, 9, 9, 1.4, S, 20);                                                   // sân đáp trực thăng
  k.cyl(10, 94, 0, 1.5, 3, 4, S, 8);
  k.cyl(0, 140, 0, 0.2, 0.8, 10, S, 6);
}

/** Nhà thờ Đức Bà: gạch đỏ, hai tháp chuông với chóp nhọn xám, cửa sổ hoa hồng. */
function ducBa(k: Kit) {
  const B = 0xb5523b, B2 = 0xa04632, SP = 0x5e6a76;
  k.box(0, 0, -14, 22, 18, 44, B);
  k.gable(0, 18, -14, 44, 22, 7, 0x6a3a30);
  for (const sx of [-1, 1]) {
    k.box(sx * 9, 0, 9, 8.5, 34, 8.5, B2);
    k.box(sx * 9, 34, 9, 9.2, 1, 9.2, 0xd8cfc0);
    k.box(sx * 9, 35, 9, 7, 5, 7, B2);
    k.pyr(sx * 9, 40, 9, 7.4, 7.4, 20, SP);
    k.cyl(sx * 9, 60, 9, 0.15, 0.25, 3, 0xd8d0c0, 6); k.box(sx * 9, 61.6, 9, 1.4, 0.25, 0.25, 0xd8d0c0);   // thánh giá
    k.box(sx * 9, 24, 13.3, 2.6, 6, 0.3, 0x2a2624);
  }
  k.box(0, 0, 8, 9.5, 22, 8, B);
  k.pyr(0, 22, 8, 9.5, 8, 4.5, 0x6a3a30);
  k.disk(0, 15, 12.1, 3.2, 0x2f3a5a);
  for (const sx of [-3, 0, 3]) k.box(sx, 0, 12.1, 2.2, 7, 0.4, 0x2a2624);
  k.box(0, 0, 22, 4, 4, 4, 0xe8e4dc); k.sph(0, 6.5, 22, 1.3, 0xf2f0ea); k.cyl(0, 4, 22, 0.6, 0.9, 2.5, 0xf2f0ea, 8);   // tượng Đức Mẹ
}

/** Bưu điện Thành phố: dãy nhà dài vàng kiểu Pháp, khối giữa có vòm cửa và đồng hồ. */
function buuDien(k: Kit) {
  const Y = 0xe3c27a, Wt = 0xf1e6cc, R = 0x6a6e74;
  k.box(0, 0, 0, 68, 14, 22, Y);
  k.box(0, 14, 0, 68, 1, 22, Wt);
  k.box(0, 15, 0, 66, 4, 20, R);
  k.box(0, 0, 1, 16, 21, 22, Y);
  k.box(0, 21, 1, 16, 1, 22, Wt);
  k.arch(0, 9, 12.1, 5, 0.6, Wt);
  k.box(0, 0, 12.1, 9, 9, 0.3, 0x2a2a30);
  k.disk(0, 17, 12.2, 2.2, 0xf6f2e6); k.disk(0, 17, 12.4, 0.3, 0x222222);
  for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) k.box(i * 4.8, 3, 11.1, 2, 7, 0.3, 0x3a4a3a);   // cửa sổ xanh
  for (const sx of [-1, 1]) { k.box(sx * 31, 0, 1, 6, 17, 22, Y); k.pyr(sx * 31, 17, 1, 6, 22, 3, R); }
}

/** Chợ Bến Thành: hội trường thấp mái xám + tháp đồng hồ ở cửa Nam. */
function benThanh(k: Kit) {
  const W = 0xe6dcc0, R = 0x7a7c80, T = 0xc9b68e;
  k.box(0, 0, -14, 64, 10, 40, W);
  k.gable(0, 10, -14, 64, 40, 7, R);
  k.box(0, 0, 8, 22, 14, 8, W);
  k.box(0, 0, 12, 8, 28, 8, W);
  k.box(0, 28, 12, 8.6, 1, 8.6, T);
  for (const [dx, dz] of [[0, 4.35], [4.35, 0], [-4.35, 0]] as const) {
    k.box(dx, 21, 12 + dz, dz ? 4 : 0.3, 4, dx ? 4 : 0.3, 0xf6f2e6);
    k.box(dx * 1.03, 22.6, 12 + dz * 1.03, dz ? 0.3 : 0.3, 1.4, 0.3, 0x222222);
  }
  k.box(0, 29, 12, 6.5, 4, 6.5, W);
  k.pyr(0, 33, 12, 7.5, 7.5, 3.5, R);
  k.cyl(0, 36.5, 12, 0.15, 0.3, 3, 0x888888, 6);
  k.arch(0, 0, 16.2, 2.6, 0.5, T);
  k.box(0, 0, 16.2, 4.4, 3.6, 0.3, 0x2a2a2a);
}

/** Dinh Độc Lập: khối trắng hiện đại ba tầng với hàng lam đứng, mái đua, bãi cỏ + đài phun nước. */
function dinhDocLap(k: Kit) {
  const Wt = 0xf0eee6, Dk = 0x2a2e34;
  k.box(0, 0, 0, 84, 4, 34, Wt);
  k.box(0, 4, 0, 80, 14, 30, Dk);
  for (let i = 0; i < 40; i++) k.cyl(-39 + i * 2, 4, 15.5, 0.35, 0.35, 14, Wt, 6);     // lam hình đốt tre
  k.box(0, 18, 0, 88, 1.4, 36, Wt);
  k.box(0, 19.4, -4, 30, 5, 18, Wt);
  k.box(0, 24.4, -4, 34, 0.8, 22, Wt);
  flag(k, 0, 25, -4, 10, 1.3);
  k.box(0, 0, 26, 10, 1, 10, 0xb0b0a8); k.cyl(0, 1, 26, 2.8, 3.2, 1, 0xb0c8d0, 12);   // đài phun nước
  k.box(0, -0.2, 30, 90, 0.3, 22, GRASS);
}

/** Trụ sở UBND Thành phố: tòa vàng kiểu Pháp, tháp đồng hồ giữa, hai cánh. */
function ubnd(k: Kit) {
  const Y = 0xe8c46a, Wt = 0xf4ecd8, R = 0x8a4a3a;
  k.box(0, 0, 0, 64, 16, 20, Y);
  k.box(0, 16, 0, 64, 1, 20, Wt);
  k.gable(0, 17, 0, 64, 20, 5, R);
  for (const sx of [-1, 1]) { k.box(sx * 26, 0, 3, 12, 20, 18, Y); k.pyr(sx * 26, 20, 3, 12.6, 18.6, 6, R); }
  k.box(0, 0, 4, 14, 24, 18, Y);
  k.box(0, 24, 4, 8, 12, 8, Y);
  k.disk(0, 31, 8.2, 2.4, 0xf6f2e6); k.disk(0, 31, 8.4, 0.3, 0x222222);
  k.cyl(0, 36, 4, 3, 4.6, 4, R, 8); k.cyl(0, 40, 4, 0.4, 1.2, 4, R, 8);
  flag(k, 0, 44, 4, 6, 0.9);
  for (let i = -6; i <= 6; i++) k.box(i * 4.6, 2, 10.1, 1.8, 10, 0.3, 0xf4ecd8);
  k.box(0, 0, 18, 14, 0.4, 16, GRASS); k.box(0, 0.4, 18, 2.2, 5, 2.2, 0xd8d0c0);        // tượng đài trước
}

/** Bến Nhà Rồng: nhà trắng hai tầng mái ngói đỏ, đôi rồng chầu trên nóc, cột cờ. */
function nhaRong(k: Kit) {
  const Wt = 0xf0ebe0, R = 0xa84a32, G = 0x3e8a5a;
  k.box(0, 0, 0, 40, 6, 18, Wt);
  k.box(0, 6, 0, 36, 5, 16, Wt);
  k.pyr(0, 11, 0, 38, 18, 6, R);
  k.box(0, 0, 9.1, 30, 5, 0.3, 0x7a8a9a);
  for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) {                              // rồng: chuỗi khúc xanh uốn lượn
    k.sph(sx * (3 + i * 1.6), 15.5 + Math.sin(i * 1.3) * 0.9 - i * 0.35, 0, 0.9 - i * 0.07, G, 1, 8);
  }
  k.sph(0, 17.3, 0, 1.2, 0xe8c040, 1, 8);                                               // ngọc giữa đôi rồng
  k.box(-24, 0, 4, 4, 14, 4, Wt);
  flag(k, -24, 14, 4, 10, 1.1);
}

/** Cầu Ba Son: cầu dây văng qua sông Sài Gòn, một trụ tháp cao, dây xòe xuống mặt cầu. */
function baSon(k: Kit) {
  const C = 0xe0e0dc, D = 0x9a9a96;
  const L = 150;
  k.box(0, 10, 0, 16, 1.4, L, D);
  for (let i = -3; i <= 3; i++) if (i) k.cyl(0, 0, i * 28, 1.6, 2, 10, D, 8);
  k.box(0, 0, 0, 6, 62, 4, C);
  k.box(0, 62, 0, 4, 10, 3, C);
  for (const s of [-1, 1]) for (let i = 1; i <= 8; i++) {                              // dây văng (thanh mảnh, xiên)
    k.rod(0, 66 - i * 1.2, 0, 0, 11.4, s * i * 10.5, 0.12, C);
  }
}

// ─────────────────────────── dàn cảnh theo bản đồ ───────────────────────────

/**
 * Dựng cảnh nền cho bản đồ; trả về mesh (1 lệnh vẽ) + các vùng không đặt nhà chung chung,
 * hoặc null nếu bản đồ không có cảnh riêng.
 */
export function buildLandmarks(mapId: MapId): { mesh: THREE.Mesh; keepout: Keepout[] } | null {
  const k = new Kit();
  const keep: Keepout[] = [];
  const at = (x: number, z: number, s: number, fn: (k: Kit) => void, r: number, face?: number) => {
    k.place(x, z, s, face); fn(k); keep.push({ x, z, r });
  };
  if (mapId === 'ha_noi') {
    longBien(k, -150, 1.5);                              // cầu Long Biên qua sông Hồng (bắc)
    at(88, -92, 2.0, cotCo, 45);                         // Cột cờ Hà Nội (đông bắc)
    hoGuom(k, 124, 18);                                  keep.push({ x: 124, z: 18, r: 60 });   // Hồ Gươm, Tháp Rùa (đông)
    at(108, 122, 1.5, nhaHatLon, 45);                     // Nhà hát Lớn (đông nam)
    at(-8, 128, 2.3, nhaThoLon, 45);                     // Nhà thờ Lớn (nam)
    at(-98, 98, 4.2, chuaMotCot, 46);                    // Chùa Một Cột (tây nam)
    at(-128, 18, 4.6, khueVanCac, 42);                   // Văn Miếu – Khuê Văn Các (tây)
    at(-185, -62, 0.62, keangnam, 45);                   // Keangnam (tây, xa)
    at(-118, -128, 0.62, lotte, 40);                     // Lotte Center (tây bắc)
  } else if (mapId === 'sai_gon') {
    k.flat(-330, -260, 330, -64.5, 0.04, 0x5f7f7a);                                      // sông Sài Gòn phía bắc
    keep.push({ x: 0, z: -150, r: 70 });
    at(95, -165, 0.85, landmark81, 45);                  // Landmark 81 (bên kia sông, đông bắc)
    at(-40, -178, 1.35, baSon, 0, 0);                    // cầu Ba Son vắt qua sông
    at(-118, -100, 2.4, nhaRong, 0);                     // Bến Nhà Rồng (bờ sông, tây bắc)
    at(150, 20, 0.95, bitexco, 40);                      // Bitexco (đông)
    at(-125, -8, 1.45, ducBa, 45);                       // Nhà thờ Đức Bà (tây)
    at(-118, 78, 2.0, buuDien, 70);                      // Bưu điện Thành phố (tây nam)
    at(-48, 128, 1.7, dinhDocLap, 70);                   // Dinh Độc Lập (nam)
    at(52, 125, 2.0, benThanh, 55);                      // Chợ Bến Thành (nam)
    at(122, 92, 1.7, ubnd, 55);                          // UBND Thành phố (đông nam)
  } else return null;
  const geo = mergeGeometries(k.geos)!;
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'landmarks';
  return { mesh, keepout: keep.filter((p) => p.r > 0) };
}
