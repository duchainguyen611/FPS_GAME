// Đọc hộp va chạm của bản đồ Huế từ public/assets/map/map_hue.glb (node "Collision", mỗi hộp một khối tên
// col_<loại>_<số>, chỉ dịch chuyển không xoay) → src/world/hue/hueColliders.json để game dựng va chạm, lưới đường đi.
// Chạy lại mỗi khi sửa map_hue.glb: node scripts/import-hue-glb.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const src = process.argv[2] ?? 'public/assets/map/map_hue.glb';
const out = 'src/world/hue/hueColliders.json';
const b = readFileSync(src);
if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('Không phải file .glb');
const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
const r = (v) => Math.round(v * 1000) / 1000;
const boxes = [];
// Chỉ khối còn nằm trong cảnh: khối đã xoá trong trình sửa vẫn có thể sót lại trong file nhưng không gắn vào cây
// node nào (không hiện) → bỏ, không thì thành tường vô hình
const live = new Set(), stack = [...(j.scenes[j.scene ?? 0]?.nodes ?? [])];
while (stack.length) { const i = stack.pop(); if (live.has(i)) continue; live.add(i); stack.push(...(j.nodes[i].children ?? [])); }
for (const [idx, n] of j.nodes.entries()) {
  if (!live.has(idx)) continue;
  const m = /^col_([a-z]+)_\d+$/.exec(n.name ?? '');
  if (!m || n.mesh === undefined) continue;
  if (n.rotation || n.scale || n.matrix?.some((v, i) => [0, 5, 10, 15].includes(i) ? v !== 1 : i < 12 && v !== 0))
    throw new Error(`${n.name}: hộp va chạm bị xoay / co giãn — chỉ được dịch chuyển`);
  const t = n.translation ?? (n.matrix ? n.matrix.slice(12, 15) : [0, 0, 0]);
  const a = j.accessors[j.meshes[n.mesh].primitives[0].attributes.POSITION];
  boxes.push([m[1], ...[0, 1, 2].map((k) => r(t[k] + a.min[k])), ...[0, 1, 2].map((k) => r(t[k] + a.max[k]))]);
}
writeFileSync(out, JSON.stringify({ source: src.split('\\').join('/'), boxes }));
const kinds = {};
for (const x of boxes) kinds[x[0]] = (kinds[x[0]] ?? 0) + 1;
console.log(`${boxes.length} hộp → ${out}`, kinds);
