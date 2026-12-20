// Thêm phù hiệu tay áo vào MẶT TRONG, TRƯỚC, SAU bắp tay (đủ 4 mặt) + làm vật liệu sáng hơn chút (hoạt ảnh cầm súng xoắn bắp tay nửa vòng → mặt ngoài quay vào thân).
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
const inner = {}; const box = {};
for (let i = 0; i < j.accessors[camo.attributes.POSITION].count; i++) {
  const jn = skinJoints[cjs === 1 ? cj[i * 4] : cj.readUInt16LE(i * 8)];
  if (!/^UpperArm_[LR]$/.test(jn)) continue;
  const x = Math.abs(cp.readFloatLE(i * 12)); inner[jn] = Math.min(inner[jn] ?? 9, x);
  const z = cp.readFloatLE(i * 12 + 8); const B = (box[jn] ??= { x1: 0, z0: 9, z1: -9 }); B.x1 = Math.max(B.x1, x); B.z0 = Math.min(B.z0, z); B.z1 = Math.max(B.z1, z);
}
const n0 = j.accessors[badge.attributes.POSITION].count;
if (n0 !== 8) throw new Error('vào phải là bản 2 miếng (v13), có ' + n0 / 4);
const pos = raw(badge.attributes.POSITION);
// Phóng to miếng (mặc định ×1,35 ≈ 10×11 cm, vừa mặt bắp tay 10,5 cm) và áp sát mặt ngoài bắp tay
const SC = +(process.env.BADGE_SCALE ?? 1.35);
for (let q = 0; q < n0; q += 4) {
  const c = [1, 2].map((k) => [0, 1, 2, 3].reduce((s, v) => s + pos.readFloatLE((q + v) * 12 + k * 4), 0) / 4);
  for (let v = 0; v < 4; v++) [1, 2].forEach((k, n) => pos.writeFloatLE(c[n] + (pos.readFloatLE((q + v) * 12 + k * 4) - c[n]) * SC, (q + v) * 12 + k * 4));
}
const bj = raw(badge.attributes.JOINTS_0); const bjs = CS[j.accessors[badge.attributes.JOINTS_0].componentType];
// Bản Codex gắn phù hiệu vào xương Chest → khi bắp tay xoay, miếng dán đứng yên và bị tay che. Gắn lại 100% UpperArm theo bên.
const jn = (i) => (pos.readFloatLE(i * 12) > 0 ? 'UpperArm_L' : 'UpperArm_R');
{ const ja = badge.attributes.JOINTS_0, wa = badge.attributes.WEIGHTS_0, jr = raw(ja), wr = raw(wa), wsz = CS[j.accessors[wa].componentType];
  for (let i = 0; i < n0; i++) { const k = skinJoints.indexOf(jn(i)); for (let c = 0; c < 4; c++) { if (bjs === 1) jr[i * 4 + c] = c ? 0 : k; else jr.writeUInt16LE(c ? 0 : k, i * 8 + c * 2); if (wsz === 1) wr[i * 4 + c] = c ? 0 : 255; else if (wsz === 4) wr.writeFloatLE(c ? 0 : 1, i * 16 + c * 4); else wr.writeUInt16LE(c ? 0 : 65535, i * 8 + c * 2); } }
  put(ja, jr, n0); put(wa, wr, n0); }
// Mỗi bản sao: hàm đổi (x,z) đỉnh gốc mặt ngoài → vị trí mới, pháp tuyến mới, có lật U không
const E = 0.0008;
const copies = [
  { // mặt trong
    p: (x, z, i) => [Math.sign(x) * (inner[jn(i)] - E), z], n: (s) => [-s, 0, 0], flip: true },
  { // mặt trước (+Z glTF)
    p: (x, z, i) => { const B = box[jn(i)], cx = Math.sign(x) * (inner[jn(i)] + B.x1) / 2; return [cx + Math.sign(x) * z, B.z1 + E]; }, n: () => [0, 0, 1], flip: false },
  { // mặt sau (−Z)
    p: (x, z, i) => { const B = box[jn(i)], cx = Math.sign(x) * (inner[jn(i)] + B.x1) / 2; return [cx - Math.sign(x) * z, B.z0 - E]; }, n: () => [0, 0, -1], flip: false },
];
const FLIPS = (process.env.FLIPS ?? '1,0,0').split(',').map(Number);
for (const [name, ai] of Object.entries(badge.attributes)) {
  const a = j.accessors[ai], r = name === 'POSITION' ? Buffer.from(pos) : raw(ai), outs = [r];
  if (name === 'POSITION') for (let i = 0; i < n0; i++) { const x = r.readFloatLE(i * 12); r.writeFloatLE(Math.sign(x) * (box[jn(i)].x1 + E), i * 12); }
  copies.forEach((cp_, ci) => {
    const add = Buffer.from(r);
    for (let i = 0; i < n0; i++) {
      const x = pos.readFloatLE(i * 12), z = pos.readFloatLE(i * 12 + 8);
      if (name === 'POSITION') { const [nx, nz] = cp_.p(x, z, i); add.writeFloatLE(nx, i * 12); add.writeFloatLE(nz, i * 12 + 8); }
      if (name === 'NORMAL') cp_.n(Math.sign(x)).forEach((v, k) => add.writeFloatLE(v, i * 12 + k * 4));
    }
    if (name === 'TEXCOORD_0' && FLIPS[ci]) for (let q = 0; q < n0; q += 4) { const us = [0, 1, 2, 3].map((k) => r.readFloatLE((q + k) * 8)); const lo = Math.min(...us), hi = Math.max(...us); us.forEach((u, k) => add.writeFloatLE(lo + hi - u, (q + k) * 8)); }
    outs.push(add);
  });
  const all = Buffer.concat(outs); put(ai, all, n0 * outs.length);
  if (name === 'POSITION') { const mn = [9, 9, 9], mx = [-9, -9, -9]; for (let i = 0; i < n0 * outs.length; i++) for (let k = 0; k < 3; k++) { const v = all.readFloatLE(i * 12 + k * 4); mn[k] = Math.min(mn[k], v); mx[k] = Math.max(mx[k], v); } a.min = mn; a.max = mx; }
}
const ia = j.accessors[badge.indices], ir = raw(badge.indices), isz = CS[ia.componentType];
const rd = (k) => (isz === 2 ? ir.readUInt16LE(k * 2) : isz === 4 ? ir.readUInt32LE(k * 4) : ir[k]);
const idx = []; for (let k = 0; k < ia.count; k++) idx.push(rd(k));
const allI = [...idx];
copies.forEach((c_, ci) => { for (let k = 0; k < idx.length; k += 3) allI.push(idx[k] + n0 * (ci + 1), idx[k + 2] + n0 * (ci + 1), idx[k + 1] + n0 * (ci + 1)); });
const ib = Buffer.alloc(allI.length * 2); allI.forEach((v, k) => ib.writeUInt16LE(v, k * 2));
ia.componentType = 5123; put(badge.indices, ib, allI.length);
// Vật liệu phù hiệu: hai mặt + tự sáng nhẹ bằng chính ảnh (không phát sáng chói) để không chìm trong bóng
const bm = j.materials[badge.material]; bm.doubleSided = true;
const EM = +(process.env.EMISSIVE ?? 0.3);
if (EM > 0 && bm.pbrMetallicRoughness?.baseColorTexture) { bm.emissiveTexture = { ...bm.pbrMetallicRoughness.baseColorTexture }; bm.emissiveFactor = [EM, EM, EM]; }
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
console.log(out, 'hộp bắp tay', JSON.stringify(box), 'trong', JSON.stringify(inner), 'byte', 28 + J.length + B.length);
