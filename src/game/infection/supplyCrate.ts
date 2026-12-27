import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Hòm đạn của Đại Dịch (theo hom_dan trong bộ zip người dùng gửi 2026-12-26): hòm thép xanh lính bo cạnh, đai cam hai bên,
 * bảng ba viên đạn phát sáng, nắp có gân và huy hiệu tròn. Màu nằm ở đỉnh nên cả hòm chỉ hai lệnh vẽ (thân, phần sáng).
 */
const OLIVE = 0x3c5b48, LID = 0x33413f, STEEL = 0x24303a, INK = 0x10161d, PANEL = 0x3d6b62, STRAP = 0xc8702c, CLASP = 0xa9b4c0, BRASS = 0xd9a441;
const GLOW = new THREE.Color(0.55, 2.1, 1.65);
type P3 = [number, number, number];
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

class Case {
  private body: THREE.BufferGeometry[] = [];
  private lit: THREE.BufferGeometry[] = [];
  /** Xoay cả nhóm chi tiết quanh trục đứng: mặt trước và mặt sau giống nhau. */
  turn = 0;
  private add(g: THREE.BufferGeometry, hex: number | null, at: P3, r: P3 = [0, 0, 0]) {
    const f = g.index ? g.toNonIndexed() : g, n = f.getAttribute('position').count, col = new Float32Array(n * 3);
    f.applyMatrix4(_m.compose(new THREE.Vector3(...at), _q.setFromEuler(_e.set(...r)), new THREE.Vector3(1, 1, 1)));
    if (this.turn) f.rotateY(this.turn);
    for (const a of Object.keys(f.attributes)) if (a !== 'position' && a !== 'normal') f.deleteAttribute(a);
    const pos = f.getAttribute('position');
    for (let i = 0; i < n; i++) {
      if (hex === null) _c.copy(GLOW); else _c.setHex(hex).multiplyScalar(0.72 + 0.28 * Math.min(1, pos.getY(i) / 0.3));   // chân hòm tối hơn vì bám đất
      _c.toArray(col, i * 3);
    }
    f.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (hex === null ? this.lit : this.body).push(f);
  }
  /** Hộp bo cạnh bán kính r; r = 0 là hộp thường cho chi tiết nhỏ. */
  box(hex: number | null, at: P3, w: number, h: number, d: number, r = 0, rot?: P3) { this.add(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), hex, at, rot); }
  rod(hex: number | null, at: P3, r0: number, r1: number, h: number, seg: number, rot?: P3) { this.add(new THREE.CylinderGeometry(r1, r0, h, seg), hex, at, rot); }
  ring(hex: number | null, at: P3, R: number, r: number, rot?: P3) { this.add(new THREE.TorusGeometry(R, r, 6, 28), hex, at, rot); }
  build(): [THREE.BufferGeometry, THREE.BufferGeometry] { const out: [THREE.BufferGeometry, THREE.BufferGeometry] = [mergeGeometries(this.body)!, mergeGeometries(this.lit)!]; for (const g of [...this.body, ...this.lit]) g.dispose(); return out; }
}

/** `children[0]`: hòm; `children[1]`: dấu chỉ xoay phía trên (visuals.ts cho nhấp nhô và quay). */
export function supplyCrate(): THREE.Group {
  const s = new Case(), up = Math.PI / 2;
  s.box(OLIVE, [0, 0.19, 0], 0.61, 0.32, 0.396, 0.03);
  s.box(STEEL, [0, 0.034, 0], 0.65, 0.062, 0.436, 0.014); s.box(STEEL, [0, 0.317, 0], 0.65, 0.026, 0.436, 0.01); s.box(LID, [0, 0.375, 0], 0.65, 0.066, 0.436, 0.018);
  for (const t of [0, Math.PI]) {
    s.turn = t;
    s.box(INK, [0, 0.184, 0.2], 0.374, 0.18, 0.016, 0.006); s.box(PANEL, [0, 0.184, 0.209], 0.346, 0.154, 0.01);
    s.box(null, [0, 0.333, 0.2185], 0.32, 0.008, 0.006);
    for (const x of [-1, 1]) {
      s.box(INK, [x * 0.241, 0.197, 0.198], 0.078, 0.368, 0.05, 0.008); s.box(STRAP, [x * 0.241, 0.186, 0.223], 0.044, 0.21, 0.014, 0.004);
      s.box(CLASP, [x * 0.241, 0.31, 0.229], 0.054, 0.084, 0.02, 0.006); s.box(null, [x * 0.241, 0.318, 0.24], 0.028, 0.02, 0.005);
      for (const y of [0.07, 0.386]) s.rod(CLASP, [x * 0.241, y, 0.226], 0.009, 0.009, 0.008, 6, [up, 0, 0]);
      for (let i = 0; i < 3; i++) s.box(BRASS, [x * (0.092 + i * 0.027), 0.186, 0.217], 0.013, 0.058, 0.008, 0, [0, 0, x * -0.42]);
    }
    for (let j = -1; j <= 1; j++) { s.box(null, [j * 0.041, 0.179, 0.219], 0.024, 0.062, 0.012); s.rod(null, [j * 0.041, 0.2245, 0.219], 0.0125, 0.002, 0.029, 10); s.box(BRASS, [j * 0.041, 0.136, 0.219], 0.028, 0.012, 0.014); }
  }
  s.turn = 0;
  for (const x of [-1, 1]) {
    // Hông: tấm thép có khe và tay xách
    s.box(STEEL, [x * 0.306, 0.178, 0], 0.036, 0.216, 0.3, 0.008);
    for (let j = -2; j < 3; j++) s.box(INK, [x * 0.3245, 0.145, j * 0.046], 0.004, 0.1, 0.022);
    s.box(BRASS, [x * 0.334, 0.25, 0], 0.016, 0.022, 0.19, 0.005); for (const z of [-1, 1]) s.box(STEEL, [x * 0.327, 0.25, z * 0.085], 0.018, 0.026, 0.018);
    s.box(STEEL, [x * 0.245, 0.411, 0], 0.074, 0.014, 0.394, 0.005);
  }
  for (let i = -2; i <= 2; i++) s.box(PANEL, [0, 0.41, i * 0.066], 0.34, 0.012, 0.044, 0.004);
  s.rod(INK, [0, 0.418, 0], 0.076, 0.074, 0.012, 28); s.ring(BRASS, [0, 0.425, 0], 0.07, 0.0085, [up, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s.box(BRASS, [Math.sin(a) * 0.044, 0.4255, Math.cos(a) * 0.044], 0.01, 0.005, 0.034, 0, [0, a, 0]); }
  s.rod(null, [0, 0.429, 0], 0.02, 0.011, 0.012, 8);
  const [body, lit] = s.build(), crate = new THREE.Group(), spin = new THREE.Group(), g = new THREE.Group();
  const steel = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.32 }));
  steel.castShadow = steel.receiveShadow = true;
  crate.add(steel, new THREE.Mesh(lit, new THREE.MeshBasicMaterial({ vertexColors: true })));
  // Dấu chỉ: viên pha lê nhọn chĩa xuống hòm, cùng màu với phần sáng
  const gem = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: GLOW })), cap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.06, 4).translate(0, 0.115, 0), gem.material);
  spin.add(gem, cap);
  g.add(crate, spin);
  return g;
}
