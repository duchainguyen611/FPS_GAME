// Thu gọn GLB không đổi hình dáng / màu: bỏ accessor + bufferView không dùng, gộp đỉnh trùng hệt (byte-by-byte) và
// dựng chỉ số (indices). Chỉ hỗ trợ GLB không texture, không skin/animation (súng góc nhìn thứ ba).
// node tools/weapon-rebuild/compact.mjs <in.glb> <out.glb>
import { readFileSync, writeFileSync } from 'node:fs';
const [inf, outf] = process.argv.slice(2);
const b = readFileSync(inf); const jl = b.readUInt32LE(12);
const j = JSON.parse(b.subarray(20, 20 + jl).toString()); const bin = b.subarray(20 + jl + 8);
if (j.skins?.length || j.animations?.length || j.images?.length) throw new Error('chỉ dành cho GLB tĩnh không texture');
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, SZ = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 };
const raw = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], es = NC[a.type] * SZ[a.componentType], st = v.byteStride ?? es;
  const o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return { a, es, get: (k) => bin.subarray(o + k * st, o + k * st + es) }; };
const chunks = []; let off = 0; const views = [], accs = [];
const push = (buf, target) => { const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; }
  views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}) }); chunks.push(buf); off += buf.length; return views.length - 1; };
for (const m of j.meshes) for (const p of m.primitives) {
  const names = Object.keys(p.attributes); const R = names.map((n) => raw(p.attributes[n]));
  const count = R[0].a.count; const idxIn = p.indices !== undefined ? raw(p.indices) : null;
  const order = idxIn ? Array.from({ length: idxIn.a.count }, (_, k) => { const x = idxIn.get(k); return idxIn.es === 4 ? x.readUInt32LE(0) : idxIn.es === 2 ? x.readUInt16LE(0) : x[0]; }) : Array.from({ length: count }, (_, k) => k);
  const map = new Map(); const keep = []; const idx = [];
  for (const v of order) { const key = R.map((r) => r.get(v).toString('latin1')).join('|'); let n = map.get(key); if (n === undefined) { n = keep.length; keep.push(v); map.set(key, n); } idx.push(n); }
  names.forEach((n, i) => {
    const r = R[i]; const buf = Buffer.concat(keep.map((v) => r.get(v)));
    const a = { bufferView: push(buf, 34962), componentType: r.a.componentType, count: keep.length, type: r.a.type, ...(r.a.normalized ? { normalized: true } : {}) };
    if (n === 'POSITION') { const f = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)); a.min = [0, 1, 2].map((c) => Math.min(...Array.from({ length: keep.length }, (_, k) => f[k * 3 + c]))); a.max = [0, 1, 2].map((c) => Math.max(...Array.from({ length: keep.length }, (_, k) => f[k * 3 + c]))); }
    accs.push(a); p.attributes[n] = accs.length - 1;
  });
  const big = keep.length > 65535; const ib = big ? Buffer.from(new Uint32Array(idx).buffer) : Buffer.from(new Uint16Array(idx).buffer);
  accs.push({ bufferView: push(ib, 34963), componentType: big ? 5125 : 5123, count: idx.length, type: 'SCALAR' }); p.indices = accs.length - 1;
  console.log(m.name, 'đỉnh', count, '→', keep.length, 'tam giác', idx.length / 3);
}
j.accessors = accs; j.bufferViews = views;
let nb = Buffer.concat(chunks); nb = Buffer.concat([nb, Buffer.alloc((4 - (nb.length % 4)) % 4)]); j.buffers = [{ byteLength: nb.length }];
let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const h = Buffer.alloc(12); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + nb.length, 8);
const ch = (l, t) => { const x = Buffer.alloc(8); x.writeUInt32LE(l, 0); x.writeUInt32LE(t, 4); return x; };
writeFileSync(outf, Buffer.concat([h, ch(js.length, 0x4e4f534a), js, ch(nb.length, 0x004e4942), nb]));
console.log('ghi', outf, 28 + js.length + nb.length, 'B');
