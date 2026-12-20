// Nén WEIGHTS_0 float → UNSIGNED_BYTE chuẩn hóa (không đổi hình với skin cứng 0/1), ghi ra file MỚI.
// Chạy: node tools/character-rebuild/pack_weights.mjs <vào.glb> <ra.glb>
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, out] = process.argv.slice(2);
if (!inp || !out || inp === out) throw new Error('cần <vào> <ra> khác nhau');
const b = readFileSync(inp);
const jl = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + jl).toString());
const binStart = 20 + jl + 8; const bin = b.slice(binStart, binStart + b.readUInt32LE(20 + jl));
const views = j.bufferViews.map((v) => bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
let maxErr = 0;
const done = new Set();
for (const m of j.meshes) for (const p of m.primitives) {
  const ai = p.attributes.WEIGHTS_0; if (ai === undefined || done.has(ai)) continue; done.add(ai);
  const a = j.accessors[ai]; if (a.componentType !== 5126) continue;
  const v = j.bufferViews[a.bufferView]; const src = views[a.bufferView];
  const stride = v.byteStride ?? 16; const u = new Uint8Array(a.count * 4);
  for (let i = 0; i < a.count; i++) {
    const w = [0, 1, 2, 3].map((k) => src.readFloatLE(i * stride + (a.byteOffset ?? 0) + k * 4));
    const q = w.map((x) => Math.round(x * 255)); const s = q.reduce((x, y) => x + y, 0); q[q.indexOf(Math.max(...q))] += 255 - s;
    q.forEach((x, k) => { u[i * 4 + k] = x; maxErr = Math.max(maxErr, Math.abs(x / 255 - w[k])); });
  }
  views.push(Buffer.from(u)); j.bufferViews.push({ buffer: 0, byteLength: u.length, target: 34962 });
  a.bufferView = j.bufferViews.length - 1; a.byteOffset = 0; a.componentType = 5121; a.normalized = true;
}
// Gom lại BIN, bỏ bufferView không còn dùng
const used = new Set(j.accessors.map((a) => a.bufferView));
(j.images ?? []).forEach((im) => used.add(im.bufferView));
const map = new Map(); const parts = []; let off = 0; const nv = [];
j.bufferViews.forEach((v, i) => {
  if (!used.has(i)) return;
  const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; }
  map.set(i, nv.length); nv.push({ ...v, byteOffset: off }); parts.push(views[i]); off += views[i].length;
});
j.bufferViews = nv;
j.accessors.forEach((a) => { if (a.bufferView !== undefined) a.bufferView = map.get(a.bufferView); });
(j.images ?? []).forEach((im) => { im.bufferView = map.get(im.bufferView); });
let B = Buffer.concat(parts); B = Buffer.concat([B, Buffer.alloc((4 - (B.length % 4)) % 4)]);
j.buffers = [{ byteLength: B.length }];
let J = Buffer.from(JSON.stringify(j)); J = Buffer.concat([J, Buffer.alloc((4 - (J.length % 4)) % 4, 0x20)]);
const H = Buffer.alloc(12); H.writeUInt32LE(0x46546c67, 0); H.writeUInt32LE(2, 4); H.writeUInt32LE(12 + 8 + J.length + 8 + B.length, 8);
const c = (len, t) => { const x = Buffer.alloc(8); x.writeUInt32LE(len, 0); x.writeUInt32LE(t, 4); return x; };
writeFileSync(out, Buffer.concat([H, c(J.length, 0x4e4f534a), J, c(B.length, 0x004e4942), B]));
console.log(out, b.length, '→', 12 + 16 + J.length + B.length, 'sai số trọng số tối đa', maxErr.toFixed(4));
