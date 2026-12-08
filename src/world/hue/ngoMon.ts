import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AABB } from '../collision';

/**
 * Cổng Ngọ bên Thủ (Ngự đạo bắc), dựng theo Ngọ Môn – Đại Nội Huế: bệ đá có cửa vòm cuốn, biển "NGỌ MÔN",
 * lầu Ngũ Phụng hai tầng cột son, mái ngói lưu ly vàng cong đầu đao, bờ nóc rồng chầu quả châu, đèn lồng đỏ.
 *
 * Lối đi giữ đúng kích thước cổng cũ (rộng 3,2 m, cao 3,4 m; hộp va chạm cũ trong map_hue.glb vẫn dùng).
 * Bệ dày hơn cổng cũ và lầu phía trên có thêm hộp chặn (NGO_MON_BOXES) để đạn / lựu khớp với hình.
 * Mặt nam (z lớn) nhìn về phía Tấn công, mặt bắc nhìn về khu xuất phát của Thủ.
 */
export const NGO_MON = {
  /** Bệ: x0..x1 giữa hai dãy nhà, z0..z1 (bọc kín tường + tấm mái cũ trong .glb), cao h. */
  base: { x0: -6, x1: 6, z0: -45.05, z1: -42.95, h: 5.6 },
  /** Cửa vòm: nửa rộng (hẹp hơn hộp va chạm 2 cm để mặt cũ trùng chỗ không nhấp nháy), chân vòm, đỉnh vòm. */
  arch: { half: 1.58, spring: 2.6, crown: 3.38, ring: 0.26 },
  /** Lầu tầng 1: cột, mái (nửa rộng W, nửa sâu D, cao mái, cong góc). */
  tier1: { cz: -44, colX: [-4.8, -2.88, -0.96, 0.96, 2.88, 4.8], colZ: 1.6, floor: 5.9, top: 8.3, W: 5.4, D: 2.3, rise: 1.4, curl: 0.45 },
  tier2: { cz: -44, hx: 3.0, hz: 1.35, floor: 9.35, top: 11.0, W: 3.8, D: 2.0, rise: 1.3, curl: 0.4 },
  /** Đèn lồng treo dưới mái tầng 1, hai mặt. */
  lanterns: { x: [-2.88, -0.96, 0.96, 2.88], y: 7.45 },
  /** Cánh cửa gỗ son mở sát vách phía nam (cánh phải trùng chỗ cánh cũ, bọc kín nó). */
  door: { x: 1.5, t: 0.24, z0: -42.95, z1: -40.98, h: 3.22 },
  color: {
    stone: 0x9d9486, stoneDark: 0x6f675b, stoneLight: 0xd3cab8, panel: 0x857c6f,
    lacquer: 0xa3241c, wood: 0x4a2418, glaze: 0xe8b03a, glazeRib: 0xc68b1f, ridge: 0xf1e4c2,
    gold: 0xf0bf4a, plaque: 0x7a1712, lantern: 0xd8342a,
  },
};

const C = NGO_MON.color;

/** Hộp va chạm thêm cho cổng mới (bệ dày hơn, lầu, cánh cửa trái). `shape`: hiện trên radar / chỗ nấp. */
export function ngoMonBoxes(): { boxes: AABB[]; shapes: AABB[] } {
  const { base: b, arch: a, tier1: t1, tier2: t2, door: d } = NGO_MON;
  const B = (minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, kind: AABB['kind'] = 'wall'): AABB =>
    ({ minX, minY, minZ, maxX, maxY, maxZ, kind });
  const left = B(b.x0, 0, b.z0, -1.6, b.h, b.z1), right = B(1.6, 0, b.z0, b.x1, b.h, b.z1);
  const boxes = [
    left, right,
    B(-1.6, 3.4, b.z0, 1.6, b.h, b.z1),                                                        // phần trên cửa vòm
    B(-t1.W + 0.5, b.h, t1.cz - t1.colZ - 0.15, t1.W - 0.5, t1.top, t1.cz + t1.colZ + 0.15),  // thân lầu tầng 1
    B(-t1.W, t1.top, t1.cz - t1.D, t1.W, t1.top + t1.rise, t1.cz + t1.D),                      // mái tầng 1
    B(-t2.W, t1.top + t1.rise, t2.cz - t2.D, t2.W, t2.top + t2.rise, t2.cz + t2.D),            // tầng 2 + mái
    B(-d.x - d.t / 2, 0, d.z0, -d.x + d.t / 2, d.h, d.z1, 'wood'),                              // cánh cửa trái
  ];
  void a;
  return { boxes, shapes: [left, right] };
}

// ─────────────────────────── dựng hình ───────────────────────────

/** Gom hình theo vật liệu, mỗi hình tô màu đỉnh rồi gộp thành một lưới. */
class Kit {
  parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number) {
    const geo = (g.index ? g.toNonIndexed() : g);
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    geo.computeVertexNormals();
    const c = new THREE.Color().setHex(color, THREE.SRGBColorSpace);
    const n = geo.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(geo);
    return geo;
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return this.add(g, color);
  }
  cyl(x: number, y0: number, z: number, r: number, h: number, color: number, seg = 8) {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    g.translate(x, y0 + h / 2, z);
    return this.add(g, color);
  }
  /** Thanh hộp nối hai điểm (gờ mái, đầu đao, nan lưới). */
  beam(a: THREE.Vector3, b: THREE.Vector3, w: number, h: number, color: number) {
    const len = a.distanceTo(b);
    const g = new THREE.BoxGeometry(w, h, len);
    const m = new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0));
    if (Math.abs(b.x - a.x) < 1e-6 && Math.abs(b.z - a.z) < 1e-6) m.lookAt(b, a, new THREE.Vector3(1, 0, 0));
    g.applyMatrix4(m);
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return this.add(g, color);
  }
  /** Hình phẳng (trục x–y) đùn theo z từ z0 tới z1. */
  extrude(shape: THREE.Shape, z0: number, z1: number, color: number) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, z0);
    return this.add(g, color);
  }
  mesh(mat: THREE.Material) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** Vòm cuốn (cung tròn qua hai chân vòm và đỉnh): điểm trên cung từ trái sang phải, nới rộng thêm `grow`. */
function archPoints(half: number, spring: number, crown: number, grow: number, seg = 16): THREE.Vector2[] {
  const s = crown - spring, r = (half * half + s * s) / (2 * s), cy = crown - r;
  const a0 = Math.atan2(spring - cy, half);
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI - a0 - (Math.PI - 2 * a0) * (i / seg);
    pts.push(new THREE.Vector2(Math.cos(a) * (r + grow), cy + Math.sin(a) * (r + grow)));
  }
  return pts;
}

/**
 * Mái chồng diêm kiểu Huế: mái tứ dốc, mép mái cong vồng lên ở bốn góc (curl), nóc dài 2(W−D).
 * Trả về bốn góc mép mái và hai đầu nóc (để gắn gờ, đầu đao).
 */
function hipRoof(kit: Kit, cz: number, y: number, W: number, D: number, rise: number, curl: number, N = 16) {
  const R = Math.max(W - D, 0.2), top = y + rise;
  const eave = (t: number) => y + curl * Math.pow(Math.abs(t), 3);
  const pos: number[] = [];
  const tri = (a: number[], b: number[], c: number[]) => pos.push(...a, ...b, ...c);
  for (const sz of [-1, 1]) {                                   // mặt trước / sau: dải giữa mép cong và nóc
    for (let i = 0; i < N; i++) {
      const t0 = -1 + (2 * i) / N, t1 = -1 + (2 * (i + 1)) / N;
      const e0 = [t0 * W, eave(t0), cz + sz * D], e1 = [t1 * W, eave(t1), cz + sz * D];
      const r0 = [t0 * R, top, cz], r1 = [t1 * R, top, cz];
      if (sz > 0) { tri(e0, e1, r1); tri(e0, r1, r0); } else { tri(e1, e0, r0); tri(e1, r0, r1); }
    }
  }
  for (const sx of [-1, 1]) {                                   // hai mặt hồi: quạt từ đầu nóc xuống mép cong
    const apex = [sx * R, top, cz];
    for (let i = 0; i < N; i++) {
      const s0 = -1 + (2 * i) / N, s1 = -1 + (2 * (i + 1)) / N;
      const e0 = [sx * W, eave(s0), cz + s0 * D], e1 = [sx * W, eave(s1), cz + s1 * D];
      if (sx > 0) tri(e1, e0, apex); else tri(e0, e1, apex);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const roof = new Kit();
  roof.add(g, C.glaze);
  kit.parts.push(...roof.parts);
  const V = (x: number, yy: number, z: number) => new THREE.Vector3(x, yy, z);
  return {
    corners: [V(-W, y + curl, cz - D), V(W, y + curl, cz - D), V(-W, y + curl, cz + D), V(W, y + curl, cz + D)],
    ridge: [V(-R, top, cz), V(R, top, cz)],
    eave, R, top,
  };
}

/** Gờ ngói (nan dọc mặt mái), bờ nóc, bờ dải, đầu đao cong vút. */
function roofTrim(roofKit: Kit, trim: Kit, gold: Kit, r: ReturnType<typeof hipRoof>, cz: number, y: number, W: number, D: number) {
  const { R, top, eave } = r;
  // nan ngói: chạy từ mép mái lên nóc, cách 0,4 m, nổi lên khỏi mặt mái 4 cm
  const step = 0.4;
  for (const sz of [-1, 1]) {
    for (let x = -W + step / 2; x < W; x += step) {
      const t = x / W;
      const a = new THREE.Vector3(x, eave(t) + 0.05, cz + sz * D);
      const b = new THREE.Vector3(Math.max(-R, Math.min(R, t * R)), top + 0.02, cz + sz * 0.02);
      roofKit.beam(a, b, 0.07, 0.06, C.glazeRib);
    }
  }
  // bờ dải (4 cạnh hồi) + bờ nóc
  for (const c of r.corners) trim.beam(c, new THREE.Vector3(Math.sign(c.x) * R, top, cz), 0.22, 0.2, C.ridge);
  trim.beam(new THREE.Vector3(-R - 0.1, top + 0.1, cz), new THREE.Vector3(R + 0.1, top + 0.1, cz), 0.3, 0.3, C.ridge);
  // đầu đao: mũi cong vút ở bốn góc (hai đoạn, lên dần), mũi vàng
  for (const c of r.corners) {
    const sx = Math.sign(c.x), sz = Math.sign(c.z - cz);
    const m1 = c.clone().add(new THREE.Vector3(sx * 0.25, 0.25, sz * 0.35));
    const m2 = m1.clone().add(new THREE.Vector3(sx * 0.12, 0.42, sz * 0.18));
    trim.beam(c, m1, 0.2, 0.18, C.ridge);
    gold.beam(m1, m2, 0.14, 0.14, C.gold);
  }
  // hai đầu bờ nóc: đuôi rồng cuộn (khối vàng nghiêng ra ngoài)
  for (const sx of [-1, 1]) {
    const a = new THREE.Vector3(sx * (R + 0.05), top + 0.25, cz);
    gold.beam(a, a.clone().add(new THREE.Vector3(sx * 0.15, 0.55, 0)), 0.18, 0.3, C.gold);
    gold.beam(a.clone().add(new THREE.Vector3(sx * 0.15, 0.55, 0)), a.clone().add(new THREE.Vector3(-sx * 0.12, 0.8, 0)), 0.14, 0.24, C.gold);
  }
  void y;
}

/** Biển "NGỌ MÔN": nền son, viền vàng, chữ vàng (ảnh vẽ bằng canvas). */
function plaqueTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#7a1712'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#f0bf4a'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 112);
  g.lineWidth = 3; g.strokeRect(20, 20, 472, 88);
  g.fillStyle = '#f6cf63';
  g.font = 'bold 76px "Times New Roman", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('NGỌ MÔN', 256, 68);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Dựng toàn bộ cổng (một nhóm, vài lệnh vẽ). */
export function buildNgoMon(): THREE.Group {
  const { base: b, arch: a, tier1: t1, tier2: t2, lanterns: L, door: d } = NGO_MON;
  const body = new Kit(), roof = new Kit(), gold = new Kit(), lamp = new Kit();
  const zc = (b.z0 + b.z1) / 2;

  // ── Bệ đá có cửa vòm
  // mặt bệ hình chữ U (lỗ vòm mở xuống đất; lỗ khoét chạm mép thì bị bỏ khi chia tam giác)
  const inner = archPoints(a.half, a.spring, a.crown, 0);
  const outline = new THREE.Shape();
  outline.moveTo(b.x0, 0); outline.lineTo(-a.half, 0);
  for (const p of inner) outline.lineTo(p.x, p.y);
  outline.lineTo(a.half, 0); outline.lineTo(b.x1, 0); outline.lineTo(b.x1, b.h); outline.lineTo(b.x0, b.h); outline.closePath();
  body.extrude(outline, b.z0, b.z1, C.stone);
  // gờ chân, gờ đỉnh, gờ giữa
  body.box(b.x0, 0, b.z0 - 0.1, -a.half - 0.02, 0.5, b.z1 + 0.1, C.stoneDark);
  body.box(a.half + 0.02, 0, b.z0 - 0.1, b.x1, 0.5, b.z1 + 0.1, C.stoneDark);
  body.box(b.x0, b.h - 0.3, b.z0 - 0.22, b.x1, b.h, b.z1 + 0.22, C.stoneDark);
  body.box(b.x0, b.h - 0.42, b.z0 - 0.12, b.x1, b.h - 0.3, b.z1 + 0.12, C.stoneLight);
  // vành vòm đá sáng + ô cuốn giả hai bên, cả hai mặt
  for (const [z0, z1] of [[b.z0 - 0.09, b.z0], [b.z1, b.z1 + 0.09]]) {
    const ring = new THREE.Shape();
    const outer = archPoints(a.half, a.spring, a.crown, a.ring);
    ring.moveTo(outer[0].x, 0.5);
    for (const p of outer) ring.lineTo(p.x, p.y);
    ring.lineTo(outer[outer.length - 1].x, 0.5);
    ring.lineTo(a.half, 0.5);
    for (let i = inner.length - 1; i >= 0; i--) ring.lineTo(inner[i].x, inner[i].y);
    ring.lineTo(-a.half, 0.5);
    ring.closePath();
    body.extrude(ring, z0, z1, C.stoneLight);
    // đá đỉnh vòm
    body.box(-0.22, a.crown - 0.05, z0 - 0.03, 0.22, a.crown + a.ring + 0.12, z1 + 0.03, C.stoneLight);
    for (const sx of [-1, 1]) {
      const x0 = sx * 3.2, x1 = sx * 4.8;
      body.box(Math.min(x0, x1), 1.0, z0, Math.max(x0, x1), 3.4, z1, C.panel);
      const blind = new THREE.Shape();
      const bp = archPoints(0.8, 3.4, 3.95, 0, 10);
      blind.moveTo(-0.8, 3.39);
      for (const p of bp) blind.lineTo(p.x, p.y);
      blind.closePath();
      const g = body.extrude(blind, z0, z1, C.panel);
      g.translate(sx * 4.0, 0, 0);
      // khung đá quanh ô
      body.box(Math.min(x0, x1) - 0.12, 0.9, z0 - 0.02, Math.min(x0, x1), 3.5, z1 + 0.02, C.stoneLight);
      body.box(Math.max(x0, x1), 0.9, z0 - 0.02, Math.max(x0, x1) + 0.12, 3.5, z1 + 0.02, C.stoneLight);
      body.box(Math.min(x0, x1) - 0.12, 0.84, z0 - 0.02, Math.max(x0, x1) + 0.12, 0.96, z1 + 0.02, C.stoneLight);
    }
  }

  // ── Biển NGỌ MÔN hai mặt (khung gỗ son viền vàng; chữ là tấm ảnh riêng)
  const plaque = { w: 2.9, h: 0.78, y: 4.45 };
  for (const [face, sz] of [[b.z1, 1], [b.z0, -1]] as const) {
    body.box(-plaque.w / 2 - 0.1, plaque.y - plaque.h / 2 - 0.1, Math.min(face, face + sz * 0.14), plaque.w / 2 + 0.1, plaque.y + plaque.h / 2 + 0.1, Math.max(face, face + sz * 0.14), C.plaque);
    gold.box(-plaque.w / 2 - 0.12, plaque.y + plaque.h / 2 + 0.06, Math.min(face, face + sz * 0.17), plaque.w / 2 + 0.12, plaque.y + plaque.h / 2 + 0.14, Math.max(face, face + sz * 0.17), C.gold);
    gold.box(-plaque.w / 2 - 0.12, plaque.y - plaque.h / 2 - 0.14, Math.min(face, face + sz * 0.17), plaque.w / 2 + 0.12, plaque.y - plaque.h / 2 - 0.06, Math.max(face, face + sz * 0.17), C.gold);
  }

  // ── Sàn lầu + con sơn đỡ (lầu rộng hơn mặt bệ)
  const fz0 = t1.cz - t1.colZ - 0.45, fz1 = t1.cz + t1.colZ + 0.45;
  body.box(-t1.W + 0.3, b.h, fz0, t1.W - 0.3, t1.floor, fz1, C.wood);
  for (const x of t1.colX) for (const [zIn, zOut] of [[b.z0, fz0], [b.z1, fz1]]) {
    body.beam(new THREE.Vector3(x, b.h - 0.9, zIn), new THREE.Vector3(x, b.h - 0.02, zOut + (zOut > zIn ? -0.1 : 0.1)), 0.18, 0.2, C.wood);
  }
  // lan can đá quanh sàn
  for (const z of [fz0 + 0.06, fz1 - 0.06]) {
    body.box(-t1.W + 0.3, t1.floor + 0.55, z - 0.06, t1.W - 0.3, t1.floor + 0.65, z + 0.06, C.stoneLight);
    for (let x = -t1.W + 0.4; x <= t1.W - 0.35; x += 0.45) body.box(x - 0.04, t1.floor, z - 0.04, x + 0.04, t1.floor + 0.55, z + 0.04, C.stoneLight);
  }

  // ── Tầng 1: cột son, xà, tường son lùi vào có cửa sổ lưới vàng
  for (const x of t1.colX) for (const sz of [-1, 1]) body.cyl(x, t1.floor, t1.cz + sz * t1.colZ, 0.14, t1.top - t1.floor, C.lacquer);
  for (const sz of [-1, 1]) {
    const z = t1.cz + sz * t1.colZ;
    body.box(-t1.W + 0.45, t1.top - 0.32, z - 0.14, t1.W - 0.45, t1.top, z + 0.14, C.lacquer);
    gold.box(-t1.W + 0.45, t1.top - 0.4, z - 0.15, t1.W - 0.45, t1.top - 0.32, z + 0.15, C.gold);
    // diềm gỗ chạm giữa các cột (nửa trên)
    for (let i = 0; i < t1.colX.length - 1; i++) {
      const x0 = t1.colX[i] + 0.14, x1 = t1.colX[i + 1] - 0.14;
      body.box(x0, t1.top - 0.75, z - 0.04, x1, t1.top - 0.4, z + 0.04, C.wood);
      for (let x = x0 + 0.15; x < x1; x += 0.22) gold.box(x - 0.02, t1.top - 0.72, z - 0.05, x + 0.02, t1.top - 0.43, z + 0.05, C.gold);
    }
  }
  const wz = t1.colZ - 0.55;
  body.box(-t1.W + 0.6, t1.floor, t1.cz - wz, t1.W - 0.6, t1.top - 0.3, t1.cz + wz, C.lacquer);
  for (const sz of [-1, 1]) for (const x of [-3.84, -1.92, 0, 1.92, 3.84]) {
    const z = t1.cz + sz * (wz + 0.02);
    body.box(x - 0.55, 6.5, Math.min(z, z + sz * 0.04), x + 0.55, 7.7, Math.max(z, z + sz * 0.04), C.wood);
    for (let k = -2; k <= 2; k++) {
      gold.box(x + k * 0.2 - 0.02, 6.5, Math.min(z, z + sz * 0.06), x + k * 0.2 + 0.02, 7.7, Math.max(z, z + sz * 0.06), C.gold);
      gold.box(x - 0.55, 7.1 + k * 0.22 - 0.02, Math.min(z, z + sz * 0.06), x + 0.55, 7.1 + k * 0.22 + 0.02, Math.max(z, z + sz * 0.06), C.gold);
    }
  }

  // ── Mái tầng 1
  const r1 = hipRoof(roof, t1.cz, t1.top, t1.W, t1.D, t1.rise, t1.curl);
  roofTrim(roof, body, gold, r1, t1.cz, t1.top, t1.W, t1.D);

  // ── Tầng 2: thân son có ô lưới vàng, cột góc, mái trên cùng
  body.box(-t2.hx, t1.top + t1.rise - 0.2, t2.cz - t2.hz, t2.hx, t2.top, t2.cz + t2.hz, C.lacquer);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.cyl(sx * (t2.hx + 0.05), t1.top + t1.rise - 0.2, t2.cz + sz * (t2.hz + 0.05), 0.13, t2.top - (t1.top + t1.rise - 0.2), C.lacquer);
  for (const sz of [-1, 1]) {
    const z = t2.cz + sz * t2.hz;
    gold.box(-t2.hx, t2.top - 0.22, Math.min(z, z + sz * 0.05), t2.hx, t2.top - 0.12, Math.max(z, z + sz * 0.05), C.gold);
    for (const x of [-1.8, 0, 1.8]) {
      body.box(x - 0.6, 9.75, Math.min(z, z + sz * 0.04), x + 0.6, 10.6, Math.max(z, z + sz * 0.04), C.wood);
      for (let k = -2; k <= 2; k++) gold.box(x + k * 0.22 - 0.02, 9.75, Math.min(z, z + sz * 0.06), x + k * 0.22 + 0.02, 10.6, Math.max(z, z + sz * 0.06), C.gold);
      gold.box(x - 0.6, 10.15, Math.min(z, z + sz * 0.06), x + 0.6, 10.2, Math.max(z, z + sz * 0.06), C.gold);
    }
  }
  const r2 = hipRoof(roof, t2.cz, t2.top, t2.W, t2.D, t2.rise, t2.curl);
  roofTrim(roof, body, gold, r2, t2.cz, t2.top, t2.W, t2.D);

  // ── Lưỡng long chầu nguyệt trên nóc: đế sen, quả châu, hai rồng uốn hướng vào giữa
  const ry = r2.top + 0.25;
  gold.cyl(0, ry, t2.cz, 0.22, 0.18, C.gold, 10);
  const pearl = new THREE.SphereGeometry(0.28, 14, 10); pearl.translate(0, ry + 0.48, t2.cz); gold.add(pearl, C.gold);
  const flame = new THREE.ConeGeometry(0.1, 0.35, 8); flame.translate(0, ry + 0.9, t2.cz); gold.add(flame, C.gold);
  for (const sx of [-1, 1]) {
    const p = [[1.5, 0], [1.2, 0.35], [0.9, 0.15], [0.6, 0.45]].map(([x, y]) => new THREE.Vector3(sx * x, ry + y, t2.cz));
    for (let i = 0; i < p.length - 1; i++) gold.beam(p[i], p[i + 1], 0.16, 0.2, C.gold);
    const head = new THREE.BoxGeometry(0.3, 0.22, 0.2); head.translate(sx * 0.48, ry + 0.52, t2.cz); gold.add(head, C.gold);
  }

  // ── Đèn lồng đỏ dưới mái tầng 1, hai mặt
  for (const sz of [-1, 1]) for (const x of L.x) {
    const z = t1.cz + sz * (t1.colZ + 0.35);
    body.beam(new THREE.Vector3(x, t1.top + 0.05, z), new THREE.Vector3(x, L.y + 0.42, z), 0.025, 0.025, C.wood);
    const s = new THREE.SphereGeometry(0.3, 12, 8); s.scale(1, 1.3, 1); s.translate(x, L.y, z); lamp.add(s, C.lantern);
    gold.cyl(x, L.y + 0.33, z, 0.16, 0.1, C.gold, 10);
    gold.cyl(x, L.y - 0.43, z, 0.16, 0.1, C.gold, 10);
    gold.beam(new THREE.Vector3(x, L.y - 0.43, z), new THREE.Vector3(x, L.y - 0.8, z), 0.05, 0.05, C.gold);
  }

  // ── Hai cánh cửa gỗ son đinh vàng, mở áp vách phía nam
  for (const sx of [-1, 1]) {
    const x0 = sx * d.x - d.t / 2, x1 = sx * d.x + d.t / 2;
    body.box(x0, 0, d.z0, x1, d.h, d.z1, C.lacquer);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
      const st = new THREE.SphereGeometry(0.045, 6, 4);
      st.translate(sx * d.x - sx * (d.t / 2 + 0.01), 0.45 + k * 0.48, d.z0 + 0.3 + i * 0.45);
      gold.add(st, C.gold);
    }
  }

  const group = new THREE.Group();
  group.name = 'ngo_mon';
  group.add(body.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })));
  const roofMesh = roof.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide }));
  group.add(roofMesh);
  group.add(gold.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.65, emissive: 0x3a2400 })));
  const lamps = lamp.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xb0200c, emissiveIntensity: 0.9 }));
  lamps.castShadow = false;
  group.add(lamps);
  const tex = plaqueTexture();
  if (tex) {
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    for (const [face, sz] of [[b.z1, 1], [b.z0, -1]] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(plaque.w, plaque.h), mat);
      p.position.set(0, plaque.y, face + sz * 0.145);
      if (sz < 0) p.rotation.y = Math.PI;
      group.add(p);
    }
  }
  void zc;
  return group;
}
