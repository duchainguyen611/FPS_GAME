// Tách phần hình (node "Visual") của map_ha_noi.glb / map_sai_gon.glb thành các ô vuông theo mặt bằng để three loại được
// phần ngoài tầm nhìn (frustum culling). KHÔNG đổi hình học: giữ nguyên từng đỉnh (toạ độ đã lượng tử, pháp tuyến, màu,
// UV), từng tam giác, vật liệu, node va chạm col_*, Markers. Mỗi vật rời (tam giác nối nhau qua đỉnh chung) đi trọn vào
// một ô theo tâm hộp bọc của nó → không cắt đôi vật (map-holes tách vật theo lưới).
// Chạy: node scripts/split-map-tiles.mjs <vào.glb> <ra.glb> [cạnh ô, m = 32]
import { readFileSync, writeFileSync } from 'node:fs';

const [IN, OUT, TILE_M = '32'] = process.argv.slice(2);
const TILE = Number(TILE_M);
const src = readFileSync(IN);
const jl = src.readUInt32LE(12);
const j = JSON.parse(src.subarray(20, 20 + jl).toString());
const bin = src.subarray(20 + jl + 8);
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

const visNode = j.nodes.find((n) => n.name === 'Visual');
const visMesh = j.meshes[visNode.mesh];
const S = visNode.scale ?? [1, 1, 1], T = visNode.translation ?? [0, 0, 0];

/** Đọc thô một accessor: trả về (đỉnh i) → mảng byte của phần tử, để chép nguyên văn. */
function raw(ai) {
  const a = j.accessors[ai], v = j.bufferViews[a.bufferView];
  const el = SIZE[a.componentType] * NC[a.type], stride = v.byteStride ?? el;
  const base = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return { a, el, stride, at: (i) => bin.subarray(base + i * stride, base + i * stride + el) };
}
function num(ai) {
  const r = raw(ai), a = r.a, cs = SIZE[a.componentType], n = NC[a.type];
  const rd = { 5120: 'readInt8', 5121: 'readUInt8', 5122: 'readInt16LE', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' }[a.componentType];
  const div = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
  return (i, k) => { const v = r.at(i)[rd](k * cs); return a.normalized ? Math.max(v / div, -1) : v; };
}

// ── gom vật rời của từng primitive vào ô ──
const tiles = new Map();   // khoá "vật liệu|ô" → { material, attrsSig, parts: [{prim, verts:Set→list, tris}] }
let comps = 0;
visMesh.primitives.forEach((p, pi) => {
  const idxA = num(p.indices), n = j.accessors[p.indices].count, pos = num(p.attributes.POSITION);
  const nv = j.accessors[p.attributes.POSITION].count;
  const par = Int32Array.from({ length: nv }, (_, i) => i);
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < n; t += 3) { const a = find(idxA(t, 0)); par[find(idxA(t + 1, 0))] = a; par[find(idxA(t + 2, 0))] = a; }
  const box = new Map();
  for (let i = 0; i < nv; i++) {
    const r = find(i), x = pos(i, 0) * S[0] + T[0], z = pos(i, 2) * S[2] + T[2];
    let b = box.get(r); if (!b) box.set(r, b = [x, z, x, z]);
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z);
  }
  comps += box.size;
  const tileOf = new Map([...box].map(([r, b]) => [r, `${Math.floor((b[0] + b[2]) / 2 / TILE)},${Math.floor((b[1] + b[3]) / 2 / TILE)}`]));
  for (let t = 0; t < n; t += 3) {
    const tri = [idxA(t, 0), idxA(t + 1, 0), idxA(t + 2, 0)];
    const key = `${p.material}|${Object.keys(p.attributes).sort().join(',')}|${tileOf.get(find(tri[0]))}`;
    let tl = tiles.get(key); if (!tl) tiles.set(key, tl = { p, cells: [] });
    let cur = tl.cells.at(-1);
    // một ô ≤ 65 535 đỉnh (chỉ số uint16); đỉnh tính theo cặp (primitive gốc, chỉ số đỉnh)
    const need = tri.filter((v) => !cur?.map.has(pi * 1e6 + v)).length;
    if (!cur || cur.list.length + need > 65535) tl.cells.push(cur = { map: new Map(), list: [], idx: [] });
    for (const v of tri) {
      const k = pi * 1e6 + v; let o = cur.map.get(k);
      if (o === undefined) { o = cur.list.length; cur.map.set(k, o); cur.list.push([pi, v]); }
      cur.idx.push(o);
    }
  }
});

// ── ghi file mới: chép nguyên mọi bufferView cũ trừ của Visual, thêm view mới cho các ô ──
const chunks = []; let size = 0; const views = []; const viewMap = new Map();
const align = () => { const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; } };
const addView = (buf, extra) => { align(); views.push({ buffer: 0, byteOffset: size, byteLength: buf.length, ...extra }); chunks.push(buf); size += buf.length; return views.length - 1; };
const visAcc = new Set(visMesh.primitives.flatMap((p) => [p.indices, ...Object.values(p.attributes)]));
const accessors = j.accessors.map((a, ai) => {
  if (visAcc.has(ai)) return null;
  if (!viewMap.has(a.bufferView)) {
    const v = j.bufferViews[a.bufferView];
    const { buffer, byteOffset, byteLength, ...rest } = v;
    viewMap.set(a.bufferView, addView(bin.subarray(byteOffset ?? 0, (byteOffset ?? 0) + byteLength), rest));
  }
  return { ...a, bufferView: viewMap.get(a.bufferView) };
});
for (const im of j.images ?? []) if (im.bufferView != null && !viewMap.has(im.bufferView)) {
  const v = j.bufferViews[im.bufferView];
  viewMap.set(im.bufferView, addView(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), {}));
}
const images = (j.images ?? []).map((im) => (im.bufferView != null ? { ...im, bufferView: viewMap.get(im.bufferView) } : im));

const newMeshes = [...j.meshes];
const childIds = [];
const nodes = [...j.nodes];
let prims = 0;
for (const [key, tl] of [...tiles].sort()) {
  const p0 = tl.p;
  for (const [ci, cell] of tl.cells.entries()) {
    const attributes = {};
    for (const [name] of Object.entries(p0.attributes)) {
      const srcs = visMesh.primitives.map((p) => (p.attributes[name] != null ? raw(p.attributes[name]) : null));
      const a0 = srcs.find(Boolean).a, el = srcs.find(Boolean).el, stride = (el + 3) & ~3;
      const out = Buffer.alloc(cell.list.length * stride);
      let mn = null, mx = null;
      cell.list.forEach(([pi, v], o) => {
        srcs[pi].at(v).copy(out, o * stride);
        if (name === 'POSITION') {
          const r = num(visMesh.primitives[pi].attributes.POSITION);
          const raw3 = [0, 1, 2].map((k) => out.readInt16LE(o * stride + k * 2));
          mn = mn ? mn.map((m, k) => Math.min(m, raw3[k])) : raw3; mx = mx ? mx.map((m, k) => Math.max(m, raw3[k])) : raw3;
          void r;
        }
      });
      const acc = { bufferView: addView(out, { byteStride: stride, target: 34962 }), componentType: a0.componentType, count: cell.list.length, type: a0.type };
      if (a0.normalized) acc.normalized = true;
      if (name === 'POSITION') {
        if (a0.componentType !== 5122) throw new Error('POSITION không phải int16');
        acc.min = mn; acc.max = mx;   // như file gốc: số nguyên thô của int16
      }
      accessors.push(acc); attributes[name] = accessors.length - 1;
    }
    const ib = Buffer.alloc(cell.idx.length * 2);
    cell.idx.forEach((v, i) => ib.writeUInt16LE(v, i * 2));
    accessors.push({ bufferView: addView(ib, { target: 34963 }), componentType: 5123, count: cell.idx.length, type: 'SCALAR' });
    newMeshes.push({ name: `vis_${key.split('|')[0]}_${key.split('|')[2]}_${ci}`, primitives: [{ attributes, indices: accessors.length - 1, material: p0.material, mode: 4 }] });
    nodes.push({ name: `Visual_${j.materials[p0.material].name}_${key.split('|')[2].replace(',', '_')}_${ci}`, mesh: newMeshes.length - 1 });
    childIds.push(nodes.length - 1);
    prims++;
  }
}
// Visual giữ tên + phép biến đổi, bỏ lưới của nó, các ô là con
const vi = j.nodes.indexOf(visNode);
nodes[vi] = { ...visNode, children: [...(visNode.children ?? []), ...childIds] };
delete nodes[vi].mesh;
// lưới cũ của Visual bỏ đi: đánh số lại lưới
const keepMesh = newMeshes.map((_, i) => i !== visNode.mesh);
const meshIdx = []; let k = 0; for (const ok of keepMesh) meshIdx.push(ok ? k++ : -1);
const meshes = newMeshes.filter((_, i) => keepMesh[i]);
for (const n of nodes) if (n.mesh != null) n.mesh = meshIdx[n.mesh];
// accessor null (của Visual cũ) → bỏ, đánh số lại
const accIdx = []; let m = 0; for (const a of accessors) accIdx.push(a ? m++ : -1);
const remapP = (p) => ({ ...p, indices: p.indices != null ? accIdx[p.indices] : undefined, attributes: Object.fromEntries(Object.entries(p.attributes).map(([kk, v]) => [kk, accIdx[v]])) });
const json = { ...j, nodes, meshes: meshes.map((me) => ({ ...me, primitives: me.primitives.map(remapP) })), accessors: accessors.filter(Boolean), bufferViews: views, images, buffers: [{ byteLength: 0 }] };
if (!json.images.length) delete json.images;
align();
const binBuf = Buffer.concat(chunks); json.buffers[0].byteLength = binBuf.length;
let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + binBuf.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
writeFileSync(OUT, Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(binBuf.length, 0x004e4942), binBuf]));
console.log(`${IN} → ${OUT}: Visual ${visMesh.primitives.length} primitive → ${prims} ô (cạnh ${TILE} m), ${comps} vật rời, ${(src.length / 1e6).toFixed(2)} → ${((28 + js.length + binBuf.length) / 1e6).toFixed(2)} MB`);
