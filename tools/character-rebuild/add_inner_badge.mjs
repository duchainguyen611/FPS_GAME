// Thêm phù hiệu tay áo vào MẶT TRONG bắp tay (hoạt ảnh cầm súng xoắn bắp tay nửa vòng → mặt ngoài quay vào thân).
// Chép mỗi miếng "sleeve_badge" (4 đỉnh) sang mặt trong cùng bắp tay: lật X, lật pháp tuyến, lật U, đảo chiều tam giác,
// giữ nguyên skin (100% UpperArm). Ghi ra file MỚI.  Chạy: node tools/character-rebuild/add_inner_badge.mjs <vào.glb> <ra.glb>
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, out] = process.argv.slice(2);
if (!inp || !out || inp === out) throw new Error('cần <vào> <ra> khác nhau');
const b = readFileSync(inp);
const jl = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + jl).toString());
const bin = b.slice(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
const views = j.bufferViews.map((v) => Buffer.from(bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)));
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, CS = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const esz = (a) => NC[a.type] * CS[a.componentType];
const raw = (ai) => { const a = j.accessors[ai], v = j.bufferViews[a.bufferView], s = v.byteStride ?? esz(a), e = esz(a), src = views[a.bufferView], o = Buffer.alloc(a.count * e); for (let i = 0; i < a.count; i++) src.copy(o, i * e, (a.byteOffset ?? 0) + i * s, (a.byteOffset ?? 0) + i * s + e); return o; };
const put = (ai, buf, count) => { views.push(buf); j.bufferViews.push({ buffer: 0, byteLength: buf.length }); const a = j.accessors[ai]; a.bufferView = j.bufferViews.length - 1; a.byteOffset = 0; a.count = count; };
const prims = j.meshes.flatMap((m) => m.primitives);
const badge = prims.find((p) => j.materials[p.material].name === 'sleeve_badge');
const camo = prims.find((p) => j.materials[p.material].name === 'camo');
if (!badge || !camo) throw new Error('không thấy sleeve_badge/camo');
const skinJoints = j.skins[0].joints.map((n) => j.nodes[n].name);
// Mặt trong bắp tay: |x| nhỏ nhất của đỉnh rằn ri gắn UpperArm_L/R
const cp = raw(camo.attributes.POSITION), cj = raw(camo.attributes.JOINTS_0);
const cjs = CS[j.accessors[camo.attributes.JOINTS_0].componentType];
const inner = {};
for (let i = 0; i < j.accessors[camo.attributes.POSITION].count; i++) {
  const jn = skinJoints[cjs === 1 ? cj[i * 4] : cj.readUInt16LE(i * 8)];
  if (!/^UpperArm_[LR]$/.test(jn)) continue;
  const x = Math.abs(cp.readFloatLE(i * 12)); inner[jn] = Math.min(inner[jn] ?? 9, x);
}
const n0 = j.accessors[badge.attributes.POSITION].count;
const pos = raw(badge.attributes.POSITION);
const bj = raw(badge.attributes.JOINTS_0); const bjs = CS[j.accessors[badge.attributes.JOINTS_0].componentType];
for (const [name, ai] of Object.entries(badge.attributes)) {
  const a = j.accessors[ai], r = raw(ai), e = esz(a), add = Buffer.from(r);
  for (let i = 0; i < n0; i++) {
    const jn = skinJoints[bjs === 1 ? bj[i * 4] : bj.readUInt16LE(i * 8)];
    if (name === 'POSITION') { const x = pos.readFloatLE(i * 12); add.writeFloatLE(Math.sign(x) * (inner[jn] - 0.0008), i * 12); }
    if (name === 'NORMAL') add.writeFloatLE(-r.readFloatLE(i * 12), i * 12);
    if (name === 'TEXCOORD_0') { /* lật U trong ô của miếng */ }
  }
  if (name === 'TEXCOORD_0') {
    for (let q = 0; q < n0; q += 4) { const us = [0, 1, 2, 3].map((k) => r.readFloatLE((q + k) * 8)); const lo = Math.min(...us), hi = Math.max(...us); us.forEach((u, k) => add.writeFloatLE(lo + hi - u, (q + k) * 8)); }
  }
  if (name === 'POSITION') { a.min = undefined; a.max = undefined; }
  put(ai, Buffer.concat([r, add]), n0 * 2);
  if (name === 'POSITION') { const all = Buffer.concat([r, add]); const mn = [9, 9, 9], mx = [-9, -9, -9]; for (let i = 0; i < n0 * 2; i++) for (let k = 0; k < 3; k++) { const v = all.readFloatLE(i * 12 + k * 4); mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); } a.min = mn; a.max = mx; }
}
const ia = j.accessors[badge.indices], ir = raw(badge.indices), isz = CS[ia.componentType];
const rd = (k) => (isz === 2 ? ir.readUInt16LE(k * 2) : isz === 4 ? ir.readUInt32LE(k * 4) : ir[k]);
const idx = []; for (let k = 0; k < ia.count; k++) idx.push(rd(k));
const more = []; for (let k = 0; k < idx.length; k += 3) more.push(idx[k] + n0, idx[k + 2] + n0, idx[k + 1] + n0);
const allI = [...idx, ...more]; const ib = Buffer.alloc(allI.length * 2); allI.forEach((v, k) => ib.writeUInt16LE(v, k * 2));
ia.componentType = 5123; put(badge.indices, ib, allI.length);
// Gom lại BIN
const used = new Set(j.accessors.map((a) => a.bufferView)); (j.images ?? []).forEach((im) => used.add(im.bufferView));
const map = new Map(); const parts = []; let off = 0; const nv = [];
j.bufferViews.forEach((v, i) => { if (!used.has(i)) return; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } map.set(i, nv.length); const { byteStride, ...rest } = v; const keep = j.accessors.some((a) => a.bufferView === i && a.byteOffset) ? v : rest; nv.push({ ...keep, byteOffset: off }); parts.push(views[i]); off += views[i].length; });
j.bufferViews = nv; j.accessors.forEach((a) => { if (a.bufferView !== undefined) a.bufferView = map.get(a.bufferView); }); (j.images ?? []).forEach((im) => { im.bufferView = map.get(im.bufferView); });
let B = Buffer.concat(parts); B = Buffer.concat([B, Buffer.alloc((4 - (B.length % 4)) % 4)]); j.buffers = [{ byteLength: B.length }];
let J = Buffer.from(JSON.stringify(j)); J = Buffer.concat([J, Buffer.alloc((4 - (J.length % 4)) % 4, 0x20)]);
const H = Buffer.alloc(12); H.writeUInt32LE(0x46546c67, 0); H.writeUInt32LE(2, 4); H.writeUInt32LE(28 + J.length + B.length, 8);
const c = (len, t) => { const x = Buffer.alloc(8); x.writeUInt32LE(len, 0); x.writeUInt32LE(t, 4); return x; };
writeFileSync(out, Buffer.concat([H, c(J.length, 0x4e4f534a), J, c(B.length, 0x004e4942), B]));
console.log(out, 'mặt trong', JSON.stringify(inner), 'miếng', n0 / 4, '→', n0 / 2, 'byte', 28 + J.length + B.length);
