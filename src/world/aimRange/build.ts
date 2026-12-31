import * as THREE from 'three';
import { hash, Kit, noise, type Layer } from '../saPa/kit';
import { skin } from '../saPa/skins';
import { kitMeshes, PAINT, WOOD } from '../kheVong/parts';
import { photo } from '../kheVong/skins';
import { AIM } from '../../game/aim/config';
import { ringAt } from '../../game/aim/rules';
import { AR, BACKSTOP, BAGS, BOARD, DECKS, PANELS, panelBlock, PROPS, stand, TIERS, WALLS, type Block, type Prop } from './layout';

/**
 * Hình thao trường: sân bê tông, tường gạch sơn, bậc khán đài, vách phản xạ, bảng ghìm súng, công sự bao cát. Số đo ở layout.ts.
 * Tường và nền cố ý sáng, ít hoa văn để thấy rõ bia từ xa. Vạch sơn trên nền và mặt bảng vẽ bằng canvas, gộp một ảnh.
 */
const WALL = 0xdfe8f4, TRIM = 0x7d9c86, CONCRETE = 0xe6e3dc, STEP = 0xdedbd4, PANEL = 0xe4e8e6, EDGE = 0xe0a63a;
/** Bê tông và vữa của sân: ảnh bê tông chung, sáng hơn bản dùng ở mỏ. */
const CRETE = own('aim-betong'), LIME = own('aim-voi'), LINE = own('aim-vach'), BOARDS = own('aim-bang'), BAGGY = own('aim-bao');
function own(name: string) { return name as unknown as Layer; }

const put = (k: Kit, l: Layer, b: Block, hex: number, o: Parameters<Kit['box']>[8] = {}) => k.box(l, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, hex, { skip: b.y0 <= 0 ? 'b' : '', ...o });

// ── Ảnh chữ và bảng ──
const SHEET = { w: 1024, h: 1280 }, BOARD_PX = 800;
/** Ô trong ảnh gộp: [x, y, rộng, cao] điểm ảnh. */
const CELL = { board: [0, 0, 1024, BOARD_PX], banner: [0, BOARD_PX, 1024, 150], n10: [0, 960, 200, 160], n20: [210, 960, 200, 160], n30: [420, 960, 200, 160], paint: [700, 1000, 60, 60] } as const;
const uvOf = ([x, y, w, h]: readonly number[]) => [x / SHEET.w, 1 - (y + h) / SHEET.h, (x + w) / SHEET.w, 1 - y / SHEET.h];
let sheet: THREE.Texture | null = null;
export function aimSheet(): THREE.Texture {
  if (sheet) return sheet;
  if (typeof document === 'undefined') { const t = new THREE.DataTexture(new Uint8Array([230, 230, 226, 255]), 1, 1); t.needsUpdate = true; return (sheet = t); }
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = SHEET.w; c.height = SHEET.h;
  // Bảng: lưới nửa mét, tâm đỏ, ba vòng tính trúng của ba khoảng cách
  const bw = BOARD.x1 - BOARD.x0, bh = BOARD.y1 - BOARD.y0, sx = SHEET.w / bw, sy = BOARD_PX / bh, X = (x: number) => (x - BOARD.x0) * sx, Y = (y: number) => (BOARD.y1 - y) * sy;
  g.fillStyle = '#eceae4'; g.fillRect(0, 0, SHEET.w, BOARD_PX);
  for (let i = -11; i <= 11; i++) { g.fillStyle = i % 2 ? '#dbd9d2' : '#c9c7c0'; g.fillRect(X(BOARD.cx + i * 0.5) - 1, 0, 2, BOARD_PX); }
  for (let i = -6; i <= 14; i++) { g.fillStyle = i % 2 ? '#dbd9d2' : '#c9c7c0'; g.fillRect(0, Y(BOARD.cy + i * 0.5) - 1, SHEET.w, 2); }
  const ring = (r: number, w: number, color: string) => { g.lineWidth = w; g.strokeStyle = color; g.beginPath(); g.ellipse(X(BOARD.cx), Y(BOARD.cy), r * sx, r * sy, 0, 0, Math.PI * 2); g.stroke(); };
  for (const m of [10, 20, 30]) ring(ringAt(m), 4, '#3d4a43');   // vòng tính trúng khi đứng cách 10, 20, 30 m
  g.fillStyle = '#d8432e'; g.beginPath(); g.ellipse(X(BOARD.cx), Y(BOARD.cy), 0.05 * sx, 0.05 * sy, 0, 0, Math.PI * 2); g.fill();
  // Băng khẩu hiệu đỏ chữ vàng
  const [bx, by, bwPx, bhPx] = CELL.banner;
  g.fillStyle = '#b3231c'; g.fillRect(bx, by, bwPx, bhPx);
  g.fillStyle = '#ffd94a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "800 70px 'Saira Semi Condensed', 'Bahnschrift', sans-serif";
  g.fillText('THAO TRƯỜNG ĐỔ MỒ HÔI', bx + bwPx / 2, by + bhPx / 2 + 8);
  // Số mét sơn trên nền
  g.font = "800 150px 'Saira Semi Condensed', 'Bahnschrift', sans-serif"; g.fillStyle = '#f4f2ea';
  for (const [id, text] of [['n10', '10'], ['n20', '20'], ['n30', '30']] as const) { const [x, y, w, h] = CELL[id]; g.fillText(text, x + w / 2, y + h / 2 + 12); }
  { const [x, y, w, h] = CELL.paint; g.fillStyle = '#f4f2ea'; g.fillRect(x - 20, y - 20, w + 40, h + 40); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (sheet = t);
}

/** Tấm sơn nằm trên nền: tâm (x, z), bề ngang w theo trục phải của người nhìn hướng `yaw`, bề dọc d. */
function paint(k: Kit, x: number, z: number, w: number, d: number, yaw: number, cell: readonly number[], hex = 0xffffff) {
  const [u0, v0, u1, v1] = uvOf(cell), y = 0.012, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const p = (a: number, b: number): [number, number, number] => [x + rx * a * w / 2 + fx * b * d / 2, y, z + rz * a * w / 2 + fz * b * d / 2];
  k.quad(LINE, p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], hex);
}
/** Vạch cung tròn quanh giữa sân. */
function arc(k: Kit, r: number, w: number) {
  const n = 120, [u0, v0, u1, v1] = uvOf(CELL.paint), u = (u0 + u1) / 2, v = (v0 + v1) / 2, uv = [[u, v], [u, v], [u, v], [u, v]];
  for (let i = 0; i < n; i++) {
    if (i % 4 === 3) continue;   // vạch đứt
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, P = (t: number, q: number): [number, number, number] => [Math.sin(t) * q, 0.012, Math.cos(t) * q];
    if ([a, b].some((t) => { const x = Math.sin(t) * r, z = Math.cos(t) * r; return [...TIERS, ...DECKS].some((c) => x > c.x0 - 0.1 && x < c.x1 + 0.1 && z > c.z0 - 0.1 && z < c.z1 + 0.1); })) continue;
    k.quad(LINE, P(a, r - w / 2), P(a, r + w / 2), P(b, r + w / 2), P(b, r - w / 2), uv, 0xffffff);
  }
}

function bags(k: Kit, b: Block) {
  const alongX = b.x1 - b.x0 > b.z1 - b.z0, len = alongX ? b.x1 - b.x0 : b.z1 - b.z0, rows = 5, h = b.y1 / rows, n = Math.max(2, Math.round(len / 0.46)), d = len / n;
  for (let r = 0; r < rows; r++) for (let i = 0; i < n + (r % 2); i++) {
    const a = Math.max(0, (i - (r % 2) / 2) * d), e = Math.min(len, (i + 1 - (r % 2) / 2) * d), j = (hash(i, r, b.x0 * 3 + b.z0) - 0.5) * 0.03, hex = [0xf0e2bf, 0xddcda6, 0xfff2d2][Math.floor(hash(i, r, b.z0) * 3)];
    if (e - a < 0.1) continue;
    if (alongX) k.pillow(BAGGY, b.x0 + a + 0.004, r * h - 0.012, b.z0 + j, b.x0 + e - 0.004, (r + 1) * h + 0.012, b.z1 + j, hex);
    else k.pillow(BAGGY, b.x0 + j, r * h - 0.012, b.z0 + a + 0.004, b.x1 + j, (r + 1) * h + 0.012, b.z0 + e - 0.004, hex);
  }
}

function prop(k: Kit, p: Prop) {
  const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, r = (p.x1 - p.x0) / 2;
  if (p.kind === 'crate') {
    put(k, WOOD, p, 0xd8bd92, { skip: p.y0 <= 0 ? 'b' : '' });
    const t = 0.09, e = 0.018;   // nẹp quanh từng mặt
    for (const y of [p.y0 + 0.02, p.y1 - t - 0.02]) k.box(WOOD, p.x0 - e, y, p.z0 - e, p.x1 + e, y + t, p.z1 + e, 0xb8986a, { rot: true });
  } else if (p.kind === 'tires') {
    const n = Math.round(p.y1 / 0.25);
    for (let i = 0; i < n; i++) { const y = i * 0.25, dx = (hash(i, cx) - 0.5) * 0.05, dz = (hash(i, cz) - 0.5) * 0.05; k.lathe('plain', cx + dx, y, cz + dz, [[r * 0.55, 0.03], [r * 0.9, 0], [r, 0.06], [r, 0.19], [r * 0.9, 0.25], [r * 0.55, 0.22], [r * 0.5, 0.12]], 20, 0x2b2d2f); }
  } else {
    k.lathe(PAINT, cx, 0, cz, [[r, 0], [r, 0.28], [r + 0.012, 0.3], [r, 0.32], [r, 0.58], [r + 0.012, 0.6], [r, 0.62], [r, p.y1 - 0.02], [r - 0.02, p.y1], [0.001, p.y1 - 0.01]], 22, hash(cx, cz) < 0.5 ? 0x4d7a5a : 0x3f6d94);
  }
}

/** Dãy đồi quanh thao trường: chỉ phần nhô trên tường bao là thấy được. */
function hills(): THREE.Mesh {
  const g = new THREE.BufferGeometry(), pos: number[] = [], col: number[] = [], idx: number[] = [], n = 160, near = new THREE.Color(0x4f7a4a), far = new THREE.Color(0x7d97a0);
  [[95, 10, 9, 3], [150, 22, 16, 7], [230, 38, 30, 11]].forEach(([r, base, amp, seed], ring) => {
    const c = near.clone().lerp(far, ring / 2), at = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, k = i % n, at2 = (f: number) => noise(Math.sin((k / n) * Math.PI * 2) * f + 40, Math.cos((k / n) * Math.PI * 2) * f + 40 + seed, seed), h = base + amp * (at2(1.6) + 0.5 * at2(5) - 0.35);
      for (const [q, y] of [[1, -4], [1.08, h * 0.55], [1.2, h]] as const) { pos.push(Math.sin(a) * r * q, y, Math.cos(a) * r * q); const s = 0.82 + 0.3 * noise(k * 0.7, ring * 5 + y * 0.2, 4); col.push(c.r * s, c.g * s, c.b * s); }
      if (i < n) for (const j of [0, 1]) { const p = at + i * 3 + j; idx.push(p, p + 1, p + 3, p + 1, p + 4, p + 3); }
    }
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  m.material.userData.surface = -1; m.name = 'aim-doi'; m.userData.noBulletHoles = true; return m;
}

/** Dựng toàn bộ hình thao trường, mỗi lớp vật liệu một lưới. */
export function buildAimRangeMeshes(): THREE.Group {
  const k = new Kit(), group = new THREE.Group(), H = AR.half, wh = AR.wall.h;
  group.name = 'thao-truong';
  // Nền: tấm bê tông 4 m, mỗi tấm sáng tối khác nhau một chút, khe tấm sẫm
  for (let i = 0; i < 15; i++) for (let j = 0; j < 15; j++) {
    const x = -H + i * 4, z = -H + j * 4, s = 0.93 + hash(i, j, 5) * 0.1, hex = new THREE.Color(CONCRETE).multiplyScalar(s).getHex();
    k.quad(CRETE, [x, 0, z + 4], [x + 4, 0, z + 4], [x + 4, 0, z], [x, 0, z], [[x, z + 4], [x + 4, z + 4], [x + 4, z], [x, z]], hex);
  }
  // Tường bao: tường quét vôi, chân sơn xanh, trụ gạch, gờ nắp
  for (const w of WALLS) {
    put(k, LIME, w, WALL, { ao: 0.88 });
    k.box(CRETE, w.x0 - 0.08, wh, w.z0 - 0.08, w.x1 + 0.08, wh + 0.16, w.z1 + 0.08, 0xc9c6bd);
  }
  const face = (a: number, b: number, at: number, axis: 'x' | 'z', dir: 1 | -1) => {   // chân tường sơn và trụ, chìa ra 4–7 cm
    const strip = (p: number, q: number, y0: number, y1: number, d: number, l: Layer, hex: number) => { const u0 = Math.min(at, at + dir * d), u1 = Math.max(at, at + dir * d); if (axis === 'x') k.box(l, p, y0, u0, q, y1, u1, hex, { skip: 'b' }); else k.box(l, u0, y0, p, u1, y1, q, hex, { skip: 'b' }); };
    strip(a, b, 0, 0.9, 0.04, CRETE, TRIM);
    for (let p = a + 3; p < b - 1; p += 6) strip(p - 0.22, p + 0.22, 0, wh - 0.02, 0.07, CRETE, 0xc3c0b6);
  };
  face(-H, BACKSTOP.x0, -H, 'x', 1); face(BACKSTOP.x1, H, -H, 'x', 1); face(-H, H, H, 'x', -1); face(-H, H, -H, 'z', 1); face(-H, H, H, 'z', -1);
  // Tường chắn đạn và bảng
  put(k, CRETE, BACKSTOP, 0xb9bcb8, { ao: 0.9 });
  k.box(CRETE, BACKSTOP.x0 - 0.1, BACKSTOP.y1, BACKSTOP.z0 - 0.1, BACKSTOP.x1 + 0.1, BACKSTOP.y1 + 0.2, BACKSTOP.z1 + 0.06, 0xa9aca8);
  k.box('plain', BOARD.x0, BOARD.y0, BACKSTOP.z1, BOARD.x1, BOARD.y1, BOARD.z, 0x59615c, { skip: 'ns' });   // bỏ mặt trước: nằm sát sau bảng thì nhìn xa bị nháy sọc đen
  k.panel(BOARDS, 's', BOARD.cx, BOARD.z, BOARD.y0, BOARD.y1, BOARD.x1 - BOARD.x0, 0, uvOf(CELL.board));
  // Bậc khán đài, bục góc: mép bậc sơn vàng nhạt để thấy độ cao
  for (const b of TIERS) { put(k, CRETE, b, STEP, { top: 0xd2d0ca, ao: 0.8 }); const e = 0.1; if (b.x0 === -30) k.box(PAINT, b.x1 - e, b.y1 - 0.05, b.z0 - 0.006, b.x1 + 0.006, b.y1 + 0.004, b.z1 + 0.006, EDGE, { skip: 'bw' }); else k.box(PAINT, b.x0 - 0.006, b.y1 - 0.05, b.z0 - 0.006, b.x1 + 0.006, b.y1 + 0.004, b.z0 + e, EDGE, { skip: 'bs' }); }
  for (const b of DECKS) put(k, CRETE, b, STEP, { top: 0xd2d0ca, ao: 0.8 });
  // Vách phản xạ: tấm bê tông có viền sơn hai mép
  for (const p of PANELS) {
    const b = panelBlock(p); put(k, CRETE, b, PANEL, { ao: 0.85 });
    for (const s of [-1, 1]) k.box(PAINT, b.x0 - 0.006, 0, s < 0 ? b.z0 - 0.006 : b.z1 - 0.09, b.x1 + 0.006, b.y1 + 0.006, s < 0 ? b.z0 + 0.09 : b.z1 + 0.006, p.low ? 0x3f6d94 : EDGE, { skip: 'b' });
  }
  for (const b of BAGS) bags(k, b);
  for (const p of PROPS) prop(k, p);
  // Vạch cự ly quanh giữa sân, vạch đứng bắn của từng bài
  arc(k, 10, 0.09); arc(k, 20, 0.09);
  for (const [r, cell] of [[10, CELL.n10], [20, CELL.n20]] as const) for (const yaw of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const side = 1.6, x = -Math.sin(yaw) * r + Math.cos(yaw) * side, z = -Math.cos(yaw) * r - Math.sin(yaw) * side;
    if (![...TIERS, ...DECKS].some((c) => x > c.x0 - 1 && x < c.x1 + 1 && z > c.z0 - 1 && z < c.z1 + 1)) paint(k, x, z, 1.1, 0.9, yaw, cell);
  }
  for (const m of [10, 20]) { const s = stand.spray(m); paint(k, s.x, s.z - 0.6, 2.4, 0.1, 0, CELL.paint, 0xf2c14b); }
  for (const m of Object.values(AIM.reflex.laneMeters)) { const s = stand.reflex(m); if (Math.abs(s.x) > 3) paint(k, s.x + 0.6, s.z, 2.4, 0.1, s.yaw, CELL.paint, 0x7fb6e0); }
  k.panel(BOARDS, 'n', 0, H, 2.75, 4.55, 12.3, 0.09, uvOf(CELL.banner));

  const custom = new Set<Layer>([LINE, BOARDS, BAGGY, CRETE, LIME]), rest = kitMeshes(k, 'aim');
  for (const mesh of [...rest.children] as THREE.Mesh[]) {
    const l = mesh.name.slice(4) as Layer;
    if (!custom.has(l)) continue;
    if (l === CRETE || l === LIME) {
      const s = photo('betong'), m = new THREE.MeshLambertMaterial({ map: s.map, vertexColors: true, name: `aim-${l === CRETE ? 'betong' : 'voi'}`, emissive: 0xffffff, emissiveMap: s.map, emissiveIntensity: 0.06 });
      m.color.setScalar(l === CRETE ? 1.55 : 2.6); m.userData.surface = -3; m.userData.untile = 1; m.userData.roughness = 0.9; m.userData.normalMap = s.normalMap; m.userData.normalScale = l === CRETE ? 0.6 : 0.35; mesh.material = m; continue;
    }
    if (l === BAGGY) { const s = skin('burlap'), m = new THREE.MeshLambertMaterial({ map: s.map, vertexColors: true, name: 'aim-bao' }); m.color.setScalar(1.5); m.userData.surface = -1; m.userData.roughness = 0.96; m.userData.normalMap = s.normalMap; m.userData.normalScale = 0.8; mesh.material = m; continue; }
    const line = l === LINE, m = new THREE.MeshLambertMaterial({ map: aimSheet(), vertexColors: true, name: line ? 'aim-decal' : 'sign', emissive: 0xffffff, emissiveMap: aimSheet(), emissiveIntensity: line ? 0.12 : 0.2, ...(line ? { transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false } : {}) });
    m.userData.surface = -1; m.userData.roughness = 0.85; mesh.material = m; mesh.castShadow = false;
    if (line) { mesh.renderOrder = -2; mesh.userData.noBulletHoles = true; }
  }
  group.add(rest, hills());
  return group;
}
/** Bước vẽ ảnh trước (warmSkins.ts). */
export const aimRangeSkins: readonly (() => unknown)[] = [() => skin('burlap'), aimSheet];
