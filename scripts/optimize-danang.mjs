// Tạo map_da_nang_v2.glb nhẹ hơn từ map_da_nang.glb, KHÔNG đổi vị trí đỉnh / tam giác / UV (va chạm, map-holes, lineups giữ nguyên):
// - bỏ vật liệu, texture, ảnh không mesh nào dùng (giữ tên vật liệu đang dùng: code tra theo tên wood, sandstone, water…)
// - pháp tuyến, tiếp tuyến → int8 chuẩn hoá; màu đỉnh → uint8 chuẩn hoá (KHR_mesh_quantization, three đọc sẵn, không cần bộ giải nén)
// - chỉ số uint32 → uint16 khi lưới < 65 536 đỉnh
// - ảnh JPEG nén lại (Python PIL, có sẵn): màu q85, normal q92, chỉ thay khi nhỏ hơn; giữ độ phân giải
// - độ nhám vài vật liệu đang dùng để 0,8 mặc định → theo loại (vải 0,9, vữa 0,9)
// Chạy: node scripts/optimize-danang.mjs [vào=public/assets/map/map_da_nang.glb] [ra=public/assets/map/map_da_nang_v2.glb]
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const [IN = 'public/assets/map/map_da_nang.glb', OUT = 'public/assets/map/map_da_nang_v2.glb'] = process.argv.slice(2);
const src = readFileSync(IN);
const jl = src.readUInt32LE(12);
const j = JSON.parse(src.subarray(20, 20 + jl).toString());
const bin = src.subarray(20 + jl + 8);
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** Đọc accessor thành mảng (không có byteStride trong file này — kiểm ở dưới). */
function read(ai) {
  const a = j.accessors[ai], bv = j.bufferViews[a.bufferView];
  if (bv.byteStride) throw new Error('byteStride chưa hỗ trợ');
  const T = COMP[a.componentType], n = a.count * NCOMP[a.type];
  const off = bin.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return new T(bin.buffer.slice(off, off + n * T.BYTES_PER_ELEMENT));
}

const chunks = []; let size = 0;
const views = [], accessors = [];
function addView(bytes, target, stride) {
  const pad = (4 - (size % 4)) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; }
  views.push({ buffer: 0, byteOffset: size, byteLength: bytes.byteLength, ...(target ? { target } : {}), ...(stride ? { byteStride: stride } : {}) });
  chunks.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)); size += bytes.byteLength;
  return views.length - 1;
}
function addAccessor(old, arr, componentType, type, extra = {}) {
  const view = addView(arr, extra.target, extra.stride);
  const a = { bufferView: view, componentType, count: old.count, type };
  if (old.min && componentType === old.componentType) { a.min = old.min; a.max = old.max; }
  if (extra.normalized) a.normalized = true;
  accessors.push(a); return accessors.length - 1;
}
/** Vectơ đơn vị → int8 chuẩn hoá, mỗi đỉnh chiếm 4 byte (đủ căn lề). */
function toI8(f, comps) {
  const n = f.length / comps, out = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < comps; k++) out[i * 4 + k] = Math.max(-127, Math.min(127, Math.round(f[i * comps + k] * 127)));
  return out;
}
function toU8(f, comps) {
  const n = f.length / comps, out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < comps; k++) out[i * 4 + k] = Math.max(0, Math.min(255, Math.round(f[i * comps + k] * 255)));
  return out;
}

// Vật liệu đang dùng → đánh số lại
const usedMat = [...new Set(j.meshes.flatMap((m) => m.primitives.map((p) => p.material)))].sort((a, b) => a - b);
const matMap = new Map(usedMat.map((m, i) => [m, i]));
const ROUGH = { lantern_red: 0.9, lantern_yellow: 0.9, church_trim: 0.9 };
const materials = usedMat.map((i) => {
  const m = structuredClone(j.materials[i]);
  if (ROUGH[m.name] != null) m.pbrMetallicRoughness.roughnessFactor = ROUGH[m.name];
  return m;
});
// Texture / ảnh đang dùng
const texRefs = [];
for (const m of materials) for (const r of [m.pbrMetallicRoughness?.baseColorTexture, m.normalTexture, m.occlusionTexture, m.emissiveTexture, m.pbrMetallicRoughness?.metallicRoughnessTexture]) if (r) texRefs.push(r);
const usedTex = [...new Set(texRefs.map((r) => r.index))].sort((a, b) => a - b);
const texMap = new Map(usedTex.map((t, i) => [t, i]));
for (const r of texRefs) r.index = texMap.get(r.index);
const usedImg = [...new Set(usedTex.map((t) => j.textures[t].source))].sort((a, b) => a - b);
const imgMap = new Map(usedImg.map((s, i) => [s, i]));
const textures = usedTex.map((t) => ({ ...j.textures[t], source: imgMap.get(j.textures[t].source) }));

// Lưới
let qNor = 0, qTan = 0, qCol = 0, i16 = 0;
const meshes = j.meshes.map((m) => ({
  ...m,
  primitives: m.primitives.map((p) => {
    const attributes = {};
    for (const [k, ai] of Object.entries(p.attributes)) {
      const old = j.accessors[ai], f = read(ai);
      if (k === 'NORMAL' && old.componentType === 5126) { attributes[k] = addAccessor(old, toI8(f, 3), 5120, 'VEC3', { normalized: true, target: 34962, stride: 4 }); qNor++; }
      else if (k === 'TANGENT' && old.componentType === 5126) { attributes[k] = addAccessor(old, toI8(f, 4), 5120, 'VEC4', { normalized: true, target: 34962 }); qTan++; }
      else if (k === 'COLOR_0' && old.componentType === 5126 && old.type === 'VEC3') { attributes[k] = addAccessor(old, toU8(f, 3), 5121, 'VEC3', { normalized: true, target: 34962, stride: 4 }); qCol++; }
      else attributes[k] = addAccessor(old, f, old.componentType, old.type, { target: 34962 });
    }
    const io = j.accessors[p.indices], idx = read(p.indices);
    const nv = j.accessors[p.attributes.POSITION].count;
    let indices;
    if (nv < 65536 && io.componentType === 5125) { indices = addAccessor(io, Uint16Array.from(idx), 5123, 'SCALAR', { target: 34963 }); i16++; }
    else indices = addAccessor(io, idx, io.componentType, 'SCALAR', { target: 34963 });
    return { ...p, attributes, indices, material: matMap.get(p.material) };
  }),
}));

// Ảnh
let imgBefore = 0, imgAfter = 0;
const images = usedImg.map((s) => {
  const im = j.images[s], bv = j.bufferViews[im.bufferView];
  const data = bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
  imgBefore += data.length;
  let out = data;
  if (im.mimeType === 'image/jpeg') {
    const q = im.name.endsWith('_n') ? 92 : 85;
    const r = spawnSync('python', ['-I', '-c', `import sys,io\nfrom PIL import Image\nI=Image.open(io.BytesIO(sys.stdin.buffer.read()))\nb=io.BytesIO()\nI.save(b,'JPEG',quality=${q},optimize=True,progressive=False,subsampling=0 if ${q}>90 else 2)\nsys.stdout.buffer.write(b.getvalue())`], { input: data, maxBuffer: 64 << 20 });
    if (r.status === 0 && r.stdout.length && r.stdout.length < data.length) out = r.stdout;
  }
  imgAfter += out.length;
  return { name: im.name, mimeType: im.mimeType, bufferView: addView(new Uint8Array(out)) };
});

const json = {
  ...j,
  extensionsUsed: [...new Set([...(j.extensionsUsed ?? []), 'KHR_mesh_quantization'])],
  extensionsRequired: [...new Set([...(j.extensionsRequired ?? []), 'KHR_mesh_quantization'])],
  meshes, materials, textures, images, accessors, bufferViews: views,
  buffers: [{ byteLength: 0 }],
};
const pad4 = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
let binBuf = pad4(Buffer.concat(chunks), 0);
json.buffers[0].byteLength = binBuf.length;

// Nén meshopt KHÔNG mất dữ liệu (EXT_meshopt_compression, chế độ ATTRIBUTES / TRIANGLES, không bộ lọc): đỉnh, chỉ số
// giải nén ra đúng từng byte như trên. Bộ đệm 1 là chỗ giải nén (fallback, không có dữ liệu trong file).
// Tắt bằng --no-meshopt.
if (!process.argv.includes('--no-meshopt')) {
  const { MeshoptEncoder: E } = await import('meshoptimizer');
  await E.ready;
  const ESIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, NCV = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const accOf = new Map(); for (const a of accessors) accOf.set(a.bufferView, a);
  const out = []; let osz = 0, fsz = 0;
  const put = (b) => { const pad = (4 - (osz % 4)) % 4; if (pad) { out.push(Buffer.alloc(pad)); osz += pad; } const at = osz; out.push(b); osz += b.length; return at; };
  for (const v of views) {
    const data = binBuf.subarray(v.byteOffset, v.byteOffset + v.byteLength);
    const a = accOf.get(views.indexOf(v));
    if (!a || !v.target) { v.byteOffset = put(Buffer.from(data)); continue; }   // ảnh: giữ thô
    const u8 = new Uint8Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
    let mode, stride, count, enc;
    if (v.target === 34963) { mode = 'TRIANGLES'; stride = ESIZE[a.componentType]; count = a.count; enc = E.encodeIndexBuffer(u8, count, stride); }
    else { mode = 'ATTRIBUTES'; stride = v.byteStride ?? ESIZE[a.componentType] * NCV[a.type]; count = v.byteLength / stride; enc = E.encodeVertexBuffer(u8, count, stride); }
    if (stride % 4 && mode === 'ATTRIBUTES') throw new Error('byteStride phải chia hết cho 4');
    const at = put(Buffer.from(enc));
    fsz = (fsz + 3) & ~3;
    v.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: at, byteLength: enc.length, byteStride: stride, mode, count } };
    v.buffer = 1; v.byteOffset = fsz; fsz += v.byteLength;
  }
  binBuf = pad4(Buffer.concat(out), 0);
  json.buffers = [{ byteLength: binBuf.length }, { byteLength: fsz, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  for (const k of ['extensionsUsed', 'extensionsRequired']) json[k] = [...new Set([...json[k], 'EXT_meshopt_compression'])];
}
const jsonBuf = pad4(Buffer.from(JSON.stringify(json)), 0x20);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
writeFileSync(OUT, Buffer.concat([head, ch(jsonBuf.length, 0x4e4f534a), jsonBuf, ch(binBuf.length, 0x004e4942), binBuf]));
console.log(`${IN} ${(src.length / 1e6).toFixed(2)} MB → ${OUT} ${((20 + jsonBuf.length + 8 + binBuf.length) / 1e6).toFixed(2)} MB`);
console.log(`vật liệu ${j.materials.length} → ${materials.length}, texture ${j.textures.length} → ${textures.length}, ảnh ${(imgBefore / 1e6).toFixed(2)} → ${(imgAfter / 1e6).toFixed(2)} MB`);
console.log(`lượng tử: normal ${qNor}, tangent ${qTan}, color ${qCol}, chỉ số uint16 ${i16}/${meshes.reduce((s, m) => s + m.primitives.length, 0)}`);
