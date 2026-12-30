// Thu gọn GLB súng mới (new_gun.py xuất ra), không đổi hình: pháp tuyến → int8, màu đỉnh → uint8, gộp đỉnh trùng.
// Chỉ dùng cho GLB tĩnh không texture. Toạ độ giữ float vì hoa văn (gunPaint.ts) tính theo mét.
// node tools/weapon-rebuild/shrink.mjs <file.glb>...   (ghi đè chính file đó)
import { readFileSync, writeFileSync } from 'node:fs';
const COMP = { 5126: [Float32Array, 1], 5125: [Uint32Array, 1], 5123: [Uint16Array, 65535], 5121: [Uint8Array, 255], 5120: [Int8Array, 127] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
for (const file of process.argv.slice(2)) {
  const b = readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(28 + jl);
  if (j.skins || j.animations || j.images) throw new Error(file + ': chỉ dành cho GLB tĩnh không texture');
  /** Đọc accessor thành số thực (đã chia chuẩn hoá). */
  const read = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = NC[a.type], [T, max] = COMP[a.componentType], es = n * T.BYTES_PER_ELEMENT, st = v.byteStride ?? es;
    const out = new Float64Array(a.count * n), o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    for (let k = 0; k < a.count; k++) { const s = new T(new Uint8Array(bin.subarray(o + k * st, o + k * st + es)).buffer); for (let c = 0; c < n; c++) out[k * n + c] = a.normalized ? s[c] / max : s[c]; }
    return { n, out, count: a.count };
  };
  const chunks = [], views = [], accs = []; let off = 0;
  const push = (arr, target, stride) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (buf.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, target, ...(stride ? { byteStride: stride } : {}) }); chunks.push(buf, Buffer.alloc(pad)); off += buf.length + pad; return views.length - 1; };
  let tris = 0, verts = 0;
  for (const p of j.meshes.flatMap((m) => m.primitives)) {
    const P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), C = read(p.attributes.COLOR_0), I = p.indices === undefined ? Array.from({ length: P.count }, (_, k) => k) : [...read(p.indices).out];
    const map = new Map(), pos = [], nor = [], col = [], idx = [];
    for (const v of I) {
      const n = [0, 1, 2].map((c) => Math.round(N.out[v * 3 + c] * 127)), c = [0, 1, 2].map((c) => Math.round(C.out[v * C.n + c] * 255)), q = [0, 1, 2].map((c) => Math.fround(P.out[v * 3 + c]));
      const key = [...q, ...n, ...c].join(); let k = map.get(key);
      if (k === undefined) { map.set(key, k = pos.length / 3); pos.push(...q); nor.push(...n, 0); col.push(...c, 255); }
      idx.push(k);
    }
    const count = pos.length / 3; verts += count; tris += idx.length / 3;
    const lohi = (f) => [0, 1, 2].map((c) => { let m = pos[c]; for (let k = c; k < pos.length; k += 3) m = f(m, pos[k]); return m; });
    const add = (a) => accs.push(a) - 1;
    p.attributes = {
      POSITION: add({ bufferView: push(new Float32Array(pos), 34962), componentType: 5126, count, type: 'VEC3', min: lohi(Math.min), max: lohi(Math.max) }),
      NORMAL: add({ bufferView: push(new Int8Array(nor), 34962, 4), componentType: 5120, normalized: true, count, type: 'VEC3' }),
      COLOR_0: add({ bufferView: push(new Uint8Array(col), 34962), componentType: 5121, normalized: true, count, type: 'VEC4' }),
    };
    p.indices = add({ bufferView: push(count > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 34963), componentType: count > 65535 ? 5125 : 5123, count: idx.length, type: 'SCALAR' });
  }
  Object.assign(j, { accessors: accs, bufferViews: views, buffers: [{ byteLength: off }], extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'] });
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const h = Buffer.alloc(20), t = Buffer.alloc(8), nb = Buffer.concat(chunks);
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + nb.length, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); t.writeUInt32LE(nb.length, 0); t.writeUInt32LE(0x004e4942, 4);
  writeFileSync(file, Buffer.concat([h, js, t, nb]));
  console.log(file.split(/[\\/]/).slice(-2).join('/'), tris, 'tam giác', verts, 'đỉnh', Math.round((28 + js.length + nb.length) / 1024), 'KB');
}
