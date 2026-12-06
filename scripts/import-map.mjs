// Đọc map .glb, ghi phần dữ liệu chơi (va chạm, điểm mốc, lưới đường đi) ra file .json trong src/world/maps/
// để game dựng MapData đồng bộ (không cần chờ tải mô hình). Chạy lại khi map .glb thay đổi:
//   node scripts/import-map.mjs public/assets/map/map_pho_cho.glb src/world/maps/phoCho.json
//   node scripts/import-map.mjs public/assets/map/map_ha_noi.glb src/world/maps/haNoi.json
//   node scripts/import-map.mjs public/assets/map/map_sai_gon.glb src/world/maps/saiGon.json
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const src = process.argv[2] ?? 'public/assets/map/map_pho_cho.glb';
const dest = process.argv[3] ?? 'src/world/maps/phoCho.json';
const buf = readFileSync(src);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('Không phải file .glb');
const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
const nodes = json.nodes;

// Ma trận thế giới của từng node (chỉ T/R/S, đủ cho map này)
const parent = new Map();
nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parent.set(c, i)));
function local(n) {
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  const [qx, qy, qz, qw] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  const m = [
    (1 - 2 * (qy * qy + qz * qz)) * sx, 2 * (qx * qy + qz * qw) * sx, 2 * (qx * qz - qy * qw) * sx, 0,
    2 * (qx * qy - qz * qw) * sy, (1 - 2 * (qx * qx + qz * qz)) * sy, 2 * (qy * qz + qx * qw) * sy, 0,
    2 * (qx * qz + qy * qw) * sz, 2 * (qy * qz - qx * qw) * sz, (1 - 2 * (qx * qx + qy * qy)) * sz, 0,
    tx, ty, tz, 1,
  ];
  return m;
}
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
function world(i) {
  let m = local(nodes[i]);
  for (let p = parent.get(i); p !== undefined; p = parent.get(p)) m = mul(local(nodes[p]), m);
  return m;
}
const round = (v) => Math.round(v * 1000) / 1000;

// Va chạm: mỗi hộp là khối lập phương đơn vị (cạnh 1, tâm gốc) đã co giãn
const colliders = [];
nodes.forEach((n, i) => {
  if (!n.name?.startsWith('col_')) return;
  const m = world(i);
  const xs = [], ys = [], zs = [];
  for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) {
    xs.push(m[0] * dx + m[4] * dy + m[8] * dz + m[12]);
    ys.push(m[1] * dx + m[5] * dy + m[9] * dz + m[13]);
    zs.push(m[2] * dx + m[6] * dy + m[10] * dz + m[14]);
  }
  // Hộp xoay xéo (cánh cửa mở hé…): hộp bao thẳng trục to hơn hẳn → cắt lát dọc cạnh dài cho sát hình
  const corners = xs.map((x, k) => [x, ys[k], zs[k]]);
  const ax = (axis) => Math.hypot(m[axis * 4], m[axis * 4 + 1], m[axis * 4 + 2]);
  const dirX = [m[0] / ax(0), m[2] / ax(0)];
  const skew = Math.min(Math.abs(dirX[0]), Math.abs(dirX[1])) > 0.05;
  const rotParts = skew ? (() => {
    const bb = bboxOf(corners);
    const long = bb.hi[0] - bb.lo[0] >= bb.hi[2] - bb.lo[2] ? 0 : 2;
    return sliceBoxes(corners, long, Math.max(2, Math.ceil((bb.hi[long] - bb.lo[long]) / 0.4)))
      .map((b) => [round(b.lo[0]), round(Math.max(0, b.lo[1])), round(b.lo[2]), round(b.hi[0]), round(b.hi[1]), round(b.hi[2])]);
  })() : null;
  colliders.push({
    name: n.name, type: n.extras?.type ?? 'building', penetrable: !!n.extras?.penetrable,
    min: [round(Math.min(...xs)), round(Math.min(...ys)), round(Math.min(...zs))],
    max: [round(Math.max(...xs)), round(Math.max(...ys)), round(Math.max(...zs))],
    ...(rotParts ? { parts: rotParts } : {}),
    // Dốc / cầu thang khai báo trong extras của node: ramp {axis, up}, stairs {axis, up, steps}
    ...(n.extras?.ramp?.axis ? { ramp: n.extras.ramp } : {}),
    ...(n.extras?.stairs ? { stairs: n.extras.stairs } : {}),
  });
});

// ───── Hộp va chạm bám sát hình cho đồ vật trên đường ─────
// Hộp va chạm trong .glb bọc ngoài cả đồ vật (xe, sạp, đài phun nước…) nên còn nhiều khoảng trống: bắn sát mép
// mà đạn vẫn dính không khí. Ở đây tách mỗi đồ vật thành các hộp nhỏ theo từng phần của hình thật (thân xe,
// ca-bin, bánh…); phần nào xoay xéo thì cắt thành nhiều lát. Kết quả ghi vào `parts` của từng hộp va chạm.
// Cây: chỉ giữ thân (tán lá rộng hơn hộp nên bị bỏ) → bắn qua tán không bị chặn; miếu, tháp, nhà chờ xe buýt, ghế đá: theo từng phần.
const TIGHT = new Set(['vehicle', 'stall', 'kiosk', 'cart', 'fountain', 'barrier', 'planter', 'crates', 'crate', 'bench', 'tree', 'shrine', 'pavilion', 'shelter']);
const binStart = 20 + buf.readUInt32LE(12) + 8;
function readAccessor(idx) {
  const a = json.accessors[idx], bv = json.bufferViews[a.bufferView];
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  const stride = bv.byteStride ?? comps * size;
  const base = binStart + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Float64Array(a.count * comps);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < comps; k++) {
    const o = base + i * stride + k * size;
    let v;
    switch (a.componentType) {
      case 5120: v = buf.readInt8(o); if (a.normalized) v = Math.max(v / 127, -1); break;
      case 5121: v = buf.readUInt8(o); if (a.normalized) v /= 255; break;
      case 5122: v = buf.readInt16LE(o); if (a.normalized) v = Math.max(v / 32767, -1); break;
      case 5123: v = buf.readUInt16LE(o); if (a.normalized) v /= 65535; break;
      case 5125: v = buf.readUInt32LE(o); break;
      default: v = buf.readFloatLE(o);
    }
    out[i * comps + k] = v;
  }
  return out;
}
/** Các mảnh liền nhau của phần hình (Visual): mỗi mảnh là danh sách đỉnh (toạ độ thế giới). */
function visualPieces() {
  const pieces = [];
  nodes.forEach((n, ni) => {
    if (n.mesh === undefined || n.name?.startsWith('col_')) return;
    const m = world(ni);
    for (const p of json.meshes[n.mesh].primitives) {
      const pos = readAccessor(p.attributes.POSITION), idx = readAccessor(p.indices);
      const nV = pos.length / 3;
      const par = Int32Array.from({ length: nV }, (_, i) => i);
      const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a; };
      for (let t = 0; t < idx.length; t += 3) { unite(idx[t], idx[t + 1]); unite(idx[t], idx[t + 2]); }
      // Đỉnh nhân đôi (cùng chỗ, khác pháp tuyến / UV) thuộc cùng một mảnh
      const at = new Map();
      for (let i = 0; i < nV; i++) {
        const k = `${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]}`;
        const o = at.get(k);
        if (o === undefined) at.set(k, i); else unite(o, i);
      }
      const groups = new Map();
      const used = new Uint8Array(nV);
      for (const v of idx) used[v] = 1;
      for (let i = 0; i < nV; i++) {
        if (!used[i]) continue;
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        const w = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
        const r = find(i);
        if (!groups.has(r)) groups.set(r, []);
        groups.get(r).push(w);
      }
      pieces.push(...groups.values());
    }
  });
  return pieces;
}
function bboxOf(pts) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of pts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
  return { lo, hi };
}
const volOf = (b) => Math.max(0, b.hi[0] - b.lo[0]) * Math.max(0, b.hi[1] - b.lo[1]) * Math.max(0, b.hi[2] - b.lo[2]);
/** Diện tích bao lồi trên mặt đất (xz) của các đỉnh. */
function hullAreaXZ(pts) {
  const p = [...new Map(pts.map((v) => [`${v[0].toFixed(3)},${v[2].toFixed(3)}`, [v[0], v[2]]])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return 0;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const q of p) { while (lower.length >= 2 && cr(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  for (const q of [...p].reverse()) { while (upper.length >= 2 && cr(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  const h = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  let a = 0;
  for (let i = 0; i < h.length; i++) { const [x1, z1] = h[i], [x2, z2] = h[(i + 1) % h.length]; a += x1 * z2 - x2 * z1; }
  return Math.abs(a) / 2;
}
/** Cắt khối lồi (các đỉnh `pts`) thành `k` lát dọc trục `ax`, mỗi lát lấy hộp bao phần khối nằm trong lát. */
function sliceBoxes(pts, ax, k) {
  const b = bboxOf(pts);
  const len = b.hi[ax] - b.lo[ax];
  const out = [];
  for (let s = 0; s < k; s++) {
    const s0 = b.lo[ax] + (len * s) / k, s1 = b.lo[ax] + (len * (s + 1)) / k;
    // Phần khối lồi trong lát = bao của các đỉnh trong lát và giao của mọi đoạn nối hai đỉnh với hai mặt cắt
    const inSlab = pts.filter((p) => p[ax] >= s0 && p[ax] <= s1);
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const p = pts[i], q = pts[j];
      for (const c of [s0, s1]) {
        if ((p[ax] - c) * (q[ax] - c) > 0 || p[ax] === q[ax]) continue;
        const t = (c - p[ax]) / (q[ax] - p[ax]);
        inSlab.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
      }
    }
    if (inSlab.length) { const sb = bboxOf(inSlab); sb.lo[ax] = s0; sb.hi[ax] = s1; out.push(sb); }
  }
  return out;
}
/**
 * Một mảnh (khối lồi) → hộp thẳng trục. Mảnh xoay xéo thì cắt lát dọc trục dài; mảnh thon dần lên trên
 * (rào chắn hình thang) thì cắt lát theo chiều cao — miễn là bám sát hình hơn hẳn.
 */
function pieceBoxes(pts) {
  const b = bboxOf(pts);
  const areaBox = (b.hi[0] - b.lo[0]) * (b.hi[2] - b.lo[2]);
  if (areaBox > 0 && hullAreaXZ(pts) / areaBox <= 0.85) {
    const ax = b.hi[0] - b.lo[0] >= b.hi[2] - b.lo[2] ? 0 : 2;
    return sliceBoxes(pts, ax, Math.max(2, Math.ceil((b.hi[ax] - b.lo[ax]) / 0.5)));
  }
  const layers = sliceBoxes(pts, 1, 4);
  if (layers.reduce((s, l) => s + volOf(l), 0) < 0.8 * volOf(b)) return layers;
  return [b];
}
/** Gộp các hộp mà gộp lại chỉ phí rất ít khoảng trống (ít hộp hơn → nhẹ hơn khi bắn / tính tầm nhìn). */
function mergeBoxes(boxes, waste = 0.02) {
  // Bỏ hộp gần như nằm gọn trong hộp khác (đai, nẹp viền thùng nhô ra vài cm)
  const E = 0.05;
  const within = (a, b) => [0, 1, 2].every((k) => a.lo[k] >= b.lo[k] - E && a.hi[k] <= b.hi[k] + E);
  boxes = boxes.filter((a, i) => !boxes.some((b, j) => j !== i && volOf(b) > volOf(a) && within(a, b)));
  const overlap = (a, b) => volOf({ lo: a.lo.map((v, k) => Math.max(v, b.lo[k])), hi: a.hi.map((v, k) => Math.min(v, b.hi[k])) });
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < boxes.length && !changed; i++) for (let j = i + 1; j < boxes.length && !changed; j++) {
      const a = boxes[i], b = boxes[j];
      const u = { lo: a.lo.map((v, k) => Math.min(v, b.lo[k])), hi: a.hi.map((v, k) => Math.max(v, b.hi[k])) };
      if (volOf(u) - (volOf(a) + volOf(b) - overlap(a, b)) <= waste) { boxes.splice(j, 1); boxes[i] = u; changed = true; }
    }
  }
  return boxes;
}
const pieces = visualPieces().map((pts) => ({ pts, ...bboxOf(pts) }));
let partCount = 0;
for (const c of colliders) {
  if (!TIGHT.has(c.type) || c.parts) continue;
  const M = 0.35;
  // Đồ vật nhỏ (bàn trà đá, ghế nhựa): hạ ngưỡng thể tích theo cỡ đồ vật để không bỏ mất mặt bàn, ghế
  const minVol = Math.min(0.02, 0.005 * (c.max[0] - c.min[0]) * (c.max[1] - c.min[1]) * (c.max[2] - c.min[2]));
  const mine = pieces.filter((p) =>
    p.lo[0] >= c.min[0] - M && p.hi[0] <= c.max[0] + M && p.lo[2] >= c.min[2] - M && p.hi[2] <= c.max[2] + M
    && p.hi[1] <= c.max[1] + 0.8 && p.hi[1] > 0.06 // bỏ vệt sơn / nền đất
    && volOf(p) >= minVol);                       // bỏ đồ lặt vặt (hàng hoá nhỏ, cột mảnh)
  if (!mine.length) continue;
  const boxes = mergeBoxes(mine.flatMap((p) => pieceBoxes(p.pts)));
  c.parts = boxes.map((b) => [round(b.lo[0]), round(Math.max(0, b.lo[1])), round(b.lo[2]), round(b.hi[0]), round(b.hi[1]), round(b.hi[2])]);
  partCount += c.parts.length;
}

// Điểm mốc
const markers = {};
nodes.forEach((n, i) => {
  if (!/^(spawn_|bomb_spawn|site_|buyzone_|callout_)/.test(n.name ?? '')) return;
  const m = world(i);
  // Hướng nhìn: trục +Z cục bộ của node
  markers[n.name] = { x: round(m[12]), y: round(m[13]), z: round(m[14]), fx: round(m[8]), fz: round(m[10]), extras: n.extras ?? {} };
});

const nav = json.scenes[json.scene ?? 0].extras?.nav_grid;
const out = { source: basename(src), navGrid: nav, colliders, markers };
writeFileSync(dest, JSON.stringify(out, null, 1));
console.log(`${basename(dest)}: ${colliders.length} hộp va chạm (đồ vật trên đường tách thành ${partCount} hộp sát hình), ${Object.keys(markers).length} điểm mốc, lưới ${nav?.rows.length}×${nav?.rows[0]?.length}`);
