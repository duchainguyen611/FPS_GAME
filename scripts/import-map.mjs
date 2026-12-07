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
// Cánh cổng mở xiên: hộp trong .glb bọc cả tấm ván chéo (dày 1,3–1,5 m, chắn gần nửa lối cổng) → cắt lát theo tấm thật.
const TIGHT = new Set(['vehicle', 'stall', 'kiosk', 'cart', 'fountain', 'barrier', 'planter', 'crates', 'crate', 'bench', 'tree', 'shrine', 'pavilion', 'shelter', 'door']);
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

// ───── Đúc lại hộp va chạm theo hình thật ─────
// Hộp thẳng trục bọc vật tròn (thân cây, ghế đẩu), tấm xiên (cánh cổng), tấm sàn treo (bậc thềm rỗng bên dưới)
// còn những góc trống: đạn bắn vào chỗ không có gì vẫn bị chặn. Mỗi hộp: đúc lại theo khối ô của hình thật bên
// trong (fitBox). Bỏ qua nhà (khối rỗng lớn, hình bên trong không chơi tới), mặt nước (game xử lý riêng) và
// cầu thang / dốc (game tự chia bậc).
const FIT_SKIP = new Set(['building', 'boundary', 'pond', 'water']);
const RES = 0.05, TOL = 0.05;
const vtris = [];
nodes.forEach((n, ni) => {
  if (n.mesh === undefined || n.name?.startsWith('col_')) return;
  // Bỏ phần va chạm / điểm mốc (con của nhóm Collision, Markers)
  for (let p = ni; p !== undefined; p = parent.get(p)) if (nodes[p].name === 'Collision' || nodes[p].name === 'Markers') return;
  const m = world(ni);
  for (const p of json.meshes[n.mesh].primitives) {
    if (p.mode !== undefined && p.mode !== 4) continue;
    const pos = readAccessor(p.attributes.POSITION), idx = p.indices !== undefined ? readAccessor(p.indices) : null;
    const W = (i) => { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; };
    const cnt = idx ? idx.length : pos.length / 3;
    for (let t = 0; t + 2 < cnt; t += 3) {
      const a = W(idx ? idx[t] : t), b = W(idx ? idx[t + 1] : t + 1), c = W(idx ? idx[t + 2] : t + 2);
      // Mặt đất phẳng ở y = 0 (nền đường dưới chân đồ vật) không phải hình của đồ vật
      if (Math.max(a[1], b[1], c[1]) <= 0.01 && Math.min(a[1], b[1], c[1]) >= -0.01) continue;
      vtris.push({ v: [a, b, c], lo: [0, 1, 2].map((k) => Math.min(a[k], b[k], c[k])), hi: [0, 1, 2].map((k) => Math.max(a[k], b[k], c[k])) });
    }
  }
});
const TG = 2, tgrid = new Map();
for (const t of vtris) {
  for (let gx = Math.floor(t.lo[0] / TG); gx <= Math.floor(t.hi[0] / TG); gx++) for (let gz = Math.floor(t.lo[2] / TG); gz <= Math.floor(t.hi[2] / TG); gz++) {
    const k = gx + ',' + gz; let l = tgrid.get(k); if (!l) tgrid.set(k, l = []); l.push(t);
  }
}
/** Cắt đa giác (danh sách đỉnh) bởi nửa không gian p[ax] * sgn <= lim * sgn. */
function clipPoly(poly, ax, lim, sgn) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const ip = (p[ax] - lim) * sgn <= 0, iq = (q[ax] - lim) * sgn <= 0;
    if (ip) out.push(p);
    if (ip !== iq) { const t = (lim - p[ax]) / (q[ax] - p[ax]); out.push(p.map((v, k) => v + (q[k] - v) * t)); }
  }
  return out;
}
/**
 * Hộp [lo, hi] → các hộp bám sát hình thật bên trong (null: không có hình nào, giữ hộp cũ).
 * Chia hộp thành khối ô vuông (5 cm, hộp lớn thì thô hơn), đánh dấu ô có mặt hình đi qua, lấp phần rỗng kín bên
 * trong (lòng vật đặc, ống trụ hở hai đầu), rồi phủ các ô đặc bằng ít hộp nhất: hộp được lấn sang ô trống nằm sát
 * hình (trong TOL) để vật tròn / xiên không vỡ thành quá nhiều hộp, nhưng không lấn xa hơn.
 */
function fitBox(lo, hi, tol = TOL, opt = {}) {
  const E = 0.02;
  const size = [0, 1, 2].map((k) => hi[k] - lo[k]);
  const res = opt.res ?? Math.max(RES, Math.cbrt((size[0] * size[1] * size[2]) / 4e6));
  const n = size.map((s) => Math.max(1, Math.ceil(s / res - 1e-6)));
  const [nx, ny, nz] = n, NXZ = nx * nz, N = NXZ * ny;
  const at = (ix, iy, iz) => (iy * nz + iz) * nx + ix;
  const vox = new Uint8Array(N);   // 1 = có hình
  const cell = (v, k) => Math.min(n[k] - 1, Math.max(0, Math.floor((v - lo[k]) / res)));
  const seen = new Set();
  let any = false;
  for (let gx = Math.floor((lo[0] - E) / TG); gx <= Math.floor((hi[0] + E) / TG); gx++) for (let gz = Math.floor((lo[2] - E) / TG); gz <= Math.floor((hi[2] + E) / TG); gz++) {
    for (const t of tgrid.get(gx + ',' + gz) ?? []) {
      if (seen.has(t)) continue; seen.add(t);
      if ([0, 1, 2].some((k) => t.hi[k] < lo[k] - E || t.lo[k] > hi[k] + E)) continue;
      let poly = t.v;
      for (let k = 0; k < 3 && poly.length; k++) { poly = clipPoly(poly, k, hi[k] + E, 1); if (poly.length) poly = clipPoly(poly, k, lo[k] - E, -1); }
      if (poly.length < 3) continue;
      for (let f = 1; f + 1 < poly.length; f++) {
        const a = poly[0], b = poly[f], c = poly[f + 1];
        const L = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]));
        const m = Math.min(600, Math.max(1, Math.ceil(L / (res * 0.45))));
        for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) {
          const u = i / m, v = j / m, w = 1 - u - v;
          vox[at(cell(a[0] * w + b[0] * u + c[0] * v, 0), cell(a[1] * w + b[1] * u + c[1] * v, 1), cell(a[2] * w + b[2] * u + c[2] * v, 2))] = 1;
          any = true;
        }
      }
    }
  }
  if (!any) return null;
  // Lấp lòng kín: ô trống không thông được ra bốn mặt bên của hộp (đáy, nóc coi như kín → ống trụ hở hai đầu
  // vẫn được lấp; gầm bàn, gầm sạp thông ra mặt bên nên vẫn trống)
  const outside = new Uint8Array(N), st = [];
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) st.push(at(ix, iy, 0), at(ix, iy, nz - 1));
    for (let iz = 0; iz < nz; iz++) st.push(at(0, iy, iz), at(nx - 1, iy, iz));
  }
  while (st.length) {
    const k = st.pop();
    if (outside[k] || vox[k]) continue;
    outside[k] = 1;
    const ix = k % nx, r = (k - ix) / nx, iz = r % nz, iy = (r - iz) / nz;
    if (ix > 0) st.push(k - 1); if (ix < nx - 1) st.push(k + 1);
    if (iz > 0) st.push(k - nx); if (iz < nz - 1) st.push(k + nx);
    if (iy > 0) st.push(k - NXZ); if (iy < ny - 1) st.push(k + NXZ);
  }
  const solid = new Uint8Array(N);
  for (let k = 0; k < N; k++) solid[k] = outside[k] ? 0 : 1;
  if (opt.recess) {
    // Chỉ khoét hốc lõm sâu (ô trống thông ra ngoài, cách mặt bên của hộp từ opt.recess trở lên) cùng lớp ô trống
    // trước miệng hốc; phần gồ ghề nông giữ đặc
    const dv = Math.max(1, Math.ceil(opt.recess / res - 1e-6));
    let rec = new Uint8Array(N);
    for (let k = 0; k < N; k++) {
      if (!outside[k]) continue;
      const ix = k % nx, iz = ((k - ix) / nx) % nz;
      if (Math.min(ix, nx - 1 - ix, iz, nz - 1 - iz) >= dv) rec[k] = 1;
    }
    for (const [len, stride] of [[nx, 1], [nz, nx], [ny, NXZ]]) {
      const next = rec.slice();
      for (let k = 0; k < N; k++) {
        if (!rec[k]) continue;
        const i = Math.floor(k / stride) % len;
        for (let d = 1; d <= dv; d++) { if (i - d >= 0) next[k - d * stride] = 1; if (i + d < len) next[k + d * stride] = 1; }
      }
      rec = next;
    }
    for (let k = 0; k < N; k++) solid[k] = rec[k] && outside[k] ? 0 : 1;
    tol = 0;
  }
  // Ô được phép phủ: ô đặc, hoặc ô trống cách ô đặc không quá TOL (giãn theo từng trục)
  const r = Math.max(0, Math.floor(tol / res + 1e-6));
  let allow = solid.slice();
  for (const [len, stride] of [[nx, 1], [nz, nx], [ny, NXZ]]) {
    if (!r) break;
    const next = allow.slice();
    for (let k = 0; k < N; k++) {
      if (!allow[k]) continue;
      const i = Math.floor(k / stride) % len;
      for (let d = 1; d <= r; d++) { if (i - d >= 0) next[k - d * stride] = 1; if (i + d < len) next[k + d * stride] = 1; }
    }
    allow = next;
  }
  // Phủ tham lam: từ mỗi ô đặc chưa phủ, kéo dài theo x, rồi z, rồi y khi cả hàng / lớp đều được phép
  const covered = new Uint8Array(N), boxes = [];
  for (let iy = 0; iy < ny; iy++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const k0 = at(ix, iy, iz);
    if (!solid[k0] || covered[k0]) continue;
    let x1 = ix, z1 = iz, y1 = iy;
    while (x1 + 1 < nx && allow[at(x1 + 1, iy, iz)]) x1++;
    const rowOk = (y, z) => { for (let x = ix; x <= x1; x++) if (!allow[at(x, y, z)]) return false; return true; };
    while (z1 + 1 < nz && rowOk(iy, z1 + 1)) z1++;
    const slabOk = (y) => { for (let z = iz; z <= z1; z++) if (!rowOk(y, z)) return false; return true; };
    while (y1 + 1 < ny && slabOk(y1 + 1)) y1++;
    for (let y = iy; y <= y1; y++) for (let z = iz; z <= z1; z++) for (let x = ix; x <= x1; x++) covered[at(x, y, z)] = 1;
    boxes.push({ lo: [lo[0] + ix * res, lo[1] + iy * res, lo[2] + iz * res], hi: [Math.min(hi[0], lo[0] + (x1 + 1) * res), Math.min(hi[1], lo[1] + (y1 + 1) * res), Math.min(hi[2], lo[2] + (z1 + 1) * res)] });
  }
  // Bỏ hộp nằm gọn trong hộp khác (phủ tham lam có thể chồng lên nhau)
  return boxes.filter((a, i) => !boxes.some((b, j) => j !== i && [0, 1, 2].every((k) => a.lo[k] >= b.lo[k] - 1e-9 && a.hi[k] <= b.hi[k] + 1e-9) && (j < i || ![0, 1, 2].every((k) => Math.abs(a.lo[k] - b.lo[k]) < 1e-9 && Math.abs(a.hi[k] - b.hi[k]) < 1e-9))));
}
let fitIn = 0, fitOut = 0, fitKept = 0;
// Nhà: hộp cao 20 m trong khi nóc thật thấp hơn vài mét → tường ẩn trên mái (đạn, lựu bay qua mái bị chặn).
// Hạ đỉnh hộp xuống điểm cao nhất của hình nhà trong mặt bằng hộp.
for (const c of colliders) {
  if (c.type !== 'building') continue;
  let top = -Infinity;
  const seen = new Set();
  for (let gx = Math.floor(c.min[0] / TG); gx <= Math.floor(c.max[0] / TG); gx++) for (let gz = Math.floor(c.min[2] / TG); gz <= Math.floor(c.max[2] / TG); gz++) {
    for (const t of tgrid.get(gx + ',' + gz) ?? []) {
      if (seen.has(t)) continue; seen.add(t);
      if (t.hi[0] < c.min[0] || t.lo[0] > c.max[0] || t.hi[2] < c.min[2] || t.lo[2] > c.max[2] || t.lo[1] > c.max[1]) continue;
      // Đỉnh của phần tam giác nằm trong mặt bằng hộp
      let poly = t.v;
      for (const [k, lim, s] of [[0, c.max[0], 1], [0, c.min[0], -1], [2, c.max[2], 1], [2, c.min[2], -1]]) if (poly.length) poly = clipPoly(poly, k, lim, s);
      for (const p of poly) if (p[1] > top) top = p[1];
    }
  }
  // Phần trên nóc vẫn chặn người đi (không trèo lên mái được), chỉ đạn / tầm nhìn bay qua: wallTop
  if (top > c.min[1] + 1 && top < c.max[1] - 0.05) { c.wallTop = c.max[1]; c.max[1] = round(top + 0.02); }
}
for (const c of colliders) {
  if (FIT_SKIP.has(c.type) || c.stairs || (c.ramp && !Array.isArray(c.ramp))) continue;   // ramp: [hàng, cột] chỉ là ghi chú ô dốc, hộp vẫn thường
  const src = c.parts ?? [[...c.min, ...c.max]];
  const res = [];
  for (const p of src) {
    fitIn++;
    const f = fitBox([p[0], p[1], p[2]], [p[3], p[4], p[5]]);
    if (!f) { res.push(p); fitKept++; continue; }
    for (const b of f) res.push([round(b.lo[0]), round(Math.max(0, b.lo[1])), round(b.lo[2]), round(b.hi[0]), round(b.hi[1]), round(b.hi[2])]);
  }
  fitOut += res.length;
  // Không đổi gì (một hộp, trùng hộp cũ trong 1 cm): giữ như cũ
  const same = res.length === src.length && res.every((r, i) => r.every((v, k) => Math.abs(v - src[i][k]) < 0.01));
  if (!same) { if (!c.parts) partCount += res.length; c.parts = res; }
}
console.log(`Đúc lại theo hình thật: ${fitIn} hộp → ${fitOut} hộp (${fitKept} hộp không có hình bên trong, giữ nguyên)`);
// Nhà: hộp gốc vẫn chặn người đi (không lọt vào hốc cửa, lòng nhà), nhưng đạn / tầm nhìn dùng bộ hộp khoét theo hình
// thật (shotParts): hốc lõm sâu hơn 15 cm như lô gia, ban công lõm, mặt cửa hàng thụt vào không còn là tường ẩn.
// Chỉ khoét phần dưới 10 m (tầm người chơi bắn tới; trên đó chỉ có mái, lựu đã bay qua nóc nhờ hạ đỉnh hộp).
const SHOT_H = 10;
let shotIn = 0, shotOut = 0;
for (const c of colliders) {
  if (c.type !== 'building') continue;
  const top = Math.min(c.max[1], SHOT_H);
  const conv = (f) => f.map((b) => [round(b.lo[0]), round(Math.max(0, b.lo[1])), round(b.lo[2]), round(b.hi[0]), round(b.hi[1]), round(b.hi[2])]);
  const f = fitBox(c.min, [c.max[0], top, c.max[2]], 0, { res: 0.1, recess: 0.15 });
  const res = f ? conv(f) : [];
  // Phần trên 10 m (tầng trên lùi vào, mái dốc, tum): cũng đúc theo hình thật (thô hơn) thay vì một khối đặc phủ
  // cả mặt bằng nhà → bắn lên tầng trên / qua mép mái không còn trúng khoảng không
  if (c.max[1] > top) { const u = fitBox([c.min[0], top, c.min[2]], c.max, 0, { res: 0.15, recess: 0.2 }); if (u) res.push(...conv(u)); }
  if (!res.length) continue;
  if (res.length === 1 && res[0].every((v, k) => Math.abs(v - [...c.min, ...c.max][k]) < 0.01)) continue;
  shotIn++; shotOut += res.length;
  c.shotParts = res;
}
console.log(`Nhà: ${shotIn} nhà có hộp chặn đạn riêng theo hình thật (${shotOut} hộp)`);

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
