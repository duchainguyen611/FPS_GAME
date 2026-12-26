import * as THREE from 'three';
import { surface, TILE, type Skin } from '../coLang/textures';
import { mineSurface, MINE_TILE } from './textures';
import { hash, Kit, noise, type Layer, type V3 } from '../saPa/kit';
import { holes, KV, LINK, pieceRect, room, ROOMS, SHIFT, toWorld, type Piece } from './layout';

/**
 * Hình mỏ Khe Vọng (Diem_Nong_Vuc_Da_5P.md mục 05, 12): mỏ lộ thiên hư cấu giữa vách đá, chiều mưa vừa tạnh.
 * Khối nào cũng lấy số đo từ layout.ts (cùng nguồn với va chạm); vách đá chỉ lồi ra phía ngoài tường vô hình.
 */
const COAL = 0xb4b6ba, ROCK = 0xa9b2bc, STEEL = 0x55616c, RUST = 0x9a6244, YELLOW = 0xe8b23a, DARK = 0x2b3138, CONC = 0xa9b0b2, LAMP = 0xffc27a, BRONZE = 0x8d7440;
const O4 = [[0, 0], [0, 0], [0, 0], [0, 0]];

/** Tấm nằm, UV theo mét. */
const slab = (k: Kit, l: Layer, x0: number, z0: number, x1: number, z1: number, y: number, hex: number) =>
  k.quad(l, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], hex);
/** Sọc vàng đen báo nguy hiểm dọc một mép. */
function hazard(k: Kit, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) {
  const X = x1 - x0 > z1 - z0, len = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 0.5));
  for (let i = 0; i < n; i++) { const a = (i / n) * len, b = ((i + 1) / n) * len; if (X) k.box('plain', x0 + a, y0, z0, x0 + b, y1, z1, i % 2 ? 0x23262a : YELLOW, { skip: 'bew' }); else k.box('plain', x0, y0, z0 + a, x1, y1, z0 + b, i % 2 ? 0x23262a : YELLOW, { skip: 'bns' }); }
}

/** Màu vách theo độ cao: xen vỉa than sẫm như vách mỏ lộ thiên. */
const seam = (y: number) => (y > 3.2 && y < 4.7 ? 0x4c5056 : y > 8.6 && y < 9.8 ? 0x5a5c60 : y > 12.5 ? 0xb5b0a6 : ROCK);
/**
 * Vách đá hai bên cổng (mặt trong quay về `-nz`): sát cổng phẳng để không hở, càng xa cổng càng lồi lõm.
 * `edge` là mép cổng, `far` là đầu kia (chạy lố ra sau vách bên cho kín góc).
 */
function gateCliff(k: Kit, edge: number, far: number, z: number, nz: number, top: number, seed: number) {
  const len = Math.abs(far - edge), U = Math.ceil(len / 2.2), V = 8;
  const at = (i: number, j: number): V3 => {
    const u = i / U, x = edge + (far - edge) * u, t = j / V, m = Math.min(1, (u * len) / 5), h = top * (0.8 + 0.4 * noise(x * 0.09, z * 0.09, seed)) * (0.6 + 0.4 * m);
    return [x, j === 0 ? -0.4 : h * t + (hash(i, j, seed) - 0.5) * 0.8 * m, z + nz * m * (0.1 + Math.floor(t * 3 + 0.001) * 1.4 + t * 1.8 + (j ? noise(x * 0.35, j * 1.7, seed + 1) * 1.7 : 0))];
  };
  const flip = (far - edge) * nz > 0;
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), uv = [a, b, c, d].map((p) => [p[0], p[1]]), s = 0.62 + 0.38 * Math.min(1, (j + 1) / 4) + (hash(i, j, seed + 2) - 0.5) * 0.16;
    if (flip) k.quad('stone', b, a, d, c, [uv[1], uv[0], uv[3], uv[2]], seam(c[1]), [s, s, s, s]); else k.quad('stone', a, b, c, d, uv, seam(c[1]), [s, s, s, s]);
  }
}
/** Vách đá dựng bậc: chạy từ a tới b theo mặt trong, chỉ lồi ra ngoài theo (nx, nz). */
function cliff(k: Kit, ax: number, az: number, bx: number, bz: number, nx: number, nz: number, top: number, seed: number) {
  const len = Math.hypot(bx - ax, bz - az), U = Math.max(2, Math.ceil(len / 2.2)), V = 9;
  const at = (i: number, j: number): V3 => {
    const u = i / U, t = j / V, x = ax + (bx - ax) * u, z = az + (bz - az) * u, h = top * (0.82 + 0.36 * noise(x * 0.09, z * 0.09, seed));
    const step = Math.floor(t * 3 + 0.001) * 2.1, out = 0.12 + step + t * 2.6 + noise(x * 0.35 + 9, z * 0.35 + j * 1.7, seed + 1) * (j ? 1.9 : 0.25);
    return [x + nx * out, j === 0 ? -0.4 : h * t + (hash(i, j, seed) - 0.5) * 0.9, z + nz * out];
  };
  // Mặt quay vào trong sân: thứ tự đỉnh tuỳ hướng chạy
  const flip = (bx - ax) * nz - (bz - az) * nx > 0;
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), uv = [a, b, c, d].map((p) => [p[0] + p[2], p[1] * 1.0]), s = 0.62 + 0.38 * Math.min(1, (j + 1) / 4) + (hash(i, j, seed + 2) - 0.5) * 0.16;
    if (flip) k.quad('stone', b, a, d, c, [uv[1], uv[0], uv[3], uv[2]], seam(c[1]), [s, s, s, s]); else k.quad('stone', a, b, c, d, uv, seam(c[1]), [s, s, s, s]);
  }
}

function piece(k: Kit, stage: number, p: Piece) {
  const r = pieceRect(stage, p), { minX: x0, maxX: x1, minZ: z0, maxZ: z1 } = r, w = x1 - x0, d = z1 - z0;
  if (p.kind === 'floor') {
    if (p.top > 0) {   // đảo khô: bệ bê tông, mép sơn vàng
      k.box('granite', x0, 0, z0, x1, p.top, z1, CONC, { skip: 'bt' });
      slab(k, 'granite', x0, z0, x1, z1, p.top, 0xc6cccc);
      for (const z of [z0, z1]) hazard(k, x0, Math.min(z, z === z0 ? z0 : z1 - 0.18), x1, z === z0 ? z0 + 0.18 : z1, p.top - 0.02, p.top + 0.012);
      return;
    }
    if (p.name === 'bridge') { slab(k, 'deck', x0, z0, x1, z1, 0.004, 0xb99a78); for (const z of [z0, z1 - 0.12]) k.box('iron', x0, -0.35, z, x1, 0.03, z + 0.12, STEEL); return; }
    const walk = p.name === 'walk' || p.name === 'link';
    slab(k, walk ? 'granite' : 'dirt', x0, z0, x1, z1, 0, walk ? 0x9ca4a8 : stage === 3 ? 0x9fb0b4 : stage === 5 ? 0xb8b4b2 : COAL);
    return;
  }
  if (p.kind === 'paint') { k.box(p.name === 'rail' ? 'iron' : 'deck', x0, 0, z0, x1, p.top, z1, p.name === 'rail' ? 0x9aa3a8 : 0x5c4a3a, { skip: 'b' }); return; }
  if (p.kind === 'ramp') {
    const up = p.slope > 0, ya = up ? 0 : p.top, yb = up ? p.top : 0;
    k.quad('granite', [x0, ya, z1], [x1, yb, z1], [x1, yb, z0], [x0, ya, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], 0xb4baba);
    const hi = up ? x1 : x0, lo = up ? x0 : x1;
    for (const z of [z0, z1]) { const f = (z === z1) === up; if (f) k.tri('granite', [lo, 0, z], [hi, 0, z], [hi, p.top, z], [lo, 0], [hi, 0], [hi, p.top], CONC); else k.tri('granite', [hi, 0, z], [lo, 0, z], [hi, p.top, z], [hi, 0], [lo, 0], [hi, p.top], CONC); }
    return;
  }
  if (p.kind !== 'solid') return;
  const y1 = p.top;
  if (p.name === 'shed') {   // nhà cân: vách tôn sóng, khung thép, dải kính sáng, mái dốc nhẹ
    k.box('plain', x0 + 0.03, 0, z0 + 0.03, x1 - 0.03, y1 - 0.05, z1 - 0.03, 0x41616b, { ao: 0.6, skip: 'bt' });
    for (let x = x0 + 0.2; x < x1; x += 0.4) for (const z of [z0, z1 - 0.03]) k.box('plain', x, 0, z, x + 0.16, y1 - 0.1, z + 0.03, 0x547885, { ao: 0.6, skip: 'b' });
    for (let z = z0 + 0.2; z < z1; z += 0.4) for (const x of [x0, x1 - 0.03]) k.box('plain', x, 0, z, x + 0.03, y1 - 0.1, z + 0.16, 0x547885, { ao: 0.6, skip: 'b' });
    k.box('iron', x0, y1 - 0.18, z0, x1, y1, z1, RUST, { skip: 'b' });
    for (const [a, c] of [[x0, z0], [x1 - 0.2, z0], [x0, z1 - 0.2], [x1 - 0.2, z1 - 0.2]]) k.box('iron', a, 0, c, a + 0.2, y1 - 0.18, c + 0.2, RUST, { skip: 'b' });
    for (const z of [z0 - 0.012, z1 + 0.012]) for (const x of [x0 + 1.2, x0 + 3.2, x0 + 5.2]) { const a: V3[] = [[x, 2.1, z], [x + 1.4, 2.1, z], [x + 1.4, 2.9, z], [x, 2.9, z]]; const q = z < z0 ? [a[1], a[0], a[3], a[2]] : a; k.quad('glow', q[0], q[1], q[2], q[3], O4, 0x8a5a2c); }
    return;
  }
  if (p.name === 'belt') {   // băng tải: khung thép, con lăn, than trên mặt
    k.box('iron', x0, 0, z0, x1, y1 - 0.14, z1, 0x6e5a48, { ao: 0.6, skip: 'b' }); k.box('plain', x0 + 0.12, y1 - 0.14, z0, x1 - 0.12, y1 - 0.03, z1, 0x1f2226, { skip: 'b' });
    for (const x of [x0, x1 - 0.12]) hazard(k, x, z0, x + 0.12, z1, y1 - 0.14, y1);
    for (let i = 0; i < 26; i++) { const x = x0 + 0.4 + hash(i, stage) * (w - 0.8), z = z0 + 0.3 + hash(i, 7) * (d - 0.6), s = 0.08 + hash(i, 9) * 0.1; k.box('plain', x - s, y1 - 0.05, z - s, x + s, y1 - 0.03 + s * 0.4, z + s, 0x17191c, { skip: 'b' }); }
    return;
  }
  if (p.name === 'brake') {   // trụ hãm: khối bê tông bọc thép, sọc vàng đen; đèn trạng thái do VucDaVisuals vẽ
    k.box('granite', x0, 0, z0, x1, y1, z1, CONC, { ao: 0.7, skip: 'b' });
    for (const y of [0.25, 2.2]) k.box('iron', x0 - 0.03, y, z0 - 0.03, x1 + 0.03, y + 0.22, z1 + 0.03, RUST);
    for (const [a, b, c, e] of [[x0 - 0.02, z0 - 0.02, x1 + 0.02, z0], [x0 - 0.02, z1, x1 + 0.02, z1 + 0.02], [x0 - 0.02, z0, x0, z1], [x1, z0, x1 + 0.02, z1]]) hazard(k, a, b, c, e, 1.1, 1.6);
    return;
  }
  if (p.name === 'shelter') {   // bệ đá trú: bia đá viền đồng, hình khiên sáng ở mặt sau (phía người chơi)
    k.box('granite', x0, 0, z0, x1, y1, z1, 0xc9ccc4, { ao: 0.66, skip: 'b' });
    k.box('bronze', x0 - 0.05, y1 - 0.3, z0 - 0.05, x1 + 0.05, y1 + 0.02, z1 + 0.05, BRONZE); k.box('bronze', x0 - 0.05, 0, z0 - 0.05, x1 + 0.05, 0.3, z1 + 0.05, BRONZE, { skip: 'b' });
    const cx = (x0 + x1) / 2, z = z1 + 0.02, y = 1.9, S: [number, number][] = [[-0.62, 0.62], [0.62, 0.62], [0.62, -0.05], [0, -0.85], [-0.62, -0.05]];
    S.forEach((a, i) => { const b = S[(i + 1) % S.length]; k.log('glow', [cx + a[0], y + a[1], z], [cx + b[0], y + b[1], z], 0.05, 5, 0x58c8b4, -1); });
    k.log('glow', [cx - 0.3, y + 0.05, z], [cx - 0.05, y - 0.25, z], 0.045, 5, 0x58c8b4, -1); k.log('glow', [cx - 0.05, y - 0.25, z], [cx + 0.35, y + 0.35, z], 0.045, 5, 0x58c8b4, -1);
    return;
  }
  if (p.name === 'guard') { k.box('iron', x0, 0, z0, x1, y1, z1, STEEL, { ao: 0.75, skip: 'b' }); hazard(k, x0 - 0.01, z0, x1 + 0.01, z1, y1 - 0.14, y1 + 0.01); return; }
  // Tường chắn, lan can bê tông
  k.box('granite', x0, 0, z0, x1, y1, z1, CONC, { ao: 0.72, skip: 'b' });
  if (w > d) k.box('iron', x0, y1, z0 - 0.04, x1, y1 + 0.06, z1 + 0.04, RUST); else k.box('iron', x0 - 0.04, y1, z0, x1 + 0.04, y1 + 0.06, z1, RUST);
}

/** Cột đèn mỏ cao 6 m, chụp sáng. */
function lamp(k: Kit, x: number, z: number, dx: number, h = 6) {
  k.log('iron', [x, 0, z], [x, h, z], 0.08, 7, STEEL, -1); k.log('iron', [x, h, z], [x + dx * 1.3, h + 0.25, z], 0.05, 6, STEEL, -1);
  k.lathe('iron', x + dx * 1.3, h - 0.02, z, [[0.34, 0], [0.1, 0.28]], 10, 0x3a4148); k.lathe('glow', x + dx * 1.3, h - 0.08, z, [[0, 0], [0.26, 0.06]], 10, LAMP);
}
/** Giàn băng tải chéo trên vách (nền trời). */
function gantry(k: Kit, x: number, z: number, dir: number, y = 15) {
  const b: V3 = [x + dir * 26, y + 9, z - 6], a: V3 = [x, y, z];
  k.log('iron', a, b, 0.5, 4, 0x4d4a48, -1); k.log('iron', [a[0], a[1] + 1.4, a[2]], [b[0], b[1] + 1.4, b[2]], 0.12, 4, RUST, -1);
  for (let i = 0; i <= 8; i++) { const t = i / 8, px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t, pz = a[2] + (b[2] - a[2]) * t; k.log('iron', [px, py, pz], [px, py + 1.4, pz], 0.06, 4, RUST, -1); if (i % 4 === 0) for (const s of [-1, 1]) k.log('iron', [px, py, pz], [px + s * 1.8, py - 16, pz + s], 0.16, 5, 0x4d4a48, -1); }
  k.box('plain', b[0] - 2.4, b[1] - 1, b[2] - 2, b[0] + 2.4, b[1] + 3.4, b[2] + 2, 0x5b6870); k.box('glow', b[0] - 1.4, b[1] + 1, b[2] + 2.01, b[0] + 1.4, b[1] + 1.9, b[2] + 2.04, 0xb8782e);
}
/** Toa than nằm trên bậc vách. */
function wagon(k: Kit, x: number, y: number, z: number) {
  k.box('iron', x - 1.9, y + 0.7, z - 1.1, x + 1.9, y + 2.2, z + 1.1, RUST, { ao: 0.6 }); k.pillow('plain', x - 1.7, y + 1.9, z - 0.95, x + 1.7, y + 2.8, z + 0.95, 0x17191c);
  for (const sx of [-1.2, 1.2]) for (const sz of [-0.9, 0.9]) k.log('iron', [x + sx, y + 0.45, z + sz - 0.1], [x + sx, y + 0.45, z + sz + 0.1], 0.42, 10, 0x33383c, 0x33383c);
}

/** Biển tên sân trên cổng (canvas riêng, chữ Việt đủ dấu). */
function signs(): THREE.Mesh {
  const W = 1024, H = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H * 5;
  const g = cv.getContext('2d')!, pos: number[] = [], uv: number[] = [], nor: number[] = [];
  ROOMS.forEach((r, i) => {
    g.fillStyle = '#1d2a31'; g.fillRect(0, i * H, W, H); g.strokeStyle = '#e8b23a'; g.lineWidth = 6; g.strokeRect(8, i * H + 8, W - 16, H - 16);
    g.fillStyle = '#f3e6c4'; g.font = '700 58px "Be Vietnam Pro", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`SÂN ${r.id} · ${r.name.toUpperCase()}`, W / 2, i * H + H / 2 + 3, W - 50);
    // Sân đầu treo ở tường sau lưng, sân khác treo trên cổng vào, mặt quay về phía người tới
    const z = i ? toWorld(r.id, 0, 0).z + LINK.len + 0.32 : toWorld(1, 0, r.depth).z + 0.34, y = i ? 4.5 : 6.4, w = 3.6, h = 0.45, v0 = 1 - (i + 1) / 5, v1 = 1 - i / 5;
    const q = [[-w, y - h, 0, v0], [w, y - h, 1, v0], [w, y + h, 1, v1], [-w, y + h, 0, v1]];
    for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(q[j][0], q[j][1], z); uv.push(q[j][2], q[j][3]); nor.push(0, 0, 1); }
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const m = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 }); m.name = 'sign';
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'khevong-sign';
  return mesh;
}

function scenery(k: Kit) {
  for (const r of ROOMS) {
    const s = r.id, a = toWorld(s, 0, 0), b = toWorld(s, r.width, r.depth), top = s === 5 ? 22 : s === 3 ? 17 : 14, out = 9;
    cliff(k, a.x, a.z + (s === 1 ? out : 0.2), a.x, b.z - (s === 5 ? out : 0.2), -1, 0, top, s * 10); cliff(k, b.x, a.z + (s === 1 ? out : 0.2), b.x, b.z - (s === 5 ? out : 0.2), 1, 0, top, s * 10 + 3);
    // Vách hai đầu sân, chừa lối 8 m
    const g = LINK.half;
    for (const [z, nz, open] of [[a.z, 1, s > 1], [b.z, -1, s < 5]] as const) {
      const t = s === 5 && nz < 0 ? 26 : top;
      if (!open) { cliff(k, a.x - out, z + nz * 0.25, b.x + out, z + nz * 0.25, 0, nz, t, s * 10 + 5 + nz); continue; }
      // Hành lang nối: mặt đá hai bên cổng vuông vức để không hở
      for (const sx of [-1, 1]) {
        gateCliff(k, sx * g, (sx < 0 ? a.x : b.x) + sx * out, z + nz * 0.25, nz, top, s * 10 + 6 + sx + nz);
        cliff(k, sx * (g + 0.15), z, sx * (g + 0.15), z + nz * (LINK.len / 2 + 0.1), sx, 0, 7.5, s * 10 + 8 + sx + nz);
      }
      // Khung cổng thép
      for (const sx of [-1, 1]) k.box('iron', sx * (g + 0.02) - 0.22, 0, z - 0.3, sx * (g + 0.02) + 0.22, 5.2, z + 0.3, RUST, { skip: 'b' });
      k.box('iron', -g - 0.24, 3.9, z - 0.3, g + 0.24, 5.1, z + 0.3, 0x6b4a38); hazard(k, -g, z - 0.32, g, z + 0.32, 3.86, 4.0);
      for (const sx of [-2.6, 2.6]) k.lathe('glow', sx, 3.6, z + nz * -0.1, [[0, 0], [0.14, 0.1], [0, 0.24]], 8, 0xff8a3a);
    }
    const n = s === 4 ? 6 : 3;
    for (let i = 0; i < n; i++) { const z = a.z - ((i + 0.5) / n) * r.depth; lamp(k, a.x + 0.35, z, 1); lamp(k, b.x - 0.35, z, -1); }
    // Than vụn, đá dưới chân vách
    for (let i = 0; i < 90; i++) { const sd = i % 2 ? -1 : 1, x = (sd < 0 ? a.x + 0.4 : b.x - 0.4) - sd * hash(i, s) * 1.1, z = a.z - hash(i, s, 4) * r.depth, q = 0.05 + hash(i, s, 5) * 0.13; k.pillow('plain', x - q, -q * 0.4, z - q, x + q, q * 1.1, z + q, i % 3 ? 0x1c1f23 : 0x4a525a); }
  }
  // Nền trời: giàn băng tải, toa than, cờ trên tháp
  gantry(k, -36, toWorld(1, 0, 20).z, -1); gantry(k, 40, toWorld(2, 0, 20).z, 1, 13); gantry(k, -26, toWorld(4, 0, 40).z, -1, 14); gantry(k, 28, toWorld(4, 0, 75).z, 1, 14);
  for (const [s, x, y, h] of [[2, -5.5, 30, 6.2], [2, -5.5, 25.5, 6.2], [1, 53, 14, 6.4], [4, 33.5, 60, 6.3]] as const) { const p = toWorld(s, x, y); wagon(k, p.x, h, p.z); }
  // Nhà bơm số 6: ống lớn và máy bơm sát vách
  for (const sx of [-1, 1]) {
    const p = toWorld(3, 25 + sx * 24.2, 30), z = p.z;
    k.log('iron', [p.x + sx * 0.6, 3.4, toWorld(3, 0, 2).z], [p.x + sx * 0.6, 3.4, toWorld(3, 0, 42).z], 0.62, 14, 0x7a5a48, -1);
    for (let i = 0; i < 9; i++) { const q = toWorld(3, 0, 4 + i * 4.6).z; k.log('iron', [p.x + sx * 0.6, 3.4, q], [p.x + sx * 0.6, 3.4, q - 0.3], 0.76, 14, 0x4e7370, 0x4e7370); }
    k.log('iron', [p.x + sx * 0.6, 3.4, z], [p.x + sx * 0.6, 14, z], 0.5, 12, 0x7a5a48, -1);
  }
  // Giếng Thiên Đồng: các bậc lan can đèn cao dần quanh vách, vành trống đồng trên vách sau
  for (const h of [9, 14.5]) for (const sx of [-1, 1]) { const x = sx * 34.5, z0 = toWorld(5, 0, 4).z, z1 = toWorld(5, 0, 47).z; k.box('iron', Math.min(x, x + sx * 3), h, z1, Math.max(x, x + sx * 3), h + 0.25, z0, 0x4d4a48); k.log('iron', [x, h + 1.1, z0], [x, h + 1.1, z1], 0.05, 5, RUST, -1); for (let i = 0; i < 7; i++) { const z = z0 + ((z1 - z0) * (i + 0.5)) / 7; k.log('iron', [x, h + 0.2, z], [x, h + 1.1, z], 0.04, 4, RUST, -1); k.lathe('glow', x, h + 1.15, z, [[0, 0], [0.12, 0.1], [0, 0.24]], 6, LAMP); } }
  const back = toWorld(5, 32, 48).z - 1.1;
  for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2, b = ((i + 0.86) / 56) * Math.PI * 2; if (i % 14 === 13) continue; for (const [r0, r1, c] of [[12.4, 13.2, BRONZE], [13.6, 15.4, 0x6f5c36], [15.8, 16.2, BRONZE]] as const) { const P = (t: number, r: number, o = 0): V3 => [Math.sin(t) * r, 11 + Math.cos(t) * r, back + o]; if (11 + Math.cos(a) * r0 < 1) continue; k.quad('bronze', P(a, r0), P(a, r1), P(b, r1), P(b, r0), O4, c); } }
}

/** Lòng khe và miệng giếng: vách tối dần xuống, đáy ánh than hồng. */
function shafts(k: Kit) {
  for (const h of holes()) {
    const big = h.maxX - h.minX > 10, y = KV.pitY, hex = big ? 0x59616e : 0x3b4048, K = [0.3, 0.3, 1, 1], { minX: x0, maxX: x1, minZ: z0, maxZ: z1 } = h, U = (a: number, b: number) => [[a, y], [b, y], [b, 0], [a, 0]];
    k.quad('stone', [x0, y, z0], [x1, y, z0], [x1, 0, z0], [x0, 0, z0], U(x0, x1), hex, K); k.quad('stone', [x1, y, z1], [x0, y, z1], [x0, 0, z1], [x1, 0, z1], U(x1, x0), hex, K);
    k.quad('stone', [x0, y, z1], [x0, y, z0], [x0, 0, z0], [x0, 0, z1], U(z1, z0), hex, K); k.quad('stone', [x1, y, z0], [x1, y, z1], [x1, 0, z1], [x1, 0, z0], U(z0, z1), hex, K);
    slab(k, 'plain', x0, z0, x1, z1, y + 0.05, big ? 0x241512 : 0x14161a);
    if (!big) continue;
    for (let i = 0; i < 40; i++) { const x = x0 + hash(i, 1) * (x1 - x0), z = z0 + hash(i, 2) * (z1 - z0), a = hash(i, 3) * 6.3, l = 1 + hash(i, 4) * 3; k.log('glow', [x, y + 0.08, z], [x + Math.cos(a) * l, y + 0.08, z + Math.sin(a) * l], 0.07 + hash(i, 5) * 0.08, 4, 0xff4a14, -1); }
    // Gờ chắn quanh miệng (cùng hộp va chạm trong layout)
    const t = 0.35, top = 0.7;
    k.box('granite', x0 - t, 0, z1, x1 + t, top, z1 + t, 0xb9b39c, { skip: 'b' }); k.box('granite', x0 - t, 0, z0, x0, top, z1, 0xb9b39c, { skip: 'b' }); k.box('granite', x1, 0, z0, x1 + t, top, z1, 0xb9b39c, { skip: 'b' });
    k.box('bronze', x0 - t, top, z1, x1 + t, top + 0.03, z1 + t, BRONZE); k.box('bronze', x0 - t, top, z0, x0, top + 0.03, z1, BRONZE); k.box('bronze', x1, top, z0, x1 + t, top + 0.03, z1, BRONZE);
  }
}

/** Toàn bộ hình Khe Vọng, mỗi lớp vật liệu một lưới. */
export function buildKheVongMeshes(): THREE.Group {
  const k = new Kit(), group = new THREE.Group();
  group.name = 'khe-vong';
  for (const r of ROOMS) for (const p of r.pieces) piece(k, r.id, p);
  shafts(k); scenery(k);
  // Đất ngoài rìa: khỏi thấy khoảng trống sau vách
  for (const r of ROOMS) { const a = toWorld(r.id, 0, 0), b = toWorld(r.id, r.width, r.depth); slab(k, 'dirt', KV.origin, b.z - LINK.len, a.x - 0.2, a.z, -0.5, 0x4a5058); slab(k, 'dirt', b.x + 0.2, b.z - LINK.len, -KV.origin, a.z, -0.5, 0x4a5058); }
  void room; void SHIFT; void DARK;
  const mat = (l: Layer): THREE.Material => {
    if (l === 'glow') { const m = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.7, 1.7, 1.7) }); m.name = 'light'; return m; }
    const map = l in MINE_TILE ? mineSurface(l as keyof typeof MINE_TILE) : l in TILE ? surface(l as Skin) : null, m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
    if (map) { m.emissive.setHex(0xffffff); m.emissiveMap = map; m.emissiveIntensity = 0.03; } else m.userData.surface = -1;
    m.name = `khevong-${l}`;
    m.userData.roughness = l === 'iron' || l === 'bronze' ? 0.5 : l === 'dirt' ? 0.72 : 0.9;
    if (l === 'bronze' || l === 'iron') m.userData.metalness = 0.5;
    return m;
  };
  for (const l of k.layers) {
    const mesh = new THREE.Mesh(k.geometry(l)!, mat(l)), flat = l === 'glow';
    mesh.name = `khevong-${l}`; mesh.receiveShadow = !flat; mesh.castShadow = !flat && l !== 'dirt';
    if (flat) mesh.userData.noBulletHoles = true;
    group.add(mesh);
  }
  group.add(signs());
  return group;
}
