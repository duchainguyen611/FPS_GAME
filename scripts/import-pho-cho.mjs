// Đọc map_pho_cho.glb, ghi phần dữ liệu chơi (va chạm, điểm mốc, lưới đường đi) ra src/world/phoCho.json
// để game dựng MapData đồng bộ (không cần chờ tải mô hình). Chạy lại khi map .glb thay đổi:
//   node scripts/import-pho-cho.mjs [đường dẫn .glb]
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2] ?? 'public/assets/map/map_pho_cho.glb';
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
  colliders.push({
    name: n.name, type: n.extras?.type ?? 'building', penetrable: !!n.extras?.penetrable,
    min: [round(Math.min(...xs)), round(Math.min(...ys)), round(Math.min(...zs))],
    max: [round(Math.max(...xs)), round(Math.max(...ys)), round(Math.max(...zs))],
  });
});

// Điểm mốc
const markers = {};
nodes.forEach((n, i) => {
  if (!/^(spawn_|bomb_spawn|site_|buyzone_|callout_)/.test(n.name ?? '')) return;
  const m = world(i);
  // Hướng nhìn: trục +Z cục bộ của node
  markers[n.name] = { x: round(m[12]), y: round(m[13]), z: round(m[14]), fx: round(m[8]), fz: round(m[10]), extras: n.extras ?? {} };
});

const nav = json.scenes[json.scene ?? 0].extras?.nav_grid;
const out = { source: 'map_pho_cho.glb', navGrid: nav, colliders, markers };
writeFileSync('src/world/phoCho.json', JSON.stringify(out, null, 1));
console.log(`phoCho.json: ${colliders.length} hộp va chạm, ${Object.keys(markers).length} điểm mốc, lưới ${nav?.rows.length}×${nav?.rows[0]?.length}`);
